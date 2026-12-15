// NAM "WaveNet" (A1) inference, one sample at a time, SIMD.
// One wasm instance runs one model, so all state is global.
// Shapes: kernel 3, one condition channel (the input itself), no gating.
// Vectors are padded to a multiple of four channels; matrices are stored by
// column; each column holds all its groups of four rows.

const A: i32 = 8;  // i32 fields per array
const L: i32 = 10; // i32 fields per layer
const arrays = memory.data(4 * A * 4);
const layers = memory.data(48 * L * 4);
const zero = memory.data(64 * 4, 16);
const headIn = memory.data(64 * 4, 16);
const headOut = memory.data(64 * 4, 16);
const cur = memory.data(64 * 4, 16);
const act = memory.data(64 * 4, 16);

let nArrays = 0, nLayers = 0, w: usize = 0, scale: f32 = 1, time: u32 = 0, relu = false;

@inline function aget(a: i32, f: i32): i32 { return load<i32>(arrays + ((a * A + f) << 2)); }
@inline function aset(a: i32, f: i32, v: i32): void { store<i32>(arrays + ((a * A + f) << 2), v); }

let top: usize = 0;
/** Forget the model, so the instance can take another one. */
export function reset(): void { top = __heap_base; }
export function alloc(bytes: i32): usize {
  if (!top) reset();
  const q = (top + 15) & ~15; top = q + bytes;
  const short = (top as i32) - (memory.size() << 16);
  if (short > 0 && memory.grow((short + 0xffff) >> 16) < 0) unreachable();
  memory.fill(q, 0, bytes);
  return q;
}
function next(): f32 { const v = load<f32>(w); w += 4; return v; }
/** Read a row-major matrix into padded column-of-four groups. */
function matrix(rows: i32, cols: i32): usize {
  const g = (rows + 3) >> 2, p = alloc(g * cols * 16);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) store<f32>(p + ((j * g) << 4) + (i << 2), next());
  return p;
}
function vector(rows: i32): usize {
  const p = alloc(((rows + 3) >> 2) << 4);
  for (let i = 0; i < rows; i++) store<f32>(p + (i << 2), next());
  return p;
}

export function begin(weights: usize, useRelu: bool): void { w = weights; relu = useRelu; nArrays = nLayers = 0; time = 0; }

export function addArray(inSize: i32, ch: i32): void {
  const a = nArrays++;
  aset(a, 0, inSize); aset(a, 1, ch); aset(a, 2, nLayers); aset(a, 4, matrix(ch, inSize) as i32);
}
export function addLayer(dilation: i32): void {
  const a = nArrays - 1, ch = aget(a, 1), g = (ch + 3) >> 2, l = layers + nLayers++ * L * 4;
  // conv: three matrices in a row, oldest tap first
  const conv = alloc(g * ch * 48);
  for (let i = 0; i < ch; i++) for (let j = 0; j < ch; j++) for (let k = 0; k < 3; k++) store<f32>(conv + ((k * ch + j) * g << 4) + (i << 2), next());
  let size = 1; while (size < 2 * dilation + 1) size <<= 1;
  store<i32>(l, conv as i32); store<i32>(l, vector(ch) as i32, 4); store<i32>(l, matrix(ch, 1) as i32, 8);
  store<i32>(l, matrix(ch, ch) as i32, 12); store<i32>(l, vector(ch) as i32, 16);
  store<i32>(l, alloc(size * g * 16) as i32, 20); store<i32>(l, size - 1, 24); store<i32>(l, dilation, 28);
}
export function endArray(headSize: i32, headBias: bool): void {
  const a = nArrays - 1, ch = aget(a, 1);
  aset(a, 3, nLayers); aset(a, 5, headSize); aset(a, 6, matrix(headSize, ch) as i32);
  aset(a, 7, (headBias ? vector(headSize) : zero) as i32);
}
/** Reads the head scale; returns where the weights ended, so the caller can check the count. */
export function finish(): usize { scale = next(); return w; }

