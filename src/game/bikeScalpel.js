import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fin, loft, turn, sheet, rbox, place } from './mold.js';
import { S as X, dent, clampOn, noise3 } from './scrap.js';
import { makeWheel, numberMat, HP, mix } from './bikeParts.js';

// ---------------------------------------------------------------------------
// SCALPEL SM (style 'motard'): a black special round an old twin whose crankshaft
// lies along the bike, so that its two cylinders look out left and right. One pressed
// shell goes over the motor as the tank, down in front of it and back under it; the
// motor sits in the window. The line of the tank falls in one arc into a thin seat
// that kicks up just ahead of the back wheel, and a bright keel follows it. Behind
// that there is nothing. Shaft drive, two pipes one above the other on the right,
// drum brakes, bars clipped to the fork below its top.
// The rest of customs.js applies: +z forward, x left, y up, metres; its tools come
// in through `scalpelBikes`.
// ---------------------------------------------------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, I = (x, a, b) => [x, a, b];
let T = null, G = null, F = null; // tools from customs.js; where wheels and steering sit; places on the fork

// colours of a point, worked out in one shared Color: this runs for every corner of the bike
const tint = (h) => new THREE.Color(h), OUT_C = new THREE.Color(), between = (a, b, t) => OUT_C.copy(a).lerp(b, t);
const grime = (a, b, k = 1.9, o = 0.55) => { const A = tint(a), B = tint(b); return (x, y, z) => between(A, B, clamp(noise3(x * 34 + 5, y * 34, z * 34) * k - o, 0, 0.85)); };
const ALU = { ...fin(0x8f8574, 0.5, 0.8, 0.35), c: grime(0xa0957f, 0x4c4236) }, CASE = { ...fin(0x6f675a, 0.6, 0.72, 0.45), c: grime(0x7c7362, 0x3a332a) }, BRIGHT = { ...fin(0xb3aa98, 0.32, 0.92, 0.18), c: grime(0xbdb4a2, 0x6b5f4e, 1.7, 0.7) };
const BLACK = fin(0x101011, 0.44, 0.3, 0.14, 0, 0.2), DRUM = { ...fin(0x151516, 0.42, 0.55, 0.2), c: grime(0x141415, 0x26221e, 1.4, 0.7) }, RUBBER = fin(0x171615, 0.9), HOLE = fin(0x060606, 1), IRON = fin(0x35322e, 0.6, 0.65, 0.5), BRASS = fin(0x8a6a30, 0.38, 0.9, 0.3), CHROME = fin(0xb4b1a8, 0.26, 0.95, 0.12), SPOKE = fin(0xc2beb2, 0.38, 0.7, 0.1), HIDE = fin(0x1c1815, 0.74);
// a pipe browned where it leaves the head, and bright from there on
const HEAT = [0x4c4540, 0x4f5566, 0x8a6238, 0xbab4a7, 0x5a4c3e].map(tint);
const heat = (o) => ({ ...fin(0x9d978b, 0.3, 0.92, 0.22), c: (x, y, z) => { const d = Math.hypot(x - o[0], y - o[1], z - o[2]); (d < 0.05 ? between(HEAT[0], HEAT[1], d / 0.05) : d < 0.1 ? between(HEAT[1], HEAT[2], (d - 0.05) / 0.05) : between(HEAT[2], HEAT[3], clamp((d - 0.1) / 0.13, 0, 1))); return OUT_C.lerp(HEAT[4], clamp(noise3(x * 30, y * 30, z * 22) * 1.4 - 0.8, 0, 0.4)); } });

// paint that knees and sleeves have polished off: thin over the flanks behind the motor, bare in the middle of it
const rubbed = (c) => { const A = tint(c), B = tint(0x57544f); return (x, y, z) => { const k = 1.25 - Math.hypot((z + 0.07) / 0.15, (y - 0.742) / 0.042) * 0.9, n = noise3(x * 40, y * 40 + 3, z * 26); return between(A, B, clamp(k * 1.1 + n * 0.8 - 0.75, 0, 0.8) * (Math.abs(x) > 0.05 ? 1 : 0.4)); }; };

// pipes, as mold.js bends them, but measured in as many steps as they have rings: this bike is mostly pipes and spokes
const pipe = (at, n, r, rad) => { // at: n + 1 places
  const pos = new Float32Array((n + 1) * (rad + 1) * 3), nor = new Float32Array(pos.length), ix = [], t = V(0, 0, 0), u = V(0, 0, 0), w = V(0, 0, 0);
  for (let i = 0, k = 0; i <= n; i++) {
    t.subVectors(at[Math.min(n, i + 1)], at[Math.max(0, i - 1)]).normalize(); if (!i) { const x = Math.abs(t.x), y = Math.abs(t.y), z = Math.abs(t.z); u.set(+(x <= y && x <= z), +(y < x && y <= z), +(z < x && z < y)); } // carried along from ring to ring, so nothing twists
    u.addScaledVector(t, -u.dot(t)).normalize(); w.crossVectors(t, u); const R = typeof r === 'function' ? r(i / n) : r, c = at[i];
    for (let j = 0; j <= rad; j++, k += 3) { const a = (j / rad) * Math.PI * 2, C = -Math.cos(a), S = Math.sin(a); for (const [q, m] of [[0, 'x'], [1, 'y'], [2, 'z']]) { nor[k + q] = C * u[m] + S * w[m]; pos[k + q] = c[m] + nor[k + q] * R; } }
  }
  for (let i = 1; i <= n; i++) for (let j = 1; j <= rad; j++) { const a = (rad + 1) * (i - 1) + j - 1, b = (rad + 1) * i + j - 1, c = b + 1, d = a + 1; ix.push(a, b, d, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(ix); return g;
};
const tube = (points, r = 0.02, seg = 16, rad = 8) => {
  const c = new THREE.CatmullRomCurve3(points.map((p) => V(...p))), m = Math.max(16, seg * 3), p = Array.from({ length: m + 1 }, (_, i) => c.getPoint(i / m)), l = [0]; for (let i = 1; i <= m; i++) l.push(l[i - 1] + p[i].distanceTo(p[i - 1]));
  let k = 1; return pipe(Array.from({ length: seg + 1 }, (_, i) => { const d = (i / seg) * l[m]; while (k < m && l[k] < d) k++; return p[k - 1].clone().lerp(p[k], (d - l[k - 1]) / (l[k] - l[k - 1] || 1)); }), seg, r, rad);
};
const rod = (a, b, r, rad = 8) => pipe([V(...a), V(...b)], 1, r, rad);
// a hexagon nut with the end of its bolt, as in customs.js, but each size is turned only once
const NUTS = {}, nut = (K, [x, y, z], d, r = 0.012, h = 0.009, f = X.bolt) => {
  const g = (NUTS[r + ' ' + h] ||= (() => { const n = turn([[0.0001, h + 0.004], [r * 0.5, h + 0.004], [r * 0.5, h], [r, h * 0.88], [r, 0]], 6, 'y').toNonIndexed(); n.deleteAttribute('uv'); n.computeVertexNormals(); n.setIndex([...Array(n.attributes.position.count).keys()]); return n; })()).clone();
  K.add(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, Array.isArray(d) ? V(...d).normalize() : V(d, 0, 0))).translate(x, y, z), f);
};

// a part made for the left side, as it looks on the side s
const hand = (g, s) => { if (s > 0) return g; g.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1)); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } return g; };

