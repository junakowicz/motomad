import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { cut } from './scrap.js';
import { F, mirror, ironMat, rocketGeo } from './hardware.js';
import { maskMotion } from './materials.js';
import { townsHere } from './rider.js';
import { buildFolk, poseFolk } from './townsfolk.js';
import { cubes, afar } from './voxel.js';

// ---------------------------------------------------------------------------
// Vertibird — a tiltrotor with an open cabin and a man in the door. Where the
// gunship stands off and lobs heavy rockets, this one sweeps in over the pack,
// swings broadside just ahead of the player and lets its gunner hose small
// unguided missiles from a swivel mount. They sting rather than kill. Shoot
// the gunner and the ship has no teeth until it fetches another.
// ---------------------------------------------------------------------------
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (dt, k) => 1 - Math.exp(-dt * k);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const MINI = 27;       // m/s relative to the ship: over half a second to dodge
const RANGE = 42;
const SCALE = 1.02;
const FLOOR = -0.82;

function vertibird() {
  const grp = new THREE.Group(); grp.rotation.order = 'YXZ';
  const m = ironMat(0.45), K = new Mold(), hull = fin(0x4a4f52, 0.55, 0.35, 0.45), dark = fin(0x2a2d2f, 0.62, 0.35, 0.4);
  const skin = { ...hull, c: (x, y, z) => (z < -4.5 && z > -4.95 ? 0xa8a294 : z < -5.05 && z > -5.3 ? 0x9a4a1c : y < -0.5 ? 0x3a3f41 : 0x687074) };
  const body = (o) => [[4.12, 0, -0.26, 0.1 + o, 0.08 + o, 0.95], [3.95, 0, -0.22, 0.46 + o, 0.38 + o, 0.9], [3.4, 0, -0.06, 0.88 + o, 0.76 + o, 0.85], [2.5, 0, 0.1, 1.13 + o, 0.98 + o, 0.75], [1.3, 0, 0.14, 1.2 + o, 1.06 + o, 0.66], [-1.6, 0, 0.14, 1.2 + o, 1.06 + o, 0.66], [-2.6, 0, 0.36, 0.92 + o, 0.78 + o, 0.74], [-3.5, 0, 0.62, 0.48 + o, 0.42 + o, 0.85], [-6.1, 0, 0.95, 0.18 + o, 0.2 + o, 1]];
  const door = (x, y, z) => Math.max(0.55 - Math.abs(x), Math.abs(z + 0.05) - 1.02, Math.abs(y - 0.06) - 0.84);
  K.add(cut(loft(body(0), { seg: 56, sub: 9 }), door), skin);
  // greenhouse nose: one bug-eyed canopy, ribbed
  K.add(cut(loft(body(0.022), { seg: 48, sub: 7 }), (x, y, z) => Math.min(z - 2.35, y + 0.2 + (z - 3.2) * 0.35)), F.glass);
  const ring = (z, r, h, cy) => K.add(tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.8) * r, cy + Math.pow(Math.sin(a), 0.8) * h, z]; }), 0.032, 26, 6), dark);
  ring(2.36, 1.17, 1.04, 0.1); ring(3.0, 1.03, 0.92, 0.02); ring(3.55, 0.83, 0.72, -0.08);
  for (const a of [0.55, 1.57, 2.59]) K.add(tube([[Math.cos(a) * 1.12, 0.1 + Math.sin(a) * 1.05, 2.36], [Math.cos(a) * 1.02, 0.03 + Math.sin(a) * 0.94, 3.0], [Math.cos(a) * 0.82, -0.08 + Math.sin(a) * 0.74, 3.55], [Math.cos(a) * 0.46, -0.2 + Math.sin(a) * 0.4, 3.97]], 0.028, 16, 6), dark);
  K.add(turn([[0.001, 0.2], [0.16, 0.14], [0.2, 0], [0.16, -0.16]], 16, 'z').translate(0, -0.68, 3.5), F.dark); K.add(turn([[0.001, 0.03], [0.09, 0.02], [0.1, 0]], 14, 'z').translate(0, -0.68, 3.7), F.lamp);
  // cabin: deck, bulkheads, bench, webbing, a red night lamp
  K.add(rbox(2.24, 0.08, 2.5, 0.02, 0, FLOOR - 0.04, -0.05), F.steel); K.add(rbox(2.1, 1.8, 0.05, 0.02, 0, 0.06, 1.16), dark); K.add(rbox(2.1, 1.8, 0.05, 0.02, 0, 0.06, -1.28), dark);
  K.add(rbox(1.5, 0.05, 0.16, 0.02, 0, 1.06, -0.5), fin(0xffb060, 0.4, 0, 0, 2.2)); for (const z of [1.1, -1.22]) mirror((s) => { K.add(rbox(0.28, 0.34, 0.2, 0.02, s * 0.62, FLOOR + 0.18, z * 0.88), F.olive); K.add(rbox(0.3, 0.05, 0.22, 0.01, s * 0.62, FLOOR + 0.37, z * 0.88), F.oliveD); });
  mirror((s) => {
    K.add(rod([s * 1.24, 0.98, 1.05], [s * 1.24, 0.98, -2.5], 0.03, 6), F.steel); K.add(rod([s * 1.24, FLOOR, 1.0], [s * 1.24, FLOOR, -1.1], 0.035, 6), F.bare); // door rail and sill
    K.add(rbox(0.05, 1.5, 1.15, 0.04, s * 1.22, 0.16, -1.72, 0, s * 0.1), F.rust); K.add(rbox(0.06, 0.4, 0.5, 0.05, s * 1.245, 0.42, -1.66, 0, s * 0.1), F.glass); // the door, slid back for good
    K.add(loft([[1.9, s * 1.12, -0.72, 0.12, 0.12, 0.9], [1.4, s * 1.18, -0.78, 0.26, 0.24, 0.8], [-1.3, s * 1.18, -0.78, 0.26, 0.24, 0.8], [-2.2, s * 1.05, -0.62, 0.1, 0.1, 0.9]], { seg: 18, sub: 3 }), dark); // sponsons
    for (const z of [1.2, -1.1]) K.add(tube([[s * 1.15, -0.9, z], [s * 1.35, -1.2, z], [s * 1.42, -1.42, z]], 0.05, 8, 8), F.steel); K.add(tube([[s * 1.42, -1.3, 2.0], [s * 1.42, -1.44, 1.6], [s * 1.42, -1.44, -1.5], [s * 1.42, -1.38, -1.8]], 0.055, 16, 8), F.steel);
    K.add(loft([[0, 0, 0, 0.78, 0.15, 0.9], [2.6, 0, 0.04, 0.58, 0.12, 0.9]], { seg: 20, sub: 2 }).rotateY(s * Math.PI / 2).translate(s * 0.85, 1.14, -0.3), skin); K.add(rod([s * 1.18, 0.6, -0.9], [s * 2.5, 1.08, -0.45], 0.05, 8), F.steel); // high wing, strut
    K.add(loft([[0, 0, 0, 0.42, 0.05, 0.9], [1.35, 0, 0.05, 0.3, 0.04, 0.9]], { seg: 14, sub: 1 }).rotateY(s * Math.PI / 2).translate(s * 0.08, 1.0, -5.7), skin);
    K.add(sheet((u, v) => [s * (1.42 + v * 0.12), 0.72 + v * 1.25, -5.25 - u * (0.95 - v * 0.35) - v * 0.45], 6, 6), skin); K.add(rbox(0.05, 0.07, 0.09, 0.02, s * 1.56, 2.0, -6.2), F.beacon);
    K.add(rbox(0.04, 0.7, 0.8, 0.02, s * 1.19, 0.05, 1.7, 0, s * 0.06), F.rust);
  });
  K.add(rbox(0.9, 0.3, 2.0, 0.1, 0, 1.2, -0.4), dark); K.add(rod([0.3, 1.2, -2.2], [0.3, 1.9, -2.5], 0.016, 5), F.steel);
  grp.add(K.mesh(m));

  // engines that swing from lift to thrust
  const disc = new THREE.MeshBasicMaterial({ color: 0x15171a, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
  const nacelles = [], rotors = [];
  mirror((s) => {
    const N = new THREE.Group(); N.position.set(s * 3.55, 1.2, -0.3); const B = new Mold();
    B.add(loft([[-1.35, 0, 0, 0.24, 0.24, 1], [-1.1, 0, -0.02, 0.36, 0.4, 0.95], [0.1, 0, 0, 0.44, 0.52, 0.88], [0.85, 0, 0, 0.38, 0.42, 0.92], [1.12, 0, 0, 0.22, 0.22, 1]], { axis: 'y', seg: 24, sub: 4 }), skin);
    B.add(turn([[0.19, -1.2], [0.27, -1.34], [0.24, -1.42], [0.17, -1.36], [0.12, -1.2]], 18, 'y'), F.rust); B.add(turn([[0.16, -1.25], [0.001, -1.22]], 14, 'y'), fin(0xff5a18, 0.5, 0, 0, 2.2));
    B.add(rbox(0.3, 0.5, 0.12, 0.04, 0, 0.42, 0.44), F.dark); for (let k = 0; k < 4; k++) B.add(rbox(0.26, 0.02, 0.05, 0.004, 0, 0.26 + k * 0.1, 0.5), F.bare); B.add(turn([[0.45, -0.03], [0.47, 0], [0.45, 0.03]], 22, 'y').scale(1, 1, 1.16).translate(0, -0.3, 0), F.hazard);
    N.add(B.mesh(m));
    const R = new THREE.Group(); R.position.y = 1.16; const Q = new Mold(); Q.add(turn([[0.001, 0.34], [0.1, 0.27], [0.19, 0.08], [0.21, -0.05]], 16, 'y'), F.dark);
    for (let b = 0; b < 3; b++) Q.add(place(loft([[0.12, 0, 0, 0.07, 0.05, 0.9], [0.5, 0, 0, 0.2, 0.035, 0.9], [2.15, 0, 0, 0.17, 0.016, 0.9]], { seg: 10, sub: 2 }).rotateZ(0.16), 0, 0.02, 0, 0, (b / 3) * Math.PI * 2, 0), { ...F.dark, c: (x, y, z) => (Math.hypot(x, z) > 1.95 ? 0xb8861a : 0x1c1d1f) });
    R.add(Q.mesh(m)); const D = new THREE.Mesh(new THREE.RingGeometry(0.3, 2.2, 40), disc); D.rotation.x = -Math.PI / 2; D.position.y = 0.03; R.add(D); N.add(R);
    grp.add(N); nacelles.push(N); rotors.push(R);
  });

  // the door mount: seat, pintle and launcher turn as one
  const mount = new THREE.Group(); mount.rotation.order = 'YXZ'; const W = new Mold();
  W.add(turn([[0.2, 0], [0.18, 0.04], [0.05, 0.07], [0.045, 0.72]], 14, 'y').translate(0, 0, -0.1), F.steel); W.add(rod([0, 0.1, -0.1], [0, 0.16, -0.72], 0.035, 8), F.steel); W.add(rod([0, 0.14, -0.74], [0, 0.42, -0.74], 0.035, 8), F.steel); W.add(rbox(0.38, 0.06, 0.34, 0.025, 0, 0.44, -0.74), F.oliveD); W.add(rbox(0.36, 0.4, 0.05, 0.025, 0, 0.68, -0.94, -0.12), F.oliveD);
  mount.add(W.mesh(m)); grp.add(mount);
  const gun = new THREE.Group(); gun.position.set(0, 0.79, -0.28); const G = new Mold();
  mirror((s) => { G.add(rod([s * 0.1, -0.07, -0.06], [s * 0.1, 0.08, -0.06], 0.02, 8), F.rubber); G.add(rod([s * 0.1, 0.0, -0.06], [s * 0.08, 0.0, 0.1], 0.014, 6), F.steel); });
  G.add(rbox(0.24, 0.2, 0.42, 0.03, 0, 0.0, 0.3), F.olive); G.add(turn([[0.001, 0.12], [0.17, 0.11], [0.19, 0.08], [0.19, -0.1], [0.17, -0.12], [0.001, -0.12]], 20, 'x').translate(-0.24, -0.02, 0.3), F.oliveD);
  for (let i = 0; i < 6; i++) { const a = i * 1.0472; G.add(turn([[0.034, 0.45], [0.05, 0.45], [0.05, 1.22], [0.036, 1.22], [0.034, 0.7]], 12, 'z').translate(Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0), F.steel); }
  for (const z of [0.52, 0.86, 1.14]) G.add(turn([[0.155, -0.02], [0.165, 0], [0.155, 0.02]], 22, 'z').translate(0, 0, z), F.hazard); G.add(rbox(0.3, 0.24, 0.02, 0.01, 0.2, 0.18, 0.52), F.rust);
  gun.add(G.mesh(m)); const muzzle = new THREE.Object3D(); muzzle.position.z = 1.28; gun.add(muzzle); mount.add(gun);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.2, 1.1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); flash.position.z = 1.3; flash.visible = false; gun.add(flash);

  grp.scale.setScalar(SCALE); maskMotion(grp);
  return { mesh: grp, mats: [{ m, hex: 0xffffff }], nacelles, rotors, mount, gun, muzzle, flash, man: townsHere() ? doorman() : null };
}
// the man in the door comes from a town, and they are loaded after the riders (rider.js): begin a race sooner than that, and he gets in before its first pass
function doorman() {
  const man = buildFolk({ suit: 0x5d6038, trim: 0x33301f, dark: 0x1c1b14, hat: 0x7d3420, cloth: 0x8a6a34, skin: 0x8a6444, head: 'cap', mask: 'scarf', apron: true, pack: true, lod: 1, seated: true });
  man.group.traverse((o) => { if (o.material?.emissive) { o.material.emissive.setHex(0xff9a50); o.material.emissiveIntensity = 0.03; } }); // the cabin lamp finds him
  man.glow = 0.03; cubes(man, afar()); man.group.position.z = -0.74; return man;
}

