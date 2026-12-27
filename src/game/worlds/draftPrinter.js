import * as THREE from 'three';
import { solo, movable, every } from './launchKit.js';
import { S, COL, hex } from './draftLay.js';
import * as P from './draftKit.js';

// ---------------------------------------------------------------------------
// The machine that prints the country: a gantry on rails across the whole
// valley. Two legs on bogies, two box girders, a trolley that travels on them,
// and the head hanging from the trolley on four racks: feed wheels that push
// the line down, fins that keep it cold, a block that melts it, the nozzle.
// Still going, a hand's width at a time.
// All of it in one frame: x left, y over the road, z the way to Marrow.
// ---------------------------------------------------------------------------
const { HUE, Q, TAU, mul, R } = P, STEEL = hex(0x6a6e6c), HULL = hex(0x8a8672), GUARD = hex(0xa87a2c), DARK = hex(0x2c2d2c), COPPER = hex(0x7a5236), BLANKET = hex(0x8c8470);
const st = (col = STEEL, surf = S.paint) => ({ col, surf }), rust = { col: COL.rust, surf: S.rust }, rail = { col: hex(0x5a4c40), surf: S.steel };
export const SPAN = 150, TOP = 84; // half the span; height of the girders' top
const BIG = 1.28; // the head against its first drawing; the nozzle stays where it was

// a box of lattice between two points along x or y: four chords and the bracing
function truss(K, r, A, D, w, d, bays, t, o, { x2 = 0.5, miss = 0.03, t2 = t } = {}) {
  const u = D.map((v, i) => v - A[i]), up = Math.abs(u[1]) > Math.abs(u[0]) ? 1 : 0, C = [[1, 1], [1, -1], [-1, -1], [-1, 1]], pt = (k, [a, b]) => { const f = k / bays; return up ? [A[0] + u[0] * f + a * w / 2, A[1] + u[1] * f, A[2] + u[2] * f + b * d / 2] : [A[0] + u[0] * f, A[1] + u[1] * f + a * w / 2, A[2] + u[2] * f + b * d / 2]; };
  for (let k = 0; k < bays; k++) for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4]; K.beam(pt(k, a), pt(k + 1, a), t, o); K.beam(pt(k + 1, a), pt(k + 1, b), t * x2, { ...o, t2: t2 * x2 }); if (r() > miss) K.beam(pt(k, k % 2 ? a : b), pt(k + 1, k % 2 ? b : a), t * x2, { ...o, t2: t2 * x2 }); }
}
const wheel = (K, x, y, z, q, w, axis = 0) => K.at(x, y, z, axis, () => { K.lathe('kit', [[q * 0.25, -w * 0.62], [q * 0.72, -w * 0.6], [q * 0.8, -w * 0.4], [q * 1.08, -w * 0.4], [q * 1.08, -w * 0.28], [q, -w * 0.24], [q, w * 0.4], [q * 0.8, w * 0.42], [q * 0.72, w * 0.6], [q * 0.25, w * 0.62]], 22, { col: hex(0x57504a), surf: S.steel }); }, 0, Q);
const stairs = (K, x, z, y0, y1, w, o) => { for (let y = y0, i = 0; y < y1 - 1; y += 4, i++) { const a = i % 2 ? 1 : -1, h = Math.min(4, y1 - y); K.beam([x, y, z - a * w / 2], [x, y + h, z + a * w / 2], 0.9, { ...o, t2: 0.12 }); K.beam([x + 0.5, y + 1.1, z - a * w / 2], [x + 0.5, y + h + 1.1, z + a * w / 2], 0.09, o); K.box('kit', 1.5, 0.12, 1.6, { x, y: y + h - 0.1, z: z + a * (w / 2 + 0.7), ...o, ao: 1 }); } };

