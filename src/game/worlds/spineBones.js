import * as THREE from 'three';
import { S, COL } from '../kit.js';
import { vnoise } from '../terrain.js';
import { mbuf } from './sporeKit.js';
import * as P from './bitoKit.js';

// ---------------------------------------------------------------------------
// The body along THE LONG BACK, piece by piece. Everything is a loft: a line,
// two directions across it and how far the skin stands out in each. Drawn in
// the kit's current frame, y up, z along the spine.
//   vertebra  one bone of the tail, with its two faces full of squares
//   arch      one ring of the back, wide enough for a road
//   rib       sixty metres of it
//   tendon    a bundle through points; it may end in a plug
//   film      what was between the ribs
//   hand      as thick as a door, or small enough to hold a post
// ---------------------------------------------------------------------------
export const { SHELL, SINEW, BITS, FILM, BONE, FLOW, HUE, TAU, clamp, mix, sst, mul, mixc, R, sheet } = P;
export { vn, wob, line, cap, bony, loft, across, boxy } from './spineBase.js';
import { vn, wob, line, cap, bony, loft, across, boxy, V, X, dot, unit } from './spineBase.js';
import { shaft, turned, tag, RIB, LEG, BOX, TIN } from './spineCast.js';
import { STEEL, HIDE } from './spineMat.js';

// a round face looking along +z (or -z): squares inside, a lip of polymer round it
export function face(K, r, rad, { lit = 0.12, hue = HUE.cool, n = 22, sq = 1, sgn = 1, dish = 0.08, oval = 1 } = {}) {
  const f = (i, q, z) => { const a = (i % n) / n * TAU; return [Math.cos(a) * rad * q, Math.sin(a) * rad * q * sq, z * sgn]; }, prof = [[1, -0.02], [0.99, 0.05], [0.9, 0.055], [0.86, -0.01]].map(([q, z]) => [q, z * rad]); void oval;
  sheet(K, n, 3, (i, j) => f(i, ...prof[j]), { col: mul(HUE.milk, 0.9), uv: (i, j) => [i / n * rad * TAU, j * 0.3], surf: [SHELL, 0, 0.1, 0.55], wrap: true, flip: sgn < 0 });
  sheet(K, n, 3, (i, j) => f(i, 0.86 * (1 - j / 3), -0.01 * rad - dish * rad * (1 - Math.pow(1 - j / 3, 2))), { col: hue, uv: (i, j) => { const p = f(i, 0.86 * (1 - j / 3), 0); return [p[0] + 40, p[1] + 40]; }, surf: [BITS, lit, 0, 0.5], wrap: true, flip: sgn < 0 });
}

// part of a sphere, or all of it. th0..th1 down from the top, ph0..ph1 round it; q metres of picture for a metre of skin
export function ball(K, rad, { nu = 32, nv = 16, th0 = 0, th1 = Math.PI, ph0 = 0, ph1 = TAU, col = HUE.cool, surf = [BITS, 0.1, 0, 0.4], q = 1, inside = false, rough = 0, sd = 3, skip = null } = {}) { const full = ph1 - ph0 > TAU - 0.01; sheet(K, nu, nv, (i, j) => { const th = mix(th0, th1, j / nv), ph = mix(ph0, ph1, (full ? i % nu : i) / nu), k = rad * (1 + rough * wob(Math.cos(ph) * Math.sin(th) * 4 + sd, Math.sin(ph) * Math.sin(th) * 4 + Math.cos(th) * 5)); return [Math.cos(ph) * Math.sin(th) * k, Math.cos(th) * k, Math.sin(ph) * Math.sin(th) * k]; }, { col, uv: (i, j) => [i / nu * (ph1 - ph0) * rad * q, mix(th0, th1, j / nv) * rad * q], surf, wrap: full, flip: inside, skip }); }

