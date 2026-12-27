import * as THREE from 'three';
import { S, COL } from '../kit.js';
import { mbuf } from './sporeKit.js';
import { BITS, BONE, HUE, TAU, clamp, mix, sst, mul, sheet } from './bitoKit.js';
import { line, across, wob, bony, loft } from './spineBase.js';
import { CUT, HOSE, STEEL, STAMP, glyph } from './spineMat.js';

// ---------------------------------------------------------------------------
// The body seen close: it was cast, turned, drilled and pinned together, and
// these are the tools that did it. All of them cut the surface at its creases,
// so an edge is an edge, and tell the material how near one is (chips).
//   shaft    a long part of any section along a line; its end may be sawn or broken
//   turned   a flange, collar, socket: a profile round +z
//   slab     a plate of any outline with holes in it
//   block    one vertebra as the works delivered it
//   post     a small bone that carries something
//   hose     ribbed, with clamps
//   stamp    stencilled letters; tag: a riveted plate with some on it; board: planks
// ---------------------------------------------------------------------------
const Q = Math.PI / 2;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); };
const IRON = { col: COL.rust, surf: S.rust }, FE = { col: COL.steel, surf: S.steel }, NUT = { col: [0.16, 0.145, 0.125], surf: S.steel }, fn = (v) => (typeof v === 'function' ? v : () => v);
export const TIN = [0.20, 0.215, 0.20], DARK = [0.075, 0.066, 0.056], INK = [0.045, 0.04, 0.036], CHALK = [0.62, 0.59, 0.52];

// sections, seen along the part: strips from crease to crease, across it (u) and deep (v), 1 = the half of it
const both = (s) => [...s, ...s.map((q) => q.map(([u, v]) => [u, -v]).reverse())];
export const RIB = [...both([[[-1, 0.07], [-0.62, 0.30], [-0.55, 0.62], [-0.72, 0.94]], [[-0.72, 0.94], [-0.45, 1.0], [0.35, 0.97], [0.62, 0.84]]]), [[-1, -0.07], [-1, 0.07]], [[0.62, 0.84], [1, 0.34], [1, -0.34], [0.62, -0.84]]]; // flat towards the hall, a keel and two flutes in it
export const LEG = both([[[-0.92, 0.64], [-0.70, 0.89]], [[-0.70, 0.89], [-0.40, 0.80], [0.40, 0.80], [0.70, 0.89]], [[0.70, 0.89], [0.92, 0.64]]]).concat([[[0.92, 0.64], [0.99, 0.28], [0.99, -0.28], [0.92, -0.64]], [[-0.92, 0.64], [-0.99, 0.28], [-0.99, -0.28], [-0.92, -0.64]]]); // a slab with its corners taken off and a hollow in both faces
export const TRI = [0, 1, 2].map((k) => [0, 0.5, 1].map((t) => { const a = (k + t) * TAU / 3 + 0.5, q = t === 0.5 ? 0.56 : 1; return [Math.cos(a) * q, Math.sin(a) * q]; })); // three edges, three hollows
export const BOX = [[[1, -0.8], [1, 0.8]], [[1, 0.8], [0.8, 1]], [[0.8, 1], [-0.8, 1]], [[-0.8, 1], [-1, 0.8]], [[-1, 0.8], [-1, -0.8]], [[-1, -0.8], [-0.8, -1]], [[-0.8, -1], [0.8, -1]], [[0.8, -1], [1, -0.8]]];
const order = (S0) => { const out = [S0[0]], left = S0.slice(1), eq = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6; while (left.length) { const e = out[out.length - 1].at(-1); let i = left.findIndex((s) => eq(s[0], e)), s; if (i >= 0) s = left[i]; else { i = left.findIndex((q) => eq(q.at(-1), e)); if (i < 0) throw new Error('a section with a gap'); s = left[i].slice().reverse(); } left.splice(i, 1); out.push(s); } return area(out) < 0 ? out.reverse().map((s) => s.slice().reverse()) : out; };
const area = (S0) => { let a = 0; for (const s of S0) for (let i = 1; i < s.length; i++) a += s[i - 1][0] * s[i][1] - s[i][0] * s[i - 1][1]; return a; };
const SECT = new Map(), ring = (s) => { let q = SECT.get(s); if (!q) SECT.set(s, q = order(s)); return q; };

