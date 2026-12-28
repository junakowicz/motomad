// What lies between tyre and ground, one pack per ground and one for the bike itself.
//   node tools/sound/ground.mjs            all of them, side by side
//   node tools/sound/ground.mjs mud bike   only these
//   node tools/sound/ground.mjs --wav dir  the pieces as wav files as well, to look at
// Nothing here is a loop. Every pack is a handful of long pieces (beds), out of which tyreAudio.js cuts a new bit every
// time, and many short ones (hits) that it throws. Two things are worked out here:
//   squeal()  tread blocks held by friction that is weaker the faster they slide: they catch, bend, let go, some hundred
//             times a second, all on one carcass that shakes them. That is a skid on anything hard
//   tear()    ground that gives way: a lump, the shear that follows it, and the bits that come loose, each a dull burst
//             of its own. No tones and nothing that decays like a drop, or it would be a brook
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { existsSync, readFileSync, writeFileSync, statSync } from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { SR, ROOT, rng, biquad, drift, fft, pack, index, wav, peak, rms, secs, clamp, fade, resample } from './kit.mjs';

const PI2 = 2 * Math.PI, ln = Math.log, ex = Math.exp;

// ---- friction
// f: what a block would sing alone; blocks: how many, apart: how unlike; bite: how much stronger grip is than slip; damp; tex: grain of the road;
// hop: load swings of the wheel [Hz, depth]; broken 0..1: how often it lets go altogether; plate: steel under it [Hz, s, how much]; env: load over the piece
export function squeal(u, len, { f, blocks = 5, apart = 0.12, bite = 0.55, damp = 0.045, tex = 0.5, hop = [13, 0.35], broken = 0.4, body = [150, 0.12, 0.5], wander = 0.06, press = 1.15, edge = 0.35, plate = null, env = null }) {
  const OS = 3, n = Math.round(len * SR), out = new Float32Array(n), dt = 1 / (SR * OS), V = 1, vs = 0.6;
  const B = Array.from({ length: blocks }, (_, j) => ({ x: 0, v: 0, f: f * (1 + apart * (blocks > 1 ? 2 * j / (blocks - 1) - 1 : 0) + u.r(-0.03, 0.03)), g: u.r(0.7, 1), w: drift(u, 5), j: drift(u, 26), l: drift(u, 17), k: 1, o: 1 }));
  const all = drift(u, 3), brk = drift(u, 7), jud = drift(u, hop[0] * 1.6), grain = biquad('bandpass', 420, 0.5), fine = biquad('bandpass', 2600, 0.5); let cx = 0, cv = 0, hp = u() * 7; const cw = PI2 * body[0], cz = body[1];
  const P = plate ? plate.map(([pf, tau, g]) => ({ w: PI2 * pf, z: 1 / (PI2 * pf * tau), x: 0, v: 0, g })) : [];
  for (let i = 0; i < n; i++) {
    const A = all(), t = i / SR, e = env ? env(t / len) : 1; hp += PI2 * hop[0] * (1 + 0.5 * jud()) / SR; const nz = u.white(), rough = 1 + tex * 1.6 * grain(nz) * 2.4 + hop[1] * Math.sin(hp), gone = clamp(1.5 + 2.6 * (brk() + 0.75 - broken), 0, 1), kick = fine(nz) * tex;
    for (const b of B) { b.w0 = PI2 * b.f * (1 + wander * A + wander * 0.7 * b.w() + 0.035 * b.j()); b.N = Math.max(0, b.w0 * V * press * (1 + 0.5 * b.l()) * rough * gone * e); }
    let acc = 0, plat = 0;
    for (let o = 0; o < OS; o++) {
      let F = 0; for (const b of B) { const r = V - b.v - cv * 0.55, a = Math.abs(r), mu = r / (a + 0.07) * (0.55 + bite * ex(-a / vs)) * b.N * (1 + 0.6 * kick), q = mu - 2 * damp * b.w0 * b.v - b.w0 * b.w0 * b.x; b.v += q * dt; b.x += b.v * dt; F += mu; acc += b.g * (b.v + edge * q / b.w0) / OS; }
      cv += (F / blocks * body[2] - 2 * cz * cw * cv - cw * cw * cx) * dt; cx += cv * dt;
      for (const p of P) { p.v += (F / blocks - 2 * p.z * p.w * p.v - p.w * p.w * p.x) * dt; p.x += p.v * dt; plat += p.g * p.v / OS; }
    }
    out[i] = acc / blocks + 0.4 * cv + plat;
  }
  const hi = biquad('highpass', 90, 0.6); return out.map((v) => hi(v));
}

// ---- bursts: the one stone everything loose is built of
function burst(o, u, at, { g = 1, a = 0.0004, t = 0.004, f = 1500, q = 0.7 }) { const i0 = Math.round(at * SR), m = Math.max(2, Math.round(a * SR)), n = m + Math.round(t * 6 * SR), b = biquad('bandpass', f, q), k = g / Math.sqrt(q > 0.9 ? 1 : 0.8) * 1.6; for (let i = 0; i < n && i0 + i < o.length; i++) { const e = i < m ? i / m : ex(-(i - m) / (t * SR)); if (i0 + i >= 0) o[i0 + i] += b(u.white()) * e * k; } }
// something heavy: a push that sinks as it dies
function knock(o, at, f0, f1, t, g) { const i0 = Math.round(at * SR), n = Math.round(t * 7 * SR); let p = 0; for (let i = 0; i < n && i0 + i < o.length; i++) { const e = ex(-i / (t * SR)); p += PI2 * (f1 + (f0 - f1) * ex(-i / (t * 0.35 * SR))) / SR; if (i0 + i >= 0) o[i0 + i] += Math.sin(p) * e * Math.min(1, i / 70) * g; } }
const between = (u, r) => (Array.isArray(r) ? r[0] * (r[1] / r[0]) ** u() : r), loudly = (u, s) => ex(s * u.gauss() - s * s / 2);

