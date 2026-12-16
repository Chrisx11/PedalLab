import { IrNode, fetchIr, fetchModel } from 'neural-amp-modeler-wasm';
import { ampDef, asset, WHAMMY, cabDef, highCut, law, lowCut, pedalDef, stepOf } from '../catalog';
import type { Amp, Cab, Knobs, Pedal } from '../state';
import { loadCapture, type Capture, type Nam } from './nam';
import { mineOf, ready as libraryReady } from '../library';
import LEVELS from './levels.json';
import { TRIM } from './trim';

/** One box in the chain: a way in, a way out, and its knobs. */
export interface Unit {
  input: AudioNode;
  output: AudioNode;
  set(p: Knobs, on?: boolean): void;
  /** Resolves once everything the last `set` asked for is loaded. */
  ready?(): Promise<void>;
  dispose(): void;
}
type Core = { in: AudioNode; out: AudioNode; set(p: Knobs): void; ready?(): Promise<void>; stop?(): void; active?: AudioParam };

export const db = (x: number) => Math.pow(10, x / 20);
/** 5 is unity, 10 is +12 dB, 0 is silence. */
const level = (v: number) => db((v - 5) * 2.4) * Math.min(1, v);
/** Custom files the person loads, kept in memory. */
export const custom: { ir: Record<string, AudioBuffer> } = { ir: {} };
/** Level correction, in dB, of the captures in src/captures.json (see `calibrate` in engine.ts). */
const levels = LEVELS as Record<string, number>;

const aims = new WeakMap<AudioParam, number>();
export const glide = (param: AudioParam, v: number, t = 0.015) => {
  if (aims.get(param) === v) return;
  aims.set(param, v);
  param.cancelScheduledValues(0);
  param.setTargetAtTime(v, 0, t);
};

const gain = (c: BaseAudioContext, v = 1) => new GainNode(c, { gain: v });
const bq = (c: BaseAudioContext, type: BiquadFilterType, frequency: number, g = 0, Q = 0.7) => new BiquadFilterNode(c, { type, frequency, gain: g, Q });
const line = (...n: (AudioNode | AudioParam)[]) => { for (let i = 1; i < n.length; i++) (n[i - 1] as AudioNode).connect(n[i] as AudioNode); };

/** Waveshaper whose curve covers ±8, so hot signals keep their shape. */
const RANGE = 8;
function clip(c: BaseAudioContext, f: (x: number) => number): [GainNode, WaveShaperNode] {
  const N = 4097, curve = new Float32Array(N);
  for (let i = 0; i < N; i++) curve[i] = f(((2 * i) / (N - 1) - 1) * RANGE);
  const pre = gain(c, 1 / RANGE), ws = new WaveShaperNode(c, { curve, oversample: '4x' });
  pre.connect(ws);
  return [pre, ws];
}
function lfo(c: BaseAudioContext, type: OscillatorType = 'sine') {
  const o = new OscillatorNode(c, { type });
  o.start();
  return o;
}

function roomIr(c: BaseAudioContext, seconds: number, early: number) {
  const n = Math.round(c.sampleRate * seconds), b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: c.sampleRate });
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1;
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n, k = 0.25 + 0.65 * t; // highs die first
      lp += (rnd() - lp) * (1 - k);
      d[i] = lp * Math.pow(10, -3 * t) * Math.min(1, i / (c.sampleRate * early));
    }
  }
  return b;
}
function shorten(b: AudioBuffer, amount: number) {
  const out = new AudioBuffer({ length: b.length, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate });
  for (let ch = 0; ch < b.numberOfChannels; ch++) {
    const s = b.getChannelData(ch), d = out.getChannelData(ch);
    for (let i = 0; i < s.length; i++) d[i] = s[i] * Math.exp((-i / s.length) * 9 * (1 - amount));
  }
  return out;
}

type Maker = (c: BaseAudioContext) => Core;

