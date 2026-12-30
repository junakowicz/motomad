import * as THREE from 'three';
import { fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { S as X, Skin, dent, thick, cut, clampOn, lampCan, noise3 } from './scrap.js';
import { line, chainRun, decals, numberMat, HP, mix } from './bikeParts.js';
import { hand, mudguard } from './bikeBoxer.js';
import { give } from './give.js';
import { CLS } from './finish.js';

// ---------------------------------------------------------------------------
// The little black two-stroke (style 'stroke'), the first step up from VIPERA. Ninety
// years old, a hundredweight and a half, and it goes anywhere: two thin wire wheels
// far apart and hardly anything between them. One pressed strut goes down from the
// steering head, round under the motor and back to the axle, another falls straight
// over it; a drop of a tank, one saddle on two rods, a girder fork of two blades.
// No springs at the back but those two under the saddle. z forward, x left, y up,
// metres; the tools of customs.js come in through `strokeBike`.
// ---------------------------------------------------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, I = (x, a, b) => [x, a, b];
let T = null, BIKE = null; // coil, forged, nut ... from customs.js; and this machine, further down

const CASE = fin(0x7b776e, 0.58, 0.74, 0.46), ALU = fin(0x85817a, 0.52, 0.82, 0.44), IRON = fin(0x2c221c, 0.74, 0.5, 0.86), BRASS = fin(0x8a6a30, 0.38, 0.9, 0.3), CHROME = fin(0x9a958a, 0.38, 0.9, 0.62), SPOKE = fin(0x6e5442, 0.7, 0.5, 0.84), RUBBER = fin(0x191816, 0.9), GRIP = fin(0x2b2320, 0.9), BROWN = { ...fin(0x4a3527, 0.9), k: CLS.RUBBER }, HIDE = fin(0x3f2c26, 0.78), BLACK = fin(0x070606, 1), PLATE = { ...fin(0x191817, 0.6, 0.05, 0.3), c: (x, y, z) => mix(0x191817, 0x4a2c1c, clamp(noise3(x * 30 + 2, y * 34, z * 34) * 2.6 - 1.75, 0, 0.8)) }, RIM = fin(0x2a1c15, 0.74, 0.25, 0.88), DRUM = fin(0x2a1e18, 0.7, 0.3, 0.84), SPRING = fin(0x6f6052, 0.6, 0.7, 0.78);
const crom = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const spline = (pts, sub, loop = false) => { const n = pts.length, at = (i) => (loop ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]), out = []; for (let i = 0; i < (loop ? n : n - 1); i++) for (let k = 0; k < sub; k++) out.push(at(i).map((_, j) => crom(at(i - 1)[j], at(i)[j], at(i + 1)[j], at(i + 2)[j], k / sub))); if (!loop) out.push(pts[n - 1]); return out; };

function closed(pos, idx) { // a body with an inside: outside is where it ought to be
  let v = 0; const p = pos; for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); }
  if (v < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// A strut pressed out of sheet: a box with rounded edges along a line. pts: [x, y, z, half as wide, half as deep]
function press(pts, { sub = 4, e = 0.42 } = {}) {
  const S = spline(pts, sub), n = S.length, pos = [], idx = [], t = V(0, 0, 0), x = V(0, 0, 0), u = V(0, 0, 0);
  S.forEach((p, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(n - 1, i + 1)]; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); x.set(1, 0, 0).addScaledVector(t, -t.x).normalize(); u.crossVectors(t, x); const c = Math.min(p[3], p[4]) * e;
    for (const [q, w, o] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k < 3; k++) { const f = (o + k / 2) * HP, h = q * (p[3] - c) + Math.cos(f) * c, d = w * (p[4] - c) + Math.sin(f) * c; pos.push(p[0] + x.x * h + u.x * d, p[1] + x.y * h + u.y * d, p[2] + x.z * h + u.z * d); } });
  for (let j = 0; j + 1 < n; j++) for (let i = 0; i < 12; i++) { const a = j * 12 + i, b = j * 12 + ((i + 1) % 12); idx.push(a, b, a + 12, b, b + 12, a + 12); }
  for (const [j, f] of [[0, 1], [n - 1, 0]]) { const o = pos.length / 3; for (let i = 0; i < 12; i++) pos.push(...pos.slice((j * 12 + i) * 3, (j * 12 + i) * 3 + 3)); for (let i = 1; i < 11; i++) idx.push(...(f ? [o, o + i + 1, o + i] : [o, o + i, o + i + 1])); }
  return closed(pos, idx);
}
// A cover cast like a pebble. Its outline from the side goes round some circles [y, z, r]; rings: [x, how far in from that outline]
function pebble(C, rings, seg = 36) {
  const sd = (y, z) => { let m = 9; for (let i = 0; i + 1 < C.length; i++) { const [ay, az, r] = C[i], [by, bz, q] = C[i + 1], h = Math.hypot(by - ay, bz - az), uy = (by - ay) / h, uz = (bz - az) / h, py = y - ay, pz = z - az, l = py * uy + pz * uz, w = Math.abs(py * uz - pz * uy), k = (r - q) / h, c = Math.sqrt(1 - k * k), e = l * c - w * k; m = Math.min(m, e < 0 ? Math.hypot(l, w) - r : e > c * h ? Math.hypot(l - h, w) - q : w * c + l * k - r); } return m; };
  const cy = C.reduce((q, c) => q + c[0], 0) / C.length, cz = C.reduce((q, c) => q + c[1], 0) / C.length, pos = [], idx = [];
  for (const [x, d] of rings) for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.28319, s = Math.sin(a), c = Math.cos(a); let m = 0; for (let k = 0; k < 6; k++) m = Math.max(0, m - sd(cy + s * m, cz + c * m) - d); pos.push(x, cy + s * m, cz + c * m); }
  const n = rings.length; for (let j = 0; j + 1 < n; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + ((i + 1) % seg); idx.push(a, a + seg, b, b, a + seg, b + seg); }
  for (const [j, f] of [[0, 1], [n - 1, 0]]) { const o = pos.length / 3; pos.push(rings[j][0], cy, cz); for (let i = 0; i < seg; i++) idx.push(o, ...(f ? [j * seg + i, j * seg + ((i + 1) % seg)] : [j * seg + ((i + 1) % seg), j * seg + i])); }
  return closed(pos, idx);
}
const turned = (prof, s) => prof.map(([r, h]) => [r, s * h]);

