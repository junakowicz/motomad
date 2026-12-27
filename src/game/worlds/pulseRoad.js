import * as THREE from 'three';
import { mulberry } from '../districts.js';
import * as P from './pulseKit.js';
import { light, nerves, dress, mist } from './pulseNight.js';

// ---------------------------------------------------------------------------
// Wire: what LIVE WIRE is laid out with. Everything speaks in metres from the
// MARROW end and in sides seen from there (side 1 is left), so the place is the
// same place whichever way it is ridden.
//   f(S)       the road there: position, forward, left
//   over/at    run fn in a frame across the road / beside it, front to the road
//   edge(...)  what holds the road in: there is something to see wherever there
//              is something to hit
//   narrow()   brings the edge of what can be ridden in to where a thing stands
//   lines, marks, mists: what the kinds hand in, drawn in one go by pulseNight.js,
//              which has the light as well
// ---------------------------------------------------------------------------
const { HUE, S, COL, Q, RUST, CONC, SHELL, SINEW, BONE, mul, mixc, sst, clamp, mix, R, pick, pane, put, cast, tube, sheet, LAMP, COOL, PALE, RUN, WAKE, SIGN, NEAR } = P;

export class Wire {
  constructor(dr) {
    this.dr = dr; this.K = P.equip(dr.k, dr.t.disposables); this.F = dr.f; this.t = dr.t; this.g = dr.g; this.L = dr.t.length; this.wd = dr.t.wallDist; this.hw = dr.t.halfWidth; this.scene = dr.scene; this.txt = this.K.labels;
    this.rev = dr.t.plan.find((d) => d.kind === 'cord').a > this.L / 2; this.dir = this.rev ? -1 : 1; this.r = mulberry(77); this.feet = []; this.roofs = []; this.halos = []; this.pools = []; this.lines = []; this.marks = []; this.mists = []; this.envA = 122;
    this.m = Object.fromEntries(Object.entries(dr.t.def.marks).map(([k, v]) => [k, v * this.L])); dr.billboards = () => {}; // nobody advertises to people who have stopped coming
    const t = this.t; t.isInTunnel = (s) => this.roofs.some((r) => s > r.a && s < r.b); t.tunnelAt = (s) => Math.max(0, ...this.roofs.map((r) => r.k * clamp((Math.min(s - r.a, r.b - s) + 8) / 26, 0, 1)));
    P.live.dir.value = this.dir; P.live.up.value = 0; P.live.me.value = this.rev ? this.L : 0; (dr.movers ||= []).push((time, s) => { P.live.me.value = this.rev ? this.L - s : s; }); light(this);
  }
  plant(lay, kinds) { const m = [0, ...kinds.slice(1).map((k) => this.m[k]), this.L]; kinds.forEach((k, i) => { this.r = mulberry(4100 + i * 77); lay[k](this, m[i], m[i + 1]); }); this.rails(); this.lights(); }