/** tanh by a 7/6 Padé approximant, within 1e-4 everywhere. */
@inline function tanh4(x: v128): v128 {
  const c = f32x4.min(f32x4.max(x, f32x4.splat(-4.97)), f32x4.splat(4.97)), s = f32x4.mul(c, c);
  const n = f32x4.mul(c, f32x4.add(f32x4.splat(135135), f32x4.mul(s, f32x4.add(f32x4.splat(17325), f32x4.mul(s, f32x4.add(f32x4.splat(378), s))))));
  const d = f32x4.add(f32x4.splat(135135), f32x4.mul(s, f32x4.add(f32x4.splat(62370), f32x4.mul(s, f32x4.add(f32x4.splat(3150), f32x4.mul(s, f32x4.splat(28)))))));
  return f32x4.div(n, d);
}

/** y = b + M·x, used once per array for the channel changes. */
function mul(M: usize, b: usize, x: usize, y: usize, groups: i32, cols: i32): void {
  for (let g = 0; g < groups; g++) {
    let p = v128.load(b + (g << 4)), m = M + (g << 4);
    for (let j = 0; j < cols; j++, m += groups << 4) p = f32x4.add(p, f32x4.mul(v128.load(m), v128.load32_splat(x + (j << 2))));
    v128.store(y + (g << 4), p);
  }
}

// One layer for 4, 8, 12, 16 or 24 channels. The bodies differ only in how many
// accumulators they keep in registers, which is where the speed comes from.

function layer1(l: usize, ch: i32, cv: v128): void {
  const ring = load<i32>(l, 20) as usize, mask = load<i32>(l, 24) as u32, d = load<i32>(l, 28) as u32;
  const x2 = ring + (time & mask) * 16, x1 = ring + ((time - d) & mask) * 16, x0 = ring + ((time - 2 * d) & mask) * 16;
  const c0 = v128.load(cur, 0); v128.store(x2, c0, 0);
  const b = load<i32>(l, 4) as usize, m = load<i32>(l, 8) as usize, bytes = ch << 2;
  let p0 = f32x4.add(v128.load(b, 0), f32x4.mul(v128.load(m, 0), cv));
  let W = load<i32>(l) as usize;
  for (let j = 0; j < bytes; j += 4, W += 16) { const k = v128.load32_splat(x0 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); }
  for (let j = 0; j < bytes; j += 4, W += 16) { const k = v128.load32_splat(x1 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); }
  for (let j = 0; j < bytes; j += 4, W += 16) { const k = v128.load32_splat(x2 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); }
  p0 = relu ? f32x4.max(p0, f32x4.splat(0)) : tanh4(p0); v128.store(act, p0, 0); v128.store(headIn, f32x4.add(v128.load(headIn, 0), p0), 0);
  W = load<i32>(l, 12) as usize; const o = load<i32>(l, 16) as usize;
  p0 = f32x4.add(c0, v128.load(o, 0));
  for (let j = 0; j < bytes; j += 4, W += 16) { const k = v128.load32_splat(act + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); }
  v128.store(cur, p0, 0);
}

function layer2(l: usize, ch: i32, cv: v128): void {
  const ring = load<i32>(l, 20) as usize, mask = load<i32>(l, 24) as u32, d = load<i32>(l, 28) as u32;
  const x2 = ring + (time & mask) * 32, x1 = ring + ((time - d) & mask) * 32, x0 = ring + ((time - 2 * d) & mask) * 32;
  const c0 = v128.load(cur, 0); v128.store(x2, c0, 0);
  const c1 = v128.load(cur, 16); v128.store(x2, c1, 16);
  const b = load<i32>(l, 4) as usize, m = load<i32>(l, 8) as usize, bytes = ch << 2;
  let p0 = f32x4.add(v128.load(b, 0), f32x4.mul(v128.load(m, 0), cv));
  let p1 = f32x4.add(v128.load(b, 16), f32x4.mul(v128.load(m, 16), cv));
  let W = load<i32>(l) as usize;
  for (let j = 0; j < bytes; j += 4, W += 32) { const k = v128.load32_splat(x0 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); }
  for (let j = 0; j < bytes; j += 4, W += 32) { const k = v128.load32_splat(x1 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); }
  for (let j = 0; j < bytes; j += 4, W += 32) { const k = v128.load32_splat(x2 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); }
  p0 = relu ? f32x4.max(p0, f32x4.splat(0)) : tanh4(p0); v128.store(act, p0, 0); v128.store(headIn, f32x4.add(v128.load(headIn, 0), p0), 0);
  p1 = relu ? f32x4.max(p1, f32x4.splat(0)) : tanh4(p1); v128.store(act, p1, 16); v128.store(headIn, f32x4.add(v128.load(headIn, 16), p1), 16);
  W = load<i32>(l, 12) as usize; const o = load<i32>(l, 16) as usize;
  p0 = f32x4.add(c0, v128.load(o, 0)); p1 = f32x4.add(c1, v128.load(o, 16));
  for (let j = 0; j < bytes; j += 4, W += 32) { const k = v128.load32_splat(act + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); }
  v128.store(cur, p0, 0); v128.store(cur, p1, 16);
}

