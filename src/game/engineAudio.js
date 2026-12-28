// ---------------------------------------------------------------------------
// Petrol engines. Each machine has its own file of loops (tools/sound/engines.mjs):
// one tick-over, then the same engine at seven speeds, once pulling and once
// with the throttle shut. Nothing here makes a sound itself: it decides how fast
// the crank turns, blends the two nearest speeds and lets off the single shots.
//
// All loops of an engine hang on one clock that counts whole cycles a second.
// They start together and are as long as whole cycles, so they fire together for
// as long as the race lasts, and a blend of two is one engine and not two.
// ---------------------------------------------------------------------------
import ENGINES from './sfx/engines.js';
import { loadPack } from './soundBank.js';
import { Ring } from './soundLoad.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), db = (x) => 10 ** (x / 20);
const SHIFTS = [0, 0.13, 0.27, 0.45, 0.67, 1.001]; // the box of physics.js
// heavy: how long the crank takes to follow a free throttle, seconds. shift: how long a change takes. pops: how readily the pipe
// bangs with the throttle shut. miss: beats dropped a second. hunt: how far the tick-over wanders. swap: what is heard of the gearbox.
// shut: how much duller it gets without gas, dB
const HOW = {
  cross: { heavy: 0.05, shift: 0.11, pops: 0.15, hunt: 0.03, swap: 0.3 },
  stroke: { heavy: 0.05, shift: 0.13, pops: 0.15, hunt: 0.035, swap: 0.32 },
  rat: { heavy: 0.2, shift: 0.32, pops: 1.6, miss: 0.55, hunt: 0.045, swap: 0.8 },
  bob: { heavy: 0.17, shift: 0.3, pops: 0.6, miss: 0.08, hunt: 0.03, swap: 0.6, shut: 1 },
  fat: { heavy: 0.24, shift: 0.34, pops: 0.35, hunt: 0.025, swap: 0.75, shut: 1 },
  motard: { heavy: 0.1, shift: 0.16, pops: 1.5, hunt: 0.025, swap: 0.5 },
  board: { heavy: 0.15, shift: 0.3, pops: 0.9, miss: 0.05, hunt: 0.035, swap: 0.5 },
  saint: { heavy: 0.26, shift: 0.3, pops: 0.7, hunt: 0.03, swap: 0.7 },
  sport: { heavy: 0.12, shift: 0.17, pops: 0.6, hunt: 0.015, swap: 0.5, shut: 1.5 },
  regent: { heavy: 0.22, shift: 0.32, pops: 0, hunt: 0.012, swap: 0.5 },
  akira: { heavy: 0.06, shift: 0.08, pops: 2.6, hunt: 0.02, swap: 0.2 },
};
const NEAR = 5, HEARD = 10; // rivals that get the whole engine, and how many are heard at all: the eleventh drowns among the ten in front of it

// where a speed lies among the loops of an engine: which one is below it, and how far to the next
function between(E, rpm) { const a = E.at; let k = 0; while (k < a.length - 2 && rpm >= a[k + 1]) k++; return [k, clamp(Math.log(rpm / a[k]) / Math.log(a[k + 1] / a[k]), 0, 1)]; }
// neighbours fire together, so below it they add up and above it they do not: a little less than equal power. Loops that were lined up add nearly all the way
const share = (x, fit) => { const k = fit ? 1.8 : 1.25; return [Math.cos(x * Math.PI / 2) ** k, Math.sin(x * Math.PI / 2) ** k]; };

// how often it bangs, for the plain synth that stands in
export const bangsOf = (style) => { const E = ENGINES[style] || ENGINES.sport; return { idle: Math.max(32, E.rpm[0] / E.per * E.fires), top: Math.max(110, E.rpm[1] / E.per * E.fires) }; };

// one after the other, the player's first
class Shelf {
  constructor(ctx) { this.ctx = ctx; this.has = {}; this.asked = {}; this.line = Promise.resolve(); }
  want(style, then) { if (this.asked[style] || !ENGINES[style]) return; this.asked[style] = true; this.line = this.line.then(() => loadPack(this.ctx, `eng-${style}`, ENGINES[style].list)).then((p) => { this.has[style] = p || null; if (p) then?.(p); }).catch(() => { this.has[style] = null; }); }
}

