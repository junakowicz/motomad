import * as THREE from 'three';
import { poseBike } from './bikeMesh.js';
import { HIPS, poseRider } from './rider.js';
import { cycleGun, fireGun } from './guns.js';

// ---------------------------------------------------------------------------
// RideBody — mass for a machine and the person on it. It reads what the bike is
// doing (never changes it) and answers with sprung movement: forks dive, the
// back squats, the rider shifts BEFORE the lean arrives, braces under brakes,
// gets shoved by wind, landings and their own gun.
//
// Signs: lean > 0 and slip > 0 are to the left; bike space is x left, y up,
// z forward, so leaning a body part left is a negative rotation about z.
// ---------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
class Spring { // w rad/s, d damping ratio
  constructor(w, d, x = 0) { this.w = w; this.d = d; this.x = x; this.v = 0; }

  go(t, h, f = 0) { this.v += (this.w * this.w * (t - this.x) - 2 * this.d * this.w * this.v + f) * h; this.x += this.v * h; return this.x; }

  hit(peak) { this.v += peak * this.w * Math.exp(this.d); } // an impulse that swings about `peak` far
}
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const noise = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash(i) * (1 - u) + hash(i + 1) * u) * 2 - 1; };
const _inv = new THREE.Matrix4(), _a = new THREE.Vector3(), _s = new THREE.Vector3();

const LEVEL = 0.5; // a chest folds down until it lies flat, never head first

export class RideBody {
  constructor(pm, { dirt = false, seed = 0, hang = 1 } = {}) {
    this.hang = hang; // how far this rider climbs off in a bend
    this.pm = pm; this.dirt = dirt; this.mx = pm.style === 'cross'; this.seed = seed * 17.3; this.t = seed * 3.7;
    const S = (w, d, x) => new Spring(w, d, x);
    this.cf = S(this.mx ? 11 : 14, 0.38); this.cr = S(this.mx ? 11 : 13, 0.42); this.steer = S(20, 0.62);
    // each part of the body on its own clock: hips early and unhurried, the
    // chest with the bike, the knee once the hips are across, the head first
    this.shift = S(5.6, 1); this.lead = S(6.6, 0.95); this.knee = S(9, 0.9); this.rise = S(8, 0.9); this.tuck = S(3.2, 1); this.axB = 0; this.brace = S(6.5, 0.95); this.stand = S(6.5, 0.85); this.bob = S(11, 0.7);
    this.pitch = S(7, 0.95); this.twist = S(9, 0.75); this.sway = S(9, 0.85); this.headP = S(9, 0.95); this.headY = S(7, 1); this.headR = S(9, 0.9); this.seatZ = S(5.5, 1); this.sit = 0;
    this.rock = S(12, 0.26); // the whole bike, rung like a bell by a collision
    this.outL = S(7, 0.85); this.outR = S(7, 0.85); this.down = S(7, 0.9, 1);
    this.kz = S(24, 0.5); this.kp = S(24, 0.5); this.kr = S(24, 0.5);
    this.ax = 0; this.v = null; this.lr = 0; this.lean = 0; this.dist = 0; this.S = { kick: { z: 0, p: 0, r: 0 }, steerQ: pm.rig.steerQ, pivot: pm.rig.pivot };
    this.arm = null; this.sw = this.swAt = null; // something to hit with, from the saddle (roadBlows.js)
    this.wantGun = false; this.aimPt = new THREE.Vector3(0, 1, 60); this.aimed = false; this.staticTilt = 0; this.slap = 0;
  }

  reset() { for (const k in this) if (this[k] instanceof Spring) { this[k].x = k === 'down' ? 1 : 0; this[k].v = 0; } this.v = null; this.ax = 0; this.lean = 0; this.lr = 0; this.wantGun = false; this.pm.rider.gunUp = 0; this.slap = 0; this.arm?.hide(); }

  // the shot goes hand -> wrist -> shoulder -> spine -> neck, and nudges the bike
  fire() {
    const g = this.pm.rider.gun; if (!g) return; const k = g.kick, j = 0.8 + Math.random() * 0.4; fireGun(g);
    for (const s of [this.kz, this.kp, this.kr]) { s.w = k.w; s.d = k.d; }
    this.kz.hit(k.z * j); this.kp.hit(k.p * j); this.kr.hit(k.r * (Math.random() - 0.35) * 1.6);
    this.twist.hit(-0.2 * k.body * j); this.pitch.hit(-0.11 * k.body); this.headP.hit(-0.07 * k.body); this.sway.hit(0.05 * k.body); this.steer.hit(-0.025 * k.body); this.cr.hit(0.008 * k.body);
  }

