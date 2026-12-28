import * as THREE from 'three';
import { fin, tube, rod, turn, sheet, rbox, place, borders } from './mold.js';
import { CLS } from './finish.js';

// ---------------------------------------------------------------------------
// Scrapyard: what you do to a clean part to make it a survivor's part. Cut it,
// dent it, give the sheet a real edge, weld a patch on, strap luggage to it.
// ---------------------------------------------------------------------------

export function rng(seed) { let s = (seed * 7919 + 101) % 2147483647; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w);
}
const raw = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };

// keep the part of g where f(x,y,z) > 0, slicing triangles on the line
export function cut(g, f) {
  const P = g.attributes.position, ix = g.index.array, pos = [], idx = [], map = new Map(), F = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++) F[i] = f(P.getX(i), P.getY(i), P.getZ(i));
  const vert = (a) => { let v = map.get(a); if (v === undefined) { v = pos.length / 3; map.set(a, v); pos.push(P.getX(a), P.getY(a), P.getZ(a)); } return v; };
  const mid = (a, b) => { const k = a < b ? `${a}_${b}` : `${b}_${a}`; let v = map.get(k); if (v === undefined) { const t = F[a] / (F[a] - F[b]); v = pos.length / 3; map.set(k, v); pos.push(P.getX(a) + (P.getX(b) - P.getX(a)) * t, P.getY(a) + (P.getY(b) - P.getY(a)) * t, P.getZ(a) + (P.getZ(b) - P.getZ(a)) * t); } return v; };
  for (let t = 0; t < ix.length; t += 3) {
    const o = []; for (let j = 0; j < 3; j++) { const a = ix[t + j], b = ix[t + ((j + 1) % 3)]; if (F[a] > 0) o.push(vert(a)); if (F[a] > 0 !== F[b] > 0) o.push(mid(a, b)); }
    for (let j = 1; j + 1 < o.length; j++) idx.push(o[0], o[j], o[j + 1]);
  }
  return raw(pos, idx);
}

// hammered and dropped: soft waviness plus hits [x, y, z, radius, depth]
export function dent(g, seed, amp = 0.004, freq = 9, hits = []) {
  const P = g.attributes.position, N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let d = (noise3(x * freq + seed, y * freq, z * freq) - 0.5) * 2 * amp;
    for (const [hx, hy, hz, r, k] of hits) d -= k * Math.exp(-((x - hx) ** 2 + (y - hy) ** 2 + (z - hz) ** 2) / (r * r));
    P.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d, z + N.getZ(i) * d);
  }
  g.computeVertexNormals(); return g;
}

// open sheet -> plate with a visible edge
export function thick(g, t = 0.004, open = false) { // open: only the turned-in edge, where nobody sees the back
  const P = g.attributes.position, N = g.attributes.normal, n = P.count, ix = g.index.array, pos = Array.from(P.array), idx = Array.from(ix);
  for (let i = 0; i < n; i++) pos.push(P.getX(i) - N.getX(i) * t, P.getY(i) - N.getY(i) * t, P.getZ(i) - N.getZ(i) * t);
  if (!open) for (let i = 0; i < ix.length; i += 3) idx.push(ix[i] + n, ix[i + 2] + n, ix[i + 1] + n);
  for (const e of borders(g).E.values()) if (e.n === 1) { const b = pos.length / 3; for (const k of [e.a, e.b, e.a + n, e.b + n]) pos.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); idx.push(b + 1, b, b + 2, b + 1, b + 2, b + 3); }
  return raw(pos, idx);
}

