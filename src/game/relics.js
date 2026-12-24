import { S, COL, hex } from './kit.js';
import { vnoise } from './terrain.js';
import * as B from './structures.js';

// ---------------------------------------------------------------------------
// Things that belong to two roads only.
//   the ocean cliffs   chalk stacks and arches, a lighthouse, a rig, turbines
//   the pilgrim road   what is left of the people who worshipped the machine:
//                      its face, its hand, naves of servers, a tree of cables
// Same frame as structures.js: front on z = 0 facing +z, y up, metres.
// ---------------------------------------------------------------------------
const R = (r, a, b) => a + (b - a) * r(), pick = (r, a) => a[Math.floor(r() * a.length)], TAU = Math.PI * 2;
const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const CHALK = hex(0xd9d3c3), TURF = hex(0x6f7a44), PORCELAIN = hex(0xb9b6ac), VOIDBLACK = hex(0x14161a);
export const CYAN = hex(0x46d8ff), AMBER = hex(0xffa23c), RUST = { col: COL.rust, surf: S.rust }, STEEL = { col: COL.steel, surf: S.steel };
export const glow = (c, k = 3) => ({ col: c, surf: [0.5, 0, 0, k] });

// rock swept along a path: upright it is a sea stack, bent over it is an arch
export function crag(K, r, path, rads, { seg = 18, n = 14, col = CHALK, rough = 0.34, band = 0.16, cap = null } = {}) {
  const sd = r() * 90, L = path.length - 1, at = (t) => { const f = t * L, i = Math.min(L - 1, Math.floor(f)), u = f - i, q = (k) => path[Math.max(0, Math.min(L, k))]; return [0, 1, 2].map((a) => { const p0 = q(i - 1)[a], p1 = q(i)[a], p2 = q(i + 1)[a], p3 = q(i + 2)[a]; return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u); }); };
  const rad = (t) => { const f = t * (rads.length - 1), i = Math.min(rads.length - 2, Math.floor(f)); return rads[i] + (rads[i + 1] - rads[i]) * (f - i); };
  const rings = []; for (let j = 0; j <= n; j++) {
    const t = j / n, P = at(t), Q = at(Math.min(1, t + 0.02)), O = at(Math.max(0, t - 0.02)); let T = Q.map((v, i) => v - O[i]); const l = Math.hypot(...T) || 1; T = T.map((v) => v / l);
    const up = Math.abs(T[1]) > 0.75 ? [1, 0, 0] : [0, 1, 0]; let U = [up[1] * T[2] - up[2] * T[1], up[2] * T[0] - up[0] * T[2], up[0] * T[1] - up[1] * T[0]]; const m = Math.hypot(...U); U = U.map((v) => v / m);
    const V = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]], shelf = 1 + (vnoise(j * 0.9 + sd, 3) - 0.5) * band * 2, ring = [];
    for (let k = 0; k < seg; k++) { const a = k / seg * TAU, c = Math.cos(a), s = Math.sin(a), w = 1 + (vnoise(c * 1.7 + sd, s * 1.7 + j * 0.34 + 20) - 0.5) * 2 * rough + (vnoise(c * 4.6 + sd, s * 4.6 + j * 0.9) - 0.5) * rough * 0.7, q = rad(t) * w * shelf; ring.push(P.map((v, i) => v + (U[i] * c + V[i] * s) * q)); } rings.push(ring);
  }
  for (let j = 0; j < n; j++) for (let k = 0; k < seg; k++) { const a = rings[j][k], b = rings[j][(k + 1) % seg], d = rings[j + 1][(k + 1) % seg], e = rings[j + 1][k], strat = 0.8 + 0.3 * vnoise(a[1] * 0.55 + sd, 1) - (vnoise(a[1] * 1.9, sd) > 0.8 ? 0.22 : 0); K.quad('kit', a, b, d, e, tint(col, strat * (0.92 + 0.16 * vnoise(k * 2.1, j * 1.3))), S.rock); }
  const top = rings[n], c = top.reduce((p, q) => p.map((v, i) => v + q[i] / seg), [0, 0, 0]); if (cap) c[1] += rad(1) * 0.12;
  for (let k = 0; k < seg; k++) K.quad('kit', top[k], top[(k + 1) % seg], c, c, cap || col, S.rock);
}
export const stack = (K, r, h, w) => { const lx = R(r, -0.12, 0.12) * h, lz = R(r, -0.12, 0.12) * h; crag(K, r, [[0, -10, 0], [lx * 0.2, h * 0.3, 0], [lx * 0.7, h * 0.7, lz * 0.6], [lx, h, lz]], [w * 1.35, w * 0.86, w * 0.78, w * 0.98, w * 0.8], { n: Math.round(7 + h / 5), cap: TURF }); for (let i = 0; i < 7; i++) { const a = r() * TAU, d = w * R(r, 1.2, 2.2); K.rock(R(r, 1.2, 3.6), r, { x: Math.cos(a) * d, y: R(r, -0.6, 0.8), z: Math.sin(a) * d, col: tint(CHALK, R(r, 0.55, 0.85)), surf: S.rock, detail: 1 }); } };
// a doorway cut by the sea: span and height of the opening
export const seaArch = (K, r, w, h, t = 9) => crag(K, r, [[-w / 2 - t * 0.6, -12, 0], [-w / 2 - t * 0.25, h * 0.45, 1], [-w * 0.2, h + t * 0.45, 0], [w * 0.24, h + t * 0.6, -1], [w / 2 + t * 0.3, h * 0.5, 0], [w / 2 + t * 0.7, -12, 0]], [t * 1.25, t * 0.85, t * 0.72, t * 0.8, t * 0.95, t * 1.4], { n: 26, seg: 16 });

