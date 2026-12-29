// ---------------------------------------------------------------------------
// The turntable behind <Preview>: one small lit corner that every preview on the
// screen shares, drawn by the renderer the thumbnails already have (thumbs.js), so
// it never costs a WebGL context of its own. Each picture is copied onto a plain
// canvas. What stands there is built a moment after you stop on it (onshow.js),
// the last few are kept, and all of it goes a little after the last preview has.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { bench } from './thumbs.js';
import { shared } from '../game/materials.js';
import { SurfaceBakery } from '../game/surfaces.js';
import { machineMat } from '../game/bikeParts.js';
import { loadRider } from '../game/rider.js';
import { Livery } from '../game/livery.js';
import { now as detail } from '../game/detail.js';
import { brightMat, clearMat } from '../game/things.js';
import { fresh } from '../game/voxel.js';
import { build, canShow, signOf } from '../game/onshow.js';

const REST = 140, KEEP = 5, FOV = 24, SPIN = 0.42, TAN = Math.tan((FOV * Math.PI) / 360); // ms to rest on a thing before it is built; how many of them stay; radians a second
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), v3 = (...a) => new THREE.Vector3(...a);

// ---- the corner ------------------------------------------------------------------
let corner = null, users = 0, leaving = 0, line = Promise.resolve();
class Corner {
  constructor() {
    const { renderer, room } = bench(), S = (this.S = new THREE.Scene()); this.r = renderer; this.cam = new THREE.PerspectiveCamera(FOV, 1.5, 0.02, 60); S.environment = room; S.environmentIntensity = 0.85;
    this.sheet = new SurfaceBakery(renderer, { size: detail.rank > 1 ? 512 : 256 }); this.grime = this.sheet.get('grime', { relief: 0.03, metres: 3 }).map; this.livery = new Livery({ px: 512 }); this.mat = machineMat(); this.glass = clearMat(); this.bright = brightMat(); this.skin = fresh(); this.kept = new Map();
    const key = (this.key = new THREE.DirectionalLight(0xffe2bd, 3.6)), lamp = (this.lamp = new THREE.DirectionalLight(0xffeedd, 1.1)), rim = (this.rim = new THREE.DirectionalLight(0xffa75a, 2.6)), cold = (this.cold = new THREE.DirectionalLight(0xa9c4ff, 1.3)); // a warm one from the upper left, one over your shoulder so that no side is ever black, and two behind that draw the outline on a dark board
    key.castShadow = true; key.shadow.mapSize.setScalar(detail.rank > 1 ? 1024 : 512); key.shadow.bias = -0.0005; key.shadow.radius = 4; S.add(new THREE.HemisphereLight(0xd6dbe4, 0x4a3c2c, 0.95), key, key.target, lamp, rim, cold);
    this.spin = new THREE.Group(); this.hold = new THREE.Group(); this.spin.add(this.hold); S.add(this.spin);
    const floor = (this.floor = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.55 }))); floor.receiveShadow = true;
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; const q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.85)'); q.addColorStop(0.45, 'rgba(0,0,0,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    this.dark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); this.dark.renderOrder = -1; S.add(floor); this.hold.add(this.dark);
  }

  // everybody in the game shares these: ours for as long as fn runs, then theirs again
  borrow(fn) {
    const s = shared, R = this.r, was = [s.grime.value, s.keepAlpha.value, s.wet.value, s.decals.value, s.dust.value.clone(), s.bounce.value.clone()], on = [R.toneMapping, R.toneMappingExposure, R.shadowMap.enabled, R.shadowMap.type];
    s.grime.value = this.grime; s.keepAlpha.value = 1; s.wet.value = 0; s.decals.value = this.livery.atlas?.tex || null; s.dust.value.set(0x5c4f3e); s.bounce.value.set(0); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    try { return fn(); } finally { [s.grime.value, s.keepAlpha.value, s.wet.value, s.decals.value] = was; s.dust.value.copy(was[4]); s.bounce.value.copy(was[5]); [R.toneMapping, R.toneMappingExposure, R.shadowMap.enabled, R.shadowMap.type] = on; }
  }
  // built, and its shaders ready, before it is seen. -> the model, or null
  async make(key, you) {
    const id = signOf(key, you), old = this.kept.get(id); if (old) { this.kept.delete(id); this.kept.set(id, old); return old; }
    const m = this.borrow(() => build(key, you, this)); if (!m) return null; m.id = id; this.kept.set(id, m);
    for (const [k, x] of this.kept) { if (this.kept.size <= KEEP) break; if (x !== m && !x.shown) { this.kept.delete(k); x.drop(); } }
    let wait; this.pose(m, m.az, m.el, 1, 1.5); this.set(m); this.borrow(() => { wait = this.r.compileAsync(this.S, this.cam); }); this.hold.remove(m.root); await Promise.race([wait, new Promise((r) => setTimeout(r, 2500))]); return this.gone ? null : m;
  }
  has(key, you) { return this.kept.get(signOf(key, you)); }

  // where the lens and the lamps stand for it. az, el: from which side, near: 1 or a little closer
  pose(m, az, el, near, aspect) {
    const wide = Math.atan(TAN * aspect), tall = m.half * Math.cos(el) + m.reach * Math.abs(Math.sin(el)) * 0.85, d = (Math.max(m.reach / Math.sin(wide), tall / TAN + m.reach * 0.45) * 1.05) / near, size = Math.max(m.half, m.reach), C = this.cam, k = this.key; m.at = [az, el];
    this.spin.rotation.y = -az; this.hold.position.set(-m.mid.x, -m.mid.y, -m.mid.z); C.aspect = aspect; C.near = d * 0.05; C.far = d * 4; C.position.set(0, Math.sin(el) * d, Math.cos(el) * d); C.lookAt(0, 0, 0); C.updateProjectionMatrix();
    k.position.set(-0.62, 1.05, 0.72).multiplyScalar(size * 4); const c = k.shadow.camera; c.left = c.bottom = -size * 1.25; c.right = c.top = size * 1.25; c.near = size; c.far = size * 9; c.updateProjectionMatrix(); k.shadow.normalBias = size * 0.008;
    this.lamp.position.set(0.5, 0.55, 1); this.rim.position.set(0.9, 0.7, -1); this.cold.position.set(-1, 0.5, -0.8);
    const y = m.floor - m.mid.y, [fx, fz] = m.foot || [m.reach, m.reach]; this.floor.visible = this.dark.visible = !!m.ground; this.floor.position.y = y; this.floor.scale.setScalar(size * 5); this.dark.position.set(m.mid.x, m.floor + size * 0.002, m.mid.z); this.dark.scale.set(fx * 1.5 + size * 0.1, 1, fz * 1.5 + size * 0.1);
  }
  set(m) { if (m.root.parent !== this.hold) this.hold.add(m.root); }
  draw(m, view, w, h) {
    const R = this.r, at = R.getSize(v3()); if (R.getPixelRatio() !== 1) R.setPixelRatio(1); if (at.x !== w || at.y !== h) R.setSize(w, h, false); R.setViewport(0, 0, w, h);
    this.pose(m, view.az, view.el, view.near, w / h); this.set(m); this.borrow(() => R.render(this.S, this.cam)); this.hold.remove(m.root);
    const c = view.canvas, g = c.getContext('2d'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else g.clearRect(0, 0, w, h); g.drawImage(R.domElement, 0, 0);
  }
  get lost() { return this.r.getContext().isContextLost(); }
  leave() { this.gone = true; for (const m of this.kept.values()) m.drop(); this.kept.clear(); this.livery.dispose(); this.sheet.dispose(); this.mat.dispose(); this.glass.dispose(); this.bright.dispose(); this.skin.dispose(); this.key.shadow.map?.dispose(); this.key.dispose(); for (const o of [this.floor, this.dark]) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } if (!this.lost) this.r.setSize(8, 8, false); }
}
function use() { if (corner && (corner.lost || corner.r !== bench().renderer)) { corner.leave(); corner = null; } return (corner ||= new Corner()); }
export const inside = () => (corner ? { ...corner.r.info.memory, kept: corner.kept.size, lost: corner.lost } : null); // for a look from outside (tests)