const compressor = (c: BaseAudioContext) => {
  const comp = new DynamicsCompressorNode(c, { knee: 8, ratio: 6, attack: 0.004, release: 0.18 });
  return { comp, out: gain(c) };
};

/** A worklet of public/engine/fx.js. */
const fx = (c: BaseAudioContext, name: string) => new AudioWorkletNode(c, `pedal-lab-${name}`);
/** Moves the pitch by a ratio: 2 is an octave up. */
const shifter = (c: BaseAudioContext) => { const n = fx(c, 'pitch'); return { n, ratio: n.parameters.get('ratio')! }; };
/** A convolver whose response is remade shortly after its knobs stop moving. */
function space(c: BaseAudioContext, make: (key: string) => AudioBuffer | Promise<AudioBuffer>) {
  const conv = new ConvolverNode(c);
  let key = '', timer = 0, dead = false, loading = Promise.resolve();
  const load = async (k: string) => { key = k; const b = await make(k); if (!dead && key === k) conv.buffer = b; };
  return {
    conv, ready: () => loading, stop: () => { dead = true; clearTimeout(timer); },
    to(k: string) { if (key === k) return; clearTimeout(timer); if (!key) loading = load(k); else timer = window.setTimeout(() => { loading = load(k); }, 120); },
  };
}

