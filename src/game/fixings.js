import * as THREE from 'three';
import { h1, over, ss } from './fit.js';

// ---------------------------------------------------------------------------
// What a suit has a hundred of: cells of a honeycomb, rivets along an edge, threads
// that have grown over the leather, and the bands that hold two plates to each other.
// Each function here makes ONE geometry of all of them, cut on the body F (fit.js) that
// wears it, so a hundred rivets are one entry in the list and not a hundred.
//   => [{ g, si, sw, uv }], uv: what f.on(…) of a finish is given for that corner (suits.js, dyed)
// Where the pieces go is worked out once, on the first body, and kept by whoever asks (the
// `lay` of the caller): on the body that stands up they have to be the same ones.
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

// ---- where on somebody ------------------------------------------------------------------
// A place is [part, s, a] on a limb or the torso (fit.js), or [m, a, b] over a shoulder, m 1 left, -1 right (over in fit.js).
// => a function (x, y, h) => { p, d, si, sw }: that place, h metres off the body, which way out is, and whose bones it follows
//   frame(F, m): the shoulder's own frame. stay: it goes with that one bone and no other. skin: the nearest place on the skin itself and square to it,
//   for a strap over the top of a shoulder: hard things lie on the high spots of the body, a strap does not
export function ground(F, on, { stay = false, frame = null, skin = false } = {}) {
  if (typeof on === 'number') {
    const S = frame(F, on), dome = F.dome(on, S), out = { R: 0, w: new Float32Array(5), own: null }, R3 = new THREE.Matrix3().setFromMatrix4(S), d = V();
    return (a, b, h) => { d.set(...over(on, a, b, 1)); dome(d, out); const k = [0, 1, 2, 3, 4].sort((x, y) => out.w[y] - out.w[x]).slice(0, 4), sum = k.reduce((x, i) => x + out.w[i], 0) || 1, sw = k.map((i) => Math.round((out.w[i] / sum) * 255)); sw[0] += 255 - sw.reduce((x, y) => x + y, 0); return { p: d.clone().multiplyScalar(out.R + h).applyMatrix4(S), d: d.clone().applyMatrix3(R3).normalize(), si: k.map((i) => out.own[i]), sw }; };
  }
  const w = {}, [, limb, side] = on.match(/^(lowerarm|calf)_(.)$/) || [], home = limb || stay ? F.D.bi[on] : -1, above = limb ? F.D.bi[`${limb === 'calf' ? 'thigh' : 'upperarm'}_${side}`] : -1;
  return (s, a, h) => { const q = F.spot(on, s, a, skin ? 0 : h, w); if (skin) onto(F, q, h); const k = q.id * 4; return { p: q.p, d: q.d, si: [0, 1, 2, 3].map((c) => (stay || F.SI[k + c] === above ? home : F.SI[k + c])), sw: [0, 1, 2, 3].map((c) => F.SW[k + c]) }; };
}

// which way the skin faces at every corner of the body, also where two pieces of it meet
function normals(F) {
  if (F.facing) return F.facing; const { P, I } = F, n = P.length / 3, m = new Map(), who = new Int32Array(n), S = new Float32Array(P.length), a = V(), b = V(), c = V(); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; if (!m.has(k)) m.set(k, i); who[i] = m.get(k); }
  for (let t = 0; t < I.length; t += 3) { a.fromArray(P, I[t] * 3); b.fromArray(P, I[t + 1] * 3).sub(a); c.fromArray(P, I[t + 2] * 3).sub(a); b.cross(c); for (let k = 0; k < 3; k++) { const i = who[I[t + k]] * 3; S[i] += b.x; S[i + 1] += b.y; S[i + 2] += b.z; } }
  F.facing = new Float32Array(P.length); for (let i = 0; i < n; i++) a.fromArray(S, who[i] * 3).normalize().toArray(F.facing, i * 3); return F.facing;
}

const tri = new THREE.Triangle(), hit = V(), bary = V(); // q { p, d, id } goes to the nearest place on the skin, h metres off it
function onto(F, q, h) {
  const { P, I } = F, N = normals(F), p = q.p; let best = 1, at = -1; for (let t = 0; t < I.length; t += 3) { const i = I[t] * 3; if (Math.abs(P[i] - p.x) > 0.06 || Math.abs(P[i + 1] - p.y) > 0.06 || Math.abs(P[i + 2] - p.z) > 0.06) continue; tri.a.fromArray(P, i); tri.b.fromArray(P, I[t + 1] * 3); tri.c.fromArray(P, I[t + 2] * 3); tri.closestPointToPoint(p, hit); const l = hit.distanceToSquared(p); if (l < best) { best = l; at = t; } }
  if (at < 0) return; tri.a.fromArray(P, I[at] * 3); tri.b.fromArray(P, I[at + 1] * 3); tri.c.fromArray(P, I[at + 2] * 3); tri.closestPointToPoint(p, hit); if (!tri.getBarycoord(hit, bary)) return; q.d.set(0, 0, 0); [bary.x, bary.y, bary.z].forEach((m, k) => q.d.addScaledVector(hit.clone().fromArray(N, I[at + k] * 3), m)); q.d.normalize(); q.id = I[at + (bary.x > bary.y ? (bary.x > bary.z ? 0 : 2) : bary.y > bary.z ? 1 : 2)]; q.p.copy(hit).addScaledVector(q.d, h);
}

