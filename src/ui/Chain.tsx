import { useEffect, useRef, type PointerEvent as RPointer, type ReactNode } from 'react';
import { ROUTINGS, show, type Routing } from '../catalog';
import { useMine, type Mine } from '../library';
import { AMP_MODELS, CAB_MODELS, GATE_LOOK, PEDAL_MODELS, ampLook, cabLook, mineModels, pedalLook, type Look, type Model } from '../looks';
import { arrange, idOf, isSlot, layoutOf, type CabSlot, type Item, type Pedal, type Rig, type Slot, type Zone } from '../state';
import type { Engine } from '../audio/engine';
import { GATE, type Actions } from './Editor';
import { Mini } from './Face';
import { Icon } from './Icon';
import { Meter } from './Meter';

const ICON: Record<Routing, string> = {
  serie: 'M2 10h56M14 6v8M22 6v8M30 6v8', loop: 'M2 10h26M14 6v8M28 10V3h18v7M37 0v6M46 10h12',
  wetdry: 'M2 10h26M14 6v8M28 10l8-6h22M28 10l8 6h22M46 12v8', estereo: 'M2 10h20l8-6h14l8 6M22 10l8 6h14l8-6h6M14 6v8',
};

const IMPORT = 'import', CAPTURE = 'Importar captura…';
/** Options of a model picker, under their families. `now` is what is loaded, which may be a capture this browser does not have. */
function Options({ models, now, name, more }: { models: Model[]; now: string; name?: string; more: string }) {
  const groups = [...new Set(models.map((m) => m.group!))];
  return <>
    {!models.some((m) => m.id === now) && <option value={now}>{name ?? 'Captura ausente'}</option>}
    {groups.map((k) => <optgroup key={k} label={k}>{models.filter((m) => m.group === k).map((m) => <option key={m.id} value={m.id}>{m.id === 'custom' ? more : m.look.name}</option>)}</optgroup>)}
    {more === CAPTURE && <option value={IMPORT}>{more}</option>}
  </>;
}
const nowOf = (x: { id: string; voice: string }) => (x.id === 'custom' ? `custom:${x.voice}` : x.id);

/** How a module of the chain looks, with the person's own name for an imported capture. */
export const lookOf = (x: Item, rig: Rig, mine: Mine[]): Look => {
  if (x === 'cabA' || x === 'cabB') return cabLook(rig[x].id);
  const m = isSlot(x) ? rig[x] : x, name = m.id === 'custom' ? mine.find((c) => c.id === m.voice)?.name ?? m.file : undefined;
  return (isSlot(x) ? ampLook : pedalLook)(m.id, name);
};

export interface Drag { uid: string; x: number; y: number; zone: Zone; index: number }

