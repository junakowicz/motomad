import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, rbox, place } from './mold.js';
import { F, mirror, ironMat } from './hardware.js';
import { maskMotion } from './materials.js';

// ---------------------------------------------------------------------------
// Hunter — an unmanned gun platform on four ducted fans. It flies backwards
// ahead of the pack, eye on the riders, and hops from side to side. Before it
// shoots it paints a mark with a red beam; the beam stops following, brightens,
// and a short burst comes down that very line. Leave the line, lose nothing.
//
// AirPatrol, below, decides which of the three aircraft comes next.
// ---------------------------------------------------------------------------
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (dt, k) => 1 - Math.exp(-dt * k);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const STAY = 15;             // s on station
const PAINT = 1.25, LOCK = 0.4; // s the beam follows, then holds still
const ROUNDS = 5, DAMAGE = 3, REACH = 0.8; // m either side of the line that gets hit
const DUCTS = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

function hunter() {
  const grp = new THREE.Group(); grp.rotation.order = 'YXZ';
  const m = ironMat(0.5), K = new Mold(), plate = fin(0x5d5a4c, 0.55, 0.3, 0.42), dark = fin(0x24272a, 0.6, 0.4, 0.38);
  const skin = { ...plate, c: (x, y, z) => (z < -0.5 && z > -0.68 ? 0xb8861a : y < -0.06 ? 0x35362f : 0x6c6856) };
  // body: a flat armoured beetle, battery hump, sensor brow
  K.add(loft([[1.12, 0, -0.02, 0.1, 0.07, 0.8], [0.98, 0, 0, 0.28, 0.17, 0.7], [0.55, 0, 0.03, 0.42, 0.25, 0.62], [-0.55, 0, 0.04, 0.42, 0.25, 0.62], [-0.98, 0, 0.05, 0.26, 0.16, 0.7], [-1.1, 0, 0.05, 0.12, 0.08, 0.8]], { seg: 32, sub: 5 }), skin);
  K.add(rbox(0.5, 0.16, 0.85, 0.05, 0, 0.32, -0.2), dark); for (let i = 0; i < 6; i++) K.add(rbox(0.44, 0.03, 0.05, 0.008, 0, 0.41, -0.52 + i * 0.13), F.bare);
  K.add(rbox(0.62, 0.05, 0.3, 0.02, 0, 0.19, 0.88, 0.3), F.rust); K.add(tube([[0.12, 0.38, -0.55], [0.14, 0.75, -0.72]], 0.01, 4, 5), F.steel); K.add(tube([[-0.12, 0.38, -0.55], [-0.13, 0.62, -0.68]], 0.01, 4, 5), F.steel);
  K.add(turn([[0.17, -0.06], [0.2, 0], [0.18, 0.1], [0.14, 0.11], [0.13, 0.02]], 22, 'z').translate(0, 0, 1.0), F.steel);
  K.add(turn([[0.001, 0.07], [0.08, 0.055], [0.125, 0]], 20, 'z').translate(0, 0, 1.03), fin(0xff1808, 0.25, 0, 0, 6)); // the eye
  mirror((s) => { K.add(turn([[0.001, 0.04], [0.045, 0.03], [0.05, 0]], 12, 'z').translate(s * 0.26, 0.05, 0.93), F.glass); K.add(rod([s * 0.3, -0.18, 0.5], [s * 0.42, -0.62, 0.62], 0.02, 6), F.steel); K.add(rod([s * 0.3, -0.18, -0.5], [s * 0.42, -0.62, -0.62], 0.02, 6), F.steel); K.add(rod([s * 0.42, -0.62, 0.85], [s * 0.42, -0.62, -0.85], 0.024, 6), F.steel); });
  // four shrouds: rolled lip, flared skirt, stator vanes and a wire guard
  const rotors = [], disc = new THREE.MeshBasicMaterial({ color: 0x101214, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  DUCTS.forEach(([a, b], n) => {
    const x = a * 1.12, z = b * 0.98, y = 0.08;
    K.add(turn([[0.7, 0.17], [0.75, 0.21], [0.81, 0.17], [0.825, 0.05], [0.79, -0.16], [0.75, -0.18], [0.71, -0.14], [0.7, 0.17]], 40, 'y').translate(x, y, z), { ...plate, c: (px, py, pz) => { const t = Math.atan2(pz - z, px - x); return py < y - 0.04 ? 0x3b3c36 : Math.sin(t * 9 + n) > 0.72 ? 0xb8861a : 0x716c5a; } });
    for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2 + 0.4; K.add(rod([x + Math.cos(t) * 0.08, y - 0.1, z + Math.sin(t) * 0.08], [x + Math.cos(t) * 0.73, y - 0.1, z + Math.sin(t) * 0.73], 0.018, 6), F.steel); }
    for (const r of [0.28, 0.5]) K.add(tube(Array.from({ length: 25 }, (_, i) => [x + Math.cos(i / 12 * Math.PI) * r, y + 0.19, z + Math.sin(i / 12 * Math.PI) * r]), 0.009, 36, 5), F.bare);
    for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3; K.add(rod([x + Math.cos(t) * 0.08, y + 0.19, z + Math.sin(t) * 0.08], [x + Math.cos(t) * 0.74, y + 0.19, z + Math.sin(t) * 0.74], 0.008, 5), F.bare); }
    K.add(turn([[0.001, 0.16], [0.07, 0.14], [0.1, 0.02], [0.09, -0.14], [0.001, -0.2]], 16, 'y').translate(x, y, z), dark);
    K.add(loft([[0, 0, 0, 0.17, 0.08, 0.8], [0.52, 0, 0, 0.11, 0.055, 0.8]], { seg: 14, sub: 1 }).rotateY(Math.atan2(a * 0.78, b * 0.62)).translate(a * 0.24, 0.04, b * 0.5), dark);
    K.add(rbox(0.07, 0.05, 0.07, 0.015, x + a * 0.6, y + 0.02, z + b * 0.58), b > 0 ? F.beacon : F.lamp);
    const R = new THREE.Group(); R.position.set(x, y + 0.05, z); const Q = new Mold();
    for (let k = 0; k < 5; k++) Q.add(place(loft([[0.08, 0, 0, 0.05, 0.02, 0.9], [0.67, 0, 0, 0.085, 0.008, 0.9]], { seg: 8, sub: 1 }).rotateZ(0.42), 0, 0, 0, 0, (k / 5) * Math.PI * 2, 0), F.dark);
    R.add(Q.mesh(m)); const D = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.69, 32), disc); D.rotation.x = -Math.PI / 2; R.add(D); grp.add(R); rotors.push(R);
  });
  grp.add(K.mesh(m));
  // belly gun: ball mount, two barrels, drum
  const gun = new THREE.Group(); gun.position.set(0, -0.3, 0.42); const G = new Mold();
  G.add(turn([[0.001, 0.16], [0.13, 0.12], [0.17, 0], [0.13, -0.12], [0.001, -0.16]], 18, 'y'), F.steel); G.add(rbox(0.24, 0.17, 0.44, 0.03, 0, -0.06, 0.1), dark); G.add(turn([[0.001, 0.1], [0.13, 0.09], [0.14, 0], [0.13, -0.09], [0.001, -0.1]], 18, 'x').translate(0.2, -0.08, 0), F.oliveD);
  mirror((s) => { G.add(turn([[0.02, 0.3], [0.036, 0.3], [0.036, 0.62], [0.024, 0.64], [0.024, 0.95], [0.04, 0.95], [0.04, 1.06], [0.02, 1.06]], 12, 'z').translate(s * 0.065, -0.05, 0), F.steel); });
  gun.add(G.mesh(m)); const muzzle = new THREE.Object3D(); muzzle.position.set(0, -0.05, 1.08); gun.add(muzzle);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5, 1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); flash.position.copy(muzzle.position); flash.visible = false; gun.add(flash);
  grp.add(gun); maskMotion(grp);
  return { mesh: grp, mats: [{ m, hex: 0xffffff }], rotors, gun, muzzle, flash };
}

