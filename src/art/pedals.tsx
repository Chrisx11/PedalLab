import type { ReactNode } from 'react';
import { BLACK, D, FLAT, Fit, R, T, spread, stomp, type Art, type At, type Box, type Cap } from './kit';

/** Fronts of the pedals, drawn after photos of the real units. Nothing here is a copied picture: shapes, strokes and look-alike fonts. */

const disc = (c: string): Cap => ({ k: 'disc', c, tip: '#fff' }), peg = (c: string, tip = '#111'): Cap => ({ k: 'peg', c, tip });
const ALU = '#d5d7da', GOLD = '#d9b27c', WHITE: Cap = { k: 'flute', c: '#eceae4', tip: '#222' };
const body = (w: number, h: number, c: string, m = 'enamel', r = '5'): Box => ({ at: [0, 0, w, h], c, m: `metal ${m}`, r });

/* ---------- Boss compact ---------- */
interface Compact { c: string; m?: string; ink: string; title: [text: string, len: number, y: number, size: number, right?: number][]; cap: Cap; caps?: Record<number, Cap>; knobs: Art['knobs']; neck?: string; neckInk?: string; names?: string[]; extra?: ReactNode; badge?: ReactNode; dots?: boolean }
const BOSS_PAD = <g>
  {[['#ffffff2e', 0.35], ['#000000b0', 0]].map(([c, d]) => <g key={c} transform={`translate(0 ${d})`} color={c as string}>
    <R at={[6.5, 4.6, 7.6, 7.6]} r={0.8} s={c as string} sw={0.9} /><D d="M8.6 6.2v4.4h3.4V8.4H8.8" s={c as string} w={1} />
    <T x={15.6} y={12} s={9.4} a="start" wt={900} wd={125} len={30}>BOSS</T>
  </g>)}
</g>;
function boss(o: Compact): Art {
  const neck: Box[] = [{ at: [3, 0, 54, 35], c: o.c, m: `metal ${o.m ?? 'enamel'}`, r: '3 3 0 0' }];
  if (o.neck) neck.push({ at: [4.6, 1.6, 50.8, 29.6], c: o.neck, m: 'print', r: '1.5' });
  return {
    w: 60, h: 100, ink: o.ink, label: o.neckInk, names: o.names, cap: o.cap, caps: o.caps, knobs: o.knobs, ticks: o.dots === false ? undefined : 'dots', led: [30, 6.6, 2.6], jacks: [34, 10, 0],
    boxes: [...neck, { at: [0, 32.4, 60, 67.6], c: o.c, m: `metal ${o.m ?? 'enamel'}`, r: '3.4 3.4 3 3' }],
    foots: [{ at: [3.6, 65.6, 52.8, 31.4], k: 'pad', art: <svg viewBox="0 0 52.8 31.4">{BOSS_PAD}{o.badge}</svg> }],
    draw: <>
      <g color={o.neckInk ?? o.ink}><T x={30} y={4.2} s={2.7}>CHECK</T></g>
      <D d="M9 40.4H3.6m2-2-2 2 2 2" s={o.ink} w={1} /><T x={10.4} y={41.8} s={4} a="start" wt={650}>OUTPUT</T>
      <D d="M56.6 40.4h-5.4m2-2-2 2 2 2" s={o.ink} w={1} /><T x={50} y={41.8} s={4} a="end" wt={650}>INPUT</T>
      {o.title.map(([t, len, y, s, right]) => <T key={t} x={right ?? 56} y={y} s={s} f="boss" a="end" len={len} b={s * 0.05}>{t}</T>)}
      {o.extra}
    </>,
  };
}
const TWO: Art['knobs'] = [[14.5, 14.5, 18], [45.5, 14.5, 18]];
const THREE: Art['knobs'] = [[14, 13, 17.5], [30, 22.2, 12.6, -8.2], [46, 13, 17.5]];
const FOUR: Art['knobs'] = spread(4, 10, 50).map((x) => [x, 14, 11.6, 9.2]);

/* ---------- MXR ---------- */
interface Mxr { c: string; m?: string; ink: string; knobs: Art['knobs']; names?: string[]; y?: number; foot: ReactNode; cap?: Cap }
function mxr(o: Mxr): Art {
  const y = o.y ?? 44;
  return {
    w: 55, h: 100, ink: o.ink, cap: o.cap ?? BLACK, knobs: o.knobs, names: o.names, boxes: [body(55, 100, o.c, o.m)], led: [27.5, y + 17, 2.6], foots: [stomp(27.5, y + 31, 13.5)], jacks: [40, 11, 0],
    draw: <>
      <R at={[13.6, y, 27.8, 11]} r={2.6} s={o.ink} sw={0.95} /><T x={27.5} y={y + 8.2} s={7.4} wt={850} wd={125} len={21.6}>MXR</T>
      <T x={5.6} y={y + 8} s={3.4} r={-90} wt={600}>OUTPUT</T><T x={49.4} y={y + 8} s={3.4} r={90} wt={600}>INPUT</T>
      {o.foot}
    </>,
  };
}
const TRIO: Art['knobs'] = [[11.5, 27, 18.5], [27.5, 11, 18.5], [43.5, 27, 18.5]];

/** Two knobs on top, the middle one lower: the most common three-knob layout. */
const tri = (w: number, s: number, y = 14, drop = 12, small = s): Art['knobs'] => [[s * 0.5 + 4, y, s], [w / 2, y + drop, small], [w - s * 0.5 - 4, y, s]];

const scallops = (w: number, y: number, rows: number, r: number, c: string) => <g fill="none" stroke={c} strokeWidth={0.45}>
  {Array.from({ length: rows }, (_, j) => Array.from({ length: Math.ceil(w / (2 * r)) + 1 }, (_, i) => [1, 0.72, 0.44].map((k) => <path key={`${i}.${j}.${k}`} d={`M${i * 2 * r + (j % 2 ? -r : 0) - r * k} ${y + j * r}a${r * k} ${r * k} 0 0 1 ${2 * r * k} 0`} />)))}
</g>;

