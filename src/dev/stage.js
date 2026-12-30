// The sandbox's turntable: any bike, gun or rider, built by the game's own code, lit by the light of a real track.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SurfaceBakery } from '../game/surfaces.js';
import { shared } from '../game/materials.js';
import { createBikeMesh, applyGearVisuals } from '../game/bikeMesh.js';
import { RideBody, MuzzleFX } from '../game/ride.js';
import { buildGun, cycleGun, fireGun } from '../game/guns.js';
import { buildBikeGun } from '../game/bikeGuns.js';
import { getBike } from '../game/bikes.js';
import { fitTownGear } from '../game/gear.js';
import { topOf } from '../game/career.js';
import { UNIQUES, gunModel } from '../game/weapons.js';
import { loadTowns } from '../game/rider.js';
import { poseFolk } from '../game/townsfolk.js';
import { dressFriend } from '../game/crewRide.js';
import { outfit } from './fitting.js';
import { useLevel } from '../game/detail.js';
import { VoxelBody } from '../game/voxel.js';
import { Gore, heal, listOf, mend, putOn, slice } from '../game/wounds.js';

export const LIGHTS = { studio: ['Studio'], riviera: ['Sun', 1], cliffs: ['Overcast', 1], neo: ['Night', 2.6] };
export const LOOKS = { corner: [0.75, 0.2], left: [1.571, 0.06], right: [-1.571, 0.06], front: [0, 0.08], back: [3.1416, 0.12], top: [1.571, 1.45] };
const TINT = { kinetic: 0xffc23a, incendiary: 0xff5a1a, shock: 0x38c8ff, corrosive: 0x9be02a, cryo: 0x9db4ff }; // Game.gunLook
// what somebody wears, by where it sits: the bone to look at (null: the floor under him), metres to go up from it, metres to show from top to bottom, and the side that shows it best
const SHOT = { all: [null, 1.04, 2.5, 'corner'], suit: ['spine_01', -0.12, 2.05, 'corner'], helmet: ['head', 0.04, 0.68, 'corner'], lid: ['head', 0.1, 0.84, [1.1, 0.16]], face: ['head', 0, 0.55, [0.45, 0.06]], shoulders: ['neck_01', -0.04, 0.85, [2.45, 0.3]], back: ['spine_02', -0.05, 1.35, [2.75, 0.14]], neck: ['spine_03', 0.02, 0.95, [0.6, 0.12]], belt: ['pelvis', 0, 0.8, [2.7, 0.16]], 'own hair': ['spine_03', 0.06, 0.95, [2.6, 0.14]], 'own scarf': ['neck_01', 0, 0.8, [2.5, 0.14]] };
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), BASE = `${import.meta.env.BASE_URL}plates/`;

