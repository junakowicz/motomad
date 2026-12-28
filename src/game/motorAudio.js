// ---------------------------------------------------------------------------
// Electric machines. Nothing fires and nothing shifts, so what tells you how
// fast you are going is a dozen parts turning together: gears, coils, bearings,
// the belt and the tyre. tools/sound/motors.mjs works them out as loops at a few
// road speeds, one set for pulling, one for rolling and one for braking on the
// motor. Here they are only played: the two nearest to the speed you are doing,
// pitched to fit, and nothing that is not heard keeps running.
// ---------------------------------------------------------------------------
import { loadPack } from './soundBank.js';
import LIST from './sfx/motors.js';

const { at: AT } = LIST, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), up = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, near = (dt, tau) => 1 - Math.exp(-dt / tau);
const LOW = 0.105; // below this what does not follow the road stands still
const clock = () => performance.now() / 1000;
// house: what the frame round the motor does to it, [Hz, Q, dB]. pull, roll, stop, road: how loud. bite: seconds until it pulls and until it lets go
// slip: how far the tyre or the muscle runs ahead under load. still: [as loud at a stand, as loud flat out], hum: its speed [idling, more by load, more by road]
// twin: a second drive beside it: how much faster, how far it wanders, how loud, how far apart they sit. climb: its pitch does not follow the road all the way (1 does), early: then what does follow it is heard sooner
// from: whose recordings it uses, if not its own. low: turned slower than they were made by that much
// steam: strokes a second flat out, how loud, how far the gears lean with each stroke, how loud the big gear is
const HOW = {
  volt: { house: [[230, 1.1, 4], [1350, 1.2, 5], [3000, 1.3, 2]], pull: 2.05, roll: 0.85, stop: 2.1, road: 1.6, bite: [0.05, 0.1], slip: 0.012, still: [0.75, 0.1], hum: [1, 0.05, 0.1] },
  fever: { house: [[140, 1.1, 5], [410, 1.3, 4]], pull: 1.74, roll: 0.75, stop: 1.8, road: 1.5, bite: [0.07, 0.16], slip: 0.012, still: [0.75, 0.1], hum: [1, 0.04, 0.1] },
  tissue: { house: [[76, 0.9, 5], [5000, 0.4, -6]], pull: 1.4, roll: 0.85, stop: 1.7, road: 1.8, bite: [0.16, 0.2], slip: 0.02, still: [0.5, 0.1], hum: [0.8, 0.3, 0.3], steam: [20.8, 0.95, 0.14, 1.28] },
  milk: { from: 'tissue', low: 0.74, house: [[58, 1, 2], [310, 1.5, 7], [980, 1.3, 7], [5200, 0.4, -7]], pull: 1.05, roll: 0.95, stop: 1.5, road: 1.8, bite: [0.24, 0.3], slip: 0.034, still: [0.6, 0.12], hum: [0.66, 0.26, 0.26], steam: [15.6, 1.2, 0.24, 1.5] }, // the older one: fewer, longer strokes, slack in its gears, and more air about the bones
  nature: { house: [[360, 1.2, 4], [820, 1.4, 3]], pull: 2.05, roll: 1.1, stop: 1.9, road: 1.7, bite: [0.12, 0.24], slip: 0.01, still: [0.75, 0], hum: [1.01, 0.04, 0], climb: 0.18, early: 1.1, twin: [1.03, 0.012, 1, 0.35] },
  ten: { house: [[140, 1.3, 3], [2300, 1.4, 3]], pull: 3.6, roll: 1.4, stop: 3, road: 1.6, bite: [0.03, 0.05], slip: 0.006, still: [0.75, 0.1], hum: [1, 0, 0], twin: [1.004, 0.0025, 0.62, 0.22] },
};

const loop = (ctx, buffer, out, rate = 1) => { const src = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = 0; src.buffer = buffer; src.loop = true; src.playbackRate.value = rate; src.connect(g); g.connect(out); src.onended = () => g.disconnect(); src.start(ctx.currentTime, Math.random() * buffer.duration); return { src, g, quiet: 0 }; };

