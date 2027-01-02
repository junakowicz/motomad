import { AutoAudio } from './autoAudio.js';
import { BlastAudio } from './blastAudio.js';
import { TyreAudio } from './tyreAudio.js';
import { CrashAudio } from './crashAudio.js';
import { VoiceAudio } from './voices.js';
import { TunnelAudio } from './tunnelAudio.js';
import { MotorAudio, rivalMotor } from './motorAudio.js';
import { EngineAudio, bangsOf } from './engineAudio.js';
import { Pulse, Ring, coarse } from './soundLoad.js';
import { GunAudio } from './gunAudio.js';

// Petrol engines are loops worked out ahead of time, one file a machine
// (engineAudio.js). Until that file is here, or if it never comes, a plain synth
// stands in: three oscillators, a soft clip, a lowpass that opens with the revs,
// and the whole thing beating at the rate the engine fires.
//
// Created lazily on first user gesture (browser autoplay policy).

const PROFILES = {
  sport: {
    idle: 68, top: 300, fire: 0.5,
    sub: 0.55, bright: 0.28, drive: 2.2,
    filterBase: 420, filterSpan: 2800, thump: 0.55,
  },
};
Object.assign(PROFILES, {
  // the ones without petrol: what they sound like is in motorAudio.js. `electric` only means that here, SOFT TISSUE is none
  volt: { ...PROFILES.sport, electric: true, motor: 'volt' }, fever: { ...PROFILES.sport, electric: true, motor: 'fever', pitch: 0.8 },
  milk: { ...PROFILES.sport, electric: true, motor: 'milk', pitch: 0.78 },
  tissue: { ...PROFILES.sport, electric: true, motor: 'tissue', pitch: 0.86 },
  nature: { ...PROFILES.sport, electric: true, motor: 'nature', pitch: 0.7 },
  ten: { ...PROFILES.sport, electric: true, motor: 'ten', pitch: 1.16 },
});

export class GameAudio {
  constructor(bikeType = 'sport') {
    this.style = bikeType; this.profile = PROFILES[bikeType]?.electric ? PROFILES[bikeType] : { ...PROFILES.sport, ...bangsOf(bikeType) };
    this.ctx = null;
    this.muted = false;
    this.ready = false;
    this.lastVol = 0;
    this.cutUntil = 0;
  }

