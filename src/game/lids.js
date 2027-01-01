import * as THREE from 'three';
import { fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { h1, ss } from './fit.js';

// ---------------------------------------------------------------------------
// What is on a head. Modelled round the helmet's middle: x left, y up, z to the
// front, the skull inside 0.134 x 0.152 x 0.166. Every lid keeps clear of the
// collar (y > -0.13) and of the bars.
//   top   how much bigger than a plain half shell its dome is, so that a crest still
//         sits on it; 0: nothing can be fixed to it
//   face  whether something can go in front (a grille, a welder's plate)
//   ears  they stick out of it; under any other lid they lie flat
//   shut  it covers the whole face, so it has to reach under the chin that is in it
//   build (mold, the rider's colours, materials, the colour of their scarf if they have one)
// ---------------------------------------------------------------------------
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const STEEL = fin(0x77746c, 0.45, 0.85, 0.45), IRON = fin(0x3c3a37, 0.55, 0.8, 0.6), RUST = fin(0x5a3a26, 0.7, 0.5, 0.85), RUBBER = fin(0x1d1b19, 0.9), LEATHER = fin(0x3e2a1a, 0.75), DARK = fin(0x0d0d0d, 0.9), BONE = fin(0xb9ab8a, 0.7);
const aim = (g, at, dir) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...dir).normalize())).translate(...at);
const shell = (a, e, r = 1) => [Math.sin(a) * Math.cos(e) * 0.134 * r, Math.sin(e) * 0.152 * r, Math.cos(a) * Math.cos(e) * 0.166 * r * (Math.cos(a) < 0 ? 1.05 : 1)];
const ridge = (t, r = 1, x = 0) => { const k = Math.sqrt(Math.max(0, 1 - (x / 0.134) ** 2)); return [x, Math.sin(t) * 0.152 * k * r, Math.cos(t) * 0.166 * k * r * (Math.cos(t) < 0 ? 1.05 : 1)]; };
const dome = (H, r, e0, f, nu = 40, nv = 12, warp = null) => H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI, e = e0(a) + v * (PI / 2 - e0(a)), p = shell(a, e, r); return warp ? warp(p, a, e) : p; }, nu, nv), f);
const hoop = (H, y, w, r, f, a0 = -PI, a1 = PI, n = 32) => H.add(sheet((u, v) => { const a = a0 + (a1 - a0) * u, yy = y + (v - 0.5) * w, k = Math.sqrt(Math.max(0.04, 1 - (yy / 0.152) ** 2)); return [Math.sin(a) * 0.134 * k * r, yy, Math.cos(a) * 0.166 * k * r * (Math.cos(a) < 0 ? 1.05 : 1)]; }, n, 1), f);
const bolt = (H, at, f = STEEL, r = 0.007) => H.add(aim(turn([[r, -0.001], [r * 0.8, r * 0.6], [0.001, r * 0.75]], 7, 'y'), at, at), f);
// something that has to be round when it is on: a head is higher than it is wide, and a shut lid is drawn long over a long jaw (putLid). Made round its own middle, then set down at `at`
const trued = (g, at) => { const { k, down } = HEAD, s = k.x, m = new THREE.Matrix4().makeScale(1, s / (k.y * (at[1] < 0 ? down : 1)), s / k.z); return g.applyMatrix4(m).translate(...at); };
const facets = (g) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return q; };
// what joins the two glasses: over the nose, not through it
const bridge = (H, x, y, z, r, f) => { const n = HEAD.skin(0, y + 0.006)[0] + r + 0.003; H.add(tube([[-x, y, z], [-x * 0.5, y + 0.005, Math.max(z, n - 0.002)], [0, y + 0.0065, Math.max(z, n)], [x * 0.5, y + 0.005, Math.max(z, n - 0.002)], [x, y, z]], r, 12, 6), f); };
const goggles = (H, { y = -0.004, z = 0.148, gap = 0.055, R = 0.0315, glass = fin(0xa85f1c, 0.1, 0.7), rim = IRON, band = LEATHER, r = 1.02 }) => {
  for (const s of [1, -1]) { const at = [s * gap, y, z], d = [s * 0.24, 0, 1]; H.add(aim(turn([[R, -0.014], [R * 1.14, 0.002], [R * 1.1, 0.018], [R * 0.93, 0.02], [R * 0.9, 0.012]], 18, 'y'), at, d), rim); H.add(aim(turn([[R * 0.92, 0.013], [R * 0.5, 0.018], [0.001, 0.0195]], 14, 'y'), at, d), glass); }
  bridge(H, 0.022, y + 0.008, z + 0.012, 0.0042, rim); if (band) hoop(H, y, 0.024, r, band, 0.66, 2 * PI - 0.66, 28);
};

