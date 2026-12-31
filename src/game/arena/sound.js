import { coarse } from '../soundLoad.js';
import { crush, weight } from '../crashAudio.js';

// ---------------------------------------------------------------------------
// What forty metres of machine sounds like, and the people watching it. Baked
// once per fight, a slice at a time. Two kinds:
//   loops   sound.voice(kind, {...}) -> { level, rate, pos } to be set every
//           frame: diesel, tracks, pump, grind, rush, siren, crowd
//   blows   sound.at(kind, pos, k): step, hiss, lock, snap, groan, slam, rev,
//           dull (a round on thick plate), bite (a round that went in),
//           inhale (something big filling up), blast (letting go of it)
// Weight and dark noise. Nothing rings, nothing sings, nothing trickles.
// ---------------------------------------------------------------------------
const R = (a, b) => a + Math.random() * (b - a), white = () => Math.random() * 2 - 1, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dark = (sr, hz) => { const k = 1 - Math.exp(-6.283 * hz / sr); let a = 0, b = 0, c = 0; return () => { a += k * (white() - a); b += k * (a - b); c += 0.0025 * (b - c); return b - c; }; };
const band = (sr, lo, hi) => { const a = 1 - Math.exp(-6.283 * hi / sr), b = 1 - Math.exp(-6.283 * lo / sr); let x = 0, y = 0, z = 0; return () => { x += a * (white() - x); y += a * (x - y); z += b * (y - z); return y - z; }; };

