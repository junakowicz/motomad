import * as P from './pulseKit.js';
import { PATCH, RUBBER, JOINT } from './pulseNight.js';

// ---------------------------------------------------------------------------
// The plain: a waiting room without a room. The cord does not stop here, it
// goes to ground:
//   buried   it comes out of the far side of the knot, sinks into the crust
//            beside the road and swims along in it like something that breathes
//   j1       it goes under the road in two pieces, and the road over its back
//   delta    on the far side it comes apart into hundreds of nerves, which lie
//            over the plain like the arms of a river, most of them as far as the
//            bend and some to the horizon; there they are tied together again
//            for the bridge
// On the land: masts with a line of their own, cabinets that sank, horns for
// the music, and at the end of it one lit sign: PLEASE WAIT.
// ---------------------------------------------------------------------------
const { HUE, S, COL, hex, TAU, RUST, STEEL, CONC, SHELL, SINEW, BONE, mul, sst, clamp, mix, R, pick, pane, put, cast, loft, tube, sheet, bundle, words, cabinet, LAMP, COOL, PALE, WARN, SIGN } = P;
const HOT = hex(0xffa24a), light3 = (r) => { const q = r(); return q < 0.76 ? HOT : q < 0.9 ? PALE : COOL; };

// metres, to the left of the middle, height of its middle over the road
const DEEP = [[2380, -19, 30], [2415, -22, 21], [2450, -25, 10.5], [2485, -25, 4.4], [2540, -23.5, 2.6], [2600, -24, 1.7], [2690, -27, 0.9], [2750, -25, -0.9], [2795, -22, 1.6], [2830, -21, 0.4], [2880, -20, -2.2], [2935, -19.5, -3.7], [2990, -19.5, -3.6], [3022, -20, -1.0], [3052, -21, 4.2], [3080, -22, 5.4], [3108, -23, 2.4], [3140, -27, -1.2], [3180, -35, -2.0], [3225, -46, -0.8]];

