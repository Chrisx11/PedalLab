import type { CSSProperties, ReactNode } from 'react';

/** Everything on a front is measured in the same unit: a pedal is about 100 units tall. `at` is x, y, width, height. */
export type At = [number, number, number, number];
/** A physical surface. `m` picks the material in style.css; `c` is its colour. */
export interface Box { at: At; c?: string; m: string; r?: string }
/** Knob shape and colour: `c` is the body or the disc on top, `tip` the pointer. */
export interface Cap { k: 'flute' | 'disc' | 'peg' | 'flat' | 'chicken' | 'metal' | 'clear'; c?: string; tip?: string }
export interface Foot { at: At; k: 'stomp' | 'pad' | 'square' | 'plate' | 'ghost' | 'push'; art?: ReactNode }
export interface Art {
  w: number; h: number;
  boxes: Box[];
  /** Lettering and graphics, as SVG children in the same units. */
  draw?: ReactNode;
  ink: string;
  /** One per knob, in the order of the parameters: centre, diameter and, optionally, how far below the centre its name is printed (negative: above). */
  knobs: [number, number, number, number?][];
  cap: Cap;
  /** Knobs that differ from the rest, by index. */
  caps?: Record<number, Cap>;
  ticks?: 'dots' | 'arc';
  /** Ink of the knob names, when it is not the general one. */
  label?: string;
  /** What the real unit prints next to each knob, when it differs from our name for it. */
  names?: string[];
  led?: [number, number, number?, string?];
  foots?: Foot[];
  /** Height of the jacks on the sides. */
  jacks?: [number, number, number];
}

const FONT = {
  sans: 'Archivo Variable', wide: 'Michroma', boss: 'Bruno Ace', squad: 'Squada One', lobster: 'Lobster', brush: 'Yesteryear', pen: 'Damion', swash: 'Norican', slab: 'Alfa Slab One',
  uncial: 'Uncial Antiqua', roman: 'Cinzel', didone: 'Abril Fatface', western: 'Holtwood One SC', cooper: 'Caprasimo', race: 'Racing Sans One', stencil: 'Black Ops One', anton: 'Anton',
  round: 'Righteous', gothic: 'New Rocker', deco: 'Baumans', orbit: 'Orbitron', oleo: 'Oleo Script', dots: 'Zen Dots', yellow: 'Yellowtail',
};
export type FontName = keyof typeof FONT;

/** A line of lettering. `len` forces its width, the way the real print measures; `b` thickens the stroke; `r` rotates and `k` slants it. */
export function T({ x, y, s, f = 'sans', a = 'middle', len, c, b, r, k, wt = 700, wd = 100, children }: { x: number; y: number; s: number; f?: FontName; a?: 'start' | 'middle' | 'end'; len?: number; c?: string; b?: number; r?: number; k?: number; wt?: number; wd?: number; children: ReactNode }) {
  const turn = [r && `rotate(${r} ${x} ${y})`, k && `translate(${x} ${y}) skewX(${k}) translate(${-x} ${-y})`].filter(Boolean).join(' ');
  return <text x={x} y={y} fontSize={s} textAnchor={a} textLength={len} lengthAdjust={len ? 'spacingAndGlyphs' : undefined} fill={c ?? 'currentColor'} stroke={b ? c ?? 'currentColor' : undefined} strokeWidth={b} transform={turn || undefined}
    style={{ fontFamily: `'${FONT[f]}'`, ...(f === 'sans' ? { fontWeight: wt, fontStretch: `${wd}%` } : {}) } as CSSProperties}>{children}</text>;
}
/** Outline or filled rectangle. */
export const R = ({ at: [x, y, w, h], r = 0, c = 'none', s, sw = 0.5 }: { at: At; r?: number; c?: string; s?: string; sw?: number }) => <rect x={x} y={y} width={w} height={h} rx={r} fill={c} stroke={s} strokeWidth={s ? sw : undefined} />;
/** Line drawing. */
export const D = ({ d, c = 'none', s, w = 0.5 }: { d: string; c?: string; s?: string; w?: number }) => <path d={d} fill={c} stroke={s} strokeWidth={s ? w : undefined} strokeLinecap="round" strokeLinejoin="round" />;

/** A name nobody measured beforehand (an imported capture): shrinks to the width there is, then is cut. */
export function Fit({ x, y, s, w, f = 'wide', children }: { x: number; y: number; s: number; w: number; f?: FontName; children: string }) {
  const each = f === 'wide' ? 0.76 : 0.6, size = Math.max(s * 0.42, Math.min(s, w / (children.length * each))), room = Math.floor(w / (size * each));
  return <T x={x} y={y} s={size} f={f}>{children.length > room ? `${children.slice(0, Math.max(1, room - 1)).trimEnd()}…` : children}</T>;
}

export const stomp = (x: number, y: number, s = 13): Foot => ({ at: [x - s / 2, y - s / 2, s, s], k: 'stomp' });
/** `n` centres evenly spread from a to b. */
export const spread = (n: number, a: number, b: number) => Array.from({ length: n }, (_, i) => (n === 1 ? (a + b) / 2 : a + ((b - a) * i) / (n - 1)));
export const BLACK: Cap = { k: 'flute', c: '#17181a', tip: '#fff' };
export const FLAT: Cap = { k: 'flat', c: '#1c1d20', tip: '#fff' };
