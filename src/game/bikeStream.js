import * as THREE from 'three';
import { fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { S as X, cut, thick, dent, noise3, clampOn } from './scrap.js';
import { decals, oneDecal, numberMat, HP } from './bikeParts.js';
import { give } from './give.js';

// ---------------------------------------------------------------------------
// The streamliner (style 'akira', CYCLONE 2019). Pressed steel from wheel to wheel,
// the way a few people built them around 1930: one skin that is front mudguard,
// bonnet, side panels and tail at once, and no frame tube to be seen. The front wheel
// does not hang in a fork. Two bright tubes stand beside it, from under the mudguard
// down into the tongues of the side panels; the axle slides on them, and the wheel
// steers on a pin inside its own hub, where the motor that drives it sits as well.
// The rest of customs.js applies: +z forward, x left, y up, metres; its tools come in
// through `streamBikes`.
// ---------------------------------------------------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, I = (x, a, b) => [x, a, b];
// a colour between two; asked for every corner of the skin, so without a detour through real light
const mix = (a, b, t) => { let o = 0; for (let k = 16; k >= 0; k -= 8) { const p = (a >> k) & 255, q = (b >> k) & 255; o |= Math.round(Math.sqrt(p * p + (q * q - p * p) * t)) << k; } return o; };
let T = null, light = false; // coil, forged, nut ... from customs.js; light: somebody else's machine, never looked at from arm's length

const NICKEL = { ...fin(0x9d978a, 0.27, 0.95, 0.07), c: (x, y, z) => mix(0xa8a192, 0x5c5143, clamp(noise3(x * 50 + 3, y * 46, z * 50) * 2.3 - 1.15, 0, 0.75)) }, DULL = fin(0x7d786d, 0.46, 0.88, 0.42), ALU = fin(0x86837a, 0.48, 0.86, 0.34), ENAMEL = fin(0x0d0e10, 0.36, 0.2, 0.05), IRON = fin(0x2f2c29, 0.62, 0.6, 0.5), BLACK = fin(0x060505, 1), BRASS = fin(0x8a6a30, 0.38, 0.9, 0.3), UNDER = fin(0x1b1916, 0.95, 0, 0.35), GRIP = fin(0x4a3524, 0.9), HOT = fin(0x5a4636, 0.5, 0.85, 0.7), SOOT = { ...fin(0x8a8478, 0.42, 0.88, 0.3), c: (x, y, z) => mix(mix(0x97907f, 0x5f5242, noise3(x * 60, y * 60, z * 30)), 0x1d1814, clamp((-0.68 - z) * 7 + noise3(x * 40, y * 40, z * 40) * 0.5 - 0.3, 0, 0.85)) };
const RUBBER = [0x4a4133, 0x453d30, 0x2a2620], TREAD = 0x5d5241;

// smooth line through points [t, ...values], t rising
function flow(P) {
  const n = P.length, D = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; return p.map((v, k) => (k ? (b[k] - a[k]) / (b[0] - a[0]) : 0)); });
  return (t) => { let i = 0; while (i < n - 2 && t > P[i + 1][0]) i++; const p = P[i], q = P[i + 1], h = q[0] - p[0], u = clamp((t - p[0]) / h, 0, 1), a = u * u * (3 - 2 * u), b = u * (1 - u) * (1 - u) * h, c = u * u * (u - 1) * h, o = []; for (let k = 1; k < p.length; k++) o.push(p[k] + (q[k] - p[k]) * a + D[i][k] * b + D[i + 1][k] * c); return o; };
}
const WF = 0.8, WR = -0.8, RW = 0.375;

// ---- the skin ---------------------------------------------------------------------
// Half sections, middle line to lower edge: [z, y of the middle, z, y of the edge, half width, how square]. UPPER: bonnet and front
// mudguard, from behind the saddle to the lip; TAIL: the back mudguard, from where it grows out of the bonnet to its own lip
const UPPER = [[-0.45, 0.610, -0.45, 0.4655, 0.140, 0.8], [-0.30, 0.650, -0.30, 0.491, 0.145, 0.8], [-0.145, 0.695, -0.145, 0.517, 0.1475, 0.8], [0, 0.737, 0, 0.542, 0.1485, 0.8], [0.155, 0.777, 0.155, 0.568, 0.149, 0.8], [0.28, 0.803, 0.28, 0.5896, 0.149, 0.8], [0.40, 0.829, 0.395, 0.6095, 0.149, 0.8], [0.51, 0.856, 0.47, 0.628, 0.149, 0.82], [0.61, 0.877, 0.545, 0.700, 0.149, 0.84], [0.70, 0.887, 0.645, 0.752, 0.149, 0.86], [0.79, 0.888, 0.75, 0.773, 0.148, 0.88], [0.885, 0.876, 0.845, 0.782, 0.144, 0.9], [0.985, 0.837, 0.945, 0.766, 0.134, 0.92], [1.075, 0.764, 1.045, 0.716, 0.116, 0.94], [1.135, 0.702, 1.112, 0.665, 0.1, 0.95], [1.165, 0.666, 1.147, 0.642, 0.086, 0.95], [1.181, 0.645, 1.174, 0.632, 0.052, 0.95]];
const TAIL = [[-0.425, 0.6215, -0.436, 0.4715, 0.1425, 0.8], [-0.468, 0.664, -0.52, 0.458, 0.1365, 0.8], [-0.53, 0.72, -0.595, 0.449, 0.1225, 0.82], [-0.635, 0.772, -0.655, 0.54, 0.109, 0.84], [-0.738, 0.803, -0.728, 0.625, 0.102, 0.86], [-0.856, 0.81, -0.83, 0.683, 0.097, 0.88], [-0.973, 0.789, -0.93, 0.7, 0.094, 0.9], [-1.055, 0.754, -0.998, 0.686, 0.092, 0.9], [-1.143, 0.694, -1.084, 0.643, 0.09, 0.92], [-1.225, 0.613, -1.167, 0.578, 0.086, 0.94], [-1.274, 0.538, -1.238, 0.511, 0.084, 0.94], [-1.297, 0.503, -1.283, 0.489, 0.05, 0.95]];
const upper = flow(UPPER.map((r, i) => [i, ...r])), tail = flow(TAIL.map((r, i) => [i, ...r])), NU = UPPER.length - 1, NT = TAIL.length - 1;
const sect = ([cz, cy, ez, ey, w, e], u, grow = 0) => { const a = Math.min(1, Math.abs(u)) * HP, c = Math.max(0, Math.cos(a)), k = 1 - c ** e, s = Math.sin(a) ** e, d = grow ? Math.hypot(c, Math.sin(a)) : 1; return [Math.sign(u) * (w * s + (grow * Math.sin(a)) / d), cy + (ey - cy) * k + (grow * c) / d, cz + (ez - cz) * k]; };
const normal = (f, q, u) => { const h = 0.02, a = V(...f(q + h, u)).sub(V(...f(q - h, u))), b = V(...f(q, Math.min(1, u + h))).sub(V(...f(q, Math.max(-1, u - h)))), n = a.cross(b).normalize(); return n.y < 0 || (Math.abs(n.y) < 0.05 && n.x * u < 0) ? n.negate() : n; };
const top = (q, u) => sect(upper(q), u), back = (q, u) => sect(tail(q), u);
const whereZ = (f, n, z, u) => { let a = 0, b = n; const up = f(n, u)[2] > f(0, u)[2]; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (f(m, u)[2] < z === up) a = m; else b = m; } return (a + b) / 2; }; // which section passes z there

// The side. BELOW: its lower edge; the upper one is the line of the bright strip. WIDE: half its width. In front it ends at the wheel, in a round
// opening that is a little deeper than it is high: MOUTH, how far from the axle by the angle over the level, looking back
const strip1 = (z) => 0.5419 + 0.1702 * z, strip2 = (z) => 0.449 + 0.1327 * z;
const below = flow([[-0.875, 0.27], [-0.82, 0.249], [-0.68, 0.232], [-0.43, 0.207], [-0.27, 0.199], [0.0, 0.172], [0.2, 0.155], [0.44, 0.139], [0.6, 0.152], [0.79, 0.187]]), wide = flow([[-0.45, 0.14], [-0.3, 0.145], [-0.145, 0.1475], [0, 0.1485], [0.155, 0.149], [0.79, 0.148]]);
const mouth = flow([[-26, 0.278], [-13.3, 0.342], [-2, 0.382], [8.2, 0.408], [16.4, 0.42], [25.8, 0.421], [37.4, 0.415], [51.8, 0.412], [70, 0.41]].map(([a, r]) => [a * 0.0174533, r])), rim = (y, z) => Math.hypot(y - RW, z - WF) - mouth(Math.atan2(y - RW, WF - z))[0];
const lowLip = flow([[0.425, 0.3515], [0.44, 0.331], [0.467, 0.297], [0.505, 0.271], [0.55, 0.254], [0.60, 0.246], [0.655, 0.2435], [0.72, 0.252], [0.79, 0.269]]); // upper edge of the tongue
const side = (z, y) => { const b = below(z)[0], h = strip1(z) - b, v = clamp((y - b) / h, 0, 1); return wide(z)[0] + 0.0035 * Math.sin(v * 3.14159) - 0.011 * (1 - sm((y - b) / 0.075)); };
// the arm of the tail beside the wheel, a box of its own riveted over the end of the panel
const armTop = flow([[-0.88, 0.408], [-0.82, 0.421], [-0.75, 0.428], [-0.6, 0.445], [-0.52, 0.456], [-0.435, 0.4695]]), armX = flow([[-0.88, 0.108], [-0.8, 0.1095], [-0.7, 0.114], [-0.6, 0.1225], [-0.52, 0.1355], [-0.435, 0.1445]]), SEAM = -0.436;
const flank = (z, y) => (z > SEAM ? side(z, y) : armX(z)[0] - 0.006 * (1 - sm((y - below(z)[0]) / 0.05)));

