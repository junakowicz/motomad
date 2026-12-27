import { fbm } from '../terrain.js';

// ---------------------------------------------------------------------------
// The lie of the land on FIRST DRAFT. The works print this country in layers of
// STEP metres, so its shape is a table: at a place along the road, how high the
// first cut beside it stands, how the slope goes on behind, and whether the
// layers show. draft.js hands dig() to the terrain; draftTerrace.js cuts the
// same shape into real steps on top of it.
//
// Places are metres from a mark, sides are seen from Tomorrow, so the land is
// the same land whichever way it is ridden.
// ---------------------------------------------------------------------------
export const STEP = 1.5;
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// [mark, metres after it, left, right, layers show, reach, own]
//   a side: [d0, d1, a, b, c]: a metres up between d0 and d1 behind the fence,
//   b more by 115 m, c more between 165 and 250 m
//   reach: where the layers end; own: 1 this table, 0 the ordinary hills
const FLAT = [3, 14, 0, 0, 0], KEYS = [
  ['', 0, [3, 14, 0, 3, 0], [3, 14, 0, 2, 0], 0, 130, 1],
  ['layers', -70, [3, 14, 0, 4, 0], [3, 14, 0, 4, 0], 0, 130, 1],
  ['layers', 10, [4.8, 12, -3, 0, 0], [0.4, 5, 4, 22, 0], 1, 175, 1],
  ['layers', 110, [4.8, 17, -9, -9, 0], [0.4, 7, 9, 34, 0], 1, 185, 1],
  ['layers', 330, [4.8, 17, -10, -10, 0], [0.4, 7, 9, 36, 0], 1, 185, 1],
  ['cut', -120, [4.8, 12, -4, 14, 0], [0.4, 7, 5, 26, 0], 1, 180, 1],
  ['cut', -40, [0.4, 6, 8, 22, 0], [0.4, 6, 10, 22, 0], 1, 175, 1],
  ['cut', 12, [0.4, 9, 16.5, 14, 0], [0.4, 9, 18, 14, 0], 1, 170, 1],
  ['cut', 245, [0.4, 9, 18, 12, 0], [0.4, 9, 16.5, 12, 0], 1, 170, 1],
  ['cut', 295, [0.4, 8, 6, 24, 0], [0.4, 8, 4.5, 24, 0], 1, 175, 1],
  ['printer', -60, [0.4, 5, 3.2, 14, 14], [0.4, 5, 3.2, 14, 14], 1, 260, 1],
  ['printer', 70, [0.4, 4, 3.2, 0, 30], [0.4, 4, 3.2, 0, 30], 1, 290, 1],
  ['gantry', -26, [0.4, 4, 4.7, 0, 34], [0.4, 4, 4.7, 0, 34], 1, 290, 1],
  ['gantry', 6, [0.6, 5, 0, 0, 32], [0.6, 5, 0, 0, 32], 1, 290, 1],
  ['supports', -60, [4.8, 9, 0, 0, 14], [4.8, 9, 0, 0, 14], 0.4, 260, 1],
  ['supports', 40, [4.7, 9.5, -7, 0, 0], [4.7, 9.5, -7, 0, 0], 0, 200, 1],
  ['mistake', -80, [4.7, 9.5, -7, 0, 0], [4.7, 9.5, -7, 0, 0], 0, 200, 1],
  ['mistake', 10, [3, 14, 0, 5, 0], [3, 14, 0, 6, 0], 1, 180, 1],
  ['brA', -110, [3, 14, 0, 6, 0], [3, 14, 0, 6, 0], 1, 180, 1],
  ['brA', -40, [3, 14, 0, 6, 0], [3, 14, 0, 6, 0], 0, 180, 0],
  ['brB', 40, [3, 14, 0, 6, 0], [3, 14, 0, 6, 0], 0, 180, 0],
  ['brB', 110, [3, 14, 0, 4, 0], [3, 48, 0, 9, 0], 1, 180, 1],
  ['blank', -160, [3, 14, 0, 3, 0], [3, 48, 0, 8, 0], 1, 180, 1],
  ['blank', -20, FLAT, FLAT, 0, 330, 1],
  // the hill the gorge runs through comes in from the left, and meets the road where the plate ends
  ['scrap', -440, [200, 300, 0, 0, 0], FLAT, 0, 330, 1],
  ['scrap', -330, [165, 262, 12, 0, 0], FLAT, 0.01, 330, 1],
  ['scrap', -270, [135, 222, 24, 0, 0], FLAT, 1, 310, 1],
  ['scrap', -150, [62, 140, 25, 0, 0], FLAT, 1, 260, 1],
  ['scrap', -50, [6, 62, 25, 2, 0], [0.4, 8, 6, 2, 0], 1, 200, 1],
  ['scrap', 30, [7, 17, 22, 6, 0], [7, 17, 22, 6, 0], 1, 150, 1],
  ['ribs', -120, [9, 21, 24, 6, 0], [9, 21, 24, 6, 0], 1, 150, 1],
  ['ribs', 0, [12, 40, 9, 8, 0], [12, 40, 9, 8, 0], 1, 170, 1],
  ['ribs', 130, [16, 60, 3, 5, 0], [16, 60, 3, 5, 0], 0, 170, 1],
  ['end', 0, [16, 60, 1, 5, 0], [16, 60, 1, 5, 0], 0, 170, 0.6],
];

