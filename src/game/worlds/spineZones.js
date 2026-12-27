import { S, COL, hex } from '../kit.js';
import * as B from '../structures.js';
import * as M from './spineBones.js';
import { GROW } from './spineGrow.js';
import { Back, pick, RUST, WOOD, DWOOD, ROPE, WARM } from './spineLay.js';
import { FAR } from './spineFar.js';

// ---------------------------------------------------------------------------
// What stands along THE LONG BACK as far as the rib hall (route and moods:
// spine.js). The plain, the leg and the shoulder are in spineFar.js. Places are
// metres from the Monomer end, sides (+1 left) as seen on the way to Marrow.
// ---------------------------------------------------------------------------
const { HUE, TAU, clamp, mix, sst, mul, mixc, R, SHELL, SINEW, BITS, FILM, BONE, FLOW } = M;
const lay = { ...FAR };

// ---- 1. the test field ------------------------------------------------------------------
// beds in rows, a number on each. What was wanted grows with the distance from
// the gate: something to sit on, something to carry, something to carry a lot
const BOOK = {
  chair: ['SITS DOWN', 'WILL NOT STAY', 'TOO KEEN', 'SULKS', 'ONLY SITS'], wheel: ['WALKS', 'HEALED ROUND', 'NEEDS SOCKS', 'TURNS WHEN ASKED'], table: ['BAD KNEES', 'SHY', 'GOES HOME AT 6', 'KNEELS'], steps: ['GOES DOWN ONLY', 'TREMBLES', 'AFRAID OF HEIGHTS'], boot: ['FITS ITSELF', 'LEFT', 'ALSO LEFT'], shelf: ['TIRED ARM', 'WAVES', 'HOLDS 3 BRICKS'], umbrella: ['HATES RAIN', 'SHUTS IN WIND'], hands: ['WILL NOT LET GO', 'STILL HOLDING', 'HOLDS ANYTHING'],
  bench: ['HOLDS 1 SACK', 'ASKED FOR MORE', 'NO HEAD NEEDED'], carrier: ['HOLDS 9 SACKS', 'STOOD ALL WINTER', 'CARRIES. WHY STOP'], mule: ['HOLDS A LORRY ENGINE', 'WALKED 2 KM', 'CAME BACK'], bearer: ['HOLDS A CAR', 'WANTS A HOUSE'],
};
lay.plots = (W, a, b) => {
  const { K, r } = W; let no = 11; const first = ['chair', 'wheel', 'boot', 'chair', 'umbrella', 'hands'], second = ['table', 'shelf', 'steps', 'hands', 'wheel', 'table', 'chair'], third = ['bench', 'table', 'shelf', 'bench', 'hands', 'steps'], keep = (S0, side, dd) => (side > 0 && S0 > 288 && S0 < 334) || (side < 0 && S0 > 402 && S0 < 428 && dd > 8) || (side < 0 && S0 > 590 && dd < 30);
  W.verge(96, b + 14, ['hands']); W.litter(20, b, 30, { hi: 40, types: ['stub', 'tuft', 'tuft', 'chip'] });
  for (const side of [1, -1]) for (let row = 0; row < 6; row++) for (let S0 = 34; S0 < 660; S0 += 8.2) {
    const dd = 2.2 + row * 7.6, f = S0 / 640; if (keep(S0, side, dd) || r() < 0.06 + row * 0.03) continue; no += 1 + (r() < 0.2); const big = f > 0.62 && r() < 0.24, kind = r() < [0.1, 0.25, 0.55, 0.85, 0.9, 0.9][row] ? null : big ? (f > 0.8 && row > 0 && r() < 0.3 ? 'mule' : 'carrier') : pick(r, f < 0.3 ? first : f < 0.6 ? second : third);
    if (kind === 'mule' && (row > 4 || S0 % 3 < 1)) continue; const far = row > 2, q = kind === 'mule' ? 0.9 : kind === 'carrier' ? 1.6 : R(r, 1.7, 2.5), w = 3.4, d = kind === 'mule' || kind === 'carrier' ? 5.2 : 3.8, id = no; // grown, not built: none of them kept to the drawing
    W.at(S0, side, dd, () => {
      const c = mul(COL.conc, R(r, 0.7, 1.05)), o = { col: c, y: -0.35 }; for (const s of [1, -1]) { if (r() > 0.06) K.box('kit', 0.13, 0.52, d, { ...o, x: s * w / 2, z: -d / 2 }); if (r() > 0.06) K.box('kit', w, 0.5, 0.13, { ...o, z: s > 0 ? 0 : -d }); }
      if (!far) W.plate(String(id), kind ? pick(r, BOOK[kind]) : pick(r, ['DID NOT TAKE', 'EMPTY', 'BIT THE STAFF', 'SEE 14', 'GAVE UP', 'POLITE. DUG UP']), { x: -w * 0.32, z: 0.1, y: R(r, 0.5, 0.7), w: 1.05, ry: R(r, -0.2, 0.2) }); else K.box('kit', 0.9, 0.55, 0.03, { x: -w * 0.32, y: 0.6, z: 0.1, col: COL.white });
      if (kind) K.at(R(r, -0.12, 0.12), 0, -d * 0.52, (kind === 'mule' || kind === 'carrier' ? 0 : R(r, -0.5, 0.5)) + (r() < 0.12 ? Math.PI : 0), () => GROW[kind](K, r), 0, 0, q); else if (r() < 0.6) W.stick('stub', S0, 0, 0, -d / 2, r() * 6, R(r, 0.8, 1.6));
    }, { w, d });
    W.claimAt(S0, side, dd + d / 2, 1.9);
  }
  // the glass houses where they were started off. The hoops are the first ribs anybody grew
  for (const [S0, side, n] of [[120, 1, 9], [236, -1, 11], [470, 1, 10], [520, -1, 7]]) W.at(S0, side, 52, () => { for (let i = 0; i < n; i++) for (const s of [1, -1]) K.at((i - n / 2) * 3.4, 0, -5, Math.PI / 2, () => { const c = M.ribLine(s, { W: 5, H: 5.2, foot: 4.8, lean: 0.6, dip: -0.8 }); M.loft(K, c, M.across(c, [0, 0, 1]), (t, a) => [0.10 * M.boxy(a), 0.2 * M.boxy(a)], { n: 6, m: 9, col: M.bony(r, {}) }); if (i < n - 1) M.film(K, r, c, (t) => { const p = c(t); return [p[0], p[1], p[2] + 3.4]; }, { nu: 3, nv: 6, sag: 0.3, from: 0, to: 1, hole: (u, t) => 0.36 + 0.2 * t, k: 1.1 }); }); }, { w: 30, d: 10 });
  // water for all of it: pipes on legs over the rows, dripping something that set
  for (const side of [1, -1]) for (const dd of [8.6, 23.8]) { let p = null; for (let S0 = 40; S0 < 640; S0 += 9.9) { if (keep(S0, side, dd)) { p = null; continue; } const [x, z, m] = W.pos(S0, side, dd), y = W.ground(x, z), h = m.y + 3.4; W.key(S0); K.beam([x, y - 0.4, z], [x, h, z], 0.08, RUST); K.beam([x - m.nx * 0.5, h, z - m.nz * 0.5], [x + m.nx * 0.5, h, z + m.nz * 0.5], 0.06, RUST); if (p && r() > 0.05) { K.beam(p, [x, h, z], 0.12, { round: 6, ...RUST }); for (const t of [0.25, 0.75]) { const q = p.map((v, i) => mix(v, [x, h, z][i], t)); if (r() < 0.7) { const l = R(r, 0.15, 0.9); M.loft(K, (u) => [q[0], q[1] - 0.04 - l * u, q[2]], () => [[1, 0, 0], [0, 0, 1]], (u) => { const k = 0.05 * (1 - u * 0.9); return [k, k]; }, { n: 5, m: 3, col: HUE.amber, surf: [FLOW, 0, 0.6, 0.2] }); } } } p = [x, h, z]; } }
  // the keeper's shed, with the light on, and what the field is called
  W.at(311, 1, 9, () => { W.hut(7, 4.4, 2.7, { floor: 1.5 }); K.at(-7.5, 0, 1, 0.1, () => B.car(K, r, { kind: 'pickup', burnt: false })); W.painted(4.6, 1.5, [['TEST FIELD 4', 0.42, 0.45], ['load trials. do not feed, do not lean', 0.17, 0.75, 'italic']], { y: 3.1, legs: 0, z: 2.4, bg: '#59685f' }); for (let i = 0; i < 5; i++) K.cyl('kit', 0.3, 0.3, 0.9, 9, { x: 5 + (i % 3) * 0.7, z: -1 + (i >> 1) * 0.7, col: pick(r, [COL.blue, COL.rust, COL.cream]), surf: S.rust }); W.string([[-6, 3.6, 3], [3, 3.2, 3.4], [9, 4, 2]], { step: 1.6 }); }, { w: 9, d: 6 });
  W.at(414, -1, 13, () => B.waterTower(K, r, { h: 13 }), { w: 6, d: 6 }); W.claimAt(414, -1, 16, 5);
  W.at(150, -1, 1.6, () => W.painted(4.4, 1.9, [['TEST FIELD 4', 0.3, 0.34], ['BITOMER WORKS', 0.16, 0.56], ['Growths may shake hands. This is normal.', 0.12, 0.8, 'italic']], { y: 2.0, bg: '#59685f' }), { turn: -0.5 });
  // the last two beds. In one stands what a car was put on; the other is empty, and its fence lies outward
  W.at(566, 1, 6.5, () => { GROW.bearer(K, r); W.plate('311', 'HOLDS A CAR. WANTS A HOUSE', { x: -3, z: 5, w: 1.6, y: 1.1 }); for (const x of [-4.4, 4.4]) for (let z = -6; z < 6; z += 2.4) { K.beam([x, -0.4, z], [x, 1.5, z], 0.14, WOOD); K.beam([x, 1.2, z], [x, 1.2, z + 2.4], 0.1, WOOD); } }, { turn: 0.25 }); W.claimAt(566, 1, 6.5, 6);
  W.at(636, -1, 15, () => {
    for (let i = 0; i < 40; i++) { const e = i / 40 * 4, k = Math.floor(e), u = (e - k - 0.5) * 24, [x, z, ry] = [[u, 11, 0], [12, -u, Math.PI / 2], [-u, -11, 0], [-12, u, Math.PI / 2]][k], down = k === 1 || (k === 0 && u > 5); K.at(x, 0, z, ry, () => { if (down) { if (r() < 0.75) K.at(0, 0, 0, 0, () => { K.beam([0, 0, 0], [0, 2.4, 0], 0.16, WOOD); K.box('planks', 2.3, 0.05, 1.1, { y: 1.3, rx: Math.PI / 2, col: [0.8, 0.75, 0.66] }); }, k === 1 ? 1.35 : 1.2, R(r, -0.3, 0.3)); return; } K.beam([0, -0.5, 0], [0, 2.6, 0], 0.18, WOOD); for (const y of [0.6, 1.4, 2.2]) K.beam([-1.2, y, 0.08], [1.2, y, 0.08], 0.16, { ...WOOD, t2: 0.05 }); }); }
    W.plate('312', 'WALKED OFF', { x: -6, z: 12, w: 2.6, y: 1.5 }); for (const [x, z] of [[-4, 4], [4, 5], [-5, -5], [5, -4]]) K.lathe('kit', [[2.0, 0.0], [2.5, 0.32], [1.5, 0.12], [1.1, -0.1]], 12, { x, z, y: 0.02, col: hex(0x4c4438), cap: false }); }, { turn: 0.2 }); W.claimAt(636, -1, 15, 13);
};

