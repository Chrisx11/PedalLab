import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointer } from 'react';
import { KINDS, RIFFS } from './catalog';
import { forget, keep, mineOf, parse, unpack, useMine, type Mine } from './library';
import { MINE, PEDAL_MODELS, matches, mineModels } from './looks';
import { addCab, MAX_PEDALS, PRESETS, SLOTS, ZONES, decodeRig, encodeRig, find, idOf, isSlot, itemsOf, loadSaved, mkAmp, mkCab, mkPedal, pedalsOf, relay, storeSaved, withAmp, type Amp, type CabSlot, type Item, type Pedal, type Rig, type Slot, type Zone } from './state';
import { Engine, LEVEL, type Status } from './audio/engine';
import { custom } from './audio/units';
import { Chain, lookOf, type Drag } from './ui/Chain';
import { Mini } from './ui/Face';
import { Editor, type Actions } from './ui/Editor';
import { Patches, bank, currentOf, type Patch } from './ui/Patches';
import { EqSheet, GlobalBar, TempoSheet, type Panel } from './ui/Global';
import { loadGlobals, storeGlobals, tapper, type Eq, type Tempo } from './global';
import { SceneBar, SceneSheet } from './ui/Scenes';
import { Tuner } from './ui/Tuner';
import { atFirst, goScene } from './scenes';
import { Transport } from './ui/Transport';
import { Captures, type Importing } from './ui/Captures';
import { Credits } from './ui/Credits';
import { Icon } from './ui/Icon';
import { onPulse } from './ui/pulse';

const engine = new Engine();
if (import.meta.env.DEV) (window as any).engine = engine;

/** A pedal or amp from its row in the model list: a catalog id, or `custom:` and an imported capture. */
const own = (id: string) => { const m = id.startsWith('custom:') ? mineOf(id.slice(7)) : undefined; return m && { voice: m.id, file: m.name }; };
const pedalOf = (id: string): Pedal => { const m = own(id); return m ? { ...mkPedal('custom'), ...m } : mkPedal(id); };
const ampOf = (id: string): Amp => { const m = own(id); return m ? { ...mkAmp('custom'), ...m } : mkAmp(id); };