/** Circuit-style models for the gear without a free neural capture. */
const DSP: Record<string, Maker> = {
  wah2(c) {
    const f = bq(c, 'bandpass', 800, 0, 4.5), body = bq(c, 'lowpass', 300), g = gain(c), b = gain(c, 0.35), i = gain(c), o = gain(c), osc = lfo(c), d = gain(c, 0);
    line(i, f, g, o); line(i, body, b, o); line(osc, d, f.detune);
    return { in: i, out: o, stop: () => osc.stop(), set(p) {
      const r = p.hz ?? law.autoWahHz(p.auto);
      glide(f.frequency, r ? 850 : law.wahHz(p.pos), 0.02); glide(d.gain, r ? 1500 : 0); if (r) glide(osc.frequency, r);
      glide(g.gain, 3.2);
    } };
  },
  dyna(c) {
    const { comp, out } = compressor(c);
    line(comp, out);
    return { in: comp, out, set(p) { glide(comp.threshold, -22 - p.sens * 3.2); glide(comp.ratio, 4 + p.sens); glide(out.gain, level(p.output)); } };
  },
  cs3(c) {
    const { comp, out } = compressor(c), t = bq(c, 'highshelf', 2500);
    line(comp, t, out);
    return { in: comp, out, set(p) { glide(comp.threshold, -20 - p.sustain * 3.2); glide(comp.attack, 0.001 + p.attack * 0.006); glide(t.gain, (p.tone - 5) * 2); glide(out.gain, level(p.level)); } };
  },
  bd2(c) {
    const i = bq(c, 'highpass', 90), drive = gain(c), [a, a2] = clip(c, (x) => (x > 0 ? Math.tanh(x) : Math.tanh(x * 0.6) / 0.75)), mid = gain(c, 2.2), [b, b2] = clip(c, (x) => Math.tanh(x * 1.1)),
      dc = bq(c, 'highpass', 35), low = bq(c, 'lowshelf', 160, 3), t = bq(c, 'highshelf', 1600), o = gain(c);
    line(i, drive, a); line(a2, mid, b); line(b2, dc, low, t, o);
    return { in: i, out: o, set(p) { glide(drive.gain, db(2 + p.gain * 3.2)); glide(mid.gain, 1.2 + p.gain * 0.2); glide(t.gain, (p.tone - 5) * 2.4); glide(o.gain, level(p.level)); } };
  },
  rat(c) {
    const i = bq(c, 'highpass', 70), hump = bq(c, 'peaking', 1000, 7, 0.6), g = gain(c), [a, a2] = clip(c, (x) => Math.max(-1, Math.min(1, x * 1.6)) * 0.85 + Math.tanh(x) * 0.15), dc = bq(c, 'highpass', 30), f = bq(c, 'lowpass', 3000, 0, 0.3), o = gain(c);
    line(i, hump, g, a); line(a2, dc, f, o);
    return { in: i, out: o, set(p) { glide(g.gain, db(4 + p.dist * 4)); glide(f.frequency, 16000 * Math.pow(0.03, p.filter / 10)); glide(o.gain, level(p.volume)); } };
  },
  muff(c) {
    const soft = (x: number) => Math.tanh(x * 1.5), i = bq(c, 'highpass', 75), g = gain(c), [a, a2] = clip(c, soft), l1 = bq(c, 'lowpass', 2600), m = gain(c, 5), [b, b2] = clip(c, soft), l2 = bq(c, 'lowpass', 5000),
      lo = bq(c, 'lowpass', 420, 0, 0.1), hi = bq(c, 'highpass', 1100, 0, 0.1), gl = gain(c), gh = gain(c), o = gain(c);
    line(i, g, a); line(a2, l1, m, b); line(b2, l2); line(l2, lo, gl, o); line(l2, hi, gh, o);
    const out = gain(c); o.connect(out);
    return { in: i, out, set(p) { glide(g.gain, db(12 + p.sustain * 2.8)); glide(gl.gain, 1.2 * (1 - p.tone / 10) + 0.1); glide(gh.gain, 1.9 * (p.tone / 10) + 0.05); glide(out.gain, level(p.volume)); } };
  },
  ff(c) {
    const i = bq(c, 'highpass', 45), g = gain(c), [a, a2] = clip(c, (x) => (x > 0 ? Math.min(0.7, Math.tanh(x * 0.9)) : Math.tanh(x * 2.4))), m = gain(c, 1.6), [b, b2] = clip(c, (x) => Math.max(-0.95, Math.min(0.8, x * 1.3 + 0.1))), dc = bq(c, 'highpass', 40), l = bq(c, 'lowpass', 4800, 0, 0.5), o = gain(c);
    line(i, g, a); line(a2, m, b); line(b2, dc, l, o);
    return { in: i, out: o, set(p) { glide(g.gain, db(4 + p.fuzz * 4)); glide(o.gain, level(p.volume)); } };
  },
  mt2(c) {
    const i = bq(c, 'highpass', 160), pre = bq(c, 'peaking', 900, 10, 0.6), g = gain(c), [a, a2] = clip(c, (x) => Math.tanh(x * 1.6)), l = bq(c, 'lowpass', 4500), m = gain(c, 4), [b, b2] = clip(c, (x) => Math.tanh(x * 1.4)),
      lo = bq(c, 'peaking', 110, 9, 1), hump = bq(c, 'peaking', 4800, 5, 1), mid = bq(c, 'peaking', 850, 0, 0.8), hi = bq(c, 'highshelf', 4000), o = gain(c);
    line(i, pre, g, a); line(a2, l, m, b); line(b2, lo, hump, mid, hi, o);
    return { in: i, out: o, set(p) { glide(g.gain, db(8 + p.dist * 3.2)); glide(mid.gain, (p.mid - 5) * 3); glide(hi.gain, (p.high - 5) * 3 - 3); glide(o.gain, level(p.level)); } };
  },
  p90(c) {
    const i = gain(c), o = gain(c), fb = gain(c, 0.35), osc = lfo(c), d = gain(c, 1900), dry = gain(c, 0.6), wet = gain(c, 0.6), z = new DelayNode(c, { delayTime: 0, maxDelayTime: 0.01 });
    const ap = [0, 1, 2, 3].map(() => bq(c, 'allpass', 750, 0, 0.5));
    line(i, ...ap, wet, o); line(i, dry, o); line(ap[3], z, fb, ap[0]); osc.connect(d); ap.forEach((a) => d.connect(a.detune));
    return { in: i, out: o, stop: () => osc.stop(), set(p) { glide(osc.frequency, p.hz ?? law.phaseHz(p.speed)); } };
  },
  bf2(c) {
    const i = gain(c), o = gain(c, 0.72), f = fx(c, 'flanger'), set = (k: string, v: number) => f.parameters.get(k)!.setTargetAtTime(v, 0, 0.02);
    line(i, o); line(i, f, o);
    return { in: i, out: o, set(p) { set('ms', law.flangeMs(p.manual)); set('depth', p.depth / 10); set('rate', p.hz ?? law.flangeHz(p.rate)); set('res', p.res * 0.088); } };
  },
  oc2(c) {
    const i = gain(c), o = gain(c), one = shifter(c), two = shifter(c), l1 = bq(c, 'lowpass', 1100), l2 = bq(c, 'lowpass', 700), g1 = gain(c), g2 = gain(c), d = gain(c);
    one.ratio.value = 0.5; two.ratio.value = 0.25;
    line(i, d, o); line(i, one.n, l1, g1, o); line(i, two.n, l2, g2, o);
    return { in: i, out: o, set(p) { glide(g1.gain, p.oct1 * 0.15); glide(g2.gain, p.oct2 * 0.17); glide(d.gain, p.direct * 0.1); } };
  },
  whammy(c) {
    const i = gain(c), o = gain(c), s = shifter(c), wet = gain(c), dry = gain(c, 0);
    line(i, dry, o); line(i, s.n, wet, o);
    return { in: i, out: o, set(p) { s.ratio.setTargetAtTime(Math.pow(2, (WHAMMY[stepOf(p.mode, WHAMMY.length)] * p.pos) / 120), 0, 0.012); const m = (p.mix / 10) * (Math.PI / 2); glide(wet.gain, Math.sin(m)); glide(dry.gain, Math.cos(m)); } };
  },
  ce2(c) {
    const i = gain(c), o = gain(c), z = new DelayNode(c, { delayTime: 0.0075, maxDelayTime: 0.05 }), l = bq(c, 'lowpass', 7000), wet = gain(c, 0.62), dry = gain(c, 0.78), osc = lfo(c, 'triangle'), d = gain(c);
    line(i, dry, o); line(i, z, l, wet, o); line(osc, d, z.delayTime);
    return { in: i, out: o, stop: () => osc.stop(), set(p) { const r = p.hz ?? law.chorusHz(p.rate); glide(osc.frequency, r); glide(d.gain, (p.depth / 10) * Math.min(0.0045, 0.0032 / Math.sqrt(r))); } };
  },
  tr2(c) {
    const v = gain(c), osc = lfo(c, 'triangle'), ws = new WaveShaperNode(c), d = gain(c);
    line(osc, ws, d, v.gain);
    let wave = -1;
    return { in: v, out: v, stop: () => osc.stop(), set(p) {
      glide(osc.frequency, p.hz ?? law.tremHz(p.rate)); const dep = p.depth / 10; glide(v.gain, 1 - dep / 2); glide(d.gain, dep / 2);
      if (p.wave !== wave) { wave = p.wave; const k = 0.5 + Math.pow(wave / 10, 2) * 24, cv = new Float32Array(257); for (let j = 0; j < 257; j++) cv[j] = Math.tanh(k * (j / 128 - 1)) / Math.tanh(k); ws.curve = cv; }
    } };
  },
  cc(c) {
    const i = gain(c), o = gain(c), z = new DelayNode(c, { maxDelayTime: 2, delayTime: 0.4 }), l = bq(c, 'lowpass', 2100), h = bq(c, 'highpass', 110), fb = gain(c), wet = gain(c), osc = lfo(c), d = gain(c, 0.0006);
    osc.frequency.value = 0.7; line(i, o); line(i, z, l, h, wet, o); line(h, fb, z); line(osc, d, z.delayTime);
    return { in: i, out: o, stop: () => osc.stop(), set(p) { glide(z.delayTime, (p.ms ?? law.carbonMs(p.delay)) / 1000, 0.12); glide(fb.gain, p.regen * 0.096); glide(wet.gain, p.mix * 0.13); } };
  },
  dd3(c) {
    const i = gain(c), o = gain(c), z = new DelayNode(c, { maxDelayTime: 2, delayTime: 0.4 }), l = bq(c, 'lowpass', 8500), fb = gain(c), wet = gain(c);
    line(i, o); line(i, z, l, wet, o); line(l, fb, z);
    return { in: i, out: o, set(p) { glide(z.delayTime, (p.ms ?? law.dd3Ms(p.time, p.mode)) / 1000, 0.03); glide(fb.gain, p.fback * 0.092); glide(wet.gain, p.level * 0.1); } };
  },
  re201(c) {
    const i = gain(c), o = gain(c), z = [1 / 3, 1 / 2, 2 / 3, 1].map((k) => ({ k, n: new DelayNode(c, { maxDelayTime: 2, delayTime: 0.4 * k }), g: gain(c, 0) })), last = z[3],
      [pre, tape] = clip(c, (x) => Math.tanh(x * 1.4) / 1.4), hp = bq(c, 'highpass', 130), lp = bq(c, 'lowpass', 3200), fb = gain(c), heads = gain(c), wet = gain(c), wow = lfo(c), flutter = lfo(c), dw = gain(c, 0.0011), df = gain(c, 0.00012);
    wow.frequency.value = 0.55; flutter.frequency.value = 6.3;
    line(i, o); line(i, pre); line(tape, hp, lp);
    z.forEach((h) => { line(lp, h.n, h.g, heads); wow.connect(dw).connect(h.n.delayTime); flutter.connect(df).connect(h.n.delayTime); });
    line(last.n, fb, pre); line(heads, wet, o);
    return { in: i, out: o, stop: () => { wow.stop(); flutter.stop(); }, set(p) {
      const t = (p.ms ?? law.tapeMs(p.rate)) / 1000, on = [[3], [1, 3], [0, 2, 3]][stepOf(p.heads, 3)];
      // the motor takes a while to change speed, and bends the notes on the tape
      z.forEach((h, n) => { glide(h.n.delayTime, t * h.k, 0.2); glide(h.g.gain, on.includes(n) ? 1 / Math.sqrt(on.length) : 0); });
      glide(fb.gain, p.intensity * 0.094); glide(wet.gain, p.echo * 0.14);
    } };
  },
  dl4(c) {
    const i = gain(c), o = gain(c), mono = new GainNode(c, { channelCount: 1, channelCountMode: 'explicit' }), l = new DelayNode(c, { maxDelayTime: 2, delayTime: 0.4 }), r = new DelayNode(c, { maxDelayTime: 2, delayTime: 0.4 }), t = bq(c, 'lowpass', 5000), fb = gain(c), step = gain(c), both = new ChannelMergerNode(c, { numberOfInputs: 2 }), wet = gain(c);
    // one echo feeds the other, so each side rings every second repeat
    line(i, o); line(i, mono, l, t, step, r, fb, l); t.connect(both, 0, 0); r.connect(both, 0, 1); line(both, wet, o);
    return { in: i, out: o, set(p) { const s = (p.ms ?? law.pingMs(p.time)) / 1000; glide(l.delayTime, s, 0.05); glide(r.delayTime, s, 0.05); glide(step.gain, p.repeats * 0.093); glide(fb.gain, p.repeats * 0.093); glide(t.frequency, 900 * Math.pow(11, p.tone / 10)); glide(wet.gain, p.mix * 0.15); } };
  },
  bigsky(c) {
    const i = gain(c), o = gain(c), hp = bq(c, 'highpass', 180), s = space(c, (k) => roomIr(c, +k, 0.06)), t = bq(c, 'highshelf', 2500), wet = gain(c), up = shifter(c), h2 = bq(c, 'highpass', 350), l2 = bq(c, 'lowpass', 5200), z = new DelayNode(c, { maxDelayTime: 0.2, delayTime: 0.05 }), shim = gain(c, 0), soft = new WaveShaperNode(c, { curve: Float32Array.from({ length: 513 }, (_, n) => Math.tanh((n - 256) / 51.2) / 5) });
    up.ratio.value = 2;
    line(i, o); line(i, hp, s.conv, t, wet, o); line(s.conv, up.n, h2, l2, z, shim, soft, s.conv);
    return { in: i, out: o, ready: s.ready, stop: s.stop, set(p) { s.to((Math.round(law.skySeconds(p.decay) * 2) / 2).toFixed(1)); glide(t.gain, (p.tone - 5) * 2.4); glide(shim.gain, p.shimmer * 0.11 * Math.min(1, 5.25 / law.skySeconds(p.decay))); glide(wet.gain, p.mix * p.mix * 0.028); } };
  },
  rv2(c) {
    const i = gain(c), o = gain(c), t = bq(c, 'highshelf', 2500), h = bq(c, 'highpass', 150), wet = gain(c);
    const s = space(c, async (k) => {
      const [mode, time] = k.split(':').map(Number);
      return mode === 0 ? roomIr(c, 0.25 + time * 0.07, 0.002) : mode === 1 ? roomIr(c, 1 + time * 0.35, 0.02) : shorten(await fetchIr(c, asset(`ir/${mode === 2 ? 'plate' : 'spring'}.wav`)), 0.3 + time * 0.07);
    });
    line(i, o); line(i, h, s.conv, t, wet, o);
    return { in: i, out: o, ready: s.ready, stop: s.stop, set(p) {
      const mode = stepOf(p.mode, 4);
      s.to(`${mode}:${Math.round(p.time * 2) / 2}`);
      glide(t.gain, (p.eq - 5) * 2.4); glide(wet.gain, p.level * p.level * 0.028 * (mode === 3 ? 0.8 : 1));
    } };
  },
};

