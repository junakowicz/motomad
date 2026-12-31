import * as THREE from 'three';
import { retire } from '../retire.js';
import { SurfaceBakery } from '../surfaces.js';
import { Sky } from '../sky.js';
import { getLook } from '../looks.js';
import { shared, installFog, restoreFog, lam } from '../materials.js';
import { vnoise } from '../terrain.js';
import { Kit } from '../kit.js';
import { Flora } from '../flora.js';
import { PostFX } from '../post.js';
import { GroundDepth, RoadDust, SparkGlints, ExplosionFX, GroundStamps } from '../fx.js';
import { MuzzleFX } from '../ride.js';
import { plate } from '../towns.js';
import { HubWorld, TownBuilder } from '../hub.js';
import { loadSettings, fitPixels } from '../settings.js';
import { now as lvl, useLevel, levelOf, learnTown, giveUp, Governor, sunTurn, sunLines } from '../detail.js';
import { lens, shadowGate } from '../lod.js';
import { Gore } from '../wounds.js';
import { onFoot } from '../voxel.js';
import { STEP, W, at, under } from './hex.js';
import { CORNER, PLACES, buildPit } from './pit.js';
import { buildOpen, hang, openPlace } from './open.js';
import { castOf, crowdOf, park } from './cast.js';

// ---------------------------------------------------------------------------
// The pit as you see it: the same air, sun, surfaces and people as the towns
// (HubWorld lends its ground, its fires and its dust), a lens you can turn, and
// chalk on the ground for where you can go. It knows the ground plan and who is
// in it, but no rules: stage.js tells it what happened and bout.js what to draw.
// ---------------------------------------------------------------------------
const FOV = 27, PITCH = 0.62, ROW = STEP * Math.sqrt(3) / 2, HOLES = 12, BACK = 1.03;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, ease = (k, dt) => 1 - Math.exp(-dt * k);

// what stands between the lens and the fight: walls on the near side end at chest height, and there
// is a hole in anything tall in front of somebody. What gives cover stays whole
function opened(mat, U) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCut;').replace('#include <fog_vertex>', `#include <fog_vertex>
      { vec4 cq=vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        cq=instanceMatrix*cq;
      #endif
      vCut=(modelMatrix*cq).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCut; uniform vec4 uHole[${HOLES}]; uniform vec3 uLens; uniform vec2 uNear;`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if(vCut.y>${BACK.toFixed(2)}){ float ck=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(ck<smoothstep(8.2,9.6,dot(vCut.xz,uNear))) discard;
        for(int i=0;i<${HOLES};i++){ vec4 q=uHole[i]; if(q.w<=0.) continue; vec3 cd=vCut-q.xyz, cv=normalize(uLens-q.xyz); float ct=dot(cd,cv); if(ct>.5&&ck>smoothstep(q.w*.62,q.w,length(cd-cv*ct))) discard; } }`);
  };
  mat.customProgramCacheKey = () => `pit|${key}`;
}

