// ---------------------------------------------------------------------------
// BlastAudio — explosions mixed the way films do it: not one sample but stems
// that each own a job and a place in time.
//   crack   the pressure front (recorded blast, top end kept)
//   punch   40-90 Hz hit you feel; saturated so small speakers still get it
//   body    the recorded blast an octave down
//   roar    fuel catching: a turbulent whoosh that swells after the crack
//   rumble  seconds of rolling thunder coming back off the hills
//   debris  gravel, then bits of steel, landing late
// Size slows and deepens everything. Distance takes the crack away first, so a
// far blast is a dull thud then thunder. Up close, everything else in the mix
// ducks and dulls for a moment, which is what makes it read as LOUD.
// ---------------------------------------------------------------------------
import { crush } from './crashAudio.js';

const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function render(ctx, dur, ch, fn) {
  const sr = ctx.sampleRate, n = Math.floor(dur * sr), buf = ctx.createBuffer(ch, n, sr); let pk = 1e-6;
  for (let c = 0; c < ch; c++) { const d = buf.getChannelData(c); fn(d, n, sr, c); for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); }
  for (let c = 0; c < ch; c++) { const d = buf.getChannelData(c), f = Math.min(400, n); for (let i = 0; i < n; i++) d[i] /= pk; for (let i = 0; i < f; i++) d[n - 1 - i] *= i / f; }
  return buf;
}
const wander = (hz) => { let a = Math.random(), b = Math.random(), t = 0; return (dt) => { t += dt * hz; if (t >= 1) { t -= 1; a = b; b = Math.random(); } const s = t * t * (3 - 2 * t); return a + (b - a) * s; }; };