export const PEDAL_ART: Record<string, Art> = {
  wah2: {
    w: 74, h: 100, ink: '#f2efe6', label: '#e9ecf0', cap: FLAT, ticks: 'arc', knobs: [[60, 18, 18], [60, 50, 18]], led: [60, 78, 3.4], jacks: undefined,
    boxes: [{ at: [0, 1, 38, 98], c: '#16171a', m: 'metal hammer', r: '9 9 11 11' }, { at: [2.6, 2, 33, 96], c: '#c9ccd1', m: 'chrome tilt', r: '6 6 9 9' }, { at: [5.2, 4, 27.8, 14.6], c: '#141416', m: 'print tilt', r: '1' }, { at: [5.2, 20.4, 27.8, 75], c: '#222428', m: 'ribs tilt', r: '1 1 5 5' }],
    foots: [{ at: [2.6, 2, 33, 96], k: 'ghost' }],
    draw: <g className="tilt-art">
      <D d="M9.6 9.4 8.8 5.6l2.2 2 1.4-2.4 1.4 2.4 1.4-2.4 1.4 2.4 2.2-2-.8 3.8z" c="#f2efe6" /><T x={9.4} y={12.9} s={3.8} a="start" wt={850} wd={125} len={13}>KING</T>
      <T x={19.1} y={17.4} s={4.6} f="didone" len={24}>VOX-WAH</T>
    </g>,
  },
  dyna: mxr({ c: '#d3202b', m: 'grainy', ink: '#16090a', knobs: [[14.4, 17, 24.5, 16.6], [40.6, 17, 24.5, 16.6]], y: 40, foot: <T x={27.5} y={90} s={6} f="wide" len={40}>dyna comp</T> }),
  p90: mxr({ c: '#e0601f', m: 'grainy', ink: '#1d0c04', knobs: [[27.5, 15.4, 27, 18]], y: 40, cap: disc(ALU), foot: <T x={27.5} y={90} s={6.6} f="wide" len={37}>phase 90</T> }),
  cc: mxr({ c: '#1c3a24', m: 'sparkle', ink: '#f3f6f2', knobs: TRIO, foot: <><T x={27.5} y={90.5} s={6.6} f="wide" len={47} b={0.4}>carbon copy</T><T x={27.5} y={95.6} s={4} f="wide" len={31} b={0.25}>analog delay</T></> }),
  m77: mxr({ c: '#c6a153', m: 'brushed', ink: '#1a1408', knobs: TRIO, names: ['Gain', 'Tone', 'Output'], foot: <><T x={25} y={87.6} s={2.7} wd={125} len={34} k={-12}>CUSTOM BADASS</T><T x={28} y={95} s={8.6} f="oleo" len={43} r={-3}>Modified O.D.</T></> }),
  mxr78: mxr({ c: '#a81a24', m: 'sparkle', ink: '#f8eeee', knobs: TRIO, names: ['Distortion', 'Tone', 'Output'], foot: <><T x={28} y={87.4} s={2.7} wd={125} len={34} k={-12}>CUSTOM BADASS</T><T x={27.5} y={95} s={8} f="oleo" len={42} r={-3}>'78 distortion</T></> }),

  cs3: boss({ c: '#1257c4', ink: '#f4f8ff', neck: '#141518', neckInk: '#eef1f5', cap: peg('#efe6d3'), knobs: FOUR, title: [['Compression', 47, 52.4, 6.4], ['Sustainer', 36, 58.6, 6.4], ['CS-3', 12.6, 63.2, 4.6]] }),
  sd1: boss({ c: '#f0d23c', ink: '#16130a', cap: disc(ALU), knobs: THREE, title: [['SUPER', 27, 52.4, 6.4, 34], ['OverDrive', 40, 58.6, 6.4], ['SD-1', 12, 63.2, 4.6]] }),
  bd2: boss({ c: '#14709c', m: 'sparkle', ink: '#e8c53a', cap: disc(GOLD), knobs: THREE, title: [['Blues', 23, 52, 6.4, 31], ['Driver', 28.5, 58.2, 6.4], ['BD-2', 12, 63, 4.6]] }),
  ds1: boss({ c: '#e0701d', ink: '#1a0e06', cap: disc(ALU), knobs: THREE, title: [['Distortion', 47.5, 57, 7], ['DS-1', 12.4, 62.6, 4.8]] }),
  mt2: boss({ c: '#17181b', m: 'sparkle', ink: '#9b9ea4', neckInk: '#b9bcc2', cap: { k: 'flat', c: '#2a2b2f', tip: '#e8eaee' }, knobs: FOUR, title: [['Metal Zone', 47, 57, 6.8], ['MT-2', 13, 62.4, 4.8]] }),
  hm2b: boss({ c: '#131315', ink: '#f08a1c', cap: peg('#f58e1a'), knobs: FOUR, title: [['Heavy Metal', 47, 57, 6.8], ['HM-2w', 17.6, 62.4, 4.8]], badge: <><R at={[9.6, 16.2, 33.6, 10.6]} r={1} c="#0b0b0c" s="#8d9096" sw={0.4} /><T x={14.8} y={24.6} s={8} c="#fff" wt={900}>技</T><T x={20.4} y={24.6} s={4.6} a="start" c="#fff" wt={850} wd={90} len={21.4}>WAZA CRAFT</T></> }),
  ce2: boss({ c: '#5db9dd', ink: '#0a1216', cap: disc(GOLD), knobs: TWO, title: [['Chorus', 47, 57, 8], ['CE-2', 13, 62.6, 4.8]] }),
  tr2: boss({ c: '#10798a', ink: '#f6f7f2', cap: disc(GOLD), knobs: THREE, title: [['Tremolo', 46, 57, 7.6], ['TR-2', 12, 62.6, 4.8]] }),
  dd3: boss({ c: '#e6dfd0', ink: '#0e98c6', neck: '#141518', neckInk: '#eef1f5', cap: peg('#15a0ab'), knobs: FOUR, title: [['Digital Delay', 47, 57.4, 6.6], ['DD-3', 13, 62.8, 4.8]], extra: <><D d="M51.2 47.4h5.4m-2-2 2 2-2 2" s="#0e98c6" w={1} /><T x={50} y={48.8} s={4} a="end" wt={650}>DIRECT OUT</T></> }),
  rv2: boss({ c: '#55585f', m: 'sparkle', ink: '#eceee6', neck: '#17181b', neckInk: '#eef1f5', cap: peg('#f1e7c4'), knobs: FOUR, title: [['Digital', 21, 51.4, 5.4, 28], ['Reverb', 36, 57.8, 7.6], ['RV-2', 12.4, 63, 4.8]] }),
  os2: boss({ c: '#f2b21f', ink: '#17120a', cap: peg('#f3ecd6'), knobs: spread(3, 13, 47).map((x) => [x, 14, 12.6, 9.6]), names: ['Drive', 'Tone', 'Level'], neck: '#17140e', neckInk: '#f6e7b8', title: [['OverDrive/', 45, 52.4, 6.4], ['Distortion', 40, 58.6, 6.4], ['OS-2', 12.6, 63.2, 4.6]] }),

  oc2: boss({ c: '#7a4a26', ink: '#f6efe2', cap: disc(ALU), knobs: THREE, title: [['Octave', 42, 57, 8], ['OC-2', 13, 62.6, 4.8]] }),
  bf2: boss({ c: '#6b5aa6', ink: '#f3f1fa', cap: disc(ALU), knobs: FOUR, title: [['Flanger', 44, 57, 8], ['BF-2', 12.6, 62.6, 4.8]] }),
  whammy: {
    w: 106, h: 100, ink: '#f6f2ee', cap: FLAT, ticks: 'arc', knobs: [[22, 80, 15, 11], [22, 22, 19, 14], [22, 52, 15, 11]], led: [40, 7, 3.2], jacks: [40, 11, 0],
    boxes: [body(106, 100, '#b5161f', 'enamel', '4'), { at: [46, 3.6, 56, 92.8], c: '#0e0f11', m: 'print', r: '3' }, { at: [49, 6, 50, 88], c: '#222428', m: 'bevel ribs tilt', r: '3 3 4 4' }, { at: [49, 70, 50, 13], c: '#b5161f', m: 'print tilt', r: '0' }],
    foots: [{ at: [49, 6, 50, 88], k: 'ghost' }],
    draw: <g className="tilt-art"><T x={74} y={79.4} s={8.4} f="stencil" len={44}>WHAMMY</T></g>,
  },
  re201: {
    w: 150, h: 78, ink: '#eef2ea', cap: { k: 'flat', c: '#1a1b1d', tip: '#f4f4f0' }, ticks: 'arc', knobs: [[62, 43, 16, 12], [89, 43, 16, 12], [116, 43, 16, 12], [26, 43, 22, 15]], led: [138, 26, 3.6], foots: [{ at: [131, 46, 14, 12], k: 'push' }], jacks: undefined,
    boxes: [body(150, 78, '#141517', 'matte', '4'), { at: [4, 19, 142, 49], c: '#2f6a50', m: 'plate brushed', r: '1.5' }],
    draw: <><T x={8} y={13.4} s={8} wt={850} wd={120} a="start" len={34}>Roland</T><T x={142} y={13.4} s={7.4} f="wide" a="end" len={62}>SPACE ECHO</T><T x={142} y={74.6} s={3.8} a="end" wt={600}>RE-201</T><D d="M45 23V64" s="#eef2ea70" w={0.5} /><T x={138} y={63.6} s={3} wt={600}>ECHO</T></>,
  },
  dl4: {
    w: 150, h: 74, ink: '#eef6ee', cap: FLAT, knobs: [[34, 17, 15, 11.4], [62, 17, 15, 11.4], [90, 17, 15, 11.4], [118, 17, 15, 11.4]], led: [18, 49, 3], foots: [stomp(18, 61, 12.5), stomp(56, 61, 12.5), stomp(94, 61, 12.5), stomp(132, 61, 12.5)], jacks: undefined,
    boxes: [body(150, 74, '#2c7a49', 'hammer', '5'), { at: [12, 5, 126, 27], c: '#133a22', m: 'print', r: '2' }],
    draw: <><T x={75} y={45.6} s={12} wt={900} wd={125} len={30} k={-8}>DL4</T><T x={40} y={44.6} s={6.4} f="wide" len={26}>LINE 6</T><T x={112} y={44.6} s={5} wt={650} len={34}>Delay Modeler</T></>,
  },
  bigsky: {
    w: 118, h: 88, ink: '#f4f8ff', cap: BLACK, knobs: [[20, 20, 18, 13], [46, 20, 18, 13], [72, 20, 18, 13], [98, 20, 18, 13]], led: [59, 62, 3.2, '#7fd0ff'], foots: [stomp(59, 73, 13), stomp(20, 73, 13), stomp(98, 73, 13)], jacks: [24, 11, 0],
    boxes: [body(118, 88, '#2b62b4', 'brushed', '4')],
    draw: <><T x={59} y={53} s={12} f="round" len={42}>BigSky</T><T x={20} y={58} s={3} wt={600}>A</T><T x={98} y={58} s={3} wt={600}>C</T><T x={110} y={84} s={4} a="end" wt={650} wd={120}>strymon</T></>,
  },

  ts808: {
    w: 58, h: 100, ink: '#f1f6ee', cap: { k: 'flat', c: '#17181a', tip: '#fff' }, ticks: 'dots', knobs: [[12.6, 13.4, 15, 11], [29, 25, 14, -9], [45.4, 13.4, 15, 11]], led: [29, 5.4, 3.2], jacks: [40, 10, 1],
    boxes: [{ at: [2, 0, 54, 38], c: '#1c9d6c', m: 'metal enamel', r: '3 3 0 0' }, { at: [0, 35.4, 58, 64.6], c: '#1c9d6c', m: 'metal enamel', r: '3 3 4 4' }],
    foots: [{ at: [18, 71, 22, 17], k: 'square' }],
    draw: <>
      <D d="M4.4 53V46.4a1.6 1.6 0 0 1 1.6-1.6H52a1.6 1.6 0 0 1 1.6 1.6V49M53.6 59v35.4a1.6 1.6 0 0 1-1.6 1.6H41.4M18 96H6a1.6 1.6 0 0 1-1.6-1.6V66" s="#f1f6ee" w={0.6} />
      <T x={5.6} y={59.4} s={2.9} r={90} wt={600}>OUTPUT</T><T x={52.4} y={54} s={2.9} r={-90} wt={600}>INPUT</T>
      <T x={29} y={57.4} s={9.4} f="squad" len={40}>TUBE SCREAMER</T><T x={29} y={62.4} s={3.1} wd={115} len={35} wt={600}>Overdrive Pro TS808</T>
      <T x={29.8} y={97.8} s={7.2} f="lobster" len={21} b={0.2}>Ibanez</T>
    </>,
  },
  ts9: {
    w: 56, h: 100, ink: '#0d1a0c', cap: disc(ALU), ticks: 'dots', knobs: [[13, 13.6, 14.6, 10.6], [28, 24.6, 12.6, -8.4], [43, 13.6, 14.6, 10.6]], led: [28, 5.6, 2.8], jacks: [42, 10, 1],
    boxes: [{ at: [1.6, 0, 52.8, 40], c: '#3fae3a', m: 'metal enamel', r: '3.4 3.4 0 0' }, { at: [0, 37, 56, 63], c: '#3fae3a', m: 'metal enamel', r: '3 3 4 4' }],
    foots: [{ at: [5, 42, 46, 53], k: 'plate', art: <svg viewBox="0 0 46 53"><T x={23} y={13} s={9} f="lobster" len={26} c="#173a86" b={0.2}>Ibanez</T><T x={23} y={18.4} s={4.2} c="#5f6266" wd={120} wt={600}>TS9</T><T x={23} y={23} s={3.6} c="#5f6266" wd={118} len={32} wt={500}>Tube Screamer</T></svg> }],
  },
  od808: {
    w: 56, h: 100, ink: '#f4f7ee', cap: BLACK, knobs: [[13.4, 14, 20, 14], [28, 27, 9.6, 8.4], [42.6, 14, 20, 14]], names: ['Overdrive', 'Tone', 'Balance'], led: [28, 5.6, 3], foots: [stomp(28, 68, 13)], jacks: [44, 10, 0],
    boxes: [body(56, 100, '#1d7d49')],
    draw: <><T x={28} y={54} s={9} f="dots" len={34}>MAXON</T><T x={5.8} y={58} s={3.4} r={-90} wt={600}>OUTPUT</T><T x={50.2} y={58} s={3.4} r={90} wt={600}>INPUT</T><T x={51} y={82} s={3.6} a="end">OD808</T><T x={28} y={93} s={11} f="race" len={46} b={0.4}>OVERDRIVE</T></>,
  },
  sd805: {
    w: 56, h: 100, ink: '#11262a', cap: BLACK, knobs: [[43, 15, 17, 12], [28, 26, 9, 7.6], [13, 15, 17, 12]], names: ['Drive', 'Tone', 'Level'], led: [9, 46, 2.8, '#52e07a'], foots: [stomp(28, 66.5, 13.5)], jacks: [30, 10, 0],
    boxes: [body(56, 100, '#7ad3c6')],
    draw: <><R at={[0.5, 38, 55, 15.6]} c="#f6f7f3" /><T x={27} y={51.6} s={13.4} f="anton" len={22}>805</T><T x={46.6} y={51} s={2.7}>Overdrive</T>
      <D d="M33 78.6h-8.6a1.5 1.5 0 0 0 0 3h7.2a1.5 1.5 0 0 1 0 3H23" s="#11262a" w={1.5} /><T x={28} y={93} s={6} f="didone" len={45}>Seymour Duncan</T></>,
  },
  precision: {
    w: 58, h: 100, ink: '#3aa7e6', cap: BLACK, knobs: tri(58, 17, 13, 10.5, 12), names: ['Drive', 'Bright', 'Volume'], led: [29, 60.6, 3, '#59b4ff'], foots: [stomp(29, 73, 13.5)], jacks: [34, 11, 0],
    boxes: [body(58, 100, '#1d2024', 'hammer')],
    draw: <><T x={29} y={46.6} s={6} f="sans" wd={120} wt={500} len={42}>PRECISION</T><T x={29} y={53.6} s={6} f="sans" wd={120} wt={500} len={26}>DRIVE</T><T x={29} y={92} s={9.6} f="squad" len={50} b={0.2}>HORIZON</T><T x={29} y={96.4} s={3} wd={125} len={36}>DEVICES</T></>,
  },
  grind: {
    w: 52, h: 100, ink: '#eef1f4', cap: BLACK, knobs: [[26, 15, 18, 12.4], [9.6, 33, 11, 9], [42.4, 33, 11, 9]], led: [26, 61, 3.4, '#ff4f7c'], foots: [stomp(26, 74.6, 13)], jacks: [48, 11, 0],
    boxes: [body(52, 100, '#131417', 'matte')],
    draw: <><g fill="none" stroke="#dfe5ea" strokeWidth={0.6} strokeLinecap="round">{[1, -1].map((m) => <g key={m} transform={m < 0 ? 'translate(52 0) scale(-1 1)' : undefined}>
      <path d="M4 4c6 0 9 4 7 8s-7 2-6-1 5-1 4 1M4 20c5-4 9 0 7 3s-6 1-4-1M13 4c2 2 2 6-1 9M5 64c7-2 12 3 9 7s-8 1-6-2 5 0 3 2M5 82c5-6 11-3 10 1s-7 4-7 0 5-2 4 1M16 66c3 4 1 9-3 12M18 82c-1 4-4 6-8 6M4 26c3 1 5 0 8-2" />
      <path d="M3 8c2 3 2 7 0 10M3 68c3 4 3 9 0 13M20 88c-2-2-2-4 0-6" /></g>)}</g>
      <T x={26} y={54} s={10.4} f="roman" len={38} b={0.5}>GRIND</T><R at={[7, 88.6, 38, 7]} r={1.2} c="#131417" s="#eef1f4" sw={0.6} /><T x={26} y={94} s={5.2} f="roman" len={30} b={0.25}>FORTIN</T></>,
  },
  f33: {
    w: 56, h: 100, ink: '#aeb2b8', cap: BLACK, knobs: [[28, 17, 19, 13], [10.4, 37, 11.4, 9.2], [45.6, 37, 11.4, 9.2]], led: [28, 50, 3, '#f5f8ff'], foots: [stomp(28, 77, 13.5)], jacks: [44, 11, 0],
    boxes: [body(56, 100, '#141518', 'matte')],
    draw: <><g color="#3d4148"><T x={27} y={68} s={50} f="pen" len={44} r={-8} b={1.4}>33</T></g><T x={27} y={68} s={50} f="pen" len={44} r={-8} c="#08080a">33</T><T x={28} y={93.6} s={4} f="roman" len={26}>FORTIN</T></>,
  },
  epb: {
    w: 46, h: 100, ink: '#f4f6f8', cap: { k: 'clear', c: '#dfe6ea', tip: '#111' }, knobs: [[23, 15, 19, 12.8], [11.4, 36, 12, 9.4], [34.6, 36, 12, 9.4]], led: [23, 46.6, 3.2, '#5aa2ff'], foots: [stomp(23, 83, 13.5)], jacks: [50, 11, 0],
    boxes: [body(46, 100, '#585b60', 'brushed', '3'), { at: [3, 2.4, 40, 95.2], c: '#101113', m: 'print', r: '1.4' }],
    draw: <><T x={21} y={62.4} s={17} f="oleo" len={19} k={-8}>EP</T><T x={25} y={70} s={8} f="oleo" len={28} k={-8}>booster</T></>,
  },
  xcomp: {
    w: 46, h: 100, ink: '#f4f6f8', cap: { k: 'clear', c: '#e8edf0', tip: '#111' }, knobs: [[34, 13, 15, 10.6], [23, 36, 12, 9.4], [12, 13, 15, 10.6]], names: ['Blend', 'Tone', 'Volume'], led: [23, 5, 2.8, '#59e07a'], foots: [stomp(23, 84, 13)], jacks: [50, 11, 0],
    boxes: [body(46, 100, '#eceae4', 'enamel', '3'), { at: [3, 2.4, 40, 95.2], c: '#111214', m: 'print', r: '1.4' }],
    draw: <><T x={22} y={64} s={18} f="oleo" len={22} k={-8}>SP</T><T x={23} y={70.6} s={4.4} wd={110} len={33} wt={600}>COMPRESSOR</T></>,
  },
  plumes: {
    w: 58, h: 100, ink: '#15230f', label: '#15230f', cap: BLACK, knobs: [[43, 13.4, 16, 11.4], [29, 23.6, 14, 10.4], [15, 13.4, 16, 11.4]], names: ['Gain', 'Tone', 'Level'], led: [10, 82, 3.2, '#8ff06a'], foots: [stomp(29, 85, 13.5)], jacks: [30, 10, 0],
    boxes: [body(58, 100, '#4d8740')],
    draw: <><path d="M1.2 5a3.8 3.8 0 0 1 3.8-3.8H53A3.8 3.8 0 0 1 56.8 5V44c-5 7-10 3-14 8s-8-1-13.6 4S18 50 14 53 5 47 1.2 49z" fill="#dcb92f" /><clipPath id="plu"><path d="M1.2 38H56.8V45c-5 7-10 3-14 8s-8-1-13.6 4S18 51 14 54 5 48 1.2 50z" /></clipPath><g clipPath="url(#plu)">{scallops(58, 42, 6, 4, '#fbf6dc')}</g>
      <T x={29} y={70} s={14} f="uncial" len={40} c="#f3ecca">Plumes</T><T x={29} y={75.4} s={2.5} c="#f3ecca" wt={600}>EARTHQUAKER DEVICES</T></>,
  },
  dirtytree: {
    w: 60, h: 100, ink: '#f3f6ef', cap: { k: 'flat', c: '#17181a', tip: '#fff' }, knobs: [[48, 13, 14, 10.4], [48, 36, 14, 10.4], [48, 59, 14, 10.4]], led: [30, 69, 3], foots: [stomp(48, 84, 13)], jacks: [40, 11, 0],
    boxes: [body(60, 100, '#12694a')],
    draw: <><g fill="none" stroke="#f3f6ef" strokeLinecap="round"><path d="M18 92c1-14 1-24 1-34M19 62c-4-6-9-8-12-16M19 58c3-8 9-10 12-20" strokeWidth={3} /><path d="M12 53c-4-1-6-5-7-9M9 48c0-6-2-9-3-13M24 48c-2-7-1-12 1-18M28 42c4-3 6-6 7-11M19 56c-2-9-4-15-3-25M16 38c-3-4-5-8-5-14M16 34c2-5 4-8 4-14" strokeWidth={1.3} /><path d="M6 36 3 30M6 36l3-6M11 24 8 18M11 24l3-6M20 20l-2-7M20 20l4-6M25 30l-2-7M25 30l5-6M35 31l0-6M35 31l3-3M5 44l-2-4M28 38l-2-8M16 44l-4-5M24 44l5-2" strokeWidth={0.7} /><path d="M18 92c-4 1-8 1-13 4M18 92c4 1 9 0 14 4M18 90c0 3-1 5-3 7" strokeWidth={1.4} /></g>
      <T x={5} y={9.6} s={5.4} a="start" f="western" len={31} c="#f3f6ef">DIRTY TREE</T></>,
  },
  barber: {
    w: 58, h: 100, ink: '#17181a', cap: BLACK, knobs: [[11.6, 15, 14, 10.8], [29, 15, 14, 10.8], [46.4, 15, 14, 10.8]], led: [29, 4.2, 2.8], foots: [stomp(29, 84.6, 13.5)], jacks: [40, 11, 0],
    boxes: [body(58, 100, '#e8e4d6')],
    draw: <><T x={21.6} y={54} s={27} wt={500} b={0.6}>G</T><T x={36.4} y={67} s={27} wt={500} b={0.6}>C</T><T x={33} y={44} s={3.2} a="start" wt={800}>GAIN</T><T x={25} y={66} s={3.2} a="end" wt={800}>CHANGER</T>
      <circle cx={29} cy={84.6} r={13.8} fill="#17181a" /><path id="barb" d="M19 88.4a10.2 10.2 0 1 1 20 0" fill="none" /><text fontSize={3} fill="#e8e4d6" style={{ fontFamily: "'Archivo Variable'", fontWeight: 750 }} textAnchor="middle"><textPath href="#barb" startOffset="50%" textLength={36}>BARBER ELECTRONICS</textPath></text></>,
  },
  benson: {
    w: 116, h: 88, ink: '#f1efe6', cap: BLACK, knobs: [[22, 26, 17, 12], [45, 26, 17, 12], [33.5, 56, 17, 12]], names: ['Drive', 'Treble', 'Volume'], led: [78, 58, 4], foots: [stomp(98, 60, 15)], jacks: [30, 11, 0],
    boxes: [body(116, 88, '#465450', 'enamel', '4')],
    draw: <><R at={[4, 4, 108, 80]} r={2.5} s="#f1efe6" sw={0.5} /><T x={84} y={24} s={16} f="oleo" len={42} r={-5}>Benson</T><D d="M64 28.6 104 25" s="#f1efe6" w={0.9} /><T x={85} y={39.4} s={6.6} f="didone" len={34}>PREAMP</T></>,
  },
  bblue: {
    w: 122, h: 86, ink: '#f4f8ff', cap: { k: 'chicken', c: '#f2f1ec', tip: '#1a1c22' }, knobs: [[25, 22, 18, 13], [61, 22, 18, 13], [97, 22, 18, 13]], led: [96, 52, 3.4, '#6fb0ff'], foots: [stomp(26, 69, 14), stomp(96, 69, 14)], jacks: [30, 11, 0],
    boxes: [body(122, 86, '#1763ba', 'sparkle', '4')],
    draw: <><g fill="#f4f8ff">{[25, 61, 97].map((x) => <R key={x} at={[x - 14, 31.4, 28, 6]} r={1} c="#f4f8ff33" />)}</g><T x={61} y={66} s={19} f="yellow" len={46}>Ecstasy</T><T x={61} y={76} s={7.4} f="oleo" len={24}>Bogner</T><T x={26} y={57.4} s={4} wt={600}>boost</T><T x={96} y={47.6} s={4} wt={600}>on</T></>,
  },
  protein: {
    w: 98, h: 92, ink: '#f3f2e6', cap: { k: 'metal', c: '#cfd2d6', tip: '#15171a' }, knobs: [[18, 18, 21, 14.6], [49, 18, 21, 14.6], [80, 18, 21, 14.6]], led: [78, 58, 3.4, '#5fe37d'], foots: [stomp(20, 76, 14), stomp(78, 76, 14)], jacks: [36, 11, 0],
    boxes: [body(98, 92, '#6f7f49', 'enamel', '4')],
    draw: <><R at={[30, 41, 38, 25]} r={1.4} c="#141517" s="#f3f2e6" sw={0.5} /><T x={49} y={48} s={2.5} wt={600}>BROWNE AMPLIFICATION</T><T x={49} y={56.4} s={7.6} f="roman" len={33} b={0.3}>PROTEIN</T><T x={49} y={62} s={2.5} wt={500}>DUAL OVERDRIVE</T><circle cx={20} cy={58} r={1.7} fill="#6aa9ff" stroke="#0009" strokeWidth={0.8} /></>,
  },
  xbb: {
    w: 56, h: 100, ink: '#16100c', cap: BLACK, knobs: tri(56, 18, 13.6, 13, 14), names: ['Gain', 'Tone', 'Volume'], led: [28, 63, 3], foots: [stomp(28, 80, 14)], jacks: [44, 11, 0],
    boxes: [body(56, 100, '#e0531f')],
    draw: <><g transform="translate(.9 .9)"><T x={28} y={53} s={15} f="slab" len={27} k={-12} c="#f7e7d4">BB</T></g><T x={28} y={53} s={15} f="slab" len={27} k={-12}>BB</T><T x={29} y={59} s={5.4} f="boss" len={27} b={0.45} k={-12}>preamp</T><T x={28} y={95} s={5.4} f="oleo">Xotic</T></>,
  },
  tumnus: {
    w: 46, h: 100, ink: '#23160a', cap: BLACK, knobs: [[12, 13, 16.5, 11.8], [23, 30.4, 13, 9.6], [34, 13, 16.5, 11.8]], names: ['Gain', 'Treble', 'Level'], led: [23, 4.6, 2.8], foots: [stomp(23, 66, 14)], jacks: [48, 11, 0],
    boxes: [body(46, 100, '#b98a45', 'brushed')],
    draw: <><T x={23} y={52.6} s={9.4} f="uncial" len={38} b={0.15}>TUMNUS</T><g opacity={0.5}><D d="M4 90c5-9 3-16 8-22M42 90c-5-9-3-16-8-22M6 78c3 0 5-2 6-5M40 78c-3 0-5-2-6-5" s="#23160a" w={0.6} /></g><T x={23} y={88} s={7.6} f="slab" len={38}>WAMPLER</T><T x={23} y={93} s={2.5} wt={600}>OVERDRIVE</T></>,
  },
  countess: {
    w: 60, h: 100, ink: '#17151a', cap: BLACK, knobs: [[13, 66, 15, 10.8], [30, 58, 15, 10.8], [47, 66, 15, 10.8]], led: [30, 78, 3, '#c57bff'], foots: [stomp(30, 89, 13)], jacks: [50, 11, 0],
    boxes: [body(60, 100, '#e9dfc9')],
    draw: <><R at={[2.6, 2.6, 54.8, 94.8]} r={3} s="#17151a" sw={0.5} /><T x={30} y={11} s={6} f="gothic">The</T><T x={30} y={22} s={13} f="gothic" len={46}>Countess</T>
      <g fill="#17151a"><ellipse cx={30} cy={37} rx={9.4} ry={10.4} /><path d="M31.6 30c3 .6 4 3 3.6 5l1.4 2.4-1.4.6v2.4c-.6 1.2-2 .8-3 .6l.6 3.4h-6.4c.6-4-1.4-6-.8-9.4.4-3 3-5.4 6-5z" fill="#e9dfc9" /><path d="M25 34c-2-5 3-9 7-7.6 3 .8 3.4 3 2 4.6-3-1.4-4 2-3.4 4.4-2 1-3 3.6-2.4 6-3 0-3.6-4.6-3.2-7.4z" /></g>
      <g fill="none" stroke="#17151a" strokeWidth={0.7} strokeLinecap="round">{[1, -1].map((m) => <path key={m} transform={m < 0 ? 'translate(60 0) scale(-1 1)' : undefined} d="M19 33c-6-2-9 1-9 4s5 3 5 0M18 39c-5 2-6 6-12 5M6 30c3 0 4 3 2 5M8 94c4-6 8-2 6 1M5 88c3-1 3-5 8-6" />)}</g></>,
  },
  smallbox: {
    w: 56, h: 100, ink: '#e2bf72', label: '#f0d79b', cap: BLACK, knobs: tri(56, 15, 13, 13.6, 13), names: ['Gain', 'Treble', 'Volume'], led: [28, 4.4, 2.8], foots: [stomp(28, 85, 14)], jacks: [44, 11, 0],
    boxes: [body(56, 100, '#131213', 'enamel', '4')],
    draw: <><g stroke="#e2bf72" strokeWidth={1.15}>{spread(14, 5, 51).map((x) => <path key={x} d={`M${x} 60V97`} />)}</g><R at={[4, 45, 48, 14]} c="#e2bf72" /><T x={28} y={55.4} s={8.4} f="western" len={43} c="#131213">FRIEDMAN</T><R at={[13, 66, 30, 6.4]} c="#131213" /><T x={28} y={70.8} s={4.8} f="western" len={26}>SMALL BOX</T><D d="M4 3h14M38 3h14M4 5h6M46 5h6" s="#e2bf72" w={0.9} /></>,
  },
  ethos: {
    w: 118, h: 78, ink: '#f2f4f6', cap: BLACK, knobs: [[24, 17, 17, 12], [59, 17, 17, 12], [94, 17, 17, 12]], led: [98, 47, 3.4], foots: [stomp(20, 63, 13.5), stomp(98, 63, 13.5)], jacks: [28, 11, 0],
    boxes: [body(118, 78, '#4a5058', 'hammer', '3'), { at: [2.4, 2.4, 113.2, 34.4], c: '#131417', m: 'print', r: '1.6' }],
    draw: <><T x={56} y={54} s={14} f="uncial" len={38} b={0.4} k={-8}>ETHOS</T><T x={58} y={62} s={6} f="pen" len={26}>Overdrive</T><D d="M34 57h46" s="#e5484d" w={0.7} /><T x={59} y={72} s={3} wt={600} wd={120}>CUSTOM TONES</T></>,
  },
  revv: {
    w: 64, h: 100, ink: '#f3f1ee', cap: BLACK, knobs: [[12.6, 16, 16.4, 11.8], [32, 16, 16.4, 11.8], [51.4, 16, 16.4, 11.8]], led: [32, 64, 3.2, '#ff3b4b'], foots: [stomp(32, 80, 14.5)], jacks: [44, 11, 0],
    boxes: [body(64, 100, '#b01b25', 'sparkle')],
    draw: <><R at={[10, 39, 44, 15]} r={1} c="#14090a" s="#e6e3df" sw={0.6} /><T x={32} y={50.2} s={10} f="roman" len={34} b={0.5}>REVV</T><T x={32} y={95.6} s={5} f="roman" b={0.2}>G4</T></>,
  },
  slop: {
    w: 64, h: 100, ink: '#fff', cap: { k: 'flute', c: '#f4f2ef', tip: '#222' }, ticks: 'arc', knobs: [[13, 16, 15.6, 12], [32, 16, 15.6, 12], [51, 16, 15.6, 12]], names: ['Preamp', 'Treble', 'Master'], led: [12, 68, 3, '#77b4ff'], foots: [stomp(32, 80, 14.5)], jacks: [44, 11, 0],
    boxes: [body(64, 100, '#a3219e')],
    draw: <><T x={32} y={50} s={10} f="dots" len={50}>soldano</T><T x={32} y={56.6} s={3.4} wd={120} len={46} wt={750}>SUPER LEAD OVERDRIVE</T></>,
  },
  crunchbox: {
    w: 58, h: 100, ink: '#fff6ee', cap: WHITE, knobs: tri(58, 17, 14, 13, 13), names: ['Gain', 'Tone', 'Volume'], led: [29, 62.4, 3], foots: [stomp(29, 76, 14)], jacks: [44, 11, 0],
    boxes: [body(58, 100, '#c81f28')],
    draw: <><T x={29} y={50.4} s={9.6} f="gothic" len={42} r={-3} b={0.2}>CRUNCH</T><T x={31} y={58} s={8.4} f="gothic" len={23} r={3} b={0.2}>BOX</T><T x={29} y={94.6} s={6.4} f="gothic" len={42}>DISTORTION</T></>,
  },
  jugend: {
    w: 58, h: 100, ink: '#15161a', label: '#f2f0ea', cap: { k: 'disc', c: '#d5d7da', tip: '#fff' }, caps: { 0: disc('#ef6a2a') }, ticks: 'arc', knobs: tri(58, 16, 14, 13.4), names: ['Gain', 'Tone', 'Vol'], led: [8, 78, 3], foots: [stomp(29, 85, 14)], jacks: [44, 11, 0],
    boxes: [body(58, 100, '#f0ece2'), { at: [1.4, 1.4, 55.2, 43], c: '#16171a', m: 'print', r: '3.6 3.6 0 0' }],
    draw: <><path d="M18 60a11 11 0 0 1 22 0z" fill="#f0622a" /><D d="M29 47.6v-2M20 51l-1.6-1.6M38 51l1.6-1.6M8 60H50" s="#f0622a" w={0.8} /><T x={29} y={68} s={7.6} f="deco" len={46} b={0.35}>JUGENDSTIL</T><T x={29} y={97} s={2.5} wt={600}>GOD CITY INSTRUMENTS</T></>,
  },
  axeg: {
    w: 98, h: 90, ink: '#f5e9cf', cap: FLAT, knobs: [[14, 24, 14, 10.6], [14, 48, 14, 10.6], [14, 72, 14, 10.6]], led: [86, 60, 3.4], foots: [stomp(84, 75, 13.5)], jacks: [40, 11, 0],
    boxes: [body(98, 90, '#4b2f26', 'enamel', '3')],
    draw: <><T x={4} y={10.4} s={10} f="round" a="start" len={22}>PAiA</T><T x={94} y={9.6} s={6.4} a="end" wt={500}>5750</T><T x={53} y={22} s={11} f="western" len={26}>AXE</T><T x={49} y={85} s={9.6} f="western" len={40}>GRINDER</T>
      <g fill="none" stroke="#f5e9cf" strokeWidth={1} strokeLinejoin="round" strokeLinecap="round"><circle cx={62} cy={58} r={11} /><circle cx={62} cy={58} r={2.2} /><path d="M50 76 62 58l12 18M47 76h30M62 47c-6-2-10 1-14-2l-4-9M44 36l-6 3c-3-4-3-9 0-13l6 3zM44 36l2-8M52 46l4-9c1-3 5-3 6 0l2 8M58 33a3.6 3.6 0 1 1 .1 0M64 45l8-2M70 48l2-3M71 52l4-1M72 43l3-3" /></g></>,
  },
  cock: {
    w: 80, h: 100, ink: '#16130f', cap: FLAT, knobs: [[17, 12, 14, 10.8], [40, 12, 14, 10.8], [63, 12, 14, 10.8]], led: [68, 78, 3.4], foots: [stomp(52, 84, 14)], jacks: [44, 11, 0],
    boxes: [body(80, 100, '#b9bcc0', 'hammer', '2'), { at: [2, 30, 76, 67], c: '#dd2a1f', m: 'print', r: '1' }],
    draw: <><g strokeLinejoin="round" stroke="#16130f" strokeWidth={0.9}>
      <path d="M10 92c0-18 4-28 14-34l14 10c2 8-2 16-6 24z" fill="#16130f" /><path d="M15 90l2-12 4 9 1-14 5 12 1-13 5 12" fill="none" stroke="#f4ead0" />
      <path d="M22 60c-2-9 4-16 13-16 9 0 14 6 13 13-1 6-6 9-12 10z" fill="#b51713" /><path d="M24 48c-5-3-6-9-2-12 1 3 3 4 5 4-1-5 2-9 6-9-1 4 1 6 3 7 1-4 4-6 8-4-3 2-2 6-1 9-4-1-13 0-19 5z" fill="#f03a26" />
      <path d="M47 51l13 5-12 5c-2-3-2-7-1-10z" fill="#f2b72c" /><path d="M44 62c4 2 4 9 0 11-4-1-5-8-3-11z" fill="#f03a26" /><circle cx={39.6} cy={52} r={3} fill="#fbf4dc" /><circle cx={40.6} cy={52} r={1.1} fill="#16130f" /></g>
      <T x={61} y={46} s={2.7} c="#fbf0d8" wt={600}>ELECTRO-HARMONIX</T><T x={62} y={69} s={7.4} f="gothic" len={30} c="#f7d24a" r={-6}>Cock Fight</T></>,
  },
  ceres: {
    w: 120, h: 88, ink: '#f2f4f6', cap: BLACK, knobs: [[24, 34, 18, 12.8], [60, 34, 18, 12.8], [96, 34, 18, 12.8]], led: [60, 58, 3.4, '#8f7bff'], foots: [stomp(14, 74, 13.5), stomp(106, 74, 13.5)], jacks: [30, 11, 0],
    boxes: [body(120, 88, '#15161a', 'matte', '3')],
    draw: <><T x={60} y={15} s={11.6} f="boss" len={46} b={0.8}>Ceres</T><T x={60} y={20} s={2.8} wt={600}>3 CHANNEL PREAMP</T><T x={60} y={78} s={17} f="orbit" len={52} b={0.4}>K·S·R</T></>,
  },
  dp3x: {
    w: 150, h: 52, ink: '#f2f4f6', cap: peg('#7a55d8', '#fff'), knobs: [[54, 14, 13.6, 10.4], [84, 14, 13.6, 10.4], [114, 14, 13.6, 10.4]], names: ['Drive', 'High', 'Level'], led: [138, 24, 3.2], foots: [stomp(54, 39, 11.5), stomp(96, 39, 11.5), stomp(138, 39, 11.5)], jacks: [18, 10, 0],
    boxes: [body(150, 52, '#17181b', 'matte', '3')],
    draw: <><circle cx={21} cy={26} r={18} fill="#f2f4f6" /><T x={21} y={34} s={28} f="round" len={25} c="#17181b">dp</T><T x={75} y={41} s={4} wd={125} wt={800} len={20}>TECH 21</T><T x={117} y={38.6} s={3.2} wt={600}>DUG PINNICK</T><T x={117} y={44} s={4} wt={800} wd={125}>DP-3X</T></>,
  },
  rocket: {
    w: 160, h: 46, ink: '#e6eaf0', label: '#0e1626', cap: FLAT, knobs: [[46, 18, 14, 12], [72, 18, 14, 12], [98, 18, 14, 12]], led: [30, 12, 3.2], foots: [{ at: [25, 22, 10, 10], k: 'push' }], jacks: undefined,
    boxes: [body(160, 46, '#15161a', 'brushed', '1.4'), { at: [36, 5, 74, 34], c: '#4b8fd0', m: 'print', r: '1' }, { at: [112, 5, 14, 15], c: '#200608', m: 'print', r: '1' }],
    draw: <>{[8, 38].map((y) => [6, 154].map((x) => <R key={`${x}${y}`} at={[x - 3, y - 1.4, 6, 2.8]} r={1.4} c="#000" s="#555b64" sw={0.4} />))}<g stroke="#15161a" strokeWidth={0.5}><path d="M59 5V39M85 5V39" /></g><T x={119} y={17} s={13} f="squad" c="#ff3a36">2</T><T x={143} y={17} s={6.4} f="didone" len={27} k={-8}>ROCKMAN</T><T x={143} y={24.6} s={6.4} f="didone" k={-8}>XPR</T><T x={30} y={37} s={2.8} wt={600}>BYPASS</T><T x={17} y={25} s={3} wt={600}>INPUT</T><circle cx={17} cy={17} r={3.6} fill="#000" stroke="#9aa1ab" strokeWidth={1.2} /></>,
  },

  klon: {
    w: 142, h: 98, ink: '#2b1508', cap: { k: 'flat', c: '#4a1d16', tip: '#f6e9d8' }, knobs: [[30, 19, 19, 14], [71, 19, 19, 14], [112, 19, 19, 14]], led: [12, 33, 3.6], foots: [stomp(93, 62, 13)], jacks: undefined,
    boxes: [{ at: [0, 0, 142, 98], c: '#8f5a14', m: 'metal grainy', r: '5 5 7 7' }, { at: [6, 0, 130, 82], c: '#cf8e2e', m: 'bevel grainy', r: '4 4 3 3' }],
    draw: <><T x={27} y={64} s={4.6} f="roman" b={0.3} len={14}>KLON</T><T x={117} y={64} s={4.6} f="roman" b={0.3} len={27}>CENTAUR</T></>,
  },
  rat: {
    w: 88, h: 98, ink: '#f1f2f0', cap: { k: 'flat', c: '#17181a', tip: '#f4f4f2' }, ticks: 'arc', knobs: [[16.6, 27, 21, -15.4], [44, 27, 21, -15.4], [71.4, 27, 21, -15.4]], foots: [stomp(44, 80, 15)], led: [44, 66.6, 3], jacks: [16, 11, 0],
    boxes: [{ at: [-1.4, -1.4, 90.8, 100.8], c: '#0d0e10', m: 'metal matte', r: '4' }, { at: [2.4, 2, 83.2, 94], c: '#1a1b1e', m: 'bevel matte', r: '2' }],
    draw: <><R at={[15, 46, 58, 14]} s="#f1f2f0" sw={1} /><R at={[17.6, 48.4, 10.4, 9.2]} r={1.6} c="#f1f2f0" /><T x={22.8} y={52.6} s={4.4} f="round" c="#17181a">pro</T><T x={22.8} y={56.6} s={4.4} f="round" c="#17181a">co</T><T x={50.4} y={58} s={13.6} wt={900} wd={125} len={41}>RAT</T></>,
  },
  muff: {
    w: 78, h: 100, ink: '#19191b', cap: FLAT, knobs: [[14, 11, 17, 12.2], [40, 11, 17, 12.2], [66, 11, 17, 12.2]], led: [27, 22.6, 3.2], foots: [stomp(40, 79, 13)], jacks: undefined,
    boxes: [{ at: [0, 0, 78, 100], c: '#c3c5c6', m: 'metal brushed', r: '2' }, { at: [4.4, 47.6, 69.2, 42], c: '#131417', m: 'print', r: '0 0 5 5' }],
    draw: <><R at={[1.6, -3, 74.8, 29.4]} r={2} s="#19191b" sw={0.5} /><D d="M4 27.6H74" s="#d62a2c" w={0.9} />
      <g transform="translate(0 -24.2) scale(1 1.52)"><g transform="translate(1 .6)"><T x={39} y={42.6} s={11} f="slab" len={68} c="#d62a2c" b={0.9}>BIG MUFF</T></g><T x={39} y={42.6} s={11} f="slab" len={68} c="#f2f0ea" b={0.15}>BIG MUFF</T></g>
      <path d="M4.4 46h69.2v1.8H54a14 13 0 0 1-28 0H4.4z" fill="#f2f0ea" /><D d="M4.4 46H27a13 12 0 0 0 26 0H73.6" s="#d62a2c" w={0.9} /><path d="M32.8 51.6c0-3.4 2-4.2 5-4.2h9v2.6h-2.6c-.6 3 .8 4.8 1.8 6l-2.6.8c-1.8-2-2.2-4-1.8-6.8h-2c.2 4-.4 6.6-2.8 8.2l-2-1.8c2-1.4 2.6-3.2 2.4-6.4-1.8 0-2.4.4-2.4 1.8z" fill="#d62a2c" />
      <T x={39} y={95} s={5.4} f="uncial" len={36}>electro-harmonix</T><T x={39} y={98.4} s={2.3} wt={500}>MADE IN NYC, USA</T></>,
  },
  ff: {
    w: 100, h: 100, ink: '#f3e8d2', cap: FLAT, knobs: [[24, 27, 15, 11.4], [76, 27, 15, 11.4]], led: [50, 34, 3], foots: [stomp(50, 64, 11)], jacks: undefined,
    boxes: [{ at: [0, 2, 100, 98], c: '#7d131c', m: 'metal grainy', r: '50%' }, { at: [0, 0, 100, 96], c: '#bb1f2c', m: 'bevel grainy', r: '50%' }],
    draw: <><path id="ffa" d="M20 47A34 34 0 0 1 80 47" fill="none" transform="translate(0 -12)" /><text fontSize={9.4} fill="#f3e8d2" stroke="#f3e8d2" strokeWidth={0.3} style={{ fontFamily: "'Baumans'" }} textAnchor="middle"><textPath href="#ffa" startOffset="50%" textLength={34}>FUZZ FACE</textPath></text>
      <clipPath id="ffc"><path d="M41 45h18c2 0 3 .6 3.6 2.4L75 80c.8 2 0 3-1.6 4A46 46 0 0 1 26.6 84C25 83 24.2 82 25 80L37.4 47.4C38 45.6 39 45 41 45z" /></clipPath><g clipPath="url(#ffc)"><path d="M20 40h60v56H20z" fill="#141517" />{spread(20, 25, 75).map((x) => <path key={x} d={`M${x} 40V96`} stroke="#34363b" strokeWidth={1.1} />)}</g>
      <path d="M31.4 74.4A40 40 0 0 0 68.6 74.4l2 4.6a44 44 0 0 1-41.2 0z" fill="#efe2bd" /><path id="ffb" d="M31 77.8A42 42 0 0 0 69 77.8" fill="none" /><text fontSize={3} fill="#241a10" style={{ fontFamily: "'Archivo Variable'", fontWeight: 700 }} textAnchor="middle"><textPath href="#ffb" startOffset="50%" textLength={35}>DALLAS-ARBITER ENGLAND</textPath></text></>,
  },
};

/** Our own gate has no reference; an imported capture has no known front. Both get a plain box with their name on it. */
export function plainPedal(name: string, what: string, n: number, gate = false): Art {
  const w = n > 3 ? 100 : 58, at: At = [0, 0, w, 100];
  return {
    w, h: 100, ink: gate ? '#15181e' : '#e8ecf5', cap: gate ? FLAT : { k: 'metal', c: '#cfd2d6', tip: '#15171a' }, ticks: 'arc', knobs: n === 1 ? [[w / 2, 20, 27, 18.6]] : n === 3 ? tri(58, 16.6, 14, 13) : spread(n, 14, w - 14).map((x) => [x, 18, 18, 13]), led: [w / 2, 66, 3.2], foots: [stomp(w / 2, 82, 14.5)], jacks: [40, 11, 0],
    boxes: [{ at, c: gate ? '#a2a8b1' : '#3a3e46', m: `metal ${gate ? 'brushed' : 'hammer'}`, r: '5' }],
    draw: <><Fit x={w / 2} y={52.4} s={7} w={w - 8}>{name}</Fit><T x={w / 2} y={58.6} s={3.4} wt={600}>{what}</T></>,
  };
}
