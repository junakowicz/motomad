import * as THREE from 'three';
import { NECK, limb } from '../rider.js';
import { PALM, poseFolk } from '../townsfolk.js';
import { roll, tall } from '../gait.js';

// ---------------------------------------------------------------------------
// How somebody on foot stands in a fight. The legs are the ones people have in
// the towns: recorded steps, and feet that stay where they are put (Gait). On
// top of that come knees that bend, a gun that comes up and kicks, an iron that
// swings, and a body that takes a blow. +z is forward, +x their left.
//   g      their Gait, moved on already       low    0 upright, 1 down behind something
//   up     0 the gun hangs, 1 it is on the line; aim: where to, in their own space
//   long   both hands on it       kick  0..1 right after a shot
//   swing  0..1 through one blow, or -1     flinch  1 the moment it hits, then 0
//   limp   1: the right leg does not want to      arm  1: the right arm hangs
//   give   what a hit does to them at the moment (struck.js), or null
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), eul = new THREE.Euler(0, 0, 0, 'YXZ'), E3 = (x, y, z, q) => q.setFromEuler(eul.set(x, y, z, 'YXZ')), mix = (a, b, k) => a + (b - a) * k, sm = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const qP = new THREE.Quaternion(), qC = new THREE.Quaternion(), qH = new THREE.Quaternion(), qF = new THREE.Quaternion(), qG = new THREE.Quaternion(), q_ = new THREE.Quaternion(), m4 = new THREE.Matrix4(), hip = V(), foot = V(), hand = V(), sh = V(), pole = V(), k_ = V(), e_ = V(), off = V(), dir = V(), up_ = V(), x_ = V(), y_ = V(), grip = V(), A0 = V(0, 0, 1), d0 = V(), u0 = V();
const frame = (d, u, q) => { x_.crossVectors(u, d).normalize(); y_.crossVectors(d, x_); return q.setFromRotationMatrix(m4.makeBasis(x_, y_, d)); }; // z along d, y as near to u as it gets
// one blow: where the fist is from the shoulder, and which way the iron points
const BLOW = [[0, [-0.02, -0.36, 0.2], [0.3, 0.35, 0.9]], [0.34, [-0.14, 0.2, -0.16], [0.25, 0.75, -0.6]], [0.52, [0.16, 0.02, 0.5], [0.35, 0.1, 0.94]], [0.66, [0.3, -0.26, 0.36], [0.75, -0.62, 0.2]], [1, [-0.02, -0.36, 0.2], [0.3, 0.35, 0.9]]];
function blow(t, P, D) { let i = 1; while (i < BLOW.length - 1 && t > BLOW[i][0]) i++; const [a, p, d] = BLOW[i - 1], [b, q, e] = BLOW[i], k = sm(t, a, b); P.set(mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k)); D.set(mix(d[0], e[0], k), mix(d[1], e[1], k), mix(d[2], e[2], k)).normalize(); }

// Where the feet want to be: one in front of the other, the further apart the lower they are or the more they mean it. They get there in steps
const WAY = [[0, 0, 0], [0, 0, 0]];
export function stand(r, low, up, iron = false) { const w = Math.max(low, up ? 0.8 : 0), x = Math.min(r.feet || 0.125, 0.125) + w * 0.03; WAY[0][0] = x; WAY[0][1] = 0.03 + w * (iron ? 0.13 : 0.17); WAY[1][0] = -x; WAY[1][1] = -0.07 - w * 0.15; WAY[0][2] = -w * 0.06; WAY[1][2] = -w * 0.34; return WAY; }

