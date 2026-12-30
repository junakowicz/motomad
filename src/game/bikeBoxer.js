import * as THREE from 'three';
import { fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { S as X, Skin, dent, thick, clampOn, bedroll, noise3 } from './scrap.js';
import { line, decals, numberMat, HP, mix } from './bikeParts.js';
import { give } from './give.js';

// ---------------------------------------------------------------------------
// The big flat twin (style 'sport', the machine people in the towns call "that red
// bike"). Built like the heavy sidecar tugs of ninety years ago, without the
// sidecar: one flat triangle of thick oval tube a side, closed behind the back axle
// and welded into a pressed shell round the steering head; in its window a tall smooth
// motor with two finned cylinders out in the wind, a gearbox with a gate by the tank, a
// shaft instead of a chain, no springs at the back but two under the saddle, a fork of
// oval tubes, deep mudguards, both pipes into one flat silencer in the back of the window.
// The rest of customs.js applies: +z forward, x left, y up, metres; its tools come
// in through `boxerBikes`.
// ---------------------------------------------------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, I = (x, a, b) => [x, a, b];
let T = null; // coil, forged, nut ... from customs.js

const CASE = fin(0x5e5b55, 0.62, 0.74, 0.5), ALU = fin(0x77746c, 0.5, 0.86, 0.4), IRON = fin(0x2f2c29, 0.62, 0.6, 0.5), BRASS = fin(0x8a6a30, 0.38, 0.9, 0.3), HOUSE = fin(0x8b8880, 0.52, 0.72, 0.3), HEADS = fin(0x8f8b82, 0.42, 0.9, 0.3), RUBBER = fin(0x1a1917, 0.88), BLACK = fin(0x070606, 1), SOOT = { ...fin(0x4e4136, 0.5, 0.82, 0.55), c: (x, y, z) => mix(0x5d4a3a, 0x33302d, clamp(noise3(x * 30, y * 26, z * 30) * 1.7 - 0.3, 0, 1)) };
// The motor: crankshaft lengthwise at [EY], cylinders five degrees up from flat, the left one a finger ahead of the right one, as two rods on one shaft want it
const EY = 0.366, UP5 = 0.0873, EZ = (s) => 0.12 + s * 0.014, U0 = 0.108, HB = 0.112, DRUM = 0.1;

// The frame, from the side: a straight beam falls from the steering head past the saddle to a nose behind the back axle, one a side. They open out from the head, so
// the tank hangs between them, and run on past it in the same line as the stays of the back wheel; BY their height, BX how far out
const BY = (z) => 0.385 + 0.42 * (z + 0.68), BX = (z) => { const a = 0.0455 + 0.197 * (0.46 - z), b = 0.108 + 0.022 * sm((0.12 - z) / 0.55), h = clamp(0.5 + (b - a) / 0.05, 0, 1); return b + (a - b) * h - 0.0125 * h * (1 - h); }, NOSE = [0.13, 0.331, -0.808];
// a tube with an oval section, standing on edge
const beam = (K, pts, r, f, k = 0.62, seg = 14, rad = 12) => K.add(tube(pts.map(([x, y, z]) => [x / k, y, z]), r, seg, rad).scale(k, 1, 1), f);
// The down tube is one straight line from under the crankcase to the foot of the steering head: how far out and how far ahead it runs at the height y
const FOOT = [0.1205, 0.235, 0.215], TOP = [0.044, 0.775, 0.467], DT = (y) => { const t = (y - FOOT[1]) / (TOP[1] - FOOT[1]); return [FOOT[0] + (TOP[0] - FOOT[0]) * t, y, FOOT[2] + (TOP[2] - FOOT[2]) * t]; };
// half of the pressed shell that fills the corner between the beam, the head and the down tube, for the left side: rings that turn about the round inner corner
// [cy, cz], from square across the beam to square across the down tube. Outside it keeps to the edges of the three, so the front of the tube stays one line up to the
// head. ring: [angle, inner edge, outer edge, x of its middle, half as thick, how square]; its ends close on the tubes, so they show as a lap
const TILT = Math.atan2(TOP[2] - FOOT[2], TOP[1] - FOOT[1]), RISE = Math.atan(0.42), CORNER = (() => { const z = (DT(0)[2] + ((DT(1)[2] - DT(0)[2]) * BY(0))) / (1 - (DT(1)[2] - DT(0)[2]) * 0.42), a = (HP - RISE - TILT) / 2, m = TILT + a, l = 0.1125 / Math.sin(a); return [BY(z) - Math.cos(m) * l, z - Math.sin(m) * l]; })();
const SHELL = (() => { // the three edges, as far from the inner corner as they are in the direction a; HEAD: the steering head's own line
  const hd = [0.825 - CORNER[0], 0.464 - CORNER[1]], hr = 0.4251, far = hd[0] * Math.sin(hr) + hd[1] * Math.cos(hr) + 0.022, end = [HP + RISE, -TILT], edge = (a) => { const c = (q) => Math.max(0.05, Math.cos(q)); return Math.min(0.1495 / c(end[0] - a), far / c(a - hr), 0.1495 / c(a - end[1])); };
  const at = [1, 0.92, 0.83, 0.75, 0.68, 0.62, 0.585, 0.54, 0.47, 0.41, 0.36, 0.32, 0.26, 0.19, 0.1, 0].map((k) => end[1] + (end[0] - end[1]) * k), ring = (a, lap) => { const r1 = edge(a), k = sm((r1 - 0.1495) / 0.075), x = a > 0.7 ? BX(CORNER[1] + Math.cos(a) * 0.1125) : DT(CORNER[0] + Math.sin(a) * 0.1125)[0]; return [(a * 180) / Math.PI, lap ? 0.081 : 0.0755, lap ? 0.139 : r1, x + (0.0245 - x) * k * 0.92, lap ? 0.0195 : 0.0245 + 0.009 * k, 0.95 - 0.28 * k]; };
  return [ring(end[0], true), ...at.map((a) => ring(a)), ring(end[1], true)]; })();
const crom = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const ringAt = (v) => { const n = SHELL.length - 1, q = Math.min(n - 1e-6, v * n), i = Math.floor(q), A = SHELL, a = A[Math.max(i === n - 1 || i === 1 ? i : 0, i - 1)], d = A[i === 0 || i === n - 2 ? i + 1 : Math.min(n, i + 2)]; return A[i].map((_, j) => crom(a[j], A[i][j], A[i + 1][j], d[j], q - i)); };
const shell = () => sheet((u, v) => { const [deg, r0, r1, xc, hw, e] = ringAt(v), f = (deg * Math.PI) / 180, q = Math.PI - u * 6.28318, sp = (w) => Math.sign(w) * Math.abs(w) ** e, R = (r0 + r1) / 2 + ((r1 - r0) / 2) * sp(Math.cos(q)); return [xc + hw * sp(Math.sin(q)), CORNER[0] + Math.sin(f) * R, CORNER[1] + Math.cos(f) * R]; }, 18, 34);
// a part made for the left side, as it looks on the side s
export const hand = (g, s) => { if (s > 0) return g; g.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1)); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } return g; };
// a slot or a louvre: a dark flat strip that looks outwards on the side s
const slot = (s, x, y, z, h, w, rx = 0) => place(new THREE.PlaneGeometry(w, h), 0, 0, 0, 0, s * HP).applyMatrix4(new THREE.Matrix4().makeRotationX(rx)).translate(x, y, z);
// a deep mudguard round an axle at the origin. a: from, to (0 up, + ahead); d(v): how deep its sides hang
const valance = (R, w, [a0, a1], d) => (u, v) => { const a = a0 + (a1 - a0) * v, q = u * 2 - 1, k = Math.abs(q), t = clamp((k - 0.625) / 0.375, 0, 1), th = Math.min(1, k / 0.625) * HP, r = R - 0.034 * (1 - Math.cos(th)) - d(v) * t; return [Math.sign(q) * (w * Math.sin(th) + 0.004 * t), Math.cos(a) * r, Math.sin(a) * r]; };

export function mudguard(K, P, o, R, w, a, d, trim, seed) {
  const f = valance(R, w, a, d), g = dent(sheet(f, 16, 24), seed, 0.0022, 9, [[w, 0.2, -0.24, 0.07, 0.008]]); K.add(g.translate(...o), P);
  const on = (u, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const p = f(u, i / n); return [p[0], p[1] + o[1], p[2] + o[2]]; }), rim = [...on(0), ...[0.12, 0.3, 0.5, 0.7, 0.88].map((u) => { const p = f(u, 1); return [p[0], p[1] + o[1], p[2] + o[2]]; }), ...on(1).reverse()]; K.add(tube(rim, 0.0042, 64, 4), P); // edge rolled over a wire
  for (const u of [0.185, 0.815]) K.add(tube(on(u, 30).map(([x, y, z]) => [x * 1.012, y, z]), 0.0019, 30, 3), trim); return f;
}

// rings and hulls seen from the side, as [y, z]
const ring2 = (y, z, r, n = 14) => Array.from({ length: n }, (_, i) => [y + Math.sin((i / n) * 6.28318) * r, z + Math.cos((i / n) * 6.28318) * r]);
// the headlamp's middle: its glass is a hand ahead of the fork's spring
const LAMP = { y: 0.88, z: 0.752, w: 0.094, h: 0.066 };
// a rectangle with round corners, once round: u from 0 to 1. e: how far out from its edge
const roundRect = (u, w, h, r) => { // walks the four corners and the straights between them at an even pace
  const a = w - r, b = h - r, q = HP * r, L = 2 * (2 * a + 2 * b) + 4 * q; let s = (((u % 1) + 1) % 1) * L; const legs = [[a, -h, -1, 0, a * 2], [-a, -h, 0, 0, q], [-w, -b, 0, 1, b * 2], [-w, b, 0, 0, q], [-a, h, 1, 0, a * 2], [a, h, 0, 0, q], [w, b, 0, -1, b * 2], [w, -b, 0, 0, q]], mid = [[-a, -b, -HP], [-a, b, Math.PI], [a, b, HP], [a, -b, 0]];
  for (let i = 0; i < 8; i++) { const [x, y, dx, dy, l] = legs[i]; if (s <= l || i === 7) { if (i % 2 === 0) return [x + dx * s, y + dy * s]; const [cx, cy, f] = mid[(i - 1) / 2], t = f - (s / l) * HP; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; } s -= l; } };
