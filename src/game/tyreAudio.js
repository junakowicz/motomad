// ---------------------------------------------------------------------------
// Between tyre and ground. On anything hard rubber catches and lets go some
// hundred times a second: a rough cry that breaks off, over the scrubbing of
// the tread. On anything loose it cannot cry at all; there it digs, and what it
// digs up hits the bike, other stones, and a moment later the ground.
// None of it is a loop. tools/sound/ground.mjs has baked a bank of pieces for
// every kind of ground; here they are cut and thrown by speed, slip and load.
//   Bed     long pieces, a new cut of them every half second, one into the next
//   Throw   single blows, as many at once as it has hands and no more
//   Under   one bike: beds and blows for its road, and for what lies beside it
// Until a pack is there (or if it never comes) plain noise stands in for it.
// ---------------------------------------------------------------------------
import { loadPack } from './soundBank.js';
import { HARD } from './ground.js';
import PACKS from './sfx/grounds.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, R = (a, b) => a + Math.random() * (b - a);
export const band = (sr, f, q) => { const w = 6.283 * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (x) => { const y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };

// ---- tyres. cry: how readily it screams, note: how high, scrub: how wide it lies, lug: knobs
const TYRE = { race: { cry: 1, note: 0.94, scrub: 1, lug: 0 }, old: { cry: 0.8, note: 1.42, scrub: 0.6, lug: 0 }, block: { cry: 0.85, note: 0.8, scrub: 1.2, lug: 0.12 }, knob: { cry: 0, note: 1, scrub: 0.5, lug: 1 } };
const WEARS = { cross: 'knob', stroke: 'old', rat: 'old', board: 'old', regent: 'old', saint: 'old', bob: 'block', fat: 'block', nature: 'block', volt: 'block' }; // the rest: wide road rubber
export const tyreOf = (style) => TYRE[WEARS[style] || 'race'];

// ---- grounds. own: how loud its pack is set; rough: how much of it the fork gets to feel; hit: stones a second; fall: what comes down again; wet: what is left of the highs in the rain
// lid: where a hard one ends beside the road; push: where a loose one ends under a braked front wheel, which only shoves it; bite: the same under a locked back wheel; soft: throws up no stones, only clouds; skim: how much of running over it is spray, the rest is rumble; tame: how seldom one of them finds the mudguard; boom: hollow underneath
const GROUND = {
  asphalt: { own: 1, lid: 4500, rough: 0.35, hit: 2, fall: 0, wet: 1 }, concrete: { own: 1, lid: 4200, rough: 0.5, hit: 1.2, fall: 0, wet: 1 }, metal: { own: 0.95, boom: true, lid: 16000, rough: 0.6, hit: 3, fall: 0, wet: 1 },
  dirt: { own: 0.94, rough: 0.9, hit: 13, fall: 1, wet: 0.5 }, gravel: { own: 1.06, push: 1900, skim: 0.3, rough: 0.8, hit: 24, fall: 1.2, wet: 0.65 }, sand: { own: 1, tame: 0.12, rough: 0.5, hit: 8, fall: 1.4, wet: 0.5 }, grass: { own: 0.96, tame: 0.25, push: 1500, skim: 0.36, rough: 0.85, hit: 14, fall: 0.4, wet: 0.45 }, litter: { own: 1, tame: 0.3, push: 4000, skim: 0.54, rough: 0.7, hit: 14, fall: 0.6, wet: 0.45 },
  mud: { own: 0.88, push: 420, rough: 0.3, hit: 9, fall: 1.2, wet: 0.8 }, salt: { own: 1.06, push: 5000, bite: 4000, rough: 0.7, hit: 17, fall: 1.2, wet: 0.5 }, ash: { own: 0.92, tame: 0.12, soft: true, skim: 0.1, rough: 0.6, hit: 7, fall: 0.8, wet: 0.5 }, hide: { own: 1.1, tame: 0.12, rough: 0.35, hit: 7, fall: 0.3, wet: 0.8 },
};

// how loud each thing a tyre does is set, apart from the colour of it: rolling, rolling beside the road, and the four ways to slip
const LIFT = { hard: { roll: 0.4, off: 2, lock: 1.2, brake: 1.1, wide: 1.5, spin: 1.2 }, loose: { roll: 0.42, off: 1.5, lock: 1.3, brake: 1.05, wide: 1.75, spin: 1.45 } };
// a slip reading (skid.js) taken apart: which way does the tyre slide, 0..1 each
function read(B, o) {
  o.go = sm(B.v, 0.5, 7); o.fast = clamp(B.v / 45, 0, 1.4); o.lock = B.lock || 0; o.wide = Math.max(B.corner || 0, 0.8 * (B.slide || 0)); o.brake = B.brake ?? clamp(2.2 * ((B.front || 0) - 0.78 * o.wide), 0, 1); o.brake *= 1 - o.lock;
  o.spin = B.spin ?? clamp(B.rear - Math.max(o.lock, 1.45 * (B.front || 0), o.wide), 0, 1); o.k = Math.max(B.rear, 0.9 * B.front); return o;
}
// how loud a slipping tyre is, in short: B is a reading from skid.js
export function mix(B, dirt, wet) { if (!B || !(B.v > 0.4) || B.air) return {}; const go = sm(B.v, 0.5, 7), k = Math.max(B.rear, B.front * 0.9); if (dirt || !B.on) return { grit: (B.on ? 0.75 * k : 0.2 * sm(B.v, 3, 25) + 0.6 * k) * go, scrub: 0.22 * k * go }; return { squeal: (wet ? 0.1 : 0.62) * sm(k, 0.12, 0.9) * go, scrub: (0.4 * k + 0.12 * B.corner) * go }; }

const family = (pack, k) => { const o = []; for (let i = 0; pack?.[k + i]; i++) o.push(pack[k + i]); return o; };
const pick = (L) => { let i = Math.floor(Math.random() * L.length); if (i === L.last && L.length > 1) i = (i + 1 + Math.floor(Math.random() * (L.length - 1))) % L.length; L.last = i; return L[i]; }; // never the same one twice running
const slide = (p, key, v, t, tau, o) => { const w = o[key]; if (w === v || (Math.abs(v - w) < 0.012 * Math.abs(w) && v)) return; o[key] = v; p.setTargetAtTime(v, t, tau); };

class Bed {
  // both: it needs a lid and a floor at once. Otherwise one filter does either, by floor(): filters are most of what all this costs
  constructor(ctx, out, both) {
    this.ctx = ctx; this.at = 0; this.n = 0; this.level = 0; this.lo = 20000; this.hi = 20; this.out = out; this.linked = false; this.g = ctx.createGain(); this.g.gain.value = 0;
    const F = (type, f) => { const q = ctx.createBiquadFilter(); q.type = type; q.frequency.value = f; q.frequency.automationRate = 'k-rate'; q.Q.value = 0.4; return q; }; this.L = F('lowpass', 20000); this.H = both ? F('highpass', 20) : null; if (both) { this.L.connect(this.H); this.H.connect(this.g); } else this.L.connect(this.g); this.hands = [0, 1, 2].map(() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(this.L); return g; });
  }
  // level, and the band it is let through: once a frame, and only what has changed.
  // What has nothing to say is taken off the line: even silent nodes cost
  set(level, lo = 20000, hi = 20, tau = 0.03) {
    const t = this.ctx.currentTime; if (level < 0.0008) { level = 0; if (!this.linked) return; if (t > this.at + 0.3) { this.linked = false; this.g.disconnect(); this.g.gain.cancelScheduledValues(0); this.g.gain.value = 0; this.level = 0; return; } } else if (!this.linked) { this.linked = true; this.g.connect(this.out); }
    slide(this.g.gain, 'level', level, t, tau, this); if (this.H) slide(this.H.frequency, 'hi', hi, t, 0.05, this); else if (this.up) lo = hi; slide(this.L.frequency, 'lo', lo, t, 0.05, this);
  }
  floor(up) { if (this.H || !!this.up === !!up) return; this.up = up; this.L.type = up ? 'highpass' : 'lowpass'; this.L.frequency.value = this.lo = up ? 20 : 20000; }
  // cut the next bits out of the pieces. rate: pitch; a, b: how long a bit is; gap: how often there is nothing for a moment
  feed(L, rate = 1, a = 0.4, b = 0.9, gap = 0) {
    const ctx = this.ctx, t = ctx.currentTime; if (!L?.length || !this.level) return; if (this.at < t) this.at = t + 0.004;
    while (this.at < t + 0.13) {
      const buf = pick(L), r = rate * R(0.93, 1.08), to = r * R(0.9, 1.1), top = Math.max(r, to), len = Math.min(buf.duration / top, R(a, b)), x = Math.min(0.11, len * 0.3), g = this.hands[this.n = (this.n + 1) % 3].gain, s = ctx.createBufferSource(), at = this.at, p = R(0.82, 1.08);
      s.buffer = buf; s.playbackRate.setValueAtTime(r, at); s.playbackRate.linearRampToValueAtTime(to, at + len); s.connect(this.hands[this.n]); g.setValueAtTime(0, at); g.linearRampToValueAtTime(0.72 * p, at + x * 0.5); g.linearRampToValueAtTime(p, at + x); g.setValueAtTime(p, at + len - x); g.linearRampToValueAtTime(0.72 * p, at + len - x * 0.5); g.linearRampToValueAtTime(0, at + len);
      s.start(at, Math.random() * Math.max(0, buf.duration - len * top)); s.stop(at + len + 0.01); this.at += len - x; if (Math.random() < gap) this.at += R(0.03, 0.16);
    }
  }
}

