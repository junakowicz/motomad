import * as THREE from 'three';
import { createBikeMesh, applyGearVisuals, poseBike } from '../bikeMesh.js';
import { Livery } from '../livery.js';
import { buildRider } from '../rider.js';
import { Limp } from './limp.js';
import { buildFolk, legOf, poseFolk } from '../townsfolk.js';
import { Gait, styleOf } from '../gait.js';
import { machineMat, palette } from '../bikeParts.js';
import { buildGun, cycleGun, fireGun } from '../guns.js';
import { gunModel, weaponBase } from '../weapons.js';
import { fitTownGear } from '../gear.js';
import { grunge } from '../materials.js';
import { person } from '../physique.js';
import { styledColors, playerLook } from '../style.js';
import { getBike } from '../bikes.js';
import { upgradesOn } from '../career.js';
import { cubes, infight, wish } from '../voxel.js';
import { peltOf } from './pelt.js';
import { mend, putOn } from '../wounds.js';
import { Herd, poseBeast, BODY } from '../beasts.js';
import { now as lvl } from '../detail.js';
import { stance, stand, HOLD } from './stance.js';
import { buildBlow, stepBlow } from '../blowModels.js';
import { at } from './hex.js';
import { bodyOf } from './roughs.js';
import { Acting } from './acts.js';
import { Knocked, Struck, bodyOf as weigh } from './struck.js';

