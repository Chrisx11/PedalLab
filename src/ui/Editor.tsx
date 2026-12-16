import { useEffect, useRef, useState } from 'react';
import { AMP_PARAMS, CAB_PARAMS, ampDef, cabDef, pedalDef, photo, photoUrl, type Param } from '../catalog';
import { AMP_MODELS, CAB_MODELS, GATE_LOOK, PEDAL_MODELS, ampLook, cabLook, matches, mineModels, pedalLook, type Look, type Model } from '../looks';
import { cabsOf, feeder, find, isSlot, pairOf, type AmpSlot, type CabSlot, type Knobs, type Rig, type Slot, type Zone } from '../state';
import { useMine } from '../library';
import { Face, artOf } from './Face';
import { Icon } from './Icon';
import { Knob } from './Knob';
import { MicPad } from './Mic';
import { DivSelect } from './Global';
import { clocked, divOf, heard, synced, timeText, type Tempo } from '../global';
import { Scope } from './Scope';
import type { Engine } from '../audio/engine';

export const GATE: Param = { id: 'gate', label: 'Threshold', def: 0, fmt: (v) => (v < 0.1 ? 'OFF' : `${Math.round(-70 + v * 4)} dB`) };

export interface Actions {
  knob(where: string, id: string, v: number): void;
  /** Note value of the global tempo a pedal follows. */
  div(uid: string, div: string): void;
  /** Turn a knob of a pedal that followed the tempo: from here on it does not. `at`: where the knob the tempo held stood. */
  free(uid: string, id: string, v: number, at: Knobs): void;
  patch(p: Partial<Rig>, key?: string): void;
  gate(): void;
  toggle(uid: string): void;
  swap(uid: string, id: string): void;
  voice(uid: string, voice: string): void;
  model(slot: AmpSlot | CabSlot, id: string): void;
  /** Give an amp without a cab its own. */
  cab(slot: AmpSlot): void;
  move(id: string, zone: Zone, index: number): void;
  copy(id: string, zone: Zone, index: number): void;
  remove(uid: string): void;
}

/** What the "Sobre" window needs to tell where a model comes from. */
interface Origin { brand: string; name: string; photo: string; source: string; neural: boolean; noun: string }

