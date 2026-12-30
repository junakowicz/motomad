import * as THREE from 'three';
import { aim } from '../wounds.js';
import { Give, TAKES } from './impact.js';

// ---------------------------------------------------------------------------
// The weights and joints of impact.js put into a body, and what they do put back
// on its bones. The push goes in exactly where the wound is (wounds.js aim).
//   Struck    somebody on two legs. stance.js bends the bones, the feet go after a
//             body that is carried further than it can lean (gait.js)
//   Knocked   an animal: every part of it is one of the weights
// hit({ from, to, limb, push, type, blast }) -> { seed, aim } for wounds.js
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ax = V(), o3 = [0, 0, 0], _v = V(), _w = V(), _q = Q(), _p = Q();
const spun = (t, q) => { const l = Math.hypot(t[0], t[1], t[2]); return l < 1e-7 ? q.identity() : q.setFromAxisAngle(ax.set(t[0] / l, t[1] / l, t[2] / l), l); };
const ON = { pelvis: 0, spine_01: 0, spine_02: 1, spine_03: 1, neck_01: 1, clavicle_l: 1, clavicle_r: 1, head: 2, upperarm_l: 3, lowerarm_l: 4, hand_l: 4, upperarm_r: 5, lowerarm_r: 6, hand_r: 6 }, IS = ['hips', 'chest', 'head', 'arm', 'fore', 'arm', 'fore'];
const N0 = [ // kg, how long, how thick, how fast it comes back, how much that is braked, how far it goes
  { m: 27, long: 0.3, thin: 0.17, w: 10, z: 0.62, most: 0.42, up: -1 }, { m: 25, long: 0.46, thin: 0.21, w: 9.5, z: 0.55, most: 0.72, up: 0 }, { m: 6.2, long: 0.24, thin: 0.1, w: 12, z: 0.5, most: 0.85, up: 1 },
  { m: 2.3, long: 0.29, thin: 0.05, w: 9, z: 0.5, most: 1.25, up: 1 }, { m: 2, long: 0.3, thin: 0.045, w: 11, z: 0.5, most: 1.1, up: 3 }, { m: 2.3, long: 0.29, thin: 0.05, w: 10, z: 0.52, most: 1.15, up: 1 }, { m: 3.6, long: 0.36, thin: 0.05, w: 12, z: 0.55, most: 0.9, up: 5 }, // the right one has a gun in it
];