// one thing recorded at several speeds. The step from one to the next is short: while both sound, the same line in both can cancel
class Deck {
  constructor(ctx, bufs, at, out) { this.ctx = ctx; this.bufs = bufs; this.at = at; this.lg = at.map(Math.log); this.out = out; this.on = at.map(() => null); }
  play(v, rate, vol, dt, climb = 1) {
    const { ctx, lg } = this, t = ctx.currentTime, x = Math.log(Math.max(v, 1e-3)), n = lg.length;
    for (let i = 0; i < n; i++) {
      const k = i && x < lg[i] ? (x - lg[i - 1]) / (lg[i] - lg[i - 1]) : i < n - 1 && x > lg[i] ? (lg[i + 1] - x) / (lg[i + 1] - lg[i]) : 1, g = vol * Math.sin(clamp(k * 2.4 - 0.7, 0, 1) * Math.PI / 2), r = clamp(rate * (climb === 1 ? v / this.at[i] : (Math.max(v, LOW) / this.at[i]) ** climb), 0.04, 3);
      let s = this.on[i]; if (g > 2e-3) { s ||= this.on[i] = loop(ctx, this.bufs[i], this.out, r); s.quiet = 0; } if (!s) continue;
      s.src.playbackRate.setTargetAtTime(r, t, 0.03); s.g.gain.setTargetAtTime(g > 2e-3 ? g : 0, t, 0.04); if (g <= 2e-3 && (s.quiet += dt) > 0.5) { s.src.stop(); this.on[i] = null; }
    }
  }
}

// until its sounds have arrived, and if they never do: coils and gears out of plain waves
class Plain {
  constructor(ctx, out, pitch) { this.ctx = ctx; this.pitch = pitch; this.g = ctx.createGain(); this.g.gain.value = 0; this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 0.5; this.lp.connect(this.g); this.g.connect(out); this.o = [[1, 0.5], [1.507, 0.3], [7.8, 0.26], [7.9, 0.24]].map(([k, v]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; g.gain.value = v; o.connect(g); g.connect(this.lp); o.start(); return { o, k }; }); }
  set(v, load, vol) { const t = this.ctx.currentTime, f = (22 + v * 134) * this.pitch * (1 + (Math.random() - 0.5) * 0.012); for (const { o, k } of this.o) o.frequency.setTargetAtTime(f * k, t, 0.05); this.lp.frequency.setTargetAtTime(160 + v * 1500 + load * (300 + v * 900), t, 0.08); this.g.gain.setTargetAtTime(vol * Math.min(1, v * 7) * (0.35 + 0.63 * v) * (0.7 + 0.3 * load), t, 0.08); }
  stop() { const t = this.ctx.currentTime; this.g.gain.cancelScheduledValues(t); this.g.gain.setTargetAtTime(0, t, 0.3); this.o.forEach(({ o }, i) => { o.stop(t + 2); if (!i) o.onended = () => this.g.disconnect(); }); }
}

export class MotorAudio {
  constructor(ctx, out, { motor = 'volt', pitch = 1 } = {}) {
    this.ctx = ctx; this.out = out; this.how = HOW[motor] || HOW.volt; this.plain = new Plain(ctx, out, pitch); this.v = this.load = this.back = this.slow = this.drift = this.roam = this.roll = this.fade = this.gust = 0; this.last = clock();
    const from = this.how.from || motor; loadPack(ctx, 'mot-' + from, LIST['mot-' + from]).then((p) => { if (p && ctx.state !== 'closed') this.wake(p); });
  }
  wake(P) {
    const { ctx, how: H } = this, bufs = (k) => AT[k].map((_, i) => P[k + i]), pan = (x, to) => { if (!x || !ctx.createStereoPanner) return to; const p = ctx.createStereoPanner(); p.pan.value = x; p.connect(to); return p; };
    this.all = ctx.createGain(); this.all.connect(this.out); this.body = ctx.createGain(); let n = this.body; for (const [f, q, db] of H.house) { const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = db; n.connect(b); n = b; } n.connect(this.all);
    const w = H.twin?.[3] || 0; this.drives = (H.twin ? [-w, w] : [0]).map((x) => { const to = pan(x, this.body); return ['p', 'c', 'r'].map((k) => new Deck(ctx, bufs(k), AT[k], to)); });
    this.road = [-0.6, 0.6].map((x) => new Deck(ctx, bufs('m'), AT.m, pan(x, this.all))); this.hum = (H.twin ? [1, H.twin[0]] : [1]).map((q) => ({ q, ...loop(ctx, P.still, this.all) })); if (H.steam) this.breathe(P, H.steam); this.P = P; this.plain.stop();
  }

