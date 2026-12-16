import photos from './photos.json';
import data from './captures.json';

/** Every knob runs 0–10. `steps` makes it a selector. */
export interface Param {
  id: string;
  label: string;
  def: number;
  steps?: string[];
  fmt?: (v: number) => string;
}

export type PedalKind = 'Dinâmica' | 'Drive' | 'Fuzz e distorção' | 'Oitava e pitch' | 'Modulação' | 'Ambiência';

/** `by`: who made the capture. `knob`: it was trained with the gain knob, so that knob is the real one. */
export interface Voice { id: string; label: string; nam: string; by?: string; knob?: boolean }

export interface PedalDef {
  id: string;
  brand: string;
  name: string;
  kind: PedalKind;
  params: Param[];
  /** Ways this pedal can sound: captures of real hardware, or our own model when `nam` is empty. */
  voices: Voice[];
  source: string;
  about: string;
}

export type PhotoId = keyof typeof photos;
export const photo = (id: string) => photos[id as PhotoId];
export const asset = (path: string) => import.meta.env.BASE_URL + path;
export const photoUrl = (id: string) => asset(`gear/${id}.webp`);

const P = (id: string, label: string, def = 5, extra: Partial<Param> = {}): Param => ({ id, label, def, ...extra });

const ms = (v: number) => `${Math.round(v)} ms`;
const hz = (v: number) => `${v.toFixed(1).replace('.', ',')} Hz`;

export const stepOf = (v: number, n: number) => Math.min(n - 1, Math.floor((v / 10.001) * n));
/** Knob laws shared by the sound engine and the readouts. */
export const law = {
  carbonMs: (v: number) => 20 + 58 * v,
  dd3Ms: (time: number, mode: number) => {
    const [a, b] = [[12.5, 50], [50, 200], [200, 800]][stepOf(mode, 3)];
    return a + ((b - a) * time) / 10;
  },
  phaseHz: (v: number) => 0.1 * Math.pow(60, v / 10),
  chorusHz: (v: number) => 0.25 * Math.pow(20, v / 10),
  tremHz: (v: number) => 1.5 + v * 0.95,
  wahHz: (v: number) => 350 * Math.pow(6.6, v / 10),
  flangeMs: (v: number) => 0.8 * Math.pow(12, v / 10),
  flangeHz: (v: number) => 0.06 * Math.pow(130, v / 10),
  tapeMs: (v: number) => 900 - 82 * v,
  pingMs: (v: number) => 60 * Math.pow(16, v / 10),
  skySeconds: (v: number) => 1.5 + v * 0.75,
  autoWahHz: (v: number) => (v < 0.3 ? 0 : 0.3 + v * 0.5),
};

/** Semitones the pedal bends to when pushed all the way. */
export const WHAMMY = [12, 24, 7, 5, -5, -12, -24];
const bend = (v: number) => `${Math.round(v * 10)}%`;

