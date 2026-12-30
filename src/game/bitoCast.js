import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { turn, place, loft as loft0, sheet as sheet0 } from './mold.js';
import { CLS } from './finish.js';
import { now as lvl } from './detail.js';

// ---------------------------------------------------------------------------
// The workshop below Mothercap: what its machines (bitoBikes.js) are put together
// from. Frames are poured in one piece, everything that turns, slides or is
// clamped is metal, and what pulls is an artificial muscle: fibre in a braided
// sleeve, crimped into a ferrule at each end, on a pin.
//   field()     limbs that run into each other like a casting does
//   Lump        a heap of corners: cast() a field, plate(), pipe(), bolts, bearings,
//               discs, chains, muscles. It goes into a Mold like any other part
//   poly()      teaches the material of one machine its wear, its cells and its
//               milky panels, and moves corners by itself (aMove): no draw call more
// Same metres and axes as mold.js: +z forward, x left, y up.
// ---------------------------------------------------------------------------
export const TAU = Math.PI * 2, HP = Math.PI / 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const _c = new THREE.Color(), V3 = (a) => new THREE.Vector3(...a);
export const rgb = (h) => { _c.set(h); return [_c.r, _c.g, _c.b]; }, mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const mulv = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const vec = { sub, add, len, unit, dot, cross, lerp };

// ---- two builds of everything: the one you own, and a light one for those who ride ahead of you and for slow machines.
// The light one has the same outline and the same finishes; what goes is what only a hand would find
let light = false; export const grade = (on) => { light = !!on; }, graded = () => light;
const few = (n, k = 0.6, least = 3) => (light ? Math.max(least, Math.round(n * k)) : n);
export const loft = (S, { seg = 16, sub = 3, ...o } = {}) => loft0(S, { ...o, seg: few(seg, 0.55, 8), sub: few(sub, 0.5, 1) }), sheet = (fn, a, b) => sheet0(fn, few(a, 0.5), few(b, 0.5));
// a box with broken edges in 44 triangles: faces flat, the light rolls over the edges
export function rbox(w, h, d, b = 0.012, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (light) return place(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); b = Math.min(b, w * 0.45, h * 0.45, d * 0.45); const H = [w / 2, h / 2, d / 2], P = [], N = [], I = [], at = (c, a) => c * 3 + a, sg = (c, a) => ((c >> a) & 1 ? 1 : -1);
  for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) { P.push(sg(c, k) * (k === a ? H[k] : H[k] - b)); N.push(k === a ? sg(c, k) : 0); }
  const tri = (i, j, k) => { const u = [0, 1, 2].map((q) => P[j * 3 + q] - P[i * 3 + q]), v = [0, 1, 2].map((q) => P[k * 3 + q] - P[i * 3 + q]), n = cross(u, v); if (n[0] * (P[i * 3] + P[j * 3] + P[k * 3]) + n[1] * (P[i * 3 + 1] + P[j * 3 + 1] + P[k * 3 + 1]) + n[2] * (P[i * 3 + 2] + P[j * 3 + 2] + P[k * 3 + 2]) < 0) I.push(i, k, j); else I.push(i, j, k); };
  for (let a = 0; a < 3; a++) { const u = 1 << ((a + 1) % 3), v = 1 << ((a + 2) % 3); for (const s of [0, 1 << a]) { tri(at(s, a), at(s | u, a), at(s | u | v, a)); tri(at(s, a), at(s | u | v, a), at(s | v, a)); } for (let c = 0; c < 8; c++) if (!((c >> a) & 1)) { const e = c | (1 << a), p = (a + 1) % 3, q = (a + 2) % 3; tri(at(c, p), at(e, p), at(e, q)); tri(at(c, p), at(e, q), at(c, q)); } }
  for (let c = 0; c < 8; c++) tri(at(c, 0), at(c, 1), at(c, 2)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return place(g, x, y, z, rx, ry, rz);
}

// what moves a corner (aMove.w); xyz means something else for each
//   0        nothing, but it is part of a wheel: its dirt goes all the way round
//   1 + t    the front wheel's travel and turn, a share t of it; xyz: metres a metre
//   2        the back wheel's travel; xyz: metres a metre
//   3        a muscle on the crank: x how far it follows the pin, y how much it swells
//   4        turns with the crank     5  looks where the bars point
//   6        a tendon the crank tugs at: x metres to and fro, y how far up and down with the pin, z the back wheel's travel, metres a metre
//   7        rocks to and fro in time with it: x radians, round y, z     8  is pulled to and fro in time with it: xyz metres
//   9        swells when a slug of fluid goes by: x metres, y where along the pipe, in turns of the crank (radians)
//   10 + p   a tile in the ripple that runs back along the body: xyz how far it lifts; p 0..1 where along
//   20 + p   a flap: opens under the brakes    30 + p   a gill: opens with load. xyz: how far this corner goes; p: how late
export const WHEEL = [0, 0, 0, 0], FORK = 1, SQUAT = 2, PULL = 3, SPIN = 4, LOOK = 5, TUG = 6, ROCK = 7, SWAY = 8, THROB = 9, RIPPLE = 10, FLAP = 20, GILL = 30;

// ---- finishes ---------------------------------------------------------------------
// base colours are those of the real thing, forty years on; metals are metal and nothing else is
export const of = (k, c, r = 0.5, o = {}) => ({ k, c: typeof c === 'number' ? rgb(c) : c, r, m: 0, e: 0, x: 0, y: 0, rust: 0, ...o });
const metal = (k, c, r, rust = 0) => of(k, c, r, { m: 1, rust });
export const FIN = {
  mill: metal(CLS.TURNED, 0xb6b5b0, 0.34), cast: metal(CLS.CAST, 0x93928e, 0.52), dark: metal(CLS.BLAST, 0x4a4a4d, 0.44), black: metal(CLS.BLAST, 0x333335, 0.46), bronze: metal(CLS.BLAST, 0x8d7452, 0.40),
  steel: metal(CLS.BRUSHED, 0x9c9a95, 0.38, 0.22), chrome: metal(CLS.NONE, 0xbfc0bf, 0.13), zinc: metal(CLS.BLAST, 0xa39e90, 0.42, 0.16), brass: metal(CLS.BLAST, 0xa98a4c, 0.40), rotor: metal(CLS.TURNED, 0xa3a19c, 0.28, 0.12), chain: metal(CLS.BLAST, 0x5c574e, 0.44, 0.35),
  rubber: of(CLS.RUBBER, 0x1c1b1a, 0.82), seat: of(CLS.LEATHER, 0x2b2622, 0.58), plastic: of(CLS.POLY, 0x1f2022, 0.52, { x: 1 }), hose: of(CLS.RUBBER, 0x191818, 0.6), thread: of(CLS.NONE, 0x8a8068, 0.8), hole: of(CLS.NONE, 0x050505, 0.95), braid: metal(CLS.WEAVE, 0x8e8c86, 0.42), tar: of(CLS.RESIN, 0x18191b, 0.34, { x: 1 }), rope: of(CLS.CLOTH, 0x8a7a58, 0.92), tape: of(CLS.CLOTH, 0x4a4844, 0.8),
};

// ---- a field: limbs [x, y, z, r] strung together, melted into one -----------------
// n, flat: a blade instead of a limb, flat: its thickness against its width. cut: takes away
export function limb(L, pts, { k = 0.02, n = null, flat = 1, cut = false, sub = 1 } = {}) {
  let P = pts; if (sub > 1) { const c = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal'), N = (pts.length - 1) * sub, v = new THREE.Vector3(); P = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, f = Math.min(pts.length - 1.0001, t * (pts.length - 1)), j = Math.floor(f); c.getPoint(t, v); return [v.x, v.y, v.z, mix(pts[j][3], pts[j + 1][3], sst(0, 1, f - j))]; }); }
  if (P.length === 1) P = [P[0], P[0]]; const m = n ? 1 / Math.hypot(...n) : 0, id = L.length ? L[L.length - 1][15] + 1 : 1;
  for (let i = 0; i + 1 < P.length; i++) { const [ax, ay, az, ra] = P[i], [bx, by, bz, rb] = P[i + 1], dx = bx - ax, dy = by - ay, dz = bz - az, q = dx * dx + dy * dy + dz * dz; L.push([ax, ay, az, ra, dx, dy, dz, rb - ra, q > 1e-9 ? 1 / q : 0, k, cut ? -1 : 1, n ? n[0] * m : 0, n ? n[1] * m : 0, n ? n[2] * m : 0, flat, id]); }
  return L;
}
const one = (o, x, y, z) => {
  const px = x - o[0], py = y - o[1], pz = z - o[2], h = clamp((px * o[4] + py * o[5] + pz * o[6]) * o[8], 0, 1), qx = px - o[4] * h, qy = py - o[5] * h, qz = pz - o[6] * h, r = o[3] + o[7] * h, qq = qx * qx + qy * qy + qz * qz;
  if (o[14] === 1) return Math.sqrt(qq) - r; const dn = qx * o[11] + qy * o[12] + qz * o[13], t = r * o[14], dp = Math.max(0, qq - dn * dn), k0 = Math.sqrt(dp / (r * r) + (dn * dn) / (t * t)); if (k0 < 1e-6) return -t; return (k0 * (k0 - 1)) / Math.sqrt(dp / (r * r * r * r) + (dn * dn) / (t * t * t * t));
};
const walk = (L, x, y, z) => { // the pieces of one limb share their ends, so they simply meet; limbs melt into each other
  let d = 1e3; const n = L.length; for (let i = 0; i < n;) { const o = L[i], id = o[15], k = o[9]; let e = one(o, x, y, z); for (i++; i < n && L[i][15] === id; i++) { const q = one(L[i], x, y, z); if (q < e) e = q; } if (o[10] > 0) { const h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; } else { const h = Math.max(k - Math.abs(d + e), 0) / k; d = Math.max(d, -e) + h * h * k * 0.25; } } return d; };

// The skin of a field (surface nets), kept: the second rider on the same machine gets a copy.
// fold: the field is written for one side, x > 0, and folded over
const KEPT = {};
// fewer triangles where a casting is flat, as many as it takes where it bends: the cheapest edge folds up into one of
// its ends, over and over (error quadrics), until `want` are left. Nothing moves, so the normals stay the field's own
function collapse({ pos, nor, idx, ao }, want) {
  const n = pos.length / 3, Q = new Float64Array(n * 10), T = Int32Array.from(idx), m = T.length / 3, dead = new Uint8Array(m), of = Array.from({ length: n }, () => []), ver = new Int32Array(n), gone = new Uint8Array(n); let left = m;
  const face = (a, b, c) => { const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2], vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  for (let t = 0; t < m; t++) { const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2]; let [x, y, z] = face(a, b, c); const l = Math.hypot(x, y, z) || 1e-12, w = l / 2; x /= l; y /= l; z /= l; const d = -(x * pos[a * 3] + y * pos[a * 3 + 1] + z * pos[a * 3 + 2]), q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d]; for (const v of [a, b, c]) { of[v].push(t); for (let i = 0; i < 10; i++) Q[v * 10 + i] += q[i] * w; } }
  const err = (a, b) => { const x = pos[b * 3], y = pos[b * 3 + 1], z = pos[b * 3 + 2], q = (i) => Q[a * 10 + i] + Q[b * 10 + i], e = q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9), l2 = (x - pos[a * 3]) ** 2 + (y - pos[a * 3 + 1]) ** 2 + (z - pos[a * 3 + 2]) ** 2, k = 1 - (nor[a * 3] * nor[b * 3] + nor[a * 3 + 1] * nor[b * 3 + 1] + nor[a * 3 + 2] * nor[b * 3 + 2]); return Math.max(0, e) + l2 * l2 * (0.002 + 0.06 * k); };
  const H = [], up = (o) => { let i = H.length; H.push(o); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= o[0]) break; H[i] = H[p]; i = p; } H[i] = o; }, pop = () => { const o = H[0], e = H.pop(); if (H.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= e[0]) break; H[i] = H[c]; i = c; } H[i] = e; } return o; };
  const push = (a, b) => { const x = err(a, b), y = err(b, a); if (x <= y) up([x, a, b, ver[a], ver[b]]); else up([y, b, a, ver[b], ver[a]]); }; for (let t = 0; t < m; t++) for (let e = 0; e < 3; e++) { const a = T[t * 3 + e], b = T[t * 3 + ((e + 1) % 3)]; if (a < b) push(a, b); }
  while (left > want && H.length) { const [, a, b, va, vb] = pop(); if (gone[a] || gone[b] || ver[a] !== va || ver[b] !== vb) continue; // a folds into b
    const ring = new Set(), other = new Set(); for (const t of of[a]) if (!dead[t]) for (let e = 0; e < 3; e++) ring.add(T[t * 3 + e]); for (const t of of[b]) if (!dead[t]) for (let e = 0; e < 3; e++) other.add(T[t * 3 + e]); let both = 0; for (const v of ring) if (v !== a && v !== b && other.has(v)) both++; if (both !== 2) continue;
    let ok = true; for (const t of of[a]) { if (dead[t]) continue; const v = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]]; if (v.includes(b)) continue; const o = face(...v), w = face(...v.map((q) => (q === a ? b : q))), l = Math.hypot(...o) * Math.hypot(...w); if (o[0] * w[0] + o[1] * w[1] + o[2] * w[2] < l * 0.35 || l < 1e-16) { ok = false; break; } } if (!ok) continue;
    for (const t of of[a]) { if (dead[t]) continue; const i = t * 3; if (T[i] === b || T[i + 1] === b || T[i + 2] === b) { dead[t] = 1; left--; } else { for (let e = 0; e < 3; e++) if (T[i + e] === a) T[i + e] = b; of[b].push(t); } }
    gone[a] = 1; for (let i = 0; i < 10; i++) Q[b * 10 + i] += Q[a * 10 + i]; ver[b]++; of[b] = of[b].filter((t) => !dead[t]); const near = new Set(); for (const t of of[b]) for (let e = 0; e < 3; e++) if (T[t * 3 + e] !== b) near.add(T[t * 3 + e]); for (const v of near) push(b, v); }
  const id = new Int32Array(n).fill(-1), out = { pos: [], nor: [], idx: [], ao: [] }; for (let t = 0; t < m; t++) if (!dead[t]) for (let e = 0; e < 3; e++) { const v = T[t * 3 + e]; if (id[v] < 0) { id[v] = out.ao.length; for (let h = 0; h < 3; h++) { out.pos.push(pos[v * 3 + h]); out.nor.push(nor[v * 3 + h]); } out.ao.push(ao[v]); } out.idx.push(id[v]); } return out;
}

