import * as THREE from 'three';
import { createBikeMesh, applyGearVisuals } from '../bikeMesh.js';
import { Livery } from '../livery.js';
import { buildRider, Ragdoll } from '../rider.js';
import { buildFolk, poseFolk } from '../townsfolk.js';
import { machineMat, palette } from '../bikeParts.js';
import { buildGun, cycleGun, fireGun } from '../guns.js';
import { fitTownGear } from '../gear.js';
import { grunge } from '../materials.js';
import { person } from '../physique.js';
import { POWER_RIDERS } from '../wildcards.js';
import { styledColors, playerLook } from '../style.js';
import { getBike } from '../bikes.js';
import { cubes, afar } from '../voxel.js';
import { mend, putOn } from '../wounds.js';
import { Herd, poseBeast, BODY } from '../beasts.js';
import { now as lvl } from '../detail.js';
import { stance } from './stance.js';
import { at } from './hex.js';

// ---------------------------------------------------------------------------
// The bodies in the pit. One class for whoever stands on two legs and one for
// the animals, with the same handful of things to do: walk, turn, take a blow,
// go down. stage.js tells them when. They know where they are drawn, not where
// the rules have them: the two meet again when a turn has been played out.
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (k, dt) => 1 - Math.exp(-dt * k);
const turnTo = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; }, gap = (a, b) => Math.abs(turnTo(0, b - a, 1));
const _a = V(), _b = V();

class Body {
  constructor(w, a) { this.w = w; this.a = a; this.i = a.i; const [x, z] = at(a.at); this.x = x; this.z = z; this.y = 0; this.h = this.hT = Math.atan2(-x, -z); this.t = a.i * 2.7; this.phase = a.i * 0.3; this.go = this.goT = 0; this.run = 0; this.flinch = 0; this.side = 1; this.lying = false; this.away = false; this.limp = 0; this.reachX = this.reachZ = 0; this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; w.scene.add(this.g); }
  face(x, z) { this.hT = Math.atan2(x - this.x, z - this.z); }
  // turned far enough to do something about it
  async turned(x, z) { this.face(x, z); const d = gap(this.h, this.hT); if (d > 0.5) await this.w.wait(Math.min(0.24, d * 0.1)); }
  // along the middles of the hexes, in one go
  walk(points, speed) {
    let n = 0; this.goT = 1; this.speed = speed; return this.w.every((_, dt) => {
      let left = speed * dt; while (n < points.length && left > 0) { const [x, z] = points[n], dx = x - this.x, dz = z - this.z, l = Math.hypot(dx, dz); if (l > 0.02) this.hT = Math.atan2(dx, dz); if (l <= left) { this.x = x; this.z = z; left -= l; n++; } else { this.x += (dx / l) * left; this.z += (dz / l) * left; left = 0; } }
      this.phase += (speed * dt) / this.gait; if (n < points.length) return false; this.goT = 0; return true;
    });
  }
  // pushed off their feet: they slide, they do not walk
  slide(x, z, s = 0.35) { const ax = this.x, az = this.z; return this.w.every((t) => { const u = Math.min(1, t / s), k = 1 - (1 - u) * (1 - u); this.x = ax + (x - ax) * k; this.z = az + (z - az) * k; return u >= 1; }); }
  blow(dir, k = 1) { this.flinch = Math.max(this.flinch, k); const s = Math.sin(this.h) * dir.z - Math.cos(this.h) * dir.x; this.side = s > 0 ? 1 : -1; }
  pace(dt) { this.t += dt; this.go += (this.goT - this.go) * ease(11, dt); this.flinch = this.flinch < 0.02 ? 0 : this.flinch * Math.exp(-dt * 6.5); this.h = turnTo(this.h, this.hT, ease(this.goT ? 13 : 10, dt)); this.reachX *= Math.exp(-dt * 7); this.reachZ *= Math.exp(-dt * 7); }
}

