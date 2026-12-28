// What bone is made with here: a solid said as distances (limbs of changing thickness, melted into each other), its skin,
// and that skin with as many triangles as it needs. Everything is said for one side, x > 0; the other side is its mirror image.
// Nothing of this runs in the game: see grow.mjs.
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- lines --------------------------------------------------------------------------------
// a smooth line through points of any number of coordinates, centripetal; the first three are where it is
export function curve(P, sub = 6) {
  if (P.length < 3 || sub < 2) return P; const n = P.length, D = P[0].length, d3 = (a, b) => Math.sqrt(Math.max(1e-6, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]))), out = [];
  const ext = (a, b) => a.map((v, i) => (i < 3 ? 2 * v - b[i] : v)), Q = [ext(P[0], P[1]), ...P, ext(P[n - 1], P[n - 2])];
  for (let i = 1; i < n; i++) { const [a, b, c, e] = [Q[i - 1], Q[i], Q[i + 1], Q[i + 2]], t0 = 0, t1 = t0 + d3(a, b), t2 = t1 + d3(b, c), t3 = t2 + d3(c, e);
    for (let k = 0; k < sub; k++) { const t = mix(t1, t2, k / sub), L = (p, q, u, v) => p.map((x, j) => (x * (v - t) + q[j] * (t - u)) / (v - u)), A1 = L(a, b, t0, t1), A2 = L(b, c, t1, t2), A3 = L(c, e, t2, t3), B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3), r = L(B1, B2, t1, t2); for (let j = 3; j < D; j++) r[j] = mix(b[j], c[j], sst(0, 1, k / sub)); out.push(r); } }
  out.push(P[n - 1]); return out;
}

// ---- the solid ----------------------------------------------------------------------------
// ops, one after the other: { k, add: [chains], melt } joins, { k, cut: [chains] } takes away. A chain is { p: [[x, y, z, r]...], n, flat }:
// n, flat: a blade, flat = its thickness against its width. e: how its section is carved, 2 an ellipse, 1 a diamond, in between a ridge that is still
// round enough to polish. k: how far chains of one op reach for each other; melt: the op and what is there already
// Or { plate: [[y, z]...], x: [x0, y0, z0, per y, per z], t, c }: a flat piece with straight sides, half as thick as t says, its edges broken by c, its corners
// rounded by r; flare: it gets wider with x, by so much, from its inner face on. lie: it
// is drawn from above, as [x, z], and the list says how high it is: [y0, x0, z0, per x, per z]
export class Solid {
  constructor() { this.ops = []; }
  add(k, chains, melt = k) { this.ops.push({ cut: false, k, melt, L: chains.map(pack) }); return this; }
  cut(k, chains) { this.ops.push({ cut: true, k, melt: k, L: chains.map(pack) }); return this; }
  box() { const B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const o of this.ops) if (!o.cut) for (const c of o.L) for (const s of c.s) for (const t of [0, 1]) for (let a = 0; a < 3; a++) { const v = s[a] + s[4 + a] * t, r = s[3] + s[7] * t + 0.025; B[a] = Math.min(B[a], v - r); B[a + 3] = Math.max(B[a + 3], v + r); } return B; }
  near(x, y, z, reach) { const ops = []; for (const o of this.ops) { const m = reach + 0.012 + 5 * o.k + o.melt, L = []; for (const c of o.L) { const s = c.s.filter((q) => bound(q, x, y, z) < m); if (s.length) L.push({ ...c, s }); } if (L.length) ops.push({ ...o, L }); } return ops; }
}
const pack = ({ p, n = null, flat = 1, e = 2, plate = null, lie = false, x = null, t = 0, c = 0.004, r: round = 0, flare = 0 }) => {
  if (plate) { const L = round ? inset(plate, round) : plate, g = [0, 1].map((a) => L.reduce((m, q) => m + q[a], 0) / L.length), xc = x[0] + x[3] * (g[0] - x[1]) + x[4] * (g[1] - x[2]), R = Math.max(...plate.map((q) => Math.hypot(q[0] - g[0], q[1] - g[1]))) + t * (1 + 2 * flare) + Math.abs(x[3]) * 0.2 + Math.abs(x[4]) * 0.2;
    return { s: [[...(lie ? [g[0], xc] : [xc, g[0]]), g[1], R, 0, 0, 0, 0, 0]], n: null, flat: 1, e: 2, plate: { L, x, t, c, r: round, flare, lie, k: 1 / Math.hypot(1, x[3], x[4]) } }; }
  const m = n ? 1 / Math.hypot(...n) : 0, s = []; if (p.length === 1) p = [p[0], p[0]]; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; s.push([a[0], a[1], a[2], a[3], ...d, b[3] - a[3], q > 1e-10 ? 1 / q : 0]); } return { s, n: n && n.map((v) => v * m), flat, e }; };
