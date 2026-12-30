import { graded, mul, mixc, clamp, vec } from './bitoCast.js';

// ---------------------------------------------------------------------------
// A honeycomb pressed into a curved skin (VERSION TEN, bitoTen.js): the flanks of its hull and the covers of
// its motors. Hexagons A across with a narrow rib between them. A cell is a pan pressed in, with sloping
// walls; where there is something to see behind it the bottom has been punched out and a ledge of it is
// left. Towards the edges the pans get shallower and keep their bottoms, and what no whole cell
// fits into stays plain skin.
//   skin()    a surface as a net of corners, each with its place in the pattern, its light, colour and wear
//   comb()    the pattern on that surface. cut() takes the cells out of it, press() puts the pans in
// ---------------------------------------------------------------------------
export const A = 0.100, P = 0.108, ROW = P * 0.8660254; // metres: across the flats, from cell to cell, from row to row
const T6 = [0, 1, 2, 3, 4, 5].map((k) => ((k * 2 + 1) * Math.PI) / 6), K = 1 / 0.8660254, ROUND = 0.13; // where the corners of a cell are; how much of a side its round corners take
const clip = (Q, a, b) => { // what lies to the left of the line from a to b
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Q.map((q) => dx * (q[1] - a[1]) - dy * (q[0] - a[0])), O = []; if (d.every((v) => v >= -1e-9)) return Q; if (d.every((v) => v <= 1e-9)) return [];
  for (let i = 0; i < Q.length; i++) { const j = (i + 1) % Q.length; if (d[i] >= 0) O.push(Q[i]); if (d[i] > 0 !== d[j] > 0 && d[i] !== d[j]) { const t = d[i] / (d[i] - d[j]); O.push(Q[i].map((v, k) => v + (Q[j][k] - v) * t)); } } return O;
};
const less = (Ps, C) => { const N = []; for (const p of Ps) { if (within(p, C).length < 3) { N.push(p); continue; } let q = p; for (let i = 0; i < C.length && q.length > 2; i++) { const e = C[i], g = C[(i + 1) % C.length], o = clip(q, g, e); if (o.length > 2) N.push(o); q = clip(q, e, g); } } return N; }; // what is left of some pieces outside of one that has no dents
const within = (Q, C) => { let R = Q; for (let i = 0; i < C.length && R.length; i++) R = clip(R, C[i], C[(i + 1) % C.length]); return R; }, away = (p, c) => { let m = 0; for (const t of T6) m = Math.max(m, (p[0] - c[0]) * Math.cos(t - Math.PI / 6) + (p[1] - c[1]) * Math.sin(t - Math.PI / 6)); return m; };
// triangles between corners that lie round a hole or a face, the way their light falls
export function fan(T, v) { const p = (k) => [T.p[k * 3], T.p[k * 3 + 1], T.p[k * 3 + 2]], o = p(v[0]); let n = [0, 0, 0]; for (let i = 1; i + 1 < v.length; i++) n = vec.add(n, vec.cross(vec.sub(p(v[i]), o), vec.sub(p(v[i + 1]), o))); let d = 0; for (const k of v) d += n[0] * T.n[k * 3] + n[1] * T.n[k * 3 + 1] + n[2] * T.n[k * 3 + 2]; for (let i = 1; i + 1 < v.length; i++) if (d > 0) T.i.push(v[0], v[i], v[i + 1]); else T.i.push(v[0], v[i + 1], v[i]); }
export const strip = (T, a, b, round = false) => { for (let i = 0; i + (round ? 0 : 1) < a.length; i++) { const j = (i + 1) % a.length; fan(T, [a[i], a[j], b[j], b[i]]); } };