export const plain = (W, a, b, { board, meet, cord, cordAt, ganglion }) => {
  const K = W.K, r = W.r, m = W.m; W.eyes(a, b, { gap: 15, far: 620 });
  // ---- the sign. It stands straight ahead of everybody who leaves the junction, and it does not come nearer
  { const [x, z, f] = W.pt(m.sign, 0), D = 78, X = x + f.tx * D + f.nx * 8, Z = z + f.tz * D + f.nz * 8, y = W.ground(X, Z); W.claim(X, Z, 9); W.claim(X + f.nx * 24, Z + f.nz * 24, 7); W.claim(X - f.nx * 24, Z - f.nz * 24, 7); W.far((K1, r1) => K1.at(X, y, Z, f.h + Math.PI, () => { // front +z looks back down the plain
      words(K1, 'PLEASE', 1.42, { y: 27.5, bright: 1.0, z: 0.1, far: true }); words(K1, 'WAIT', 1.42, { y: 13.6, bright: 1.0, z: 0.1, far: true }); K1.at(0, 0, -2.4, Math.PI, () => { words(K1, 'THANK YOU', 0.9, { y: 30.5, bright: 0.8, z: 0.1, far: true, col: COOL }); words(K1, 'FOR', 0.9, { y: 22, bright: 0.8, z: 0.1, far: true, col: COOL }); words(K1, 'WAITING', 0.9, { y: 13.5, bright: 0.8, z: 0.1, far: true, col: COOL }); });
      for (const y1 of [11.4, 25.4, 39.6]) K1.box('kit', 53, 0.7, 2.2, { y: y1, z: -1.2, col: COL.rust, surf: S.rust }); for (const q of [-1, 1]) { for (const e of [0, 1]) tube(K1, (t) => [q * (25 - 3.5 * e + 9 * (1 - t) * (1 - t) * (e ? -1 : 1)), -3 + 45 * t, -1.2 + (e ? -7 : 0) * (1 - t)], (t) => 1.25 - 0.55 * t + 0.14 * Math.cos(t * 30), { n: 9, m: 14, len: 45, tiles: 2, col: mul(HUE.bone, 0.6), surf: [BONE, 0, 0, 0.5] }); } for (const x1 of [-14, 0, 14]) K1.beam([x1, 11.8, -1.6], [x1, 40, -1.6], 0.5, RUST); for (let x1 = -24; x1 < 24; x1 += 7) K1.beam([x1, 12, -2.0], [x1 + 7, 25, -2.0], 0.24, RUST); void r1; }), { poly: 0.2, wire: 0.72, kit: 0.2 }); W.halos.push([X, y + 25, Z, 70, 0.22, 0.14, 0.06, 0]); W.pools.push([X - f.tx * 20, f.y, Z - f.tz * 20, 34, LAMP, m.sign + 40]); }
  buried(W, { cord, cordAt }); masts(W, a - 60, m.j1 - 16); delta(W, m.j1, m.sign, ganglion);
  // ---- take a number
  W.lot(a + 92, -1, 3, 6, 5, (K1, r1) => { K1.box('kit', 7, 1.4, 6, { y: -1, z: -2.5, ...CONC }); loft(K1, [{ y: 0.3, w: 5, d: 4, r: 0.9, z: -2.4 }, { y: 5.5, w: 5, d: 4, r: 0.9, z: -2.4 }, { y: 8.4, w: 3.6, d: 3, r: 1.2, z: -2.6 }, { y: 9, w: 1.6, d: 1.4, r: 0.6, z: -2.6 }], { col: mul(HUE.muscle, 1.6), n: 4 }); K1.box('kit', 1.7, 0.4, 0.3, { y: 3.4, z: -0.42, col: COL.black }); sheet(K1, 1, 12, (i, j) => [(i - 0.5) * 1.3, 3.55 - 3.7 * Math.pow(j / 12, 1.5) + 0.0, -0.3 + 2.2 * Math.sin(j / 12 * 1.9) + (j > 9 ? (j - 9) * 0.7 : 0)], { col: mul(HUE.on, 0.7), uv: (i, j) => [i, j], surf: [SHELL, 0, 0, 0.5] }); put(K1, W.txt.text([['TAKE A', 3], ['NUMBER', 4]], { px: 384, ratio: 0.5, fg: '#e4d8b4', wear: 0.4 }), 3.6, 1.8, { y: 5.2, z: -0.38 }); void r1; }, { turn: 0.55, force: true });
  { const [x, z, f] = W.pt(a + 92, -(W.wd + 3)); W.halos.push([x, f.y + 6.5, z, 7, 0.34, 0.2, 0.09, 0]); W.pools.push([x + f.nx * 4, f.y, z + f.nz * 4, 9, HOT, a + 92]); }
  board(W, a + 128, -1, 1.2, 4.6, 1.9, [['YOU ARE NUMBER', 3], ['8 412 007', 5]], { turn: meet(-1, 1) });
  const serving = (S0, side, turn) => W.at(S0, side, 5, (K1) => { for (const q of [-3.4, 3.4]) K1.beam([q, -1, -0.3], [q, 9.4, -0.3], 0.3, STEEL); K1.box('kit', 8, 6.8, 0.5, { y: 3.2, z: -0.4, col: COL.dark, surf: S.rust }); put(K1, W.txt.text('NOW SERVING', { px: 384, ratio: 0.16, fg: '#cbbd9a', wear: 0.4 }), 6.4, 1.05, { y: 8.6, z: -0.13 }); words(K1, '3', 0.62, { y: 4.0, z: 0.05, bright: 1 }); }, { turn: turn * 0.35 });
  serving(a + 300, 1, 1); serving(a + 1180, 1, 1); serving(a + 820, -1, 1);
  board(W, a + 470, -1, 1.2, 6.2, 2.4, [['YOUR ROAD IS', 3], ['IMPORTANT TO US', 3]], { turn: meet(-1, 1) }); board(W, a + 1010, 1, 1.2, 6.2, 2.4, [['YOU ARE MOVING', 3], ['UP THE QUEUE', 3]], { turn: meet(1, 1) }); board(W, a + 640, 1, 1.2, 6.2, 2.4, [['DID WE ANSWER', 3], ['YOUR QUESTION?', 3]], { turn: meet(1, -1) });
  // ---- the cable under the road: it comes up on either side, and the road goes over its back
  { const s = Math.round(0.52 * (W.t.N - 1)) * W.t.ds, S0 = W.s(s); W.narrow(S0 - 2.4, S0 + 2.4, W.rev ? 8.5 : 12, W.rev ? 12 : 8.5, 2); } // the toll house (world.js) stands on the right as ridden, nearer than the edge
  { const S0 = m.j1; W.narrow(S0 - 3, S0 + 3, 9.3, 9.3, 2); W.over(S0, () => { for (const [z, rad] of [[-1.6, 1.0], [1.4, 1.25]]) for (const q of [1, -1]) bundle(K, r, P.spline([[q * 9.5, -1.2, z], [q * 14.5, 0.9 + rad * 0.4, z * 1.2], [q * 22, 0.5, z * 1.8], [q * 34, 0.9, z * 3], [q * 52, -2.4, z * 4]]), rad, { strands: 6, m: 14, lit: 0.12 }); });
    for (const q of [1, -1]) for (const l of [18, 26, 36]) { const [x, z] = W.pt(S0, q * l); W.claim(x, z, 4); } board(W, S0 - 120, -1, 1.2, 3.8, 2.2, [['CABLE', 4], ['UNDER ROAD', 3], ['OVER YOU GO', 2]], { turn: meet(-1, 1) }); board(W, S0 + 120, 1, 1.2, 3.8, 2.2, [['CABLE', 4], ['UNDER ROAD', 3], ['OVER YOU GO', 2]], { turn: meet(1, -1) });
    const q0 = W.f(S0), up = (l, h) => [q0.x + q0.nx * l, q0.y + h, q0.z + q0.nz * l]; W.lines.push({ p: [up(-46, 2), up(-34, 2.3), up(-22, 2.1), up(-14.5, 2.5), up(-9.4, 0.4)], v: [3146, 3158, 3170, 3178, 3184], w: 0.5, col: HOT, k: 1.1, sp: 70, per: 44 }, { p: [up(9.4, 0.4), up(14.5, 2.5), up(22, 2.1), up(34, 2.3), up(46, 2)], v: [3188, 3194, 3202, 3214, 3226], w: 0.5, col: HOT, k: 1.1, sp: 70, per: 44 }); }
  // ---- chairs, for those who did as it said: rows of them, all looking the same way
  const [, , fs] = W.pt(m.sign, 0); for (let row = 0; row < 3; row++) for (let i = 0; i < 46; i++) { const S0 = a + 860 + i * 1.5, gone = (i * 7 + row * 5) % 11 === 3; if (gone) continue; W.at(S0, -1, 2.6 + row * 2.3, (K1) => { const c = mul([HUE.amber, HUE.tea, HUE.jade][(i >> 2) % 3], 0.6), k = (i * 13 + row * 3) % 17 === 5; K1.at(0, k ? 0.3 : 0, 0, 0, () => { const prof = [[-0.25, 0.46], [0.05, 0.42], [0.26, 0.47], [0.36, 0.72], [0.44, 0.98]], back = [[-0.25, 0.43], [0.05, 0.39], [0.29, 0.44], [0.39, 0.7], [0.47, 0.96]]; sheet(K1, 2, 4, (u, j) => [(u / 2 - 0.5) * 0.52, prof[j][1] - 0.03 * (1 - Math.abs(u - 1)), prof[j][0]], { col: c, uv: (u, j) => [u, j], surf: [SHELL, 0, 0, 0.6], flip: true }); sheet(K1, 1, 4, (u, j) => [(u - 0.5) * 0.52, back[j][1], back[j][0]], { col: mul(c, 0.6), uv: (u, j) => [u, j], surf: [SHELL, 0, 0, 0.6] }); for (const [x, z] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.24], [0.22, 0.24]]) K1.beam([x, -0.25, z], [x * 0.9, 0.43, z * 0.8], 0.035, STEEL); }, k ? 1.4 : 0); }, { face: false, turn: W.f(S0).h - fs.h + 0 }); }
  // one plant, one lamp
  W.lot(a + 560, 1, 14, 7, 7, (K1, r1) => K1.at(0, 0, -3.5, 0, () => P.officePlant(K1, r1, { h: 15, kind: 'monster' }))); W.lamp(a + 566, 1, 9.5, { h: 10, reach: 3 });
  W.lot(a + 1330, -1, 9, 5, 5, (K1, r1) => K1.at(0, 0, -2.5, 0, () => P.officePlant(K1, r1, { h: 11, kind: 'blade' })));
  horns(W, a + 1080);
  // cabinets that went under. The nerves flow round them
  for (const [S0, side, dd, w, h, rx, rz, dy] of [[a + 250, 1, 74, 17, 46, 0.10, 0.17, -13], [a + 390, 1, 120, 15, 38, -0.06, -0.24, -16], [a + 980, -1, 78, 17, 44, 0.08, -0.2, -15], [a + 1290, 1, 92, 16, 50, -0.05, 0.13, -12], [a + 1250, -1, 130, 18, 40, 0.14, 0.1, -10]]) { const [x, z] = W.pt(S0, side * (W.wd + dd + 7)); W.claim(x, z, 13); W.at(S0, side, dd, (K1, r1) => K1.at(0, dy, 0, 0, () => cabinet(K1, r1, { w, d: 13, h, lod: 1, lit: 0.02, count: 0.05, seed: S0 }), rx, rz), { turn: r() * 0.8 - 0.4 }); }
  // how far it still is, for the brakes
  for (const n of [3, 2, 1]) for (const side of [1, -1]) W.at(m.sign - 6 - n * 82, side, 0.9, (K1) => { K1.box('kit', 0.9, 3.4, 0.24, { y: -0.6, col: mul(HUE.bone, 0.6) }); for (let i = 0; i < n; i++) pane(K1, 0, 0.7 + i * 0.7, 0.13, 0.55, 0.55, [SIGN, 1.1, 0, i * 0.3], { cell: 0.55, col: WARN }); }, { turn: meet(side, 1) });
  W.edge(a, b, ['trough', 'posts'], { len: [160, 320], sides: [1] }); W.edge(a, b, ['trough', 'kerb', 'posts'], { len: [180, 360], sides: [-1] });
  road(W, a, b); skyline(W, a, b);
  for (let i = 0; i < 34; i++) { const S0 = a - 40 + i * 47, side = i % 3 ? 1 : -1, l = side * (70 + (i * 61) % 260), [x, z] = W.pt(S0, l); W.mists.push([x, W.ground(x, z) - 1.5, z, 190 + (i * 37) % 160, 9 + (i * 5) % 9, 0.5 + 0.35 * r()]); }
};

