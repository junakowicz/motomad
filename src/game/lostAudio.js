// ---------------------------------------------------------------------------
// What the lost hand guns sound like. Each is baked from what it used to be
// (LOST in tools/sound/guns.mjs) and played from here and gunAudio.js. The
// recipes below are the plain ones, for when a file cannot be had: the same kitchen as every other shot
// in the game: short blows, weight and torn noise, baked a few ways each, no
// oscillators and nothing that holds a note. QUIET PLEASE is the exception to
// "a gun is loud": it takes the whole mix away for a third of a second, and the
// blow that ends the silence is the only thing that goes round the outside.
//   id    leaving the hand     id!  arriving     id~  what comes in between
// ---------------------------------------------------------------------------
import { crush, weight } from './crashAudio.js';
import { gust, tear } from './autoAudio.js';

const R = (a, b) => a + Math.random() * (b - a);
const back = (a) => { a.reverse(); }; // yesterday's sounds arrive end first
const KINDS = {
  second: [0.4, (a, sr) => { weight(a, sr, 0, 250, 0.028, 2.3); crush(a, sr, 12, 0.014, 360, 2000, 0.7); gust(a, sr, 0, 1200, 480, 0.03, 0.8); crush(a, sr, 5, 0.01, 500, 1800, 0.3, 0.07); }], // a lid slammed on a box of cards
  'second~': [0.7, (a, sr) => { let t = 0.05; while (t < 0.62) { crush(a, sr, 3, 0.004, 700, 2700, R(0.3, 0.8), t); t += R(0.035, 0.1); } }], // changing its mind
  'second!': [0.3, (a, sr) => { weight(a, sr, 0, 200, 0.032, 1.9); crush(a, sr, 12, 0.02, 300, 1700, 0.55); }],
  hush: [0.3, (a, sr) => { weight(a, sr, 0, 210, 0.022, 1.4); crush(a, sr, 6, 0.01, 260, 1100, 0.5); }], // a diaphragm pulled back
  'hush!': [1.6, (a, sr) => { weight(a, sr, 0, 74, 0.2, 4.8); weight(a, sr, 0, 165, 0.06, 3.0); weight(a, sr, 0.09, 58, 0.26, 2.2); crush(a, sr, 20, 0.07, 110, 520, 0.42); crush(a, sr, 26, 0.7, 260, 1500, 0.12, 0.18); }], // everything it was keeping
  gardener: [0.55, (a, sr) => { weight(a, sr, 0, 150, 0.05, 2.6); gust(a, sr, 0.004, 560, 180, 0.075, 1.7, 0.6); crush(a, sr, 8, 0.02, 200, 900, 0.45); crush(a, sr, 7, 0.16, 220, 800, 0.2, 0.1); }], // a cough, with boards
  'gardener!': [0.8, (a, sr) => { weight(a, sr, 0, 125, 0.06, 2.4); gust(a, sr, 0, 640, 210, 0.13, 1.0, 0.5); crush(a, sr, 18, 0.35, 260, 1200, 0.16, 0.03); }],
  yesterday: [0.6, (a, sr) => { weight(a, sr, 0, 125, 0.07, 3.0); crush(a, sr, 20, 0.009, 520, 3200, 0.85); tear(a, sr, 0.002, 58, 0.3, 1.0, 1450); }],
  'yesterday~': [0.95, (a, sr) => { weight(a, sr, 0, 150, 0.12, 2.4); tear(a, sr, 0, 52, 0.85, 1.0, 1150); crush(a, sr, 26, 0.5, 400, 2200, 0.3, 0.01); back(a); }], // the same shot, coming back the way it went
  'yesterday!': [0.7, (a, sr) => { weight(a, sr, 0, 105, 0.085, 3.2); crush(a, sr, 16, 0.014, 300, 1700, 0.7); tear(a, sr, 0.004, 40, 0.3, 0.7, 800); }],
  heavy: [0.9, (a, sr) => { weight(a, sr, 0, 62, 0.17, 4.6); weight(a, sr, 0, 150, 0.05, 2.4); crush(a, sr, 16, 0.03, 130, 700, 0.5); }],
  'heavy!': [2.4, (a, sr) => { weight(a, sr, 0, 80, 0.13, 3.8); crush(a, sr, 22, 0.06, 150, 900, 0.5); const n = a.length, w = Math.floor(1.9 * sr); let y = 0, z = 0; const k = 1 - Math.exp(-6.283 * 95 / sr); for (let i = 0; i < w && i < n; i++) { y += k * (Math.random() * 2 - 1 - y); z += k * (y - z); const u = i / w; a[i] += (z * 16 * Math.sin(3.14 * Math.pow(u, 0.7)) * (0.7 + 0.3 * Math.sin(i / sr * 23 + Math.sin(i / sr * 9) * 2))); } for (let t = 0.12; t < 1.85; t += R(0.012, 0.05)) crush(a, sr, 1, 0.003, 220, 1500, R(0.06, 0.26) * (0.5 + t * 0.4), t); crush(a, sr, 14, 0.05, 140, 700, 0.5, 1.95); }], // stones dragged along the road, then dropped
  growth: [0.5, (a, sr) => { weight(a, sr, 0, 140, 0.05, 3.0); gust(a, sr, 0.002, 420, 150, 0.06, 1.5, 0.6); crush(a, sr, 9, 0.02, 180, 800, 0.5); crush(a, sr, 5, 0.012, 260, 900, 0.22, 0.12); }], // a bag squeezed flat by three straps
  'growth~': [0.9, (a, sr) => { weight(a, sr, 0, 190, 0.026, 1.1); for (let t = 0.05, g = 0.02; t < 0.84; t += g) { crush(a, sr, 2, 0.003, 240, 1100, R(0.2, 0.5) * (0.5 + 0.9 * t), t); g = R(0.012, 0.05) * (1.25 - 0.8 * t); } gust(a, sr, 0.03, 240, 420, 0.16, 0.5, 0.6); gust(a, sr, 0.38, 260, 520, 0.2, 0.6, 0.6); }], // dry foam creaking against itself while it grows
  'growth!': [1.1, (a, sr) => { weight(a, sr, 0, 86, 0.12, 4.4); weight(a, sr, 0.004, 210, 0.045, 2.2); gust(a, sr, 0, 520, 130, 0.09, 1.3, 0.6); crush(a, sr, 24, 0.42, 200, 1000, 0.24, 0.04); }], // a mattress dropped down a stairwell
  nerve: [0.5, (a, sr) => { weight(a, sr, 0, 170, 0.035, 2.2); crush(a, sr, 14, 0.006, 700, 3600, 0.95); gust(a, sr, 0.004, 900, 2600, 0.035, 0.7); tear(a, sr, 0.02, 64, 0.26, 0.6, 760); }], // a cable let off a winch
  'nerve~': [0.62, (a, sr) => { crush(a, sr, 5, 0.006, 300, 1300, 0.5); tear(a, sr, 0, 44, 0.55, 1.3, 420); for (let t = 0.02; t < 0.4; t += R(0.02, 0.055)) crush(a, sr, 1, 0.002, 380, 1500, 0.22 * (1 - t), t); }], // it takes the weight, strand against strand
  'nerve!': [0.7, (a, sr) => { crush(a, sr, 26, 0.012, 600, 4200, 1.1); weight(a, sr, 0, 120, 0.06, 2.8); gust(a, sr, 0.01, 2200, 500, 0.045, 0.8); crush(a, sr, 9, 0.2, 300, 1400, 0.3, 0.07); }], // and lets go
  learner: [0.2, (a, sr) => { weight(a, sr, 0, 210, 0.018, 1.9); crush(a, sr, 9, 0.005, 520, 2900, 0.75); gust(a, sr, 0, 1500, 600, 0.014, 0.7); crush(a, sr, 3, 0.004, 700, 2200, 0.3, 0.055); }],
  'learner!': [0.42, (a, sr) => { for (const t of [0, 0.075, 0.15]) crush(a, sr, 5, 0.004, 480, 2000, 0.6, t); weight(a, sr, 0.15, 180, 0.03, 1.6); tear(a, sr, 0.16, 70, 0.16, 0.45, 900); }], // three latches: it has got you now
};
const LEVEL = { second: 0.6, 'second~': 0.2, 'second!': 0.5, hush: 0.4, 'hush!': 1.15, gardener: 0.7, 'gardener!': 0.6, yesterday: 0.75, 'yesterday~': 0.4, 'yesterday!': 0.75, heavy: 0.95, 'heavy!': 0.85, growth: 0.75, 'growth~': 0.4, 'growth!': 0.85, nerve: 0.65, 'nerve~': 0.36, 'nerve!': 0.55, learner: 0.42, 'learner!': 0.42 };