  // struck by a round: thrown away from it, hands fighting the bars
  struck(k = 1, side = Math.random() < 0.5 ? 1 : -1) { this.pitch.hit(-0.5 * k); this.twist.hit(0.55 * side * k); this.sway.hit(0.32 * side * k); this.headP.hit(-0.45 * k); this.headR.hit(0.4 * side * k); this.slap = Math.max(this.slap, k); }

  land(impact) { const q = clamp(impact / 9, 0, 1.4); this.cf.v += q * 1.5 * (this.mx ? 1.7 : 1); this.cr.v += q * 1.6 * (this.mx ? 1.7 : 1); this.bob.v -= q * 1.9; this.pitch.hit(0.28 * q); this.headP.hit(0.24 * q); }

  bump(side, k = 1) { this.sway.hit(0.16 * side * k); this.headR.hit(0.14 * side * k); this.steer.hit(0.05 * side * k); }

  // two bikes meet. side: which way we are thrown (+ left); k 0..1 how hard;
  // fore: +1 we were hit from behind, -1 we ran into somebody
  impact(side, k, fore = 0) {
    this.rock.hit(side * (0.05 + 0.2 * k)); this.sway.hit(-side * (0.12 + 0.26 * k)); this.headR.hit(-side * (0.12 + 0.34 * k)); // body stays where it was, bike goes
    this.twist.hit(side * 0.3 * k); this.steer.hit(side * (0.05 + 0.12 * k)); this.pitch.hit(-fore * (0.12 + 0.4 * k)); this.headP.hit(-fore * (0.1 + 0.42 * k));
    this.cf.v += k * (fore < 0 ? 1.5 : 0.5); this.cr.v += k * (fore > 0 ? 1.3 : 0.5); this.bob.v += k * 0.5; this.slap = Math.max(this.slap, k * 0.8);
  }