// ---- the tail -----------------------------------------------------------------------
// a: half the height of its body. Origin in the middle of that body.
export function vertebra(K, r, a, { lod = 0, spine = 1.5, wing = 1.35, wingL = wing, wingR = wing, lit = 0.1, hue = HUE.cool, tea = 0.5, foot = null, long = 1.75 } = {}) {
  const N = [26, 16, 10, 7][lod], M = [12, 8, 5, 4][lod], col = bony(r, { tea, foot }), sd = r() * 50, L = long * a, up = [0, 1, 0], sx = [1, 0, 0], sz = [0, 0, 1], rough = (t, an, k) => 1 + k * 2 * wob(t * 6 + sd, an * 1.3 + sd);
  loft(K, (t) => [0, 0, (t - 0.5) * L], () => [sx, up], (t, an) => { const e = Math.abs(t * 2 - 1), q = a * (0.72 + 0.28 * Math.pow(e, 2.6)) * (e > 0.985 ? 0.96 : 1) * rough(t, an, 0.05); return [q * 1.06, q * (Math.sin(an) < 0 ? 0.92 : 1)]; }, { n: N, m: M, col });
  for (const s of [1, -1]) K.at(0, 0, s * L / 2, 0, () => face(K, r, a * 0.97, { lit, hue, sgn: s, n: [24, 14, 12, 8][lod] }));
  // the ring the cord went through, and what stands on it
  const rx = a * 0.62, ry = a * 1.62, ring = (t) => { const p = Math.PI * t; return [Math.cos(p) * rx * 1.04, a * 0.55 + (ry - a * 0.55) * Math.pow(Math.sin(p), 0.7), -a * 0.1]; };
  loft(K, ring, across(ring, sz), (t, an) => { const q = Math.sin(t * Math.PI); return [a * 0.17 * rough(t, an, 0.12), a * (0.62 - 0.18 * q) * rough(t, an, 0.1)]; }, { n: [12, 8, 8, 5][lod], m: [14, 8, 8, 5][lod], col });
  const sp = (t) => [0, ry + a * (0.05 + spine * t), -a * (0.12 + 0.75 * t * t * spine)]; loft(K, sp, across(sp, sz), (t, an) => { const k = cap(Math.max(t, 0.03), 0.03) * (1 - 0.45 * t + 0.28 * sst(0.82, 0.95, t)); const b = boxy(an, 2.6); return [a * 0.15 * k * b * rough(t, an, 0.12), a * 0.52 * k * b * (1 - 0.25 * t) * rough(t, an, 0.12)]; }, { n: [12, 8, 8, 5][lod], m: [12, 12, 6, 4][lod], col });
  for (const s of [1, -1]) {
    const wing = s > 0 ? wingL : wingR; const w = (t) => [s * a * (0.72 + wing * t), a * (0.42 + 0.2 * Math.sin(t * 2.4) - 0.1 * t), -a * 0.35 * t * t]; loft(K, w, across(w, up), (t, an) => { const k = cap(Math.max(t, 0.04), 0.04) * boxy(an, 2.6) * (1 - 0.5 * t + 0.3 * sst(0.76, 0.94, t)); return [a * 0.34 * k * rough(t, an, 0.1), a * 0.2 * k * rough(t, an, 0.12)]; }, { n: [11, 7, 7, 5][lod], m: [10, 10, 5, 4][lod], col }); if (lod > 2) continue;
    if (wing < 0.4) K.at(s * a * (0.72 + wing), a * (0.42 + 0.2 * Math.sin(wing * 2.4) - 0.1 * wing), -a * 0.35 * wing * wing, s * Math.PI / 2, () => face(K, r, a * 0.24, { lit: 0, n: 10, dish: 0.02 })); // sawn off by whoever laid the road
    const j = (t) => [s * a * (0.42 + 0.06 * t), a * (1.05 + 0.5 * t), a * (0.4 + 0.75 * t)]; loft(K, j, across(j, sx), (t, an) => { const k = cap(Math.max(t, 0.1), 0.16) * (0.9 + 0.35 * t); return [a * 0.13 * k, a * 0.24 * k * rough(t, an, 0.08)]; }, { n: 8, m: lod ? 5 : 8, col });
  }
}