// ---- hulls ----------------------------------------------------------------------
// A skin over ribs. Each rib stands across the bike between two points of its side view, `in` and `out`:
// [z, y of in, z, y of out, half as wide, where it is widest (0 in, 1 out), how round out, how round in (1 round, less: square)]
const crom = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), sp = (v, e) => Math.sign(v) * Math.abs(v) ** e;
function hull(S, loop = false) {
  const n = S.length, N = loop ? n : n - 1, g = (k) => (loop ? S[((k % n) + n) % n] : S[clamp(k, 0, n - 1)]);
  let was = NaN, got = null; const rib = (v) => { if (v === was) return got; was = v; let i = Math.floor(v), t = v - i; if (!loop && i >= N) { i = N - 1; t = 1; } const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return (got = b.map((_, j) => crom(a[j], b[j], c[j], d[j], t))); };
  // q: 90 degrees is `out`, -90 `in`, 0 the left side
  const at = (v, q) => { const [zi, yi, zo, yo, hw, m, eo, ei] = rib(v), s = Math.sin(q), e = Math.max(0.2, s > 0 ? eo : ei), k = m + sp(s, e) * (s > 0 ? 1 - m : m); return [Math.max(hw, 0.0006) * sp(Math.cos(q), e), yi + (yo - yi) * k, zi + (zo - zi) * k]; };
  const mid = (v) => { const [zi, yi, zo, yo, , m] = rib(v); return [0, yi + (yo - yi) * m, zi + (zo - zi) * m]; }, A = V(), B = V(), C = V();
  // the same, h above the skin
  const off = (v, q, h) => { const p = at(v, q), d = 0.02; A.fromArray(at(Math.min(N, v + d), q)).sub(B.fromArray(at(Math.max(loop ? -9 : 0, v - d), q))); C.fromArray(at(v, q + d)).sub(B.fromArray(at(v, q - d))); A.cross(C).normalize(); if (A.dot(V(...p).sub(V(...mid(v)))) < 0) A.negate(); return [p[0] + A.x * h, p[1] + A.y * h, p[2] + A.z * h]; };
  const skin = (v0, v1, seg, sub) => { const R = Math.round((v1 - v0) * sub), pos = [], idx = []; for (let j = 0; j <= R; j++) for (let i = 0; i < seg; i++) pos.push(...at(v0 + ((v1 - v0) * j) / R, ((i + 0.5) / seg) * 6.28318));
    for (let j = 0; j < R; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + ((i + 1) % seg), c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx); o.computeVertexNormals();
    const k = Math.floor(R / 2) * seg + 1, M = o.attributes.normal, P = o.attributes.position, m = mid(v0 + ((v1 - v0) * Math.floor(R / 2)) / R); if (M.getX(k) * P.getX(k) + M.getY(k) * (P.getY(k) - m[1]) + M.getZ(k) * (P.getZ(k) - m[2]) < 0) { const x = o.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } o.computeVertexNormals(); } return o; };
  const side = (v, x) => { const [, , , , hw, , eo] = rib(v); return Math.acos(clamp(Math.abs(x) / Math.max(hw, 1e-4), 0, 1) ** (1 / Math.max(0.2, eo))) * (x < 0 ? -1 : 1) + (x < 0 ? Math.PI : 0); }; // which q lies x out from the middle, on top
  // where on the skin the spot (z, y) of the side view is, s: left 1, right -1; v: a guess
  const find = (z, y, s, v) => { let k = 0.5; const pt = (v, k) => { const r = rib(v); return [r[1] + (r[3] - r[1]) * k - y, r[0] + (r[2] - r[0]) * k - z]; }, h = 0.001; for (let i = 0; i < 5; i++) { const p = pt(v, k), a = pt(v + h, k), c = pt(v, k + h), J = [(a[0] - p[0]) / h, (c[0] - p[0]) / h, (a[1] - p[1]) / h, (c[1] - p[1]) / h], D = J[0] * J[3] - J[1] * J[2] || 1; v -= (p[0] * J[3] - p[1] * J[1]) / D; k -= (p[1] * J[0] - p[0] * J[2]) / D; }
    const [, , , , , m, eo, ei] = rib(v), f = k > m ? (k - m) / (1 - m) : (m - k) / m, q = Math.asin(clamp(f, 0, 1) ** (1 / (k > m ? eo : ei))) * (k > m ? 1 : -1); return [v, s > 0 ? q : Math.PI - q]; };
  // walk over the skin from there: a metres ahead, b up; for what is painted on it
  const about = (z, y, s, g) => { const at2 = (a, b) => V(...at(...find(a, b, s, g))), d = 0.01, O = at2(z, y), n = at2(z + d, y).sub(at2(z - d, y)).cross(at2(z, y + d).sub(at2(z, y - d))).normalize(), e1 = V(0, 0, 1).addScaledVector(n, -n.z).normalize(), e2 = V(0, 1, 0).addScaledVector(n, -n.y).addScaledVector(e1, e1.y * -1).normalize(); return (a, b, h) => { const to = O.clone().addScaledVector(e1, a).addScaledVector(e2, b); let i = z + a, k = y + b; for (let t = 0; t < 5; t++) { const e = to.clone().sub(at2(i, k)); i += e.dot(e1) * e1.z; k += e.dot(e2) * e2.y; } return off(...find(i, k, s, g), h); }; };
  return { N, rib, at, off, skin, side, find, about };
}
// The shell, once round the window with the motor in it: from the back corner over the tank to the nose, down in front, back under the motor, up behind it
const SHELL = [
  [-0.15, 0.66, -0.272, 0.692, 0.094, 0.5, 0.7, 0.45], [-0.135, 0.692, -0.18, 0.739, 0.097, 0.42, 0.78, 0.45], [-0.1, 0.703, -0.09, 0.7805, 0.105, 0.36, 0.84, 0.42], [-0.02, 0.708, 0, 0.8115, 0.118, 0.33, 0.86, 0.4], [0.07, 0.71, 0.1, 0.834, 0.127, 0.32, 0.87, 0.4],
  [0.15, 0.708, 0.2177, 0.842, 0.129, 0.32, 0.88, 0.4], [0.205, 0.7, 0.333, 0.8275, 0.126, 0.32, 0.9, 0.4], [0.235, 0.685, 0.425, 0.8065, 0.118, 0.32, 0.95, 0.42], [0.245, 0.665, 0.494, 0.752, 0.109, 0.3, 1.02, 0.42], [0.25, 0.64, 0.488, 0.692, 0.105, 0.32, 0.95, 0.42],
  [0.252, 0.61, 0.437, 0.668, 0.104, 0.36, 0.8, 0.42], [0.252, 0.578, 0.388, 0.627, 0.104, 0.42, 0.62, 0.42], [0.252, 0.535, 0.367, 0.556, 0.105, 0.48, 0.5, 0.42], [0.252, 0.45, 0.355, 0.46, 0.106, 0.5, 0.46, 0.42], [0.25, 0.372, 0.337, 0.366, 0.108, 0.5, 0.46, 0.42], [0.238, 0.32, 0.314, 0.277, 0.112, 0.5, 0.46, 0.42], [0.2, 0.293, 0.252, 0.216, 0.117, 0.5, 0.42, 0.42],
  [0.1, 0.288, 0.115, 0.206, 0.121, 0.5, 0.4, 0.42], [0, 0.288, 0, 0.205, 0.122, 0.5, 0.4, 0.42], [-0.095, 0.29, -0.125, 0.206, 0.121, 0.5, 0.4, 0.42], [-0.138, 0.302, -0.222, 0.215, 0.118, 0.5, 0.42, 0.42], [-0.158, 0.335, -0.288, 0.276, 0.113, 0.5, 0.46, 0.42], [-0.161, 0.385, -0.282, 0.362, 0.108, 0.5, 0.48, 0.42],
  [-0.16, 0.45, -0.243, 0.436, 0.104, 0.5, 0.5, 0.42], [-0.157, 0.53, -0.222, 0.53, 0.1, 0.5, 0.52, 0.42], [-0.155, 0.6, -0.21, 0.612, 0.098, 0.5, 0.56, 0.42]];
const BELLY = [15, 21]; // from here to here it is black whatever the colour
// what the rider sits on: out of the back of the shell, thin, and up at its very end
const SEAT = [[-0.2, 0.664, -0.2, 0.7265, 0.093, 0.5, 0.6, 0.45], [-0.25, 0.655, -0.25, 0.7025, 0.0935, 0.5, 0.55, 0.45], [-0.3, 0.648, -0.3, 0.681, 0.0945, 0.5, 0.5, 0.45], [-0.36, 0.642, -0.36, 0.6665, 0.096, 0.5, 0.45, 0.45], [-0.42, 0.637, -0.42, 0.662, 0.0965, 0.5, 0.45, 0.45], [-0.475, 0.633, -0.475, 0.6645, 0.094, 0.5, 0.45, 0.45], [-0.525, 0.631, -0.525, 0.671, 0.088, 0.5, 0.45, 0.45], [-0.57, 0.6355, -0.57, 0.682, 0.078, 0.5, 0.48, 0.5], [-0.61, 0.6575, -0.612, 0.698, 0.064, 0.5, 0.52, 0.55], [-0.645, 0.684, -0.648, 0.711, 0.045, 0.5, 0.6, 0.65], [-0.664, 0.702, -0.668, 0.7155, 0.022, 0.5, 0.8, 0.8]];