const OWN: (Omit<PedalDef, 'voices'> & { nam?: string })[] = [
  {
    id: 'wah2', brand: 'Vox', name: 'King Wah', kind: 'Dinâmica',
    params: [P('pos', 'Posição', 4, { fmt: (v) => `${Math.round(law.wahHz(v))} Hz` }), P('auto', 'Vai e vem', 0, { fmt: (v) => (law.autoWahHz(v) ? hz(law.autoWahHz(v)) : 'manual') })],
    source: 'Modelo DSP: passa-faixa ressonante varrido pelo pé.',
    about: 'A posição do pé define o timbre vocal. Em “Vai e vem”, o pedal balança sozinho.',
  },
  {
    id: 'dyna', brand: 'MXR', name: 'Dyna Comp', kind: 'Dinâmica',
    params: [P('output', 'Output'), P('sens', 'Sensitivity')],
    source: 'Modelo DSP: compressor de ataque rápido.',
    about: 'Segura a palhetada e alonga a nota. Clássico no funk e no country.',
  },
  {
    id: 'cs3', brand: 'Boss', name: 'CS-3 Compression Sustainer', kind: 'Dinâmica',
    params: [P('level', 'Level'), P('tone', 'Tone'), P('attack', 'Attack', 4, { fmt: (v) => ms(1 + v * 6) }), P('sustain', 'Sustain')],
    source: 'Modelo DSP: compressor com ajuste de ataque e brilho.',
    about: 'Mais controlável que o Dyna Comp: o ataque decide quanto do estalo da palheta passa.',
  },
  {
    id: 'ts808', brand: 'Ibanez', name: 'TS808 Tube Screamer', kind: 'Drive',
    params: [P('drive', 'Overdrive', 4), P('tone', 'Tone'), P('level', 'Level', 6)],
    nam: 'ts808', source: 'Captura neural de um Tube Screamer Mini, por Tudor N. Os knobs agem em torno da regulagem capturada, com tudo em 50.',
    about: 'Empurra os médios e limpa o grave. Com Overdrive baixo e Level alto, aperta qualquer amp de alto ganho.',
  },
  {
    id: 'klon', brand: 'Klon', name: 'Centaur', kind: 'Drive',
    params: [P('gain', 'Gain', 4), P('treble', 'Treble'), P('output', 'Output', 6)],
    nam: 'klon', source: 'Captura neural de um “klone” do Centaur, por Keith B. Não é a unidade da foto.',
    about: 'Drive transparente que engorda o som sem apagar a guitarra.',
  },
  {
    id: 'sd1', brand: 'Boss', name: 'SD-1 Super OverDrive', kind: 'Drive',
    params: [P('level', 'Level', 6), P('tone', 'Tone'), P('drive', 'Drive')],
    nam: 'sd1', source: 'Captura neural de um Boss SD-1, por Phillipe P. Os knobs agem em torno da regulagem capturada.',
    about: 'Clipagem assimétrica, mais áspera que a do Tube Screamer. Par clássico do JCM800.',
  },
  {
    id: 'bd2', brand: 'Boss', name: 'BD-2 Blues Driver', kind: 'Drive',
    params: [P('level', 'Level'), P('tone', 'Tone'), P('gain', 'Gain', 4)],
    source: 'Modelo DSP: dois estágios de ganho assimétrico.',
    about: 'Aberto e brilhante, reage como um amp pequeno no limite.',
  },
  {
    id: 'ds1', brand: 'Boss', name: 'DS-1 Distortion', kind: 'Fuzz e distorção',
    params: [P('tone', 'Tone'), P('level', 'Level'), P('dist', 'Dist')],
    nam: 'ds1', source: 'Captura neural de um Boss DS-1 (ganho 6, tone 5), por Keith B.',
    about: 'A distorção laranja: cortante, seca, a cara do rock dos anos 90.',
  },
  {
    id: 'rat', brand: 'ProCo', name: 'RAT', kind: 'Fuzz e distorção',
    params: [P('dist', 'Distortion'), P('filter', 'Filter', 4), P('volume', 'Volume')],
    source: 'Modelo DSP: clipagem dura e filtro passa-baixa.',
    about: 'Do crunch ao quase-fuzz. O Filter funciona ao contrário: quanto mais alto, mais escuro.',
  },
  {
    id: 'muff', brand: 'Electro-Harmonix', name: 'Big Muff Pi', kind: 'Fuzz e distorção',
    params: [P('volume', 'Volume'), P('tone', 'Tone'), P('sustain', 'Sustain', 6)],
    source: 'Modelo DSP: dois estágios de clipagem e o tone com corte de médios.',
    about: 'Parede de som. Sustain infinito e médios escavados.',
  },
  {
    id: 'ff', brand: 'Dallas Arbiter', name: 'Fuzz Face', kind: 'Fuzz e distorção',
    params: [P('volume', 'Volume'), P('fuzz', 'Fuzz', 7)],
    source: 'Modelo DSP: dois transistores com saturação assimétrica.',
    about: 'Gosta de ser o primeiro da fila. Fica no limite entre grito e colapso.',
  },
  {
    id: 'mt2', brand: 'Boss', name: 'MT-2 Metal Zone', kind: 'Fuzz e distorção',
    params: [P('level', 'Level'), P('high', 'High'), P('mid', 'Middle', 4), P('dist', 'Dist', 6)],
    source: 'Modelo DSP: pré-ênfase, clipagem dupla e equalizador. Os knobs duplos do original viraram High e Middle.',
    about: 'Ganho absurdo e um equalizador que muda tudo.',
  },
  {
    id: 'hm2b', brand: 'Boss', name: 'HM-2W Heavy Metal', kind: 'Fuzz e distorção',
    params: [P('level', 'Level'), P('low', 'Color L'), P('high', 'Color H'), P('dist', 'Dist')],
    nam: 'hm2', source: 'Captura neural de um Boss HM-2 na regulagem sueca, por Peter N. Os knobs agem em torno dela.',
    about: 'A motosserra do death metal sueco.',
  },
  {
    id: 'oc2', brand: 'Boss', name: 'OC-2 Octave', kind: 'Oitava e pitch',
    params: [P('oct2', 'Oct 2', 0), P('oct1', 'Oct 1', 6), P('direct', 'Direct', 7)],
    source: 'Modelo DSP: som transposto uma e duas oitavas abaixo. Diferente do original, aceita acordes.',
    about: 'Soma uma oitava abaixo, ou duas. Com uma nota por vez, a guitarra vira baixo.',
  },
  {
    id: 'whammy', brand: 'DigiTech', name: 'Whammy', kind: 'Oitava e pitch',
    params: [P('pos', 'Pedal', 10, { fmt: bend }), P('mode', 'Modo', 0, { steps: ['+1 oitava', '+2 oitavas', '+5ª', '+4ª', '−4ª', '−1 oitava', '−2 oitavas'] }), P('mix', 'Mix', 10, { fmt: bend })],
    source: 'Modelo DSP: transposição de altura que aceita acordes.',
    about: 'O Pedal sobe ou desce a nota até o intervalo do Modo. Com o Mix na metade, vira harmonia.',
  },
  {
    id: 'p90', brand: 'MXR', name: 'Phase 90', kind: 'Modulação',
    params: [P('speed', 'Speed', 3, { fmt: (v) => hz(law.phaseHz(v)) })],
    source: 'Modelo DSP: quatro estágios passa-tudo com realimentação.',
    about: 'Um knob só. Lento, engrossa; rápido, vira alto-falante giratório.',
  },
  {
    id: 'ce2', brand: 'Boss', name: 'CE-2 Chorus', kind: 'Modulação',
    params: [P('rate', 'Rate', 3, { fmt: (v) => hz(law.chorusHz(v)) }), P('depth', 'Depth')],
    source: 'Modelo DSP: linha de atraso curta modulada.',
    about: 'Movimento largo e macio. Essencial no limpo dos anos 80.',
  },
  {
    id: 'bf2', brand: 'Boss', name: 'BF-2 Flanger', kind: 'Modulação',
    params: [P('manual', 'Manual', 5, { fmt: (v) => `${law.flangeMs(v).toFixed(1).replace('.', ',')} ms` }), P('depth', 'Depth', 6), P('rate', 'Rate', 2.5, { fmt: (v) => hz(law.flangeHz(v)) }), P('res', 'Res', 6)],
    source: 'Modelo DSP: atraso muito curto em movimento, com realimentação.',
    about: 'O som de avião passando. Com Rate baixo e Res alto, varre os acordes devagar.',
  },
  {
    id: 'tr2', brand: 'Boss', name: 'TR-2 Tremolo', kind: 'Modulação',
    params: [P('rate', 'Rate', 4, { fmt: (v) => hz(law.tremHz(v)) }), P('wave', 'Wave', 3), P('depth', 'Depth', 6)],
    source: 'Modelo DSP: volume modulado, de onda triangular a quadrada.',
    about: 'Do balanço suave de um Fender antigo ao corte seco de metralhadora.',
  },
  {
    id: 'cc', brand: 'MXR', name: 'Carbon Copy', kind: 'Ambiência',
    params: [P('regen', 'Regen', 4), P('mix', 'Mix', 4), P('delay', 'Delay', 6, { fmt: (v) => ms(law.carbonMs(v)) })],
    source: 'Modelo DSP: eco escuro com repetições que perdem agudo.',
    about: 'Eco analógico: cada repetição volta mais velha que a anterior.',
  },
  {
    id: 'dd3', brand: 'Boss', name: 'DD-3 Digital Delay', kind: 'Ambiência',
    params: [P('level', 'E. Level', 4), P('fback', 'F. Back', 4), P('time', 'D. Time'), P('mode', 'Mode', 8, { steps: ['50 ms', '200 ms', '800 ms'] })],
    source: 'Modelo DSP: eco digital limpo, com três faixas de tempo.',
    about: 'Repetições idênticas e definidas. O Mode escolhe o tempo máximo.',
  },
  {
    id: 're201', brand: 'Roland', name: 'RE-201 Space Echo', kind: 'Ambiência',
    params: [P('rate', 'Repeat Rate', 6, { fmt: (v) => ms(law.tapeMs(v)) }), P('intensity', 'Intensity', 4), P('echo', 'Echo Volume', 4), P('heads', 'Mode', 0, { steps: ['1 cabeça', '2 cabeças', '3 cabeças'] })],
    source: 'Modelo DSP: eco com saturação, perda de agudo e a oscilação de velocidade de uma fita. Tem só os modos de eco, sem o reverb do original.',
    about: 'Eco de fita: cada volta fica mais quente e balança um pouco. O Mode soma cabeças e cria ritmos.',
  },
  {
    id: 'dl4', brand: 'Line 6', name: 'DL4 Delay Modeler', kind: 'Ambiência',
    params: [P('time', 'Time', 6.5, { fmt: (v) => ms(law.pingMs(v)) }), P('repeats', 'Repeats', 5), P('tone', 'Tone', 6), P('mix', 'Mix', 4)],
    source: 'Modelo DSP. Do original, aqui está só o modo Ping Pong.',
    about: 'Ping-pong: cada repetição pula de um lado para o outro. Deixe depois do amp e use fones para ouvir.',
  },
  {
    id: 'rv2', brand: 'Boss', name: 'RV-2 Digital Reverb', kind: 'Ambiência',
    params: [P('level', 'E. Level', 3), P('eq', 'EQ'), P('time', 'R. Time'), P('mode', 'Mode', 4, { steps: ['Sala', 'Hall', 'Placa', 'Mola'] })],
    source: 'Placa e mola usam respostas reais de uma EMT 140 e de um reverb Fender, da biblioteca TONE3000. Sala e hall são sintetizados. Os modos não são os do pedal original.',
    about: 'Espaço, do quarto à catedral.',
  },
  {
    id: 'bigsky', brand: 'Strymon', name: 'BigSky', kind: 'Ambiência',
    params: [P('decay', 'Decay', 5, { fmt: (v) => `${law.skySeconds(v).toFixed(1).replace('.', ',')} s` }), P('tone', 'Tone'), P('shimmer', 'Shimmer', 5), P('mix', 'Mix', 4)],
    source: 'Modelo DSP: hall sintetizado que volta para si mesmo uma oitava acima. Do original, aqui está só o modo Shimmer.',
    about: 'Shimmer: o reverb cresce em oitavas, como um órgão atrás da guitarra.',
  },
];
export const KINDS: PedalKind[] = ['Dinâmica', 'Drive', 'Fuzz e distorção', 'Oitava e pitch', 'Modulação', 'Ambiência'];