export function skinOf(key, L, h, { fold = true, want = 0 } = {}) {
  if (want) { const k = `${key}|${want}`; return (KEPT[k] ??= collapse(skinOf(key, L, h, { fold }), want)); }
  if (KEPT[key]) return KEPT[key]; const C = 4, B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const o of L) if (o[10] > 0) for (const t of [0, 1]) for (let a = 0; a < 3; a++) { const v = o[a] + o[4 + a] * t, r = o[3] + o[7] * t + 0.02; B[a] = Math.min(B[a], v - r); B[a + 3] = Math.max(B[a + 3], v + r); }
  if (fold) { B[3] = Math.max(B[3], -B[0]); B[0] = -B[3]; } const N = [0, 1, 2].map((a) => Math.ceil((B[a + 3] - B[a]) / h / C) * C + 1), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => i + nx * (j + ny * k), hd = h * C * 0.9;
  const lists = new Map(), key3 = (i, j, k) => (i >> 2) + 512 * ((j >> 2) + 512 * (k >> 2)), X = (i) => B[0] + i * h, Y = (j) => B[1] + j * h, Z = (k) => B[2] + k * h, fx = fold ? Math.abs : (x) => x;
  for (let k = 0; k < nz; k += C) for (let j = 0; j < ny; j += C) for (let i = 0; i < nx; i += C) { // a block at a time: most are empty, and the rest know only the limbs near them
    const x = fx(X(i + 1.5)), y = Y(j + 1.5), z = Z(k + 1.5), near = L.filter((o) => one(o, x, y, z) < hd * 2 + 0.05), d = near.length ? walk(near, x, y, z) : 1; const on = Math.abs(d) < hd * 1.7; if (on) lists.set(key3(i, j, k), near);
    for (let c = k; c < Math.min(nz, k + C); c++) for (let b = j; b < Math.min(ny, j + C); b++) for (let a = i; a < Math.min(nx, i + C); a++) F[at(a, b, c)] = on ? walk(near, fx(X(a)), Y(b), Z(c)) : d;
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [], ao = []; const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float64Array(8);
  for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    let s = 0; for (let q = 0; q < 8; q++) { v[q] = F[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (v[q] < 0) s++; } if (!s || s === 8) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t); n++; }
    x = X(i + x / n); y = Y(j + y / n); z = Z(k + z / n); const l = lists.get(key3(i, j, k)) || L, e = 0.0025, f = (p, q, r) => walk(l, fx(p), q, r); let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e); const m = 1 / (Math.hypot(gx, gy, gz) || 1); gx *= m; gy *= m; gz *= m;
    const d = clamp(f(x, y, z), -h, h); x -= gx * d; y -= gy * d; z -= gz * d; id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx, gy, gz); ao.push(clamp(f(x + gx * 0.022, y + gy * 0.022, z + gz * 0.022) / 0.022, 0, 1));
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
  for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) { const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s);
    if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s); }
  return (KEPT[key] = { pos, nor, idx, ao });
}

// Bones: skins grown beforehand (tools/tissue), one side of each, in a string. Undone once, then every machine of that kind uses them
const BONE = {};
export function boneOf(name, code) {
  if (BONE[name]) return BONE[name]; const bin = atob(code), n0 = bin.length, B = new Uint8Array(n0); for (let i = 0; i < n0; i++) B[i] = bin.charCodeAt(i); let at = 0;
  const vi = () => { let v = 0, s = 0, b; do { b = B[at++]; v |= (b & 127) << s; s += 7; } while (b > 127); return v; }, zz = () => { const v = vi(); return v & 1 ? -(v + 1) / 2 : v / 2; }, n = vi(), ni = vi(), nl = vi(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), ao = new Float32Array(n), th = new Float32Array(n), idx = new Uint32Array(ni), thin = new Uint32Array(nl), q = [0, 0, 0];
  for (let i = 0; i < n * 3; i++) pos[i] = (q[i % 3] += zz()) / 8192;
  for (let i = 0; i < n; i++) { let x = B[at++] / 127.5 - 1, y = B[at++] / 127.5 - 1; const z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-z, 0), h = B[at++]; x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = 1 / Math.hypot(x, y, z); nor[i * 3] = x * l; nor[i * 3 + 1] = y * l; nor[i * 3 + 2] = z * l; ao[i] = (h >> 4) / 15; th[i] = (h & 15) / 15; }
  let top = 0, p = 0; for (let i = 0; i < ni; i++) { const v = top - vi(); idx[i] = v; if (v === top) top++; } for (let i = 0; i < nl; i++) thin[i] = p += zz(); return (BONE[name] = { n, pos, nor, ao, th, idx, thin });
}

// ---- outlines for plates: [x, y, corner radius], and round holes [x, y, r]
export function outline(pts, holes = [], hn = 10) {
  const S = new THREE.Shape(), n = pts.length; pts.forEach(([x, y, r = 0], i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = Math.hypot(a[0] - x, a[1] - y), lb = Math.hypot(b[0] - x, b[1] - y), q = Math.min(r, la * 0.48, lb * 0.48), p = [x + ((a[0] - x) / la) * q, y + ((a[1] - y) / la) * q], e = [x + ((b[0] - x) / lb) * q, y + ((b[1] - y) / lb) * q]; if (i) S.lineTo(...p); else S.moveTo(...p); if (q > 0) S.quadraticCurveTo(x, y, ...e); }); S.closePath();
  for (const [x, y, r, m = hn] of holes) { const H = new THREE.Path(); for (let i = 0; i <= m; i++) { const a = (-i / m) * TAU; if (i) H.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else H.moveTo(x + r, y); } S.holes.push(H); } return S;
}
// ---- a skin: a surface drawn by its sections. rows: sections from front to back, each the same number of points [x, y, z]
// from the middle outwards; knots: where along a section (0..1) those points sit, so that a line of constant v is a line
// the air would take. S(u, v) -> [x, y, z]; S.n: outwards; S.along: which way u and v run; S.at(fn, x): the u where fn(S) = x
export function surface(rows, knots) {
  const T = [0]; for (let i = 1; i < rows.length; i++) T.push(T[i - 1] + rows[i].reduce((a, p, k) => a + len(sub(p, rows[i - 1][k])), 0) / knots.length); const all = T[T.length - 1]; T.forEach((_, i) => (T[i] /= all));
  const slope = (P, K, i) => { const n = P.length - 1; if (i === 0 || i === n) { const a = i ? n - 1 : 0; return mulv(sub(P[a + 1], P[a]), 1 / (K[a + 1] - K[a])); } const a = K[i] - K[i - 1], b = K[i + 1] - K[i]; return add(mulv(sub(P[i], P[i - 1]), b / a / (a + b)), sub(P[i + 1], P[i]), a / b / (a + b)); };
  const seg = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1]) i++; return i; }, her = (p, q, m, k, h, t) => { const a = t * t, b = a * t, A = 2 * b - 3 * a + 1, B = (b - 2 * a + t) * h, C = 3 * a - 2 * b, D = (b - a) * h; return [0, 1, 2].map((i) => p[i] * A + m[i] * B + q[i] * C + k[i] * D); };
  const col = knots.map((_, k) => rows.map((r) => r[k])), M = col.map((P) => P.map((_, i) => slope(P, T, i)));
  const S = (u, v) => { const i = seg(T, u), h = T[i + 1] - T[i], t = (u - T[i]) / h, P = col.map((c, k) => her(c[i], c[i + 1], M[k][i], M[k][i + 1], h, t)), j = seg(knots, v), g = knots[j + 1] - knots[j]; return her(P[j], P[j + 1], slope(P, knots, j), slope(P, knots, j + 1), g, (v - knots[j]) / g); };
  const e = 0.004, d = (u, v) => [sub(S(Math.min(1, u + e), v), S(Math.max(0, u - e), v)), sub(S(u, Math.min(1, v + e)), S(u, Math.max(0, v - e)))]; S.n = (u, v) => { const [a, b] = d(u, v); return unit(cross(b, a)); }; S.along = (u, v) => d(u, v).map(unit);
  S.in = (u, v, h) => add(S(u, v), S.n(u, v), -h); S.at = (fn, x) => { let a = 0, b = 1; const up = fn(S(1, 0.5)) > fn(S(0, 0.5)); for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (fn(S(m, 0.5)) < x === up) a = m; else b = m; } return (a + b) / 2; }; return S;
}
// where the joints across the flow go, between the breaks B: as far apart as `size` (u -> metres) says
export function joints(S, B, v, size) { const out = [B[0]]; for (let i = 0; i + 1 < B.length; i++) { const N = 40, W = [0]; for (let k = 0; k < N; k++) { const a = mix(B[i], B[i + 1], k / N), b = mix(B[i], B[i + 1], (k + 1) / N); W.push(W[k] + len(sub(S(b, v), S(a, v))) / size((a + b) / 2)); } const n = Math.max(1, Math.round(W[N])); let k = 0; for (let j = 1; j <= n; j++) { const w = (W[N] * j) / n; while (k < N - 1 && W[k + 1] < w) k++; out.push(mix(B[i], B[i + 1], (k + clamp((w - W[k]) / (W[k + 1] - W[k] || 1), 0, 1)) / N)); } } return out; }

