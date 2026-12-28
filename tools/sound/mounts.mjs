// The thirteen guns bolted to the bike: node tools/sound/mounts.mjs [id ...] [--wav folder]
// For each one: what would really move, strike, tear or burn, and then that. Bodies are many short partials so
// strongly damped that none can be picked out, air is pressure waves and torn noise, and nothing holds a note.
//   id: leaving the bike   id!: arriving   id~: what comes back. Baked at the level they have next to each other (LOUD).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { SR, ROOT, MARK, secs, rng, biquad, onepole, dcblock, drift, run, fft, convolve, outdoors, peak, fade, add, clamp, mixv, resample, decode, wav, pack, index } from './kit.mjs';

const C = 343, TAU = Math.PI * 2, lg = (lo, hi, t) => lo * (hi / lo) ** t, bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)));

// ---- things that are struck
// n partials between lo and hi, one in every step of the scale but nowhere exact. q: how many half turns until it is dead (steel in bolts 6, wood 4, leather 2)
const body = (u, n, lo, hi, q = 4, tilt = 0) => Array.from({ length: n }, (_, i) => { const f = lg(lo, hi, (i + u()) / n); return [f, q * u.r(0.65, 1.35), (u.r(0.35, 1) * (u() < 0.5 ? -1 : 1)) * (f / lo) ** tilt / Math.sqrt(n)]; });
const other = (u, m, k = 0.06) => m.map(([f, q, g]) => [f * u.r(1 - k, 1 + k), q, g * u.r(0.5, 1.4)]); // the same thing, hit somewhere else
// a contact that lasts c seconds: the softer it is, the longer, and the duller what it wakes
const tap = (e, at, c, g) => { const n = Math.max(2, Math.round(c * SR)), i0 = Math.round(at * SR); for (let i = 0; i < n; i++) if (i0 + i < e.length && i0 + i >= 0) e[i0 + i] += Math.sin(Math.PI * (i + 0.5) / n) ** 1.5 * g * 1.9 / n; };
function ring(e, modes, to, g = 1) { for (const [f, q, a] of modes) { const w = TAU * f / SR, r = Math.exp(-w / (2 * q)), b = r * Math.sin(w) * a * g, c = 2 * r * Math.cos(w), d = r * r; let x1 = 0, y1 = 0, y2 = 0; for (let i = 0; i < to.length; i++) { const y = b * x1 + c * y1 - d * y2; x1 = e[i] || 0; y2 = y1; y1 = y; to[i] += y; } } return to; }
// one blow on one thing: it moves the air by itself as well as through its partials
const hit = (a, u, at, m, c, g) => { const n = Math.min(a.length - Math.round(at * SR), Math.round(0.16 * SR)); if (n < 8) return a; const e = new Float32Array(n); tap(e, 0, c * u.r(0.85, 1.2), 1); const o = ring(e, other(u, m), new Float32Array(n)); for (let i = 1; i < n; i++) o[i] += (e[i] - e[i - 1]) * 0.5; return add(a, o, at, g); };

// ---- air
// a pressure wave as it is: up at once, down through zero, and a shallow pull after it. tp: seconds above zero
const wave = (a, at, tp, g) => { const i0 = at * SR, k = tp * SR; for (let i = Math.max(0, Math.ceil(i0 - 1)); i < Math.min(a.length, i0 + k * 9); i++) { const x = (i - i0) / k; a[i] += (x < 0 ? 0 : (1 - x) * Math.exp(-x)) * g; } return a; };
// lightning, or anything that heats a line of air at once: every piece of a crooked line sends its own small wave, and you hear them in the order they are far away
function line(a, u, at, from, to, { n = 260, bend = 0.12, tp = 1.6e-4, g = 1, fork = 0 } = {}) {
  const L = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]), s = L / n, p = [], w = [0, 0, 0]; for (let i = 0; i <= n; i++) { const t = i / n, h = Math.min(1, t * 9, (1 - t) * 9); for (let k = 0; k < 3; k++) w[k] = w[k] * 0.86 + u.gauss() * s * bend * 4; p.push([0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * t + w[k] * h)); }
  let near = 1e9; const q = []; for (let i = 0; i < n; i++) { const A = p[i], B = p[i + 1], m = [0, 1, 2].map((k) => (A[k] + B[k]) / 2), r = Math.hypot(...m), l = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) || 1e-6, c = Math.abs((m[0] * (B[0] - A[0]) + m[1] * (B[1] - A[1]) + m[2] * (B[2] - A[2])) / (r * l)); near = Math.min(near, r); q.push([r, c, l]); }
  for (const [r, c, l] of q) { if (fork && u() < fork) continue; const T = tp * (1 + r / 40) * u.r(0.7, 1.5); wave(a, at + (r - near) / C, T, g * (l / s) * (0.25 + 0.75 * Math.exp(-(l * c) / C / T)) * u.r(0.3, 1.4) / (1 + r / near)); } return a;
}
// a filter whose corner may move with every sample
const svf = () => { let a = 0, b = 0; const o = { lp: 0, bp: 0, hp: 0 }; return (x, f, q = 0.707) => { const g = Math.tan(Math.PI * Math.min(f, 21000) / SR), k = 1 / q, v = (a + g * (x - b)) / (1 + g * (g + k)), w = b + g * v; a = 2 * v - a; b = 2 * w - b; o.lp = w; o.bp = v * k; o.hp = x - k * v - w; return o; }; };
// air on its way through something. f, g: over time; tear: how badly it comes in pieces, at about rate a second
function rush(a, u, at, len, f, g, { q = 0.7, tear = 0.5, rate = 40, out = 'bp' } = {}) { const F = svf(), d = drift(u, rate), i0 = Math.round(at * SR), n = Math.min(a.length - i0, Math.round(len * SR)); for (let i = 0; i < 4000; i++) d(); for (let i = 0; i < n; i++) { const t = i / SR; a[i0 + i] += F(u.white(), f(t), q)[out] * g(t) * Math.exp(tear * 1.5 * d() - tear * 0.4); } return a; }
const fall = (tau, up = 0.002) => (t) => Math.min(1, t / up) * Math.exp(-Math.max(0, t - up) / tau);

// ---- a great many small things
// rate(t) a second, each from what(t) -> seconds above zero, sizes as in real crackle: mostly nothing, now and then a big one
const crackle = (a, u, at, len, rate, tp, g, wild = 1.5) => { let t = 0; while (t < len) { const r = Math.max(1, rate(t)); t += -Math.log(1 - u() * 0.9999) / r; if (t >= len) break; wave(a, at + t, lg(tp[0], tp[1], u()), g(t) * Math.min(6, (1 - u()) ** (-1 / wild) - 0.8) * (u() < 0.5 ? -1 : 1)); } return a; };
// times of something dropped that jumps: each jump lower and sooner than the last
const jumps = (u, t, gap, k = 0.55, n = 5) => { const o = []; for (let i = 0; i < n; i++) { o.push([t, k ** i]); t += gap; gap *= k * u.r(0.85, 1.12); if (gap < 0.012) break; } return o; };
// stick and slip: it holds until it cannot, and every slip is as big as the wait before it
function creak(a, u, at, len, rate, m, g, { c = 3e-4, loose = 0.35 } = {}) { const n = Math.min(Math.round(len * SR) + 2400, a.length - Math.round(at * SR)), spot = [0, 1, 2, 3].map(() => [new Float32Array(n), other(u, m, 0.1)]), o = new Float32Array(n); let t = 0; while (t < len) { const p = u.r(1 - loose, 1 + loose) * (u() < 0.08 ? 2.2 : 1) / rate(t); t += p; tap(spot[Math.floor(u() * 4)][0], t, c * u.r(0.7, 1.6), g(t) * Math.min(2, p * rate(t)) * u.r(0.5, 1.2)); } for (const [e, k] of spot) ring(e, k, o); return add(a, o, at); } // never twice from quite the same spot

