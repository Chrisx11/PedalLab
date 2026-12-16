import { useEffect, useRef, useState } from 'react';
import { RIFFS } from '../catalog';
import type { Engine, Status } from '../audio/engine';
import { download } from '../audio/wav';
import { noteOf, pitch } from '../audio/pitch';
import { Icon } from './Icon';
import { Meter } from './Meter';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Transport({ engine, riff, setRiff, playing, setPlaying, openInput, live, setLive, status, files, addFile, rigName }: {
  engine: Engine; riff: string; setRiff: (id: string) => void; playing: boolean; setPlaying: (p: boolean) => void;
  openInput: (id?: string) => Promise<string>; live: boolean; setLive: (l: boolean) => void; status: Status; files: { id: string; name: string }[]; addFile: (f: File) => void; rigName: string;
}) {
  const wave = useRef<HTMLCanvasElement>(null), time = useRef<HTMLSpanElement>(null), pick = useRef<HTMLInputElement>(null);
  const [bare, setBare] = useState(false), [vol, setVol] = useState(0.7), [inGain, setInGain] = useState(0);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]), [device, setDevice] = useState(''), [err, setErr] = useState('');
  const [tune, setTune] = useState<ReturnType<typeof noteOf> | null>(null);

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
    const x = new Float32Array(engine.ear.fftSize);
    const t = setInterval(() => { engine.ear.getFloatTimeDomainData(x); const f = pitch(x, engine.ctx.sampleRate); setTune(f ? noteOf(f) : null); }, 120);
    return () => clearInterval(t);
  }, [engine, live]);

  const step = (d: number) => { const all = [...RIFFS.map((r) => r.id), ...files.map((f) => f.id)]; setRiff(all[(all.indexOf(riff) + d + all.length) % all.length]); };
  // the tuner may open the input too
  useEffect(() => { if (live) void navigator.mediaDevices.enumerateDevices().then((l) => setDevices(l.filter((d) => d.kind === 'audioinput'))); }, [live]);
  const plug = async (id?: string) => {
    setErr('');
    const why = await openInput(id);
    if (why) setErr(why);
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
