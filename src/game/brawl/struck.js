import * as THREE from 'three';
import { aim } from '../wounds.js';
import { Balance } from './balance.js';
import { Give, TAKES } from './impact.js';

// ---------------------------------------------------------------------------
// What a hit does to somebody, worked out as it happens: nothing in here is a
// recorded movement. The push goes in exactly where the wound is (wounds.js aim),
// into a body with its own weights and lengths (bodyOf). From there on
//   impact.js    how the hit throws the trunk, the head and the arms about
//   balance.js   where the middle of them goes, and where the feet have to go
//   Struck       what the muscles want meanwhile: lean against it, swing the arms
//                the way that helps, fold round the place that hurts, get a hand
//                on it if one can reach, look up again. The weights decide how
//                much of that they get. Then they straighten up and walk back
//   Knocked      an animal: every part of it is one of the weights
// hit({ from, to, limb, push, type, blast }) -> { seed, aim } for wounds.js
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, near = (k, dt) => 1 - Math.exp(-dt * k), ax = V(), o3 = [0, 0, 0], _v = V(), _w = V(), _n = V(), _q = Q(), _p = Q();
const spun = (t, q) => { const l = Math.hypot(t[0], t[1], t[2]); return l < 1e-7 ? q.identity() : q.setFromAxisAngle(ax.set(t[0] / l, t[1] / l, t[2] / l), l); };
const ON = { pelvis: 0, spine_01: 0, spine_02: 1, spine_03: 1, neck_01: 1, clavicle_l: 1, clavicle_r: 1, head: 2, upperarm_l: 3, lowerarm_l: 4, hand_l: 4, upperarm_r: 5, lowerarm_r: 6, hand_r: 6 }, IS = ['hips', 'chest', 'head', 'arm', 'fore', 'arm', 'fore'];
// How much of somebody each part is (Winter's table, for 72 kg), the legs apart: they are under the hips and hold them. w: how fast the muscles
// bring it where they want it, z: how much that is braked, most: how far it goes
const N0 = [
  { m: 20, long: 0.3, thin: 0.17, w: 9, z: 0.85, most: 0.5, up: -1 }, { m: 21, long: 0.46, thin: 0.2, w: 7.4, z: 0.72, most: 0.95, up: 0 }, { m: 5.8, long: 0.24, thin: 0.1, w: 9.5, z: 0.55, most: 0.85, up: 1 },
  { m: 2, long: 0.29, thin: 0.05, w: 7.5, z: 0.55, most: 1.25, up: 1 }, { m: 1.6, long: 0.3, thin: 0.045, w: 9.5, z: 0.55, most: 1.1, up: 3 }, { m: 2, long: 0.29, thin: 0.05, w: 8.5, z: 0.58, most: 1.15, up: 1 }, { m: 3.2, long: 0.36, thin: 0.05, w: 10, z: 0.6, most: 0.9, up: 5 }, // the right one has a gun in it
];
const GOES = 0.8; // the feet give a little under them, and that takes some of it
const LEG0 = [['thigh', 'calf', 0.43, 7.2], ['calf', 'foot', 0.5, 4.4]]; // from, to, where the middle of it is, kg
// b: the build of a look (physique.js), as far as it has one
export function bodyOf(b, { her = false, heavy = false } = {}) {
  b ||= {}; const t = b.tall || 1, box = (a) => (Array.isArray(a) ? a[0] * a[1] : (a || 1) ** 2), k = (her ? 0.84 : 1) * t, chest = k * box(b.chest) * (b.shoulder || 1), belly = k * box(b.waist) * (1 + (b.belly || 0) * 2), arms = k * box(b.arms) * (her ? 0.86 : 1), legs = k * box(b.legs), hard = heavy ? 1.22 : 1; // hard: plates
  return { m: [((belly + legs) / 2) * hard, chest * hard, t * (heavy ? 1.3 : 1), arms, arms * hard, arms, arms * hard], legs: legs * hard, brawn: clamp((heavy ? 1.12 : 1) * Math.sqrt(arms / k), 0.85, 1.2) };
}

