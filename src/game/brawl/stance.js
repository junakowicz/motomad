import * as THREE from 'three';
import { NECK, limb } from '../rider.js';
import { PALM, poseFolk } from '../townsfolk.js';
import { roll, tall } from '../gait.js';
import { AT } from './acts.js';
import { Solid } from '../solid.js';

// ---------------------------------------------------------------------------
// How somebody on foot stands in a fight. The legs are the ones people have in
// the towns: recorded steps, and feet that stay where they are put (Gait). On
// top of that come knees that bend, a gun that comes up and kicks, whatever they
// do on purpose, and what a blow does to them. +z is forward, +x their left.
//   g      their Gait, moved on already       low    0 upright, 1 down behind something
//   up     0 the gun hangs, 1 it is on the line; aim: where to, in their own space
//   long   both hands on it       kick  0..1 right after a shot
//   act    a strike, a gesture, getting up (acts.js), or null     flinch  1 the moment it hits, then 0
//   iron   what they hit with instead of the gun (blowModels.js), or false
//   limp   1: the right leg does not want to      arm  1: the right arm hangs
//   give   what a hit does to them at the moment (struck.js), or null
//   worn   0..1 how little life there is left: they stoop, and they breathe hard
//   lunge  { l, r }: [ahead, up, toes up], what the feet do under a body that goes in on somebody
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), eul = new THREE.Euler(0, 0, 0, 'YXZ'), E3 = (x, y, z, q) => q.setFromEuler(eul.set(x, y, z, 'YXZ')), mix = (a, b, k) => a + (b - a) * k, sm = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const qP = new THREE.Quaternion(), qC = new THREE.Quaternion(), qH = new THREE.Quaternion(), qF = new THREE.Quaternion(), qG = new THREE.Quaternion(), q_ = new THREE.Quaternion(), m4 = new THREE.Matrix4(), hip = V(), foot = V(), hand = V(), sh = V(), pole = V(), k_ = V(), e_ = V(), off = V(), dir = V(), up_ = V(), x_ = V(), y_ = V(), grip = V(), A0 = V(0, 0, 1), d0 = V(), u0 = V();
const frame = (d, u, q) => { x_.crossVectors(u, d).normalize(); y_.crossVectors(d, x_); return q.setFromRotationMatrix(m4.makeBasis(x_, y_, d)); }; // z along d, y as near to u as it gets
// What they hit with, waiting: where the fist is from the shoulder, which way it points, how much of it is in front of the hand (solid.js keeps that out of them), how far the hand is turned on the handle (a bar lies across the fingers, a gun does not),
// how far they stand side on behind it, and where the left hand is if it is not on it as well (blowModels.js, fore)
export const HOLD = {
  iron: { r: [-0.06, -0.34, 0.22], d: [0.24, 0.62, 0.72], len: 0.42, tilt: 0.75 }, knuckles: { r: [0.02, -0.15, 0.29], d: [0.12, 0.22, 1], len: 0.05, tilt: 0, turn: 0.3, l: [-0.04, -0.1, 0.34] }, piston: { r: [-0.02, -0.22, 0.27], d: [0.12, 0.16, 1], len: 0.1, tilt: 0, turn: 0.35, l: [-0.03, -0.1, 0.34] },
  knife: { r: [-0.02, -0.29, 0.29], d: [0.24, 0.16, 1], len: 0.28, tilt: 0.45, turn: 0.3, l: [0.02, -0.18, 0.3] }, chain: { r: [-0.12, -0.3, 0.2], d: [0.05, 0.7, 0.6], len: 0.2, tilt: 0.8 }, machete: { r: [-0.08, -0.32, 0.22], d: [0.2, 0.66, 0.7], len: 0.52, tilt: 0.8, turn: 0.15 },
  spear: { r: [-0.02, -0.4, 0.01], d: [0.24, 0.25, 0.98], len: 0.95, tilt: 0.5, turn: 0.57 }, sledge: { r: [0.13, -0.14, 0.24], d: [-0.41, 0.74, 0.32], len: 0.56, tilt: 0.95, turn: 0.15 }, prod: { r: [-0.04, -0.32, 0.25], d: [0.22, 0.24, 0.95], len: 0.66, tilt: 0.5, turn: 0.3, l: [0.04, -0.26, 0.26] }, saw: { r: [0.0, -0.4, 0.1], d: [0.24, 0.1, 1], len: 0.56, tilt: 0, turn: 0.35 },
};
// how far along the thing the left hand can get hold of it: where it should be if the arm is long enough, else as near to that as it is
const slide = (sh, at, d, fore, far) => { e_.subVectors(sh, at); const m = e_.dot(d), h = Math.sqrt(Math.max(0, far * far - Math.max(0, e_.lengthSq() - m * m))); return Math.min(Math.max(fore, m - h), m + h); };