  // steam: one long breath, opened and shut by a second, silent loop that holds nothing but the shape of the strokes. That one turns with the road, so a stroke is never heard twice
  breathe(P, [hz]) {
    const { ctx } = this, N = 32, R = 8000, n = Math.round(N / hz * R), shape = ctx.createBuffer(1, n, R), a = shape.getChannelData(0), size = Array.from({ length: N }, () => 0.84 + 0.32 * Math.random()), late = size.map(() => 0.12 * Math.random());
    for (let i = 0; i < n; i++) { const x = i / n * N, k = Math.floor(x); let y = 0; for (const j of [k - 1, k]) { const q = (j + N) % N, f = x - j - late[q], u = clamp(f / 0.24, 0, 1); y += size[q] * u * u * (3 - 2 * u) * Math.exp(-Math.max(0, f - 0.24) * 4); } a[i] = y; }
    this.mesh = loop(ctx, P.mesh, this.body); this.puff = loop(ctx, P.steam, this.all); const gate = ctx.createGain(); gate.gain.value = 0.2; this.puff.g.disconnect(); this.puff.g.connect(gate); gate.connect(this.all);
    this.beat = ctx.createBufferSource(); this.beat.buffer = shape; this.beat.loop = true; this.beat.playbackRate.value = 0.1; this.beat.connect(gate.gain); this.lean = ctx.createGain(); this.lean.gain.value = 0; this.beat.connect(this.lean); this.lean.connect(this.body.gain); this.beat.start();
  }

  // v: 0..1 of flat out. gas 0..1. rolling: the wheels turn, on the grid it only leans on the brake. vol 0 is silence
  set(v, gas, vol = 1, rolling = true) {
    const { ctx, how: H } = this, now = clock(), dt = clamp(now - this.last, 1e-3, 0.1), t = ctx.currentTime; this.last = now; v = clamp(+v || 0, 0, 1.2); gas = clamp(+gas || 0, 0, 1);
    // nobody tells it about the brake lever: it feels the road slowing it
    this.slow += ((this.v - v) / dt - this.slow) * near(dt, 0.07); this.v = v;
    this.load += (gas - this.load) * near(dt, H.bite[gas > this.load ? 0 : 1]); this.back += ((gas < 0.1 ? up(this.slow, 0.13, 0.24) : 0) - this.back) * near(dt, 0.09); this.roll += ((rolling ? 1 : 0) - this.roll) * near(dt, 0.15);
    const L = this.load, R = this.back; if (!this.P) { this.plain.set(v, L, vol); return; }
    if (!this.up && vol > 0) { this.up = true; if (v < 0.02) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = this.P.wake; g.gain.value = 0.75; s.connect(g); g.connect(this.all); s.onended = () => g.disconnect(); s.start(); } } // the contactor falls in, once
    this.drift = this.drift * 0.95 + (Math.random() - 0.5) * 0.0016; this.roam = clamp(this.roam + (Math.random() - 0.5) * 1.6 * Math.sqrt(dt) - this.roam * dt * 0.8, -1, 1); this.gust = clamp(this.gust + (Math.random() - 0.5) * 3 * Math.sqrt(dt) - this.gust * dt * 2.2, -1, 1); this.fade += (vol - this.fade) * near(dt, 0.12);
    const on = this.fade < 1e-3 && !vol ? 0 : this.fade, go = Math.min(1, v * 14) * on, rate = (H.low || 1) * (1 + H.slip * (L - R)) * (1 + this.drift), pull = Math.sin(L * Math.PI / 2), rest = Math.cos(L * Math.PI / 2), stop = Math.sin(R * Math.PI / 2) * rest, roll = Math.cos(R * Math.PI / 2) * rest, k = 0.75 * v ** 0.35 + 0.25 * v ** 2.5;
    this.drives.forEach((D, i) => { const r = i ? rate * (H.twin[0] + H.twin[1] * this.roam) : rate, g = i ? go * H.twin[2] : go; D[0].play(v, r, g * H.pull * k * pull, dt, H.climb); D[1].play(v, r, g * H.roll * k * roll, dt, H.climb); D[2].play(v, r, g * H.stop * (0.3 + 0.7 * v ** 0.5) * stop, dt, H.climb); });
    const road = on * this.roll * H.road * v ** (H.early || 2.2) * (0.85 + 0.15 * L) * (1 + 0.22 * this.gust); this.road.forEach((d, i) => d.play(v, i ? 1.013 : 1, road, dt));
    // where the same hum also pulls (climb), this one hands over to it
    const hum = (H.hum[0] + H.hum[1] * Math.max(L, 0.6 * R) + H.hum[2] * v) * (H.climb ? (Math.max(v, LOW) / LOW) ** H.climb : 1), idle = on * (H.still[0] + (H.still[1] - H.still[0]) * Math.max(v, 0)) * (0.8 + 0.5 * L) * (H.climb ? 1 - 0.35 * go * pull : 1) / Math.sqrt(this.hum.length); for (const h of this.hum) { h.src.playbackRate.setTargetAtTime(hum * h.q, t, 0.12); h.g.gain.setTargetAtTime(idle, t, 0.08); }
    if (this.puff) { this.beat.playbackRate.setTargetAtTime(Math.max(v, 0.1) * rate, t, 0.08); this.puff.src.playbackRate.setTargetAtTime(0.85 + 0.3 * v, t, 0.1); this.puff.g.gain.setTargetAtTime(on * H.steam[1] * (0.24 + 0.7 * k) * (0.28 + 0.72 * pull + 0.4 * stop) * Math.min(1, 0.35 + v * 5), t, 0.05); this.lean.gain.setTargetAtTime(H.steam[2] * pull, t, 0.1);
      this.mesh.src.playbackRate.setTargetAtTime(Math.max(0.05, v * rate), t, 0.03); this.mesh.g.gain.setTargetAtTime(go * H.steam[3] * k * up(v, 0.12, 0.22) * (0.45 + 0.55 * pull + 0.25 * stop), t, 0.05); }
  }
}

