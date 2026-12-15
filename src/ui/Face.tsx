import type { CSSProperties, ReactNode } from 'react';
import type { Look } from '../looks';

const CORNERS = ['tl', 'tr', 'bl', 'br'];
const Logo = ({ look }: { look: Look }) => <span className={`logo t-${look.type ?? 'tech'}`}>{look.name}</span>;

/** The front of the selected model, drawn rather than photographed. `children` are its knobs; `sweep` (0–10) tilts a wah treadle. */
export function Face({ look, on = true, toggle, sweep = 5, count, children }: { look: Look; on?: boolean; toggle?: () => void; sweep?: number; count: number; children: ReactNode }) {
  const style = { '--body': look.body, '--ink': look.ink, '--cloth': look.cloth, '--panel': look.panel ?? look.body, '--panel-ink': look.panelInk ?? look.ink, '--n': count, '--sweep': sweep / 10 } as CSSProperties;
  if (look.tag === 'AMP' || look.tag === 'CAB') {
    const cab = look.tag === 'CAB';
    return (
      <div className="face pulse" style={style}>
        <div className={`cabinet k-${look.knob ?? 'black'}${cab ? ' is-cab' : ''}`}>
          {CORNERS.map((c) => <i key={c} className={`corner ${c}`} aria-hidden />)}
          <div className="panel">{!cab && <i className="lamp" aria-hidden />}{children}</div>
          <div className="cloth">
            {look.speakers && <span className={`cones n${look.speakers}`} aria-hidden>{Array.from({ length: look.speakers }, (_, i) => <i key={i} />)}</span>}
            <Logo look={look} />
          </div>
        </div>
      </div>
    );
  }
  const shape = look.shape ?? 'tall';
  return (
    <div className={`face pulse${on ? '' : ' off'}`} style={style}>
      <div className={`pedal s-${shape} k-${look.knob ?? 'black'}${look.tri ? ' tri' : ''}`}>
        <i className="plug in" aria-hidden /><i className="plug out" aria-hidden />
        <div className={`shell m-${look.mat ?? 'enamel'}`}>
          {shape !== 'round' && CORNERS.map((c) => <i key={c} className={`screw ${c}`} aria-hidden />)}
          {shape === 'wedge' && <div className="treadle" aria-hidden><i /></div>}
          <div className="knobs">{children}</div>
          <div className="brand"><Logo look={look} /><span className="what">{look.what}</span></div>
          <i className="led" aria-hidden />
          <button className="foot" onClick={toggle} aria-pressed={on} aria-label={on ? `Desligar ${look.name}` : `Ligar ${look.name}`}><i /></button>
        </div>
      </div>
    </div>
  );
}

