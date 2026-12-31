import * as THREE from 'three';
import { Tumble, asTurn, between, corners, reachOf, rot, back, mul } from './tumble.js';
import { Solid } from '../solid.js';
import { INK, REG, airs, bare, ball, born, branch, harm, hash, ink4, inside, lump, main, nearest, opened, paint, send, spill, take, touch } from '../wounds.js';

// ---------------------------------------------------------------------------
// Somebody of cubes (voxel.js) taken apart along their own bones. The mesh stays
// the one it was, on the same skeleton: a cut gives the cubes on either side to
// their own bones only and puts a surface between them, which shows what is in
// there (wounds.js knows). So it costs no more to draw than whoever stood there.
// How it falls is tumble.js. What is done to them, and when: endings.js.
//
//   prepare(r)            while loading: how heavy every part is and what it can lie on
//   const T = new Torn(r, { seed, dry, posts, inside })   from now on they fall
//     T.cut('neck', 'waist', ...)     comes off there, a little ragged
//     T.across(y, tilt)               the waist, cut straight through
//     T.shards(n)                     nothing holds any more: n loose pieces or so
//     T.hole(d, r) T.crater(d, ...)   and the other things that can be done to a chest
//     T.tone(how hard, ...parts)      how much they still hold themselves up
//     T.step(dt)                      T.at: where they are now, T.still
// Nothing of this is written down as a wound: nobody carries it home.
// ---------------------------------------------------------------------------
const WET = [76, 19, 14], DEEP = [44, 14, 11]; // darker than in wounds.js: there is so much more of it, and the sun is on it
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const SIDES = ['l', 'r'];
export const PARTS = ['hips', 'chest', 'head', ...SIDES.flatMap((s) => [`arm_${s}`, `fore_${s}`, `thigh_${s}`, `shin_${s}`])], NO = Object.fromEntries(PARTS.map((n, i) => [n, i]));
const LEAD = { hips: 'pelvis', chest: 'spine_03', head: 'head', arm: 'upperarm', fore: 'lowerarm', thigh: 'thigh', shin: 'calf' }, leadOf = (n) => { const [a, s] = n.split('_'); return LEAD[a] + (s ? `_${s}` : ''); };
const partOf = (b) => { const [a, s] = b.split('_'); return /^(pelvis|spine_01)$/.test(b) ? 0 : /^(spine|neck|clavicle)/.test(b) ? 1 : a === 'head' ? 2 : NO[`${{ upperarm: 'arm', lowerarm: 'fore', hand: 'fore', thigh: 'thigh', calf: 'shin', foot: 'shin', ball: 'shin' }[a]}_${s}`] ?? 1; };
// where they bend, and how far: a, b, the bone at the joint, a rotation from how they stand, x to the side, y up, z ahead
const BENDS = { waist: ['hips', 'chest', 'spine_02', [-0.5, -0.5, -0.45], [1.2, 0.5, 0.45]], neck: ['chest', 'head', 'head', [-0.6, -0.9, -0.5], [0.8, 0.9, 0.5]], ...Object.fromEntries(SIDES.flatMap((s) => [
  [`shoulder_${s}`, ['chest', `arm_${s}`, `upperarm_${s}`, [-2.6, -0.9, -0.25], [0.9, 0.9, 2.1]]], [`elbow_${s}`, [`arm_${s}`, `fore_${s}`, `lowerarm_${s}`, [-2.3, -0.9, -0.12], [0.05, 0.9, 0.12]]],
  [`hip_${s}`, ['hips', `thigh_${s}`, `thigh_${s}`, [-2, -0.8, -0.3], [0.4, 0.8, 0.9]]], [`knee_${s}`, [`thigh_${s}`, `shin_${s}`, `calf_${s}`, [-0.02, -0.25, -0.08], [2.4, 0.25, 0.08]]]])) };
const ARMS = [['upperarm_r', [0.6, 0.88], 0.045], ['lowerarm_r', [0.1, 0.45, 0.8], 0.008], ['upperarm_l', [0.6, 0.88], 0.045], ['lowerarm_l', [0.1, 0.45, 0.8], 0.008]], HIT = { d: 0, n: V(), s: null }, DEEPEST = V(), RUB = { d: 0, n: V(), i: 0, j: 0, u: 0, v: 0 };
const M = new THREE.Matrix4(), q_ = new THREE.Quaternion(), p_ = V(), s_ = V(), O = [0, 0, 0];