// ---- 2. the tail ---------------------------------------------------------------------------
// it comes out of the ground bone by bone, one group inside every bend. The road
// builders sawed off what was in the way
lay.tailroad = (W, a, b) => {
  const { K, r } = W, G = [[786, 1, 1.25, 6], [911, -1, 1.9, 5], [1080, 1, 2.8, 5], [1252, -1, 4.0, 4], [1420, 1, 5.8, 3], [1548, -1, 8.4, 2]], top = {};
  W.verge(a + 14, a + 460, ['posts', 'slabs', 'posts']); W.verge(a + 460, b, ['cord', 'slabs', 'cord']); W.litter(a, b, 16, { hi: 50 });
  for (const [S1, side, q, n] of G) for (let i = 0; i < n; i++) {
    const k = q * (0.92 + 0.16 * i / n), gap = q * 2.05, S0 = S1 + (i - (n - 1) / 2) * gap, dd = k * 1.36 + 0.7 + Math.pow((i - (n - 1) / 2) * gap, 2) / 340 * 0.4, bury = Math.abs(i - (n - 1) / 2) * 0.24;
    W.at(S0, side, dd, () => K.at(0, k * (0.35 - bury * (n > 2 ? 1 : 0.2)), 0, R(r, -0.12, 0.12), () => M.vertebra(K, r, k, { lod: q < 1.5 ? 2 : q < 3.5 ? 1 : 0, spine: 1.55, wing: 1.35, [side > 0 ? 'wingR' : 'wingL']: 0.28, lit: 0.05 + 0.05 * r(), foot: 0, tea: 0.65 }), R(r, -0.07, 0.07), R(r, -0.08, 0.08)), { face: false }); W.claimAt(S0, side, dd, k * 1.3); top[S1 + ':' + i] = [S0, side * (W.wd + dd), k * 3.45];
  }
  // where the line of the tail goes under the road only the tips of the blades look out
  for (const [S1, q] of [[846, 1.5], [996, 2.3], [1166, 3.3], [1338, 4.8]]) for (const side of [1, -1]) for (let i = 0; i < 3; i++) W.at(S1 + side * (8 + i * q * 2) * (S1 < 1000 ? 1 : -1), side, q * 0.8 + 1 + i * q * 1.5, () => K.at(0, -q * (1.7 + 0.25 * i), 0, 0, () => M.vertebra(K, r, q, { lod: 2, lit: 0, foot: q * 1.8, wing: 0.2 }), 0.1, R(r, -0.15, 0.15)), { face: false });
  // what pulled the tail: one bundle from blade to blade, over the road where it bends the other way
  const t = [top['1252:0'], top['1252:3'], top['1420:0'], top['1420:2'], top['1548:0'], top['1548:1'], [1652, 0, 30]].map((p, i) => [p[0], p[1], p[2] + (i > 5 ? 0 : 0.2)]), line = []; t.forEach((p, i) => { line.push(p); const n = t[i + 1]; if (n) line.push([(p[0] + n[0]) / 2, (p[1] + n[1]) / 2, Math.max((p[2] + n[2]) / 2 - 1.6, 8.5)]); });
  for (let i = 0; i + 2 < line.length; i += 2) { W.key(line[i][0]); M.tendon(K, r, W.run(line.slice(i, i + 3)), 0.55 + 0.09 * i, { step: 3 }); }
  W.at(742, -1, 1.4, () => W.painted(3.4, 1.7, [['TAILBACK', 0.42, 0.45], ['next 900 m', 0.24, 0.8]], { bg: '#a87f22', fg: '#17130f' }), { turn: -0.35 });
  W.at(1366, 1, 2, () => W.painted(2.6, 1.7, [['ROADWORKS', 0.3, 0.36], ['sorry about the wings', 0.18, 0.7, 'italic']], { bg: '#8c3a24' }), { turn: 0.35 });
};