// ---------------------------------------------------------------------------
// The bodies in the pit. One class for whoever stands on two legs and one for
// the animals, with the same handful of things to do: walk, turn, take a blow,
// go down. How a blow moves them is worked out in struck.js, what they do on
// purpose is in acts.js. stage.js tells them when. They know where they are drawn, not where
// the rules have them: the two meet again when a turn has been played out.
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (k, dt) => 1 - Math.exp(-dt * k);
const turnTo = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; }, gap = (a, b) => Math.abs(turnTo(0, b - a, 1));
const _a = V(), _b = V(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _s = V(), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, FALLS = /^(pelvis|neck_01|head|(upperarm|lowerarm|hand|thigh|calf|foot)_[lr])$/;

class Body {
  constructor(w, a) { this.w = w; this.a = a; this.i = a.i; const [x, z] = at(a.at); this.x = x; this.z = z; this.y = 0; this.h = this.hT = Math.atan2(-x, -z); this.t = a.i * 2.7; this.phase = a.i * 0.3; this.go = this.goT = 0; this.run = 0; this.flinch = 0; this.side = 1; this.lying = false; this.away = false; this.limp = 0; this.reachX = this.reachZ = 0; this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; w.scene.add(this.g); }
  face(x, z) { this.hT = Math.atan2(x - this.x, z - this.z); }
  // turned far enough to do something about it
  async turned(x, z) { this.face(x, z); const d = gap(this.h, this.hT); if (d > 0.5) await this.w.wait(Math.min(0.24, d * 0.1)); }
  // along the middles of the hexes, in one go
  walk(points, speed) {
    let n = 0, v = 0, rest = 0; { let [ax, az] = [this.x, this.z]; for (const [x, z] of points) { rest += Math.hypot(x - ax, z - az); ax = x; az = z; } }
    this.goT = 1; this.speed = speed; return this.w.every((_, dt) => {
      v = this.G ? Math.min(speed, v + dt * 15, Math.sqrt(rest * 24) + 0.7) : speed; rest = Math.max(0, rest - v * dt); // on two legs it takes a step to get going, and one to stop
      let left = v * dt; while (n < points.length && left > 0) { const [x, z] = points[n], dx = x - this.x, dz = z - this.z, l = Math.hypot(dx, dz); if (l > 0.02) this.hT = Math.atan2(dx, dz); if (l <= left) { this.x = x; this.z = z; left -= l; n++; } else { this.x += (dx / l) * left; this.z += (dz / l) * left; left = 0; } }
      this.phase += (speed * dt) / this.gait; if (n < points.length) return false; this.goT = 0; return true;
    });
  }
  // pushed off their feet: they slide, they do not walk
  slide(x, z, s = 0.35) { const ax = this.x, az = this.z; return this.w.every((t) => { const u = Math.min(1, t / s), k = 1 - (1 - u) * (1 - u), nx = ax + (x - ax) * k, nz = az + (z - az) * k; this.G?.shift(nx - this.x, nz - this.z); this.x = nx; this.z = nz; return u >= 1; }); }
  blow(dir, k = 1) { this.flinch = Math.max(this.flinch, k); const s = Math.sin(this.h) * dir.z - Math.cos(this.h) * dir.x; this.side = s > 0 ? 1 : -1; }
  pace(dt) { this.t += dt; this.go += (this.goT - this.go) * ease(11, dt); this.flinch = this.flinch < 0.02 ? 0 : this.flinch * Math.exp(-dt * 6.5); this.h = turnTo(this.h, this.hT, ease(this.goT ? 13 : 10, dt)); this.reachX *= Math.exp(-dt * 7); this.reachZ *= Math.exp(-dt * 7); }
}

// ---- on two legs
export class Person extends Body {
  constructor(w, a, r, gun, { muzzle = r.muzzle, mat = null, long = false, tall = 1.75 } = {}) {
    super(w, a); this.r = r; this.gun = gun; this.muzzle = muzzle; this.mat = mat; this.iron = this.tool = null; this.long = long; this.tall = tall; this.wide = 0.44; this.gait = 1.5; this.g.add(r.group); r.gunMount.visible = true;
    this.up = this.upT = this.low = this.lowT = this.kick = this.flat = this.flatT = 0; this.A = new Acting(); this.worn = 0; this.heft = 5; this.aimAt = V(0, 1.2, 0); this.aim = V(0, 0, 1); this.bare = !gun; this.fists = false; this.arm = 0; this.G = new Gait({ ...styleOf({ seed: a.i * 7 + 3, her: !!r.feet, heavy: a.mind === 'heavy' }), arms: 0.8, ...(a.mind === 'heavy' ? { way: 'firm' } : {}) }); this.leg = legOf(r); const heavy = a.mind === 'heavy'; this.S = new Struck(this, { body: weigh(r.look?.build, { her: !!r.feet, heavy }), hip: this.leg }); this.off = { x: 0, z: 0 }; this.hold(a.fist?.id, a.fist?.lvl); this.step(0);
    r.fly?.afoot(r); r.group.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); cubes(r, infight());
  }
  get at() { return _a.set(this.x, 1.15, this.z); }
  // where a shot comes out, in the world
  barrel(o = V()) { this.g.updateMatrixWorld(true); return this.muzzle.getWorldPosition(o); }
  look(x, y, z) { this.aimAt.set(x, y, z); }
  // thrown that far: they belong over there now, and their feet have to see to it
  slide(x, z, s) { const S = this.S, dx = x - this.x, dz = z - this.z, l = Math.hypot(dx, dz); if (this.fell || this.flat > 0.3) { S.off.x -= this.fell ? 0 : dx; S.off.z -= this.fell ? 0 : dz; this.x = x; this.z = z; return Promise.resolve(); } if (l < 0.05 || !S.begin()) return super.slide(x, z, s); this.x = x; this.z = z; S.off.x -= dx; S.off.z -= dz; const v = Math.min(2.7, 1.1 + l * 1.25), B = S.B, a = (B.v[0] * dx + B.v[1] * dz) / l; B.push((dx / l) * Math.max(0, v - a), (dz / l) * Math.max(0, v - a)); return this.w.wait(0.35); }
  // on purpose, for as long as it takes. opts: rate, k (acts.js)
  act(name, opts) { const s = this.A.start(name, opts); return this.w.wait(s * 0.94); }
  // a blow at somebody x, z, near ahead: the front foot goes in under it, the other one stays. It lands half way through -> how long that takes
  strike(name, x, z, near = 0, rate = 1) { const dx = x - this.x, dz = z - this.z, l = Math.hypot(dx, dz) || 1; this.go4 = near > 0.03 ? { x: dx / l, z: dz / l, far: near, name } : null; return (this.A.start(name, { rate, over: 0.09 }) * 0.5); }
  get busy() { return this.A.on && !!this.A.a; }
  // they have something to do now: whoever is still staggering finds their feet first
  async ready() { if (this.lying || this.away) return; if (this.S.on) { this.S.hurry(); let n = 0; await this.w.every((t) => ++n > 1 && (t > 0.5 || (!this.S.B.on && this.S.drop < 0.35))); } }
  // out of the way: vx, vz in the world
  dodge(vx, vz, name = 'lean') { if (this.flat > 0.2 || this.lying) return; if (!this.busy) this.A.start(name, { rate: 0.9 + Math.random() * 0.25 }); this.S.dive(vx, vz); }
  // o: from, to, limb, push... (struck.js). Gives back where it was, for the wound
  struck(o) { return this.S.hit(o); }
  // what they hit with, from now on (melee.js)
  hold(id = 'iron', lvl = 1) {
    const was = this.tool, r = this.r; if (was?.id === id && was.lvl === lvl) return; if (was) { was.group.removeFromParent(); was.parts.arm?.removeFromParent(); }
    const t = (this.tool = buildBlow(id, this.mat, lvl)), on = this.fists && !this.arm; this.iron = t.group; t.group.rotation.x = -HOLD[t.id].tilt; t.group.visible = on; r.gunMount.add(t.group); t.group.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    if (t.arm) { const J = r.J, A = t.parts.arm, z = _a.subVectors(J.lowerarm_r, J.hand_r).normalize(), x = _b.set(0, 1, 0).cross(z).normalize(), y = _s.crossVectors(z, x); A.position.subVectors(J.hand_r, J.lowerarm_r); A.quaternion.setFromRotationMatrix(_m.makeBasis(x, y, z)); r.bones.lowerarm_r.add(A); A.visible = on; }
  }
  // another gun in the hand: out of the ones they have with them
  carry(id, lvl = 1, tint = null) {
    const r = this.r, key = `${id}:${lvl}`, all = (this.guns ||= {}); if (this.gun?.id && !this.key) all[(this.key = '')] = this.gun; this.gun?.group.removeFromParent(); const g = (all[key] ||= buildGun(gunModel(id), this.mat, lvl, tint)); this.key = key;
    r.gunMount.add(g.group); g.group.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); r.muzzle.position.set(...g.muzzle); r.gun = this.gun = g; this.bare = false; this.long = LONG.has(weaponBase(id)); this.heft = HEFT[weaponBase(id)] || 6; g.group.visible = !this.fists && !this.arm;
  }
  // put one thing away and take another out. then: what happens while the hand is at the belt
  change(then) { this.now(); this.next = then; if (this.lying || this.flat > 0.2) this.now(); else this.A.start('stow', { rate: 1.25 }); }
  now() { const f = this.next; this.next = null; f?.(); }
  drop() { this.now(); this.arm = 1; this.fists = true; if (this.gun) this.gun.group.visible = false; }
  take() { this.arm = 0; this.fists = false; if (this.gun) this.gun.group.visible = true; }
  fired() { this.kick = 1; if (this.gun?.id) fireGun(this.gun); if (this.flat < 0.3) this.S.recoil(this.heft, this.aim); }
  scuff(f, hit) { if (hit > 0.35) { this.w.puff(f.x, 0, f.z, 2 + Math.round(hit * 3), 0.7); this.w.sound?.('thud', Math.min(0.3, 0.06 + hit * 0.13), f); } }
  // the ground takes them: thrown over like the dead are, but they are not, so they pull themselves together where they come to lie, and get up from there
  knock(dir, k = 1) {
    if (this.lying || this.fell || this.flatT) return; this.flatT = 1; this.upT = 0; this.A.stop(0.05); this.loose(dir, k * 0.8); this.fell = this.rag; this.rag = null; this.fellT = 0; this.hTo = this.hT;
  }
  // the bones, limp, in the world from here on
  loose(dir, k = 1) {
    const r = this.r, S = this.S; this.g.updateMatrixWorld(true); this.w.scene.attach(r.group); r.group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    const g = S.B.on || S.g.on ? { leg: 0.2, head: 0.5, arm: 0.6, fore: 0.6 }[S.was] ?? 0.7 : 1, more = g < 1 ? S.speeds(Object.keys(r.bones).filter((n) => FALLS.test(n))) : null; // which way they go down follows from where it was: a leg goes from under them, a head goes first
    this.rag = new Limp(r, V(dir.x * 1.5 * k * g, 0.5 * k, dir.z * 1.5 * k * g), V(dir.z * 1.7 * k * g, (Math.random() - 0.5) * 1.6 * g, -dir.x * 1.7 * k * g), more); this.ragT = 0;
  }
  // from where they came to lie: the same bones, in the same places, but with somebody in them again
  gather() {
    const r = this.r, B = r.bones, p = B.pelvis.position, d = _a.subVectors(B.neck_01.position, p).setY(0), f = this.fell.front, bent = _b.addVectors(B.calf_l.position, B.calf_r.position).multiplyScalar(0.5).sub(p).dot(f), on = f.y > -0.1 || (bent > 0.16 && f.y > -0.65); /* on their back, or curled up on their side, from where the back is nearer */ if (d.lengthSq() < 1e-4) d.set(0, 0, 1); this.h = this.hT = on ? Math.atan2(-d.x, -d.z) : Math.atan2(d.x, d.z); this.face0 = on ? 'B' : 'F'; const S = this.S; S.lie(p.x - this.x, p.z - this.z);
    const M = {}; for (const n in B) M[n] = [B[n].position.clone(), B[n].quaternion.clone()]; this.fell = null; this.g.add(r.group); r.group.position.set(0, 0, 0); r.group.quaternion.identity(); r.group.scale.set(1, 1, 1); this.place(); this.g.updateMatrixWorld(true); _m.copy(this.g.matrixWorld).invert(); const q = new THREE.Quaternion().setFromRotationMatrix(_m); for (const n in M) { M[n][0].applyMatrix4(_m); M[n][1].premultiply(q); } this.held = { M, t: 0, s: 0.6 }; this.G.first = true; this.A.start(`lie${this.face0}`, { over: 0.01 }); this.A.in = 1; if (this.iron) this.iron.visible = this.fists && !this.arm;
  }
  // up again -> when they stand
  async rise() { if (!this.flatT || this.lying) return; if (this.fell) await this.w.every(() => !this.fell || this.lying); if (this.lying) return; const s = this.A.start(`rise${this.face0}`, { rate: 1.25, over: 0.14 }); this.up4 = true; await this.w.wait(s * 0.94); }
  place() { const g = this.g, o = this.S.off; g.position.set(this.x + this.reachX + o.x, 0, this.z + this.reachZ + o.z); g.rotation.set(0, this.h, 0); }
  // it is over for this one. dir: the way they were hit. Whoever is still on their feet may take a step or two before the legs give way
  fall(dir, k = 1) {
    if (this.lying) return; this.lying = true; this.upT = 0; this.A.stop(0.2); if (this.fell) { this.rag = this.fell; this.fell = null; this.ragT = 0; return; } const S = this.S, B = S.B;
    if (B.on && this.flat < 0.1 && k <= 1 && S.was !== 'head' && Math.random() < 0.62) { this.dying = { t: 0, s: 0.4 + Math.random() * 0.5, dir, k }; S.kneel = 0; S.kneeT = Math.random() < 0.4 ? 1 : 0; return; } this.loose(dir, k);
  }
  step(dt) {
    if (this.show) { this.show.step(dt); return; } if (this.rag) { this.ragT += dt; if (this.ragT < 5 && dt > 0) { this.rag.step(dt, () => 0); const p = this.r.bones.pelvis.position; this.x = p.x; this.z = p.z; if (this.rag.hit > 2.2 && !this.landed) { this.landed = true; this.w.puff(p.x, 0, p.z, 14, 2); this.w.sound?.('thud', 0.55, p); } } return; }
    if (this.fell) { const R = this.fell; this.fellT += dt; if (dt > 0) R.step(dt, () => 0); this.flat = Math.min(1, this.flat + dt * 4); const p = this.r.bones.pelvis.position; if (R.hit > 2 && !this.thud) { this.thud = true; this.w.puff(p.x, 0, p.z, 12, 1.8); this.w.sound?.('thud', 0.5, p); } if (this.fellT > 0.85) { this.thud = false; this.gather(); } else return; }
    if (this.dying) { const D = this.dying; D.t += dt; this.S.limp = ss(0.05, D.s, D.t); if (D.t >= D.s) { this.dying = null; const v = this.S.B.v, l = Math.hypot(v[0], v[1]); this.loose(l > 0.35 ? V(v[0] / l, 0, v[1] / l) : D.dir, 0.45); return; } }
    this.pace(dt); this.up += (this.upT - this.up) * ease(13, dt); this.low += (this.lowT - this.low) * ease(8, dt); this.kick *= Math.exp(-dt * (this.long ? 9 : 13)); if (this.gun?.id) cycleGun(this.gun, dt);
    const S = this.S, A = this.A, G = this.G; const act = A.step(dt); if (this.next && (A.name !== 'stow' || A.u > 0.42)) this.now(); if (this.up4) { this.flat = 1 - ss(0.35, 0.9, A.name.startsWith('rise') ? A.u : 1); if (!A.name.startsWith('rise')) { this.up4 = false; this.flat = this.flatT = 0; this.hT = this.hTo; S.stand(); } }
    let hit = S.step(dt); const off = S.off; let step = null; if (this.go4) { // in on somebody: all of them goes, the front foot goes further and gets there first, the back one is left behind and stretches
      const L = this.go4, u = A.name === L.name ? A.u : 1, k = ss(0.2, 0.49, u) - ss(0.62, 0.95, u), f = ss(0.14, 0.43, u) - ss(0.66, 0.93, u), air = Math.max(Math.sin(Math.PI * clamp((u - 0.14) / 0.29, 0, 1)), 0.7 * Math.sin(Math.PI * clamp((u - 0.66) / 0.27, 0, 1))); this.reachX = L.x * L.far * k; this.reachZ = L.z * L.far * k; step = LUNGE; step.l[0] = L.far * (f - k) + 0.14 * f; step.l[1] = air * 0.1; step.l[2] = u < 0.5 ? 0.3 * ss(0.25, 0.4, u) * (1 - ss(0.43, 0.5, u)) : -0.2 * air; step.r[0] = -Math.min(L.far, 0.5) * k; step.r[1] = L.far > 0.5 ? air * 0.04 : 0; step.r[2] = -0.85 * k * Math.min(1, L.far * 1.6 + 0.35); if (u >= 1) { this.go4 = null; this.reachX = this.reachZ = 0; }
    }
    this.place(); if (this.away) return;
    // the line of the gun, in their own space, and how far it can be from where they stand
    const c = Math.cos(this.h), s = Math.sin(this.h), dx = this.aimAt.x - this.x - off.x, dz = this.aimAt.z - this.z - off.z; _b.set(dx * c - dz * s, this.aimAt.y - 1.36 + this.low * 0.3, dx * s + dz * c); if (_b.z < 0.3) _b.z = 0.3; _b.normalize(); this.aim.lerp(_b, ease(16, dt || 1)).normalize();
    const iron = this.fists && this.tool, on = !!iron && !this.arm; const T = this.tool; T.slid = (T.slid || 0) + ((this.choke || 0) - (T.slid || 0)) * ease(14, dt); this.iron.position.set(0, -Math.sin(HOLD[T.id].tilt), -Math.cos(HOLD[T.id].tilt)).multiplyScalar(T.slid); this.iron.visible = on; if (this.tool.arm) this.tool.parts.arm.visible = on; if (this.gun) this.gun.group.visible = !iron && !this.arm;
    const way = stand(this.r, this.lowT, this.upT || iron, iron), ax = G.px ?? this.x, az = G.pz ?? this.z, ah = G.ph ?? this.h, many = Math.max(1, Math.ceil(dt / 0.05)); // played at speed, a frame is a long time
    for (let i = 1; i <= many; i++) { const q = i / many; G.move(dt / many, { x: ax + (this.x + off.x - ax) * q, z: az + (this.z + off.z - az) * q, h: turnTo(ah, this.h, q), leg: this.leg, feet: this.r.feet || 0.115, stand: way, plant: S.plant, reel: this.flat > 0.02 }); } if (hit) hit = S.pose(G);
    stance(this.r, { g: G, low: this.low, up: this.up * (iron ? 0 : 1) * (1 - this.flat), aim: this.aim, long: this.long && !iron, kick: this.kick, flinch: this.flinch, side: this.side, limp: this.limp, arm: this.arm, iron, t: this.t, armed: !!this.gun || iron, give: hit, act, worn: this.worn, lunge: step });
    if (on) stepBlow(this.tool, dt, this.work || 0);
    if (this.held) { const H = this.held, B = this.r.bones; H.t += dt; const k = 1 - ss(0, H.s, H.t); if (k <= 0) this.held = null; else for (const n in H.M) { B[n].position.lerp(H.M[n][0], k); B[n].quaternion.slerp(H.M[n][1], k); } if (this.held) this.r.solid?.settle(dt, this.r.walkBind, this.gun?.group.visible ? this.r.muzzle.position.z : 0); }
    const hang = this.r.fly; if (hang && dt > 0) { hang.step(this.r, dt, G.v); hang.place(this.r); }
  }
  dispose() { this.show?.dispose(); this.r.vox?.dispose?.(); this.g.removeFromParent(); this.r.group.removeFromParent(); }
}

