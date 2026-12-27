import * as B from '../structures.js';
import { S, COL, hex } from './draftLay.js';
import * as P from './draftKit.js';
import { skins, hedge, topiary, ringOf } from './launchKit.js';
import { home } from './launchModel.js';
import { roof } from './launchLay.js';
import { fbm } from '../terrain.js';
import { spool } from './draftTerrace.js';
import { STEP } from './draftLand.js';

// ---------------------------------------------------------------------------
// The first half of FIRST DRAFT: the last lawn of Tomorrow, the hills in their
// layers, the plate behind the gantry, and the supports of a hill nobody has
// got round to.
// ---------------------------------------------------------------------------
const { HUE, Q, TAU, mul, mixc, R, pick, sst } = P, RUST = { col: COL.rust, surf: S.rust }, WOOD = { col: COL.wood, surf: S.wood }, LAWN = [0.60, 0.42, 0.44];
const oval = (w, d, r, x = 0, z = 0) => ringOf({ w, d, r, x, z }, 4).map((p) => [p[0], p[1]]);

// lines of plastic laid round something first, to get the flow going. It is what stands between you and the drop here
export function skirt(W, a, b, side, { dd = 0.75, q = 0.42, col = HUE.putty, gaps = 0.06 } = {}) {
  const r = W.r; let S0 = a; while (S0 < b - 3) { const len = Math.min(b - S0, R(r, 26, 60)), e = S0 + len, c = mul(P.pick(r, [col, col, HUE.grey, HUE.bone]), R(r, 0.88, 1.08)); W.key((S0 + e) / 2);
    const at = (d, h, w) => (t) => { const [x, z, m] = W.pos(S0 + len * t, side, dd + d + Math.sin((S0 + len * t) * 0.31 + d * 9) * w); return [x, m.y - 0.3 + h, z]; }, m = Math.max(3, Math.round(len / 4.5)), o = { n: 8, m, len, col: c, lay: 0.55, dirt: 0.8, green: 0.5 };
    P.line(W.K, at(-0.36, q * 0.8, 0.05), q, o); P.line(W.K, at(0.5, q * 0.8, 0.06), q, o); P.line(W.K, at(0.07, q * 2.25, 0.07), q, { ...o, col: mul(c, 1.05) }); S0 = e; if (r() < gaps * 6) { const g = Math.min(4.5, b - e); if (g > 2) W.at(e + g / 2, side, dd - 0.1, (K) => { for (let i = 0; i < 6; i++) K.lathe('kit', [[0.2, 0], [0.42, 0.03], [0.46, 0.13], [0.42, 0.23], [0.2, 0.25]], 11, { x: -1.6 + (i % 4) * 1.02, y: -0.1 + Math.floor(i / 4) * 0.25, z: R(r, -0.2, 0.2), col: COL.rubber, surf: S.rubber }); }, { y: W.f(e).y - 0.3 }); S0 += g; } }
}

// the outermost line of the layer the road lies on. Low, but a wheel does not get over it; where there is a guard rail nobody bothered
export function brim(W, a, b, side) {
  const r = W.r, g = W.rev ? -side : side, rail = (S0) => (W.t.rails || []).some(([p, q, d]) => d === g && W.s(S0) > p * W.t.ds + 4 && W.s(S0) < q * W.t.ds - 4); let S0 = a;
  while (S0 < b - 3) { const len = Math.min(b - S0, R(r, 14, 34)); if (!rail(S0 + len / 2) || !rail(S0) || !rail(S0 + len)) { const q = R(r, 0.27, 0.33), y0 = W.f(S0 + len / 2).y, c = mixc(spool(Math.floor((y0 - 0.3) / STEP)), HUE.putty, 0.35); W.key(S0 + len / 2); P.line(W.K, (t) => { const [x, z, m] = W.pos(S0 + 0.4 + (len - 0.8) * t, side, 0.42 + 0.07 * Math.sin((S0 + len * t) * 0.4)); return [x, m.y + q * 0.75, z]; }, q, { n: 7, m: Math.max(3, Math.round(len / 4)), len, col: c, lay: 0.5, dirt: 0.85, green: 0.5 }); } S0 += len; }
}

