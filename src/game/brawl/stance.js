import * as THREE from 'three';
import { NECK, limb } from '../rider.js';
import { poseFolk } from '../townsfolk.js';

// ---------------------------------------------------------------------------
// How somebody on foot stands in a fight: the walk of the towns (poseFolk) with
// knees that bend, a gun that comes up and kicks, an iron that swings, and a
// body that takes a blow. Same bones, same people. +z is forward, +x their left.
//   low    0 upright, 1 down behind something
//   up     0 the gun hangs, 1 it is on the line; aim: where to, in their own space
//   long   both hands on it       kick  0..1 right after a shot
//   swing  0..1 through one blow, or -1     flinch  1 the moment it hits, then 0
//   limp   1: one leg does not want to      arm  1: the right arm hangs
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), eul = new THREE.Euler(0, 0, 0, 'YXZ'), E3 = (x, y, z, q) => q.setFromEuler(eul.set(x, y, z, 'YXZ')), mix = (a, b, k) => a + (b - a) * k, sm = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const qP = new THREE.Quaternion(), qC = new THREE.Quaternion(), qH = new THREE.Quaternion(), qF = new THREE.Quaternion(), qG = new THREE.Quaternion(), q_ = new THREE.Quaternion(), m4 = new THREE.Matrix4(), hip = V(), foot = V(), hand = V(), sh = V(), pole = V(), k_ = V(), e_ = V(), off = V(), dir = V(), up_ = V(), x_ = V(), y_ = V(), grip = V(), A0 = V(0, 0, 1), d0 = V(), u0 = V();
const frame = (d, u, q) => { x_.crossVectors(u, d).normalize(); y_.crossVectors(d, x_); return q.setFromRotationMatrix(m4.makeBasis(x_, y_, d)); }; // z along d, y as near to u as it gets
// one blow: where the fist is from the shoulder, and which way the iron points
const BLOW = [[0, [-0.02, -0.36, 0.2], [0.3, 0.35, 0.9]], [0.34, [-0.14, 0.2, -0.16], [0.25, 0.75, -0.6]], [0.52, [0.16, 0.02, 0.5], [0.35, 0.1, 0.94]], [0.66, [0.3, -0.26, 0.36], [0.75, -0.62, 0.2]], [1, [-0.02, -0.36, 0.2], [0.3, 0.35, 0.9]]];
function blow(t, P, D) { let i = 1; while (i < BLOW.length - 1 && t > BLOW[i][0]) i++; const [a, p, d] = BLOW[i - 1], [b, q, e] = BLOW[i], k = sm(t, a, b); P.set(mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k)); D.set(mix(d[0], e[0], k), mix(d[1], e[1], k), mix(d[2], e[2], k)).normalize(); }