const glow = (r, g, b, o) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
const stretch = (mesh, a, b, w) => { // a unit cylinder laid from a to b
  const d = V().subVectors(b, a), l = d.length(); mesh.position.copy(a).addScaledVector(d, 0.5); mesh.scale.set(w, l, w); mesh.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(l || 1));
};

export class HunterSquad {
  constructor(scene, track) {
    this.scene = scene; this.track = track; this.list = [];
    const v = hunter(); Object.assign(v, { hunter: true, name: 'HUNTER DRONE', maxHp: 6, flying: true }); this.list.push(v); scene.add(v.mesh);
    const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    this.beam = new THREE.Mesh(rodGeo, glow(5, 0.25, 0.12, 0.5)); this.dot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), glow(8, 0.5, 0.2, 0.9));
    this.tracers = Array.from({ length: 3 }, () => { const t = new THREE.Mesh(rodGeo, glow(9, 5.5, 2, 0.9)); t.life = 0; return t; });
    for (const o of [this.beam, this.dot, ...this.tracers]) { o.visible = false; o.frustumCulled = false; scene.add(o); }
    this.resetAll();
  }

  resetAll() { for (const v of this.list) { v.hp = v.maxHp; this._park(v); } for (const t of this.tracers) { t.life = 0; t.visible = false; } }
  _park(v) {
    if (v.dead) v.hp = v.maxHp;
    Object.assign(v, { mode: 'wait', wait: Infinity, dead: false, falling: false, burnT: 0, deadT: 0, justCrashed: false, s: 0, lateral: 0, worldY: 0, speed: 0, vLat: 0, vy: 0, t: 0, yaw: 0, pitch: 0, roll: 0, phase: Math.random() * 9, hop: 0, hopT: 0, act: 'idle', cd: 1.4, foe: null, kick: 0 });
    v.mesh.visible = false; this._dark(v); for (const e of v.mats) e.m.color.setHex(e.hex);
  }
  _dark(v) { this.beam.visible = this.dot.visible = false; v.flash.visible = false; }
  _roof(a, b) { for (let s = a; s <= b; s += 20) if (this.track.isInTunnel(s)) return true; return false; }

  update(dt, g, racing) {
    if (dt <= 0) return;
    const P = g.guide(this.list[0]), L = this.track.length, pv = P.crashed ? 0 : P.speed, ps = P.info.s; // whoever it has come for
    for (const t of this.tracers) if (t.visible && (t.life -= dt) <= 0) t.visible = false;
    for (const v of this.list) {
      if (this.follow && !v.dead && !v.falling && !this.follow(v, dt)) { this._dark(v); continue; }
      if (v.mode === 'wait') {
        if (!racing || (v.wait -= dt) > 0 || ps > L - 500 || this._roof(ps, ps + 220)) continue;
        // rises into view far up the road and lets the pack come to it
        v.mode = 'on'; v.t = 0; v.s = Math.min(ps + 130, L - 60); v.speed = pv * 0.6; v.lateral = 0; v.worldY = this.track.interpAt(v.s).y + 22; v.mesh.visible = true; v.cd = 1.4;
      }
      v.rotors.forEach((r, i) => { r.rotation.y += (v.dead && !v.falling ? 0 : v.falling && i === v.broke ? 6 : 52) * (i === 0 || i === 3 ? 1 : -1) * dt; });
      if (v.falling) { this._fall(v, dt); continue; }
      if (v.dead) { if ((v.deadT -= dt) <= 0) this._park(v); continue; }
      v.t += dt; v.phase += dt; if (this.follow) { this._shoot(v, dt, g, true); continue; }
      if (v.mode === 'on' && (v.t > STAY && v.act === 'idle' || g.hud.finished || ps > L - 260 || this._roof(v.s - 15, v.s + Math.max(70, v.speed * 2)))) { v.mode = 'out'; v.t = 0; v.act = 'idle'; this._dark(v); }
      if (v.mode === 'out' && v.t > 4) { this._park(v); continue; } // keeps its damage

      // station: nose to the pack, hopping between lanes; dead still while it aims
      const hw = this.track.halfWidth, out = v.mode === 'out', busy = v.act !== 'idle';
      const wantS = Math.min(ps + 21 + Math.sin(v.phase * 0.7) * 3, L - 60), wantV = out ? pv + 20 + v.t * 14 : clamp(pv + (wantS - v.s) * 1.1, 0, 105);
      const dv = clamp((wantV - v.speed) * 3.2, -34, 34); v.speed += dv * dt; v.s = clamp(v.s + v.speed * dt, 0, L - 12);
      if (!busy && (v.hopT -= dt) <= 0) { v.hopT = 0.9 + Math.random() * 1.3; v.hop = (Math.random() * 2 - 1) * (hw * 0.75); }
      const aLat = clamp((v.hop - v.lateral) * 13 - v.vLat * 5.6, -24, 24); v.vLat += aLat * dt; v.lateral += v.vLat * dt;
      const sm = this.track.interpAt(v.s), alt = out ? 5 + v.t * 16 : 4.3 + Math.sin(v.phase * 1.9) * 0.3;
      v.worldY += (Math.max(sm.y, out ? -1e9 : P.y - 1) + alt - v.worldY) * ease(dt, 2.6);
      const p = v.mesh.position; p.set(sm.x + sm.nx * v.lateral, v.worldY, sm.z + sm.nz * v.lateral);
      const foe = v.foe && v.foe !== 'player' ? v.foe.pose() : g.player, want = out ? 0 : wrap(Math.atan2(foe.x - p.x, foe.z - p.z) - sm.angle);
      v.yaw = wrap(v.yaw + clamp(wrap(want - v.yaw) * 5, -4, 4) * dt);
      // fans only push along their own axis: the whole frame tips where it wants to go
      const aS = dv + v.speed * 0.09, c = Math.cos(v.yaw), n = Math.sin(v.yaw), lx = aLat * c - aS * n, lz = aLat * n + aS * c;
      v.pitch += (clamp(lz * 0.03, -0.5, 0.5) - v.pitch) * ease(dt, 9); v.roll += (clamp(-lx * 0.03, -0.6, 0.6) - v.roll) * ease(dt, 9);
      v.mesh.rotation.set(v.pitch, sm.angle + v.yaw, v.roll);
      this._shoot(v, dt, g, racing && !out && g.raceT > 2 && !g.hud.finished);
    }
    this._sound(g.audio);
  }

  // where a rider is in road terms
  _where(foe, g) { const P = g.player; return foe === 'player' ? { s: P.info.s, lat: P.info.lateral, y: P.y } : { s: foe.s, lat: foe.lateral, y: foe.pose().y }; }
  _fair(foe, v, g) {
    if (foe === 'player') { if (g.player.crashed || g.playerImmunT > 0) return false; } else if (foe.eliminated || foe.human && (foe.down || foe.immune || foe.finishTime !== null) || foe.armor < 1 && foe.hp <= 8) return false; // the kill is left to the riders
    const d = v.s - this._where(foe, g).s; return d > 7 && d < 48;
  }

  _shoot(v, dt, g, live) {
    v.kick *= Math.exp(-dt * 16); v.flash.visible = v.kick > 0.5; v.gun.position.z = 0.42 - v.kick * 0.08;
    if (this.follow) { if (v.act === 'idle' || !v.foe) { this._dark(v); return; } } else if (v.act === 'idle') {
      v.gun.rotation.x += (0.15 - v.gun.rotation.x) * ease(dt, 4); v.cd -= dt * g.missileMul;
      if (!live || v.cd > 0 || g.missileMul <= 0) return;
      const R = ['player', ...g.ais].filter((f) => this._fair(f, v, g)); if (!R.length) return; // everyone in reach is equally fair game
      v.foe = R[Math.random() * R.length | 0]; v.act = 'paint'; v.actT = 0; v.aim = v.lateral; v.hop = v.lateral * 0.7;
      if (v.foe === 'player') g.audio.beep(620, 0.06);
    }
    if (!this.follow && (!live || !this._fair(v.foe, v, g))) { v.act = 'idle'; v.foe = null; v.cd = 1.5; this._dark(v); return; }
    v.actT += dt;
    const w = this._where(v.foe, g), mine = v.foe === 'player';
    if (this.follow) { if (v.act !== v.act0) { v.actT = 0; if (v.act === 'fire') v.left = ROUNDS; else if (mine) g.audio.beep(v.act === 'lock' ? 1180 : 620, 0.1); v.act0 = v.act; } } else if (v.act === 'paint') {
      v.aim += (w.lat - v.aim) * ease(dt, 6);
      if (v.actT > PAINT) { v.act = 'lock'; v.actT = 0; if (mine) g.audio.beep(1180, 0.16); }
    } else if (v.act === 'lock' && v.actT > LOCK) { v.act = 'fire'; v.actT = 0; v.left = ROUNDS; }
    // the line runs to the rider's place on the road, at the height of the tank
    const sm = this.track.interpAt(w.s + 0.4), end = V(sm.x + sm.nx * v.aim, w.y + 0.75, sm.z + sm.nz * v.aim);
    v.mesh.updateMatrixWorld(true); const l = v.mesh.worldToLocal(end.clone()).sub(v.gun.position);
    v.gun.rotation.order = 'YXZ'; v.gun.rotation.y = clamp(Math.atan2(l.x, l.z), -0.9, 0.9); v.gun.rotation.x = clamp(Math.atan2(-l.y, Math.hypot(l.x, l.z)), -0.5, 1);
    v.gun.updateMatrixWorld(true); const from = v.muzzle.getWorldPosition(V());
    const lock = v.act !== 'paint', on = lock || Math.sin(v.actT * 38) > -0.5;
    this.beam.visible = this.dot.visible = on; stretch(this.beam, from, end, lock ? 0.02 : 0.012); this.beam.material.opacity = (lock ? 0.95 : 0.5) * (mine ? 1 : 0.55); this.dot.position.copy(end); this.dot.scale.setScalar(lock ? 1.2 : 0.8);
    if (v.act !== 'fire' || v.actT < 0.085) return;
    v.actT = 0; v.kick = 1; v.flash.scale.setScalar(0.7 + Math.random() * 0.7); const hit = Math.abs(w.lat - v.aim) < REACH;
    const to = hit ? end : end.clone().add(V().subVectors(end, from).normalize().multiplyScalar(6)); if (!hit) to.y = sm.y + 0.05;
    const tr = this.tracers[Math.abs(v.left) % 3]; tr.visible = true; tr.life = 0.05; stretch(tr, from, to, 0.028); g.audio.gunshot(0.45, from, 'hunter');
    g.sparks.burst({ x: to.x, y: to.y, z: to.z }, hit ? 9 : 5, 6); if (!hit) g.dust.burst({ x: to.x, y: to.y, z: to.z }, 2, 2);
    if (hit) { g.harm.mark(from); if (mine) { g.damagePlayer(DAMAGE, 0); g.shake = Math.max(g.shake, 0.22); } else if (!this.follow) g.aiHit(v.foe, DAMAGE, 0, 'kinetic', false); }
    if (--v.left <= 0 && !this.follow) { v.act = 'idle'; v.foe = null; v.cd = 3.2 + Math.random() * 1.2; v.hopT = 0; this._dark(v); }
  }

  jolt(v) { v.vLat += (Math.random() < 0.5 ? -1 : 1) * 4; if (v.act === 'idle') v.hopT = 0; }

  startFalling(v) { if (v.dead || v.falling) return; v.falling = true; v.act = 'idle'; v.foe = null; this._dark(v); v.vy = 2.5; v.broke = Math.random() * 4 | 0; v.spin = 3; v.vLat = (Math.sign(v.lateral) || 1) * 5; }
  // one fan dead: the other three whirl it round and off the road
  _fall(v, dt) {
    v.vy -= 13 * dt; v.worldY += v.vy * dt; v.speed *= Math.exp(-dt * 0.35); v.s = Math.min(v.s + v.speed * dt, this.track.length - 10); v.vLat += Math.sign(v.vLat) * 9 * dt; v.lateral += v.vLat * dt;
    v.spin += 16 * dt; const r = v.mesh.rotation, [a, b] = DUCTS[v.broke]; r.y += v.spin * dt; r.x += (b * 0.7 - r.x) * ease(dt, 2.5); r.z += (-a * 0.7 - r.z) * ease(dt, 2.5);
    const sm = this.track.interpAt(v.s); v.burnT = Math.max(v.burnT, 0.3);
    if (v.worldY <= sm.y + 0.45) { v.worldY = sm.y + 0.45; v.falling = false; v.dead = true; v.mode = 'dead'; v.justCrashed = true; v.deadT = 18; v.burnT = 7; r.x *= 0.35; r.z *= 0.35; for (const e of v.mats) e.m.color.setHex(0x161616); }
    v.mesh.position.set(sm.x + sm.nx * v.lateral, v.worldY, sm.z + sm.nz * v.lateral);
  }

  // four small fans: an angry whine that rises when it works
  _sound(A) {
    if (!A.ready || !A.noiseBuf) return; const v = this.list[0], c = A.ctx, t = c.currentTime;
    if (!this.voice) {
      const g = c.createGain(), pan = A.makePanner(0, -999, 0), bp = c.createBiquadFilter(), mix = c.createGain(), n = c.createBufferSource(), ng = c.createGain(); g.gain.value = 0; pan.refDistance = 9; bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.7; mix.gain.value = 0.16; ng.gain.value = 0.35;
      const osc = [232, 239, 465].map((f) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(mix); o.start(); return { o, f }; });
      n.buffer = A.noiseBuf; n.loop = true; n.connect(ng); ng.connect(bp); mix.connect(bp); bp.connect(g); g.connect(pan); pan.connect(A.master); n.start(); this.voice = { g, pan, osc };
    }
    const on = v.mode !== 'wait' && !(v.dead && !v.falling) && !A.muted, p = v.mesh.position, k = v.falling ? 0.7 : 1 + (Math.abs(v.pitch) + Math.abs(v.roll)) * 0.35;
    if (on) A.setPannerPos(this.voice.pan, p.x, p.y, p.z, !this.voice.on); this.voice.on = on; this.voice.g.gain.setTargetAtTime(on ? 0.6 : 0, t, 0.12); for (const { o, f } of this.voice.osc) o.frequency.setTargetAtTime(f * k, t, 0.08);
  }
}