export function lighthouse(K, r, { h = 38, lit = true } = {}) {
  K.lathe('kit', [[9, -6], [8.4, 0], [8.4, 1.2], [7.6, 1.5]], 24, { col: tint(CHALK, 0.8), surf: S.rock }); const rr = (y) => 4.4 - 2.1 * Math.pow(y / h, 0.8), n = 7;
  for (let i = 0; i < n; i++) { const y0 = 1.4 + (h - 1.4) * i / n, y1 = 1.4 + (h - 1.4) * (i + 1) / n; K.lathe('kit', [[rr(y0), y0], [rr((y0 + y1) / 2), (y0 + y1) / 2], [rr(y1), y1]], 26, { col: i % 2 ? hex(0x9c3527) : hex(0xd6d0c0), surf: [0.75, 0, 0.35, 0], cap: false }); if (i % 2 === 0) K.box('kit', 0.8, 1.5, 0.4, { y: y0 + 1.6, z: rr(y0 + 2) - 0.08, col: COL.black, surf: S.glass }); }
  K.lathe('kit', [[2.3, h - 0.9], [3.7, h], [3.7, h + 0.35], [2.2, h + 0.35]], 26, { col: COL.concD }); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, x = Math.cos(a) * 3.5, z = Math.sin(a) * 3.5, b = (i + 1) / 20 * TAU; K.beam([x, h + 0.3, z], [x, h + 1.4, z], 0.07, RUST); for (const y of [0.85, 1.4]) K.beam([x, h + y, z], [Math.cos(b) * 3.5, h + y, Math.sin(b) * 3.5], 0.06, RUST); }
  K.lathe('kit', [[1.0, h + 0.4], [1.2, h + 1.2], [1.2, h + 2.8], [0.9, h + 3.3]], 16, lit ? glow(hex(0xffe2a0), 14) : { col: COL.black, surf: S.glass }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; K.beam([Math.cos(a) * 2.1, h + 0.3, Math.sin(a) * 2.1], [Math.cos(a) * 2.1, h + 3.7, Math.sin(a) * 2.1], 0.1, RUST); }
  K.lathe('kit', [[2.7, h + 3.6], [2.4, h + 4.0], [1.2, h + 5.1], [0.25, h + 5.6], [0.12, h + 7.4]], 22, { col: hex(0x3d4a46), surf: S.rust }); K.box('brick', 9, 4.2, 6, { x: 9.5, y: 0, z: -1, col: [1.25, 1.2, 1.1] }); K.hull([[-3.6, 4.2], [0, 6.6], [3.6, 4.2]], 5, 5, { col: hex(0x5a4034), surf: S.conc }); K.box('kit', 1.1, 2.1, 0.2, { x: 9, z: 2.05, col: COL.woodD, surf: S.wood });
}

