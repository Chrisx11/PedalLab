/** Points a cubic needs around a reading position, and the cubic itself (Hermite). */
const read = (b, mask, pos) => {
  const i = Math.floor(pos), f = pos - i, a = b[(i - 1) & mask], x = b[i & mask], y = b[(i + 1) & mask], z = b[(i + 2) & mask];
  const c1 = 0.5 * (y - a), c2 = a - 2.5 * x + 2 * y - 0.5 * z, c3 = 0.5 * (z - a) + 1.5 * (x - y);
  return ((c3 * f + c2) * f + c1) * f + x;
};

/**
 * Pitch shifter for whole chords. It reads the recent past faster or slower than it was played; when the reading
 * point gets too close or too far it jumps to the place whose wave looks most like the one it leaves, so the splice does not click.
 */
class Pitch extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: 'ratio', defaultValue: 1, minValue: 0.2, maxValue: 4.1, automationRate: 'k-rate' }];
  }
  constructor() {
    super();
    this.size = 8192; this.mask = this.size - 1;
    this.buf = [new Float32Array(this.size), new Float32Array(this.size)];
    this.w = 0;
    this.fade = Math.round(sampleRate * 0.006);
    this.lo = Math.round(sampleRate * 0.004); this.hi = Math.round(sampleRate * 0.025); // how far a jump may go: one cycle of a low E fits
    this.d = this.fade * 2; this.old = 0; this.left = 0; // delay being read, the one being left, and samples of crossfade still to go
  }
  /** The jump, in samples, that lands on the most similar wave. `dir` −1 goes towards the present. */
  jump(dir) {
    const { mask } = this, b = this.buf[0], at = Math.floor(this.w - this.d), N = 640;
    const score = (L, step) => {
      let s = 0, e = 1e-9;
      for (let i = 0; i < N; i += step) { const x = b[(at - i) & mask], y = b[(at - dir * L - i) & mask]; s += x * y; e += y * y; }
      return s / Math.sqrt(e);
    };
    const top = dir < 0 ? Math.min(this.hi, Math.floor(this.d - 8)) : this.hi;
    let best = -Infinity, L = this.lo;
    for (let k = this.lo; k <= top; k += 4) { const s = score(k, 4); if (s > best) { best = s; L = k; } }
    const mid = L;
    best = -Infinity;
    for (let k = Math.max(this.lo, mid - 4); k <= Math.min(top, mid + 4); k++) { const s = score(k, 2); if (s > best) { best = s; L = k; } }
    return dir * L;
  }
  process([input], [output], { ratio }) {
    const n = output[0].length, r = ratio[0], drift = 1 - r, { mask, buf, fade } = this, chs = Math.min(2, output.length);
    // room for the old reading point to finish its crossfade without passing the present
    const near = fade * Math.max(0, r - 1) + 6, far = this.hi + near + fade;
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 2; c++) buf[c][this.w & mask] = input[c]?.[i] ?? input[0]?.[i] ?? 0;
      if (!this.left) {
        const dir = this.d < near ? 1 : this.d > far ? -1 : 0;
        if (dir) { this.old = this.d; this.d += this.jump(dir); this.left = fade; }
      }
      const g = this.left ? 0.5 - 0.5 * Math.cos((Math.PI * (fade - this.left)) / fade) : 1;
      for (let c = 0; c < chs; c++) {
        let y = read(buf[c], mask, this.w - this.d - 2) * g;
        if (this.left) y += read(buf[c], mask, this.w - this.old - 2) * (1 - g);
        output[c][i] = y;
      }
      this.d += drift;
      if (this.left) { this.old += drift; this.left--; }
      this.w++;
    }
    return true;
  }
}
registerProcessor('pedal-lab-pitch', Pitch);

/** Flanger: a very short echo that moves, fed back into itself. A DelayNode cannot loop in less than 2.7 ms, hence this one. */
class Flanger extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [['ms', 3, 0.3, 14], ['depth', 0.5, 0, 1], ['rate', 0.3, 0, 20], ['res', 0.4, -0.95, 0.95]].map(([name, defaultValue, minValue, maxValue]) => ({ name, defaultValue, minValue, maxValue, automationRate: 'k-rate' }));
  }
  constructor() {
    super();
    this.buf = [new Float32Array(2048), new Float32Array(2048)]; this.w = 0; this.t = 0; this.ms = 3;
  }
  process([input], [output], { ms, depth, rate, res }) {
    const mask = 2047, inc = rate[0] / sampleRate;
    for (let i = 0; i < output[0].length; i++) {
      this.t = (this.t + inc) % 1;
      this.ms += (ms[0] - this.ms) * 0.0008;
      // equal steps of the sweep sound equally far apart
      const tri = 1 - 4 * Math.abs(this.t - 0.5), d = Math.min(19, Math.max(0.25, this.ms * Math.pow(2, tri * depth[0] * 1.7))) * sampleRate / 1000;
      for (let c = 0; c < output.length; c++) {
        const b = this.buf[c & 1], x = input[c]?.[i] ?? 0, y = read(b, mask, this.w - Math.max(3, d));
        b[this.w & mask] = x + Math.tanh(y * res[0]);
        output[c][i] = y;
      }
      this.w++;
    }
    return true;
  }
}
registerProcessor('pedal-lab-flanger', Flanger);
