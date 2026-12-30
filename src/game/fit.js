import * as THREE from 'three';
import { place } from './mold.js';

// ---------------------------------------------------------------------------
// The tailor. Slices the modelled body across the torso and every limb once, and
// cuts whatever is worn from those slices: a plate keeps the shape and the
// weights of the body right under it, so it bends where the rider bends.
//   torso: s 0 at the hips, 1 at the collar; a 0 left, 90 the back, 180 right, 270 the chest
//   taut: the torso as something stiff or pulled tight sees it, straight across the hollows of it; snug: half way there
//   limbs: s 0 at the joint, 1 at the next; a 0 outside, 90 front, 180 inside, 270 behind
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), N = 40, PI = Math.PI;
const TORSO = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01'];
const NEAR = { upperarm: ['clavicle', 'lowerarm'], lowerarm: ['upperarm', 'hand'], thigh: ['pelvis', 'calf'], calf: ['thigh', 'foot'] }, NEXT = { upperarm: 'lowerarm', lowerarm: 'hand', thigh: 'calf', calf: 'foot' };
export const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// a point over a shoulder, `r` from its joint. m: 1 left, -1 right; a: to the back (-) and front (+); b: from the neck (0) down the outside (1.5).
// Modelled with the arm out to the bars: the middle of a pad lies behind the top, so that it is on the outside of an arm that hangs down
export const over = (m, a0, b0, r) => { const a = a0 - 0.72, b = b0 + 0.28, x = m * Math.sin(b), y = Math.cos(b) * Math.cos(a * 0.62), z = Math.sin(a), l = r / Math.hypot(x, y, z); return [x * l, y * l, z * l]; };
export const h1 = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

const fits = new WeakMap(); // one for the people's bodies, one for the riders'
export const fitted = (D) => new Fit(D); // for one body, once
export const tailor = (D) => { if (!fits.has(D)) fits.set(D, new Fit(D)); return fits.get(D); };

const turnOver = (g) => { const ix = g.index.array, M = g.attributes.normal.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } for (let i = 0; i < M.length; i++) M[i] *= -1; };
// Armour: a thin stiff sheet that lies close on what is under it. Its face is one piece, its edge is cut at an angle, and a dark
// gap runs all round it. at(u, v, h) => { p, si, sw }: a point of it h metres off the body, and whose bones that goes with
//   t: how thick. cut: how much of the width its corners lose at either end, long: over which share of its length. crown: how much
//   further out its middle is, ridge: the same as a fold down the middle. rise: that much further out, along it, and its dark wall still goes down to the leather. pin: which side stays straight where corners go, 0 or 1. hem: moves v.
//   lie: how far off the body it lies, a number or (u, v) => one. bump(u, v): what is modelled on its face. => [face, gap], each { g, si, sw, uv }, uv: where on the piece a corner is
export function bevel(w, h, d, b = 0.004, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { // a small box with its edges cut off: 44 triangles where a round one takes 108. Each corner has the light of the one flat side it belongs to, so the sides are flat and the edges turn softly
  const H = [w / 2, h / 2, d / 2], c = Math.min(b * 0.7, w * 0.3, h * 0.3, d * 0.3), P = [], N = [], ix = [], at = (s, k) => { let m = k * 8; for (let i = 0; i < 3; i++) m += s[i] > 0 ? 1 << i : 0; return m; };
  for (let k = 0; k < 3; k++) for (let m = 0; m < 8; m++) for (let i = 0; i < 3; i++) { const q = m & (1 << i) ? 1 : -1; P.push(q * (i === k ? H[i] : H[i] - c)); N.push(i === k ? q : 0); }
  const S = [-1, 1], A = V(), B = V(), C = V(), tri = (n, a, e, f) => { A.fromArray(P, a * 3); const up = B.fromArray(P, e * 3).sub(A).cross(C.fromArray(P, f * 3).sub(A)).dot(V(...n)) > 0; ix.push(a, up ? e : f, up ? f : e); }, quad = (n, a, e, f, g) => { tri(n, a, e, f); tri(n, a, f, g); };
  for (let k = 0; k < 3; k++) { const i = (k + 1) % 3, j = (k + 2) % 3, s = (a, e, f) => { const q = [0, 0, 0]; q[k] = a; q[i] = e; q[j] = f; return q; }; for (const a of S) { quad(s(a, 0, 0), at(s(a, -1, -1), k), at(s(a, 1, -1), k), at(s(a, 1, 1), k), at(s(a, -1, 1), k)); for (const e of S) quad(s(0, a, e), at(s(-1, a, e), i), at(s(1, a, e), i), at(s(1, a, e), j), at(s(-1, a, e), j)); } }
  for (const a of S) for (const e of S) for (const f of S) tri([a, e, f], at([a, e, f], 0), at([a, e, f], 1), at([a, e, f], 2));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(ix); return place(g, x, y, z, rx, ry, rz);
}
// which way a sheet of W by H corners looks, down its middle: one corner alone may lie in a fold
const faces = (g, W, H, d) => { const M = g.attributes.normal, n = V(); let k = 0; for (let j = 0; j < H; j++) k += n.fromBufferAttribute(M, j * W + (W >> 1)).dot(d); return k; };
export function shell(at, t, { cols = 8, rows = 4, cut = 0.22, long = 0.22, crown = 0, ridge = 0, hem = null, edge = 0.0028, lie = 0, bump = null, pin = 0.5, fine = false, rise = null, wide = null } = {}) { // wide(v): how much of its width there is so far up, for an outline that is no trapeze
  if (cols * rows >= 40 && !bump && !fine) { cols = ridge ? 2 * Math.round(cols * 0.4) : Math.round(cols * 0.8); rows = Math.max(3, Math.round(rows * 0.8)); } // flat sheet: it needs corners where the body bends, not everywhere
  const lay = typeof lie === 'function' ? lie : () => lie;
  const [c0, c1] = Array.isArray(cut) ? cut : [cut, cut], [l0, l1] = Array.isArray(long) ? long : [long, long], put = (u, v, h) => at(pin + (u - pin) * (wide ? wide(Math.min(1, Math.max(0, v))) : 1 - c0 * Math.max(0, 1 - v / l0) - c1 * Math.max(0, 1 - (1 - v) / l1)), v + (hem ? hem(Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v))) : 0), h);
  const len = (f) => { let d = 0, a = f(0).p.clone(); for (let i = 1; i <= 4; i++) { const b = f(i / 4).p.clone(); d += a.distanceTo(b); a = b; } return d; }, bit = (l) => Math.min(0.25, edge / Math.max(l, 1e-4)), du = bit(len((x) => put(x, 0.5, t))), dv = bit(len((x) => put(0.5, x, t))), us = [], vs = [], high = (u, v) => t + crown * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2) + ridge * (1 - Math.abs(2 * u - 1)) * (1 - 0.5 * Math.abs(2 * v - 1)) + (bump ? bump(u, v) : 0) + (rise ? rise(v) : 0);
  for (let i = 0; i <= cols; i++) us.push(i / cols); const e0 = Math.max(1, Math.round(l0 * rows)), e1 = Math.max(1, Math.round(l1 * rows)), mid = l0 + l1 > 0.999 ? 0 : Math.max(1, rows - e0 - e1); // a long end is bent as often as the middle, or what is round comes through it
  for (let j = 0; j <= e0; j++) vs.push((l0 * j) / e0); for (let j = 1; j <= mid; j++) vs.push(l0 + ((1 - l0 - l1) * j) / mid); for (let j = 1; j <= e1; j++) vs.push(1 - l1 + (l1 * j) / e1);
  const make = () => ({ pos: [], idx: [], si: [], sw: [], add(q) { this.pos.push(q.p.x, q.p.y, q.p.z); this.si.push(...q.si); this.sw.push(...q.sw); return this.pos.length / 3 - 1; }, end() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setIndex(this.idx); g.computeVertexNormals(); return { g, si: new Uint8Array(this.si), sw: new Uint8Array(this.sw) }; } });
  const F = make(), G = make(), W = us.length; for (const v of vs) for (const u of us) F.add(put(du + u * (1 - 2 * du), dv + v * (1 - 2 * dv), high(u, v) + lay(u, v))); for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < cols; i++) { const a = j * W + i; F.idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  const rim = [...us.map((u) => [u, 0]), ...vs.slice(1).map((v) => [1, v]), ...us.slice(0, -1).reverse().map((u) => [u, 1]), ...vs.slice(1, -1).reverse().map((v) => [0, v])], n = rim.length, ring = (M, f) => rim.map(([u, v]) => M.add(f(u, v))), join = (M, a, b) => { for (let i = 0; i < n; i++) { const k = (i + 1) % n; M.idx.push(a[i], b[i], a[k], a[k], b[i], b[k]); } };
  const low = Math.min(0.0022, t * 0.45), out = (u, k) => (u === 0 ? -k : u === 1 ? 1 + k : u); join(F, ring(F, (u, v) => put(du + u * (1 - 2 * du), dv + v * (1 - 2 * dv), high(u, v) + lay(u, v))), ring(F, (u, v) => put(u, v, high(u, v) - low + lay(u, v))));
  join(G, ring(G, (u, v) => put(u, v, high(u, v) - low + lay(u, v))), ring(G, (u, v) => put(out(u, du * 0.8), out(v, dv * 0.8), 0.0004 + lay(u, v)))); return [{ W, H: vs.length, ...F.end(), uv: [...vs.flatMap((v) => us.map((u) => [u, v])), ...rim, ...rim] }, { ...G.end(), uv: [...rim, ...rim] }]; // one wall, dark, down to the leather
}

