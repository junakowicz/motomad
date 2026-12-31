// ---------------------------------------------------------------------------
// Somebody whose legs do not carry them any more. The loose joints of the races
// (Ragdoll, rider.js), with what a spine, a hip and a knee will not do, because
// here people go down slowly and close by: nobody folds over backwards, nobody's
// chest looks the other way from their hips, no knee bends to the front, and arms and
// legs come to lie on somebody or next to them, not in them (solid.js).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { Ragdoll, limb } from '../rider.js';
import { Solid } from '../solid.js';

const V = () => new THREE.Vector3(), U = V(), H = V(), S = V(), F = V(), D = V(), M = V(), T = V(), W = V(), TOP = ['neck_01', 'head', 'upperarm_l', 'upperarm_r'];
export const TWIST = 0.6, BACK = 0.38, SIDEWAYS = 0.6, FOLD = 1.6; // as far as they go, in radians
const LEGS = [['thigh_l', 'calf_l', 'foot_l'], ['thigh_r', 'calf_r', 'foot_r']], o = { d: 0, n: V(), i: 0, j: 0, u: 0, v: 0 }, T0 = V(), W0 = V(), X0 = V(), X1 = V(), X2 = V(), I3 = new THREE.Matrix3(), BACK_IN = ['l', 'r'].flatMap((s) => [[`lowerarm_${s}`, 0.3], [`hand_${s}`, 0.5], [`calf_${s}`, 0.4], [`foot_${s}`, 0.4]]);
export class Limp extends Ragdoll {
  constructor(r, vel, spin, more) { // more: what every joint had in it already, m/s
    super(r, vel, spin); this.age = 0; this.calm = 0.85; this.body = r.solid ||= new Solid(r); if (!more) return; for (const [a, b] of [['upperarm_l', 'upperarm_r'], ['thigh_l', 'thigh_r']]) if (more[a] && more[b]) { T.addVectors(more[a], more[b]).multiplyScalar(0.5); more[a].lerp(T, 0.82); more[b].lerp(T, 0.82); } // muscles stopped the most of the turning up to now
    for (const n in this.o) if (more[n]) { const l = more[n].length(); if (l > 0.01) this.o[n].addScaledVector(more[n], (-1.9 * Math.tanh(l / 1.9)) / l / 120); }
  }
  tick(h, ground) {
    this.age += h; super.tick(h, ground); // what puts a joint right makes it faster by a little, which is as it should be on the way down. On the ground it is not: there they come to rest
    const P = this.p, O = this.o, down = Math.max(0, Math.min(1, (this.age - 0.35) / 0.5)) * Math.max(0, Math.min(1, (0.55 - Math.max(P.pelvis.y - ground(P.pelvis.x, P.pelvis.z), 0.6 * (P.neck_01.y - ground(P.neck_01.x, P.neck_01.z)))) / 0.2)), most = Math.min(5.5, 2.4 + 9.81 * this.age) * h * (1 - 0.6 * down); this.calm = 0.85 + 0.15 * down; // nothing goes faster than falling makes it: joints that sit too close together at the start would throw them about
    this.within(() => { for (let i = 0; i < 2; i++) { this.joints(); this.legs(); } for (const n in P) { const p = P[n], o = O[n], l = T.subVectors(p, o).length(); if (l > most) o.copy(p).addScaledVector(T, -most / l); } });
    for (const n in P) { const p = P[n], g = ground(p.x, p.z) + 0.05; if (p.y < g) p.y = g; if (down) O[n].lerp(p, 0.035 * down); }
  }
  // whatever is done in here, one part of them does to another: all of them together stay where they are, neither turned nor faster. Otherwise the dead crawl, and spin
  within(fn) {
    const L = this.all ||= Object.keys(this.p).map((n) => ({ p: this.p[n], o: this.o[n], p0: V(), o0: V(), r: V() })), n = L.length, c = T0.set(0, 0, 0); for (const q of L) { q.p0.copy(q.p); q.o0.copy(q.o); c.addScaledVector(q.p, 1 / n); }
    let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0; for (const { p, r } of L) { r.subVectors(p, c); xx += r.y * r.y + r.z * r.z; yy += r.x * r.x + r.z * r.z; zz += r.x * r.x + r.y * r.y; xy -= r.x * r.y; xz -= r.x * r.z; yz -= r.y * r.z; } I3.set(xx + 1e-5, xy, xz, xy, yy + 1e-5, yz, xz, yz, zz + 1e-5).invert(); fn();
    for (const [k, k0] of [['p', 'p0'], ['o', 'o0']]) { W0.set(0, 0, 0); X0.set(0, 0, 0); for (const q of L) { X1.subVectors(q[k], q[k0]); W0.addScaledVector(X1, 1 / n); X0.add(X2.crossVectors(q.r, X1)); } X0.applyMatrix3(I3); for (const q of L) q[k].sub(W0).sub(X1.crossVectors(X0, q.r)); }
  }
  // which way the knees go: where the joints have them, to the front as knees do, and never into the ground
  knees() {
    const P = this.p, r = this.r, B = r.bones; F.set(0, 0, 1).applyQuaternion(B.pelvis.quaternion);
    for (const s of ['l', 'r']) {
      const g = r.bind[`g${s}`], A = X0.copy(P[`thigh_${s}`]), E = X1.copy(P[`foot_${s}`]); D.subVectors(E, A).normalize();
      H.copy(F).addScaledVector(D, -F.dot(D)); if (H.lengthSq() < 0.01) H.set(0, 1, 0).addScaledVector(D, -D.y); H.normalize(); S.subVectors(P[`calf_${s}`], A); S.addScaledVector(D, -S.dot(D)); const w = S.dot(H); if (w < 0) S.addScaledVector(H, -w); S.addScaledVector(H, Math.max(0, 0.05 - S.length())); S.normalize(); U.subVectors(P.thigh_l, P.thigh_r); if (s === 'r') U.negate(); this.body.knee(A, E, S, g, U); limb(r, `thigh_${s}`, `calf_${s}`, g, A, E, S, M, T); const Q = B[`foot_${s}`]; Q.position.copy(T); Q.quaternion.copy(B[`calf_${s}`].quaternion);
    }
  }
  step(dt, ground) {
    if (this.quiet > 0.4) return; const p = this.p.pelvis, q = this.p.neck_01, x = p.x + q.x, y = p.y + q.y, z = p.z + q.z; super.step(dt, ground); if (dt > 0) { const v = Math.hypot(p.x + q.x - x, p.y + q.y - y, p.z + q.z - z) / 2 / dt; this.quiet = this.calm > 0.999 && v < 0.16 ? (this.quiet || 0) + dt : 0; const k = 0.4 * Math.max(0, Math.min(1, (this.age - 0.8) / 0.7)) * Math.max(0, (this.calm - 0.85) / 0.15); if (k > 0) for (const n in this.p) { const P = this.p[n], O = this.o[n]; O.x += (P.x - O.x) * k; O.z += (P.z - O.z) * k; O.y += (P.y - O.y) * k * 0.4; } } /* the ground holds them */ /* come to rest: then they stay as they are */ this.settle(dt, ground); }
  legs() { // one against the other, where they touch
    const P = this.p, O = this.o, [a, b] = LEGS; if (this.body.legs([P[a[0]], P[a[1]], P[a[2]]], [P[b[0]], P[b[1]], P[b[2]]], o) < 0.001) return; const go = (L, i, u, k) => { for (const [n, w] of [[L[i], 1 - u], [L[i + 1], u]]) { T.copy(o.n).multiplyScalar(k * w * Math.min(o.d, 0.03)); P[n].add(T); O[n].addScaledVector(T, this.calm); } }; go(a, o.i, o.u, 0.5); go(b, o.j, o.v, -0.5);
  }
  // arms and legs, on the body as it lies there now. What they do goes back into the joints, so the next step starts from it
  settle(dt, ground) {
    const r = this.r, B = r.bones, S = this.body, P = this.p, O = this.o; S.floor = ground(B.pelvis.position.x, B.pelvis.position.z); this.knees(); S.settle(this.age < 0.06 ? 1 : dt * (this.quiet ? 0.3 : 1), r.bind, r.gun?.group?.visible ? r.muzzle.position.z : 0); S.floor = 0;
    this.within(() => { for (const [n, k] of BACK_IN) { T.subVectors(B[n].position, P[n]).multiplyScalar(k); if (T.lengthSq() > 0.0025) T.setLength(0.05); P[n].add(T); O[n].addScaledVector(T, this.calm); } });
  }
  // a, b: moved apart by v, half each; and what they did up to now with them, so it does not turn into speed
  part(a, b, v, k = 1) { const P = this.p, O = this.o; P[a].addScaledVector(v, 0.5 * k); O[a].addScaledVector(v, 0.5 * this.calm * k); P[b].addScaledVector(v, -0.5 * k); O[b].addScaledVector(v, -0.5 * this.calm * k); }
  joints() {
    const P = this.p, O = this.o; M.addVectors(P.thigh_l, P.thigh_r).multiplyScalar(0.5); U.subVectors(P.neck_01, M).normalize(); H.subVectors(P.thigh_l, P.thigh_r); S.subVectors(P.upperarm_l, P.upperarm_r); const wh = H.length() || 1, ws = S.length() || 1;
    H.addScaledVector(U, -H.dot(U)).normalize(); S.addScaledVector(U, -S.dot(U)).normalize(); // the hips and the shoulders, seen from above the spine
    const a = Math.atan2(T.crossVectors(H, S).dot(U), H.dot(S)), over = Math.abs(a) - TWIST; if (over > 0) { const q = Math.sign(a) * Math.min(over, 0.5) * 0.5; W.crossVectors(U, S).multiplyScalar(-q * ws); this.part('upperarm_l', 'upperarm_r', W); W.crossVectors(U, H).multiplyScalar(q * wh); this.part('thigh_l', 'thigh_r', W); }
    F.crossVectors(H, U).normalize(); // where their front is
    for (const s of ['l', 'r']) {
      const A = P[`thigh_${s}`], K = P[`calf_${s}`], E = P[`foot_${s}`], out = s === 'l' ? 1 : -1; D.subVectors(K, A); const L = D.length() || 1; let f = D.dot(F) / L; 
      if (f < -Math.sin(BACK)) { const c = (-Math.sin(BACK) - f) * L * 0.5; T.copy(F).multiplyScalar(c * 0.6); K.add(T); O[`calf_${s}`].addScaledVector(T, this.calm); T.copy(F).multiplyScalar(c * 0.42); for (const n of TOP) { P[n].add(T); O[n].addScaledVector(T, this.calm); } } // bent over backwards
      const up = Math.atan2(D.dot(F), -D.dot(U)) - FOLD; if (up > 0 && up < 1.6) { const c = Math.min(up, 0.6) * L * 0.3; T.copy(F).multiplyScalar(-Math.cos(FOLD + up)).addScaledVector(U, -Math.sin(FOLD + up)).multiplyScalar(c); K.add(T); O[`calf_${s}`].addScaledVector(T, this.calm); T.multiplyScalar(-0.35); for (const n of TOP) { P[n].add(T); O[n].addScaledVector(T, this.calm); } } // and nobody lies there with their knees at their ears
      const o = D.dot(H) * out / L; if (o < -SIDEWAYS * 0.5) { T.copy(H).multiplyScalar(out * (-SIDEWAYS * 0.5 - o) * L * 0.4); K.add(T); O[`calf_${s}`].addScaledVector(T, this.calm); }
      // the knee: the shin goes to the back of the thigh, never to the front
      D.normalize(); T.crossVectors(H, D).negate(); W.subVectors(E, K); f = W.dot(T); if (f > 0.02) { T.multiplyScalar((0.02 - f) * 0.5); E.add(T); O[`foot_${s}`].addScaledVector(T, this.calm); T.multiplyScalar(-0.6); K.add(T); O[`calf_${s}`].addScaledVector(T, this.calm); }
    }
  }
}
