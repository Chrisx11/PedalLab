import { AMPS, CABS, PEDALS } from './catalog';

/** Module families, as printed on the tiles of the chain. */
export type Tag = 'CMP' | 'WAH' | 'DRV' | 'DST' | 'MOD' | 'DLY' | 'RVB' | 'NR' | 'AMP' | 'CAB';
export const TAG_COLOR: Record<Tag, string> = {
  CMP: '#4b8df0', WAH: '#e8b23a', DRV: '#35b274', DST: '#dd4b42', MOD: '#22a3b8', DLY: '#c64b92', RVB: '#e58a35', NR: '#aab0bb', AMP: '#9b7a52', CAB: '#6d7486',
};

/** How a model is drawn and what the firmware calls it. The real gear behind it lives in catalog.ts. */
export interface Look {
  name: string; what: string; tag: Tag;
  body: string; ink: string;
  /** Outline of the enclosure and what it is made of. */
  shape?: 'tall' | 'wide' | 'round' | 'wedge' | 'slab';
  mat?: 'enamel' | 'hammer' | 'brushed' | 'sparkle' | 'matte';
  /** Middle knob lower than its neighbours. */
  tri?: boolean;
  knob?: 'black' | 'cream' | 'metal';
  type?: 'wide' | 'slim' | 'heavy' | 'script' | 'fat' | 'tech';
  /** Amps and cabs: grille cloth; cabs: how many speakers. */
  cloth?: string; speakers?: number;
  /** Amps: colour of the control panel and its lettering. */
  panel?: string; panelInk?: string;
}
const L = (name: string, what: string, tag: Tag, body: string, ink: string, x: Partial<Look> = {}): Look => ({ name, what, tag, body, ink, ...x });