// ---- three old half shells -----------------------------------------------------
// A pressed bowl that stops above the ears, goggles under its edge, a strap under the chin. The rest is the rider's own
// face. `face` lies on their skin, `ring` on the bowl: a round the head (0: straight ahead), y up, o off it. Straps and
// edges are a cross-section [up, out] carried round one of the two. d: what tells ten riders in the same lid apart.
let HEAD = null; // whose head it is made for (heads.js): how far out the skin is, in the lid's own numbers, and where the chin is
const face = (a, y, o = 0) => { const [r, dx, dz] = HEAD.skin(a, y, true); return [dx * (r + o), y, dz * (r + o)]; };
// a point of something in front of the face, pushed out where a nose or a chin would come through it
const clear = (p, o = 0.01) => { const a = Math.atan2(p[0] / 0.1246, p[2] / 0.1544), [r, dx, dz] = HEAD.skin(a, p[1] < 0 ? p[1] * HEAD.down : p[1]), l = Math.hypot(p[0], p[2]); return l >= r + o ? p : [dx * (r + o), p[1], dz * (r + o)]; };
const ring = (a, y, o = 0) => { const c = Math.cos(a), k = Math.sqrt(Math.max(0.04, 1 - (y / 0.152) ** 2)); return [Math.sin(a) * (0.134 * k + o), y, c * (0.166 * k * (c < 0 ? 1.05 : 1) + o)]; };
const round = (H, at, prof, f, n = 36, a0 = -PI, a1 = PI) => H.add(sheet((u, v) => at(a0 + (a1 - a0) * u, ...prof[Math.round(v * (prof.length - 1))]), n, prof.length - 1), f);
const strap = (w, t) => [[-w / 2, 0], [-w * 0.43, t], [w * 0.43, t], [w / 2, 0]];
// a strap from point to point [a, y] of the cloth
const lace = (H, P, w, f, { n = 9, o = 0.004, t = 0.003 } = {}) => { const at = (q) => { const s = Math.min(P.length - 1.001, q * (P.length - 1)), i = Math.floor(s), k = s - i, A = P[Math.max(0, i - 1)], B = P[i], C = P[i + 1], D = P[Math.min(P.length - 1, i + 2)]; return [0, 1].map((j) => 0.5 * (2 * B[j] + (C[j] - A[j]) * k + (2 * A[j] - 5 * B[j] + 4 * C[j] - D[j]) * k * k + (3 * B[j] - A[j] - 3 * C[j] + D[j]) * k * k * k)); }; H.add(sheet((u, v) => { const [a, y] = at(u), q = at(Math.min(1, u + 0.02)), r = at(Math.max(0, u - 0.02)), da = (q[0] - r[0]) * 0.13, dy = q[1] - r[1], l = Math.hypot(da, dy) || 1, [d, h] = strap(w, t)[Math.round(v * 3)]; return face(a - (dy / l) * d / 0.13, y + (da / l) * d, o + h); }, n, 3), f); };
// on a bare head the strap goes where straps go: down the cheek and under the chin
const under_chin = (H, s, w, f, from) => { const [, cy, cz0] = HEAD.chin, cz = Math.max(cz0 * 0.75, 0.083), up = Math.min(1, cy / -0.173) /* drawn on a long jaw */, C = new THREE.CatmullRomCurve3([...from.map(([a, y], i) => face(s * a, y * (1 + (up - 1) * (i / (from.length - 1))), 0.005)), [s * 0.05, cy + 0.006, cz - 0.001], [s * 0.022, cy - 0.004, cz], [-s * 0.004, cy - 0.005, cz]].map((p) => V(...p))), mid = V(0, cy + 0.11, cz - 0.005); H.add(sheet((u, v) => { const p = C.getPoint(u), t = C.getTangent(u), n = p.clone().sub(mid).normalize(), q = n.clone().cross(t).normalize(), [d, h] = strap(w, 0.003)[Math.round(v * 3)]; return p.addScaledVector(q, d).addScaledVector(n, h).toArray(); }, 18, 3), f); };
const DYED = new Map(), shades = (c, dark, a, b) => { const k = `${c} ${dark} ${a} ${b}`; if (!DYED.has(k)) { if (DYED.size > 400) DYED.clear(); const p = new THREE.Color(c), q = new THREE.Color(dark); DYED.set(k, Array.from({ length: 9 }, (_, i) => p.clone().lerp(q, a + (b - a) * i / 8))); } return DYED.get(k); }; // nine steps of a colour: worked out once, not at every corner
const blot = (x, y, z) => 0.5 + 0.5 * Math.sin(x * 47 + z * 31) * Math.sin(y * 53 - z * 23 + x * 19 + 1); // 0..1, a hand's breadth across
const differ = (C, rag, q = 0) => { const s = (C.body * 7 + C.accent * 3 + C.rider + C.helmet * 5 | 0) % 9973 + q * 31, of = (L, k) => L[Math.floor(h1(s, k) * L.length)], c = rag != null ? mix(rag, 0x40382c, 0.2) : mix(of([0x7a6a4a, 0x666a4f, 0x5a6670, 0x7a4633, 0x7f745f, 0x675a4a], 1), C.accent, 0.1); return { of, rag: c, hide: of([0x61422a, 0x513825, 0x48382b, 0x6a482a], 2) }; };
const hide = (c, r = 0.62) => { const T = shades(c, 0x120c08, 0, 0.36); return { ...fin(c, r), c: (x, y, z) => T[Math.round(8 * blot(x * 1.3, y * 1.6, z * 1.3))] }; };
const enamel = (c) => { const T = shades(c, 0x33291d, 0.1, 0.36); return { ...fin(c, 0.36, 0.06, 0.42), c: (x, y, z) => T[Math.round(8 * blot(x, y, z))] }; };
// flakes knocked out of the paint, most of them low down where it gets put on the ground: all in one piece
const chips = (edge, seed, n = 18) => { const P = [], I = []; for (let i = 0; i < n; i++) { const a = h1(i, seed) * 2 * PI, e = i % 3 ? Math.asin((edge(a) + 0.012) / 0.152) + h1(i, seed + 1) ** 2 * 0.5 : 0.5 + h1(i, seed + 1) * 0.7, R = 0.002 + 0.0052 * h1(i, seed + 2) ** 3, b = P.length / 3; P.push(...shell(a, e, 1.0035)); for (let k = 0; k < 7; k++) { const g = k / 7 * 2 * PI, q = R * (0.45 + 0.9 * h1(k, i + seed)); P.push(...shell(a + Math.cos(g) * q * 1.6 / (0.15 * Math.cos(e)), e + Math.sin(g) * q / 0.15, 1.0022)); I.push(b, b + 1 + k, b + 1 + (k + 1) % 7); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
// the bowl from its edge up, the edge bound in leather
const bowl = (H, edge, C, bind, seed, nu = 44, nv = 12) => {
  H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI, e = Math.asin(edge(a) / 0.152); return shell(a, e + (PI / 2 - e) * v); }, nu, nv), enamel(C.helmet)); round(H, (a, d, o) => ring(a, edge(a) + d, o), [[0.001, -0.007], [-0.0045, -0.002], [-0.003, 0.0045], [0.006, 0.005], [0.0085, 0]], bind, nu);
  round(H, (a, d) => { const w = 0.6 * Math.sin(a * 9 + seed) + 0.5 * Math.sin(a * 23 + seed * 3) + 0.4 * h1(Math.round(a * 14), seed) - 0.35; return ring(a, edge(a) + 0.006 + d * (0.0022 + 0.0055 * Math.max(0, w)), 0.0006); }, [[0], [1]], WORN, nu * 2); // rubbed to the metal along the edge
  H.add(chips(edge, seed), WORN);
};
const OLD = new THREE.Color(0x43281b), BARE = new THREE.Color(0x57524a), WORN = { ...fin(0x5b5148, 0.55, 0.55, 0.62), c: (x, y, z) => (blot(x * 5, y * 5, z * 5) > 0.5 ? OLD : BARE) }, PALE = fin(0xb0a792, 0.55, 0, 0.2);
const stripe = (H, x, w, f, t0 = 0.36, t1 = 2.92, n = 20) => H.add(sheet((u, v) => ridge(t0 + (t1 - t0) * v, 1.0045, x + (u - 0.5) * w), Math.ceil(w / 0.013), n), f);
// a pair of goggles is an outline (x from in to out, up by T and down by B), a pad behind it, a frame on it, glass in it
const pow = (v, p) => Math.sign(v) * Math.abs(v) ** p;
const eyes = (H, { x0, x1, T, B, z, y = 0.004, p = 3, n = 24, s = 1, pad, rim }) => { const at = (g, d, h) => { let c = Math.cos(g), i = Math.sin(g); const m = (Math.abs(c) ** p + Math.abs(i) ** p) ** (1 / p); c /= m; i /= m; const t = 0.5 + 0.5 * c, nx = pow(c, p - 1) / (x1 - x0), ny = pow(i, p - 1) / (2 * T(t)), l = Math.hypot(nx, ny), X = x0 + (x1 - x0) * t + nx / l * d; return [s * X, y + (i > 0 ? T(t) : B(t)) * i + ny / l * d, z(X) + h]; }; for (const [Q, f] of [[[[0.001, -0.036], [0.0068, -0.024], [0.0078, -0.007], [0.005, -0.001]], pad], [[[0.0052, -0.003], [0.0062, 0.002], [0.002, 0.0046], [-0.0022, 0.0015]], rim]]) round(H, at, Q, f, n); };
const pane = (H, { x0, x1, T, B, z, y = 0.004, p = 3, s = 1 }, t0, t1, f, nu = 4, nv = 2) => H.add(sheet((u, v) => { const t = t0 + (t1 - t0) * u, q = (1 - Math.abs(t * 2 - 1) ** p) ** (1 / p), x = x0 + (x1 - x0) * t; return [s * x, y + q * (-B(t) + (T(t) + B(t)) * v), z(x) + 0.001]; }, nu, nv), f);
const dusty = (c, y0, h, r = 0.13) => { const T = shades(c, 0x857350, 0.02, 0.6); return { ...fin(c, r, 0.62), c: (x, y) => T[Math.round(8 * Math.min(1, ss(0.35, 1, Math.abs(y - y0) / h)))] }; }; // wiped with a glove: clean in the middle
const buckle = (H, a, y, w, h, o, f = STEEL, on = face) => H.add(sheet((u, v) => { const g = (u + 0.125) * 2 * PI, c = pow(Math.cos(g), 0.5), i = pow(Math.sin(g), 0.5), [d, q] = [[0.002, 0], [0.0015, 0.0025], [-0.0015, 0.0025], [-0.002, 0]][Math.round(v * 3)]; return on(a + c * (w / 2 + d) / 0.13, y + i * (h / 2 + d), o + q); }, 8, 3), f);

