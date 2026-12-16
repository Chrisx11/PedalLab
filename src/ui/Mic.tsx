import type { PointerEvent as RPointer } from 'react';
import { MIC_PARAMS, show } from '../catalog';
import type { Knobs } from '../state';

const X0 = 62, X1 = 226, Y0 = 92, Y1 = 22; // where the tip of the mic may be: distance to the right, centre to edge upwards
const tenth = (v: number) => Math.round(Math.min(10, Math.max(0, v)) * 10) / 10;

/** The speaker cut in half, seen from the side, and a mic to drag: up goes to the edge of the cone, right goes away from it. */
export function MicPad({ p, set }: { p: Knobs; set: (v: { mic?: number; dist?: number }) => void }) {
  const x = X0 + (p.dist / 10) * (X1 - X0), y = Y0 + (p.mic / 10) * (Y1 - Y0);
  const put = (e: RPointer<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * 300, py = ((e.clientY - r.top) / r.height) * 110;
    set({ dist: tenth(((px - X0 - 8) / (X1 - X0)) * 10), mic: tenth(((py - Y0) / (Y1 - Y0)) * 10) });
  };
  return (
    <div className="mic" role="group" aria-label="Microfone">
      <svg viewBox="0 0 300 110" aria-hidden onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); put(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) put(e); }}>
        <path className="cone" d="M8 80h12v24H8zM20 80Q34 66 46 18M46 18v-6h6v10" /><path className="dome" d="M20 80Q38 82 38 104" />
        <path className="axis" d="M44 104H292" />
        <g transform={`translate(${x} ${y})`}><rect className="head" x={0} y={-8} width={15} height={16} rx={4} /><path className="body" d="M15-6.500 58-4.500V4.500L15 6.500z" /><path className="cable" d="M58 0H300" /></g>
      </svg>
      {MIC_PARAMS.map((q) => <label key={q.id} htmlFor={`mic-${q.id}`}><span>{q.label}</span><input id={`mic-${q.id}`} type="range" min={0} max={10} step={0.1} value={p[q.id]} aria-valuetext={show(q, p[q.id])} onChange={(e) => set({ [q.id]: +e.target.value })} onDoubleClick={() => set({ [q.id]: q.def })} /><output>{show(q, p[q.id])}</output></label>)}
    </div>
  );
}