export type AmpKind = 'Limpos' | 'Crunch' | 'Alto ganho';
export const AMP_KINDS: AmpKind[] = ['Limpos', 'Crunch', 'Alto ganho'];
export interface AmpDef { id: string; brand: string; name: string; kind?: AmpKind; head?: boolean; voices: Voice[]; /** The cab that comes with it. */ cab: string; source: string; about: string }

export const AMP_PARAMS: Param[] = [P('gain', 'Gain'), P('bass', 'Bass'), P('mid', 'Middle'), P('treble', 'Treble'), P('presence', 'Presence'), P('master', 'Master')];

const extra = data.extra as Record<string, Voice[]>;
/** Who made the captures, in words. */
const credit = (v: Voice[]) => {
  const by = [...new Set(v.map((x) => x.by!))], nam = by.filter((x) => x !== 'GuitarML');
  const all = [nam.length && `${nam.join(' e ')}, da coleção NAM_models`, by.includes('GuitarML') && 'GuitarML, da ToneLibrary'].filter(Boolean);
  return `${v.length > 1 ? 'Capturas neurais' : 'Captura neural'} por ${all.join('; e ')}.${v.some((x) => x.knob) ? ' Nas regulagens com knob treinado, o ganho muda a própria captura.' : ''}`;
};
const gainName = (what: string) => (what === 'Boost' ? 'Boost' : what === 'Compressor' ? 'Sustain' : 'Drive');