export class Struck {
  constructor(p, { body = bodyOf(), hip = 0.92 } = {}) {
    this.p = p; this.body = body; this.g = new Give(N0.map((b, i) => ({ ...b, m: b.m * body.m[i], c: [0, 0, 0], at: [0, 0, 0], dir: [0, 1, 0] })), { stand: [11, 11, 0.9] }); this.legs = LEG0.map((l) => [l[0], l[1], l[2], l[3] * body.legs]); this.kg = this.g.N.reduce((a, b) => a + b.m, 0) + 2 * this.legs.reduce((a, l) => a + l[3], 0);
    this.B = new Balance({ hip: hip * 1.05 }); this.room = 0.8; this.jerks = 0; this.was = null; this.back = this.hang = false; this.off = { x: 0, z: 0 }; this.walk = 0; this.lead = [0, 0]; this.pain = { k: 0, t: 9, hold: 0 }; this.arc = 0; this.wh = 0; this.dip = 0; this.drop = 0; this.knee = this.kneeT = this.kneel = 0; this.s = this.lop = 1; this.fall = [0, 0]; this.tone = 1; this.brisk = 0; this.touch = { k: 0, on: null, sd: '', p: V() }; 
    this.out = { hip: V(), P: Q(), C: Q(), H: Q(), l: { a: Q(), f: Q() }, r: { a: Q(), f: Q() }, up: 1, knee: 0, rear: 'r', arms: { l: { k: 0, p: V() }, r: { k: 0, p: V() } }, touch: this.touch };
  }
  get on() { return this.B.on || this.lies || this.g.on || this.back || this.jerks > 0 || this.pain.k > 0.01 || this.drop > 0.01 || this.wh > 0.01 || this.knee > 0.01 || Math.abs(this.dip) > 0.002; }
  get plant() { return this.B.on ? this.B.f : null; } // for gait.js
  // from the world into their own space, and back
  mine(x, z, o) { const c = Math.cos(this.p.h), s = Math.sin(this.p.h); o[0] = x * c - z * s; o[1] = x * s + z * c; return o; }
  world(x, z, o) { const c = Math.cos(this.p.h), s = Math.sin(this.p.h); o[0] = x * c + z * s; o[1] = -x * s + z * c; return o; }
  // where all of it is right now
  read() {
    const B = this.p.r.bones, N = this.g.N, at = (i, b) => { const p = B[b].position; N[i].at[0] = p.x; N[i].at[1] = p.y; N[i].at[2] = p.z; }, mid = (i, a, b, k, dy = 0) => { const p = _v.lerpVectors(a, b, k); N[i].c[0] = p.x; N[i].c[1] = p.y + dy; N[i].c[2] = p.z; ax.subVectors(b, a).normalize(); N[i].dir[0] = ax.x; N[i].dir[1] = ax.y; N[i].dir[2] = ax.z; };
    at(0, 'pelvis'); mid(0, B.pelvis.position, B.spine_02.position, 0.1); at(1, 'spine_01'); mid(1, B.spine_01.position, B.neck_01.position, 0.6); at(2, 'neck_01'); mid(2, B.neck_01.position, B.head.position, 1, 0.08);
    for (const [s, i] of [['l', 3], ['r', 5]]) { at(i, `upperarm_${s}`); mid(i, B[`upperarm_${s}`].position, B[`lowerarm_${s}`].position, 0.5); at(i + 1, `lowerarm_${s}`); mid(i + 1, B[`lowerarm_${s}`].position, B[`hand_${s}`].position, 0.65); const u = N[i].dir, f = N[i + 1].dir, h = ax.set(u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]); if (h.lengthSq() < 1e-4) h.set(1, 0, 0); h.normalize(); N[i + 1].hinge = [h.x, h.y, h.z]; }
    this.g.weigh();
  }
  seat() { const B = this.p.r.bones; return _n.addVectors(B.thigh_l.position, B.thigh_r.position).multiplyScalar(0.5); } // between the two hip joints
  // how far the middle of all of it is from the hips, as they stand at the moment: whoever bends forward has the hips further back
  middle(o) {
    const B = this.p.r.bones, P = this.seat(), N = this.g.N; let x = 0, z = 0; const add = (m, a, b, k) => { x += m * (a.x + (b.x - a.x) * k - P.x); z += m * (a.z + (b.z - a.z) * k - P.z); };
    add(N[0].m, P, B.spine_02.position, 0.1); add(N[1].m, B.spine_01.position, B.neck_01.position, 0.6); add(N[2].m, B.neck_01.position, B.head.position, 1.2); for (const [s, i] of [['l', 3], ['r', 5]]) { add(N[i].m, B[`upperarm_${s}`].position, B[`lowerarm_${s}`].position, 0.44); add(N[i + 1].m, B[`lowerarm_${s}`].position, B[`hand_${s}`].position, 0.7); for (const [a, b, k, m] of this.legs) add(m, B[`${a}_${s}`].position, B[`${b}_${s}`].position, k); }
    o[0] = x / this.kg; o[1] = z / this.kg; return o;
  }
  // from now on the feet go where the weight wants them
  begin() {
    if (this.B.on || this.p.G.first) return this.B.on; if (!this.g.on) this.read(); const p = this.p, F = p.G.f, P = this.seat(), [x, z] = this.world(P.x, P.z, [0, 0]), m = this.world(...this.middle(this.lead), [0, 0]), gx = p.x + this.off.x, gz = p.z + this.off.z; this.back = false; if (this.arc < 0.1) { this.s = Math.random() < 0.5 ? 1 : -1; this.lop = 0.75 + Math.random() * 0.5; } this.B.start({ x: gx + x + m[0], z: gz + z + m[1], h: p.h, l: [F.l.x, F.l.z, F.l.yaw], r: [F.r.x, F.r.z, F.r.yaw] }); for (const s of ['l', 'r']) if (F[s].lift > 0.02) { this.B.lifts(s, F[s].x, F[s].z, 0.12); this.B.steps = 0; }
    return true;
  }
  hit({ from, to, limb, push = 40, type = 'kinetic', blast = null, held = false }) {
    const r = this.p.r, B = r.bones, seed = (Math.random() * 256) | 0, a = aim(r, { from, to, limb, seed }), b = B[a.bone], P = a.p.clone().applyQuaternion(b.quaternion).add(b.position), d = a.d.clone().applyQuaternion(b.quaternion).normalize(), h = this.p.h; this.read(); this.J = [0, 0, 0]; const low = this.p.flat > 0.3, was = this.was; let part, swept = null;
    if (blast) { d.set(blast.x * Math.cos(h) - blast.z * Math.sin(h), 0.32, blast.x * Math.sin(h) + blast.z * Math.cos(h)).normalize(); this.at(1, B.spine_02.position, d, push * 0.42); this.at(0, B.pelvis.position, d, push * 0.33); for (const s of ['l', 'r']) this.leg(s, B[`calf_${s}`].position, d, push * 0.14); part = 'chest'; }
    else {
      const i = ON[a.bone], s = a.bone.at(-1), k = held ? 0.55 : 1; if (i == null) { swept = this.leg(s, P, d, push * TAKES.leg * k); part = 'leg'; } else { part = IS[i]; this.at(i, P, d, push * TAKES[IS[i]] * k); if (i > 2 && limb !== 'arm') this.at(1, _w.copy(P).addScaledVector(d, Math.max(0, (B.spine_02.position.z - P.z) * d.z + (B.spine_02.position.x - P.x) * d.x)), d, push * 0.55 * k); } if (held) this.at(1, B.spine_02.position, d, push * 0.3); // an arm in the way does not stop it, the rest goes on into the chest behind it. A plate hands it on to all of them
    }
    this.was = part; if (type === 'shock') this.jerks = 0.55; const J = this.J, v = this.g.v, all = this.kg, sev = Math.hypot(J[0], J[2]) / 72, light = part === 'head' ? 1.75 : 1; // light: a blow to the head takes more of their balance than of anything else
    if (!low && this.begin()) { // all of them goes the way it was pushed. The rest is how the parts move against that
      const w = this.world(J[0] / all, J[2] / all, [0, 0]); this.B.push(w[0] * light * GOES, w[1] * light * GOES); if (swept) { const f = this.world(swept[1], swept[2], [0, 0]); this.B.sweep(swept[0], f[0], f[1]); } v[0] -= J[0] / all; v[2] -= J[2] / all;
      this.B.late = (0.062 + Math.random() * 0.034) * (1 + 0.5 * (this.p.worn || 0)); this.tone = (0.9 + Math.random() * 0.2) * this.body.brawn * (1 - 0.22 * (this.p.worn || 0));
    }
    // ---- where it hurts: how far from the middle of the trunk that is, and which way
    const N = this.pain, size = this.p.r.size || 1, thick = (part === 'chest' || part === 'hips' ? 0.13 : part === 'leg' ? 0.07 : part === 'head' ? 0.1 : 0.045) * size, S = P.clone().addScaledVector(d, -thick); // on the skin, where it went in
    const up = clamp((S.y - B.pelvis.position.y) / Math.max(0.1, B.neck_01.position.y - B.pelvis.position.y), 0, 1), n = _n.subVectors(S, _v.lerpVectors(B.pelvis.position, B.neck_01.position, up)).setY(0), l = n.length() || 1, k = clamp(0.34 + sev * 0.42, 0, 1) * (held ? 0.45 : 1) * (part === 'leg' ? 0.9 : 1);
    const same = N.t < 0.5 && was === part; if (k > N.k * 0.8 || N.t > 0.4) { N.k = Math.max(k, N.t < 1 ? N.k * 0.9 : 0); N.x = n.x / l; N.z = n.z / l; N.high = clamp((S.y - B.pelvis.position.y) / Math.max(0.1, B.neck_01.position.y - B.pelvis.position.y), -0.6, 1.4); N.part = part; N.bone = a.bone; N.hold = 0.42 + 0.5 * k + Math.random() * 0.25; this.reach(S, d); } N.t = same ? Math.min(N.t, 0.14) : Math.min(N.t, 0); // a burst is one long pain
    // the hardest ones, a bad leg or somebody who has little left: on one knee
    const chance = part === 'leg' ? sev * 0.55 : ss(1.5, 2.6, sev) * 0.75 + ss(0.55, 0.95, this.p.worn || 0) * ss(0.5, 1.2, sev) * 0.6; if (!low && !held && !this.kneel && Math.random() < chance) this.kneel = 0.45 + Math.random() * 0.5; return { seed, aim: a };
  }
  at(i, p, d, k) { this.g.hit(i, [p.x, p.y, p.z], [d.x * k, d.y * k, d.z * k]); if (this.J) { this.J[0] += d.x * k; this.J[1] += d.y * k; this.J[2] += d.z * k; } }
  // a leg is held by the hip above and the ground below. What the ground does not hold goes away from under them -> [which, how fast]
  leg(s, p, d, k) {
    const B = this.p.r.bones, a = B[`thigh_${s}`].position, e = B[`foot_${s}`].position, u = clamp((a.y - p.y) / Math.max(0.2, a.y - e.y), 0, 1), v = Math.max(0, k * (0.35 + 0.65 * u) - 5) / (7 * this.body.legs); this.at(0, a, d, k * (1 - 0.6 * u)); this.g.lame([a.x, a.y, a.z], clamp(k / (48 * this.body.legs), 0.25, 1), 0.2 + Math.min(0.25, k * 0.002)); return [s, clamp(d.x * v, -2.4, 2.4), clamp(d.z * v, -2.4, 2.4)];
  }
  // which hand gets there, if any: one that has nothing in it, is not the arm that was hit, is long enough and does not have to go through them
  reach(P, d) {
    const p = this.p, B = p.r.bones, T = this.touch; T.sd = ''; T.at = null; let best = 0.66 * (p.r.size || 1); for (const s of ['l', 'r']) { if (s === 'r' && !p.arm && (p.gun || p.iron)) continue; if (this.pain.bone.endsWith(`arm_${s}`) || this.pain.bone === `hand_${s}`) continue; const S = B[`upperarm_${s}`].position, l = Math.hypot(P.x - S.x, P.y - S.y, P.z - S.z), L = _w.subVectors(B.upperarm_l.position, B.upperarm_r.position).setY(0).normalize(), C = B.spine_02.position, behind = (P.z - C.z) * L.x - (P.x - C.x) * L.z < -0.05 && P.y > B.pelvis.position.y - 0.1; if (l < best && !behind) { best = l; T.sd = s; } }
    if (T.sd) { T.on = this.pain.bone; const b = B[T.on]; T.p.copy(P).addScaledVector(d, -0.03).sub(b.position).applyQuaternion(_q.copy(b.quaternion).invert()); }
  }
  // the gun pushes back: a little into the arm, and what is left into all of them
  recoil(push, aim) { this.read(); const p = this.p.r.bones.hand_r.position; this.J = null; const v = this.g.v, d = _w.copy(aim).multiplyScalar(-1); this.g.hit(6, [p.x, p.y, p.z], [d.x * push, d.y * push + push * 0.2, d.z * push], 0.3); if (push > 15 && this.begin()) { const w = this.world((d.x * push) / this.kg, (d.z * push) / this.kg, [0, 0]); this.B.push(w[0], w[1]); v[0] -= (d.x * push) / this.kg; v[2] -= (d.z * push) / this.kg; this.B.late = 0; } }
  // they throw themselves that way, vx, vz in the world
  dive(vx, vz) { if (this.p.flat > 0.3 || !this.begin()) return; this.B.push(vx, vz); this.B.late = 0; const [x, z] = this.mine(vx, vz, [0, 0]), v = this.g.v; v[3] -= z * 0.9; v[5] += x * 0.9; v[6] += z * 0.5; v[8] -= x * 0.5; this.g.on = true; } // the hips go first and the head stays behind for a moment
  // on the ground, that far from home, and on their feet again: from here on they walk
  lie(x, z) { this.B.stop(); this.g.stop(); this.back = false; this.lies = true; this.off.x = x; this.off.z = z; this.drop = this.arc = this.dip = this.wh = this.knee = this.kneel = this.kneeT = 0; this.pain.k = 0; this.touch.k = 0; for (const s of ['l', 'r']) this.out.arms[s].k = 0; }
  stand() { this.lies = false; this.back = true; this.walk = 0; }
  // enough of that, there is something to do
  hurry() { this.brisk = 1; }

  step(dt) {
    const { g, B, p, pain: N } = this; if (!this.on) { this.brisk = 0; this.off.x = this.off.z = 0; return null; } const fast = this.brisk ? 4 : 1; if (this.sent) this.sent -= dt;
    if (this.jerks > 0) { const n = Math.floor(this.jerks * 15); this.jerks -= dt; if (Math.floor(this.jerks * 15) !== n) { const k = Math.min(1, this.jerks * 3); g.N.forEach((b, i) => { for (let j = 0; j < 3; j++) g.v[3 + i * 3 + j] += (Math.random() - 0.5) * k * [1.2, 2.4, 6, 8, 9, 8, 7][i]; b.slack = Math.min(b.slack, 0.2); }); g.on = true; } } // current: every muscle pulls, and not together
    const j3 = g.jolt; if (B.on) {
      B.sink = this.limp ? this.limp * 0.42 : 0.05 * N.k * ss(0.1, 0.4, N.t); B.step(dt, { x: p.x, z: p.z, h: p.h, most: this.room }); this.off.x = B.c[0] - p.x; this.off.z = B.c[1] - p.z; this.mine(B.a[0], B.a[1], o3); j3[0] = clamp(o3[0], -14, 14); j3[2] = clamp(o3[1], -14, 14); j3[1] = 0; g.on = true; this.wh = 1; this.dip = B.y; while (B.down.length) { const s = B.down.pop(), F = B.f[s]; g.v[1] -= F.hit * 0.25; p.scuff?.(F, F.hit); } // a foot lands: what is above it swings on
    } else { j3.fill(0); this.wh *= Math.exp(-dt * 5 * fast); this.dip *= Math.exp(-dt * 6 * fast); }
    this.want(dt, fast); g.step(dt);
    // ---- safe again. A moment to get their breath, and then they walk back to where they belong
    if (B.on && !this.limp && this.kneel <= 0 && this.knee < 0.12 && (B.steady > (this.brisk ? 0.02 : 0.12 + 0.45 * N.k) || B.t > 3)) { B.stop(); this.back = true; this.walk = 0; }
    if (this.back) { const o = this.off, l = Math.hypot(o.x, o.z), most = this.brisk ? 1.7 : 0.95; if (l < 0.012) { o.x = o.z = 0; this.back = false; } else { this.walk = Math.min(most, this.walk + dt * 2.6, l < 0.12 ? 0.13 + l : Math.sqrt(l * 3.4)); const k = Math.max(0, l - this.walk * dt) / l; o.x *= k; o.z *= k; } }
    return this.out;
  }
  // what the muscles are after. It all follows from which way they are falling and where it hurts
  want(dt, fast) {
    const { g, B, p, pain: N } = this, G = g.N, lost = B.on ? B.lost : 0; N.t = B.on && B.steady < 0.05 && !this.brisk ? Math.min(N.hold, N.t + dt) : N.t + dt * fast; let w = N.k * ss(0.08, 0.3, N.t) * (1 - ss(N.hold, N.hold + 0.75, N.t)); if (N.t > N.hold + 0.75) N.k = 0;
    // ---- the fall, in their own space: [to their left, ahead], one long at most
    const F = this.fall; if (B.on) { this.mine(B.v[0] / B.w + B.way[0], B.v[1] / B.w + B.way[1], o3); const l = Math.hypot(o3[0], o3[1]) || 1, k = near(13, dt); if (l > 0.05) { F[0] += (o3[0] / l - F[0]) * k; F[1] += (o3[1] / l - F[1]) * k; } }
    const [fx, fz] = F, landed = B.on && B.steps > 0 ? ss(0, 0.1, Math.min(B.f.l.since, B.f.r.since)) : 0, stiff = lost * (0.25 + 0.75 * landed) * 0.55; // once a foot is down they lean against it
    let hx = 0, hz = 0, cx = 0, cy = 0, cz = 0, nx = 0, ny = 0, nz = 0; cx -= fz * stiff; cz += fx * stiff; hx += fz * lost * 0.1; hz -= fx * lost * 0.1; cy += this.s * lost * 0.16 * Math.abs(fz) + fx * lost * 0.2; nx += fz < 0 ? -fz * lost * 0.22 : -fz * lost * 0.4; // chin in when it goes backwards, head up when it goes forwards
    // ---- the pain: they fold towards it, the lower it is the further, and turn that shoulder in. On the back they arch away from it
    if (w > 0.001) {
      const low = clamp(1.05 - N.high, 0, 1), leg = N.part === 'leg', head = N.part === 'head', arm = N.part === 'arm' || N.part === 'fore', deep = w * (leg ? 0.46 : head ? 0.34 : 0.34 + 0.52 * low); cx += N.z >= 0 || leg || head ? deep * (0.45 + 0.55 * Math.abs(N.z)) : -deep * 0.75 * Math.abs(N.z); cz -= N.x * deep * (arm ? 0.55 : 0.7); cy += N.x * w * (arm ? 0.34 : 0.2 * (1 - low)) * (N.z >= 0 ? 1 : -1); hx -= deep * 0.16;
      if (head) { nx += w * 0.4 * (N.z >= 0 ? 1 : -0.3); nz += -N.x * w * 0.3; ny += -N.x * w * 0.35; } else { nx += w * 0.26 * (1 - ss(0.35, 0.8, N.t / Math.max(0.3, N.hold))); ny += (leg ? 0.3 : 0.5) * N.x * w * (1 - ss(0.4, 0.9, N.t / Math.max(0.3, N.hold))); } // a look at it, and then up again
    }
    if (this.limp) { const k = this.limp; cx += 0.55 * k * (fz < -0.3 ? -0.4 : 1); nx += 0.5 * k; cz += 0.2 * this.s * k; }
    const eyes = (0.35 + 0.55 * ss(0.4, 0.95, N.t / Math.max(0.3, N.hold))) * (1 - (this.limp || 0)); nx -= (cx + hx) * eyes; ny -= cy * 0.8 * eyes; nz -= cz * 0.5 * eyes; // whoever did it is still there
    const k = near((lost > 0.3 || N.t < 0.5 ? 9 : 3.6) * fast * this.tone, dt), set = (i, x, y, z) => { const q = G[i].goal; q[0] += (x - q[0]) * k; q[1] += (y - q[1]) * k; q[2] += (z - q[2]) * k; if (Math.abs(q[0]) + Math.abs(q[1]) + Math.abs(q[2]) < 0.002 && !x && !y && !z) q.fill(0); else g.on = true; }; set(0, hx, 0, hz); set(1, cx, cy, cz); set(2, nx, ny, nz);
    // ---- the arms turn the way that pushes the middle of them back: from where they hang forward and up when they fall backwards, back and up when they fall forwards, out and up on the other side when it is sideways
    const need = B.on ? clamp(Math.hypot(B.way[0], B.way[1]) / 0.3, 0, 1) : 0; this.arc = clamp(this.arc + (need > 0.12 ? need * 10 : -(1.2 + 2.6 * this.arc) * fast) * dt, 0, 2.1); const A = ss(0, 0.9, this.arc) * (this.limp ? 1 - this.limp : 1), O = this.out.arms;
    for (const [sd, s] of [['l', 1], ['r', -1]]) { const a = O[sd], f = Math.PI + this.arc * (s === this.s ? 1 : 0.72) * this.lop * (sd === 'r' ? 0.72 : 1), R = 0.34 + 0.05 * this.arc * (s === this.s ? 1 : 0.3), side = 0.2 + 0.22 * Math.abs(fz) + 0.1 * A; let x = Math.sin(f) * fx * R, z = Math.sin(f) * fz * R; if (x * s < 0) x *= 0.25; /* not through themselves */ a.p.set(x + s * side, Math.cos(f) * R * 0.86, z + 0.06); a.k = A * (sd === 'r' ? 0.72 : 1); }
    // ---- the hand on it, as soon as they do not need it to stay up
    const H = this.touch, on = H.sd && w > 0.05 && N.t > 0.16 && !this.limp ? (1 - ss(0.35, 0.8, lost)) * ss(0.05, 0.3, w) : 0; H.k += (on - H.k) * near(on > H.k ? 8 : 4.5 * fast, dt); if (H.k < 0.004) H.k = 0;
    // ---- the gun comes off the line, and back on it when they have found it again
    const gone = this.sent > 0 ? 0 : Math.max(ss(0.12, 0.5, lost), N.t < N.hold ? ss(0.12, 0.45, w) * 0.9 : 0, this.limp || 0); this.drop += (gone - this.drop) * near(gone > this.drop ? 13 : 3.4 * fast, dt); if (this.drop < 0.004 && !gone) this.drop = 0;
    // ---- down on one knee, and up again with a hand on the other one
    if (this.kneel > 0) { if (B.steady > 0.03 || N.t > 0.9 || !B.on) { this.kneeT = 1; if (this.knee > 0.8) this.kneel -= dt * (this.brisk ? 3 : 1); if (this.kneel <= 0) this.kneeT = 0; } } else this.kneeT = 0; this.knee += (this.kneeT - this.knee) * near(this.kneeT ? 7.5 : 3.1 * fast, dt); if (this.knee < 0.004 && !this.kneeT) this.knee = 0;
  }
  // how far all of them are from where they belong, in the world
  gone(o) { o.x = this.off.x; o.z = this.off.z; return o; }
  // for stance.js, once the feet know where they are
  pose(G) {
    const g = this.g, q = g.q, K = this.out, w = this.wh, m = this.lead; if (this.B.on) { this.middle(o3); const k = 0.35; m[0] += (o3[0] - m[0]) * k; m[1] += (o3[1] - m[1]) * k; } // the middle of them is where the feet have it, so the hips are wherever that puts them
    K.hip.set(q[0] - w * (G.hip[0] + m[0]), q[1] + this.dip, q[2] - w * (G.hip[2] + m[1])); spun(g.turn(0, o3), K.P); K.C.copy(K.P).multiply(spun(g.turn(1, o3), _q)); K.H.copy(K.C).multiply(spun(g.turn(2, o3), _q));
    for (const [s, i] of [['l', 3], ['r', 5]]) { const A = K[s]; spun(g.turn(i, o3), A.a); spun(g.turn(i + 1, o3), A.f); } K.up = 1 - this.drop; K.knee = this.knee; const F = G.f; K.rear = F.l.out.z < F.r.out.z ? 'l' : 'r'; return K;
  }
  // they go down now: how fast every joint is on its way, in the world
  speeds(names) { const g = this.g, B = this.p.r.bones, L = {}, W = this.B.on ? this.B.v : [0, 0], o = [0, 0]; for (const n of names) { const p = B[n].position, i = ON[n], v = g.speed(i ?? 0, [p.x, p.y, p.z], [0, 0, 0]); let vx = W[0], vz = W[1]; if (i == null && !n.startsWith('thigh')) { const F = this.B.f[n.at(-1)], k = n.startsWith('foot') ? 1 : 0.6; for (let j = 0; j < 3; j++) v[j] *= 1 - k; const s = F.down || !this.B.on ? 0 : 0.8 / F.T; vx = vx * (1 - k) + (F.tx - F.sx) * s * k; vz = vz * (1 - k) + (F.tz - F.sz) * s * k; } this.world(v[0], v[2], o); L[n] = V(o[0] + vx, v[1], o[1] + vz); } return L; }
}