const node = (ctx, k, o) => { const n = ctx['create' + k](); for (const p in o) { if (typeof o[p] === 'string') n[p] = o[p]; else n[p].value = o[p]; } return n; };
// a loop on a clock: the clock gives cycles a second, a gain makes that the speed of this loop
function hang(ctx, clock, buf, turns, out, when) {
  const s = ctx.createBufferSource(), r = node(ctx, 'Gain', { gain: buf.duration / turns }), g = node(ctx, 'Gain', { gain: 0 }); s.buffer = buf; s.loop = true; s.playbackRate.value = 0; clock.connect(r); r.connect(s.playbackRate); s.connect(g); g.connect(out); s.start(when); return { g, was: 0 };
}

export class EngineAudio {
  // out: where the player's goes. style: null for a machine that has no engine
  constructor(ctx, out, style) { this.ctx = ctx; this.out = out; this.shelf = new Shelf(ctx); this.style = style; this.E = ENGINES[style]; this.H = HOW[style]; this.rev = 0.07; this.gas = 0; this.gear = 1; this.last = ctx.currentTime; this.lull = 0; this.tint = 0; if (this.E) this.shelf.want(style, (p) => this.build(p)); }
  get ready() { return !!this.loops; }

  build(pack) {
    const c = this.ctx, E = this.E, t = c.currentTime + 0.02, on = (k, turns) => hang(c, this.clock, pack[k], turns, this.bus, t);
    this.bus = node(c, 'Gain', { gain: 0 }); this.air = node(c, 'BiquadFilter', { type: 'highshelf', frequency: 1800, gain: 0 }); this.bus.connect(this.air); this.air.connect(this.out); this.pack = pack;
    this.clock = node(c, 'ConstantSource', { offset: E.rpm[0] / E.per }); this.clock.start(); this.shots = new Ring(c, 5);
    this.loops = [on('idle', E.pull[0][0])]; this.shut = [this.loops[0]]; for (let k = 1; k < E.at.length; k++) { this.loops[k] = on('p' + k, E.pull[k][0]); this.shut[k] = on('o' + k, E.over[k][0]); }
  }

  // The game's rpm runs from a quarter to one in every gear. A real box does not: after a change the engine turns as fast as the road
  // and the next cog make it, which is SHIFTS[g-1] / SHIFTS[g] of what it had. In first the clutch slips until the road has caught up
  aim(rpm, gas, gear, still) {
    const E = this.E, idle = E.rpm[0] / E.rpm[1]; if (still) return idle + (1 - idle) * clamp((rpm - 0.05) / 0.95, 0, 1);
    const g = clamp(gear, 1, 5), v = SHIFTS[g - 1] + clamp((rpm - 0.25) / 0.75, 0, 1) * (SHIFTS[g] - SHIFTS[g - 1]), t = this.ctx.currentTime;
    if (g !== this.gear) { const up = g > this.gear; if (t - (this.changed || -9) > 0.35 || Math.abs(g - this.gear) > 1) { this.changed = t; this.gear = g; this.change(up, gas); } }
    const r = v / SHIFTS[this.gear]; return clamp(Math.max(r, idle, this.gear === 1 && gas > 0.1 ? 0.36 : 0), 0, 1.03);
  }

  change(up, gas) {
    const t = this.ctx.currentTime, H = this.H; this.shiftTill = t + (up ? H.shift : 0.14); this.blip = up ? 0 : 0.4; this.surge = up && gas > 0.5;
    this.shot(`box${Math.random() < 0.5 ? 0 : 1}`, H.swap * (up ? 1 : 0.6), t + (up ? H.shift * 0.55 : 0.05)); if (up && gas > 0.5 && H.shift < 0.15 && H.pops > 1) this.shot(this.bang(), 0.42 + 0.1 * Math.random(), t + 0.012);
  }
  // the ignition is cut: by a change of gear, or by the limiter with the clutch in
  cut() { this.cutAt = this.ctx.currentTime; }
  bang() { let k = Math.floor(Math.random() * 4); if (k === this.lastBang) k = (k + 1) % 4; this.lastBang = k; return 'pop' + k; }