// corners and triangles as they come, and at the end a geometry
class Heap {
  constructor() { this.pos = []; this.nor = []; this.idx = []; this.si = []; this.sw = []; this.uv = []; }
  get n() { return this.pos.length / 3; }
  put(p, bones, uv) { this.pos.push(p.x, p.y, p.z); this.si.push(...bones.si); this.sw.push(...bones.sw); this.uv.push(uv); return this.n - 1; }
  // round: the corners brought their own directions to the light (nor), or they are worked out
  end() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setIndex(this.idx); if (this.nor.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); else g.computeVertexNormals(); return { g, si: new Uint8Array(this.si), sw: new Uint8Array(this.sw), uv: this.uv }; }
}

// ---- a honeycomb --------------------------------------------------------------------------
// A piece of the body rolled out flat, in metres: x round it from the angle `a`, s along it. The cells are laid out on that, so
// that a hexagon is one everywhere, on a flat chest as well as round an arm, and not wider where the limb is
function chart(F, part, a, s0, s1) {
  const n = 12, m = 30, step = 6, rows = Array.from({ length: n + 1 }, (_, j) => { const s = s0 + ((s1 - s0) * j) / n, line = (k) => { const o = [0]; let q = F.spot(part, s, a); for (let i = 1; i <= m; i++) { const p = F.spot(part, s, a + k * i * step); o.push(o[i - 1] + p.distanceTo(q)); q = p; } return o; }; return [line(1), line(-1)]; });
  const up = [0]; let q = F.spot(part, s0, a); for (let j = 1; j <= n; j++) { const p = F.spot(part, s0 + ((s1 - s0) * j) / n, a); up.push(up[j - 1] + p.distanceTo(q)); q = p; }
  const along = (l, x) => { let i = 0; while (i < m - 1 && l[i + 1] < x) i++; return (i + clamp((x - l[i]) / (l[i + 1] - l[i] || 1))) * step; };
  return { long: up[n], s: (y) => { let j = 0; while (j < n - 1 && up[j + 1] < y) j++; return s0 + ((s1 - s0) * (j + (y - up[j]) / (up[j + 1] - up[j] || 1))) / n; },
    a: (x, s) => { const f = clamp(((s - s0) / (s1 - s0)) * n, 0, n - 1e-4), j = Math.floor(f), t = f - j, k = x < 0 ? 1 : 0, w = Math.abs(x); return a + (k ? -1 : 1) * (along(rows[j][k], w) * (1 - t) + along(rows[j + 1][k], w) * t); },
    girth: (s) => { const f = clamp(((s - s0) / (s1 - s0)) * n, 0, n - 1e-4), j = Math.floor(f), t = f - j, k = (r) => r[0][m] + r[1][m]; return k(rows[j]) * (1 - t) + k(rows[j + 1]) * t; } };
}
// Which cells there are. size: how wide one is, grow(s, girth): times that, along the part. on(a, s, x, i, j): how much of a whole one lies there, 0 none
// => [[six corners and the middle, each (s, a)], how big, the number it has, its a and s], …]
export function cells(F, part, s0, s1, a, { size = 0.034, grow = null, on = () => 1 } = {}) {
  const C = chart(F, part, a, s0, s1), out = [], g0 = C.girth((s0 + s1) / 2), k = (s) => (grow ? grow(s, C.girth(s) / g0) : 1); let y = size * k(s0) * 0.56, j = 0; // the first and the last row are whole ones
  while (y < C.long - size * k(s1) * 0.5) { const here = y, s = C.s(y), w = size * k(s), half = C.girth(s) / 2, n = Math.ceil(half / w);
    for (let i = -n; i <= n; i++) { const x = (i + (j % 2 ? 0.5 : 0)) * w; if (Math.abs(x) > half - w * 0.4) continue; const b = C.a(x, s), big = on(b, s, x, i, j); if (big <= 0) continue; const at = (u, v) => { const q = C.s(clamp(here + v * w * big, 0, C.long)); return [q, C.a((x + u * w * big) * (k(q) / k(s)), q)]; };
      const R = 1 / Math.sqrt(3); out.push([Array.from({ length: 6 }, (_, c) => { const t = PI / 6 + (c * PI) / 3; return (f) => at(Math.cos(t) * R * f, Math.sin(t) * R * f); }), at(0, 0), big, j * 97 + i, b, s, w * big]); }
    y += w * 0.866 * 0.5; y += size * k(C.s(Math.min(y, C.long))) * 0.866 * 0.5; j++; }
  return out;
}
export function domed(m, a0, a1, b0, b1, { size = 0.028, r = 0.112, on = () => 1 } = {}) { // the same over a shoulder: nearly a ball, so its two angles do
  const out = [], w = size / r, mid = (a0 + a1) / 2; let j = 0; for (let B = b0 + w / 2; B < b1; B += w * 0.866, j++) { const b = B, n = Math.ceil((a1 - a0) / 2 / w); for (let i = -n; i <= n; i++) { const a = mid + (i + (j % 2 ? 0.5 : 0)) * w; if (a < a0 || a > a1) continue; const big = on(a, b); if (big <= 0) continue; const R = big / Math.sqrt(3); out.push([Array.from({ length: 6 }, (_, c) => { const t = PI / 6 + (c * PI) / 3; return (f) => [a + Math.cos(t) * R * f * w, b + Math.sin(t) * R * f * w]; }), [a, b], big, j * 97 + i, a, b, size * big]); } } return out;
}
// The plates themselves: a flat top with its own small tilt, and a slope all round down to where the next one begins. gap: how much of the way that is at the top, in metres
//   t: how thick, lie: how far off the body, lift(s): more, along the part. uv: [0 the top, 1 its edge, 2 down in the gap; number; a; s]
export function comb(at, list, t, { gap = 0.0042, lie = 0, lift = null, wild = 0.0009 } = {}) {
  const H = new Heap(); for (const [corner, mid, , id, a, s, w] of list) {
    const c = at(...mid, 0), more = lift ? lift(mid[0]) : 0, tilt = [h1(id, 1) - 0.5, h1(id, 2) - 0.5], up = lie + more + t + (h1(id, 3) - 0.5) * wild, f = 1 - gap / w, o = [0, 1, 2].map(() => []);
    for (let k = 0; k < 6; k++) { const h = PI / 6 + (k * PI) / 3, z = up + (tilt[0] * Math.cos(h) + tilt[1] * Math.sin(h)) * wild * 2.2, p = at(...corner[k](f), z).p, q = at(...corner[k](0.985), 0.0002 + lie).p; o[0].push(H.put(p, c, [0, id, a, s])); o[1].push(H.put(p, c, [1, id, a, s])); o[2].push(H.put(q, c, [2, id, a, s])); }
    for (let k = 1; k < 5; k++) H.idx.push(o[0][0], o[0][k], o[0][k + 1]); for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; H.idx.push(o[1][k], o[2][k], o[1][n], o[1][n], o[2][k], o[2][n]); }
  } return [facing(H.end(), at, list)];
}
// a limb on the other side is wound the other way round: look at the first piece, and turn all of them if it faces in
function facing(q, at, list) { if (!list.length) return q; const N = q.g.attributes.normal, d = at(...list[0][1], 0).d; if (N.getX(0) * d.x + N.getY(0) * d.y + N.getZ(0) * d.z < 0) { const I = q.g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; } return q; }