export class BlastAudio {
  constructor(ctx, duckable, out = ctx.destination) {
    this.ctx = ctx; this.pos = { x: 0, y: 0, z: 0 }; this.live = []; this.buf = {}; this.recorded = null;
    // everything else in the game goes through here on its way out
    this.duck = ctx.createGain(); this.dull = ctx.createBiquadFilter(); this.dull.type = 'lowpass'; this.dull.frequency.value = 20000; this.dull.Q.value = 0.3;
    duckable.disconnect(); duckable.connect(this.dull); this.dull.connect(this.duck); this.duck.connect(out);
    this.in = ctx.createGain(); this.in.gain.value = 0.62;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 5; lim.attack.value = 0.03; lim.release.value = 0.3; // slow attack: the hit gets through whole
    const trim = ctx.createWaveShaper(), curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) curve[i] = Math.tanh((i / 1024 - 1) * 1.5) * 0.98; trim.curve = curve; // and saturates instead of clipping
    this.in.connect(lim); lim.connect(trim); trim.connect(out);
    // the valley answering: sparse slaps first, then a long dark wash
    this.hall = ctx.createConvolver(); this.hall.buffer = render(ctx, 3.4, 2, (d, n, sr) => {
      let y = 0; for (let i = 0; i < n; i++) { const t = i / sr, k = 0.05 + 0.32 * Math.exp(-t * 2.6); y += k * ((Math.random() * 2 - 1) - y); d[i] = y * Math.exp(-t * 1.5) * Math.min(1, t / 0.09) * 0.7; }
      for (let e = 0; e < 9; e++) { const at = Math.floor((0.07 + Math.random() ** 1.3 * 0.95) * sr), g = 1.5 * Math.exp(-at / sr * 1.9); let z = 0; for (let j = 0; j < 900 && at + j < n; j++) { z += 0.3 * ((Math.random() * 2 - 1) - z); d[at + j] += z * g * (1 - j / 900) ** 2; } }
    });
    this.send = ctx.createGain(); this.send.gain.value = 0.4; this.send.connect(this.hall); this.hall.connect(this.in);
    // spread the synthesis over a few ticks so loading never hitches
    const jobs = [() => this._punch(), () => this._roar(0), () => this._rumble(), () => this._debris(0), () => this._roar(1), () => this._debris(1), () => this._debris(2), () => this._groan()];
    const next = () => { const j = jobs.shift(); if (j) { j(); if (jobs.length) setTimeout(next, 30); } }; next();
  }

  _punch() {
    this.buf.punch = render(this.ctx, 1.5, 1, (d, n, sr) => {
      let ph = 0, lp = 0; for (let i = 0; i < n; i++) {
        const t = i / sr, f = 31 + 92 * Math.exp(-t * 15) + 14 * Math.exp(-t * 2.4); ph += (6.28318 * f) / sr;
        const x = t / 0.011, wave = (1 - x) * Math.exp(-x) * 1.4; // Friedlander pressure pulse
        lp += 0.35 * ((Math.random() * 2 - 1) - lp);
        d[i] = Math.tanh(2.7 * Math.sin(ph) * Math.exp(-t * 3.3) * Math.min(1, t / 0.003)) * 0.9 + wave + lp * Math.exp(-t * 38) * 0.9;
      }
    });
  }

  _roar(k) {
    (this.buf.roar ||= [])[k] = render(this.ctx, 3.2, 2, (d, n, sr) => {
      const gust = wander(9), slow = wander(2.6), flap = wander(23); let a = 0, b = 0, hp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, dt = 1 / sr, g = 0.35 + 0.65 * gust(dt), s = 0.6 + 0.4 * slow(dt), fl = 0.7 + 0.3 * flap(dt);
        const env = Math.min(1, t / 0.14) ** 1.5 * (Math.exp(-t * 1.75) + 0.12 * Math.exp(-t * 0.7)), fc = (90 + 1500 * Math.exp(-t * 2.1)) * (0.6 + g * 0.7), c = 1 - Math.exp((-6.28318 * fc) / sr);
        a += c * ((Math.random() * 2 - 1) - a); b += c * (a - b); hp += 0.004 * (b - hp);
        d[i] = Math.tanh((b - hp) * 5.5 * g * s * fl * (1 + 1.6 * Math.exp(-t * 1.5))) * env;
      }
    });
  }

  _rumble() {
    this.buf.rumble = render(this.ctx, 7, 2, (d, n, sr) => {
      // thunder: the same boom arriving again and again off things further away
      const hits = [[0.1, 1]]; for (let t = 0.35; t < 5; t += R(0.22, 0.7)) hits.push([t, R(0.35, 1) * Math.exp(-t * 0.42)]);
      let a = 0, b = 0, c = 0, hp = 0; const w = wander(5);
      for (let i = 0; i < n; i++) {
        const t = i / sr; let e = 0; for (const [at, g] of hits) { const q = t - at; if (q > 0) e += g * Math.min(1, q / 0.07) * Math.exp(-q * 2.7); }
        const k = 1 - Math.exp((-6.28318 * (62 + 150 * Math.exp(-t * 0.9))) / sr);
        a += k * ((Math.random() * 2 - 1) - a); b += k * (a - b); c += k * (b - c); hp += 0.0022 * (c - hp);
        d[i] = (c - hp) * e * (0.6 + 0.4 * w(1 / sr)) * Math.min(1, (7 - t) / 1.5);
      }
    });
  }

  _debris(v) {
    (this.buf.debris ||= [])[v] = render(this.ctx, 3.6, 2, (d, n, sr) => {
      const put = (at, len, f) => { const s = Math.floor(at * sr), m = Math.min(Math.floor(len * sr), n - s); for (let i = 0; i < m; i++) d[s + i] += f(i / sr, i); };
      for (let k = 0; k < 150; k++) { // dirt and gravel pattering down
        const at = 0.15 + Math.random() ** 1.5 * 2.6, g = R(0.03, 0.2) * Math.exp(-at * 0.5), c = R(0.12, 0.6), r = R(90, 420); let y = 0, z = 0;
        put(at, 0.05, (t) => { y += c * ((Math.random() * 2 - 1) - y); z += 0.05 * (y - z); return (y - z) * g * Math.exp(-t * r); });
      }
      // Torn plate coming down: a crunch of many small dead blows, then smaller
      // ones as it tumbles. Nothing here may ring: a struck bar is a xylophone.
      for (let k = 0; k < 6; k++) {
        const at = 0.5 + Math.random() * 1.8, big = Math.random(), g = 0.1 + 0.16 * big;
        for (let b = 0, t0 = at, gb = g; b < 4 && t0 < 3.2; b++, t0 += R(0.07, 0.22) / (b * 0.5 + 0.8), gb *= R(0.4, 0.65)) crush(d, sr, 12, 0.03 + 0.03 * big, 200 + 160 * (1 - big), 2600, gb, t0);
      }
    });
  }

  _groan() { // tonnes of steel and concrete letting go: stick-slip under load, then snapping bars
    this.buf.groan = render(this.ctx, 4.6, 2, (d, n, sr) => {
      const w = wander(1.7), j = wander(11); let ph = 0, lp = 0;
      for (let i = 0; i < n; i++) { const t = i / sr, f = 38 + 46 * w(1 / sr) + 9 * j(1 / sr) + t * 6; ph += f / sr; const saw = 2 * (ph % 1) - 1; lp += 0.05 * (saw * Math.abs(saw) + (Math.random() - 0.5) * 0.7 - lp); d[i] = Math.tanh(lp * 4 * (0.35 + 0.65 * j(0))) * Math.min(1, t / 0.5) * Math.min(1, (4.6 - t) / 0.8) * 0.7; }
      for (let k = 0; k < 11; k++) crush(d, sr, 10, 0.02, 300, 2200, R(0.2, 0.75), R(0.1, 4)); // dead snaps, no note in them
    });
  }

  omen(pos, kind) {
    const c = this.ctx, jet = kind === 'jet', buf = jet ? this.buf.roar?.[0] : this.buf.groan; if (!buf) return;
    const t = c.currentTime, s = c.createBufferSource(), g = c.createGain(), pan = c.createPanner(), wet = c.createGain(); s.buffer = buf; s.loop = jet; if (jet) { s.loopStart = 0.15; s.loopEnd = 1.1; }
    pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = 45; pan.rolloffFactor = 0.8; pan.positionX.value = pos.x; pan.positionY.value = pos.y; pan.positionZ.value = pos.z; wet.gain.value = 0.4;
    s.connect(g); g.connect(pan); pan.connect(this.in); pan.connect(wet); wet.connect(this.send);
    if (jet) { s.playbackRate.setValueAtTime(2.3, t); s.playbackRate.linearRampToValueAtTime(1.0, t + 2.8); g.gain.setValueAtTime(0.02, t); g.gain.exponentialRampToValueAtTime(1.0, t + 1.7); g.gain.setTargetAtTime(0, t + 2.7, 0.25); s.start(t); s.stop(t + 4.2); } else { g.gain.value = 1.1; s.start(t); }
    s.onended = () => { pan.disconnect(); wet.disconnect(); };
  }

  // kind: ground | air (flak: all crack and echo) | cookoff (muffled, inside something)
  play(pos, scale = 1, kind = 'ground') {
    const c = this.ctx, b = this.buf; if (!b.punch) return;
    const L = this.pos, d = pos ? Math.hypot(pos.x - L.x, pos.y - L.y, pos.z - L.z) : 5, near = Math.exp(-d / 38), air = kind === 'air', cook = kind === 'cookoff', fall = kind === 'collapse'; // collapse: weight, no fire
    const t = c.currentTime + 0.004 + Math.min(0.32, (d / 340) * 0.7); // light first, then the sound
    this.live = this.live.filter((x) => x > c.currentTime); const busy = this.live.length; this.live.push(t + 1.6);
    const size = clamp(scale, 0.35, 2.2), slow = Math.pow(size, -0.3) * R(0.92, 1.08) * (air ? 1.45 : cook ? 0.92 : 1), lvl = (0.62 + 0.38 * Math.min(1.5, size)) * (cook ? 0.6 : air ? 0.8 : 1) / (1 + busy * 0.16);
    const out = c.createGain(); out.gain.value = lvl; const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.Q.value = 0.3; tone.frequency.value = Math.max(260, (cook ? 2600 : 19000) / (1 + Math.pow(d / 42, 1.5)));
    const bass = c.createGain(); // lows skip the distance filter
    const pan = c.createPanner(); pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = 20 + 16 * size; pan.rolloffFactor = 0.9;
    const p = pos || L; if (pan.positionX) { pan.positionX.value = p.x; pan.positionY.value = p.y; pan.positionZ.value = p.z; } else pan.setPosition(p.x, p.y, p.z);
    tone.connect(out); bass.connect(out); out.connect(pan); pan.connect(this.in);
    const wet = c.createGain(); wet.gain.value = (air ? 0.55 : 0.3) + 0.35 * (1 - near); pan.connect(wet); wet.connect(this.send);
    // fall: seconds for the layer to die away. skip: silence at the head of the recording
    const v = (buf, rate, gain, at, to, lp, fall = 0, skip = 0) => {
      if (!buf) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.setValueAtTime(gain, at); if (fall) g.gain.setTargetAtTime(0, at + 0.09, fall); let n = s;
      if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; s.connect(f); n = f; }
      n.connect(g); g.connect(to); s.start(at, skip); return s;
    };
    if (!fall) v(this.recorded, slow * 1.08, cook ? 0.7 : 1.7, t, tone, 0, 0.32, 0.112);                                  // crack
    v(b.punch, slow * (air ? 1.25 : 1), air ? 0.9 : 1.7, t + 0.004, bass);                      // punch
    let last = v(this.recorded, slow * 0.5, air ? 0.25 : 0.75, t + 0.02, bass, 700, 0.55, 0.112);              // body
    if (!air && !fall) v(b.roar?.[Math.random() < 0.5 && b.roar[1] ? 1 : 0], slow * R(0.9, 1.1), cook ? 0.35 : 0.6, t + 0.05, tone); // roar
    if (!cook && busy < 4) last = v(b.rumble, R(0.88, 1.12) * (air ? 1.2 : 1), ((air ? 0.16 : 0.22) + 0.3 * (1 - near)), t + 0.12, bass) || last; // rumble
    if ((kind === 'ground' || fall) && d < 160 && busy < 3) v(b.debris?.[Math.floor(Math.random() * b.debris.length)], R(0.82, 1.18), (fall ? 0.95 : 0.4) * near * Math.min(1.3, size) + 0.05, t + 0.3, tone);           // debris
    if (last) last.onended = () => { pan.disconnect(); wet.disconnect(); out.disconnect(); };

    const hit = near * lvl * (cook ? 0.5 : 1); if (hit < 0.12) return; // the mix gets out of the way
    const g = this.duck.gain, f = this.dull.frequency, hold = (q) => { if (q.cancelAndHoldAtTime) q.cancelAndHoldAtTime(t); else { const x = q.value; q.cancelScheduledValues(t); q.setValueAtTime(x, t); } };
    hold(g); g.setTargetAtTime(1 - 0.72 * clamp(hit, 0, 1), t, 0.012); g.setTargetAtTime(1, t + 0.16 + 0.25 * hit, 0.32 + 0.3 * hit);
    if (hit > 0.45) { hold(f); f.setTargetAtTime(20000 - 19300 * clamp((hit - 0.45) * 2.6, 0, 1), t, 0.02); f.setTargetAtTime(20000, t + 0.35 + 0.5 * hit, 0.5); }
  }
}