const SLAB = {}; // a plate is cut once
const NOMOVE = [0, 0, 0, 1];

export class Lump {
  // out: pipes with their outside outside. Without it their triangles face inwards, and the light falls on them from the wrong side: two of the three machines were tuned like that
  constructor(out = false) { this.out = out; this.p = []; this.n = []; this.c = []; this.s = []; this.w = []; this.m = []; this.i = []; this.moves = false; this.mv = null; }

  v(x, y, z, nx, ny, nz, c, f, u = f.x, w = f.y, mv = null) { mv ||= this.mv ? this.mv(x, y, z) : NOMOVE; if (mv !== NOMOVE) this.moves = true; this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.s.push(f.r, f.m, f.rust, f.e); this.w.push(u, w, -f.k); this.m.push(mv[0], mv[1], mv[2], mv[3]); return this.p.length / 3 - 1; }

  // the seam between two panels: signed distances to every line it runs along, for corners made since `from`
  gap(from, dist) { for (let k = from.p / 3; k < this.p.length / 3; k++) { const q = k * 3, D = dist(this.p[q], this.p[q + 1], this.p[q + 2]); let m = 0.05, sg = 1; for (const d of D) { if (d < 0) sg = -sg; m = Math.min(m, Math.abs(d)); } this.s[k * 4 + 2] = -1 - sg * m; } return this; }

  // straight joints: worked out for every pixel from `seams` of `poly` ([y, z, d, k]: y * Y + z * Z = d on panels k), so they may cross
  seam(from, k = 1) { for (let q = from.p / 3; q < this.p.length / 3; q++) this.s[q * 4 + 2] = -1.5 - k - 0.25; return this; }

  // everything made inside `fn` moves like this: (x, y, z) -> aMove
  moving(mv, fn) { const was = this.mv; this.mv = typeof mv === 'function' || !mv ? mv : () => mv; fn(); this.mv = was; return this; }