// ---- before it happens ----------------------------------------------------------------
// which part of the body every bone belongs to. What hangs on them (hair, coats) goes with what it hangs from
function owners(r) { const B = r.skel.bones, L = r.fly?.L || [], top = r.J.head; return Uint8Array.from(B, (b, i) => { if (b.name) return partOf(b.name); const l = L.find((q) => q.a === b || q.b === b); if (l) return partOf(l.c.bone); const e = r.skel.boneInverses[i].elements; return top && Math.hypot(e[12] + top.x, e[13] + top.y, e[14] + top.z) < 0.24 ? 2 : 1; }); }
// n parts out of a list that says which cell is whose (255: nobody's) -> weight, size, middle and corners of each
function weigh(v, P, n, loose = null) {
  const W = v.W, { nx, ny, cell, G } = W, dz = nx * ny, N = new Float64Array(n), S = new Float64Array(n * 3), lo = new Float64Array(n * 3).fill(1e9), hi = new Float64Array(n * 3).fill(-1e9);
  for (let c = 0; c < P.length; c++) { const p = P[c]; if (p === 255) continue; const z = (c / dz) | 0, y = ((c - z * dz) / nx) | 0, x = c % nx, o = p * 3; N[p]++; S[o] += x; S[o + 1] += y; S[o + 2] += z; if (loose && loose[main(W.si[W.near[c] - 1], W.sw[W.near[c] - 1])]) continue; if (x < lo[o]) lo[o] = x; if (x > hi[o]) hi[o] = x; if (y < lo[o + 1]) lo[o + 1] = y; if (y > hi[o + 1]) hi[o + 1] = y; if (z < lo[o + 2]) lo[o + 2] = z; if (z > hi[o + 2]) hi[o + 2] = z; }
  const by = Array.from({ length: n }, () => []); for (let k = 0; k < W.n; k++) { const c = W.at[k]; if (G[c] !== 1 || W.id[c] !== k + 1 || P[c] === 255 || (loose && loose[main(W.si[k], W.sw[k])])) continue; by[P[c]].push(c); }
  return by.map((L, p) => { const o = p * 3, m = N[p] || 1, C = [S[o] / m, S[o + 1] / m, S[o + 2] / m]; if (N[p] < 1) return null; const pts = corners((f) => { for (const c of L) { const z = (c / dz) | 0; f((c % nx) - C[0], (((c - z * dz) / nx) | 0) - C[1], z - C[2]); } }, 0.5).map((q) => q * cell);
    return { m: Math.max(0.4, N[p] * cell ** 3 * 1050), box: [0, 1, 2].map((i) => Math.max(cell * 0.6, ((hi[o + i] - lo[o + i] + 1) / 2) * cell * 0.88)), c: [(C[0] + W.x0 + 0.5) * cell, (C[1] + W.y0 + 0.5) * cell, (C[2] + W.z0 + 0.5) * cell], pts, reach: reachOf(pts), n: N[p] }; });
}
// a smooth body has no cells: boxes along its bones will do. Nothing can be taken off it
const THICK = { hips: [0.15, 0.12, 0.1], chest: [0.17, 0.2, 0.11], head: [0.09, 0.13, 0.11], arm: [0.05, 0.14, 0.05], fore: [0.045, 0.19, 0.045], thigh: [0.075, 0.21, 0.08], shin: [0.055, 0.24, 0.09] }, HEAVY = { hips: 14, chest: 26, head: 5, arm: 2.2, fore: 1.8, thigh: 8, shin: 5 };
function rough(r) { const B = r.bones, mid = (a, b, k) => { const p = B[a].position.clone(); if (b && B[b]) p.lerp(B[b].position, k); return p; }, at = { hips: mid('pelvis', 'spine_01', 0.4), chest: mid('spine_02', 'neck_01', 0.45), head: mid('head').add(V(0, 0.09, 0.03)) }; for (const s of SIDES) { at[`arm_${s}`] = mid(`upperarm_${s}`, `lowerarm_${s}`, 0.5); at[`fore_${s}`] = mid(`lowerarm_${s}`, `hand_${s}`, 0.75); at[`thigh_${s}`] = mid(`thigh_${s}`, `calf_${s}`, 0.5); at[`shin_${s}`] = mid(`calf_${s}`, `foot_${s}`, 0.6); }
  return PARTS.map((n) => { const [x, y, z] = THICK[n.split('_')[0]], pts = corners((f) => { for (const a of [-x, x]) for (const b of [-y, y]) for (const c of [-z, z]) f(a, b, c); }); return { m: HEAVY[n.split('_')[0]], box: [x, y, z], c: at[n].toArray(), pts, reach: reachOf(pts) }; }); }

const kept = new WeakMap();
export function prepare(r) {
  const v = r.vox, had = kept.get(r); if (had && had.v === v) { if (v) opened(v); return had; } const own = owners(r), L = r.fly?.L || [], loose = Uint8Array.from(r.skel.bones, (b) => (L.some((q) => q.a === b || q.b === b) ? 1 : 0)); let o;
  if (!v) o = { v, own, parts: rough(r), ref: r.skel.bones.map((b) => { b.updateMatrix(); return b.matrix.clone().invert(); }) };
  else { const W = opened(v), P = whose(W, own); o = { v, own, loose, P, parts: weigh(v, P, PARTS.length, loose), ref: v.skel.boneInverses }; } kept.set(r, o); return o;
}
const whose = (W, own) => { const P = new Uint8Array(W.G.length).fill(255), of = new Uint8Array(W.n); for (let k = 0; k < W.n; k++) of[k] = own[main(W.si[k], W.sw[k])]; for (let c = 0; c < P.length; c++) if (W.G[c] !== 2 && W.near[c]) P[c] = of[W.near[c] - 1]; return P; };