// the motor: crankshaft at MY, cylinders half a right angle out from upright, heads turned in a little so that the carburettors are out of the way of the knees
const MY = 0.43, MZ = 0.1, OUT = 0.785, TW = 0.22, cyl = (g, s) => hand(g.rotateY(TW).rotateZ(-OUT).translate(0, MY, MZ), s), cylP = (x, y, z, s = 1) => { const p = V(x, y, z).applyAxisAngle(UP, TW).applyAxisAngle(V(0, 0, 1), -OUT); return [s * p.x, p.y + MY, p.z + MZ]; };

function motor(K, M) {
  K.add(dent(loft([[0.243, 0, 0.412, 0.07, 0.075, 0.6], [0.225, 0, 0.408, 0.094, 0.1, 0.45], [0.05, 0, 0.408, 0.1, 0.108, 0.42], [-0.1, 0, 0.404, 0.098, 0.104, 0.42], [-0.15, 0, 0.41, 0.08, 0.082, 0.5]], { seg: 28, sub: 2 }), 3, 0.0014, 14), CASE);
  K.add(loft([[0.232, 0, 0.6, 0.05, 0.09, 0.5], [0.21, 0, 0.6, 0.066, 0.105, 0.4], [-0.11, 0, 0.6, 0.066, 0.105, 0.4], [-0.138, 0, 0.6, 0.05, 0.09, 0.5]], { seg: 20, sub: 1 }), IRON); for (const z of [-0.075, 0.185]) K.add(loft([[z - 0.004, 0, 0.6, 0.069, 0.108, 0.4], [z + 0.004, 0, 0.6, 0.069, 0.108, 0.4]], { seg: 20, sub: 1 }), CASE); // the air box between the cylinders, up to the tank
  for (const s of [1, -1]) {
    // barrel with fins, a finned head, a round cover with ribs on it
    const p = [[0.044, 0.085]]; for (let i = 0; i < 6; i++) { const y = 0.112 + i * 0.0185, R = 0.0575 + 0.003 * Math.sin(i * 0.63); p.push([0.045, y], [R, y + 0.0025], [R, y + 0.0065], [0.045, y + 0.009]); } p.push([0.045, 0.228]);
    K.add(cyl(turn(p, 26, 'y'), s), CASE); K.add(cyl(rbox(0.104, 0.084, 0.13, 0.016, 0, 0.262, 0), s), CASE);
    for (let i = 0; i < 4; i++) K.add(cyl(rbox(0.128 - (i === 0 ? 0.012 : 0), 0.0068, 0.156 - (i === 0 ? 0.014 : 0), 0.003, 0, 0.231 + i * 0.0185, 0), s), ALU);
    K.add(cyl(turn([[0.0745, 0.286], [0.0762, 0.29], [0.0762, 0.305], [0.0725, 0.309], [0.069, 0.311], [0.062, 0.318], [0.044, 0.327], [0.022, 0.3315], [0.0001, 0.3325]], 34, 'y'), s), BRIGHT);
    for (let i = -2; i <= 2; i++) { const x = i * 0.0205, l = Math.sqrt(0.066 ** 2 - x * x), y = (z) => { const r = Math.hypot(x, z); return r > 0.062 ? 0.318 - (r - 0.062) * 1.1 : 0.3325 - 0.0146 * (r / 0.062) ** 2.2; }; K.add(cyl(tube(Array.from({ length: 7 }, (_, k) => { const z = l * (k / 3 - 1); return [x, y(z) + 0.0015, z]; }), 0.0042, 8, 6), s), BRIGHT); }
    for (let i = 0; i < 4; i++) { const a = i * HP + 0.785, q = cylP(Math.cos(a) * 0.0755, 0.3, Math.sin(a) * 0.0755, s), d = V(...cylP(0, 1, 0, s)).sub(V(...cylP(0, 0, 0, s))); K.add(cyl(turn([[0.0095, 0.286], [0.0095, 0.306], [0.0001, 0.306]], 9, 'y').translate(Math.cos(a) * 0.0755, 0, Math.sin(a) * 0.0755), s), BRIGHT); nut(K, [q[0] + d.x * 0.006, q[1] + d.y * 0.006, q[2] + d.z * 0.006], d.toArray(), 0.0072, 0.005); }
    // plug in the front of the head, its lead up under the tank
    { const a = cylP(-0.045, 0.262, 0.068, s), b = cylP(-0.062, 0.268, 0.098, s); K.add(rod(a, b, 0.0075, 7), M.steel); K.add(tube([b, cylP(-0.07, 0.271, 0.111, s), cylP(-0.09, 0.27, 0.118, s), [s * 0.104, 0.672, 0.205], [s * 0.082, 0.69, 0.18], [s * 0.05, 0.695, 0.15]], (t) => (t < 0.28 ? 0.0078 : 0.0038), 18, 6), RUBBER); }
    // water from the head into the front of the shell, where the radiator is; and up from the pump
    K.add(tube([cylP(-0.05, 0.25, 0.055, s), cylP(-0.066, 0.246, 0.09, s), [s * 0.1, 0.632, 0.225], [s * 0.085, 0.628, 0.27]], 0.0118, 12, 8), RUBBER);
    { const w = [[s * 0.094, 0.4, 0.022], [s * 0.112, 0.425, 0.014], [s * 0.114, 0.468, 0.012], [s * 0.1, 0.51, 0.03]]; K.add(tube(w, 0.0132, 12, 9), RUBBER); clampOn(K, w, 0.0132, 0.14); clampOn(K, w, 0.0132, 0.86); }
    // the carburettor: a rubber neck, a body with a bell on top and a bowl below, and a small filter on its mouth
    { const n = [cylP(-0.006, 0.262, -0.062, s), [s * 0.161, 0.6365, -0.006], [s * 0.154, 0.6415, -0.036]]; K.add(tube(n, 0.0205, 8, 10), RUBBER); clampOn(K, n, 0.0205, 0.86);
      K.add(rod([s * 0.1535, 0.6418, -0.034], [s * 0.1475, 0.645, -0.102], 0.0215, 14), ALU); K.add(rbox(0.044, 0.042, 0.046, 0.007, s * 0.151, 0.643, -0.067), ALU);
      K.add(turn([[0.024, 0.66], [0.0285, 0.663], [0.0285, 0.669], [0.0245, 0.672], [0.0225, 0.69], [0.0165, 0.696], [0.0001, 0.698]], 16, 'y').translate(s * 0.151, 0, -0.067), BRIGHT); K.add(turn([[0.0001, 0.569], [0.0085, 0.57], [0.0085, 0.578], [0.02, 0.58], [0.025, 0.585], [0.025, 0.612], [0.028, 0.615], [0.028, 0.623]], 16, 'y').translate(s * 0.151, 0, -0.067), ALU);
      K.add(rod([s * 0.126, 0.643, -0.052], [s * 0.181, 0.643, -0.052], 0.0042, 7), M.steel); K.add(T.forged(I, [[0.643, -0.052, 0.0062], [0.662, -0.043, 0.0045]], s * 0.179, 0.004), M.steel);
      K.add(turn([[0.02, 0], [0.0315, 0.004], [0.0325, 0.012], ...Array.from({ length: 9 }, (_, i) => [0.0308 - i * 0.0007 - (i % 2) * 0.0028, 0.014 + i * 0.0052]), [0.0245, 0.062], [0.0245, 0.0675], [0.0001, 0.0685]], 18, 'z').rotateY(Math.PI).translate(s * 0.147, 0.6452, -0.1), fin(0x39332b, 0.9, 0.1, 0.2)); K.add(turn([[0.0322, 0.003], [0.0345, 0.003], [0.0345, 0.012], [0.0322, 0.012]], 18, 'z').rotateY(Math.PI).translate(s * 0.147, 0.6452, -0.1), BRIGHT); }
    // low on the case: a long cover with two rows of teeth for the oil to cool in, drawn to a point at the back
    K.add(loft([[0.216, s * 0.112, 0.319, 0.016, 0.034, 0.5], [0.205, s * 0.115, 0.319, 0.022, 0.04, 0.35], [0.0, s * 0.115, 0.319, 0.022, 0.04, 0.35], [-0.02, s * 0.114, 0.32, 0.0205, 0.038, 0.35], [-0.09, s * 0.112, 0.327, 0.017, 0.025, 0.45], [-0.142, s * 0.108, 0.336, 0.01, 0.011, 0.7]], { seg: 18, sub: 1 }), BRIGHT);
    const tooth = rbox(0.012, 0.029, 0.0085, 0.0025); tooth.deleteAttribute('uv'); for (let i = 0; i < 11; i++) for (const y of [0.3005, 0.3375]) K.add(tooth.clone().translate(s * 0.1395, y, 0.195 - i * 0.0185), { ...BRIGHT, c: BRIGHT.c(s, y, i * 0.31).getHex() });
    for (const [y, z] of [[0.319, 0.2085], [0.319, -0.036], [0.3275, -0.09]]) nut(K, [s * (z < -0.05 ? 0.1285 : 0.1365), y, z], s, 0.0068, 0.005);
    // where the motor is bolted into the shell, front and back
    for (const [y, z, a, b] of [[0.395, 0.262, 0.36, 0.225], [0.36, -0.166, 0.375, -0.12]]) { K.add(T.forged(I, [[y, z, 0.021], [a, b, 0.017], [a + 0.05, b, 0.014]], s * 0.111, 0.011), CASE); nut(K, [s * 0.1165, y, z], s, 0.0115, 0.009); }
  }
  // right: the starter, a fat round can along the case. Left: a round cover with the clutch arm on it
  K.add(turn([[0.0001, -0.107], [0.022, -0.106], [0.03, -0.1], [0.0345, -0.094], [0.0345, -0.03], [0.0365, -0.029], [0.0365, -0.022], [0.0345, -0.021], [0.0345, 0.035], [0.028, 0.041], [0.0001, 0.042]], 24, 'z').translate(-0.112, 0.402, 0), BRIGHT); K.add(rod([-0.112, 0.402, -0.105], [-0.112, 0.402, -0.115], 0.007, 7), BRASS); K.add(tube([[-0.112, 0.402, -0.113], [-0.11, 0.418, -0.135], [-0.09, 0.45, -0.15], [-0.07, 0.48, -0.15]], 0.0052, 10, 6), RUBBER);
  K.add(turn([[0.057, 0.09], [0.057, 0.108], [0.05, 0.1145], [0.03, 0.117], [0.0001, 0.1175]], 26).translate(0, 0.42, -0.06), ALU); for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; nut(K, [0.1105, 0.42 + Math.sin(a) * 0.0495, -0.06 + Math.cos(a) * 0.0495], 1, 0.006, 0.0045); }
}