// ---- a leg: bogies on two rails, two raking towers, a landing between them ------------------------
function leg(W, K, r, sd) {
  const X = sd * SPAN, o = st(HULL), g = st(GUARD);
  for (const x of [X - 4, X + 4]) { // sill beam over the wheels
    K.box('kit', 3.0, 3.4, 52, { x, y: 4.0, z: 0, ...o }); K.box('kit', 3.4, 0.3, 52.6, { x, y: 7.4, z: 0, col: mul(HULL, 0.8), surf: S.paint, ao: 1 }); for (let z = -24; z <= 24; z += 4) K.box('kit', 3.24, 3.3, 0.24, { x, y: 4.05, z, col: mul(HULL, 0.72), surf: S.paint, ao: 0.8 });
    for (const z of [-22, -15, 15, 22]) { K.at(x, 0, z, 0, () => K.hull([[-3.1, 1.7], [-2.6, 3.0], [-0.9, 4.1], [0.9, 4.1], [2.6, 3.0], [3.1, 1.7]], 1.15, 1.15, g)); for (const q of [-1.7, 1.7]) wheel(K, x, 1.75, z + q, 1.35, 1.3); K.box('kit', 1.3, 1.5, 2.2, { x: x + Math.sign(X - x || 1) * -2.2, y: 1.6, z, col: hex(0x4c5a5c), surf: S.paint }); K.cyl('kit', 0.62, 0.62, 1.8, 12, { x: x + Math.sign(X - x || 1) * -2.2, y: 2.3, z: z + 1, rx: Q, col: hex(0x4c5a5c), surf: S.paint }); }
    for (const e of [-1, 1]) { K.cyl('kit', 0.5, 0.42, 1.8, 12, { x, y: 5.6, z: e * 26, rx: e * Q, col: COL.dark, surf: S.rubber }); K.beam([x, 4.4, e * 25.6], [x, 1.2, e * 28.2], 0.5, { ...g, t2: 1.2 }); } // buffer, and the shoe that clears the rail
  }
  for (const z of [-19, 19]) K.box('kit', 11, 2.6, 5, { x: X, y: 7.6, z, ...o });
  for (const e of [-1, 1]) truss(K, r, [X, 10, e * 18], [X, TOP - 11, e * 9.5], 6.4, 6.4, 11, 0.85, o, { x2: 0.5 });
  for (const y of [30, 52]) { const w = 18 - (y - 10) / 63 * 8.5; K.box('kit', 7.2, 0.35, w * 2 + 6, { x: X, y, ...st(mul(STEEL, 0.8)), ao: 1 }); for (const q of [-1, 1]) { K.beam([X + q * 3.2, y - 1.2, -w], [X + q * 3.2, y - 1.2, w], 0.9, o); K.beam([X + q * 3.2, y - 1.4, -w], [X + q * 3.2, y - 21, w + 2.4], 0.5, o); K.beam([X + q * 3.2, y - 1.4, w], [X + q * 3.2, y - 21, -w - 2.4], 0.5, o); K.beam([X + q * 3.5, y + 1.3, -w - 2], [X + q * 3.5, y + 1.3, w + 2], 0.1, g); for (let z = -w - 2; z <= w + 2; z += 2.5) K.beam([X + q * 3.5, y + 0.3, z], [X + q * 3.5, y + 1.3, z], 0.08, g); } }
  for (const [y0, y1] of [[8, 30], [30.4, 52], [52.4, TOP - 11]]) stairs(K, X + sd * 4.6, 0, y0, y1, 6.4, st(mul(STEEL, 0.75), S.rust));
  K.box('kit', 11, 2.2, 28, { x: X, y: TOP - 11.4, z: 0, ...o }); // saddle the girders lie on
  // the drum that pays out the supply cable, and the driver's cab nobody has come back to
  K.at(X - sd * 8.4, 9.4, -9, 0, () => { K.lathe('kit', [[4.6, -1.0], [4.6, -0.8], [2.4, -0.7], [2.4, 0.7], [4.6, 0.8], [4.6, 1.0]], 30, { rz: Q, col: hex(0x6e4a32), surf: S.rust, inner: true }); K.lathe('kit', [[3.5, -0.7], [3.5, 0.7]], 26, { rz: Q, col: COL.dark, surf: S.rubber, cap: false }); for (const x of [-1.6, 1.6]) K.beam([x, 0, 0], [x + 1.4 * sd * -Math.sign(x) * 0, -8.6, 0], 0.7, o); }); K.cable([X - sd * 8.4, 6, -9.4], [X - sd * 9, 0.3, -46], 1.2, 0.16, 10, COL.black);
  K.at(X - sd * 6.6, 58, 0, 0, () => { K.box('kit', 5.4, 3.6, 7.4, { ...st(hex(0x7e7c6a)) }); K.box('kit', 5.6, 1.7, 7.0, { y: 1.35, col: COL.black, surf: S.glass, ao: 1 }); K.box('kit', 6.2, 0.25, 8.4, { y: 3.6, ...st(mul(HULL, 0.8)), ao: 1 }); K.beam([sd * 2.4, -0.2, 2.6], [sd * 5, -6, 2.6], 0.4, o); K.beam([sd * 2.4, -0.2, -2.6], [sd * 5, -6, -2.6], 0.4, o); });
  void W;
}

