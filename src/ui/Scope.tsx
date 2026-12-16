import { useEffect, useRef, useState } from 'react';
import { highCut, law, lowCut, stepOf } from '../catalog';
import type { Tag } from '../looks';
import { isSlot, type Cab, type Knobs, type Rig } from '../state';
import { ampEq, cabBuffer, micEq } from '../audio/units';
import type { Engine } from '../audio/engine';

/** What the little screen draws along with the live signal. Curves use the same numbers as the sound engine. */
type View =
  | { kind: 'freq'; db: (f: number) => number; range: [number, number]; label: string }
  | { kind: 'taps'; taps: [number, number][]; span: number; label: string }
  | { kind: 'tail'; seconds: number; wet: number; label: string }
  | { kind: 'lfo'; y: (t: number) => number; label: string }
  | { kind: 'curve'; out: (d: number) => number; label: string }
  | { kind: 'wave'; label: string };
type Filter = [BiquadFilterType, number, number, number];

const FMIN = 40, FMAX = 16000, N = 160;
const freqs = Float32Array.from({ length: N }, (_, i) => FMIN * Math.pow(FMAX / FMIN, i / (N - 1)));
const slotOf = (f: number) => Math.max(0, Math.min(N - 1, Math.round((Math.log(f / FMIN) / Math.log(FMAX / FMIN)) * (N - 1))));
const lab = new OfflineAudioContext(1, 1, 48000);
/** Summed response of a row of filters, in dB. */
function response(filters: Filter[]) {
  const sum = new Float32Array(N), mag = new Float32Array(N), ph = new Float32Array(N);
  for (const [type, frequency, gain, Q] of filters) {
    new BiquadFilterNode(lab, { type, frequency, gain, Q }).getFrequencyResponse(freqs, mag, ph);
    mag.forEach((m, i) => { sum[i] += 20 * Math.log10(m + 1e-6); });
  }
  return (f: number) => sum[slotOf(f)];
}
/** Smoothed spectrum of an impulse response at our frequencies, peak at 0 dB. */
function spectrum(b: AudioBuffer) {
  const d = b.getChannelData(0).subarray(0, 4096);
  const out = freqs.map((f) => {
    const w = (2 * Math.PI * f) / b.sampleRate, cr = Math.cos(w), ci = Math.sin(w);
    let re = 0, im = 0, c = 1, s = 0;
    for (const v of d) { re += v * c; im += v * s; const t = c * cr - s * ci; s = s * cr + c * ci; c = t; }
    return 10 * Math.log10(re * re + im * im + 1e-12);
  });
  const smooth = out.map((_, i) => { const w = out.subarray(Math.max(0, i - 2), i + 3); return w.reduce((a, v) => a + v, 0) / w.length; }), top = Math.max(...smooth);
  return smooth.map((v) => v - top);
}
const num = (v: number, unit: string) => `${v.toFixed(1).replace('.', ',')} ${unit}`;