// ---- rivets -------------------------------------------------------------------------------
// Where they go: along the edges of a plate cut with the very same numbers (hard and pad in suits.js), `inset` metres in from it and
// about `every` metres apart, one in each corner. put(u, v): the place on the plate, 0 to 1 both ways, as shell() in fit.js has it. sides: l r b t, any of them
export function row(at, [x0, x1, y0, y1], turned, { cut = 0.22, long = 0.22, pin = 0.5, hem = null, t = 0.004, lie = 0, crown = 0, ridge = 0 } = {}, { every = 0.026, inset = 0.0085, sides = 'lrbt', skip = null } = {}) {
  const [c0, c1] = Array.isArray(cut) ? cut : [cut, cut], [l0, l1] = Array.isArray(long) ? long : [long, long], wide = (v) => 1 - c0 * Math.max(0, 1 - v / l0) - c1 * Math.max(0, 1 - (1 - v) / l1), lay = typeof lie === 'function' ? lie : () => lie;
  const put = (u, v) => { const x = pin + (u - pin) * wide(v), y = v + (hem ? hem(clamp(u), clamp(v)) : 0), h = t + lay(u, v) + crown * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2) + ridge * (1 - Math.abs(2 * u - 1)) * (1 - 0.5 * Math.abs(2 * v - 1)); return turned ? [y0 + (y1 - y0) * y, x0 + (x1 - x0) * x, h] : [x0 + (x1 - x0) * x, y0 + (y1 - y0) * y, h]; };
  const p = (q) => at(...q).p, far = (a, b) => p(a).distanceTo(p(b)), high = far(put(0.5, 0), put(0.5, 0.5)) + far(put(0.5, 0.5), put(0.5, 1)), dv = inset / high, du = (v) => inset / Math.max(1e-3, far(put(0, v), put(0.5, v)) + far(put(0.5, v), put(1, v)));
  const bend = [dv, ...(c0 > 0.03 && l0 > dv * 2 ? [l0] : []), ...(c1 > 0.03 && 1 - l1 < 1 - dv * 2 && 1 - l1 > l0 + 0.02 ? [1 - l1] : []), 1 - dv], out = [], seen = [];
  const run = (from, to) => { const path = Array.from({ length: 9 }, (_, i) => { const f = i / 8, v = from[1] + (to[1] - from[1]) * f, e = du(v), u = from[0] + (to[0] - from[0]) * f; return put(clamp(u, e, 1 - e), v); }), L = [0]; for (let i = 1; i < 9; i++) L.push(L[i - 1] + far(path[i - 1], path[i])); const n = Math.max(1, Math.round(L[8] / every));
    for (let k = 0; k <= n; k++) { const l = (L[8] * k) / n; let i = 0; while (i < 7 && L[i + 1] < l) i++; const f = (l - L[i]) / (L[i + 1] - L[i] || 1), q = path[i].map((x, c) => x + (path[i + 1][c] - x) * f), P = p(q); if (skip?.(q[0], q[1]) || seen.some((z) => z.distanceTo(P) < every * 0.55)) continue; seen.push(P); out.push(q); } };
  for (const [k, u] of [['l', 0], ['r', 1]]) if (sides.includes(k)) for (let i = 1; i < bend.length; i++) run([u, bend[i - 1]], [u, bend[i]]); if (sides.includes('b')) run([0, dv], [1, dv]); if (sides.includes('t')) run([0, 1 - dv], [1, 1 - dv]);
  return out;
}
// The rivets: a head hammered round over a washer, seven sides, no two quite alike. The corners say themselves which way they look, so that a head is round
// with one ring and a top. list: [x, y, h], h: how high the sheet is they go through. uv: [0 washer, 1 head; number]
export function rivets(at, list, r, { washer = 1.75, seg = 7 } = {}) {
  const H = new Heap(), x = V(), y = V(), p = V(), o = V(); list.forEach(([a, b, h], id) => {
    const q = at(a, b, h), d = q.d; x.set(h1(id, 5) - 0.5, h1(id, 6) - 0.5, h1(id, 7) - 0.5).cross(d).normalize(); y.crossVectors(d, x); const big = r * (0.9 + 0.2 * h1(id, 8)), ring = (R, up, kind, lean) => Array.from({ length: seg }, (_, k) => { const t = (k / seg) * 2 * PI; o.copy(x).multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)); H.nor.push(...p.copy(d).multiplyScalar(1 - lean).addScaledVector(o, lean).normalize().toArray()); return H.put(p.copy(q.p).addScaledVector(o, R).addScaledVector(d, up), q, [kind, id]); });
    const w = ring(big * washer, -0.0004, 0, 0.55), i = ring(big * 0.98, 0.0013, 0, 0.1), e = ring(big, 0.0009, 1, 0.75); H.nor.push(d.x, d.y, d.z); const top = H.put(p.copy(q.p).addScaledVector(d, big * 0.78), q, [1, id]);
    for (let k = 0; k < seg; k++) { const n = (k + 1) % seg; H.idx.push(w[k], w[n], i[k], w[n], i[n], i[k], e[k], e[n], top); }
  }); return [H.end()];
}