// ---- the girders ----------------------------------------------------------------------------------
function girders(W, K, r) {
  const o = st(HULL), g = st(GUARD);
  for (const z of [-9.5, 9.5]) { truss(K, r, [-SPAN - 7, TOP - 4.6, z], [SPAN + 7, TOP - 4.6, z], 9.2, 4.6, 28, 0.95, o, { x2: 0.52, miss: 0 }); for (const y of [TOP + 0.45]) { K.box('kit', SPAN * 2 + 12, 0.55, 1.3, { y, z, col: hex(0x5a4c40), surf: S.steel }); } }
  for (let x = -SPAN - 7; x <= SPAN + 7; x += 22.4) K.beam([x, TOP - 9, -9.5], [x, TOP - 9, 9.5], 0.7, o);
  // a gangway along the near side, with its handrail
  for (const z of [-13.2, 13.2]) { K.box('kit', SPAN * 2 + 8, 0.2, 1.7, { y: TOP - 9.1, z, ...st(mul(STEEL, 0.75), S.rust), ao: 1 }); for (const y of [TOP - 8.3, TOP - 7.8]) K.beam([-SPAN - 4, y, z + Math.sign(z) * 0.8], [SPAN + 4, y, z + Math.sign(z) * 0.8], 0.1, g); for (let x = -SPAN - 4; x <= SPAN + 4; x += 5.6) { K.beam([x, TOP - 9, z + Math.sign(z) * 0.8], [x, TOP - 7.8, z + Math.sign(z) * 0.8], 0.09, g); K.beam([x, TOP - 9, z], [x, TOP - 6.6, z - Math.sign(z) * 1.6], 0.16, o); } }
  // the tray the cable chain lies in, link by link
  K.box('kit', SPAN - 24, 0.4, 3, { x: SPAN / 2 + 12, y: TOP + 1.3, z: -13, ...st(mul(STEEL, 0.7), S.rust) }); for (let x = 27; x < SPAN - 6; x += 2.3) K.box('kit', 2.0, 1.4, 2.2, { x, y: TOP + 1.7, z: -13, rz: (r() - 0.5) * 0.04, col: mul(DARK, 0.9 + r() * 0.5), surf: S.rubber, ao: 0.8 });
  W.key(W.m.gantry); // the board: what it is making, and how far it has got
  for (const [z, ry] of [[-12.4, Math.PI], [12.4, 0]]) K.at(-58, TOP - 4.4, z, ry, () => W.sign(44, 5.6, (c) => { c.fillStyle = '#3c403c'; c.fillRect(0, 0, 768, 98); c.fillStyle = '#c4bda6'; c.textBaseline = 'middle'; c.font = 'bold 54px Arial'; c.textAlign = 'left'; c.fillText('LAYER 14 206 OF 14 207', 24, 52, 720); }));
}

