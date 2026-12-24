// ---------------------------------------------------------------------------
// The guns bolted to the bike. Built like the crashes: short blows, weight and
// torn noise, nothing that holds a note. Even the laser is a ragged electrical
// tear rather than a tone. Baked a few ways each.
// ---------------------------------------------------------------------------
import { band } from './tyreAudio.js';
import { crush, weight } from './crashAudio.js';

const R = (a, b) => a + Math.random() * (b - a), white = () => Math.random() * 2 - 1;
// noise through a band that slides from f0 to f1 while it dies
function gust(a, sr, at, f0, f1, tau, g, q = 0.8) {
  const i0 = Math.floor(at * sr), n = Math.min(a.length - i0, Math.floor(tau * 6 * sr)), S = 64; let b = null;
  for (let i = 0; i < n; i++) { if (i % (S * 8) === 0) { const u = Math.min(1, i / (tau * 3 * sr)), nb = band(sr, f0 * Math.pow(f1 / f0, u), q); if (b) for (let k = 0; k < S; k++) nb(white()); b = nb; } a[i0 + i] += b(white()) * Math.exp(-i / (tau * sr)) * Math.min(1, i / (0.002 * sr)) * g; }
}
// a mains arc: noise let through in uneven bites
function tear(a, sr, at, rate, len, g, f = 1700) {
  const i0 = Math.floor(at * sr), n = Math.floor(len * sr), hi = band(sr, f, 0.7), lo = band(sr, f * 0.3, 0.8); let p = 1, k = rate, amp = 1;
  for (let i = 0; i < n && i0 + i < a.length; i++) { p += k / sr; if (p >= 1) { p = 0; k = rate * R(0.6, 1.5); amp = R(0.35, 1); } const w = white(); a[i0 + i] += (hi(w) + lo(w) * 1.3) * amp * Math.exp(-p * 3.4) * Math.pow(1 - i / n, 1.3) * g; }
}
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
};
const LEVEL = { laser: 0.5, acid: 0.5, ice: 0.55, shock: 0.6, plasma: 0.7, 'laser!': 0.4, 'acid!': 0.45, 'ice!': 0.5, 'shock!': 0.45, 'plasma!': 0.75 };

export class AutoAudio {
  constructor(ctx, out, id) {
    this.ctx = ctx; this.id = id; this.b = {}; this.bus = ctx.createGain(); this.bus.gain.value = 0.9; this.bus.connect(out); const sr = ctx.sampleRate;
    for (const k of [id, `${id}!`]) this.b[k] = [0, 1, 2].map(() => { const [secs, fill] = KINDS[k], b = ctx.createBuffer(1, Math.floor(secs * sr), sr), d = b.getChannelData(0); fill(d, sr); let p = 0; for (const v of d) p = Math.max(p, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] = Math.tanh((d[i] / p) * 1.6) * 0.9 * Math.min(1, (d.length - i) / (0.02 * sr)); return b; });
  }
  // near 0..1: how close it lands to your ears
  play(hit, near = 1) {
    const k = hit ? `${this.id}!` : this.id, t = this.ctx.currentTime, s = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
    s.buffer = this.b[k][Math.floor(Math.random() * 3)]; s.playbackRate.value = R(0.93, 1.07); f.type = 'lowpass'; f.frequency.value = 900 + 7000 * near; g.gain.value = LEVEL[k] * near; s.connect(f); f.connect(g); g.connect(this.bus); s.start(t);
  }
}
