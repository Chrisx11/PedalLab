const LOW = 38, HIGH = 1200, STEP = 4;

/** Frequency of a single note, 38–1200 Hz (a low E of a bass up to the last frets), by normalized autocorrelation. Null when there is no clear note. */
export function pitch(x: Float32Array, sr: number): number | null {
  let e = 0;
  for (const v of x) e += v * v;
  if (Math.sqrt(e / x.length) < 0.002) return null;
  // a rough search on every fourth sample, then the fine one around its answer
  const n = Math.floor(x.length / STEP), y = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < STEP; k++) s += x[i * STEP + k]; y[i] = s / STEP; }
  const like = (d: Float32Array, lag: number, size: number) => {
    let s = 0, a = 0, b = 0;
    for (let i = 0; i < size; i++) { const p = d[i], q = d[i + lag]; s += p * q; a += p * p; b += q * q; }
    return s / Math.sqrt(a * b + 1e-12);
  };
  const max = Math.floor(sr / STEP / LOW), min = Math.max(2, Math.floor(sr / STEP / HIGH)), size = n - max - 1, c = new Float32Array(max + 2);
  for (let lag = min - 1; lag <= max + 1; lag++) c[lag] = like(y, lag, size);
  // the start of the curve is high for any sound: peaks only count after it first dips
  let from = min;
  while (from < max && c[from] > 0.5 && c[from + 1] <= c[from]) from++;
  let best = 0;
  for (let lag = from; lag <= max; lag++) if (c[lag] >= c[lag - 1] && c[lag] >= c[lag + 1]) best = Math.max(best, c[lag]);
  if (best < 0.8) return null;
  // the first peak close to the best one, to avoid octave errors
  let lag = from;
  while (lag < max && !(c[lag] > best * 0.93 && c[lag] >= c[lag - 1] && c[lag] >= c[lag + 1])) lag++;
  const mid = lag * STEP, room = x.length - mid - STEP * 2 - 2;
  let at = mid, top = -1;
  for (let k = Math.max(2, mid - STEP - 1); k <= mid + STEP + 1; k++) { const v = like(x, k, room); if (v > top) { top = v; at = k; } }
  const l = like(x, at - 1, room), r = like(x, at + 1, room), curve = l - 2 * top + r;
  return sr / (at + (curve ? (l - r) / (2 * curve) : 0));
}

const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const noteName = (midi: number) => NOTES[((midi % 12) + 12) % 12];
/** Nearest note and how far from it, in cents. `a4` is the frequency of the reference A. */
export function noteOf(f: number, a4 = 440) {
  const m = 69 + 12 * Math.log2(f / a4), midi = Math.round(m);
  return { midi, note: noteName(midi), octave: Math.floor(midi / 12) - 1, cents: (m - midi) * 100 };
}
