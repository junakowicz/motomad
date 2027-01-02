// AI riders: kinematic spline followers with a corner-speed lookahead
// (v = sqrt(a_lat / |curvature|), backed off by braking distance). The curvature
// is that of the line they are on: the best one through the road (bestLine.js) for
// as much of it as they know how to use, and the bend of the road itself as soon
// as somebody has pushed them off it. No two of them ride it the same way: one turns
// in early and another late, one likes the left side and another the right, and nobody
// gets every bend alike. What that costs them is what it costs on a real road. Fair play:
// they obey the very same physics as the player, on a machine measured against
// the player's own (bikes.js: dial says how closely) (engine, top speed,
// grip, brakes, slipstream) and no rubber band. What differs is the rider:
// skill is how boldly they take a corner, style (rivals.js) is how they race.

import { bestLine } from './bestLine.js';
import { surfaceMods } from './bikes.js';
import { Springs } from './springs.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const PLAIN = { brake: 0.7, exit: 1, tight: 0, line: 1, weave: 1, slip: 0, fade: 0, react: 0, tow: 0, block: 0, push: 0, form: 0 };

export class AIRider {
  constructor(track, bike, { skill = 0.93, style = PLAIN, startS = 0, startLat = 0 } = {}) {
    this.style = style;
    this.near = { ahead: null, behind: null, side: null, truck: null }; // who is around, set by the game
    // armour: a full pistol charge minus one shot strips it (4 x 25),
    // only then do hits stun — riders fight back longer now
    this.armorMax = 100;
    this.armor = this.armorMax;
    this.armorRegenDelay = 0;
    // life underneath the plate — at zero the rider is out of the stage
    this.hpMax = 100;
    this.hp = this.hpMax;
    // elemental status timers (incendiary / shock / cryo)
    this.burnT = 0;
    this.burnDps = 0;
    this.shockLock = 0;
    this.slowT = 0;
    this.track = track; if (track.samples) bestLine(track);
    this.cut = clamp(style.line ?? 1, 0, 1); // how much of the best line they ride,
    this.late = style.late || 0;             // how many metres after it they turn in (less than 0: before), this time
    this.lane = style.lane || 0;             // and how far beside it they keep (+ = left), and
    this.lateTo = this.late; this.laneTo = this.lane;
    this.onIt = 1;                           // whether they are on it just now
    const mod = surfaceMods(track.def, bike);
    // the same numbers BikePhysics gives the player, nothing held back
    const grip = bike.grip * mod.grip;
    this.vmax = bike.topSpeed * mod.topSpeed;
    this.maxLat = Math.min(grip, Math.tan(bike.maxLean)) * 9.81;
    this.accel = bike.accel * mod.accel;
    this.decel = bike.brake * (0.35 + 0.65 * Math.min(1, grip));
    this.draft = 0; // slipstream, 0..1: set by the game, as it is for the player
    this.skill = skill;
    this.s = startS;
    this.progress = startS; // A->B stage: progress IS the track position
    this.speed = 0;
    this.lateral = startLat;
    this.baseLat = startLat;
    this.lean = 0;
    this.wanderPhase = Math.abs(startLat) * 7 + skill * 20;
    this.finishTime = null;
    this.stunTimer = 0;
    this.stunPhase = 0;
    this.aiming = false; // pistol out: one hand on the bars, less cornering
    this.swinging = false; // and the same while they hit somebody (roadBlows.js)
    this.latVel = 0; // sideways speed — drives the visual heading
    this.shoveWant = 0; // elbowed aside (+ = left): steered into, see below
    this.hitV = 0; // sideways speed a collision has knocked into them
    this.yawRate = 0;
    // throttle hand: rolls back on after a hit instead of snapping to full
    this.throttleRamp = 1;
    // vertical state: AI take jumps ballistically, same rule as the player
    this.y = 0;
    this.vy = 0;
    this.airborne = false;
    this.springs = new Springs(track.def.surface === 'dirt');
    this.prevGy = null;
    this.newRace();
  }

  // a fresh day: some are better or worse than usual, most hardly change
  newRace() {
    this.form = (Math.random() + Math.random() - 1) * this.style.form * 3;
    this.hold = null; // a speed they choose to stay under, set from outside (crewRide.js)
    this.slipT = 0;   // running wide after a botched braking zone
    this.slipSide = 0;
    this.onBrakes = false;
  }

