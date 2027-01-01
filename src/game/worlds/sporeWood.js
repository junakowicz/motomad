import * as THREE from 'three';
import { S, COL, hex } from '../kit.js';
import * as B from '../structures.js';
import { shared } from '../materials.js';
import { mulberry, signTexture } from '../districts.js';
import * as M from './sporeKit.js';

// ---------------------------------------------------------------------------
// Wood: what the zones of SPOREWOOD (sporeZones.js) are laid out with. All of
// it speaks in metres from the LOW WATER end and in sides seen from there, so
// the place is the same place whichever way it is ridden.
//   f(S)        the road there: position, forward and left
//   at/over     run fn in a frame beside or across the road
//               x to the left, y up, z the way to Mothercap
//   big()       a whole mushroom on its own foot; keeps clear of the road, of
//               its neighbours and of their caps
//   cover()     the small ones, as instances
// ---------------------------------------------------------------------------
const { HUE, mul, mixc, sst, clamp, R } = M, TAU = Math.PI * 2, Q = Math.PI / 2;
const RUST = { col: COL.rust, surf: S.rust }, WOOD = { col: COL.wood, surf: S.wood }, DWOOD = { col: COL.woodD, surf: S.wood };
export const pick = (r, a) => a[Math.floor(r() * a.length)];
const steady = () => 0.5; // for a structure that should stand straight

export class Wood {
  constructor(dr) {
    this.dr = dr; this.K = dr.k; this.F = dr.f; this.t = dr.t; this.g = dr.g; this.L = dr.t.length; this.wd = dr.t.wallDist; this.hw = dr.t.halfWidth;
    this.rev = dr.t.plan.find((d) => d.kind === 'lifted').a > this.L / 2; this.dir = this.rev ? -1 : 1; this.r = mulberry(77); this.feet = []; this.caps = []; this.shaftList = [];
    this.myco = this.K.mats.myco = M.mycoMat(); this.species(); this.webs();
    const { az, el } = dr.look.sky, a = az * Math.PI / 180, e = el * Math.PI / 180; this.sun = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    // the roofs of this road: no scenery, disasters or helicopters under them, and they echo
    const t = this.t, k = t.def.marks, R2 = [[k.hallA, k.hallB], [k.trunkA, k.trunkB]].map(([p, q]) => (this.rev ? [1 - q, 1 - p] : [p, q]).map((v) => v * this.L)); t.isInTunnel = (s) => R2.some(([p, q]) => s > p && s < q); t.tunnelAt = (s) => Math.max(0, ...R2.map(([p, q]) => Math.min(1, (Math.min(s - p, q - s) + 6) / 26))) * 0.8;
    // it is dim under them, not dark, and the lamp comes on
    const h = new THREE.SpotLight(0xffe9c4, 0, 130, 0.5, 0.85, 1.35); dr.scene.add(h, h.target); const glow = dr.look.sky.disc ?? 1; t.setLightDim = (d) => { const w = t.world; if (!w) return; w.head = h; w.dim = d * 0.42; const k = clamp((0.72 - w.mood.sun) / 0.46, 0, 1), u = w.sky.mat.uniforms; u.uTint.value.setScalar(1 - 0.86 * k); u.uDisc.value = glow * (1 - k); }; // under the ink caps the sky goes out as well
    THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('vec3 fC = fogColor +', 'vec3 fC = fogColor + min(1.0, dot(fogColor, vec3(1.3))) *'); // and black air has no bright side
    this.m = Object.fromEntries(Object.entries(t.def.marks).map(([k, v]) => [k, v * this.L])); // named places, in metres from LOW WATER
    dr.billboards = () => {}; // nobody sells anything in here
  }

  // every zone in turn, each with its own dice
  plant(lay, kinds) { const m = [0, ...kinds.slice(1).map((k) => this.m[k]), this.L]; kinds.forEach((k, i) => { this.r = mulberry(1000 + i * 77); lay[k](this, m[i], m[i + 1]); }); this.air(); }

