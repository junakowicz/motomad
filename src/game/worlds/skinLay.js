import * as THREE from 'three';
import { S, COL, hex } from '../kit.js';
import { shared } from '../materials.js';
import { waterMaterial, fbm } from '../terrain.js';
import { mulberry } from '../districts.js';
import { Wood } from './sporeWood.js';
import { ground } from './skin.js';
import * as M from './skinKit.js';
import { TAU, clamp, sst, mixc, R } from './bitoKit.js';

// ---------------------------------------------------------------------------
// Skin: what the zones of THE SKIN (skinZones.js) are laid out with. It speaks
// in metres from ISLA VERDE and in sides seen from there (1 is left), so the
// road is the same road both ways. How places are named and claimed is the same
// as in SPOREWOOD (sporeWood.js), and borrowed from it.
//   verge()   what holds the rider in: along every metre of the corridor's edge
//             something solid lies, stands or is piled
//   hem()     the loose edge of the skin, moving on the swell
//   sea()     open water to the horizon, and the lagoon, which is another colour
// ---------------------------------------------------------------------------
const { pick, RUST, WOOD, FADE, FLOATS } = M, Q = Math.PI / 2;
export class Skin {
  constructor(dr) {
    this.dr = dr; this.K = M.stuff(dr.k, dr.t.disposables); this.F = dr.f; this.t = dr.t; this.g = dr.g; this.L = dr.t.length; this.wd = dr.t.wallDist; this.hw = dr.t.halfWidth; this.G = ground(dr.g); this.SEA = dr.g.sea;
    this.rev = this.G.rev; this.dir = this.rev ? -1 : 1; this.r = mulberry(71); this.feet = []; this.caps = []; this.wind = [0.86, 0.51]; this.held = [[], []]; // wind: one for the rags, the beads and the snow; held: stretches where the scenery itself is the edge
    this.m = Object.fromEntries(Object.entries(dr.t.def.marks).map(([k, v]) => [k, v * this.L]));
    dr.billboards = dr.roadside = dr.greenery = () => {}; dr.water = () => this.sea(); // nobody sells anything out here, and nothing grows
    this.species();
  }
  // every zone in turn, each with its own dice
  plant(lay, kinds) { const m = [0, ...kinds.slice(1).map((k) => this.m[k]), this.L]; kinds.forEach((k, i) => { this.r = mulberry(4000 + i * 91); lay[k](this, m[i], m[i + 1]); }); this.r = mulberry(17); this.hem(); }

