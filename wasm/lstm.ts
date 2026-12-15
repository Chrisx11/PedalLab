// One-layer LSTM captures (Proteus, NeuralPi, AIDA-X), one sample at a time, SIMD.
// One wasm instance runs one model, so all state is global.
// Gates come in the order input, forget, cell, output; matrices are stored by column.

let H: i32 = 0, G: i32 = 0, Z: i32 = 0; // hidden size, groups of four in it, bytes of one column (all four gates)
let Wx: usize = 0, Wk: usize = 0, Wh: usize = 0, bias: usize = 0, lin: usize = 0, base: usize = 0;
let h: usize = 0, h1: usize = 0, c: usize = 0, c1: usize = 0, z: usize = 0;
let linBias: f32 = 0, skip: f32 = 1, late: f32 = 0;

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
/** One value per hidden unit and gate, padded so every gate starts on a group of four. */
@inline function at(p: usize, row: i32): usize { return p + (((row / H) * G) << 4) + ((row % H) << 2); }

/** Weights: input column, knob column, hidden matrix by row, bias, output weights, output bias. `lag` is how much longer than one sample the memory must be for the model to behave as at its own rate. */
export function begin(w: usize, hidden: i32, direct: f32, lag: f32): void {
  H = hidden; G = (H + 3) >> 2; Z = G << 6; skip = direct; late = lag;
  Wx = alloc(Z); Wk = alloc(Z); bias = alloc(Z); base = alloc(Z); z = alloc(Z); Wh = alloc(Z * H); lin = alloc(G << 4);
  h = alloc(G << 4); h1 = alloc(G << 4); c = alloc(G << 4); c1 = alloc(G << 4);
  const R = 4 * H;
  for (let i = 0; i < R; i++, w += 4) store<f32>(at(Wx, i), load<f32>(w));
  for (let i = 0; i < R; i++, w += 4) store<f32>(at(Wk, i), load<f32>(w));
  for (let i = 0; i < R; i++) for (let j = 0; j < H; j++, w += 4) store<f32>(at(Wh + j * Z, i), load<f32>(w));
  for (let i = 0; i < R; i++, w += 4) store<f32>(at(bias, i), load<f32>(w));
  for (let i = 0; i < H; i++, w += 4) store<f32>(lin + (i << 2), load<f32>(w));
  linBias = load<f32>(w);
  knob(0);
}
/** Position of the trained knob, 0–1. */
export function knob(v: f32): void {
  const k = f32x4.splat(v);
  for (let i = 0; i < Z; i += 16) v128.store(base + i, f32x4.add(v128.load(bias + i), f32x4.mul(v128.load(Wk + i), k)));
}

/** tanh by a 7/6 Padé approximant, within 1e-4 everywhere. */
@inline function tanh4(x: v128): v128 {
  const v = f32x4.min(f32x4.max(x, f32x4.splat(-4.97)), f32x4.splat(4.97)), s = f32x4.mul(v, v);
  const n = f32x4.mul(v, f32x4.add(f32x4.splat(135135), f32x4.mul(s, f32x4.add(f32x4.splat(17325), f32x4.mul(s, f32x4.add(f32x4.splat(378), s))))));
  const d = f32x4.add(f32x4.splat(135135), f32x4.mul(s, f32x4.add(f32x4.splat(62370), f32x4.mul(s, f32x4.add(f32x4.splat(3150), f32x4.mul(s, f32x4.splat(28)))))));
  return f32x4.div(n, d);
}
@inline function sigmoid4(x: v128): v128 { const k = f32x4.splat(0.5); return f32x4.add(k, f32x4.mul(k, tanh4(f32x4.mul(x, k)))); }

/** In place: io holds n input samples and receives n output samples. */
export function process(io: usize, n: i32): void {
  const g4 = G << 4, a = f32x4.splat(late);
  for (let s = 0; s < n; s++, io += 4) {
    const x = load<f32>(io), xv = f32x4.splat(x);
    for (let i = 0; i < Z; i += 16) v128.store(z + i, f32x4.add(v128.load(base + i), f32x4.mul(v128.load(Wx + i), xv)));
    // memory read slightly further back than one sample, between the last two states
    for (let i = 0; i < g4; i += 16) {
      const p = v128.load(h + i), q = v128.load(c + i);
      const ph = f32x4.add(p, f32x4.mul(a, f32x4.sub(v128.load(h1 + i), p))), qc = f32x4.add(q, f32x4.mul(a, f32x4.sub(v128.load(c1 + i), q)));
      v128.store(h1 + i, p); v128.store(c1 + i, q); v128.store(h + i, ph); v128.store(c + i, qc);
    }
    let W = Wh, j = 0;
    for (; j + 4 <= H; j += 4, W += Z << 2) {
      const k0 = v128.load32_splat(h + (j << 2)), k1 = v128.load32_splat(h + (j << 2), 4), k2 = v128.load32_splat(h + (j << 2), 8), k3 = v128.load32_splat(h + (j << 2), 12);
      const W1 = W + Z, W2 = W1 + Z, W3 = W2 + Z;
      for (let i = 0; i < Z; i += 16) v128.store(z + i, f32x4.add(v128.load(z + i), f32x4.add(f32x4.add(f32x4.mul(v128.load(W + i), k0), f32x4.mul(v128.load(W1 + i), k1)), f32x4.add(f32x4.mul(v128.load(W2 + i), k2), f32x4.mul(v128.load(W3 + i), k3)))));
    }
    for (; j < H; j++, W += Z) { const k = v128.load32_splat(h + (j << 2)); for (let i = 0; i < Z; i += 16) v128.store(z + i, f32x4.add(v128.load(z + i), f32x4.mul(v128.load(W + i), k))); }
    let sum = f32x4.splat(0);
    const zf = z + g4, zc = zf + g4, zo = zc + g4;
    for (let i = 0; i < g4; i += 16) {
      const cn = f32x4.add(f32x4.mul(sigmoid4(v128.load(zf + i)), v128.load(c + i)), f32x4.mul(sigmoid4(v128.load(z + i)), tanh4(v128.load(zc + i))));
      const hn = f32x4.mul(sigmoid4(v128.load(zo + i)), tanh4(cn));
      v128.store(c + i, cn); v128.store(h + i, hn);
      sum = f32x4.add(sum, f32x4.mul(hn, v128.load(lin + i)));
    }
    store<f32>(io, f32x4.extract_lane(sum, 0) + f32x4.extract_lane(sum, 1) + f32x4.extract_lane(sum, 2) + f32x4.extract_lane(sum, 3) + linBias + skip * x);
  }
}
