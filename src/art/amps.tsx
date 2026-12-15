import type { ReactNode } from 'react';
import { D, Fit, R, T, spread, type Art, type At, type Box, type Cap } from './kit';

/** Fronts of the amps and cabs, drawn after photos. Same units as the pedals; a combo is 136 by 100, a head 150 by 62. */

const WITCH: Cap = { k: 'disc', c: '#c9ccd0', tip: '#fff' }, GOLDCAP: Cap = { k: 'disc', c: '#e3bd62', tip: '#fff' }, BLK: Cap = { k: 'flute', c: '#17181a', tip: '#fff' }, HEN: Cap = { k: 'chicken', c: '#17181b', tip: '#fff' }, ALU: Cap = { k: 'metal', c: '#cdd0d5', tip: '#15171a' }, CREAM: Cap = { k: 'flute', c: '#efe8d4', tip: '#222' };
const tolex = (w: number, h: number, c = '#1a1b1d', r = '3.4'): Box => ({ at: [0, 0, w, h], c, m: 'case tolex', r });
const strap = (w: number): Box => ({ at: [w / 2 - 17, -3.4, 34, 4.4], c: '#141416', m: 'strap', r: '2 2 0 0' });
/** Grille cloth with the piping around it. `m`: weave. */
const cloth = (at: At, m: string, c: string, pipe?: string, r = '1'): Box[] => [...(pipe ? [{ at: [at[0] - 0.9, at[1] - 0.9, at[2] + 1.8, at[3] + 1.8] as At, c: pipe, m: 'pipe', r: '1.6' }] : []), { at, c, m: `weave ${m}`, r }];
const cones = (l: [number, number, number][], cap?: boolean) => <g className="cones">{l.map(([x, y, r]) => <g key={`${x}.${y}`} style={{ transformOrigin: `${x}px ${y}px` }}><circle cx={x} cy={y} r={r} fill="#00000016" /><circle cx={x} cy={y} r={r * 0.96} fill="none" stroke="#0000001c" strokeWidth={r * 0.06} />{cap ? <><circle cx={x} cy={y} r={r * 0.26} fill="#8f979f" opacity={0.75} /><ellipse cx={x - r * 0.05} cy={y - r * 0.09} rx={r * 0.17} ry={r * 0.12} fill="#f4f7fa" opacity={0.7} /></> : <circle cx={x} cy={y} r={r * 0.32} fill="#00000014" />}</g>)}</g>;
const jacks = (x: number, y: number, n = 2) => <>{Array.from({ length: n }, (_, i) => <circle key={i} cx={x + i * 6} cy={y} r={1.7} fill="#050506" stroke="#b9bdc3" strokeWidth={0.7} />)}</>;
const rocker = (x: number, y: number, c = '#b3141a') => <><R at={[x, y, 6.4, 6.4]} r={0.6} c="#0a0a0b" s="#000" sw={0.4} /><R at={[x + 0.8, y + 0.8, 4.8, 4.8]} r={0.4} c={c} /><R at={[x + 0.8, y + 0.8, 4.8, 2]} r={0.4} c="#ffffff3d" /></>;

const FENDER = (x: number, y: number, s = 1) => <g transform={`translate(${x} ${y}) scale(${s}) rotate(-14)`}>{[['#0009', 0.6], ['#e9ecef', 0]].map(([c, d]) => <g key={c} transform={`translate(${d} ${d})`}><T x={0} y={0} s={13} f="brush" a="start" len={27} c={c as string} b={0.5}>Fender</T><D d="M-1 2.6c8-1.2 16-1 25-.2" s={c as string} w={0.9} /></g>)}</g>;
const MARSHALL = (x: number, y: number, len: number, c = '#f7f6f0') => <g><g opacity={0.6}><T x={x + 0.7} y={y + 0.8} s={len * 0.34} f="brush" len={len} c="#000" b={0.9}>Marshall</T></g><T x={x} y={y} s={len * 0.34} f="brush" len={len} c={c} b={0.45}>Marshall</T></g>;
const badge = (at: At, text: ReactNode, c = '#101113', s = '#dfe2e6') => <><R at={at} r={1.2} c={c} s={s} sw={0.7} />{text}</>;
const boogie = (x: number, y: number) => badge([x, y, 25, 9], <T x={x + 12.5} y={y + 6.7} s={7} f="cooper" len={21} c="#f1f2f3">Boogie</T>);
const PEAVEY = (x: number, y: number, len: number, c = '#e8ebef') => <g><T x={x} y={y} s={len * 0.26} f="race" len={len} c={c} k={-14}>PEAVEY</T><D d={`M${x - len * 0.46} ${y + len * 0.05}h${len * 0.8}l${len * 0.06}-${len * 0.05}`} s={c} w={len * 0.022} /></g>;
const BUGERA = (x: number, y: number, len: number) => <g><T x={x + 0.6} y={y + 0.7} s={len * 0.36} f="swash" len={len} c="#0009" b={0.6}>Bugera</T><T x={x} y={y} s={len * 0.36} f="swash" len={len} c="#eceef1" b={0.5}>Bugera</T></g>;

