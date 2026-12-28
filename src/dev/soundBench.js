// The sandbox's engine room: the game's own GameAudio, driven the way a race drives it, with nothing on the screen.
import { GameAudio } from '../game/audio.js';
import { BIKES } from '../game/bikes.js';
import { groundOf } from '../game/ground.js';
import { LostAudio } from '../game/lostAudio.js';
import { WEAPONS, UNIQUES, LOST, BIKE_GUNS } from '../game/weapons.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SHIFTS = [0, 0.13, 0.27, 0.45, 0.67, 1.001]; // physics.js: the same box, so the same revs
const EAR = { x: 0, y: 1.7, z: 0 };

// a ride everybody can compare: seconds, gas, brake
const RIDE = [[1.6, 0, 0], [0.16, 1, 0], [0.5, 0, 0], [0.2, 1, 0], [0.55, 0, 0], [0.3, 1, 0], [0.7, 0, 0], [11, 1, 0], [1.6, 0, 0], [2.2, 1, 0], [1, 0, 0], [3.4, 0, 0.8], [2, 0, 0]];
const STAND = 7; // the first seven are on the grid, clutch in

export class Bench {
  constructor() { this.bike = BIKES[0]; this.held = { gas: 0, brake: 0 }; this.v = 0; this.revs = 0; this.gear = 1; this.road = false; this.volume = 1; this.skid = null; this.ground = 'asphalt'; this.wet = false; this.tunnel = false; this.beds = false; this.pass = null; this.ride = null; this.engineOn = false; this.at = 0; }

  wake(bike = this.bike) {
    if (this.A && this.on === bike.id) return this.A;
    this.A?.dispose(); this.snd = null; this.bike = bike; this.on = bike.id; const A = (this.A = new GameAudio(bike.style)); A.ensure(); A.ctx.resume?.(); this.loud(this.volume);
    this.last = performance.now(); if (!this.raf) { const f = () => { this.raf = requestAnimationFrame(f); this.step(); }; f(); } if (this.kind) this.fetch(this.kind); return A;
  }
  // the sounds of everything on this page, so that the first press is already the real one
  fetch(kind) {
    this.kind = kind; const A = this.A; if (!A?.ready) return;
    if (kind === 'mounts') for (const id of Object.keys(BIKE_GUNS)) A.bikeGunOn(id);
    if (kind === 'hand' || kind === 'lost') A.guns.want([...Object.keys(WEAPONS), ...Object.keys(UNIQUES), ...Object.keys(LOST)]);
    if (kind === 'lost') { const L = (this.snd ||= new LostAudio(A)); for (const id of Object.keys(LOST)) if (LOST[id].act) L.want(id); }
  }
  loud(v) { this.volume = v; if (this.A?.master) this.A.master.gain.value = 0.5 * v; }
  sit(bike) { this.wake(bike); this.v = 0; this.revs = 0; this.engineOn = true; this.ride = null; this.road = false; }
  stop() { this.engineOn = false; this.ride = null; this.pass = null; this.skid = null; this.v = 0; this.revs = 0; }
  play(bike) { this.sit(bike); this.ride = { i: 0, t: 0 }; }
  past(bike) { this.wake(this.bike); this.pass = { bike, t: 0 }; }

  step() {
    const now = performance.now(), dt = Math.min(0.05, (now - this.last) / 1000), A = this.A; this.last = now; if (!A?.ready || !(dt > 0)) return;
    let gas = this.held.gas, brake = this.held.brake, road = this.road;
    if (this.ride) { const R = this.ride; R.t += dt; if (R.t > RIDE[R.i][0]) { R.t = 0; R.i++; } if (R.i >= RIDE.length) { this.ride = null; this.engineOn = false; } else { gas = RIDE[R.i][1]; brake = RIDE[R.i][2]; road = R.i >= STAND; } }
    this.drive(gas, brake, road, dt); this.gas = gas;
    A.updateListener(EAR, { x: 0, y: 0, z: 1 }); A.ensureAIEngines(1); A.setTunnel(this.tunnel ? 1 : 0); A.setWind(this.engineOn && road ? Math.min(1, this.v / 78) : 0, 0);
    if (this.engineOn) A.setEngine(this.revs, this.cut > 0 ? 0 : gas, this.gear, Math.min(1, this.v / 75)); else this.quiet();
    this.passing(dt); this.slipping(dt); this.snd?.work();
  }
  quiet() { const A = this.A; if (this.wasOn === false && !this.fresh) return; A.muted = true; A.setEngine(0, 0, 1, 0); A.muted = false; this.wasOn = false; }

