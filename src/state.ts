import type { Scene } from './scenes';
import { AMP_PARAMS, AMPS, CAB_PARAMS, MIC_PARAMS, CABS, PEDALS, RIFFS, ROUTINGS, ampDef, cabDef, pedalDef, type Param, type Routing } from './catalog';

export type Knobs = Record<string, number>;
/** `voice` picks the capture or setting; for id 'custom' it is the person's own capture (library.ts) and `file` its name. */
export interface Pedal { uid: string; id: string; on: boolean; voice: string; file?: string; p: Knobs; /** Note value that follows the global tempo, or 'off' (see global.ts). */ div?: string }
export interface Amp { id: string; voice: string; file?: string; p: Knobs }
export interface Cab { id: string; ir: string; p: Knobs }
export type AmpSlot = 'ampA' | 'ampB';
export type CabSlot = 'cabA' | 'cabB';
export type Slot = AmpSlot | CabSlot;
/** A stretch of the chain: before the split, line A, line B, after the lines meet again. Without a split everything is in `pre`. */
export type Zone = 'pre' | 'a' | 'b' | 'post';
/** A module in the chain: a pedal, or the place of one of the amps and cabs. */
export type Item = Pedal | Slot;
export type Lines = Record<Zone, Item[]>;
export interface Rig extends Lines {
  name: string; split: boolean; gate: number; riff: string;
  ampA: Amp; ampB: Amp; cabA: Cab; cabB: Cab;
  /** Volume the person chose, in dB. */
  vol?: number;
  /** What brings this patch to the same loudness as the others, in dB. Missing: not measured yet. */
  trim?: number;
  /** Other settings of the same gear (scenes.ts), and which one is on screen. */
  scenes?: Scene[]; scene?: number;
}
const ALL_CAB = [...CAB_PARAMS, ...MIC_PARAMS];
export const ZONES: Zone[] = ['pre', 'a', 'b', 'post'];
export const SLOTS: Slot[] = ['ampA', 'ampB', 'cabA', 'cabB'];
export const MAX_PEDALS = 16;
export const isSlot = (x: unknown): x is Slot => SLOTS.includes(x as Slot);
export const idOf = (x: Item) => (isSlot(x) ? x : x.uid);
export const itemsOf = (r: Lines): Item[] => ZONES.flatMap((z) => r[z]);
export const pedalsOf = (r: Lines): Pedal[] => itemsOf(r).filter((x): x is Pedal => !isSlot(x));
export const find = (r: Lines, id: string): { zone: Zone; index: number; item: Item } | null => {
  for (const zone of ZONES) { const index = r[zone].findIndex((x) => idOf(x) === id); if (index >= 0) return { zone, index, item: r[zone][index] }; }
  return null;
};
/** Change the chain; `f` gets copies of the lines and may edit them in place. */
export const relay = (r: Rig, f: (l: Lines) => void): Rig => { const l: Lines = { pre: [...r.pre], a: [...r.a], b: [...r.b], post: [...r.post] }; f(l); return { ...r, ...l }; };

