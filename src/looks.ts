import { PEDAL_ART } from './art';
import { AMPS, AMP_KINDS, CABS, KINDS, PEDALS } from './catalog';
import data from './captures.json';
import type { Mine } from './library';

/** Module families, as printed on the tiles of the chain. */
export type Tag = 'CMP' | 'WAH' | 'DRV' | 'DST' | 'MOD' | 'DLY' | 'RVB' | 'NR' | 'AMP' | 'CAB';
export const TAG_COLOR: Record<Tag, string> = {
  CMP: '#4b8df0', WAH: '#e8b23a', DRV: '#35b274', DST: '#dd4b42', MOD: '#22a3b8', DLY: '#c64b92', RVB: '#e58a35', NR: '#aab0bb', AMP: '#9b7a52', CAB: '#6d7486',
};

/** How a model is called on screen and which family it belongs to. Its drawing lives in src/art, under the same id. */
export interface Look { id: string; name: string; what: string; tag: Tag; /** Outline of its tile in the chain. */ shape?: 'tall' | 'wide' | 'round' | 'wedge' | 'slab' }
type Row = Record<string, [name: string, what: string, tag: Tag]>;
const SLAB = ['cs3', 'sd1', 'bd2', 'ds1', 'mt2', 'hm2b', 'ce2', 'tr2', 'dd3', 'rv2', 'os2', 'ts808', 'ts9'];
const shape = (id: string): Look['shape'] => (id === 'wah2' ? 'wedge' : id === 'ff' ? 'round' : SLAB.includes(id) ? 'slab' : (PEDAL_ART[id]?.w ?? 0) > 80 ? 'wide' : 'tall');
const looks = (rows: Row, pedals = false): Record<string, Look> => Object.fromEntries(Object.entries(rows).map(([id, [name, what, tag]]) => [id, { id, name, what, tag, ...(pedals && { shape: shape(id) }) }]));

const PEDAL = looks({
  wah2: ['Vox King Wah', 'Wah', 'WAH'],
  dyna: ['MXR Dyna Comp', 'Compressor', 'CMP'],
  cs3: ['Boss CS-3', 'Compressor', 'CMP'],
  ts808: ['Ibanez TS808', 'Overdrive', 'DRV'],
  klon: ['Klon Centaur', 'Overdrive', 'DRV'],
  sd1: ['Boss SD-1', 'Overdrive', 'DRV'],
  bd2: ['Boss BD-2', 'Overdrive', 'DRV'],
  ds1: ['Boss DS-1', 'Distorção', 'DST'],
  rat: ['ProCo RAT', 'Distorção', 'DST'],
  muff: ['EHX Big Muff Pi', 'Fuzz', 'DST'],
  ff: ['Fuzz Face', 'Fuzz', 'DST'],
  mt2: ['Boss MT-2', 'Distorção', 'DST'],
  hm2b: ['Boss HM-2W', 'Distorção', 'DST'],
  p90: ['MXR Phase 90', 'Phaser', 'MOD'],
  ce2: ['Boss CE-2', 'Chorus', 'MOD'],
  tr2: ['Boss TR-2', 'Trêmolo', 'MOD'],
  cc: ['MXR Carbon Copy', 'Delay', 'DLY'],
  dd3: ['Boss DD-3', 'Delay', 'DLY'],
  rv2: ['Boss RV-2', 'Reverb', 'RVB'],
  ...Object.fromEntries(data.pedals.map((p) => [p.id, [p.short, p.what, p.kind === 'Dinâmica' ? 'CMP' : p.kind === 'Drive' ? 'DRV' : 'DST'] as Row[string]])),
  custom: ['Captura', 'Sua captura', 'DRV'],
}, true);
const AMP = looks({
  deluxe: ['Fender Deluxe Reverb', 'Amp limpo', 'AMP'],
  twin: ['Fender Twin Reverb', 'Amp limpo', 'AMP'],
  ac15: ['Vox AC15', 'Amp de crunch', 'AMP'],
  jc120: ['Roland JC-120', 'Amp limpo', 'AMP'],
  jcm800: ['Marshall JCM800', 'Amp de alto ganho', 'AMP'],
  mark4: ['Mesa Mark IV', 'Amp de alto ganho', 'AMP'],
  p6505: ['Peavey 6505+', 'Amp de alto ganho', 'AMP'],
  ...Object.fromEntries(data.amps.map((a) => [a.id, [a.short, a.group === 'Limpos' ? 'Amp limpo' : a.group === 'Crunch' ? 'Amp de crunch' : 'Amp de alto ganho', 'AMP'] as Row[string]])),
  custom: ['Captura', 'Sua captura', 'AMP'],
});
const CAB = looks({
  marshall: ['Marshall 4x12', 'Gabinete fechado', 'CAB'],
  mesa: ['Mesa 4x12', 'Gabinete fechado', 'CAB'],
  ac30cab: ['Vox AC30 2x12', 'Gabinete aberto', 'CAB'],
  twin: ['Fender Twin 2x12', 'Gabinete aberto', 'CAB'],
  princeton: ['Fender Princeton 1x10', 'Gabinete aberto', 'CAB'],
  ampeg: ['Ampeg 8x10', 'Gabinete de baixo', 'CAB'],
  custom: ['Resposta .wav', 'Seu arquivo', 'CAB'],
});
export const GATE_LOOK: Look = { id: 'gate', name: 'Gate', what: 'Redutor de ruído', tag: 'NR', shape: 'tall' };

/** `name`: what the person called their own capture. */
export const pedalLook = (id: string, name?: string): Look => (name ? { ...PEDAL[id], name } : PEDAL[id]);
export const ampLook = (id: string, name?: string): Look => (name ? { ...AMP[id], name } : AMP[id]);
export const cabLook = (id: string) => CAB[id];

/** A row in the model list. `find` also matches the real gear, so “808” or “Marshall” still work. */
export interface Model { id: string; look: Look; find: string; group?: string }
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const matches = (m: Model, q: string) => plain(m.find).includes(plain(q.trim()));
export const PEDAL_MODELS: Model[] = PEDALS.filter((p) => p.id !== 'custom').sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)).map((p) => ({ id: p.id, look: PEDAL[p.id], group: p.kind, find: `${PEDAL[p.id].name} ${PEDAL[p.id].what} ${p.brand} ${p.name} ${p.kind}` }));
export const AMP_MODELS: Model[] = AMPS.filter((a) => a.id !== 'custom').sort((a, b) => AMP_KINDS.indexOf(a.kind!) - AMP_KINDS.indexOf(b.kind!)).map((a) => ({ id: a.id, look: AMP[a.id], group: a.kind, find: `${AMP[a.id].name} ${a.brand} ${a.name}` }));
export const CAB_MODELS: Model[] = CABS.map((c) => ({ id: c.id, look: CAB[c.id], find: `${CAB[c.id].name} ${c.brand} ${c.name}` }));
/** The person's own captures as rows of the model list, after the built-in ones. */
export const MINE = 'Suas capturas';
export const mineModels = (l: Mine[], kind: Mine['kind']): Model[] => l.filter((m) => m.kind === kind).map((m) => ({ id: `custom:${m.id}`, look: (kind === 'amp' ? ampLook : pedalLook)('custom', m.name), group: MINE, find: `${m.name} captura` }));
