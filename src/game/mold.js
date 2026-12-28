import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { classOf, CLS } from './finish.js';

// ---------------------------------------------------------------------------
// Mold — a tiny sculpting kit for hero props. Shapes are lofted, swept,
// turned or draped, each vertex carries colour + (roughness, metalness, rust,
// glow), and a whole machine merges down to one mesh with one material.
// ---------------------------------------------------------------------------

const tmpC = new THREE.Color();
const spow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);

// finish: { c: hex | (x,y,z)=>hex, r, m, rust, e }
export const fin = (c, r = 0.5, m = 0, rust = 0, e = 0, p = 0) => ({ c, r, m, rust, e, p }); // p: layered paint, see WORN in materials.js; a finish may carry ew: how hard its edges were used (1)

const crom = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

// sections: [t, cx, cy, rx, ry, e] — superellipse rings strung along `axis`
// ('z': ring in xy; 'y': ring in xz). e: 1 = ellipse, <1 = boxier.
export function loft(sections, { axis = 'z', seg = 18, sub = 3 } = {}) {
  const S = [];
  for (let i = 0; i < sections.length - 1; i++) {
    const p = sections;
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < sub; k++) {
      const t = k / sub, o = [];
      for (let j = 0; j < 6; j++) o.push(crom(a[j] ?? 1, b[j] ?? 1, c[j] ?? 1, d[j] ?? 1, t));
      o[3] = Math.max(0.0005, o[3]); o[4] = Math.max(0.0005, o[4]);
      S.push(o);
    }
  }
  const l = sections[sections.length - 1];
  S.push([l[0], l[1], l[2], l[3], l[4], l[5] ?? 1]);
  const pos = [], idx = [];
  const put = (u, v, t) => (axis === 'z' ? pos.push(u, v, t) : pos.push(u, t, v));
  for (const [t, cx, cy, rx, ry, e] of S) for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    put(cx + rx * spow(Math.cos(a), e), cy + ry * spow(Math.sin(a), e), t);
  }
  for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * seg + i, b = j * seg + ((i + 1) % seg), c = a + seg, d = b + seg;
    idx.push(a, b, c, b, d, c);
  }
  for (const [j, f] of [[0, 1], [S.length - 1, 0]]) { // caps: own ring, own normal
    const base = pos.length / 3; const s = S[j]; put(s[1], s[2], s[0]);
    for (let i = 0; i < seg; i++) { const o = (j * seg + i) * 3; pos.push(pos[o], pos[o + 1], pos[o + 2]); }
    for (let i = 0; i < seg; i++) { const a = base + 1 + i, b = base + 1 + ((i + 1) % seg); if (f) idx.push(base, b, a); else idx.push(base, a, b); }
  }
  return orient(geo(pos, idx));
}

function geo(pos, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function orient(g) { // closed shapes: make sure outside is outside
  const p = g.attributes.position.array, ix = g.index.array; let v = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
    v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  if (v < 0) flip(g);
  return g;
}
function flip(g) {
  const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  const n = g.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] = -n[i];
}

// swept pipe; r is a number or t => radius
export function tube(points, r = 0.02, seg = 16, rad = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, rad), P = g.attributes.position, N = g.attributes.normal, c = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c); const R = typeof r === 'function' ? r(i / seg) : r;
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; P.setXYZ(k, c.x + N.getX(k) * R, c.y + N.getY(k) * R, c.z + N.getZ(k) * R); }
  }
  return g;
}
// straight, so there is no curve to follow: the same corners as tube([a, b], r, 1, rad), many times faster
export function rod(a, b, r, rad = 8) {
  const t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), x = Math.abs(t.x), y = Math.abs(t.y), z = Math.abs(t.z), n = new THREE.Vector3();
  if (z <= Math.min(x, y)) n.z = 1; else if (y <= x) n.y = 1; else n.x = 1;
  n.crossVectors(t, n.crossVectors(t, n).normalize()); const w = new THREE.Vector3().crossVectors(t, n), P = new Float32Array((rad + 1) * 6), N = new Float32Array((rad + 1) * 6), I = [];
  for (let i = 0, k = 0; i < 2; i++) for (let j = 0; j <= rad; j++) { const f = (j / rad) * Math.PI * 2, s = Math.sin(f), c = -Math.cos(f), o = i ? b : a; for (const [h, p, q] of [[0, n.x, w.x], [1, n.y, w.y], [2, n.z, w.z]]) { N[k] = c * p + s * q; P[k++] = o[h] + r * (c * p + s * q); } }
  for (let j = 1; j <= rad; j++) I.push(j - 1, rad + j, j, rad + j, rad + 1 + j, j);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return g;
}

