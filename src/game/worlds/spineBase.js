import * as THREE from 'three';
import { fbm, vnoise } from '../terrain.js';
import { BONE, HUE, TAU, clamp, mul, mixc, sst, sheet } from './bitoKit.js';

// ---------------------------------------------------------------------------
// What every part of THE LONG BACK begins with: a line, two directions across
// it, and a loft along it. spineBones.js grows with these, spineCast.js cuts.
// ---------------------------------------------------------------------------
export const vn = vnoise, wob = (x, y) => vnoise(x, y) - 0.5;
export const V = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const line = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), v = new THREE.Vector3(); return (t) => { c.getPoint(clamp(t, 0, 1), v); return [v.x, v.y, v.z]; }; };
export const cap = (t, k) => (t < k ? Math.sqrt(1 - Math.pow(1 - t / k, 2)) : t > 1 - k ? Math.sqrt(Math.max(0, 1 - Math.pow((t - 1 + k) / k, 2))) : 1); // both ends rounded over k of the length

// bone as it weathers: tea and old teeth, darker where the ground splashes up
export const bony = (r, { k = 1, tea = 0.5, foot = null } = {}) => { const sd = r() * 90, a = mixc(HUE.bone, HUE.tea, tea * (0.5 + 0.5 * r())), b = mul(mixc(HUE.tea, HUE.liver, 0.35), 0.75); return (t, an = 0, y = 0) => { const n = fbm(t * 5 + sd, an * 0.7 + sd, 2); let c = mixc(a, b, sst(0.45, 0.8, n) * 0.55); c = mul(c, k * (0.84 + 0.3 * vnoise(t * 19 + sd, an * 2.1))); return foot === null ? c : mul(c, 0.55 + 0.45 * sst(foot - 1.5, foot + 5, y)); }; };

// c(t) -> middle, ax(t) -> [u, v] across it, rr(t, a) -> [along u, along v]
export function loft(K, c, ax, rr, { n = 14, m = 10, col = HUE.bone, surf = [BONE, 0, 0, 0.26], len = 0, tiles = 0, skip = null, inside = false } = {}) {
  let L = len, q = c(0), rm = 0; if (!L) for (let i = 1; i <= 8; i++) { const p = c(i / 8); L += Math.hypot(...V(p, q)); q = p; } for (const t of [0.3, 0.5, 0.7]) { const [a, b] = rr(t, 0.8); rm += (a + b) / 6; } const T = tiles || Math.max(0.2, rm * TAU);
  const [u5, v5] = ax(0.5), F = dot(X(u5, v5), V(c(0.55), c(0.45))) < 0 !== inside, rows = Array.from({ length: m + 1 }, (_, j) => [c(j / m), ...ax(j / m)]);
  const pt = (i, j) => { const a = (i % n) / n * TAU, [o, u, v] = rows[j], [ru, rv] = rr(j / m, a), x = Math.cos(a) * ru, y = Math.sin(a) * rv; return [o[0] + u[0] * x + v[0] * y, o[1] + u[1] * x + v[1] * y, o[2] + u[2] * x + v[2] * y]; };
  sheet(K, n, m, pt, { col: typeof col === 'function' ? (i, j) => col(j / m, (i % n) / n * TAU, pt(i, j)[1]) : col, uv: (i, j) => [i / n * T, j / m * L], surf: typeof surf === 'function' ? (i, j) => surf(j / m, (i % n) / n * TAU) : surf, wrap: true, flip: F, skip });
}
// directions across a line that never flip over: v is given, u is square to it
export const across = (c, v) => (t) => { const d = unit(V(c(Math.min(1, t + 0.02)), c(Math.max(0, t - 0.02)))), w = unit(V(v, mul(d, dot(v, d)))); return [X(d, w), w]; };

// a slab rather than a sausage: how far out a rounded box of power p goes at a
export const boxy = (a, p = 3.2) => Math.pow(Math.pow(Math.abs(Math.cos(a)), p) + Math.pow(Math.abs(Math.sin(a)), p), -1 / p);
