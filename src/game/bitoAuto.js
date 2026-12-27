import * as THREE from 'three';
import { Mold, fin } from './mold.js';
import { ARM, JAR, cell, things } from './bitoHeads.js';
import { blob } from './bitoGuns.js';
import { buildBikeGun } from './bikeGuns.js';

// ---------------------------------------------------------------------------
// What the three bike guns of the last clinic do. AutoGun chooses, aims and
// charges as for the others; here is what happens after that:
//   spare   an arm that picks something up and throws it. It also catches
//   cells   four of them jump over, take the plates off and carry them home
//   cold    a sneeze, and everybody close to whoever caught it
// `quiet` tells AutoGun that nothing glows at the muzzle: these are machines.
// Everything runs on race time and is made once, so nothing is allocated while
// they work. A crew bike has the same thing in a world of its own (crewRide.js).
// ---------------------------------------------------------------------------
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (u) => u * u * (3 - 2 * u), rnd = (a) => (Math.random() - 0.5) * 2 * a, TAU = 6.2832, SPARE = 7;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3(), _q = new THREE.Vector3(), _M = new THREE.Matrix4(), _N = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _S = new THREE.Vector3(), _E = new THREE.Euler(0, 0, 0, 'YXZ'), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), FWD = new THREE.Vector3(0, 0, 1);
const foe = (a) => !a.side || a.side === 'foe', out = (a) => a.eliminated || a.finishTime != null || a.fall;
const near = (A, p) => clamp(1.12 - p.distanceTo(A.G.eye?.ear || A.G.camera.position) / 85, 0.18, 1);

// something on its way from the bike to somebody: the start rides along, the end is wherever they are by then
class Flight {
  constructor() { this.a = new THREE.Vector3(); this.v = new THREE.Vector3(); this.b = new THREE.Vector3(); this.p = new THREE.Vector3(); this.was = new THREE.Vector3(); this.on = false; this.t = 0; this.T = 1; }
  go(from, to, G, speed, lo, hi, high = 0, wide = 0) { const P = G.player, h = P.heading; this.a.copy(from); this.b.copy(to); this.v.set(Math.sin(h) * P.speed, 0, Math.cos(h) * P.speed); this.t = 0; this.T = clamp(from.distanceTo(to) / speed, lo, hi); this.high = high; this.wide = wide; this.p.copy(from); this.was.copy(from); this.on = true; }
  // to: where the end is now. 0..1
  step(dt, to) { this.t += dt; this.a.addScaledVector(this.v, dt); if (to) this.b.copy(to); else this.b.addScaledVector(this.v, dt); const u = Math.min(1, this.t / this.T); this.was.copy(this.p); this.point(u, this.p); return u; }
  point(u, v) { const w = Math.sin(u * Math.PI), h = Math.atan2(this.b.x - this.a.x, this.b.z - this.a.z); v.lerpVectors(this.a, this.b, u); v.y += w * this.high; v.x += Math.cos(h) * w * this.wide; v.z -= Math.sin(h) * w * this.wide; return v; }
}

// ---- SPARE ARM -------------------------------------------------------------------
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]); // an angle here goes from straight up towards straight ahead
const L1 = len(ARM.S, ARM.E), L2 = len(ARM.E, ARM.W), U0 = ang(ARM.S, ARM.E), F0 = ang(ARM.E, ARM.W), H0 = ang(ARM.W, ARM.N);
// where the wrist is [y, z], which way the hand points, how far the two pairs of fingers are closed, a turn of the shoulder, a roll of the hand
const POSE = { rest: [0.214, 0.176, H0, 0, 0, 0, 0], over: [0.15, 0.13, 2.7, -0.25, -0.25, 0, 0], down: [0.112, 0.146, 2.95, 0.55, 0.55, 0, 0], hold: [0.17, 0.2, 1.35, 0.55, 0.55, 0, 0], back: [0.3, -0.13, -0.75, 0.6, 0.6, -0.55, 0], whip: [0.33, 0.235, 1.15, 0.35, 0.35, 0.18, 0], through: [0.085, 0.31, 2.35, 0.1, 0.1, 0.3, 0], wave: [0.31, 0.1, 0.1, -0.2, 1.25, 0, 0], waveHold: [0.3, 0.1, 0.35, -0.3, 0.75, 0, 0], give: [0.25, -0.11, -0.35, 0.8, 0.8, -0.4, 0] };
const RELEASE = 0.28, STONE = 0, ROCKET = 3; // the sound of the throw lets go at the same moment
// Your own is made finely for the garage and for a camera at your elbow. From the saddle
// the plain build does; both hang on the bike, one of them out of sight, and change places
const pair = (A) => { const R = A.rig; if (R.plain || R.far) return; const P = buildBikeGun(R.id, R.lvl, R.head.children[0].material, null, true); P.root.children[0].geometry.dispose(); R.far = [[R.head, P.head], ...Object.keys(R.parts).map((n) => [R.parts[n], P.parts[n]])].map(([a, b]) => { const m = a.children[0], o = b.children[0]; o.visible = false; o.userData.double = true; /* the far version of the whole bike has no use for it */ m.add(o); return [m, o]; }); R.off = false; };
const weigh = (A) => { const R = A.rig; if (!R.far) return; const e = R.head.matrixWorld.elements, c = A.G.camera.position, d = Math.hypot(e[12] - c.x, e[13] - c.y, e[14] - c.z), off = d > (R.off ? 3.4 : 4); if (off === R.off) return; R.off = off; for (const [m, o] of R.far) { const g = m.geometry; m.geometry = o.geometry; o.geometry = g; } };
class Arm {
  static ribbons = 0;
  constructor(A) {
    this.A = A; pair(A); const G = A.G, R = A.rig, { upper, fore, hand, two, rest } = R.parts, mat = upper.children[0].material;
    if (fore.parent !== upper) { const hang = (o, p, a, b) => { p.add(o); o.position.set(0, a[0] - b[0], a[1] - b[1]); }; hang(fore, upper, ARM.E, ARM.S); hang(hand, fore, ARM.W, ARM.E); hang(two, hand, ARM.N, ARM.W); hang(rest, hand, ARM.N, ARM.W); } // on the shelf the parts lie side by side, on the road they hang on each other
    this.geo = things.map((f) => { const K = new Mold(); f(K); return K.mesh(mat).geometry; }); const one = () => { const m = new THREE.Mesh(this.geo[0], mat); m.visible = false; m.castShadow = true; return m; };
    this.held = R.held ||= one(); this.held.geometry = this.geo[0]; hand.add(this.held); this.grip = new THREE.Vector3(0, -0.043, 0.068);
    this.air = Array.from({ length: 3 }, () => { const mesh = one(); G.scene.add(mesh); return { mesh, f: new Flight(), v: new THREE.Vector3(), on: false, spin: 0, what: 0, target: null, loose: false }; });
    this.pose = [...POSE.rest]; this.from = [...POSE.rest]; this.come = new THREE.Vector3(); this.fly = { tc: 0, miss: 0 }; this.grit = new Breath(A, 110, GRIT); this.reset();
  }
  reset() { this.state = 'rest'; this.t = 0; this.has = false; this.what = 0; this.target = null; this.live = false; this.greet = 6 + Math.random() * 8; this.grab = 0; this.held.visible = false; for (const o of this.air) { o.on = false; o.mesh.visible = false; } this.grit?.clear(); for (let i = 0; i < 7; i++) this.pose[i] = POSE.rest[i]; this.bend(); }
  get quiet() { return true; }
  get wide() { return true; }
  skip(a) { return !foe(a); }
  get busy() { return this.state === 'throw' || this.state === 'caught'; }
  ready(t) { return !t.fly && this.A.charge >= 1 && !this.busy; }