// ev: list of [how many a second, attack ms, dying ms, Hz, how loud, how uneven, q]. lump: seconds from one bump to the next, deep: how far it lets go between them
function tear(u, len, { lump = [0.1, 0.28], deep = 0.75, ev, rub = 0 }) {
  const n = Math.round(len * SR), pre = 0.25, L = n + Math.round(pre * SR), o = new Float32Array(L), env = new Float32Array(L); let i = 0;
  while (i < L) { const m = Math.round(between(u, lump) * SR), a = clamp(loudly(u, 0.45), 0.3, 1.9), up = Math.round(u.r(0.006, 0.03) * SR), k = u.r(1.2, 2.6); for (let j = 0; j < m && i + j < L; j++) env[i + j] = a * (1 - deep + deep * (j < up ? j / up : (1 - (j - up) / Math.max(1, m - up)) ** k)); i += m; }
  { const s = 1 - ex(-PI2 * 45 / SR); let y = env[0]; for (let j = 0; j < L; j++) env[j] = y += s * (env[j] - y); }
  for (const [rate, a, t, f, g, uneven = 0.6, q = 0.7] of ev) { let at = 0; while ((at += -ln(1 - u() * 0.9999) / rate) < L / SR) { const e = env[Math.min(L - 1, Math.round(at * SR))]; if (u() > 0.25 + e) continue; burst(o, u, at, { g: g * (0.35 + e) * loudly(u, uneven), a: between(u, a) / 1000, t: between(u, t) / 1000, f: between(u, f), q }); } }
  if (rub) { const b = biquad('bandpass', rub[1], 0.6), w = drift(u, 30); for (let j = 0; j < L; j++) o[j] += b(u.white()) * rub[0] * env[j] * (1 + 0.6 * w()); }
  return o.subarray(L - n).slice();
}

// ---- colour. curve: dB at KNOTS. A whole family of pieces is brought to it together, so that each keeps what is its own
const KNOTS = [45, 90, 180, 350, 700, 1400, 2800, 5600, 11000];
const curveAt = (c, f) => { const x = clamp(Math.log2(f / 45) / Math.log2(11000 / 45) * 8, 0, 8), i = Math.min(7, Math.floor(x)); let v = c[i] + (c[i + 1] - c[i]) * (x - i); if (f < 45) v -= 14 * Math.log2(45 / f); if (f > 11000) v -= 20 * Math.log2(f / 11000); return v; };
function colour(all, c, keep = 0) {
  const N = 4096, sum = new Float64Array(N / 2 + 1); for (const a of all) for (let i = 0; i < a.length; i += N / 2) { const re = new Float64Array(N), im = new Float64Array(N); for (let k = 0; k < N; k++) re[k] = (a[i + k] || 0) * (0.5 - 0.5 * Math.cos(PI2 * k / N)); fft(re, im); for (let k = 0; k <= N / 2; k++) sum[k] += re[k] * re[k] + im[k] * im[k]; }
  const acc = new Float64Array(N / 2 + 2); for (let k = 0; k <= N / 2; k++) acc[k + 1] = acc[k] + sum[k]; // power per third of an octave, times what the band is wide: the curve is per band and not per Hz
  const want = (f) => { const k = f * N / SR, a = Math.max(0, Math.floor(k * 0.86)), b = Math.min(N / 2 + 1, Math.ceil(k * 1.16) + 1); return curveAt(c, f) - (10 * Math.log10((acc[b] - acc[a]) / (b - a) * Math.max(k * 0.29, 0.3) + 1e-9)); };
  let top = -1e9; const G = Float64Array.from({ length: N / 2 + 1 }, (_, k) => { const w = want(Math.max(20, k * SR / N)); return w; }); for (let k = 4; k <= N / 2; k++) top = Math.max(top, G[k]); const mid = G.slice(4, 900).reduce((x, y) => x + y, 0) / 896;
  return all.map((a) => shape(a, (f) => { const k = f * N / SR, i = Math.min(N / 2 - 1, Math.floor(k)); return (1 - keep) * clamp(G[i] + (G[i + 1] - G[i]) * (k - i) - mid, -60, 46); }));
}
// a filter from a curve in dB, without ringing ahead of a blow (minimum phase)
function shape(a, dBat) {
  const M = 8192, re = new Float64Array(M), im = new Float64Array(M); for (let k = 0; k <= M / 2; k++) { const v = dBat(k * SR / M) * ln(10) / 20; re[k] = v; if (k && k < M / 2) re[M - k] = v; }
  fft(re, im, true); for (let k = 1; k < M / 2; k++) { re[k] *= 2; im[k] *= 2; } for (let k = M / 2 + 1; k < M; k++) re[k] = im[k] = 0; fft(re, im); for (let k = 0; k < M; k++) { const e = ex(re[k]), p = im[k]; re[k] = e * Math.cos(p); im[k] = e * Math.sin(p); } fft(re, im, true); const h = re.slice(0, 4096); for (let k = 3000; k < 4096; k++) h[k] *= (4096 - k) / 1096;
  const n = 1 << Math.ceil(Math.log2(a.length + 4096)), x = new Float64Array(n), y = new Float64Array(n), s = new Float64Array(n), t = new Float64Array(n); x.set(a); s.set(h); fft(x, y); fft(s, t); for (let k = 0; k < n; k++) { const r = x[k] * s[k] - y[k] * t[k]; y[k] = x[k] * t[k] + y[k] * s[k]; x[k] = r; } fft(x, y, true); return Float32Array.from(x.subarray(0, a.length));
}

// ---- finishing: beds all equally loud, hits by their peak, both rounded off and not cut
const even = (a, r = 0.15) => { const g = r / rms(a); return fade(a.map((v) => { const x = v * g; return Math.abs(x) < 0.4 ? x : Math.sign(x) * (0.4 + 0.34 * Math.tanh((Math.abs(x) - 0.4) / 0.34)); }), 0.002, 0.004); };
const trim = (a, floor = 0.012) => { const p = peak(a) * floor; let i = 0, j = a.length - 1; while (i < j && Math.abs(a[i]) < p) i++; while (j > i && Math.abs(a[j]) < p) j--; return a.slice(Math.max(0, i - 48), Math.min(a.length, j + 200)); };
const blow = (a, p = 0.8) => { const b = trim(a), k = p / peak(b); return fade(b.map((v) => v * k), 0.0006, 0.006); };