const bound = (o, x, y, z) => { const px = x - o[0], py = y - o[1], pz = z - o[2], h = clamp((px * o[4] + py * o[5] + pz * o[6]) * o[8], 0, 1), a = px - o[4] * h, b = py - o[5] * h, c = pz - o[6] * h; return Math.sqrt(a * a + b * b + c * c) - Math.max(o[3], o[3] + o[7]); };
function one(o, c, x, y, z) {
  const px = x - o[0], py = y - o[1], pz = z - o[2], h = clamp((px * o[4] + py * o[5] + pz * o[6]) * o[8], 0, 1), qx = px - o[4] * h, qy = py - o[5] * h, qz = pz - o[6] * h, r = o[3] + o[7] * h, qq = qx * qx + qy * qy + qz * qz;
  if (!c.n) return Math.sqrt(qq) - r; const n = c.n, dn = qx * n[0] + qy * n[1] + qz * n[2], t = r * c.flat, dp = Math.max(0, qq - dn * dn); if (c.e !== 2) { const a = Math.abs(dn) / t, b = Math.sqrt(dp) / r, w = Math.pow(Math.pow(a, c.e) + Math.pow(b, c.e), 1 / c.e); if (w < 1e-3) return -t; return (w - 1) / Math.hypot(Math.pow(a / w, c.e - 1) / t, Math.pow(b / w, c.e - 1) / r); } const k0 = Math.sqrt(dp / (r * r) + (dn * dn) / (t * t)); if (k0 < 1e-6) return -t; return (k0 * (k0 - 1)) / Math.sqrt(dp / (r * r * r * r) + (dn * dn) / (t * t * t * t));
}
const flatly = ({ L, x: o, t, c, r, k, flare }, x, y, z) => { // the outline first: how far to its nearest side, less than nothing within
  let m = 1e9, w = 1; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const a = L[i], b = L[j], eu = b[0] - a[0], ev = b[1] - a[1], u = y - a[0], v = z - a[1], h = clamp((u * eu + v * ev) / (eu * eu + ev * ev), 0, 1), p = u - eu * h, q = v - ev * h; m = Math.min(m, p * p + q * q); const A = z >= a[1], B = z < b[1], C = eu * v > ev * u; if ((A && B && C) || (!A && !B && !C)) w = -w; }
  const X = x - o[0] - o[3] * (y - o[1]) - o[4] * (z - o[2]), e = (w * Math.sqrt(m) - r - flare * Math.max(0, X + t)) / Math.hypot(1, flare), f = Math.abs(X) * k - t; return e > 0 && f > 0 ? Math.hypot(e, f) : Math.max(e, f, (e + f + c) * 0.7071); };
// every side of an outline moved inwards, all by d or each by its own
export function inset(P, d) { const n = P.length; let A = 0; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; A += p[0] * q[1] - p[1] * q[0]; } const L = P.map((p, i) => { const q = P[(i + 1) % n], u = q[0] - p[0], v = q[1] - p[1], m = Math.sign(A) / Math.hypot(u, v), a = -v * m, b = u * m; return [a, b, a * p[0] + b * p[1] + (Array.isArray(d) ? d[i] : d)]; });
  return P.map((_, i) => { const p = L[(i + n - 1) % n], q = L[i], D = p[0] * q[1] - p[1] * q[0]; return [(p[2] * q[1] - q[2] * p[1]) / D, (p[0] * q[2] - q[0] * p[2]) / D]; }); }