function headBox(L, M, x, y, z, f, seed) {
  const N = 40, { w, h } = LAMP, skin = (rows, seg = rows.length - 1) => sheet((u, v) => { const [Z, d, r] = rows[Math.round(v * seg)], [a, b] = roundRect(-u, w - d, h - d, r); return [x + a, y + b, z + Z]; }, N, seg);
  L.add(dent(skin([[0.004, 0.003, 0.026], [-0.004, 0.001, 0.027], [-0.045, 0.002, 0.027], [-0.072, 0.009, 0.029], [-0.09, 0.023, 0.03], [-0.099, 0.043, 0.02], [-0.101, 0.0655, 0.0004]]), seed, 0.0013, 13), f); // the can, pressed and rounded at the back
  L.add(skin([[-0.006, 0.0005, 0.027], [-0.004, -0.0055, 0.031], [0.004, -0.007, 0.032], [0.0095, -0.004, 0.03], [0.011, 0.003, 0.026], [0.008, 0.0085, 0.022], [0.002, 0.0095, 0.021]]), M.chrome); // its rim
  L.add(sheet((u, v) => { const [a, b] = roundRect(-u, w - 0.0085, h - 0.0085, 0.0215), k = 1 - v; return [x + a * k, y + b * k, z + 0.004 + 0.011 * (1 - k * k)]; }, N, 5), M.lamp);
  for (const s of [-0.058, -0.029, 0, 0.029, 0.058]) L.add(tube([-0.05, -0.025, 0, 0.025, 0.05].map((b) => [x + s, y + b, z + 0.0045 + 0.011 * (1 - Math.max(Math.abs(s) / (w - 0.0085), Math.abs(b) / (h - 0.0085)) ** 2)]), 0.0011, 6, 4), M.glass); // flutes in the glass
  L.add(turn([[0.0001, 0.0135], [0.0052, 0.0125], [0.0056, 0.009], [0.0056, 0.0]], 8, 'z').translate(x, y - h - 0.0035, z), X.bolt); // the screw that shuts it
}

// the tank's flanks where the beams pass: pressed in to a finger's width off them, and back out above
const tucked = (g) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), w = 1 - sm((y - BY(z) - 0.03) / 0.032), lim = BX(z) - 0.0255; if (Math.abs(x) > lim) q.setX(i, Math.sign(x) * (Math.abs(x) + (lim - Math.abs(x)) * w)); } g.computeVertexNormals(); return g; };

