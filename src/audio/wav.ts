import { db } from './units';

/** Level the take to −1 dBFS peak, drop the silence after the last echo and write a 24-bit WAV. */
export function toWav(channels: Float32Array[], sampleRate: number, trimEnd = true): Blob {
  let peak = 0, end = channels[0].length;
  for (const d of channels) for (const x of d) peak = Math.max(peak, Math.abs(x));
  if (!(peak > 1e-5 && peak < Infinity)) throw new Error('o áudio saiu em silêncio');
  let fade = 0;
  if (trimEnd) {
    const floor = peak * db(-66), full = end;
    while (end > 1 && channels.every((d) => Math.abs(d[end - 1]) < floor)) end--;
    end = Math.min(full, end + Math.round(sampleRate * 0.1));
    fade = Math.round(sampleRate * (end === full ? 1 : 0.1)); // repeats still ringing get a longer fade
  }
  const n = channels.length, bytes = end * n * 3, v = new DataView(new ArrayBuffer(44 + bytes + (bytes & 1))), g = (db(-1) / peak) * 8388607;
  const tag = (at: number, s: string) => { for (let i = 0; i < 4; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  tag(0, 'RIFF'); v.setUint32(4, v.byteLength - 8, true); tag(8, 'WAVE'); tag(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, n, true); v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * n * 3, true); v.setUint16(32, n * 3, true); v.setUint16(34, 24, true);
  tag(36, 'data'); v.setUint32(40, bytes, true);
  for (let i = 0, at = 44; i < end; i++) {
    const k = g * Math.min(1, (end - i) / (fade || 1));
    for (let c = 0; c < n; c++, at += 3) { const x = Math.round(channels[c][i] * k); v.setInt16(at, x & 0xffff, true); v.setInt8(at + 2, x >> 16); }
  }
  return new Blob([v], { type: 'audio/wav' });
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim()}.wav`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