  // how soon and how close something in the air passes the rider
  closing(o) { const P = this.A.G.player, h = P.heading, x = o.pos.x - P.x, y = o.pos.y - P.y - 0.9, z = o.pos.z - P.z, vx = o.vel.x - Math.sin(h) * P.speed, vy = o.vel.y, vz = o.vel.z - Math.cos(h) * P.speed, w = vx * vx + vy * vy + vz * vz, t = -(x * vx + y * vy + z * vz) / Math.max(1, w); this.fly.tc = t; this.fly.miss = Math.hypot(x + vx * t, y + vy * t, z + vz * t); return t > 0 && t < 1.3 && this.fly.miss < 6.5; } // it still bends its way: the hand stays up until it is sure
  find() { // it would rather catch than throw
    const A = this.A, G = A.G; if (A.charge < 0.55 || this.busy) return null; let best = null, kind = '', k = 9; for (const o of G.launchers.rockets) if (this.closing(o) && this.fly.tc < k) { k = this.fly.tc; best = o; kind = 'rocket'; } for (const o of G.drones.nades) if (this.closing(o) && this.fly.tc < k) { k = this.fly.tc; best = o; kind = 'nade'; } for (const o of G.birds.shots) if (this.closing(o) && this.fly.tc < k) { k = this.fly.tc; best = o; kind = 'mini'; }
    return best ? (A.lock?.o === best ? A.lock : { kind, o: best, fly: true }) : null;
  }
  fire(t) { if (!this.has) this.take(this.what); this.target = t; this.go('throw'); }
  go(s) { this.state = s; this.t = 0; for (let i = 0; i < 7; i++) this.from[i] = this.pose[i]; }
  take(what) { this.has = true; this.what = what; this.held.geometry = this.geo[what]; this.held.visible = true; this.held.position.copy(this.grip); this.held.rotation.set(what === 0 ? 0.5 : 0, what === 0 ? 0.7 : 1.5708, 0); }
  // out of the air and into the hand: it stops being a rocket the moment the fingers close
  catch(k) {
    const A = this.A, G = A.G, { kind, o } = k; _q.copy(o.pos); if (kind === 'rocket') { const i = G.launchers.rockets.indexOf(o); if (i < 0) return; G.launchers.rockets.splice(i, 1); G.launchers.scene.remove(o.mesh); } else if (kind === 'nade') { const i = G.drones.nades.indexOf(o); if (i < 0) return; G.drones.nades.splice(i, 1); G.scene.remove(o.mesh); } else G.birds.kill(o);
    this.take(kind === 'nade' ? 2 : ROCKET); this.hot = kind; this.held.parent.updateWorldMatrix(true, false); this.come.copy(_q); this.held.parent.worldToLocal(this.come); this.grab = 1; A.charge = 0; A.lock = null; G.statIntercepts++; G.flash('CAUGHT!'); G.audio.bikeGun('spare', '~'); G.sparks.burst(_q, 8, 5); this.go('caught');
  }
  // whoever sent it, or whoever is ahead
  sender() {
    const A = this.A, G = A.G, P = G.player, h = P.heading; let best = null, k = 1e9; const see = (kind, o, p, far, cost) => { const x = p.x - P.x, z = p.z - P.z, d = Math.hypot(x, z); if (d < far && (x * Math.sin(h) + z * Math.cos(h)) > d * 0.35 && d + cost < k) { k = d + cost; best = { kind, o }; } };
    if (this.hot === 'nade') for (const d of G.drones.list) if (!d.dead) see('drone', d, d.mesh.position, 70, 0); if (this.hot === 'rocket') for (const v of G.launchers.list) if (!v.dead) see('launcher', v, v.headPos || v.mesh.position, 170, 0); for (const v of G.birds.list) if (!v.dead && !v.falling && v.mode !== 'wait') see('gunship', v, v.mesh.position, 130, 20); for (const v of G.gunships.list) if (!v.dead && !v.falling && v.mode !== 'wait') see('gunship', v, v.mesh.position, 150, 20);
    for (const a of G.foes) if (!out(a) && foe(a)) see('rider', a, a.pose(), 80, 40); return best;
  }
  let() { // go
    const A = this.A, G = A.G, P = G.player; this.has = false; this.held.visible = false; const o = this.air.find((x) => !x.on) || this.air[0]; this.held.getWorldPosition(_m); this.held.getWorldQuaternion(o.mesh.quaternion); o.on = true; o.loose = false; o.what = this.what; o.hot = this.hot; this.hot = null; o.mesh.geometry = this.geo[o.what]; o.mesh.position.copy(_m); o.mesh.visible = true; o.spin = 9 + Math.random() * 8; o.t = 0;
    o.target = this.target && A.at(this.target, _q) ? this.target : null; const d = o.target ? _m.distanceTo(_q) : 0; if (o.target) o.f.go(_m, _q, G, o.hot ? 74 : 62, 0.16, 1.3, d * 0.022, 0.25); else { o.loose = true; const h = P.heading, v = P.speed + 42; o.v.set(Math.sin(h) * v, 5, Math.cos(h) * v); } this.target = null; this.what = (Math.random() * 3) | 0;
  }
  land(o) {
    const A = this.A, G = A.G, W = A.w, p = o.f.p, { kind } = o.target, a = o.target.o, k = near(A, p); if (o.hot) { this.blast(o, p, o.target); return; }
    G.audio.bikeGun('spare', true, k); G.sparks.burst(p, o.what === STONE ? 7 : 14, 6); G.dust.spawn(p, 0.6); this.grit.cloud(p, 9, G.player.heading, G.player.speed * 0.82, 3.4, 0.6, 0.3, 0.8);
    if (kind === 'rider') { A._rider(a, W.dmg, W.stun, p, { flesh: 0.84, plate: 0.95 }); a.hitV = clamp(a.hitV + (Math.sign(a.lateral) || 1) * 1.6, -5, 5); } else G.hitMachine(kind, a, W.machine, p, false);
    o.loose = true; o.v.subVectors(o.f.p, o.f.was); const d = o.v.length() || 1, v = G.player.speed * 0.72; o.v.multiplyScalar(v / d); o.v.y = 2.6; o.v.x += rnd(2.4); o.v.z += rnd(2.4); o.t = 0; // it has done its work: the road keeps it
  }
  blast(o, p, t) { // what was meant for you
    const A = this.A, G = A.G, W = A.w; o.on = false; o.mesh.visible = false; o.hot = null; G.boomFx.spawn(p, 0.45, true); G.fx.rippleAt?.(p, G.camera, 0.4); G.sparks.burst(p, 20, 9); G.audio.explosion(p, 0.45, 'air'); if (t && t.kind !== 'rider') G.hitMachine(t.kind, t.o, W.machine * 1.5, p, false);
    for (const a of G.foes) { if (out(a) || !foe(a)) continue; const q = a.pose(), d = Math.hypot(q.x - p.x, q.y + 0.9 - p.y, q.z - p.z); if (d < 4.5) { _b.set(q.x, q.y + 0.9, q.z); A._rider(a, W.dmg * 1.4 * (1 - 0.12 * d), W.stun, _b, { flesh: 0.84, plate: 0.95 }); a.hitV = clamp(a.hitV + Math.sign(a.lateral || 1) * 2, -5.5, 5.5); } }
  }
  // the pose as angles. The head turns with AutoGun; the tilt it asks for is the arm's own business
  bend() {
    const p = this.pose, R = this.A.rig, { upper, fore, hand, two, rest } = R.parts, y = p[0] - ARM.S[0], z = p[1] - ARM.S[1], D = clamp(Math.hypot(y, z), Math.abs(L1 - L2) + 0.012, L1 + L2 - 0.004), g = Math.atan2(z, y), u = g - Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), f = Math.atan2(Math.sin(g) * D - Math.sin(u) * L1, Math.cos(g) * D - Math.cos(u) * L1);
    upper.rotation.x = u - U0; fore.rotation.x = f - F0 - (u - U0); hand.rotation.set(p[2] - H0 - (f - F0), 0, p[6]); two.rotation.x = p[3]; rest.rotation.x = p[4]; R.head.rotation.x = 0; R.head.rotation.y = this.A.yaw + p[5]; R.head.position.z = 0;
  }
  to(goal, rate, dt) { const q = 1 - Math.exp(-rate * dt); for (let i = 0; i < 7; i++) this.pose[i] += (goal[i] - this.pose[i]) * q; }
  key(a, b, u) { for (let i = 0; i < 7; i++) this.pose[i] = a[i] + (b[i] - a[i]) * u; }
  update(dt) {
    const A = this.A, G = A.G, L = A.lock, s = this.state; weigh(A); this.t += dt; const t = this.t;
    if (this.grab > 0) { this.grab = Math.max(0, this.grab - dt / 0.07); this.held.position.lerpVectors(this.grip, this.come, this.grab); }
    if (s === 'throw') { // back, over, and all of it into the last tenth of a second
      if (t < 0.19) this.key(this.from, POSE.back, smooth(t / 0.19)); else if (t < RELEASE) { const u = (t - 0.19) / (RELEASE - 0.19); this.key(POSE.back, POSE.whip, u * u); } else { if (this.has) this.let(); const u = Math.min(1, (t - RELEASE) / 0.13); this.key(POSE.whip, POSE.through, 1 - (1 - u) * (1 - u)); if (t > 0.62) this.go('rest'); }
    } else if (s === 'caught') { if (t < 0.12) this.key(this.from, POSE.give, 1 - (1 - t / 0.12) ** 2); else this.to(POSE.give, 6, dt); if (t > 0.34) { this.target = this.sender(); G.audio.bikeGun('spare'); this.go('throw'); } }
    else if (L?.fly && A.at(L, _a)) { // hand up, palm to it
      this.closing(L.o); _q.copy(_a); A.rig.root.worldToLocal(_q); const e = Math.atan2(Math.hypot(_q.x, _q.z), _q.y - ARM.S[0]), g = this.reach ||= [0, 0, 0, -0.25, -0.25, 0, 0]; g[0] = ARM.S[0] + Math.cos(e) * 0.36; g[1] = Math.sin(e) * 0.36; g[2] = e - 1.45; if (this.has && t > 0.1) this.drop(); this.to(g, 16, dt); if (this.state !== 'reach') this.go('reach'); if (this.fly.tc < Math.max(0.05, dt * 2.2) && this.fly.miss < 4) this.catch(L);
    } else if (s === 'reach') this.go('rest');
    else if (s === 'pick') { if (t < 0.4) this.to(POSE.over, 11, dt); else if (t < 0.72) this.to(POSE.down, 13, dt); else { if (!this.has) this.take(this.what); this.to(POSE.hold, 7, dt); if (t > 1.15) this.pose[0] += Math.sin((t - 1.15) * 7) * 0.05 * dt * 7; if (t > 2) this.go('hold'); } } // weighs it once before it trusts it
    else if (s === 'wave') { const g = this.has ? POSE.waveHold : POSE.wave; this.to(g, 8, dt); if (t > 0.35 && t < 1.25) this.pose[6] = Math.sin((t - 0.35) * 14) * 0.3; else this.pose[6] *= Math.exp(-dt * 10); if (t > 1.5) this.go(this.has ? 'hold' : 'rest'); }
    else { this.to(this.has ? POSE.hold : POSE.rest, 6, dt); if (!this.has && A.charge > 0.42 && t > 0.3) this.go('pick'); else if (!L && (this.greet -= dt) < 0) { this.greet = 11 + Math.random() * 12; this.go('wave'); } }
    this.bend(); for (const o of this.air) if (o.on) this.travel(o, dt); this.grit.step(dt);
  }
  drop() { this.has = false; this.held.visible = false; const o = this.air.find((x) => !x.on); if (!o) return; const P = this.A.G.player; this.held.getWorldPosition(o.mesh.position); o.on = o.loose = true; o.hot = null; o.t = 0; o.spin = 6; o.what = this.what; o.mesh.geometry = this.geo[o.what]; o.mesh.visible = true; o.v.set(Math.sin(P.heading) * P.speed * 0.94, 1, Math.cos(P.heading) * P.speed * 0.94); } // both hands would be nice
  travel(o, dt) {
    const A = this.A, G = A.G, T = G.track, m = o.mesh; o.t += dt; _Q.setFromAxisAngle(_S.set(0.92, 0.3, 0.25).normalize(), (o.what === ROCKET ? 3 : o.spin) * dt); m.quaternion.multiply(_Q);
    m.scale.setScalar(clamp(m.position.distanceTo(G.camera.position) / 7, 1, 3.4)); // a fist of stone is a speck at thirty metres: it grows as it leaves, so the eye can go with it
    if (!o.loose) { const u = o.f.step(dt, A.at(o.target, _q)); m.position.copy(o.f.p); if (!o.hot) for (let i = 0; i < 2; i++) { const u = Math.random() * dt; this.grit.puff(o.f.p.x - o.f.v.x * u + rnd(0.06), o.f.p.y - o.f.v.y * u + rnd(0.06), o.f.p.z - o.f.v.z * u + rnd(0.06), o.f.v.x * 0.8, o.f.v.y * 0.4, o.f.v.z * 0.8, 0.34 + Math.random() * 0.2, 0.075 * Math.sqrt(m.scale.x), 0.72); } if (o.hot && Math.random() < dt * 40) G.smoke.haze?.(o.f.p, 1, 0.3, 0.4); if (u >= 1) { if (A.at(o.target, _q)) this.land(o); else { o.loose = true; o.v.copy(o.f.v); o.v.y = 0; } } return; }
    o.v.y -= 12 * dt; m.position.addScaledVector(o.v, dt); const n = T.nearest(m.position.x, m.position.z, G.player.info.hint), y = n.sample.y + 0.03; if (m.position.y < y) { if (o.hot) { _q.copy(m.position); this.blast(o, _q, null); return; } m.position.y = y; if (o.v.y < -1.5) G.dust.spawn(m.position, 0.35); o.v.y *= -0.32; const k = Math.exp(-dt * 5); o.v.x *= k; o.v.z *= k; o.spin *= Math.exp(-dt * 5); }
    if (o.t > 2.6) { if (o.hot) this.blast(o, _q.copy(m.position), null); o.on = false; m.visible = false; }
  }
}