// ---- 3. the long back -------------------------------------------------------------------------
// the road goes where the cord went. Rings from 1650 on, not quite evenly
const RINGS = (() => { const L = [], gaps = [30, 32, 29, 34, 30, 44, 28, 31, 33, 29, 64, 30, 28, 33, 30, 46, 29, 31, 28, 34, 30, 42, 30, 29]; let s = 1650; for (const g of [...gaps, 0]) { L.push(s); s += g; } return L.filter((v) => v < 2572); })();
lay.longback = (W, a, b) => {
  const { K, r, m } = W, n = RINGS.length, dim = RINGS.map((s, i) => { const t = i / (n - 1), q = 1 + 0.06 * Math.sin(i * 2.3); return { s, X: mix(15.4, 17.6, t), H: mix(14.5, 20.5, t) * q, th: mix(1.8, 2.5, t), dz: mix(4.3, 6.4, t) * (1 + 0.12 * Math.sin(i * 1.7)), spine: mix(12, 22, t) * (1 + 0.15 * Math.sin(i * 3.1)), wing: mix(12, 19, t), lean: 0.6 }; }), warm = (i) => mixc(mixc(HUE.cool, HUE.on, 0.55), HUE.lamp, sst(6, n - 4, i));
  W.verge(a, m.j1 - 40, ['cord', 'knuckles', 'cord', 'slabs']); W.verge(m.j1 - 40, m.j1 + 60, ['slabs']); W.verge(m.j1 + 60, b, ['cord', 'cord', 'knuckles', 'posts']); W.litter(a, b, 12, { hi: 30 });
  dim.forEach((D, i) => {
    W.over(D.s, () => { M.arch(K, r, { ...D, lit: i % 4 === 2 ? 0 : 0.1 + 0.05 * (i % 3), hue: mul(warm(i), 0.3), tea: 0.35 + 0.2 * r(), broken: i === 10 ? 0.36 : 0, no: `L ${n - i}` }); }); const g = (dim[i + 1]?.s || D.s + 34) - D.s; W.over(D.s, () => M.drum(K, r, { a: D.X + 3.4, L: Math.min(g, 36) - 5, y: -(D.X + 3.4) * 0.74 - 1.3 }));
    // the disc between two bodies, squeezed
    if (i < n - 1) W.over(D.s + g / 2, () => M.loft(K, (t) => [0, -(D.X + 2.4) * 0.8 - 1.2, (t - 0.5) * 6], () => [[1, 0, 0], [0, 1, 0]], (t, an) => { const q = (D.X + 2.4) * (1 + 0.07 * Math.sin(t * Math.PI) + 0.02 * Math.sin(an * 5)); return [q, q * 0.73]; }, { n: 24, m: 5, col: mul(HUE.jade, 0.8), surf: [SHELL, 0, 0.3, 0.5] }));
  });
  // the cord: squares under the crowns, and the light in them still goes the way it was sent
  const hang = (i, d = 0) => [dim[i].s + d, 0, dim[i].H - dim[i].th * 1.3 - 2.1]; for (let i = 0; i < n - 1; i++) { if (i === 10) continue; const A = hang(i), Z = hang(i + 1), c = M.line(W.run([A, [mix(A[0], Z[0], 0.25), 0.25, mix(A[2], Z[2], 0.25) - 1.0], [mix(A[0], Z[0], 0.5), 0.3, mix(A[2], Z[2], 0.5) - 1.5], [mix(A[0], Z[0], 0.75), -0.1, mix(A[2], Z[2], 0.75) - 1.0], Z])); W.key((A[0] + Z[0]) / 2); const L = Z[0] - A[0]; M.loft(K, c, M.across(c, [0, 1, 0]), () => [0.62, 0.62], { n: 8, m: 8, len: L, tiles: 4, col: mul(warm(i), 0.5), surf: [BITS, 0.26, 0, 0.35] }); for (const l of [0.7, 0.9]) { const c2 = (t) => { const p = c(t); return [p[0], p[1] + l * 0.75, p[2]]; }; M.loft(K, (t) => { const p = c2(t); return [p[0] + 0.5 * Math.sin(t * 9 + l * 9), p[1], p[2] + 0.3 * Math.cos(t * 7)]; }, M.across(c2, [0, 1, 0]), () => [0.13, 0.13], { n: 5, m: 8, col: HUE.muscle, surf: [SINEW, 0, 0.3, 0.3] }); }
    W.over(dim[i].s, () => { for (const s of [1, -1]) { const h = dim[i].H - dim[i].th; K.beam([s * 0.5, h - 2, 0], [s * 1.7, h + 0.5, s * 1.2], 0.16, { round: 5, col: HUE.sinew, surf: S.cloth }); } M.loft(K, (t) => [0, dim[i].H - dim[i].th * 1.3 - 2.1, (t - 0.5) * 1.7], () => [[1, 0, 0], [0, 1, 0]], (t) => { const q = 0.85 * (0.9 + 0.1 * Math.cos((t - 0.5) * 6)); return [q, q]; }, { n: 12, m: 4, col: mul(HUE.milk, 0.8), surf: [SHELL, 0, 0.1, 0.5] }); }); }
  // and here it was torn out: both ends hang over the gap
  for (const [i, d] of [[10, 1], [11, -1]]) { const A = hang(i), pts = W.run([A, [A[0] + d * 3, 0.4, A[2] - 0.6], [A[0] + d * 6.5, 0.9, A[2] - 1.9], [A[0] + d * 7.8, 1.2, A[2] - 3.0]]), c = M.line(pts); W.key(A[0]); M.loft(K, c, M.across(c, [0.1, 1, 0]), (t) => [0.62, 0.62], { n: 8, m: 7, tiles: 4, col: mul(HUE.alarm, 0.7), surf: [BITS, 0.18, 0, 0.35] }); K.at(...pts[3], 0, () => M.fray(K, r, 0.5, 1.7, { n: 12 })); }
  // tendons as thick as lorries over the shoulders of the rings, thinner ones from wing to wing
  for (const side of [1, -1]) { const gap = side > 0 ? 6 : 13; for (let i = 0; i < n - 1; i++) { const D = dim[i], E = dim[i + 1], A = [D.s, side * D.X * 0.56, D.H + D.th * 1.1 + 0.8], Z = [E.s, side * E.X * 0.56, E.H + E.th * 1.1 + 0.8], w = 1.15 + 0.03 * i; W.key(D.s);
      if (i !== gap) M.tendon(K, r, W.run([A, [mix(A[0], Z[0], 0.3), mix(A[1], Z[1], 0.3) + side * 0.5, mix(A[2], Z[2], 0.3) - 1.0], [mix(A[0], Z[0], 0.7), mix(A[1], Z[1], 0.7) + side * 0.5, mix(A[2], Z[2], 0.7) - 1.0], Z]), w, { n: 12, step: 4 }); else { for (const [P0, d] of [[A, 1], [Z, -1]]) { const c = W.run([P0, [P0[0] + d * 4, P0[1] + side * 2, P0[2] - 0.8], [P0[0] + d * 7, P0[1] + side * 5.5, P0[2] - 5]]); M.tendon(K, r, c, w, { n: 12, step: 2 }); K.at(...c[2], 0, () => M.fray(K, r, w, 6, { n: 14 })); } }
      const tip = (Q) => [Q.s - Q.wing * 0.26, side * (Q.X * 0.86 + Q.wing * 0.92), Q.H * 0.62 + 3.4 + Q.th * 0.5]; if ((i * 5 + (side > 0 ? 0 : 2)) % 7 > 1) { const p = tip(D), q = tip(E); M.tendon(K, r, W.run([p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + side * 0.4, (p[2] + q[2]) / 2 - 1.4], q]), 0.42, { n: 8, step: 5 }); } } }
  // the string along the blades, torn into flags here and there
  for (let i = 0; i < n - 1; i++) { if (i === 10 || i % 5 === 3) continue; const D = dim[i], E = dim[i + 1], F = W.frame(D.s), G = W.frame(E.s), P = (Q, f, u) => f([0, Q.H + Q.th * 0.4 + Q.spine * u, -Q.spine * Q.lean * u * (0.35 + 0.65 * u)]), sd = r() * 30; W.key(D.s); for (const f of [false, true]) M.sheet(K, 8, 3, (x, y) => { const u = x / 8, A = P(D, F, 0.96), Z = P(E, G, 0.96), A2 = P(D, F, 0.55), Z2 = P(E, G, 0.55), s = Math.sin(u * Math.PI), v = y / 3, up = A.map((k, q) => mix(k, Z[q], u)), lo = A2.map((k, q) => mix(k, Z2[q], u)); up[1] -= s * 3.4; lo[1] += s * (lo[1] < up[1] ? 0.8 : 0); return up.map((k, q) => mix(k, lo[q], v)); }, { col: (x, y) => mul(mixc(HUE.sinew, HUE.muscle, 0.25 + 0.4 * M.wob(x * 0.9 + sd, y)), 0.85), uv: (x, y) => [y * 0.8, x * 4], surf: [y01(i), 0, 0.2, 0.4], flip: f, skip: (x, y) => y > 0 && 0.5 + M.wob(x * 0.9 + sd, y * 0.9) < 0.42 }); }
  // the disc that slipped, and the road that went over it
  W.at(m.j1 - 62, -1, 1.4, () => W.painted(2.6, 1.9, [['MIND', 0.32, 0.4], ['YOUR BACK', 0.32, 0.78]], { bg: '#a87f22', fg: '#17130f' }), { turn: -0.3 }); W.at(m.j1 - 62, 1, 1.4, () => W.painted(2.6, 1.9, [['MIND', 0.32, 0.4], ['YOUR BACK', 0.32, 0.78]], { bg: '#a87f22', fg: '#17130f' }), { turn: 0.3 });
  for (const side of [1, -1]) W.at(m.j1, side, 0.5, () => { const sd = r() * 9, n2 = 20, m2 = 7; M.sheet(K, n2, m2, (i, j) => { const an = i / n2 * TAU, t = j / m2, q = Math.pow(t, 0.75), x = Math.cos(an) * q * 8.2, z = Math.sin(an) * q * 4.4 - 4.3, k = 1 + 0.14 * Math.sin(an * 3 + sd) + 0.07 * Math.sin(an * 7); return [x * k, 2.6 * Math.sqrt(Math.max(0, 1 - t * t)) * (1 + 0.2 * Math.sin(an * 2 + sd)) - 0.5 - t * 1.6, z * k]; }, { col: (i, j) => mul(mixc(HUE.jade, HUE.milk, 0.5 + 0.4 * Math.sin(i + sd)), 0.9), uv: (i, j) => [i * 0.9, j], surf: [FLOW, 0, 0.5, 0.5], wrap: true, flip: true }); });
  W.at(a + 26, -1, 1.5, () => W.painted(3.6, 1.8, [['LUMBAR SUPPORT', 0.26, 0.42], ['next 1 km', 0.22, 0.78]], { bg: '#213f2b' }), { turn: -0.35 });
  // the piece that fell out of the tenth ring, and a camp in the gap
  W.at(dim[10].s + 34, 1, 13, () => { K.at(0, 1, 0, 0.7, () => { const c = (t) => [(t - 0.5) * 16, 1.2 + 0.8 * Math.sin(t * 3), 0]; M.loft(K, c, M.across(c, [0, 0, 1]), (t, an) => { const k = M.cap(clamp(t, 0.02, 0.98), 0.05) * M.boxy(an, 2.8) * (1 + 0.3 * M.wob(t * 9, an)); return [1.7 * k, 3.6 * k]; }, { n: 14, m: 12, col: M.bony(r, { tea: 0.6, foot: 0.5 }) }); }); }); W.claimAt(dim[10].s + 34, 1, 13, 7);
  W.at(dim[10].s + 24, -1, 7, () => { W.hut(4.6, 3.4, 2.3, { floor: 1.3 }); W.string([[-5, 3.4, 2.5], [0, 3.1, 3], [6, 3.6, 2]], { step: 1.7 }); K.beam([-5, -1, 2.5], [-5, 3.5, 2.5], 0.1, WOOD); K.beam([6, -1, 2], [6, 3.7, 2], 0.1, WOOD); W.washing([-5, 2.6, 2.3], [-2.4, 2.4, 0.5], {}); W.painted(1.7, 0.9, [['HOT SOUP', 0.36, 0.45], ['cold on Mondays', 0.2, 0.8, 'italic']], { bg: '#7a3a2a', y: 0.8, x: 3.9, z: 2.6 }); }, { w: 6, d: 5 }); W.claimAt(dim[10].s + 24, -1, 9, 4);
  // people on the wings, further on more of them
  for (const [i, side, sz] of [[14, 1, 3.4], [18, -1, 3.8], [21, 1, 4.2]]) W.over(dim[i].s, () => { const D = dim[i], x = side * (D.X * 0.86 + D.wing * 0.5), y = D.H * 0.62 + 3.9 + D.th * 0.7; K.at(x, y, -D.wing * 0.09, -side * Math.PI / 2, () => W.hut(sz, sz * 0.8, 2.2, { floor: 1 })); W.ladder(x - side * 3, -7, y, 1.5); W.washing([x - side * 2, y + 1.6, 2], [side * D.X * 0.98, D.H * 0.8, 5], { sag: 0.5 }); });
};
const y01 = (i) => (i % 2 ? FILM : SINEW);