export const PEDALS: PedalDef[] = [
  ...OWN.map(({ nam, ...p }) => ({ ...p, voices: [{ id: 'm', label: nam ? 'Padrão' : 'Modelo', nam: nam ?? '' }, ...(extra[p.id] ?? [])], source: p.source + (extra[p.id] ? ` Outras regulagens: ${credit(extra[p.id])}` : '') })),
  ...data.pedals.map((p) => ({ id: p.id, brand: p.brand, name: p.name, kind: p.kind as PedalKind, about: p.about, voices: p.voices as Voice[], source: credit(p.voices), params: [P('gain', gainName(p.what)), P('tone', 'Tone'), P('level', 'Level')] })),
  { id: 'custom', brand: 'Seu arquivo', name: 'Captura', kind: 'Drive', voices: [], params: [P('gain', 'Drive'), P('tone', 'Tone'), P('level', 'Level')], source: 'Captura importada por você. Fica salva neste navegador.', about: 'O Drive muda quanto sinal entra na captura.' },
];

const OWN_AMPS: AmpDef[] = [
  { id: 'deluxe', kind: 'Limpos', brand: 'Fender', name: 'Deluxe Reverb', cab: 'deluxecab', voices: [{ id: 'v', label: 'Vibrato', nam: 'deluxe' }],
    source: 'Captura neural NAM A2, biblioteca TONE3000.', about: 'Limpo com brilho e um crunch doce quando aperta. A tela em branco para pedais.' },
  { id: 'twin', kind: 'Limpos', brand: 'Fender', name: 'Twin Reverb', cab: 'twin', voices: [{ id: 'v', label: 'Vibrato Bright', nam: 'twin-vibrato' }, { id: 'n', label: 'Normal Bright', nam: 'twin-normal' }],
    source: 'Capturas neurais de um Fender Twin, por Tim R.', about: 'Muito volume limpo e estalado. Aceita qualquer fuzz na frente.' },
  { id: 'ac15', kind: 'Crunch', brand: 'Vox', name: 'AC15', cab: 'ac15cab', voices: [{ id: 't', label: 'Top Boost', nam: 'ac15-top' }, { id: 'c', label: 'Alternativo', nam: 'ac15-crunch' }],
    source: 'Capturas neurais de um Vox AC15, por Phillipe P.', about: 'O sino britânico: agudo que canta e médio que rosna.' },
  { id: 'jc120', kind: 'Limpos', brand: 'Roland', name: 'JC-120 Jazz Chorus', cab: 'jc120cab', voices: [{ id: 'c', label: 'Limpo', nam: 'jc120' }],
    source: 'Captura neural NAM A2, biblioteca TONE3000.', about: 'Transistorizado e cristalino. Junte um chorus e está em 1984.' },
  { id: 'jcm800', kind: 'Alto ganho', brand: 'Marshall', name: 'JCM800', head: true, cab: 'marshall', voices: [{ id: 'l', label: 'Lead', nam: 'jcm800' }],
    source: 'Captura neural NAM A2, biblioteca TONE3000.', about: 'Rock em forma de cabeçote. Com um SD-1 na frente, vira hard rock.' },
  { id: 'mark4', kind: 'Alto ganho', brand: 'Mesa/Boogie', name: 'Mark IV', cab: 'mark4cab', voices: [{ id: 'l', label: 'Lead', nam: 'mark4' }],
    source: 'Captura neural de um Mesa Mark IV, por Roman A.', about: 'Lead líquido e base apertada, com médios que furam a mixagem.' },
  { id: 'p6505', kind: 'Alto ganho', brand: 'Peavey', name: '6505+', cab: 'p6505cab', voices: [{ id: 'r', label: 'Vermelho', nam: 'p6505-red' }, { id: 'g', label: 'Verde', nam: 'p6505-green' }],
    source: 'Capturas neurais de um Peavey 6505+, por Helga B. A foto é do combo 112.', about: 'O padrão do metal moderno. Aperte com um Tube Screamer e ligue o gate.' },
];
export const AMPS: AmpDef[] = [
  ...OWN_AMPS.map((a) => ({ ...a, voices: [...a.voices, ...(extra[a.id] ?? [])] })),
  ...data.amps.map((a) => ({ id: a.id, brand: a.brand, name: a.name, kind: a.group as AmpKind, cab: a.cab, about: a.about, voices: a.voices as Voice[], source: credit(a.voices) })),
  { id: 'custom', brand: 'Seu arquivo', name: 'Captura', cab: 'marshall', voices: [], source: 'Captura importada por você. Fica salva neste navegador.', about: 'O Gain muda quanto sinal entra na captura.' },
];