const chain = (c, x, y, z) => { if (c.plate) return c.plate.lie ? flatly(c.plate, y, x, z) : flatly(c.plate, x, y, z); let d = 1e3; for (const s of c.s) { const e = one(s, c, x, y, z); if (e < d) d = e; } return d; };
export function at(ops, x, y, z) {
  x = Math.abs(x); let d = 1; for (const o of ops) {
    let m = 1e3; const E = []; for (const c of o.L) { const e = chain(c, x, y, z); E.push(e); if (e < m) m = e; } let s = 0; for (const e of E) s += Math.exp((m - e) / o.k); const u = m - o.k * Math.log(s), k = o.melt;
    if (o.cut) { const h = Math.max(k - Math.abs(d + u), 0) / k; d = Math.max(d, -u) + h * h * k * 0.25; } else { const h = Math.max(k - Math.abs(d - u), 0) / k; d = Math.min(d, u) - h * h * k * 0.25; } }
  return d;
}

// ---- its skin (surface nets), for x >= 0. Corners on the middle plane lie exactly on it
export function skin(S, h) {
  const B = S.box(), C = 6, nx = Math.ceil((B[3] + h) / h / C) * C + 1, ny = Math.ceil((B[4] - B[1]) / h / C) * C + 1, nz = Math.ceil((B[5] - B[2]) / h / C) * C + 1, X = (i) => (i - 0.5) * h, Y = (j) => B[1] + j * h, Z = (k) => B[2] + k * h, ix = (i, j, k) => i + nx * (j + ny * k), F = new Float32Array(nx * ny * nz).fill(1), hd = (h * C * Math.sqrt(3)) / 2, lists = new Map(), key = (i, j, k) => Math.floor(i / C) + 1024 * (Math.floor(j / C) + 1024 * Math.floor(k / C));
  for (let k = 0; k < nz; k += C) for (let j = 0; j < ny; j += C) for (let i = 0; i < nx; i += C) { const x = X(i + C / 2), y = Y(j + C / 2), z = Z(k + C / 2), ops = S.near(x, y, z, hd + 0.03), d = ops.length ? at(ops, x, y, z) : 1, on = Math.abs(d) < hd * 1.6 + 0.012; if (on) lists.set(key(i, j, k), ops);
    for (let c = k; c < Math.min(nz, k + C); c++) for (let b = j; b < Math.min(ny, j + C); b++) for (let a = i; a < Math.min(nx, i + C); a++) F[ix(a, b, c)] = on ? at(ops, X(a), Y(b), Z(c)) : d; }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], ao = [], th = [], idx = [], mid = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float64Array(8);
  for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    let s = 0; for (let q = 0; q < 8; q++) { v[q] = F[ix(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (v[q] < 0) s++; } if (!s || s === 8) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t); n++; }
    x = i ? X(i + x / n) : 0; y = Y(j + y / n); z = Z(k + z / n); const l = S.near(x, y, z, 0.045), e = 0.0015, f = (p, q, r) => at(l, p, q, r); let gx, gy, gz; const grad = () => { gx = i ? f(x + e, y, z) - f(x - e, y, z) : 0; gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); const m = Math.hypot(gx, gy, gz) || 1; gx /= m; gy /= m; gz /= m; };
    for (let it = 0; it < 2; it++) { grad(); const d = clamp(f(x, y, z), -h * 0.7, h * 0.7); x -= gx * d; y -= gy * d; z -= gz * d; } grad();
    // how hollow it is here (light from all round, near and further), and how thick the wall is
    let o = 0, w = 0; for (const [r, q] of [[0.008, 1], [0.018, 1], [0.034, 0.8]]) { for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = Math.abs(gx) < 0.8 ? [1, 0, 0] : [0, 1, 0], t1 = [gy * u[2] - gz * u[1], gz * u[0] - gx * u[2], gx * u[1] - gy * u[0]], m = 1 / Math.hypot(...t1), c = t1.map((p) => p * m), t2 = [gy * c[2] - gz * c[1], gz * c[0] - gx * c[2], gx * c[1] - gy * c[0]], g = 1 / Math.hypot(1, a, b), D = [0, 1, 2].map((i2) => ([gx, gy, gz][i2] + c[i2] * a + t2[i2] * b) * g); o += q * clamp(at(S.near(x, y, z, r + 0.02), x + D[0] * r, y + D[1] * r, z + D[2] * r) / (r * g), 0, 1); w += q; } }
    id[ix(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx, gy, gz); ao.push(o / w); th.push(clamp(-f(x - gx * 0.02, y - gy * 0.02, z - gz * 0.02) / 0.02, 0, 1)); mid.push(i === 0);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
  for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) { const s = F[ix(i, j, k)] < 0;
    if (s !== F[ix(i + 1, j, k)] < 0) quad(id[ix(i, j - 1, k - 1)], id[ix(i, j, k - 1)], id[ix(i, j, k)], id[ix(i, j - 1, k)], s);
    if (s !== F[ix(i, j + 1, k)] < 0) quad(id[ix(i - 1, j, k - 1)], id[ix(i - 1, j, k)], id[ix(i, j, k)], id[ix(i, j, k - 1)], s);
    if (s !== F[ix(i, j, k + 1)] < 0) quad(id[ix(i - 1, j - 1, k)], id[ix(i, j - 1, k)], id[ix(i, j, k)], id[ix(i - 1, j, k)], s); }
  return parts({ pos, nor, idx, ao, th, mid });
}
// bits that hang in the air are not bone: only what is joined to the biggest piece stays
function parts(M) { const n = M.ao.length, up = Int32Array.from({ length: n }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < M.idx.length; i += 3) { const a = root(M.idx[i]); up[root(M.idx[i + 1])] = a; up[root(M.idx[i + 2])] = a; } const c = new Map(); for (let i = 0; i < n; i++) c.set(root(i), (c.get(root(i)) || 0) + 1); const L = [...c].sort((a, b) => b[1] - a[1]), out = L.filter(([, k]) => k < L[0][1] * 0.04); if (out.length) { const bad = new Set(out.map(([r]) => r)); const J = []; for (let i = 0; i < M.idx.length; i += 3) if (!bad.has(root(M.idx[i]))) J.push(M.idx[i], M.idx[i + 1], M.idx[i + 2]); M.idx = J; } M.pieces = L.length; M.loose = out.map(([r, k]) => [k, M.pos[r * 3].toFixed(2), M.pos[r * 3 + 1].toFixed(2), M.pos[r * 3 + 2].toFixed(2)].join(' ')); return M; }