const LUNGE = { l: [0, 0, 0], r: [0, 0, 0] };

// ---- on four, or eight
export class Beast extends Body {
  constructor(w, a, herd, kind, scale = 1) { super(w, a); this.parts = herd.spec.map((s) => s[0]); const o = herd.make(); this.kind = kind; this.p = o.p; this.o = o.group; this.o.scale.multiplyScalar(scale); this.B = BODY[kind]; this.scale = scale; this.tall = Math.max(0.55, this.B.y * scale + 0.45); this.wide = 0.5 * Math.max(1, scale * 0.85); this.gait = this.B.gait * scale; this.g.add(this.o); this.nose = 0; this.roll = 0; this.dead = 0; this.o.traverse((q) => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); this.step(0); }
  // in, and back to where it stood
  async spring(x, z, touch) {
    const dx = x - this.x, dz = z - this.z, l = Math.hypot(dx, dz) || 1, far = Math.max(0.2, l - 0.72 - this.scale * 0.18), ax = this.x, az = this.z; let hit = false;
    await this.w.every((t) => { const T = 0.62; // down on its haunches, off, and back
      const u = t < 0.16 ? -0.1 * (t / 0.16) : t < 0.3 ? -0.1 + 1.1 * ((t - 0.16) / 0.14) : Math.max(0, 1 - (t - 0.34) / (T - 0.34)); this.x = ax + (dx / l) * far * Math.min(1, u); this.z = az + (dz / l) * far * Math.min(1, u); this.nose = t < 0.16 ? 0.14 * (t / 0.16) : t < 0.3 ? -0.34 : 0.1 * u; this.up = t > 0.16 && t < 0.34 ? Math.sin(((t - 0.16) / 0.18) * Math.PI) * 0.24 : 0; if (!hit && t >= 0.29) { hit = true; touch(); } return t >= T; });
    this.x = ax; this.z = az; this.nose = 0; this.up = 0;
  }
  // the tail comes over the top
  async sting(x, z, touch) { let hit = false; this.lash = 0; await this.w.every((t) => { this.lash = t < 0.22 ? -0.5 * (t / 0.22) : t < 0.34 ? -0.5 + 1.5 * ((t - 0.22) / 0.12) : Math.max(0, 1 - (t - 0.42) / 0.3); if (!hit && t >= 0.33) { hit = true; touch(); } return t >= 0.72; }); this.lash = 0; }
  struck(o) { this.S ||= new Knocked(this, this.parts); this.S.clean(); this.step(0); return this.S.hit(o); }
  fall(dir) { if (this.lying) return; this.lying = true; this.goT = 0; const v = clamp((this.S?.last || 0.9) * 1.4, 0.4, 3); this.S?.clean(); this.vx = dir.x * v; this.vz = dir.z * v; this.rollS = Math.sin(this.h) * dir.z - Math.cos(this.h) * dir.x > 0 ? 1 : -1; this.w.puff(this.x, 0, this.z, 10, 1.8); }
  step(dt) {
    if (this.show) { this.show.step(dt); return; } if (this.away) return; const g = this.g; if (this.lying) { // over on its side, and then it lies still
      this.dead += dt; if (this.dead > 3 && this.settled) return; this.settled = this.dead > 3; const k = 1 - Math.exp(-this.dead * 7); this.x += this.vx * dt; this.z += this.vz * dt; this.vx *= Math.exp(-dt * 5); this.vz *= Math.exp(-dt * 5); this.go *= Math.exp(-dt * 6); g.position.set(this.x, this.B.lift * k * this.scale, this.z); this.o.rotation.set(0, 0, this.rollS * this.B.roll * k); g.rotation.set(0, this.h, 0); poseBeast(this.kind, this.p, { phase: this.phase, run: this.go, t: 0 }); return;
    }
    const K = this.S; K?.clean(); if (K?.on) K.step(dt);
    this.pace(dt); const lame = this.limp ? Math.max(0, Math.sin(this.phase * Math.PI * 2)) * 0.1 * this.go : 0; g.position.set(this.x + this.reachX, (this.up || 0) - this.flinch * 0.03, this.z + this.reachZ); g.rotation.set((this.nose || 0) + this.flinch * 0.12, this.h + this.flinch * 0.35 * this.side, lame - this.flinch * 0.16 * this.side);
    poseBeast(this.kind, this.p, { phase: this.phase, run: this.go * (this.limp ? 0.62 : 1), t: this.t }); if (this.head) this.p.head.rotation.x += this.head; if (this.lash && this.p.a0) for (let i = 0; i < 5; i++) for (const b of ['a', 'b']) this.p[b + i].rotation.x += this.lash * (i ? 0.2 : 0.32); if (K?.on) K.apply();
  }
  dispose() { this.show?.dispose(); this.r?.vox?.dispose(); this.g.removeFromParent(); }
}

