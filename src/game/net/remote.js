// ---------------------------------------------------------------------------
// A rider who is ridden somewhere else: another person, or a rival on a computer
// that is not the one deciding for them. Looks like an AIRider to the rest of
// the game. What it does comes in about twenty times a second; in between it
// carries on the way it was going, by the clock everybody shares, so a bike
// beside you is where its rider sees it and not where it was a moment ago.
//
// Whatever our own guns and elbows do to such a rider is written down in `due`
// and sent to the computer that owns them (race.js). Anything else that touches
// them here - blasts, trucks - happens over there as well, and is left alone.
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const F = { crashed: 1, air: 2, aim: 4, stun: 8, home: 16, immune: 32, burn: 64, slow: 128, brake: 256, out: 512 };
const AHEAD = 0.3; // s that a change of speed is believed to go on
const HOLD = 1.2; // s without news before they are left where they are
const SNAP = 25;  // m: too far out to glide back

export class RemoteRider {
  constructor(track, net, { human = 0, startS = 0, startLat = 0, vmax = 80, decel = 11, armorMax = 100, hpMax = 100, style } = {}) {
    Object.assign(this, { track, net, remote: true, human, s: startS, progress: startS, lateral: startLat, baseLat: startLat, vmax, accel: 10, decel, style, tough: 1 });
    this.near = { ahead: null, behind: null, side: null, truck: null };
    this.armorMax = this.armor = armorMax; this.hpMax = this.hp = hpMax; this.skill = 0.9; this.draft = 0;
    this.finishTime = null; this.stunPhase = 0; this.y = this.vy = 0; this.prevGy = null; this.eliminated = false; this.newRace();
    const me = this; // as somebody the aircraft and the falling chimneys can look at the way they look at the player
    this.as = { slip: 0, stun() {}, spec: { topSpeed: vmax }, get x() { return me.pose().x; }, get y() { return me.pose().y; }, get z() { return me.pose().z; }, get heading() { return me.pose().heading; },
      get speed() { return me._v; }, get crashed() { return me.down || me.eliminated; }, get stunTimer() { return me.stunTimer; }, get airborne() { return me.airborne; }, info: { get s() { return me.s; }, get lateral() { return me.lateral; } } };
  }
  newRace() {
    Object.assign(this, { q: null, due: null, _v: 0, _hit: 0, _ramp: 1, _slip: 0, slipSide: 0, _turn: 0, _slow: 0, _burn: 0, burnDps: 0, shockLock: 0, spareT: 0, latVel: 0, lean: 0, yawRate: 0, rel: 0, wheelie: 0, shoveWant: 0, stunTimer: 0,
      aiming: false, airborne: false, onBrakes: false, hold: null, form: 0, down: false, immune: false, aimAt: -1, armorRegenDelay: 0 });
  }

  // ---- what we do to them ----------------------------------------------------
  // only while our own weapon or our own bike is at it (net.own)
  owe() { return (this.due ||= { hits: [], v: 0, h: 0 }); }
  get speed() { return this._v; } set speed(v) { if (this.net.own) this.owe().v += v - this._v; else return; this._v = Math.max(0, v); }
  get hitV() { return this._hit; } set hitV(v) { if (this.net.own) this.owe().h += v - this._hit; else return; this._hit = v; }
  get throttleRamp() { return this._ramp; } set throttleRamp(v) { if (this.net.own) { const d = this.owe(); d.r = Math.min(d.r ?? 1, v); } }
  get slipT() { return this._slip; } set slipT(v) { if (this.net.own && v > this._slip) { const d = this.owe(); d.sl = Math.max(d.sl || 0, v); d.sd = this.slipSide; } }
  get turnT() { return this._turn; } set turnT(v) { if (this.net.own && v > this._turn) this.owe().tu = v; this._turn = v; }
  get slowT() { return this._slow; } set slowT(v) { if (this.net.own && v > this._slow) this.owe().sw = v; this._slow = v; }
  get burnT() { return this._burn; } set burnT(v) { if (this.net.own && v > this._burn) this.owe().bu = v; this._burn = v; }
  stun(d) { if (!this.net.own) return; const o = this.owe(); o.st = Math.max(o.st || 0, d); this.stunTimer = Math.max(this.stunTimer, Math.min(d, 0.3)); }

  // not to be shot at just now: lying on the road, shot a moment ago, or home
  get spared() { return !!this.human && (this.down || this.immune || this.finishTime !== null); }

  // what the plate will say to it over there, as far as we know. Never 'dead':
  // that is for their own computer to tell
  takeHit(dmg, stun, type) {
    if (this.armor >= 1) { const d = type === 'corrosive' ? dmg * 2 : dmg, spill = d - this.armor; this.armor = Math.max(0, this.armor - d); if (spill <= 0) return 'armor'; this.hp = Math.max(1, this.hp - spill); return 'hit'; }
    this.hp = Math.max(1, this.hp - dmg); return 'hit';
  }