// ---- fewer triangles: the cheapest edge folds up into one of its ends, over and over (error quadrics). No corner moves,
// so what is left is a selection of the corners there were, and the light build is a selection of those
export function collapse({ pos, nor, idx, ao, th, mid }, want) {
  const n = pos.length / 3, Q = new Float64Array(n * 10), T = Int32Array.from(idx), m = T.length / 3, dead = new Uint8Array(m), of = Array.from({ length: n }, () => []), ver = new Int32Array(n), gone = new Uint8Array(n); let left = m;
  const face = (a, b, c) => { const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2], vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  for (let t = 0; t < m; t++) { const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2]; let [x, y, z] = face(a, b, c); const l = Math.hypot(x, y, z) || 1e-12, w = l / 2; x /= l; y /= l; z /= l; const d = -(x * pos[a * 3] + y * pos[a * 3 + 1] + z * pos[a * 3 + 2]), q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d]; for (const v of [a, b, c]) { of[v].push(t); for (let i = 0; i < 10; i++) Q[v * 10 + i] += q[i] * w; } }
  const err = (a, b) => { const x = pos[b * 3], y = pos[b * 3 + 1], z = pos[b * 3 + 2], q = (i) => Q[a * 10 + i] + Q[b * 10 + i], e = q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9), l2 = (x - pos[a * 3]) ** 2 + (y - pos[a * 3 + 1]) ** 2 + (z - pos[a * 3 + 2]) ** 2, k = 1 - (nor[a * 3] * nor[b * 3] + nor[a * 3 + 1] * nor[b * 3 + 1] + nor[a * 3 + 2] * nor[b * 3 + 2]); return Math.max(0, e) + l2 * l2 * (0.002 + 0.05 * k); };
  const H = [], up = (o) => { let i = H.length; H.push(o); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= o[0]) break; H[i] = H[p]; i = p; } H[i] = o; }, pop = () => { const o = H[0], e = H.pop(); if (H.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= e[0]) break; H[i] = H[c]; i = c; } H[i] = e; } return o; };
  const push = (a, b) => { const x = mid[a] && !mid[b] ? 1e9 : err(a, b), y = mid[b] && !mid[a] ? 1e9 : err(b, a); if (x <= y) { if (x < 1e8) up([x, a, b, ver[a], ver[b]]); } else if (y < 1e8) up([y, b, a, ver[b], ver[a]]); }; for (let t = 0; t < m; t++) for (let e = 0; e < 3; e++) { const a = T[t * 3 + e], b = T[t * 3 + ((e + 1) % 3)]; if (a < b || (mid[a] && mid[b])) push(a, b); }
  while (left > want && H.length) { const [, a, b, va, vb] = pop(); if (gone[a] || gone[b] || ver[a] !== va || ver[b] !== vb) continue;
    const ring = new Set(), other = new Set(); let share = 0; for (const t of of[a]) if (!dead[t]) { let has = false; for (let e = 0; e < 3; e++) { ring.add(T[t * 3 + e]); if (T[t * 3 + e] === b) has = true; } if (has) share++; } for (const t of of[b]) if (!dead[t]) for (let e = 0; e < 3; e++) other.add(T[t * 3 + e]); let both = 0; for (const v of ring) if (v !== a && v !== b && other.has(v)) both++; if (both !== share || share < 1 || (mid[a] && share !== 1)) continue;
    let ok = true; for (const t of of[a]) { if (dead[t]) continue; const v = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]]; if (v.includes(b)) continue; const o = face(...v), w = face(...v.map((q) => (q === a ? b : q))), l = Math.hypot(...o) * Math.hypot(...w); if (o[0] * w[0] + o[1] * w[1] + o[2] * w[2] < l * 0.35 || l < 1e-16) { ok = false; break; } } if (!ok) continue;
    for (const t of of[a]) { if (dead[t]) continue; const i = t * 3; if (T[i] === b || T[i + 1] === b || T[i + 2] === b) { dead[t] = 1; left--; } else { for (let e = 0; e < 3; e++) if (T[i + e] === a) T[i + e] = b; of[b].push(t); } }
    gone[a] = 1; for (let i = 0; i < 10; i++) Q[b * 10 + i] += Q[a * 10 + i]; ver[b]++; of[b] = of[b].filter((t) => !dead[t]); const near = new Set(); for (const t of of[b]) for (let e = 0; e < 3; e++) if (T[t * 3 + e] !== b) near.add(T[t * 3 + e]); for (const v of near) push(b, v); }
  const id = new Int32Array(n).fill(-1), out = { pos: [], nor: [], idx: [], ao: [], th: [], mid: [], was: [] }; for (let t = 0; t < m; t++) if (!dead[t]) for (let e = 0; e < 3; e++) { const v = T[t * 3 + e]; if (id[v] < 0) { id[v] = out.ao.length; for (let h = 0; h < 3; h++) { out.pos.push(pos[v * 3 + h]); out.nor.push(nor[v * 3 + h]); } out.ao.push(ao[v]); out.th.push(th[v]); out.mid.push(mid[v]); out.was.push(v); } out.idx.push(id[v]); } return out;
}