  ensure() {
    if (this.ready) { // on already. If the browser has stopped it, or never let it start without a press of its own, this is that press
      const c = this.ctx; if (c.state === 'running' || c.state === 'closed') return;
      if (c.currentTime > 0 || performance.now() - this.born < 1000) { c.resume().catch(() => {}); return; }
      this.dispose(); // it never ran, and everything meant to be heard since would come out of it at once: a new one instead
      this.crashes = this.tyres = this.whine = this.autos = this.aiEngines = this.hitPanner = this.rocketVoices = this.wind = null; // what was only made when it was needed
    }
    if (typeof AudioContext === 'undefined') return;
    try {
      const ctx = (this.ctx = new AudioContext()); this.born = performance.now();
      coarse(ctx.listener); this.pulse = new Pulse(ctx); this.shots = new Ring(ctx, 14);
      const p = this.profile;
      this.master = ctx.createGain();
      this.master.gain.value = 0.5;
      this.room = new TunnelAudio(ctx); // everything leaves through here
      this.master.connect(this.room.in);

      // --- the engine's stand-in: oscillators -> mix -> soft clip -> lowpass -> gain
      const mix = ctx.createGain(); this.standIn = [];
      const mkOsc = (type, gainVal) => {
        const o = ctx.createOscillator();
        o.type = type;
        const g = ctx.createGain();
        g.gain.value = gainVal;
        o.connect(g);
        g.connect(mix);
        if (!p.electric) { o.start(); this.standIn.push(o); }
        return o;
      };
      this.oscMain = mkOsc('sawtooth', 0.9);   // fundamental
      this.oscSub = mkOsc('square', p.sub);    // half-speed sub: big-bore thud
      this.oscBright = mkOsc('sawtooth', p.bright); // 2nd harmonic: rasp

      const shaper = ctx.createWaveShaper();
      const curve = new Float32Array(257);
      for (let i = 0; i < 257; i++) {
        const x = (i / 128) - 1;
        curve[i] = Math.tanh(p.drive * x) / Math.tanh(p.drive);
      }
      shaper.curve = curve;

      this.engineFilter = ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = p.filterBase;
      this.engineFilter.Q.value = 1.1; // slight resonance = exhaust body

      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;
      mix.connect(shaper);
      shaper.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);

      // firing-pulse AM: a sine at the firing rate wiggles the engine gain
      this.amOsc = ctx.createOscillator();
      this.amOsc.type = 'sine';
      this.amDepth = ctx.createGain();
      this.amDepth.gain.value = 0;
      this.amOsc.connect(this.amDepth);
      this.amDepth.connect(this.engineGain.gain);
      if (!p.electric) { this.amOsc.start(); this.standIn.push(this.amOsc); }

      // --- shared looped noise source, tapped twice
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;

      // intake/exhaust hiss + overrun burble
      this.noiseBP = ctx.createBiquadFilter();
      this.noiseBP.type = 'bandpass';
      this.noiseBP.frequency.value = 900;
      this.noiseBP.Q.value = 0.8;
      this.noiseGain = ctx.createGain();
      this.noiseGain.gain.value = 0;
      noise.connect(this.noiseBP);
      this.noiseBP.connect(this.noiseGain);
      this.noiseGain.connect(this.master);

      noise.start();

      // --- combat bus: everything percussive (shots, blasts) runs through
      // a soft clipper and two generated-impulse-response convolvers. The
      // dense early reflections + outdoor tail are what make a one-shot
      // read as RECORDED rather than synthesized — the world answering.
      this.combatIn = ctx.createGain();
      const clip = ctx.createWaveShaper();
      const ccv = new Float32Array(257);
      for (let i = 0; i < 257; i++) { const x = i / 128 - 1; ccv[i] = Math.tanh(1.9 * x); }
      clip.curve = ccv;
      this.combatIn.connect(clip);
      const dry = ctx.createGain(); dry.gain.value = 0.8;
      clip.connect(dry); dry.connect(this.master);
      const early = ctx.createConvolver();
      early.buffer = this._makeSparseIR(0.38, 14, 2.0); // open-country echoes
      const eg = ctx.createGain(); eg.gain.value = 0.4;
      clip.connect(early); early.connect(eg); eg.connect(this.master);
      const tailC = ctx.createConvolver();
      tailC.buffer = this._makeIR(1.7, 3.0, 0.12); // long dark outdoor tail
      const tg = ctx.createGain(); tg.gain.value = 0.32;
      clip.connect(tailC); tailC.connect(tg); tg.connect(this.master);

      this.nWaveBuf = this._makeNWave();

      // shared panner for positional SYNTH shots (through the combat reverb)
      this.shotPanner = this.makePanner(0, 0, 0);
      this.shotPanner.connect(this.combatIn);
      // separate DRY panner for the recorded sample — it already carries its
      // own echo, so we don't run it through the convolvers (that re-adds the
      // "tunnel"). A tiny send keeps it seated with the synth blasts.
      // gun bus: BOTH the player's own (centred) shots and positional AI
      // shots go through here, so one gain trims all gunfire relative to the
      // engine
      this.gunBus = ctx.createGain();
      this.gunBus.gain.value = 0.5;
      this.gunBus.connect(this.master);
      this.gunPanner = this.makePanner(0, 0, 0);
      this.gunPanner.connect(this.gunBus);
      // explosions have their own mix, which also ducks everything on master
      this.blasts = new BlastAudio(ctx, this.master, this.room.in);
      this.guns = new GunAudio(this);

      // load the recorded samples; until each decodes, that sound uses synth
      this.gunBuf = null;
      const load = (name, key, to = this) => {
        fetch((import.meta.env.BASE_URL || '/') + 'sfx/' + name)
          .then((r) => r.arrayBuffer())
          .then((ab) => ctx.decodeAudioData(ab))
          .then((b) => { to[key] = b; })
          .catch(() => { /* no sample — synth fallback stays */ });
      };
      this.voices = new VoiceAudio(ctx, this.room.in, this.master);
      load('gunshot.mp3', 'gunBuf');
      load('explosion.mp3', 'recorded', this.blasts);

      // the engines: this machine's first, the others' when they turn up
      this.engine = new EngineAudio(ctx, this.master, p.electric ? null : this.style);

      this.ready = true; this.guns.want(this.armed || []); // after everything above, one at a time
    } catch {
      /* no audio — fine */
    }
  }

  // sparse outdoor impulse response: a handful of discrete echoes (ground
  // bounce, treeline, far hills) instead of dense room noise — dense+short
  // reads as a tunnel, sparse+spread reads as open country
  _makeSparseIR(dur, taps, decayPow) {
    const sr = this.ctx.sampleRate;
    const len = Math.max(64, Math.floor(dur * sr));
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      d[0] = 0.6; // direct
      for (let k = 0; k < taps; k++) {
        const pos = Math.floor(Math.pow(Math.random(), 1.4) * (len - 40));
        const amp = Math.pow(1 - pos / len, decayPow) * (0.35 + Math.random() * 0.65);
        for (let j = 0; j < 30; j++) {
          d[pos + j] += (Math.random() * 2 - 1) * amp * Math.pow(1 - j / 30, 2);
        }
      }
    }
    return buf;
  }

  // Friedlander blast wave: the real muzzle-blast pressure profile — a
  // near-instant spike, exponential decay through a negative phase, plus a
  // ground-reflection copy ~1.5 ms behind. This IS what a gunshot's first
  // milliseconds look like on a pressure trace; everything else is world.
  _makeNWave() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(0.06 * sr);
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    const tp = 0.0022 * sr; // positive-phase duration ~2.2 ms
    for (let i = 0; i < len; i++) {
      const tt = i / tp;
      d[i] = (1 - tt) * Math.exp(-tt);
    }
    const delay = Math.floor(0.0015 * sr); // ground bounce, inverted
    for (let i = len - 1; i >= delay; i--) d[i] -= 0.55 * d[i - delay];
    let y = 0; // one-pole highpass to strip DC
    for (let i = 0; i < len; i++) { y += 0.02 * (d[i] - y); d[i] -= y; }
    return buf;
  }

  // synthetic impulse response: exponentially decaying stereo noise,
  // optionally one-pole lowpassed for a dark outdoor tail
  _makeIR(dur, decayPow, lp) {
    const sr = this.ctx.sampleRate;
    const len = Math.max(64, Math.floor(dur * sr));
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let y = 0;
      for (let i = 0; i < len; i++) {
        let x = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decayPow);
        if (lp > 0) { y += lp * (x - y); x = y; }
        d[i] = x;
      }
    }
    return buf;
  }

  makePanner(x, y, z) {
    const p = coarse(this.ctx.createPanner());
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = 10;
    p.rolloffFactor = 1.3;
    this.setPannerPos(p, x, y, z, true);
    return p;
  }

  setPannerPos(p, x, y, z, snap = false) {
    const t = this.ctx.currentTime;
    if (p.positionX) {
      if (snap) {
        p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z;
      } else {
        p.positionX.setTargetAtTime(x, t, 0.05);
        p.positionY.setTargetAtTime(y, t, 0.05);
        p.positionZ.setTargetAtTime(z, t, 0.05);
      }
    } else {
      p.setPosition(x, y, z);
    }
  }

  // the sound thread fell behind: lighten it at once, before it stops for good, and try the full mix again later
  keepUp() {
    // Its clock has not moved since the last frame: nothing told to it now would be heard, it would only queue up behind the jam
    const now = performance.now(), c = this.ctx.currentTime; this.still = c === this._clock; if (!this.still) this._moved = now; this._clock = c; this.jammed = now - (this._moved ?? now) > 250 && this.ctx.state === 'running';
    if (this.leanTill && now > this.leanTill) { this.leanTill = 0; this.blasts.shed(false); }
    if (this.pulse.behind(now) < 0.12) return;
    this.pulse.reset(now); this.shots.drop(); this.blasts.shed(true); this.sheds = (this.sheds || 0) + 1; this.leanTill = now + Math.min(120, 15 * this.sheds) * 1000;
  }

  // listener rides the camera — this is what makes everything stereo/directional
  updateListener(pos, fwd) {
    if (!this.ready) return;
    this.keepUp(); this.blasts.pos.x = pos.x; this.blasts.pos.y = pos.y; this.blasts.pos.z = pos.z; if (this.still) return; this.voices.update();
    const l = this.ctx.listener;
    const t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(pos.x, t, 0.04);
      l.positionY.setTargetAtTime(pos.y, t, 0.04);
      l.positionZ.setTargetAtTime(pos.z, t, 0.04);
      l.forwardX.setTargetAtTime(fwd.x, t, 0.04);
      l.forwardY.setTargetAtTime(fwd.y, t, 0.04);
      l.forwardZ.setTargetAtTime(fwd.z, t, 0.04);
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
    }
  }

  ensureAIEngines(n) {
    if (!this.ready) return;
    if (this.aiEngines) { this.engine.rank(this.aiEngines); return; }
    this.aiEngines = [];
    for (let i = 0; i < n; i++) {
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      const panner = this.makePanner(0, -999, 0);
      panner.refDistance = 16;   // other bikes carry — you HEAR the pack
      panner.rolloffFactor = 1.0;
      gain.connect(panner);
      panner.connect(this.master);
      this.aiEngines.push({ gain, panner });
    }
  }

  setAIEngine(i, x, y, z, rpm, audible, style) {
    const e = this.aiEngines && this.aiEngines[i];
    if (!e || this.still) return;
    const t = this.ctx.currentTime, p = PROFILES[style] || PROFILES.sport;
    this.setPannerPos(e.panner, x, y + 0.5, z);
    if (p.electric) (e.motor ||= rivalMotor(this.ctx, e.panner))(rpm, this.muted || !audible ? 0 : 1, p, Math.hypot(x - this.blasts.pos.x, z - this.blasts.pos.z)); else e.motor?.(0, 0);
    const ear = this.blasts.pos; e.heard = audible && !p.electric && !this.muted;
    const vol = this.engine.rival(e, i, style, rpm, Math.hypot(x - ear.x, y - ear.y, z - ear.z), e.heard);
    e.gain.gain.setTargetAtTime(e.heard ? vol : 0, t, 0.06);
  }

  setEngine(rpm, throttle, gear, speed01 = 0) {
    if (!this.ready || this.still) return;
    const p = this.profile;
    const t = this.ctx.currentTime;
    if (p.electric) { this.setMotor(rpm, throttle, speed01); return; }
    this.engine.set(rpm, throttle, gear, speed01, this.muted);
    if (this.engine.ready) {
      if (!this.standIn) return;
      for (const o of this.standIn) o.stop(t + 0.5); this.standIn = null;
      for (const g of [this.engineGain.gain, this.amDepth.gain, this.noiseGain.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.05); }
      return;
    }

    // fundamental + a touch of random flutter so it never sounds like a tone
    const flutter = (Math.random() - 0.5) * (3.5 - rpm * 2);
    const f = p.idle + rpm * (p.top - p.idle) + flutter;
    this.oscMain.frequency.setTargetAtTime(f, t, 0.02);
    this.oscSub.frequency.setTargetAtTime(f * 0.5 * 1.004, t, 0.02);
    this.oscBright.frequency.setTargetAtTime(f * 2.02, t, 0.02);
    this.amOsc.frequency.setTargetAtTime(f * p.fire, t, 0.02);

    // filter opens with rpm and throttle — closed throttle sounds muffled
    this.engineFilter.frequency.setTargetAtTime(
      p.filterBase + rpm * p.filterSpan + throttle * 500, t, 0.05);

    const vol = this.muted ? 0 : 0.12 + rpm * 0.31 + throttle * 0.07; // as loud as what takes over from it
    this.lastVol = vol;
    if (t >= this.cutUntil) {
      this.engineGain.gain.setTargetAtTime(vol, t, 0.05);
    }
    // firing thump is strongest at low rpm (idle lope), fades as revs blur it
    this.amDepth.gain.setTargetAtTime(vol * p.thump * (1 - rpm * 0.65), t, 0.05);

    // hiss with rpm/throttle; overrun burble when coasting against the engine
    const overrun = throttle < 0.1 && rpm > 0.25 ? 0.05 : 0;
    this.noiseBP.frequency.setTargetAtTime(700 + rpm * 2200, t, 0.06);
    const nv = this.muted ? 0 : 0.007 + throttle * 0.02 + rpm * 0.012 + overrun;
    this.noiseGain.gain.setTargetAtTime(nv, t, 0.07);
  }

  // The electric one has none of all that: the petrol engine is unplugged, and motorAudio.js does the rest
  setMotor(rpm, throttle, speed01) {
    if (!this.whine) { this.engineGain.disconnect(); this.noiseGain.disconnect(); this.whine = new MotorAudio(this.ctx, this.master, this.profile); }
    this.whine.set(rpm, throttle, this.muted ? 0 : 1, speed01 > 0.01);
  }

  // quickshifter-style ignition cut on upshifts
  shiftCut() {
    if (!this.ready || this.muted || this.profile.electric) return;
    if (this.engine.ready) { this.engine.cut(); return; }
    const t = this.ctx.currentTime, eg = this.engineGain.gain;
    this.cutUntil = t + 0.12;
    eg.cancelScheduledValues(t);
    eg.setTargetAtTime(this.lastVol * 0.12, t, 0.008);
    eg.setTargetAtTime(this.lastVol, t + 0.07, 0.03);
  }

  // short noise burst through a filter — the building block every layered
  // one-shot below is stacked from (sample-style sound design, no samples)
  _noiseHit(out, t, { type = 'highpass', freq = 1200, freqEnd = null, q = 0.8,
    gain = 0.5, dur = 0.2, attack = 0.002 }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t, Math.random() * 0.6, dur + 0.05);
  }

  // slap-back echo bus: blasts and shots feed a little of themselves into a
  // dark delayed return — the "report off the hills" that sells the depth
  _echoBus() {
    if (this.echoIn) return this.echoIn;
    const ctx = this.ctx;
    this.echoIn = ctx.createGain();
    this.echoIn.gain.value = 0.4;
    const d = ctx.createDelay(1.0);
    d.delayTime.value = 0.23;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    this.echoIn.connect(d);
    d.connect(lp);
    lp.connect(fb);
    fb.connect(d);
    lp.connect(this.master);
    return this.echoIn;
  }

  // shot connected with a RIDER: a short pained grunt — "uh!". A voiced
  // burst with a falling pitch through two vowel formants.
  // named: that rider's own voice cries out (say), only the blow is heard here
  hitRider(pos = null, named = false) {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const R = (x, y) => x + Math.random() * (y - x);
    if (!this.hitPanner) {
      this.hitPanner = this.makePanner(0, 0, 0);
      this.hitPanner.connect(this.master);
    }
    let out = this.master;
    if (pos) {
      this.setPannerPos(this.hitPanner, pos.x, pos.y, pos.z, true);
      out = this.hitPanner;
    }
    if (named && this.voices.ready) { // a round into leather and meat: slap, then the dull weight of it
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(R(150, 180), t); o.frequency.exponentialRampToValueAtTime(52, t + 0.1);
      g.gain.setValueAtTime(R(0.7, 0.9), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.17); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.2);
      this._noiseHit(out, t, { type: 'lowpass', freq: R(1500, 2100), freqEnd: 300, q: 0.7, gain: R(0.5, 0.65), dur: 0.07 }); return;
    }
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const f0 = R(135, 190);
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.45, t + R(0.12, 0.2));
    // "uh" vowel: two formant bandpasses in parallel
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass'; f1.frequency.value = R(550, 700); f1.Q.value = 4;
    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass'; f2.frequency.value = R(1050, 1300); f2.Q.value = 5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(R(0.7, 1.0), t + 0.015); // hard onset: "UH!"
    g.gain.exponentialRampToValueAtTime(0.001, t + R(0.16, 0.24));
    o.connect(f1); o.connect(f2);
    f1.connect(g); f2.connect(g);
    g.connect(out);
    o.start(t); o.stop(t + 0.3);
    // breath layer
    this._noiseHit(out, t, { type: 'bandpass', freq: R(800, 1200), q: 1.2,
      gain: R(0.1, 0.18), dur: R(0.08, 0.14) });
  }

  // shot connected with the MACHINE: a dead clank off the plate
  hitBike(pos = null) {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const R = (x, y) => x + Math.random() * (y - x);
    if (!this.hitPanner) {
      this.hitPanner = this.makePanner(0, 0, 0);
      this.hitPanner.connect(this.master);
    }
    let out = this.master;
    if (pos) {
      this.setPannerPos(this.hitPanner, pos.x, pos.y, pos.z, true);
      out = this.hitPanner;
    }
    (this.crashes ||= new CrashAudio(this.ctx, this.master)).hit('clank', R(0.6, 0.95), out);
  }

  // play the recorded gunshot with per-shot variation: varispeed (pitch +
  // timing, which also reshapes the baked echo), a random tone tilt, a tiny
  // attack trim, and a random level. Occasionally a low sub-thump adds punch.
  _sampleShot(vol = 1, pos = null) {
    const ctx = this.ctx, t = ctx.currentTime;
    const R = (a, b) => a + Math.random() * (b - a);
    const chance = (p) => Math.random() < p;
    const dryDest = pos ? this.gunPanner : this.gunBus;
    if (pos) this.setPannerPos(this.gunPanner, pos.x, pos.y, pos.z, true);

    // one filtered, optionally gritty voice of the sample
    const playVoice = (rate, level, detune, gateTail) => {
      const src = ctx.createBufferSource();
      src.buffer = this.gunBuf;
      src.playbackRate.value = rate;                 // wide pitch/speed swing
      if (src.detune) src.detune.value = detune;      // extra micro-detune
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = R(50, 260);
      // resonant peak at a random frequency — the strongest timbre changer
      const pk = ctx.createBiquadFilter();
      pk.type = 'peaking';
      pk.frequency.value = R(500, 3600);
      pk.Q.value = R(0.7, 3.2);
      pk.gain.value = R(-9, 11);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = R(4800, 20000); lp.Q.value = 0.5;
      const g = ctx.createGain();
      const base = level * vol; let ends = 0;
      if (gateTail) {
        // cut the baked echo -> a dry, snappy report (very different feel)
        g.gain.setValueAtTime(base, t);
        g.gain.setTargetAtTime(0.0001, t + R(0.05, 0.18), R(0.03, 0.1)); ends = t + 1.1;
      } else {
        g.gain.value = base;                          // let the echo ring out
      }
      src.connect(hp); hp.connect(pk); pk.connect(lp);
      let tail = lp;
      if (chance(0.5)) {                              // random grit/saturation
        const sh = ctx.createWaveShaper();
        const drive = R(1.5, 5.5);
        const cv = new Float32Array(257);
        for (let i = 0; i < 257; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(drive * x); }
        sh.curve = cv;
        lp.connect(sh); tail = sh;
      }
      tail.connect(g);
      g.connect(dryDest);
      const send = ctx.createGain();
      send.gain.value = R(0.04, 0.13) * vol;
      g.connect(send); send.connect(this._echoBus());
      src.start(t, R(0, 0.006));                      // random attack trim
      if (ends) src.stop(ends); this.shots.add([src], g, [g, send]);
    };

    const rate = R(0.72, 1.42);                        // ~1 octave of swing
    const gate = chance(0.45);                         // snappy vs echoing
    playVoice(rate, R(0.8, 1.05), R(-25, 25), gate);
    // ~35%: a quieter detuned second voice -> thicker, flanged character
    if (chance(0.35)) {
      playVoice(rate * R(0.98, 1.02), R(0.35, 0.62), R(-45, 45), gate);
    }
    // ~50%: a synth crack layered on for extra snap variety
    if (chance(0.5)) {
      this._noiseHit(dryDest, t, {
        freq: R(1200, 3600), q: R(0.5, 1.3), gain: R(0.1, 0.3) * vol, dur: R(0.02, 0.06),
      });
    }
    // ~45%: an extra chest sub for weight, pitch varying each time
    if (chance(0.45)) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(R(90, 145), t);
      o.frequency.exponentialRampToValueAtTime(R(36, 54), t + 0.1);
      const og = ctx.createGain();
      og.gain.setValueAtTime(R(0.15, 0.32) * vol, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(og); og.connect(dryDest);
      o.start(t); o.stop(t + 0.17);
    }
  }

  // the guns there will be, the ones that matter most first: their sounds are fetched in that order
  arm(ids) { (this.armed ||= []).push(...ids); if (this.ready) this.guns.want(ids); }

  // pistol (synth fallback): randomized ka-POW — click, crack, a resonant
  // FORMANT sweep (the vocal "ow"), chest thump, whip tail, slap-back echo.
  // Every layer rolls its own frequencies/durations so no two sound alike.
  // id: whose voice it is, by weapon id ('hunter' and 'launcher' are not in anybody's hand); lvl 1..3
  gunshot(vol = 1, pos = null, id = 'pistol', lvl = 1) {
    if (!this.ready || this.muted || this.jammed) return;
    if (this.guns.play(vol, pos, id, lvl)) return; // its own voice, once that has arrived (gunAudio.js)
    // real recorded shot once it's decoded — with per-shot variations so
    // no two are identical; falls back to the synth until then
    if (this.gunBuf) { this._sampleShot(vol, pos); return; }
    const ctx = this.ctx, t = ctx.currentTime;
    const R = (a, b) => a + Math.random() * (b - a);
    let out = this.combatIn;
    if (pos) {
      this.setPannerPos(this.shotPanner, pos.x, pos.y, pos.z, true);
      out = this.shotPanner;
    }
    // 0) mechanism ring: two detuned metallic partials, very quiet
    for (const fq of [R(2200, 2700), R(3400, 4100)]) {
      const mo = ctx.createOscillator();
      mo.type = 'triangle';
      mo.frequency.value = fq;
      const mg = ctx.createGain();
      mg.gain.setValueAtTime(0.05 * vol, t);
      mg.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      mo.connect(mg); mg.connect(out);
      mo.start(t); mo.stop(t + 0.08);
    }
    // 1) "ka": the Friedlander blast wave itself — varispeed reshapes the
    // pressure pulse every shot (shorter = snappier, longer = boomier)
    const nw = ctx.createBufferSource();
    nw.buffer = this.nWaveBuf;
    nw.playbackRate.value = R(0.8, 1.35);
    const ng = ctx.createGain();
    ng.gain.value = R(0.85, 1.2) * vol;
    nw.connect(ng); ng.connect(out);
    nw.start(t);
    this._noiseHit(out, t, { freq: R(2600, 4200), q: 0.5, gain: R(0.3, 0.45) * vol, dur: 0.025 });
    this._noiseHit(out, t, { freq: R(1050, 1650), q: 0.7, gain: R(0.45, 0.65) * vol, dur: R(0.08, 0.15) });
    // 2) "POW": resonant formant sweeping down fast — the vowel of the shot
    this._noiseHit(out, t + 0.006, {
      type: 'bandpass', freq: R(750, 1050), freqEnd: R(150, 230),
      q: R(2.2, 3.6), gain: R(0.5, 0.75) * vol, dur: R(0.12, 0.2),
    });
    // 3) report body: broad band sweep under the formant
    this._noiseHit(out, t + 0.01, {
      type: 'bandpass', freq: R(360, 480), freqEnd: R(110, 170),
      q: 1.0, gain: R(0.4, 0.55) * vol, dur: R(0.22, 0.34),
    });
    // 4) chest thump, pitch different every time
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(R(128, 188), t);
    o.frequency.exponentialRampToValueAtTime(R(38, 56), t + R(0.11, 0.17));
    const og = ctx.createGain();
    og.gain.setValueAtTime(R(0.42, 0.58) * vol, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    o.connect(og); og.connect(out);
    o.start(t); o.stop(t + 0.2);
    // 5) whip tail: soft low hiss trailing off
    this._noiseHit(out, t + 0.03, {
      type: 'lowpass', freq: R(420, 620), freqEnd: R(120, 180),
      q: 0.6, gain: R(0.13, 0.24) * vol, dur: R(0.35, 0.6), attack: 0.01,
    });
    // 6) a taste into the echo bus
    const e = ctx.createGain();
    e.gain.value = R(0.35, 0.6) * vol;
    og.connect(e);
    e.connect(this._echoBus());
  }

  // pos places it in the world; scale is the blast size; kind: ground | air | cookoff
  explosion(pos = null, scale = 1, kind = 'ground') {
    if (!this.ready || this.muted || this.jammed) return;
    this.blasts.play(pos, scale, kind);
  }

  // the seconds before something huge lands: groan | jet
  omen(pos, kind) { return this.ready && !this.muted ? this.blasts.omen(pos, kind) : null; }

  // spatial whoosh pool for rockets in flight: each voice is filtered noise
  // riding a panner; Game hands us the live rocket list every frame
  updateRockets(rockets) {
    if (!this.ready || this.still) return;
    if (!this.rocketVoices) {
      this.rocketVoices = [];
      for (let i = 0; i < 5; i++) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        src.loop = true;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 700 + i * 90; // slight per-voice character
        bp.Q.value = 0.6;
        const g = this.ctx.createGain();
        g.gain.value = 0;
        const panner = this.makePanner(0, -999, 0);
        panner.refDistance = 7;      // audible when close, gone at range
        panner.rolloffFactor = 2.2;
        src.connect(bp); bp.connect(g); g.connect(panner);
        panner.connect(this.master);
        src.start();
        this.rocketVoices.push({ g, panner, bp });
      }
    }
    const t = this.ctx.currentTime;
    for (let i = 0; i < this.rocketVoices.length; i++) {
      const v = this.rocketVoices[i];
      const r = rockets[i];
      if (r && !this.muted) {
        // snap on activation (the voice was parked far away), glide after
        this.setPannerPos(v.panner, r.pos.x, r.pos.y, r.pos.z, !v.active);
        v.active = true;
        // brighter + louder while the motor burns hard (fresh rocket)
        v.g.gain.setTargetAtTime(0.55, t, 0.05);
        v.bp.frequency.setTargetAtTime(560 + Math.min(1, r.life / 6) * 480 + i * 60, t, 0.1);
      } else {
        v.active = false;
        v.g.gain.setTargetAtTime(0, t, 0.08);
      }
    }
  }

  // under a roof (0..1): echo, boom, and no wind
  setTunnel(k) { this.under = k; if (this.ready) this.room.set(k); }

  // wind rush: rises with speed, roars louder and darker in the draft
  setWind(speed01, draft = 0) {
    if (!this.ready || this.still) return;
    speed01 = +speed01 || 0; draft = +draft || 0;
    if (!this.wind) {
      // two runs over the same second of noise, at speeds that never meet again
      const c = this.ctx, bp = c.createBiquadFilter(), lp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.4; lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 0.5; g.gain.value = 0; bp.connect(lp); lp.connect(g); g.connect(this.master); // air rushes, it does not hiss: a flat top lies on an engine like the noise of a worn record
      for (const rate of [0.77, 0.53]) { const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.playbackRate.value = rate; s.connect(bp); s.start(); }
      this.wind = { bp, lp, g, gust: 1, till: 0 };
    }
    const t = this.ctx.currentTime;
    if (t > this.wind.till) { this.wind.gust = 0.5 + 0.2 * Math.random(); this.wind.till = t + 0.12 + 0.4 * Math.random(); } // it buffets
    const vol = this.muted ? 0 : this.wind.gust * (speed01 * speed01 * 0.31 + draft * 0.155) * (1 - 0.75 * (this.under || 0)); // hiss in an echo sounds like water
    this.wind.g.gain.setTargetAtTime(vol, t, 0.1);
    this.wind.bp.frequency.setTargetAtTime(500 + speed01 * 1400 - draft * 250, t, 0.12); this.wind.lp.frequency.setTargetAtTime(420 + speed01 * 1250 - draft * 120, t, 0.12);
  }

  // squeal, scrub, gravel: follows the slip readings of skid.js. null = silence
  setTyres(fx, cam) {
    if (!this.ready || (this.still && fx)) return;
    if (!fx) { this.tyres?.quiet(); this.setScrape(0); return; }
    this.tyres ||= new TyreAudio(this.ctx, this.master, (x, y, z) => this.makePanner(x, y, z), this.noiseBuf);
    this.tyres.update(fx.bikes, { dirt: fx.dirt, wet: fx.wet, ground: fx.ground, kinds: fx.kinds, lean: this.leanTill > performance.now(), muted: this.muted, cam, place: (p, x, y, z, snap) => this.setPannerPos(p, x, y, z, snap) });
  }

  beep(freq, dur = 0.14) {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx;
    // a radio tone: switched on, held level, switched off. One that struck
    // and faded would be a xylophone bar.
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime, d = Math.max(0.05, dur * 0.7);
    o.type = 'square'; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = Math.max(900, freq * 2.2);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.075, t + 0.006); g.gain.setValueAtTime(0.075, t + d - 0.012); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(f); f.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + 0.01);
  }

  // blows and scrapes (crashAudio.js). kind: bike, wall, fall, body
  hit(kind, k = 0.5) { if (this.ready && !this.muted && !this.jammed) (this.crashes ||= new CrashAudio(this.ctx, this.master)).hit(kind, k); }
  // a rider's voice (voices.js). kind: hurt, die, shout, laugh
  // the gun on the bike: its shot, or that shot landing
  bikeGun(id, hit = false, near = 1) { if (this.ready && !this.muted && !this.jammed) this.bikeGunOn(id).play(hit, near); }
  bikeGunOn(id) { return this.autos?.id === id ? this.autos : (this.autos = new AutoAudio(this.ctx, this.master, id)); } // it is on a bike in this race: its sounds are sent for
  say(kind, who, delay = 0) { return !!(this.ready && !this.muted && this.voices.say(kind, who, this.blasts.pos, delay)); }
  clash(k = 0.5) { this.hit('bike', k); }
  thud(k = 0.6) { this.hit('body', k); }
  setScrape(k) { if (this.ready && (k > 0.01 || this.crashes)) (this.crashes ||= new CrashAudio(this.ctx, this.master)).scrape(this.muted ? 0 : k); }

  dispose() {
    if (this.ctx) this.ctx.close().catch(() => {});
    this.ready = false;
  }
}