export function windTurbine(K, r, { h = 58, blades = 3 } = {}) {
  const w = hex(0xb9b7ae), o = { col: w, surf: S.paint }; K.lathe('kit', [[3.6, -5], [3.2, 0.4], [2.1, 0.5], [1.2, h]], 18, { ...o, cap: false }); K.box('kit', 2.8, 2.9, 8.4, { y: h - 0.4, z: -1.4, ...o }); K.lathe('kit', [[1.5, 0], [1.4, 1.2], [0.3, 2.6]], 16, { y: h + 1, z: 2.8, rx: Math.PI / 2, ...o }); const a0 = r() * 2;
  for (let i = 0; i < blades; i++) K.at(0, h + 1, 3.9, 0, () => { const L = r() < 0.3 ? R(r, 9, 17) : 27; K.box('kit', 1.0, 2, 0.8, { y: 0.6, ...o }); K.box('kit', 2.7, L, 0.42, { y: 2.4, x: 0.4, taper: L < 20 ? 0.7 : 0.26, ry: 0.2, ...o }); }, 0, a0 + i * TAU / 3);
  if (blades < 3) K.at(R(r, 5, 9), 0.4, R(r, 4, 9), r() * 3, () => K.box('kit', 2.7, 26, 0.42, { rx: 1.54, taper: 0.26, ...o })); K.box('kit', 1.1, 2.1, 0.15, { z: 2.1, y: 0.6, col: COL.dark, surf: S.rust });
}

export function rig(K, r) { // offshore platform, abandoned mid-shift
  const y = 24, o = RUST; for (const x of [-18, 18]) for (const z of [-15, 15]) { K.lathe('kit', [[3.2, -14], [2.6, 4], [2.4, y]], 16, { x, z, col: hex(0x8a5a34), surf: S.rust }); K.beam([x, 6, z], [-x, y - 2, z], 0.9, { ...o, round: 7 }); K.beam([x, 6, z], [x, y - 2, -z], 0.9, { ...o, round: 7 }); }
  for (const [yy, w, d] of [[y, 50, 42], [y + 7, 46, 38]]) { K.box('kit', w, 1.6, d, { y: yy, col: hex(0x5c4a3a), surf: S.rust }); for (let x = -w / 2; x <= w / 2; x += 4) for (const z of [-d / 2, d / 2]) K.beam([x, yy + 1.6, z], [x, yy + 2.8, z], 0.1, o); }
  B.pipeRack(K, r, { len: 40, h: 5, n: 5 }); K.at(-12, y + 8.6, -6, 0, () => B.frame(K, r, { w: 18, d: 12, floors: 4, miss: 0.1 })); K.box('corr', 14, 11, 12, { x: 12, y: y + 8.6, z: 8, col: [0.95, 0.72, 0.4] }); K.lathe('kit', [[8, 0], [8, 0.6]], 20, { x: 17, y: y + 20, z: 9, col: COL.concD });
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.beam([4 + a * 5, y + 8, -8 + b * 5], [4 + a * 1.2, y + 52, -8 + b * 1.2], 0.6, o); for (let i = 0; i < 9; i++) { const k = 5 - i * 0.42, q = 5 - (i + 1) * 0.42, h0 = y + 8 + i * 4.9; for (const s of [-1, 1]) { K.beam([4 - k, h0, -8 + s * k], [4 + q, h0 + 4.9, -8 + s * q], 0.26, o); K.beam([4 + s * k, h0, -8 - k], [4 + s * q, h0 + 4.9, -8 + q], 0.26, o); } }
  K.beam([-22, y + 8, 14], [-46, y + 40, 22], 1.1, o); for (let i = 0; i < 3; i++) K.lathe('kit', [[2.6, 0], [2.6, 8]], 14, { x: -17 + i * 6, y: y + 8.6, z: 12, col: tint(COL.concL, 0.8), surf: S.rust }); K.beam([20, y + 9, -14], [44, y + 30, -26], 0.9, o); K.cable([44, y + 30, -26], [44, 6, -26], 0, 0.12, 2);
}

export function bunker(K, r) { K.lathe('kit', [[7.5, -3], [7.2, 1.4], [6, 3.4], [3.4, 4.7], [0.3, 5.1]], 22, { z: -7, col: COL.concD }); K.box('kit', 9, 1, 0.9, { y: 1.9, z: -0.7, col: COL.black }); K.box('kit', 11, 1.1, 2.6, { y: 3, z: -1.2, col: COL.conc }); K.lathe('kit', [[0.42, 0], [0.3, 9]], 12, { y: 2.4, z: -2, rx: Math.PI / 2 - 0.12, col: COL.dark, surf: S.rust }); B.rubble(K, r, 9, 3, 12, {}); }