class Throw {
  constructor(ctx, out, hands, wide) {
    this.ctx = ctx; this.to = out; this.linked = false; this.last = 0; this.out = ctx.createGain(); this.open = 1; this.i = 0; const side = wide && ctx.createStereoPanner ? [-0.4, 0.4].map((x) => { const p = ctx.createStereoPanner(); p.pan.value = x; p.connect(this.out); return p; }) : [];
    this.hands = Array.from({ length: hands }, (_, i) => { const g = ctx.createGain(); g.connect(side[i % 3] || this.out); return { g, till: 0 }; });
  }
  // one blow, in so many seconds. No hand free: it is lost, and nobody can tell among so many
  hit(L, gain, rate = 1, wait = 0) {
    if (!L?.length || !(gain > 0.004)) return; const at = this.ctx.currentTime + 0.004 + wait, n = this.hands.length; let h = null; for (let k = 0; k < n; k++) { const q = this.hands[(this.i + k) % n]; if (q.till < at) { h = q; this.i = (this.i + k + 1) % n; break; } } if (!h) return;
    const s = this.ctx.createBufferSource(); s.buffer = pick(L); s.playbackRate.value = rate; s.connect(h.g); h.g.gain.setValueAtTime(gain, at); s.start(at); h.till = at + s.buffer.duration / rate + 0.01; this.last = Math.max(this.last, h.till); if (!this.linked) { this.linked = true; this.out.connect(this.to); }
  }
  gate(v) { if (this.linked && this.ctx.currentTime > this.last + 0.2) { this.linked = false; this.out.disconnect(); } if (v === this.open) return; this.open = v; this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
}

const NONE = {};
// the bank of one kind of ground
const bank = (p, hard) => (p ? { a: family(p, 'a'), b: family(p, 'b'), hit: family(p, 'hit'), chirp: family(p, 'chirp'), rut: family(p, 'rut'), fall: family(p, 'fall'), hard } : null);

class Under {
  constructor(T, out, me) { const c = T.ctx; this.T = T; this.me = me; this.up = me ? 1 : 1.35; this.o = {}; this.road = { a: new Bed(c, out), b: new Bed(c, out, me) }; if (me) { this.verge = { a: new Bed(c, out), b: new Bed(c, out, me) }; this.lug = new Bed(c, out, me); this.film = new Bed(c, out); } this.throw = new Throw(c, out, me ? 12 : 3, me); this.was = true; this.owe = { hit: 0, chirp: 0, fall: 0, guard: 0 }; this.rut = 1; this.t = 0; }
  // so many a second: how many of them now
  due(k, rate, dt) { let n = 0; this.owe[k] += rate * dt; while (this.owe[k] > 0 && n < 4) { this.owe[k] += Math.log(1 - Math.random() * 0.999); n++; } if (this.owe[k] > 1) this.owe[k] = 0; return n; }
  still() { for (const s of [this.road, this.verge]) if (s) { s.a.set(0); s.b.set(0); } this.lug?.set(0); this.film?.set(0); this.throw.gate(0); this.t = 0; }

