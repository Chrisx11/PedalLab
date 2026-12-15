// Runs one NAM A1 WaveNet in its own wasm instance (source: wasm/wavenet.ts).
// Browsers give out a limited number of wasm memories and are slow to take them back, so instances are reused.
const spare = [];
class WaveNet extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'inputGain', defaultValue: 1, automationRate: 'k-rate' },
      { name: 'active', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }
  constructor({ processorOptions: { module, config, weights, gain } }) {
    super();
    const x = (this.x = spare.pop() ?? new WebAssembly.Instance(module).exports);
    x.reset();
    const w = x.alloc(weights.length * 4);
    new Float32Array(x.memory.buffer, w, weights.length).set(weights);
    x.begin(w, config[0].activation === 'ReLU');
    for (const a of config) {
      x.addArray(a.input_size, a.channels);
      for (const d of a.dilations) x.addLayer(d);
      x.endArray(a.head_size, a.head_bias);
    }
    x.finish();
    this.io = x.alloc(128 * 4);
    this.buf = new Float32Array(x.memory.buffer, this.io, 128);
    this.gain = gain;
    this.g = 1;
    this.px = this.py = 0; // DC blocker, about 5 Hz
    this.run = true;
    for (let i = 0; i < 40; i++) { this.buf.fill(0); x.process(this.io, 128); } // settle the history
    this.port.onmessage = () => { if (this.run) spare.push(x); this.run = false; };
  }
  process([input], [output], { inputGain, active }) {
    if (!this.run) return false;
    if (active[0] === 0) return true; // bypassed: cost nothing
    const x = input[0], o = output[0], b = this.buf, step = (inputGain[0] - this.g) / 128;
    for (let i = 0; i < 128; i++) { this.g += step; b[i] = x ? x[i] * this.g : 0; }
    this.x.process(this.io, 128);
    for (let i = 0; i < 128; i++) { this.py = b[i] - this.px + 0.99935 * this.py; this.px = b[i]; o[i] = this.py * this.gain; }
    return true;
  }
}
registerProcessor('pedal-lab-wavenet', WaveNet);