  shot(key, vol, at) {
    if (!this.pack || this.hush) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.pack[key]; s.playbackRate.value = 0.9 + Math.random() * 0.22; g.gain.value = vol * (0.88 + 0.24 * Math.random()); s.connect(g); g.connect(this.air); s.start(at); this.shots.add([s], g, [s, g]);
  }

  // rpm, gas and gear as the game has them, speed 0..1
  set(rpm, gas, gear, speed, muted) {
    if (!this.loops) return; const t = this.ctx.currentTime, dt = clamp(t - this.last, 0, 0.1), E = this.E, H = this.H, still = speed < 0.0067, to = (p, x, k) => p.setTargetAtTime(x, t, k); this.last = t; if (!(dt > 0) && this.begun) return; this.begun = true;
    const want = this.aim(rpm, gas, gear, still); if (still) this.gear = 1; const shifting = t < (this.shiftTill || 0), lim = this.cutAt !== undefined && still && t - this.cutAt < 0.06, idle = E.rpm[0] / E.rpm[1];
    // the crank has weight: free it follows late, in gear the road has it by the chain
    const tau = shifting ? H.shift * 0.38 : still ? H.heavy * (want > this.rev ? 1 : 1.3) : 0.035; this.rev += (want - this.rev) * (1 - Math.exp(-dt / tau));
    if (this.surge && !shifting) { this.surge = false; this.rev *= 0.985; }
    const n = clamp((this.rev - idle) / (1 - idle), 0, 1.03), low = (1 - n) ** 6;
    // no engine holds still: it hunts at tick-over and breathes a little even flat out
    this.lull += (Math.random() - 0.5) * dt * 9 - this.lull * dt * 2.2; this.tint += (Math.random() - 0.5) * dt * 7 - this.tint * dt * 1.6; const wob = this.lull * (0.004 + H.hunt * low), r = this.rev * E.rpm[1] * (1 + wob);
    to(this.clock.offset, r / E.per, 0.02);
    const load = lim || (shifting && !this.blip) ? 0 : shifting ? Math.max(gas, this.blip) : gas; this.gas += (load - this.gas) * (1 - Math.exp(-dt / (load > this.gas ? 0.045 : lim || shifting ? 0.012 : 0.07)));
    // how loud: tick-over, up through the pull, and with the throttle shut a good deal less
    const G = this.gas, pull = db(-12.4 + 3.7 * n ** 0.7 - 5.6 * low * (1 - G)), over = db(-17.6 + 8.1 * n ** 0.75 - 1.9 * low), [k, x] = between(E, r), w = share(x, E.fit), k2 = E.fit ? 1.8 : 1.2, a = Math.sin(G * Math.PI / 2) ** k2, b = Math.cos(G * Math.PI / 2) ** k2;
    const quiet = muted ? 0 : t < (this.gapTill || 0) ? 0.22 : 1; this.hush = muted; to(this.bus.gain, quiet * 1.13 * db(clamp(this.lull * 1.2, -0.8, 0.8)), quiet < 1 ? 0.008 : 0.03);
    for (let j = 0; j < E.at.length; j++) { const s = j === k ? w[0] : j === k + 1 ? w[1] : 0; if (!j) this.level(this.loops[0], s * (a * pull + b * over) * E.pull[0][1], t); else { this.level(this.loops[j], s * a * pull * E.pull[j][1], t); this.level(this.shut[j], s * b * over * E.over[j][1], t); } }
    to(this.air.gain, clamp(this.tint * 2.2, -2, 2) - (H.shut ?? 2.5) * (1 - G) * (1 - low), 0.08);
    this.stray(t, dt, n, gas, still, lim, muted);
  }
  level(L, v, t) { if (v < 1e-4) v = 0; if (v === L.was) return; L.was = v; L.g.gain.setTargetAtTime(v, t, 0.022); }

