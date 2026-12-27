import * as THREE from 'three';
import { S, COL, hex } from '../kit.js';
import { mulberry, signTexture } from '../districts.js';
import { ready, face } from './draftKit.js';

// ---------------------------------------------------------------------------
// Site: what the zones of FIRST DRAFT are laid out with. Places are metres from
// the Tomorrow end, sides are seen from there (1 left, -1 right), so the place
// is the same place whichever way it is ridden.
//   f(S)       the road there: position, forward and left
//   over(S,fn) a frame on the road: x to the left, y up, z the way to Marrow
//   at(...)    a frame beside it, on the ground, front (+z) to the road
//   world(...) a frame anywhere, given as metres along and across a straight
// ---------------------------------------------------------------------------
export class Site {
  constructor(dr) {
    this.dr = dr; this.K = ready(dr.k); this.t = dr.t; this.g = dr.g; this.L = dr.t.length; this.wd = dr.t.wallDist; this.hw = dr.t.halfWidth;
    this.rev = dr.t.def.zones[0].from > 0.5; this.dir = this.rev ? -1 : 1; this.r = mulberry(41); this.discs = [];
    this.m = Object.fromEntries(Object.entries(dr.t.def.marks).map(([k, v]) => [k, v * this.L])); this.m.end = this.L;
    dr.billboards = () => {}; // nobody has been out here to sell anything
  }
  s(S0) { return this.rev ? this.L - S0 : S0; }
  f(S0) { const m = this.t.interpAt(this.t.clampS(this.s(S0))), d = this.dir; return { x: m.x, y: m.y, z: m.z, tx: m.tx * d, tz: m.tz * d, nx: m.nx * d, nz: m.nz * d, h: Math.atan2(m.tx * d, m.tz * d), curv: m.curv * d }; }
  pos(S0, side, dd) { const m = this.f(S0), d = (this.wd + dd) * side; return [m.x + m.nx * d, m.z + m.nz * d, m]; }
  key(S0) { const s = this.s(S0); this.K.stretch(s); this.dr.s0 = s; return s; }
  ground(x, z) { return this.g.height(x, z); }
  over(S0, fn, x = 0) { const m = this.f(S0); this.key(S0); this.K.at(m.x + m.nx * x, m.y, m.z + m.nz * x, m.h, () => fn(this.K, this.r, m)); return m; }
  at(S0, side, dd, fn, { face = true, turn = 0, dy = 0, rx = 0, rz = 0, sc = 1, w = 0, d = 0, y = null } = {}) {
    const [x, z, m] = this.pos(S0, side, dd), ry = (face ? Math.atan2(-m.nx * side, -m.nz * side) : m.h) + turn, c = Math.cos(ry), sn = Math.sin(ry); let g = y ?? this.ground(x, z);
    if (y == null && w) for (const [a, b] of [[-0.5, 0], [0.5, 0], [-0.5, -1], [0.5, -1], [0, -0.5]]) g = Math.min(g, this.ground(x + a * w * c + b * d * sn, z - a * w * sn + b * d * c)); this.key(S0); this.K.at(x, g + dy, z, ry, () => fn(this.K, this.r, [x, g, z]), rx, rz, sc); return [x, g, z, ry];
  }
  // ground that is taken: nothing is scattered on it and no event comes down there
  claim(x, z, rad) { this.discs.push([x, z, rad]); this.dr.solid.push([x, z, rad]); this.dr.solid0.push([x, z, rad]); }
  take(S0, side, dd, rad) { const [x, z] = this.pos(S0, side, dd); this.claim(x, z, rad); }
  free(x, z, pad = 0.5) { return !this.discs.some((o) => Math.hypot(x - o[0], z - o[1]) < o[2] + pad); }
  // the rider's limit pulled in over a stretch, eased at both ends
  narrow(a, b, left, right) { const t = this.t, H = t.halfWidth; for (let i = 0; i < t.N; i++) { const S0 = this.s(i * t.ds), k = Math.min(1, Math.min(S0 - a, b - S0) / 24 + 1); if (k <= 0) continue; const s = t.samples[i], put = (key, d) => { if (d == null) return; s[key] = Math.min(s[key], this.wd + (Math.max(H + 0.6, d) - this.wd) * k); }; put(this.rev ? 'wallR' : 'wallL', left); put(this.rev ? 'wallL' : 'wallR', right); s.wallD = Math.min(s.wallD, Math.max(s.wallL, s.wallR)); } }
  // pieces along a side, dd behind the fence: fn(K, length, S, i) in a frame that starts at each and looks along to the next
  run(a, b, side, dd, step, fn) {
    const n = Math.max(1, Math.round((b - a) / step)), D = typeof dd === 'function' ? dd : () => dd; let p = null;
    for (let i = 0; i <= n; i++) { const S0 = a + (b - a) * i / n, [x, z, m] = this.pos(S0, side, D(S0)), q = [x, m.y, z]; if (p) { const l = Math.hypot(q[0] - p[0], q[2] - p[2]), S1 = S0 - (b - a) / n / 2; this.key(S1); this.K.at(p[0], p[1], p[2], Math.atan2(q[0] - p[0], q[2] - p[2]), () => fn(this.K, l, S1, i - 1), -Math.atan2(q[1] - p[1], l)); } p = q; }
  }
  // a printed ribbon along the road between two lines, each (S) => [metres behind the fence, height over the road]; out: the way it faces, [away from the road, up]
  ribbon(a, b, side, step, fa, fb, out, col, surf, { lo = 1, skip = null, plan = false } = {}) {
    const K = this.K, n = Math.max(1, Math.round((b - a) / step)), P = (S0, f) => { const [d, h] = f(S0), [x, z, m] = this.pos(S0, side, d); return [x, m.y + h, z, m]; }; let A = P(a, fa), D = P(a, fb), u = a;
    for (let i = 1; i <= n; i++) { const S0 = a + (b - a) * i / n, B1 = P(S0, fa), C = P(S0, fb), m = B1[3], N = (q) => [q[3].nx * side * out[0], out[1], q[3].nz * side * out[0]]; if (!skip || !skip((u + S0) / 2)) { this.key((u + S0) / 2);
      const e = [B1[0] - A[0], B1[1] - A[1], B1[2] - A[2]], g = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], c = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], nn = N(A), ok = c[0] * nn[0] + c[1] * nn[1] + c[2] * nn[2] > 0, w = Math.hypot(...g), uv = (q, s0, t) => (plan ? [q[0], q[2]] : [s0, out[1] > 0.7 ? t * w : q[1]]), cc = typeof col === 'function' ? col(S0, i) : col, dk = cc.map((v) => v * lo), sf = typeof surf === 'function' ? surf(S0, i) : surf;
      if (ok) face(K, A, B1, C, D, nn, N(m ? B1 : A), dk, cc, [...uv(A, u, 0), ...uv(B1, S0, 0), ...uv(C, S0, 1), ...uv(D, u, 1)], sf); else face(K, B1, A, D, C, N(B1), nn, dk, cc, [...uv(B1, S0, 0), ...uv(A, u, 0), ...uv(D, u, 1), ...uv(C, S0, 1)], sf); }
      A = B1; D = C; u = S0; }
  }
  // small stuff over a stretch, on whatever the ground is there
  strew(a, b, n, lo, hi, fn, { sides = [1, -1], pow = 1 } = {}) { const r = this.r; for (let i = 0, N = Math.round(n * this.dr.density); i < N; i++) { const S0 = a + r() * (b - a), side = sides[Math.floor(r() * sides.length)], dd = lo + Math.pow(r(), pow) * (hi - lo), [x, z] = this.pos(S0, side, dd), q = this.g.query(x, z); if (this.t.isOnBridge(this.s(S0)) || q.d < this.wd + lo - 0.2 || !this.free(x, z)) continue; fn(x, this.g.heightQ(x, z, q), z, S0, side, dd); } }
  weeds(a, b, n, lo, hi, types = ['grassA', 'grassB', 'grassC', 'bushD'], o = {}) { const r = this.r; this.strew(a, b, n, lo, hi, (x, y, z, S0) => this.dr.f.add(types[Math.floor(r() * types.length)], this.s(S0), x, y - 0.04, z, { ry: r() * 6.28, sc: (0.6 + r() * 0.7) * (o.sc || 1), tint: 0.55 + r() * 0.4, hue: -0.22 + r() * 0.24 }), o); }
  // the same on two posts beside the road, for whoever comes; readable from both ends
  board(S0, side, w, h, y, draw, { dd = 1.6, turn = 0.24, post = { col: COL.rust, surf: S.rust }, two = true } = {}) { const m = this.f(S0); this.at(S0, side, dd + w / 2, (K) => { for (const x of [-w * 0.38, w * 0.38]) K.beam([x, -1.2, -0.12], [x, y + 0.1, -0.12], 0.13, post); K.at(0, y, 0, 0, () => this.sign(w, h, draw, { two })); }, { face: false, turn: Math.PI + side * turn, y: m.y - 0.3 }); }
  // a painted board in the frame of the kit
  sign(w, h, draw, { two = false, frame = true, col = COL.dark, em = 0 } = {}) {
    const K = this.K, tex = signTexture(768, Math.round(768 * h / w), draw, this.r), m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0, alphaTest: 0.4, emissive: em ? 0xffffff : 0, emissiveMap: em ? tex : null, emissiveIntensity: em }), g = new THREE.PlaneGeometry(w, h); if (frame) K.box('kit', w + 0.14, h + 0.14, 0.1, { y: -h / 2 - 0.07, z: -0.08, col, surf: S.rust });
    for (const s of two ? [0, 1] : [0]) { const me = new THREE.Mesh(g, m); me.applyMatrix4(K.M.clone().multiply(new THREE.Matrix4().makeRotationY(s * Math.PI).setPosition(0, 0, s ? -0.16 : 0))); me.receiveShadow = true; me.castShadow = !frame; this.dr.scene.add(me); } this.t.disposables.push(tex, m, g);
  }
}
export { S, COL, hex };
