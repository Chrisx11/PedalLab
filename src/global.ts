import { law } from './catalog';
import type { Knobs, Pedal } from './state';

/** What belongs to the whole app and not to a patch: the equalizer at the output and the tempo. */
export interface Eq { on: boolean; low: number; lowF: number; mid: number; midF: number; midQ: number; high: number; highF: number; hp: number; lp: number; out: number }
export interface Tempo { on: boolean; bpm: number }
/** `level`: bring every patch to the same loudness. */
export interface Globals { eq: Eq; tempo: Tempo; level: boolean }

export const HP_OFF = 20, LP_OFF = 20000, BPM = [40, 240] as const;
export const FLAT: Eq = { on: true, low: 0, lowF: 120, mid: 0, midF: 800, midQ: 0.8, high: 0, highF: 4000, hp: HP_OFF, lp: LP_OFF, out: 0 };
/** Lowest and highest value of each control. Gains in dB, the rest in Hz. */
export const EQ_RANGE: Record<Exclude<keyof Eq, 'on'>, [number, number]> = {
  low: [-15, 15], mid: [-15, 15], high: [-15, 15], out: [-12, 12], lowF: [40, 500], midF: [150, 6000], highF: [1500, 12000], midQ: [0.3, 4], hp: [HP_OFF, 400], lp: [2000, LP_OFF],
};
export type EqFilter = { type: BiquadFilterType; frequency: number; gain: number; Q: number };
/** The equalizer as filters, the same for the sound and for the curve on screen. Switched off, every one of them lets all through. In the cuts Q is in dB, and −3 is the one without a bump. */
export const eqFilters = (e: Eq): EqFilter[] => [
  { type: 'highpass', frequency: e.on && e.hp > HP_OFF ? e.hp : 5, gain: 0, Q: -3 },
  { type: 'lowshelf', frequency: e.lowF, gain: e.on ? e.low : 0, Q: 1 },
  { type: 'peaking', frequency: e.midF, gain: e.on ? e.mid : 0, Q: e.midQ },
  { type: 'highshelf', frequency: e.highF, gain: e.on ? e.high : 0, Q: 1 },
  { type: 'lowpass', frequency: e.on && e.lp < LP_OFF ? e.lp : 23900, gain: 0, Q: -3 },
];
/** Does it change the sound right now? */
export const eqActive = (e: Eq) => e.on && (['low', 'mid', 'high', 'out', 'hp', 'lp'] as const).some((k) => e[k] !== FLAT[k]);