// hand-cut plate in its own xy plane, corners lopped, a little bent
export function slab(w, h, seed, { bend = 0.012, t = 0.004, chop = 0.16, amp = 0.0025, nu = 12, nv = 8 } = {}) {
  const r = rng(seed + 3), c = [0, 0, 0, 0].map(() => (0.3 + r()) * chop * Math.min(w, h));
  let g = sheet((u, v) => { const x = (u - 0.5) * w, y = (v - 0.5) * h; return [x, y, -bend * (u * 2 - 1) ** 2 + (noise3(x * 14 + seed, y * 14, seed) - 0.5) * amp * 2]; }, nu, nv);
  g = cut(g, (x, y) => { const q = (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0); return (w / 2 - Math.abs(x)) + (h / 2 - Math.abs(y)) - c[q] + 1e-5; });
  return thick(g, t);
}
export const stud = (r = 0.007, h = 0.005) => turn([[0.0005, h], [r * 0.7, h * 0.9], [r, h * 0.2], [r, -0.002]], 7, 'z');
// plate + its corner bolts, placed as one piece
export function bolted(K, w, h, seed, f, bolt, at, opt = {}) {
  K.add(place(slab(w, h, seed, opt), ...at), f);
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) K.add(place(stud().translate(a * (w / 2 - 0.024), b * (h / 2 - 0.024), -(opt.bend ?? 0.012) * 0.7), ...at), bolt);
}

// ---- things that follow an existing surface ---------------------------------
const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _d = new THREE.Vector3(), _o = new THREE.Vector3();
export class Skin {
  // every triangle as a corner, two edges and the way it faces, ready for a few hundred rays a machine
  constructor(geos) {
    this.m = geos.map((g) => { const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, T = new Float64Array(n * 4), was = g.boundingSphere; g.boundingSphere = null; g.computeBoundingSphere(); const s = g.boundingSphere; g.boundingSphere = was;
      for (let t = 0, o = 0; t + 2 < n; t += 3, o += 12) { const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2, x = P.getX(a), y = P.getY(a), z = P.getZ(a), ux = P.getX(b) - x, uy = P.getY(b) - y, uz = P.getZ(b) - z, vx = P.getX(c) - x, vy = P.getY(c) - y, vz = P.getZ(c) - z; T[o] = x; T[o + 1] = y; T[o + 2] = z; T[o + 3] = ux; T[o + 4] = uy; T[o + 5] = uz; T[o + 6] = vx; T[o + 7] = vy; T[o + 8] = vz; T[o + 9] = uy * vz - uz * vy; T[o + 10] = uz * vx - ux * vz; T[o + 11] = ux * vy - uy * vx; }
      return { T, s }; });
  }

  hit(o, d) {
    const X = d.x, Y = d.y, Z = d.z; let best = Infinity;
    for (const { T, s } of this.m) { const cx = s.center.x - o.x, cy = s.center.y - o.y, cz = s.center.z - o.z, k = cx * X + cy * Y + cz * Z, cc = cx * cx + cy * cy + cz * cz, rr = s.radius * s.radius * 1.0001; if (cc - k * k > rr || (k < 0 && cc > rr)) continue;
      for (let i = 0; i < T.length; i += 12) { let q = X * T[i + 9] + Y * T[i + 10] + Z * T[i + 11], g = -1; if (q > 0) g = 1; else if (q < 0) q = -q; else continue; // seen from either side
        const x = o.x - T[i], y = o.y - T[i + 1], z = o.z - T[i + 2], ux = T[i + 3], uy = T[i + 4], uz = T[i + 5], vx = T[i + 6], vy = T[i + 7], vz = T[i + 8];
        const a = g * (X * (y * vz - z * vy) + Y * (z * vx - x * vz) + Z * (x * vy - y * vx)); if (a < 0) continue; const b = g * (X * (uy * z - uz * y) + Y * (uz * x - ux * z) + Z * (ux * y - uy * x)); if (b < 0 || a + b > q) continue;
        const h = -g * (x * T[i + 9] + y * T[i + 10] + z * T[i + 11]); if (h >= 0 && h / q < best) best = h / q; } }
    return best < Infinity ? new THREE.Vector3(o.x + X * best, o.y + Y * best, o.z + Z * best).addScaledVector(d, -this.lift) : null;
  }