// ---- one preview -----------------------------------------------------------------
// on(state): 'wait' nothing to see yet, 'on', 'none' there never will be (no model, or no WebGL). still: one picture, then it rests
export class Showcase {
  constructor(canvas, { on = () => {}, still = false } = {}) { Object.assign(this, { canvas, on, still, near: 1, want: null, m: null, az: 0, el: 0.2, v: 0, dir: 1, idle: 9, hold: false }); users++; clearTimeout(leaving); this.loop = this.loop.bind(this); if (still) addEventListener('resize', (this.again = () => { if (this.done && Math.abs(this.canvas.clientWidth - this.done) > 8) { this.done = 0; this.want = null; this.show(...this.args); } })); }

  show(key, you) {
    const id = key ? signOf(key, you) : null; if (id === this.want) return; this.want = id; this.args = [key, you]; clearTimeout(this.timer); if (!key) return; if (!canShow(key)) { this.put(null); this.on('none'); return; }
    const got = corner && !corner.lost && corner.has(key, you); if (got?.ready) { this.put(got); return; }
    this.put(null); this.on('wait'); this.timer = setTimeout(() => (this.still ? this.queue(id) : this.make(id)), REST);
  }
  // pictures in a list: one after the other, and only the ones that are on the screen
  queue(id) {
    const c = this.canvas.getBoundingClientRect(); if (this.want !== id || this.over) return; if (c.bottom < -60 || c.top > innerHeight + 60) { this.timer = setTimeout(() => this.queue(id), 200); return; }
    line = line.then(() => this.want === id && !this.over && this.make(id)).then(() => new Promise((r) => setTimeout(r, 30)));
  }
  async make(id, again = false) {
    try { await loadRider(); if (this.want !== id || this.over) return; const c = use(), m = await c.make(...this.args); if (!m) throw new Error('nothing to show'); m.ready = true; if (this.want === id && !this.over) this.put(m); }
    catch (e) { if (this.want !== id || this.over) return; if (!again) { this.timer = setTimeout(() => this.make(id, true), 700); return; } console.warn('no preview of', this.args[0], e); this.on('none'); }
  }
  put(m) {
    if (this.m) this.m.shown = Math.max(0, (this.m.shown || 0) - 1); this.m = m; if (!m) return; m.shown = (m.shown || 0) + 1; [this.az, this.el] = [m.az, m.el]; this.near = 1; this.v = 0; this.dir = 1; this.idle = 9; this.last = 0; this.t = 0; this.fresh = true; this.on('on', m); cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.loop);
  }

  // a hand on it. x, y in radians; push: a shove from a key
  turn(x, y) { this.az += x; this.el = clamp(this.el + y, -0.25, 1.35); this.v = 0; this.idle = 0; this.fresh = true; }
  let(v) { this.v = clamp(v, -6, 6); this.idle = 0; }
  push(d) { this.v = clamp(this.v + d * 1.5, -3.4, 3.4); this.idle = 0; }
  zoom(k) { this.near = clamp(this.near * k, 0.75, 2.4); this.fresh = true; }

  step(dt) {
    const m = this.m; this.idle += dt; this.t += dt; m.step?.(dt); if (this.hold) return; let want = 0;
    if (!calm && !this.still && this.idle > 2.2) { // turns by itself: all the way round, or to and fro over the side that matters
      if (m.swing) { const off = ((((this.az - m.az + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI; if (off > m.swing) this.dir = -1; else if (off < -m.swing) this.dir = 1; } want = this.dir * SPIN * (m.quick ? 0.5 + 1.5 * Math.sin(this.az - m.az) ** 2 : 1); // a gun end on says little
    }
    this.v += (want - this.v) * (1 - Math.exp(-dt * (this.idle > 2.2 ? 1.3 : 3))); this.az += this.v * dt;
  }
  loop(t) {
    if (this.over || !this.m) return; this.raf = requestAnimationFrame(this.loop); const gap = detail.rank < 2 ? 31 : 15; if (this.last && t - this.last < gap) return; const dt = this.last ? Math.min(0.05, (t - this.last) / 1000) : 0.016; this.last = t;
    if (!corner || corner.lost) { const [k, y] = this.args; this.want = null; this.m = null; this.show(k, y); return; } // the browser took the context back
    const c = this.canvas, box = c.getBoundingClientRect(), pr = Math.min(window.devicePixelRatio || 1, [1, 1.25, 2, 2][detail.rank]), w = Math.round(c.clientWidth * pr), h = Math.round(c.clientHeight * pr); if (w < 8 || h < 8 || box.bottom < 0 || box.top > innerHeight) return;
    this.step(dt); if (this.still && !this.fresh && c.width === w) { if (this.t > 0.4) { cancelAnimationFrame(this.raf); this.m.shown--; this.m = null; this.done = c.clientWidth; } return; } this.fresh = false; corner.draw(this.m, this, w, h); // a picture in a list does not need its model any more
  }
  close() { if (this.over) return; this.over = true; if (this.again) removeEventListener('resize', this.again); clearTimeout(this.timer); cancelAnimationFrame(this.raf); this.put(null); this.canvas.width = this.canvas.height = 0; users--; if (!users) { clearTimeout(leaving); leaving = setTimeout(() => { if (!users && corner) { corner.leave(); corner = null; } }, 4000); } }
}