// ---- what hangs in the air ---------------------------------------------------------
// Vapour, one set of points for a whole gun. At this speed people are the size of a
// thumbnail and the road may be snow or night: every puff has a pale top and a dark
// belly, so one of the two always stands out against what is behind it.
const STEAM = [[0.6, 0.585, 0.54], [0.085, 0.08, 0.072]], SICK = [[0.66, 0.68, 0.5], [0.1, 0.115, 0.06]], GRIT = [[0.86, 0.77, 0.62], [0.1, 0.082, 0.062]];
class Breath {
  constructor(A, n, [pale, dark]) {
    const G = A.G, k = clamp(A.k, 0.4, 1.6) * (G.trackDef?.night ? 0.42 : 1); this.G = G; this.n = n; this.i = 0; this.b = Array.from({ length: n }, () => ({ t: 0, T: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, r: 0.2, a: 0 })); this.p = new Float32Array(n * 3).fill(-999); this.s = new Float32Array(n * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(this.s, 3));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: new THREE.Color(...pale).multiplyScalar(k) }, uD: { value: new THREE.Color(...dark).multiplyScalar(k) }, uH: { value: 900 } }, vertexShader: 'attribute vec3 aS; varying vec2 vS; uniform float uH; void main(){ vS=aS.yz; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(aS.x*uH/max(.6,-m.z),0.,190.); }',
      fragmentShader: 'varying vec2 vS; uniform vec3 uC, uD; void main(){ vec2 p=gl_PointCoord*2.-1.; float a=atan(p.y,p.x), d=length(p)*(1.+.13*sin(a*3.+vS.y)+.08*sin(a*7.-vS.y*2.)); float k=smoothstep(1.,.3,d)*vS.x; if(k<.004) discard; float up=smoothstep(-.5,.45,-p.y+.22*sin(p.x*5.+vS.y*3.)); gl_FragColor=vec4(mix(uD,uC,up),k); }' })); this.points.frustumCulled = false; this.points.renderOrder = 6; this.points.visible = false; G.scene.add(this.points);
  }
  puff(x, y, z, vx, vy, vz, T, r, a) { const b = this.b[this.i]; this.i = (this.i + 1) % this.n; b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz; b.t = b.T = T; b.r = r; b.a = a; b.s = Math.random() * 20; this.points.visible = true; }
  // n of them round a place that moves at v metres a second towards h; w: how fast they part
  cloud(p, n, h, v, w, T, r, a, up = 0.4) { const S = Math.sin(h) * v, C = Math.cos(h) * v; for (let i = 0; i < n; i++) this.puff(p.x + rnd(r * 0.8), p.y + rnd(r * 0.6), p.z + rnd(r * 0.8), S + rnd(w), up + rnd(w * 0.5), C + rnd(w), T * (0.7 + Math.random() * 0.6), r * (0.7 + Math.random() * 0.6), a); }
  clear() { for (const b of this.b) b.t = 0; this.points.visible = false; }
  step(dt) { if (!this.points.visible) return; let any = false; const drag = Math.pow(0.62, dt); for (let i = 0; i < this.n; i++) { const b = this.b[i], o = i * 3; if (b.t <= 0) { this.s[o] = this.s[o + 1] = 0; continue; } any = true; b.t -= dt; b.vx *= drag; b.vy *= drag; b.vz *= drag; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const u = 1 - Math.max(0, b.t) / b.T; this.p[o] = b.x; this.p[o + 1] = b.y; this.p[o + 2] = b.z; this.s[o] = b.r * (0.5 + 1.8 * Math.sqrt(u)); this.s[o + 1] = b.a * Math.min(1, u * 8) * (1 - u); this.s[o + 2] = b.s; } const A = this.points.geometry.attributes; A.position.needsUpdate = A.aS.needsUpdate = true; this.points.material.uniforms.uH.value = (this.G.renderer?.domElement?.height || 900) * 1.1; this.points.visible = any; }
}