// ---- the machine faith ---------------------------------------------------------
export function machineFace(K, r, { h = 26, broken = true, eyes = [1, 0], c = CYAN, halo = false } = {}) {
  const M = h / 2, G = (x, s) => Math.exp(-(x * x) / (s * s)), NU = 70, NV = 50;
  const P = (iu, iv) => { const s = iu / NU * 2 - 1, u = s * Math.PI * (0.42 + 0.58 * s * s), v = (0.02 + 0.96 * iv / NV) * Math.PI, X = Math.sin(v) * Math.sin(u), y = Math.cos(v), Z = Math.sin(v) * Math.cos(u), jaw = y < 0 ? 1 - 0.3 * Math.pow(-y, 1.4) : 1; let x = X * 0.72 * jaw, z = Z * (0.84 * (y < 0 ? 1 - 0.12 * -y : 1)); const f = sst(0.05, 0.45, Z);
    if (f > 0) { const ax = Math.abs(x), nose = sst(0.24, -0.14, y) * sst(-0.27, -0.2, y); z += f * (nose * G(x, 0.075 + 0.05 * sst(0.1, -0.2, y)) * 0.24 + G(y - 0.27, 0.07) * G(ax - 0.27, 0.24) * 0.075 - G(ax - 0.27, 0.13) * G(y - 0.13, 0.085) * 0.15 + G(ax - 0.36, 0.16) * G(y + 0.12, 0.16) * 0.05 + G(y + 0.4, 0.035) * G(x, 0.17) * 0.07 + G(y + 0.49, 0.04) * G(x, 0.14) * 0.075 - G(y + 0.445, 0.018) * G(x, 0.2) * 0.05 + G(y + 0.72, 0.1) * G(x, 0.16) * 0.08); } return [x * M, y * M, z * M]; };
  const N = (i, j) => { const a = P(i + 0.6, j), b = P(i - 0.6, j), c1 = P(i, Math.min(NV, j + 0.6)), d = P(i, Math.max(0, j - 0.6)), e = a.map((v, k) => v - b[k]), f = d.map((v, k) => v - c1[k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1; return n.map((v) => v / l); };
  const seamU = new Set([14, 24, 35, 46, 56]), seamV = new Set([11, 17, 36]), b = K.buf('kit'), sd = r() * 50, g = PORCELAIN;
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { // plates, seams, and the part of the skull that fell away
    const cut = broken && j < 17 + vnoise(i * 0.6 + sd, 2) * 7 && i > 40 + vnoise(j * 0.8, sd) * 5 && i < 66; if (cut) continue; const seam = (seamU.has(i) && j > 2 && j < 44 && Math.abs(i - 35) > 2) || (i === 35 && j < 15) || seamV.has(j) && (j !== 36 || i < 24 || i > 46), Q = [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)], Nn = [N(i, j + 1), N(i + 1, j + 1), N(i + 1, j), N(i, j)], cc = seam ? tint(g, 0.2) : tint(g, 0.86 + 0.24 * vnoise(i * 0.22 + sd, j * 0.22));
    K.triN(b, [Q[0], Q[1], Q[2]], [Nn[0], Nn[1], Nn[2]], cc, [0.62, 0, 0.22, 0]); K.triN(b, [Q[0], Q[2], Q[3]], [Nn[0], Nn[2], Nn[3]], cc, [0.62, 0, 0.22, 0]); }
  if (broken) { K.at(0, 0, 0, 0, () => { K.lathe('kit', [[0.05, -0.6 * M], [0.5 * M, -0.3 * M], [0.62 * M, 0.2 * M], [0.5 * M, 0.62 * M], [0.05, 0.86 * M]], 20, { col: VOIDBLACK, surf: S.steel }); for (let k = 0; k < 60; k++) { const a = R(r, 0.1, 1.5), y = R(r, 0.15, 0.7) * M, q = 0.6 * M * Math.sqrt(Math.max(0.1, 1 - (y / M) ** 2 * 1.2)); K.box('kit', M * 0.07, M * 0.045, M * 0.1, { x: Math.cos(a) * q, y, z: Math.sin(a) * q * 0.95, ry: -a, ...(r() < 0.42 ? glow(r() < 0.75 ? c : AMBER, 4) : { col: COL.dark, surf: S.steel }) }); } }); for (let k = 0; k < 7; k++) { const x = R(r, 0.25, 0.6) * M; K.cable([x, R(r, 0.3, 0.6) * M, R(r, 0.2, 0.5) * M], [x + R(r, 0.1, 0.4) * M, R(r, -0.9, -0.3) * M, R(r, 0.5, 0.9) * M], M * 0.1, M * 0.012, 8); } }
  [1, -1].forEach((s, k) => { const e = P(35 + s * 9.5, 22.9), on = eyes[k]; K.rock(0.115 * M, () => 0.5, { x: s * 0.27 * M, y: 0.13 * M, z: e[2] * 0 + 0.60 * M, col: on ? tint(c, 0.25) : COL.black, surf: S.glass, flat: 0.62, detail: 2 }); if (on) { K.lathe('kit', [[0.03 * M, 0], [0.062 * M, 0], [0.066 * M, 0.02 * M]], 20, { x: s * 0.27 * M, y: 0.128 * M, z: 0.705 * M, rx: Math.PI / 2, inner: true, ...glow(c, 9) }); K.lathe('kit', [[0.001, 0], [0.022 * M, 0], [0.02 * M, 0.012 * M]], 12, { x: s * 0.27 * M, y: 0.128 * M, z: 0.715 * M, rx: Math.PI / 2, ...glow(hex(0xe8fbff), 12) }); } });
  K.lathe('kit', [[0.4 * M, -1.5 * M], [0.36 * M, -0.7 * M]], 18, { z: -0.1 * M, col: COL.dark, surf: S.steel }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; K.beam([Math.cos(a) * 0.42 * M, -1.5 * M, Math.sin(a) * 0.42 * M - 0.1 * M], [Math.cos(a + 0.4) * 0.37 * M, -0.62 * M, Math.sin(a + 0.4) * 0.37 * M - 0.1 * M], 0.05 * M, { ...RUST, round: 7 }); }
  if (halo) K.at(0, 0.18 * M, -0.35 * M, 0, () => ring(K, r, { rad: 1.32 * M, t: 0.05 * M, rays: 28, c: AMBER, gap: 0.12 }));
}

// a standing ring with rays; gap = share of it that has fallen out
export function ring(K, r, { rad = 20, t = 0.8, rays = 24, c = CYAN, gap = 0.1, seg = 56, k = 4, col = hex(0x8c7a50) } = {}) {
  const P = (a, q) => [Math.cos(a) * q, Math.sin(a) * q, 0], g0 = 0.9; for (let i = 0; i < seg; i++) { const u = i / seg, a = u * TAU + g0, b = (i + 1) / seg * TAU + g0; if (u < gap) continue; K.beam(P(a, rad), P(b, rad), t * 1.5, { t2: t * 2.2, col, surf: S.rust }); K.beam(P(a, rad + t * 2.2), P(b, rad + t * 2.2), t * 0.5, { col: COL.steel, surf: S.rust }); if (r() > 0.12) K.beam(P(a, rad - t * 0.86), P(b, rad - t * 0.86), t * 0.24, glow(c, k)); if (i % 4 === 0) K.beam(P(a, rad - t), P(a, rad + t * 3.2), t * 2, { t2: t * 2.8, col: COL.dark, surf: S.steel }); }
  for (let i = 0; i < rays; i++) { const u = i / rays, a = u * TAU + g0; if (u < gap || r() < 0.08) continue; const L = rad * (i % 2 ? 0.16 : 0.3) * R(r, 0.8, 1.1); K.beam(P(a, rad + t * 1.6), P(a, rad + t * 1.6 + L), t * 0.55, { t2: t * 0.3, col, surf: S.rust }); }
}

// ribs and glowing lines on black stone; half tombstone, half heat sink
export function monolith(K, r, { w = 5, h = 18, d = 2.4, c = CYAN, k = 4 } = {}) {
  K.box('kit', w, h, d, { y: -2, z: -d / 2, taper: 0.94, col: VOIDBLACK, surf: [0.34, 0.2, 0.05, 0] }); K.box('kit', w * 1.3, 1.6, d * 1.7, { y: -1, z: -d / 2, col: COL.concD }); let x = 0, y = 1; const F = 0.05; while (y < h - 4.5) { const l = R(r, 1, 3.2); K.box('kit', 0.13, l, 0.06, { x, y, z: F - y * 0.002, ...glow(c, k) }); y += l; const nx = Math.max(-w * 0.36, Math.min(w * 0.36, x + R(r, -1.7, 1.7))); K.box('kit', Math.abs(nx - x) + 0.13, 0.13, 0.06, { x: (x + nx) / 2, y, z: F - y * 0.002, ...glow(c, k) }); x = nx; if (r() < 0.4) K.lathe('kit', [[0.3, 0], [0.42, 0]], 12, { x, y, z: F + 0.06, rx: Math.PI / 2, inner: true, ...glow(c, k) }); }
  K.lathe('kit', [[w * 0.16, 0], [w * 0.2, 0.05]], 24, { y: h - 5.6, z: F, x: 0, rx: Math.PI / 2, inner: true, ...glow(c, k * 1.3) }); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) K.box('kit', 0.7, 0.16, d * 0.92, { x: s * (w * 0.5 + 0.2), y: 1 + i * (h - 4) / 9, z: -d / 2, col: COL.steel, surf: S.steel });
}