  // i: speed, lean, yaw (rad/s), want (lean asked for, rad), slip, top, throttle,
  //    brake, airborne, wheelie, onRoad, look (rad, + left), oneHand, stun
  update(dt, i) {
    if (dt <= 0) return; const pm = this.pm, r = pm.rider, rig = pm.rig, V = Math.abs(i.speed); this.t += dt;
    if (this.v === null) { this.v = i.speed; this.lean = i.lean; }
    const raw = clamp((i.speed - this.v) / dt, -16, 14); this.v = i.speed; this.ax += (raw - this.ax) * (1 - Math.exp(-dt * 11));
    const lr = clamp((i.lean - this.lean) / dt, -6, 6); this.lean = i.lean; this.lr += (lr - this.lr) * (1 - Math.exp(-dt * 14)); this.dist += V * dt;
    const n = Math.max(1, Math.ceil(dt / 0.007)), h = dt / n, top = i.top || 65, frac = clamp(V / top, 0, 1), ax = this.ax, dirt = this.dirt || !i.onRoad;
    const rough = (i.onRoad ? (this.dirt ? 0.55 : 0.05) : 0.9) * Math.min(1, V / 16), nf = noise(this.dist * 0.62 + this.seed), nr = noise((this.dist - 1.4) * 0.62 + this.seed), slow = 1 - sm(V, 2, 9);
    this.slap *= Math.exp(-dt * (i.stun ? 1.2 : 3.2));

    // ---- machine
    const load = 1 / Math.max(0.5, Math.cos(i.lean)) - 1, mf = rig.maxF, mr = rig.maxR;
    let tf = clamp(-ax / 11, -0.45, 1) * mf * 0.72 + load * mf * 0.45, tr = clamp(ax / 11, -0.55, 1) * mr * 0.55 + load * mr * 0.6;
    if (i.heave) { const q = clamp(-i.heave, -0.12, 0.16) * 0.5; tf += q; tr += q; } // the weight, a moment behind the wheels (springs.js)
    if (i.airborne) { tf = -rig.sag; tr = -rig.sag; } if (i.wheelie > 0.1) { tf = -rig.sag; tr += mr * 0.4 * clamp(i.wheelie / 0.5, 0, 1); }
    const wb = rig.wf - rig.wr, geo = Math.atan(wb * i.yaw / Math.max(V, 3)) * 1.35 * sm(V, 0.5, 5);
    const ts = clamp(geo - this.lr * 0.055 * sm(V, 5, 18) - (i.slip || 0) * 1.05 + (i.steer || 0) * 0.16 * slow * sm(V, 0.3, 2) + Math.sin(this.t * 2.6 + this.seed) * 0.035 * slow * sm(V, 0.6, 3) + Math.sin(this.t * 41) * this.slap * 0.1, -rig.maxSteer, rig.maxSteer);
    const kF = this.mx ? 60 : 34;
    for (let q = 0; q < n; q++) {
      this.cf.go(tf, h, i.airborne ? 0 : nf * rough * kF); this.cr.go(tr, h, i.airborne ? 0 : nr * rough * kF);
      for (const [s, m] of [[this.cf, mf], [this.cr, mr]]) { if (s.x > m) { s.x = m; if (s.v > 0) s.v *= -0.25; } else if (s.x < -rig.sag * 1.2) { s.x = -rig.sag * 1.2; if (s.v < 0) s.v *= -0.2; } }
      this.rock.go(0, h); this.steer.go(ts, h, this.dirt || !i.onRoad ? noise(this.t * 7 + this.seed) * rough * 9 : 0);
    }
    poseBike(pm, clamp(this.steer.x, -rig.maxSteer, rig.maxSteer), this.cf.x, this.cr.x); pm.live?.work(dt, V, frac, i.lean, ax);

    // ---- rider: where they mean to be
    const max = 0.85, L = i.lean - this.rock.x, one = (i.oneHand ? 0.55 : 1) * this.hang, legs = this.mx;
    // The rider reads the road: hips go across BEFORE the bend. A dab at the
    // bars is not a bend, so the body sits still and lets the bike move.
    const A = V > 9 && !i.airborne ? clamp(i.want || 0, -0.9, 0.9) : 0, off = (x, lo, hi) => Math.sign(x) * sm(Math.abs(x), lo, hi);
    const plan = L * A >= 0 || Math.abs(L) < 0.12 ? (Math.abs(L) > Math.abs(A) * 0.8 ? L : A * 0.8) : L * 0.45 + A * 0.55;
    const hipT = off(plan, 0.17, 0.62) * one, chestT = off(L * 0.75 + plan * 0.25, this.mx ? 0.04 : 0.12, 0.76) * one;
    this.axB += (ax - this.axB) * (1 - Math.exp(-dt * 5)); // the body feels the push, not every twitch of the throttle
    const acc = clamp(ax / 9, 0, 1), brk = Math.max(clamp(-ax / 10, 0, 1), (i.brake || 0) * 0.25 * sm(V, 3, 12)), up = i.airborne ? 1 : this.mx ? Math.min(0.75, rough * 0.55 * sm(V, 6, 20)) : dirt ? 0.35 * sm(V, 6, 20) : 0;
    const chassisP = pm.chassis.rotation.x + (i.pitch || 0), go = sm(V, 2, 13), free = 1 - (r.seat.wall || 0); // free: how much of all this a back rest leaves him
    const kick = clamp(-(this.cf.v + this.cr.v) * 0.5, -2, 2);
    for (let q = 0; q < n; q++) {
      const c = this.shift.go(hipT, h), ch = this.lead.go(chestT, h), ac = Math.min(1, Math.max(Math.abs(c), Math.abs(ch)));
      this.knee.go(sm(Math.abs(c), 0.3, 0.8) * sm(Math.abs(L), 0.22, 0.6), h); this.rise.go(Math.min(1, Math.abs(this.shift.v) / 1.7), h); // thighs lift the weight across
      this.tuck.go(i.stun ? 0 : sm(frac, 0.35, 0.95) * (1 - ac) * (1 - brk) * (i.oneHand ? 0.4 : 1), h); this.brace.go(brk, h); this.stand.go(up, h);
      this.bob.go(0, h, kick * (i.airborne ? 6 : 1.5));
      // mass: the chest keeps going when the bike does not
      if (i.oneHand && r.seat.aside) this.sit = clamp(this.sit + (r.seat.aside.over - r.bones.upperarm_r.position.y) * 6 * h, 0, 0.7); // somebody small sits up until the arm with the gun is clear of the bars
      const intent = go * r.seat.crouch + (this.tuck.x * 0.2 - this.brace.x * 0.46 - (i.oneHand ? (0.33 + 0.45 * (r.seat.aside?.arms || 0)) * go + this.sit : 0) + acc * 0.07) * free + (i.wheelie || 0) * 0.35; // over the bars when the front comes up
      this.pitch.go(intent, h, clamp(-this.axB, -12, 12) * 0.42 * (0.3 + 0.7 * free) + (i.airborne ? -2 : 0)); this.sway.go(0, h, clamp(this.lr, -2.5, 2.5) * (this.mx ? 1.5 : 4) + // the bike rolls under them, the chest is late
         noise(this.t * 1.1 + this.seed) * slow * 0.8);
      this.twist.go(0, h); this.seatZ.go((brk * 0.05 - acc * 0.02 - go * 0.06 - this.tuck.x * 0.04) * free, h);
      this.headP.go(-chassisP * 0.8 + 0.05 + go * 0.07 + this.tuck.x * 0.05, h, // chin down, eyes at the top of the goggles
         clamp(-this.axB, -12, 12) * 0.35 + (dirt ? kick : 0)); this.headR.go(0, h);
      this.headY.go(clamp(i.look || 0, -0.85, 0.85), h);
      const slide = V < 34 && V > 2.5 && !i.airborne; this.outL.go(legs && slide && this.dirt ? sm(c, 0.24, 0.5) : 0, h); this.outR.go(legs && slide && this.dirt ? sm(-c, 0.24, 0.5) : 0, h);
      this.down.go(!i.airborne && V < 1.8 ? 1 : 0, h); this.kz.go(0, h); this.kp.go(0, h); this.kr.go(0, h);
    }

    // Legs are the best suspension on the bike: it jumps about underneath, the
    // hips take half of that, the head less. The seat is the lower limit.
    const cy = pm.chassis.position.y; this.cyS = this.cyS === undefined || i.airborne ? cy : this.cyS + (cy - this.cyS) * (1 - Math.exp(-dt * 2.2));
    const soak = Math.max(-0.012 - 0.17 * clamp(this.stand.x, 0, 1), (this.cyS - cy) * (dirt ? 0.72 : 0.4)) * sm(V, 3, 12);

    // ---- into the pose
    const cross = this.mx && this.dirt;
    this.S.race = go * clamp(r.seat.crouch / 0.36, 0, 1) * (1 - 0.6 * clamp(this.stand.x, 0, 1)) * (1 - 0.5 * clamp(this.brace.x, 0, 1));
    const S = this.S, c = this.shift.x, ch = this.lead.x, ac = Math.min(1.05, Math.abs(c)), ho = cross ? ch : c, kn = clamp(this.knee.x, 0, 1), dn = clamp(this.down.x, 0, 1), st = this.stand.x;
    const g = r.gun, wantG = this.wantGun ? 1 : 0; r.gunUp = clamp(r.gunUp + clamp(wantG - r.gunUp, -dt / 0.3, dt / 0.33), 0, 1); r.gunMount.visible = r.gunUp > 0.16;
    let ay = 0; if (r.gunUp > 0) { // barrel chases the target, heavier guns later
      r.group.updateWorldMatrix(true, false); _inv.copy(r.group.matrixWorld).invert(); _a.copy(this.aimPt).applyMatrix4(_inv); _s.set(-0.2, 1.22, 0.08); _a.sub(_s).normalize();
      r.aim.copy(_a); this.aimed = true; // the arm points where you point, at once
      ay = Math.atan2(r.aim.x, r.aim.z);
    } else this.aimed = false;
    const gu = r.gunUp * r.gunUp * (3 - 2 * r.gunUp), ya = ay > 2.5 ? ay - 6.283 : ay, at = Math.sign(ya) * (0.16 * Math.min(1, Math.abs(ya)) + 0.85 * sm(Math.abs(ya), 1, 2.6)) * gu; // shoulders stay square until the target is well round
    if (cross) { // motocross: push the bike down, stay on top of it, elbows high
      S.x = -0.05 * ho; S.pr = 0.2 * ho * max * 0.8; S.py = 0; S.cr = 0.56 * ho + this.sway.x; S.cy = 0.08 * ho; S.z = this.seatZ.x + 0.05 * st + 0.09 * Math.abs(ho) * (1 - st); S.y = 0.2 * st + this.bob.x - 0.012 * ac;
      S.kneeL = S.kneeR = 0; S.elbow = 0.1; S.pp = 0.18 * st;
    } else { // road: a cheek off the seat, chest beside the tank, knee looking for the road
      S.x = 0.155 * c * (0.35 + 0.65 * free) * (r.seat.aside?.slide ?? 1); S.y = 0.012 * ac + 0.1 * st + this.bob.x + 0.034 * this.rise.x; S.z = this.seatZ.x + 0.02 * ac; S.pr = -0.09 * c; S.py = 0.17 * c; S.pp = 0.1 * st + 0.05 * this.rise.x;
      S.cr = -0.06 * c - 0.15 * ch + this.sway.x; S.cy = 0.05 * c + 0.1 * ch; S.kneeL = c > 0 ? kn : 0; S.kneeR = c < 0 ? kn : 0; S.elbow = Math.min(1, Math.abs(ch));
    }
    S.y += soak; S.cp = this.pitch.x + 0.1 * Math.abs(ch) * (cross ? 0.4 : 1) + 0.24 * st * (cross ? 1 : 0.3); S.pp += this.pitch.x * HIPS; S.cy += this.twist.x + at; S.cr += i.stun ? Math.sin(this.t * 9) * 0.05 : 0;
    const over = S.cp - Math.min(LEVEL - r.seat.chest, (r.rest ? r.rest(S.z, S.y) : 9) - (r.seat.aside?.lie ?? 0) * ac);
    if (over > 0) { S.cp -= over; S.pp -= over * HIPS; this.pitch.x -= over; if (this.pitch.v > 0) this.pitch.v *= -0.12; } // the tank is in the way, or the ribs are level: that is as low as it goes
    if (r.seat.wall && S.cp < -0.03) { this.pitch.x -= S.cp + 0.03; if (this.pitch.v < 0) this.pitch.v *= -0.12; S.cp = -0.03; } // and here the wall is behind him
    // eyes stay on the horizon and lead the corner; with a gun up they are on the sights
    S.hr = i.lean * (cross ? 0.75 : 0.6) + this.headR.x - this.sway.x * 0.5 - 0.08 * ch; S.hy = this.headY.x * (1 - gu) + clamp(ya * 0.6, -1.4, 1.1) * gu + this.twist.x * 0.5; S.hp = this.headP.x - (gu ? Math.asin(clamp(r.aim.y, -1, 1)) * 0.4 * gu : 0);
    if (dn > 0.01) { S.x += 0.035 * dn; S.y -= 0.03 * dn; S.cr += -0.03 * dn; S.cp -= 0.1 * dn; }
    S.outL = clamp(this.outL.x, 0, 1); S.outR = clamp(this.outR.x, 0, 1); S.down = dn; S.roll = i.lean; S.floor = -pm.chassis.position.y; S.shrug = 0.03 * this.tuck.x; S.hunch = -0.05 * this.tuck.x;
    S.twist = (i.throttle || 0) * 0.32; S.kick.z = this.kz.x; S.kick.p = this.kp.x; S.kick.r = this.kr.x;
    if (this.arm) { const to = this.arm.move(this.sw, dt, S, this.swAt); if (to) S.hy += (clamp(to * 0.75, -0.75, 0.75) - S.hy * 0.7) * Math.abs(to); } // and the eyes are on them
    r.fly?.step(r, dt, V, i.lean, this.lr); poseRider(r, S); if (g) cycleGun(g, dt);
    this.staticTilt = 0.05 * dn;
  }
}