// turned part: profile [[radius, height]...] about `axis`
export function turn(profile, seg = 20, axis = 'x') {
  const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(Math.max(r, 0.0001), h)), seg);
  const n = profile.length, w = new Float32Array(n * (seg + 1)); for (let j = 0, l = 0.001; j < n; j++) { if (j) l += Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]); for (let i = 0; i <= seg; i++) w[i * n + j] = l; } g.userData.groove = w; // how far along the profile the tool had come
  if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  return g;
}

// draped sheet from f(u,v) -> [x,y,z]
export function sheet(f, nu = 10, nv = 8) {
  const n = (nu + 1) * (nv + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = new (n > 65535 ? Uint32Array : Uint16Array)(nu * nv * 6);
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k += 3) { const p = f(i / nu, j / nv); P[k] = p[0]; P[k + 1] = p[1]; P[k + 2] = p[2]; }
  for (let j = 0, k = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I[k++] = a; I[k++] = b; I[k++] = c; I[k++] = b; I[k++] = d; I[k++] = c; }
  for (let t = 0; t < I.length; t += 3) { // what computeVertexNormals() works out, number for number, without asking for every corner by name
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x = P[b], y = P[b + 1], z = P[b + 2], ux = P[c] - x, uy = P[c + 1] - y, uz = P[c + 2] - z, vx = P[a] - x, vy = P[a + 1] - y, vz = P[a + 2] - z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[c] += nx; N[c + 1] += ny; N[c + 2] += nz;
  }
  for (let k = 0; k < N.length; k += 3) { const x = N[k], y = N[k + 1], z = N[k + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); N[k] = x * l; N[k + 1] = y * l; N[k + 2] = z * l; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}

export function rbox(w, h, d, b = 0.012, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const r = Math.min(w / 2, h / 2, d / 2, Math.min(b, w * 0.45, h * 0.45, d * 0.45)), { S, N } = (corners ||= boxCorners()), n = S.length, P = new Float32Array(n), M = new Float32Array(n), half = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < n; i++) { P[i] = half[i % 3] * S[i] + N[i] * r; M[i] = N[i]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M, 3)); return place(g, x, y, z, rx, ry, rz);
}
// Three's RoundedBoxGeometry with one bevel, number for number, but worked out once:
// a grid of bikes has two thousand of these, and most of the time went into pictures nobody puts on them.
let corners = null;
function boxCorners() {
  const p = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3).toNonIndexed().attributes.position.array, S = new Float64Array(p.length), N = new Float64Array(p.length), v = new THREE.Vector3(), k = 0.5 / 3;
  for (let i = 0; i < p.length; i += 3) { for (let j = 0; j < 3; j++) S[i + j] = Math.sign(p[i + j]); v.set(p[i] - S[i] * k, p[i + 1] - S[i + 1] * k, p[i + 2] - S[i + 2] * k).normalize().toArray(N, i); }
  return { S, N };
}
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
export function place(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  return g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s));
}