export function stance(r, { g, low = 0, up = 0, aim = A0, long = false, kick = 0, swing = -1, flinch = 0, side = 1, limp = 0, arm = 0, iron = false, t = 0, headY = 0, armed = true, give = null } = {}) {
  if (!r.walkBind) poseFolk(r); // works out the lengths of this body's limbs
  const J = r.J, B = r.bones, go = g.go, jog = g.jog * go, still = 1 - go, br = Math.sin(t * 1.9) * 0.014, ka = r.size, hit = swing >= 0 ? Math.sin(Math.min(1, swing / 0.55) * Math.PI * 0.5) * (1 - sm(swing, 0.62, 1)) : 0, two = long ? up : up * 0.35;
  low = Math.max(low * (1 - go * 0.6), hit * 0.22, flinch * 0.12); const turn = -0.5 * two - (swing >= 0 ? (0.55 - sm(swing, 0.3, 0.55) * 1.0) * (1 - sm(swing, 0.7, 1)) : 0) + flinch * 0.35 * side; // side on behind the gun
  const ur = g.u + 0.5 - Math.floor(g.u + 0.5), sore = limp * go * (ur < 0.6 ? Math.sin((ur / 0.6) * Math.PI) : 0), lean = jog * 0.05 + low * 0.34 + up * 0.07 - kick * 0.09 + hit * 0.22 - flinch * 0.3, calm = 1 - up * 0.65; // sore: the bad leg has all of them on it
  E3(-0.524 + lean * 0.35 + low * 0.12, turn * 0.6, 0, qP).premultiply(E3(g.pel[1], g.pel[0] * calm, g.pel[2] + sore * 0.05, q_)); E3(-0.925 + lean + br, turn, 0, qC).premultiply(E3(g.chest[1] + sore * 0.06, g.chest[0] * calm, g.chest[2] * calm + sore * 0.13, q_)); E3(up * 0.03 + low * 0.05 + flinch * 0.25 + br + g.head[1], mix(headY + g.head[0], Math.atan2(aim.x, aim.z), up), up * (long ? -0.08 : -0.03) + g.head[2], qH); if (give) { qP.premultiply(give.P); qC.premultiply(give.C); qH.premultiply(give.H); }
  const L = r.walkBind.gl.L1 + r.walkBind.gl.L2, wide = Math.max(low, up * 0.8, hit); hip.set(g.hip[0] - sore * 0.03, g.hip[1] - L * (low * 0.27 + up * 0.02 + jog * 0.03 + sore * 0.035), g.hip[2] - low * 0.06 - flinch * 0.05 + hit * 0.1); if (give) hip.add(give.hip);
  { // the boots, the back one up on its toes, and hips no higher than the legs under them reach
    let top = hip.y; for (const [sd, s] of SIDES) {
      const f = g.f[sd], o = f.out, F = feet[sd], tip = s < 0 ? wide * 0.3 * still : 0, p = o.pitch - tip, k = roll(p) - roll(o.pitch); F.p = p; const G = give?.foot[sd] || ZERO; F.set(G.x + o.x + Math.sin(o.yaw) * k, G.y + o.y + tall(p) - tall(o.pitch) - (limp && s < 0 ? f.lift * 0.7 * go : 0), G.z + o.z + Math.cos(o.yaw) * k); if (f.lift > 0.004) continue;
      off.set(J[`thigh_${sd}`].x, J.thigh_l.y, J.thigh_l.z).sub(foot.set(0, J.thigh_l.y, J.thigh_l.z)).applyQuaternion(qP); const dx = hip.x + off.x - F.x, dz = hip.z + off.z - F.z, R = 0.994 * L; top = Math.min(top, F.y - off.y + Math.sqrt(Math.max(0.2, R * R - dx * dx - dz * dz)));
    }
    hip.y = top;
  }
  off.set(0, J.thigh_l.y, J.thigh_l.z).sub(J.pelvis).applyQuaternion(qP); B.pelvis.quaternion.copy(qP); B.pelvis.position.copy(hip).sub(off);
  let prev = 'pelvis'; for (const [b, k] of SPINE) { B[b].position.subVectors(J[b], J[prev]).applyQuaternion(B[prev].quaternion).add(B[prev].position); if (b === 'neck_01') B[b].quaternion.slerpQuaternions(qC, qH, 0.415); else B[b].quaternion.slerpQuaternions(qP, qC, k); prev = b; }
  B.head.position.subVectors(J.head, J.neck_01).multiplyScalar(NECK).applyQuaternion(B.neck_01.quaternion).add(B.neck_01.position); B.head.quaternion.copy(qH);
  for (const [sd, s] of SIDES) {
    // ---- legs: the knee goes where the boot points, and out when they are down low
    const o = g.f[sd].out, F = feet[sd], ty = (r.toeOut ??= 0.2), way = o.yaw * 0.6 + g.pel[0] * 0.4; hip.subVectors(J[`thigh_${sd}`], J.pelvis).applyQuaternion(qP).add(B.pelvis.position); foot.copy(F);
    pole.set(Math.sin(way) + s * (0.03 + low * 0.3), 0.1, Math.cos(way)); limb(r, `thigh_${sd}`, `calf_${sd}`, r.walkBind['g' + sd], hip, foot, pole, k_, e_); E3(-0.46 - F.p, o.yaw - s * ty, 0, qF); B[`foot_${sd}`].position.copy(e_); B[`foot_${sd}`].quaternion.copy(qF);
    // ---- arms: the right one has the gun or the iron, the left one helps with anything long
    const cl = B[`clavicle_${sd}`]; cl.position.subVectors(J[`clavicle_${sd}`], J.spine_03).applyQuaternion(qC).add(B.spine_03.position); cl.quaternion.copy(qC).multiply(E3(0, s * 0.244, 0, q_)).premultiply(E3(0, s * 0.122, 0, q_)); sh.subVectors(J[`upperarm_${sd}`], J[`clavicle_${sd}`]).applyQuaternion(cl.quaternion).add(cl.position);
    // walking and running they swing as they were seen to (poseFolk has the same), as far as what is in them lets them
    hand.set(s * 0.085, -0.497, 0.05); pole.set(s * 0.35, -0.1, -1); let loose = true; const A = g.a[sd], a = go * Math.max(-1, Math.min(1, A[2] * 1.8));
    if (go) { const c = Math.cos(0.1), n = Math.sin(0.1) * s, l1 = r.walkBind['a' + sd].L1 / ka, l2 = r.walkBind['a' + sd].L2 / ka; k_.set(A[0] * c - A[1] * n, A[0] * n + A[1] * c, A[2]).multiplyScalar(l1); swung.set(A[3] * c - A[4] * n, A[3] * n + A[4] * c, A[5]).multiplyScalar(l2).add(k_); e_.copy(swung).normalize(); k_.addScaledVector(e_, -k_.dot(e_)); if (k_.lengthSq() > 1e-5) pole.normalize().lerp(k_.normalize(), go); hand.lerp(swung, go); } else swung.copy(hand); let held = false;
    if (s < 0 && armed && !arm) { // right: carried low, or on the line, or on its way down on somebody
      held = true; if (iron) { blow(Math.max(0, swing), hand, dir); hand.x -= 0.04; hand.lerp(swung, go * 0.5); up_.set(0, 1, 0.2); if (Math.abs(dir.y) > 0.9) up_.set(0, 0, 1); }
      else {
        if (long) { hand.set(0.01 + a * 0.02, -0.33 + jog * 0.05, 0.14 + a * 0.035); dir.set(0.66, -0.34 + jog * 0.2, 0.66); } else { hand.set(-0.06, -0.4, 0.2).lerp(swung, go * 0.6); dir.set(0.18, -0.72 + jog * 0.35, 0.66 + jog * 0.1); } dir.normalize(); up_.set(0, 1, 0.35);
        if (up > 0) { d0.copy(aim).normalize(); x_.crossVectors(Y, d0).normalize(); d0.applyAxisAngle(x_, -kick * (long ? 0.12 : 0.24)); u0.crossVectors(d0, x_); off.copy(d0).multiplyScalar((long ? 0.3 : 0.5) - kick * (long ? 0.07 : 0.05)); off.y -= long ? 0.13 : 0.02; if (long) off.addScaledVector(x_, 0.07); hand.lerp(off, up); dir.lerp(d0, up).normalize(); up_.lerp(u0, up).normalize(); }
      }
      pole.set(-0.6, -0.8, -0.35);
    } else if (s > 0 && long && armed && !arm && !iron) { // left: under the barrel
      hand.copy(grip).addScaledVector(dir, r.gun?.fore ?? 0.27).sub(sh).multiplyScalar(1 / ka); hand.y -= 0.02; pole.set(0.5, -0.9, 0);
    } else if (s > 0 && (up > 0 || hit > 0) && !long) hand.lerp(off.set(0.1, -0.3, 0.26), Math.max(up * 0.8, hit * 0.6)); else if (arm && s < 0) { hand.set(-0.02 + Math.sin(t * 1.3) * 0.01, -0.47, 0.06 + a * 0.05); loose = false; }
    if (flinch && !held) hand.lerp(off.set(-s * 0.02, -0.16, 0.24), flinch * 0.7);
    const mine = give?.[sd]; if (mine) { const on = s > 0 && long && armed && !arm && !iron; qT.copy(give.C).multiply(mine.a); if (on) hand.applyQuaternion(mine.a); else { hand.applyQuaternion(qT); pole.applyQuaternion(qT); if (held) { qF_.copy(qT).multiply(mine.f); dir.applyQuaternion(qF_); up_.applyQuaternion(qF_); } } } // the arm goes with the shoulder it hangs on
    hand.multiplyScalar(ka).add(sh); limb(r, `upperarm_${sd}`, `lowerarm_${sd}`, r.walkBind['a' + sd], sh, hand, pole, k_, e_); if (mine) { qF_.copy(qT).multiply(mine.f).multiply(qT.invert()); B[`lowerarm_${sd}`].quaternion.premultiply(qF_); e_.sub(k_).applyQuaternion(qF_).add(k_); } const H = B[`hand_${sd}`]; H.position.copy(e_);
    if (held) { frame(dir, up_, qG); H.quaternion.copy(qG).multiply(q_.copy(r.gunMount.quaternion).invert()); grip.copy(r.gunMount.position).applyQuaternion(H.quaternion).add(H.position); } else { const F = B[`lowerarm_${sd}`].quaternion, k = s * PALM * (loose && !flinch ? 1 - Math.max(up, hit, long && armed && !iron ? 1 : 0) : 0); if (k) { off.subVectors(e_, k_).normalize(); F.premultiply(q_.setFromAxisAngle(off, k * 0.45)); } H.quaternion.copy(F); if (k) H.quaternion.premultiply(q_.setFromAxisAngle(off, k * 0.55)); }
  }
}
const SPINE = [['spine_01', 0.3], ['spine_02', 0.65], ['spine_03', 1], ['neck_01', 1]], SIDES = [['r', -1], ['l', 1]], Y = V(0, 1, 0); // the right hand first: the left one looks for the barrel
const feet = { l: V(), r: V() }, swung = V(), ZERO = V(), qT = new THREE.Quaternion(), qF_ = new THREE.Quaternion();