// ---- whoever came to watch
class Watcher {
  constructor(w, f, s, arms) { this.w = w; this.f = f; this.arms = arms; this.t = s.x * 3 + s.z; this.h0 = s.h; this.glad = 0; f.group.position.set(s.x, s.y, s.z); f.group.rotation.y = s.h; w.scene.add(f.group); poseFolk(f, { arms }); cubes(f, infight()); this.x = s.x; this.z = s.z; }
  cheer(k = 1) { this.glad = Math.max(this.glad, k * (0.6 + Math.random() * 0.6)); }
  step(dt) { this.t += dt; this.glad = Math.max(0, this.glad - dt * 0.8); const c = this.w.focus, want = clamp(turnTo(0, Math.atan2(c.x - this.x, c.z - this.z) - this.h0, 1), -0.9, 0.9); this.hy = (this.hy || 0) + (want - (this.hy || 0)) * ease(3, dt); const k = Math.min(1, this.glad); this.f.group.position.y += (Math.max(0, Math.sin(this.t * 9)) * 0.05 * k - (this.lift || 0)); this.lift = Math.max(0, Math.sin(this.t * 9)) * 0.05 * k; poseFolk(this.f, { arms: this.arms, t: this.t * (1 + k), headY: this.hy, headP: 0.18, talk: k }); }
  dispose() { this.f.dispose(); this.f.group.removeFromParent(); }
}