  // ---- places ---------------------------------------------------------------
  s(S0) { return this.rev ? this.L - S0 : S0; }
  f(S0) { const t = this.t, s = this.s(S0), c = Math.min(this.L - 0.01, Math.max(0, s)), m = t.interpAt(c), d = this.dir, o = s - c; return { x: m.x + m.tx * o, y: m.y, z: m.z + m.tz * o, tx: m.tx * d, tz: m.tz * d, nx: m.nx * d, nz: m.nz * d, h: Math.atan2(m.tx * d, m.tz * d), curv: m.curv * d, wl: d > 0 ? m.wallL : m.wallR, wr: d > 0 ? m.wallR : m.wallL }; } // it goes on straight past either end
  key(S0) { const s = clamp(this.s(S0), 0, this.L); this.K.stretch(s); this.dr.s0 = s; return s; }
  ground(x, z) { return this.g.height(x, z); }
  pt(S0, lat) { const m = this.f(S0); return [m.x + m.nx * lat, m.z + m.nz * lat, m]; } // lat: metres to the left of the middle
  over(S0, fn, lat = 0) { const m = this.f(S0); this.key(S0); this.K.at(m.x + m.nx * lat, m.y, m.z + m.nz * lat, m.h, () => fn(this.K, this.r, m)); return m; } // x left, y up from the road, z on
  // dd: metres outside the edge of what can be ridden
  at(S0, side, dd, fn, { turn = 0, dy = 0, w = 0, d = 0, rx = 0, rz = 0, sc = 1, face = true } = {}) {
    const [x, z, m] = this.pt(S0, side * (this.wd + dd)), ry = (face ? Math.atan2(-m.nx * side, -m.nz * side) : m.h) + turn, c = Math.cos(ry), n = Math.sin(ry); let y = this.ground(x, z);
    if (w) for (const [a, b] of [[-0.5, 0], [0.5, 0], [-0.5, -1], [0.5, -1], [0, -0.5]]) y = Math.min(y, this.ground(x + a * w * c + b * d * n, z - a * w * n + b * d * c)); this.key(S0); this.K.at(x, y + dy, z, ry, () => fn(this.K, this.r, [x, y, z, m]), rx, rz, sc); return [x, y, z, ry];
  }
  claim(x, z, rad) { this.feet.push([x, z, rad]); this.dr.solid.push([x, z, rad]); this.dr.solid0.push([x, z, rad]); }
  // a footprint w by d with its front at dd; several discs stand in for a long one. False if something is there
  lot(S0, side, dd, w, d, fn, o = {}) {
    const [x, z, m] = this.pt(S0, side * (this.wd + dd)), ry = Math.atan2(-m.nx * side, -m.nz * side) + (o.turn || 0), c = Math.cos(ry), n = Math.sin(ry), k = Math.max(1, Math.round(w / d)), l = Math.max(1, Math.round(d / w)), q = Math.min(w / k, d / l) / 2, D = [];
    for (let i = 0; i < k; i++) for (let j = 0; j < l; j++) { const a = ((i + 0.5) / k - 0.5) * w, b = -(j + 0.5) / l * d; D.push([x + a * c + b * n, z - a * n + b * c]); }
    if (!o.force) for (const [a, b] of D) if (this.g.query(a, b).d < this.wd + q * 0.8 || this.feet.some((e) => Math.hypot(e[0] - a, e[1] - b) < e[2] + q * 0.9)) return null;
    for (const [a, b] of D) this.claim(a, b, q); return this.at(S0, side, dd, fn, { ...o, w, d });
  }
  free(x, z, pad = 0.5) { return !this.feet.some((o) => Math.hypot(x - o[0], z - o[1]) < o[2] + pad); }
  narrow(a, b, wl, wr = wl, ramp = 9) { const t = this.t, s0 = Math.min(this.s(a), this.s(b)), s1 = Math.max(this.s(a), this.s(b)), [l, q] = this.rev ? [wr, wl] : [wl, wr]; for (let i = Math.max(0, Math.floor(s0 / t.ds) - ramp); i <= Math.min(t.N - 1, Math.ceil(s1 / t.ds) + ramp); i++) { const e = clamp(Math.max(s0 - i * t.ds, i * t.ds - s1) / (ramp * t.ds), 0, 1), m = t.samples[i], k = e * e * (3 - 2 * e); m.wallL = Math.min(m.wallL, mix(l, Math.max(l, m.wallL), k)); m.wallR = Math.min(m.wallR, mix(q, Math.max(q, m.wallR), k)); } }
  // the road narrows from l0 to l1 (metres from the middle), with a kerb to say so; either way round
  funnel(a, b, l0, l1, { lit = LAMP } = {}) { const t = this.t, L = (S0) => mix(l0, l1, sst(a, b, S0)); for (let i = 0; i < t.N; i++) { const S0 = this.s(i * t.ds); if (S0 < Math.min(a, b) || S0 > Math.max(a, b)) continue; const m = t.samples[i], v = L(S0); m.wallL = Math.min(m.wallL, v); m.wallR = Math.min(m.wallR, v); }
    for (const side of [1, -1]) { this.run(a, b, (S0) => side * (L(S0) + 0.55), [[-0.4, -0.7], [-0.36, 0.26], [-0.3, 0.3], [-0.3, 0.6], [-0.36, 0.64], [-0.3, 0.95], [-0.1, 1.05], [0.14, 1.02], [0.36, 0.7], [0.4, -0.7]], { col: (i) => mul(HUE.bone, i > 1 && i < 4 ? 0.35 : 0.8), surf: [SHELL, 0, 0, 0.5], step: 4 }); this.strip(a, b, (S0) => side * (L(S0) + 0.235), 0.3, 0.3, { cell: 0.3, col: side > 0 ? lit : COOL, step: 4, mode: [RUN, 30, 24, 0.1] }); } }
  roof(a, b, k = 0.6) { const [p, q] = [this.s(a), this.s(b)]; this.roofs.push({ a: Math.min(p, q), b: Math.max(p, q), k }); }