// ---- a band from one plate to the next ------------------------------------------------------
// It is laid over the places in `list`, each { p, d, si, sw } as ground() gives them: flat steel or webbing, w wide and t thick, with edges.
// It moves with the bones of the two places it is between. => [the band, what grips its two ends, the bolts through that]
//   clear(p): moves a place on the way that is too close to the body, for a band over a hollow with a shoulder in it (off, below)
//   finer(list, n): n times as many places on the way as were given
//   ends: which of the two has a grip. grip: [along, across, high] of it. stripe: how much of the width has a line painted down it. uv of the band: [0 flat, 1 edge, 2 the line; how far along]
export const off = (F, h) => { const q = { p: V(), d: V(), id: 0 }; return (p) => { onto(F, Object.assign(q, { p: q.p.copy(p) }), 0); const up = p.dot(q.d) - q.p.dot(q.d); if (up < h && up > -0.03) p.addScaledVector(q.d, h - up); }; }; // at least h metres off the skin
export const finer = (list, n) => list.slice(0, -1).flatMap((q, i) => { const C = [list[Math.max(0, i - 1)], q, list[i + 1], list[Math.min(list.length - 1, i + 2)]]; return Array.from({ length: n }, (_, j) => { const t = j / n; return q.map((x, k) => (typeof x === 'number' && k ? 0.5 * (2 * C[1][k] + (C[2][k] - C[0][k]) * t + (2 * C[0][k] - 5 * C[1][k] + 4 * C[2][k] - C[3][k]) * t * t + (3 * C[1][k] - C[0][k] - 3 * C[2][k] + C[3][k]) * t ** 3) : x)); }); }).concat([list[list.length - 1]]);
export function brace(list, w, t, { seg = 5, ends = 3, grip = [0.02, 0.008, 0.0062], bolt = 0.0036, stripe = 0, clear = null } = {}) {
  const path = new THREE.CatmullRomCurve3(list.map((q) => q.p), false, 'centripetal'), n = (list.length - 1) * seg, B = new Heap(), G = new Heap(), N = new Heap(), T = V(), d = V(), c = V(), p = V();
  const bones = (i, f) => { const m = new Map(); for (const [q, k] of [[list[i], 1 - f], [list[Math.min(list.length - 1, i + 1)], f]]) for (let e = 0; e < 4; e++) if (q.sw[e] * k > 0) m.set(q.si[e], (m.get(q.si[e]) || 0) + q.sw[e] * k); const L = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = L.reduce((a, b) => a + b[1], 0), sw = [0, 1, 2, 3].map((e) => Math.round(((L[e]?.[1] || 0) / sum) * 255)); sw[0] += 255 - sw.reduce((a, b) => a + b, 0); return { si: [0, 1, 2, 3].map((e) => L[e]?.[0] ?? 0), sw }; };
  const frame = (i, f) => { const u = (i + f) / (list.length - 1); path.getPoint(u, p); if (clear) clear(p); path.getTangent(u, T); d.copy(list[i].d).lerp(list[Math.min(list.length - 1, i + 1)].d, f); d.addScaledVector(T, -d.dot(T)).normalize(); c.crossVectors(d, T).normalize(); };
  const f0 = 0.5 - 0.0012 / w, z = stripe / 2, line = [[-0.5, 0, 1], [-0.5, t * 0.8, 1], [-0.5, t * 0.8, 1], [-f0, t, 0], ...(z ? [[-z, t, 0], [-z, t, 2], [z, t, 2], [z, t, 0]] : []), [f0, t, 0], [0.5, t * 0.8, 1], [0.5, t * 0.8, 1], [0.5, 0, 1]], quads = z ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 3, 4, 6];
  for (let k = 0; k <= n; k++) { const i = Math.min(list.length - 2, Math.floor(k / seg)), f = k / seg - i, b = bones(i, f); frame(i, f); const q = V(), at = (x, h, e) => B.put(q.copy(p).addScaledVector(c, x * w).addScaledVector(d, h), b, [e, k / n]); line.forEach((v) => at(...v));
    if (k) for (const e of quads) { const a = (k - 1) * line.length + e, z = a + line.length; B.idx.push(a, z, a + 1, z, z + 1, a + 1); } }
  const box = (b, [l, s, h], up) => { const f = 0.0016, q = V(), at = (x, y, z) => G.put(q.copy(p).addScaledVector(T, x).addScaledVector(c, y).addScaledVector(d, z), b, [0, 0]), L = l / 2, W = w / 2 + s / 2, ring = (e, z) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * (L - e), y * (W - e), z]), low = ring(0, up), mid = ring(0, up + h - f), top = ring(f, up + h), quad = (A) => { const [i, j, k, m] = A.map((v) => at(...v)); G.idx.push(i, j, k, i, k, m); }; for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; quad([low[k], low[m], mid[m], mid[k]]); quad([mid[k], mid[m], top[m], top[k]]); } quad(top); };
  for (const [on, i, f, k] of [[ends & 1, 0, 0, 1], [ends & 2, list.length - 2, 1, -1]]) if (on) { frame(i, f); T.normalize(); p.addScaledVector(T, k * grip[0] * 0.32); const b = bones(i, f); box(b, grip, -0.002);
    const x = c.clone(), D = d.clone(), t0 = T.clone(), o = p.clone(); for (const s of [-1, 1]) { const m = o.clone().addScaledVector(x, s * (w / 2 + grip[1] / 2 - bolt * 1.5)).addScaledVector(D, grip[2] - 0.002); const ring = (R, up) => Array.from({ length: 6 }, (_, e) => { const a = (e / 6) * 2 * PI; return N.put(V().copy(m).addScaledVector(t0, Math.cos(a) * R).addScaledVector(x, Math.sin(a) * R).addScaledVector(D, up), b, [1, 0]); }), a0 = ring(bolt, -0.0004), a1 = ring(bolt * 0.86, bolt * 0.75), a2 = ring(bolt * 0.86, bolt * 0.75); for (const [u, v] of [[a0, a1]]) for (let e = 0; e < 6; e++) { const z = (e + 1) % 6; N.idx.push(u[e], u[z], v[e], u[z], v[z], v[e]); } for (let e = 1; e < 5; e++) N.idx.push(a2[0], a2[e], a2[e + 1]); } }
  return ends ? [B.end(), G.end(), N.end()] : [B.end()];
}