// ---- who is who
const HEAVY = { // one for each pit, so that you know them again
  'THE DOORMAN': { paint: [0x8e3a28, 0xc8aa58, 0x57534c], look: () => person({ who: 'm', build: { tall: 1.15, shoulder: 1.24, chest: [1.3, 1.26], waist: [1.24, 1.26], arms: 1.36, legs: 1.24, neck: 1.2 }, rider: 0x3c3830, suit: 'power', lid: 'riot', wear: [['chain']] }) },
  'THE LANDLORD': { paint: [0x74509a, 0xd0b878, 0x5a5264], look: () => person({ who: 'm', build: { tall: 1.12, shoulder: 1.16, chest: [1.34, 1.3], waist: [1.5, 1.54], arms: 1.3, legs: 1.22, belly: 0.1, neck: 1.2 }, rider: 0x4a4458, suit: 'power', lid: 'bucket' }) },
  'THE FLOODGATE': { paint: [0x3a6a70, 0xc07a2a, 0x54685a], look: () => person({ who: 'w', build: { tall: 1.2, shoulder: 1.2, chest: [1.2, 1.2], waist: [1.16, 1.2], hip: 1.2, arms: 1.24, legs: 1.24 }, rider: 0x4e5a5e, suit: 'power', lid: 'plate' }) },
};
HEAVY['THE ONE IN IRON'] = { paint: [0x4a4a44, 0x8a7a5a, 0x3a3834], look: () => person({ who: 'm', build: { tall: 1.1, shoulder: 1.18, chest: [1.22, 1.2], waist: [1.14, 1.16], arms: 1.2, legs: 1.18, neck: 1.1 }, rider: 0x33322e, suit: 'power', lid: 'plate' }) }; // on the road, and nobody knows who it is
const LONG = new Set(['smg', 'scatter', 'rail', 'thumper']), HEFT = { pistol: 6, smg: 3.5, scatter: 34, rail: 32, thumper: 36 }; // how hard each of them kicks, in kg m/s

