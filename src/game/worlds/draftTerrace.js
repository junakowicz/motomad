import { mbuf } from './sporeKit.js';
import { STEP, shape } from './draftLand.js';
import { WALL, TOP, HUE, mul, mixc } from './draftKit.js';

// ---------------------------------------------------------------------------
// The country as it was printed: the shape from draftLand.js cut into level
// steps, with an upright wall wherever one layer ends and the next lies on it.
// Fine cells beside the road, coarser ones up the slope; where the two meet
// they lie in the same planes, so no seam shows.
// ---------------------------------------------------------------------------
const NEAR = 3, FAR = 6, MEET = 15;

// every few layers somebody changed the spool: [colour, layers]
const SPOOLS = [[HUE.bone, 3], [HUE.putty, 4], [HUE.tea, 2], [HUE.grey, 4], [HUE.sand, 5], [HUE.brick, 1], [HUE.bone, 4], [HUE.stone, 2], [HUE.sage, 1], [HUE.putty, 3], [HUE.rose, 1], [HUE.sand, 3], [HUE.slate, 1], [HUE.tea, 3], [HUE.milk, 2], [HUE.grey, 3]];
const REEL = SPOOLS.flatMap(([c, n]) => Array.from({ length: n }, (_, i) => mul(c, 1.12 + 0.14 * ((i * 7) % 3) / 2)));
export const spool = (k) => REEL[((k % REEL.length) + REEL.length) % REEL.length];