function buildStroke(R, grp, mat, M, number) {
  const { K, S, L } = R, { both, coil, barrel, onFork, forged, nut, forkSpring, bowden, clip, handLever, pullArm, wireTo, stripe } = T, G = BIKE.rig, F = onFork(G), AX = [G.rf, G.wf], BX = [G.rr, G.wr], ab = -0.115; // ab: how far behind the front axle's line the steering turns
  const P = M.gilt ? M.paint : { ...M.paint, p: 0.95, ew: 1, r: 0.6, rust: 0.66 }, trim = M.gilt ? M.accent : fin(mix(M.accent.c, 0xffe6a0, 0.34), 0.6, 0.04, 0.14), tin = M.gilt ? P : { ...P, p: 0, r: 0.7, rust: 0.76 }, steel = { ...M.steel, r: 0.7, rust: 0.84 }, cast = { ...M.cast, rust: 0.62 }; // tin: the same colour on small parts, no primer under it
  const lay = (g) => place(g, 0, G.rf, G.wf, -G.rake); // made upright on the front axle, laid along the fork

  // ---- frame, pressed out of sheet
  K.add(turn([[0.0165, 0.488], [0.0215, 0.49], [0.0215, 0.503], [0.0195, 0.507], [0.0195, 0.622], [0.0215, 0.626], [0.0215, 0.64], [0.0165, 0.642]], 18, 'y').translate(0, 0, ab).rotateX(-G.rake).translate(0, G.rf, G.wf), P);
  K.add(forged(I, [[0.75, 0.387, 0.014], [0.838, 0.347, 0.016], [0.812, 0.322, 0.026], [0.72, 0.335, 0.03]], 0, 0.042, 14), P);
  K.add(press([[0, 0.8, 0.327, 0.02, 0.03], [0, 0.735, 0.34, 0.0235, 0.034], [0, 0.65, 0.316, 0.024, 0.0335], [0, 0.5, 0.25, 0.024, 0.027], [0, 0.34, 0.194, 0.024, 0.0255], [0, 0.235, 0.146, 0.024, 0.0245], [0, 0.18, 0.085, 0.024, 0.0225], [0, 0.159, 0.015, 0.024, 0.021], [0, 0.16, -0.055, 0.024, 0.0205], [0, 0.17, -0.1, 0.017, 0.015]], { sub: 5 }), P);
  K.add(press([[0, 0.8, 0.33, 0.018, 0.026], [0, 0.71, 0.08, 0.02, 0.021], [0, 0.6, -0.143, 0.02, 0.0195], [0, 0.513, -0.301, 0.02, 0.0195]], { sub: 4 }), P);
  K.add(press([[0, 0.23, -0.296, 0.027, 0.021], [0, 0.36, -0.299, 0.026, 0.021], [0, 0.505, -0.303, 0.022, 0.0185]], { sub: 3 }), P);
  for (const s of [1, -1]) {
    K.add(press([[0.012, 0.162, 0.005, 0.0105, 0.019], [0.024, 0.163, -0.05, 0.0125, 0.021], [0.058, 0.182, -0.125, 0.0135, 0.0215], [0.088, 0.211, -0.2, 0.0135, 0.022], [0.0975, 0.244, -0.34, 0.013, 0.0235], [0.103, 0.284, -0.545, 0.012, 0.0245], [0.106, 0.306, -0.632, 0.008, 0.02]].map(([x, ...p]) => [s * x, ...p]), { sub: 4 }), P);
    K.add(press([[0.018, 0.514, -0.299, 0.008, 0.0155], [0.058, 0.502, -0.322, 0.007, 0.015], [0.0785, 0.485, -0.356, 0.006, 0.0135], [0.0905, 0.452, -0.425, 0.0055, 0.013], [0.1055, 0.369, -0.651, 0.005, 0.0125]].map(([x, ...p]) => [s * x, ...p]), { sub: 3 }), P);
    K.add(forged(I, [[...BX, 0.0265], [0.371, -0.653, 0.0135], [0.304, -0.618, 0.0185]], s * 0.106, 0.0115, 14), tin); nut(K, [s * 0.112, ...BX], s, 0.0165, 0.012); nut(K, [s * 0.1115, 0.371, -0.655], s, 0.0085, 0.006);
  }
  K.add(rod([-0.112, ...BX], [0.112, ...BX], 0.0092, 9), steel); K.add(rod([-0.09, 0.224, -0.296], [0.09, 0.224, -0.296], 0.0125, 10), tin);

  // brake plates, held by the fork and by the frame
  for (const [Q, o, x1] of [[L, AX, 0.0835], [K, BX, 0.1]]) { Q.add(turn([[0.0665, 0.036], [0.0725, 0.037], [0.0725, 0.041], [0.066, 0.0435], [0.03, 0.0475], [0.022, 0.053], [0.015, 0.054], [0.015, x1]], 34).translate(0, ...o), DRUM); Q.add(turn(turned([[0.016, 0.045], [0.016, x1]], -1), 14).translate(0, ...o), steel); }

  // ---- mudguards on flat stays, with a line along each edge
  const low = () => 0.005; mudguard(K, P, [0, ...BX], 0.366, 0.0585, [-1.47, 1.6], low, trim, number + 3); mudguard(L, P, [0, ...AX], 0.376, 0.0605, [-2.03, 0.46], low, trim, number + 5);
  for (const s of [1, -1]) {
    const flat = (Q, pts, f = tin) => Q.add(press(pts.map(([x, ...p]) => [s * x, ...p]), { sub: 1 }), f);
    flat(K, [[0.1135, 0.338, -0.672, 0.0032, 0.0175], [0.1075, 0.5, -0.668, 0.0036, 0.019], [0.096, 0.698, -0.666, 0.0036, 0.019]]); K.add(tube([[s * 0.1168, 0.375, -0.67], [s * 0.1118, 0.5, -0.668], [s * 0.1002, 0.68, -0.6665]], 0.0019, 8, 4), trim); nut(K, [s * 0.1, 0.682, -0.6665], s, 0.0085, 0.006);
    flat(K, [[0.113, 0.36, -0.7, 0.0022, 0.0065], [0.066, 0.386, -0.99, 0.0022, 0.0065]]); nut(K, [s * 0.068, 0.385, -0.978], s, 0.0075, 0.005);
    flat(L, [[0.0985, 0.35, 0.728, 0.0022, 0.0085], [0.067, 0.613, 0.785, 0.0022, 0.0075]]); nut(L, [s * 0.069, 0.603, 0.783], s, 0.0075, 0.005);
    flat(L, [[0.099, 0.318, 0.7, 0.0022, 0.0075], [0.067, 0.224, 0.402, 0.0022, 0.0065]]); flat(L, [[0.099, 0.332, 0.7, 0.0022, 0.005], [0.066, 0.276, 0.393, 0.0022, 0.0045]]); nut(L, [s * 0.069, 0.227, 0.411], s, 0.0075, 0.005);
  }
  // the carrier: one bent tube, on the guard and on two uprights
  { const H = [[0, 0.702, -0.5], [0.046, 0.702, -0.505], [0.079, 0.7, -0.548], [0.086, 0.699, -0.61], [0.086, 0.697, -0.715], [0.079, 0.695, -0.782], [0.046, 0.694, -0.822], [0, 0.694, -0.826]], O = spline([...H, ...H.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])], 3, true); K.add(tube([...O, O[0]], 0.0102, 64, 8), tin); K.add(rbox(0.165, 0.005, 0.03, 0.002, 0, 0.6975, -0.664), tin); for (const [z, h] of [[-0.5025, 0.056], [-0.8235, 0.034]]) { K.add(rbox(0.032, h, 0.004, 0.0015, 0, 0.6985 - h / 2, z), tin); K.add(rbox(0.032, 0.004, 0.026, 0.0015, 0, 0.6985 - h, z + Math.sign(z + 0.66) * -0.011), tin); } }

  // the plate for the number, on edge along the front guard
  { const at = (u, v) => { const a = 0.375 - 0.61 * u, r = 0.386 + 0.073 * v; return [0, AX[0] + Math.cos(a) * r, AX[1] + Math.sin(a) * r]; }, e = [...Array(17)].map((_, i) => at(i / 16, 1)), b = [...Array(17)].map((_, i) => at(1 - i / 16, 0)); L.add(thick(sheet(at, 16, 3), 0.003).translate(0.0015, 0, 0), PLATE); L.add(tube([...e, ...b, e[0]].map((p) => p), 0.0026, 70, 4), tin);
    for (const u of [0.12, 0.86]) { const p = at(u, 0.06); L.add(rbox(0.016, 0.026, 0.02, 0.003, 0, p[1] - 0.006, p[2], 0.375 - 0.61 * u), tin); nut(L, [0.0075, p[1] + 0.001, p[2]], 1, 0.0055, 0.004); } }

  // ---- fork: two pressed blades, one frame with the bridge between them, on four links
  const rear = [[0.472, -0.118], [0.66, -0.118]], eyes = [[0.432, -0.03], [0.607, -0.0425]], yz = (a, b) => F(0, a, b).slice(1), xl = 0.0985;
  for (const s of [1, -1]) {
    L.add(hand(lay(loft([[-0.021, 0.0885, 0, 0.004, 0.012, 0.7], [0, 0.0885, 0, 0.0062, 0.0195, 0.5], [0.05, 0.088, -0.003, 0.0078, 0.0165, 0.4], [0.15, 0.0855, -0.0105, 0.0098, 0.0205, 0.36], [0.3, 0.0815, -0.021, 0.0118, 0.0265, 0.36], [0.39, 0.08, -0.0275, 0.0126, 0.029, 0.36], [0.44, 0.0795, -0.031, 0.0126, 0.0275, 0.36], [0.51, 0.079, -0.036, 0.0112, 0.019, 0.4], [0.6, 0.0785, -0.042, 0.0105, 0.0165, 0.5], [0.627, 0.0785, -0.044, 0.007, 0.01, 0.7]], { axis: 'y', seg: 20, sub: 2 })), s), P);
    const edge = (a) => [0.05, 0.15, 0.3, 0.39, 0.44, 0.51, 0.6].reduce((q, v, i, A) => (i && a >= A[i - 1] && a <= v ? (([p, w]) => p + ((w - p) * (a - A[i - 1])) / (v - A[i - 1]))([0.0958, 0.0953, 0.0933, 0.0926, 0.0921, 0.0902, 0.089].slice(i - 1, i + 1)) : q), 0.0958);
    for (const [a, b] of [[0.055, 0.395], [0.468, 0.578]]) L.add(tube([...Array(9)].map((_, i) => { const t = a + ((b - a) * i) / 8; return F(s * (edge(t) + 0.0004), t, -0.07 * t - 0.0002); }), 0.0019, 16, 4), trim);
    eyes.forEach((eye, i) => { give(R, 'S', (Q) => Q.add(forged(F, [[...rear[i], 0.0145], [...eye, 0.0145]], s * xl, 0.0085), tin), { kind: 'swing', pin: yz(...rear[i]), eye: yz(...eye), to: (c) => yz(eye[0] + c, eye[1]) }); nut(S, F(s * (xl + 0.0042), ...rear[i]), s, 0.0125, 0.008); });
    L.add(turn(turned([[0.0001, 0.026], [0.009, 0.025], [0.0125, 0.0225], [0.023, 0.0205], [0.0255, 0.0165], [0.0255, 0.0085], [0.021, 0.006], [0.0001, 0.005]], s), 9).translate(...F(s * xl, ...eyes[0])), RUBBER); nut(L, F(s * (xl + 0.0255), ...eyes[0]), s, 0.0085, 0.006); // friction knob
    nut(L, F(s * (xl + 0.0125), ...eyes[1]), s, 0.0125, 0.008);
    nut(L, F(s * 0.0945, 0, 0), s, 0.0155, 0.011);
  }
  L.add(rod(F(-0.1, 0, 0), F(0.1, 0, 0), 0.0088, 9), steel); for (const [a, b] of eyes) L.add(rod(F(-xl - 0.012, a, b), F(xl + 0.012, a, b), 0.0082, 9), steel);
  for (const [a, b] of rear) { S.add(rod(F(-0.092, a, b), F(0.092, a, b), 0.0148, 12), tin); S.add(forged(F, [[a, b, 0.0185], [a, b + 0.006, 0.0185]], 0, 0.066), tin); S.add(rod(F(-xl - 0.006, a, b), F(xl + 0.006, a, b), 0.007, 8), steel); }
  L.add(lay(rbox(0.15, 0.012, 0.05, 0.004, 0, 0.388, -0.0275)), tin); L.add(lay(rbox(0.148, 0.16, 0.005, 0.002, 0, 0.515, -0.0225, -0.06)), P);
  L.add(forged(F, [[...eyes[0], 0.0125], [0.458, -0.078, 0.0125]], 0, 0.036), tin); S.add(forged(F, [[rear[1][0] - 0.004, ab, 0.013], [0.594, -0.078, 0.0105]], 0, 0.028), tin); forkSpring(R, F, 0, -0.078, 0.473, 0.583, 0.0142, 8, 0.0031, CHROME, { belly: 0.12, rodF: steel });
  S.add(rod(F(0, 0.45, ab), F(0, 0.7, ab), 0.0118, 10), steel); nut(S, F(0, 0.45, ab), [0, -Math.cos(G.rake), Math.sin(G.rake)], 0.0165, 0.01); S.add(turn([[0.0001, 0.021], [0.013, 0.02], [0.0195, 0.015], [0.0195, 0.006], [0.013, 0.003], [0.013, -0.018]], 14, 'y').rotateX(-G.rake).translate(...F(0, 0.688, ab)), ALU);

  // ---- lamp, on two flat arms from the top of the blades
  L.add(dent(loft([[0.58, 0, 0.834, 0.0755, 0.0755, 1], [0.562, 0, 0.835, 0.0785, 0.0785, 1], [0.532, 0, 0.839, 0.0765, 0.0775, 1], [0.503, 0, 0.846, 0.066, 0.068, 1], [0.478, 0, 0.853, 0.047, 0.0495, 1], [0.46, 0, 0.858, 0.024, 0.026, 1], [0.4555, 0, 0.859, 0.006, 0.006, 1]], { seg: 28, sub: 2 }), number + 1, 0.0009, 12), P);
  lampCan(L, M, 0, 0.834, 0.586, 0.0745, true, false, 0.3); L.add(turn([[0.071, 0.603], [0.0775, 0.605], [0.0825, 0.598], [0.0835, 0.585], [0.0815, 0.574], [0.078, 0.572]], 32, 'z').translate(0, 0.834, 0), CHROME);
  for (const s of [1, -1]) { L.add(press([[0.08, 0.848, 0.552, 0.0028, 0.0085], [0.091, 0.851, 0.49, 0.0028, 0.008], [xl + 0.0095, ...yz(...eyes[1]), 0.0028, 0.009]].map(([x, ...p]) => [s * x, ...p]), { sub: 3 }), tin); nut(L, [s * 0.082, 0.848, 0.545], s, 0.0085, 0.006); }

  // ---- bars: flat, and back to where the hands are
  for (const s of [1, -1]) { S.add(forged(F, [[rear[1][0], -0.116, 0.0145], [0.714, -0.093, 0.012]], s * 0.032, 0.013), tin); S.add(turn([[0.0115, -0.011], [0.0185, -0.011], [0.0185, 0.011], [0.0115, 0.011]], 14).translate(s * 0.032, 0.942, 0.327), tin); nut(S, [s * 0.032, 0.9535, 0.345], [0, 0.5, 0.87], 0.0065, 0.006); }
  S.add(tube([[-0.358, 0.8875, 0.2255], [-0.25, 0.9125, 0.284], [-0.195, 0.922, 0.303], [-0.12, 0.936, 0.319], [-0.05, 0.942, 0.327], [0, 0.942, 0.327], [0.05, 0.942, 0.327], [0.12, 0.936, 0.319], [0.195, 0.922, 0.303], [0.25, 0.9125, 0.284], [0.358, 0.8875, 0.2255]], 0.0115, 40, 9), CHROME);
  const GA = [0.25, 0.9125, 0.284], GB = [0.358, 0.8875, 0.2255];
  for (const s of [1, -1]) { S.add(tube([[s * 0.244, 0.9139, 0.2873], [s * 0.304, 0.9, 0.2548], [s * 0.361, 0.8868, 0.2239]], (t) => (t > 0.985 ? 0.0125 : t < 0.03 ? 0.019 : 0.0162 + 0.0018 * ((t * 12) % 1)), 36, 8), GRIP); handLever(S, { ...M, steel: CHROME, cast: ALU }, s, GA, GB, [0.15, -0.72, 0.66]); }

  // ---- tank: a drop, with a line round it and an enamel disc
  const tank = dent(loft([[0.299, 0, 0.7155, 0.012, 0.017, 1], [0.29, 0, 0.717, 0.053, 0.057, 0.9], [0.27, 0, 0.7205, 0.081, 0.086, 0.82], [0.235, 0, 0.7265, 0.0985, 0.103, 0.78], [0.185, 0, 0.728, 0.1075, 0.108, 0.78], [0.12, 0, 0.718, 0.11, 0.1, 0.78], [0.04, 0, 0.6985, 0.104, 0.0815, 0.78], [-0.04, 0, 0.669, 0.0855, 0.053, 0.8], [-0.1, 0, 0.6435, 0.058, 0.0285, 0.85], [-0.14, 0, 0.6275, 0.028, 0.0125, 0.95], [-0.154, 0, 0.622, 0.006, 0.004, 1]], { seg: 36, sub: 4 }), number, 0.0016, 10, [[0.1, 0.72, 0.03, 0.05, 0.006]]), ts = new Skin([tank]); K.add(tank, P);
  const ring = spline([[0.715, 0.274], [0.772, 0.258], [0.8, 0.21], [0.787, 0.14], [0.742, 0.045], [0.692, -0.045], [0.661, -0.1], [0.641, -0.106], [0.635, -0.05], [0.637, 0.06], [0.643, 0.17], [0.664, 0.248]], 3, true); ring.push(ring[0]);
  for (const s of [1, -1]) { stripe(K, ts, trim, s, ring, 1); ts.lift = 0; const p = ts.hit(V(s * 0.6, 0.733, 0.2), V(-s, 0, 0)); if (p) { K.add(turn(turned([[0.0001, 0.0042], [0.0295, 0.0036]], s), 24).translate(p.x, 0.733, 0.2), fin(0x1d3a86, 0.34, 0.05, 0.18)); K.add(turn(turned([[0.0295, 0.0036], [0.0305, 0.0048], [0.034, 0.0046], [0.0352, -0.004]], s), 24).translate(p.x, 0.733, 0.2), trim); } }
  K.add(turn([[0.031, -0.012], [0.031, 0.004], [0.034, 0.006], [0.034, 0.016], [0.029, 0.021], [0.0001, 0.023]], 18, 'y').rotateX(-0.1).translate(0, 0.835, 0.175), CHROME);

  // ---- saddle: one broad piece of leather, a hinge under its nose, two rods and two springs under its back
  { const W = [[0, 0.018, 0.722, 0.704], [0.06, 0.027, 0.737, 0.702], [0.16, 0.036, 0.733, 0.694], [0.3, 0.05, 0.728, 0.685], [0.44, 0.078, 0.73, 0.681], [0.58, 0.108, 0.742, 0.68], [0.72, 0.126, 0.754, 0.681], [0.86, 0.126, 0.752, 0.683], [1, 0.116, 0.742, 0.685]], at = (v) => { let i = 0; while (i < W.length - 2 && W[i + 1][0] < v) i++; const t = (v - W[i][0]) / (W[i + 1][0] - W[i][0]), g = (k) => W[clamp(k, 0, W.length - 1)]; return [1, 2, 3].map((j) => crom(g(i - 1)[j], g(i)[j], g(i + 1)[j], g(i + 2)[j], t)); }; // how far back, half as wide, crown, rim
    const f = (o) => (u, t) => { const v = 0.5 - 0.5 * Math.cos(t * Math.PI), [w, top, rim] = at(v), end = Math.sqrt(Math.max(0, 1 - clamp((v - 0.74) / 0.26, 0, 1) ** 2.4)) * Math.sqrt(clamp(v / 0.035, 0, 1)), q = u * 2 - 1, th = Math.sign(q) * (1 - (1 - Math.abs(q)) ** 1.25) * HP, h = (top - rim) * end ** 0.7; return [(w * end - o) * Math.sign(q) * Math.abs(Math.sin(th)) ** 0.86, rim + Math.max(0, h - o) * Math.cos(th) ** 0.55 - 0.005 * end * Math.exp(-((q / 0.16) ** 2)), -0.074 - (0.366 - o) * v]; };
    K.add(dent(sheet(f(0), 24, 26), number + 7, 0.0014, 16), HIDE); K.add(sheet((u, v) => f(0.004)(1 - u, v), 12, 14), X.leather);
    K.add(tube([...[...Array(20)].map((_, i) => f(0)(1, (i + 0.5) / 20)), ...[...Array(20)].map((_, i) => f(0)(0, 1 - (i + 0.5) / 20)), f(0)(1, 0.025)], 0.0036, 72, 5), fin(0x2a1c16, 0.8)); }
  for (const s of [1, -1]) {
    K.add(tube([[s * 0.02, 0.712, -0.1], [s * 0.035, 0.7, -0.2], [s * 0.074, 0.692, -0.34], [s * 0.07, 0.7, -0.405], [0, 0.702, -0.425]], 0.005, 20, 6), steel);
    K.add(rod([s * 0.075, 0.692, -0.352], [s * 0.0865, 0.49, -0.34], 0.0052, 7), tin); coil(K, [s * 0.0885, 0.392, -0.337], [s * 0.0865, 0.489, -0.34], 0.0225, 8, 0.0044, SPRING, { cups: steel }); K.add(rod([s * 0.0895, 0.355, -0.336], [s * 0.0885, 0.4, -0.337], 0.006, 7), steel); K.add(press([[s * 0.02, 0.352, -0.298, 0.004, 0.012], [s * 0.07, 0.352, -0.318, 0.004, 0.012], [s * 0.098, 0.352, -0.336, 0.004, 0.012]], { sub: 2 }), tin); nut(K, [s * 0.0895, 0.347, -0.336], [0, -1, 0], 0.0095, 0.007);
  }
  K.add(forged(I, [[0.61, -0.128, 0.012], [0.7, -0.112, 0.0095]], 0, 0.03), tin); nut(K, [0.015, 0.7, -0.112], 1, 0.0085, 0.006);

  // ---- motor
  K.add(pebble([[0.3, 0.083, 0.1], [0.318, -0.12, 0.066]], [[-0.082, 0.034], [-0.079, 0.014], [-0.07, 0.005], [-0.012, 0], [-0.0118, 0.003], [-0.009, 0.003], [-0.0088, 0], [0.052, 0], [0.066, 0.005], [0.075, 0.014], [0.08, 0.028], [0.082, 0.046]], 44), CASE);
  K.add(pebble([[0.291, 0.03, 0.083], [0.313, -0.126, 0.055]], [[0.06, 0.004], [0.078, 0], [0.0782, 0.0025], [0.0805, 0.0025], [0.0807, 0], [0.09, 0.0015], [0.1005, 0.008], [0.109, 0.02], [0.1145, 0.036], [0.117, 0.052]], 44), CASE);
  for (const [y, z] of [[0.366, 0.052], [0.357, -0.04], [0.361, -0.13], [0.313, -0.172], [0.266, -0.142], [0.226, -0.055], [0.216, 0.04], [0.276, 0.102]]) K.add(turn([[0.0055, -0.004], [0.0055, 0.0035], [0.004, 0.0046], [0.0001, 0.0046]], 7).translate(0.0775, y, z), steel); // cheese-head screws round the cover
  K.add(turn(turned([[0.066, 0.076], [0.066, 0.0885], [0.063, 0.0915], [0.04, 0.0935], [0.026, 0.0935], [0.025, 0.0965], [0.0001, 0.0975]], -1), 30).translate(0, 0.3, 0.083), ALU); for (const a of [0.5, 2.6, 4.7]) K.add(turn(turned([[0.0055, 0.09], [0.0055, 0.0945], [0.0001, 0.0955]], -1), 7).translate(0, 0.3 + Math.sin(a) * 0.053, 0.083 + Math.cos(a) * 0.053), steel); // the magneto's lid
  K.add(tube([[-0.03, 0.402, -0.035], [-0.07, 0.392, -0.02], [-0.0905, 0.375, 0.02], [-0.088, 0.352, 0.05]], 0.0042, 12, 6), RUBBER);
  K.add(loft([[0.35, 0, 0.083, 0.0785, 0.086, 0.8], [0.38, 0, 0.083, 0.0765, 0.079, 0.9], [0.402, 0, 0.083, 0.071, 0.073, 1]], { axis: 'y', seg: 24, sub: 2 }), CASE);
  { const CY = 0.398, n = 10, p = 0.0098, prof = [[0.05, CY - 0.006]]; for (let i = 0; i < n; i++) { const w = 0.0835 + 0.0035 * Math.sin((i / n) * 3.14), y = CY + i * p; prof.push([0.062, y], [w, y + 0.0012], [w, y + 0.0042], [0.062, y + 0.0056]); } K.add(turn(prof, 28, 'y').translate(0, 0, 0.083), IRON);
    const y = CY + n * p; K.add(turn([[0.062, y - 0.002], [0.0855, y], [0.0865, y + 0.0045], [0.084, y + 0.009], [0.07, y + 0.012], [0.0001, y + 0.02]], 28, 'y').translate(0, 0, 0.083), ALU); // the head: fins cast across it at a slant
    for (let i = -5; i <= 5; i++) { const x = i * 0.0142, k = Math.sqrt(1 - (x / 0.0855) ** 2) * 0.081, h = 0.036 - 0.012 * (x / 0.071) ** 2; K.add(place(forged(I, [[y + 0.005, k - 0.004, 0.004], [y + 0.005, 0.004 - k, 0.004], [y + h - 0.012, k - 0.012, 0.011], [y + h - 0.008, 0.012 - k, 0.011]], x, 0.0042, 5), 0, 0, 0.083, 0, -0.42, 0), ALU); }
    K.add(turn([[0.0105, 0], [0.0105, 0.008], [0.0065, 0.009], [0.006, 0.014], [0.0055, 0.034], [0.0001, 0.036]], 8, 'y').rotateX(-0.6).translate(0, y + 0.024, 0.045), fin(0xb9b0a0, 0.4)); K.add(turn([[0.0001, 0.05], [0.0075, 0.047], [0.0085, 0.04], [0.0085, 0.022], [0.0065, 0.018]], 10, 'y').rotateX(-0.6).translate(0, y + 0.024, 0.045), RUBBER); K.add(tube([[0, y + 0.062, 0.019], [-0.004, y + 0.07, 0.002], [-0.03, y + 0.052, -0.03], [-0.04, 0.48, -0.045], [-0.03, 0.402, -0.035]], 0.0034, 20, 5), RUBBER); }
  // carburettor, hose, filter
  K.add(rod([0, 0.437, -0.035], [0, 0.437, 0.03], 0.014, 10), ALU); K.add(turn([[0.0001, -0.062], [0.012, -0.061], [0.0165, -0.056], [0.0165, -0.02], [0.0125, -0.014], [0.0165, -0.01], [0.0185, 0], [0.0165, 0.02], [0.0175, 0.022], [0.0175, 0.032], [0.008, 0.036], [0.006, 0.046], [0.0001, 0.046]], 16, 'y').translate(0, 0.437, -0.052), ALU);
  K.add(tube([[0, 0.437, -0.06], [0, 0.438, -0.095], [0, 0.455, -0.13], [0, 0.468, -0.15]], 0.0175, 12, 11), RUBBER);
  K.add(turn([[0.0001, -0.138], [0.03, -0.139], [0.055, -0.146], [0.067, -0.158], [0.0695, -0.166], [0.0675, -0.172], [0.0675, -0.255], [0.06, -0.264], [0.0001, -0.265]], 28, 'z').translate(0, 0.474, 0), tin); K.add(turn([[0.0675, -0.2], [0.0705, -0.202], [0.0705, -0.216], [0.0675, -0.218]], 28, 'z').translate(0, 0.474, 0), steel);
  // kick lever and gear pedal
  K.add(turn([[0.02, 0.098], [0.02, 0.118], [0.013, 0.122], [0.0001, 0.122]], 14).translate(0, 0.297, -0.169), ALU); K.add(forged(I, [[0.297, -0.169, 0.0155], [0.448, -0.232, 0.0085]], 0.129, 0.0095), CHROME); K.add(rod([0.122, 0.45, -0.233], [0.168, 0.452, -0.234], 0.006, 7), steel); K.add(turn([[0.0001, 0.134], [0.0105, 0.135], [0.0135, 0.138], [0.0135, 0.168], [0.0001, 0.17]], 12).translate(0, 0.451, -0.234), RUBBER);
  K.add(forged(I, [[0.283, -0.158, 0.0135], [0.271, -0.085, 0.017], [0.259, -0.012, 0.0085]], 0.1395, 0.006), CHROME); K.add(turn([[0.0095, 0.138], [0.0095, 0.17], [0.0075, 0.1725], [0.0001, 0.1725]], 10).translate(0, 0.257, -0.008), GRIP); nut(K, [0.1425, 0.283, -0.158], 1, 0.0095, 0.007);
  // chain, on the right, under a pressed guard; it comes out of the back of a lid of its own
  K.add(pebble([[0.312, -0.112, 0.043], [0.312, -0.139, 0.043]], [[-0.056, 0], [-0.0815, 0], [-0.0865, 0.0025], [-0.089, 0.0075], [-0.0895, 0.014]], 28), CASE); K.add(rbox(0.017, 0.058, 0.004, 0.0015, -0.0735, 0.312, -0.181), BLACK); for (const [y, z] of [[0.283, -0.157], [0.283, -0.095]]) K.add(turn(turned([[0.005, 0.086], [0.005, 0.0915], [0.0001, 0.0925]], -1), 7).translate(0, y, z), steel);
  chainRun(K, M, { x: -0.0745, front: [0.312, -0.13, 0.026], back: [...BX, 0.078], sag: 0.008 });
  { const y = (z) => 0.326 + (0.403 - 0.326) * ((-0.112 - z) / 0.568); K.add(sheet((u, v) => { const z = -0.166 - v * 0.494, [x, h] = [[-0.065, -0.004], [-0.065, 0.013], [-0.0655, 0.015], [-0.0835, 0.015], [-0.084, 0.013], [-0.084, -0.006]][Math.round(u * 5)]; return [x, y(z) + h, z]; }, 5, 8), P); K.add(forged(I, [[y(-0.2) + 0.004, -0.2, 0.008], [0.336, -0.142, 0.0075]], -0.0905, 0.004), tin); nut(K, [-0.092, 0.336, -0.142], -1, 0.0085, 0.006); }

  // ---- exhaust: out of the front, down in one bow, under the motor to the right, a long can and a flat tail
  { const can = [[-0.147, 0.216, -0.2], [-0.148, 0.224, -0.4], [-0.149, 0.232, -0.755]], pipe = [[-0.028, 0.408, 0.155], [-0.045, 0.402, 0.19], [-0.062, 0.37, 0.24], [-0.068, 0.3, 0.268], [-0.074, 0.222, 0.245], [-0.084, 0.172, 0.175], [-0.1, 0.162, 0.08], [-0.122, 0.177, -0.03], [-0.142, 0.203, -0.13], [-0.147, 0.216, -0.215]];
    const hot = { ...fin(0x5c4a3c, 0.48, 0.84, 0.5), c: (x, y, z) => mix(mix(0x5a5458, 0x7a5a3a, clamp((0.42 - y) * 8, 0, 1)), 0x3a322c, clamp(noise3(x * 30, y * 26, z * 30) * 1.6 - 0.35, 0, 0.8)) }, soot = { ...fin(0x7f7a72, 0.42, 0.86, 0.42), c: (x, y, z) => mix(mix(0x8b8578, 0x5d4634, clamp((z + 0.42) * 4, 0, 1)), 0x0a0908, sm((-0.66 - z + (noise3(x * 40, y * 40, z * 30) - 0.5) * 0.1) / 0.16)) };
    K.add(tube(pipe, 0.0165, 48, 10), hot); K.add(turn([[0.017, -0.006], [0.027, -0.006], [0.028, 0.002], [0.028, 0.008], [0.02, 0.013]], 14, 'z').translate(-0.03, 0.408, 0.166), cast);
    K.add(tube([[-0.146, 0.213, -0.185], ...can.slice(0, 1), [-0.1472, 0.218, -0.25], can[1], [-0.1485, 0.2285, -0.6], [-0.149, 0.231, -0.72], can[2]], (t) => 0.0168 + 0.0158 * sm(t * 8) * (1 - 0.35 * sm((t - 0.93) * 14)), 40, 14), soot); clampOn(K, pipe, 0.0175, 0.965);
    K.add(loft([[-0.745, -0.149, 0.232, 0.026, 0.026, 1], [-0.79, -0.149, 0.231, 0.017, 0.03, 0.8], [-0.84, -0.149, 0.226, 0.0095, 0.041, 0.6], [-0.9, -0.149, 0.216, 0.006, 0.052, 0.5]], { seg: 20, sub: 2 }), { ...soot, r: 0.8, m: 0.4, rust: 0.2, k: CLS.BRUSHED }); K.add(rbox(0.0075, 0.092, 0.002, 0.0005, -0.149, 0.216, -0.9005), BLACK);
    K.add(rod([-0.1, 0.27, -0.44], [-0.147, 0.25, -0.44], 0.006, 7), steel); K.add(rod([-0.106, 0.3, -0.665], [-0.148, 0.256, -0.7], 0.006, 7), steel); }

  // ---- footrests, brown rubber; the pedal of the back brake on the right
  for (const s of [1, -1]) { K.add(forged(I, [[0.226, -0.25, 0.0165], [0.297, -0.24, 0.0155]], s * 0.115, 0.009), tin); nut(K, [s * 0.1195, 0.226, -0.25], s, 0.011, 0.008); K.add(rod([s * 0.11, 0.297, -0.24], [s * 0.145, 0.297, -0.24], 0.0095, 9), steel); { const n = 9, p = [[0.0095, 0.131], [0.0175, 0.132]]; for (let i = 0; i < n; i++) { const x = 0.135 + i * 0.0125; p.push([0.0185, x], [0.0185, x + 0.0075], [0.0158, x + 0.009], [0.0158, x + 0.011]); } p.push([0.0195, 0.248], [0.0195, 0.253], [0.016, 0.2565], [0.0001, 0.2575]); K.add(turn(turned(p, s), 12).translate(0, 0.297, -0.24), BROWN); } }
  { const x = -0.129; K.add(rod([-0.128, 0.256, -0.205], [0.07, 0.256, -0.205].map((v, i) => (i === 0 ? 0.07 : v)), 0.0075, 8), steel); K.add(tube([[x, 0.256, -0.205], [x - 0.014, 0.263, -0.15], [-0.175, 0.29, -0.1], [-0.2, 0.3, -0.083]], 0.007, 14, 7), steel); K.add(rbox(0.05, 0.01, 0.034, 0.004, -0.205, 0.306, -0.08, -0.15), RUBBER);
    K.add(forged(I, [[0.256, -0.205, 0.011], [0.214, -0.212, 0.0075]], 0.0665, 0.006), steel); K.add(rod([0.0665, 0.214, -0.212], [0.0665, 0.262, -0.648], 0.0032, 6), CHROME); }
  // the stand, folded up under the rails
  K.add(tube([[0.062, 0.166, -0.09], [0.07, 0.158, -0.13], [0.09, 0.165, -0.22], [0.098, 0.178, -0.29], [0.115, 0.182, -0.305]], 0.0085, 18, 7), tin); K.add(tube([[-0.062, 0.166, -0.09], [-0.07, 0.158, -0.13], [-0.09, 0.165, -0.22], [-0.098, 0.178, -0.29], [-0.115, 0.182, -0.305]], 0.0085, 18, 7), tin); for (const s of [1, -1]) K.add(rbox(0.03, 0.009, 0.034, 0.003, s * 0.118, 0.182, -0.31, -0.3), tin); K.add(rod([-0.0885, 0.164, -0.215], [0.0885, 0.164, -0.215], 0.006, 7), tin); K.add(rod([-0.066, 0.168, -0.09], [0.066, 0.168, -0.09], 0.0095, 8), steel);

  // ---- lamp and plate behind
  K.add(turn([[0.024, -0.02], [0.0275, -0.004], [0.0275, 0.016], [0.0245, 0.021]], 16, 'z').rotateY(Math.PI).rotateX(0.25).translate(0, 0.528, -0.997), tin); K.add(turn([[0.0001, 0.03], [0.013, 0.028], [0.0245, 0.019]], 16, 'z').rotateY(Math.PI).rotateX(0.25).translate(0, 0.528, -0.997), M.tail);
  K.add(rbox(0.142, 0.142, 0.004, 0.0015, 0, 0.372, -1.0545, 0.26), PLATE); for (const s of [1, -1]) nut(K, [s * 0.05, 0.431, -1.041], [0, 0.26, -0.96], 0.006, 0.004);
  const nm = numberMat(number), mid = [AX[0] + Math.cos(0.07) * 0.4225, AX[1] + Math.sin(0.07) * 0.4225]; for (const m of [decals(R.low, nm, 0.072, [[0.0034, ...mid, 0, HP, 0.07], [-0.0034, ...mid, 0, -HP, -0.07]]), decals(grp, nm, 0.11, [[0, 0.3705, -1.0578, -0.26, Math.PI]])]) m.userData.far = new THREE.PlaneGeometry(1e-3, 1e-3).translate(0, 0.45, 0); // black plates: from far away there is no number to see

  // ---- cables
  { const cam = [0, 0.046], end = [0.058, 0.058], x = 0.0685, stop = [0.15, 0.03]; L.add(rod(F(0.05, ...cam), F(x + 0.006, ...cam), 0.0075, 8), steel); L.add(forged(F, [[...cam, 0.0115], [...end, 0.0062]], x, 0.0055), steel); nut(L, F(x + 0.0025, ...cam), 1, 0.009, 0.006); wireTo(L, F(x, ...stop), F(x, ...end)); L.add(rbox(0.026, 0.014, 0.016, 0.003, ...F(0.075, ...stop), -G.rake), tin);
    bowden(R, 'S', M, [[-0.216, 0.898, 0.318], [-0.19, 0.905, 0.35], [-0.1, 0.918, 0.395], [0.02, 0.918, 0.418], [0.095, 0.88, 0.45], F(0.116, 0.5, 0.0), F(0.1, 0.36, 0.014), F(0.088, 0.26, 0.022), F(x, stop[0] + 0.01, stop[1])], { kind: 'rise', seg: 30, w: (t, p) => 1 - sm((F.along(p.y, p.z) - 0.4) / 0.17) }); }
  bowden(R, 'K', M, [[0.216, 0.898, 0.318], [0.18, 0.89, 0.345], [0.1, 0.83, 0.365], [0.05, 0.735, 0.345], [0.042, 0.64, 0.27], [0.05, 0.604, 0.15], [0.056, 0.596, 0.0], [0.06, 0.555, -0.075], [0.059, 0.47, -0.092], [0.058, 0.44, -0.09]], { seg: 30, kind: 'turn', w: (t) => 1 - sm(t / 0.42) }); pullArm(K, M, 0.058, [0.395, -0.15], [0.41, -0.115], [0.432, -0.09], [0.058, 0.38, -0.09]);
  bowden(R, 'K', M, [[-0.252, 0.893, 0.268], [-0.24, 0.875, 0.29], [-0.16, 0.84, 0.345], [-0.075, 0.775, 0.36], [-0.045, 0.7, 0.335], [-0.04, 0.61, 0.25], [-0.03, 0.592, 0.08], [-0.006, 0.57, -0.035], [0, 0.488, -0.052]], { seg: 30, kind: 'turn', w: (t) => 1 - sm(t / 0.42) });
}