function buildBoxer(R, grp, mat, M, number) {
  const { K, S, L } = R, { both, coil, barrel, onFork, forged, pierced, outline, nut, forkSpring, bowden, clip, handLever, pullArm, wireTo, openEnd, gauge } = T, G = SPORT.rig, d = (y) => G.wf - (y - G.rf) * Math.tan(G.rake), F = onFork(G);
  // dark red over primer, brushed on thick and rubbed through; frame and fork in the same tin
  const P = M.gilt ? M.paint : { ...M.paint, c: mix(M.paint.c, 0x3c0d08, 0.5), r: 0.54, rust: 0.42 }, trim = M.gilt ? M.accent : fin(0x8f8468, 0.7, 0.05, 0.3), tin = M.gilt ? P : { ...P, c: mix(P.c, 0x1d0b08, 0.22), p: 0, r: 0.62, rust: 0.62 }, steel = M.steel, cast = M.cast; // tin: the same on tube, no primer under it
  const lay = (g) => place(g, 0, G.rf, G.wf, -G.rake); // made upright on the front axle, laid along the fork

  // ---- frame: a closed triangle of oval tube a side. Beam, nose behind the axle, rail under the motor and down tube are one line, and in front it is straight; only the corner at the head is a pressing
  K.add(turn([[0.027, -0.098], [0.0345, -0.092], [0.032, -0.07], [0.032, 0.07], [0.0345, 0.092], [0.027, 0.098]], 18, 'y').rotateX(-G.rake).translate(...F(0, 0.566, -0.025)), P);
  for (const s of [1, -1]) {
    K.add(hand(dent(shell(), number + s, 0.0011, 12), s), P);
    beam(K, [0.32, 0.26, 0.2, 0.14, 0.07, -0.02, -0.15, -0.3, -0.45, -0.6, -0.72].map((z) => [s * BX(z), BY(z), z]).concat([[s * NOSE[0], NOSE[1], NOSE[2]]]), (t) => 0.0325 - 0.0035 * t, tin, 0.62, 26);
    beam(K, [...[0.775, 0.66, 0.55, 0.44, 0.34, 0.27].map((y) => { const [x, , z] = DT(y); return [s * x, y, z]; }), [s * 0.1205, 0.219, 0.2], [s * 0.12, 0.188, 0.145], [s * 0.12, 0.18, 0.04], [s * 0.12, 0.18, -0.2], [s * 0.1225, 0.183, -0.39], [s * 0.1265, 0.205, -0.52], [s * 0.129, 0.254, -0.65], [s * NOSE[0], NOSE[1], NOSE[2]]], (t) => 0.0325 - 0.0035 * t, tin, 0.62, 40, 11);
    K.add(new THREE.SphereGeometry(1, 14, 10).scale(0.0186, 0.0318, 0.0318).translate(s * NOSE[0], NOSE[1], NOSE[2]), tin);
    // the plate that fills the point of the triangle, and the axle bolted through it
    K.add(forged(I, [[G.rr, G.wr, 0.044], [0.35, -0.735, 0.028], [0.33, NOSE[2] + 0.012, 0.018], [0.292, -0.735, 0.02]], s * NOSE[0], 0.015, 16), tin); K.add(turn([[0.018, 0.1365], [0.0265, 0.1365], [0.0265, 0.1415], [0.012, 0.1415]].map(([r, h]) => [r, s * h]), 16).translate(0, G.rr, G.wr), steel); nut(K, [s * 0.1415, G.rr, G.wr], s, 0.0185, 0.014); nut(K, [s * 0.1375, 0.33, -0.752], s, 0.0095, 0.007);
    // what carries the motor: a lug on the down tube, two feet on the rail
    K.add(forged(I, [[0.45, DT(0.45)[2] - 0.006, 0.02], [0.395, DT(0.395)[2] - 0.006, 0.02], [0.43, 0.222, 0.017]], s * 0.0925, 0.012), cast); nut(K, [s * 0.0985, 0.43, 0.225], s, 0.0115, 0.008); for (const [y, z, h] of [[0.216, 0.105, 0.034], [0.24, -0.247, 0.082]]) K.add(rbox(0.05, h, 0.046, 0.008, s * 0.097, y, z), cast);
  }
  K.add(tube([[0, 0.795, 0.249], [0, 0.844, 0.309], [0, 0.876, 0.366], [0, 0.898, 0.426]], 0.0036, 14, 5), X.weld); // where the halves of the shell meet
  for (const [y, z, x] of [[0.184, 0.135, 0.12], [0.181, -0.315, 0.12]]) K.add(rod([-x, y, z], [x, y, z], 0.0145, 10), tin);
  K.add(rod([-0.1415, G.rr, G.wr], [0.1415, G.rr, G.wr], 0.011, 10), steel);
  { // stampings between the beams, behind the tank, and between the rails, under the gearbox: big holes to save weight, small ones for bolts
    const at = (z, h = 0) => BY(z) + 0.029 + h; K.add(thick(sheet((u, v) => { const z = -0.2 - v * 0.168 + 0.03 * v * (1 - (u * 2 - 1) ** 2); return [(u * 2 - 1) * (BX(z) - 0.004), at(z), z]; }, 8, 4), 0.005), tin);
    for (const [x, z, r] of [[0, -0.267, 0.04], [0.077, -0.235, 0.0125], [-0.077, -0.235, 0.0125]]) { K.add(turn([[0.0001, 0], [r, 0]], 18, 'y').rotateX(-0.3977).translate(x, at(z, 0.0012), z), BLACK); K.add(turn([[r - 0.001, 0.0005], [r + 0.002, 0.003], [r + 0.006, 0]], 18, 'y').rotateX(-0.3977).translate(x, at(z), z), tin); }
    K.add(rbox(0.212, 0.006, 0.22, 0.002, 0, 0.187, -0.185), tin); for (const [x, z] of [[0.055, -0.11], [-0.055, -0.11], [0, -0.185], [0.055, -0.255], [-0.055, -0.255]]) K.add(turn([[0.0001, 0], [0.026, 0]], 12, 'y').rotateX(Math.PI).translate(x, 0.1836, z), BLACK);
  }
  // ---- motor
  K.add(dent(loft([[-0.03, 0, 0.372, 0.108, 0.118, 0.62], [0.0, 0, 0.368, 0.115, 0.128, 0.58], [0.19, 0, 0.366, 0.115, 0.128, 0.58], [0.235, 0, 0.368, 0.092, 0.12, 0.62], [0.266, 0, 0.372, 0.078, 0.1, 0.8], [0.281, 0, 0.374, 0.05, 0.06, 1]], { seg: 28, sub: 2 }), 3, 0.0012, 14), ALU);
  K.add(rbox(0.17, 0.05, 0.23, 0.014, 0, 0.238, 0.1), ALU); for (let i = 0; i < 5; i++) K.add(rbox(0.178, 0.03, 0.006, 0.002, 0, 0.226, 0.015 + i * 0.042), ALU);
  K.add(turn([[0.062, 0.262], [0.066, 0.276], [0.062, 0.29], [0.045, 0.297], [0.02, 0.299], [0.0001, 0.299]], 28, 'z').translate(0, 0.392, 0), cast); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; nut(K, [Math.cos(a) * 0.076, 0.386 + Math.sin(a) * 0.086, 0.266], [0, 0, 1], 0.0068, 0.006); }
  // on top of the crankcase, up to the frame: one smooth casting, rounded in front, with the dynamo and the coils in it. A joint, two bolts and six slanting slots a side
  K.add(dent(loft([[-0.008, 0, 0.543, 0.074, 0.066, 0.5], [0.002, 0, 0.548, 0.085, 0.077, 0.36], [0.07, 0, 0.563, 0.087, 0.092, 0.34], [0.15, 0, 0.576, 0.087, 0.106, 0.36], [0.198, 0, 0.576, 0.085, 0.106, 0.48], [0.228, 0, 0.562, 0.078, 0.091, 0.66], [0.246, 0, 0.547, 0.058, 0.066, 0.85]], { seg: 28, sub: 2 }), 8, 0.0011, 13), HOUSE);
  K.add(loft([[0.5, 0, 0.118, 0.0905, 0.128, 0.5], [0.509, 0, 0.118, 0.0905, 0.128, 0.5]], { axis: 'y', seg: 28, sub: 1 }), HOUSE); K.add(loft([[0.606, 0, 0.11, 0.0885, 0.1235, 0.45], [0.61, 0, 0.11, 0.0885, 0.1235, 0.45]], { axis: 'y', seg: 28, sub: 1 }), HOUSE);
  for (const s of [1, -1]) { for (let i = 0; i < 3; i++) for (const y of [0.633, 0.6455]) K.add(slot(s, s * 0.0878, 0, 0, 0.0052, 0.024).applyMatrix4(new THREE.Matrix4().makeRotationX(0.16)).translate(0, y, 0.142 - i * 0.032), BLACK); for (const z of [0.185, 0.035]) nut(K, [s * 0.0865, 0.63, z], s, 0.0095, 0.006, BRASS); }
  for (const s of [1, -1]) {
    const c = Math.cos(UP5), q = Math.sin(UP5), z = EZ(s), out = new THREE.Matrix4().set(c, -q, 0, 0, q, c, 0, EY, 0, 0, 1, z, 0, 0, 0, 1), add = (g, f) => K.add(hand(g.applyMatrix4(out), s), f), at = (u, v, w) => { const p = V(u, v, w).applyMatrix4(out); return [p.x * s, p.y, p.z]; }; // out: along the cylinder, up from it, ahead
    add(turn([[0.094, 0.09], [0.094, 0.108], [0.086, 0.112], [0.07, 0.113]], 26), ALU); for (let i = 0; i < 4; i++) { const a = 0.785 + i * HP; add(turn([[0.0085, 0.106], [0.0085, 0.1165], [0.0045, 0.118], [0.0045, 0.124], [0.0001, 0.124]], 6).translate(0, Math.sin(a) * 0.083, Math.cos(a) * 0.083), X.bolt); }
    barrel(K, at(U0, 0, 0), { roll: -s * (HP - UP5), r: 0.074, h: HB, fins: 7, f: IRON, head: ALU, seg: 20 });
    for (const e of [1, -1]) { add(rod([0.09, 0.081, e * 0.021], [0.252, 0.074, e * 0.036], 0.0066, 9), M.chrome); add(turn([[0.0066, 0.138], [0.0102, 0.135], [0.0102, 0.116], [0.0066, 0.114]], 9).translate(0, 0.0795, e * 0.0255), RUBBER); add(turn([[0.0066, 0.222], [0.0098, 0.225], [0.0098, 0.24], [0.0066, 0.242]], 9).translate(0, 0.0755, e * 0.0335), steel); } // pushrod tubes
    // a head with two round covers, one for each valve, ribs cast across them, the plug between them
    add(loft([[U0 + HB + 0.016, 0, 0, 0.074, 0.066, 0.55], [U0 + HB + 0.036, 0, -0.002, 0.082, 0.062, 0.6], [U0 + HB + 0.041, 0, -0.002, 0.076, 0.056, 0.6]], { seg: 24, sub: 1 }).rotateY(HP), HEADS);
    for (const e of [1, -1]) { const lid = (g, f) => add(place(g, U0 + HB + 0.038, -0.006, e * 0.047, 0, e * -0.2, 0), f); lid(turn([[0.0485, -0.004], [0.0485, 0.005], [0.045, 0.0075], [0.0455, 0.026], [0.039, 0.042], [0.022, 0.051], [0.0001, 0.0525]], 20), HEADS); for (const y of [-0.03, -0.01, 0.01, 0.03]) { const k = Math.sqrt(1 - (y / 0.053) ** 2); lid(loft([[y - 0.0021, 0.006, 0, 0.051 * k, 0.0505 * k, 0.85], [y + 0.0021, 0.006, 0, 0.051 * k, 0.0505 * k, 0.85]], { axis: 'y', seg: 15, sub: 1 }), HEADS); } for (const y of [0.02, -0.02]) { lid(turn([[0.0075, 0.045], [0.0075, 0.0545], [0.0045, 0.0555], [0.0045, 0.0605], [0.0001, 0.0605]], 6).translate(0, y, 0), X.bolt); } }
    // plug and lead
    add(turn([[0.0001, 0.05], [0.0075, 0.048], [0.0085, 0.03], [0.0085, 0.008], [0.0115, 0.0075], [0.0115, -0.004]], 8, 'y').rotateZ(-0.95).translate(0.262, 0.03, 0), fin(0xb9b0a0, 0.4)); { const a = at(0.302, 0.058, 0); K.add(tube([a, [a[0] - s * 0.012, a[1] + 0.05, a[2] - 0.004], [s * 0.2, 0.535, z + 0.006], [s * 0.12, 0.566, 0.106], [s * 0.084, 0.567, 0.1]], 0.0036, 18, 5), RUBBER); K.add(turn([[0.0095, 0.086], [0.0085, 0.093], [0.0036, 0.096]].map(([r, h]) => [r, s * h]), 9).translate(0, 0.567, 0.1), RUBBER); }
    // breathing in: out of the back of the head, up and over the cylinder to the one carburettor in the middle
    { const a = at(0.232, 0.045, -0.052), b = at(0.232, 0.05, -0.086), W = [a, b, [s * 0.212, 0.482, 0.0], [s * 0.15, 0.546, -0.034], [s * 0.07, 0.568, -0.045], [0, 0.57, -0.045]]; K.add(tube(W, 0.0155, 18, 9), ALU); clampOn(K, W, 0.0155, 0.64); K.add(turn([[0.0155, -0.004], [0.026, -0.004], [0.026, 0.005], [0.0155, 0.006]], 12, 'z').translate(b[0], b[1] - 0.001, b[2] + 0.018), cast); }
    // crash bar: round the cylinder in one bend, clamped to the down tube and to the rail
    { const c = DT(0.5), w = [[c[0] + 0.022, 0.5, c[2] + 0.004], [0.155, 0.507, 0.349], [0.256, 0.478, 0.33], [0.328, 0.402, 0.274], [0.332, 0.335, 0.242], [0.275, 0.258, 0.214], [0.18, 0.196, 0.18], [0.132, 0.182, 0.158]].map(([x, y, Z]) => [s * x, y, Z]); K.add(tube(w, 0.0112, 24, 7), steel); K.add(place(loft([[-0.016, 0, 0, 0.0245, 0.0365, 1], [0.016, 0, 0, 0.0245, 0.0365, 1]], { axis: 'y', seg: 16, sub: 1 }), s * c[0], 0.5, c[2], TILT, 0, s * 0.1407), cast); K.add(loft([[0.134, s * 0.12, 0.1855, 0.0235, 0.0365, 1], [0.166, s * 0.12, 0.1895, 0.0235, 0.0365, 1]], { seg: 16, sub: 1 }), cast); }

  }
  K.add(turn([[0.0001, 0.147], [0.015, 0.146], [0.0165, 0.143], [0.0165, 0.134], [0.011, 0.133], [0.011, 0.1]], 10).translate(0, 0.452, 0.215), BRASS);
  // the gearbox hangs on the back of it, clutch between them, and carries the carburettor and the drum it breathes through
  K.add(turn([[0.1, -0.058], [0.128, -0.05], [0.131, -0.044], [0.131, -0.03], [0.118, -0.022]], 32, 'z').translate(0, 0.366, 0), cast); K.add(dent(loft([[-0.05, 0, 0.366, 0.1, 0.112, 0.5], [-0.09, 0, 0.366, 0.094, 0.106, 0.45], [-0.26, 0, 0.366, 0.094, 0.106, 0.45], [-0.3, 0, 0.368, 0.082, 0.092, 0.55], [-0.306, 0, 0.368, 0.055, 0.06, 0.8]], { seg: 26, sub: 2 }), 9, 0.0012, 14), ALU);
  for (const z of [-0.115, -0.155, -0.195, -0.235]) K.add(loft([[z - 0.004, 0, 0.366, 0.0985, 0.1105, 0.45], [z + 0.004, 0, 0.366, 0.0985, 0.1105, 0.45]], { seg: 26, sub: 1 }), ALU);
  for (const s of [1, -1]) { const y = s > 0 ? 0.375 : 0.37, z = s > 0 ? -0.235 : -0.135; K.add(turn([[0.048, 0.092], [0.048, 0.103], [0.04, 0.109], [0.018, 0.111], [0.0001, 0.111]].map(([r, h]) => [r, s * h]), 22).translate(0, y, z), cast); for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.5; nut(K, [s * 0.104, y + Math.sin(a) * 0.041, z + Math.cos(a) * 0.041], s, 0.0062, 0.005); } }
  K.add(turn([[0.0001, 0.478], [0.03, 0.478], [0.03, 0.49], [0.022, 0.493], [0.022, 0.53], [0.027, 0.535], [0.027, 0.545], [0.019, 0.55], [0.019, 0.6], [0.022, 0.603], [0.022, 0.615], [0.007, 0.622], [0.0001, 0.622]], 18, 'y').translate(0, 0, -0.045), cast); K.add(turn([[0.0001, -0.02], [0.021, -0.02], [0.021, 0.016], [0.0001, 0.018]], 16, 'y').translate(0.028, 0.553, -0.05), BRASS);
  K.add(rod([0, 0.566, -0.06], [0, 0.552, -0.12], 0.02, 12), RUBBER); K.add(dent(turn([[0.0001, -0.09], [0.026, -0.09], [0.03, -0.084], [0.05, -0.082], [0.057, -0.076], [0.057, 0.076], [0.05, 0.082], [0.03, 0.084], [0.026, 0.09], [0.0001, 0.09]], 24), 6, 0.0012, 13).translate(0, 0.539, -0.17), tin);
  for (const s of [1, -1]) { nut(K, [s * 0.09, 0.539, -0.17], s, 0.011, 0.007); K.add(turn([[0.056, s * 0.04 - 0.007], [0.0585, s * 0.04 - 0.005], [0.0585, s * 0.04 + 0.005], [0.056, s * 0.04 + 0.007]], 26).translate(0, 0.539, -0.17), X.bolt); K.add(forged(I, [[0.49, -0.17, 0.012], [0.462, -0.145, 0.014], [0.462, -0.195, 0.014]], s * 0.04, 0.007), cast); }
  // three little cans under the left beam: spare bulbs, plugs, points
  K.add(forged(I, [[0.545, -0.118, 0.014], [0.492, -0.135, 0.014], [0.53, -0.188, 0.014], [0.48, -0.18, 0.014]], 0.0925, 0.004), tin); for (const [y, z] of [[0.549, -0.116], [0.494, -0.142], [0.5265, -0.178]]) K.add(turn([[0.0245, 0.094], [0.0245, 0.121], [0.0262, 0.122], [0.0262, 0.129], [0.023, 0.132], [0.0001, 0.133]], 13).translate(0, y, z), tin);
  // kick start on the left
  K.add(forged(I, [[0.375, -0.235, 0.017], [0.482, -0.278, 0.0095]], 0.121, 0.013), steel); nut(K, [0.1275, 0.375, -0.235], 1, 0.011, 0.008); K.add(rod([0.115, 0.482, -0.278], [0.137, 0.482, -0.278], 0.0085, 8), steel); K.add(turn([[0.0001, 0.136], [0.0125, 0.137], [0.0125, 0.186], [0.0001, 0.188]], 12).translate(0, 0.482, -0.278), RUBBER);

  // ---- shaft drive on the right: gaiter, a housed shaft, and a bevel box with the back brake in it
  { const x = -0.118, a = [x * 0.72, 0.366, -0.29], b = [x, 0.352, -0.36], c = [x, 0.33, -0.6]; K.add(tube([a, b], (t) => (0.034 - 0.004 * Math.abs(Math.sin(t * 15.7))) * (t > 0.95 ? 0.62 : 1), 12, 12), RUBBER); K.add(rod(b, c, 0.0205, 12), tin); K.add(tube([[x, 0.3315, -0.565], [x, 0.3305, -0.585], [x + 0.004, 0.3295, -0.6]], (t) => 0.0235 + 0.004 * sm((t - 0.45) * 5), 6, 14), ALU); for (const t of [0.06, 0.93]) clampOn(K, [b, c], 0.0205, t);
    K.add(dent(turn([[0.105, -0.078], [0.109, -0.083], [0.109, -0.088], [0.098, -0.0915], [0.092, -0.101], [0.07, -0.1055], [0.04, -0.108], [0.036, -0.122], [0.0001, -0.122]], 30), 4, 0.001, 14).translate(0, G.rr, G.wr), CASE); for (let i = 0; i < 9; i++) { const q = i * 0.698 + 0.2; nut(K, [-0.088, G.rr + Math.sin(q) * 0.101, G.wr + Math.cos(q) * 0.101], -1, 0.0062, 0.006); }
    for (let i = -2; i <= 2; i++) K.add(rbox(0.022, 0.006, 0.15 - Math.abs(i) * 0.02, 0.002, -0.0965, G.rr + i * 0.026, G.wr), CASE); K.add(turn([[0.0001, 0.018], [0.0105, 0.018], [0.0105, 0.006], [0.014, 0.005], [0.014, -0.004]], 6, 'y').rotateZ(0.7).translate(-0.108, G.rr + 0.078, G.wr - 0.02), X.bolt); }
  K.add(turn([[0.03, 0.04], [DRUM, 0.042], [0.104, 0.048], [0.104, 0.054], [DRUM, 0.057], [DRUM, 0.064], [0.104, 0.067], [0.104, 0.074], [DRUM, 0.077], [0.06, 0.082], [0.02, 0.083], [0.02, 0.129]], 34).translate(0, G.rr, G.wr), cast); // the other side of the back hub
  // pedal on the right, a rod back past the shaft to the brake lever; a rocking lever for the left foot
  { const x = -0.156; K.add(rod([-0.1, 0.27, -0.03], [x - 0.004, 0.27, -0.03], 0.0085, 8), steel); K.add(tube([[x + 0.002, 0.27, -0.03], [x - 0.018, 0.266, 0.004], [-0.2, 0.286, 0.036], [-0.212, 0.345, 0.052]], 0.0075, 14, 7), steel); K.add(rbox(0.05, 0.01, 0.038, 0.004, -0.222, 0.35, 0.05, -0.25), RUBBER); K.add(forged(I, [[0.27, -0.03, 0.013], [0.306, -0.036, 0.008]], x, 0.008), steel);
    K.add(rod([x, 0.306, -0.036], [x, 0.329, -0.616], 0.0038, 6), M.chrome); K.add(forged(I, [[0.283, -0.618, 0.011], [0.329, -0.627, 0.0075]], x, 0.007), steel); nut(K, [x, 0.329, -0.616], [0, 0, 1], 0.0075, 0.008, BRASS); K.add(rod([-0.09, 0.283, -0.618], [x - 0.004, 0.283, -0.618], 0.0075, 8), steel); }
  K.add(tube([[0.1, 0.33, -0.08], [0.135, 0.33, -0.08], [0.185, 0.335, -0.03], [0.205, 0.362, 0.0]], 0.007, 12, 7), steel); K.add(rod([0.193, 0.363, 0.002], [0.235, 0.363, -0.004], 0.0095, 9), RUBBER);

  // ---- both pipes into one: each loops forward out of its head and runs back along its rail, the right one crosses under the gearbox; they meet in front of a flat silencer in the back corner of the frame
  { const port = (s) => { const c = Math.cos(UP5), q = Math.sin(UP5), u = 0.224, v = -0.012; return [s * (u * c - v * q), EY + u * q + v * c, EZ(s) + 0.05]; }, a = port(1), b = port(-1), Y = [0.176, 0.224, -0.262], R1 = 0.0215;
    const loop = (p, s) => [p, [p[0] + s * 0.003, p[1] - 0.003, 0.226], [s * 0.232, 0.326, 0.268], [s * 0.218, 0.253, 0.24], [s * 0.188, 0.218, 0.13]], l = [...loop(a, 1), [0.175, 0.213, 0.02], [0.173, 0.213, -0.15], Y], r = [...loop(b, -1), [-0.171, 0.214, 0.03], [-0.15, 0.222, -0.035], [-0.09, 0.236, -0.085], [0.0, 0.2365, -0.115], [0.09, 0.2365, -0.15], [0.15, 0.226, -0.205], Y];
    const hue = (o) => ({ ...SOOT, c: (x, y, z) => { const D = Math.hypot(x - o[0], y - o[1], z - o[2]); return mix(D < 0.1 ? mix(0x4f5260, 0x7a5636, clamp(D / 0.1, 0, 1)) : mix(0x7a5636, 0x4a3d33, clamp((D - 0.1) / 0.25, 0, 1)), 0x2e2a27, clamp(noise3(x * 30, y * 26, z * 30) * 1.5 - 0.45, 0, 0.8)); } });
    K.add(tube(l, R1, 30, 9), hue(a)); K.add(tube(r, (t) => R1 - 0.0025 * sm((t - 0.45) * 8), 42, 9), hue(b));
    for (const p of [a, b]) { K.add(turn([[0.02, 0.011], [0.036, 0.011], [0.0375, 0.016], [0.031, 0.0175], [0.031, 0.021], [0.0375, 0.0225], [0.036, 0.028], [0.029, 0.03], [0.022, 0.037]], 16, 'z').translate(p[0], p[1], p[2]), cast); } // finned ring nuts
    { const w = [[0.176, 0.222, -0.235], Y, [0.179, 0.243, -0.32], [0.181, 0.282, -0.372]]; K.add(tube(w, (t) => 0.024 + 0.004 * t, 10, 11), SOOT); clampOn(K, w, 0.0252, 0.3); }
    // the silencer fills the point of the frame: high in front, narrow at the back, a stub of a tail under the axle; a shield with long slots over it, for the leg
    const can = [[-0.357, 0.181, 0.316, 0.016, 0.046, 0.65], [-0.368, 0.182, 0.32, 0.025, 0.072, 0.5], [-0.4, 0.182, 0.3235, 0.027, 0.079, 0.5], [-0.5, 0.182, 0.314, 0.027, 0.066, 0.5], [-0.6, 0.182, 0.295, 0.025, 0.044, 0.55], [-0.632, 0.182, 0.287, 0.018, 0.03, 0.7]]; K.add(dent(loft(can, { seg: 24, sub: 2 }), number, 0.0016, 11), SOOT);
    K.add(tube([[0.182, 0.288, -0.61], [0.183, 0.28, -0.65], [0.185, 0.27, -0.69], [0.187, 0.26, -0.722]], (t) => 0.0155 + 0.001 * t, 8, 11), SOOT); K.add(turn([[0.0001, 0], [0.0145, 0]], 12, 'z').rotateX(-0.29).translate(0.18705, 0.2598, -0.7226), BLACK);
    { const up = (z) => { const n = can.length - 1; let i = 1; while (i < n - 1 && z < can[i + 1][0]) i++; const [A, B] = [can[i], can[i + 1]], t = sm((A[0] - z) / (A[0] - B[0])) * 0.35 + 0.65 * ((A[0] - z) / (A[0] - B[0])); return [A[2] + (B[2] - A[2]) * t, A[4] + (B[4] - A[4]) * t]; }, at = (u, v, h = 0) => { const Z = -0.366 - u * 0.248, [c, k] = up(clamp(Z, -0.632, -0.37)), q = v * 2 - 1, e = Math.min(1, u * 9 + 0.55, (1 - u) * 9 + 0.6); return [0.2145 + h - 0.011 * Math.abs(q) ** 4 - 0.009 * (1 - Math.min(1, u * 8, (1 - u) * 8)) ** 2, c + q * (k - 0.004) * e, Z]; };
      K.add(thick(sheet((u, v) => at(u, v), 13, 6), 0.0022), tin); for (let i = 0; i < 6; i++) { const v = 0.13 + i * 0.148, e = (d) => Array.from({ length: 7 }, (_, j) => at(0.1 + (j / 6) * (0.78 - Math.abs(i - 2.5) * 0.03), v + d, 0.0012)), lo = e(-0.026), hi = e(0.026); K.add(sheet((u, w) => { const j = Math.round(u * 6), a = lo[j], b = hi[j], k = j === 0 || j === 6 ? 0.5 : w; return a.map((q, m) => q + (b[m] - q) * k); }, 6, 1), BLACK); }
      for (const [u, v] of [[0.05, 0.16], [0.05, 0.84], [0.95, 0.5]]) nut(K, at(u, v, 0.001), 1, 0.0062, 0.004); }
    for (const [z, y] of [[-0.395, 0.408], [-0.545, 0.356]]) { const e = [0.152, BY(z) - 0.012, z - 0.006]; K.add(tube([[0.181, y - 0.012, z], [0.176, (y + e[1]) / 2 + 0.004, z], e], 0.0062, 6, 6), steel); nut(K, [0.147, e[1], e[2]], 1, 0.011, 0.009); } K.add(rod([0.146, 0.232, -0.585], [0.176, 0.262, -0.585], 0.006, 6), steel); }
  // ---- tank: a wedge hung between the two beams, its flanks pressed in so that they pass outside it, and it runs out where they pass the saddle. Rubber on its cheeks where the knees go, a lid over the tools, a gate for the gears on the right
  const tk = dent(tucked(loft([[0.35, 0, 0.872, 0.026, 0.028, 0.95], [0.338, 0, 0.868, 0.048, 0.047, 0.86], [0.295, 0, 0.85, 0.071, 0.069, 0.76], [0.19, 0, 0.81, 0.089, 0.087, 0.72], [0.05, 0, 0.77, 0.1, 0.085, 0.72], [-0.07, 0, 0.721, 0.102, 0.072, 0.74], [-0.145, 0, 0.678, 0.092, 0.053, 0.8], [-0.186, 0, 0.654, 0.064, 0.032, 0.9], [-0.196, 0, 0.648, 0.03, 0.015, 1]], { seg: 44, sub: 3 })), number, 0.002, 9, [[0.1, 0.84, 0.24, 0.06, 0.007], [-0.09, 0.83, 0.05, 0.05, 0.006]]), ts = new Skin([tk]); K.add(tk, P);
  for (const s of [1, -1]) {
    const sl = Math.atan(0.42), knee = (u, v, h) => { const z = 0.052 - u * 0.17, y = BY(z) + 0.073 + (v - 0.5) * (0.062 - 0.012 * Math.abs(u * 2 - 1) ** 3); ts.lift = h; const p = ts.hit(V(s * 0.3, y, z), V(-s, 0, 0)); return p ? p.toArray() : [s * 0.09, y, z]; };
    { const E = [0, 0.05, 0.14, 0.32, 0.5, 0.68, 0.86, 0.95, 1], F2 = [0, 0.09, 0.25, 0.5, 0.75, 0.91, 1], G2 = F2.map((v, j) => E.map((u, i) => knee(u, v, i === 0 || i === 8 || j === 0 || j === 6 ? -0.001 : i === 1 || i === 7 || j === 1 || j === 5 ? 0.007 : 0.0095))); K.add(sheet((u, v) => G2[Math.round(v * 6)][Math.round((s > 0 ? u : 1 - u) * 8)], 8, 6), RUBBER);
      for (const v of [0.3, 0.5, 0.7]) K.add(tube([0.12, 0.37, 0.63, 0.88].map((u) => knee(u, v, 0.0098)), 0.0026, 10, 4), BLACK); }
    T.stripe(K, ts, trim, s, [[0.862, 0.3], [0.82, 0.2], [0.786, 0.12], [0.763, 0.065]], 3); T.stripe(K, ts, trim, s, [[0.892, 0.3], [0.866, 0.2], [0.826, 0.05], [0.767, -0.09]], 3);
    for (const z of [0.262, -0.135]) { const y = BY(z) + 0.0335, x = BX(z); K.add(rbox(0.044, 0.006, 0.03, 0.002, s * (x - 0.013), y + 0.001, z, -sl), tin); nut(K, [s * (x + 0.001), y + 0.003, z], [0, 0.92, -0.39], 0.0082, 0.006); } // what holds it down
  }
  const down = (x, z, h) => { ts.lift = 0; const p = ts.hit(V(x, 1.2, z), V(0, -1, 0)); return [x, (p ? p.y : 0.8) + h, z]; }, deck = Array.from({ length: 9 }, (_, j) => Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1, v = j / 8, k = Math.abs(u) > 0.99 || j % 8 === 0, q = (1 - Math.abs(u) ** 3 * 0.1) * 0.074, w = Math.abs(v * 2 - 1); return down(u * q * (1 - 0.12 * w ** 6), 0.055 - v * 0.165 + 0.004 * u * u * (v < 0.5 ? -1 : 1), k ? -0.002 : 0.0085); }));
  K.add(sheet((u, v) => deck[Math.round(v * 8)][Math.round(u * 8)], 8, 8), P); K.add(tube([...deck[0], ...deck.slice(1, 8).map((r) => r[8]), ...deck[8].slice().reverse(), ...deck.slice(1, 8).reverse().map((r) => r[0]), deck[0][0]], 0.0028, 32, 4), X.weld); K.add(turn([[0.013, 0.006], [0.0145, 0.011], [0.0135, 0.017], [0.0001, 0.019]], 14, 'y').rotateX(-0.45).translate(...down(0, 0.03, 0)), BRASS);
  K.add(turn([[0.044, -0.008], [0.046, 0.003], [0.044, 0.012], [0.036, 0.0165], [0.0001, 0.0185]], 26, 'y').rotateX(-0.12).translate(...down(0, 0.2, 0.002)), cast); K.add(rbox(0.066, 0.008, 0.01, 0.003, 0, down(0, 0.2, 0)[1] + 0.0215, 0.2, -0.12, 0.5), steel);
  { // the gate, its lever with a ball on it, and the rod down to the gearbox
    const x = -0.1395, k = (y, z) => [x, y, z]; K.add(forged(I, [[0.86, 0.105, 0.01], [0.862, 0.235, 0.01], [0.822, 0.235, 0.01], [0.82, 0.105, 0.01]], x + 0.001, 0.004), steel); K.add(slot(-1, x - 0.0014, 0.836, 0.17, 0.0085, 0.104), BLACK); for (const z of [0.1225, 0.154, 0.186, 0.2175]) K.add(slot(-1, x - 0.0014, 0.8475, z, 0.0155, 0.0085), BLACK); for (const z of [0.112, 0.226]) { K.add(tube([[-BX(z) + 0.006, BY(z) - 0.012, z], [x + 0.016, BY(z) + 0.012, z], [x + 0.001, 0.824, z]], 0.0058, 8, 6), steel); nut(K, k(0.824, z), -1, 0.0072, 0.005); }
    K.add(tube([[x - 0.006, 0.725, 0.128], [x - 0.008, 0.8, 0.143], [x - 0.012, 0.862, 0.157], [x - 0.02, 0.905, 0.166]], (t) => 0.0068 - 0.0018 * t, 12, 8), M.chrome); K.add(turn([[0.0001, -0.0165], [0.01, -0.013], [0.0155, -0.004], [0.0155, 0.005], [0.01, 0.0135], [0.0001, 0.0165]], 14, 'y').translate(x - 0.022, 0.914, 0.168), fin(0x141210, 0.3));
    K.add(turn([[0.0001, -0.013], [0.012, -0.012], [0.012, 0.012], [0.0001, 0.013]], 12).translate(x - 0.004, 0.727, 0.128), steel); K.add(rod([-0.09, 0.731, 0.127], [x - 0.01, 0.727, 0.128], 0.0075, 8), steel); for (const [X0, y, z] of [[0.728, 0.128], [0.739, 0.189], [BY(0.112) - 0.009, 0.112], [BY(0.226) - 0.009, 0.226]].map(([y, z]) => [-BX(z) - 0.0195, y, z])) K.add(turn([[0.0095, -0.0085], [0.013, -0.006], [0.0155, 0.004]], 12).translate(X0, y, z), X.weld); K.add(rod([x - 0.004, 0.7, 0.121], [-0.116, 0.464, -0.246], 0.0052, 7), M.chrome); K.add(forged(I, [[0.727, 0.128, 0.011], [0.699, 0.121, 0.0085]], x + 0.006, 0.006), steel); K.add(forged(I, [[0.44, -0.082, 0.009], [0.41, -0.125, 0.0125]], -0.106, 0.007), steel); for (const p of [[x - 0.007, 0.7, 0.121], [-0.115, 0.442, -0.082]]) nut(K, p, -1, 0.0085, 0.006);
    // a second one behind it, for the slow gears and backwards
    K.add(tube([[x - 0.006, 0.737, 0.19], [x - 0.009, 0.79, 0.204], [x - 0.012, 0.838, 0.214]], (t) => 0.0064 - 0.0014 * t, 8, 7), M.chrome); K.add(turn([[0.0001, -0.0135], [0.0085, -0.0105], [0.0128, -0.003], [0.0128, 0.004], [0.0085, 0.011], [0.0001, 0.0135]], 12, 'y').translate(x - 0.0125, 0.847, 0.2155), fin(0x4a1410, 0.3)); K.add(turn([[0.0001, -0.013], [0.0115, -0.012], [0.0115, 0.012], [0.0001, 0.013]], 12).translate(x - 0.004, 0.737, 0.19), steel); K.add(rod([-0.08, 0.741, 0.189], [x - 0.01, 0.737, 0.19], 0.0072, 8), steel);
    K.add(rod([x - 0.004, 0.712, 0.184], [-0.112, 0.442, -0.082], 0.0048, 7), M.chrome); K.add(forged(I, [[0.737, 0.19, 0.0105], [0.711, 0.184, 0.0085]], x + 0.006, 0.006), steel); K.add(forged(I, [[0.462, -0.246, 0.0085], [0.425, -0.262, 0.0125]], -0.106, 0.007), steel); nut(K, [-0.115, 0.464, -0.246], -1, 0.008, 0.006); }

  // ---- saddle: a rubber skin on a steel frame, hinged at its nose on a stirrup behind the tank, riding on two springs that stand on the plate between the beams
  { const y0 = 0.803, z0 = -0.33, ln = 0.32, w = 0.152, half = (v) => (0.03 + (w - 0.03) * sm((v - 0.1) * 1.55)) * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.max(0, (v - 0.72) / 0.285), 2))) * Math.min(1, 0.45 + v * 7), top = (u, v, h = 0) => { const s = u * 2 - 1; return [s * half(v), y0 + h + 0.034 * sm((v - 0.55) * 2.4) - 0.02 * (1 - v) ** 4 - Math.abs(s) ** 2.6 * (0.02 + 0.04 * (1 - v * 0.6)) - 0.014 * Math.sin(v * 3.1) * (1 - s * s), z0 + ln * (0.55 - v)]; };
    K.add(thick(sheet((u, v) => top(u, v), 12, 13), 0.014), fin(0x1d1a17, 0.8)); for (const v of [0.52, 0.6, 0.68, 0.76, 0.84]) K.add(tube([0.12, 0.3, 0.5, 0.7, 0.88].map((u) => top(u, v, 0.0025)), 0.0036, 10, 4), RUBBER); // ribs, for the rain to run off
    K.add(tube([[0.018, 0.752, -0.205], [0.066, 0.748, -0.28], [0.112, 0.762, -0.39], [0.075, 0.782, -0.485], [0, 0.788, -0.502], [-0.075, 0.782, -0.485], [-0.112, 0.762, -0.39], [-0.066, 0.748, -0.28], [-0.018, 0.752, -0.205]], 0.0085, 30, 6), steel); K.add(rbox(0.216, 0.012, 0.034, 0.004, 0, 0.756, -0.363), steel); K.add(rbox(0.044, 0.032, 0.036, 0.008, 0, 0.747, -0.203), cast); K.add(rod([-0.036, 0.75, -0.203], [0.036, 0.75, -0.203], 0.0085, 9), steel); for (const s of [1, -1]) { K.add(forged(I, [[0.75, -0.203, 0.0125], [BY(-0.222) + 0.034, -0.222, 0.018]], s * 0.0275, 0.007), tin); nut(K, [s * 0.031, 0.75, -0.203], s, 0.0125, 0.007); }
    for (const s of [1, -1]) { const y = BY(-0.334) + 0.036; coil(K, [s * 0.079, y + 0.004, -0.336], [s * 0.081, 0.748, -0.363], 0.028, 5.5, 0.0058, fin(0x3b3632, 0.42, 0.85, 0.5), { belly: 0.34, cups: X.plate }); } }

  // ---- mudguards deep enough for a wet field
  const deep = (v) => 0.03 + 0.062 * sm(Math.min(v * 5, (1 - v) * 4)); mudguard(K, P, [0, G.rr, G.wr], 0.383, 0.101, [-1.95, 1.15], deep, trim, number + 3); mudguard(L, P, [0, G.rf, G.wf], 0.367, 0.0835, [-1.78, 0.78], (v) => deep(v) * 0.92, trim, number + 5);
  for (const s of [1, -1]) { // stays: to the axles, and forward to the frame
    K.add(tube([[s * 0.105, 0.462, -1.022], [s * 0.121, 0.408, -0.92], [s * 0.1385, 0.342, -0.803]], 0.0068, 10, 6), tin); nut(K, [s * 0.11, 0.46, -1.018], s, 0.0095, 0.006); nut(K, [s * 0.144, 0.342, -0.803], s, 0.0105, 0.007); K.add(rod([s * 0.131, BY(-0.505) + 0.026, -0.505], [s * 0.1035, 0.575, -0.505], 0.0072, 7), tin); nut(K, [s * 0.107, 0.572, -0.505], s, 0.009, 0.006);
    L.add(tube([[s * 0.0875, 0.3, 0.382], [s * 0.098, 0.3, 0.5], [s * 0.1085, G.rf - 0.004, G.wf - 0.02]], 0.0062, 10, 6), tin); nut(L, [s * 0.092, 0.3, 0.386], s, 0.0095, 0.006); L.add(tube([[s * 0.0885, 0.553, 0.926], [s * 0.1, 0.452, 0.832], [s * 0.1085, G.rf + 0.006, G.wf + 0.018]], 0.0062, 10, 6), tin); nut(L, [s * 0.092, 0.55, 0.923], s, 0.0095, 0.006);
  }
  // carrier over the back wheel, with a loop to hold on to; a lamp at the end of the guard
  both(K, [[0.127, BY(-0.43) + 0.022, -0.43], [0.117, 0.6, -0.447], [0.1, 0.7, -0.477], [0.088, 0.742, -0.53], [0.088, 0.748, -0.6], [0.088, 0.748, -0.86], [0.05, 0.75, -0.895], [0, 0.75, -0.9]], 0.0085, steel, 26, 6); for (const z of [-0.6, -0.69, -0.78]) K.add(rod([-0.088, 0.748, z], [0.088, 0.748, z], 0.0065, 7), steel); both(K, [[0.088, 0.746, -0.815], [0.117, 0.62, -0.765], [0.131, 0.5, -0.735], [0.1315, BY(-0.722) + 0.026, -0.722]], 0.0082, tin, 12, 7); K.add(tube([[-0.075, 0.75, -0.565], [-0.078, 0.815, -0.558], [-0.045, 0.836, -0.556], [0.045, 0.836, -0.556], [0.078, 0.815, -0.558], [0.075, 0.75, -0.565]], 0.0085, 24, 7), steel);
  if (!R.bare) { bedroll(K, 0, 0.822, -0.735, 0.34, 0.066, number); for (const s of [1, -1]) K.add(tube([[s * 0.078, 0.752, -0.655], [s * 0.078, 0.83, -0.663], [s * 0.078, 0.892, -0.735], [s * 0.078, 0.83, -0.807], [s * 0.078, 0.752, -0.815]], 0.0045, 14, 4), X.rope); }
  { const a = -1.33, y = G.rr + Math.cos(a) * 0.383, z = G.wr + Math.sin(a) * 0.383; K.add(turn([[0.0001, -0.03], [0.02, -0.03], [0.026, -0.018], [0.027, 0.006], [0.0225, 0.01]], 16, 'z').rotateY(Math.PI).translate(0, y + 0.006, z - 0.006), cast); K.add(turn([[0.0001, 0.014], [0.014, 0.0125], [0.0225, 0.006]], 16, 'z').rotateY(Math.PI).translate(0, y + 0.006, z - 0.008), M.tail); K.add(rbox(0.19, 0.115, 0.004, 0.0015, 0, y - 0.115, z - 0.012, -0.12), X.plate); for (const s of [1, -1]) nut(K, [s * 0.06, y - 0.085, z - 0.012], [0, 0, -1], 0.0075, 0.005); }

  // ---- a pressed box on the right with straps round it, and a flat one for the tools over the silencer. Both carry the number
  { const B = (g, m) => K.add(place(g, -0.192, 0.575, -0.735, 0, 0, 0.03), m); B(dent(rbox(0.098, 0.215, 0.27, 0.02), number, 0.0028, 11), P); B(rbox(0.107, 0.05, 0.278, 0.014, 0, 0.094, 0), P); for (const z of [-0.078, 0.078]) { B(rbox(0.105, 0.224, 0.02, 0.004, -0.0005, 0, z), X.leather); B(rbox(0.006, 0.026, 0.028, 0.002, -0.054, 0.05, z), BRASS); }
    for (const z of [-0.8, -0.66]) K.add(rod([-0.15, 0.672, z], [-0.09, 0.746, z], 0.007, 7), steel); K.add(rod([-0.178, 0.476, -0.69], [-0.138, BY(-0.69) + 0.022, -0.69], 0.007, 7), steel);
    const Q = (g, m) => K.add(place(g, 0.148, 0.668, -0.565, 0.07, 0, -0.05), m); Q(dent(rbox(0.062, 0.112, 0.225, 0.016), number + 8, 0.002, 12), P); Q(rbox(0.069, 0.03, 0.23, 0.009, 0, 0.046, 0), P); Q(rbox(0.012, 0.03, 0.022, 0.003, 0.034, 0.026, 0), BRASS); for (const z of [-0.5, -0.63]) K.add(rod([0.085, 0.71, z], [0.125, 0.7, z], 0.006, 6), steel); }
  decals(grp, numberMat(number), 0.125, [[-0.2508, 0.558, -0.735, 0, -HP, -0.03], [0.1802, 0.655, -0.566, -0.05, HP, 0]]);

  // ---- fork: two oval tubes, thin at the axle, thick at the top and closed with a dome, one frame with the bridge between them. Four links carry it on the steering head, one spring stands in front
  const lo = 0.452, hi = 0.655, b1 = 0.026, b0 = -0.052, xl = 0.1265, yz = (a, b) => F(0, a, b).slice(1), bs = 0.079;
  for (const s of [1, -1]) {
    L.add(hand(lay(dent(loft([[-0.036, 0.1, 0.0, 0.0075, 0.019, 0.9], [-0.004, 0.1, 0.0, 0.0125, 0.033, 0.8], [0.06, 0.1005, 0.003, 0.0125, 0.0275, 0.8], [0.22, 0.1015, 0.01, 0.0135, 0.034, 0.8], [0.4, 0.1025, 0.014, 0.0148, 0.0415, 0.8], [0.54, 0.102, 0.014, 0.0188, 0.0455, 0.86], [0.645, 0.102, 0.012, 0.02, 0.0455, 0.9], [0.677, 0.102, 0.011, 0.0165, 0.038, 0.95], [0.697, 0.102, 0.01, 0.0075, 0.018, 1]], { axis: 'y', seg: 20, sub: 2 }), number + s, 0.0012, 12)), s), P);
    // links and the spindles they turn on
    for (const h of [lo, hi]) { const rear = [h + 0.012, b0], eye = [h, b1]; give(R, 'S', (Q) => Q.add(forged(F, [[...rear, 0.0155], [...eye, 0.0155]], s * xl, 0.0095), cast), { kind: 'swing', pin: yz(...rear), eye: yz(...eye), to: (c) => yz(eye[0] + c, eye[1]) }); nut(S, F(s * (xl + 0.0048), ...rear), s, 0.0135, 0.009); nut(L, F(s * (xl + 0.0048), ...eye), s, 0.0135, 0.009); L.add(rod(F(s * 0.108, ...eye), F(s * (xl + 0.006), ...eye), 0.0085, 8), steel); }
    // friction damper on the lower pair
    S.add(turn([[0.0001, 0.018], [0.008, 0.017], [0.022, 0.014], [0.024, 0.009], [0.024, 0.005]].map(([r, h]) => [r, s * h]), 9).translate(...F(s * xl, lo + 0.012, b0)), RUBBER);
  }
  for (const h of [lo, hi]) { S.add(rod(F(-xl, h + 0.012, b0), F(xl, h + 0.012, b0), 0.0095, 10), steel); S.add(forged(F, [[h + 0.012, b0, 0.0165], [h + 0.012, -0.022, 0.024]], 0, 0.078), cast); }
  L.add(lay(rbox(0.19, 0.02, 0.05, 0.006, 0, 0.412, 0.026)), P); L.add(lay(rbox(0.11, 0.018, 0.052, 0.006, 0, 0.41, 0.064)), P); for (const s of [1, -1]) L.add(lay(turn([[0.0001, 0.005], [0.006, 0.0045], [0.0068, 0]], 6, 'y').translate(s * 0.066, 0.422, 0.026)), X.bolt);
  S.add(forged(F, [[0.602, -0.02, 0.018], [0.604, bs, 0.012]], 0, 0.056), cast); L.add(turn([[0.0001, 0.012], [0.04, 0.012], [0.04, 0.006], [0.022, 0.001], [0.0001, 0.001]], 18, 'y').rotateX(-G.rake).translate(...F(0, 0.418, bs)), cast);
  forkSpring(R, F, 0, bs, 0.434, 0.59, 0.029, 7, 0.0068, fin(0x57524b, 0.42, 0.88, 0.55), { belly: 0.45, rodF: steel });
  // the axle, a drum a side and what works the right one
  L.add(rod(F(-0.13, 0, 0), F(0.13, 0, 0), 0.0098, 12), steel); for (const s of [1, -1]) { nut(L, F(s * 0.112, 0, 0), s, 0.0185, 0.013); L.add(turn([[0.0098, 0.1118], [0.023, 0.1118], [0.023, 0.114], [0.0098, 0.114]].map(([r, h]) => [r, s * h]), 16).translate(0, G.rf, G.wf), steel); L.add(turn((s > 0 ? [[0.03, 0.036], [0.056, 0.038], [0.06, 0.044], [0.06, 0.05], [0.05, 0.056], [0.026, 0.06], [0.02, 0.07], [0.02, 0.089]] : [[0.03, 0.03], [DRUM, 0.034], [0.104, 0.039], [0.104, 0.045], [DRUM, 0.048], [DRUM, 0.054], [0.104, 0.057], [0.104, 0.063], [DRUM, 0.066]]).map(([r, h]) => [r, s * h]), 28).translate(0, G.rf, G.wf), s > 0 ? ALU : cast); }
  L.add(turn([[0.103, -0.066], [0.1045, -0.069], [0.1, -0.0745], [0.07, -0.0775], [0.04, -0.0835], [0.02, -0.0885], [0.0098, -0.0885]], 28).translate(0, G.rf, G.wf), CASE); for (const a of [-0.7, -1.75, -2.8, -3.85]) L.add(place(rbox(0.007, 0.046, 0.0065, 0.0025, -0.0795, 0.062, 0), 0, G.rf, G.wf, a), CASE);
  { const cam = [-0.018, 0.06], end = [0.045, 0.082], x = -0.0835, stop = [0.13, 0.071]; L.add(rod(F(-0.07, ...cam), F(x - 0.006, ...cam), 0.0085, 9), steel); L.add(forged(F, [[...cam, 0.0125], [...end, 0.0065]], x, 0.0055), steel); nut(L, F(x - 0.0025, ...cam), -1, 0.0095, 0.006); L.add(rod(F(x - 0.006, ...end), F(x + 0.006, ...end), 0.0045, 7), BRASS); L.add(rbox(0.018, 0.018, 0.016, 0.004, ...F(-0.0835, ...stop), -G.rake), cast); wireTo(L, F(x, ...stop), F(x, ...end)); L.add(forged(F, [[0.02, -0.058, 0.0105], [0.105, -0.022, 0.009]], -0.0835, 0.006), steel);
    // right lever: front brake
    bowden(R, 'S', M, [[-0.255, 0.9595, 0.4115], [-0.234, 0.957, 0.437], [-0.2, 0.905, 0.505], F(-0.128, 0.52, 0.095), F(-0.119, 0.37, 0.076), F(-0.104, 0.24, 0.07), F(x, stop[0] + 0.012, stop[1])], { kind: 'rise', seg: 28, w: (t, p) => 1 - sm((F.along(p.y, p.z) - 0.36) / 0.17) }); clip(L, F(-0.112, 0.37, 0.06), F(-0.119, 0.37, 0.076), 0.0078, F.up); }

  // ---- headlamp: a square one with round corners off a tractor, out in front of the spring on two arms welded to the blades, the clock on top
  headBox(L, M, 0, LAMP.y, LAMP.z, P, number); for (const s of [1, -1]) {
    L.add(pierced(I, outline([[0.905, 0.523, 0.013], [0.812, 0.56, 0.013], [LAMP.y, LAMP.z - 0.03, 0.0165]]), [ring2(0.862, 0.594, 0.0165), ring2(0.8745, 0.6365, 0.009)], s * 0.1025, 0.0065), { ...P, ew: 0.3 }); L.add(rod([s * 0.093, LAMP.y, LAMP.z - 0.03], [s * 0.107, LAMP.y, LAMP.z - 0.03], 0.0125, 12), cast); nut(L, [s * 0.1062, LAMP.y, LAMP.z - 0.03], s, 0.0135, 0.009); nut(L, F(s * 0.1205, 0.585, 0.035), s, 0.0115, 0.008);
  }
  gauge(L, M, 0, LAMP.y + 0.082, LAMP.z - 0.035, 0.031, -0.5);

  // ---- bars: wide, and back to where a man sits up
  S.add(rbox(0.13, 0.024, 0.062, 0.008, ...F(0, 0.688, -0.03), -G.rake), cast); nut(S, F(0, 0.7, -0.025), F.up, 0.0195, 0.012); const top = F(0, 0.735, -0.022);
  S.add(tube([[-0.36, 0.952, 0.278], [-0.3, 0.965, 0.334], [-0.21, 0.982, 0.398], [-0.1, top[1] + 0.002, top[2]], [0, top[1], top[2]], [0.1, top[1] + 0.002, top[2]], [0.21, 0.982, 0.398], [0.3, 0.965, 0.334], [0.36, 0.952, 0.278]], 0.0125, 38, 9), M.chrome);
  for (const s of [1, -1]) { S.add(rod(F(s * 0.042, 0.69, -0.026), [s * 0.042, top[1] - 0.002, top[2]], 0.0115, 9), cast); S.add(turn([[0.0125, -0.012], [0.0205, -0.012], [0.0205, 0.012], [0.0125, 0.012]], 14).translate(s * 0.042, top[1], top[2]), cast);
    S.add(tube([[s * 0.272, 0.971, 0.358], [s * 0.315, 0.962, 0.321], [s * 0.362, 0.9515, 0.276]], (t) => (t > 0.985 ? 0.012 : 0.0165 + 0.0022 * ((t * 11) % 1)), 33, 8), RUBBER); handLever(S, M, s, [0.272, 0.971, 0.358], [0.362, 0.9515, 0.276], [0.35, -0.5, 0.75]); wireTo(S, [s * 0.253, 0.96, 0.415], [s * 0.274, 0.954, 0.398]); }
  // left lever: the clutch, under the tank to the arm on the gearbox. Twist grip: the carburettor
  bowden(R, 'K', M, [[0.255, 0.9595, 0.4115], [0.234, 0.957, 0.437], [0.19, 0.9, 0.475], [0.108, 0.805, 0.4], [0.097, 0.771, 0.325], [0.094, 0.714, 0.23], [0.102, 0.675, 0.11], [0.111, 0.625, 0.0], [0.113, 0.56, -0.065], [0.112, 0.5, -0.095]], { seg: 34, kind: 'turn', w: (t) => 1 - sm(t / 0.4) }); pullArm(K, M, 0.112, [0.42, -0.14], [0.43, -0.1], [0.492, -0.097], [0.09, 0.475, -0.12]);
  S.add(turn([[0.0125, -0.0105], [0.0205, -0.0105], [0.0215, -0.0075], [0.0215, 0.0075], [0.0205, 0.0105], [0.0125, 0.0105]], 14, 'y').applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-0.73, -0.158, -0.665).normalize())).translate(-0.272, 0.971, 0.358), cast); // the twist grip's drum
  bowden(R, 'K', M, [[-0.2745, 0.945, 0.3555], [-0.268, 0.915, 0.366], [-0.2, 0.865, 0.42], [-0.11, 0.8, 0.395], [-0.097, 0.768, 0.32], [-0.094, 0.712, 0.22], [-0.094, 0.668, 0.085], [-0.056, 0.636, -0.012], [-0.014, 0.633, -0.041], [0, 0.624, -0.045]], { seg: 34, kind: 'turn', w: (t) => 1 - sm(t / 0.42) }); for (const s of [1, -1]) clip(K, [s * 0.06, 0.769, 0.322], [s * 0.097, 0.769, 0.324], 0.0072, [0, 1, 0]);
  line(K, M, [[0.05, 0.664, -0.035], [0.053, 0.64, -0.045], [0.046, 0.6, -0.052], [0.028, 0.572, -0.05]], { seg: 10, r: 0.0036, ends: [0, 1] }); // petrol
  // pegs with rubbers, on brackets bolted to the outside of the rail
  for (const s of [1, -1]) { K.add(forged(I, [[0.18, -0.192, 0.0185], [0.345, -0.194, 0.016]], s * 0.1435, 0.009), cast); nut(K, [s * 0.148, 0.345, -0.194], s, 0.0125, 0.008); nut(K, [s * 0.148, 0.177, -0.192], s, 0.0105, 0.007); K.add(rod([s * 0.144, 0.35, -0.193], [s * 0.188, 0.352, -0.192], 0.0095, 9), steel); K.add(tube([[s * 0.176, 0.352, -0.192], [s * 0.284, 0.352, -0.192]], (t) => (t > 0.985 ? 0.012 : 0.0165 + 0.0026 * ((t * 9) % 1)), 27, 8), RUBBER); }
}

