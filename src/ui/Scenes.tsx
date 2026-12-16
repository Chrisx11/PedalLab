import { MAX_SCENES, VOL, addScene, dropScene, editScene, goScene, scenesOf } from '../scenes';
import type { Rig } from '../state';
import { Sheet } from './Global';
import { Icon } from './Icon';

type Change = (f: (r: Rig) => Rig, key?: string) => void;
const dB = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1).replace('.', ',')} dB`;

/** The scenes of the patch, one tap away from each other. */
export function SceneBar({ rig, change, open, setOpen }: { rig: Rig; change: Change; open: boolean; setOpen: (o: boolean) => void }) {
  const all = rig.scenes ?? [], now = rig.scene ?? 0;
  return (
    <div className="scenes" role="group" aria-label="Cenas do patch">
      {all.map((s, i) => <button key={i} aria-pressed={i === now} onClick={() => change((r) => goScene(r, i))} title={`Tecla ${i + 1}`}><small>{i + 1}</small><span>{s.name}</span></button>)}
      {!all.length && <button className="new" onClick={() => change((r) => addScene(r))} title="Guarda outra regulagem dos mesmos equipamentos, para trocar com um toque"><Icon name="plus" />Criar cena</button>}
      {all.length > 0 && <button className="set" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="eq" />Cenas</button>}
    </div>
  );
}

export function SceneSheet({ rig, change, close }: { rig: Rig; change: Change; close: () => void }) {
  const all = scenesOf(rig), now = rig.scene ?? 0;
  return (
    <Sheet title="Cenas do patch" close={close} className="scene-sheet" tools={<button disabled={all.length >= MAX_SCENES} onClick={() => change((r) => addScene(r))}><Icon name="plus" />Nova cena</button>}>
      <p>Cada cena guarda quais pedais estão ligados, os knobs e o volume. Os equipamentos são os mesmos em todas. O que você mexer vale para a cena em uso.</p>
      <ul>{all.map((s, i) => (
        <li key={i}>
          <button aria-pressed={i === now} onClick={() => change((r) => goScene(r, i))} aria-label={`Usar a cena ${i + 1}`}>{i + 1}</button>
          <input id={`scene-${i}`} aria-label={`Nome da cena ${i + 1}`} value={s.name} maxLength={16} onChange={(e) => change((r) => editScene(r, i, { name: e.target.value }), `scene.${i}.name`)} />
          <label htmlFor={`scene-vol-${i}`}>Volume <input id={`scene-vol-${i}`} type="range" min={-VOL} max={VOL} step={0.5} value={s.vol} aria-valuetext={dB(s.vol)} onChange={(e) => change((r) => editScene(r, i, { vol: +e.target.value }), `scene.${i}.vol`)} onDoubleClick={() => change((r) => editScene(r, i, { vol: 0 }))} /><output>{dB(s.vol)}</output></label>
          <button className="danger" aria-label={`Apagar ${s.name}`} title="Apagar" onClick={() => { change((r) => dropScene(r, i)); if (all.length < 3) close(); }}><Icon name="trash" /></button>
        </li>
      ))}</ul>
    </Sheet>
  );
}