// ---- the back -------------------------------------------------------------------------
// A ring over the road: x across, y = 0 the road, z the way on. X: middle of its
// legs, H: middle of its crown.
export function ringLine(XX, H, y0 = -7) { return (t) => { const p = Math.PI * t, c = Math.cos(p), s = Math.sin(p); return [XX * Math.sign(c) * Math.pow(Math.abs(c), 0.62), y0 + (H - y0) * Math.pow(Math.max(0, s), 0.62), 0]; }; }
export function arch(K, r, { X: XX = 16, H = 17, th = 2.0, dz = 5, spine = 17, wing = 15, lean = 0.55, lit = 0.25, hue = HUE.cool, tea = 0.4, lod = 0, broken = 0, sides = [1, -1], no = '' } = {}) { // no: its number, on a plate on one leg for those who come and on the other for those who go back
  const sd = r() * 60, col = bony(r, { tea, foot: 0 }), z = [0, 0, 1], up = [0, 1, 0], c = ringLine(XX, H), ax = across(c, z), rough = (t, a, k) => 1 + k * 2 * wob(t * 11 + sd, a * 1.2 + sd), n = lod ? 14 : 22, m = lod ? 20 : 36, pick = (a) => 0.5 + 0.5 * Math.cos(a * 2); // 1 on the flat sides, 0 on the edges
  const rr = (t, a) => { const e = Math.abs(t * 2 - 1), leg = sst(0.60, 1, e), crown = sst(0.5, 0, e), b = boxy(a), lip = Math.exp(-Math.pow((Math.abs(Math.sin(a)) - 0.86) / 0.1, 2)); return [th * b * (0.78 + 0.75 * leg * leg + 0.4 * crown + 0.22 * lip) * rough(t, a, 0.13), dz * b * (0.70 + 0.34 * leg + 0.3 * crown * pick(a + 1.57) + 0.1 * Math.sin(t * 17 + sd)) * rough(t, a * 0.6, 0.16)]; };
  const cut = (t) => { const e = Math.abs(t * 2 - 1), leg = sst(0.60, 1, e), crown = sst(0.5, 0, e), q = 1 + 0.10 * wob(t * 9 + sd, 2.3); return [th * (0.80 + 0.75 * leg * leg + 0.4 * crown) * q, dz * (0.70 + 0.34 * leg + 0.15 * crown + 0.08 * Math.sin(t * 17 + sd)) * q]; }, tAt = (y) => Math.asin(Math.pow((y + 7) / (H + 7), 1 / 0.62)) / Math.PI;
  if (!broken) { shaft(K, c, ax, cut, LEG, { m: lod ? 16 : 28, col, w: 0.34, dirt: (t) => 0.10 + 0.6 * sst(tAt(5), tAt(0), Math.min(t, 1 - t)) }); if (no) for (const e of [0, 1]) { // where a leg was set on its foot: a steel band and two pins
      const t0 = e ? 1 - tAt(6.6) : tAt(6.6), d = tAt(7.25) - tAt(6.6), [A, B] = cut(t0), p = c(t0), s = Math.sign(p[0]); shaft(K, c, ax, (t) => { const [u, v] = cut(t); return [u + 0.07, v * 0.90 + 0.05]; }, BOX, { ts: [t0 - d, t0 + d], kind: STEEL, col: TIN, ends: [1, 1], w: 0.10, dirt: 0.8 }); for (const f of [1, -1]) for (const q of [-0.45, 0.45]) K.lathe('kit', [[0.34, 0], [0.34, 0.16], [0.02, 0.2]], 6, { x: p[0] + q * A, y: p[1], z: f * (B * 0.90 + 0.04), rx: f * Math.PI / 2, col: COL.steel, surf: S.steel });
      const y = 3.3, q = c(e ? 1 - tAt(y) : tAt(y)), f = s, [, b] = cut(tAt(y)); tag(K, no, 2.1, 0.95, { x: q[0] - s * 0.35, y, z: f * (b * 0.89 + 0.06), ry: f > 0 ? 0 : Math.PI, th: 0.06, s: 0.13 }); } } else { // the shell has come away in plates, as thick as a hand is long, and under it are the squares it was all made of
    const at = (i, j) => { const t = j / m, a = i / n * TAU, [o, [u, v], [x, y]] = [c(t), ax(t), rr(t, a)], X2 = Math.cos(a) * x, Y2 = Math.sin(a) * y; return [o[0] + u[0] * X2 + v[0] * Y2, o[1] + u[1] * X2 + v[1] * Y2, o[2] + u[2] * X2 + v[2] * Y2]; };
    skin(K, () => 1, n, m, at, { col: (i, j) => col(j / m, i / n * TAU, at(i, j)[1]), uv: (i, j) => [i / n * 14, j / m * 52], surf: [BONE, 0, 0, 0.3], thick: 0.34, hold: (i, j) => !j || j === m, gone: (i, j) => { const a = i / n * TAU, t = j / m, e = Math.abs(t * 2 - 1); return broken - 0.78 * vnoise(Math.cos(a) * 1.3 + t * 11 + sd, Math.sin(a) * 1.3 + t * 7) - 0.22 * vnoise(Math.cos(a) * 4 + t * 30, Math.sin(a) * 4 + sd) - 0.3 * sst(0.8, 1, e); } });
    loft(K, c, ax, (t, a) => rr(t, a).map((v) => v - 0.42), { n, m, col: mul(hue, 0.8), surf: [BITS, 0.07, 0, 0.45], len: 52, tiles: 14 }); }
  // squares let into the under side, where the cord ran past
  const A = 0.30, B = 0.70, nu = 3, nv = lod ? 10 : 20, W = dz * 0.95, under = (i, j) => { const t = A + (B - A) * j / nv, o = c(t), [u] = ax(t), s = dot(u, up) < 0 ? 1 : -1, a = s > 0 ? 0 : Math.PI, d = broken ? Math.max(rr(t, a)[0], rr(t, a + 0.3)[0], rr(t, a - 0.3)[0]) + 0.1 : cut(t)[0] * 0.99 + 0.08; return [o[0] + u[0] * s * d, o[1] + u[1] * s * d, (i / nu - 0.5) * W]; };
  if (lit > 0) { const p = under(0, nv >> 1), q = under(1, nv >> 1), s = under(0, (nv >> 1) + 1); sheet(K, nu, nv, under, { col: hue, uv: (i, j) => [(i / nu) * W + 20, j / nv * 20], surf: [BITS, lit, 0, 0.35], flip: X(V(q, p), V(s, p))[1] > 0 }); }
  // the blade on top: this is what stands against the sky
  if (spine) { const q = (t) => [0, H + th * 0.4 + spine * t, -spine * lean * t * (0.35 + 0.65 * t)]; shaft(K, q, across(q, z), (t) => { const top = sst(0.82, 0.97, t), k = 1 + 0.12 * wob(t * 7 + sd, 5); return [th * 0.62 * k * (1 - 0.45 * t + 0.5 * top), dz * k * (0.86 - 0.36 * t + 0.14 * top)]; }, RIB, { m: lod ? 5 : 9, col, w: 0.25, dirt: 0.3, ends: [0, 1] }); }
  for (const s of sides) {
    const w = (t) => [s * (XX * 0.86 + wing * t), H * 0.62 + 4.2 * Math.sin(t * 1.9) - 1.2 * t, -wing * 0.35 * t * t]; shaft(K, w, across(w, up), (t) => { const top = sst(0.80, 0.92, t), k = 1 + 0.10 * wob(t * 8 + sd, s); return [dz * 0.70 * k * (1 - 0.5 * t + 0.2 * top), th * 0.76 * k * (1 - 0.42 * t + 0.24 * top)]; }, LEG, { m: lod ? 5 : 8, col, w: 0.25, dirt: 0.3, ends: [0, 1] });
    // the pins one ring was coupled to the next with. The next has let go long ago
    for (const f of [1, -1]) K.at(s * (XX * 0.74), H * 0.81, f * dz * 0.45, f > 0 ? 0 : Math.PI, () => turned(K, [[1.75, -0.6], [1.75, 0.9], [1.25, 1.1], [1.2, 3.0], [1.5, 3.12], [1.5, 3.9], [1.15, 4.0], [1.0, 3.6], [0.02, 3.5]], { n: lod ? 9 : 14, col: (an, j2) => col(j2 * 0.1, an, 9), w: 0.18, dirt: (an) => 0.2 + 0.5 * sst(0, -0.8, Math.sin(an)) }));
  }
}
// the bodies of the back lie under the road; what is seen is their flanks
export function drum(K, r, { a = 17, L = 26, y = -13, tea = 0.6, lod = 0 } = {}) { const col = bony(r, { tea, k: 0.9 }), sd = r() * 40; loft(K, (t) => [0, y, (t - 0.5) * L], () => [[1, 0, 0], [0, 1, 0]], (t, an) => { const e = Math.abs(t * 2 - 1), q = a * (0.84 + 0.16 * Math.pow(e, 3)) * (e > 0.97 ? 0.95 : 1) * (1 + 0.07 * wob(t * 7 + sd, an * 2)); return [q, q * 0.72]; }, { n: lod ? 16 : 26, m: lod ? 6 : 10, col }); }