// better brakes for drums: a finned band shrunk on, a scoop, a second drum; then a row of holes, a hydraulic pump and a hose
function boxerBrakes(K, lvl, what) {
  const G = SPORT.rig, front = what.startsWith('front'), F = T.onFork(G), hot = fin(0x55504a, 0.5, 0.85, 0.5), steel = fin(0x6d6a64, 0.45, 0.85, 0.45);
  if (what.endsWith('wheel')) { // turns with it: axle at the origin
    const band = (s, x0, x1) => { const p = [], n = 5, w = (x1 - x0) / n; for (let i = 0; i < n; i++) p.push([0.105, x0 + i * w], [0.121 + lvl * 0.003, x0 + (i + 0.18) * w], [0.121 + lvl * 0.003, x0 + (i + 0.55) * w], [0.105, x0 + (i + 0.72) * w]); K.add(turn(p.map(([r, h]) => [r, s * h]), 40), ALU); };
    if (front) { band(-1, 0.034, 0.064); if (lvl >= 2) { band(1, 0.034, 0.064); K.add(turn([[0.03, 0.03], [0.105, 0.034], [0.105, 0.066]], 34), M_DARK); } } else if (lvl >= 2) band(1, 0.046, 0.076);
    if (lvl >= 3) for (const s of front ? [1, -1] : [1]) for (let i = 0; i < 12; i++) { const a = i * 0.5236; K.add(turn([[0.0001, 0], [0.0068, 0]].map(([r, h]) => [r, s * ((front ? 0.0665 : 0.0785) + h)]), 8).translate(0, Math.sin(a) * 0.09, Math.cos(a) * 0.09), BLACK); }
    return;
  }
  const o = front ? [G.rf, G.wf] : [G.rr, G.wr];
  for (const s of front ? (lvl >= 2 ? [1, -1] : [-1]) : [1]) { if (!front && lvl < 2) break;
    const x = front ? 0.0775 : 0.084, put = (g, f, t) => K.add(hand(place(g, 0, ...o, t), s), f), t = front ? -0.95 : 0.9;
    if (front && s > 0) { K.add(turn([[0.1045, 0.067], [0.1, 0.0735], [0.07, 0.0775], [0.04, 0.0835], [0.02, 0.0885], [0.0098, 0.0885]], 30).translate(0, ...o), ALU); const at = (a, b, X0 = 0.0905) => F(X0, a, b); K.add(rod(at(-0.018, 0.06, 0.07), at(-0.018, 0.06, 0.0955), 0.0085, 9), steel); K.add(T.forged(F, [[-0.018, 0.06, 0.0125], [0.045, 0.082, 0.0065]], 0.0905, 0.0055), steel); T.nut(K, at(-0.018, 0.06, 0.0935), 1, 0.0095, 0.006);
      K.add(rbox(0.024, 0.018, 0.016, 0.004, ...at(0.13, 0.071, 0.087), -G.rake), steel); T.wireTo(K, at(0.13, 0.071), at(0.045, 0.082)); T.bowden({ L: K }, 'L', { rubber: RUBBER }, [at(0.142, 0.071), F(0.106, 0.24, 0.07), F(0.119, 0.34, 0.078), F(0.1, 0.415, 0.098), F(0, 0.43, 0.108), F(-0.1, 0.415, 0.1), F(-0.125, 0.34, 0.088), F(-0.119, 0.24, 0.083)], { seg: 34 }); }
    put(loft([[0.052, x - 0.002, 0, 0.006, 0.03, 0.6], [0.078, x + 0.002, 0.004, 0.01, 0.03, 0.55], [0.102, x + 0.004, 0.012, 0.0125, 0.027, 0.5]], { axis: 'y', seg: 16, sub: 2 }), ALU, t); put(turn([[0.0001, 0], [1, 0]], 14, 'y').scale(0.0095, 1, 0.0225).translate(x + 0.004, 0.1026, 0.012), BLACK, t);
    if (lvl >= 3) { put(turn([[0.0001, -0.024], [0.0125, -0.024], [0.0135, -0.018], [0.0135, 0.02], [0.009, 0.024], [0.0001, 0.026]], 12, 'z').translate(x + 0.004, -0.075, 0), hot, 0.35); if (front) K.add(tube([F(s * (x + 0.006), 0.075, -0.03), F(s * 0.108, 0.19, -0.034), F(s * 0.116, 0.33, -0.036), F(s * 0.116, 0.44, -0.04)], 0.0052, 18, 6), fin(0x77746c, 0.4, 0.85, 0.2)); }
  }
}
const M_DARK = fin(0x2a2826, 0.6, 0.7, 0.4);

