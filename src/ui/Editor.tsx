import { useEffect, useRef, useState } from 'react';
import { AMP_PARAMS, CAB_PARAMS, KINDS, ampDef, cabDef, pedalDef, photo, photoUrl, type Param } from '../catalog';
import { AMP_MODELS, CAB_MODELS, GATE_LOOK, PEDAL_MODELS, ampLook, cabLook, matches, pedalLook, type Look, type Model } from '../looks';
import { find, isSlot, type AmpSlot, type CabSlot, type Knobs, type Rig, type Zone } from '../state';
import { Face } from './Face';
import { Icon } from './Icon';
import { Knob } from './Knob';
import { Scope } from './Scope';
import type { Engine } from '../audio/engine';

export const GATE: Param = { id: 'gate', label: 'Threshold', def: 0, fmt: (v) => (v < 0.1 ? 'OFF' : `${Math.round(-70 + v * 4)} dB`) };

export interface Actions {
  knob(where: string, id: string, v: number): void;
  patch(p: Partial<Rig>, key?: string): void;
  gate(): void;
  toggle(uid: string): void;
  swap(uid: string, id: string): void;
  model(slot: AmpSlot | CabSlot, id: string): void;
  move(id: string, zone: Zone, index: number): void;
  copy(id: string, zone: Zone, index: number): void;
  remove(uid: string): void;
}

/** What the "Sobre" window needs to tell where a model comes from. */
interface Origin { brand: string; name: string; photo: string; source: string; neural: boolean; noun: string }

export function Editor({ engine, rig, sel, act, openNam, openIr }: { engine: Engine; rig: Rig; sel: string; act: Actions; openNam: (s: AmpSlot) => void; openIr: (s: CabSlot) => void }) {
  const about = useRef<HTMLDialogElement>(null);
  let look: Look = GATE_LOOK, text = 'Corta o chiado quando você para de tocar. Suba o Threshold até o ruído sumir; se a nota morrer cedo, volte um pouco.';
  let params: { p: Param; v: number; set: (v: number) => void }[] = [{ p: GATE, v: rig.gate, set: (v) => act.patch({ gate: v }, 'gate') }];
  let origin: Origin | null = null, models: Model[] = [], current = '', pick = (_: string) => {}, on = rig.gate >= 0.1, toggle = () => act.gate(), extra: React.ReactNode = null, knobs: Knobs = {};

  if (sel === 'ampA' || sel === 'ampB') {
    const a = rig[sel], d = ampDef(a.id);
    knobs = a.p;
    look = ampLook(a.id); text = d.about; models = AMP_MODELS; current = a.id; on = true;
    pick = (id) => (id === 'custom' ? openNam(sel) : act.model(sel, id));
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
    if (d.irs.length > 1) extra = <Choice label="Resposta" value={c.ir} options={d.irs} set={(ir) => act.patch({ [sel]: { ...c, ir } })} />;
  } else if (sel !== 'gate') {
    const p = find(rig, sel)!.item;
    if (isSlot(p)) return null;
    const d = pedalDef(p.id);
    knobs = p.p;
    look = pedalLook(p.id); text = d.about; models = PEDAL_MODELS; current = p.id; on = p.on; toggle = () => act.toggle(sel);
    pick = (id) => act.swap(sel, id);
    params = d.params.map((q) => ({ p: q, v: p.p[q.id], set: (v) => act.knob(sel, q.id, v) }));
    origin = { brand: d.brand, name: d.name, photo: d.id, source: d.source, neural: !!d.nam, noun: 'o pedal' };
  }
  const ph = origin && photo(origin.photo);

  return (
    <section className="editor" aria-label={`Edição: ${look.name}`}>
      <Face key={`${sel}.${current}`} look={look} on={on} toggle={toggle} count={params.length} sweep={knobs.pos}>
        {params.map(({ p, v, set }) => <Knob key={`${sel}.${p.id}`} param={p} value={v} set={set} />)}
      </Face>
      <div className="info">
        <div className="title">
          <h2>{look.name}<small>{look.what}</small></h2>
          {origin && <button onClick={() => about.current!.showModal()}><Icon name="info" />Sobre {origin.noun}</button>}
        </div>
        <Scope engine={engine} tag={look.tag} id={current} sel={sel} p={knobs} rig={rig} />
        <p>{text}</p>
        {extra}
        {sel !== 'gate' && <Place rig={rig} sel={sel} act={act} />}
      </div>
      {models.length > 0 && <Models key={models === PEDAL_MODELS ? 'p' : models === AMP_MODELS ? 'a' : 'c'} models={models} current={current} pick={pick} />}
      <dialog ref={about} className="about" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        {origin && <>
          <form method="dialog"><h2>Sobre {origin.noun}</h2><button>Fechar</button></form>
          <div className="aboutgrid">
            {ph && <figure><img src={photoUrl(origin.photo)} alt={`${origin.brand} ${origin.name}`} /></figure>}
            <div>
              <p className="ref"><small>{look.name} tem como referência</small>{origin.brand} {origin.name}</p>
              <p>{text}</p>
              <p>{origin.source}</p>
              {ph && <p className="credit">Foto: <a href={ph.page} target="_blank" rel="noreferrer">{ph.author}</a>, {ph.licenseUrl ? <a href={ph.licenseUrl} target="_blank" rel="noreferrer">{ph.license}</a> : ph.license}. Fundo removido. O nome do equipamento pertence ao fabricante, que não tem ligação com este app.</p>}
            </div>
          </div>
        </>}
      </dialog>
    </section>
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

function Models({ models, current, pick }: { models: Model[]; current: string; pick: (id: string) => void }) {
  const [q, setQ] = useState(''), list = useRef<HTMLDivElement>(null), hits = models.filter((m) => matches(m, q));
  useEffect(() => { list.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); }, [current]);
  const row = (m: Model) => <button key={m.id} aria-pressed={m.id === current} onClick={() => m.id === 'custom' ? pick(m.id) : m.id !== current && pick(m.id)}>{m.id === 'custom' ? `Abrir ${m.look.name.split(' ')[1]}…` : m.look.name}</button>;
  return (
    <div className="models">
      <input id="model-search" type="search" placeholder="Buscar modelo" aria-label="Buscar modelo" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="list" ref={list}>
        {models[0].group ? KINDS.map((k) => { const g = hits.filter((m) => m.group === k); return g.length > 0 && <div key={k}><h4>{k}</h4>{g.map(row)}</div>; }) : hits.map(row)}
        {!hits.length && <p>Nenhum modelo com esse nome.</p>}
      </div>
    </div>
  );
}