// the arm on a front brake plate, seen from the side s, the wire that pulls it and the stop on the slider where its cable ends
function brakeArm(L, M, s, cam) {
  const x = s * 0.0745, e = [0.055, -0.031], q = [0.136, -0.031]; L.add(turn([[0.017, 0.056], [0.017, 0.0665], [0.0135, 0.0685], [0.0001, 0.0685]].map(([r, h]) => [r, s * h]), 16).translate(0, ...F(0, ...cam).slice(1)), BLACK); L.add(rod(F(s * 0.066, ...cam), F(s * 0.079, ...cam), 0.0065, 9), M.steel);
  L.add(T.forged(F, [[...cam, 0.0115], [...e, 0.0065]], x, 0.0055), BRIGHT); nut(L, F(s * 0.077, ...cam), s, 0.0092, 0.006); L.add(rod(F(x - 0.005, ...e), F(x + 0.005, ...e), 0.0045, 7), BRASS); T.wireTo(L, F(x, ...q), F(x, ...e));
  T.spun(L, F(s * 0.088, q[0], 0), V(...F.up), [[0.0194, -0.008], [0.0218, -0.0075], [0.0218, 0.0075], [0.0194, 0.008]], IRON, 16); L.add(rbox(0.013, 0.014, 0.018, 0.003, ...F(x, q[0], q[1] + 0.004), -G.rake), IRON);
}

