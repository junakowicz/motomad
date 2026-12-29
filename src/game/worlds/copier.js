import * as THREE from 'three';
import { hex } from '../kit.js';
import { createBikeMesh, applyGearVisuals, makeVariantModel } from '../bikeMesh.js';
import { styledColors } from '../style.js';
import { getBike } from '../bikes.js';
import { upgradesOn } from '../career.js';
import { UNIQUES, gunModel } from '../weapons.js';
import { COPIER } from '../copy.js';
import * as P from './pulseKit.js';

// ---------------------------------------------------------------------------
// The copy machine in Tomorrow (copy.js): one thing out of the works of Bitomer,
// grown and cast in one piece. Two bays side by side with a post between them.
// What you own stands on the left under the ribs that read it; the shell on the
// right comes down, and when it goes up again there is another one.
//   copier(T, x, z, ry)   builds it into the town, front along ry
//   Copier                what the hub walks up to, like a person (hub.js npcs):
//                         show(row) puts a thing in, run() copies it
// ---------------------------------------------------------------------------
const { HUE, SHELL, SINEW, BONE, FLOW, FILM, RUN, COUNT, SIGN, LAMP, COOL, S, COL, Q, mul, mixc, loft, cast, tube, sheet, pane, bundle, plug, spline, solo, sst } = P;
const BAY = 1.62, FLOOR = 0.17, TOP = 2.52; // where the two things stand, left and right of the post; the height of the spine
const DARK = { col: hex(0x14110e), surf: S.rock }, STEEL = { col: COL.steel, surf: S.rust };

