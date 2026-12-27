import * as THREE from 'three';
import { Mold, fin, turn } from './mold.js';
import { BITO } from './bitoAuto.js';

// ---------------------------------------------------------------------------
// What the five bike guns out of the south and the east do. AutoGun (autogun.js)
// still chooses, aims and charges; each class here is what happens after that:
//   bees     five darts go out on five roads of their own, sting, and come home
//   mirror   looks at whatever flies at you until it burns; else at who is ahead
//   thread   takes hold of the rider ahead, and the two of you share the pull
//   valet    says "park" to their bike, and their bike agrees
//   above    a mark on the road, a second to think about it, then the sky
// `A` is the AutoGun: its rig, ribbons, balls of light and bits are used as they are.
// ---------------------------------------------------------------------------
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = 6.2832, smooth = (u) => u * u * (3 - 2 * u);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Vector3(), _q = new THREE.Vector3(), _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _S = new THREE.Vector3(), _E = new THREE.Euler();
const over = { transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export const points = (n) => Array.from({ length: n }, () => [0, 0, 0, 0, 0, 0]);
// riders of your own faction race too: nothing that aims by itself may pick them
export const foe = (ai) => !ai.side || ai.side === 'foe';

// a drawing lying on the road, tilted with the hill. frag gets vU (-1..1), uT, uK, uC
export class Decal {
  constructor(scene, frag, order = 4) {
    this.mat = new THREE.ShaderMaterial({ ...over, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Vector3(1, 1, 1) } },
      vertexShader: 'varying vec2 vU; void main(){ vU=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vU; uniform float uT,uK; uniform vec3 uC; void main(){ ${frag} }` });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 6, 6).rotateX(-Math.PI / 2), this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = order; this.mesh.matrixAutoUpdate = false; scene.add(this.mesh);
  }
  lay(track, s, lat, r, up = 0.07) {
    const m = track.interpAt(s), y = track.heightAt(s), dy = (track.heightAt(s + 2) - track.heightAt(Math.max(0, s - 2))) / 4;
    _a.set(m.tx, dy, m.tz).normalize(); _b.set(m.nx, 0, m.nz); _c.crossVectors(_a, _b).normalize(); _M.makeBasis(_b, _c, _a); _M.scale(_S.set(r, 1, r)); _M.setPosition(m.x + m.nx * lat + _c.x * up, y + up, m.z + m.nz * lat + _c.z * up); this.mesh.matrix.copy(_M); this.mesh.matrixWorldNeedsUpdate = true;
  }
  flat(p, r) { this.mesh.matrix.makeScale(r, 1, r).setPosition(p.x, p.y, p.z); this.mesh.matrixWorldNeedsUpdate = true; } // up in the air there is no road to lie on
}

// ---- TIN BEES -----------------------------------------------------------------
function beeGeometry() {
  const K = new Mold(), brass = fin(0xc8902c, 0.3, 0.8), dark = fin(0x1c1712, 0.6, 0.4), pale = fin(0xd8e2e4, 0.25, 0.4, 0, 0.12);
  K.add(turn([[0.001, -0.12], [0.012, -0.075], [0.034, -0.045], [0.042, -0.01], [0.036, 0.025], [0.02, 0.035]], 9, 'z'), { ...brass, c: (x, y, z) => (Math.sin(z * 175) > 0.1 ? 0xd79a2e : 0x1f1812) }); K.add(turn([[0.02, 0.03], [0.03, 0.045], [0.031, 0.062], [0.02, 0.078], [0.001, 0.084]], 8, 'z'), brass);
  for (const s of [1, -1]) { K.add(new THREE.BoxGeometry(0.115, 0.003, 0.046).rotateZ(s * 0.3).rotateY(s * 0.35).translate(s * 0.066, 0.05, 0.0), pale); K.add(new THREE.SphereGeometry(0.012, 6, 5).translate(s * 0.019, 0.01, 0.068), fin(0xffae30, 0.3, 0, 0, 2)); K.add(new THREE.TorusGeometry(0.014, 0.0045, 5, 10).translate(s * 0.014, 0.05, -0.03), dark); }
  return K;
}
class Bees {
  static ribbons = 5;
  constructor(A) {
    this.A = A; const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.55, emissive: 0xffa832, emissiveIntensity: 0.05 + 0.22 * A.k, side: THREE.DoubleSide }), g = beeGeometry().mesh(mat).geometry;
    this.mesh = new THREE.InstancedMesh(g, mat, 5); this.mesh.frustumCulled = false; A.G.scene.add(this.mesh); this.b = Array.from({ length: 5 }, (_, i) => ({ i, on: false, p: new THREE.Vector3(), q: new THREE.Vector3(), tail: points(9) }));
    A.ribbons.forEach((r) => r.dress(A.L, 0, 3, 0.5, A.k * 0.6)); this.reset();
  }
  reset() { for (const b of this.b) { b.on = false; this.mesh.setMatrixAt(b.i, _M.makeScale(0, 0, 0)); this.A.ribbons[b.i].free(); } this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = false; this.out = 0; }
  get busy() { return this.out > 0; } // nobody leaves again until everybody is back and wound
  fire(t) { this.said = false; this.out = 5; this.mesh.visible = true; for (const b of this.b) { b.on = true; b.t = -b.i * 0.055; b.home = false; b.target = t; b.ang = (b.i / 5) * TAU + Math.random() * 0.8; b.amp = 1.1 + Math.random() * 1.3; b.jit = Math.random() * 9; b.T = 0; b.fresh = true; } }
  // the hole it lives behind
  hole(b, out) { const a = 0.785 + (b.i - 1) * 1.571, r = b.i ? 0.03 : 0; this.A.rig.head.localToWorld(out.set(Math.cos(a) * r, Math.sin(a) * r, 0.15)); return out; }
  update(dt) {
    const A = this.A, G = A.G; A.rig.parts.spin.rotation.x += dt * (this.out ? 9 : 0.5 + (A.charge < 1 ? 5 : 0)); if (!this.out) return; const cam = G.camera.position, W = A.w;
    for (const b of this.b) {
      if (!b.on) continue; b.t += dt; if (b.t < 0) continue; this.hole(b, _m);
      if (!b.home && !A.at(b.target, _q)) { b.home = true; b.t = 0; b.far = b.p.distanceTo(_m); if (b.fresh) { this.dock(b); continue; } } // whoever it was is gone: turn round
      if (!b.home) { // out: always a little sideways of where you would look for it
        const d = _m.distanceTo(_q); if (!b.T) b.T = clamp(d / 40, 0.42, 1.7); const u = Math.min(1, b.t / b.T), k = Math.sin(u * 3.1416), e = u * u * 0.45 + u * 0.55; this.path(b, _m, _q, e, k, u, d); b.fresh = false;
        if (u >= 1) { this.sting(b, _q); if (!b.on) continue; b.home = true; b.t = 0; b.T = clamp(d / 34, 0.5, 1.6); }
      } else { if (!b.T) b.T = 0.8; const u = Math.min(1, b.t / b.T); if (b.t === 0 || !b.from) b.from = b.p.clone().sub(_m); // home: slower, higher, the long way round
        _q.copy(_m).add(b.from); this.path(b, _q, _m, smooth(u), Math.sin(u * 3.1416) * 1.25, u, b.from.length()); if (u >= 1) { this.dock(b); continue; } }
      // nose along the way it moves against the bike, wings a blur
      _d.subVectors(b.p, b.q); const v = G.player.speed * dt, h = G.player.heading; _d.x -= Math.sin(h) * v * 0.8; _d.z -= Math.cos(h) * v * 0.8; if (_d.lengthSq() > 1e-7) { _d.normalize(); _Q.setFromEuler(_E.set(-Math.asin(clamp(_d.y, -1, 1)), Math.atan2(_d.x, _d.z), Math.sin(b.t * 97 + b.jit) * 0.55, 'YXZ')); }
      const s = 0.8 + clamp(b.p.distanceTo(cam) * 0.045, 0, 1.7); _M.compose(b.p, _Q, _S.setScalar(s)); this.mesh.setMatrixAt(b.i, _M); // a real one would vanish past the front wheel
      const tail = b.tail; if (b.n === 0) for (const p of tail) { p[0] = b.p.x; p[1] = b.p.y; p[2] = b.p.z; } b.n = 1; const vx = Math.sin(h) * v * 0.72, vz = Math.cos(h) * v * 0.72; for (let i = 0; i < tail.length - 1; i++) { const p = tail[i], n = tail[i + 1]; p[0] = n[0] + vx; p[1] = n[1]; p[2] = n[2] + vz; } const e = tail[tail.length - 1]; e[0] = b.p.x; e[1] = b.p.y; e[2] = b.p.z;
      for (let i = 0; i < tail.length; i++) { const f = i / (tail.length - 1); tail[i][3] = 0.028 * s * f * 0.6; tail[i][4] = f * f * 0.75; tail[i][5] = i * 0.3; } A.ribbons[b.i].draw(tail, cam, A.now); b.q.copy(b.p);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  path(b, from, to, e, k, u, d) {
    const h = this.A.G.player.heading, w = b.amp * k * clamp(d / 16, 0.4, 1.5), j = 0.16 * Math.min(1, k * 3), x = Math.cos(b.ang + u * 2.2) * w + Math.sin(b.t * 31 + b.jit) * j, y = (Math.sin(b.ang + u * 2.2) * 0.5 + 0.42) * w + Math.sin(b.t * 41 + b.jit * 2) * j;
    if (b.t <= 0.02 || b.fresh) b.n = 0; b.p.lerpVectors(from, to, e); b.p.x += Math.cos(h) * x; b.p.z -= Math.sin(h) * x; b.p.y += y;
  }
  sting(b, p) {
    const A = this.A, G = A.G, t = b.target, first = !this.said, near = clamp(1.1 - p.distanceTo(G.eye.ear) / 80, 0.2, 1); this.said = true;
    if (t.kind === 'rider') { const flesh = A._rider(t.o, A.w.dmg, A.w.stun, p, { flesh: 0.965, plate: 0.991, quiet: !first, count: first || !this.paid }); if (first) this.paid = false; if (flesh) this.paid = true; } else G.hitMachine(t.kind, t.o, A.w.machine, p, false);
    G.audio.bikeGun('bees', true, near * 0.8); A._throw(p, _d.set(0, 0.4, 0), 5, 5, 1); if (Math.random() < 0.22) { A._throw(p, _d.set(0, 1, 0), 9, 4, 0.8); this.gone(b); } b.from = null; // most of them come back
  }
  gone(b) { b.on = false; this.out--; this.mesh.setMatrixAt(b.i, _M.makeScale(0, 0, 0)); this.A.ribbons[b.i].free(); if (!this.out) this.mesh.visible = false; }
  dock(b) { b.from = null; this.A.kick = Math.max(this.A.kick, 0.12); this.gone(b); }
}

// ---- GOOD NEIGHBOUR -------------------------------------------------------------
class Mirror {
  static ribbons = 3;
  constructor(A) { this.A = A; this.pts = [points(14), points(14), points(8)]; const [c, h, s] = A.ribbons; c.dress(A.L, 0, 7, 1.3, A.k); h.dress(A.L, 0.25, 9, 0, A.k * 0.22); h.haze(true); s.dress(A.L, 0.2, 9, 0, A.k * 0.13); this.sun = A.G.track.world?.sky?.sunDir?.clone() || new THREE.Vector3(0.4, 0.8, 0.3); this.reset(); }
  reset() { this.ray = null; for (const r of this.A.ribbons) r.free(); }
  get wide() { return true; } // on its arm it can look round and nearly straight up
  ready(t) { return this.A.charge >= (t.fly ? 0.55 : 1) && !this.ray; } // it keeps something back for what flies
  // does this thing pass close to the rider in the next moments?
  threat(p, v, from) {
    const P = this.A.G.player, h = P.heading, rx = p.x - P.x, ry = p.y - P.y - 0.8, rz = p.z - P.z, d = Math.hypot(rx, ry, rz); if (d > this.A.w.range + 25 || d < from) return 0;
    const wx = v.x - Math.sin(h) * P.speed, wy = v.y, wz = v.z - Math.cos(h) * P.speed, w2 = wx * wx + wy * wy + wz * wz, tc = -(rx * wx + ry * wy + rz * wz) / Math.max(1, w2); if (tc < 0 || tc > 3.2) return 0;
    return Math.hypot(rx + wx * tc, ry + wy * tc, rz + wz * tc) < 9 ? 1000 - d : 0;
  }
  find() {
    const G = this.A.G; let best = null, k = 0; const see = (kind, o, p, v, from) => { const q = this.threat(p, v, from); if (q > k) { k = q; best = { kind, o, fly: true }; } };
    for (const r of G.launchers.rockets) see('rocket', r, r.pos, r.vel, 3.5); for (const r of G.birds.shots) if (r.life < 1.95) see('mini', r, r.pos, r.vel, 3); for (const n of G.drones.nades) see('nade', n, n.pos, n.vel, 3);
    if (best) return best;
    for (const d of G.drones.list) if (!d.dead) { const q = _q.copy(d.mesh.position), P = G.player, e = Math.hypot(q.x - P.x, q.y - P.y, q.z - P.z); if (e < this.A.w.range && 900 - e > k) { k = 900 - e; best = { kind: 'drone', o: d }; } }
    return best;
  }
  fire(t) { this.ray = { t: 0, T: t.fly ? 0.34 : 0.5, target: t, end: this.A.at(t, new THREE.Vector3()), done: false }; this.A.charge = t.kind === 'rider' ? 0.3 : 0; if (t.kind === 'rider') this.land(); }
  update(dt) {
    const A = this.A, R = this.ray; if (!R) return; R.t += dt; if (R.t >= R.T) { this.ray = null; for (const r of A.ribbons) r.free(); return; }
    if (A.at(R.target, _q)) R.end.copy(_q); if (!R.done && R.target.kind !== 'rider' && R.t > 0.13) this.land(); // it has to look for a moment
    const cam = A.G.camera.position, u = R.t / R.T, f = Math.min(1, R.t / 0.03) * Math.min(1, (1 - u) * 2.4) * (0.93 + 0.07 * Math.sin(A.now * 61)); A.rig.muzzle.getWorldPosition(_m); _d.subVectors(R.end, _m);
    for (const [i, w] of [[0, 0.02], [1, 0.2]]) { const P = this.pts[i]; for (let j = 0; j < P.length; j++) { const g = j / (P.length - 1), x = _m.x + _d.x * g, y = _m.y + _d.y * g, z = _m.z + _d.z * g, p = P[j]; p[0] = x; p[1] = y; p[2] = z; p[3] = w * (i ? 0.5 + g : 1) * (1 + 0.05 * Math.hypot(x - cam.x, y - cam.y, z - cam.z)); p[4] = i ? f * (0.25 + 0.75 * Math.min(1, g * 1.5)) : f; p[5] = g * 3; } A.ribbons[i].draw(P, cam, A.now); }
    { const P = this.pts[2], day = !A.G.trackDef.night && !A.G.track.isInTunnel(A.G.player.info.s); for (let j = 0; j < P.length; j++) { const g = j / (P.length - 1), p = P[j]; p[0] = _m.x + this.sun.x * 26 * g; p[1] = _m.y + this.sun.y * 26 * g; p[2] = _m.z + this.sun.z * 26 * g; p[3] = 0.11 + 0.1 * g; p[4] = f * (1 - g) * 0.8; p[5] = g * 4; } if (day) A.ribbons[2].draw(P, cam, A.now); } // where it gets it from
    A.spark.show(_m, 0.22, f * 1.1, A.now, 0.1); if (Math.random() < dt * 45) A._throw(R.end, _c.copy(_d).normalize().negate(), 1, 5, 0.8);
  }
  land() {
    const A = this.A, G = A.G, R = this.ray, { kind, o } = R.target, p = R.end; R.done = true;
    if (kind === 'rocket') { G.interceptRocket(o); return; }
    if (kind === 'mini') { G.birds.kill(o); G.boomFx.spawn(p, 0.25, true); G.sparks.burst(p, 14, 8); G.audio.explosion(p, 0.28, 'air'); return; }
    if (kind === 'nade') { const i = G.drones.nades.indexOf(o); if (i >= 0) { G.drones.nades.splice(i, 1); G.scene.remove(o.mesh); G.boomFx.spawn(p, 0.35, true); G.sparks.burst(p, 22, 9); G.audio.explosion(p, 0.4, 'air'); G.statIntercepts++; } return; }
    A.splash(p, 0.7); if (kind !== 'rider') { G.hitMachine(kind, o, kind === 'drone' ? A.w.machine : A.w.machine * 0.4, p, false); return; }
    A._rider(o, A.w.dmg, A.w.stun, p, { flesh: 0.95, plate: 0.985 }); G.audio.bikeGun('mirror', true, clamp(1.1 - p.distanceTo(G.eye.ear) / 80, 0.2, 1));
    const c = G.combat[G.ais.indexOf(o)]; if (c) { if (c.target) { c.target = null; o.aiming = false; c.hideT = 0.3; } c.cd = Math.max(c.cd, 1.8); } if (!(o.slipT > 0)) { o.slipT = 0.45; o.slipSide = Math.sign(o.lateral) || 1; } // cannot see: loses the aim, and rides wide for a moment
  }
}

// ---- LONG HANDSHAKE ----------------------------------------------------------------
// whoever has been held or parked is left alone for this long afterwards: nobody is taken out of a race in instalments
const SPARE = 7;
const spared = (A, a) => (a.spareT || 0) > A.G.raceT;

class Thread {
  static ribbons = 3;
  constructor(A) { this.A = A; this.pts = [points(26), points(26), points(18)]; this.wind = 0; this.turn = 0; this.end = new THREE.Vector3(); A.ribbons.forEach((r, i) => r.dress(A.L, i ? 0.35 : 0.15, i ? 2 : 1.4, i ? 0.55 : 1, A.k * (A.G.trackDef.night ? 0.32 : 0.8) * (i ? 0.7 : 1))); this.reset(); }
  reset() { this.h = null; for (const r of this.A.ribbons) r.free(); }
  skip(a) { return spared(this.A, a); }
  get busy() { return !!this.h; }
  fire(t) { const A = this.A; this.h = { t: 0, target: t, held: false, off: 0, seed: Math.random() * 9 }; this.turn = 1; A.rig.muzzle.getWorldPosition(this.end); }
  // where it has hold of them: the back of the seat
  grip(t, out) { if (t.kind !== 'rider') return this.A.at(t, out); const o = t.o; if (o.eliminated || o.finishTime != null) return null; const p = o.pose(); return out.set(p.x - Math.sin(p.heading) * 0.75, p.y + 0.82, p.z - Math.cos(p.heading) * 0.75); }
  update(dt) {
    const A = this.A, G = A.G, P = G.player, H = this.h, S = A.rig.parts.spin; this.wind += ((H ? (H.off ? -7 : H.held ? 2.2 : 34) : 0.35) - this.wind) * Math.min(1, dt * 9); S.rotation.z += this.wind * dt; if (!H) return;
    H.t += dt; A.rig.muzzle.getWorldPosition(_m); const at = this.grip(H.target, _q), rider = H.target.kind === 'rider';
    if (!H.off) {
      if (!at) H.off = 1e-4; else if (!H.held) { const u = Math.min(1, H.t / 0.2); this.end.lerpVectors(_m, _q, u); if (u >= 1) { H.held = true; H.t = 0; this.take(H, _q); if (!rider) H.off = 1e-4; } } else {
        this.end.copy(_q); const o = H.target.o, d = _m.distanceTo(_q), ds = o.s - P.info.s;
        if (H.t >= A.w.hold || ds < 2.5 || d > A.w.range + 22 || P.crashed || G.playerDowned || o.fall) { H.off = 1e-4; A.kick = 0.5; }
        else { // they pay for it, you are pulled along: never past what the bike can do by itself
          if (o.speed > 15) o.speed -= 2.6 * dt; o.throttleRamp = Math.min(o.throttleRamp, 0.6); o.spareT = G.raceT + SPARE; if (!P.airborne && P.speed > 5 && P.speed < P.spec.topSpeed * 0.97 && G.input.state.throttle > 0.3 && !(G.input.state.brake > 0.1)) P.speed = Math.min(P.spec.topSpeed * 0.97, P.speed + 3.2 * dt); o.hitReactT = Math.max(o.hitReactT || 0, 0.15);
        } }
    } else { H.off += dt; if (H.off > 0.42) { this.reset(); return; } }
    const cam = G.camera.position, gone = H.off ? smooth(clamp(H.off / 0.42, 0, 1)) : 0; if (H.off) { this.end.lerp(_m, 1 - Math.exp(-dt * 5)); this.end.y -= dt * 2.4 * (1 - gone); } // lets go, and winds itself in
    _d.subVectors(this.end, _m); const d = _d.length(), h = Math.atan2(_d.x, _d.z), sag = (H.held && !H.off ? 0.032 : 0.055) * d * (1 + 1.6 * Math.exp(-H.t * 7) * Math.cos(H.t * 26)), live = 1 - gone;
    for (let k = 0; k < 2; k++) { const L = this.pts[k]; for (let j = 0; j < L.length; j++) { const g = j / (L.length - 1), mid = 4 * g * (1 - g), a = g * d * 0.85 - A.now * 3.1 + k * 3.1416 + H.seed, tw = (k ? 0.055 : 0.012) * Math.min(1, mid * 3), sway = Math.sin(g * 5 - A.now * 6.3 + H.seed) * 0.05 * mid + (H.held ? 0 : Math.sin(g * 9 - A.now * 31) * 0.16 * mid), p = L[j], pulse = Math.pow(Math.max(0, Math.sin(g * d * 0.33 - A.now * 5.2)), 10); // something goes along it, slowly, towards you
        p[0] = _m.x + _d.x * g + Math.cos(h) * (Math.cos(a) * tw + sway); p[1] = _m.y + _d.y * g - sag * mid + Math.sin(a) * tw; p[2] = _m.z + _d.z * g - Math.sin(h) * (Math.cos(a) * tw + sway); const far = 1 + 0.045 * Math.hypot(p[0] - cam.x, p[1] - cam.y, p[2] - cam.z); p[3] = ((k ? 0.011 : 0.02) + (k ? 0 : 0.022 * pulse)) * far; p[4] = live * (0.85 + 0.5 * pulse); p[5] = g * d * 0.7; } A.ribbons[k].draw(L, cam, 0); }
    { const L = this.pts[2]; if (!H.held || H.off || !rider) A.ribbons[2].mesh.visible = false; else { const e = this.end, r = 0.46; for (let j = 0; j < L.length; j++) { const g = j / (L.length - 1), a = g * TAU * 1.6 + H.seed, p = L[j]; p[0] = e.x + Math.cos(a) * r * (0.55 + 0.45 * Math.sin(g * 3)); p[1] = e.y + 0.05 + (g - 0.35) * 0.75 + Math.sin(a * 2) * 0.05; p[2] = e.z + Math.sin(a) * r * 0.7 + 0.35 * Math.cos(h) * g; p[3] = 0.022 * (1 - g * 0.6) * (1 + 0.045 * Math.hypot(e.x - cam.x, e.z - cam.z)); p[4] = live * Math.min(1, H.t * 5 - g * 1.2); p[5] = g * 3; } for (const p of L) p[4] = Math.max(0, p[4]); A.ribbons[2].draw(L, cam, 0); } } // round their waist
  }
  take(H, p) {
    const A = this.A, G = A.G, t = H.target; G.audio.bikeGun('thread', true, clamp(1.15 - p.distanceTo(G.eye.ear) / 80, 0.25, 1)); A._throw(p, _d.set(0, 0.6, 0), 8, 2.5, 1);
    if (t.kind !== 'rider') { G.hitMachine(t.kind, t.o, A.w.machine, p, false); return; } A._rider(t.o, A.w.dmg, A.w.stun, p, { flesh: 0.97, plate: 0.985 });
  }
}

// ---- THE VALET --------------------------------------------------------------------------
class Valet {
  static ribbons = 0;
  constructor(A) {
    this.A = A; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#1f6f5c'; x.beginPath(); x.roundRect(3, 3, 58, 58, 13); x.fill(); x.lineWidth = 4; x.strokeStyle = '#e8f2ec'; x.stroke(); x.fillStyle = '#e8f2ec'; x.font = '700 44px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('P', 33, 35);
    this.sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(1, 1, 1).multiplyScalar(A.k * 0.8), transparent: true, depthWrite: false, fog: false })); this.sign.renderOrder = 9; A.G.scene.add(this.sign);
    this.lamps = [0, 1].map(() => A.orbs.pop()); for (const o of this.lamps) { o.held = true; o.dress({ glow: [1.9, 0.7, 0.06], core: [4.6, 2.2, 0.4] }, A.k); } this.reset();
  }
  skip(a) { return spared(this.A, a); }
  reset() { this.job = null; this.sign.visible = false; for (const o of this.lamps) o.mesh.visible = false; }
  get busy() { return !!this.job; }
  fire(t) {
    const A = this.A, G = A.G; A.at(t, _q); if (t.kind !== 'rider') { G.hitMachine(t.kind, t.o, A.w.machine, _q, false); A.splash(_q, 0.6); return; } // no word for "park" in a tanker, but something in it trips
    const o = t.o; o.mineT = G.raceT; o.spareT = G.raceT + A.w.hold + SPARE; G.statBikeHits++; this.job = { o, t: 0, side: Math.sign(o.lateral) || 1, v: o.speed }; G.audio.bikeGun('valet', true, clamp(1.1 - _q.distanceTo(G.camera.position) / 90, 0.3, 1));
  }
  update(dt) {
    const J = this.job; if (!J) return; const A = this.A, G = A.G, o = J.o; J.t += dt; if (o.eliminated || o.finishTime != null || o.fall || J.t > A.w.hold + 0.25) { this.reset(); return; }
    const p = o.pose(), on = J.t < A.w.hold;
    if (on && !(o.stunTimer > 0)) { // it brakes the way a careful person would, and it signals first
      o.slipT = Math.max(o.slipT, 0.1); o.slipSide = J.side; if (J.t > 0.2) { o.throttleRamp = 0; if (o.speed > 13) o.speed = Math.max(13, o.speed - 2.8 * dt); } const c = G.combat[G.ais.indexOf(o)]; if (c?.target) { c.target = null; o.aiming = false; c.hideT = 0.2; } } // both hands on a bike that has its own ideas
    const lit = J.t % 0.42 < 0.24 ? 1 : 0, s = Math.sin(p.heading), c = Math.cos(p.heading), d = Math.hypot(p.x - G.camera.position.x, p.z - G.camera.position.z), r = 0.2 + 0.011 * d;
    this.lamps.forEach((l, i) => { const z = i ? 0.55 : -0.8; _a.set(p.x + c * J.side * 0.3 + s * z, p.y + 0.82, p.z - s * J.side * 0.3 + c * z); l.show(_a, r, lit, A.now, 0); });
    this.sign.visible = true; this.sign.position.set(p.x, p.y + 2.25, p.z); this.sign.scale.setScalar((0.42 + d * 0.011) * smooth(clamp(J.t * 6, 0, 1))); this.sign.material.opacity = on ? 0.92 : 0.92 * clamp(1 - (J.t - A.w.hold) * 4, 0, 1);
  }
}

