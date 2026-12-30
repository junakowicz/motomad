import { CLS } from './finish.js';
import { graded, of, rgb, mul, clamp, vec, TAU } from './bitoCast.js';
import { fan, skin, strip } from './bitoComb.js';

// ---------------------------------------------------------------------------
// What the curves of VERSION TEN are made of (bitoTen.js, bitoFork.js):
//   soft()   straight lines with the corners between them rounded
//   net()    a surface from a function, with the light on it worked out from its corners
//   sweep()  a limb from its sections
// ---------------------------------------------------------------------------
export const LOT = 0.45, GUN = of(CLS.TILE, rgb(0x484b4f), 0.41, { m: 0.58 }), sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const spow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);

export const soft = (P, r) => { // the mean over r to each side
  const A = [0]; for (let i = 1; i < P.length; i++) A.push(A[i - 1] + ((P[i][1] + P[i - 1][1]) / 2) * (P[i][0] - P[i - 1][0]));
  const I = (x) => { let i = 0; while (i < P.length - 2 && x > P[i + 1][0]) i++; const [a, u] = P[i], [b, v] = P[i + 1], d = x - a; return A[i] + u * d + ((v - u) / (b - a)) * d * d * 0.5; }; return (x) => (I(x + r) - I(x - r)) / (2 * r);
};
export const roll = (t, n) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(1 - Math.pow(1 - t, n), 1 / n)), bow = (k, n) => 1 - Math.pow(Math.cos((k * Math.PI) / 2), 2 / n); // over an edge, square enough to be sheet; and even steps round it

// ---- skins and limbs -------------------------------------------------------------------
// P(i, j): a point, i 0..nu, j 0..nv; from(p): what it looks away from; seam: the edges of the net that meet their own reflection at x = 0. o: skin()'s
export function net(T, nu, nv, P, from, f, { ring = false, seam = '', c = f.c, x = 0, uv = null, n: given = null, ...o } = {}) {
  const w = nv + 1, Q = Array.from({ length: (nu + 1) * w }, (_, k) => P(Math.floor(k / w), k % w)), at = (i, j) => { let m = 1; if (ring) j = (j + nv) % nv; if (j < 0) { if (!seam.includes('a')) return null; j = -j; m = -1; } if (j > nv) { if (!seam.includes('b')) return null; j = 2 * nv - j; m = -1; } if (i < 0) return null; if (i > nu) { if (!seam.includes('e')) return null; i = 2 * nu - i; m = -1; } const q = Q[i * w + j]; return [q[0] * m, q[1], q[2]]; };
  const nor = (i, j) => { const p = Q[i * w + j]; let n = [0, 0, 0]; for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const u = at(i + a, j), v = at(i, j + b); if (!u || !v) continue; const k = vec.cross(vec.sub(u, p), vec.sub(v, p)), l = vec.len(k); if (l > 1e-10) n = vec.add(n, k, (a * b) / l); } n = vec.unit(n); if (Math.abs(p[0]) < 1e-5 && seam) n = vec.unit(Math.hypot(n[1], n[2]) > 1e-4 ? [0, n[1], n[2]] : vec.sub(p, from(p))); return vec.dot(n, vec.sub(p, from(p))) < 0 ? n.map((v) => -v) : n; };
  return skin(T, nu, nv, (i, j) => { const p = Q[i * w + j], n = given?.(i, j) || nor(i, j), F = typeof f === 'function' ? f(p, i, j) : f; return { p, n, f: F, c: typeof c === 'function' ? c(p, i, j) : c || F.c, x: typeof x === 'function' ? x(i, j, p) : x, uv: uv && uv(p, i, j) }; }, F0(f), { lot: LOT, ring, ...o });
}
const F0 = (f) => (typeof f === 'function' ? GUN : f);
// loops: sections of the same number of points; smooth: how many steps from one to the next
export function sweep(T, loops, f, { smooth = 3, caps = [true, true], x = 0, c = f.c, lot = LOT, tol = 0.0004, bend = 0.0040 } = {}) {
  const m = loops[0].length, S = graded() ? 1 : smooth, L = []; const at = (i) => loops[clamp(i, 0, loops.length - 1)];
  for (let i = 0; i + 1 < loops.length; i++) for (let k = 0; k < S; k++) { const t = k / S, a = t * t, b = a * t; L.push(loops[i].map((_, j) => [0, 1, 2].map((h) => { const p = at(i)[j][h], q = at(i + 1)[j][h], u = (q - at(i - 1)[j][h]) / 2, v = (at(i + 2)[j][h] - p) / 2; return (2 * b - 3 * a + 1) * p + (b - 2 * a + t) * u + (3 * a - 2 * b) * q + (b - a) * v; }))); } L.push(loops[loops.length - 1]);
  const mids = L.map((l) => vec.lerp([0, 0, 0], l.reduce((s, p) => vec.add(s, p), [0, 0, 0]), 1 / m)); let row = 0; net(T, L.length - 1, m, (i, j) => { row = i; return L[i][j % m]; }, (p) => { let b = mids[0], d = 9; for (const q of mids) { const e = vec.len(vec.sub(p, q)); if (e < d) { d = e; b = q; } } return b; }, f, { ring: true, x, c, lot, tol, bend }); void row;
  for (const [on, i, k] of [[caps[0], 0, 1], [caps[1], L.length - 1, L.length - 2]]) if (on) { const n = vec.unit(vec.sub(mids[i], mids[k])); fan(T, L[i].map((p) => T.v(...p, ...n, typeof c === 'function' ? c(p) : c, f, 0.5, lot))); }
}
// an oval with square shoulders: its middle, two axes with their lengths, how many corners, how square
export const oval = (o, a, ra, b, rb, n = 12, e = 0.72) => Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * TAU; return vec.add(vec.add(o, a, spow(Math.cos(t), e) * ra), b, spow(Math.sin(t), e) * rb); });
// the thin edge of a sheet: pts along it, their light; in: which way the sheet goes on behind it
export const hem = (T, pts, ns, f, { t = 0.0030, back = null, c = f.c } = {}) => { if (graded()) return; const a = pts.map((p, i) => T.v(...p, ...vec.unit(ns[i]), c, f, 0.97, LOT)), b = pts.map((p, i) => T.v(...vec.add(p, ns[i], -t), ...vec.unit(vec.add(ns[i], back ? back(p) : [0, 0, 0], -1)), mul(c, 0.7), f, 0.75, LOT)); strip(T, a, b); };
// a flat band along a line that lies on a plane
export const band = (T, P, n, w, f, c = f.c) => { const L = P.map((p, i) => { const d = vec.unit(vec.sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])), u = vec.unit(vec.cross(n, d)); return [1, -1].map((s) => T.v(...vec.add(p, u, (s * w) / 2), ...n, c, f)); }); strip(T, L.map((l) => l[0]), L.map((l) => l[1])); };