// the table worked out for every metre of the road, once a race
function survey(T) {
  const t = T.t, L = t.length, N = t.N, dir = t.def.zones[0].from < 0.5 ? 1 : -1, m = (k) => (k === 'end' ? 1 : k ? t.def.marks[k] : 0) * L;
  const rows = KEYS.map(([k, d, l, r, lay, reach, own]) => ({ s: m(k) + d, v: [...l, ...r, lay, reach, own] })), W = rows[0].v.length, a = new Float32Array(N * W); let k = 0;
  for (let n = 0; n < N; n++) { const S = n * t.ds; while (k < rows.length - 2 && rows[k + 1].s < S) k++; const p = rows[k], q = rows[k + 1], f = sst(p.s, q.s, S), i = dir > 0 ? n : N - 1 - n; for (let j = 0; j < W; j++) a[i * W + j] = lerp(p.v[j], q.v[j], f); }
  return { a, W, dir };
}

export const lie = (T) => (T.lie ||= survey(T));
// the shape itself, before it is cut into layers; o takes how far the layers show
export function shape(h, x, z, q, T, o, back = 0) {
  const G = lie(T), S = T.t.samples, dd = q.d - T.t.wallDist, s = S[q.i], a0 = (x - s.x) * s.tx + (z - s.z) * s.tz, i1 = Math.min(S.length - 1, Math.max(0, q.i + (a0 >= 0 ? 1 : -1))), p = S[i1], a1 = (x - p.x) * p.tx + (z - p.z) * p.tz, f = a0 * a1 < 0 ? a0 / (a0 - a1) : 0; // between two samples, or the outside of a bend comes out in facets
  const e = q.side * G.dir > 0 ? 0 : 5, k = q.i * G.W, k1 = i1 * G.W, v = (n) => G.a[k + n] + (G.a[k1 + n] - G.a[k + n]) * f, reach = v(11), d0 = v(e), d1 = v(e + 1), A = v(e + 2);
  o.lay = v(10); o.reach = reach; o.a = A; o.d0 = d0; if (dd <= 0) return h;
  const n = fbm(x / 130 + 31, z / 130 - 7, 3), w = (fbm(x / 26 + 5, z / 26, 2) - 0.5) * 5 * sst(1.5, 9, dd), dn = dd + w;
  let H = lerp(s.y + (p.y - s.y) * f - 0.32, q.base - 0.6, sst(14, 95, dd)); H += A * sst(d0, d1, A > 0 ? dn - back : dd) + v(e + 3) * sst(d1, 115, dd - back) * (0.35 + 1.25 * n) + v(e + 4) * sst(162, 240, dd) * (0.6 + 0.8 * n);
  H = lerp(h, H, v(12) * (1 - sst(reach, reach + 90, dd))); const far = sst(30, 80, dd); return T.lieRaw || !far ? H : lerp(H, soft(T, x, z), far);
}
// Halfway between two parts of the road the table changes from one to the other
// in a single step. Further off the shape is therefore read from a coarse map of
// itself, smoothed; the map is filled in as it is asked for.
const CELL = 24, keep = {};
function soft(T, x, z) {
  const M = (T.lieMap ||= new Map()), u = x / CELL, w = z / CELL, i = Math.round(u), j = Math.round(w), fu = u - i, fw = w - j, wt = (f) => [0.5 * (0.5 - f) * (0.5 - f), 0.75 - f * f, 0.5 * (0.5 + f) * (0.5 + f)], A = wt(fu), B = wt(fw); let H = 0;
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const p = i + a - 1, r = j + b - 1, key = p * 10000 + r; let v = M.get(key); if (v === undefined) { Object.assign(keep, T._q); T.lieRaw = true; v = T.heightQ(p * CELL, r * CELL, T.query(p * CELL, r * CELL)); T.lieRaw = false; Object.assign(T._q, keep); M.set(key, v); } H += v * A[a] * B[b]; }
  return H;
}

const O = { lay: 0, reach: 0, a: 0, d0: 0 }, RAW = { ...O };
// While the ground is being poured it stays one layer lower than the shape, so
// that it never comes through the steps; anybody who asks later gets the steps.
export function dig(h, x, z, q, T) {
  const dd = q.d - T.t.wallDist; if (dd <= 0) return h; if (T.lieRaw) return shape(h, x, z, q, T, RAW); let H = shape(h, x, z, q, T, O); if (O.lay < 0.02) return H; const near = O.a > 0.6 ? sst(O.d0 - 0.4, O.d0 + 0.8, dd) : 0, k = O.lay * Math.max(near, sst(4.5, 8, dd)) * (1 - sst(O.reach - 22, O.reach - 6, dd));
  if (T.printed) return k > 0.6 ? Math.floor(H / STEP) * STEP : H; if (near) H = Math.min(H, shape(h, x, z, q, T, O, 8)); return H - k * STEP * (1 + sst(9, 18, dd));
}