/** The amp whose sound reaches a cab: the one of the same letter, or the other when only that one is in the chain. */
export const feeder = (r: Rig, cab: CabSlot): AmpSlot => {
  const [own, other]: AmpSlot[] = cab === 'cabA' ? ['ampA', 'ampB'] : ['ampB', 'ampA'];
  return find(r, cab) && !find(r, own) && find(r, other) ? other : own;
};
/** The cab that comes with the amp feeding this one; none for an imported capture. */
export const pairOf = (r: Rig, cab: CabSlot): string | null => { const { id } = r[feeder(r, cab)]; return id === 'custom' ? null : ampDef(id).cab; };
const CAB_SLOTS: CabSlot[] = ['cabA', 'cabB'];
/** The cabs of the chain that play what this amp puts out. */
export const cabsOf = (r: Rig, amp: AmpSlot): CabSlot[] => CAB_SLOTS.filter((s) => find(r, s) && feeder(r, s) === amp);
/** Put a cab back at the end of the line of an amp that has none: the one made for it. */
export const addCab = (r: Rig, amp: AmpSlot): Rig => {
  const s = CAB_SLOTS.find((c) => !find(r, c)), at = find(r, amp);
  if (!s || !at) return r;
  const n = relay(r, (l) => { l[at.zone].push(s); }), id = pairOf(n, s);
  return id && id !== n[s].id ? { ...n, [s]: { ...mkCab(id), p: n[s].p } } : n;
};
/** Put a model in the place of an amp. Its own cab comes along, keeping the knobs; another one can be picked afterwards. */
export const withAmp = (r: Rig, slot: AmpSlot, amp: Amp): Rig => {
  const n: Rig = { ...r, [slot]: { ...amp, p: r[slot].p } };
  for (const s of CAB_SLOTS) { const id = feeder(n, s) === slot && pairOf(n, s); if (id && id !== n[s].id) n[s] = { ...mkCab(id), p: n[s].p }; }
  return n;
};

/** The four classic layouts, from the pedals that go before the amp and the ones that go after. */
export const lay = (routing: Routing, front: Pedal[], back: Pedal[]): Lines & { split: boolean } => ({
  serie: { split: false, pre: [...front, ...back, 'ampA', 'cabA'] as Item[], a: [], b: [], post: [] },
  loop: { split: false, pre: [...front, 'ampA', ...back, 'cabA'] as Item[], a: [], b: [], post: [] },
  wetdry: { split: true, pre: [...front, 'ampA'] as Item[], a: ['cabA'] as Item[], b: [...back, 'cabB'] as Item[], post: [] },
  estereo: { split: true, pre: front, a: ['ampA', 'cabA'] as Item[], b: ['ampB', 'cabB'] as Item[], post: back },
})[routing];
/** Which classic layout the chain still follows, if any. */
export const layoutOf = (r: Rig): Routing | null => {
  const at = (z: Zone, s: Slot) => r[z].indexOf(s);
  if (r.split) return at('a', 'ampA') >= 0 && at('b', 'ampB') >= 0 ? 'estereo' : at('pre', 'ampA') >= 0 && at('a', 'cabA') >= 0 && at('b', 'cabB') >= 0 ? 'wetdry' : null;
  const n = r.pre.length, amp = at('pre', 'ampA'), extra = at('pre', 'ampB') >= 0 || at('pre', 'cabB') >= 0;
  return extra || amp < 0 || at('pre', 'cabA') !== n - 1 ? null : amp === n - 2 ? 'serie' : 'loop';
};
/** Rearrange the pedals of any chain into one of the classic layouts. */
export const arrange = (r: Rig, routing: Routing): Rig => {
  const front: Pedal[] = [], back: Pedal[] = [];
  let past = false;
  for (const x of itemsOf(r)) if (isSlot(x)) past ||= x === 'ampA' || x === 'ampB'; else (past ? back : front).push(x);
  // coming from "everything in front": modulation and ambience at the end of the row go after the amp
  if (!back.length) while (front.length && /^(Mod|Amb)/.test(pedalDef(front[front.length - 1].id).kind)) back.unshift(front.pop()!);
  const n: Rig = { ...r, ...lay(routing, front, back) };
  // a cab that was the pair of its amp stays so when another amp starts feeding it
  for (const s of CAB_SLOTS) { const was = pairOf(r, s), id = pairOf(n, s); if (id && id !== was && r[s].id === was) n[s] = { ...mkCab(id), p: r[s].p }; }
  return n;
};

let seq = 0;
const uid = () => `p${Date.now().toString(36)}${(seq++).toString(36)}`;
const fill = (params: Param[], over: Knobs = {}): Knobs => Object.fromEntries(params.map((p) => [p.id, over[p.id] ?? p.def]));