interface Amp { case?: Box; parts: Box[]; panel: At; pc: string; pm?: string; ink: string; cap: Cap; from: number; to: number; size?: number; dy?: number; y?: number; led?: Art['led']; ticks?: Art['ticks']; draw: ReactNode; w?: number; h?: number; handle?: boolean; names?: string[] }
/** Six knobs on a control plate, inside a covered box. */
function amp(w: number, h: number, o: Amp): Art {
  const py = o.panel[1], size = o.size ?? 11, y = o.y ?? py + size / 2 + 1.6;
  return {
    w, h, ink: o.ink, cap: o.cap, ticks: o.ticks, names: o.names, led: o.led, knobs: spread(6, o.from, o.to).map((x) => [x, y, size, o.dy ?? size / 2 + 2.6]),
    boxes: [o.case ?? tolex(w, h), ...(o.handle === false ? [] : [strap(w)]), ...o.parts, { at: o.panel, c: o.pc, m: `plate ${o.pm ?? ''}`, r: '1' }], draw: o.draw,
  };
}
const combo = (o: Amp) => amp(136, 100, o), head = (o: Amp) => amp(150, o.h ?? 62, o);

/* Fender: plate on top, knobs first, model script and jewel on the right */
const fender = (script: [string, string], m: string, c: string, skin?: string): Art => combo({
  case: skin ? tolex(136, 100, skin) : undefined, panel: [5, 4, 126, 18], pc: '#141518', ink: '#f2f3f4', cap: WITCH, ticks: 'dots', from: 20, to: 95.5, led: [127, 12, 4.4, '#ff3a30'], parts: cloth([5, 23, 126, 72], m, c),
  draw: <>{cones([[68, 60, 33]])}{jacks(10, 11, 1)}<T x={10.4} y={18.6} s={2.7} c="#f2f3f4" wt={600}>INPUT</T><T x={112} y={11.4} s={7.4} f="pen" len={19} r={-5} c="#f2f3f4">{script[0]}</T><T x={113.6} y={18.4} s={6.6} f="pen" len={script[1].length * 2.4} r={-5} c="#f2f3f4">{script[1]}</T>{FENDER(12, 43)}</>,
});
/* Marshall heads: cloth with white piping and the script, gold plate below */
const marshall = (left: ReactNode, o: Partial<Amp> = {}): Art => head({
  panel: [4, 41, 142, 18], pc: '#c79a45', pm: 'brushed', ink: '#17120a', cap: GOLDCAP, from: 59, to: 138, size: 10.4, parts: cloth([5, 4.6, 140, 34], 'plain', '#17181a', '#eee9da'),
  draw: <>{MARSHALL(75, 27.6, 58)}{rocker(9, 46)}{rocker(17.4, 46, '#17181a')}{left}</>, ...o,
});
/* Mesa: black plate on top, woven grille, name plate in the corner */
const boogieTop = (m: string, c: string, o: Partial<Amp> & { tag?: string; big?: boolean; skin?: Box } = {}): Art => (o.big ? combo : head)({
  case: o.skin, panel: o.big ? [5, 4, 126, 19] : [4, 4, 142, 19], pc: '#131417', ink: '#f0f1f3', cap: BLK, from: o.big ? 24 : 26, to: o.big ? 98 : 106, led: [o.big ? 126 : 141, 9, 3.2], parts: cloth(o.big ? [5, 25, 126, 70] : [4, 25.4, 142, 32.8], m, c),
  draw: <>{o.big && cones([[68, 61, 32]])}{jacks(10, 11, 1)}<T x={o.big ? 117 : 126} y={19} s={3.4} wt={750} wd={115} c="#f0f1f3">{o.tag}</T>{[0, 1, 2, 3, 4].map((i) => <g key={i}><path d={`M${(o.big ? 109 : 117) + i * 3} 7v7`} stroke="#4a4d53" strokeWidth={0.8} /><R at={[(o.big ? 108.2 : 116.2) + i * 3, [9, 10.4, 11.6, 10, 8.4][i], 1.7, 1.6]} c="#e3e5e8" /></g>)}{boogie(o.big ? 11 : 10, 30)}</>, ...o,
});
/* Heads with a metal grille and the plate below */
const metal = (o: { draw: ReactNode; pc: string; ink: string; pm?: string; cap?: Cap; grille?: string; gc?: string; from?: number; to?: number; led?: Art['led']; pipe?: string; skin?: string; corners?: boolean; h?: number }): Art => head({
  case: o.skin ? tolex(150, 62, o.skin) : undefined, panel: [4, 41, 142, 18], pc: o.pc, pm: o.pm, ink: o.ink, cap: o.cap ?? BLK, from: o.from ?? 34, to: o.to ?? 128, size: 10.6, led: o.led ?? [141, 48, 3.2], parts: cloth([5, 4.6, 140, 34], o.grille ?? 'mesh', o.gc ?? '#1c1d20', o.pipe), draw: o.draw,
});
const FIFTY = (text: string, len: number) => <><T x={75} y={26} s={19} f="stencil" len={len} c="#f1f3f5" b={1.5}>{text}</T><T x={75} y={26} s={19} f="stencil" len={len} c="#1a1b1e" b={0}>{text}</T></>;