export type CabKind = 'Um falante' | 'Dois falantes' | 'Quatro falantes' | 'Baixo' | 'Seu arquivo';
export const CAB_KINDS: CabKind[] = ['Um falante', 'Dois falantes', 'Quatro falantes', 'Baixo', 'Seu arquivo'];
export interface CabDef { id: string; brand: string; name: string; short: string; kind: CabKind; what: string; photo: string; irs: { id: string; label: string; file: string }[]; source: string; about: string }

export const lowCut = (v: number) => 20 * Math.pow(15, v / 10);
export const highCut = (v: number) => 2500 * Math.pow(7.2, v / 10);
export const CAB_PARAMS: Param[] = [
  P('low', 'Corte grave', 3, { fmt: (v) => `${Math.round(lowCut(v))} Hz` }),
  P('high', 'Corte agudo', 7, { fmt: (v) => `${(highCut(v) / 1000).toFixed(1).replace('.', ',')} kHz` }),
  P('level', 'Volume'),
];

/** Where the mic stands. At the defaults the response plays as it was recorded; the rest is a filter over it, not another recording. */
export const MIC_PARAMS: Param[] = [
  P('mic', 'Posição', 4, { fmt: (v) => (v < 1.5 ? 'centro' : v < 3.5 ? 'quase centro' : v <= 4.5 ? 'original' : v < 8 ? 'meio do cone' : 'borda') }),
  P('dist', 'Distância', 0, { fmt: (v) => (v < 0.1 ? 'original' : `${Math.round(3 * Math.pow(33, v / 10))} cm`) }),
];