export class VertibirdSquad {
  constructor(scene, track) {
    this.scene = scene; this.track = track; this.list = []; this.shots = [];
    const v = vertibird(); Object.assign(v, { bird: true, name: 'VERTIBIRD', maxHp: 8, flying: true }); this.list.push(v); scene.add(v.mesh);
    // a fixed pool of missiles: nothing is built mid-race
    const proto = rocketGeo(), flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 3.8, 0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), ball = new THREE.SphereGeometry(0.2, 6, 5);
    this.pool = Array.from({ length: 14 }, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(proto.geometry, proto.material)); const f = new THREE.Mesh(ball, flame); f.position.y = -0.1; g.add(f); g.scale.setScalar(0.46); g.visible = false; scene.add(g); return g; });
    this.resetAll();
  }

  resetAll() {
    for (const s of this.shots) s.mesh.visible = false; this.shots.length = 0;
    for (const v of this.list) { this._arm(v); Object.assign(v, { door: Math.random() < 0.5 ? 1 : -1, }); this._park(v); }
  }
  // out of sight, waiting for its next pass
  _park(v) {
    Object.assign(v, { mode: 'wait', wait: Infinity /* AirPatrol calls it in */, dead: false, falling: false, hp: v.maxHp, burnT: 0, deadT: 0, justCrashed: false, s: 0, lateral: 0, worldY: 0, speed: 0, roll: 0, pitch: 0, yaw: 0, vLat: 0, vy: 0, t: 0, phase: Math.random() * 9, cd: 1.2, burst: 0, kick: 0, tilt: 1, jink: 0 });
    v.mesh.visible = false; for (const e of v.mats) e.m.color.setHex(e.hex);
  }
  _arm(v) {
    v.gunnerHp = 2; v.gunnerOut = false; v.gunnerFall = null; if (!v.man && townsHere()) v.man = doorman(); if (!v.man) return;
    v.mount.add(v.man.group); v.man.group.position.set(0, 0, -0.74); v.man.group.quaternion.identity(); v.man.group.scale.setScalar(1); v.man.group.visible = true;
  }
  _enter(v, playerS, y) { // from behind, low over the pack
    v.door = -v.door; this._arm(v); v.mode = 'in'; v.t = 0; v.s = Math.max(2, playerS - 55); v.lateral = v.door * 2; v.worldY = y + 17; v.fresh = true; v.mesh.visible = true; v.cd = 0.7; v.burst = 0;
    v.mount.position.set(v.door * 0.92, FLOOR, -0.05); v.mount.rotation.y = v.door * Math.PI / 2;
  }

  update(dt, g, racing) {
    if (dt <= 0) return;
    const P = g.guide(this.list[0]), L = this.track.length, pv = P.crashed ? 0 : P.speed, ps = P.info.s; // whoever it has come for
    for (const v of this.list) {
      const spin = v.dead && !v.falling ? 0 : 34; v.rotors[0].rotation.y += spin * dt; v.rotors[1].rotation.y -= spin * dt;
      this._gunnerFall(v, dt); if (this.follow && !v.dead && !v.falling && !this.follow(v, dt)) continue;
      if (v.mode === 'wait') { if (racing && !g.hud.finished && (v.wait -= dt) <= 0 && ps < L - 500 && townsHere() && !this._roof(ps - 100, ps + 160)) this._enter(v, ps, P.y); else continue; }
      if (v.falling) { this._fall(v, dt); continue; }
      if (v.dead) { v.deadT -= dt; if (v.deadT <= 0) this._park(v); continue; }
      v.t += dt; v.phase += dt; if (this.follow) { this._aimed(v, dt); continue; }
      const roof = this._roof(v.s - 15, v.s + Math.max(70, v.speed * 2)), leave = roof || g.hud.finished || ps > L - 260;
      if (v.mode === 'in' && v.s > ps + 9) { v.mode = 'hover'; v.t = 0; v.stay = 13 + Math.random() * 5; }
      if ((v.mode === 'hover' && (v.t > v.stay || (v.gunnerOut && v.t > v.quit))) || (v.mode !== 'out' && leave)) { v.mode = 'out'; v.t = 0; }
      if (v.mode === 'out' && v.t > 5) { const hp = v.hp; this._park(v); v.hp = hp; continue; }

      // station: broadside, a few bike lengths ahead, just off the racing line
      const hw = this.track.halfWidth, hov = v.mode === 'hover', out = v.mode === 'out';
      const wantS = out ? v.s + 60 : Math.min(ps + 15 + Math.sin(v.phase * 0.53) * 3.5, L - 60);
      const wantV = out ? pv + 14 + v.t * 9 : clamp(pv + (wantS - v.s) * (hov ? 1.1 : 0.9), 0, 105);
      v.speed += (wantV - v.speed) * ease(dt, 2.8); v.s = clamp(v.s + v.speed * dt, 0, L - 12);
      const wantLat = -v.door * (hov ? hw * 0.5 + 1.6 + Math.sin(v.phase * 0.8) * 1.3 : hw * 0.4) + v.jink; v.jink *= Math.exp(-dt * 1.6);
      const aLat = clamp((wantLat - v.lateral) * 5 - v.vLat * 3.6, -13, 13); v.vLat += aLat * dt; v.lateral += v.vLat * dt;
      const sm = this.track.interpAt(v.s), alt = out ? 8 + v.t * 11 : hov ? 5.6 + Math.sin(v.phase * 1.25) * 0.55 : 8.5;
      v.worldY += (Math.max(sm.y, hov ? P.y - 1 : -1e9) + alt - v.worldY) * ease(dt, hov ? 2.2 : 1.7);
      const p = v.mesh.position, ox = p.x, oy = p.y, oz = p.z; p.set(sm.x + sm.nx * v.lateral, v.worldY, sm.z + sm.nz * v.lateral);
      if (v.fresh) { v.fresh = false; v.yaw = 0; v.vel = V(); } else v.vel.set((p.x - ox) / dt, (p.y - oy) / dt, (p.z - oz) / dt);
      // the whole ship crabs round to bring the open door to bear
      const q = v.foe && v.foe !== 'player' ? v.foe.pose() : g.player, toP = Math.atan2(q.x - p.x, q.z - p.z), open = wrap(toP - v.door * Math.PI / 2 - sm.angle);
      const crab = hov ? clamp(Math.sign(open) * Math.max(0, Math.abs(open) - 0.5), -1.05, 1.05) : 0;
      v.yaw += clamp(crab - v.yaw, -1.5 * dt, 1.5 * dt) * 0.9;
      const thrust = clamp((wantV - v.speed) / 22, -0.35, 0.4), side = clamp(-aLat * 0.028, -0.34, 0.34), cy = Math.cos(v.yaw), sy = Math.sin(v.yaw);
      v.pitch += (thrust * cy - side * sy + (hov ? 0.03 : 0.1) - v.pitch) * ease(dt, 3); v.roll += (side * cy + thrust * sy - v.roll) * ease(dt, 3);
      v.mesh.rotation.set(v.pitch, sm.angle + v.yaw, v.roll);
      const tilt = clamp(v.speed / 95, 0, 0.75) * (hov ? 0.75 : 1.35) + thrust * 0.5; v.tilt += (tilt - v.tilt) * ease(dt, 2.4); for (const n of v.nacelles) n.rotation.x = v.tilt;
      this._gunner(v, dt, g, racing && hov && g.raceT > 2 && !g.hud.finished);
      if (hov && Math.random() < dt * 9 && v.worldY - sm.y < 9) g.dust.p._emit(p.x + (Math.random() - 0.5) * 7, sm.y + 0.2, p.z + (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 9, 0.6, (Math.random() - 0.5) * 9, 0.7, 1.3, 1, 2); // rotor wash
    }
    this._shots(dt, g); this._sound(g.audio);
  }

  _roof(a, b) { for (let s = a; s <= b; s += 20) if (this.track.isInTunnel(s)) return true; return false; }

  // pick a rider, swing the mount, fire in short ragged bursts
  _gunner(v, dt, g, live) {
    v.kick *= Math.exp(-dt * 13); v.flash.visible = v.kick > 0.55; if (v.flash.visible) v.flash.scale.setScalar(0.35 + Math.random() * 0.45);
    const base = v.door * Math.PI / 2;
    if (v.gunnerOut) { v.gun.rotation.x += (0.75 + Math.sin(v.phase * 2.1) * 0.12 - v.gun.rotation.x) * ease(dt, 3); v.mount.rotation.y = base + Math.sin(v.phase * 1.3) * 0.35; v.gun.position.z = -0.28; return; }
    const P = g.player, p = v.mesh.position, up = !P.crashed && g.playerImmunT <= 0;
    const near = (a) => { // a rival he can swing the door onto
      if (a.eliminated || a.down || a.immune) return false; const q = a.pose(), dx = q.x - p.x, dz = q.z - p.z;
      return Math.hypot(dx, dz) < RANGE - 4 && Math.abs(wrap(Math.atan2(dx, dz) - base - v.mesh.rotation.y + v.yaw)) < 1.8;
    };
    v.stale = v.cd <= 0 ? (v.stale || 0) + dt : 0; // cannot bring the gun to bear: pick someone else
    if (v.foe && (v.foe === 'player' ? !up : !near(v.foe)) || v.stale > 1.5) { v.foe = null; v.burst = 0; v.stale = 0; }
    if (!v.foe) { // one mark per burst, everyone in reach equally fair game
      const R = g.ais.filter(near); if (up) R.push('player');
      v.foe = R.length ? R[Math.random() * R.length | 0] : null;
    }
    let T = null; if (v.foe === 'player' && up) T = { x: P.x, y: P.y, z: P.z, vx: Math.sin(P.heading) * P.speed, vz: Math.cos(P.heading) * P.speed };
    else if (v.foe && v.foe !== 'player' && !v.foe.eliminated) { const q = v.foe.pose(); T = { x: q.x, y: q.y, z: q.z, vx: Math.sin(q.heading) * v.foe.speed, vz: Math.cos(q.heading) * v.foe.speed }; }
    v.mesh.updateMatrixWorld(true);
    let off = 9, dist = 99; const o = v.gun.getWorldPosition(V());
    if (T) {
      dist = Math.hypot(T.x - o.x, T.z - o.z); const lead = dist / MINI;
      // he reads your line half a second late: hold it and he finds you, swerve and he doesn't
      const lag = v.read ||= { foe: null, vx: 0, vz: 0 }; if (lag.foe !== v.foe) Object.assign(lag, { foe: v.foe, vx: T.vx, vz: T.vz });
      const k = ease(dt, 2.2); lag.vx += (T.vx - lag.vx) * k; lag.vz += (T.vz - lag.vz) * k; Object.assign(T, { vx: lag.vx, vz: lag.vz });
      const ax = T.x + (T.vx - v.vel.x) * lead - o.x, ay = T.y + 0.7 - o.y, az = T.z + (T.vz - v.vel.z) * lead - o.z;
      const l = v.mesh.worldToLocal(V(o.x + ax, o.y + ay, o.z + az)).sub(v.mesh.worldToLocal(o.clone()));
      const want = clamp(wrap(Math.atan2(l.x, l.z) - base), -1.05, 1.05), now = v.mount.rotation.y - base; off = Math.abs(wrap(Math.atan2(l.x, l.z) - v.mount.rotation.y));
      v.mount.rotation.y = base + now + clamp((want - now) * 6, -2.6, 2.6) * dt; v.gun.rotation.x += (clamp(-Math.atan2(l.y, Math.hypot(l.x, l.z)), -0.4, 0.8) - v.gun.rotation.x) * ease(dt, 7);
      v.aim = V(ax, ay, az).normalize();
    }
    v.gun.position.z = -0.28 - v.kick * 0.09;
    poseFolk(v.man, { sit: 0.46, arms: 'warm', t: v.phase, headP: 0.12 + v.gun.rotation.x * 0.4 - v.kick * 0.06 });
    v.man.group.position.z = -0.74 - v.kick * 0.03;
    v.cd -= dt * g.missileMul;
    if (!live || !T || g.missileMul <= 0 || off > 0.3 || dist > RANGE || v.cd > 0) return;
    if (!v.burst) { v.burst = 3 + (Math.random() * 2 | 0); if (v.foe === 'player') g.audio.beep(420, 0.07); }
    this._fire(v, g); v.burst--; if (!v.burst) v.foe = null; v.cd = v.burst ? 0.17 : 3.8 + Math.random() * 0.8;
  }

  _fire(v, g) {
    const mesh = this.pool.find((m) => !m.visible); if (!mesh) return;
    const at = v.muzzle.getWorldPosition(V()), j = () => (Math.random() - 0.5) * 0.17; // ragged on purpose
    const dir = v.aim.clone().add(V(j(), j() * 0.6, j())).normalize(), vel = dir.clone().multiplyScalar(MINI).add(v.vel);
    v.kick = 1; this.onFire?.(this.fly(g, at, vel, mesh));
  }
  // one of them in the air
  fly(g, at, vel, mesh = this.pool.find((m) => !m.visible)) {
    if (!mesh) return null; mesh.visible = true; mesh.position.copy(at); mesh.quaternion.setFromUnitVectors(V(0, 1, 0), vel.clone().normalize());
    const s = { mesh, pos: at.clone(), vel, life: 2.2, hint: null, trail: 0 }; this.shots.push(s); this._whoosh(g.audio, at); return s;
  }
  // the gunner as somebody else sees him: his mount is where it was said to be
  _aimed(v, dt) {
    v.kick *= Math.exp(-dt * 13); v.flash.visible = v.kick > 0.55; v.gun.position.z = -0.28 - v.kick * 0.09;
    if (!v.gunnerOut) { poseFolk(v.man, { sit: 0.46, arms: 'warm', t: v.phase, headP: 0.12 + v.gun.rotation.x * 0.4 - v.kick * 0.06 }); v.man.group.position.z = -0.74 - v.kick * 0.03; }
  }

  _shots(dt, g) {
    const P = g.player, R = []; if (!P.crashed) R.push({ x: P.x, y: P.y, z: P.z, vx: Math.sin(P.heading) * P.speed, vz: Math.cos(P.heading) * P.speed });
    if (this.shots.length) for (const a of g.ais) if (!a.eliminated) { const q = a.pose(); R.push({ x: q.x, y: q.y, z: q.z, vx: Math.sin(q.heading) * a.speed, vz: Math.cos(q.heading) * a.speed }); }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.life -= dt; s.vel.y -= 2.5 * dt; s.pos.addScaledVector(s.vel, dt); s.mesh.position.copy(s.pos);
      if ((s.trail += dt * 60) >= 1) { s.trail = 0; g.dust.p._emit(s.pos.x, s.pos.y, s.pos.z, s.vel.x * 0.55, 0.3, s.vel.z * 0.55, 0.32, 0.42, 1); if (Math.random() < 0.4) g.storm.ember(s.pos.x, s.pos.y, s.pos.z, s.vel.x * 0.6, 0.4, s.vel.z * 0.6, 0.22); }
      let hit = false; // closest approach over the frame, seen from each bike
      for (const b of R) { const x = s.pos.x - b.x, y = s.pos.y - b.y - 0.75, z = s.pos.z - b.z, u = s.vel.x - b.vx, w = s.vel.z - b.vz, h = s.vel.y, q = u * u + w * w + h * h, t = q > 0 ? clamp((x * u + y * h + z * w) / q, 0, dt) : 0; if ((x - u * t) ** 2 + (y - h * t) ** 2 + (z - w * t) ** 2 < 0.55) { hit = true; break; } }
      const n = this.track.nearest(s.pos.x, s.pos.z, s.hint); s.hint = n.index;
      if (hit || s.life <= 0 || s.pos.y <= n.sample.y + 0.15) { this.kill(s); this._pop(g, s.pos, n.sample.y); }
    }
  }
  kill(s) { const i = this.shots.indexOf(s); if (i >= 0) { this.shots.splice(i, 1); s.mesh.visible = false; } }

  // a firecracker beside a rocket: stings, nudges, never throws the rider
  _pop(g, p, ground) {
    const at = { x: p.x, y: Math.max(p.y, ground + 0.3), z: p.z };
    g.boomFx.spawn(at, 0.24, false, ground, true); g.sparks.burst(at, 16, 8); g.dust.burst(at, 5, 3.5); g.audio.explosion(at, 0.28);
    const P = g.player, d = Math.hypot(P.x - at.x, P.y + 0.7 - at.y, P.z - at.z);
    if (!P.crashed && !g.hud.finished && d < 2.1) {
      const near = d < 1.05; g.damagePlayer(near ? 6 : 2, near ? 0.12 : 0); if (near) { P.speed *= 0.95; g.sparks.burst({ x: P.x, y: P.y + 0.7, z: P.z }, 12, 6); }
    }
    g.shake = Math.max(g.shake, clamp(0.5 - d / 22, 0, 0.42));
    for (const a of g.ais) { if (a.eliminated || a.armor < 1 && a.hp <= 8) continue; /* he wears rivals down; the kill is left to the riders */ const q = a.pose(), e = Math.hypot(q.x - at.x, q.z - at.z); if (e < 1.05) { if (g.aiHit(a, 6, 0.15, 'kinetic', false) !== 'armor') a.speed *= 0.95; } else if (e < 2.1) g.aiHit(a, 2, 0, 'kinetic', false); }
  }

  // ---- being shot at
  gunnerPos(v) { return v.man.bones.spine_03.getWorldPosition(V()); }
  hitGunner(v, dmg, dir) {
    if (v.gunnerOut) return false; v.gunnerHp -= dmg; if (v.gunnerHp > 0) return false;
    v.gunnerOut = true; v.quit = v.t + 1.6; v.burst = 0; const m = v.man.group; this.scene.attach(m); const o = V(v.door, 0, 0).applyQuaternion(v.mesh.quaternion);
    v.gunnerFall = { vel: (v.vel || V()).clone().addScaledVector(o, 3.2).addScaledVector(dir, 1.5).add(V(0, 1.6, 0)), axis: V(o.z, 0.25, -o.x).normalize(), spin: 4.6, t: 0, hint: null, down: false };
    return true;
  }
  _gunnerFall(v, dt) {
    const f = v.gunnerFall; if (!f) return; const m = v.man.group; f.t += dt;
    if (!f.down) { f.vel.y -= 13 * dt; m.rotateOnWorldAxis(f.axis, f.spin * dt); poseFolk(v.man, { arms: 'work', t: f.t * 1.6, headP: 0.3 }); }
    m.position.addScaledVector(f.vel, dt); const n = this.track.nearest(m.position.x, m.position.z, f.hint); f.hint = n.index;
    if (m.position.y < n.sample.y + 0.25) { m.position.y = n.sample.y + 0.25; if (!f.down) { f.down = true; m.rotation.set(Math.PI / 2, 0, Math.atan2(f.vel.x, f.vel.z), 'YXZ'); } f.vel.y = 0; f.vel.multiplyScalar(Math.exp(-dt * 3.5)); }
    if (f.t > 6) { m.visible = false; v.gunnerFall = null; }
  }
  jolt(v) { v.jink = clamp(v.jink + (Math.random() < 0.5 ? -1 : 1) * 1.1, -2.5, 2.5); }

  startFalling(v) { if (v.dead || v.falling) return; v.falling = true; v.vy = 3.6; v.vLat = Math.sign(v.lateral || -v.door) * 4; v.spin = -v.door * 1.2; v.broke = Math.random() < 0.5 ? 0 : 1; v.t = 0; }
  // one engine gone: it slews flat, then the dead wing drops
  _fall(v, dt) {
    v.t += dt; v.vy -= 10 * dt; v.worldY += v.vy * dt; v.speed *= Math.exp(-dt * 0.3); v.s = Math.min(v.s + v.speed * dt, this.track.length - 10); v.spin += -v.door * 5.5 * dt;
    const r = v.mesh.rotation, s = v.broke ? 1 : -1; r.y += v.spin * dt; r.z += (s * 0.85 - r.z) * ease(dt, 1.5); r.x += (0.3 - r.x) * ease(dt, 1.5); v.nacelles[v.broke].rotation.x += 2.2 * dt; v.flash.visible = false;
    const sm = this.track.interpAt(v.s), lat = v.lateral += (v.vLat += Math.sign(v.vLat) * 7 * dt) * dt; // it falls away from the road, not onto the pack
    if (v.worldY <= sm.y + 1.1) { v.worldY = sm.y + 1.1; v.falling = false; v.dead = true; v.mode = 'dead'; v.justCrashed = true; v.deadT = 22; v.burnT = 9; if (!v.gunnerFall && !v.gunnerOut) { v.gunnerOut = true; v.man.group.visible = false; } for (const e of v.mats) e.m.color.setHex(0x161616); }
    v.mesh.position.set(sm.x + sm.nx * lat, v.worldY, sm.z + sm.nz * lat); v.burnT = Math.max(v.burnT, 0.3);
  }

  // ---- sound: twin prop thump that follows the ship, and the launcher's fwip
  _sound(A) {
    if (!A.ready || !A.noiseBuf) return; const v = this.list[0], c = A.ctx;
    if (!this.voice) {
      const n = c.createBufferSource(); n.buffer = A.noiseBuf; n.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; const chop = c.createGain(); chop.gain.value = 0.5; const lfo = c.createOscillator(); lfo.type = 'sawtooth'; lfo.frequency.value = 17; const dep = c.createGain(); dep.gain.value = 0.5; lfo.connect(dep); dep.connect(chop.gain);
      const hum = c.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 51; const hg = c.createGain(); hg.gain.value = 0.16; const g = c.createGain(); g.gain.value = 0; const pan = A.makePanner(0, -999, 0); pan.refDistance = 12;
      n.connect(lp); hum.connect(hg); hg.connect(lp); lp.connect(chop); chop.connect(g); g.connect(pan); pan.connect(A.master); n.start(); lfo.start(); hum.start(); this.voice = { g, pan, lfo };
    }
    const on = v.mode !== 'wait' && !(v.dead && !v.falling) && !A.muted, p = v.mesh.position, t = c.currentTime;
    if (on) A.setPannerPos(this.voice.pan, p.x, p.y, p.z, !this.voice.on); this.voice.on = on; this.voice.g.gain.setTargetAtTime(on ? 0.75 : 0, t, 0.15); this.voice.lfo.frequency.setTargetAtTime(v.falling ? 9 : 17, t, 0.3);
  }
  _whoosh(A, at) {
    if (!A.ready || A.muted || !A.noiseBuf) return; const c = A.ctx, t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = A.makePanner(at.x, at.y, at.z);
    n.buffer = A.noiseBuf; n.playbackRate.value = 0.9 + Math.random() * 0.25; f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.05); f.frequency.exponentialRampToValueAtTime(600, t + 0.38); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75, t + 0.018); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    n.connect(f); f.connect(g); g.connect(p); p.connect(A.master); n.start(t, Math.random() * 0.5, 0.45); n.onended = () => p.disconnect();
  }
}
