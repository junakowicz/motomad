import * as THREE from 'three';
import { World } from '../world.js'; // its flames, and its shader patches
import { SurfaceBakery } from '../surfaces.js';
import { Sky } from '../sky.js';
import { getLook } from '../looks.js';
import { shared, installFog, restoreFog, grunge, skin, meetsShadows } from '../materials.js';
import { Terrain, fbm } from '../terrain.js';
import { Kit, S, COL, hex } from '../kit.js';
import * as B from '../structures.js';
import { mulberry, signTexture } from '../districts.js';
import { softDotTexture } from '../fx.js';
import { TOWNS } from '../towns.js';
import { buildFolk, poseFolk } from '../townsfolk.js';
import { cubes, afar } from '../voxel.js';
import { circle, box } from './floor.js';
import { now as lvl, sunTurn, sunLines } from '../detail.js';

// ---------------------------------------------------------------------------
// The place round the floor: sky and light of the town, a worn floor, a wall
// all round, what is left of the stands with people in it, floodlights, torn
// banners, and ruins behind. Static, merged per eighth of the ring, so what is
// behind the camera costs nothing.
//
// A boss file describes its own arena with a plain object (`arena`, see
// README.md); everything it leaves out is built here in a sober default.
// Frame of anything on the rim: x along the wall, y up, z into the arena.
// ---------------------------------------------------------------------------
const TAU = Math.PI * 2, Q = Math.PI / 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k], rr = (r, a, b) => a + (b - a) * r(), pick = (r, a) => a[Math.floor(r() * a.length)];
const RUST = { col: COL.rust, surf: S.rust }, STEEL = { col: COL.steel, surf: S.steel }, DARK = { col: COL.dark, surf: S.rust };

// A maker of things that move: the kit, with its grime stuck to the object.
export function maker(bakery, disposables) {
  const K = new Kit(bakery, null), local = (n, o) => skin(bakery.get(n, o), { vertexColors: true, side: THREE.DoubleSide }, { amt: 0.6, dust: 0.3, local: true });
  K.mats.kit = grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { attr: true, amt: 0.95, dust: 0.32, bump: 0.02, local: true, scale: 0.3 });
  K.mats.corr = local('corrugated', { relief: 0.09, metres: 3 }); K.mats.planks = local('planks', { relief: 0.05, metres: 2 }); K.mats.brick = local('brick', { relief: 0.06, metres: 2.4 }); K.mats.factory = local('factory', { relief: 0.5, metres: 13 });
  const make = (fn, r) => { const g = new THREE.Group(), n = disposables.length; K.key = 0; fn(K, r); K.build(g, disposables); const own = disposables.splice(n); for (const d of own) if (d.isBufferGeometry || !disposables.includes(d)) disposables.push(d); const q = g.children[0]; q.removeFromParent(); return q; };
  make.K = K; return make;
}

export class Place {
  constructor(scene, renderer, { quality = 2 } = {}, spec, floor, town, boss) {
    const C = TOWNS[spec.town || town] || TOWNS.ember, look = (this.look = getLook(spec.look || C.look)), night = !!(spec.night ?? C.night), wet = (this.wetness = spec.wet ?? C.wet ?? 0);
    Object.assign(this, { scene, q: quality, spec, f: floor, town, boss, disp: floor.disposables, solids: floor.solids, covers: [], night, fires: [], lamps: [], seats: [], cheer: 0, _cheer: 0, _v: new THREE.Vector3(), _q: new THREE.Quaternion() });
    let seed = 7; for (const ch of town) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0; this.r = mulberry(seed);
    const sun = spec.sun || C.sun; look.sky.az = sun[0]; look.sky.el = sun[1]; spec.air?.(look);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = lvl.rank > 1 ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap; renderer.toneMapping = THREE.NoToneMapping;
    const bk = (this.bakery = new SurfaceBakery(renderer, { size: quality > 0 ? lvl.bake : Math.min(512, lvl.bake) })), grime = bk.get('grime', { relief: 0.03, metres: 3 });
    shared.grime.value = grime.map; shared.keepAlpha.value = 0; shared.time.value = 0; shared.wet.value = wet; shared.dust.value.set(look.ground.soil).multiplyScalar(0.62);
    const sky = (this.sky = new Sky(renderer, look, { seed: 1 + (seed % 97) * 0.13, night })); this.exposure = look.exposure;
    installFog(sky.sunDir, sky.sunGlow, look.sky.haloP ?? 9); scene.background = null; scene.fog = new THREE.Fog(sky.fogColor.clone(), 60 * (spec.haze ?? 1), floor.def.fogDist); this.fog0 = sky.fogColor.clone();
    scene.environment = sky.env; scene.environmentIntensity = look.env; scene.add(sky.dome);
    const L = (this.sun = new THREE.DirectionalLight(look.sun, look.sunK)), ms = Math.min(quality > 1 ? 4096 : quality > 0 ? 2048 : 1024, sunLines()), R = (this.shR = quality > 1 ? Math.min(128, floor.reach + 12) : 78);
    L.castShadow = true; L.shadow.mapSize.set(ms, ms); Object.assign(L.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 760 }); L.shadow.bias = -0.0005; L.shadow.normalBias = quality > 1 ? 0.09 : 0.14; L.shadow.radius = 1.6; scene.add(L, L.target);
    this.head = null; if (night) { const h = (this.head = new THREE.SpotLight(0xffe9c4, 520, 130, 0.5, 0.85, 1.35)); scene.add(h, h.target); }