// one bay of server cabinets, floor to vault
export function rackBay(K, r, { w = 9, h = 15, d = 4, live = 0.3, c = CYAN } = {}) {
  K.box('kit', w, h + 2, d, { y: -2, z: -d / 2 - 0.5, col: hex(0x25282c), surf: [0.5, 0.4, 0.5, 0] }); const n = 4, cw = w / n; for (let i = 0; i <= n; i++) K.box('kit', 0.24, h, 0.7, { x: -w / 2 + i * cw, z: -0.2, col: hex(0x3c4146), surf: S.rust });
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * cw, open = r() < 0.14; if (open) { for (let q = 0; q < 6; q++) K.cable([x + R(r, -0.8, 0.8), R(r, 5, h - 1), 0], [x + R(r, -1.2, 1.2), 0.1, R(r, 0.3, 1.8)], 0.3, 0.04, 6, pick(r, [COL.black, hex(0x7a2a20), hex(0x20506a), hex(0x8a7a30)])); continue; } for (let y = 0.5; y < h - 0.6; y += 0.95) { const q = r(); if (q < 0.07) continue; const out = q < 0.12 ? 0.5 : 0; K.box('kit', cw - 0.34, 0.78, 0.4, { x, y, z: -0.32 + out, rx: out ? 0.12 : 0, col: tint(hex(0x4a5056), R(r, 0.6, 1.1)), surf: [0.45, 0.5, 0.45, 0] }); if (r() < live) { const m = 1 + Math.floor(r() * 4); for (let e = 0; e < m; e++) K.box('kit', 0.16, 0.07, 0.03, { x: x - cw * 0.3 + e * 0.27, y: y + 0.5, z: -0.1 + out, ...glow(r() < 0.72 ? c : r() < 0.6 ? AMBER : hex(0xff3a24), 5) }); } } }
  K.box('kit', w + 0.5, 0.8, d + 1.2, { y: h, z: -d / 2 - 0.2, col: hex(0x57524a), surf: S.conc });
}