export function stance(r, { phase = 0, go = 0, stride = 0.36, run = 0, low = 0, up = 0, aim = A0, long = false, kick = 0, swing = -1, flinch = 0, side = 1, limp = 0, arm = 0, iron = false, t = 0, headY = 0, armed = true } = {}) {
  if (!r.walkBind) poseFolk(r); // works out the lengths of this body's limbs
  const J = r.J, B = r.bones, W = Math.PI * 2, w = phase * W, still = 1 - go, br = Math.sin(t * 1.9) * 0.014, ka = r.size, hit = swing >= 0 ? Math.sin(Math.min(1, swing / 0.55) * Math.PI * 0.5) * (1 - sm(swing, 0.62, 1)) : 0, two = long ? up : up * 0.35;
  low = Math.max(low * (1 - go * 0.6), hit * 0.22, flinch * 0.12); const turn = -0.5 * two - (swing >= 0 ? (0.55 - sm(swing, 0.3, 0.55) * 1.0) * (1 - sm(swing, 0.7, 1)) : 0) + flinch * 0.35 * side; // side on behind the gun
  const lean = go * (0.05 + run * 0.15) + low * 0.34 + up * 0.07 - kick * 0.09 + hit * 0.22 - flinch * 0.3, yaw = Math.sin(w) * 0.16 * go + turn * 0.6, sway = Math.sin(t * 0.7) * 0.02 * still * (1 - up) + limp * Math.max(0, Math.sin(w)) * 0.12 * go;
  E3(-0.524 + lean * 0.35 + low * 0.12, yaw, sway * 0.5, qP); E3(-0.925 + lean + br, turn - Math.sin(w) * 0.19 * go, -sway, qC); E3(up * 0.03 + low * 0.05 + flinch * 0.25 + br, mix(headY, Math.atan2(aim.x, aim.z), up), up * (long ? -0.08 : -0.03), qH);
  const L = r.walkBind.gl.L1 + r.walkBind.gl.L2; hip.set(sway * 0.6, 0.09 + L * (0.985 - 0.036 * go - low * 0.27 - up * 0.02) - run * go * 0.05 + Math.cos(w * 2) * (0.014 + 0.02 * run) * go, -low * 0.06 - flinch * 0.05 + hit * 0.1);
  off.set(0, J.thigh_l.y, J.thigh_l.z).sub(J.pelvis).applyQuaternion(qP); B.pelvis.quaternion.copy(qP); B.pelvis.position.copy(hip).sub(off);
  let prev = 'pelvis'; for (const [b, k] of SPINE) { B[b].position.subVectors(J[b], J[prev]).applyQuaternion(B[prev].quaternion).add(B[prev].position); if (b === 'neck_01') B[b].quaternion.slerpQuaternions(qC, qH, 0.415); else B[b].quaternion.slerpQuaternions(qP, qC, k); prev = b; }
  B.head.position.subVectors(J.head, J.neck_01).multiplyScalar(NECK).applyQuaternion(B.neck_01.quaternion).add(B.neck_01.position); B.head.quaternion.copy(qH);
  for (const [sd, s] of SIDES) {
    // ---- legs: one in front of the other when they stand, the back one drags when it is hurt
    const u = (((phase + (s > 0 ? 0 : 0.5)) % 1) + 1) % 1, sw = u > 0.5 ? (u - 0.5) * 2 : -1, bad = limp && s < 0 ? 1 : 0, wide = Math.max(low, up * 0.8, hit), z = (sw < 0 ? 1 - u * 4 : -Math.cos(sw * Math.PI)) * stride * go * (1 - bad * 0.45), lift = sw < 0 ? 0 : Math.sin(sw * Math.PI) * (0.09 + run * 0.17) * go * (1 - bad * 0.8);
    hip.subVectors(J[`thigh_${sd}`], J.pelvis).applyQuaternion(qP).add(B.pelvis.position); foot.set(s * (0.125 - 0.04 * go + wide * 0.03 * still), 0.09 + lift, z - 0.02 + (s > 0 ? 0.05 + wide * 0.17 : -0.05 - wide * 0.15) * still);
    pole.set(s * (0.22 + low * 0.35), 0.1, 1); limb(r, `thigh_${sd}`, `calf_${sd}`, r.walkBind['g' + sd], hip, foot, pole, k_, e_); E3(-0.46 + (sw < 0 ? 0 : (0.75 - sw * 1.1) * go * (0.5 + run * 0.5)) + (s < 0 ? wide * 0.32 * still : 0), s * 0.12 - turn * 0.2, 0, qF); B[`foot_${sd}`].position.copy(e_); B[`foot_${sd}`].quaternion.copy(qF);
    // ---- arms: the right one has the gun or the iron, the left one helps with anything long
    const cl = B[`clavicle_${sd}`]; cl.position.subVectors(J[`clavicle_${sd}`], J.spine_03).applyQuaternion(qC).add(B.spine_03.position); cl.quaternion.copy(qC).multiply(E3(0, s * 0.244, 0, q_)).premultiply(E3(0, s * 0.122, 0, q_)); sh.subVectors(J[`upperarm_${sd}`], J[`clavicle_${sd}`]).applyQuaternion(cl.quaternion).add(cl.position);
    const a = (-z / Math.max(stride, 0.01)) * go; hand.set(s * (0.085 - run * go * 0.06), -0.497 + run * go * 0.2 + Math.abs(a) * 0.03, 0.05 + a * (0.17 + run * 0.08) + run * go * 0.16); pole.set(s * 0.35, -0.1, -1); let held = false;
    if (s < 0 && armed && !arm) { // right: carried low, or on the line, or on its way down on somebody
      held = true; if (iron) { blow(Math.max(0, swing), hand, dir); hand.x -= 0.04; hand.y += a * 0.03; up_.set(0, 1, 0.2); if (Math.abs(dir.y) > 0.9) up_.set(0, 0, 1); }
      else {
        if (long) { hand.set(0.01, -0.33 + a * 0.02, 0.14); dir.set(0.66, -0.34, 0.66); } else { hand.set(-0.06, -0.4 + a * 0.03, 0.2 + a * 0.06); dir.set(0.18, -0.72, 0.66); } dir.normalize(); up_.set(0, 1, 0.35);
        if (up > 0) { d0.copy(aim).normalize(); x_.crossVectors(Y, d0).normalize(); d0.applyAxisAngle(x_, -kick * (long ? 0.12 : 0.24)); u0.crossVectors(d0, x_); off.copy(d0).multiplyScalar((long ? 0.3 : 0.5) - kick * (long ? 0.07 : 0.05)); off.y -= long ? 0.13 : 0.02; if (long) off.addScaledVector(x_, 0.07); hand.lerp(off, up); dir.lerp(d0, up).normalize(); up_.lerp(u0, up).normalize(); }
      }
      pole.set(-0.6, -0.8, -0.35);
    } else if (s > 0 && long && armed && !arm && !iron) { // left: under the barrel
      hand.copy(grip).addScaledVector(dir, 0.27).sub(sh).multiplyScalar(1 / ka); hand.y -= 0.02; pole.set(0.5, -0.9, 0);
    } else if (s > 0 && (up > 0 || hit > 0) && !long) hand.lerp(off.set(0.1, -0.3, 0.26), Math.max(up * 0.8, hit * 0.6)); else if (arm && s < 0) hand.set(-0.02 + Math.sin(t * 1.3) * 0.01, -0.47, 0.06 + a * 0.05);
    if (flinch && !held) hand.lerp(off.set(-s * 0.02, -0.16, 0.24), flinch * 0.7); hand.multiplyScalar(ka).add(sh); limb(r, `upperarm_${sd}`, `lowerarm_${sd}`, r.walkBind['a' + sd], sh, hand, pole, k_, e_); const H = B[`hand_${sd}`]; H.position.copy(e_);
    if (held) { frame(dir, up_, qG); H.quaternion.copy(qG).multiply(q_.copy(r.gunMount.quaternion).invert()); grip.copy(r.gunMount.position).applyQuaternion(H.quaternion).add(H.position); } else H.quaternion.copy(B[`lowerarm_${sd}`].quaternion);
  }
}
const SPINE = [['spine_01', 0.3], ['spine_02', 0.65], ['spine_03', 1], ['neck_01', 1]], SIDES = [['r', -1], ['l', 1]], Y = V(0, 1, 0); // the right hand first: the left one looks for the barrel
