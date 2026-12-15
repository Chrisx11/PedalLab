import type { NamEngine } from 'neural-amp-modeler-wasm';
import { asset } from '../catalog';

/** A loaded capture, whichever engine runs it. */
export interface Capture { node: AudioWorkletNode; inputGain: AudioParam; active?: AudioParam; dispose(): void }

const ready = new WeakMap<BaseAudioContext, Promise<void>>();
let module: Promise<WebAssembly.Module> | undefined;

/** The classic two-stage A1 network, which our own SIMD core runs about three times faster. */
function classic(m: any) {
  const c = m?.config;
  return m?.architecture === 'WaveNet' && Array.isArray(c?.layers) && c.layers.length <= 4 && !c.head && Array.isArray(m.weights) && (m.sample_rate ?? 48000) === 48000
    && c.layers.every((l: any) => l.condition_size === 1 && l.kernel_size === 3 && !l.gated && l.channels <= 16 && l.head_size <= 16 && l.input_size <= 16
      && Array.isArray(l.dilations) && l.dilations.length > 0 && l.dilations.every((d: any) => Number.isInteger(d) && d > 0 && d <= 1024)
      && l.activation === c.layers[0].activation && (l.activation === 'Tanh' || l.activation === 'ReLU'))
    && c.layers.reduce((n: number, l: any) => n + l.dilations.length, 0) <= 48
    && m.weights.length === c.layers.reduce((n: number, l: any) => {
      const C = l.channels;
      return n + l.input_size * C + l.dilations.length * (4 * C * C + 3 * C) + C * l.head_size + (l.head_bias ? l.head_size : 0);
    }, 1);
}

/** Newer captures (A2, LSTM and so on) go to TONE3000's engine. */
export async function loadCapture(engine: NamEngine, json: string, reference = false): Promise<Capture> {
  const m = JSON.parse(json), ctx = engine.context;
  if (reference || !classic(m)) {
    const node = await engine.createNode();
    await node.loadModel(json);
    return { node, inputGain: node.inputGain, dispose: () => void node.dispose() };
  }
  if (!ready.has(ctx)) ready.set(ctx, ctx.audioWorklet.addModule(asset('engine/wavenet-worklet.js')));
  module ??= fetch(asset('engine/wavenet.wasm')).then((r) => r.arrayBuffer()).then((b) => WebAssembly.compile(b));
  await ready.get(ctx);
  const loud = m.metadata?.loudness;
  const node = new AudioWorkletNode(ctx, 'pedal-lab-wavenet', {
    channelCount: 1, channelCountMode: 'explicit', outputChannelCount: [1],
    processorOptions: { module: await module, config: m.config.layers, weights: new Float32Array(m.weights), gain: typeof loud === 'number' ? Math.pow(10, (-18 - loud) / 20) : 1 },
  });
  return {
    node, inputGain: node.parameters.get('inputGain')!, active: node.parameters.get('active')!,
    dispose() { node.port.postMessage('stop'); node.disconnect(); },
  };
}