function viewOf(tag: Tag, id: string, p: Knobs, gate: number, ir: Float32Array | null): View {
  switch (tag) {
    case 'NR': { const t = -70 + gate * 4; return { kind: 'curve', out: (d) => (gate >= 0.1 && d < t ? -200 : d), label: gate < 0.1 ? 'Sem corte' : `Abre em ${Math.round(t)} dB` }; }
    case 'CMP': { if (!('sens' in p || 'sustain' in p)) return { kind: 'wave', label: 'Onda na saída do pedal' }; const t = id === 'dyna' ? -22 - p.sens * 3.2 : -20 - p.sustain * 3.2, r = id === 'dyna' ? 4 + p.sens : 6; return { kind: 'curve', out: (d) => (d < t ? d : t + (d - t) / r), label: `Comprime acima de ${Math.round(t)} dB` }; }
    case 'WAH': return { kind: 'freq', db: response([['bandpass', law.wahHz(p.pos), 0, 4.5]]), range: [-30, 6], label: p.hz ?? law.autoWahHz(p.auto) ? `Vai e vem a ${num(p.hz ?? law.autoWahHz(p.auto), 'Hz')}` : `Pico em ${Math.round(law.wahHz(p.pos))} Hz` };
    case 'AMP': return { kind: 'freq', db: response(ampEq(p)), range: [-16, 16], label: 'Equalização e espectro' };
    case 'CAB': { const cut = response([['highpass', lowCut(p.low), 0, 0.7], ['lowpass', highCut(p.high), 0, 0.7], ...micEq(p)]); return { kind: 'freq', db: (f) => cut(f) + (ir ? ir[slotOf(f)] : 0), range: [-42, 6], label: 'Resposta do falante' }; }
    case 'DLY': {
      const [own, fb, wet] = id === 'cc' ? [law.carbonMs(p.delay), p.regen * 0.096, p.mix * 0.13] : id === 're201' ? [law.tapeMs(p.rate), p.intensity * 0.094, p.echo * 0.14] : id === 'dl4' ? [law.pingMs(p.time), p.repeats * 0.093, p.mix * 0.15] : [law.dd3Ms(p.time, p.mode), p.fback * 0.092, p.level * 0.1];
      const t = p.ms ?? own, span = Math.max(400, t * 6);
      return { kind: 'taps', taps: Array.from({ length: 40 }, (_, i): [number, number] => [t * (i + 1), wet * Math.pow(fb, i)]).filter(([x, a]) => x <= span && a > 0.01), span, label: `Repete a cada ${Math.round(t)} ms` };
    }
    case 'RVB': { if (id === 'bigsky') return { kind: 'tail', seconds: law.skySeconds(p.decay), wet: Math.min(1, 0.15 + p.mix * 0.085), label: `Cauda de ${num(law.skySeconds(p.decay), 's')}${p.shimmer >= 0.1 ? ', com oitava' : ''}` }; const m = stepOf(p.mode, 4), s = m === 0 ? 0.25 + p.time * 0.07 : m === 1 ? 1 + p.time * 0.35 : 2.4 * (0.3 + p.time * 0.07); return { kind: 'tail', seconds: s, wet: Math.min(1, 0.15 + p.level * 0.085), label: m < 2 ? `Cauda de ${num(s, 's')}` : 'Cauda' }; }
    case 'MOD': {
      const tri = (x: number) => (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * x));
      if (id === 'tr2') { const r = p.hz ?? law.tremHz(p.rate), k = 0.5 + Math.pow(p.wave / 10, 2) * 24, d = p.depth / 10; return { kind: 'lfo', y: (t) => 1 - d / 2 + (d / 2) * (Math.tanh(k * tri(r * t)) / Math.tanh(k)), label: `Balanço de ${num(r, 'Hz')}` }; }
      const ce = id === 'ce2' || id === 'bf2', r = p.hz ?? (id === 'bf2' ? law.flangeHz(p.rate) : ce ? law.chorusHz(p.rate) : law.phaseHz(p.speed)), d = ce ? p.depth / 10 : 1;
      return { kind: 'lfo', y: (t) => 0.5 + 0.45 * d * (ce ? tri(r * t) : Math.sin(2 * Math.PI * r * t)), label: `Balanço de ${num(r, 'Hz')}` };
    }
    default: return { kind: 'wave', label: 'Onda na saída do pedal' };
  }
}