// Every race rolls its own sky: how many aircraft come, when, and which. Often
// it is a single one, now and then a busy day. Never the same one twice
// running, nor the one that opened the race before.
const VISITS = [0.4, 0.33, 0.19, 0.08]; // chance of 1, 2, 3, 4 in a race
const between = (a, b) => a + Math.random() * (b - a);
const roll = () => { let r = Math.random(), n = 1; for (const p of VISITS) { if ((r -= p) < 0) return n; n++; } return 1; };
let opener = null; // index of the squad that came first last time
export class AirPatrol {
  constructor(squads, calm = false) { this.squads = squads; this.calm = calm; this.resetAll(); } // calm: a quiet road, nobody comes unasked
  // want: { squad, done() }, a contract on one of them: that one comes early, and keeps coming
  wanted() { return this.want && !this.want.done() ? this.want.squad : null; }
  resetAll() {
    this.left = (this.calm ? 0 : roll()) - (this.want ? 1 : 0); // a contract brings its own, on top of at most the rest
    // a lone visitor may show up almost anywhere on the road, company starts sooner
    this.t = this.want ? 8 : this.left === 1 ? between(12, 70) : between(10, 35);
    this.last = null; this.due = null; this.first = true; for (const q of this.squads) q.resetAll();
  }
  update(dt, racing) {
    if (!racing) return;
    if (this.due) { if (this.due.mode === 'wait') return; this.due = null; this.t = this.wanted() ? 6 : between(18, 50); } // held up by a tunnel: the clock waits too
    if ((this.t -= dt) > 0) return;
    const w = this.wanted(); if (w) { if (w.list[0].mode === 'wait') this._send(w); return; }
    if (this.left <= 0) return;
    const free = this.squads.filter((q, i) => q.list[0].mode === 'wait' && q !== this.last && !(this.first && i === opener));
    if (!free.length) return; // still in the air or burning
    if (this.first) opener = this.squads.indexOf(this._send(free[Math.random() * free.length | 0])); else this._send(free[Math.random() * free.length | 0]);
    this.first = false; this.left--;
  }
  _send(q) { this.last = q; this.due = q.list[0]; this.due.wait = 0; this.due.esc = undefined; return q; }
}
