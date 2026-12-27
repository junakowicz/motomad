import { S, COL, hex } from '../kit.js';
import { vnoise } from '../terrain.js';
import * as D from './ditchLib.js';
import * as M from './skinKit.js';
import { sheet, tube, HUE, SHELL, SINEW, TAU, clamp, mix, sst, mul, mixc, R } from './bitoKit.js';

// ---------------------------------------------------------------------------
// The hand. A left one, a hundred and five metres from the water to the tip of
// its middle finger, palm to whoever comes from ISLA VERDE. Nobody knows who
// ordered it. It is built the way a machine is built: cast links on pins,
// bearing drums at every joint, cables over sheaves along the back, rams, and
// covers of cast polymer bolted on where somebody would see them.
//   frame    y up, z out of the palm, x to the right of who looks at the palm
//            (so the thumb is at -x); y 0 is the sea
//   joint()  drum, fork and bolts   bone()  one link with its cover
// ---------------------------------------------------------------------------
const Q = Math.PI / 2, { RUST, pick } = M;
const CAST = { col: hex(0x5d625c), surf: [0.62, 0.35, 0.45, 0] }, PIN = { col: hex(0x2b2d2c), surf: [0.42, 0.6, 0.3, 0] }, ROD = { col: hex(0x9a9c98), surf: [0.25, 0.8, 0.1, 0] }, OCHRE = { col: hex(0x9a7c3a), surf: S.paint }, DARK = { col: hex(0x24272a), surf: S.steel };