// ---- a net laid over a solid rounds its edges off. Every corner goes to where the faces round it, each taken straight on, come nearest to meeting: onto the edge
export function crisp(M, S, h) {
  const n = M.ao.length, Q = new Float64Array(n * 9), T = M.idx, P = M.pos, e = 0.0006;
  for (let t = 0; t < T.length; t += 3) { const [a, b, c] = [T[t] * 3, T[t + 1] * 3, T[t + 2] * 3], p = [0, 1, 2].map((i) => (P[a + i] + P[b + i] + P[c + i]) / 3), l = S.near(...p, 0.03), f = at(l, ...p), g = [0, 1, 2].map((i) => { const u = [...p], v = [...p]; u[i] += e; v[i] -= e; return at(l, ...u) - at(l, ...v); }), m = 1 / (Math.hypot(...g) || 1), N = g.map((v) => v * m), d = N[0] * p[0] + N[1] * p[1] + N[2] * p[2] - f;
    for (const k of [T[t], T[t + 1], T[t + 2]]) { const q = k * 9, r = d - N[0] * P[k * 3] - N[1] * P[k * 3 + 1] - N[2] * P[k * 3 + 2]; Q[q] += N[0] * N[0]; Q[q + 1] += N[0] * N[1]; Q[q + 2] += N[0] * N[2]; Q[q + 3] += N[1] * N[1]; Q[q + 4] += N[1] * N[2]; Q[q + 5] += N[2] * N[2]; Q[q + 6] += N[0] * r; Q[q + 7] += N[1] * r; Q[q + 8] += N[2] * r; } }
  for (let k = 0; k < n; k++) { const q = k * 9, w = 0.06, a = Q[q] + w + (M.mid[k] ? 1e6 : 0), b = Q[q + 1], c = Q[q + 2], d = Q[q + 3] + w, g = Q[q + 4], i = Q[q + 5] + w, D = a * (d * i - g * g) - b * (b * i - g * c) + c * (b * g - d * c), [u, v, z] = [Q[q + 6], Q[q + 7], Q[q + 8]];
    let x = (u * (d * i - g * g) - b * (v * i - g * z) + c * (v * g - d * z)) / D, y = (a * (v * i - g * z) - u * (b * i - g * c) + c * (b * z - v * c)) / D, o = (a * (d * z - v * g) - b * (b * z - v * c) + u * (b * g - d * c)) / D; const m = Math.min(1, (h * 0.7) / (Math.hypot(x, y, o) || 1)); if (M.mid[k]) x = 0; P[k * 3] += x * m; P[k * 3 + 1] += y * m; P[k * 3 + 2] += o * m; } return M;
}