// ---- along an outline -------------------------------------------------------------------------
// A rim beaten over the edge of a plate, or a line painted along it: list: [x, y, h], a loop, round the middle one; prof: [[how far in, how far up], …] its
// section, from outside in. rough: how unevenly it was beaten, in metres. uv: [which of the section, how far round, number]
export function hoop(at, list, prof, { rough = 0 } = {}) {
  const Q = list.map((q) => at(...q)), n = Q.length, H = new Heap(), mid = Q.reduce((m, q) => m.add(q.p), V()).multiplyScalar(1 / n), A = V(), B = V(), c = V(), p = V(), ways = Q.map((q, i) => { A.copy(q.p).sub(Q[(i + n - 1) % n].p).normalize(); B.copy(Q[(i + 1) % n].p).sub(q.p).normalize(); const k = 1 / Math.max(0.55, Math.sqrt(Math.max(0, (1 + A.dot(B)) / 2))); c.crossVectors(q.d, A.add(B).normalize()); if (c.dot(B.copy(mid).sub(q.p)) < 0) c.negate(); return c.clone().multiplyScalar(k); });
  for (let j = 0; j < prof.length - 1; j++) for (const e of [0, 1]) for (let i = 0; i < n; i++) { const [x, y] = prof[j + e], z = rough * (h1(i, 21) - 0.5); H.put(p.copy(Q[i].p).addScaledVector(ways[i], x + (y > 0.001 ? z : 0)).addScaledVector(Q[i].d, y + (y > 0.001 ? rough * 0.8 * (h1(i, 22) - 0.5) : 0)), Q[i], [j + e, i / n, i]); }
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * 2 * n + i, b = j * 2 * n + ((i + 1) % n); H.idx.push(a, b, a + n, b, b + n, a + n); }
  const g = H.end(), N = g.g.attributes.normal, m = (prof.length > 2 ? 2 : 0) * n; let k = 0; for (let i = 0; i < n; i++) k += Q[i].d.dot(A.fromBufferAttribute(N, m + i)); if (k < 0) { const I = g.g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; } return [g];
}