// a rival's: one loop, heard from outside. Higher while it comes, lower once it is past, and only its low end from far away
export function rivalMotor(ctx, out) {
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4; lp.connect(out); let far = null, asked = false, s = null, what = '', plain = null, was = null, last = clock(), way = 0, air = 0;
  return (v, vol, { motor = 'volt', pitch = 1 } = {}, d = 20) => {
    const t = ctx.currentTime, now = clock(), dt = clamp(now - last, 1e-3, 0.1); last = now; if (!vol && !s && !plain) return; v = clamp(+v || 0, 0, 1.2); d = Number.isFinite(d) ? d : 999;
    if (!asked) { asked = true; loadPack(ctx, 'mot-far', LIST['mot-far']).then((p) => { far = p; }); }
    const go = was === null ? 0 : (d - was) / dt; was = d; way += ((Math.abs(go) > 130 ? 0 : go) - way) * near(dt, 0.12); const shift = 343 / (343 + clamp(way, -80, 80)) * (1 + 0.006 * air), g = vol * Math.min(1, v * 9) * (0.35 + 0.65 * v) * (1 + 0.2 * (air = clamp(air + (Math.random() - 0.5) * 3.2 * Math.sqrt(dt) - air * dt * 2.4, -1, 1))); // the air between you and it is never still
    if (!far) { (plain ||= new Plain(ctx, lp, pitch)).set(v * shift, 0.7, g * 0.6); return; } if (plain) { plain.stop(); plain = null; }
    if (s && (what !== motor || (!vol && (s.quiet += dt) > 1.5))) { s.g.gain.setTargetAtTime(0, t, 0.05); s.src.stop(t + 0.4); s = null; if (!vol) return; } if (!s) { s = loop(ctx, far[HOW[motor]?.from || motor], lp); what = motor; } if (vol) s.quiet = 0;
    s.src.playbackRate.setTargetAtTime(clamp((v / AT.far) ** (HOW[motor]?.climb || 1) * (HOW[motor]?.low || 1) * shift, 0.05, 2.5), t, 0.05); s.g.gain.setTargetAtTime(g * 1.5, t, 0.1); lp.frequency.setTargetAtTime(clamp(11000 / (1 + (d / 38) ** 1.5), 500, 11000), t, 0.1);
  };
}