// Which lines of a net can be left out: it is halved again and again, each time across the way it bends more, until every
// piece of it is as good as flat, tol metres and so many degrees (bend: 1 less their cosine). A corner in the middle of a longer edge moves onto that edge, so nothing gapes.
// Returns the pieces [i0, i1, j0, j1]; what is left of the corners is marked `on`. ring: the last line of j is the first
function calm(C, nu, nv, tol, bend, ring) {
  const w = nv + 1, N = C.length, U = new Float64Array(N), V = new Float64Array(N), P = new Float64Array(N * 9), far = (a, b) => Math.hypot(P[a * 9] - P[b * 9], P[a * 9 + 1] - P[b * 9 + 1], P[a * 9 + 2] - P[b * 9 + 2]); C.forEach((q, k) => { P.set(q.p, k * 9); P.set(q.n, k * 9 + 3); P[k * 9 + 6] = q.x || 0; if (q.uv) P.set(q.uv, k * 9 + 7); });
  for (let i = 0, k = 0; i <= nu; i++) for (let j = 0; j <= nv; j++, k++) { if (i) U[k] = U[k - w] + far(k, k - w); if (j) V[k] = V[k - 1] + far(k, k - 1); }
  const out = [], q = new Float64Array(9), bad = (i0, i1, j0, j1) => { const a = i0 * w + j0, b = i1 * w + j0, c = i1 * w + j1, d = i0 * w + j1; let along = 0, over = 0; // how far off it is between its corners, each way
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const u = i > i0 && i < i1, v = j > j0 && j < j1; if (!u && !v) continue; const k = i * w + j, e = i0 * w + j, g = i * w + j0, s = u ? (U[k] - U[e]) / (U[i1 * w + j] - U[e] || 1) : i === i0 ? 0 : 1, t = v ? (V[k] - V[g]) / (V[i * w + j1] - V[g] || 1) : j === j0 ? 0 : 1; let l = 0; for (let h = 0; h < 9; h++) { q[h] = (P[a * 9 + h] * (1 - s) + P[b * 9 + h] * s) * (1 - t) + (P[d * 9 + h] * (1 - s) + P[c * 9 + h] * s) * t; if (h > 2 && h < 6) l += q[h] * q[h]; } l = Math.sqrt(l) || 1; const m = k * 9, dx = P[m] - q[0], dy = P[m + 1] - q[1], dz = P[m + 2] - q[2], edge = i === 0 || i === nu || (!ring && (j === 0 || j === nv)), flat = Math.abs(dx * P[m + 3] + dy * P[m + 4] + dz * P[m + 5]), turn = 1 - (P[m + 3] * q[3] + P[m + 4] * q[4] + P[m + 5] * q[5]) / l, z = Math.max((edge ? Math.hypot(dx, dy, dz) : flat) / tol, turn / bend, Math.abs(P[m + 6] - q[6]) / 0.12, (Math.abs(P[m + 7] - q[7]) + Math.abs(P[m + 8] - q[8])) / 0.002); if (u) along = Math.max(along, z * (v ? 0.5 : 1)); if (v) over = Math.max(over, z * (u ? 0.5 : 1)); if (u && v && z > 1 && along <= 1 && over <= 1) along = over = z; }
    return [along, over]; }, half = (i0, i1, j0, j1) => { const [a, b] = bad(i0, i1, j0, j1); if (a <= 1 && b <= 1) out.push([i0, i1, j0, j1]); else if (i1 - i0 > 1 && (a >= b || j1 - j0 < 2)) { const m = (i0 + i1) >> 1; half(i0, m, j0, j1); half(m, i1, j0, j1); } else { const m = (j0 + j1) >> 1; half(i0, i1, j0, m); half(i0, i1, m, j1); } }; half(0, nu, 0, nv);
  const twin = (k) => (!ring ? -1 : k % w === 0 ? k + nv : k % w === nv ? k - nv : -1), on = (k) => { C[k].on = true; const t = twin(k); if (t >= 0) C[t].on = true; }, L = []; for (const [a, b, c, d] of out) { for (const [i, j] of [[a, c], [b, c], [b, d], [a, d]]) on(i * w + j); if (b - a > 1) for (const j of [c, d]) L.push([a * w + j, w, b - a]); if (d - c > 1) for (const i of [a, b]) L.push([i * w + c, 1, d - c]); }
  L.sort((a, b) => b[2] - a[2]); for (const [k, step, n] of L) { const a = C[k], b = C[k + n * step], D = vec.sub(b.p, a.p), l = vec.dot(D, D) || 1; for (let h = 1; h < n; h++) { const c = C[k + h * step]; if (!c.on) continue; const s = clamp(vec.dot(vec.sub(c.p, a.p), D) / l, 0, 1), o = { p: vec.lerp(a.p, b.p, s), n: vec.unit(vec.lerp(a.n, b.n, s)), x: (a.x || 0) * (1 - s) + (b.x || 0) * s }; if (c.uv) o.uv = [a.uv[0] + (b.uv[0] - a.uv[0]) * s, a.uv[1] + (b.uv[1] - a.uv[1]) * s]; Object.assign(c, o); const t = twin(k + h * step); if (t >= 0) Object.assign(C[t], o); } }
  return out;
}
// at(i, j) -> { p, n, c, x, uv }: a corner of the net, i 0..nu, j 0..nv. f: its finish, or f(corner). G: a comb to cut out of it. tol: leave out what is flat (calm()). Returns the corners, those in use are `on`
export function skin(T, nu, nv, at, f, { lot = 0.5, G = null, tol = 0, bend = 0.0034, ring = false } = {}) {
  const C = [], one = (q, p, n, c, x) => T.v(...p, ...vec.unit(n), c, q.f || f, x, lot), w = nv + 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) C.push(at(i, j));
  const L = []; if (tol && !graded()) L.push(...calm(C, nu, nv, tol, bend, ring)); else for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) L.push([i, i + 1, j, j + 1]);
  for (const q of C) q.id = -1; const own = (q) => (q.id < 0 ? (q.id = one(q, q.p, q.n, q.c, q.x || 0)) : q.id);
  for (const [i0, i1, j0, j1] of L) { const q = [C[i0 * w + j0], C[i1 * w + j0], C[i1 * w + j1], C[i0 * w + j1]]; if (!G || !G.near(q.map((a) => a.uv))) { fan(T, q.map(own)); continue; }
    G.cut(q.map((a) => [...a.uv, ...a.p, ...a.n, ...a.c, a.x || 0]), (R) => fan(T, R.map((a) => one(q[0], a.slice(2, 5), a.slice(5, 8), a.slice(8, 11), a[11])))); }
  return C;
}