/** Knobs around a neural capture: input drive before it, EQ and level after it. */
const NAM_EQ: Record<string, (c: BaseAudioContext) => { eq: BiquadFilterNode[]; set(p: Knobs): number }> = {
  ts808: (c) => { const t = bq(c, 'highshelf', 1400); return { eq: [t], set: (p) => { glide(t.gain, (p.tone - 5) * 2.2); return p.drive; } }; },
  klon: (c) => { const t = bq(c, 'highshelf', 1200); return { eq: [t], set: (p) => { glide(t.gain, (p.treble - 5) * 2.2); return p.gain; } }; },
  sd1: (c) => { const t = bq(c, 'highshelf', 1400); return { eq: [t], set: (p) => { glide(t.gain, (p.tone - 5) * 2.2); return p.drive; } }; },
  ds1: (c) => { const t = bq(c, 'highshelf', 1100), l = bq(c, 'lowshelf', 300); return { eq: [t, l], set: (p) => { glide(t.gain, (p.tone - 5) * 2.2); glide(l.gain, (5 - p.tone) * 1.2); return p.dist; } }; },
  hm2b: (c) => { const l = bq(c, 'peaking', 110, 0, 0.8), h = bq(c, 'peaking', 1150, 0, 0.9); return { eq: [l, h], set: (p) => { glide(l.gain, (p.low - 5) * 2.4); glide(h.gain, (p.high - 5) * 2.4); return p.dist; } }; },
};
const OUT = (p: Knobs) => p.level ?? p.output ?? p.volume;
Object.assign(NAM_EQ, {
  // pedals whose first voice is our own model
  rat: (c) => { const t = bq(c, 'highshelf', 1200); return { eq: [t], set: (p) => { glide(t.gain, (4 - p.filter) * 2.4); return p.dist; } }; },
  muff: (c) => { const t = bq(c, 'highshelf', 900), l = bq(c, 'lowshelf', 300); return { eq: [t, l], set: (p) => { glide(t.gain, (p.tone - 5) * 2.2); glide(l.gain, (5 - p.tone) * 1.2); return p.sustain - 1; } }; },
  mt2: (c) => { const m = bq(c, 'peaking', 850, 0, 0.8), h = bq(c, 'highshelf', 4000); return { eq: [m, h], set: (p) => { glide(m.gain, (p.mid - 4) * 2.6); glide(h.gain, (p.high - 5) * 2.6); return p.dist - 1; } }; },
} satisfies typeof NAM_EQ);
/** The three knobs every other capture pedal has. */
const PLAIN: (typeof NAM_EQ)[string] = (c) => { const t = bq(c, 'highshelf', 1300); return { eq: [t], set: (p) => { glide(t.gain, (p.tone - 5) * 2.2); return p.gain; } }; };