// ---- WHITE CELLS -----------------------------------------------------------------
// The jar blows off, four of them go over in one wet lump on a string of slime, sit
// down, and take the plates off one after the other: bare metal where a plate was,
// scraps in the air. Then the plates come home in single file on the jar's side.
const GANG = 4, SCRAPS = 14, DROPS = 16, PEEL = 0.16, SEAT = [[0.24, 1.18, -0.08], [-0.22, 1.02, -0.2], [0.1, 0.78, -0.42], [-0.16, 0.7, 0.34]]; // where they sit down: a shoulder, the back, the tail, the tank
function plateGeometry() { // off somebody's shoulder: painted on one side, bare on the other, with the rivets it was held by
  const K = new Mold(), n = 9, m = 8; for (let s = 0; s < 2; s++) { const pos = [], idx = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const u = i / n - 0.5, v = j / m - 0.5, c = 1 - 0.18 * Math.abs(v) * 2; pos.push(u * 0.2 * c, -(u * u) * 0.16 - v * v * 0.05 - s * 0.006, v * 0.25); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; if (s) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); K.add(g, { ...fin(0, 0.4, 0.8), c: (x, y, z) => (s ? 0x2f2d2a : Math.abs(z) > 0.1 || Math.abs(x) > 0.076 ? 0x37342f : Math.sin(x * 61 + z * 23) + Math.sin(z * 47 - x * 19) > 0.9 ? 0x5d5a52 : 0xa6a9a6) }); }
  for (const x of [-0.07, 0.07]) for (const z of [-0.09, 0.09]) K.add(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 6).translate(x, -0.002, z), fin(0x2b2a28, 0.6, 0.5)); return K;
}
class Cells {
  static ribbons = 0;
  constructor(A) {
    this.A = A; pair(A); const G = A.G, R = A.rig, night = G.trackDef?.night ? 0.5 : 1, mat = new THREE.MeshStandardMaterial({ color: 0xb8b8b8, vertexColors: true, roughness: 0.55 }), seen = mat.clone(), K = new Mold(); cell(K, 1); const g = K.mesh(mat).geometry; this.n = 6 + A.lvl * 2;
    R.parts.brood?.scale.setScalar(0); /* those were for the shelf. Not `visible`: the far version of the bike (lod.js) does not look at that */ R.home?.removeFromParent(); this.home = R.home = new THREE.InstancedMesh(g, mat, this.n); this.home.frustumCulled = false; R.head.add(this.home);
    // out there they are far away and usually have the light behind them: a little of their own, never enough to shine
    seen.color.setHex(0xffffff); seen.emissive.setHex(0xb9b09a); seen.emissiveIntensity = 0.34 * A.k * night; const iron = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.72, side: THREE.DoubleSide, emissive: 0x9a9c98, emissiveIntensity: 0.07 * A.k * night }), wet = new THREE.MeshStandardMaterial({ color: 0xc9bd9c, roughness: 0.18, emissive: 0xa8a084, emissiveIntensity: 0.19 * A.k * night }); if (night < 1) for (const m of [seen, iron, wet]) m.color.multiplyScalar(0.16); // your own lamp is on them all the way: at full white they would be lamps themselves
    this.away = new THREE.InstancedMesh(g, seen, GANG); this.plates = new THREE.InstancedMesh(plateGeometry().mesh(iron).geometry, iron, GANG * 2 + SCRAPS); this.goo = new THREE.InstancedMesh(blob(1, 0.07, 1.7, 9), wet, DROPS); for (const m of [this.away, this.plates, this.goo]) { m.frustumCulled = false; m.castShadow = true; G.scene.add(m); } this.air = new Breath(A, 120, STEAM); this.lump = new Flight();
    this.in = Array.from({ length: this.n }, (_, i) => ({ a: i * 2.3, z: 0, h: i, v: 0, w: 0 })); this.c = Array.from({ length: GANG }, (_, i) => ({ i, f: new Flight(), s: 'in', t: 0, load: 0, plate: false, scar: null, st: 0 })); this.scraps = Array.from({ length: SCRAPS }, () => ({ t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), a: 0, b: 0, w: 0, r: 1, y: 0 })); this.sn = 0; this.hat = 0; this.reset();
  }
  reset() { for (const c of this.c) { c.s = 'in'; c.load = 0; c.plate = false; c.scar = null; } for (const b of this.scraps) b.t = 0; for (let i = 0; i < GANG; i++) this.away.setMatrixAt(i, ZERO); for (let i = 0; i < this.plates.count; i++) this.plates.setMatrixAt(i, ZERO); this.show(false); this.air.clear(); this.lump.on = false; this.t0 = 9; this.out = 0; this.job = null; this.hat = 0; for (const c of this.in) { c.z = JAR.z0 + 0.03 + Math.random() * 0.06; c.a = Math.random() * TAU; } this.crawl(0.016); }
  show(on) { this.away.visible = this.plates.visible = on; if (!on) this.goo.visible = false; }
  get quiet() { return true; }
  get busy() { return this.out > 0; }
  skip(a) { return !foe(a); }
  hole(v) { return this.A.rig.head.localToWorld(v.set(0, JAR.y, JAR.z1 + 0.05)); }
  fire(t) { this.job = t; this.out = GANG; this.said = false; this.wait = 0.1; this.show(true); for (const c of this.c) { c.s = 'wait'; c.t = 0; c.load = 0; c.plate = false; } }
  // the hatch is open and the pressure is gone: out of the valve on the side away from the rider
  vent() { const A = this.A, P = A.G.player, h = P.heading, C = Math.cos(h), S = Math.sin(h), v = P.speed; this.hole(_m); for (let i = 0; i < 18; i++) { const u = i / 18, q = 2.5 + 5 * u; this.air.puff(_m.x + rnd(0.06), _m.y + rnd(0.06), _m.z + rnd(0.06), S * v * 0.93 + C * q + rnd(1.2), 0.6 + 1.6 * Math.random(), C * v * 0.93 - S * q + rnd(1.2), 0.24 + Math.random() * 0.24, 0.12 + 0.14 * u, 0.55); } }
  // inside they walk about on the glass, and crowd at the door when they can smell the road
  crawl(dt) {
    const A = this.A, w = clamp((A.charge - 0.5) * 2, 0, 1);
    for (let i = 0; i < this.n; i++) { const c = this.in[i]; if ((c.w -= dt) < 0) { c.w = 0.4 + Math.random() * 1.4; c.v = Math.random() < 0.3 ? 0 : 0.012 + 0.03 * Math.random() + 0.03 * w; c.h += rnd(1.4); } const door = JAR.z1 - 0.022 - (i % 3) * 0.016; if (w > 0.2) c.h += Math.sin(-c.h) * dt * 4 * w; c.z += Math.cos(c.h) * c.v * dt; c.a += (Math.sin(c.h) * c.v * dt) / JAR.r; if (c.z > door) { c.z = door; c.h += Math.PI * dt * 3; } if (c.z < JAR.z0 + 0.02) { c.z = JAR.z0 + 0.02; c.h += Math.PI * dt * 3; }
      if (this.gone(i)) { this.home.setMatrixAt(i, ZERO); continue; } const r = JAR.r * 0.84, gait = c.v ? Math.sin(A.now * 22 + i) * 0.06 : 0; _E.set(0, c.h, gait); _Q.setFromEuler(_E); _N.makeRotationFromQuaternion(_Q); _M.makeRotationZ(c.a + 1.5708).multiply(_N); _M.scale(_S.setScalar(0.72)); _M.setPosition(Math.cos(c.a) * r, JAR.y + Math.sin(c.a) * r, c.z); this.home.setMatrixAt(i, _M); }
    this.home.instanceMatrix.needsUpdate = true;
  }
  gone(i) { return i < GANG && this.c[i].s !== 'in' && this.c[i].s !== 'wait'; }
  seat(i, t, v) { if (!t || !this.A.at(t, v)) return false; if (t.kind !== 'rider') { const a = i * 1.571 + 0.6; v.x += Math.cos(a) * 0.5; v.z += Math.sin(a) * 0.5; v.y += i % 2 ? 0.3 : -0.3; return true; } this.sit(i, t.o, v); return true; }
  sit(i, o, v) { const p = o.pose(), s = SEAT[i], S = Math.sin(p.heading), C = Math.cos(p.heading), l = o.lean || 0, y = s[1] * Math.cos(l), x = s[0] - s[1] * Math.sin(l); v.set(p.x + C * x + S * s[2], p.y + y, p.z - S * x + C * s[2]); }
  going(v) { const t = this.job, o = t?.kind === 'rider' ? t.o : null, h = o ? o.pose().heading : 0, q = o ? o.speed : 0; return v.set(Math.sin(h) * q, 0, Math.cos(h) * q); }
  // four at once, with the wind of it
  land() { const A = this.A, G = A.G, f = this.lump, t = this.job; this.going(_d); const v = _d.length(), h = Math.atan2(_d.x, _d.z); this.air.cloud(f.p, 9, h, v * 0.97, 2.6, 0.5, 0.42, 0.62); G.sparks.burst(f.p, 8, 5); if (t.kind === 'rider') t.o.hitReactT = Math.max(t.o.hitReactT || 0, 0.5); for (const c of this.c) { c.s = 'on'; c.t = -c.i * PEEL; } this.t0 = 0; }
  take(c) { // a plate comes loose
    const A = this.A, G = A.G, W = A.w, t = this.job, o = t.o, p = c.f.p, k = near(A, p); if (t.kind !== 'rider') { if (!this.said) G.hitMachine(t.kind, o, W.machine, p, false); c.load = (W.dmg * W.bring * 0.5) / GANG; c.plate = true; }
    else { const had = o.armor; A._rider(o, W.dmg / GANG, this.said ? 0 : W.stun, p, { flesh: 0.965, plate: 0.988, quiet: this.said, count: false }); const got = Math.max(0, had - o.armor); c.load = got * W.bring; c.plate = got > 0.3; o.hitV = clamp(o.hitV + (SEAT[c.i][0] > 0 ? 1 : -1) * 0.7, -5, 5); if (c.plate) { c.scar = o; c.st = 4; } }
    this.going(_d); const v = _d.length(), h = Math.atan2(_d.x, _d.z); if (c.plate) for (let i = 0; i < 3; i++) { const b = this.scraps[this.sn], a = rnd(3.1416); this.sn = (this.sn + 1) % SCRAPS; b.t = 1.25; b.p.copy(p); b.v.set(_d.x * 0.9 + Math.cos(a) * 3.4, 3.4 + Math.random() * 2.4, _d.z * 0.9 + Math.sin(a) * 3.4); b.a = Math.random() * TAU; b.b = Math.random() * TAU; b.w = (9 + Math.random() * 8) * (i % 2 ? 1 : -1); b.r = 1.5 + Math.random() * 0.8; b.y = p.y - 1; }
    this.air.cloud(p, 3, h, v * 0.94, 1.6, 0.45, 0.3, 0.5); G.sparks.burst(p, 12, 6); G.audio.bikeGun('cells', true, k * (this.said ? 0.5 : 1)); this.said = true;
  }
  back(c) { // through the door, and whatever it brought goes where you need it
    const A = this.A, G = A.G; c.s = 'in'; this.out--; const i = this.in[c.i]; i.z = JAR.z1 - 0.02; i.h = Math.PI + rnd(0.6); if (c.load > 0 && !G.playerDowned) { if (G.autoGun === A) { G.armor = Math.min(G.armorMax, G.armor + c.load); G.hud.mendT = 0.45; } else { const w = Object.getPrototypeOf(G), a = w.ais?.find?.((x) => w.aiMeshes[x.slot] === G.playerPM); if (a) a.armor = Math.min(a.armorMax ?? a.armor, a.armor + c.load); } } if (c.plate) { G.audio.bikeGun('cells', '~', 0.85); this.hole(_m); G.sparks.burst(_m, 6, 3); } c.load = 0; c.plate = false; if (!this.out) this.job = null;
  }
  // one path for all of them, on the side the jar is on: it begins where the rider was and rides along
  turn(c) { const f = c.f, P = this.A.G.player, o = this.job?.kind === 'rider' ? this.job.o : null, v = o ? o.speed : 0; this.hole(_m); f.a.copy(f.p); f.b.copy(_m); f.v.set(Math.sin(P.heading) * v, 0, Math.cos(P.heading) * v); f.t = 0; f.T = clamp(f.p.distanceTo(_m) / 26, 0.55, 1.8); f.high = 1.1; f.wide = -1.3; /* it faces the other way now, so left is minus */ c.s = 'back'; c.t = 0; }
  update(dt) {
    const A = this.A, G = A.G; weigh(A); this.hat += ((this.out ? 1 : 0) - this.hat) * (1 - Math.exp(-dt * (this.out ? 16 : 5))); A.rig.parts.hatch.rotation.x = -1.75 * this.hat; this.crawl(dt); this.air.step(dt); if (!this.plates.visible) return;
    const f = this.lump, lead = this.c[0]; if (lead.s === 'wait' && (this.wait -= dt) < 0) { this.hole(_m); if (this.job && A.at(this.job, _q)) { f.go(_m, _q, G, 38, 0.45, 1.5, 0.8 + 0.045 * _m.distanceTo(_q), 0.6); this.vent(); for (const c of this.c) { c.s = 'out'; c.t = 0; } } else { for (const c of this.c) this.back(c); } }
    if (f.on) { const there = lead.s === 'out' && A.at(this.job, _q), u = f.step(dt, there ? _q : null), P = G.player; if (Math.random() < dt * 60) this.air.puff(f.p.x + rnd(0.12), f.p.y + rnd(0.12), f.p.z + rnd(0.12), Math.sin(P.heading) * P.speed * 0.95, 0.2, Math.cos(P.heading) * P.speed * 0.95, 0.55, 0.24, 0.5); if (u >= 1 && lead.s === 'out') { f.on = false; this.t0 = 9; if (there) this.land(); else for (const c of this.c) { c.f.p.copy(f.p); this.turn(c); } } }
    this.slime(dt, f); let any = this.out > 0;
    for (const c of this.c) {
      if (c.s === 'wait' || c.s === 'in') { this.away.setMatrixAt(c.i, ZERO); this.plates.setMatrixAt(c.i, ZERO); } else {
        c.t += dt; const p = c.f; let sit = 0; if (c.s === 'out') { const a = c.i * 1.571 + f.t * 6; p.was.copy(p.p); p.p.set(f.p.x + Math.cos(a) * 0.26, f.p.y + Math.sin(a) * 0.26, f.p.z); } else if (c.s === 'on') { sit = 1; if (!this.seat(c.i, this.job, _q)) this.turn(c); else { p.was.copy(p.p); p.p.copy(_q); if (c.t > 0.3) { this.take(c); this.turn(c); } } } else { this.hole(_m); if (p.step(dt, _m) >= 1) { this.away.setMatrixAt(c.i, ZERO); this.plates.setMatrixAt(c.i, ZERO); this.back(c); continue; } }
        const h = G.player.heading, end = c.s === 'back' ? clamp((p.T - p.t) * 5, 0.2, 1) : 1; _E.set(sit ? Math.sin(c.t * 60) * 0.14 : c.s === 'back' ? -0.9 : c.t * 9 + c.i, h, sit ? Math.sin(c.t * 47) * 0.2 : 0); _Q.setFromEuler(_E); _M.compose(p.p, _Q, _S.setScalar(3.6 * end)); if (c.s === 'back') _M.elements[13] += 0.2 * end; this.away.setMatrixAt(c.i, _M);
        if (c.plate && c.s === 'back') { _E.set(-1.2 + Math.sin(c.t * 11 + c.i) * 0.5, h + Math.sin(c.t * 7 + c.i) * 0.3, Math.sin(c.t * 5 + c.i) * 0.25); _Q.setFromEuler(_E); _M.compose(p.p, _Q, _S.setScalar(3 * end)); this.plates.setMatrixAt(c.i, _M); } else this.plates.setMatrixAt(c.i, ZERO);
      }
      const o = c.scar, at = GANG + c.i; if (o && ((c.st -= dt) <= 0 || out(o))) c.scar = null; if (!c.scar) this.plates.setMatrixAt(at, ZERO); else { any = true; const q = o.pose(); this.sit(c.i, o, _q); _E.set(c.i > 1 ? -1.45 : -1.1, q.heading, -(o.lean || 0) + (SEAT[c.i][0] > 0 ? -0.5 : 0.5)); _Q.setFromEuler(_E); this.plates.setMatrixAt(at, _M.compose(_q, _Q, _S.setScalar(1.5 * Math.min(1, c.st * 2)))); } // where it was: bare metal, until the dirt has it again
    }
    for (let i = 0; i < SCRAPS; i++) { const b = this.scraps[i]; if (b.t <= 0) { this.plates.setMatrixAt(GANG * 2 + i, ZERO); continue; } any = true; b.t -= dt; b.v.y -= 11 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < b.y) { b.p.y = b.y; b.v.y *= -0.35; b.v.x *= 0.8; b.v.z *= 0.8; b.w *= 0.7; } b.a += b.w * dt; b.b += b.w * 0.6 * dt; _E.set(b.a, b.b, 0); _Q.setFromEuler(_E); this.plates.setMatrixAt(GANG * 2 + i, _M.compose(b.p, _Q, _S.setScalar(b.r * Math.min(1, b.t * 4)))); }
    this.away.instanceMatrix.needsUpdate = this.plates.instanceMatrix.needsUpdate = true; if (!any) this.show(false);
  }
  // the lump and the string it pulls out of the jar; when it has hit somebody it runs down them
  slime(dt, f) {
    const g = this.goo, fly = f.on, u = Math.min(1, f.t / f.T); if (!fly && !((this.t0 += dt) < 0.55)) { g.visible = false; return; } g.visible = true; const wane = fly ? 1 : 1 - this.t0 / 0.55, h = Math.atan2(f.b.x - f.a.x, f.b.z - f.a.z); if (!fly && this.job && !this.A.at(this.job, f.b)) f.b.copy(f.p); if (!fly) f.p.copy(f.b);
    for (let i = 0; i < DROPS; i++) {
      if (!fly) { if (i > 7) { g.setMatrixAt(i, ZERO); continue; } const a = i * 2.4, R = (0.2 - i * 0.014) * wane; _q.set(f.b.x + Math.cos(a) * 0.34, f.b.y + 0.25 - this.t0 * 1.4 + Math.sin(a * 1.7) * 0.3, f.b.z + Math.sin(a) * 0.3); _E.set(0, h + a, 0); _Q.setFromEuler(_E); g.setMatrixAt(i, _M.compose(_q, _Q, _S.set(R, R * 1.4, R))); continue; }
      const gap = 0.027 * (0.3 + 0.7 * Math.min(1, u * 2.5)), q = u - i * gap; if (q <= 0) { g.setMatrixAt(i, ZERO); continue; } f.point(q, _q); f.point(Math.max(0, q - gap), _a); _d.subVectors(_q, _a); const l = _d.length(); _Q.setFromUnitVectors(FWD, l > 1e-4 ? _d.divideScalar(l) : FWD); if (i) _q.lerp(_a, 0.5); // each piece lies along the way and reaches into the next
      const R = i ? (0.1 * (1 - i / DROPS) ** 1.5 + 0.012) * (0.62 + 0.38 * Math.sin(i * 1.9 + f.t * 26)) : 0.25; g.setMatrixAt(i, _M.compose(_q, _Q, _S.set(R, R, i ? Math.max(R, l * 0.8) : R * 1.25)));
    }
    g.instanceMatrix.needsUpdate = true;
  }
}