const BAKED = 3; // tools/sound/guns.mjs counts on it

export class LostAudio {
  constructor(A) { this.A = A; this.ctx = A.ctx; this.b = {}; this.jobs = []; this.last = {}; this.bus = A.ctx.createGain(); this.bus.gain.value = 0.9; this.bus.connect(A.master); }
  // the real thing comes from public/sfx (gunAudio.js fetches it). Only if it cannot be had is the plain one below made, one at a time while you ride to the first corner, never at the moment of the shot
  want(id, lvl = 1) {
    this.lvl = lvl; if (this.id === id) return; this.id = id; const G = this.A.guns, plain = () => { for (const k of [id, `${id}!`, `${id}~`]) if (KINDS[k] && !this.b[k]) { this.b[k] = []; for (let i = 0; i < 3; i++) this.jobs.push(k); } };
    if (G && !G.have[id]) G.load(id).then((p) => { if (!p) plain(); }); else if (!G) plain();
  }
  work() { const k = this.jobs.shift(); if (k) this.b[k].push(this.bake(k)); }
  bake(k) { const [secs, fill] = KINDS[k], sr = this.ctx.sampleRate, b = this.ctx.createBuffer(1, Math.floor(secs * sr), sr), d = b.getChannelData(0); fill(d, sr); let p = 0; for (const v of d) p = Math.max(p, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] = Math.tanh((d[i] / p) * 1.6) * 0.9 * Math.min(1, i / (0.0008 * sr), (d.length - i) / (0.02 * sr)); return b; }
  // near 0..1: how close to your ears. at: seconds from now. out: past the ducked mix
  play(k, near = 1, at = 0, out = this.bus) {
    if (!this.A.ready || this.A.muted) return; const G = this.A.guns, part = /[~!]$/.test(k) ? { '~': 'b', '!': 'l' }[k.at(-1)] : 'n', id = part === 'n' ? k : k.slice(0, -1), S = G?.have[id]; if (S && part === 'n' && near >= 1 && !at) { G.play(1, null, id, this.lvl); return; } // in your own hand: tail and all
    const c = this.ctx; if (!S && G && c.state === 'suspended') { G.load(id).then((p) => { if (p) this.play(k, near, at, out); }); return; } // the clock stands still, it can wait
    if (!S?.[part] && !this.b[k]?.length) this.b[k] = [this.bake(k)]; const t = c.currentTime + at, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), L = this.b[k];
    s.buffer = S?.[part] ? G.take(S, part, id) : L[Math.floor(Math.random() * L.length)]; s.playbackRate.value = S ? R(0.97, 1.03) : R(0.94, 1.06); f.type = 'lowpass'; f.frequency.value = S ? 1200 + 16000 * near * near : 900 + 7600 * near; g.gain.value = (S ? BAKED : LEVEL[k]) * near; s.connect(f); f.connect(g); g.connect(out); s.start(t); s.onended = () => g.disconnect();
  }
  // QUIET PLEASE. Everything leaves, without a click; `gap` seconds of nothing; and then all of it at once.
  hush(gap) {
    if (!this.A.ready || this.A.muted) return; const D = this.A.blasts, t = this.ctx.currentTime, hold = (q) => { if (q.cancelAndHoldAtTime) q.cancelAndHoldAtTime(t); else { const x = q.value; q.cancelScheduledValues(t); q.setValueAtTime(x, t); } };
    for (const [q, low, high] of [[D.duck.gain, 0.03, 1], [D.dull.frequency, 240, 20000]]) { hold(q); q.setTargetAtTime(low, t + 0.03, 0.026); q.setTargetAtTime(high, t + gap + 0.1, 0.09); }
    this.play('hush!', 1, gap, D.in);
  }
  dispose() { this.jobs.length = 0; this.bus.disconnect(); }
}
export const LOST_KINDS = KINDS;