export class Struck {
  constructor(p, { kg = 1 } = {}) {
    this.p = p; this.g = new Give(N0.map((b) => ({ ...b, m: b.m * kg, c: [0, 0, 0], at: [0, 0, 0], dir: [0, 1, 0] }))); this.kg = kg; this.f = { l: this.foot(), r: this.foot() }; this.jerks = 0; this.calm = 9; this.was = null; this.e0 = null;
    this.out = { hip: V(), P: Q(), C: Q(), H: Q(), l: { a: Q(), f: Q() }, r: { a: Q(), f: Q() }, foot: { l: V(), r: V() } };
  }
  foot() { return { x: 0, y: 0, z: 0, vx: 0, vz: 0, t: 9 }; }
  get on() { return this.g.on || this.jerks > 0 || this.f.l.t < 9 || this.f.r.t < 9; }
  // where all of it is right now
  read() {
    const B = this.p.r.bones, N = this.g.N, at = (i, b) => { const p = B[b].position; N[i].at[0] = p.x; N[i].at[1] = p.y; N[i].at[2] = p.z; }, mid = (i, a, b, k, dy = 0) => { const p = _v.lerpVectors(a, b, k); N[i].c[0] = p.x; N[i].c[1] = p.y + dy; N[i].c[2] = p.z; ax.subVectors(b, a).normalize(); N[i].dir[0] = ax.x; N[i].dir[1] = ax.y; N[i].dir[2] = ax.z; };
    at(0, 'pelvis'); mid(0, B.pelvis.position, B.spine_02.position, 0.1); at(1, 'spine_01'); mid(1, B.spine_01.position, B.neck_01.position, 0.6); at(2, 'neck_01'); mid(2, B.neck_01.position, B.head.position, 1, 0.08);
    for (const [s, i] of [['l', 3], ['r', 5]]) { at(i, `upperarm_${s}`); mid(i, B[`upperarm_${s}`].position, B[`lowerarm_${s}`].position, 0.5); at(i + 1, `lowerarm_${s}`); mid(i + 1, B[`lowerarm_${s}`].position, B[`hand_${s}`].position, 0.65); const u = N[i].dir, f = N[i + 1].dir, h = ax.set(u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]); if (h.lengthSq() < 1e-4) h.set(1, 0, 0); h.normalize(); N[i + 1].hinge = [h.x, h.y, h.z]; }
    this.g.weigh();
  }
  hit({ from, to, limb, push = 40, type = 'kinetic', blast = null, held = false }) {
    const r = this.p.r, B = r.bones, seed = (Math.random() * 256) | 0, a = aim(r, { from, to, limb, seed }), b = B[a.bone], P = a.p.clone().applyQuaternion(b.quaternion).add(b.position), d = a.d.clone().applyQuaternion(b.quaternion).normalize(), h = this.p.h; if (!this.g.on) { this.e0 = null; } this.read();
    if (blast) { d.set(blast.x * Math.cos(h) - blast.z * Math.sin(h), 0.32, blast.x * Math.sin(h) + blast.z * Math.cos(h)).normalize(); this.at(1, B.spine_02.position, d, push * 0.42); this.at(0, B.pelvis.position, d, push * 0.33); for (const s of ['l', 'r']) this.leg(s, B[`calf_${s}`].position, d, push * 0.14); this.was = 'chest'; }
    else {
      const i = ON[a.bone], s = a.bone.at(-1), k = held ? 0.55 : 1; if (i == null) { this.leg(s, P, d, push * TAKES.leg * k); this.was = 'leg'; } else { this.was = IS[i]; this.at(i, P, d, push * TAKES[IS[i]] * k); if (i > 2 && limb !== 'arm') this.at(1, _w.copy(P).addScaledVector(d, Math.max(0, (B.spine_02.position.z - P.z) * d.z + (B.spine_02.position.x - P.x) * d.x)), d, push * 0.55 * k); } if (held) this.at(1, B.spine_02.position, d, push * 0.3); // an arm in the way does not stop it, the rest goes on into the chest behind it. A plate hands it on to all of them
    }
    if (type === 'shock') this.jerks = 0.55; this.calm = 0; return { seed, aim: a };
  }
  at(i, p, d, k) { this.g.hit(i, [p.x, p.y, p.z], [d.x * k, d.y * k, d.z * k]); }
  // a leg is held by the hip above and the ground below. What the ground does not hold goes away from under them
  leg(s, p, d, k) {
    const B = this.p.r.bones, a = B[`thigh_${s}`].position, e = B[`foot_${s}`].position, u = clamp((a.y - p.y) / Math.max(0.2, a.y - e.y), 0, 1), F = this.f[s], v = Math.max(0, k * (0.35 + 0.65 * u) - 5) / (7 * this.kg); this.at(0, a, d, k * (1 - 0.6 * u)); if (F.t >= 9) F.x = F.y = F.z = 0; F.vx = clamp(F.vx + d.x * v, -2.6, 2.6); F.vz = clamp(F.vz + d.z * v, -2.6, 2.6); F.t = 0; this.g.lame([a.x, a.y, a.z], clamp(k / (48 * this.kg), 0.25, 1), 0.2 + Math.min(0.25, k * 0.002));
  }
  step(dt) {
    const g = this.g, q = g.q, O = g.over; if (!this.on) { this.e0 = null; return null; } this.calm += dt;
    if (this.jerks > 0) { const n = Math.floor(this.jerks * 15); this.jerks -= dt; if (Math.floor(this.jerks * 15) !== n) { const k = Math.min(1, this.jerks * 3); g.N.forEach((b, i) => { for (let j = 0; j < 3; j++) g.v[3 + i * 3 + j] += (Math.random() - 0.5) * k * [1.2, 2.4, 6, 8, 9, 8, 7][i]; b.slack = Math.min(b.slack, 0.2); }); g.on = true; } } // current: every muscle pulls, and not together
    g.step(dt); const x = q[0] - O[0], z = q[2] - O[2], far = Math.hypot(x, z);
    if (far > 0.065) { const k = 1 - Math.exp(-dt * 9); O[0] += x * k; O[2] += z * k; const l = Math.hypot(O[0], O[2]); if (l > 0.45) { O[0] *= 0.45 / l; O[2] *= 0.45 / l; } } else if (this.calm > 0.4 && (O[0] || O[2])) { const k = Math.exp(-dt * 2.4); O[0] *= k; O[2] *= k; if (Math.hypot(O[0], O[2]) < 0.004) O[0] = O[2] = 0; }
    for (const s of ['l', 'r']) { const F = this.f[s]; if (F.t >= 9) continue; F.t += dt; const v = Math.hypot(F.vx, F.vz), w = Math.max(0, v - dt * 8.5); if (v > 0) { F.vx *= w / v; F.vz *= w / v; } F.x += F.vx * dt; F.z += F.vz * dt; let l = Math.hypot(F.x, F.z); if (F.t > 0.26 && w < 0.1) { const k = Math.exp(-dt * 7); F.x *= k; F.z *= k; l *= k; F.y += (Math.min(0.09, l * 0.5) - F.y) * (1 - Math.exp(-dt * 16)); } else F.y += (Math.min(0.05, w * 0.05) - F.y) * (1 - Math.exp(-dt * 20)); if (F.t > 0.3 && l < 0.004) { F.t = 9; F.x = F.y = F.z = F.vx = F.vz = 0; } }
    return this.out;
  }
  // how far the feet have to go after them, in the world
  gone(o) { const O = this.g.over, c = Math.cos(this.p.h), s = Math.sin(this.p.h); o.x = O[0] * c + O[2] * s; o.z = -O[0] * s + O[2] * c; return o; }
  // for stance.js, once the feet know where they are. way: where they want to be (stand)
  pose(G, way) {
    const g = this.g, q = g.q, O = g.over, K = this.out, fl = G.f.l.out, fr = G.f.r.out, ex = (fl.x + fr.x - way[0][0] - way[1][0]) / 2 + O[0], ez = (fl.z + fr.z - way[0][1] - way[1][1]) / 2 + O[2]; this.e0 ||= [ex, ez]; const w = Math.min(1, Math.max(Math.hypot(O[0], O[2]), Math.hypot(q[0], q[2])) / 0.05) * (1 - G.go); // the hips stand over the feet by themselves (gait.js): here they are where the push has brought them
    K.hip.set(q[0] - w * (ex - this.e0[0]) - O[0] * G.go, q[1], q[2] - w * (ez - this.e0[1]) - O[2] * G.go); spun(g.turn(0, o3), K.P); K.C.copy(K.P).multiply(spun(g.turn(1, o3), _q)); K.H.copy(K.C).multiply(spun(g.turn(2, o3), _q)); K.chest = Math.hypot(...g.turn(1, o3));
    for (const [s, i] of [['l', 3], ['r', 5]]) { const A = K[s]; spun(g.turn(i, o3), A.a); spun(g.turn(i + 1, o3), A.f); const F = this.f[s]; K.foot[s].set(F.x, F.y, F.z); } return K;
  }
  // they go down now: how fast every joint is on its way, in the world
  speeds(names) { const g = this.g, B = this.p.r.bones, c = Math.cos(this.p.h), s = Math.sin(this.p.h), L = {}; for (const n of names) { const p = B[n].position, i = ON[n], v = g.speed(i ?? 0, [p.x, p.y, p.z], [0, 0, 0]); if (i == null && !n.startsWith('thigh')) { const F = this.f[n.at(-1)], k = n.startsWith('foot') ? 1 : 0.6; for (let j = 0; j < 3; j++) v[j] *= 1 - k; v[0] += F.vx * k * 1.2; v[2] += F.vz * k * 1.2; } L[n] = V(v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c); } return L; }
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