const OWN_CABS: CabDef[] = [
  { id: 'marshall', brand: 'Marshall', name: '4x12', short: 'Marshall 4x12', kind: 'Quatro falantes', what: 'Gabinete fechado', photo: 'marshallcab', irs: [{ id: 'v', label: 'Celestion G12 Vintage', file: 'celestion' }, { id: 'm', label: 'Marshall', file: 'gx-marshall' }, { id: 'q', label: '4x12 genérico', file: 'gx-4x12' }],
    source: 'Respostas da TONE3000 (Celestion) e do Guitarix.', about: 'Quatro falantes fechados: grave firme e médio na cara.' },
  { id: 'mesa', brand: 'Mesa/Boogie', name: 'Mesa 4x12', short: 'Mesa 4x12', kind: 'Quatro falantes', what: 'Gabinete fechado', photo: 'mesacab', irs: [{ id: 'o', label: 'Mesa 4x12 OS', file: 'mesa' }, { id: 'm', label: 'Mesa (Guitarix)', file: 'gx-mesa' }, { id: 'h', label: 'Alto ganho', file: 'gx-highgain' }],
    source: 'Respostas da TONE3000 e do Guitarix. A foto é de um Widebody 1x12; a resposta principal é de um 4x12.', about: 'Grave enorme e agudo controlado para alto ganho.' },
  { id: 'ac30cab', brand: 'Vox', name: 'AC30 2x12', short: 'Vox AC30 2x12', kind: 'Dois falantes', what: 'Gabinete aberto', photo: 'ac30cab', irs: [{ id: 'a', label: 'AC30', file: 'gx-ac30' }, { id: 'd', label: '2x12 genérico', file: 'gx-2x12' }],
    source: 'Respostas do projeto Guitarix.', about: 'Aberto atrás, com médio-agudo que salta.' },
  { id: 'twin', brand: 'Fender', name: 'Twin 2x12', short: 'Fender Twin 2x12', kind: 'Dois falantes', what: 'Gabinete aberto', photo: 'twin', irs: [{ id: 't', label: 'Twin', file: 'gx-twin' }, { id: 'd', label: '2x12 genérico', file: 'gx-2x12' }],
    source: 'Respostas do projeto Guitarix.', about: 'Largo, limpo e com muito ar.' },
  { id: 'princeton', brand: 'Fender', name: 'Princeton', short: 'Fender Princeton 1x10', kind: 'Um falante', what: 'Gabinete aberto', photo: 'princeton', irs: [{ id: 'p', label: 'Princeton', file: 'gx-princeton' }, { id: 'e', label: 'Eminence Governor', file: 'eminence' }],
    source: 'Respostas do Guitarix e da TONE3000.', about: 'Pequeno e focado. Grava lindo.' },
  { id: 'ampeg', brand: 'Ampeg', name: 'Classic 8x10', short: 'Ampeg 8x10', kind: 'Baixo', what: 'Gabinete de baixo', photo: 'ampegcab', irs: [{ id: 'a', label: 'Ampeg 8x10', file: 'ampeg' }, { id: 'q', label: '1x15 genérico', file: 'gx-1x15' }],
    source: 'Respostas da TONE3000 e do Guitarix.', about: 'A geladeira dos baixistas. Com guitarra afinada baixa, vira peso puro.' },
  { id: 'custom', brand: 'Seu arquivo', name: 'Resposta .wav', short: 'Resposta .wav', kind: 'Seu arquivo', what: 'Seu arquivo', photo: '', irs: [{ id: 'f', label: 'Arquivo', file: '' }],
    source: 'Resposta carregada por você. Fica na memória até fechar a página.', about: 'Use qualquer impulse response em WAV.' },
];