    this.K = new Kit(bk, null, { night }); this.make = maker(bk, this.disp);
    this.ground(bk, grime); this.outer(bk, grime);
    (spec.rim || Place.prototype.stands).call(this, this.K, this.r); this.gate(this.K, this.r);
    if (!spec.noLights) this.floods(this.K, this.r);
    if (spec.outside) spec.outside(this, this.K, this.r); else this.ruins(this.K, this.r);
    spec.things?.(this, this.K, this.r); this.litter(this.K, this.r);
    this.K.build(scene, this.disp); this.kit = this.K; this.kit.heap.texel = (R * 2 / ms) * 1.2; this.n = 0; this.gl = renderer; this.people(); this.cloths(); this.halos();
    if (this.fires.length) World.prototype.fires.call({ dress: { fire: this.fires }, fog0: this.fog0, scene, look, t: { disposables: this.disp } }, scene);
    this.update(new THREE.Vector3(), { x: 0, y: 0, z: 0 }, 0);
  }

  // ---- building --------------------------------------------------------------------------
  // work at a spot on the floor or outside it; the key keeps far apart things in far apart meshes
  at(x, z, ry, fn, y = 0) { this.K.key = this.cell(x, z); this.K.at(x, y, z, ry, () => fn(this.K, this.r)); }
  cell(x, z) { return `${Math.hypot(x, z) < this.f.reach - 14 ? 'in' : 'rim'}${Math.floor(((Math.atan2(x, z) + Math.PI) / TAU) * 7.999)}`; }
  // the same, and solid: size [w, d] for a box or a radius
  put(x, z, ry, size, h, fn, more) { this.at(x, z, ry, fn); const o = Array.isArray(size) ? box(x, z, size[0], size[1], ry, -1, h, more) : circle(x, z, size, -1, h, more); this.solids.push(o); return o; }
  // Cover: solid until somebody shoots or drives it to pieces. Its own mesh, and a heap that stays.
  cover(x, z, ry, size, h, hp, fn) {
    const m = this.make(fn, this.r), w = Array.isArray(size) ? size : [size * 2, size * 2]; m.position.set(x, 0, z); m.rotation.y = ry; this.scene.add(m);
    const heap = this.make((K, r) => B.rubble(K, r, w[0] * 1.15, w[1] * 1.15, 14, { big: Math.min(1, 0.35 + Math.min(w[0], w[1]) * 0.16), bars: 0.4 }), this.r); heap.position.copy(m.position); heap.rotation.y = ry; heap.visible = false; this.scene.add(heap);
    const o = Array.isArray(size) ? box(x, z, w[0], w[1], ry, -1, h, { cover: true, hp, hpMax: hp }) : circle(x, z, size, -1, h, { cover: true, hp, hpMax: hp }); o.mesh = m; o.heap = heap; o.h = h; this.solids.push(o); this.covers.push(o); return o;
  }
  // A ramp up along +z of its own frame, from nothing to h, then a drop. You can only climb it from the low end.
  ramp(x, z, ry, w, len, h, fn) {
    const o = box(x, z, w, len, ry, -1, h, { ramp: true }), k = h / len; o.top = (px, pz) => clamp(((px - x) * o.s + (pz - z) * o.c + len / 2) * k, 0, h) + this.f.base(px, pz); this.solids.push(o); this.f.ramps.push(o);
    this.at(x, z, ry, (K, r) => (fn || rampLook)(K, r, w, len, h)); return o;
  }
  reset() { for (const o of this.covers) { o.on = true; o.hp = o.hpMax; o.y1 = o.h; o.mesh.visible = true; o.heap.visible = false; } }

  // ---- the floor --------------------------------------------------------------------------
  // The picture on it is drawn once, in metres from the middle, x right and z down: grey 128 leaves the floor as it is
  ground(bk, grime) {
    const f = this.f, sp = this.spec, A = (f.reach + 3) * 2, N = this.q > 1 ? 2048 : 1024, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), r = this.r, m = N / A;
    g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, N, N); g.setTransform(m, 0, 0, m, N / 2, N / 2); g.lineCap = 'round'; floorWear(g, r, f, sp); sp.paint?.(g, r, f); tyreWear(g, r, f);
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; this.disp.push(t);
    const kind = sp.floor || 'asphalt', dirt = kind === 'dirt', agg = bk.get(dirt ? 'gravel' : 'aggregate', { relief: dirt ? 0.09 : 0.02, metres: dirt ? 4 : 1.2 }), soil = dirt ? bk.get('soil', { relief: 0.09, metres: 4 }) : null;
    const base = new THREE.Color(sp.floorCol ?? { asphalt: this.look.road.tar, slab: 0x8f897e, dirt: this.look.road.dirt, steel: 0x5d5852 }[kind]), joint = { slab: 6, steel: 4 }[kind] || 0;
    const mat = new THREE.MeshStandardMaterial({ color: base, map: t, roughness: 0.93, metalness: 0 }); mat.onBeforeCompile = (sh) => {
      meetsShadows(sh); Object.assign(sh.uniforms, { tAg: { value: (soil || agg).map }, tAn: { value: (soil || agg).normal }, tGrime: shared.grime, uWetK: shared.wet, uDustC: shared.dust });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvRW=(modelMatrix*vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW; uniform sampler2D tAg,tAn,tGrime; uniform float uWetK; uniform vec3 uDustC; float rPud,rNear,rJ; vec4 rAg;')
        .replace('#include <map_fragment>', `{ vec2 p=vRW.xz; float d=length(vViewPosition); rNear=clamp(1.0-d/${dirt ? '60.0' : '26.0'},0.0,1.0); rAg=texture2D(tAg,p*${dirt ? '0.25' : '1.7'}); vec4 g1=texture2D(tGrime,p*0.031), g2=texture2D(tGrime,p*0.0071+0.4), g3=texture2D(tGrime,p*0.13+0.7);
            vec3 pic=texture2D(map,vMapUv).rgb; diffuseColor.rgb*=pic*2.0; float ag=dot(rAg.rgb,vec3(0.333)); diffuseColor.rgb*=mix(1.0,${dirt ? '0.35+ag*2.1' : '0.62+ag*1.9'},${dirt ? '0.75' : '0.55*rNear+0.12'});
            diffuseColor.rgb*=0.70+0.46*g2.a; diffuseColor.rgb*=1.0-0.34*smoothstep(0.35,0.75,g1.r)*g3.a; diffuseColor.rgb*=0.86+0.28*g3.a; rJ=0.0;
            ${joint ? `{ vec2 c=abs(fract(p/${joint}.0+0.5)-0.5)*${joint}.0; float w=fwidth(p.x)+fwidth(p.y); rJ=(1.0-smoothstep(0.02,0.05+w,min(c.x,c.y)))*clamp(0.09/(w+0.05),0.0,1.0); vec2 id=floor(p/${joint}.0+0.5); float h=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5); diffuseColor.rgb*=(0.88+0.2*h)*(1.0-0.62*rJ); }` : ''}
            float du=smoothstep(0.52,0.80,g2.r*0.6+g1.a*0.45)*0.42; diffuseColor.rgb=mix(diffuseColor.rgb,uDustC*(0.7+0.5*g3.a),du*(1.0-uWetK*0.6));
            rPud=uWetK*smoothstep(0.50,0.38,g1.a*0.55+g2.a*0.3+(1.0-g1.r)*0.18); diffuseColor.rgb*=1.0-0.42*uWetK-0.25*rPud; }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(rAg.a-0.5)*0.22*rNear,0.0,1.0); roughnessFactor=mix(roughnessFactor,0.24,uWetK*0.85); roughnessFactor=mix(roughnessFactor,0.03,rPud);')
        .replace('#include <normal_fragment_maps>', `vec3 rN0=normal; { vec2 an=(texture2D(tAn,vRW.xz*${dirt ? '0.25' : '1.7'}).xy*2.0-1.0)*${dirt ? '0.9' : '0.3'}*rNear; normal=normalize(normal+(viewMatrix*vec4(an.x,0.0,-an.y,0.0)).xyz); normal=normalize(mix(normal,rN0,rPud*0.96+uWetK*0.25)); }`);
    };
    mat.customProgramCacheKey = () => `arena|${kind}|${joint}`; this.disp.push(mat);
    const n = this.q > 0 ? 110 : 60, geo = new THREE.PlaneGeometry(A, A, n, n).rotateX(-Q), P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, f.edge(x, z).d < -2.2 ? -4 : f.base(x, z) + 0.02); } geo.computeVertexNormals();
    const me = new THREE.Mesh(geo, mat); me.receiveShadow = true; me.layers.enable(1); this.scene.add(me); this.disp.push(geo); this.floorMesh = me; this.pic = { g, t, m };
    shared.bounce.value.copy(base).multiply(new THREE.Color(this.look.sun)).multiplyScalar(this.look.sunK * Math.max(0.15, this.sky.sunDir.y)); // and up again onto who rides there
  }

  // the land outside, from the foot of the wall to where the haze takes it
  height(x, z) { const d = -this.f.edge(x, z).d; return d < 1 ? -0.25 : (this.spec.land || land)(x, z, d); }
  outer(bk, grime) {
    const f = this.f, RG = [0.4, 8, 15, 22, 32, 46, 64, 88, 120, 165, 230, 330, 480, 760], n = 112, P = [], M = [], Co = [], I = [], L = f.round, mix = this.look.mix;
    for (let j = 0; j < RG.length; j++) for (let i = 0; i <= n; i++) { const p = f.rim((i / n) * L), x = p.x + p.nx * RG[j], z = p.z + p.nz * RG[j], y = j ? this.height(x, z) : -0.4, k = 0.82 + fbm(x / 30, z / 30) * 0.4; P.push(x, y, z); const near = sst(40, 8, RG[j]); M.push(mix.grass * (1 - near * 0.8) * (0.5 + fbm(x / 22 + 5, z / 22)), clamp(mix.gravel + near * 0.5, 0, 1), mix.sand * (0.6 + fbm(x / 50, z / 50 + 9) * 0.8), 0); Co.push(k, k, k); }
    for (let j = 0; j < RG.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; I.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aMix', new THREE.Float32BufferAttribute(M, 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(Co, 3)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(Math.floor(n * 5.5)) < 0) { for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.setIndex(I); g.computeVertexNormals(); }
    const me = new THREE.Mesh(g, Terrain.prototype.makeMaterial.call({ look: this.look, t: { disposables: this.disp } }, bk, grime)); me.receiveShadow = true; this.scene.add(me); this.disp.push(g); this.land = { height: (x, z) => this.height(x, z), sea: -1e9 };
  }

  // ---- the ring ----------------------------------------------------------------------------
  // each bay of the wall in turn: fn(K, r, i, n, width, u, p)
  bays(w, fn, skipGate = 7) { const L = this.f.round, n = Math.round(L / w), W = L / n; for (let i = 0; i < n; i++) { const u = (i + 0.5) * W, p = this.f.rim(u); if (Math.min(u, L - u) < skipGate) continue; this.K.key = this.cell(p.x, p.z); this.K.at(p.x, 0, p.z, p.ry, () => fn(this.K, this.r, i, n, W, u, p)); } }
  seat(x, y, z, face) { if (this.r() < (this.q > 0 ? 1 : 0.45)) this.seats.push(this._v.set(x, y, z).applyMatrix4(this.K.M).toArray().concat(face)); }

  // What is left of a stadium: a wall, ten rows of steps, an arcade behind. The main stand has its roof still.
  stands(K, r) {
    const L = this.f.round, sp = this.spec, conc = hex(sp.stone ?? 0x8d867b), R = this.f.reach; let state = 'full', left = 0;
    this.bays(8, (K_, r_, i, n, W, u, p) => {
      const t = u / L, main = Math.abs(t - 0.5) < 0.085, hurt = sp.broken ? Math.abs(t - sp.broken) < 0.07 : false; if (left-- <= 0) { state = r() < 0.2 ? 'timber' : r() < 0.26 ? 'worn' : 'full'; left = 2 + Math.floor(r() * 4); }
      const st = main ? 'main' : hurt ? 'gone' : state, wid = (d) => W * (1 + d / R) + 0.06, c = tint(conc, rr(r, 0.8, 1.05)), rows = st === 'gone' ? 0 : st === 'worn' ? 7 : 10, UP = 0.74;
      // the wall itself: a cast foot, panels with a strip of old paint, a rail
      K.box('kit', wid(0), 1.05, 0.7, { z: -0.35, y: -0.3, col: tint(c, 0.85), ao: 0.6 }); K.box('kit', wid(0), 1.75, 0.42, { z: -0.4, y: 0.7, col: c, ao: 0.9 });
      for (let k = 0; k < 2; k++) { const q = W / 2, x = -W / 2 + q * (k + 0.5); K.box('kit', q - 0.12, 0.5, 0.05, { x, y: 1.55, z: -0.17, col: (i + k) % 2 ? tint(COL.red, 0.8) : tint(COL.white, 0.75), surf: S.paint, ao: 1 }); if (r() < 0.16) K.box('corr', q * 0.92, 1.6, 0.05, { x, y: 0.3, z: 0.03, rz: rr(r, -0.04, 0.04), col: pick(r, [[0.8, 0.5, 0.35], [0.5, 0.55, 0.6], [0.62, 0.58, 0.5]]) }); }
      if (r() < 0.3) for (let k = 0; k < 5; k++) for (let j = 0; j < 2; j++) K.lathe('kit', [[0.24, 0], [0.42, 0.04], [0.42, 0.2], [0.24, 0.24]], 9, { x: -1.9 + k * 0.9 + (j % 2) * 0.2, y: 0.05 + j * 0.24, z: 0.44, col: k % 2 ? COL.rubber : tint(COL.white, 0.55), surf: S.rubber });
      if (sp.low?.(t, i, p)) { sp.lowBay?.(this, K, r, W, i, p); return; }
      if (st === 'gone') { B.rubble(K, r, W * 1.2, 7, 26, { big: 1.9 }); K.at(0, 0, -5, 0, () => B.rubble(K, r, W * 1.3, 9, 22, { big: 2.8 })); if (r() < 0.5) K.beam([rr(r, -3, 3), 0, -3], [rr(r, -5, 5), rr(r, 5, 9), -8], 0.9, { col: tint(c, 0.8), surf: S.conc }); return; }
      const tim = st === 'timber', o = tim ? { col: COL.wood, surf: S.wood } : { col: c };
      for (let j = 0; j < rows; j++) { const z = -1.15 - j * 0.98, y = 2.05 + j * UP; if (st === 'worn' && r() < 0.15) { K.box('kit', wid(-z) * rr(r, 0.3, 0.6), 0.4, 0.95, { x: rr(r, -2, 2), y: y - 0.7, z, rx: rr(r, -0.4, 0.4), rz: rr(r, -0.2, 0.2), ...o }); continue; } K.box('kit', wid(-z), tim ? 0.12 : 0.8, 1.0, { y: y - (tim ? 0.12 : 0.8), z, ...o, col: tint(o.col, rr(r, 0.86, 1.06)), ao: 0.75 }); const seats = (main ? 0.82 : tim ? 0.42 : 0.3) * (sp.crowd ?? 1); for (let x = -W / 2 + 0.4; x < W / 2; x += 0.78) if (r() < seats) this.seat(x + rr(r, -0.14, 0.14), y, z + rr(r, -0.1, 0.18), p.ry); }
      const back = -1.15 - rows * 0.98 - 0.3, by = 2.05 + rows * UP;
      if (tim) { for (const x of [-W / 2 + 0.3, 0, W / 2 - 0.3]) for (const [z, y] of [[-1.4, 1.9], [-5.6, 5.1], [back, by]]) K.beam([x, -0.4, z], [x, y, z], 0.16, o); for (const x of [-W / 2 + 0.3, 0]) K.beam([x, 0, -1.4], [x + W / 2, by - 0.6, back], 0.1, o); K.beam([-W / 2, by + 1, back], [W / 2, by + 1, back], 0.09, o); return; }
      K.box('kit', wid(9.5), by - 0.2, 0.5, { z: back, col: tint(c, 0.8), ao: 0.6 }); // back of the steps
      const H = main ? 21 : st === 'worn' ? rr(r, 7.5, 16) : 17; for (const x of [-W / 2, 0]) { const h = st === 'worn' ? H * rr(r, 0.55, 1) : H; K.box('kit', 1.0, h, 1.7, { x: x * (1 + 10 / R), z: back - 1.2, y: -0.4, col: tint(c, rr(r, 0.85, 1)), ao: 0.7 }); if (st === 'worn' && r() < 0.6) for (let k = 0; k < 4; k++) K.beam([x + rr(r, -0.4, 0.4), h - 0.5, back - 1.2], [x + rr(r, -0.7, 0.7), h + rr(r, 0.4, 1.6), back - 1.2 + rr(r, -0.5, 0.5)], 0.05, { col: COL.rebar, surf: S.rust }); }
      if (st !== 'worn') { K.box('kit', wid(11), 1.5, 2.1, { z: back - 1.2, y: H - 0.5, col: tint(c, 0.94), ao: 0.85 }); K.box('kit', wid(11), 0.5, 2.7, { z: back - 1.2, y: H + 1, col: tint(c, 1.04), ao: 1 }); for (const x of [-W / 4, W / 4]) { K.box('kit', W / 2 - 1, 0.7, 1.3, { x: x * (1 + 10 / R), z: back - 1.2, y: H - 1.15, col: tint(c, 0.86), ao: 0.8, taper: 1 }); if (r() < 0.4) K.box('brick', W / 2 - 1.05, rr(r, 3, 9), 0.4, { x: x * (1 + 10 / R), z: back - 1.4, y: by - 1.5, col: [0.8, 0.75, 0.7] }); } }
      if (st === 'full' && r() < 0.34) (this.hang ||= []).push({ m: K.M.clone().multiply(new THREE.Matrix4().makeTranslation(0, H + 0.6, back - 0.05)), w: W * 0.94, h: 3.4, k: i });
      if (main) { // steel roof on hangers, half its sheets gone
        for (const x of [-W / 2]) { K.beam([x, H, back - 1.5], [x, H + 4.6, back - 1.5], 0.5, STEEL); K.beam([x, H + 0.6, back - 0.6], [x, H + 2.6, 3.2], 0.36, STEEL); K.beam([x, H + 4.6, back - 1.5], [x, H + 2.6, 3.2], 0.12, STEEL); K.beam([x, H + 4.6, back - 1.5], [x, H + 1.5, -4], 0.1, STEEL); }
        for (let k = 0; k < 6; k++) { const z = back + 0.4 + k * 2.1, y = H + 0.85 + (z - back) * 0.157; K.beam([-W / 2, y, z], [W / 2, y, z], 0.12, STEEL); if (r() < 0.62) K.box('corr', W * 0.98, 0.05, 2.15, { y: y + 0.12, z: z + 1, rx: -0.156 + rr(r, -0.03, 0.03), col: [0.7, 0.62, 0.54] }); } }
    });
  }

  litter(K, r) { // what nobody sweeps up. Flat enough to ride over, enough of it to feel the speed by
    const R = this.f.reach, n = this.q > 0 ? 620 : 260, dirt = this.spec.floor === 'dirt'; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.98, x = Math.sin(a) * d, z = Math.cos(a) * d; if (this.f.edge(x, z).d < 0.6 || this.f.room(x, z) < 0.5) continue; K.key = this.cell(x, z); const s = rr(r, 0.05, 0.2), k = r(); K.box('kit', s * rr(r, 1, 3.4), 0.035 + s * 0.22, s * rr(r, 0.7, 1.4), { x, y: this.f.base(x, z) + 0.012, z, ry: r() * 6, ...(k < 0.5 || dirt ? { col: tint(COL.concD, rr(r, 0.5, 1.1)) } : k < 0.75 ? { col: tint(COL.rust, rr(r, 0.5, 1)), surf: S.rust } : k < 0.9 ? { col: tint(COL.rubber, 0.9), surf: S.rubber } : { col: tint(COL.cream, 0.9), surf: S.paint }), ao: 1 }); }
  }

  gate(K, r) { // where you come in: a cut through the stands, two towers, a drop door
    const p = this.f.rim(0), c = hex(this.spec.stone ?? 0x8d867b); K.key = this.cell(p.x, p.z); this.gateAt = p;
    K.at(p.x, 0, p.z, p.ry, () => {
      for (const s of [-1, 1]) { K.box('kit', 3.4, 13, 4.6, { x: s * 5.9, z: -2.4, y: -0.4, col: tint(c, 0.95), taper: 0.94, ao: 0.7 }); K.box('kit', 3.9, 0.8, 5.1, { x: s * 5.9, z: -2.4, y: 12.4, col: tint(c, 1.05) }); K.box('kit', 1.0, 5.4, 26, { x: s * 4.9, z: -17, y: -0.4, col: tint(c, 0.78), ao: 0.6 }); K.box('kit', 0.5, 7.2, 0.7, { x: s * 4.2, z: -0.2, y: -0.2, ...RUST }); for (let y = 0.4; y < 3; y += 1.1) K.lathe('kit', [[0.26, 0], [0.5, 0.05], [0.5, 0.28], [0.26, 0.32]], 10, { x: s * 4.5, y, z: 0.35, col: COL.rubber, surf: S.rubber }); this.lamp(s * 5.9, 11.4, 0.1, 0xffd9a0, 1.6); }
      K.box('kit', 8.6, 2.6, 3.2, { z: -2, y: 7.2, col: tint(c, 0.9), ao: 0.9 }); K.box('kit', 9.2, 0.5, 22, { z: -16, y: 5.2, col: tint(c, 0.7) }); K.box('kit', 9.9, 0.4, 30, { z: -14.6, y: -0.38, col: tint(c, 0.62), ao: 1 }); for (let i = 0; i < 9; i++) K.box('kit', 0.9, 0.12, 0.08, { x: -3.6 + i * 0.9, y: 7.35, z: -0.36, col: i % 2 ? COL.dark : COL.yellow, surf: S.paint });
      this.texts ||= []; this.texts.push({ text: this.spec.gateSign || this.boss.name, w: 7.6, h: 1.5, m: K.M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 8.7, -0.36)) });
    });
    this.K.at(p.x, 0, p.z, p.ry, () => { for (let i = 0; i < 5; i++) for (const s of [-1, 1]) this.seat(s * (5 + i * 0.5 - 0.6), 13.2, -1.8 - (i % 3), p.ry); });
    const door = (this.door = this.make((D) => { for (let x = -3.9; x <= 3.95; x += 0.65) D.box('kit', 0.2, 6.6, 0.2, { x, y: 0.1, ...RUST }); for (let y = 0.7; y < 6.6; y += 1.2) D.box('kit', 8.1, 0.26, 0.3, { y, ...DARK }); for (let x = -3.9; x <= 3.95; x += 0.65) D.lathe('kit', [[0.02, 0], [0.14, 0.3]], 6, { x, y: -0.15, ...STEEL }); }, r));
    door.position.set(p.x, 0, p.z); door.rotation.y = p.ry; this.scene.add(door); this.doorK = 0; this.setDoor(1);
  }
  setDoor(k) { this.doorK = k; const p = this.gateAt; this.door.position.set(p.x + p.nx * 0.5, k * 6.4, p.z + p.nz * 0.5); }

  lamp(x, y, z, c = 0xffd9a0, size = 2) { const p = this._v.set(x, y, z).applyMatrix4(this.K.M); this.lamps.push([p.x, p.y, p.z, c, size]); }
  floods(K, r) { // six masts; the lamps look down into the ring, and not all of them still do
    const L = this.f.round, n = this.spec.masts ?? 6; for (let i = 0; i < n; i++) { const p = this.f.rim((i + 0.5) * L / n), x = p.x + p.nx * 13.5, z = p.z + p.nz * 13.5, h = rr(r, 25, 31); K.key = this.cell(x, z);
      K.at(x, this.height(x, z), z, p.ry, () => { const q = (y) => 1.3 - 0.75 * y / h; for (let y = -2; y < h; y += 3) for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const w = q(y), v = q(y + 3); K.beam([a * w, y, b * w], [a * v, y + 3, b * v], 0.17, RUST); K.beam([a * w, y, b * w], [c * v, y + 3, d * v], 0.08, RUST); }
        K.at(0, h, 0.6, 0, () => { K.box('kit', 6.4, 0.2, 0.3, { y: -0.6, ...DARK }); K.box('kit', 6.4, 0.2, 0.3, { y: 1.1, ...DARK }); for (let j = 0; j < 2; j++) for (let k = 0; k < 5; k++) { const on = r() < 0.72; K.lathe('kit', [[0.32, 0], [0.55, 0.35]], 12, { x: -2.6 + k * 1.3, y: -0.2 + j * 1.25, z: 0.1, rx: Q, col: COL.steel, surf: S.steel, cap: false, inner: true }); K.lathe('kit', [[0.5, 0], [0.02, 0.06]], 12, { x: -2.6 + k * 1.3, y: -0.2 + j * 1.25, z: 0.3, rx: Q, col: on ? hex(0xffdfae) : COL.black, surf: on ? [0.4, 0, 0, this.night ? 14 : 7] : S.glass }); } this.lamp(0, 0.4, 0.7, 0xffdcaa, this.night ? 9 : 5); }, 0.5); }); }
  }

  ruins(K, r) { // what stands behind when the boss file says nothing: a dead district, tallest away from the sun
    const n = 11; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU + rr(r, -0.12, 0.12), d = this.f.reach + rr(r, 42, 120), x = Math.sin(a) * d, z = Math.cos(a) * d; if (Math.abs(a - Math.PI) < 0.35) continue; K.key = `far${i % 4}`; K.at(x, this.height(x, z) - 1, z, a + Math.PI, () => pick(r, [() => B.block(K, r, { w: 24, d: 14, floors: 5 + Math.floor(r() * 6) }), () => B.skyscraper(K, r, { h: rr(r, 55, 95) }), () => B.smokestack(K, r, { h: rr(r, 45, 60) }), () => B.frame(K, r, { w: 26, d: 14, floors: 7 }), () => B.waterTower(K, r, { h: 20 })])()); }
  }

  // ---- the crowd: one little figure, many times, that gets up and shouts ------------------------
  people() {
    const n = this.seats.length; this.crowdU = { uC: { value: 0 }, uT: shared.time }; if (!n) return; const K = new Kit(this.bakery, null), g0 = new THREE.Group(), own = [], W = [1, 1, 1], sf = S.cloth, r = this.r;
    K.box('kit', 0.34, 0.62, 0.22, { y: 0.62, col: W, surf: sf, taper: 1.18, ao: 0.75 }); K.box('kit', 0.36, 0.66, 0.26, { y: 0, col: [0.45, 0.42, 0.4], surf: sf, ao: 0.6 }); K.box('kit', 0.2, 0.24, 0.21, { y: 1.27, col: [1.15, 0.95, 0.8], surf: sf }); K.box('kit', 0.24, 0.1, 0.25, { y: 1.43, col: [0.6, 0.55, 0.5], surf: sf }); for (const s of [-1, 1]) K.beam([s * 0.27, 1.16, 0.02], [s * 0.36, 1.24, 0.34], 0.095, { col: [1.05, 0.95, 0.85], surf: sf });
    K.build(g0, own); const geo = g0.children[0].children[0].geometry, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), U = this.crowdU; own.forEach((d) => { if (d !== geo) d.dispose?.(); });
    mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uC,uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float h=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453), k=clamp(uC*1.7-h*0.7,0.0,1.0), w=uT*(4.2+h*3.0)+h*40.0; float arm=smoothstep(0.24,0.33,abs(position.x))*smoothstep(0.9,1.05,position.y);
        transformed.y+=arm*k*(0.30+0.14*sin(w*1.7)); transformed.x+=arm*k*sin(w*1.3)*0.08+0.05*position.y*sin(uT*(0.7+h)+h*30.0); transformed.y+=k*0.16*abs(sin(w)); }`); };
    const me = new THREE.InstancedMesh(geo, mat, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), pal = this.spec.crowdCols || [0x5b4a39, 0x6a5b44, 0x40463f, 0x4a4b52, 0x74593c, 0x7a3c2a, 0x8a7d62, 0x2f3236, 0x54603f];
    this.seats.forEach(([x, y, z, ry], i) => { const k = rr(r, 0.92, 1.14); M.compose(p.set(x, y, z), q.setFromEuler(e.set(0, ry + rr(r, -0.35, 0.35), 0)), s.set(k * rr(r, 0.9, 1.15), k, k)); me.setMatrixAt(i, M); me.setColorAt(i, c.set(pick(r, pal)).multiplyScalar(rr(r, 0.7, 1.25))); });
    me.castShadow = false; me.receiveShadow = true; me.frustumCulled = false; this.scene.add(me); this.crowd = me; this.disp.push(geo, mat, { dispose: () => me.dispose() });
  }

  // your own people, on the wall beside the gate. They do not fight, and they do not sit down either
  watchers(crew) {
    this.folk = crew.slice(0, 3).map((c, i) => { const l = c.look || {}, u = [-10.5, 10.5, -12.3][i], p = this.f.rim(u, -0.9), f = buildFolk({ suit: l.rider ?? 0x4a4034, cloth: l.scarf ?? 0x6b5a42, trim: l.scarf ?? 0x5c4630, head: i % 2 ? 'cap' : 'hood', mask: 'scarf', build: l.build ? [l.build.tall ?? 1, (l.build.shoulder ?? 1) * 0.5 + 0.5] : [1, 1], lod: 1 }); f.group.position.set(p.x, 2.05, p.z); f.group.rotation.y = f.h = p.ry; f.t = i * 2.1; poseFolk(f); cubes(f, afar()); this.scene.add(f.group); this.disp.push(f); return f; });
  }
  _watch(cam, focus, dt) { for (const f of this.folk || []) { const g = f.group.position, d = Math.hypot(cam.x - g.x, cam.z - g.z); f.group.visible = d < 95; f.t += dt; if (d > 60) continue; const a = Math.atan2(focus.x - g.x, focus.z - g.z) - f.h; poseFolk(f, { t: f.t, headY: clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1, 1), arms: this._cheer > 0.5 ? 'work' : 'warm' }); } }

  // ---- banners: torn cloth on the wall and between the pillars, all in one mesh ---------------------
  cloths() {
    const r = this.r, words = this.spec.banners || [this.boss.name, 'NO REFUNDS', 'BRING YOUR OWN CHAIR', 'STILL OPEN'], n = words.length, cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256 * n; const g = cv.getContext('2d'), cols = this.spec.bannerCols || ['#6d2418', '#2e3b40', '#8a7446', '#3c4a34'];
    words.forEach((t, i) => { const y = i * 256; g.fillStyle = cols[i % cols.length]; g.fillRect(0, y, 1024, 256); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y, 1024, 14); g.fillRect(0, y + 242, 1024, 14); g.fillStyle = '#d9cdb0'; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 150; do { g.font = `${s}px Impact, "Arial Narrow Bold", sans-serif`; s -= 6; } while (g.measureText(t).width > 900); g.fillText(t, 512, y + 132); for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${30 + r() * 60},${22 + r() * 30},14,${0.05 + r() * 0.14})`; g.fillRect(r() * 1024, y + r() * 200, 2 + r() * 30, 20 + r() * 120); } });
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) for (let k = 0; k < 16; k++) { const x = r() * 1024, y = i * 256 + (r() < 0.6 ? 256 : r() * 256), w = 6 + r() * 40, h = 14 + r() * 70; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + rr(r, -8, 8), y - h); g.lineTo(x + w / 2, y); g.fill(); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const P = [], U = [], I = [], A = [], NX = 12, NY = 4;
    const put = (M, w, h, k) => { const b = P.length / 3, v = this._v; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { v.set((i / NX - 0.5) * w, -j / NY * h, 0).applyMatrix4(M); P.push(v.x, v.y, v.z); U.push(i / NX, 1 - (k + j / NY) / n); A.push(j / NY, i / NX * w, M.elements[8], M.elements[10]); } for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = b + j * (NX + 1) + i, c = a + NX + 1; I.push(a, c, a + 1, a + 1, c, c + 1); } };
    const L = this.f.round, cnt = this.spec.bannerCount ?? 12, M = new THREE.Matrix4(); for (let i = 0; i < cnt; i++) { const u = L * (i + 0.5) / cnt + rr(r, -4, 4), p = this.f.rim(u, -0.06); if (Math.min(u, L - u) < 14) continue; M.makeRotationY(p.ry).setPosition(p.x, 2.72, p.z); put(M, 9, 2.2, i % n); }
    for (const b of this.hang || []) put(b.m, b.w, b.h, b.k % n);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('aC', new THREE.Float32BufferAttribute(A, 4)); geo.setIndex(I); geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.95, alphaTest: 0.5 }); mat.onBeforeCompile = (sh) => { sh.uniforms.uTime = shared.time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float w=(0.10+0.55*aC.x)*aC.x*(sin(aC.y*0.9-uTime*2.3+position.x)*0.5+sin(aC.y*2.3-uTime*3.7)*0.22+0.35); transformed+=vec3(aC.z,0.0,aC.w)*w*0.7; }'); };
    const me = new THREE.Mesh(geo, mat); me.castShadow = this.q > 1; me.receiveShadow = true; me.frustumCulled = false; this.scene.add(me); this.disp.push(geo, mat, tex);
    for (const s of this.texts || []) { const t = signTexture(1024, 200, (q, w, h) => { q.fillStyle = '#7d4a22'; q.fillRect(0, 0, w, h); q.strokeStyle = 'rgba(20,10,4,.8)'; q.lineWidth = 12; q.strokeRect(12, 12, w - 24, h - 24); q.fillStyle = '#140a05'; q.textAlign = 'center'; q.textBaseline = 'middle'; let z = 150; do { q.font = `${z}px Impact, "Arial Narrow Bold", sans-serif`; z -= 6; } while (q.measureText(s.text).width > w - 90); q.fillText(s.text, w / 2, h / 2 + 6); }, r), m = grunge(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }), { amt: 0.45, rust: 0.4, dust: 0.1 }), q = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), m); q.applyMatrix4(s.m); q.receiveShadow = true; this.scene.add(q); this.disp.push(t, m, q.geometry); }
  }

  halos() { // the glow round the lamps, one draw call
    const n = this.lamps.length; if (!n) return; const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), C = new Float32Array(n * 3), Z = new Float32Array(n), c = new THREE.Color(); this.lamps.forEach((l, i) => { P.set(l.slice(0, 3), i * 3); c.set(l[3]).multiplyScalar(this.night ? 0.85 : 0.4).toArray(C, i * 3); Z[i] = l[4]; }); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); g.setAttribute('aZ', new THREE.BufferAttribute(Z, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { t: { value: softDotTexture() }, uH: { value: 900 } }, vertexShader: 'attribute vec3 aC; attribute float aZ; varying vec3 vC; uniform float uH; void main(){ vC=aC; vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(400.,aZ*uH/max(1.,-v.z)); }', fragmentShader: 'uniform sampler2D t; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*texture2D(t,gl_PointCoord).a,1.); }' });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 4; this.scene.add(p); this.disp.push(g, m); this.halo = m;
  }

  // ---- per frame, and what a stage's world also has to answer ----------------------------------------
  update(cam, focus, dt) {
    shared.time.value += Math.min(dt, 0.1); this._cheer += (this.cheer - this._cheer) * Math.min(1, dt * 2.4); this.cheer *= Math.exp(-dt * 0.55); if (this.crowdU) this.crowdU.uC.value = clamp(this._cheer, 0, 1); this._watch(cam, focus, dt);
    const sun = this.sun, R = this.shR, k = R > this.f.reach ? 0 : 0.55, cm = sun.shadow.camera; this._v.set(focus.x * k, 0, focus.z * k); sun.target.position.set(0, 0, 0); sun.position.copy(this.sky.sunDir); sun.updateMatrixWorld(); cm.position.copy(sun.position); cm.up.set(0, 1, 0); cm.lookAt(0, 0, 0); this._q.copy(cm.quaternion).invert(); this._v.applyQuaternion(this._q); const tx = (2 * R) / sun.shadow.mapSize.x; this._v.x = Math.round(this._v.x / tx) * tx; this._v.y = Math.round(this._v.y / tx) * tx; this._v.applyQuaternion(cm.quaternion);
    sun.target.position.copy(this._v); sun.position.copy(this._v).addScaledVector(this.sky.sunDir, 420); sun.target.updateMatrixWorld();
  }
  headlight(x, y, z, h) { World.prototype.headlight.call(this, x, y, z, h); }
  // what is far off is drawn without its small parts, and the sun looks less often on a slow machine
  view(camera) { this.kit.heap.view(camera, lvl.kit); sunTurn(this.gl, this.n++); }
  setSun() { const s = this.sun.shadow, m = Math.min(s.mapSize.x, sunLines()); if (m === s.mapSize.x) return; s.map?.dispose(); s.map = null; s.mapSize.set(m, m); this.kit.heap.texel = (this.shR * 2 / m) * 1.2; }

  dispose() { restoreFog(); shared.bounce.value.set(0); this.bakery.dispose(); this.sky.dispose(); this.sun.shadow.map?.dispose(); this.scene.environment = null; }
}

function land(x, z, d) { return -0.3 + 5 * sst(18, 60, d) + (fbm(x / 60 + 3, z / 60) - 0.45) * 22 * sst(30, 130, d) + 26 * sst(150, 520, d); }
export function rampLook(K, r, w, len, h) { // earth under steel plates
  const a = Math.atan2(h, len), L = Math.hypot(h, len); K.hull([[-len / 2, -0.2], [-len / 2, 0.01], [len / 2, h - 0.12], [len / 2, -0.2]], w / 2 - 0.12, w / 2 - 0.12, { col: COL.concD, surf: S.conc });
  for (let i = 0; i < 3; i++) K.at(0, 0, 0, 0, () => K.box('kit', w, 0.1, L / 3 - 0.05, { y: h * (i + 0.5) / 3 - 0.11, z: -len / 2 + len * (i + 0.5) / 3, rx: -a, col: tint(COL.steel, rr(r, 0.75, 1.05)), surf: S.rust, ao: 1 }));
  for (let i = 0; i < 6; i++) K.box('kit', w / 6 - 0.06, 0.3, 0.08, { x: -w / 2 + (i + 0.5) * w / 6, y: h - 0.42, z: len / 2 + 0.03, col: i % 2 ? COL.dark : COL.yellow, surf: S.paint }); for (const s of [-1, 1]) K.beam([s * (w / 2 - 0.1), -0.2, len / 2 - 0.2], [s * (w / 2 - 0.1), h - 0.1, len / 2 - 0.2], 0.16, RUST);
}

// years of it: patches, cracks, oil
function floorWear(g, r, f, sp) {
  const R = f.reach, dirt = sp.floor === 'dirt'; for (let i = 0; i < 90; i++) { const x = rr(r, -R, R), z = rr(r, -R, R), k = r() < 0.5 ? 104 : 142; g.save(); g.translate(x, z); g.rotate(r() * 6); g.fillStyle = `rgba(${k},${k},${k},${rr(r, 0.1, 0.34)})`; if (dirt || r() < 0.5) { g.beginPath(); g.ellipse(0, 0, rr(r, 3, 13), rr(r, 2, 7), 0, 0, 7); g.fill(); } else g.fillRect(0, 0, rr(r, 2, 14), rr(r, 1.5, 5)); g.restore(); }
  if (!dirt) for (let i = 0; i < 70; i++) { let x = rr(r, -R, R), z = rr(r, -R, R), a = r() * 6; g.strokeStyle = `rgba(52,48,44,${rr(r, 0.25, 0.6)})`; g.lineWidth = rr(r, 0.05, 0.13); g.beginPath(); g.moveTo(x, z); for (let k = 0; k < 9; k++) { a += rr(r, -0.7, 0.7); x += Math.sin(a) * 2.2; z += Math.cos(a) * 2.2; g.lineTo(x, z); } g.stroke(); }
  for (let i = 0; i < 26; i++) { const x = rr(r, -R, R), z = rr(r, -R, R), q = rr(r, 0.6, 3), h = g.createRadialGradient(x, z, 0, x, z, q); h.addColorStop(0, 'rgba(34,31,29,.55)'); h.addColorStop(0.6, 'rgba(48,44,40,.3)'); h.addColorStop(1, 'rgba(60,56,50,0)'); g.fillStyle = h; g.fillRect(x - q, z - q, q * 2, q * 2); }
}
// and the ones who rode here before you: rings of rubber, and where some of them stopped
function tyreWear(g, r, f) {
  const R = f.reach, S0 = f.shape; for (let i = 0; i < 190; i++) { const a = r() * 6.283, len = rr(r, 0.12, 0.8), q = rr(r, 0.32, 0.92), w = rr(r, 0.16, 0.26), al = rr(r, 0.1, 0.42); g.strokeStyle = `rgba(26,24,23,${al})`; g.lineWidth = w; g.beginPath(); g.ellipse(rr(r, -4, 4), rr(r, -4, 4), (S0.r + S0.hx) * q, (S0.r + S0.hz) * q, 0, a, a + len); g.stroke(); }
  for (let i = 0; i < 60; i++) { const x = rr(r, -R, R) * 0.8, z = rr(r, -R, R) * 0.8, q = rr(r, 3, 11), a = r() * 6; g.strokeStyle = `rgba(20,18,18,${rr(r, 0.3, 0.7)})`; g.lineWidth = rr(r, 0.2, 0.3); g.beginPath(); g.arc(x, z, q, a, a + rr(r, 0.6, 3.6)); g.stroke(); }
}
export { S, COL, hex, B, RUST, STEEL, DARK, Q, TAU, clamp, sst };