  // what an engine does by itself: bangs in a hot pipe once the throttle is shut, a beat that does not come
  stray(t, dt, n, gas, still, lim, muted) {
    const H = this.H; if (gas > 0.3) { this.hot = Math.min(1, (this.hot || 0) + dt * (0.3 + n)); this.shutAt = t; } else this.hot = Math.max(0, (this.hot || 0) - dt * 0.45); if (muted) return;
    if (lim && !this.wasLim) this.shot(this.bang(), 0.3 + 0.12 * Math.min(1, H.pops), t + 0.03); this.wasLim = lim;
    if (gas < 0.12 && n > 0.22 && t > (this.nextBang || 0) && Math.random() < dt * H.pops * 4.5 * this.hot * (n + 0.15)) { this.nextBang = t + 0.07 + Math.random() * 0.3; this.shot(this.bang(), (0.34 + 0.4 * n) * db(Math.random() * 4 - 2), t + 0.005); }
    if (H.miss && n < 0.6 && t > (this.nextGap || 0) && Math.random() < dt * H.miss * (still ? 1.2 : 0.6)) { const beat = this.E.per / (this.rev * this.E.rpm[1] * this.E.fires); this.gapTill = t + beat * 0.9; this.nextGap = t + 0.7; if (Math.random() < 0.5) this.shot(this.bang(), 0.3, t + beat * 1.1); }
  }