// rr(t, u, v) -> half width, half depth. ts: where the rows are. ends: [start, end], each 0 open, 1 sawn off, 'cut' honeycomb.
// snap(u, v): how many metres of the last row are missing or left standing. w: how far in from a crease it chips
export function shaft(K, c, ax, rr, sect, { m = 8, ts = null, col = HUE.bone, kind = BONE, dirt = 0.25, w = 0.09, ends = [0, 0], snap = null, pitch = 0.11 } = {}) {
  const T = ts || Array.from({ length: m + 1 }, (_, j) => j / m), n = T.length - 1, SS = ring(sect), cf = fn(col), df = fn(dirt), rows = T.map((t) => [c(t), ...ax(t), unit(sub(c(Math.min(1, t + 0.01)), c(Math.max(0, t - 0.01))))]), Ls = [0]; for (let j = 1; j <= n; j++) Ls.push(Ls[j - 1] + len(sub(rows[j][0], rows[j - 1][0])));
  const F = dot(X(rows[0][1], rows[0][2]), rows[0][3]) < 0, at = ([u, v], j, k = 1, down = 0) => { const [o, U, V, D] = rows[j], [a, b] = rr(T[j], u, v), s = (snap && j === n ? snap(u, v) : 0) - down; return o.map((q, i) => q + U[i] * u * a * k + V[i] * v * b * k + D[i] * s); }, mid = n >> 1; let per = 0;
  for (const s of SS) { const g = s.length - 1, P0 = s.map((q) => at(q, mid)), d = [0]; for (let i = 1; i <= g; i++) d.push(d[i - 1] + len(sub(P0[i], P0[i - 1]))); const o = per; per += d[g]; const z = d.map((q, i) => (g === 1 ? 1 : 1 - Math.min(q, d[g] - q) / w)); // -k in the middle: the edge is as wide as w, whatever the mesh
    const hues = T.map((t, j) => s.map((q) => cf(t, Math.atan2(q[1], q[0]), at(q, j)[1]))); sheet(K, g, n, (i, j) => at(s[i], j), { col: (i, j) => hues[j][i], uv: (i, j) => [o + d[i], Ls[j]], surf: (i, j) => [kind, 0, g === 1 && d[1] > w ? 0.62 : z[i], df(T[j])], flip: F }); }
  for (const e of [0, 1]) if (ends[e]) face(K, SS.flatMap((s) => s.slice(0, -1)), e ? n : 0, at, rows, rr, T, { flip: e ? F : !F, cut: ends[e] === 'cut', pitch, col: cf(e, 0, 9), deep: ends[e] === 'cut' ? 0.05 : 0, rough: snap && e ? 0.2 : 0, kind });
  return Ls[n];
}
function face(K, ringPts, j, at, rows, rr, T, { flip, cut, pitch, col, deep, rough, kind }) { const n = ringPts.length, q = (i) => ringPts[i % n], sg = j ? 1 : -1, k = cut ? [1, 0.90, 0.86, 0] : [1, 0]; sheet(K, n, k.length - 1, (i, g) => at(q(i), j, k[g], sg * (g > 1 ? deep : 0) + (g === 2 ? rough * 0.35 * wob(i * 1.7, j) : 0)), { col: cut ? mul(HUE.milk, 0.95) : col, uv: (i, g) => { const [u, v] = q(i), [a, b] = rr(T[j], u, v); return [u * a * k[g] / (cut ? pitch : 1) + 40, v * b * k[g] / (cut ? pitch : 1) + 40]; }, surf: (i, g) => (cut ? [CUT, 0, g < 2 ? 1 : g === 2 ? 0.2 : -0.4, 0.25] : [kind, 0, g ? -1.5 : 1, 0.4]), flip }); }

