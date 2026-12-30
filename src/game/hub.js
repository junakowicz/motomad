import * as THREE from 'three';
import { retire } from './retire.js';
import { World } from './world.js'; // its flames, and its shader patches
import { SurfaceBakery } from './surfaces.js';
import { Sky } from './sky.js';
import { getLook } from './looks.js';
import { shared, installFog, restoreFog, lam, skin } from './materials.js';
import { Terrain, waterMaterial, vnoise, fbm } from './terrain.js';
import { Kit, S, COL } from './kit.js';
import { Flora } from './flora.js';
import { PostFX } from './post.js';
import { mulberry } from './districts.js';
import { createBikeMesh, applyGearVisuals, poseBike } from './bikeMesh.js';
import { getBike, bikesIn, offers } from './bikes.js';
import { upgradesOn } from './career.js';
import { loadStyle, styledColors, playerLook } from './style.js';
import { TOWNS, dressTown, plate } from './towns.js';
import { Copier } from './worlds/copier.js';
import { Livery } from './livery.js';
import { buildFolk, legOf, poseFolk } from './townsfolk.js';
import { Gait, styleOf } from './gait.js';
import { TOWNSFOLK } from './townTalk.js';
import { missing, lyingIn } from './parts.js';
import { machineMat } from './bikeParts.js';
import { buildLoot, buildBlock } from './loot.js';
import { SOLID, buildSpot } from './healSpot.js';
import { fitTownGear } from './gear.js';
import { cubes, afar } from './voxel.js';
import { mend, putOn } from './wounds.js';
import { loadSettings, fitPixels } from './settings.js';
import { Hunt } from './hunt.js';
import { keeperId, keeperOf } from './keepers.js';
import { raiseFlag } from './worlds/flag.js';
import { now as lvl, useLevel, levelOf, learnTown, giveUp, Governor, sunTurn, sunLines } from './detail.js';
import { lens, shadowGate } from './lod.js';

// ---------------------------------------------------------------------------
// HubWorld: a town on foot. A long lens from the old Fallout angle, but the
// town is made of the same stuff as the stages: baked surfaces, real sun,
// grown trees, and the player's own rider and bike. Anything between the lens
// and the player dissolves around them. React (HubScreen) polls `state` for
// proximity and drives dialogue; `locked` freezes movement meanwhile.
// ---------------------------------------------------------------------------
const LENS = new THREE.Vector3(1, 0.86, 1).normalize(), FOV = 27, SPEED = 3.7, EDGE = 21, REACH = 1.75;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const turnTo = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