  // on the same springs as the player (springs.js): small humps go into them,
  // a big one throws the bike, and then it flies until it comes down
  updateVertical(dt) {
    const gy = this.track.heightAt(this.s), sp = this.springs;
    if (this.prevGy === null) { this.prevGy = gy; sp.at(gy); }
    if (this.airborne) {
      this.vy -= 9.81 * dt; this.y += this.vy * dt;
      if (this.y <= gy) { this.y = gy; this.airborne = false; sp.land(gy, this.vy); }
    } else {
      const raw = (gy - this.prevGy) / dt, gv = Math.abs(raw) > 30 ? 0 : raw; // put somewhere else: no push
      if (gv !== raw || this.speed < 9) sp.at(gy);
      this.y = gy; this.vy = gv; if (this.speed >= 9 && sp.step(gy, gv, dt)) { this.airborne = true; this.vy = sp.v; }
    }
    this.prevGy = gy;
  }

  // how much the way they take bends at this sample of the road. on: the sample of the best line they are at there, which is
  // another one for somebody who turns in late. Their way is the road and what the line adds to it, and these two no longer fit as well
  bend(sm, on = sm) { return on.lk === undefined ? sm.curv : sm.curv + (on.lk - on.curv) * this.cut * this.onIt; }

  // shot by the player: no steering for `d` seconds
  stun(d) {
    this.stunTimer = Math.max(this.stunTimer, d);
  }

  // weapon damage routes through the plate first, then starts draining
  // life. Returns 'armor' (clang), 'hit' (stunned, bleeding) or 'dead'.
  takeHit(dmg, stunDur, type) {
    this.armorRegenDelay = 6;
    if (this.armor >= 1) {
      // corrosive dissolves plate twice as fast, then bites flesh gently
      const aDmg = type === 'corrosive' ? dmg * 2 : dmg;
      const spill = aDmg - this.armor; // what's left after the plate cracks
      this.armor = Math.max(0, this.armor - aDmg);
      if (spill <= 0) return 'armor';
      // the hit broke through mid-swing: the remainder bites flesh
      this.hp = Math.max(0, this.hp - (type === 'corrosive' ? spill * 0.25 : spill));
      this.stun(stunDur * 0.6);
      return this.hp <= 0 ? 'dead' : 'hit';
    }
    this.hp = Math.max(0, this.hp - (type === 'corrosive' ? dmg * 0.5 : dmg));
    this.stun(stunDur);
    return this.hp <= 0 ? 'dead' : 'hit';
  }