// ---- half in the ground ---------------------------------------------------------------------
function buried(W, { cord, cordAt }) {
  const K = W.K, r = W.r, at = (S0) => cordAt(S0, DEEP), H = (S0, l) => { const [x, z, m] = W.pt(S0, l); return W.ground(x, z) - m.y; };
  for (const [s0, s1] of [[2380, 2900], [3010, 3150]]) cord(W, s0, s1, { T: DEEP, strands: 7, wake: false });
  for (let S0 = 2470; S0 < 2760; S0 += 26) { const [l] = at(S0), [x, z] = W.pt(S0, l); W.claim(x, z, 3.2); } for (let S0 = 2780; S0 < 3150; S0 += 9) { const [l] = at(S0), [x, z] = W.pt(S0, l); W.claim(x, z, 3.6); }
  // the crust it has broken, slabs standing on both sides of it, and light in the gap where it is all the way down
  for (let S0 = 2530; S0 < 3215; S0 += R(r, 1.7, 3.0)) { const [l, y] = at(S0), g = H(S0, l), out = y - g, e = out > 0 ? Math.sqrt(Math.max(0.2, 1 - Math.min(1, (out / 2.35) ** 2))) * 2.45 : 0.5 + 0.35 * sst(-2.4, 0, out) * 5; if (out > 2.6) continue;
    for (const q of [1, -1]) { if (r() < 0.12) continue; const w = R(r, 1.5, 3.6), d = R(r, 1.4, 3.4), tilt = R(r, 0.28, 0.75) * (out > 0 ? 1 : 0.8), h = R(r, 0.3, 0.6); W.over(S0, (K1) => K1.at(q * (e + d * 0.42 * Math.cos(tilt)), g + d * 0.30 * Math.sin(tilt) - 0.18, 0, R(r, -0.22, 0.22), () => K1.box('kit', d, h, w, { y: -h / 2, col: mul(HUE.bone, R(r, 0.20, 0.36)), surf: S.rock, taper: 0.9 }), R(r, -0.12, 0.12), -q * tilt), l); } }
  const jag = (S0) => 0.42 * Math.sin(S0 * 0.61) + 0.3 * Math.sin(S0 * 1.43 + 1), line = (s0, s1, off, h, o) => { const p = [], v = []; for (let S0 = s0; S0 <= s1; S0 += 2.2) { const [l, y] = at(S0), g = H(S0, l), L0 = l + off(S0), [x, z, m] = W.pt(S0, L0); p.push([x, m.y + Math.max(g + h, y + 2.5), z]); v.push(S0); } W.lines.push({ p, v, sp: 92, per: 66, col: HOT, ...o }); };
  line(2760, 3010, jag, 0.42, { w: 0.34, k: 1.5, base: 0.34 }); line(2900, 3016, (S0) => jag(S0 + 40) * 1.8 + 0.8, 0.30, { w: 0.2, k: 1.1, base: 0.3, ph: 0.31 }); line(3110, 3218, jag, 0.4, { w: 0.34, k: 1.5, base: 0.34 }); // the cracks
  line(2470, 3218, () => 0, 0.3, { w: 7, k: 0.10, base: 0.5, soft: true, fade: 14 });
}