  // ---- things planted by the hundred ---------------------------------------------------
  species() {
    const F = this.F, K = this.K, junk = (this.junk = M.junkMat()), wet = M.afloat(M.junkMat()), crust = K.mats.crust, wetCrust = M.afloat(Object.assign(crust.clone(), { onBeforeCompile: crust.onBeforeCompile, customProgramCacheKey: crust.customProgramCacheKey })); F.disp.push(junk, wet, wetCrust);
    const add = (name, range, fn, { mat = 'kit', seed = 5, cast = true, sea = false } = {}) => { const geo = M.bake(K, fn, mat, seed); F.types[name] = { parts: [{ geo, mat: mat === 'crust' ? (sea ? wetCrust : crust) : sea ? wet : junk, cast, tint: true }], range }; F.disp.push(geo); }, C = { mat: 'crust' };
    add('kRidA', 330, (k, r) => M.ridge(k, r, { h: 1.25 }), { ...C, seed: 3 }); add('kRidB', 330, (k, r) => M.ridge(k, r, { h: 1.0 }), { ...C, seed: 11 }); add('kRidC', 330, (k, r) => M.ridge(k, r, { h: 1.45, len: 4 }), { ...C, seed: 29 });
    add('kSlab', 300, (k, r) => M.slab(k, r, { w: 3.6, d: 2.7, h: 0.45, n: 10 }), { ...C, seed: 8 }); add('kFlat', 230, (k, r) => M.slab(k, r, { w: 5.5, d: 4.2, h: 0.14, n: 12 }), { ...C, seed: 9, cast: false });
    add('kNet', 260, (k, r) => M.heap(k, r, { h: 1.15 }), { ...C, seed: 4 }); add('kNetB', 260, (k, r) => M.heap(k, r, { w: 4.6, d: 2.2, h: 0.95, col: hex(0x8f7f66) }), { ...C, seed: 14 });
    add('kFloats', 150, (k, r) => { for (let i = 0; i < 7; i++) M.ball(k, r, R(r, 0.14, 0.24), pick(r, FLOATS), { x: R(r, -1.1, 1.1), y: 0.15, z: R(r, -0.6, 0.6) }); M.coil(k, r, { n: 2 }); }, { seed: 6 });
    add('kBox', 170, (k, r) => { for (let i = 0; i < 9; i++) M.fishbox(k, r, { x: (i % 3 - 1) * 0.95 + R(r, -0.08, 0.08), y: Math.floor(i / 3) * 0.29, z: R(r, -0.1, 0.1), ry: R(r, -0.14, 0.14), rz: i > 6 ? R(r, -0.5, 0.5) : 0 }); M.fishbox(k, r, { x: 1.2, y: 0.1, z: 0.9, rx: 1.2, ry: 0.6 }); }, { seed: 7 });
    add('kPal', 170, (k, r) => { for (let i = 0; i < 6; i++) M.pallet(k, r, { y: i * 0.15, ry: R(r, -0.16, 0.16), x: R(r, -0.1, 0.1) }); M.pallet(k, r, { x: 1.0, y: 0.1, z: 0.2, rz: -1.1, ry: 0.3 }); }, { seed: 12 });
    add('kDrum', 190, (k, r) => { M.drum(k, r, {}); M.drum(k, r, { x: 0.75, z: 0.2 }); M.drum(k, r, { x: -0.8, y: 0.28, z: 0.1, rx: Q, ry: 0.9 }); M.drum(k, r, { x: 0.4, y: 0.27, z: 0.9, rx: Q, ry: -0.5 }); }, { seed: 15 });
    add('kTyre', 160, (k, r) => { for (let i = 0; i < 5; i++) M.tyre(k, r, 0.42, 0.24, { seg: 10, y: i * 0.23, x: R(r, -0.07, 0.07), z: R(r, -0.07, 0.07) }); for (let i = 0; i < 4; i++) M.tyre(k, r, 0.4, 0.24, { seg: 10, x: 0.86 + R(r, -0.05, 0.05), y: i * 0.23, z: R(r, -0.07, 0.07) }); M.tyre(k, r, 0.42, 0.24, { seg: 10, x: 0.4, y: 0.12, z: 0.72, rx: 1.15 }); }, { seed: 16 });
    add('kLit', 75, (k, r) => { for (let i = 0; i < 8; i++) { const x = R(r, -1.2, 1.2), z = R(r, -1.2, 1.2), q = r(), c = pick(r, FADE); if (q < 0.6) { const l = R(r, 0.16, 0.26); k.at(x, 0.04, z, r() * 6.3, () => { k.lathe('kit', [[0.01, 0], [l * 0.17, 0.01], [l * 0.17, l * 0.66], [l * 0.06, l * 0.86], [l * 0.06, l]], 6, { rx: Q, col: c, surf: [0.35, 0, 0, 0] }); }); } else if (q < 0.85) k.box('kit', R(r, 0.15, 0.4), 0.03, R(r, 0.1, 0.3), { x, z, ry: r() * 3, rx: R(r, -0.2, 0.2), col: c, surf: [0.5, 0, 0, 0] }); else M.ball(k, r, 0.09, c, { x, y: 0.05, z }); } }, { seed: 21, cast: false });
    add('kLog', 200, (k, r) => { const l = 5; k.lathe('kit', [[0.1, 0], [0.24, 0.1], [0.2, l * 0.6], [0.14, l]], 8, { y: 0.18, z: -l / 2, rx: Q, col: hex(0x9a9282), surf: S.wood }); for (const [a, z, h] of [[0.7, 0.4, 0.9], [-0.9, 1.2, 0.6], [0.4, -0.8, 0.5]]) k.beam([0, 0.2, z], [Math.sin(a) * h, 0.2 + Math.cos(a) * h, z + 0.2], 0.09, { round: 5, col: hex(0x8f8676), surf: S.wood }); }, { seed: 22 });
    // afloat
    add('sBuoy', 330, (k, r) => { M.ball(k, r, 0.62, hex(0xa85a36), { y: 0.22 }); k.cyl('kit', 0.09, 0.09, 0.5, 6, { y: 0.75, col: COL.dark }); }, { sea: true, seed: 23 }); add('sBall', 300, (k, r) => { for (let i = 0; i < 6; i++) M.ball(k, r, 0.26, pick(r, FLOATS), { x: i * 1.15 - 3 + R(r, -0.2, 0.2), y: 0.1, z: Math.sin(i * 1.2) * 0.5 }); }, { sea: true, seed: 24 });
    add('sDrum', 280, (k, r) => { M.drum(k, r, { y: 0.02, rx: Q, z: -0.4 }); M.drum(k, r, { x: 0.7, y: 0.05, rx: Q, z: -0.5, ry: 0.1 }); M.pallet(k, r, { x: 0.35, y: 0.3, rz: 0.06 }); }, { sea: true, seed: 25 }); add('sSlab', 330, (k, r) => M.slab(k, r, { w: 3.4, d: 2.5, h: 0.5, n: 9 }), { ...C, sea: true, seed: 26, cast: false });
  }
  // plant one, on the ground if no height is given
  one(type, S0, side, dd, { y = null, ...o } = {}) { const [x, z] = this.pos(S0, side, dd), r = this.r; this.F.add(type, this.s(S0), x, y ?? this.ground(x, z) - 0.05, z, { ry: r() * TAU, sc: R(r, 0.8, 1.2), tint: R(r, 0.82, 1.15), hue: R(r, -0.1, 0.12), ...o }); return [x, z]; }
  strew(a, b, types, per100, lo, hi, { sides = [1, -1], sc = [0.75, 1.25], pow = 1.4, y = null } = {}) { const r = this.r; for (let i = 0, n = Math.round((b - a) / 100 * per100); i < n; i++) { const S0 = R(r, a, b), side = pick(r, sides), dd = lo + Math.pow(r(), pow) * (hi - lo), [x, z] = this.pos(S0, side, dd), q = this.g.query(x, z); if (q.d < this.wd + Math.min(lo, 0) + (lo > 0 ? 1.4 : -9) || !this.free(x, z)) continue; const h = q.d < this.wd - 0.5 ? q.y - 0.26 : this.g.heightQ(x, z, q); if (y == null && h < this.SEA + 0.2) continue; this.F.add(pick(r, types), this.s(S0), x, y ?? h - 0.04, z, { ry: r() * TAU, sc: R(r, sc[0], sc[1]), tilt: R(r, -0.06, 0.06), tint: R(r, 0.8, 1.18), hue: R(r, -0.12, 0.14) }); } }

