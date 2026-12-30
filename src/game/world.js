import * as THREE from 'three';
import { onCard } from './lod.js';
import { SurfaceBakery } from './surfaces.js';
import { Sky } from './sky.js';
import { getLook, ZONE_MOODS } from './looks.js';
import { shared, installFog, restoreFog, lam, HOLE, oneLook, meetsShadows } from './materials.js';
import { canSink } from './events.js';
import { Terrain, vergeAt } from './terrain.js';
import { frayOf } from './ground.js';
import { Kit, S, COL, hex } from './kit.js';
import { Flora } from './flora.js';
import { Dresser, planDistricts, mulberry } from './districts.js';
import * as B from './structures.js';
import { drawPortals } from './portal.js';
import { now as lvl, sight } from './detail.js';

// ---------------------------------------------------------------------------
// World — everything you see of a stage that isn't a vehicle. Track owns the
// spline and the rules; this owns light, land, road and ruins.
// ---------------------------------------------------------------------------

// shadow map edge fades out instead of ending in a line across the road
// the sun is a disc behind haze, not a mathematical point: cap how far a wet
// or polished surface may concentrate it, or every puddle becomes a flare
THREE.ShaderChunk.lights_physical_pars_fragment = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  'reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );',
  'reflectedLight.directSpecular += irradiance * min( BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material ), vec3( 9.0 ) );');