// ---- masts: bone, leaning, with three lines that never touch the ground --------------------------
function masts(W, a, b) {
  const r = W.r, n = 7, tops = []; for (let i = 0; i <= n; i++) { const S0 = mix(a, b, i / n), l = 58 + 10 * Math.sin(i * 2.2) - (i === n ? 14 : 0), h = i === n ? 8 : R(r, 25, 33), [x, z] = W.pt(S0, l); W.claim(x, z, 3); const lean = R(r, -0.07, 0.07), arms = []; if (i < n) W.over(S0, (K1) => { const g = W.ground(x, z) - W.f(S0).y; tube(K1, (t) => [lean * h * t * t + 0.5 * Math.sin(t * 5 + i), g - 2 + (h + 2) * t, 0], (t) => 1.15 - 0.75 * t + 0.09 * Math.cos(t * 40), { n: 9, m: 12, len: h, tiles: 2, col: (t) => mul(HUE.bone, 0.5 + 0.3 * t), surf: [BONE, 0, 0, 0.5] });
      for (const [k, t, w] of [[0, 0.95, 6.5], [1, 0.78, 8]]) { const X = lean * h * t * t, Y = g - 2 + (h + 2) * t; tube(K1, (u) => [X + (u - 0.5) * 2 * w, Y + 1.5 * (1 - Math.pow(Math.abs(u - 0.5) * 2, 2)), 0], (u) => 0.42 - 0.2 * Math.abs(u - 0.5) * 2, { n: 7, m: 8, len: w * 2, tiles: 1, col: mul(HUE.bone, 0.62), surf: [BONE, 0, 0, 0.5] }); for (const q of [-1, 1]) { K1.cyl('kit', 0.26, 0.16, 1.5, 7, { x: X + q * w * 0.94, y: Y - 1.5, col: mul(HUE.jade, 0.7), surf: S.paint }); } void k; } }, l);
    const m = W.f(S0), g = W.ground(x, z); for (const [t, o] of [[0.95, 6.1], [0.95, -6.1], [0.78, 7.5]]) { const X = l + (i < n ? lean * h * t * t + o : o * 0.4), y = i < n ? g - 2 + (h + 2) * t - 1.6 : g + 5; arms.push([m.x + m.nx * X, y, m.z + m.nz * X, S0]); } tops.push(arms); }
  for (let k = 0; k < 3; k++) { const p = [], v = []; for (let i = 0; i < n; i++) { const A = tops[i][k], B = tops[i + 1][k]; for (let j = 0; j < 14; j++) { const t = j / 14; p.push([mix(A[0], B[0], t), mix(A[1], B[1], t) - 4 * 5.2 * t * (1 - t), mix(A[2], B[2], t)]); v.push(mix(A[3], B[3], t)); } } W.lines.push({ p, v, w: 0.16, col: [HOT, PALE, HOT][k], k: 0.9, base: 0.13, sp: 105, per: 84, ph: k * 0.37 }); }
}