export function Scope({ engine, tag, id, sel, p, rig }: { engine: Engine; tag: Tag; id: string; sel: string; p: Knobs; rig: Rig }) {
  const canvas = useRef<HTMLCanvasElement>(null), [ir, setIr] = useState<Float32Array | null>(null);
  const cab = isSlot(sel) && tag === 'CAB' ? (rig[sel] as Cab) : null;
  useEffect(() => {
    let live = true;
    if (cab) cabBuffer(engine.ctx, cab, sel).then((b) => live && setIr(b && spectrum(b))).catch(() => live && setIr(null));
    return () => { live = false; };
  }, [engine, sel, cab?.id, cab?.ir]);
  useEffect(() => { engine.listen(sel); }, [engine, sel, id]);

  const view = viewOf(tag, id, p, rig.gate, ir), latest = useRef(view);
  latest.current = view;
  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d')!, a = engine.probe;
    const wave = new Float32Array(a.fftSize), spec = new Float32Array(a.frequencyBinCount), soft = new Float32Array(N), bin = engine.ctx.sampleRate / a.fftSize;
    const LINE = '#8db8ff', FAINT = '#8db8ff38';
    let raf = 0, loud = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const dpr = devicePixelRatio, W = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr), v = latest.current;
      if (!W || !H) return;
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round';
      const pad = 5 * dpr, yOf = (u: number) => H - pad - u * (H - 2 * pad);
      const trace = (y: (t: number) => number, n: number, color: string, width: number) => {
        g.beginPath();
        for (let i = 0; i <= n; i++) g.lineTo((i / n) * W, y(i / n));
        g.strokeStyle = color; g.lineWidth = width * dpr; g.stroke();
      };
      if (v.kind === 'freq') {
        g.fillStyle = '#ffffff14';
        for (const f of [100, 1000, 10000]) g.fillRect(Math.round((slotOf(f) / (N - 1)) * W), 0, dpr, H);
        a.getFloatFrequencyData(spec);
        g.beginPath(); g.moveTo(0, H);
        freqs.forEach((f, i) => {
          const lo = Math.max(1, Math.floor(f / 1.02 / bin)), hi = Math.max(lo, Math.ceil((f * 1.02) / bin));
          let m = -120; for (let k = lo; k <= hi; k++) m = Math.max(m, spec[k]);
          soft[i] += (Math.max(0, Math.min(1, (m + 3 * Math.log2(f / 200) + 92) / 72)) - soft[i]) * 0.35;
          g.lineTo((i / (N - 1)) * W, yOf(soft[i]));
        });
        g.lineTo(W, H); g.closePath(); g.fillStyle = FAINT; g.fill();
        const [lo, hi] = v.range;
        trace((t) => yOf(Math.max(-0.1, Math.min(1.1, (v.db(FMIN * Math.pow(FMAX / FMIN, t)) - lo) / (hi - lo)))), 200, LINE, 2);
        return;
      }
      // oscilloscope: start at an upward zero crossing so the wave stands still
      a.getFloatTimeDomainData(wave);
      let pk = 0; for (const x of wave) pk = Math.max(pk, Math.abs(x));
      loud = Math.max(pk, loud * 0.97);
      let s = 0; while (s < 2000 && !(wave[s] <= 0 && wave[s + 1] > 0)) s++;
      const k = (0.42 * H) / Math.max(0.03, loud), main = v.kind === 'wave';
      trace((t) => H / 2 - wave[s + Math.round(t * 1400)] * k, 350, main ? LINE : FAINT, main ? 2 : 1.3);

      if (v.kind === 'taps') for (const [t, amp] of [[0, 1], ...v.taps]) {
        const h = Math.max(dpr * 2, Math.min(1, amp) * (H - 2 * pad));
        g.fillStyle = t ? LINE : '#ffffffc0'; g.beginPath(); g.roundRect(pad + (t / v.span) * (W - 3 * pad), H - pad - h, 4 * dpr, h, 2 * dpr); g.fill();
      } else if (v.kind === 'tail') {
        const bars = Math.floor(W / (4 * dpr));
        let seed = 5;
        g.fillStyle = LINE;
        for (let i = 0; i < bars; i++) {
          seed = (seed * 16807) % 2147483647;
          const h = v.wet * Math.pow(10, (-3 * (i / bars) * 5) / v.seconds) * (0.55 + (0.45 * seed) / 2147483647) * (H - 2 * pad);
          if (h > dpr) g.fillRect(i * 4 * dpr, (H - h) / 2, 2 * dpr, h);
        }
      } else if (v.kind === 'lfo') trace((t) => yOf(0.06 + 0.88 * v.y(t * 2)), 400, LINE, 2);
      else if (v.kind === 'curve') { trace((t) => yOf(t), 1, '#ffffff30', 1); trace((t) => yOf(Math.max(-0.1, (v.out(-72 + t * 72) + 72) / 72)), 240, LINE, 2); }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [engine]);
  return <figure className="scope"><canvas ref={canvas} aria-hidden /><figcaption>{view.label}</figcaption></figure>;
}