// a skin seen from both sides; everything in it goes 0..1
const web = (K, nu, nv, f, { col, uv, ...o }) => { for (const flip of [false, true]) sheet(K, nu, nv, (i, j) => { const q = f(i / nu, j / nv); return flip ? [q[0], q[1], q[2] - 0.012] : q; }, { ...o, flip, uv: (i, j) => uv(i / nu, j / nv), col: typeof col === 'function' ? (i, j) => col(i / nu, j / nv) : col }); };
const rib = (x, k = 0) => spline([[x, 0.1, -1.0], [x + k * 0.05, 1.0, -1.18], [x + k * 0.04, 2.1, -1.06], [x, TOP + 0.24, -0.5], [x, TOP + 0.2, 0.2], [x - k * 0.03, TOP - 0.12, 0.72]]);
export function copier(T, x, z, ry) {
  const { K, r } = T; P.ready(K); K.mats.wire ||= P.wireMat(); K.tile = { ...K.tile, wire: 1, poly: 1 };
  T.at(x, z, ry, () => {
    const pale = mul(HUE.bone, 0.62), skin = mul(HUE.tea, 0.7); T.collide(0, 0, 6.0, 2.5);
    // the foot: two shallow trays in one casting, scuffed where wheels go in and out
    loft(K, [{ y: -0.04, w: 6.0, d: 2.46, r: 0.55 }, { y: 0.1, w: 5.96, d: 2.42, r: 0.55 }, { y: FLOOR, w: 5.74, d: 2.2, r: 0.48 }], { col: (t) => mul(pale, 0.7 + 0.3 * t), n: 4, surf: [BONE, 0, 0, 0.85] });
    for (const s of [-1, 1]) { K.box('kit', 2.36, 0.02, 1.5, { x: s * BAY, y: FLOOR - 0.008, z: 0.08, ...DARK }); for (let i = 0; i < 5; i++) K.box('kit', 2.3, 0.02, 0.05, { x: s * BAY, y: FLOOR + 0.004, z: -0.46 + i * 0.27, col: mul(HUE.slate, 0.8), surf: S.rust }); }
    for (let i = 0; i < 12; i++) K.box('kit', 0.2, 0.012, 0.12, { x: -2.62 + i * 0.4 + (i > 5 ? 0.84 : 0), y: FLOOR - 0.004, z: 0.98, ry: 0.5, col: i % 2 ? hex(0x2a2520) : hex(0xb98a2a), surf: S.paint, ao: 1 });
    // the spine, and ribs that hang from it
    tube(K, spline([[-2.86, 0.1, -0.86], [-2.92, 1.5, -1.02], [-2.62, TOP, -0.96], [0, TOP + 0.16, -0.98], [2.62, TOP, -0.96], [2.92, 1.5, -1.02], [2.86, 0.1, -0.86]]), (t) => 0.13 + 0.035 * Math.abs(Math.sin(t * 74)), { n: 9, m: 74, len: 12, tiles: 2, col: (t) => mul(HUE.bone, 0.66 + 0.16 * Math.sin(t * 148)), surf: [BONE, 0, 0, 0.55] });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const at = s * BAY + (i - 1.5) * 0.68, k = i - 1.5; tube(K, rib(at, k), (t) => 0.085 * (1 - 0.62 * t) + 0.012, { n: 7, m: 18, len: 5, tiles: 1, col: s < 0 ? mul(HUE.bone, 0.74) : mul(mixc(HUE.bone, HUE.flesh, 0.4), 0.7), surf: [BONE, 0, 0, 0.45] }); K.at(at, TOP - 0.16, 0.73, 0, () => K.lathe('kit', [[0.012, -0.12], [0.035, -0.05], [0.045, 0.05], [0.02, 0.09]], 8, { ...STEEL, cap: false })); }
    // behind the ribs: on the left the squares that read, on the right skin with something running behind it
    pane(K, -BAY, 0.36, -1.0, 2.2, 1.68, [COUNT, 0.6, 22, 0.2], { cell: 0.1, col: mul(COOL, 0.75) });
    for (let i = 0; i < 3; i++) { const a = rib(BAY + (i - 1.5) * 0.68, i - 1.5), b = rib(BAY + (i - 0.5) * 0.68, i - 0.5); web(K, 6, 12, (u, v) => { const p = a(v * 0.62), q = b(v * 0.62), d = Math.sin(u * Math.PI) * 0.09; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u - d]; }, { uv: (u, v) => [u * 0.7 + i, v * 2.4], col: mul(HUE.amber, 0.8), surf: [FILM, 0.05, 0.3, 0.25] }); }
    K.box('kit', 2.5, 1.9, 0.06, { x: BAY, y: 0.2, z: -1.32, ...DARK }); for (let i = 0; i < 3; i++) tube(K, (t) => [BAY - 0.95 + i * 0.86 + 0.1 * Math.sin(t * 7 + i), 0.2 + t * 2.2, -1.24], () => 0.07, { n: 6, m: 14, len: 2.4, tiles: 1, col: mul(i % 2 ? HUE.muscle : HUE.flesh, 0.8), surf: [SINEW, 0, 0.5, 0.2] });
    // the post you stand at
    loft(K, [{ y: 0.1, w: 0.94, d: 2.1, r: 0.3 }, { y: 0.9, w: 0.8, d: 1.7, r: 0.3, z: -0.1 }, { y: 1.7, w: 0.7, d: 1.36, r: 0.28, z: -0.26 }, { y: 2.3, w: 0.92, d: 1.5, r: 0.36, z: -0.3 }, { y: 2.72, w: 0.86, d: 1.3, r: 0.4, z: -0.4 }], { col: (t) => mul(skin, 0.72 + 0.36 * t), n: 4, surf: [SHELL, 0, 0, 0.55] });
    for (const s of [-1, 1]) for (const y of [0.55, 0.98, 1.4]) cast(K, 0.1, 0.09, 1.1 - y * 0.2, { x: s * (0.45 - y * 0.06), y, z: -0.12, r: 0.04, n: 2, col: mul(HUE.slate, 0.7), surf: [SHELL, 0, 0, 0.6] }); // gills
    cast(K, 0.74, 0.13, 0.5, { y: 0.98, z: 0.86, rx: 0.42, r: 0.12, n: 3, col: mul(HUE.bone, 0.75), surf: [SHELL, 0, 0, 0.4] }); K.beam([0, 0.98, 0.8], [0, 0.5, 0.72], 0.12, STEEL); pane(K, -0.08, 1.06, 1.05, 0.42, 0.26, [COUNT, 2.4, 8, 0.4], { cell: 0.05, col: LAMP, rx: -Q + 0.42 });
    K.at(0.25, 1.17, 0.94, 0, () => K.lathe('kit', [[0.07, 0], [0.075, 0.03], [0.055, 0.075], [0.01, 0.09]], 12, { col: hex(0x9a2f1c), surf: S.paint, cap: false }), 0.42);
    P.mark(K, 0.44, 0.05, { y: 1.62, z: 0.5, col: mul(HUE.bone, 1.05), glow: [LAMP, 0.9] });
    // what it is made of is kept on top, and goes down on the right
    const sac = (y, k) => ({ y, w: 2.5 * k, d: 0.98 * k, r: 0.46 * k, z: -0.52 }); loft(K, [sac(2.66, 0.44), sac(2.76, 0.84), sac(2.94, 1.02), sac(3.14, 0.99), sac(3.32, 0.86), sac(3.42, 0.6)], { col: (t) => mul(mixc(HUE.amber, HUE.muscle, 0.3 + 0.5 * t), 0.5), n: 5, foot: true, surf: [FLOW, 0.05, 0.3, 0.45] });
    for (let i = 0; i < 5; i++) { const u = -1.0 + i * 0.5; tube(K, (t) => { const a = t * Math.PI, k = 1 - Math.abs(u) * 0.12; return [u, 3.02 + Math.sin(a) * 0.44 * k, -0.52 + Math.cos(a) * 0.52 * k]; }, () => 0.032, { n: 6, m: 14, len: 1.6, tiles: 1, col: mul(HUE.sinew, 0.62), surf: [SINEW, 0, 0.25, 0.3] }); }
    bundle(K, r, spline([[-2.7, 0.25, -1.12], [-1.8, 0.42, -1.3], [-0.9, 1.3, -1.28], [-0.7, 2.4, -1.05], [-0.5, 2.9, -0.8]]), 0.13, { strands: 5, twist: 0.5, m: 18, lit: 0.12, light: COOL, seg: 5 });
    for (const [x0, k] of [[0.8, 0.06], [1.5, -0.05], [2.3, 0.04]]) { bundle(K, r, spline([[x0 * 0.4 + 0.2, 3.1, -0.4], [x0 * 0.75 + 0.3, 3.22, -0.12], [x0, 2.86, 0.1], [x0 + k, 2.3, 0.08]]), 0.065, { strands: 4, twist: 0.9, m: 12, lit: 0, seg: 5 }); K.at(x0 + k, 2.06, 0.08, 0, () => { plug(K, 0.06, { h: 0.2, n: 9, col: mul(HUE.bone, 0.7) }); K.lathe('kit', [[0.014, -0.16], [0.03, -0.1], [0.055, 0.02]], 9, { ...STEEL, cap: false }); }); }
    for (let i = 0; i < 7; i++) { const a = [0.9, 1.4, 2.0, 2.5, 1.2, 2.2, 1.7][i], b = [0.7, 0.78, 0.72, 0.5, -0.5, -0.42, 0.62][i]; K.at(a, FLOOR, b, i, () => loft(K, [{ y: 0, w: 0.2 + 0.05 * (i % 3), d: 0.14, r: 0.07 }, { y: 0.03 + 0.012 * (i % 2), w: 0.1, d: 0.07, r: 0.034 }], { col: mul(HUE.amber, 0.7), n: 2, surf: [FLOW, 0, 0.4, 0.15] })); } // what dripped
    // its name, in its own squares, on two struts
    K.at(0, 3.78, -0.42, 0, () => { K.box('kit', 3.86, 0.62, 0.12, { y: -0.13, z: -0.08, col: mul(HUE.slate, 0.6), surf: S.rust }); for (const s of [-1, 1]) K.beam([s * 1.1, -0.1, -0.08], [s * 0.9, -0.55, -0.1], 0.07, STEEL); P.words(K, 'COPY MACHINE', 0.05, { col: LAMP, bright: 0.85 }); });
    // two that did not work out: a wheel that sagged, and a bin of ends
    tube(K, (t) => { const a = t * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return [3.16 + 0.07 * s, 0.31 + (s > 0 ? 0.3 : 0.27) * s - 0.03 * c * c, 0.34 + 0.35 * c + 0.05 * s]; }, (t) => 0.055 + 0.012 * Math.sin(t * 19), { n: 8, m: 30, len: 2, tiles: 1, col: mul(HUE.tar, 1.5), surf: [FLOW, 0, 0, 0.5] });
    T.at(-3.36, 0.5, 0.3, () => { T.solid(() => K.lathe('kit', [[0.24, 0], [0.3, 0.52], [0.27, 0.52], [0.22, 0.06]], 14, { col: mul(HUE.moss, 0.9), surf: S.rust, cap: false }), { r: 0.32 }); for (let i = 0; i < 7; i++) K.beam([Math.cos(i * 2.1) * 0.12, 0.2, Math.sin(i * 2.1) * 0.12], [Math.cos(i * 2.1 + 0.4) * 0.2, 0.62 + 0.09 * (i % 3), Math.sin(i * 2.1 + 0.4) * 0.2], 0.045, { col: mul(i % 2 ? HUE.amber : HUE.bone, 0.7), surf: S.paint }); });
  });
  const f = [Math.sin(ry), Math.cos(ry)]; T.copier = { x, z, ry, front: [x + f[0] * 1.2, z + f[1] * 1.2] };
}