export const mkPedal = (id: string, p?: Knobs, on = true): Pedal => ({ uid: uid(), id, on, voice: pedalDef(id).voices[0]?.id ?? '', p: fill(pedalDef(id).params, p) });
export const mkAmp = (id: string, voice?: string, p?: Knobs): Amp => ({ id, voice: voice ?? ampDef(id).voices[0]?.id ?? '', p: fill(AMP_PARAMS, p) });
export const mkCab = (id: string, ir?: string, p?: Knobs): Cab => ({ id, ir: ir ?? cabDef(id).irs[0].id, p: fill(ALL_CAB, p) });

type Sketch = Partial<Omit<Rig, keyof Lines | 'split'>> & Pick<Rig, 'name' | 'ampA' | 'cabA'> & { routing?: Routing; pre?: Pedal[]; post?: Pedal[] };
const rig = ({ routing = 'loop', pre = [], post = [], ...r }: Sketch): Rig => ({
  gate: 0, riff: 'brit', ampB: mkAmp('jc120'), cabB: mkCab('jc120cab'), ...r, ...lay(routing, pre, post),
});

/** `trim` comes from engine.levelOf; measure again if a preset or a unit changes its level. */
export const PRESETS: { name: string; style: string; about: string; make: () => Rig }[] = [
  { name: 'Rock de arena', style: 'Rock', about: 'SD-1 empurrando o JCM800, com eco no loop', make: () => rig({ name: 'Rock de arena', trim: -0.6, riff: 'hotrod',
    pre: [mkPedal('cs3', {}, false), mkPedal('sd1', { drive: 3.5, level: 7 }), mkPedal('p90', { speed: 2 }, false)],
    post: [mkPedal('cc', { mix: 2.5, regen: 3, delay: 6.5 }), mkPedal('rv2', { level: 2.5, mode: 6 })],
    ampA: mkAmp('jcm800'), cabA: mkCab('marshall') }) },
  { name: 'Limpo anos 80', style: 'Limpo', about: 'Compressor, chorus e muito brilho', make: () => rig({ name: 'Limpo anos 80', trim: -3.4, riff: 'smooth',
    pre: [mkPedal('dyna'), mkPedal('ce2', { rate: 2.5, depth: 5.5 })], post: [mkPedal('dd3', { level: 3 }), mkPedal('rv2', { level: 3.5, mode: 6 })],
    ampA: mkAmp('jc120'), cabA: mkCab('jc120cab') }) },
  { name: 'Blues de bar', style: 'Blues', about: 'Tube Screamer em um Deluxe Reverb com reverb de mola', make: () => rig({ name: 'Blues de bar', trim: 1.4, riff: 'mayer', routing: 'serie',
    pre: [mkPedal('ts808', { drive: 4, level: 6 })], post: [mkPedal('tr2', { depth: 4 }, false), mkPedal('rv2', { level: 2.5, mode: 9 })],
    ampA: mkAmp('deluxe', undefined, { gain: 6 }), cabA: mkCab('deluxecab') }) },
  { name: 'Psicodelia 1968', style: 'Fuzz', about: 'Fuzz Face e phaser em um Twin Reverb, com wah à espera', make: () => rig({ name: 'Psicodelia 1968', trim: -6.7, riff: 'cream', routing: 'serie',
    pre: [mkPedal('wah2', { pos: 6 }, false), mkPedal('ff'), mkPedal('p90')], post: [mkPedal('cc', { mix: 4, delay: 5 })],
    ampA: mkAmp('twin'), cabA: mkCab('twin') }) },
  { name: 'Sino britânico', style: 'Crunch', about: 'Klon Centaur em um AC15', make: () => rig({ name: 'Sino britânico', trim: -1.8, riff: 'brit',
    pre: [mkPedal('klon')], post: [mkPedal('tr2', { rate: 4, depth: 4 }), mkPedal('rv2', { level: 2.5, mode: 9 })],
    ampA: mkAmp('ac15'), cabA: mkCab('ac15cab') }) },
  { name: 'Garagem 1991', style: 'Grunge', about: 'DS-1 e chorus, sem cerimônia', make: () => rig({ name: 'Garagem 1991', trim: -12.4, riff: 'progression', routing: 'serie',
    pre: [mkPedal('ds1', { dist: 5, tone: 4.5 }), mkPedal('ce2', { depth: 5 })], post: [mkPedal('rv2', { level: 1.5, mode: 1 })],
    ampA: mkAmp('twin', 'n'), cabA: mkCab('marshall', 'q') }) },
  { name: 'Shoegaze', style: 'Ambiente', about: 'Big Muff em dois amps, eco e hall', make: () => rig({ name: 'Shoegaze', trim: -9.4, riff: 'celestial', routing: 'estereo',
    pre: [mkPedal('muff', { tone: 4.5 })], post: [mkPedal('ce2', { rate: 1.5, depth: 6 }), mkPedal('dd3', { level: 5, fback: 5, time: 4 }), mkPedal('rv2', { level: 6, time: 8, mode: 4 })],
    ampA: mkAmp('ac15', undefined, { master: 6.5 }), cabA: mkCab('ac15cab'), ampB: mkAmp('jc120', undefined, { master: 2.2 }), cabB: mkCab('jc120cab') }) },
  { name: 'Lead wet/dry', style: 'Solo', about: 'Solo seco de um lado, efeitos do outro', make: () => rig({ name: 'Lead wet/dry', trim: -5.2, riff: 'lead', routing: 'wetdry', gate: 2,
    pre: [mkPedal('ts808', { drive: 5 })], post: [mkPedal('ce2', { rate: 1.5 }), mkPedal('dd3', { level: 5, fback: 5, time: 4 }), mkPedal('rv2', { level: 4, mode: 6 })],
    ampA: mkAmp('mark4'), cabA: mkCab('mark4cab', undefined, { level: 6.5 }), cabB: mkCab('marshall', undefined, { level: 3.5 }) }) },
  { name: 'Metal moderno', style: 'Metal', about: 'Tube Screamer apertando o 6505+', make: () => rig({ name: 'Metal moderno', trim: -2.3, riff: 'metalcore', gate: 5,
    pre: [mkPedal('ts808', { drive: 1, tone: 6, level: 7 })], post: [mkPedal('rv2', { level: 1, mode: 1 }, false)],
    ampA: mkAmp('p6505', 'r', { gain: 4 }), cabA: mkCab('p6505cab') }) },
  { name: 'Motosserra sueca', style: 'Death', about: 'HM-2 no talo', make: () => rig({ name: 'Motosserra sueca', trim: -3.4, riff: 'decapitated', gate: 5,
    pre: [mkPedal('hm2b')], ampA: mkAmp('p6505', 'g', { gain: 3 }), cabA: mkCab('marshall') }) },
];

