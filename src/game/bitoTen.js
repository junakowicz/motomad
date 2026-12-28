import * as THREE from 'three';
import { CLS } from './finish.js';
import { Lump, graded, outline, of, FIN, poly, seal, rgb, mul, mixc, mix, clamp, vec, TAU, WHEEL, FLAP, GILL } from './bitoCast.js';

// ---------------------------------------------------------------------------
// VERSION TEN: the third machine out of the works below Mothercap (bitoBikes.js). A motor in
// each hub and one long low hull hung between them, from the steering head back over the
// saddle to a tail that comes down over the back wheel. The hull is folded and cut like a
// stone: flat planes with sharp edges between them, long ones along the body, small ones
// where the wheels are.
//   facets()   a skin given by its corners and the planes between them; knows which edges
//              are folds in one sheet, which are gaps between two panels, which are open
//   lay()      puts it into a heap: edges broken and worn, a lip, the screws of each panel
// Same metres and axes as mold.js: +z forward, x left, y up.
// ---------------------------------------------------------------------------
const out = (s) => [s, 0, 0], UPv = [0, 1, 0], H = (i, s = 0) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); };
const GUN = of(CLS.TILE, rgb(0x484b4f), 0.41, { m: 0.58 }), COAL = of(CLS.TILE, rgb(0x1d1e20), 0.44, { m: 0.45 }), SAND = of(CLS.TILE, rgb(0x6b6047), 0.52, { m: 0.05 }), SHEET = of(CLS.TILE, rgb(0x77756f), 0.42, { m: 0.85 });
const FINS = of(CLS.BLAST, rgb(0x57565a), 0.40, { m: 1 }), HEAD = of(CLS.BLAST, rgb(0x6b6963), 0.44, { m: 1, rust: 0.15 }), RUN = of(CLS.BRUSHED, rgb(0x55524e), 0.40, { m: 1 }), PAD = of(CLS.LEATHER, rgb(0x1f1b18), 0.60), ORANGE = of(CLS.RUBBER, rgb(0x6e3a1b), 0.62), DUST = rgb(0x57493a), WARM = [1.0, 0.86, 0.66];
const mulk = (a, k) => a.map((v) => v * k), mid = (P) => vec.lerp([0, 0, 0], P.reduce((a, p) => vec.add(a, p), [0, 0, 0]), 1 / P.length);
const newell = (P) => { const n = [0, 0, 0]; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }); return n; };