function buildScalpel(R, grp, mat, M, number) {
  const { K, S, L, A: W } = R, P = M.gilt ? M.paint : { ...M.paint, r: 0.34, rust: 0.12, p: 0.17, c: rubbed(mix(M.paint.c, 0x000000, 0.12)) }, trim = M.gilt ? M.accent : { ...M.accent, c: mix(M.accent.c, 0xffffff, 0.25 * (1 - tint(M.accent.c).getHSL({}).s)), r: 0.3, m: 0.88, p: 0, rust: 0.22 };
  // ---- the shell, its black belly, the seat behind it
  const sh = hull(SHELL, true), st = hull(SEAT);
  K.add(dent(sh.skin(BELLY[1], SHELL.length + BELLY[0], 32, 3), number, 0.0013, 10), P); K.add(dent(sh.skin(...BELLY, 32, 3), 5, 0.0016, 11), BLACK);
  for (const v of BELLY) { const q = Array.from({ length: 33 }, (_, i) => sh.off(v, (i / 32) * 6.28318, 0.001)); K.add(tube(q, 0.0032, 40, 5), IRON); }
  K.add(st.skin(0, st.N, 26, 3), P);
  // the seat itself: leather no thicker than a finger, sewn across
  { const f = (u, v, h = 0) => { const V0 = 1.5 + v * 7.7, x = u * 2 - 1, e = 1 - Math.max(Math.abs(x) ** 7, Math.abs(v * 2 - 1) ** 14); return st.off(V0, st.side(V0, x * 0.9 * st.rib(V0)[4]), 0.0015 + 0.0105 * e ** 0.5 + h); }; K.add(sheet(f, 14, 40), HIDE); for (const v of [0.2, 0.31, 0.42, 0.53, 0.64, 0.75]) K.add(tube([0.07, 0.25, 0.5, 0.75, 0.93].map((u) => f(u, v, -0.0006)), 0.0022, 12, 4), HOLE); }
  // the keel: a bright strip that starts at the head, is widest over the motor and runs out where the seat begins
  { const v0 = -0.12, v1 = 7.6, w = (t) => 0.0012 + 0.0225 * Math.sin(Math.PI * clamp(t, 0, 1) ** 0.85) ** 0.62, keel = (u, t, lift = 0) => { const v = v1 + (v0 - v1) * t, W0 = w(t), a = Math.PI * u, x = Math.cos(a) * W0, h = 0.0155 * (W0 / 0.0237) * Math.sin(a) ** 0.6; return sh.off(v < 0 ? v + sh.N : v, sh.side(v < 0 ? v + sh.N : v, x), h - 0.0008 + lift); }; K.add(sheet((u, t) => keel(u, t), 12, 44), trim); }
  motor(K, M);
  // ---- the loop that carries the seat: out of the back of the shell, along under the seat, round and forward into the belly
  const loop = [[0.085, 0.652, -0.25], [0.088, 0.6435, -0.36], [0.088, 0.634, -0.46], [0.09, 0.62, -0.523], [0.092, 0.592, -0.558], [0.094, 0.55, -0.566], [0.097, 0.503, -0.543], [0.101, 0.458, -0.498], [0.105, 0.424, -0.437], [0.108, 0.404, -0.375], [0.106, 0.392, -0.28]];
  T.both(K, loop, (t) => 0.0085 + 0.006 * sm((t - 0.3) * 4), BLACK, 44, 9);
  for (const s of [1, -1]) {
    K.add(T.forged(I, [[0.343, -0.345, 0.033], [0.31, -0.25, 0.045], [0.385, -0.25, 0.03]], s * 0.121, 0.013), BLACK); nut(K, [s * 0.1275, 0.343, -0.345], s, 0.0175, 0.011, IRON); // the arm turns between these two
    // spring units: the top half hangs from the loop, a black tube over the spring; the lower half comes up out of the arm
    const top = [0.615, -0.6], eye = [0.372, -0.722], l = Math.hypot(top[0] - eye[0], top[1] - eye[1]), D = V(0, (eye[0] - top[0]) / l, (eye[1] - top[1]) / l), x = s * 0.113, on = (d) => [x, top[0] + D.y * d, top[1] + D.z * d], ear = (Q, p) => { Q.add(turn([[0.0001, -0.013], [0.0135, -0.013], [0.0135, 0.013], [0.0001, 0.013]], 14).translate(x, ...p), IRON); };
    K.add(T.forged(I, [[...top, 0.0145], [0.6, -0.55, 0.016], [0.562, -0.565, 0.013]], s * 0.093, 0.009), BLACK); K.add(rod([s * 0.09, ...top], [s * 0.128, ...top], 0.006, 8), M.steel); nut(K, [s * 0.1265, ...top], s, 0.0115, 0.008, BRIGHT); ear(K, top);
    T.spun(K, on(0), D, [[0.0001, 0.006], [0.017, 0.008], [0.0225, 0.014], [0.0235, 0.022], [0.0235, 0.148], [0.0245, 0.15], [0.0245, 0.156], [0.021, 0.156], [0.02, 0.12]], BLACK, 18);
    ear(W, eye); W.add(rod([s * 0.09, ...eye], [s * 0.128, ...eye], 0.006, 8), M.steel); nut(W, [s * 0.1265, ...eye], s, 0.0115, 0.008, BRIGHT); W.add(T.forged(I, [[...eye, 0.0145], [0.335, -0.7, 0.02], [0.33, -0.735, 0.016]], s * 0.096, 0.012), BLACK);
    W.add(rod(on(l - 0.01), on(0.12), 0.0085, 9), CHROME); T.coil(W, on(l - 0.032), on(0.105), 0.0155, 11, 0.0036, IRON, {}); T.spun(W, on(l - 0.034), D, [[0.0085, -0.004], [0.0195, -0.004], [0.0205, 0.002], [0.0195, 0.007], [0.011, 0.014]], IRON, 16);
  }
  // ---- back arm: a tapered fork, one side of it a tube with the shaft in it. Its housing is a bright finned bowl on the hub
  W.add(rod([-0.112, 0.343, -0.345], [0.112, 0.343, -0.345], 0.021, 12), BLACK); W.add(rbox(0.19, 0.05, 0.034, 0.012, 0, 0.342, -0.415), BLACK);
  for (const s of [1, -1]) W.add(tube([[s * 0.112, 0.343, -0.33], [s * 0.112, 0.342, -0.42], [s * 0.11, 0.336, -0.56], [s * 0.107, 0.329, -0.68], [s * 0.104, 0.3255, -0.745]].map(([x, y, z]) => [x / 0.72, y, z]), (t) => 0.035 - 0.0115 * sm(t * 1.15), 22, 14).scale(0.72, 1, 1), BLACK);
  { const c = [0, G.rr, G.wr], ax = (p, f, n = 34) => W.add(turn(p, n).translate(...c), f);
    ax([[0.101, -0.064], [0.103, -0.068], [0.103, -0.074], [0.086, -0.0775], [0.08, -0.083], [0.0765, -0.094], [0.068, -0.104], [0.046, -0.1105], [0.041, -0.121], [0.034, -0.1235], [0.0001, -0.124]], BRIGHT);
    for (let i = 0; i < 18; i++) W.add(rbox(0.017, 0.03, 0.0045, 0.0018, -0.0935, 0.068, 0).applyMatrix4(new THREE.Matrix4().makeRotationX(i * 0.349)).translate(...c), BRIGHT);
    for (let i = 0; i < 9; i++) { const q = i * 0.698 + 0.2; nut(W, [-0.0735, G.rr + Math.sin(q) * 0.0945, G.wr + Math.cos(q) * 0.0945], -1, 0.0062, 0.006); } nut(W, [-0.1235, ...c.slice(1)], -1, 0.0155, 0.011);
    W.add(tube([[-0.107, 0.3295, -0.665], [-0.106, 0.328, -0.69], [-0.1, 0.325, -0.735]], (t) => 0.0285 + 0.006 * sm(t * 1.6), 10, 16), BRIGHT); W.add(turn([[0.029, -0.007], [0.036, -0.006], [0.036, 0.006], [0.029, 0.007]], 18, 'z').translate(-0.107, 0.3295, -0.665), BRIGHT);
    // the other side: a cover on the drum, the axle through the end of the arm
    ax([[0.1, 0.0545], [0.1, 0.059], [0.088, 0.0625], [0.05, 0.066], [0.03, 0.072], [0.0165, 0.074], [0.0165, 0.092]], DRUM); W.add(T.forged(I, [[G.rr, G.wr, 0.0235], [0.3255, -0.725, 0.022]], 0.1035, 0.02), BLACK); W.add(rod([0.03, ...c.slice(1)], [0.118, ...c.slice(1)], 0.0095, 10), M.steel); nut(W, [0.1135, ...c.slice(1)], 1, 0.0165, 0.012); }
  // ---- both pipes on the right. The right one loops forward out of its head and back low; the left one crosses in front of the shell and lies above it
  { const p0 = (s) => cylP(0.004, 0.256, 0.071, s), R1 = 0.0178, a = p0(-1), b = p0(1), lo = [a, [-0.2, a[1] - 0.004, 0.212], [-0.203, 0.553, 0.268], [-0.202, 0.507, 0.316], [-0.199, 0.45, 0.324], [-0.195, 0.411, 0.28], [-0.189, 0.4055, 0.2], [-0.176, 0.4225, 0.075], [-0.168, 0.443, -0.05], [-0.161, 0.4655, -0.2], [-0.152, 0.4815, -0.38], [-0.147, 0.4895, -0.545]];
    const hi = [b, [0.2, b[1] - 0.005, 0.214], [0.202, 0.546, 0.285], [0.188, 0.497, 0.343], [0.142, 0.466, 0.376], [0.06, 0.4565, 0.3855], [-0.06, 0.4555, 0.3855], [-0.131, 0.4555, 0.3755], [-0.158, 0.456, 0.334], [-0.1605, 0.4585, 0.24], [-0.16, 0.4635, 0.12], [-0.162, 0.477, -0.02], [-0.16, 0.5025, -0.2], [-0.152, 0.5185, -0.38], [-0.147, 0.527, -0.538]];
    for (const [l, n] of [[lo, 64], [hi, 78]]) { K.add(tube(l, R1, n, 12), heat(l[0])); const e = l[l.length - 1], d = V(...e).sub(V(...l[l.length - 2])).normalize(); T.openEnd(K, { dark: HOLE }, e, d.toArray(), R1 * 0.93); K.add(turn([[R1 - 0.001, -0.004], [R1 + 0.0012, -0.004], [R1 + 0.0012, 0.004], [R1 - 0.001, 0.0045]], 16, 'z').applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d)).translate(...e), CHROME);
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...l[1]).sub(V(...l[0])).normalize()); K.add(turn([[0.0175, -0.006], [0.029, -0.006], [0.0305, -0.002], [0.0265, 0.0], [0.0265, 0.003], [0.0305, 0.0045], [0.0305, 0.008], [0.0265, 0.0095], [0.0265, 0.0125], [0.029, 0.014], [0.027, 0.019], [0.0195, 0.023]], 18, 'z').applyQuaternion(q).translate(...l[0]), ALU); } // finned ring nuts
  }
  // ---- fork. Black yokes, bright tubes, black collars, bright sliders that end black round the axle
  { const x = 0.088, lo = 0.407, top = 0.578; T.headStem(S, F, lo, top + 0.012, M);
    for (const s of [1, -1]) {
      S.add(rod(F(s * x, 0.24, 0), F(s * x, top + 0.004, 0), 0.0162, 14), CHROME); T.spun(S, F(s * x, top + 0.003, 0), V(...F.up), [[0.0168, 0], [0.0168, 0.007], [0.012, 0.01], [0.0085, 0.01], [0.0085, 0.016], [0.0001, 0.017]], BRIGHT);
      for (const [a, h] of [[lo, 0.013], [top, 0.0105]]) { T.spun(S, F(s * x, a, 0), V(...F.up), [[0.0165, -h], [0.0255, -h], [0.027, -h * 0.7], [0.027, h * 0.7], [0.0255, h], [0.0165, h]], BLACK, 18); nut(S, F(s * (x + 0.002), a, 0.0265), [0, -F.up[2], F.up[1]], 0.0062, 0.005); }
      T.spun(L, F(s * x, 0, 0), V(...F.up), [[0.0168, 0.032], [0.0195, 0.036], [0.0195, 0.262], [0.0212, 0.264], [0.0212, 0.274], [0.0168, 0.275]], BRIGHT, 18); T.spun(L, F(s * x, 0, 0), V(...F.up), [[0.0168, 0.274], [0.0225, 0.275], [0.0235, 0.279], [0.0235, 0.312], [0.0215, 0.318], [0.0168, 0.319]], BLACK, 18);
      L.add(T.forged(F, [[0, 0, 0.0235], [0.05, 0, 0.0208]], s * x, 0.034), BLACK);
    }
    S.add(rbox(0.176, 0.022, 0.05, 0.008, ...F(0, lo, -0.006), -G.rake), BLACK); S.add(rbox(0.176, 0.017, 0.048, 0.007, ...F(0, top, -0.006), -G.rake), BLACK); T.forkAxle(L, M, F, 0.106, 0.067);
    K.add(tube([F(0, 0.424, -0.024), F(0, 0.563, -0.024)], 0.0265, 2, 18), BLACK); for (const a of [0.424, 0.561]) T.spun(K, F(0, a, -0.024), V(...F.up), [[0.026, -0.006], [0.0305, -0.0055], [0.0305, 0.0055], [0.026, 0.006]], IRON, 18); }
  // lamp: a deep black shell between the tubes, held by two ears
  { const y = 0.758, z = 0.669, sh2 = (p, f, n = 32) => S.add(turn(p, n, 'z').translate(0, y, z), f); sh2([[0.0001, -0.119], [0.02, -0.118], [0.039, -0.109], [0.0505, -0.092], [0.0567, -0.066], [0.0592, -0.03], [0.0594, 0]], BLACK); sh2([[0.0585, -0.007], [0.0625, -0.006], [0.0642, 0], [0.0625, 0.007], [0.0565, 0.009]], CHROME); sh2([[0.0572, 0.007], [0.053, 0.0135], [0.0445, 0.0206]], fin(0x9aa0a4, 0.14, 0.85)); sh2([[0.0445, 0.0206], [0.036, 0.0248], [0.026, 0.028], [0.013, 0.0302], [0.0001, 0.0308]], M.lamp);
    for (const s of [1, -1]) { const e = F(s * 0.088, 0.49, 0.004); S.add(T.forged((X0, u, v) => [X0, e[1] + u, e[2] + v], [[0, 0, 0.0145], [y - e[1], 0.638 - e[2], 0.0115]], s * 0.0665, 0.0055), BLACK); T.spun(S, F(s * 0.088, 0.49, 0), V(...F.up), [[0.0162, -0.012], [0.0205, -0.011], [0.0205, 0.011], [0.0162, 0.012]], BLACK); nut(S, [s * 0.069, y, 0.638], s, 0.0105, 0.008, BRIGHT); } }
  const lever = {}, lo_ = 0.407;
  // ---- bars: two short tubes clamped to the fork below its top yoke, back and down
  { const c = F(0.088, 0.543, 0), e = [0.304, 0.724, 0.401], a = [0.198, 0.767, 0.4665], b = [0.302, 0.7248, 0.4022]; for (const s of [1, -1]) { T.spun(S, F(s * 0.088, 0.543, 0), V(...F.up), [[0.0162, -0.014], [0.0245, -0.013], [0.0245, 0.013], [0.0162, 0.014]], IRON, 16); S.add(rod([s * (c[0] + 0.012), c[1] - 0.003, c[2] - 0.006], [s * e[0], e[1], e[2]], 0.0108, 10), CHROME); S.add(tube([a, a.map((v, i) => (v + b[i]) / 2), b].map(([x, y, z]) => [s * x, y, z]), (t) => 0.0158 + 0.0016 * ((t * 12) % 1), 36, 9), RUBBER); S.add(turn([[0.0001, 0.006], [0.0145, 0.004], [0.0165, -0.004], [0.011, -0.008]], 12, 'y').applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, V(s * (e[0] - a[0]), e[1] - a[1], e[2] - a[2]).normalize())).translate(s * e[0], e[1], e[2]), BRIGHT); lever[s] = T.handLever(S, M, s, a, b, [0, 0.1, 1]); } }
  // clocks: one, on the top yoke
  { const p = F(0, 0.597, 0.012); const g = (q, f) => S.add(q.rotateX(-0.55).translate(p[0], p[1] + 0.004, p[2] - 0.006), f); g(turn([[0.0001, -0.024], [0.02, -0.024], [0.0285, -0.012], [0.0305, 0.004], [0.0292, 0.008], [0.0275, 0.0082]], 24, 'y'), BLACK); g(turn([[0.0276, 0.0068], [0.0001, 0.0072]], 24, 'y'), fin(0x8f8874, 0.35)); g(rbox(0.0024, 0.0012, 0.0225, 0.0005, 0, 0.0082, -0.004, 0, 0.7), fin(0x7a2014, 0.5)); g(turn([[0.0035, 0.0072], [0.0035, 0.0096], [0.0001, 0.01]], 8, 'y'), BLACK); }

  // ---- the front of the shell is a grille with the radiator behind it
  { const lo = 14.55, hi = 11.45, n = 13, w = 0.084, at = (x, t, h) => { const v = lo + (hi - lo) * t; return sh.off(v, sh.side(v, x), h); }; K.add(sheet((u, t) => at((u * 2 - 1) * w, t, 0.0008), 6, 14), HOLE);
    for (let i = 0; i < n; i++) K.add(tube([-1, -0.5, 0, 0.5, 1].map((x) => at(x * w, (i + 0.5) / n, 0.0022)), 0.0026, 6, 5), IRON); const rim = [...[0, 0.5, 1].map((t) => at(-w, t, 0.002)), ...[-0.5, 0, 0.5].map((x) => at(x * w, 1, 0.002)), ...[1, 0.5, 0].map((t) => at(w, t, 0.002)), ...[0.5, 0, -0.5, -1].map((x) => at(x * w, 0, 0.002))]; K.add(tube(rim, 0.0042, 48, 5), BLACK); }

  // ---- footrests where the arm turns, brake pedal right, gear lever left
  for (const s of [1, -1]) {
    const x = s * 0.1335, p = [0.327, -0.402]; K.add(T.forged(I, [[0.343, -0.345, 0.0205], [...p, 0.0135]], x, 0.011), ALU); nut(K, [s * 0.139, 0.343, -0.345], s, 0.0125, 0.009, BRIGHT); K.add(rod([s * 0.128, ...p], [s * 0.176, ...p], 0.0085, 10), M.steel); K.add(turn([[0.0085, 0.17], [0.0125, 0.172], [0.0125, 0.258], [0.0145, 0.259], [0.0145, 0.266], [0.0001, 0.268]].map(([r, h]) => [r, s * h]), 14).translate(0, ...p), RUBBER); for (let i = 0; i < 6; i++) K.add(turn([[0.0123, -0.003], [0.0138, -0.002], [0.0138, 0.002], [0.0123, 0.003]], 12).translate(s * (0.18 + i * 0.0142), ...p), RUBBER); // a rest with a ribbed sleeve
    const l = [0.349, -0.297]; K.add(T.forged(I, [[...p, 0.0115], [...l, 0.0075]], s * 0.1465, 0.0065), M.steel); K.add(rod([s * 0.145, ...l], [s * 0.196, ...l], 0.0055, 8), M.steel); K.add(rod([s * 0.163, ...l], [s * 0.199, ...l], 0.0085, 10), RUBBER);
  }
  { // brake: down from the pedal, a rod along the arm, a lever on the hub. Gears: up from the lever, a rod forward to the box
    K.add(T.forged(I, [[0.327, -0.402, 0.0115], [0.288, -0.41, 0.0075]], -0.1465, 0.0065), M.steel); const e = [-0.1465, 0.268, -0.777]; W.add(rod([-0.1465, 0.288, -0.41], [e[0], e[1], e[2] - 0.028], 0.0036, 7), CHROME); W.add(T.forged(I, [[G.rr - 0.006, -0.802, 0.0115], [e[1], e[2], 0.0075]], -0.139, 0.0065), BRIGHT); W.add(rod([-0.1, G.rr - 0.006, -0.802], [-0.143, G.rr - 0.006, -0.802], 0.008, 9), M.steel); W.add(rod([-0.137, e[1], e[2]], [-0.151, e[1], e[2]], 0.0062, 8), BRASS); nut(W, [e[0], e[1] - 0.0005, e[2] - 0.0085], [0, 0.05, -1], 0.0082, 0.011, BRASS); nut(K, [-0.1495, 0.288, -0.41], -1, 0.0075, 0.005);
    K.add(T.forged(I, [[0.327, -0.402, 0.0115], [0.363, -0.417, 0.0075]], 0.1465, 0.0065), M.steel); const g = [0.402, -0.238]; K.add(rod([0.1, ...g], [0.139, ...g], 0.0075, 9), M.steel); K.add(T.forged(I, [[...g, 0.011], [g[0] + 0.034, g[1] - 0.006, 0.0068]], 0.1335, 0.006), M.steel); K.add(rod([0.1465, 0.363, -0.417], [0.1405, g[0] + 0.034, g[1] - 0.006], 0.0036, 7), CHROME); nut(K, [0.1495, 0.363, -0.417], 1, 0.0075, 0.005); nut(K, [0.1435, g[0] + 0.034, g[1] - 0.006], 1, 0.0075, 0.005); }
  // what the pipes hang from
  for (const [a, b, to] of [[[-0.1595, 0.4685, -0.225], [-0.1587, 0.505, -0.225], [-0.104, 0.487, -0.225]], [[-0.1484, 0.4875, -0.488], [-0.1484, 0.5245, -0.488], [-0.1005, 0.463, -0.503]]]) { for (const p of [a, b]) K.add(turn([[0.0174, -0.0075], [0.0208, -0.0075], [0.0208, 0.0075], [0.0174, 0.0075]], 16, 'z').translate(...p), IRON); const m = [-0.139, (a[1] + b[1]) / 2, a[2]]; K.add(T.forged(I, [[a[1] + 0.004, a[2], 0.009], [b[1] - 0.004, b[2], 0.009]], m[0], 0.005), IRON); K.add(rod(m, to, 0.0062, 8), IRON); nut(K, [m[0] - 0.002, m[1], m[2]], -1, 0.0085, 0.006); }

  // ---- front brake: a plate in each side of the drum, held by the sliders. The right one has the arm that the lever pulls
  for (const s of [1, -1]) {
    L.add(turn([[0.1305, 0.0512], [0.131, 0.0555], [0.1265, 0.0582], [0.098, 0.0592], [0.09, 0.0615], [0.052, 0.0628], [0.044, 0.0665], [0.02, 0.067], [0.0095, 0.067]].map(([r, h]) => [r, s * h]), 40).translate(0, G.rf, G.wf), DRUM); L.add(T.forged(F, [[0.1, -0.012, 0.0125], [0.118, 0, 0.0125]], s * 0.0665, 0.013), BLACK); nut(L, F(s * 0.0725, 0.1, -0.012), s, 0.0068, 0.0045);
    for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.35; nut(L, [s * 0.0587, G.rf + Math.sin(a) * 0.112, G.wf + Math.cos(a) * 0.112], s, 0.005, 0.0035); }
  }
  const cam = [0.047, -0.081]; brakeArm(L, M, -1, cam);
  // cables: front brake down the outside of the right leg, with a slack bow where the wheel moves; clutch along the shell to the arm on the left cover; throttle under the edge of the tank to both carburettors
  { const [p, d] = lever[-1], stop = F(-0.0765, 0.147, -0.031), c = [p, [p[0] + d[0] * 0.03, p[1] + d[1] * 0.03, p[2] + d[2] * 0.03 + 0.006], [-0.122, 0.775, 0.592], [-0.121, 0.7, 0.632], [-0.124, 0.62, 0.652], [-0.122, 0.545, 0.632], F(-0.1, 0.215, -0.045), stop]; T.bowden(R, 'S', M, c, { kind: 'rise', w: (t) => sm((t - 0.35) / 0.4), seg: 40 }); T.clip(S, F(-0.088, lo_, 0), [-0.121, 0.69, 0.6345], 0.0044, F.up); }
  { const [p, d] = lever[1], c = [p, [p[0] + d[0] * 0.028, p[1] + d[1] * 0.028, p[2] + d[2] * 0.028], [0.135, 0.772, 0.512], [0.121, 0.735, 0.462], [0.117, 0.695, 0.395], [0.1165, 0.668, 0.325], [0.115, 0.62, 0.268], [0.1125, 0.53, 0.24], [0.1125, 0.445, 0.228], [0.1175, 0.392, 0.17], [0.1245, 0.376, 0.1], [0.1245, 0.375, 0.031]]; T.bowden(R, 'K', M, c, { kind: 'turn', w: (t) => 1 - sm((t - 0.05) / 0.28), seg: 56 }); T.pullArm(K, M, 0.1245, [0.42, -0.06], [0.375, -0.052], [0.375, 0.026], [0.098, 0.386, 0.026]); }
  { const h = V(-0.104, -0.042, -0.0643).normalize(), o = [-0.186, 0.771, 0.4735]; T.spun(S, o, h, [[0.011, -0.013], [0.019, -0.012], [0.0205, -0.008], [0.0205, 0.008], [0.019, 0.012], [0.011, 0.013]], IRON, 14); S.add(rod([o[0], o[1] + 0.012, o[2] + 0.01], [o[0] + 0.016, o[1] + 0.022, o[2] + 0.016], 0.0062, 8), IRON);
    const c = [[o[0] + 0.016, o[1] + 0.022, o[2] + 0.016], [-0.138, 0.784, 0.505], [-0.121, 0.744, 0.468], [-0.118, 0.706, 0.4], [-0.12, 0.684, 0.32], [-0.1245, 0.687, 0.24], [-0.131, 0.697, 0.14], [-0.136, 0.703, 0.04], [-0.1445, 0.71, -0.035], [-0.151, 0.697, -0.066]]; T.bowden(R, 'K', M, c, { kind: 'turn', w: (t) => 1 - sm((t - 0.05) / 0.28), seg: 56 });
    T.bowden(R, 'K', M, [[-0.1305, 0.697, 0.15], [-0.112, 0.694, 0.08], [-0.05, 0.696, 0.0], [0.05, 0.696, -0.02], [0.128, 0.706, -0.036], [0.151, 0.697, -0.066]], { seg: 24, ends: [0, 1] }); for (const q of [c[4], c[6]]) K.add(turn([[0.0044, -0.007], [0.0064, -0.006], [0.0064, 0.006], [0.0044, 0.007]], 9, 'z').translate(...q), IRON); }

  // ---- the number, brushed on inside a thin ring on both flanks of the tank; a small red light under the tip of the seat
  { const pale = M.gilt || tint(M.paint.c).getHSL({}, THREE.SRGBColorSpace).l > 0.55, nm = numberMat(number, pale), ring = pale ? 0x221e1a : mix(0xb9b09a, 0x000000, 0.12) /* dark on a light tank */, walk = sh.about(0.272, 0.782, 1, 5.6), seen = {}, on = (s, a, b, h) => { const [x, y, z] = seen[a.toFixed(4) + b.toFixed(4)] ||= walk(a, b, h); return [s * x, y, z]; }, g = [1, -1].map((s) => { const n = 6, P0 = Array.from({ length: (n + 1) ** 2 }, (_, i) => on(s, (0.5 - (i % (n + 1)) / n) * 0.074 * s, (0.5 - Math.floor(i / (n + 1)) / n) * 0.074, 0.002)), m = sheet((u, v) => P0[Math.round(v * n) * (n + 1) + Math.round(u * n)], n, n); m.setAttribute('uv', new THREE.Float32BufferAttribute(P0.flatMap((_, i) => [(i % (n + 1)) / n, 1 - Math.floor(i / (n + 1)) / n]), 2)); return m; });
    const o = new THREE.Mesh(mergeGeometries(g), nm); o.receiveShadow = true; grp.add(o); for (const s of [1, -1]) { const r = Array.from({ length: 29 }, (_, i) => on(s, Math.cos(i * 0.22440) * 0.0395, Math.sin(i * 0.2244) * 0.0395, 0.0006)); K.add(tube(r, 0.0021, 56, 4), fin(ring, 0.55, 0.1, 0.2)); } }
  { const p = [0, 0.6885, -0.6505], k = 0.82; K.add(turn([[0.0001, 0.012], [0.011, 0.01], [0.0155, 0.002], [0.0155, -0.012], [0.0135, -0.014]], 16, 'z').scale(k, k, k).translate(...p), BLACK); K.add(turn([[0.0136, -0.0125], [0.011, -0.0185], [0.006, -0.0215], [0.0001, -0.0225]], 14, 'z').scale(k, k, k).translate(...p), M.tail); }
}

