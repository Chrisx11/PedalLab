import { Children, memo, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { AMP_ART, CAB_ART, PEDAL_ART, plainAmp, plainPedal } from '../art';
import type { Art, Cap, Foot } from '../art/kit';
import type { Look } from '../looks';

const u = (n: number) => `calc(var(--u) * ${n})`;
const place = ([x, y, w, h]: number[]): CSSProperties => ({ left: u(x), top: u(y), width: u(w), height: u(h) });

/** How the front of a model looks. `name` is only needed for imported captures, which have no drawing of their own. */
export function artOf(look: Look, n: number): Art {
  if (look.tag === 'AMP') return AMP_ART[look.id] ?? plainAmp(look.name);
  if (look.tag === 'CAB') return CAB_ART[look.id] ?? CAB_ART.custom;
  return PEDAL_ART[look.id] ?? plainPedal(look.name, look.what, n, look.tag === 'NR');
}
const small = matchMedia('(max-width: 560px)');
const useSmall = () => useSyncExternalStore((f) => { small.addEventListener('change', f); return () => small.removeEventListener('change', f); }, () => small.matches);
const capStyle = (c: Cap) => ({ '--cap': c.c ?? '#17181a', '--tip': c.tip ?? '#fff' }) as CSSProperties;

/** What does not move on a front: jacks, surfaces, print and light. */
const Body = ({ art }: { art: Art }) => <>
  {art.jacks && [0, 1].map((i) => { const [y, h, inset] = art.jacks!; return <i key={i} className="plug" style={{ top: u(y), height: u(h), width: u(4), [i ? 'left' : 'right']: `calc(100% - var(--u) * ${inset})` }} aria-hidden />; })}
  {art.boxes.map((b, i) => <i key={i} className={`box ${b.m}`} style={{ ...place(b.at), backgroundColor: b.c, borderRadius: b.r?.replace(/[\d.]+(?!%|[\d.])/g, (n) => u(+n)) }} aria-hidden />)}
  <svg className="print-art" viewBox={`0 0 ${art.w} ${art.h}`} aria-hidden>{art.draw}</svg>
  {art.led && <i className="led" style={{ ...place([art.led[0] - (art.led[2] ?? 3) / 2, art.led[1] - (art.led[2] ?? 3) / 2, art.led[2] ?? 3, art.led[2] ?? 3]), '--glow': art.led[3] ?? '#ff3b30' } as CSSProperties} aria-hidden />}
</>;
const isPedal = (look: Look) => look.tag !== 'AMP' && look.tag !== 'CAB';
const gearClass = (art: Art, pedal: boolean) => `gear t-${art.ticks ?? 'none'}${pedal ? art.w > 80 ? ' broad' : '' : ' big'}`;

/** The same front as a thumbnail, with nothing to press: drawn at full size and scaled down, so the materials stay in proportion. */
export const Mini = memo(function Mini({ look, off }: { look: Look; off?: boolean }) {
  const pedal = isPedal(look), art = artOf(look, look.tag === 'NR' ? 1 : 3), // wahs and cabs have no knobs on them: ours stand beside the drawing, and stay out of the picture
    w = Math.min(art.w, Math.max(...art.boxes.map(({ at }) => at[0] + at[2]))), fit = Math.min((pedal ? 76 : 100) / w, 74 / art.h);
  return (
    <span className={`mini${off ? ' off' : ''}`} style={{ '--w': w, '--W': art.w, '--H': art.h, '--fit': fit, '--ink': art.ink, '--sweep': 0.5 } as CSSProperties} aria-hidden>
      <span className={gearClass(art, pedal)}>
        <Body art={art.led && art.led[0] > w ? { ...art, led: undefined } : art} />
        {pedal && art.foots?.map((f, i) => <span key={i} className={`foot f-${f.k}`} style={place(f.at)}><i />{f.art}</span>)}
        {art.knobs.map(([x, y, s], i) => { const cap = art.caps?.[i] ?? art.cap; return x < w && <span key={i} className={`spot k-${cap.k}`} style={{ left: u(x), top: u(y), '--k': u(s), ...capStyle(cap) } as CSSProperties}><span className="dial"><i className="cap" /><i className="shine" /></span></span>; })}
      </span>
    </span>
  );
}, (a, b) => a.off === b.off && a.look.id === b.look.id && a.look.name === b.look.name && a.look.tag === b.look.tag);

/** The front of the selected model, drawn after the real unit. `children` are its knobs; `sweep` (0–10) moves a wah treadle. */
export function Face({ look, on = true, toggle, sweep = 5, children }: { look: Look; on?: boolean; toggle?: () => void; sweep?: number; children: ReactNode }) {
  const knobs = Children.toArray(children), art = artOf(look, knobs.length), pedal = isPedal(look);
  /* on a phone the knobs of an amp are too small for a finger: they stay as part of the picture and bigger ones go below */
  const dock = useSmall() && look.tag === 'AMP';
  const foot = (f: Foot, i: number) => <button key={i} className={`foot f-${f.k}`} style={place(f.at)} onClick={toggle} {...(i ? { tabIndex: -1, 'aria-hidden': true } : { 'aria-pressed': on, 'aria-label': `${on ? 'Desligar' : 'Ligar'} ${look.name}` })}><i />{f.art}</button>;
  return (
    <div className={`face pulse${on || !pedal ? '' : ' off'}${dock ? ' docked' : ''}`} style={{ '--ink': art.ink, '--W': art.w, '--H': art.h, '--sweep': sweep / 10 } as CSSProperties}>
      <div className={gearClass(art, pedal)} inert={dock}>
        <Body art={art} />
        {pedal && art.foots?.map(foot)}
        {knobs.map((k, i) => {
          const [x, y, s, dy] = art.knobs[i], cap = art.caps?.[i] ?? art.cap;
          return <div key={i} className={`spot k-${cap.k}`} style={{ left: u(x), top: u(y), color: art.label, '--k': u(s), '--dy': u(dy ?? s / 2 + 3.2), ...capStyle(cap) } as CSSProperties}>{k}</div>;
        })}
      </div>
      {dock && <div className="dock">{knobs.map((k, i) => <div key={i} className={`spot k-${art.cap.k}`} style={capStyle(art.cap)}>{k}</div>)}</div>}
    </div>
  );
}
