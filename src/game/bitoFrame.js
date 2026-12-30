import { graded, clamp, mix, mixc, mul, vec } from './bitoCast.js';
import { cutter, fan, strip } from './bitoComb.js';

// ---------------------------------------------------------------------------
// The frame of VERSION TEN (bitoTen.js): its flank is a web. One big clean hexagon opens round the heart, the
// flywheel (SPINNER, bitoWorks.js); a long rib runs from each of its corners out to an edge of the hull, and
// between those ribs others go across, two rings of them at most, and hang a little towards the heart, as threads
// do. So the cells are few and wide, no two alike; the tallest stand under the high part of the back.
//   KNOTS   where three ribs meet: mm ahead, mm up, tenths of a mm of half the rib there. A rib tapers from one to the next
//   CELLS   the knots round each cell. The first is the heart, the next six lie round it: ahead, up ahead, up, back, down back, down ahead
//   lattice()   the same for bitoComb.js: cut() the skin, press() the cells
// ---------------------------------------------------------------------------
const KNOTS = [
  [207, 346, 118], [207, 515, 118], [71, 597, 116], [-69, 515, 118], [-69, 346, 118], [71, 263, 118], [292, 588, 88], [222, 766, 64], [64, 704, 74], [372, 606, 66],
  [388, 690, 52], [306, 798, 50], [346, 448, 62], [240, 300, 90], [238, 214, 70], [204, 160, 62], [80, 158, 78], [-186, 316, 112], [-164, 160, 72],
  [-232, 420, 84], [-202, 524, 76], [-120, 584, 84], [-326, 432, 76], [-392, 497, 64], [-350, 535, 58], [-262, 533, 58], [-264, 240, 84], [-350, 290, 270], [-392, 386, 66],
  [-292, 161, 62], [-396, 162, 50], [-404, 232, 56]
];
const CELLS = [
  [0, 1, 2, 3, 4, 5], [1, 0, 12, 9, 6], [2, 1, 6, 7, 8], [4, 3, 21, 20, 19, 17], [5, 4, 17, 18, 16], [0, 5, 16, 15, 14, 13],
  [7, 6, 9, 10, 11], [19, 20, 25, 24, 23, 22], [17, 19, 22, 28, 27, 26], [18, 17, 26, 29], [26, 27, 31, 30, 29]
];
const SHUT = [], RIBS = [[6, 7], [12, 9], [9, 10], [19, 20], [22, 23], [22, 28], [17, 26], [19, 22], [27, 28], [27, 31]]; // cells that keep their bottoms; ribs that go across, from one of the long ones to the next