// ---- wheels: fat tyres, black rims, bright spokes crossed between the rim and the edge of a big drum
const laced = (w, r0, x0, drum, f, n = 36) => (K, rr) => { K.add(turn(drum, 40), f); for (let i = 0; i < n; i++) { const a = (i / n) * 6.28318, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? 0.3 : -0.3); K.add(rod([s * x0, Math.cos(b) * r0, Math.sin(b) * r0], [s * 0.01, Math.cos(a) * (rr - 0.032), Math.sin(a) * (rr - 0.032)], 0.0036, 5), SPOKE); }
  for (let i = 0; i < 52; i++) for (const s of [1, -1]) { const g = new THREE.BoxGeometry(0.017, 0.006, 0.022); place(g, s * w * 0.415, G.rf - 0.0195, 0, 0, s * 0.25, -s * 0.86); K.add(place(g, 0, 0, 0, ((i + (s > 0 ? 0.5 : 0)) / 52) * 6.28318), RUBBER); } }; // the small blocks of an old road tyre
const wheels = (mat, M) => [[0.106, laced(0.106, 0.133, 0.041, [[0.02, -0.05], [0.13, -0.05], [0.1385, -0.046], [0.1385, -0.034], [0.1325, -0.03], [0.1325, 0.03], [0.1385, 0.034], [0.1385, 0.046], [0.13, 0.05], [0.02, 0.05]], DRUM)], [0.12, laced(0.12, 0.109, 0.041, [[0.02, -0.063], [0.105, -0.063], [0.1145, -0.058], [0.1145, -0.034], [0.108, -0.03], [0.108, 0.03], [0.1145, 0.034], [0.1145, 0.05], [0.105, 0.054], [0.02, 0.054]], DRUM)]].map(([w, spokes]) => makeWheel(mat, M, { r: G.rf, w, kind: 'sport', wall: 0.093, spokes, discs: 0, rim: M.gilt ? M.paint : M.dark, slick: true, rubber: [0x1d1c1a, 0x151413, 0x1b1a18] }));