// ---- 1. the last lawn -------------------------------------------------------------------------------
// a home as it comes: rounded walls in layers, up to k of its height
function draftHome(K, r, k = 1, col = HUE.milk) {
  const o = { lay: 0.3, dirt: 0.45, green: 0.15 }, h = 6.4 * k, wall = (w, d, q, y0, y1, x = 0, c = col) => { if (y1 > y0 + 0.05) P.block(K, oval(w, d, q, x), y0, y1, c, o); };
  wall(12.4, 9.4, 2.4, 0, Math.min(3.0, h)); if (h > 3) wall(13.8, 10.8, 3.0, 3.0, 3.34, 0, mul(col, 0.9)); if (h > 3.4) wall(10.6, 8.4, 2.6, 3.34, Math.min(6.1, h), 0.9); if (h > 6.1) wall(11.9, 9.7, 3.0, 6.1, 6.5, 0.9, mul(col, 0.9));
  K.box('kit', 1.35, 2.3, 0.3, { x: 3.5, y: 0.1, z: 4.68, col: COL.black, ao: 1 }); K.box('kit', 5.2, 1.7, 0.3, { x: -2.4, y: 0.7, z: 4.68, col: COL.black, surf: S.glass, ao: 1 }); if (h > 5) K.box('kit', 7.4, 1.1, 0.3, { x: 0.9, y: 4.1, z: 4.18, col: COL.black, surf: S.glass, ao: 1 });
}
export function lawn(W, a, b) {
  const K = skins(W.K), r = W.r, end = 452;
  K.mats.white.color.setScalar(0.7); // nobody washes these any more
  // the lawn, and the edge where it ends: a hand of green on half a metre of plastic
  for (const side of [1, -1]) { const D = [-3.6, -0.4, 1.2, 4, 10, 19, 31, 46], hy = (S0, dd) => { const [x, z, m] = W.pos(S0, side, dd); return dd <= 0 ? -0.2 - 0.04 * Math.max(0, -dd - 2) : W.ground(x, z) - m.y + 0.12 + 0.34 * sst(0, 4, dd); };
    for (let S0 = 0; S0 < end - 1; S0 += (end) / 38) { const S1 = S0 + end / 38; W.key((S0 + S1) / 2); for (let j = 0; j < D.length - 1; j++) { const q = [[S0, D[j]], [S1, D[j]], [S1, D[j + 1]], [S0, D[j + 1]]].map(([s, d]) => { const [x, z, m] = W.pos(s, side, d); return [x, m.y + hy(s, d), z, s, d]; }), uv = q.map((p) => [p[4] / 5, p[3] / 5]), dry = 1 - 0.5 * sst(end - 130, end, S0) * (0.5 + fbm(q[0][0] / 9, q[0][2] / 9, 2)), c = [LAWN[0] * (1.45 - 0.45 * dry) * 0.9, LAWN[1] * (0.45 + 0.55 * dry), LAWN[2] * dry]; if (side > 0) K.quad('lawn', q[0], q[1], q[2], q[3], c, S.conc, uv); else K.quad('lawn', q[1], q[0], q[3], q[2], c, S.conc, [uv[1], uv[0], uv[3], uv[2]]); } }
    W.key(end); for (let j = 1; j < D.length - 1; j++) { const p = [D[j], D[j + 1]].map((d) => { const [x, z, m] = W.pos(end, side, d); return [x, m.y + hy(end, d), z, m]; }), dn = [p[0][3].tx, 0, p[0][3].tz], [A, C] = side > 0 ? [p[1], p[0]] : [p[0], p[1]], y0 = Math.min(A[1], C[1]) - 1.2, mk = (q, y) => [q[0], y, q[2]]; P.face(K, mk(A, y0), mk(C, y0), mk(C, C[1] - 0.09), mk(A, A[1] - 0.09), dn, dn, mul(HUE.putty, 0.6), HUE.putty, [0, y0, 8, y0, 8, C[1], 0, A[1]], [P.WALL, 0.1, 0.5, 0.1]); P.face(K, mk(A, A[1] - 0.09), mk(C, C[1] - 0.09), mk(C, C[1]), mk(A, A[1]), dn, dn, hex(0x4a4a26), hex(0x5a6230), [0, 0, 8, 0, 8, 0.1, 0, 0.1], [P.WALL, 0.1, 0.8, 0.9]); }
    W.ribbon(0, end, side, 12, (s) => [46, hy(s, 46)], (s) => [46.1, hy(s, 46) - 1.4], [1, 0], HUE.putty, [P.WALL, 0.1, 0.5, 0.1]);
    // the bare ground under it goes on for a little
    W.ribbon(end, a + 150 > b ? b - 20 : end + 74, side, 9, (s) => [0.6, hy(s, 0.6) - 0.16], (s) => [40 * (1 - 0.7 * sst(end + 10, end + 74, s)), -0.1], [0, 1], HUE.putty, [P.TOP, 0.34, 0.75, 0.55], { plan: true }); }
  // hedges, clipped every night; then the same hedge without the leaves, then its first layers, then its outline
  for (const side of [1, -1]) {
    W.run(12, end - 6, side, 0.85, 4.2, (k, l, S0, i) => { if (Math.abs(S0 - 232) < 5 && side > 0) return; if (r() < 0.04) return void k.at(0, 0, 0, 0, () => { for (let j = 0; j < 7; j++) k.beam([R(r, -0.3, 0.3), -0.2, j * 0.6], [R(r, -0.5, 0.5), 0.9, j * 0.6 + R(r, -0.3, 0.3)], 0.07, WOOD); k.box('hedge', 0.9, 0.5, l, { y: -0.3, z: l / 2, col: [0.7, 0.6, 0.4] }); }); k.box('hedge', 0.95, 1.38, l + 0.04, { y: -0.3, z: l / 2, col: [0.8, 0.72, 0.72], capCol: hex(0x3a4a2a), ao: 0.55, uo: i }); });
    for (const [p, q, h] of [[end - 6, end + 42, 1.08], [end + 42, end + 72, 0.62], [end + 72, end + 104, 0.3]]) W.run(p, q, side, 0.85, 6, (k, l) => P.block(k, P.rect(0.95, l + 0.02, 0, l / 2), -0.35, h, h > 1 ? HUE.grey : HUE.putty, { lay: 0.12, dirt: 0.5, green: 0.3 }));
    W.run(end + 104, b + 6, side, 0.85, 4, (k, l) => { for (let j = 0; j < 2; j++) k.beam([0, j * 0.5 + 0.1, 0], [0, j * 0.5 + 0.1, l], 0.1, WOOD); k.beam([0, -0.5, 0], [0, 0.8, 0], 0.13, WOOD); }); // people finished it with sticks
  }
  for (let i = 0; i < 9; i++) for (const side of [1, -1]) { const S0 = 40 + i * 46 + (side > 0 ? 0 : 20); if (S0 > end - 20) continue; W.at(S0, side, 2.6, (k) => topiary(k, (i + (side > 0 ? 0 : 1)) % 3, 3.2)); }
  W.at(end + 22, 1, 2.6, (k) => { P.block(k, P.disc(12, 0.5), -0.4, 0.3, HUE.grey, { lay: 0.12 }); P.block(k, P.disc(8, 0.09), 0.3, 1.8, HUE.grey, { lay: 0.12 }); for (let j = 0; j < 7; j++) { const q = 0.86 * Math.sin((j + 0.5) / 7 * Math.PI), q1 = 0.86 * Math.sin(Math.min(0.98, (j + 1.5) / 7) * Math.PI); P.block(k, P.disc(14, q), 1.8 + j * 0.25, 2.05 + j * 0.25, HUE.grey, { lay: 0.12, belly: j < 3, out: P.disc(14, (q + q1) / 2) }); } });
  // the homes: as sold, as sold and left, and one printed three times on top of itself
  for (const [S0, side, dd, gone] of [[78, 1, 12, false], [128, -1, 13, false], [190, 1, 13, true], [248, -1, 14, false], [296, 1, 12, false]]) { W.at(S0, side, dd, (k) => { k.box('kit', 15, 1.4, 12.5, { y: -1.0, z: -5.4, col: COL.concL }); k.at(0, 0.42, 0, 0, () => home(k, r, { gone })); }, { w: 14, d: 11 }); W.take(S0, side, dd + 5, 9); }
  W.at(372, -1, 11, (k) => { k.box('kit', 16, 1.8, 13, { y: -1.4, z: -5.4, col: COL.concL }); k.at(0, 0.4, 0, 0, () => home(k, r, { gone: true })); k.at(1.5, 4.9, -5.9, 0.10, () => draftHome(k, r, 1, HUE.milk)); k.at(-0.9, 9.7, -4.3, -0.15, () => { draftHome(k, r, 0.78, HUE.bone); for (let i = 0; i < 9; i++) { const x = R(r, -5, 5); P.line(k, (t) => [x + t * R(r, 0, 0.1) * 9, 5.0 + 0.5 * Math.sin(t * 3) - t * t * 2.6, 4.2 + t * 1.6], 0.09, { n: 5, m: 5, len: 4, col: HUE.milk }); } }); for (const x of [-5.6, 6.6]) k.beam([x, 0.4, 1.6], [x * 0.96, 9.6, 0.3], 0.26, WOOD); k.beam([-5.6, 4.4, 1.1], [6.6, 4.4, 1.1], 0.2, WOOD); }, { w: 14, d: 12, turn: 0.1 }); W.take(372, -1, 17, 11);
  W.board(338, -1, 4.6, 1.64, 3.3, (c) => { c.fillStyle = '#d8d2bd'; c.fillRect(0, 0, 768, 274); c.fillStyle = '#4a7a64'; c.fillRect(0, 0, 768, 58); c.textAlign = 'center'; c.fillStyle = '#efe9d6'; c.font = 'bold 40px Arial'; c.fillText('YOU ARE LEAVING TOMORROW', 384, 43, 740); c.fillStyle = '#2d302c'; c.font = 'bold 64px Arial'; c.fillText('LAWN ENDS IN 100 M', 384, 146, 720); c.font = '38px Arial'; c.fillText('Sorry. It was not in the file.', 384, 218, 720); });
  W.weeds(end, b, 90, 0.8, 30, ['grassA', 'grassB', 'grassC']); W.weeds(40, end, 30, 0.6, 3, ['grassC']);
}