// ---- trolley and head, which move ---------------------------------------------------------------------
function trolley(K, r) {
  const o = st(HULL), g = st(GUARD);
  for (const z of [-9.5, 9.5]) { K.box('kit', 34, 3.0, 2.6, { y: TOP + 3.0, z, ...o }); for (let x = -15; x <= 15; x += 5) K.box('kit', 0.25, 2.9, 2.9, { x, y: TOP + 3.05, z, col: mul(HULL, 0.72), surf: S.paint, ao: 0.8 }); for (const x of [-14.6, -11, 11, 14.6]) wheel(K, x, TOP + 2.2, z, 1.25, 1.2, Q); for (const e of [-1, 1]) K.cyl('kit', 0.45, 0.4, 1.4, 10, { x: e * 17, y: TOP + 4.4, z, rz: -e * Q, col: COL.dark, surf: S.rubber }); }
  for (const x of [-15.4, -6.8, 6.8, 15.4]) K.box('kit', 2.0, 2.6, 21, { x, y: TOP + 3.2, ...o }); K.box('kit', 9, 0.25, 19, { x: 11, y: TOP + 6.0, ...st(mul(STEEL, 0.75), S.rust), ao: 1 }); K.box('kit', 9, 0.25, 19, { x: -11, y: TOP + 6.0, ...st(mul(STEEL, 0.75), S.rust), ao: 1 });
  // hoists: a drum, its gearbox and its motor for every pair of racks
  for (const sx of [-1, 1]) K.at(sx * 11, TOP + 6.2, 0, 0, () => { K.lathe('kit', [[1.9, -3.6], [1.9, -3.4], [1.5, -3.3], [1.5, 3.3], [1.9, 3.4], [1.9, 3.6]], 20, { y: 2.2, rx: Q, col: hex(0x5e5046), surf: S.steel }); for (const z of [-4.2, 4.2]) K.box('kit', 3.4, 2.9, 0.7, { y: 0, z, ...o, taper: 0.6 }); K.box('kit', 2.6, 3.0, 2.4, { y: 0, z: 6, ...st(hex(0x4c5a5c)) }); K.cyl('kit', 1.0, 1.0, 3.2, 14, { x: 0, y: 2.0, z: 7.2, rx: Q, ...st(hex(0x4c5a5c)) }); for (let i = 0; i < 6; i++) K.lathe('kit', [[1.0, 0], [1.14, 0.02], [1.14, 0.12], [1.0, 0.14]], 14, { y: 2.0, z: 7.5 + i * 0.4, rx: Q, ...st(hex(0x43504f)), cap: false }); });
  for (const y of [7.1, 7.6]) for (const z of [-9.4, 9.4]) K.beam([-16, TOP + y, z], [16, TOP + y, z], 0.1, g); for (let x = -16; x <= 16; x += 2.7) for (const z of [-9.4, 9.4]) K.beam([x, TOP + 6, z], [x, TOP + 7.6, z], 0.09, g);
  // four racks the head hangs on, with teeth
  for (const x of [-8.6, 8.6]) for (const z of [-6.4, 6.4]) { K.box('kit', 1.5, 48, 1.5, { x, y: 60, z, ...st(mul(STEEL, 0.9), S.steel) }); for (let y = 73; y < TOP + 2; y += 0.8) K.box('kit', 0.4, 0.4, 1.0, { x: x - Math.sign(x) * 0.8, y, z, ...st(mul(STEEL, 0.7), S.steel), ao: 1 }); for (const y of [TOP + 1.6, TOP + 7]) K.box('kit', 2.9, 1.6, 2.9, { x, y, z, ...st(mul(HULL, 0.85)) }); K.beam([x * 1.28, TOP + 8, z * 0.4], [x * 0.98, 73, z * 0.9], 0.14, { col: COL.black, surf: S.rubber }); }
}
function head(K, r) {
  const o = st(hex(0x7f7d6c)), dk = st(mul(HULL, 0.62)), bolt = (x, y, z, ry = 0) => K.cyl('kit', 0.26, 0.26, 0.3, 6, { x, y, z, ry, rx: Q, ...st(mul(STEEL, 0.7), S.steel) });
  // feeder: a frame of plates round two pinch wheels
  for (const z of [-7.8, 7.8]) { K.box('kit', 23, 13.6, 1.1, { y: 46, z, ...o }); for (const x of [-9.6, -4.8, 4.8, 9.6]) for (const y of [47.4, 58.2]) bolt(x, y, z + Math.sign(z) * 0.55 + (z < 0 ? -0.3 : 0)); for (const x of [-11, 11]) K.box('kit', 0.9, 14.2, 0.7, { x, y: 45.7, z: z + Math.sign(z) * 0.8, ...dk }); K.box('kit', 23.6, 0.9, 0.7, { y: 45.6, z: z + Math.sign(z) * 0.8, ...dk }); K.box('kit', 23.6, 0.9, 0.7, { y: 59.0, z: z + Math.sign(z) * 0.8, ...dk }); }
  for (const x of [-11, 11]) K.box('kit', 1.0, 13.6, 14.6, { x, y: 46, ...o }); K.box('kit', 23, 0.9, 16.7, { y: 45.4, ...dk }); K.box('kit', 8.0, 0.9, 16.7, { x: -7.5, y: 59.4, ...o }); K.box('kit', 8.0, 0.9, 16.7, { x: 7.5, y: 59.4, ...o });
// one big wheel and the small one that drives it, on both faces; beside the small one the cover of its gears
  for (const [x, y, q] of [[-5.5, 52.7, 1.2], [2.9, 53.6, 0.56]]) for (const z of [-9.4, 9.4]) { const n = q > 1 ? 34 : 14, W = (a) => a.map(([u, v]) => [u * q, v]); K.lathe('kit', W([[0.6, -0.9], [3.0, -0.8], [3.4, -0.6], [4.1, -0.6], [4.1, 0.6], [3.4, 0.6], [3.0, 0.8], [0.6, 0.9]]), 28, { x, y, z, rx: Q, col: hex(q > 1 ? 0x6a5a48 : 0x5b5f5c), surf: S.steel }); for (let i = 0; i < n; i++) { const a = i / n * TAU; K.box('kit', 0.5, 0.5, 1.2, { x: x + Math.cos(a) * 4.2 * q, y: y + Math.sin(a) * 4.2 * q - 0.25, z, rz: a, col: hex(0x5a4c3e), surf: S.steel, ao: 1 }); } for (let i = 0; i < (q > 1 ? 6 : 3); i++) { const a = i / (q > 1 ? 6 : 3) * TAU + 0.3; bolt(x + Math.cos(a) * 1.9 * q, y + Math.sin(a) * 1.9 * q, z + Math.sign(z) * 0.9); } }
  for (const z of [-1, 1]) { K.box('kit', 4.6, 9.4, 1.5, { x: 8.0, y: 48.2, z: z * 9.0, ...st(hex(0x565f58)) }); for (let i = 0; i < 6; i++) K.box('kit', 3.4, 0.34, 0.3, { x: 8.0, y: 49.6 + i * 0.95, z: z * 9.85, rx: z * 0.5, ...dk, ao: 0.8 }); for (const x of [6.3, 9.7]) for (const y of [48.9, 56.9]) bolt(x, y, z * 9.75); }
  K.at(0, 0, 0, 0, () => { K.cyl('kit', 1.7, 1.7, 8, 16, { x: 11.4, y: 52.6, rz: -Q, ...st(hex(0x4c5a5c)) }); for (let i = 0; i < 9; i++) K.lathe('kit', [[1.7, 0], [1.95, 0.03], [1.95, 0.22], [1.7, 0.25]], 16, { x: 13 + i * 0.62, y: 52.6, rz: -Q, ...st(hex(0x43504f)), cap: false }); K.box('kit', 1.5, 2.2, 2.2, { x: 16, y: 54, ...st(hex(0x4c5a5c)) }); });
  // the line going in, and the guide it goes in through
  K.lathe('kit', [[1.5, 0], [1.2, 1.1], [1.2, 2.2]], 16, { y: 60.2, col: COPPER, surf: S.steel, inner: true, cap: false }); K.cyl('kit', 0.62, 0.62, 9, 10, { y: 57, col: HUE.milk, surf: [0.45, 0, 0, 0], cap: false });
  // fins, on a core
  K.cyl('kit', 3.4, 3.4, 14, 20, { y: 31.6, ...st(hex(0x77736a), S.steel) }); for (let i = 0; i < 10; i++) { const w = 16.6 - (i === 0 ? 1.4 : 0), y = 32.4 + i * 1.32; K.box('kit', w, 0.42, 13.4, { y, col: mul(hex(0x86827a), 0.85 + 0.25 * r()), surf: S.steel, ao: 1 }); } for (const x of [-7.2, 7.2]) for (const z of [-5.6, 5.6]) K.cyl('kit', 0.34, 0.34, 15.4, 8, { x, y: 30.8, z, ...st(mul(STEEL, 0.7), S.steel) });
  for (const z of [-1, 1]) { K.lathe('kit', [[6.3, 0], [6.3, 2.2], [5.6, 2.2], [5.6, 0]], 30, { y: 39, z: z * 7.0, rx: z * Q, ...o, cap: false, inner: true }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.78; K.box('kit', 1.3, 1.3, 2.0, { x: Math.cos(a) * 6.8, y: 38.4 + Math.sin(a) * 6.8, z: z * 8, ...dk, ao: 1 }); } for (const q of [5.2, 3.6, 2.0]) K.lathe('kit', [[q, 2.1], [q + 0.14, 2.1], [q + 0.14, 2.3], [q, 2.3]], 24, { y: 39, z: z * 7.0, rx: z * Q, ...dk, cap: false }); for (const a of [0.4, 0.4 + Q]) K.beam([Math.cos(a) * 5.7, 39 + Math.sin(a) * 5.7, z * 9.2], [-Math.cos(a) * 5.7, 39 - Math.sin(a) * 5.7, z * 9.2], 0.2, dk); } // fan housings and their guards; the blades turn (rotors)
  // throat, and the block that melts it, wrapped against the cold
  K.cyl('kit', 1.5, 1.5, 3.6, 16, { y: 28.4, col: hex(0x74706a), surf: S.steel }); K.box('kit', 14.6, 7.2, 11.4, { y: 21.6, col: BLANKET, surf: S.cloth }); for (const x of [-6.4, -2.2, 2.2, 6.4]) K.box('kit', 0.35, 7.5, 11.8, { x, y: 21.45, col: mul(COL.steel, 0.9), surf: S.rust, ao: 1 }); for (let i = 0; i < 26; i++) { const f = i % 2 ? 1 : -1; K.box('kit', R(r, 1.6, 3.4), R(r, 1.4, 2.8), 0.3, { x: R(r, -5.6, 5.6), y: R(r, 21.8, 26.2), z: f * 5.75, rz: R(r, -0.1, 0.1), col: mul(BLANKET, R(r, 0.62, 1.05)), surf: S.cloth, ao: 0.85 }); }
  for (const [x, z] of [[-7.6, 3], [-7.6, 0], [-7.6, -3]]) { K.cyl('kit', 0.75, 0.75, 1.8, 12, { x, y: 24.6, z, rz: Q, col: COPPER, surf: S.steel }); K.pipe([[x - 1.6, 24.6, z], [x - 3.4, 25.4, z], [x - 4.2, 29, z * 0.9], [x - 4.0, 38, z * 0.8], [x - 3.2, 46.5, z * 0.7]], 0.24, 6, { col: COL.black, surf: S.rubber }); } // heaters
  K.pipe([[7.4, 25, 1.4], [9.6, 25.4, 1.6], [10.4, 30, 1.6], [10.6, 44, 1.6]], 0.16, 6, { col: hex(0x7a4a34), surf: S.rubber }); K.pipe([[7.4, 23.6, -1.8], [10.4, 24.2, -2], [11.6, 32, -2], [11.4, 45, -2]], 0.16, 6, { col: hex(0x3c4c50), surf: S.rubber });
  // nozzle: a nut and a cone, burnt brown, and what hangs from it
  K.lathe('kit', [[5.0, 18.4], [5.2, 18.7], [5.2, 21.2], [4.8, 21.6]], 6, { col: COPPER, surf: [0.5, 0.6, 0.35, 0], cap: false }); K.lathe('kit', [[1.0, 14.1], [1.25, 14.0], [3.9, 18.4]], 26, { col: mul(COPPER, 0.8), surf: [0.45, 0.65, 0.3, 0], cap: false }); K.lathe('kit', [[0.05, 14.12], [1.0, 14.1]], 20, { col: P.HUE.ember, surf: [0.8, 0, 0, 2.2], cap: false }); for (let i = 0; i < 9; i++) K.rock(R(r, 0.5, 1.2), r, { x: R(r, -3.4, 3.4), y: R(r, 16.6, 19.4), z: R(r, -3.4, 3.4), col: mul(HUE.tea, R(r, 0.35, 0.7)), surf: [0.4, 0, 0, 0] });
  K.lathe('kit', [[0.10, 10.2], [0.34, 10.5], [0.30, 11.2], [0.22, 12.4], [0.42, 13.6], [0.85, 14.15]], 12, { x: 0.1, col: HUE.milk, surf: [0.24, 0, 0, 0], cap: false }); // the drip it never lets go of
}
const rotor = (K) => { K.lathe('kit', [[1.3, -0.5], [1.3, 0.6], [0.4, 0.9]], 16, { rx: Q, col: DARK, surf: S.paint }); for (let i = 0; i < 7; i++) K.at(0, 0, 0, 0, () => K.box('kit', 1.9, 4.2, 0.14, { y: 1.1, ry: 0.55, col: mul(DARK, 1.4), surf: S.paint, ao: 0.8 }), 0, i / 7 * TAU); };

