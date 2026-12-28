// ---------------------------------------------------------------------------
// The guns bolted to the bike. What each one is made of stands in
// tools/sound/mounts.mjs; here is only who gets loaded, which take is next and
// how far away it is. One file per gun, and only for guns that are in the race.
// KINDS below is the plain version, made on the spot: short blows, weight and
// torn noise. It speaks for as long as the file is on its way.
// ---------------------------------------------------------------------------
import { band } from './tyreAudio.js';
import { crush, weight } from './crashAudio.js';
import { loadPack } from './soundBank.js';
import { Ring } from './soundLoad.js';
import PACKS from './sfx/mounts.js';

const R = (a, b) => a + Math.random() * (b - a), white = () => Math.random() * 2 - 1;
// noise through a band that slides from f0 to f1 while it dies
export function gust(a, sr, at, f0, f1, tau, g, q = 0.8) {
  const i0 = Math.floor(at * sr), n = Math.min(a.length - i0, Math.floor(tau * 6 * sr)), S = 64; let b = null;
  for (let i = 0; i < n; i++) { if (i % (S * 8) === 0) { const u = Math.min(1, i / (tau * 3 * sr)), nb = band(sr, f0 * Math.pow(f1 / f0, u), q); if (b) for (let k = 0; k < S; k++) nb(white()); b = nb; } a[i0 + i] += b(white()) * Math.exp(-i / (tau * sr)) * Math.min(1, i / (0.002 * sr)) * g; }
}
// a mains arc: noise let through in uneven bites
export function tear(a, sr, at, rate, len, g, f = 1700) {
  const i0 = Math.floor(at * sr), n = Math.floor(len * sr), hi = band(sr, f, 0.7), lo = band(sr, f * 0.3, 0.8); let p = 1, k = rate, amp = 1;
  for (let i = 0; i < n && i0 + i < a.length; i++) { p += k / sr; if (p >= 1) { p = 0; k = rate * R(0.6, 1.5); amp = R(0.35, 1); } const w = white(); a[i0 + i] += (hi(w) + lo(w) * 1.3) * amp * Math.exp(-p * 3.4) * Math.pow(1 - i / n, 1.3) * g; }
}
// a parking gate's buzzer: a reed too worn to hold a note, pressed flat and let go
function buzz(a, sr, at, len, g) { const i0 = Math.floor(at * sr), n = Math.floor(len * sr), lo = band(sr, 430, 0.8), hi = band(sr, 1250, 0.9); let p = 1, k = 118; for (let i = 0; i < n && i0 + i < a.length; i++) { p += k / sr; if (p >= 1) { p = 0; k = 118 * R(0.8, 1.22); } const w = white(); a[i0 + i] += (lo(w) * 1.4 + hi(w)) * Math.exp(-p * 2.6) * Math.min(1, i / (0.006 * sr), (n - i) / (0.008 * sr)) * g; } }
const KINDS = {
  laser: [0.42, (a, sr) => { weight(a, sr, 0, 190, 0.035, 1.6); tear(a, sr, 0, 105, 0.3, 1.5, 1500); gust(a, sr, 0, 2600, 700, 0.045, 0.9); }],
  acid: [0.4, (a, sr) => { weight(a, sr, 0, 210, 0.04, 2.2); gust(a, sr, 0, 620, 210, 0.05, 1.6); crush(a, sr, 7, 0.05, 180, 700, 0.35, 0.02); }],
  ice: [0.45, (a, sr) => { weight(a, sr, 0, 160, 0.045, 2.2); gust(a, sr, 0, 1500, 420, 0.055, 1.5, 0.6); crush(a, sr, 12, 0.07, 260, 1300, 0.32, 0.01); }],
  shock: [0.55, (a, sr) => { weight(a, sr, 0, 130, 0.06, 2.6); crush(a, sr, 12, 0.008, 700, 3600, 0.9); tear(a, sr, 0.004, 62, 0.42, 1.7, 2100); crush(a, sr, 34, 0.32, 400, 3200, 0.4, 0.02); }],
  plasma: [0.8, (a, sr) => { weight(a, sr, 0, 85, 0.13, 3.6); gust(a, sr, 0, 760, 130, 0.12, 1.9, 0.7); tear(a, sr, 0, 38, 0.4, 0.7, 520); }],
  'laser!': [0.35, (a, sr) => { weight(a, sr, 0, 200, 0.03, 1.4); crush(a, sr, 16, 0.05, 500, 2600, 0.45); tear(a, sr, 0.01, 80, 0.2, 0.7, 1900); }],
  'acid!': [0.55, (a, sr) => { weight(a, sr, 0, 180, 0.035, 1.8); crush(a, sr, 12, 0.03, 200, 900, 0.5); crush(a, sr, 34, 0.4, 700, 2300, 0.2, 0.03); }],
  'ice!': [0.45, (a, sr) => { weight(a, sr, 0, 170, 0.04, 2.0); crush(a, sr, 34, 0.06, 300, 1700, 0.55); crush(a, sr, 16, 0.22, 500, 1500, 0.2, 0.05); }],
  'shock!': [0.4, (a, sr) => { crush(a, sr, 16, 0.02, 500, 3400, 0.7); tear(a, sr, 0, 70, 0.26, 1.2, 2000); }],
  'plasma!': [0.9, (a, sr) => { weight(a, sr, 0, 95, 0.12, 3.6); gust(a, sr, 0, 900, 120, 0.1, 1.6, 0.6); crush(a, sr, 24, 0.12, 160, 1000, 0.4); }],
  // a spring let go, five small lids, wings like a rasp
  bees: [0.75, (a, sr) => { weight(a, sr, 0, 230, 0.025, 1.7); for (let i = 0; i < 5; i++) crush(a, sr, 5, 0.012, 420, 2100, 0.5, 0.01 + i * 0.055); tear(a, sr, 0.05, 165, 0.62, 1.0, 1050); for (let t = 0; t < 0.42; t += R(0.018, 0.03)) crush(a, sr, 1, 0.002, 700, 2600, 0.22, t); }],
  'bees!': [0.16, (a, sr) => { weight(a, sr, 0, 170, 0.012, 1); crush(a, sr, 7, 0.014, 500, 2400, 0.28); gust(a, sr, 0, 3000, 700, 0.013, 1.5, 0.5); }],
  // the arm stops dead, and then something a long way off begins to scorch
  mirror: [0.5, (a, sr) => { weight(a, sr, 0, 190, 0.03, 2.0); crush(a, sr, 7, 0.012, 320, 1500, 0.5); tear(a, sr, 0.02, 48, 0.36, 0.9, 1500); crush(a, sr, 20, 0.3, 700, 2600, 0.2, 0.04); }],
  'mirror!': [0.4, (a, sr) => { weight(a, sr, 0, 210, 0.03, 1.2); crush(a, sr, 30, 0.2, 500, 2700, 0.35); tear(a, sr, 0, 60, 0.18, 0.5, 1900); }],
  // rope run off a drum
  thread: [0.6, (a, sr) => { weight(a, sr, 0, 160, 0.04, 2.0); gust(a, sr, 0, 620, 1500, 0.045, 1.0); for (let t = 0.01; t < 0.36; t += R(0.012, 0.022) * (1 + t * 2)) crush(a, sr, 1, 0.002, 260, 1500, 0.34 * (1 - t), t); }],
  'thread!': [0.7, (a, sr) => { weight(a, sr, 0, 130, 0.055, 2.8); crush(a, sr, 14, 0.03, 180, 1000, 0.5); tear(a, sr, 0.06, 24, 0.5, 0.75, 430); }], // it takes the weight, and creaks
  valet: [0.3, (a, sr) => { weight(a, sr, 0, 210, 0.022, 1.3); crush(a, sr, 6, 0.006, 600, 2400, 0.7); crush(a, sr, 4, 0.005, 500, 1900, 0.35, 0.09); }],
  'valet!': [1.7, (a, sr) => { buzz(a, sr, 0.02, 0.15, 0.9); buzz(a, sr, 0.25, 0.3, 0.9); for (let i = 0; i < 4; i++) { crush(a, sr, 4, 0.005, 700, 2600, 0.42, i * 0.42); crush(a, sr, 3, 0.005, 500, 1900, 0.28, i * 0.42 + 0.24); } }], // two presses, then the lamps' relay
  // a relay, and an open line
  above: [0.62, (a, sr) => { weight(a, sr, 0, 200, 0.025, 1.5); crush(a, sr, 6, 0.007, 500, 2200, 0.7); tear(a, sr, 0.05, 92, 0.4, 0.75, 1350); crush(a, sr, 4, 0.006, 500, 1900, 0.5, 0.47); }],
  'above!': [1.7, (a, sr) => { crush(a, sr, 30, 0.012, 420, 3400, 0.9); weight(a, sr, 0, 120, 0.09, 4.6); weight(a, sr, 0.004, 55, 0.2, 3.4); tear(a, sr, 0.004, 40, 0.3, 1.0, 820); crush(a, sr, 34, 0.6, 240, 1500, 0.24, 0.12); weight(a, sr, 0.3, 62, 0.3, 0.9); }],
  // two gears wind the arm back, a tendon lets go of it, and the elbow meets its stop
  spare: [0.75, (a, sr) => { tear(a, sr, 0, 96, 0.24, 0.9, 820); for (let t = 0.02; t < 0.24; t += 0.021) crush(a, sr, 1, 0.002, 400, 1600, 0.3, t); weight(a, sr, 0.29, 150, 0.045, 3.0); gust(a, sr, 0.27, 480, 1500, 0.045, 1.1, 0.6); crush(a, sr, 9, 0.012, 300, 1700, 0.6, 0.31); crush(a, sr, 4, 0.02, 260, 900, 0.25, 0.44); }],
  'spare!': [0.5, (a, sr) => { weight(a, sr, 0, 135, 0.05, 2.8); crush(a, sr, 26, 0.05, 280, 2300, 0.6); crush(a, sr, 9, 0.2, 300, 1500, 0.24, 0.09); }],
  'spare~': [0.42, (a, sr) => { weight(a, sr, 0, 190, 0.035, 2.8); crush(a, sr, 12, 0.01, 300, 1900, 0.75); tear(a, sr, 0.03, 60, 0.2, 0.7, 700); }], // a slap in a hard palm
  // a lid, and then a great many small dry feet
  cells: [0.8, (a, sr) => { weight(a, sr, 0, 220, 0.022, 1.0); crush(a, sr, 6, 0.01, 420, 1800, 0.5); for (let t = 0.03; t < 0.68; t += R(0.005, 0.02) * (1 + t)) crush(a, sr, 1, 0.0025, 700, 2900, R(0.3, 0.85) * (1 - t), t); }],
  'cells!': [0.6, (a, sr) => { weight(a, sr, 0, 170, 0.03, 1.9); tear(a, sr, 0, 38, 0.3, 0.9, 900); crush(a, sr, 14, 0.24, 500, 2600, 0.45, 0.02); }], // plate prised off its rivets
  'cells~': [0.3, (a, sr) => { weight(a, sr, 0, 230, 0.02, 1.4); crush(a, sr, 9, 0.02, 380, 2100, 0.6); crush(a, sr, 4, 0.02, 500, 1900, 0.3, 0.08); }], // and set down on yours
  // a short breath in through a dusty grille; then all of it at once
  cold: [0.7, (a, sr) => { for (let i = 0; i < 3; i++) gust(a, sr, i * 0.055, 420 + i * 160, 620 + i * 220, 0.018, 0.35 + i * 0.14, 0.7); weight(a, sr, 0.2, 190, 0.04, 2.6); gust(a, sr, 0.2, 2300, 520, 0.045, 1.7, 0.6); crush(a, sr, 12, 0.03, 420, 2200, 0.35, 0.2); gust(a, sr, 0.3, 900, 380, 0.05, 0.5, 0.6); }],
  'cold!': [0.62, (a, sr) => { for (const [t, g] of [[0, 1], [0.17, 0.75], [0.3, 0.4]]) { weight(a, sr, t, 210, 0.026, 1.9 * g); gust(a, sr, t, 760, 300, 0.034, 1.3 * g, 0.7); crush(a, sr, 5, 0.014, 260, 1000, 0.3 * g, t); } }], // somebody else's cough
};
const LEVEL = { spare: 0.55, 'spare!': 0.55, 'spare~': 0.6, cells: 0.42, 'cells!': 0.45, 'cells~': 0.45, cold: 0.5, 'cold!': 0.42, bees: 0.4, 'bees!': 0.3, mirror: 0.45, 'mirror!': 0.35, thread: 0.5, 'thread!': 0.5, valet: 0.35, 'valet!': 0.4, above: 0.25, 'above!': 1.0,  laser: 0.5, acid: 0.5, ice: 0.55, shock: 0.6, plasma: 0.7, 'laser!': 0.4, 'acid!': 0.45, 'ice!': 0.5, 'shock!': 0.45, 'plasma!': 0.75 };