// mates: your riders and whoever else is on your side, as mates.js hands them over, in the order they have in the fight
export function castOf(w, f, { you, mates = [] }) {
  const mat = machineMat(), fur = grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { attr: true, local: true, amt: 0.6, dust: 0.04, scale: 1.1, bump: 0.0012, worn: true }), herds = {}; fur.color.setScalar(0.74); // a shade darker than out on the road, where they are never seen against this sand
  w.disp.push(mat, fur);
  const make = (a) => {
    if (!a.i) return mine(w, a, you, mat); if (!a.foe) { const m = mates[a.i - 1], p = body(w, a, m.look, m.paint, m.gun, m.mark, mat); if (m.wounds.length) { mend(p.r); putOn(p.r, m.wounds); } return p; }
    if (a.beast) { const H = (herds[a.beast] ||= new Herd(a.beast, fur)); const b = new Beast(w, a, H, a.beast, a.scale || 1); if (a.beast === 'scorpion' && a.scale > 2) saddle(b, w); if (wish().voxel) b.r = peltOf(b, H, infight()); return b; }
    const heavy = a.mind === 'heavy' && (HEAVY[a.name] || HEAVY['THE DOORMAN']), who = heavy ? { look: heavy.look(), paint: heavy.paint } : bodyOf(a); return body(w, a, who.look, who.paint, a.gun.base, a.gun.lvl || 1, mat);
  }, L = f.all.map(make); L.again = (i) => { L[i].dispose(); L[i] = make(f.all[i]); return L[i]; }; return L; // again: the same one, whole, for the sandbox
}
// the bag somebody lost to the big scorpion (roadTalk.js, carrier), stuck between the plates of its back
function saddle(b, w) {
  const hide = grunge(new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.82 }), { amt: 0.5, dust: 0.2, scale: 3 }), strap = new THREE.MeshStandardMaterial({ color: 0x231a14, roughness: 0.7 }), on = b.p.body || b.o, put = (g, m, x, y, z, rz = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.rotation.z = rz; q.castShadow = q.receiveShadow = true; on.add(q); }; w.disp.push(hide, strap);
  for (const s of [-1, 1]) { put(new THREE.BoxGeometry(0.07, 0.11, 0.17), hide, s * 0.115, 0.245, -0.02, s * 0.5); put(new THREE.BoxGeometry(0.076, 0.045, 0.176), hide, s * 0.125, 0.285, -0.02, s * 0.5); } for (const z of [-0.07, 0.03]) put(new THREE.BoxGeometry(0.2, 0.012, 0.022), strap, 0, 0.315, z);
}
function body(w, a, look, paint, base, mark, mat) {
  const colors = { body: paint[0], accent: paint[1], helmet: paint[2] ?? paint[0], rider: look.rider }, r = buildRider(colors, palette(colors), 'sport', look), gun = buildGun(base, mat, mark); r.gunMount.add(gun.group); r.muzzle.position.set(...gun.muzzle); r.gun = gun; r.afoot(); poseFolk(r);
  const p = new Person(w, a, r, gun, { mat, long: LONG.has(weaponBase(base)), tall: 1.76 * (look.build?.tall || 1) }); p.heft = HEFT[weaponBase(base)] || 6; if (a.foe && a.armed === false) p.fists = true; return p; // somebody who only came with a tyre iron
}
function mine(w, a, you = {}, mat) {
  const b = getBike(you.bikeId || undefined), pm = createBikeMesh(styledColors(b.colors, you.style), w.def.open ? b.style : 'sport', 7, playerLook(you.style), true), r = pm.rider; applyGearVisuals(pm, { weaponId: you.gun || 'pistol', weaponLvl: you.gunLvl || 1, tint: you.tint || null, armourLvl: you.plate || 0, ...(w.def.open && ((up) => ({ engineLvl: up.engine, upgrades: up }))(upgradesOn(b.id))) }); fitTownGear(pm, you.gear || []);
  w.livery = new Livery({ px: lvl.paint }); w.livery.dress(pm, 'me', 2); r.group.removeFromParent(); w.disp.push(pm.mat);
  if (w.def.open) { poseBike(pm, 0.4, 0, 0); pm.group.position.set(-1.9, 0, 11.4); pm.group.rotation.set(0, 2.7, -0.13); pm.group.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); w.scene.add(pm.group); } else pm.group.traverse((o) => { o.geometry?.dispose(); }); // out here it stands where you got off it
  r.afoot(); poseFolk(r);
  const P = new Person(w, a, r, r.gun, { mat, long: LONG.has(a.gun?.base), tall: 1.76 * (r.look?.build?.tall || 1) }); P.heft = HEFT[a.gun?.base] || 6; mend(r); putOn(r, you.wounds || []); return P;
}