// ---- 2. the hills, in layers ----------------------------------------------------------------------------
export function layers(W, a, b) {
  const K = W.K, r = W.r, C = W.m.cut;
  // sample tiles somebody stood along the cut, to see how the colours would wear. They have
  const TINT = [HUE.milk, HUE.sand, HUE.mustard, HUE.tea, HUE.brick, HUE.rose, HUE.sage, HUE.blue, HUE.slate, HUE.grey, HUE.bone, HUE.coal];
  TINT.forEach((c, i) => { const S0 = C + 34 + i * 9.4, down = i === 4 || i === 9; W.at(S0, 1, 1.5, (k) => { k.at(0, down ? 0.1 : -0.4, 0, 0, () => { P.block(k, P.rect(5.2, 0.5), 0, 7.4, c, { lay: 0.18, dirt: 0.75, green: 0.35, lo: 0.8 }); k.at(0, 6.2, 0.31, 0, () => { const n = i + 1; for (let j = 0; j < Math.min(5, n); j++) k.box('kit', 0.22, 0.7, 0.14, { x: -1.9 + j * 0.42, col: mul(c, 0.42), ao: 1 }); if (n > 5) k.box('kit', 2.0, 0.16, 0.16, { x: -1.0, y: 0.28, rz: 0.24, col: mul(c, 0.42), ao: 1 }); for (let j = 0; j < Math.min(5, n - 5); j++) k.box('kit', 0.22, 0.7, 0.14, { x: 0.7 + j * 0.42, col: mul(c, 0.42), ao: 1 }); if (n > 10) k.box('kit', 2.0, 0.16, 0.16, { x: 1.6, y: 0.28, rz: 0.24, col: mul(c, 0.42), ao: 1 }); }); }, down ? -0.5 : -0.17, down ? 0.24 : R(r, -0.02, 0.02)); }, { y: W.f(S0).y - 0.2 }); });
  // a staff to read the layers by, one at each end of the cut
  for (const [S0, side] of [[C + 8, -1], [C + 246, 1]]) W.at(S0, side, 0.9, (k) => { for (let i = 0; i < 12; i++) k.box('kit', 0.5, 1.5, 0.3, { y: i * 1.5 - 0.5, col: i % 2 ? hex(0xa89c84) : hex(0x7e2f20), surf: S.paint, ao: 0.95 }); for (const y of [6, 12]) k.beam([0, y, 0], [0, y + 1.6, -6], 0.14, RUST); }, { y: W.f(S0).y });
  // a footbridge from top to top: rope, planks, and the washing
  { const S0 = C + 104, m = W.f(S0), H = 17.4, w = 25; W.key(S0); K.at(m.x, m.y, m.z, m.h, () => { const at = (t, dy, z) => [(t - 0.5) * 2 * w, H - 2.6 * Math.sin(t * Math.PI) + dy, z]; for (const z of [-0.7, 0.7]) { K.cable(at(0, 1.1, z), at(1, 1.1, z), 2.5, 0.05, 14, COL.woodD); K.cable(at(0, 0, z), at(1, 0, z), 2.6, 0.07, 14, COL.woodD); } for (let i = 1; i < 60; i++) { if (r() < 0.07) continue; const p = at(i / 60, 0, 0); K.box('kit', 0.62, 0.07, 1.7, { x: p[0], y: p[1], z: 0, rz: R(r, -0.1, 0.1), ...WOOD, ao: 1 }); if (i % 5 === 0) for (const z of [-0.7, 0.7]) K.beam(at(i / 60, 0, z), at(i / 60, 1.1, z), 0.04, { col: COL.woodD, surf: S.wood }); } for (const e of [-1, 1]) for (const z of [-0.8, 0.8]) K.beam([e * w, H - 3, z], [e * (w + 0.2), H + 2.0, z], 0.24, WOOD); for (let i = 0; i < 7; i++) { const t = 0.3 + i * 0.045, p = at(t, 1.0, -0.74), q = R(r, 0.6, 1.1); K.box('kit', q, R(r, 0.8, 1.5), 0.04, { x: p[0], y: p[1] - 1.3, z: p[2], rz: R(r, -0.05, 0.05), col: pick(r, [HUE.milk, HUE.brick, HUE.blue, HUE.sage]), surf: S.cloth, ao: 0.85 }); } }); }
  for (const side of [1, -1]) brim(W, a + 4, b, side);
  // the terraces are somebody's fields now
  const G = [[a + 150, 30, 0.3], [a + 214, 26, -0.2], [a + 286, 34, 0.15], [a + 360, 24, 0]]; for (const [S0, dd, t] of G) { W.at(S0, -1, dd, (k) => B.shack(k, r), { turn: t, w: 5, d: 4 }); W.take(S0, -1, dd + 2, 5); W.at(S0 + 8, -1, dd - 1, (k) => { for (let i = 0; i < 3; i++) k.cyl('kit', 0.29, 0.29, 0.9, 10, { x: i * 0.7, z: R(r, -0.3, 0.3), ...RUST }); }); }
  for (let k = 0; k < 26; k++) { const S0 = R(r, a + 110, C - 30), dd = R(r, 14, 62), [x, z] = W.pos(S0, -1, dd); if (!W.free(x, z)) continue; for (let i = 0; i < 9; i++) { const [px, pz] = W.pos(S0 + i * 1.5, -1, dd + Math.sin(i) * 0.4), py = W.ground(px, pz); W.dr.f.add('grassC', W.s(S0), px, py - 0.03, pz, { ry: r() * 6, sc: R(r, 0.8, 1.1), tint: R(r, 0.9, 1.2), hue: -0.2 }); } }
  for (const [S0, dd] of [[a + 128, 9], [a + 240, 11], [a + 330, 8], [C + 60, 15]]) { const [x, z] = W.pos(S0, -1, dd), [x1, z1, m] = W.pos(S0, -1, dd - 3), y = W.ground(x, z), y1 = W.ground(x1, z1); W.key(S0); for (const e of [-0.3, 0.3]) K.beam([x1 + m.tx * e, y1 - 0.2, z1 + m.tz * e], [x + m.tx * e, y + 1.0, z + m.tz * e], 0.1, WOOD); for (let i = 1; i < 8; i++) { const f = i / 8; K.beam([x1 + (x - x1) * f - m.tx * 0.34, y1 + (y + 1 - y1) * f, z1 + (z - z1) * f - m.tz * 0.34], [x1 + (x - x1) * f + m.tx * 0.34, y1 + (y + 1 - y1) * f, z1 + (z - z1) * f + m.tz * 0.34], 0.07, WOOD); } }
  W.weeds(a, b, 520, 0.5, 14, ['grassA', 'grassB', 'grassC', 'grassC'], { pow: 1.4 }); W.weeds(a, b, 420, 14, 90, ['grassC', 'grassB', 'grassA'], { sc: 1.2 });
  W.strew(a + 60, b, 26, 14, 80, (x, y, z, S0) => W.dr.f.add(pick(r, ['deadA', 'treeB', 'deadB']), W.s(S0), x, y - 0.2, z, { ry: r() * 6, sc: R(r, 0.45, 0.8), tilt: R(r, -0.06, 0.06), tint: R(r, 0.7, 1.1) }));
  // crumbs along the foot of the walls
  W.strew(a + 40, b, 150, 0.4, 3.2, (x, y, z, S0) => { W.key(S0); K.at(x, y, z, r() * 6, () => P.block(K, P.rect(R(r, 0.5, 1.9), R(r, 0.3, 0.7)), 0, R(r, 0.2, 0.6), pick(r, [HUE.bone, HUE.putty, HUE.grey, HUE.tea]), { lay: 0.15, dirt: 0.8, green: 0.5 }), R(r, -0.3, 0.3), R(r, -0.3, 0.3)); }, { pow: 1.6 });
}

