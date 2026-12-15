import { useEffect, useRef, useState } from 'react';
import { RIFFS } from '../catalog';
import type { Engine, Status } from '../audio/engine';
import { download } from '../audio/wav';
import { Icon } from './Icon';
import { Meter } from './Meter';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

/** Pitch by normalized autocorrelation, 60–1000 Hz. */
function pitch(x: Float32Array, sr: number) {
  let e = 0;
  for (const v of x) e += v * v;
  if (Math.sqrt(e / x.length) < 0.004) return null;
  const max = Math.floor(sr / 60), min = Math.floor(sr / 1000), n = x.length - max, c = new Float32Array(max + 1);
  let best = 0;
  for (let lag = min; lag <= max; lag++) {
    let s = 0, a = 0, b = 0;
    for (let i = 0; i < n; i++) { s += x[i] * x[i + lag]; a += x[i] * x[i]; b += x[i + lag] * x[i + lag]; }
    c[lag] = s / Math.sqrt(a * b + 1e-12);
    best = Math.max(best, c[lag]);
  }
  if (best < 0.8) return null;
  // first peak close to the best one, to avoid octave errors
  let lag = min + 1;
  while (lag < max && !(c[lag] > best * 0.93 && c[lag] >= c[lag - 1] && c[lag] >= c[lag + 1])) lag++;
  const d = c[lag - 1] - 2 * c[lag] + c[lag + 1], f = sr / (lag + (d ? (c[lag - 1] - c[lag + 1]) / (2 * d) : 0)), m = 69 + 12 * Math.log2(f / 440), near = Math.round(m);
  return { note: NOTES[((near % 12) + 12) % 12], cents: Math.round((m - near) * 100) };
}