// ---- the hall ----------------------------------------------------------------------------
// one rib from the ridge down to the ground on side s; the line it follows is
// what everything hung on it asks for
export const ribLine = (s, { W = 40, H = 61, lean = 13, foot = 35, dip = -6 } = {}) => line([[s * 2.5, H - 3, 0], [s * 12, H + 1.5, -lean * 0.08], [s * W * 0.72, H * 0.9, -lean * 0.25], [s * W * 0.97, H * 0.62, -lean * 0.52], [s * W, H * 0.34, -lean * 0.76], [s * (W * 0.6 + foot * 0.4), H * 0.12, -lean * 0.93], [s * foot, dip, -lean]]);
export function rib(K, r, c, { ru = 1.25, rv = 3.1, lod = 0, tea = 0.45, snap = 1 } = {}) {
  const sd = r() * 70, col = bony(r, { tea, foot: 1 }), cc = (t) => c(t * snap), inn = -Math.sign(cc(0.5)[0]) || 1; // snap: how much of it is left
  shaft(K, cc, across(cc, [0, 0, inn]), (t) => { const q = t * snap, k = (0.92 + 0.35 * sst(0.1, 0.45, q) - 0.35 * sst(0.7, 1, q) + 0.45 * sst(0.06, 0, q)) * (1 + 0.10 * wob(q * 12 + sd, 1.4)); return [ru * k * 1.05, rv * k]; }, RIB, { m: lod ? 12 : 22, col, w: 0.30, dirt: (t) => 0.12 + 0.6 * sst(0.86, 1, t * snap), ends: [0, snap < 1 ? 'cut' : 0], pitch: 0.42, snap: snap < 1 ? (u, v) => 2.0 * v + 3.2 * wob(u * 2.1 + sd, v * 2.6) : null });
}