function layer3(l: usize, ch: i32, cv: v128): void {
  const ring = load<i32>(l, 20) as usize, mask = load<i32>(l, 24) as u32, d = load<i32>(l, 28) as u32;
  const x2 = ring + (time & mask) * 48, x1 = ring + ((time - d) & mask) * 48, x0 = ring + ((time - 2 * d) & mask) * 48;
  const c0 = v128.load(cur, 0); v128.store(x2, c0, 0);
  const c1 = v128.load(cur, 16); v128.store(x2, c1, 16);
  const c2 = v128.load(cur, 32); v128.store(x2, c2, 32);
  const b = load<i32>(l, 4) as usize, m = load<i32>(l, 8) as usize, bytes = ch << 2;
  let p0 = f32x4.add(v128.load(b, 0), f32x4.mul(v128.load(m, 0), cv));
  let p1 = f32x4.add(v128.load(b, 16), f32x4.mul(v128.load(m, 16), cv));
  let p2 = f32x4.add(v128.load(b, 32), f32x4.mul(v128.load(m, 32), cv));
  let W = load<i32>(l) as usize;
  for (let j = 0; j < bytes; j += 4, W += 48) { const k = v128.load32_splat(x0 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); p2 = f32x4.add(p2, f32x4.mul(v128.load(W, 32), k)); }
  for (let j = 0; j < bytes; j += 4, W += 48) { const k = v128.load32_splat(x1 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); p2 = f32x4.add(p2, f32x4.mul(v128.load(W, 32), k)); }
  for (let j = 0; j < bytes; j += 4, W += 48) { const k = v128.load32_splat(x2 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); p2 = f32x4.add(p2, f32x4.mul(v128.load(W, 32), k)); }
  p0 = relu ? f32x4.max(p0, f32x4.splat(0)) : tanh4(p0); v128.store(act, p0, 0); v128.store(headIn, f32x4.add(v128.load(headIn, 0), p0), 0);
  p1 = relu ? f32x4.max(p1, f32x4.splat(0)) : tanh4(p1); v128.store(act, p1, 16); v128.store(headIn, f32x4.add(v128.load(headIn, 16), p1), 16);
  p2 = relu ? f32x4.max(p2, f32x4.splat(0)) : tanh4(p2); v128.store(act, p2, 32); v128.store(headIn, f32x4.add(v128.load(headIn, 32), p2), 32);
  W = load<i32>(l, 12) as usize; const o = load<i32>(l, 16) as usize;
  p0 = f32x4.add(c0, v128.load(o, 0)); p1 = f32x4.add(c1, v128.load(o, 16)); p2 = f32x4.add(c2, v128.load(o, 32));
  for (let j = 0; j < bytes; j += 4, W += 48) { const k = v128.load32_splat(act + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); p2 = f32x4.add(p2, f32x4.mul(v128.load(W, 32), k)); }
  v128.store(cur, p0, 0); v128.store(cur, p1, 16); v128.store(cur, p2, 32);
}

