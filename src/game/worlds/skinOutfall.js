import * as THREE from 'three';
import * as B from '../structures.js';
import { S, COL, hex } from '../kit.js';
import { fbm, vnoise, vergeY } from '../terrain.js';
import { shared } from '../materials.js';
import { mulberry } from '../districts.js';
import { now as lvl } from '../detail.js';
import * as M from './skinKit.js';
import * as P from './dripKit.js';
import { prill } from './dripProps.js';
import { veil } from './dripLay.js';
import { every } from './launchKit.js';
import { TAU, clamp, mix, sst, mul, mixc, R, sheet, tube, HUE, SHELL, FLOW, BONE } from './bitoKit.js';

// ---------------------------------------------------------------------------
// The outfall of MONOMER. Four pipes as wide as streets come out of the plant,
// walk down to the sea on legs and stop. What ran out of them for sixty years
// has set as it fell. The road climbs up between them.
//   line()   one pipe: its way beside the road, rings, saddles and legs
//   pour()   what hangs out of its mouth, down to the ground or the water
//   pellets()  beads on the road, thicker and thicker
//   snow()   beads in the air: light, slow, and never quite white
// Beads in bulk and the tower are those of THE DRIP and MONOMER.
// ---------------------------------------------------------------------------
const { pick, RUST } = M, Q = Math.PI / 2, CONC = { col: mul(COL.conc, 0.95), surf: S.conc };

export function outfall(W, a, b) {
  const r = W.r, m = W.m, F = W.F, f1 = W.f(W.L - 0.5);
  // beads heaped and fused, and the sacks they should have left in
  { const add = (name, range, fn, seed) => { const geo = M.bake(W.K, fn, 'poly', seed); F.types[name] = { parts: [{ geo, mat: W.K.mats.poly, cast: true, tint: true }], range }; F.disp.push(geo); };
    for (const [name, w, d, h, sd] of [['kBead', 2.4, 1.3, 1.4, 41], ['kBeadB', 2.0, 1.15, 1.15, 42]]) { const geo = P.bake((K, q) => { P.heap(K, q, { w, d, h, n: 18, m: 6, dust: 0.35 }); P.heap(K, q, { x: w * 0.6, z: 0.3, w: w * 0.6, d: d * 0.8, h: h * 0.55, n: 12, m: 4, dust: 0.35 }); }, mulberry(sd), 'bead'); F.types[name] = { parts: [{ geo, mat: W.K.mats.bead, cast: true, tint: true }], range: 300 }; F.disp.push(geo); }
    // a cubic metre in woven cloth: square at the seams, round where it bears
    const sack = (K, q, o) => K.at(o.x, o.y, o.z, o.ry || 0, () => { const c = mul(hex(0xaeaca0), R(q, 0.82, 1.08)), Y = [0, 0.05, 0.3, 0.62, 0.9, 1.0, 1.03], W1 = [0.38, 0.50, 0.57, 0.56, 0.49, 0.36, 0.04], sd = q() * 9; sheet(K, 16, 6, (i, j) => { const a = (i % 16) / 16 * TAU, C = Math.cos(a), Z = Math.sin(a), k = W1[j] / Math.pow(Math.pow(Math.abs(C), 4.5) + Math.pow(Math.abs(Z), 4.5), 1 / 4.5) * (1 + 0.05 * Math.sin(a * 7 + j * 2 + sd)); return [C * k, Y[j] * 1.04, Z * k]; }, { wrap: true, flip: true, col: (i, j) => mul(c, j > 4 ? 0.72 : 0.9 + 0.12 * vnoise(i * 0.9 + sd, j)), uv: (i, j) => [i * 0.25, Y[j]], surf: [BONE, 0, 0, 0.5] }); for (const s of [-1, 1]) tube(K, (t) => [s * 0.33 + Math.sin(t * Math.PI) * s * 0.03, 0.9 + Math.sin(t * Math.PI) * 0.36, mix(-0.4, 0.4, t)], () => 0.035, { n: 5, m: 6, tiles: 1, col: hex(0x3d6478), surf: [BONE, 0, 0, 0.3] }); }, o.rx || 0, o.rz || 0);
    add('kSack', 260, (K, q) => { for (const x of [-1.24, 0.02, 1.26]) sack(K, q, { x: x + R(q, -0.04, 0.04), y: 0.0, z: R(q, -0.06, 0.06), ry: R(q, -0.09, 0.09), rz: R(q, -0.05, 0.05) }); sack(K, q, { x: -0.6, y: 1.0, z: 0.04, ry: 0.15, rz: 0.05 }); sack(K, q, { x: 1.7, y: 0.52, z: 1.05, rx: 1.5, ry: 0.3 }); }, 43); }
  W.v_beads = (s0, s1, side) => W.rowOf(s0, s1, side, 3.1, 0.85, ['kBead', 'kBead', 'kBeadB'], { sc: [0.9, 1.2], dy: 0.05 }); W.v_sacks = (s0, s1, side) => W.rowOf(s0, s1, side, 3.9, 0.85, ['kSack'], { dy: 0.02, sc: [0.95, 1.05], spin: 0.08 });

  // where a pipe runs: metres along the road, then straight on into the plant
  const pt = (S0, side, dd) => { if (S0 <= W.L - 1) { const [x, z, f] = W.pos(S0, side, dd); return [x, z, f]; } const u = S0 - W.L + 0.5, l = (W.wd + dd) * side; return [f1.x + f1.tx * u + f1.nx * l, f1.z + f1.tz * u + f1.nz * l, f1]; };
  const END = W.L + 60, y1 = f1.y;
  line(W, pt, { side: 1, dd: 18, rad: 7.4, from: a + 262, to: END, y0: W.SEA + 24, y1: y1 + 7, tone: HUE.milk, fall: 1 });
  line(W, pt, { side: -1, dd: 22, rad: 9.2, from: a + 392, to: END, y0: W.SEA + 27, y1: y1 + 9, tone: HUE.bone, fall: 1 });
  line(W, pt, { side: -1, dd: 66, rad: 11.5, from: a + 178, to: a + 760, y0: W.SEA + 22, y1: y1 + 6, tone: mixc(HUE.milk, HUE.tea, 0.4), fall: 1, home: true });
  line(W, pt, { side: 1, dd: 54, rad: 5.2, from: a + 396, to: END, y0: W.SEA + 27, y1: y1 + 14, tone: HUE.tea, fall: 0.6 });
  // one that let go of its legs. It lies where it fell, along the shelf
  { const P = (S0, dd, y) => { const [x, z] = W.pos(S0, 1, dd); return [x, W.ground(x, z) + y, z]; }; const A = P(a + 150, 30, 2.6), C = P(a + 206, 26, 3.4); W.key(a + 180); for (const t of [0.12, 0.4, 0.7, 0.95]) W.dr.solid0.push([mix(A[0], C[0], t), mix(A[2], C[2], t), 9]); pipe(W, (t) => A.map((v, k) => mix(v, C[k], t)), 5.2, 58, HUE.tea, { ends: [1, 1], r }); }
  gate(W, a + 868); works(W); pellets(W, a); snow(W, W.s(a + 40), W.s(W.L));
  W.verges(a, a + 120, ['ridge', 'nets']); W.verges(a + 120, a + 420, ['beads', 'ridge', 'sacks']); W.verges(a + 420, b, ['beads', 'beads', 'sacks']);
}