// ---- how the surface bends at a point: 0.5 flat, towards 1 where it stands out and gets rubbed, towards 0 in a corner, where it stays dirty
export const bend = (S, p, N, r = 0.007) => { const l = S.near(...p, 0.04), a = Math.abs(N[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0], d = a[0] * N[0] + a[1] * N[1], u = a.map((v, i) => v - N[i] * d), m = 1 / Math.hypot(...u), U = u.map((v) => v * m), V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]]; let f = 0;
  for (let i = 0; i < 8; i++) { const c = Math.cos(i * 0.7854) * r, s = Math.sin(i * 0.7854) * r, q = p.map((v, k) => v + U[k] * c + V[k] * s); f += at(l, Math.abs(q[0]), q[1], q[2]); } return clamp(0.5 + ((f / 8 - at(l, ...p)) / r) * 1.7, 0, 1); };

// ---- a corner on a ridge belongs to both sides of it: one normal for each side, read off the solid a little way into the triangles there, so that a
// straight edge stays an edge however few triangles are left. light: the triangles of the light build, as corners of M -> the same, as corners of what comes out
export function ridges(M, light, S, { deep = 0.0018, same = 0.935 } = {}) {
  const n = M.ao.length, V = Array.from({ length: n }, () => []), P = (v) => [M.pos[v * 3], M.pos[v * 3 + 1], M.pos[v * 3 + 2]], e = 0.0009, w = [], T = M.idx;
  const grad = (l, x, y, z) => { const g = [at(l, x + e, y, z) - at(l, x - e, y, z), at(l, x, y + e, z) - at(l, x, y - e, z), at(l, x, y, z + e) - at(l, x, y, z - e)], m = 1 / (Math.hypot(...g) || 1); return g.map((q) => q * m); };
  for (let t = 0; t < T.length; t += 3) { const p = [0, 1, 2].map((i) => P(T[t + i])), c = [0, 1, 2].map((a) => (p[0][a] + p[1][a] + p[2][a]) / 3), f = [0, 1, 2].map((a) => { const [b, d] = [(a + 1) % 3, (a + 2) % 3]; return (p[1][b] - p[0][b]) * (p[2][d] - p[0][d]) - (p[1][d] - p[0][d]) * (p[2][b] - p[0][b]); }), A = Math.hypot(...f) || 1e-12;
    for (let i = 0; i < 3; i++) { const v = T[t + i], d = [0, 1, 2].map((a) => c[a] - p[i][a]), l = Math.hypot(...d) || 1, k = Math.min(0.4, deep / l), q = [0, 1, 2].map((a) => p[i][a] + d[a] * k); let N = grad(S.near(...q, 0.03), ...q); if (N[0] * f[0] + N[1] * f[1] + N[2] * f[2] < A * 0.5) N = f.map((o) => o / A); if (M.mid[v]) { N[0] = 0; const m = 1 / (Math.hypot(...N) || 1); N = N.map((o) => o * m); }
      const L = V[v]; let g = L.find((h) => (h.s[0] * N[0] + h.s[1] * N[1] + h.s[2] * N[2]) / (Math.hypot(...h.s) || 1) > same); if (!g) L.push((g = { v, s: [0, 0, 0], id: -1 })); for (let a = 0; a < 3; a++) g.s[a] += N[a] * (0.2 + Math.sqrt(A)); w.push(g); } }
  const B = V.map((L, v) => { const a = [0, 1, 2].map((i) => L.reduce((q, g) => q + g.s[i], 0)), m = 1 / (Math.hypot(...a) || 1); return L.length ? bend(S, P(v), a.map((q) => q * m)) : 0; }), o = { pos: [], nor: [], idx: [], ao: [], th: [] }; for (const g of w) { if (g.id < 0) { g.id = o.ao.length; const m = 1 / Math.hypot(...g.s); o.pos.push(...P(g.v)); o.nor.push(...g.s.map((q) => q * m)); o.ao.push(M.ao[g.v]); o.th.push(B[g.v]); } o.idx.push(g.id); } // the last four bits: how it bends
  const low = []; for (let t = 0; t < light.length; t += 3) { const p = [0, 1, 2].map((i) => P(light[t + i])), f = [0, 1, 2].map((a) => { const [b, d] = [(a + 1) % 3, (a + 2) % 3]; return (p[1][b] - p[0][b]) * (p[2][d] - p[0][d]) - (p[1][d] - p[0][d]) * (p[2][b] - p[0][b]); }); for (let i = 0; i < 3; i++) { let b = null, k = -2; for (const g of V[light[t + i]]) { const d = (g.s[0] * f[0] + g.s[1] * f[1] + g.s[2] * f[2]) / Math.hypot(...g.s); if (!b || d > k) { b = g; k = d; } } low.push(b.id); } }
  return [o, low];
}

// ---- into as few bytes as it goes: corners in the order they are met, each said as how far it is from the one before
export const STEP = 8192;
export function bytes(M, light) {
  const o = [], vi = (v) => { while (v > 127) { o.push((v & 127) | 128); v >>>= 7; } o.push(v); }, zz = (v) => vi(v < 0 ? -v * 2 - 1 : v * 2), n = M.ao.length;
  vi(n); vi(M.idx.length); vi(light.length); const q = [0, 0, 0]; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { const v = Math.round(M.pos[i * 3 + a] * STEP); zz(v - q[a]); q[a] = v; }
  for (let i = 0; i < n; i++) { let [x, y, z] = [0, 1, 2].map((a) => M.nor[i * 3 + a]); const l = Math.abs(x) + Math.abs(y) + Math.abs(z); x /= l; y /= l; if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; o.push(Math.round((x * 0.5 + 0.5) * 255), Math.round((y * 0.5 + 0.5) * 255), (Math.round(M.ao[i] * 15) << 4) | Math.round(M.th[i] * 15)); }
  let top = 0; for (const v of M.idx) { vi(top - v); if (v === top) top++; } let p = 0; for (const v of light) { zz(v - p); p = v; } return Uint8Array.from(o);
}