  // any geometry of mold.js. c(x, y, z): colour, if it is not the same all over
  put(g, f, c = null) {
    const P = g.attributes.position, N = g.attributes.normal, b = this.p.length / 3, gr = f.k === CLS.TURNED && g.userData.groove?.length === P.count ? g.userData.groove : null;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); this.v(x, y, z, N.getX(i), N.getY(i), N.getZ(i), c ? c(x, y, z) : f.c, f, f.x, gr ? gr[i] : f.y); }
    if (g.index) for (const i of g.index.array) this.i.push(b + i); else for (let i = 0; i < P.count; i++) this.i.push(b + i); g.dispose(); return this;
  }

  // look(x, y, z, hollow 0..1, nx, ny, nz) -> [colour, x, y]
  cast(key, L, h, f, look, { fold = true, want = 0 } = {}) {
    const S = skinOf(key, L, h, { fold, want: light ? Math.round(want * 0.42) : want }), b = this.p.length / 3;
    for (let k = 0; k < S.ao.length; k++) { const a = k * 3, x = S.pos[a], y = S.pos[a + 1], z = S.pos[a + 2], [c, u, w, gap] = look ? look(x, y, z, S.ao[k], S.nor[a], S.nor[a + 1], S.nor[a + 2]) : [f.c, f.x, f.y]; this.v(x, y, z, S.nor[a], S.nor[a + 1], S.nor[a + 2], c, f, u, w); if (gap !== undefined) this.s[this.s.length - 2] = -1 - clamp(gap, -0.05, 0.05); }
    for (const t of S.idx) this.i.push(b + t); return this;
  }

  // a grown one (boneOf), both sides of it. look(x, y, z, open 0..1, thick 0..1, nx, ny, nz, which corner) -> [colour, x, y, roughness]; mv(x, y, z) -> aMove
  bone(S, f, look, { sides = [1, -1], at = null } = {}) {
    const use = light ? S.thin : S.idx, id = new Int32Array(S.n); for (const s of sides) { id.fill(-1); for (let t = 0; t < use.length; t += 3) for (let e = 0; e < 3; e++) { const k = use[t + (s > 0 ? e : (3 - e) % 3)], a = k * 3; if (id[k] < 0) { let x = S.pos[a] * s, y = S.pos[a + 1], z = S.pos[a + 2], nx = S.nor[a] * s, ny = S.nor[a + 1], nz = S.nor[a + 2]; const [c, u, w, r] = look(x, y, z, S.ao[k], S.th[k], nx, ny, nz, k); if (at) [x, y, z, nx, ny, nz] = at(x, y, z, nx, ny, nz); id[k] = this.v(x, y, z, nx, ny, nz, c, f, u, w); if (r !== undefined) this.s[this.s.length - 4] = r; } this.i.push(id[k]); } } return this;
  }

  // a round thing along a line. at: points or t -> [x, y, z]; rad: number or t -> r; lay [u, v]: tiles round it, tiles along it
  pipe(at, rad, f, { seg = 16, n = 8, look = null, move = null, ref = null, cap = false, flat = 1, turn: tw = 0, lay = null } = {}) {
    seg = few(seg, 0.55, 1); n = few(n, 0.6, 5); const first = this.i.length;
    const A = typeof at === 'function' ? at : at.length === 2 ? (t) => lerp(at[0], at[1], t) : ((c, v) => (t) => { c.getPointAt(t, v); return [v.x, v.y, v.z]; })(new THREE.CatmullRomCurve3(at.map(V3), false, 'centripetal'), new THREE.Vector3()), Rr = typeof rad === 'function' ? rad : () => rad, b = this.p.length / 3, e = 0.004;
    if (!ref) { const d = unit(sub(A(1), A(0))); ref = Math.abs(d[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0]; }
    for (let i = 0; i <= seg; i++) { const t = i / seg, p = A(t), q = A(Math.min(1, t + e)), o = A(Math.max(0, t - e)), l = len(sub(q, o)) || 1, T = unit(sub(q, o)), slope = (Rr(Math.min(1, t + e)) - Rr(Math.max(0, t - e))) / l, u = unit(sub(ref, T.map((v) => v * dot(ref, T)))), w = cross(T, u), r = Rr(t), mv = move ? move(t) : null, c = look ? look(t) : f.c;
      for (let j = 0; j <= n; j++) { const a = (j / n) * TAU + tw, cs = Math.cos(a), s = Math.sin(a) * flat, nn = [u[0] * cs + w[0] * s - T[0] * slope, u[1] * cs + w[1] * s - T[1] * slope, u[2] * cs + w[2] * s - T[2] * slope]; this.v(p[0] + (u[0] * cs + w[0] * s) * r, p[1] + (u[1] * cs + w[1] * s) * r, p[2] + (u[2] * cs + w[2] * s) * r, ...nn, c, f, lay ? (lay[2] ? t * lay[1] : (j / n) * lay[0]) : f.x, lay ? (lay[2] ? (j / n) * lay[0] : t * lay[1]) : f.y, mv); } }
    const W = n + 1; for (let i = 0; i < seg; i++) for (let j = 0; j < n; j++) { const a = b + i * W + j; this.i.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    if (cap) for (const [i, g] of [[0, 1], [seg, 0]]) { const t = i / seg, p = A(t), N = unit(sub(p, A(g ? e : 1 - e))), c = look ? look(t) : f.c, mv = move ? move(t) : null, k = this.v(...p, ...N, c, f, f.x, f.y, mv); for (let j = 0; j <= n; j++) { const a = (b + i * W + j) * 3; this.v(this.p[a], this.p[a + 1], this.p[a + 2], ...N, c, f, f.x, f.y, mv); } for (let j = 0; j < n; j++) if (g) this.i.push(k, k + 1 + j, k + 2 + j); else this.i.push(k, k + 2 + j, k + 1 + j); }
    if (this.out) for (let k = first; k < this.i.length; k += 3) { const a = this.i[k + 1]; this.i[k + 1] = this.i[k + 2]; this.i[k + 2] = a; } return this;
  }
  bar(a, b, r, f, n = 12, cap = true) { return this.pipe([a, b], r, f, { seg: 1, n, cap }); }

  // a turned part: profile [[radius, along]...] standing at p, along `d`
  lathe(prof, p, d, f, seg = 20, c = null) { let R = 0; for (const q of prof) R = Math.max(R, q[0]); const g = turn(prof, few(Math.min(seg, R < 0.012 ? 7 : R < 0.024 ? 9 : R < 0.045 ? 13 : R < 0.09 ? 20 : 36), 0.6, 5), 'z'), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), V3(unit(d))); g.applyQuaternion(q); g.translate(...p); return this.put(g, f, c && ((x, y, z) => c(Math.hypot(x - p[0], y - p[1], z - p[2])))); }

  // small and square: a stitch, a fin
  box(w, h, d, x, y, z, f, rx = 0, ry = 0, rz = 0) { return light && f === FIN.thread ? this : this.put(place(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz), f); }

  // a plate cut from a slab, edges broken. o: where, out: which way it faces, up: which way its y points
  plate(key, shape, t, o, out, up, f, { bevel = Math.min(0.0016, t * 0.25), curve = 3, crease = 0.6, c = null } = {}) {
    if (light) { key += '|light'; bevel = 0; curve = 2; } let g = SLAB[key]; if (!g) { g = new THREE.ExtrudeGeometry(shape(), { depth: Math.max(1e-4, t - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: curve, steps: 1 }); g.translate(0, 0, bevel - t / 2); g.deleteAttribute('uv'); g = SLAB[key] = mergeVertices(toCreasedNormals(g, crease), 1e-5); }
    const Z = unit(out), X = unit(cross(up, Z)), Y = cross(Z, X), h = g.clone(); h.applyMatrix4(new THREE.Matrix4().makeBasis(V3(X), V3(Y), V3(Z)).setPosition(...o)); return this.put(h, f, c);
  }

  // a rounded square with some depth, edges broken: size [through, up, across], r: of its corners, n: how round
  tile(o, out, up, [t, h, w], r, f, { n = r > 0.014 ? 3 : 2, b = 0.0018, c = f.c } = {}) {
    if (light) { n = Math.min(h, w) > 0.06 ? 2 : 1; b = 0; } const flat = !b;
    const Z = unit(out), X = unit(cross(up, Z)), Y = cross(Z, X), at = (x, y, z) => [o[0] + X[0] * x + Y[0] * y + Z[0] * z, o[1] + X[1] * x + Y[1] * y + Z[1] * z, o[2] + X[2] * x + Y[2] * y + Z[2] * z], M = 4 * (n + 1), b0 = this.p.length / 3, dirs = [];
    for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) { const a = (q + i / n) * HP; dirs.push([Math.cos(a), Math.sin(a), (q === 0 || q === 3 ? 1 : -1) * (w / 2 - r), (q < 2 ? 1 : -1) * (h / 2 - r)]); }
    for (const [z, k, cap] of [[-t / 2, r - b, -1], [-t / 2 + b, r, 0], [t / 2 - b, r, 0], [t / 2, r - b, 1]]) for (const [cx, cy, px, py] of dirs) { const N = cap ? Z.map((v) => v * cap) : [X[0] * cx + Y[0] * cy, X[1] * cx + Y[1] * cy, X[2] * cx + Y[2] * cy]; this.v(...at(px + cx * k, py + cy * k, z), ...N, c, f); }
    for (let k = 0; k < 3; k++) for (let i = 0; i < M; i++) { if (flat && k !== 1) continue; const j = (i + 1) % M, a = b0 + k * M; this.i.push(a + i, a + j, a + M + i, a + j, a + M + j, a + M + i); }
    for (let i = 1; i + 1 < M; i++) { this.i.push(b0, b0 + i + 1, b0 + i); const e = b0 + 3 * M; this.i.push(e, e + i, e + i + 1); } return this;
  }

  // cap screw or hex bolt on a washer, r: of its shank
  bolt(p, n, r = 0.004, f = FIN.zinc, hex = false) {
    if (light && r < 0.0048) return this; const h = r * (hex ? 1.3 : 1.7), N = unit(n), a = unit(Math.abs(N[0]) > 0.8 ? cross(N, [0, 1, 0]) : cross(N, [1, 0, 0])), b = cross(N, a), k = hex ? 6 : light ? 5 : 7, w = r * (hex ? 1.75 : 1.5), rim = [], top = this.v(...add(p, N, h), ...N, f.c, f), turn0 = (p[0] + p[1] * 3 + p[2] * 7) * 40;
    for (let i = 0; i < k; i++) { const t = (i / k) * TAU + turn0, o = add(mulv(a, Math.cos(t)), b, Math.sin(t)); rim.push([this.v(...add(add(p, N, h), o, w * 0.94), ...N, f.c, f), this.v(...add(add(p, N, h * 0.86), o, w), ...o, f.c, f), this.v(...add(p, o, w), ...o, f.c, f)]); }
    for (let i = 0; i < k; i++) { const q = rim[i], e = rim[(i + 1) % k]; this.i.push(top, q[0], e[0], q[0], q[1], e[1], q[0], e[1], e[0], q[1], q[2], e[2], q[1], e[2], e[1]); }
    if (!hex && !light && r > 0.0032) { const c = this.v(...add(p, N, h + 0.0002), ...N, FIN.hole.c, FIN.hole), R = []; for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; R.push(this.v(...add(add(p, N, h + 0.0002), add(mulv(a, Math.cos(t)), b, Math.sin(t)), r * 0.72), ...N, FIN.hole.c, FIN.hole)); } for (let i = 0; i < 6; i++) this.i.push(c, R[i], R[(i + 1) % 6]); } return this; // the socket for the key
  }
  ring(p, n, R, r, k, f = FIN.zinc, turn0 = 0) { const N = unit(n), a = unit(Math.abs(N[0]) > 0.8 ? cross(N, [0, 1, 0]) : cross(N, [1, 0, 0])), b = cross(N, a); for (let i = 0; i < k; i++) { const t = (i / k) * TAU + turn0; this.bolt(add(add(p, a, Math.cos(t) * R), b, Math.sin(t) * R), n, r, f); } return this; }
  // a journal: outer race, seal, spindle end with its nut
  bearing(p, n, R, f = FIN.mill) { if (light) return this; this.lathe([[R, -0.004], [R, 0.005], [R * 0.94, 0.006], [R * 0.8, 0.006], [R * 0.79, 0.003]], p, n, FIN.steel, 20); this.lathe([[R * 0.79, 0.0032], [R * 0.52, 0.0032]], p, n, FIN.rubber, 20); return this.lathe([[R * 0.53, 0.002], [R * 0.53, 0.009], [R * 0.46, 0.01], [R * 0.24, 0.01], [R * 0.2, 0.006], [0.0001, 0.006]], p, n, f, 18); }

  // hose with a crimped end and a banjo at each end. kind: 'braid' or plain
  hose(pts, r, { braid = false, ends = true, seg = 14, n = 6, move = null } = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map(V3), false, 'centripetal'), l = c.getLength(); this.pipe(pts, r, braid ? FIN.braid : FIN.hose, { seg, n, move, lay: braid ? [1, l / 0.03] : null }); if (!ends || light) return this;
    for (const [q, t] of [[pts[0], sub(pts[1], pts[0])], [pts[pts.length - 1], sub(pts[pts.length - 2], pts[pts.length - 1])]]) this.lathe([[r * 1.5, -0.004], [r * 1.5, 0.006], [r * 1.25, 0.007], [r * 1.25, 0.018]], q, t, FIN.zinc, 7); return this;
  }
  clip(p, d, r, f = FIN.hose) { return light ? this : this.lathe([[r, -0.004], [r + 0.0022, -0.004], [r + 0.0022, 0.004], [r, 0.004]], p, d, f, 10); }

  // An artificial muscle from pin a to pin b (pins along x): eye, ferrule, sleeve, ferrule, eye.
  // move(t) -> aMove for a corner a share t of the way down; rest: how fat it is at rest
  muscle(a, b, { R = 0.03, r = 0.4, f, seg = 11, n = 10, move = null, pin = 0.03, eye = FIN.steel, swell = 0, fork = true, end = 1 } = {}) {
    const D = sub(b, a), l = len(D), d = unit(D), T = (s) => add(a, d, s), at = (s) => s / l, q = R * r, F = 0.034 * end + R * 0.5, eyeR = 0.011 + R * 0.12, was = this.mv, M = (fn) => { this.mv = move ? (x, y, z) => move(clamp(dot(sub([x, y, z], a), d) / l, 0, 1), 0) : was; fn(); this.mv = was; };
    M(() => { for (const [o, s] of [[a, 1], [b, -1]]) { const w = d.map((v) => v * s), P = (k) => add(o, w, k); // eye, neck, and the crimped can over the ends of the fibres
      this.lathe([[eyeR * 0.4, -pin * 0.3], [eyeR, -pin * 0.3], [eyeR, pin * 0.3], [eyeR * 0.4, pin * 0.3]], o, [1, 0, 0], eye, 16); this.lathe([[q * 0.55, eyeR * 0.6], [q * 0.55, eyeR + 0.012], [q * 1.24, eyeR + 0.018], [q * 1.24, eyeR + 0.026], [q * 1.12, eyeR + 0.030], [q * 1.12, eyeR + 0.036], [q * 1.24, eyeR + 0.040], [q * 1.24, eyeR + 0.045], [q * 1.12, eyeR + 0.048], [q * 1.12, eyeR + 0.02 + F], [q * 1.02, eyeR + 0.027 + F]], o, w, FIN.mill, 18); void P; } });
    const s0 = eyeR + 0.018 + F, s1 = l - s0, L = s1 - s0, wide = (t) => q + (R - q) * Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), 0.55) * (1 - 0.12 * Math.cos(t * Math.PI * 2)), turns = Math.max(2, Math.round(R / 0.0105));
    this.pipe((t) => T(s0 + L * t), wide, f, { seg, n, lay: [turns, Math.round(L / 0.034)], move: move && ((t) => move(at(s0 + L * t), swell * Math.sin(Math.PI * t))) });
    return this;
  }
  // A muscle as it grows: a tendon that spreads out where it takes hold of the bone, the belly, a tendon again. P: its line; move(t, swell)
  // -> aMove; belly: from where to where along it; hold: how far each end spreads
  sinew(P, { R = 0.04, r = 0.010, belly = [0.10, 0.80], hold = [1.4, 0], f, c0 = null, c1 = null, seg = 16, n = 14, move = null, swell = 0, flat = 1, ref = null } = {}) {
    const [a, b] = belly, q = (t) => clamp((t - a) / (b - a), 0, 1), fat = (t) => Math.pow(Math.sin(Math.PI * Math.pow(q(t), 0.86)), 0.80), rad = (t) => r + (R - r) * fat(t) + r * (hold[0] * Math.pow(Math.max(0, 1 - t / 0.10), 2) + hold[1] * Math.pow(Math.max(0, 1 - (1 - t) / 0.10), 2)), l = P.reduce((s, p, i) => (i ? s + len(sub(p, P[i - 1])) : 0), 0);
    return this.pipe(P, rad, f, { seg, n, flat, ref, cap: true, lay: [Math.max(1, Math.round(R / 0.030)), l / 0.09, 1], look: (t) => lerp(c0 || f.c, c1 || f.c, sst(0.10, 0.42, fat(t))), move: move && ((t) => move(t, swell * fat(t))) });
  }
  // where the skin of a bone is, seen from the side at [y, z]: the point and its normal
  static face(S, y, z, s = 1) { let best = null, w = 0; const p = [0, 0, 0], n = [0, 0, 0]; for (let i = 0; i < S.n; i++) { if (S.nor[i * 3] < 0.45) continue; const d = (S.pos[i * 3 + 1] - y) ** 2 + (S.pos[i * 3 + 2] - z) ** 2; if (d > 6.25e-4) continue; const x = S.pos[i * 3]; if (best !== null && x < best - 0.012) continue; if (best === null || x > best + 0.012) { w = 0; p.fill(0); n.fill(0); } best = best === null ? x : Math.max(best, x); const k = 1 / (d + 2e-6); w += k; for (let j = 0; j < 3; j++) { p[j] += S.pos[i * 3 + j] * k; n[j] += S.nor[i * 3 + j] * k; } } if (!w) return [[s * 0.12, y, z], [s, 0, 0]]; const N = unit(n); return [[(p[0] / w - ((y - p[1] / w) * N[1] + (z - p[2] / w) * N[2]) / N[0]) * s, y, z], [N[0] * s, N[1], N[2]]]; }
  // the two cheeks a pin goes through, on a foot that is bolted down
  clevis(p, foot, w = 0.03, f = FIN.cast, r = 0.013) { const d = unit(sub(foot, p)), l = len(sub(foot, p)); for (const s of [1, -1]) this.plate(`clevis${l.toFixed(3)}|${r}`, () => outline([[-r, r * 1.05, r], [r, r * 1.05, r], [r * 1.5, -l, 0.003], [-r * 1.5, -l, 0.003]]), 0.007, add(p, [s * (w / 2 + 0.0045), 0, 0]), [1, 0, 0], d.map((v) => -v), f, { bevel: 0.0012 }); this.lathe([[0.0001, -w / 2 - 0.015], [0.0055, -w / 2 - 0.015], [0.0055, w / 2 + 0.013]], p, [1, 0, 0], FIN.steel, 10); this.bolt(add(p, [w / 2 + 0.008, 0, 0]), [1, 0, 0], 0.0052, FIN.zinc, true); return this.bolt(add(p, [-w / 2 - 0.008, 0, 0]), [-1, 0, 0], 0.0052, FIN.zinc); }

  // ---- brakes, drive
  // floating rotor on its carrier, wheel space
  disc(x, R, s = 1, { carrier = FIN.black, hub = 0.045, holes = 18, t = 0.0052 } = {}) {
    const q = R * 0.70, f = FIN.rotor, m = few(44, 0.55), e = 0.005; // the drill holes are drawn (LOOKS, turned metal with x over 9): x counts them round, y is the radius
    for (const w of [1, -1]) for (const [r0, r1, on] of [[q, q + e, 0], [q + e, R - e, 1], [R - e, R, 0]]) { const b = this.p.length / 3; for (let i = 0; i <= m; i++) { const a = (i / m) * TAU, c = Math.cos(a), z = Math.sin(a), k = 1 + 0.010 * Math.cos(a * 11); for (const r of [r0, r1]) this.v(x + w * t / 2, c * r * (r === R || r === q ? k : 1), z * r * (r === R || r === q ? k : 1), w, 0, 0, f.c, f, on ? 10 + (i / m) * holes : 0, r); } for (let i = 0; i < m; i++) { const a = b + i * 2; if (w > 0) this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); else this.i.push(a, a + 3, a + 1, a, a + 2, a + 3); } }
    this.lathe([[R, -t / 2], [R, t / 2]], [x, 0, 0], [1, 0, 0], f, 36);
    this.plate(`carrier${R}|${hub}`, () => { const S = new THREE.Shape(), m = 10; for (let i = 0; i < m; i++) { const a = (i / m) * TAU, P = (k, o) => [Math.cos(a + o) * k, Math.sin(a + o) * k]; const p = [P(q * 1.01, -0.09), P(q * 1.01, 0.09), P(hub * 1.45, 0.24), P(hub * 1.45, TAU / m - 0.24)]; if (i) S.lineTo(...p[0]); else S.moveTo(...p[0]); for (const e of p.slice(1)) S.lineTo(...e); } S.closePath(); const H = new THREE.Path(); for (let i = 0; i <= 14; i++) { const a = (-i / 14) * TAU; if (i) H.lineTo(Math.cos(a) * hub * 0.8, Math.sin(a) * hub * 0.8); else H.moveTo(hub * 0.8, 0); } S.holes.push(H); return S; }, 0.006, [x + s * 0.001, 0, 0], [1, 0, 0], [0, 1, 0], carrier, { bevel: 0 });
    if (!light) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; this.lathe([[0.0001, 0.0045], [0.0055, 0.0045], [0.0075, 0.0025]], [x, Math.sin(a) * q, -Math.cos(a) * q], [s, 0, 0], FIN.steel, 6); } return this.ring([x + s * 0.004, 0, 0], [s, 0, 0], hub * 1.08, 0.0036, 5);
  }
  // four pistons in one piece of metal, over a rotor at x; a: round the axle, 0 up, + forward. Returns where the hose goes
  caliper(x, cy, cz, R, a, s, f = FIN.bronze, k = 1) {
    const c = Math.cos(a), z = Math.sin(a), up = [0, c, z], fw = [0, -z, c], at = (u, v, w) => [x + w, cy + up[1] * u + fw[1] * v, cz + up[2] * u + fw[2] * v], M = R * 0.86;
    for (const e of [1, -1]) this.plate(`caliper${k}`, () => outline([[-0.05 * k, -0.017, 0.008], [0.05 * k, -0.017, 0.008], [0.046 * k, 0.012, 0.01], [0.022 * k, 0.026, 0.008], [-0.022 * k, 0.026, 0.008], [-0.046 * k, 0.012, 0.01]]), 0.017, at(M - R * 0.02, 0, e * 0.0135), [e, 0, 0], up, f, { bevel: 0.0026, curve: 2 });
    for (const v of [-0.034 * k, 0, 0.034 * k]) this.put(rbox(0.03, 0.013, 0.012 * k, 0.003).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), V3(up), V3(fw)).setPosition(...at(M + 0.0155 - Math.abs(v) * 0.22, v, 0))), f);
    for (const v of [-0.022 * k, 0.022 * k]) this.lathe([[0.0001, 0.0022], [0.0085, 0.0022], [0.0095, 0.0012], [0.0125 * k, 0.0012], [0.013 * k, -0.002]], at(M - 0.001, v, s * 0.022), [s, 0, 0], FIN.mill, 16);
    for (const v of [-0.041 * k, 0.041 * k]) this.bolt(at(M - 0.007, v, s * 0.022), [s, 0, 0], 0.0036); const p = at(M + 0.021, -0.012, s * 0.012); this.lathe([[0.0001, 0.008], [0.006, 0.008], [0.006, 0], [0.008, 0], [0.008, -0.004]], p, up, FIN.zinc, 8); return add(p, up, 0.006);
  }
  sprocket(x, cy, cz, R, teeth, f = FIN.steel, { hub = R * 0.45, arms = 5, t = 0.006 } = {}) { return this.plate(`sprocket${R}|${teeth}|${arms}`, () => { const S = new THREE.Shape(), n = light ? 20 : teeth * 2; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = R + (light ? 0 : i % 2 ? 0.0048 : -0.0042); if (i) S.lineTo(Math.cos(a) * k, Math.sin(a) * k); else S.moveTo(k, 0); } S.closePath(); if (arms) for (let i = 0; i < arms; i++) { const a0 = (i / arms) * TAU + 0.16, a1 = ((i + 1) / arms) * TAU - 0.16, H = new THREE.Path(), P = []; for (let j = 0; j <= 5; j++) P.push([R * 0.82, a1 + ((a0 - a1) * j) / 5]); for (let j = 0; j <= 4; j++) P.push([hub * 1.15, a0 + 0.1 + ((a1 - a0 - 0.2) * j) / 4]); P.forEach(([r, a], j) => (j ? H.lineTo(Math.cos(a) * r, Math.sin(a) * r) : H.moveTo(Math.cos(a) * r, Math.sin(a) * r))); H.closePath(); S.holes.push(H); } return S; }, t, [x, cy, cz], [1, 0, 0], [0, 1, 0], f, { bevel: 0 }); }

  // a chain round two sprockets: [y, z, r] front, [y, z, r] back. Real links, inner and outer by turns
  chain(x, [y0, z0, r0], [y1, z1, r1], pitch = 0.0159, { f = FIN.chain, w = 0.013 } = {}) {
    const dx = Math.hypot(y1 - y0, z1 - z0), th = Math.atan2(y1 - y0, z0 - z1), al = Math.asin((r1 - r0) / dx), P = [], up = (a, y, z, r) => [y + Math.cos(a) * r, z + Math.sin(a) * r], A1 = th + al, A2 = Math.PI + th - al, arc = (a, b, y, z, r, n) => { for (let i = 0; i <= n; i++) P.push(up(a + ((b - a) * i) / n, y, z, r)); };
    arc(A1, A2, y0, z0, r0, 16); { const a = up(A2, y0, z0, r0), b = up(A2, y1, z1, r1), n = 12; for (let i = 1; i < n; i++) P.push([mix(a[0], b[0], i / n) - 0.012 * Math.sin((i / n) * Math.PI), mix(a[1], b[1], i / n)]); } arc(A2, A1 + TAU, y1, z1, r1, 30); // the lower run hangs a little
    let L = 0; const S = P.map((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); L += l; return l; }), N = Math.round(L / pitch / 2) * 2, st = L / N, Q = []; let i = 0, acc = 0; for (let k = 0; k < N; k++) { const want = k * st; while (acc + S[i] < want) acc += S[i++]; const t = (want - acc) / (S[i] || 1), a = P[i], b = P[(i + 1) % P.length]; Q.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); }
    for (let k = 0; k < N; k++) { const a = Q[k], b = Q[(k + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [d[1], -d[0]], out = k % 2, h = w / 2 - (out ? 0 : 0.002), hh = 0.0062, c = mul(f.c, out ? 1 : 0.72);
      for (const s of [1, -1]) { const X = x + s * h, R = []; for (const [u, v] of [[-hh * 0.8, -hh * 0.6], [-hh * 0.8, hh * 0.6], [0, hh], [l, hh], [l + hh * 0.8, hh * 0.6], [l + hh * 0.8, -hh * 0.6], [l, -hh], [0, -hh]].filter((_, i) => !light || i === 1 || i === 4 || i === 5 || i === 0)) R.push(this.v(X, a[0] + d[0] * u + n[0] * v, a[1] + d[1] * u + n[1] * v, s, 0, 0, c, f)); for (let j = 1; j + 1 < R.length; j++) this.i.push(R[0], R[s > 0 ? j : j + 1], R[s > 0 ? j + 1 : j]); }
      const R = [0, 1].map((e) => [-1, 1].map((v) => [-1, 1].map((s) => this.v(x + s * h * 0.9, a[0] + n[0] * v * 0.0046 + d[0] * (e ? 0.0046 : -0.0046), a[1] + n[1] * v * 0.0046 + d[1] * (e ? 0.0046 : -0.0046), 0, n[0] * v, n[1] * v, mul(c, 0.7), f)))); for (const v of [0, 1]) { const [p, q] = [R[0][v], R[1][v]]; if (v) this.i.push(p[0], p[1], q[1], p[0], q[1], q[0]); else this.i.push(p[0], q[1], p[1], p[0], q[0], q[1]); } } return this; // the rollers, seen from above and below
  }

  // ---- a tyre as it leaves the mould: beads, walls with their letters, a crown with its tread
  tyre(r, w, { rim = 0.062, sz = 40, f = FIN.rubber, worn = 1, sec = null } = {}) { // sec: a section of its own, [radius, x] from the middle of the tread out and down to the rim: { crown, wall }
    sz = few(sz, 0.7); const cn = light ? 6 : 8;
    const h = w / 2, rr = r - rim, T = of(CLS.TREAD, f.c, 0.8), W = of(CLS.WALL, mul(f.c, 0.92), 0.7), add2 = (P, F, uv, back) => { const n = P.length, b = this.p.length / 3; for (let i = 0; i < n; i++) { const o = P[Math.max(0, i - 1)], q = P[Math.min(n - 1, i + 1)]; let nx = -(q[0] - o[0]), nr = q[1] - o[1]; const l = Math.hypot(nx, nr) || 1; nx /= l; nr /= l; if (back) { nx = -nx; nr = -nr; } for (let j = 0; j <= sz; j++) { const a = (j / sz) * TAU, [u, v] = uv(j / sz, i / (n - 1)), c = Math.cos(a), s = Math.sin(a); this.v(P[i][1], c * P[i][0], s * P[i][0], nr === 0 && nx === 0 ? 1 : nr, c * nx, s * nx, F.c, F, u, v); } } for (let i = 0; i + 1 < n; i++) for (let j = 0; j < sz; j++) { const a = b + i * (sz + 1) + j, c = a + sz + 1; if (back) this.i.push(a, c, a + 1, a + 1, c, c + 1); else this.i.push(a, a + 1, c, a + 1, c + 1, c); } };
    const crown = []; const A = 1.02, rc = h / Math.sin(A), y0 = r - rc; for (let i = 0; i <= cn; i++) { const a = -A + (2 * A * i) / cn; crown.push([y0 + rc * Math.cos(a) - (Math.abs(a) < 0.2 ? 0.0006 * worn : 0), rc * Math.sin(a)]); } const e = crown[cn]; if (sec) crown.splice(0, 99, ...sec.crown.slice(1).map(([q, x]) => [q, -x]).reverse(), ...sec.crown);
    // [radius, x]; the crown runs from right to left
    add2(crown, T, (u, v) => [u * 9, v], true);
    for (const s of [1, -1]) { const wall = (sec?.wall || [[e[0], e[1]], [e[0] - 0.004, h * 1.0], [mix(e[0], rr, 0.45), h * 0.99], [mix(e[0], rr, 0.78), h * 0.9], [rr + 0.004, h * 0.8], [rr - 0.002, h * 0.74]]).map(([q, x]) => [q, s * x]); add2(wall, W, (u, v) => [(s > 0 ? -u : u) * 4, clamp((v - 0.12) * 1.35, 0, 1)], s > 0 ? false : true); }
    return this;
  }

  // One tile of a skin S over the cell [u0, u1, v0, v1]: flush, a little domed, its edges broken, a skirt that goes down into
  // the dark (not needed where the next tile hides it). core: what shows where the edge has worn; up: how proud it stands; move(u 0..1, v 0..1, normal) -> aMove
  laid(S, [u0, u1, v0, v1], f, { gap = 0.0016, t = 0.007, round = 0.14, n = 2, up = 0, core = f.c, id = 0, move = null, plain = light, skirt = true } = {}) {
    const um = (u0 + u1) / 2, vm = (v0 + v1) / 2, Lu = len(sub(S(u1, vm), S(u0, vm))), Lv = len(sub(S(um, v1), S(um, v0))), r = clamp(Math.min(Lu, Lv) * round, 0.0022, 0.0125), b = plain ? 0 : Math.min(0.0011, r * 0.3), C = [[u0, v0], [u1, v0], [u0, v1], [u1, v1]].map(([u, v]) => S.n(u, v)); if (light) n = 1;
    const M = 4 * (n + 1), hu = Lu / 2 - gap / 2, hv = Lv / 2 - gap / 2, b0 = this.p.length / 3, was = this.mv, dark = mul(f.c, 0.22), at = (a, c, h, tilt, col, x) => { const s = 0.5 + a / Lu, q = 0.5 + c / Lv, N = unit(lerp(lerp(C[0], C[1], s), lerp(C[2], C[3], s), q)), P = add(S(mix(u0, u1, s), mix(v0, v1, q)), N, h + up), e = tilt ? S.along(um, vm) : null; if (move) { const m = move(s, q, N); this.mv = () => m; } const nn = e ? unit(add(add(mulv(N, 1 - tilt[0]), e[0], tilt[0] * tilt[1]), e[1], tilt[0] * tilt[2])) : N; return this.v(...P, ...nn, col, f, x, id); };
    const dirs = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) { const a = (q + i / n) * HP; dirs.push([Math.cos(a), Math.sin(a), q === 0 || q === 3 ? 1 : -1, q < 2 ? 1 : -1]); }
    const ring = (inset, h, k, col, x) => { for (const [c, s, a, d] of dirs) at(a * (hu - r) + c * (r - inset), d * (hv - r) + s * (r - inset), h, [k, c, s], col, x); };
    at(0, 0, Math.min(Lu, Lv) * 0.012, null, f.c, 0); ring(b, 0, plain ? 0.14 : 0.07, f.c, plain ? 0.86 : 0.76); if (!plain) ring(0, -b, 0.60, lerp(f.c, core, 0.35), 1); if (skirt && !light) ring(0, -t, 1, dark, 0); this.mv = was;
    const o = b0 + 1, R = (plain ? 0 : 1) + (skirt && !light ? 1 : 0); for (let i = 0; i < M; i++) { const j = (i + 1) % M; this.i.push(b0, o + j, o + i); for (let k = 0; k < R; k++) { const a = o + k * M; this.i.push(a + i, a + j, a + M + i, a + j, a + M + j, a + M + i); } } return this;
  }
  // turn what has been made since `from` over to the other side
  flip(from) { for (let k = from.p / 3; k < this.p.length / 3; k++) { this.p[k * 3] *= -1; this.n[k * 3] *= -1; this.m[k * 4] *= -1; } for (let k = from.i; k < this.i.length; k += 3) { const a = this.i[k + 1]; this.i[k + 1] = this.i[k + 2]; this.i[k + 2] = a; } return this; }

  // the other side of the machine; keeps what has been made since `from`
  mirror(from = { p: 0, i: 0 }) { const b = this.p.length / 3, a = from.p / 3; for (let k = a; k < b; k++) { const q = k * 3; this.p.push(-this.p[q], this.p[q + 1], this.p[q + 2]); this.n.push(-this.n[q], this.n[q + 1], this.n[q + 2]); this.c.push(this.c[q], this.c[q + 1], this.c[q + 2]); this.w.push(this.w[q], this.w[q + 1], this.w[q + 2]); for (let j = 0; j < 4; j++) { this.s.push(this.s[k * 4 + j]); this.m.push(this.m[k * 4 + j] * (j ? 1 : -1)); } } for (let k = from.i, e = this.i.length; k < e; k += 3) this.i.push(this.i[k] - a + b, this.i[k + 2] - a + b, this.i[k + 1] - a + b); return this; }
  mark() { return { p: this.p.length, i: this.i.length }; }
  both(fn) { const m = this.mark(); fn(this); return this.mirror(m); }

  into(K) { if (!this.i.length) return K; const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); A('position', this.p, 3); A('normal', this.n, 3); A('color', this.c, 3); A('aSurf', this.s, 4); A('aWear', this.w, 3); if (this.moves) A('aMove', this.m, 4); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1)); K.parts.push(g); return K; }
}
// every part of a Mold has to know the same things before they can be one mesh
export function seal(...Ks) { for (const K of Ks) if (K.parts.some((p) => p.attributes.aMove)) for (const p of K.parts) if (!p.attributes.aMove) { const a = new Float32Array(p.attributes.position.count * 4); for (let i = 3; i < a.length; i += 4) a[i] = 1; p.setAttribute('aMove', new THREE.BufferAttribute(a, 4)); } }