export function terrace(dr) {
  const T = dr.g, t = dr.t, K = dr.k, wd = t.wallDist, S = t.samples, o = { lay: 0, reach: 0, a: 0, d0: 0 };
  const cells = (size, lo, hi) => { // cells of a world grid between lo and hi metres behind the fence
    const seen = new Set(), n = Math.ceil(hi === Infinity ? 300 / size : hi / size) + 1;
    for (let i = 0; i < t.N; i += Math.max(1, Math.floor(size * 0.6 / t.ds))) { const s = S[i], G = T.lie, k = i * G.W; if (G.a[k + 10] < 0.02) continue; const far = Math.min(hi, G.a[k + 11]); for (const q of [1, -1]) for (let j = Math.floor(lo / size); j <= n; j++) { const d = wd + j * size * 0.8; if (d - wd > far + size) break; const ix = Math.floor((s.x + s.nx * d * q) / size), iz = Math.floor((s.z + s.nz * d * q) / size); for (const [u, v] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) seen.add((ix + u + 5000) * 10000 + iz + v + 5000); } }
    return seen;
  };
  const cut = (P, k, keep) => { // the part of a polygon above (1) or below (-1) layer k; points: [x, z, u, nx, nz]
    const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = (a[2] - k) * keep, db = (b[2] - k) * keep; if (da >= 0) out.push(a); if ((da > 0 && db < 0) || (da < 0 && db > 0)) { const f = da / (da - db); out.push(a.map((v, j) => v + (b[j] - v) * f)); } } return out;
  };
  const pour = (size, lo, hi) => {
    const pts = new Map(), at = (ix, iz) => { const key = ix * 20000 + iz; let p = pts.get(key); if (p) return p; const x = ix * size, z = iz * size, q = T.query(x, z), d = q.d - wd, i = q.i, h = shape(q.y - 0.32, x, z, q, T, o); p = { x, z, d, i, u: h / STEP, ok: o.lay > 0.02 && d < o.reach && d > -1.2, h }; pts.set(key, p); return p; };
    const nor = (ix, iz) => { const p = at(ix, iz); if (p.g) return p.g; const gx = at(ix + 1, iz).h - at(ix - 1, iz).h, gz = at(ix, iz + 1).h - at(ix, iz - 1).h, l = Math.hypot(gx, gz) || 1; return (p.g = [-gx / l, -gz / l]); }; // downhill
    for (const c of cells(size, lo, hi)) {
      const ix = Math.floor(c / 10000) - 5000, iz = c % 10000 - 5000, C = [[ix, iz], [ix + 1, iz], [ix + 1, iz + 1], [ix, iz + 1]], P = C.map(([a, b]) => at(a, b)); if (!P.every((p) => p.ok)) continue; const dm = Math.min(...P.map((p) => p.d)), dM = Math.max(...P.map((p) => p.d)); if (dm > hi || dM < lo || dM < 0.2) continue;
      K.stretch(P[0].i * t.ds); const b = mbuf(K, 'print'), W = C.map(([a, q], j) => { const g = nor(a, q); return [P[j].x, P[j].z, P[j].u, g[0], g[1]]; });
      const ahead = Math.abs(W[0][2] - W[2][2]) < Math.abs(W[1][2] - W[3][2]) ? [[0, 2, 1], [0, 3, 2]] : [[0, 3, 1], [1, 3, 2]]; // split the square along its contour
      for (const tri of ahead) tread(b, tri.map((j) => W[j]));
    }
  };
  const V = (b, x, y, z, nx, ny, nz, c, u, v, s) => { b.pos.push3(x, y, z); b.nor.push3(nx, ny, nz); b.col.push3(c[0], c[1], c[2]); b.uv.push2(u, v); b.surf.push4(s); };
  const FLOOR = [TOP, 0.42, 0.78, 0.62], SIDE = [WALL, 0.3, 0.62, 0.22];
  const tread = (b, P) => {
    const k0 = Math.floor(Math.min(P[0][2], P[1][2], P[2][2]) + 1e-6), k1 = Math.floor(Math.max(P[0][2], P[1][2], P[2][2]) - 1e-6);
    for (let k = k0; k <= k1; k++) {
      let A = k > k0 ? cut(P, k, 1) : P; if (k < k1) A = cut(A, k + 1, -1); const y = k * STEP, c = mixc(spool(k), HUE.soil, 0.12);
      for (let i = 1; i < A.length - 1; i++) { for (const p of [A[0], A[i], A[i + 1]]) V(b, p[0], y, p[1], 0, 1, 0, c, p[0], p[1], FLOOR); K.verts += 3; }
      if (k > k0) { // the edge of this layer, seen from below
        const L = []; for (let i = 0; i < 3 && L.length < 2; i++) { const p = P[i], q = P[(i + 1) % 3]; if ((p[2] - k) * (q[2] - k) < 0 || (p[2] === k && q[2] !== k)) { const f = (k - p[2]) / (q[2] - p[2]); L.push(p.map((v, j) => v + (q[j] - v) * f)); } } if (L.length < 2) continue;
        let [a, e] = L; const nx = a[3] + e[3], nz = a[4] + e[4]; if ((e[0] - a[0]) * nz - (e[1] - a[1]) * nx < 0) [a, e] = [e, a]; // a is on the left for somebody standing below
        const na = Math.hypot(a[3], a[4]) || 1, ne = Math.hypot(e[3], e[4]) || 1, u = (p) => p[0] * 0.7071 + p[1] * 0.7071, uv = Math.abs(u(a) - u(e)) > Math.abs((a[0] - e[0]) - (a[1] - e[1])) * 0.7071 ? u : (p) => (p[0] - p[1]) * 0.7071, y0 = y - STEP, lo = mul(c, 0.62);
        const A0 = [a[0], y0, a[1]], B0 = [e[0], y0, e[1]], q = (p, yy, n, nn, cc) => V(b, p[0], yy, p[2], n[3] / nn, 0, n[4] / nn, cc, uv([p[0], p[2]]), yy, SIDE);
        q(A0, y0, a, na, lo); q(B0, y0, e, ne, lo); q(B0, y, e, ne, c); q(A0, y0, a, na, lo); q(B0, y, e, ne, c); q(A0, y, a, na, c); K.verts += 6;
      }
    }
  };
  pour(NEAR, 0, MEET); pour(FAR, MEET - 1, Infinity);
}