// ---- the raw line, on its spools -------------------------------------------------------------------------
// q: outer radius; full: how much is still on it. Axis along x, standing on rollers
export function spoolOf(K, r, { q = 9, w = 9, full = 0.8, col = HUE.bone, stand = true, label = true } = {}) {
  const core = q * 0.36, wound = core + (q * 0.9 - core) * full, disc = st(hex(0x7c7a6c), S.paint);
  K.at(0, q + 0.9, 0, 0, () => {
    for (const s of [-1, 1]) { // a flange: rim, hub and spokes, with the holes that save plastic
      K.lathe('kit', [[q * 0.93, 0], [q, 0], [q, 0.55], [q * 0.93, 0.55], [q * 0.93, 0]], 36, { x: s * w / 2 - (s < 0 ? 0.55 : 0), rz: -Q, ...disc, cap: false }); K.lathe('kit', [[core * 0.55, 0], [core * 1.3, 0], [core * 1.3, 0.5], [core * 0.55, 0.5], [core * 0.55, 0]], 24, { x: s * w / 2 - (s < 0 ? 0.5 : 0), rz: -Q, ...disc, cap: false });
      for (let i = 0; i < 6; i++) K.at(s * w / 2, 0, 0, 0, () => K.at(0, 0, 0, 0, () => K.box('kit', 0.42, q * 0.94 - core * 1.2, q * 0.36, { x: -s * 0.02, y: core * 1.2, ...disc, taper: 1, ao: 0.9 }), i / 6 * TAU)); }
    P.ready(K); K.at(-w / 2 + 0.3, 0, 0, 0, () => { const n = 34, ring = P.disc(n, wound); K.at(0, 0, 0, 0, () => P.round(K, ring, 0, w - 0.6, mul(col, 0.92), [P.WALL, 1.05, 0.55, 0.12], { smooth: true, lo: 1 }), 0, -Q); });
    if (full > 0.15) for (let i = 0; i < 3; i++) { const a = R(r, 0, 6), x = R(r, -w * 0.3, w * 0.3); P.line(K, (t) => [x + t * 2.2, Math.sin(a + t * 1.5) * (wound + 0.35 + t * 0.4), Math.cos(a + t * 1.5) * (wound + 0.35 + t * 0.4)], 0.5, { n: 7, m: 8, len: 12, col }); } // turns that slipped
  });
  if (stand) for (const s of [-1, 1]) { const x = s * w / 2; for (const e of [-1, 1]) { K.box('kit', 1.5, 2.2, 3.0, { x, y: -0.6, z: e * q * 0.62, col: COL.conc, surf: S.conc }); K.cyl('kit', 0.95, 0.95, 1.3, 14, { x: x - 0.65, y: 2.2, z: e * q * 0.56, rz: -Q, ...rust }); K.beam([x, 1.4, e * q * 0.62], [x, 2.2, e * q * 0.56], 0.5, rust); } K.box('kit', 1.0, 0.8, q * 1.5, { x, y: -0.1, ...st(COL.steel, S.rust) }); }
  void label;
}

