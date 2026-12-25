import { crush, weight } from './crashAudio.js';
import { coarse } from './soundLoad.js';

// ---------------------------------------------------------------------------
// Voices of the slow disasters: they start before you can see what is wrong
// and travel with the thing that makes them.
//   groan   steel and concrete under a load: it slips, holds, slips again
//   wood    a trunk: creaks that quicken, fibres, then the split
//   slide   a hillside: ground roar, then rock on rock, thickening
//   arc     a broken power line: a torn buzz, gone in a third of a second
//   train   wheels over joints on a bed of weight, and a horn at the start
//   wind    the twister: a dark roar that comes round and round
// Dead blows and dark noise only. Nothing rings, and nothing trickles: every
// bed is kept under a few hundred hertz or it turns into running water.
// ---------------------------------------------------------------------------
const R = (a, b) => a + Math.random() * (b - a), white = () => Math.random() * 2 - 1, LEN = { groan: 4.6, wood: 4.4, slide: 5, arc: 0.4, train: 6.4, wind: 5 }, LOOP = { train: 1, wind: 1 };
const dark = (sr, hz) => { const k = 1 - Math.exp(-6.283 * hz / sr); let a = 0, b = 0, c = 0; return () => { a += k * (white() - a); b += k * (a - b); c += 0.0025 * (b - c); return b - c; }; };

// stick and slip: small dead tugs, never two the same distance apart, or it becomes a note
function slips(d, sr, from, to, gap, lo, hi, g, cut) { const k = 1 - Math.exp(-6.283 * cut / sr), n = Math.floor(0.03 * sr); for (let t = from; t < to;) { const u = (t - from) / (to - from), f = lo + (hi - lo) * Math.random(), a = g(u) * R(0.4, 1), kk = 1 - Math.exp(-6.283 * f / sr), i0 = Math.floor(t * sr); let y = 0, z = 0; for (let i = 0; i < n && i0 + i < d.length; i++) { y += kk * (white() - y); z += k * (y - z); d[i0 + i] += z * a * Math.min(1, i / (0.0015 * sr)) * Math.exp(-i / (0.006 * sr)) / Math.sqrt(kk); } t += gap(u) * R(0.45, 1.6); } }

const BAKE = {
  groan(d, sr, n) {
    const lo = dark(sr, 70); let g = 0.4; for (let i = 0; i < n; i++) { const t = i / sr; if (i % 1400 === 0) g += (R(0.15, 1.3) - g) * 0.35; d[i] = lo() * 7 * g * Math.min(1, t / 0.4) * Math.min(1, (LEN.groan - t) / 0.9); }
    for (const [a, b, q] of [[0.05, 1.1, 0.8], [1.3, 2.0, 0.7], [2.15, 4.2, 1]]) slips(d, sr, a, b, (u) => 0.026 - 0.012 * u, 130, 520, (u) => 2.2 * q * Math.sin(Math.PI * Math.min(0.98, u + 0.06)), 800);
    for (let k = 0; k < 12; k++) crush(d, sr, 9, 0.02, 220, 1900, R(0.2, 0.7), R(0.1, 4)); // bars going one by one
  },
  wood(d, sr, n) {
    const lo = dark(sr, 90); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = lo() * 3.4 * Math.min(1, t / 1.2) * Math.min(1, (LEN.wood - t) / 0.8); }
    for (const [a, b] of [[0.02, 0.5], [0.8, 1.35], [1.6, 2.6]]) slips(d, sr, a, b, (u) => 0.04 - 0.024 * u, 260, 1300, (u) => 0.5 + 0.7 * u, 1900);
    for (let k = 0; k < 9; k++) crush(d, sr, 5, 0.012, 260, 2600, R(0.3, 0.7), 0.3 + k * 0.3 + R(-0.1, 0.1)); weight(d, sr, 0.52, 190, 0.05, 1.6); weight(d, sr, 1.4, 190, 0.05, 2); weight(d, sr, 2.6, 150, 0.09, 3); crush(d, sr, 46, 0.3, 220, 3000, 0.6, 2.6); // the last fibres
  },
  slide(d, sr, n) {
    const lo = dark(sr, 95), mid = dark(sr, 260); let g = 0.6; for (let i = 0; i < n; i++) { const t = i / sr; if (i % 900 === 0) g += (R(0.35, 1.2) - g) * 0.3; d[i] = (lo() * 7 + mid() * 1.5) * g * Math.min(1, t / 0.7) * Math.min(1, (LEN.slide - t) / 1.6); }
    for (let k = 0; k < 70; k++) { const at = 0.3 + Math.pow(Math.random(), 0.8) * 3.6, big = Math.random(); crush(d, sr, 5, 0.02, 90 + 120 * (1 - big), 900, R(0.12, 0.34) * (0.5 + big), at); if (big > 0.8) weight(d, sr, at, 110, 0.06, 0.8); }
  },
  arc(d, sr, n) { let on = 0, y = 0, hp = 0; const buzz = R(92, 108); for (let i = 0; i < n; i++) { const t = i / sr; if (i % 260 === 0) on = Math.random() < 0.72 * Math.exp(-t * 4) ? R(0.4, 1) : 0; const gate = Math.pow(Math.abs(Math.sin(Math.PI * buzz * t)), 6); y += 0.5 * (white() - y); hp += 0.06 * (y - hp); d[i] = Math.tanh((y - hp) * 5 * on * (0.2 + gate)) * Math.min(1, t / 0.001) * Math.exp(-t * 5); } },
  train(d, sr, n) {
    const lo = dark(sr, 80), mid = dark(sr, 330); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = lo() * 6.5 * (0.8 + 0.2 * Math.sin(6.283 * 5 * t / LEN.train * 3)) + mid() * 1.7; }
    const beat = LEN.train / 13; for (let k = 0; k < 13; k++) for (const q of [0, 0.1]) { weight(d, sr, k * beat + q + 0.004, 150, 0.03, 1.4); crush(d, sr, 7, 0.012, 170, 1300, 0.42, k * beat + q); } // two wheels, one joint
  },
  wind(d, sr, n) { const lo = dark(sr, 120), mid = dark(sr, 300); for (let i = 0; i < n; i++) { const t = i / sr, a = 6.283 * t / LEN.wind; d[i] = lo() * 6 * (0.75 + 0.25 * Math.sin(a * 6)) + mid() * 2.6 * (0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(a * 6 + 1), 2)); } for (let k = 0; k < 12; k++) crush(d, sr, 5, 0.03, 160, 1100, R(0.08, 0.22), R(0.1, 4.7)); },
};