// a band all the way round something, with edges: at(turn 0..1, along 0..1, h) => a point of it. rim: how far its ends turn in
export function band(at, h, cols, rows, rim = 0.004) {
  const pos = [], idx = [], put = (u, v, k) => { const p = at(u % 1, v, k); pos.push(p.x, p.y, p.z); return pos.length / 3 - 1; }, W = cols + 1; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) put(i / cols, j / rows, h(i / cols, j / rows)); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  for (const v of [0, 1]) { let a = -1; for (let i = 0; i <= cols; i++) { const b = put(i / cols, v, h(i / cols, v)); put(i / cols, v, h(i / cols, v) - rim); if (a >= 0) idx.push(...(v ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); a = b; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = at(0, 0.5, 0), c = at(0.5, 0.5, 0).add(m).multiplyScalar(0.5), i = Math.floor(rows / 2) * W; if (V().fromBufferAttribute(g.attributes.normal, i).dot(m.sub(c)) < 0) turnOver(g); return g;
}

const REACH = { upperarm: 0.082, lowerarm: 0.062, thigh: 0.125, calf: 0.086 }, STRONG = { upperarm: 0.115, lowerarm: 0.078, thigh: 0.165, calf: 0.1 }; // the towns' people, whoever rides
const ROWS = 21, HIGH = 5; // slices of a torso, and how many more a rider's has over the shoulder blades and the collar bones: s goes on up to 1.25 there
class Fit {
  constructor(D) {
    this.D = D; const g = D.lods[0], SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, n = g.attributes.position.count; this.P = g.attributes.position.array; this.SI = SI; this.SW = SW; this.I = g.index.array;
    this.dom = new Uint8Array(n); for (let i = 0; i < n; i++) { let b = 0; for (let k = 1; k < 4; k++) if (SW[i * 4 + k] > SW[i * 4 + b]) b = k; this.dom[i] = SI[i * 4 + b]; }
    this.parts = {}; const J = D.J, up = J.neck_01.clone().sub(J.spine_03).normalize(), at = [J.pelvis, J.spine_01, J.spine_02, J.spine_03, J.spine_03.clone().addScaledVector(up, 0.23)], low = J.spine_01.clone().sub(J.pelvis).normalize();
    const path = new THREE.CatmullRomCurve3(at); this.torso = this.cut(TORSO, ROWS, (s) => { const c = path.getPointAt(s * 0.985 + 0.005); return [c, path.getTangentAt(s).lerp(D.town ? low.clone().lerp(up, ss(0.15, 0.65, s)) : s < 0.4 ? low : up, 0.4).normalize()]; }); // on a rider it turns bit by bit: with one jump two slices cross in front of a deep belly, and a plate laid there folds back on itself
    if (D.town) { const step = path.getLength() / (ROWS - 1), end = path.getPointAt(0.99), n = path.getTangentAt(1).lerp(up, 0.4).normalize(); this.torso.push(...this.cut(TORSO, HIGH + 1, (s) => [end.clone().addScaledVector(up, s * HIGH * step), n]).slice(1)); this.torso.long = ROWS - 1; }
    { const L = this.torso, m = L.length, sharp = !!D.town, R = L.map((l) => l.pts.map((p) => p.distanceTo(l.c))); for (let j = 0; j < m; j++) R[j] = R[j].map((r, k) => { const q = R[j][(N + N / 2 - k) % N]; return sharp ? Math.max(r, q) : (r + q) / 2; }); const most = R.map((r) => r.slice()); // both sides alike, and by the arms no jumps from one height to the next: a chest plate has a straight top
      for (let go = 0; go < 3; go++) { const O = R.map((r) => r.slice()); for (let j = 11; j < m; j++) for (let k = 0; k < N; k++) R[j][k] = (O[j - 1][k] + 2 * O[j][k] + O[Math.min(m - 1, j + 1)][k]) / 4; } if (sharp) for (let j = 0; j < m; j++) for (let k = 0; k < N; k++) R[j][k] = Math.max(R[j][k], most[j][k]); L.forEach((l, j) => { l.c.x = 0; l.pts = l.dir.map((d, k) => l.c.clone().addScaledVector(d, R[j][k])); }); }
    // Her shoulders are lower than his: up there the body has ended, and cut() gives the last slice again. Those lie 3 mm apart, or a piece between two of them has no height. nape: where the body ends
    if (D.town) { const L = this.torso, last = L.findIndex((l, j) => j > 0 && l === L[j - 1]) - 1, end = last < 0 ? L.length - 1 : last, l = L[end]; this.nape = end / L.long; for (let j = end + 1; j < L.length; j++) { const on = (p) => p.clone().addScaledVector(up, 0.003 * (j - end)); L[j] = { ...l, c: on(l.c), pts: l.pts.map(on) }; } }
  }

  part(name) { if (name === 'torso') return this.torso; if (name === 'taut' && !this.parts.taut) { const cos = 2 * Math.cos((2 * PI) / N), more = this.D.town && this.between(); this.parts.taut = this.torso.map((l, j) => { const q = l.pts.map((p, k) => 1 / (p.distanceTo(l.c) + (more ? more[j * N + k] : 0))); for (let go = 0; go < 60; go++) for (let k = 0; k < N; k++) q[k] = Math.min(q[k], (q[(k + 1) % N] + q[(k + N - 1) % N]) / cos); return { ...l, pts: l.dir.map((d, k) => l.c.clone().addScaledVector(d, 1 / q[k])) }; }); this.parts.taut.long = this.torso.long; }
    // snug spans a hollow most of the way, near (a zip, a narrow flap) only a little. Both lie a little over the body, because what is round comes out between two slices
    if ((name === 'snug' || name === 'near') && !this.parts[name]) { const T = this.part('taut'), much = name === 'snug' ? 0.6 : 0.09; this.parts[name] = this.torso.map((l, j) => ({ ...l, pts: l.pts.map((p, k) => p.clone().lerp(T[j].pts[k], much).addScaledVector(l.dir[k], name === 'snug' ? 0.0022 : 0.0014)) })); this.parts[name].long = T.long; // and the light runs over it evenly: ripples are filled up
      const L = this.parts[name], m = L.length, R = L.map((l) => l.pts.map((p) => p.distanceTo(l.c))), R0 = R.map((r) => r.slice()); for (let go = 0; go < 9; go++) { const O = R.map((r) => r.slice()); for (let j = 0; j < m; j++) for (let k = 0; k < N; k++) R[j][k] = Math.max(R0[j][k], (O[j][k] * 4 + O[j][(k + 1) % N] + O[j][(k + N - 1) % N] + O[Math.max(0, j - 1)][k] + O[Math.min(m - 1, j + 1)][k]) / 8); } L.forEach((l, j) => { l.pts = l.dir.map((d, k) => l.c.clone().addScaledVector(d, R[j][k])); }); }
    if (this.parts[name]) return this.parts[name]; const [b, s] = name.split('_'), J = this.D.J, a = J[name], z = J[`${NEXT[b]}_${s}`], d = z.clone().sub(a), n = d.clone().normalize(), own = [name, ...NEAR[b].map((x) => (x === 'pelvis' ? x : `${x}_${s}`))], L = (this.parts[name] = this.cut(own, 13, (t) => [a.clone().addScaledVector(d, t), n], s === 'r', (this.D.town ? STRONG : REACH)[b]));
    if (this.D.town) { const more = this.between(L, own, 0, 0, 0.004); L.forEach((l, j) => l.pts.forEach((p, k) => p.addScaledVector(l.dir[k], more[j * N + k]))); } return L; } // a strong arm is round between two slices as well

  // how much further out the body comes between the points of its slices: a plate laid over them has to clear that as well
  between(L = this.torso, bones = TORSO, from = 3, end = 5, most = 0.008) {
    const more = new Float32Array(L.length * N), ok = new Set(bones.map((b) => this.D.bi[b])), p = V(), c = V(), n = this.dom.length;
    for (let i = 0; i < n; i++) { if (!ok.has(this.dom[i])) continue; p.fromArray(this.P, i * 3); for (let j = from; j < L.length - Math.max(1, end); j++) {
      const A = L[j], B = L[j + 1], a = c.copy(p).sub(A.c).dot(A.n), b = c.copy(p).sub(B.c).dot(B.n); if (a < 0 || b >= 0) continue; const f = a / (a - b); c.copy(A.c).lerp(B.c, f); c.subVectors(p, c); const x = c.dot(A.dir[0]), y = c.dot(A.dir[N / 4]), R = Math.hypot(x, y), t = (((Math.atan2(y, x) / (2 * PI)) % 1) + 1) % 1 * N, k = Math.floor(t) % N, k1 = (k + 1) % N, e = t - Math.floor(t);
      const r = (l, m) => l.pts[m].distanceTo(l.c), d = R - ((1 - f) * ((1 - e) * r(A, k) + e * r(A, k1)) + f * ((1 - e) * r(B, k) + e * r(B, k1))); if (d > 0.0004 && d < 0.02) for (const m of [j * N + k, j * N + k1, (j + 1) * N + k, (j + 1) * N + k1]) more[m] = Math.max(more[m], Math.min(most, d)); break; } }
    return more;
  }
  // how far a point is out of a part of the torso, and where on it: [metres, s, a], or null beyond its ends
  above(part, p) {
    const L = this.part(part), long = L.long || L.length - 1, q = V(); for (let j = 0; j < L.length - 1; j++) {
      const A = L[j], B = L[j + 1], a = q.subVectors(p, A.c).dot(A.n), b = q.subVectors(p, B.c).dot(B.n); if (a < 0 || b >= 0) continue; const f = a / (a - b); q.copy(A.c).lerp(B.c, f); q.subVectors(p, q); const x = q.dot(A.dir[0]), y = q.dot(A.dir[N / 4]), t = (((Math.atan2(y, x) / (2 * PI)) % 1) + 1) % 1 * N, k = Math.floor(t) % N, k1 = (k + 1) % N, e = t - Math.floor(t), r = (l, m) => l.pts[m].distanceTo(l.c);
      return [Math.hypot(x, y) - ((1 - f) * ((1 - e) * r(A, k) + e * r(A, k1)) + f * ((1 - e) * r(B, k) + e * r(B, k1))), (j + f) / long, (t / N) * 360];
    } return null;
  }
  // rows of loops: 40 points each, with whose bones they follow
  // reach: how far from the bone a limb can be. Beyond that lies the other half of a bent knee
  cut(bones, rows, at, flip = false, reach = 0.3) {
    const ok = new Set(bones.map((b) => this.D.bi[b])), { P, I, dom, SI, SW } = this, tris = []; for (let t = 0; t < I.length; t += 3) if (ok.has(dom[I[t]]) && ok.has(dom[I[t + 1]]) && ok.has(dom[I[t + 2]])) tris.push(t);
    const out = [], d = [0, 0, 0], q = V(), r = V(), side = this.D.ref?.(bones[0], V(flip ? -1 : 1, 0, 0)) || V(flip ? -1 : 1, 0, 0); // ref: where a limb's outside is once it has turned
    for (let j = 0; j < rows; j++) {
      const [o, n] = at(j / (rows - 1)), S = [], c = V(), od = o.dot(n);
      for (const t of tris) { for (let k = 0; k < 3; k++) { const i = I[t + k] * 3; d[k] = P[i] * n.x + P[i + 1] * n.y + P[i + 2] * n.z - od; }
        for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; if (d[k] * d[m] >= 0) continue; const f = d[k] / (d[k] - d[m]), a = I[t + k], b = I[t + m]; q.set(P[a * 3] + (P[b * 3] - P[a * 3]) * f, P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * f, P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * f); if (q.distanceToSquared(o) > reach * reach) continue; S.push([q.clone(), f < 0.5 ? a : b]); } }
      const u = side.clone(); u.addScaledVector(n, -u.dot(n)).normalize(); const w = V().crossVectors(n, u); if (flip) w.negate(); const bin = new Array(N).fill(null);
      const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9); for (const [p] of S) { lo.min(p); hi.max(p); } c.copy(S.length ? lo.add(hi).multiplyScalar(0.5) : o); c.addScaledVector(n, od - c.dot(n));
      for (const [p, i] of S) { r.subVectors(p, c); const a = Math.atan2(r.dot(w), r.dot(u)), k = ((Math.round((a / (2 * PI)) * N) % N) + N) % N, R = r.length(); if (!bin[k] || R > bin[k][0]) bin[k] = [R, i]; }
      if (S.length < 8) { if (out.length) out.push(out[out.length - 1]); continue; }
      for (let k = 0; k < N; k++) if (!bin[k]) { let a = 1; while (!bin[(k + a) % N] && !bin[(k - a + N) % N]) a++; bin[k] = (bin[(k + a) % N] || bin[(k - a + N) % N]).slice(); }
      const rad = bin.map((_, k) => Math.max(bin[k][0], (bin[(k + 1) % N][0] + bin[(k + N - 1) % N][0]) / 2, ((bin[(k + 2) % N][0] + bin[(k + N - 2) % N][0]) / 2) * 0.99)); // hard things span a hollow
      out.push({ c, n: n.clone(), pts: rad.map((R, k) => { const a = (k / N) * 2 * PI; return c.clone().addScaledVector(u, Math.cos(a) * R).addScaledVector(w, Math.sin(a) * R); }), dir: rad.map((_, k) => { const a = (k / N) * 2 * PI; return u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); }), id: bin.map((b) => b[1]) });
    }
    return out;
  }

  soft(part, s0, s1, a0, a1, f, cols, rows, rim, hem, round, home, above) {
    const pos = [], idx = [], si = [], sw = [], w = {}, us = [], vs = [], e = 0.012;
    for (let i = 0; i <= cols; i++) us.push(i / cols); for (let j = 0; j <= rows; j++) vs.push(j / rows); if (rim) { if (!round) { us.unshift(-e); us.push(1 + e); } vs.unshift(-e); vs.push(1 + e); }
    for (const v of vs) for (const u of us) { const out = u < 0 || u > 1 || v < 0 || v > 1, U = Math.min(1, Math.max(0, u)), T = Math.min(1, Math.max(0, v)), q = this.spot(part, s0 + (s1 - s0) * T + (hem ? hem(U, T) : 0), a0 + (a1 - a0) * U, f(U, T) - (out ? rim : 0), w); pos.push(q.p.x, q.p.y, q.p.z); for (let c = 0; c < 4; c++) { const b = this.SI[q.id * 4 + c]; si.push(b === above ? home : b); sw.push(this.SW[q.id * 4 + c]); } }
    const W = us.length; for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    { const P = g.attributes.position, M = g.attributes.normal, m = Math.floor(vs.length / 2) * W + Math.floor(W / 2), q = this.spot(part, (s0 + s1) / 2, (a0 + a1) / 2, 0, w); if (V().fromBufferAttribute(M, m).dot(q.d) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } for (let i = 0; i < M.array.length; i++) M.array[i] *= -1; } void P; }
    return { g, si: new Uint8Array(si), sw: new Uint8Array(sw) };
  }

  // the point of a part at height s and angle a (degrees), `off` metres out of the body
  spot(part, s, a, off = 0, w = null) {
    const L = this.part(part), long = L.long || L.length - 1, top = (L.length - 1) / long, y = Math.min(top - 0.0001, Math.max(0, s)) * long, j = Math.floor(y), fy = y - j, x = (((a / 360) % 1) + 1) % 1 * N, k = Math.floor(x) % N, fx = x - Math.floor(x), A = L[j], B = L[Math.min(L.length - 1, j + 1)], k1 = (k + 1) % N;
    const p = V(), d = V(); for (const [R, i, m] of [[A, k, (1 - fy) * (1 - fx)], [A, k1, (1 - fy) * fx], [B, k, fy * (1 - fx)], [B, k1, fy * fx]]) { p.addScaledVector(R.pts[i], m); d.addScaledVector(R.dir[i], m); } d.normalize();
    if (s < 0 || s > top) p.addScaledVector(A.n, (s < 0 ? s : s - top) * L[0].c.distanceTo(L[long].c)); p.addScaledVector(d, off); if (w) w.id = (fy < 0.5 ? A : B).id[fx < 0.5 ? k : k1]; return w ? Object.assign(w, { p, d, n: A.n }) : p;
  }

  // A shoulder as its joint sees it: how far the body (P: or the suit round it) reaches
  // that way, and whose bones it goes with there. F: the joint's own frame.
  // => (direction, out) fills out.R and out.w, weights for out.own
  dome(s, F, P = this.P) {
    const all = (this.domes ||= new Map()); if (!all.has(P)) all.set(P, {}); const have = all.get(P); if (have[s]) return have[s];
    const T = 14, H = 24, st = 0.16, bi = this.D.bi, sd = s > 0 ? 'l' : 'r', own = [bi[`clavicle_${sd}`], bi[`upperarm_${sd}`], bi.spine_03, bi.spine_02, bi.neck_01], K = own.length, slot = new Map(own.map((b, i) => [b, i]).concat([[bi[`lowerarm_${sd}`], 1]])), { I, SI, SW, dom } = this;
    const inv = F.clone().invert(), q = V(), near = new Map(), tris = [], at = (i) => { if (!near.has(i)) near.set(i, q.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(inv).toArray()); return near.get(i); };
    const ok = new Set([own[0], own[1], own[2]]), o = F.elements; for (let t = 0; t < I.length; t += 3) { const a = I[t]; if (!ok.has(dom[a]) || !ok.has(dom[I[t + 1]]) || !ok.has(dom[I[t + 2]]) || Math.abs(P[a * 3] - o[12]) > 0.19 || Math.abs(P[a * 3 + 1] - o[13]) > 0.19 || Math.abs(P[a * 3 + 2] - o[14]) > 0.19) continue; tris.push([a, I[t + 1], I[t + 2]]); }
    const Q = new Float64Array(tris.length * 9); tris.forEach((t, n) => { for (let c = 0; c < 3; c++) Q.set(at(t[c]), n * 9 + c * 3); }); // side by side: they are gone through 336 times for every shoulder
    const pole = V(0.56 * s, 0.83, 0).normalize(), u = V(0, 0, 1), v = V().crossVectors(pole, u), R = new Float32Array(T * H).fill(-1), W = new Float32Array(T * H * K), d = V();
    for (let i = 0; i < T; i++) for (let j = 0; j < H; j++) {
      const th = i * st, ph = (j / H) * 2 * PI; d.copy(pole).multiplyScalar(Math.cos(th)).addScaledVector(u, Math.sin(th) * Math.cos(ph)).addScaledVector(v, Math.sin(th) * Math.sin(ph)); let best = 0.15, hit = null; const dx = d.x, dy = d.y, dz = d.z;
      for (let m = 0; m < Q.length; m += 9) { // the first way out of the body
        const ax = Q[m], ay = Q[m + 1], az = Q[m + 2], e1x = Q[m + 3] - ax, e1y = Q[m + 4] - ay, e1z = Q[m + 5] - az, e2x = Q[m + 6] - ax, e2y = Q[m + 7] - ay, e2z = Q[m + 8] - az, px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-13) continue; // seen from inside
        const f = 1 / det, y = -f * (ax * px + ay * py + az * pz); if (y < 0 || y > 1) continue; const qx = -(ay * e1z - az * e1y), qy = -(az * e1x - ax * e1z), qz = -(ax * e1y - ay * e1x), z = f * (dx * qx + dy * qy + dz * qz); if (z < 0 || y + z > 1) continue;
        const l = f * (e2x * qx + e2y * qy + e2z * qz); if (l > 0.02 && l < best) { best = l; hit = [tris[m / 9], 1 - y - z, y, z]; }
      }
      if (!hit) continue; const n = i * H + j; R[n] = best; for (let c = 0; c < 3; c++) for (let k = 0; k < 4; k++) { const w = (SW[hit[0][c] * 4 + k] / 255) * hit[c + 1]; W[n * K + (slot.get(SI[hit[0][c] * 4 + k]) ?? 2)] += w; }
    }
    for (let go = 0; go < 9; go++) for (let i = 0; i < T; i++) for (let j = 0; j < H; j++) { const n = i * H + j; if (R[n] >= 0) continue; const N8 = [i ? n - H : -1, i < T - 1 ? n + H : -1, i * H + ((j + 1) % H), i * H + ((j + H - 1) % H)].filter((x) => x >= 0 && R[x] >= 0); if (!N8.length) continue; R[n] = N8.reduce((a, x) => a + R[x], 0) / N8.length; for (let k = 0; k < K; k++) W[n * K + k] = N8.reduce((a, x) => a + W[x * K + k], 0) / N8.length; }
    const blur = (A, w, times) => { let B = A; for (let g = 0; g < times; g++) { const C = new Float32Array(A.length); for (let i = 0; i < T; i++) for (let j = 0; j < H; j++) for (let k = 0; k < w; k++) { let a = 0; for (const [di, x] of [[-1, 1], [0, 2], [1, 1]]) for (const [dj, y] of [[-1, 1], [0, 2], [1, 1]]) { let ii = i + di, jj = j + dj; if (ii < 0) { ii = -ii; jj += H / 2; } a += x * y * B[(Math.min(T - 1, ii) * H + ((jj + H) % H)) * w + k]; } C[(i * H + j) * w + k] = a / 16; } B = C; } return B; };
    const S = blur(R, 1, 3), Z = blur(W, K, 4); for (let n = 0; n < S.length; n++) S[n] = Math.max(S[n], R[n]); const R2 = blur(S, 1, 1); // a hard thing lies on the high spots
    return (have[s] = (p, out) => { const c = Math.min(1, Math.max(-1, p.dot(pole))), y = Math.min(T - 1.001, Math.acos(c) / st), x = ((Math.atan2(p.dot(v), p.dot(u)) / (2 * PI) + 1) % 1) * H, i = Math.floor(y), j = Math.floor(x) % H, fy = y - i, fx = x - Math.floor(x), j1 = (j + 1) % H; out.own = own; out.R = 0; out.w.fill(0);
      for (const [n, m] of [[i * H + j, (1 - fy) * (1 - fx)], [i * H + j1, (1 - fy) * fx], [(i + 1) * H + j, fy * (1 - fx)], [(i + 1) * H + j1, fy * fx]]) { out.R += R2[n] * m; for (let k = 0; k < K; k++) out.w[k] += Z[n * K + k] * m; } return out; });
  }

  // armour cut to a part (see shell above). Over a joint it hangs from the bone below it
  hard(part, s0, s1, a0, a1, t, o) {
    const w = {}, [, limb, side] = part.match(/^(lowerarm|calf)_(.)$/) || [], home = limb ? this.D.bi[part] : -1, above = limb ? this.D.bi[`${limb === 'calf' ? 'thigh' : 'upperarm'}_${side}`] : -1, two = shell((u, v, h) => { const q = this.spot(part, s0 + (s1 - s0) * v, a0 + (a1 - a0) * u, h, w), k = q.id * 4; return { p: q.p, si: [0, 1, 2, 3].map((c) => (this.SI[k + c] === above ? home : this.SI[k + c])), sw: this.SW.subarray(k, k + 4) }; }, t, o);
    const q = this.spot(part, (s0 + s1) / 2, (a0 + a1) / 2, 0, w), { g, W, H } = two[0]; if (faces(g, W, H, q.d) < 0) two.forEach((x) => turnOver(x.g)); return two;
  }
  // armour over a shoulder. F: its joint's frame, P: the suit under it; a: from the back to the front, b: from the neck down (see over)
  cap(s, F, P, a0, a1, b0, b1, t, o) {
    const dome = this.dome(s, F, P), out = { R: 0, w: new Float32Array(5), own: null }, d = V(), two = shell((u, v, h) => { d.set(...over(s, a0 + (a1 - a0) * u, b0 + (b1 - b0) * v, 1)); dome(d, out); const k = [0, 1, 2, 3, 4].sort((x, y) => out.w[y] - out.w[x]).slice(0, 4), sum = k.reduce((x, i) => x + out.w[i], 0) || 1, sw = k.map((i) => Math.round((out.w[i] / sum) * 255)); sw[0] += 255 - sw.reduce((x, y) => x + y, 0); return { p: d.clone().multiplyScalar(out.R + h).applyMatrix4(F), si: k.map((i) => out.own[i]), sw }; }, t, o);
    const g = two[0].g, { W } = two[0], m = 2 * W + (W >> 1), at = V().fromBufferAttribute(g.attributes.position, m).sub(V().setFromMatrixPosition(F)); if (V().fromBufferAttribute(g.attributes.normal, m).dot(at) < 0) two.forEach((x) => turnOver(x.g)); return two;
  }

  // a piece of something laid on the body. off: thickness, or (u, v) => thickness; rim: how far its edges turn in; from here it is ready for Kit.push
  plate(part, s0, s1, a0, a1, off, { cols = 12, rows = 5, rim = 0.007, hem = null, round = false } = {}) {
    const f = typeof off === 'function' ? off : () => off, pos = [], idx = [], si = [], sw = [], w = {}, us = [], vs = [], e = 0.012, [, limb, side] = part.match(/^(lowerarm|calf)_(.)$/) || [], stiff = limb && (s0 > 0.1 || (s0 < 0 && s1 < 0.3)), home = stiff ? this.D.bi[part] : -1, above = stiff ? this.D.bi[`${limb === 'calf' ? 'thigh' : 'upperarm'}_${side}`] : -1; // a guard on a forearm or a shin stays straight when the joint above it bends, and a cup over a knee or an elbow is hung from below it
    if (!this.D.town) return this.soft(part, s0, s1, a0, a1, f, cols, rows, rim, hem, round, home, above); // the towns' clothes
    for (let i = 0; i <= cols; i++) us.push(i / cols); for (let j = 0; j <= rows; j++) vs.push(j / rows);
    const put = (u, v) => { const out = u < 0 || u > 1 || v < 0 || v > 1, U = Math.min(1, Math.max(0, u)), T = Math.min(1, Math.max(0, v)), q = this.spot(part, s0 + (s1 - s0) * T + (hem ? hem(U, T) : 0), a0 + (a1 - a0) * U, f(U, T) - (out ? rim : 0), w); pos.push(q.p.x, q.p.y, q.p.z); for (let c = 0; c < 4; c++) { const b = this.SI[q.id * 4 + c]; si.push(b === above ? home : b); sw.push(this.SW[q.id * 4 + c]); } return pos.length / 3 - 1; };
    for (const v of vs) for (const u of us) put(u, v); const W = us.length; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * W + i; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    // the rim has corners of its own, so that an edge is an edge and not the side of a cushion
    if (rim) { const run = (ps, back) => { let a = -1; for (const [u, v, du, dv] of ps) { const b = put(u, v); put(u + du, v + dv); if (a >= 0) idx.push(...(back ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); a = b; } }; run(us.map((u) => [u, 0, 0, -e]), true); run(us.map((u) => [u, 1, 0, e])); if (!round) { run(vs.map((v) => [0, v, -e, 0])); run(vs.map((v) => [1, v, e, 0]), true); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (faces(g, W, rows + 1, this.spot(part, (s0 + s1) / 2, (a0 + a1) / 2, 0, w).d) < 0) turnOver(g);
    return { g, si: new Uint8Array(si), sw: new Uint8Array(sw) };
  }
}

// ---- under the plates -----------------------------------------------------------------------
// Body and plates bend a little differently, and a round back comes up between the corners of a flat sheet: leather showed
// through in patches. Nobody sees the leather that lies wholly under a plate, so on a rider that part is laid a few
// millimetres lower, and only as far as it has to (RIM: by the edge of one, where somebody could look under it). The plates stay as close as they are cut.
//   kit: with userData.plates, [first corner, end, …] of what lies on the leather. leave(corner, x, y, z): not this one, it looks that way. An open edge is never moved. => a geometry of its own, all but the places shared
const rings = new WeakMap(), LOW = 0.0065, RIM = 0.0024, MOST = 0.016;
export function tucked(g, kit, leave = null) {
  const P = g.attributes.position.array, I = g.index.array, n = P.length / 3; let R = rings.get(g.index);
  if (!R) { // corners that are one place, and who is next to whom
    const seen = new Map(), root = new Int32Array(n), by = Array.from({ length: n }, () => null); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; if (!seen.has(k)) { seen.set(k, i); by[i] = new Set(); } root[i] = seen.get(k); }
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = root[I[t + k]]; by[a].add(root[I[t + ((k + 1) % 3)]]); by[a].add(root[I[t + ((k + 2) % 3)]]); } const sides = new Map(); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = root[I[t + k]], b = root[I[t + ((k + 1) % 3)]], q = Math.min(a, b) * n + Math.max(a, b); sides.set(q, (sides.get(q) || 0) + 1); } const open = new Uint8Array(n); for (const [q, c] of sides) if (c < 2) open[Math.floor(q / n)] = open[q % n] = 1;
    rings.set(g.index, (R = { root, open, by: by.map((s) => s && [...s]) }));
  }
  const { root, by, open } = R, N = new Float32Array(n * 3); for (let t = 0; t < I.length; t += 3) { const a = root[I[t]] * 3, b = root[I[t + 1]] * 3, c = root[I[t + 2]] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2], q = [y * w - z * v, z * u - x * w, x * v - y * u]; for (const i of [a, b, c]) for (let e = 0; e < 3; e++) N[i + e] += q[e]; }
  const K = kit.attributes.position.array, X = kit.index.array, C = 0.03, cells = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, fl = (v) => Math.floor(v / C), list = kit.userData.plates || [], own = (i) => { for (let k = 0; k < list.length; k += 2) if (i >= list[k] && i < list[k + 1]) return true; return false; };
  for (let t = 0; t < X.length; t += 3) { if (!own(X[t])) continue; const a = X[t] * 3, b = X[t + 1] * 3, c = X[t + 2] * 3, lo = [0, 1, 2].map((e) => fl(Math.min(K[a + e], K[b + e], K[c + e]))), hi = [0, 1, 2].map((e) => fl(Math.max(K[a + e], K[b + e], K[c + e]))); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = key(x, y, z), l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]); } }
  const si = g.attributes.skinIndex.array.slice(), sw = g.attributes.skinWeight.array.slice(), Si = kit.attributes.skinIndex.array, Sw = kit.attributes.skinWeight.array; let W = {};
  const share = (i, a, b, c, u, v) => { W = {}; for (const [q, k] of [[a, 1 - u - v], [b, u], [c, v]]) for (let e = 0; e < 4; e++) { const w = Sw[q * 4 + e] * k; if (w > 0) W[Si[q * 4 + e]] = (W[Si[q * 4 + e]] || 0) + w; } return W; }, alike = (i) => { let w = 0; for (let e = 0; e < 4; e++) w += Math.min(sw[i * 4 + e], W[si[i * 4 + e]] || 0); return w; }; // the bones of a plate at one spot, and how much of them that corner has as well, 0…255
  const at = new Float32Array(n).fill(9), on = new Float32Array(n * 3), FAR = 0.016; // how high the lowest plate lies over that corner, 9: none does
  for (let i = 0; i < n; i++) { if (root[i] !== i) continue; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1, nx = N[i * 3] / l, ny = N[i * 3 + 1] / l, nz = N[i * 3 + 2] / l; if (open[i] || leave?.(i, nx, ny, nz)) continue; let last = -1;
    for (let d = -MOST; d <= FAR; d += 0.0056) { const k = key(fl(x + nx * d), fl(y + ny * d), fl(z + nz * d)); if (k === last) continue; last = k; const T = cells.get(k); if (!T) continue;
      for (const t of T) { const a = X[t] * 3, b = X[t + 1] * 3, c = X[t + 2] * 3, e1 = K[b] - K[a], e2 = K[b + 1] - K[a + 1], e3 = K[b + 2] - K[a + 2], f1 = K[c] - K[a], f2 = K[c + 1] - K[a + 1], f3 = K[c + 2] - K[a + 2], mx = e2 * f3 - e3 * f2, my = e3 * f1 - e1 * f3, mz = e1 * f2 - e2 * f1, m = mx * nx + my * ny + mz * nz; if (m < 0.4 * Math.hypot(mx, my, mz) || m < 1e-10) continue; // it has to look the same way
        const sx = K[a] - x, sy = K[a + 1] - y, sz = K[a + 2] - z, h = (sx * mx + sy * my + sz * mz) / m; if (h > FAR || h < -MOST || h >= at[i]) continue; const px = nx * h - sx, py = ny * h - sy, pz = nz * h - sz, u = ((py * f3 - pz * f2) * nx + (pz * f1 - px * f3) * ny + (px * f2 - py * f1) * nz) / m, v = ((e2 * pz - e3 * py) * nx + (e3 * px - e1 * pz) * ny + (e1 * py - e2 * px) * nz) / m; if (u >= -0.001 && v >= -0.001 && u + v <= 1.001) { share(i, X[t], X[t + 1], X[t + 2], u, v); if (alike(i) < 60) continue; /* the belly lies on the thighs in the crouch: that is not theirs */ at[i] = h; on[i * 3] = t; on[i * 3 + 1] = u; on[i * 3 + 2] = v; } } } }
  // it goes where the plate goes, too, as far as the two move alike: past an elbow or a hip it stays with its own limb
  const Q = new Float32Array(P);
  for (let i = 0; i < n; i++) {
    const r = root[i], h = at[r]; if (h > 8) continue; const edge = by[r].some((k) => at[k] > 8), low = edge ? RIM : LOW, l = Math.hypot(N[r * 3], N[r * 3 + 1], N[r * 3 + 2]) || 1, d = Math.min(MOST, low - h) / l; if (d > 0) for (let e = 0; e < 3; e++) Q[i * 3 + e] -= N[r * 3 + e] * d;
    const a = share(i, X[on[r * 3]], X[on[r * 3] + 1], X[on[r * 3] + 2], on[r * 3 + 1], on[r * 3 + 2]), k = ss(185, 250, alike(i)); if (!k) continue; for (const b in a) a[b] *= k; for (let e = 0; e < 4; e++) if (sw[i * 4 + e]) a[si[i * 4 + e]] = (a[si[i * 4 + e]] || 0) + sw[i * 4 + e] * (1 - k);
    const L = Object.entries(a).sort((p, q) => q[1] - p[1]).slice(0, 4), sum = L.reduce((p, q) => p + q[1], 0); let left = 255; for (let e = 3; e >= 0; e--) { const w = e ? Math.round(((L[e]?.[1] || 0) / sum) * 255) : left; si[i * 4 + e] = L[e] ? +L[e][0] : 0; sw[i * 4 + e] = w; left -= w; }
  }
  const o = new THREE.BufferGeometry(), mine = { position: new THREE.BufferAttribute(Q, 3), skinIndex: new THREE.BufferAttribute(si, 4), skinWeight: new THREE.BufferAttribute(sw, 4, true) }; for (const k in g.attributes) o.setAttribute(k, mine[k] || g.attributes[k]); o.setIndex(g.index); o.boundingSphere = g.boundingSphere; o.userData.own = true; return o;
}