// a profile [r, z] round +z, from its back along the outside to the front and in again. Cut where it turns a corner
export function turned(K, prof, { n = 24, a0 = 0, a1 = TAU, ox = 1, oy = 1, rad = null, col = HUE.bone, kind = BONE, dirt = 0.3, w = 0.07, pitch = 0.11 } = {}) {
  const N = prof.length, full = a1 - a0 > TAU - 0.01, dir = prof.slice(1).map((p, i) => { const a = p[0] - prof[i][0], b = p[1] - prof[i][1], l = Math.hypot(a, b) || 1; return [a / l, b / l, l]; }), turn = (j) => (j < 1 || j >= N - 1 ? 0 : dir[j - 1][0] * dir[j][1] - dir[j - 1][1] * dir[j][0]), crease = (j) => !j || j === N - 1 || Math.abs(turn(j)) > 0.42, cf = fn(col), df = fn(dirt); let s0 = 0;
  for (let a = 0; a < N - 1;) { let b = a + 1; while (!crease(b)) b++; const run = []; for (let j = a; j <= b; j++) run.push([...prof[j], j]); const sharp = [turn(a) > 0.42, turn(b) > 0.42]; if (run.length === 2 && sharp[0] && sharp[1] && dir[a][2] > w * 1.6) run.splice(1, 0, [(run[0][0] + run[1][0]) / 2, (run[0][1] + run[1][1]) / 2, a + 0.5]);
    const d = [0]; for (let j = 1; j < run.length; j++) d.push(d[j - 1] + Math.hypot(run[j][0] - run[j - 1][0], run[j][1] - run[j - 1][1])); const D = d.at(-1), z = d.map((q) => Math.max(sharp[0] ? 1 - q / w : -2, sharp[1] ? 1 - (D - q) / w : -2)), an = (i) => a0 + (a1 - a0) * (full ? i % n : i) / n, s1 = s0; s0 += D;
    sheet(K, n, run.length - 1, (i, j) => { const A = an(i), [q, zz] = run[j], k = rad ? rad(A, q, zz) : q; return [Math.cos(A) * k * ox, Math.sin(A) * k * oy, zz]; }, { col: (i, j) => cf(an(i), run[j][2], run[j][0], run[j][1]), uv: (i, j) => (kind === CUT ? [Math.cos(an(i)) * run[j][0] / pitch + 40, Math.sin(an(i)) * run[j][0] / pitch + 40] : [a0 + (a1 - a0) * i / n * run[0][0], s1 + d[j]]), surf: (i, j) => [kind, 0, z[j], df(an(i), run[j][2])], wrap: full }); a = b; }
}