// a bearing across x: stepped ends, a ring of bolts
function drum(K, w, rad, { bolts = 8, col = PIN } = {}) {
  const h = w / 2; K.lathe('kit', [[0.02, -h - rad * 0.22], [rad * 0.34, -h - rad * 0.22], [rad * 0.38, -h - rad * 0.12], [rad * 0.8, -h - rad * 0.12], [rad * 0.86, -h], [rad, -h], [rad, -h * 0.55], [rad * 0.93, -h * 0.5], [rad * 0.93, h * 0.5], [rad, h * 0.55], [rad, h], [rad * 0.86, h], [rad * 0.8, h + rad * 0.12], [rad * 0.38, h + rad * 0.12], [rad * 0.34, h + rad * 0.22], [0.02, h + rad * 0.22]], 26, { rz: Q, ...col, cap: false });
  for (const s of [-1, 1]) for (let i = 0; i < bolts; i++) { const a = (i + 0.5) / bolts * TAU; K.cyl('kit', rad * 0.07, rad * 0.07, rad * 0.12, 6, { x: s * (h + rad * 0.12) + (s < 0 ? 0 : rad * 0.12), y: Math.cos(a) * rad * 0.6, z: Math.sin(a) * rad * 0.6, rz: Q, ...ROD }); }
}
// a cast plate from pin to pin, in the y/z plane at x
function link(K, x, len, r0, r1, mid, th, o = CAST) {
  const P = [], N = 9; for (let i = 0; i <= N; i++) { const a = Math.PI + i / N * Math.PI; P.push([Math.cos(a) * r0, Math.sin(a) * r0]); } P.push([mix(r0, mid, 0.8), len * 0.24], [mid, len * 0.4], [mid, len * 0.62], [mix(r1, mid, 0.7), len * 0.78]); for (let i = 0; i <= N; i++) { const a = i / N * Math.PI; P.push([Math.cos(a) * r1, len + Math.sin(a) * r1]); } P.push([-mix(r1, mid, 0.7), len * 0.78], [-mid, len * 0.62], [-mid, len * 0.4], [-mix(r0, mid, 0.8), len * 0.24]);
  K.at(x, 0, 0, 0, () => { K.hull(P, th / 2, th / 2, o); for (const s of [-1, 1]) { const w = mid * 0.52; K.hull([[-w, len * 0.33], [w, len * 0.33], [w * 0.8, len * 0.68], [-w * 0.8, len * 0.68]], th / 2 + 0.05, th / 2 + 0.05, { col: mul(o.col, 0.55), surf: o.surf }); break; } });
}
export function ram(K, A, B, rad, t = 0.58) { const P = A.map((v, i) => mix(v, B[i], t)); K.beam(A, P, rad * 2, { round: 12, ...OCHRE }); K.beam(A.map((v, i) => mix(v, B[i], t - 0.05)), A.map((v, i) => mix(v, B[i], t + 0.015)), rad * 2.4, { round: 12, ...PIN }); K.beam(P, B, rad * 1.05, { round: 10, ...ROD }); for (const E of [A, B]) K.at(E[0], E[1], E[2], 0, () => K.lathe('kit', [[0.02, -rad * 1.5], [rad * 1.25, -rad * 1.5], [rad * 1.25, rad * 1.5], [0.02, rad * 1.5]], 12, { rz: Q, ...PIN, cap: false })); }
// a cast cover: a flat cushion with a hard edge, bolted at its corners. Its middle is at the origin, it bulges to +z
function pad(K, r, w, h, d, { pow = 4, n = 14, m = 12, tone = 1, taper = 0, bend = 0, bolts = true, hue = 0.5, dirt = 0.55 } = {}) {
  const sd = r() * 40, base = mul(mixc(HUE.milk, HUE.tea, clamp(hue + R(r, -0.15, 0.15), 0, 1)), tone), P = (u, v) => { const x = u * w / 2 * (1 - taper * (v + 1) / 2), y = v * h / 2, c = (t, l) => { const k = clamp((1 - Math.abs(t)) * l / 2 / Math.min(0.9, l * 0.11), 0, 1); return k * (1.35 - 0.35 * k); }, e = Math.min(c(u, w), c(v, h)) * (0.84 + 0.16 * (1 - u * u) * (1 - Math.pow(Math.abs(v), pow))); return [x, y, d * e + bend * v * v]; }; // a chamfer all round and nearly flat inside
  const g = (i, n0) => { const t = i / n0 * 2 - 1; return Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 2.1)); };
  sheet(K, n, m, (i, j) => P(g(i, n), g(j, m)), { col: (i, j) => mul(base, 0.86 + 0.2 * vnoise(i * 0.4 + sd, j * 0.5)), uv: (i, j) => [g(i, n) * w / 2 + w / 2, g(j, m) * h / 2 + h / 2], surf: [SHELL, 0, 0.05, dirt] });
  const rim = []; for (let k = 0; k <= 40; k++) { const a = k / 40 * 8, s = Math.floor(a) % 8, f = a - Math.floor(a); const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], e = Math.floor(k / 10) % 4, t = (k % 10) / 10; rim.push([mix(q[e][0], q[(e + 1) % 4][0], t), mix(q[e][1], q[(e + 1) % 4][1], t)]); }
  sheet(K, 40, 1, (i, j) => { const p = P(rim[i][0], rim[i][1]); return [p[0], p[1], p[2] - j * Math.max(0.5, d * 0.45)]; }, { col: mul(base, 0.62), uv: (i, j) => [i * (w + h) / 20, j * 0.6], surf: [SHELL, 0, 0, 0.7], hard: true });
  // the same cover again in five faces, a hand under the first: what is left of it from far off, where small faces are not drawn (lod.js)
  { const X = w / 2 - Math.min(0.9, w * 0.11), Y = h / 2 - Math.min(0.9, h * 0.11), z1 = d * 0.80 + Math.min(0, bend), z0 = -d * 0.4, C = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]], o = { col: mul(base, 0.94), uv: (i, j) => [i * w, j * h], surf: [SHELL, 0, 0.05, dirt], hard: true }, k = (y) => 1 - taper * (y / h + 0.5);
    sheet(K, 1, 1, (i, j) => { const y = j ? Y : -Y; return [(i ? X : -X) * k(y), y, z1]; }, o); sheet(K, 4, 1, (i, j) => { const q = C[i % 4]; return [q[0] * k(q[1]), q[1], j ? z0 : z1]; }, { ...o, col: mul(base, 0.62) }); }
  if (bolts) for (const [u, v] of [[-0.86, -0.88], [0.86, -0.88], [0.86, 0.88], [-0.86, 0.88], [-0.88, 0], [0.88, 0]]) { const p = P(u, v); K.cyl('kit', 0.26, 0.24, 0.28, 7, { x: p[0], y: p[1], z: p[2] - 0.05, rx: Q, ...RUST }); }
}
const grid = (K, w, h, z, step, t = 0.22, o = RUST) => { for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.max(1, Math.round(w / step))) K.beam([x, 0, z], [x, h, z], t, o); for (let y = 0; y < h + 0.01; y += h / Math.max(1, Math.round(h / step))) K.beam([-w / 2, y, z], [w / 2, y, z], t, o); };
// one bone: pin at the origin, next pin at y len. bare: its cover is gone, or it never had one
function bone(K, r, { len, w, d, w2 = w * 0.92, d2 = d * 0.9, bare = false, back = true, cable = true, tip = false }) {
  const rj = d * 0.5, r1 = d2 * 0.5; drum(K, w * 0.98, rj * 0.94);
  for (const s of [-1, 1]) link(K, s * w * 0.40, len, rj * 1.06, tip ? r1 * 0.8 : r1 * 1.02, d * 0.33, w * 0.1); // two cast plates, one each side of the drums
  for (let i = 0, n = Math.max(2, Math.round(len / 3.2)); i < n; i++) { const y0 = rj + (len - rj - r1) * i / n, y1 = rj + (len - rj - r1) * (i + 1) / n, x = w * 0.36, z = d * 0.2; K.beam([-x, y0, z], [x, y1, z], 0.3, RUST); K.beam([x, y0, -z], [-x, y1, -z], 0.3, RUST); K.beam([-x, y0, -z], [x, y0, -z], 0.34, RUST); } // what stiffens them
  K.box('kit', w * 0.44, len * 0.66, d * 0.34, { y: len * 0.18, ...DARK });
  if (!bare) K.at(0, len * (tip ? 0.56 : 0.5), d * 0.20, 0, () => pad(K, r, w * 0.96, len - (tip ? rj * 0.7 : rj + r1) * 0.96, d * 0.42, { taper: tip ? 0.12 : 0.04, bend: tip ? -d * 0.08 : 0 }));
  if (back) for (let i = 0; i < 3; i++) { const y0 = rj * 1.05 + (len - rj - r1) * i / 3, l = (len - rj - r1) / 3; K.box('kit', w * (0.72 - i * 0.05), l * 1.06, 0.3, { y: y0, z: -d * 0.38 - i * 0.03, rx: -0.03, ...CAST, taper: 0.94 }); for (const s of [-1, 1]) K.cyl('kit', 0.16, 0.16, 0.2, 6, { x: s * w * 0.28, y: y0 + l * 0.5, z: -d * 0.38 - 0.2 - i * 0.03, rx: -Q, ...RUST }); }
  if (cable) for (const s of [-1, 1]) { const x = s * w * 0.17; tube(K, (t) => [x, mix(-rj * 0.3, len + r1 * 0.2, t), -d * (0.5 + 0.10 * Math.sin(t * Math.PI))], () => 0.3, { n: 7, m: 6, len, tiles: 1, col: mul(HUE.sinew, 0.8), surf: [SINEW, 0, 0.25, 0.4] }); }
  if (tip) { K.lathe('kit', [[0.05, -w * 0.36], [r1 * 0.78, -w * 0.36], [r1 * 0.78, w * 0.36], [0.05, w * 0.36]], 16, { y: len, rz: Q, ...PIN, cap: false }); K.box('kit', w * 0.5, 0.5, 0.5, { y: len + r1 * 0.7, ...RUST }); }
}
// caged ladder up the present y axis, climbed from -z
export function ladder(K, h, { cage = true } = {}) { for (const s of [-1, 1]) K.beam([s * 0.26, 0, 0], [s * 0.26, h, 0], 0.07, OCHRE); for (let y = 0.3; y < h; y += 0.34) K.beam([-0.26, y, 0], [0.26, y, 0], 0.035, RUST); if (cage) for (let y = 2.2; y < h; y += 1.1) { let p = null; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI, c = [Math.cos(a) * 0.42, y, -Math.sin(a) * 0.72]; if (p) K.beam(p, c, 0.05, OCHRE); p = c; } if (y + 1.1 < h) for (const a of [0.9, Q, 2.24]) K.beam([Math.cos(a) * 0.42, y, -Math.sin(a) * 0.72], [Math.cos(a) * 0.42, y + 1.1, -Math.sin(a) * 0.72], 0.04, OCHRE); } }
export function walk(K, r, w, d, { rail = [1, 1, 1, 1] } = {}) { K.box('kit', w, 0.14, d, { col: mul(COL.rust, 0.7), surf: S.rust }); const e = [[-w / 2, -d / 2, w / 2, -d / 2], [w / 2, -d / 2, w / 2, d / 2], [w / 2, d / 2, -w / 2, d / 2], [-w / 2, d / 2, -w / 2, -d / 2]]; e.forEach(([a, b, c, g], i) => { if (!rail[i]) return; const n = Math.max(1, Math.round(Math.hypot(c - a, g - b) / 1.6)); for (let k = 0; k <= n; k++) { const t = k / n; K.beam([mix(a, c, t), 0, mix(b, g, t)], [mix(a, c, t), 1.1, mix(b, g, t)], 0.06, OCHRE); } for (const y of [0.55, 1.1]) K.beam([a, y, b], [c, y, g], 0.06, OCHRE); }); }