// the edge of a plate cut with the same numbers as a loop of [x, y, h], for hoop: n places across and as many as it needs down the sides
export function outline([x0, x1, y0, y1], turned, { cut = 0.22, long = 0.22, pin = 0.5, hem = null } = {}, n = 4) {
  const [c0, c1] = Array.isArray(cut) ? cut : [cut, cut], [l0, l1] = Array.isArray(long) ? long : [long, long], wide = (v) => 1 - c0 * Math.max(0, 1 - v / l0) - c1 * Math.max(0, 1 - (1 - v) / l1), vs = [0, l0, ...(1 - l1 - l0 > 0.3 ? [(l0 + 1 - l1) / 2] : []), ...(1 - l1 > l0 + 0.02 ? [1 - l1] : []), 1], put = (u, v) => { const x = pin + (u - pin) * wide(v), y = v + (hem ? hem(u, v) : 0); return turned ? [y0 + (y1 - y0) * y, x0 + (x1 - x0) * x, 0] : [x0 + (x1 - x0) * x, y0 + (y1 - y0) * y, 0]; };
  return [...Array.from({ length: n + 1 }, (_, i) => put(i / n, 0)), ...vs.slice(1).map((v) => put(1, v)), ...Array.from({ length: n }, (_, i) => put(1 - (i + 1) / n, 1)), ...vs.slice(1, -1).reverse().map((v) => put(0, v))];
}
// the same loop so many metres further in, along the body: [s, a, h] of a part
export function inset(F, part, list, d) {
  const n = list.length, m = list.reduce((x, q) => x + q[0], 0) / n, o = list.reduce((x, q) => x + q[1], 0) / n, up = F.spot(part, m - 0.1, o).distanceTo(F.spot(part, m + 0.1, o)) / 0.2, k = (s) => { let l = 0, p = F.spot(part, s, o - 30); for (let i = 1; i <= 6; i++) { const q = F.spot(part, s, o - 30 + i * 10); l += q.distanceTo(p); p = q; } return l / 60; };
  const W = list.map(([s]) => k(s)), P = list.map(([s, a], i) => [(a - o) * W[i], (s - m) * up]), turn = Math.sign(P.reduce((x, p, i) => { const q = P[(i + 1) % n]; return x + p[0] * q[1] - q[0] * p[1]; }, 0)), way = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  return list.map(([, , h], i) => { const a = way(P[(i + n - 1) % n], P[i]), b = way(P[i], P[(i + 1) % n]), t = way([0, 0], [a[0] + b[0], a[1] + b[1]]), f = (d * turn) / Math.max(0.5, Math.sqrt(Math.max(0, (1 + a[0] * b[0] + a[1] * b[1]) / 2))), s = m + (P[i][1] + t[0] * f) / up; return [s, o + (P[i][0] - t[1] * f) / k(s), h]; });
}
export function between(at, A, B) { // paint from one loop to the other
  const H = new Heap(), n = A.length; for (const L of [A, B]) L.forEach((q, i) => { const z = at(...q); H.nor.push(z.d.x, z.d.y, z.d.z); H.put(z.p, z, [L === A ? 0 : 1, i / n]); }); const a = V().fromArray(H.pos, 0), e = V().fromArray(H.pos, 3).sub(a), f = V().fromArray(H.pos, n * 3).sub(a), flip = e.cross(f).dot(V().fromArray(H.nor, 0)) < 0;
  for (let i = 0; i < n; i++) { const b = (i + 1) % n; if (flip) H.idx.push(i, i + n, b, b, i + n, b + n); else H.idx.push(i, b, i + n, b, b + n, i + n); } return [H.end()];
}