export function Editor({ engine, rig, sel, act, tempo, setDiv, openMine, openIr, go }: { go: (sel: string) => void; engine: Engine; tempo: Tempo; setDiv: (uid: string, div: string) => void; rig: Rig; sel: string; act: Actions; openMine: (id: string) => void; openIr: (s: CabSlot) => void }) {
  const about = useRef<HTMLDialogElement>(null), mine = useMine();
  /** What to say about an imported capture, and how its row in the list is called. */
  const own = (x: { voice: string; file?: string }, text: string) => {
    const m = mine.find((c) => c.id === x.voice);
    return { name: m?.name ?? x.file ?? 'Captura ausente', text: !m ? 'Esta captura não está neste navegador, então o sinal passa direto. Importe o arquivo de novo para ouvir.' : m.cab && m.kind === 'amp' ? `${text} Esta captura já inclui gabinete: remova o módulo CAB desta linha para o som não ficar abafado.` : m.knob ? 'O ganho foi treinado junto com a captura: girar o knob muda o som como no equipamento.' : text };
  };
  let look: Look = GATE_LOOK, text = 'Corta o chiado quando você para de tocar. Suba o Threshold até o ruído sumir; se a nota morrer cedo, volte um pouco.';
  let params: { p: Param; v: number; set: (v: number) => void }[] = [{ p: GATE, v: rig.gate, set: (v) => act.patch({ gate: v }, 'gate') }];
  let origin: Origin | null = null, models: Model[] = [], current = '', pick = (_: string) => {}, on = rig.gate >= 0.1, toggle = () => act.gate(), extra: React.ReactNode = null, knobs: Knobs = {};

  if (sel === 'ampA' || sel === 'ampB') {
    const a = rig[sel], d = ampDef(a.id);
    knobs = a.p;
    const mineA = a.id === 'custom' ? own(a, d.about) : null;
    look = ampLook(a.id, mineA?.name); text = mineA?.text ?? d.about; models = [...AMP_MODELS, ...mineModels(mine, 'amp')]; current = mineA ? `custom:${a.voice}` : a.id; on = true;
    pick = (id) => act.model(sel, id);
    params = AMP_PARAMS.map((p) => ({ p, v: a.p[p.id], set: (v) => act.knob(sel, p.id, v) }));
    if (d.id !== 'custom') origin = { brand: d.brand, name: d.name, photo: d.id, source: `${d.source} Gain e equalização agem em torno da captura.`, neural: true, noun: 'o amp' };
    if (d.voices.length > 1) extra = <Choice label="Canal" value={a.voice} options={d.voices} set={(voice) => act.patch({ [sel]: { ...a, voice } })} />;
  } else if (sel === 'cabA' || sel === 'cabB') {
    const c = rig[sel], d = cabDef(c.id);
    knobs = c.p;
    look = cabLook(c.id); text = d.about; models = CAB_MODELS; current = c.id; on = true;
    pick = (id) => (id === 'custom' ? openIr(sel) : act.model(sel, id));
    params = CAB_PARAMS.map((p) => ({ p, v: c.p[p.id], set: (v) => act.knob(sel, p.id, v) }));
    if (d.id !== 'custom') origin = { brand: d.brand, name: d.name, photo: d.photo, source: d.source, neural: false, noun: 'o gabinete' };
    const pair = pairOf(rig, sel);
    extra = <>
      <MicPad p={c.p} set={(v) => act.patch({ [sel]: { ...c, p: { ...c.p, ...v } } }, `${sel}.mic`)} />
      {d.irs.length > 1 && <Choice label="Resposta" value={c.ir} options={d.irs} set={(ir) => act.patch({ [sel]: { ...c, ir } })} />}
      {pair && pair !== c.id && <div className="choice"><span>Par do amp</span><button onClick={() => act.model(sel, pair)}>Usar {cabLook(pair).name}</button></div>}
    </>;
  } else if (sel !== 'gate') {
    const p = find(rig, sel)!.item;
    if (isSlot(p)) return null;
    const d = pedalDef(p.id);
    const beat = synced(p, tempo), clock = clocked(p.id);
    knobs = heard(p, tempo);
    const mineP = p.id === 'custom' ? own(p, d.about) : null, voice = d.voices.find((v) => v.id === p.voice);
    look = pedalLook(p.id, mineP?.name); text = mineP?.text ?? d.about; models = [...PEDAL_MODELS, ...mineModels(mine, 'pedal')]; current = mineP ? `custom:${p.voice}` : p.id; on = p.on; toggle = () => act.toggle(sel);
    pick = (id) => act.swap(sel, id);
    params = d.params.map((q) => {
      const held = beat?.knob === q.id; // the tempo holds this knob
      return { p: held ? { ...q, fmt: () => timeText(beat) } : q, v: held ? beat.at : p.p[q.id], set: (v) => (beat && (held || beat.also === q.id) ? act.free(sel, q.id, v, { [beat.knob]: beat.at }) : act.knob(sel, q.id, v)) };
    });
    if (!mineP) origin = { brand: d.brand, name: d.name, photo: d.id, source: d.source, neural: !!voice?.nam, noun: 'o pedal' };
    if (d.voices.length > 1) extra = <Choice label="Som" value={p.voice} options={d.voices} set={(v) => act.voice(sel, v)} />;
    if (clock) extra = <>{extra}<div className="moves"><label htmlFor="follow">Tempo global <DivSelect id="follow" name={look.name} value={tempo.on ? divOf(p) : 'off'} delay={clock.kind === 'ms'} set={(v) => setDiv(sel, v)} /></label></div></>;
  }
  const ph = origin && photo(origin.photo), names = artOf(look, params.length).names;

  return (
    <section className="editor" aria-label={`Edição: ${look.name}`}>
      <Face key={`${sel}.${current}`} look={look} on={on} toggle={toggle} sweep={knobs.pos}>
        {params.map(({ p, v, set }, i) => <Knob key={`${sel}.${p.id}`} param={names?.[i] ? { ...p, label: names[i] } : p} value={v} set={set} />)}
      </Face>
      <div className="info">
        {isSlot(sel) && <Pair rig={rig} sel={sel} go={go} add={act.cab} />}
        {models.length > 0 && <label className="swap">Modelo <select id="model-swap" value={current} onChange={(e) => pick(e.target.value)}>
          {!models.some((m) => m.id === current) && <option value={current}>{look.name}</option>}
          {[...new Set(models.map((m) => m.group))].map((g) => <optgroup key={g} label={g}>{models.filter((m) => m.group === g).map((m) => <option key={m.id} value={m.id}>{m.id === 'custom' ? 'Abrir IR…' : m.look.name}</option>)}</optgroup>)}
        </select></label>}
        <div className="title">
          <h2>{look.name}<small>{look.what}</small></h2>
          {origin && <button onClick={() => about.current!.showModal()}><Icon name="info" />Sobre {origin.noun}</button>}
        </div>
        <Scope engine={engine} tag={look.tag} id={current} sel={sel} p={knobs} rig={rig} />
        <p>{text}</p>
        {extra}
        {sel !== 'gate' && <Place rig={rig} sel={sel} act={act} />}
      </div>
      {models.length > 0 && <Models key={look.tag === 'AMP' ? 'a' : look.tag === 'CAB' ? 'c' : 'p'} models={models} current={current} pick={pick} more={look.tag === 'CAB' ? undefined : () => openMine(sel)} />}
      <dialog ref={about} className="about" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        {origin && <>
          <form method="dialog"><h2>Sobre {origin.noun}</h2><button>Fechar</button></form>
          <div className={ph ? 'aboutgrid' : 'aboutgrid plain'}>
            {ph && <figure><img src={photoUrl(origin.photo)} alt={`${origin.brand} ${origin.name}`} /></figure>}
            <div>
              <p className="ref"><small>{look.what}</small>{origin.brand} {origin.name}</p>
              <p>{text}</p>
              <p>{origin.source}</p>
              {ph && <p className="credit">Foto: <a href={ph.page} target="_blank" rel="noreferrer">{ph.author}</a>, {ph.licenseUrl ? <a href={ph.licenseUrl} target="_blank" rel="noreferrer">{ph.license}</a> : ph.license}. Fundo removido.</p>}
              <p className="credit">O desenho foi feito do zero a partir de fotos. Nome, marca e visual pertencem ao fabricante, que não tem ligação com este app.</p>
            </div>
          </div>
        </>}
      </dialog>
    </section>
  );
}