export function Transport({ engine, riff, setRiff, playing, setPlaying, live, setLive, status, files, addFile, rigName }: {
  engine: Engine; riff: string; setRiff: (id: string) => void; playing: boolean; setPlaying: (p: boolean) => void;
  live: boolean; setLive: (l: boolean) => void; status: Status; files: { id: string; name: string }[]; addFile: (f: File) => void; rigName: string;
}) {
  const wave = useRef<HTMLCanvasElement>(null), time = useRef<HTMLSpanElement>(null), pick = useRef<HTMLInputElement>(null);
  const [bare, setBare] = useState(false), [vol, setVol] = useState(0.7), [inGain, setInGain] = useState(0);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]), [device, setDevice] = useState(''), [err, setErr] = useState('');
  const [tune, setTune] = useState<ReturnType<typeof pitch>>(null);

  useEffect(() => engine.setVolume(vol), [engine, vol]);
  useEffect(() => engine.setLiveGain(inGain), [engine, inGain, live]);

  useEffect(() => {
    let raf = 0, peaks: Float32Array | null = null, of: AudioBuffer | null = null, w = 0;
    const paint = () => {
      raf = requestAnimationFrame(paint);
      const c = wave.current, b = engine.buffer;
      if (!c) return;
      const dpr = devicePixelRatio, W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr);
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const g = c.getContext('2d')!, n = Math.floor(W / (3 * dpr));
      g.clearRect(0, 0, W, H);
      if (!b) return;
      if (of !== b || w !== n) {
        const d = b.getChannelData(0), s = d.length / n;
        peaks = new Float32Array(n); let top = 0;
        for (let i = 0; i < n; i++) { let p = 0; for (let j = Math.floor(i * s); j < (i + 1) * s; j += 8) p = Math.max(p, Math.abs(d[j])); peaks[i] = p; top = Math.max(top, p); }
        peaks = peaks.map((p) => p / (top || 1)); of = b; w = n;
      }
      const at = engine.position / b.duration;
      peaks!.forEach((p, i) => { g.fillStyle = i / n < at ? '#8db8ff' : '#4a4f58'; const h = Math.max(dpr * 2, p * H * 0.92); g.fillRect(i * 3 * dpr, (H - h) / 2, 2 * dpr, h); });
      if (time.current) time.current.textContent = `${clock(engine.position)} / ${clock(b.duration)}`;
    };
    paint();
    return () => cancelAnimationFrame(raf);
  }, [engine, live]);

  useEffect(() => {
    if (!live) return;
    const x = new Float32Array(engine.tuner.fftSize);
    const t = setInterval(() => { engine.tuner.getFloatTimeDomainData(x); setTune(pitch(x, engine.ctx.sampleRate)); }, 120);
    return () => clearInterval(t);
  }, [engine, live]);

  const step = (d: number) => { const all = [...RIFFS.map((r) => r.id), ...files.map((f) => f.id)]; setRiff(all[(all.indexOf(riff) + d + all.length) % all.length]); };
  const plug = async (id?: string) => {
    setErr('');
    try {
      const list = await engine.openLive(id);
      setPlaying(false); setDevices(list); setLive(true);
    } catch (e) {
      setLive(false);
      setErr((e as Error).name === 'NotAllowedError' ? 'O navegador bloqueou a entrada de áudio. Libere o microfone para este site e tente de novo.' : 'Nenhuma entrada de áudio encontrada. Conecte a interface e tente de novo.');
    }
  };
  /** null: idle; a number: how far the render is (riffs) or the seconds recorded (live). */
  const [busy, setBusy] = useState<number | null>(null);
  const failed = (e: unknown) => setErr(`Não deu para gerar o arquivo: ${(e as Error)?.message || 'erro desconhecido'}.`);
  const bounce = async () => {
    setErr(''); setBusy(0);
    const what = RIFFS.find((r) => r.id === riff)?.name ?? files.find((f) => f.id === riff)?.name.replace(/\.[^.]+$/, '') ?? 'riff';
    try { download(await engine.render(setBusy), `${rigName} - ${what}`); } catch (e) { console.error(e); failed(e); }
    setBusy(null);
  };
  const record = async () => {
    setErr('');
    if (busy === null) { try { await engine.startRecording(); setBusy(0); } catch (e) { failed(e); } return; }
    setBusy(null);
    try { download(await engine.stopRecording(), `${rigName} - ao vivo`); } catch (e) { failed(e); }
  };
  useEffect(() => {
    if (!live || busy === null) return;
    const t = setTimeout(() => setBusy(busy + 1), 1000);
    return () => clearTimeout(t);
  }, [live, busy]);
  const unplug = async () => { if (busy !== null) await record(); engine.closeLive(); setLive(false); setTune(null); };

  return (
    <footer className="transport">
      {live ? (
        <div className="live-in">
          <b className="tuner" aria-live="off">{tune?.note ?? '–'}<i><u style={{ left: `${50 + (tune?.cents ?? 0)}%`, opacity: tune ? 1 : 0.2 }} className={tune && Math.abs(tune.cents) < 5 ? 'ok' : ''} /></i></b>
          <label>Entrada
            <select id="device" value={device} onChange={(e) => { setDevice(e.target.value); plug(e.target.value); }}>
              {devices.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `Entrada ${i + 1}`}</option>)}
            </select>
          </label>
          <label>Ganho <input id="in-gain" type="range" min={-12} max={24} value={inGain} onChange={(e) => setInGain(+e.target.value)} /></label>
          <p>Use fones para evitar microfonia.</p>
          <button className={busy !== null ? 'rec on' : 'rec'} onClick={record}>{busy !== null ? `Parar e baixar ${clock(busy)}` : 'Gravar'}</button>
          <button onClick={unplug}>Voltar aos riffs</button>
        </div>
      ) : (
        <>
          <button className="play" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pausar' : 'Tocar'} title="Barra de espaço">
            <svg viewBox="0 0 24 24" aria-hidden>{playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M6 3.5v17l14-8.500z" />}</svg>
          </button>
          <div className="riff">
            <button onClick={() => step(-1)} aria-label="Riff anterior"><Icon name="prev" /></button>
            <select id="riff" aria-label="Riff de teste" value={riff} onChange={(e) => setRiff(e.target.value)}>
              <optgroup label="Guitarra gravada em linha">{RIFFS.map((r) => <option key={r.id} value={r.id}>{r.style}: {r.name}</option>)}</optgroup>
              {files.length > 0 && <optgroup label="Seus arquivos">{files.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</optgroup>}
            </select>
            <button onClick={() => step(1)} aria-label="Próximo riff"><Icon name="next" /></button>
          </div>
          <canvas ref={wave} className="wave" onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); if (engine.buffer) engine.seek(((e.clientX - b.left) / b.width) * engine.buffer.duration); }} aria-hidden />
          <span className="time" ref={time}>0:00</span>
        </>
      )}
      <div className="ab" role="group" aria-label="Comparar">
        <button aria-pressed={!bare} onClick={() => { setBare(false); engine.setBypass(false); }}>Com o rig</button>
        <button aria-pressed={bare} onClick={() => { setBare(true); engine.setBypass(true); }}>Só a guitarra</button>
      </div>
      <label className="vol">Volume <input id="volume" type="range" min={0} max={1} step={0.01} value={vol} onChange={(e) => setVol(+e.target.value)} /></label>
      <Meter engine={engine} wide />
      {!live && <>
        <button onClick={() => pick.current!.click()}><Icon name="open" />Abrir áudio</button>
        <button onClick={() => plug()} disabled={busy !== null}><Icon name="jack" />Plugar guitarra</button>
        <button onClick={bounce} disabled={busy !== null || status !== 'ready'} title="Baixa este riff já com o som do rig, em WAV"><Icon name="save" />{busy !== null ? `Gerando ${Math.round(busy * 100)}%` : 'Baixar áudio'}</button>
      </>}
      <input ref={pick} type="file" accept="audio/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) addFile(f); e.target.value = ''; }} />
      <p className="note" role="status">{err || (status === 'loading' ? 'Carregando equipamento…' : '')}</p>
    </footer>
  );
}
