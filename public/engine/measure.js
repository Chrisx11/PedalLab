// Runs a capture outside the audio graph to measure it, with the same processors the sound uses.
globalThis.sampleRate = 48000;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = {}; } };
const kinds = {};
globalThis.registerProcessor = (name, kind) => { kinds[name] = kind; };
const loaded = Promise.all([import('./wavenet-worklet.js'), import('./lstm-worklet.js')]);

onmessage = async ({ data: { id, name, options, inputGain, input } }) => {
  try {
    await loaded;
    const unit = new kinds[name]({ processorOptions: options }), out = new Float32Array(input.length), o = [[new Float32Array(128)]], p = { inputGain: [inputGain], active: [1], drive: [0.5] };
    for (let i = 0; i + 128 <= input.length; i += 128) { unit.process([[input.subarray(i, i + 128)]], o, p); out.set(o[0][0], i); }
    unit.port.onmessage();
    postMessage({ id, out }, [out.buffer]);
  } catch (e) { postMessage({ id, error: String(e) }); }
};
