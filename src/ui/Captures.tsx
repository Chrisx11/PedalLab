import { useRef } from 'react';
import { useMine, type Mine } from '../library';
import { Icon } from './Icon';

export interface Importing { busy: string; failed: { name: string; why: string }[] }

/** The person's own captures: bring files in, use them, say what they are, throw them away. */
export function Captures({ want, state, bring, use, retype, erase }: {
  want: Mine['kind']; state: Importing; bring: (f: File[]) => void; use: (m: Mine) => void; retype: (m: Mine, kind: Mine['kind']) => void; erase: (m: Mine) => void;
}) {
  const list = useMine(), file = useRef<HTMLInputElement>(null);
  return (
    <>
      <form method="dialog"><h2>Suas capturas</h2><button>Fechar</button></form>
      <p>Abra arquivos do Neural Amp Modeler (.nam), Proteus, NeuralPi e AIDA-X (.json), ou um .zip com vários. Eles ficam salvos neste navegador e não saem do seu computador.</p>
      <div className="bring">
        <button className="main" disabled={!!state.busy} onClick={() => file.current!.click()}><Icon name="plus" />{state.busy || 'Importar capturas'}</button>
        <a href="https://www.tone3000.com/search" target="_blank" rel="noreferrer">Procurar capturas na TONE3000</a>
      </div>
      <input ref={file} id="capture-files" type="file" multiple accept=".nam,.json,.aidax,.zip" hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) bring(f); }} />
      {state.failed.length > 0 && <div className="failed" role="alert"><b>{state.failed.length === 1 ? 'Um arquivo ficou de fora' : `${state.failed.length} arquivos ficaram de fora`}</b><ul>{state.failed.map((f, i) => <li key={i}>{f.name}: {f.why}</li>)}</ul></div>}
      {list.length === 0 ? <p className="none">Nenhuma captura importada ainda.</p> : (
        <ul className="mine">
          {list.map((m) => (
            <li key={m.id}>
              <span title={m.name}>{m.name}{(m.knob || (m.cab && m.kind === 'amp')) && <small>{[m.knob && 'Knob de ganho treinado', (m.cab && m.kind === 'amp') && 'Já inclui gabinete'].filter(Boolean).join('. ')}</small>}</span>
              <select id={`kind-${m.id}`} value={m.kind} aria-label={`Tipo de ${m.name}`} onChange={(e) => retype(m, e.target.value as Mine['kind'])}><option value="pedal">Pedal</option><option value="amp">Amp</option></select>
              <button disabled={m.kind !== want} title={m.kind !== want ? `Abra esta janela a partir de um ${m.kind === 'amp' ? 'amp' : 'pedal'}, ou mude o tipo` : undefined} onClick={() => use(m)}>Usar</button>
              <button className="danger" aria-label={`Apagar ${m.name}`} title="Apagar" onClick={() => confirm(`Apagar “${m.name}” deste navegador? O arquivo original no seu computador não muda.`) && erase(m)}><Icon name="trash" /></button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