  // ---- places ------------------------------------------------------------------
  s(S0) { return this.rev ? this.L - S0 : S0; }
  f(S0) { const m = this.t.interpAt(this.t.clampS(this.s(S0))), d = this.dir; return { x: m.x, y: m.y, z: m.z, tx: m.tx * d, tz: m.tz * d, nx: m.nx * d, nz: m.nz * d, h: Math.atan2(m.tx * d, m.tz * d), curv: m.curv * d }; }
  pos(S0, side, dd) { const m = this.f(S0), d = (this.wd + dd) * side; return [m.x + m.nx * d, m.z + m.nz * d, m]; }
  key(S0) { const s = this.s(S0); this.K.stretch(s); this.dr.s0 = s; return s; }
  ground(x, z) { return this.g.height(x, z); }
  // across the road: y = 0 is the road
  over(S0, fn, x = 0) { const m = this.f(S0); this.key(S0); this.K.at(m.x + m.nx * x, m.y, m.z + m.nz * x, m.h, () => fn(this.K, this.r, m)); return m; }
  // beside it, on the ground, its front (+z) to the road when face is set
  at(S0, side, dd, fn, { face = true, turn = 0, dy = 0, rx = 0, rz = 0, sc = 1, w = 0, d = 0 } = {}) {
    const [x, z, m] = this.pos(S0, side, dd), ry = (face ? Math.atan2(-m.nx * side, -m.nz * side) : m.h) + turn, c = Math.cos(ry), sn = Math.sin(ry); let y = this.ground(x, z);
    if (w) for (const [a, b] of [[-0.5, 0], [0.5, 0], [-0.5, -1], [0.5, -1]]) y = Math.min(y, this.ground(x + a * w * c + b * d * sn, z - a * w * sn + b * d * c)); this.key(S0); this.K.at(x, y + dy, z, ry, () => fn(this.K, this.r, [x, y, z]), rx, rz, sc); return [x, y, z, ry];
  }
  // claims a disc of ground; false if the road or a neighbour has it
  claim(x, z, rad, { force = false, pad = 0.6 } = {}) { if (!force) { if (this.g.query(x, z).d < this.wd + rad + pad) return false; for (const o of this.feet) if (Math.hypot(o[0] - x, o[1] - z) < o[2] + rad + 0.8) return false; } this.feet.push([x, z, rad]); this.dr.solid.push([x, z, rad]); this.dr.solid0.push([x, z, rad * 1.3]); return true; }
  box(S0, side, dd, w, d, fn, o = {}) { const [x, z, m] = this.pos(S0, side, dd), ry = Math.atan2(-m.nx * side, -m.nz * side) + (o.turn || 0), cx = x - Math.sin(ry) * d / 2, cz = z - Math.cos(ry) * d / 2; // several discs stand in for a long footprint
    const n = Math.max(1, Math.round(w / d)), P = Array.from({ length: n }, (_, i) => { const u = ((i + 0.5) / n - 0.5) * w; return [cx + Math.cos(ry) * u, cz - Math.sin(ry) * u]; }), q = Math.min(w / n, d) / 2; if (!o.force && P.some(([a, b]) => this.g.query(a, b).d < this.wd + q * 0.9 || this.feet.some((f) => Math.hypot(f[0] - a, f[1] - b) < f[2] + q))) return null; for (const [a, b] of P) this.claim(a, b, q, { force: true }); return this.at(S0, side, dd, fn, { ...o, w, d }); }

  // ---- mushrooms -------------------------------------------------------------------
  big(kind, S0, side, dd, o = {}) {
    const r = this.r, { force, turn = 0, dy = 0, ...p } = o, foot = { bun: 0.5, veilcap: 0.21, parasol: 0.12, inkcap: 0.25, trumpet: 0.3, morel: 0.8, puff: 0.95 }[kind] * (p.R || 8), [x, z, m] = this.pos(S0, side, dd); if (!this.claim(x, z, p.rs ? p.rs * 1.7 : foot, { force })) return null;
    const d = this.g.query(x, z).d, y = this.ground(x, z) + dy, RR = p.R || 8, lod = p.lod ?? (dd < 9 ? (RR > 7 && (kind !== 'inkcap' || dd < 7.5) || dd < 5.5 ? 0 : 1) : dd < 60 ? 1 : 2); let H = p.H ?? RR * { bun: 1.1, veilcap: 1.25, parasol: 2.1, inkcap: 3.1, trumpet: 1.5, morel: 3.2, puff: 1 }[kind] * R(r, 0.92, 1.12);
    const hang = { bun: 0.07, veilcap: 0.09, parasol: 0.09, inkcap: 1.75, trumpet: 0 }[kind]; if (hang != null && kind !== 'trumpet' && d - RR * 1.15 < this.hw + 2) H = Math.max(H, 7.6 + hang * RR + m.y - y); // over the road: room for a rider in the air
    if (kind !== 'puff' && kind !== 'morel') { for (let k = 0; k < 4; k++) { const hit = this.caps.find((c) => Math.hypot(c[0] - x, c[1] - z) < (c[2] + RR) * 0.82 && Math.abs(c[3] - (y + H)) < (c[2] + RR) * 0.17 + 0.8); if (!hit) break; if (k === 3) { if (!force) { this.feet.pop(); return null; } break; } H += (hit[2] + RR) * 0.17 + 1.6; } this.caps.push([x, z, RR, y + H]); this.dr.solid0.push([x, z, RR * 0.85]); }
    this.key(S0); let out; this.K.at(x, y, z, turn || r() * TAU, () => { out = M[kind](this.K, r, { ...p, R: RR, H, lod }); }); return { ...out, x, y, z, H };
  }

