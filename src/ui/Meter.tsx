import { useEffect, useRef } from 'react';
import type { Engine } from '../audio/engine';
import { onPulse, scale } from './pulse';

/** Stereo output meter with a held peak: upright in the chain, lying down with the number in the transport. */
export function Meter({ engine, wide }: { engine: Engine; wide?: boolean }) {
  const box = useRef<HTMLSpanElement>(null), num = useRef<HTMLOutputElement>(null);
  useEffect(() => {
    const bars = [...box.current!.querySelectorAll<HTMLElement>('i')], top = [-99, -99], since = [0, 0];
    return onPulse(engine, (p) => {
      const now = performance.now();
      [p.lDb, p.rDb].forEach((d, i) => {
        if (d >= top[i]) { top[i] = d; since[i] = now; } else if (now - since[i] > 1200) top[i] = Math.max(d, top[i] - 0.6);
        bars[i].style.setProperty('--v', (i ? p.r : p.l).toFixed(3));
        bars[i].style.setProperty('--p', scale(top[i]).toFixed(3));
      });
      const t = Math.max(...top), text = t < -60 ? '−∞' : `${t < 0 ? '−' : ''}${Math.abs(t).toFixed(1).replace('.', ',')}`;
      if (num.current && num.current.textContent !== text) num.current.textContent = text;
    });
  }, [engine]);
  return <span className={`meter${wide ? ' wide' : ''}`} ref={box} title="Nível de saída, esquerda e direita"><span><i /><i /></span>{wide && <span className="db"><output ref={num} aria-live="off">−∞</output> dB</span>}</span>;
}
