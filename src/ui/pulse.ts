import type { Engine } from '../audio/engine';

/** Peak levels now: 0–1 on a −48…0 dB scale, and in dB. */
export interface Levels { in: number; l: number; r: number; lDb: number; rDb: number }
const subs = new Set<(p: Levels) => void>(), x = new Float32Array(2048);
let raf = 0, held = [0, 0, 0];
const peak = (a: AnalyserNode) => { a.getFloatTimeDomainData(x); let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); return p; };
const toDb = (v: number) => 20 * Math.log10(v + 1e-6);
export const scale = (d: number) => Math.max(0, Math.min(1, (d + 48) / 48));

/** One animation frame drives every light on screen. */
export function onPulse(engine: Engine, f: (p: Levels) => void) {
  const tick = () => {
    raf = requestAnimationFrame(tick);
    held = [engine.tuner, ...engine.sides].map((a, i) => Math.max(peak(a), held[i] * 0.9));
    const [i, l, r] = held.map(toDb), p = { in: scale(i + 14), l: scale(l), r: scale(r), lDb: l, rDb: r };
    subs.forEach((s) => s(p));
  };
  subs.add(f);
  if (!raf) raf = requestAnimationFrame(tick);
  return () => { subs.delete(f); if (!subs.size) { cancelAnimationFrame(raf); raf = 0; } };
}