/** Cabs that share the responses above: id, brand, name, name on screen, speakers, closed or open, photo, responses, about. The first response is the one it starts with. */
const MORE: [string, string, string, string, 1 | 2 | 4, 'f' | 'o', string, string, string][] = [
  ['deluxecab', 'Fender', 'Deluxe Reverb 1x12', 'Fender Deluxe 1x12', 1, 'o', 'deluxe', 'gx-princeton eminence gx-twin', 'O falante do próprio combo: doce, com agudo macio.'],
  ['bjrcab', 'Fender', 'Blues Junior 1x12', 'Fender Blues Junior 1x12', 1, 'o', '', 'eminence gx-princeton', 'Combo pequeno, de médio cheio.'],
  ['mark4cab', 'Mesa/Boogie', 'Mark IV 1x12', 'Mesa Mark IV 1x12', 1, 'o', 'mark4', 'mesa gx-mesa', 'Um falante só, com grave de gente grande.'],
  ['mk2bcab', 'Mesa/Boogie', 'Mark IIB 1x12', 'Mesa Mark IIB 1x12', 1, 'o', '', 'gx-mesa mesa', 'Madeira e vime, direto e quente.'],
  ['mk2ccab', 'Mesa/Boogie', 'Mark IIC+ 1x12', 'Mesa Mark IIC+ 1x12', 1, 'f', '', 'mesa gx-mesa', 'A extensão com tela de vime do Mark IIC+.'],
  ['st22cab', 'Mesa/Boogie', 'Studio .22 1x12', 'Mesa Studio .22 1x12', 1, 'o', '', 'gx-mesa mesa', 'Compacto, com médio na frente.'],
  ['p6505cab', 'Peavey', '6505+ 112', 'Peavey 6505+ 1x12', 1, 'o', 'p6505', 'mesa gx-highgain', 'Grave apertado para palhetada abafada.'],
  ['dumblecab', 'Dumble', '1x12', 'Dumble 1x12', 1, 'o', '', 'celestion eminence gx-2x12', 'Um falante forte, para o solo cantar.'],
  ['sc30cab', 'Matchless', 'SC-30 1x12', 'Matchless SC-30 1x12', 1, 'o', '', 'gx-ac30 celestion', 'Brilho de classe A, com corpo.'],
  ['victory', 'Victory', 'V112', 'Victory V112 1x12', 1, 'f', '', 'celestion eminence', 'Pequeno e firme, com médio inglês.'],
  ['ht40cab', 'Blackstar', 'HT-40 1x12', 'Blackstar HT-40 1x12', 1, 'o', '', 'eminence celestion', 'Redondo no limpo e cheio no ganho.'],
  ['ac15cab', 'Vox', 'AC15 2x12', 'Vox AC15 2x12', 2, 'o', 'ac15', 'gx-ac30 gx-2x12', 'O sino do AC15: médio-agudo que salta.'],
  ['jc120cab', 'Roland', 'JC-120 2x12', 'Roland JC-120 2x12', 2, 'o', 'jc120', 'gx-twin gx-2x12', 'Dois falantes claros, feitos para o limpo.'],
  ['magnatone', 'Magnatone', '2x12', 'Magnatone 2x12', 2, 'o', '', 'celestion gx-2x12', 'Largo e vintage, com agudo suave.'],
  ['friedman', 'Friedman', '2x12 EXT', 'Friedman 2x12', 2, 'f', '', 'celestion gx-marshall', 'Punch de 4x12 em um gabinete que cabe no carro.'],
  ['ceriatone', 'Ceriatone', '2x12 vertical', 'Ceriatone 2x12', 2, 'f', '', 'celestion gx-marshall gx-2x12', 'Dois falantes em pé, com pegada britânica.'],
  ['sovtekcab', 'Sovtek', '4x12', 'Sovtek 4x12', 4, 'f', '', 'celestion gx-4x12', 'Pesado e cru, como o cabeçote.'],
  ['splawncab', 'Splawn', '4x12', 'Splawn 4x12', 4, 'f', '', 'celestion gx-marshall gx-4x12', 'Rock britânico com mais peso embaixo.'],
  ['jetcab', 'Jet City', 'JCA48 4x12', 'Jet City 4x12', 4, 'f', '', 'celestion gx-highgain', 'Simples e direto, bom para ganho.'],
  ['soldano', 'Soldano', '4x12', 'Soldano 4x12', 4, 'f', '', 'celestion mesa', 'Grave firme e solo na cara.'],
  ['laney', 'Laney', 'GS412', 'Laney 4x12', 4, 'f', '', 'celestion gx-marshall gx-4x12', 'Médio grosso para riffs lentos.'],
  ['p5150cab', 'Peavey', '5150 4x12', 'Peavey 5150 4x12', 4, 'f', '', 'mesa celestion gx-highgain', 'A parede do 5150: grave cheio e ataque seco.'],
  ['p6534cab', 'Peavey', '6534+ 4x12', 'Peavey 6534+ 4x12', 4, 'f', '', 'celestion mesa', 'A caixa do 5150 com médio mais britânico.'],
  ['evh', 'EVH', '5150 III 4x12', 'EVH 5150 III 4x12', 4, 'f', '', 'celestion mesa', 'Médio presente e grave sem embolar.'],
  ['jsxcab', 'Peavey', 'JSX 4x12', 'Peavey JSX 4x12', 4, 'f', '', 'mesa celestion', 'Solo liso, com base bem definida.'],
  ['xxxcab', 'Peavey', 'Triple XXX 4x12', 'Peavey XXX 4x12', 4, 'f', '', 'mesa gx-highgain', 'Grave largo para afinação baixa.'],
  ['bugera', 'Bugera', '412H', 'Bugera 4x12', 4, 'f', '', 'mesa celestion gx-highgain', 'Serve aos três Bugera: 1990, 333 e 6262.'],
  ['yerasovcab', 'Yerasov', 'Bull 412', 'Yerasov 4x12', 4, 'f', '', 'mesa celestion', 'Seco e preciso.'],
  ['driftcab', 'Driftwood', '4x12', 'Driftwood 4x12', 4, 'f', '', 'mesa celestion', 'Denso e polido, do grave ao agudo.'],
];
const IR_NAME: Record<string, string> = {
  celestion: 'Celestion G12 Vintage', eminence: 'Eminence Governor', mesa: 'Mesa 4x12 OS', 'gx-mesa': 'Mesa (Guitarix)', 'gx-highgain': 'Alto ganho', 'gx-marshall': 'Marshall', 'gx-ac30': 'AC30', 'gx-twin': 'Twin', 'gx-princeton': 'Princeton', 'gx-2x12': '2x12 genérico', 'gx-4x12': '4x12 genérico',
};
export const CABS: CabDef[] = [
  ...OWN_CABS,
  ...MORE.map(([id, brand, name, short, n, back, photo, irs, about]): CabDef => ({
    id, brand, name, short, about, photo, kind: n === 1 ? 'Um falante' : n === 2 ? 'Dois falantes' : 'Quatro falantes', what: back === 'f' ? 'Gabinete fechado' : 'Gabinete aberto',
    irs: irs.split(' ').map((f) => ({ id: f, label: IR_NAME[f], file: f })),
    source: 'Não há resposta livre gravada deste gabinete. O som vem de gabinetes e falantes parecidos, medidos pela TONE3000 e pelo Guitarix.',
  })),
];