const HALF = {
  // a pudding basin, leather over the ears and the nape, split glass
  road: (H, C, M, rag) => {
    const D = differ(C, rag), L = hide(D.hide), Ld = hide(mix(D.hide, 0x120c08, 0.35)), edge = (a) => 0.017 + 0.03 * Math.cos(a), frame = D.of([fin(0x6f5835, 0.5, 0.75, 0.42), fin(0x77746c, 0.44, 0.85, 0.42), fin(0x55524b, 0.5, 0.8, 0.5)], 3);
    bowl(H, edge, C, Ld, 3); stripe(H, 0, 0.038, { ...fin(mix(C.accent, 0x8a7a62, 0.2), 0.4, 0.05, 0.35) }); for (const s of [1, -1]) stripe(H, s * 0.0265, 0.005, PALE);
    const low = (a) => -0.108 + 0.012 * ss(0.4, -0.9, Math.cos(a)), out = (y) => 0.0066 + 0.007 * ss(0, 0.09, -y), a0 = (v) => 0.9 + 0.13 * v; // the flaps in one piece from cheek to cheek
    H.add(sheet((u, v) => { const g = a0(v), a = g + (2 * PI - 2 * g) * u, y = low(a) + (edge(a) + 0.002 - low(a)) * v; return face(a, y, out(y)); }, 34, 5), L); round(H, (a, d, o) => face(a, low(a) + d, out(low(a)) + o), [[-0.0015, -0.003], [-0.001, 0.0028], [0.0065, 0.0028], [0.0075, 0]], Ld, 34, 0.9, 2 * PI - 0.9);
    for (const s of [1, -1]) { H.add(sheet((u, v) => { const y = low(0.9) + (edge(0.95) - low(0.9)) * v, a = 0.9 + 0.13 * v + [-0.012, -0.006, 0.05, 0.056][Math.round(u * 3)]; return face(s * a, y, out(y) + [-0.003, 0.0028, 0.0028, 0][Math.round(u * 3)]); }, 3, 5), Ld);
      const E = (g, r, o) => { const y = -0.058 + Math.sin(g) * r; return face(s * (1.62 + Math.cos(g) * r / 0.13), y, out(y) + o); }; H.add(sheet((u, v) => E(u * 2 * PI, [0.0255, 0.0245, 0.0205, 0.001][Math.round(v * 3)], [0, 0.003, 0.0034, 0.0034][Math.round(v * 3)]), 14, 3), Ld); for (let i = 0; i < 5; i++) { const g = i / 5 * 2 * PI + 0.3, o = E(g, 0.0115, 0), q = E(g, 0.0115, 1); H.add(aim(turn([[0.0042, 0.0036], [0.0028, 0.0046], [0.0001, 0.0036]], 6, 'y'), o, [q[0] - o[0], q[1] - o[1], q[2] - o[2]]), DARK); }
      under_chin(H, s, 0.016, L, [[1.12, -0.095], [1.0, -0.115], [0.8, -0.14]]); bolt(H, ring(s * 1.25, edge(1.25) + 0.013, 0.001), frame, 0.006); bolt(H, ring(s * 2.5, edge(2.5) + 0.013, 0.001), frame, 0.006); }
    buckle(H, 1.04, -0.107, 0.02, 0.018, 0.0085); lace(H, [[PI - 0.55, -0.078], [PI, -0.08], [PI + 0.55, -0.078]], 0.013, Ld, { o: 0.0125, n: 6 }); buckle(H, PI, -0.08, 0.016, 0.018, 0.0155);
    const G = { x0: 0.0185, x1: 0.0915, T: (t) => 0.029 + 0.003 * t, B: (t) => 0.024 + 0.014 * Math.sin(Math.min(1, t * 1.25) * PI) ** 0.8, z: (x) => (x < 0.055 ? 0.1835 - (x - 0.0185) * 0.14 : 0.1784 - (x - 0.055) * 0.9), pad: Ld, rim: frame }, glass = dusty(D.of([0x2c332f, 0x6b4a1e, 0x34434a, 0x4a4f36], 4), 0.002, 0.036);
    for (const s of [1, -1]) { const g = { ...G, s }; eyes(H, g); pane(H, g, 0.02, 0.527, glass, 3); pane(H, g, 0.527, 0.98, glass, 3); H.add(rod([s * 0.0565, 0.036, 0.1795], [s * 0.0565, -0.034, 0.1795], 0.0024, 5), frame); }
    for (const y of [0.007, 0.019]) bridge(H, 0.0195, y, 0.184, 0.0026, frame);
    round(H, (a, d, o) => { const k = Math.min(a, 2 * PI - a), y = 0.004 - 0.036 * ss(0.8, 2.6, k); return face(a, y + d, out(y) + 0.0032 + 0.011 * ss(1.15, 0.66, k) + o); }, strap(0.02, 0.0028), fin(mix(D.hide, 0x14110e, 0.55), 0.85), 32, 0.655, 2 * PI - 0.655);
  },
  // the dirt one: no flaps, a short steel peak on three studs, one wide glass on a broad strap
  cross: (H, C, M, rag) => {
    const D = differ(C, rag, 1), L = hide(D.hide), Ld = hide(mix(D.hide, 0x120c08, 0.4)), edge = (a) => 0.006 + 0.042 * Math.cos(a) + 0.006 * Math.cos(2 * a), paint = { ...fin(mix(C.accent, 0x8a7a62, 0.16), 0.42, 0.08, 0.45) }, studs = fin(0x77746c, 0.4, 0.85, 0.4), rubber = fin(0x23201d, 0.8);
    bowl(H, edge, C, Ld, 8); for (const s of [1, -1]) stripe(H, s * 0.026, 0.015, paint, 0.62);
    { const B = (u) => { const a = (u * 2 - 1) * 0.86, w = u * 2 - 1; return [ring(a, 0.073 - 0.027 * w * w, 0.0015), w]; }, at = (u, v, d = 0) => { const [p, w] = B(u); return [p[0] * (1 + 0.14 * v), p[1] + v * (0.012 - 0.013 * w * w) + 0.005 * Math.sin(v * PI) - d, p[2] + v * 0.052 * (1 - 0.42 * w * w - 0.2 * w ** 6)]; }; H.add(sheet((u, v) => at(1 - u, v), 14, 4), paint); H.add(sheet((u, v) => at(u, v, 0.0028), 14, 3), fin(mix(C.accent, 0x15110d, 0.7), 0.8, 0, 0.5)); H.add(tube(Array.from({ length: 13 }, (_, i) => at(i / 12, 1, 0.0014)), 0.0028, 22, 5), WORN); for (const u of [0.12, 0.5, 0.88]) { const p = at(u, 0.1); bolt(H, [p[0] * 1.01, p[1] + 0.002, p[2]], studs, 0.0062); } }
    for (const s of [1, -1]) { lace(H, [[s * 1.2, 0.016], [s * 1.3, -0.03], [s * 1.36, -0.072]], 0.014, L, { o: 0.009, n: 5 }); lace(H, [[s * 1.95, 0.0], [s * 1.68, -0.035], [s * 1.36, -0.072]], 0.014, L, { o: 0.0095, n: 5 }); under_chin(H, s, 0.015, L, [[1.36, -0.07], [1.15, -0.1], [0.85, -0.135]]); bolt(H, face(s * 1.36, -0.07, 0.0135), studs, 0.008); bolt(H, ring(s * 1.2, edge(1.2) + 0.013, 0.001), studs, 0.006); bolt(H, ring(s * 1.95, edge(1.95) + 0.013, 0.001), studs, 0.006); }
    buckle(H, 1.13, -0.103, 0.02, 0.018, 0.0085);
    const G = { x0: -0.098, x1: 0.098, T: (t) => 0.033 - 0.003 * (t * 2 - 1) ** 2, B: (t) => 0.034 + 0.004 * Math.sin(t * 2 * PI) ** 2 - 0.026 * Math.exp(-(((t - 0.5) / 0.15) ** 2)), z: (x) => 0.183 - 3.7 * x * x, p: 3.6, n: 36, pad: rubber, rim: fin(mix(0x2b2825, C.accent, 0.18), 0.6) }; eyes(H, G); pane(H, G, 0.01, 0.99, dusty(D.of([0x7d4614, 0x6a4c1c, 0x4c3018, 0x4b513e], 4), 0.004, 0.036, 0.2), 16, 3);
    for (const x of [-0.055, -0.02, 0.02, 0.055]) H.add(sheet((u, v) => [x + (u - 0.5) * 0.022, 0.0405 + v * 0.002, G.z(x) - 0.018 + v * 0.01], 1, 1), DARK); // air holes over the glass
    const path = (a, d, o) => { const k = Math.min(a, 2 * PI - a), y = 0.004 + 0.012 * ss(1.0, 2.6, k); return ring(a, y + d, 0.0035 + 0.009 * ss(1.1, 0.72, k) + 0.0045 * ss(0.9, 1.3, k) * ss(2.3, 1.7, k) + o); }, web = mix(D.rag, 0x3a3228, 0.5); round(H, path, strap(0.034, 0.003), fin(web, 0.95), 34, 0.725, 2 * PI - 0.725); round(H, (a, d, o) => path(a, d, o + 0.0036), [[-0.005, 0], [0.005, 0]], fin(mix(C.accent, 0x2a231a, 0.25), 0.9), 34, 0.735, 2 * PI - 0.735);
    buckle(H, 2.35, 0.0155, 0.026, 0.04, 0.0065, studs, (a, y, o) => path(a, y - 0.0155, o));
  },
  // the bowl goes down over the ears, two round glasses
  open: (H, C) => {
    const L = fin(0x2c2016, 0.85), edge = (a) => { const c = Math.cos(a); return 0.046 - 0.118 * ss(0.62, -0.1, c) - 0.014 * ss(-0.2, -1, c); };
    bowl(H, edge, C, L, 5, 52, 12); stripe(H, 0, 0.052, { ...fin(mix(C.accent, 0x8a7a62, 0.3), 0.45, 0.05, 0.3) }, 0.34, 2.75);
    const glass = fin(0, 0.12, 0.6), glow = shades(0x7a4416, 0x54452e, 0, 0.9); for (const s of [1, -1]) { const at = [s * 0.056, 0.0, 0.157], d = [s * 0.3, 0, 1]; H.add(aim(turn([[0.0375, -0.034], [0.037, -0.014], [0.033, -0.006]], 18, 'y'), at, d), L); H.add(aim(turn([[0.032, -0.008], [0.0355, -0.002], [0.035, 0.01], [0.032, 0.013], [0.029, 0.011], [0.0285, 0.006]], 18, 'y'), at, d), IRON); H.add(aim(turn([[0.029, 0.007], [0.016, 0.0115], [0.001, 0.013]], 16, 'y'), at, d), { ...glass, c: (x, y) => glow[Math.round(8 * ss(0.3, 1, Math.hypot(x - at[0], y) / 0.03))] }); }
    bridge(H, 0.0225, 0.008, 0.17, 0.0038, IRON);
    round(H, (a, d, o) => { const k = Math.min(a, 2 * PI - a), y = 0.0 - 0.012 * ss(0.8, 2.6, k); return ring(a, y + d, 0.0015 + 0.013 * ss(1.0, 0.64, k) + 0.005 * ss(0.8, 1.0, k) * ss(1.5, 1.25, k) + o); }, strap(0.024, 0.0026), L, 34, 0.62, 2 * PI - 0.62);
  },
  // off the river cup, thirty years ago: spun out of one sheet, with a tail so that the air lets go of it. Nobody sells it
  eleven: (H, C, M, rag) => {
    const D = differ(C, rag, 2), L = hide(mix(D.hide, 0x3a2415, 0.5)), Ld = hide(mix(D.hide, 0x120c08, 0.5)), GREEN = 0x21402c, CREAM = 0xa9a084, edge = (a) => 0.02 + 0.034 * Math.cos(a), frame = fin(0x6f5835, 0.5, 0.75, 0.42);
    // the tail: only behind, only near the middle, and it runs out into a blunt edge
    const long = (a, e) => { const c = Math.max(0, -Math.cos(a)); return 1 + 0.3 * c ** 5 * Math.cos(e) ** 1.4 * (1 - 0.35 * Math.max(0, Math.sin(e))); }, at = (a, e, r = 1) => { const p = shell(a, e, r); p[2] *= long(a, e); return p; }, low = (a) => Math.asin(edge(a) / 0.152), up = (a, d) => low(a) + (PI / 2 - low(a)) * d;
    const green = shades(GREEN, 0x15140e, 0.02, 0.42), cream = shades(CREAM, 0x3f3524, 0.08, 0.46), paint = fin(GREEN, 0.34, 0.08, 0.4);
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI; return at(a, up(a, v)); }, 52, 14), { ...paint, c: (x, y, z) => (Math.abs(x) < 0.034 ? cream : green)[Math.round(8 * blot(x, y, z))] });
    for (const s of [1, -1]) H.add(sheet((u, v) => { const t = 0.3 + 2.62 * v, x = s * (0.036 + (u - 0.5) * 0.0042), p = ridge(t, 1.004, x), e = Math.asin(Math.min(1, p[1] / 0.153)); p[2] *= long(Math.cos(t) < 0 ? PI : 0, e); return p; }, 1, 26), fin(0x6a2219, 0.5));
    round(H, (a, d, o) => { const p = ring(a, edge(a) + d, o); p[2] *= long(a, low(a)); return p; }, [[0.001, -0.007], [-0.0045, -0.002], [-0.003, 0.0045], [0.006, 0.005], [0.0085, 0]], Ld, 52); H.add(chips(edge, 11, 26), WORN);
    // 11, on a disc: once in front and once on each side, by hand
    const disc = (a0, e0, R) => { const put = (x, y, r) => shell(a0 + x / (0.15 * Math.cos(e0 + y / 0.15)), e0 + y / 0.15, r); H.add(sheet((u, v) => { const g = u * 2 * PI, q = R * (1 - v) * (1 + 0.012 * Math.sin(g * 5)); return put(Math.cos(g) * q, Math.sin(g) * q, 1.005); }, 26, 3), { ...fin(0xb9b094, 0.5), c: (x, y, z) => cream[Math.round(3 + 3 * blot(x * 1.4, y * 1.4, z))] });
      for (const k of [-1, 1]) { const w = R * 0.115, h = R * 0.56, x0 = k * R * 0.3, X = (y) => x0 + y * 0.1; H.add(sheet((u, v) => { const y = (v - 0.5) * 2 * h; return put(X(y) + (u - 0.5) * 2 * w, y, 1.0095); }, 2, 5), fin(0x17150f, 0.6)); H.add(sheet((u, v) => { const x = X(h) - w - R * 0.17 * (1 - u), y = h - R * 0.02 - R * 0.2 * (1 - u) - v * w * 1.5; return put(x, y, 1.0095); }, 3, 1), fin(0x17150f, 0.6)); } };
    disc(0, 0.72, 0.034); for (const s of [1, -1]) disc(s * PI * 0.54, 0.56, 0.036);
    // short leather over the ears, cut away for the cheeks, and the strap
    const down = (a) => { const k = Math.min(Math.abs(a), 2 * PI - Math.abs(a)); return -0.074 + 0.05 * ss(1.75, 2.7, k) + 0.02 * ss(1.35, 1.0, k); }, out = (y) => 0.0062 + 0.006 * ss(0, 0.09, -y), g0 = 0.98;
    H.add(sheet((u, v) => { const a = g0 + (2 * PI - 2 * g0) * u, y = down(a) + (edge(a) + 0.002 - down(a)) * v; return face(a, y, out(y)); }, 34, 4), L); round(H, (a, d, o) => face(a, down(a) + d, out(down(a)) + o), [[-0.0015, -0.003], [-0.001, 0.0028], [0.0065, 0.0028], [0.0075, 0]], Ld, 34, g0, 2 * PI - g0);
    for (const s of [1, -1]) { H.add(sheet((u, v) => { const y = down(g0) + (edge(g0) - down(g0)) * v; return face(s * (g0 + [-0.012, -0.006, 0.05, 0.056][Math.round(u * 3)]), y, out(y) + [-0.003, 0.0028, 0.0028, 0][Math.round(u * 3)]); }, 3, 4), Ld); under_chin(H, s, 0.015, L, [[1.3, -0.066], [1.1, -0.1], [0.84, -0.138]]); bolt(H, ring(s * 1.3, edge(1.3) + 0.013, 0.001), frame, 0.006); }
    buckle(H, 1.12, -0.096, 0.02, 0.018, 0.0085, frame);
    const G = { x0: 0.017, x1: 0.087, T: (t) => 0.026 + 0.004 * t, B: (t) => 0.026 + 0.01 * Math.sin(Math.min(1, t * 1.25) * PI) ** 0.8, z: (x) => (x < 0.055 ? 0.1835 - (x - 0.017) * 0.14 : 0.1782 - (x - 0.055) * 0.9), p: 2.5, pad: Ld, rim: frame }, glass = dusty(0x4b4a34, 0.002, 0.034); for (const s of [1, -1]) { eyes(H, { ...G, s }); pane(H, { ...G, s }, 0.02, 0.98, glass, 6); } for (const y of [0.006, 0.017]) bridge(H, 0.0185, y, 0.184, 0.0026, frame);
    round(H, (a, d, o) => { const k = Math.min(a, 2 * PI - a), y = 0.004 - 0.03 * ss(0.8, 2.6, k); return face(a, y + d, out(y) + 0.0032 + 0.011 * ss(1.15, 0.66, k) + o); }, strap(0.018, 0.0028), fin(0x2a2018, 0.85), 32, 0.645, 2 * PI - 0.645);
  },
};