// ---- better brakes: fins round the drums, scoops on the plates, a second arm in front, holes for the heat
function scalpelBrakes(K, lvl, what) {
  const front = what.startsWith('front'), o = front ? [G.rf, G.wf] : [G.rr, G.wr];
  if (what.endsWith('wheel')) { // turns with it: axle at the origin
    if (!front && lvl < 2) return; const r = front ? 0.1315 : 0.107, n = lvl + 2, w = 0.054 / n, h = 0.011 + lvl * 0.002, p = [[r, -0.029]]; for (let i = 0; i < n; i++) p.push([r, -0.027 + i * w], [r + h, -0.027 + (i + 0.18) * w], [r + h, -0.027 + (i + 0.6) * w], [r, -0.027 + (i + 0.78) * w]); K.add(turn(p, 44), ALU); return;
  }
  const scoop = (s, x, y, z, rx, k = 1) => { for (const [g, f] of [[loft([[-0.04, -0.002, 0, 0.004, 0.012, 0.6], [-0.012, 0.004, 0, 0.0095, 0.0195, 0.5], [0.028, 0.0055, 0, 0.0125, 0.0225, 0.45]], { seg: 16, sub: 2 }), ALU], [turn([[0.0001, 0], [1, 0]], 14, 'z').scale(0.0098, 0.0195, 1).translate(0.0055, 0, 0.0284), HOLE]]) K.add(hand(place(g.scale(k, k, k), x, o[0] + y, o[1] + z, rx), s), f); };
  if (front) {
    for (const s of lvl > 1 ? [1, -1] : [-1]) scoop(s, 0.0655, 0.03, 0.078, -0.3, lvl > 2 ? 1.15 : 1);
    if (lvl > 1) { brakeArm(K, { steel: IRON }, 1, [0.047, -0.081]); T.bowden({ L: K }, 'L', { rubber: RUBBER }, [F(0.0765, 0.147, -0.031), F(0.098, 0.23, -0.045), F(0.099, 0.3, -0.07), F(0.06, 0.345, -0.093), F(0, 0.355, -0.1), F(-0.06, 0.345, -0.093), F(-0.098, 0.3, -0.068), F(-0.1005, 0.232, -0.046)], { seg: 36 }); K.add(rbox(0.017, 0.026, 0.02, 0.004, ...F(-0.1005, 0.22, -0.045), -G.rake), BRASS); }
    if (lvl > 2) for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const a = i * 0.349 - 2.9; K.add(turn([[0.0001, 0], [0.0085, 0]].map(([r, h]) => [r, s * (0.0596 + h)]), 9).translate(0, o[0] + Math.sin(a) * 0.076, o[1] + Math.cos(a) * 0.076), HOLE); }
  } else if (lvl > 1) { scoop(1, 0.0665, 0.055, 0.03, -0.2); if (lvl > 2) { scoop(1, 0.0665, -0.055, 0.03, 0.2); for (let i = 0; i < 6; i++) { const a = i * 0.4 + 2.1; K.add(turn([[0.0001, 0.0632], [0.0085, 0.0632]], 9).translate(0, o[0] + Math.sin(a) * 0.07, o[1] + Math.cos(a) * 0.07), HOLE); } } }
}

