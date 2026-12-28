// Shared by everything that bakes sounds: noise, filters, pipes, rooms, and the packer that writes public/sfx/<file>.mp3
// with its list. Node only, no packages; ffmpeg has to be installed. Sounds are Float32Array, mono, SR samples a second.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SR = 48000, ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), MARK = 0.05;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mixv = (a, b, t) => a + (b - a) * t;
export const secs = (s) => new Float32Array(Math.round(s * SR));

// the same seed bakes the same sound
export function rng(seed = 1) { let s = seed >>> 0 || 1; const u = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; u.r = (a, b) => a + (b - a) * u(); u.white = () => u() * 2 - 1; u.gauss = () => { let v = 0; for (let i = 0; i < 6; i++) v += u(); return (v - 3) * 1.414; }; return u; }

// ---- filters: each returns a function, one sample in, one out
export function biquad(type, f, q = 0.707, db = 0) {
  const w = 2 * Math.PI * Math.min(f, SR * 0.49) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (db / 40); let b0, b1, b2, a0, a1, a2;
  if (type === 'lowpass') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'highpass') { b0 = (1 + c) / 2; b1 = -1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bandpass') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else { const r = 2 * Math.sqrt(A) * al, hi = type === 'highshelf' ? -1 : 1; b0 = A * (A + 1 - hi * (A - 1) * c + r); b1 = hi * 2 * A * (A - 1 - hi * (A + 1) * c); b2 = A * (A + 1 - hi * (A - 1) * c - r); a0 = A + 1 + hi * (A - 1) * c + r; a1 = -hi * 2 * (A - 1 + hi * (A + 1) * c); a2 = A + 1 + hi * (A - 1) * c - r; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
export const onepole = (f) => { const k = 1 - Math.exp(-2 * Math.PI * f / SR); let y = 0; return (x) => (y += k * (x - y)); };
export const dcblock = (f = 18) => { const r = 1 - 2 * Math.PI * f / SR; let x1 = 0, y = 0; return (x) => { y = x - x1 + r * y; x1 = x; return y; }; };
export function pink(u) { let a = 0, b = 0, c = 0; return () => { const w = u.white(); a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; return (a + b + c + w * 0.1848) * 0.25; }; }
export function drift(u, hz) { let y = 0, z = 0; const k = 1 - Math.exp(-2 * Math.PI * hz / SR), g = 1.6 * Math.sqrt(1 / k); return () => { y += k * (u.white() - y); z += k * (y - z); return z * g; }; } // slow wander, mostly inside -1..1
export const run = (a, ...f) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { let v = a[i]; for (const g of f) v = g(v); o[i] = v; } return o; };

// a delay that can be any length, for pipes: write one sample, read d samples back
export class Delay {
  constructor(max) { this.n = 1 << Math.ceil(Math.log2(max + 4)); this.b = new Float32Array(this.n); this.i = 0; }
  put(v) { this.b[this.i] = v; this.i = (this.i + 1) & (this.n - 1); }
  get(d) { const p = this.i - 1 - d + this.n * 4, j = Math.floor(p), f = p - j, m = this.n - 1; const a = this.b[(j - 1) & m], b = this.b[j & m], c = this.b[(j + 1) & m], e = this.b[(j + 2) & m]; return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - e + f * (3 * (b - c) + e - a))); }
}

// ---- spectra
export function fft(re, im, inv = false) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let L = 2; L <= n; L <<= 1) { const a = (inv ? 2 : -2) * Math.PI / L, h = L >> 1; for (let k = 0; k < h; k++) { const c = Math.cos(a * k), s = Math.sin(a * k); for (let i = k; i < n; i += L) { const j = i + h, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } } }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
export function convolve(a, h) { const n = 1 << Math.ceil(Math.log2(a.length + h.length)), r = new Float64Array(n), i = new Float64Array(n), s = new Float64Array(n), j = new Float64Array(n); r.set(a); s.set(h); fft(r, i); fft(s, j); for (let k = 0; k < n; k++) { const x = r[k] * s[k] - i[k] * j[k]; i[k] = r[k] * j[k] + i[k] * s[k]; r[k] = x; } fft(r, i, true); return Float32Array.from(r.subarray(0, a.length + h.length - 1)); }

// ---- places. outdoors: the ground bounce, a scatter of things near by, then a dark ragged tail that air has dulled
export function outdoors(u, { len = 1.6, near = 0.5, tail = 0.35, dull = 1 } = {}) {
  const h = secs(len), hit = (t, g, cut, w) => { const f = onepole(cut), i0 = Math.round(t * SR), n = Math.round(w * SR); for (let i = 0; i < n && i0 + i < h.length; i++) h[i0 + i] += f(u.white()) * g * Math.exp(-3 * i / n) * Math.min(1, i / 12); };
  h[0] = 1; h[Math.round(0.0031 * SR)] += -0.45 * near;
  for (let k = 0; k < 22; k++) { const t = 0.012 + 0.25 * u() ** 1.7; hit(t, near * 0.5 * Math.exp(-t * 9) * u.r(0.3, 1), 5200 * Math.exp(-t * 4 * dull), 0.004 + 0.02 * t); }
  let y = 0; const w = drift(u, 7); for (let i = Math.round(0.03 * SR); i < h.length; i++) { const t = i / SR, k = 1 - Math.exp(-2 * Math.PI * (300 + 3200 * Math.exp(-t * 5 * dull)) / SR); y += k * (u.white() - y); h[i] += y * tail * 0.12 * Math.exp(-t * 4.6 / len) * (1 - Math.exp(-(t - 0.03) * 30)) * (0.75 + 0.5 * w()); }
  return h;
}