// ---- the delta ---------------------------------------------------------------------------------
function delta(W, j1, end, ganglion) {
  const K = W.K, r = W.r, A = j1 + 12; for (const q of [1, -1]) { const [x, z] = W.pt(j1 + 4, q * 47); W.claim(x, z, 9.5); W.over(j1 + 4, (K1, r1, m) => K1.at(0, W.ground(x, z) - m.y - 0.6, 0, 0, () => ganglion(K1, r1, 8.4, { lit: 0.22 })), q * 47); W.halos.push([x, W.ground(x, z) + 5, z, 26, 0.26, 0.15, 0.06, 0]); }
  const far = W.f(end - 40), room = W.wd + 2.3, path = (q, T, gather, ph, amp) => { const p = [], v = [], e1 = gather ? end + 96 : end + 640; for (let S0 = A; S0 <= e1; S0 += S0 < end + 100 ? 9 : 34) { const e = sst(A, A + 60 + T * 1.1, S0), c = gather ? sst(end - 190, end + 30, S0) : 0, w = amp * (Math.sin(S0 * 0.0125 + ph) + 0.6 * Math.sin(S0 * 0.031 + ph * 2.7) + 0.38 * Math.sin(S0 * 0.074 + ph * 5) + 0.16 * Math.sin(S0 * 0.15 + ph * 9)) * e * (1 - c), l = q * Math.max(room, mix(mix(44, T, e) + w, 17.4 + 4 * Math.min(1, T / 200), c)); let x, z;
      if (gather || S0 < end - 40) [x, z] = W.pt(S0, l); else { const o = S0 - end + 40, ll = l * (1 + o / 900); x = far.x + far.tx * o + far.nx * ll; z = far.z + far.tz * o + far.nz * ll; } if (W.g.query(x, z).d < room - 0.4) break; p.push([x, W.ground(x, z), z]); v.push(S0); } return [p, v]; };
  const N = 96; for (const q of [1, -1]) for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, T = room + 0.6 + 12 * u + 330 * Math.pow(u, 1.9), gather = i % 5 !== 2 && T < 230, ph = i * 0.11 + (i % 5) * 1.3 + q, [p, v] = path(q, T, gather, ph, 0.7 + T * 0.15), near = T < 34 && i % 2 === 0, rad = near ? 0.10 + 0.17 * ((i * 5) % 4) / 4 : 0; if (p.length < 4) continue;
    if (near) for (let k = 0; k + 1 < p.length; k += 10) { const Z = p.slice(k, k + 11); if (Z.length < 2) break; const sp = P.spline(Z.map((c) => [c[0], c[1] + rad * 0.5, c[2]])); W.key(v[Math.min(v.length - 1, k + 5)]); tube(K, sp, () => rad, { n: 5, m: Z.length - 1, len: 9 * (Z.length - 1), tiles: 1, col: [HUE.muscle, HUE.flesh, HUE.sinew][i % 3], surf: [SINEW, 0, 0.45, 0.2] }); }
    const c = light3(r); W.lines.push({ p: p.map((c1) => [c1[0], c1[1] + rad * 1.6 + 0.12, c1[2]]), v, w: near ? 0.12 : 0.09 + T * 0.0007, col: c, k: near ? 0.9 : 0.26 + 0.6 * r() ** 2, base: 0.07, sp: 70 + 45 * r(), per: 80 + 130 * r(), ph: r(), low: near || i % 3 === 0 ? 0 : 2 });
    if (i % 13 === 4) W.lines.push({ p: p.map((c1) => [c1[0], c1[1] + 0.3, c1[2]]), v, w: 5 + T * 0.03, col: HOT, k: 0.035, base: 0.5, sp: 92, per: 90, soft: true, fade: 5, low: 2 }); }
}