const out = (g, s) => { const N = g.attributes.normal, x = g.index.array; let o = 0; for (let k = 0; k < N.count; k++) o += N.getX(k) * s; if (o < 0) { for (let k = 0; k < x.length; k += 3) { const t = x[k]; x[k] = x[k + 1]; x[k + 1] = t; } g.computeVertexNormals(); } return g; };
const up = (g) => { const N = g.attributes.normal, x = g.index.array; let o = 0; for (let k = 0; k < N.count; k++) o += N.getY(k); if (o < 0) { for (let k = 0; k < x.length; k += 3) { const t = x[k]; x[k] = x[k + 1]; x[k + 1] = t; } g.computeVertexNormals(); } return g; };
// many small round things in one go: [place, which way it looks, radius, height]; no height: a hole
function dots(K, list, f, n = 6) {
  const P = [], ix = [], a = V(), b = V(), d = V();
  for (const [p, nr, r, h = 0] of list) { d.set(...nr).normalize(); a.set(0, 1, 0); if (Math.abs(d.y) > 0.9) a.set(0, 0, 1); a.cross(d).normalize(); b.crossVectors(d, a); const o = P.length / 3, ring = (q, e) => { for (let i = 0; i < n; i++) { const t = (i / n) * 6.2832, c = Math.cos(t) * q, s = Math.sin(t) * q; P.push(p[0] + a.x * c + b.x * s + d.x * e, p[1] + a.y * c + b.y * s + d.y * e, p[2] + a.z * c + b.z * s + d.z * e); } };
    if (h) { ring(r, -0.0006); ring(r * 0.62, h); for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(o + i, o + j, o + n + i, o + j, o + n + j, o + n + i); } for (let i = 1; i + 1 < n; i++) ix.push(o + n, o + n + i, o + n + i + 1); } else { ring(r, 0.0012); for (let i = 1; i + 1 < n; i++) ix.push(o, o + i, o + i + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); K.add(g, f);
}
// one pressed louvre on the side s: [z, y] of its two ends, how wide it is and how far it stands off; open towards the front, to scoop up air
function louvre(K, s, [z0, y0], [z1, y1], w, h, f) {
  const l = Math.hypot(z1 - z0, y1 - y0), uz = (z1 - z0) / l, uy = (y1 - y0) / l, nz = -uy, ny = uz, at = (t, q, k) => { const z = z0 + (z1 - z0) * t + nz * (q - 0.5) * w, y = y0 + (y1 - y0) * t + ny * (q - 0.5) * w; return [s * (flank(z, y) + 0.0006 + k * h * Math.min(1, Math.sin(t * 3.14159) * 5)), y, z]; }, n = light ? 4 : 7;
  K.add(out(sheet((u, v) => at(u, v, v ** 0.75), n, 3), s), f); K.add(sheet((u, v) => { const t = 0.02 + u * 0.96, p = at(t, 1.02, v); return p; }, n, 1), BLACK);
}
// what the paint has been through: bleached where the sun gets at it, grey with oil round the louvres, brown along the bottom
const rich = (c, k) => { const q = [16, 8, 0].map((b) => (c >> b) & 255), L = q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11; return q.reduce((o, v) => (o << 8) | clamp(Math.round((L + (v - L) * k) * 0.88), 0, 255), 0); }; // the same paint, less faded: this skin was looked after
const tired = (P, M) => { if (M.gilt) return P; const C = rich(P.c, 1.38); return { ...P, p: 0.4, rust: 0.08, r: 0.34, c: (x, y, z) => { const n = noise3(x * 7 + 4, y * 7, z * 7), m = noise3(x * 26, y * 26, z * 26 + 9); let c = mix(C, 0xd2ccb4, clamp((y - 0.56) * 0.5, 0, 0.09) * (0.45 + 0.9 * n)); const f = Math.max(0, 1 - Math.abs(y - (0.33 + z * 0.02)) / 0.13) * sm((0.46 - z) * 9) * sm((z + 0.62) * 7); c = mix(c, 0x1c1712, f * clamp(n * 0.75 + m * 0.45 - 0.36, 0, 0.42)); return mix(c, 0x3b2d20, clamp((0.2 - y) * 5 + m * 0.5 - 0.35, 0, 0.4)); } }; };

const thinly = (P) => ({ ...P, p: P.p ? 0.26 : 0 });

function skin(K, P, number) {
  const Pt = thinly(P);
  const nq = (n) => (light ? Math.round(n * 0.7) : n), Q = 3.94; // Q: the section where the hinged part of the bonnet begins, under the strap
  const front = dent(sheet((u, v) => top(Q - 0.03 + (NU - Q + 0.03) * v, u * 2 - 1), nq(30), nq(48)), number, 0.0012, 7, [[0.1, 0.84, 0.96, 0.05, 0.006], [-0.09, 0.86, 0.62, 0.06, 0.007], [0.05, 0.7, 1.12, 0.035, 0.005]]); K.add(thick(up(front), 0.0035, true), P);
  const lid = dent(sheet((u, v) => { const p = sect(upper((Q + 0.02) * v), (u * 2 - 1) * 0.975, 0.0035); return p; }, nq(30), nq(20)), number + 1, 0.001, 8, [[-0.12, 0.7, -0.1, 0.05, 0.007]]); K.add(thick(up(lid), 0.003, true), P);
  // underneath: a dark arch over each wheel, so that nobody looks into the body
  const arch = (cz, a0, a1, r, hw, n) => sheet((u, v) => { const a = a0 + (a1 - a0) * v, q = r(a); return [(u * 2 - 1) * hw(a), RW + Math.sin(a) * q, cz - Math.cos(a) * q]; }, 6, n);
  K.add(arch(WF, -0.57, 2.42, (a) => 0.436 + 0.021 * sm((a - 0.7) * 2) - 0.012 * sm((a - 2) * 2.4), flow([[-0.6, 0.139], [0, 0.146], [0.6, 0.146], [1.1, 0.136], [1.57, 0.121], [1.95, 0.112], [2.2, 0.095], [2.45, 0.068]]), nq(30)), UNDER);
  K.add(arch(WR, Math.PI - 0.62, Math.PI + 0.42, () => 0.432, (a) => 0.134 - 0.078 * sm((Math.PI - 0.1 - a) * 1.8), nq(12)), UNDER); K.add(up(sheet((u, v) => { const p = back(1.55 + (NT - 1.63) * v, (u * 2 - 1) * 0.985); return [p[0] * 0.955, p[1] - (p[1] - RW) * 0.016, p[2] - (p[2] - WR) * 0.016]; }, 10, nq(20))), UNDER);
  for (const s of [1, -1]) {
    const y0 = (z) => below(z)[0];
    // side panel, tongue, tail arm
    const pan = cut(out(sheet((u, v) => { const z = SEAM - 0.03 + (0.47 - SEAM + 0.03) * u, b = y0(z), y = b + (strip1(z) - b) * v; return [s * side(z, y), y, z]; }, nq(52), nq(13)), s), (x, y, z) => Math.min(y < 0.45 ? 0.4302 - z : 1, z > 0.33 ? rim(y, z) : 1)); K.add(thick(dent(pan, number + 4 + s, 0.0009, 8), 0.004, true), P);
    K.add(thick(out(sheet((u, v) => { const z = 0.43 + 0.345 * u, b = y0(z), y = b + (lowLip(z)[0] - b) * v; return [s * side(z, y), y, z]; }, nq(22), 5), s), 0.034), P);
    const arm = cut(out(sheet((u, v) => { const z = -0.877 + (SEAM + 0.877) * u, b = y0(z), y = b + (armTop(z)[0] - b) * v; return [s * flank(z, y), y, z]; }, nq(34), nq(14)), s), (x, y, z) => { const dz = z + 0.652, h = 0.035 + dz * 0.05, dy = y - 0.332 - dz * 0.03; return Math.min(z > -0.785 ? 1 : 0.0915 - Math.hypot(y - 0.334, z + 0.785), Math.hypot(Math.max(0, Math.abs(dz) - 0.082), dy) - h, Math.hypot(Math.max(0, Math.abs(y - 0.381) - 0.013), z - WR) - 0.0165); }); K.add(thick(arm, 0.023), P);
  }
  const tl = dent(sheet((u, v) => back(NT * v, u * 2 - 1), nq(24), nq(40)), number + 9, 0.0012, 7, [[0.08, 0.7, -0.62, 0.05, 0.007], [-0.07, 0.72, -1.02, 0.05, 0.007]]); K.add(thick(up(tl), 0.0035, true), P);
  // rolled edges: a wire in the seam, as on any mudguard
  const E = (f, a, b, n, u) => Array.from({ length: n + 1 }, (_, i) => f(a + ((b - a) * i) / n, u)), roll = (pts, n, r = 0.0042) => K.add(tube(pts, r, nq(n), 5), Pt);
  roll([...E(back, 2, NT, 12, 1), ...[0.6, 0.2, -0.2, -0.6].map((u) => back(NT, u)), ...E(back, 2, NT, 12, -1).reverse()], 76);
  const open = (s) => { const o = []; for (let a = 0.60; a > -0.05; a -= 0.08) { const r = mouth(a)[0], y = RW + Math.sin(a) * r, z = WF - Math.cos(a) * r; o.push([s * (side(z, y) - 0.0005), y, z]); } for (const z of [0.43, 0.445, 0.467, 0.505, 0.55, 0.6, 0.655, 0.72, 0.775]) { const y = lowLip(z)[0]; o.push([s * (side(z, y) - 0.0005), y, z]); } return o; };
  roll([...open(1).reverse(), ...E(top, 7.05, NU, 14, 1), ...[0.6, 0.2, -0.2, -0.6].map((u) => top(NU, u)), ...E(top, 7.05, NU, 14, -1).reverse(), ...open(-1)], 150, 0.0045);
  // belly
  K.add(sheet((u, v) => { const z = 0.437 + (-0.47 - 0.437) * v, y = below(z)[0], a = u * 2 - 1; return [a * (side(z, y) - 0.003), y + 0.002 - 0.012 * (1 - a * a), z]; }, 6, nq(14)), IRON);
}

// ---- what is pressed, punched and bolted into the skin ------------------------------
function sheetwork(K, P) {
  const on = (z, y, s, d = 0) => [s * (flank(z, y) + d), y, z], strip = (y, a, b, s) => K.add(out(sheet((u, v) => { const z = a + (b - a) * u, c = (v - 0.5) * 2; return on(z, y(z) + c * 0.0052, s, 0.0044 * Math.sqrt(1 - c * c * 0.98) - 0.0004); }, 14, 4), s), NICKEL), R0 = [], R1 = [], hole = [];
  for (const s of [1, -1]) {
    strip(strip1, 0.462, -0.432, s); strip(strip2, 0.392, -0.488, s); K.add(sheet((u, v) => { const z = 0.14 - 0.58 * u; return [s * (wide(z)[0] - 0.009), strip1(z) - 0.006 + 0.03 * v, z]; }, 6, 1), BLACK); // the gap under the hinged half of the bonnet
    const warm = thinly(P);
    for (let i = 0; i < 16; i++) { const t = i / 15, z = 0.294 - i * 0.0258; louvre(K, s, [z, strip2(z) - 0.021], [z + 0.084 - 0.034 * t, 0.236 + 0.038 * t], 0.0175, 0.0074, warm); }
    for (let i = 0; i < 9; i++) { const z = -0.232 - i * 0.0288; louvre(K, s, [z, strip2(z) - 0.016], [z + 0.036, 0.312 - i * 0.0012], 0.0165, 0.0066, warm); R1.push([on(z, strip2(z) - 0.0085, s), [s, 0.2, 0], 0.0042, 0.003]); }
    hole.push([on(-0.126, 0.352, s, 0.0004), [s, 0, 0], 0.0115]); R0.push([on(-0.126, 0.352, s, 0), [s, 0, 0], 0.0155, 0.0012]);
    // rivets: two rows down the lap of the tail arm, one along the belly, some under each strip
    if (!light) for (let y = 0.225, i = 0; y < 0.462; y += 0.0135, i++) { const z = SEAM - (i % 2 ? 0.011 : 0.026); R0.push([on(z, y, s, 0.0002), [s, 0, 0], 0.0042, 0.0028]); }
    for (let z = 0.405; z > -0.42; z -= light ? 0.11 : 0.055) { R0.push([on(z, below(z)[0] + 0.016, s), [s, -0.3, 0], 0.0044, 0.0028]); R0.push([on(z - 0.02, strip2(z - 0.02) + 0.0095, s), [s, 0, 0], 0.0036, 0.0024]); if (z < 0.3) R0.push([on(z + 0.01, strip1(z + 0.01) - 0.012, s), [s, 0, 0], 0.0036, 0.0024]); }
    for (const [z, y] of [[0.44, 0.16], [0.44, 0.2], [0.44, 0.24], [0.44, 0.28], [0.44, 0.315], [0.5, 0.26], [-0.5, 0.44], [-0.57, 0.434], [-0.57, 0.226], [-0.66, 0.243], [-0.74, 0.253], [-0.74, 0.412]]) R0.push([on(z, y, s), [s, 0, 0], 0.0044, 0.003]);
  }
  for (let i = 0; i <= 24; i++) { const u = -0.97 + (1.94 * i) / 24, p = back(0.16, u); R0.push([p, normal(back, 0.16, u).toArray(), 0.0044, 0.003]); }
  // punched rows in the hinged half
  const lidAt = (q, u) => sect(upper(q), u, 0.0038), step = light ? 0.031 : 0.0186, us = [0]; { let a = 0; const l = V(...lidAt(2, 0)); for (let u = 0.004; u < 0.95; u += 0.004) { const p = V(...lidAt(2, u)); a += p.distanceTo(l); l.copy(p); if (a >= step * 0.86) { us.push(u); a = 0; } } }
  us.forEach((u0, r) => { for (const s of u0 ? [1, -1] : [1]) for (let z = 0.1 - (r % 2) * step * 0.5; z > -0.385; z -= step) { const q = whereZ(top, 4.2, z, 0), p = lidAt(q, s * u0); if (p[1] < 0.678 + 0.3024 * (z - 0.114)) continue; hole.push([p, normal(lidAt, q, s * u0).toArray(), light ? 0.0072 : 0.0047]); } });
  dots(K, hole, BLACK, 6); dots(K, R0, thinly(P), light ? 4 : 6); dots(K, R1, NICKEL, light ? 4 : 6);
  // the strap over the joint, pulled tight by a screw on the left; the turn-buckles of the hinged half
  K.add(up(thick(sheet((u, v) => sect(upper(4 + (v - 0.5) * 0.115), (u * 2 - 1) * 0.952, 0.0052), 30, 1), 0.003, true)), DULL);
  for (const s of [1, -1]) { const p = sect(upper(4), s * 0.9, 0.004); K.add(rbox(0.012, 0.03, 0.022, 0.003, p[0] + s * 0.004, p[1] + 0.004, p[2]), DULL); T.nut(K, [p[0] + s * 0.009, p[1] + 0.008, p[2]], s, 0.0085, 0.006, NICKEL);
    { const q = whereZ(top, 4, -0.127, 0.9), c = V(...sect(upper(q), s * 0.845, 0.004)); K.add(place(loft([[-0.062, 0, 0, 0.0025, 0.0028, 0.9], [-0.02, 0, 0, 0.003, 0.0045, 0.9], [0, 0, 0, 0.004, 0.011, 1], [0.02, 0, 0, 0.003, 0.0045, 0.9], [0.062, 0, 0, 0.0025, 0.0028, 0.9]], { seg: 8, sub: 2 }), c.x + s * 0.0055, c.y, c.z, -0.17), NICKEL); K.add(turn([[0.0001, 0.011], [0.007, 0.01], [0.0085, 0], [0.0085, -0.004]].map(([r, h]) => [r, s * h]), 10).translate(c.x + s * 0.002, c.y, c.z), NICKEL); } }
  // filler: a cap with a bar across it, ahead of the steering post; two bolts that hold the lip
  { const q = whereZ(top, NU, 0.474, 0), p = top(q, 0); K.add(turn([[0.034, -0.004], [0.034, 0.004], [0.027, 0.007], [0.027, 0.016], [0.012, 0.019], [0.0001, 0.019]], 20, 'y').rotateX(0.2).translate(p[0], p[1], p[2]), NICKEL); K.add(rbox(0.014, 0.009, 0.078, 0.004, 0, p[1] + 0.0235, p[2] + 0.005, 0.2), NICKEL); }
  for (const s of [1, -1]) { const p = top(14.35, s * 0.62), n = normal(top, 14.35, s * 0.62); T.nut(K, p, n.toArray(), 0.0085, 0.005, NICKEL); }
}

// ---- the front wheel: two tubes, what slides on them, what steers -----------------------
const TILT = 0.0566, tubeZ = (y) => 0.741 - (y - 0.235) * Math.tan(TILT), TX = 0.121, up3 = [0, Math.cos(TILT), -Math.sin(TILT)];
const sleeve = (K, x, y, h, r, f, seg = 18) => K.add(turn([[0.0158, -h], [r, -h], [r + 0.0015, -h + 0.0025], [r + 0.0015, h - 0.0025], [r, h], [0.0158, h]], seg, 'y').rotateX(-TILT).translate(x, y, tubeZ(y)), f);
function frontEnd(R, M) {
  const { K, L, F } = R, ax = [RW, WF];
  F.add(rod([-0.142, ...ax], [0.142, ...ax], 0.0125, 12), DULL);
  for (const s of [1, -1]) {
    K.add(rod([s * TX, 0.842, tubeZ(0.842)], [s * TX, 0.225, tubeZ(0.225)], 0.0155, 16), NICKEL); // the guide
    sleeve(K, s * TX, 0.2655, 0.0075, 0.0215, DULL); sleeve(K, s * TX, 0.785, 0.02, 0.0205, IRON); // where it stands in the tongue; its rubber seal under the mudguard
    { const q = whereZ(top, NU, 0.702, 0.55), u = 0.56, p = top(q, s * u), n = normal(top, q, s * u); K.add(turn([[0.022, -0.003], [0.022, 0.003], [0.0165, 0.006], [0.0165, 0.011], [0.0001, 0.012]], 16, 'y').applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n)).translate(...p), DULL); T.nut(K, V(...p).addScaledVector(n, 0.011).toArray(), n.toArray(), 0.0115, 0.009, NICKEL); const e = V(...p).addScaledVector(n, 0.004); K.add(rod([e.x, e.y, e.z + 0.018], [e.x + s * 0.004, e.y + 0.014, e.z + 0.026], 0.0036, 6), BRASS); } // held by a nut on the shoulder, with a nipple for the grease gun
    // carrier: one forging round the tube twice and round the axle
    F.add(T.forged(I, [[...ax, 0.0265], [0.432, tubeZ(0.432) - 0.002, 0.021], [0.322, tubeZ(0.322) - 0.002, 0.02]], s * TX, 0.021), ALU); sleeve(F, s * TX, 0.436, 0.026, 0.0215, DULL); sleeve(F, s * TX, 0.32, 0.019, 0.021, DULL);
    F.add(turn([[0.0125, 0.0105], [0.024, 0.0105], [0.024, 0.0135], [0.0125, 0.0135]].map(([r, h]) => [r, s * h]), 18).translate(s * TX, ...ax), DULL); T.nut(F, [s * (TX + 0.0135), ...ax], s, 0.0195, 0.014, NICKEL);
    // pinch bolts, and the black bracket the rod from the body takes hold of
    for (const y of [0.45, 0.422]) T.nut(F, [s * (TX + 0.021), y, tubeZ(y) - 0.012], s, 0.0072, 0.005); F.add(rbox(0.03, 0.022, 0.056, 0.005, s * (TX + 0.004), 0.4235, tubeZ(0.42) - 0.036), IRON);
    F.add(rod([s * TX, 0.4215, 0.672], [s * (TX - 0.002), 0.408, 0.372], 0.0062, 8), DULL); F.add(turn([[0.0001, -0.016], [0.0095, -0.014], [0.0095, 0.014], [0.0001, 0.016]], 10, 'z').translate(s * TX, 0.4205, 0.668), NICKEL);
    F.add(turn([[0.0128, 0.074], [0.0185, 0.074], [0.0185, TX - 0.0105], [0.0128, TX - 0.0105]].map(([r, h]) => [r, s * h]), 14).translate(0, ...ax), DULL);
    // the still half of the hub: a cover that turns with the wheel but does not roll
    L.add(turn([[0.02, 0.0745], [0.046, 0.0745], [0.056, 0.0715], [0.0605, 0.066], [0.0605, 0.055]].map(([r, h]) => [r, s * h]), 26).translate(0, ...ax), ALU); for (let i = 0; i < 6; i++) { const a = i * 1.0472 + 0.3; T.nut(L, [s * 0.0735, RW + Math.sin(a) * 0.044, WF + Math.cos(a) * 0.044], s, 0.0062, 0.0045); }
    L.add(T.forged(I, [[RW + 0.012, WF - 0.012, 0.017], [0.4215, 0.7, 0.0105]], s * 0.084, 0.0075), NICKEL); T.nut(L, [s * 0.0878, 0.4215, 0.7], s, 0.0095, 0.007); L.add(rod([s * 0.084, 0.4215, 0.7], [s * 0.112, 0.4215, 0.7], 0.0062, 8), DULL); // steering arm
  }
  // left: the brake's cam lever on the cover, its cable up into the body. Right: the thick cable that feeds the motor
  L.add(T.forged(I, [[RW - 0.035, WF - 0.028, 0.0105], [RW - 0.056, WF - 0.092, 0.0065]], 0.083, 0.0055), NICKEL); T.nut(L, [0.0855, RW - 0.035, WF - 0.028], 1, 0.0085, 0.006); L.add(rod([0.077, RW - 0.056, WF - 0.092], [0.089, RW - 0.056, WF - 0.092], 0.0042, 7), BRASS);
  const rise = (z0, z1) => (t, p) => sm((p.z - z0) / (z1 - z0));
  T.bowden(R, 'K', M, [[0.1, 0.36, 0.4], [0.103, 0.345, 0.47], [0.1, 0.322, 0.56], [0.092, 0.316, 0.625], [0.086, 0.318, 0.655]], { kind: 'rise', w: rise(0.42, 0.62), seg: 16, r: 0.0046, ends: [0, 1] }); give(R, 'K', (Q) => T.wireTo(Q, [0.086, 0.318, 0.655], [0.083, RW - 0.056, WF - 0.092]), { kind: 'rise' });
  { const pts = [[-0.099, 0.462, 0.385], [-0.103, 0.47, 0.46], [-0.101, 0.462, 0.56], [-0.098, 0.448, 0.66], [-0.09, 0.432, 0.735], [-0.08, 0.405, 0.775]], w = rise(0.42, 0.66); give(R, 'K', (Q) => Q.add(tube(pts, (t) => 0.0088 + 0.0012 * ((t * 24) % 1), 48, 8), ENAMEL), { kind: 'rise' }, (v, x, y, z) => w(0, { z })); L.add(turn([[0.0095, -0.012], [0.0145, -0.012], [0.0145, 0.006], [0.0095, 0.01]], 12, 'y').rotateX(0.95).translate(-0.081, 0.408, 0.77), NICKEL); }
}
// black box on each tongue: it feeds the front motor. Ribs to get rid of the heat, four screws, a cable to the hub
function feeders(K) {
  for (const s of [1, -1]) { const a = [0.548, 0.164, 0.242], b = [0.728, 0.186, 0.252], n = 15, X0 = 0.1475;
    K.add(out(sheet((u, v) => { const i = Math.round(u * n * 2), z = a[0] + (b[0] - a[0]) * u, e = v === 0 || v === 1, edge = i === 0 || i === n * 2, lo = a[1] + (b[1] - a[1]) * u, hi = a[2] + (b[2] - a[2]) * u, x = e || edge ? X0 : X0 + ((i >> 1) % 2 ? 0.0155 : 0.0115); return [s * x, lo + (hi - lo) * [0, 0.03, 0.97, 1][Math.round(v * 3)], z]; }, n * 2, 3), s), ENAMEL);
    for (const [z, y] of [[0.556, 0.173], [0.556, 0.236], [0.72, 0.193], [0.72, 0.245]]) T.nut(K, [s * (X0 + 0.0105), y, z], s, 0.0062, 0.004); }
}