// ---- 3b. behind the gantry: the plate, marked out ------------------------------------------------------------
export function plate(W, a, b, reach, { grid = 0, step = 18, x0 = 0, col = HUE.bone, skip = null } = {}) {
  const K = W.K, m0 = W.f(grid), D = [0.35, 4.8, 12, 30, 62, 105, 160, 230, 300].filter((d) => d < reach).concat(reach), G = (x, z) => { const u = x - m0.x, v = z - m0.z; return [u * m0.nx + v * m0.nz + x0, u * m0.tx + v * m0.tz]; }, N = [0, 1, 0], sf = [P.BED, 1, 0.5, 0.12];
  for (const side of [1, -1]) for (let S0 = a; S0 < b - 1; S0 += step) { const S1 = Math.min(b, S0 + step); W.key((S0 + S1) / 2); for (let j = 0; j < D.length - 1; j++) { if (skip && skip(S0, side, D[j])) continue; const q = [[S0, D[j]], [S1, D[j]], [S1, D[j + 1]], [S0, D[j + 1]]].map(([s, d]) => { const [x, z, m] = W.pos(s, side, d); return [x, m.y - 0.16, z]; }), uv = q.map((p) => G(p[0], p[2])); if (side > 0) P.face(K, q[0], q[1], q[2], q[3], N, N, col, col, uv.flat(), sf); else P.face(K, q[1], q[0], q[3], q[2], N, N, col, col, [...uv[1], ...uv[0], ...uv[3], ...uv[2]], sf); } }
}
// a cross in a circle, or a corner, painted on the plate
export function mark(W, S0, side, dd, q, { corner = false } = {}) { const c = mul(HUE.slate, 0.62), sf = [P.BED, 1, 0.62, 0.1], N = [0, 1, 0]; W.at(S0, side, dd, (K) => { const bar = (x0, x1, z0, z1) => P.face(K, [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], N, N, c, c, [2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5], sf), w = q * 0.022 + 0.12; if (corner) { bar(-q, -w, -w, w); bar(-w, w, -w, q); bar(-q * 0.7, -q * 0.2, -q * 0.2 - w, -q * 0.2 + w); return; } bar(-q * 1.5, q * 1.5, -w, w); bar(-w, w, -q * 1.5, -w); bar(-w, w, w, q * 1.5); const n = 48; for (let i = 0; i < n; i++) { const a = i / n * TAU, e = (i + 1) / n * TAU, p = (t, k) => [Math.cos(t) * k, 0.012, Math.sin(t) * k]; P.face(K, p(a, q + w), p(a, q - w), p(e, q - w), p(e, q + w), N, N, c, c, [2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5], sf); } }, { y: W.f(S0).y - 0.09 }); }