// ---- ASK ABOVE -----------------------------------------------------------------------------
const MARK = `float d=length(vU), a=atan(vU.y,vU.x); float w=fwidth(d)*1.3+.012; float r=mix(1.35,.62,uT); float ring=smoothstep(w+.018,.018,abs(d-r*.7));
  float seg=step(.22,fract(a/6.2832*4.+uT*.35)); float in1=smoothstep(w+.008,.008,abs(d-.17)); float ca=min(abs(vU.x),abs(vU.y)); float tick=smoothstep(w+.012,.012,ca)*step(r*.7,d)*step(d,r*.7+.17); float fill=smoothstep(r*.7,0.,d)*.10*uT;
  float k=clamp(ring*seg+tick+in1*uT+fill,0.,1.)*uK*smoothstep(1.,.93,d); gl_FragColor=vec4(uC*k,k*.8);`;
class Above {
  static ribbons = 2;
  constructor(A) { this.A = A; this.mark = new Decal(A.G.scene, MARK, 5); this.mark.mat.uniforms.uC.value.set(0.75, 1.05, 1.5).multiplyScalar(A.k * 1.25); this.pts = [points(14), points(14)]; const [c, h] = A.ribbons; c.dress(A.L, 0, 5, 1.4, A.k); h.dress(A.L, 0.3, 9, 0, A.k * 0.5); this.p = new THREE.Vector3(); this.reset(); }
  reset() { this.job = null; this.mark.mesh.visible = false; this.fl = 0; for (const r of this.A.ribbons) r.free(); }
  get busy() { return !!this.job; }
  // it can only help where it can see: not under a roof, and not on your own head
  ready(t) { const T = this.A.G.track, s = t.o.s ?? this.A.G.player.info.s, P = this.A.G.player; if (T.isInTunnel(P.info.s) || T.isInTunnel(s) || T.isInTunnel(s + (t.o.speed || 0) * 1.1 + 6)) return false; this.A.at(t, _q); return Math.hypot(_q.x - P.x, _q.z - P.z) > 13; }
  fire(t) { const o = t.o; this.job = { t: 0, T: 1.05, target: t, s: o.s, lat: o.lateral ?? 0, v: o.speed }; this.A.at(t, this.p); }
  update(dt) {
    const A = this.A, G = A.G, T = G.track, J = this.job, cam = G.camera.position;
    if (this.fl > 0) { this.fl -= dt; const u = clamp(this.fl / 0.34, 0, 1); if (u <= 0) for (const r of A.ribbons) r.free(); else for (const [i, w] of [[0, 0.055], [1, 0.5]]) { const L = this.pts[i], f = i ? u * u * 0.8 : Math.min(1, u * 1.9 - 0.7); for (let j = 0; j < L.length; j++) { const g = j / (L.length - 1), p = L[j], y = Math.pow(g, 2.2) * 150; p[0] = this.p.x; p[1] = this.p.y + y; p[2] = this.p.z; p[3] = w * (1 + 0.03 * Math.hypot(this.p.x - cam.x, y, this.p.z - cam.z)); p[4] = Math.max(0, f) * (1 - g * 0.55); p[5] = y * 0.4; } A.ribbons[i].draw(L, cam, A.now * 3); } }
    if (!J) return; J.t += dt; const o = J.target.o, rider = J.target.kind === 'rider' || J.target.kind === 'tanker', live = A.at(J.target, _q), U = this.mark.mat.uniforms;
    if (rider) { // it answers for where they were going when you asked: brake, or turn, and it is wrong
      if (live && J.t < 0.3) { J.s = o.s; J.lat = o.lateral; J.v = o.speed; J.lv = clamp(o.latVel || 0, -2, 2); } else { J.s += J.v * dt; J.lat += (J.lv || 0) * dt * 0.5; }
      const lim = T.halfWidth + 1; J.lat = clamp(J.lat, -lim, lim); J.s = Math.min(J.s, T.length - 6); this.mark.lay(T, J.s, J.lat, A.w.blast * 0.8); const m = T.interpAt(J.s); this.p.set(m.x + m.nx * J.lat, T.heightAt(J.s), m.z + m.nz * J.lat);
    } else if (live) { this.p.copy(_q); this.mark.flat(this.p, A.w.blast * 0.8); }
    this.mark.mesh.visible = true; const u = clamp(J.t / J.T, 0, 1); U.uT.value = u; U.uK.value = Math.min(1, J.t * 8) * (u > 0.72 ? 0.55 + 0.45 * Math.sign(Math.sin(J.t * 55)) : 1);
    if (J.t >= J.T) { this.job = null; this.mark.mesh.visible = false; if (rider || live) this.land(J, rider); }
  }
  land(J, rider) {
    const A = this.A, G = A.G, W = A.w, p = this.p, dp = Math.hypot(p.x - G.player.x, p.z - G.player.z), near = clamp(1.25 - dp / 110, 0.25, 1); this.fl = 0.34; G.audio.bikeGun('above', true, near); _a.set(p.x, p.y + 0.4, p.z); A.splash(_a, 1.9);
    G.fx.rippleAt?.(_a, G.camera, 0.55); G.shake = Math.max(G.shake, clamp(0.75 - dp / 60, 0.08, 0.6)); G.sparks.burst(_a, 26, 12);
    if (rider) { G.stamps.stamp(p.x, p.y, p.z, 1.5); this.ring(p); for (const b of G.barrels) if (b.alive && Math.hypot(b.x - p.x, b.z - p.z) < W.blast) G.barrelChain.push({ b, t: 0.1 }); }
    for (const a of G.ais) { if (a.eliminated || a.fall || !foe(a)) continue; const q = a.pose(), d = Math.hypot(q.x - p.x, q.z - p.z); if (d > W.blast || Math.abs(q.y - p.y) > 4) continue; const k = d < 1.8 ? 1 : 1 - 0.65 * ((d - 1.8) / (W.blast - 1.8)); _b.set(q.x, q.y + 0.9, q.z); A._rider(a, W.dmg * k, W.stun * k, _b, { flesh: 1 - 0.2 * k, plate: 1 - 0.06 * k }); a.hitV += Math.sign(a.lateral - J.lat || 1) * 2.2 * k; }
    const t = J.target; if (t.kind !== 'rider' && t.o.hp > 0 && (t.kind !== 'tanker' || Math.hypot(t.o.mesh.position.x - p.x, t.o.mesh.position.z - p.z) < W.blast + 1.5)) G.hitMachine(J.target.kind, J.target.o, W.machine, p, false);
  }
  // the road answers: dust goes out along the ground, none of it up
  ring(p) {
    const D = this.A.G.dust.p, S = this.A.G.smoke; for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU + Math.random() * 0.2, v = 5 + Math.random() * 8; D._emit(p.x + Math.cos(a) * 0.6, p.y + 0.2, p.z + Math.sin(a) * 0.6, Math.cos(a) * v, 0.35 + Math.random() * 0.5, Math.sin(a) * v, 0.9 + Math.random() * 0.8, 1.3 + Math.random() * 1.1, 1, 2); }
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + Math.random() * 0.4, v = 3 + Math.random() * 6; S._emit(p.x + Math.cos(a) * 0.9, p.y + 0.35, p.z + Math.sin(a) * 0.9, Math.cos(a) * v, 0.5 + Math.random() * 0.5, Math.sin(a) * v, 1 + Math.random() * 0.7, 2.8 + Math.random() * 1.8, 1, 2); }
  }
}

export const SOUTH = { bees: Bees, mirror: Mirror, thread: Thread, valet: Valet, above: Above, ...BITO };