// ---- the recordings there are, for what noise cannot do
const REC = {}, rec = (f) => (REC[f] ||= decode(join(ROOT, `public/sfx/${f}.mp3`)));
const cutout = (f, at, len, rate = 1) => resample(rec(f).subarray(Math.round(at * SR), Math.round((at + len * rate) * SR)), rate);

const MAKE = {
  // A contactor closes on a bank of capacitors, the bars jump, and forty metres of dust burn on the line. After it, hot metal shrinks and ticks.
  laser: [0.95, (a, u) => {
    const relay = body(u, 26, 650, 4200, 5, -0.3), bars = body(u, 8, 120, 420, 2.2), tin = body(u, 14, 1500, 5200, 6);
    hit(a, u, 0, relay, 2.2e-4, 1.5); hit(a, u, u.r(0.0035, 0.006), relay, 2.5e-4, 0.7); hit(a, u, u.r(0.01, 0.014), relay, 3e-4, 0.3); hit(a, u, 0.004, bars, 2.2e-3, 0.9);
    const w = drift(u, 26); for (let k = 0; k < 420; k++) { const t = 0.47 * u() ** 1.7, r = 0.7 + 44 * u() ** 1.8, big = Math.min(9, (1 - u()) ** -0.85 - 0.8); for (let i = 0; i < 60; i++) w(); wave(a, 0.006 + t + r / C, lg(1.4e-5, 4.6e-5, u()) * (1 + r / 60), 0.8 * big * (1 - t / 0.5) * Math.exp(0.9 * w()) * (u() < 0.5 ? -1 : 1) / (1 + r * 0.22)); }
    rush(a, u, 0.004, 0.5, (t) => mixv(5200, 3300, t / 0.5), (t) => 0.1 * Math.min(1, t / 0.01) * Math.exp(-t / 0.17), { q: 0.6, tear: 1.4, rate: 75 });
    let t = u.r(0.42, 0.5); for (let k = 0; k < 4 && t < 0.88; k++) { hit(a, u, t, tin, 9e-5, 0.2 * 0.75 ** k); t += u.r(0.05, 0.1) * (1 + k * 0.6); }
  }, { near: 0.25, tail: 0.1 }],
  // Paint and grease boil off in one go, and what is left keeps frying with a low flame on it.
  'laser!': [0.62, (a, u) => {
    wave(a, 0.001, 9e-4, 0.8); wave(a, u.r(0.007, 0.012), 6e-4, -0.4); hit(a, u, 0.001, body(u, 20, 240, 1500, 2.4, -0.3), 6e-4, 1);
    crackle(a, u, 0.004, 0.42, (t) => 1500 * Math.exp(-t / 0.13) + 60, [1.1e-4, 4.5e-4], (t) => 0.13 * Math.exp(-t / 0.2));
    rush(a, u, 0.01, 0.55, () => 210, (t) => 4.6 * Math.min(1, t / 0.09) ** 1.5 * Math.exp(-t / 0.14), { out: 'lp', tear: 0.8, rate: 14 });
  }, { near: 0.35, tail: 0.18 }],

  // A trip lever, a brass piston driven through a full cylinder, and a slug of something thick leaving a short pipe. Then the spring brings the piston home.
  acid: [0.5, (a, u) => {
    const lever = body(u, 16, 900, 3600, 4), pump = body(u, 24, 210, 1300, 3.4, -0.6), low = body(u, 6, 95, 230, 2), t = u.r(0.2, 0.25);
    hit(a, u, 0, lever, 4e-4, 0.18); hit(a, u, 0.011, pump, 1.6e-3, 1.6); hit(a, u, 0.012, low, 4e-3, 1.7); wave(a, 0.019, 1.5e-3, 0.7);
    rush(a, u, 0.017, 0.2, (s) => lg(720, 290, clamp(s / 0.12, 0, 1)), (s) => 1.9 * fall(0.045, 0.006)(s), { q: 0.9, tear: 1.5, rate: 85 });
    crackle(a, u, 0.03, 0.14, (s) => 260 * (1 - s / 0.15), [1.4e-4, 4e-4], (s) => 0.16 * (1 - s / 0.16));
    rush(a, u, t - 0.06, 0.062, (s) => lg(500, 1100, s / 0.06), (s) => 0.35 * s / 0.06, { tear: 0.8, rate: 90 }); hit(a, u, t, pump, 1.4e-3, 0.6); hit(a, u, t + 0.017, lever, 4e-4, 0.08);
  }, { near: 0.3, tail: 0.12 }],
  // A wet rag thrown at a tank: the slap, the fingers of it, and then the steel being eaten.
  'acid!': [0.72, (a, u) => {
    hit(a, u, 0, body(u, 12, 105, 460, 1.8, -0.4), 2.6e-3, 1.8); rush(a, u, 0, 0.12, (t) => lg(6200, 420, clamp(t / 0.05, 0, 1)), (t) => 1.35 * fall(0.017, 0.0006)(t), { out: 'lp', tear: 0.5, rate: 160 });
    for (let k = 0; k < 16; k++) { const t = 0.012 + 0.12 * u() ** 1.4; rush(a, u, t, 0.012, () => lg(700, 2600, u()), fall(0.0025, 0.0004), { tear: 0, q: 0.8 }); }
    crackle(a, u, 0.03, 0.66, (t) => 5200 * Math.min(1, t / 0.05) * Math.exp(-t / 0.2) + 90, [1.5e-5, 4.2e-5], (t) => 0.29 * Math.min(1, t / 0.04) * Math.exp(-t / 0.2)); rush(a, u, 0.03, 0.6, () => 6200, (t) => 0.19 * Math.min(1, t / 0.04) * Math.exp(-t / 0.13), { q: 0.7, tear: 1.1, rate: 45 });
  }, { near: 0.35, tail: 0.12 }],

  // A magnet valve, a cork of gas out of a steel tube, the bottle emptying itself; and then the tube, forty degrees colder than it was, cracks like a log in frost.
  ice: [0.72, (a, u) => {
    hit(a, u, 0, body(u, 18, 700, 3400, 4), 2.2e-4, 0.55); wave(a, 0.003, 8e-4, 0.9);
    rush(a, u, 0.003, 0.4, (t) => lg(4300, 1250, clamp(t / 0.2, 0, 1)), (t) => 2.6 * fall(0.062, 0.004)(t), { q: 0.55, tear: 0.5, rate: 55 }); rush(a, u, 0.004, 0.25, (t) => lg(620, 300, clamp(t / 0.1, 0, 1)), (t) => 0.9 * fall(0.035, 0.004)(t), { tear: 0.5 });
    const log = body(u, 18, 170, 1250, 3.2, -0.5); let t = u.r(0.12, 0.17); for (let k = 0; k < 6 && t < 0.6; k++) { const g = Math.min(1, 0.3 + (1 - u()) ** -0.5 * 0.28); for (let j = 0, s = 0; j < 3; j++) { hit(a, u, t + s, log, 1.6e-4, 0.95 * g * 0.55 ** j); wave(a, t + s, 6e-5, 0.5 * g * 0.6 ** j); s += u.r(0.0015, 0.007); } t += u.r(0.03, 0.12); }
  }, { near: 0.3, tail: 0.14 }],
  // A lump of ice the size of a fist against a machine: the weight, then it comes apart, big pieces first, and the crumbs drop and jump.
  'ice!': [0.66, (a, u) => {
    hit(a, u, 0, body(u, 10, 90, 400, 2, -0.3), 1.9e-3, 2); const b = secs(0.66);
    for (let k = 0; k < 26; k++) { const v = u(), t = 0.07 * v ** 1.8, lo = lg(300, 1100, u()); hit(b, u, t, body(u, 9, lo, lo * 3.2, 2.6), 1.2e-4 * (900 / lo + 0.4), 0.75 * (1 - 0.7 * v) * u.r(0.4, 1)); wave(b, t, lg(5e-5, 1.6e-4, u()), 0.4 * (1 - 0.7 * v)); }
    for (let k = 0; k < 7; k++) { const lo = lg(500, 1300, u()), m = body(u, 7, lo, lo * 2.6, 2.4); for (const [t, g] of jumps(u, u.r(0.09, 0.3), u.r(0.05, 0.12), 0.5, 4)) hit(b, u, t, m, 2e-4, 0.3 * g * u.r(0.4, 1)); }
    add(a, run(b, biquad('lowpass', 5400, 0.6)), 0, 1.25);
  }, { near: 0.35, tail: 0.14 }],

  // The coil breaks down: a few feelers, then the whole crooked line at once. The mains keeps it alight, a hundred times a second, as well as the wind lets it.
  shock: [0.78, (a, u) => {
    for (let k = 0; k < 4; k++) wave(a, u.r(0, 0.006), 3e-5, u.r(0.3, 0.8)); const end = [u.r(-3, 5), 0.6, u.r(26, 38)]; for (let k = 0; k < 3; k++) line(a, u, 0.0065 + k * 0.0006, [0.5, -0.4, 0.8], k ? [end[0] + u.r(-3, 3), 1, end[2] * u.r(0.35, 0.6)] : end, { n: 340, bend: 0.16, tp: k ? 1.8e-4 : 4e-4, g: k ? 1.8 : 5.5 });
    const iron = body(u, 18, 190, 1100, 3.4, -0.3), wind = drift(u, 9), e = secs(0.6); for (let i = 0; i < 9000; i++) wind(); let t = 0.02, was = 0; while (t < 0.45) { t += 0.01 * u.r(0.8, 1.22); for (let i = 0; i < 480; i++) was = wind(); const g = clamp(0.7 + 1.2 * was, 0, 1.5) * (1 - t / 0.5) ** 1.4; if (g < 0.06) continue; line(a, u, t, [0.5, -0.4, 0.8], [0.5 + u.r(-0.2, 0.2), -0.2, u.r(1.1, 1.6)], { n: 16, bend: 0.4, tp: 1.2e-4, g: 1.9 * g * u.r(0.5, 1.2) }); tap(e, t, 9e-4, g * 1.6); }
    add(a, ring(e, iron, secs(0.6)), 0, 0.7); rush(a, u, 0.012, 0.74, () => 120, (s) => 4.5 * fall(0.13, 0.02)(s), { out: 'lp', tear: 1, rate: 14 });
  }, { near: 0.5, tail: 0.3, deep: 110 }],
  // It goes into a bike: a flat snap and every plate on it jumps. Then once more, and once more, each further off. Drops of metal fall off it.
  'shock!': [0.56, (a, u) => {
    let t = 0; for (let k = 0; k < 3; k++) { const g = [1, 0.62, 0.42][k], b = secs(0.3); line(b, u, 0, [0.4, 0, 2 + k], [u.r(-2, 2), 0.7, 6 + k * 3], { n: 90, bend: 0.3, tp: 5e-5 * (1 + k * 0.7), g: 2.8 }); hit(b, u, 0.0004, body(u, 34, 620, 4200, 4, 0.1), 1.1e-4, 1.9); add(a, k ? run(b, onepole(7000 - k * 1800)) : b, t, g); t += u.r(0.045, 0.075); }
    crackle(a, u, 0.02, 0.45, (s) => 260 * Math.exp(-s / 0.12) + 18, [2.2e-5, 7e-5], (s) => 0.16 * Math.exp(-s / 0.2), 1.1);
  }, { near: 0.4, tail: 0.14 }],

  // Three coils kick, one after the other, and push a ball of burning gas out of the way of all the air in front of it. It roars like a blowlamp and leaves.
  plasma: [1.5, (a, u) => {
    const coil = body(u, 14, 110, 640, 2.6, -0.4); for (let k = 0; k < 3; k++) hit(a, u, k * u.r(0.009, 0.013), coil, 1.7e-3, 1 + k * 0.3); wave(a, 0.022, 3.1e-3, 1.5); rush(a, u, 0.015, 0.5, () => 95, (t) => 9 * fall(0.1, 0.012)(t), { out: 'lp', tear: 0.35, rate: 20 });
    const far = (t) => 1 / (1 + 7 * t * t + 1.5 * t), roar = secs(1.5); rush(roar, u, 0.02, 1.45, (t) => lg(620, 190, clamp(t / 1.1, 0, 1)), (t) => 1.9 * Math.min(1, t / 0.05) * far(t), { out: 'lp', q: 0.8, tear: 1, rate: 30 }); rush(roar, u, 0.02, 1.2, (t) => lg(1300, 500, clamp(t, 0, 1)), (t) => 0.3 * Math.min(1, t / 0.04) * far(t) ** 1.6, { tear: 1.6, rate: 60 });
    add(a, run(roar, biquad('lowpass', 620, 0.6)), 0, 1.25);
  }, { near: 0.4, tail: 0.3, len: 1.1, deep: 90 }],
  // It opens where it lands: the front of the wave, everything loose blown flat, the air coming back in, and pieces on the road.
  'plasma!': [1.35, (a, u) => {
    wave(a, 0.001, 2e-4, 2.6); wave(a, 0.001, 2.6e-3, 2.4); hit(a, u, 0.002, body(u, 40, 200, 3000, 3, -0.2), 2.4e-4, 4.4); hit(a, u, 0.004, body(u, 8, 45, 130, 1.6), 7e-3, 4); rush(a, u, 0.001, 0.2, (t) => lg(4200, 420, clamp(t / 0.09, 0, 1)), (t) => 3.2 * fall(0.034, 0.001)(t), { out: 'lp', tear: 0.7, rate: 90 });
    add(a, fade(run(cutout('explosion', 0.02 + u.r(0, 0.03), 1.15, u.r(1, 1.18)), biquad('lowpass', 1500, 0.6)).map((v, i) => v * Math.exp(-i / SR / 0.2)), 0.004, 0.5), 0.004, 0.5); wave(a, u.r(0.075, 0.1), 5e-3, -0.7); rush(a, u, 0.05, 0.6, () => 80, (t) => 5 * bump(t, 0, 0.6) * Math.exp(-t / 0.1), { out: 'lp', tear: 0.5, rate: 14 });
    for (let k = 0; k < 9; k++) { const lo = lg(260, 1000, u()), m = body(u, 8, lo, lo * 3, 3); for (const [t, g] of jumps(u, u.r(0.18, 0.7), u.r(0.07, 0.17), 0.5, 4)) hit(a, u, t, m, 3e-4, 0.28 * g * u.r(0.4, 1)); }
  }, { near: 0.5, tail: 0.4, len: 1.2, deep: 130 }],

  // Clockwork: a spring let go, five tin lids, and behind each a bee whose wings are two strips of tin. They beat a hundred and some times a second, each at its own pace, and go away.
  bees: [0.86, (a, u) => {
    hit(a, u, 0, body(u, 14, 520, 2400, 4.5), 3e-4, 0.8); const lid = body(u, 16, 1100, 4200, 4.2);
    for (let i = 0; i < 5; i++) { const t = 0.004 + i * 0.055, m = body(u, 12, 1450, 4500, 2.4, 0.1), b = secs(0.86 - t), v = u.r(17, 27), pace = u.r(84, 128); hit(a, u, t, lid, 1.4e-4, 0.8); hit(a, u, t + u.r(0.011, 0.017), lid, 1.8e-4, 0.3); const w = drift(u, 13); for (let k = 0; k < 5000; k++) w(); creak(b, u, 0.004, b.length / SR - 0.02, (s) => pace * (1.12 - 0.2 * Math.min(1, s * 2)) * (1 + 0.1 * w()), m, (s) => 2.2 * Math.min(1, s / 0.012) * Math.exp(-s / 0.17) / (1 + (v * s) / 5), { c: 1.1e-4, loose: 0.1 }); const F = svf(); add(a, run(b, biquad('highpass', 950, 0.6)).map((x, k) => F(x, 9000 / (1 + (v * k) / SR / 9), 0.6).lp), t); }
      }, { near: 0.25, tail: 0.1 }],
  // A steel point into a jacket or a plate, and the wings stumble over it.
  'bees!': [0.2, (a, u) => { hit(a, u, 0, body(u, 14, 1300, 5600, 3.6), 1.1e-4, 1.7); hit(a, u, 0.0008, body(u, 8, 230, 820, 2.4), 7e-4, 0.55); creak(a, u, u.r(0.012, 0.03), u.r(0.05, 0.11), () => u.r(120, 170), body(u, 10, 1100, 4800, 2.4), (t) => 0.42 * Math.exp(-t / 0.05), { c: 1.4e-4, loose: 0.3 }); }, { near: 0.3, tail: 0.06, len: 0.25 }],

  // A mirror as big as a door swings round and stops dead against its catch; twelve panes shiver in their rubber. The light itself makes no sound, only the dust in it does.
  mirror: [0.62, (a, u) => {
    const arm = body(u, 24, 230, 1250, 3.6, -0.3), pane = body(u, 12, 480, 1700, 2.2), pawl = body(u, 12, 1000, 3000, 4); hit(a, u, 0, arm, 1.1e-3, 2.1); hit(a, u, u.r(0.016, 0.022), arm, 1.3e-3, 0.7); for (let k = 0; k < 12; k++) hit(a, u, 0.004 + 0.06 * u() ** 1.3, pane, 5e-4, 0.34 * u.r(0.3, 1)); hit(a, u, u.r(0.03, 0.04), pawl, 2e-4, 0.34); hit(a, u, u.r(0.055, 0.075), pawl, 2.4e-4, 0.22);
    crackle(a, u, 0.05, 0.5, (t) => 2600 * bump(t, -0.02, 0.5), [2.6e-5, 8e-5], (t) => 0.13 * bump(t, -0.02, 0.5)); rush(a, u, 0.05, 0.5, () => 3600, (t) => 0.06 * bump(t, 0, 0.5), { tear: 1, rate: 30 });
  }, { near: 0.25, tail: 0.1 }],
  // Lacquer lifts off a panel in blisters. Nothing strikes anything.
  'mirror!': [0.46, (a, u) => {
    for (let k = 0; k < 15; k++) { const t = 0.3 * u() ** 1.25, m = body(u, 8, 480, 2100, 1.8, -0.2); hit(a, u, t, m, lg(2.5e-4, 7e-4, u()), 0.6 * Math.min(1, 0.12 + t / 0.09) * (1 - t / 0.42) * u.r(0.35, 1)); }
    crackle(a, u, 0, 0.4, (t) => 1700 * Math.min(1, t / 0.09) * Math.exp(-t / 0.17), [4e-5, 1.5e-4], (t) => 0.2 * (1 - t / 0.42)); rush(a, u, 0, 0.4, () => 1500, (t) => 0.26 * Math.min(1, t / 0.09) * Math.exp(-t / 0.11), { tear: 1.2, rate: 50 });
  }, { near: 0.35, tail: 0.14 }],

  // The brake of a wooden spindle, and sixty turns of something alive running out through a ring: rope over an edge, faster, until it has hold of somebody at a fifth of a second.
  thread: [0.54, (a, u) => {
    const wood = body(u, 14, 230, 1100, 2.8, -0.3), b = secs(0.54); hit(a, u, 0, wood, 1.1e-3, 1.5);
    rush(b, u, 0.004, 0.27, (t) => (t < 0.17 ? lg(420, 1450, t / 0.17) : lg(1450, 600, (t - 0.17) / 0.1)), (t) => 1.9 * Math.sin(Math.PI * clamp(t / 0.27, 0, 1) ** 1.5) ** 1.2, { q: 1.1, tear: 1.3, rate: 95 }); rush(b, u, 0.02, 0.24, (t) => lg(300, 700, t / 0.24), (t) => 0.9 * bump(t, 0, 0.24), { tear: 0.7, rate: 26 }); add(a, run(b, biquad('lowpass', 2600, 0.6)));
    let t = 0.03; while (t < 0.5) { hit(a, u, t, wood, 6e-4, (t < 0.2 ? 0.5 : 0.5 * (1 - (t - 0.2) / 0.34)) * u.r(0.5, 1)); t += t < 0.2 ? lg(0.03, 0.013, t / 0.2) * u.r(0.8, 1.2) : 0.018 + (t - 0.2) * 0.32 * u.r(0.8, 1.2); }
  }, { near: 0.25, tail: 0.1 }],
  // A wet rope goes round a jacket, three laps, takes the whole weight, and every fibre in it slips against the next.
  'thread!': [0.95, (a, u) => {
    const coat = body(u, 12, 85, 520, 1.7, -0.5), fib = body(u, 22, 210, 1350, 4.6, -0.35); for (const [t, g] of [[0, 1], [u.r(0.055, 0.075), 0.55], [u.r(0.11, 0.135), 0.32]]) { hit(a, u, t, coat, 4e-3, 2.6 * g); rush(a, u, t, 0.08, (s) => lg(2600, 380, clamp(s / 0.03, 0, 1)), (s) => 0.8 * g * fall(0.014, 0.0012)(s), { out: 'lp', tear: 0.5, rate: 120 }); }
    hit(a, u, 0.1, body(u, 6, 55, 150, 2.2), 9e-3, 1.5); const p = u.r(24, 34), w = drift(u, 5); for (let k = 0; k < 9000; k++) w(); creak(a, u, 0.13, 0.7, (t) => p * (1 + 1.1 * bump(t, 0, 0.5)) * (1 + 0.25 * w()), fib, (t) => 1.25 * Math.sin(Math.PI * clamp(t / 0.7, 0, 1) ** 0.6), { c: 6e-4, loose: 0.4 }); crackle(a, u, 0.15, 0.5, () => 26, [1.5e-4, 5e-4], () => 0.16);
  }, { near: 0.3, tail: 0.14 }],

  // A ticket machine: a relay, the magnet drives the stamp down on the paper, the stamp lifts, six teeth of the feed, and the ticket is torn off.
  valet: [0.44, (a, u) => {
    const relay = body(u, 12, 1300, 4000, 4), box = body(u, 20, 150, 820, 2.8, -0.4), feed = body(u, 12, 850, 2500, 3.4), s = u.r(0.024, 0.032); hit(a, u, 0, relay, 1.6e-4, 0.28); hit(a, u, s, box, 1.7e-3, 3.4); hit(a, u, s + 0.0007, relay, 2.5e-4, 0.3); hit(a, u, s + u.r(0.045, 0.055), box, 1.1e-3, 0.8);
    for (let k = 0; k < 6; k++) hit(a, u, 0.118 + k * 0.0205 * u.r(0.95, 1.05), feed, 2.4e-4, 0.5 * u.r(0.7, 1.1)); const t = u.r(0.27, 0.3); crackle(a, u, t, 0.055, () => 1500, [2.5e-5, 8e-5], (x) => 0.17 * (0.4 + x / 0.055)); hit(a, u, t + 0.062, feed, 3e-4, 0.12);
  }, { near: 0.2, tail: 0.06, len: 0.3 }],
  // At the other end a gate buzzer goes twice: a flap of tin torn off a magnet a hundred times a second, never cleanly. Their brakes close by themselves, and the relay of the lamps counts.
  'valet!': [1.74, (a, u) => {
    const can = body(u, 26, 330, 2700, 2.8, -0.15), rel = body(u, 14, 900, 3000, 3.4), case_ = body(u, 8, 260, 800, 2.4); for (const [t, l] of [[0.02, 0.15], [0.25, u.r(0.27, 0.32)]]) creak(a, u, t, l, () => 104, can, (s) => 0.92 * Math.min(1, s / 0.008, (l - s) / 0.01), { c: 4.5e-4, loose: 0.11 });
    for (let i = 0; i < 4; i++) for (const [d, c, g] of [[0, 1.8e-4, 0.6], [0.24, 3e-4, 0.42]]) { const t = 0.002 + i * 0.42 + d; hit(a, u, t, rel, c, g * u.r(0.85, 1.1)); hit(a, u, t + u.r(0.003, 0.005), rel, c, g * 0.35); hit(a, u, t, case_, c * 4, g * 0.8); }
    rush(a, u, 0.2, 1.5, (t) => lg(1300, 700, t / 1.5), (t) => 0.11 * Math.min(1, t / 0.08) * (1 - t / 1.5) * (0.65 + 0.35 * Math.sin(TAU * (12 * t - 2.4 * t * t))), { tear: 0.8, rate: 60 });
  }, { near: 0.3, tail: 0.1, len: 0.5 }],

  // A key turns, the dish locks, and an old radio opens its ear: hiss through a small speaker, a breath of silence while it is being answered, a click. Then whatever is coming starts to spoil the line.
  above: [1.04, (a, u) => {
    hit(a, u, 0, body(u, 12, 900, 3200, 4), 2e-4, 0.5); hit(a, u, u.r(0.022, 0.03), body(u, 16, 170, 760, 2.8, -0.3), 1.2e-3, 1.3); const b = secs(1.04), on = 0.05, off = u.r(0.45, 0.5), w = drift(u, 5); for (let k = 0; k < 9000; k++) w();
    for (let i = Math.round(on * SR); i < b.length; i++) { const t = i / SR; let g = 0; if (t < off) g = t < on + 0.11 ? 1 : t > off - 0.055 ? 1.1 : 0.13 + 0.05 * w(); else if (t > 0.56) g = 0.4 * ((t - 0.56) / 0.48) ** 2; b[i] = u.white() * g * 0.8; }
    crackle(b, u, 0.07, 0.38, () => 90, [5e-5, 2e-4], () => 1.1); crackle(b, u, 0.52, 0.5, (t) => 14 + 420 * (t / 0.5) ** 2, [6e-5, 3e-4], (t) => 0.7 + 1.6 * t); const f = [biquad('highpass', 720, 0.8), biquad('highpass', 720, 0.6), biquad('lowpass', 3000, 0.8), biquad('lowpass', 3200, 0.7), (x) => Math.tanh(x * 1.7) * 0.55]; add(a, run(b, ...f), 0, 1); hit(a, u, off, body(u, 12, 800, 2800, 3.6), 2.2e-4, 0.45);
  }, { near: 0.2, tail: 0.05, len: 0.3 }],
  // A hundred and fifty metres of air straight up become hot at once: the foot of it cracks first and the top comes last. The road takes the blow, lifts, and lies down again in pieces.
  'above!': [2, (a, u) => {
    const x = u.r(16, 24); line(a, u, 0.001, [x, -1, 4], [x + u.r(-4, 4), 150, 4], { n: 1500, bend: 0.07, tp: 2.2e-4, g: 8 }); wave(a, 0.001, 1.3e-3, 2.2); wave(a, 0.004, 5e-3, 2.1); hit(a, u, 0.005, body(u, 9, 36, 110, 1.6), 1e-2, 26); hit(a, u, 0.003, body(u, 34, 150, 1300, 2.6, -0.5), 9e-4, 3);
    add(a, fade(run(cutout('explosion', 0.03, 1.8, u.r(0.88, 1.02)), biquad('lowpass', 850, 0.6)), 0.01, 1.1).map((v, i) => v * Math.exp(-i / SR / 0.45)), 0.006, 0.8); rush(a, u, 0.02, 1.2, () => 60, (t) => 13 * fall(0.15, 0.02)(t), { out: 'lp', tear: 0.6, rate: 9 });
    for (let k = 0; k < 26; k++) { const lo = lg(190, 900, u()), m = body(u, 7, lo, lo * 3, 2.4); for (const [t, g] of jumps(u, 0.3 + 0.9 * u(), u.r(0.05, 0.14), 0.5, 3)) hit(a, u, t, m, 5e-4, 0.34 * g * u.r(0.25, 1)); }
  }, { near: 0.6, tail: 0.7, len: 1.7, deep: 130 }],

  // Two gears wind an arm back, sinews stretch, and at 0.19 it lets go: the arm whistles over, the hand opens at 0.28, and at 0.41 the elbow runs into its stop.
  spare: [0.74, (a, u) => {
    const gear = body(u, 18, 340, 1500, 3.2, -0.3), sinew = body(u, 12, 190, 720, 3.4), bone = body(u, 22, 130, 950, 3.2, -0.5); let t = 0.004; while (t < 0.18) { hit(a, u, t, gear, 5e-4, mixv(0.35, 0.75, t / 0.18) * u.r(0.75, 1.1)); t += lg(0.021, 0.0105, t / 0.18) * u.r(0.93, 1.07); }
    creak(a, u, 0.01, 0.18, (s) => mixv(45, 95, s / 0.18), sinew, (s) => 0.55 * s / 0.18 + 0.1, { c: 7e-4 }); rush(a, u, 0.19, 0.17, (s) => lg(330, 1500, clamp(s / 0.09, 0, 1)), (s) => 2.4 * Math.max(0, s < 0.09 ? (s / 0.09) ** 2.4 : Math.exp(-(s - 0.09) / 0.022)), { q: 0.8, tear: 0.4, rate: 40 });
    hit(a, u, 0.28, body(u, 14, 480, 2300, 2.6), 3.2e-4, 1); hit(a, u, 0.281, body(u, 6, 110, 300, 1.8), 3e-3, 1.1); for (const [s, g] of [[0.41, 1], [u.r(0.448, 0.46), 0.36], [u.r(0.485, 0.5), 0.15]]) hit(a, u, s, bone, 1.6e-3, 2.5 * g);
  }, { near: 0.3, tail: 0.14 }],
  // A stone the size of a fist at a hundred and some kilometres an hour: one hard knock, a panel that gives way, and the stone jumping off down the road.
  'spare!': [0.76, (a, u) => {
    hit(a, u, 0, body(u, 40, 230, 3000, 4, -0.25), 4.5e-4, 3.2); hit(a, u, 0.0005, body(u, 8, 65, 220, 1.9), 3.6e-3, 5); wave(a, 0.0005, 3e-4, 0.5); for (let k = 0; k < 8; k++) { const lo = lg(420, 1200, u()); hit(a, u, 0.004 + 0.045 * u() ** 1.4, body(u, 9, lo, lo * 3, 2.6), 2e-4, 0.8 * u.r(0.4, 1)); }
    const stone = body(u, 10, 620, 1900, 2.4); for (const [t, g] of jumps(u, u.r(0.22, 0.28), u.r(0.15, 0.19), 0.6, 5)) { hit(a, u, t, stone, 3.5e-4, 0.55 * g); rush(a, u, t, 0.03, () => 900, (s) => 0.3 * g * fall(0.006, 0.0008)(s), { tear: 0.4 }); }
  }, { near: 0.4, tail: 0.18 }],
  // Rubber fingers round a tube that did not want to stop: the slap, four fingers shutting, and the motor choking in the fist.
  'spare~': [0.52, (a, u) => {
    hit(a, u, 0, body(u, 14, 110, 620, 1.9, -0.4), 2.8e-3, 5); rush(a, u, 0, 0.06, (t) => lg(3400, 600, clamp(t / 0.02, 0, 1)), (t) => 1.1 * fall(0.0085, 0.0008)(t), { out: 'lp', tear: 0.2 }); const f = body(u, 12, 520, 2300, 3); let t = u.r(0.012, 0.018); for (let k = 0; k < 4; k++) { hit(a, u, t, f, 4e-4, 0.75 * u.r(0.7, 1)); t += u.r(0.011, 0.019); }
    const w = drift(u, 34); rush(a, u, 0.02, 0.4, (s) => lg(1100, 270, clamp(s / 0.25, 0, 1)), (s) => 1.7 * Math.exp(-s / 0.12) * clamp(0.5 + 1.5 * w(), 0, 1.6), { q: 0.8, tear: 0.5, rate: 90 }); creak(a, u, 0.12, 0.2, () => 42, body(u, 12, 180, 700, 3), () => 0.35, { c: 8e-4 });
  }, { near: 0.35, tail: 0.14 }],

  // The latch of a pressure jar, the lid against its stop, and a tenth of a second later what was inside: one wet lump, pulling a string of slime out after it that does not want to let go of the glass.
  cells: [0.68, (a, u) => {
    hit(a, u, 0, body(u, 12, 800, 2800, 3.4), 2e-4, 0.42); wave(a, 0.008, 1.8e-3, 0.7); hit(a, u, 0.009, body(u, 5, 150, 330, 2.6), 2e-3, 1.7); hit(a, u, u.r(0.04, 0.052), body(u, 14, 260, 1100, 2.6), 8e-4, 0.75);
    rush(a, u, 0.1, 0.24, (t) => lg(4200, 1900, clamp(t / 0.15, 0, 1)), (t) => 1.15 * fall(0.06, 0.006)(t), { q: 0.6, tear: 0.6 }); rush(a, u, 0.1, 0.14, (t) => lg(260, 1250, clamp(t / 0.1, 0, 1)), (t) => 1.7 * bump(t, -0.01, 0.13), { q: 1.3, tear: 1.3, rate: 70 }); const wet = body(u, 14, 240, 1500, 2, -0.2);
    creak(a, u, 0.13, 0.42, (t) => lg(105, 34, t / 0.42), wet, (t) => 0.95 * (1 - t / 0.46), { c: 5e-4, loose: 0.6 }); for (let k = 0; k < 12; k++) { const t = 0.14 + 0.4 * u(); rush(a, u, t, 0.016, () => lg(500, 1700, u()), (s) => 0.6 * (1.2 - t) * fall(0.0035, 0.0008)(s), { q: 1.1, tear: 0 }); }
  }, { near: 0.25, tail: 0.1 }],
  // A plate levered off somebody: two rivets go, the sheet bends and shrieks low while it does, a third goes, and it is free.
  'cells!': [0.44, (a, u) => {
    const riv = body(u, 14, 850, 3600, 3.4), sheet = body(u, 30, 280, 2500, 3.4, -0.25), t3 = u.r(0.2, 0.25); hit(a, u, 0, riv, 1.4e-4, 1.4); hit(a, u, 0.0004, sheet, 3e-4, 1.2); hit(a, u, u.r(0.035, 0.08), riv, 1.5e-4, 0.8); const p = u.r(42, 62);
    creak(a, u, 0.012, t3, (t) => p * (1 + 0.6 * t / t3), sheet, (t) => 1.1 * (0.55 + 0.45 * t / t3), { c: 2.8e-4, loose: 0.45 }); hit(a, u, t3, riv, 1.3e-4, 1); hit(a, u, t3 + 0.004, sheet, 7e-4, 1.6); hit(a, u, 0.002, body(u, 7, 110, 380, 1.8), 2.4e-3, 1);
  }, { near: 0.35, tail: 0.12 }],
  // Set down on your own tank, pushed until it sits, and small dry feet going home.
  'cells~': [0.36, (a, u) => {
    const pl = body(u, 20, 190, 1300, 3, -0.4), foot = body(u, 8, 800, 2600, 2.4); hit(a, u, 0, pl, 1.3e-3, 2.2); hit(a, u, u.r(0.019, 0.028), pl, 1.1e-3, 0.9); hit(a, u, u.r(0.07, 0.09), pl, 2e-3, 0.7); let t = 0.06; while (t < 0.31) { hit(a, u, t, foot, 2.5e-4, 0.16 * u.r(0.4, 1) * (1.2 - t * 3)); t += u.r(0.007, 0.022); }
  }, { near: 0.25, tail: 0.08, len: 0.3 }],

  // Leather bellows behind a dusty grille: three gasps in, the bellows slap shut at a fifth of a second, everything comes out at once, and the grille goes on rattling.
  cold: [0.78, (a, u) => {
    const nose = (x) => run(x, biquad('peak', 640, 1.3, 7), biquad('peak', 1750, 1.6, 6), biquad('highpass', 240, 0.7)), b = secs(0.78), hide = body(u, 10, 100, 430, 1.7, -0.4), grille = body(u, 14, 700, 2600, 3); for (let i = 0; i < 3; i++) rush(b, u, i * 0.062, 0.058, (t) => lg(520 + i * 200, 900 + i * 380, t / 0.058), (t) => (0.35 + 0.22 * i) * bump(t, 0, 0.058), { q: 0.9, tear: 0.9, rate: 80 }); creak(b, u, 0.02, 0.17, () => 60, grille, (t) => 0.1 + t, { c: 3e-4 });
    rush(b, u, 0.2, 0.42, (t) => lg(3300, 820, clamp(t / 0.13, 0, 1)), (t) => 3.2 * fall(0.045, 0.004)(t) + 0.22 * Math.exp(-t / 0.13), { q: 0.5, tear: 0.6, rate: 75 }); add(a, nose(b)); hit(a, u, 0.198, hide, 3.6e-3, 2.3); crackle(a, u, 0.205, 0.16, (t) => 900 * Math.exp(-t / 0.05), [2.4e-5, 7e-5], (t) => 0.25 * (1 - t / 0.17)); for (const [t, g] of jumps(u, u.r(0.25, 0.28), 0.045, 0.75, 6)) hit(a, u, t, grille, 3e-4, 0.5 * g);
  }, { near: 0.25, tail: 0.12 }],
  // Somebody coughs inside a helmet: the throat lets go, the chest pushes behind it, and all you get is what comes through the shell.
  'cold!': [0.86, (a, u) => {
    const n = u() < 0.6 ? 2 : 3, b = secs(0.86); let t = 0.004; const k = u.r(0.92, 1.1); for (let i = 0; i < n; i++) { const g = [1, 0.8, 0.55][i] * u.r(0.9, 1.1), l = u.r(0.12, 0.17); rush(b, u, t, 0.09, () => 1700, (s) => 2.2 * g * fall(0.02, 0.0025)(s), { q: 0.4, tear: 0.5, rate: 110 }); rush(b, u, t + 0.02, l, () => 1100, (s) => 0.8 * g * bump(s, -0.02, l) ** 1.2, { q: 0.4, tear: 0.8, rate: 60 }); creak(b, u, t + 0.006, l, (s) => 128 * k * (1 - 1.2 * s), [[420, 1, 0.8], [800, 1, 0.5], [1500, 1, 0.3]], (s) => 0.8 * g * (1 - s / l), { c: 1.6e-3, loose: 0.45 }); hit(a, u, t, body(u, 8, 95, 330, 1.7), 5e-3, 2.1 * g); t += l + u.r(0.09, 0.14); }
    add(a, run(b, biquad('peak', 620 * k, 1.3, 7), biquad('peak', 1420 * k, 1.6, 6), biquad('lowpass', 2300, 0.8), biquad('peak', 290, 1.2, 5), biquad('highpass', 170, 0.7)), 0, 0.9);
  }, { near: 0.35, tail: 0.12 }],
};
const FILES = { laser: 4, acid: 4, ice: 4, shock: 4, plasma: 3, bees: 4, mirror: 4, thread: 4, valet: 4, above: 3, spare: 3, cells: 4, cold: 4 }, TAKES = { 'bees!': 6, 'valet!': 3, 'above!': 3 }; // how many of the shot, and where the rest differ
// how loud each one is on the player's own bike: the loudest 0.4 s, dBFS, as measured before any of this was made
export const LOUD = { laser: -27.8, 'laser!': -28.9, acid: -26.9, 'acid!': -28.3, ice: -26.8, 'ice!': -28.1, shock: -24.5, 'shock!': -31.2, plasma: -20, 'plasma!': -22.1, bees: -28.9, 'bees!': -37.8, mirror: -28.2, 'mirror!': -29.6, thread: -27, 'thread!': -25.1, valet: -31.5, 'valet!': -26.7, above: -32.4, 'above!': -16.5, spare: -24, 'spare!': -23.6, 'spare~': -23.9, cells: -28.7, 'cells!': -27.6, 'cells~': -29.3, cold: -26.2, 'cold!': -27.3 };
const GAME = 0.895; // LOUD in autoAudio.js, the bus and the master volume together, both ears summed as the measuring does it