export class Stage {
  constructor(mount, { bench, onMark, onReady }) {
    Object.assign(this, { mount, bench, onMark, onReady }); useLevel('high'); this.pins = []; this.envs = {}; this.lean = 0; this.t = 0;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; mount.appendChild(r.domElement);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 0.02, 60); this.pmrem = new THREE.PMREMGenerator(r); this.bakery = new SurfaceBakery(r, { size: 512 });
    shared.grime.value = this.bakery.get('grime', { relief: 0.03, metres: 3 }).map; shared.keepAlpha.value = 1; shared.wet.value = 0; shared.dust.value.set(0x5c4f3e);
    const s = (this.sun = new THREE.DirectionalLight(0xfff0da, 2.4)); s.castShadow = true; s.shadow.mapSize.setScalar(2048); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.012; s.shadow.radius = 5; Object.assign(s.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 16 }); this.rim = new THREE.DirectionalLight(0xa9c4ff, 1.2); this.rim.position.set(-3, 2.4, -4); this.lamp = new THREE.DirectionalLight(0xffeedd, 0); this.scene.add(s, s.target, this.rim, this.lamp, this.lamp.target); // lamp: a work light over your shoulder, so that no side is ever too dark to judge
    const floor = (this.floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.ShadowMaterial({ opacity: 0.5 }))); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.scene.add(floor);
    this.fx = new MuzzleFX(this.scene); this.gore = new Gore(this.scene, { eye: this.cam }); this.cell = 0; this.aim = null; this.root = new THREE.Group(); this.scene.add(this.root);
    const o = (this.orbit = new OrbitControls(this.cam, r.domElement)); o.enableDamping = true; o.dampingFactor = 0.09; o.minDistance = 0.12; o.maxDistance = 9; o.zoomSpeed = 0.8; o.autoRotateSpeed = 1.6; o.zoomToCursor = true;
    let down = null; const el = r.domElement; el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; }); el.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 4 && e.button === 0) this.pick(e); down = null; });
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(mount); this.resize(); this.light('studio'); this.last = performance.now(); r.setAnimationLoop(() => this.frame());
    this.rider = loadTowns().catch((e) => console.error('rider model', e));
  }
  resize() { const w = Math.max(1, this.mount.clientWidth), h = Math.max(1, this.mount.clientHeight); this.renderer.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  // ---- light: a plain studio, or the light somebody rides in
  async light(id) {
    this.lit = id; const E = (this.envs[id] ||= await this._env(id)); if (this.dead || this.lit !== id) return; const s = this.scene, m = E.meta;
    s.environment = E.tex; s.environmentIntensity = m ? LIGHTS[id][1] : 0.75; s.background = m ? E.tex : new THREE.Color(0x4a4640); s.backgroundBlurriness = 0.42; s.backgroundIntensity = m ? (m.night ? 2.2 : 1) : 1;
    this.renderer.toneMappingExposure = m ? Math.min(m.exposure, 2.4) * 0.62 : 1; const ex = 1 / this.renderer.toneMappingExposure;
    this.lamp.intensity = m ? (m.night ? 2.4 : 1.7) * ex : 0.5; if (m) { this.sun.position.set(...m.sunDir).setY(Math.max(0.35, m.sunDir[1])).normalize().multiplyScalar(7); this.sun.color.setRGB(...m.sun); this.sun.intensity = m.night ? 2.2 : m.sunK * (0.25 + 1.2 * m.lit); this.rim.intensity = (m.night ? 2 : 0.9) * ex; this.rim.color.set(m.night ? 0xff4fa0 : 0xb8ccff); this.floor.material.opacity = 0.2 + 0.4 * m.lit; }
    else { this.sun.position.set(3.4, 5.2, 3); this.sun.color.set(0xfff0da); this.sun.intensity = 2.5; this.rim.intensity = 1.3; this.rim.color.set(0xa9c4ff); this.floor.material.opacity = 0.42; }
  }
  async _env(id) {
    if (id === 'studio') return { tex: this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture };
    const [all, im] = await Promise.all([fetch(`${BASE}plates.json`).then((q) => q.json()), fetch(`${BASE}${id}-e.png`).then((q) => q.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))]); // the probe is stored as in menuScene.js: square roots of light, over nine
    const c = document.createElement('canvas'), W = (c.width = im.width), H = (c.height = im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); const src = x.getImageData(0, 0, W, H).data, f = new Uint16Array(W * H * 4), half = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = (j * W + i) * 4, b = ((H - 1 - j) * W + i) * 4; for (let k = 0; k < 3; k++) f[b + k] = half((src[a + k] / 255) ** 2 * 9); f[b + 3] = half(1); }
    const eq = new THREE.DataTexture(f, W, H, THREE.RGBAFormat, THREE.HalfFloatType); Object.assign(eq, { mapping: THREE.EquirectangularReflectionMapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, needsUpdate: true }); const tex = this.pmrem.fromEquirectangular(eq).texture; eq.dispose(); return { tex, meta: all[id] };
  }

  // ---- what stands on it
  // { kind: 'bike' | 'gun' | 'mount', id, lvl, worn: on a rider or a bike, bike, rider, parts }
  // { kind: 'wear' | 'rider', id, bike, dye, pose, sex, frame, height, mine, plate }: fitting.js says who that is
  async show(q, keepView = false) {
    const key = JSON.stringify(q); if (key === this.key) return; const was = this.what, before = [this.size, this.mid?.clone()]; this.key = key; await this.rider; if (this.dead || this.key !== key) return; this._clear(); this.what = q; if (q.kind === 'wear' || q.kind === 'rider') { this._dress(q, keepView); this.onReady?.(q); return; } const bike = q.kind === 'bike' || q.kind === 'gear' || q.worn;
    if (bike) {
      const b = getBike(q.kind === 'bike' ? q.id : q.bike), pm = (this.pm = createBikeMesh(b.colors, b.style, 7)), P = q.parts || 0, own = (3 * P) / topOf('engine'), relic = q.kind === 'gun' && UNIQUES[q.id];
      applyGearVisuals(pm, { weaponId: q.kind === 'gun' ? gunModel(q.id) : 'pistol', weaponLvl: q.kind === 'gun' ? q.lvl : 1, tint: relic ? TINT[relic.damageType] : null, armourLvl: own, engineLvl: P, upgrades: { engine: P, tires: P, brakes: P, focus: own, armour: own }, auto: q.kind === 'mount' ? { id: q.id, lvl: q.lvl } : null }); if (q.kind === 'gear') fitTownGear(pm, [q.id]);
      this.ride = new RideBody(pm, { dirt: b.style === 'cross' }); this.ride.wantGun = q.kind === 'gun'; this.ride.aimPt.set(-0.2, 1.15, 50); this.root.add(pm.group); this.top = b.topSpeed; for (let i = 0; i < 50; i++) this._pose(0.05); pm.rider.group.visible = q.kind !== 'gear' && (q.rider !== false || q.kind === 'gun'); this._cubes();
    } else if (q.kind === 'gun') {
      const relic = UNIQUES[q.id], g = (this.gun = buildGun(gunModel(q.id), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide }), q.lvl, relic ? TINT[relic.damageType] : null)); this.root.add(g.group); this.kick = { x: 0, v: 0 }; // the garage's own gun steel
    } else { const g = buildBikeGun(q.id, q.lvl, this._steel()); this.root.add(g.root); }
    this.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } }); this.root.updateMatrixWorld(true);
    const box = new THREE.Box3(); this.root.traverse((o) => { if (o.isMesh && o.visible) box.expandByObject(o); }); this.size = box.getSize(v3()).length(); this.mid = box.getCenter(v3());
    if (!bike) { this.root.position.y = 0.02 - box.min.y; this.mid.y += this.root.position.y; } // small things stand on the floor
    if (q.kind === 'gear') { const b = new THREE.Box3().setFromObject(this.pm.chassis.userData.townGear); this.mid = b.getCenter(v3()); this.size = Math.max(0.62, b.getSize(v3()).length() * 1.1); this.best = [(this.mid.x < -0.04 ? -1 : 1) * 2.1, 0.32]; this.look('best', true); this.near = null; this.onReady?.(q); return; }
    if (q.kind !== 'bike' && bike) { const at = v3(); (q.kind === 'gun' ? this.pm.rider.gunMount : this.pm.autoGun.head).getWorldPosition(at); this.mid = at; this.size = 1.05; if (q.kind === 'gun') this.mid.lerp(this.pm.rider.muzzle.getWorldPosition(v3()), 0.5); }
    if (keepView && !bike && was?.kind === q.kind && !was.worn && was.id !== q.id && before[1]) { const k = this.size / before[0], o = this.orbit.target, d = this.cam.position.clone().sub(o).multiplyScalar(k); o.sub(before[1]).multiplyScalar(k).add(this.mid); this.cam.position.copy(o).add(d); this.go = null; } // a longer gun is further away, seen from the same side
    this.near = this.best = null; if (!keepView || !was || was.kind !== q.kind || !!was.worn !== !!q.worn) this.look(q.kind === 'bike' ? 'corner' : q.worn ? 'corner' : 'left', true); this.onReady?.(q);
  }
  // somebody in what they wear: on their feet, or on a machine. Close enough to see the piece it is about
  _dress(q, keepView) {
    const o = outfit(q), sit = q.pose === 'sit', pm = createBikeMesh(o.colors, o.bike.style, o.number, o.look, !sit), r = pm.rider; applyGearVisuals(pm, { armourLvl: o.plate, rank: o.rank }); if (o.cast?.friend) dressFriend(pm, o.cast); this.man = r; this.robot = !!o.cast?.robot;
    if (sit) { this.pm = pm; this.ride = new RideBody(pm, { dirt: o.bike.style === 'cross' }); this.root.add(pm.group); this.top = o.bike.topSpeed; for (let i = 0; i < 50; i++) this._pose(0.05, true); }
    else { r.group.removeFromParent(); r.gunMount.visible = false; this.root.add(r.group); r.afoot(); poseFolk(r); r.fly?.afoot(r); }
    this._cubes(); r.group.traverse((m) => { if (m.isMesh) m.receiveShadow = true; }); this.root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });
    r.fly?.L.forEach((l) => { l.a.name = `${l.c.part} ${l.c.soft} a`; l.b.name = `${l.c.part} ${l.c.soft} b`; }); // a name for every bone, the same whatever else is on
    const F = this._frame(); this.root.updateMatrixWorld(true); const up = F.matrixWorld.clone().invert(); this.bones = new Map(r.skel.bones.map((b) => [b.name, b])); this.rest = new Map(r.skel.bones.map((b) => [b.name, up.clone().multiply(b.matrixWorld)]));
    const [bone, y, tall, best] = SHOT[o.slot], near = `${o.slot} ${q.pose} ${q.height}`; this.mid = bone ? this.bones.get(bone).getWorldPosition(v3()) : v3(); this.mid.y += bone || !sit ? y : 0.84; this.size = tall / 1.45; this.best = best;
    if (!keepView || this.near !== near) this.look('best', true); this.near = near;
  }
  _steel() { if (!this.spare) this.spare = createBikeMesh(getBike('gp500').colors, 'sport', 7); return this.spare.mat; } // the paint and steel every machine shares
  // ---- in cubes, and shot at. cell: their size in metres, 0 for smooth
  who() { return this.man || (this.pm?.rider.group.visible ? this.pm.rider : null); }
  cubes(cell) { this.cell = cell; this._cubes(); }
  _cubes() { const r = this.who(); if (!r) return; this.gore.clear([r]); r.vox?.dispose(); if (this.cell) new VoxelBody(r, this.cell).mesh.frustumCulled = false; }
  // hit: { type, held, size }. at: where, in the world; left out: somewhere
  shoot(hit, at) { const r = this.who(); if (!r) return; this.root.updateMatrixWorld(true); this.gore.hit(r, { ...hit, robot: this.man && this.robot, from: this.cam.position, to: at }); }
  limb() { const r = this.who(); if (r?.vox) this.gore.sever(r); }
  open() { const r = this.who(); if (!r?.vox) return; r.vox.robot = !!(this.man && this.robot); slice(r); }
  mend(share = 1) { const r = this.who(); if (!r) return; const L = heal(listOf(r), share); this.gore.clear([r]); mend(r); if (share < 1) putOn(r, L); }

  _clear() { this.gore.clear([this.who()]); for (const o of [...this.root.children]) { this.root.remove(o); o.traverse((m) => { m.geometry?.dispose(); m.skeleton?.dispose(); }); } this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0); this.man?.dispose(); this.pm = this.ride = this.gun = this.man = this.rest = this.bones = null; }

  look(name, now = false) {
    const way = name === 'best' ? this.best : name, [az, el] = LOOKS[way] || way, d = (this.size || 2.4) * (this.what?.kind === 'bike' ? 0.98 : 1.45) / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) / 2 / Math.min(1, this.cam.aspect * 0.8), to = v3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(this.mid);
    if (now) { this.cam.position.copy(to); this.orbit.target.copy(this.mid); this.go = null; } else this.go = { to, at: this.mid.clone(), t: 0 };
  }
  view() { return [...this.cam.position.toArray(), ...this.orbit.target.toArray()].map((v) => +v.toFixed(3)); }
  setView(a) { if (a?.length === 6) { this.cam.position.fromArray(a); this.orbit.target.fromArray(a, 3); this.go = null; } }
  turn(on) { this.orbit.autoRotate = on; }
  sleep(on) { this.last = performance.now(); this.renderer.setAnimationLoop(on ? null : () => this.frame()); } // while the shooting range is open

  // the shot, as the hand feels it
  fire() {
    if (this.what?.kind !== 'gun') return; const at = v3(), dir = v3(0, 0, 1), g = this.gun || this.pm?.rider.gun; if (!g) return;
    if (this.gun) { fireGun(g); this.kick.v += 5; at.set(...g.muzzle); g.group.localToWorld(at); this.fx.fire(at, dir, g.kick.flash, g.kick.blue); } else { this.ride.fire(); this.pm.rider.muzzle.getWorldPosition(at); this.fx.fire(at, dir, g.kick.flash, g.kick.blue, this.pm.rider.muzzle); }
  }
  _pose(dt, rest = false) { // it rides on the spot, at whatever speed the engine is being driven. rest: standing still and upright, whatever the engine does
    const B = this.bench, on = !rest && B?.engineOn && B.bike.style === this.pm.style, v = on ? B.v : 0, l = rest ? 0 : this.lean; this.pm.group.rotation.z = -l;
    this.ride.update(dt, { speed: v, lean: l, yaw: 0, steer: 0, want: l, top: this.top, onRoad: true, throttle: on ? B.gas || 0 : 0, brake: on ? B.held.brake : 0, look: 0 }); const R = this.pm.rig; this.pm.wheels[0].rotation.x += (v / R.rf) * dt; this.pm.wheels[1].rotation.x += (v / R.rr) * dt;
  }
  frame() {
    const now = performance.now(), dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; if (!(dt > 0)) return; shared.time.value += dt;
    if (this.pm) this._pose(dt); else if (this.man?.fly) { this.man.fly.step(this.man, dt, 0); this.man.fly.place(this.man); } if (this.gun) { cycleGun(this.gun, dt); const k = this.kick; k.v += (-190 * k.x - 17 * k.v) * dt; k.x += k.v * dt; this.gun.group.position.z = -k.x * 0.16; this.gun.group.rotation.x = -k.x * 0.55; } this.fx.update(dt); this.gore.update(dt);
    if (this.go) { const G = this.go, k = 1 - Math.exp(-dt * 9); G.t += dt; this.cam.position.lerp(G.to, k); this.orbit.target.lerp(G.at, k); if (G.t > 0.8) this.go = null; }
    this.orbit.update(); this.lamp.position.copy(this.cam.position).sub(this.orbit.target).normalize().multiplyScalar(5).add(this.orbit.target); this.lamp.position.y += 2.2; this.lamp.target.position.copy(this.orbit.target); this.renderer.render(this.scene, this.cam); this._pins();
  }

  // ---- marks: click a spot, say what is wrong with it. Metres in the model's own frame: +x its left, +y up, +z ahead.
  // A rider moves: on him a mark also knows its bone (`on`) and the place in that bone's own frame (`q`), and `p` is where it is when he keeps still
  _frame() { return this.pm?.group || this.root; }
  pick(e) {
    const b = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.cam);
    const seen = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; }, hit = ray.intersectObject(this.root, true).find((h) => h.object.isMesh && seen(h.object)); if (!hit) return; if (this.aim) { this.shoot(this.aim, hit.point); return; } const F = this._frame(); F.updateWorldMatrix(true, false); const n3 = (v) => v.toArray().map((x) => +x.toFixed(3)), bone = this.rest && this._bone(hit); if (!bone) { this.onMark?.({ p: n3(F.worldToLocal(hit.point.clone())) }); return; }
    const at = bone.worldToLocal(hit.point.clone()); this.onMark?.({ p: n3(at.clone().applyMatrix4(this.rest.get(bone.name))), on: bone.name, q: n3(at) });
  }
  _bone({ object: o, face }) { // the bone a spot goes with, or null: that is the machine under him
    if (o.isSkinnedMesh) { const { skinIndex: I, skinWeight: W } = o.geometry.attributes, i = face.a; let k = 0; for (let c = 1; c < 4; c++) if (W.getComponent(i, c) > W.getComponent(i, k)) k = c; return o.skeleton.bones[I.getComponent(i, k)]; }
    for (; o; o = o.parent) if (o.isBone && this.bones.get(o.name) === o) return o; return null;
  }
  _pins() { const F = this._frame(), w = this.mount.clientWidth, h = this.mount.clientHeight, q = v3(); for (const [el, m] of this.pins) { if (!el) continue; const b = m?.on && this.bones?.get(m.on); if (!m || (m.on && !b)) { el.style.visibility = 'hidden'; continue; } if (b) b.localToWorld(q.fromArray(m.q)); else F.localToWorld(q.fromArray(m.p)); q.project(this.cam); el.style.transform = `translate(${((q.x + 1) / 2) * w}px, ${((1 - q.y) / 2) * h}px)`; el.style.visibility = q.z < 1 ? 'visible' : 'hidden'; } }

  dispose() { this.dead = true; this.ro.disconnect(); this.orbit.dispose(); this.renderer.setAnimationLoop(null); this._clear(); this.gore.dispose(); this.bakery.dispose(); this.pmrem.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove(); }
}
