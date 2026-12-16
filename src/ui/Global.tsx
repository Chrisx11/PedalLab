import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent as RPointer, type ReactNode } from 'react';
import type { Engine } from '../audio/engine';
import { BPM, DIVS, EQ_RANGE, FLAT, FREE, HP_OFF, LP_OFF, clocked, divOf, eqActive, eqFilters, synced, timeText, type Eq, type Tempo } from '../global';
import { pedalLook } from '../looks';
import { pedalsOf, type Rig } from '../state';
import { Icon } from './Icon';

export type Panel = 'eq' | 'tempo' | 'scenes' | null;
type Tap = (t: number) => void;

/** A tap counts when the finger lands, not when it leaves; the click is only for the keyboard. */
const tapProps = (tap: Tap) => ({
  onPointerDown: (e: RPointer<HTMLElement>) => { if (!e.button) tap(e.timeStamp); },
  onClick: (e: MouseEvent) => { if (e.detail === 0) tap(e.timeStamp); },
});
/** Blinks on the beat, counted from the last tap. */
const Light = ({ tempo, beat }: { tempo: Tempo; beat: number }) => <i key={`${beat}.${tempo.bpm}`} className={tempo.on ? 'blink on' : 'blink'} style={{ animationDuration: `${60 / tempo.bpm}s` }} aria-hidden />;

/** The buttons of the top bar: tap, the tempo and the output equalizer. */
export function GlobalBar({ eq, tempo, beat, tap, panel, open }: { eq: Eq; tempo: Tempo; beat: number; tap: Tap; panel: Panel; open: (p: Panel) => void }) {
  return (
    <div className="global" role="group" aria-label="Ajustes globais">
      <div className="tempo">
        <button className="tap" aria-label="Tap tempo: toque no ritmo da música" title="Toque no ritmo da música (tecla T)" {...tapProps(tap)}><Light tempo={tempo} beat={beat} />Tap</button>
        <button className="bpm" aria-expanded={panel === 'tempo'} aria-label={`Tempo global: ${tempo.bpm} BPM. Abrir ajustes`} onClick={() => open(panel === 'tempo' ? null : 'tempo')}><b>{tempo.bpm}</b> BPM</button>
      </div>
      <button className={eqActive(eq) ? 'eqb on' : 'eqb'} aria-expanded={panel === 'eq'} onClick={() => open(panel === 'eq' ? null : 'eq')}><Icon name="eq" />EQ global</button>
    </div>
  );
}

/** Opens under the top bar and leaves the rest of the screen working, so the change is heard while it is made. */
export function Sheet({ title, close, tools, className, children }: { title: string; close: () => void; tools: ReactNode; className: string; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null, el = box.current!;
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { from?.focus({ preventScroll: true }); close(); } };
    el.focus({ preventScroll: true });
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, []);
  return <section ref={box} className={`sheet ${className}`} role="dialog" aria-label={title} tabIndex={-1}><header><h2>{title}</h2>{tools}<button onClick={close}>Fechar</button></header>{children}</section>;
}
const Switch = ({ on, set, children }: { on: boolean; set: (on: boolean) => void; children: ReactNode }) => <button className="switch" role="switch" aria-checked={on} onClick={() => set(!on)}><i aria-hidden />{children}</button>;