function layer4(l: usize, ch: i32, cv: v128): void {
  const ring = load<i32>(l, 20) as usize, mask = load<i32>(l, 24) as u32, d = load<i32>(l, 28) as u32;
  const x2 = ring + (time & mask) * 64, x1 = ring + ((time - d) & mask) * 64, x0 = ring + ((time - 2 * d) & mask) * 64;
  const c0 = v128.load(cur, 0); v128.store(x2, c0, 0);
  const c1 = v128.load(cur, 16); v128.store(x2, c1, 16);
  const c2 = v128.load(cur, 32); v128.store(x2, c2, 32);
  const c3 = v128.load(cur, 48); v128.store(x2, c3, 48);
  const b = load<i32>(l, 4) as usize, m = load<i32>(l, 8) as usize, bytes = ch << 2;
  let p0 = f32x4.add(v128.load(b, 0), f32x4.mul(v128.load(m, 0), cv));
  let p1 = f32x4.add(v128.load(b, 16), f32x4.mul(v128.load(m, 16), cv));
  let p2 = f32x4.add(v128.load(b, 32), f32x4.mul(v128.load(m, 32), cv));
  let p3 = f32x4.add(v128.load(b, 48), f32x4.mul(v128.load(m, 48), cv));
  let W = load<i32>(l) as usize;
  for (let j = 0; j < bytes; j += 4, W += 64) { const k = v128.load32_splat(x0 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); p2 = f32x4.add(p2, f32x4.mul(v128.load(W, 32), k)); p3 = f32x4.add(p3, f32x4.mul(v128.load(W, 48), k)); }
  for (let j = 0; j < bytes; j += 4, W += 64) { const k = v128.load32_splat(x1 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); p2 = f32x4.add(p2, f32x4.mul(v128.load(W, 32), k)); p3 = f32x4.add(p3, f32x4.mul(v128.load(W, 48), k)); }
  for (let j = 0; j < bytes; j += 4, W += 64) { const k = v128.load32_splat(x2 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); p2 = f32x4.add(p2, f32x4.mul(v128.load(W, 32), k)); p3 = f32x4.add(p3, f32x4.mul(v128.load(W, 48), k)); }
  p0 = relu ? f32x4.max(p0, f32x4.splat(0)) : tanh4(p0); v128.store(act, p0, 0); v128.store(headIn, f32x4.add(v128.load(headIn, 0), p0), 0);
  p1 = relu ? f32x4.max(p1, f32x4.splat(0)) : tanh4(p1); v128.store(act, p1, 16); v128.store(headIn, f32x4.add(v128.load(headIn, 16), p1), 16);
  p2 = relu ? f32x4.max(p2, f32x4.splat(0)) : tanh4(p2); v128.store(act, p2, 32); v128.store(headIn, f32x4.add(v128.load(headIn, 32), p2), 32);
  p3 = relu ? f32x4.max(p3, f32x4.splat(0)) : tanh4(p3); v128.store(act, p3, 48); v128.store(headIn, f32x4.add(v128.load(headIn, 48), p3), 48);
  W = load<i32>(l, 12) as usize; const o = load<i32>(l, 16) as usize;
  p0 = f32x4.add(c0, v128.load(o, 0)); p1 = f32x4.add(c1, v128.load(o, 16)); p2 = f32x4.add(c2, v128.load(o, 32)); p3 = f32x4.add(c3, v128.load(o, 48));
  for (let j = 0; j < bytes; j += 4, W += 64) { const k = v128.load32_splat(act + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); p2 = f32x4.add(p2, f32x4.mul(v128.load(W, 32), k)); p3 = f32x4.add(p3, f32x4.mul(v128.load(W, 48), k)); }
  v128.store(cur, p0, 0); v128.store(cur, p1, 16); v128.store(cur, p2, 32); v128.store(cur, p3, 48);
}