const PEDAL: Record<string, Look> = {
  wah2: L('Crown Wah', 'Wah', 'WAH', '#33353a', '#e9e4d6', { shape: 'wedge', mat: 'hammer', knob: 'metal', type: 'script' }),
  dyna: L('Red Comp', 'Compressor', 'CMP', '#a81a25', '#fff', { shape: 'tall', mat: 'enamel', type: 'fat' }),
  cs3: L('Blue Comp', 'Compressor', 'CMP', '#1f55a8', '#eef5ff', { shape: 'slab', mat: 'sparkle', type: 'slim', knob: 'metal' }),
  ts808: L('Green OD', 'Overdrive', 'DRV', '#3c8d62', '#f4f1dc', { shape: 'tall', mat: 'enamel', type: 'heavy', tri: true }),
  klon: L('Gold OD', 'Overdrive', 'DRV', '#b98f3d', '#35110e', { shape: 'wide', mat: 'brushed', type: 'script' }),
  sd1: L('Yellow OD', 'Overdrive', 'DRV', '#dfb526', '#1d1a0c', { shape: 'slab', mat: 'enamel', type: 'heavy', tri: true }),
  bd2: L('Blues OD', 'Overdrive', 'DRV', '#276fae', '#f6f0d4', { shape: 'tall', mat: 'sparkle', type: 'script', knob: 'cream', tri: true }),
  ds1: L('Orange DS', 'Distorção', 'DST', '#d9622a', '#21110a', { shape: 'slab', mat: 'enamel', type: 'fat' }),
  rat: L('Rodent', 'Distorção', 'DST', '#232427', '#efeee9', { shape: 'wide', mat: 'matte', type: 'heavy' }),
  muff: L('Wall Fuzz', 'Fuzz', 'DST', '#b3b7bb', '#8f141b', { shape: 'wide', mat: 'brushed', type: 'fat' }),
  ff: L('Round Fuzz', 'Fuzz', 'DST', '#9c222b', '#f5ead9', { shape: 'round', mat: 'hammer', type: 'fat' }),
  mt2: L('Dark Metal', 'Distorção', 'DST', '#34373d', '#e0b65a', { shape: 'slab', mat: 'hammer', type: 'tech', knob: 'metal' }),
  hm2b: L('Chainsaw', 'Distorção', 'DST', '#1b1c1e', '#ef7a2c', { shape: 'slab', mat: 'matte', type: 'tech' }),
  p90: L('Phase 4', 'Phaser', 'MOD', '#d06c2b', '#1d0f07', { shape: 'tall', mat: 'enamel', type: 'fat' }),
  ce2: L('Analog Chorus', 'Chorus', 'MOD', '#67aecd', '#0b2430', { shape: 'slab', mat: 'enamel', type: 'script', knob: 'metal' }),
  tr2: L('Pulse Trem', 'Trêmolo', 'MOD', '#27796a', '#eef6e8', { shape: 'tall', mat: 'hammer', type: 'script', knob: 'cream', tri: true }),
  cc: L('Dark Echo', 'Delay', 'DLY', '#1f4534', '#dcebdf', { shape: 'tall', mat: 'sparkle', type: 'tech', tri: true }),
  dd3: L('Digital Delay', 'Delay', 'DLY', '#d4d6d7', '#17346b', { shape: 'slab', mat: 'matte', type: 'slim' }),
  rv2: L('Space Verb', 'Reverb', 'RVB', '#5d616a', '#fff', { shape: 'slab', mat: 'brushed', type: 'tech', knob: 'cream' }),
};
const AMP: Record<string, Look> = {
  deluxe: L('Lux', 'Amp limpo', 'AMP', '#1c1c1e', '#f5f4ef', { panel: '#26282c', cloth: '#6d7172', type: 'script' }),
  twin: L('Black Twin', 'Amp limpo', 'AMP', '#18181a', '#f5f4ef', { panel: '#202226', cloth: '#7d7b70', type: 'script' }),
  ac15: L('Chime 15', 'Amp de crunch', 'AMP', '#2b1513', '#f2dca6', { panel: '#5c1d1a', cloth: '#54291f', type: 'script', knob: 'cream' }),
  jc120: L('Jazz 120', 'Amp limpo', 'AMP', '#202226', '#e9eef4', { panel: '#b4bbc3', panelInk: '#171d25', cloth: '#3c4249', type: 'slim' }),
  jcm800: L('Brit 800', 'Amp de alto ganho', 'AMP', '#171718', '#f5f4ef', { panel: '#bd954a', panelInk: '#1b1608', cloth: '#26262a', type: 'script' }),
  mark4: L('Cali IV', 'Amp de alto ganho', 'AMP', '#131315', '#e9e2cf', { panel: '#1b1c1f', cloth: '#2e2723', type: 'tech', knob: 'metal' }),
  p6505: L('Block 65', 'Amp de alto ganho', 'AMP', '#111113', '#eceff3', { panel: '#bfc3c9', panelInk: '#17191d', cloth: '#1f2023', type: 'heavy' }),
  custom: L('Captura .nam', 'Seu arquivo', 'AMP', '#1d1f24', '#e8ecf5', { panel: '#2a2d34', cloth: '#2d3139', type: 'tech' }),
};
const CAB: Record<string, Look> = {
  marshall: L('Brit 4x12', 'Gabinete fechado', 'CAB', '#171718', '#f5f4ef', { cloth: '#26262a', speakers: 4, type: 'script' }),
  mesa: L('Cali 4x12', 'Gabinete fechado', 'CAB', '#131315', '#e9e2cf', { cloth: '#2e2723', speakers: 4, type: 'tech' }),
  ac30cab: L('Chime 2x12', 'Gabinete aberto', 'CAB', '#2b1513', '#f2dca6', { cloth: '#54291f', speakers: 2, type: 'script' }),
  twin: L('Black 2x12', 'Gabinete aberto', 'CAB', '#18181a', '#f5f4ef', { cloth: '#7d7b70', speakers: 2, type: 'script' }),
  princeton: L('Lux 1x10', 'Gabinete aberto', 'CAB', '#1c1c1e', '#f5f4ef', { cloth: '#6d7172', speakers: 1, type: 'script' }),
  ampeg: L('Fridge 8x10', 'Gabinete de baixo', 'CAB', '#1a1b1e', '#dfe4ee', { cloth: '#4a505b', speakers: 8, type: 'slim' }),
  custom: L('Resposta .wav', 'Seu arquivo', 'CAB', '#1d1f24', '#e8ecf5', { cloth: '#2d3139', speakers: 1, type: 'tech' }),
};
export const GATE_LOOK = L('Gate', 'Redutor de ruído', 'NR', '#9fa5af', '#15181e', { shape: 'tall', mat: 'brushed', type: 'tech' });

export const pedalLook = (id: string) => PEDAL[id];
export const ampLook = (id: string) => AMP[id];
export const cabLook = (id: string) => CAB[id];

/** A row in the model list. `find` also matches the real gear, so “808” or “Marshall” still work. */
export interface Model { id: string; look: Look; find: string; group?: string }
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const matches = (m: Model, q: string) => plain(m.find).includes(plain(q.trim()));
export const PEDAL_MODELS: Model[] = PEDALS.map((p) => ({ id: p.id, look: PEDAL[p.id], group: p.kind, find: `${PEDAL[p.id].name} ${PEDAL[p.id].what} ${p.brand} ${p.name} ${p.kind}` }));
export const AMP_MODELS: Model[] = AMPS.map((a) => ({ id: a.id, look: AMP[a.id], find: `${AMP[a.id].name} ${a.brand} ${a.name}` }));
export const CAB_MODELS: Model[] = CABS.map((c) => ({ id: c.id, look: CAB[c.id], find: `${CAB[c.id].name} ${c.brand} ${c.name}` }));
