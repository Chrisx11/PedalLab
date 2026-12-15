// Runs one LSTM capture in its own wasm instance (source: wasm/lstm.ts).
// Browsers give out a limited number of wasm memories and are slow to take them back, so instances are reused.
const spare = [];
class Lstm extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'inputGain', defaultValue: 1, automationRate: 'k-rate' },
      { name: 'active', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'drive', defaultValue: 0.5, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }
  constructor({ processorOptions: { module, hidden, skip, rate, weights, gain } }) {
    super();
    const x = (this.x = spare.pop() ?? new WebAssembly.Instance(module).exports);
    x.reset();
    const w = x.alloc(weights.length * 4);
    new Float32Array(x.memory.buffer, w, weights.length).set(weights);
    x.begin(w, hidden, skip, Math.max(0, sampleRate / rate - 1));
    this.io = x.alloc(128 * 4);
    this.buf = new Float32Array(x.memory.buffer, this.io, 128);
    this.gain = gain;
    this.g = 1;
    this.d = -1;
    this.px = this.py = 0; // DC blocker, about 5 Hz
    this.run = true;
    this.knob(0.5);
    for (let i = 0; i < 60; i++) { this.buf.fill(0); x.process(this.io, 128); } // settle the memory
    this.px = this.buf[127];
    this.port.onmessage = () => { if (this.run) spare.push(x); this.run = false; };
  }
  knob(v) { if (v !== this.d) { this.d = v; this.x.knob(v); } }
  process([input], [output], { inputGain, active, drive }) {
    if (!this.run) return false;
    if (active[0] === 0) return true; // bypassed: cost nothing
    this.knob(drive[0]);
    const x = input[0], o = output[0], b = this.buf, step = (inputGain[0] - this.g) / 128;
    for (let i = 0; i < 128; i++) { this.g += step; b[i] = x ? x[i] * this.g : 0; }
    this.x.process(this.io, 128);
    for (let i = 0; i < 128; i++) { this.py = b[i] - this.px + 0.99935 * this.py; this.px = b[i]; o[i] = this.py * this.gain; }
    return true;
  }
}
registerProcessor('pedal-lab-lstm', Lstm);
