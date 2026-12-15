import { useSyncExternalStore } from 'react';
import { readLstm } from './audio/lstm';

/** A capture the person brought in. It lives in this browser (IndexedDB) and rigs point to it by `id`, a hash of the file. */
export interface Mine { id: string; name: string; kind: 'pedal' | 'amp'; json: string; trim: number; knob: boolean; /** It already sounds like a miked amp. */ cab?: boolean; at: number }

let items: Mine[] = [], store: IDBDatabase | null = null;
const subs = new Set<() => void>();
const emit = () => { items = [...items].sort((a, b) => a.name.localeCompare(b.name)); subs.forEach((f) => f()); };
export const mine = () => items;
export const mineOf = (id: string) => items.find((m) => m.id === id);
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useMine = () => useSyncExternalStore(subscribe, mine);

const run = <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => new Promise<T>((ok, no) => {
  if (!store) return no(new Error('sem armazenamento'));
  const t = store.transaction('captures', mode), r = f(t.objectStore('captures'));
  t.oncomplete = () => ok(r.result); t.onabort = t.onerror = () => no(t.error ?? r.error);
});
/** Resolves once the saved captures are in memory, or right away when the browser keeps nothing. */
export const ready = new Promise<void>((done) => {
  try {
    const q = indexedDB.open('pedal-lab', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('captures', { keyPath: 'id' });
    q.onerror = () => done();
    q.onsuccess = () => { store = q.result; run<Mine[]>('readonly', (s) => s.getAll()).then((l) => { items = l; emit(); }).catch(() => {}).finally(done); };
  } catch { done(); }
});

/** Keeps a capture. Returns false when it only fits in memory for now. */
export async function keep(m: Mine) {
  items = [...items.filter((x) => x.id !== m.id), m]; emit();
  try { await run('readwrite', (s) => s.put(m)); return true; } catch { return false; }
}
export async function forget(id: string) {
  items = items.filter((x) => x.id !== id); emit();
  try { await run('readwrite', (s) => s.delete(id)); } catch { /* it was only in memory */ }
}

export interface Parsed { id: string; name: string; kind?: 'pedal' | 'amp'; json: string; knob: boolean; cab: boolean }
/** Checks one capture file. The error message is meant for the person. */
export async function parse(file: string, text: string): Promise<Parsed> {
  let m: any;
  try { m = JSON.parse(text); } catch { throw new Error('Não é um arquivo de captura.'); }
  const l = readLstm(m);
  if (!l && !(typeof m?.architecture === 'string' && m.config)) throw new Error('Não é uma captura NAM, Proteus, NeuralPi ou AIDA-X.');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  const gear = String(m.metadata?.gear_type ?? m.metadata?.type ?? '').toLowerCase();
  return {
    id: [...hash.slice(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join(''), json: text, knob: !!l?.knob,
    name: file.replace(/^.*[\\/]/, '').replace(/\.(nam|json|aidax)$/i, '').replace(/_+/g, ' ').trim().slice(0, 60) || 'Sem nome',
    cab: /cab|full/.test(gear) || (!/no[-_ ]?cab/i.test(file) && /(^|[^a-z])cab([^a-z]|$)/i.test(file)),
    kind: /pedal|stomp/.test(gear) && !/amp/.test(gear) ? 'pedal' : /amp|rig/.test(gear) ? 'amp' : undefined,
  };
}

const isCapture = (n: string) => /\.(nam|json|aidax)$/i.test(n) && !/(^|\/)(__MACOSX|\.)/.test(n);
/** Text of every capture in the chosen files, looking inside .zip packs. */
export async function* unpack(files: File[]): AsyncGenerator<{ name: string; text: () => Promise<string> }> {
  for (const f of files) {
    if (!/\.zip$/i.test(f.name)) { yield { name: f.name, text: () => f.text() }; continue; }
    const v = new DataView(await f.arrayBuffer()), n = v.byteLength;
    let e = n - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) { yield { name: f.name, text: () => Promise.reject(new Error('O .zip está danificado.')) }; continue; }
    for (let i = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); i > 0 && p + 46 <= n && v.getUint32(p, true) === 0x02014b50; i--) {
      const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), len = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(v.buffer, p + 46, len));
      p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (!isCapture(name) || full > 40e6) continue;
      yield { name, text: async () => {
        const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = new Blob([new Uint8Array(v.buffer, from, size)]);
        if (how === 0) return raw.text();
        if (how !== 8) throw new Error('Compressão não aceita dentro do .zip.');
        return new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      } };
    }
  }
}
