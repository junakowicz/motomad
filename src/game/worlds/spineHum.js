import { shared } from '../materials.js';
import { speakers } from '../../ui/uiSound.js';

// ---------------------------------------------------------------------------
// The hum. Whatever still runs in there is under the ground and a long way off:
// felt in the seat before the ear has an opinion. Every 27 seconds the big valve
// in Marrow takes a breath, and the hum swells with it, in the hall as well.
// No note in it: four narrow bands of low noise that drift against each other,
// none in a simple ratio to the next, and a rumble under them. It is worked out
// once into a loop, so the sound thread only has to play it back.
// ---------------------------------------------------------------------------
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// where the valve is in its 27 seconds: it begins to open at 0, stands open from 3 to 4.6, and is shut at 6.4
export const beat = () => (shared.time.value + 21) % 27;
// 0 at rest .. 1 with the valve open: comes a little before it and takes its time to go
export const swell = (b) => { const t = b > 24 ? b - 27 : b; return sst(-2, 3.2, t) * sst(12, 4.4, t); };

const RATE = 8000, LONG = 19, SLOW = 200; // samples and seconds of the loop; the drifting is worked out at a slower pace
// lowpass that goes round the loop twice, so that the end runs into the start; then brought to a loudness of 1
function low(x, f, rate) { const n = x.length, a = 1 - Math.exp(-TAU * f / rate); for (let k = 0; k < 2; k++) { let y = 0; for (let i = 0; i < 2 * n; i++) { const j = i < n ? i : i - n; y += a * (x[j] - y); if (i >= n) x[j] = y; } } let e = 0; for (const v of x) e += v * v; e = Math.sqrt(n / (e + 1e-20)); for (let i = 0; i < n; i++) x[i] *= e; return x; }
const noise = (n) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; return x; };
function loop(ctx) {
  const n = RATE * LONG, buf = ctx.createBuffer(1, n, RATE), d = buf.getChannelData(0), m = SLOW * LONG, q = RATE / SLOW;
  const under = low(noise(n), 60, RATE), deep = low(under.slice(), 20, RATE), breath = low(noise(n), 210, RATE); for (let i = 0; i < n; i++) d[i] = 0.55 * (under[i] - 0.7 * deep[i]) + 0.10 * breath[i];
  for (const [f, wide, k] of [[36.7, 1.7, 0.5], [49.3, 2.6, 0.55], [63.9, 3.8, 0.42], [81.7, 6, 0.26]]) { const a = low(noise(m), wide, SLOW), b = low(noise(m), wide, SLOW), w = TAU * Math.round(f * LONG) / n, cw = Math.cos(w), sw = Math.sin(w); let c = 1, s = 0; // whole turns in the loop
    for (let i = 0; i < n; i++) { const u = i / q, j = Math.floor(u), g = u - j, j1 = (j + 1) % m; d[i] += k * ((a[j] + (a[j1] - a[j]) * g) * c + (b[j] + (b[j1] - b[j]) * g) * s); const t = c * cw - s * sw; s = s * cw + c * sw; c = t; } }
  return buf;
}

export class Hum {
  constructor(ctx, out) {
    this.ctx = ctx; this.t = -9; const s = this.src = ctx.createBufferSource(); s.buffer = loop(ctx); s.loop = true;
    this.lid = ctx.createBiquadFilter(); this.lid.type = 'lowpass'; this.lid.frequency.value = 60; this.lid.Q.value = 0.5; this.vol = ctx.createGain(); this.vol.gain.value = 0;
    s.connect(this.lid); this.lid.connect(this.vol); this.vol.connect(out); s.start();
  }
  // told again and again how loud. Left alone (a pause, a hidden page, a closed town) it goes quiet by itself
  set(v, up = 0) { const t = this.ctx.currentTime; if (t - this.t < 0.12 && t >= this.t && v > 0) return; this.t = t; const g = this.vol.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, v > 0 ? 0.3 : 0.05); if (v > 0) g.setTargetAtTime(0, t + 0.8, 0.25); this.lid.frequency.setTargetAtTime(60 + 110 * up, t, 0.4); }
  dispose() { try { this.src.stop(); } catch { /* the sound had been closed already */ } this.src.disconnect(); this.lid.disconnect(); this.vol.disconnect(); }
}

// the race: there in the rib hall, from metre a to metre b, coming and going over 90 metres. It leaves with everything else of the race's sound
export function hallHum(a, b) {
  let hum = null; return (audio, s) => { if (!audio.ready) return; hum ||= new Hum(audio.ctx, audio.master);
    const k = audio.muted ? 0 : sst(-60, 30, Math.min(s - a, b - s)); if (!k && !hum.on) return; hum.on = k > 0; const u = swell(beat()); hum.set(k * (0.026 + 0.044 * u), u); };
}
// the town: through the speakers of the menus, silent with them, a little more of it next to the valve
export function townHum(where) {
  let hum = null; return { tick() { const ctx = speakers(); if (!ctx) { hum?.set(0); return; } hum ||= new Hum(ctx, ctx.destination); const u = swell(beat()); hum.set((0.015 + 0.021 * u) * where(), u); }, dispose() { hum?.dispose(); hum = null; } };
}