// ---- tendons --------------------------------------------------------------------------------
export function tendon(K, r, pts, w, { n = 11, step = 5, hue = null, wet = 0.45, dirt = 0.25, twist = 2.5, taper = 0, close = false, k = 1 } = {}) {
  const c = Array.isArray(pts) ? line(pts) : pts, sd = r() * 50; let L = 0, q = c(0); for (let i = 1; i <= 12; i++) { const p = c(i / 12); L += Math.hypot(...V(p, q)); q = p; }
  const a0 = hue || HUE.sinew, dark = mixc(HUE.muscle, HUE.liver, 0.4), m = Math.max(3, Math.round(L / step));
  P.tube(K, c, (t, a) => w * (1 + 0.09 * Math.cos(a * 3 + t * twist * 3 + sd) + 0.05 * Math.cos(a * 7 - t * twist * 5) + 0.16 * wob(t * L * 0.10 + sd, a)) * (1 - taper * t) * (close ? cap(clamp(t, 0.02, 0.98), 0.05) : 1), { n, m, len: L, tiles: Math.max(1, Math.round(w * 6)), col: (t, a) => { const g = 0.5 + 0.5 * Math.cos(a * 3 + t * twist * 3 + sd); return mul(mixc(a0, dark, 0.22 + 0.55 * sst(0.35, 0.95, 1 - g) * (0.5 + 0.7 * vnoise(t * L * 0.08 + sd, 3))), k * (0.78 + 0.35 * vnoise(t * L * 0.2, sd))); }, surf: [SINEW, 0, wet, dirt] }); return c;
}
// fibres end in a plug: a cup of polymer with squares in its bottom. Looks along +z
export function plug(K, r, w, { lit = 0.35, hue = HUE.cool, l = 1.6 } = {}) { loft(K, (t) => [0, 0, t * w * l], () => [[1, 0, 0], [0, 1, 0]], (t) => { const q = w * (1.02 + 0.22 * sst(0.2, 0.5, t) - 0.03 * (t > 0.97)); return [q, q]; }, { n: 12, m: 5, col: mul(HUE.milk, 0.8), surf: [SHELL, 0, 0.2, 0.5] }); K.at(0, 0, w * l, 0, () => face(K, r, w * 1.2, { lit, hue, n: 12, dish: 0.12 })); }
// where one let go: strands that hang
export function fray(K, r, w, l, { n = 9, dir = [0, -1, 0], hue = HUE.sinew } = {}) { for (let i = 0; i < n; i++) { const a = r() * TAU, q = w * Math.sqrt(r()) * 0.8, k = R(r, 0.35, 1) * l, x = Math.cos(a) * q, z = Math.sin(a) * q, o = R(r, 0.3, 1.2), c = line([[x, 0, z], [x * 1.3 + dir[0] * k * 0.4, dir[1] * k * 0.4, z * 1.3 + dir[2] * k * 0.4], [x * (1.4 + o) + dir[0] * k, dir[1] * k, z * (1.4 + o) + dir[2] * k]]), s = w * R(r, 0.09, 0.22); P.tube(K, c, (t) => s * (1 - 0.75 * t), { n: 5, m: 5, len: k, tiles: 1, col: mul(mixc(hue, HUE.muscle, r() * 0.8), R(r, 0.6, 1)), surf: [SINEW, 0, 0.3, 0.4] }); } }