const LOOP = { diesel: 4.2, tracks: 4.4, pump: 3.6, grind: 4.8, rush: 4.6, siren: 3.2, crowd: 8 };
const SHOT = { step: 1.8, hiss: 1.5, lock: 0.8, snap: 1.7, groan: 3.4, slam: 2.4, rev: 2.2, dull: 0.3, bite: 0.55, roar: 3.6, inhale: 1.7, blast: 2.3 };
const BAKE = {
  diesel(d, sr, n, T) { // a few huge cylinders, no two firings alike
    const lo = dark(sr, 64), ex = band(sr, 60, 420), beats = 38; for (let i = 0; i < n; i++) { const t = i / sr, p = (t / T * beats) % 1; d[i] = lo() * 5 + ex() * 1.9 * (0.25 + 1.1 * Math.exp(-p * 5)); }
    for (let k = 0; k < beats; k++) { weight(d, sr, (k + R(-0.04, 0.04)) / beats * T + 0.01, k % 4 ? 92 : 74, 0.034, (k % 4 ? 1.1 : 1.7) * R(0.8, 1.1)); if (k % 2) crush(d, sr, 2, 0.02, 220, 900, 0.2, k / beats * T); }
  },
  tracks(d, sr, n, T) { // plates laid down one after the other on stone
    const lo = dark(sr, 80), g = band(sr, 90, 700); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = lo() * 5 + g() * 1.5 * (0.6 + 0.4 * Math.sin(6.283 * 11 * t / T * 2)); }
    for (let k = 0; k < 27; k++) { const at = (k + R(-0.12, 0.12)) / 27 * T + 0.02; weight(d, sr, at, 130, 0.03, R(0.8, 1.5)); crush(d, sr, 7, 0.05, 190, 1500, R(0.25, 0.5), at); }
  },
  pump(d, sr, n, T) { const lo = dark(sr, 110), a = band(sr, 170, 620); for (let i = 0; i < n; i++) { const u = i / sr / T, w = 0.72 + 0.28 * Math.sin(6.283 * 22 * u); d[i] = lo() * 3 + a() * 2.4 * w; } for (let k = 0; k < 14; k++) weight(d, sr, k / 14 * T + 0.01, 150, 0.018, 0.6); },
  grind(d, sr, n, T) { const lo = dark(sr, 90), a = band(sr, 110, 900); let g = 0.6; for (let i = 0; i < n; i++) { if (i % 700 === 0) g += (R(0.25, 1.2) - g) * 0.35; d[i] = lo() * 5 + a() * 2.3 * g; } for (let k = 0; k < 60; k++) crush(d, sr, 6, 0.05, 140, 1700, R(0.2, 0.65), R(0, T - 0.1)); for (let k = 0; k < 12; k++) weight(d, sr, k / 12 * T + R(0, 0.1), 95, 0.09, 1.5); },
  rush(d, sr, n, T) { const lo = dark(sr, 130), a = band(sr, 60, 330); for (let i = 0; i < n; i++) { const u = i / sr / T; d[i] = lo() * 4 * (0.7 + 0.3 * Math.sin(6.283 * 5 * u)) + a() * 2 * (0.5 + 0.5 * Math.sin(6.283 * 5 * u + 1)); } },
  siren(d, sr, n, T) { // a hand cranked drum chopping air, with sixty years of rust in the bearing: a growl, not a note
    const a = band(sr, 110, 760), lo = dark(sr, 90), C = 210; let g = 1, last = -1; for (let i = 0; i < n; i++) { const p = i / n * C, k = Math.floor(p), u = p - k; if (k !== last) { last = k; g = R(0.45, 1.25); } d[i] = a() * 2.6 * g * (0.12 + Math.exp(-u * 3.4)) + lo() * 2.2; } for (let k = 0; k < 16; k++) crush(d, sr, 3, 0.03, 200, 1200, 0.35, k / 16 * T);
  },
  crowd(d, sr, n, T) { // two hundred throats a long way off: each a short rough bark on dark noise, piled up until none can be picked out
    const lo = band(sr, 90, 330); let g = 0.7; for (let i = 0; i < n; i++) { if (i % 2200 === 0) g += (R(0.45, 1.15) - g) * 0.3; d[i] = lo() * 2.4 * g; }
    for (let v = 0; v < 420; v++) { const at = R(0, T - 0.6), len = R(0.12, 0.42), f = R(84, 190), F = R(320, 760), g0 = R(0.03, 0.13), m = Math.floor(len * sr), i0 = Math.floor(at * sr), k = 1 - Math.exp(-6.283 * F / sr); let ph = Math.random(), y = 0, z = 0, w = 0; for (let i = 0; i < m && i0 + i < n; i++) { const u = i / m; if (i % 90 === 0) w += (white() - w) * 0.5; ph += f * (1 - 0.18 * u + 0.1 * w) / sr; const s = ((ph % 1) - 0.5) * 0.8 + white() * 0.9; y += k * (s - y); z += k * (y - z); d[i0 + i] += z * g0 * Math.sin(Math.PI * u); } }
  },
  step(d, sr) { weight(d, sr, 0, 62, 0.17, 5); weight(d, sr, 0.004, 130, 0.05, 2.4); crush(d, sr, 30, 0.16, 120, 1500, 0.55); crush(d, sr, 26, 0.7, 240, 1900, 0.14, 0.18); },
  hiss(d, sr, n) { const a = band(sr, 260, 1700), lo = dark(sr, 120); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (a() * 1.9 * Math.min(1, t / 0.02) + lo() * 2) * Math.exp(-t * 3.1); } weight(d, sr, 0, 190, 0.03, 1.4); crush(d, sr, 8, 0.05, 260, 1600, 0.4); },
  lock(d, sr) { weight(d, sr, 0, 160, 0.045, 2.6); crush(d, sr, 20, 0.05, 220, 2200, 0.7); weight(d, sr, 0.17, 110, 0.07, 2.6); crush(d, sr, 24, 0.1, 180, 1500, 0.5, 0.17); },
  snap(d, sr, n) { crush(d, sr, 30, 0.02, 300, 3600, 1); weight(d, sr, 0, 105, 0.12, 3.4); const a = band(sr, 140, 1100); for (let i = 0; i < n; i++) { const t = i / sr; d[i] += a() * 2.4 * Math.exp(-t * 5) * (t > 0.03 ? 1 : 0); } crush(d, sr, 40, 0.8, 180, 1800, 0.35, 0.12); weight(d, sr, 0.42, 80, 0.14, 2.6); crush(d, sr, 22, 0.2, 150, 1300, 0.5, 0.42); },
  groan(d, sr, n, T) { const lo = dark(sr, 72); let g = 0.4; for (let i = 0; i < n; i++) { const t = i / sr; if (i % 1300 === 0) g += (R(0.2, 1.3) - g) * 0.35; d[i] = lo() * 6 * g * Math.min(1, t / 0.25) * Math.min(1, (T - t) / 0.8); } let t = 0.05; while (t < T - 0.7) { weight(d, sr, t, R(110, 260), 0.02, R(0.5, 1.3)); crush(d, sr, 3, 0.02, 160, 900, R(0.15, 0.5), t); t += R(0.016, 0.075); } },
  slam(d, sr) { weight(d, sr, 0, 54, 0.3, 6); weight(d, sr, 0.01, 120, 0.09, 3); crush(d, sr, 60, 0.35, 110, 1800, 0.65); crush(d, sr, 50, 1.4, 200, 2000, 0.2, 0.25); },
  rev(d, sr, n, T) { const lo = dark(sr, 90), ex = band(sr, 70, 640); let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr, u = Math.min(1, t / 1.0), f = 9 + 17 * u * u * (3 - 2 * u) - 5 * Math.max(0, t - 1.4); ph += f / sr; const e = Math.min(1, t / 0.1) * Math.min(1, (T - t) / 0.6), p = ph % 1; d[i] = (lo() * 5 + ex() * 3 * (0.25 + Math.exp(-p * 5)) * (0.5 + 0.7 * u)) * e; } },
  dull(d, sr) { crush(d, sr, 5, 0.006, 900, 3000, 0.5); weight(d, sr, 0, 300, 0.012, 0.9); },
  bite(d, sr) { crush(d, sr, 22, 0.03, 260, 3000, 0.8); weight(d, sr, 0, 140, 0.05, 3); crush(d, sr, 14, 0.3, 300, 1500, 0.2, 0.05); },
  inhale(d, sr, n, T) { const a = band(sr, 70, 380), b = band(sr, 260, 1100), lo = dark(sr, 70); for (let i = 0; i < n; i++) { const u = i / n, k = u * u * (u < 0.94 ? 1 : (1 - u) / 0.06); d[i] = (a() * 2 + b() * 1.1 * u + lo() * 3) * k; } for (let t = 0; t < T - 0.2; t += 0.09 - 0.05 * t / T) weight(d, sr, t, 120, 0.02, 0.5 + t / T); },
  blast(d, sr, n) { weight(d, sr, 0, 44, 0.34, 6); weight(d, sr, 0.005, 96, 0.12, 3.4); const a = band(sr, 60, 520), lo = dark(sr, 80); let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += (41 - 9 * Math.min(1, t)) / sr; d[i] += (a() * 3.2 * (0.35 + Math.exp(-(p % 1) * 3)) + lo() * 5) * Math.min(1, t / 0.012) * Math.exp(-Math.max(0, t - 0.32) * 4.2); } crush(d, sr, 50, 1.2, 180, 1700, 0.22, 0.2); },
  roar(d, sr, n, T) { const w = band(sr, 90, 520); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = w() * 2.6 * Math.min(1, t / 0.35) * Math.exp(-Math.max(0, t - 0.7) * 1.1); } for (let v = 0; v < 300; v++) { const at = 0.05 + Math.random() ** 1.6 * 2.2, len = R(0.25, 0.8), f = R(110, 260), F = R(420, 980), g0 = R(0.05, 0.17) * Math.exp(-at * 0.5), m = Math.floor(len * sr), i0 = Math.floor(at * sr), k = 1 - Math.exp(-6.283 * F / sr); let ph = Math.random(), y = 0, z = 0; for (let i = 0; i < m && i0 + i < n; i++) { const u = i / m; ph += f * (1 + 0.25 * Math.sin(Math.PI * u) - 0.2 * u) / sr; y += k * (((ph % 1) - 0.5) + white() * 0.8 - y); z += k * (y - z); d[i0 + i] += z * g0 * Math.sin(Math.PI * u); } } },
};
const GAIN = { step: 1, hiss: 0.7, lock: 0.85, snap: 1.1, groan: 0.95, slam: 1.2, rev: 1, dull: 0.42, bite: 0.8, roar: 0.8, inhale: 0.8, blast: 1.25 };