// ---- horns: the music comes out here. It has been the same eight bars -------------------------------
function horns(W, S0) {
  const [x, z] = W.pt(S0, W.wd + 30); W.claim(x, z, 6); W.at(S0, 1, 30, (K, r) => { const c = mul(HUE.bone, 0.66), Hh = 37; K.box('kit', 9, 2.4, 9, { y: -1.6, ...CONC }); for (const [x1, z1] of [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]]) K.beam([x1, 0.5, z1], [x1 * 0.32, Hh, z1 * 0.32], 0.42, RUST); for (let i = 0; i < 9; i++) { const t0 = i / 9, t1 = (i + 1) / 9, w = (t) => 2.6 * (1 - 0.68 * t); for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) K.beam([p[0] * w(t0), 0.5 + Hh * t0, p[1] * w(t0)], [q[0] * w(t1), 0.5 + Hh * t1, q[1] * w(t1)], 0.16, RUST); }
    const horn = (y, ry, rx, L, q) => K.at(0, y, 0, ry, () => { const n = 18, m = 9, prof = (t) => 0.32 + (q - 0.32) * Math.pow(t, 2.6), sh = (o, flip, k) => sheet(K, n, m, (i, j) => { const A = (i % n) / n * TAU, t = j / m, w = prof(t) - o; return [Math.cos(A) * w * 1.12, Math.sin(A) * w * 0.9, 1.2 + L * t]; }, { col: (i, j) => mul(c, k * (o ? 0.25 + 0.75 * (j / m) ** 2 : 0.8 + 0.2 * (j / m))), uv: (i, j) => [i / n * 14, j * 0.8], surf: [SHELL, 0, 0, 0.55], wrap: true, flip }); sh(0, false, 0.9); sh(0.12, true, 0.8); K.at(0, 0, 0, 0, () => cast(K, 1.5, 1.5, 2.0, { y: -0.75, z: 0.4, r: 0.3, col: mul(HUE.slate, 0.8), foot: true })); }, rx);
    for (const [y, ry, rx, L, q] of [[34.5, 0.55, 0.05, 7.5, 3.9], [33.5, -1.0, 0.1, 6.5, 3.3], [33.5, 2.5, 0.06, 6.8, 3.4], [25.5, -0.35, 0.14, 5.4, 2.7], [25, 1.35, 0.12, 5.6, 2.8], [24.5, 3.6, 0.1, 5, 2.5], [18, 0.6, 0.18, 4, 2.0], [17.6, -1.5, 0.18, 4, 2.0]]) horn(y, ry, rx, L, q);
    put(K, W.txt.text('YOUR CALL IS IN HAND', { px: 640, ratio: 0.1, fg: '#d9cba6', wear: 0.4 }), 8, 0.8, { y: 5.2, z: 2.9 }); K.box('kit', 8.4, 1.2, 0.12, { y: 5.0, z: 2.8, col: COL.dark, surf: S.rust }); void r; }, { turn: 0.1 });
  const g = W.ground(x, z); for (let k = 0; k < 3; k++) { const p = [], v = []; for (let i = 0; i <= 40; i++) { const t = i / 40, A = t * 9 + k * 2.1, q = 2.8 * (1 - 0.68 * t) + 0.25; p.push([x + Math.cos(A) * q, g + 0.4 + 35 * t, z + Math.sin(A) * q]); v.push(t * 45); } W.lines.push({ p, v, at: S0, w: 0.15, col: k ? HOT : COOL, k: 1, base: 0.14, sp: 26, per: 23, ph: k * 0.3 }); } W.halos.push([x, g + 36, z, 5, 0.5, 0.1, 0.05, 0.4]);
}