export function pilgrim(K, r, { s = 1, lamp = true } = {}) { // stone figure, bowed, a light where the heart goes
  const o = { col: tint(pick(r, [COL.concL, COL.conc, hex(0x77766f)]), R(r, 0.75, 1)), surf: S.conc }; K.at(0, 0, -1.6 * s, 0, () => { K.box('kit', 4.4, 1.2, 4.2, { y: -0.7, col: COL.concD }); K.lathe('kit', [[1.75, 0.5], [1.62, 1.1], [1.18, 2.3], [0.98, 3.2], [1.12, 4.0], [0.72, 4.75], [0.36, 5.0]], 16, { ...o, bite: r() < 0.25 ? (u, v) => u > 0.6 && u < 0.78 && v > 0.45 : null }); if (r() > 0.14) { K.rock(0.62, () => 0.5, { y: 5.35, z: 0.5, flat: 1.25, detail: 2, ...o }); K.lathe('kit', [[0.95, 0], [1.0, 0.06], [1.0, 0.14]], 22, { y: 5.6, z: -0.3, rx: Math.PI / 2 - 0.25, inner: true, col: hex(0x8c7a50), surf: S.rust }); } for (const q of [-1, 1]) { K.beam([q * 1.0, 4.2, 0], [q * 0.95, 2.95, 1.0], 0.55, { ...o, round: 8 }); K.beam([q * 0.95, 2.95, 1.0], [q * 0.12, 3.2, 1.55], 0.45, { ...o, round: 8 }); } K.box('kit', 0.8, 0.5, 0.5, { y: 3.05, z: 1.5, ...o }); if (lamp) K.box('kit', 0.36, 0.36, 0.36, { y: 3.55, z: 1.5, ry: 0.78, ...glow(AMBER, 8) }); }, 0, R(r, -0.07, 0.07), s);
}