// style 'sport': also what a machine of a kind nobody knows is built as, see bikeMesh.js
let SPORT = null;
export function boxerBikes(tools) {
  T = tools;
  const kit = T.engineKit({ pipe: [[-0.232, 0.3, 0.245], [-0.228, 0.235, 0.2], [-0.206, 0.205, 0.1], [-0.198, 0.207, -0.06], [-0.197, 0.222, -0.24], [-0.2, 0.238, -0.5]], blower: [0.13, 0.6, 0.075], stacks: [[[0.222, 0.415, 0.165], [0.248, 0.475, 0.17], [0.286, 0.535, 0.15]], [[-0.222, 0.41, 0.15], [-0.248, 0.47, 0.155], [-0.286, 0.53, 0.135]]] });
  SPORT = {
    rig: T.raked({ wf: 0.72, wr: -0.68, rf: 0.32, rr: 0.32, rake: 0.425, armP: [0, 0.41, -0.22], sag: 0.022, maxF: 0.055, maxR: 0.014, maxSteer: 0.42 }), build: buildBoxer, tail: [0, 0.62, -1.06], whip: { x: 0.056, y: 0.765, z: -0.985 }, rack: [0.955, -0.747, [0.088, 0.748, -0.72]], discs: [0.066, 0.066, 1], brakes: boxerBrakes,
    wheels: (mat, M) => [0.128, 0.142].map((w) => T.wire(mat, M, 0.32, w, { discs: 0, rim: M.gilt ? M.paint : M.dark, hub: M.cast, hubR: 1.2, slick: false, rubber: [0x24221e, 0x191816, 0x211f1b] })),
    engine: (K, lvl) => { kit(K, lvl); if (lvl >= 1) K.add(rod([-0.135, 0.19, -0.425], [-0.17, 0.218, -0.425], 0.0062, 7), X.plate); // hung from the rail, clear of the brake rod
      if (lvl >= 2) { for (const z of [0.035, 0.115]) K.add(rod([0.122, 0.565, z], [0.062, 0.45, z], 0.006, 7), X.plate); K.add(tube([[0.13, 0.6, 0.012], [0.128, 0.603, -0.03], [0.09, 0.606, -0.052], [0.02, 0.606, -0.05]], 0.0165, 14, 9), RUBBER); } }, lamps: [[0, LAMP.y, LAMP.z + 0.02]], room: 1.04,
  };
  return { sport: SPORT };
}