// the shell of one length of pipe; path(t) is its axis in the world. ends: 1 where one can look in
function pipe(W, path, rad, len, tone, { ends = [0, 0], r, m = null, soot = 0.5, bore = ends[0] || ends[1], dark = 0 } = {}) {
  const K = W.K, n = rad > 8 ? 34 : 26, N = m || Math.max(1, Math.round(len / 8)), sd = r() * 30;
  tube(K, path, () => rad, { n, m: N, tiles: TAU * rad, len, col: (t, a) => mul(tone, (0.78 + 0.2 * vnoise(a * 1.6 + sd, t * len / 9)) * (1 - 0.28 * sst(0.6, -0.9, Math.sin(a)))), surf: [SHELL, 0, 0.05, soot] });
  if (bore) tube(K, path, () => rad - 0.55, { n, m: N, tiles: TAU * rad, len, inside: true, col: mul(HUE.tea, 0.42), surf: [SHELL, 0, 0.3, 0.7] });
  const face = (t, t2) => { const p = path(t), q = path(t2), h = Math.atan2(p[0] - q[0], p[2] - q[2]); K.at(p[0], p[1], p[2], h, () => { K.lathe('kit', [[rad - 0.6, -0.1], [rad - 0.6, 0.35], [rad + 0.5, 0.35], [rad + 0.5, -0.5], [rad, -0.5]], n, { rx: Q, col: mul(COL.rust, 0.9), surf: S.rust, cap: false }); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; K.cyl('kit', 0.16, 0.16, 0.25, 6, { x: Math.cos(a) * (rad + 0.22), y: Math.sin(a) * (rad + 0.22), z: 0.33, rx: Q, ...RUST }); } }); }; if (dark) { const p = path(1), q = path(0.9); K.at(p[0], p[1], p[2], Math.atan2(q[0] - p[0], q[2] - p[2]), () => K.lathe('kit', [[rad, 0], [0.02, 0.3]], n, { rx: Q, col: COL.black })); } if (ends[0]) face(0, 0.05); if (ends[1]) face(1, 0.95);
}
function line(W, pt, { side, dd, rad, from, to, y0, y1, tone, fall = 1, home = false }) {
  const K = W.K, r = W.r, G = W.g, at = (S0) => { const [x, z, f] = pt(S0, side, dd), t = clamp((S0 - from) / (W.L - from), 0, 1.1); return [x, mix(y0, y1, Math.pow(t, 1.25)), z, f]; }, st = 22, n = Math.round((to - from) / st);
  for (let i = 0; i < n; i++) { const s0 = from + i * st, s1 = s0 + st; K.stretch(W.s(clamp(s0 + st / 2, 0, W.L - 2))); pipe(W, (t) => at(mix(s0, s1, t)), rad, st, tone, { ends: [i === 0 ? 1 : 0, 0], bore: i < 5, dark: i === 4, r, m: 3, soot: i < 2 ? 0.8 : 0.5 });
    // rings: one to bolt it by, two to keep it round
    const ring = (S0, w, h, o) => { const p = at(S0), q = at(S0 + 1), hd = Math.atan2(q[0] - p[0], q[2] - p[2]); K.at(p[0], p[1], p[2], hd, () => { K.lathe('kit', [[rad - 0.1, -w / 2], [rad + h, -w / 2], [rad + h, w / 2], [rad - 0.1, w / 2]], rad > 8 ? 34 : 26, { rx: Q, ...o, cap: false }); }); }; ring(s0 + 0.1, 0.9, 0.5, { col: mul(COL.rust, 0.95), surf: S.rust }); for (const u of [7.3, 14.6]) ring(s0 + u, 0.35, 0.22, { col: mul(tone, 0.7), surf: S.conc });
    if (i % 2 === 1 || i === 0) legs(W, at(i ? s0 : s0 + 9), at(s0 + 10), rad, r, G);
    if (i && r() < 0.5) drips(W, at(s0 + 0.4), rad, r, Math.round(R(r, 3, 7)), 4.5); // every joint has wept
  }
  // walkway along the top, for whoever had to look inside
  let p = null; for (let i = 0; i <= n * 2; i++) { const s0 = Math.min(to, from + i * st / 2), q = at(s0); K.stretch(W.s(clamp(s0, 0, W.L - 2))); if (p) { const A = [p[0], p[1] + rad + 0.55, p[2]], C = [q[0], q[1] + rad + 0.55, q[2]], hd = Math.atan2(C[0] - A[0], C[2] - A[2]), nx = Math.cos(hd) * 0.8, nz = -Math.sin(hd) * 0.8; K.beam([A[0], A[1], A[2]], [C[0], C[1], C[2]], 1.5, { ...RUST, t2: 1.5 }); for (const s of [-1, 1]) if (r() > 0.12) { K.beam([A[0] + nx * s, A[1] + 1.8, A[2] + nz * s], [C[0] + nx * s, C[1] + 1.8, C[2] + nz * s], 0.09, RUST); K.beam([C[0] + nx * s, C[1] + 0.5, C[2] + nz * s], [C[0] + nx * s, C[1] + 1.8, C[2] + nz * s], 0.09, RUST); } } p = q; }
  const p0 = at(from), q0 = at(from + 2), hd = Math.atan2(p0[0] - q0[0], p0[2] - q0[2]); K.stretch(W.s(from)); const gy = Math.max(W.ground(p0[0] + Math.sin(hd) * 7, p0[2] + Math.cos(hd) * 7), W.SEA); W.dr.solid0.push([p0[0] + Math.sin(hd) * 6, p0[2] + Math.cos(hd) * 6, rad * 1.6]);
  K.at(p0[0], p0[1], p0[2], hd, () => { pour(K, r, rad - 0.55, p0[1] - gy, fall, side); if (home) lodger(K, r, rad); });
}
// a saddle, two raked columns, braces, and a block each to stand on
function legs(W, p, q, rad, r, G) {
  const K = W.K, hd = Math.atan2(q[0] - p[0], q[2] - p[2]), nx = Math.cos(hd), nz = -Math.sin(hd), w0 = rad * 0.82; let ok = true; const foot = [-1, 1].map((s) => { const H = 26, x = p[0] + nx * s * (w0 + 2.2), z = p[2] + nz * s * (w0 + 2.2); if (G.query(x, z).d < W.wd + 2.4) ok = false; return [x, Math.max(W.ground(x, z), W.SEA - 3), z]; }); if (!ok) return;
  if (p[1] - rad - foot[0][1] < 1) return; for (const f of foot) W.claim(f[0], f[2], 1.9, { force: true });
  K.at(p[0], p[1], p[2], hd, () => { for (const z of [-1.3, 1.3]) { const N = 9; let a = null; for (let i = 0; i <= N; i++) { const t = -2.35 + i / N * 1.56, c = [Math.cos(t) * (rad + 0.5), Math.sin(t) * (rad + 0.5), z]; if (a) K.beam(a, c, 0.9, { ...RUST, t2: 0.8 }); a = c; } } K.box('kit', w0 * 2 + 1.6, 1.2, 3.6, { y: -rad * 0.80 - 2.6, col: mul(COL.rust, 0.85), surf: S.rust }); for (const s of [-1, 1]) K.box('kit', 1.4, rad * 0.42 + 1.5, 3.0, { x: s * w0 * 0.95, y: -rad * 0.80 - 1.4, col: mul(COL.rust, 0.95), surf: S.rust }); });
  const T = [-1, 1].map((s) => [p[0] + nx * s * w0, p[1] - rad * 0.8 - 2.4, p[2] + nz * s * w0]), tx = Math.sin(hd), tz = Math.cos(hd); for (const i of [0, 1]) { const f = foot[i], t = T[i]; for (const e of [-1.3, 1.3]) K.beam([f[0] + tx * e * 1.6, f[1] - 0.6, f[2] + tz * e * 1.6], [t[0] + tx * e, t[1], t[2] + tz * e], 1.15, { round: 12, ...RUST, t2: 0.95 }); K.box('kit', 5, 3.6, 7.2, { x: f[0], y: f[1] - 2.7, z: f[2], ry: hd, ...CONC }); }
  const H = T[0][1] - foot[0][1], k = Math.max(1, Math.round(H / 9)); for (let i = 0; i < k; i++) { const u = i / k, v = (i + 1) / k, L = (c, t, e) => [mix(foot[c][0], T[c][0], t) + tx * e, mix(foot[c][1], T[c][1], t), mix(foot[c][2], T[c][2], t) + tz * e]; for (const e of [-1.5, 1.5]) { K.beam(L(0, u, e), L(1, v, e), 0.42, RUST); if (r() > 0.2) K.beam(L(1, u, e), L(0, v, e), 0.42, RUST); K.beam(L(0, v, e), L(1, v, e), 0.5, RUST); } }
}
// what hangs from a seam: cones that ran, thinned and stopped
function icicle(K, r, x, y, z, l, w) { const c = mixc(HUE.milk, HUE.tea, r() * 0.8), bx = R(r, -0.05, 0.05) * l, bz = R(r, -0.05, 0.05) * l; tube(K, (t) => [x + bx * t * t, y - t * l, z + bz * t * t], (t) => w * (Math.pow(1 - t, 0.7) * (1 + 0.2 * Math.sin(t * 9 + x)) + (t > 0.9 ? 0 : 0.12)), { n: 7, m: 6, tiles: 1, len: l, col: (t) => mul(c, 0.8 + 0.3 * t), surf: [FLOW, 0, 0.05, 0.35] }); }
function drips(W, p, rad, r, n, max) { const f = p[3]; for (let i = 0; i < n; i++) { const a = -Q + R(r, -0.8, 0.8), l = R(r, 0.6, max) * (r() < 0.2 ? 1.6 : 1); icicle(W.K, r, p[0] + f.nx * Math.cos(a) * rad, p[1] + Math.sin(a) * (rad + 0.4), p[2] + f.nz * Math.cos(a) * rad, l, R(r, 0.16, 0.4)); } }
// the fall itself. The mouth is at the origin, it pours to +z; H metres down to what stopped it
function pour(K, r, rad, H, k, side) {
  const NU = 56, NV = 22, sd = r() * 60, drop = H - 0.4, wide = rad * 0.94, tone = (v, n) => mul(mixc(HUE.milk, HUE.tea, clamp(0.25 + 0.55 * n + 0.2 * v, 0, 1)), 0.92 + 0.24 * n);
  // down the front: folds that deepen as it falls, a waist, and a skirt where it met the ground
  const P = (i, j, back) => { const u = i / NU * 2 - 1, v = j / NV, a = -Q + u * 1.12, fold = fbm(u * 5 + sd, v * 0.9 + 3, 3) - 0.47, rope = Math.sin(u * 17 + fbm(u * 3 + sd, v * 2, 2) * 5) * 0.5 + Math.sin(u * 41 + v * 2 + sd) * 0.2; const lip = [Math.cos(a) * rad, Math.sin(a) * rad, 0.3], t = sst(0, 1, v), sp = 1 - 0.30 * Math.sin(Math.min(1, v * 1.25) * Math.PI) * (1 - 0.3 * k) + 0.55 * Math.pow(Math.max(0, v - 0.72) / 0.28, 1.6); const x = lip[0] * mix(1, sp, sst(0, 0.3, v)) + fold * 2.2 * v, y = mix(lip[1], -drop - rad * 0.0, Math.pow(v, 1.12)) , z = 0.3 + (4.6 + rad * 0.32) * Math.pow(v, 0.52) * (1 - 0.35 * u * u) + (fold * 3.6 + rope * 0.62) * sst(0, 0.35, v) + 3.4 * Math.pow(Math.max(0, v - 0.75) / 0.25, 1.8) - (back ? 1.5 + 2.2 * v : 0); return [x, y, z]; };
  sheet(K, NU, NV, (i, j) => P(i, j, false), { flip: true, col: (i, j) => tone(j / NV, fbm(i * 0.23 + sd, j * 0.07, 3)), uv: (i, j) => [i / NU * rad * 2.4, j / NV * H], surf: (i, j) => [FLOW, 0, 0, 0.55 + 0.25 * j / NV] }); sheet(K, NU / 2, NV / 2, (i, j) => P(i * 2, j * 2, true), { col: mul(HUE.tea, 0.55), uv: (i, j) => [i / NU * rad * 4.8, j / NV * 2 * H], surf: [FLOW, 0, 0.2, 0.5] });
  sheet(K, 18, 3, (i, j) => { const a = -Q + (i / 18 * 2 - 1) * 1.12, q = rad - 0.05 - 0.6 * Math.sin(i / 18 * Math.PI) * (1 - j / 3) * 0.5; return [Math.cos(a) * q, Math.sin(a) * q, 0.32 - j * 3]; }, { col: mul(HUE.milk, 0.8), uv: (i, j) => [i, j * 3], surf: [FLOW, 0, 0.1, 0.6] }); // still lying in the pipe
  // where it landed: it ran, set, and the next lot ran over that
  for (let q = 0; q < 3; q++) { const RR = rad * (2.5 - q * 0.62), h0 = -drop + q * rad * 0.16, N = 40, J = 5, s2 = sd + q * 9; sheet(K, N, J, (i, j) => { const a = i / N * TAU, e = 1 + 0.55 * (fbm(Math.cos(a) * 1.9 + s2, Math.sin(a) * 1.9, 3) - 0.45), t = j / J, k2 = RR * e * (1 - t); const y = rad * 0.20 * Math.pow(1 - Math.pow(1 - t, 3.2), 0.6) + (t < 0.01 ? -1.6 : 0); return [Math.cos(a) * k2, h0 + y, 5 + rad * 0.55 + Math.sin(a) * k2 * 0.86]; }, { wrap: true, flip: true, col: (i, j) => tone(0.2, fbm(i * 0.3 + s2, j * 0.5, 2)), uv: (i, j) => [i / N * RR * 3, j / J * RR], surf: [FLOW, 0, 0, 0.75] }); }
  // threads that never reached it
  for (let i = 0, n = Math.round(26 * k + 8); i < n; i++) { const a = -Q + R(r, -1.35, 1.35), l = Math.min(drop * 0.8, R(r, 0.8, 5) * (r() < 0.3 ? 2.6 : 1)); icicle(K, r, Math.cos(a) * (rad + 0.3), Math.sin(a) * (rad + 0.3), R(r, 0.1, 0.9), l, R(r, 0.14, 0.42)); } for (let i = 0; i < 9; i++) { const u = R(r, -0.7, 0.7), v = R(r, 0.3, 0.6), p = P(Math.round((u + 1) / 2 * NU), Math.round(v * NV), false); icicle(K, r, p[0], p[1], p[2] + 0.3, R(r, 2, 6), R(r, 0.3, 0.6)); }
}
// somebody lives in the widest one: a front of boards and tin a few metres in, a stair of nets, washing
function lodger(K, r, rad) {
  K.at(0, 0, -7, 0, () => { const w = rad * 1.5, y0 = -rad * 0.62; K.box('planks', w, 0.3, 6.4, { y: y0, z: 2.4, col: [0.78, 0.72, 0.64] }); K.box('planks', w, rad * 0.95, 0.3, { y: y0 + 0.3, z: -0.6, col: [0.72, 0.66, 0.58] }); K.box('corr', w + 0.8, 0.1, 4, { y: y0 + rad * 0.98, z: 0.8, rx: 0.12, col: [0.66, 0.55, 0.48] }); for (const x of [-w * 0.3, w * 0.12]) { K.box('kit', 1.7, 1.5, 0.1, { x, y: y0 + 2.4, z: -0.42, col: hex(0xffc67a), surf: [0.5, 0, 0, 1.4] }); K.box('kit', 0.1, 1.5, 0.14, { x, y: y0 + 2.4, z: -0.4, col: COL.woodD, surf: S.wood }); } K.box('kit', 1.3, 2.6, 0.12, { x: w * 0.34, y: y0 + 0.3, z: -0.42, col: hex(0x4f6a66), surf: S.wood }); K.cable([-w * 0.48, y0 + 4.2, 4.6], [w * 0.48, y0 + 4.4, 4.6], 0.5, 0.05, 8, M.ROPE); for (let i = 0; i < 7; i++) { const x = -w * 0.4 + i * w * 0.13, h = R(r, 1.1, 1.9); K.quad('kit', [x, y0 + 4.0 - h, 4.9], [x + 1.1, y0 + 4.0 - h * 0.95, 4.8], [x + 1.1, y0 + 3.95, 4.6], [x, y0 + 3.98, 4.6], mul(pick(r, M.FADE), 0.95), S.cloth); } for (const s of [-1, 1]) K.beam([s * w * 0.48, y0, 5.4], [s * w * 0.48, y0 + 1.2, 5.4], 0.12, M.WOOD); K.beam([-w * 0.48, y0 + 1.15, 5.4], [w * 0.48, y0 + 1.15, 5.4], 0.1, M.WOOD); });
}
// a thinner pipe over the road, and what the sign on it was for
function gate(W, S0) {
  const K = W.K, r = W.r, wx = W.wd + 5.4, H = 10.6; for (const s of [1, -1]) { const [x, z] = W.pos(S0, s, 5.4); W.claim(x, z, 2.4, { force: true }); }
  W.over(S0, () => { for (const s of [1, -1]) { for (const z of [-1.8, 1.8]) { K.beam([s * wx, -5, z], [s * wx, H - 2.2, z], 0.7, RUST); K.box('kit', 1.7, 0.7, 1.7, { x: s * wx, y: -0.4, z, ...CONC }); } for (let y = 0; y < H - 3; y += 2.8) { K.beam([s * wx, y, -1.8], [s * wx, y + 2.8, 1.8], 0.22, RUST); K.beam([s * wx, y, 1.8], [s * wx, y + 2.8, -1.8], 0.22, RUST); } K.box('kit', 1.6, 0.6, 5, { x: s * wx, y: H - 2.4, col: mul(COL.rust, 0.9), surf: S.rust }); }
    for (const [z, rad, c] of [[-1.35, 1.25, HUE.milk], [1.5, 0.9, HUE.tea]]) { const y = H + (rad - 1); tube(K, (t) => [mix(-wx - 26, wx + 26, t), y, z], () => rad, { n: 16, m: 8, tiles: TAU * rad, len: 80, col: mul(c, 0.9), surf: [SHELL, 0, 0.1, 0.5] }); for (let x = -wx - 22; x < wx + 24; x += 5.5) K.lathe('kit', [[rad, -0.2], [rad + 0.22, -0.2], [rad + 0.22, 0.2], [rad, 0.2]], 16, { x, y, z, rz: Q, col: COL.rust, surf: S.rust, cap: false }); }
    for (let i = 0; i < 26; i++) { const x = R(r, -wx, wx), edge = Math.abs(x) / wx; icicle(K, r, x, H - 1.0, R(r, -1.6, -0.9), R(r, 0.4, 1.3) + edge * edge * 1.6, R(r, 0.08, 0.24)); }
    for (const s of [1, -1]) K.at(0, H + 0.5, s * 2.75, s > 0 ? 0 : Math.PI, () => { K.box('kit', 15.4, 0.12, 0.4, { y: -0.4, z: -0.2, ...RUST }); K.at(0, 2.5, 0, 0, () => W.sign(15, 2.8, (g, w, h) => { g.fillStyle = '#bdb5a0'; g.fillRect(0, 0, w, h); g.fillStyle = '#3c4a46'; g.fillRect(0, 0, w, h * 0.12); g.fillRect(0, h * 0.88, w, h * 0.12); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${h * 0.52}px Arial`; g.fillText('M O N O M E R', w * 0.40, h * 0.5, w * 0.68); g.font = `800 ${h * 0.17}px Arial`; g.fillText(s > 0 ? 'ALL OUT' : 'ALL IN', w * 0.87, h * 0.36, w * 0.2); g.fillText('BY WEIGHT', w * 0.87, h * 0.62, w * 0.2); })); }); });
}
// the works from the sea side: the tower it all comes down from, two halls, and nobody at the back door
function works(W) {
  const K = W.K, r = W.r, L = W.L;
  const f = W.f(L - 0.5), F = (u, l, y = 0) => [f.x + f.tx * u + f.nx * l, f.y + y, f.z + f.tz * u + f.nz * l]; W.key(L - 4);
  K.at(...F(0, 0, 0), f.h, () => { for (const [x, z, w, d, h, c] of [[43, 96, 58, 40, 27, 0x9d9484], [-45, 104, 62, 46, 34, 0x8f8a7e], [0, 84, 30, 16, 13, 0x857f73]]) { K.box('kit', w, h + 8, d, { x, y: -8, z, col: hex(c) }); for (let u = -w / 2 + 3; u < w / 2; u += 6.2) { K.box('kit', 0.9, h + 0.4, 0.9, { x: x + u, z: z - d / 2 - 0.2, col: mul(hex(c), 0.8) }); if (h > 20) for (let y = 8; y < h - 4; y += 9) { const on = r() < 0.12; if (r() < 0.6) K.box('kit', 3.6, 4.2, 0.2, { x: x + u + 3.1, y, z: z - d / 2 - 0.05, col: on ? hex(0xffcf8a) : COL.black, surf: on ? [0.5, 0, 0, 1.2] : S.glass }); } } K.box('kit', w + 1.4, 1.2, d + 1.4, { x, y: h, z, col: mul(hex(c), 0.7) }); P.bead(K, 14, 4, (i, j) => { const u = i / 14, v = j / 4; return [x + (u - 0.5) * w, h + 1.1 + 1.5 * Math.sin(v * Math.PI) * (0.6 + 0.4 * Math.sin(i * 1.7)), z + (v - 0.5) * d]; }, { surf: [0, 0, 0, 0.1], flip: true }); K.at(x, 0, z - d / 2 - 1.2, Math.PI, () => P.bank(K, r, w * 0.96, { h: 2.6, d: 4, dust: 0.3 })); }
    K.box('kit', 13, 8.6, 0.5, { y: 0, z: 75.8, col: COL.black }); K.at(4, 0, 150, 2.4, () => prill(K, r, { h: 98, heaps: false })); B.gallery(K, r, [-4, 62, 142], [-40, 36, 112], { w: 4, h: 4 }); });
  const T = F(150, 4, 104); for (const [y, y0, top, wide, bl, k] of [[0, 2, 14, 60, 70, 1.1], [-3, 6, 10, 30, 34, 0.9]]) W.dr.scene.add(veil(W.t.disposables, T[0], T[1] + y, T[2], f.y + y0, { top, wide, blow: [W.wind[0] * bl, W.wind[1] * bl], k }));
}
// loose ones on the road: a few where the first pipe ends, a hand deep at the gate. The wheels keep two pairs of tracks clear
function pellets(W, a) {
  let was = null; P.go.value = 0; (W.dr.movers ||= []).push((t, s, cam, dt) => { if (dt > 0) { const v = was == null ? 0 : Math.abs(s - was) / dt; was = s; if (v < 140) P.go.value += (clamp((v - 10) / 30, 0, 1) - P.go.value) * Math.min(1, dt * 4); } }); // at speed they run together into one tone, as on THE DRIP
  const t = W.t, hw = W.hw, wd = W.wd, X = [hw * 0.5, hw - 0.7, hw + 0.15, hw + 0.7, hw + 1.6, hw + 3, hw + 4.8].filter((v) => v < wd - 0.1), lat = [...X.map((v) => -v).reverse(), 0, ...X], n = lat.length, mat = P.litterMat(W.wind), thick = (S0) => { const u = S0 - a; return 0.10 * sst(90, 260, u) + 0.24 * sst(300, 640, u) + 0.40 * sst(640, W.L - a - 60, u); }; t.disposables.push(mat); const lo = W.rev ? 0 : Math.floor((a + 80) / t.ds), hi = W.rev ? Math.ceil((W.L - a - 80) / t.ds) : t.N - 1;
  for (let c0 = lo; c0 < hi; c0 += 80) { const c1 = Math.min(c0 + 80, hi), p = [], N = [], u = [], c = [], s = [], I = []; for (let i = c0; i <= c1; i++) { const m = t.samples[i], S0 = W.s(i * t.ds), k = thick(S0), sa = t.samples[Math.max(0, i - 1)], sb = t.samples[Math.min(t.N - 1, i + 1)], sl = (sb.y - sa.y) / (2 * t.ds), il = 1 / Math.hypot(1, sl);
      for (const l of lat) { const x = l / hw, y = Math.abs(l) <= hw - 0.6 ? m.y + 0.02 - 0.05 * x * x : vergeY(t, i * t.ds, l); p.push(m.x + m.nx * l, y + 0.018, m.z + m.nz * l); N.push(-sl * m.tx * il, il, -sl * m.tz * il); u.push(l * W.dir, S0); c.push(...P.PELLET); s.push(0, k, 0, 0); } if (i > c0) for (let q = 0; q < n - 1; q++) { const o = (i - c0) * n + q, e = o - n; I.push(e, o, e + 1, e + 1, o, o + 1); } }
    const g = new THREE.BufferGeometry(); for (const [k, v, q] of [['position', p, 3], ['normal', N, 3], ['uv', u, 2], ['color', c, 3], ['aSurf', s, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, q)); g.setIndex(I); const me = new THREE.Mesh(g, mat); me.receiveShadow = true; me.renderOrder = 1; W.dr.scene.add(me); t.disposables.push(g); }
}

// beads: a box of air that goes along with the eye. Close by one sees that they are round
function snow(W, s0, s1) {
  const N = 2600, P = new Float32Array(N * 4), r = W.r, BOX = [64, 34, 64]; for (let i = 0; i < N; i++) { P[i * 4] = r() * BOX[0]; P[i * 4 + 1] = r() * BOX[1]; P[i * 4 + 2] = r() * BOX[2]; P[i * 4 + 3] = r(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aP', new THREE.BufferAttribute(P, 4)); const u = { uTime: shared.time, uK: { value: 0 }, uB: { value: new THREE.Vector3(...BOX) }, uPx: { value: 700 }, uC: { value: new THREE.Color(0xe6e3d8) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'attribute vec4 aP; uniform float uTime,uK,uPx; uniform vec3 uB; varying float vA; void main(){ float v=1.5+aP.w*1.6; vec3 p=aP.xyz+vec3(uTime*2.4+sin(uTime*.9+aP.w*40.)*.5,-uTime*v,uTime*1.4+cos(uTime*.7+aP.w*60.)*.5); p=mod(p-cameraPosition+uB*.5,uB)-uB*.5; vec4 q=viewMatrix*vec4(p+cameraPosition,1.); float d=-q.z; vA=smoothstep(.4,2.5,d)*smoothstep(31.,22.,length(p.xz))*step(fract(aP.w*7.3),uK); gl_Position=projectionMatrix*q; gl_PointSize=vA>0.?clamp((.045+.05*fract(aP.w*13.))*uPx/max(d,.3),1.3,15.):0.; }',
    fragmentShader: 'varying float vA; uniform vec3 uC; void main(){ vec2 c=gl_PointCoord*2.-1.; float r2=dot(c,c); if(r2>1.||vA<.02) discard; float n=sqrt(1.-r2); gl_FragColor=vec4(uC*(.55+.5*max(0.,n*.6-c.y*.5)),vA*.92); }' });
  const me = new THREE.Points(g, m), lo = Math.min(s0, s1), hi = Math.max(s0, s1); me.frustumCulled = false; me.visible = false; me.renderOrder = 5; W.dr.scene.add(me); W.t.disposables.push(g, m); const at = (s) => (W.rev ? sst(hi, hi - 420, s) : sst(lo, lo + 420, s)); // thin at first, thick at the gates
  every(W.dr, (time, s) => { const k = s > lo - 5 && s < hi + 5 ? 0.06 + 0.94 * at(s) : 0; me.visible = k > 0; if (!k) return; u.uK.value = k; g.setDrawRange(0, Math.round(N * [0.22, 0.4, 0.7, 1][clamp(lvl.rank, 0, 3)])); u.uPx.value = Math.max(300, (W.t.world?.R?.domElement?.height || 720) * 0.95); });
}
