import { LiveInput } from 'neural-amp-modeler-wasm';
import { AMPS, PEDALS, asset } from '../catalog';
import { isSlot, itemsOf, pedalsOf, type Item, type Pedal, type Rig, type Slot } from '../state';
import { toWav } from './wav';
import { mineOf } from '../library';
import { FLAT, eqFilters, heard, type Eq, type Globals, type Tempo } from '../global';
import { TRIM } from './trim';
import { attach, runCapture, type Nam } from './nam';
import { db, glide, makeAmp, makeCab, makePedal, type Unit } from './units';

export type Status = 'idle' | 'loading' | 'ready' | 'error';

/** Names one setting of one model; an imported capture changes name when it arrives or leaves. */
const variant = (x: { id: string; voice: string }) => `${x.id}:${x.voice}:${x.id === 'custom' && mineOf(x.voice) ? 1 : 0}`;
/** A pedal keeps its uid when its model is swapped, so the sound unit is keyed by both. */
const pk = (p: Pedal) => `${p.uid}:${variant(p)}`;
/** Sound-unit key of each amp and cab in the chain. */
type Keys = Partial<Record<Slot, string>>;

/** How to build every unit the rig needs. */
function makers(nam: Nam, r: Rig, k: Keys) {
  const need = new Map<string, () => Promise<Unit>>(), c = nam.context;
  pedalsOf(r).forEach((p) => need.set(pk(p), () => makePedal(nam, p)));
  for (const s of ['ampA', 'ampB'] as const) if (k[s]) need.set(k[s], () => makeAmp(nam, r[s]));
  for (const s of ['cabA', 'cabB'] as const) if (k[s]) need.set(k[s], () => makeCab(c, r[s], s));
  return need;
}

/** Connect the units in the order of the rig's signal line. Returns the extra nodes it made. */
function wire(c: BaseAudioContext, r: Rig, k: Keys, u: (key: string) => Unit, gate: AudioNode, bus: AudioNode) {
  const wires: AudioNode[] = [];
  const run = (from: AudioNode, items: Item[]) => items.reduce((n, x) => { const it = u(isSlot(x) ? k[x]! : pk(x)); n.connect(it.input); return it.output; }, from);
  const pan = (from: AudioNode, x: number) => { const p = new StereoPannerNode(c, { pan: x }); from.connect(p); wires.push(p); return p; };
  let out = run(gate, r.pre);
  if (r.split) {
    const mix = new GainNode(c); wires.push(mix);
    pan(run(out, r.a), -0.8).connect(mix);
    pan(run(out, r.b), 0.8).connect(mix);
    out = run(mix, r.post);
  }
  out.connect(bus);
  return wires;
}