export function TempoSheet({ tempo, set, tap, beat, rig, setDiv, close }: { tempo: Tempo; set: (t: Partial<Tempo>) => void; tap: Tap; beat: number; rig: Rig; setDiv: (uid: string, div: string) => void; close: () => void }) {
  const [text, setText] = useState(String(tempo.bpm)), list = pedalsOf(rig).filter((p) => clocked(p.id));
  useEffect(() => setText(String(tempo.bpm)), [tempo.bpm]);
  const go = (v: number) => set({ bpm: Math.round(Math.min(BPM[1], Math.max(BPM[0], v))), on: true });
  const enter = () => { const v = parseFloat(text.replace(',', '.')); if (v > 0 && v !== tempo.bpm) go(v); setText(String(v > 0 ? Math.round(Math.min(BPM[1], Math.max(BPM[0], v))) : tempo.bpm)); };
  return (
    <Sheet title="Tempo global" close={close} className="tempo-sheet" tools={<Switch on={tempo.on} set={(on) => set({ on })}>Pedais seguem</Switch>}>
      <div className="pace">
        <button className="pad" {...tapProps(tap)}><Light tempo={tempo} beat={beat} /><b>Tap</b><small>Toque no ritmo ou use a tecla T</small></button>
        <div className="num">
          <button onClick={() => go(tempo.bpm - 1)} aria-label="Menos 1 BPM">−</button>
          <label><input id="bpm" inputMode="numeric" value={text} onChange={(e) => setText(e.target.value)} onBlur={enter} onKeyDown={(e) => e.key === 'Enter' && enter()} aria-label="Batidas por minuto" />BPM</label>
          <button onClick={() => go(tempo.bpm + 1)} aria-label="Mais 1 BPM">+</button>
        </div>
      </div>
      {list.length > 0 ? <ul>{list.map((p) => {
        const s = synced(p, tempo), look = pedalLook(p.id);
        return <li key={p.uid} className={p.on ? '' : 'idle'}><span>{look.name}<small>{p.on ? look.what : `${look.what}, desligado`}</small></span><DivSelect id={`div-${p.uid}`} name={look.name} value={divOf(p)} delay={clocked(p.id)!.kind === 'ms'} set={(d) => setDiv(p.uid, d)} /><output>{s ? timeText(s) : 'no knob'}</output></li>;
      })}</ul> : <p>Nenhum pedal deste patch usa tempo. Adicione um delay, chorus, phaser ou trêmolo para ele seguir o ritmo.</p>}
    </Sheet>
  );
}
export function DivSelect({ id, name, value, delay, set }: { id: string; name: string; value: string; delay: boolean; set: (d: string) => void }) {
  return <select id={id} aria-label={`Figura que ${name} segue`} value={value} onChange={(e) => set(e.target.value)}><option value={FREE}>Livre (knob)</option>{DIVS.filter((d) => !delay || d.beats < 4).map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>;
}

// ——— equalizer ———
const N = 240, F0 = 20, F1 = 20000, DB = 18;
const freqs = Float32Array.from({ length: N }, (_, i) => F0 * Math.pow(F1 / F0, i / (N - 1)));
const xOf = (f: number) => Math.log(f / F0) / Math.log(F1 / F0), fOf = (x: number) => F0 * Math.pow(F1 / F0, x), yOf = (d: number) => 0.5 - d / (2 * DB);
const GRID = [50, 100, 200, 500, 1000, 2000, 5000, 10000];
const lab = new OfflineAudioContext(1, 1, 48000);
/** The whole response, output level included, as points of a 100 × 100 drawing. */
const curve = (e: Eq) => {
  const sum = new Float32Array(N).fill(e.on ? e.out : 0), mag = new Float32Array(N), ph = new Float32Array(N);
  for (const f of eqFilters(e)) { new BiquadFilterNode(lab, f).getFrequencyResponse(freqs, mag, ph); mag.forEach((m, i) => { sum[i] += 20 * Math.log10(m + 1e-6); }); }
  return [...sum].map((d, i) => `${((i / (N - 1)) * 100).toFixed(2)} ${(yOf(Math.max(-DB - 4, Math.min(DB + 4, d))) * 100).toFixed(2)}`).join('L');
};
const dB = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1).replace('.', ',')} dB`;
const hz = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(v < 10000 ? 1 : 0).replace('.', ',')} kHz` : `${Math.round(v)} Hz`);
type Key = keyof typeof EQ_RANGE;
const clamp = (k: Key, v: number) => Math.min(EQ_RANGE[k][1], Math.max(EQ_RANGE[k][0], v));
/** Two or three figures are enough for a frequency. */
const neat = (f: number) => { const s = f < 100 ? 1 : f < 1000 ? 5 : f < 10000 ? 50 : 500; return Math.round(f / s) * s; };

