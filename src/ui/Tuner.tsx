import { useEffect, useRef, useState } from 'react';
import type { Engine } from '../audio/engine';
import { noteName, noteOf, pitch } from '../audio/pitch';

/** Open strings, lowest first, as MIDI notes. */
const TUNINGS: { id: string; name: string; strings: number[] }[] = [
  { id: 'std', name: 'Padrão (E A D G B E)', strings: [40, 45, 50, 55, 59, 64] },
  { id: 'half', name: 'Meio tom abaixo', strings: [39, 44, 49, 54, 58, 63] },
  { id: 'whole', name: 'Um tom abaixo', strings: [38, 43, 48, 53, 57, 62] },
  { id: 'dropd', name: 'Drop D', strings: [38, 45, 50, 55, 59, 64] },
  { id: 'dropc', name: 'Drop C', strings: [36, 43, 48, 53, 57, 62] },
  { id: 'dropb', name: 'Drop B', strings: [35, 42, 47, 52, 56, 61] },
  { id: 'openg', name: 'Sol aberto', strings: [38, 43, 50, 55, 59, 62] },
  { id: 'dadgad', name: 'DADGAD', strings: [38, 45, 50, 55, 57, 62] },
  { id: 'seven', name: '7 cordas', strings: [35, 40, 45, 50, 55, 59, 64] },
  { id: 'bass', name: 'Baixo de 4 cordas', strings: [28, 33, 38, 43] },
];
const KEY = 'pedal-lab:tuner', OK = 3;
interface Prefs { tuning: string; a4: number; mute: boolean }
const prefs = (): Prefs => {
  try { const p = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { tuning: TUNINGS.some((t) => t.id === p.tuning) ? p.tuning : 'std', a4: p.a4 >= 430 && p.a4 <= 450 ? Math.round(p.a4) : 440, mute: p.mute !== false }; } catch { return { tuning: 'std', a4: 440, mute: true }; }
};

/** The whole screen as a tuner, to be read from a distance. `plug` opens the guitar input; what it opened is closed on the way out. */
export function Tuner({ engine, live, plug, unplug, close }: { engine: Engine; live: boolean; plug: () => Promise<string>; unplug: () => void; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null), mine = useRef(false), [p, setP] = useState(prefs), [err, setErr] = useState(''), [f, setF] = useState<number | null>(null);
  const open = async () => { setErr(''); const why = await plug(); if (why) setErr(why); else mine.current = true; };
  useEffect(() => {
    const d = box.current!;
    if (!d.open) d.showModal();
    if (!live) void open();
    return () => { engine.setMute(false); if (mine.current) unplug(); };
  }, []);
  useEffect(() => { engine.setMute(p.mute); try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private window */ } }, [engine, p]);
  useEffect(() => {
    const x = new Float32Array(engine.ear.fftSize), last: number[] = [];
    let quiet = 0;
    const t = setInterval(() => {
      engine.ear.getFloatTimeDomainData(x);
      const now = pitch(x, engine.ctx.sampleRate);
      // the note stays on screen for a moment while the string dies
      if (!now) { if (++quiet > 12) { last.length = 0; setF(null); } return; }
      quiet = 0;
      if (last.length && Math.abs(Math.log2(now / last[last.length - 1])) > 0.04) last.length = 0;
      last.push(now); if (last.length > 5) last.shift();
      setF([...last].sort((a, b) => a - b)[last.length >> 1]);
    }, 70);
    return () => clearInterval(t);
  }, [engine]);

  const strings = TUNINGS.find((t) => t.id === p.tuning)!.strings, n = f ? noteOf(f, p.a4) : null, cents = n ? Math.round(n.cents) : 0, ok = !!n && Math.abs(n.cents) <= OK;
  const exact = n ? n.midi + n.cents / 100 : 0, near = n ? strings.reduce((a, s, i) => (Math.abs(s - exact) < Math.abs(strings[a] - exact) ? i : a), 0) : -1, off = n ? strings[near] - n.midi : 0;
  const hint = !live ? 'Plugue a guitarra para afinar' : !n ? 'Toque uma corda solta' : off && Math.abs(off) <= 3 ? `${off > 0 ? 'Aperte' : 'Solte'}: a corda é ${noteName(strings[near])}` : ok ? 'Afinado' : cents < 0 ? 'Aperte um pouco' : 'Solte um pouco';
  return (
    <dialog ref={box} className={`tuner-full${ok && !off ? ' ok' : ''}`} aria-label="Afinador" onClose={close}>
      <form method="dialog"><h2>Afinador</h2><button>Fechar</button></form>
      <div className="reading">
        <p className="big-note">{n ? <>{n.note[0]}<sup>{n.note[1]}</sup><sub>{n.octave}</sub></> : '–'}</p>
        <div className="gauge" aria-hidden>
          {Array.from({ length: 21 }, (_, i) => <i key={i} className={i === 10 ? 'mid' : i % 5 === 0 ? 'big' : ''} />)}
          <b style={{ left: `${50 + Math.max(-50, Math.min(50, n?.cents ?? 0))}%`, opacity: n ? 1 : 0 }} />
        </div>
        <p className="cents">{n ? `${cents > 0 ? '+' : cents < 0 ? '−' : ''}${Math.abs(cents)} cents` : ' '}<small>{f ? `${f.toFixed(1).replace('.', ',')} Hz` : ''}</small></p>
        <p className="hint" role="status">{err || hint}</p>
        {!live && <button onClick={() => void open()}>Plugar guitarra</button>}
      </div>
      <ol className="strings" aria-label="Cordas">{strings.map((s, i) => <li key={i} className={i === near ? 'on' : ''}><b>{noteName(s)}</b><small>{strings.length - i}ª</small></li>)}</ol>
      <div className="tuner-set">
        <label>Afinação <select id="tuning" value={p.tuning} onChange={(e) => setP({ ...p, tuning: e.target.value })}>{TUNINGS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <div className="a4" role="group" aria-label="Frequência do Lá de referência"><button onClick={() => setP({ ...p, a4: Math.max(430, p.a4 - 1) })} aria-label="Menos 1 Hz">−</button><span>Lá = {p.a4} Hz</span><button onClick={() => setP({ ...p, a4: Math.min(450, p.a4 + 1) })} aria-label="Mais 1 Hz">+</button></div>
        <button className="switch" role="switch" aria-checked={p.mute} onClick={() => setP({ ...p, mute: !p.mute })}><i aria-hidden />Silenciar o som</button>
      </div>
    </dialog>
  );
}