/** Rebuild a rig from outside data (a link, storage), keeping only what the catalog knows. */
export function sanitize(raw: unknown): Rig | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, any>;
  const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? Math.min(10, Math.max(0, v)) : d);
  const knobs = (params: Param[], p: any): Knobs => Object.fromEntries(params.map((q) => [q.id, num(p?.[q.id], q.def)]));
  /** A voice the catalog knows, or the hash of an imported capture. */
  const voice = (x: any, all: { id: string }[]): { voice: string; file?: string } =>
    x.id === 'custom' ? { voice: x.voice, file: typeof x.file === 'string' ? x.file.slice(0, 60) : undefined } : { voice: all.some((v) => v.id === x.voice) ? x.voice : all[0].id };
  const known = (x: any, all: { id: string }[]) => all.some((d) => d.id === x?.id) && (x.id !== 'custom' || /^[0-9a-f]{12}$/.test(x.voice));
  let room = MAX_PEDALS;
  const renamed = new Map<string, Pedal>(); // pedals get new ids here; scenes still use the old ones
  const seen = new Set<string>();
  const items = (a: any): Item[] => (Array.isArray(a) ? a : []).flatMap((x): Item[] => {
    if (isSlot(x)) { if (seen.has(x)) return []; seen.add(x); return [x]; }
    if (!known(x, PEDALS) || room-- <= 0) return [];
    const made: Pedal = { uid: uid(), id: x.id, on: x.on !== false, ...voice(x, pedalDef(x.id).voices), p: knobs(pedalDef(x.id).params, x.p), ...(typeof x.div === 'string' && /^\w{1,3}$/.test(x.div) && { div: x.div }) };
    if (typeof x.uid === 'string') renamed.set(x.uid, made);
    return [made];
  });
  const pre = items(r.pre), a = items(r.a), b = items(r.b), post = items(r.post);
  // rigs saved before the chain was free name a routing and list only pedals
  const lines = ROUTINGS.some((x) => x.id === r.routing) ? lay(r.routing, pre as Pedal[], post as Pedal[])
    : r.split ? { split: true, pre, a, b, post } : { split: false, pre: [...pre, ...a, ...b, ...post], a: [], b: [], post: [] };
  const amp = (a: any, d: string): Amp => {
    const ok = known(a, AMPS), def = ampDef(ok ? a.id : d);
    return { id: def.id, ...voice(ok ? a : { id: d }, def.voices), p: knobs(AMP_PARAMS, a?.p) };
  };
  const cab = (c: any, d: string): Cab => {
    const def = CABS.find((x) => x.id === c?.id && x.id !== 'custom') ?? cabDef(d);
    return { id: def.id, ir: def.irs.some((v) => v.id === c?.ir) ? c.ir : def.irs[0].id, p: knobs(ALL_CAB, c?.p) };
  };
  const within = (v: unknown, top: number) => (typeof v === 'number' && isFinite(v) ? Math.min(top, Math.max(-top, v)) : undefined);
  const scenes = (Array.isArray(r.scenes) ? r.scenes.slice(0, 4) : []).filter((s: any) => s && typeof s === 'object' && s.mods && typeof s.mods === 'object').map((s: any, i: number): Scene => ({
    name: typeof s.name === 'string' ? s.name.slice(0, 16) : `Cena ${i + 1}`, gate: num(s.gate, 0), vol: within(s.vol, 12) ?? 0,
    mods: Object.fromEntries(Object.entries(s.mods as Record<string, any>).flatMap(([k, m]): [string, Scene['mods'][string]][] => {
      if (isSlot(k)) return [[k, { p: knobs(k.startsWith('amp') ? AMP_PARAMS : ALL_CAB, m?.p) }]];
      const now = renamed.get(k);
      return now ? [[now.uid, { id: m?.id === now.id ? now.id : undefined, p: m?.id === now.id ? knobs(pedalDef(now.id).params, m?.p) : {}, on: m?.on !== false, div: typeof m?.div === 'string' && /^\w{1,3}$/.test(m.div) ? m.div : undefined }]] : [];
    })),
  }));
  return {
    name: typeof r.name === 'string' && r.name.trim() ? r.name.slice(0, 40) : 'Sem nome',
    ...lines,
    gate: num(r.gate, 0), riff: RIFFS.some((x) => x.id === r.riff) ? r.riff : 'brit',
    ampA: amp(r.ampA, 'deluxe'), ampB: amp(r.ampB, 'jc120'), cabA: cab(r.cabA, 'marshall'), cabB: cab(r.cabB, 'jc120cab'),
    vol: within(r.vol, 12) ?? 0, trim: within(r.trim, 24),
    ...(scenes.length > 1 && { scenes, scene: Number.isInteger(r.scene) && r.scene >= 0 && r.scene < scenes.length ? r.scene : 0 }),
  };
}

export const encodeRig = (r: Rig) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(r)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const decodeRig = (s: string): Rig | null => {
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    return sanitize(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))));
  } catch { return null; }
};

const KEY = 'pedal-lab:rigs';
export const loadSaved = (): Rig[] => {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown[]).map(sanitize).filter((x): x is Rig => !!x); } catch { return []; }
};
export const storeSaved = (rigs: Rig[]) => {
  try { localStorage.setItem(KEY, JSON.stringify(rigs)); return true; } catch { return false; }
};
