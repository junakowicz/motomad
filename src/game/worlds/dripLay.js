import * as THREE from 'three';
import { shared } from '../materials.js';
import { mulberry } from '../districts.js';
import { vergeY, fbm } from '../terrain.js';
import { Wood, pick } from './sporeWood.js';
import * as M from './sporeKit.js';
import * as P from './dripKit.js';
import * as X from './dripProps.js';

// ---------------------------------------------------------------------------
// Works: what the zones of THE DRIP (dripZones.js) are laid out with. Metres
// from the MOTHERCAP end and sides seen from there (1 left, -1 right), so the
// place is the same place whichever way it is ridden. The plain means of
// placing things are those of SPOREWOOD (sporeWood.js), from which the road
// comes; new here are strips of ground that follow the road, dunes, the hill
// of the pour, loose pellets on the road and pellets in the air.
// ---------------------------------------------------------------------------
const { clamp, sst, mix, R, TAU, HUE, mixc } = P;
const BORROW = ['s', 'f', 'pos', 'key', 'ground', 'over', 'at', 'claim', 'box', 'big', 'inst', 'stick', 'free', 'cover', 'line', 'ok', 'sign', 'shaft', 'narrow'];

export class Works {
  constructor(dr) {
    this.dr = dr; this.K = P.ready(dr.k); this.F = dr.f; this.t = dr.t; this.g = dr.g; this.L = dr.t.length; this.wd = dr.t.wallDist; this.hw = dr.t.halfWidth;
    this.rev = dr.t.plan.find((d) => d.kind === 'rags').a > this.L / 2; this.dir = this.rev ? -1 : 1; this.r = mulberry(77); this.feet = []; this.caps = []; this.shaftList = [];
    this.K.mats.myco = M.mycoMat(); this.m = Object.fromEntries(Object.entries(this.t.def.marks).map(([k, v]) => [k, v * this.L]));
    const { az, el } = dr.look.sky, a = az * Math.PI / 180, e = el * Math.PI / 180; this.sun = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    dr.billboards = () => {}; this.species();
    { const k = this.m, bare = [[k.beads - 30, k.pour + 20], [k.cutA - 10, k.curtB + 30], [k.lakeA - 20, k.lakeB + 20], [k.hallA - 10, k.hallB + 10], [k.snowgate + 160, this.L]], green = dr.greenery, add = this.F.add; dr.greenery = () => { this.F.add = function (type, s, ...a) { const S0 = W.rev ? W.L - s : s; if (!bare.some(([p, q]) => S0 > p && S0 < q)) add.call(this, type, s, ...a); }; green.call(dr); delete this.F.add; }; const W = this; } // nothing grows in plastic
    // the roofs of this road: no scenery, disasters or helicopters under them, and they echo; it is dim there, not dark, and the lamp comes on
    const t = this.t, k = this.m, L = this.L, R2 = [[k.curtA + 24, k.curtB - 24, 0.30], [k.hallA, k.hallB, 0.40]].map(([p, q, d]) => (this.rev ? [L - q, L - p, d] : [p, q, d])), amt = (s, [p, q]) => clamp((Math.min(s - p, q - s) + 6) / 26, 0, 1); let dark = 0.3;
    t.isInTunnel = (s) => R2.some(([p, q]) => s > p && s < q); t.tunnelAt = (s) => { let v = 0; for (const b of R2) { const u = amt(s, b); if (u > v) { v = u; dark = b[2]; } } return v * 0.8; };
    const h = new THREE.SpotLight(0xffe9c4, 0, 130, 0.5, 0.85, 1.35); dr.scene.add(h, h.target); t.setLightDim = (d) => { const w = t.world; if (!w) return; w.head = h; w.dim = d * dark; };
  }
  // the zones in turn, each with its own dice, then what lies over all of them
  plant(lay, kinds) { const m = [0, ...kinds.slice(1).map((k) => this.m[k]), this.L]; kinds.forEach((k, i) => { this.r = mulberry(1000 + i * 77); lay[k](this, m[i], m[i + 1]); }); this.r = mulberry(4242); this.litter(); this.air(); }
  lim(S0, side) { const q = this.t.samples[Math.round(clamp(this.s(S0) / this.t.ds, 0, this.t.N - 1))]; return Math.min(this.wd, (side * this.dir > 0 ? q.wallL : q.wallR) ?? this.wd); } // how far out a rider gets there