  // ---- what they do ------------------------------------------------------------
  // a row of numbers: see `row` and `mine` in race.js
  hear(r, at) {
    if (this.q && at <= this.q.at) return; const f = r[6], was = this.q, gap = was ? at - was.at : 0, on = gap > 0.02 && gap < 0.5, a = on ? clamp((r[3] - was.v) / gap, -22, 14) : 0, la = on ? clamp((r[4] - was.lv) / gap, -16, 16) : 0;
    this.q = { at, s: r[1], lat: r[2], v: r[3], lv: r[4], lean: r[5], y: r[10] || 0, vy: r[11] || 0, a: on ? (was.a + a) / 2 : 0, la: on ? (was.la + la) / 2 : 0 }; // how it changes, over the last few words
    this.hp = r[7]; this.armor = r[8]; this.aimAt = r[9]; this.airborne = !!(f & F.air); this.aiming = !!(f & F.aim); this.immune = !!(f & F.immune); this.onBrakes = !!(f & F.brake);
    const st = !!(f & F.stun); if (st && this.stunTimer <= 0) this.hitReactT = 0.9; this.stunTimer = st ? 0.25 : Math.min(this.stunTimer, 0.05);
    this._burn = f & F.burn ? 0.5 : 0; this._slow = f & F.slow ? 0.5 : 0; const lay = this.down; this.down = !!(f & F.crashed); if (this.down && !lay) this.crashV = this._v; if (f & F.home) this.finishTime ??= at;
    if (this.human) { this.want = r[12] || 0; this.wheelie = r[13] || 0; this.ax = r[14] || 0; this.ay = r[15] || 0; }
    if (f & F.out && !this.eliminated && this.outT === undefined) this.outT = at; // word of how is on its way
    if (!was || (lay && !this.down) || Math.abs(this.q.s - this.s) > SNAP) this.jump();
  }
  jump() { const q = this.q; this.s = q.s; this.lateral = q.lat; this._v = q.v; this.latVel = q.lv; this.lean = q.lean; this.rel = this.want || 0; }

  step(dt, raceT) {
    const q = this.q; if (!q) return; const age = clamp(raceT - q.at, -0.1, HOLD), late = raceT - q.at > HOLD, k = (r) => 1 - Math.exp(-dt * r);
    if (this.stunTimer > 0) { this.stunTimer -= dt; this.stunPhase += dt; }
    this._hit *= Math.exp(-dt * 4); if (this._burn > 0) this._burn -= dt; if (this._slow > 0) this._slow -= dt;
    const end = this.track.length - 4, on = clamp(age, 0, AHEAD), v1 = Math.max(0, q.v + q.a * on), goal = Math.min(q.s + q.v * age + q.a * on * (age - on / 2), end), off = goal - this.s, v0 = this._v, l0 = this.latVel;
    this._v += ((late ? 0 : v1) - this._v) * k(12);
    // glide onto their line; never backwards along the road, unless they really are behind
    let ds = this._v * dt; ds += (off - ds) * k(9); if (ds < 0 && off > -6) ds = 0; this.s = clamp(this.s + ds, 0, end); this.progress = Math.max(this.progress, this.s);
    const side = clamp(age, 0, 0.25), lat = q.lat + q.lv * side + q.la * side * side / 2; this.lateral += this.latVel * dt; this.lateral += (lat - this.lateral) * k(11); this.latVel += ((late ? 0 : q.lv + q.la * side) - this.latVel) * k(14);
    this.lean += (q.lean - this.lean) * k(16); if (this.human) this.rel += wrap(this.want - this.rel) * k(16);
    const sm = this.track.interpAt(this.s), g = this.track.heightAt(this.s); this.yawRate = -this._v * sm.curv + (this.latVel - l0) / dt / Math.max(this._v, 5);
    this._ramp = clamp((this._v - v0) / dt > -2 ? this._ramp + dt * 3 : this._ramp - dt * 6, 0, 1);
    if (this.airborne) { this.y = Math.max(g, q.y + q.vy * age - 4.9 * age * Math.abs(age)); this.vy = q.vy - 9.81 * age; } else { this.y = g; this.vy = 0; }
  }

  pose() {
    const sm = this.track.interpAt(this.s); return { x: sm.x + sm.nx * this.lateral, y: this.airborne ? this.y : sm.y, z: sm.z + sm.nz * this.lateral, lean: this.lean,
      heading: sm.angle + (this.human ? this.rel : clamp(Math.atan2(this.latVel, Math.max(this._v, 2)), -0.45, 0.45) * clamp(this._v / 5, 0, 1)) };
  }
}
