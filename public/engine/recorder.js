// Sends what it hears to the page in stereo blocks; its own output stays silent.
class Recorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.run = true; this.n = 0; this.take = this.fresh();
    this.port.onmessage = () => { this.send(); this.port.postMessage('end'); this.run = false; };
  }
  fresh() { return [new Float32Array(4096), new Float32Array(4096)]; }
  send() {
    const t = this.take.map((c) => c.slice(0, this.n));
    this.port.postMessage(t, t.map((c) => c.buffer));
    this.n = 0;
  }
  process([input]) {
    if (!this.run) return false;
    for (let c = 0; c < 2; c++) if (input[c]) this.take[c].set(input[c], this.n); else this.take[c].fill(0, this.n, this.n + 128);
    this.n += 128;
    if (this.n === 4096) this.send();
    return true;
  }
}
registerProcessor('pedal-lab-recorder', Recorder);