  // ---- ground --------------------------------------------------------------------
  // a sheet along the road from a to b. ds: metres from the middle; y(S, d, x, z, m) its height; make: bead or sheet
  strip(a, b, side, ds, y, { step = 4, make = P.bead, o = {}, wob = null } = {}) {
    const len = Math.max(step, Math.round(54 / step) * step); for (let S0 = a; S0 < b - 0.01; S0 += len) { const S1 = Math.min(b, S0 + len), n = Math.max(1, Math.round((S1 - S0) / step)); this.key((S0 + S1) / 2); const ms = Array.from({ length: n + 1 }, (_, i) => this.f(S0 + (S1 - S0) * i / n)), at = (i) => S0 + (S1 - S0) * i / n;
      make(this.K, n, ds.length - 1, (i, j) => { const m = ms[i], d = ds[j] + (wob ? wob(at(i), j) : 0), x = m.x + m.nx * d * side, z = m.z + m.nz * d * side; return [x, y(at(i), d, x, z, m, j), z]; }, { ...o, ...(typeof o.col === 'function' ? { col: (i, j) => o.col(at(i), j) } : {}), ...(o.uv ? { uv: (i, j) => o.uv(at(i), ds[j]) } : {}), ...(typeof o.surf === 'function' ? { surf: (i, j) => o.surf(at(i), j) } : {}), flip: side < 0 }); }
  }
  // height of the pellet dunes: long backs across the wind, steep on one side; e: metres behind the fence line
  dune(x, z, e, amp = 1) { const W = [0.86, 0.51], n = fbm(x / 70 + 3, z / 70, 3), u = (x * W[0] + z * W[1]) / 46 + n * 2.4, f = u - Math.floor(u), back = f < 0.72 ? sst(0, 0.72, f) : 1 - sst(0.72, 1, f), low = 0.35 + 0.9 * fbm(x / 120, z / 120 + 9, 2); return amp * (0.45 * sst(0.1, 3.5, e) * (0.5 + n) + sst(1.5, 30, e) * back * 7.5 * low + sst(20, 70, e) * 2.2 * n); }
  duneY(S0, side, dd, amp = 1) { const [x, z] = this.pos(S0, side, dd); return this.ground(x, z) + 0.35 * sst(0.4, 5, dd) + this.dune(x, z, dd, amp); }

  // ---- the hill that ran -----------------------------------------------------------
  // milk over a slope: three domes in one, stepped, with tongues down them. lat < 0 is right of the road
  hill(x, z, q) {
    if (!this.domes) { const k = this.m, c = (S0, lat, rad, h) => { const m = this.f(S0); return [m.x + m.nx * lat, m.z + m.nz * lat, rad, h, m.y]; }; this.domes = [c(k.cutB + 56, -80, 150, 50), c((k.curtA + k.curtB) / 2 + 46, -78, 190, 38), c((k.cutA + k.cutB) / 2 - 8, 52, 74, 24)]; }
    let h = 0, u = 0, v = 0; for (let i = 0; i < 3; i++) { const [cx, cz, rad, H] = this.domes[i], dx = x - cx, dz = z - cz, a = Math.atan2(dz, dx), n = 1 + 0.13 * Math.sin(a * 5 + i * 2) + 0.07 * Math.sin(a * 11 + i) + 0.05 * Math.sin(a * 23), t = Math.hypot(dx, dz) / (rad * n); if (t >= 1) continue; const e = H * Math.pow(1 - Math.pow(t, 2.1), 0.85); if (e > h) { h = e; u = a * rad * 0.6; v = t * rad; } }
    if (h <= 0) return [0, 0, 0]; const w = 4.6 + 1.6 * fbm(x / 50, z / 50, 2), f = h / w, st = (Math.floor(f) + sst(0.02, 0.42, f - Math.floor(f))) * w; h = mix(h, st, 0.62) + (fbm(x / 9, z / 9, 2) - 0.5) * 1.6;
    if (q) { const S0 = this.rev ? this.L - q.i * this.t.ds : q.i * this.t.ds, side = q.side * this.dir; if (side > 0) h *= 1 - sst(this.m.cutB - 70, this.m.cutB + 6, S0); h *= sst(this.m.pour - 30, this.m.pour + 60, S0) * (1 - sst(this.m.curtB + 22, this.m.curtB + 78, S0)); }
    return [Math.max(0, h), u, v];
  }