export const AMP_ART: Record<string, Art> = {
  deluxe: fender(['Deluxe', 'Reverb-Amp'], 'silver', '#b5aca0'),
  twin: fender(['Twin', 'Reverb-Amp'], 'wheat', '#ad8a4e', '#d3c9ae'),
  princ: fender(['Princeton', 'Reverb-Amp'], 'silver', '#a9abac'),
  bjr: combo({
    panel: [5, 4, 126, 18], pc: '#c4c8cd', pm: 'brushed', ink: '#15161a', cap: HEN, from: 30, to: 108, led: [125, 12, 4.2, '#ff3a30'], parts: cloth([5, 23, 126, 72], 'silver', '#9c9d9c'),
    draw: <>{cones([[68, 60, 31]])}{jacks(13, 11, 1)}{badge([55, 26, 26, 8], <T x={68} y={32} s={6.6} f="brush" len={17} c="#f1f2f4" b={0.2}>Fender</T>)}<T x={118} y={91} s={6} f="pen" c="#e9ecef" len={22}>Blues Junior</T></>,
  }),
  ac15: combo({
    panel: [4, 4, 128, 20], pc: '#1b1a1d', pm: 'tolexed', ink: '#ecd9a3', cap: HEN, from: 48, to: 122, parts: [{ at: [4, 24.6, 128, 1.2], c: '#d8b24a', m: 'pipe', r: '0' }, ...cloth([6, 28, 124, 66], 'diamond', '#2b1d18', '#cfc7b2')],
    draw: <>{cones([[40, 61, 28], [96, 61, 28]])}<g><T x={22} y={19} s={15} f="didone" len={30} c="#3d2a06" b={1.1}>VOX</T><T x={21.6} y={18.6} s={15} f="didone" len={30} c="#e4c064" b={0.3}>VOX</T></g></>,
  }),
  jc120: combo({
    panel: [5, 4, 126, 19], pc: '#222529', ink: '#eef1f4', cap: WITCH, from: 18, to: 94, led: [124, 17, 3.2], parts: cloth([6, 27.6, 124, 66], 'grid', '#24272b', '#f1f2f3'),
    draw: <>{cones([[40, 58, 27], [96, 58, 27]], true)}<R at={[6, 5, 94, 17]} r={0.6} s="#8e959d" sw={0.5} /><R at={[102, 5.4, 27, 6.6]} c="#dfe3e7" /><T x={115.5} y={10.4} s={4.6} wt={800} wd={85} len={24} c="#15171a">JAZZ CHORUS-120</T>
      {Array.from({ length: 8 }, (_, i) => [2.4, 133.6].map((x) => <circle key={`${x}${i}`} cx={x} cy={10 + i * 11.6} r={0.7} fill="#d1ad5a" />))}
      <g fill="none" stroke="#eef0f2" strokeWidth={1.1} strokeLinejoin="round"><path d="M11 32.6h9.4v3.2H14.6v3.6h9M20.4 32.6h3.2v6.8M11 35.6v5.6h12.6M14 32.6v3.2" /></g><T x={17.4} y={47} s={4.6} wt={600} wd={120} len={14.6} c="#eef0f2">Roland</T></>,
  }),
  jcm800: marshall(<><T x={27} y={50} s={5} a="start" wt={600} wd={110} k={-12} len={21}>JCM 800</T><T x={27} y={54.4} s={2.9} a="start" wt={600} wd={110} k={-12} len={21}>LEAD SERIES</T></>),
  jcm900: marshall(<><T x={27} y={50} s={5} a="start" wt={600} wd={110} k={-12} len={21}>JCM 900</T><T x={27} y={54.4} s={2.9} a="start" wt={600} wd={110} k={-12} len={22}>DUAL REVERB</T></>),
  jcm2000: marshall(<><T x={27} y={50} s={4.8} a="start" wt={600} wd={110} k={-12} len={23}>JCM 2000</T><T x={27} y={54.6} s={3} a="start" wt={600} wd={100} k={-12} len={24}>DUAL SUPER LEAD</T></>),
  jvm: marshall(<><T x={27} y={52.6} s={8} a="start" wt={850} wd={125} k={-12} len={21}>JVM</T></>, { pc: '#c98a44' }),
  mark4: boogieTop('plain', '#191a1c', { big: true, tag: 'MARK IV' }),
  st22: boogieTop('plain', '#202022', { big: true, tag: 'STUDIO .22' }),
  mk2b: boogieTop('wicker', '#d8bd84', { big: true, tag: 'MARK II', skin: { at: [0, 0, 136, 100], c: '#8a4f25', m: 'case wood', r: '3' }, cap: WITCH }),
  mk2c: boogieTop('wicker', '#d8bd84', { tag: 'MARK IIC+', cap: WITCH }),
  minirec: head({
    panel: [4, 36, 142, 22], pc: '#131417', ink: '#eff1f3', cap: ALU, from: 18, to: 100, size: 12, led: [140, 41, 3.2], parts: [{ at: [4, 4, 142, 30.6], c: '#aeb3b9', m: 'tread chrome', r: '1' }],
    draw: <>{[22, 100].map((x) => <g key={x}><R at={[x, 14, 28, 10]} r={0.6} c="#1a0606" s="#000" sw={0.6} />{spread(9, x + 2.4, x + 25.6).map((v) => <path key={v} d={`M${v} 15v8`} stroke="#ff4b2e" strokeWidth={1.3} />)}</g>)}{badge([60, 15, 30, 8], <T x={75} y={21} s={5.4} f="western" len={25} c="#f1f2f3">MESA</T>)}<T x={127} y={54.6} s={8.6} f="oleo" len={29} c="#f3ead0" r={-4}>Rectifier</T></>,
  }),
  p6505: combo({
    panel: [4, 4, 128, 18], pc: '#c9ccd0', pm: 'brushed', ink: '#15171a', cap: BLK, from: 46, to: 118, led: [127, 9, 3.4, '#ff2f5f'], parts: [...cloth([4, 43, 128, 53], 'plain', '#4a4b4a'), { at: [4, 23.4, 128, 22], c: '#8d9093', m: 'weave mesh bright', r: '1' }],
    draw: <>{cones([[68, 70, 27]])}{rocker(8, 8, '#1b1c1f')}{rocker(16, 8, '#1b1c1f')}<T x={25} y={13} s={5.8} a="start" wt={800} wd={90} len={12}>6505+</T><T x={25} y={17.6} s={2.7} a="start" wt={600}>1 1 2</T><ellipse cx={68} cy={34.4} rx={15} ry={8} fill="#1b1c1f" stroke="#d9dce0" strokeWidth={0.8} />{PEAVEY(68, 36.6, 23)}<T x={116} y={42} s={6.4} f="stencil" len={20} c="#d9dce0">6505+</T></>,
  }),
  p5150: metal({ pc: '#c6c9cd', pm: 'brushed', ink: '#15171a', draw: <>{FIFTY('5150', 44)}{PEAVEY(128, 34.6, 25)}{rocker(8, 46)}{rocker(16.4, 46, '#17181a')}</> }),
  p5152: metal({ pc: '#17181b', ink: '#f0f2f4', draw: <><T x={66} y={26.6} s={19} f="stencil" len={44} c="#f1f3f5">5150</T><T x={95} y={26.6} s={17} f="didone" c="#f1f3f5">II</T>{PEAVEY(128, 34.6, 25)}{rocker(8, 46)}{rocker(16.4, 46, '#2b2d31')}</> }),
  p6534: metal({ pc: '#c6c9cd', pm: 'brushed', ink: '#15171a', gc: '#26282b', draw: <>{PEAVEY(75, 25, 48)}<T x={129} y={35} s={6.6} f="stencil" len={22} c="#e6e9ec">6534+</T>{rocker(8, 46)}{rocker(16.4, 46, '#17181a')}</> }),
  jsx: metal({ pc: '#17181b', ink: '#f0f2f4', cap: ALU, grille: 'chrome', gc: '#c9ced4', draw: <><path d="M52 6c-6 4 0 10-8 13s-2 12 6 18h52c8-6 14-14 6-18s-2-9-8-13z" fill="#0f1012" stroke="#7d838a" strokeWidth={0.8} /><ellipse cx={75} cy={21} rx={17} ry={9.4} fill="#15161a" stroke="#dfe3e7" strokeWidth={1} /><T x={75} y={25.4} s={12} f="stencil" len={24} c="#eef0f3" k={-12}>JSX</T>{PEAVEY(17, 52, 17)}</> }),
  xxx: metal({ pc: '#17181b', ink: '#f0f2f4', cap: ALU, grille: 'tread chrome', gc: '#b4b9bf', draw: <><ellipse cx={75} cy={21} rx={26} ry={9.6} fill="#15161a" stroke="#dfe3e7" strokeWidth={1} /><T x={75} y={26} s={13.6} f="cooper" len={38} c="#eef0f3" k={-12}>XXX</T>{PEAVEY(17, 52, 17)}</> }),
  iii: metal({
    skin: '#e9e3d2', pc: '#efeade', ink: '#17181b', cap: HEN, grille: 'mesh', gc: '#131417', draw: <>
      <g stroke="#34373c" strokeWidth={2.6}><path d="M6 6 62 37M62 6 6 37M88 6l56 31M144 6 88 37M34 5v33M116 5v33" /></g><ellipse cx={75} cy={20.6} rx={16} ry={10} fill="#e6e8ea" stroke="#0b0b0c" strokeWidth={1.4} /><T x={75} y={24.6} s={11} wt={900} wd={125} len={23} c="#15161a">EVH</T><T x={127} y={35} s={6.4} f="stencil" len={19} c="#eef0f2">5150</T><T x={139.8} y={33} s={3.6} c="#eef0f2" wt={800}>III</T>{rocker(8, 46)}{rocker(16.4, 46, '#17181a')}</>,
  }),
  bug1990: metal({ pc: '#d9dbde', pm: 'brushed', ink: '#15171a', grille: 'plain', gc: '#1b1c1e', draw: <>{BUGERA(75, 26, 44)}<circle cx={16} cy={26} r={5} fill="#24262a" stroke="#c9ccd0" strokeWidth={0.7} /><T x={16} y={28} s={5} f="swash" c="#e9ebee">B</T>{rocker(8, 46)}{rocker(16.4, 46)}<T x={26} y={52} s={4.4} a="start" wt={800}>1990</T></>, from: 46 }),
  bug333: metal({
    pc: '#17181b', ink: '#f0f2f4', cap: ALU, gc: '#17181b', draw: <>{[0, 1].map((m) => <g key={m} transform={m ? 'translate(150 0) scale(-1 1)' : undefined} fill="#c9cdd2">{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M8 ${8 + i * 6}h${26 + i * 5}l3 4H8z`} />)}</g>)}{BUGERA(75, 22, 46)}<T x={17} y={53} s={6} wt={850} wd={110}>333</T></>,
  }),
  bug6262: metal({ pc: '#d9dbde', pm: 'brushed', ink: '#15171a', cap: HEN, draw: <>{BUGERA(75, 26, 48)}{rocker(8, 46)}{rocker(16.4, 46)}<T x={26} y={52} s={4.4} a="start" wt={800}>6262</T></>, pipe: '#e7e9ec', from: 46 }),
  gh100: metal({
    pc: '#b7babf', pm: 'brushed', ink: '#15171a', gc: '#151618', grille: 'plain', draw: <>{[22, 128].map((x) => <g key={x} fill="#4a4d52">{Array.from({ length: 37 }, (_, i) => { const r = i === 0 ? 0 : i < 7 ? 3 : i < 19 ? 6 : 9, n = i === 0 ? 1 : i < 7 ? 6 : i < 19 ? 12 : 18, a = (i / n) * 6.2832; return <circle key={i} cx={x + r * Math.cos(a)} cy={21.6 + r * Math.sin(a)} r={0.85} />; })}</g>)}<T x={75} y={29} s={21} f="anton" len={52} c="#f5f6f7">Laney</T>{rocker(8, 46)}<T x={17} y={52} s={4.6} a="start" wt={800}>GH100S</T></>, from: 46,
  }),
  slo: metal({ pc: '#141518', ink: '#f2f3f5', grille: 'plain', gc: '#1a1b1d', draw: <><T x={75} y={27} s={14} f="dots" len={66} c="#e6e8eb">soldano</T>{rocker(8, 46)}<T x={17} y={50.4} s={2.9} a="start" wt={700} len={17}>SUPER LEAD</T><T x={17} y={54.2} s={2.9} a="start" wt={700} len={17}>OVERDRIVE</T></>, from: 46 }),
  jet: metal({
    pc: '#16171a', ink: '#f2f3f5', grille: 'plain', gc: '#1d2c57', pipe: '#e9ebee', cap: BLK, draw: <><D d="M6 21.6h138" s="#dfe3ea" w={0.5} /><circle cx={75} cy={21.6} r={14.6} fill="#e9ebee" /><circle cx={75} cy={21.6} r={13.4} fill="#16171a" /><circle cx={75} cy={21.6} r={8.6} fill="#e9ebee" /><T x={75} y={26} s={12} f="race" len={14} c="#16171a">333</T><path id="jeta" d="M64.6 21.6a10.4 10.4 0 0 1 20.8 0" fill="none" /><path id="jetb" d="M62.6 21.6a12.4 12.4 0 0 0 24.8 0" fill="none" />
      <text fontSize={3.2} fill="#e9ebee" textAnchor="middle" style={{ fontFamily: "'Archivo Variable'", fontWeight: 800 }}><textPath href="#jeta" startOffset="50%">JET CITY</textPath></text><text fontSize={2.7} fill="#e9ebee" textAnchor="middle" style={{ fontFamily: "'Archivo Variable'", fontWeight: 800 }}><textPath href="#jetb" startOffset="50%">AMPLIFICATION</textPath></text><T x={19} y={52} s={4} wt={700} len={25}>JET CITY 100</T></>, from: 46,
  }),
  splawn: metal({ pc: '#ddd2ae', ink: '#17130a', grille: 'plain', gc: '#1b1c1e', pipe: '#e8dfc4', cap: GOLDCAP, draw: <><g opacity={0.7}><T x={75.8} y={28} s={19} f="oleo" len={48} c="#000" b={0.8}>Splawn</T></g><T x={75} y={27} s={19} f="oleo" len={48} c="#f7f5ee">Splawn</T>{rocker(8, 46)}{rocker(16.4, 46, '#17181a')}<T x={26} y={52} s={4} a="start" wt={800} len={15}>PRO MOD</T></>, from: 50 }),
  kong: metal({ pc: '#141518', ink: '#f2f3f5', grille: 'mesh', gc: '#1b1c1f', cap: BLK, draw: <>{badge([52, 13, 46, 17], <><T x={75} y={22.6} s={8.4} f="western" len={41} c="#f4f5f6">CERIATONE</T><T x={75} y={27.6} s={3.2} f="western" len={31} c="#f4f5f6">AMPLIFICATION</T></>)}<T x={19} y={52} s={4.2} f="western" len={24}>KING KONG</T></>, from: 46 }),
  mol50: metal({ pc: '#141518', ink: '#f2f3f5', grille: 'plain', gc: '#1a1b1d', pipe: '#f0f1f2', cap: BLK, draw: <>{badge([52, 13, 46, 17], <><T x={75} y={22.6} s={8.4} f="western" len={41} c="#f4f5f6">CERIATONE</T><T x={75} y={27.6} s={3.2} f="western" len={31} c="#f4f5f6">AMPLIFICATION</T></>)}<T x={21} y={52} s={4} f="western" len={28}>MOLECULAR</T></>, from: 50 }),
  sovtek: metal({ pc: '#17181a', ink: '#eef0f0', grille: 'plain', gc: '#1b1c1d', cap: HEN, draw: <><R at={[34, 10, 82, 21]} c="#111213" s="#eceeee" sw={1} /><T x={74} y={25.6} s={16} f="didone" len={70} c="#f3f4f3">SOVTEK</T><T x={113} y={16} s={3.6} c="#f3f4f3">®</T><T x={17} y={52} s={4} wt={700}>MIG 50</T></>, from: 38 }),
  dsm: metal({ pc: '#d7d5cd', pm: 'brushed', ink: '#17181a', grille: 'pepper', gc: '#8d8b83', cap: BLK, draw: <><R at={[9, 8.4, 52, 14]} c="#ece6d6" s="#17181a" sw={0.8} /><T x={35} y={18.6} s={8.6} f="western" len={47} c="#17181a">FRIEDMAN</T>{rocker(8, 46)}<T x={17} y={50.2} s={2.9} a="start" wt={700} len={13}>DIRTY</T><T x={17} y={54.2} s={2.9} a="start" wt={700} len={16}>SHIRLEY</T></>, from: 46 }),
  mag59: head({
    panel: [5, 33, 140, 18], pc: '#d8dadb', pm: 'brushed', ink: '#17181b', cap: CREAM, from: 50, to: 131, size: 10.6, led: [140, 38, 3.2], parts: [{ at: [5, 4, 140, 27], c: '#1c1d20', m: 'print', r: '1' }, ...cloth([5, 52, 140, 6], 'silver', '#b7b09c')],
    draw: <><T x={75} y={22} s={10} wt={850} wd={125} len={100} c="#eef0f2">MAGNATONE</T>{jacks(12, 40)}<T x={15} y={47.6} s={2.8} wt={700}>INPUT</T><T x={31} y={42} s={5} f="pen" len={18}>Super</T><T x={31} y={47.6} s={4.6} f="pen" len={18}>Fifty-Nine</T></>,
  }),
  dumble: head({
    case: tolex(150, 62, '#7a4326'), panel: [5, 4, 140, 19], pc: '#15161a', ink: '#f1f2f4', cap: WITCH, from: 24, to: 108, led: [140, 12, 3.6], parts: cloth([5, 25, 140, 33], 'diamond white', '#1b1c1e', '#d8d2c2'),
    draw: <>{jacks(11, 12, 1)}<T x={127} y={10.6} s={5.6} f="pen" len={17}>Overdrive</T><T x={127} y={15.6} s={5.6} f="pen" len={13}>Special</T><T x={127} y={20.4} s={3.8} f="pen" len={17}>by Dumble</T></>,
  }),
  sc30: combo({
    case: tolex(136, 100, '#a9212a'), panel: [5, 4, 126, 18], pc: '#15161a', ink: '#f1f2f4', cap: HEN, from: 24, to: 112, led: [126, 11, 3.6], parts: cloth([6, 42, 124, 53], 'basket', '#33312d', '#e8e2d2'),
    draw: <>{cones([[68, 68, 26]])}{jacks(11, 11, 1)}<R at={[46, 26, 44, 11.6]} r={0.6} c="#101113" s="#d8dadd" sw={0.7} /><T x={68} y={34.6} s={7} f="didone" len={38} c="#f4f5f6">MATCHLESS</T></>,
  }),
  ht40: combo({
    panel: [5, 4, 126, 18], pc: '#17181b', ink: '#f1f2f4', cap: BLK, from: 24, to: 112, led: [126, 11, 3.6], parts: [{ at: [5, 23.4, 126, 17], c: '#191a1d', m: 'print', r: '0' }, ...cloth([5, 41, 126, 54], 'basket', '#4a4b4d')],
    draw: <>{cones([[68, 68, 26]])}{jacks(11, 11, 1)}<T x={68} y={36} s={12.4} f="round" len={54} c="#f5f6f7">Blackstar</T><T x={118} y={37} s={4} wt={700} c="#f5f6f7">HT-40</T></>,
  }),
  v4: amp(136, 84, {
    case: { at: [0, 0, 136, 84], c: '#17181c', m: 'metal matte', r: '3' }, handle: false, panel: [3, 3, 130, 78], pc: '#15161a', ink: '#f2ede2', cap: BLK, from: 18, to: 118, size: 14, y: 46, dy: 10.4, parts: [], led: [68, 70, 3.6, '#c57bff'],
    draw: <><T x={30} y={19} s={11} f="roman" len={42} b={0.4}>VICTORY</T><g fill="none" stroke="#d8b45c" strokeWidth={1}>{[1, -1].map((m) => <g key={m} transform={m < 0 ? 'translate(204 0) scale(-1 1)' : undefined}><path d="M98 27c-10-2-13-12-8-20" />{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${[94, 90.4, 88.4, 88.2, 89.6][i]} ${[26, 22.6, 18.4, 14, 9.8][i]}q-4-.4-5.4-3.6q4-.6 5.4 3.6`} fill="#d8b45c" />)}</g>)}</g><T x={102} y={19} s={11} f="didone" c="#d8b45c">V4</T><T x={102} y={33} s={5.6} f="gothic" c="#f2ede2">The Countess</T>{[16, 120].map((x) => <g key={x}><circle cx={x} cy={70} r={4.6} fill="#8b9097" /><circle cx={x} cy={69.6} r={3.4} fill="#d8dce0" /></g>)}<T x={40} y={71.4} s={3} wt={600}>CHANNEL</T><T x={97} y={71.4} s={3} wt={600}>REVERB</T></>,
  }),
  yerasov: metal({ pc: '#17181b', ink: '#eef0f3', cap: ALU, gc: '#17181b', draw: <><T x={75} y={22} s={11} f="roman" len={64} c="#eef0f3" b={0.5}>YERASOV</T><T x={75} y={32} s={6.6} f="gothic" len={42} c="#c8ccd2">Meshuggah</T>{rocker(8, 46)}{rocker(16.4, 46, '#2b2d31')}</> }),
  drift: metal({ pc: '#17181b', ink: '#eef0f3', cap: BLK, grille: 'curtain', gc: '#7a1fae', pipe: '#0b0b0c', draw: <>{badge([52, 15, 46, 11], <T x={75} y={22.8} s={7} f="western" len={40} c="#f1eef6">DRIFTWOOD</T>)}{rocker(8, 46)}<T x={17} y={50.2} s={3} a="start" f="roman" len={16} b={0.15}>PURPLE</T><T x={17} y={54.4} s={3} a="start" f="roman" len={21} b={0.15}>NIGHTMARE</T></>, from: 50 }),
};