// ---- finishing
export const peak = (a) => { let p = 0; for (const v of a) p = Math.max(p, Math.abs(v)); return p; };
export const rms = (a, i = 0, j = a.length) => { let s = 0; for (let k = i; k < j; k++) s += a[k] * a[k]; return Math.sqrt(s / Math.max(1, j - i)); };
export const gain = (a, g) => a.map((v) => v * g);
export const normal = (a, p = 0.9) => gain(a, p / (peak(a) || 1));
export const level = (a, r) => gain(a, r / (rms(a) || 1));
export const fade = (a, i = 0.001, o = 0.02) => { const n = Math.round(i * SR), m = Math.round(o * SR), b = a.slice(); for (let k = 0; k < n; k++) b[k] *= k / n; for (let k = 0; k < m; k++) b[b.length - 1 - k] *= k / m; return b; };
export const add = (to, a, at = 0, g = 1) => { const i0 = Math.round(at * SR); for (let i = 0; i < a.length && i0 + i < to.length; i++) if (i0 + i >= 0) to[i0 + i] += a[i] * g; return to; };
export const soft = (x, d = 1) => Math.tanh(x * d) / Math.tanh(d);
export const resample = (a, rate) => { const n = Math.floor(a.length / rate), o = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i * rate, j = Math.floor(p), f = p - j; o[i] = (a[j] || 0) * (1 - f) + (a[j + 1] || 0) * f; } return o; };
// noise with no period: folded over itself so that the end runs into the beginning (equal power)
export function seamless(a, x = 0.25) { const m = Math.round(x * SR), n = a.length - m, o = a.slice(0, n); for (let i = 0; i < m; i++) { const t = i / m; o[i] = a[i] * Math.sqrt(t) + a[n + i] * Math.sqrt(1 - t); } return o; }

// ---- files
export function decode(path, sr = SR) { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(sr), '-f', 'f32le', '-'], { maxBuffer: 1 << 29 }); if (r.status) throw new Error(String(r.stderr)); return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.length)); }
export function wav(path, a, sr = SR) { mkdirSync(dirname(path), { recursive: true }); const ch = a instanceof Float32Array ? [a] : a, n = ch[0].length, b = Buffer.alloc(44 + n * 2 * ch.length); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2 * ch.length, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(ch.length, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2 * ch.length, 28); b.writeUInt16LE(2 * ch.length, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2 * ch.length, 40); let o = 44; for (let i = 0; i < n; i++) for (const c of ch) { b.writeInt16LE(Math.round(clamp(c[i], -1, 1) * 32767), o); o += 2; } writeFileSync(path, b); }

// parts: { key: Float32Array | { a, loop: true } }. A loop must repeat perfectly as it stands: it is written with its own end before it
// and its own beginning after it, so that a cut a hair early or late still loops. -> the list for soundBank.js
export function pack(file, parts, { kbps = 96, sfx = join(ROOT, 'public/sfx') } = {}) {
  const PAD = 0.045, list = {}, all = []; let n = Math.round(0.14 * SR); const head = new Float32Array(n), m = Math.round(MARK * SR); head[m] = 0.95; head[m + 1] = -0.7; head[m - 1] = -0.5; all.push(head); // the click the loader looks for
  for (const k in parts) { const loop = !!parts[k].loop, a = loop ? parts[k].a : parts[k], p = Math.round(PAD * SR), before = new Float32Array(p), after = new Float32Array(p); if (loop) for (let i = 0; i < p; i++) { before[p - 1 - i] = a[(a.length * 8 - 1 - i) % a.length]; after[i] = a[i % a.length]; } list[k] = [+((n + p) / SR).toFixed(6), +(a.length / SR).toFixed(6), ...(loop ? [1] : [])]; all.push(before, a, after); n += a.length + p * 2; }
  const whole = new Float32Array(n + Math.round(0.1 * SR)); let at = 0; for (const a of all) { whole.set(a, at); at += a.length; } const over = peak(whole); if (over > 0.99) throw new Error(`${file}: peaks at ${over.toFixed(2)}, turn it down`);
  const dir = mkdtempSync(join(tmpdir(), 'bake-')), w = join(dir, 'a.wav'); wav(w, whole); mkdirSync(sfx, { recursive: true }); const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, '-ac', '1', '-map_metadata', '-1', join(sfx, `${file}.mp3`)]); rmSync(dir, { recursive: true, force: true }); if (r.status) throw new Error(String(r.stderr)); return list;
}
// index(group, { file: list }): the module the game imports
export function index(group, files, dir = join(ROOT, 'src/game/sfx')) { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, `${group}.js`), `// written by tools/sound/${group}.mjs: what lies where in public/sfx, in seconds [from, long, loops]\nexport default ${JSON.stringify(files, null, 1).replace(/\[\s+/g, '[').replace(/\s+\]/g, ']').replace(/,\s+(?=[\d.])/g, ', ')};\n`); }
export { readFileSync };