// ---- skin with holes, and film --------------------------------------------------------------------
// Both sides of P(i, j), i to nu and j to nv, in between too. Where gone(i, j) > 0 there is a hole: its edge
// follows the hole and not the mesh, and threads of what was there hang from it
const _w = new THREE.Vector3();
// +1 if dP/di x dP/dj looks away from the axis of a closed piece, -1 if towards it
const vertOut = (P, nu, nv) => { const j = nv >> 1, p = P(0, j), o = P(nu / 2, j), n = X(V(P(0.3, j), P(nu - 0.3, j)), V(P(0, j + 0.3), P(0, j - 0.3))); return dot(n, V(p, o)) > 0 ? 1 : -1; };
export function skin(K, r, nu, nv, P, { col, uv, surf, gone, threads = 0.35, drop = 2.4, hold = null, thick = 0, one = false }) { // one: seen from the side it faces only
  const b = mbuf(K, 'poly'), at = (i, j) => { const q = P(i, j); _w.set(q[0], q[1], q[2]).applyMatrix4(K.M); return [_w.x, _w.y, _w.z]; }, memo = new Map(), e = 0.3;
  const vert = (i, j) => { const k = i * 4096 + j; let v = memo.get(k); if (v) return v; const i0 = Math.max(0, i - e), i1 = Math.min(nu, i + e), j0 = Math.max(0, j - e), j1 = Math.min(nv, j + e); v = { i, j, g: gone(i, j), p: at(i, j), n: unit(X(V(at(i1, j), at(i0, j)), V(at(i, j1), at(i, j0)))), c: col(i, j), t: uv(i, j) }; memo.set(k, v); return v; };
  const w2 = nu * 4 + 1, held = hold && new Uint8Array(w2 * (nv * 4 + 1)); let live = true; const up = thick ? vertOut(P, nu, nv) : 1; // hold(i, j): where something has hold of it. A piece that hangs on nothing has fallen off long ago
  if (held) { const solid = (a, b2) => gone(a / 4, b2 / 4) <= 0, todo = [], see = (a, b2) => { if (a < 0 || b2 < 0 || a > nu * 4 || b2 > nv * 4 || held[b2 * w2 + a]) return; if (!solid(a, b2)) { held[b2 * w2 + a] = 2; return; } held[b2 * w2 + a] = 1; todo.push(a, b2); }; for (let b2 = 0; b2 <= nv * 4; b2++) for (let a = 0; a <= nu * 4; a++) if (hold(a / 4, b2 / 4)) see(a, b2); while (todo.length) { const b2 = todo.pop(), a = todo.pop(); see(a + 1, b2); see(a - 1, b2); see(a, b2 + 1); see(a, b2 - 1); } }
  const put = (v, f) => { b.pos.push3(v.p[0], v.p[1], v.p[2]); b.nor.push3(v.n[0] * f, v.n[1] * f, v.n[2] * f); b.col.push3(v.c[0], v.c[1], v.c[2]); b.uv.push2(v.t[0], v.t[1]); b.surf.push4(surf); K.verts++; }, tri = (A, B, C) => { if (!live) return; put(A, 1); put(B, 1); put(C, 1); if (one) return; put(A, -1); put(C, -1); put(B, -1); };
  const cell = (i, j, h) => { const c = [vert(i, j), vert(i + h, j), vert(i + h, j + h), vert(i, j + h)], out = c.filter((v) => v.g > 0).length; if (out === 4) return; live = !held || c.some((v) => v.g <= 0 && held[Math.round(v.j * 4) * w2 + Math.round(v.i * 4)] === 1); if (!out) { tri(c[0], c[1], c[2]); tri(c[0], c[2], c[3]); return; } if (h > 0.4) { h /= 2; cell(i, j, h); cell(i + h, j, h); cell(i, j + h, h); cell(i + h, j + h, h); return; }
    const q = [], rim = []; for (let k = 0; k < 4; k++) { const A = c[k], B = c[(k + 1) % 4]; if (A.g <= 0) q.push(A); if (A.g > 0 !== B.g > 0) { const t = A.g / (A.g - B.g), v = vert(mix(A.i, B.i, t), mix(A.j, B.j, t)); q.push(v); rim.push(v); } } for (let k = 2; k < q.length; k++) tri(q[0], q[k - 1], q[k]);
    if (thick && rim.length === 2) { const [A, B] = rim, dn = (v) => ({ ...v, p: v.p.map((q2, k) => q2 - v.n[k] * thick * up), c: mul(v.c, 0.8) }), C = dn(A), D = dn(B); tri(A, B, D); tri(A, D, C); }
    if (rim.length === 2 && r() < threads) { const [A, B] = rim, w = Math.min(1, 0.16 / (Math.hypot(...V(A.p, B.p)) || 1)), l = drop * (0.2 + r() * r()), C = { ...A, p: A.p.map((v, k) => mix(v, B.p[k], w)) }, D = { ...A, p: [A.p[0], A.p[1] - l, A.p[2]], c: mul(A.c, 0.7) }; tri(A, C, D); } };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) cell(i, j, 1);
}
// between two lines a(t) and b(t), torn: hole(u, t) in 0..1 says how much of it is gone
export function film(K, r, a, b, { nu = 9, nv = 14, sag = 2, hole = () => 0, hue = null, k = 1, from = 0.08, to = 0.95, dirt = 0.4 } = {}) {
  const sd = r() * 60, tone = hue || mixc(HUE.tea, HUE.flesh, 0.35), at = (i, j) => { const t = from + (to - from) * j / nv, p = a(t), q = b(t), u = i / nu, s = Math.sin(u * Math.PI) * sag * (0.6 + 0.9 * vnoise(j * 0.5 + sd, i * 0.4)); return [mix(p[0], q[0], u) * (1 - s * 0.012), mix(p[1], q[1], u) - s * 0.55, mix(p[2], q[2], u)]; };
  skin(K, r, nu, nv, at, { gone: (i, j) => hole(i / nu, j / nv) - 0.72 * vnoise(i * 0.55 + sd, j * 0.42 + sd) - 0.28 * vnoise(i * 1.7 + sd, j * 1.5) + 0.02, col: (i, j) => mul(mixc(tone, HUE.liver, 0.5 * vnoise(i * 0.4 + sd, j * 0.5)), k * (0.85 + 0.6 * vnoise(i + sd, j))), uv: (i, j) => [i * 1.1, j * 1.5], surf: [HIDE, 0, 0, dirt], drop: sag, hold: (i) => i === 0 || i === nu });
}