  // ---- the others. v: how fast they go for their machine. far: metres to the ear. on: near enough to be heard. -> how loud
  rival(e, i, style, v, far, on) {
    const c = this.ctx, t = c.currentTime, dt = clamp(t - (e.at ?? t), 0, 0.1), S = this.shelf; e.at = t; let E = ENGINES[style]; if (!E) { this.leave(e, t); return 0; }
    S.want(style); let mine = style; if (!S.has[style] && this.E && S.has[this.style]) { mine = this.style; E = this.E; } const pack = S.has[mine], H = HOW[mine], idle = E.rpm[0] / E.rpm[1];
    if (!e.lp) { e.lp = node(c, 'BiquadFilter', { type: 'lowpass', frequency: 3000, Q: 0.4 }); e.lp.connect(e.gain); e.on = new Map(); e.use = new Map(); e.rev = idle; e.gear = 1; e.v = v; e.turn = Math.random() * 40; e.f = e.goal = 5; e.fAt = t; e.push = e.pull = 1; e.vr = 0; }
    // the same machine as yours never runs level with it, and no two of them run level with each other
    const own = 1 + (((i * 5) % 7) - 3) * 0.017 + (style === this.style ? (i % 2 ? 0.055 : -0.06) : 0);
    // how fast it comes closer. Somebody put back on the road has not flown there
    if (e.far !== undefined && dt > 0.002) { const w = (far - e.far) / dt; if (Math.abs(w) < 130) e.vr += (w - e.vr) * (1 - Math.exp(-dt / 0.14)); } e.far = far; const bend = 1 / (1 + clamp(e.vr, -85, 85) / 343);
    if (dt > 0.002) { const w = (v - e.v) / dt; e.v = v; e.grow = (e.grow || 0) + (w - (e.grow || 0)) * (1 - Math.exp(-dt / 0.25)); if (e.grow < -0.05) e.pull = 0; else if (e.grow > -0.015) e.pull = 1; e.push += (e.pull - e.push) * (1 - Math.exp(-dt / 0.1)); if (Math.abs(e.push - e.pull) < 0.03) e.push = e.pull; }
    let g = 1; for (let q = 2; q < 6; q++) if (v >= SHIFTS[q - 1] * own) g = q; if (g !== e.gear && t - (e.changed ?? -9) > 0.6) { e.changed = t; e.shift = g > e.gear ? H.shift : 0.1; e.gear = g; }
    const shifting = t - (e.changed ?? -9) < (e.shift || 0), want = clamp(Math.max(v / SHIFTS[e.gear] / own, idle, e.gear === 1 && v > 0.004 ? 0.4 : 0), 0, 1); e.rev += (want - e.rev) * (1 - Math.exp(-dt / (shifting ? H.shift * 0.4 : v < 0.004 ? H.heavy : 0.09)));
    const rpm = e.rev * E.rpm[1] * own, ago = t - e.fAt, left = (e.f - e.goal) * Math.exp(-ago / 0.05); e.turn += e.goal * ago + (e.f - e.goal - left) * 0.05; e.f = e.goal + left; e.fAt = t; e.goal = rpm / E.per * bend;
    on = e.there = on && far <= (this.reach ?? 1e9) + (e.there ? 10 : 0);
    // which loops, and how much of each: near by the two around this speed, further off the closer one
    const use = e.use; use.clear(); if (on && pack) { const [k, x] = between(E, rpm), [p, q] = share(x, E.fit); e.close = far <= (this.edge ?? 1e9) + (e.close ? 8 : 0); if (e.close) { this.pick(use, E, k, p, e.push); this.pick(use, E, k + 1, q, e.push); } else this.pick(use, E, x < 0.5 ? k : k + 1, 1, e.pull); }
    else if (on && S.has[style] === null) use.set('plain', 1);
    for (const [k, L] of e.on) if (!use.has(k) || L.of !== mine) { L.g.gain.setTargetAtTime(0, t, 0.05); L.off(t + 0.4); e.on.delete(k); }
    for (const [k, w] of use) { let L = e.on.get(k); if (!L) { L = k === 'plain' ? this.plain(e, E) : this.join(e, pack[k], (k[0] === 'o' ? E.over : E.pull)[k === 'idle' ? 0 : +k.slice(1)][0], t); L.of = mine; e.on.set(k, L); } L.speed.setTargetAtTime(e.goal * L.per, t, 0.05); if (Math.abs(w - L.was) > 0.002) { L.was = w; L.g.gain.setTargetAtTime(w, t, 0.05); } }
    // air eats the top, and an exhaust points backwards: duller coming, sharper going
    const away = clamp(e.vr / 30, -1, 1), n = clamp((e.rev - idle) / (1 - idle), 0, 1); e.lp.frequency.setTargetAtTime(clamp(700 + 7800 * Math.exp(-far / 55) * (1 + 0.35 * away), 500, 11000), t, 0.09);
    return db(-17.7 + 6 * n ** 0.7 + 1.2 * away) * (shifting ? 0.3 : 1) * (0.6 + 0.4 * e.push);
  }
  pick(use, E, k, w, push) { if (w < 0.03) return; if (!k) use.set('idle', w * E.pull[0][1]); else { const a = Math.sin(push * Math.PI / 2), b = Math.cos(push * Math.PI / 2) * 0.6; if (a > 0.03) use.set('p' + k, w * a * E.pull[k][1]); if (b > 0.03) use.set('o' + k, w * b * E.over[k][1]); } }
  // one more loop for a rival, falling in step with the one that runs
  join(e, buf, turns, t) { const c = this.ctx, s = c.createBufferSource(), g = node(c, 'Gain', { gain: 0 }), per = buf.duration / turns; s.buffer = buf; s.loop = true; s.playbackRate.value = e.f * per; s.connect(g); g.connect(e.lp); s.start(t, ((e.turn % turns) / turns) * buf.duration); return { g, per, speed: s.playbackRate, was: 0, off: (at) => { s.stop(at); s.onended = () => { s.disconnect(); g.disconnect(); }; } }; }
  // nothing could be loaded: a bare drone so that somebody is there
  plain(e, E) { const c = this.ctx, o = node(c, 'Oscillator', { type: 'sawtooth', frequency: e.f * E.fires }), g = node(c, 'Gain', { gain: 0 }); o.connect(g); g.connect(e.lp); o.start(); return { g, per: E.fires, speed: o.frequency, was: 0, off: (at) => { o.stop(at); o.onended = () => { o.disconnect(); g.disconnect(); }; } }; }
  leave(e, t) { if (e.on) for (const [k, L] of e.on) { L.g.gain.setTargetAtTime(0, t, 0.05); L.off(t + 0.4); e.on.delete(k); } }
  // once a frame: how far off the last one is that still gets the whole engine, and the last one that is heard
  rank(list) { let n = 0; const d = (this.dist ||= []); for (const e of list) if (e.far !== undefined && e.heard) d[n++] = e.far; d.length = n; d.sort((a, b) => a - b); this.edge = d[NEAR - 1] ?? 1e9; this.reach = d[HEARD - 1] ?? 1e9; }
}