// ---- on two legs
export class Person extends Body {
  constructor(w, a, r, gun, { muzzle = r.muzzle, iron = null, long = false, tall = 1.75 } = {}) {
    super(w, a); this.r = r; this.gun = gun; this.muzzle = muzzle; this.iron = iron; this.long = long; this.tall = tall; this.wide = 0.44; this.gait = 1.5; this.g.add(r.group); r.gunMount.visible = true; if (iron) { iron.visible = false; r.gunMount.add(iron); }
    this.up = this.upT = this.low = this.lowT = this.kick = this.flat = this.flatT = 0; this.swing = -1; this.aimAt = V(0, 1.2, 0); this.aim = V(0, 0, 1); this.bare = !gun; this.fists = false; this.arm = 0; this.step(0);
    r.fly?.afoot(r); r.group.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); cubes(r, afar());
  }
  get at() { return _a.set(this.x, 1.15, this.z); }
  // where a shot comes out, in the world
  barrel(o = V()) { this.g.updateMatrixWorld(true); return this.muzzle.getWorldPosition(o); }
  look(x, y, z) { this.aimAt.set(x, y, z); }
  strike(s = 0.62) { return this.w.every((t) => { this.swing = Math.min(1, t / s); if (t < s) return false; this.swing = -1; return true; }); }
  drop() { this.arm = 1; this.fists = true; if (this.gun) this.gun.group.visible = false; }
  take() { this.arm = 0; this.fists = false; if (this.gun) this.gun.group.visible = true; }
  fired() { this.kick = 1; if (this.gun?.id) fireGun(this.gun); }
  // it is over for this one. dir: the way they were hit
  fall(dir, k = 1) {
    if (this.lying) return; this.lying = true; this.upT = 0; const r = this.r; this.g.updateMatrixWorld(true); this.w.scene.attach(r.group); r.group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); if (this.iron) this.iron.visible = false;
    this.rag = new Ragdoll(r, V(dir.x * 1.5 * k, 0.5 * k, dir.z * 1.5 * k), V(dir.z * 1.7 * k, (this.i % 2 ? 1 : -1) * 0.9, -dir.x * 1.7 * k)); this.ragT = 0;
  }
  step(dt) {
    if (this.rag) { this.ragT += dt; if (this.ragT < 5 && dt > 0) { this.rag.step(dt, () => 0); const p = this.r.bones.pelvis.position; this.x = p.x; this.z = p.z; if (this.rag.hit > 2.2 && !this.landed) { this.landed = true; this.w.puff(p.x, 0, p.z, 14, 2); this.w.sound?.('thud', 0.55, p); } } return; }
    this.pace(dt); this.up += (this.upT - this.up) * ease(13, dt); this.low += (this.lowT - this.low) * ease(8, dt); this.kick *= Math.exp(-dt * (this.long ? 9 : 13)); this.flat += (this.flatT - this.flat) * ease(this.flatT ? 9 : 5, dt); if (this.gun?.id) cycleGun(this.gun, dt);
    const g = this.g, f = this.flat; g.position.set(this.x + this.reachX, f * 0.13, this.z + this.reachZ); g.rotation.set(-f * 1.42, this.h, 0); if (this.away) return;
    // the line of the gun, in their own space, and how far it can be from where they stand
    const c = Math.cos(this.h), s = Math.sin(this.h), dx = this.aimAt.x - this.x, dz = this.aimAt.z - this.z; _b.set(dx * c - dz * s, this.aimAt.y - 1.36 + this.low * 0.3, dx * s + dz * c); if (_b.z < 0.3) _b.z = 0.3; _b.normalize(); this.aim.lerp(_b, ease(16, dt || 1)).normalize();
    const iron = this.fists; if (this.iron) this.iron.visible = iron && !this.arm; if (this.gun) this.gun.group.visible = !iron && !this.arm;
    stance(this.r, { phase: this.phase, go: this.go, run: this.go * clamp((this.speed || 2) / 4, 0.2, 0.9), stride: 0.38 * clamp((this.speed || 2.4) / 3, 0.75, 1.15), low: this.low, up: this.up * (iron ? 0 : 1) * (1 - f), aim: this.aim, long: this.long && !iron, kick: this.kick, swing: this.swing, flinch: Math.max(this.flinch, f * 0.25), side: this.side, limp: this.limp, arm: this.arm, iron, t: this.t, armed: !!this.gun || iron });
    const hang = this.r.fly; if (hang && dt > 0) { hang.step(this.r, dt, this.go * 4); hang.place(this.r); }
  }
  dispose() { this.r.vox?.dispose?.(); this.g.removeFromParent(); this.r.group.removeFromParent(); }
}

