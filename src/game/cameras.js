import * as THREE from 'three';
import { chest } from './aimshape.js';

// ---------------------------------------------------------------------------
// Ways of looking at the ride. C walks through them, from the furthest to the closest:
//   top     straight down. The road ahead always runs up the screen
//   high    from a roof behind you, looking down at the road ahead
//   far     the same as chase from further back
//   chase   low and close behind, the game as it always was
//   close   straight behind the rider, just high enough to see over the helmet
//   eyes    through the rider's own eyes, over the bars
//   steady  the same eyes, held still: no lean, no shake, no kick, the horizon stays level
//   road    just ahead of the front wheel, a hand above the ground
// chase, close, far and high hang on one spring behind the bike (Game.updateCamera);
// the others are set here. Falls, tumbles and bullet time have views of their
// own, which only `top` keeps out of.
// ---------------------------------------------------------------------------
const KEY = 'motomad-view';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();

// d, h: metres behind and above, at rest and what top speed adds; ahead, up: the
// point looked at; fov the same way; roll: how much of the lean the picture takes;
// side: metres to the right, so that the rider is not in front of what is ahead; carry: how firmly it is held at speed
export const VIEWS = [
  { id: 'top', name: 'TOP DOWN', fov: [50, 0] },
  { id: 'high', name: 'HIGH', d: [14, 5], h: [15, 5], ahead: 9, up: 0, fov: [48, 10], roll: 0.03 },
  { id: 'far', name: 'FAR', d: [8.2, 1.4], h: [3.1, 0.5], ahead: 11, up: 1, fov: [56, 22], roll: 0.09 },
  { id: 'chase', name: 'CHASE', d: [4.7, 0.5], h: [1.85, 0.2], ahead: 9, up: 1, fov: [60, 26], roll: 0.13 },
  { id: 'close', name: 'CLOSE', d: [3.2, 0.2], h: [1.92, 0], ahead: 9, up: 1.15, fov: [58, 20], roll: 0.2, carry: 0.97 },
  { id: 'eyes', name: 'RIDER', fov: [70, 18], roll: 0.42, inside: true },
  { id: 'steady', name: 'RIDER STEADY', fov: [78, 0], inside: true },
  { id: 'road', name: 'ROAD LEVEL', fov: [68, 26], roll: 0.46 },
];
const CHASE = VIEWS.find((v) => v.id === 'chase'); // the usual one, and what everything falls back to
// the one you ride with, from the settings page or from C: both keep it in the same place
export const loadView = () => { let id = null; try { id = localStorage.getItem(KEY); } catch { /* chase, then */ } return (VIEWS.find((v) => v.id === id) || CHASE).id; };
export const saveView = (id) => { try { localStorage.setItem(KEY, id); } catch { /* only for this ride */ } };
const NEAR = 0.1, ROOF = 4.9; // under a roof, everything higher than this over the road is cut away

export class Eye {
  constructor(game) {
    this.g = game; const id = loadView(); this.v = VIEWS.find((v) => v.id === id);
    this.hold = false; // somebody else is showing something (the entry of a boss): chase until they are done
    this.above = false; this.spot = { x: 0.5, y: 0.5 }; // seen from above: aim is taken on the ground, from where the rider is on the screen
    this.ear = new THREE.Vector3(); this.fwd = new THREE.Vector3(0, 0, 1); this.focus = new THREE.Vector3();
    this.seat = new THREE.Vector3(); this.low = 0; this.cut();
  }

  get now() { return this.hold ? CHASE : this.v; }
  show(on) { if (on !== this.hold) { this.hold = on; if (this.v !== CHASE) this.g.snapCamera(); } }

