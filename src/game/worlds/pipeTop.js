import * as P from './pipeKit.js';
import { lam } from '../materials.js';
import { onLine, hallOut, hallAt } from './pipeValve.js';
import { BIG, AX } from './pipeLand.js';
import { ramp, rail, trestle } from './pipeWays.js';
const { S, COL, hex, tint, mix, ss, clamp, lerp, HUES, RST, STL, CON, YEL, GRT, Q, D2, RAD, UP, SKIN, noise } = P;

// ---------------------------------------------------------------------------
// The trunk main: two mains run together into one of twice their width, fifty-two
// metres across, and that one goes over the bed of a dry lake on saddles. The road
// is laid on its crown. What is seen beside the asphalt is the pipe itself, going
// down on both sides; every 24 m two rings are bolted together, and the rails
// stand on it at right angles, so they lean out.
// Frames: l is the road, T the same without the hump at the gap, V has its height
// where the road in a bore would lie, so that arc(), flange() and onWall() of the
// kit work on the trunk (degrees from its lowest point, 180 the crown).
// ---------------------------------------------------------------------------
export const TAR = hex(0x4a4640), BAY = 24, EDGE = 6.95, RAIL = 8.5;
export const skinY = (x, r = BIG) => { const c = -AX + Math.sqrt(Math.max(0, r * r - x * x)); return x > 9.6 ? c : lerp(-0.07 - Math.max(0, x - EDGE) * 0.1, c, ss(7.1, 9.6, x)); };
const side = (q, L) => (q > 0 ? L : L.map(([x, y]) => [-x, y]).reverse());

export function lay(z, Y) {
  if (Y.top) return Y.top; const { l, U, pd } = Y, hump = (u) => z.t.bump(l.S(u)), frame = (dy) => Object.assign(Object.create(l), { m(u) { const m = l.m(u); m.y -= hump(u) + dy; return m; } });
  const [g0, g1] = pd.gap, a = U.top - 4, b = U.down + 4, bays = []; // the bays, from ring to ring, and what is written on them
  { const n = Math.round((g0 - a) / BAY), d = (g0 - a) / n, m = Math.round((b - g1) / BAY), e = (b - g1) / m; for (let i = 0; i < n; i++) bays.push([a + i * d, a + (i + 1) * d, i + 1]); for (let i = 0; i < m; i++) bays.push([g1 + i * e, g1 + (i + 1) * e, n + 2 + i]); Y.lost = n + 1; }
  return (Y.top = { T: frame(0), V: frame(AX + UP), hump, a, b, g0, g1, mid: (g0 + g1) / 2, bays, axis: (u) => l.m(u).y - hump(u) - AX });
}
// words lying on the road, read by whoever comes along it (d 1: on the way to Bitomer)
export function onRoad(z, l, u, lat, txt, h, d = 1, o = {}) { const a = l.m(u - 2).y, b = l.m(u + 2).y; l.put(u, lat, (K) => K.at(0, 0.04, 0, d > 0 ? 0 : Math.PI, () => K.at(0, 0, 0, Math.PI, () => count(z, txt, h, { col: HUES.milk, ...o }), -Q)), { rx: -Math.atan2(b - a, 4) }); }
// a number as it is stencilled: SEG, and one plate for every figure
export function count(z, txt, h, o = {}) { const parts = txt.split(' ').flatMap((w) => (/\d/.test(w) ? [...w] : [w])), k = (p) => (p.length > 1 ? p.length * 0.52 + 0.3 : 0.56), W = parts.reduce((s, p) => s + k(p), 0) * h; let x = -W / 2; for (const p of parts) { P.sten(z, p, h, { ...o, x: x + k(p) * h / 2 }); x += k(p) * h; } }
// a plate laid across the asphalt
export const strip = (l, u, w, d, o = {}) => { const a = l.m(u - 2).y, b = l.m(u + 2).y; l.put(u, 0, (K) => K.box('kit', w, 0.05, d, { y: -0.028, col: tint(COL.steel, 0.55), surf: S.rust, ao: 1, ...o }), { rx: -Math.atan2(b - a, 4) }); };