const LOUD = 1.5; // the files carry their own levels, this one goes with GAME in mounts.mjs
const PARTS = (id) => [id, `${id}!`, `${id}~`].filter((k) => KINDS[k]);
const LEAVES = { plasma: 1 }; // what still roars on its way stops when it lands

// once per context, for your gun and everybody else's: what has arrived, what stands in for it, and how many may sound together
const shelves = new WeakMap();
function shelf(ctx) { let S = shelves.get(ctx); if (!S) shelves.set(ctx, (S = { takes: {}, asked: {}, plain: {}, last: {}, ring: new Ring(ctx, 10), line: Promise.resolve() })); return S; }
function fetchGun(ctx, id) { // one after the other, so that a full grid does not land on a slow machine in one lump
  const S = shelf(ctx), f = `mnt-${id}`; if (S.takes[id] || S.asked[id] > 2 || S.asked[id] === true || !PACKS[f]) return; const n = S.asked[id] || 0; S.asked[id] = true;
  S.line = S.line.then(() => loadPack(ctx, f, PACKS[f])).then((p) => { if (!p) { S.asked[id] = n + 1; return; } const T = {}; for (const k in p) (T[k.replace(/\d+$/, '')] ||= []).push(p[k]); S.takes[id] = T; });
}
function plain(ctx, k) { // a third of the sample rate, so that no frame waits for it: it is only for a moment
  const S = shelf(ctx); if (S.plain[k]) return S.plain[k]; const sr = 16000, [secs, fill] = KINDS[k], b = (S.plain[k] = ctx.createBuffer(1, Math.floor(secs * sr), sr)), d = b.getChannelData(0); fill(d, sr); let p = 0; for (const v of d) p = Math.max(p, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] = Math.tanh((d[i] / p) * 1.6) * 0.9 * Math.min(1, (d.length - i) / (0.02 * sr)); return b;
}