// the tree: a trunk braided from trunk lines, screens for leaves
export function cableTree(K, r, { h = 40, reach = 24, c = CYAN } = {}) {
  const cols = [COL.black, COL.dark, hex(0x2a2f36), hex(0x4a2018), hex(0x1c3444), hex(0x54481e)], N = 16; for (let i = 0; i < N; i++) { const a0 = i / N * TAU, col = pick(r, cols), t = R(r, 0.7, 1.25), P = (y) => { const a = a0 + y * 0.055 + Math.sin(y * 0.2 + i) * 0.16, q = y < 4 ? 2.6 + (4 - y) * (4 - y) * 0.5 : 2.6 - 1.1 * (y / h); return [Math.cos(a) * q, y, Math.sin(a) * q]; }; let p = [Math.cos(a0) * 15, -1.2, Math.sin(a0) * 15]; for (const y of [0, 1.4, 3, 5, 8, 12, 16, 20, 25, 30, h * 0.86, h]) { const q = P(y); K.beam(p, q, t, { round: 8, col, surf: S.rubber }); p = q; } }
  for (let y = 6; y < h; y += 7) K.lathe('kit', [[3.0 - y * 0.02, 0], [3.2 - y * 0.02, 0.3], [3.0 - y * 0.02, 0.6]], 20, { y, col: hex(0x8c7a50), surf: S.rust });
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + R(r, -0.15, 0.15), y0 = h * R(r, 0.62, 0.98), L = reach * R(r, 0.65, 1.1), col = pick(r, cols), at = (u) => [Math.cos(a) * L * u, y0 + Math.sin(u * 2.5) * h * 0.2 - u * u * h * 0.1, Math.sin(a) * L * u]; let p = at(0.02); for (let k = 1; k <= 8; k++) { const q = at(k / 8); K.beam(p, q, 1.0 - k * 0.095, { round: 7, col, surf: S.rubber }); if (k > 2) for (let m = 0; m < 2; m++) { const x = q[0] + R(r, -1.6, 1.6), z = q[2] + R(r, -1.6, 1.6), dl = R(r, 3, 13); K.cable([x, q[1], z], [x, q[1] - dl, z], 0, 0.05, 2, col); if (r() < 0.62) K.at(x, q[1] - dl - 0.9, z, r() * TAU, () => { const w = R(r, 0.9, 1.9); K.box('kit', w, w * 0.72, 0.3, { col: COL.dark, surf: S.paint }); if (r() < 0.6) for (const f of [1, -1]) K.box('kit', w * 0.84, w * 0.54, 0.02, { y: w * 0.09, z: f * 0.16, ...glow(r() < 0.7 ? c : AMBER, R(r, 1.2, 3)) }); }, 0, R(r, -0.2, 0.2)); } p = q; } }
}

export function giantHand(K, r, { c = CYAN } = {}) { // palm up, asking; about 34 m tall
  const o = { col: PORCELAIN, surf: [0.62, 0, 0.3, 0] }, j = { col: hex(0x34383c), surf: S.steel }; K.lathe('kit', [[5.4, -34], [4.6, -12], [3.9, -1]], 18, o); for (let i = 0; i < 6; i++) K.lathe('kit', [[4.9, 0], [5.1, 0.4], [4.9, 0.8]], 18, { y: -30 + i * 5, ...j }); K.lathe('kit', [[3.3, -1.4], [3.6, 0], [3.3, 1.4]], 18, j);
  K.box('kit', 11, 12, 4.6, { y: 1, taper: 1.12, ...o }); K.box('kit', 8.4, 8.6, 0.5, { y: 2.8, z: 2.3, col: hex(0x24282c), surf: S.steel }); K.lathe('kit', [[1.4, 0], [2.2, 0], [2.3, 0.2]], 28, { y: 7.2, z: 2.65, rx: Math.PI / 2, inner: true, ...glow(c, 6) }); for (let i = 0; i < 10; i++) K.box('kit', 0.14, R(r, 1, 3), 0.1, { x: R(r, -3.6, 3.6), y: R(r, 3, 9), z: 2.62, ...glow(c, 3) });
  const finger = (x, y, z, rz, L, w, bend, cut = 9) => K.at(x, y, z, 0, () => { const seg = (k, y0) => { if (k >= cut) { for (let q = 0; q < 5; q++) K.cable([R(r, -0.5, 0.5), 0, R(r, -0.4, 0.4)], [R(r, -1.5, 1.5), R(r, -1, 2.4), R(r, 0, 2)], 0.3, 0.07, 5); return; } const l = L * [0.44, 0.32, 0.26][k], q = w * (1 - k * 0.13); K.at(0, y0, 0, 0, () => { K.lathe('kit', [[q * 0.62, -q], [q * 0.62, q]], 12, { rz: Math.PI / 2, ...j }); K.box('kit', q * 1.7, l - q * 0.5, q * 1.55, { y: q * 0.45, taper: 0.88, ...o }); K.box('kit', q * 1.74, 0.14, q * 1.6, { y: l * 0.55, ...j }); if (k < 2) seg(k + 1, l); else K.lathe('kit', [[q * 0.74, 0], [q * 0.5, q * 0.7], [0.05, q * 0.95]], 12, { y: l - 0.05, ...o }); }, bend * (k + 0.5)); }; seg(0, 0); }, 0, rz);
  [[-4.6, 0.16, 11, 1.15], [-1.6, 0.05, 13.4, 1.25], [1.5, -0.05, 12.8, 1.25], [4.5, -0.17, 10, 1.05]].forEach(([x, rz, L, w], i) => finger(x, 13, 0, rz, L, w, 0.24 + i * 0.05, i === 2 ? 2 : 9)); finger(-6, 5.4, 0.6, 0.85, 11, 1.35, 0.2);
}