export interface Riff { id: string; name: string; style: string }
export const RIFFS: Riff[] = [
  { id: 'brit', name: 'Brit', style: 'Rock britânico' },
  { id: 'hotrod', name: 'Hotrod', style: 'Hard rock' },
  { id: 'lead', name: 'Hammer Lead', style: 'Solo' },
  { id: 'slide', name: 'Slide Lead', style: 'Slide' },
  { id: 'mayer', name: 'Mayer', style: 'Blues moderno' },
  { id: 'honky', name: 'Honky', style: 'Country rock' },
  { id: 'smooth', name: 'Smooth', style: 'Limpo' },
  { id: 'jazz-trot', name: 'Jazz Trot', style: 'Jazz' },
  { id: 'jazz-hop', name: 'Jazz Hop', style: 'Jazz hop' },
  { id: 'celestial', name: 'Celestial', style: 'Ambiente' },
  { id: 'progression', name: 'Progression', style: 'Acordes' },
  { id: 'cream', name: 'Cream', style: 'Rock clássico' },
  { id: 'pop-punk', name: 'Pop Punk', style: 'Pop punk' },
  { id: 'thrash', name: 'Fast Thrash', style: 'Thrash' },
  { id: 'metalcore', name: 'Metalcore', style: 'Metalcore' },
  { id: 'decapitated', name: 'Decapitated', style: 'Death metal' },
];

export type Routing = 'serie' | 'loop' | 'wetdry' | 'estereo';
export const ROUTINGS: { id: Routing; name: string; about: string }[] = [
  { id: 'serie', name: 'Tudo na frente', about: 'Todos os pedais antes do amp. O eco entra no amp e satura junto.' },
  { id: 'loop', name: 'Loop de efeitos', about: 'Modulação e ambiência depois da saturação do amp. Repetições limpas.' },
  { id: 'wetdry', name: 'Wet/dry', about: 'Um amp, dois gabinetes: som seco de um lado, efeitos do outro.' },
  { id: 'estereo', name: 'Dois amps', about: 'O sinal se divide em dois amps, um de cada lado. Cada linha aceita seus próprios efeitos.' },
];

export const pedalDef = (id: string) => PEDALS.find((p) => p.id === id)!;
export const ampDef = (id: string) => AMPS.find((a) => a.id === id)!;
export const cabDef = (id: string) => CABS.find((c) => c.id === id)!;
export const show = (p: Param, v: number) => (p.steps ? p.steps[stepOf(v, p.steps.length)] : p.fmt ? p.fmt(v) : String(Math.round(v * 10)));