// V: corners by name, left side and middle (x = 0). list: ['corner corner corner (corner)', panel, { what }]. from(m): a point the plane at m looks away from.
// Four corners that do not lie in one plane are folded from the first to the third
function facets(V, list, from) {
  const F = [], E = new Map(), C = new Map(), key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`), zero = (a) => Math.abs(V[a][0]) < 1e-6;
  const add = (ids, panel, o) => { let p = ids.map((a) => V[a]), n = newell(p), m = mid(p); if (vec.dot(n, vec.sub(m, from(m))) * (o.o || 1) < 0) { ids = [ids[0], ...ids.slice(1).reverse()]; p = ids.map((a) => V[a]); n = newell(p); } F.push({ ids, p, n: vec.unit(n), m, area: vec.len(n) / 2, panel, o }); };
  for (const [s, panel, o = {}] of list) { const q = s.split(' '); if (q.length === 4) { const p = q.map((a) => V[a]), n = vec.unit(newell(p)), m = mid(p); if (Math.max(...p.map((a) => Math.abs(vec.dot(vec.sub(a, m), n)))) > 0.0012) { add([q[0], q[1], q[2]], panel, o); add([q[0], q[2], q[3]], panel, o); continue; } } add(q, panel, o); }
  F.forEach((f, i) => f.ids.forEach((a, k) => { const e = key(a, f.ids[(k + 1) % f.ids.length]), c = `${a}#${f.panel}`; if (!E.has(e)) E.set(e, []); E.get(e).push(i); C.set(c, vec.add(C.get(c) || [0, 0, 0], f.n)); }));
  for (const f of F) { // every edge: 0 a fold, 1 a gap, 2 open; hollow: dust lies in it
    f.e = f.ids.map((a, k) => { const b = f.ids[(k + 1) % f.ids.length], o = E.get(key(a, b)).map((i) => F[i]).find((g) => g !== f), hollow = (m) => vec.dot(vec.sub(m, f.m), f.n) > 0.0015; if (o) return { kind: o.panel === f.panel ? 0 : 1, hollow: hollow(o.m), turn: vec.dot(o.n, f.n) }; if (zero(a) && zero(b)) { const m = [-f.m[0], f.m[1], f.m[2]]; return { kind: 0, hollow: hollow(m), turn: 1 - 2 * f.n[0] ** 2 }; } return { kind: 2, hollow: false, turn: 0 }; });
    f.c = f.ids.map((a) => { const n = [...C.get(`${a}#${f.panel}`)]; if (zero(a)) n[0] = 0; return vec.unit(n); });
    f.u = vec.unit(vec.sub(f.p[1], f.p[0])); f.v = vec.cross(f.n, f.u); f.q = f.p.map((p) => { const d = vec.sub(p, f.m); return [vec.dot(d, f.u), vec.dot(d, f.v)]; }); f.r = (2 * f.area) / f.q.reduce((a, q, i) => { const b = f.q[(i + 1) % f.q.length]; return a + Math.hypot(b[0] - q[0], b[1] - q[1]); }, 0);
  }
  const S = { F, V }; // where the skin is, seen from the side: the point and its normal (left)
  S.side = (y, z, h = 0) => { let B = null, x = -1; for (const f of F) { if (f.n[0] < 0.08) continue; let a = false; const P = f.p; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && z < ((P[j][2] - P[i][2]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][2]) a = !a; if (!a) continue; const w = f.m[0] - ((y - f.m[1]) * f.n[1] + (z - f.m[2]) * f.n[2]) / f.n[0]; if (w > x) { x = w; B = f; } } if (!B) return [[0.12, y, z], [1, 0, 0]]; return [vec.add([x, y, z], B.n, h), B.n, B]; };
  return S;
}
// the outline of a plane drawn in by ds[i] at every edge
const inset = (f, ds) => f.q.map((q, i) => { const n = f.q.length, a = f.q[(i + n - 1) % n], b = f.q[(i + 1) % n], la = Math.hypot(q[0] - a[0], q[1] - a[1]), lb = Math.hypot(b[0] - q[0], b[1] - q[1]), d1 = [(q[0] - a[0]) / la, (q[1] - a[1]) / la], d2 = [(b[0] - q[0]) / lb, (b[1] - q[1]) / lb], D = d1[0] * d2[1] - d1[1] * d2[0], x = ds[(i + n - 1) % n], y = ds[i]; if (Math.abs(D) < 0.05) return [q[0] - d2[1] * y, q[1] + d2[0] * y]; return [q[0] + (d2[0] * x - d1[0] * y) / D, q[1] + (d2[1] * x - d1[1] * y) / D]; });
// Dents pressed into a plane, all round, all whole, close together as on a golf ball: rows along its longest edge, as many as go in when they keep clear of the edges
// (of a fold a little, of a gap as much as the screws beside it need) and of what sits on the plane (off: a point -> there must be none). f.dents: [x, y, how many] of every run in a row.
// Two triangles for a run; the light does the rest (CLS.TILE in bitoCast.js)
const DENT = 0.018, ROW = DENT * 0.866, NEAR = 0.0102;
function dent(f, gap, off = () => false) {
  const n = f.q.length, E = f.q.map((a, i) => { const b = f.q[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { a, l, d, k: f.e[i].kind }; }), L = E.reduce((a, b) => (b.l > a.l ? b : a)), X = L.d, Y = [-X[1], X[0]];
  for (const e of E) { const c = Math.abs(e.d[0] * X[0] + e.d[1] * X[1]), s = Math.sqrt(Math.max(0, 1 - c * c)); e.m = Math.max((e.k === 1 ? gap : e.k === 2 ? 0.014 : 0.006) + DENT * 0.42, NEAR + 0.5 * DENT * s + 0.5 * ROW * c); }
  const far = Math.max(...f.q.map((q) => (q[0] - L.a[0]) * Y[0] + (q[1] - L.a[1]) * Y[1])), rows = Math.floor((far - L.m) / ROW) + 1, S = Math.max(...f.q.map((q) => Math.hypot(q[0], q[1]))), at = (x, y) => [L.a[0] + X[0] * x + Y[0] * y, L.a[1] + X[1] * x + Y[1] * y]; let best = [], top = 0;
  for (let t = 0; t < 8; t++) { const R = []; let sum = 0; for (let k = 0; k < rows; k++) { const y = L.m + k * ROW, x0 = (t / 8 + (k & 1) * 0.5) * DENT - 2 * S; let run = null; for (let i = 0; i * DENT < 5 * S; i++) { const x = x0 + i * DENT, q = at(x, y), ok = E.every((e) => (q[1] - e.a[1]) * e.d[0] - (q[0] - e.a[0]) * e.d[1] >= e.m) && !off(vec.add(vec.add(f.m, f.u, q[0]), f.v, q[1])); if (!ok) { run = null; continue; } sum++; if (run) run[2]++; else R.push(run = [x - DENT / 2, y, 1]); } } if (sum > top) { top = sum; best = R; } }
  const beside = ([x, y, m]) => m > 1 || best.reduce((a, [u, v, k]) => a + (Math.abs(Math.abs(v - y) - ROW) < 1e-4 ? [...Array(k).keys()].filter((i) => Math.abs(u + i * DENT - x) < DENT * 0.6).length : 0), 0) > 1; // one alone in a corner looks like a mistake
  if (top > 5) f.dents = best.filter(beside).map(([x, y, m]) => [[0, -1], [m, -1], [m, 1], [0, 1]].map(([i, j]) => [at(x + i * DENT, y + (j * ROW) / 2), 10 + i, j / 2]));
}
// both sides. look(face, side) -> { f, lot, wear }; lip: how thick the sheet is; pins: screws in the corners of the panels; lined: a dark inside
function lay(T, S, look, { lip = 0.005, pins = 0, lined = true, sides = [1, -1], gap = 0.0013, soft = 0.0030 } = {}) {
  for (const s of sides) { const m0 = T.mark(); S.F.forEach((f, id) => {
    const { f: g, lot = H(id, 3), wear = 1, pin = pins } = look(f, s, id), n = f.q.length, W3 = (q, h = 0) => vec.add(vec.add(vec.add(f.m, f.u, q[0]), f.v, q[1]), f.n, h), base = f.e.map((e) => (e.kind === 1 ? gap : 0)), lot1 = f.dents ? Math.floor(lot * 31.99) / 32 : lot, whole = (d) => { const q = inset(f, base.map((v) => v + d)); return q.every((p, i) => { const j = (i + 1) % n; return (q[j][0] - p[0]) * (f.q[j][0] - f.q[i][0]) + (q[j][1] - p[1]) * (f.q[j][1] - f.q[i][1]) > 0; }); }; let b = Math.min(soft, f.r * 0.2), w = Math.min(f.dents ? 0.0058 : 0.018, f.r * 0.55); for (let i = 0; i < 6 && !whole(b); i++) b *= 0.6; for (let i = 0; i < 8 && !whole(b + w); i++) w *= 0.6;
    const c0 = mul(g.c, 0.86 + 0.28 * H(id, 11 + s)), ring = (add, h, fn) => inset(f, base.map((d) => d + add)).map((q, i) => { const [N, c, x] = fn(i); return T.v(...W3(q, h), ...N, c, g, x, lot1); });
    const at = (i) => { const a = f.e[(i + n - 1) % n], e = f.e[i], one = (k) => (k.hollow ? 0.1 : k.kind === 1 ? 0.84 : k.kind === 2 ? 0.93 : clamp(1.10 - k.turn * 0.32, 0.72, 0.98)); return { x: Math.max(one(a), one(e)) * wear, dust: (a.hollow ? 0.5 : 0) + (e.hollow ? 0.5 : 0), a, e }; };
    const side = (k) => { const p = f.q[k], q = f.q[(k + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return vec.add(vec.lerp([0, 0, 0], f.u, (q[1] - p[1]) / l), f.v, -(q[0] - p[0]) / l); };
    const A = ring(0, 0, (i) => { const { x, dust, a, e } = at(i); let N = f.c[i]; if (a.kind) N = vec.add(N, side((i + n - 1) % n), 0.55); if (e.kind) N = vec.add(N, side(i), 0.55); return [vec.unit(N), mixc(c0, DUST, dust * 0.55), x]; });
    const B = ring(b, 0, (i) => { const { x, dust } = at(i); return [f.n, mixc(c0, DUST, dust * 0.40), x * (graded() ? 0.30 : 0.80)]; });
    const link = (P, Q) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.i.push(P[i], P[j], Q[j], P[i], Q[j], Q[i]); } }; link(A, B);
    let I = B; if (!graded() || f.dents) { I = ring(b + w, 0, () => [f.n, c0, 0]); link(B, I); } for (let i = 1; i + 1 < n; i++) T.i.push(I[0], I[i], I[i + 1]);
    if (f.dents) for (const D of f.dents) { const v = D.map(([q, x, y]) => T.v(...W3(q, 0.0004), ...f.n, c0, g, x, lot1 * 64 + 1 + y)); T.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); }
    f.e.forEach((e, k) => { if (!e.kind || (graded() && e.kind === 1)) return; const N = side(k), j = (k + 1) % n, d = e.kind === 2 ? lip : 0.006, c = e.kind === 2 ? mul(c0, 0.8) : mul(c0, 0.20), q = inset(f, base), v = [[q[k], 0], [q[j], 0], [q[j], -d], [q[k], -d]].map(([o, h]) => T.v(...W3(o, h), ...N, c, g, e.kind === 2 ? 0.90 * wear : 0, lot)); T.i.push(v[0], v[2], v[1], v[0], v[3], v[2]); });
    if (lined && !graded()) { const v = inset(f, base).map((q, i) => { const p = vec.add(W3(q), f.c[i], -lip); return T.v(...p, ...f.n.map((k) => -k), FIN.plastic.c, FIN.plastic); }); for (let i = 1; i + 1 < n; i++) T.i.push(v[0], v[i + 1], v[i]); }
    if (pin && !graded() && f.r > 0.016) f.q.forEach((q, i) => { const a = f.e[(i + n - 1) % n], e = f.e[i]; if (!a.kind || !e.kind || a.hollow || e.hollow) return; const p = inset(f, base.map(() => 0.0135))[i]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.040) return; pin(T, W3(p), f.n); }), pin && !graded() && f.e.forEach((e, k) => { if (e.kind !== 1 || e.hollow) return; const a = f.q[k], b = f.q[(k + 1) % n], N = side(k), l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.round(l / 0.155); for (let i = 1; i < m; i++) pin(T, vec.add(W3([a[0] + ((b[0] - a[0]) * i) / m, a[1] + ((b[1] - a[1]) * i) / m]), N, -0.0135), f.n); });
  }); if (s < 0) T.flip(m0); }
}
// a bar with sharp edges: sections of the same number of corners, each a list of points
function prism(rows, panel = 'p', caps = [true, true]) {
  const V = {}, L = [], n = rows[0].length; rows.forEach((r, i) => r.forEach((p, k) => { V[`${i}.${k}`] = p; })); const c = rows.map(mid);
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n, a = [`${i}.${k}`, `${i}.${j}`, `${i + 1}.${j}`, `${i + 1}.${k}`]; L.push([(k + i) % 2 ? a.join(' ') : [a[1], a[2], a[3], a[0]].join(' '), panel]); }
  if (caps[0]) L.push([rows[0].map((_, k) => `0.${k}`).join(' '), panel]); if (caps[1]) L.push([rows[0].map((_, k) => `${rows.length - 1}.${k}`).join(' '), panel]);
  return facets(V, L, (m) => { let b = c[0], d = 9; for (let i = 0; i + 1 < c.length; i++) for (let t = 0; t <= 1; t += 0.1) { const p = vec.lerp(c[i], c[i + 1], t), e = vec.len(vec.sub(p, m)); if (e < d) { d = e; b = p; } } return b; });
}

