// Noise gate: opens fast above the threshold, closes slowly below it.
class Gate extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: 'threshold', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }];
  }
  constructor() {
    super();
    this.env = 0; this.gain = 1; this.hold = 0;
  }
  process([input], [output], { threshold }) {
    const t = threshold[0], x = input[0];
    if (!x) return true;
    const rel = Math.exp(-1 / (sampleRate * 0.03)), open = Math.exp(-1 / (sampleRate * 0.001)), close = Math.exp(-1 / (sampleRate * 0.045));
    for (let i = 0; i < x.length; i++) {
      this.env = Math.max(Math.abs(x[i]), this.env * rel);
      if (this.env >= t) this.hold = sampleRate * 0.04; else if (this.env < t * 0.6 && this.hold > 0) this.hold--;
      const target = t === 0 || this.hold > 0 ? 1 : 0;
      const k = target > this.gain ? open : close;
      this.gain = target + (this.gain - target) * k;
      for (let c = 0; c < output.length; c++) output[c][i] = (input[c] ?? x)[i] * this.gain;
    }
    return true;
  }
}
registerProcessor('pedal-lab-gate', Gate);