// ---- brass -------------------------------------------------------------------
export class Casings {
  constructor(scene, n = 48) {
    const geo = new THREE.CylinderGeometry(0.0062, 0.0068, 0.03, 8), mat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.9, roughness: 0.3 });
    this.m = new THREE.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.m.castShadow = false; this.n = n; this.k = 0; this.p = Array.from({ length: n }, () => ({ t: 0, x: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1, g: 0 }));
    this.o = new THREE.Object3D(); this.o.scale.setScalar(0); this.o.updateMatrix(); for (let i = 0; i < n; i++) { this.m.setMatrixAt(i, this.o.matrix); this.m.setColorAt(i, new THREE.Color(0xd9a441)); } scene.add(this.m);
  }

  eject(pos, right, up, carry, hull, ground) {
    const p = this.p[this.k], i = this.k; this.k = (this.k + 1) % this.n; p.t = 1.6; p.x.copy(pos); p.g = ground; p.s = hull ? 1.9 : 1.15;
    p.v.copy(carry).addScaledVector(right, 2.2 + Math.random() * 1.4).addScaledVector(up, 1.8 + Math.random() * 1.2); p.w.set(Math.random() * 30 - 15, Math.random() * 30 - 15, Math.random() * 40 - 20); p.r.set(Math.random() * 6, Math.random() * 6, 0);
    this.m.setColorAt(i, new THREE.Color(hull ? 0x8a1c12 : 0xd9a441)); this.m.instanceColor.needsUpdate = true;
  }

  update(dt) {
    let any = false; for (let i = 0; i < this.n; i++) { const p = this.p[i]; if (p.t <= 0) continue; any = true; p.t -= dt; p.v.y -= 9.81 * dt; p.v.x *= 1 - dt * 0.6; p.v.z *= 1 - dt * 0.6; p.x.addScaledVector(p.v, dt); if (p.x.y < p.g + 0.01) { p.x.y = p.g + 0.01; p.v.y *= -0.38; p.v.x *= 0.7; p.v.z *= 0.7; p.w.multiplyScalar(0.7); }
      p.r.x += p.w.x * dt; p.r.y += p.w.y * dt; p.r.z += p.w.z * dt; this.o.position.copy(p.x); this.o.rotation.copy(p.r); this.o.scale.setScalar(p.t > 0 ? p.s : 0); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); }
    if (any) this.m.instanceMatrix.needsUpdate = true;
  }
}