// brakes: 1 a finned band round the front drum and a scoop on its plate, 2 a second drum beside it and the back one done the same, 3 holes, brake fluid instead of wire
function strokeBrakes(K, lvl, what) {
  const G = BIKE.rig, front = what.startsWith('front'), F = T.onFork(G), steel = fin(0x6d6a64, 0.45, 0.85, 0.45), BAND = { ...fin(0x77736b, 0.46, 0.86, 0.4), c: (x, y, z) => mix(0x7d7970, 0x3a332c, clamp((0.0835 - Math.hypot(y, z)) * 70, 0, 0.75)) };
  if (what.endsWith('wheel')) { // turns with it: axle at the origin
    if (!front && lvl < 2) return; const R = 0.081 + lvl * 0.004;
    const band = (s) => { const p = [[0.069, 0.0105]], n = 4, w = 0.0056; for (let i = 0; i < n; i++) p.push([0.072, 0.0105 + i * w], [R, 0.0112 + i * w], [R, 0.0136 + i * w], [0.072, 0.0143 + i * w]); K.add(turn(turned(p, s), 36), BAND); };
    band(1); if (front && lvl >= 2) { band(-1); K.add(turn(turned([[0.03, 0.0], [0.058, 0.006], [0.0685, 0.009], [0.0705, 0.013], [0.0705, 0.032], [0.066, 0.035]], -1), 34), DRUM); }
    if (lvl >= 3) for (const s of front ? [1, -1] : [1]) for (let i = 0; i < 10; i++) { const a = i * 0.6283; K.add(turn(turned([[0.0001, 0.0004], [0.0048, 0.0004]], -s), 7).rotateX(0).translate(-s * -0.0085, Math.sin(a) * 0.0635, Math.cos(a) * 0.0635), BLACK); }
    return;
  }
  const o = front ? [G.rf, G.wf] : [G.rr, G.wr];
  for (const s of front ? (lvl >= 2 ? [1, -1] : [1]) : [1]) { if (!front && lvl < 2) break;
    const put = (g, f, t) => K.add(hand(place(g, 0, ...o, t), s), f), t = front ? 0.95 : 0.8;
    if (s < 0) { K.add(turn(turned([[0.0665, 0.036], [0.0725, 0.037], [0.0725, 0.041], [0.066, 0.0435], [0.03, 0.0475], [0.022, 0.053], [0.015, 0.054], [0.015, 0.0835]], -1), 34).translate(0, ...o), DRUM); // the plate of the second drum, its arm, and a wire over from the first
      const at = (a, b, x = 0.0685) => F(-x, a, b); K.add(rod(at(0, 0.046, 0.045), at(0, 0.046, 0.0745), 0.0075, 8), steel); K.add(T.forged(F, [[0, 0.046, 0.0115], [0.058, 0.058, 0.0062]], -0.0685, 0.0055), steel); T.nut(K, at(0, 0.046, 0.071), -1, 0.009, 0.006); K.add(rbox(0.026, 0.014, 0.016, 0.003, ...at(0.15, 0.03, 0.075), -G.rake), steel); T.wireTo(K, at(0.15, 0.03), at(0.058, 0.058));
      T.bowden({ L: K }, 'L', { rubber: RUBBER }, [at(0.16, 0.03), at(0.26, 0.022, 0.078), at(0.355, 0.016, 0.077), F(-0.04, 0.4, 0.02), F(0.04, 0.4, 0.02), F(0.077, 0.355, 0.0)], { seg: 30 }); }
    put(loft([[0.03, 0.05, 0, 0.004, 0.02, 0.6], [0.05, 0.0515, 0.002, 0.008, 0.022, 0.55], [0.0685, 0.0525, 0.007, 0.0095, 0.021, 0.5]], { axis: 'y', seg: 14, sub: 2 }), ALU, t); put(turn([[0.0001, 0], [1, 0]], 12, 'y').scale(0.0072, 1, 0.0172).translate(0.0525, 0.069, 0.007), BLACK, t);
    if (lvl >= 3) { put(turn([[0.0001, -0.02], [0.0095, -0.02], [0.0105, -0.015], [0.0105, 0.016], [0.007, 0.02], [0.0001, 0.021]], 12, 'z').translate(0.054, -0.05, 0), steel, 0.35); K.add(front ? tube([F(s * 0.055, -0.04, -0.028), F(s * 0.068, 0.03, -0.044), F(s * 0.074, 0.15, -0.046), F(s * 0.074, 0.33, -0.056), F(s * 0.05, 0.382, -0.05)], 0.0042, 20, 6) : tube([[0.055, 0.29, -0.647], [0.074, 0.275, -0.6], [0.082, 0.262, -0.5], [0.077, 0.228, -0.32], [0.068, 0.226, -0.24]], 0.0042, 18, 6), fin(0x77746c, 0.4, 0.85, 0.2)); }
  }
}
// motor: 1 the second port of the barrel gets a pipe of its own, swelling and drawn in again as two-strokes like it; 2 a small compressor on a belt from the crank; 3 a bigger head with fins right round, and two short trumpets
function strokeKit(K, lvl) {
  const hot = { ...fin(0x5f4534, 0.48, 0.85, 0.6), c: (x, y, z) => mix(0x6a4a34, 0x3c3a42, clamp(noise3(x * 26, y * 26, z * 22) * 1.8 - 0.45, 0, 0.85)) }, steel = fin(0x6d6a64, 0.45, 0.85, 0.45);
  if (lvl >= 1) { const p = [[0.028, 0.408, 0.155], [0.045, 0.402, 0.19], [0.062, 0.37, 0.24], [0.068, 0.3, 0.268], [0.074, 0.222, 0.245], [0.084, 0.174, 0.175], [0.102, 0.166, 0.08], [0.128, 0.186, -0.03], [0.146, 0.212, -0.13], [0.152, 0.226, -0.24], [0.155, 0.243, -0.4], [0.155, 0.268, -0.58], [0.153, 0.29, -0.74], [0.152, 0.302, -0.83]], R = [[0, 0.0155], [0.5, 0.0165], [0.62, 0.0245], [0.7, 0.0335], [0.8, 0.0335], [0.905, 0.0125], [1, 0.0125]], rad = (t) => { let i = 0; while (i < R.length - 2 && R[i + 1][0] < t) i++; return R[i][1] + (R[i + 1][1] - R[i][1]) * clamp((t - R[i][0]) / (R[i + 1][0] - R[i][0]), 0, 1); };
    K.add(tube(p, rad, 60, 12), hot); const C = new THREE.CatmullRomCurve3(p.map((q) => V(...q))); for (const t of [0.5, 0.62, 0.7, 0.8, 0.905]) { const c = C.getPointAt(t), d = C.getTangentAt(t).multiplyScalar(0.0022), q = c.clone().add(d); c.sub(d); K.add(tube([c.toArray(), q.toArray()], rad(t) + 0.0016, 1, 12), X.weld); }
    K.add(turn([[0.017, -0.006], [0.027, -0.006], [0.028, 0.002], [0.028, 0.008], [0.02, 0.013]], 14, 'z').translate(0.03, 0.408, 0.166), steel); K.add(turn([[0.0001, 0.0008], [0.0102, 0.0008]], 10, 'z').rotateY(Math.PI).rotateX(0.13).translate(0.152, 0.302, -0.8295), BLACK); K.add(rod([0.1, 0.268, -0.46], [0.148, 0.262, -0.46], 0.006, 7), steel); K.add(rod([0.108, 0.3, -0.71], [0.152, 0.287, -0.72], 0.006, 7), steel); }
  if (lvl >= 2) { const x = -0.136, y = 0.448, z = 0.082, body = [[0.0001, 0.071], [0.03, 0.07], [0.04, 0.064]]; for (let i = 0; i < 6; i++) { const h = 0.05 - i * 0.02; body.push([0.04, h + 0.008], [0.0455, h + 0.006], [0.0455, h + 0.001], [0.04, h - 0.001]); } body.push([0.04, -0.064], [0.03, -0.07], [0.0001, -0.071]);
    K.add(turn(body, 22, 'z').translate(x, y, z), ALU); for (const q of [-0.045, 0.045]) K.add(T.forged(I, [[y - 0.012, z + q, 0.014], [0.36, z + q * 0.9, 0.012]], x + 0.034, 0.012), steel); K.add(T.forged(I, [[y + 0.03, z, 0.013], [0.512, z - 0.012, 0.011]], x + 0.03, 0.05), steel);
    const wheelAt = (yy, zz, r) => { K.add(turn(turned([[0.0001, 0.186], [0.009, 0.186], [0.009, 0.183], [r - 0.004, 0.1815], [r + 0.003, 0.183], [r + 0.003, 0.181], [r, 0.179], [r, 0.169], [r + 0.003, 0.167], [r + 0.003, 0.165], [0.008, 0.165], [0.008, 0.094]], -1), 20).translate(0, yy, zz), steel); }; wheelAt(0.3, 0.083, 0.03); wheelAt(y, z, 0.021); // a belt from the crank
    { const b = [], c = [0.3, 0.083, 0.0316], d = [y, z, 0.0226], q = Math.asin((c[2] - d[2]) / (d[0] - c[0])); for (let i = 0; i <= 8; i++) { const a = Math.PI + q + ((Math.PI - 2 * q) * -i) / 8 * -1; b.push([c[0] + Math.sin(a) * c[2] , c[1] + Math.cos(a) * c[2]]); } for (let i = 0; i <= 8; i++) { const a = 2 * Math.PI - q + ((Math.PI + 2 * q) * i) / 8; b.push([d[0] + Math.sin(a) * d[2], d[1] + Math.cos(a) * d[2]]); } b.push(b[0]); K.add(sheet((u, v) => { const t = v * (b.length - 1), i = Math.min(b.length - 2, Math.floor(t)), f = t - i; return [-0.1685 - u * 0.011, b[i][0] + (b[i + 1][0] - b[i][0]) * f, b[i][1] + (b[i + 1][1] - b[i][1]) * f]; }, 1, b.length - 1), RUBBER); }
    K.add(tube([[x, y, z - 0.068], [x + 0.002, y, z - 0.105], [x + 0.03, y - 0.002, z - 0.155], [-0.05, 0.442, -0.095], [-0.006, 0.44, -0.1]], 0.0155, 20, 10), RUBBER); if (lvl < 3) K.add(turn([[0.0155, 0.068], [0.0165, 0.085], [0.0215, 0.098], [0.031, 0.108], [0.0315, 0.11], [0.029, 0.11], [0.019, 0.1], [0.013, 0.085]], 18, 'z').translate(x, y, z), BRASS); }
  if (lvl >= 3) { const y0 = 0.4965, pr = [[0.06, y0]]; for (let i = 0; i < 6; i++) { const w = 0.1 - 0.0011 * i * i, y = y0 + i * 0.0108; pr.push([0.062, y], [w, y + 0.0012], [w, y + 0.0044], [0.062, y + 0.0058]); } pr.push([0.055, y0 + 0.066], [0.024, y0 + 0.07], [0.0001, y0 + 0.07]); K.add(turn(pr, 30, 'y').translate(0, 0, 0.083), { ...fin(0x7a4a30, 0.42, 0.88, 0.42), c: (x, y, z) => mix(0x8a5434, 0x3a2c26, clamp(noise3(x * 34, y * 30, z * 34) * 2 - 0.6, 0, 0.85)) }); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; T.nut(K, [Math.cos(a) * 0.042, y0 + 0.066, 0.083 + Math.sin(a) * 0.042], [0, 1, 0], 0.0095, 0.012); }
    K.add(turn([[0.0105, 0], [0.0105, 0.008], [0.006, 0.01], [0.0055, 0.022], [0.0085, 0.022], [0.0085, 0.04], [0.0001, 0.042]], 8, 'y').translate(0, y0 + 0.068, 0.083), RUBBER); K.add(tube([[0, y0 + 0.1, 0.083], [-0.01, y0 + 0.106, 0.05], [-0.035, y0 + 0.07, -0.015], [-0.042, 0.5, -0.045], [-0.04, 0.45, -0.045]], 0.0036, 18, 5), RUBBER);
    for (const s of [1, -1]) K.add(turn([[0.0125, 0.066], [0.013, 0.1], [0.018, 0.116], [0.0265, 0.128], [0.027, 0.13], [0.0245, 0.13], [0.0155, 0.118], [0.0105, 0.1]], 16, 'z').translate(-0.136 + s * 0.017, 0.448 + s * 0.022, 0.082), BRASS); }
}
// low blocks, worn round: a row in the middle that steps from side to side and one on each shoulder. t: a new tyre brings its own
const blocks = (K, r, w) => { const n = 34; for (let i = 0; i < n; i++) for (const [a, o, l, b] of [[i % 2 ? 0.2 : -0.2, 0, 0.034, 0.27], [0.72, i % 2 ? 0.5 : 0.42, 0.027, 0.2], [-0.72, i % 2 ? 0.5 : 0.42, 0.027, 0.2]]) { const g = new THREE.BoxGeometry(w * b, 0.008, l); place(g, ((w / 2) * Math.sin(a)) / 0.9, r - 0.05 + 0.05 * Math.cos(a) - 0.0008, 0, 0, 0, -a * 1.05); K.add(place(g, 0, 0, 0, ((i + o) / n) * 6.28319), RUBBER); } };