// ---- what sixty years did to the road --------------------------------------------------------------
function road(W, a, b) {
  const r = W.r, M = W.marks, tar = [0.030, 0.031, 0.034], pale = mul(HUE.grey, 0.36), poly = mul(HUE.tea, 0.30);
  lines(W, W.m.knotB + 60, b - 0.5);
  for (let S0 = a + 30; S0 < b - 30; S0 += R(r, 26, 70)) { const len = R(r, 7, 34), side = pick(r, [1, -1]), l0 = side * R(r, 0.2, 2.4), l1 = side * R(r, 4.4, 6.5), k = r(); M.push({ a: S0, b: S0 + len, l0, l1, kind: PATCH, col: k < 0.6 ? tar : k < 0.85 ? pale : poly, rough: k < 0.6 ? 0.58 : 0.85, k: 0.85 }); }
  for (const [s0, s1, gap] of [[a + 150, a + 380, 12], [a + 700, a + 1000, 15]]) for (let S0 = s0; S0 < s1; S0 += gap) M.push({ a: S0, b: S0 + 0.34, l0: -6.9, l1: 6.9, kind: JOINT, col: poly, rough: 0.3, k: 0.9 });
  rubber(W, W.m.sign - 170, W.m.sign + 30, 11); rubber(W, W.m.knotB + 30, W.m.knotB + 120, 5); rubber(W, a + 480, a + 560, 4);
}
// the edges, painted again by somebody with a long time and a short brush
export function lines(W, a, b) { const c = mul(HUE.on, 0.62); for (const q of [1, -1]) for (let S0 = a; S0 < b; S0 += 60) W.marks.push({ a: S0, b: Math.min(b, S0 + 60.4), l0: q * 6.36, l1: q * 6.54, kind: JOINT, col: c, rough: 0.6, k: 0.86 }); }
export function rubber(W, a, b, n) { const r = W.r; for (let i = 0; i < n; i++) { const S0 = R(r, a, b), len = R(r, 24, 70), l = R(r, -5, 5), d = R(r, -1.6, 1.6), ph = r() * 6, w = R(r, 0.16, 0.26), at = (S1) => clamp(l + d * ((S1 - S0) / len) ** 2 + 0.16 * Math.sin((S1 - S0) * 0.13 + ph), -6.2, 6.2); for (const o of i % 3 ? [0] : [0, 1.5]) W.marks.push({ a: S0, b: S0 + len, l0: (S1) => at(S1) + o - w, l1: (S1) => at(S1) + o + w, kind: RUBBER, col: [0.008, 0.008, 0.009], rough: 0.7, k: 0.78 }); } }