const _p = new THREE.Vector3(), _n = new THREE.Vector3(), v2 = (a) => new THREE.Vector2(a[0], a[1]);
function put(K, b, p, nn, c, t, s) { _p.set(p[0], p[1], p[2]).applyMatrix4(K.M); _n.set(nn[0], nn[1], nn[2]).transformDirection(K.M); b.pos.push3(_p.x, _p.y, _p.z); b.nor.push3(_n.x, _n.y, _n.z); b.col.push3(c[0], c[1], c[2]); b.uv.push2(t[0], t[1]); b.surf.push4(s); K.verts++; }
// an outline in x and y (counter-clockwise), th thick round z = 0. holes: [x, y, r]. grain: which way the cracks run
export function slab(K, pts, th, { holes = [], col = HUE.bone, kind = BONE, dirt = 0.3, w = 0.08, back = true, grain = 1, k = 1, n = 9 } = {}) {
  const b = mbuf(K, 'poly'), N = pts.length, at = (i) => pts[(i + N) % N], inn = pts.map((p, i) => { const a = at(i - 1), c = at(i + 1), u = unit([p[0] - a[0], p[1] - a[1], 0]), v = unit([c[0] - p[0], c[1] - p[1], 0]), q = unit([-(u[1] + v[1]), u[0] + v[0], 0]), h = Math.max(0.5, -u[1] * q[0] + u[0] * q[1]); return [p[0] + q[0] * w / h, p[1] + q[1] * w / h]; }), z = th / 2, uv = (p) => (grain ? [p[0], p[1]] : [p[1], p[0]]), H = holes.map(([x, y, r]) => Array.from({ length: n }, (_, i) => { const a = -i / n * TAU; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }));
  const c0 = fn(col), shade = (p) => mul(c0(p[0], p[1]), k), tris = THREE.ShapeUtils.triangulateShape(inn.map(v2), H.map((h) => h.map(v2))), all = [...inn, ...H.flat()];
  for (const s of back ? [1, -1] : [1]) { const nn = [0, 0, s], P = (p, e) => put(K, b, [p[0], p[1], z * s], nn, shade(p), uv(p), [kind, 0, e, dirt]), T = (A, B, C) => { if (s > 0) { P(...A); P(...B); P(...C); } else { P(...A); P(...C); P(...B); } };
    for (let i = 0; i < N; i++) { const A = [at(i), 1], B = [at(i + 1), 1], C = [inn[(i + 1) % N], 0], D = [inn[i], 0]; T(A, B, C); T(A, C, D); } for (const [i, j, q] of tris) T([all[i], i < N ? 0 : 0.35], [all[j], j < N ? 0 : 0.35], [all[q], q < N ? 0 : 0.35]); }
  const wall = (p, q, e, c) => { const nn = unit([q[1] - p[1], p[0] - q[0], 0]), l = Math.hypot(q[0] - p[0], q[1] - p[1]), E = (a, zz, u) => put(K, b, [a[0], a[1], zz], nn, c, [zz, u], [kind, 0, e, dirt]); E(p, z, 0); E(p, -z, 0); E(q, -z, l); E(p, z, 0); E(q, -z, l); E(q, z, l); };
  for (let i = 0; i < N; i++) wall(at(i), at(i + 1), th > w * 3 ? 0.5 : 0.8, mul(shade(at(i)), 0.92)); for (const h of H) for (let i = 0; i < n; i++) wall(h[i], h[(i + 1) % n], 0, mul(DARK, 0.8));
}
const nut = (K, s, o) => { K.lathe('kit', [[s * 0.58, 0], [s * 0.54, s * 0.55]], 6, o); const p = (i) => [Math.cos(i * TAU / 6) * s * 0.54, s * 0.55, Math.sin(i * TAU / 6) * s * 0.54]; K.at(o.x || 0, o.y || 0, o.z || 0, o.ry || 0, () => { K.quad('kit', p(3), p(2), p(1), p(0), o.col, o.surf); K.quad('kit', p(0), p(5), p(4), p(3), o.col, o.surf); }); };
export const pin = (K, x, y, z, r, l) => K.at(x, y, z - l / 2, 0, () => { K.lathe('kit', [[r, 0], [r, l], [r * 0.7, l + r * 0.25], [0, l + r * 0.25]], 8, FE); }, Q);
export const bolts = (K, n, R, z, s, { a0 = 0, a1 = TAU, ox = 1, oy = 1, ...o } = {}) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + 0.5) / n; K.at(Math.cos(a) * R * ox, Math.sin(a) * R * oy, z, 0, () => nut(K, s, { ry: i * 1.9, ...NUT, ...o }), Q); } };
// a frame at p that looks along d with its +z
export const along = (K, p, d, f, rz = 0) => { const q = unit(d); K.at(p[0], p[1], p[2], Math.atan2(q[0], q[2]), f, -Math.asin(clamp(q[1], -1, 1)), rz); };