export const LIDS = {
  road: { name: 'PUDDING BASIN', price: 0, towns: [], top: 1, face: true, text: 'An old half shell with leather over the ears and goggles with split lenses.', build: HALF.road },
  cross: { name: 'PEAK AND GOGGLES', ears: true, price: 0, towns: [], top: 1, face: true, text: 'A half shell with a short steel peak and one wide pair of goggles.', build: HALF.cross },
  open: { name: 'HALF SHELL AND GOGGLES', ears: true, price: 85, towns: ['ember', 'kampong', 'highcliff', 'lowwater'], top: 1, face: false, text: 'Half a helmet that comes down over the ears, with round goggles.', build: HALF.open },

  eleven: { name: 'NUMBER ELEVEN', from: 'kampong', top: 0, face: true, text: 'This helmet won the river cup nine times. The cup has another rider’s name on it.', build: HALF.eleven }, // nobody sells it
  cap: { name: 'DUST CAP', price: 70, towns: ['lastlight', 'gullport', 'mothercap'], top: 0, face: false, text: 'A cap sewn from an old saddle. It protects little, but gives more bullet time.', build: (H, C) => {
    const q = mix(0x4a3120, C.helmet, 0.22), L = { ...fin(q, 0.66), c: (x, y, z) => mix(q, 0x1a120c, 0.12 + 0.2 * Math.abs(Math.sin(x * 40 + z * 30))) }, seam = fin(mix(q, 0x120c08, 0.5), 0.8);
    dome(H, 0.985, (a) => (Math.cos(a) > 0.35 ? 0.2 : -0.1 - 0.62 * ss(0.35, -0.1, Math.cos(a)) + 0.1 * ss(-0.5, -1, Math.cos(a))), L, 44, 14);
    for (const x of [0, -0.07, 0.07]) H.add(tube(Array.from({ length: 12 }, (_, i) => ridge(0.32 + (i / 11) * 2.7, 0.99, x)), 0.0042, 20, 5), seam); H.add(tube(Array.from({ length: 13 }, (_, i) => shell((i / 12 * 2 - 1) * 1.15, 0.19, 0.995)), 0.0072, 24, 6), seam);
    for (const s of [1, -1]) { H.add(sheet((u, v) => { const p = shell(s * (1.05 + u * 0.85), -0.1 - v * 0.72, 1.005 + 0.012 * Math.sin(v * PI)); return [p[0], Math.max(p[1], -0.128), p[2]]; }, 6, 6), L); bolt(H, shell(s * 1.4, -0.34, 1.02), STEEL, 0.009); under_chin(H, s, 0.015, seam, [[1.4, -0.085], [1.1, -0.115], [0.85, -0.14]]); }
    goggles(H, { glass: fin(0x5c6a4a, 0.12, 0.6), rim: fin(0x8a6a34, 0.4, 0.8, 0.35), r: 1.012 });
  } },

  bucket: { name: 'THE BUCKET', shut: true, price: 120, towns: ['gorge', 'lastlight'], top: 0, face: false, text: 'A steel feed bucket. It is strong, but gives less bullet time.', build: (H, C) => {
    const q = mix(0x6d6b63, C.helmet, 0.3), T = { ...fin(q, 0.5, 0.75, 0.7) }, y0 = -0.128, y1 = 0.152, wob = (a, y) => 1 + 0.012 * Math.sin(a * 5 + y * 40) + 0.03 * Math.min(0, Math.sin(a * 2 + 1.3) + 0.55) * Math.exp(-((y - 0.07) ** 2) / 0.002);
    const at = (a, y, r = 1) => { const t = (y - y0) / (y1 - y0), k = (1.06 - 0.075 * t) * wob(a, y) * r; return [Math.sin(a) * 0.137 * k, y, Math.cos(a) * 0.168 * k + 0.002]; };
    H.add(sheet((u, v) => at((u * 2 - 1) * PI, y0 + v * (y1 - y0)), 40, 9), T); H.add(sheet((u, v) => { const p = at((u * 2 - 1) * PI, y1 - 0.006, 1 - v * 0.98); return p; }, 30, 2), T); for (const [y, r] of [[y1, 0.0058], [y0 + 0.004, 0.0062]]) H.add(tube(Array.from({ length: 29 }, (_, i) => at((i / 28) * 2 * PI, y)), r, 44, 6), STEEL);
    H.add(tube(Array.from({ length: 21 }, (_, i) => at((i / 20) * 2 * PI, 0.09, 1.004)), 0.0042, 40, 5), T); // the bucket's own rib
    H.add(sheet((u, v) => at((u * 2 - 1) * 1.05, -0.008 + (v - 0.5) * 0.026, 1.006), 18, 1), DARK); for (const y of [0.008, -0.025]) H.add(tube(Array.from({ length: 11 }, (_, i) => at((i / 10 * 2 - 1) * 1.07, y, 1.008)), 0.0036, 18, 5), RUST);
    H.add(sheet((u, v) => at((u - 0.5) * 0.24, -0.03 - v * 0.094, 1.008 + 0.022 * (1 - Math.abs(u * 2 - 1))), 4, 4), T); for (const s of [1, -1]) for (let i = 0; i < 6; i++) H.add(aim(turn([[0.0055, 0], [0.001, 0.0008]], 7, 'y'), at(s * (0.3 + (i % 3) * 0.13), -0.062 - Math.floor(i / 3) * 0.026, 1.006), [Math.sin(s * 0.4), 0, 1]), DARK);
    for (const s of [1, -1]) { bolt(H, at(s * PI / 2, 0.112, 1.02), IRON, 0.013); H.add(tube([at(s * PI / 2, 0.112, 1.04), [s * 0.158, 0.05, -0.02], [s * 0.15, 0.0, -0.05]], 0.0042, 10, 5), IRON); } // half its handle
  } },

  plate: { name: 'WELDED FACE', shut: true, price: 165, towns: ['neon', 'kampong', 'lowwater'], top: 1.01, face: false, text: 'Six pieces of steel, welded together. It is very strong, but gives less bullet time.', build: (H, C) => {
    const q = mix(0x5b5a54, C.helmet, 0.26), T = fin(q, 0.5, 0.8, 0.6), T2 = fin(mix(q, 0x1c1712, 0.35), 0.55, 0.8, 0.7), weld = fin(0x8d887c, 0.45, 0.9, 0.35);
    H.add(facets(sheet((u, v) => shell((u * 2 - 1) * PI, 0.24 + v * (PI / 2 - 0.24), 1.012), 10, 4)), T); H.add(facets(sheet((u, v) => { const p = shell(PI + (u * 2 - 1) * 1.9, 0.26 - v * 1.05, 1.0); return [p[0], Math.max(p[1], -0.13), p[2]]; }, 6, 3)), T2);
    const F = [[[-0.128, 0.062, 0.062], [-0.052, 0.068, 0.17], [0.052, 0.068, 0.17], [0.128, 0.062, 0.062]], [[-0.136, 0.012, 0.06], [-0.056, 0.022, 0.184], [0.056, 0.022, 0.184], [0.136, 0.012, 0.06]], [[-0.13, -0.036, 0.062], [-0.05, -0.03, 0.194], [0.05, -0.03, 0.194], [0.13, -0.036, 0.062]], [[-0.1, -0.122, 0.052], [-0.036, -0.128, 0.166], [0.036, -0.128, 0.166], [0.1, -0.122, 0.052]]];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { const [a, b, c, d] = [F[r][k], F[r][k + 1], F[r + 1][k], F[r + 1][k + 1]]; H.add(sheet((u, v) => [0, 1, 2].map((i) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (c[i] * (1 - u) + d[i] * u) * v), 1, 1), (r + k) % 2 ? T2 : T); }
    for (let r = 1; r < 3; r++) H.add(tube([F[r][0], F[r][1], F[r][2], F[r][3]].flatMap((p, i, A) => (i < 3 ? [p, p.map((v, k) => v + (A[i + 1][k] - v) * 0.5)] : [p])), 0.0042, 24, 5), weld); for (const k of [1, 2]) H.add(tube([0, 1, 2, 3].map((r) => F[r][k]), 0.0042, 14, 5), weld);
    for (const s of [1, -1]) { const E = (u, v, o = 0) => { const x = s * (0.024 + u * 0.06), y = 0.024 - v * 0.026 + u * 0.006, z = Math.abs(x) < 0.055 ? 0.187 : 0.187 - (Math.abs(x) - 0.055) * 1.52; return [x, y, z + 0.004 + o]; }; H.add(sheet((u, v) => E(u, v), 5, 1), DARK); for (const [a, b] of [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]]) H.add(tube([0, 0.35, 0.7, 1].map((t) => E(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.001)), 0.0034, 6, 5), T2); for (let i = 0; i < 3; i++) H.add(rod([s * 0.03, -0.062 - i * 0.017, 0.191 - i * 0.004], [s * 0.012, -0.066 - i * 0.017, 0.191 - i * 0.004], 0.0042, 5), DARK); bolt(H, [s * 0.136, 0.03, 0.02], STEEL, 0.013); }
  } },

  combat: { name: 'GARRISON HELMET', shut: true, price: 175, towns: ['oracle', 'noon', 'gantry'], top: 1.06, face: false, text: 'An army helmet that stops shrapnel. It protects you well and has no drawbacks.', build: (H, C) => {
    const q = mix(0x4b4f40, C.helmet, 0.16), A = fin(q, 0.72, 0.1, 0.25), B = fin(mix(q, 0x13130f, 0.45), 0.7, 0.1, 0.2);
    dome(H, 1.06, (a) => (Math.cos(a) > 0.2 ? 0.3 : 0.3 - 0.86 * ss(0.2, -0.25, Math.cos(a)) + 0.2 * ss(-0.5, -1, Math.cos(a))), A, 44, 13); H.add(tube(Array.from({ length: 33 }, (_, i) => { const a = (i / 32 * 2 - 1) * PI, c = Math.cos(a); return shell(a, c > 0.2 ? 0.3 : 0.3 - 0.86 * ss(0.2, -0.25, c) + 0.2 * ss(-0.5, -1, c), 1.066); }), 0.0052, 60, 5), B);
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.22, p = shell(a, 0.3 - v * 0.42, 1.07 + 0.012 * Math.sin(v * PI)); return p; }, 22, 5), fin(0x2a2416, 0.12, 0.65)); H.add(tube(Array.from({ length: 15 }, (_, i) => shell((i / 14 * 2 - 1) * 1.24, -0.12, 1.075)), 0.0055, 26, 5), B); // visor, brown with dust
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.3, p = shell(a, -0.16 - v * 0.62, 1.05); return [p[0], Math.max(p[1], -0.126), p[2] + 0.03 * Math.min(1, v * 2.4) * Math.cos(a)]; }, 18, 6), B); for (const s of [1, -1]) { for (let i = 0; i < 3; i++) { const y = -0.066 - i * 0.015, e = Math.asin(y / (0.152 * 1.05)), v = (-0.16 - e) / 0.62, a = Math.asin(0.034 / (0.134 * 1.05 * Math.cos(e))); H.add(place(rbox(0.026, 0.0055, 0.006, 0.002), s * 0.034, y, 0.166 * 1.05 * Math.cos(a) * Math.cos(e) + 0.03 * Math.min(1, v * 2.4) * Math.cos(a) + 0.0008, 0, s * 0.3), DARK); }; H.add(place(rbox(0.012, 0.03, 0.09, 0.004), s * 0.142, 0.062, -0.01, 0, 0, s * 0.42), B); H.add(turn([[0.001, 0.014], [0.026, 0.012], [0.03, 0]].map(([x, y]) => [x, y * s]), 14).translate(s * 0.139, -0.024, 0.01), B); }
    H.add(place(rbox(0.05, 0.034, 0.014, 0.004), 0, 0.105, 0.128, -0.75), B); hoop(H, 0.06, 0.018, 1.075, B, 0.9, 2 * PI - 0.9, 26);
  } },

  riot: { name: 'CROWD HELMET', ears: true, price: 150, towns: ['neon', 'verde', 'gantry'], top: 1.03, face: false, text: 'A police helmet with a face shield, on which a bottle has left its mark.', build: (H, C) => {
    const q = mix(0x2b3138, C.helmet, 0.2), A = fin(q, 0.42, 0.1, 0.3), B = fin(0x14161a, 0.7);
    dome(H, 1.03, (a) => (Math.cos(a) > 0.1 ? 0.34 : 0.34 - 1.0 * ss(0.1, -0.2, Math.cos(a))), A, 40, 13); H.add(sheet((u, v) => { const a = PI + (u * 2 - 1) * 1.35, p = shell(a, -0.5 - v * 0.42, 1.03 + v * 0.13); return [p[0], Math.max(-0.14, p[1]), p[2]]; }, 20, 3), B);
    const S = (a, v, r = 1) => { const p = shell(a, 0, 1.23 * r), y = 0.088 - v * 0.252; return [p[0] * 0.94, y, p[2] * (0.985 - 0.1 * v * v) + 0.004]; }; H.add(sheet((u, v) => S((u * 2 - 1) * 1.22, v), 24, 9), { ...fin(0x55605e, 0.14, 0.25, 0.12), c: (x, y) => mix(0x5a6562, 0x2c302e, 0.35 + 0.4 * h1(Math.round(x * 40), Math.round(y * 30)) * (y < -0.02 ? 1 : 0.4)) }); // the shield, scratched blind
    for (const v of [0, 1]) H.add(tube(Array.from({ length: 13 }, (_, i) => S((i / 12 * 2 - 1) * 1.22, v)), 0.0056, 24, 5), B); for (const s of [1, -1]) { H.add(tube([S(s * 1.22, 0), S(s * 1.22, 0.5), S(s * 1.22, 1)], 0.0056, 8, 5), B); H.add(turn([[0.001, 0.014], [0.021, 0.011], [0.024, 0], [0.023, -0.002], [0.0115, -0.003], [0.0115, -0.026]].map(([x, y]) => [x, y * s]), 14).translate(s * 0.142, 0.07, 0.03), STEEL); /* on a pin that goes into the shell */ H.add(place(rbox(0.006, 0.02, 0.075, 0.002), s * 0.146, 0.074, 0.055, 0, s * 0.1), B); }
    { // where the bottle hit: hairlines in the glass and two broken rings between them. They have the shield's own colour and are only smoother than it, so they show where the light runs over them
      const hit = [0.3, 0.42], N = 9, line = fin(0x424e4b, 0.12, 0.3), way = (i) => (i / N) * 2 * PI + h1(i, 3) * 0.5, far = (i) => 0.16 + 0.28 * h1(i, 5), at = (g, d, k = 0) => S(hit[0] + Math.cos(g) * d * 1.7, Math.min(0.97, Math.max(0.03, hit[1] + Math.sin(g) * d)), 1.0012 + k);
      for (let i = 0; i < N; i++) { const g = way(i), L = far(i); H.add(tube([0, 0.3, 0.55, 0.8, 1].map((t, k) => at(g + (h1(i, k * 9 + 1) - 0.5) * 0.34 * (k ? 0.5 / (0.4 + t) : 0), L * t)), (t) => 0.00115 * (1 - 0.7 * t), 9, 4), line); }
      for (const [d, from, n] of [[0.045, 0, 6], [0.095, 4, 3]]) for (let i = from; i < from + n; i++) { const a = way(i), b = way(i + 1) + (i + 1 >= N ? 2 * PI : 0) - (way(i + 1) > 2 * PI && i + 1 >= N ? 2 * PI : 0); if (b > a) H.add(tube([at(a, d * (0.9 + 0.2 * h1(i, 6))), at((a + b) / 2, d * 0.96), at(b, d * (0.9 + 0.2 * h1(i + 1, 6)))], 0.0007, 4, 4), line); }
    }
    H.add(sheet((u, v) => shell((u * 2 - 1) * 1.0, 0.36 + v * 0.1, 1.045), 14, 1), B);
  } },

  mask: { name: 'RUBBER HOOD', shut: true, price: 190, towns: ['brine', 'oracle', 'tomorrow'], top: 0, face: false, text: 'A tight rubber hood. It adds no armour, but it gives you more life.', build: (H, C) => {
    const q = mix(0x3b3d31, C.helmet, 0.22), R = { ...fin(q, 0.62), c: (x, y, z) => mix(q, 0x15150f, 0.1 + 0.18 * (0.5 + 0.5 * Math.sin(y * 60 + z * 22 + x * 9))) }, M = fin(0x1b1b18, 0.6), G = fin(0x46504a, 0.08, 0.75);
    dome(H, 1.03, () => -0.18, R, 40, 14, (p, a, e) => [p[0], p[1] - 0.006 * Math.sin(e * 9 + a * 3), p[2]]); H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI, p = shell(a, -0.16 - v * 0.7, 1.03 + 0.08 * v * v); return clear([p[0] * (1 + 0.012 * Math.sin(a * 7) * v), Math.max(p[1] - v * 0.012, -0.138), p[2]], 0.007); }, 44, 9), R); // rubber sheet, tucked in the collar
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.0, p = shell(a, 0.32 - v * 1.02, 1.05); return clear([p[0], Math.max(p[1], -0.126), p[2] + 0.02 * Math.sin(v * PI) * Math.cos(a)], 0.012); }, 24, 14), M); H.add(tube(Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * 2 * PI, p = shell(Math.sin(t) * 1.02, -0.17 + Math.cos(t) * 0.5, 1.055); return [p[0], Math.max(p[1], -0.126), p[2] + 0.008]; }), 0.0062, 44, 5), M);
    for (const s of [1, -1]) { const at = [s * 0.0595, 0.004, 0.156], d = [s * 0.36, 0.04, 1]; H.add(aim(turn([[0.037, -0.012], [0.0405, 0.004], [0.038, 0.02], [0.032, 0.022], [0.031, 0.012]], 20, 'y'), at, d), IRON); H.add(aim(turn([[0.032, 0.013], [0.018, 0.0175], [0.001, 0.019]], 16, 'y'), at, d), G); }
    { // one filter, screwed in under the nose and looking straight ahead: a rubber boss, the steel ring it goes into, two turns of its thread, the tin
      const at = [0, -0.079, 0.17], d = [0, -0.045, 1], tin = fin(0x59604a, 0.55, 0.4, 0.55), put = (P, seg, f) => H.add(trued(aim(turn(P, seg, 'y'), [0, 0, 0], d), at), f);
      put([[0.05, -0.034], [0.046, -0.01], [0.0395, 0.002], [0.036, 0.004]], 24, M); put([[0.034, 0.002], [0.0415, 0.003], [0.0425, 0.005], [0.0425, 0.012], [0.041, 0.0135], [0.034, 0.0135]], 24, STEEL);
      put([[0.034, 0.013], ...[0.0145, 0.0185].flatMap((y) => [[0.0345, y], [0.0372, y + 0.0012], [0.0345, y + 0.0026]]), [0.034, 0.0225]], 24, IRON);
      put([[0.034, 0.022], [0.0435, 0.0225], [0.0455, 0.0245], [0.0455, 0.0315], [0.044, 0.033], [0.0455, 0.0345], [0.0455, 0.0415], [0.044, 0.043], [0.0455, 0.0445], [0.0455, 0.054], [0.0435, 0.0565], [0.0395, 0.0568], [0.0385, 0.0545]], 32, tin); put([[0.0388, 0.0546], [0.024, 0.0552], [0.0225, 0.0565], [0.0205, 0.0565], [0.019, 0.055], [0.0001, 0.0556]], 32, fin(0x474d3b, 0.6, 0.35, 0.5)); // the lid of it is let in, with a bead round the middle
      for (const [n, r, k] of [[6, 0.0115, 0.0028], [14, 0.0312, 0.0028]]) for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; H.add(trued(aim(turn([[k, 0.0557], [0.0001, 0.0559]], 7, 'y').translate(Math.cos(a) * r, 0, Math.sin(a) * r), [0, 0, 0], d), at), DARK); } // where the air goes in
    }
    H.add(aim(turn([[0.022, 0], [0.024, 0.014], [0.001, 0.016]], 12, 'y'), [0.072, -0.078, 0.146], [0.9, -0.2, 0.6]), M); for (const y of [0.05, -0.03]) hoop(H, y, 0.016, 1.045, RUBBER, 0.95, 2 * PI - 0.95, 28);
  } },

  miner: { name: 'SHAFT LAMP', ears: true, price: 135, towns: ['pinehollow', 'gorge'], top: 0, face: false, text: 'A miner’s helmet with its lamp still on. It helps a little on dirt.', build: (H, C) => {
    const q = mix(0x9a7a2c, C.helmet, 0.35), A = { ...fin(mix(q, 0x3a2f1c, 0.22), 0.5, 0.05, 0.4) };
    dome(H, 1.07, () => 0.22, A, 40, 10); H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI, p = shell(a, 0.225, 1.07), k = 1 + v * (0.16 + 0.1 * Math.max(0, Math.cos(a)) ** 2); return [p[0] * k, p[1] - v * 0.013, p[2] * k]; }, 40, 2), A); H.add(tube(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * 2 * PI, p = shell(a, 0.225, 1.07), k = 1.16 + 0.1 * Math.max(0, Math.cos(a)) ** 2; return [p[0] * k, p[1] - 0.013, p[2] * k]; }), 0.0042, 56, 5), A);
    for (const x of [0, -0.045, 0.045]) H.add(tube(Array.from({ length: 9 }, (_, i) => ridge(0.55 + (i / 8) * 2.0, 1.074, x)), 0.0062, 18, 5), A);
    H.add(place(rbox(0.05, 0.055, 0.03, 0.006), 0, 0.09, 0.158, -0.3), IRON); H.add(aim(turn([[0.02, -0.012], [0.037, 0.004], [0.039, 0.026], [0.034, 0.028], [0.03, 0.014]], 18, 'y'), [0, 0.094, 0.17], [0, 0.02, 1]), STEEL); H.add(aim(turn([[0.03, 0.014], [0.018, 0.02], [0.001, 0.022]], 16, 'y'), [0, 0.094, 0.17], [0, 0.02, 1]), fin(0xffd693, 0.25, 0, 0, 2.6));
    H.add(tube([[0.02, 0.1, 0.15], [0.03, 0.176, 0.06], [0.02, 0.172, -0.06], [0.0, 0.08, -0.18], [0.03, -0.06, -0.172]], 0.0052, 26, 5), RUBBER); H.add(place(rbox(0.07, 0.044, 0.03, 0.006), 0, 0.02, -0.176, 0.1), IRON);
    goggles(H, { R: 0.0295, gap: 0.054, glass: fin(0x15171a, 0.08, 0.5), rim: fin(0x4a4a46, 0.4, 0.8, 0.4), r: 0.99 });
  } },

  horn: { name: 'BULL IRON', ears: true, price: 210, towns: ['highcliff', 'lastlight'], top: 0, face: false, text: 'One bull’s horn in a riveted socket, high up at the back and bent along the wind.', build: (H, C) => {
    const q = mix(0x66635b, C.helmet, 0.24), T = fin(q, 0.46, 0.85, 0.55), B = fin(mix(q, 0x2a1c10, 0.4), 0.5, 0.85, 0.65);
    dome(H, 1.03, () => 0.12, T, 40, 11, (p, a, e) => [p[0], p[1] + 0.02 * ss(1.0, 1.57, e), p[2]]); hoop(H, 0.02, 0.036, 1.055, B); for (const x of [0]) H.add(sheet((u, v) => { const p = ridge(0.1 + v * 2.95, 1.045, (u - 0.5) * 0.036); return [p[0], p[1] + 0.02 * Math.max(0, Math.sin(0.1 + v * 2.95)) ** 6 + x, p[2]]; }, 2, 20), B); H.add(sheet((u, v) => { const g = (v - 0.5) * PI * 0.96, e = PI / 2 - Math.abs(g), p = shell(Math.sign(g || 1) * PI / 2, e, 1.043); return [p[0], p[1] + 0.02 * ss(1.0, 1.57, e), (u - 0.5) * 0.034]; }, 2, 24), B);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI + 0.2, k = 1.07; bolt(H, [Math.sin(a) * 0.134 * k, 0.02, Math.cos(a) * 0.166 * k * (Math.cos(a) < 0 ? 1.05 : 1)], fin(0x8a6a34, 0.45, 0.8, 0.3), 0.0072); }
    H.add(sheet((u, v) => [(u - 0.5) * (0.026 + v * 0.018), 0.026 - v * 0.098, 0.18 + 0.022 * Math.sin(v * 2.2) - Math.abs(u - 0.5) * 0.016], 4, 5), B); // over the nose
    { // one horn, high up at the back: a dished plate on the iron, eight rivets, a collar, and the horn grows out of that and bends away behind
      const t0 = 2.2, q = V(0, Math.sin(t0) / 0.152, Math.cos(t0) / 0.166).normalize(), up = [0, q.y, q.z], on = (r, a, h) => { const x = Math.cos(a) * r, b = Math.sin(a) * r, t = t0 - b / 0.16, p = ridge(t, 1.047, x); p[1] += 0.02 * Math.max(0, Math.sin(t)) ** 6; const l = Math.hypot(...p); return p.map((v) => v * (1 + h / l)); }, base = V(...on(0.0001, 0, 0));
      H.add(sheet((u, v) => on([0.063, 0.062, 0.056, 0.038][Math.round(v * 3)], u * 2 * PI, [-0.002, 0.0032, 0.0042, 0.0046][Math.round(v * 3)]), 28, 3), B); for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI + 0.39, p = on(0.0535, a, 0.0042); H.add(aim(turn([[0.0068, -0.001], [0.0056, 0.0034], [0.0026, 0.0052], [0.0001, 0.0055]], 9, 'y'), p, p), fin(0x8a6a34, 0.45, 0.8, 0.3)); }
      H.add(aim(turn([[0.0465, 0], [0.046, 0.006], [0.0422, 0.013], [0.0412, 0.024], [0.043, 0.0255], [0.043, 0.0305], [0.041, 0.032], [0.038, 0.032]], 22, 'y'), base.toArray(), up), B);
      const P = [[0, 0], [0.036, 0], [0.076, -0.03], [0.107, -0.084], [0.116, -0.15], [0.103, -0.214], [0.074, -0.262]].map(([h, b], i) => (i < 2 ? base.clone().addScaledVector(q, h) : base.clone().addScaledVector(q, 0.036).add(V(0, h - 0.036, b - 0.024))).toArray()), R = (t) => (0.0385 * (1 - t) ** 0.8 + 0.0018) * (1 + (t < 0.55 ? 0.028 * Math.sin(t * 120) * (1 - t / 0.55) : 0));
      const tone = [0xa5946f, 0xb9ab8a, 0x6f5b40, 0x231c16].map((c) => new THREE.Color(c)), k3 = new THREE.Color(), g = tube(P, R, 46, 12), rad = 13; H.add(g, { ...BONE, r: 0.5, c: (x, y, z, i) => { const t = Math.floor(i / rad) / 46, w = 0.5 + 0.5 * Math.sin(t * 120 + x * 60); k3.copy(tone[0]).lerp(tone[1], ss(0.05, 0.35, t)).lerp(tone[2], ss(0.42, 0.7, t)).lerp(tone[3], ss(0.66, 0.92, t)); return k3.multiplyScalar(t < 0.55 ? 0.82 + 0.18 * w : 1).getHex(); } });
    }
    for (const s of [1, -1]) H.add(sheet((u, v) => { const p = shell(s * (0.9 + u * 1.0), 0.0 - v * 0.8, 1.03 + 0.03 * v); return [p[0], Math.max(p[1], -0.13), p[2]]; }, 7, 5), LEATHER);
    H.add(sheet((u, v) => { const a = PI + (u * 2 - 1) * 1.3, p = shell(a, 0.0 - v * 0.86, 1.03 + 0.09 * v); return [p[0], Math.max(p[1] - 0.01 * v, -0.142), p[2]]; }, 22, 6), { ...fin(0x4c4a45, 0.5, 0.8, 0.5), c: (x, y, z) => ((Math.round(Math.atan2(x, z) * 34) + Math.round(y * 130)) % 2 ? 0x5e5b54 : 0x26231f) }); // links at the back
  } },

  wrap: { name: 'SALT WRAP', price: 60, towns: ['kampong', 'brine', 'noon'], top: 0, face: false, text: 'Four metres of cotton, wound round the head. It protects little, but armour mends faster.', build: (H, C) => {
    // one long cloth: each turn lies half over the last, slanting one way on the left and the other on the right, and crosses over the brow
    const q = mix(0xa39472, C.helmet, 0.16), turnOf = (a, e) => e * 2.5 + 0.62 * Math.abs(Math.sin(a * 0.5 + 0.35)) * 2 * Math.cos(a * 0.5) ** 2 + 0.34 * Math.sin(a + 0.6), soft = (a, e) => 0.012 * Math.sin(a * 9 + e * 6) * Math.sin(e * 13 + a * 3) + 0.007 * Math.sin(a * 23 - e * 9);
    const lift = (a, e) => { const L = turnOf(a, e), k = L - Math.floor(L); return 0.085 * (k > 0.9 ? (1 - k) / 0.1 : (0.15 + 0.85 * k / 0.9)); }, tone = (x, y, z) => { const a = Math.atan2(x, z), e = Math.asin(Math.max(-1, Math.min(1, y / 0.16))), L = turnOf(a, e), k = L - Math.floor(L), n = Math.floor(L), c = mix(q, n % 2 ? 0x6e6048 : 0xb4a684, 0.4 + 0.14 * h1(n + 9, 3)); return mix(c, 0x1d160e, 0.03 + 0.62 * (1 - ss(0, 0.2, k)) + 0.12 * h1(Math.round(a * 14), Math.round(e * 14))); }, F = { ...fin(q, 0.97), c: tone };
    const low = (a) => 0.043 - 0.165 * ss(0.72, -0.1, Math.cos(a)) - 0.012 * ss(-0.4, -1, Math.cos(a)), at = (a, y0) => { const y = Math.max(low(a), y0), e = Math.asin(y / 0.152), r = 0.985 + lift(a, e) * (1 - 0.6 * Math.max(0, Math.sin(e)) ** 6) + soft(a, e) - Math.max(0, Math.sin(e)) ** 4 * 0.03; return y > 0 ? shell(a, e, r) : face(a, y, (r - 0.93) * 0.14); };
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI; return at(a, v < 0.5 ? 0.152 * Math.sin(PI / 2 * (1 - v * 2)) : -0.142 * (v - 0.5) * 2); }, 64, 44), F); H.add(tube(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * 2 * PI, p = at(a, low(a)); return [p[0] * 0.985, p[1] + 0.001, p[2] * 0.985]; }), 0.0062, 64, 6), F); // the last turn is folded under
    for (const s of [1, -1]) H.add(sheet((u, v) => { const x = 0.03 + s * (0.01 + v * 0.026) + (u - 0.5) * (0.034 + 0.012 * v), y = 0.03 - v * (s > 0 ? 0.155 : 0.12); return [x, y + 0.006 * Math.sin(u * 7), -0.176 - 0.016 * Math.sin(v * 5 + s) - 0.02 * v * (1 - v) - 0.005 * Math.cos(u * 9 + v * 6)]; }, 4, 9), { ...fin(mix(q, 0x4a3d2a, 0.3), 0.97) }); H.add(place(rbox(0.05, 0.026, 0.02, 0.009), 0.03, 0.034, -0.176, 0.2, 0.15, 0.3), { ...fin(mix(q, 0x4a3d2a, 0.35), 0.97) }); // tucked in and tied behind
    goggles(H, { y: -0.006, z: 0.158, R: 0.0305, gap: 0.0545, glass: fin(0x101214, 0.06, 0.5), rim: fin(0x8a6a34, 0.4, 0.85, 0.3), r: 1.09 });
  } },

  power: { name: 'THE LAST SHIFT, HEAD', shut: true, price: 620, towns: ['monomer', 'marrow'], top: 0, face: false, text: 'The helmet of the powered suit. It is the strongest of all, and its visor is orange.', build: (H, C) => {
    const q = mix(0x5e5a4c, mix(C.rider, 0x2a2118, 0.25), 0.42), A = fin(q, 0.48, 0.65, 0.55), B = fin(mix(q, 0x14120f, 0.45), 0.55, 0.6, 0.6), G = fin(0x141311, 0.85), glow = fin(0xe08a2c, 0.3, 0.1, 0, 1.15);
    dome(H, 1.13, () => 0.02, A, 44, 14, (p, a, e) => [p[0], p[1] * 0.98 + 0.004, p[2] * (1 - 0.05 * ss(0.6, 1.4, e))]); H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI, p = shell(a, 0.02 - v * 0.78, 1.13 + 0.05 * Math.sin(v * 2.6)); return [p[0], Math.max(p[1], -0.128), p[2] + 0.018 * Math.max(0, Math.cos(a)) * Math.sin(v * PI)]; }, 44, 7), A);
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.28, p = shell(a, 0.3 - v * 0.14 - 0.04 * Math.cos(a * 2), 1.15 + 0.05 * Math.sin(v * PI)); return p; }, 24, 4), B); // a heavy brow
    for (const s of [1, -1]) { H.add(sheet((u, v) => shell(s * (0.13 + u * 0.66), 0.115 - v * (0.15 - 0.05 * u) + u * 0.02, 1.152), 8, 2), G); H.add(sheet((u, v) => shell(s * (0.18 + u * 0.55), 0.08 - v * (0.085 - 0.03 * u) + u * 0.02, 1.158), 8, 1), glow);
      const at = shell(s * 0.92, -0.5, 1.12), d = [s * 0.9, -0.12, 0.62]; H.add(aim(turn([[0.03, -0.01], [0.036, 0.004], [0.035, 0.026], [0.029, 0.03], [0.001, 0.029]], 16, 'y'), at, d), B); for (let i = 0; i < 3; i++) H.add(aim(new THREE.BoxGeometry(0.042, 0.003, 0.005), [at[0] + d[0] * 0.029, at[1] + (i - 1) * 0.013, at[2] + d[2] * 0.029], d), G); H.add(tube([[at[0] * 1.1, at[1] - 0.012, at[2] - 0.01], [s * 0.158, -0.092, 0.02], [s * 0.13, -0.112, -0.085], [s * 0.07, -0.106, -0.15]], (t) => 0.0135 + 0.0018 * Math.sin(t * 120), 40, 6), G);
      H.add(place(loft([[-0.03, 0, 0, 0.013, 0.011, 0.8], [0.03, 0, 0, 0.013, 0.011, 0.8]], { seg: 10, sub: 1 }), s * 0.15, 0.062, 0.03), B); H.add(turn([[0.001, 0.002], [0.0095, 0]], 10, 'z').translate(s * 0.15, 0.062, 0.062), fin(0xffd693, 0.3, 0, 0, 1.6)); }
    for (let i = 0; i < 4; i++) H.add(sheet((u, v) => { const p = shell((u * 2 - 1) * (0.34 - i * 0.03), -0.34 - i * 0.115 + v * 0.055, 1.185 - i * 0.012); return [p[0], p[1], p[2] + 0.018]; }, 6, 1), G); H.add(sheet((u, v) => { const p = ridge(0.62 + v * 2.2, 1.165, (u - 0.5) * 0.034); return p; }, 2, 16), B); for (const t of [0.8, 1.5, 2.2, 2.7]) bolt(H, ridge(t, 1.17), STEEL, 0.0065);
    H.add(loft([[-0.14, 0, 0, 0.108, 0.118, 1], [-0.128, 0, 0, 0.116, 0.126, 1], [-0.112, 0, 0, 0.108, 0.118, 1]], { axis: 'y', seg: 22, sub: 2 }), G);
  } },
};
// the lid, made for this head (heads.js)
export function putLid(H, id, head, C, M, rag) {
  const lid = LIDS[id], k = lid.shut ? Math.max(1, (0.014 - head.chin[1]) / 0.128) : 1, n = H.parts.length; HEAD = { ...head, down: k }; lid.build(H, C, M, rag); if (k === 1) return; // down: how much longer than its drawing a shut one is below the eyes
  for (const g of H.parts.slice(n)) { const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y >= 0) continue; P.setY(i, y * k); const x = N.getX(i), q = N.getY(i) / k, z = N.getZ(i), l = Math.hypot(x, q, z) || 1; N.setXYZ(i, x / l, q / l, z / l); } }
}
export const lidOf = (look, style) => (LIDS[look?.lid] ? look.lid : style === 'cross' ? 'cross' : 'road');

