// WebAudio engine synth — no samples, but a lot more engine-shaped than a
// bare oscillator:
//
//   3 oscillators (fundamental saw + half-speed sub square + bright 2nd
//   harmonic) -> soft-clip waveshaper (adds the harmonic spray of combustion)
//   -> rpm-tracked lowpass -> output, with the whole thing amplitude-
//   modulated at the FIRING frequency (every other rev for the 4-stroke,
//   every rev for the 2-stroke — that's the idle "potato" vs the ring-ding).
//   A filtered-noise bed fakes intake/exhaust hiss and overrun burble, and a
//   little random pitch flutter keeps it from sounding like a test tone.
//   Upshifts get a momentary ignition cut like a quickshifter.
//
// Created lazily on first user gesture (browser autoplay policy).

const PROFILES = {
  // 4-cylinder four-stroke superbike: smooth, deep sub, fires at rpm/2
  sport: {
    idle: 68, top: 300, fire: 0.5,
    sub: 0.55, bright: 0.28, drive: 2.2,
    filterBase: 420, filterSpan: 2800, thump: 0.55,
  },
  // single-cylinder two-stroke: zingy, buzzy, fires every rev
  cross: {
    idle: 54, top: 250, fire: 1.0,
    sub: 0.32, bright: 0.6, drive: 3.4,
    filterBase: 520, filterSpan: 3400, thump: 0.75,
  },
  // hub-motor prototype: smooth rising turbine whine, barely any firing pulse
  akira: {
    idle: 85, top: 420, fire: 0.25,
    sub: 0.28, bright: 0.55, drive: 1.6,
    filterBase: 650, filterSpan: 3800, thump: 0.28,
  },
};

export class GameAudio {
  constructor(bikeType = 'sport') {
    this.profile = PROFILES[bikeType] || PROFILES.sport;
    this.ctx = null;
    this.muted = false;
    this.ready = false;
    this.lastVol = 0;
    this.cutUntil = 0;
  }

  ensure() {
    if (this.ready || typeof AudioContext === 'undefined') return;
    try {
      const ctx = (this.ctx = new AudioContext());
      const p = this.profile;
      this.master = ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(ctx.destination);

      // --- engine core: oscillators -> mix -> soft clip -> lowpass -> gain
      const mix = ctx.createGain();
      const mkOsc = (type, gainVal) => {
        const o = ctx.createOscillator();
        o.type = type;
        const g = ctx.createGain();
        g.gain.value = gainVal;
        o.connect(g);
        g.connect(mix);
        o.start();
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
      this.amOsc.start();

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

      // tyre slide / gravel (driven by setSlide)
      const slideBP = ctx.createBiquadFilter();
      slideBP.type = 'bandpass';
      slideBP.frequency.value = 700;
      this.slideGain = ctx.createGain();
      this.slideGain.gain.value = 0;
      noise.connect(slideBP);
      slideBP.connect(this.slideGain);
      this.slideGain.connect(this.master);

      noise.start();

      // shared panner for positional gunshots (one shot at a time in practice)
      this.shotPanner = this.makePanner(0, 0, 0);
      this.shotPanner.connect(this.master);

      this.ready = true;
    } catch {
      /* no audio — fine */
    }
  }

  makePanner(x, y, z) {
    const p = this.ctx.createPanner();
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

  // listener rides the camera — this is what makes everything stereo/directional
  updateListener(pos, fwd) {
    if (!this.ready) return;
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

  // one positional engine drone per AI bike, distance-attenuated by the panner
  ensureAIEngines(n) {
    if (!this.ready || this.aiEngines) return;
    this.aiEngines = [];
    for (let i = 0; i < n; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      const panner = this.makePanner(0, -999, 0);
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(this.master);
      osc.start();
      this.aiEngines.push({ osc, gain, panner });
    }
  }

  setAIEngine(i, x, y, z, rpm, audible) {
    const e = this.aiEngines && this.aiEngines[i];
    if (!e) return;
    const t = this.ctx.currentTime;
    this.setPannerPos(e.panner, x, y + 0.5, z);
    // pitched above the player's engine so the pack reads as "other bikes"
    e.osc.frequency.setTargetAtTime(78 + rpm * 290 + i * 4, t, 0.06);
    e.gain.gain.setTargetAtTime(this.muted || !audible ? 0 : 0.05, t, 0.12);
  }

  setEngine(rpm, throttle, gear) {
    if (!this.ready) return;
    const p = this.profile;
    const t = this.ctx.currentTime;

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

    const vol = this.muted ? 0 : 0.05 + rpm * 0.05 + throttle * 0.035;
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

  // quickshifter-style ignition cut on upshifts
  shiftCut() {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    this.cutUntil = t + 0.12;
    this.engineGain.gain.cancelScheduledValues(t);
    this.engineGain.gain.setTargetAtTime(this.lastVol * 0.12, t, 0.008);
    this.engineGain.gain.setTargetAtTime(this.lastVol, t + 0.07, 0.03);
  }

  // pistol: sharp noise crack + short low thump. Pass `pos` to place the
  // shot in the world (AI gunfire) — the panner handles stereo + distance.
  // Your own shots omit `pos` and stay centred.
  gunshot(vol = 1, pos = null) {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    let out = this.master;
    if (pos) {
      this.setPannerPos(this.shotPanner, pos.x, pos.y, pos.z, true);
      out = this.shotPanner;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.55 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(hp);
    hp.connect(g);
    g.connect(out);
    src.start(t, Math.random() * 0.5, 0.18);
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(170, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.38 * vol, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    o.connect(og);
    og.connect(out);
    o.start(t);
    o.stop(t + 0.12);
  }

  // tanker going up: deep boom + long noise wash
  explosion() {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(75, t);
    o.frequency.exponentialRampToValueAtTime(22, t + 0.7);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.7, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    o.connect(og);
    og.connect(this.master);
    o.start(t);
    o.stop(t + 0.85);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(120, t + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.6, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(t, Math.random() * 0.4, 0.8);
  }

  setSlide(amount) {
    if (!this.ready) return;
    const vol = this.muted ? 0 : Math.min(0.14, amount * 0.14);
    this.slideGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.06);
  }

  beep(freq, dur = 0.14) {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(this.master);
    o.start();
    o.stop(ctx.currentTime + dur);
  }

  thud() {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(35, ctx.currentTime + 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    o.connect(g);
    g.connect(this.master);
    o.start();
    o.stop(ctx.currentTime + 0.3);
  }

  dispose() {
    if (this.ctx) this.ctx.close().catch(() => {});
    this.ready = false;
  }
}