// the skin between two places along the road, from one edge of the deck round underneath to the other
const DEG = [30, 38, 47, 57, 68, 80, 93, 107, 122, 138, 157], XS = [6.9, 7.5, 8.1, 8.8, 9.6, 10.4];
const half = (r) => [...XS.map((x) => [x, skinY(x, r)]), ...DEG.map((d) => [Math.sin(d * D2) * r, -AX + Math.cos(d * D2) * r])];
const ROUND = (() => { const h = half(BIG), R = [...h.map(([x, y]) => [-x, y]), [0, -AX - BIG], ...h.reverse()]; let w = 0; const W = R.map((p, i) => (i ? (w += Math.hypot(p[0] - R[i - 1][0], p[1] - R[i - 1][1])) : 0)); return { R, W }; })();
export const coat = (i, u, y) => { // tar over plate; it has gone grey where the sun gets at it, and brown where it has come off
  const n = noise(u * 0.05, i * 0.6), m = noise(u * 0.17 + 9, i * 1.7), up = clamp((y + AX) / BIG); return tint(mix(mix(TAR, HUES.coat, 0.10 + 0.22 * Math.max(0, up) * m), COL.rust, 0.75 * ss(0.66, 0.9, n)), 0.72 + 0.4 * Math.max(0, up)); };
export function skin(T, u0, u1) { const { R, W } = ROUND; P.along(T, u0, u1, { step: 6, n: R.length - 1, prof: () => R, mat: 'shell', col: (i, u, p) => coat(i, u, p[1]), uv: (i, u) => [W[i] / 24, u / 24] }); }
// The crown is one with the road: only a strip down the middle is tarred, on either side of it the wheels run on the plates themselves
export const TARRED = 4.2;
export function crown(z, L, u0, u1) {
  const K = z.k, { T, hump } = L; if (!K.mats.crown) K.mats.crown = lam({ map: K.mats.plate.map, bumpMap: K.mats.plate.map, bumpScale: 1.1, vertexColors: true, roughness: 0.6, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }, { amt: 0.75, rust: 0.42, dust: 0.3, bump: 0.02 });
  for (const q of [1, -1]) { const X = [TARRED, 5.1, 6.0, EDGE + 0.02].map((x) => q * x); if (q > 0) X.reverse(); P.along(T, u0, u1, { step: 4, n: 3, prof: (u) => X.map((x) => [x, 0.022 + hump(u)]), mat: 'crown', col: (i, u, p) => tint(coat(i + (q > 0 ? 40 : 0), u, 0), lerp(1.25, 1.0, clamp((Math.abs(p[0]) - TARRED) / 2.8))), uv: (i, u, p) => [(p[0] * q - 6.9) / 24 * q + (q > 0 ? ROUND.W[ROUND.W.length - 1] / 24 : 0), u / 24] });
    P.moulding(T, u0, u1, (u) => side(q, [[TARRED + 0.16, 0.02 + hump(u)], [TARRED + 0.1, 0.05 + hump(u)], [TARRED - 0.12, 0.05 + hump(u)], [TARRED - 0.3, 0.012 + hump(u)]]), { step: 4, col: hex(0x14120f), surf: [0.55, 0, 0, 0] }); } // where the tar ends it has run a little
}
// two rings bolted together, from beside the deck right round
export function rings(z, L, u, { bolts = true, col = tint(TAR, 1.1), bare = 0 } = {}) { // bare: the side on which a landing lies over them
  const { V, T } = L, K = V.K, A0 = bare < 0 ? 210 : 198, A1 = bare > 0 ? 510 : 522; for (const f of [-0.27, 0.27]) P.flange(V, u + f, { a0: A0, a1: A1, n: 38, r0: BIG - 0.1, r1: BIG + 1.7, w: 0.17, mat: 'cast', col, surf: S.rust });
  if (bolts) { const L1 = []; for (let d = 20.5; d < 74; d += 2.3) { if (bare >= 0 || d > 31) L1.push(180 + d); if (bare <= 0 || d > 31) L1.push(180 - d); } P.boltsOn(V, u, L1, BIG + 1.0, { s: 0.42, d: 0.3, w: 0.44, col: hex(0x6e675a) }); }
  for (const q of [1, -1]) if (q !== bare) T.put(u, q * 8.2, () => { K.box('kit', 0.16, 1.9, 0.98, { y: -0.36, col: HUES.warn, surf: S.paint, ao: 1 }); for (const k of [0.3, 1.0]) K.box('kit', 0.175, 0.36, 1.0, { y: k, col: hex(0x1b1916), surf: S.paint, ao: 1 }); }); // their ends stand up beside the deck
}