// ---- on four, or eight
export class Beast extends Body {
  constructor(w, a, herd, kind, scale = 1) { super(w, a); const o = herd.make(); this.kind = kind; this.p = o.p; this.o = o.group; this.o.scale.multiplyScalar(scale); this.B = BODY[kind]; this.scale = scale; this.tall = Math.max(0.55, this.B.y * scale + 0.45); this.wide = 0.5 * Math.max(1, scale * 0.85); this.gait = this.B.gait * scale; this.g.add(this.o); this.nose = 0; this.roll = 0; this.dead = 0; this.o.traverse((q) => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); this.step(0); }
  // in, and back to where it stood
  async spring(x, z, touch) {
    const dx = x - this.x, dz = z - this.z, l = Math.hypot(dx, dz) || 1, far = Math.max(0.2, l - 0.72 - this.scale * 0.18), ax = this.x, az = this.z; let hit = false;
    await this.w.every((t) => { const T = 0.62; // down on its haunches, off, and back
      const u = t < 0.16 ? -0.1 * (t / 0.16) : t < 0.3 ? -0.1 + 1.1 * ((t - 0.16) / 0.14) : Math.max(0, 1 - (t - 0.34) / (T - 0.34)); this.x = ax + (dx / l) * far * Math.min(1, u); this.z = az + (dz / l) * far * Math.min(1, u); this.nose = t < 0.16 ? 0.14 * (t / 0.16) : t < 0.3 ? -0.34 : 0.1 * u; this.up = t > 0.16 && t < 0.34 ? Math.sin(((t - 0.16) / 0.18) * Math.PI) * 0.24 : 0; if (!hit && t >= 0.29) { hit = true; touch(); } return t >= T; });
    this.x = ax; this.z = az; this.nose = 0; this.up = 0;
  }
  // the tail comes over the top
  async sting(x, z, touch) { let hit = false; this.lash = 0; await this.w.every((t) => { this.lash = t < 0.22 ? -0.5 * (t / 0.22) : t < 0.34 ? -0.5 + 1.5 * ((t - 0.22) / 0.12) : Math.max(0, 1 - (t - 0.42) / 0.3); if (!hit && t >= 0.33) { hit = true; touch(); } return t >= 0.72; }); this.lash = 0; }
  fall(dir) { if (this.lying) return; this.lying = true; this.goT = 0; this.vx = dir.x * 1.3; this.vz = dir.z * 1.3; this.rollS = Math.sin(this.h) * dir.z - Math.cos(this.h) * dir.x > 0 ? 1 : -1; this.w.puff(this.x, 0, this.z, 10, 1.8); }
  step(dt) {
    if (this.away) return; const g = this.g; if (this.lying) { // over on its side, and then it lies still
      this.dead += dt; if (this.dead > 3 && this.settled) return; this.settled = this.dead > 3; const k = 1 - Math.exp(-this.dead * 7); this.x += this.vx * dt; this.z += this.vz * dt; this.vx *= Math.exp(-dt * 5); this.vz *= Math.exp(-dt * 5); this.go *= Math.exp(-dt * 6); g.position.set(this.x, this.B.lift * k * this.scale, this.z); this.o.rotation.set(0, 0, this.rollS * this.B.roll * k); g.rotation.set(0, this.h, 0); poseBeast(this.kind, this.p, { phase: this.phase, run: this.go, t: 0 }); return;
    }
    this.pace(dt); const lame = this.limp ? Math.max(0, Math.sin(this.phase * Math.PI * 2)) * 0.1 * this.go : 0; g.position.set(this.x + this.reachX, (this.up || 0) - this.flinch * 0.03, this.z + this.reachZ); g.rotation.set((this.nose || 0) + this.flinch * 0.12, this.h + this.flinch * 0.35 * this.side, lame - this.flinch * 0.16 * this.side);
    poseBeast(this.kind, this.p, { phase: this.phase, run: this.go * (this.limp ? 0.62 : 1), t: this.t }); if (this.head) this.p.head.rotation.x += this.head; if (this.lash && this.p.a0) for (let i = 0; i < 5; i++) for (const b of ['a', 'b']) this.p[b + i].rotation.x += this.lash * (i ? 0.2 : 0.32);
  }
  dispose() { this.g.removeFromParent(); }
}