// bikes that belong to the others, parked behind them or lying where they fell. A weak machine draws the first one only
export function park(w, list) {
  for (const b of list.slice(0, lvl.rank > 1 ? 9 : 1)) {
    const pm = createBikeMesh({ body: b.body, accent: 0x2a2624, helmet: b.body, rider: 0x2a2624 }, b.style, 3, null, true); pm.rider.group.removeFromParent(); w.disp.push(pm.mat); poseBike(pm, b.down ? 0.1 : 0.35, 0, 0);
    pm.group.position.set(b.x, b.down ? 0.2 : 0, b.z); pm.group.rotation.set(0, b.ry, b.down ? 1.36 : -0.13); if (b.size) pm.group.scale.setScalar(b.size); pm.group.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); w.scene.add(pm.group);
  }
}

const RABBLE = [
  { suit: 0x514636, trim: 0x4a5548, cloth: 0x5c5a44, head: 'hood', mask: 'scarf', poncho: true }, { suit: 0x5a4a3a, trim: 0x3d4a55, hat: 0x5a4630, head: 'brim', mask: 'scarf' },
  { suit: 0x47503f, trim: 0x5b4a34, hat: 0x2f352c, head: 'cap', mask: 'beard', skin: 0x7c5a3e }, { suit: 0x43382f, trim: 0x6d3a28, cloth: 0x7a5a3c, head: 'hood', mask: 'gas', poncho: true },
];
export function crowdOf(w, seats, { host = null, n = 3 }) { // whoever got you into this stands where you can see them
  const L = [], s = [seats[1], seats[0], seats[3], seats[2]].filter(Boolean); for (let i = 0; i < Math.min(n, s.length); i++) { const look = i === 0 && host ? host.look : RABBLE[(w.G.seed + i) % RABBLE.length]; L.push(new Watcher(w, buildFolk({ ...look, lod: w.q ? 1 : 2 }), s[i], ['gun', 'hang', 'work', 'hang'][i % 4])); } return L;
}