/** The capture behind a pedal or amp. Null when it is one of the person's own and is not in this browser. */
async function source(id: string, voice: string, nam: string): Promise<{ json: string; trim: number } | null> {
  if (id !== 'custom') return { json: await fetchModel(asset(`nam/${nam}.nam`)), trim: levels[nam] ?? 0 };
  await libraryReady;
  const m = mineOf(voice);
  return m ? { json: m.json, trim: m.trim } : null;
}
/** Gain knob of a capture, 0–10: the trained knob when there is one, otherwise how hard the input is pushed. Returns the level to give back, in dB. */
function push(cap: Capture, v: number, back: number) {
  if (cap.drive) { glide(cap.drive, Math.min(1, Math.max(0, v / 10)), 0.03); return 0; }
  const d = (v - 5) * 3;
  glide(cap.inputGain, db(d) * (cap.gainIn ?? 1));
  return -d * back;
}

async function namPedal(engine: Nam, id: string, json: string): Promise<Core> {
  const c = engine.context, cap = await loadCapture(engine, json), tone = (NAM_EQ[id] ?? PLAIN)(c), o = gain(c);
  line(cap.node, ...tone.eq, o);
  return { in: cap.node, out: o, active: cap.active, stop: () => cap.dispose(), set(p) { const back = push(cap, tone.set(p), 0.45); glide(o.gain, level(OUT(p)) * db(back)); } };
}
/** Stands in for a capture that is not in this browser: the signal goes straight through. */
const wireOnly = (c: BaseAudioContext): Core => { const g = gain(c); return { in: g, out: g, set() {} }; };