  // speed, gear and revs as physics.js and Game.updateRevs have them
  drive(gas, brake, road, dt) {
    if (this.engineOn) this.wasOn = true; const b = this.bike, top = b.topSpeed, was = this.gear; this.cut = Math.max(0, (this.cut || 0) - dt);
    if (!road) {
      this.v = 0; this.gear = 1; const on = this.cut > 0 ? 0 : gas;
      if (b.electric) this.revs += (gas * 0.16 - this.revs) * (1 - Math.exp(-dt * 7));
      else { this.revs = clamp(on > this.revs ? Math.min(on, this.revs + 3.4 * on * (1 - 0.35 * this.revs) * dt) : this.revs - (this.cut > 0 ? 3.2 : 0.5 + 1.3 * this.revs) * dt, 0.05, 1); if (this.revs > 0.96) { this.cut = 0.055; this.A.shiftCut(); } }
      this.t0 = 0; return;
    }
    this.t0 = (this.t0 || 0) + dt; const f0 = this.v / top;
    this.v = clamp(this.v + (gas * b.accel * (1 - f0 * f0) - (gas ? 0 : 1.5 + 3 * f0) - brake * b.brake * 0.75) * dt, 0, top);
    const f = clamp(this.v / top, 0, 1); let g = 1; for (let i = 1; i < SHIFTS.length; i++) if (f >= SHIFTS[i - 1]) g = i; g = Math.min(5, g);
    let rpm = this.v < 0.5 ? gas * 0.5 : clamp(0.25 + 0.75 * ((f - SHIFTS[g - 1]) / (SHIFTS[g] - SHIFTS[g - 1])), 0, 1);
    if (b.electric) { g = 1; rpm = Math.max(f, this.v < 0.5 ? gas * 0.1 : 0); this.revs += (rpm - this.revs) * (1 - Math.exp(-dt * 7)); }
    else if (this.t0 < 1.5) this.revs += (Math.max(rpm, gas > 0.5 ? 0.62 * (1 - this.t0 / 1.5) : 0) - this.revs) * (1 - Math.exp(-dt * (5 + 12 * this.t0))); else this.revs = rpm;
    this.gear = g; if (g > was && gas > 0.5) this.A.shiftCut();
  }

  // a rival coming from behind, flat out, and away down the road
  passing(dt) {
    const P = this.pass; if (!P) { if (this.passed) { this.A.setAIEngine(0, 0, -999, 0, 0, false, this.passed); this.passed = null; } return; }
    P.t += dt; const top = P.bike.topSpeed, v = 0.45 + 0.4 * Math.min(1, P.t / 6), z = -95 + top * 0.55 * P.t; this.passed = P.bike.style; this.A.setAIEngine(0, 3.4, 0, z, v, true, P.bike.style); if (z > 170) this.pass = null;
  }

  // one tyre reading like skid.js gives, held by hand
  slipping(dt) {
    const S = this.skid, B = (this.B ||= { live: true, x: 0, y: 0, z: 0, rear: 0, front: 0, corner: 0, lock: 0, v: 0, on: true, air: false }), k = (key, to, tau = 0.09) => { B[key] += (to - B[key]) * (1 - Math.exp(-dt / tau)); };
    if (!S && B.rear < 0.004 && B.corner < 0.004) { if (this.skidding) { this.A.setTyres(null); this.skidding = false; } return; } this.skidding = true;
    const w = S?.what, v = S ? S.v : B.v; if (S) S.t = (S.t || 0) + dt; if (S && (w === 'lock' || w === 'brake')) S.v = Math.max(0, S.v - dt * (w === 'lock' ? 7 : 11)); const go = sm(v, 1.5, 6), hop = w === 'brake' ? 0.75 + 0.25 * Math.sin((S.t || 0) * 57) : 1;
    B.v = v; k('rear', !S ? 0 : w === 'lock' ? go : w === 'brake' ? 0.7 * go * hop : w === 'wide' ? 0.6 + 0.25 * Math.sin(S.t * 2.3) : w === 'spin' ? 0.75 : 0.05); k('front', !S ? 0 : w === 'brake' ? 0.5 * go : w === 'wide' ? 0.62 : 0); k('corner', !S ? 0 : w === 'wide' ? 0.8 : 0); k('lock', w === 'lock' ? 1 : 0, 0.05);
    B.on = !(S?.what === 'off'); B.kind = this.bike.style; const g = typeof this.ground === 'string' ? { road: this.ground, verge: this.ground } : this.ground;
    this.A.setTyres({ bikes: [B], dirt: !['asphalt', 'concrete'].includes(g.road), wet: this.wet, ground: g, kinds: [this.bike.style] }, EAR);
  }
  slide(what, v) { this.wake(); this.skid = what ? { what, v } : null; }

  // guns: d metres away, 0 is your own
  shot(id, lvl, d = 0) {
    const A = this.wake(), pos = d ? { x: d * 0.5, y: 1.2, z: d * 0.87 } : null;
    if (LOST[id]) { const L = (this.snd ||= new LostAudio(A)); L.want(id, lvl); L.play(id, d ? clamp(1.1 - d / 80, 0.15, 1) : 1); return; }
    const w = WEAPONS[id] || UNIQUES[id]; A.gunshot(d ? 0.9 : id === 'smg' || w?.base === 'smg' ? 0.55 : 1, pos, id, lvl);
  }
  lost(id, part) { const A = this.wake(), L = (this.snd ||= new LostAudio(A)); L.want(id); if (part === '!' && id === 'hush') L.hush(0.33); else L.play(id + part, 1); }
  mount(id, part) { this.kind ||= 'mounts'; this.wake().bikeGun(id, part === '!' ? true : part === '~' ? '~' : false, 1); }
}
export { BIKES, WEAPONS, LOST, BIKE_GUNS, groundOf };