export function works(W, a, b) {
  const K = W.K, r = W.r, G = W.m.gantry; for (const side of [1, -1]) brim(W, a, G + 10, side); plate(W, G + 16, b - 34, 142, { grid: G });
  for (const side of [1, -1]) { skirt(W, G + 10, b - 6, side); mark(W, G + 70, side, 34, 9); mark(W, G + 196, side, 58, 14); mark(W, G + 30, side, 120, 6, { corner: true }); }
  for (const side of [1, -1]) for (const d of [-34, 34]) { const [x, z] = W.pos(G + d, side, 26); W.dr.solid0.push([x, z, 34]); } // no event comes down where the head is
  // the newest layer, still shiny, ending where the nozzle hangs
  for (const side of [1, -1]) for (let i = 0; i < 9; i++) { const d = 5.5 + i * 1.05, e = G - 6 - (i > 5 ? R(r, 4, 26) : R(r, 0, 3)); W.key(G - 30); P.line(K, (t) => { const [x, z, m] = W.pos(G - 74 + (e - G + 74) * t, side, d + 0.1 * Math.sin(t * 9 + i)); return [x, Math.max(W.ground(x, z) + 0.42, m.y + 0.4 - 0.5 * sst(0.94, 1, t)), z]; }, 0.5, { n: 7, m: 14, len: 70, col: i > 5 ? HUE.milk : HUE.bone, dirt: 0.15, green: 0 }); }
  // spools nobody has fetched: an empty one by the road, one on its side with its line run out
  for (const [S0, side, dd, o] of [[a + 196, 1, 26, { full: 0.95, col: HUE.putty }], [a + 236, -1, 24, { full: 0.04 }], [a + 96, -1, 34, { full: 0.6, col: HUE.brick }]]) { W.at(S0, side, dd, (k) => W.spool(k, r, { q: 8, w: 8, ...o }), { turn: R(r, -0.5, 0.5) + Q * 0.25, w: 10, d: 10 }); W.take(S0, side, dd, 9); }
  W.at(G + 96, 1, 30, (k) => { k.at(6, 5.0, 0, 0.4, () => W.spool(k, r, { q: 8, w: 7.6, full: 0.35, col: HUE.tea, stand: false }), 0, 1.45); for (let j = 0; j < 4; j++) { const sd = r() * 9; P.line(k, (t) => { const u = t * TAU * 1.6 + sd, q = 9 + t * 14 + j * 1.2; return [Math.cos(u) * q, 0.45 + 0.5 * Math.max(0, Math.sin(u * 2 + j)), Math.sin(u) * q * 0.7]; }, 0.48, { n: 7, m: 34, len: 110, col: HUE.tea }); } }, { y: W.f(G + 96).y - 0.2 }); W.take(G + 96, 1, 30, 22);
  // what is painted for whoever still comes
  for (const [S0, side, t1, t2] of [[a + 60, -1, 'WET PRINT', 'Do not stand under the head. It has right of way.'], [G - 120, 1, 'HEAD CREEPS', 'Clearance 10 m. The drip counts.']]) W.board(S0, side, 5.2, 1.9, 5.2, (c) => { c.fillStyle = '#b08a30'; c.fillRect(0, 0, 768, 281); c.fillStyle = '#191714'; for (let i = -1; i < 14; i++) { c.beginPath(); c.moveTo(i * 60, 0); c.lineTo(i * 60 + 30, 0); c.lineTo(i * 60 + 10, 34); c.lineTo(i * 60 - 20, 34); c.fill(); } c.textAlign = 'center'; c.font = 'bold 104px Arial'; c.fillText(t1, 384, 148, 720); c.font = '40px Arial'; c.fillText(t2, 384, 226, 720); }, { dd: 5 });
  W.weeds(a, G, 200, 0.5, 40, ['grassC', 'grassA', 'grassB'], { pow: 1.6 }); W.weeds(G, b, 60, 0.3, 6, ['grassC', 'grassB']);
  W.strew(a, G - 20, 34, 5, 60, (x, y, z, S0) => { W.key(S0); K.at(x, y, z, r() * 6, () => (r() < 0.4 ? B.rubble(K, r, 4, 3, 8, { big: 1.1 }) : P.block(K, P.rect(R(r, 1, 4), R(r, 0.8, 2)), -0.2, R(r, 0.4, 1.4), pick(r, [HUE.grey, HUE.bone, HUE.tea]), { lay: 0.3 })), 0, 0); });
}