// Where the feet want to be: one in front of the other, the further apart the lower they are or the more they mean it. They get there in steps
const WAY = [[0, 0, 0], [0, 0, 0]];
export function stand(r, low, up, iron = false) { const w = Math.max(low, up ? 0.8 : 0), x = Math.min(r.feet || 0.125, 0.125) + w * 0.03; WAY[0][0] = x; WAY[0][1] = 0.03 + w * (iron ? 0.13 : 0.17); WAY[1][0] = -x; WAY[1][1] = -0.07 - w * 0.15; WAY[0][2] = -w * 0.06; WAY[1][2] = -w * 0.34; return WAY; }

export function stance(r, { g, low = 0, up = 0, aim = A0, long = false, kick = 0, flinch = 0, side = 1, limp = 0, arm = 0, iron = false, t = 0, headY = 0, armed = true, give = null, act = null, worn = 0, lunge = null } = {}) {
  if (!r.walkBind) poseFolk(r); // works out the lengths of this body's limbs
  const J = r.J, B = r.bones, go = g.go, jog = g.jog * go, still = 1 - go, br = Math.sin(t * (1.9 + 1.7 * worn)) * (0.014 + 0.024 * worn), ka = r.size, g1 = r.walkBind.gl, tl = (g1.L1 + g1.L2) / 0.86; const v = act; if (v) up *= 1 - v[AT.gun]; if (give) up *= give.up; const two = long ? up : up * 0.35, y = v ? v[AT.y] : 0, knee = Math.max(give ? give.knee : 0, v ? v[AT.knee] : 0), rear = give && give.knee > 0.01 ? give.rear : 'r';
  low = Math.max(low * (1 - go * 0.6), flinch * 0.12) * (1 - Math.max(knee, y)); const turn = -0.5 * two + flinch * 0.35 * side - (iron ? (HOLD[iron.id].turn || 0) * (1 - go * 0.6) : 0), grab = !!iron && iron.fore != null && !arm; // side on behind the gun. grab: both hands on what they hit with
  const ur = g.u + 0.5 - Math.floor(g.u + 0.5), sore = limp * go * (ur < 0.6 ? Math.sin((ur / 0.6) * Math.PI) : 0), lean = jog * 0.05 + low * 0.34 + up * 0.07 - kick * 0.09 - flinch * 0.3 + worn * 0.13 * (1 - y), calm = 1 - up * 0.65; // sore: the bad leg has all of them on it
  E3(-0.524 + lean * 0.35 + low * 0.12, turn * 0.6, 0, qP).premultiply(E3(g.pel[1], g.pel[0] * calm, g.pel[2] + sore * 0.05, q_)); E3(-0.925 + lean + br, turn, 0, qC).premultiply(E3(g.chest[1] + sore * 0.06, g.chest[0] * calm, g.chest[2] * calm + sore * 0.13, q_)); E3(up * 0.03 + low * 0.05 + flinch * 0.25 + br + g.head[1], mix(headY + g.head[0], Math.atan2(aim.x, aim.z), up), up * (long ? -0.08 : -0.03) + g.head[2], qH); if (worn) qH.premultiply(E3(worn * 0.1 * (1 - y), 0, 0, q_));
  if (v) { const p = AT.pel, c = AT.chest, h = AT.head; qP.premultiply(E3(v[p], v[p + 1], v[p + 2], q_)); qC.premultiply(E3(v[c], v[c + 1], v[c + 2], q_)); qH.premultiply(E3(v[c] + v[h], v[c + 1] + v[h + 1], v[c + 2] + v[h + 2], q_)); } if (give) { qP.premultiply(give.P); qC.premultiply(give.C); qH.premultiply(give.H); }
  const L = r.walkBind.gl.L1 + r.walkBind.gl.L2, wide = Math.max(low, up * 0.8); hip.set(g.hip[0] - sore * 0.03, g.hip[1] - L * (low * 0.27 + up * 0.02 + jog * 0.03 + sore * 0.035), g.hip[2] - low * 0.06 - flinch * 0.05); if (v) { hip.x += v[0] * tl; hip.y += v[1] * tl; hip.z += v[2] * tl; } if (give) hip.add(give.hip); hip.y = mix(hip.y, LIES * tl, y);
  if (knee > 0.001) { const o = g.f[rear].out; hip.y = Math.min(hip.y, mix(hip.y, g1.L1 + 0.075, knee)); hip.z += Math.max(-0.16, Math.min(0.16, o.z + 0.3 - hip.z)) * knee * (v && v[AT.knee] > 0.01 ? 0 : 0.7); }
  { // the boots, the back one up on its toes, and hips no higher than the legs under them reach
    let top = hip.y; for (const [sd, s] of SIDES) {
      const f = g.f[sd], o = f.out, F = feet[sd], A = v ? (s > 0 ? AT.fl : AT.fr) : 0, w = v ? v[A + 4] : 0, S = lunge?.[sd], back = sd === rear ? knee * (v && v[AT.knee] > 0.01 ? 0 : 1) : 0, drag = back ? Math.max(0, 0.34 - (g.f[rear === 'l' ? 'r' : 'l'].out.z - o.z)) * back : 0, tip = s < 0 ? wide * 0.3 * still * (1 - w) * (give && f.lift > 0.004 ? 0 : 1) : 0, p = Math.max(-1.35, Math.min(1.3, o.pitch - tip - back * 1.05 + (w ? v[A + 3] * w : 0) + (S ? S[2] : 0))), k = roll(p) - roll(o.pitch); F.p = p; F.set(o.x + Math.sin(o.yaw) * k, o.y + tall(p) - tall(o.pitch) - (limp && s < 0 ? f.lift * 0.7 * go : 0), o.z + Math.cos(o.yaw) * k - drag); if (w) { F.x += v[A] * w * tl; F.y += v[A + 1] * w * tl; F.z += v[A + 2] * w * tl; } if (S) { F.z += S[0]; F.y += S[1]; } if (f.lift > 0.004 || (S && S[1] > 0.004)) continue;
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
    pole.set(Math.sin(way) + s * (0.03 + low * 0.3), 0.1, Math.cos(way)); if (v && v[AT.up]) { const k = v[AT.up]; if (k > 0) pole.lerp(k_.set(s * 0.18, 1, 0.12), k); else pole.lerp(k_.set(s * 0.5, -1, 0.1), -k); } limb(r, `thigh_${sd}`, `calf_${sd}`, r.walkBind['g' + sd], hip, foot, pole, k_, e_); E3(-0.46 - F.p, o.yaw - s * ty, 0, qF); B[`foot_${sd}`].position.copy(e_); B[`foot_${sd}`].quaternion.copy(qF);
  }
  const body = (r.solid ||= new Solid(r)); body.begin(t); if (body.stride(r.walkBind)) for (const [sd] of SIDES) feet[sd].copy(B[`foot_${sd}`].position); for (const [sd, s] of SIDES) {
    // ---- arms: the right one has the gun or the iron, the left one helps with anything long
    const cl = B[`clavicle_${sd}`]; cl.position.subVectors(J[`clavicle_${sd}`], J.spine_03).applyQuaternion(qC).add(B.spine_03.position); cl.quaternion.copy(qC).multiply(E3(0, s * 0.244, 0, q_)).premultiply(E3(0, s * 0.122, 0, q_)); sh.subVectors(J[`upperarm_${sd}`], J[`clavicle_${sd}`]).applyQuaternion(cl.quaternion).add(cl.position);
    // walking and running they swing as they were seen to (poseFolk has the same), as far as what is in them lets them
    hand.set(s * 0.085, -0.497, 0.05); pole.set(s * 0.35, -0.1, -1); let loose = true; const A = g.a[sd], a = go * Math.max(-1, Math.min(1, A[2] * 1.8));
    if (go) { const c = Math.cos(0.1), n = Math.sin(0.1) * s, l1 = r.walkBind['a' + sd].L1 / ka, l2 = r.walkBind['a' + sd].L2 / ka; k_.set(A[0] * c - A[1] * n, A[0] * n + A[1] * c, A[2]).multiplyScalar(l1); swung.set(A[3] * c - A[4] * n, A[3] * n + A[4] * c, A[5]).multiplyScalar(l2).add(k_); e_.copy(swung).normalize(); k_.addScaledVector(e_, -k_.dot(e_)); if (k_.lengthSq() > 1e-5) pole.normalize().lerp(k_.normalize(), go); hand.lerp(swung, go); } else swung.copy(hand); let held = false, free = 1;
    if (s < 0 && armed && !arm) { // right: carried low, or on the line, or on its way down on somebody
      held = true; if (iron) { const H = HOLD[iron.id]; hand.set(H.r[0], H.r[1], H.r[2]).lerp(swung, grab ? 0 : go * 0.5); dir.set(H.d[0], H.d[1], H.d[2]).normalize(); up_.set(0, 1, 0.2); }
      else {
        if (long) { hand.set(0.01 + a * 0.02, -0.33 + jog * 0.05, 0.14 + a * 0.035); dir.set(0.66, -0.34 + jog * 0.2, 0.66); } else { hand.set(-0.06, -0.4, 0.2).lerp(swung, go * 0.6); dir.set(0.18, -0.72 + jog * 0.35, 0.66 + jog * 0.1); } dir.normalize(); up_.set(0, 1, 0.35);
        if (up > 0) { d0.copy(aim).normalize(); x_.crossVectors(Y, d0).normalize(); d0.applyAxisAngle(x_, -kick * (long ? 0.12 : 0.24)); u0.crossVectors(d0, x_); off.copy(d0).multiplyScalar((long ? 0.3 : 0.5) - kick * (long ? 0.07 : 0.05)); off.y -= long ? 0.13 : 0.02; if (long) off.addScaledVector(x_, 0.07); hand.lerp(off, up); arc(dir, d0, up); up_.lerp(u0, up).normalize(); }
      }
      pole.set(-0.6, -0.8, -0.35);
    } else if (s > 0 && long && armed && !arm && !iron) { // left: under the barrel
      off.copy(hand); hand.copy(grip).addScaledVector(dir, r.gun?.fore ?? 0.27); hand.y -= 0.02 * ka; pole.set(0.5, -0.9, 0); free = body.holds(sh, hand, pole, r.walkBind.al); hand.sub(sh).multiplyScalar(1 / ka); if (free < 1) hand.lerp(off.set(0.06, -0.36, 0.2), 1 - free);
    } else if (s > 0 && grab) { // the left hand on it as well: the shoulder comes along, and it lets go before the arm would go through them
      off.copy(hand); const far = (r.walkBind.al.L1 + r.walkBind.al.L2) * 0.97, where = () => { if (iron.fore.length) hand.set(iron.fore[0], iron.fore[1], iron.fore[2]).applyQuaternion(qG).add(grip); else hand.copy(grip).addScaledVector(dir, slide(sh, grip, dir, iron.fore, far)); return hand; };
      { const x = -k_.subVectors(where(), sh).dot(x_.set(1, 0, 0).applyQuaternion(qC)) / ka, a = Solid.across(x); if (a) { cl.quaternion.premultiply(q_.setFromAxisAngle(y_.set(0, 1, 0).applyQuaternion(qC), -a)); sh.subVectors(J.upperarm_l, J.clavicle_l).applyQuaternion(cl.quaternion).add(cl.position); where(); } }
      pole.set(0.6, -0.8, -0.1); free = body.holds(sh, hand, pole, r.walkBind.al, 1.2); hand.sub(sh).multiplyScalar(1 / ka); if (free < 1) hand.lerp(off.set(0.06, -0.34, 0.24), 1 - free);
    } else if (s > 0 && iron && HOLD[iron.id].l && !flinch) { const l = HOLD[iron.id].l; hand.lerp(off.set(l[0], l[1], l[2]), 1 - go * 0.7); pole.lerp(k_.set(0.5, -0.9, -0.2), 1 - go); loose = false; } else if (s > 0 && up > 0 && !long) hand.lerp(off.set(0.1, -0.3, 0.26), up * 0.8); else if (arm && s < 0) { hand.set(-0.02 + Math.sin(t * 1.3) * 0.01, -0.47, 0.06 + a * 0.05); loose = false; }
    if (flinch && !held) hand.lerp(off.set(-s * 0.02, -0.16, 0.24), flinch * 0.7);
    let hold = s <= 0 ? 0 : (long && armed && !arm && !iron) || grab ? free : 0; if (v) { // what they are doing on purpose
      const i = s > 0 ? AT.l : AT.r, j = s > 0 ? AT.L : AT.R; if (v[i + 3] > 0.001 && !(arm && s < 0)) { hand.lerp(off.set(v[i], v[i + 1], v[i + 2]), v[i + 3]); hold *= 1 - v[i + 3]; pole.lerp(k_.set(s * 0.8, -0.7, -0.35), v[i + 3]); loose = false; } if (v[j + 3] > 0.001) { hand.lerp(off.set(v[j] * tl, v[j + 1] * tl, v[j + 2] * tl).sub(sh).multiplyScalar(1 / ka), v[j + 3]); hold *= 1 - v[j + 3]; pole.lerp(k_.set(s * 0.8, 0.1, -0.7), v[j + 3]); loose = false; }
      if (held && v[AT.d + 3] > 0.001) { off.set(v[AT.d], v[AT.d + 1], v[AT.d + 2]).normalize(); round(dir, off, v[AT.d + 3]); { const k = Math.max(0, Math.min(1, (Math.abs(dir.y) - 0.6) / 0.3)); if (k) up_.lerp(k_.set(0, 0, -Math.sign(dir.y)), v[AT.d + 3] * k * k * (3 - 2 * k)); } }
    }
    const mine = give?.[sd]; if (mine) { qT.copy(give.C).multiply(mine.a); hand.applyQuaternion(qF_.copy(qT).slerp(mine.a, hold)); pole.applyQuaternion(qF_.copy(qT).slerp(ID, hold)); if (held) { qF_.copy(qT).multiply(mine.f); dir.applyQuaternion(qF_); up_.applyQuaternion(qF_); } // the arm goes with the shoulder it hangs on
      const W = give.arms[sd], T = give.touch; if (W.k > 0.001) { hand.lerp(W.p, W.k); pole.lerp(k_.set(s * 0.7, -0.5, -0.5), W.k); loose = false; hold *= 1 - W.k; if (held) { off.copy(hand).normalize(); off.z += 0.25; arc(dir, off, W.k * 0.6); } }
      if (T.k > 0.001 && T.sd === sd) { const b = B[T.on]; hand.lerp(off.copy(T.p).applyQuaternion(b.quaternion).add(b.position).sub(sh).multiplyScalar(1 / ka), T.k); pole.lerp(k_.set(s, -0.35, -0.15), T.k); loose = false; hold *= 1 - T.k; } } // whatever keeps them up goes first, then the hand that goes where it hurts
    hand.multiplyScalar(ka).add(sh); const A2 = r.walkBind['a' + sd], fast = hold > 0.5; body.fold(sd, sh, hand, A2, 1 - hold);
    { const x = -s * off.subVectors(hand, sh).dot(x_.set(1, 0, 0).applyQuaternion(qC)) / ka, a = fast ? 0 : Solid.across(x); if (a) { cl.quaternion.premultiply(q_.setFromAxisAngle(y_.set(0, 1, 0).applyQuaternion(qC), -s * a)); sh.subVectors(J[`upperarm_${sd}`], J[`clavicle_${sd}`]).applyQuaternion(cl.quaternion).add(cl.position); } } // across the chest: the shoulder comes along
    limb(r, `upperarm_${sd}`, `lowerarm_${sd}`, A2, sh, hand, pole, k_, e_); if (mine) { qF_.copy(qT).multiply(mine.f).multiply(qT.invert()); if (give.touch.sd === sd && give.touch.k) qF_.slerp(ID, give.touch.k); if (hold) qF_.slerp(ID, hold); e_.sub(k_).applyQuaternion(qF_).add(k_); }
    hand.copy(e_); pole.subVectors(k_, sh); body.arm(sd, sh, hand, pole, A2, { lock: fast, follow: !held || (!!v && v[AT.r + 3] > 0.001) }); limb(r, `upperarm_${sd}`, `lowerarm_${sd}`, A2, sh, hand, pole, k_, e_); const H = B[`hand_${sd}`]; H.position.copy(e_); // and not through themselves (solid.js)
    const aimed = () => { body.point(dir, H.position, iron ? HOLD[iron.id].len : r.muzzle.position.z, up_, !!v && v[AT.d + 3] > 0.001); frame(dir, up_, qG); H.quaternion.copy(qG); if (iron) H.quaternion.multiply(E3(HOLD[iron.id].tilt, 0, 0, q_)); H.quaternion.multiply(q_.copy(r.gunMount.quaternion).invert()); };
    if (held) aimed(); else { const F = B[`lowerarm_${sd}`].quaternion, k = s * PALM * (loose && !flinch ? 1 - Math.max(up, long && armed && !iron ? 1 : 0) : 0); if (k) { off.subVectors(e_, k_).normalize(); F.premultiply(q_.setFromAxisAngle(off, k * 0.45)); } H.quaternion.copy(F); if (k) H.quaternion.premultiply(q_.setFromAxisAngle(off, k * 0.55)); }
    if (body.palm(sd, H.position, H.quaternion, !held, fast) > 0.001) { hand.copy(H.position); limb(r, `upperarm_${sd}`, `lowerarm_${sd}`, A2, sh, hand, pole, k_, e_); H.position.copy(e_); if (held) aimed(); }
    if (held) grip.copy(r.gunMount.position).applyQuaternion(H.quaternion).add(H.position);
  }
}
// d turns that far towards to, along an arc
const arc = (d, to, k) => { const q = q_.setFromUnitVectors(d, to); return d.applyQuaternion(qA.identity().slerp(q, k)).normalize(); }, qA = new THREE.Quaternion();
// the same for what is in the right hand: when the way there would go through their own chest, it goes round by the front
const PAST = V(-0.55, -0.42, 0.72).normalize(), mid = V(), round = (d, to, k) => { mid.addVectors(d, to).normalize(); if (mid.z > 0.25 || mid.x < -0.3 || mid.y > 0.6) return arc(d, to, k); return k < 0.5 ? arc(d, PAST, 2 * k) : arc(d.copy(PAST), to, 2 * k - 1); };
const SPINE = [['spine_01', 0.3], ['spine_02', 0.65], ['spine_03', 1], ['neck_01', 1]], SIDES = [['r', -1], ['l', 1]], Y = V(0, 1, 0); // the right hand first: the left one looks for the barrel
const feet = { l: V(), r: V() }, swung = V(), LIES = 0.13, ID = new THREE.Quaternion(), qT = new THREE.Quaternion(), qF_ = new THREE.Quaternion();
