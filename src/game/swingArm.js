import * as THREE from 'three';
import { buildBlow, stepBlow } from './blowModels.js';
import { PUT } from './swing.js';

// ---------------------------------------------------------------------------
// The arm that swings (swing.js says when, this says how it looks). It is the right
// one, and the left hand stays on the bar. The thing comes off the side of the bike
// handle first, goes up behind the shoulder, comes down on whoever is there, is
// carried on by its own weight, and goes back. The shoulders turn into it a moment
// before the arm does, and the rider sits up to get round.
//
// Places are measured from the right shoulder in lengths of the arm: x left, y up, z
// forward. o: the hand, d: where the thing points, e: where the elbow goes, b: the
// shoulders [turn (+ left), lean (+ right), down over the tank]
// ---------------------------------------------------------------------------
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]), P = (o, d, e, b) => ({ o: V(o), d: V(d).normalize(), e: V(e), b });
const HIP = P([-0.2, -0.78, -0.16], [-0.1, -0.5, -0.86], [-0.45, -0.25, -0.86], [0, 0.03, -0.06]);
// how: [on the right: up, there, past it], [on the left: the same]
const WAYS = {
  arc: [[P([-0.4, 0.5, -0.24], [0.2, 0.52, -0.83], [-0.72, -0.6, -0.34], [0.24, -0.04, -0.14]), P([-0.9, -0.26, 0.28], [-0.88, 0.34, 0.33], [-0.15, -0.9, -0.4], [-0.44, 0.26, -0.06]), P([-0.66, -0.6, 0.4], [-0.62, -0.1, 0.78], [-0.5, -0.5, -0.7], [-0.3, 0.14, 0])],
    [P([-0.4, 0.54, -0.02], [-0.5, 0.56, -0.66], [-0.74, -0.6, -0.3], [-0.28, 0.05, -0.16]), P([0.8, -0.06, 0.58], [0.9, 0.36, 0.14], [-0.5, -0.8, 0.3], [0.72, -0.34, -0.1]), P([0.72, -0.2, 0.62], [0.96, 0, -0.22], [-0.5, -0.8, 0.3], [0.56, -0.26, -0.05])]],
  poke: [[P([-0.2, -0.26, -0.36], [-0.95, 0.04, 0.28], [0.1, -0.35, -0.95], [0.26, -0.04, -0.14]), P([-0.95, -0.02, 0.24], [-0.97, -0.05, 0.22], [-0.15, -0.9, -0.4], [-0.46, 0.28, -0.05]), P([-0.56, -0.24, 0.06], [-0.94, -0.06, 0.3], [0, -0.6, -0.8], [-0.12, 0.08, -0.04])],
    [P([-0.52, 0.02, 0.46], [0.95, 0.03, 0.3], [-0.95, -0.25, -0.1], [-0.3, 0.04, -0.16]), P([0.78, 0.04, 0.6], [0.97, -0.02, 0.2], [-0.5, -0.8, 0.3], [0.7, -0.34, -0.08]), P([-0.1, 0.04, 0.78], [0.94, 0, 0.34], [-0.85, -0.5, 0.1], [0.12, -0.06, -0.06])]],
  punch: [[P([-0.24, -0.06, -0.24], [-0.88, 0.08, 0.46], [0, -0.25, -0.95], [0.28, -0.05, -0.14]), P([-0.97, 0.04, 0.2], [-0.98, 0.02, 0.2], [-0.15, -0.9, -0.4], [-0.56, 0.34, -0.04]), P([-0.58, -0.18, 0.22], [-0.92, 0, 0.4], [-0.1, -0.8, -0.6], [-0.18, 0.1, -0.02])],
    [P([-0.46, 0.1, 0.34], [0.5, 0.05, 0.86], [-0.95, -0.2, -0.25], [-0.32, 0.05, -0.16]), P([0.84, 0.08, 0.52], [0.94, 0, 0.3], [-0.5, -0.8, 0.3], [0.8, -0.38, -0.06]), P([0.1, 0, 0.8], [0.72, 0, 0.7], [-0.8, -0.5, 0.15], [0.16, -0.08, -0.04])]],
};
WAYS.push = [[WAYS.poke[0][0], P([-0.9, -0.12, 0.3], [-0.96, -0.08, 0.28], [-0.2, -0.9, -0.4], [-0.38, 0.18, -0.04]), WAYS.poke[0][2]], [WAYS.poke[1][0], P([0.74, 0, 0.64], [0.97, -0.04, 0.22], [-0.5, -0.8, 0.3], [0.66, -0.32, -0.06]), WAYS.poke[1][2]]];
const TILT = { iron: 1.1, knife: 0.95, chain: 1.1, machete: 1.1, spear: 0.75, sledge: 1.2, prod: 0.75 }; // how far the handle lies across the fingers
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const gather = (x) => x ** 1.9, spend = (x) => 1 - (1 - x) ** 3.4; // faster and faster down onto it, and then the speed runs out
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