export function machine(W) {
  const K = W.K, r = W.r, G = W.m.gantry, dr = W.dr, seg = (z, fn) => { const m = W.f(G); W.key(G + z); K.at(m.x, m.y, m.z, m.h, fn); };
  // rails on a bed of concrete, the length of the straight
  for (let z = -360; z < 200; z += 40) seg(z + 20, () => { for (const sd of [-1, 1]) { K.box('kit', 14, 2.4, 40, { x: sd * SPAN, y: -2.2, z: z + 20, col: mul(COL.conc, 0.85 + 0.2 * r()), surf: S.conc, ao: 0.6 }); for (const x of [-4, 4]) { K.box('kit', 0.9, 0.18, 40, { x: sd * SPAN + x, y: 0.2, z: z + 20, ...rail }); K.box('kit', 0.34, 0.34, 40, { x: sd * SPAN + x, y: 0.12, z: z + 20, col: hex(0x7a7068), surf: S.steel }); for (let q = 0; q < 40; q += 4) K.box('kit', 1.9, 0.22, 0.7, { x: sd * SPAN + x, y: 0.16, z: z + q, ...rust, ao: 1 }); } } });
  seg(0, () => { leg(W, K, r, 1); leg(W, K, r, -1); girders(W, K, r); });
  for (const sd of [-1, 1]) for (const z of [-20, 0, 20]) { const m = W.f(G), x = sd * SPAN; W.claim(m.x + m.nx * x + m.tx * z, m.z + m.nz * x + m.tz * z, 13); }
  // the lines from the spools: up over a roller on the girder, and along it to the trolley
  const spools = [[60, -96, 0.9, HUE.bone], [84, -70, 0.55, HUE.tea], [-58, -104, 0.75, HUE.grey], [-86, -64, 0.35, HUE.sage]];
  spools.forEach(([x, z, full, col], i) => { seg(z, () => { K.at(x, -0.5, z, i % 2 ? 0.12 : -0.1, () => spoolOf(K, r, { q: 9.5, w: 9, full, col })); }); const m = W.f(G); W.claim(m.x + m.nx * x + m.tx * z, m.z + m.nz * x + m.tz * z, 11);
    const x1 = Math.sign(x) * (34 + i * 5), a = 9.5 * (0.36 + 0.54 * full) * 0.95; seg(0, () => { P.line(K, (t) => { const u = t * t * (3 - 2 * t), h = 9 + (TOP + 2 - 9) * Math.pow(t, 0.72); return [x + (x1 - x) * u, h + a * 0.9 * (1 - t), z + a * 0.4 + (-15 - z) * Math.pow(t, 1.5)]; }, 0.52, { n: 8, m: 26, len: 130, col: mul(col, 1.05), dirt: 0.35 }); P.line(K, (t) => [x1 + (Math.sign(x) * 20 - x1) * t, TOP + 2 + 0.6 * Math.sin(t * 3.1), -15], 0.52, { n: 8, m: 6, len: 20, col: mul(col, 1.05), dirt: 0.35 }); K.cyl('kit', 1.5, 1.5, 3.2, 16, { x: x1 - 1.6, y: TOP + 0.4, z: -15, rz: -Q, ...rust }); for (const e of [-1.9, 1.9]) K.beam([x1 + e, TOP - 2, -13], [x1 + e, TOP + 0.6, -15], 0.4, st(HULL)); }); });
  // trolley and head, one mesh that creeps from side to side, and two fans that have nearly stopped
  const m = W.f(G), grp = new THREE.Group(), geo = solo(dr, (k) => { trolley(k, r); k.at(0, 14 - 14 * BIG, 0, 0, () => head(k, r), 0, 0, BIG); }), fan = solo(dr, (k) => rotor(k)); grp.position.set(m.x, m.y, m.z); grp.rotation.y = m.h;
  const body = new THREE.Mesh(geo, movable(dr)), car = new THREE.Group(), F = [-1, 1].map((z) => { const f = new THREE.Mesh(fan, movable(dr)); f.position.set(0, 14 + 25 * BIG, z * 8.0 * BIG); f.scale.setScalar(BIG); f.castShadow = true; car.add(f); return f; }); body.castShadow = body.receiveShadow = true; car.add(body); grp.add(car); dr.scene.add(grp);
  dr.head = grp; every(dr, (time) => { const c = (time * 0.011) % 2, u = c < 1 ? c : 2 - c; car.position.x = (u - 0.5) * 22; F[0].rotation.z = time * 0.9; F[1].rotation.z = -time * 0.16; }); // eleven metres each way, a quarter of a metre a second
  W.claim(m.x, m.z, 22);
}
