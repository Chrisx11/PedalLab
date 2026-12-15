import { NamEngine } from 'neural-amp-modeler-wasm';
import { asset } from '../catalog';
import { readLstm } from './lstm';

/** A loaded capture, whichever engine runs it. */
export interface Capture { node: AudioWorkletNode; inputGain: AudioParam; active?: AudioParam; /** The trained gain knob, 0–1. */ drive?: AudioParam; gainIn?: number; dispose(): void }

/** TONE3000's engine in one audio context. It starts only when a capture needs it: every start takes a wasm memory, and browsers give out few. */
export interface Nam { context: BaseAudioContext; createNode: NamEngine['createNode'] }
export function attach(context: BaseAudioContext): Nam {
  let engine: Promise<NamEngine> | undefined;
  return { context, createNode: async (...a) => (await (engine ??= NamEngine.attach(context, { assetBaseUrl: new URL(asset('engine/'), location.href) }))).createNode(...a) };
}

const modules: Record<string, Promise<WebAssembly.Module>> = {}, worklets = new WeakMap<BaseAudioContext, Record<string, Promise<void>>>();
const compiled = (core: string) => (modules[core] ??= fetch(asset(`engine/${core}.wasm`)).then((r) => r.arrayBuffer()).then((b) => WebAssembly.compile(b)));
function worklet(ctx: BaseAudioContext, core: string) {
  if (!worklets.has(ctx)) worklets.set(ctx, {});
  return (worklets.get(ctx)![core] ??= ctx.audioWorklet.addModule(asset(`engine/${core}-worklet.js`)));
}

/** Which of our own cores runs a capture and what its processor needs. Null when it is a job for TONE3000's engine. */
function plan(m: any) {
  const l = readLstm(m);
  if (l) return { core: 'lstm', options: { hidden: l.hidden, skip: l.skip, rate: l.rate, weights: l.weights, gain: l.gain }, gainIn: l.gainIn, knob: l.knob };
  if (!classic(m)) return null;
  const loud = m.metadata?.loudness;
  return { core: 'wavenet', options: { config: m.config.layers, weights: new Float32Array(m.weights), gain: typeof loud === 'number' ? Math.pow(10, (-18 - loud) / 20) : 1 }, gainIn: 1, knob: false };
}

/** The classic two-stage A1 network, which our own SIMD core runs about three times faster. */
function classic(m: any) {
  const c = m?.config;
  return m?.architecture === 'WaveNet' && Array.isArray(c?.layers) && c.layers.length <= 4 && !c.head && Array.isArray(m.weights) && (m.sample_rate ?? 48000) === 48000
    && c.layers.every((l: any) => l.condition_size === 1 && l.kernel_size === 3 && !l.gated && (l.channels <= 16 || (l.channels > 20 && l.channels <= 24)) && l.head_size <= 16 && l.input_size <= 24
      && Array.isArray(l.dilations) && l.dilations.length > 0 && l.dilations.every((d: any) => Number.isInteger(d) && d > 0 && d <= 1024)
      && l.activation === c.layers[0].activation && (l.activation === 'Tanh' || l.activation === 'ReLU'))
    && c.layers.reduce((n: number, l: any) => n + l.dilations.length, 0) <= 48
    && m.weights.length === c.layers.reduce((n: number, l: any) => {
      const C = l.channels;
      return n + l.input_size * C + l.dilations.length * (4 * C * C + 3 * C) + C * l.head_size + (l.head_bias ? l.head_size : 0);
    }, 1);
}

/** Newer captures (A2 and so on) go to TONE3000's engine. */
export async function loadCapture(engine: Nam, json: string): Promise<Capture> {
  const m = JSON.parse(json), ctx = engine.context, own = plan(m);
  if (!own) {
    const node = await engine.createNode();
    await node.loadModel(json);
    return { node, inputGain: node.inputGain, dispose: () => void node.dispose() };
  }
  const [module] = await Promise.all([compiled(own.core), worklet(ctx, own.core)]);
  const node = new AudioWorkletNode(ctx, `pedal-lab-${own.core}`, { channelCount: 1, channelCountMode: 'explicit', outputChannelCount: [1], processorOptions: { module, ...own.options } });
  const inputGain = node.parameters.get('inputGain')!;
  inputGain.value = own.gainIn;
  return {
    node, inputGain, gainIn: own.gainIn, active: node.parameters.get('active')!, drive: own.knob ? node.parameters.get('drive')! : undefined,
    dispose() { node.port.postMessage('stop'); node.disconnect(); },
  };
}

let worker: Worker | undefined, turn = 0;
/** What a capture does to a signal, with its trained knob at half. */
export async function runCapture(json: string, input: Float32Array): Promise<Float32Array> {
  const own = plan(JSON.parse(json));
  if (!own) {
    const c = new OfflineAudioContext(1, input.length, 48000), cap = await loadCapture(attach(c), json), b = new AudioBuffer({ length: input.length, sampleRate: 48000 });
    b.copyToChannel(input as Float32Array<ArrayBuffer>, 0);
    const s = new AudioBufferSourceNode(c, { buffer: b });
    s.connect(cap.node); cap.node.connect(c.destination); s.start();
    const out = (await c.startRendering()).getChannelData(0);
    cap.dispose();
    return out;
  }
  const module = await compiled(own.core), id = ++turn, w = (worker ??= new Worker(asset('engine/measure.js'), { type: 'module' }));
  return new Promise((ok, no) => {
    const hear = ({ data }: MessageEvent) => { if (data.id !== id) return; w.removeEventListener('message', hear); if (data.out) ok(data.out); else no(new Error(data.error)); };
    w.addEventListener('message', hear);
    w.addEventListener('error', () => no(new Error('worker')), { once: true });
    w.postMessage({ id, name: `pedal-lab-${own.core}`, options: { module, ...own.options }, inputGain: own.gainIn, input });
  });
}