const SH = THREE.ShaderChunk.shadowmap_pars_fragment;
if (!SH.includes('edgeFade')) {
  THREE.ShaderChunk.shadowmap_pars_fragment = SH.replace('return mix( 1.0, shadow, shadowIntensity );',
    'vec2 eF=abs(shadowCoord.xy*2.0-1.0); float edgeFade=smoothstep(0.82,0.99,max(eF.x,eF.y)); return mix(1.0,shadow,shadowIntensity*(1.0-edgeFade));')
    // the plain type: four looks, blended, so that a coarse map has steps but no stairs
    .replace(/#else(\s*\/\/[^\n]*)?\s*shadow = texture2DCompare\( shadowMap, shadowCoord\.xy, shadowCoord\.z \);/, `#else
      vec2 bT=1.0/shadowMapSize, bU=shadowCoord.xy*shadowMapSize-0.5, bF=fract(bU), bB=(floor(bU)+0.5)*bT;
      shadow=mix(mix(texture2DCompare(shadowMap,bB,shadowCoord.z),texture2DCompare(shadowMap,bB+vec2(bT.x,0.0),shadowCoord.z),bF.x),mix(texture2DCompare(shadowMap,bB+vec2(0.0,bT.y),shadowCoord.z),texture2DCompare(shadowMap,bB+bT,shadowCoord.z),bF.x),bF.y);`);
  if (!THREE.ShaderChunk.shadowmap_pars_fragment.includes('edgeFade') || !THREE.ShaderChunk.shadowmap_pars_fragment.includes('bT')) console.warn('shadow chunk has changed');
}

export class World {
  constructor(track, scene, renderer, { quality = 2, sparse = false } = {}) {
    this.R = renderer;
    this.t = track; this.scene = scene; this.q = quality;
    const def = track.def, night = !!def.night, wet = !!def.wet;
    const look = (this.look = getLook(def.id));
    if (wet) {
      const S0 = look.sky;
      const g = (h, k) => new THREE.Color(h).lerp(new THREE.Color(0x59636b), k).getHex();
      if (!night) { S0.hor = g(S0.hor, 0.55); S0.fog = g(S0.fog, 0.6); S0.lit = g(S0.lit, 0.5); S0.zen = g(S0.zen, 0.5); }
      S0.cover = 0.82; S0.dense = 0.42; S0.disc = 0; S0.glow = (S0.glow ?? 1) * 0.25;
      look.sunK *= night ? 0.4 : 0.05; look.env *= night ? 1.05 : 1.6;
    }
    const pal = track.samples, a = pal[0], b = pal[track.N - 1];
    // the sun stands where the stage as a whole is heading
    look.sky.az += (Math.atan2(b.x - a.x, b.z - a.z) * 180) / Math.PI;
    if (track.def.sunAt != null) look.sky.az = track.def.sunAt; // it shines through something on this road, both ways
    if (track.def.seaSide) { // the sun belongs over the water, whichever way the road is ridden
      let nx = 0, nz = 0; for (const s of track.samples) { nx += s.nx; nz += s.nz; }
      look.sky.az = (Math.atan2(nx * track.def.seaSide, nz * track.def.seaSide) * 180) / Math.PI + 24;
    }
    let seed = 0; for (const ch of def.id) seed = (seed * 7 + ch.charCodeAt(0)) % 97;

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = lvl.rank > 1 ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap; // sixteen looks at the map for every pixel, or four
    renderer.toneMapping = THREE.NoToneMapping; // PostFX owns the curve

    const bk = (this.bakery = new SurfaceBakery(renderer, { size: lvl.bake }));
    const grime = bk.get('grime', { relief: 0.03, metres: 3 });
    shared.grime.value = grime.map; shared.keepAlpha.value = 0; shared.time.value = 0; shared.wet.value = this.wetness = wet ? 1 : def.neon || night ? 0.7 : 0;
    shared.dust.value.set(look.ground.soil).multiplyScalar(0.62);

    const sky = (this.sky = new Sky(renderer, look, { seed: 1 + seed * 0.13, night }));
    this.exposure = look.exposure;
    installFog(sky.sunDir, sky.sunGlow, look.sky.haloP ?? 9);
    scene.background = null;
    this.haze = wet ? 0.8 : 1; scene.fog = new THREE.Fog(sky.fogColor.clone(), 60, sight(def.fogDist) * this.haze); this.farU = { value: scene.fog.far };
    scene.environment = sky.env; scene.environmentIntensity = look.env;
    scene.add(sky.dome);
    track.skyDome = sky.dome;
    this.fog0 = sky.fogColor.clone();

    const sun = (this.sun = new THREE.DirectionalLight(look.sun, look.sunK));
    sun.castShadow = lvl.sun > 0;
    this.fine = quality > 1; this.setSun();
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.09; sun.shadow.radius = 1.6;
    scene.add(sun, sun.target);
    this.head = null;
    if (night || (def.tunnels || []).length) {
      const h = (this.head = new THREE.SpotLight(0xffe9c4, 0, 130, 0.5, 0.85, 1.35));
      scene.add(h, h.target);
    }

    // --- plan, then land, then what stands on it ---
    track.plan = planDistricts(track);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const s of track.samples) { minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x); minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z); }
    track.center = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, r: Math.hypot(maxX - minX, maxZ - minZ) / 2 };
    const land = (this.land = new Terrain(track, look));
    land.build(scene, bk, grime); land.buildVerge(scene);

    const kit = (this.kit = new Kit(bk, track, { night }));
    this.flora = new Flora(renderer, look, { dir: sky.sunDir, color: new THREE.Color(look.sun).multiplyScalar(look.sunK * 0.5) }, {});
    const dr = (this.dress = new Dresser(track, land, kit, this.flora, look, { density: sparse ? 0.45 : 1 }));
    dr.scene = scene;
    this.r = mulberry(seed * 977 + 13);

    this.road(scene, bk, wet);
    this.furniture();
    dr.run();
    this.fences(scene);
    this.treeWalls(scene, renderer);
    this.tunnels(); drawPortals(this); this.bridges();
    if (def.neon ?? night) this.neon();
    kit.build(scene, track.disposables); if (lvl.rank < 1) for (const h of kit.heap.L) onCard(h.g);
    this.flora.build(scene);
    this.fires(scene); this.setSun();
    this.still = new Set(scene.children); // all that stands: what is added from here on may move

    this.mood = { k: 0, dense: 1, sun: 1, amb: 1, fog: new THREE.Color() };
    this.dim = 0;
    // what the sunlit road and the ground beside it give back, for one unit of sun
    this.floor = new THREE.Color(look.road[def.surface === 'dirt' ? 'dirt' : 'tar']).lerp(new THREE.Color(look.ground.soil), 0.5).multiply(new THREE.Color(look.sun)).multiplyScalar(Math.max(0.15, sky.sunDir.y));
    this._v = new THREE.Vector3(); this._f = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._c = new THREE.Color();
    this.update(new THREE.Vector3(a.x, a.y + 3, a.z), a, 10, 0);
  }

  // ------------------------------------------------------------------- road
  road(scene, bk, wet) {
    const t = this.t, def = t.def, L = this.look, dirt = def.surface === 'dirt', W = def.width, fray = frayOf(def);
    const set = bk.road(dirt ? 'dirt' : 'asphalt', { width: W, length: 40, seed: 3, wet: this.wetness, roadColor: L.road.tar, dirtColor: L.road.dirt });
    const agg = bk.get(dirt ? 'gravel' : 'aggregate', { relief: dirt ? 0.09 : 0.02, metres: dirt ? 4 : 1.2 });
    const NEW = def.newRoad; // zones where the road never broke: clean tar and fresh paint instead of forty years of patches
    const mat = new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normal, roughnessMap: set.orm, aoMap: set.orm, roughness: 1, metalness: 0 });
    mat.normalScale.setScalar(dirt ? 1.25 : 1.0);
    mat.onBeforeCompile = (sh) => {
      oneLook(sh); meetsShadows(sh); Object.assign(sh.uniforms, { tAg: { value: agg.map }, tAn: { value: agg.normal }, tGrime: shared.grime, uWetK: shared.wet, uDustC: shared.dust, uHW: { value: W / 2 }, uFray: { value: fray }, uTar: { value: new THREE.Color(L.road.tar) } });
      const hole = canSink(def.id); if (hole) HOLE.uniforms(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vRW; attribute vec2 aEdge; varying vec2 vEdge;${NEW ? ' attribute float aNew; varying float vNew;' : ''}`)
        .replace('#include <fog_vertex>', `#include <fog_vertex>\nvRW=(modelMatrix*vec4(transformed,1.0)).xyz; vEdge=aEdge;${NEW ? ' vNew=aNew;' : ''}`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + (hole ? HOLE.decl : '') + (NEW ? '\nvarying float vNew; uniform vec3 uTar;' : '') + '\nvarying vec3 vRW; varying vec2 vEdge; uniform sampler2D tAg,tAn,tGrime; uniform float uWetK,uHW,uFray; uniform vec3 uDustC; float rPud; float rNear; vec4 rAg;')
        .replace('#include <map_fragment>', `${hole ? HOLE.cut('vRW') : ''}
          #include <map_fragment>
          ${NEW ? `{ float X=(vMapUv.x-0.5)*2.0*uHW, A=abs(X), w=max(fwidth(X),0.012), dash=step(fract(vMapUv.y*40.0/9.0),0.5);
            float ln=(1.0-smoothstep(0.075,0.075+w,abs(A-uHW+0.55)))+(1.0-smoothstep(0.065,0.065+w,A))*dash; vec3 nw=uTar*uTar*0.62; diffuseColor.rgb=mix(diffuseColor.rgb,mix(nw,vec3(0.72,0.71,0.66),clamp(ln,0.0,1.0)*0.9),vNew); }` : ''}
          { vec2 p=vRW.xz; float d=length(vViewPosition); rNear=clamp(1.0-d/26.0,0.0,1.0); rAg=texture2D(tAg,p*${dirt ? '0.31' : '0.83'}); vec4 g1=texture2D(tGrime,p*0.031), g2=texture2D(tGrime,p*0.0071+0.4), g3=texture2D(tGrime,p*0.13+0.7);
            float ag=dot(rAg.rgb,vec3(0.333)); diffuseColor.rgb*=mix(1.0,0.62+ag*${dirt ? '1.5' : '1.9'},0.55*rNear+0.12);
            diffuseColor.rgb*=0.74+0.40*g2.a; diffuseColor.rgb*=1.0-0.34*smoothstep(0.35,0.75,g1.r)*g3.a; diffuseColor.rgb*=0.88+0.24*g3.a;
            float e=min(vMapUv.x,1.0-vMapUv.x)*2.0*uHW;
            if(vEdge.x<-0.001&&vEdge.y<=0.0) discard;
            if(vEdge.y>0.0&&vEdge.x<2.2){ vec4 g4=texture2D(tGrime,p*0.41+0.2); // the edge: long bays, bites, and stone by stone at the lip
              e=vEdge.x+uFray*vEdge.y*((g3.r-0.5)*2.4+(g4.a-0.5)*${dirt ? '1.5' : '1.9'}+(ag-0.45)*${dirt ? '1.3' : '0.35'})${dirt ? '; { vec2 gr=floor(p*55.0); e-=0.42*fract(sin(dot(gr,vec2(12.98,78.23)))*43758.5)*rNear; }' : ';'} if(e<0.0) discard;
              ${dirt ? '' : 'diffuseColor.rgb*=mix(1.0,0.45+0.55*smoothstep(0.0,0.07,e),rNear);'} }
            float du=smoothstep(2.4,0.1,e+(g3.r-0.5)*2.2)*0.75+smoothstep(0.55,0.8,g2.r*0.6+g1.a*0.45)*0.35; diffuseColor.rgb=mix(diffuseColor.rgb,uDustC*(0.7+0.5*g3.a),clamp(du,0.0,0.85)*(1.0-uWetK*0.6)${NEW ? '*(1.0-0.92*vNew)' : ''});
            rPud=uWetK*smoothstep(0.50,0.38,g1.a*0.55+g2.a*0.3+(1.0-g1.r)*0.18); diffuseColor.rgb*=1.0-0.42*uWetK-0.25*rPud; }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          ${NEW ? 'roughnessFactor=mix(roughnessFactor,0.72,vNew);' : ''} roughnessFactor=clamp(roughnessFactor+(rAg.a-0.5)*0.22*rNear,0.0,1.0); roughnessFactor=mix(roughnessFactor,0.24,uWetK*0.85); roughnessFactor=mix(roughnessFactor,0.03,rPud);`)
        .replace('#include <normal_fragment_maps>', `vec3 rN0=normal;
          #include <normal_fragment_maps>
          ${NEW ? 'normal=normalize(mix(normal,rN0,vNew));' : ''}
          { vec2 an=(texture2D(tAn,vRW.xz*${dirt ? '0.31' : '0.83'}).xy*2.0-1.0)*${dirt ? '0.7' : '0.55'}*rNear; normal=normalize(normal+(viewMatrix*vec4(an.x,0.0,-an.y,0.0)).xyz); normal=normalize(mix(normal,rN0,rPud*0.96+uWetK*0.25)); }`);
    };
    mat.customProgramCacheKey = () => `road|${dirt}|${!!NEW}|${!!canSink(def.id)}`; this.roadMat = mat; t.disposables.push(mat);
    const N = t.N, CH = 60, hw = t.halfWidth, X = [-1, -0.5, 0, 0.5, 1], out = [0.15, 0.7, 1.6];
    // past the laid edge the surface runs on, draped over the verge, and the shader decides where it gives up
    const firm = (i) => t.isOnBridge(i * t.ds) || t.isInTunnel(i * t.ds) || (NEW && fresh(i / (N - 1))), torn = new Float32Array(N).fill(1);
    const fresh = (f) => (NEW.includes(def.zones.find((z) => f >= z.from && f <= z.to)?.kind) ? 1 : 0);
    for (let i = 0; i < N; i++) if (firm(i)) for (let j = -8; j <= 8; j++) if (torn[i + j] !== undefined) torn[i + j] = Math.min(torn[i + j], Math.max(0, Math.abs(j) - 1) / 7);
    for (let c0 = 0; c0 < N - 1; c0 += CH) {
      const c1 = Math.min(c0 + CH, N - 1), P = [], U = [], I = [], Nn = [], F = [], E = [];
      for (let i = c0; i <= c1; i++) {
        const s = t.samples[i], p = t.samples[Math.max(0, i - 1)], n = t.samples[Math.min(N - 1, i + 1)], sl = (n.y - p.y) / (2 * t.ds), il = 1 / Math.hypot(1, sl);
        for (const x of X) { P.push(s.x - s.nx * hw * x, s.y + 0.02 - 0.05 * x * x, s.z - s.nz * hw * x); U.push((x + 1) / 2, (i * t.ds) / 40); Nn.push(-sl * s.tx * il, il, -sl * s.tz * il); if (NEW) F.push(fresh(i / (N - 1))); E.push(hw * (1 - Math.abs(x)), torn[i]); }
        if (i > c0) for (let k = 0; k < 4; k++) { const o = (i - c0) * 5 + k, q = o - 5; I.push(q, q + 1, o, q + 1, o + 1, o); }
      }
      if (fray) for (const side of [1, -1]) {
        const v0 = P.length / 3;
        for (let i = c0; i <= c1; i++) {
          const s = t.samples[i], o = ((i - c0) * 5 + (side > 0 ? 0 : 4)) * 3; // X runs the other way round than the sides do
          for (const e of [0, ...out]) {
            const d = hw + e; P.push(s.x + s.nx * d * side, e ? vergeAt(s, d, side, hw) + 0.018 : s.y - 0.03, s.z + s.nz * d * side); Nn.push(Nn[o], Nn[o + 1], Nn[o + 2]); if (NEW) F.push(fresh(i / (N - 1)));
            U.push(side > 0 ? e / W : 1 - e / W, (i * t.ds) / 40); E.push(-e, torn[i]);
          }
          if (i > c0 && torn[i] + torn[i - 1] > 0) for (let k = 1; k < 4; k++) { const v = v0 + (i - c0) * 4 + k, a = v - 5, b = v - 4, c = v - 1; if (side > 0) I.push(a, c, b, b, c, v); else I.push(a, b, c, b, v, c); }
        }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(E, 2));
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); if (NEW) g.setAttribute('aNew', new THREE.Float32BufferAttribute(F, 1));
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.layers.enable(1); scene.add(m); t.disposables.push(g);
    }
  }

  // sweep a strip of kit quads along the road between two offset curves
  sweep(i0, i1, fA, fB, col, surf, { step = 2, flip = false, mat = 'kit', skip = 0, two = false, tile = 0 } = {}) {
    const S0 = this.t.samples, K = this.kit;
    for (let i = i0; i < i1; i += step) {
      if (skip && this.r() < skip) continue;
      const a = S0[i], b = S0[Math.min(i1, i + step)], A = fA(a), Bq = fA(b), D = fB(b), E = fB(a);
      K.stretch(a.s);
      const uv = tile ? [[a.s / tile, 0], [b.s / tile, 0], [b.s / tile, 1], [a.s / tile, 1]] : null;
      if (!flip || two) K.quad(mat, A, Bq, D, E, col, surf, uv);
      if (flip || two) K.quad(mat, Bq, A, E, D, col, surf, uv ? [uv[1], uv[0], uv[3], uv[2]] : null);
    }
  }
  off(d, h) { return (s) => [s.x + s.nx * d, s.y + h, s.z + s.nz * d]; }

  // -------------------------------------------------------------- furniture
  // metres from the middle to where a rider has no business any more, on this side
  edge(i, side) { const t = this.t, q = t.samples[Math.max(0, Math.min(t.N - 1, i))]; return Math.min(side > 0 ? q.wallL : q.wallR, t.wallDist); }
  // a board on two legs stands clear of the lane, and nobody rides through it
  board(i, side, tex, pw, ph, y) {
    const hw = this.t.halfWidth, e = this.edge(i, side), dirt = this.t.def.surface === 'dirt', off = dirt || e < hw + 1.2;
    this.sign(i, side, tex, pw, ph, y, true, off ? Math.max(hw + 1.9, e + 0.2 + pw / 2) : hw + 1.25 + pw / 2); if (!off) this.closeOff(i, side, hw + 1.1, 4);
  }
  sign(i, side, tex, pw, ph, y, two, d = this.t.halfWidth + 1.9) {
    const sm = this.t.samples[Math.max(0, Math.min(this.t.N - 1, i))], K = this.kit, r = this.r, x = sm.x + sm.nx * d * side, z = sm.z + sm.nz * d * side, ry = sm.angle + Math.PI, tl = (r() - 0.5) * 0.16;
    K.stretch(sm.s); K.at(x, sm.y - 0.25, z, ry, () => { for (const px of two ? [-pw * 0.38, pw * 0.38] : [0]) K.beam([px, -0.3, -0.07], [px, y + ph / 2 + 0.2, -0.07], 0.09, { surf: S.rust }); K.box('kit', pw, ph, 0.05, { y: y - ph / 2 + 0.25, z: -0.03, col: COL.steel, surf: S.rust }); }, 0, tl);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), lam({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: this.t.def.night ? 0.25 : 0.03 }, { rust: 0.35, amt: 0.8, dust: 0 }));
    m.position.set(x, sm.y - 0.25, z); m.rotation.set(0, ry, tl, 'YXZ'); m.translateY(y + 0.25); m.receiveShadow = true; this.scene.add(m);
  }
  canvas(w, h, draw) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); draw(g, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${45 + this.r() * 50},${28 + this.r() * 20},14,${0.06 + this.r() * 0.2})`; g.beginPath(); g.ellipse(this.r() * w, this.r() * h, 1 + this.r() * w * 0.05, 1 + this.r() * h * 0.1, this.r() * 3, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.t.disposables.push(t); return t;
  }

  furniture() {
    const t = this.t, K = this.kit, r = this.r, hw = t.halfWidth, N = t.N, ds = t.ds, S0 = t.samples, blocked = (i) => t.isOnBridge(i * ds) || t.isInTunnel(i * ds);
    // chevrons before every sharp bend, outside of the turn
    const chev = {}; for (const left of [true, false]) chev[left] = this.canvas(256, 96, (g) => { g.fillStyle = '#b8921c'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#17130f'; for (let k = 0; k < 3; k++) { const x = 52 + k * 76, d = left ? -1 : 1; g.beginPath(); g.moveTo(x - 16 * d, 14); g.lineTo(x + 16 * d, 48); g.lineTo(x - 16 * d, 82); g.lineTo(x - 16 * d, 60); g.lineTo(x, 48); g.lineTo(x - 16 * d, 36); g.fill(); } });
    for (const bi of t.bends) { const si = bi - Math.round(75 / ds); if (si < 4 || blocked(si) || blocked(bi)) continue; const c = S0[bi].curv, out = Math.sign(c) || 1; this.board(si, out, chev[c < 0], 2.3, 0.9, 1.5); for (const o of [-10, 0, 10]) if (!blocked(bi + o) && r() > 0.2) this.sign(bi + o, out, chev[c < 0], 1.5, 0.6, 1.1, false, t.wallDist + 0.95); }
    // on dirt a long, open bend cannot be held flat out either, and nothing about it says so: a board before it, two arrows along it
    if (t.def.surface === 'dirt') for (let i = 4; i < N - 4; i++) { const c0 = Math.sign(S0[i].curv), on = (j) => Math.abs(S0[j].curv) > 1 / 560 && Math.sign(S0[j].curv) === c0; if (!on(i)) continue; let j = i; while (j < N - 4 && on(j)) j++; const a = i, b = j; i = j; if ((b - a) * ds < 130 || t.bends.some((q) => q > a - 30 && q < b + 15)) continue;
      const si = a - Math.round(45 / ds); if (si < 4 || blocked(si)) continue; this.board(si, c0, chev[c0 < 0], 2.3, 0.9, 1.5); for (const f of [0.3, 0.6]) { const q = Math.round(a + (b - a) * f); if (!blocked(q)) this.sign(q, c0, chev[c0 < 0], 1.5, 0.6, 1.1, false, t.wallDist + 0.95); } (this.sweeps ||= []).push(Math.round(a * ds) + '-' + Math.round(b * ds)); }
    // guardrails: W-beam on posts, with torn and buckled sections. The
    // physics corridor was already narrowed for them by Track
    for (const [a, b, side] of t.def.ownRails ? [] : t.rails) { // ownRails: the scenery draws them (worlds/launchModel.js)
      const D = (q) => ((side > 0 ? q.wallL : q.wallR) + 0.17) * side, on = (x, y) => (q) => { const d = D(q) + x; return [q.x + q.nx * d, q.y + y, q.z + q.nz * d]; }; // its ends bend out of the way, as far as the rider may go there
      const prof = [[0.40, 0.05], [0.48, -0.02], [0.56, 0.05], [0.64, -0.02], [0.72, 0.05]], rust = hex(0x70604f);
      for (let k = 0; k < 4; k++) for (const f of [false, true]) this.sweep(a, b, on(prof[k][1] * side, prof[k][0]), on(prof[k + 1][1] * side, prof[k + 1][0]), rust, S.rust, { flip: f });
      for (let j = a; j <= b; j += 2) { const s = S0[j], d = D(s) + 0.1 * side; K.stretch(s.s); K.beam([s.x + s.nx * d, s.y - 0.5, s.z + s.nz * d], [s.x + s.nx * d, s.y + 0.74, s.z + s.nz * d], 0.12, { col: COL.steel, surf: S.rust }); }
    }
    // delineators and km stones
    if (t.def.surface !== 'dirt') for (let i = 6; i < N; i += Math.round(24 / ds)) { if (blocked(i)) continue; for (const side of [1, -1]) { if (r() < 0.25) continue; const s = S0[i], d = (hw + 1.35) * side; K.stretch(s.s); K.at(s.x + s.nx * d, s.y - 0.3, s.z + s.nz * d, s.angle, () => { K.box('kit', 0.11, 1.05, 0.06, { col: COL.white, surf: S.conc }); K.box('kit', 0.115, 0.16, 0.065, { y: 0.78, col: side > 0 ? hex(0x8c1a10) : COL.yellow, surf: t.def.neon ? [0.4, 0, 0, 5] : [0.3, 0.2, 0, 0.15] }); }, (r() - 0.5) * 0.5, (r() - 0.5) * 0.4); } }
    for (let m = 1000; m < t.length - 200; m += 1000) { const s = t.interpAt(m); if (t.isOnBridge(m) || t.isInTunnel(m)) continue; const d = Math.max(hw + 1.9, this.edge(Math.round(m / ds), -1) + 0.35), x = s.x - s.nx * d, z = s.z - s.nz * d; K.stretch(m); K.at(x, s.y - 0.5, z, s.angle, () => { K.box('kit', 0.42, 1.1, 0.24, { taper: 0.85, col: COL.concL }); K.box('kit', 0.36, 0.2, 0.25, { y: 0.8, col: COL.red, surf: S.paint }); }, 0.05, -0.1); }
    // crosses where riders didn't make it
    for (const bi of [...t.bends].sort((a, b) => Math.abs(S0[b].curv) - Math.abs(S0[a].curv)).slice(0, 4)) { if (blocked(bi)) continue; const s = S0[bi], o = Math.sign(s.curv) || 1, d = Math.max(hw + 2.7, this.edge(bi, o) + 0.6) * o; K.stretch(s.s); K.at(s.x + s.nx * d, s.y - 0.35, s.z + s.nz * d, s.angle + Math.PI, () => { for (let k = 0; k < 1 + r() * 3; k++) K.at(k * 0.7, 0, r() * 0.5, r() - 0.5, () => { K.beam([0, 0, 0], [0, 1.25, 0], 0.09, { col: COL.wood, surf: S.wood }); K.beam([-0.3, 0.88, 0], [0.3, 0.9, 0], 0.08, { col: COL.wood, surf: S.wood }); }, 0, (r() - 0.5) * 0.2); K.rock(0.16, r, { x: 0.2, y: 0.05, col: COL.red }); }); }
    // where the road is taking you
    const name = t.def.banners?.finish || 'FINISH', di = Math.round((t.finishS - 1000) / ds);
    if (di > 0 && !blocked(di)) this.board(di, -1, this.canvas(1024, 256, (g) => { g.fillStyle = '#213f2b'; g.fillRect(0, 0, 1024, 256); g.strokeStyle = '#c4c9b6'; g.lineWidth = 9; g.strokeRect(16, 16, 992, 224); g.fillStyle = '#dde1cf'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 100px Arial'; g.fillText(name, 440, 104, 740); g.font = 'bold 74px Arial'; g.fillText('1', 900, 104); g.font = '48px Arial'; g.fillText('last fuel before town', 512, 194); }), 4.4, 1.1, 2.6);
    // Freight Guild toll, once a stage
    for (let k = 0; k < 8; k++) { const f = 0.52 + k * 0.035, i = Math.round(f * (N - 1)); if (blocked(i) || t.isInVillage(i * ds)) continue; const s = S0[i], d = hw + 2.7; K.stretch(s.s); K.at(s.x - s.nx * d, s.y - 0.3, s.z - s.nz * d, s.angle + Math.PI, () => { K.box('brick', 2.1, 2.5, 2.1, {}); K.box('kit', 2.16, 0.7, 1.4, { y: 1.35, col: COL.black, surf: S.glass, ao: 1 }); K.box('corr', 3.1, 0.12, 3.1, { y: 2.55, rx: 0.06, col: [0.7, 0.5, 0.4] }); for (let j = 0; j < 7; j++) K.beam([1.4 + j * 0.34, 1 + j * 0.76, 1.5], [1.4 + (j + 1) * 0.34, 1 + (j + 1) * 0.76, 1.5], 0.12, { col: j % 2 ? COL.white : COL.red, surf: S.paint }); K.box('kit', 0.5, 1.2, 0.5, { x: 1.4, z: 1.5, col: COL.yellow, surf: S.paint }); }); this.sign(i - 6, -1, this.canvas(512, 128, (g) => { g.fillStyle = '#7a5c38'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#17110a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 60px Arial Black'; g.fillText('TOLL — GUILD ROAD', 256, 66, 480); }), 2.6, 0.65, 2.4, true, hw + 2.7); this.closeOff(i, -1, hw + 1.2, 5, i - 6); break; }
    // the two lines and their banners
    const si = Math.round(88 / ds), fi = Math.min(N - 3, Math.round(t.finishS / ds)); this.line(si); this.arch(si, t.def.banners?.start || 'MOTOMAD'); this.line(fi); this.arch(fi, t.def.banners?.finish || 'FINISH');
  }

  // something solid stands in the verge: the way narrows to it from both ends, along blocks one can see
  closeOff(i, side, lim, n = 5, from = i) {
    const t = this.t, K = this.kit, f = side > 0 ? 'wallL' : 'wallR';
    for (let j = Math.max(0, from - n); j <= Math.min(t.N - 1, i + n); j++) {
      const q = t.samples[j], k = Math.min(1, (n - Math.max(from - j, j - i, 0)) / (n - 1)), w = t.wallDist + (lim - t.wallDist) * k; if (q[f] <= w) continue;
      q[f] = w; q.wallD = Math.min(q.wallD, w); if (k >= 1 || k <= 0) continue; const d = (w + 0.42) * side, tilt = Math.atan2((t.wallDist - lim) / (n - 1), t.ds) * (j < from ? 1 : j > i ? -1 : 0) * -side;
      K.stretch(q.s); K.at(q.x + q.nx * d, q.y - 0.25, q.z + q.nz * d, q.angle + tilt, () => { K.box('kit', 0.56, 0.4, 2.3, { col: COL.concL }); K.box('kit', 0.3, 0.98, 2.24, { col: j % 2 ? COL.concL : hex(0x8a3a22), surf: S.conc }); }, 0.03, 0);
    }
  }

  line(i) {
    const t = this.t, r = this.r, a = t.samples[Math.max(0, i)], b = t.samples[Math.min(t.N - 1, i + 1)], hw = t.halfWidth;
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d'); for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#1b1917' : '#c9c2b2'; g.fillRect(x * 32, y * 32, 32, 32); }
    g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 900; k++) { g.globalAlpha = 0.3 + r() * 0.7; g.beginPath(); g.ellipse(r() * 512, r() * 128, 0.6 + r() * r() * 9, 0.5 + r() * 4, r() * 3, 0, 7); g.fill(); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }), geo = new THREE.BufferGeometry(), p = (s, k) => [s.x + s.nx * hw * k, s.y + 0.035, s.z + s.nz * hw * k];
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...p(a, 1), ...p(a, -1), ...p(b, 1), ...p(b, -1)], 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); geo.setIndex([0, 1, 2, 1, 3, 2]); const q = new THREE.Mesh(geo, m); q.receiveShadow = true; this.scene.add(q); t.disposables.push(geo, m, tex);
  }

  arch(i, label) {
    const t = this.t, K = this.kit, r = this.r, s = t.samples[Math.min(t.N - 1, Math.max(0, i))], w = t.halfWidth + 1.6; for (const side of [1, -1]) this.closeOff(i, side, t.halfWidth + 0.95, 4); K.stretch(s.s);
    K.at(s.x, s.y - 0.3, s.z, s.angle, () => {
      for (const x of [-w, w]) { for (const [a, c] of [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]]) K.beam([x + a, -1, c], [x + a, 8.6, c], 0.11, { col: COL.rust, surf: S.rust }); for (let y = 0; y < 8.4; y += 1.05) for (const c of [-0.45, 0.45]) { K.beam([x - 0.45, y, c], [x + 0.45, y + 1.05, c], 0.06, { surf: S.rust }); K.beam([x + (c > 0 ? 0.45 : -0.45), y, -0.45], [x + (c > 0 ? 0.45 : -0.45), y + 1.05, 0.45], 0.06, { surf: S.rust }); } for (let k = 0; k < 8; k++) K.lathe('kit', [[0.2, 0], [0.42, 0.03], [0.46, 0.13], [0.42, 0.23], [0.2, 0.25]], 10, { x: x + (r() - 0.5) * 0.3 + (k > 4 ? 0.9 : 0), y: (k > 4 ? k - 5 : k) * 0.25, z: -1, col: COL.rubber, surf: S.rubber }); }
      for (const [y, z] of [[8.4, -0.45], [8.4, 0.45], [7.7, 0]]) K.beam([-w - 0.45, y, z], [w + 0.45, y, z], 0.11, { col: COL.rust, surf: S.rust }); for (let x = -w; x < w; x += 0.9) { K.beam([x, 8.4, -0.45], [x + 0.45, 7.7, 0], 0.05, { surf: S.rust }); K.beam([x + 0.45, 7.7, 0], [x + 0.9, 8.4, 0.45], 0.05, { surf: S.rust }); } for (let x = -w + 0.6; x < w; x += 1.4) K.cable([x, 7.7, 0], [x + 0.1, 7.2, 0], 0, 0.015, 1);
    });
    // rugged brown canvas, black stencil
    const tex = this.canvas(1024, 160, (g) => { const gr = g.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, '#86663f'); gr.addColorStop(0.5, '#745634'); gr.addColorStop(1, '#5c4228'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 160); for (let k = 0; k < 500; k++) { g.strokeStyle = r() > 0.5 ? `rgba(35,24,12,${0.04 + r() * 0.12})` : `rgba(215,195,155,${0.03 + r() * 0.08})`; g.lineWidth = 0.5 + r() * 1.8; const x = r() * 1024, y = r() * 160; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 240, y + (r() - 0.5) * 8); g.stroke(); } g.fillStyle = '#120d08'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic bold 110px Arial Black, sans-serif'; g.fillText(label, 512, 84, 940); for (let k = 0; k < 60; k++) { g.strokeStyle = `rgba(116,86,52,${0.3 + r() * 0.4})`; g.lineWidth = 0.6 + r() * 2; const x = r() * 1024, y = r() * 160; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 420, y + (r() - 0.5) * 14); g.stroke(); } g.globalCompositeOperation = 'destination-out'; for (let x = 0; x < 1024; x += 9) { const d = 2 + r() * r() * 26; g.fillRect(x, 160 - d, 9, d); } for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(r() * 1024, r() * 160, 2 + r() * 5, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; });
    const W = (w - 0.7) * 2, geo = new THREE.PlaneGeometry(W, 2.0, 30, 4), P = geo.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k); P.setZ(k, Math.sin(x * 1.7) * 0.09 * (1.2 - y) + Math.sin(x * 0.6 + 1) * 0.08); P.setY(k, y - (1 - Math.pow((2 * x) / W, 2)) * 0.12); } geo.computeVertexNormals();
    for (const f of [0, Math.PI]) { const m = new THREE.Mesh(geo, lam({ map: tex, alphaTest: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: t.def.night ? 0.5 : 0.06 }, { rust: 0, amt: 0.6, dust: 0 })); m.position.set(s.x, s.y + 5.9, s.z); m.rotation.y = s.angle + f; m.castShadow = true; this.scene.add(m); } t.disposables.push(geo);
  }

  fences(scene) {
    const t = this.t, r = this.r, K = this.kit, W = 2048, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), rc = (k) => { const q = 0.6 + r() * 0.7; return `rgb(${(120 - k) * q | 0},${(88 - k) * q | 0},${(64 - k) * q | 0})`; };
    g.lineWidth = 2.6; for (let x = -H; x < W + H; x += 17) for (const d of [1, -1]) { g.strokeStyle = rc(0); g.beginPath(); g.moveTo(x, 44); g.lineTo(x + d * 212, H); g.stroke(); }
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) { const x = r() * W, y = 130 + r() * 130, a = 16 + r() * 46; g.beginPath(); for (let k = 0; k < 9; k++) g.lineTo(x + Math.cos(k * 0.7) * a * (0.6 + r() * 0.7), y + Math.sin(k * 0.7) * a * (0.6 + r() * 0.8)); g.fill(); } g.globalCompositeOperation = 'source-over';
    for (const y of [12, 27, 44]) { g.strokeStyle = rc(20); g.lineWidth = y === 44 ? 6 : 3; g.beginPath(); for (let x = 0; x <= W; x += 32) g.lineTo(x, y + Math.sin(x * 0.03 + y) * 2); g.stroke(); if (y < 40) for (let x = 6; x < W; x += 18 + r() * 12) { g.lineWidth = 2; g.beginPath(); g.moveTo(x - 5, y - 6); g.lineTo(x + 5, y + 6); g.moveTo(x + 5, y - 6); g.lineTo(x - 5, y + 6); g.stroke(); } }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 8; const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, alphaTest: 0.3, roughness: 0.7, metalness: 0.3 }); mat.alphaToCoverage = true; t.disposables.push(tex, mat);
    for (const [si, side] of [[0, 1], [1, -1]]) { const on = this.dress.fence[si]; let P = [], U = [], I = []; const flush = () => { if (I.length) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; scene.add(m); t.disposables.push(geo); } P = []; U = []; I = []; };
      let seg = 0; for (let i = 1; i < t.N; i++) { if (!on[i] || !on[i - 1]) { flush(); seg = 0; continue; } if (seg === 0 && r() < 0.05) { seg = 0; continue; } const a = t.samples[i - 1], b = t.samples[i], k = P.length / 3, la = Math.sin(a.s * 0.13) * 0.16, lb = Math.sin(b.s * 0.13) * 0.16, wa = (t.wallDist + la) * side, wb = (t.wallDist + lb) * side, d = t.wallDist * side; P.push(a.x + a.nx * d, a.y - 0.3, a.z + a.nz * d, b.x + b.nx * d, b.y - 0.3, b.z + b.nz * d, b.x + b.nx * wb, b.y + 2.6, b.z + b.nz * wb, a.x + a.nx * wa, a.y + 2.6, a.z + a.nz * wa); U.push(a.s / 23, 0, b.s / 23, 0, b.s / 23, 1, a.s / 23, 1); I.push(k, k + 1, k + 2, k, k + 2, k + 3); if (i % 2 === 0) { K.stretch(a.s); K.beam([a.x + a.nx * d, a.y - 0.8, a.z + a.nz * d], [a.x + a.nx * wa, a.y + 2.75, a.z + a.nz * wa], 0.075, { round: 5, surf: S.rust }); } if (I.length > 360) flush(); } flush(); }
  }

  // ---------------------------------------------------------------- tunnels
  tunnels() {
    const t = this.t, K = this.kit, r = this.r, w = t.halfWidth + 2.1; for (const T of t.def.tunnels || []) {
      const i0 = Math.max(0, Math.floor(T.from * (t.N - 1))), i1 = Math.min(t.N - 1, Math.floor(T.to * (t.N - 1))), P = [[w, -0.4], [w, 2.6], [w * 0.86, 4.4], [w * 0.5, 5.6], [0, 6.0], [-w * 0.5, 5.6], [-w * 0.86, 4.4], [-w, 2.6], [-w, -0.4]], cc = COL.concD;
      for (let k = 0; k < 8; k++) this.sweep(i0, i1, this.off(...P[k]), this.off(...P[k + 1]), k === 0 || k === 7 ? tone(COL.conc, 0.8) : cc, S.conc, { step: 1, flip: false, two: true });
      for (const side of [1, -1]) { this.sweep(i0, i1, this.off(side * (w - 0.02), 1.15), this.off(side * (w - 0.02), 1.45), COL.yellow, S.paint, { step: 1, two: true, skip: 0.18 }); this.sweep(i0, i1, this.off(side * (w - 0.7), 0.16), this.off(side * w, 0.16), cc, S.conc, { step: 1, two: true }); this.sweep(i0, i1, this.off(side * (w - 0.7), -0.2), this.off(side * (w - 0.7), 0.16), cc, S.conc, { step: 1, two: true }); }
      for (let i = i0 + 1, n = 0; i < i1; i += 2, n++) { const s = t.samples[i]; K.stretch(s.s); K.at(s.x, s.y, s.z, s.angle, () => { for (let k = 0; k < 8; k++) K.beam([P[k][0] * 0.985, P[k][1], 0], [P[k + 1][0] * 0.985, P[k + 1][1], 0], 0.3, { col: COL.concD, surf: S.conc }); for (const [x, y, q] of [[w * 0.8, 4.2, 0.16], [w * 0.74, 4.5, 0.1], [-w * 0.8, 4.2, 0.12]]) K.pipe([[x, y, -t.ds], [x, y, t.ds]], q, 6); if (n % 2 === 0) { const x = n % 4 ? w * 0.42 : -w * 0.42, dead = r() < 0.35; K.box('kit', 0.34, 0.12, 1.7, { x, y: 5.4, col: dead ? COL.dark : hex(0xffc98a), surf: dead ? S.glass : [0.6, 0, 0, 10], ao: 1 }); } if (r() < 0.12) K.at(w * (r() < 0.5 ? 0.86 : -0.86), 0, 0, 0, () => B.rubble(K, r, 1.6, 3, 7, { big: 0.7 })); }); }
      for (const [i, d] of [[i0, -1], [i1, 1]]) { const s = t.samples[i], ow = w + 0.1, X = w + 15; K.stretch(s.s + d); K.at(s.x, s.y, s.z, s.angle + (d < 0 ? Math.PI : 0), () => { const D = 5; for (const q of [-1, 1]) { K.box('kit', X - ow, 13, D, { x: q * (ow + X) / 2, y: -3, z: D / 2 - 1, col: COL.conc }); K.box('kit', 1.6, 12.4, D + 1.4, { x: q * (ow + 1.4), y: -2, z: D / 2 - 1, col: tone(COL.conc, 0.8), taper: 0.92 }); K.at(q * (X - 1), 0, 0, 0, () => K.hull([[D - 1, -3], [D + 11, -3], [D + 11, 0.6], [D - 1, 9]].map((p) => [p[0], p[1]]).reverse().reverse(), 0.5, 0.5, { col: COL.concD, surf: S.conc })); } K.box('kit', ow * 2, 4.6, D, { y: 5.5, z: D / 2 - 1, col: COL.conc }); K.box('kit', X * 2 + 1.5, 1, D + 1.2, { y: 10, z: D / 2 - 1, col: COL.concL }); K.box('kit', ow * 2 + 3, 0.7, 0.5, { y: 5.7, z: D - 0.8, col: COL.concD }); for (let k = 0; k < 14; k++) K.ivy?.((r() - 0.5) * X * 2, 9.4 - r() * 1.4, D - 0.9, 3 + r() * 4, 3 + r() * 4, true); }); }
    }
  }

  // ---------------------------------------------------------------- bridges
  bridges() {
    const t = this.t, K = this.kit, r = this.r, e = t.halfWidth + 0.75; for (const b of t.def.bridges || []) {
      if (b.own) continue; // own: the scenery draws this one
      const i0 = Math.max(0, Math.floor(b.from * (t.N - 1))), i1 = Math.min(t.N - 1, Math.floor(b.to * (t.N - 1))), len = (i1 - i0) * t.ds, steel = hex([0x6b3626, 0x3f5358, 0x5c5548][Math.floor(r() * 3)]), rs = { col: steel, surf: S.rust };
      for (const q of [1, -1]) { this.sweep(i0, i1, this.off(q * (e - 0.75), 0), this.off(q * e, 0), COL.concD, S.conc, { two: true }); this.sweep(i0, i1, this.off(q * (e - 0.32), 0), this.off(q * (e - 0.26), 0.72), COL.conc, S.conc, { two: true }); this.sweep(i0, i1, this.off(q * e, 0), this.off(q * (e - 0.04), 0.72), COL.conc, S.conc, { two: true }); this.sweep(i0, i1, this.off(q * (e - 0.28), 0.72), this.off(q * (e - 0.03), 0.72), COL.concL, S.conc, { two: true }); this.sweep(i0, i1, this.off(q * e, 0), this.off(q * e, -2.6), steel, S.rust, { two: true }); this.sweep(i0, i1, this.off(q * e * 0.4, -0.7), this.off(q * e * 0.4, -2.6), steel, S.rust, { two: true }); for (const y of [1.02]) this.sweep(i0, i1, this.off(q * (e - 0.2), y), this.off(q * (e - 0.1), y + 0.07), steel, S.rust, { two: true, skip: 0.06 }); }
      this.sweep(i0, i1, this.off(e, -0.7), this.off(-e, -0.7), COL.concD, S.conc, { two: true });
      const every = Math.max(1, Math.round(26 / t.ds)); for (let i = i0; i <= i1; i++) { const s = t.samples[i]; K.stretch(s.s); if (i % 2 === 0) K.at(s.x, s.y, s.z, s.angle, () => { for (const q of [-1, 1]) K.beam([q * (e - 0.15), 0.7, 0], [q * (e - 0.15), 1.08, 0], 0.08, rs); for (const q of [-1, 1]) K.beam([q * (e + 0.06), -2.6, 0], [q * (e + 0.06), 0, 0], 0.16, rs); }); if ((i - i0) % every === every >> 1) { const g = this.land.height(s.x, s.z), h = s.y - g; if (h > 4) K.at(s.x, s.y, s.z, s.angle, () => { for (const q of [-1, 1]) K.box('kit', 2.2, h + 2, 2.6, { x: q * e * 0.62, y: -h - 4.4, taper: 0.8, col: COL.conc, ao: 0.6 }); K.box('kit', e * 2 + 1, 1.5, 2.6, { y: -4.1, col: COL.conc }); }); } }
      const at = (f, fn) => { const s = t.interpAt((i0 + (i1 - i0) * f) * t.ds); K.stretch(s.s); K.at(s.x, s.y, s.z, s.angle, () => fn(s)); }; const W = e * 2 + 5.6;
      if (len > 130) { // hanging bridge: two portals and draped cables overhead
        const H = Math.min(74, 26 + len * 0.16), fs = [0.24, 0.76]; for (const f of fs) at(f, (s) => { const g = this.land.height(s.x, s.z) - s.y; for (const q of [-1, 1]) K.box('kit', 3.8, H - g + 4, 4.6, { x: q * W / 2, y: g - 4, taper: 0.66, col: steel, surf: S.rust }); for (let y = 11; y < H; y += (H - 9) / 3) { K.box('kit', W - 1, 2.4, 2.8, { y, col: steel, surf: S.rust }); if (y + (H - 9) / 3 < H + 2) for (const q of [-1, 1]) K.beam([q * (W / 2 - 1.4), y + 2, 0], [-q * (W / 2 - 1.6), y + (H - 9) / 3, 0], 0.9, rs); } });
        const pt = (f, q) => { const s = t.interpAt((i0 + (i1 - i0) * f) * t.ds), d = q * W / 2 * 0.92; const y = f < fs[0] ? 1 + (H - 2) * Math.pow(f / fs[0], 1.35) : f > fs[1] ? 1 + (H - 2) * Math.pow((1 - f) / (1 - fs[1]), 1.35) : H - 1 - (H - 6) * (1 - Math.pow(Math.abs((f - 0.5) / 0.26), 2)); return [s.x + s.nx * d, s.y + y, s.z + s.nz * d, s.s, y]; }; const n = Math.round(len / 7); for (const q of [-1, 1]) { let p = pt(0, q); for (let k = 1; k <= n; k++) { const c = pt(k / n, q); K.stretch(c[3]); K.beam(p, c, 0.46, { round: 6, col: COL.dark, surf: S.rust }); if (c[4] > 2.4 && r() > 0.1) K.beam(c, [c[0], c[1] - c[4] - 0.4, c[2]], 0.09, { col: COL.dark, surf: S.rust }); else if (c[4] > 8) K.beam(c, [c[0] + 0.5, c[1] - c[4] * 0.45, c[2] + 0.3], 0.07, { col: COL.dark, surf: S.rust }); p = c; } }
      } else { // through-truss: ride through the ribs
        const n = Math.max(3, Math.round(len / 8)), H = 8.2, X = e + 0.7, q3 = (f, x, y) => { const s = t.interpAt((i0 + (i1 - i0) * f) * t.ds); return [s.x + s.nx * x, s.y + y, s.z + s.nz * x]; }; for (let k = 0; k < n; k++) { const a = k / n, c = (k + 1) / n, first = k === 0, last = k === n - 1; K.stretch((i0 + (i1 - i0) * a) * t.ds); for (const x of [-X, X]) { if (first) K.beam(q3(a, x, -1), q3(c, x, H), 0.52, rs); else if (last) K.beam(q3(a, x, H), q3(c, x, -1), 0.52, rs); else { K.beam(q3(a, x, H), q3(c, x, H), 0.52, rs); if (r() > 0.08) K.beam(q3(k % 2 ? a : c, x, H), q3(k % 2 ? c : a, x, -0.5), 0.3, rs); } if (k) K.beam(q3(a, x, -1), q3(a, x, H), 0.36, rs); K.beam(q3(a, x, -0.8), q3(c, x, -0.8), 0.5, rs); } if (k) { K.beam(q3(a, -X, H), q3(a, X, H), 0.36, rs); K.beam(q3(a, -X, H - 1.5), q3(a, X, H - 1.5), 0.24, rs); for (let j = 0; j < 4; j++) K.beam(q3(a, -X + j * X / 2, H - 1.5), q3(a, -X + (j + 1) * X / 2, H), 0.12, rs); } if (!first && !last) { K.beam(q3(a, -X, H), q3(c, X, H), 0.16, rs); K.beam(q3(a, X, H), q3(c, -X, H), 0.16, rs); } }
      }
    }
  }

  // night city: signs that outlived their owners
  neon() {
    const t = this.t, K = this.kit, r = this.r, cols = [0xff1f5a, 0x18c8ff, 0xffa020, 0x9a2aff, 0xff2a1a, 0x20ff9a].map(hex); const lit = [0.5, 0, 0, 7];
    for (let s = 60; s < t.length - 60; s += 11) { const side = r() < 0.5 ? 1 : -1, D = t.plan.find((d) => s >= d.a && s < d.b); if (t.isInTunnel(s) || t.isOnBridge(s) || (D && !D.urban && r() < 0.75)) continue; const m = t.interpAt(s), dd = t.wallDist + 3.2 + r() * 2.4, x = m.x + m.nx * dd * side, z = m.z + m.nz * dd * side; if (this.land.query(x, z).d < t.wallDist + 1.5) continue; K.stretch(s); const c = cols[Math.floor(r() * 6)], c2 = cols[Math.floor(r() * 6)]; K.at(x, m.y, z, Math.atan2(-m.nx * side, -m.nz * side), () => { const y = 4 + r() * 16; if (r() < 0.55) { const h = 5 + r() * 9; K.box('kit', 0.35, h, 1.7, { y, col: COL.black }); for (const q of [-1, 1]) for (let k = 0; k < h - 1.2; k += 1.45) { K.box('kit', 0.06, 0.95, 1.05, { x: q * 0.2, y: y + 0.5 + k, col: r() < 0.16 ? COL.dark : c, surf: r() < 0.16 ? S.glass : lit, ao: 1 }); K.box('kit', 0.07, 0.42, 0.42, { x: q * 0.205, y: y + 0.75 + k, col: COL.black, ao: 1 }); } K.beam([0, y + 1, -0.8], [0, y + 1, -4], 0.12); K.beam([0, y + h - 1, -0.8], [0, y + h - 1, -4], 0.12); } else { const w = 4 + r() * 7; K.box('kit', w, 1.9, 0.3, { y, col: COL.black }); for (let k = 0; k < 3; k++) K.box('kit', w * (0.4 + r() * 0.5), 0.09, 0.08, { x: (r() - 0.5) * w * 0.1, y: y + 0.35 + k * 0.5, z: 0.18, col: k === 1 ? c2 : c, surf: lit, ao: 1 }); for (const y1 of [y + 0.05, y + 1.8]) K.box('kit', w, 0.05, 0.06, { y: y1, z: 0.18, col: c, surf: lit, ao: 1 }); } }); }
  }

  // the depth of a forest: real trees near the road, then ranks of cut-out
  // timber, photographed from the very same models, closing off whatever lies
  // behind
  treeWalls(scene, renderer) {
    const W = this.dress.walls; if (!W.length) return;
    const t = this.t, land = this.land, r = this.r, kinds = {};
    for (const w of W) (kinds[w.burnt ? 'burnt' : 'live'] ||= []).push(w);
    for (const k in kinds) {
      const { texture, w: tw, h: th } = this.flora.wall(renderer, k === 'burnt' ? ['charA', 'charB', 'charB', 'deadB'] : this.dress.timber());
      const mat = new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, metalness: 0 });
      t.disposables.push(texture, mat);
      for (const { D } of kinds[k]) for (const side of [1, -1]) for (const [dd, hs] of [[30, 0.8], [52, 1.0], [80, 1.25]]) {
        const P = [], U = [], N = [], I = [], off = r() * 9; let prev = null, n = 0;
        for (let s = D.a + 4; s <= D.b - 4; s += 9) {
          const m = t.interpAt(s), d = t.wallDist + dd + Math.sin(s * 0.05 + off) * 6 + r() * 3, x = m.x + m.nx * d * side, z = m.z + m.nz * d * side;
          const ok = !t.isOnBridge(s) && !t.isInTunnel(s) && land.query(x, z).d > t.wallDist + dd * 0.7 && !this.dress.solid0.some((o) => Math.hypot(x - o[0], z - o[1]) < o[2]);
          if (!ok) { prev = null; continue; }
          const y = land.height(x, z) - 1.2, h = th * hs * (0.9 + 0.2 * Math.sin(s * 0.021 + off)), u = s / tw + off;
          P.push(x, y, z, x + m.nx * side * 0.6, y + h, z + m.nz * side * 0.6); U.push(u, 0, u, 1); for (let q = 0; q < 2; q++) N.push(-m.nx * side * 0.6, 0.8, -m.nz * side * 0.6);
          if (prev !== null) I.push(prev, n, prev + 1, prev + 1, n, n + 1); prev = n; n += 2;
        }
        if (!I.length) continue;
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
        const me = new THREE.Mesh(g, mat); me.receiveShadow = true; scene.add(me); t.disposables.push(g);
      }
    }
  }

  // smouldering spots: camera-facing flames plus a leaning smoke column
  fires(scene) {
    const F = this.dress.fire || []; if (!F.length) return; const n = F.length, P = new Float32Array(n * 2 * 3), g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const K0 = new Float32Array(n * 2);
    F.forEach((f, i) => { P.set([f.x, f.y, f.z, f.x, f.y, f.z], i * 6); K0[i * 2] = 0; K0[i * 2 + 1] = 1; }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 3)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(K0, 1)); g.instanceCount = n * 2;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: shared.time, uFog: { value: this.fog0 }, uFar: this.farU || { value: scene.fog.far }, uLit: { value: new THREE.Color(this.look.sky.dark) } },
      vertexShader: `attribute vec3 aP; attribute float aK; varying vec2 vU; varying float vK,vS,vD; void main(){ vU=uv; vK=aK; vS=fract(aP.x*.37+aP.z*.71)*10.; float h=aK>.5?26.+fract(vS)*18.:2.6; float w=aK>.5?13.:2.2; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec3 p=aP+r*position.x*w+vec3(0.,uv.y*h,0.); vec4 v=viewMatrix*vec4(p,1.); vD=length(v.xyz); gl_Position=projectionMatrix*v; }`,
      fragmentShader: `precision highp float; varying vec2 vU; varying float vK,vS,vD; uniform float uTime,uFar; uniform vec3 uFog,uLit; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); } float fb(vec2 p){ return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+7.)*.15+n(p*8.7)*.08; }
        void main(){ vec2 u=vU; float t=uTime; float fog=1.-exp(-pow(vD/(uFar*.74),1.45)); if(vK<.5){ float f=fb(vec2(u.x*3.2+vS,u.y*2.1-t*1.9)); float x=abs(u.x-.5)*2.; float a=smoothstep(.0,.55,f*1.25-u.y*.72-x*x*.95+.12); a*=smoothstep(0.,.06,u.y); vec3 c=mix(vec3(1.6,.22,.02),vec3(4.5,2.1,.5),a*a)*a; gl_FragColor=vec4(c*2.2*(1.-fog),a*.25); }
        else { float w=.10+.36*u.y; float cx=.5+.28*u.y*u.y+.05*sin(t*.35+vS+u.y*4.)*u.y; float x=abs(u.x-cx)/w; float f=fb(vec2(u.x*4.+vS,u.y*4.6-t*.33)+fb(vec2(u.x*3.,u.y*3.-t*.2))*.9); float a=smoothstep(1.05,.2,x+(f-.5)*1.5)*(1.-smoothstep(.35,1.,u.y))*smoothstep(0.,.05,u.y)*.72; vec3 c=mix(uLit*.22,uLit*.9,smoothstep(.3,.75,f)); c+=vec3(1.1,.28,.05)*exp(-u.y*22.); c=mix(c,uFog,clamp(fog+.1,0.,1.)); gl_FragColor=vec4(c*a,a); } }` });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 3; scene.add(me); this.t.disposables.push(g, m, q);
  }

  // ---- per frame ----------------------------------------------------------
  update(cam, focus, dt, s = 0) {
    shared.time.value += Math.min(dt, 0.1);
    for (const f of this.dress.movers || []) f(shared.time.value, s, cam, dt); // scenery that moves (worlds/launch*.js)
    const M = this.mood, z = ZONE_MOODS[this.t.zoneAt(s / this.t.length)] || null, k = 1 - Math.exp(-dt * 0.9), L = this.look, night = !!this.t.def.night;
    M.k += ((z ? z.k * (night ? 0.2 : 1) : 0) - M.k) * k; M.dense += ((z ? z.dense : 1) - M.dense) * k; M.sun += ((z ? z.sun : 1) - M.sun) * k; M.amb += ((z ? z.amb : 1) - M.amb) * k;
    if (z) { this._c.set(z.fog); if (night) this._c.multiplyScalar(0.1); if (M.k < 0.02) M.fog.copy(this._c); else M.fog.lerp(this._c, k); }
    this.scene.fog.near = 60 * M.dense * Math.min(1, 0.3 + 0.7 * lvl.far); this.scene.fog.color.copy(this.fog0).lerp(M.fog, M.k);
    const u = this.sky.mat.uniforms; u.uFogC.value.copy(this.scene.fog.color); u.uMix.value = Math.min(1, M.k * 1.4 + (M.dense - 1) * 0.4); 
    const d = this.dim; this.sun.intensity = L.sunK * M.sun * (1 - 0.9 * d); shared.bounce.value.copy(this.floor).multiplyScalar(this.sun.intensity); this.scene.environmentIntensity = L.env * M.amb * (1 - 0.7 * d);
    if (this.head) this.head.intensity = night ? 520 : 420 * d;
    // shadow frustum rides ahead of the bike, snapped to whole texels
    const sun = this.sun, R = this.shR, sm = this.R.shadowMap; this._f.set(focus.tx ?? 0, 0, focus.tz ?? 1); this._v.set(focus.x, focus.y, focus.z).addScaledVector(this._f, R * 0.62);
    // at a low detail the map stays as it is until the road has moved on under it, and only what stands still is in it
    const v = this._v; if (lvl.still) { sm.autoUpdate = false; if ((v.x - this._sx) ** 2 + (v.z - this._sz) ** 2 < lvl.still * lvl.still) return; this._sx = v.x; this._sz = v.z; sm.needsUpdate = true; } else sm.autoUpdate = true;
    const cm = sun.shadow.camera; sun.target.position.set(0, 0, 0); sun.position.copy(this.sky.sunDir); sun.updateMatrixWorld(); cm.position.copy(sun.position); cm.up.set(0, 1, 0); cm.lookAt(0, 0, 0); this._q.copy(cm.quaternion).invert(); this._v.applyQuaternion(this._q); const tx = (2 * R) / sun.shadow.mapSize.x; this._v.x = Math.round(this._v.x / tx) * tx; this._v.y = Math.round(this._v.y / tx) * tx; this._v.applyQuaternion(cm.quaternion);
    sun.target.position.copy(this._v); sun.position.copy(this._v).addScaledVector(this.sky.sunDir, 420); sun.target.updateMatrixWorld();
  }

  // once a frame, with the camera where it will really be: how much of what is out there to send
  view(camera, focus = camera.position) { // focus: what the plants are thinned out around
    const F = this.scene.fog, want = sight(this.t.def.fogDist) * this.haze; if (F.far !== want) F.far = this.farU.value = Math.abs(F.far - want) < 0.5 ? want : F.far + (want - F.far) * 0.04; // the haze closes in, it does not jump
    const far = (F.far / this.haze) * 1.04; if (Math.abs(camera.far - far) > 0.01) { camera.far = far; camera.updateProjectionMatrix(); }
    this.kit.heap.view(camera, lvl.kit); this.land.view(camera, lvl.land, lvl.soft); this.flora.update(focus);
  }

  // called round the shadow pass (lod.js)
  shade(on) {
    if (!on) { for (const o of this._off || []) o.visible = true; this._off = null; return; } if (!lvl.still) return;
    this._off = this.scene.children.filter((o) => o.visible && !o.isLight && (!lvl.sun || !this.still.has(o))); for (const o of this._off) o.visible = false;
  }

  // size and reach of the shadow map, by the detail setting
  setSun() {
    const sh = this.sun.shadow, ms = Math.max(256, Math.min(lvl.sun, this.fine ? 4096 : 2048)), R = (this.shR = this.fine ? lvl.reach : Math.min(lvl.reach, 60));
    if (sh.mapSize.x !== ms) { sh.map?.dispose(); sh.map = null; sh.mapSize.set(ms, ms); } Object.assign(sh.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 760 }); sh.camera.updateProjectionMatrix(); this._sx = 1e9; if (this.kit?.heap) this.kit.heap.texel = (R * 2 / ms) * [0, 7, 2, 1.2][lvl.rank]; // a cable thinner than a dot of the map would come out as a row of dots
  }

  headlight(x, y, z, heading) { if (!this.head) return; const sx = Math.sin(heading), cz = Math.cos(heading); this.head.position.set(x + sx * 0.9, y + 1.0, z + cz * 0.9); this.head.target.position.set(x + sx * 24, y - 0.4, z + cz * 24); this.head.target.updateMatrixWorld(); }

  dispose() { restoreFog(); shared.bounce.value.set(0); this.bakery.dispose(); this.sky.dispose(); this.flora.dispose(); this.sun.shadow.map?.dispose(); this.scene.environment = null; }
}
const tone = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