  // ---- loose pellets on the road and its verge ----------------------------------------
  // how thick they lie, by the metre: the road tells how far it still is to the tower
  thick(S0) { const m = this.m, P0 = [[0, 0.02], [180, 0.06], [m.beads - 260, 0.16], [m.beads + 60, 0.44], [m.pour - 60, 0.56], [m.pour + 90, 0.30], [m.cutB, 0.2], [m.curtB, 0.26], [m.samples + 80, 0.34], [m.extruder, 0.36], [m.hallA, 0.24], [m.hallB, 0.30], [m.breath + 120, 0.16], [m.snowgate, 0.30], [m.works - 120, 0.62], [this.L, 0.8]]; let i = 1; while (i < P0.length - 1 && P0[i][0] < S0) i++; const [a, b] = [P0[i - 1], P0[i]]; return mix(a[1], b[1], clamp((S0 - a[0]) / (b[0] - a[0]), 0, 1)); }
  litter() {
    const t = this.t, hw = this.hw, wd = this.wd, X = [hw * 0.5, hw - 0.7, hw + 0.15, hw + 0.7, hw + 1.6, hw + 3, hw + 4.8].filter((v) => v < wd - 0.1), rim = 0.6, lat = [...X.map((v) => -v).reverse(), 0, ...X], wind = [Math.sin(1.9) * 0.9, Math.cos(1.9)], mat = P.litterMat(wind); t.disposables.push(mat); const W = lat.length, CH = Math.round(240 / t.ds);
    for (let c0 = 0; c0 < t.N - 1; c0 += CH) { const c1 = Math.min(c0 + CH, t.N - 1), p = [], n = [], u = [], c = [], a = [], I = [];
      for (let i = c0; i <= c1; i++) { const s = t.samples[i], S0 = this.rev ? this.L - i * t.ds : i * t.ds, k = this.thick(S0), sa = t.samples[Math.max(0, i - 1)], sb = t.samples[Math.min(t.N - 1, i + 1)], sl = (sb.y - sa.y) / (2 * t.ds), il = 1 / Math.hypot(1, sl);
        lat.forEach((l) => { const x = l / hw, y = Math.abs(l) <= hw - 0.6 ? s.y + 0.02 - 0.05 * x * x : vergeY(t, i * t.ds, l), end = Math.abs(l) > X.at(-1) - 0.1 ? rim + 0.4 * sst(0.3, 0.5, k) : 1; p.push(s.x + s.nx * l, y + 0.018, s.z + s.nz * l); n.push(-sl * s.tx * il, il, -sl * s.tz * il); u.push(l * this.dir, S0); c.push(...P.PELLET); a.push(0, k * end, 0, 0); });
        if (i > c0) for (let q = 0; q < W - 1; q++) { const o = (i - c0) * W + q, b = o - W; I.push(b, o, b + 1, b + 1, o, o + 1); } }
      const g = new THREE.BufferGeometry(); for (const [k, v, q] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3], ['aSurf', a, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, q)); g.setIndex(I); const me = new THREE.Mesh(g, mat); me.receiveShadow = true; me.renderOrder = 1; this.dr.scene.add(me); t.disposables.push(g); }
  }

  // ---- in the air ------------------------------------------------------------------------
  // pellets that come down with the wind round the lens, slants of light, and what streams from a tower
  air() {
    const scene = this.dr.scene, sun = new THREE.Color(this.dr.look.sun), keep = (g, m, o, ord) => { o.frustumCulled = false; o.renderOrder = ord; scene.add(o); this.t.disposables.push(g, m); }, add = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
    const Q = [], N = [], A = [], d = this.sun, U = new THREE.Vector3(0, 1, 0).cross(d).normalize(), V = d.clone().cross(U);
    for (const [x, y, z, rad, y0, k] of this.shaftList) { const l = (y - y0) / d.y, n = 10, pt = (i, t) => { const a = i / n * TAU, q = rad * (1 + 0.12 * Math.sin(i * 2.7 + x)) * (0.85 + t * 0.2), e = U.clone().multiplyScalar(Math.cos(a)).addScaledVector(V, Math.sin(a) * 1.5); return [[x - d.x * l * t + e.x * q, y - d.y * l * t + e.y * q, z - d.z * l * t + e.z * q], [e.x, e.y, e.z], [t, k, x * 0.1 + z * 0.07]]; };
      for (let i = 0; i < n; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const q = pt(i + a, b); Q.push(...q[0]); N.push(...q[1]); A.push(...q[2]); } }
    if (Q.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(A, 3));
      const m = new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, blendDst: THREE.OneFactor, uniforms: { uT: shared.time, uC: { value: sun } }, vertexShader: 'attribute vec3 aT; varying vec3 vT; varying float vE; varying vec3 vP; void main(){ vT=aT; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vec3 v=normalize(cameraPosition-w.xyz); float d=distance(cameraPosition,w.xyz); vE=pow(min(1.,abs(dot(v,normal))),1.6)*smoothstep(190.,60.,d)*smoothstep(4.,20.,d); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'uniform float uT; uniform vec3 uC; varying vec3 vT; varying float vE; varying vec3 vP; void main(){ float n=.72+.28*sin(vP.x*.9+vP.z*.7+uT*.35)*sin(vP.y*.6-uT*.22+vT.z); float a=vE*n*smoothstep(0.,.3,vT.x)*smoothstep(1.,.5,vT.x)*vT.y; gl_FragColor=vec4(uC*a*.16,0.); }' }); keep(g, m, new THREE.Mesh(g, m), 5); }
    // a box of pellets that follows the lens: how many is a matter of where you are
    const n = Math.round(3600 * this.dr.density), p = new Float32Array(n * 3), r = this.r; for (let i = 0; i < p.length; i++) p[i] = r(); const g = new THREE.BufferGeometry(), uK = { value: 0.2 }; g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.ShaderMaterial({ ...add, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uT: shared.time, uC: { value: sun.clone().lerp(new THREE.Color(1, 1, 1), 0.35) }, uK, uS: { value: d } },
      vertexShader: `uniform float uT,uK; uniform vec3 uS; varying float vA; varying float vB; void main(){ vec3 b=vec3(52.,20.,52.); float sp=.75+.6*fract(position.x*19.); vec3 w=position*b+vec3(uT*2.1*sp+sin(uT*.7+position.y*30.)*.5,-uT*1.15*sp,-uT*.75*sp+cos(uT*.6+position.x*40.)*.5); vec3 c=cameraPosition; w=mod(w-c+b*.5,b)-b*.5+c; vec3 e=w-c; float d=length(e); vA=smoothstep(26.,13.,d)*smoothstep(1.6,4.5,d)*step(fract(position.z*13.7),uK); vB=1.7+.9*pow(max(0.,dot(e/d,uS)),6.);
        vec4 q=viewMatrix*vec4(w,1.); gl_Position=vA<.004?vec4(2.,2.,2.,1.):projectionMatrix*q; gl_PointSize=clamp((2.0+1.8*fract(position.x*31.))*projectionMatrix[1][1]*8./-q.z,1.7,7.); }`,
      fragmentShader: 'uniform vec3 uC; varying float vA,vB; void main(){ vec2 q=gl_PointCoord-.5; float d=length(q), a=vA*smoothstep(.5,.34,d)*.72; gl_FragColor=vec4(uC*vB*(1.05-.7*(q.y+.5))*a,a); }' }); keep(g, m, new THREE.Points(g, m), 6);
    const amt = (S0) => { const k = this.m; return S0 < k.beads ? 0.16 + 0.2 * S0 / k.beads : S0 < k.pour ? 0.45 : S0 < k.samples ? 0.24 : S0 < k.extruder ? 0.4 : S0 < k.hallB ? 0.2 : S0 < k.snowgate ? 0.28 : mix(0.45, 1.0, clamp((S0 - k.snowgate) / (k.works - k.snowgate), 0, 1)); };
    let was = null; P.go.value = 0;
    (this.dr.movers ||= []).push((t, s, cam, dt) => { const S0 = this.rev ? this.L - s : s; if (dt > 0) { const v = was == null ? 0 : Math.abs(s - was) / dt; was = s; if (v < 140) P.go.value += (clamp((v - 10) / 30, 0, 1) - P.go.value) * Math.min(1, dt * 4); } uK.value += (amt(S0) - uK.value) * Math.min(1, (dt || 0.016) * 1.5); if (!this.shy && this.t.world) { this.shy = true; for (const o of this.t.world.kit.group.children) if (o.material === this.K.mats.film) o.castShadow = false; } });
  }
  // the fall itself: a leaning veil from a height, streaming down the wind. wide: across at the foot
  veil(x, y, z, y0, { top = 5, wide = 34, blow = [30, -10], k = 1 } = {}) { this.dr.scene.add(veil(this.t.disposables, x, y, z, y0, { top, wide, blow, k, sun: new THREE.Color(this.dr.look.sun) })); }

  // ---- the kinds that are planted by the hundred -----------------------------------------
  species() {
    const F = this.F, poly = this.K.mats.poly, myco = this.K.mats.myco, film = this.K.mats.film, bead = this.K.mats.bead, add = (name, range, parts, cast = true) => { F.types[name] = { parts: parts.map(([geo, mat]) => ({ geo, mat, cast: cast && mat !== film, tint: true })), range }; for (const [geo] of parts) F.disp.push(geo); }, bk = (fn, seed, mat) => P.bake(fn, mulberry(seed), mat), mb = (fn, seed) => M.bake(fn, mulberry(seed)), O = { lean: [0.6, -0.5], tilt: 0.05 };
    // the wood, for its edge
    add('fVeil', 620, [[mb((K, r) => M.veilcap(K, r, { R: 12, H: 17, lod: 2, tears: 1, ...O }), 3), myco]]); add('fPar', 620, [[mb((K, r) => M.parasol(K, r, { R: 9, H: 21, lod: 2, ...O }), 4), myco]]); add('hVeil', 700, [[mb((K, r) => M.veilcap(K, r, { R: 12, H: 17, lod: 4, tears: 0, ...O }), 3), myco]], false); add('hPar', 700, [[mb((K, r) => M.parasol(K, r, { R: 9, H: 21, lod: 4, ...O }), 4), myco]], false);
    add('dBun', 170, [[mb((K, r) => { M.bun(K, r, { R: 1.7, H: 2.0, lod: 2 }); K.at(2.1, 0, 0.9, 1, () => M.bun(K, r, { R: 0.9, H: 1.0, lod: 4 })); }, 21), myco]]); add('dVeil', 170, [[mb((K, r) => { M.veilcap(K, r, { R: 2.0, H: 2.9, lod: 2 }); K.at(-1.9, 0, 0.7, 2, () => M.veilcap(K, r, { R: 1.1, H: 1.7, lod: 4 })); }, 22), myco]]);
    add('sKind', 85, [[mb((K, r) => { for (let i = 0; i < 5; i++) { const a = i * 2.4 + r(), q = 0.75 * Math.sqrt((i + 0.3) / 5); K.at(Math.cos(a) * q, 0, Math.sin(a) * q, r() * 6, () => M.mettacap(K, r, { R: 0.21 * R(r, 0.6, 1.25), lod: i ? 5 : 4 })); } }, 31), myco]], false);
    for (const [k, w] of [['shelfA', 2.2], ['shelfB', 1.6]]) add(k, 190, [[mb((K, r) => M.shelves(K, r, { w, h: 2.6, n: 6, R: 0.7, lod: 2, hue: w > 2 ? 0.2 : 0.8 }), 37 + w), myco]]);
    // a dead tree with what the wind brought it
    for (const [k, sd] of [['bagTreeA', 51], ['bagTreeB', 57]]) add(k, 320, [[bk((K, r) => X.bagTree(K, r, false), sd), poly], [bk((K, r) => X.bagTree(K, r, true), sd, 'film'), film]]);
    // small things: a heap, a snagged sheet, broken plate, a set drip that lies about, pipe ends
    for (const [k, w, h, sd] of [['heapS', 1.1, 0.34, 61], ['heapM', 2.4, 0.8, 62]]) add(k, w > 2 ? 240 : 130, [[bk((K, r) => { P.heap(K, r, { w, h, d: w * 0.8, n: 12, m: 4 }); P.heap(K, r, { x: w * 0.9, z: w * 0.3, w: w * 0.5, h: h * 0.5, n: 9, m: 3 }); }, sd, 'bead'), bead]], w > 2);
    add('scrap', 120, [[bk((K, r) => { for (let i = 0; i < 3; i++) P.rag(K, r, [R(r, -1, 1), 0.5 + r() * 0.5, R(r, -1, 1)], [R(r, -1, 1), 0.25, R(r, -1, 1)], 0.5, { nu: 4, nv: 3, blow: 1.4 }); }, 63, 'film'), film]], false);
    add('plate', 260, [[bk((K, r) => { for (let k = 0; k < 3; k++) { const n = 5 + (r() * 3 | 0), w = R(r, 0.8, 2.6), t = R(r, 0.16, 0.34), sd = r() * 9, rx = R(r, -0.42, 0.42), rz = R(r, -0.42, 0.42); K.at(R(r, -1.6, 1.6), R(r, -0.1, 0.5), R(r, -1.4, 1.4), r() * 6, () => { const e = (i) => w * (0.75 + 0.35 * Math.sin(i * 2.3 + sd)); P.sheet(K, n, 3, (i, j) => { const a = i / n * TAU, q = [0.001, 1, 0.97, 0.001][j]; return [Math.cos(a) * e(i % n) * q, [t, t, 0, 0][j], Math.sin(a) * e(i % n) * q]; }, { wrap: true, hard: true, flip: true, col: (i, j) => (j && j < 3 ? mixc(HUE.milk, HUE.amber, 0.38) : HUE.milk), uv: (i, j) => [i, j * 0.4], surf: [P.SHELL, 0.02, 0.35, 0.25] }); }, rx, rz); } }, 64), poly]]);
    add('blob', 200, [[bk((K, r) => { for (let k = 0; k < 4; k++) { const w = R(r, 0.4, 1.2), sd = r() * 9; K.at(R(r, -1.2, 1.2), -0.08, R(r, -1, 1), r() * 6, () => P.sheet(K, 10, 4, (i, j) => { const a = i / 10 * TAU, t = 1 - j / 4; return [Math.cos(a) * w * t * (1 + 0.2 * Math.sin(a * 3 + sd)), w * 0.42 * Math.sqrt(1 - t * t), Math.sin(a) * w * t * 0.8]; }, { wrap: true, flip: true, col: P.HONEY(r()), uv: (i, j) => [i * 0.4, j * 0.3], surf: [P.FLOW, 0.04, 0.6, 0.15] })); } }, 65), poly]]);
    add('stalk', 260, [[bk((K, r) => { for (let k = 0; k < 4; k++) P.drip(K, r, R(r, -1, 1), R(r, 0.9, 3.4), -0.2, R(r, -0.8, 0.8), R(r, 0.16, 0.34), { reach: true, n: 7, m: 5, amber: r() * 0.8 }); }, 66), poly]]);
  }
}
for (const k of BORROW) Works.prototype[k] = Wood.prototype[k];
// used by the town as well: the same fall seen from below
export function veil(disp, x, y, z, y0, { top = 5, wide = 34, blow = [30, -10], k = 1, sun = new THREE.Color(1, 0.9, 0.72) } = {}) {
  const n = 28, m = 10, p = [], u = [], I = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const v = j / m, a = i / n * TAU, w = top + (wide - top) * Math.pow(v, 0.8), q = v * v; p.push(x + Math.cos(a) * w + blow[0] * q, y + (y0 - y) * v, z + Math.sin(a) * w + blow[1] * q); u.push(i / n, v); if (i && j) { const o = j * (n + 1) + i, b = o - n - 1; I.push(b - 1, o - 1, b, b, o - 1, o); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(I); g.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uT: shared.time, uC: { value: sun }, uK: { value: k } },
    vertexShader: 'varying vec2 vU; varying float vF,vD; varying vec3 vP; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vec3 e=cameraPosition-w.xyz; vD=length(e); vec3 n=normal; vF=abs(dot(normalize(e.xz),normalize(n.xz+vec2(1e-4)))); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uT,uK; uniform vec3 uC; varying vec2 vU; varying float vF,vD; varying vec3 vP; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float y=vU.y, U=vU.x*38.; float a=n(vec2(U+n(vec2(U*.3,y*3.-uT*.1))*2.,y*9.-uT*.55)), b=n(vec2(U*3.7,y*26.-uT*1.5)), c=n(vec2(mod(U,38.)*.4,y*2.-uT*.12)); float s=smoothstep(.35,.85,a*.55+b*.3+c*.3); float o=s*max(vF,0.)*(1.-.72*y)*smoothstep(0.,.02,y)*smoothstep(1.,.82,y)*uK*.42*smoothstep(8.,45.,vD); if(o<.004) discard; gl_FragColor=vec4(uC*(.62+.35*s)*o,o); }` });
  const me = new THREE.Mesh(g, mat); me.renderOrder = 4; me.frustumCulled = false; disp.push(g, mat); return me;
}
export { pick, mulberry };