// ---- hands -----------------------------------------------------------------------------------------
// closed round a post that stands on y (radius q). s: size, 1 = as long as an arm
export function grip(K, r, { q = 0.09, s = 1, y = 0.62, hue = null, arm = 0.9, right = 1 } = {}) {
  const tone = hue || mixc(HUE.milk, HUE.flesh, 0.35 + 0.4 * r()), col = (t, a) => mul(mixc(tone, HUE.liver, 0.25 * sst(0.4, 0, t) + 0.12 * Math.sin(a * 3)), 0.8 + 0.2 * r()), sf = [SHELL, 0, 0.12, 0.55], w = 0.105 * s, B = q + w * 0.42;
  const wrist = line([[R(r, -0.1, 0.1) * s, y - arm * s, -B - 0.24 * s], [0, y - 0.34 * s, -B - 0.17 * s], [0, y - 0.05 * s, -B - 0.05 * s], [0, y + 0.13 * s, -B - 0.02 * s]]); loft(K, wrist, across(wrist, [1, 0, 0]), (t) => { const k = 0.8 + 0.35 * sst(0.75, 0.2, t) - 0.22 * Math.exp(-Math.pow((t - 0.62) / 0.12, 2)); return [w * (0.62 * k + 0.1), w * (0.72 * k + 0.9 * sst(0.62, 0.85, t))].map((v) => v * (t > 0.97 ? 0.75 : 1)); }, { n: 9, m: 9, col, surf: sf });
  for (let i = 0; i < 4; i++) { const yy = y + (0.17 - i * 0.092) * s, rad = B + 0.01 * s, a0 = -2.5 * right, l = [4.1, 4.5, 4.3, 3.6][i] * right, c = (t) => { const a = a0 + l * t - Math.PI / 2 + (right > 0 ? 0 : Math.PI) * 0; const k = rad * (1 + 0.25 * Math.pow(1 - t, 3)); return [Math.cos(a) * k, yy - 0.02 * s * t, Math.sin(a) * k]; }; P.tube(K, c, (t) => w * 0.40 * Math.max(0.02, cap(t, 0.1)) * (1 + 0.16 * Math.exp(-Math.pow((t - 0.42) / 0.07, 2)) + 0.12 * Math.exp(-Math.pow((t - 0.72) / 0.06, 2))), { n: 6, m: 9, len: 0.4, tiles: 1, col, surf: sf }); }
  const th = line([[-0.35 * w * right, y - 0.02 * s, -B - 0.05 * s], [-B * 1.15 * right, y + 0.12 * s, -B * 0.4], [-B * 0.75 * right, y + 0.24 * s, B * 0.75], [B * 0.1 * right, y + 0.27 * s, B * 1.05]]); P.tube(K, th, (t) => w * 0.5 * Math.max(0.02, cap(t, 0.13)) * (1 - 0.15 * t), { n: 6, m: 8, len: 0.4, tiles: 1, col, surf: sf });
}