  step(dt, raceT) {
    // elemental aftereffects tick in both branches (stunned or riding).
    // Burn never kills: elimination stays exclusive to the aiHit funnel so
    // contract credit and the RIDER OUT flow need no special cases.
    if (this.burnT > 0) {
      this.burnT -= dt;
      // drain toward the 1 hp floor, never up to it — a rider already under
      // it (fractional spill math) must not be healed by catching fire
      if (this.hp > 1) this.hp = Math.max(1, this.hp - this.burnDps * dt);
      this.armorRegenDelay = Math.max(this.armorRegenDelay, 0.5);
    }
    if (this.shockLock > 0) this.shockLock -= dt;
    if (this.slowT > 0) this.slowT -= dt;
    // armour knits back together once nobody has tagged them for a while
    if (this.armorRegenDelay > 0) this.armorRegenDelay -= dt;
    else this.armor = Math.min(this.armorMax, this.armor + 3 * dt);
    const track = this.track;
    const prevLat = this.lateral;
    this.hitV *= Math.exp(-dt * 4);

    if (this.stunTimer > 0) {
      // hands off the bars: coast with a tank-slapper wobble, drifting to
      // the outside of whatever bend the track is making
      this.stunTimer -= dt;
      this.stunPhase += dt;
      const sm = track.interpAt(this.s);
      this.speed = Math.max(this.speed - 8 * dt, 5);
      // centrifugal drift to the OUTSIDE of the bend (curv > 0 = right turn,
      // outside = +lateral/left)
      this.lateral += (sm.curv * this.speed * this.speed * 1.5 + this.hitV) * dt;
      const limL = Math.min(sm.wallL ?? sm.wallD, track.wallDist) - 1.2;
      const limR = Math.min(sm.wallR ?? sm.wallD, track.wallDist) - 1.2;
      const past = this.lateral > limL || this.lateral < -limR;
      if (past && track.openAt(sm, Math.sign(this.lateral))) { // nothing there to scrape along
        this.speed = Math.max(this.speed - 7 * dt, 4);
        if (Math.abs(this.lateral) > track.wallDist + 1.6) this.fell = true;
      } else if (past) {
        this.lateral = clamp(this.lateral, -limR, limL);
        this.speed = Math.max(this.speed - 14 * dt, 4); // scraping the barrier
      } else if (Math.abs(this.lateral) > track.halfWidth) {
        this.speed = Math.max(this.speed - 7 * dt, 4); // on the grass
      }
      this.lean = Math.sin(this.stunPhase * 9) * 0.25;
      this.throttleRamp = 0.2; // hands off the bars: no drive to roll on yet
      const dp = this.speed * dt;
      this.s = Math.min(this.s + dp, track.length - 4);
      this.progress += dp;
      if (this.finishTime === null && this.progress >= track.finishS) {
        this.finishTime = raceT;
      }
      this.latVel += ((this.lateral - prevLat) / dt - this.latVel) * Math.min(1, dt * 8);
      this.updateVertical(dt);
      return;
    }

    // corner-speed lookahead over the next ~160 m. Aiming costs grip: one
    // hand on the bars means the same lean-restriction rule the player has.
    // How much of the brakes they plan on is the rider's nerve (0.7 is usual);
    // nobody can stop harder than the bike does.
    const st = this.style;
    const bold = this.skill + this.form - st.fade * (clamp(this.progress / track.finishS, 0, 1) - 0.5) - (this.slipT > 0 ? 0.16 : 0);
    let allowed = this.vmax;
    const latCap = this.aiming || this.swinging ? this.maxLat * 0.6 : this.maxLat;
    for (let d = 0; d < 160; d += 8) {
      const sm = track.sampleAt(this.s + d + this.speed * 0.15);
      const nerve = clamp(bold + st.tight * clamp((Math.abs(sm.curv) - 0.0062) / 0.0025, -1, 1), 0.5, 0.97);
      const vc = Math.sqrt(latCap / Math.max(Math.abs(this.bend(sm, track.sampleAt(sm.s - this.late))), 1e-4)) * nerve;
      allowed = Math.min(allowed, Math.sqrt(vc * vc + 2 * st.brake * this.decel * d));
    }
    if (this.slowT > 0) allowed *= 0.65; // cryo: the engine ices over

    let target = allowed;
    // past the finish line: cruise out and pull up before the road ends
    if (this.progress > track.finishS) target = Math.min(target, 10);
    if (raceT < st.react) target = 0; // still asleep on the grid
    if (this.hold !== null) target = Math.min(target, Math.max(this.hold, this.speed - 5 * dt)); // rolled off, not braked
    const { ahead: A, behind: Bh, side: Sd } = this.near, tail = A && A.ally && Math.abs(A.lat - this.lateral) < 1.3;
    if (tail && A.ds < 11) target = Math.min(target, A.v + Math.max(0, A.ds - 5) * 1.2); // nobody rides into the back of a friend
    // not clear of the truck yet: follow it rather than ride into it
    const block = this.near.truck;
    if (block && block.ds > 0 && Math.abs(block.lat - this.lateral) < 2.5) target = Math.min(target, block.v + Math.max(0, block.ds - 7) * 1.1);

    // Longitudinal envelope — the same shape the player rides under
    // (physics.js). AI stay kinematic (they pick a target speed and hold a
    // line), but they do not BUY that speed for free: torque tapers
    // toward terminal, air pushes back, and a leaned-over bike puts less
    // thrust on the road. Without this they pulled 7x the player's
    // acceleration at 230 km/h and could cruise past the player's
    // drag-imposed ceiling.
    const v = this.speed;
    const latFrac = v > 2 ? Math.min(1, (9.81 * Math.tan(Math.abs(this.lean))) / latCap) : 0;
    const spare = Math.sqrt(Math.max(0, 1 - latFrac * latFrac)); // grip not spent on cornering
    const drag = 0.0011 * v * v * (1 - 0.45 * this.draft) + 0.4; // aero + rolling resistance
    if (v < target) {
      // throttle rolls back on after a hit rather than snapping to full
      this.throttleRamp = Math.min(1, this.throttleRamp + dt * 0.9);
      // torque tapers as the bike approaches its terminal velocity
      let drive = this.accel * Math.max(0, 1 - Math.pow(Math.max(0, v) / this.vmax, 3));
      // friction ellipse: grip spent on cornering isn't available to drive.
      // Softened the same way the player's is — half the thrust survives
      // full lean, arcade forgiveness over strict physics.
      drive *= 0.5 + 0.5 * spare;
      drive *= 1 - (1 - st.exit) * latFrac; // a timid wrist while leaned over
      drive *= this.throttleRamp * (st.gas ?? 1); // a nervous rider never opens it fully
      const a = drive - drag;
      this.speed = Math.min(target, Math.max(0, v + a * dt));
      if (v < target - 1) this.onBrakes = false;
    } else {
      // each hard braking zone is one chance to get it wrong
      if (!this.onBrakes && v > target + 1 && v > 18) {
        this.onBrakes = true;
        if (st.vary) { this.lateTo = (st.late || 0) + (Math.random() * 2 - 1) * st.vary; this.laneTo = (st.lane || 0) + (Math.random() * 2 - 1) * st.vary * 0.08; } // and never quite like the last one
        if (this.slipT <= 0 && Math.random() < st.slip) {
          this.slipT = 1.6 + Math.random();
          this.slipSide = Math.sign(track.sampleAt(this.s + 40).curv) || 1; // outside of the bend (+ = left)
          this.throttleRamp = 0.3;
        }
      }
      this.throttleRamp = Math.min(1, this.throttleRamp + dt * 0.9);
      this.speed = Math.max(target, v - (this.decel * (0.78 + 0.22 * spare) + drag) * dt);
    }

    // how far along the road that is: the inside of a bend is the shorter way round, and going across takes some of it
    const here = track.sampleAt(this.s), dp = (Math.sqrt(Math.max(0, this.speed * this.speed - this.latVel * this.latVel)) / clamp(1 + here.curv * this.lateral, 0.8, 1.25)) * dt;
    this.s = Math.min(this.s + dp, track.length - 4);
    this.progress += dp;

    // line: the best one, + slow personal wander
    // (curv sign: NEGATIVE for left turns; inside of a left turn is +lateral)
    this.wanderPhase += dt * 0.4;
    const ahead = track.sampleAt(this.s + 25);
    const wander = Math.sin(this.wanderPhase) * 1.5 * st.weave;
    this.late += clamp(this.lateTo - this.late, -4 * dt, 4 * dt); this.lane += clamp(this.laneTo - this.lane, -0.4 * dt, 0.4 * dt);
    const sm = track.interpAt(this.s), on = track.interpAt(this.s - this.late), rim = track.halfWidth - 1.5, way = clamp((on.lo || 0) * this.cut + this.lane, -rim, rim), own = clamp(way + this.baseLat * 0.4 + wander, -rim, rim);
    let line = own;
    const miss = Math.abs(this.lateral - way); this.onIt = clamp((4 - miss) / 2, 0, 1); // two metres off it is still the same bend, four are not
    // racecraft: what they do about the riders around them
    const open = 1 - Math.min(1, Math.abs(ahead.curv) * 150);
    if (st.tow && A && open > 0) { // sit in their wake, then swing out and go
      const want = A.ds > 7 ? A.lat : A.lat + (A.lat > 0 ? -2.4 : 2.4);
      line += (want - line) * st.tow * open * clamp((42 - A.ds) / 14, 0, 1);
    }
    if (tail && A.ds < 22) line += (A.lat + (this.lateral < A.lat ? -2.6 : 2.6) - line) * 0.8;
    if (Bh && Bh.ally) { // you want to come by: out of your way, on the side that has the room
      if (Bh.you && Bh.ds < 24 && Math.abs(Bh.lat - this.lateral) < 2.2) { const d = this.lateral < Bh.lat ? -1 : 1, x = Bh.lat + d * 2.8; line += ((Math.abs(x) > track.halfWidth - 1.3 ? Bh.lat - d * 2.8 : x) - line) * 0.8; }
    } else if (st.block && Bh && Bh.ds > 4) line += (Bh.lat - line) * st.block * 0.8 * clamp((26 - Bh.ds) / 8, 0, 1);
    const push = Sd && Sd.ally ? -1 : st.push; // elbows are for the others
    if (push && Sd) {
      const d = Math.sign(Sd.lat - this.lateral) || 1;
      line += (Sd.lat - d * (push > 0 ? 0.95 : 3) - line) * Math.min(1, Math.abs(push)) * 0.8;
    }
    // a truck is seen from afar: pick a side once, and hold it until past
    const Tk = this.near.truck;
    if (!Tk) this.passSide = 0;
    else {
      const room = track.halfWidth - 0.9;
      if (!this.passSide) {
        const cost = (s) => { const x = Tk.lat + s * 3.5; return Math.abs(x - this.lateral) + (Math.abs(x) > room ? 50 : Math.abs(x) > room - 1.6 ? 3 : 0); };
        this.passSide = cost(1) <= cost(-1) ? 1 : -1;
      }
      line = this.passSide > 0 ? Math.max(line, Tk.lat + 3.5) : Math.min(line, Tk.lat - 3.5);
    }
    if (this.slipT > 0 && !Tk) { this.slipT -= dt; line = this.slipSide * (track.halfWidth - 0.4); }
    const edge = track.halfWidth - (Tk ? 0.8 : this.slipT > 0 ? 0.4 : 1.5);
    const targetLat = clamp(line, -edge, edge);
    // line changes are STEERED, not slid: lateral velocity accelerates
    // toward the target under a lateral-g budget, so every move arcs like countersteering
    // instead of a constant-rate rail glide. On the line that budget is the grip of the
    // tyres, for the bend and the way across together. Whoever gets out of somebody's
    // way may throw the bike over harder than that for a moment
    const latErr = targetLat - this.lateral;
    const speedFac = clamp(this.speed / 16, 0, 1);
    const turn = Tk ? Math.min(this.speed * 0.8, 3) : 0; // walking pace, bars on the lock: round whatever is in the way
    const maxLatV = Math.max((1.0 + 0.14 * this.speed) * speedFac, turn);
    const maxLatA = Math.max((latCap * 0.45 + 0.6) * speedFac + 0.2, turn * 2);
    const calm = clamp(1.5 - Math.abs(targetLat - own), 0, 1), along = (Math.abs(way) < rim ? on.ld || 0 : 0) * this.cut * this.speed * calm; // the line goes across by itself, and they go with it unless they are after something else
    const wantV = clamp(along + latErr * 1.4, -maxLatV, maxLatV) + (this.shoveWant + this.hitV) * speedFac;
    const prevLatVel = this.latVel;
    const budget = maxLatA + (Math.abs(this.shoveWant) * 1.2 + Math.abs(this.hitV) * 7) * speedFac; // contact is worth a harder swerve
    const bent = this.speed * this.speed * sm.curv, spareA = Math.max(0.15 * latCap, budget * (1 - calm)) * speedFac + 0.2; // what the bend itself takes, and what there always is
    this.latVel += clamp(wantV - this.latVel, Math.min(-spareA, bent - latCap) * dt, Math.max(spareA, bent + latCap) * dt);
    this.lateral += this.latVel * dt;
    const latAcc = (this.latVel - prevLatVel) / dt;

    // lean from BOTH cornering and the line-change g — a bike banks into a
    // lateral move, it doesn't slide flat. (curv < 0 = left turn; lean > 0
    // = leaning left; +latVel is a leftward move.)
    // knocked wide in a bend: the barrier holds them here as it does in a stun
    const lim = Math.min((this.lateral > 0 ? sm.wallL : sm.wallR) ?? sm.wallD, track.wallDist) - 1.2;
    if (Math.abs(this.lateral) > lim && !track.openAt(sm, Math.sign(this.lateral))) { this.lateral = clamp(this.lateral, -lim, lim); this.latVel = 0; }
    this.yawRate = -this.speed * sm.curv + latAcc / Math.max(this.speed, 5);
    const v2 = this.speed * this.speed, next = track.sampleAt(this.s + this.speed * 0.26), turning = -v2 * (this.bend(here, on) - here.curv); // of the move across, what belongs to the line
    const targetLean = clamp(Math.atan2(-v2 * (track.interpAt(this.s + this.speed * 0.26).curv + this.bend(next, track.sampleAt(next.s - this.late)) - next.curv) + (latAcc - turning) * 0.6, 9.81), -0.9, 0.9);
    // same roll the player's bike does: eased in, caught, and ahead of the turn
    this.leanV = (this.leanV || 0) + (49 * (targetLean - this.lean) - 12.6 * (this.leanV || 0)) * dt;
    this.leanV = clamp(this.leanV, -1.8, 1.8);
    this.lean += this.leanV * dt;

    if (this.finishTime === null && this.progress >= track.finishS) {
      this.finishTime = raceT;
    }
    this.updateVertical(dt);
  }

  pose() {
    // interpolated, NOT nearest-sample — this is what keeps AI motion smooth
    const sm = this.track.interpAt(this.s);
    return {
      x: sm.x + sm.nx * this.lateral,
      y: this.airborne ? this.y : sm.y,
      z: sm.z + sm.nz * this.lateral,
      // heading follows the ACTUAL velocity (forward + lateral), so line
      // changes read as steering instead of a sideways pull (fades out at
      // standstill so grid bikes sit straight)
      heading: sm.angle + clamp(Math.atan2(this.latVel, Math.max(this.speed, 2)), -0.45, 0.45) *
        clamp(this.speed / 5, 0, 1),
      lean: this.lean,
    };
  }
}
