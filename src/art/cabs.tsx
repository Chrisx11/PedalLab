import type { ReactNode } from 'react';
import { D, R, T, spread, type Art, type At, type Box, type Cap } from './kit';
import { BUGERA, FENDER, JETCITY, MARSHALL, PEAVEY, ROLAND, badge, boogie, cloth, cones, strap, tolex } from './amps';

/** Fronts of the cabs, in the same units as the amps: a 4x12 is 98 by 98. */

/** Cabs have no knobs, so ours stand beside them instead of on them. */
const CTRL: Cap = { k: 'flat', c: '#1c1d20', tip: '#fff' };
function cab(w: number, h: number, boxes: Box[], draw: ReactNode): Art {
  const t = Math.max(0, (70 - h) / 2);
  return { w: w + 32, h: Math.max(h, 70), ink: '#f5f4ef', label: '#e9ecf0', cap: CTRL, ticks: 'arc', boxes: t ? boxes.map((b) => ({ ...b, at: [b.at[0], b.at[1] + t, b.at[2], b.at[3]] as At })) : boxes, draw: t ? <g transform={`translate(0 ${t})`}>{draw}</g> : draw, knobs: [-28, 0, 28].map((d) => [w + 17, Math.max(h, 70) / 2 - 4 + d * Math.min(1, Math.max(h, 70) / 90), 14.5, 11.2]) };
}
const QUAD = (w: number, h: number): [number, number, number][] => [[w * 0.28, h * 0.28, w * 0.2], [w * 0.72, h * 0.28, w * 0.2], [w * 0.28, h * 0.72, w * 0.2], [w * 0.72, h * 0.72, w * 0.2]];
const corners = (w: number, h: number): Box[] => ([[0, 0, '3 0 5 0'], [w - 6, 0, '0 3 0 5'], [0, h - 6, '0 5 0 3'], [w - 6, h - 6, '5 0 3 0']] as [number, number, string][]).map(([x, y, r]) => ({ at: [x, y, 6, 6], c: '#141517', m: 'corner', r }));
/** A closed 4x12: cloth, metal corners and whatever is printed on it. */
const four = (m: string, c: string, draw: ReactNode, o: { pipe?: string; skin?: string } = {}): Art => cab(98, 98, [tolex(98, 98, o.skin), ...cloth([5, 5, 88, 88], m, c, o.pipe), ...corners(98, 98)], <>{cones(QUAD(98, 98))}{draw}</>);
const OVAL = <><ellipse cx={49} cy={49} rx={11.6} ry={6.4} fill="#15161a" stroke="#dfe3e7" strokeWidth={0.8} /><T x={49} y={51.4} s={7} f="brush" len={17} c="#eef0f3" b={0.2}>Peavey</T></>;

