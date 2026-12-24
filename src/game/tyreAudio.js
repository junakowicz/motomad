// ---------------------------------------------------------------------------
// Tyre noise. Rubber that slips does not hiss, it grabs and lets go hundreds
// of times a second: that is the squeal. Its patches are close in pitch and
// always slipping, so they grate; spaced apart they would sing like a glass.
// Under it the tread scrubs (low, rough). Gravel is dry stones
// thrown and crushed: noise only, in lumps, since pure clicks in a steady flow
// are what running water is made of; a wet road just rips. Four loops, baked once.
// ---------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function bake(ctx, secs, fill) { // render past the end and fold it over the start: no seam
  const sr = ctx.sampleRate, n = Math.floor(secs * sr), x = Math.floor(0.12 * sr), a = new Float32Array(n + x); fill(a, sr);
  const b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let e = 0;
  for (let i = 0; i < n; i++) { const k = i < x ? i / x : 1; d[i] = i < x ? a[i] * Math.sqrt(k) + a[n + i] * Math.sqrt(1 - k) : a[i]; e += d[i] * d[i]; }
  e = 0.2 / Math.sqrt(e / n); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * e); return b; // all loops equally loud
}
const drift = (sr, hz) => { let y = 0, z = 0; const k = 1 - Math.exp(-6.283 * hz / sr), g = Math.sqrt(1 / k); return () => { y += k * (Math.random() * 2 - 1 - y); z += k * (y - z); return z * g * 2; }; }; // slow wander, about -1..1
export const band = (sr, f, q) => { const w = 6.283 * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (x) => { const y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
const white = () => Math.random() * 2 - 1;

const LOOPS = {
  squeal: (a, sr) => { // four patches of rubber fighting over one ragged note
    const all = drift(sr, 5), jud = drift(sr, 30); let jp = 0; const V = [[735, 1], [768, 0.9], [823, 0.7], [1490, 0.3]].map(([f, g]) => ({ f, g, p: Math.random(), w: drift(sr, 6), j: drift(sr, 160), am: drift(sr, 11), fl: drift(sr, 38) })), air = band(sr, 2100, 0.7), body = band(sr, 1050, 0.8);
    for (let i = 0; i < a.length; i++) {
      const A = all(); jp += 74 * (1 + 0.5 * jud()) / sr; jp -= Math.floor(jp); const grab = 0.3 + 0.7 * Math.pow(1 - jp, 1.6); // grab, tear, grab
      let s = 0; for (const v of V) { v.p += v.f * (1 + 0.09 * A + 0.035 * v.w() + 0.075 * v.j()) / sr; v.p -= Math.floor(v.p); const saw = 2 * v.p - 1, edge = Math.sin(6.283 * v.p); s += v.g * (0.8 * saw + 0.25 * edge) * clamp(0.62 + 0.55 * v.am() + 0.3 * v.fl(), 0.04, 1.4); }
      const n = white(); a[i] = (s * 0.55 + body(n + s * 0.5) * 1.5 + air(n) * 0.8) * grab;
    }
  },
  scrub: (a, sr) => { // tread blocks chattering
    const lo = band(sr, 240, 0.8), mid = band(sr, 620, 0.9), hi = band(sr, 1500, 0.8), w = drift(sr, 9), j = drift(sr, 24); let p = 0;
    for (let i = 0; i < a.length; i++) { p += 58 * (1 + 0.35 * j()) / sr; p -= Math.floor(p); const g = (0.45 + 0.55 * Math.pow(1 - p, 2.2)) * clamp(0.8 + 0.4 * w(), 0.2, 1.3), n = white(); a[i] = (lo(n) * 1.5 + mid(n) * 1.1 + hi(n) * 0.35) * g; }
  },
  grit: (a, sr) => { // the wheel thumping over lumps, and the stones each lump lets go
    const lo = band(sr, 120, 0.8), mid = band(sr, 420, 0.7), up = band(sr, 1300, 0.6), env = new Float32Array(a.length); let p = 1, f = 20, amp = 1;
    for (let i = 0; i < a.length; i++) { p += f / sr; if (p >= 1) { p = 0; f = 11 + Math.random() * 24; amp = 0.25 + Math.pow(Math.random(), 1.5) * 1.1; } env[i] = amp * (0.12 + Math.min(1, p * 14) * Math.pow(1 - p, 1.8)); const n = white(); a[i] = (lo(n) * 1.9 + mid(n) * 1.1 + up(n) * 0.3) * env[i]; }
    for (let k = 0, N = Math.floor(a.length / sr * 330); k < N; k++) { const at = Math.floor(Math.random() * (a.length - 900)), g = Math.pow(Math.random(), 3) * 1.8 * (0.15 + env[at]), d = (0.0007 + Math.pow(Math.random(), 2) * 0.004) * sr, c = 0.1 + Math.random() * 0.35; let y = 0, z = 0; for (let j = 0, L = Math.min(880, Math.floor(d * 5)); j < L; j++) { y += c * (white() - y); z += 0.04 * (y - z); a[at + j] += (y - z) * Math.exp(-j / d) * g * 1.6; } }
  },
  hiss: (a, sr) => { const h = band(sr, 3400, 0.5), m = band(sr, 1200, 0.7), w = drift(sr, 12); for (let i = 0; i < a.length; i++) { const n = white(); a[i] = (h(n) + m(n) * 0.5) * clamp(0.8 + 0.35 * w(), 0.2, 1.3); } },
};

class Voice {
  constructor(ctx, bufs, out) {
    this.ctx = ctx; this.g = {}; this.src = {}; this.out = out;
    for (const k in bufs) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = bufs[k]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(out); s.start(0, Math.random() * bufs[k].duration); this.g[k] = g; this.src[k] = s; }
  }
  set(m, rate) { const t = this.ctx.currentTime; for (const k in this.g) { const v = m[k] || 0; if (v || this.live) this.g[k].gain.setTargetAtTime(v, t, 0.022); this.src[k].playbackRate.setTargetAtTime(k === 'squeal' ? rate : 0.85 + 0.15 * rate, t, 0.05); } this.live = Object.values(m).some((v) => v > 0); }
}

// how a slipping tyre sounds: B is a reading from skid.js
export function mix(B, dirt, wet) {
  if (!B || !(B.v > 0.4) || B.air) return {};
  const go = sm(B.v, 0.5, 7), fast = clamp(B.v / 45, 0, 1);
  const k = Math.max(B.rear, B.front * 0.9);
  if (!B.on) return { grit: 0.2 * sm(B.v, 3, 25) + 0.6 * k * go, scrub: 0.2 * k * go };
  if (dirt) return { grit: (0.75 * k + 0.1 * B.corner) * go, scrub: 0.25 * k * go };
  if (wet) return { hiss: (0.5 * k + 0.12 * B.corner) * go, scrub: 0.28 * k * go, squeal: 0.1 * sm(k, 0.6, 1) * go };
  return { squeal: 0.62 * sm(k, 0.12, 0.9) * go * (1 - 0.15 * fast), scrub: (0.4 * k + 0.12 * B.corner) * go };
}

export class TyreAudio {
  constructor(ctx, out, makePanner) { this.ctx = ctx; this.out = out; this.makePanner = makePanner; this.bufs = {}; for (const k in LOOPS) this.bufs[k] = bake(ctx, k === 'squeal' ? 3.1 : 2.3, LOOPS[k]); this.bus = ctx.createGain(); this.bus.gain.value = 1.25; this.bus.connect(out); this.me = new Voice(ctx, this.bufs, this.bus); this.near = []; }
  pitch(B) { return 0.84 + 0.26 * clamp(B.v / 50, 0, 1) - 0.1 * (B.lock || 0) + (B.off ??= Math.random() * 0.12 - 0.06); } // no two bikes on one note
  // bikes[0] is the player, the rest are placed in the world; the three
  // loudest rivals within earshot get a voice
  update(bikes, { dirt, wet, muted, cam, place }) {
    const me = bikes[0]; this.me.set(muted || !me ? {} : mix(me, dirt, wet), me ? this.pitch(me) : 1);
    if (this.near.length < 3 && this.makePanner) while (this.near.length < 3) { const p = this.makePanner(0, 0, 0); p.connect(this.bus); this.near.push({ p, v: new Voice(this.ctx, this.bufs, p), b: null }); }
    const L = []; for (let i = 1; i < bikes.length; i++) { const B = bikes[i]; if (!B || !B.live) continue; const d = Math.hypot(B.x - cam.x, B.z - cam.z), k = Math.max(B.rear, B.front) / (1 + d * 0.05); if (d < 90 && k > 0.03) L.push([k, B]); }
    L.sort((a, b) => b[0] - a[0]); const want = L.slice(0, this.near.length).map((x) => x[1]);
    for (const n of this.near) if (n.b && !want.includes(n.b)) { n.v.set({}, 1); n.b = null; }
    for (const B of want) { let n = this.near.find((x) => x.b === B), fresh = false; if (!n) { n = this.near.find((x) => !x.b); if (!n) continue; n.b = B; fresh = true; } place(n.p, B.x, B.y + 0.3, B.z, fresh); n.v.set(muted ? {} : mix(B, dirt, wet), this.pitch(B)); }
  }
  quiet() { this.me.set({}, 1); for (const n of this.near) { n.v.set({}, 1); n.b = null; } }
}