export function hand(W, S0, lat, fwd, look) {
  const m0 = W.f(S0), x = m0.x + m0.nx * lat + m0.tx * fwd, z = m0.z + m0.nz * lat + m0.tz * fwd, P = W.f(look), K = W.K, r = W.r, ry = Math.atan2(P.x - x, P.z - z), dr = W.dr; D.steel(dr); K.stretch(W.s(S0 + 30)); W.dr.solid0.push([x, z, 34]);
  K.at(x, W.SEA, z, ry, () => {
    // what it stands on: a caisson on piles, with the tide on it
    K.lathe('kit', [[17, -9], [17, 1.2], [16.4, 1.8], [12.2, 2.4], [12.2, 3.2], [7.4, 3.8]], 34, { col: mul(COL.conc, 0.92), surf: S.conc }); K.lathe('kit', [[17.08, -3], [17.08, 0.5], [17.04, 1.0]], 34, { col: hex(0x33392a), surf: [0.4, 0, 0, 0], cap: false });
    for (let i = 0; i < 12; i++) { const a = (i + 0.3) / 12 * TAU, c = Math.cos(a) * 18, s = Math.sin(a) * 18; K.beam([c, -8, s], [c, R(r, 2.6, 3.4), s], 0.8, { round: 9, ...RUST }); if (i % 3) K.at(c * 1.03, 0.4, s * 1.03, -a, () => M.tyre(K, r, 0.9, 0.5, { rz: Q })); }
    // forearm: one mast, six rods round it, and the cables that did the work
    K.lathe('kit', [[5.6, 3], [5.6, 4.4], [4.4, 5], [4.0, 14], [3.8, 25], [5.0, 26.2], [5.0, 27.4]], 26, CAST); for (const y of [9.5, 15, 20.5]) K.lathe('kit', [[4.0, y], [6.6, y], [6.6, y + 0.7], [4.0, y + 0.7]], 26, { ...CAST, col: mul(CAST.col, 0.8) });
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, c = Math.cos(a), s = Math.sin(a); if (i !== 4) ram(K, [c * 7.4, 3.6, s * 7.4], [c * 6.0, 26.6, s * 5.0], 0.85, 0.6 + 0.1 * Math.sin(i * 3)); for (const q of [-0.16, 0.16]) tube(K, (t) => [Math.cos(a + 0.5 + q) * mix(5.9, 5.2, t), mix(4, 29, t), Math.sin(a + 0.5 + q) * mix(5.9, 4.4, t)], () => 0.32, { n: 7, m: 6, len: 25, tiles: 1, col: mul(HUE.sinew, 0.74), surf: [SINEW, 0, 0.2, 0.45] }); }
    // three of its cuffs are left; the fourth lies on the caisson
    for (const [a, y, h, tl] of [[Q, 7.4, 16.5, 0], [Q + 2.1, 7.4, 16.5, 0], [Q - 2.1, 8.6, 15.4, 0.05]]) K.at(Math.cos(a) * 7.3, y + h / 2, Math.sin(a) * 7.3, Q - a, () => pad(K, r, 11.4, h, 2.2, { n: 16, m: 10, hue: 0.4, dirt: 0.75 }), -0.02, tl);
    K.at(9, 4.1, -11, 0.8, () => pad(K, r, 11, 14, 2.4, { hue: 0.6, dirt: 0.9 }), -1.45, 0.1);
    K.at(0, 18.6, 9.62, 0, () => { D.letters(dr, 'LEFT', 7.4, 2.5, { col: '#2c2c28', worn: 0.45 }); D.letters(dr, '1 OF 2', 5.2, 1.4, { y: -2.4, col: '#2c2c28', worn: 0.5 }); });
    // wrist: a cross pin between two cheeks
    K.at(0, 31, 0, 0, () => { drum(K, 17, 4.3, { bolts: 12 }); for (const s of [-1, 1]) { K.box('kit', 2.0, 9.4, 8.2, { x: s * 6.4, y: -5.4, ...CAST, taper: 0.9 }); } });
    K.at(0, 31, 0, 0, () => palm(K, r, W), 0.045, 0.05);
    ladderTo(K);
    // the boat somebody rowed out in, and did not come back for
    K.at(-15.5, -0.3, 13, 0.6, () => D.boat(K, r, { L: 7, col: hex(0x6f8a88), cabin: false }), 0, 0.05); K.at(-13.4, 2.3, 10.2, 0.6, () => { K.beam([0, -2.5, 0], [0, 1, 0], 0.3, RUST); K.cable([0, 0.6, 0], [-1.6, -1.6, 2.4], 0.5, 0.04, 6, M.ROPE); });
  });
  return { x, z, ry };
}
function ladderTo(K) { K.at(4.6, 3.6, -5.9, 0, () => ladder(K, 24)); K.at(4.4, 27.7, -6.4, 0, () => walk(K, null, 5.4, 2.6)); }
// y 0 is the wrist pin, KN the row of knuckles
const KN = 33;
function palm(K, r, W) {
  const w0 = 21, w1 = 34, d = 8.4, X = (y) => mix(w0, w1, sst(0, 24, y)) / 2;
  // chassis: ribs, spars and a deep beam that the fingers hang on
  for (const s of [-1, 1]) { K.hull([[-3.6, -3.6], [3.6, -3.6], [4.0, 6], [3.4, KN - 3], [-3.4, KN - 3], [-4.0, 6]], 0.8, 0.8, CAST); K.at(s * 5.2, 0, 0, 0, () => K.hull([[-3.8, -3.8], [3.8, -3.8], [4.2, 8], [3.6, KN - 3], [-3.6, KN - 3], [-4.2, 8]], 0.7, 0.7, CAST), 0, s * -0.05); let p = null; for (let y = 3; y <= KN - 2; y += 5) { const c = [s * X(y) * 0.94, y, 0]; if (p) { K.beam([p[0], p[1], 2.4], [c[0], c[1], 2.4], 0.8, { ...CAST, t2: 1.2 }); K.beam([p[0], p[1], -2.6], [c[0], c[1], -2.6], 0.8, { ...CAST, t2: 1.2 }); K.beam([p[0], p[1], 2.4], [c[0], c[1], -2.6], 0.4, RUST); } p = c; } }
  for (let y = 4; y < KN - 2; y += 4.6) for (const z of [2.6, -2.8]) K.beam([-X(y) * 0.94, y, z], [X(y) * 0.94, y, z], 0.7, { ...RUST, t2: 1.0 }); for (let y = 4; y < KN - 6; y += 4.6) for (const s of [-1, 1]) K.beam([s * X(y) * 0.9, y, -2.8], [s * 1.5, y + 4.6, -2.8], 0.4, RUST);
  K.box('kit', w1 * 1.0, 4.4, 5.8, { y: KN - 6.4, ...CAST }); for (let i = 0; i < 12; i++) K.box('kit', 0.4, 4.0, 0.5, { x: (i - 5.5) * 2.8, y: KN - 6.2, z: 3.0, col: mul(CAST.col, 0.75), surf: CAST.surf });
  // covers on the palm. One has gone, and the light comes through where it was
  const P = (x, y, w, h, dd, o = {}) => K.at(x, y, 3.0, 0, () => { if (h < 12) return pad(K, r, w, h, dd, o); const q = h * 0.62; K.at(0, (h - q) / 2 + 0.12, 0, 0, () => pad(K, r, w, q - 0.24, dd, o)); K.at(0, -(q / 2) + 0.0, -0.1, 0, () => pad(K, r, w * 0.96, h - q, dd * 0.94, { ...o, hue: (o.hue ?? 0.5) + 0.1 })); K.box('kit', w * 0.8, 0.7, 1.4, { y: h / 2 - q - 0.3, z: 0.4, ...DARK }); }, o.rx || 0, o.rz || 0);
  P(-7.6, 9.4, 11.6, 16.6, 4.0, { rz: 0.16, hue: 0.45, n: 18, m: 16 }); P(6.6, 7.6, 11.8, 13.2, 2.9, { rz: -0.06, hue: 0.6 }); P(7.8, 19.6, 13.4, 8.6, 2.2, { hue: 0.35 }); P(-12.0, 23.8, 7.6, 7.2, 1.9, { hue: 0.55 }); P(4.2, KN - 4.0, 7.6, 5.8, 1.9, { hue: 0.5 }); P(12.4, KN - 4.4, 7.6, 5.4, 1.8, { hue: 0.7 }); P(-12.6, KN - 4.0, 7.6, 5.6, 1.9, { hue: 0.4 });
  K.at(-3.2, 17.4, 2.2, 0, () => { grid(K, 9, 10.5, 0, 1.6, 0.2); for (let i = 0; i < 9; i++) K.cable([R(r, -4, 4), 10, 0.6], [R(r, -4, 4), R(r, -1, 3), R(r, 0.6, 1.8)], R(r, -0.4, 0.8), 0.09, 5, pick(r, [COL.black, hex(0x5a2a1c), hex(0x3a3f42)])); K.box('kit', 3, 4, 2, { x: 1.6, y: 2.6, z: -1.4, ...DARK }); });
  // the back: five pairs of cable over sheaves, two rams, and a way up
  const F = [[-12.7, 0.10, 0], [-4.3, 0.028, 1.5], [4.2, -0.05, 1.0], [12.3, -0.135, -1.6]]; // the four knuckles: place, spread, how high
  F.forEach(([fx, sp, up], i) => { for (const s of [-1, 1]) { const a = [fx * 0.28 + s * 0.8, -5, -4.6], b = [fx * 0.62 + s * 0.8, 13, -5.6], c = [fx + s * 1.05, KN + up - 1.2, -4.4]; if (i === 3 && s > 0) { K.cable(c, [c[0] + 1.6, c[1] - 17, c[2] - 1.4], 0.4, 0.3, 7, mul(HUE.sinew, 0.7)); continue; } tube(K, (t) => { const q = (1 - t) * (1 - t), e = 2 * t * (1 - t), g = t * t; return [0, 1, 2].map((k) => a[k] * q + b[k] * e + c[k] * g); }, () => 0.34, { n: 7, m: 10, len: 38, tiles: 1, col: mul(HUE.sinew, 0.8), surf: [SINEW, 0, 0.25, 0.4] }); } K.at(fx * 0.66, 15.6, -4.9, 0, () => { K.lathe('kit', [[0.05, -1.5], [1.5, -1.5], [1.7, -1.3], [1.35, -0.9], [1.35, 0.9], [1.7, 1.3], [1.5, 1.5], [0.05, 1.5]], 18, { rz: Q, ...PIN, cap: false }); K.box('kit', 0.4, 3.4, 2.4, { x: -1.9, y: -1.4, z: 0.6, ...CAST }); K.box('kit', 0.4, 3.4, 2.4, { x: 1.9, y: -1.4, z: 0.6, ...CAST }); }); });
  for (const s of [-1, 1]) ram(K, [s * 8.4, -3.4, -3.6], [s * 9.6, 13.4, -3.8], 0.95, 0.55); for (const [x, y, w, h] of [[0, 6.2, 5.4, 6], [-9.6, 20, 5, 5.6], [10.2, 21, 5.6, 6.2]]) K.box('kit', w, h, 1.1, { x, y, z: -3.7, ...CAST, col: mul(CAST.col, 0.85) });
  K.at(1.6, -3.0, -6.6, 0, () => ladder(K, KN - 2.2)); K.at(0, KN - 5.4, -6.9, 0, () => { walk(K, r, 30, 2.6); K.at(9.4, 0.1, 0, 0, () => { K.box('corr', 5, 2.5, 2.3, { col: [0.62, 0.7, 0.66], capCol: mul(COL.rust, 0.8) }); K.box('kit', 0.9, 1.9, 0.06, { x: -1.4, z: -1.18, col: COL.black }); K.box('kit', 1.2, 0.8, 0.06, { x: 0.9, y: 1.1, z: -1.18, col: hex(0xffcf8a), surf: [0.5, 0, 0, 1.6] }); }); });
  // knuckles, fingers. A little bent, the way a hand is when it means no harm; the ring finger has let go
  const L = [[[17, 11.4, 8.8], [0.07, 0.10, 0.14], 6.9], [[18.6, 12.6, 9.2], [0.03, 0.09, 0.10], 7.1], [[17.4, 11.8, 8.8], [0.20, 0.52, 0.42], 6.8], [[13.4, 9.0, 7.6], [0.05, 0.12, 0.16], 6.0]];
  F.forEach(([fx, sp, up], i) => { const [len, bend, w] = L[i], d0 = w * 0.92; K.at(fx, KN + up, 0, 0, () => { for (const s of [-1, 1]) K.at(s * w * 0.56, -5, 0, 0, () => K.hull([[-3, 0], [3, 0], [w * 0.42, 4.6], [w * 0.24, 6.6 + w * 0.1], [-w * 0.24, 6.6 + w * 0.1], [-w * 0.42, 4.6]], 0.5, 0.5, CAST)); let k = 0; const go = () => { if (k > 2) return; const n = k++, s = 1 - n * 0.09, b = () => { bone(K, r, { len: len[n], w: w * s, d: d0 * s, tip: n === 2, bare: (i === 0 && n === 1) || (i === 3 && n === 0), cable: !(i === 2 && n === 0) }); K.at(0, len[n], 0, 0, go); }; K.at(0, 0, 0, 0, b, bend[n], 0); }; go(); }, 0.02, sp * 1.0); });
  // a string of rags somebody carried up there, from finger to finger
  const T = F.map(([fx, sp, up], i) => [fx - Math.sin(sp) * -L[i][0][0] * 0.95, KN + up + L[i][0][0] * 0.98, 4.6]); for (let i = 0; i < 3; i++) { const A = T[i], C = T[i + 1]; K.cable(A, C, 1.6, 0.07, 8, M.ROPE); for (let k = 1; k < 7; k++) { const t = k / 7, x = mix(A[0], C[0], t), y = mix(A[1], C[1], t) - Math.sin(t * Math.PI) * 1.6, z0 = mix(A[2], C[2], t), h = R(r, 1.2, 2.2), b = R(r, -0.5, 0.5); K.quad('kit', [x - 0.5, y - h, z0 + 0.5 + b], [x + 0.45, y - h * R(r, 0.8, 1), z0 + 0.7 + b], [x + 0.55, y, z0], [x - 0.55, y, z0], mul(pick(r, M.FADE), 0.9), S.cloth); } }
  // the thumb hangs on a drum of its own, turned out of the plane of the palm
  K.at(-w0 / 2 - 1.2, 8.6, 1.6, 0.5, () => { K.box('kit', 6, 7.6, 6.4, { x: 2.6, y: -4.6, ...CAST }); drum(K, 7.4, 3.7, { bolts: 10 }); let k = 0; const B2 = [[14.6, 7.6, 7.0, 0.02, 0.06], [11.4, 6.7, 6.3, 0.16, -0.20], [9.4, 6.0, 5.6, 0.14, -0.10]]; const go = () => { if (k > 2) return; const [len, w, d2, bx, bz] = B2[k++]; K.at(0, 0, 0, 0, () => { bone(K, r, { len, w, d: d2, tip: k === 3 }); K.at(0, len, 0, 0, go); }, bx, bz); }; go(); }, 0.10, 0.80);
}