/** Note values a pedal can follow, in beats. */
export const DIVS: { id: string; label: string; beats: number }[] = [
  { id: '1', label: '1/1 · compasso', beats: 4 }, { id: '2', label: '1/2 · mínima', beats: 2 }, { id: '4d', label: '1/4 pontuada', beats: 1.5 },
  { id: '4', label: '1/4 · semínima', beats: 1 }, { id: '8d', label: '1/8 pontuada', beats: 0.75 }, { id: '4t', label: '1/4 tercina', beats: 2 / 3 },
  { id: '8', label: '1/8 · colcheia', beats: 0.5 }, { id: '8t', label: '1/8 tercina', beats: 1 / 3 }, { id: '16', label: '1/16 · semicolcheia', beats: 0.25 },
];
export const FREE = 'off';
/** The knob the tempo takes over in each pedal. `at`: where that knob would stand for a delay in ms or a speed in Hz. */
const CLOCKED: Record<string, { knob: string; also?: string; kind: 'ms' | 'hz'; at: (v: number, p: Knobs) => number }> = {
  dd3: { knob: 'time', also: 'mode', kind: 'ms', at: (v, p) => { const a = law.dd3Ms(0, p.mode), b = law.dd3Ms(10, p.mode); return ((v - a) / (b - a)) * 10; } },
  cc: { knob: 'delay', kind: 'ms', at: (v) => (v - 20) / 58 },
  re201: { knob: 'rate', kind: 'ms', at: (v) => (900 - v) / 82 },
  dl4: { knob: 'time', kind: 'ms', at: (v) => (10 * Math.log(v / 60)) / Math.log(16) },
  bf2: { knob: 'rate', kind: 'hz', at: (v) => (10 * Math.log(v / 0.06)) / Math.log(130) },
  p90: { knob: 'speed', kind: 'hz', at: (v) => (10 * Math.log(v / 0.1)) / Math.log(60) },
  ce2: { knob: 'rate', kind: 'hz', at: (v) => (10 * Math.log(v / 0.25)) / Math.log(20) },
  tr2: { knob: 'rate', kind: 'hz', at: (v) => (v - 1.5) / 0.95 },
  wah2: { knob: 'auto', kind: 'hz', at: (v) => (v - 0.3) / 0.5 },
};
export const clocked = (id: string) => CLOCKED[id] as (typeof CLOCKED)[string] | undefined;
/** Echoes follow the tempo unless told otherwise; modulation only when asked to. */
export const divOf = (p: Pedal) => p.div ?? (clocked(p.id)?.kind === 'ms' ? '4' : FREE);
/** Longest echo, in ms. A longer note is halved until it fits, so it stays in time. */
const LONGEST = 1950;
/** The time the tempo gives a pedal, with the place of its knob; null when the pedal keeps its own. */
export function synced(p: Pedal, t: Tempo): { kind: 'ms' | 'hz'; value: number; knob: string; also?: string; at: number } | null {
  const c = clocked(p.id), d = DIVS.find((x) => x.id === divOf(p));
  if (!t.on || !c || !d) return null;
  let ms = (60000 / t.bpm) * d.beats;
  if (c.kind === 'ms') while (ms > LONGEST) ms /= 2;
  const value = c.kind === 'ms' ? ms : 1000 / ms;
  return { kind: c.kind, value, knob: c.knob, also: c.also, at: Math.min(10, Math.max(0, c.at(value, p.p))) };
}
/** The knobs of a pedal as the sound engine should hear them: `ms` or `hz` overrules the one the tempo took over. */
export const heard = (p: Pedal, t: Tempo): Knobs => { const s = synced(p, t); return s ? { ...p.p, [s.kind]: s.value } : p.p; };
export const timeText = (s: { kind: 'ms' | 'hz'; value: number }) => (s.kind === 'ms' ? `${Math.round(s.value)} ms` : `${s.value.toFixed(s.value < 1 ? 2 : 1).replace('.', ',')} Hz`);

const KEY = 'pedal-lab:global';
const START: Globals = { eq: FLAT, tempo: { on: false, bpm: 120 }, level: true };
const within = (v: unknown, [a, b]: readonly [number, number], d: number) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
export const loadGlobals = (): Globals => {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!g) return START;
    const eq = { ...FLAT, on: g.eq?.on !== false };
    for (const k of Object.keys(EQ_RANGE) as (keyof typeof EQ_RANGE)[]) eq[k] = within(g.eq?.[k], EQ_RANGE[k], FLAT[k]);
    return { eq, tempo: { on: g.tempo?.on === true, bpm: within(g.tempo?.bpm, BPM, 120) }, level: g.level !== false };
  } catch { return START; }
};
export const storeGlobals = (g: Globals) => { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* private window: it lasts until the page closes */ } };

/** Tempo from taps. Returns null until there are two in a row; a pause or a clearly different pace starts over. */
export function tapper() {
  let hits: number[] = [];
  return (t: number): number | null => {
    const last = hits.at(-1);
    if (last !== undefined) {
      const gap = t - last, mean = hits.length > 1 ? (last - hits[0]) / (hits.length - 1) : gap;
      if (gap > 2000) hits = []; else if (Math.abs(gap - mean) > mean * 0.3) hits = [last];
    }
    hits = [...hits, t].slice(-8);
    return hits.length < 2 ? null : Math.round(Math.min(BPM[1], Math.max(BPM[0], (60000 * (hits.length - 1)) / (t - hits[0]))));
  };
}