// ---- behind: the axle in its slot, the brake on the left, the second motor on the right ------
function rearEnd(R) {
  const { K, A: W } = R, ax = [RW, WR], pin = [0.341, -0.275], end = [0.312, -0.962];
  W.add(rod([-0.138, ...ax], [0.138, ...ax], 0.0125, 12), DULL);
  for (const s of [1, -1]) { W.add(rbox(0.026, 0.034, 0.029, 0.003, s * 0.0985, ...ax), DULL); W.add(turn([[0.0125, 0.1115], [0.027, 0.1115], [0.027, 0.1145], [0.0125, 0.1145]].map(([r, h]) => [r, s * h]), 18).translate(0, ...ax), DULL); T.nut(W, [s * 0.1145, ...ax], s, 0.0205, 0.0145, NICKEL); }
  W.add(turn([[0.0125, 0.0845], [0.03, 0.083], [0.036, 0.0755], [0.092, 0.073], [0.108, 0.07], [0.1155, 0.064], [0.1155, 0.05], [0.111, 0.05]], 40).translate(0, ...ax), { ...ALU, c: (x, y, z) => mix(0xb6a98e, 0x5a4832, clamp(noise3(y * 30, z * 30, 4) * 1.5 - 0.45 + (Math.hypot(y - ax[0], z - ax[1]) - 0.09) * 9, 0, 0.8)) }); // the brake's still plate
  for (const [a, r] of [[2.5, 0.085], [0.6, 0.085], [-1.1, 0.085]]) T.nut(W, [0.073, ax[0] + Math.sin(a) * r, ax[1] - Math.cos(a) * r], 1, 0.0075, 0.005);
  W.add(rod([0.066, 0.405, -0.905], [0.112, 0.405, -0.905], 0.0085, 10), DULL); W.add(T.forged(I, [[0.405, -0.905, 0.0145], [...end, 0.0105]], 0.1115, 0.008), NICKEL); T.nut(W, [0.1155, 0.405, -0.905], 1, 0.0105, 0.007); T.nut(W, [0.1245, ...end], 1, 0.0085, 0.006); W.add(turn([[0.0001, -0.0125], [0.009, -0.01], [0.009, 0.01], [0.0001, 0.0125]], 10).translate(0.119, ...end), NICKEL);
  W.add(rod([0.1655, ...pin], [0.119, ...end], 0.0052, 8), NICKEL); // its rod, from the crank on the body: it swings with the wheel about the same point as the arm
  // the motor's own cover, and its cable into the arm
  W.add(turn([[0.0125, -0.0835], [0.04, -0.0835], [0.05, -0.078], [0.055, -0.071], [0.1, -0.068], [0.106, -0.062], [0.106, -0.052]], 34).translate(0, ...ax), ENAMEL); for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.2; T.nut(W, [-0.069, ax[0] + Math.sin(a) * 0.088, ax[1] + Math.cos(a) * 0.088], -1, 0.0062, 0.0045); }
  W.add(tube([[-0.078, 0.352, -0.768], [-0.087, 0.34, -0.735], [-0.089, 0.334, -0.69], [-0.09, 0.333, -0.6], [-0.09, 0.335, -0.5]], (t) => 0.0088 + 0.0012 * ((t * 22) % 1), 44, 8), ENAMEL);
  // seen through the opening in the arm: the spring that carries the axle, pulled by a rocker inside
  for (const s of [1, -1]) T.coil(K, [s * 0.094, 0.329, -0.565], [s * 0.094, 0.328, -0.715], 0.0165, light ? 4 : 5, 0.004, IRON, { cups: DULL });
}