// ---- the hull, left side ---------------------------------------------------------------
// Seven heights, front to back: the lid 0.832, its lower edge 0.757, the belt 0.640 (from the steering head to the tail), the sill 0.480, the joint of the dark pan 0.300, the floor 0.115; behind, deck 0.780 and tail 0.400.
// An edge lies in one of them or is steep, nothing in between. S the middle of the back, A the edge beside it, B P G W the belt, P M E the sill, C the joint, K the floor, E the arch over the back wheel;
// Q is the stem, F the edge beside it: below the sill it follows the front tyre down to a point under it. Edges of one plane in two heights run parallel seen from above, so it is flat: move one corner and the planes beside it fold
const HULL = {
  A1: [0.1124, 0.832, 0.25], A0: [0.0757, 0.832, 0.406], B1: [0.165, 0.757, 0.25], B0: [0.1238, 0.757, 0.425], F0: [0.0409, 0.832, 0.4273], F1: [0.0486, 0.757, 0.471], S0: [0, 0.832, 0.4273],
  Q0: [0, 0.757, 0.471], S1: [0, 0.832, 0.25], P1: [0.168, 0.64, 0.25], G0: [0.1327, 0.64, 0.4], F2: [0.0525, 0.64, 0.4491], Q1: [0, 0.64, 0.4491], A3: [0.113, 0.686, -0.045], S3: [0, 0.686, -0.045],
  P2: [0.1654, 0.64, 0.0135], W: [0.1563, 0.64, -0.26], Aw: [0.1055, 0.686, -0.27], B4: [0.1993, 0.64, -0.475], A4: [0.1315, 0.686, -0.4], S4: [0, 0.686, -0.4], A5: [0.096, 0.78, -0.53], S5: [0, 0.78, -0.53],
  A6: [0.096, 0.78, -0.79], S6: [0, 0.78, -0.79], B5: [0.1993, 0.64, -0.8], A8: [0.07, 0.5, -1.3], S8: [0, 0.5, -1.3], T0: [0.136, 0.64, -1.045], E4: [0.0716, 0.4, -1.294], X4: [0, 0.4, -1.294],
  E3: [0.1644, 0.4, -0.935], P4: [0.178, 0.48, 0.13], P3: [0.1754, 0.48, -0.115], M2: [0.1665, 0.48, -0.38], E1: [0.1993, 0.48, -0.544], E2: [0.1993, 0.48, -0.8], C1: [0.15, 0.3, 0.1],
  C2: [0.1467, 0.3, -0.21], C3: [0.1397, 0.3, -0.42], Q3: [0, 0.48, 0.3984], Q4: [0, 0.39, 0.3855], Q5: [0, 0.3, 0.3908], Q6: [0, 0.21, 0.4207], Q7: [0, 0.115, 0.4813], F3: [0.02, 0.48, 0.3864],
  F5: [0.02, 0.3, 0.3788], F7: [0.01, 0.115, 0.4693], F4: [0.0256, 0.39, 0.3735], F6: [0.0222, 0.21, 0.4077], P0: [0.0523, 0.48, 0.334], Q2: [0, 0.48, 0.334], K1: [0.076, 0.115, 0.06],
  K2: [0.0728, 0.115, -0.24], K3: [0.0664, 0.115, -0.43], Z3: [0, 0.115, -0.43] };
const PLANES = [
  ['S0 S1 A1 A0 F0', 'cap'], ['S1 S3 A3 A1', 'cap'], ['A1 A3 P2 B1', 'cap'], ['A0 A1 B1 B0', 'lid'], ['B0 B1 P1 G0', 'cheek'], ['B1 P2 P1', 'cheek'], ['G0 P1 P0', 'flank'], ['P1 P4 P0', 'flank'],
  ['P1 P2 P3 P4', 'shutter'], ['P4 P0 F3 F4 F5', 'bow'], ['P4 F5 C1', 'bow'], ['P4 P3 C2 C1', 'flank'], ['A3 Aw W P2', 'thigh'], ['Aw A4 B4 W', 'thigh'], ['P2 W M2 P3', 'thigh'], ['W B4 E1 M2', 'thigh'],
  ['P3 M2 C3 C2', 'thigh'], ['M2 E1 C3', 'thigh'], ['A4 A5 B4', 'haunch'], ['A5 A6 B5 B4', 'haunch'], ['B4 B5 E2 E1', 'haunch'], ['A6 T0 B5', 'tail'], ['B5 T0 A8 E4 E3 E2', 'side'], ['S3 S4 A4 Aw A3', 'pan'],
  ['S4 S5 A5 A4', 'pan'], ['S5 S6 A6 A5', 'deck'], ['S6 S8 A8 T0 A6', 'deck'], ['S8 X4 E4 A8', 'end'], ['C1 F5 F6 F7', 'keel'], ['C1 F7 K1', 'keel'], ['C1 C2 K2 K1', 'keel'], ['C2 C3 K3 K2', 'keel'],
  ['Q7 F7 K1 K2 K3 Z3', 'keel'], ['F0 F1 Q0 S0', 'front'], ['F1 F2 Q1 Q0', 'front'], ['F0 A0 B0 F1', 'intake', { o: 1 }], ['F1 B0 G0 F2', 'intake', { o: 1 }], ['F2 G0 P0', 'front'], ['F2 P0 Q2 Q1', 'front'],
  ['P0 F3 Q3 Q2', 'front'], ['F3 F4 Q4 Q3', 'stem'], ['F4 F5 Q5 Q4', 'stem'], ['F5 F6 Q6 Q5', 'stem'], ['F6 F7 Q7 Q6', 'stem']];
const hullFrom = (m) => [0, m[2] > 0.29 && m[1] < 0.82 ? m[1] - 0.02 : clamp(m[1], 0.40, 0.55), clamp(m[2], -1.0, 0.18)];

// which planes have dents: the walls beside the rider's legs and round the back wheel. Not where something is bolted on, opens, or is painted
const WALLS = ['cheek', 'flank', 'bow', 'thigh', 'haunch', 'side'], clear = (p) => Math.hypot(p[1] - 0.565, p[2] + 0.644) < 0.086 || (p[1] > 0.63 && p[2] < -0.51) || Math.hypot(p[1] - 0.334, p[2] + 0.122) < 0.062;
const dress = (S) => { for (const f of S.F) if (WALLS.includes(f.panel) || (f.panel === 'cap' && f.n[0] > 0.6)) dent(f, f.panel === 'haunch' || f.panel === 'cap' ? 0.0230 : 0.0180, clear); return S; };