export const CAB_ART: Record<string, Art> = {
  marshall: cab(98, 98, [tolex(98, 98), ...cloth([5, 5, 88, 88], 'plain', '#1d1e20', '#eee9da'), ...corners(98, 98)], <>{cones(QUAD(98, 98))}{MARSHALL(49, 53, 48)}</>),
  mesa: cab(98, 98, [tolex(98, 98), ...cloth([5, 5, 88, 88], 'basket', '#3b3a37'), ...corners(98, 98)], <>{cones(QUAD(98, 98))}{badge([9, 9, 30, 9.6], <><T x={24} y={14.4} s={5.6} f="western" len={24} c="#f1f2f3">MESA</T><T x={24} y={17.4} s={2.4} len={22} c="#f1f2f3">ENGINEERING</T></>)}</>),
  ac30cab: cab(116, 84, [tolex(116, 84), { at: [4, 24, 108, 1.2], c: '#d8b24a', m: 'pipe', r: '0' }, ...cloth([6, 27.4, 104, 51.6], 'diamond', '#7b3324', '#ece4d0')], <>{cones([[34, 53, 22], [82, 53, 22]])}<T x={19.6} y={19} s={13} f="didone" len={26} c="#3d2a06" b={1.1}>VOX</T><T x={19.2} y={18.6} s={13} f="didone" len={26} c="#e4c064" b={0.3}>VOX</T></>),
  twin: cab(116, 84, [tolex(116, 84, '#d3c9ae'), ...cloth([5, 5, 106, 74], 'wheat', '#ad8a4e')], <>{cones([[33, 44, 23], [83, 44, 23]])}{FENDER(12, 25)}</>),
  princeton: cab(98, 80, [tolex(98, 80), ...cloth([5, 5, 88, 70], 'silver', '#a9abac')], <>{cones([[49, 42, 27]])}{FENDER(11, 24, 0.9)}</>),
  ampeg: cab(58, 100, [tolex(58, 100), ...cloth([3.6, 3.6, 50.8, 92.8], 'grid', '#26363a', '#eceeec')], <>{cones(spread(4, 15.4, 84.6).flatMap((y) => [[17, y, 10.6], [41, y, 10.6]] as [number, number, number][]))}<R at={[6, 6, 11, 12.6]} c="#ece8d8" /><circle cx={11.5} cy={11.2} r={4} fill="none" stroke="#17181a" strokeWidth={0.8} /><circle cx={11.5} cy={11.2} r={1.9} fill="none" stroke="#17181a" strokeWidth={0.8} /><D d="M15.2 8v6.6" s="#17181a" w={0.8} /><T x={11.5} y={17.8} s={2.4} f="brush" c="#17181a">Ampeg</T><R at={[42, 90, 10, 3.6]} c="#111" s="#eceeec" sw={0.4} /><T x={47} y={92.7} s={2.3} c="#eceeec">CLASSIC</T></>),
  custom: cab(98, 90, [tolex(98, 90, '#1d1f24'), ...cloth([5, 5, 88, 80], 'basket', '#3a3f48', '#9aa1ab')], <>{cones([[49, 45, 32]])}<T x={49} y={48} s={6} f="wide" c="#e8ecf5">IR .WAV</T></>),

  /* one speaker: the bottom of a combo, or a small extension cab */
  deluxecab: cab(108, 84, [tolex(108, 84), strap(108), ...cloth([5, 5, 98, 74], 'silver', '#b5aca0')], <>{cones([[54, 43, 29]])}{FENDER(11, 25)}</>),
  bjrcab: cab(104, 84, [tolex(104, 84), strap(104), ...cloth([5, 5, 94, 74], 'silver', '#9c9d9c')], <>{cones([[52, 45, 28]])}{badge([39, 8, 26, 8], <T x={52} y={14} s={6.6} f="brush" len={17} c="#f1f2f4" b={0.2}>Fender</T>)}<T x={83} y={75} s={6} f="pen" c="#e9ecef" len={22}>Blues Junior</T></>),
  mark4cab: cab(108, 84, [tolex(108, 84), strap(108), ...cloth([5, 5, 98, 74], 'plain', '#191a1c')], <>{cones([[54, 43, 29]])}{boogie(10, 10)}</>),
  st22cab: cab(98, 78, [tolex(98, 78), strap(98), ...cloth([5, 5, 88, 68], 'plain', '#202022')], <>{cones([[49, 40, 27]])}{boogie(10, 10)}</>),
  mk2bcab: cab(108, 84, [{ at: [0, 0, 108, 84], c: '#8a4f25', m: 'case wood', r: '3' }, strap(108), ...cloth([5, 5, 98, 74], 'wicker', '#d8bd84')], <>{cones([[54, 43, 29]])}{boogie(10, 10)}</>),
  mk2ccab: cab(108, 84, [tolex(108, 84), ...cloth([5, 5, 98, 74], 'wicker', '#d8bd84')], <>{cones([[54, 43, 29]])}{boogie(10, 10)}</>),
  p6505cab: cab(108, 84, [tolex(108, 84), strap(108), ...cloth([4, 24, 100, 56], 'plain', '#4a4b4a'), { at: [4, 4, 100, 21], c: '#8d9093', m: 'weave mesh bright', r: '1' }], <>{cones([[54, 52, 25]])}<ellipse cx={54} cy={14.4} rx={15} ry={8} fill="#1b1c1f" stroke="#d9dce0" strokeWidth={0.8} />{PEAVEY(54, 16.6, 23)}<T x={90} y={22} s={6.4} f="stencil" len={20} c="#d9dce0">6505+</T></>),
  dumblecab: cab(92, 92, [tolex(92, 92, '#7a4326'), ...cloth([6, 6, 80, 80], 'diamond white', '#1b1c1e', '#d8d2c2')], <>{cones([[46, 46, 30]])}<T x={70} y={81} s={5} f="pen" len={22} c="#f1f2f4">by Dumble</T></>),
  sc30cab: cab(108, 88, [tolex(108, 88, '#a9212a'), strap(108), ...cloth([6, 23, 96, 59], 'basket', '#33312d', '#e8e2d2')], <>{cones([[54, 52.4, 26]])}<R at={[32, 6.4, 44, 11.6]} r={0.6} c="#101113" s="#d8dadd" sw={0.7} /><T x={54} y={15} s={7} f="didone" len={38} c="#f4f5f6">MATCHLESS</T></>),
  victory: cab(92, 92, [tolex(92, 92), strap(92), ...cloth([5, 5, 82, 82], 'plain', '#2a2b2e')], <>{cones([[46, 48, 30]])}<path d="M5 5h34L27 26.4H5z" fill="#15161a" stroke="#9ea3aa" strokeWidth={0.8} /><g fill="none" stroke="#d8dce0" strokeWidth={0.7}>{[1, -1].map((m) => <g key={m} transform={m < 0 ? 'translate(34 0) scale(-1 1)' : undefined}><path d="M15 23c-5.400-1.400-7-8-4-13" />{[[13, 22], [10.8, 19.4], [9.8, 16], [10, 12.8]].map(([x, y]) => <path key={y} d={`M${x} ${y}q-2.600-.2-3.400-2.200q2.400-.4 3.400 2.200`} fill="#d8dce0" />)}</g>)}</g><T x={17} y={20} s={11} f="didone" c="#f1f3f5">V</T></>),
  ht40cab: cab(108, 84, [tolex(108, 84), strap(108), { at: [5, 5, 98, 17], c: '#191a1d', m: 'print', r: '0' }, ...cloth([5, 22.6, 98, 56.4], 'basket', '#4a4b4d')], <>{cones([[54, 51, 25]])}<T x={54} y={17.6} s={12.4} f="round" len={54} c="#f5f6f7">Blackstar</T></>),
  /* two speakers */
  ac15cab: cab(116, 84, [tolex(116, 84), strap(116), { at: [4, 17, 108, 1.2], c: '#d8b24a', m: 'pipe', r: '0' }, ...cloth([6, 20.4, 104, 58.6], 'diamond', '#2b1d18', '#cfc7b2')], <>{cones([[33, 50, 24], [83, 50, 24]])}<T x={17.4} y={14.4} s={10} f="didone" len={21} c="#3d2a06" b={1}>VOX</T><T x={17} y={14} s={10} f="didone" len={21} c="#e4c064" b={0.3}>VOX</T></>),
  jc120cab: cab(116, 84, [tolex(116, 84), strap(116), ...cloth([6, 6, 104, 72], 'grid', '#24272b', '#f1f2f3')], <>{cones([[34, 44, 24], [82, 44, 24]], true)}<g transform="translate(-1 -22)">{ROLAND}</g></>),
  magnatone: cab(116, 88, [tolex(116, 88), strap(116), { at: [5, 5, 106, 18], c: '#1c1d20', m: 'print', r: '1' }, ...cloth([6, 25, 104, 57], 'silver', '#b7b09c', '#eceeef')], <>{cones([[33, 54, 23], [83, 54, 23]])}<T x={58} y={17.4} s={7.4} wt={850} wd={125} len={72} c="#eef0f2">MAGNATONE</T>{[0, 7].map((d) => <path key={d} d={`M${88 + d * 0.5} ${66 + d}l8 5 9-9-9 12z`} fill="#c9a24c" stroke="#5c4412" strokeWidth={0.3} />)}</>),
  friedman: cab(116, 84, [tolex(116, 84), strap(116), ...cloth([6, 6, 104, 72], 'plain', '#1b1b1c', '#b9a36c')], <>{cones([[34, 42, 24], [82, 42, 24]])}<R at={[43, 37, 30, 9.6]} c="#d0b67c" s="#17181a" sw={0.7} /><T x={58} y={44} s={5.6} f="western" len={26} c="#17181a">FRIEDMAN</T></>),
  ceriatone: cab(68, 98, [tolex(68, 98, '#1c3a35'), ...cloth([6, 6, 56, 86], 'diamond', '#451b1b', '#e8e2d2')], <>{cones([[34, 28, 20], [34, 70, 20]])}{badge([19, 43, 30, 11], <><T x={34} y={49.2} s={5.4} f="western" len={27} c="#f4f5f6">CERIATONE</T><T x={34} y={52.4} s={2.2} f="western" len={20} c="#f4f5f6">AMPLIFICATION</T></>)}</>),
  /* four speakers */
  sovtekcab: four('plain', '#1b1c1d', <><R at={[31, 43, 36, 11]} c="#111213" s="#eceeee" sw={0.8} /><T x={49} y={51.2} s={7.6} f="didone" len={31} c="#f3f4f3">SOVTEK</T></>),
  splawncab: four('plain', '#1b1c1e', <><T x={49.6} y={52.6} s={11} f="oleo" len={27} c="#000a" b={0.6}>Splawn</T><T x={49} y={52} s={11} f="oleo" len={27} c="#f7f5ee">Splawn</T></>, { pipe: '#d9dbdd' }),
  jetcab: four('plain', '#17181a', <g transform="translate(49 49) scale(.62) translate(-75 -21.6)">{JETCITY}</g>, { pipe: '#e9ebee' }),
  soldano: four('plain', '#1a1b1d', <T x={49} y={51.6} s={7.4} f="dots" len={35} c="#e6e8eb">soldano</T>),
  laney: four('basket', '#232427', <><R at={[37, 42.6, 24, 11]} r={0.8} c="#0f1012" s="#d9dce0" sw={0.7} /><T x={49} y={51.4} s={8.4} f="anton" len={20} c="#f5f6f7">Laney</T></>),
  p5150cab: four('mesh', '#1c1d20', <>{PEAVEY(49, 52, 30)}<T x={84} y={90} s={4.6} f="stencil" len={13} c="#e6e9ec">5150</T></>),
  p6534cab: four('mesh', '#26282b', <>{PEAVEY(49, 52, 30)}<T x={83} y={90} s={4.6} f="stencil" len={15} c="#e6e9ec">6534+</T></>),
  evh: four('plain', '#141518', <><ellipse cx={49} cy={49} rx={11.6} ry={7} fill="#e6e8ea" stroke="#0b0b0c" strokeWidth={1} /><T x={49} y={51.8} s={7.6} wt={900} wd={125} len={16} c="#15161a">EVH</T><T x={80} y={90} s={4.6} f="stencil" len={13} c="#eef0f2">5150</T><T x={89.6} y={88.6} s={2.6} c="#eef0f2" wt={800}>III</T></>, { skin: '#e9e3d2' }),
  jsxcab: four('plain', '#1a1b1d', <>{OVAL}<T x={13} y={90} s={4.6} f="stencil" len={9} c="#dfe3e7" k={-12}>JSX</T></>),
  xxxcab: four('pepper', '#4b4c50', <>{OVAL}<T x={14} y={90} s={5} f="cooper" len={12} c="#dfe3e7" k={-12}>XXX</T></>),
  bugera: four('mesh', '#1b1c1f', BUGERA(49, 52, 27)),
  yerasovcab: four('mesh', '#17181b', <T x={49} y={51.6} s={9} f="swash" len={29} c="#eef0f3" b={0.2}>Yerasov</T>),
  driftcab: four('plain', '#17181a', <T x={49} y={51.4} s={6} f="western" len={31} c="#f1eef6">DRIFTWOOD</T>),
};