// chalk on the ground. One texel for every hex: [can walk there, path 1 or the end of it 2, about to blow 1 or would 2, whose: 1 yours, 2 theirs, 4 the one of yours who has the turn]
const GRID_V = 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }';
const GRID_F = `varying vec2 vP; uniform sampler2D tH; uniform float uT,uK,uOn;
  vec4 T(vec2 h){ return floor(texture2D(tH,(h+32.5)/64.)*255.+.5); }
  float n1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(n1(i),n1(i+vec2(1,0)),f.x),mix(n1(i+vec2(0,1)),n1(i+vec2(1,1)),f.x),f.y); }
  float bar(float e,float a,float b){ float w=fwidth(e)*.8; return smoothstep(a-w,a+w,e)*(1.-smoothstep(b-w,b+w,e)); }
  void main(){
    float r=vP.y/${ROW.toFixed(6)}, q=vP.x/${STEP.toFixed(2)}-r*.5; vec3 c=vec3(q,r,-q-r), k=floor(c+.5), d=abs(k-c); if(d.x>d.y&&d.x>d.z) k.x=-k.y-k.z; else if(d.y>d.z) k.y=-k.x-k.z;
    vec2 h=k.xy, o=vP-vec2(${STEP.toFixed(2)}*(h.x+h.y*.5),${ROW.toFixed(6)}*h.y); float a=floor(atan(o.y,o.x)/1.0471976+.5), an=a*1.0471976, e=${(STEP / 2).toFixed(2)}-dot(o,vec2(cos(an),sin(an))); int m=int(mod(a+6.,6.));
    vec2 nb=h+(m==0?vec2(1,0):m==1?vec2(0,1):m==2?vec2(-1,1):m==3?vec2(-1,0):m==4?vec2(0,-1):vec2(1,-1)); vec4 t=T(h), u=T(nb); float l=length(o), chalk=smoothstep(.2,.55,ns(vP*17.)*.7+ns(vP*5.+3.)*.45), A=0.; vec3 C=vec3(.86,.82,.72);
    if(t.r>.5){ A=max(A,bar(e,.0,.022)*.2); if(u.r<.5) A=max(A,bar(e,.02,.075)*.72); }
    if(t.g>.5&&t.g<1.5) A=max(A,(1.-smoothstep(.1,.14,l))*.85);
    if(t.g>1.5){ A=max(A,bar(e,.07,.15)); C=vec3(.98,.93,.8); }
    if(t.b>.5){ float s=smoothstep(.42,.5,abs(fract((vP.x+vP.y)*1.35+(t.b<1.5?uT*.35:0.))-.5)+.18), b=(u.b<.5?bar(e,.02,.11):0.); float A2=max(s*(t.b<1.5?.5:.22),b*(t.b<1.5?.95:.6)); C=mix(C,vec3(1.,.36,.08),step(A,A2)); A=max(A,A2); }
    if(t.a>.5){ float R=bar(l,.47,.54); vec3 K=t.a<1.5?vec3(.86,.82,.72):vec3(.92,.2,.1); if(t.a>3.5){ K=vec3(1.,.66,.16); float g=.55+.05*sin(uT*4.); R=max(bar(l,g-.1,g),bar(l,.3,.33)*.6); } else if(t.a>2.5) R*=.5; else if(t.a>1.5) R*=step(.16,abs(fract(atan(o.y,o.x)/1.5707963+.25*uT*.6)-.5)*2.-.3)+.0; C=mix(C,K,step(A,R)); A=max(A,R*.95); }
    A*=uOn*mix(.35,1.,chalk); if(A<.01) discard; gl_FragColor=vec4(C*uK,A);
  }`;