// cut a dithered hole through whatever hides the player
function cutaway(mat, U) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r); sh.uniforms.uHero = U.hero; sh.uniforms.uLens = U.lens;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCut;').replace('#include <fog_vertex>', `#include <fog_vertex>
      { vec4 cq=vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        cq=instanceMatrix*cq;
      #endif
      vCut=(modelMatrix*cq).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCut; uniform vec3 uHero,uLens;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { vec3 cd=vCut-uHero, cv=normalize(uLens-uHero); float ct=dot(cd,cv), cr=length(cd-cv*ct);
        float ck=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(ct>0.75&&vCut.y>uHero.y-0.75&&ck>smoothstep(1.5,2.9,cr)) discard; }`);
  };
  mat.customProgramCacheKey = () => `cut|${key}`;
}

// what towns.js builds with
export class TownBuilder {
  constructor(world, id, def, name, kit, flora) { Object.assign(this, { w: world, def, name, K: kit, F: flora }); this.r = mulberry(id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0); this.colliders = []; this.decks = []; this.fires = []; this.lights = []; this.signs = []; }

  y(x, z) { return this.w.height(x, z); }
  cell(x, z) { this.K.key = `${Math.floor(x / 36)},${Math.floor(z / 36)}`; return ((Math.floor(x / 36) + 20) * 50 + Math.floor(z / 36) + 20) * 300; }
  at(x, z, ry, fn) { const top = !this.K.stack.length; if (top) this.cell(x, z); this.K.at(x, top ? this.ground(x, z) : 0, z, ry, fn); }
  ground(x, z) { return this.deckAt(x, z) ? 0 : this.y(x, z); }
  put(x, z, ry, fn, o) { this.at(x, z, ry, () => this.solid(fn, o)); }

  // run fn, then wall off the footprint of whatever it made at body height
  solid(fn, { r = 0, box = null, depth = false } = {}) {
    const K = this.K, M = K.M.clone(); if (r) { fn(); const p = new THREE.Vector3().applyMatrix4(M); this.colliders.push({ x: p.x, z: p.z, r }); return; }
    if (box) { fn(); this.collide(0, 0, box[0], box[1]); return; }
    const n0 = new Map(); for (const [k, b] of K.chunks) n0.set(k, b.pos.n); fn();
    const inv = M.clone().invert(), v = new THREE.Vector3(); let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (const [k, B] of K.chunks) for (let i = n0.get(k) || 0, P = B.pos.a; i < B.pos.n; i += 9) {
      const T = [0, 3, 6].map((q) => v.set(P[i + q], P[i + q + 1], P[i + q + 2]).applyMatrix4(inv).toArray()), lo = Math.min(T[0][1], T[1][1], T[2][1]), hi = Math.max(T[0][1], T[1][1], T[2][1]);
      if (hi < 0.3 || lo > 1.5) continue; for (const t of T) { a = Math.min(a, t[0]); b = Math.max(b, t[0]); c = Math.min(c, t[2]); d = Math.max(d, t[2]); }
    }
    if (a > b) return; if (depth) d = Math.min(d, 0.1); // a porch is for walking under
    this.collide((a + b) / 2, (c + d) / 2, b - a, d - c);
  }

  collide(x, z, w, d) { const M = this.K.M, p = new THREE.Vector3(x, 0, z).applyMatrix4(M), e = M.elements; this.colliders.push({ x: p.x, z: p.z, w: w / 2, d: d / 2, c: e[0] / Math.hypot(e[0], e[2]), s: -e[2] / Math.hypot(e[0], e[2]) }); }
  deckAt(x, z) { return this.decks.some((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1); }
  deck(cx, z0, w, d) { // planked platform at street level
    const { K, r } = this; this.decks.push({ x0: cx - w / 2, x1: cx + w / 2, z0, z1: z0 + d }); const along = w > d ? 0.42 : 0; void along;
    for (let z = z0; z < z0 + d; z += 0.31) for (let x = cx - w / 2; x < cx + w / 2 - 0.05;) { const l = Math.min(cx + w / 2 - x, 2.4 + r() * 3); this.cell(x, z); const k = 0.62 + r() * 0.5; K.box('kit', l - 0.03, 0.09, 0.28, { x: x + l / 2, y: -0.09 + r() * 0.012, z: z + 0.15, ry: (r() - 0.5) * 0.012, col: COL.wood.map((q) => q * k), surf: S.wood, ao: 1 }); x += l; }
    for (let x = cx - w / 2 + 0.2; x < cx + w / 2; x += 2.4) K.box('kit', 0.22, 0.25, d, { x, y: -0.34, z: z0 + d / 2, col: COL.woodD, surf: S.wood });
  }

  quay(fn) { for (let x = -58; x < 60; x += 4) { this.cell(x, 11); fn(x); } }
  tree(type, x, z, sc = 1, cast = false) { if (cast || this.taken(x, z, 0.8)) { if (cast) return; } const r = this.r, y = this.y(x, z); if (y < -0.6 && !this.def.swamp) return; this.F.add(type, this.cell(x, z), x, this.def.swamp ? -1 : y - 0.1, z, { ry: r() * 6.28, sc, tint: 0.8 + r() * 0.45, hue: (r() - 0.5) * 0.3 }); this.colliders.push({ x, z, r: 0.42 }); }
  taken(x, z, pad = 0) { return this.colliders.some((c) => hit(c, x, z, pad)) || this.w.onRoad(x, z, pad) > 0 || (this.def.pools || []).some((p) => Math.abs(x - p[0]) < p[2] / 2 + 0.5 && Math.abs(z - p[1]) < p[3] / 2 + 0.5); }
  scatter(types, n, clear) { const r = this.r; for (let i = 0; i < n * 2.2; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 46, x = Math.cos(a) * d, z = Math.sin(a) * d, y = this.y(x, z); if ((d < clear && r() < 0.93) || y < -0.4 || Math.abs(this.y(x + 0.6, z) - y) > 0.6 || Math.abs(this.y(x, z + 0.6) - y) > 0.6 || this.deckAt(x, z) || this.taken(x, z, 0.3)) continue; const ty = types[Math.floor(r() * types.length)], dry = ty === 'bushD'; this.F.add(ty, this.cell(x, z), x, y - (dry ? 0.1 : 0.03), z, { ry: r() * 6.28, sc: (0.55 + r() * 0.6) * (dry ? 0.5 : 1), tint: (0.75 + r() * 0.5) * (dry ? 2.4 : 1), hue: (r() - 0.5) * 0.4 }); } }
  reeds(n) { const r = this.r; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = 13 + r() * 34, x = Math.cos(a) * d, z = Math.sin(a) * d; if (this.deckAt(x, z) || fbm(x / 7, z / 7) < 0.42) continue; this.F.add(r() < 0.75 ? 'reeds' : 'bushL', this.cell(x, z), x, -1.25, z, { ry: r() * 6, sc: 0.7 + r() * 0.5, tint: 0.7 + r() * 0.5 }); } }
  world(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.K.M); }
  fire(x, y, z, k = 1) { this.fires.push({ p: this.world(x, y, z), k }); }
  light(x, y, z, c = 0xffa050, i = 15) { this.lights.push({ p: this.world(x, y, z), c, i }); }
  sign(text, w, h, x, y, z, { rx = 0, big = false } = {}) { this.signs.push({ text, w, h, big, m: this.K.M.clone().multiply(new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z)) }); this.K.box('kit', w + 0.08, h + 0.08, 0.05, { x, y: y - h / 2 - 0.04, z: z - 0.05, col: COL.dark, surf: S.rust }); }
}

// only the biggest piece of connected ground counts: a gap between two walls can
// hold a free cell with no way out, and whoever stood in it could not be sent anywhere
function mainland(a, N) {
  const of = new Int32Array(N * N); let best = 0, most = 0, n = 0;
  for (let i = 0; i < a.length; i++) { if (!a[i] || of[i]) continue; const todo = [i]; let size = 0; of[i] = ++n; while (todo.length) { const c = todo.pop(), x = c % N; size++; for (const q of [x ? c - 1 : -1, x < N - 1 ? c + 1 : -1, c - N, c + N]) if (q >= 0 && q < a.length && a[q] && !of[q]) { of[q] = n; todo.push(q); } } if (size > most) { most = size; best = n; } }
  for (let i = 0; i < a.length; i++) if (of[i] !== best) a[i] = 0; return a;
}
function hit(c, x, z, pad) { // inside a collider grown by pad?
  const dx = x - c.x, dz = z - c.z; if (c.r) return dx * dx + dz * dz < (c.r + pad) ** 2;
  return Math.abs(dx * c.c - dz * c.s) < c.w + pad && Math.abs(dx * c.s + dz * c.c) < c.d + pad;
}

const EXTRAS = [
  { suit: 0x514636, trim: 0x4a5548, cloth: 0x5c5a44, head: 'hood', mask: 'scarf', poncho: true }, { suit: 0x3c3f3a, trim: 0x7d6a44, hat: 0x4a4234, head: 'cap', mask: 'scarf', pack: true }, { suit: 0x5a4a3a, trim: 0x3d4a55, hat: 0x5a4630, head: 'brim', mask: 'scarf' },
  { suit: 0x43382f, trim: 0x6d3a28, cloth: 0x7a5a3c, head: 'hood', mask: 'gas', poncho: true }, { suit: 0x47503f, trim: 0x5b4a34, hat: 0x2f352c, head: 'cap', mask: 'beard', skin: 0x7c5a3e }, { suit: 0x4d3d33, trim: 0x77684a, cloth: 0x4b5560, head: 'hood', mask: 'scarf', skin: 0x6b4a34 },
];

const footprint = ([x, z, h]) => [-0.62, 0, 0.62].map((o) => ({ x: x + Math.sin(h) * o, z: z + Math.cos(h) * o, r: 0.42 })); // what a parked machine is solid by
export class HubWorld {
  constructor(container, townId = 'ember', name = 'EMBER FLAT', { bikeId = null, career = null, auto = null, weapon = 'pistol', gear = [], owned = [], parts = {}, crew = [], flag = false, sold = [], banner = null, standing = [], wounds = [] } = {}) {
    this.container = container; this.disp = [];
    const C = (this.def = TOWNS[townId] || TOWNS.ember), handheld = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820, set = loadSettings(); useLevel(levelOf(set, true)); const q = (this.q = handheld || lvl.rank < 1 ? 0 : 2);
    const R = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }));
    this.pr = Math.min(window.devicePixelRatio, q ? 1.5 : 1.25); this.prCap = this.pr; this.res = set.res; if (this.res === 'auto' && lvl.lines) this.pr = Math.min(this.pr, lvl.lines / (container.clientHeight || innerHeight)); this.up = { renderer: R, auto: set.detail === 'auto', res: this.res }; this.gov = new Governor((k) => this.stepDown(k)); this.n = 0; R.shadowMap.enabled = true; R.shadowMap.type = lvl.rank > 1 ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap; R.toneMapping = THREE.NoToneMapping; container.appendChild(R.domElement);
    const scene = (this.scene = new THREE.Scene());

    // ---- air and light, borrowed from the stage that ends here
    const look = (this.look = getLook(C.look)); look.sky.az = C.sun[0]; look.sky.el = C.sun[1];
    const bk = (this.bakery = new SurfaceBakery(R, { size: q ? lvl.bake : Math.min(512, lvl.bake) })), grime = bk.get('grime', { relief: 0.03, metres: 3 });
    shared.grime.value = grime.map; shared.keepAlpha.value = 0; shared.time.value = 0; shared.wet.value = C.wet || 0; shared.dust.value.set(look.ground.soil).multiplyScalar(0.62);
    const sky = (this.sky = new Sky(R, look, { seed: 3.1, night: !!C.night })); installFog(sky.sunDir, sky.sunGlow, 9);
    scene.fog = new THREE.Fog(sky.fogColor.clone(), 60, C.night ? 210 : 300); scene.environment = sky.env; scene.environmentIntensity = look.env * (C.night ? 1.5 : 0.85); scene.add(sky.dome);
    const sun = (this.sun = new THREE.DirectionalLight(look.sun, look.sunK * (C.night ? 1.6 : 1))); sun.castShadow = true; sun.shadow.mapSize.setScalar(q ? sunLines() : Math.min(2048, sunLines())); Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 260 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 1.8; scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight(C.night ? 0x7f9cff : sky.fogColor.clone().lerp(new THREE.Color(1, 1, 1), 0.5), C.night ? 0.5 : 0.9); fill.position.set(8, 7, 11); scene.add(fill); // sky bounce from the lens side, so faces and backs still read

    // ---- the place
    this.land(bk, grime);
    const kit = new Kit(bk, null, { night: !!C.night }), flora = (this.flora = new Flora(R, look, { dir: sky.sunDir, color: new THREE.Color(look.sun).multiplyScalar(look.sunK * 0.5) }, {}));
    const T = (this.T = new TownBuilder(this, townId, C, name, kit, flora));
    kit.ivy = (x, y, z, w, h, top) => flora.addMatrix('ivy', T.cell(kit.M.elements[12], kit.M.elements[14]), kit.M.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(w, top ? h : -h, 1))), 0.7 + T.r() * 0.6, (T.r() - 0.5) * 0.5);
    kit.rooftopTrees = (w, d, y, over) => { const n = Math.round(over * w * d / 60); for (let i = 0; i < n; i++) { const p = new THREE.Vector3((T.r() - 0.5) * w * 0.9, y + 0.6, -T.r() * d).applyMatrix4(kit.M); flora.add(T.r() < 0.5 ? 'treeB' : 'bushL', T.cell(p.x, p.z), p.x, p.y, p.z, { ry: T.r() * 6, sc: 0.5 + T.r() * 0.5 }); } };
    for (const [ax, o, w] of C.road || []) for (let k = 0; k < 26; k++) { const s = -38 + T.r() * 76, d = o + (T.r() < 0.5 ? -1 : 1) * (w / 2 + T.r() * 0.7), [x, z] = ax === 'x' ? [s, d] : [d, s]; T.cell(x, z); kit.rock(0.08 + T.r() * 0.16, T.r, { x, y: this.height(x, z) + 0.02, z, col: COL.concD }); }
    dressTown(T); kit.build(scene, this.disp); this.heap = kit.heap; this.heap.texel = 72 / sun.shadow.mapSize.x; shadowGate(R).add(this.heap); flora.build(scene);
    this.U = { hero: { value: new THREE.Vector3() }, lens: { value: new THREE.Vector3() } };
    for (const m of [...Object.values(kit.mats), ...Object.values(flora.M)]) cutaway(m, this.U); for (const m of flora.meshes) if (!m.material.customProgramCacheKey().startsWith('cut|')) cutaway(m.material, this.U);
    this.colliders = T.colliders;
    for (const s of T.signs) { const t = plate(s.text, T.r, s.big), m = lam({ map: t, color: new THREE.Color(1.7, 1.6, 1.5), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }, { amt: 0.45, rust: 0.4, dust: 0.1 }), me = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), m); me.applyMatrix4(s.m); me.castShadow = me.receiveShadow = true; cutaway(m, this.U); scene.add(me); this.disp.push(t, m, me.geometry); }
    this.flames(T.fires); this.lamps = T.lights.slice(0, q ? 9 : 4).map((l) => { const p = new THREE.PointLight(l.c, l.i * (C.night ? 1.5 : 1), 13, 1.7); p.position.copy(l.p); scene.add(p); return p; });
    this.fireLights = T.fires.map((f) => { const p = new THREE.PointLight(0xff7a2c, 30, 17, 1.6); p.position.copy(f.p).y += 0.7; scene.add(p); return p; }); this.motes();

    // ---- the player: same leathers, same helmet, off the bike
    this.livery = new Livery(); this.kitted = { weaponId: weapon, auto }; this.worn = gear; const pm = this.park(bikeId, C.bike);
    this.player = { r: pm.rider, g: new THREE.Group(), x: C.spawn[0], z: C.spawn[1], y: 0, h: -Math.PI * 0.75, v: 0 }; this.player.y = this.floor(C.spawn[0], C.spawn[1]); pm.rider.group.removeFromParent(); pm.rider.gunMount.visible = false; this.player.g.add(pm.rider.group); scene.add(this.player.g); this.stood(pm.rider); this.hurt(wounds);
    for (const o of [-0.62, 0, 0.62]) this.colliders.push({ x: C.bike[0] + Math.sin(C.bike[2]) * o, z: C.bike[1] + Math.cos(C.bike[2]) * o, r: 0.42 });

    // ---- everyone else
    const st = (s, x, z) => { const c = Math.cos(s[2] || 0), n = Math.sin(s[2] || 0); return [s[0] + x * c + z * n, s[1] - x * n + z * c]; };
    const [hx, hz] = st(C.fire, 1.25, -1.35), [wx, wz] = st(C.shop, -1.5, -0.5), [mx, mz] = st(C.stall, -1.2, 0.95);
    this.folk = []; const add = (o, spec) => { const f = { ...buildFolk({ ...spec, lod: q ? spec.lod ?? 1 : 2 }), t: this.folk.length * 2.7, arms: 'hang', talk: 0, headY: 0, headP: 0, v: 0, w: 0, ...o }, m = f.me || {}; f.gait = new Gait(styleOf({ seed: this.folk.length * 7 + (m.seed || 0) % 97, her: m.sex === 'w', heavy: m.frame === 'heavy', strong: m.frame === 'strong', old: m.age > 0.72, load: !!spec.pack })); f.y = this.floor(f.x, f.z); f.face = f.h; f.group.position.set(f.x, f.y, f.z); f.group.rotation.y = f.h; scene.add(f.group); poseFolk(f, { arms: f.arms }); cubes(f, afar()); this.folk.push(f); return f; };
    const F = TOWNSFOLK[townId] || TOWNSFOLK.ember, who = (c, x, z, h) => add({ id: c.id, name: c.name, role: c.role, x, z, h }, { ...c.look, lod: 0 });
    this.npcs = [
      who(F.elder, hx, hz, Math.atan2(C.fire[0] - hx, C.fire[1] - hz)), who(F.maker, wx, wz, (C.shop[2] || 0) + 0.3), who(F.dealer, mx, mz, C.stall[2] || 0),
    ];
    for (const n of this.npcs) { this.colliders = this.colliders.filter((c) => !hit(c, n.x, n.z, 0.05)); this.colliders.push({ x: n.x, z: n.z, r: 0.28 }); }
    if (T.copier) this.npcs.push((this.copier = new Copier(this, T.copier))); // not a person, but you walk up to it like one
    if (F.healer) this.healer(F.healer, who, townId); this.sales = []; for (const b of bikesIn(townId)) if (!owned.includes(b.id)) this.showroom(b, F, parts, townId); if (F.rider && !crew.some((m) => m.id === F.rider.id)) this.visitor(F.rider, who, C); for (const c of standing) this.visitor(c, who, { ...C, rider: null }); this.scatterLoot(lyingIn(townId, parts), parts, C, who); this.lots = []; for (const q of sold) this.lot(q.id, q.who); this.crowd(add, st, C, T.r); this.pins();
    this.townId = townId; this.cut = (m) => { cutaway(m, this.U); return m; }; if (flag) raiseFlag(T, C); else if (banner) raiseFlag(T, C, { power: banner, table: false }); // one of ours, or one of theirs

    // ---- lens
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 1, 700); this.focus = new THREE.Vector3(this.player.x, 1, this.player.z); this.zoom = 1; this.intro = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;
    this.fx = new PostFX(R, 2, 2, { night: !!C.night, grade: look.grade, exposure: look.exposure * (C.night ? 1.15 : 1), sunDir: null, sunColor: sky.sunGlow, quality: q, lens: lvl.lens, wet: C.wet || 0 });

    // ---- input: keys, or click / tap where to go
    this.keys = {}; this.goal = null; this.marker = null;
    this._down = (e) => { const k = e.key.toLowerCase(); this.keys[k] = true; if (k.startsWith('arrow') || 'wasd'.includes(k)) { this.goal = null; this.intro = Math.max(this.intro, 0.72); } }; this._up = (e) => { this.keys[e.key.toLowerCase()] = false; }; this._blur = () => { this.keys = {}; };
    window.addEventListener('keydown', this._down); window.addEventListener('keyup', this._up); window.addEventListener('blur', this._blur);
    this._ptr = (e) => { if (!this.locked) this.point(e.clientX, e.clientY); }; R.domElement.style.touchAction = 'none'; R.domElement.addEventListener('pointerdown', this._ptr); R.domElement.addEventListener('pointermove', (this._over = (e) => { if (e.pointerType !== 'touch') R.domElement.style.cursor = !this.locked && this.aim(e.clientX, e.clientY).who ? 'pointer' : ''; }));
    this._resize = () => { const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return; if (this.res !== 'auto') this.pr = fitPixels(R, h, this.prCap, this.res); else R.setPixelRatio(this.pr); this.dust.material.uniforms.uK.value = this.pr * 2.6; R.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.hunt?.lens(); this.fx.resize(w, h); }; window.addEventListener('resize', this._resize); this._resize();

    this.state = { near: null, walking: false }; this.locked = false; this.clock = 0; this.disposed = false; this.slow = 0; this._last = performance.now(); this._tick = this._tick.bind(this); this.ground = (x, z) => this.floor(x, z);
    for (let i = 0; i < 3; i++) this.separate(this.player); requestAnimationFrame(this._tick);
  }

  auto(g) { this.kitted.auto = g; applyGearVisuals(this.pm, this.kitted); cubes(this.player.r, afar()); this.hurt(); } // the gun that aims itself
  stood(r) { r.afoot(); poseFolk(r); r.fly?.afoot(r); cubes(r, afar()); } // on their feet, and then in cubes
  tuned() { const up = upgradesOn(this.ridden); Object.assign(this.kitted, { engineLvl: up.engine, upgrades: up }); applyGearVisuals(this.pm, this.kitted); this.gear(this.worn); } // the mechanic is done with it
  gear(ids) { this.worn = ids; fitTownGear(this.pm, ids); this.livery.dress(this.pm, 'me', 2); if (this.player) { cubes(this.player.r, afar()); this.hurt(); } } // a part goes on while you watch
  hurt(list = this.wounds) { this.wounds = list || []; const r = this.player.r; mend(r); putOn(r, this.wounds); } // what the last rides left on you (life.js)

  // the same person in something else, while you watch: only the rider is made anew, the bike stays where it is
  redress(look = playerLook()) {
    const P = this.player, b = getBike(undefined), pm = createBikeMesh(styledColors(this.pm.stock || b.colors), 'sport', 7, look), old = P.r; applyGearVisuals(pm, this.kitted); this.livery.dress(pm, 'me', 2);
    const junk = (g) => { const ms = new Set(); g.traverse((o) => { o.geometry?.dispose(); o.skeleton?.dispose(); if (o.material) ms.add(o.material); }); ms.forEach((m) => { m.map?.dispose(); m.dispose(); }); };
    pm.rider.group.removeFromParent(); pm.rider.gunMount.visible = false; junk(pm.group); P.g.remove(old.group); junk(old.group); P.r = pm.rider; P.g.add(pm.rider.group); pm.rider.group.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); this.stood(pm.rider); this.hurt();
  }

  // your own machine on its stand, with everything you have bolted to it
  park(id, at) {
    const b = getBike(id || undefined), pm = createBikeMesh(styledColors(b.colors), b.style, 7, playerLook()), up = upgradesOn(b.id); Object.assign(this.kitted, { armourLvl: up.armour, engineLvl: up.engine, upgrades: up }); applyGearVisuals(pm, this.kitted); pm.stock = b.colors; this.ridden = b.id;
    this.pm = pm; this.gear(this.worn); if (this.player) pm.rider.group.removeFromParent(); // once you are walking about, nobody is on it
    return this.stand(pm, at);
  }
  stand(pm, [x, z, h = 0.5]) { poseBike(pm, 0.4, 0, 0); pm.group.position.set(x, this.floor(x, z), z); pm.group.rotation.set(0, h, -0.13); this.scene.add(pm.group); return pm; }

  // a machine this settlement sells, out where you cannot miss it; the next one beside it
  showroom(b, F, parts, townId) {
    const who = this.npcs.find((n) => Object.values(F).some((c) => c.id === n.id && offers(c, townId).some(([q]) => q === b))); if (!who) return;
    const best = this.sales.length ? this.roomBy(who) : this.spotsBy(who)[0];
    if (!best) { console.warn('no room for', b.id); return; }
    const pm = createBikeMesh(b.colors, b.style, 7), sale = { id: b.id, pm: this.stand(pm, best), solid: footprint(best) }; pm.rider.group.removeFromParent(); this.sales.push(sale);
    this.colliders.push(...sale.solid);
    if (missing(b.id, { parts }).length) { // still waiting for parts: up on a block, front wheel on the ground beside it
      const [x, z, h] = best, w = pm.wheels[0], y = this.floor(x, z), out = Math.cos(h) + -Math.sin(h) > 0 ? 1 : -1, wf = pm.rig.wf; w.removeFromParent();
      w.position.set(x + Math.sin(h) * (wf + 0.1) + Math.cos(h) * out * 0.72, y + 0.09, z + Math.cos(h) * (wf + 0.1) - Math.sin(h) * out * 0.72); w.rotation.set(0.05, 0.6, Math.PI / 2); this.scene.add(w);
      const k = buildBlock(pm.mat, pm.rig.rest || Math.max(0.12, pm.rig.rf - 0.06)); k.position.set(x + Math.sin(h) * wf, y, z + Math.cos(h) * wf); k.rotation.y = h + 0.12; k.castShadow = k.receiveShadow = true; this.scene.add(k); sale.bits = [w, k];
    }
    this.mow(best);
  }
  // room for a machine beside somebody, best first -> [[x, z, turn]]: side on to the lens, next to them as
  // the lens sees it, so the talk never covers it, and not where a customer stands
  spotsBy(who, far = 3.7) {
    const C = this.def, clear = (x, z, h) => [-1.1, -0.55, 0, 0.55, 1.1].every((o) => { const X = x + Math.sin(h) * o, Z = z + Math.cos(h) * o; return this.walkable(X, Z) && !this.colliders.some((c) => hit(c, X, Z, 0.42)) && Math.hypot(X - C.bike[0], Z - C.bike[1]) > 1.6; }), out = [];
    for (let i = 0; i < 48; i++) for (let r = 1.6; r < far; r += 0.2) for (const h of [-0.35, 1.92]) {
      const a = (i / 48) * 6.283, x = who.x + Math.sin(a) * r, z = who.z + Math.cos(a) * r; if (!clear(x, z, h)) continue;
      const X = x - who.x, Z = z - who.z; out.push([x, z, h, Math.abs(Math.abs(X - Z) * 0.707 - 2.3) + Math.abs((X + Z) * 0.707 - 0.2) * 0.8 + (Math.hypot(X - Math.sin(who.face) * 1.2, Z - Math.cos(who.face) * 1.2) < 1.3 ? 3 : 0)]);
    }
    return out.sort((p, q) => p[3] - q[3]);
  }
  // the same, further out if it must be, so that everybody can still be walked up to
  roomBy(who) {
    const P = this.player, could = this.npcs.filter((n) => this.meets(n)), stood = this.colliders, all = this.spotsBy(who, 6).filter(([x, z]) => Math.hypot(x - P.x, z - P.z) > 1.5 && this.folk.every((f) => Math.hypot(x - f.x, z - f.z) > 1.1)); let at = null;
    for (let i = 0; i < all.length && !at; i += Math.max(1, Math.floor(all.length / 60))) { this.colliders = [...stood, ...footprint(all[i])]; this.grid = null; if (could.every((n) => this.meets(n))) at = all[i]; }
    this.colliders = stood; this.grid = null; return at;
  }
  mow([x, z]) { // nobody sells a machine out of a bush: cut back what grows on it or hides it
    for (const im of this.flora.meshes) { const a = im.instanceMatrix.array; for (let i = 0; i < a.length; i += 16) { const dx = a[i + 12] - x, dz = a[i + 14] - z; if (Math.hypot(dx, dz) < 1.7 || Math.hypot(dx - 1.1, dz - 1.1) < 1.5) { a.fill(0, i, i + 12); im.instanceMatrix.needsUpdate = true; } } }
  }

  // ---- a machine you sold here: it stands next to whoever has it, for as long as they do
  meets(n) { const e = this.route(n.x + Math.sin(n.face) * 1.45, n.z + Math.cos(n.face) * 1.45)?.at(-1); return !!e && Math.hypot(e[0] - n.x, e[1] - n.z) < 2.6; }
  lot(id, holder) {
    const who = this.npcs.find((n) => n.id === holder), b = getBike(id); if (!who || this.lots.some((l) => l.id === id)) return;
    const at = this.roomBy(who); if (!at) return; // no room: it is still on their shelf
    const solid = footprint(at); this.colliders.push(...solid); this.grid = null; const pm = createBikeMesh(b.colors, b.style, 7, null, true); pm.rider.group.removeFromParent(); this.mow(at); this.lots.push({ id, who: holder, pm: this.stand(pm, at), solid });
  }
  unlot(id) { // yours now, or yours again
    const s = this.sales.find((q) => q.id === id); if (s) { for (const o of [s.pm.group, ...(s.bits || [])]) { o.removeFromParent(); o.traverse((q) => { q.geometry?.dispose(); }); } this.sales = this.sales.filter((q) => q !== s); this.colliders = this.colliders.filter((c) => !s.solid.includes(c)); this.grid = null; }
    const l = this.lots.find((q) => q.id === id); if (!l) return; l.pm.group.removeFromParent(); l.pm.group.traverse((o) => { o.geometry?.dispose(); });
    this.lots = this.lots.filter((q) => q !== l); this.colliders = this.colliders.filter((c) => !l.solid.includes(c)); this.grid = null;
  }
  // the fourth person: somebody with a bike of their own and nothing keeping them. C.rider overrides the spot
  visitor(c, who, C) {
    let at = C.rider; if (!at) {
      const spots = [], [sx, sz] = C.spawn, clear = (x, z, r) => !this.colliders.some((k) => hit(k, x, z, r));
      for (let x = -14; x <= 14; x += 0.75) for (let z = -14; z <= 14; z += 0.75) {
        const d = Math.hypot(x - sx, z - sz); if (d < 4.5 || d > 15 || !this.walkable(x, z) || !clear(x, z, 0.9) || this.onRoad(x, z, 0.4) > 0 || Math.hypot(x - C.bike[0], z - C.bike[1]) < 3) continue;
        const n = Math.min(9, ...this.npcs.map((q) => Math.hypot(q.x - x, q.z - z))); if (n < 3.5 || ![0.8, 1.6, 2.4, 3.2].every((t) => clear(x + t * 0.707, z + t * 0.707, 0.1))) continue; // never hidden from the lens
        spots.push([Math.abs(d - 7) * 0.4 - n * 0.3, x, z]);
      }
      spots.sort((p, q) => p[0] - q[0]); const ok = spots.slice(0, 40).find(([, x, z]) => { const r = this.route(x, z), e = r?.[r.length - 1]; return e && Math.hypot(e[0] - x, e[1] - z) < 0.8; }); this.grid = null; if (!ok) { console.warn('no room for', c.id); return; } at = ok.slice(1);
    }
    const n = who(c, at[0], at[1], at[2] ?? Math.atan2(C.spawn[0] - at[0], C.spawn[1] - at[1])); this.npcs.push(n); this.colliders.push({ x: n.x, z: n.z, r: 0.28 });
  }
  // whoever patches people up, always in the same place, with what they work with around them (healSpot.js)
  healer(c, who, townId) {
    const [x, z, h] = c.stand, cs = Math.cos(h), sn = Math.sin(h), mat = machineMat(), m = buildSpot(townId, mat); m.position.set(x, this.floor(x, z), z); m.rotation.y = h; this.scene.add(m); this.disp.push(mat, m.geometry);
    for (const [a, b, w, d] of SOLID) this.colliders.push({ x: x + a * cs + b * sn, z: z - a * sn + b * cs, w, d, c: cs, s: sn }); const n = who(c, x, z, h); this.npcs.push(n); this.colliders.push({ x, z, r: 0.28 }); for (const [a, b] of [[-1.15, 0.1], [0, 0.4], [1.1, 0]]) this.mow([x + a * cs + b * sn, z - a * sn + b * cs]);
  }
  // something nobody has claimed, off to one side where a look round finds it, and whoever keeps an eye on it
  scatterLoot(id, parts, C, who) {
    if (!id || parts[id]) return;
    const near = (x, z) => this.colliders.reduce((m, c) => { let p = 0; while (p < 3 && !hit(c, x, z, p)) p += 0.2; return Math.min(m, p); }, 3), clear = (x, z) => [0.8, 1.6, 2.4, 3.2, 4].every((t) => !this.colliders.some((c) => hit(c, x + t * 0.707, z + t * 0.707, 0.1))); // not behind a wall from the lens
    const spots = []; for (let x = -15; x <= 15; x += 0.75) for (let z = -15; z <= 15; z += 0.75) {
      const d = Math.hypot(x - C.spawn[0], z - C.spawn[1]); if (d < 8 || d > 19 || !this.walkable(x, z) || this.npcs.some((n) => Math.hypot(n.x - x, n.z - z) < (n.wide || 4)) || Math.hypot(x - C.bike[0], z - C.bike[1]) < 3.5 || this.sales.some((s) => Math.hypot(x - s.pm.group.position.x, z - s.pm.group.position.z) < 3.5) || this.onRoad(x, z, 0.4) > 0) continue;
      const n = near(x, z); if (n < 1.1 || !clear(x, z)) continue; spots.push([Math.abs(n - 1.4) + Math.abs(d - 13) * 0.12, x, z]);
    }
    spots.sort((a, b) => a[0] - b[0]);
    const at = spots.slice(0, 40).find(([, x, z]) => { const r = this.route(x, z), e = r?.[r.length - 1]; return e && Math.hypot(e[0] - x, e[1] - z) < 0.8; }); this.grid = null; if (!at) return;
    const [, x, z] = at, mat = machineMat(), m = buildLoot(id, mat), y = this.floor(x, z); m.position.set(x, y, z); m.rotation.y = 0.5; m.scale.setScalar(1.25); this.scene.add(m); this.disp.push(mat, m.geometry);
    const c = { x, z, r: 0.5 }; this.colliders.push(c); this.loot = { id, x, y, z, m, c }; this.keeper(id, x, z, who);
    for (const im of this.flora.meshes) { const a = im.instanceMatrix.array; for (let i = 0; i < a.length; i += 16) if (Math.hypot(a[i + 12] - x, a[i + 14] - z) < 1.9 || Math.hypot(a[i + 12] - x - 1.3, a[i + 14] - z - 1.3) < 1.7) { a.fill(0, i, i + 12); im.instanceMatrix.needsUpdate = true; } }
  }
  clearAt(x, z, p) { return !this.colliders.some((c) => hit(c, x, z, p)); }
  keeper(id, x, z, who) { // beside it, on the lens's side where there is room, looking at whoever comes
    const c = keeperOf(keeperId(id)); if (!c) return; let best = null, bs = -1e9; const S = this.def.spawn;
    for (let i = 0; i < 24; i++) for (const r of [1.15, 1.4, 1.7]) { const a = (i / 24) * 6.283, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (!this.walkable(X, Z) || !this.clearAt(X, Z, 0.4)) continue; const s = -Math.abs((X - x) * 0.707 + (Z - z) * 0.707) * 1.5 - Math.hypot(X - S[0], Z - S[1]) * 0.12 - r * 0.3; if (s > bs) { bs = s; best = [X, Z]; } }
    if (!best) return; const [X, Z] = best, n = who(c, X, Z, Math.atan2(S[0] - X, S[1] - Z)); this.npcs.push(n); this.colliders.push({ x: X, z: Z, r: 0.28 }); this.grid = null;
  }
  // ---- a job for a keeper: the hunt's sight, with everything coming at you
  startFavour(k) {
    this.stopFavour(); this.goal = null; this.keys = {}; this.intro = 1; this.locked = true; const P = this.player; this.back = [P.x, P.z, P.h];
    return (this.hunt = new Hunt(this, k.prey, { mean: 1, n: 9 }));
  }
  stopFavour() { this.stopHunt(); if (this.back) { [this.player.x, this.player.z, this.player.h] = this.back; this.back = null; } this.keys = {}; this.goal = null; this.focus.set(this.player.x, this.player.y + 1, this.player.z); }
  takeLoot() { const L = this.loot; if (!L) return; L.m.removeFromParent(); this.lootPin.visible = false; this.colliders = this.colliders.filter((c) => c !== L.c); this.loot = null; this.grid = null; }

  // sold: it goes where your old one stood
  ride(id) {
    this.unlot(id); const old = this.pm.group; old.removeFromParent(); old.traverse((o) => { o.geometry?.dispose(); }); this.park(id, this.def.bike);
  }

  // ---- the hunt: same town, seen from behind a sight
  startHunt(kind) { this.stopHunt(); this.locked = true; this.goal = null; this.intro = 1; return (this.hunt = new Hunt(this, kind)); }
  stopHunt() { if (!this.hunt) return; this.hunt.dispose(); this.hunt = null; this.keys = {}; this.locked = false; }

  // ---- ground ------------------------------------------------------------------
  onRoad(x, z, pad = 0) { let k = 0; for (const [ax, o, w] of this.def.road || []) k = Math.max(k, w / 2 + pad - Math.abs((ax === 'x' ? z : x) - o)); return k; }
  height(x, z) {
    const C = this.def, d = Math.hypot(x, z), far = sm(d, 20, 60);
    let y = (vnoise(x * 0.9, z * 0.9) - 0.5) * 0.1 + (vnoise(x * 0.21 + 9, z * 0.21) - 0.5) * 0.22 + (C.flat || C.paved ? 0 : far * (vnoise(x * 0.06, z * 0.06 + 5) * 5 - 1));
    if (C.hill) y += C.hill(x, z);
    const rd = this.onRoad(x, z, 0); if (rd > -3) { y *= 1 - sm(rd, -3, -0.2) * 0.75; y = THREE.MathUtils.lerp(y, -0.1, sm(rd, 0.15, 0.9)); }
    for (const p of C.pools || []) { const e = Math.min(p[2] / 2 - Math.abs(x - p[0]), p[3] / 2 - Math.abs(z - p[1])); if (e > -0.6) y = e > 0 ? THREE.MathUtils.lerp(y, -0.55, sm(e, 0, 0.35)) : Math.max(y, 0.26 * sm(e, -0.6, -0.2)); }
    if (C.quay) y = z > C.quay ? -4 : y * 0.4;
    if (C.cliff) { const e = (x + z) * 0.707 - C.cliff + vnoise(x * 0.3, z * 0.3) * 1.6; if (e > 0) y -= Math.min(34, e * 7 + vnoise(x * 0.4, z * 0.4) * 3); }
    if (C.swamp) y = -1.6 + (d > 24 ? sm(vnoise(x * 0.08 + 3, z * 0.08), 0.5, 0.72) * 1.3 : 0);
    return y;
  }

  floor(x, z) { return this.T.deckAt(x, z) ? 0 : Math.max(this.height(x, z), this.onRoad(x, z) > 0 ? 0 : -9); }
  walkable(x, z) { if (Math.abs(x) > EDGE || Math.abs(z) > EDGE) return false; if (this.T.deckAt(x, z)) return true; const y = this.height(x, z); return y > -0.32 && y < 0.75 && Math.abs(this.height(x + 0.4, z) - y) < 0.5 && Math.abs(this.height(x, z + 0.4) - y) < 0.5; }

  land(bk, grime) {
    const C = this.def, N = lvl.rank > 1 ? 260 : 150, L = 150, g = new THREE.PlaneGeometry(L, L, N, N).rotateX(-Math.PI / 2), P = g.attributes.position, mixA = new Float32Array(P.count * 4), col = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { // finer in the middle, where people look at their feet
      const u = P.getX(i) / (L / 2), v = P.getZ(i) / (L / 2), x = (u * 0.5 + u * u * u * 0.5) * L / 2, z = (v * 0.5 + v * v * v * 0.5) * L / 2; P.setXYZ(i, x, this.height(x, z), z);
      const d = Math.hypot(x, z), yard = sm(d, 19, 8), n = (fbm(x / 9 + 4, z / 9) - 0.42) * 2, k = 0.86 + vnoise(x * 0.5, z * 0.5) * 0.24; let path = 0; if (C.path) for (let q = 1; q < C.path.length; q++) { const [ax, az] = C.path[q - 1], [bx, bz] = C.path[q], t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1); path = Math.max(path, sm(Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t), 4, 1.6)); }
      const dry = Math.max(yard * 0.85, path); mixA.set([clamp(C.mix[0] * (1.2 - dry * 1.15) + n * 0.25, 0, 1), clamp(C.mix[1] + dry * 0.25 + n * 0.2, 0, 1), clamp(C.mix[2] + n * 0.2, 0, 1), C.hill && !C.rock ? 0 : C.rock ? sm(d, 24, 34) * 0.7 : 0], i * 4); col.set([k, k, k], i * 3);
    }
    g.setAttribute('aMix', new THREE.BufferAttribute(mixA, 4)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const mat = Terrain.prototype.makeMaterial.call({ look: this.look, t: { disposables: this.disp } }, bk, grime), me = new THREE.Mesh(g, mat); me.receiveShadow = true; if (C.hill || C.cliff) me.castShadow = true; this.scene.add(me); this.disp.push(g); this.groundMesh = me;
    for (const [i, [ax, o, w]] of (C.road || []).entries()) { const s = bk.road('asphalt', { width: w, length: 40, seed: 5 + i, wet: C.wet || 0, roadColor: this.look.road.tar, dirtColor: this.look.road.dirt }), rg = new THREE.PlaneGeometry(w + 0.8, 150, 1, 1).rotateX(-Math.PI / 2), uv = rg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * 3.75); const rm = new THREE.Mesh(rg, skin(s, { metalness: 0 }, { amt: 0.8, dust: C.night ? 0.1 : 0.55 })); rm.position.set(ax === 'x' ? 0 : o, 0.004 + i * 0.006, ax === 'x' ? o : 0); if (ax === 'x') rm.rotation.y = Math.PI / 2; rm.receiveShadow = true; this.scene.add(rm); this.disp.push(rg, rm.material); }
    if (C.water != null) { const w = waterMaterial(C.water, { rough: 0.12 }), m = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), w); m.position.y = C.cliff ? -26 : C.swamp ? -1.0 : -1.15; m.receiveShadow = true; this.scene.add(m); this.disp.push(m.geometry, w); }
    for (const p of C.pools || []) { const w = waterMaterial(C.poolCol, { rough: 0.05 }), m = new THREE.Mesh(new THREE.PlaneGeometry(p[2], p[3]).rotateX(-Math.PI / 2), w); m.position.set(p[0], -0.05, p[1]); m.receiveShadow = true; this.scene.add(m); this.disp.push(m.geometry, w); }
  }

  // the stages' fire and smoke, at campfire size
  flames(F) {
    const n0 = this.scene.children.length; World.prototype.fires.call({ dress: { fire: F.map((f) => f.p) }, fog0: this.sky.fogColor, scene: this.scene, look: this.look, t: { disposables: this.disp } }, this.scene);
    const m = this.scene.children[n0]?.material; if (m) m.vertexShader = m.vertexShader.replace('26.+fract(vS)*18.:2.6', '8.+fract(vS)*3.:1.25').replace('13.:2.2', '3.2:.95');
  }

  motes() { // dust in the light (fireflies of ash by night)
    const n = 240, p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: shared.time, uC: { value: new THREE.Color(this.look.sun) }, uP: { value: new THREE.Vector3() }, uK: { value: this.pr * 2.6 } }, vertexShader: 'uniform float uT,uK; uniform vec3 uP; varying float a; void main(){ vec3 b=vec3(30.,9.,30.), q=position*b+vec3(uT*.7,sin(uT*.4+position.x*40.)*.5,uT*.35); q=mod(q-uP,b)-b*vec3(.5,0.,.5)+uP; a=.5+.5*sin(uT*1.6+position.z*60.); a*=smoothstep(15.,9.,distance(q.xz,uP.xz)); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); gl_PointSize=uK*(.6+position.x); }', fragmentShader: 'uniform vec3 uC; varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(uC*1.1,smoothstep(.5,.1,d)*a*.34); }' });
    this.dust = new THREE.Points(g, m); this.dust.frustumCulled = false; this.dust.renderOrder = 4; this.scene.add(this.dust); this.disp.push(g, m);
  }

  // ---- people --------------------------------------------------------------------
  crowd(add, st, C, r) {
    const free = (x, z, p = 0.45) => this.walkable(x, z) && !this.colliders.some((c) => hit(c, x, z, p)); let n = 0; const spec = () => EXTRAS[n++ % EXTRAS.length], still = (f) => this.colliders.push({ x: f.x, z: f.z, r: 0.3 });
    { const [x, z] = st(C.fire, -1.25, 1.0); if (free(x, z)) still(add({ x, z, h: Math.atan2(C.fire[0] - x, C.fire[1] - z), arms: 'warm' }, spec())); } { const [x, z] = st(C.shop, -3.2, -2.75); still(add({ x, z, h: (C.shop[2] || 0) + Math.PI, arms: 'work' }, spec())); }
    // and some with somewhere to go: a round of three to five places with a clear line from each to the next, however many stand about already
    const many = this.q ? (C.night ? 5 : 4) : 2, clear = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d <= l; d += 0.4) if (!free(a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l, 0.55)) return false; return l > 3; }; this.walkers = [];
    for (let i = 0; i < 260 && this.walkers.length < many; i++) {
      const way = [[(r() - 0.5) * 34, (r() - 0.5) * 34, 1]], far = 2 + Math.floor(r() * 3); if (Math.hypot(way[0][0] - C.spawn[0], way[0][1] - C.spawn[1]) < 3) continue;
      for (let k = 0; k < 40 && way.length <= far; k++) { const [x, z] = way[way.length - 1], a = r() * 6.283, l = 4 + r() * 8, p = [x + Math.sin(a) * l, z + Math.cos(a) * l, r() < 0.6 ? 1 : 0]; if (clear([x, z], p) && !way.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 3)) way.push(p); }
      if (way.length < 2) continue; const round = way.length > 2 && clear(way[way.length - 1], way[0]); if (!round) for (let k = way.length - 2; k > 0; k--) way.push([...way[k]]); // a round, or there and back again
      const [x, z] = way[0], f = add({ x, z, h: Math.atan2(way[1][0] - x, way[1][1] - z), way, leg: 1, dir: 1, wait: r() * 5 }, spec()); f.body = { x, z, r: 0.26, live: true }; this.colliders.push(f.body); this.walkers.push(f);
    }
  }

  // where somebody on their round is going: [which way, how fast]. They slow down for the places they stop at,
  // cut the corner at the ones they do not, and keep to the right of whoever comes the other way
  // -> [which way, how fast, is somebody in the way]
  onward(f) {
    const w = f.way[f.leg], dx = w[0] - f.x, dz = w[1] - f.z, l = Math.hypot(dx, dz), ahead = dx * Math.sin(f.h) + dz * Math.cos(f.h);
    if (l < (w[2] ? 0.1 : 0.55) || (l < 0.5 && ahead < 0)) { f.leg = (f.leg + f.dir + f.way.length) % f.way.length; if (w[2]) f.wait = 2.5 + ((f.t * 7.3) % 7); return [null, w[2] ? 0 : f.v, false]; }
    let to = Math.atan2(dx, dz), v = f.gait.st.pace * f.group.scale.y, by = false; if (w[2]) v = Math.min(v, 0.14 + Math.sqrt(2.2 * l));
    for (const o of [this.player, ...this.walkers]) { if (o === f) continue; const ox = o.x - f.x, oz = o.z - f.z, d = Math.hypot(ox, oz); if (d > 2.6 || d > l + 0.3) continue; const a = Math.atan2(ox, oz), side = Math.abs(turnTo(0, a - to, 1)); if (side < 1.2) to -= 1.15 * (1 - d / 2.8) * (1 - side / 1.7); if (d < 0.8 && Math.abs(turnTo(0, a - f.h, 1)) < 0.65) { v = 0; by = true; } }
    const off = Math.abs(turnTo(0, to - f.h, 1)); return [to, v * clamp(1.5 - off * 1.1, 0, 1), by];
  }

  pins() { // amber chevron over whoever has something to say
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.lineJoin = 'round'; g.beginPath(); g.moveTo(10, 16); g.lineTo(32, 30); g.lineTo(54, 16); g.lineTo(32, 54); g.closePath(); g.lineWidth = 9; g.strokeStyle = '#1a0d05'; g.stroke(); g.fillStyle = '#ffb040'; g.fill();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false }), mb = m.clone(); mb.color.set(0xff6a3c); this.disp.push(t, m, mb); this.bikePin = new THREE.Sprite(mb); this.bikePin.scale.setScalar(0.42); this.bikePin.renderOrder = 9; this.scene.add(this.bikePin); this.lootPin = this.glint(); for (const n of this.npcs) { n.pin = new THREE.Sprite(m); n.pin.scale.setScalar(0.42); n.pin.renderOrder = 9; this.scene.add(n.pin); }
  }

  // a small brass tag with a number on it, over somebody's chevron: they could teach you something. 0 takes it off
  tag(id, n = 0) {
    const f = this.npcs.find((q) => q.id === id); if (!f?.pin) return; let t = f.tag; if (!n) { if (t) t.visible = false; if (f.sign) f.sign.position.y = 1.15; return; }
    if (!t) { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const map = new THREE.CanvasTexture(cv), m = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, fog: false }); map.colorSpace = THREE.SRGBColorSpace; this.disp.push(map, m); t = f.tag = new THREE.Sprite(m); t.scale.set(2.1, 1.05, 1); t.position.y = 1.02; t.renderOrder = 9; f.pin.add(t); } // it hangs on the chevron, so it goes wherever that goes, and away with it
    const g = t.material.map.image.getContext('2d'), b = g.createLinearGradient(0, 4, 0, 60); b.addColorStop(0, '#a98443'); b.addColorStop(0.5, '#8c6a31'); b.addColorStop(1, '#6c4c20'); g.clearRect(0, 0, 128, 64); g.beginPath(); g.moveTo(8, 9); g.lineTo(60, 6); g.lineTo(121, 9); g.lineTo(119, 54); g.lineTo(70, 58); g.lineTo(6, 55); g.closePath(); g.lineWidth = 7; g.strokeStyle = '#140b04'; g.stroke(); g.fillStyle = b; g.fill();
    g.fillStyle = '#140b04'; g.beginPath(); g.arc(23, 32, 6, 0, 7); g.fill(); g.font = `${n > 9 ? 44 : 48}px Impact, 'Arial Narrow Bold', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n > 99 ? '99' : String(n), 74, 34); t.material.map.needsUpdate = true; t.visible = true; if (f.sign) f.sign.position.y = 2.15;
  }

  // two irons, crossed, over everybody who has a fight on foot for you now. ids: all of them
  sign(ids) {
    for (const f of this.npcs) {
      const on = ids.includes(f.id); if (!f.pin || (!on && !f.sign)) continue; if (!on) { f.sign.visible = false; continue; }
      if (!this.irons) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), hex = () => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + Math.PI / 6; g.lineTo(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26); } g.closePath(); }; hex(); g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#140b04'; g.stroke(); g.fillStyle = '#21130a'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#ffb040'; g.stroke(); g.lineCap = 'round'; g.lineWidth = 5; g.strokeStyle = '#ffe0a8'; for (const k of [1, -1]) { g.beginPath(); g.moveTo(32 - k * 12, 45); g.lineTo(32 + k * 9, 21); g.lineTo(32 + k * 16, 25); g.stroke(); } const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; this.irons = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, fog: false }); this.disp.push(map, this.irons); }
      if (!f.sign) { f.sign = new THREE.Sprite(this.irons); f.sign.scale.setScalar(1.4); f.sign.renderOrder = 9; f.pin.add(f.sign); } f.sign.position.y = f.tag?.visible ? 2.15 : 1.15; f.sign.visible = true;
    }
  }

  glint() { // a cold four-point star: light catching on something
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.translate(32, 32); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 6 : 28; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#0b1418'; g.stroke(); g.fillStyle = '#c8f0ff'; g.fill();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false }), p = new THREE.Sprite(m); p.renderOrder = 9; p.visible = false; this.scene.add(p); this.disp.push(t, m); return p;
  }

  separate(P) { for (const c of this.colliders) { const pad = 0.3; if (!hit(c, P.x, P.z, pad)) continue; const dx = P.x - c.x, dz = P.z - c.z; if (c.r) { const d = Math.hypot(dx, dz) || 1e-3, k = (c.r + pad) / d; P.x = c.x + dx * k; P.z = c.z + dz * k; } else { let u = dx * c.c - dz * c.s, v = dx * c.s + dz * c.c; const eu = c.w + pad - Math.abs(u), ev = c.d + pad - Math.abs(v); if (eu < ev) u += Math.sign(u || 1) * eu; else v += Math.sign(v || 1) * ev; P.x = c.x + u * c.c + v * c.s; P.z = c.z - u * c.s + v * c.c; } } }

  // shortest way round: A* over a half-metre grid, then straightened
  route(tx, tz, P = this.player) {
    const G = 0.5, N = 86, at = (i) => (i - N / 2) * G, id = (x) => clamp(Math.round(x / G + N / 2), 0, N - 1); this.grid ||= (() => { const a = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) a[j * N + i] = this.walkable(at(i), at(j)) && !this.colliders.some((c) => !c.live && hit(c, at(i), at(j), 0.33)) ? 1 : 0; return mainland(a, N); })();
    const A = this.grid, near = (i, j) => { for (let q = 0; q < 14; q++) { let best = -1, bd = 1e9; for (let y = -q; y <= q; y++) for (let x = -q; x <= q; x++) { const a = i + x, b = j + y; if (a < 0 || b < 0 || a >= N || b >= N || !A[b * N + a]) continue; const d = x * x + y * y; if (d < bd) { bd = d; best = b * N + a; } } if (best >= 0) return best; } return -1; };
    const s = near(id(P.x), id(P.z)), e = near(id(tx), id(tz)); if (s < 0 || e < 0) return null; const g = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), open = [s], F = new Float32Array(N * N), ex = e % N, ey = (e / N) | 0; g[s] = 0; let end = s, bestH = 1e9;
    for (let it = 0; open.length && it < 7400; it++) { let k = 0; for (let i = 1; i < open.length; i++) if (F[open[i]] < F[open[k]]) k = i; const c = open[k]; open[k] = open[open.length - 1]; open.pop(); const x = c % N, y = (c / N) | 0, hh = Math.hypot(x - ex, y - ey); if (hh < bestH) { bestH = hh; end = c; } if (c === e) break; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const i = x + a, j = y + b, n = j * N + i; if ((!a && !b) || i < 0 || j < 0 || i >= N || j >= N || !A[n] || (a && b && (!A[y * N + i] || !A[j * N + x]))) continue; const d = g[c] + Math.hypot(a, b); if (d < g[n] - 1e-4) { if (from[n] < 0 || g[n] === 1e9) open.push(n); else if (!open.includes(n)) open.push(n); g[n] = d; from[n] = c; F[n] = d + Math.hypot(i - ex, j - ey); } } }
    const path = []; for (let c = end; c >= 0 && c !== s; c = from[c]) path.unshift([at(c % N), at((c / N) | 0)]); if (id(P.z) * N + id(P.x) !== s) path.unshift([at(s % N), at((s / N) | 0)]); const see = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d < l; d += 0.25) if (!A[id(a[1] + (b[1] - a[1]) * d / l) * N + id(a[0] + (b[0] - a[0]) * d / l)]) return false; return true; }; const out = []; let c = [P.x, P.z]; while (path.length) { let k = path.length - 1; while (k > 0 && !see(c, path[k])) k--; c = path[k]; out.push(c); path.splice(0, k + 1); } return out;
  }

  // the person, or your own bike, under a screen position
  aim(cx, cy) {
    const b = this.renderer.domElement.getBoundingClientRect(), ray = (this._ray ||= new THREE.Raycaster()); ray.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, 1 - ((cy - b.top) / b.height) * 2), this.camera);
    const mid = new THREE.Vector3(); let who = null, bd = 0.9; for (const n of this.npcs) { mid.set(n.x, n.y + 1, n.z); const d = n.hit ? n.hit(ray.ray) : ray.ray.distanceToPoint(mid); if (d < bd) { bd = d; who = n; } }
    const B = this.pm.group.position, h = this.def.bike[2]; for (const o of [-0.6, 0, 0.6]) { mid.set(B.x + Math.sin(h) * o, B.y + 0.55, B.z + Math.cos(h) * o); const d = ray.ray.distanceToPoint(mid) + 0.15; if (d < Math.min(bd, 0.7)) { bd = d; who = 'bike'; } }
    for (const l of this.lots) { const p = l.pm.group.position, h = l.pm.group.rotation.y; for (const o of [-0.6, 0, 0.6]) { const d = ray.ray.distanceToPoint(mid.set(p.x + Math.sin(h) * o, p.y + 0.55, p.z + Math.cos(h) * o)) + 0.15; if (d < Math.min(bd, 0.7)) { const n = this.npcs.find((q) => q.id === l.who); if (n) { bd = d; who = n; } } } } // sold: ask whoever has it
    if (this.loot) { const d = ray.ray.distanceToPoint(mid.set(this.loot.x, this.loot.y + 0.35, this.loot.z)); if (d < Math.min(bd, 0.8)) who = 'loot'; }
    return { ray: ray.ray, who };
  }
  lootGap() { return this.loot ? Math.hypot(this.player.x - this.loot.x, this.player.z - this.loot.z) : 99; }
  bikeGap() { const B = this.pm.group.position; return Math.hypot(this.player.x - B.x, this.player.z - B.z); }

  point(cx, cy) {
    const { ray, who } = this.aim(cx, cy), p = new THREE.Vector3(), P = this.player; this.intro = Math.max(this.intro, 0.72);
    if (who === 'bike') { // walk to its nearer side and get on
      if (this.bikeGap() < REACH) { this.goal = null; this.onMeet?.('bike'); return; }
      const B = this.pm.group.position, h = this.def.bike[2], side = (P.x - B.x) * Math.cos(h) - (P.z - B.z) * Math.sin(h) < 0 ? -1.1 : 1.1; this.goal = this.route(B.x + Math.cos(h) * side, B.z - Math.sin(h) * side); this.meet = 'bike';
    } else if (who === 'loot') {
      if (this.lootGap() < 1.7) { this.goal = null; this.onMeet?.('loot'); return; }
      const L = this.loot, a = Math.atan2(P.x - L.x, P.z - L.z); this.goal = this.route(L.x + Math.sin(a) * 1.1, L.z + Math.cos(a) * 1.1); this.meet = 'loot';
    } else if (who) { this.goal = this.route(who.x + Math.sin(who.face) * 1.45, who.z + Math.cos(who.face) * 1.45); this.meet = who.id; } else { if (!ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return; this.goal = this.route(p.x, p.z); this.meet = null; }
  }

  _tick(now) {
    if (this.disposed) return; requestAnimationFrame(this._tick);
    const raw = Math.max(0, (now - this._last) / 1000), dt = Math.min(0.05, raw), P = this.player, K = this.keys; this._last = now; this.clock += dt; shared.time.value += dt;
    let mx = 0, mz = 0; if (!this.locked) { const f = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0), r = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0); mx = r - f; mz = -f - r; if (!mx && !mz && this.goal) { const g = this.goal[0]; if (!g) { this.goal = null; if (this.meet) { this.onMeet?.(this.meet); this.meet = null; } } else { mx = g[0] - P.x; mz = g[1] - P.z; if (Math.hypot(mx, mz) < 0.16) { this.goal.shift(); } } } } else this.goal = null;
    // you: a few steps to get up to a jog and to come down from it, and slower round a sharp turn
    const moving = !!(mx || mz), ox = P.x, oz = P.z, l = Math.hypot(mx, mz) || 1; if (moving) { P.dx = mx / l; P.dz = mz / l; P.to = Math.atan2(mx, mz); }
    const bend = moving ? Math.abs(turnTo(0, P.to - P.h, 1)) : 0; let want = moving ? SPEED * clamp(1.35 - bend * 0.5, 0.25, 1) : 0; if (moving && this.goal) { let far = 0, a = P.x, b = P.z; for (const [u, w] of this.goal) { far += Math.hypot(u - a, w - b); a = u; b = w; } want = Math.min(want, 0.4 + Math.sqrt(6 * far)); }
    P.v += clamp(want - P.v, -dt * (this.locked ? 16 : 10), dt * 7); if (P.v < 0.02) P.v = 0;
    if (P.v) { const s = moving && this.goal ? Math.min(P.v * dt, l) : P.v * dt; if (moving) P.h = turnTo(P.h, P.h + clamp(turnTo(0, P.to - P.h, 1) * 11, -9, 9) * dt, 1); let nx = P.x + P.dx * s, nz = P.z + P.dz * s; if (!this.walkable(nx, nz)) { if (this.walkable(nx, P.z)) nz = P.z; else if (this.walkable(P.x, nz)) nx = P.x; else { nx = P.x; nz = P.z; } } P.x = nx; P.z = nz; this.separate(P); if (!this.walkable(P.x, P.z)) { P.x = ox; P.z = oz; }
      if (this.goal && Math.hypot(P.x - ox, P.z - oz) < s * 0.35) { // caught on a corner: feel your way round it, one side and then the other
        this.slid = (this.slid || 0) + dt; for (const k of this.slid % 1.4 < 0.7 ? [1, -1] : [-1, 1]) { const x = ox - P.dz * s * k, z = oz + P.dx * s * k; if (this.walkable(x, z) && this.clearAt(x, z, 0.299)) { P.x = x; P.z = z; break; } } if (this.slid > 2.8) { this.goal = null; this.slid = 0; }
      } else this.slid = Math.max(0, (this.slid || 0) - dt * 0.5);
      if (this.goal) { this.stuck = Math.hypot(P.x - ox, P.z - oz) < s * 0.2 ? (this.stuck || 0) + dt : 0; if (this.stuck > 0.5) { this.goal = this.meet === 'bike' && this.bikeGap() < REACH ? [] : null; this.stuck = 0; } } }
    P.y += (this.floor(P.x, P.z) - P.y) * (1 - Math.exp(-dt * 14)); P.g.position.set(P.x, P.y, P.z);

    let near = null, bd = 2.65; for (const n of this.npcs) { const d = Math.hypot(P.x - n.x, P.z - n.z); if (d < bd) { bd = d; near = n; } } this.state.near = near ? { id: near.id, name: near.name, role: near.role } : null; this.state.bike = this.bikeGap() < REACH; this.state.loot = !near && this.lootGap() < 1.9 ? this.loot.id : null; if (this.loot) { const L = this.loot, k = 0.4 + Math.max(0, Math.sin(this.clock * 3.1)) * 0.22; this.lootPin.visible = !this.locked; this.lootPin.position.set(L.x, L.y + 1.25, L.z); this.lootPin.scale.setScalar(k); this.lootPin.material.rotation = Math.sin(this.clock * 1.3) * 0.2; } { const B = this.pm.group.position; this.bikePin.visible = !this.locked; this.bikePin.position.set(B.x, B.y + 1.75 + Math.sin(this.clock * 2.4) * 0.06, B.z); } this.state.walking = moving;
    if (this.locked && near) P.h = turnTo(P.h, Math.atan2(near.x - P.x, near.z - P.z), 1 - Math.exp(-dt * 6)); P.g.rotation.y = P.h;
    if (P.gait?.r !== P.r) { P.gait = new Gait({ ...styleOf({ seed: 5 }), way: P.r.feet ? 'light' : loadStyle().frame === 'heavy' ? 'loose' : 'firm', lop: 0.05, lean: 0 }); P.gait.r = P.r; P.leg = legOf(P.r); P.look = 0; }
    const G = P.gait.move(dt, { x: P.x, z: P.z, h: P.h, y: P.y, leg: P.leg, feet: P.r.feet || 0.125, ground: this.ground }); P.look += ((near && !moving ? clamp(turnTo(0, Math.atan2(near.x - P.x, near.z - P.z) - P.h, 1), -0.9, 0.9) : G.gaze.y * 0.7) - P.look) * (1 - Math.exp(-dt * 7)); P.r.afoot(); poseFolk(P.r, { g: G, t: this.clock, headY: P.look, headP: near && !moving ? 0 : G.gaze.p });
    const hang = P.r.fly; if (hang) { if (P.hung !== hang) { P.hung = hang; hang.afoot(P.r); } hang.step(P.r, dt, G.v * 1.6); hang.place(P.r); } // a cape, a coat, pots on a string

    for (const f of this.folk) {
      f.t += dt; const g = f.gait, dx = P.x - f.x, dz = P.z - f.z, dd = Math.hypot(dx, dz); let want = f.face, hy = g.gaze.y, hp = g.gaze.p, pace = 0;
      if (f.way) { f.wait -= dt; let stuck = false; if (f.wait <= 0) { const [a, b, by] = this.onward(f); if (a != null) f.face = want = a; pace = b; stuck = by; } f.v += clamp(pace - f.v, -dt * 2.6, dt * 1.7);
        if (f.v > 0.01) { const s = f.v * dt, x = f.x + Math.sin(f.h) * s, z = f.z + Math.cos(f.h) * s; if (this.walkable(x, z) && !this.colliders.some((c) => c !== f.body && hit(c, x, z, 0.24) && !(c.live && Math.hypot(x - c.x, z - c.z) > Math.hypot(f.x - c.x, f.z - c.z)))) { f.x = f.body.x = x; f.z = f.body.z = z; f.y = this.floor(x, z); } else { f.v = 0; stuck = true; } }
        f.held = stuck ? (f.held || 0) + dt : Math.max(0, (f.held || 0) - dt * 0.5); if (f.held > 1.6) { f.held = 0; f.dir *= -1; f.leg = (f.leg + f.dir + f.way.length) % f.way.length; f.wait = 0.5; } // no way past: back to where they came from
      }
      if (f.id && dd < 2.8) want = Math.atan2(dx, dz); else if (dd < 3.4) { hy = clamp(turnTo(0, Math.atan2(dx, dz) - f.h, 1), -1, 1); hp = 0; }
      f.w += (clamp(turnTo(0, want - f.h, 1) * 3.6, -2.7, 2.7) - f.w) * (1 - Math.exp(-dt * 9)); f.h += f.w * dt; f.headY += (hy - f.headY) * (1 - Math.exp(-dt * 4)); f.headP += (hp - f.headP) * (1 - Math.exp(-dt * 4)); f.talk += ((this.locked && near === f ? 1 : 0) - f.talk) * (1 - Math.exp(-dt * 5));
      f.group.position.set(f.x, f.y, f.z); f.group.rotation.y = f.h; g.move(dt, { x: f.x, z: f.z, h: f.h, y: f.y, leg: (f.legs ||= legOf(f)), k: f.group.scale.y, feet: f.feet || 0.125, ground: this.ground }); poseFolk(f, { g, t: f.t, arms: f.arms, headY: f.headY, headP: f.headP + (f.arms === 'work' ? 0.45 : 0), talk: f.talk });
      if (f.pin) { f.pin.visible = !(this.locked && near === f); f.pin.position.set(f.x, f.y + 2.25 + Math.sin(this.clock * 2.4 + f.x) * 0.06, f.z); }
    }
    this.fireLights.forEach((l, i) => { l.intensity = (this.def.night ? 34 : 26) * (0.86 + Math.sin(this.clock * 11 + i) * 0.1 + Math.sin(this.clock * 23.7) * 0.07); });
    if (this.def.night) this.lamps.forEach((l, i) => { if (i === 4) l.visible = Math.sin(this.clock * 31) + Math.sin(this.clock * 3.1) > -1.35; });

    // ---- lens: arrive low over the rooftops, settle at the old angle, lean in to listen
    this.intro = Math.min(1, this.intro + dt / 3.4); const e = sm(this.intro, 0, 1), talk = this.locked && near, a = this.camera.aspect, view = talk && near.view; this.zoom += ((view ? view.zoom : talk ? this.closer ? 0.42 : 0.66 : 1) - this.zoom) * (1 - Math.exp(-dt * 3.5));
    this._f ||= new THREE.Vector3(); this._f.set(P.x, P.y + 1, P.z); if (view) this._f.copy(view.at); else if (talk) { this._f.x = (P.x + near.x) / 2 + 1.9; this._f.z = (P.z + near.z) / 2 + 1.9; } this.focus.lerp(this._f, 1 - Math.exp(-dt * (talk ? 4 : 9)));
    const D = 36 * this.zoom * Math.max(1, 0.85 / a) * (1 + (1 - e) * 0.3), yaw = Math.PI / 4 + (1 - e) * 0.42; this._d ||= new THREE.Vector3(); const pitch = THREE.MathUtils.lerp(0.2, Math.asin(LENS.y), e); this._d.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const C = this.camera; C.position.copy(this.focus).addScaledVector(this._d, D); C.lookAt(this.focus.x, this.focus.y + (1 - e) * 5, this.focus.z);
    this.up4 = (this.up4 || 0) + ((talk ? this.lift || 0 : 0) - (this.up4 || 0)) * (1 - Math.exp(-dt * 4)); if (this.up4 > 1e-3) C.translateY(-this.up4 * 2 * D * Math.tan(THREE.MathUtils.degToRad(C.fov / 2))); // the lower part of the screen is taken: the two of you move up by that share of it
    C.updateMatrixWorld(); this.sky.dome.position.copy(C.position); this.U.hero.value.set(P.x, P.y + 1, P.z); this.U.lens.value.copy(C.position); this.dust.material.uniforms.uP.value.set(P.x, 0, P.z); lens.set(C, this.renderer.domElement.height); this.heap.view(C, lvl.kit); this.flora.update(C.position); sunTurn(this.renderer, this.n++);
    this.hunt?.update(dt, C); // first person: takes the lens over
    const s = this.sun, tx = 72 / s.shadow.mapSize.x; s.target.position.set(Math.round((this.focus.x - 5) / tx) * tx, 0, Math.round((this.focus.z - 5) / tx) * tx); s.position.copy(s.target.position).addScaledVector(this.sky.sunDir, 130); s.target.updateMatrixWorld();
    this.livery.use(); this.fx.render(this.scene, C, dt);
    this.gov.frame(raw * 1000, this.clock < 2);
  }

  // too heavy for this machine? detail and pixels for frames, as on the road (Game.js)
  stepDown(k) {
    this.up.h = this.container.clientHeight || 1; const got = giveUp(this.up, k); if (!got) return false; this.gov.fell = true;
    if (got.level) { const s = this.sun.shadow, m = Math.min(s.mapSize.x, sunLines()); if (m !== s.mapSize.x) { s.map?.dispose(); s.map = null; s.mapSize.setScalar(m); this.heap.texel = 72 / m; } this.fx.setLens(lvl.lens); learnTown(lvl.id); }
    if (got.less) { this.pr = got.pr; this.renderer.setPixelRatio(got.pr); this._resize(); } return true;
  }

  dispose() {
    if (this.up.auto && !this.gov.fell && this.clock > 45) learnTown(); this.stopFavour(); this.disposed = true; window.removeEventListener('keydown', this._down); window.removeEventListener('keyup', this._up); window.removeEventListener('blur', this._blur); window.removeEventListener('resize', this._resize);
    restoreFog(); this.scene.environment = null; this.player.r.vox?.mesh.material.dispose(); for (const f of this.folk) f.dispose(); this.fx.dispose(); this.flora.dispose(); this.sky.dispose(); this.bakery.dispose(); this.sun.shadow.map?.dispose(); for (const d of this.disp) d.dispose?.();
    for (const o of [this.pm.group, ...this.sales.flatMap((s) => [s.pm.group, ...(s.bits || [])]), ...this.lots.map((l) => l.pm.group)]) o?.traverse((q) => { q.geometry?.dispose(); }); shared.grime.value = null; this.livery.dispose(); shared.wet.value = 0; const el = this.renderer.domElement; el.removeEventListener('pointerdown', this._ptr); el.removeEventListener('pointermove', this._over); retire(this.renderer);
  }
}