const slow = () => matchMedia('(prefers-reduced-motion: reduce)').matches, junk = (g) => { g.removeFromParent(); g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); };
export class Copier {
  constructor(hub, { x, z, ry, front }) {
    this.hub = hub; Object.assign(this, { id: COPIER.id, name: COPIER.name, role: COPIER.role, x: front[0], z: front[1], y: hub.floor(front[0], front[1]), face: ry, h: ry, wide: 6 }); // wide: nothing that lies about is put closer to it than this
    const g = (this.root = new THREE.Group()); g.position.set(x, this.y, z); g.rotation.y = ry; hub.scene.add(g); this.mats = Object.fromEntries(Object.entries(P.loose).map(([k, f]) => [k, f()])); this.in = []; this.key = null; this.t = 0;
    const K = hub.T.K, add = (fn, o = {}) => { const m = new THREE.Group(); for (const [k, geo] of Object.entries(solo(K, fn))) { const q = new THREE.Mesh(geo, this.mats[k] || this.mats.kit); q.castShadow = q.receiveShadow = true; m.add(q); } Object.assign(m.position, o); g.add(m); return m; };
    // the shell of the right bay hangs from its upper edge; the reading bar runs along the left one
    this.shell = add((k) => { web(k, 34, 10, (u, v) => { const a = (u - 0.5) * 2, e = Math.pow(Math.abs(a), 5); return [a * 1.24, -v * 2.26, 0.94 - e * 0.5 + 0.022 * Math.sin(u * 107) + 0.03 * Math.sin(v * 5)]; }, { uv: (u, v) => [u * 3.4, v * 2.3], col: (u, v) => mul(mixc(HUE.milk, HUE.amber, 0.25 + 0.4 * v), 0.72), surf: [SHELL, 0, 0.1, 0.35] }); cast(k, 2.5, 0.1, 0.12, { y: -2.3, z: 0.93, r: 0.04, col: mul(HUE.slate, 0.8), surf: [SHELL, 0, 0, 0.5] }); }); this.shell.position.set(BAY, TOP + 0.02, 0);
    this.roll = add((k) => cast(k, 2.56, 0.24, 0.24, { y: -0.12, r: 0.1, n: 3, col: mul(HUE.bone, 0.7), surf: [SHELL, 0, 0, 0.5] })); this.roll.position.set(BAY, TOP + 0.06, 0.9);
    this.bar = add((k) => { for (const s of [-0.78, 0.86]) k.beam([0, 0, s], [0, 1.9, s], 0.06, STEEL); k.beam([0, 1.9, -0.78], [0, 1.9, 0.86], 0.08, STEEL); }); this.glow = add((k) => { pane(k, 0.04, 0.1, 0.86, 0.05, 1.7, [SIGN, 1, 0, 0.2], { cell: 0.05, col: COOL }); pane(k, 0.05, 1.86, 0.04, 1.6, 0.05, [SIGN, 1, 0, 0.3], { cell: 0.05, col: COOL, ry: Q }); }); this.bar.add(this.glow); this.pose(); hub.disp.push(this);
  }
  set pin(p) { this._pin = p; p.position.set(this.root.position.x, this.y + 4.95, this.root.position.z); } // the arrow everybody gets who has something to say
  get pin() { return this._pin; }