  // ---- the edge of the corridor ----------------------------------------------------------
  hold(a, b, sides = [1, -1]) { for (const s of sides) this.held[s > 0 ? 0 : 1].push([a, b]); }
  isHeld(S0, side) { return this.held[side > 0 ? 0 : 1].some(([a, b]) => S0 > a && S0 < b); }
  verge(a, b, kind, side) { this.hold(a, b, [side]); this['v_' + kind](a, b, side); }
  // whatever nobody has laid by hand: plates pushed up along the line where the road was pressed flat. One of them over every joint, so no row leaves a hole that holds a rider for nothing
  verges(a, b, list = ['ridge']) { const r = this.r; for (const side of [1, -1]) { let S0 = a, p = null; while (S0 < b) { const h = this.held[side > 0 ? 0 : 1].find(([p0, q]) => S0 >= p0 - 0.5 && S0 < q - 0.5); if (h) { S0 = h[1]; continue; } let e = Math.min(b, S0 + R(r, 26, 64)); for (const [p0] of this.held[side > 0 ? 0 : 1]) if (p0 > S0 && p0 < e) e = p0; let k = pick(r, list); if (k === p) k = 'ridge'; p = k; if (e - S0 < 9) k = 'ridge'; this['v_' + k](S0, e, side); if (S0 > a) this.rowOf(S0 - 2.2, S0 + 2.4, side, 4, 0.8, ['kRidB', 'kRidC']); S0 = e; } } }
  rowOf(a, b, side, step, dd, types, { sc = [0.85, 1.15], jit = 0.25, dy = -0.1, turn = 0, spin = 0.18, both = true } = {}) { const r = this.r; for (let S0 = a + step * 0.4; S0 < b - step * 0.2; S0 += step * R(r, 0.9, 1.06)) { const [x, z, m] = this.pos(S0, side, dd + R(r, -jit, jit)), s = R(r, sc[0], sc[1]); this.F.add(pick(r, types), this.s(S0), x, m.y - 0.3 + dy, z, { ry: Math.atan2(-m.nx * side, -m.nz * side) + turn + (both && r() < 0.5 ? Math.PI : 0) + R(r, -spin, spin), sc: s, sy: R(r, 0.9, 1.15), tint: R(r, 0.8, 1.15), hue: R(r, -0.1, 0.12) }); } }
  v_ridge(a, b, side) { this.rowOf(a, b, side, 3.3, 0.75, ['kRidA', 'kRidB', 'kRidC', 'kRidB']); }
  v_nets(a, b, side) { this.rowOf(a, b, side, 3.1, 0.95, ['kNet', 'kNetB'], { sc: [0.9, 1.2] }); this.rowOf(a, b, side, 7, 0.35, ['kFloats'], { dy: 0.05, spin: 1 }); }
  v_boxes(a, b, side) { this.rowOf(a, b, side, 2.9, 0.75, ['kBox', 'kBox', 'kPal', 'kDrum'], { dy: 0.02, sc: [0.95, 1.1] }); }
  v_tyres(a, b, side) { this.rowOf(a, b, side, 1.95, 0.55, ['kTyre'], { dy: 0.02, sc: [1.0, 1.12], jit: 0.08, spin: 0.1 }); }
  v_logs(a, b, side) { this.rowOf(a, b, side, 4.2, 0.6, ['kLog'], { dy: 0.05, turn: Q, spin: 0.22, sc: [0.9, 1.4] }); this.rowOf(a, b, side, 6.4, 0.9, ['kLog', 'kNetB'], { dy: 0.22, turn: Q, spin: 0.5, sc: [0.6, 0.9] }); }
  // farm pipe laid along the road and pegged down
  v_pipe(a, b, side) { const K = this.K, r = this.r, st = 5.5, P = (S0, dd, y) => { const [x, z, m] = this.pos(S0, side, dd); return [x, m.y + y, z]; }, ph = r() * 9; for (let S0 = a; S0 < b - 0.5; S0 += st) { const e = Math.min(b, S0 + st), w = (s) => 0.65 + 0.16 * Math.sin(s * 0.07 + ph), y = (s) => 0.02 + 0.09 * Math.sin(s * 0.21 + ph); this.key(S0); M.float2(K, [P(S0, w(S0), y(S0)), P(e, w(e), y(e))], { rad: 0.27, col: M.DARK[1] }); } this.rowOf(a, b, side, 13, 1.7, ['kFloats', 'kNet', 'kFlat'], { sc: [0.7, 1] }); }
  // short posts out of the same pipe, with a rope and floats between them
  v_rope(a, b, side) { const K = this.K, r = this.r; let p = null; for (let S0 = a + 1; S0 < b; S0 += 4.4) { const [x, z, m] = this.pos(S0, side, 0.45), l = R(r, -0.1, 0.1), H = R(r, 1.0, 1.2); this.key(S0); K.beam([x, m.y - 0.8, z], [x + l, m.y - 0.25 + H, z + l], 0.17, { round: 7, col: pick(r, [M.DARK[1], hex(0x8a8676), hex(0x5c4c3a)]), surf: [0.6, 0, 0, 0] }); const T = [x + l, m.y - 0.32 + H, z + l]; if (p) { M.floatline(K, r, p, T, { sag: R(r, 0.12, 0.26), n: 6 }); M.floatline(K, r, [p[0], p[1] - 0.46, p[2]], [T[0], T[1] - 0.46, T[2]], { sag: 0.1, n: 3 }); } p = T; } this.rowOf(a, b, side, 5, 0.7, ['kFlat', 'kNetB', 'kSlab'], { sc: [0.4, 0.6], dy: -0.05 }); }
  // plates lying flat and half under the sand, off the road and across it
  crust(a, b, per100 = 9, lo = 1.5, hi = 34, sides = [1, -1]) { this.strew(a, b, ['kFlat', 'kFlat', 'kSlab'], per100, lo, hi, { sides, sc: [0.6, 1.5] }); }
  // litter on the shoulders: bottles nobody counts any more
  litter(a, b, k = 1) { this.strew(a, b, ['kLit'], 26 * k, -4.4, 12, { sc: [0.8, 1.4], pow: 1 }); }