// ---- the material -------------------------------------------------------------------
const VERT = /* glsl */ `
  attribute vec4 aMove; uniform vec4 uLive, uGoes; uniform vec3 uHub, uCrank, uEye, uWake; varying vec3 vToEye; varying float vWheel;
  // how far a tile is out, 0..1: a ripple that runs back at speed (more on the side you lean to), flaps under the brakes, gills with load
  float swell(float p){ float r=fract(p*1.6-uLive.w*0.62); return smoothstep(0.0,0.10,r)*(1.0-smoothstep(0.10,0.42,r))*smoothstep(0.04,0.30,uGoes.x); }
  float lift(float w){ float k=floor(w*0.1+0.001), p=w-k*10.0; return k<1.5?swell(p)*(1.0+0.7*max(0.0,sign(aMove.x)*uGoes.y)):smoothstep(p*0.5,p*0.5+0.5,k<2.5?uWake.z:clamp((uGoes.z-0.24)*1.5,0.0,1.0)); }
  float slug(float a){ float c=0.5+0.5*cos(a-uLive.z); return c*c*c; } // the fluid comes in slugs, one to a turn of the crank
  vec3 turnY(vec3 p, vec3 c, float a){ float s=sin(a), k=cos(a); p-=c; return c+vec3(k*p.x+s*p.z,p.y,k*p.z-s*p.x); }
`;
const TURNED = /* glsl */ `
  if(aMove.w>9.5) objectNormal.z+=aMove.w<19.5?(swell(aMove.w-10.0+0.03)-swell(aMove.w-10.0-0.03))*-0.30:lift(aMove.w)*0.26; // hinged at the front, so it leans into the wind
  if(aMove.w>3.5&&aMove.w<4.5){ float s=sin(uLive.z), c=cos(uLive.z); objectNormal.yz=vec2(c*objectNormal.y-s*objectNormal.z,s*objectNormal.y+c*objectNormal.z); }
  if(aMove.w>6.5&&aMove.w<7.5){ float a=sin(uLive.z)*aMove.x, s=sin(a), c=cos(a); objectNormal.yz=vec2(c*objectNormal.y-s*objectNormal.z,s*objectNormal.y+c*objectNormal.z); }
`;
const MOVE = /* glsl */ `
  vec3 rest=transformed; { float w=aMove.w;
    if(w<1.999){ float t=(w-1.0)*1.02; if(t>0.0){ transformed=mix(transformed,turnY(transformed,uHub,uGoes.w),min(t,1.0)); transformed+=aMove.xyz*uLive.x; } }
    else if(w<2.5) transformed+=aMove.xyz*uLive.y;
    else if(w<3.5){ float a=uLive.z, f=sign(aMove.x+1e-6); transformed+=vec3(0.0,cos(a)-1.0,sin(a))*aMove.x; transformed+=objectNormal*aMove.y*(0.30+0.70*uGoes.z)*(0.5+0.5*f*sin(a-0.6)); }
    else if(w<4.5){ float s=sin(uLive.z), c=cos(uLive.z); vec2 p=transformed.yz-uCrank.yz; transformed.yz=uCrank.yz+vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
    else if(w<5.5) transformed=turnY(transformed,uEye,uGoes.y);
    else if(w<6.5) transformed+=vec3(0.0,(cos(uLive.z)-1.0)*aMove.y+aMove.z*uLive.y,sin(uLive.z)*aMove.x);
    else if(w<7.5){ float a=sin(uLive.z)*aMove.x, s=sin(a), c=cos(a); vec2 p=transformed.yz-aMove.yz; transformed.yz=aMove.yz+vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
    else if(w<8.5) transformed+=aMove.xyz*sin(uLive.z);
    else if(w<9.5) transformed+=objectNormal*aMove.x*slug(aMove.y);
    else transformed+=aMove.xyz*lift(w);
  }
  vWheel=aMove.w<0.5?1.0:0.0;
  { mat3 M=mat3(modelMatrix); vToEye=transpose(M)*(cameraPosition-(modelMatrix*vec4(transformed,1.0)).xyz); }
`;
const FRAG = /* glsl */ `
  varying vec3 vToEye; varying float vWheel; uniform vec4 uLive; uniform vec3 uGlowA, uGlowB, uCore; uniform vec4 uGrease[3], uRub[2], uSeam[5], uHeat; float pH, pThin, pR, pCoat, pDirt, pG; vec3 pGlow, pN;
  vec4 squares(vec2 g, float lit, float walk){ vec2 id=floor(g), f=abs(fract(g)-0.5); float n=wh(vec3(id,1.3)), fw=fwidth(g.x)+fwidth(g.y), d=length(max(f-0.24,0.0)), sq=1.0-smoothstep(0.13-fw,0.17+fw,d); return vec4(sq,n,step(1.0-lit,wh(vec3(id,9.1))),fract(walk+n*0.35)); }
`;
const LOOKS = /* glsl */ `
  pH=0.0; pThin=0.0; pR=0.0; pCoat=0.0; pDirt=0.0; pG=1.0; pGlow=vec3(0.0); pN=vec3(0.0); if(vWear.z<=0.0){ int kd=int(0.5-vWear.z); vec3 q=vGW, col=diffuseColor.rgb, pn=normalize(vGN); float nk=clamp(1.35-length(vViewPosition)/8.0,0.0,1.0), pa=wf(q*9.0); bool met=vSurf.y>0.5; pG=kd==0?0.22:kd==9||kd==14?0.4:0.7;
    if(kd==8&&vWear.y>9.0){ // what the fluid of SOFT TISSUE runs in (tissueFlow.js). x: metres it has come. A slug of it goes by with every turn of the crank
      float cs=0.5+0.5*cos(vWear.x*14.95997-uLive.z), go=cs*cs*cs; vec3 V=normalize(vToEye); float f=clamp(abs(dot(V,pn)),0.0,1.0);
      if(vWear.y>10.5){ // the fluid itself behind a thin wall: dark, amber where a slug is, thinner and lighter along the edge
        float t=uLive.z/6.28319, w=vWear.x*16.0; vec2 a=q.xy*95.0+q.z*20.0; float sw=mix(wn(vec3(a,w-t*6.72)),wn(vec3(a,w-(t-1.0)*6.72)),t); // threads in it, that run as fast as the slugs do
        float am=clamp(go*0.90+(sw-0.40)*0.95,0.0,1.0); col=mix(col*vec3(0.36,0.20,0.20),col*vec3(2.5,5.2,3.4),am*am); col*=0.70+0.8*pow(1.0-f,1.6)*(0.4+go); pThin=0.35; pCoat=1.0; pG=0.2; }
      else { // cartilage rings in a dark skin. The skin is thin: it shows what goes by
        float r=vWear.x/0.0146, fw=fwidth(r), u=fract(r)*2.0-1.0, far=smoothstep(0.35,0.9,fw), id=wn(vec3(floor(r)*1.7,vWear.y,3.0)), ring=mix(1.0-smoothstep(0.52,0.80,abs(u)+(pa-0.5)*0.12),0.66,far); vec3 skin=met?col*0.30:mix(vec3(0.060,0.012,0.006),vec3(0.30,0.050,0.014),go);
        vec3 v1=dFdx(-vViewPosition), v2=dFdy(-vViewPosition), N=normalize(vNormal), R1=cross(v2,N), R2=cross(N,v1), g=(R1*dFdx(r)+R2*dFdy(r))*sign(dot(v1,R1)); pN=g/max(length(g),1e-9)*u*0.95*(1.0-far);
        col=mix(skin,col*(0.72+0.42*id)*(0.86+0.30*pa),ring); col*=1.0-0.45*(1.0-far)*smoothstep(0.72,0.96,abs(u)); pR+=0.10*(ring-0.6); pCoat=0.10+0.30*(1.0-ring); pThin=0.05; } }
    else if(kd==8){ // filled polymer, once white: tea where rain runs and hands go, a ridge where the halves of the mould met, chalk where a crack was filled
      float old=smoothstep(0.38,0.74,wf(q*vec3(4.2,2.0,4.2)+3.0)), fill=clamp(vWear.y,0.0,1.0); col*=0.90+0.20*pa; col=mix(col,col*vec3(0.84,0.74,0.60),old*0.60*(1.0-fill)); float run=smoothstep(0.55,0.8,wn(vec3(q.x*38.0,q.y*2.5,q.z*38.0)))*smoothstep(0.38,0.6,pa)*(1.0-0.6*abs(pn.y)); col*=1.0-0.30*run;
      float ln=1.0-smoothstep(0.0006,0.0014,abs(vWear.x)); pH+=ln*0.9*nk; pR-=0.10*ln; float cr=(1.0-smoothstep(0.006,0.02,abs(wf(q*21.0+1.7)-0.5)))*fill*nk; col=mix(col,vec3(0.62,0.59,0.52)*(0.85+0.25*pa),fill*0.75); col*=1.0-0.5*cr; pH-=cr*0.8; pR+=0.22*fill; pThin=0.06; }
    else if(kd==14){ // a panel of milky polymer: you look a finger deep, at what is behind it
      vec3 V=normalize(vToEye), N=dot(V,pn)<0.0?-pn:pn; float fr=1.0-abs(dot(N,V)); vec3 r=refract(-V,N,0.70); float dp=vWear.y; vec3 a=abs(N), p1=q+r*(dp/max(0.42,-dot(r,N))); vec2 g1=a.x>max(a.y,a.z)*0.75?p1.zy:a.y>a.z?p1.xz:p1.xy; vec4 s1=squares(g1/0.036,0.07+0.22*uGlowB.x,q.z*0.55+uLive.w);
      float on=s1.x*s1.z*(0.25+0.75*smoothstep(0.55,1.0,s1.w)), milk=clamp(vWear.x+0.55*smoothstep(0.25,0.95,fr)+0.22*(pa-0.45),0.0,1.0); vec3 core=uCore*(0.55+0.9*s1.x*(0.4+s1.y)), film=col*(0.92+0.22*pa); film=mix(film,film*vec3(0.94,0.80,0.58),smoothstep(0.45,0.75,wf(q*4.0+8.0))*0.5); col=mix(core,film,milk); pGlow=uGlowA*on*0.55*(1.0-milk*0.8)*uGlowB.y; pThin=0.22*milk; { float up=smoothstep(0.1,0.9,pn.y); pCoat=0.50*(1.0-0.80*up); pR+=0.24*up; } }
    else if(kd==18){ gG.b*=0.35; // rain leaves little on it. Old teeth (x: metres across the grain, y: metres to a crack somebody has filled; how rough a corner is says how stained it is). Tea and tar go in from the corners and end in a tide line, fine lines run the way it grew
      vec2 h=vec2(vWear.x+0.005*(wf(q*6.0)-0.5),q.x); float po=smoothstep(0.42,0.30,vSurf.x), br=smoothstep(0.40,0.62,vSurf.x), fx=fwidth(h.x)+fwidth(h.y), al=(q.y+q.z)*2.2, bd=wn(vec3(h*85.0,al)), old=smoothstep(0.34,0.72,wf(q*5.1+1.0)), md=wn(vec3(h*330.0,al*1.7+3.0)), fi=wn(vec3(h*1150.0,al*3.0+7.0));
      float tide=br*1.1+(wf(q*17.0+4.0)-0.5)*0.75+(bd-0.5)*0.22, tea=smoothstep(0.24,0.52,tide)*smoothstep(0.0,0.14,br), tar=smoothstep(0.80,1.12,tide), rim=tea*(1.0-smoothstep(0.62,0.80,tide))*smoothstep(0.44,0.60,tide);
      col*=mix(vec3(1.0),vec3(0.80,0.70,0.53),(1.0-0.7*po)*(0.80*old+0.10*smoothstep(0.42,0.80,bd))); col*=mix(vec3(1.0),vec3(0.54,0.41,0.27),0.82*tea+0.22*rim); col*=1.0-0.45*tar; col*=0.93+0.11*pa; col*=1.0-0.07*(md-0.5)*clamp(1.35-fx*330.0,0.0,1.0)-0.09*(fi-0.5)*clamp(1.35-fx*1150.0,0.0,1.0);
      float cn=abs(wn(vec3(h*74.0+11.0,al*0.55+5.0))-0.5), fw=fwidth(cn), cr=(1.0-smoothstep(0.006,0.014+fw,cn))*smoothstep(0.50,0.60,wf(q*4.4+7.0))*clamp(1.4-fw*26.0,0.0,1.0); col=mix(col,col*vec3(0.42,0.32,0.20),0.75*cr); pH-=0.16*cr*nk; pH+=0.04*(md-0.5)*nk; // enamel crazes along the tooth
      float cw=vWear.y, sm=0.0; if(cw>15.0){ sm=1.0; float w=q.z*0.9+q.y*0.7; cw=cw-20.0+(abs(fract(w*74.0+1.3*wn(vec3(w*31.0,3.0,1.0)))-0.5)*4.0-1.0)*0.0017*(0.4+wn(vec3(w*23.0,9.0,2.0)))+(wn(vec3(w*430.0,q.y*60.0,5.0))-0.5)*0.0036; } // a seam like a skull's wanders
      float cd=abs(cw), fl=(1.0-smoothstep(mix(0.0055,0.0012,sm),mix(0.0085,0.0042,sm),cd+(pa-0.5)*0.004))*step(fwidth(vWear.y),0.02), ln=1.0-smoothstep(0.0005,0.0013,cd+(wn(q*210.0)-0.5)*0.0010); col=mix(col,vec3(0.20,0.105,0.036)*(0.8+0.4*pa),fl*0.80); pR-=0.14*fl; pH+=fl*0.35; col*=1.0-0.85*ln*fl; pH-=0.5*ln*fl; // resin, run into it
      pThin=0.05; pCoat=max(0.06+0.34*po,0.40*fl)*(1.0-0.6*tar); pR+=0.10*tea+0.08*tar+0.06*cr; }
    else if(kd==19){ // what pulls: bundles of fibre in a wet skin (x along it, y round it)
      float b=vWear.y*6.0+0.7*wn(vec3(vWear.y*2.0,vWear.x*0.8,1.0)), g1=abs(fract(b)-0.5)*2.0, bd=smoothstep(0.72,0.98,g1); col*=1.0-0.62*bd; pH-=0.45*bd*nk; col*=0.80+0.40*wn(vec3(vWear.y*70.0,vWear.x*1.6,2.0)); pCoat=0.12*(1.0-0.7*pa); pThin=0.03; pR=max(pR+0.16*(pa-0.4),0.42); }
    else if(kd==9){ // cast resin that has seen the sun: yellower on top, tired at the corners
      col*=0.90+0.2*pa; col=mix(col,col*vec3(0.92,0.80,0.58),(0.25+0.45*smoothstep(-0.2,0.9,pn.y))*smoothstep(0.35,0.7,wf(q*4.3+2.0))); pThin=0.07; { float up=smoothstep(0.1,0.9,pn.y); pCoat=0.70*(1.0-0.5*smoothstep(0.55,0.75,pa))*(1.0-0.75*up); pR+=0.18*up; } } // years of sun chalk the top
    else if(kd==17){ // pressed sheet under dark paint, dulled by hand. x: how much an edge has had to take (over 0.9: bare; below 0: out of reach, no scratches), y: which tin it came from. Grey dust on what looks up, a few long scratches, oil wiped along
      bool dt=vWear.x>9.0; float id=dt?floor(vWear.y*0.5)/32.0:vWear.y, up=smoothstep(0.25,0.95,pn.y), fine=wn(q*170.0), old=smoothstep(0.42,0.70,wf(q*vec3(5.0,7.0,2.2)+id*7.0)); col*=0.74+0.52*id; pR+=0.16*(id-0.5)+0.10*old+0.10*up; col=mix(col,col*0.80+0.012,old);
      vec3 u=q*mat3(1.0,0.0,0.0,0.0,0.94,-0.34,0.0,0.34,0.94); float hl=1.0-smoothstep(0.02,0.09,abs(wn(vec3(u.x*30.0,u.y*460.0,u.z*16.0)+id*9.0)-0.5)), wipe=smoothstep(0.58,0.74,wf(vec3(q.x*6.0,u.y*22.0,u.z*3.0)+4.0+id*3.0)); pR+=(0.05*hl-0.07*wipe)*nk; col*=1.0-0.12*wipe; pH-=0.008*hl*nk;
      float cn=abs(wn(vec3(q.x*2.0,u.y*44.0,u.z*0.9)+2.0+id*5.0)-0.5), cf=fwidth(cn), cut=(1.0-smoothstep(0.002,0.010+cf,cn))*min(1.0,0.012/(cf+0.006))*smoothstep(0.56,0.66,wf(q*5.7+id*11.0+20.0))*smoothstep(0.35,0.60,abs(pn.x))*step(-0.05,vWear.x);
      float ed=(dt?0.0:vWear.x)+(fine-0.5)*0.22+(pa-0.5)*0.50+(wn(q*37.0)-0.5)*0.26, go=min(1.0,smoothstep(0.90,0.96,ed)+cut*0.62), dull=smoothstep(0.62,0.92,ed);
      col=mix(col,col*1.35+0.012,dull*0.55); col=mix(col,vec3(0.27,0.265,0.255)*(0.72+0.5*pa),go); pR+=mix(0.0,0.30-vSurf.x,go*0.8)+0.05*dull; pH-=0.12*go*nk; col=mix(col,vec3(0.105,0.092,0.076),up*0.30*smoothstep(0.30,0.70,pa*0.6+wf(q*17.0)*0.5)*(1.0-0.6*go)); pCoat=0.10*(1.0-go); }
    else if(kd==15){ vec3 a=abs(pn); vec2 g=(a.x>max(a.y,a.z)*0.9?q.zy:a.y>a.z?q.zx:q.yx)*60.0; vec4 s=squares(g,vWear.y,uLive.w+q.z*0.8); col=mix(col*0.4,col*(0.8+1.2*s.y*s.y),s.x); pGlow=uGlowA*s.x*s.z*(0.35+0.65*smoothstep(0.4,1.0,s.w))*0.45; pCoat=0.4; }
    else if(kd==10){ col*=mix(1.0,0.45+0.62*fA*fA,fNear); col=mix(col,col*vec3(0.62,0.58,0.52),smoothstep(0.45,0.75,pa)*0.6); }
    else if(kd==13){ col*=0.9+0.3*pa; } else if(kd==16){ float m=abs(vWear.y-0.5)*2.0; col=mix(col,vec3(0.050,0.047,0.043),smoothstep(0.62,0.3,m)*0.8); }
    else if(kd==2&&vWear.x>9.0){ float rw=vWear.y/0.0165, w=fract(vWear.x+0.5*mod(floor(rw),2.0))-0.5; vec2 h=vec2(w*6.2832*vWear.y/18.0,(fract(rw)-0.5)*0.0165); float d=length(h), fw=fwidth(vWear.y)+0.0002, o=1.0-smoothstep(0.0036-fw,0.0036+fw,d); col*=1.0-0.96*o; pR+=0.6*o; pH-=o*0.8*nk; }
    if(vWear.x>9.0&&(kd==17||kd==4)){ // pressed into the sheet in rows: round dents, one to every whole step of x, one row to every two of y. Bent light, not bent sheet; what a dot on the screen no longer shows goes over into roughness
      vec2 g=vec2(vWear.x,vWear.y*0.866), gx=dFdx(g), gy=dFdy(g), c=vec2(fract(g.x)-0.5,(fract(vWear.y*0.5)*2.0-1.0)*0.866); float det=gx.x*gy.y-gx.y*gy.x, px=max(length(gx),length(gy)), far=smoothstep(0.24,0.55,px), l=length(c), ro=l/0.42; vec3 v1=dFdx(-vViewPosition), v2=dFdy(-vViewPosition), q1=dFdx(q), q2=dFdy(q);
      c/=max(l,1e-4)*(abs(det)>1e-12?det:1.0)*0.018; float a=c.x*gy.y-c.y*gy.x, b=c.y*gx.x-c.x*gx.y, in0=1.0-smoothstep(0.90-px,1.0+px,ro), k=0.58*min(ro,1.0)*(1.0-smoothstep(0.80-px*0.5,1.02+px*0.5,ro))*(1.0-far); pN=-(v1*a+v2*b)*k;
      float cup=in0*(1.0-0.45*ro*ro), shelf=clamp(0.15-(q1.y*a+q2.y*b)*k*2.6,0.0,1.0), rim=smoothstep(0.80,0.98,ro)*(1.0-smoothstep(1.04,1.20,ro)), w1=wf(q*13.0+3.0), w2=wn(q*150.0); col*=1.0-(0.17+0.28*clamp((q1.y*a+q2.y*b)*k*2.6,0.0,1.0))*mix(cup,0.42,far);
      float silt=mix(cup*(0.35+shelf),0.30,far)*smoothstep(0.34,0.66,pa*0.55+w1*0.35+w2*0.14); col=mix(col,vec3(0.105,0.090,0.070),0.42*silt); pR+=0.16*silt+0.07*far;
      float bare=rim*(1.0-smoothstep(0.09,0.30,px))*smoothstep(0.46,0.72,w1*0.50+wn(q*61.0)*0.34+w2*0.10+pa*0.12); if(kd==17){ col=mix(col,vec3(0.27,0.265,0.255)*(0.7+0.5*pa),0.62*bare); pR+=(0.32-vSurf.x)*bare*0.7; } }
    if(vSurf.z<-0.5){ float d=abs(vSurf.z+1.0); if(vSurf.z<-1.5){ d=1.0; float st=floor(-vSurf.z-1.5); for(int i=0;i<5;i++) if(abs(uSeam[i].w-st)<0.5) d=min(d,abs(dot(q.yz,uSeam[i].xy)-uSeam[i].z)); } float e=1.0-smoothstep(0.0012,0.0022,d); col*=1.0-0.93*e; pCoat*=1.0-e; pGlow*=1.0-e; pR+=e*0.3; pH-=(1.0-smoothstep(0.0010,0.0042,d))*1.2*clamp(1.6-length(vViewPosition)/5.0,0.0,1.0); } // the gap between two panels
    // where it is used: grease and dust by the drive, bright where a knee or a boot goes, colour where it has been hot
    float g=0.0, dust=0.0; for(int i=0;i<3;i++){ vec4 G=uGrease[i]; float d=length(q.yz-G.xy); if(G.w<0.5) g=max(g,1.0-smoothstep(G.z*0.45,G.z,d+(pa-0.5)*G.z*0.7)); else dust=max(dust,1.0-smoothstep(G.z*0.5,G.z,d+(pa-0.5)*G.z*0.5)); }
    float low=smoothstep(0.62,0.14,q.y+(pa-0.5)*0.35), hold=1.0-(kd==17?0.64:0.35)*float(met); pDirt=clamp(low*smoothstep(0.42,0.68,wf(q*23.0)*0.5+pa*0.55)*0.62*hold+max(0.0,pn.y)*0.10*smoothstep(0.4,0.7,pa),0.0,0.8);
    if(vWheel>0.5){ g=0.0; dust=0.0; pDirt=smoothstep(0.38,0.70,pa*0.7+wf(q*31.0)*0.4)*0.34; } // a wheel keeps its own dirt, all the way round
    float rub=0.0; for(int i=0;i<2;i++){ vec4 G=uRub[i]; rub=max(rub,1.0-smoothstep(0.4,1.0,length((q.yz-G.xy)/vec2(G.z,G.w))+(pa-0.5)*0.4)); } rub*=smoothstep(0.35,0.8,abs(pn.x));
    float chip=smoothstep(0.80,0.87,wn(q*95.0))*smoothstep(0.35,0.8,pn.z)*smoothstep(0.75,0.35,q.y)*nk; if(kd==10||kd==6||kd==18) chip=0.0;
    if(uHeat.w>0.0&&met){ float h=1.0-smoothstep(uHeat.z*0.5,uHeat.z,length(q.yz-uHeat.xy)+(pa-0.5)*0.05); vec3 T=mix(mix(vec3(1.0),vec3(0.95,0.74,0.42),smoothstep(0.05,0.4,h)),mix(vec3(0.55,0.34,0.38),vec3(0.34,0.40,0.58),smoothstep(0.7,0.95,h)),smoothstep(0.4,0.75,h)); col*=mix(vec3(1.0),T,uHeat.w); }
    pR-=0.16*rub; col*=1.0+0.10*rub; pDirt*=1.0-0.8*rub; col=mix(col,met?col*0.5:col*0.72+0.05,chip*0.5); pR+=chip*0.18; pH-=chip*0.7;
    col=mix(col,vec3(0.055,0.048,0.040),dust*0.55*smoothstep(0.3,0.7,pa+0.15)); pR+=0.20*dust; float gl=g*smoothstep(0.30,0.62,pa*0.7+wf(q*27.0)*0.35); col=mix(col,vec3(0.013,0.011,0.009),gl*0.86); pR=mix(pR,0.34-vSurf.x,gl*0.8); pDirt*=1.0-gl; gOil=max(gOil,gl*0.55);
    col=mix(col,uDust*(0.40+0.35*gG.a),pDirt); pCoat*=1.0-min(1.0,pDirt*1.6+gl); diffuseColor.rgb=col; }
`;
// uniforms of one machine. live: front travel, back travel, crank angle, seconds; goes: how closed up, where the
// bars point / the lean, how hard it works, turn of the front hub. grease: [y, z, r, 0 chain grease | 1 brake dust]; rub: [y, z, ry, rz]; heat: [y, z, r, how much]
const four = (l, n) => Array.from({ length: n }, (_, i) => new THREE.Vector4(...(l[i] || [0, -9, 0.001, 0.001])));
export function poly(mat, { hub = [0, 0, 0], crank = [0, 0, 0], eye = [0, 0, 0], glow = 0xd8b26a, core = 0x101416, look = false, grease = [], rub = [], seams = [], heat = [0, 0, 1, 0] } = {}) {
  const U = { uLive: { value: new THREE.Vector4() }, uGoes: { value: new THREE.Vector4() }, uHub: { value: V3(hub) }, uCrank: { value: V3(crank) }, uEye: { value: V3(eye) }, uGlowA: { value: new THREE.Color(glow) }, uGlowB: { value: new THREE.Vector3(0, 1, 0) }, uWake: { value: null }, uCore: { value: new THREE.Color(core) }, uGrease: { value: four(grease, 3) }, uRub: { value: four(rub, 2) }, uSeam: { value: four(seams.map(([y, z, d, k]) => { const l = Math.hypot(y, z); return [y / l, z / l, d / l, k]; }), 5) }, uHeat: { value: new THREE.Vector4(...heat) } }, prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  U.uWake.value = U.uGlowB.value; // the same three numbers for the corners: x awake, z on the brakes
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r); Object.assign(sh.uniforms, U); const F = (a, b) => { if (!sh.fragmentShader.includes(a)) console.warn('poly: no', a); sh.fragmentShader = sh.fragmentShader.replace(a, b); };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${TURNED}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${MOVE}`).replace('vGW=gw.xyz;', 'vGW=rest;');
    const grain = sh.fragmentShader.includes('fNear'); // finish.js stays at home on a small machine: then there is nothing hollow and nothing near
    F('void main() {', `${grain ? '' : 'const float fA=1.0, fNear=0.0;\n'}${FRAG}\nvoid main() {`); F('float rk=vSurf.z;', `${LOOKS.replace(/\n/g, ' \n')}\n float rk=max(vSurf.z,0.0);`); F('roughnessFactor=vSurf.x;', 'roughnessFactor=vSurf.x+pR;'); if (!lvl.lean) F('gBump(normal,gG.a', 'gBump(normal,pH+gG.a*(vWear.z>0.5?1.0:0.12)'); // no relief there F('roughnessFactor+(gG.a-0.6)*0.35+gG.r*0.12', 'roughnessFactor+((gG.a-0.6)*0.35+gG.r*0.12)*pG'); F('gRustM=max(gRustM,dm);', 'gRustM=max(gRustM,max(dm,pDirt*0.85));');
    F('totalEmissiveRadiance+=vColor.rgb*vSurf.w;', `normal=normalize(normal+pN); totalEmissiveRadiance+=vColor.rgb*vSurf.w+pGlow;
        #if NUM_DIR_LIGHTS > 0
        if(pThin>0.0){ vec3 L=directionalLights[0].direction, VV=normalize(vViewPosition), nn=normalize(vNormal); float thr=pow(clamp(dot(VV,-normalize(L+nn*0.35))*0.5+0.5,0.0,1.0),3.0), wr=clamp((dot(nn,L)+0.55)/1.55,0.0,1.0);
          totalEmissiveRadiance+=diffuseColor.rgb*directionalLights[0].color*vec3(1.0,0.82,0.60)*pThin*(1.0-gRustM)*(0.050*thr+0.034*wr); }
        #endif`);
    if (mat.isMeshPhysicalMaterial) F('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat*=pCoat;\n#endif');
  };
  mat.customProgramCacheKey = () => `poly|${key}`; return (mat.userData.live = new Life(U, look));
}
// the few numbers a machine lives by; written every frame, nothing is made anew
class Life {
  constructor(U, look) { this.a = U.uLive.value; this.g = U.uGoes.value; this.b = U.uGlowB.value; this.look = look; this.wake = 0; }

  pose(angle, cf, cr, turn) { this.a.x = cf; this.a.y = cr; this.g.w = clamp(angle, -turn, turn); if (this.look) this.g.y = angle; }

  // v m/s, frac of its best, lean rad, push m/s2. At a walk the crank goes round with the wheel; faster than the eye it only looks busy
  work(dt, v, frac, lean, push) {
    const a = this.a, g = this.g, k = 1 - Math.exp(-dt * 3); this.wake += (frac - this.wake) * k; a.z = (a.z + 21 * Math.tanh((5.8 * v) / 21) * dt) % TAU; a.w = (a.w + dt * (0.12 + 1.3 * this.wake)) % 1000;
    g.x = this.wake; if (!this.look) g.y += (lean - g.y) * Math.min(1, dt * 9); g.z += (clamp(0.12 + 0.4 * frac + Math.max(0, push) * 0.14, 0, 1) - g.z) * Math.min(1, dt * 7); this.b.x = this.wake; this.b.z += (clamp(-push / 6.5, 0, 1) - this.b.z) * Math.min(1, dt * 8);
  }
}