const loud = (a) => { let b = 0; const W = Math.round(0.4 * SR); for (let i = 0; i < a.length; i += SR / 100) { let s = 0; for (let k = Math.round(i); k < Math.min(a.length, i + W); k++) s += a[k] * a[k]; b = Math.max(b, s / W); } return Math.sqrt(b); };
export function bake(key, n) {
  const [len, fill, place = {}] = MAKE[key], u = rng([...key].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) * 97 + n * 7919), dry = secs(len); for (let i = 0; i < 50; i++) u(); fill(dry, u);
  const L = place.len || 0.6, h = outdoors(u, { near: 0.35, tail: 0.12, ...place, len: L }), low = biquad('highpass', place.deep || 190, 0.6), wet = convolve(run(dry, dcblock(30)), h.map((v, i) => (i < 200 ? v : low(v)))), keep = Math.min(wet.length, Math.round((len + L * 0.35) * SR)); let a = fade(wet.slice(0, keep), 0.0004, Math.min(0.25, L * 0.4)); // hedges and cars send back no bass
  // a blow twenty times louder than what follows is only a click on a small speaker: the top is pressed in, the way air and ears do it
  const want = 10 ** (LOUD[key] / 20) / GAME; for (let k = 0; k < 3; k++) { const g = want / loud(resample(a, 1.02)) /* a browser that bends the pitch loses some of the top */, top = Math.min(0.9, want * 9); a = a.map((v) => top * Math.tanh(v * g / top)); }
  let end = a.length; const quiet = want * 0.004; while (end > SR * 0.1 && Math.abs(a[end - 1]) < quiet) end--; return fade(a.slice(0, end), 0.0004, Math.min(0.06, end / SR / 4));
}