// ---- and then it does -------------------------------------------------------------------
export class Torn {
  // r.group is in the scene by itself, and they are in the pose it caught them in
  constructor(r, { seed = 1, dry = false, posts = [], inside: open = null } = {}) {
    const K = prepare(r), B = r.skel.bones, v = r.vox; this.r = r; this.v = v || null; this.K = K; this.seed = seed & 0xffff; this.how = { alive: false, seed: this.seed & 255, reg: REG.TORSO, dry }; this.dry = dry; this.dirty = false; this.spare = [];
    r.group.updateMatrixWorld(true); const parts = PARTS.map((n, i) => { const b = B.indexOf(r.bones[leadOf(n)]), k = K.parts[i] || { m: 1, box: [0.05, 0.05, 0.05], c: [0, 1, 0], pts: [0, 0, 0], reach: 0.05 }; M.copy(B[b].matrixWorld).multiply(K.ref[b]).decompose(p_, q_, s_); p_.set(...k.c).applyQuaternion(q_).add(V().setFromMatrixPosition(M)); return { ...k, name: n, p: p_.toArray(), q: q_.toArray() }; });
    this.bones = []; B.forEach((b, i) => { if (!b.name && r.fly?.L.some((q) => q.a === b || q.b === b)) return; const p = parts[K.own[i]]; b.getWorldPosition(p_); b.getWorldQuaternion(q_); const at = back(p.q, p_.x - p.p[0], p_.y - p.p[1], p_.z - p.p[2], [0, 0, 0]), [x, y, z, w] = p.q; this.bones.push({ b, p, at, q: mul([-x, -y, -z, w], q_.toArray()) }); });
    const joints = Object.entries(BENDS).map(([name, [a, b, at, lo, hi]]) => { const e = r.bones[at].getWorldPosition(V()), A = parts[NO[a]], D = parts[NO[b]], in_ = (p) => back(p.q, e.x - p.p[0], e.y - p.p[1], e.z - p.p[2], [0, 0, 0]), right = name.endsWith('_r'); return { name, a: NO[a], b: NO[b], pa: in_(A), pb: in_(D), lo: right ? [lo[0], -hi[1], -hi[2]] : [...lo], hi: right ? [hi[0], -lo[1], -lo[2]] : [...hi], tone: 60 }; });
    this.body = new Tumble({ parts, joints, posts, inside: open }); this.whole = true; for (const j of joints) for (let i = 0; i < 3; i++) { j.lo[i] = Math.min(j.lo[i], j.pose[i]); j.hi[i] = Math.max(j.hi[i], j.pose[i]); }
    r.group.position.set(0, 0, 0); r.group.quaternion.identity(); r.group.scale.set(1, 1, 1); r.group.updateMatrixWorld(true); this.pose();
  }
  part(n) { return this.body.parts[NO[n]]; }
  joint(n) { return this.body.joints.find((j) => j.name === n); }
  get at() { const p = this.body.parts[this.lead ?? 0].p; return p; }
  get still() { return this.body.still; }
  tone(k, ...names) { for (const j of this.body.joints) if (!names.length || names.some((n) => j.name.startsWith(n))) j.tone = k; this.body.wake(); }
  // from the world into the pose the cubes were laid in, as cells
  into(n, x, y, z) { const p = this.part(n), W = this.v.W; back(p.q, x - p.p[0], y - p.p[1], z - p.p[2], O); return W.cellOf(V(O[0] + p.c[0], O[1] + p.c[1], O[2] + p.c[2])); }
  way(n, d) { back(this.part(n).q, d.x, d.y, d.z, O); return V(...O).normalize(); }
  // and out again: a cell on part n, in the world
  out(n, c, o = V()) { const W = this.v.W, p = this.part(n), dz = W.nx * W.ny, z = (c / dz) | 0, y = ((c - z * dz) / W.nx) | 0; rot(p.q, (c % W.nx + W.x0 + 0.5) * W.cell - p.c[0], (y + W.y0 + 0.5) * W.cell - p.c[1], (z + W.z0 + 0.5) * W.cell - p.c[2], O); return o.set(O[0] + p.p[0], O[1] + p.p[1], O[2] + p.p[2]); }
  step(dt) { if (!this.body.still) { this.body.step(dt); if (dt > 0) this.beside(dt); this.r.fly?.step(this.r, dt, 0); this.pose(); } if (this.dirty) { this.dirty = false; send(this.v); } }
  // an arm that falls lies on them or beside them and not in them, and so do the legs: as thick as solid.js knows them to be. What has come off is tumble.js's business
  beside(dt) {
    const B = this.body, J = B.joints, S = (this.r.solid ||= new Solid(this.r)); if (!this.whole || !J.length) return; S.floor = -9; const least = 0.004 + 0.007 * ss(1.6, 3, B.t), hurt = new Set(); /* the longer they lie there, the less it matters */
    for (let n = 0; n < 3; n++) {
      this.pose(); S.begin(null); let any = false; for (const [b] of ARMS) S.set(S.of[b]);
      const off = (a, b, p, nrm, d) => { const A = [p.x - a.p[0], p.y - a.p[1], p.z - a.p[2]], C = [p.x - b.p[0], p.y - b.p[1], p.z - b.p[2]], N = [nrm.x, nrm.y, nrm.z], e = B.ease(a, A, N) + B.ease(b, C, N), l = Math.min(d, B.t < 0.1 ? 0.05 : Math.max(d * 0.45, 0.022 - 0.016 * ss(1.6, 3, B.t))) / e; B.shift(a, A, N, l); B.shift(b, C, N, -l); any = true; hurt.add(a); if (b.name.length > 5) hurt.add(b);
        if (n) return; for (let i = 0; i < 3; i++) { const g = (a.v[i] * a.m + b.v[i] * b.m) / (a.m + b.m), k = 0.12 + 0.3 * ss(1, 2.4, B.t); a.v[i] += (g - a.v[i]) * k; b.v[i] += (g - b.v[i]) * k; a.w[i] *= 1 - k; } /* cloth on cloth */ const v = (q, R) => [q.v[0] + q.w[1] * R[2] - q.w[2] * R[1], q.v[1] + q.w[2] * R[0] - q.w[0] * R[2], q.v[2] + q.w[0] * R[1] - q.w[1] * R[0]], va = v(a, A), vb = v(b, C), s = (va[0] - vb[0]) * N[0] + (va[1] - vb[1]) * N[1] + (va[2] - vb[2]) * N[2]; if (s >= 0) return; for (const [q, R, k] of [[a, A, -s / e], [b, C, s / e]]) { for (let i = 0; i < 3; i++) q.v[i] += N[i] * k * q.im; B.spin(q, (R[1] * N[2] - R[2] * N[1]) * k, (R[2] * N[0] - R[0] * N[2]) * k, (R[0] * N[1] - R[1] * N[0]) * k, O); for (let i = 0; i < 3; i++) q.w[i] += O[i]; } }; // and stops going in
      for (const [b, ks, soft] of ARMS) { const s = S.of[b], a = B.parts[partOf(b)], L = S.groups[b.at(-1)].filter((q) => B.parts[partOf(q.b)].group === a.group); for (const k of ks) for (const leg of soft > 0.02 ? [false, true] : [null]) { p_.copy(s.O).addScaledVector(s.A, k * s.len); const d = S.deep(p_, s.mean[Math.min(5, Math.floor(k * 6))] - (leg ? 0.01 : soft), leg === null ? L : L.filter((q) => (q.kind === 'leg') === leg), HIT); if (d > least && HIT.s) off(a, B.parts[partOf(HIT.s.b)], p_, HIT.n, d); }
        if (!b.startsWith('lower')) continue; const H = this.r.bones[`hand_${b.at(-1)}`]; let most = least + 0.002, on = null; for (const c of S.hands[b.at(-1)]) { s_.copy(c).applyQuaternion(H.quaternion).add(H.position); const d = S.deep(s_, 0.004, L, HIT); if (d > most) { most = d; on = HIT.s; p_.copy(s_); DEEPEST.copy(HIT.n); } } if (on) off(a, B.parts[partOf(on.b)], p_, DEEPEST, most); }
      const [l, r] = ['l', 'r'].map((s) => ['thigh', 'calf', 'foot'].map((q) => this.r.bones[`${q}_${s}`].position)); if (B.parts[NO.thigh_l].group === B.parts[NO.thigh_r].group && S.legs(l, r, RUB) > least) { const a = B.parts[NO[RUB.i ? 'shin_l' : 'thigh_l']], b = B.parts[NO[RUB.j ? 'shin_r' : 'thigh_r']]; if ((!RUB.i || a.group === b.group) && (!RUB.j || a.group === b.group)) off(a, b, p_.lerpVectors(l[RUB.i], l[RUB.i + 1], RUB.u), RUB.n, RUB.d); }
      if (!any) break; for (let i = 0; i < 2; i++) for (const j of J) B.hold(j, 0, true);
    } S.floor = 0;
    // a body that only sinks into itself a little more has come to rest: slower and slower, and then it stays like that
    let most = 0; const was = (this.were ||= B.parts.map((p) => [...p.p])); B.parts.forEach((p, i) => { most = Math.max(most, Math.hypot(p.p[0] - was[i][0], p.p[1] - was[i][1], p.p[2] - was[i][2]) / dt); for (let k = 0; k < 3; k++) was[i][k] = p.p[k]; }); this.calm = B.t > 2.9 && most < 0.2 && !B.awake && !B.tilt ? (this.calm || 0) + dt : 0;
    if (this.calm) { const k = Math.exp(-dt * 30 * this.calm); for (const p of B.parts) for (let i = 0; i < 3; i++) { p.v[i] *= k; p.w[i] *= k; } if (this.calm > 0.45) { B.still = true; for (const p of B.parts) { p.v.fill(0); p.w.fill(0); } } }
    if (hurt.size) for (const j of J) { if (!hurt.has(B.parts[j.b]) && !(j.name.startsWith('shoulder') && hurt.has(B.parts[NO[`fore_${j.name.at(-1)}`]]))) continue; asTurn(between(B.parts[j.a].q, B.parts[j.b].q, O4), O); if (O.every((x, i) => Math.abs(x - j.pose[i]) < 1.5)) for (let i = 0; i < 3; i++) j.pose[i] += (Math.min(j.hi[i], Math.max(j.lo[i], O[i])) - j.pose[i]) * 0.35; } // and they do not try to get there any more
  }
  pose() { for (const { b, p, at, q } of this.bones) { rot(p.q, at[0], at[1], at[2], O); b.position.set(p.p[0] + O[0], p.p[1] + O[1], p.p[2] + O[2]); mul(p.q, q, O4); b.quaternion.set(O4[0], O4[1], O4[2], O4[3]); } this.r.fly?.place(this.r); }