// ---- on four, or eight. All in the axes of the world, round where it stands
const LEG = /^([fb][lr]|[lr]\d)$/, box = new THREE.Box3();
export class Knocked {
  constructor(b, names) {
    this.b = b; this.names = names.filter((n) => b.p[n]?.children.some((q) => q.isMesh)); const no = Object.fromEntries(this.names.map((n, i) => [n, i])), k = b.o.scale.x; this.no = no; this.form = this.names.map((n) => { const g = b.p[n].children.find((q) => q.isMesh).geometry; g.boundingBox || g.computeBoundingBox(); box.copy(g.boundingBox); return { c: box.getCenter(V()), h: box.getSize(V()).multiplyScalar(k / 2) }; });
    const up = (n) => { let q = b.p[n].parent; while (q) { const m = this.names.find((x) => b.p[x] === q); if (m) return no[m]; q = q.parent; } return -1; };
    const N = this.names.map((n, i) => { const { h } = this.form[i], s = [h.x, h.y, h.z].sort((p, q) => q - p); return { m: Math.max(0.05, 8 * h.x * h.y * h.z * 420), c: [0, 0, 0], at: [0, 0, 0], dir: [0, 1, 0], up: n === 'body' ? -1 : up(n), long: s[0] * 2, thin: Math.sqrt(s[1] * s[2]), w: n === 'body' ? 9 : LEG.test(n) ? 13 : n === 'head' ? 11 : 9, z: 0.5, most: n === 'body' ? 0.55 : LEG.test(n) ? 0.6 : 0.75 }; });
    this.g = new Give(N, { stand: [5.6, 10, 0.8] }); this.kg = N.reduce((a, x) => a + x.m, 0); const to = clamp(this.kg, 15, 200 + 160 * (b.scale || 1)); for (const x of N) x.m *= to / this.kg; this.kg = to; /* a box is not full to its corners */ this.keep = null; this.jerks = 0; this.last = 0;
  }
  get on() { return this.g.on || this.jerks > 0; }
  read() { const { b } = this, N = this.g.N; b.g.updateMatrixWorld(true); this.names.forEach((n, i) => { const o = b.p[n], F = this.form[i], c = _v.copy(F.c).applyMatrix4(o.matrixWorld); N[i].c = [c.x - b.x, c.y, c.z - b.z]; const p = ax.setFromMatrixPosition(o.matrixWorld); N[i].at = n === 'body' ? [...N[i].c] : [p.x - b.x, p.y, p.z - b.z]; const h = F.h; _v.set(h.x >= h.y && h.x >= h.z ? 1 : 0, h.y > h.x && h.y >= h.z ? 1 : 0, h.z > h.x && h.z > h.y ? 1 : 0).transformDirection(o.matrixWorld); N[i].dir = [_v.x, _v.y, _v.z]; }); this.g.weigh(); }
  hit({ from, to, limb, push = 40, type = 'kinetic', blast = null, held = false }) {
    const { b } = this; let a = null, n = 'body'; const P = V(), d = V(); this.read(); if (b.r) { const seed = (Math.random() * 256) | 0; a = { seed, aim: aim(b.r, { from, to, limb, seed }) }; n = a.aim.bone; P.copy(a.aim.p).divideScalar(b.o.scale.x).applyMatrix4(b.p[n].matrixWorld); d.copy(a.aim.d).transformDirection(b.p[n].matrixWorld); } else { if (limb === 'head' && b.p.head) n = 'head'; const c = this.g.N[this.no[n]].c; P.set(c[0] + b.x, c[1], c[2] + b.z); if (n === 'body' && to) P.lerp(_v.set(to.x, P.y, to.z), 0.5); d.subVectors(P, from || V(b.x, 1, b.z + 4)).normalize(); }
    if (blast) d.copy(blast).setY(0.35).normalize(); let i = this.no[n]; if (i == null) i = this.no.body; const thin = i === this.no.body ? 1 : n === 'head' ? 0.7 : 0.45; push *= held ? 0.6 : 1; this.g.hit(i, [P.x - b.x, P.y, P.z - b.z], [d.x * push * thin, d.y * push * thin * 0.5, d.z * push * thin]); if (type === 'shock') this.jerks = 0.5; this.last = push / this.kg; return a;
  }
  step(dt) { if (this.jerks > 0) { const g = this.g, n = Math.floor(this.jerks * 15); this.jerks -= dt; if (Math.floor(this.jerks * 15) !== n) { g.N.forEach((b, i) => { if (b.up >= 0) for (let j = 0; j < 3; j++) g.v[3 + i * 3 + j] += (Math.random() - 0.5) * 7 * Math.min(1, this.jerks * 3); }); g.on = true; } } this.g.step(dt); }
  // before the pose of this frame is put on: what was added in the last one comes off again
  clean() { if (!this.keep) return; this.names.forEach((n, i) => this.b.p[n].quaternion.copy(this.keep[i])); this.keep = null; }
  apply() {
    const { b, g } = this, q = g.q; b.g.position.x += q[0]; b.g.position.y += Math.max(-0.06 * b.scale, q[1]); b.g.position.z += q[2]; b.g.updateMatrixWorld(true); this.keep = this.names.map((n) => b.p[n].quaternion.clone()); const body = [...g.turn(this.no.body, o3)], ups = this.names.map((n) => b.p[n].parent.getWorldQuaternion(Q()));
    this.names.forEach((n, i) => { g.turn(i, o3); if (LEG.test(n)) for (let k = 0; k < 3; k++) o3[k] -= body[k] * 0.85; const u = ups[i]; spun(o3, _q); b.p[n].quaternion.premultiply(_p.copy(u).invert().multiply(_q).multiply(u)); }); // the legs stay where they stand
  }
}