export function pagoda(K, r, { n = 4, w = 12, c = AMBER } = {}) { // monastery: cabinets for walls, solar panels for eaves
  let y = -3; for (let i = 0; i < n; i++) { const q = w * (1 - i * 0.17), h = i ? 4.2 : 8; K.box(i % 2 ? 'brick' : 'planks', q, h, q * 0.8, { y, z: -w * 0.42, col: i % 2 ? [1.0, 0.9, 0.82] : [0.85, 0.5, 0.38], uo: r() }); for (let k = 0; k < 4; k++) if (r() < 0.8) K.box('kit', q * 0.11, 1.7, 0.12, { x: (k - 1.5) * q * 0.22, y: y + h - 2.7, z: -w * 0.42 + q * 0.4 + 0.03, ...(r() < 0.72 ? glow(c, 2.6) : { col: COL.black, surf: S.glass }) }); y += h; const e = q * 0.72, d = q * 0.62, top = q * 0.36; for (const [A, C, D, E] of [[[-e, 0, d], [e, 0, d], [top, 1.7, top * 0.7], [-top, 1.7, top * 0.7]], [[e, 0, -d], [-e, 0, -d], [-top, 1.7, -top * 0.7], [top, 1.7, -top * 0.7]], [[e, 0, d], [e, 0, -d], [top, 1.7, -top * 0.7], [top, 1.7, top * 0.7]], [[-e, 0, -d], [-e, 0, d], [-top, 1.7, top * 0.7], [-top, 1.7, -top * 0.7]]]) K.at(0, y, -w * 0.42, 0, () => { K.quad('kit', A, C, D, E, hex(0x1c2a3a), [0.3, 0.3, 0.1, 0]); K.quad('kit', C, A, [A[0], -0.3, A[2]], [C[0], -0.3, C[2]], tint(COL.wood, 0.5), S.wood); }); K.box('kit', e * 1.98, 0.22, d * 1.98, { y: y - 0.22, z: -w * 0.42, col: COL.woodD, surf: S.wood }); y += 1.1; }
  K.beam([0, y, -w * 0.42], [0, y + 6, -w * 0.42], 0.3, RUST); for (let i = 0; i < 4; i++) K.lathe('kit', [[0.9 - i * 0.18, 0], [0.95 - i * 0.18, 0.14]], 14, { y: y + 1.5 + i, z: -w * 0.42, inner: true, col: hex(0x8c7a50), surf: S.rust });
}

export function prayerLine(K, r, A, C, sag = 3) { // punch cards and ribbon cable, strung where the wind can read them
  K.cable(A, C, sag, 0.03, 14); const L = Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2]), n = Math.floor(L / 0.9), F = [0x9a3a2a, 0xb58a36, 0x3a6a7a, 0xb8b09a, 0x55703e].map(hex), dx = (C[0] - A[0]) / L, dz = (C[2] - A[2]) / L; for (let i = 1; i < n; i++) { const t = i / n, x = A[0] + (C[0] - A[0]) * t, z = A[2] + (C[2] - A[2]) * t, y = A[1] + (C[1] - A[1]) * t - Math.sin(t * Math.PI) * sag, h = R(r, 0.5, 0.95), w = 0.33, k = R(r, -0.35, 0.35), a = [x - dx * w, y, z - dz * w], b = [x + dx * w, y, z + dz * w], c = [x + dx * w - dz * k, y - h, z + dz * w + dx * k], d = [x - dx * w - dz * k, y - h, z - dz * w + dx * k], col = tint(F[i % 5], R(r, 0.7, 1.1)); if (r() < 0.12) continue; K.quad('kit', d, c, b, a, col, S.cloth); K.quad('kit', a, b, c, d, col, S.cloth); }
}