  // ---- what comes off ------------------------------------------------------------------
  // the picture first: every cube goes to one side. Until loose() is called it still holds
  open(names, rule = null) {
    if (!this.v) return this; const { v } = this, W = v.W, own = this.K.own, J = this.body.joints, keep = J.filter((j) => !names.some((n) => (n.includes('_') ? j.name === n : j.name.startsWith(n)))), g = PARTS.map((_, i) => i); let more = true; while (more) { more = false; for (const j of keep) { const m = Math.min(g[j.a], g[j.b]); if (g[j.a] !== m || g[j.b] !== m) { g[j.a] = g[j.b] = m; more = true; } } }
    const P = new Uint8Array(W.G.length).fill(255), sum = new Float32Array(PARTS.length), of = new Uint8Array(W.n), torn = new Uint8Array(W.n); for (let k = 0; k < W.n; k++) { sum.fill(0); let best = 0, was = 0; for (let i = 0; i < 32; i += 8) { const w = (W.sw[k] >>> i) & 255; if (w) sum[g[own[(W.si[k] >>> i) & 255]]] += w / 255; } for (let i = 1; i < sum.length; i++) if (sum[i] > sum[best]) best = i; for (let i = 0; i < sum.length; i++) if (i !== best && sum[i] > sum[was] - (was === best ? 9 : 0)) was = i; of[k] = best; torn[k] = sum[best] < 0.82 ? 1 + was : 0; }
    for (let c = 0; c < P.length; c++) { if (W.G[c] === 2 || !W.near[c]) continue; const k = W.near[c] - 1; let p = of[k]; if (torn[k] && lump(W, c, this.seed) > 0.62) p = torn[k] - 1; if (rule) p = rule(c, this.K.P[c], g, p); P[c] = p; }
    const mine = PARTS.map((_, i) => Uint8Array.from(own, (q) => (g[q] === i ? 1 : 0))), to = PARTS.map((n) => W2(this.r, n)); this.split(P, mine, to); return this;
  }
  loose(...names) { for (const j of [...this.body.joints]) if (names.some((n) => (n.includes('_') ? j.name === n : j.name.startsWith(n)))) this.body.cut(j); return this; }
  cut(...names) { return this.open(names).loose(...names); }
  // straight through between hips and ribs. y: metres above the middle of the back, tilt: how far it leans to one side
  across(y = 0, tilt = 0.1) {
    if (!this.v) return this; const W = this.v.W, a = W.J.spine_02, dz = W.nx * W.ny, mid = W.cellOf(V(a.x, a.y + y, a.z)), side = (c) => { const z = (c / dz) | 0, yy = ((c - z * dz) / W.nx) | 0, x = c % W.nx; return yy - mid.y - (x - mid.x) * tilt - (z - mid.z) * 0.12 + (hash(c, this.seed) - 0.5) * 0.7 > 0; };
    this.open(['waist'], (c, part, g, p) => (part < 2 ? (side(c) ? g[1] : g[0]) : p)); const P = this.K.P.slice(); for (let c = 0; c < P.length; c++) if (W.G[c] === 2) P[c] = 255; else if (P[c] < 2) P[c] = side(c) ? 1 : 0; this.fit(P, [0, 1]); this.wet((c) => { const z = (c / dz) | 0, yy = ((c - z * dz) / W.nx) | 0; return Math.abs(yy - mid.y - ((c % W.nx) - mid.x) * tilt - (z - mid.z) * 0.12) * W.cell; }, 0.05, 2); return this;
  }
  // what it lies on, after something has changed. P: whose cell is whose
  fit(P, only = null) { const L = weigh(this.v, P, this.body.parts.length, this.K.loose); this.body.parts.forEach((p, i) => { const k = L[i]; if (!k || (only && !only.includes(i))) return; const x = k.c[0] - p.c[0], y = k.c[1] - p.c[1], z = k.c[2] - p.c[2]; p.pts = []; for (let j = 0; j < k.pts.length; j += 3) p.pts.push(k.pts[j] + x, k.pts[j + 1] + y, k.pts[j + 2] + z); p.reach = reachOf(p.pts); }); this.body.wake(); }
  now() { const W = this.v.W, P = this.K.P.slice(); for (let c = 0; c < P.length; c++) if (W.G[c] === 2) P[c] = 255; return P; }
  // cubes of two pieces share nothing any more, and between them there is a surface
  split(P, mine, to) {
    const W = this.v.W, { G, off } = W, how = { ...this.how, new: [] }, edge = new Set(); for (let c = 0; c < P.length; c++) if (P[c] !== 255) for (const d of [0, 2, 4]) { const q = c + off[d]; if (P[q] === 255 || P[q] === P[c]) continue; for (const e of [c, q]) if (!G[e]) born(W, e, how); bare(W, (W.id[c] - 1) * 6 + d); bare(W, (W.id[q] - 1) * 6 + (d ^ 1)); edge.add(W.id[c] - 1); edge.add(W.id[q] - 1); }
    for (const k of how.new) { W.airy[k] = 0.6 - 0.22 * hash(k, 3); if (!this.dry && W.kind[k] !== 3 && !this.icy) paint(W, k, hash(k, 8) < 0.5 ? WET : DEEP, 0.5, -1, 1); W.nor[k * 3] = W.nor[k * 3 + 1] = W.nor[k * 3 + 2] = 0; }
    for (let k = 0; k < W.n; k++) { const c = W.at[k], p = P[c]; if (G[c] !== 1 || W.id[c] !== k + 1 || p === 255) continue; const a = W.si[k], b = W.sw[k], m = mine[p], s = [0, 0, 0, 0], j = [0, 0, 0, 0]; let all = 0, lost = false; for (let i = 0; i < 4; i++) { const q = (a >>> (i * 8)) & 255, w = (b >>> (i * 8)) & 255; j[i] = q; if (!w) continue; if (m[q]) { s[i] = w; all += w; } else lost = true; } if (!lost) continue;
      if (!all) { j[0] = to[p]; s[0] = 255; } else { let top = 0, left = 255; for (let i = 0; i < 4; i++) { s[i] = Math.floor((s[i] * 255) / all); left -= s[i]; if (s[i] > s[top]) top = i; } s[top] += left; } W.si[k] = ink4(...j); W.sw[k] = ink4(...s); edge.add(k); }
    const again = new Set(), dz = W.nx * W.ny; for (const k of edge) for (let z = -1; z < 2; z++) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const q = W.id[W.at[k] + x + y * W.nx + z * dz]; if (q) again.add(q - 1); } for (const k of again) for (let d = 0; d < 6; d++) { const i = W.slot[k * 6 + d]; if (i >= 0) touch(W, i, 4); } this.dirty = true;
  }
  // where it will break, worked out while they are standing still: a picture’s worth of work that is then done already
  cracks(many = 1) {
    if (!this.v) return; const { v } = this, W = v.W, B = this.body, src = this.now(), dz = W.nx * W.ny, seeds = [], count = { hips: 2, chest: 4, head: 1, arm: 1, fore: 2, thigh: 2, shin: 2 }; let salt = 0;
    PARTS.forEach((n, i) => { const p = B.parts[i], k = Math.max(1, Math.round(count[n.split('_')[0]] * many)); for (let j = 0; j < k; j++) { const u = (j + 0.5) / k - 0.5, h = (a) => hash(++salt, this.seed + a) - 0.5; seeds.push({ i, at: W.cellOf(V(p.c[0] + h(1) * p.box[0] * 1.3, p.c[1] + u * p.box[1] * 2 + h(2) * 0.05, p.c[2] + h(3) * p.box[2])) }); } });
    const P = new Uint8Array(src.length).fill(255); for (let c = 0; c < P.length; c++) { if (src[c] === 255) continue; const z = (c / dz) | 0, y = ((c - z * dz) / W.nx) | 0, x = c % W.nx; let best = -1, m = 1e9; for (let s = 0; s < seeds.length; s++) { const q = seeds[s]; if (q.i !== src[c]) continue; const d = Math.hypot(x - q.at.x, y - q.at.y, z - q.at.z) + (lump(W, c, this.seed) - 0.5) * 2.6; if (d < m) { m = d; best = s; } } P[c] = best; } this.plan = { seeds, P, L: weigh(v, P, seeds.length) };
  }
  // nothing holds: every part breaks into lumps, and each of them goes its own way
  shards(many = 1) {
    if (!this.v) return this; if (!this.plan) this.cracks(many); this.icy = true; const { seeds, P, L } = this.plan, { v, r } = this, W = v.W, B = this.body, n0 = v.skel.bones.length, more = seeds.map(() => { const b = new THREE.Bone(); r.group.add(b); return b; }), reg = new Uint8Array(n0 + seeds.length); reg.set(W.reg); seeds.forEach((q, i) => { reg[n0 + i] = q.i < 2 ? REG.TORSO : q.i === 2 ? REG.HEAD : REG.CLOTH; }); W.reg = reg; this.spare = more;
    const was = v.skel; v.skel = new THREE.Skeleton([...was.bones, ...more], [...was.boneInverses, ...more.map(() => new THREE.Matrix4())]); v.mesh.bind(v.skel, v.mesh.bindMatrix); if (was !== r.skel) was.dispose();
    const old = W.n; this.split(P, seeds.map((_, i) => { const m = new Uint8Array(n0 + seeds.length); m[n0 + i] = 1; return m; }), seeds.map((_, i) => n0 + i)); this.P = P; for (let k = old; k < W.n; k++) paint(W, k, [122, 88, 90], 0.62, 0.5, 0.8); // frozen through
    const parts = [], bones = []; seeds.forEach((q, i) => { const k = L[i], s = B.parts[q.i]; if (!k || k.n < 3) return; rot(s.q, k.c[0] - s.c[0], k.c[1] - s.c[1], k.c[2] - s.c[2], O); const p = { ...k, name: s.name, p: [s.p[0] + O[0], s.p[1] + O[1], s.p[2] + O[2]], q: [...s.q], bounce: 0.24, grip: 0.6 }; parts.push(p); bones.push({ b: more[i], p, at: k.c.map((x) => -x), q: [0, 0, 0, 1], v: [s.v[0] + s.w[1] * O[2] - s.w[2] * O[1], s.v[1] + s.w[2] * O[0] - s.w[0] * O[2], s.v[2] + s.w[0] * O[1] - s.w[1] * O[0]], w: [...s.w] }); });
    seeds.forEach((q, i) => { if (!L[i] || L[i].n < 3) { const s = parts.find((p) => p.name === PARTS[q.i]); if (s) bones.push({ b: more[i], p: s, at: s.c.map((x) => -x), q: [0, 0, 0, 1] }); } }); const T = new Tumble({ parts, posts: B.posts, inside: B.inside }); T.hits = B.hits; T.t = B.t; for (const q of bones) if (q.v) T.push(q.p, q.v, q.w); this.lead = parts.findIndex((p) => p.name === 'chest'); this.body = T; this.bones = bones; this.pose(); return this;
  }

  // ---- what is done to them ----------------------------------------------------------------
  take(gone, how = this.how) { const W = this.v.W, n = W.n; take(W, gone, how); for (let k = n; k < W.n; k++) W.airy[k] *= 0.6; this.dirty = true; } // what was inside gets less light than what was outside
  // blood where near(cell) says it is less than R metres away. runs: so many drops find their way down
  wet(near, R, runs = 0, what = WET) { if (this.dry && what === WET) return; const W = this.v.W, L = []; for (let k = 0; k < W.n; k++) { const c = W.at[k]; if (W.G[c] !== 1 || W.id[c] !== k + 1) continue; const d = near(c); if (d < R) { const a = (1 - d / R) * 1.6 - hash(c, this.seed + 6) * 0.7; if (a > 0) { paint(W, k, what, W.kind[k] === 3 ? a * 0.35 : a, 0.42, 0.8 * a); L.push(c); } } } for (let i = 0; i < runs && L.length; i++) { const c = L[(hash(i, this.seed) * L.length) | 0], dz = W.nx * W.ny, z = (c / dz) | 0; spill(W, V(c % W.nx, ((c - z * dz) / W.nx) | 0, z), 2, 0.12, 0.34, what, { ...this.how, fresh: true }); } this.dirty = true; }
  // right through the chest: you can see what is behind them
  hole(at, d, R, lost = null) {
    const W = this.v.W, gone = [], dz = W.nx * W.ny, s = this.seed, P = this.K.P, back_ = V(); let far = -1e9; ball(W, at, 0.42, (c, dd, g, x, y, z) => { if (P[c] > 1 && !(P[c] === 2 && at.head)) return; const w = x * d.x + y * d.y + z * d.z, r = Math.sqrt(Math.max(0, x * x + y * y + z * z - w * w)) * W.cell; if (r < R * (0.8 + 0.42 * lump(W, c, s)) + Math.max(0, w * W.cell) * 0.1) { gone.push(c); if (w > far) { far = w; back_.set(at.x + x, at.y + y, at.z + z); } } });
    const how = { ...this.how, lost }, n0 = W.n; this.take(gone, how); for (let k = n0; k < W.n; k++) { const c = W.at[k], z = (c / dz) | 0, x = (c % W.nx) - at.x, y = (((c - z * dz) / W.nx) | 0) - at.y, zz = z - at.z, mid = 1 - Math.min(1, (Math.abs(x * d.x + y * d.y + zz * d.z) * W.cell) / 0.1); W.airy[k] *= 1 - 0.72 * mid; if (!this.dry) paint(W, k, DEEP, 0.3 + 0.6 * mid, 0.6, 1); } const near = (c) => { const k = W.id[c] - 1; if (k >= n0) return 9; const z = (c / dz) | 0, x = (c % W.nx) - at.x, y = (((c - z * dz) / W.nx) | 0) - at.y, zz = z - at.z, w = x * d.x + y * d.y + zz * d.z; return Math.abs(Math.sqrt(Math.max(0, x * x + y * y + zz * zz - w * w)) * W.cell - R) + (Math.abs(w) * W.cell > 0.25 ? 1 : 0); }; this.wet(near, 0.055, 3); return { out: back_, n: gone.length };
  }
  // the front of them laid open. The ribs hold longer than what is over them
  crater(at, d, wide, high, deep, lost = null) {
    const W = this.v.W, gone = [], P = this.K.P, s = this.seed, up = V(0, 1, 0).addScaledVector(d, -d.y).normalize(), side = V().crossVectors(up, d); let first = 1e9; ball(W, at, 0.3, (c, dd, g, x, y, z) => { if (P[c] < 2 && g === 1) first = Math.min(first, x * d.x + y * d.y + z * d.z); });
    ball(W, at, 0.36, (c, dd, g, x, y, z) => { if (P[c] > 1) return; const w = (x * d.x + y * d.y + z * d.z - first) * W.cell, a = ((x * side.x + y * side.y + z * side.z) * W.cell) / wide, b = ((x * up.x + y * up.y + z * up.z) * W.cell) / high, r = a * a + b * b + (lump(W, c, s) - 0.5) * 0.5; if (r > 1 || w > deep * (1 - r * r * 0.75)) return; if (inside(W, c) === 3 && hash(c, s) < 0.86 && !(W.G[c] === 1 && W.id[c] <= W.n0)) return; gone.push(c); });
    const n0 = W.n; this.take(gone, { ...this.how, lost }); if (!this.dry) for (let k = n0; k < W.n; k++) if (W.kind[k] !== 3) paint(W, k, hash(k, 2) < 0.6 ? DEEP : WET, 0.45, -1, 1); const c0 = W.cellOf ? at : at, dz = W.nx * W.ny; this.wet((c) => { const z = (c / dz) | 0; const x = (c % W.nx) - c0.x, y = (((c - z * dz) / W.nx) | 0) - c0.y, zz = z - c0.z; return Math.max(0, Math.hypot(x, y, zz) * W.cell - Math.max(wide, high) * 0.8); }, 0.09, 5); return gone.length;
  }
  // an ordinary wound out of wounds.js, a bullet or whatever kind it is, that nobody writes down
  shot(n, at, d, kind = 'kinetic', size = 1, reg = REG.TORSO, lost = null) { this.dirty = true; return harm(this.v, at, d, kind, size, { ...this.how, reg, seed: (hash(this.seed, (this.nth = (this.nth || 0) + 1)) * 255) | 0, fresh: true, lost, far: 0.5 / this.v.W.cell }); }
  // something heavy in the side of the head
  dent(d, wide = 0.075, deep = 0.055, lost = null) { const W = this.v.W, at = W.skull.clone().addScaledVector(d, -0.1 / W.cell), gone = [], P = this.K.P, s = this.seed; ball(W, W.skull, 0.24, (c, dd, g) => { if (P[c] !== 2) return; const z = (c / (W.nx * W.ny)) | 0, x = (c % W.nx) - at.x, y = (((c - z * W.nx * W.ny) / W.nx) | 0) - at.y, zz = z - at.z, w = (x * d.x + y * d.y + zz * d.z) * W.cell, r = Math.sqrt(Math.max(0, x * x + y * y + zz * zz - (w / W.cell) ** 2)) * W.cell; if (w < deep * (1 - (r / wide) ** 2) + (hash(c, s) - 0.5) * W.cell && r < wide * 1.3) gone.push(c); }); this.take(gone, { ...this.how, reg: REG.HEAD, lost }); this.wet((c) => { const z = (c / (W.nx * W.ny)) | 0; return P[c] === 2 || P[c] === 1 ? Math.hypot((c % W.nx) - at.x, (((c - z * W.nx * W.ny) / W.nx) | 0) - at.y, z - at.z) * W.cell - wide * 0.7 : 9; }, 0.08, 3); }

  // ---- what spreads. Every cube has a moment, the nearest first; spread(t) does those whose time has come
  spreading(from, speed, fn, { rag = 0.12 } = {}) {
    const W = this.v.W, n = W.n, dz = W.nx * W.ny, t = new Float32Array(n), L = []; for (let k = 0; k < n; k++) { const c = W.at[k]; if (W.G[c] !== 1 || W.id[c] !== k + 1) continue; const z = (c / dz) | 0, y = ((c - z * dz) / W.nx) | 0; t[k] = (Math.hypot((c % W.nx) - from.x, y - from.y, z - from.z) * W.cell + (lump(W, c, this.seed) - 0.3) * rag) / speed; L.push(k); } L.sort((a, b) => t[a] - t[b]); let i = 0;
    return (now) => { const was = i; while (i < L.length && t[L[i]] <= now) { const k = L[i++], c = W.at[k]; if (W.G[c] === 1 && W.id[c] === k + 1) fn(W, k, c); } if (i > was) this.dirty = true; return i >= L.length; };
  }
  // what spreading() does to a cube: burnt black, down to what is under the clothes here and there
  charring() { const raw = this.dry ? INK.LINING : INK.OLD, s = this.seed; return (W, k, c) => { const q = hash(c, s + 2), n = lump(W, c, s); if (q < 0.1 && W.kind[k] === 0 && !W.raw[k] && airs(W, c).s > 5 && inside(W, c) !== 3) { const how = { ...this.how, new: [] }; take(W, [c], how); for (const m of how.new) paint(W, m, hash(m, s) < 0.45 ? raw : INK.CHAR, 0.85, 0.8, 0.9); return; } paint(W, k, n > 0.72 ? [58, 50, 44] : INK.CHAR, 0.97, 0.96, 0.95); if (n < 0.2) paint(W, k, raw, 0.55, 0.7, 0.9); else if (q > 0.93) paint(W, k, INK.ASH, 0.3, 1); }; }
  frosting() { const s = this.seed; return (W, k, c) => { const n = lump(W, c, s); paint(W, k, [146, 162, 172], 0.4 + 0.34 * n + 0.08 * hash(c, s + 1), 0.55, 0.7); }; }
  // soot from one side. from: a cell, k: how much of them it reaches
  scorch(from, k = 0.6) { const W = this.v.W, dz = W.nx * W.ny; for (let i = 0; i < W.n; i++) { const c = W.at[i]; if (W.G[c] !== 1 || W.id[c] !== i + 1) continue; const z = (c / dz) | 0, y = ((c - z * dz) / W.nx) | 0, d = Math.hypot(c % W.nx - from.x, y - from.y, z - from.z) * W.cell, a = ss(1.35, 0.25, d + (lump(W, c, this.seed) - 0.5) * 0.7) * k * 1.5; if (a > 0.04) paint(W, i, INK.CHAR, Math.min(0.94, a) * (W.kind[i] ? 0.45 : 1), 0.95, a * 0.7); } this.dirty = true; }
  // from the outside in, until only bones are left, and what the acid did not get to. share: 0..1 of it
  eaten(from, bits = 0.05) {
    const W = this.v.W, dz = W.nx * W.ny, L = [], P = this.K.P; for (let c = 0; c < P.length; c++) { if (W.G[c] === 2 || P[c] === 255) continue; if (hash(c >> 1, this.seed + 3) < bits) continue; const k = inside(W, c); if (k === 3 || k === 7) continue; const z = (c / dz) | 0, y = ((c - z * dz) / W.nx) | 0, far = Math.hypot((c % W.nx) - from.x, y - from.y, z - from.z) * W.cell; L.push([Math.min(6, W.dep[c] || 1) * 0.13 + lump(W, c, this.seed) * 0.5 + far * 0.5, c]); } L.sort((a, b) => a[0] - b[0]); let i = 0; const n = L.length;
    return (share, most = 500) => { const to = Math.min(n, Math.floor(n * share), i + most), gone = []; for (; i < to; i++) if (W.G[L[i][1]] !== 2) gone.push(L[i][1]); if (gone.length) { const how = { ...this.how, new: [] }; this.take(gone, how); for (const k of how.new) paint(W, k, W.kind[k] === 3 ? [150, 128, 74] : hash(k, 5) < 0.55 ? INK.GOO : [92, 60, 34], W.kind[k] === 3 ? 0.55 : 0.6, 0.4, 0.8); } return i >= n; };
  }
  // burnt lines over the skin, from where it went in to the hands and the feet
  veins(at, many = 9) {
    const W = this.v.W, k0 = nearest(W, at), L = [], lay = (k, t, a) => { L.push([t, k, a]); }; if (k0 < 0) return () => true; const ends = [['fore_l', 1], ['fore_r', 1], ['shin_l', 1.3], ['shin_r', 1.3], ['head', 0.8]].map(([n, s]) => [W.cellOf(V(...this.part(n).c)), s]), c0 = W.at[k0], dz = W.nx * W.ny, z0 = (c0 / dz) | 0, p0 = V(c0 % W.nx, ((c0 - z0 * dz) / W.nx) | 0, z0);
    for (let i = 0; i < many; i++) { const [e, s] = ends[i % ends.length], way = V().subVectors(e, p0), n = Math.round(way.length() * 1.1 * s), w = way.normalize(); w.x += (hash(i, this.seed) - 0.5) * 0.5; w.z += (hash(i, this.seed + 1) - 0.5) * 0.8; let k = k0, done = 0; for (let j = 0; j < 9 && done < n; j++) { const m = Math.max(5, Math.round(n / 5)), a = branch(W, k, w, m, this.seed + i * 31 + j * 7, (q, t) => lay(q, (done + t * m) / n, 1)); done += m; if (a === k) break; k = a; if (hash(j, this.seed + i) < 0.6) branch(W, k, V(w.x + 1.4 * (hash(j, i) - 0.5), w.y, w.z + 1.4 * (hash(i, j) - 0.5)).normalize(), Math.round(m * 0.8), this.seed + i * 17 + j, (q, t) => lay(q, (done + t * m) / n, 0.7)); } }
    L.sort((a, b) => a[0] - b[0]); let i = 0; return (share) => { while (i < L.length && L[i][0] <= share) { const [, k, a] = L[i++], c = W.at[k]; if (W.G[c] !== 1 || W.id[c] !== k + 1) continue; const C = W.col[k], dark = 0.3 * (C & 255) + 0.6 * ((C >>> 8) & 255) + 0.1 * ((C >>> 16) & 255) < 74; paint(W, k, dark && hash(k, 4) < 0.6 ? INK.ASH : INK.CHAR, dark ? 0.6 * a : 0.95 * a, 0.95, 0.9); for (let d = 0; d < 6; d++) { const q = W.id[c + W.off[d]] - 1; if (q >= 0 && W.G[c + W.off[d]] === 1) paint(W, q, INK.CHAR, (0.25 + 0.4 * hash(q, this.seed)) * a, 0.95, 0.6); } this.dirty = true; } return i >= L.length; };
  }
  dispose() { for (const b of this.spare) b.removeFromParent(); }
}
const O4 = [0, 0, 0, 0], W2 = (r, n) => r.skel.bones.indexOf(r.bones[leadOf(n)]);
export const REG_OF = (n) => (n === 'head' ? REG.HEAD : n === 'hips' || n === 'chest' ? REG.TORSO : (n.startsWith('arm') || n.startsWith('fore') ? 2 : 4) + (n.endsWith('l') ? 0 : 1)); // which of the parts of wounds.js that is
export { V as vec, ss as smooth };