// from one direction to the other round the shoulder, not through it
function round(out, a, b, k) {
  const la = a.length(), lb = b.length(); _a.copy(a).divideScalar(la || 1); _b.copy(b).divideScalar(lb || 1); const w = Math.acos(clamp(_a.dot(_b), -1, 1));
  if (w < 1e-3) return out.copy(a).lerp(b, k); const s = Math.sin(w); return s < 1e-3 ? out.copy(a).lerp(b, k) : out.copy(_a).multiplyScalar(Math.sin((1 - k) * w) / s).addScaledVector(_b, Math.sin(k * w) / s).multiplyScalar(la + (lb - la) * k);
}
const turned = (k, yaw) => (yaw ? { o: k.o.clone().applyAxisAngle(UP, yaw), d: k.d.clone().applyAxisAngle(UP, yaw), e: k.e, b: k.b } : k);

export class SwingArm {
  constructor(pm) {
    this.pm = pm; const r = pm.rider, M = (this.mount = new THREE.Group()); M.position.copy(r.gunMount.position); M.quaternion.copy(r.gunMount.quaternion); M.visible = false; M.userData.double = M.userData.vox = true; // no part of the body: wounds and copies of it leave this out
    const G = r.suit.material.userData?.paint; this.grip = G?.uGrip || { value: 0 }; if (G?.uGrip) { G.uGripP.value.copy(r.J.hand_r).add(M.position); G.uGripQ.value.copy(M.quaternion); } // the fist (rider.js)
    r.bones.hand_r.add(M); this.b = null; this.over = 0; this.y = this.r = this.p = 0; this.now = null; r.blow = this.pose = { w: 0, o: new THREE.Vector3(), d: new THREE.Vector3(0, 0, 1), e: new THREE.Vector3(), tilt: 0 };
  }
  // the thing itself. Built once and kept, like the gun
  hold(id, lvl) {
    if (this.b?.id === id && this.b.lvl === lvl) return this.b; if (this.b) { this.b.group.removeFromParent(); this.b.parts.arm?.removeFromParent(); }
    const r = this.pm.rider, b = (this.b = buildBlow(id, this.pm.mat, lvl)); this.pose.tilt = TILT[id] || 0; b.group.rotation.x = -this.pose.tilt; this.mount.add(b.group);
    if (b.arm) { const J = r.J, A = b.parts.arm, z = _a.subVectors(J.lowerarm_r, J.hand_r).normalize(), x = _b.set(0, 1, 0).cross(z).normalize(), y = _c.crossVectors(z, x); A.position.subVectors(J.hand_r, J.lowerarm_r); A.quaternion.setFromRotationMatrix(_m.makeBasis(x, y, z)); A.userData.double = A.userData.vox = true; A.visible = false; r.bones.lowerarm_r.add(A); } // the cylinder on the forearm
    b.group.traverse((o) => { o.userData.double = o.userData.vox = true; }); return b;
  }
  hide() { this.mount.visible = false; this.grip.value = 0; if (this.b?.parts.arm && this.b.arm) this.b.parts.arm.visible = false; this.pose.w = 0; this.now = null; }
  // where everything is at the time t of this blow. lead: the shoulders are a little ahead of the hand
  at(sw, t, yaw, out) {
    const b = sw.b, W = WAYS[b.how], L = W[sw.side > 0 ? 1 : 0], hit = sw.took + b.hit, last = sw.last, end = sw.end; let A, B, k;
    if (sw.cutAt != null) { A = this.now; B = HIP; k = sm((t - sw.cutAt) / (PUT * 0.5)); }
    else if (t < sw.took) { A = B = HIP; k = 0; }
    else if (t < sw.took + b.up) { A = sw.again ? WAYS[b.how][sw.was > 0 ? 1 : 0][2] : HIP; B = L[0]; k = sm((t - sw.took) / (b.up * 0.86)); }
    else if (t < hit) { A = L[0]; B = turned(L[1], yaw); k = gather((t - sw.took - b.up) / (b.hit - b.up)); }
    else if (t < last) { A = B = turned(L[1], yaw); k = 0; } // the saw stays on them
    else if (t < end) { A = turned(L[1], yaw); B = L[2]; k = spend((t - last) / (end - last)); }
    else { A = L[2]; B = HIP; k = sm((t - end) / (PUT * 0.5)); }
    round(out.o, A.o, B.o, k); round(out.d, A.d, B.d, k); out.d.normalize(); out.e.copy(A.e).lerp(B.e, k); out.b = [0, 1, 2].map((i) => A.b[i] + (B.b[i] - A.b[i]) * k); return out;
  }
  // at: where they are, seen from the saddle { across, along }, or null for nobody. S: the pose so far (ride.js), and this puts its share into it
  move(sw, dt, S, at) {
    const o = this.pose, r = this.pm.rider; if (!sw?.on) { if (this.mount.visible || o.w) this.hide(); this.y += (0 - this.y) * Math.min(1, dt * 7); this.r += (0 - this.r) * Math.min(1, dt * 7); this.p += (0 - this.p) * Math.min(1, dt * 7); S.cy += this.y; S.cr += this.r; S.cp += this.p; return 0; }
    const b = this.hold(sw.b.id, sw.b.lvl), t = sw.t, end = sw.end, yaw = at ? clamp(Math.atan2(at.along, Math.max(0.7, Math.abs(at.across))) * 0.8, -0.5, 0.5) * sw.side * -1 : 0;
    if (sw.cutAt != null && !this.now) this.now = { o: o.o.clone(), d: o.d.clone(), e: o.e.clone(), b: [this.y, this.r, this.p] }; else if (sw.cutAt == null) this.now = null;
    o.w = t < sw.took ? sm(t / sw.took) : t < end + PUT * 0.5 ? 1 : 1 - sm((t - end - PUT * 0.5) / (PUT * 0.5));
    const q = this.at(sw, t + 0.05, yaw, (this._q ||= { o: new THREE.Vector3(), d: new THREE.Vector3(), e: new THREE.Vector3() })).b; this.at(sw, t, yaw, o);
    // a blow that misses goes over their back
    this.over += ((sw.past && t < end + PUT * 0.4 ? 1 : 0) - this.over) * Math.min(1, dt * 16); if (this.over > 0.01 && sw.cutAt == null) { const v = this.over * sm((t - sw.took - sw.b.up) / (sw.b.hit - sw.b.up)); o.o.multiplyScalar(1 - 0.1 * v); o.o.y += 0.3 * v; o.d.y += 0.45 * v; o.d.normalize(); }
    const k = 1 - Math.exp(-dt * (16 - 6 * sw.b.heavy)), far = at ? clamp((Math.abs(at.across) - sw.b.near[sw.side > 0 ? 1 : 0] + 0.45) / 0.45, 0, 1) : 0.4, m = (1 + 0.2 * sw.b.heavy) * (0.8 + 0.4 * far), w = o.w; // further for somebody further off
    this.y += (q[0] * m * w - this.y) * k; this.r += (q[1] * m * w - this.r) * k; this.p += ((q[2] - 0.05 * sw.b.heavy) * w - this.p) * k;
    if (sw.b.how === 'push' && t > sw.took + sw.b.hit - 0.05 && t < sw.last + 0.05) { o.o.y += Math.sin(t * 130) * 0.012; o.o.x += Math.sin(t * 97) * 0.012; } // it bites and jumps
    S.cy += this.y; S.cr += this.r; S.cp += this.p; S.x = (S.x || 0) - this.r * 0.22;
    const show = t > sw.took * 0.6 && t < end + PUT * 0.55; this.mount.visible = show; this.grip.value = show ? Math.min(1, o.w * 1.5) : 0; if (b.arm) b.parts.arm.visible = show; if (show) r.gunMount.visible = false;
    if (show) { if (b.ram && sw.n && !this.out) b.out = 1; this.out = sw.n > 0; stepBlow(b, dt, b.disc ? (t > sw.took && t < end ? 1 : 0) : b.arc && Math.abs(t - sw.took - sw.b.hit) < 0.12 ? 1 : 0); } return sw.side * o.w;
  }
}