const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, u2 = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
// on(u, v): a point of the skin; long(z): u of a length. hole: pieces that something else fills
export function lattice(on, long, hole) {
  const lite = graded(), at = KNOTS.map(([z, y, r]) => [long(z / 1000), y / 1000, r / 10000]), G = { on, cells: [] }, e = 0.002, H = CELLS[0].map((i) => at[i]).reduce((s, p) => [s[0] + p[0] / 6, s[1] + p[1] / 6], [0, 0]);
  // a rib that goes across hangs towards the heart, as a thread does in a web
  const hang = (i, j) => { if (lite || !RIBS.some(([a, b]) => (a === i && b === j) || (a === j && b === i))) return []; const a = at[i], b = at[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], h = u2(c, H), k = 0.085 * l; return [[c[0] + h[0] * k, c[1] + h[1] * k, Math.min(a[2], b[2]) * 0.96, 1]]; };
  for (const [no, ids] of CELLS.entries()) {
    let N = ids.flatMap((i, k) => [at[i], ...hang(i, ids[(k + 1) % ids.length])]); const n = N.length, area = N.reduce((s, p, i) => { const q = N[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2; if (area < 0) N = [...N].reverse(); // counterclockwise
    const size = Math.sqrt(Math.abs(area) / 0.8660254), c = [0, 1].map((h) => N.reduce((s, p) => s + p[h], 0) / n), heart = no === 0, open = !SHUT.includes(no);
    // what the ribs leave, s further in: the corners, then round them
    const inner = (s) => N.map((p, i) => { const a = u2(N[(i + n - 1) % n], p), b = u2(p, N[(i + 1) % n]), d = (p[2] + s) / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] - (a[1] + b[1]) * d, p[1] + (a[0] + b[0]) * d]; });
    const arcs = N.map((p) => (lite ? (heart ? 1 : 0) : heart ? 4 : p[3] ? 2 : 3)), own = [], C0 = inner(0), len = C0.map((p, i) => { const q = C0[(i + 1) % n]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }), cut = N.map((p, i) => Math.min(heart ? 0.026 : p[3] ? 1 : clamp(size * 0.17, 0.014, 0.022), (p[3] ? 0.46 : 0.44) * Math.min(len[i], len[(i + n - 1) % n]))), more = len.map((l, i) => (lite ? 0 : Math.max(0, Math.round((l - cut[i] - cut[(i + 1) % n]) / 0.046))));
    const line = (s) => { const C = inner(s), O = []; C.forEach((p, i) => { const a = u2(p, C[(i + n - 1) % n]), q = C[(i + 1) % n], b = u2(p, q), d = Math.max(0.0004, cut[i] - s * 0.6), A = [p[0] + a[0] * d, p[1] + a[1] * d], B = [p[0] + b[0] * d, p[1] + b[1] * d]; const arc = arcs[i]; if (!arc) O.push(p); else for (let k = 0; k <= arc; k++) { const t = k / arc, x = (1 - t) * (1 - t), y = 2 * t * (1 - t), z = t * t; O.push([0, 1].map((h) => A[h] * x + p[h] * y + B[h] * z)); }
      if (more[i]) { const j = (i + 1) % n, g = u2(q, p), D = Math.max(0.0004, cut[j] - s * 0.6), E = [q[0] + g[0] * D, q[1] + g[1] * D], F = arcs[i] ? B : p; for (let k = 1; k <= more[i]; k++) O.push([0, 1].map((h) => mix(F[h], E[h], k / (more[i] + 1)))); } }); return O; };
    N.forEach((_, i) => { for (let k = 0; k <= arcs[i]; k++) own.push(i); for (let k = 1; k <= more[i]; k++) own.push(k <= more[i] / 2 ? i : (i + 1) % n); }); // which knot a point of the rim belongs to
    const L0 = line(0), m = L0.length, land = [], In = L0.map((p, k) => { const a = u2(L0[(k + m - 1) % m], p), b = u2(p, L0[(k + 1) % m]), x = -a[1] - b[1], y = a[0] + b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }) /* which way the hole is */, piece = (a, b, c, w, D) => { const q = [a, b, c].map((p) => [p[0], p[1]]), d = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]); if (Math.abs(d) < 1e-9) return; const X = q[1][0] - q[0][0], Y = q[1][1] - q[0][1], U = q[2][0] - q[0][0], V = q[2][1] - q[0][1], flat = (w) => { const gx = ((w[1] - w[0]) * V - (w[2] - w[0]) * Y) / d, gy = ((w[2] - w[0]) * X - (w[1] - w[0]) * U) / d; return (p) => w[0] + (p[0] - a[0]) * gx + (p[1] - a[1]) * gy; }, fw = flat(w), fx = flat(D.map((v) => v[0])), fy = flat(D.map((v) => v[1])); if (d < 0) q.reverse(); q.w = (p) => clamp(fw(p), 0, 1); q.d = (p) => [fx(p), fy(p)]; land.push(q); };
    for (let k = 0; k < m; k++) { const j = (k + 1) % m; piece(N[own[k]], L0[k], L0[j], [0, 1, 1], [In[k], In[k], In[j]]); if (own[k] !== own[j]) piece(N[own[k]], N[own[j]], L0[j], [0, 0, 1], [In[k], In[j], In[j]]); }
    const P = L0.map((q) => { const p = on(...q), tu = vec.sub(on(q[0] + e, q[1]), p).map((v) => v / e), tv = vec.sub(on(q[0], q[1] + e), p).map((v) => v / e); let N0 = vec.unit(vec.cross(tu, tv)); if (N0[0] < 0) N0 = N0.map((v) => -v); return { q, p, tu, tv, n: N0 }; });
    const o = on(...c), tu = vec.sub(on(c[0] + e, c[1]), o), tv = vec.sub(on(c[0], c[1] + e), o); let nn = vec.unit(vec.cross(tu, tv)); if (nn[0] < 0) nn = nn.map((v) => -v);
    const k = sst(0.05, 0.15, size), dip = heart ? 0.0050 : mix(0.0030, 0.0042, k), deep = heart ? 0.030 : open ? mix(0.015, 0.026, k) : 0.0125; // how far the rib falls off towards the hole; how deep the hole is
    G.cells.push({ c, no, size, heart, open, land, net: N.map((p) => [p[0], p[1]]), nets: N.map((p, i) => [c, [p[0], p[1]], [N[(i + 1) % n][0], N[(i + 1) % n][1]]]), In, P, line, o, n: nn, dip, deep, r: size / 2, pan: { ledge: open ? 1 : 0, deep }, shape(p, w, g) { const N1 = [p[5], p[6], p[7]], [a, b] = g.d(p), d = vec.add(vec.add([0, 0, 0], tu, a), tv, b), f = vec.unit(vec.add(d, N1, -vec.dot(d, N1))), r = clamp((w - 0.42) / 0.58, 0, 1), l = 1 - Math.sqrt(1 - r * r * 0.98); for (let h = 0; h < 3; h++) { p[2 + h] -= N1[h] * dip * l; p[5 + h] += f[h] * r * r * 0.85; } return p; } });
  }
  cutter(G, hole);
  G.press = (T, f, look, { lot = 0.5, hint = null, dust = [0.095, 0.067, 0.042] } = {}) => { for (const g of G.cells) { const { P, In, line, deep, dip, size, open, heart, o, n } = g, col = look(g), tint = (N, w) => mixc(mul(col, w), dust, clamp(N[1], 0, 1) * 0.42 + 0.04);
    const L0 = P.map((p) => p.q), run = open ? Math.min(0.0125, deep * 0.5) : Math.min(size * 0.2, 0.011), into = P.map(({ tu, tv, n: N }, i) => { const d = In[i]; const v = vec.add(vec.add([0, 0, 0], tu, d[0]), tv, d[1]); return vec.unit(vec.add(v, N, -vec.dot(v, N))); });
    const row = (s, h, a, b, x, w) => { const L = s ? line(s) : L0; return P.map((p, i) => { const du = L[i][0] - p.q[0], dv = L[i][1] - p.q[1], N = vec.unit(vec.add(vec.add([0, 0, 0], p.n, a), into[i], b)); return T.v(...vec.add(vec.add(vec.add(p.p, p.tu, du), p.tv, dv), p.n, -h), ...N, tint(N, w), f, x, lot); }); }, edge = dip * 0.86;
    if (lite) { const D = heart ? g.o[0] - 0.048 : g.o[2] < -0.20 ? deep * 0.5 : deep /* the heart has its wheel in front of the bottom; at the back the wheel's housing lies close under the skin */, a = row(-0.0045, edge + 0.0050, 1, 0.9, 0.3, 0.8), a1 = row(0.0002, edge + 0.0002, 1, 0.9, 0.3, heart ? 0.5 : 0.9), b = row(run * 1.2, D, 0.5, 1, 0, heart ? 0.03 : 0.34); strip(T, a, a1, true); strip(T, a1, b, true); const low = row(run * 1.2, D, 1, 0, 0, open ? 0.10 : 0.62); if (!open || !hint) { fan(T, low); continue; } const mid = T.v(...vec.add(o, n, -D), ...n, mul(hint(g), heart ? 0.4 : 1), f, 0, lot); low.forEach((v, i) => fan(T, [mid, v, low[(i + 1) % low.length]])); continue; }
    const big = sst(0.05, 0.12, size), R = [row(-0.0012, edge + 0.0006, 1, 0.72, 0.72, 1), row(run * 0.20, edge + deep * 0.12, 0.72, 1, mix(0.60, 0.80, big), 1)];
    if (open) { R.push(row(run * 0.62, edge + deep * 0.42, 0.22, 1, 0.30, 0.86), row(run, deep, -0.05, 1, 0.12, 0.52)); if (!heart) { const lip = mix(0.0085, 0.0020, sst(0.056, 0.115, size)); if (lip > 0.003) R.push(row(run + lip, deep + 0.0016, 0.9, 0.4, 0.55, 0.55)); R.push(row(run + (lip > 0.003 ? lip + 0.0006 : -0.001), deep + 0.0052, -0.4, 1, 0, 0.16)); } else R.push(row(run + 0.0006, deep + 0.006, -0.3, 1, 0, 0.20)); }
    else R.push(row(run * 0.7, edge + deep * 0.62, 0.6, 1, 0.1, 0.86), row(run * 1.5, edge + deep * 0.95, 1, 0.30, 0, 0.74));
    for (let i = 1; i < R.length; i++) strip(T, R[i - 1], R[i], true); if (!open) { const mid = T.v(...vec.add(o, n, -deep - dip * 0.4), ...n, tint(n, 0.66), f, 0, lot), low = R.at(-1); low.forEach((v, i) => fan(T, [mid, v, low[(i + 1) % low.length]])); } } };
  return G;
}