const bake = (B, kind) => {
  const c = B.ctx, sr = c.sampleRate, n = Math.floor(LEN[kind] * sr), buf = c.createBuffer(1, n, sr), d = buf.getChannelData(0); BAKE[kind](d, sr, n);
  if (LOOP[kind]) { const f = Math.floor(sr * 0.2); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[n - f + i] * (1 - k); } } // the seam
  let pk = 1e-6; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] /= pk; return buf;
};
export const disasterJobs = (B) => Object.keys(BAKE).map((k) => () => { B.buf[k] = bake(B, k); });

export function disasterVoice(B, pos, kind) {
  const c = B.ctx, buf = B.buf[kind]; if (!buf) return null; const t = c.currentTime, loop = !!LOOP[kind], s = c.createBufferSource(), g = c.createGain(), pan = coarse(c.createPanner()), wet = c.createGain(); s.buffer = buf; s.loop = loop; if (loop) s.loopEnd = buf.duration - 0.2;
  pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = kind === 'arc' ? 16 : 34; pan.rolloffFactor = 1; pan.positionX.value = pos.x; pan.positionY.value = pos.y; pan.positionZ.value = pos.z; wet.gain.value = 0.35;
  s.connect(g); g.connect(pan); pan.connect(B.in); pan.connect(wet); wet.connect(B.send); const lvl = { groan: 1.25, wood: 1.25, slide: 1.25, arc: 1.3, train: 1.2, wind: 1.15 }[kind];
  g.gain.setValueAtTime(loop ? 0.001 : lvl, t); if (loop) g.gain.setTargetAtTime(lvl, t, 0.35); s.playbackRate.value = kind === 'arc' ? R(0.8, 1.25) : 1; s.start(t); s.onended = () => { pan.disconnect(); wet.disconnect(); };
  if (kind === 'train') horn(B, pan, t);
  let off = false; const stop = () => { if (off) return; off = true; const n = c.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, 0.4); s.stop(n + 2.2); }; if (loop) setTimeout(stop, 24000); // never left running
  return { move(p) { if (off) return; const n = c.currentTime; pan.positionX.setTargetAtTime(p.x, n, 0.05); pan.positionY.setTargetAtTime(p.y, n, 0.05); pan.positionZ.setTargetAtTime(p.z, n, 0.05); }, stop };
}

// three reeds that do not agree, blown hard: one long, one longer
function horn(B, to, t) {
  const c = B.ctx, f = c.createBiquadFilter(), sh = c.createWaveShaper(), g = c.createGain(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 2.4); sh.curve = cv; f.type = 'lowpass'; f.frequency.value = 1150; f.Q.value = 0.4; sh.connect(f); f.connect(g); g.connect(to); g.gain.value = 0;
  for (const [at, len] of [[0.05, 0.55], [0.85, 1.5]]) { g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(0.4, t + at + 0.09); g.gain.setValueAtTime(0.4, t + at + len); g.gain.linearRampToValueAtTime(0, t + at + len + 0.22); }
  for (const hz of [146, 185, 220.5]) { const o = c.createOscillator(), a = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz * 0.97, t); o.frequency.setTargetAtTime(hz * R(0.994, 1.006), t, 0.12); a.gain.value = 0.3; o.connect(a); a.connect(sh); o.start(t); o.stop(t + 2.8); }
}