export async function makePedal(engine: Nam, pedal: Pedal): Promise<Unit> {
  const c = engine.context, voices = pedalDef(pedal.id).voices, voice = voices.find((v) => v.id === pedal.voice), own = pedal.id === 'custom' || !!voice?.nam;
  const src = own ? await source(pedal.id, pedal.voice, voice?.nam ?? '') : null;
  const core = src ? await namPedal(engine, pedal.id, src.json) : own ? wireOnly(c) : DSP[pedal.id](c);
  // the first voice of the original pedals keeps its hand-measured level
  const fix = voice && voice === voices[0] && pedal.id in TRIM.pedal ? TRIM.pedal[pedal.id] : src?.trim ?? 0;
  // echoes and reverbs ring out when switched off: what closes is their input, not their output
  const tails = pedalDef(pedal.id).kind === 'Ambiência', i = gain(c), dry = gain(c, 0), send = gain(c, tails ? 0 : 1), wet = gain(c, tails ? 1 : 0), o = gain(c), trim = gain(c, db(fix));
  line(i, dry, o); line(i, send, core.in); line(core.out, trim, wet, o);
  return {
    input: i, output: o, ready: core.ready,
    set(p, on = true) {
      core.set(p); glide((tails ? send : wet).gain, on ? 1 : 0); glide(dry.gain, on ? 0 : 1);
      // once the bypass fade is over, a capture can stop computing
      core.active?.cancelScheduledValues(0); core.active?.setValueAtTime(on ? 1 : 0, on ? 0 : c.currentTime + 0.15);
    },
    dispose() { core.stop?.(); [i, dry, send, wet, o, trim].forEach((n) => n.disconnect()); },
  };
}