// ---- 4. the rib hall ----------------------------------------------------------------------------
lay.ribhall = (W, a, b) => {
  const { K, r } = W, N = 14, st = 35.5, at = (i) => 2634 + i * st, size = (i) => [0.7, 0.86, 0.96, 1, 1.02, 1.03, 1.02, 1.0, 1.01, 1.0, 0.97, 0.92, 0.8, 0.62][i], SHAPE = (i) => ({ W: 40 * size(i), H: 60 * size(i), foot: 34.5 * Math.max(0.8, size(i)), lean: 13 }), line = (i, s) => { const c = M.ribLine(s, SHAPE(i)), F = W.frame(at(i)); return (t) => F(c(t)); }, snap = { '7:-1': 0.56, '11:1': 0.72 };
  W.verge(a, b, ['knuckles', 'slabs', 'cord', 'posts', 'slabs']); W.litter(a, b, 20, { hi: 44, types: ['chip', 'chip', 'tuft', 'stub'] });
  for (let i = 0; i < N; i++) for (const s of [1, -1]) W.over(at(i), () => M.rib(K, r, M.ribLine(s, SHAPE(i)), { snap: snap[i + ':' + s] || 1, ru: 1.35, rv: 3.3 * (0.9 + 0.2 * r()), tea: 0.3 + 0.4 * r() }));
  // the ridge: bodies as long as a bus and a half, their blades out in the open air
  for (let i = 0; i < N; i++) { const h = 60 * size(i) + 3.6; W.over(at(i), () => K.at(0, h, 0, 0, () => M.vertebra(K, r, 5.4 * Math.max(0.8, size(i)), { lod: 1, long: 5.1, spine: 2.1, wing: 0.9, lit: 0.06, tea: 0.4 }), i < N - 1 ? -Math.atan2(60 * (size(i + 1) - size(Math.max(0, i - 1))), st * 2) : 0.16)); }
  // here it broke when it lay down: the last ring of the back, and forty metres further up the next bone, open towards you
  W.over(at(0) - 20, () => K.at(0, 34, 0, Math.PI, () => { M.face(K, r, 8.4, { lit: 0.22, hue: mul(HUE.lamp, 0.8), n: 34, dish: 0.1 }); M.loft(K, (t) => [0, 0, -t * 9], () => [[1, 0, 0], [0, 1, 0]], (t, an) => { const q = 8.7 * (1 - 0.24 * t) * (1 + 0.05 * M.wob(t * 5, an * 2)); return [q, q]; }, { n: 24, m: 5, col: M.bony(r, {}) }); }, 0.5));
  for (const s of [1, -1]) { W.key(at(0) - 40); M.tendon(K, r, W.run([[2560, s * 9.6, 24], [2582, s * 9, 26], [2604, s * 8, 31], [2630, s * 6, 41], [2668, s * 5, 51]]), 1.5, { n: 12, step: 4 }); }
  // film: whole up in the vault, in rags lower down, and nothing where a wind has been
  const open = [2, 5, 6, 10]; for (let i = 0; i < N - 1; i++) for (const s of [1, -1]) { if (snap[i + ':' + s] || snap[i + 1 + ':' + s]) continue; W.key(at(i) + st / 2); const wide = open.includes(i) && s > 0, A = line(i, s), Z = line(i + 1, s); M.film(K, r, A, Z, { nu: 8, nv: 15, sag: 3.2, from: 0.1, to: wide ? 0.55 : 0.9, dirt: 0.35, hole: (u, t) => (wide ? 0.26 + 0.5 * t : 0.10 + 0.46 * t * t) + 0.16 * Math.sin(u * Math.PI) - (Math.abs(u - 0.5) > 0.4 ? 0.12 : 0) });
    for (const t of [0.34, 0.62]) if (r() < 0.75) { const p = A(t), q = Z(t - 0.03); M.tendon(K, r, [p, p.map((v, k) => (v + q[k]) / 2 - (k === 1 ? 2 : 0)), q], R(r, 0.25, 0.5), { n: 7, step: 5 }); } } // and the strings that kept the ribs apart
  for (const [i, s, lat, y, q] of [[2, 1, 24, 40, 5], [3, 1, 27, 33, 3.4], [5, 1, 22, 44, 5.5], [6, 1, 27, 34, 4.4], [7, 1, 16, 48, 3], [10, 1, 24, 38, 5]]) { void s; W.shaft(at(i) + st * 0.5, lat, y, q, { k: 1.25 }); }
  // the broken one lies in the grass
  W.at(at(7) + 16, -1, 24, () => { const c = M.line([[-14, 0.6, 3], [-5, 2.6, 0], [6, 2.4, -1], [15, 0.3, 2]]); M.loft(K, c, M.across(c, [0, 0, 1]), (t, an) => { const k = M.boxy(an, 2.7) * M.cap(clamp(t, 0.02, 0.98), 0.03) * (1 + 0.25 * M.wob(t * 9, an)); return [1.2 * k, 2.9 * k]; }, { n: 12, m: 16, col: M.bony(r, { foot: 0.6, tea: 0.7 }) }); }, { face: false, turn: 1.2 }); W.claimAt(at(7) + 16, -1, 24, 9);
  homes(W, at, SHAPE, line);
};
// the people of the hall. Homes are wedged against the ribs, one ladder above the other
function homes(W, at, SHAPE, line) {
  const { K, r } = W, doors = {}, spot = (i, s, y) => { const c = M.ribLine(s, SHAPE(i)); let t = 0.3, p = c(t); for (; t < 1; t += 0.01) { p = c(t); if (p[1] < y) break; } return p; };
  const put = (id, i, s, y, w, d, h, o = {}) => { const p = spot(i, s, y), x = p[0] - s * (1.4 + d / 2 + 0.2), z = p[2]; W.over(at(i), () => { K.at(x, y, z, -s * Math.PI / 2, () => W.hut(w, d, h, { floor: 1.2, props: 2.6, lit: o.dark ? false : true })); K.at(p[0], y - 0.3, z, 0, () => K.box('kit', 3.4, 0.24, 7.2, { ...DWOOD })); }); doors[id] = { i, s, x: x - s * (d / 2 + 1.4), y, z, w }; return doors[id]; };
  put('a', 1, -1, 7.5, 4.4, 3.4, 2.3); put('b', 3, 1, 11, 5, 3.6, 2.5); put('c', 3, 1, 21, 3.6, 3, 2.3); put('d', 4, -1, 9, 5.4, 3.8, 2.5); put('e', 4, -1, 18.5, 4, 3.2, 2.3); put('f', 4, -1, 29, 3.4, 2.8, 2.2); put('g', 6, 1, 14, 5.2, 3.6, 2.4); put('h', 8, -1, 12, 4.8, 3.6, 2.4); put('i', 8, -1, 24, 3.6, 3, 2.2); put('j', 9, 1, 9, 5.2, 3.8, 2.5); put('k', 9, 1, 19.5, 4, 3, 2.3); put('l', 11, -1, 8, 4.6, 3.4, 2.4);
  const lad = (id, y0) => { const q = doors[id]; W.over(at(q.i), () => W.ladder(q.x + q.s * 0.2, y0, q.y + 0.1, q.z + q.w * 0.34)); }; for (const [id, y] of [['a', -0.4], ['b', -0.4], ['c', 13.6], ['d', -0.4], ['e', 11.6], ['f', 20.9], ['g', -0.4], ['h', -0.4], ['i', 14.5], ['j', -0.4], ['k', 11.6], ['l', -0.4]]) lad(id, y);
  // footbridges of rope and planks from door to door, and lines right across the nave
  const door = (id, dz = 0) => { const q = doors[id]; return W.frame(at(q.i))([q.x + q.s * 0.7, q.y, q.z + dz]); };
  const bridge = (A, Z, sag) => { const l = Math.hypot(Z[0] - A[0], Z[2] - A[2]), n = Math.round(l / 0.55), ry = Math.atan2(Z[0] - A[0], Z[2] - A[2]), P = (t, s, h) => [mix(A[0], Z[0], t) + Math.cos(ry) * s, mix(A[1], Z[1], t) - Math.sin(t * Math.PI) * sag + h, mix(A[2], Z[2], t) - Math.sin(ry) * s]; for (let i = 0; i < n; i++) if (r() > 0.07) { const p = P((i + 0.5) / n, 0, 0); K.box('kit', 1.1, 0.05, 0.4, { x: p[0], y: p[1], z: p[2], ry, rx: R(r, -0.05, 0.05), ...WOOD }); } for (const s of [0.55, -0.55]) for (const h of [0, 1]) for (let i = 0; i < 12; i++) { K.beam(P(i / 12, s, h), P((i + 1) / 12, s, h), 0.05, { round: 3, col: ROPE, surf: S.wood }); if (h) K.beam(P(i / 12, s, 0), P(i / 12, s, 1), 0.03, { round: 3, col: ROPE, surf: S.wood }); } };
  W.key(at(3)); bridge(door('b', 3), door('g', -3), 3.4); bridge(door('c', 2), door('g', -2.4), 4.2); W.key(at(8)); bridge(door('d', 3), door('h', -3), 4); W.key(at(9)); bridge(door('h', 3), door('l', -3), 3.6);
  W.key(at(4)); { const A = door('e'), Z = door('c'); W.string([A.map((v, i) => v + (i === 1 ? 2.2 : 0)), Z.map((v, i) => v + (i === 1 ? 2.2 : 0))], { sag: 3, step: 3.2, size: 4.5 }); W.washing(A.map((v, i) => v + (i === 1 ? 1.6 : 0)), Z.map((v, i) => v + (i === 1 ? 1.4 : 0)), { sag: 3.6, n: 26 }); } W.key(at(8)); { const A = door('i'), Z = door('k'); W.string([A.map((v, i) => v + (i === 1 ? 2 : 0)), Z.map((v, i) => v + (i === 1 ? 2 : 0))], { sag: 3.4, step: 3.2, size: 4.5 }); W.washing(A.map((v, i) => v + (i === 1 ? 1.4 : 0)), Z.map((v, i) => v + (i === 1 ? 1.2 : 0)), { sag: 4.2, n: 22 }); }
  // on the ground: a market under a sail, where the ladders come down
  W.at(at(4) - 4, -1, 7, () => { const P = [[-6, 3.4, 3], [6, 3.0, 3.4], [7, 3.9, -4], [-7, 4.2, -4]]; for (const p of P) K.beam([p[0], -0.4, p[2]], p, 0.13, WOOD); for (const f of [false, true]) M.sheet(K, 8, 6, (i, j) => { const u = i / 8, v = j / 6, x = mix(mix(P[0][0], P[1][0], u), mix(P[3][0], P[2][0], u), v), y = mix(mix(P[0][1], P[1][1], u), mix(P[3][1], P[2][1], u), v), z = mix(mix(P[0][2], P[1][2], u), mix(P[3][2], P[2][2], u), v); return [x, y - 0.9 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), z]; }, { col: (i, j) => mul(mixc(HUE.flesh, HUE.tea, 0.5 + M.wob(i, j)), 0.8), uv: (i, j) => [i * 0.8, j], surf: [SHELL, 0, 0.1, 0.5], flip: f }); for (let i = 0; i < 3; i++) K.at(-4 + i * 4, 0, 0.5, 0, () => { K.box('planks', 2.6, 0.08, 1, { y: 0.85, col: [0.85, 0.8, 0.7] }); for (const x of [-1.1, 1.1]) K.box('kit', 0.1, 0.85, 0.8, { x, ...DWOOD }); for (let k = 0; k < 7; k++) K.box('kit', R(r, 0.15, 0.4), R(r, 0.1, 0.45), 0.3, { x: R(r, -1.1, 1.1), y: 0.93, z: R(r, -0.3, 0.3), ry: r(), col: pick(r, [COL.red, COL.teal, COL.cream, COL.rust, COL.yellow]) }); }); W.string([P[0], P[1], P[2]].map((p) => [p[0], p[1] - 0.2, p[2]]), { sag: 0.4, step: 1.7 }); W.painted(2.4, 0.9, [['RIB MARKET', 0.4, 0.5], ['no bones about it', 0.2, 0.82, 'italic']], { bg: '#7a3a2a', y: 2.3, legs: 0, z: 3.7 }); }, { w: 12, d: 8 }); W.claimAt(at(4) - 4, -1, 9, 7);
  W.at(at(9) + 6, 1, 6, () => { for (let i = 0; i < 4; i++) K.at(-4 + i * 2.6, 0, R(r, -1, 1), R(r, -0.3, 0.3), () => { K.box('planks', 1.4, 1.1, 1.1, { col: [0.9, 0.8, 0.66] }); if (i % 2) K.box('planks', 1.1, 0.9, 0.9, { y: 1.1, ry: 0.3, col: [0.7, 0.66, 0.6] }); }); K.at(6, 0, -1, 1.3, () => B.car(K, r, { kind: 'van', burnt: false })); W.painted(2.0, 1.0, [['RIB 9', 0.42, 0.45], ['knock loudly', 0.2, 0.82, 'italic']], { bg: '#39464a', y: 1.2, x: -7 }); }, { w: 10, d: 4 }); W.claimAt(at(9) + 6, 1, 7, 6);
  void line; void WARM; void TAU; void BONE; void FILM; void hex; void HUE;
}

const kinds = ['plots', 'tailroad', 'longback', 'ribhall', 'prints', 'hipbone', 'shoulder'], draw = {};
for (const k of kinds) draw[k] = function () { if (!this.back) { const W = this.back = new Back(this); W.plant(lay, kinds); } };
export const SPINE_ZONES = { kinds, whole: kinds, fence: Object.fromEntries(kinds.map((k) => [k, ['none']])), draw };