const first = () => decodeRig(location.hash.replace(/^#r=/, '')) ?? PRESETS[0].make();

/** Rig state with undo. Changes sharing a key within a second count as one. */
function useHistory(init: () => Rig) {
  const [h, setH] = useState(() => ({ past: [] as Rig[], now: init(), next: [] as Rig[] }));
  const last = useRef({ key: '', t: 0 });
  const set = useCallback((f: (r: Rig) => Rig, key = '') => {
    const t = Date.now(), merge = !!key && key === last.current.key && t - last.current.t < 1000;
    last.current = { key, t };
    setH((s) => { const now = f(s.now); return now === s.now ? s : { past: merge ? s.past : [...s.past.slice(-60), s.now], now, next: [] }; });
  }, []);
  const undo = useCallback(() => { last.current.key = ''; setH((s) => (s.past.length ? { past: s.past.slice(0, -1), now: s.past.at(-1)!, next: [s.now, ...s.next] } : s)); }, []);
  const redo = useCallback(() => { last.current.key = ''; setH((s) => (s.next.length ? { past: [...s.past, s.now], now: s.next[0], next: s.next.slice(1) } : s)); }, []);
  /** Change the rig without leaving a step to undo. */
  const amend = useCallback((f: (r: Rig) => Rig) => setH((s) => ({ ...s, now: f(s.now) })), []);
  return { rig: h.now, set, amend, undo, redo, canUndo: h.past.length > 0, canRedo: h.next.length > 0 };
}

export default function App() {
  const { rig, set, amend, undo, redo, canUndo, canRedo } = useHistory(first);
  const [picked, setSel] = useState('ampA');
  const [status, setStatus] = useState<Status>('loading'), [problem, setProblem] = useState('');
  const [playing, setPlay] = useState(false), [live, setLive] = useState(false);
  const [saved, setSaved] = useState<Rig[]>(loadSaved), [toast, setToast] = useState('');
  const [files, setFiles] = useState<{ id: string; name: string }[]>([]), [file, setFile] = useState('');
  const [drag, setDrag] = useState<Drag | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [adding, setAdding] = useState<{ zone: Zone; index: number }>({ zone: 'pre', index: 0 });
  const [globals, setGlobals] = useState(loadGlobals), [panel, setPanel] = useState<Panel>(null), [beat, setBeat] = useState(0), taps = useRef(tapper());
  const [tuning, setTuning] = useState(false);
  const library = useRef<HTMLDialogElement>(null), credits = useRef<HTMLDialogElement>(null), captures = useRef<HTMLDialogElement>(null), irFile = useRef<HTMLInputElement>(null);
  const mine = useMine(), [search, setSearch] = useState(''), [importing, setImporting] = useState<Importing>({ busy: '', failed: [] });
  /** Where an imported capture goes: an amp, a pedal, or '' for a new pedal at `adding`. */
  const [aim, setAim] = useState('ampA');
  const slotC = useRef<CabSlot>('cabA'), lastGate = useRef(4);
  const riff = file || rig.riff;
  const sel = picked === 'gate' || find(rig, picked) ? picked : find(rig, 'ampA') ? 'ampA' : 'gate'; // undo or another layout may take the module away
  const free = (kind: 'amp' | 'cab') => SLOTS.find((s) => s.startsWith(kind) && !find(rig, s));
  const list = useMemo(() => bank(saved), [saved]), { patch, edited } = currentOf(list, rig);
  const want: Mine['kind'] = aim === 'ampA' || aim === 'ampB' ? 'amp' : 'pedal';
  const openMine = (id: string) => { setAim(id); setImporting((x) => ({ ...x, failed: [] })); library.current!.close(); captures.current!.showModal(); }, openIr = (s: CabSlot) => { slotC.current = s; irFile.current!.click(); };

  useEffect(() => { engine.onStatus = (s, d) => { setStatus(s); setProblem(s === 'error' ? d ?? '' : ''); }; }, []);
  useEffect(() => { engine.setGlobals(globals); storeGlobals(globals); }, [globals]);
  useEffect(() => { engine.sync(rig); }, [rig]);
  // a patch from a link, or saved before patches had a measured volume: measure it once it plays
  useEffect(() => {
    if (rig.trim !== undefined || status !== 'ready') return;
    let on = true;
    void engine.levelOf(atFirst(rig)).catch(() => 0).then((trim) => { if (on) amend((r) => (r.trim === undefined ? { ...r, trim } : r)); });
    return () => { on = false; };
  }, [rig.trim, rig.name, status]);
  useEffect(() => { engine.refreshLibrary(); }, [mine]);
  useEffect(() => { engine.select(riff).catch(() => say('Não foi possível abrir esse áudio.')); }, [riff]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3200); return () => clearTimeout(t); }, [toast]);
  const say = (m: string) => setToast(m);

  const setEq = useCallback((e: Partial<Eq>) => setGlobals((g) => ({ ...g, eq: { ...g.eq, ...e } })), []);
  const setTempo = useCallback((t: Partial<Tempo>) => setGlobals((g) => ({ ...g, tempo: { ...g.tempo, ...t } })), []);
  /** Every tap restarts the light; from the second on, the pedals follow. */
  const tap = useCallback((t: number) => { const bpm = taps.current(t); setBeat(t); if (bpm) setTempo({ bpm, on: true }); }, [setTempo]);

  /** Open the guitar input. Returns what went wrong, or nothing. */
  const openInput = useCallback(async (id?: string) => {
    try { await engine.openLive(id); setPlay(false); setLive(true); return ''; } catch (e) {
      setLive(false);
      return (e as Error).name === 'NotAllowedError' ? 'O navegador bloqueou a entrada de áudio. Libere o microfone para este site e tente de novo.' : 'Nenhuma entrada de áudio encontrada. Conecte a interface e tente de novo.';
    }
  }, []);
  const setPlaying = useCallback((p: boolean) => { if (p) void engine.play(); else engine.pause(); setPlay(p); }, []);

  const act = useMemo<Actions>(() => {
    const each = (r: Rig, uid: string, f: (p: Pedal) => Pedal): Rig => relay(r, (l) => ZONES.forEach((z) => { l[z] = l[z].map((x) => (!isSlot(x) && x.uid === uid ? f(x) : x)); }));
    return {
      knob: (where, id, v) => set((r) => (isSlot(where)
        ? { ...r, [where]: { ...r[where], p: { ...r[where].p, [id]: v } } }
        : each(r, where, (p) => ({ ...p, p: { ...p.p, [id]: v } }))), `${where}.${id}`),
      div: (uid, div) => set((r) => each(r, uid, (p) => ({ ...p, div }))),
      free: (uid, id, v, at) => set((r) => each(r, uid, (p) => ({ ...p, div: 'off', p: { ...p.p, ...at, [id]: v } })), `${uid}.${id}`),
      patch: (p, key) => set((r) => ({ ...r, ...p }), key),
      gate: () => set((r) => { if (r.gate >= 0.1) { lastGate.current = r.gate; return { ...r, gate: 0 }; } return { ...r, gate: lastGate.current }; }),
      swap: (uid, id) => set((r) => each(r, uid, (p) => ({ ...pedalOf(id), uid, on: p.on }))),
      voice: (uid, voice) => set((r) => each(r, uid, (p) => ({ ...p, voice }))),
      model: (slot, id) => set((r) => (slot === 'ampA' || slot === 'ampB' ? withAmp(r, slot, ampOf(id)) : { ...r, [slot]: { ...mkCab(id), p: r[slot].p } })),
      cab: (amp) => set((r) => addCab(r, amp)),
      toggle: (uid) => set((r) => each(r, uid, (p) => ({ ...p, on: !p.on }))),
      remove: (id) => set((r) => relay(r, (l) => ZONES.forEach((z) => { l[z] = l[z].filter((x) => idOf(x) !== id); }))),
      move: (id, zone, index) => set((r) => {
        const at = find(r, id);
        if (!at || (at.zone === zone && at.index === index)) return r;
        return relay(r, (l) => { l[at.zone].splice(at.index, 1); l[zone].splice(index, 0, at.item); });
      }),
      copy: (id, zone, index) => {
        const n = mkPedal('ts808');
        set((r) => { const x = find(r, id)?.item; return !x || isSlot(x) || pedalsOf(r).length >= MAX_PEDALS ? r : relay(r, (l) => { l[zone].splice(index, 0, { ...x, uid: n.uid, p: { ...x.p } }); }); });
        setSel(n.uid);
      },
    };
  }, [set]);

  const setDiv = (uid: string, div: string) => {
    act.div(uid, div);
    if (div !== 'off') setTempo({ on: true });
  };

  const useCapture = (m: Mine) => {
    const id = `custom:${m.id}`;
    if (want === 'amp') act.model(aim as 'ampA' | 'ampB', id); else if (aim && find(rig, aim)) act.swap(aim, id); else insert(pedalOf(id));
    captures.current!.close(); say(`“${m.name}” no lugar.`);
  };
  const bring = async (files: File[]) => {
    const got: Mine[] = [], failed: Importing['failed'] = [], lone = files.length === 1 && !/\.zip$/i.test(files[0].name);
    let n = 0, kept = true;
    for await (const x of unpack(files)) {
      setImporting({ busy: `Lendo ${++n}…`, failed: [...failed] });
      try {
        const p = await parse(x.name, await x.text()), kind = lone ? want : p.kind ?? want;
        const trim = await engine.measure(p.json, LEVEL[kind]).catch(() => { throw new Error('Não consegui tocar essa captura.'); });
        const m: Mine = { ...p, kind, trim, at: Date.now() };
        kept = (await keep(m)) && kept; got.push(m);
      } catch (e) { failed.push({ name: x.name.replace(/^.*\//, ''), why: (e as Error).message }); }
    }
    if (!n) failed.push({ name: files[0].name, why: 'Não há capturas nesse arquivo.' });
    setImporting({ busy: '', failed });
    if (got.length === 1 && !failed.length) useCapture(got[0]);
    else if (got.length) say(`${got.length} capturas importadas.`);
    if (got.length && !kept) say('O navegador não deixou salvar: as capturas somem ao fechar a página.');
  };
  const retype = (m: Mine, kind: Mine['kind']) => { if (kind !== m.kind) void keep({ ...m, kind, trim: m.trim + LEVEL[kind] - LEVEL[m.kind] }); };
  const loadIr = async (f: File) => {
    const slot = slotC.current;
    try { custom.ir[slot] = await engine.ctx.decodeAudioData(await f.arrayBuffer()); } catch { return say('Não consegui ler esse arquivo de áudio.'); }
    set((r) => ({ ...r, [slot]: { ...r[slot], id: 'custom', ir: 'f' } }));
    engine.refreshCustom(); say(`${f.name} carregado no gabinete.`);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (document.querySelector('dialog[open]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); return redo(); }
      if (t.closest('input:not([type=range]),select')) return;
      if (e.key.toLowerCase() === 't' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) return tap(e.timeStamp);
      if (/^[1-4]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) return set((r) => goScene(r, +e.key - 1));
      if (t.closest('input,button,a')) return;
      if (e.code === 'Space' && !live) { e.preventDefault(); setPlaying(!playing); }
      if (e.key === 'Delete' && /^p/.test(sel)) act.remove(sel);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [undo, redo, playing, live, sel, act, set, setPlaying, tap]);

  /** Tap selects, drag reorders. */
  const grab = (e: RPointer<HTMLElement>, uid: string) => {
    if (e.button) return;
    const el = e.currentTarget, x0 = e.clientX, y0 = e.clientY, id = e.pointerId;
    const touch = e.pointerType === 'touch', t0 = Date.now();
    let spot: typeof drag = null;
    const move = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      if (!spot) {
        if (Math.hypot(m.clientX - x0, m.clientY - y0) < 8) return;
        if (touch && Date.now() - t0 < 220) return done(); // a quick swipe scrolls the chain
      }
      m.preventDefault();
      const strip = document.elementsFromPoint(m.clientX, m.clientY).map((n) => n.closest<HTMLElement>('[data-zone]')).find(Boolean);
      const zone = (strip?.dataset.zone as Zone) ?? spot?.zone ?? (el.closest<HTMLElement>('[data-zone]')!.dataset.zone as Zone);
      const others = [...document.querySelectorAll<HTMLElement>(`[data-zone="${zone}"] [data-uid]`)].filter((n) => n.dataset.uid !== uid);
      const index = others.filter((n) => { const b = n.getBoundingClientRect(); return b.left + b.width / 2 < m.clientX; }).length;
      spot = { uid, x: m.clientX, y: m.clientY, zone, index };
      setDrag(spot);
    };
    const done = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', done); setDrag(null); };
    const up = () => {
      if (spot) act.move(uid, spot.zone, spot.index);
      setSel(uid);
      done();
    };
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', done);
  };

  const load = (p: Patch) => { set(() => p.make()); setFile(''); setDrawer(false); };
  const step = (d: number) => load(list[((patch ? list.indexOf(patch) : -1) + d + list.length) % list.length]);
  const save = (raw: string) => {
    const name = raw.trim().slice(0, 40), l = [...saved];
    const at = l.findIndex((s) => s.name === name), r = { ...rig, name };
    if (at < 0) l.push(r); else l[at] = r;
    set((x) => ({ ...x, name }));
    setSaved(l);
    const ok = storeSaved(l);
    say(ok ? `“${name}” salvo neste navegador.` : 'O navegador não permitiu salvar.');
    // the volume is measured again in the background, now with what was changed
    void engine.levelOf(atFirst(r)).then((trim) => {
      setSaved((all) => { const n = all.map((s) => (s === r ? { ...s, trim } : s)); if (ok) storeSaved(n); return n; });
      amend((x) => (x.name === name ? { ...x, trim } : x));
    }).catch(() => {});
  };
  const erase = (name: string) => { const l = saved.filter((x) => x.name !== name); setSaved(l); storeSaved(l); };
  const share = async () => {
    const url = `${location.href.split('#')[0]}#r=${encodeRig(rig)}`;
    history.replaceState(null, '', url);
    try { await navigator.clipboard.writeText(url); say([rig.ampA, rig.ampB, ...pedalsOf(rig)].some((x) => x.id === 'custom') ? 'Link copiado. Suas capturas não vão junto: quem abrir precisa ter os arquivos.' : 'Link do patch copiado.'); } catch { say('O link está na barra de endereço.'); }
  };
  // lamps, LEDs and cables follow the guitar; nothing is written while the level stands still
  useEffect(() => {
    let was = -1;
    return onPulse(engine, (p) => {
      const n = Math.round(p.in * 24) / 24;
      document.querySelectorAll<HTMLElement>('.pulse').forEach((e) => { if (n !== was || !e.style.getPropertyValue('--lvl')) e.style.setProperty('--lvl', String(n)); });
      was = n;
    });
  }, []);
  const insert = (x: Item) => { set((r) => relay(r, (l) => { l[adding.zone].splice(adding.index, 0, x); })); setSel(idOf(x)); library.current!.close(); };
  const shelf = [...PEDAL_MODELS, ...mineModels(mine, 'pedal')].filter((m) => matches(m, search));
  const ghost = drag && itemsOf(rig).find((x) => idOf(x) === drag.uid);

  return (
    <div className="app">
      <header className="top">
        <div className="brand"><h1><svg viewBox="0 0 48 32" aria-hidden><path d="M1 16h10M37 16h2q2 0 3-5t3 0 2 5" /><circle cx="24" cy="16" r="12.500" /><path className="hand" d="M24 16l6-7.500" /></svg>Pedal Lab</h1>
          <GlobalBar eq={globals.eq} tempo={globals.tempo} beat={beat} tap={tap} panel={panel} open={setPanel} /></div>
        <div className="display">
          <button onClick={() => step(-1)} aria-label="Patch anterior"><Icon name="prev" /></button>
          <button className="lcd" onClick={() => setDrawer(true)} aria-label={`Patch ${patch?.no ?? ''} ${rig.name}${edited ? ', alterado' : ''}. Abrir lista`}><b>{patch?.no ?? '--'}</b><span key={rig.name}>{edited && '* '}{rig.name}</span></button>
          <button onClick={() => step(1)} aria-label="Próximo patch"><Icon name="next" /></button>
        </div>
        <div className="tools">
          <button onClick={() => setTuning(true)}><Icon name="tuner" />Afinador</button>
          <button onClick={undo} disabled={!canUndo} aria-label="Desfazer" title="Desfazer (Ctrl+Z)"><Icon name="undo" /></button>
          <button onClick={redo} disabled={!canRedo} aria-label="Refazer" title="Refazer (Ctrl+Y)"><Icon name="redo" /></button>
          <button onClick={share}><Icon name="link" />Copiar link</button>
        </div>
      </header>

      {panel === 'eq' && <EqSheet engine={engine} eq={globals.eq} set={setEq} close={() => setPanel(null)} />}
      {panel === 'tempo' && <TempoSheet tempo={globals.tempo} set={setTempo} tap={tap} beat={beat} rig={rig} setDiv={setDiv} close={() => setPanel(null)} />}
      {panel === 'scenes' && (rig.scenes?.length ?? 0) > 1 && <SceneSheet rig={rig} change={set} close={() => setPanel(null)} />}
      {tuning && <Tuner engine={engine} live={live} plug={openInput} unplug={() => { engine.closeLive(); setLive(false); }} close={() => setTuning(false)} />}
      <main>
        <Editor tempo={globals.tempo} setDiv={setDiv} engine={engine} rig={rig} sel={sel} act={act} openMine={openMine} openIr={openIr} go={setSel} />
        <Chain rig={rig} sel={sel} setSel={setSel} act={act} live={live} playing={playing} engine={engine} drag={drag} grab={grab} openMine={openMine} openIr={openIr}
          add={(zone, index) => { setAdding({ zone, index }); setSearch(''); library.current!.showModal(); }}>
          <SceneBar rig={rig} change={set} open={panel === 'scenes'} setOpen={(o) => setPanel(o ? 'scenes' : null)} />
        </Chain>
        <Patches level={globals.level} setLevel={(level) => setGlobals((g) => ({ ...g, level }))} list={list} rig={rig} open={drawer} close={() => setDrawer(false)} load={load} save={save} erase={erase} credits={() => credits.current!.showModal()} />
      </main>
      <input ref={irFile} type="file" accept=".wav,audio/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) loadIr(f); e.target.value = ''; }} />

      <Transport engine={engine} rigName={rig.name} riff={riff} files={files} status={status} playing={playing} setPlaying={setPlaying} openInput={openInput} live={live} setLive={setLive}
        setRiff={(id) => { if (RIFFS.some((r) => r.id === id)) { setFile(''); act.patch({ riff: id }, 'riff'); } else setFile(id); engine.rewind(); }}
        addFile={async (f) => {
          const id = `file:${Date.now()}`;
          try { await engine.addFile(id, f); } catch { return say('Não consegui ler esse arquivo de áudio.'); }
          setFiles((l) => [...l, { id, name: f.name }]); engine.rewind(); setFile(id);
        }} />

      {ghost && drag && <div className="ghost" style={{ left: drag.x, top: drag.y }}><Mini look={lookOf(ghost, rig, mine)} /></div>}
      {(toast || problem) && <p className="toast" role="status">{problem ? `O som não carregou: ${problem}. Recarregue a página.` : toast}</p>}

      <dialog ref={library} className="library" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <form method="dialog"><h2>Adicionar módulo</h2><button>Fechar</button></form>
        <input id="library-search" type="search" placeholder="Buscar pedal" aria-label="Buscar pedal" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
        {!search && (free('amp') || free('cab')) && <section><h3>Amp e gabinete</h3><div className="shelf">
          {(['amp', 'cab'] as const).map((k) => { const s: Slot | undefined = free(k); return s && <button key={k} onClick={() => insert(s)}><Mini look={lookOf(s, rig, mine)} /><b>{lookOf(s, rig, mine).name}</b><small>{k === 'amp' ? 'Amplificador' : 'Gabinete'}</small></button>; })}
        </div></section>}
        {pedalsOf(rig).length >= MAX_PEDALS && <p>A cadeia já tem {MAX_PEDALS} pedais. Remova um para adicionar outro.</p>}
        {[...KINDS, MINE].map((k) => {
          const l = shelf.filter((p) => p.group === k), full = pedalsOf(rig).length >= MAX_PEDALS;
          return (l.length > 0 || (k === MINE && !search)) && <section key={k}><h3>{k}</h3><div className="shelf">
            {l.map((p) => <button key={p.id} disabled={full} onClick={() => insert(pedalOf(p.id))}><Mini look={p.look} /><b>{p.look.name}</b><small>{p.look.what}</small></button>)}
            {k === MINE && !search && <button disabled={full} onClick={() => openMine('')}><Icon name="plus" /><b>Importar captura…</b><small>.nam, .json ou .zip</small></button>}
          </div></section>;
        })}
        {!!search && !shelf.length && <p>Nenhum pedal com esse nome.</p>}
      </dialog>

      <dialog ref={captures} className="captures" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <Captures want={want} state={importing} bring={bring} use={useCapture} retype={retype} erase={(m) => void forget(m.id)} />
      </dialog>
      <dialog ref={credits} className="credits" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}><Credits /></dialog>
    </div>
  );
}