const many = (n, f) => Array.from({ length: n }, (_, i) => f(i, n)), LONG = [1.62, 1.21, 1.87, 1.38, 1.05];
const beds = (u, n, T, c, k = 1) => colour(many(n, (i) => tear(u, LONG[i % 5] * k, T)), c).map((a) => even(a));
const hits = (u, n, c, make, len = 0.3) => colour(many(n, (i) => { const o = secs(len); make(o, i, u); return o; }), c, 0.25).map((a) => blow(a, u.r(0.55, 0.85)));
const cry = (u, lens, S, c, keep = 0.3) => colour(lens.map((l, i) => squeal(u, l, typeof S === 'function' ? S(i) : S)), c, keep).map((a) => even(a, 0.17));

// what has been thrown up comes down again, thinner and thinner, dull with distance
const rain = (u, n, c, B, len = 0.42) => hits(u, n, c, (o) => { const N = Math.round(u.r(...B.n)); for (let i = 0; i < N; i++) { const p = u() ** 1.5; burst(o, u, p * len * 0.9, { g: (1 - 0.6 * p) * loudly(u, 0.6), a: between(u, B.a) / 1000, t: between(u, B.t) / 1000, f: between(u, B.f), q: 0.7 }); } }, len + 0.05);

// how each sounds from below 45 Hz to 11 kHz, in dB at KNOTS: a wheel that ploughs (a) or cries, and one that skims (b) or scrubs. Kept well away from one another on purpose, so that you know blind where you are
const TINT = {
  asphalt: { a: [-42, -37, -27, -14, 0, -5, -12, -17, -26], b: [-11, 0, -1, -7, -12, -21, -28, -32, -39] },
  concrete: { a: [-48, -48, -38, -26, -9, 0, -6, -10, -16], b: [-36, -30, -20, -20, -14, -4, 0, -2, -10] },
  metal: { a: [-15, -4, -13, -24, -19, -10, 0, -1, -12], b: [-20, 0, -10, -34, -30, -11, -7, -6, -19] },
  dirt: { a: [-24, -14, 0, 0, -6, -10, -15, -25, -39], b: [-42, -32, -16, -10, -3, 0, -3, -16, -28] },
  gravel: { a: [-14, -6, -9, -4, 0, -3, -6, -13, -24], b: [-34, -23, -13, -10, -8, -11, -8, 0, -8] },
  sand: { a: [-37, -28, -19, -14, -8, 0, -8, -31, -48], b: [-43, -35, -22, -7, 0, -4, -19, -35, -48] },
  grass: { a: [-8, -1, -8, -20, -25, -15, 0, -1, -17], b: [-19, -9, -13, -27, -30, -25, -13, 0, -8] },
  litter: { a: [-9, -1, 0, -12, -16, -7, -2, -18, -38], b: [-37, -26, -7, -10, -23, -12, 0, -12, -25] },
  mud: { a: [-16, -4, 0, -2, -12, -25, -38, -48, -48], b: [-33, -24, -12, -4, 0, -13, -32, -46, -48] },
  salt: { a: [-48, -43, -42, -32, -16, -3, 0, -7, -15], b: [-48, -48, -47, -39, -30, -18, -7, 0, -1] },
  ash: { a: [-11, -5, -19, -27, -10, 0, -10, -29, -42], b: [-19, -8, -13, -15, -4, 0, -5, -15, -28] },
  hide: { a: [-48, -44, -28, -3, 0, -12, -27, -40, -48], b: [-21, -6, 0, -2, -15, -29, -35, -44, -48] },
};
const low = (c) => c.map((v, i) => Math.max(-48, v + [9, 6, 3, 0, -2, -3, -4, -4, -4][i])), high = (c) => c.map((v, i) => Math.max(-48, v + [-8, -7, -4, -1, 0, 0, 0, 1, 1][i])); // a rut has more weight than the bed it lies in, a stone less