// Takes are chosen, not just made: chance now and then lines up the noise into something with a pitch, or makes two that are the same or too different.
// ear: 24 bands over the first 40, 140 and 450 ms, dB under the loudest; and whether anything between 400 and 7000 Hz stands still for longer than 45 ms
function ear(a, lim = 6.3) {
  const N = 2048, H = 480, F = [], P = [], db = (x) => 10 * Math.log10(x + 1e-12); for (let i = 0; i + N <= a.length + H; i += H) { const r = new Float64Array(N), m = new Float64Array(N); for (let k = 0; k < N; k++) r[k] = (a[i + k] || 0) * (0.5 - 0.5 * Math.cos(TAU * k / N)); fft(r, m); const p = r.map((v, k) => v * v + m[k] * m[k]), b = []; for (let q = 0; q < 24; q++) { const i0 = Math.max(1, Math.floor(lg(40, 14000, q / 24) * N / SR)), i1 = Math.max(i0 + 1, Math.floor(lg(40, 14000, (q + 1) / 24) * N / SR)); let s = 0; for (let k = i0; k < i1; k++) s += p[k]; b.push(s); } P.push(p); F.push(b); }
  const e = F.map((b) => b.reduce((x, y) => x + y, 0)), top = Math.max(...e), first = e.findIndex((x) => x > top * 0.02), shape = [[0, 4], [4, 14], [14, 45]].map(([i, j]) => { const g = F.slice(first + i, first + j); return F[0].map((_, q) => db(g.reduce((s, f) => s + f[q], 0) / Math.max(1, g.length))); }), max = Math.max(...shape.flat());
  let sings = 0, live = new Map(); P.forEach((p) => { const now = new Map(); for (let k = 18; k < 298; k++) { if (p[k] < p[k - 1] || p[k] < p[k + 1] || p[k] < top * 1e-4) continue; const w = Math.max(6, Math.round(k * 0.2)); let s = 0; for (let q = k - w; q <= k + w; q++) if (Math.abs(q - k) > 3) s += p[q]; if (p[k] < lim * s / (2 * w - 6)) continue; const n = 1 + Math.max(live.get(k) || 0, live.get(k - 1) || 0, live.get(k + 1) || 0); now.set(k, n); sings = Math.max(sings, n); } live = now; });
  return { sings, feat: shape.flat().map((v) => Math.max(-48, v - max)) };
}
const apart = (x, y) => x.feat.reduce((s, v, i) => s + Math.abs(v - y.feat[i]), 0) / x.feat.length;
const pool = (key, want) => { const P = { n: 0, all: [], fill() { while (P.n < 200 && P.all.length < want * 4) { const a = bake(key, P.n++), e = ear(a); if (e.sings < 5) P.all.push({ a, ...e }); } return P.all; } }; return P; };
function choose(all, want, key) {
  if (all.length < want) throw new Error(`${key}: only ${all.length} takes without a tone in them`);
  const cost = (s) => { let c = 0; s.forEach((x, i) => s.forEach((y, j) => { if (j < i) { const d = apart(x, y); c += Math.max(0, 1.9 - d) * 3 + Math.max(0, d - 3.5) * 3; } })); return c; }; let best = null, least = 1e9; for (const x of all) { const s = [x]; while (s.length < want) { let b = null, k = 1e9; for (const y of all) if (!s.includes(y)) { const c = cost([...s, y]); if (c < k) { k = c; b = y; } } s.push(b); } const c = cost(s); if (c < least) { least = c; best = s; } } return best;
}
// The mp3 thins out what lies next to a peak, so a take that was clean can come back with a tone. Hence: pack, listen to the file at the speeds the game plays it, throw out what sings, pack again
function whole(id) {
  const all = {}, file = `mnt-${id}`; for (const k of [id, `${id}!`, `${id}~`]) if (MAKE[k]) all[k] = pool(k, TAKES[k] || FILES[id]);
  for (let round = 0; ; round++) {
    const got = {}, parts = {}; for (const k in all) choose(all[k].fill(), TAKES[k] || FILES[id], k).forEach((x, i) => { got[`${k}${i}`] = [k, x]; parts[`${k}${i}`] = x.a; });
    const list = pack(file, parts), w = decode(join(ROOT, `public/sfx/${file}.mp3`)); let at = 0; for (let i = 0; i < 0.13 * SR; i++) if (Math.abs(w[i]) > Math.abs(w[at])) at = i;
    const bad = Object.keys(got).filter((q) => { const [f, l] = list[q], a = new Float32Array(l * SR + 1400); a.set(w.subarray(Math.round((f - MARK) * SR) + at, Math.round((f - MARK + l) * SR) + at), 960); return [0.956, 0.965, 0.974, 0.983, 0.992, 1, 1.01, 1.02, 1.03, 1.04, 1.05].some((r, i) => [0, 240].some((o) => ear(resample(a, r).slice(o + (i % 2) * 120), 6.9).sings >= 5)); });
    if (!bad.length || round > 11) return { parts, list, left: bad }; for (const q of bad) { const [k, x] = got[q]; all[k].all = all[k].all.filter((y) => y !== x); }
  }
}

