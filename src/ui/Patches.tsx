import { useEffect, useState } from 'react';
import { PRESETS, isSlot, itemsOf, type Amp, type Cab, type Item, type Rig } from '../state';
import { addScene, scenesOf, type Scene } from '../scenes';
import { Icon } from './Icon';

const slot = (i: number) => `${String(Math.floor(i / 4) + 1).padStart(2, '0')}-${'ABCD'[i % 4]}`;
/** Everything that makes the sound, without the ids generated at run time. */
const print = (r: Rig) => {
  const line = (l: Item[]) => l.map((x) => (isSlot(x) ? x : [x.id, x.voice])), cfg = (x: Amp | Cab) => [x.id, 'voice' in x ? x.voice : x.ir];
  const all = r.scenes?.length ? scenesOf(r) : scenesOf(addScene(r)).slice(0, 1), items = itemsOf(r);
  const set = (s: Scene) => [s.name, s.gate, s.vol, items.map((x) => { const m = s.mods[isSlot(x) ? x : x.uid]; return m && [Object.values(m.p), m.on, m.div]; })];
  return JSON.stringify([r.split, line(r.pre), line(r.a), line(r.b), line(r.post), items.filter(isSlot).map((s) => cfg(r[s])), all.map(set)]);
};

export interface Patch { no: string; name: string; style: string; about?: string; make: () => Rig; mine: boolean; print: string }
const FACTORY: Patch[] = PRESETS.map((p, i) => ({ ...p, no: slot(i), mine: false, print: print(p.make()) }));
export const bank = (saved: Rig[]): Patch[] => [...FACTORY, ...saved.map((r, i) => ({ no: `U${slot(i)}`, name: r.name, style: 'Seu', make: () => r, mine: true, print: print(r) }))];
/** The patch on screen; your own wins over a factory one with the same name. */
export const currentOf = (list: Patch[], rig: Rig) => {
  const same = list.filter((p) => p.name === rig.name), p = same.find((x) => x.mine) ?? same[0];
  return { patch: p as Patch | undefined, edited: !p || p.print !== print(rig) };
};

export function Patches({ list, rig, open, close, load, save, erase, credits, level, setLevel }: {
  list: Patch[]; rig: Rig; open: boolean; close: () => void; load: (p: Patch) => void; save: (name: string) => void; erase: (name: string) => void; credits: () => void; level: boolean; setLevel: (on: boolean) => void;
}) {
  const [q, setQ] = useState(''), [name, setName] = useState(rig.name), { patch, edited } = currentOf(list, rig);
  useEffect(() => setName(rig.name), [rig.name]);
  const hits = list.filter((p) => `${p.no} ${p.name} ${p.style} ${p.about ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <aside className={`patches${open ? ' open' : ''}`} aria-label="Lista de patches">
      <header><h2>Patches</h2><button className="shut" onClick={close}>Fechar</button></header>
      <input id="patch-search" type="search" placeholder="Buscar patch" aria-label="Buscar patch" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="cols" aria-hidden><span>Nº</span><span>Nome</span><span>Estilo</span></div>
      <div className="list">
        {hits.map((p) => (
          <div key={p.no} className="prow">
            <button aria-pressed={p === patch} onClick={() => load(p)} title={p.about}><span>{p.no}</span><span>{p === patch && edited ? '* ' : ''}{p.name}</span><span>{p.style}</span></button>
            {p.mine && <button className="del" aria-label={`Apagar ${p.name}`} title="Apagar" onClick={() => erase(p.name)}><Icon name="close" /></button>}
          </div>
        ))}
        {!hits.length && <p>Nenhum patch encontrado.</p>}
      </div>
      <button className="switch" role="switch" aria-checked={level} onClick={() => setLevel(!level)} title="Deixa todos os patches com a mesma altura de som, para comparar timbres"><i aria-hidden />Igualar volume</button>
      <form className="save" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save(name); }}>
        {patch?.about && <p>{patch.about}.</p>}
        <label htmlFor="patch-name">{edited ? 'Salvar alterações como' : 'Nome do patch'}</label>
        <input id="patch-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        <button disabled={!name.trim()}>Salvar</button>
      </form>
      <button className="link" onClick={credits}>Créditos e licenças</button>
    </aside>
  );
}