  // w x h patch seen from `from` looking along `dir`, wrapped on; studs all round
  patch(K, f, from, dir, w, h, rot, { lift = 0.0035, nu = 9, nv = 7, t = 0.003, bolt = null, n = 3, seed = 1, chop = 0.14 } = {}) {
    this.lift = lift; _d.set(...dir).normalize(); _u.set(0, 1, 0); if (Math.abs(_d.y) > 0.8) _u.set(0, 0, 1);
    _u.cross(_d).normalize(); _v.crossVectors(_d, _u).normalize(); const c = Math.cos(rot), s = Math.sin(rot), d = _d.clone();
    const at = (a, b) => { const x = (a * c - b * s), y = (a * s + b * c); return this.hit(_o.set(...from).addScaledVector(_u, x).addScaledVector(_v, y), d); };
    const pos = [], ok = [], idx = [], r = rng(seed), k = [0, 0, 0, 0].map(() => r() * chop);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      let a = (i / nu) * 2 - 1, b = (j / nv) * 2 - 1; const q = k[(a > 0 ? 1 : 0) + (b > 0 ? 2 : 0)], over = Math.abs(a) + Math.abs(b) - (2 - q); if (over > 0) { a -= Math.sign(a) * over / 2; b -= Math.sign(b) * over / 2; }
      const p = at((a * w) / 2, (b * h) / 2); ok.push(!!p); pos.push(...(p ? p.toArray() : [0, 0, 0]));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, e = a + nu + 1, g = e + 1; if (ok[a] && ok[b] && ok[e] && ok[g]) idx.push(a, b, e, b, g, e); }
    if (!idx.length) return this;
    const g = raw(pos, idx), P0 = new THREE.Vector3(), N0 = new THREE.Vector3(); let sum = 0; for (let i = 0; i < g.attributes.normal.count; i++) sum += N0.fromBufferAttribute(g.attributes.normal, i).dot(d);
    if (sum > 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const y = x[i]; x[i] = x[i + 1]; x[i + 1] = y; } g.computeVertexNormals(); }
    if (bolt) { const q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
      for (let i = 0; i <= n; i++) for (const [a, b] of [[(i / n) * 2 - 1, 1], [(i / n) * 2 - 1, -1]]) { const A = Math.round((a * 0.8 * 0.5 + 0.5) * nu), Bq = Math.round((b * 0.74 * 0.5 + 0.5) * nv), id = Bq * (nu + 1) + A; if (!ok[id]) continue; P0.fromArray(pos, id * 3); N0.fromBufferAttribute(g.attributes.normal, id); K.add(stud(0.0052, 0.0034).applyQuaternion(q.setFromUnitVectors(Z, N0)).translate(P0.x, P0.y, P0.z), bolt); } }
    K.add(thick(g, t), f); return this;
  }

  // a stick-welded seam laid between points, cast along dir
  bead(K, f, pts, dir, r = 0.0042) {
    this.lift = 0.0005; _d.set(...dir).normalize(); const d = _d.clone(), out = [];
    for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < 10; k++) { const t = k / 10, a = pts[i], b = pts[i + 1], p = this.hit(_o.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t), d); if (p) out.push(p.toArray()); }
    if (out.length > 3) K.add(tube(out, (t) => r * (0.72 + 0.4 * Math.abs(Math.sin(t * out.length * 4.1)) + 0.25 * h3(Math.floor(t * 60), 1, 2)), out.length * 5, 5), f); return this;
  }
}

// ---- salvage -------------------------------------------------------------------
export const S = {
  plate: fin(0x4b4a47, 0.58, 0.75, 0.62), rusty: fin(0x5a4334, 0.8, 0.35, 0.95), weld: fin(0x6a6661, 0.45, 0.85, 0.5), bolt: fin(0x5d5850, 0.5, 0.8, 0.6),
  canvas: fin(0x57503c, 0.95), leather: fin(0x3a2617, 0.78), wrap: fin(0x6d6250, 0.97, 0, 0.3), tape: fin(0x4a4a47, 0.7), rope: fin(0x7a684a, 0.96), wire: fin(0x191817, 0.7), copper: fin(0x6e3f28, 0.5, 0.8, 0.3),
};

