// ---------------------------------------------------------------------------
// Electric machines. Nothing fires and nothing shifts, so the only thing that
// can tell you how fast you are going is the whine: straight-cut reduction
// gears that climb with the wheel from a growl to a howl. It has to sound like
// metal under load, never like a held flute note: every tone is a pair of saws
// that rub against each other, wandering a little, with air tearing round the
// rotor in the same band and the whole thing fluttering once a wheel turn.
// ---------------------------------------------------------------------------
const SAG = 0.975; // a motor being driven by the road sings slightly flat

export class MotorAudio {
  // pitch: how big the motor is. apart: how far the pair is off, 1.03 is two motors
  constructor(ctx, out, noise, { pitch = 1, apart = 1.011 } = {}) {
    this.ctx = ctx; this.pitch = pitch; this.apart = apart; this.load = 0; this.drift = 0;
    const node = (k, o) => { const n = ctx['create' + k](); for (const p in o) { if (typeof o[p] === 'string') n[p] = o[p]; else n[p].value = o[p]; } return n; };
    const chain = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[0]; };
    this.g = node('Gain', { gain: 0 }); this.lp = node('BiquadFilter', { type: 'lowpass', frequency: 900, Q: 0.5 }); this.wob = node('Gain', { gain: 1 });
    chain(this.wob, this.lp, this.g, out);
    this.saws = [-0.4, 0.4].map((pan) => {
      const o = node('Oscillator', { type: 'sawtooth' }), bp = node('BiquadFilter', { type: 'bandpass', Q: 1.1 }), p = ctx.createStereoPanner ? node('StereoPanner', { pan }) : node('Gain', { gain: 1 });
      chain(o, bp, p, this.wob); o.start(); return { o, bp };
    });
    // the inverter, a thin edge on top that only bites with the throttle open
    this.edge = node('Oscillator', { type: 'sawtooth' }); this.edgeBp = node('BiquadFilter', { type: 'bandpass', Q: 1.6 }); this.edgeG = node('Gain', { gain: 0 });
    chain(this.edge, this.edgeBp, this.edgeG, this.wob); this.edge.start();
    this.air = node('BiquadFilter', { type: 'bandpass', Q: 2.4 }); this.airG = node('Gain', { gain: 0 });
    const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; chain(n, this.air, this.airG, this.wob); n.start();
    // no gear is cut true: once a turn it bites harder
    this.turn = node('Oscillator', { type: 'sine', frequency: 3 }); this.turnG = node('Gain', { gain: 0 }); chain(this.turn, this.turnG); this.turnG.connect(this.wob.gain); this.turn.start();
  }

  // v: road speed 0..1 of flat out. gas 0..1. vol scales the lot, 0 is silence
  set(v, gas, vol = 1) {
    const t = this.ctx.currentTime, to = (p, x, k = 0.05) => p.setTargetAtTime(x, t, k);
    this.load += (gas - this.load) * 0.12; const L = this.load, wake = Math.min(1, v * 7);
    this.drift = this.drift * 0.94 + (Math.random() - 0.5) * 0.0022;
    const f = (125 + v * 1090) * this.pitch * (SAG + (1 - SAG) * L) * (1 + this.drift);
    this.saws.forEach(({ o, bp }, i) => { const q = f * (i ? this.apart : 1); to(o.frequency, q, 0.04); to(bp.frequency, q * (1.05 + 0.5 * L), 0.06); });
    to(this.edge.frequency, f * 2.51, 0.04); to(this.edgeBp.frequency, f * 2.7, 0.06); to(this.edgeG.gain, 0.05 + 0.2 * L * L);
    to(this.air.frequency, f * 1.25, 0.08); to(this.airG.gain, 0.5 + 0.7 * v, 0.1);
    to(this.turn.frequency, 2 + v * 34, 0.08); to(this.turnG.gain, 0.3 - 0.12 * v, 0.1);
    to(this.lp.frequency, 700 + v * 2100 + L * (500 + v * 1700), 0.09);
    to(this.g.gain, vol * wake * (0.52 + 0.48 * v) * (0.68 + 0.32 * L), 0.06);
  }
}

// a rival's: the same gears heard from outside, thin until it is on top of you
export function rivalMotor(ctx, out) {
  const g = ctx.createGain(), bp = ctx.createBiquadFilter(); g.gain.value = 0; bp.type = 'bandpass'; bp.Q.value = 0.9; bp.connect(g); g.connect(out);
  const o = [1, 1.013].map((k) => { const s = ctx.createOscillator(); s.type = 'sawtooth'; s.connect(bp); s.start(); return { s, k }; });
  return (v, pitch, vol) => { const t = ctx.currentTime, f = (125 + v * 1090) * pitch; for (const { s, k } of o) s.frequency.setTargetAtTime(f * k * (1 + (Math.random() - 0.5) * 0.004), t, 0.06); bp.frequency.setTargetAtTime(f * 1.2, t, 0.08); g.gain.setTargetAtTime(vol * Math.min(1, v * 6) * (0.4 + 0.6 * v), t, 0.12); };
}
