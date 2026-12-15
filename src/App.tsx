import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointer } from 'react';
import { KINDS, RIFFS } from './catalog';
import { PEDAL_MODELS, ampLook, cabLook, pedalLook } from './looks';
import { MAX_PEDALS, PRESETS, SLOTS, ZONES, decodeRig, encodeRig, find, idOf, isSlot, itemsOf, loadSaved, mkAmp, mkCab, mkPedal, pedalsOf, relay, storeSaved, type AmpSlot, type CabSlot, type Item, type Pedal, type Rig, type Slot, type Zone } from './state';
import { Engine, type Status } from './audio/engine';
import { custom } from './audio/units';
import { Chain, Tile, type Drag } from './ui/Chain';
import { Editor, type Actions } from './ui/Editor';
import { Patches, bank, currentOf, type Patch } from './ui/Patches';
import { Transport } from './ui/Transport';
import { Credits } from './ui/Credits';
import { Icon } from './ui/Icon';
import { onPulse } from './ui/pulse';

const engine = new Engine();
if (import.meta.env.DEV) (window as any).engine = engine;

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
  return { rig: h.now, set, undo, redo, canUndo: h.past.length > 0, canRedo: h.next.length > 0 };
}

export default function App() {
  const { rig, set, undo, redo, canUndo, canRedo } = useHistory(first);
  const [picked, setSel] = useState('ampA');
  const [status, setStatus] = useState<Status>('loading'), [problem, setProblem] = useState('');
  const [playing, setPlay] = useState(false), [live, setLive] = useState(false);
  const [saved, setSaved] = useState<Rig[]>(loadSaved), [toast, setToast] = useState('');
  const [files, setFiles] = useState<{ id: string; name: string }[]>([]), [file, setFile] = useState('');
  const [drag, setDrag] = useState<Drag | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [adding, setAdding] = useState<{ zone: Zone; index: number }>({ zone: 'pre', index: 0 });
  const library = useRef<HTMLDialogElement>(null), credits = useRef<HTMLDialogElement>(null), namFile = useRef<HTMLInputElement>(null), irFile = useRef<HTMLInputElement>(null);
  const slotA = useRef<AmpSlot>('ampA'), slotC = useRef<CabSlot>('cabA'), lastGate = useRef(4);
  const riff = file || rig.riff;
  const sel = picked === 'gate' || find(rig, picked) ? picked : find(rig, 'ampA') ? 'ampA' : 'gate'; // undo or another layout may take the module away
  const free = (kind: 'amp' | 'cab') => SLOTS.find((s) => s.startsWith(kind) && !find(rig, s));
  const list = useMemo(() => bank(saved), [saved]), { patch, edited } = currentOf(list, rig);
  const openNam = (s: AmpSlot) => { slotA.current = s; namFile.current!.click(); }, openIr = (s: CabSlot) => { slotC.current = s; irFile.current!.click(); };

  useEffect(() => { engine.onStatus = (s, d) => { setStatus(s); setProblem(s === 'error' ? d ?? '' : ''); }; }, []);
  useEffect(() => { engine.sync(rig); }, [rig]);
  useEffect(() => { engine.select(riff).catch(() => say('Não foi possível abrir esse áudio.')); }, [riff]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3200); return () => clearTimeout(t); }, [toast]);
  const say = (m: string) => setToast(m);

  const setPlaying = useCallback((p: boolean) => { if (p) void engine.play(); else engine.pause(); setPlay(p); }, []);

  const act = useMemo<Actions>(() => {
    const each = (r: Rig, uid: string, f: (p: Pedal) => Pedal): Rig => relay(r, (l) => ZONES.forEach((z) => { l[z] = l[z].map((x) => (!isSlot(x) && x.uid === uid ? f(x) : x)); }));
    return {
      knob: (where, id, v) => set((r) => (isSlot(where)
        ? { ...r, [where]: { ...r[where], p: { ...r[where].p, [id]: v } } }
        : each(r, where, (p) => ({ ...p, p: { ...p.p, [id]: v } }))), `${where}.${id}`),
      patch: (p, key) => set((r) => ({ ...r, ...p }), key),
      gate: () => set((r) => { if (r.gate >= 0.1) { lastGate.current = r.gate; return { ...r, gate: 0 }; } return { ...r, gate: lastGate.current }; }),
      swap: (uid, id) => set((r) => each(r, uid, (p) => ({ ...mkPedal(id), uid, on: p.on }))),
      model: (slot, id) => set((r) => ({ ...r, [slot]: { ...(slot === 'ampA' || slot === 'ampB' ? mkAmp(id) : mkCab(id)), p: r[slot].p } })),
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

  const loadNam = async (f: File) => {
    const slot = slotA.current;
    try { const t = await f.text(); if (!JSON.parse(t).architecture) throw 0; custom.nam[slot] = t; } catch { return say('Esse arquivo não é uma captura .nam válida.'); }
    set((r) => ({ ...r, [slot]: { ...r[slot], id: 'custom', voice: 'f' } }));
    engine.refreshCustom(); say(`${f.name} carregado no amp.`);
  };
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
      if (t.closest('input,select,button,a')) return;
      if (e.code === 'Space' && !live) { e.preventDefault(); setPlaying(!playing); }
      if (e.key === 'Delete' && /^p/.test(sel)) act.remove(sel);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [undo, redo, playing, live, sel, act, setPlaying]);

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
    say(storeSaved(l) ? `“${name}” salvo neste navegador.` : 'O navegador não permitiu salvar.');
  };
  const erase = (name: string) => { const l = saved.filter((x) => x.name !== name); setSaved(l); storeSaved(l); };
  const share = async () => {
    const url = `${location.href.split('#')[0]}#r=${encodeRig(rig)}`;
    history.replaceState(null, '', url);
    try { await navigator.clipboard.writeText(url); say('Link do patch copiado.'); } catch { say('O link está na barra de endereço.'); }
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
  const ghost = drag && itemsOf(rig).find((x) => idOf(x) === drag.uid);

  return (
    <div className="app">
      <header className="top">
        <h1><svg viewBox="0 0 48 32" aria-hidden><path d="M1 16h10M37 16h2q2 0 3-5t3 0 2 5" /><circle cx="24" cy="16" r="12.500" /><path className="hand" d="M24 16l6-7.500" /></svg>Pedal Lab</h1>
        <div className="display">
          <button onClick={() => step(-1)} aria-label="Patch anterior"><Icon name="prev" /></button>
          <button className="lcd" onClick={() => setDrawer(true)} aria-label={`Patch ${patch?.no ?? ''} ${rig.name}${edited ? ', alterado' : ''}. Abrir lista`}><b>{patch?.no ?? '--'}</b><span key={rig.name}>{edited && '* '}{rig.name}</span></button>
          <button onClick={() => step(1)} aria-label="Próximo patch"><Icon name="next" /></button>
        </div>
        <div className="tools">
          <button onClick={undo} disabled={!canUndo} aria-label="Desfazer" title="Desfazer (Ctrl+Z)"><Icon name="undo" /></button>
          <button onClick={redo} disabled={!canRedo} aria-label="Refazer" title="Refazer (Ctrl+Y)"><Icon name="redo" /></button>
          <button onClick={share}><Icon name="link" />Copiar link</button>
        </div>
      </header>

      <main>
        <Editor engine={engine} rig={rig} sel={sel} act={act} openNam={openNam} openIr={openIr} />
        <Chain rig={rig} sel={sel} setSel={setSel} act={act} live={live} playing={playing} engine={engine} drag={drag} grab={grab} openNam={openNam} openIr={openIr}
          add={(zone, index) => { setAdding({ zone, index }); library.current!.showModal(); }} />
        <Patches list={list} rig={rig} open={drawer} close={() => setDrawer(false)} load={load} save={save} erase={erase} credits={() => credits.current!.showModal()} />
      </main>
      <input ref={namFile} type="file" accept=".nam,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) loadNam(f); e.target.value = ''; }} />
      <input ref={irFile} type="file" accept=".wav,audio/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) loadIr(f); e.target.value = ''; }} />

      <Transport engine={engine} rigName={rig.name} riff={riff} files={files} status={status} playing={playing} setPlaying={setPlaying} live={live} setLive={setLive}
        setRiff={(id) => { if (RIFFS.some((r) => r.id === id)) { setFile(''); act.patch({ riff: id }, 'riff'); } else setFile(id); engine.rewind(); }}
        addFile={async (f) => {
          const id = `file:${Date.now()}`;
          try { await engine.addFile(id, f); } catch { return say('Não consegui ler esse arquivo de áudio.'); }
          setFiles((l) => [...l, { id, name: f.name }]); engine.rewind(); setFile(id);
        }} />

      {ghost && drag && <div className="ghost" style={{ left: drag.x, top: drag.y }}><Tile tag={isSlot(ghost) ? (ghost.startsWith('amp') ? 'AMP' : 'CAB') : pedalLook(ghost.id).tag} shape={isSlot(ghost) ? undefined : pedalLook(ghost.id).shape} /></div>}
      {(toast || problem) && <p className="toast" role="status">{problem ? `O som não carregou: ${problem}. Recarregue a página.` : toast}</p>}

      <dialog ref={library} className="library" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <form method="dialog"><h2>Adicionar módulo</h2><button>Fechar</button></form>
        {(free('amp') || free('cab')) && <section><h3>Amp e gabinete</h3><div className="shelf">
          {(['amp', 'cab'] as const).map((k) => { const s: Slot | undefined = free(k); return s && <button key={k} onClick={() => insert(s)}><Tile tag={k === 'amp' ? 'AMP' : 'CAB'} /><b>{(k === 'amp' ? ampLook : cabLook)(rig[s].id).name}</b><small>{k === 'amp' ? 'Amplificador' : 'Gabinete'}</small></button>; })}
        </div></section>}
        {pedalsOf(rig).length >= MAX_PEDALS && <p>A cadeia já tem {MAX_PEDALS} pedais. Remova um para adicionar outro.</p>}
        {KINDS.map((k) => (
          <section key={k}><h3>{k}</h3><div className="shelf">
            {PEDAL_MODELS.filter((p) => p.group === k).map((p) => (
              <button key={p.id} disabled={pedalsOf(rig).length >= MAX_PEDALS} onClick={() => insert(mkPedal(p.id))}><Tile tag={p.look.tag} shape={p.look.shape} /><b>{p.look.name}</b><small>{p.look.what}</small></button>
            ))}
          </div></section>
        ))}
      </dialog>

      <dialog ref={credits} className="credits" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}><Credits /></dialog>
    </div>
  );
}
