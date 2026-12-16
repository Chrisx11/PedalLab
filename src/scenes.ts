import { SLOTS, isSlot, itemsOf, relay, ZONES, type Knobs, type Rig } from './state';

/** One way of playing a patch: the same gear, with other pedals on and other knob positions. */
export interface Scene { name: string; gate: number; vol: number; mods: Record<string, { id?: string; p: Knobs; on?: boolean; div?: string }> }
export const MAX_SCENES = 4, VOL = 12;

const snap = (r: Rig, name: string): Scene => ({
  name, gate: r.gate, vol: r.vol ?? 0,
  mods: Object.fromEntries([...SLOTS.map((s) => [s, { p: r[s].p }] as const), ...itemsOf(r).flatMap((x) => (isSlot(x) ? [] : [[x.uid, { id: x.id, p: x.p, on: x.on, div: x.div }] as const]))]),
});
/** The scenes of a rig, with what is on screen written into the one in use. */
export const scenesOf = (r: Rig): Scene[] => (r.scenes ?? []).map((s, i) => (i === (r.scene ?? 0) ? snap(r, s.name) : s));
/** Put the knobs and switches of a scene in place. Gear that came later stays as it is. */
const wear = (r: Rig, s: Scene): Rig => {
  const n = relay({ ...r, gate: s.gate, vol: s.vol }, (l) => ZONES.forEach((z) => { l[z] = l[z].map((x) => {
    const m = isSlot(x) ? undefined : s.mods[x.uid];
    return isSlot(x) || !m ? x : { ...x, on: m.on ?? x.on, ...(m.id === x.id && { p: { ...x.p, ...m.p }, div: m.div }) };
  }); }));
  for (const k of SLOTS) if (s.mods[k]) (n as any)[k] = { ...n[k], p: { ...n[k].p, ...s.mods[k].p } };
  return n;
};
export const goScene = (r: Rig, i: number): Rig => {
  const scenes = scenesOf(r);
  return !scenes[i] || i === (r.scene ?? 0) ? r : { ...wear(r, scenes[i]), scenes, scene: i };
};
/** The rig as it opens: in its first scene. */
export const atFirst = (r: Rig) => goScene(r, 0);
/** A new scene starts as a copy of the sound on screen. */
export const addScene = (r: Rig, name?: string): Rig => {
  const had = r.scenes?.length ? scenesOf(r) : [snap(r, 'Cena 1')];
  return had.length >= MAX_SCENES ? r : { ...r, scenes: [...had, snap(r, name ?? `Cena ${had.length + 1}`)], scene: had.length };
};
/** With only one left there is nothing to switch, so the patch goes back to having no scenes. */
export const dropScene = (r: Rig, i: number): Rig => {
  const all = scenesOf(r), left = all.filter((_, k) => k !== i), now = r.scene ?? 0, n = i === now ? wear(r, left[Math.min(i, left.length - 1)]) : r;
  return left.length < 2 ? { ...(i === now ? n : r), scenes: undefined, scene: undefined } : { ...n, scenes: left, scene: i === now ? Math.min(i, left.length - 1) : now > i ? now - 1 : now };
};
export const editScene = (r: Rig, i: number, e: { name?: string; vol?: number }): Rig => {
  const scenes = scenesOf(r).map((s, k) => (k === i ? { ...s, ...e } : s));
  return { ...r, scenes, ...(i === (r.scene ?? 0) && e.vol !== undefined && { vol: e.vol }) };
};