export function stamp(K, text, h, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, col = INK, gap = 0.72, arc = 0 } = {}) { // arc: radius of the ring it runs round, clockwise from the top
  const b = mbuf(K, 'poly'), w = h * 0.74, n = text.length, one = (ch) => { const q = [[-w / 2, -h / 2, 0, 0], [w / 2, -h / 2, 1, 0], [w / 2, h / 2, 1, 1], [-w / 2, h / 2, 0, 1]].map(([a, c, u, v]) => [[a, c, 0], glyph(ch, u, v)]); for (const i of [0, 1, 2, 0, 2, 3]) put(K, b, q[i][0], [0, 0, 1], col, q[i][1], [STAMP, 0, 0, 0.1]); };
  K.at(x, y, z, ry, () => { [...text].forEach((ch, i) => { if (ch === ' ') return; const o = (i - (n - 1) / 2) * gap * h; if (arc) { const a = o / arc; K.at(Math.sin(a) * arc, Math.cos(a) * arc, 0, 0, () => one(ch), 0, -a); } else K.at(o, 0, 0, 0, () => one(ch)); }); }, rx, rz);
}
const clip = (w, h, q) => [[-w + q, -h], [w - q, -h], [w, -h + q], [w, h - q], [w - q, h], [-w + q, h], [-w, h - q], [-w, -h + q]].map(([a, b]) => [a / 2, b / 2]);
export function tag(K, lines, w, h, { col = TIN, ink = CHALK, th = 0.03, s = 0.055, ...at } = {}) { const { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0 } = at, L = [].concat(lines), g = h * 0.8 / L.length, q = Math.min(g * 0.86, w * 0.9 / Math.max(...L.map((t) => t.length)) / 0.72); K.at(x, y, z, ry, () => { slab(K, clip(w, h, Math.min(w, h) * 0.24), th, { kind: STEEL, col, back: false, w: 0.05, dirt: 0.3 }); for (const a of [-1, 1]) for (const b of [-1, 1]) K.at(a * (w / 2 - s * 1.5), b * (h / 2 - s * 1.3), th / 2, 0, () => K.box('kit', s, s * 0.6, s, IRON), Q); L.forEach((t, i) => stamp(K, t, q, { y: (L.length - 1) * g / 2 - i * g, z: th / 2 + 0.012, col: ink })); }, rx, rz); }
// what people paint: planks and whatever was in the tin
export function board(T, lines, w, h, { x = 0, y = 0, z = 0, ry = 0, rz = 0, col = [0.36, 0.31, 0.255], ink = [0.86, 0.80, 0.64], posts = 0, size = 1 } = {}) { const { K, r } = T, L = [].concat(lines), g = h * 0.86 / L.length; K.at(x, y, z, ry, () => { const n = Math.max(1, Math.round(h / 0.2)); for (let i = 0; i < n; i++) K.box('planks', w * (1 + 0.05 * wob(i * 3.7, w * 9)), h / n - 0.012, 0.035, { y: (i / n - 0.5) * h, z: 0.004 * (i % 2), rz: 0.02 * wob(i * 5.1, w), col: mul(col, 0.8 + 0.4 * r()) }); L.forEach((t, i) => stamp(K, t, Math.min(g * 0.9, w * 0.94 / t.length / 0.72) * size, { y: (L.length - 1) * g / 2 - i * g, z: 0.036, col: ink })); if (posts) for (const s of [-1, 1]) K.beam([s * w * 0.4, -posts, -0.05], [s * w * 0.4 * 0.98, h / 2 + 0.08, -0.05], 0.07, { col: COL.woodD, surf: S.wood }); }, 0, rz); }

// a small bone from A to B that holds something up: three edges, a collar turned on each end
export function post(K, A, B, w, col, { ends = [0, 1], thin = 0.62 } = {}) { const c = (t) => A.map((v, i) => mix(v, B[i], t)), d = Math.abs(B[1] - A[1]) > Math.hypot(B[0] - A[0], B[2] - A[2]) ? [0, 0, 1] : [0, 1, 0], l = len(sub(B, A)), e = Math.min(0.2, w * 1.6 / l); return shaft(K, c, across(c, d), (t) => { const k = w * (t < e || t > 1 - e ? 1.25 : thin + (1 - thin) * Math.pow(Math.abs(t * 2 - 1), 2)); return [k, k]; }, TRI, { ts: [0, e, e + 0.02, 0.5, 1 - e - 0.02, 1 - e, 1], col, ends, w: w * 0.3, dirt: 0.35 }); }

// a hose through points: [m] rows, clamps at those t. rib: how far from one rib to the next
export function hose(K, pts, w, { n = 12, m = 16, col = [0.17, 0.15, 0.125], clamps = [], rib = 0.125, up = [0, 1, 0.01], band = 0.12, k = 1.06 } = {}) {
  const c = Array.isArray(pts) ? line(pts) : pts; let L = 0, q = c(0); for (let i = 1; i <= 16; i++) { const p = c(i / 16); L += len(sub(p, q)); q = p; } loft(K, c, across(c, up), () => [w, w], { n, m, col, surf: [HOSE, 0, 0, 0.3], len: L * 0.125 / rib, tiles: Math.max(1, w * TAU * 0.125 / rib) });
  for (const t of clamps) along(K, c(t), sub(c(Math.min(1, t + 0.01)), c(Math.max(0, t - 0.01))), () => { turned(K, [[w, -band], [w * k + 0.02, -band], [w * k + 0.02, band], [w, band]], { n: Math.max(n, 12), kind: STEEL, col: TIN, w: 0.03, dirt: 0.6 }); K.box('kit', w * 0.10 + 0.05, w * 0.08 + 0.06, band * 1.2, { x: w * 0.5, y: w * 0.92, rz: -0.5, ...NUT }); }); return c;
}