/** Cabs have no knobs, so ours stand beside them instead of on them. */
const CTRL: Cap = { k: 'flat', c: '#1c1d20', tip: '#fff' };
function cab(w: number, h: number, boxes: Box[], draw: ReactNode): Art {
  const t = Math.max(0, (70 - h) / 2);
  return { w: w + 32, h: Math.max(h, 70), ink: '#f5f4ef', label: '#e9ecf0', cap: CTRL, ticks: 'arc', boxes: t ? boxes.map((b) => ({ ...b, at: [b.at[0], b.at[1] + t, b.at[2], b.at[3]] as At })) : boxes, draw: t ? <g transform={`translate(0 ${t})`}>{draw}</g> : draw, knobs: [-28, 0, 28].map((d) => [w + 17, Math.max(h, 70) / 2 - 4 + d * Math.min(1, Math.max(h, 70) / 90), 14.5, 11.2]) };
}
const QUAD = (w: number, h: number): [number, number, number][] => [[w * 0.28, h * 0.28, w * 0.2], [w * 0.72, h * 0.28, w * 0.2], [w * 0.28, h * 0.72, w * 0.2], [w * 0.72, h * 0.72, w * 0.2]];
const corners = (w: number, h: number): Box[] => ([[0, 0, '3 0 5 0'], [w - 6, 0, '0 3 0 5'], [0, h - 6, '0 5 0 3'], [w - 6, h - 6, '5 0 3 0']] as [number, number, string][]).map(([x, y, r]) => ({ at: [x, y, 6, 6], c: '#141517', m: 'corner', r }));
export const CAB_ART: Record<string, Art> = {
  marshall: cab(98, 98, [tolex(98, 98), ...cloth([5, 5, 88, 88], 'plain', '#1d1e20', '#eee9da'), ...corners(98, 98)], <>{cones(QUAD(98, 98))}{MARSHALL(49, 53, 48)}</>),
  mesa: cab(98, 98, [tolex(98, 98), ...cloth([5, 5, 88, 88], 'basket', '#3b3a37'), ...corners(98, 98)], <>{cones(QUAD(98, 98))}{badge([9, 9, 30, 9.6], <><T x={24} y={14.4} s={5.6} f="western" len={24} c="#f1f2f3">MESA</T><T x={24} y={17.4} s={2.4} len={22} c="#f1f2f3">ENGINEERING</T></>)}</>),
  ac30cab: cab(116, 84, [tolex(116, 84), { at: [4, 24, 108, 1.2], c: '#d8b24a', m: 'pipe', r: '0' }, ...cloth([6, 27.4, 104, 51.6], 'diamond', '#7b3324', '#ece4d0')], <>{cones([[34, 53, 22], [82, 53, 22]])}<T x={19.6} y={19} s={13} f="didone" len={26} c="#3d2a06" b={1.1}>VOX</T><T x={19.2} y={18.6} s={13} f="didone" len={26} c="#e4c064" b={0.3}>VOX</T></>),
  twin: cab(116, 84, [tolex(116, 84, '#d3c9ae'), ...cloth([5, 5, 106, 74], 'wheat', '#ad8a4e')], <>{cones([[33, 44, 23], [83, 44, 23]])}{FENDER(12, 25)}</>),
  princeton: cab(98, 80, [tolex(98, 80), ...cloth([5, 5, 88, 70], 'silver', '#a9abac')], <>{cones([[49, 42, 27]])}{FENDER(11, 24, 0.9)}</>),
  ampeg: cab(58, 100, [tolex(58, 100), ...cloth([3.6, 3.6, 50.8, 92.8], 'grid', '#26363a', '#eceeec')], <>{cones(spread(4, 15.4, 84.6).flatMap((y) => [[17, y, 10.6], [41, y, 10.6]] as [number, number, number][]))}<R at={[6, 6, 11, 12.6]} c="#ece8d8" /><circle cx={11.5} cy={11.2} r={4} fill="none" stroke="#17181a" strokeWidth={0.8} /><circle cx={11.5} cy={11.2} r={1.9} fill="none" stroke="#17181a" strokeWidth={0.8} /><D d="M15.2 8v6.6" s="#17181a" w={0.8} /><T x={11.5} y={17.8} s={2.4} f="brush" c="#17181a">Ampeg</T><R at={[42, 90, 10, 3.6]} c="#111" s="#eceeec" sw={0.4} /><T x={47} y={92.7} s={2.3} c="#eceeec">CLASSIC</T></>),
  custom: cab(98, 90, [tolex(98, 90, '#1d1f24'), ...cloth([5, 5, 88, 80], 'basket', '#3a3f48', '#9aa1ab')], <>{cones([[49, 45, 32]])}<T x={49} y={48} s={6} f="wide" c="#e8ecf5">IR .WAV</T></>),
};

/** An imported capture: a head of no brand, with the name the person gave it. */
export const plainAmp = (name: string): Art => metal({ pc: '#2a2d34', ink: '#e8ecf5', cap: ALU, gc: '#23262c', grille: 'basket', pipe: '#9aa1ab', from: 22, draw: <><R at={[18, 12, 114, 19]} r={1.4} c="#15171bd9" s="#9aa1ab" sw={0.5} /><g color="#f1f4fa"><Fit x={75} y={24.6} s={9} w={106}>{name}</Fit></g></> });