  // ---- on the road -------------------------------------------------------------------------
  // bare places: the skin itself, where the wind took the sand off it. list: [place, metres to the left, half length, half width]
  patches(list) {
    const T = this.t, r = this.r, N = 16, J = 3, P = [], C = [], U = [], O = [], I = []; for (const [S0, lat, a, b] of list) { const n = P.length / 3, tone = mixc([1, 1, 1], pick(r, FADE), 0.25), k = R(r, 0.9, 1.12), sd = r() * 60, put = (u, v, al) => { const m = this.f(S0 + u), l = clamp(lat + v, -this.wd + 0.4, this.wd - 0.4); P.push(m.x + m.nx * l, m.y + 0.025, m.z + m.nz * l); O.push(0, 1, 0); C.push(tone[0] * k, tone[1] * k, tone[2] * k, al); U.push((S0 + u) / M.TILE, l / M.TILE); }; put(0, 0, 1); for (let j = 1; j <= J; j++) for (let i = 0; i < N; i++) { const t = i / N * TAU, e = 0.75 + 0.6 * fbm(Math.cos(t) * 1.6 + sd, Math.sin(t) * 1.6, 2), q = j / J; put(Math.cos(t) * a * e * q, Math.sin(t) * b * e * q, j === J ? 0 : j === 2 ? 0.72 : 1); } for (let i = 0; i < N; i++) { const i1 = (i + 1) % N, at = (j, q) => n + 1 + (j - 1) * N + q; I.push(n, at(1, i), at(1, i1)); for (let j = 1; j < J; j++) I.push(at(j, i), at(j + 1, i), at(j, i1), at(j, i1), at(j + 1, i), at(j + 1, i1)); } }
    if (!I.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(O, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const map = this.K.mats.crust.map, m = new THREE.MeshStandardMaterial({ color: new THREE.Color(1.18, 1.15, 1.08), map, bumpMap: map, bumpScale: 1, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.onBeforeCompile = (sh) => { sh.uniforms.tGrime = shared.grime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvP=(modelMatrix*vec4(transformed,1.)).xz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform sampler2D tGrime;').replace('#include <color_fragment>', `float edge=vColor.a; vec4 nz=texture2D(tGrime,vP*.055), nf=texture2D(tGrime,vP*.31); diffuseColor.rgb*=vColor.rgb*(.80+.32*nz.a); diffuseColor.a=smoothstep(.42,.62,edge*1.15-(nz.a*.62+nf.r*.34)*.75+.10)*.96;`); }; m.customProgramCacheKey = () => 'patch';
    const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.renderOrder = 1; this.dr.scene.add(me); T.disposables.push(g, m);
  }
  wear(a, b, per100) { const r = this.r, L = []; for (let S0 = a; S0 < b; S0 += 220) { L.length = 0; const e = Math.min(b, S0 + 220); for (let i = 0, n = Math.round((e - S0) / 100 * per100); i < n; i++) L.push([R(r, S0, e), R(r, -1, 1) * (this.wd - 2), R(r, 4, 13), R(r, 1.4, 4.6)]); this.patches(L); } }

  // ---- the hem -----------------------------------------------------------------------------
  // where the ground meets the water, metres past the corridor; 0 if it never does
  shore(S0, side) { if (this.f(S0).y < this.SEA + 0.7) return 0; let a = 0.5; for (let dd = 0.5; dd < 150; dd += dd < 30 ? 1 : 3) { const [x, z] = this.pos(S0, side, dd); if (this.ground(x, z) < this.SEA + 0.25) { for (let k = 0; k < 4; k++) { const c = (a + dd) / 2, [u, v] = this.pos(S0, side, c); if (this.ground(u, v) < this.SEA + 0.25) dd = c; else a = c; } return dd; } a = dd; } return 0; }
  hem() {
    const K = this.K, r = this.r, st = 4, NW = 6, mat = M.afloat(Object.assign(K.mats.crust.clone(), { onBeforeCompile: K.mats.crust.onBeforeCompile, customProgramCacheKey: K.mats.crust.customProgramCacheKey }), { attr: 'aK' }), foam = [], T = this.t; T.disposables.push(mat);
    for (const side of [1, -1]) {
      let P = [], C = [], U = [], A = [], I = [], prev = -1, from = 0; const flush = () => { if (I.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); g.computeVertexNormals(); const me = new THREE.Mesh(g, mat); me.receiveShadow = true; me.userData.hem = 1; this.dr.scene.add(me); T.disposables.push(g); } P = []; C = []; U = []; A = []; I = []; prev = -1; };
      for (let S0 = 0; S0 <= this.L; S0 += st) {
        if (S0 - from > 220) { const keep = prev; flush(); from = S0; if (keep >= 0) S0 -= st; } const e = this.shore(S0, side), i = clamp(Math.round(this.s(S0) / T.ds), 0, T.N - 1); if (e) { const [x, z] = this.pos(S0, side, e); foam.push([side, S0, x, z, e]); } else foam.push(null);
        const curv = this.f(S0).curv * side; if (!e || this.G.isle[i] > 0.3 || this.G.lag[i] > 0.35 || curv * (this.wd + e + 9) > 0.8) { prev = -1; continue; }
        const n = P.length / 3, w = (4 + 11 * fbm(S0 / 23 + side * 9, 4, 2)) * (e < 6 ? 0.8 : 1), tone = mixc([1, 1, 1], pick(r, FADE), 0.12);
        for (let j = 0; j <= NW; j++) { const u = j / NW, out = -2.6 + (w + 2.6) * u + (j === NW ? 3.2 * (fbm(S0 / 5, side * 3 + 1, 2) - 0.45) : 0), [x, z] = this.pos(S0, side, e + out), h = this.ground(x, z), y = j === 0 ? h - 0.12 : j === 1 ? Math.max(h + 0.07, this.SEA + 0.1) : this.SEA + 0.24 - 0.42 * u * u + 0.16 * (fbm(S0 / 3.1 + j * 7, j * 1.9 + side, 2) - 0.45); P.push(x, y, z); const k = (0.92 + 0.2 * fbm(S0 / 9, j + side * 5, 2)) * (1 - 0.42 * u * u); C.push(tone[0] * k, tone[1] * k, tone[2] * k); U.push(S0 / M.TILE, (e + out) / M.TILE); A.push(j < 2 ? 0 : sst(0, 0.55, u)); }
        if (prev >= 0) { const v = (i) => [P[i * 3], P[i * 3 + 2]], [o0, o1, o2] = [v(prev), v(n), v(prev + 1)], up = (o1[1] - o0[1]) * (o2[0] - o0[0]) - (o1[0] - o0[0]) * (o2[1] - o0[1]) > 0; for (let j = 0; j < NW; j++) { const a = prev + j, b = n + j; if (up) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b); } } prev = n;
        if (r() < 0.36) { const o = w + R(r, -3, 14); if (e + o > 3) this.one(pick(r, ['sBuoy', 'sBall', 'sDrum', 'sSlab', 'sSlab', 'sBall']), S0, side, e + o, { y: this.SEA + 0.02, sc: R(r, 0.8, 1.3) }); }
      } flush();
    }
    this.foam(foam);
  }
  // where sand meets sea without a hem: the swell runs in and drains out
  foam(L) {
    const P = [], A = [], I = []; let p = -1; const y = this.SEA + 0.07; for (const f of L) { if (!f) { p = -1; continue; } const [side, S0, , , e] = f, n = P.length / 3; for (const [k, o] of [[0, -0.5], [0.5, 7], [1, 17]]) { const [x, z] = this.pos(S0, side, e + o); P.push(x, y, z); A.push(k, S0 / 9); } if (p >= 0 && L.prev === side) for (const k of [0, 1]) I.push(p + k, n + k, p + k + 1, p + k + 1, n + k, n + k + 1); p = n; L.prev = side; }
    const g = new THREE.BufferGeometry(), N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I);
    const m = new THREE.MeshStandardMaterial({ color: 0xdfe6e0, roughness: 1, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uTime = shared.time; sh.uniforms.tGrime = shared.grime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aF; varying vec2 vF; varying vec3 vSW;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvF=aF; vSW=(modelMatrix*vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vF; varying vec3 vSW; uniform float uTime; uniform sampler2D tGrime;').replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 p=vSW.xz; float n=texture2D(tGrime,p*.06+vec2(uTime*.004,0.)).a, k=texture2D(tGrime,p*.17-vec2(0.,uTime*.009)).r, b=texture2D(tGrime,p*.011).a, w=.5+.5*sin(uTime*.7+b*9.+vF.y*.3);
          float reach=.14+.26*w; float a=smoothstep(reach+.16,reach-.10,vF.x+(n-.5)*.5)*(.30+.5*k)+smoothstep(.05,.0,abs(vF.x-reach-.10+(n-.5)*.3))*.45; diffuseColor.a=clamp(a,0.,1.)*smoothstep(1.,.7,vF.x)*.85; }`); };
    const me = new THREE.Mesh(g, m); me.renderOrder = 2; me.receiveShadow = true; me.frustumCulled = false; this.dr.scene.add(me); this.t.disposables.push(g, m);
  }

  // ---- water ---------------------------------------------------------------------------------
  sea() {
    const t = this.t, dr = this.dr, c = new THREE.Color(dr.look.water), hor = new THREE.Color(0x5f8f92), lay = (g, m, x, y, z) => { const w = new THREE.Mesh(g, m); w.position.set(x, y, z); w.receiveShadow = true; w.layers.enable(1); dr.scene.add(w); t.disposables.push(g, m); return w; };
    lay(new THREE.CircleGeometry(t.center.r + t.def.fogDist * 2, 48).rotateX(-Q), waterMaterial(c.clone().multiplyScalar(0.5), { horizon: hor }), t.center.x, this.SEA, t.center.z); dr.horizon(hor);
    // the lagoon: shut in, knee deep, and still. A sheet along the road, over the place where the ground is just under water
    const P = [], N = [], I = []; for (let S0 = this.m.lagoonA - 60, n = 0; S0 <= this.m.lagoonB + 60; S0 += 12, n++) { for (const l of [214, 0, -214]) { const m = this.f(S0); P.push(m.x + m.nx * l, 0, m.z + m.nz * l); N.push(0, 1, 0); } if (n) for (const k of [0, 1]) { const a = (n - 1) * 3 + k, b = n * 3 + k; I.push(a, a + 1, b, a + 1, b + 1, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const m = waterMaterial(new THREE.Color(0x7fb0a4), { rough: 0.05 }); m.opacity = 0.62; m.side = THREE.DoubleSide; lay(g, m, 0, this.SEA + 0.1, 0);
  }
}
// places, frames, claims, boards: the same as in the wood
for (const k of ['s', 'f', 'pos', 'key', 'ground', 'over', 'at', 'claim', 'box', 'inst', 'stick', 'free', 'sign', 'narrow']) Skin.prototype[k] = Wood.prototype[k];