// ---- the cloth itself ----------------------------------------------------------------------
// The body mesh let out where a suit is loose and creased, and marked where it shows
// something else than the suit's own stuff: aTint = how much skin, trousers, shirt, and how new it is (rub(bone name, t, normal, place) => how worn, 0 to 1).
//   loose { bone: metres }, long: trousers over the boots, folds metres, tint(bone name, t along it, side, front, where) => [skin, trousers, shirt] or null
const bodies = new WeakMap(), LEN = { upperarm: 0.27, lowerarm: 0.25, thigh: 0.42, calf: 0.4 };
export function cutBody(D, fig, id, suit) {
  const home = fig || D; if (!bodies.has(home)) bodies.set(home, {}); const have = bodies.get(home); if (have[id]) return have[id];
  if (fig) return (have[id] = cutBody(D, null, id, suit).map((g, l) => { const c = new THREE.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, k === 'position' || k === 'normal' ? g.attributes[k].clone() : g.attributes[k]); c.setIndex(g.index); return fig.wear(c, l); }));
  const T = D.bones.map((n) => { const m = n.match(/^(.*?)(_[lr])?$/), nx = NEXT[m[1]], a = D.J[n]; return { n: m[1], s: m[2] || '', k: suit.loose?.[m[1] + (m[2] || '')] ?? suit.loose?.[m[1]] ?? 0, a, u: nx ? D.J[nx + m[2]].clone().sub(a) : null }; });
  const p = V(), n = V(), q = V();
  return (have[id] = D.lods.map((g0) => { // normals are made anew below: the body's own are shared, never write into them
    const g = new THREE.BufferGeometry(); for (const k in g0.attributes) if (k !== 'normal') g.setAttribute(k, k === 'position' ? g0.attributes[k].clone() : g0.attributes[k]); g.setIndex(g0.index); const P = g.attributes.position, Q = g0.attributes.normal, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, tint = new Uint8Array(P.count * 4);
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(Q, i).normalize(); let out = 0, c0 = 0, c1 = 0, c2 = 0, rub = 0;
      for (let c = 0; c < 4; c++) { const w = SW[i * 4 + c] / 255; if (!w) continue; const b = T[SI[i * 4 + c]], t = b.u ? q.subVectors(p, b.a).dot(b.u) / b.u.lengthSq() : 0; out += w * b.k * (b.n === 'lowerarm' ? 1 - ss(0.6, 0.86, t) : b.n === 'calf' && !suit.long ? 1 - ss(0.22, 0.4, t) : 1); const m = suit.tint?.(b.n, t, b.s, n, p); if (m) { c0 += m[0] * w; c1 += m[1] * w; c2 += m[2] * w; } if (suit.rub) rub += w * suit.rub(b.n, t, n, p); }
      if (out > 0.0005) { const y = p.y * 46, f = Math.sin(y + Math.sin(p.x * 31 + p.z * 23) * 2.1 + p.z * 19) * 0.6 + Math.sin(y * 0.47 + p.x * 27 - p.z * 33) * 0.4; p.addScaledVector(n, out * (1 + (suit.folds ?? 0.35) * f)); P.setXYZ(i, p.x, p.y, p.z); }
      tint[i * 4] = Math.min(255, c0 * 255); tint[i * 4 + 1] = Math.min(255, c1 * 255); tint[i * 4 + 2] = Math.min(255, c2 * 255); tint[i * 4 + 3] = 255 * (1 - Math.min(1, rub));
    }
    g.setAttribute('aTint', new THREE.BufferAttribute(tint, 4, true)); // shading follows the creases
    const before = g0.clone().deleteAttribute('normal'); before.computeVertexNormals(); g.computeVertexNormals(); const A = before.attributes.normal, B = g.attributes.normal, nn = new Int8Array(P.count * 3); for (let i = 0; i < P.count; i++) { n.fromBufferAttribute(Q, i).add(p.fromBufferAttribute(B, i)).sub(q.fromBufferAttribute(A, i)).normalize(); nn[i * 3] = Math.round(n.x * 127); nn[i * 3 + 1] = Math.round(n.y * 127); nn[i * 3 + 2] = Math.round(n.z * 127); }
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 3, true)); before.dispose(); return g;
  }));
}
