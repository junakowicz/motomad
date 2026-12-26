import * as THREE from 'three';

// ---------------------------------------------------------------------------
// The tailor. Slices the modelled body across the torso and every limb once, and
// cuts whatever is worn from those slices: a plate keeps the shape and the
// weights of the body right under it, so it bends where the rider bends.
//   torso: s 0 at the hips, 1 at the collar; a 0 left, 90 the back, 180 right, 270 the chest
//   limbs: s 0 at the joint, 1 at the next; a 0 outside, 90 front, 180 inside, 270 behind
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), N = 40, PI = Math.PI;
const TORSO = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01'];
const NEAR = { upperarm: ['clavicle', 'lowerarm'], lowerarm: ['upperarm', 'hand'], thigh: ['pelvis', 'calf'], calf: ['thigh', 'foot'] }, NEXT = { upperarm: 'lowerarm', lowerarm: 'hand', thigh: 'calf', calf: 'foot' };
export const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const h1 = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

let fit = null;
export const tailor = (D) => (fit ||= new Fit(D));

const REACH = { upperarm: 0.082, lowerarm: 0.062, thigh: 0.125, calf: 0.086 };
class Fit {
  constructor(D) {
    this.D = D; const g = D.lods[0], SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, n = g.attributes.position.count; this.P = g.attributes.position.array; this.SI = SI; this.SW = SW; this.I = g.index.array;
    this.dom = new Uint8Array(n); for (let i = 0; i < n; i++) { let b = 0; for (let k = 1; k < 4; k++) if (SW[i * 4 + k] > SW[i * 4 + b]) b = k; this.dom[i] = SI[i * 4 + b]; }
    this.parts = {}; const J = D.J, up = J.neck_01.clone().sub(J.spine_03).normalize(), at = [J.pelvis, J.spine_01, J.spine_02, J.spine_03, J.spine_03.clone().addScaledVector(up, 0.23)], low = J.spine_01.clone().sub(J.pelvis).normalize();
    const path = new THREE.CatmullRomCurve3(at); this.torso = this.cut(TORSO, 21, (s) => { const c = path.getPointAt(s * 0.985 + 0.005); return [c, path.getTangentAt(s).lerp(s < 0.4 ? low : up, 0.4).normalize()]; });
  }

  part(name) { if (name === 'torso') return this.torso; if (this.parts[name]) return this.parts[name]; const [b, s] = name.split('_'), J = this.D.J, a = J[name], z = J[`${NEXT[b]}_${s}`], d = z.clone().sub(a), n = d.clone().normalize(); return (this.parts[name] = this.cut([name, ...NEAR[b].map((x) => (x === 'pelvis' ? x : `${x}_${s}`))], 13, (t) => [a.clone().addScaledVector(d, t), n], s === 'r', REACH[b])); }