function turnKnobs(r: Rig, k: Keys, units: Map<string, Unit>, tempo: Tempo, gate?: AudioWorkletNode) {
  pedalsOf(r).forEach((p) => units.get(pk(p))?.set(heard(p, tempo), p.on));
  for (const s of Object.keys(k) as Slot[]) units.get(k[s]!)?.set(r[s].p);
  if (gate) gate.parameters.get('threshold')!.value = r.gate < 0.1 ? 0 : db(-70 + r.gate * 4);
}
const makeGate = (c: BaseAudioContext) => new AudioWorkletNode(c, 'pedal-lab-gate', { outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit' });

/** The global equalizer, after everything else in the rig. */
function makeEq(c: BaseAudioContext, eq: Eq) {
  const f = eqFilters(eq).map((o) => new BiquadFilterNode(c, o)), out = new GainNode(c, { gain: eq.on ? db(eq.out) : 1 });
  f.forEach((n, i) => n.connect(f[i + 1] ?? out));
  return {
    input: f[0], output: out,
    set(e: Eq) {
      eqFilters(e).forEach((o, i) => { glide(f[i].frequency, o.frequency, 0.02); glide(f[i].gain, o.gain, 0.02); glide(f[i].Q, o.Q, 0.02); });
      glide(out.gain, e.on ? db(e.out) : 1, 0.02);
    },
  };
}

/** Output ceiling for the attacks the limiter is too slow to catch: untouched up to −2 dB, then bends and never passes −0.3 dB. */
const RANGE = 8; // a WaveShaper only reads −1…1, so the signal goes in divided by this
const ceilingCurve = () => {
  const knee = db(-2), room = db(-0.3) - knee, n = 8192;
  return Float32Array.from({ length: 2 * n + 1 }, (_, i) => { const x = ((i - n) / n) * RANGE, a = Math.abs(x); return a <= knee ? x : Math.sign(x) * (knee + room * Math.tanh((a - knee) / room)); });
};

/** Owns the AudioContext and keeps the Web Audio graph equal to the rig on screen. */
export class Engine {
  ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 });
  private source = new GainNode(this.ctx);
  private bus = new GainNode(this.ctx); // everything after the last cabinet
  private eq = makeEq(this.ctx, FLAT);
  private globals: Globals = { eq: FLAT, tempo: { on: false, bpm: 120 } };
  /** Listens to the output of the equalizer. */
  readonly after = new AnalyserNode(this.ctx, { fftSize: 4096, smoothingTimeConstant: 0.75 });
  private dry = new GainNode(this.ctx, { gain: 0 }); // the raw guitar, for A/B
  private master = new GainNode(this.ctx, { gain: 0.7 });
  private limiter = new DynamicsCompressorNode(this.ctx, { threshold: -4, knee: 3, ratio: 20, attack: 0.002, release: 0.12 });
  private ceiling = new WaveShaperNode(this.ctx, { curve: ceilingCurve() });
  readonly meter = new AnalyserNode(this.ctx, { fftSize: 2048 });
  /** Left and right of the output, for the meters. */
  readonly sides = [0, 1].map(() => new AnalyserNode(this.ctx, { fftSize: 2048 }));
  /** Listens to the output of the module being edited. */
  readonly probe = new AnalyserNode(this.ctx, { fftSize: 4096, smoothingTimeConstant: 0.75 });
  private probed: AudioNode | null = null;
  private probeId = '';
  readonly tuner = new AnalyserNode(this.ctx, { fftSize: 4096 });
  private gate!: AudioWorkletNode;
  private nam = attach(this.ctx);
  private units = new Map<string, Unit>();
  private wires: AudioNode[] = [];
  private rig!: Rig;
  private shape = '';
  private queue: Promise<void>;
  private buffers = new Map<string, AudioBuffer>();
  private node: AudioBufferSourceNode | null = null;
  private startedAt = 0;
  private live: LiveInput | null = null;
  private customRev = 0;
  buffer: AudioBuffer | null = null;
  playing = false;
  onStatus: (s: Status, detail?: string) => void = () => {};

  constructor() {
    this.bus.connect(this.eq.input);
    this.eq.output.connect(this.master);
    this.eq.output.connect(this.after);
    this.dry.connect(this.master);
    this.master.connect(this.limiter).connect(new GainNode(this.ctx, { gain: 1 / RANGE })).connect(this.ceiling).connect(this.meter).connect(this.ctx.destination);
    const split = new ChannelSplitterNode(this.ctx, { numberOfOutputs: 2 });
    this.ceiling.connect(split);
    this.sides.forEach((a, i) => split.connect(a, i));
    this.source.connect(this.dry);
    this.source.connect(this.tuner);
    this.queue = this.boot();
  }

  private async boot() {
    try {
      await this.ctx.audioWorklet.addModule(asset('engine/gate.js'));
      this.gate = makeGate(this.ctx);
      this.source.connect(this.gate);
    } catch (e) { this.onStatus('error', String(e)); throw e; }
  }

  /** Bring the sound in line with the rig. Knobs apply at once; structure changes rebuild the wiring. */
  sync(rig: Rig) {
    this.rig = rig;
    const shape = this.shapeOf(rig);
    if (shape === this.shape) return this.applyKnobs();
    this.shape = shape;
    this.onStatus('loading');
    this.queue = this.queue.then(() => (shape === this.shape ? this.rebuild() : undefined)).catch((e) => { console.error(e); this.onStatus('error', String(e?.message ?? e)); });
  }
  /** Equalizer and tempo, which no patch changes. */
  setGlobals(g: Globals) {
    const pace = g.tempo !== this.globals.tempo;
    this.globals = g;
    this.eq.set(g.eq);
    if (pace && this.rig && this.gate) this.applyKnobs();
  }
  /** A custom IR was replaced: reload it. */
  refreshCustom() { this.customRev++; this.sync(this.rig); }
  /** The person's captures changed: units that were waiting for one can load it now. */
  refreshLibrary() { if (this.rig) this.sync(this.rig); }

  private keys(r: Rig): Keys {
    return Object.fromEntries(itemsOf(r).filter(isSlot).map((s) => {
      const x = r[s];
      return [s, 'voice' in x ? `${s}:${variant(x)}` : `${s}:${x.id}:${x.ir}:${x.id === 'custom' ? this.customRev : 0}`];
    }));
  }
  /** Everything that needs new wiring when it changes. */
  private shapeOf(r: Rig) {
    const k = this.keys(r), line = (l: Item[]) => l.map((x) => (isSlot(x) ? k[x] : pk(x)));
    return JSON.stringify([r.split, line(r.pre), line(r.a), line(r.b), line(r.post)]);
  }

  private async rebuild() {
    const r = this.rig, k = this.keys(r), need = makers(this.nam, r, k);
    // load first, so the old sound keeps playing meanwhile
    for (const [key, make] of need) if (!this.units.has(key)) this.units.set(key, await make());
    if (this.shapeOf(r) !== this.shapeOf(this.rig)) return; // a newer structure is already queued

    const running = this.ctx.state === 'running';
    this.bus.gain.setTargetAtTime(0, 0, 0.008);
    if (running) await new Promise((f) => setTimeout(f, 45));
    this.gate.disconnect();
    this.wires.forEach((w) => w.disconnect());
    this.units.forEach((u) => u.output.disconnect());
    this.wires = [];

    this.wires = wire(this.ctx, r, k, (key) => this.units.get(key)!, this.gate, this.bus);
    this.units.forEach((unit, key) => { if (!need.has(key)) { unit.dispose(); this.units.delete(key); } });
    this.applyKnobs();
    this.probed = null; // its wires went with the old graph
    this.listen(this.probeId);
    this.bus.gain.cancelScheduledValues(0);
    this.bus.gain.setTargetAtTime(this.bypass ? 0 : 1, 0, 0.02);
    this.onStatus('ready');
  }
  /** Point the probe at a module: 'gate', an amp or cab slot, or a pedal's uid. */
  listen(id: string) {
    this.probeId = id;
    if (!this.rig || !this.gate) return;
    const key = isSlot(id) ? this.keys(this.rig)[id] : [...this.units.keys()].find((k) => k.startsWith(`${id}:`));
    const node = id === 'gate' ? this.gate : (key && this.units.get(key)?.output) || null;
    if (node === this.probed) return;
    try { this.probed?.disconnect(this.probe); } catch { /* already unplugged by a rebuild */ }
    node?.connect(this.probe);
    this.probed = node;
  }

  private applyKnobs() {
    turnKnobs(this.rig, this.keys(this.rig), this.units, this.globals.tempo, this.gate);
  }

  bypass = false;
  /** Hear the bare guitar instead of the rig. */
  setBypass(on: boolean) {
    this.bypass = on;
    this.bus.gain.setTargetAtTime(on ? 0 : 1, 0, 0.015);
    this.dry.gain.setTargetAtTime(on ? db(9) : 0, 0, 0.015);
  }
  setVolume(v: number) { this.master.gain.setTargetAtTime(v * v * 1.4, 0, 0.015); }

  // ——— guitar: riffs, files, live input ———
  async loadRiff(id: string) {
    if (!this.buffers.has(id)) this.buffers.set(id, await this.ctx.decodeAudioData(await (await fetch(asset(`riffs/${id}.wav`))).arrayBuffer()));
    return this.buffers.get(id)!;
  }
  async addFile(id: string, file: File) {
    const b = await this.ctx.decodeAudioData(await file.arrayBuffer());
    // mix to mono and level it like the built-in riffs (−28 dB RMS)
    const m = new AudioBuffer({ length: b.length, sampleRate: b.sampleRate, numberOfChannels: 1 }), d = m.getChannelData(0);
    for (let c = 0; c < b.numberOfChannels; c++) { const s = b.getChannelData(c); for (let i = 0; i < s.length; i++) d[i] += s[i] / b.numberOfChannels; }
    let sum = 0, peak = 0; for (const x of d) { sum += x * x; peak = Math.max(peak, Math.abs(x)); }
    const g = Math.min(db(-28) / Math.max(1e-6, Math.sqrt(sum / d.length)), 0.7 / Math.max(1e-6, peak)); for (let i = 0; i < d.length; i++) d[i] *= g;
    this.buffers.set(id, m);
  }
  async select(id: string) {
    const b = await this.loadRiff(id);
    this.buffer = b;
    if (this.playing) this.start(0);
    return b;
  }
  private start(offset: number) {
    this.halt();
    if (!this.buffer) return;
    const fade = new GainNode(this.ctx, { gain: 0 });
    this.node = new AudioBufferSourceNode(this.ctx, { buffer: this.buffer, loop: true });
    this.node.connect(fade).connect(this.source);
    fade.gain.setTargetAtTime(1, 0, 0.004);
    this.node.start(0, offset);
    this.startedAt = this.ctx.currentTime - offset;
    this.playing = true;
  }
  private halt() { if (this.node) { this.node.stop(); this.node.disconnect(); this.node = null; } }
  async play(offset = this.paused) { this.closeLive(); await this.ctx.resume(); this.start(offset); }
  private paused = 0;
  pause() { this.paused = this.position; this.halt(); this.playing = false; }
  seek(t: number) { this.paused = t; if (this.playing) this.start(t); }
  rewind() { this.paused = 0; }
  get position() { return !this.buffer ? 0 : this.playing ? (this.ctx.currentTime - this.startedAt) % this.buffer.duration : Math.min(this.paused, this.buffer.duration); }

  async openLive(deviceId?: string) {
    if (this.playing) this.pause();
    await this.ctx.resume();
    this.closeLive();
    this.live = await LiveInput.open(this.ctx, deviceId ? { deviceId } : {});
    this.live.output.connect(this.source);
    return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');
  }
  closeLive() { if (!this.live) return; this.live.output.disconnect(); this.live.close(); this.live = null; }
  setLiveGain(v: number) { this.live?.setGainDb(v); }

  // ——— taking the sound home ———
  /** Run the current riff through the rig faster than real time, echoes included. Ignores the volume slider and the A/B switch. */
  async render(onProgress: (f: number) => void): Promise<Blob> {
    const r = this.rig, k = this.keys(r), src = this.buffer;
    if (!src) throw new Error('nenhum áudio carregado');
    const sr = 48000, lead = 1, tail = 8, total = lead + src.duration + tail; // the lead lets knobs and filters settle
    const c = new OfflineAudioContext(2, Math.ceil(total * sr), sr), units = new Map<string, Unit>();
    const nam = attach(c);
    await c.audioWorklet.addModule(asset('engine/gate.js'));
    let timer = 0;
    try {
      for (const [key, make] of makers(nam, r, k)) units.set(key, await make());
      const gate = makeGate(c), s = new AudioBufferSourceNode(c, { buffer: src });
      s.connect(gate);
      const eq = makeEq(c, this.globals.eq);
      eq.output.connect(c.destination);
      wire(c, r, k, (key) => units.get(key)!, gate, eq.input);
      turnKnobs(r, k, units, this.globals.tempo, gate);
      await Promise.all([...units.values()].map((u) => u.ready?.()));
      s.start(lead);
      timer = window.setInterval(() => onProgress(Math.min(0.99, c.currentTime / total)), 200);
      const out = await c.startRendering();
      return toWav([0, 1].map((ch) => out.getChannelData(ch).subarray(lead * sr)), sr);
    } finally { clearInterval(timer); units.forEach((u) => u.dispose()); }
  }

  private rec: { node: AudioWorkletNode; blocks: Float32Array[][]; end: Promise<void> } | null = null;
  /** Record what leaves the rig, for playing live. */
  async startRecording() {
    await this.ctx.audioWorklet.addModule(asset('engine/recorder.js'));
    const node = new AudioWorkletNode(this.ctx, 'pedal-lab-recorder', { channelCount: 2, channelCountMode: 'explicit' }), blocks: Float32Array[][] = [];
    const end = new Promise<void>((done) => { node.port.onmessage = (e) => (e.data === 'end' ? done() : void blocks.push(e.data)); });
    this.eq.output.connect(node).connect(this.ctx.destination);
    this.rec = { node, blocks, end };
  }
  async stopRecording(): Promise<Blob> {
    const { node, blocks, end } = this.rec!;
    this.rec = null;
    node.port.postMessage('stop');
    await end;
    this.eq.output.disconnect(node); node.disconnect();
    const n = blocks.reduce((s, b) => s + b[0].length, 0);
    return toWav([0, 1].map((ch) => { const d = new Float32Array(n); let at = 0; for (const b of blocks) { d.set(b[ch], at); at += b[ch].length; } return d; }), this.ctx.sampleRate, false);
  }

  /** How far a capture is from the loudness a unit aims for, in dB, with a riff through it. */
  async measure(json: string, target: number) {
    const sr = 48000, riff = (await this.loadRiff('brit')).getChannelData(0), y = (await runCapture(json, Float32Array.from({ length: sr * 5 }, (_, i) => riff[i % riff.length]))).subarray(sr / 2);
    let e = 0;
    for (const v of y) e += v * v;
    const loud = 10 * Math.log10(e / y.length + 1e-14);
    if (!Number.isFinite(loud) || loud < -90) throw new Error('A captura não produziu som.');
    return +Math.max(-40, Math.min(40, target - loud)).toFixed(1);
  }

  /** Measures every bundled capture without a hand-set level in trim.ts, to fill levels.json during development. */
  async calibrate() {
    const trims: Record<string, number> = {}, bad: string[] = [];
    const jobs = [...PEDALS.flatMap((p) => p.voices.map((v, i) => [i || !(p.id in TRIM.pedal) ? v.nam : '', p.kind === 'Dinâmica' ? LEVEL.comp : LEVEL.pedal] as const)), ...AMPS.flatMap((a) => a.voices.map((v) => [v.nam in TRIM.amp ? '' : v.nam, LEVEL.amp] as const))].filter(([n]) => n);
    for (const [n, target] of jobs) try { trims[n] = await this.measure(await (await fetch(asset(`nam/${n}.nam`))).text(), target); } catch (e) { bad.push(`${n}: ${e}`); }
    return { trims, bad };
  }
}
/** Loudness each kind of unit aims for, in dB RMS, with the “Brit” riff. */
export const LEVEL = { pedal: -20, comp: -24, amp: -18 };