/** The amp's tone controls, as filters around the capture: type, frequency, gain, Q. */
export const ampEq = (p: Knobs): [BiquadFilterType, number, number, number][] => [
  ['lowshelf', 130, (p.bass - 5) * 2.2, 0.7], ['peaking', 620, (p.mid - 5) * 2, 0.7], ['highshelf', 2200, (p.treble - 5) * 2, 0.7], ['peaking', 4300, (p.presence - 5) * 1.6, 0.8],
];

export async function makeAmp(engine: Nam, amp: Amp): Promise<Unit> {
  const c = engine.context, voice = ampDef(amp.id).voices.find((v) => v.id === amp.voice), src = await source(amp.id, amp.voice, voice?.nam ?? '');
  if (!src) { const g = gain(c); return { input: g, output: g, set() {}, dispose: () => g.disconnect() }; }
  const cap = await loadCapture(engine, src.json);
  const eq = ampEq(amp.p).map(([type, f, , q]) => bq(c, type, f, 0, q)), o = gain(c), trim = db(TRIM.amp[voice?.nam ?? ''] ?? src.trim);
  line(cap.node, ...eq, o);
  return {
    input: cap.node, output: o,
    set(p) {
      const back = push(cap, p.gain, 0.5);
      ampEq(p).forEach(([, , g], i) => glide(eq[i].gain, g));
      glide(o.gain, level(p.master) * trim * db(back));
    },
    dispose() { cap.dispose(); o.disconnect(); },
  };
}