// what keeps the wheels on it. kind: tube, wire, line (an oil line on cradles), beam (the rail is gone; a girder has been chained down in its place)
const lean = 0.34;
export function edge(L, u0, u1, q, kind, seed = 0) {
  const { T } = L, K = T.K, len = u1 - u0, x0 = RAIL, y0 = skinY(RAIL) - 0.08, up = (h) => [q * (x0 + Math.sin(lean) * h), y0 + Math.cos(lean) * h], at = (u, h, o = 0) => { const [x, y] = up(h); return T.at(u, x + q * o, y); };
  const old = noise(seed, 3) > 0.45, c = { col: old ? tint(HUES.cast, 0.8) : mix(HUES.warn, COL.rust, 0.45), surf: S.rust }, posts = (step, h) => { const n = Math.max(1, Math.round(len / step)); for (let i = 0; i <= n; i++) { const u = u0 + len * i / n, g = noise(seed * 7 + i, 5) > 0.9 ? 0.25 : 0; K.stretch(T.S(u)); K.beam(at(u, -0.1), at(u + g, h), 0.13, c); K.beam(at(u, 0.0, q * q * 0.0), at(u, 0.09), 0.42, { t2: 0.42, col: tint(COL.steel, 0.6), surf: S.rust }); } };
  const line = (h, t, sag = 0, o = c) => { const n = Math.max(1, Math.round(len / 4)); let p = at(u0, h); for (let i = 1; i <= n; i++) { const u = u0 + len * i / n, b = at(u, h - (sag && i % 2 ? sag : 0)); K.stretch(T.S(u - 2)); K.beam(p, b, t, { round: t > 0.07 ? 6 : 4, ...o }); p = b; } };
  if (kind === 'tube') { posts(4, 1.66); line(1.64, 0.12); line(1.12, 0.09); line(0.6, 0.09); }
  else if (kind === 'wire') { posts(8, 1.6); for (const h of [0.4, 0.8, 1.17, 1.54]) line(h, 0.055, 0.04, { col: hex(0x8a857a), surf: S.steel }); }
  else if (kind === 'line') { const o = { col: [HUES.blue, HUES.coat, COL.rust][Math.floor(noise(seed, 9) * 3)], surf: S.rust }, r = 0.62; P.run(T, u0, u1, q * (x0 + 0.1), y0 + 1.1, r, { step: 6, round: 10, ...o }); for (let u = u0 + 3; u < u1; u += 6) { K.stretch(T.S(u)); K.beam(T.at(u, q * (x0 + 0.1), y0 - 0.1), T.at(u, q * (x0 + 0.1), y0 + 0.9), 0.7, { t2: 0.3, col: tint(COL.steel, 0.6), surf: S.rust }); } for (const u of [u0 + 0.4, u1 - 0.4]) { const A = T.at(u - 0.12, q * (x0 + 0.1), y0 + 1.1), B = T.at(u + 0.12, q * (x0 + 0.1), y0 + 1.1); K.stretch(T.S(u)); K.beam(A, B, 0.92, { round: 10, ...RST }); } }
  else { P.moulding(T, u0 + 0.8, u1 - 0.8, () => side(q, [[x0 + 0.16, y0 - 0.2], [x0 + 0.12, y0 + 1.18], [x0 + 0.38, y0 + 1.2], [x0 + 0.38, y0 + 1.36], [x0 - 0.18, y0 + 1.36], [x0 - 0.18, y0 + 1.2], [x0 + 0.05, y0 + 1.18], [x0 + 0.05, y0 + 0.24], [x0 - 0.18, y0 + 0.2], [x0 - 0.18, y0 - 0.1]]), { step: 6, col: (j) => tint(j % 2 ? COL.rust : HUES.warn, 0.7), surf: S.rust, cap: true }); for (let u = u0 + 3; u < u1; u += 6) T.put(u, q * x0, () => { K.box('kit', 0.5, 1.3, 0.12, { x: q * 0.08, y: y0 - 0.04, col: tint(HUES.warn, 0.55), surf: S.rust }); K.box('kit', 0.16, 0.16, 0.9, { x: q * 0.1, y: y0 + 1.36, ...STL }); }); for (let i = 0; i < 3; i++) { const u = u0 + len * (0.12 + 0.36 * i) + noise(seed, i) * 3, h = 0.3 + 0.8 * noise(i, seed); K.stretch(T.S(u)); K.beam(at(u, 0, q * 0.7), at(u + 0.3 * (noise(seed, i) - 0.5), h, q * (0.7 + 0.35 * h)), 0.12, c); } } // what the posts it had have come to
}