// ---- levers, pedals, rests, stand, exhaust --------------------------------------------
const spring = (K, a, b, r, n) => K.add(tube([a, b], (t) => r * (0.62 + 0.38 * Math.abs(Math.sin(t * n * 3.1416))), n * 3, 6), DULL); // a small one, wound close
function controls(R, M, P) {
  const { K } = R;
  // left, as it was drawn: the gear lever with its round knob, and the crank that hands the pedal's pull to both brakes
  { const b = [0.537, 0.209], X0 = flank(b[1], b[0]); K.add(turn([[0.038, -0.001], [0.038, 0.004], [0.034, 0.006], [0.034, 0.02], [0.0305, 0.0255], [0.0001, 0.0275]], 28).translate(X0, ...b), NICKEL); K.add(tube([[X0 + 0.012, 0.562, 0.226], [X0 + 0.02, 0.592, 0.248], [X0 + 0.031, 0.628, 0.282], [X0 + 0.041, 0.66, 0.316]], (t) => 0.0082 - 0.0024 * t, 16, 8), NICKEL); K.add(rbox(0.013, 0.036, 0.022, 0.004, X0 + 0.014, 0.562, 0.226, 0.62), NICKEL);
    K.add(turn([[0.0001, -0.0165], [0.0085, -0.0145], [0.0145, -0.008], [0.0162, 0], [0.0145, 0.008], [0.0085, 0.0145], [0.0001, 0.0165]], 14, 'y').translate(X0 + 0.045, 0.672, 0.327), { ...fin(0x7a4a24, 0.4, 0.05), c: (x, y, z) => mix(0x8a5528, 0x452a16, noise3(x * 90, y * 90, z * 30)) }); }
  const low = [0.226, -0.138], knee = [0.341, -0.275], tip = [0.408, -0.232];
  K.add(rod([0.13, ...low], [0.186, ...low], 0.011, 12), DULL); K.add(T.forged(I, [[...low, 0.0175], [...knee, 0.0135]], 0.1755, 0.0085), NICKEL); K.add(T.forged(I, [[...knee, 0.0135], [...tip, 0.0095]], 0.167, 0.007), NICKEL); T.nut(K, [0.1795, ...low], 1, 0.0125, 0.008, DULL); K.add(rod([0.156, ...knee], [0.183, ...knee], 0.0062, 8), DULL); T.nut(K, [0.18, ...knee], 1, 0.0095, 0.007, DULL);
  spring(K, [0.166, 0.408, -0.236], [0.163, 0.431, -0.352], 0.0056, 14); // pulls the pedal back up
  K.add(rod([0.1655, ...knee], [0.159, 0.386, 0.4], 0.0048, 8), NICKEL); for (const z of [0.33, 0.06]) { const t = (z - knee[1]) / 0.675, y = 0.341 + 0.045 * t; K.add(rbox(0.017, 0.022, 0.011, 0.003, flank(z, y) + 0.0075, y, z), DULL); } // the front brake's rod, in two guides
  for (const s of [1, -1]) {
    // footrest: a forged arm on the lower edge, ribbed brown rubber on its peg
    const f = [0.2715, -0.03]; K.add(turn([[0.024, 0], [0.024, 0.008], [0.017, 0.012], [0.017, 0.03], [0.0001, 0.031]].map(([r, h]) => [r, s * h]), 18).translate(s * 0.135, 0.212, 0.012), DULL); K.add(T.forged(I, [[0.212, 0.012, 0.0165], [...f, 0.0135]], s * 0.163, 0.011), DULL); T.nut(K, [s * 0.1665, 0.212, 0.012], s, 0.0115, 0.008, NICKEL);
    K.add(rod([s * 0.157, ...f], [s * 0.292, ...f], 0.0085, 10), DULL); K.add(tube([[s * 0.174, ...f], [s * 0.285, ...f]], (t) => (t < 0.02 || t > 0.98 ? 0.013 : 0.0165 + 0.0016 * ((t * 12) % 1)), 36, 12), GRIP); K.add(turn([[0.0001, 0.292], [0.0165, 0.291], [0.0165, 0.286], [0.0001, 0.285]].map(([r, h]) => [r, s * h]), 14).translate(0, ...f), DULL);
    // pedal ahead of it, on the same shaft; a link back to the crank on the left, to the clutch on the right
    K.add(tube([[s * 0.171, 0.222, 0.012], [s * 0.176, 0.236, 0.06], [s * 0.183, 0.253, 0.112], [s * 0.196, 0.268, 0.143]], (t) => 0.0078 - 0.0018 * t, 14, 8), NICKEL); K.add(turn([[0.0168, -0.0065], [0.0168, 0.0065], [0.0085, 0.0075], [0.0085, -0.0075]], 16).translate(s * 0.1715, 0.212, 0.012), NICKEL);
    K.add(tube([[s * 0.19, 0.2685, 0.144], [s * 0.247, 0.271, 0.148]], (t) => (t < 0.03 || t > 0.97 ? 0.008 : 0.0115 + 0.0012 * ((t * 8) % 1)), 24, 10), GRIP);
    K.add(rod([s * 0.1715, 0.196, 0.005], [s * 0.1715, 0.207, s > 0 ? -0.13 : -0.1], 0.0042, 7), NICKEL);
    // centre stand, folded up along the belly on its spring
    K.add(tube([[s * 0.1, 0.186, -0.325], [s * 0.118, 0.176, -0.42], [s * 0.122, 0.168, -0.6]], 0.0085, 10, 6), P); K.add(rbox(0.05, 0.007, 0.05, 0.003, s * 0.128, 0.1665, -0.612, 0.04), P); K.add(rbox(0.012, 0.034, 0.04, 0.004, s * 0.1, 0.194, -0.325), DULL); T.nut(K, [s * 0.106, 0.186, -0.325], s, 0.0095, 0.007);
  }
  K.add(rod([-0.106, 0.186, -0.325], [0.106, 0.186, -0.325], 0.0085, 8), DULL); K.add(rod([-0.121, 0.17, -0.55], [-0.072, 0.176, -0.462], 0.006, 6), P); K.add(rod([0.121, 0.17, -0.55], [0.072, 0.176, -0.462], 0.006, 6), P); K.add(rod([-0.072, 0.176, -0.462], [0.072, 0.176, -0.462], 0.007, 7), P); spring(K, [0.085, 0.176, -0.455], [0.085, 0.184, -0.32], 0.0072, 13);
  // right: a kick lever folded against the panel, and a cover where the gear shaft comes out
  { const b = [0.262, -0.24], x = -flank(b[1], b[0]); K.add(turn([[0.03, 0], [0.03, -0.008], [0.02, -0.013], [0.0135, -0.03], [0.0001, -0.031]], 20).translate(x, ...b), ALU); K.add(tube([[x - 0.022, ...b], [x - 0.024, 0.318, -0.225], [x - 0.023, 0.388, -0.196]], 0.0075, 12, 8), NICKEL); K.add(rod([x - 0.02, 0.386, -0.197], [x - 0.029, 0.392, -0.108], 0.0088, 10), GRIP); const c = [0.537, 0.209], q = -flank(c[1], c[0]); K.add(turn([[0.034, 0.001], [0.034, -0.005], [0.029, -0.009], [0.0001, -0.0105]], 26).translate(q, ...c), NICKEL); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; T.nut(K, [q - 0.0065, c[0] + Math.sin(a) * 0.0255, c[1] + Math.cos(a) * 0.0255], -1, 0.0058, 0.004); } }
  // exhaust: out of the belly, along under the arm, into a short silencer
  const pipe = [[0.05, 0.215, -0.14], [0.054, 0.186, -0.2], [0.062, 0.171, -0.31], [0.077, 0.184, -0.44], [0.086, 0.198, -0.54]]; K.add(tube(pipe, 0.0145, 30, 10), HOT); K.add(turn([[0.0145, 0.018], [0.0205, 0.008], [0.0225, -0.006], [0.0225, -0.19], [0.0195, -0.205], [0.0135, -0.212], [0.0135, -0.246]], 18, 'z').rotateX(0.04).translate(0.0865, 0.2, -0.545), SOOT); T.openEnd(K, M, [0.0865, 0.21, -0.791], [0, 0.04, -1], 0.0135); clampOn(K, pipe, 0.0145, 0.95); clampOn(K, [[0.0865, 0.202, -0.6], [0.0865, 0.206, -0.7]], 0.0225, 0.35);
  K.add(rbox(0.006, 0.034, 0.018, 0.002, 0.0905, 0.236, -0.635), DULL);
}