export class ArenaSound {
  constructor(audio) { this.a = audio; this.buf = {}; this.voices = []; this.quiet = false; this.gone = false; this.jobs = null; }
  get ctx() { return this.a.ctx; }
  _bake() { // as soon as there is something to play on
    const sr = this.ctx.sampleRate; this.jobs = [...Object.keys(SHOT), ...Object.keys(LOOP)].map((k) => () => {
      const T = SHOT[k] || LOOP[k], n = Math.floor(T * sr), b = this.ctx.createBuffer(1, n, sr), d = b.getChannelData(0); BAKE[k](d, sr, n, T);
      if (LOOP[k]) { const f = Math.floor(sr * 0.2); for (let i = 0; i < f; i++) { const q = i / f; d[i] = d[i] * q + d[n - f + i] * (1 - q); } } else for (let i = 0, f = Math.min(600, n); i < f; i++) d[n - 1 - i] *= i / f;
      let pk = 1e-6; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] /= pk; this.buf[k] = b; });
    const next = () => { if (this.gone) return; const j = this.jobs.shift(); if (j) { j(); setTimeout(next, 24); } }; next();
  }
  // a running noise. Set level (0..1), rate and pos on it whenever you like; ref is how many metres away it is still close
  voice(kind, { level = 0, rate = 1, pos = null, ref = 26, gain = 0.5 } = {}) { const v = { kind, level, rate, pos: pos && { ...pos }, ref, gain, n: null, off: false }; this.voices.push(v); return v; }
  at(kind, pos, k = 1, rate = R(0.92, 1.08)) {
    const b = this.buf[kind], c = this.ctx, B = this.a.blasts; if (!b || !GAIN[kind] || !B || this.a.muted || this.quiet || !Number.isFinite(pos.x + pos.z + k + rate)) return; const t = c.currentTime, s = c.createBufferSource(), g = c.createGain(), pan = coarse(c.createPanner()), wet = c.createGain(); s.buffer = b; s.playbackRate.value = rate * (k > 1 ? Math.pow(k, -0.25) : 1); g.gain.value = GAIN[kind] * clamp(k, 0.05, 1.6);
    pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = kind === 'dull' || kind === 'bite' ? 30 : 22; pan.rolloffFactor = 1; pan.positionX.value = pos.x; pan.positionY.value = pos.y || 0; pan.positionZ.value = pos.z; wet.gain.value = kind === 'dull' ? 0.06 : 0.3; s.connect(g); g.connect(pan); pan.connect(B.in); pan.connect(wet); wet.connect(B.send); s.start(t); s.onended = () => { pan.disconnect(); wet.disconnect(); };
  }
  crowd(k) { if (this.people) this.people.level = 0.32 + 0.68 * clamp(k, 0, 1); }
  update() {
    if (!this.a.ready || !this.a.blasts) return; if (this.on !== this.ctx) { this.on = this.ctx; for (const v of this.voices) v.n = null; } if (!this.jobs) { this._bake(); this.people = this.voice('crowd', { level: 0.3, gain: 0.3 }); }
    const c = this.ctx, t = c.currentTime, mute = this.a.muted || this.quiet; for (const v of this.voices) {
      if (!v.n) { const b = this.buf[v.kind]; if (!b || v.off) continue; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopEnd = b.duration - 0.2; g.gain.value = 0; let to = this.a.master, pan = null; if (v.pos) { pan = coarse(c.createPanner()); pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = v.ref; pan.rolloffFactor = 1.1; pan.connect(to); to = pan; } s.connect(g); g.connect(to); s.start(t, Math.random() * 2); v.n = { s, g, pan }; }
      const n = v.n; n.g.gain.setTargetAtTime(mute ? 0 : clamp(v.level, 0, 1.5) * v.gain * 2, t, 0.09); n.s.playbackRate.setTargetAtTime(clamp(v.rate, 0.3, 3), t, 0.12); if (n.pan && v.pos) { n.pan.positionX.setTargetAtTime(v.pos.x, t, 0.05); n.pan.positionY.setTargetAtTime(v.pos.y || 0, t, 0.05); n.pan.positionZ.setTargetAtTime(v.pos.z, t, 0.05); } }
  }
  hush(on) { this.quiet = on; if (this.a.ready) this.update(); }
  dispose() { this.gone = true; for (const v of this.voices) { try { v.n?.s.stop(); v.n?.g.disconnect(); v.n?.pan?.disconnect(); } catch { /* already gone */ } } this.voices.length = 0; }
}