// ---- the horizon: what else was put out here, and is not answering ------------------------------------
function skyline(W, a, b) {
  const list = [], r = W.r; for (const [S0, l, n, sp, h0, turn] of [[a - 330, 560, 9, 30, 62, 0.2], [a + 120, 820, 12, 34, 84, -0.1], [a + 560, 600, 7, 30, 58, 0.3], [a + 900, 900, 14, 36, 96, 0], [a + 1500, 760, 10, 32, 72, 0.4]]) { const f = W.f(S0), h = f.h + turn, [x0, z0] = W.pt(S0, l); for (let i = 0; i < n; i++) for (const row of [0, 1]) { if (r() < 0.16) continue; const o = (i - n / 2) * sp + row * 13, x = x0 + Math.sin(h) * o + Math.cos(h) * row * 40, z = z0 + Math.cos(h) * o - Math.sin(h) * row * 40; if (W.g.query(x, z).d < 330) continue; list.push([x, z, h - Math.PI / 2 + R(r, -0.05, 0.05), h0 * R(r, 0.5, 1.15) * (row ? 1.25 : 1), i]); } }
  W.far((K, r1) => { for (const [x, z, ry, h, i] of list) { const g = W.ground(x, z), fell = r1() < 0.1; K.at(x, g - (fell ? 6 : 3), z, ry, () => cabinet(K, r1, { w: R(r1, 17, 25), d: R(r1, 13, 20), h, lod: 2, lit: r1() < 0.12 ? 0.05 : 0, seed: i * 3.7 }), R(r1, -0.03, 0.03), fell ? R(r1, 0.25, 0.4) : R(r1, -0.05, 0.05)); if (r1() < 0.22) K.beam([x, g + h - 4, z], [x + 2, g + h + R(r1, 12, 30), z], 0.7, RUST); } }, { wire: 0.25 }, 1150);
}