// one vertebra as it was delivered: a turned body between two flanges, the yoke the cord ran through, a fin
// with an eye. a: half its height; z along the cord; the front face is towards +z
export function block(K, r, a, { long = 1.85, lit = 0.12, hue = HUE.cool, tea = 0.5, fin = 1, n = 33, no = '', lugs = [1, -1] } = {}) {
  const h = long * a / 2, col = bony(r, { tea }), sd = r() * 40, c = (an, j) => mul(col(j * 0.13 + sd, an, 9), 1), web = (an, q, z) => q * (Math.abs(z) < h * 0.62 ? 1 + 0.06 * Math.max(0, Math.cos(an * Math.round(n / 3))) : 1);
  turned(K, [[0.90, -1], [1, -1], [1, -0.80], [0.80, -0.60], [0.72, -0.1], [0.73, 0.15], [0.83, 0.58], [1, 0.78], [1, 0.97], [0.965, 1], [0.86, 1], [0.84, 0.91]].map(([q, z]) => [q * a, z * h]), { n, rad: web, col: c, w: 0.06 * a + 0.02, dirt: (an) => 0.16 + 0.4 * sst(0.1, -0.7, Math.sin(an)) });
  K.at(0, 0, h * 0.91, 0, () => sheet(K, 16, 1, (i, j) => { const A = (i % 16) / 16 * TAU, q = j ? 0 : 0.85 * a; return [Math.cos(A) * q, Math.sin(A) * q, 0]; }, { col: hue, uv: (i, j) => { const A = (i % 16) / 16 * TAU, q = j ? 0 : 0.85 * a; return [Math.cos(A) * q * 1.3 + 40, Math.sin(A) * q * 1.3 + 40]; }, surf: [BITS, lit, 0, 0.5], wrap: true })); bolts(K, a > 1 ? 16 : 6, a * 0.925, h, a * 0.055 + 0.01, { a0: 0.1, a1: TAU + 0.1 });
  const hole = Array.from({ length: 1 }, () => [0, a * 1.10, a * 0.36]); // the yoke
  K.at(0, 0, -h * 0.22, 0, () => slab(K, [[-0.80, 0.42], [0.80, 0.42], [0.76, 0.80], [0.66, 1.32], [0.34, 1.70], [-0.34, 1.70], [-0.66, 1.32], [-0.76, 0.80]].map(([x, y]) => [x * a, y * a]), a * 0.40, { holes: hole, n: 10, col: (x, y) => mul(col(0.4 + y * 0.05, x, 9), 0.98), w: 0.07 * a + 0.02 }));
  if (fin) { K.at(0, 0, 0, Q, () => slab(K, [[-0.05, 1.62], [0.52, 1.62], [0.72, 1.9], [0.98 + 0.25 * fin, 1.72 + 0.72 * fin], [1.0 + 0.25 * fin, 1.95 + 0.72 * fin], [0.72 + 0.2 * fin, 2.02 + 0.72 * fin], [0.28, 1.98 + 0.3 * fin]].map(([x, y]) => [(x - 0.1) * a, y * a]), a * 0.15, { holes: [[(0.78 + 0.22 * fin) * a, (1.86 + 0.72 * fin) * a, a * 0.055]], n: 6, col: (x, y) => col(0.2 + y * 0.04, x, 9), w: 0.05 * a + 0.02 })); }
  for (const s of lugs) K.at(s * a * 0.70, a * 0.50, h * 0.1, 0, () => { for (const z of [-0.13, 0.13]) K.at(0, 0, z * a, 0, () => slab(K, (s > 0 ? [[0, -0.2], [0.42, -0.10], [0.52, 0.04], [0.42, 0.18], [0, 0.26]] : [[0, 0.26], [-0.42, 0.18], [-0.52, 0.04], [-0.42, -0.10], [0, -0.2]]).map(([x, y]) => [x * a, y * a]), a * 0.09, { col: (x, y) => col(0.6 + y * 0.1, x, 9), w: 0.04 * a + 0.01, grain: 0 })); pin(K, s * 0.37 * a, 0.04 * a, 0, a * 0.055, a * 0.46); });
  if (no) K.at(0, 0, h * 0.30, 0, () => { for (const s of [-1, 1]) K.at(s * a * 0.70, a * 0.62, 0, s * 0.9, () => tag(K, no, a * 0.5, a * 0.17, { z: a * 0.12 })); });
  return h;
}