export function versionTen({ raked, numbers, dzus, grip, peg, plateHolder, gilded, cast, done, into }) {
  const RIG = raked({ wf: 0.765, wr: -0.75, rf: 0.325, rr: 0.33, rake: 0.42, armP: [0, 0.405, -0.225], sag: 0.022, maxF: 0.055, maxR: 0.042, maxSteer: 0.46, rest: 0.092 }), polar = (y, z, r, a) => [y + Math.cos(a) * r, z + Math.sin(a) * r]; // 0 up, + forward
  RIG.turn = RIG.maxSteer; // the cables between the bars and the hull follow all the way
  let hull = null; const hullOf = () => (hull ||= dress(facets(HULL, PLANES, hullFrom))), screw = (T, p, n) => T.bolt(p, n, 0.0028, HEAD), quarter = (T, p, n) => dzus(T, p, n);

  function build(R, grp, mat, M, number) {
    const { K, S, L, A } = R, G = RIG, tan = Math.tan(G.rake), d = (y) => G.wf - (y - G.rf) * tan, az = (y) => d(y) - 0.02, ax = [0, Math.cos(G.rake), -Math.sin(G.rake)], fw = [0, Math.sin(G.rake), Math.cos(G.rake)];
    poly(mat, { hub: [0, 0, az(0.82)], glow: 0xd8a860, grease: [[G.rr, G.wr, 0.02, 0], [G.rf, G.wf, 0.27, 1], [G.rr, G.wr, 0.27, 1]], rub: [[0.66, 0.02, 0.12, 0.14], [0.42, -0.16, 0.10, 0.10]] });
    const B = new Lump(), gun = gilded(M, GUN), coal = gilded(M, COAL), skin = hullOf(), PART = { stem: SHEET, front: COAL, intake: COAL, pan: COAL, end: COAL, keel: coal, deck: gun };
    lay(B, { F: skin.F.filter((f) => f.panel !== 'shutter') }, (f, s, id) => { const g = PART[f.panel] || gun; return { f: !M.gilt && s > 0 && f.panel === 'lid' ? SAND : !M.gilt && s < 0 && f.panel === 'side' ? SHEET : g, wear: f.panel === 'front' || f.panel === 'intake' ? 0.8 : 1, pin: ['front', 'stem', 'intake', 'pan', 'end'].includes(f.panel) ? 0 : f.panel === 'haunch' || f.panel === 'cap' ? quarter : screw, lot: f.panel === 'stem' ? 0.08 + 0.2 * H(id, 5) : H(id, 5) }; });
    B.into(K);

    front(R, M, gun, coal, fw, ax, d, az); back(R, M, gun, coal); trim(R, grp, M, number, gun, coal); seal(K, S, L, A);
  }
  // ---- a blade beside a wheel: five edges, the outer one a ridge. rows: [y, z, half width, half thickness], s: side, x: its middle, dir: along it
  const blade = (rows, x, dir, s = 1, level = false) => { const a = level ? [0, 0, 1 / dir[1]] : [0, -dir[2], dir[1]]; return prism(rows.map(([y, z, w, t]) => [[x + t, 0], [x + t * 0.35, w], [x - t, w], [x - t, -w], [x + t * 0.35, -w]].map(([u, v]) => [s * u, y + a[1] * v, z + a[2] * v]))); };
  // a hub motor: its cover turns with the wheel, cut like a stone: planes round a flat table, between them slots that stir the air over the windings. x0: the table, x1: the edge
  function hub(T, R, r0, rm, x0, x1, xw, gun, M) {
    const n = 8, V = {}, P = [], at = (r, a, x) => [x, Math.cos(a) * r, Math.sin(a) * r], xm = x0 + ((x1 - x0) * (rm * Math.cos(Math.PI / n) - r0)) / (R - r0);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = a + Math.PI / n, j = (i + 1) % n; V[`I${i}`] = at(r0, a, x0); V[`O${i}`] = at(R, a, x1); V[`P${i}`] = at(rm, b, xm); V[`W${i}`] = at(R + 0.002, a, xw); P.push([`I${i} I${j} P${i}`, 'star'], [`I${j} P${i} O${j} P${j}`, 'kite'], [`P${i} O${i} O${j}`, `vent${i}`], [`O${i} W${i} W${j} O${j}`, 'girdle']); }
    const S = facets(V, P, (m) => [0, m[1] * 0.5, m[2] * 0.5]), F = S.F.filter((f) => f.panel.startsWith('vent'));
    lay(T, S, (f, s, id) => ({ f: f.panel === 'star' ? gilded(M, COAL) : f.panel === 'girdle' ? COAL : f.panel === 'kite' ? gun : COAL, lot: H(id, 2), wear: 0.9, pin: f.panel === 'kite' ? 0 : 0 }), { lined: false, soft: 0.0022 });
    for (const s of [1, -1]) { const m0 = T.mark(); for (const f of F) { const up = vec.unit([0, f.m[1], f.m[2]]), o = vec.unit(vec.add(up, f.n, -vec.dot(up, f.n))), h = Math.hypot(f.m[1], f.m[2]), top = R * Math.cos(Math.PI / n); for (let k = 0; k < 4; k++) { const e = (top - h) * (0.70 - k * 0.42), w = 2 * (R * Math.sin(Math.PI / n)) * (0.80 - k * 0.19); T.tile(vec.add(vec.add(f.m, o, e), f.n, 0.0005), f.n, o, [0.0022, 0.0052, w], 0.0010, FIN.hole, { n: 1, b: 0 }); T.tile(vec.add(vec.add(f.m, o, e - 0.0058), f.n, 0.0022), f.n, o, [0.0075, 0.0026, w * 0.96], 0.0008, FINS, { n: 1, b: 0 }); } }
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU, r = r0 + 0.012, x = x0 + ((x1 - x0) * (r - r0)) / (R - r0); T.bolt(at(r, a, x), vec.unit([R - r0, Math.cos(a) * (x0 - x1), Math.sin(a) * (x0 - x1)]), 0.0036, FIN.steel); } if (s < 0) T.flip(m0); }
  }
  // the part of it that stands still: a cap on the axle, cut to eight sides, the nut, and the arm that takes the motor's push to the frame
  function stator(T, s, y, z, x0, x1, r, cap, turn0 = 0) {
    const row = (x, q) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * TAU + turn0; return [x, y + Math.cos(a) * q, z + Math.sin(a) * q]; }); lay(T, prism([row(s * x0, r), row(s * (x1 - 0.005), r), row(s * x1, r * 0.82)]), () => ({ f: cap, wear: 0.95 }), { sides: [1], lined: false, soft: 0.0016 });
  }
  const link = (T, s, x, [y0, z0], [y1, z1]) => { const l = Math.hypot(y1 - y0, z1 - z0), up = [0, (y1 - y0) / l, (z1 - z0) / l]; T.plate(`link${l.toFixed(3)}`, () => outline([[-0.013, -0.013, 0.005], [0.013, -0.013, 0.005], [0.009, l * 0.5, 0.01], [0.012, l + 0.012, 0.005], [-0.012, l + 0.012, 0.005], [-0.009, l * 0.5, 0.01]]), 0.0075, [s * x, y0, z0], out(s), up, FIN.steel, { bevel: 0.0014 }); for (const [y, z] of [[y0, z0], [y1, z1]]) T.bolt([s * (x + 0.0038), y, z], out(s), 0.0048, FIN.zinc, true); };
  const nut = (T, s, x, y, z) => { T.lathe([[0.017, 0], [0.017, 0.003], [0.010, 0.003]], [s * x, y, z], out(s), FIN.steel, 16); T.bolt([s * (x + 0.002), y, z], out(s), 0.0095, FIN.zinc, true); T.bar([s * x, y, z], [s * (x + 0.022), y, z], 0.0062, FIN.steel, 10); };

  // ---- the front: a head that turns with the bars, two blades, the mudguard and the bigger of the two motors
  const XL = 0.111, YL = 0.752, NOSE = { T0: [0, 0.890, 0.580], T2: [0, 0.828, 0.708], U0: [0.086, 0.880, 0.584], U2: [0.074, 0.828, 0.686], W0: [0.130, 0.828, 0.596], W2: [0.124, 0.828, 0.630], W3: [0.122, 0.810, 0.631], V2: [0.074, 0.810, 0.689], L2: [0, 0.810, 0.712], N0: [0, 0.770, 0.668], N1: [0.058, 0.772, 0.652], M0: [0, 0.752, 0.600], L0: [0.080, 0.756, 0.600], L1: [0.118, 0.790, 0.600] };
  const FACE = [['T0 U0 U2 T2', 'mask'], ['U0 W0 W2', 'mask'], ['U0 W2 U2', 'mask'], ['L2 V2 N1 N0', 'chin'], ['V2 W3 L1', 'chin'], ['V2 L1 N1', 'chin'], ['L1 L0 N1', 'chin'], ['N0 N1 L0 M0', 'chin'], ['W2 W0 W3', 'chin'], ['W3 W0 L1', 'chin'], ['T0 M0 L0 L1 W0 U0', 'back']];
  function front({ S, L }, M, gun, coal, fw, ax, d, az) {
    const G = RIG, dir = ax, leg = (t) => [G.rf + ax[1] * t, G.wf + ax[2] * t], T = new Lump(), yb = 0.912, zb = az(yb), yt = 0.866, yl = YL;
    for (const [y, w, key] of [[yt, 0.018, 'top'], [yl, 0.022, 'low']]) T.plate(`yoke${key}`, () => outline([[-XL - 0.012, 0.022, 0.004], [-0.06, 0.036, 0.004], [0.06, 0.036, 0.004], [XL + 0.012, 0.022, 0.004], [XL + 0.012, -0.022, 0.004], [0.034, -0.044, 0.004], [-0.034, -0.044, 0.004], [-XL - 0.012, -0.022, 0.004]]), w, [0, y, d(y)], ax, fw, FIN.dark, { bevel: 0.0024 });
    T.bar([0, yl - 0.02, az(yl - 0.02)], [0, yt + 0.02, az(yt + 0.02)], 0.0170, FIN.steel, 14); T.lathe([[0.024, 0], [0.024, 0.006], [0.018, 0.010], [0.0001, 0.010]], [0, yt + 0.008, az(yt + 0.008)], ax, FIN.zinc, 6); T.lathe([[0.0001, -0.030], [0.020, -0.030], [0.026, -0.024], [0.034, -0.011]], [0, yl, az(yl)], ax, FIN.dark, 14); // the stem goes through the head tube and is pressed into the lower clamp
    for (const s of [1, -1]) T.lathe([[0.0046, 0.010], [0.0072, 0.009], [0.0092, 0.003], [0.0092, -0.004]], [s * 0.056, yt + 0.006, az(yt + 0.006) + 0.036], ax, FIN.rubber, 10);
    for (const s of [1, -1]) {
      const a = 0.262, b = 0.600; lay(T, blade([[...leg(a), 0.041, 0.0195], [...leg(a + 0.06), 0.045, 0.0220], [...leg(b - 0.06), 0.036, 0.0205], [...leg(b), 0.022, 0.0140]], XL, dir, s, true), () => ({ f: gun, wear: 1 }), { sides: [1], lined: false }); T.tile([s * XL, ...leg(a - 0.002)], [0, -1, 0], [0, 0, 1], [0.008, 0.080, 0.030], 0.004, FIN.rubber, { n: 1, b: 0.001 });
      for (const t of [0.440, 0.532]) T.bolt([s * (XL + 0.0205), ...leg(t)], out(s), 0.0040, HEAD);
      T.tile([s * 0.034, yb - 0.018, zb + 0.004], out(s), UPv, [0.024, 0.052, 0.036], 0.004, FIN.dark, { n: 1, b: 0.002 }); for (const e of [0.012, -0.012]) T.bolt([s * 0.034, yb + 0.008, zb + 0.004 + e], UPv, 0.0034);
      T.pipe([[0, yb, zb], [s * 0.066, yb + 0.002, zb + 0.004], [s * 0.160, yb + 0.004, zb - 0.008], [s * 0.224, 0.914, 0.410]], 0.0112, FIN.dark, { seg: 16, n: 12 }); const q = grip(T, s, [0.224, 0.914, 0.410], [0.330, 0.886, 0.326]);
      T.hose([q, [s * 0.170, 0.940, 0.478], [s * 0.105, 0.932, 0.500], [s * 0.062, 0.900, 0.515], [s * 0.056, 0.860, 0.545]], 0.0042, { braid: s > 0, seg: 18 }); }
    // the head: a slit under a brow, light behind it, a strip of instruments on its back
    lay(T, facets(NOSE, FACE, () => [0, 0.822, 0.62]), (f) => ({ f: f.panel === 'mask' ? gun : COAL, wear: 1 }), { lip: 0.007 });
    { const LIT = of(CLS.NONE, WARM, 0.25, { e: 2.6 }), P = [[0, 0.8190, 0.7035], [0.072, 0.8190, 0.6810], [0.120, 0.8190, 0.6300]]; for (const s of [1, -1]) P.slice(1).forEach((q0, i) => { const p = [P[i][0] * s, P[i][1], P[i][2]], q = [q0[0] * s, q0[1], q0[2]], D = vec.sub(q, p), l = vec.len(D); let N = vec.unit(vec.cross(D, UPv)); if (N[2] < 0) N = N.map((v) => -v); T.tile(vec.add(vec.lerp(p, q, 0.5), N, -0.003), N, UPv, [0.004, i ? 0.013 : 0.018, l], 0.001, FIN.hole, { n: 1, b: 0 }); T.tile(vec.add(vec.lerp(p, q, 0.5), N, 0.0004), N, UPv, [0.004, i ? 0.0058 : 0.0092, l * (i ? 0.86 : 0.985)], 0.0012, LIT, { n: 1, b: 0 }); }); }
    lay(T, prism([[[0.070, 0.876, 0.586], [-0.070, 0.876, 0.586], [-0.070, 0.790, 0.600], [0.070, 0.790, 0.600]], [[0.060, 0.892, 0.505], [-0.060, 0.892, 0.505], [-0.060, 0.872, 0.505], [0.060, 0.872, 0.505]]]), () => ({ f: COAL, wear: 0.8 }), { sides: [1], lined: false });
    { const n = vec.unit([0, 0.80, -0.60]), up = [0, 0.60, 0.80], o = [0, 0.902, 0.532]; T.tile(o, n, up, [0.016, 0.040, 0.118], 0.004, FIN.plastic, { n: 1, b: 0.0016 }); T.tile(vec.add(o, n, 0.0082), n, up, [0.001, 0.026, 0.104], 0.002, of(CLS.NONE, 0x0b0c0d, 0.12), { n: 1, b: 0 }); for (let i = 0; i < 9; i++) T.tile(vec.add(vec.add(o, n, 0.0088), [1, 0, 0], 0.043 - i * 0.0105), n, up, [0.0006, i % 4 ? 0.009 : 0.015, 0.0034], 0.0008, of(CLS.NONE, i > 6 ? rgb(0x7a2a12) : rgb(0x9a7a48), 0.4, { e: i < 5 ? 0.9 : 0.12 }), { n: 1, b: 0 }); }
    T.into(S);

    const U = new Lump(), A0 = [72, 46, 20, -6, -32, -58].map((v) => (v * Math.PI) / 180), n = A0.length - 1, V = {}, P = [];
    A0.forEach((a, i) => { const e = i === 0 ? [0.03, 0, -0.30] : i === n ? [-0.02, 0, 0.26] : [0, 0, 0], at = (r, q, x) => { const [y, z] = polar(G.rf, G.wf, r, q); return [x, y, z]; }; V[`R${i}`] = at(0.383, a + e[0], 0); V[`H${i}`] = at(0.360, a + e[1], i && i < n ? 0.064 : 0.054); V[`T${i}`] = at(i && i < n ? 0.298 : 0.312, a + e[2], 0.086); });
    for (let i = 0; i < n; i++) { const j = i + 1; P.push([`R${i} R${j} H${j} H${i}`, i < 3 ? 'nose' : 'guard'], [`H${i} H${j} T${j} T${i}`, i < 3 ? 'nose' : 'guard']); }
    lay(U, facets(V, P, (m) => { const y = m[1] - G.rf, z = m[2] - G.wf, k = 0.80; return [0, G.rf + y * k, G.wf + z * k]; }), (f) => ({ f: gun, wear: 1, pin: f.panel === 'guard' ? screw : 0 }), { lip: 0.0045 });
    for (const s of [1, -1]) { // the blades, from the axle up into the shrouds
      lay(U, blade([[...leg(-0.052), 0.020, 0.0080], [...leg(-0.022), 0.043, 0.0125], [...leg(0.040), 0.045, 0.0130], [...leg(0.120), 0.028, 0.0135], [...leg(0.420), 0.024, 0.0120]], XL, dir, s), () => ({ f: FIN.dark, wear: 1 }), { sides: [1], lined: false });
      stator(U, s, G.rf, G.wf, 0.080, 0.0955, 0.060, coal); nut(U, s, 0.1235, G.rf, G.wf);
      const [y, z] = leg(0.300); U.bar([s * 0.076, y, z], [s * 0.102, y, z], 0.0105, FIN.mill, 10); // the mudguard hangs on the blades
      link(U, s, 0.0905, [G.rf - 0.012, G.wf - 0.050], [leg(0.196)[0] - fw[1] * 0.052, leg(0.196)[1] - fw[2] * 0.052]); U.tile([s * (XL - 0.008), leg(0.196)[0] - fw[1] * 0.032, leg(0.196)[1] - fw[2] * 0.032], out(s), ax, [0.030, 0.028, 0.062], 0.004, FIN.dark, { n: 1, b: 0.0018 });
      const c = (t, v, x = XL - 0.004) => { const [y, z] = leg(t); return [s * x, y - fw[1] * v, z - fw[2] * v]; }, cable = s > 0;
      if (cable) { U.pipe([[s * 0.090, G.rf - 0.030, G.wf - 0.040], [s * 0.098, G.rf - 0.022, G.wf - 0.078], c(0.075, 0.064, 0.114), c(0.130, 0.050, 0.116), c(0.200, 0.036, 0.119), c(0.270, 0.031), c(0.360, 0.031)], 0.0082, ORANGE, { seg: 26, n: 9 }); U.lathe([[0.0085, -0.010], [0.0125, -0.008], [0.0125, 0.010], [0.0100, 0.014]], [s * 0.092, G.rf - 0.029, G.wf - 0.046], [0.15 * s, 0.05, -1], FIN.zinc, 8); for (const t of [0.120, 0.232]) U.tile(c(t, t < 0.2 ? 0.036 : 0.026), out(s), ax, [0.024, 0.011, 0.046], 0.003, FIN.plastic, { n: 1, b: 0.001 }); }
      U.hose([[s * 0.066, 0.372, 0.548], [s * 0.088, 0.430, 0.566], [s * 0.092, 0.510, 0.620], c(0.262, 0.030, cable ? 0.092 : XL - 0.004), c(0.360, 0.026, cable ? 0.092 : XL - 0.004)], 0.0044, { braid: true, seg: 20 });
    }
    stops(U, 0, 'front caliper'); U.into(L);
  }
  // ---- the back: two arms out of the hull, the smaller motor between them
  function back({ A }, M, gun, coal) {
    const G = RIG, Q = new Lump(), p = [G.armP.y, G.armP.z], q = [G.rr, G.wr], dir = vec.unit([0, q[0] - p[0], q[1] - p[1]]), at = (t) => [p[0] + dir[1] * t, p[1] + dir[2] * t], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (const s of [1, -1]) { lay(Q, blade([[...at(-0.03), 0.020, 0.008], [...at(0.02), 0.036, 0.0100], [...at(0.26), 0.038, 0.0105], [...at(l - 0.075), 0.030, 0.0105], [...at(l - 0.045), 0.046, 0.0105], [...at(l + 0.040), 0.044, 0.0100], [...at(l + 0.062), 0.022, 0.0070]], 0.1240, dir, s), () => ({ f: gun, wear: 1 }), { sides: [1], lined: false }); stator(Q, s, G.rr, G.wr, 0.1010, 0.1135, 0.054, coal); nut(Q, s, 0.1335, G.rr, G.wr); link(Q, s, 0.1100, [G.rr - 0.046, G.wr - 0.012], [at(l - 0.185)[0] - 0.066, at(l - 0.185)[1]]); Q.tile([s * 0.121, at(l - 0.185)[0] - 0.048, at(l - 0.185)[1]], out(s), UPv, [0.026, 0.054, 0.028], 0.004, FIN.dark, { n: 1, b: 0.0018 }); }
    Q.pipe([[0.108, G.rr + 0.030, G.wr + 0.036], [0.112, G.rr + 0.058, G.wr + 0.072], [0.120, at(l - 0.17)[0] + 0.046, at(l - 0.17)[1]], [0.120, at(l - 0.28)[0] + 0.047, at(l - 0.28)[1]], [0.112, at(0.12)[0] + 0.045, at(0.12)[1]], [0.090, at(0.04)[0] + 0.03, at(0.04)[1]]], 0.0086, ORANGE, { seg: 24, n: 9 }); Q.lathe([[0.0088, -0.010], [0.0128, -0.008], [0.0128, 0.010], [0.0102, 0.014]], [0.108, G.rr + 0.034, G.wr + 0.040], [0.1, 0.7, 0.7], FIN.zinc, 8); for (const t of [l - 0.18, l - 0.27]) Q.tile([0.120, at(t)[0] + 0.040, at(t)[1]], out(1), UPv, [0.026, 0.032, 0.012], 0.003, FIN.plastic, { n: 1, b: 0.001 });
    Q.hose([[0.080, 0.262, -0.560], [0.098, 0.285, -0.500], [0.106, 0.330, -0.430], [0.100, 0.385, -0.330], [0.080, 0.405, -0.240]], 0.0044, { braid: true, seg: 16 });
    stops(Q, 0, 'rear caliper'); Q.into(A);
  }
  function trim({ K }, grp, M, number, gun, coal) {
    const B = new Lump(), skin = hullOf(), P = (n) => HULL[n], face = (...n) => skin.F.find((f) => n.every((k) => f.ids.includes(k)));
    // the shutter in the flank: slats that open when the motors work, the cooler of the battery behind them
    B.both(() => { const f = face('P1', 'P2', 'P3', 'P4'), n = f.n, a = P('P1'), b = P('P2'), c = P('P3'), e = P('P4'), at = (u, v, h) => vec.add(vec.lerp(vec.lerp(a, b, u), vec.lerp(e, c, u), v), n, h), m = 6, up = vec.unit(vec.sub(vec.lerp(a, b, 0.5), vec.lerp(e, c, 0.5)));
      const q = [[0.01, 0.02], [0.99, 0.02], [0.99, 0.98], [0.01, 0.98]].map(([u, v]) => B.v(...at(u, v, -0.022), ...n, FIN.hole.c, FIN.hole)); B.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      if (!graded()) for (let i = 0; i < 22; i++) { const u = (i + 0.7) / 22.4; B.pipe([at(u, 0.04, -0.017), at(u, 0.96, -0.017)], 0.0032, FIN.cast, { seg: 1, n: 5 }); }
      for (let i = 0; i < m; i++) for (let j = 0; j < 10; j++) { const v0 = 0.030 + (i * 0.945) / m, v1 = v0 + (1.10 * 0.945) / m, u0 = 0.014 + j * 0.0973, u1 = u0 + 0.0935, lot = H(j, i * 3 + 1), c = mul(coal.c, 0.75 + 0.8 * H(i, j * 5 + 2)), side = vec.unit(vec.sub(b, a)), p = i * 0.07 + j * 0.05; // small squares, each hinged at its upper edge; they open one after the other
        const ring = (d, h, x, N) => [[u0 + d, v0 + d * 1.6, -0.0045], [u1 - d, v0 + d * 1.6, -0.0045], [u1 - d, v1 - d * 1.6, 0.0035], [u0 + d, v1 - d * 1.6, 0.0035]].map(([u, v, e], k) => { const w = k > 1 ? 0.026 : 0; return B.v(...at(u, v, e + h), ...N(k), c, coal, x, lot, [n[0] * w, n[1] * w, n[2] * w, GILL + p]); });
        const tilt = (k) => vec.unit(vec.add(vec.add(n, side, k === 1 || k === 2 ? 0.6 : -0.6), up, k < 2 ? 0.6 : -0.6)), O = ring(0, 0, 0.90, tilt), I = ring(0.0085, 0.0006, 0.1, () => n), D = ring(0, -0.0035, 0.3, (k) => (k > 1 ? up.map((v) => -v) : side)); for (let k = 0; k < 4; k++) { const q = (k + 1) % 4; B.i.push(O[k], I[q], O[q], O[k], I[k], I[q], O[k], O[q], D[q], O[k], D[q], D[k]); } B.i.push(I[0], I[2], I[1], I[0], I[3], I[2]); } });
    // the pad on the pan: three pieces of hide over foam, sewn, held by a strap at the back
    { const V = { a0: [0, 0.706, -0.072], a1: [0, 0.716, -0.205], a2: [0, 0.713, -0.365], a3: [0, 0.752, -0.462], a4: [0, 0.774, -0.494], b0: [0.062, 0.704, -0.076], b1: [0.092, 0.717, -0.205], b2: [0.100, 0.716, -0.372], b3: [0.078, 0.753, -0.474], b4: [0.062, 0.772, -0.500], c0: [0.078, 0.686, -0.074], c1: [0.110, 0.688, -0.205], c2: [0.120, 0.688, -0.388], c3: [0.096, 0.742, -0.492], c4: [0.074, 0.762, -0.512], d0: [0, 0.688, -0.064], d4: [0, 0.766, -0.506] };
      lay(B, facets(V, [['a0 a1 b1 b0', 'x'], ['b0 b1 c1 c0', 'x'], ['a1 a2 b2 b1', 'y'], ['b1 b2 c2 c1', 'y'], ['a2 a3 b3 b2', 'z'], ['b2 b3 c3 c2', 'z'], ['a3 a4 b4 b3', 'z'], ['b3 b4 c4 c3', 'z'], ['d0 a0 b0 c0', 'x'], ['a4 d4 c4 b4', 'z']], (m) => [0, 0.60, clamp(m[2], -0.42, -0.2)]), () => ({ f: PAD, wear: 0.7, lot: 0.5 }), { soft: 0.0075, lined: false, gap: 0.0016 }); }
    // brakes in the wind: two flaps in the slope of the tail, hinged at the front edge
    B.both(() => { const f = face('S6', 'S8', 'A8', 'T0', 'A6'), at = (u, x, h) => vec.add([x, ...vec.lerp(P('S6'), P('S8'), u).slice(1)], f.n, h), u0 = 0.21, u1 = 0.56, x0 = 0.010, x1 = 0.086, back = vec.unit(vec.sub(at(u1, 0.05, 0), at(u0, 0.05, 0))), l = vec.len(vec.sub(at(u1, 0.05, 0), at(u0, 0.05, 0))), o = at(u0, 0.05, 0);
      const q = [[u0, x0], [u1, x0], [u1, x1], [u0, x1]].map(([u, x]) => B.v(...at(u, x, 0.0006), ...f.n, FIN.hole.c, FIN.hole)); B.i.push(q[0], q[2], q[1], q[0], q[3], q[2]);
      B.moving((x, y, z) => { const k = 0.060 * clamp(vec.dot(vec.sub([x, y, z], o), back) / l, 0, 1); return [f.n[0] * k, f.n[1] * k, f.n[2] * k, FLAP]; }, () => { const R = (u) => [at(u, x0 + 0.002, 0.0010), at(u, x0 + 0.002, 0.0050), at(u, x1 - 0.002, 0.0050), at(u, x1 - 0.002, 0.0010)]; lay(B, prism([R(u0 + 0.01), R((u0 + u1) / 2), R(u1 - 0.004)]), () => ({ f: gun, wear: 1, lot: 0.8 }), { sides: [1], lined: false, soft: 0.0014 }); });
      for (const x of [0.026, 0.070]) B.bar(at(u0, x - 0.006, 0.0036), at(u0, x + 0.006, 0.0036), 0.0042, FIN.steel, 8); });
    // footrests on plates that are bolted through the hull; the brake pedal on the right
    const [fp, fn] = skin.side(0.330, -0.122); for (const s of [1, -1]) { const g = [fn[0] * s, fn[1], fn[2]]; B.plate('rest10', () => outline([[-0.036, 0.040, 0.004], [0.022, 0.040, 0.004], [0.040, 0.010, 0.004], [0.022, -0.030, 0.004], [-0.022, -0.030, 0.004], [-0.040, 0.006, 0.004]]), 0.011, vec.add([s * fp[0], fp[1], fp[2]], g, 0.005), g, UPv, FIN.dark, { bevel: 0.0022 }); for (const [y, z] of [[0.356, -0.098], [0.356, -0.146], [0.311, -0.106], [0.311, -0.138]]) { const [p] = skin.side(y, z, 0.0105); B.bolt([p[0] * s, p[1], p[2]], g, 0.0040, FIN.zinc, true); } B.bar([s * (fp[0] - 0.01), 0.330, -0.122], [s * (fp[0] + 0.030), 0.330, -0.122], 0.0125, FIN.cast, 10); peg(B, s, [fp[0] + 0.026, 0.330, -0.122], 0.100); }
    { const x = fp[0] + 0.012; B.pipe([[-x, 0.354, -0.072], [-x - 0.014, 0.352, -0.050], [-x - 0.032, 0.344, -0.024], [-0.200, 0.340, -0.018]], 0.0060, FIN.steel, { seg: 10, n: 8, cap: true }); B.tile([-0.208, 0.340, -0.018], out(1), UPv, [0.042, 0.016, 0.022], 0.003, FIN.rubber, { n: 1 }); B.lathe([[0.0001, 0.010], [0.010, 0.010], [0.012, 0.006], [0.012, -0.010]], [-x + 0.002, 0.354, -0.072], out(-1), FIN.steel, 12); }
    // the tail: a slit of red round the end of it, the number under it on two flats
    { const RED = of(CLS.NONE, [0.62, 0.030, 0.018], 0.2, { e: 1.6 });
      B.both(() => { const f = face('S8', 'X4', 'E4'), y0 = 0.458, a = vec.lerp(P('S8'), P('X4'), (P('S8')[1] - y0) / (P('S8')[1] - P('X4')[1])), w = vec.lerp(P('A8'), P('E4'), (P('A8')[1] - y0) / (P('A8')[1] - P('E4')[1])), d = vec.unit(vec.sub(w, a)), l = vec.len(vec.sub(w, a)), up = vec.cross(d, f.n), at = (t, h) => vec.add(vec.add(a, d, l * t), f.n, h); B.tile(at(0.47, 0.0002), f.n, up, [0.004, 0.017, l * 0.93], 0.001, FIN.hole, { n: 1, b: 0 }); B.tile(at(0.455, 0.0014), f.n, up, [0.004, 0.0085, l * 0.86], 0.001, RED, { n: 1, b: 0 }); });
      B.both(() => { const y = 0.458, [a, n] = skin.side(y, -1.284), [b] = skin.side(y, -1.170), m = vec.lerp(a, b, 0.5), d = vec.unit(vec.sub(b, a)), l = vec.len(vec.sub(b, a)); B.tile(vec.add(m, n, 0.0002), n, UPv, [0.004, 0.015, l], 0.001, FIN.hole, { n: 1, b: 0 }); B.tile(vec.add(vec.add(m, d, -l * 0.14), n, 0.0014), n, UPv, [0.004, 0.0068, l * 0.68], 0.001, RED, { n: 1, b: 0 }); B.tile(vec.add(vec.add(m, d, l * 0.36), n, 0.0014), n, UPv, [0.004, 0.0068, l * 0.22], 0.001, of(CLS.NONE, 0x8a4a12, 0.2, { e: 0.35 }), { n: 1, b: 0 });
        B.plate('flat10', () => outline([[-0.007, -0.075, 0.002], [0.007, -0.075, 0.002], [0.007, 0.03, 0.002], [-0.007, 0.03, 0.002]]), 0.004, [0.026, 0.368, -1.2635], [0, Math.sin(-0.16), -Math.cos(-0.16)], [0, Math.cos(-0.16), Math.sin(-0.16)], FIN.dark, { bevel: 0.0008 }); });
      B.plate('tray10', () => outline([[-0.030, -0.055, 0.002], [0.030, -0.055, 0.002], [0.060, 0.060, 0.002], [-0.060, 0.060, 0.002]]), 0.004, [0, 0.401, -1.218], [0, -1, 0.1], [0, 0.1, 1], FIN.plastic, { bevel: 0 }); plateHolder(B, [0, 0.326, -1.261], -0.16, 0.14, 0.092); }
    // the steering head: a tube with a bearing in each end, forged in one with a neck that goes back into the hull, where two ears a side are bolted through its corner. t runs up along the tube from the lower clamp, f ahead of it.
    // The clamps, the stem and the legs turn round it (front()); at full lock the legs swing back to f = -0.063, x = 0.068
    { const ax = [0, Math.cos(RIG.rake), -Math.sin(RIG.rake)], fw = [0, -ax[2], ax[1]], O = [0, YL, RIG.wf - (YL - RIG.rf) * Math.tan(RIG.rake) - 0.02], at = (x, t, f) => vec.add(vec.add([x, O[1], O[2]], ax, t), fw, f), row = (w, t0, t1, f0, f1) => [[w * 0.55, t1, f1], [w, (t0 + t1) / 2 + 0.006, (f0 + f1) / 2], [w * 0.55, t0, f0], [-w * 0.55, t0, f0], [-w, (t0 + t1) / 2 + 0.006, (f0 + f1) / 2], [-w * 0.55, t1, f1]].map((q) => at(...q));
      lay(B, prism([row(0.050, -0.036, 0.094, -0.150, -0.100), row(0.049, -0.024, 0.092, -0.102, -0.066), row(0.040, 0.0165, 0.100, -0.044, -0.040), row(0.026, 0.0185, 0.108, -0.008, -0.008)]), (f, q, id) => ({ f: SHEET, wear: 1, lot: 0.10 + 0.35 * H(id, 4) }), { sides: [1], lined: false, soft: 0.0022 });
      B.lathe([[0.020, 0.0135], [0.0325, 0.0135], [0.0325, 0.0160], [0.0372, 0.0165], [0.0372, 0.0290], [0.0345, 0.0310], [0.0295, 0.0320], [0.0285, 0.0640], [0.0295, 0.0960], [0.0345, 0.0970], [0.0372, 0.0990], [0.0372, 0.1110], [0.0325, 0.1115], [0.0325, 0.1140], [0.020, 0.1140]], O, ax, FIN.mill, 22); B.bolt(at(0, 0.064, 0.0288), fw, 0.0036, FIN.brass, true);
      const set = (n, o, x, t) => { const q = at(x, t, 0); return vec.add(q, fw, vec.dot(vec.sub(o, q), n) / vec.dot(fw, n)); }; // the spot on a plane of the hull straight behind (x, t)
      for (const [a, b, c, e, key, t, w] of [['F0', 'A0', 'B0', 'F1', 'up', 0.066, 0.0215], ['F1', 'B0', 'G0', 'F2', 'low', -0.012, 0.0165]]) { const n = face(a, b, c, e).n, o = P(a), on = (x, t) => set(n, o, x, t), up = vec.unit(vec.sub(on(0.060, t + 0.01), on(0.060, t))), X = vec.cross(up, n);
        for (const s of [1, -1]) { const m = (v) => [s * v[0], v[1], v[2]]; B.plate(`ear10${key}${s}`, () => outline([[-0.036, -w - 0.004, 0.002], [0.010, -w, 0.007], [0.022, -w * 0.45, 0.007], [0.022, w * 0.45, 0.007], [0.010, w, 0.007], [-0.036, w + 0.004, 0.002]].map(([x, y, r]) => [s * x, y, r])), 0.0075, m(vec.add(on(0.060, t), n, 0.0034)), m(n), m(up), SHEET, { bevel: 0.0014 }); for (const v of [w * 0.52, -w * 0.52]) B.bolt(m(vec.add(vec.add(on(0.066, t), up, v), n, 0.0072)), m(n), 0.0046, FIN.zinc, true); } }
      // what has to follow the bars: wires over the neck, the cable of the front motor beside it, slack enough for full lock. Fast in the hull, they turn more and more with the bars towards the other end
      const bend = (x, y, z) => { const f = clamp(((y - O[1]) * fw[1] + (z - O[2]) * fw[2] + 0.084) / 0.066, 0, 1); return [0, 0, 0, 1 + 0.98 * f * f * (3 - 2 * f)]; }, boot = (q, n, r) => B.lathe([[r, 0.010], [r + 0.0022, 0.009], [r + 0.0042, 0.003], [r + 0.0068, 0.0022], [r + 0.0068, -0.002]], q, n, FIN.rubber, 10);
      const N1 = face('F0', 'F1', 'Q0').n, N2 = face('F1', 'B0', 'G0', 'F2').n, H1 = set(N1, P('F0'), 0.024, 0.108), H2 = set(N2, P('F1'), 0.072, 0.024);
      for (const s of [1, -1]) { const m = (v) => [s * v[0], v[1], v[2]], r = s > 0 ? 0.0074 : 0.0052; boot(m(H1), m(N1), 0.0056); boot(m(H2), m(N2), r);
        B.moving(bend, () => { B.hose([at(s * 0.020, 0.150, 0.004), at(s * 0.021, 0.156, -0.020), at(s * 0.023, 0.143, -0.046), m(vec.add(H1, N1, 0.022)), m(vec.add(H1, N1, -0.004))], 0.0054, { braid: s < 0, seg: 16, n: 8, ends: false });
          B.pipe([at(s * 0.058, 0.080, 0.010), at(s * 0.062, 0.062, -0.012), at(s * 0.066, 0.034, -0.034), vec.add(m(vec.add(H2, N2, 0.026)), ax, -0.004), m(vec.add(H2, N2, -0.004))], r, s > 0 ? ORANGE : FIN.hose, { seg: 18, n: 9 }); }); } }
    // the socket of the battery under a lid, a latch on it; two handles where the hull is lifted off
    { const f = face('A0', 'A1', 'B1', 'B0'), o = f.m, n = [-f.n[0], f.n[1], f.n[2]], p = [-o[0], o[1], o[2]], up = vec.unit(vec.sub(UPv, n.map((q) => q * n[1]))); B.tile(vec.add(p, n, 0.0012), n, up, [0.006, 0.058, 0.064], 0.006, coal, { n: 2, b: 0.0014 }); B.tile(vec.add(vec.add(p, n, 0.0052), up, -0.018), n, up, [0.005, 0.012, 0.030], 0.002, FIN.steel, { n: 1, b: 0.001 }); for (const q of [0.020, -0.020]) B.bar(vec.add(vec.add(p, up, 0.0295), vec.add(mulk(vec.cross(up, n), q - 0.008), n, 0.003)), vec.add(vec.add(p, up, 0.0295), vec.add(mulk(vec.cross(up, n), q + 0.008), n, 0.003)), 0.0034, FIN.steel, 7); }
    { const f = face('B4', 'B5', 'E2', 'E1'), n = f.n, o = vec.add(f.m, [0, 0.004, 0.010]), p = vec.add(vec.add(o, n, -vec.dot(vec.sub(o, f.m), n)), n, 0.0016), yaw = Math.atan2(n[2], n[0]), tip = -Math.asin(n[1]); numbers(grp, number, false, [[...p, 0.122, 1, 0, -yaw, tip], [-p[0], p[1], p[2], 0.122, -1, 0, yaw, tip]]); }
    B.into(K);
  }
  const ring = (T, x, y, z, r0, r1, t, f, bevel = 0.0016) => T.plate(`ring${r0}|${r1}`, () => { const S = new THREE.Shape(), Hh = new THREE.Path(); for (let i = 0; i <= 42; i++) { const a = (i / 42) * TAU; if (i) { S.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); Hh.lineTo(Math.cos(-a) * r0, Math.sin(-a) * r0); } else { S.moveTo(r1, 0); Hh.moveTo(r0, 0); } } S.holes.push(Hh); return S; }, t, [x, y, z], [1, 0, 0], [0, 1, 0], f, { bevel });
  function stops(T, lvl, what) {
    const G = RIG, f = [FIN.dark, FIN.bronze, FIN.bronze, FIN.mill][lvl], k = 1 + lvl * 0.10, rear = what.startsWith('rear'), x = rear ? 0.0790 : 0.0625, [y, z] = rear ? [G.rr, G.wr] : [G.rf, G.wf];
    if (what.endsWith('wheel')) return T.moving(WHEEL, () => { for (const s of rear ? [1] : [1, -1]) ring(T, s * x, 0, 0, 0.234 - lvl * 0.002, 0.262, 0.0050 + (lvl ? 0.002 : 0), RUN, 0); });
    for (const s of rear ? [1] : [1, -1]) for (const a of rear ? [1.95] : lvl > 1 ? [-1.45, 0.95] : [-1.45]) { const up = [0, Math.cos(a), Math.sin(a)], at = (r, w, q = 0) => [s * (x + w), y + up[1] * r - up[2] * q, z + up[2] * r + up[1] * q];
      { const w = rear ? 0.0265 : 0.0245, r0 = rear ? 0.040 : 0.045; T.tile(at((r0 + 0.226) / 2, w), out(s), up, [0.0055, 0.226 - r0, 0.044], 0.004, FIN.dark, { n: 1, b: 0.0012 }); }
      for (const e of [1, -1]) T.tile(at(0.232, e * 0.0125), [e, 0, 0], up, [0.016, 0.042, 0.088 * k], 0.013, f, { n: 3, b: 0.0025 }); T.tile(at(0.2125, 0), [1, 0, 0], up, [0.040, 0.020, 0.070 * k], 0.006, f, { n: 2, b: 0.002 }); for (const q of [-0.021 * k, 0.021 * k]) T.lathe([[0.0001, 0.0022], [0.0085, 0.0022], [0.0095, 0.0012], [0.0128 * k, 0.0012], [0.013 * k, -0.002]], at(0.240, 0.0205, q), [s, 0, 0], FIN.mill, 14); for (const q of [-0.036 * k, 0.036 * k]) T.bolt(at(0.224, 0.0205, q), [s, 0, 0], 0.0036); }
    return T;
  }
  // more power, more heat to get rid of: finned blocks on the flank below the shutter, one more with every step, a copper line through each; from the third step they are bronze and a second cable goes back
  const engine = (K, lvl) => into(K, (T) => { if (!lvl) return; const skin = hullOf(), cu = of(CLS.BRUSHED, 0x80614c, 0.44, { m: 1 }), fin = lvl > 2 ? FIN.bronze : FIN.cast;
    T.both(() => { const on = (y, z, h) => skin.side(y, z, h), n = skin.side(0.360, 0.05)[1], up = vec.unit(vec.sub(UPv, n.map((q) => q * n[1]))), fw = vec.unit(vec.cross(up, n)), W = 0.044, D = lvl > 1 ? 0.030 : 0.024;
      for (let k = 0; k < lvl; k++) { const [p] = on(0.362, 0.050 - k * 0.050, 0), at = (u, v, h) => vec.add(vec.add(vec.add(p, up, u), fw, v), n, h); T.tile(at(0, 0, 0.004), n, up, [0.012, 0.082, W], 0.004, FIN.dark, { n: 1, b: 0.0015 }); for (let i = 0; i < 6; i++) T.tile(at(0, (i - 2.5) * 0.0070, 0.008 + D / 2), fw, up, [0.0030, 0.070 - Math.abs(i - 2.5) * 0.004, D], 0.004, fin, { n: 1, b: 0 });
        T.pipe([at(0.076, 0.010, -0.024), at(0.066, 0.010, 0.006), at(0.050, 0.004, 0.018), at(0, 0, 0.020), at(-0.050, -0.004, 0.018), at(-0.066, -0.010, 0.004), at(-0.074, -0.010, -0.026)], 0.0056, cu, { seg: 22, n: 7 }); for (const v of [1, -1]) T.bolt(at(v * 0.036, -v * 0.021, 0.0095), n, 0.0030); }
      if (lvl > 2) { const y = () => 0.283, P = [[0.283, 0.030, -0.008], [0.283, 0.010, 0.010], [y(-0.10), -0.10, 0.012], [y(-0.22), -0.22, 0.012], [y(-0.33), -0.330, 0.012], [y(-0.35), -0.352, 0.007], [y(-0.36), -0.362, -0.008]].map(([a, z, h]) => on(a, z, h)[0]); T.pipe(P, 0.0078, ORANGE, { seg: 26, n: 8 }); { const [p, m] = on(y(-0.36), -0.358, 0); T.lathe([[0.0085, 0.008], [0.0150, 0.004], [0.0155, -0.002]], p, m, FIN.rubber, 10); } for (const z of [-0.055, -0.275]) { const [p, m] = on(y(z), z, 0.013); T.tile(p, m, UPv, [0.020, 0.024, 0.011], 0.003, FIN.plastic, { n: 1, b: 0.001 }); } } }); });
  const wheels = (mat, M) => { const G = RIG, gun = gilded(M, GUN); return [[G.rf, 0.12, 'front wheel', [0.192, 0.066, 0.132, 0.0775, 0.052, 0.032]], [G.rr, 0.18, 'rear wheel', [0.158, 0.058, 0.110, 0.0985, 0.080, 0.056]]].map(([r, w, what, [R, r0, rm, x0, x1, xw]]) => {
    const g = cast(mat, M, { r, w, spokes: 0, hub: 0, f: FIN.black, lip: FIN.dark, sz: 52, rim: r - 0.268 }), T = g.userData.T; T.moving(WHEEL, () => { hub(T, R, r0, rm, x0, x1, xw, gun, M);
      T.lathe([[R - 0.004, -xw], [R + 0.004, -xw + 0.004], [0.238, -xw * 0.78], [0.244, -xw * 0.70], [0.244, xw * 0.70], [0.238, xw * 0.78], [R + 0.004, xw - 0.004], [R - 0.004, xw]], [0, 0, 0], [1, 0, 0], FIN.black, 48); });
    stops(T, 0, what); return done(g, mat); }); };
  return { rig: RIG, build, wheels, tail: [0, 0.50, -1.262], whip: { x: 0.141, y: 0.700, z: -0.836 }, rack: [0.905, -0.72, [0.068, 0.780, -0.650]], discs: [0.0625, 0.079, 1], electric: true, clean: true, coat: true, room: 1.17, lamps: [[0, 0.82, 0.72]], brakes: (K, lvl, what) => into(K, (T) => stops(T, lvl, what)), engine };
}