export class AutoAudio {
  constructor(ctx, out, id) {
    this.ctx = ctx; this.id = id; this.b = {}; this.bus = ctx.createGain(); this.bus.gain.value = 0.9; this.bus.connect(out);
    for (const k of PARTS(id)) Object.defineProperty(this.b, k, { enumerable: true, get: () => shelf(ctx).takes[id]?.[k] || [plain(ctx, k)] }); fetchGun(ctx, id);
  }
  // near 0..1: how close it lands to your ears. hit: true where it lands, '~' for what comes back
  play(hit, near = 1) {
    const k = hit ? this.id + (hit === '~' ? '~' : '!') : this.id; if (!KINDS[k] || !(near > 0)) return; near = Math.min(1, near);
    const ctx = this.ctx, S = shelf(ctx), baked = S.takes[this.id]?.[k], L = baked || this.b[k], t = ctx.currentTime, s = ctx.createBufferSource(), g = ctx.createGain(); if (!baked) fetchGun(ctx, this.id);
    const n = L.length, was = S.last[k] ?? n - 1, i = n > 1 ? (was + 1 + Math.floor(Math.random() * (n - 1))) % n : 0; S.last[k] = i; // never the same one twice running
    s.buffer = L[i]; s.playbackRate.value = R(0.955, 1.05); g.gain.value = (baked ? LOUD * R(0.92, 1.09) : LEVEL[k]) * near; g.connect(this.bus); let f = null;
    if (near < 0.95 || !baked) { f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = baked ? 1500 * 11 ** near : 900 + 7000 * near; f.Q.value = 0.5; s.connect(f); f.connect(g); } else s.connect(g); // the air takes the top off what is far away
    if (this.flies && hit === true) { S.ring.cut(this.flies, 0.03); this.flies = null; }
    s.start(t); S.ring.add([s], g, f ? [f, g] : [g]); if (LEAVES[k]) this.flies = S.ring.on.at(-1);
  }
}