// ---- saddle, carrier, lamp, plate, bars -----------------------------------------------
const LEATHER = { ...fin(0x6e3f24, 0.62, 0, 0.12), c: (x, y, z) => { const n = noise3(x * 22, y * 22, z * 22), e = Math.abs(x) / 0.12; return mix(mix(0x84502c, 0x4c2a17, clamp(n * 1.2 - 0.2, 0, 1)), 0x2c1a10, clamp((e - 0.72) * 1.6 + n * 0.4 - 0.12, 0, 0.7)); } };
function seat(K) {
  const Z0 = -0.172, len = 0.385, half = (v) => (0.026 + 0.102 * sm((v - 0.16) * 1.55)) * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.max(0, (v - 0.78) / 0.222), 2))) * Math.min(1, 0.42 + v * 7), mid = flow([[0, 0.796], [0.1, 0.806], [0.35, 0.796], [0.62, 0.79], [0.85, 0.81], [1, 0.822]]);
  const pan = (u, v, d = 0) => { const s = u * 2 - 1; return [s * half(v), mid(v)[0] - d - Math.pow(Math.abs(s), 2.3) * (0.016 + 0.05 * Math.sin(Math.min(1, v * 1.25) * 2.6)) - 0.006 * (1 - s * s) * Math.sin(v * 3.1), Z0 - len * v]; };
  K.add(up(thick(sheet((u, v) => pan(u, v), light ? 12 : 18, light ? 14 : 22), 0.0065)), LEATHER);
  dots(K, [[0.5, 0.05], [0.3, 0.06], [0.7, 0.06], [0.14, 0.93], [0.32, 0.965], [0.5, 0.97], [0.68, 0.965], [0.86, 0.93]].map(([u, v]) => [pan(u, v), [0, 1, v < 0.5 ? 0.35 : -0.15], 0.0062, 0.003]), BRASS, 8);
  // frame under the leather, two flat springs from its nose to the deck, two coils at the back
  { const h = [[0.015, 0.763, -0.265], [0.034, 0.745, -0.34], [0.078, 0.744, -0.42], [0.084, 0.762, -0.5], [0.06, 0.784, -0.54]]; K.add(tube([[0, 0.783, -0.2], ...h, [0, 0.79, -0.548], ...h.map(([x, y, z]) => [-x, y, z]).reverse(), [0, 0.783, -0.2]], 0.0058, 44, 6), IRON); } K.add(rod([0, 0.79, -0.182], [0, 0.779, -0.215], 0.0095, 8), IRON);
  for (const s of [1, -1]) {
    K.add(tube([[s * 0.006, 0.776, -0.205], [s * 0.022, 0.745, -0.27], [s * 0.034, 0.69, -0.36], [s * 0.036, 0.642, -0.418], [s * 0.036, 0.628, -0.446]], 0.0068, 22, 6), IRON); K.add(rbox(0.03, 0.009, 0.044, 0.003, s * 0.036, 0.6245, -0.43, 0.5), DULL); T.nut(K, [s * 0.036, 0.629, -0.428], [0, 0.88, 0.47], 0.0085, 0.007);
    const p = back(whereZ(back, NT, -0.522, 0.44), s * 0.44), foot = [p[0] + s * 0.006, p[1] + 0.02, -0.522]; K.add(rbox(0.046, 0.03, 0.05, 0.005, p[0] + s * 0.005, p[1] + 0.003, -0.524, 0.25), DULL); for (const e of [0.019, -0.019]) T.nut(K, [p[0] + s * 0.031, p[1] - 0.004, -0.524 + e], s, 0.0065, 0.005);
    T.coil(K, foot, [s * 0.085, 0.772, -0.528], 0.0185, 4, 0.0046, IRON, { belly: 0.3, cups: DULL }); K.add(rod(foot, [s * 0.085, 0.77, -0.528], 0.0052, 7), DULL);
  }
}
function carrier(K, P) {
  P = thinly(P);
  const y = 0.842;
  for (const s of [1, -1]) {
    K.add(tube([[s * 0.1185, 0.424, -0.706], [s * 0.1215, 0.56, -0.688], [s * 0.127, 0.79, -0.658], [s * 0.1275, 0.829, -0.655], [s * 0.1275, y, -0.668], [s * 0.1275, y, -0.72], [s * 0.1275, y, -1.0], [s * 0.1275, y, -1.055], [s * 0.1275, 0.829, -1.07], [s * 0.127, 0.79, -1.056], [s * 0.121, 0.6, -0.932], [s * 0.1135, 0.403, -0.808]], 0.0078, light ? 40 : 60, 7), P);
    for (const [q, z, x] of [[0.424, -0.706, 0.1185], [0.403, -0.808, 0.1135]]) { K.add(turn([[0.0001, -0.004], [0.0145, -0.004], [0.0145, 0.004], [0.0001, 0.004]], 12).translate(s * x, q, z), P); T.nut(K, [s * (x + 0.004), q, z], s, 0.0095, 0.007, NICKEL); }
  }
  for (const z of [-0.672, -0.86, -1.05]) K.add(tube([[-0.1275, y, z], [-0.06, y + 0.001, z], [0.06, y + 0.001, z], [0.1275, y, z]], 0.0062, 4, 7), P);
  for (const z of [-0.86, -1.05]) { const q = whereZ(back, NT, z, 0), p = back(q, 0); K.add(rod([0, p[1] - 0.002, z], [0, y, z], 0.0068, 8), P); K.add(turn([[0.0001, 0.005], [0.014, 0.004], [0.016, -0.003]], 12, 'y').translate(0, p[1], z), P); }
}
function lampPost(K, M, P) {
  const c = [1.05, 0.79], g = (prof, f, n = 36) => K.add(turn(prof, n, 'z').translate(0, ...c), f);
  g([[0.119, 0.001], [0.116, -0.022], [0.108, -0.05], [0.09, -0.083], [0.063, -0.111], [0.034, -0.13], [0.012, -0.138], [0.0001, -0.139]], P); g([[0.109, 0.0075], [0.1165, 0.0125], [0.1235, 0.006], [0.1245, -0.005], [0.1195, -0.012]], NICKEL);
  g([[0.0001, -0.052], [0.03, -0.047], [0.066, -0.029], [0.094, -0.008], [0.11, 0.0075]], { ...fin(0xb4aa92, 0.28, 0.5, 0, 0.55), c: (x, y, z) => mix(0xd8ccae, 0x8d8064, clamp((Math.hypot(x, y - c[0]) - 0.03) * 7 + noise3(x * 40, y * 40, 3) * 0.4 - 0.1, 0, 1)) }, 30); K.add(turn([[0.0001, 0.034], [0.011, 0.028], [0.0165, 0.014], [0.013, 0], [0.013, -0.012]], 14, 'z').translate(0, c[0], c[1] - 0.045), { ...M.lamp, e: 2.4 }); // dish and bulb
  const q = whereZ(top, NU, 0.722, 0), f = top(q, 0); K.add(turn([[0.034, -0.004], [0.034, 0.003], [0.026, 0.006], [0.0195, 0.012], [0.0158, 0.024]], 20, 'y').translate(0, f[1], 0.722), NICKEL); K.add(rod([0, f[1], 0.722], [0, 0.952, 0.726], 0.0155, 14), NICKEL); K.add(turn([[0.0155, -0.014], [0.021, -0.014], [0.021, 0.006], [0.028, 0.012], [0.028, 0.019], [0.0001, 0.019]], 16, 'y').translate(0, 0.944, 0.726), DULL); T.nut(K, [0.021, 0.938, 0.726], 1, 0.008, 0.008);
  for (const s of [1, -1]) { K.add(tube([[s * 0.02, 0.965, 0.688], [s * 0.026, 0.94, 0.672], [s * 0.021, 0.905, 0.668], [s * 0.016, 0.878, 0.674]], 0.0045, 12, 6), M.rubber); K.add(turn([[0.0085, -0.002], [0.0085, 0.004], [0.0045, 0.008]], 10, 'y').translate(s * 0.016, 0.8845, 0.674), M.rubber); const p = top(whereZ(top, NU, 0.722, 0), s * 0.12); T.nut(K, [s * 0.0265, p[1] + 0.003, 0.722], [0, 1, 0], 0.0062, 0.005); }
}
function tailPlate(K, M, grp, nm) {
  const c = V(0, 0.668, -1.24), t = 0.4, n = V(0, Math.sin(t), -Math.cos(t)), d = V(0, Math.cos(t), Math.sin(t)), at = (x, h, o) => c.clone().addScaledVector(d, h).addScaledVector(n, o).setX(x).toArray();
  K.add(place(rbox(0.178, 0.186, 0.004, 0.0015), ...c.toArray(), t, Math.PI, 0), { ...ENAMEL, rust: 0.45, r: 0.55 }); for (const [x, h] of [[0.078, 0.082], [-0.078, 0.082], [0.078, -0.082], [-0.078, -0.082]]) T.nut(K, at(x, h, 0.002), n.toArray(), 0.0062, 0.0035, DULL);
  for (const s of [1, -1]) for (const h of [0.05, -0.055]) { const a = at(s * 0.035, h, -0.002), q = whereZ(back, NT, a[2] + 0.028, 0.2), p = back(q, s * 0.4); K.add(rod(a, [s * 0.035, p[1] - 0.002, p[2]], 0.0055, 7), DULL); }
  const l = at(0, 0.108, 0.006); K.add(turn([[0.0001, 0.036], [0.018, 0.032], [0.028, 0.014], [0.03, -0.004], [0.027, -0.008]], 18, 'z').rotateX(-t).translate(...l), ENAMEL); K.add(turn([[0.0275, -0.0065], [0.025, -0.014], [0.012, -0.018], [0.0001, -0.0185]], 18, 'z').rotateX(-t).translate(...l), M.tail); K.add(rbox(0.05, 0.03, 0.006, 0.002, ...at(0, 0.095, -0.001), -t), DULL);
  return decals(grp, nm, 0.158, [[...at(0, -0.004, 0.0032), -t, Math.PI]]);
}
const GA = [0.258, 0.953, 0.345], GB = [0.352, 0.902, 0.25];
function bars(R, M) {
  const { K, S } = R, q = whereZ(top, NU, 0.33, 0), f = top(q, 0), e = V(...GB).sub(V(...GA)).normalize(), put = (g, p, d) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)).translate(...p), LEAN = 0.17, on = (h) => [0, f[1] + h * Math.cos(LEAN), 0.33 - h * Math.sin(LEAN)], ax = V(0, Math.cos(LEAN), -Math.sin(LEAN));
  K.add(put(turn([[0.038, -0.008], [0.038, 0.002], [0.031, 0.006], [0.024, 0.012], [0.024, 0.03], [0.0165, 0.034]], 22, 'y'), on(0), ax), NICKEL); K.add(rod(on(0), on(0.075), 0.0165, 14), NICKEL);
  S.add(put(turn([[0.0165, -0.008], [0.0225, -0.008], [0.0225, 0.008], [0.0165, 0.01]], 18, 'y'), on(0.082), ax), DULL); S.add(rod(on(0.078), on(0.165), 0.0145, 14), NICKEL); T.nut(S, on(0.165), ax.toArray(), 0.0165, 0.012, NICKEL); S.add(rbox(0.074, 0.034, 0.046, 0.008, ...on(0.146), -LEAN), DULL);
  const c = on(0.146); S.add(tube([[-GB[0] - 0.0, GB[1], GB[2]], [-GA[0], GA[1], GA[2]], [-0.205, 0.97, 0.374], [-0.1, 0.973, 0.356], [-0.035, c[1] + 0.002, c[2] + 0.012], [0.035, c[1] + 0.002, c[2] + 0.012], [0.1, 0.973, 0.356], [0.205, 0.97, 0.374], GA, GB], 0.0115, 54, 10), NICKEL);
  // the fittings round the post: clamp bolts, two little hand levers on their quadrants, a clock
  for (const s of [1, -1]) { T.nut(S, [s * 0.024, c[1] + 0.017, c[2] + 0.002], ax.toArray(), 0.0085, 0.008, NICKEL); S.add(turn([[0.0115, -0.008], [0.0175, -0.008], [0.0175, 0.008], [0.0115, 0.008]], 14).translate(s * 0.075, 0.9685, 0.3405), DULL); S.add(put(turn([[0.0001, 0.008], [0.0165, 0.007], [0.0185, 0], [0.0001, -0.001]], 16, 'y'), [s * 0.075, 0.987, 0.3385], ax), NICKEL); S.add(tube([[s * 0.075, 0.994, 0.338], [s * 0.083, 0.999, 0.31], [s * 0.093, 1.0, 0.288]], 0.0035, 6, 6), NICKEL); S.add(turn([[0.0001, 0.0065], [0.0055, 0.004], [0.0055, -0.004], [0.0001, -0.0065]], 8, 'y').translate(s * 0.094, 1.001, 0.285), BLACK); }
  S.add(put(turn([[0.0001, -0.016], [0.024, -0.014], [0.0275, 0.004], [0.026, 0.009], [0.0215, 0.008]], 20, 'y'), [0, 1.006, 0.306], V(0, 0.86, -0.5).normalize()), NICKEL); S.add(put(turn([[0.0215, 0.0072], [0.0001, 0.008]], 18, 'y'), [0, 1.006, 0.306], V(0, 0.86, -0.5).normalize()), fin(0xa39a80, 0.4)); 
  for (const s of [1, -1]) {
    const A = [GA[0] * s, GA[1], GA[2]], B = [GB[0] * s, GB[1], GB[2]], d = V(e.x * s, e.y, e.z); S.add(tube([A, B.map((v, i) => v + d.toArray()[i] * 0.004)], (t) => (t > 0.985 ? 0.013 : t < 0.03 ? 0.0145 : 0.0168 + 0.0018 * ((t * 13) % 1)), 40, 10), GRIP);
    const [p, dir] = T.handLever(S, M, s, GA, GB, [0.12, -0.36, 0.92]), k = V(...p).addScaledVector(V(...dir), 0.05).toArray();
    T.bowden(R, 'K', M, [p, k, [s * 0.13, 0.9, 0.44], [s * 0.062, 0.86, 0.4], [s * 0.042, 0.845, 0.345], [s * 0.04, 0.805, 0.262]], { seg: 26, kind: 'turn', w: (t) => 1 - sm((t - 0.1) / 0.7) }); T.bowden(R, 'K', M, [[s * 0.082, 0.978, 0.352], [s * 0.1, 0.93, 0.43], [s * 0.06, 0.875, 0.425], [s * 0.024, 0.845, 0.372], [s * 0.021, 0.81, 0.264]], { seg: 20, r: 0.0034, kind: 'turn', w: (t) => 1 - sm((t - 0.05) / 0.7), ends: [0, 0] });
  }
  { const z = 0.262, y = top(whereZ(top, NU, z, 0), 0)[1]; K.add(loft([[-0.004, 0, 0, 0.056, 0.02, 0.8], [0.004, 0, 0, 0.053, 0.0175, 0.8]], { axis: 'y', seg: 20, sub: 1 }).rotateX(0.2).translate(0, y + 0.002, z), DULL); K.add(loft([[0.0035, 0, 0, 0.047, 0.013, 0.8], [0.009, 0, 0, 0.042, 0.009, 0.8]], { axis: 'y', seg: 16, sub: 1 }).rotateX(0.2).translate(0, y + 0.002, z), M.rubber); } // where all the cables go in
}