/** 24 channels: the same layer in two halves of twelve, which is what fits in registers. */
function layer6(l: usize, ch: i32, cv: v128): void {
  const ring = load<i32>(l, 20) as usize, mask = load<i32>(l, 24) as u32, d = load<i32>(l, 28) as u32;
  const x2 = ring + (time & mask) * 96, x1 = ring + ((time - d) & mask) * 96, x0 = ring + ((time - 2 * d) & mask) * 96;
  for (let g = 0; g < 96; g += 16) v128.store(x2 + g, v128.load(cur + g));
  const b = load<i32>(l, 4) as usize, m = load<i32>(l, 8) as usize, bytes = ch << 2;
  for (let h = 0; h < 96; h += 48) {
    let p0 = f32x4.add(v128.load(b + h, 0), f32x4.mul(v128.load(m + h, 0), cv)), p1 = f32x4.add(v128.load(b + h, 16), f32x4.mul(v128.load(m + h, 16), cv)), p2 = f32x4.add(v128.load(b + h, 32), f32x4.mul(v128.load(m + h, 32), cv));
    let W = load<i32>(l) as usize + h;
    for (let j = 0; j < bytes; j += 4, W += 96) { const k = v128.load32_splat(x0 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); p2 = f32x4.add(p2, f32x4.mul(v128.load(W, 32), k)); }
    for (let j = 0; j < bytes; j += 4, W += 96) { const k = v128.load32_splat(x1 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); p2 = f32x4.add(p2, f32x4.mul(v128.load(W, 32), k)); }
    for (let j = 0; j < bytes; j += 4, W += 96) { const k = v128.load32_splat(x2 + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); p2 = f32x4.add(p2, f32x4.mul(v128.load(W, 32), k)); }
    const z = f32x4.splat(0);
    p0 = relu ? f32x4.max(p0, z) : tanh4(p0); p1 = relu ? f32x4.max(p1, z) : tanh4(p1); p2 = relu ? f32x4.max(p2, z) : tanh4(p2);
    v128.store(act + h, p0, 0); v128.store(act + h, p1, 16); v128.store(act + h, p2, 32);
    v128.store(headIn + h, f32x4.add(v128.load(headIn + h, 0), p0), 0); v128.store(headIn + h, f32x4.add(v128.load(headIn + h, 16), p1), 16); v128.store(headIn + h, f32x4.add(v128.load(headIn + h, 32), p2), 32);
  }
  const o = load<i32>(l, 16) as usize;
  for (let h = 0; h < 96; h += 48) {
    let p0 = f32x4.add(v128.load(x2 + h, 0), v128.load(o + h, 0)), p1 = f32x4.add(v128.load(x2 + h, 16), v128.load(o + h, 16)), p2 = f32x4.add(v128.load(x2 + h, 32), v128.load(o + h, 32));
    let W = load<i32>(l, 12) as usize + h;
    for (let j = 0; j < bytes; j += 4, W += 96) { const k = v128.load32_splat(act + j); p0 = f32x4.add(p0, f32x4.mul(v128.load(W, 0), k)); p1 = f32x4.add(p1, f32x4.mul(v128.load(W, 16), k)); p2 = f32x4.add(p2, f32x4.mul(v128.load(W, 32), k)); }
    v128.store(cur + h, p0, 0); v128.store(cur + h, p1, 16); v128.store(cur + h, p2, 32);
  }
}

@inline function clear(p: usize): void { for (let g = 0; g < 96; g += 16) v128.store(p + g, f32x4.splat(0)); }
@inline function copy(to: usize, from: usize): void { for (let g = 0; g < 96; g += 16) v128.store(to + g, v128.load(from + g)); }

/** In place: io holds n input samples and receives n output samples. */
export function process(io: usize, n: i32): void {
  for (let s = 0; s < n; s++, io += 4) {
    const c = load<f32>(io), cv = f32x4.splat(c);
    clear(headIn);
    store<f32>(cur, c);
    for (let a = 0; a < nArrays; a++) {
      const ch = aget(a, 1), G = (ch + 3) >> 2, end = layers + aget(a, 3) * L * 4;
      mul(aget(a, 4) as usize, zero, cur, act, G, aget(a, 0));
      copy(cur, act);
      let l = layers + aget(a, 2) * L * 4;
      if (G == 6) for (; l < end; l += L * 4) layer6(l, ch, cv);
      else if (G == 4) for (; l < end; l += L * 4) layer4(l, ch, cv);
      else if (G == 3) for (; l < end; l += L * 4) layer3(l, ch, cv);
      else if (G == 2) for (; l < end; l += L * 4) layer2(l, ch, cv);
      else for (; l < end; l += L * 4) layer1(l, ch, cv);
      mul(aget(a, 6) as usize, aget(a, 7) as usize, headIn, headOut, (aget(a, 5) + 3) >> 2, ch);
      clear(headIn);
      for (let g = 0, H = (aget(a, 5) + 3) >> 2; g < H; g++) v128.store(headIn + (g << 4), v128.load(headOut + (g << 4)));
    }
    store<f32>(io, load<f32>(headIn) * scale);
    time++;
  }
}