// how much each vertex sticks out: open borders and outward folds are where
// paint gets knocked off first
const ukey = (P, i) => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`;
export function borders(g) { // welded ids + directed edges that belong to one face only
  const P = g.attributes.position, ix = g.index.array, ids = new Map(), id = new Int32Array(P.count), E = new Map();
  for (let i = 0; i < P.count; i++) { const k = ukey(P, i); let v = ids.get(k); if (v === undefined) ids.set(k, (v = ids.size)); id[i] = v; }
  const N = ids.size + 1;
  for (let t = 0; t < ix.length; t += 3) for (let j = 0; j < 3; j++) {
    const a = ix[t + j], b = ix[t + ((j + 1) % 3)], x = id[a], y = id[b]; if (x === y) continue;
    const k = x < y ? x * N + y : y * N + x, e = E.get(k); if (e) { e.n++; e.f2 = t; } else E.set(k, { a, b, n: 1, f: t });
  }
  return { id, E, count: ids.size };
}
function exposure(g) {
  const P = g.attributes.position, ix = g.index.array, { id, E, count } = borders(g), w = new Float32Array(count), out = new Float32Array(P.count);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3(), m = new THREE.Vector3();
  const face = (t, n, c) => { A.fromBufferAttribute(P, ix[t]); B.fromBufferAttribute(P, ix[t + 1]); C.fromBufferAttribute(P, ix[t + 2]); c?.copy(A).add(B).add(C).divideScalar(3); n.copy(B).sub(A).cross(C.sub(A)).normalize(); };
  const c1 = new THREE.Vector3();
  for (const e of E.values()) {
    let v = 1; if (e.n > 1) { face(e.f, n1, c1); face(e.f2, n2, m); const bend = 1 - n1.dot(n2); v = m.sub(c1).dot(n1) < 0 ? Math.min(1, bend * 2.2) : 0; }
    if (v > w[id[e.a]]) w[id[e.a]] = v; if (v > w[id[e.b]]) w[id[e.b]] = v;
  }
  for (let i = 0; i < P.count; i++) out[i] = w[id[i]];
  return out;
}

export class Mold {
  constructor({ worn = false, fine = false } = {}) { this.parts = []; this.worn = worn; this.fine = fine; } // fine: no layered paint, but the grain of finish.js. A finish that says `clean` is that on a worn machine: no mud, no oil on it

  add(g, f) {
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.clearGroups(); g.morphAttributes = {};
    const P = g.attributes.position, n = P.count, col = new Float32Array(n * 3), sf = new Float32Array(n * 4);
    const fn = typeof f.c === 'function'; if (!fn) tmpC.set(f.c);
    for (let i = 0; i < n; i++) {
      if (fn) tmpC.set(f.c(P.getX(i), P.getY(i), P.getZ(i), i));
      col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b;
      sf[i * 4] = f.r; sf[i * 4 + 1] = f.m; sf[i * 4 + 2] = f.rust; sf[i * 4 + 3] = f.e;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSurf', new THREE.BufferAttribute(sf, 4));
    if (this.worn || this.fine) {
      const w = new Float32Array(n * 3), on = this.worn && !f.clean, ed = on && f.p ? exposure(g) : null, gr = !f.p && f.m >= 0.6 && g.userData.groove?.length === n ? g.userData.groove : null, k = classOf(f, !!gr), lay = k === CLS.WEAVE && g.userData.lay; // lay: where on the weave a corner is, round the part and along it
      for (let i = 0; i < n; i++) { w[i * 3] = on ? f.p || 0 : 0; w[i * 3 + 1] = ed ? ed[i] * (f.ew ?? 1) : gr ? gr[i] : 0; w[i * 3 + 2] = on ? 1 + k : -k; }
      if (lay) for (let i = 0; i < n; i++) { w[i * 3] = lay[i * 2]; w[i * 3 + 1] = lay[i * 2 + 1]; w[i * 3 + 2] = -k; }
      g.setAttribute('aWear', new THREE.BufferAttribute(w, 3));
    }
    this.parts.push(g);
    return this;
  }

  // the part and its reflection across the bike's centreline
  both(g, f) {
    const h = g.clone(); h.scale(-1, 1, 1);
    if (!h.index) h.setIndex([...Array(h.attributes.position.count).keys()]);
    const ix = h.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
    // scale() leaves the normals pointing the old way in x only if inverted twice
    const n = g.attributes.normal, m = h.attributes.normal; for (let i = 0; i < n.count; i++) m.setXYZ(i, -n.getX(i), n.getY(i), n.getZ(i));
    return this.add(g, f).add(h, f);
  }

  mesh(material) {
    const g = mergeGeometries(this.parts.map((p) => { // uniform index type
      const a = p.index.array; if (!(a instanceof Uint32Array)) p.setIndex(new THREE.BufferAttribute(Uint32Array.from(a), 1)); return p;
    }));
    this.parts.forEach((p) => p.dispose()); this.parts = [];
    const m = new THREE.Mesh(g, material); m.castShadow = true; m.receiveShadow = true;
    return m;
  }
}