  // rows of loops: 40 points each, with whose bones they follow
  // reach: how far from the bone a limb can be. Beyond that lies the other half of a bent knee
  cut(bones, rows, at, flip = false, reach = 0.3) {
    const ok = new Set(bones.map((b) => this.D.bi[b])), { P, I, dom, SI, SW } = this, tris = []; for (let t = 0; t < I.length; t += 3) if (ok.has(dom[I[t]]) && ok.has(dom[I[t + 1]]) && ok.has(dom[I[t + 2]])) tris.push(t);
    const out = [], d = [0, 0, 0], q = V(), r = V();
    for (let j = 0; j < rows; j++) {
      const [o, n] = at(j / (rows - 1)), S = [], c = V(), od = o.dot(n);
      for (const t of tris) { for (let k = 0; k < 3; k++) { const i = I[t + k] * 3; d[k] = P[i] * n.x + P[i + 1] * n.y + P[i + 2] * n.z - od; }
        for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; if (d[k] * d[m] >= 0) continue; const f = d[k] / (d[k] - d[m]), a = I[t + k], b = I[t + m]; q.set(P[a * 3] + (P[b * 3] - P[a * 3]) * f, P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * f, P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * f); if (q.distanceToSquared(o) > reach * reach) continue; S.push([q.clone(), f < 0.5 ? a : b]); } }
      const u = V(flip ? -1 : 1, 0, 0); u.addScaledVector(n, -u.dot(n)).normalize(); const w = V().crossVectors(n, u); if (flip) w.negate(); const bin = new Array(N).fill(null);
      const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9); for (const [p] of S) { lo.min(p); hi.max(p); } c.copy(S.length ? lo.add(hi).multiplyScalar(0.5) : o); c.addScaledVector(n, od - c.dot(n));
      for (const [p, i] of S) { r.subVectors(p, c); const a = Math.atan2(r.dot(w), r.dot(u)), k = ((Math.round((a / (2 * PI)) * N) % N) + N) % N, R = r.length(); if (!bin[k] || R > bin[k][0]) bin[k] = [R, i]; }
      if (S.length < 8) { if (out.length) out.push(out[out.length - 1]); continue; }
      for (let k = 0; k < N; k++) if (!bin[k]) { let a = 1; while (!bin[(k + a) % N] && !bin[(k - a + N) % N]) a++; bin[k] = (bin[(k + a) % N] || bin[(k - a + N) % N]).slice(); }
      const rad = bin.map((_, k) => Math.max(bin[k][0], (bin[(k + 1) % N][0] + bin[(k + N - 1) % N][0]) / 2, ((bin[(k + 2) % N][0] + bin[(k + N - 2) % N][0]) / 2) * 0.99)); // hard things span a hollow
      out.push({ c, n: n.clone(), pts: rad.map((R, k) => { const a = (k / N) * 2 * PI; return c.clone().addScaledVector(u, Math.cos(a) * R).addScaledVector(w, Math.sin(a) * R); }), dir: rad.map((_, k) => { const a = (k / N) * 2 * PI; return u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); }), id: bin.map((b) => b[1]) });
    }
    return out;
  }

  // the point of a part at height s and angle a (degrees), `off` metres out of the body
  spot(part, s, a, off = 0, w = null) {
    const L = this.part(part), y = Math.min(0.9999, Math.max(0, s)) * (L.length - 1), j = Math.floor(y), fy = y - j, x = (((a / 360) % 1) + 1) % 1 * N, k = Math.floor(x) % N, fx = x - Math.floor(x), A = L[j], B = L[Math.min(L.length - 1, j + 1)], k1 = (k + 1) % N;
    const p = V(), d = V(); for (const [R, i, m] of [[A, k, (1 - fy) * (1 - fx)], [A, k1, (1 - fy) * fx], [B, k, fy * (1 - fx)], [B, k1, fy * fx]]) { p.addScaledVector(R.pts[i], m); d.addScaledVector(R.dir[i], m); } d.normalize();
    if (s < 0 || s > 1) p.addScaledVector(A.n, (s < 0 ? s : s - 1) * L[0].c.distanceTo(L[L.length - 1].c)); p.addScaledVector(d, off); if (w) w.id = (fy < 0.5 ? A : B).id[fx < 0.5 ? k : k1]; return w ? Object.assign(w, { p, d, n: A.n }) : p;
  }

  // a piece of something laid on the body. off: thickness, or (u, v) => thickness; rim: how far its edges turn in; from here it is ready for Kit.push
  plate(part, s0, s1, a0, a1, off, { cols = 12, rows = 5, rim = 0.007, hem = null, round = false } = {}) {
    const f = typeof off === 'function' ? off : () => off, pos = [], idx = [], si = [], sw = [], w = {}, us = [], vs = [], e = 0.012;
    for (let i = 0; i <= cols; i++) us.push(i / cols); for (let j = 0; j <= rows; j++) vs.push(j / rows); if (rim) { if (!round) { us.unshift(-e); us.push(1 + e); } vs.unshift(-e); vs.push(1 + e); }
    for (const v of vs) for (const u of us) { const out = u < 0 || u > 1 || v < 0 || v > 1, U = Math.min(1, Math.max(0, u)), T = Math.min(1, Math.max(0, v)), q = this.spot(part, s0 + (s1 - s0) * T + (hem ? hem(U, T) : 0), a0 + (a1 - a0) * U, f(U, T) - (out ? rim : 0), w); pos.push(q.p.x, q.p.y, q.p.z); for (let c = 0; c < 4; c++) { si.push(this.SI[q.id * 4 + c]); sw.push(this.SW[q.id * 4 + c]); } }
    const W = us.length; for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    { const P = g.attributes.position, M = g.attributes.normal, m = Math.floor(vs.length / 2) * W + Math.floor(W / 2), q = this.spot(part, (s0 + s1) / 2, (a0 + a1) / 2, 0, w); if (V().fromBufferAttribute(M, m).dot(q.d) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } for (let i = 0; i < M.array.length; i++) M.array[i] *= -1; } void P; }
    return { g, si: new Uint8Array(si), sw: new Uint8Array(sw) };
  }
}