// ---- 4. the supports ---------------------------------------------------------------------------------------
// Thin columns on a regular grid, up to the belly of a hill that is not there; a
// few plates of its first layer are. They were meant to snap off by hand.
export function supports(W, a, b) {
  const K = W.K, r = W.r, wd = W.wd, G = 8.2, m0 = W.f((a + b) / 2);
  const belly = (x, z, S0) => 15.5 + 15 * fbm(x / 74 + 3, z / 74, 2) * Math.min(1, sst(a - 10, a + 90, S0) * 1.2) * sst(b + 10, b - 110, S0) + 3.5 * sst(a - 30, a + 70, S0) * sst(b, b - 80, S0) - 6;
  // the slab the road lies on, its edge, and a parapet of the same stuff with repairs in it
  for (const side of [1, -1]) {
    W.ribbon(a - 16, b + 10, side, 5, () => [0.8, -0.2], () => [4.75, -0.24], [0, 1], HUE.grey, [P.TOP, 0.3, 0.8, 0.6], { plan: true }); W.ribbon(a - 16, b + 10, side, 5, () => [4.75, -2.3], () => [4.75, -0.24], [1, 0], HUE.stone, [P.WALL, 0.3, 0.6, 0.4], { lo: 0.6 }); W.ribbon(a - 16, b + 10, side, 5, () => [3.6, -3.4], () => [4.75, -2.3], [0.5, -0.8], mul(HUE.stone, 0.6), [P.UNDER, 0.3, 0.3, 0]);
    W.run(a - 4, b + 4, side, 0.5, 5.5, (k, l, S0, i) => { const q = r(); if (q < 0.10) { for (const z of [0.4, l - 0.4]) k.beam([0, -0.5, z], [0, 0.95, z], 0.14, RUST); for (const y of [0.35, 0.8]) k.beam([0, y, 0], [0, y + R(r, -0.08, 0.08), l], 0.2, { ...WOOD, t2: 0.06 }); return; } P.block(k, P.rect(0.55, l + 0.03, 0, l / 2), -0.35, q > 0.9 ? 0.62 : 0.9 + (i % 9 === 0 ? 0.25 : 0), pick(r, [HUE.grey, HUE.grey, HUE.stone, HUE.putty]), { lay: 0.15, dirt: 0.75, green: 0.45 }); });
  }
  // columns
  const cs = Math.cos(m0.h + 0.32), sn = Math.sin(m0.h + 0.32), n = Math.ceil(620 / G), F = new Map(), lo = W.s(a) < W.s(b) ? W.s(a) : W.s(b), hi = lo + (b - a);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const u = i * G, v = j * G, x = m0.x + u * cs + v * sn, z = m0.z - u * sn + v * cs, q = W.g.query(x, z), dd = q.d - wd, s = q.i * W.t.ds; if (dd < 1.5 || dd > 78 || s < lo + 2 || s > hi - 2 || q.over) continue; const S0 = W.s(s); if (dd > 40 && (i + j) % 2) continue; const y = W.g.heightQ(x, z, q), H = q.y + belly(x, z, S0) - y; if (H < 4) continue; F.set(i + ',' + j, { x, y, z, H, S0, dd, i, j, cut: r() < (dd < 14 ? 0.12 : 0.2) ? R(r, 0.25, 0.8) : 1 }); }
  const ry = m0.h + 0.32, COLS = [HUE.bone, HUE.putty, HUE.grey, HUE.sand];
  for (const c of F.values()) { const { x, y, z, H, S0, dd } = c, h = H * c.cut, far = dd > 34, w = far ? 0.62 : 0.5, col = mul(COLS[(c.i * 7 + c.j * 3 + 800) % 4], R(r, 0.86, 1.08)), lean = c.cut < 1 ? R(r, -0.05, 0.05) : 0; W.key(S0);
    K.at(x, y, z, ry, () => { const o = { lay: 0.3, dirt: 0.55, green: 0.35, top: c.cut < 1, prop: true };
      if (!far) P.block(K, P.rect(1.7, 1.7), -1.2, 0.35, mul(col, 0.9), { ...o, top: true }); P.block(K, P.rect(w, w), far ? -1 : 0.35, h - (c.cut < 1 ? 0 : 2.6), col, o); if (c.cut < 1) return;
      const t = h - 2.6, e = far ? 1.6 : 1.9; for (const [p, q] of far ? [[1, 1], [-1, -1]] : [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { K.beam([p * 0.12, t - 0.1, q * 0.12], [p * e, h - 0.25, q * e], 0.26, { col, surf: S.conc, t2: 0.2 }); K.beam([p * e, h - 0.3, q * e], [p * e, h + 0.05, q * e], 0.09, { col, surf: S.conc }); } }, lean, lean * 0.6); }
  // ties between neighbours, and folded walls where the span was wide
  for (const c of F.values()) for (const [di, dj] of [[1, 0], [0, 1]]) { const d = F.get(`${c.i + di},${c.j + dj}`); if (!d || Math.max(c.dd, d.dd) > 46) continue; const mid = W.g.query((c.x + d.x) / 2, (c.z + d.z) / 2); if (mid.d < wd + 2.4) continue; const top = Math.min(c.H * c.cut, d.H * d.cut); W.key(c.S0); const col = mul(HUE.putty, R(r, 0.8, 1.05));
    if (c.dd > 9 && r() < 0.17 && top > 7) { const N = 12, y0 = Math.min(c.y, d.y) - 0.6, t = top * R(r, 0.5, 1) - 1, vx = d.x - c.x, vz = d.z - c.z, l = Math.hypot(vx, vz), px = -vz / l, pz = vx / l, at = (i) => { const f = i / N, o = i % 2 ? 0.75 : -0.75; return [c.x + vx * f + px * o, c.z + vz * f + pz * o]; }; for (let i = 0; i < N; i++) { const p = at(i), q = at(i + 1); for (const s of [1, -1]) { const [A, D] = s > 0 ? [p, q] : [q, p], dx = D[0] - A[0], dz = D[1] - A[1], nn = [-dz, 0, dx], y1 = Math.max(c.y, d.y) + t; P.face(K, [A[0], y0, A[1]], [D[0], y0, D[1]], [D[0], y1, D[1]], [A[0], y1, A[1]], nn, nn, mul(col, 0.55), col, [0, y0, 1.1, y0, 1.1, y1, 0, y1], [P.PROP, 0.3, 0.55, 0.3]); } } continue; }
    if (r() < 0.62) for (let y = 4.5; y < top - 2; y += 6.4) { if (r() < 0.2) continue; K.beam([c.x, c.y + y, c.z], [d.x, d.y + y, d.z], 0.16, { col, surf: S.conc }); if (r() < 0.4 && y + 6 < top) K.beam([c.x, c.y + y, c.z], [d.x, d.y + y + 6, d.z], 0.13, { col, surf: S.conc }); } }
  // what there is of the hill: first layers, hanging on their supports
  const slabs = [[0.09, 0, 17, 13], [0.17, 26, 15, 12], [0.235, -30, 18, 13], [0.33, 2, 19, 15], [0.41, 30, 14, 12], [0.46, -26, 17, 15], [0.565, -3, 20, 14], [0.64, 30, 15, 13], [0.70, -30, 16, 12], [0.80, 1, 16, 12], [0.90, 25, 14, 11]];
  for (const [f, lat, rx, rz] of slabs) { const S0 = a + (b - a) * f, m = W.f(S0), x = m.x + m.nx * lat, z = m.z + m.nz * lat, y = m.y + Math.max(10.5, belly(x, z, S0)) - 0.02, sd = r() * 9, ed = (k) => P.ring(26, (t) => { const q = 1 + 0.22 * Math.sin(t * 2 + sd) + 0.13 * Math.sin(t * 5 + sd * 2) + 0.06 * Math.sin(t * 11 + sd); return [Math.cos(t) * rx * q * k, Math.sin(t) * rz * q * k]; }); W.key(S0);
    K.at(x, y, z, m.h, () => { P.block(K, ed(1), 0, 0.9, HUE.bone, { lay: 0.3, belly: true, dirt: 0.6, green: 0.6 }); P.block(K, ed(0.86), 0.9, 1.8, HUE.putty, { lay: 0.3, dirt: 0.6, green: 0.7 }); if (f * 100 % 2 < 1) P.block(K, ed(0.6), 1.8, 2.7, HUE.sand, { lay: 0.3, dirt: 0.6, green: 0.7 }); for (let i = 0; i < 16; i++) { const t = r() * TAU, k = R(r, 0.3, 0.98), px = Math.cos(t) * rx * k, pz = Math.sin(t) * rz * k, l = R(r, 1, 4.2), ov = Math.abs(lat) < 10 ? 0.6 : 1; P.line(K, (u) => [px + Math.sin(u * 3 + sd) * 0.3, 0.05 - l * ov * u, pz + Math.cos(u * 4) * 0.25], (u) => 0.1 * (1 - 0.6 * u), { n: 5, m: 4, len: l, col: HUE.milk, dirt: 0.3 }); } });
    if (Math.abs(lat) < 8) for (const sd of [1, -1]) for (const dz of [-0.62, 0, 0.62]) { // over the road it hangs on props that lean out from both sides
      const [px, pz, pm] = W.pos(S0 + dz * rz, sd, 2.1), g = W.ground(px, pz), ch = W.L && y - g, col = mul(COLS[(dz * 3 + 5) | 0] || HUE.bone, 0.95), up = Math.max(9.2, ch - 8.5), dir = [-pm.nx * sd, -pm.nz * sd]; W.key(S0); K.at(px, g, pz, m.h, () => { P.block(K, P.rect(1.8, 1.8), -1.2, 0.4, col, { lay: 0.3, dirt: 0.6, green: 0.4 }); P.block(K, P.rect(0.72, 0.72), 0.4, ch, col, { lay: 0.3, dirt: 0.55, green: 0.3, prop: true, top: false }); }); for (const e of [4.2, 8.4]) K.beam([px, g + up + (8.4 - e) * 0.35 - (e > 5 ? 1.2 : 0), pz], [px + dir[0] * e, y + 0.1, pz + dir[1] * e], 0.42, { col, surf: S.conc }); W.claim(px, pz, 1.2); }
    W.claim(x, z, Math.max(rx, rz)); if (Math.abs(lat) < 8) roof(W.dr, W.s(S0 - rz), W.s(S0 + rz), 0.25); }
  // the ones that did snap off, on the ground below
  W.strew(a + 20, b - 20, 70, 9, 60, (x, y, z, S0) => { W.key(S0); const l = R(r, 3, 11), t = r() * TAU; K.beam([x, y + 0.2, z], [x + Math.cos(t) * l, y + R(r, 0.2, 1.4), z + Math.sin(t) * l], 0.5, { col: mul(pick(r, COLS), 0.9), surf: S.conc }); });
  W.weeds(a, b, 380, 5, 60, ['grassA', 'grassC', 'grassB', 'bushL'], { sc: 1.2 }); W.weeds(a, b, 160, 0.9, 4.4, ['grassC', 'grassA']);
}