/** The amp and its cab are two modules; this goes from one to the other wherever they are in the chain. */
function Pair({ rig, sel, go, add }: { rig: Rig; sel: Slot; go: (sel: string) => void; add: (amp: AmpSlot) => void }) {
  const amp = sel === 'ampA' || sel === 'ampB' ? sel : feeder(rig, sel), cabs = cabsOf(rig, amp), has = find(rig, amp);
  return (
    <div className="pair" role="group" aria-label="Amp e gabinete">
      {has && <button aria-pressed={sel === amp} onClick={() => go(amp)}>Amp</button>}
      {(has ? cabs : [sel as CabSlot]).map((c) => <button key={c} aria-pressed={sel === c} onClick={() => go(c)}>Gabinete{cabs.length > 1 ? ` ${c[3]}` : ''}</button>)}
      {has && !cabs.length && <button onClick={() => add(amp)}><Icon name="plus" />Gabinete</button>}
    </div>
  );
}

const ZONE_NAME: Record<Zone, string> = { pre: 'Antes da divisão', a: 'Linha A', b: 'Linha B', post: 'Depois da junção' };
/** Where the module sits in the chain. Dragging does the same. */
function Place({ rig, sel, act }: { rig: Rig; sel: string; act: Actions }) {
  const at = find(rig, sel)!, { zone, index } = at, other: Zone | null = zone === 'a' ? 'b' : zone === 'b' ? 'a' : null;
  return (
    <div className="moves">
      {rig.split && <label>Posição <select id="zone" value={zone} onChange={(e) => { const z = e.target.value as Zone; act.move(sel, z, z === 'post' || (z === 'b' && zone === 'pre') ? 0 : z === 'pre' ? rig.pre.length : Math.min(index, rig[z].length)); }}>
        {(Object.keys(ZONE_NAME) as Zone[]).map((z) => <option key={z} value={z}>{ZONE_NAME[z]}</option>)}</select></label>}
      <button disabled={index === 0} onClick={() => act.move(sel, zone, index - 1)} aria-label="Mover para antes na cadeia"><Icon name="prev" />Antes</button>
      <button disabled={index === rig[zone].length - 1} onClick={() => act.move(sel, zone, index + 1)} aria-label="Mover para depois na cadeia">Depois<Icon name="next" /></button>
      {!isSlot(at.item) && <button onClick={() => (other ? act.copy(sel, other, Math.min(index, rig[other].length)) : act.copy(sel, zone, index + 1))}><Icon name="copy" />{other ? `Copiar para a linha ${other.toUpperCase()}` : 'Duplicar'}</button>}
      <button className="danger" onClick={() => act.remove(sel)}><Icon name="trash" />Remover</button>
    </div>
  );
}

function Choice({ label, value, options, set }: { label: string; value: string; options: { id: string; label: string }[]; set: (id: string) => void }) {
  return <div className="choice" role="group" aria-label={label}><span>{label}</span>{options.map((o) => <button key={o.id} aria-pressed={o.id === value} onClick={() => set(o.id)}>{o.label}</button>)}</div>;
}

function Models({ models, current, pick, more }: { models: Model[]; current: string; pick: (id: string) => void; more?: () => void }) {
  const [q, setQ] = useState(''), list = useRef<HTMLDivElement>(null), hits = models.filter((m) => matches(m, q)), groups = [...new Set(models.map((m) => m.group))];
  useEffect(() => { list.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); }, [current]);
  const row = (m: Model) => <button key={m.id} aria-pressed={m.id === current} onClick={() => m.id === 'custom' ? pick(m.id) : m.id !== current && pick(m.id)}>{m.id === 'custom' ? `Abrir ${m.look.name.split(' ')[1]}…` : m.look.name}</button>;
  return (
    <div className="models">
      <input id="model-search" type="search" placeholder="Buscar modelo" aria-label="Buscar modelo" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="list" ref={list}>
        {models[0].group ? groups.map((k) => { const g = hits.filter((m) => m.group === k); return g.length > 0 && <div key={k}><h4>{k}</h4>{g.map(row)}</div>; }) : hits.map(row)}
        {!hits.length && <p>Nenhum modelo com esse nome.</p>}
      </div>
      {more && <button className="more" onClick={more}><Icon name="plus" />Importar captura…</button>}
    </div>
  );
}