export function top(z, Y) {
  const L = lay(z, Y), { l, U, pd } = Y, { T, V, a, b, g0, g1, mid, bays, axis, hump } = L, K = l.K, HOT = 46; // HOT: how far out from the gap the deck is steel
  // ---- the way up. Two mains lie either side of it and close in, until they run into one
  const lo = U.hallE + 150, f0 = hallOut(Y), f1 = onLine(Y, 212), ay = axis(a) - 0.6, p = (u, x, y) => { const q = l.at(u, x); return [q[0], y, q[2]]; };
  const left = [f0, [f1[0], lerp(f0[1], -3, 0.4), f1[2]], p(U.top - 165, 33, -3.4), p(U.top - 70, 18, -5.4), p(a + 6, 13.6, ay)], right = [p(U.hallE + 62, -76, -24), p(U.hallE + 122, -49, -6), p(U.top - 165, -33, -3.4), p(U.top - 70, -18, -5.4), p(a + 6, -13.6, ay)];
  const M = [left, right].map((pts, i) => P.mainline(z, pts, { turn: 40, cheeks: true, col: i ? tint(HUES.coat, 0.62) : tint(HUES.coat, 0.85) })), seg = M.flatMap((m) => m.slice(1).map((e, i) => [m[i], e]));
  const foot = (x, zz) => { let best = null; for (const [A, B] of seg) { const dx = B[0] - A[0], dz = B[2] - A[2], q = clamp(((x - A[0]) * dx + (zz - A[2]) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - A[0] - dx * q, zz - A[2] - dz * q); if (d < 12.6) { const y = lerp(A[1], B[1], q) + Math.sqrt((RAD + SKIN) ** 2 - d * d); if (best == null || y > best) best = y; } } return best; };
  ramp(z, l, hallAt(Y) + 111, lo); rail(z, l, lo, a - 1); trestle(z, l, lo + 2, a - 7, { foot });
  // the stop valves, one on each: their bonnets stand higher than a house on either side of the road, their wheels lie over it
  { const u = U.top - 78, r1 = P.rng(4); for (const [i, q] of [[0, 1], [1, -1]]) { const x = 19.4, c = l.at(u, q * x), yv = foot(c[0], c[2]) ?? 0; T.put(u, q * x, () => { const y0 = yv - T.m(u).y, H = 15 - y0, c1 = { col: i ? HUES.blue : tint(HUES.red, 0.8), surf: S.rust }; valve(z, y0, H, c1, i, q); void r1; }); l.claim(u, q * x, 10); } }
  // ---- where they meet: a dished head, forged in one piece, and a collar for each
  for (const [u, d, two] of [[a, -1, true], [b, 1, false]]) {
    const m = T.m(u), dish = (i, j) => { const an = i / 48 * P.TAU, t = j / 9, r = BIG * Math.cos(t * Q), f = 8.5 * Math.sin(t * Q), x = Math.sin(an) * r, y = Math.min(-AX + Math.cos(an) * r, -0.62 - f * 0.05); return [m.x + m.lx * x + m.fx * f * d, m.y + y, m.z + m.lz * x + m.fz * f * d]; };
    K.stretch(l.S(u)); P.sheet(K, 48, 9, dish, { mat: 'shell', col: (i, j) => tint(mix(TAR, HUES.coat, 0.22 + 0.16 * noise(i, j)), 0.9), uv: (i, j) => [i * 0.14, j * 0.2], flip: d > 0 });
    T.put(u, 0, () => { for (const x of two ? [13.6, -13.6] : [0]) for (const [r, y0, h] of [[15.6, 7.4, 1.4], [14.6, 9.6, 0.9]]) K.lathe('kit', [[r - 1, 0], [r, 0], [r, h], [13.8, h + 0.5]], 34, { x, y: -AX - 0.6, z: d * y0, rx: d * Q, col: tint(TAR, 1.4), surf: S.rust, cap: false }); });
  }
  // ---- the trunk
  for (const [u0, u1, n] of bays) { skin(T, u0, u1); const w = u1 - u0; for (const e of [0.25, 0.5, 0.75]) P.flange(V, u0 + e * w, { a0: 199, a1: 521, n: 30, r0: BIG - 0.05, r1: BIG + 0.26, w: 0.1, mat: 'cast', col: tint(TAR, 0.95), surf: S.rust });
    for (const [q, d] of [[1, -1], [-1, 1]]) if (Math.abs((u0 + u1) / 2 - mid) > HOT + 6) onRoad(z, l, d > 0 ? u0 + 3 : u1 - 3, q * 4.4, String(n).padStart(2, '0'), 1.7, d, { col: tint(HUES.milk, 0.9) });
    for (const q of [1, -1]) P.onWall(V, u0 + w * 0.5, q * 106, BIG + 0.02, () => { K.at(0, 0, 0, Math.PI, () => count(z, `SEG ${String(n).padStart(2, '0')}`, 5, { y: -2.5, z: 0.06, col: tint(HUES.milk, 0.8) })); }); }
  const ends = [...new Set(bays.flatMap(([u0, u1]) => [u0, u1]))]; for (const u of ends) { rings(z, L, u, { bare: pd.open.find(([o, n]) => u > o && u < o + n)?.[2] || 0 }); if (Math.abs(u - mid) > HOT) { strip(l, u, 14.0, 0.5, { y: -0.016, col: tint(COL.rust, 0.75) }); strip(l, u, 14.0, 0.09, { y: -0.012, col: hex(0x0c0b0a) }); } }
  // under the asphalt: the crown is cut flat and closed with plate; along its edge an angle holds the tar in
  for (const [u0, u1] of [[a, g0], [g1, b]]) { crown(z, L, u0, u1); P.moulding(T, u0, u1, () => [[6.92, -0.16], [-6.92, -0.16]], { step: 8, col: tint(COL.steel, 0.3), surf: S.rust }); P.moulding(T, u0, u1, () => [[-6.92, -0.16], [6.92, -0.16]], { step: 8, col: tint(COL.steel, 0.2), surf: S.rust }); }
  for (const q of [1, -1]) P.moulding(l, a, b, (u) => side(q, [[EDGE + 0.06, -0.14 - hump(u)], [EDGE + 0.05, 0.03], [EDGE - 0.2, 0.03]]), { step: 4, col: (j) => tint(COL.rust, 0.6 + 0.4 * noise(j, q)), surf: S.rust });
  // ---- saddles: every other bay stands on one, forty metres wide, on the bed of the lake
  bays.forEach(([u0, u1, n], i) => { if (i % 2) return; const u = (u0 + u1) / 2, g = l.ground(u, 0) - axis(u); V.put(u, 0, () => K.at(0, UP, 0, 0, () => { P.saddle(K, Math.min(g, -BIG - 1.5), { rad: BIG, w: 6, half: 21.5, col: tint(COL.concL, 0.86 + 0.1 * noise(n, 4)) }); for (const q of [1, -1]) { K.box('kit', 3.4, -g - 13, 7.4, { x: q * 21.6, y: g, col: tint(COL.conc, 0.9), taper: 0.86 }); } })); l.claim(u, 0, 26); });

  // ---- its rails. Nowhere the same for long, and in three places there is a landing with none
  const pick2 = ['tube', 'line', 'wire', 'tube', 'beam', 'wire', 'line', 'beam', 'wire', 'tube'], open = pd.open.map(([u, n, sd]) => [u, u + n, sd]);
  for (const q of [1, -1]) bays.forEach(([u0, u1, n], i) => { let cuts2 = [[u0 + 0.9, u1 - 0.9]]; for (const [o0, o1, sd] of open) if (sd === q) cuts2 = cuts2.flatMap(([p0, p1]) => [[p0, Math.min(p1, o0)], [Math.max(p0, o1), p1]].filter(([e, f]) => f - e > 1)); for (const [p0, p1] of [[g0 - HOT + 15, g1 + HOT - 15]]) cuts2 = cuts2.flatMap(([e, f]) => [[e, Math.min(f, p0)], [Math.max(e, p1), f]].filter(([s, t]) => t - s > 1)); for (const [e, f] of cuts2) edge(L, e, f, q, pick2[(i + (q > 0 ? 0 : 3)) % 10], i + (q > 0 ? 0 : 50)); void n; });
  for (const [u0, u1, q] of open) landing(z, L, u0, u1, q);
  return L;
}

// a gate valve for a pipe of twenty-seven metres, from the saddle on its crown up; H: up to the yoke's bridge
function valve(z, y0, H, c, i, q) {
  const K = z.k, D = { col: tint(COL.steel, 0.6), surf: S.rust }; K.box('kit', 15, 3.4, 11, { y: y0 - 2.4, ...D }); K.lathe('kit', [[7.4, 0], [7.4, 1.6], [6.0, 2.2], [5.6, H * 0.42], [7.0, H * 0.46], [7.0, H * 0.46 + 1.3], [6.6, H * 0.46 + 1.3], [6.6, H * 0.46 + 2.3], [3.4, H * 0.46 + 3.2], [2.3, H * 0.46 + 5]], 30, { y: y0, ...c }); for (let k = 0; k < 20; k++) { const a = k / 20 * P.TAU; K.cyl('kit', 0.34, 0.34, 3.3, 6, { x: Math.cos(a) * 6.8, y: y0 + H * 0.46 - 0.4, z: Math.sin(a) * 6.8 * 0.985, ...RST }); }
  for (let k = 0; k < 8; k++) { const a = k / 8 * P.TAU; K.beam([Math.cos(a) * 7.2, y0 + 1.4, Math.sin(a) * 7.2], [Math.cos(a) * 5.8, y0 + H * 0.40, Math.sin(a) * 5.8], 0.5, { ...c, t2: 0.9 }); }
  const ya = y0 + H * 0.46 + 2.2, yb = y0 + H; for (const s of [1, -1]) { K.beam([0, ya, s * 5.2], [0, yb, s * 3.0], 1.3, { ...c, t2: 0.9 }); K.beam([0, ya + 3.4, s * 4.4], [0, ya + 0.4, 0], 0.4, c); } K.box('kit', 2.4, 1.6, 8, { y: yb - 0.4, ...c }); K.lathe('kit', [[1.6, 0], [1.6, 1.4], [1.1, 1.6], [1.1, 2.4]], 16, { y: yb + 1.0, ...D }); K.cyl('kit', 0.52, 0.52, H * 0.54 + 15, 14, { y: ya - 1, ...STL }); // the spindle stands far out: the gate is up
  K.at(0, yb + 4.0, 0, 0.3 + i, () => P.wheel(K, 7.6, { n: 40, sp: 6, t: 0.42, col: HUES.red, dish: 1.2 }), -Q); K.at(-q * 6.75, y0 + H * 0.17, 0, -q * Q, () => { K.box('kit', 6.4, 3.4, 0.14, { y: 0, z: 0.3, col: hex(0x1d1b18), surf: S.paint }); P.sten(z, `STOP ${i + 1}`, 1.7, { y: 1.5, z: 0.4, col: HUES.milk }); P.sten(z, 'OPEN', 1.1, { y: 0.3, z: 0.4, col: HUES.warn }); }); K.at(q * 6.6, y0 + 0.6, 3.4, q * Q, () => P.ladder(K, H, { cage: 3 }));
}

// a landing: plate on brackets out to where the pipe is steep. It had a rail; the ends of it are still there
function landing(z, L, u0, u1, q) {
  const { T } = L, K = T.K, w = (u) => lerp(RAIL, 12.1, ss(0, 7, Math.min(u - u0, u1 - u))), o = { col: hex(0x5a4c40), surf: S.rust };
  P.moulding(T, u0, u1, (u) => side(q, [[w(u), -0.42], [w(u), -0.1], [EDGE + 0.06, -0.06]]), { step: 1.75, col: (j) => tint(COL.steel, 0.62 + 0.3 * noise(j * 0.7, q)), surf: S.rust }); P.moulding(T, u0 + 7, u1 - 7, (u) => side(q, [[w(u) + 0.01, -0.09], [w(u) - 0.42, -0.085]]), { step: 1.2, col: (j) => (j % 2 ? HUES.warn : hex(0x1b1916)), surf: S.paint });
  for (let u = u0 + 1; u < u1; u += 4) { K.stretch(T.S(u)); const x = w(u) - 0.3; K.beam(T.at(u, q * x, -0.35), T.at(u, q * (x + 0.6), skinY(x + 0.6) - 0.2), 0.22, o); K.beam(T.at(u, q * x, -0.35), T.at(u, q * 8.6, skinY(8.6) - 0.1), 0.16, o); }
  for (const [e0, e1] of [[u0, u0 + 7], [u1, u1 - 7]]) { let p = null; const c = { col: HUES.warn, surf: S.paint }; for (let i = 0; i <= 5; i++) { const u = lerp(e0, e1, i / 5), x = q * w(u), h = i === 5 ? 0.62 : 1.08; K.stretch(T.S(u)); K.beam(T.at(u, x, -0.3), T.at(u, x + (i === 5 ? q * 0.5 : 0), h), 0.13, c); if (p) for (const y of [1.06, 0.55]) K.beam(T.at(p[0], p[1], y), T.at(u, x + (i === 5 ? q * 0.5 : 0), i === 5 ? y - 0.45 : y), 0.1, { round: 6, ...c }); p = [u, x]; } }
}
void CON; void YEL; void GRT; void STL;