// ---- threads ---------------------------------------------------------------------------------
// Something has grown over the leather: thick cords, from them threads that wander off, branch and cross, and here and there one that
// has let go. Everything is laid out by dice that always fall the same way, on the part rolled out flat.
//   cords: [[[s, a], …], …] the thick ones, by hand. n: how many threads, from: other places they may start [[s, a, which way in degrees], …]. long: metres
//   on(s, a): may one lie there. h: how far off the body the ground is there, a number or (s, a) => one. loose: how many of a hundred let go
// => [[points [s, a, h], how thick at its root, a number], …]
export function threads(F, part, s0, s1, { cords = [], from = [], n = 60, long = [0.05, 0.14], thick = [0.0007, 0.0014], cord = 0.0027, on = () => true, h = 0.001, loose = 9, seed = 1, step = 0.013, fork = 0.45, wide = 0.9 } = {}) {
  let k = seed * 1000; const die = () => h1(++k, 7), len = F.spot(part, s0, 90).distanceTo(F.spot(part, s1, 90)) / (s1 - s0), around = new Map(), girth = (s) => { const q = Math.round(s * 24); if (!around.has(q)) { let l = 0, p = F.spot(part, q / 24, 0); for (let i = 1; i <= 24; i++) { const z = F.spot(part, q / 24, i * 15); l += z.distanceTo(p); p = z; } around.set(q, l); } return around.get(q); }, high = typeof h === 'function' ? h : () => h, out = [];
  const go = (s, a, dir, l, r, lift, depth) => { const pts = [], m = Math.max(2, Math.round(l / step)), turn = (die() - 0.5) * 0.5; let w = dir, veer = turn * 0.3; for (let i = 0; i <= m; i++) { if (s < s0 || s > s1 || !on(s, a)) break; const e = i / m, off = lift ? ss(0.45, 1, e) * lift : 0; pts.push([s, a, high(s, a) + r * 0.35 + off]); if (i > 1 && i < m - 1 && depth < 2 && die() < fork * 0.45) go(s, a, w + (die() < 0.5 ? -1 : 1) * (0.45 + 0.6 * die()), l * (1 - e) * (0.5 + 0.6 * die()), r * 0.72, die() * 100 < loose ? 0.004 + 0.008 * die() : 0, depth + 1); veer = veer * 0.7 + (die() - 0.5) * wide * 0.7; w += veer; s += (Math.cos(w) * step) / len; a += ((Math.sin(w) * step) / girth(s)) * 360; } if (pts.length > 2) out.push([pts, r, k]); };
  for (const q of cords) { const bend = new THREE.CatmullRomCurve3(q.flatMap(([x, y], i) => (i ? [V((x + q[i - 1][0]) / 2 + (die() - 0.5) * 0.03, 0, (y + q[i - 1][1]) / 2 + (die() - 0.5) * 9), V(x, 0, y)] : [V(x, 0, y)]))); out.push([bend.getPoints((q.length - 1) * 3 + 1).map((v) => [v.x, v.z, high(v.x, v.z) + cord * 0.35]), cord * (0.8 + 0.4 * die()), k, true]); }
  const starts = [...from, ...cords.flatMap((q) => Array.from({ length: Math.max(2, Math.round((n / Math.max(1, cords.length)) * 0.9)) }, () => { const f = die() * (q.length - 1.001), i = Math.floor(f), t = f - i, [s2, a2] = q[i], [s3, a3] = q[i + 1]; return [s2 + (s3 - s2) * t, a2 + (a3 - a2) * t, (Math.atan2(((a3 - a2) / 360) * girth(s2), (s3 - s2) * len) + (die() < 0.5 ? -1 : 1) * (0.35 + 0.9 * die())) * (180 / PI)]; }))];
  for (let i = 0; i < n && starts.length; i++) { const [s, a, dir] = starts[Math.floor(die() * starts.length)]; go(s, a, (dir * PI) / 180, long[0] + (long[1] - long[0]) * die(), thick[0] + (thick[1] - thick[0]) * die() ** 2, die() * 100 < loose ? 0.006 + 0.012 * die() : 0, 0); }
  return out;
}
// Spun: a cord is half round, a thread is a ribbon as wide as a hair is thick whose sides lean away, so the light goes over it as over something round. uv: [0 a thread, 1 a cord; how far along; number]
export function spun(at, list, round = 0.8) {
  const H = new Heap(), T = V(), c = V(), v = V(), m = V(), lay = (p, x, d, up, lean, b, uv) => { H.nor.push(...m.copy(d).multiplyScalar(1 - Math.abs(lean) * 0.35).addScaledVector(c, lean).normalize().toArray()); return H.put(v.copy(p).addScaledVector(c, x).addScaledVector(d, up), b, uv); };
  for (const [pts, r, id, thick] of list) { const Q = pts.map((q) => at(...q)), n = Q.length; let was = null; Q.forEach((q, i) => { const e = i / (n - 1), R = r * (thick ? 0.12 + 0.88 * Math.sin(PI * Math.min(1, 0.1 + e * 0.9)) ** 0.8 : 1 - 0.75 * e); T.copy(Q[Math.min(n - 1, i + 1)].p).sub(Q[Math.max(0, i - 1)].p).normalize(); c.crossVectors(q.d, T).normalize(); const uv = [thick ? 1 : 0, e, id]; // to its left, seen from above
      const row = thick ? [lay(q.p, -R, q.d, -R * 0.4, -1.1, q, uv), lay(q.p, -R * 0.5, q.d, R * 0.75, -0.45, q, uv), lay(q.p, R * 0.5, q.d, R * 0.75, 0.45, q, uv), lay(q.p, R, q.d, -R * 0.4, 1.1, q, uv)] : [lay(q.p, -R, q.d, 0, -round, q, uv), lay(q.p, R, q.d, 0, round, q, uv)];
      if (was) for (let k = 0; k < row.length - 1; k++) H.idx.push(was[k], row[k], was[k + 1], row[k], row[k + 1], was[k + 1]); was = row; }); }
  return [H.end()];
}
// The same threads as a picture that goes on for ever, for the skin of the suit itself (rider.js, HYPHAE): red few and long, green more of them, blue a mat of the
// finest, alpha how thick the mat is. Drawn once, when somebody first wears it
let web = null;
export function webbing() {
  if (web) return web; const N = 512, a = new Uint8Array(N * N * 4); let k = 0; const die = () => h1(++k, 19), M = N - 1;
  const draw = (c, x, y, w, l, r, depth) => { const n = Math.round(l / 0.8); let veer = 0; for (let i = 0; i < n; i++) { const e = i / n, R = Math.max(0.55, r * (1 - 0.7 * e)), b = Math.ceil(R + 1), X = Math.round(x), Y = Math.round(y); for (let v = -b; v <= b; v++) for (let u = -b; u <= b; u++) { const d = Math.hypot(X + u - x, Y + v - y), o = (((Y + v) & M) * N + ((X + u) & M)) * 4 + c, z = clamp(R + 0.6 - d) * (0.6 + 0.4 * Math.sqrt(clamp(1 - (d / (R + 0.6)) ** 2))) * 255 * Math.min(1, (1 - e) * 5); if (z > a[o]) a[o] = z; }
    if (depth < 3 && die() < 1.6 / n) draw(c, x, y, w + (die() < 0.5 ? -1 : 1) * (0.4 + 0.6 * die()), l * (1 - e) * (0.5 + 0.7 * die()), R * 0.8, depth + 1); veer = veer * 0.96 + (die() - 0.5) * 0.024; w += veer; x += Math.cos(w) * 0.8; y += Math.sin(w) * 0.8; } };
  for (const [c, n, l, r] of [[0, 18, 440, 1.9], [1, 70, 260, 1.25], [2, 330, 170, 0.95]]) for (let i = 0; i < n; i++) draw(c, die() * N, die() * N, die() * 2 * PI, l * (0.5 + die()), r * (0.7 + 0.6 * die()), 0);
  for (let i = 0; i < N * N; i++) a[i * 4 + 3] = Math.max(a[i * 4], a[i * 4 + 1], a[i * 4 + 2] * 0.8);
  web = new THREE.DataTexture(a, N, N); web.wrapS = web.wrapT = THREE.RepeatWrapping; web.minFilter = THREE.LinearMipmapLinearFilter; web.magFilter = THREE.LinearFilter; web.generateMipmaps = true; web.anisotropy = 4; web.needsUpdate = true; return web;
}
// the long ones once more, 128 to the side, for somebody made of cubes: a thread is as wide as a cube there
let coarse = null;
export function webBlocks() { if (coarse) return coarse; const a = webbing().image.data; coarse = new Uint8Array(128 * 128); for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const k = (y >> 2) * 128 + (x >> 2), v = a[(y * 512 + x) * 4]; if (v > coarse[k]) coarse[k] = v; } return coarse; }