export function strokeBike(tools) {
  T = tools; const { raked, wire } = T, rake = 0.445, wf = 0.72, r = 0.325;
  const wheel = (mat, M, w) => wire(mat, M, r, w, { discs: 0, rim: M.gilt ? M.paint : RIM, wall: 0.058, hub: M.cast, spoke: SPOKE, lace: 36, slick: true, slim: true, grain: CLS.RUBBER, rubber: [0x262420, 0x1b1a18, 0x24221f], core: (K, M, opt) => { if (!opt.tread) blocks(K, r, w); K.add(turn([[0.03, 0.0], [0.058, 0.006], [0.0685, 0.009], [0.0705, 0.013], [0.0705, 0.032], [0.068, 0.035], [0.064, 0.035]], 34), DRUM); } });
  BIKE = {
    rig: { ...raked({ wf, wr: -0.68, rf: r, rr: r, rake, armP: [0, 0.41, -0.22], sag: 0.02, maxF: 0.06, maxR: 0.014, maxSteer: 0.5 }), pivot: V(0, 0.9, wf - (0.9 - r) * Math.tan(rake) - 0.115 / Math.cos(rake)) }, build: buildStroke, tail: [0, 0.528, -1.03], whip: { x: 0.0865, y: 0.703, z: -0.72 }, rack: [0.78, -0.785, [0.0865, 0.706, -0.665]], discs: [0.06, 0.06, 0.9], brakes: strokeBrakes,
    wheels: (mat, M) => [wheel(mat, M, 0.086), wheel(mat, M, 0.092)], engine: strokeKit, lamps: [[0, 0.834, 0.6]], room: 1.02,
  };
  return { stroke: BIKE };
}