export function Chain({ rig, sel, setSel, act, live, playing, engine, drag, grab, add, openMine, openIr, children }: {
  rig: Rig; sel: string; setSel: (s: string) => void; act: Actions; live: boolean; playing: boolean; engine: Engine; drag: Drag | null;
  grab: (e: RPointer<HTMLElement>, id: string) => void; add: (z: Zone, index: number) => void; openMine: (id: string) => void; openIr: (s: CabSlot) => void; /** Ends the row above the chain. */ children?: ReactNode;
}) {
  const layout = layoutOf(rig), route = ROUTINGS.find((r) => r.id === layout);
  const scroller = useRef<HTMLDivElement>(null), mine = useMine();
  useEffect(() => { scroller.current?.querySelector('.cell.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [sel, rig.split]);

  const pedal = (p: Pedal) => {
    const look = lookOf(p, rig, mine);
    return <>
      <button className="pill" aria-pressed={p.on} onClick={() => act.toggle(p.uid)} aria-label={`${p.on ? 'Desligar' : 'Ligar'} ${look.name}`}>{p.on ? 'ON' : 'OFF'}</button>
      <button className="grab" onPointerDown={(e) => grab(e, p.uid)} onClick={(e) => { if (e.detail === 0) setSel(p.uid); }} aria-label={`Editar ${look.name}`}><Mini look={look} off={!p.on} /></button>
      <select id={`m-${p.uid}`} value={nowOf(p)} onChange={(e) => { setSel(p.uid); if (e.target.value === IMPORT) openMine(p.uid); else act.swap(p.uid, e.target.value); }} aria-label="Modelo do pedal">
        <Options models={[...PEDAL_MODELS, ...mineModels(mine, 'pedal')]} now={nowOf(p)} name={p.file} more={CAPTURE} />
      </select>
    </>;
  };
  const box = (slot: Slot) => {
    const amp = slot === 'ampA' || slot === 'ampB', now = amp ? nowOf(rig[slot]) : rig[slot].id, letter = slot[3], kind = amp ? 'amplificador' : 'gabinete';
    const pick = (id: string) => { setSel(slot); if (id === IMPORT) openMine(slot); else if (id === 'custom') openIr(slot as CabSlot); else act.model(slot, id); };
    return <>
      <span className="pill fixed">{amp ? 'AMP' : 'CAB'} {letter}</span>
      <button className="grab" onPointerDown={(e) => grab(e, slot)} onClick={(e) => { if (e.detail === 0) setSel(slot); }} aria-label={`Editar ${kind} ${letter}`}><Mini look={lookOf(slot, rig, mine)} /></button>
      <select id={`m-${slot}`} value={now} onChange={(e) => pick(e.target.value)} aria-label={`Modelo do ${kind} ${letter}`}>
        {amp ? <Options models={[...AMP_MODELS, ...mineModels(mine, 'amp')]} now={now} name={rig[slot].file} more={CAPTURE} /> : <Options models={CAB_MODELS} now={now} more="Abrir IR…" />}
      </select>
    </>;
  };
  const WHERE: Record<Zone, string> = { pre: rig.split ? 'antes da divisão' : 'na cadeia', a: 'na linha A', b: 'na linha B', post: 'depois da junção' };
  const plus = (z: Zone, i: number) => <button className="add" onClick={() => add(z, i)} aria-label={`Adicionar módulo ${WHERE[z]}, posição ${i + 1}`} title="Adicionar módulo aqui"><Icon name="plus" /></button>;
  const zone = (z: Zone) => {
    const others = rig[z].filter((x) => idOf(x) !== drag?.uid), at = drag?.zone === z ? drag.index : -1;
    const cell = (x: Item, i: number) => {
      const id = idOf(x);
      return (
        <div key={id} data-uid={id} className={`cell${isSlot(x) ? ' wide' : ''}${sel === id ? ' sel' : ''}${drag?.uid === id ? ' ghosted' : ''}`}>
          {at >= 0 && others.indexOf(x) === at && <i className="drop" />}
          {plus(z, i)}
          {isSlot(x) ? box(x) : pedal(x)}
        </div>
      );
    };
    return (
      <div className="zone" data-zone={z} key={z}>
        {rig[z].map(cell)}
        <div className="cell tail">{at >= others.length && <i className="drop" />}{plus(z, rig[z].length)}</div>
      </div>
    );
  };
  const on = rig.gate >= 0.1;

  return (
    <section className="chain" aria-label="Cadeia de sinal">
      <div className="routes" role="group" aria-label="Linha de sinal">
        {ROUTINGS.map((r) => (
          <button key={r.id} aria-pressed={layout === r.id} title={r.about} onClick={() => layout !== r.id && act.patch(arrange(rig, r.id))}>
            <svg viewBox="0 -1 60 22" aria-hidden><path d={ICON[r.id]} /></svg>{r.name}
          </button>
        ))}
        <p>{route?.about ?? 'Linha personalizada.'} Arraste os módulos para qualquer ponto.</p>
        {children}
      </div>
      <div className={`flow pulse${playing || live ? ' live' : ''}${drag ? ' dragging' : ''}`} ref={scroller}>
        <div className="cell end"><i className="jack" /><small>{live ? 'Ao vivo' : 'Guitarra'}</small></div>
        <div className={`cell${sel === 'gate' ? ' sel' : ''}`}>
          <button className="pill" aria-pressed={on} onClick={() => act.gate()} aria-label={on ? 'Desligar Gate' : 'Ligar Gate'}>{on ? 'ON' : 'OFF'}</button>
          <button className="grab" onClick={() => setSel('gate')} aria-label="Editar Gate"><Mini look={GATE_LOOK} off={!on} /></button>
          <span className="model">{on ? show(GATE, rig.gate) : GATE_LOOK.name}</span>
        </div>
        {zone('pre')}
        {rig.split && <><div className="split"><div className="lane" data-zone="a">{zone('a')}</div><div className="lane" data-zone="b">{zone('b')}</div></div>{zone('post')}</>}
        <div className="cell end"><Meter engine={engine} /><small>Saída</small></div>
      </div>
    </section>
  );
}