function buildStream(R, grp, mat, M, number) {
  const { K } = R, P = tired(M.paint, M), nm = numberMat(number);
  skin(K, P, number); sheetwork(K, P); frontEnd(R, M); feeders(K); rearEnd(R); controls(R, M, P);
  seat(K); carrier(K, P); lampPost(K, M, P); const far = tailPlate(K, M, grp, nm).geometry.clone(); bars(R, M);
  decals(grp, nm, 0.122, [1, -1].map((s) => { const z = -0.06, y = 0.4865; return [s * (flank(z, y) + 0.0022), y, z, 0, s * HP, 0]; })); oneDecal(grp, nm); grp.children.find((o) => o.material === nm).userData.far = far; // from far off a number is a grey patch: right on the plate, wrong on the paint
}

// what turns inside the spokes: the front motor, a ribbed drum; behind, half brake drum, half motor
const bolts = (K, x, r, n) => { for (const s of [1, -1]) dots(K, Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832; return [[s * x, Math.sin(a) * r, Math.cos(a) * r], [s, 0, 0], 0.0062, 0.0045]; }), X.bolt, 6); };
const ribbed = (K, r, x0, x1, n, f, cap) => { const p = [[0.03, x0 - cap], [r * 0.52, x0 - cap], [r * 0.9, x0 - cap * 0.35], [r * 0.965, x0]], w = (x1 - x0) / n; for (let i = 0; i < n; i++) p.push([r * 0.955, x0 + i * w], [r, x0 + (i + 0.18) * w], [r, x0 + (i + 0.62) * w], [r * 0.955, x0 + (i + 0.8) * w]); p.push([r * 0.965, x1], [r * 0.9, x1 + cap * 0.35], [r * 0.52, x1 + cap], [0.03, x1 + cap]); K.add(turn(p, light ? 24 : 32), f); };
const frontCore = (K) => { ribbed(K, 0.148, -0.05, 0.05, 6, ENAMEL, 0.012); bolts(K, 0.0565, 0.122, 10); }, rearCore = (K) => { ribbed(K, 0.112, -0.048, 0.018, 4, ENAMEL, 0.008); K.add(turn([[0.112, 0.012], [0.124, 0.014], [0.124, 0.02], [0.1185, 0.024], [0.1185, 0.054], [0.1125, 0.056]], 40), M_DRUM); };
const M_DRUM = fin(0x3a3632, 0.55, 0.75, 0.5);
// the tyre it came with: five rows of small blocks. A better one brings its own
function blocks(K, M, { r, w, tread }) {
  if (tread) return; const n = light ? 26 : 46, g0 = new THREE.BoxGeometry(w * 0.15, 0.012, 0.03), P = [], q = V();
  for (let i = 0; i < n; i++) for (let j = -2; j <= 2; j++) { const a = ((i + (j % 2 ? 0.5 : 0)) / n) * 6.2832, t = j * 0.37, m = place(g0.clone(), 0, r - 0.05 + 0.0535, 0).translate(0, 0.05 - r, 0).rotateZ(-t).translate((Math.sin(t) * (w / 2 - 0.05) * 0.9) / 0.95, r - 0.05, 0).rotateX(a).toNonIndexed(), A = m.attributes.position; for (let k = 0; k < A.count; k++) if (Math.floor(k / 6) !== 3) P.push(...q.fromBufferAttribute(A, k).toArray()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); K.add(g, { ...M.rubber, c: TREAD });
}
const wheel = (mat, M, w, core) => T.wire(mat, M, RW, w, { discs: 0, rim: ENAMEL, spoke: ENAMEL, hub: ENAMEL, slick: true, rubber: RUBBER, mud: false, core: (K, M_, o) => { core(K); blocks(K, M_, o); } });

// ---- what the workshop adds -----------------------------------------------------------
// the engine: its pipes shortened to four open stubs a side, right, then left as well, with an air scoop on the bonnet; then two oil coolers on the tail
function streamGear(K, lvl) {
  const burnt = { ...fin(0x5a4636, 0.45, 0.88, 0.45), c: (x, y, z) => mix(0x80684c, 0x55535c, clamp((Math.abs(x) - 0.158) * 45 + noise3(x * 60, y * 60, z * 60) * 0.5 - 0.3, 0, 1)) };
  for (const s of lvl > 1 ? [-1, 1] : lvl > 0 ? [-1] : []) {
    const y = (z) => strip2(z) + 0.047, X0 = (z) => flank(z, y(z)); K.add(out(thick(sheet((u, v) => { const z = 0.252 + 0.163 * u; return [s * (X0(z) + 0.0036), y(z) - 0.021 + 0.042 * v, z]; }, 6, 2), 0.003, true), s), DULL);
    for (let i = 0; i < 4; i++) { const z = 0.392 - i * 0.0385, x = X0(z), h = y(z), p = [[s * (x - 0.01), h, z], [s * (x + 0.012), h, z - 0.002], [s * (x + 0.026), h - 0.001, z - 0.012], [s * (x + 0.034), h - 0.004, z - 0.034], [s * (x + 0.037), h - 0.007, z - 0.05]]; K.add(tube(p, (t) => 0.0125 + 0.0012 * t, 14, 10), burnt); K.add(turn([[0.0125, 0.002], [0.0182, 0.002], [0.0182, 0.0065], [0.0125, 0.0075]].map(([r, q]) => [r, s * q]), 14).translate(s * (x + 0.002), h, z), DULL); dots(K, [[p[4], [s * 0.06, -0.2, -1], 0.0118]], BLACK, 10); }
    for (const z of [0.4095, 0.373, 0.334, 0.2955, 0.2575]) T.nut(K, [s * (X0(z) + 0.0062), y(z) + (Math.round(z * 1000) % 2 ? 0.0145 : -0.0145), z], s, 0.0055, 0.004);
  }
  if (lvl >= 2) { // the scoop: a beaten hood, its mouth to the wind behind the lamp, wire gauze in it, screwed down along its edge
    const Z = [0.52, 0.655], at = (u, v, g = 0) => { const z = Z[0] + (Z[1] - Z[0]) * v, a = (u - 0.5) * Math.PI, w = 0.036 + 0.02 * v - g, h = 0.004 + 0.054 * sm(v * 1.15) - g, x = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7 * w; return [x, top(whereZ(top, NU, z, 0.15), clamp(Math.abs(x) / 0.149, 0, 1) * 0.64)[1] + Math.cos(a) ** 0.6 * h, z]; };
    K.add(up(thick(sheet((u, v) => at(u, v), 20, 12), 0.0028, true)), ALU); K.add(tube(Array.from({ length: 13 }, (_, i) => at(i / 12, 1)), 0.0042, 24, 6), NICKEL); K.add(sheet((u, v) => { const p = at(u, 0.93, 0.002), b = top(whereZ(top, NU, p[2], 0.15), 0.1)[1]; return [p[0], b + (p[1] - b) * v, p[2]]; }, 12, 2), BLACK);
    for (let i = 1; i < 8; i++) { const p = at(i / 8, 0.965, 0.002), b = top(whereZ(top, NU, p[2], 0.15), 0.1)[1]; K.add(rod([p[0], b, p[2]], p, 0.0013, 4), BRASS); } for (const h of [0.014, 0.028, 0.042]) K.add(rod([-0.05 + h * 0.2, top(whereZ(top, NU, 0.65, 0), 0)[1] + h, 0.6505], [0.05 - h * 0.2, top(whereZ(top, NU, 0.65, 0), 0)[1] + h, 0.6505], 0.0013, 4), BRASS);
    for (const s of [1, -1]) for (const v of [0.2, 0.5, 0.8]) { const p = at(s > 0 ? 0.985 : 0.015, v); T.nut(K, [p[0] + s * 0.001, p[1] + 0.004, p[2]], [s * 0.6, 0.8, 0], 0.0052, 0.004); }
  }
  if (lvl >= 3) for (const s of [1, -1]) { // oil coolers in the wind on both sides of the tail, a braided hose in and one out
    const c = [s * 0.157, 0.548, -0.52], n = 9; for (let i = 0; i < n; i++) K.add(rbox(0.03, 0.0032, 0.084, 0.0012, c[0], c[1] - 0.04 + i * 0.01, c[2], 0), ALU); for (const e of [0.032, -0.032]) K.add(rod([c[0], c[1] - 0.052, c[2] + e], [c[0], c[1] + 0.052, c[2] + e], 0.0085, 10), DULL);
    for (const h of [0.047, -0.047]) { K.add(rbox(0.033, 0.009, 0.09, 0.003, c[0], c[1] + h, c[2]), DULL); K.add(rod([s * 0.12, c[1] + h * 0.8, c[2] + 0.02], [c[0], c[1] + h, c[2] + 0.02], 0.0055, 7), DULL); T.nut(K, [c[0] + s * 0.0165, c[1] + h, c[2] + 0.02], s, 0.0065, 0.005); }
    for (const [e, z1] of [[0.032, -0.455], [-0.032, -0.468]]) K.add(tube([[c[0], c[1] - 0.05, c[2] + e], [c[0] + s * 0.002, c[1] - 0.075, c[2] + e + 0.008], [s * 0.154, 0.462, (c[2] + e + z1) / 2 + 0.012], [s * 0.136, 0.452, z1]], (t) => 0.0058 + 0.0006 * ((t * 22) % 1), 22, 7), SOOT);
  }
}
// the drums: finned bands shrunk on, a still plate with an air scoop, first in front on the left, then right and behind; then rows of holes
function streamBrakes(K, lvl, what) {
  const front = what.startsWith('front'), band = (s, x0, x1, r) => { const p = [], n = 5, w = (x1 - x0) / n; for (let i = 0; i < n; i++) p.push([r - 0.002, x0 + i * w], [r + 0.011 + lvl * 0.002, x0 + (i + 0.18) * w], [r + 0.011 + lvl * 0.002, x0 + (i + 0.55) * w], [r - 0.002, x0 + (i + 0.72) * w]); K.add(turn(p.map(([q, h]) => [q, s * h]), 44), ALU); };
  if (what.endsWith('wheel')) { if (front) { band(1, 0.004, 0.049, 0.148); if (lvl >= 2) band(-1, 0.004, 0.049, 0.148); } else { band(1, 0.026, 0.054, 0.1185); if (lvl >= 2) band(-1, -0.016, 0.047, 0.112); } return; }
  const o = front ? [RW, WF] : [RW, WR]; if (!front && lvl < 2) return;
  for (const s of front && lvl >= 2 ? [1, -1] : [1]) {
    const x = front ? 0.0715 : 0.0775, R0 = front ? 0.152 : 0.1155, t = front ? 0.55 : -0.5, put = (g, f) => { place(g, 0, ...o, t); if (s < 0) { g.scale(-1, 1, 1); const q = g.index.array; for (let k = 0; k < q.length; k += 3) { const m = q[k]; q[k] = q[k + 1]; q[k + 1] = m; } } K.add(g, f); };
    if (front) { K.add(turn([[0.0555, 0.0745], [0.075, 0.0715], [0.128, 0.0685], [0.146, 0.0645], [R0, 0.057], [R0, 0.05]].map(([r, h]) => [r, s * h]), 40).translate(0, ...o), ALU); for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.9; T.nut(K, [s * 0.0685, o[0] + Math.sin(a) * 0.132, o[1] + Math.cos(a) * 0.132], s, 0.0065, 0.0045); } }
    put(loft([[R0 * 0.5, x - 0.003, 0, 0.006, 0.032, 0.6], [R0 * 0.75, x + 0.001, 0.004, 0.01, 0.032, 0.55], [R0 * 0.98, x + 0.003, 0.012, 0.0125, 0.029, 0.5]], { axis: 'y', seg: 16, sub: 2 }), ALU); put(turn([[0.0001, 0], [1, 0]], 14, 'y').scale(0.0095, 1, 0.0245).translate(x + 0.003, R0 * 0.98 + 0.0008, 0.012), BLACK);
    if (lvl >= 3) dots(K, Array.from({ length: 16 }, (_, i) => (i + 0.5) * 0.3927).filter((a) => Math.abs(Math.atan2(Math.sin(a - (HP - t)), Math.cos(a - (HP - t)))) > 0.34).map((a) => { const q = R0 * 0.72; return [[s * (front ? 0.0708 : 0.0748), o[0] + Math.sin(a) * q, o[1] + Math.cos(a) * q], [s, 0, 0], 0.0068]; }), BLACK, 8);
  }
}

export function streamBikes(tools) {
  T = tools;
  return { akira: {
    rig: { ...T.hubbed({ wf: WF, wr: WR, rf: RW, rr: RW, bars: [0, 0.9, 0.315], armP: [0, 0.341, -0.275] }), axis: V(0, Math.cos(0.17), -Math.sin(0.17)), slide: V(...up3), maxF: 0.045, maxR: 0.022, sag: 0.01, turn: 0.12, hub: true }, build: buildStream, grade: (on) => { light = !!on; }, tail: [0, 0.76, -1.25], rack: [0.885, -0.92, [0.1275, 0.846, -0.79]], whip: { x: 0.1275, y: 0.842, z: -1.03 }, discs: [0.09, 0.09, 1], brakes: streamBrakes,
    wheels: (mat, M) => [wheel(mat, M, 0.092, frontCore), wheel(mat, M, 0.1, rearCore)], engine: streamGear, lamps: [[0, 1.05, 0.79]], room: 1.17,
  } };
}
