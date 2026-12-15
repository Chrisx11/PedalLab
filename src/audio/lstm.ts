/** Captures made as a one-layer LSTM, brought to one shape: weights for wasm/lstm.ts and how to feed them. */
export interface Lstm { hidden: number; skip: number; rate: number; weights: Float32Array; gainIn: number; gain: number; knob: boolean }

const flat = (a: any): number[] => (Array.isArray(a) ? a.flatMap(flat) : [Number(a)]);
const db = (x: unknown) => Math.pow(10, (typeof x === 'number' ? x : 0) / 20);
const REFUSED = 'Esse tipo de rede ainda não é aceito. Use capturas LSTM de uma camada e até um knob.';

/** GuitarML (Proteus, NeuralPi) and AIDA-X files. Returns null for anything else; throws when the file is one of those but of a kind we cannot run. */
export function readLstm(m: any): Lstm | null {
  if (m?.model_data && m.state_dict) {
    const d = m.model_data, s = m.state_dict, H = d.hidden_size, n = d.input_size;
    if (d.unit_type !== 'LSTM' || d.num_layers !== 1 || n > 2) throw new Error(REFUSED);
    const ih = s['rec.weight_ih_l0'] as number[][], b2 = flat(s['rec.bias_hh_l0']);
    return done({ hidden: H, skip: d.skip ? 1 : 0, rate: 44100, gainIn: n === 2 ? 1.5 : 1, gain: 1, knob: n === 2 },
      [ih.map((r) => r[0]), ih.map((r) => (n === 2 ? r[1] : 0)), flat(s['rec.weight_hh_l0']), flat(s['rec.bias_ih_l0']).map((v, i) => v + b2[i]), flat(s['lin.weight']), flat(s['lin.bias'])]);
  }
  if (Array.isArray(m?.in_shape) && Array.isArray(m.layers)) {
    const [l, d] = m.layers, n = m.in_shape.at(-1);
    if (m.layers.length !== 2 || l?.type !== 'lstm' || d?.type !== 'dense' || n > 2) throw new Error(REFUSED);
    const [kernel, rec, bias] = l.weights as [number[][], number[][], number[]], H = rec.length;
    return done({ hidden: H, skip: m.in_skip ? 1 : 0, rate: Number(m.samplerate ?? m.metadata?.samplerate) || 48000, gainIn: db(m.in_gain), gain: db(m.out_gain), knob: n === 2 },
      [kernel[0], n === 2 ? kernel[1] : kernel[0].map(() => 0), Array.from({ length: 4 * H }, (_, i) => rec.map((r) => r[i])).flat(), bias, flat(d.weights[0]), flat(d.weights[1])]);
  }
  return null;
}
function done(x: Omit<Lstm, 'weights'>, parts: number[][]): Lstm {
  const H = x.hidden, weights = new Float32Array(parts.flat());
  if (!(H > 0 && H <= 128) || weights.length !== 4 * H * (3 + H) + H + 1 || !weights.every(Number.isFinite)) throw new Error('O arquivo está incompleto ou danificado.');
  return { ...x, weights };
}