  // the instanced ones. f*: whole ones for the distance, d*: man-high, s*: underfoot
  species() {
    const F = this.F, add = (name, range, fn, seed = 5, cast = true) => { const geo = M.bake(fn, mulberry(seed)); F.types[name] = { parts: [{ geo, mat: this.myco, cast, tint: true }], range }; F.disp.push(geo); };
    const O = { lean: [0.6, -0.5], tilt: 0.05 }; add('fVeil', 620, (K, r) => M.veilcap(K, r, { R: 12, H: 17, lod: 2, tears: 0, ...O }), 3); add('fPar', 620, (K, r) => M.parasol(K, r, { R: 9, H: 21, lod: 2, ...O }), 4); add('fBun', 560, (K, r) => M.bun(K, r, { R: 8.5, H: 10, lod: 2, ...O }), 5); add('fTrump', 520, (K, r) => M.trumpet(K, r, { R: 7, H: 11, lod: 2, ...O }), 6); add('fInk', 480, (K, r) => M.inkcap(K, r, { R: 4.6, H: 16, lod: 2, melt: 0.6, ...O }), 7);
    add('hVeil', 700, (K, r) => M.veilcap(K, r, { R: 12, H: 17, lod: 4, tears: 0, ...O }), 3, false); add('hPar', 700, (K, r) => M.parasol(K, r, { R: 9, H: 21, lod: 4, ...O }), 4, false); add('hBun', 640, (K, r) => M.bun(K, r, { R: 8.5, H: 10, lod: 4, ...O }), 5, false); add('hTrump', 620, (K, r) => M.trumpet(K, r, { R: 7, H: 11, lod: 3, ...O }), 6, false); add('hInk', 560, (K, r) => M.inkcap(K, r, { R: 4.6, H: 16, lod: 4, melt: 0.6, ...O }), 7, false);
    add('mVeil', 260, (K, r) => M.veilcap(K, r, { R: 9, H: 13, lod: 1, n: 60, ...O }), 13); add('mPar', 260, (K, r) => M.parasol(K, r, { R: 6.5, H: 15, lod: 1, ...O }), 14); add('mInk', 240, (K, r) => M.inkcap(K, r, { R: 3, H: 10, lod: 1, melt: 0.5 }), 15);
    const D = { lod: 2 }, D3 = { lod: 3 }, D4 = { lod: 4 }; add('dBun', 170, (K, r) => { M.bun(K, r, { R: 1.7, H: 2.0, ...D3, lod: 2 }); K.at(2.1, 0, 0.9, 1, () => M.bun(K, r, { R: 0.9, H: 1.0, ...D4 })); }, 21); add('dVeil', 170, (K, r) => { M.veilcap(K, r, { R: 2.0, H: 2.9, ...D }); K.at(-1.9, 0, 0.7, 2, () => M.veilcap(K, r, { R: 1.1, H: 1.7, ...D4 })); }, 22); add('dPar', 180, (K, r) => { M.parasol(K, r, { R: 1.6, H: 4.3, ...D }); K.at(1.2, 0, -1, 2, () => M.parasol(K, r, { R: 0.9, H: 2.7, ...D4 })); }, 23);
    add('dInk', 170, (K, r) => { for (const [x, z, q] of [[0, 0, 0.8], [1.1, 0.5, 0.55], [-0.7, 0.9, 0.62]]) K.at(x, 0, z, q * 9, () => M.inkcap(K, r, { R: q, H: q * 3.2, ...D3 })); }, 24); add('dTrump', 170, (K, r) => { M.trumpet(K, r, { R: 1.4, H: 2.1, ...D }); K.at(1.4, 0, 0.6, 1, () => M.trumpet(K, r, { R: 0.8, H: 1.3, ...D3 })); }, 25); add('dMorel', 150, (K, r) => { M.morel(K, r, { R: 0.72, H: 2.5, lod: 2 }); K.at(1, 0, 0.7, 1, () => M.morel(K, r, { R: 0.45, H: 1.5, lod: 3 })); }, 26);
    add('dCoral', 130, (K, r) => M.coral(K, r, { R: 1.25, lod: 1 }), 27); add('dCoralB', 130, (K, r) => M.coral(K, r, { R: 0.9, lod: 1, hue: HUE.rust }), 29); add('dPuff', 170, (K, r) => { M.puff(K, r, { R: 1.1, lod: 2, burst: false }); K.at(1.5, 0, 0.5, 1, () => M.puff(K, r, { R: 0.6, lod: 4, burst: true })); K.at(-0.9, 0, 1.1, 2, () => M.puff(K, r, { R: 0.5, lod: 4, burst: false })); }, 28);
    const many = (K, r, n, sp, fn) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), q = sp * Math.sqrt((i + 0.3) / n); K.at(Math.cos(a) * q, 0, Math.sin(a) * q, r() * 6, () => fn(R(r, 0.6, 1.25), i)); } }, F5 = (i) => (i ? 5 : 4);
    add('sKind', 85, (K, r) => many(K, r, 5, 0.75, (k, i) => M.mettacap(K, r, { R: 0.21 * k, lod: F5(i) })), 31, false); add('sVeil', 80, (K, r) => many(K, r, 3, 0.7, (k, i) => M.veilcap(K, r, { R: 0.32 * k, H: 0.42 * k, lod: F5(i) })), 32, false); add('sPuff', 75, (K, r) => many(K, r, 5, 0.6, (k) => M.puff(K, r, { R: 0.18 * k, lod: 4, burst: false })), 33, false); add('sInk', 80, (K, r) => many(K, r, 5, 0.5, (k, i) => M.inkcap(K, r, { R: 0.13 * k, H: 0.42 * k, lod: F5(i) })), 34, false);
    add('sGhost', 140, (K, r) => many(K, r, 6, 0.6, (k, i) => M.ghost(K, r, { R: 0.21 * k, lod: F5(i), glow: 0.5 })), 35, false); add('dGhost', 210, (K, r) => many(K, r, 5, 1.1, (k, i) => M.ghost(K, r, { R: 0.62 * k, H: 2.4 * k, lod: i ? 4 : 3, glow: 0.42 })), 36);
    add('shelfA', 190, (K, r) => M.shelves(K, r, { w: 2.2, h: 2.4, n: 6, R: 0.8, lod: 2, hue: 0.2 }), 37); add('shelfB', 190, (K, r) => M.shelves(K, r, { w: 1.6, h: 3, n: 6, R: 0.6, lod: 2, hue: 0.8 }), 38);
  }
  inst(type, S0, x, y, z, o = {}) { const r = this.r; this.F.add(type, this.s(S0), x, y, z, { ry: r() * TAU, sc: R(r, 0.7, 1.3), tilt: R(r, -0.08, 0.08), tint: R(r, 0.78, 1.18), hue: R(r, -0.12, 0.16), ...o }); }
  // an instance on whatever the kit frame is now
  stick(type, S0, x, y, z, ry = 0, sc = 1, rx = 0) { this.F.addMatrix(type, this.s(S0), this.K.M.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(sc, sc, sc))), R(this.r, 0.8, 1.15), R(this.r, -0.1, 0.15)); }

  free(x, z, pad = 0.4) { return !this.feet.some((o) => Math.abs(x - o[0]) < o[2] + pad && Math.abs(z - o[1]) < o[2] + pad && Math.hypot(x - o[0], z - o[1]) < o[2] + pad); }
  // clumps along a stretch: a few middles, each with its own kind round it
  cover(a, b, types, per100, lo, hi, { sides = [1, -1], n = [2, 5], spread = 2.6, sc = [0.7, 1.3], pow = 1.5, keep = 0 } = {}) {
    const r = this.r, N = Math.round((b - a) / 100 * per100 * this.dr.density); for (let i = 0; i < N; i++) {
      const S0 = R(r, a, b), side = pick(r, sides), dd = lo + Math.pow(r(), pow) * (hi - lo), ty = pick(r, types), k = Math.round(R(r, n[0], n[1])); if (this.t.isInTunnel(this.s(S0))) continue;
      for (let j = 0; j < k; j++) { const [x, z, m] = this.pos(S0 + R(r, -spread, spread), side, Math.max(lo, dd + R(r, -spread, spread))), q = this.g.query(x, z); if (q.d < this.wd + lo - 0.2 + keep || !this.free(x, z)) continue; const y = q.d < this.wd - 0.5 ? m.y - 0.3 : this.g.heightQ(x, z, q); this.inst(ty, S0, x, y - 0.04, z, { sc: R(r, sc[0], sc[1]) * (j ? 0.8 : 1.1) }); }
    }
  }
  // the wood itself, behind what was placed by hand
  wood(a, b, { types = ['fVeil', 'fPar', 'fBun'], mid = ['mVeil', 'mPar'], n = 9, m = 2.4, far = 14, near = 16, sides = [1, -1] } = {}) {
    const r = this.r, wide = { V: 12, P: 9, B: 8.5, T: 7, I: 4.6 }, tall = { V: 17, P: 21, B: 12, T: 12, I: 16 };
    const go = (list, k, lo, hi, foot, big) => { for (let i = 0, N = Math.round((b - a) / 100 * k * (0.5 + 0.5 * this.dr.density)); i < N; i++) { const S0 = R(r, a, b), side = pick(r, sides), dd = R(r, lo, hi), [x, z] = this.pos(S0, side, dd), q = this.g.query(x, z), sc = R(r, 0.62, 1.4) * big, ty = pick(r, list), cr = wide[ty[1]] * (ty[0] === 'm' ? 0.75 : 1) * sc; if (q.d < this.wd + Math.max(lo * 0.8, cr * 0.55) || !this.free(x, z, foot)) continue; const y = this.g.heightQ(x, z, q), H = y + tall[ty[1]] * sc; if (this.caps.some((c) => Math.abs(c[0] - x) < c[2] + cr && Math.hypot(c[0] - x, c[1] - z) < (c[2] + cr) * 0.78 && Math.abs(c[3] - H) < 2.6)) continue; this.caps.push([x, z, cr, H]); this.feet.push([x, z, 1.4 * sc]); this.dr.solid0.push([x, z, 2.2]); this.inst(ty, S0, x, y - 0.3, z, { sc, tilt: R(r, -0.05, 0.05) }); } };
    go(mid, m, near, 48, 3, 1); go(types, n, 40, 112, 3, 1.1); go(types.map((t) => 'h' + t.slice(1)), far, 100, 250, 3, 1.35);
  }

  // ---- webs and threads ---------------------------------------------------------------
  webs() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d'), r = mulberry(9); g.lineCap = 'round';
    const line = (x0, y0, x1, y1, bx, by, w, a) => { const k = 0.55 + r() * 0.45; g.strokeStyle = `rgba(${150 * k | 0},${138 * k | 0},${112 * k | 0},${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(bx, by, x1, y1); g.stroke(); };
    for (let i = 0; i < 150; i++) { const x = r() * 512, l = 512 * (0.12 + 0.86 * Math.pow(r(), 2.2) * (0.45 + 0.55 * Math.sin(x * 0.021 + 1))), d = (r() - 0.5) * 40; line(x, 0, x + d, l, x + d * 0.2, l * 0.6, 1.1 + r() * r() * 3.6, 0.95); if (r() < 0.6) for (let k = 0; k < 4; k++) { const y = r() * l * 0.8; line(x + d * y / l, y, x + d + (r() - 0.5) * 60, y + 16 + r() * 50, x, y + 16, 0.9 + r() * 1.2, 0.9); } }
    for (let i = 0; i < 46; i++) { const y = 4 + r() * r() * 190, x = r() * 512, l = 40 + r() * 110; line(x, y, x + l, y + (r() - 0.4) * 30, x + l / 2, y + 26, 0.9 + r() * 1.6, 0.9); }
    const im = g.getImageData(0, 0, 512, 512), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 30) { d[i] = 112; d[i + 1] = 103; d[i + 2] = 84; } g.putImageData(im, 0, 0);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 6; const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.95, vertexColors: true }); mat.alphaToCoverage = true;
    const geo = new THREE.PlaneGeometry(1, 1, 8, 2).translate(0, -0.5, 0), P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setXYZ(i, x, y * (0.55 + 0.45 * Math.sin(x * 9 + 1)) - 0.34 * (1 - 4 * x * x), Math.sin(x * 5) * 0.05 * -y); } geo.computeVertexNormals(); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.count * 3).fill(1), 3)); this.F.types.web = { parts: [{ geo, mat, cast: false, tint: true }], range: 190 }; this.F.disp.push(tex, mat, geo);
  }
  // a curtain of it hanging from the line A-B
  web(S0, A, B, h) { const x = B[0] - A[0], y = B[1] - A[1], z = B[2] - A[2], l = Math.hypot(x, z), m = new THREE.Matrix4().compose(new THREE.Vector3((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(-z, x), Math.atan2(y, l), 'YXZ')), new THREE.Vector3(Math.hypot(l, y), h, 1)); this.F.addMatrix('web', this.s(S0), m, R(this.r, 0.75, 1.1), 0); }
  // street lamps, upright or nearly, and what has been strung between them
  lamps(a, b, { step = 30, sides = [1, -1], dd = 0.5, h = 9, thread = 0.9, web = 0.5, beard = 0.35, across = 0, glow = 0 } = {}) {
    const r = this.r, heads = []; for (const side of sides) { let p = null; for (let S0 = a + (side > 0 ? 0 : step / 2); S0 < b; S0 += step * R(r, 0.92, 1.08)) { if (r() < 0.12) { p = null; continue; }
      const q = this.at(S0, side, dd, (K) => { B.lampPost(K, steady, { h }); if (r() < beard) K.at(0, h - 0.15, 1.8, 0, () => M.beard(K, r, { w: 0.9, h: 2.2, n: 18, glow: 0 })); if (glow) K.lathe('kit', [[0.02, 0], [0.2, 0.05], [0.2, 0.12]], 8, { y: h - 0.22, z: 2.3, col: hex(0xffd9a0), surf: [0.6, 0, 0, glow] }); this.stick(r() < 0.5 ? 'shelfA' : 'shelfB', S0, 0, R(r, 1, 3), 0.1, 0, 0.6); }), H = [q[0] + Math.sin(q[3]) * 1.6, q[1] + h - 0.2, q[2] + Math.cos(q[3]) * 1.6]; heads.push([S0, side, H]);
      if (p && r() < thread) { this.key(S0); M.threads(this.K, r, p, H, { n: 4, sag: 1.4, spread: 0.35 }); if (r() < web) this.web(S0, [p[0], p[1] - 0.6, p[2]], [H[0], H[1] - 0.6, H[2]], R(r, 3, 5.4)); } p = H; } }
    if (across) for (const [S0, side, H] of heads) if (side > 0 && r() < across) { const o = heads.find((q) => q[1] < 0 && Math.abs(q[0] - S0) < step * 0.8); if (o) { this.key(S0); M.threads(this.K, r, H, o[2], { n: 5, sag: 1.0, spread: 0.4 }); if (r() < web) this.web(S0, [H[0], H[1] - 0.5, H[2]], [o[2][0], o[2][1] - 0.5, o[2][2]], R(r, 1.0, 1.9)); } } return heads;
  }

  // ---- what holds the road in: gardens, roots, fallen stems ------------------------------
  verge(a, b, kinds, { sides = [1, -1], gap = 0.12 } = {}) {
    const r = this.r; for (const side of sides) { let S0 = a; while (S0 < b - 8) { const len = Math.min(b - S0, R(r, 24, 58)), k = r() < gap ? null : pick(r, kinds); if (k) this[k](S0, S0 + len, side); S0 += len + R(r, 0, 5); } }
  }
  line(S0, side, dd) { const [x, z, m] = this.pos(S0, side, dd); return [x, Math.min(m.y - 0.25, this.ground(x, z)), z]; }
  ok(S0) { return !this.t.isInTunnel(this.s(S0)); }
  picket(a, b, side) { const r = this.r, K = this.K, c = pick(r, [hex(0x9d9684), hex(0x8a8674), hex(0x7a6a52)]), o = { col: c, surf: S.wood }; for (let S0 = a; S0 < b - 2.4; S0 += 2.4) { if (r() < 0.1 || !this.ok(S0)) continue; const P = this.line(S0, side, 0.35), P2 = this.line(S0 + 2.4, side, 0.35), l = Math.hypot(P2[0] - P[0], P2[2] - P[2]); this.key(S0); K.at(P[0], P[1], P[2], Math.atan2(-(P2[2] - P[2]), P2[0] - P[0]), () => { K.box('kit', 0.11, 1.3, 0.11, { y: -0.2, ...o }); for (const y of [0.3, 0.8]) if (r() > 0.08) K.beam([0, y, 0], [l, y + P2[1] - P[1] + R(r, -0.06, 0.06), 0], 0.07, { ...o, t2: 0.04 }); for (let x = 0.15; x < l; x += 0.21) if (r() > 0.16) K.box('kit', 0.09, R(r, 0.88, 1.06), 0.025, { x, y: x / l * (P2[1] - P[1]) + 0.02, z: 0.04, rz: R(r, -0.06, 0.06) + (r() < 0.05 ? 0.5 : 0), ...o, caps: false }); }, R(r, -0.16, 0.16)); if (r() < 0.3) this.inst(pick(r, ['sKind', 'sVeil', 'sPuff']), S0, P[0], P[1], P[2], {}); } }
  wall(a, b, side) { const r = this.r, K = this.K; for (let S0 = a; S0 < b - 3; S0 += 3) { if (r() < 0.08 || !this.ok(S0)) continue; const P = this.line(S0, side, 0.4), P2 = this.line(S0 + 3, side, 0.4), h = r() < 0.18 ? R(r, 0.25, 0.6) : R(r, 0.85, 0.95), l = Math.hypot(P2[0] - P[0], P2[2] - P[2]); this.key(S0); K.at(P[0], P[1], P[2], Math.atan2(-(P2[2] - P[2]), P2[0] - P[0]), () => { K.box('kit', l + 0.05, h + 0.4, 0.24, { x: l / 2, y: -0.4, col: mul(hex(0x6a4636), R(r, 0.8, 1.1)) }); for (let y = 0.1; y < h; y += 0.22) K.box('kit', l + 0.05, 0.03, 0.25, { x: l / 2, y, col: hex(0x3c2c24), ao: 1, caps: false }); if (h > 0.7) { K.box('kit', l + 0.08, 0.09, 0.34, { x: l / 2, y: h, col: COL.conc }); if (r() < 0.35) K.box('kit', 0.42, 1.5, 0.42, { y: -0.3, col: hex(0x5f4032) }); } if (r() < 0.4) this.stick(r() < 0.5 ? 'shelfA' : 'shelfB', S0, l * r(), 0.1, 0.12, side > 0 ? 0 : 0, 0.42); }, R(r, -0.05, 0.05)); } }
  roots(a, b, side) { const r = this.r, K = this.K; if (!this.ok(a) || !this.ok(b)) return; for (let k = 0; k < 3; k++) { const w = R(r, 0.22, 0.55) * (k ? 0.7 : 1), P = [], n = Math.max(3, Math.round((b - a) / 5)); for (let i = 0; i <= n; i++) { const S0 = a + (b - a) * i / n, q = this.line(S0, side, 0.5 + k * 0.7 + R(r, -0.35, 0.6)); P.push([q[0], q[1] + w * 0.3 + Math.max(0, R(r, -0.5, 0.75)), q[2]]); } P[0][1] -= 0.9; P[n][1] -= 0.9; this.key((a + b) / 2); M.cord(K, r, P, w, { tip: 0.5, col: pick(r, [HUE.umber, HUE.bark, HUE.grey]) }); } this.cover(a, b, ['sKind', 'sVeil', 'dCoral'], 26, 0.1, 2.4, { sides: [side], n: [1, 3], sc: [0.7, 1.4] }); }
  // a dead stem lying along the road with shelves on it
  log(a, b, side) { const r = this.r, K = this.K, l = Math.min(b - a, R(r, 13, 22)), S1 = (a + b) / 2; if (!this.ok(a) || !this.ok(b)) return; const w = R(r, 0.7, 1.15), A = this.line(S1 - l / 2, side, w + 0.5), C = this.line(S1 + l / 2, side, w + R(r, 0.7, 1.8)); this.key(S1); A[1] += w * 0.62; C[1] += w * 0.6; const sd = r() * 9; M.tube(K, (t) => A.map((v, i) => v + (C[i] - v) * t + (i === 1 ? Math.sin(t * 3.1) * 0.25 : 0)), (t, an) => w * (1 - 0.25 * t) * (1 + 0.06 * Math.sin(an * 7 + sd) + 0.07 * Math.sin(t * 17 + an)), { n: 14, m: 9, len: l, tiles: 3, col: (t) => mul(mixc(HUE.umber, HUE.bone, 0.45 + 0.3 * Math.sin(t * 5 + sd)), 0.8), surf: [M.STEM, 0, 0.2, 0.75] }); for (const [E, q] of [[A, 1], [C, 0.75]]) K.at(E[0], E[1], E[2], Math.atan2(C[0] - A[0], C[2] - A[2]), () => M.sheet(K, 14, 1, (i, j) => { const an = i / 14 * TAU; return [Math.cos(an) * w * q * (1 - j), Math.sin(an) * w * q * (1 - j), 0]; }, { col: (i, j) => (j ? HUE.umber : HUE.bone), uv: (i, j) => [i, j], surf: [M.FLESH, 0, 0, 0], wrap: true, flip: E === A })); const ry = Math.atan2(-this.f(S1).nx * side, -this.f(S1).nz * side); for (let k = 0; k < 5; k++) { const t = R(r, 0.1, 0.9), p = A.map((v, i) => v + (C[i] - v) * t); K.at(p[0], p[1] - w * 0.3, p[2], ry, () => this.stick(r() < 0.6 ? 'shelfA' : 'shelfB', S1, 0, 0, w * 0.86, 0, R(r, 0.35, 0.6), 0.2)); } this.cover(a, b, ['sKind', 'sVeil', 'dBun'], 18, 0.2, 3, { sides: [side], n: [1, 3] }); }
  clumps(a, b, side) { this.cover(a, b, ['dBun', 'dVeil', 'dTrump', 'dPuff', 'dCoral', 'dMorel'], 34, 0.7, 3.4, { sides: [side], n: [2, 4], spread: 1.8 }); }
  hedge(a, b, side) { const r = this.r; for (let S0 = a; S0 < b; S0 += 1.1) { if (r() < 0.12 || !this.ok(S0)) continue; const P = this.line(S0, side, 0.9 + R(r, -0.2, 0.3)); this.F.add(r() < 0.75 ? 'bushL' : 'bushD', this.s(S0), P[0], P[1] - 0.1, P[2], { ry: r() * 6, sc: R(r, 0.7, 1.05), tint: R(r, 0.6, 1), hue: R(r, 0, 0.6) }); } }

  // ---- signs, light, air ----------------------------------------------------------------
  // a painted board in the current kit frame, both faces if two
  sign(w, h, draw, { em = 0, two = false, frame = true, col = COL.dark } = {}) {
    const K = this.K, tex = signTexture(1024, Math.round(1024 * h / w), draw, this.r), m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0, alphaTest: 0.4, emissive: em ? 0xffffff : 0, emissiveMap: em ? tex : null, emissiveIntensity: em }), g = new THREE.PlaneGeometry(w, h); if (frame) K.box('kit', w + 0.16, h + 0.16, 0.12, { y: -h / 2 - 0.08, z: -0.08, col, surf: S.rust });
    for (const s of two ? [0, 1] : [0]) { const me = new THREE.Mesh(g, m); me.applyMatrix4(K.M.clone().multiply(new THREE.Matrix4().makeRotationY(s * Math.PI).setPosition(0, 0, s ? -0.16 : 0.0))); me.castShadow = !frame; me.receiveShadow = true; this.dr.scene.add(me); } this.t.disposables.push(tex, m, g);
  }
  // a slant of light through a hole in the roof, ending on the ground
  shaft(S0, lat, y, rad, { k = 1 } = {}) { const m = this.f(S0); this.shaftList.push([m.x + m.nx * lat, m.y + y, m.z + m.nz * lat, rad, m.y - 0.4, k]); }
  air() {
    const P = [], N = [], A = [], d = this.sun, U = new THREE.Vector3(0, 1, 0).cross(d).normalize(), V = d.clone().cross(U);
    for (const [x, y, z, rad, y0, k] of this.shaftList) { const l = (y - y0) / d.y, n = 12, pt = (i, t) => { const a = i / n * TAU, q = rad * (1 + 0.12 * Math.sin(i * 2.7 + x)) * (0.82 + t * 0.22), n3 = U.clone().multiplyScalar(Math.cos(a)).addScaledVector(V, Math.sin(a)); return [[x - d.x * l * t + n3.x * q, y - d.y * l * t + n3.y * q, z - d.z * l * t + n3.z * q], [n3.x, n3.y, n3.z], [t, k, x * 0.1 + z * 0.07]]; };
      for (let i = 0; i < n; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const q = pt(i + a, b); P.push(...q[0]); N.push(...q[1]); A.push(...q[2]); } }
    const mk = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, ...o }), sun = new THREE.Color(this.dr.look.sun), scene = this.dr.scene;
    if (P.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(A, 3));
      const m = mk({ uniforms: { uT: shared.time, uC: { value: sun } }, vertexShader: 'attribute vec3 aT; varying vec3 vT; varying float vE; varying vec3 vP; void main(){ vT=aT; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vec3 v=normalize(cameraPosition-w.xyz); float d=distance(cameraPosition,w.xyz); vE=pow(abs(dot(v,normal)),1.6)*smoothstep(190.,60.,d)*smoothstep(5.,24.,d); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'uniform float uT; uniform vec3 uC; varying vec3 vT; varying float vE; varying vec3 vP; void main(){ float n=.72+.28*sin(vP.x*.9+vP.z*.7+uT*.35)*sin(vP.y*.6-uT*.22+vT.z); float a=vE*n*smoothstep(0.,.35,vT.x)*smoothstep(1.,.45,vT.x)*vT.y; gl_FragColor=vec4(uC*a*.17,0.); }' });
      const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 5; scene.add(me); this.t.disposables.push(g, m); }
    // spores: a box of them that follows the lens
    const n = Math.round(900 * this.dr.density), p = new Float32Array(n * 3), r = this.r; for (let i = 0; i < p.length; i++) p[i] = r(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = mk({ uniforms: { uT: shared.time, uC: { value: sun } }, vertexShader: `uniform float uT; varying float vA; void main(){ vec3 b=vec3(46.,20.,46.), w=position*b+vec3(uT*.55+sin(uT*.3+position.y*30.)*.8,uT*(-.10+.22*position.x),uT*.3+cos(uT*.24+position.x*40.)*.8); vec3 c=cameraPosition; w=mod(w-c+b*.5,b)-b*.5+c; float d=distance(w,c); vA=smoothstep(23.,12.,d)*smoothstep(1.2,3.5,d)*(.35+.65*fract(position.z*17.)); vec4 q=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*q; gl_PointSize=clamp((1.4+2.6*fract(position.x*31.))*projectionMatrix[1][1]*5.5/-q.z,1.,7.); }`, fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(uC*vA*smoothstep(.5,.12,d)*.30,0.); }' });
    const pt = new THREE.Points(g, m); pt.frustumCulled = false; pt.renderOrder = 6; scene.add(pt); this.t.disposables.push(g, m);
  }

  // a fallen cap the road was cut through: two shoulders of it, and the ramp between
  cut(S0, RR = 24, h = 6, { hue = HUE.ochre } = {}) {
    const r = this.r, K = this.K, n = 26, m = 9, z0 = this.wd - 0.6; for (const side of [1, -1]) { const sd = r() * 40, X = Math.sqrt(RR * RR - z0 * z0) * 1.02, dome = (x, z) => { const a = Math.atan2(z, x), k = 1 + 0.12 * Math.sin(a * 3 + sd) + 0.05 * Math.sin(a * 11 + sd), q = Math.hypot(x, z) / (RR * k); return q >= 1 ? 0 : h * Math.pow(1 - Math.pow(q, 2.4), 0.6); };
      const P = (i, j) => { const x = -X + 2 * X * i / n, zE = Math.sqrt(Math.max(0, RR * RR * 1.2 - x * x)), z = z0 + (zE - z0) * Math.pow(j / m, 0.85), mm = this.f(S0 + x), px = mm.x + mm.nx * z * side, pz = mm.z + mm.nz * z * side, y = dome(x, z); return [px, (y > 0 ? mm.y - 0.5 : this.ground(px, pz) - 1.2) + y, pz]; };
      this.key(S0); M.sheet(K, n, m, P, { col: (i, j) => mul(mixc(hue, HUE.umber, clamp(0.5 + 0.6 * Math.sin(i * 1.3 + j + sd), 0, 1) * 0.6), 0.9), uv: (i, j) => [i / 2, j * 1.4], surf: [M.CAP, 0, 0.3, 0.65], flip: side < 0 });
      // the face of the cut: skin, a band of flesh, and gills a man could stand between
      const face = (x, t, w) => { const mm = this.f(S0 + x), H = Math.max(0.05, dome(x, z0)); return [mm.x + mm.nx * w * side, mm.y - 0.5 + H * t, mm.z + mm.nz * w * side]; }, cut = (x) => 0.66 + 0.05 * Math.sin(x * 0.7 + sd);
      M.sheet(K, n * 2, 3, (i, j) => { const x = -X + X * i / n; return face(x, cut(x) + (1.03 - cut(x)) * j / 3, z0 + [0.12, 0, 0.06, -0.12][j] + 0.1 * Math.sin(i * 1.7 + sd)); }, { col: (i, j) => mul(mixc(HUE.straw, HUE.umber, clamp([0.75, 0.3, 0.25, 0.9][j] + 0.25 * Math.sin(i * 0.8 + sd) * Math.sin(i * 0.31), 0, 1)), 0.8), uv: (i, j) => [i * 0.9, j * 1.2], surf: [M.FLESH, 0, 0.15, 0.2], flip: side < 0 });
      const ng = Math.round(X * 2 / 0.62) * 2; M.sheet(K, ng, 3, (i, j) => { const x = -X + 2 * X * i / ng, t = j / 3; return face(x, -0.15 + (cut(x) + 0.17) * t, z0 + 0.1 + (i % 2 ? 0.62 : 0.02 + 0.1 * Math.sin(i * 2.1 + sd)) * (1 - 0.55 * t * t)); }, { col: (i, j) => mul(mixc(HUE.umber, HUE.bark, i % 2 ? 0.9 : 0.25 - 0.08 * j), i % 2 ? 0.5 : 0.95), uv: (i, j) => [i / 2, 0.3 + j * 0.1], surf: [M.GILL, 0, 0.15, 0], hard: true, flip: side < 0 });
      for (let k = 0; k < 9; k++) { const x = R(r, -X * 0.8, X * 0.8), p = face(x, R(r, 0.68, 0.9), z0 + 0.1); K.at(p[0], p[1], p[2], Math.atan2(-this.f(S0 + x).nx * side, -this.f(S0 + x).nz * side), () => this.stick(pick(r, ['shelfA', 'shelfB', 'shelfB']), S0, 0, -0.8, 0, 0, R(r, 0.4, 0.8))); }
      for (let x = -X; x < X; x += 5) { const [px, pz] = this.pos(S0 + x, side, 4); this.feet.push([px, pz, 4]); }
    }
  }
  // the corridor between two walls that are nearer than the fence line
  narrow(a, b, wl, wr = wl) { const t = this.t, N = 9, s0 = Math.min(this.s(a), this.s(b)), s1 = Math.max(this.s(a), this.s(b)), [L, R0] = this.rev ? [wr, wl] : [wl, wr]; for (let i = Math.max(0, Math.floor(s0 / t.ds) - N); i <= Math.min(t.N - 1, Math.ceil(s1 / t.ds) + N); i++) { const s = i * t.ds, k = clamp(Math.min(s - s0, s1 - s) / (N * t.ds) + 1, 0, 1), q = t.samples[i], wd = t.wallDist; q.wallL = Math.min(q.wallL, wd + (L - wd) * k); q.wallR = Math.min(q.wallR, wd + (R0 - wd) * k); q.wallD = Math.min(q.wallD, Math.min(q.wallL, q.wallR)); } }
}
export { RUST, WOOD, DWOOD, steady };