if (!isMainThread) { const { id } = workerData; parentPort.postMessage({ id, ...whole(id) }); }
else if (process.argv[1]?.endsWith('mounts.mjs')) {
  const arg = process.argv.slice(2), w = arg.indexOf('--wav'), dir = w >= 0 ? arg.splice(w, 2)[1] : null, ids = arg.length ? arg : Object.keys(FILES), all = {}, queue = [...ids]; if (dir) mkdirSync(dir, { recursive: true });
  await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) { const id = queue.shift(), { parts, list, left } = await new Promise((ok, no) => { const q = new Worker(new URL(import.meta.url), { workerData: { id } }); q.on('message', ok); q.on('error', no); }); if (dir) for (const k in parts) wav(join(dir, `${k.replace('!', '.lands').replace('~', '.back')}.wav`), parts[k].map((v) => v * GAME)); all[`mnt-${id}`] = list; console.log(id, Object.keys(parts).length, 'parts', left.length ? `still a tone in ${left}` : '', Math.max(...Object.values(parts).map((p) => peak(p) * GAME)).toFixed(2)); } }));
  const old = await import('../../src/game/sfx/mounts.js').then((m) => m.default, () => ({})), files = {}; for (const id of Object.keys(FILES)) { const f = `mnt-${id}`; if (all[f] || old[f]) files[f] = all[f] || old[f]; } index('mounts', files);
}