  // From above everybody is a few dots tall: a mark on the road says which are you,
  // and the wedge on it which way you point. Drawn over the dust, not lit by anything.
  mark(on) {
    if (!on) { if (this.pin) this.pin.visible = this.dots.visible = false; return; } const G = this.g, m = G.playerMesh;
    if (!this.pin) {
      const ring = new THREE.RingGeometry(1.75, 2.0, 40, 1, 0.55, Math.PI * 2 - 1.1).rotateZ(Math.PI / 2), tip = new THREE.Shape([[-0.62, 2.15], [0.62, 2.15], [0, 3.35]].map(([x, y]) => new THREE.Vector2(x, y))), mat = new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, fog: false, toneMapped: false });
      this.pin = new THREE.Group(); for (const q of [ring, new THREE.ShapeGeometry(tip)]) { q.rotateX(-Math.PI / 2); q.rotateY(Math.PI); const o = new THREE.Mesh(q, mat); o.renderOrder = 6; o.frustumCulled = false; this.pin.add(o); G.track.disposables?.push(q); } G.track.disposables?.push(mat); G.scene.add(this.pin);
      // the others: a small pointer in front of each, yours in green
      const w = new THREE.ShapeGeometry(new THREE.Shape([[-0.5, 1.7], [0.5, 1.7], [0, 2.7]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(-Math.PI / 2).rotateY(Math.PI), wm = mat.clone(); wm.color.set(0xffffff); wm.opacity = 0.7;
      this.dots = new THREE.InstancedMesh(w, wm, Math.max(1, G.ais.length)); this.dots.count = G.ais.length; this.dots.frustumCulled = false; this.dots.renderOrder = 6; G.ais.forEach((a, i) => this.dots.setColorAt(i, _c.set(a.friend ? 0x7fe08a : 0xf0e2c4))); G.track.disposables?.push(w, wm); G.scene.add(this.dots);
    }
    const p = G.ragdoll ? G.ragdoll.p.pelvis : m.position; this.pin.visible = true; this.pin.position.set(p.x, G.player.y + 0.06, p.z); this.pin.rotation.set(G.fight ? 0 : m.rotation.x, m.rotation.y, 0, 'YXZ');
    const k = clamp(G.camera.position.distanceTo(this.pin.position) / 46, 0.75, 1.5); this.pin.scale.setScalar(k); // the same size on the screen from any height
    this.dots.visible = this.now.id === 'top'; if (this.dots.visible) { G.ais.forEach((a, i) => { const g = G.aiMeshes[i].group; _s.setScalar(a.eliminated || !g.visible ? 0 : k); this.dots.setMatrixAt(i, _m.compose(_v.set(g.position.x, g.position.y + 0.06, g.position.z), _q.setFromEuler(_e.set(0, g.rotation.y, 0)), _s)); }); this.dots.instanceMatrix.needsUpdate = true; }
  }

  // With the roof off there is nothing beside a tunnel: the hill was only a skin.
  // Dark rock then, a good way under the road, so whatever is outside still shows.
  rock(k, x, y, z, n) {
    if (!this.bed) { if (k <= 0) return; const G = this.g, q = new THREE.PlaneGeometry(900, 900), m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }); m.color.copy(G.scene.fog.color).multiplyScalar(0.07); this.bed = new THREE.Mesh(q, m); this.bed.frustumCulled = false; this.bed.renderOrder = -1; G.track.disposables?.push(q, m); G.scene.add(this.bed); }
    this.bed.visible = k > 0.01; if (!this.bed.visible) return; this.bed.material.opacity = k * 0.96; this.bed.position.set(x, y, z).addScaledVector(n, -9); this.bed.quaternion.setFromUnitVectors(_v.set(0, 0, 1), n);
  }

  // the next frame starts from nothing: no gliding over from wherever it was
  cut() { this.fresh = true; }

  next(dir = 1) {
    this.v = VIEWS[(VIEWS.indexOf(this.v) + dir + VIEWS.length) % VIEWS.length]; saveView(this.v.id);
    this.g.snapCamera(); return this.v;
  }

  // chase, far, high: where the spring pulls to. There is no room for `high`
  // under a roof, so it comes down behind the bike until it is out again.
  rig(dt) {
    const v = this.now.d ? this.now : CHASE; if (v.id !== 'high') return v;
    const t = this.g.track, s = this.g.player.info.s; let roof = false; for (let d = -24; d <= 48 && !roof; d += 8) roof = t.tunnelAt(s + d) > 0.3;
    if (this.g.camera.aspect < 1 && !this.low && !roof) return { ...v, ahead: -1 }; // a phone held upright has its buttons down there
    this.low = this.fresh ? +roof : clamp(this.low + (roof ? dt : -dt) * 1.7, 0, 1); if (!this.low) return v;
    const f = VIEWS.find((q) => q.id === 'far'), k = this.low * this.low * (3 - 2 * this.low), m = (a, b) => a.map((x, i) => mix(x, b[i], k));
    return { ...v, d: m(v.d, f.d), h: m(v.h, f.h), ahead: mix(v.ahead, f.ahead, k), up: mix(v.up, f.up, k), fov: m(v.fov, f.fov) };
  }

  lens(fov, near = NEAR) {
    const c = this.g.camera; if (Math.abs(c.fov - fov) < 0.05 && Math.abs(c.near - near) < near * 0.004) return;
    c.fov = fov; c.near = near; c.updateProjectionMatrix();
  }

  // the views that are bolted to something. True when it has set the camera.
  frame(dt) {
    const P = this.g.player; this.frac = clamp(Math.abs(P.speed) / P.spec.topSpeed, 0, 1);
    const id = this.now.id; if (id === 'eyes') this.eyes(dt); else if (id === 'steady') this.steady(dt); else if (id === 'road') this.road(dt); else if (id === 'top') this.top(dt); else return false;
    this.fresh = false; return true;
  }

  // what every bolted view has: kick of a shot, blasts, the buzz of speed and dirt
  jolt(dt, k) {
    const G = this.g, P = G.player, c = G.camera, r = () => Math.random() - 0.5; G.camKick = (G.camKick || 0) * Math.exp(-dt * 11); G.shake = Math.max(0, G.shake - dt * 2.2);
    const buzz = (Math.max(0, this.frac - 0.68) * 0.9 + (!P.info.onRoad && Math.abs(P.speed) > 8 && !P.airborne ? 0.22 : 0)) * k;
    c.rotateX(G.camKick * k + r() * (G.shake * 0.05 * k + buzz * 0.01)); c.rotateZ(r() * (G.shake * 0.12 * k + buzz * 0.014)); c.position.y += r() * buzz * 0.03;
  }

  // look down the bike's own way, tipped with the road and rolled with the lean
  ride(dt, dip) {
    const G = this.g, P = G.player, v = this.v, c = G.camera, e = this.fresh ? 1 : 1 - Math.exp(-dt * 9);
    this.pitch = mix(this.fresh ? 0 : this.pitch, clamp(G.playerMesh.rotation.x, -0.5, 0.5), e); this.roll = mix(this.fresh ? 0 : this.roll, P.visLean, this.fresh ? 1 : 1 - Math.exp(-dt * 14));
    const yaw = P.heading - P.slip * 0.6 + (G.fight ? 0 : clamp(G.lookAhead(P.info.s, P.speed), -0.5, 0.5) * 0.22), y = Math.sin(this.pitch * 0.9 + dip), l = Math.sqrt(1 - y * y);
    c.lookAt(c.position.x + Math.sin(yaw) * l, c.position.y - y, c.position.z + Math.cos(yaw) * l); c.rotateZ(this.roll * v.roll);
    this.fov = mix(this.fresh ? v.fov[0] : this.fov, v.fov[0] + v.fov[1] * this.frac, this.fresh ? 1 : 1 - Math.exp(-dt * 4)); this.lens(this.fov, v.id === 'eyes' ? 0.37 : NEAR); this.jolt(dt, 0.7); // your own chest is closer than that, the bars are not
  }

  eyes(dt) {
    const G = this.g, m = G.playerMesh, h = G.playerRider.bones.head; // the head itself is out of the picture (Game.updateCamera)
    // hung over the handlebar and only drawn along by the head: sitting up at the lights or
    // folded behind the screen, the bars stay at the foot of the picture
    h.getWorldPosition(_v); m.worldToLocal(_v); const b = G.playerRider.seat.grip; _v.set(clamp(_v.x, -0.3, 0.3) * 0.7, clamp(_v.y + 0.2, b.y + 0.35, b.y + 0.41), clamp(_v.z - 0.17, b.z - 0.46, b.z - 0.41));
    if (this.fresh) this.seat.copy(_v); else this.seat.lerp(_v, 1 - Math.exp(-dt * 10)); // the neck takes the shaking out
    G.camera.position.copy(m.localToWorld(_v.copy(this.seat))); this.ride(dt, 0.17);
  }

  // over the bars, but upright while the bike leans under it. Only the way you ride and the slope of the road turn it
  steady(dt) {
    const G = this.g, P = G.player, m = G.playerMesh, c = G.camera, t = G.track, b = G.playerRider.seat.grip, s = P.info.s, x = Math.sin(P.heading), z = Math.cos(P.heading);
    const way = Math.cos(P.heading - t.interpAt(s).angle), H = (d) => t.heightAt(clamp(s + d, 0, t.length - 5)), slope = G.fight ? 0 : clamp((H(14) - H(-4)) / 18, -0.4, 0.4) * way; this.tilt = mix(this.fresh ? 0 : this.tilt, slope, this.fresh ? 1 : 1 - Math.exp(-dt * 4));
    m.localToWorld(_v.set(0, b.y, 0)).sub(m.position); const back = b.z - 0.43, side = _v.x * z - _v.z * x; // goes to the side with the bars, so that they stay in the picture, but not down with them
    c.position.set(m.position.x + x * back + z * side, m.position.y + b.y + 0.4 + this.tilt * back, m.position.z + z * back - x * side);
    c.lookAt(c.position.x + x, c.position.y + this.tilt - 0.17, c.position.z + z); this.lens(this.v.fov[0], 0.37); G.camKick = 0; G.shake = Math.max(0, G.shake - dt * 2.2);
  }

  road(dt) {
    const G = this.g, m = G.playerMesh, a = G.player.heading; G.camera.position.set(m.position.x + Math.sin(a) * 1.3, m.position.y + 0.72, m.position.z + Math.cos(a) * 1.3); this.ride(dt, 0.01);
  }

  top(dt) {
    const G = this.g, P = G.player, t = G.track, c = G.camera, rd = G.ragdoll, m = G.playerMesh, at = rd ? rd.p.pelvis : m.position, s = P.info.s, ease = (k) => (this.fresh ? 1 : 1 - Math.exp(-dt * k)), ring = !!G.fight;
    // the road ahead runs up the screen; in an arena, or riding back down the road, your own way does
    const way = P.heading - P.slip, sm = t.interpAt(Math.min(s + 12 + Math.abs(P.speed) * 0.6, t.length - 5)); let yaw = ring || Math.cos(way - sm.angle) < 0.1 ? way : sm.angle;
    if (this.fresh) this.yaw = yaw; else this.yaw += wrap(yaw - this.yaw) * ease(ring ? 1.8 : 2.6); yaw = this.yaw;
    const x = Math.sin(yaw), z = Math.cos(yaw), wide = clamp(1.5 / c.aspect, 1, 2.2); // held upright a phone sees little to the sides
    this.h = mix(this.fresh ? 0 : this.h, (ring ? 52 : 32 + 38 * this.frac) * wide, ease(1.4)); const half = this.h * Math.tan((this.v.fov[0] * Math.PI) / 360);
    this.off = mix(this.fresh ? 0 : this.off, G.btActive || rd ? 0 : half * (ring ? 0.12 : c.aspect < 1 ? 0.1 : 0.58), ease(G.btActive ? 6 : 2.5)); // bullet time shows who is behind
    // square to the road, not to the horizon: on a hill the roof has to come off along the slope
    const run = this.off + half, y0 = ring ? P.y : t.heightAt(s), H = (d) => t.heightAt(clamp(s + d, 0, t.length - 5)); this.slope = mix(this.fresh ? 0 : this.slope, ring ? 0 : clamp((H(run) - H(-12)) / (run + 12), -0.3, 0.3), ease(2)); this.y = mix(this.fresh ? 0 : this.y, y0, ease(9));
    _n.set(-this.slope * x, 1, -this.slope * z).normalize(); _p.set(at.x + x * this.off, this.y + this.slope * this.off, at.z + z * this.off);
    c.position.copy(_p).addScaledVector(_n, this.h); c.up.set(x, 0, z); c.lookAt(_p); c.up.set(0, 1, 0);
    let roof = false, bump = 0; if (!ring) for (let d = this.off - half; d <= run; d += 6) { if (t.tunnelAt(s + d) > 0.3) roof = true; bump = Math.max(bump, H(d) - y0 - this.slope * d); }
    this.open = this.fresh ? +roof : clamp((this.open || 0) + (roof ? dt : -dt) * 3.5, 0, 1); const e = this.open * this.open * (3 - 2 * this.open); this.lens(this.v.fov[0], mix(1, this.h - ROOF - bump, e)); this.rock(e, _p.x, _p.y, _p.z, _n);
    G.shake = Math.max(0, G.shake - dt * 2.2); const q = G.shake * 0.5; c.position.x += (Math.random() - 0.5) * q; c.position.z += (Math.random() - 0.5) * q; G.camKick = 0;
  }

  // Called when the camera is where it will be. Where the ears are, what the
  // plants are thinned out around, and whether we look down on the road.
  settle(own) {
    const G = this.g, P = G.player, c = G.camera, top = own && this.now.id === 'top'; this.above = own && !G.ragdoll && (top || (this.now.id === 'high' && this.low < 0.5));
    c.updateMatrixWorld(); c.getWorldDirection(this.fwd); this.ear.copy(c.position); this.focus.copy(c.position);
    if (top) { const x = Math.sin(this.yaw), z = Math.cos(this.yaw); this.ear.set(P.x - x * 5, P.y + 2.5, P.z - z * 5); this.fwd.set(x, 0, z); this.focus.set(P.x + x * this.off * 0.6, P.y + this.h * 0.4, P.z + z * this.off * 0.6); }
    if (!top && this.bed) this.bed.visible = false; if (G.air) G.air.wisps.visible = !top; // knee-high smoke is a row of cotton balls from up there
    this.mark(this.above || (top && !!G.ragdoll && !G.fall)); this.spot.x = this.spot.y = 0.5; if (this.above) { _v.set(P.x, P.y + 1, P.z).project(c); this.spot.x = _v.x / 2 + 0.5; this.spot.y = 0.5 - _v.y / 2; }
  }

  // From above the cursor is a place on the ground, not a direction. The shot goes
  // from the rider to whatever is under it, so every gun works as it does behind the bike.
  aim(origin, dir) {
    const G = this.g, P = G.player; if (dir.y > -0.06) return { origin, dir };
    G.fat = G.fight ? 1 : 1.7; const { best, bestT, bestZone } = G.pickTarget(origin, dir, 400); G.fat = 1; // small from up here
    const q = best && !G.fight && (best.pose ? best.pose() : best.headPos || best.mesh?.position || best.pos || best);
    if (bestZone === 'rider') chest(G.aiMeshes[G.ais.indexOf(best)], q, _p);
    else if (q && Number.isFinite(q.x)) _p.set(q.x, q.y + (best.pose ? 0.3 : bestZone === 'tanker' ? 1.6 : bestZone === 'barrel' ? 0.5 : 0), q.z);
    else if (best) _p.copy(origin).addScaledVector(dir, bestT);
    else { let y = P.y; for (let i = 0; i < 2; i++) { _p.copy(origin).addScaledVector(dir, (y + 0.1 - origin.y) / dir.y); if (!G.fight) y = G.track.heightAt(G.track.nearest(_p.x, _p.z, P.hintIdx).s); } }
    const from = new THREE.Vector3(P.x, P.y + 1.1, P.z), way = _p.clone().sub(from); if (way.lengthSq() < 0.5) way.set(Math.sin(P.heading), 0, Math.cos(P.heading)); way.normalize();
    return { origin: from.addScaledVector(way, -4), dir: way }; // nothing closer than 3 m is hit: start behind the rider, so somebody alongside is
  }
}
