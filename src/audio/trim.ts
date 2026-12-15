/** Level corrections in dB, measured by rendering the “Brit” riff through each unit
 *  at its default knobs (see `calibrate` in engine.ts). Drives land near −20 dB RMS,
 *  compressors near −24 and amps near −18, so swapping gear keeps the volume. */
export const TRIM: { pedal: Record<string, number>; amp: Record<string, number> } = {
  pedal: { ts808: 8, klon: -7.5, sd1: 2, bd2: -13, ds1: -7.5, rat: -18, muff: -18, ff: -18.5, mt2: -20, hm2b: -11, dyna: -2.5, cs3: -3.5, tr2: 1.5, wah2: -0.5 },
  amp: { deluxe: 0, jcm800: 3, jc120: 11, 'twin-vibrato': 23, 'twin-normal': 21, 'ac15-top': 6, 'ac15-crunch': 8.5, mark4: -6.5, 'p6505-red': 4.5, 'p6505-green': 4.5 },
};