  // ---- along the road --------------------------------------------------------------
  // a cross-section [[out, up], ...] drawn from a to b; lat: its middle, metres to the left; out grows away from the road
  run(a, b, lat, prof, { col = HUE.bone, surf = [SHELL, 0, 0, 0.45], mat = 'poly', step = 7, y = 0, floor = false, uv = null, skip = null } = {}) {
    const la = typeof lat === 'function' ? lat : () => lat, yy = typeof y === 'function' ? y : () => y, U = [0]; for (let i = 1; i < prof.length; i++) U.push(U[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1])); const cf = typeof col === 'function' ? col : () => col;
    for (let p = a; p < b - 0.1; p += 98) { const e = Math.min(b, p + 98), n = Math.max(1, Math.round((e - p) / step)), F = []; for (let j = 0; j <= n; j++) { const S0 = p + (e - p) * j / n, l = la(S0), side = Math.sign(l) || 1, m = this.f(S0), x = m.x + m.nx * l, z = m.z + m.nz * l; F.push([S0, m, l, side, floor ? this.ground(x, z) : m.y + yy(S0)]); }
      this.key((p + e) / 2); sheet(this.K, prof.length - 1, n, (i, j) => { const [, m, l, side, y0] = F[j], o = l + side * prof[i][0]; return [m.x + m.nx * o, y0 + prof[i][1], m.z + m.nz * o]; }, { col: (i, j) => cf(i, F[j][0]), uv: uv ? (i, j) => uv(i, F[j][0]) : (i, j) => [U[i], F[j][0]], surf, flip: F[0][3] > 0, skip: skip ? (i, j) => skip(i, F[j][0]) : null }); }
  }
  // squares along the road, w wide, upright and facing it (or flat when up is 0)
  strip(a, b, lat, y, w, { mode = [RUN, 26, 40, 0], cell = 0.5, col = LAMP, flat = false, tip = 0, step = 8, face = -1 } = {}) {
    const la = typeof lat === 'function' ? lat : () => lat, yy = typeof y === 'function' ? y : () => y, n0 = Math.max(1, Math.round(w / cell)); // v counts squares from Marrow, so a square is a place
    for (let p = a; p < b - 0.1; p += 98) { const e = Math.min(b, p + 98), n = Math.max(1, Math.round((e - p) / step)); this.key((p + e) / 2); const side = Math.sign(la(p)) || 1;
      P.pourWire(this.K, 1, n, (i, j) => { const S0 = p + (e - p) * j / n, m = this.f(S0), l = la(S0) + (flat ? (i - 0.5) * w : side * tip * i) , o = l; return [m.x + m.nx * o, m.y + yy(S0) + (flat ? 0 : i * w), m.z + m.nz * o]; }, { col, uv: (i, j) => [i * n0, (p + (e - p) * j / n) / cell], surf: mode, flip: flat ? false : side * face < 0 }); }
  }

  // ---- what holds the road in ----------------------------------------------------------
  // kinds: trough, kerb, posts, planter, sheets. Changes every so often, never leaves a hole
  edge(a, b, kinds, { sides = [1, -1], len = [50, 120], lit = LAMP } = {}) {
    const r = this.r; for (const side of sides) { let S0 = a, last = null; while (S0 < b - 1) { let e = Math.min(b, S0 + R(r, len[0], len[1])); if (b - e < 18) e = b; let k = pick(r, kinds); if (k === last && kinds.length > 1) k = pick(r, kinds); last = k; this[k](S0, e, side, lit); S0 = e; } }
  }
  // cable trunking: a cast channel with the nerves lying open in it, a lid here and there
  trough(a, b, side, lit = LAMP) {
    const r = this.r, L0 = side * (this.wd + 0.75), c = mul(COL.concL, R(r, 0.62, 0.8)); this.run(a, b, L0, [[-0.62, -0.7], [-0.6, 0.78], [-0.36, 0.78], [-0.34, 0.2], [0.34, 0.2], [0.36, 0.78], [0.6, 0.78], [0.62, -0.7]], { col: c, surf: [BONE, 0, 0, 0.6] });
    for (const [o, rad, k] of [[-0.14, 0.17, 0], [0.16, 0.2, 1]]) for (let p = a; p < b; p += 49) { const e = Math.min(b, p + 49); this.key((p + e) / 2); tube(this.K, (t) => { const S0 = mix(p, e, t), [x, z, m] = this.pt(S0, L0 + side * (o + 0.05 * Math.sin(S0 * 0.4 + k))); return [x, m.y + 0.42 + 0.05 * Math.sin(S0 * 0.27 + k * 2), z]; }, () => rad, { n: 5, m: 8, len: e - p, col: k ? HUE.flesh : HUE.muscle, surf: [SINEW, 0, 0.4, 0.3] }); }
    for (let S0 = a + 3; S0 < b - 3; S0 += R(r, 5, 17)) this.over(S0, (K) => cast(K, 1.3, 0.16, R(r, 1.2, 2.6), { y: 0.78, rz: R(r, -0.05, 0.05), r: 0.06, n: 1, col: mul(HUE.bone, R(r, 0.6, 0.85)) }), L0); void lit;
  }
  // a cast kerb, waist high, one line of squares let into its face
  kerb(a, b, side, lit = LAMP) {
    const r = this.r, L0 = side * (this.wd + 0.55), c = mixc(HUE.bone, HUE.tea, r()); this.run(a, b, L0, [[-0.4, -0.7], [-0.36, 0.26], [-0.3, 0.3], [-0.3, 0.6], [-0.36, 0.64], [-0.3, 0.95], [-0.1, 1.05], [0.14, 1.02], [0.36, 0.7], [0.4, -0.7]], { col: (i) => mul(c, i > 1 && i < 4 ? 0.35 : 0.8), surf: [SHELL, 0, 0, 0.5] });
    this.strip(a, b, L0 - side * 0.315, 0.3, 0.3, { cell: 0.3, col: lit, mode: [RUN, 46 + 14 * pick(r, [0, 1, 1]), 150, r()] });
    for (let S0 = a + 2; S0 < b - 1; S0 += 14) this.over(S0, (K) => cast(K, 0.96, 1.7, 0.6, { y: -0.5, r: 0.14, n: 2, col: mul(c, 0.7) }), L0);
  }
  // bone posts with a tendon from one to the next
  posts(a, b, side) {
    const r = this.r, L0 = side * (this.wd + 0.4), n = Math.max(1, Math.round((b - a) / 4.4)); let old = null; for (let i = 0; i <= n; i++) { const S0 = a + (b - a) * i / n, h = R(r, 1.0, 1.16), m = this.over(S0, (K) => K.at(0, 0, 0, r() * 6, () => { sheet(K, 8, 5, (u, j) => { const A = (u % 8) / 8 * P.TAU, q = [0.25, 0.15, 0.12, 0.14, 0.2, 0.001][j]; return [Math.cos(A) * q, [-0.5, 0.05, h * 0.5, h * 0.8, h * 0.94, h][j], Math.sin(A) * q * 1.2]; }, { col: mul(HUE.bone, R(r, 0.7, 0.95)), uv: (u, j) => [u / 8, j * 0.3], surf: [BONE, 0, 0, 0.5], wrap: true, flip: true }); }, R(r, -0.05, 0.05), R(r, -0.07, 0.07)), L0), p = [m.x + m.nx * L0, m.y + h * 0.8, m.z + m.nz * L0];
      if (old) for (const [dy, q] of [[0, 0.055], [-0.42, 0.045]]) tube(this.K, (t) => [mix(old[0], p[0], t), mix(old[1], p[1], t) + dy - Math.sin(t * Math.PI) * 0.09, mix(old[2], p[2], t)], () => q, { n: 5, m: 3, len: 4.4, tiles: 1, col: mixc(HUE.sinew, HUE.muscle, 0.35), surf: [SINEW, 0, 0.4, 0.2] }); old = p; }
  }
  // sheets of tin, old doors and panels on posts: somebody closed a hole
  sheets(a, b, side) {
    const r = this.r, L0 = side * (this.wd + 0.45); for (let S0 = a; S0 < b - 1.2; S0 += 2.5) this.over(S0 + 1.25, (K) => { K.beam([0.1 * side, -0.6, -1.2], [0.1 * side, 1.35, -1.2], 0.12, RUST); const q = r(); K.at(0, 0, 0, side > 0 ? -Q : Q, () => { if (q < 0.5) K.box('corr', 2.48, R(r, 0.95, 1.25), 0.05, { y: 0.0, rz: R(r, -0.03, 0.03), col: pick(r, [[0.7, 0.62, 0.5], [0.55, 0.38, 0.28], [0.5, 0.52, 0.5]]) }); else if (q < 0.75) cast(K, 2.4, 1.15, 0.1, { y: 0.02, rz: R(r, -0.03, 0.03), r: 0.04, n: 1, col: mul(HUE.tea, 0.8) }); else P.bits(K, 0, 0.05, 0.03, 2.4, 1.1, { lit: 0.03, size: 1 }); if (q >= 0.75) K.box('kit', 2.44, 1.2, 0.1, { y: 0.0, z: -0.05, col: COL.dark, surf: S.rust }); }, 0, 0); }, L0);
  }
  planter(a, b, side, lit = LAMP) { this.kerb(a, b, side, lit); const r = this.r; for (let S0 = a + 5; S0 < b - 5; S0 += R(r, 7, 13)) this.at(S0, side, 1.9, (K) => P.officePlant(K, r, { h: R(r, 2.2, 4), kind: pick(r, ['blade', 'rubber', 'blade']), lod: 1, potted: r() < 0.5 })); }

  // the outside of the bends: a cast rail on bone, with squares that run round it, so the bend can be read from its lights
  rails() {
    for (const [i0, i1, sd] of this.t.rails) { const [p, q] = [i0 * this.t.ds, i1 * this.t.ds].map((v) => (this.rev ? this.L - v : v)), a = Math.min(p, q), b = Math.max(p, q), side = sd * this.dir, wide = (S0) => { const m = this.f(S0); return side > 0 ? m.wl : m.wr; }, L0 = (S0) => side * clamp(Math.max(wide(S0 - 2.5), wide(S0), wide(S0 + 2.5)) + 0.4, this.hw + 1.3, this.wd + 0.5); // the ends flare out with the edge of what can be ridden, so there is no way through behind them
      this.run(a, b, L0, [[-0.13, 0.42], [-0.2, 0.52], [-0.2, 0.84], [-0.1, 0.94], [0.1, 0.94], [0.16, 0.8], [0.16, 0.5], [0.05, 0.42]], { col: mul(HUE.bone, 0.85), surf: [SHELL, 0, 0, 0.4], step: 5 }); this.strip(a, b, (S0) => L0(S0) - side * 0.215, 0.54, 0.26, { cell: 0.26, col: side > 0 ? LAMP : COOL, step: 5, mode: [RUN, 60, 70, 0.2] });
      for (let S0 = a + 1; S0 < b; S0 += 4.4) this.over(S0, (K, r) => { K.box('kit', 0.2, 1.3, 0.3, { y: -0.6, x: side * 0.05, col: mul(HUE.bone, 0.5), taper: 0.8 }); if (r() < 0.12) K.box('corr', 0.06, 0.9, 2.1, { x: -side * 0.02 + side * 0.24, y: 0.05, rx: R(r, -0.05, 0.05), col: [0.7, 0.5, 0.36] }); }, L0(S0)); }
  }
  // cat's eyes: a square on either side of the road every few metres, amber left and pale right seen from Marrow
  eyes(a, b, { gap = 12, far = 420 } = {}) { const n = Math.floor((b - a) / gap); for (const side of [1, -1]) for (let i = 0; i < n; i++) { const S0 = a + (i + 0.5) * gap; this.over(S0, (K) => { K.box('kit', 0.26, 0.09, 0.3, { y: -0.02, col: COL.dark, ao: 1 }); for (const q of [0, Math.PI]) pane(K, 0, 0.012, q ? -0.155 : 0.155, 0.24, 0.075, [NEAR, far, S0, 0], { cell: 0.12, col: side > 0 ? LAMP : COOL, ry: q }); }, side * (this.hw - 0.1)); } }

  // ---- lamps, halos, pools of light ------------------------------------------------------------
  lamp(S0, side, dd, { h = 9, reach = 3.6, col = LAMP, on = 1, near = 0 } = {}) {
    this.at(S0, side, dd, (K, r) => { const top = [0, h, reach]; tube(K, (t) => [0, -0.6 + (h + 0.6) * Math.sin(t * Q), reach * (1 - Math.cos(t * Q))], (t) => 0.2 - 0.11 * t, { n: 6, m: 7, len: h, tiles: 1, col: mul(HUE.bone, 0.75), surf: [BONE, 0, 0, 0.6] }); tube(K, (t) => [0.12, -0.2 + (h + 0.1) * Math.sin(t * Q), 0.2 + (reach - 0.2) * (1 - Math.cos(t * Q)) - 0.16], () => 0.045, { n: 4, m: 6, len: h, tiles: 1, col: HUE.muscle, surf: [SINEW, 0, 0.4, 0.2] });
      cast(K, 1.0, 0.3, 1.7, { x: top[0], y: h - 0.1, z: reach + 0.5, r: 0.14, n: 2, col: mul(HUE.tea, 0.8), foot: true }); pane(K, 0, h - 0.115, reach + 1.2, 0.72, 1.4, near ? [NEAR, near, S0, 0] : [SIGN, on ? 1.5 : 0.02, 0, r()], { cell: 0.36, col, rx: Q }); });
    if (on) { const side0 = side * (this.wd + dd - reach - 0.6), [x, z, m] = this.pt(S0, side0), c = near ? 0 : 1; if (c) { this.halos.push([x, m.y + h - 0.35, z, 5.5, col[0] * 0.55, col[1] * 0.55, col[2] * 0.55, 0]); this.pools.push([x, m.y, z, 9, col, S0]); } }
  }
  lights() {
    for (const [a, b] of [[0, 3228], [3228, 4182], [4182, 1e5]]) { const me = nerves(this, this.lines.filter((l) => { const v = l.at ?? l.v[l.v.length >> 1]; return v >= a && v < b; })); if (me) this.dr.movers.push(() => { const v = P.live.me.value; me.visible = v > a - (this.rev ? 60 : 760) && v < b + (this.rev ? 760 : 60); }); // not what lies behind you
    } dress(this, this.marks); if (this.mists.length) mist(this, this.mists); if (this.halos.length) halos(this, this.halos); if (!this.pools.length) return;
    // light on the ground under a lamp: laid over the road, a hand above it
    const P0 = [], U = [], C = [], I = []; for (const [x, y, z, rad, c, S0] of this.pools) { const k = P0.length / 3, m = this.f(S0); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = x + (m.nx * u + m.tx * v) * rad, Z = z + (m.nz * u + m.tz * v) * rad; P0.push(X, this.f(S0 + v * rad).y + 0.05, Z); U.push(u, v); C.push(...c); } I.push(k, k + 2, k + 1, k, k + 3, k + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'attribute vec3 aC; varying vec2 vU; varying vec3 vC; varying float vD; void main(){ vU=uv; vC=aC; vec4 v=modelViewMatrix*vec4(position,1.); vD=length(v.xyz); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 vU; varying vec3 vC; varying float vD; void main(){ float r=length(vU); float a=smoothstep(1.,0.,r); a*=a; gl_FragColor=vec4(vC*a*0.045*exp(-vD*0.004),0.); }' });
    const me = new THREE.Mesh(g, m); me.renderOrder = 2; me.frustumCulled = false; this.scene.add(me); this.t.disposables.push(g, m);
  }

  // what is seen from kilometres away: fn draws in world metres. keep: how much of it the haze never takes, by material
  far(fn, keep = {}, haze = 2300) { const G = P.solo(this.K, (K) => fn(K, this.r)); for (const k in G) { const m = P.farther(P.loose[k](), haze, keep[k] || 0); if (k === 'wire' && keep.front) { m.polygonOffset = true; m.polygonOffsetFactor = -6; m.polygonOffsetUnits = -60; } const me = new THREE.Mesh(G[k], m); me.receiveShadow = false; this.scene.add(me); this.t.disposables.push(G[k], m);
      G[k].computeBoundingSphere(); const b = G[k].boundingSphere, e = (me.boundingSphere = b.clone()); this.dr.movers.push((t, s, cam) => { const q = Math.min(1, 200 / (b.center.distanceTo(cam) || 1)); e.center.copy(cam).lerp(b.center, q); e.radius = b.radius * q * 1.05 + 4; }); } } // it is drawn nearer than it is, so it is judged there too: on screen or not

  // hangs, and moves in the wind; only the eye is told. A, B: ends of the span; w(u) in glsl: how much it gives at u, 0..1
  sway(fn, A, B, w) {
    const G = P.solo(this.K, (K) => fn(K, this.r)), dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz), t = [dx / l, dz / l], out = [];
    for (const k in G) { const m = P.loose[k](), old = m.onBeforeCompile, key = m.customProgramCacheKey?.() || k; m.onBeforeCompile = (sh, r) => { old.call(m, sh, r); sh.uniforms.uTime = P.shared.time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec2 d=position.xz-vec2(${A[0].toFixed(1)},${A[1].toFixed(1)}), T=vec2(${t[0].toFixed(5)},${t[1].toFixed(5)}), N=vec2(T.y,-T.x); float u=clamp(dot(d,T)/${l.toFixed(1)},0.0,1.0), v=dot(d,N), w=${w};
        float a=0.26*sin(uTime*0.8+u*6.0)+0.10*sin(uTime*1.9+u*13.0); transformed.xz+=N*a*w; transformed.y+=(0.20*sin(uTime*1.05+u*9.0)+0.09*sin(uTime*2.3+u*21.0)+0.12*sin(uTime*0.8+u*6.0)*sign(v))*w; }`); }; m.customProgramCacheKey = () => `sway|${A[0].toFixed(0)}|${key}`;
      const me = new THREE.Mesh(G[k], m); me.receiveShadow = true; me.castShadow = k !== 'wire'; G[k].computeBoundingSphere(); this.scene.add(me); out.push(me); this.t.disposables.push(G[k], m); }
    return out;
  }
}
// round glows that face the eye: [x, y, z, size, r, g, b, blink]
export function halos(T, list) {
  const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((p) => p.slice(0, 4))), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((p) => [p[4], p[5], p[6], p[7] || 0])), 4)); g.instanceCount = list.length;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uTime: P.shared.time },
    vertexShader: 'attribute vec4 aP,aC; varying vec2 vU; varying vec3 vC; uniform float uTime; void main(){ vU=uv-0.5; vec4 v=viewMatrix*vec4(aP.xyz,1.0); float d=length(v.xyz), b=aC.w>0.0?smoothstep(0.35,0.5,abs(fract(uTime*aC.w+aP.x*0.07)-0.5)):1.0; vC=aC.rgb*b*exp(-d*0.0022)*smoothstep(1.0,7.0,d); v.xy+=position.xy*max(aP.w,d*0.005); gl_Position=projectionMatrix*v; }',
    fragmentShader: 'varying vec2 vU; varying vec3 vC; void main(){ float r=length(vU)*2.0, a=exp(-r*r*6.0)*0.4+exp(-r*r*60.0)*0.5; a*=smoothstep(1.0,0.7,r); gl_FragColor=vec4(vC*a,0.0); }' });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 4; T.scene.add(me); T.t.disposables.push(g, m); return me;
}
void RUN; void WAKE; void PALE; void CONC; void put;