  play(B, wet, tyre) {
    const T = this.T, now = T.ctx.currentTime, dt = this.t ? clamp(now - this.t, 0, 0.1) : 0.016; this.t = now; if (!B || !(B.v > 0.4) || B.air) { this.still(); return; }
    const on = B.on !== false || !this.verge, here = on ? this.road : this.verge, kind = on ? T.kinds.road : T.kinds.verge, there = on ? this.verge : this.road, G = GROUND[kind], P = T.banks[kind], bike = T.bike || NONE, o = read(B, this.o), th = this.throw, thin = T.lean ? 0.4 : 1, hard = HARD[kind];
    if (there) { there.a.set(0); there.b.set(0); } th.gate(1); if (this.was !== on) this.cross(on, B.v, G, P, bike); this.was = on;
    const { go, fast, lock, wide, brake, spin, k } = o, slip = k * go, roll = sm(B.v, 2, 30) * (on ? 1 : 0), dull = wet ? G.wet : 1, off = on ? 0 : sm(B.v, 2, 26), Y = hard ? LIFT.hard : LIFT.loose, rest = on ? Y.roll : Y.off, own = this.up * G.own * (rest + ((Y.lock * lock + Y.brake * brake + Y.wide * wide + Y.spin * spin) / Math.max(0.01, lock + brake + wide + spin) - rest) * sm(k, 0.05, 0.4));
    // ---- the long part
    here.a.floor(hard); here.b.floor(!hard);
    if (hard) {
      const dry = wet ? 0.13 : 1, chew = tyre.lug * lock /* knobs that no longer turn: they fold and scrape */, rain = wet ? 1 : 0, cry = tyre.cry * dry * sm(k, 0.12, 0.85) * go * (0.7 * lock + 0.6 * brake + 0.5 * wide + 0.8 * spin) / Math.max(1, lock + brake + wide + spin), note = tyre.note * (0.9 + 0.66 * brake + 0.62 * spin - 0.24 * wide) * (1.1 - 0.16 * fast);
      here.a.set(own * cry, 6000 + 6000 * brake + 9000 * spin - 1200 * wide, 60 + (G.boom ? 0 : 400 * spin + 680 * brake + 60 * lock) + (G.boom ? 160 * spin + 60 * lock : 0)); here.a.feed(P?.a, note, brake > 0.4 ? 0.1 : 0.3, brake > 0.4 ? 0.3 : 0.95 - 0.35 * wide, 0.12 + 0.4 * brake);
      here.b.set(own * ((tyre.scrub * (1 - 0.2 * rain) * ((0.12 + 0.34 * rain) * lock + 0.16 * brake + 0.6 * wide + (0.08 + 0.55 * rain) * spin) + 0.72 * chew) * slip + 0.035 * roll + 0.2 * off), wet ? 2600 : off || chew > 0.4 ? G.lid : 5000 + 6000 * fast + 5000 * spin, 25 + (G.boom ? 0 : 400 * spin + 220 * chew + 250 * tyre.lug * wide + 600 * roll * (1 - slip))); here.b.feed(P?.b, 0.84 + 0.2 * fast + 0.25 * spin - 0.26 * wide + 0.95 * chew, chew ? 0.2 : 0.4, chew ? 0.55 : 0.9);
      if (this.lug) { this.lug.set(own * tyre.lug * (wet ? 0.6 : 1) * (0.05 * roll * (1 + fast) + slip * (0.5 + 0.45 * spin + 0.75 * brake - 0.2 * lock)), 900 + 1600 * fast + 1500 * spin + 1800 * brake, 40 + 340 * wide + 260 * spin + 760 * brake + 40 * lock); this.lug.feed(bike.lug, clamp(0.35 + (1 - 0.8 * lock) * B.v / 27 + 0.8 * spin, 0.5, 2.3)); }
      for (let n = this.due('chirp', tyre.cry * dry * slip * (brake > 0.3 ? 8 * brake : 0.8 * (lock + wide + spin)), dt); n--;) th.hit(P?.chirp, own * R(0.16, 0.34) * (brake > 0.3 ? 1.3 : 0.8), note * R(0.86, 1.2), Math.random() * 0.03);
    } else {
      this.lug?.set(0); const dig = 0.6 * lock + 0.62 * brake + 0.06 * wide + 0.08 * spin, skim = 0.06 * lock + 0.02 * brake + 0.62 * wide + 0.75 * spin;
      here.a.set(own * (dig * slip + 0.09 * roll * (0.4 + 0.6 * fast) + (0.32 - 0.28 * (G.skim ?? 0.42)) * off), dull * (off ? 800 : brake > 0.4 ? G.push || 2000 : lock > 0.4 && G.bite || 5000 + 9000 * fast), 25 + 120 * spin + 100 * wide); here.a.feed(P?.a, 0.92 + 0.14 * lock - 0.22 * brake + 0.2 * spin, brake > 0.4 ? 0.2 : 0.4, brake > 0.4 ? 0.5 : 1);
      here.b.set(own * (skim * slip + 0.03 * roll * fast + (G.skim ?? 0.42) * off * fast), dull * 14000, 25 + (G.soft ? 150 : 330) * spin + 700 * off + 50 * wide); here.b.feed(P?.b, 0.88 + 0.06 * fast + 0.5 * spin + 0.2 * off, 0.35, 0.8);
    }
    if (this.film) { this.film.set(wet ? (kind === 'mud' ? 0.4 : hard ? 1 : 0.5) * (0.045 * roll * (0.4 + fast) + (0.46 * k + 0.1 * wide + 0.12 * spin) * go) : 0, 1500 + 2600 * fast, 90); this.film.feed(bike.film, 0.75 + 0.35 * fast, 0.25, 0.7, 0.1); }
    // ---- what flies: one by one, thickest where the wheel has just hit something
    const many = G.hit * thin * (hard ? (0.4 * slip + 0.08 * roll * fast + 0.3 * off) : (0.75 * slip * (1 + 0.8 * spin + 0.5 * lock) * (1 - 0.8 * brake) + 0.16 * roll * fast + 0.5 * off)) * (wet ? 0.6 : 1), loud = own * (0.04 + 0.26 * Math.min(1, slip * (0.5 + fast + spin) + off * fast));
    for (let n = this.due('hit', many, dt); n--;) th.hit(P?.hit, Math.min(0.4, loud * Math.exp(R(-1.1, 0.35))), R(0.78, 1.25), Math.random() * 0.02);
    if (!this.me) return;
    if (!hard) {
      for (let n = this.due('guard', thin * G.hit * (0.1 * slip + 0.5 * spin * slip + 0.07 * off * fast) * (G.tame || 0.6), dt); n--;) th.hit(bike.guard, 0.16 * Math.exp(R(-1, 0.6)), R(0.8, 1.3), Math.random() * 0.02);
      for (let n = this.due('fall', thin * G.fall * (2.2 * slip + 0.9 * off * fast), dt); n--;) th.hit(P?.fall, own * R(0.05, 0.13) * (0.4 + fast), R(0.85, 1.15), R(0.22, 0.5));
    }
    // ---- the lie of it: a rut, a joint, a hole, every few metres
    this.rut -= B.v * dt / clamp(B.v / 7, 2, 11); if (this.rut < 0) { this.rut = R(0.35, 1.7); this.bump((on ? (hard ? 0.18 : 0.3) * roll * (1 - 0.6 * slip) : off * 0.85) * (1 + 0.4 * brake), G, P, bike, B.v); }
  }
  // one wheel falls in, the other after it; the fork gives what it cannot take to the bike
  bump(f, G, P, bike, v) {
    if (f < 0.03) return; const th = this.throw, k = f * Math.exp(R(-0.7, 0.35)), next = clamp(1.4 / v, 0.02, 0.2); th.hit(P?.rut, G.own * 0.5 * k, R(0.84, 1.2)); if (Math.random() < 0.7) th.hit(P?.rut, G.own * 0.36 * k, R(0.84, 1.2), next);
    const r = k * G.rough; if (Math.random() < r) th.hit(bike.fork, 0.24 * r, R(0.85, 1.2), 0.004); if (Math.random() < 0.9 * r) th.hit(bike.rattle, 0.17 * r, R(0.85, 1.25), R(0.01, 0.05));
  }
  // over the edge of the road, out or back: both wheels drop or climb, everything on the bike is thrown up once
  cross(on, v, G, P, bike) {
    const k = sm(v, 3, 34), th = this.throw, next = clamp(1.4 / v, 0.03, 0.25); if (!this.me || k < 0.04) return; th.hit(bike.edge, (on ? 0.4 : 0.62) * (0.3 + 0.7 * k), R(0.9, 1.12)); th.hit(bike.edge, (on ? 0.3 : 0.5) * (0.3 + 0.7 * k), R(0.94, 1.18), next); th.hit(bike.fork, 0.42 * k, R(0.9, 1.1), 0.03); th.hit(bike.rattle, 0.32 * k, R(0.9, 1.15), R(0.03, 0.06)); th.hit(bike.rattle, 0.2 * k, R(0.9, 1.15), R(0.14, 0.2));
    for (let i = 0; i < 3; i++) th.hit(P?.hit, G.own * R(0.1, 0.3) * k, R(0.8, 1.2), R(0.02, 0.16)); if (on) th.hit(P?.chirp, 0.24 * k, R(0.9, 1.15), 0.02); this.rut = R(0.5, 1.2);
  }
}

// plain noise until the bank is there: dull on loose ground, brighter on a road
class Plain {
  constructor(ctx, noise, out) { this.g = ctx.createGain(); this.g.gain.value = 0; this.f = ctx.createBiquadFilter(); this.f.type = 'bandpass'; this.f.Q.value = 0.7; this.s = ctx.createBufferSource(); this.s.buffer = noise; this.s.loop = true; this.s.playbackRate.value = 0.8; this.s.connect(this.f); this.f.connect(this.g); this.g.connect(out); this.s.start(); this.ctx = ctx; }
  set(B, dirt, wet) { const m = B ? mix(B, dirt, wet) : NONE, t = this.ctx.currentTime; this.g.gain.setTargetAtTime(0.75 * ((m.squeal || 0) + (m.scrub || 0)) + (B?.on === false ? 2.5 : 1.1) * (m.grit || 0), t, 0.04); this.f.frequency.setTargetAtTime(m.squeal ? 850 : 420, t, 0.05); }
  end() { this.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); this.s.stop(this.ctx.currentTime + 0.4); this.s.onended = () => { this.f.disconnect(); this.g.disconnect(); }; }
}