type Band = { id: string; mark: string; name: string; f: 'lowF' | 'midF' | 'highF' | 'hp' | 'lp'; g?: 'low' | 'mid' | 'high' };
const BANDS: Band[] = [
  { id: 'hp', mark: '', name: 'Corta-grave', f: 'hp' }, { id: 'lp', mark: '', name: 'Corta-agudo', f: 'lp' },
  { id: 'low', mark: 'G', name: 'Graves', f: 'lowF', g: 'low' }, { id: 'mid', mark: 'M', name: 'Médios', f: 'midF', g: 'mid' }, { id: 'high', mark: 'A', name: 'Agudos', f: 'highF', g: 'high' },
];

export function EqSheet({ engine, eq, set, close }: { engine: Engine; eq: Eq; set: (e: Partial<Eq>) => void; close: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), graph = useRef<HTMLDivElement>(null), held = useRef('');
  // the spectrum that leaves the equalizer, behind the curve
  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d')!, a = engine.after, spec = new Float32Array(a.frequencyBinCount), soft = new Float32Array(N), bin = engine.ctx.sampleRate / a.fftSize;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const W = Math.round(c.clientWidth * devicePixelRatio), H = Math.round(c.clientHeight * devicePixelRatio);
      if (!W || !H) return;
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      a.getFloatFrequencyData(spec);
      g.clearRect(0, 0, W, H); g.beginPath(); g.moveTo(0, H);
      freqs.forEach((f, i) => {
        const lo = Math.max(1, Math.floor(f / 1.02 / bin)), hi = Math.min(spec.length - 1, Math.max(lo, Math.ceil((f * 1.02) / bin)));
        let m = -120; for (let k = lo; k <= hi; k++) m = Math.max(m, spec[k]);
        soft[i] += (Math.max(0, Math.min(1, (m + 3 * Math.log2(f / 200) + 92) / 80)) - soft[i]) * 0.35;
        g.lineTo((i / (N - 1)) * W, H - soft[i] * H * 0.94);
      });
      g.lineTo(W, H); g.closePath(); g.fillStyle = '#8db8ff30'; g.fill();
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  const drag = (b: Band, e: RPointer) => {
    if (held.current !== b.id) return;
    const r = graph.current!.getBoundingClientRect(), f = clamp(b.f, neat(fOf((e.clientX - r.left) / r.width)));
    if (!b.g) return set({ on: true, [b.f]: f });
    const d = clamp(b.g, Math.round((0.5 - (e.clientY - r.top) / r.height) * 4 * DB) / 2);
    set({ on: true, [b.f]: f, [b.g]: Math.abs(d) < 0.75 ? 0 : d });
  };
  const keys = (b: Band, e: KeyboardEvent) => {
    const x = ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[e.key], y = ({ ArrowUp: 0.5, ArrowDown: -0.5 } as Record<string, number>)[e.key];
    if (x) { e.preventDefault(); set({ on: true, [b.f]: clamp(b.f, neat(eq[b.f] * Math.pow(1.06, x))) }); }
    if (y && b.g) { e.preventDefault(); set({ on: true, [b.g]: clamp(b.g, eq[b.g] + y) }); }
  };
  const reset = (b: Band) => set({ [b.f]: FLAT[b.f], ...(b.g && { [b.g]: 0 }) });
  const line = curve(eq), off = (b: Band) => (b.f === 'hp' ? eq.hp <= HP_OFF : b.f === 'lp' ? eq.lp >= LP_OFF : false);
  const drop = () => { held.current = ''; };

  return (
    <Sheet title="EQ global" close={close} className="eq-sheet" tools={<><Switch on={eq.on} set={(on) => set({ on })}>{eq.on ? 'Ligado' : 'Desligado'}</Switch><button onClick={() => set(FLAT)} disabled={!eqActive({ ...eq, on: true })}>Zerar</button></>}>
      <p>Vale para todos os patches e entra no áudio baixado. Arraste os pontos ou use os controles.</p>
      <div className={eq.on ? 'graph' : 'graph off'} ref={graph}>
        <canvas ref={canvas} aria-hidden />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {[-12, -6, 6, 12].map((d) => <path key={d} className="rule" d={`M0 ${yOf(d) * 100}H100`} />)}<path className="rule zero" d="M0 50H100" />
          {GRID.map((f) => <path key={f} className="rule" d={`M${xOf(f) * 100} 0V100`} />)}
          <path className="fill" d={`M0 50L${line}L100 50Z`} /><path className="line" d={`M${line}`} />
        </svg>
        {[12, 6, -6, -12].map((d) => <small key={d} className="ydb" style={{ top: `${yOf(d) * 100}%` }}>{d > 0 ? `+${d}` : `−${-d}`}</small>)}
        {GRID.map((f) => <small key={f} className="xhz" style={{ left: `${xOf(f) * 100}%` }}>{f < 1000 ? f : `${f / 1000}k`}</small>)}
        {BANDS.map((b) => <button key={b.id} className={`dot${b.g ? '' : ` cut ${b.id}`}${off(b) ? ' idle' : ''}`} style={{ left: `${xOf(eq[b.f]) * 100}%`, top: b.g && `${yOf(eq[b.g]) * 100}%` }}
          aria-label={`${b.name}: ${b.g ? `${dB(eq[b.g])} em ${hz(eq[b.f])}` : off(b) ? 'sem corte' : hz(eq[b.f])}. Use as setas para ajustar`} title={`${b.name}. Dois cliques voltam ao padrão.`}
          onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); held.current = b.id; }} onPointerMove={(e) => drag(b, e)} onPointerUp={drop} onPointerCancel={drop}
          onDoubleClick={() => reset(b)} onKeyDown={(e) => keys(b, e)}><i>{b.mark}</i></button>)}
      </div>
      <div className="bands">
        {BANDS.filter((b) => b.g).map((b) => <fieldset key={b.id}><legend>{b.name}</legend>
          <Slide id={`eq-${b.g}`} label="Ganho" k={b.g!} eq={eq} set={set} text={dB} />
          <Slide id={`eq-${b.f}`} label="Frequência" k={b.f} eq={eq} set={set} text={hz} log />
          {b.id === 'mid' && <Slide id="eq-q" label="Largura" k="midQ" eq={eq} set={set} text={(q) => (q < 0.6 ? 'larga' : q < 1.6 ? 'média' : 'estreita')} log />}
        </fieldset>)}
        <fieldset><legend>Cortes e saída</legend>
          <Slide id="eq-hp" label="Corta-grave" k="hp" eq={eq} set={set} text={(v) => (v <= HP_OFF ? 'sem corte' : hz(v))} log />
          <Slide id="eq-lp" label="Corta-agudo" k="lp" eq={eq} set={set} text={(v) => (v >= LP_OFF ? 'sem corte' : hz(v))} log />
          <Slide id="eq-out" label="Saída" k="out" eq={eq} set={set} text={dB} />
        </fieldset>
      </div>
    </Sheet>
  );
}

/** A labelled slider. `log`: for frequencies and width, equal steps sound equally far apart. */
function Slide({ id, label, k, eq, set, text, log }: { id: string; label: string; k: Key; eq: Eq; set: (e: Partial<Eq>) => void; text: (v: number) => string; log?: boolean }) {
  const [a, b] = EQ_RANGE[k], v = eq[k], at = log ? (Math.log(v / a) / Math.log(b / a)) * 200 : v;
  const read = (x: number) => { if (!log) return x; const y = a * Math.pow(b / a, x / 200); return x >= 200 ? b : x <= 0 ? a : clamp(k, k === 'midQ' ? +y.toFixed(2) : neat(y)); };
  return <label htmlFor={id}><span>{label}</span><input id={id} type="range" min={log ? 0 : a} max={log ? 200 : b} step={log ? 'any' : 0.5} value={at} aria-valuetext={text(v)} onChange={(e) => set({ on: true, [k]: read(+e.target.value) })} onDoubleClick={() => set({ [k]: FLAT[k] })} /><output>{text(v)}</output></label>;
}