// ---- muzzle blast: crossed tongues of flame and a star at the crown -----------------
let flashTex = null;
function flameTexture() {
  if (flashTex) return flashTex; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.globalCompositeOperation = 'lighter';
  const blob = (x, y, rx, ry, col) => { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
  blob(60, 64, 58, 40, 'rgba(255,190,90,1)'); blob(110, 64, 105, 24, 'rgba(255,130,40,.9)'); for (let i = 0; i < 16; i++) blob(60 + hash(i) * 130, 64 + (hash(i + 9) - 0.5) * 46 * (1 - hash(i) * 0.6), 34, 9, 'rgba(255,120,30,.5)'); blob(38, 64, 34, 22, 'rgba(255,255,235,1)');
  flashTex = new THREE.CanvasTexture(c); flashTex.colorSpace = THREE.SRGBColorSpace; return flashTex;
}
export class MuzzleFX {
  constructor(scene, n = 5) {
    this.l = Array.from({ length: n }, () => {
      const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ map: flameTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5).translate(0.42, 0, 0).rotateY(-Math.PI / 2), mat); m.rotation.z = (i / 3) * Math.PI; g.add(m); }
      for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.2).translate(0.2, 0, 0), mat); m.rotation.z = (i / 4) * Math.PI * 2 + 0.4; g.add(m); }
      g.visible = false; g.renderOrder = 5; scene.add(g); return { g, mat, t: 0, T: 0.05 };
    }); this.k = 0;
  }

  fire(at, dir, size = 1, blue = false, src = null) { const f = this.l[this.k]; f.src = src; f.dir = (f.dir || new THREE.Vector3()).copy(dir); this.k = (this.k + 1) % this.l.length; f.g.position.copy(at); f.g.lookAt(_a.copy(at).add(dir)); f.g.rotateZ(Math.random() * 6.28); f.size = size * (0.8 + Math.random() * 0.45); f.t = f.T = 0.045 + size * 0.016; f.mat.color.setRGB(...(blue ? [1.6, 5, 9] : [7, 5, 3.4])); f.g.visible = true; f.fresh = true; }

  update(dt) { for (const f of this.l) if (f.g.visible) { if (!f.fresh) f.t -= dt; f.fresh = false; const u = 1 - f.t / f.T; if (f.t <= 0 || (f.src && !f.src.parent)) { f.g.visible = false; continue; } if (f.src) f.src.getWorldPosition(f.g.position); // rides on the barrel, not left behind in the air
      f.g.scale.set(f.size * (0.42 + u * 0.25), f.size * (0.42 + u * 0.25), f.size * (0.5 + u * 0.5)); f.mat.opacity = 1 - u * u; } }
}