// G.cells: [{ net: the middle of the ribs round it, land: what is left of the skin inside that, in pieces }]. Gives G its near() and its cut()
export function cutter(G, hole = []) {
  const box = (Q) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const q of Q) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); } return [a, b, c, d]; }; for (const k of G.cells) for (const q of k.land) q.box = box(q); for (const h of hole) h.box = box(h); const meets = (b, [a, c, d, e]) => b[0] < c && b[1] > a && b[2] < e && b[3] > d;
  for (const k of G.cells) k.box = box(k.net);
  G.near = (Q) => { const B = box(Q), [a, b, c, d] = B, hit = G.cells.filter((k) => meets(k.box, B)); return hit.length || hole.some((h) => meets(h.box, [a, b, c, d])) ? hit : null; };
  // Q: corners [u, v, whatever else a corner carries, the last of it wear]. fn(corners) for every piece of it that is left
  G.cut = (Q, fn) => { if (Q.reduce((s, p, i) => { const q = Q[(i + 1) % Q.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) < 0) Q = [...Q].reverse(); let on = [Q]; for (const h of hole) if (meets(h.box, box(Q))) on = less(on, h); for (const q of on) some(q, fn); };
  const some = (Q, fn) => { let rest = [Q]; const z = Q[0].length - 1, B = box(Q);
    for (const k of G.near(Q) || []) { for (const q of k.land) { if (q.box[0] > B[1] || q.box[1] < B[0] || q.box[2] > B[3] || q.box[3] < B[2]) continue; const R = within(Q, q); if (R.length > 2) fn(R.map((p) => { if (k.shape) { const w = q.w(p); p = k.shape([...p], w, q); p[z] = Math.max(p[z], w ** 3 * 0.72); return p; } const w = k.bare(p); if (w <= p[z]) return p; p = [...p]; p[z] = w; return p; })); } // the rib round the cell, bare where hands and knees have been
      for (const q of k.nets || [k.net]) rest = less(rest, q); } for (const p of rest) if (p.length > 2) fn(p); }; // and what is left outside all of them
  return G;
}
// on(u, v): the point of the surface at a place in the pattern; cells: [[u, v, { deep, ledge, ... }]], ledge 0: closed. k: size of the whole pattern. hole: pieces without dents, counterclockwise, that something else fills
export function comb(on, cells, k = 1, hole = []) {
  const a0 = (A / 2) * k, net = (P / 2) * k, lite = graded(), G = { on, a0, cells: [] }, to = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (const [u, v, pan] of cells) { const c = [u, v], ring = (r) => T6.map((t) => [u + Math.cos(t) * r * K, v + Math.sin(t) * r * K]), T = ring(a0), O = ring(net), R = [], land = [];
    T.forEach((t, i) => { const p = T[(i + 5) % 6], q = T[(i + 1) % 6], a = lite ? t : to(t, p, ROUND), b = lite ? t : to(t, q, ROUND), e = (w) => [Math.cos(T6[i] + w), Math.sin(T6[i] + w)]; if (lite) R.push([t, e(0)]); else { R.push([a, e(-Math.PI / 12)], [b, e(Math.PI / 12)]); land.push([O[i], a, b].reverse()); } land.push([O[i], O[(i + 1) % 6], lite ? q : to(q, t, ROUND), b]); });
    const rim = R.map(([p]) => on(...p)), o = vec.lerp([0, 0, 0], rim.reduce((a, p) => vec.add(a, p), [0, 0, 0]), 1 / rim.length); let n = [0, 0, 0]; rim.forEach((p, i) => { n = vec.add(n, vec.cross(vec.sub(p, o), vec.sub(rim[(i + 1) % rim.length], o))); }); n = vec.unit(n); if (n[0] < 0) n = n.map((v) => -v);
    G.cells.push({ c, land, net: O, rim, six: T.map((p) => on(...p)), o, n, pan }); }
  for (const q of G.cells) q.bare = (p) => clamp(1 - (away(p, q.c) - a0) / (net - a0), 0, 1) * 0.84;
  cutter(G, hole);
  // f: finish of the skin; look(cell): colour; hint(cell): of what stands behind it; dust: what lies in the bottom of a pan. Its rim has round corners, further down they run into one
  G.press = (T, f, look, { lot = 0.5, hint = null, dust = [0.095, 0.067, 0.042] } = {}) => { for (const q of G.cells) {
    const { o, n, pan } = q, c = look(q), { deep = 0.018, ledge = 0.004 } = pan, wall = Math.min(0.007 * k, deep * 0.55) + 0.0025, flat = (d) => vec.add(d, n, -vec.dot(d, n)), tint = (N, w) => mixc(mul(c, w), dust, clamp(N[1], 0, 1) * 0.5 + 0.06);
    const rows = (P) => { const D = P.map((p) => vec.sub(p, o)), E = D.map((d) => vec.unit(flat(d))), slope = E.map((e) => vec.add(vec.add([0, 0, 0], e, -deep), n, wall)); return { slope, inw: E.map((e) => e.map((v) => -v)), face: E.map(() => n), at: (s, h, N, x, w, level = true) => D.map((d, i) => { const m = vec.unit(N[i]); return T.v(...vec.add(vec.add(o, level ? flat(d) : d, (a0 - s) / a0), n, -h), ...m, tint(m, w), f, x, lot); }) }; }, A6 = rows(q.six);
    if (lite) { const soft = A6.slope.map((s) => vec.add(vec.unit(s), n, 1.1)); strip(T, A6.at(-0.001, 0.0008, soft, 0.6, 0.85, false), A6.at(wall, deep, soft, 0, 0.40), true); /* walls that look the way the skin does: the copies for far away (lod.js) gather them into one with it */ const low = A6.at(wall, deep, A6.face, 0, ledge ? 0.10 : 0.62); if (!ledge || !hint) { fan(T, low); continue; } const mid = T.v(...vec.add(o, n, -deep), ...n, hint(q), f, 0, lot); low.forEach((a, i) => fan(T, [mid, a, low[(i + 1) % 6]])); continue; } // from afar: a dark bottom with the colour of what is behind it in the middle
    const R = rows(q.rim), top = R.at(-0.0010, 0.0009, R.face, 0.80, 1, false), lip = R.at(0.0022, 0.0022, R.slope.map((s) => vec.add(vec.unit(s), n, 0.9)), 0.90, 1, false), foot = A6.at(wall, deep, ledge ? A6.slope : A6.slope.map((s) => vec.add(vec.unit(s), n, 1.6)), ledge ? 0.12 : -1, 0.60); strip(T, top, lip, true);
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; fan(T, [lip[i * 2], lip[i * 2 + 1], foot[i]]); fan(T, [lip[i * 2 + 1], lip[j * 2], foot[j], foot[i]]); }
    if (!ledge) { const mid = A6.at(a0 * 0.45, deep * 1.16, A6.face, -1, 0.92); strip(T, foot, mid, true); fan(T, mid); continue; } // a dimple: the bottom goes on sinking a little
    strip(T, A6.at(wall, deep, A6.face, 0.2, 0.66), A6.at(wall + ledge, deep, A6.face, 0.92, 0.80), true); strip(T, A6.at(wall + ledge, deep, A6.inw, 0.96, 0.70), A6.at(wall + ledge, deep + 0.0032, A6.inw, 0.5, 0.40), true); } };
  return G;
}