// ---- the cloth itself ----------------------------------------------------------------------
// The body mesh let out where a suit is loose and creased, and marked where it shows
// something else than the suit's own stuff: aTint = how much skin, trousers, shirt.
//   loose { bone: metres }, folds metres, tint(bone name, t along it, side, front) => [skin, trousers, shirt] or null
const bodies = new WeakMap(), LEN = { upperarm: 0.27, lowerarm: 0.25, thigh: 0.42, calf: 0.4 };
export function cutBody(D, fig, id, suit) {
  const home = fig || D; if (!bodies.has(home)) bodies.set(home, {}); const have = bodies.get(home); if (have[id]) return have[id];
  if (fig) return (have[id] = cutBody(D, null, id, suit).map((g) => { const c = new THREE.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, k === 'position' || k === 'normal' ? g.attributes[k].clone() : g.attributes[k]); c.setIndex(g.index); return fig.wear(c); }));
  const T = D.bones.map((n) => { const m = n.match(/^(.*?)(_[lr])?$/), nx = NEXT[m[1]], a = D.J[n]; return { n: m[1], s: m[2] || '', k: suit.loose?.[m[1] + (m[2] || '')] ?? suit.loose?.[m[1]] ?? 0, a, u: nx ? D.J[nx + m[2]].clone().sub(a) : null }; });
  const p = V(), n = V(), q = V();
  return (have[id] = D.lods.map((g0) => { // normals are made anew below: the body's own are shared, never write into them
    const g = new THREE.BufferGeometry(); for (const k in g0.attributes) if (k !== 'normal') g.setAttribute(k, k === 'position' ? g0.attributes[k].clone() : g0.attributes[k]); g.setIndex(g0.index); const P = g.attributes.position, Q = g0.attributes.normal, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, tint = new Uint8Array(P.count * 4);
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(Q, i).normalize(); let out = 0, c0 = 0, c1 = 0, c2 = 0;
      for (let c = 0; c < 4; c++) { const w = SW[i * 4 + c] / 255; if (!w) continue; const b = T[SI[i * 4 + c]], t = b.u ? q.subVectors(p, b.a).dot(b.u) / b.u.lengthSq() : 0; out += w * b.k * (b.n === 'lowerarm' ? 1 - ss(0.6, 0.86, t) : b.n === 'calf' ? 1 - ss(0.22, 0.4, t) : 1); const m = suit.tint?.(b.n, t, b.s, n); if (m) { c0 += m[0] * w; c1 += m[1] * w; c2 += m[2] * w; } }
      if (out > 0.0005) { const y = p.y * 46, f = Math.sin(y + Math.sin(p.x * 31 + p.z * 23) * 2.1 + p.z * 19) * 0.6 + Math.sin(y * 0.47 + p.x * 27 - p.z * 33) * 0.4; p.addScaledVector(n, out * (1 + (suit.folds ?? 0.35) * f)); P.setXYZ(i, p.x, p.y, p.z); }
      tint[i * 4] = Math.min(255, c0 * 255); tint[i * 4 + 1] = Math.min(255, c1 * 255); tint[i * 4 + 2] = Math.min(255, c2 * 255); tint[i * 4 + 3] = 255;
    }
    g.setAttribute('aTint', new THREE.BufferAttribute(tint, 4, true)); // shading follows the creases
    const before = g0.clone().deleteAttribute('normal'); before.computeVertexNormals(); g.computeVertexNormals(); const A = before.attributes.normal, B = g.attributes.normal, nn = new Int8Array(P.count * 3); for (let i = 0; i < P.count; i++) { n.fromBufferAttribute(Q, i).add(p.fromBufferAttribute(B, i)).sub(q.fromBufferAttribute(A, i)).normalize(); nn[i * 3] = Math.round(n.x * 127); nn[i * 3 + 1] = Math.round(n.y * 127); nn[i * 3 + 2] = Math.round(n.z * 127); }
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 3, true)); before.dispose(); return g;
  }));
}
