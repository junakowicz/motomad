// ---------------------------------------------------------------------------
// Things hitting things. No oscillators: a held note, however short, turns a
// crash into a xylophone. A crash is dozens of small dull blows on parts that
// barely ring, packed into a tenth of a second, a weight landing underneath,
// and bits rattling loose after. Baked a few ways each, never played twice the
// same.
// ---------------------------------------------------------------------------

import { band } from './tyreAudio.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), R = (a, b) => a + Math.random() * (b - a), white = () => Math.random() * 2 - 1;

// one blow: noise-roughened, dead within about three cycles, so it has a size but no pitch
function blow(a, sr, at, f, g, dead = 3) {
  const i0 = Math.floor(at * sr), tau = dead / (Math.PI * f), n = Math.min(a.length - i0, Math.floor(tau * 7 * sr)), p = Math.random() * 6.283, w = 6.283 * f / sr; let lp = 0; const k = 1 - Math.exp(-w * 1.6);
  for (let i = 0; i < n; i++) { lp += k * (white() - lp); a[i0 + i] += (Math.sin(w * i + p) * 0.45 + lp * 1.5) * Math.exp(-i / (tau * sr)) * Math.min(1, i / (0.0006 * sr)) * g; }
}
// low noise with a fast fall: weight, not a drum
export function weight(a, sr, at, cut, tau, g) { const k = 1 - Math.exp(-6.283 * cut / sr), i0 = Math.floor(at * sr); let y = 0, z = 0; for (let i = 0; i0 + i < a.length; i++) { y += k * (white() - y); z += k * (y - z); a[i0 + i] += z * Math.exp(-i / (tau * sr)) * Math.min(1, i / (0.002 * sr)) * g / Math.sqrt(k); } }
export const crush = (a, sr, n, spread, lo, hi, g, at = 0) => { for (let i = 0; i < n; i++) { const u = Math.random(); blow(a, sr, at + u * u * spread, lo * Math.pow(hi / lo, Math.random()), g * R(0.3, 1) * (1 - 0.6 * u)); } };
const loose = (a, sr, n, from, to, g) => { for (let i = 0; i < n; i++) { const u = Math.random(); blow(a, sr, from + (to - from) * u * u, R(500, 3400), g * R(0.15, 1) * (1 - u) * (1 - u), 4); } };

const KINDS = {
  bike: [0.7, (a, sr) => { weight(a, sr, 0, 170, 0.055, 2.2); crush(a, sr, 34, 0.09, 260, 3200, 0.5); loose(a, sr, 14, 0.08, 0.6, 0.22); }],
  wall: [0.9, (a, sr) => { weight(a, sr, 0, 120, 0.09, 3); crush(a, sr, 46, 0.13, 180, 2400, 0.55); loose(a, sr, 20, 0.1, 0.8, 0.22); }],
  fall: [1.4, (a, sr) => { weight(a, sr, 0, 100, 0.11, 3.2); crush(a, sr, 60, 0.18, 160, 2800, 0.55); weight(a, sr, 0.27, 130, 0.07, 1.6); crush(a, sr, 30, 0.12, 220, 3000, 0.34, 0.27); loose(a, sr, 40, 0.15, 1.3, 0.24); }],
  clank: [0.22, (a, sr) => { crush(a, sr, 7, 0.006, 900, 4200, 0.7); crush(a, sr, 8, 0.03, 380, 1700, 0.55); }], // a round on plate
  splash: [1.1, (a, sr) => { weight(a, sr, 0, 95, 0.1, 3.2); weight(a, sr, 0.004, 480, 0.055, 2); weight(a, sr, 0.09, 230, 0.13, 1.3); weight(a, sr, 0.3, 700, 0.12, 0.32); }], // a slap and a gulp, seconds from silence
  body: [0.4, (a, sr) => { weight(a, sr, 0, 150, 0.05, 2.6); crush(a, sr, 9, 0.03, 140, 700, 0.35); }],
};
const LEVEL = { bike: 0.75, wall: 0.85, fall: 1, body: 0.6, clank: 0.6, splash: 0.9 };

export class CrashAudio {
  constructor(ctx, out) {
    this.ctx = ctx; this.b = {}; this.last = {}; this.bus = ctx.createGain(); this.bus.gain.value = 0.9; this.bus.connect(out); const sr = ctx.sampleRate;
    for (const k in KINDS) this.b[k] = [0, 1, 2].map(() => { const [secs, fill] = KINDS[k], b = ctx.createBuffer(1, Math.floor(secs * sr), sr), d = b.getChannelData(0); fill(d, sr); let p = 0; for (const v of d) p = Math.max(p, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] / p * 2.2) * 0.8 * Math.min(1, (d.length - i) / (0.03 * sr)); return b; });
    // Steel dragged along the road or a barrier. A steady noise here is a
    // stream; metal catches and jumps, so every grab is its own short tear
    // with near silence after it, and there are knocks all the way along.
    const n = Math.floor(2.1 * sr), sc = ctx.createBuffer(1, n, sr), d = sc.getChannelData(0), lo = band(sr, 260, 0.8), mid = band(sr, 900, 0.9), hi = band(sr, 2100, 1.1); let p = 1, f = 40, amp = 1, bite = 0.5, e = 0;
    for (let i = 0; i < n; i++) { p += f / sr; if (p >= 1) { p = 0; f = R(24, 85); amp = 0.15 + Math.pow(Math.random(), 1.6) * 1.2; bite = Math.random(); } const w = white(); d[i] = (lo(w) * 1.1 + mid(w) * 1.2 + hi(w) * (0.3 + 0.7 * bite)) * amp * (0.05 + Math.pow(1 - p, 3)); }
    for (let t = 0.03; t < 1.9; t += R(0.07, 0.2)) crush(d, sr, 7, 0.02, 220, 1900, R(0.3, 0.9), t);
    const x = Math.floor(0.05 * sr); for (let i = 0; i < x; i++) d[i] = d[i] * (i / x) + d[n - x + i] * (1 - i / x); for (const v of d) e += v * v; e = 0.2 / Math.sqrt(e / n); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * e);
    const s = ctx.createBufferSource(); s.buffer = sc; s.loop = true; s.loopEnd = 2.04; this.drag = ctx.createGain(); this.drag.gain.value = 0; this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; s.connect(this.tone); this.tone.connect(this.drag); this.drag.connect(this.bus); s.start(); this.src = s;
  }
  // k 0..1 how hard; gentle knocks are duller as well as quieter
  hit(kind, k = 0.5, out = this.bus) {
    const t = this.ctx.currentTime; k = clamp(k, 0.05, 1); const L = this.last[kind]; if (kind !== 'clank' && L && t - L.t < 0.09 + 0.12 * (1 - k) && k < L.k * 1.3) return; this.last[kind] = { t, k };
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); s.buffer = this.b[kind][Math.floor(Math.random() * 3)]; s.playbackRate.value = R(0.88, 1.1) * (1.08 - 0.14 * k);
    f.type = 'lowpass'; f.frequency.value = 700 + 6500 * k * k + 1200 * k; g.gain.value = LEVEL[kind] * (0.16 + 0.84 * Math.pow(k, 0.8)); s.connect(f); f.connect(g); g.connect(out); s.start(t);
  }
  scrape(k) { const t = this.ctx.currentTime; if (!(k > 0.01) && !this.on) return; this.on = k > 0.01; this.drag.gain.setTargetAtTime(0.42 * k, t, 0.035); this.tone.frequency.setTargetAtTime(1300 + 4200 * k, t, 0.05); this.src.playbackRate.setTargetAtTime(0.7 + 0.4 * k, t, 0.06); }
}