export class BrawlWorld {
  constructor(container, { town = 'ember', ground, hue, title, fight, you, mates = [], host = null, watchers = 3, story = null }) { // ground.open: by a road, and story says what happened there (open.js)
    onFoot(true); this.container = container; this.disp = []; this.G = ground; this.fight = fight;
    const C = (this.def = ground.open ? openPlace(town, story) : PLACES[town] || PLACES.ember), handheld = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820, set = loadSettings(); useLevel(levelOf(set, true)); const q = (this.q = handheld || lvl.rank < 1 ? 0 : 2);
    const R = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }));
    this.pr = Math.min(window.devicePixelRatio, q ? 1.5 : 1.25); this.prCap = this.pr; this.res = set.res; if (this.res === 'auto' && lvl.lines) this.pr = Math.min(this.pr, lvl.lines / (container.clientHeight || innerHeight)); this.up = { renderer: R, auto: set.detail === 'auto', res: this.res }; this.gov = new Governor((k) => this.stepDown(k)); this.n = 0; R.shadowMap.enabled = true; R.shadowMap.type = lvl.rank > 1 ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap; R.toneMapping = THREE.NoToneMapping; container.appendChild(R.domElement);
    const scene = (this.scene = new THREE.Scene());

    // ---- air and light: the town's own
    const look = (this.look = getLook(C.look)); look.sky.az = C.sun[0]; look.sky.el = C.sun[1];
    const bk = (this.bakery = new SurfaceBakery(R, { size: q ? lvl.bake : Math.min(512, lvl.bake) })), grime = bk.get('grime', { relief: 0.03, metres: 3 });
    shared.grime.value = grime.map; shared.keepAlpha.value = 0; shared.time.value = 0; shared.wet.value = C.wet || 0; shared.dust.value.set(look.ground.soil).multiplyScalar(0.62);
    const sky = (this.sky = new Sky(R, look, { seed: 3.1, night: !!C.night })); installFog(sky.sunDir, sky.sunGlow, 9);
    scene.fog = new THREE.Fog(sky.fogColor.clone(), 60, C.night ? 210 : 300); scene.environment = sky.env; scene.environmentIntensity = look.env * (C.night ? 2.2 : 0.85); scene.add(sky.dome);
    const sun = (this.sun = new THREE.DirectionalLight(look.sun, look.sunK * (C.night ? 1.6 : 1))); sun.castShadow = true; sun.shadow.mapSize.setScalar(q ? Math.min(2048, sunLines()) : 1024); Object.assign(sun.shadow.camera, { left: -SHADE, right: SHADE, top: SHADE, bottom: -SHADE, near: 1, far: 200 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 1.8; scene.add(sun, sun.target);
    const fill = (this.fill = new THREE.DirectionalLight(C.night ? 0x7f9cff : sky.fogColor.clone().lerp(new THREE.Color(1, 1, 1), 0.5), C.night ? 0.5 : 0.9)); scene.add(fill); // sky bounce from the lens side

    // ---- the place
    this.fires = []; HubWorld.prototype.land.call(this, bk, grime); this.trodden();
    const kit = new Kit(bk, null, { night: !!C.night }), flora = (this.flora = new Flora(R, look, { dir: sky.sunDir, color: new THREE.Color(look.sun).multiplyScalar(look.sunK * 0.5) }, {}));
    const T = (this.T = new TownBuilder(this, `${town}${ground.seed}`, C, title || 'THE PIT', kit, flora)); T.colliders.push({ x: 0, z: 0, r: CORNER + 1.4 }); // nothing grows in here
    const { fuel, seats } = C.open ? buildOpen(T, ground) : buildPit(T, ground, C, { hue, title }), keys = [...kit.chunks.keys()]; kit.build(scene, this.disp); this.heap = kit.heap; this.heap.texel = (SHADE * 2) / sun.shadow.mapSize.x; shadowGate(R).add(this.heap); flora.build(scene);
    this.drums = new Map(); for (const [h, k] of fuel) this.drums.set(h, kit.group.children.filter((_, i) => keys[i].startsWith(`${k}|`)));
    this.U = { uHole: { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) }, uLens: { value: new THREE.Vector3() }, uNear: { value: new THREE.Vector2() } };
    for (const m of [...Object.values(kit.mats), ...Object.values(flora.M)]) opened(m, this.U); for (const m of flora.meshes) if (!m.material.customProgramCacheKey().startsWith('pit|')) opened(m.material, this.U);
    for (const s of T.signs) { const t = plate(s.text, T.r, s.big), m = lam({ map: t, color: new THREE.Color(1.7, 1.6, 1.5), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }, { amt: 0.45, rust: 0.4, dust: 0.1 }), me = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), m); me.applyMatrix4(s.m); me.castShadow = me.receiveShadow = true; opened(m, this.U); scene.add(me); this.disp.push(t, m, me.geometry); }
    this.lamps = T.lights.slice(0, q ? 6 : 3).map((l) => { const p = new THREE.PointLight(l.c, l.i * (C.night ? 1.7 : 1), 15, 1.6); p.position.copy(l.p); scene.add(p); return p; }); HubWorld.prototype.motes.call(this);

    // ---- chalk
    this.cells = new Uint8Array(W * W * 4); this.tH = new THREE.DataTexture(this.cells, W, W, THREE.RGBAFormat); this.tH.minFilter = this.tH.magFilter = THREE.NearestFilter; this.tH.needsUpdate = true;
    const gm = (this.gridMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: GRID_V, fragmentShader: GRID_F, uniforms: { tH: { value: this.tH }, uT: shared.time, uK: { value: C.night ? 0.34 : 1.05 }, uOn: { value: 0 } } })), gg = new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2).translate(0, 0.02, 0);
    this.grid = new THREE.Mesh(gg, gm); this.grid.renderOrder = 1; this.grid.frustumCulled = false; scene.add(this.grid); this.disp.push(this.tH, gm, gg); this.gridOn = 0;

    // ---- the lens
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 1, 700); this.yaw = this.yawT = Math.PI / 4; this.zoom = 1; this.zoomT = 1; this.pan = new THREE.Vector3(); this.focus = new THREE.Vector3(0, 0.6, 0); this.want = new THREE.Vector3(0, 0.6, 0); this.close = 0; this.closeT = 0; this.shake = 0; this.aside = this.asideT = 0; this.fit = 1; this.points = null; this.rate = 1; this.slowT = 0; this.still = matchMedia('(prefers-reduced-motion: reduce)').matches; this.intro = this.still ? 1 : 0;
    this.fx = new PostFX(R, 2, 2, { night: !!C.night, grade: { ...look.grade, ...C.grade }, exposure: look.exposure * (C.night ? 1.15 : 1), sunDir: null, sunColor: sky.sunGlow, quality: q, lens: lvl.lens, wet: C.wet || 0 });

    // ---- what flies about. All of it is on the stage from the start, so nothing is built in the middle of a fight
    this.gdepth = new GroundDepth(R, 2, 2); this.boomFx = new ExplosionFX(scene, this.gdepth, this.camera, { quality: Math.min(1, q), night: !!C.night, sunDir: sky.sunDir, sunColor: look.sun, sunK: look.sunK * 0.34, sky: scene.fog.color, skyK: 1.1 });
    this.dirt = new RoadDust(scene, this.gdepth, this.camera, { color: new THREE.Color(look.road.dirt).lerp(new THREE.Color(look.ground.soil), 0.5).multiplyScalar(C.night ? 0.14 : 1.05), sunDir: sky.sunDir.clone(), glow: this.boomFx.glow, count: 260 });
    this.sparks = new SparkGlints(scene, 300); this.flash = new MuzzleFX(scene); this.stamps = new GroundStamps(scene, 16); this.gore = new Gore(scene, { ground: () => 0, eye: this.camera, more: 3 });
    this.tracers = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(TRACE, new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, t: 0 }; });
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb060 })); this.shell.visible = false; scene.add(this.shell); this.disp.push(this.shell.geometry, this.shell.material); this.flying = [];

    // ---- everybody
    this.cast = castOf(this, fight, { you, mates }); if (T.bikes) park(this, T.bikes); if (T.cloth) hang(this, { ...T.cloth, fight }, (map) => { const m = lam({ map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.95 }, { amt: 0.3, dust: 0.1 }); opened(m, this.U); return m; }); this.crowd = crowdOf(this, seats, { host, n: Math.min(watchers, Math.max(1, 8 - fight.all.length)) }); // whoever asked you in always comes to look

    this._resize = () => { const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return; if (this.res !== 'auto') this.pr = fitPixels(R, h, this.prCap, this.res); else R.setPixelRatio(this.pr); this.dust.material.uniforms.uK.value = this.pr * 2.6; R.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.fx.resize(w, h); this.gdepth.resize(w, h); }; window.addEventListener('resize', this._resize); this._resize();
    this.clock = 0; this.time = 0; this.frames = 0; this.disposed = false; this.paused = true; this.waits = []; this._last = performance.now(); this._tick = this._tick.bind(this); requestAnimationFrame(this._tick);
  }

  // ---- ground: flat where they fight
  onRoad(x, z, pad = 0) { let k = 0; for (const [ax, o, w] of this.def.road) k = Math.max(k, w / 2 + pad - Math.abs((ax === 'x' ? z : x) - o)); return k; }
  height(x, z) { const C = this.def, d = Math.hypot(x, z), k = sm(d, 13, 24); let y = k * ((vnoise(x * 0.21 + 9, z * 0.21) - 0.5) * 0.5 + (C.flat || C.paved ? 0 : sm(d, 22, 60) * (vnoise(x * 0.06, z * 0.06 + 5) * 5 - 1))); const rd = this.onRoad(x, z, 3); if (rd > 0) { y *= 1 - sm(rd, 0, 2.8); y = THREE.MathUtils.lerp(y, -0.08, sm(rd, 3.1, 3.8)); } // flat where the road runs, and a little lower than the road itself
    for (const p of C.pools || []) { const e = Math.min(p[2] / 2 - Math.abs(x - p[0]), p[3] / 2 - Math.abs(z - p[1])); if (e > -0.6) y = e > 0 ? THREE.MathUtils.lerp(y, -0.55, sm(e, 0, 0.35)) : Math.max(y, 0.2 * sm(e, -0.6, -0.2)); } return y; }

  // the floor of the pit is darker than what is outside: many feet, and what they left
  trodden() { const g = this.groundMesh.geometry, P = g.attributes.position, c = g.attributes.color; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), d = Math.hypot(x, z), k = 1 - sm(d, 11.5, 9.5) * (0.1 + vnoise(x * 0.32 + 3, z * 0.32) * 0.3) * (this.def.open ? 0.35 : 1); if (k < 1) c.setXYZ(i, c.getX(i) * k, c.getY(i) * k * 0.99, c.getZ(i) * k * 0.97); } }

  // ---- time. Everything that happens waits on this clock, so it can be slowed, hurried or stopped
  wait(s) { return s <= 0 ? Promise.resolve() : new Promise((done) => this.waits.push({ at: this.time + s, done })); }
  every(fn) { return new Promise((done) => this.flying.push({ fn, t: 0, done })); } // fn(t, dt) every frame until it says it is over
  slow(k, s) { if (this.still) return; this.slowK = k; this.slowT = s; }

  // ---- chalk. what: { reach: Map or null, path: [hexes], marks, would, ring: hex, on: hex }
  chalk({ reach = null, path = null, marks = null, would = null, mine = null, crew = false, theirs = null, foes = null } = {}) {
    const c = this.cells; c.fill(0); if (reach) for (const [h, v] of reach) if (v.cost) c[h * 4] = 1; if (path) for (let i = 1; i < path.length; i++) c[path[i] * 4 + 1] = i === path.length - 1 ? 2 : 1;
    if (would) for (const h of would) c[h * 4 + 2] = 2; if (marks) for (const h of marks) c[h * 4 + 2] = 1; if (foes) for (const h of foes) c[h * 4 + 3] = 3; if (mine != null) c[mine * 4 + 3] = crew ? 4 : 1; if (theirs != null) c[theirs * 4 + 3] = 2; this.tH.needsUpdate = true;
  }

  // ---- what is under a point of the screen: { h: a hex or null, i: whoever stands there }
  pick(cx, cy, wide = 0) {
    const b = this.renderer.domElement.getBoundingClientRect(), ray = (this._ray ||= new THREE.Raycaster()), p = (this._p ||= new THREE.Vector3()), m = (this._q ||= new THREE.Vector3()), s0 = (this._s0 ||= new THREE.Vector3()), s1 = (this._s1 ||= new THREE.Vector3()); ray.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, 1 - ((cy - b.top) / b.height) * 2), this.camera);
    let who = null, bd = 1e9, sure = true; for (const f of this.cast) { if (f.lying || f.away) continue; const d = Math.sqrt(Math.max(0, ray.ray.distanceSqToSegment(s0.set(f.x, 0.1, f.z), s1.set(f.x, f.tall, f.z), p, m))), r = f.wide + wide; if (d < r && d / r < bd) { bd = d / r; who = f.i; sure = d < f.wide; } }
    const t = -ray.ray.origin.y / ray.ray.direction.y; let h = null; if (t > 0) { p.copy(ray.ray.origin).addScaledVector(ray.ray.direction, t); const u = under(p.x, p.z); if (this.G.all.has(u)) h = u; } return { h, i: who, sure }; // sure: on them, and not only close
  }
  // a point of the world on the page
  spot(x, y, z, o) { const p = (this._v ||= new THREE.Vector3()).set(x, y, z).project(this.camera), w = this.container.clientWidth, h = this.container.clientHeight; o.x = (p.x + 1) * 0.5 * w; o.y = (1 - p.y) * 0.5 * h; return o; }

  // ---- what flies about
  trace(a, b, color = 0xffd890, wide = 1) { const t = this.tracers.find((q) => q.t <= 0); if (!t) return; const d = (this._d1 ||= new THREE.Vector3()).subVectors(b, a), l = d.length() || 1; t.m.position.copy(a); t.m.scale.set(wide, l, wide); t.m.quaternion.setFromUnitVectors(UP, d.divideScalar(l)); t.m.material.color.setHex(color); t.m.visible = true; t.t = t.T = 0.09; }
  lob(a, b, { high = 2.2, s = 0.6 } = {}) { const S = this.shell, A = a.clone(), B = b.clone(); S.visible = true; return this.every((t) => { const u = Math.min(1, t / s); S.position.lerpVectors(A, B, u); S.position.y += Math.sin(u * Math.PI) * high; if (u >= 1) S.visible = false; return u >= 1; }); }
  puff(x, y, z, n = 8, v = 3) { this.dirt.burst({ x, y: y + 0.4, z }, n, v); }
  bang(x, z, big) { this.boomFx.spawn(new THREE.Vector3(x, 0.6, z), big ? 0.4 : 0.28, false, 0); this.stamps.stamp(x, 0, z, big ? 2.4 : 1.3); this.sparks.burst(new THREE.Vector3(x, 0.4, z), big ? 26 : 12, big ? 9 : 6); this.puff(x, 0, z, 26, big ? 6 : 4); this.jolt(big ? 0.5 : 0.25); }
  jolt(k) { if (!this.still) this.shake = Math.min(0.6, this.shake + k); }
  burn(h) { for (const m of this.drums.get(h) || []) { m.visible = false; this.heap.L = this.heap.L.filter((e) => e.m !== m); } this.drums.delete(h); }

  // everything that is only drawn when it happens, drawn once out of sight, so that the first shot is as quick as the next
  warm() { const L = []; for (const o of [...this.boomFx.items.flatMap((i) => [i.vol, i.dome]), ...this.tracers.map((t) => t.m), ...this.flash.l.map((f) => f.g), this.shell, this.gore.bits.mesh]) if (!o.visible) { o.visible = true; L.push(o); } this.fx.warm(this.scene, this.camera); for (const o of L) o.visible = false; }

  _tick(now) {
    if (this.disposed) return; requestAnimationFrame(this._tick); const raw = Math.max(0, (now - this._last) / 1000), real = Math.min(0.05, raw); this._last = now; this.frames++;
    this.clock += real; if (this.slowT > 0) this.slowT -= real; const sp = this.paused ? 0 : this.slowT > 0 ? this.slowK : this.rate, dt = real * sp; this.time += dt; shared.time.value += real;
    // steps no longer than a twentieth, however much it is hurried
    for (let left = dt; left > 1e-6; left -= 0.05) this.step(Math.min(0.05, left));
    if (this.waits.length) { const due = this.waits.filter((w) => w.at <= this.time); if (due.length) { this.waits = this.waits.filter((w) => w.at > this.time); for (const w of due) w.done(); } }
    this.lensStep(real); this.onFrame?.(real); this.draw(real, raw);
  }
  step(dt) {
    for (const f of this.cast) f.step(dt); for (const f of this.crowd) f.step(dt);
    if (this.flying.length) { const L = this.flying; this.flying = []; for (const e of L) { e.t += dt; if (e.fn(e.t, dt)) e.done(); else this.flying.push(e); } }
    for (const t of this.tracers) if (t.t > 0) { t.t -= dt; t.m.material.opacity = Math.max(0, t.t / t.T) * 0.9; if (t.t <= 0) t.m.visible = false; }
    this.boomFx.update(dt); this.dirt.update(dt); this.sparks.update(dt); this.flash.update(dt); this.gore.update(dt); this.stamps.update?.(dt);
  }
  // the lens keeps all of these in the picture, and comes as close as that lets it: things with an x and a z
  frame(points, must = points) { this.points = points; this.lean = null; this.must = must; } // lean: one of them it is a little nearer to, after frame()   must: who has to be seen even where somebody moved the view by hand
  // everybody of L in the picture, looking that way: [to the side, back, how far away it has to be]
  room(L, yaw, a) {
    const s = Math.sin(yaw), c = Math.cos(yaw), tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2)); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of L) { const u = p.x * c - p.z * s, v = -p.x * s - p.z * c; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
    // the middle is where the nearest and the farthest have as much room: whoever is near to the lens leaves the picture sooner
    const tall = a < 0.8, t = tan * (1 - (this.lift || 0) * 2), sp = Math.sin(PITCH) / t, cp = Math.cos(PITCH), lo = 1.5 / t, hi = (tall ? 5 : 4) / t, span = y1 - y0, n = THREE.MathUtils.clamp((span * (sp - cp) + hi - lo) / (2 * sp), 0, span + 1.5), v = y0 + n, u = (x0 + x1) / 2; let D = n * (sp + cp) + lo; for (const p of L) D = Math.max(D, (Math.abs(p.x * c - p.z * s - u) + 1.7) / (tan * a) + (v + p.x * s + p.z * c) * cp); return [u, v, D];
  }
  framed(dt, a) {
    if (this.hand && this.closeT > 0.5) this.hand = null; if (this.hand && this.kept()) { this.want.set(this.hand.x, 1.1, this.hand.z); this.wide = false; return; }
    const L = this.points, s = Math.sin(this.yawT), c = Math.cos(this.yawT), tall = a < 0.8; if (!L?.length) return; let [u, v, D] = this.room(L, this.yawT, a);
    this.want.set(u * c - v * s, 1.1, -u * s - v * c); this.wide = tall && D / 21 > 2.2; if (this.wide && this.flat) this.narrow(); this.flat = !tall; const q = tall ? null : this.lean; if (q) { const dx = q.x - this.want.x, dz = q.z - this.want.z, k = Math.min(0.3, 1.7 / (Math.hypot(dx, dz) || 1)); this.want.x += dx * k; this.want.z += dz * k; D += 1; } const f = THREE.MathUtils.clamp(D / 21, 0.74, tall ? 3 : 1.85); this.fit += (f - this.fit) * ease(f > this.fit ? 3.4 : 1, dt); // back at once, closer only slowly: a turn doesn’t pump
  }
  // ---- the view moved by hand. It stays where it was put (hand: the spot in the middle), as near as it was, until home() or the last blow
  ground(nx, ny, o, y = 0) { const C = this.camera; o.set(nx, ny, 0.5).unproject(C).sub(C.position); const t = (y - C.position.y) / Math.min(-1e-3, o.y); return o.multiplyScalar(t).add(C.position); }
  put(x, z) { const E = (this.ends ||= [...this.G.all].reduce((e, h) => { const [a, b] = at(h); return [Math.min(e[0], a), Math.max(e[1], a), Math.min(e[2], b), Math.max(e[3], b), Math.max(e[4], Math.hypot(a, b))]; }, [0, 0, 0, 0, 0])), X = THREE.MathUtils.clamp(x, E[0], E[1]), Z = THREE.MathUtils.clamp(z, E[2], E[3]), k = Math.min(1, E[4] / (Math.hypot(X, Z) || 1)); this.hand ||= { x, z }; this.hand.x = X * k; this.hand.z = Z * k; } // not farther than there is ground to fight on
  // from one point of the page to another: the ground comes along with the pointer
  grab(x0, y0, x1, y1) {
    if (this.closeT > 0.5) return false; const b = this.renderer.domElement.getBoundingClientRect(), to = (x, y, o) => this.ground(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2, o), p = to(x0, y0, (this._g0 ||= new THREE.Vector3())), q = to(x1, y1, (this._g1 ||= new THREE.Vector3())), f = this.focus;
    this.put(f.x + p.x - q.x, f.z + p.z - q.z); this.must = null; f.x = this.hand.x; f.z = this.hand.z; return true;
  }
  home() { const was = !!this.hand || Math.abs(this.zoomT - 1) > 0.01; this.hand = null; this.zoomT = 1; this.haste = 0.7; return was; }
  // whoever does something, or has something done to them, does not do it outside the picture: just as far as that takes. false: they do not fit, so everybody is shown again
  kept() {
    const L = this.must; if (!L?.length || this.intro < 1) return true; const C = this.camera, o = (this._g0 ||= new THREE.Vector3()), low = -1 + Math.min(1.2, (this.lift || 0) * 4) + 0.2, X = 0.78, Y = 0.72; let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of L) { o.set(p.x, 1, p.z).applyMatrix4(C.matrixWorldInverse); if (o.z > -3) { this.put(p.x, p.z); return true; } o.applyMatrix4(C.projectionMatrix); x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); y0 = Math.min(y0, o.y); y1 = Math.max(y1, o.y); }
    if (x1 - x0 > X * 2 || y1 - y0 > Y - low) { this.hand = null; return false; } const dx = x0 < -X ? x0 + X : x1 > X ? x1 - X : 0, dy = y0 < low ? y0 - low : y1 > Y ? y1 - Y : 0; if (!dx && !dy) return true;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, p = this.ground(mx, my, o, 1), px = p.x, pz = p.z, q = this.ground(mx - dx, my - dy, o, 1); this.put(this.focus.x + px - q.x, this.focus.z + pz - q.z); return true;
  }
  // held upright there is no room at the sides: start from where you see them behind one another, with you in front
  along(me, them) { let best = 1e9; for (let k = 0; k < 6; k++) { const y = Math.PI / 4 + (k * Math.PI) / 3, s = Math.sin(y), c = Math.cos(y); let w = 0; for (const p of them) { const dx = p.x - me.x, dz = p.z - me.z; w = Math.max(w, Math.abs(dx * c - dz * s) + Math.max(0, dx * s + dz * c) * 1.5); } if (w < best - 0.01) { best = w; this.yawT = this.yaw = y; } } }
  // upright, and they stand too wide (framed() says so): turn to where they need the least room, on every turn of yours and as soon as the phone is turned (flat: it was on its side)
  narrow() { const a = this.camera.aspect, L = this.points; let best = this.room(L, this.yawT, a)[2] * 0.88, to = 0; for (let k = 1; k < 6; k++) { const D = this.room(L, this.yawT + (k * Math.PI) / 3, a)[2]; if (D < best) { best = D; to = k; } } this.yawT += ((to > 3 ? to - 6 : to) * Math.PI) / 3; }
  lensStep(dt) {
    const a = this.camera.aspect; this.framed(dt, a); this.intro = Math.min(1, this.intro + dt / 2.4); const e = sm(this.intro, 0, 1); this.yaw += (this.yawT - this.yaw) * ease(7, dt); this.zoom += (this.zoomT - this.zoom) * ease(8, dt); this.close += (this.closeT - this.close) * ease(4, dt); this.haste = Math.max(0, (this.haste || 0) - dt); this.focus.lerp(this.want, ease(this.haste ? 8 : this.close > 0.3 ? 5 : 3.2, dt)); // haste: seconds of getting there quickly, to somebody else’s turn
    const D = 21 * this.zoom * this.fit * (1 - this.close * 0.42) * (1 + (1 - e) * 0.25), pitch = THREE.MathUtils.lerp(0.2, PITCH, e) - this.close * 0.12, yaw = this.yaw + (1 - e) * 0.5, C = this.camera, f = this.focus, cp = Math.cos(pitch);
    C.position.set(f.x + Math.sin(yaw) * cp * D, f.y + Math.sin(pitch) * D, f.z + Math.cos(yaw) * cp * D); C.lookAt(f.x, f.y, f.z); C.translateY(-(this.lift || 0) * 2 * D * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    this.aside += (this.asideT - this.aside) * ease(2.5, dt); if (this.aside > 0.002) C.translateX(-this.aside * 2 * D * a * Math.tan(THREE.MathUtils.degToRad(FOV / 2))); // the last page takes the left of the picture
    if (this.shake > 0.002) { this.shake *= Math.exp(-dt * 7); C.translateX((Math.random() - 0.5) * this.shake * 0.5); C.translateY((Math.random() - 0.5) * this.shake * 0.5); }
    C.updateMatrixWorld(); this.U.uLens.value.copy(C.position); this.U.uNear.value.set(Math.sin(yaw), Math.cos(yaw)); this.fill.position.set(Math.sin(yaw - 0.15) * 14, 7, Math.cos(yaw - 0.15) * 14);
    const H = this.U.uHole.value; this.cast.forEach((c, i) => { if (i < HOLES) H[i].set(c.x, c.tall * 0.55 + 0.1, c.z, c.away ? 0 : c.lying ? 1 : 1.75); });
  }
  draw(dt, raw) {
    const C = this.camera, s = this.sun, R = this.renderer; this.sky.dome.position.copy(C.position); this.dust.material.uniforms.uP.value.set(this.focus.x, 0, this.focus.z); lens.set(C, R.domElement.height); this.heap.view(C, lvl.kit); this.flora.update(C.position); sunTurn(R, this.n++);
    this.gridMat.uniforms.uOn.value += (this.gridOn - this.gridMat.uniforms.uOn.value) * ease(12, dt); this.grid.visible = this.gridMat.uniforms.uOn.value > 0.01;
    s.position.copy(this.sky.sunDir).multiplyScalar(90); s.target.position.set(0, 0, 0); s.target.updateMatrixWorld(); if (this.def.night) { const l = this.lamps[4]; if (l) { l.userData.i ??= l.intensity; l.intensity = Math.sin(this.clock * 31) + Math.sin(this.clock * 3.1) > -1.35 ? l.userData.i : 0; } } // a bad contact. Dark and not gone: with one lamp fewer every surface would need a new shader
    this.livery?.use(); this.gdepth.render(this.scene, C, true); this.fx.render(this.scene, C, dt); this.gov.frame(raw * 1000, this.clock < 2);
  }
  stepDown(k) {
    this.up.h = this.container.clientHeight || 1; const got = giveUp(this.up, k); if (!got) return false; this.gov.fell = true;
    if (got.level) { const s = this.sun.shadow, m = Math.min(s.mapSize.x, sunLines()); if (m !== s.mapSize.x) { s.map?.dispose(); s.map = null; s.mapSize.setScalar(m); this.heap.texel = (SHADE * 2) / m; } this.fx.setLens(lvl.lens); learnTown(lvl.id); }
    if (got.less) { this.pr = got.pr; this.renderer.setPixelRatio(got.pr); this._resize(); } return true;
  }

  dispose() {
    onFoot(false);
    if (this.up.auto && !this.gov.fell && this.clock > 45) learnTown(); this.disposed = true; this.waits = []; window.removeEventListener('resize', this._resize); restoreFog(); this.scene.environment = null;
    for (const f of [...this.cast, ...this.crowd]) f.dispose(); this.gore.dispose(); this.gdepth.dispose(); this.fx.dispose(); this.flora.dispose(); this.sky.dispose(); this.bakery.dispose(); this.sun.shadow.map?.dispose(); for (const d of this.disp) d.dispose?.(); this.scene.traverse((o) => { if (o.geometry && o.geometry !== TRACE) o.geometry.dispose?.(); });
    shared.grime.value = null; this.livery?.dispose(); shared.wet.value = 0; retire(this.renderer);
  }
}
const SHADE = 17, UP = new THREE.Vector3(0, 1, 0), TRACE = new THREE.CylinderGeometry(0.012, 0.02, 1, 5, 1, true).translate(0, 0.5, 0);
export const spotOf = (h) => at(h);