// ---- COMMON COLD -------------------------------------------------------------------
const DRAWN = 0.2; // seconds of breathing in before it goes, as in the sound
class Cold {
  static ribbons = 0;
  constructor(A) { this.A = A; pair(A); const G = A.G; this.air = new Breath(A, 200, SICK); this.ill = Array.from({ length: 1 + A.w.jumps }, () => ({ o: null, t: 0, next: 0, seed: 0, look: 0 })); this.f = new Flight(); this.reset(); }
  reset() { this.t = -1; this.heard = -9; this.job = null; this.f.on = false; this.left = 0; this.nod = 0; this.nv = 0; this.puff = 0; this.pv = 0; this.itch = 0; for (const s of this.ill) s.o = null; this.air.clear(); const p = this.A.rig.parts.puff; if (this.z0 === undefined) this.z0 = p.position.z; p.position.z = this.z0; }
  get quiet() { return true; }
  get busy() { return this.t >= 0 || this.f.on; }
  skip(a) { return !foe(a) || (a.spareT || 0) > this.A.G.raceT; } // somebody who has just had it cannot have it again yet
  fire(t) { this.job = t; this.t = 0; this.left = this.A.w.jumps; }
  sneeze() { // the slow ones hang at the grille, the fast ones are already on their way
    const A = this.A, G = A.G, P = G.player, h = P.heading, vx = Math.sin(h) * P.speed, vz = Math.cos(h) * P.speed; A.rig.muzzle.getWorldPosition(_m); if (!this.job || !A.at(this.job, _q)) { _q.set(_m.x + Math.sin(h) * 30, _m.y, _m.z + Math.cos(h) * 30); this.job = null; } _d.subVectors(_q, _m).normalize();
    for (let i = 0; i < 34; i++) { const far = i / 34, v = 3 + 36 * far, w = 2.4 - far; this.air.puff(_m.x + rnd(0.04), _m.y + rnd(0.04), _m.z + rnd(0.04), vx + _d.x * v + rnd(w), _d.y * v + 0.5 + rnd(w * 0.7), vz + _d.z * v + rnd(w), 0.36 + Math.random() * 0.3 + 0.3 * far, 0.13 + 0.2 * Math.random() + 0.16 * far, 0.62); }
    this.pv = 3.4; this.nv = 7; if (this.job) this.f.go(_m, _q, G, 64, 0.25, 1.25, 0.25, 0.4);
  }
  catch(o, p, from) { // they have it now
    const A = this.A, G = A.G, W = A.w, s = this.ill.find((x) => !x.o); if (!s) return; s.o = o; s.t = 0; s.next = 0.25; s.seed = Math.random() * 6; s.look = 0.55; o.spareT = G.raceT + W.sick + SPARE; o.mineT = G.raceT; A._rider(o, W.dmg, W.stun, p, { flesh: 0.96, plate: 0.985, quiet: true, count: !from }); if (!from) G.statBikeHits++;
    if (from) { const a = from.pose(); for (let i = 0; i < 12; i++) { const u = i / 11, v = o.speed; this.air.puff(a.x + (p.x - a.x) * u + rnd(0.2), a.y + 1.2 + rnd(0.2), a.z + (p.z - a.z) * u + rnd(0.2), Math.sin(a.heading) * v, 0.3, Math.cos(a.heading) * v, 0.7 + Math.random() * 0.4, 0.4, 0.6); } }
  }
  update(dt) {
    const A = this.A, G = A.G, W = A.w, R = A.rig; weigh(A);
    // the box: it fills, it itches, it goes. A spring for the bellows and one for the whole head on its yoke
    if (this.t >= 0) { const was = this.t; this.t += dt; const u = Math.min(1, this.t / DRAWN); if (was < DRAWN) { this.pv += (-0.013 * u * u - this.puff) * 900 * dt; this.nv += (-0.16 * u - this.nod) * 300 * dt; } if (was < DRAWN && this.t >= DRAWN) this.sneeze(); if (this.t > 0.75) this.t = -1; }
    else if (A.charge > 0.86 && (this.itch -= dt) < 0) { this.itch = 0.5 + Math.random() * 0.7; this.pv -= 0.22; this.nv -= 0.6; }
    this.pv += (-this.puff * 620 - this.pv * 16) * dt; this.puff = clamp(this.puff + this.pv * dt, -0.016, 0.02); this.nv += (-this.nod * 210 - this.nv * 13) * dt; this.nod = clamp(this.nod + this.nv * dt, -0.2, 0.26); R.parts.puff.position.z = this.z0 + this.puff; R.head.rotation.x = A.pitch + this.nod; R.head.position.z = this.nod * 0.05;
    if (this.f.on) { const j = this.job, there = j && A.at(j, _q), u = this.f.step(dt, there ? _q : null), f = this.f; for (let i = 0; i < 2; i++) if (Math.random() < dt * 70) this.air.puff(f.p.x + rnd(0.3), f.p.y + rnd(0.2), f.p.z + rnd(0.3), G.player.speed * Math.sin(G.player.heading) * 1.08 + rnd(1.5), 0.3, G.player.speed * Math.cos(G.player.heading) * 1.08 + rnd(1.5), 0.6, 0.36, 0.6); if (u >= 1) { f.on = false; this.job = null; if (there) this.arrive(j, _q); } }
    for (const s of this.ill) if (s.o) this.suffer(s, dt); this.air.step(dt);
  }
  arrive(t, p) {
    const A = this.A, G = A.G; this.air.cloud(p, 14, Math.atan2(this.f.v.x, this.f.v.z), Math.hypot(this.f.v.x, this.f.v.z), 3, 0.85, 0.5, 0.62);
    if (t.kind !== 'rider') { G.hitMachine(t.kind, t.o, A.w.machine, p, false); G.fight?.boss?.affect('cold', 0.6); G.audio.bikeGun('cold', true, near(A, p)); return; } if (!out(t.o)) this.catch(t.o, _b.copy(p), null);
  }
  suffer(s, dt) {
    const A = this.A, G = A.G, W = A.w, o = s.o; s.t += dt; if (out(o) || s.t > W.sick) { s.o = null; return; } const p = o.pose(), k = Math.min(1, s.t * 3) * Math.min(1, (W.sick - s.t) * 1.6), S = Math.sin(p.heading), C = Math.cos(p.heading), up = !(o.stunTimer > 0);
    if (up) { if (o.speed > 14) o.speed -= 2.3 * k * dt; o.throttleRamp = Math.min(o.throttleRamp, 1 - 0.5 * k); o.hitV = clamp(o.hitV + Math.sin(s.t * 5.2 + s.seed) * 15 * k * dt, -4, 4); o.hitReactT = Math.max(o.hitReactT || 0, 0.14 * k); } // it holds the bars and the bars hold still for nobody
    if ((s.next -= dt) < 0) { s.next = 0.75 + Math.random() * 0.4; _q.set(p.x, p.y + 1.25, p.z); if (up) { o.hitReactT = Math.max(o.hitReactT, 0.6); o.slipT = Math.max(o.slipT, 0.22); o.slipSide = -(Math.sign(o.lateral) || 1); o.throttleRamp = Math.min(o.throttleRamp, 0.35); } const c = G.combat?.[G.ais.indexOf(o)]; if (c?.target) { c.target = null; o.aiming = false; c.hideT = 0.25; } if (A.now - this.heard > 0.32) { this.heard = A.now; G.audio.bikeGun('cold', true, near(A, _q) * 0.9); } for (let i = 0; i < 9; i++) { const v = o.speed + 1 + Math.random() * 5; this.air.puff(p.x + S * 0.4 + rnd(0.2), p.y + 1.35, p.z + C * 0.4 + rnd(0.2), S * v + rnd(1.6), 0.8 + rnd(0.7), C * v + rnd(1.6), 0.6 + Math.random() * 0.4, 0.34 + Math.random() * 0.26, 0.62); } }
    if (Math.random() < dt * 11 * k) this.air.puff(p.x + rnd(0.2), p.y + 1.2 + rnd(0.2), p.z + rnd(0.2), S * o.speed * 0.93, 0.5, C * o.speed * 0.93, 0.8, 0.3, 0.45); // and between two coughs it steams off them
    if (this.left > 0 && (s.look -= dt) < 0) { s.look = 0.15; for (const b of G.foes) { if (b === o || out(b) || this.skip(b)) continue; const q = b.pose(); if (Math.hypot(q.x - p.x, q.z - p.z) > W.spread || Math.abs(q.y - p.y) > 3) continue; this.left--; s.look = 0.4; this.catch(b, _b.set(q.x, q.y + 1, q.z), o); break; } }
  }
}

export const BITO = { spare: Arm, cells: Cells, cold: Cold };
export const LOOK = { spare: { glow: [0.5, 0.42, 0.3], core: [1.2, 1, 0.75], heavy: 13 }, cells: { glow: [0.45, 0.43, 0.38], core: [1.1, 1.05, 0.95], heavy: 9 }, cold: { glow: [0.3, 0.36, 0.22], core: [0.8, 0.9, 0.62], heavy: 7, wide: 0.02 } };
