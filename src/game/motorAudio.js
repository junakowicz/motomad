// ---------------------------------------------------------------------------
// Electric machines. Nothing fires and nothing shifts, so the only thing that
// can tell you how fast you are going is the whine: straight-cut reduction
// gears that climb with the wheel from a growl to a howl. It has to sound like
// metal under load, never like a held flute note: every tone is a pair of saws
// that rub against each other, wandering a little, with air tearing round the
// rotor in the same band and the whole thing fluttering once a wheel turn.
// ---------------------------------------------------------------------------
const SAG = 0.975; // a motor being driven by the road sings slightly flat
// What sets one machine apart from the next. sag: how flat it runs with nothing to pull (a muscle goes slack);
// beat: what chops it, times a second at a standstill and how many more flat out; deep: how much of the sound that
// takes away, slow and fast; hard: under load it takes more; steps: chopped square, else it swells;
// bend: cents the pitch is pulled up with every beat, slow and fast; own: how much the second voice wanders by itself; air: how much of it is wind
const CALM = { sag: SAG, beat: [2, 34], deep: [0.3, 0.18], hard: 0, steps: false, wide: 0.4, own: 0, take: 0.12, bend: [0, 0], air: 1 };
const chop = (ctx, steps) => { const o = ctx.createOscillator(); if (steps) o.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(8), new Float32Array([0, 1.2, 0, 0.36, 0, 0.17, 0, 0.07]), { disableNormalization: true })); return o; };

export class MotorAudio {
  // pitch: how big the motor is. apart: how far the pair is off, 1.03 is two motors
  constructor(ctx, out, noise, { pitch = 1, apart = 1.011, motor = null } = {}) {
    const how = (this.how = { ...CALM, ...motor }); this.ctx = ctx; this.pitch = pitch; this.apart = apart; this.load = 0; this.drift = 0; this.roam = 0;
    const node = (k, o) => { const n = ctx['create' + k](); for (const p in o) { if (typeof o[p] === 'string') n[p] = o[p]; else n[p].value = o[p]; } return n; };
    const chain = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[0]; };
    this.g = node('Gain', { gain: 0 }); this.lp = node('BiquadFilter', { type: 'lowpass', frequency: 900, Q: 0.5 }); this.wob = node('Gain', { gain: 1 });
    chain(this.wob, this.lp, this.g, out);
    this.saws = [-how.wide, how.wide].map((pan) => {
      const o = node('Oscillator', { type: 'sawtooth' }), bp = node('BiquadFilter', { type: 'bandpass', Q: 1.1 }), p = ctx.createStereoPanner ? node('StereoPanner', { pan }) : node('Gain', { gain: 1 });
      chain(o, bp, p, this.wob); o.start(); return { o, bp };
    });
    // the inverter, a thin edge on top that only bites with the throttle open
    this.edge = node('Oscillator', { type: 'sawtooth' }); this.edgeBp = node('BiquadFilter', { type: 'bandpass', Q: 1.6 }); this.edgeG = node('Gain', { gain: 0 });
    chain(this.edge, this.edgeBp, this.edgeG, this.wob); this.edge.start();
    this.air = node('BiquadFilter', { type: 'bandpass', Q: 2.4 }); this.airG = node('Gain', { gain: 0 });
    const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; chain(n, this.air, this.airG, this.wob); n.start();
    // no gear is cut true: once a turn it bites harder
    this.turn = chop(ctx, how.steps); this.turn.frequency.value = 3; this.turnG = node('Gain', { gain: 0 }); chain(this.turn, this.turnG); this.turnG.connect(this.wob.gain); this.bend = node('Gain', { gain: 0 }); this.turn.connect(this.bend); if (how.bend[0]) this.saws.forEach(({ o }) => this.bend.connect(o.detune)); this.turn.start();
  }

  // v: road speed 0..1 of flat out. gas 0..1. vol scales the lot, 0 is silence
  set(v, gas, vol = 1) {
    const t = this.ctx.currentTime, to = (p, x, k = 0.05) => p.setTargetAtTime(x, t, k);
    const H = this.how; this.load += (gas - this.load) * H.take; const L = this.load, wake = Math.min(1, v * 7);
    this.drift = this.drift * 0.94 + (Math.random() - 0.5) * 0.0022;
    const f = (125 + v * 1090) * this.pitch * (H.sag + (1 - H.sag) * L) * (1 + this.drift); this.roam = this.roam * 0.97 + (Math.random() - 0.5) * 0.004 * H.own;
    this.saws.forEach(({ o, bp }, i) => { const q = f * (i ? this.apart * (1 + this.roam) : 1); to(o.frequency, q, 0.04); to(bp.frequency, q * (1.05 + 0.5 * L), 0.06); });
    to(this.edge.frequency, f * 2.51, 0.04); to(this.edgeBp.frequency, f * 2.7, 0.06); to(this.edgeG.gain, 0.05 + 0.2 * L * L);
    to(this.air.frequency, f * 1.25, 0.08); to(this.airG.gain, (0.5 + 0.7 * v) * H.air, 0.1);
    to(this.turn.frequency, H.beat[0] + v * H.beat[1], 0.08); to(this.turnG.gain, H.deep[0] + (H.deep[1] - H.deep[0]) * v + H.hard * L * (1 - 0.5 * v), 0.1); if (H.bend[0]) to(this.bend.gain, (H.bend[0] + (H.bend[1] - H.bend[0]) * v) * (0.35 + 0.65 * L), 0.1);
    to(this.lp.frequency, 700 + v * 2100 + L * (500 + v * 1700), 0.09);
    to(this.g.gain, vol * wake * (0.52 + 0.48 * v) * (0.68 + 0.32 * L), 0.06);
  }
}

// a rival's: the same gears heard from outside, thin until it is on top of you
export function rivalMotor(ctx, out) {
  const g = ctx.createGain(), bp = ctx.createBiquadFilter(), w = ctx.createGain(), d = ctx.createGain(); g.gain.value = 0; d.gain.value = 0; bp.type = 'bandpass'; bp.Q.value = 0.9; bp.connect(w); w.connect(g); g.connect(out); let lfo = null, was = null;
  const o = [0, 1].map(() => { const s = ctx.createOscillator(); s.type = 'sawtooth'; s.connect(bp); s.start(); return s; });
  return (v, pitch, vol, p = null) => { const t = ctx.currentTime, H = p?.motor || CALM, f = (125 + v * 1090) * pitch * (1 + (Math.random() - 0.5) * 0.004);
    if (H !== was) { was = H; if (lfo) { lfo.stop(); lfo.disconnect(); } lfo = chop(ctx, H.steps); lfo.connect(d); d.connect(w.gain); lfo.start(); } const b = H.beat || CALM.beat, k = H.deep || CALM.deep; lfo.frequency.setTargetAtTime(b[0] + v * b[1], t, 0.1); d.gain.setTargetAtTime(H === CALM ? 0 : k[0] + (k[1] - k[0]) * v + (H.hard || 0) * 0.5, t, 0.1);
    o[0].frequency.setTargetAtTime(f, t, 0.06); o[1].frequency.setTargetAtTime(f * (p?.motor && p.apart ? p.apart : 1.013), t, 0.06); bp.frequency.setTargetAtTime(f * 1.2, t, 0.08); g.gain.setTargetAtTime(vol * Math.min(1, v * 6) * (0.4 + 0.6 * v), t, 0.12); };
}