// ---------------------------------------------------------------- the grounds
// long: beds under a wheel that ploughs (a) and one that skims (b); on hard ground a is the squeal and b the scrubbing. hit: what flies, rut: what the wheel falls into, fall: what lands
const GROUND = {
  // rolled stone and tar, cracked and patched: a rough cry over a roar
  asphalt: (u) => {
    const S = { f: 760, blocks: 5, apart: 0.09, tex: 0.12, hop: [14, 0.35], broken: 0.45, bite: 2.2, press: 1.9, edge: 1, wander: 0.13 };
    return { a: cry(u, [1.5, 1.15, 1.7, 1.3], (i) => ({ ...S, f: 760 * [1, 0.9, 1.08, 0.97][i], blocks: [5, 3, 6, 4][i] }), TINT.asphalt.a), b: beds(u, 3, { lump: [0.03, 0.12], deep: 0.45, ev: [[150, [0.5, 2], [4, 14], [180, 700], 1, 0.5], [320, [0.2, 0.5], [1.5, 5], [700, 2600], 0.45, 0.8]], rub: [0.5, 480] }, TINT.asphalt.b),
      hit: hits(u, 7, [-40, -34, -24, -14, -7, -2, 0, -4, -12], (o) => { burst(o, u, 0.004, { t: u.r(0.001, 0.003), f: u.r(2200, 5200), a: 0.0002 }); for (let i = 0; i < u.r(0, 4); i++) burst(o, u, u.r(0.012, 0.07), { g: u.r(0.2, 0.6), t: u.r(0.001, 0.003), f: u.r(1800, 5200) }); }, 0.09),
      chirp: many(9, () => u.r(0.09, 0.24)).map((l) => squeal(u, l + 0.03, { ...S, f: u.r(690, 900), broken: 0.05, tex: 0.2, env: (x) => Math.sin(Math.PI * Math.min(1, x * 1.05) ** 0.6) ** 1.3 })).map((a, _, all) => blow(a, 0.75)),
      rut: hits(u, 5, [-6, 0, -5, -12, -18, -24, -31, -39, -48], (o) => { knock(o, 0.004, u.r(120, 170), u.r(70, 90), u.r(0.014, 0.026), 1); burst(o, u, 0.003, { g: 0.7, t: u.r(0.006, 0.014), f: u.r(300, 700) }); }, 0.2) };
  },
  // cast slabs: harder, smoother, higher, and a step where one meets the next
  concrete: (u) => {
    const S = { f: 1080, blocks: 3, apart: 0.05, tex: 0.07, hop: [17, 0.3], broken: 0.36, damp: 0.04, body: [230, 0.14, 0.45], bite: 2.4, press: 2.2, edge: 1, wander: 0.12 };
    return { a: cry(u, [1.4, 1.2, 1.6, 1.1], (i) => ({ ...S, f: 1080 * [1, 0.93, 1.07, 0.96][i] }), TINT.concrete.a), b: beds(u, 3, { lump: [0.03, 0.1], deep: 0.35, ev: [[320, [0.2, 0.8], [1.5, 6], [600, 2400], 1, 0.4], [420, [0.1, 0.3], [0.8, 2.5], [2000, 6000], 0.5, 0.7]], rub: [0.6, 1300] }, TINT.concrete.b),
      hit: hits(u, 6, [-48, -44, -34, -22, -10, -4, 0, -1, -7], (o) => { burst(o, u, 0.004, { t: u.r(0.0008, 0.002), f: u.r(3000, 7000), a: 0.0001 }); for (let i = 0; i < u.r(0, 3); i++) burst(o, u, u.r(0.01, 0.05), { g: u.r(0.2, 0.6), t: 0.0012, f: u.r(2600, 7000) }); }, 0.07),
      chirp: many(9, () => u.r(0.08, 0.2)).map((l) => squeal(u, l + 0.03, { ...S, f: u.r(980, 1260), broken: 0.05, tex: 0.15, env: (x) => Math.sin(Math.PI * Math.min(1, x * 1.05) ** 0.6) ** 1.3 })).map((a) => blow(a, 0.75)),
      rut: hits(u, 6, [-26, -12, -4, 0, -2, -6, -10, -17, -28], (o, i) => { const d = u.r(0.018, 0.034); knock(o, 0.004, u.r(170, 210), u.r(95, 120), 0.012, 1); burst(o, u, 0.003, { g: 0.7, t: 0.006, f: u.r(500, 1000) }); if (i % 2) { knock(o, d, u.r(160, 200), 100, 0.012, 0.6); burst(o, u, d, { g: 0.4, t: 0.005, f: u.r(500, 900) }); } }, 0.2) };
  },
  // steel plates on beams, scale and rust on them: less grip, and the whole deck answers
  metal: (u) => {
    const pl = [[128, 0.03, 1.1], [205, 0.022, 0.8], [1240, 0.0026, 0.9], [1710, 0.0022, 1], [2380, 0.0018, 1.1], [3350, 0.0014, 1]], S = { f: 420, blocks: 5, apart: 0.2, tex: 0.3, hop: [11, 0.5], broken: 0.5, damp: 0.05, bite: 1.6, press: 1.8, edge: 0.8, plate: pl, wander: 0.14 };
    const deck = (o, at, g) => { knock(o, at, u.r(105, 140), u.r(84, 98), u.r(0.03, 0.05), 0.9 * g); for (const f of [260, 410, 660, 980, 1430, 2050, 2900, 4100]) burst(o, u, at + u.r(0, 0.002), { g: g * u.r(0.25, 0.7) * (f > 900 ? 1 : 0.6), a: 0.0002, t: u.r(0.007, 0.02) * (900 / (f + 500)) ** 0.3, f: f * u.r(0.86, 1.16), q: 3.2 }); burst(o, u, at, { g: 0.8 * g, t: 0.0015, f: 3600 }); };
    return { a: cry(u, [1.5, 1.2, 1.7, 1.3], (i) => ({ ...S, f: 420 * [1, 0.88, 1.1, 0.95][i], plate: pl.map(([f, t, g]) => [f * u.r(0.86, 1.16), t, g]) }), TINT.metal.a, 0.1), b: beds(u, 3, { lump: [0.05, 0.2], deep: 0.6, ev: [[60, [0.2, 0.6], [5, 16], [1200, 3600], 1, 0.7, 2.4], [40, [0.5, 1.5], [12, 30], [90, 170], 1.3, 0.5, 1.2], [260, [0.1, 0.3], [1, 3], [2400, 6500], 0.5, 0.8]], rub: [0.25, 2600] }, TINT.metal.b),
      hit: hits(u, 7, [-30, -20, -18, -14, -8, -2, 0, -3, -12], (o) => { for (const f of [1300, 2100, 3300, 5000]) burst(o, u, 0.003, { g: u.r(0.3, 0.9), a: 0.0001, t: u.r(0.004, 0.011), f: f * u.r(0.85, 1.2), q: 3 }); burst(o, u, 0.003, { t: 0.001, f: 4800 }); }, 0.1),
      chirp: many(7, () => u.r(0.1, 0.22)).map((l) => squeal(u, l + 0.03, { ...S, f: u.r(400, 560), broken: 0.05, env: (x) => Math.sin(Math.PI * Math.min(1, x * 1.05) ** 0.6) ** 1.3 })).map((a) => blow(a, 0.75)),
      rut: hits(u, 7, [-12, 0, -10, -16, -12, -4, -3, -7, -18], (o, i) => { deck(o, 0.004, 1); if (i % 3) deck(o, u.r(0.02, 0.05), u.r(0.3, 0.7)); }, 0.3) };
  },
  // earth ridden hard: dull clods, crumbs, a few stones
  dirt: (u) => ({ a: beds(u, 4, { lump: [0.1, 0.3], deep: 0.8, ev: [[34, [1, 4], [12, 42], [90, 380], 1.3, 0.6], [190, [0.3, 1], [3, 10], [300, 1200], 0.5, 0.8]] }, TINT.dirt.a), b: beds(u, 3, { lump: [0.07, 0.22], deep: 0.65, ev: [[80, [0.6, 2], [6, 22], [160, 700], 1, 0.6], [380, [0.2, 0.7], [2, 7], [600, 2600], 0.55, 0.9]] }, TINT.dirt.b),
    hit: hits(u, 16, high(TINT.dirt.b), (o) => { burst(o, u, 0.004, { a: 0.0008, t: u.r(0.006, 0.02), f: u.r(220, 700) }); for (let i = 0; i < u.r(2, 8); i++) burst(o, u, 0.006 + 0.09 * u() ** 1.6, { g: u.r(0.1, 0.5), t: u.r(0.002, 0.006), f: u.r(600, 2600) }); }, 0.16),
    rut: hits(u, 7, low(TINT.dirt.a), (o) => { knock(o, 0.006, u.r(100, 140), u.r(58, 74), u.r(0.022, 0.04), 1); burst(o, u, 0.004, { g: 0.8, a: 0.002, t: u.r(0.012, 0.03), f: u.r(160, 380) }); }, 0.28), fall: rain(u, 5, [-30, -18, -8, -2, 0, -4, -12, -22, -36], { n: [9, 20], a: [0.3, 1], t: [2, 8], f: [400, 2000] }) }),
  // stones from pea to fist: they knock on each other, sharp and never twice the same
  gravel: (u) => ({ a: beds(u, 4, { lump: [0.08, 0.24], deep: 0.7, ev: [[70, [0.3, 1], [4, 14], [260, 1100], 1.2, 0.8, 1.1], [330, [0.1, 0.3], [0.9, 3.5], [1200, 5200], 0.75, 1, 1.1], [18, [1, 3], [14, 34], [90, 220], 1.3, 0.5]] }, TINT.gravel.a), b: beds(u, 3, { lump: [0.06, 0.2], deep: 0.6, ev: [[120, [0.2, 0.6], [2, 7], [600, 2400], 1, 0.9, 1.1], [520, [0.05, 0.2], [0.6, 2.2], [2000, 7500], 0.8, 1, 1]] }, TINT.gravel.b),
    hit: hits(u, 18, high(TINT.gravel.b), (o) => { const f = 900 * 5 ** u(); burst(o, u, 0.003, { a: 0.0001, t: u.r(0.0012, 0.005), f, q: 1.3 }); let at = 0.003; for (let i = 0; i < u.r(0, 5); i++) { at += u.r(0.006, 0.034); burst(o, u, at, { g: u.r(0.15, 0.7), a: 0.0001, t: u.r(0.001, 0.004), f: f * u.r(0.7, 1.7), q: 1.2 }); } }, 0.15),
    rut: hits(u, 6, low(TINT.gravel.a), (o) => { knock(o, 0.005, u.r(120, 165), u.r(72, 92), u.r(0.016, 0.03), 0.8); for (let i = 0; i < 9; i++) burst(o, u, 0.002 + 0.05 * u() ** 1.7, { g: u.r(0.2, 0.8), a: 0.0002, t: u.r(0.002, 0.008), f: u.r(500, 3200), q: 1.1 }); }, 0.2), fall: rain(u, 5, [-44, -36, -24, -13, -5, 0, -1, -7, -17], { n: [8, 22], a: [0.1, 0.2], t: [0.8, 3], f: [1100, 5200] }) }),
  // it runs like a thick liquid but it is dry: soft, wide, no edges at all, the wheel sinks and climbs
  sand: (u) => ({ a: beds(u, 4, { lump: [0.2, 0.5], deep: 0.7, ev: [[90, [4, 12], [18, 50], [250, 900], 1, 0.4], [500, [0.6, 2], [4, 12], [500, 1900], 0.4, 0.4]], rub: [0.5, 760] }, TINT.sand.a), b: beds(u, 3, { lump: [0.16, 0.42], deep: 0.72, ev: [[140, [3, 9], [10, 34], [600, 2000], 1, 0.4], [600, [0.4, 1.4], [3, 8], [1100, 3200], 0.4, 0.4]], rub: [0.5, 1500] }, TINT.sand.b),
    hit: hits(u, 12, high(TINT.sand.b), (o) => { burst(o, u, 0.004, { a: u.r(0.004, 0.014), t: u.r(0.012, 0.034), f: u.r(500, 1700) }); for (let i = 0; i < 14; i++) burst(o, u, 0.006 + 0.09 * u(), { g: 0.25, a: 0.0008, t: 0.004, f: u.r(900, 2800) }); }, 0.24),
    rut: hits(u, 6, low(TINT.sand.a), (o) => { knock(o, 0.01, u.r(110, 140), u.r(74, 90), u.r(0.03, 0.05), 0.7); burst(o, u, 0.004, { g: 1, a: 0.01, t: u.r(0.03, 0.05), f: u.r(220, 420) }); }, 0.36), fall: rain(u, 5, [-46, -42, -30, -15, -4, 0, -5, -14, -26], { n: [40, 80], a: [0.5, 1.5], t: [2, 6], f: [800, 3000] }) }),
  // turf dried to straw: soft and hollow below, stalks whipping and snapping on fork and boots
  grass: (u) => ({ a: beds(u, 4, { lump: [0.09, 0.26], deep: 0.85, ev: [[26, [3, 9], [22, 60], [70, 210], 1.5, 0.5], [44, [1, 6], [5, 24], [2600, 8000], 0.7, 0.7], [120, [0.1, 0.3], [0.7, 2.4], [2400, 9000], 0.55, 1]] }, TINT.grass.a), b: beds(u, 3, { lump: [0.08, 0.22], deep: 0.85, ev: [[70, [2, 9], [7, 26], [2400, 8000], 1, 0.6], [170, [0.1, 0.3], [0.7, 2.4], [2400, 9500], 0.7, 1], [20, [3, 8], [18, 40], [100, 260], 1, 0.5]] }, TINT.grass.b),
    hit: hits(u, 16, high(TINT.grass.b), (o, i) => { if (i % 2) { let at = 0.003; for (let k = 0; k < u.r(1, 5); k++) { burst(o, u, at, { g: u.r(0.4, 1), a: 0.0001, t: u.r(0.0006, 0.002), f: u.r(2600, 8000) }); at += u.r(0.004, 0.03); } } else burst(o, u, 0.004, { a: u.r(0.006, 0.018), t: u.r(0.01, 0.03), f: u.r(2600, 6500) }); if (i % 3 === 0) burst(o, u, 0.006, { g: 0.7, a: 0.002, t: 0.02, f: 170 }); }, 0.16),
    rut: hits(u, 7, low(TINT.grass.a), (o) => { knock(o, 0.008, u.r(95, 125), u.r(62, 74), u.r(0.03, 0.05), 1); burst(o, u, 0.004, { g: 0.9, a: 0.004, t: u.r(0.02, 0.04), f: u.r(110, 240) }); for (let i = 0; i < 5; i++) burst(o, u, 0.004 + 0.06 * u(), { g: 0.16, t: 0.0014, f: u.r(2600, 7000) }); }, 0.34), fall: rain(u, 4, [-40, -26, -16, -12, -10, -6, -1, 0, -8], { n: [6, 14], a: [0.2, 1], t: [1, 5], f: [1500, 7000] }) }),
  // last year's leaves and needles over soft earth, twigs in it that snap
  litter: (u) => ({ a: beds(u, 4, { lump: [0.12, 0.34], deep: 0.8, ev: [[24, [3, 8], [20, 50], [110, 320], 1.3, 0.5], [150, [0.8, 3], [3, 12], [900, 2800], 0.6, 0.7], [34, [0.05, 0.15], [0.8, 3], [900, 2600], 1.6, 0.9, 1.4]] }, TINT.litter.a), b: beds(u, 3, { lump: [0.1, 0.28], deep: 0.8, ev: [[190, [0.8, 4], [3, 14], [1000, 3200], 1, 0.7], [50, [0.05, 0.15], [0.8, 3], [900, 2800], 1.7, 0.9, 1.4], [16, [3, 8], [18, 40], [140, 340], 1.1, 0.5]] }, TINT.litter.b),
    hit: hits(u, 16, high(TINT.litter.b), (o, i) => { if (i % 3) { let at = 0.003; const f = u.r(900, 2400); for (let k = 0; k < u.r(1, 4); k++) { burst(o, u, at, { g: u.r(0.4, 1), a: 0.00008, t: u.r(0.001, 0.004), f: f * u.r(0.8, 1.5), q: 1.3 }); at += u.r(0.002, 0.018); } } else for (let k = 0; k < 14; k++) burst(o, u, 0.003 + 0.09 * u(), { g: u.r(0.2, 0.6), a: 0.001, t: u.r(0.003, 0.009), f: u.r(1000, 3000) }); }, 0.16),
    rut: hits(u, 7, low(TINT.litter.a), (o) => { knock(o, 0.008, u.r(120, 150), u.r(82, 98), u.r(0.026, 0.04), 1); burst(o, u, 0.004, { g: 0.9, a: 0.004, t: u.r(0.016, 0.034), f: u.r(170, 340) }); for (let i = 0; i < 8; i++) burst(o, u, 0.004 + 0.08 * u(), { g: 0.25, t: 0.003, f: u.r(900, 2600) }); }, 0.32), fall: rain(u, 4, [-44, -34, -24, -16, -6, 0, -2, -10, -24], { n: [10, 26], a: [0.6, 2], t: [2, 7], f: [1000, 3000] }) }),
  // it holds the wheel and lets go: slaps and sucks, thick lumps, almost nothing on top. No bubbles
  mud: (u) => ({ a: beds(u, 4, { lump: [0.12, 0.36], deep: 0.85, ev: [[30, [5, 18], [20, 60], [130, 420], 1.3, 0.6], [26, [0.8, 2.5], [7, 22], [320, 900], 1, 0.7]], rub: [0.35, 300] }, TINT.mud.a), b: beds(u, 3, { lump: [0.09, 0.26], deep: 0.8, ev: [[50, [2, 8], [9, 30], [260, 800], 1.2, 0.6], [44, [0.6, 2], [5, 15], [600, 1500], 0.9, 0.7]], rub: [0.35, 600] }, TINT.mud.b),
    hit: hits(u, 14, high(TINT.mud.b), (o) => { burst(o, u, 0.004, { a: 0.001, t: u.r(0.012, 0.034), f: u.r(260, 620) }); burst(o, u, u.r(0.008, 0.02), { g: 0.6, a: 0.003, t: u.r(0.008, 0.02), f: u.r(500, 1200) }); if (u() < 0.5) burst(o, u, u.r(0.04, 0.1), { g: 0.5, a: 0.002, t: 0.014, f: u.r(280, 700) }); }, 0.24),
    rut: hits(u, 7, low(TINT.mud.a), (o) => { knock(o, 0.01, u.r(120, 150), u.r(78, 92), u.r(0.03, 0.05), 0.9); burst(o, u, 0.004, { g: 1, a: 0.005, t: u.r(0.02, 0.05), f: u.r(200, 420) }); burst(o, u, u.r(0.05, 0.1), { g: 0.5, a: 0.02, t: 0.02, f: u.r(300, 600) }); }, 0.36), fall: rain(u, 5, [-40, -22, -6, 0, -4, -14, -28, -42, -48], { n: [4, 9], a: [0.8, 2.5], t: [8, 22], f: [260, 900] }) }),
  // a crust that carries until it does not: brittle plates breaking under the wheel
  salt: (u) => ({ a: beds(u, 4, { lump: [0.05, 0.16], deep: 0.75, ev: [[90, [0.05, 0.15], [1.2, 5], [1400, 4200], 1.3, 0.9, 1.2], [420, [0.05, 0.12], [0.5, 1.8], [2600, 9000], 0.8, 0.9]] }, TINT.salt.a), b: beds(u, 3, { lump: [0.04, 0.12], deep: 0.6, ev: [[60, [0.05, 0.15], [0.8, 3], [2400, 6000], 1, 0.9, 1.2], [700, [0.04, 0.1], [0.4, 1.3], TINT.salt.b, 0.9, 0.8]] }, [-48, -48, -44, -36, -22, -10, -3, 0, -1]),
    hit: hits(u, 18, high(TINT.salt.b), (o) => { let at = 0.003; for (let k = 0; k < u.r(2, 7); k++) { burst(o, u, at, { g: u.r(0.3, 1), a: 0.00006, t: u.r(0.0006, 0.003), f: u.r(1600, 7000), q: 1.1 }); at += u.r(0.002, 0.02); } }, 0.14),
    rut: hits(u, 6, low(TINT.salt.a), (o) => { knock(o, 0.006, u.r(150, 190), 110, 0.014, 0.5); for (let i = 0; i < 16; i++) burst(o, u, 0.003 + 0.07 * u() ** 1.8, { g: u.r(0.2, 0.9), a: 0.00006, t: u.r(0.0008, 0.004), f: u.r(900, 7000), q: 1.1 }); }, 0.18), fall: rain(u, 5, [-48, -48, -44, -34, -18, -7, -1, 0, -3], { n: [12, 30], a: [0.05, 0.1], t: [0.5, 1.6], f: [2200, 9000] }) }),
  // powder over burnt earth: the wheel falls into it, a breath of dust, a cinder cracks here and there
  ash: (u) => ({ a: beds(u, 4, { lump: [0.16, 0.44], deep: 0.9, ev: [[22, [8, 22], [30, 80], [60, 150], 1.6, 0.5], [70, [5, 14], [14, 40], [900, 2600], 0.3, 0.5], [9, [0.05, 0.1], [0.6, 2], [2600, 6000], 1, 0.8]] }, TINT.ash.a), b: beds(u, 3, { lump: [0.14, 0.36], deep: 0.85, ev: [[20, [8, 20], [24, 60], [70, 170], 1.4, 0.5], [120, [4, 12], [10, 30], [1100, 3200], 0.7, 0.5], [16, [0.05, 0.1], [0.6, 2], [2600, 6000], 1, 0.8]] }, TINT.ash.b),
    hit: hits(u, 13, high(TINT.ash.b), (o, i) => { if (i % 2) burst(o, u, 0.004, { a: u.r(0.008, 0.02), t: u.r(0.016, 0.04), f: u.r(1000, 2600) }); else { let at = 0.003; for (let k = 0; k < u.r(1, 4); k++) { burst(o, u, at, { g: u.r(0.4, 1), a: 0.00008, t: u.r(0.0008, 0.0026), f: u.r(1800, 5200) }); at += u.r(0.004, 0.03); } } burst(o, u, 0.006, { g: 0.8, a: 0.006, t: 0.026, f: u.r(80, 130) }); }, 0.22),
    rut: hits(u, 7, low(TINT.ash.a), (o) => { knock(o, 0.01, u.r(80, 100), u.r(52, 62), u.r(0.04, 0.065), 1); burst(o, u, 0.004, { g: 0.7, a: 0.012, t: u.r(0.03, 0.06), f: u.r(80, 160) }); burst(o, u, 0.02, { g: 0.12, a: 0.03, t: 0.04, f: 1500 }); }, 0.42), fall: rain(u, 4, [-40, -26, -24, -20, -8, 0, -2, -9, -20], { n: [20, 40], a: [2, 6], t: [4, 14], f: [900, 3000] }) }),
  // grown or set, a hand thick and tough: it stretches with the tyre, moans low, tears free with a slap
  hide: (u) => {
    const S = { f: 205, blocks: 4, apart: 0.24, tex: 0.12, hop: [7, 0.5], broken: 0.45, damp: 0.09, bite: 1.7, press: 1.8, edge: 0.6, body: [92, 0.3, 0.8], wander: 0.18 };
    const moan = colour([1.5, 1.2, 1.7].map((l, i) => squeal(u, l, { ...S, f: 205 * [1, 0.84, 1.15][i] })), TINT.hide.b, 0.2), slap = colour([1.5, 1.2, 1.7].map((l) => tear(u, l, { lump: [0.12, 0.34], deep: 0.85, ev: [[14, [0.8, 2.5], [10, 26], [240, 520], 1.4, 0.6, 1.4]] })), TINT.hide.b);
    return { b: moan.map((m, i) => { const g = 0.7 * rms(m) / rms(slap[i]); return even(m.map((v, k) => v + slap[i][k] * g)); }), a: colour([1.6, 1.25, 1.8, 1.4].map((l, i) => squeal(u, l, { ...S, f: 410 * [1, 0.88, 1.13, 0.94][i], blocks: 5, damp: 0.06, broken: 0.5, tex: 0.18, hop: [10, 0.5] })), TINT.hide.a, 0.2).map((a) => even(a)),
      hit: hits(u, 11, high(TINT.hide.b), (o, i) => { burst(o, u, 0.003, { a: 0.0008, t: u.r(0.008, 0.018), f: u.r(260, 560), q: 1.6 }); if (i % 2) burst(o, u, u.r(0.03, 0.07), { g: 0.6, a: 0.001, t: 0.01, f: u.r(320, 700), q: 1.5 }); }, 0.17).concat(many(5, () => blow(squeal(u, u.r(0.09, 0.17), { ...S, f: u.r(330, 520), broken: 0.05, damp: 0.06, env: (x) => Math.sin(Math.PI * Math.min(1, x * 1.05) ** 0.7) ** 1.2 }), 0.6))),
      rut: hits(u, 7, low(TINT.hide.a), (o) => { knock(o, 0.006, u.r(170, 210), u.r(112, 130), u.r(0.02, 0.034), 1); burst(o, u, 0.003, { g: 0.7, a: 0.002, t: u.r(0.012, 0.026), f: u.r(200, 380), q: 1.3 }); }, 0.28), fall: rain(u, 3, [-46, -32, -12, 0, -4, -14, -26, -40, -48], { n: [2, 6], a: [0.8, 2], t: [6, 16], f: [300, 900] }) };
  },
  // ---- and what is not ground: the bike that has to go over it, knobs, and a wet film
  bike: (u) => ({
    rattle: hits(u, 7, [-34, -24, -12, -6, -3, 0, -2, -8, -18], (o) => { let at = 0.003; for (let k = 0; k < u.r(4, 10); k++) { const f = [560, 820, 1250, 1900, 2700, 3900][Math.floor(u() * 6)] * u.r(0.88, 1.14), g = u.r(0.25, 1) * ex(-at * 7); burst(o, u, at, { g, a: 0.0002, t: u.r(0.002, 0.008), f, q: 1.8 }); burst(o, u, at + u.r(0, 0.003), { g: g * 0.7, a: 0.0002, t: 0.0015, f: f * 2.3 }); at += u.r(0.008, 0.045); } }, 0.32), // chain on its guard, plates on their bolts, loose keys of metal: no part of it free to ring
    fork: hits(u, 6, [-11, -1, 0, -3, -7, -9, -13, -20, -30], (o) => { knock(o, 0.006, u.r(130, 165), u.r(78, 92), u.r(0.018, 0.03), 1); burst(o, u, 0.004, { g: 0.7, a: 0.0006, t: u.r(0.007, 0.015), f: u.r(280, 520), q: 1.2 }); burst(o, u, 0.005, { g: 0.45, a: 0.0003, t: u.r(0.003, 0.006), f: u.r(1100, 2000), q: 1.4 }); burst(o, u, u.r(0.05, 0.09), { g: 0.3, a: 0.001, t: 0.007, f: u.r(400, 900), q: 1.2 }); }, 0.2), // bottoms out, comes back
    edge: hits(u, 4, [-5, 0, -2, -6, -11, -15, -21, -29, -40], (o) => { knock(o, 0.006, u.r(115, 140), u.r(54, 66), u.r(0.04, 0.055), 1.2); burst(o, u, 0.004, { g: 0.9, a: 0.001, t: u.r(0.014, 0.028), f: u.r(170, 360) }); burst(o, u, 0.004, { g: 0.4, a: 0.0003, t: 0.006, f: u.r(700, 1500) }); }, 0.34), // over the lip of the road
    guard: hits(u, 9, [-34, -24, -10, -1, 0, -3, -7, -13, -24], (o) => { burst(o, u, 0.003, { a: 0.0002, t: u.r(0.005, 0.012), f: u.r(330, 900), q: 1.7 }); burst(o, u, 0.003, { g: 0.6, a: 0.0001, t: 0.0015, f: u.r(1800, 4200) }); if (u() < 0.4) burst(o, u, u.r(0.015, 0.05), { g: 0.4, a: 0.0002, t: 0.005, f: u.r(400, 1200), q: 1.4 }); }, 0.09), // a stone against mudguard or belly
    lug: colour([0.95, 1.15, 0.8].map((l) => { const o = secs(l); let at = 0, k = 0; const mine = many(31, () => [u.r(0.85, 1.15), u.r(0.55, 1.2)]), w = drift(u, 6); while (at < l) { const [d, g] = mine[k++ % 31]; for (let i = 0; i < 90; i++) w(); burst(o, u, at, { g: g * loudly(u, 0.35), a: 0.0009, t: u.r(0.002, 0.005), f: u.r(150, 420), q: 0.9 }); burst(o, u, at, { g: g * 0.35 * loudly(u, 0.5), a: 0.0003, t: 0.0012, f: u.r(700, 1500) }); at += d * u.r(0.9, 1.1) * (1 + 0.25 * w()) / 104; } return o; }), [-22, -8, 0, -2, -9, -17, -26, -36, -46], 0.3).map((a) => even(a)), // knobs, one after the other, none quite like the last
    film: colour([0.9, 1.1, 0.75].map((l) => tear(u, l, { lump: [0.05, 0.17], deep: 0.7, ev: [[210, [1, 4], [4, 14], [700, 2600], 1, 0.6], [130, [0.3, 1], [2, 6], [1600, 4600], 0.6, 0.8], [30, [0.4, 1], [6, 14], [300, 800], 1.2, 0.6]] })), [-42, -30, -16, -7, -1, 0, -3, -10, -22]).map((a) => even(a)), // a thin film torn off the road and flung at the guard, in rags
  }),
};
const KBPS = { bike: 64 }, FILES = Object.keys(GROUND);