  // a click anywhere on it is a click on it, unless somebody stands right there. -> how far off, for hub.aim
  hit(ray) { this.root.updateMatrixWorld(); return ray.clone().applyMatrix4(this.root.matrixWorld.clone().invert()).intersectsBox(new THREE.Box3(new THREE.Vector3(-3, 0, -1.2), new THREE.Vector3(3, 4.1, 1.2))) ? 0.5 : 9; }
  // somebody is at it: a lamp from the far side of the town lights the bays (one more would cost every machine), and
  // the lens takes all of it into the free part of the picture. rect: that part, 0..1 from the top left corner; a: how wide the picture is for its height
  look([x0, y0, x1, y1] = [0, 0, 1, 1], a = this.hub.camera.aspect) {
    const p = this.root.position, H = 72 * Math.max(1, 0.85 / a) * Math.tan(THREE.MathUtils.degToRad(this.hub.camera.fov / 2)), zoom = Math.min(0.8, Math.max(7.3 / (H * a * (x1 - x0)), 5.7 / (H * (y1 - y0)))); // 7.3 by 5.7 m of picture hold the machine, its sign and you
    const e = new THREE.Matrix4().lookAt(new THREE.Vector3(1, 0.86, 1), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), right = new THREE.Vector3().setFromMatrixColumn(e, 0), up = new THREE.Vector3().setFromMatrixColumn(e, 1);
    this.view = { zoom, at: new THREE.Vector3(p.x, this.y + 1.5, p.z).addScaledVector(right, -H * a * zoom * ((x0 + x1) / 2 - 0.5)).addScaledVector(up, H * zoom * ((y0 + y1) / 2 - 0.5)) };
    if (this._pin) this._pin.visible = false; if (this.lamp) return; const l = [...this.hub.lamps].sort((q, w) => w.position.distanceTo(p) - q.position.distanceTo(p))[0]; if (!l) return;
    this.lamp = { l, at: l.position.clone(), c: l.color.clone(), i: l.intensity }; l.position.set(0, 3.5, 2.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.face).add(p); l.color.set(0xffe2b8); l.intensity = 38;
  }
  // stand in front of it first, so that you hide neither bay. -> true while you are on your way
  walk() {
    const P = this.hub.player, x = this.x + Math.sin(this.face) * 1.45, z = this.z + Math.cos(this.face) * 1.45, now = performance.now(); if (Math.hypot(P.x - x, P.z - z) < 0.6 || now - (this.went || -9e9) < 4000) { this.went = null; return false; }
    this.went = now; this.hub.goal = this.hub.route(x, z); this.hub.meet = this.id; return true;
  }
  // down: how far the shell is lowered, 0..1; read: where the bar is, 0..1, or null when it is not reading
  pose(down = 0, read = null) { this.shell.scale.y = 0.05 + 0.95 * down; this.shell.visible = down > 0.01; this.bar.position.set(-BAY - 1.2 + 2.4 * (read ?? 0), FLOOR, 0); this.glow.visible = read !== null; }
  thing(row, copy) { // yours as you ride it, or as it left the factory
    const g = new THREE.Group();
    if (row.kind === 'bike') { const b = getBike(row.id), pm = createBikeMesh(copy ? b.colors : styledColors(b.colors), b.style, 7, null, copy); if (!copy) { const up = upgradesOn(b.id); applyGearVisuals(pm, { weaponId: 'pistol', armourLvl: up.armour, engineLvl: up.engine, upgrades: up }); } pm.rider.group.removeFromParent(); this.hub.stand(pm, [0, 0, Q]); pm.group.position.set(0, 0, 0); g.add(pm.group); }
    else { const m = makeVariantModel(row.kind === 'auto' ? `a:${row.id}` : `w:${gunModel(row.id)}`, UNIQUES[row.id] ? 3 : row.lvl); m.position.y = 1.12; m.rotation.y = 0.2; g.add(m); for (const s of [-0.2, 0.2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 1.02, 7), this.mats.kit); p.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.geometry.attributes.position.count * 3).fill(0.16), 3)); p.geometry.setAttribute('aSurf', new THREE.BufferAttribute(new Float32Array(p.geometry.attributes.position.count * 4), 4)); p.position.set(s, 0.5, 0); g.add(p); } }
    g.position.set(copy ? BAY : -BAY, FLOOR, 0.02); g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); this.root.add(g); return g;
  }
  // what is in the left bay: a row of copies(), or nothing. The one you came on is not in two places
  show(row) {
    if (this.busy) return; const key = row && !row.lock ? row.key : null; if (key === this.key) return; this.key = key; this.empty();
    if (key) this.in = [this.thing(row, false)]; this.hub.pm.group.visible = !(key && row.kind === 'bike' && row.you);
  }
  empty() { for (const g of this.in) junk(g); this.in = []; }
  // the shell comes down, the bar reads, the shell goes up, and there it is. done() as soon as it can be seen
  run(row, done) {
    if (this.busy) return; const clear = () => { for (const g of this.in.slice(1)) junk(g); this.in.length = Math.min(1, this.in.length); }, end = () => { this.busy = false; this.pose(); done?.(); }; if (slow()) { clear(); this.in.push(this.thing(row, true)); end(); return; }
    this.busy = true; let t = 0, last = performance.now(), made = false; const step = (now) => { if (this.hub.disposed || !this.busy) return; t += Math.min(0.05, (now - last) / 1000); last = now; if (!made && t > 0.75) { made = true; clear(); this.in.push(this.thing(row, true)); }
      this.pose(sst(0, 0.6, t) * (1 - sst(2.0, 2.6, t)), t > 0.45 && t < 2.1 ? sst(0.45, 2.1, t) : null); if (t < 2.65) requestAnimationFrame(step); else end(); }; requestAnimationFrame(step);
  }
  close() { this.busy = false; this.pose(); this.key = null; this.empty(); this.hub.pm.group.visible = true; if (this._pin) this._pin.visible = true; this.view = null; const q = this.lamp; if (q) { q.l.position.copy(q.at); q.l.color.copy(q.c); q.l.intensity = q.i; this.lamp = null; } }
  dispose() { this.empty(); junk(this.root); for (const m of Object.values(this.mats)) m.dispose(); }
}
void RUN;