export class TyreAudio {
  constructor(ctx, out, makePanner, noise) { this.ctx = ctx; this.makePanner = makePanner; this.noise = noise; this.bus = ctx.createGain(); this.bus.gain.value = 1.25; this.bus.connect(out); this.kinds = { road: 'asphalt', verge: 'grass' }; this.banks = {}; this.asked = {}; this.me = new Under(this, this.bus, true); this.near = []; this.plain = null; this.L = []; this.ask('bike'); }
  ask(kind) { if (this.asked[kind]) return; this.asked[kind] = true; loadPack(this.ctx, `gnd-${kind}`, PACKS[`gnd-${kind}`]).then((p) => { if (kind === 'bike') { if (p) this.bike = { rattle: family(p, 'rattle'), fork: family(p, 'fork'), edge: family(p, 'edge'), guard: family(p, 'guard'), lug: family(p, 'lug'), film: family(p, 'film') }; } else if (p) this.banks[kind] = bank(p, HARD[kind]); }); }
  // bikes[0] is the player, the rest are placed in the world; the three
  // loudest rivals within earshot get a voice
  update(bikes, { dirt, wet, muted, cam, place, ground, kinds, lean }) {
    const K = this.kinds; K.road = GROUND[ground?.road] ? ground.road : dirt ? 'dirt' : 'asphalt'; K.verge = GROUND[ground?.verge] ? ground.verge : 'grass'; this.ask(K.road); this.ask(K.verge); this.lean = lean;
    const me = muted ? null : bikes[0], here = this.banks[me?.on === false ? K.verge : K.road];
    if (!here && this.noise) (this.plain ||= new Plain(this.ctx, this.noise, this.bus)).set(me, !HARD[K.road], wet); else if (this.plain) { this.plain.end(); this.plain = null; }
    this.me.play(here ? me : null, wet, tyreOf(kinds?.[0] || me?.kind));
    if (this.near.length < 3 && this.makePanner) while (this.near.length < 3) { const p = this.makePanner(0, 0, 0); p.connect(this.bus); this.near.push({ p, v: new Under(this, p, false), b: null }); }
    const L = this.L; L.length = 0; for (let i = 1; i < bikes.length; i++) { const B = bikes[i]; if (!B || !B.live) continue; B.i = i; const d = Math.hypot(B.x - cam.x, B.z - cam.z), k = Math.max(B.rear, B.front) / (1 + d * 0.05); if (d < 90 && k > 0.03) { B.near = k; L.push(B); } }
    L.sort((a, b) => b.near - a.near); L.length = Math.min(L.length, this.near.length);
    for (const n of this.near) if (n.b && !L.includes(n.b)) { n.v.still(); n.b = null; }
    for (const B of L) { let n = this.near.find((x) => x.b === B), fresh = false; if (!n) { n = this.near.find((x) => !x.b); if (!n) continue; n.b = B; fresh = true; } place(n.p, B.x, B.y + 0.3, B.z, fresh); n.v.play(muted ? null : B, wet, tyreOf(kinds?.[B.i] || B.kind)); }
  }
  quiet() { this.me.still(); this.plain?.set(null); for (const n of this.near) { n.v.still(); n.b = null; } }
}
