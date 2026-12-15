import { useRef, useState, type KeyboardEvent, type PointerEvent as RPointer } from 'react';
import { show, type Param } from '../catalog';

const round = (v: number) => Math.round(Math.min(10, Math.max(0, v)) * 10) / 10;

/** A firmware-style knob: drag up and down, use the arrow keys, or double-click to reset. */
export function Knob({ param, value, set }: { param: Param; value: number; set: (v: number) => void }) {
  const from = useRef<{ y: number; v: number } | null>(null);
  const [live, setLive] = useState(false);
  const step = param.steps ? 10 / param.steps.length : 0.1;
  const drop = () => { from.current = null; setLive(false); };
  return (
    <div className={`knob${live ? ' live' : ''}${param.steps ? ' steps' : ''}`}>
      <span className="kname">{param.label}</span>
      <div className="dial" role="slider" tabIndex={0} title="Arraste para cima ou para baixo. Dois cliques voltam ao padrão."
        aria-label={param.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 10)} aria-valuetext={show(param, value)}
        onPointerDown={(e: RPointer<HTMLElement>) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = { y: e.clientY, v: value }; setLive(true); }}
        onPointerMove={(e) => { if (from.current) set(round(from.current.v + (from.current.y - e.clientY) / (e.shiftKey ? 80 : 18))); }}
        onPointerUp={drop} onPointerCancel={drop}
        onDoubleClick={() => set(param.def)}
        onKeyDown={(e: KeyboardEvent) => {
          const d: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: 1, PageDown: -1, Home: -10, End: 10 };
          if (!(e.key in d)) return;
          e.preventDefault(); e.stopPropagation();
          set(round(value + d[e.key]));
        }}>
        <svg viewBox="-50 -50 100 100" aria-hidden>
          {Array.from({ length: 11 }, (_, i) => <path key={i} d="M0-49V-43" transform={`rotate(${-150 + i * 30})`} className={i * 1 <= value + 0.01 ? 'lit' : ''} />)}
        </svg>
        <i className="cap" style={{ transform: `rotate(${-150 + value * 30}deg)` }} />
        <i className="shine" />
      </div>
      <output>{show(param, value)}</output>
    </div>
  );
}