// ---- a stronger motor: open cones on both pipes; a blower in the corner in front of the left cylinder; bell mouths where the filters were, and red caps
function scalpelEngine(K, lvl) {
  const hot = { ...fin(0x57483c, 0.42, 0.85, 0.42), c: grime(0x665447, 0x37302b) }, red = fin(0x6a1c14, 0.42, 0.5, 0.25);
  if (lvl >= 1) for (const l of [[[-0.1475, 0.489, -0.53], [-0.153, 0.4905, -0.57], [-0.1655, 0.4925, -0.625], [-0.174, 0.4955, -0.735]], [[-0.1475, 0.5265, -0.522], [-0.153, 0.5295, -0.57], [-0.166, 0.538, -0.625], [-0.1755, 0.558, -0.73]]]) { K.add(tube(l, (t) => 0.0192 + 0.0125 * sm((t - 0.18) * 1.1) - (t > 0.97 ? 0.003 : 0), 22, 14), hot); clampOn(K, l, 0.0194, 0.05); T.openEnd(K, { dark: HOLE }, l[3], V(...l[3]).sub(V(...l[2])).toArray(), 0.0262); }
  if (lvl >= 2) { const [x, y, z] = [0.152, 0.425, 0.198]; K.add(loft([[-0.05, 0, 0, 0.02, 0.03, 0.6], [-0.046, 0, 0, 0.03, 0.041, 0.5], [0.046, 0, 0, 0.03, 0.041, 0.5], [0.05, 0, 0, 0.02, 0.03, 0.6]], { seg: 20, sub: 1 }).translate(x, y, z), ALU); for (let i = 0; i < 5; i++) K.add(loft([[-0.0035, 0, 0, 0.0335, 0.0445, 0.5], [0.0035, 0, 0, 0.0335, 0.0445, 0.5]], { seg: 20, sub: 1 }).translate(x, y, z - 0.034 + i * 0.017), ALU);
    for (const e of [0.022, -0.02]) { K.add(turn([[0.0001, 0.062], [0.017, 0.061], [0.0185, 0.054], [0.0185, 0.044]], 14, 'z').translate(x, y + e, z), BRIGHT); nut(K, [x, y + e, z + 0.061], [0, 0, 1], 0.007, 0.005); } K.add(T.forged(I, [[y + 0.02, z - 0.03, 0.012], [y - 0.03, z + 0.03, 0.012]], 0.112, 0.02), IRON); // bolted to the case
    const w = [[x + 0.006, y + 0.004, z - 0.046], [0.163, 0.424, 0.115], [0.165, 0.432, 0.03], [0.166, 0.475, -0.05], [0.157, 0.54, -0.068], [0.1515, 0.58, -0.067]]; K.add(tube(w, 0.0155, 26, 10), RUBBER); clampOn(K, w, 0.0156, 0.07); clampOn(K, w, 0.0156, 0.95); }
  if (lvl >= 3) for (const s of [1, -1]) { K.add(turn([[0.0345, 0.003], [0.0352, 0.02], [0.0365, 0.05], [0.041, 0.071], [0.0495, 0.082], [0.0515, 0.081], [0.0505, 0.078], [0.043, 0.069], [0.036, 0.0705], [0.0001, 0.0705]], 22, 'z').rotateY(Math.PI).translate(s * 0.1475, 0.6452, -0.1), BRIGHT); for (let i = -2; i <= 2; i++) K.add(rbox(0.0022, 0.074, 0.002, 0.0006, s * 0.1475 + i * 0.013, 0.6452, -0.1715), X.plate);
    K.add(cyl(turn([[0.0766, 0.2905], [0.0785, 0.292], [0.0785, 0.3035], [0.0766, 0.305]], 34, 'y'), s), red); K.add(cyl(turn([[0.0125, 0.331], [0.0125, 0.3375], [0.0105, 0.3395], [0.0001, 0.34]], 12, 'y'), s), red); }
}

export function scalpelBikes(tools) {
  T = tools; G = T.raked({ wf: 0.775, wr: -0.785, rf: 0.322, rr: 0.322, rake: 0.47, armP: [0, 0.343, -0.345], sag: 0.014, maxF: 0.048, maxR: 0.03, maxSteer: 0.4 }); F = T.onFork(G);
  return { motard: { rig: G, build: buildScalpel, wheels, brakes: scalpelBrakes, engine: scalpelEngine, tail: [0, 0.6885, -0.669], mark: [0.748, -0.672], whip: { x: 0.094, y: 0.615, z: -0.643 }, rack: [0.9, -0.72, [0.092, 0.6, -0.55]], discs: [0.066, 0.066, 1], lamps: [[0, 0.758, 0.7]], room: 1.08 } };
}