// heat-wrapped pipe: overlapping turns of dirty cloth held by hose clamps
export function wrapped(K, pts, r, turns = 26, seg = 90) {
  K.add(tube(pts, (t) => r + 0.0035 * ((t * turns) % 1) + 0.0015, seg, 9), S.wrap);
  clampOn(K, pts, r + 0.004, 0.03); clampOn(K, pts, r + 0.004, 0.97);
}
// The same pipe in a sleeve of braided stainless wire. The strands are drawn by the light (finish.js: WEAVE), so they stay
// sharp from a hand's breadth away and cost nothing; the corners carry what heat and soot have made of the steel since.
// pts run from the cylinder head to the silencer. round: strands to the circumference, in eights
const mixC = (a, b, t) => { const q = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s; return q(16) | q(8) | q(0); };
const HEAT = [[0, 0x4a3a30], [0.05, 0x7c5a38], [0.1, 0x65494a], [0.15, 0x505564], [0.22, 0x7f7a6e], [9, 0x8a867c]]; // metres from the head
export function braided(K, pts, r, { seed = 1, from = 0.05, to = 0.95, round = 2, step = 0.012, pipe = fin(0x5c4535, 0.55, 0.8, 0.72), frays = 5 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), len = c.getLength(), rnd = rng(seed + 11), RAD = 14, R = r + 0.0036, cut = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => c.getPointAt(a + ((b - a) * i) / n).toArray());
  K.add(tube(cut(0, from + 0.03, 3), r, 4, 11), pipe).add(tube(cut(to - 0.03, 1, 3), r, 4, 11), pipe);
  const L = (to - from) * len, n = Math.ceil(L / step), loose = (t) => { const e = Math.min(t, 1 - t) * L; return R + 0.0022 * Math.exp(-(((e - 0.03) / 0.014) ** 2)) + (noise3(t * L * 34, seed, 2) - 0.5) * 0.0016; }; // pushed up into a collar where the clamps hold it
  const g = tube(cut(from, to, 22), loose, n, RAD), lay = new Float32Array((n + 1) * (RAD + 1) * 2), col = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= RAD; j++) {
    const k = i * (RAD + 1) + j, z = (i / n) * L, a = ((j % RAD) / RAD) * 6.283, at = z + from * len + (noise3(Math.cos(a) * 2, Math.sin(a) * 2, z * 20 + seed) - 0.5) * 0.05; lay[k * 2] = (j / RAD) * round; lay[k * 2 + 1] = ((z / 6.283) / R) * round;
    let h = 1; while (at > HEAT[h][0]) h++; const [z0, c0] = HEAT[h - 1], [z1, c1] = HEAT[h], soot = Math.max(0, noise3(Math.cos(a) * 1.7 + 5, Math.sin(a) * 1.7, z * 26 + seed * 3) * 1.7 - 0.62) + 0.5 * Math.exp(-Math.min(z, L - z) / 0.012);
    col.push(mixC(mixC(c0, c1, Math.max(0, Math.min(1, (at - z0) / (z1 - z0)))), 0x1a1613, Math.min(0.86, soot)));
  }
  g.userData.lay = lay; K.add(g, { ...fin((x, y, z, i) => col[i], 0.44, 0.92, 0.2), k: CLS.WEAVE });
  for (const t of [from, to]) crimp(K, c, t, R, S.bolt); clampOn(K, pts, R + 0.0018, from + 0.03 / len); clampOn(K, pts, R + 0.0018, to - 0.03 / len);
  // strands that have let go: a few wires out of one crossing, each its own way
  const F = c.computeFrenetFrames(40), w = fin(0x8d8a82, 0.42, 0.9, 0.3), _a = new THREE.Vector3(), _b = new THREE.Vector3();
  for (let q = 0; q < frays; q++) { const t = from + (to - from) * (0.1 + 0.8 * rnd()), a = rnd() * 6.283, o = c.getPointAt(t), T = c.getTangentAt(t), f = Math.round(t * 40);
    _a.copy(F.normals[f]).multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[f], Math.sin(a)); _b.crossVectors(T, _a);
    for (let i = 0; i < 3; i++) { const l = 0.012 + rnd() * 0.02, s = rnd() < 0.5 ? 1 : -1, P = (u, up) => o.clone().addScaledVector(_a, R + up).addScaledVector(T, u * l * 0.75).addScaledVector(_b, s * u * l * (0.6 + 0.5 * rnd())).toArray(); K.add(tube([P(-0.3, -0.001), P(0.25, 0.002), P(0.7, 0.004 + rnd() * 0.006), P(1, 0.006 + rnd() * 0.012)], 0.00065, 4, 3), w); } }
}
// a ferrule pressed on with eight jaws
function crimp(K, c, t, R, f) {
  const g = turn([[R - 0.003, -0.011], [R + 0.0024, -0.011], [R + 0.0034, -0.008], [R + 0.0034, 0.008], [R + 0.0024, 0.011], [R - 0.003, 0.011]], 24, 'z'), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = 1 - 0.055 * Math.max(0, Math.cos(Math.atan2(P.getY(i), P.getX(i)) * 8)) ** 2 * (Math.abs(P.getZ(i)) < 0.009 ? 1 : 0); P.setXY(i, P.getX(i) * k, P.getY(i) * k); }
  g.computeVertexNormals(); const p = c.getPointAt(t); K.add(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), c.getTangentAt(t))).translate(p.x, p.y, p.z), f);
}
export function clampOn(K, pts, r, t) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), p = c.getPointAt(t), d = c.getTangentAt(t), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
  for (const g of [turn([[r, -0.006], [r + 0.003, -0.006], [r + 0.003, 0.006], [r, 0.006]], 16, 'z'), rbox(0.014, 0.012, 0.016, 0.002, 0, r + 0.007, 0)]) K.add(g.applyQuaternion(q).translate(p.x, p.y, p.z), S.bolt);
}
export function jerry(K, at, f, w = 0.1, h = 0.27, d = 0.2) {
  const G = (g, m) => K.add(place(g, ...at), m);
  G(dent(rbox(w, h, d, 0.022), at[2] * 9, 0.003, 12), f);
  for (const s of [1, -1]) { const x = s * (w / 2 + 0.001), a = h * 0.32, b = d * 0.32; G(rod([x, -a, -b], [x, a, b], 0.0055, 5), f); G(rod([x, -a, b], [x, a, -b], 0.0055, 5), f); } // pressed cross
  for (const x of [-0.026, 0, 0.026]) G(tube([[x, h / 2 - 0.006, -d * 0.2], [x, h / 2 + 0.026, -d * 0.16], [x, h / 2 + 0.026, d * 0.12], [x, h / 2 - 0.006, d * 0.16]], 0.006, 10, 5), f);
  G(turn([[0.001, 0.04], [0.02, 0.038], [0.022, 0]], 10, 'y').translate(0, h / 2, d * 0.34), S.bolt);
  for (const y of [-h * 0.3, h * 0.3]) band(K, at, w + 0.008, d + 0.008, y, S.leather);
}
function band(K, at, w, d, y, f) { const e = (a, p) => Math.sign(a) * Math.abs(a) ** p; K.add(place(sheet((u, v) => { const a = u * 6.28319; return [e(Math.cos(a), 0.35) * w / 2, y + (v - 0.5) * 0.022, e(Math.sin(a), 0.35) * d / 2]; }, 28, 1), ...at), f); }
export function bedroll(K, x, y, z, len, r, seed, f = S.canvas) {
  const g = turn([[0.001, -len / 2 + 0.012], [r * 0.45, -len / 2], [r * 0.5, -len / 2 + 0.01], [r * 0.92, -len / 2 + 0.004], [r, -len / 2 + 0.03], [r, -len * 0.27], [r * 0.86, -len * 0.23], [r, -len * 0.19], [r * 1.02, 0], [r, len * 0.19], [r * 0.86, len * 0.23], [r, len * 0.27], [r, len / 2 - 0.03], [r * 0.92, len / 2 - 0.004], [r * 0.5, len / 2 - 0.01], [r * 0.45, len / 2], [0.001, len / 2 - 0.012]], 22);
  K.add(dent(g, seed, r * 0.09, 16).translate(x, y, z), f);
  for (const s of [1, -1]) K.add(turn([[r * 0.88, -0.011], [r * 0.93, -0.011], [r * 0.93, 0.011], [r * 0.88, 0.011]], 20).translate(x + s * len * 0.23, y, z), S.leather);
}
export function ammoBox(K, at, f) {
  const G = (g, m) => K.add(place(g, ...at), m);
  G(dent(rbox(0.1, 0.17, 0.25, 0.008), 4, 0.002, 12), f); G(rbox(0.108, 0.022, 0.26, 0.006, 0, 0.09, 0), f); G(rbox(0.02, 0.07, 0.03, 0.004, 0, 0.055, 0.132), S.bolt); G(tube([[0, 0.1, -0.05], [0, 0.125, -0.04], [0, 0.125, 0.04], [0, 0.1, 0.05]], 0.005, 8, 5), S.bolt);
  for (const z of [-0.07, 0.07]) K.add(place(rbox(0.106, 0.18, 0.02, 0.004, 0, 0, z), ...at), S.leather);
}
// round salvage lamp in a welded cage; dead ones keep their cracked glass
export function lampCan(K, M, x, y, z, r, live, cage = true, deep = 1) { // deep: a shallower can, for where there is little room behind it
  K.add(dent(turn([[r * 0.9, 0.012], [r, 0.008], [r, -0.02 * deep], [r * 0.82, -0.06 * deep], [r * 0.4, -0.09 * deep], [0.001, -0.095 * deep]], 20, 'z'), x * 90, 0.0018, 20).translate(x, y, z), S.rusty);
  K.add(turn([[0.001, 0.012], [r * 0.6, 0.009], [r * 0.9, 0.002]], 18, 'z').translate(x, y, z), live ? M.lamp : M.glass);
  if (!cage) return; const zz = z + 0.034;
  for (const k of [-0.5, 0, 0.5]) { const h = r * Math.sqrt(1 - k * k) * 1.04; K.add(tube([[x - h, y + k * r, z], [x - h * 0.8, y + k * r, zz], [x + h * 0.8, y + k * r, zz], [x + h, y + k * r, z]], 0.0028, 10, 5), S.bolt); }
  K.add(tube([[x, y - r * 1.04, z], [x, y - r * 0.8, zz], [x, y + r * 0.8, zz], [x, y + r * 1.04, z]], 0.0028, 10, 5), S.bolt);
}
// wiring that was only ever meant to be temporary
export function loom(K, a, b, seed, n = 3, sag = 0.05) {
  const r = rng(seed); for (let i = 0; i < n; i++) { const j = () => (r() - 0.5) * 0.035; K.add(tube([a, [a[0] * 0.67 + b[0] * 0.33 + j(), a[1] * 0.67 + b[1] * 0.33 - sag * r() + j(), a[2] * 0.67 + b[2] * 0.33 + j()], [a[0] * 0.33 + b[0] * 0.67 + j(), a[1] * 0.33 + b[1] * 0.67 - sag * r(), a[2] * 0.33 + b[2] * 0.67 + j()], b], 0.0032 + r() * 0.0015, 14, 4), i === 1 ? S.copper : S.wire); }
}