/** What moving the mic does, as filters: towards the edge it loses attack, towards the centre it gains, and from afar it loses the weight of being close. */
export const micEq = (p: Knobs): [BiquadFilterType, number, number, number][] => {
  const edge = Math.max(0, p.mic - 4) / 6, centre = Math.max(0, 4 - p.mic) / 4, far = p.dist / 10;
  return [['lowshelf', 170, edge * 1.5 - far * 5, 0.7], ['peaking', 3200, centre * 3.5 - edge * 4, 0.8], ['highshelf', 3800, centre * 2.5 - edge * 8 - far * 2.5, 0.7]];
};

export const cabBuffer = async (c: BaseAudioContext, cab: Cab, slot: string): Promise<AudioBuffer | null> =>
  cab.id === 'custom' ? custom.ir[slot] ?? null : fetchIr(c, asset(`ir/${cabDef(cab.id).irs.find((x) => x.id === cab.ir)!.file}.wav`));

export async function makeCab(c: BaseAudioContext, cab: Cab, slot: string): Promise<Unit> {
  const ir = new IrNode(c), hp = bq(c, 'highpass', 60), lp = bq(c, 'lowpass', 9000), o = gain(c), mic = micEq({ mic: 4, dist: 0 }).map(([type, f, g, q]) => bq(c, type, f, g, q));
  // from afar the room answers: the floor first, then the walls
  const room = [[0.0031, 0.5], [0.0087, 0.33], [0.0142, 0.26], [0.0229, 0.17]].map(([t, g]) => ({ z: new DelayNode(c, { maxDelayTime: 0.05, delayTime: t }), g: gain(c, 0), top: g })), dull = bq(c, 'lowpass', 3500);
  ir.load(await cabBuffer(c, cab, slot), { mix: 1 });
  ir.output.connect(hp); line(hp, lp, ...mic, o); line(mic[2], dull); room.forEach((r) => line(dull, r.z, r.g, o));
  return { input: ir.input, output: o, set(p) { micEq(p).forEach(([, , g], i) => glide(mic[i].gain, g)); room.forEach((r) => glide(r.g.gain, r.top * Math.pow(p.dist / 10, 1.3))); glide(hp.frequency, lowCut(p.low)); glide(lp.frequency, highCut(p.high)); glide(o.gain, level(p.level)); }, dispose() { ir.load(null); o.disconnect(); ir.output.disconnect(); } };
}