function bake(name, dir) {
  const u = rng(1000 + 77 * FILES.indexOf(name)), G = GROUND[name](u), parts = {}; for (const k in G) G[k].forEach((a, i) => { for (const v of a) if (!Number.isFinite(v)) throw new Error(`${name} ${k}${i}`); parts[k + i] = a; if (dir) wav(join(dir, `${name}_${k}${i}.wav`), a); });
  const list = pack(`gnd-${name}`, parts, { kbps: KBPS[name] || 80 }); return { list, note: `${`gnd-${name}`.padEnd(13)} ${String(Math.round(statSync(join(ROOT, 'public/sfx', `gnd-${name}.mp3`)).size / 1000)).padStart(4)} KB  ${Object.keys(parts).length} pieces` };
}

if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), dir = args[0] === '--wav' ? args.splice(0, 2)[1] : null, want = args.length ? args : FILES, at = join(ROOT, 'src/game/sfx/grounds.js'), old = existsSync(at) ? (await import(at)).default : {}, done = {}, todo = [...want];
  await Promise.all(Array.from({ length: Math.min(4, want.length) }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { dir } }), next = () => (todo.length ? w.postMessage(todo.shift()) : w.terminate().then(ok)); w.on('message', (m) => { done[m.name] = m.list; console.log(m.note); next(); }); w.on('error', no); next(); })));
  const all = {}; for (const f of FILES) { const l = done[f] || old[`gnd-${f}`]; if (l) all[`gnd-${f}`] = l; } index('grounds', all); writeFileSync(at, readFileSync(at, 'utf8').replace('grounds.mjs', 'ground.mjs'));
} else parentPort?.on('message', (name) => parentPort.postMessage({ name, ...bake(name, workerData.dir) }));