// ---- whoever came to watch
class Watcher {
  constructor(w, f, s, arms) { this.w = w; this.f = f; this.arms = arms; this.t = s.x * 3 + s.z; this.h0 = s.h; this.glad = 0; f.group.position.set(s.x, s.y, s.z); f.group.rotation.y = s.h; w.scene.add(f.group); poseFolk(f, { arms }); cubes(f, afar()); this.x = s.x; this.z = s.z; }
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
const LONG = new Set(['smg', 'scatter', 'rail', 'thumper']);
const bar = (mat) => { const m = new THREE.Mesh(IRON, mat); return m; }, IRON = new THREE.CylinderGeometry(0.011, 0.013, 0.56, 7).rotateX(Math.PI / 2).translate(0, 0, 0.2);

export function castOf(w, f, { you }) {
  const steel = new THREE.MeshStandardMaterial({ color: 0x5a5852, roughness: 0.55, metalness: 0.75 }), mat = machineMat(), fur = grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { attr: true, local: true, amt: 0.6, dust: 0.04, scale: 1.1, bump: 0.0012, worn: true }), herds = {}; fur.color.setScalar(0.74); // a shade darker than out on the road, where they are never seen against this sand
  w.disp.push(steel, mat, fur, IRON.clone());
  return f.all.map((a) => {
    if (!a.foe) return mine(w, a, you, steel);
    if (a.beast) { const H = (herds[a.beast] ||= new Herd(a.beast, fur)); return new Beast(w, a, H, a.beast, a.scale || 1); }
    const heavy = a.mind === 'heavy' && (HEAVY[a.name] || HEAVY['THE DOORMAN']), who = heavy || POWER_RIDERS.find((r) => r.id === a.who) || POWER_RIDERS[0], look = heavy ? heavy.look() : who.look;
    const colors = { body: who.paint[0], accent: who.paint[1], helmet: who.paint[2] ?? who.paint[0], rider: look.rider }, r = buildRider(colors, palette(colors), 'sport', look), gun = buildGun(a.gun.base, mat, a.gun.lvl || 1); r.gunMount.add(gun.group); r.muzzle.position.set(...gun.muzzle); r.gun = gun; r.afoot(); poseFolk(r);
    return new Person(w, a, r, gun, { iron: bar(steel), long: LONG.has(a.gun.base), tall: 1.76 * (look.build?.tall || 1) });
  });
}
function mine(w, a, you = {}, steel) {
  const b = getBike(you.bikeId || undefined), pm = createBikeMesh(styledColors(b.colors, you.style), 'sport', 7, playerLook(you.style), true), r = pm.rider; applyGearVisuals(pm, { weaponId: you.gun || 'pistol', weaponLvl: you.gunLvl || 1, tint: you.tint || null, armourLvl: you.plate || 0 }); fitTownGear(pm, you.gear || []);
  w.livery = new Livery({ px: lvl.rank > 1 ? 1024 : 512 }); w.livery.dress(pm, 'me', 2); r.group.removeFromParent(); w.disp.push(pm.mat); pm.group.traverse((o) => { o.geometry?.dispose(); }); r.afoot(); poseFolk(r);
  const P = new Person(w, a, r, r.gun, { iron: bar(steel), long: LONG.has(a.gun?.base), tall: 1.76 * (r.look?.build?.tall || 1) }); mend(r); putOn(r, you.wounds || []); return P;
}

const RABBLE = [
  { suit: 0x514636, trim: 0x4a5548, cloth: 0x5c5a44, head: 'hood', mask: 'scarf', poncho: true }, { suit: 0x5a4a3a, trim: 0x3d4a55, hat: 0x5a4630, head: 'brim', mask: 'scarf' },
  { suit: 0x47503f, trim: 0x5b4a34, hat: 0x2f352c, head: 'cap', mask: 'beard', skin: 0x7c5a3e }, { suit: 0x43382f, trim: 0x6d3a28, cloth: 0x7a5a3c, head: 'hood', mask: 'gas', poncho: true },
];
export function crowdOf(w, seats, { host = null, n = 3 }) { // whoever got you into this stands where you can see them
  const L = [], s = [seats[1], seats[0], seats[3], seats[2]].filter(Boolean); for (let i = 0; i < Math.min(n, s.length); i++) { const look = i === 0 && host ? host.look : RABBLE[(w.G.seed + i) % RABBLE.length]; L.push(new Watcher(w, buildFolk({ ...look, lod: w.q ? 1 : 2 }), s[i], ['gun', 'hang', 'work', 'hang'][i % 4])); } return L;
}

