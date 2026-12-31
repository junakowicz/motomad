import * as THREE from 'three';
import { Boss, wrap, ease } from './boss.js';
import { Many, Hot, Lamps, tyre, ram, Spring, go, tint, rr, RUST, STEEL, DARK, YEL, S, COL, hex, Q } from './parts.js';
import { signTexture } from '../districts.js';
import { outline } from './floor.js';
import * as B from '../structures.js';

// THE COLLECTOR, Ember Flat. A toll plaza on wheels: a tractor and six trailers.
// It drives round you until its own length is the wall. Its turning circle is
// what it is: ride inside it and it stays on full lock, bends a little further
// every second, and folds up. The hindmost coupling is then the way in.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), LANE = [COL.red, COL.white], DT = 1 / 60;
export const says = ['The engine covers are off. Go on with the last coupling.', 'The trailers are gone. Make it skid, then shoot the engine.'];
export const nudge = 'Stay on the inside of its turn until it folds up. Then shoot the last coupling and nothing else.';

// ---- the place: the hole in the middle of an interchange that nobody maintains ----------------------
export const arena = {
  shape: { r: 100 }, floor: 'asphalt', broken: 0.24, crowd: 1.1, banners: ['EXACT CHANGE', 'LANE 7 CLOSED', 'NO REFUNDS', 'HAVE COINS READY', 'EMBER FLAT TOLL AUTHORITY'],
  paint(g, r) { // the lanes of the old plaza run straight through
    g.save(); g.rotate(0.22); g.strokeStyle = 'rgba(226,216,190,.62)'; g.lineWidth = 0.42; for (let i = -5; i <= 5; i++) { g.setLineDash(i % 5 ? [4, 6] : []); g.beginPath(); g.moveTo(i * 7.5, -110); g.lineTo(i * 7.5, 110); g.stroke(); } g.setLineDash([]);
    for (let i = -5; i < 5; i++) { g.save(); g.translate(i * 7.5 + 3.75, -26 + (i % 2) * 3); g.scale(1, -2.4); g.fillStyle = 'rgba(226,216,190,.5)'; g.font = 'bold 3.4px Impact, sans-serif'; g.textAlign = 'center'; g.fillText(i % 3 ? 'TOLL' : 'SLOW', 0, 0); g.restore(); }
    g.strokeStyle = 'rgba(206,156,40,.55)'; g.lineWidth = 0.7; for (const z of [-8, 8]) { g.beginPath(); g.moveTo(-60, z); g.lineTo(60, z); g.stroke(); } g.restore(); void r;
  },
  outside(P, K, r) { // the ring road on its piers, half of it still up; the stack behind it; the sign you can see from everywhere
    const R0 = P.f.reach + 27, n = 26, H = 19, len = 6.283 * R0 / n;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * 6.283, x = Math.sin(a) * R0, z = Math.cos(a) * R0, gone = [2, 3, 9, 17, 18, 21].includes(i), next = [1, 8, 16, 20].includes(i), prev = [4, 10, 19, 22].includes(i);
      P.at(x, z, a, () => {
        const g0 = P.height(x, z); K.at(0, g0, 0, Q, () => B.pier(K, r, H - g0 - (gone ? rr(r, 3, 9) : 0), { w: 10, y0: -3 }));
        if (gone) { K.at(0, g0 - 0.5, -3, 0, () => B.rubble(K, r, 17, 13, 30, { big: 3 })); if (i % 2) K.at(-6, 1.5, 2, 0.3, () => B.deckSpan(K, r, 14, { w: 10, ragA: true, ragB: true }), -0.35, 0.42); }
        else { K.at(-len / 2, H, 0, 0, () => B.deckSpan(K, r, len + 0.3, { w: 11, ragB: next, ragA: prev })); if (r() < 0.6) K.at(rr(r, -6, 6), H + 0.42, rr(r, -2.5, 2.5), Q + rr(r, -0.3, 0.3), () => (r() < 0.16 ? B.bus(K, r) : B.car(K, r))); if (i % 3 === 0) K.at(0, H + 0.4, 5, 0, () => B.lampPost(K, r)); }
      });
    }
    P.at(8, P.f.reach + 74, Math.PI, () => { for (const [y, ry, l] of [[13, 0.5, 90], [22, -0.35, 110], [31, 0.12, 120]]) K.at(-Math.cos(ry) * l / 2, y, Math.sin(ry) * l / 2, ry, () => { for (let k = 0; k < l / 30; k++) K.at(k * 30, 0, 0, 0, () => { B.deckSpan(K, r, 30, { w: 12, ragB: y > 25 && k === 2 }); K.at(15, -0.4, 0, 0, () => B.pier(K, r, 0, { w: 10, y0: -y - 6 })); }); }); }); // three levels, one missing piece
    P.at(-64, P.f.reach + 34, Math.PI - 0.5, () => {
      for (const x of [-9, 9]) { K.beam([x, -4, 0], [x, 46, 0], 1.3, RUST); K.beam([x, -4, -6], [x, 34, 0], 0.7, RUST); } for (let y = 4; y < 44; y += 7) { K.beam([-9, y, 0], [9, y + 7, 0], 0.4, RUST); K.beam([9, y, 0], [-9, y + 7, 0], 0.4, RUST); }
      K.box('kit', 34, 15, 1.4, { y: 38, col: tint(COL.red, 0.85), surf: S.paint }); K.box('kit', 35, 0.8, 2, { y: 53, ...RUST }); K.box('kit', 35, 0.8, 2, { y: 37.4, ...RUST }); for (const x of [-15, 0, 15]) P.lamp(x, 54.5, 1.4, 0xffb060, 5);
      (P.texts ||= []).push({ text: 'EMBER', w: 31, h: 8.4, m: K.M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 47.4, 0.75)) }, { text: 'LAST COFFEE FOR 90 MILES', w: 31, h: 4, m: K.M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 40.6, 0.75)) });
    });
    for (const [a, d, f] of [[1.25, 105, () => B.skyscraper(K, r, { h: 82 })], [1.62, 145, () => B.smokestack(K, r, { h: 64 })], [-1.2, 120, () => B.frame(K, r, { w: 30, d: 16, floors: 8 })], [-1.65, 95, () => B.waterTower(K, r, { h: 24 })], [2.5, 120, () => B.pylon(K, r, {})], [-2.4, 130, () => B.pylon(K, r, {})]]) { const x = Math.sin(a) * (P.f.reach + d), z = Math.cos(a) * (P.f.reach + d); K.key = 'far'; K.at(x, P.height(x, z) - 1, z, a + Math.PI, f); }
  },
  things(P, K, r) { // what is left of the booths: islands you can hide behind, once. Two ramps of fallen slab
    const c = Math.cos(0.22), s = Math.sin(0.22), put = (u, v) => [u * c + v * s, -u * s + v * c];
    for (const u of [-30, -15, 15, 30]) { const [x, z] = put(u, 0); P.cover(x, z, 0.22, [2.6, 7.4], 4.6, 9, (M, q) => {
      M.box('kit', 2.5, 0.42, 7.4, { col: COL.concL, ao: 0.8 }); for (const e of [-3.1, 3.1]) M.lathe('kit', [[0.5, 0], [0.5, 1.2], [0.42, 1.3]], 10, { z: e, y: 0.3, ...YEL }); M.box('kit', 1.7, 2.5, 2.2, { y: 0.42, col: tint(COL.teal, 0.9), surf: S.paint }); M.box('kit', 1.74, 0.9, 2.0, { y: 1.5, col: COL.black, surf: S.glass, ao: 1 });
      M.box('kit', 4.4, 0.35, 4.4, { y: 3.9, rz: rr(q, -0.05, 0.05), col: tint(COL.cream, 0.9), surf: S.paint }); for (const w of [-0.8, 0.8]) for (const e of [-1, 1]) M.beam([w, 0.4, e], [w, 4, e], 0.14, STEEL); }); }
    const [rx, rz] = put(0, 44), [qx, qz] = put(2, -46); P.ramp(rx, rz, 0.22 + Q, 7, 11, 1.7); P.ramp(qx, qz, 0.22 - Q, 7, 11, 1.7);
  },
};

const Z = 1.34, FWD = 2.4 * Z; // drawn as a road train, built a third bigger than any road ever carried. FWD: from its hind axles, where it turns, to its middle
const UNIT = [ // half width, axle, rear hitch, height; along z from its middle
  { len: 9.6, hw: 2.0, ax: -2.4, rear: -4.7, tall: 5.4 }, ...Array.from({ length: 6 }, (_, i) => ({ len: 5.9, hw: 1.85, front: 4.9, ax: -0.15, rear: -3.1, tall: [5.6, 4.9, 6.6, 6.4, 5.8, 6.0][i] })),
].map((u) => Object.fromEntries(Object.entries(u).map(([k, v]) => [k, v * Z])));
const WHEELS = [[[-1.72, 3.1, 1.12], [1.72, 3.1, 1.12], [-1.75, -1.7, 1.12], [1.75, -1.7, 1.12], [-1.75, -3.7, 1.12], [1.75, -3.7, 1.12]], ...Array.from({ length: 6 }, () => [[-1.6, 1.45, 0.92], [1.6, 1.45, 0.92], [-1.6, -1.55, 0.92], [1.6, -1.55, 0.92]])];

class Collector extends Boss {
  build() {
    const { make, root } = this, r = this.r; this.units = UNIT.map((u, i) => { const o = new THREE.Group(); o.scale.setScalar(Z); o.add(make((K) => (i ? this.load(K, r, i) : this.tractor(K, r)))); root.add(o); return { ...u, i, o, x: 0, z: 0, h: 0, roll: new Spring(0, 0.9, 0.22), pitch: new Spring(0, 1.3, 0.3), spin: 0, on: true, fall: 0 }; }); this.T = this.units[0].o;
    // signs, one sheet of paint for all of them
    const tex = signTexture(1024, 512, (g, w, h) => { const line = (t, y, bg, fg) => { g.fillStyle = bg; g.fillRect(0, y, w, h / 4); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(9, y + 9, w - 18, h / 4 - 18); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 104; do { g.font = `${s}px Impact, sans-serif`; s -= 4; } while (g.measureText(t).width > w - 70); g.fillText(t, w / 2, y + h / 8 + 5); }; line('EXACT CHANGE ONLY', 0, '#1d3a2c', '#d8d0b8'); line('THANK YOU. DRIVE SAFELY.', h / 4, '#7b2418', '#e4d8b8'); line('PAY HERE  PAY AGAIN AHEAD', h / 2, '#b58a26', '#17120a'); line('LANE CLOSED', h * 0.75, '#17150f', '#c23a22'); }, r), mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 }); this.disp.push(tex, mat);
    const sign = (o, k, w, h, x, y, z, ry = 0) => { const g = new THREE.PlaneGeometry(w, h), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setY(i, 1 - (k + 1 - U.getY(i)) / 4); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.y = ry; o.add(m); this.disp.push(g); };
    sign(this.T, 0, 3.7, 0.86, 0, 5.64, 3.4); sign(this.units[6].o, 1, 3.3, 0.95, 0, 2.3, -3.06, Math.PI); for (const s of [-1, 1]) { sign(this.units[4].o, 2, 5.0, 1.0, s * 1.9, 4.75, 0, s * Q); sign(this.units[5].o, 3, 2.6, 0.7, s * 1.95, 5.35, 0, s * Q); }
    // everything that turns or swings
    this.wheels = new Many(make((K) => tyre(K, 1, 0.92)), 30, root, this.disp);
    this.arms = new Many(make((K) => { for (let i = 0; i < 6; i++) K.box('kit', 0.2, 0.26, 0.72, { y: -0.13, z: -0.36 - i * 0.7, col: LANE[i % 2], surf: S.paint, ao: 1 }); K.beam([0, 0.2, -0.2], [0, 0.12, -3.6], 0.05, STEEL); K.box('kit', 0.3, 0.5, 0.3, { y: -0.25, z: -4.3, ...DARK }); K.lathe('kit', [[0.34, 0], [0.34, 0.6]], 10, { y: -0.3, ...DARK }); }), 10, root, this.disp);
    this.arm = []; for (let i = 2; i <= 6; i++) for (const s of [-1, 1]) { const p = new THREE.Object3D(); p.position.set(s * 2.0, 1.2, 2.3); this.units[i].o.add(p); const a = { p, s, u: i, out: 0, to: 0, solid: this.solid(p, { w: 0.5, d: 4.4 * Z, z: -2.2, y0: -1.0, y1: 0.5, run: 36, name: 'arms' }) }; a.solid.on = false; this.arm.push(a); }
    this.thrower = new THREE.Group(); this.thrower.position.set(0, 3.0, -1.6); this.units[1].o.add(this.thrower);
    this.thrower.add(make((K) => { for (const s of [-0.5, 0.5]) K.beam([s, 0, 0], [s * 0.7, 0.2, 4.4], 0.26, { col: COL.yellow, surf: S.paint }); for (let i = 1; i < 5; i++) K.beam([-0.5, 0.05, i * 0.85], [0.5, 0.1, i * 0.85 + 0.4], 0.1, STEEL); K.box('kit', 1.9, 0.2, 1.7, { y: 0.0, z: 4.9, ...RUST }); for (const s of [-1, 1]) K.box('kit', 0.16, 0.9, 1.7, { x: s * 0.95, y: 0.1, z: 4.9, ...RUST }); K.box('kit', 1.9, 0.9, 0.16, { y: 0.1, z: 5.75, ...RUST }); K.box('kit', 1.7, 1.3, 1.3, { y: -0.7, z: -0.9, ...DARK }); }));
    this.push = ram(make, this.units[1].o, 0.19); this.pA = new THREE.Vector3(0, 2.5, 0.4); this.pB = new THREE.Vector3();
    this.gate = new THREE.Group(); this.gate.position.set(-1.9, 4.75, 3.45); this.T.add(this.gate); this.gate.add(make((K) => { for (let i = 0; i < 7; i++) K.box('kit', 0.62, 0.2, 0.12, { x: 0.2 + i * 0.6, y: -0.1, col: LANE[i % 2], surf: S.paint, ao: 1 }); K.box('kit', 0.9, 0.5, 0.4, { x: -0.5, y: -0.25, ...DARK }); }));
    // plates over the engine: they are the first thing to go, and it is what is under them that matters
    this.plates = [[-1.25, 2.1, 0], [1.25, 2.1, 0], [0, 3.92, 1]].map(([x, y, lid]) => { const o = new THREE.Group(); o.position.set(x, y, -0.95); o.add(make((K) => { if (lid) { K.box('kit', 2.7, 0.14, 2.9, { col: tint(COL.yellow, 0.7), surf: S.rust }); for (let i = 0; i < 5; i++) K.box('kit', 2.3, 0.1, 0.2, { y: 0.14, z: -1.1 + i * 0.55, ...DARK }); } else { K.box('kit', 0.14, 1.9, 2.9, { col: tint(COL.yellow, 0.66), surf: S.rust }); for (let i = 0; i < 3; i++) K.box('corr', 0.06, 0.42, 2.6, { x: Math.sign(x) * 0.1, y: 0.18 + i * 0.6, col: [0.6, 0.42, 0.3] }); } })); this.T.add(o); return { o, home: o.position.clone() }; });
    // the soft places
    const ball = (K) => { K.lathe('kit', [[0.05, -0.5], [0.42, -0.3], [0.5, 0], [0.42, 0.3], [0.05, 0.5]], 14, {}); for (const s of [-1, 1]) K.box('kit', 0.16, 0.5, 1.1, { x: s * 0.42, y: -0.25, z: 0.1 }); };
    this.joint = this.units.map((u, i) => { if (!i) return null; const hot = new Hot(make, u.o, this.disp, ball, { x: 0, y: 1.25, z: 4.9, size: 8 }); hot.mesh.position.set(0, 1.25, 4.9); return this.weak(u.o, { y: 1.3, z: 4.9, r: 1.35 * Z, life: 7, name: 'coupling', glow: hot.set, onBreak: () => this.cut(i) }); });
    const hot = new Hot(make, this.T, this.disp, (K) => { K.box('kit', 1.25, 1.2, 2.3, { y: 2.2, z: -0.95 }); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) K.at(s * 0.55, 3.0, -1.85 + i * 0.37, 0, () => K.cyl('kit', 0.17, 0.15, 0.7, 8, {}), 0, -s * 0.5); }, { y: 3.1, z: -0.95, size: 11 }); this.engine = this.weak(this.T, { y: 3.0, z: -0.95, r: 1.9 * Z, name: 'engine', glow: hot.set });
    this.lamps = new Lamps(this.T, this.disp, [[-1.35, 1.62, 5.1], [1.35, 1.62, 5.1], [-0.9, 1.62, 5.15], [0.9, 1.62, 5.15], ...[-0.8, -0.4, 0, 0.4, 0.8].flatMap((q) => [[q, 6.6 + q, 2.95], [q, 6.6 - q, 2.95]])], 0.17); this.tail = new Lamps(this.units[6].o, this.disp, [[-1.5, 1.35, -3.05], [1.5, 1.35, -3.05]], 0.2);
    // solid, and between them too: nobody rides through a drawbar
    this.body = this.units.map((u) => [this.solid(u.o, { w: u.hw * 2, d: u.len, z: u.i ? 0 : 0.3, y0: 0.2, y1: u.tall, run: 52, name: 'the wheels' }), ...(u.i ? [this.solid(u.o, { w: 0.9, d: 2.3 * Z, z: 3.95, y0: 0.6, y1: 2.1, run: 40, name: 'the drawbar' })] : [])]);
    this.bales = Array.from({ length: 6 }, () => { const m = make((K, q) => this.bale(K, q), r); m.visible = false; this.g.scene.add(m); return { m, o: null, t: -1 }; }); this.fight.hits.look('bale', make((K, q) => this.bale(K, q), r));
    this.voice = { motor: this.sound.voice('diesel', { pos: { x: 0, y: 3, z: 0 }, ref: 24, gain: 0.55 }), road: this.sound.voice('tracks', { pos: { x: 0, y: 1, z: 0 }, ref: 18, gain: 0.34, rate: 1.3 }) };
  }

  bale(K, r) { for (let i = 0; i < 3; i++) K.box('kit', 1.7, 0.56, 1.7, { y: -0.85 + i * 0.57, ry: rr(r, -0.06, 0.06), col: [COL.rust, tint(COL.teal, 0.7), tint(COL.red, 0.7), COL.steel][Math.floor(r() * 4)], surf: S.rust, ao: 0.8 }); for (let i = 0; i < 9; i++) K.box('kit', rr(r, 0.4, 1.1), 0.05, rr(r, 0.3, 0.8), { x: rr(r, -0.8, 0.8), y: rr(r, -0.8, 0.8), z: rr(r, -0.8, 0.8), rx: r() * 3, rz: r() * 3, ...STEEL }); for (const s of [-0.5, 0.5]) K.box('kit', 0.09, 1.76, 1.78, { x: s, y: -0.88, ...DARK, ao: 1 }); }

  tractor(K, r) {
    const paint = (k) => ({ col: tint(COL.yellow, k * 1.15), surf: S.paint }); K.box('kit', 1.7, 0.6, 9.4, { y: 0.95, z: -0.2, ...DARK }); for (const z of [3.1, -1.7, -3.7]) K.box('kit', 3.0, 0.34, 0.4, { y: 0.95, z, ...STEEL });
    for (const s of [-1, 1]) { K.box('kit', 0.95, 0.16, 3.0, { x: s * 1.72, y: 2.35, z: 3.0, ...paint(0.75) }); K.box('kit', 0.95, 0.8, 0.14, { x: s * 1.72, y: 1.6, z: 1.5, ...paint(0.6) }); K.box('kit', 1.0, 0.16, 4.6, { x: s * 1.72, y: 2.34, z: -2.7, ...RUST }); K.box('kit', 1.0, 1.0, 0.14, { x: s * 1.72, y: 1.4, z: -5.0, col: COL.rubber, surf: S.rubber }); K.lathe('kit', [[0.02, 0], [0.5, 0.05], [0.55, 0.2], [0.55, 1.6], [0.5, 1.75], [0.02, 1.8]], 14, { x: s * 1.55, y: 1.25, z: -0.35, rx: Q, ...STEEL }); }
    // the plough: two halves of a road sign gantry, guard rail over it, teeth under it
    for (const s of [-1, 1]) K.at(s * 1.32, 0.25, 5.35, s * 0.42, () => { K.box('kit', 2.95, 2.15, 0.24, { rx: -0.24, ...paint(0.72) }); for (let i = 0; i < 6; i++) K.box('kit', 0.42, 2.0, 0.05, { x: -1.2 + i * 0.5, y: 0.1, z: 0.2, rx: -0.24, col: i % 2 ? COL.dark : tint(COL.yellow, 0.95), surf: S.paint, ao: 1 }); for (const y of [0.55, 1.35]) K.box('corr', 3.0, 0.36, 0.14, { y, z: 0.2 - y * 0.24, rx: -0.24, col: [0.75, 0.7, 0.66] }); for (let i = 0; i < 6; i++) K.box('kit', 0.3, 0.5, 0.18, { x: -1.25 + i * 0.5, y: -0.2, z: 0.12, rx: 0.35, ...STEEL }); });
    for (const s of [-0.9, 0.9]) { K.beam([s, 1.2, 3.6], [s, 1.5, 5.0], 0.3, DARK); K.beam([s, 2.2, 3.7], [s, 1.9, 4.9], 0.18, STEEL); } K.box('kit', 3.4, 0.5, 0.3, { y: 1.35, z: 4.85, ...DARK });
    // cab: a riveted box with a slit, and a toll booth standing on it with the light still on
    K.box('kit', 3.3, 1.9, 3.0, { y: 1.5, z: 2.1, ...paint(0.74), taper: 0.96 }); K.box('kit', 2.7, 0.3, 0.1, { y: 2.65, z: 3.6, col: COL.black, surf: S.glass }); for (let i = 0; i < 7; i++) K.box('kit', 0.09, 0.42, 0.1, { x: -1.2 + i * 0.4, y: 2.6, z: 3.66, ...DARK, ao: 1 });
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) K.box('kit', 0.06, 0.1, 0.1, { x: s * 1.66, y: 1.75, z: 0.9 + i * 0.5, ...STEEL }); K.box('kit', 0.08, 0.9, 1.0, { x: s * 1.66, y: 2.1, z: 2.3, ...paint(0.6) }); K.beam([s * 1.7, 1.5, 3.4], [s * 1.7, 3.3, 3.2], 0.07, STEEL); }
    K.box('kit', 3.5, 0.18, 3.3, { y: 3.4, z: 2.1, ...RUST }); K.box('kit', 2.5, 0.9, 2.2, { y: 3.55, z: 2.0, col: tint(COL.teal, 0.85), surf: S.paint }); K.box('kit', 2.35, 0.85, 2.05, { y: 4.4, z: 2.0, col: hex(0x3a2a14), surf: [0.2, 0.1, 0, 0.8] }); for (const x of [-1.2, 0, 1.2]) for (const z of [1.0, 3.0]) K.beam([x, 4.4, z], [x, 5.3, z], 0.12, { col: tint(COL.teal, 0.85), surf: S.paint }); K.box('kit', 4.0, 0.26, 3.2, { y: 5.22, z: 2.0, col: tint(COL.cream, 0.95), surf: S.paint }); K.box('kit', 3.8, 0.9, 0.14, { y: 5.2, z: 3.3, ...DARK });
    K.lathe('kit', [[1.15, 0], [1.2, 0.05], [1.2, 0.2], [1.1, 0.24]], 20, { y: 6.6, z: 2.64, rx: Q, ...DARK }); K.beam([0, 5.4, 2.55], [0, 6.2, 2.6], 0.2, STEEL); for (const s of [-1, 1]) K.beam([s * 0.9, 5.4, 1.7], [s * 0.4, 6.4, 2.6], 0.08, STEEL); // the lane signal
    for (const s of [-1, 1]) for (const z of [0.25, -2.45]) { K.pipe([[s * 0.8, 2.4, z], [s * 1.35, 2.9, z], [s * 1.35, 5.4, z]], 0.17, 10, { col: tint(COL.rust, 0.75) }); K.lathe('kit', [[0.26, 0], [0.26, 1.7]], 10, { x: s * 1.35, y: 3.2, z, ...STEEL }); K.beam([s * 1.35, 5.4, z], [s * 1.55, 6.3, z - 0.3], 0.34, { round: 10, ...DARK }); }
    K.box('kit', 1.5, 0.5, 2.8, { y: 1.5, z: -0.95, ...DARK }); K.lathe('kit', [[0.9, 0], [0.95, 0.12], [0.9, 0.24]], 16, { y: 2.55, z: 0.42, rx: Q, ...DARK }); for (let i = 0; i < 6; i++) K.box('kit', 1.7, 0.16, 0.05, { y: 2.55, z: 0.6, rz: i * 0.52, ...STEEL }); // block and fan
    K.box('kit', 2.4, 0.25, 1.9, { y: 1.55, z: -3.5, ...RUST }); K.lathe('kit', [[0.85, 0], [0.9, 0.12], [0.3, 0.16]], 16, { y: 1.8, z: -3.5, ...STEEL }); K.beam([0, 1.25, -4.2], [0, 1.25, -4.75], 0.34, DARK); for (const s of [-1, 1]) K.cable([s * 0.7, 1.8, -2.6], [s * 0.5, 1.5, -4.7], 0.4, 0.05, 6); void r;
  }

  load(K, r, i) {
    const p = (c, k = 0.8) => ({ col: tint(c, k * 1.1), surf: S.paint }); K.box('kit', 1.3, 0.5, 5.8, { y: 0.9, ...DARK }); for (const z of [1.45, -1.55]) K.box('kit', 2.8, 0.3, 0.36, { y: 0.78, z, ...STEEL }); K.box('kit', 3.6, 0.24, 5.9, { y: 1.95, ...RUST });
    for (const s of [-1, 1]) { for (const z of [-2.7, -0.1, 2.7]) K.box('kit', 0.2, 0.7, 0.2, { x: s * 1.0, y: 1.35, z, ...STEEL }); K.box('kit', 0.1, 0.55, 5.8, { x: s * 1.82, y: 1.5, ...p(i % 2 ? COL.yellow : COL.red, 0.7), ao: 1 }); K.box('kit', 0.5, 0.7, 0.5, { x: s * 1.85, y: 0.85, z: 2.3, ...DARK }); K.beam([s * 0.9, 1.15, 2.6], [0, 1.2, 4.7], 0.26, STEEL); K.cable([s * 0.5, 1.7, 2.9], [s * 0.3, 1.5, 5.3], 0.5, 0.04, 6); } K.beam([0, 1.1, 2.5], [0, 1.2, 4.6], 0.32, DARK); K.beam([0, 1.2, -2.8], [0, 1.25, -3.1], 0.34, DARK);
    if (i === 1) { // the press, and the arm that throws what comes out of it
      K.box('kit', 3.0, 1.5, 2.2, { y: 2.2, z: 1.6, ...p(COL.yellow) }); K.box('kit', 2.4, 0.5, 1.8, { y: 3.7, z: 1.6, ...DARK }); for (const s of [-1, 1]) { K.beam([s * 1.0, 2.2, -1.6], [s * 1.0, 3.2, -1.6], 0.42, p(COL.yellow, 0.7)); K.beam([s * 1.0, 2.2, -0.2], [s * 1.0, 3.0, -1.5], 0.24, STEEL); K.cyl('kit', 0.24, 0.24, 1.9, 10, { x: s * 0.8, y: 3.7, z: 1.6, ...STEEL }); } K.box('kit', 2.8, 0.4, 1.6, { y: 5.3, z: 1.6, ...p(COL.red) }); for (const [x, y, z] of [[-0.8, 3.0, -2.4], [0.9, 3.0, -2.35]]) K.at(x, y, z, 0.1, () => this.bale(K, r)); }
    if (i === 2) { // what they paid with
      K.lathe('kit', [[0.02, 0], [1.1, 0.12], [1.62, 0.55], [1.62, 5.2], [1.1, 5.63], [0.02, 5.75]], 24, { y: 3.55, z: -2.87, rx: Q, ...p(COL.white, 0.75) }); for (const z of [-1.9, 0, 1.9]) { K.lathe('kit', [[1.66, 0], [1.7, 0.05], [1.7, 0.25], [1.66, 0.3]], 24, { y: 3.55, z, rx: Q, ...DARK, cap: false }); for (const s of [-1, 1]) K.box('kit', 0.4, 1.0, 0.5, { x: s * 1.2, y: 2.15, z: z + 0.15, ...DARK }); }
      K.box('kit', 0.9, 0.08, 5.2, { y: 5.25, ...STEEL }); for (const s of [-1, 1]) { for (const z of [-2.4, 0, 2.4]) K.beam([s * 0.45, 5.25, z], [s * 0.45, 6.1, z], 0.05, STEEL); K.beam([s * 0.45, 6.1, -2.4], [s * 0.45, 6.1, 2.4], 0.05, STEEL); } for (const z of [-1, 1]) K.lathe('kit', [[0.4, 0], [0.4, 0.3], [0.25, 0.36]], 12, { y: 5.15, z, ...DARK }); for (let q = 0; q < 5; q++) K.box('kit', 0.05, 0.6, 0.5, { x: 1.63, y: 3.2, z: -1.2 + q * 0.6, rx: 0.5, col: q % 2 ? COL.black : COL.yellow, surf: S.paint, ao: 1 }); }
    if (i === 3) { // the ones who could not
      for (const s of [-1, 1]) for (const z of [-2.8, -0.95, 0.95, 2.8]) K.beam([s * 1.72, 2.1, z], [s * 1.72, 6.6, z], 0.18, RUST); for (const y of [3.4, 5.0, 6.6]) { for (const s of [-1, 1]) K.beam([s * 1.72, y, -2.8], [s * 1.72, y, 2.8], 0.14, RUST); for (const z of [-2.8, 2.8]) K.beam([-1.72, y, z], [1.72, y, z], 0.14, RUST); }
      for (const s of [-1, 1]) for (let q = 0; q < 3; q++) K.beam([s * 1.73, 2.1 + (q % 2) * 4.4, -2.8 + q * 1.87], [s * 1.73, 6.5 - (q % 2) * 4.4, -0.93 + q * 1.87], 0.09, STEEL); for (let q = 0; q < 3; q++) K.at(rr(r, -0.2, 0.2), 2.2 + q * 1.42, rr(r, -0.3, 0.3), rr(r, -0.12, 0.12) + (q % 2) * Math.PI, () => B.car(K, r, { burnt: q === 1 }), 0, rr(r, -0.06, 0.06)); }
    if (i === 4) { // the office. Somebody is still working in it
      for (let f = 0; f < 2; f++) { K.box('corr', 3.3, 2.0, 5.5, { y: 2.2 + f * 2.15, col: f ? [0.62, 0.5, 0.4] : [0.42, 0.52, 0.56] }); K.box('kit', 3.5, 0.16, 5.8, { y: 4.2 + f * 2.15, ...RUST }); for (const s of [-1, 1]) for (const z of [-1.8, 0, 1.8]) K.box('kit', 0.06, 0.8, 1.0, { x: s * 1.66, y: 2.75 + f * 2.15, z, col: f ? hex(0x5a3a16) : COL.black, surf: f ? [0.3, 0, 0, 1.1] : S.glass, ao: 1 }); }
      K.beam([1.9, 2.1, -2.6], [1.9, 4.3, 0.8], 0.14, STEEL); K.box('kit', 0.9, 0.5, 0.9, { x: -0.8, y: 6.5, z: 1.4, ...STEEL }); K.beam([0.9, 6.4, -1.6], [0.9, 9.0, -1.6], 0.1, STEEL); for (const y of [7.4, 8.2]) K.beam([0.3, y, -1.6], [1.5, y, -1.6], 0.06, STEEL); }
    if (i === 5) { // three lanes of it, in a row
      for (const z of [-1.95, 0, 1.95]) { K.box('kit', 1.7, 1.2, 1.35, { y: 2.2, z, col: tint(COL.teal, rr(r, 0.7, 0.95)), surf: S.paint }); K.box('kit', 1.6, 1.0, 1.25, { y: 3.4, z, col: COL.black, surf: S.glass }); for (const x of [-0.82, 0.82]) for (const e of [-0.64, 0.64]) K.beam([x, 3.3, z + e], [x, 4.5, z + e], 0.09, STEEL); }
      K.box('kit', 3.9, 0.3, 6.0, { y: 4.5, ...p(COL.cream, 0.95) }); for (const x of [-1.6, 1.6]) for (const z of [-2.7, 2.7]) K.beam([x, 2.1, z], [x, 4.6, z], 0.2, RUST); for (const s of [-1, 1]) K.box('kit', 0.14, 1.1, 5.6, { x: s * 1.85, y: 4.8, ...DARK }); K.beam([0, 4.8, 0], [0, 6.6, 0], 0.16, STEEL); K.lathe('kit', [[0.02, 0], [0.7, 0.4], [0.75, 0.5]], 12, { y: 6.2, z: 0.2, rx: -1.1, ...STEEL, inner: true }); }
    if (i === 6) { // the takings
      K.lathe('kit', [[0.7, 0], [1.0, 0.5], [2.35, 2.6], [2.35, 3.3]], 8, { y: 2.3, ry: Q / 4, ...p(COL.red, 0.75), inner: true }); K.lathe('kit', [[2.4, 0], [2.5, 0.05], [2.5, 0.25], [2.4, 0.3]], 8, { y: 5.4, ry: Q / 4, ...DARK, cap: false }); for (const [x, z] of [[-1.5, -2.2], [1.5, -2.2], [-1.5, 2.2], [1.5, 2.2]]) K.beam([x, 2.1, z], [x * 1.05, 5.4, z * 0.75], 0.2, STEEL);
      for (let q = 0; q < 70; q++) { const a = r() * 6.28, d = Math.sqrt(r()) * 2.1; K.lathe('kit', [[0.02, 0.06], [0.3, 0.07], [0.36, 0]], 9, { x: Math.cos(a) * d, y: 5.35 + (2.1 - d) * 0.45 + r() * 0.12, z: Math.sin(a) * d, rx: rr(r, -0.7, 0.7), rz: rr(r, -0.7, 0.7), col: tint(hex(0x9a7a3a), rr(r, 0.6, 1.2)), surf: S.steel, cap: false }); } K.box('kit', 3.3, 1.5, 0.16, { y: 1.55, z: -2.95, ...DARK }); K.beam([0, 2.6, -0.4], [0, 1.4, -2.8], 0.7, STEEL); }
  }

  // ---- its first second ------------------------------------------------------------------------------------
  start() {
    Object.assign(this, { mode: 'sleep', x: 30, z: 26, h: 2.4, v: 0, to: 0, k: 0, strain: 0, side: 1, power: 0, smokeT: 0, gateA: 0, tipped: 0, ramCd: 8, baleCd: 6, armCd: 3, fold: 0, slide: 0, shakeT: 0, throwK: 0, ring: 0, throwA: -0.2, sig: 0, dip: 0, dipX: 0, gone: 0, h0: undefined });
    for (const u of this.units) { u.on = true; u.done = false; u.fall = 0; u.roll.set(0); u.pitch.set(0); if (u.o.parent !== this.root) this.root.add(u.o); } for (const p of this.plates) { this.T.add(p.o); p.o.position.copy(p.home); p.o.rotation.set(0, 0, 0); p.off = false; } for (const b of this.bales) { b.m.visible = false; b.o = null; b.t = -1; } for (const a of this.arm) { a.out = a.to = 0; a.solid.on = false; }
    this._line(0.1); this._pose(0);
  }
  _line(bend) { const T = this.units[0]; T.x = this.x + Math.sin(this.h) * FWD; T.z = this.z + Math.cos(this.h) * FWD; T.h = this.h; for (let i = 1; i < 7; i++) { const q = this.units[i], p = this.units[i - 1]; q.h = p.h + bend * 2.6; const [hx, hz] = this._hitch(p); q.x = hx - Math.sin(q.h) * q.front; q.z = hz - Math.cos(q.h) * q.front; } }
  _hitch(p) { const r = p.rear; return [p.x + Math.sin(p.h) * r, p.z + Math.cos(p.h) * r]; }
  wake(k) { this.power = ease((k - 0.12) / 0.5); if (k > 0.3 && !this._woke) { this._woke = true; this.sound.at('rev', this.units[0], 1); } if (k === 0) this._woke = false; this.sig = k > 0.75 ? 2 : k > 0.4 ? 1 : 0; if (k >= 1 && this.mode === 'sleep') { this.mode = 'hunt'; this.to = 15; } }
  get last() { let i = 6; while (i > 0 && !this.units[i].on) i--; return i; }

  // ---- what it does ---------------------------------------------------------------------------------------------
  *brain() {
    const P = this.g.player; for (;;) {
      yield 0.15; const lone = this.last === 0, d = Math.hypot(P.x - this.x, P.z - this.z), bear = wrap(Math.atan2(P.x - this.x, P.z - this.z) - this.h);
      if (this.mode !== 'hunt') { yield () => this.mode === 'hunt'; continue; }
      if (this.strain >= 1) { yield* (lone ? this.spin() : this.jack()); continue; }
      if (this.ramCd <= 0 && d > 22 && d < 95 && Math.abs(bear) < 0.55 && !P.crashed) { yield* this.charge(); continue; }
      if (this.armCd <= 0 && !lone && this.close(14) && !this.fight.hits.air.length) { this.run(this.sweep(), 'arms'); this.armCd = 5.5 - this.level; }
      if (this.baleCd <= 0 && this.units[1].on && d > 15 && !P.crashed) { this.run(this.bombard(), 'bales'); this.baleCd = (9 - this.level * 1.5) * (1 - 0.5 * this.fight.bored); }
      if (lone && this.armCd <= 0 && d < 34 && d > 8) { yield* this.stomp(); this.armCd = 7; }
    }
  }
  far(i) { const P = this.g.player, u = this.units[i]; return Math.hypot(P.x - u.x, P.z - u.z); }
  close(r) { for (let i = 2; i < 7; i++) if (this.units[i].on && this.far(i) < r) return true; return false; }

  *charge() { // the engine screams, the signal goes red, then it comes. It cannot turn while it does
    this.sig = 3; this.fight.tell('ram', 1.15); this.sound.at('rev', this.units[0], 1.4); this.to = 5; this.dip = 1; yield 1.15; this.mode = 'ram'; this.dip = 0; this.to = 27 + this.level * 2; for (const o of this.body[0]) { o.name = 'ram'; o.run = 66; } let t = 0, hit = false;
    yield () => { t += DT; const e = this.floor.edge(this.x + Math.sin(this.h) * 12, this.z + Math.cos(this.h) * 12); hit = e.d < 0.7; return hit || t > 2.7 || this.mode !== 'ram'; };
    for (const o of this.body[0]) { o.name = 'the wheels'; o.run = 52; } this.ramCd = 9 - this.level * 1.5; this.ring = 0;
    if (hit) { const v = this.v, x = this.x + Math.sin(this.h) * 11.5, z = this.z + Math.cos(this.h) * 11.5; this.v = 0; this.to = 0; this.mode = 'stuck'; this.fight.slam(x, z, clamp(v / 22, 0.5, 1.3)); this.dip = 1.4; this.g.wreckage.blast({ x, y: 1.4, z }, 0, 0.7); yield 0.5; yield* this.open(this.last ? 3 : 4); this.dip = 0; yield* this.back(); return; }
    this.to = 15; this.sig = 2; this.mode = 'hunt';
  }
  *back() { this.sig = 1; this.fight.tell('reverse', 0.8); this.sound.at('hiss', this.units[0], 0.8); yield 0.8; this.mode = 'back'; this.to = -6; yield 2.2; this.to = 15; this.mode = 'hunt'; this.sig = 2; this.strain = 0; }

  *jack() { // it has bent further than it can
    this.mode = 'jack'; this.to = 0; this.sig = 0; this.fold = 0; this.sound.at('groan', this.units[0], 1.3); yield 0.45; this.sound.at('snap', this.units[this.last], 0.9); this.fight.quake(this.units[3].x, this.units[3].z, 0.7); yield 0.75; this.sound.at('hiss', this.units[0], 1); yield* this.open(8.2 - this.level * 0.5);
    this.strain = 0; this.sound.at('rev', this.units[0], 1); this.fight.tell('pull away', 0.9); this.sig = 1; yield 0.9; this.to = 15 + (6 - this.last) * 0.9; this.mode = 'hunt'; this.sig = 2; this.armCd = Math.max(this.armCd, 2.5); this.ramCd = Math.max(this.ramCd, 3);
  }
  *open(T) { // what is soft now, for so long
    let t = 0; if (!this.last) { this.engine.open = true; let n = 0; yield () => { t += DT; if (++n % 14 === 0) this.g.smoke.column({ x: this.x, y: 3.4, z: this.z }, 1, 0.9); return t > T; }; this.engine.open = false; return; }
    while (t < T) { const i = this.last; if (!i) { yield 0.6; break; } const w = this.joint[i]; w.open = true; yield () => { t += DT; return t > T || w.gone; }; w.open = false; if (w.gone) { yield 0.7; t += 0.7; } }
  }
  *spin() { // on its own the tail comes round instead
    this.mode = 'spin'; this.sig = 0; this.to = 0; this.slide = Math.sign(this.k) || 1; this.sound.at('groan', this.units[0], 1.2, 1.3); yield 1.5; this.sound.at('hiss', this.units[0], 1); yield* this.open(5.6); this.strain = 0; this.sound.at('rev', this.units[0], 1.2); this.fight.tell('pull away', 0.9); this.sig = 1; yield 0.9; this.mode = 'hunt'; this.sig = 2; this.to = 17; this.ramCd = Math.min(this.ramCd, 2);
  }
  *sweep() { // the barriers come out on your side, on the three trailers nearest to you. In the middle of the ring they do not reach you
    const P = this.g.player; let n = 0; const list = this.arm.filter((a) => { const u = this.units[a.u]; if (!u.on) return false; const s = (P.x - u.x) * Math.cos(u.h) - (P.z - u.z) * Math.sin(u.h); return Math.sign(s) === a.s; }).sort((a, b) => this.far(a.u) - this.far(b.u)).slice(0, 3 + this.level); if (!list.length) return; const u0 = this.units[list[0].u];
    this.fight.tell('arms', 1.05); for (const a of list) { a.to = 0.16; if (n++ < 2) this.sound.at('hiss', this.units[a.u], 0.8); } yield 1.05; if (this.mode === 'jack') { for (const a of list) a.to = 0; return; } for (const a of list) if (this.units[a.u].on) a.to = 1; this.sound.at('lock', u0, 1); yield 1.5; for (const a of list) a.to = 0; this.sound.at('hiss', u0, 0.6);
  }
  *bombard() { // bales, thrown at where you will be
    const P = this.g.player, u = this.units[1], F = this.fight, up = new THREE.Vector3();
    for (let i = 0; i < 3 + this.level + Math.round(this.fight.bored * 2); i++) {
      if (!u.on || !this.alive) return; this.sound.at('groan', u, 0.35, 1.9); yield 0.4; if (!u.on || this.mode === 'jack') return;
      const T = 1.55 + clamp(Math.hypot(P.x - u.x, P.z - u.z) / 90, 0, 1) * 0.5, to = F.ahead(T, i === 0 ? 0.4 : 0.5 + 0.5 * Math.random() + 0.15 * F.bored), wide = 5 * (1 - F.bored); to.x += (Math.random() - 0.5) * wide; to.z += (Math.random() - 0.5) * wide;
      this.throwK = 1; this.sound.at('lock', u, 0.8); F.hits.lob('bale', up.set(0, 7.2, -0.6).applyMatrix4(u.o.matrixWorld), to, { T, r: 4.6, dmg: 44, arc: 15, kind: 'bale', boom: -0.75, spin: 3, throwUp: 2.6, done: (p) => this.keepBale(p) }); yield 0.35;
    }
  }
  keepBale(p) { // it stays where it fell, and is in everybody's way
    const c = this.g.camera, f = new THREE.Vector3(); c.getWorldDirection(f); const b = this.bales.find((q) => q.t < 0) || this.bales.filter((q) => (q.m.position.x - c.position.x) * f.x + (q.m.position.z - c.position.z) * f.z < 0).sort((m, n) => m.t - n.t)[0]; this.g.sparks.burst({ x: p.x, y: 1, z: p.z }, 14, 7); if (!b || this.floor.room(p.x, p.z) < 1.4) return;
    if (b.o) b.o.on = false; b.t = this.t; b.m.position.set(p.x, this.floor.base(p.x, p.z) + 0.8, p.z); b.m.rotation.set(rr(Math.random, -0.1, 0.1), Math.random() * 6, rr(Math.random, -0.1, 0.1)); b.m.visible = true; b.o = this.wreckSolid(b.m); if (b.o) b.o.bale = b;
  }
  *stomp() { // alone, it uses the plough as a hammer
    this.fight.tell('plough', 0.95); this.sig = 3; this.to = 0; this.dip = -1.6; this.sound.at('hiss', this.units[0], 1.1); yield 0.95; this.dip = 2.4; yield 0.12; const x = this.x + Math.sin(this.h) * 11, z = this.z + Math.cos(this.h) * 11; this.fight.slam(x, z, 1.1); this.fight.hits.wave('plough', x, z, { v: 27, r1: 62, dmg: 40, throwUp: 3.4, dir: this.h, arc: 0.95 }); yield 0.8; this.dip = 0; this.to = 17; this.sig = 2;
  }

  hurt(n) { // plates off; then nothing left to pull
    for (const i of n === 1 ? [0, 1] : [2]) { const p = this.plates[i]; if (p.off) continue; p.off = true; const q = i === 0 ? -1 : 1; this.shed(p.o, { vx: Math.cos(this.h) * q * 5, vz: -Math.sin(this.h) * q * 5, up: 6, spin: [2, 1, 3 * q], rest: i < 2 ? { x: 0, z: Q } : { x: 0, z: 0 }, low: 0.12, solid: false }); }
    if (n === 2 && this.last) this.cut(1);
  }
  cut(i) { // that trailer and everything behind it stays here
    for (let k = i; k < 7; k++) { const u = this.units[k]; if (!u.on) continue; u.on = false; u.fall = 1e-4; u.tip = this.r() < 0.5 ? 1 : -1; u.vRoll = 0.25; this.joint[k].open = false; for (const a of this.arm) if (a.u === k) a.to = 0; }
  }
  _tip(u, dt) { // over it goes, and that is where it lies
    if (u.done) return; u.vRoll += (0.9 + Math.sin(Math.min(1.57, u.fall)) * 5.5) * dt; u.fall += u.vRoll * dt; if (u.fall < 1.5) return; u.fall = 1.5; if (u.vRoll > 0.9) { this.fight.slam(u.x, u.z, 0.85); this.g.wreckage.blast({ x: u.x, y: 1.5, z: u.z }, 0, 0.6); u.vRoll *= -0.12; u.fall = 1.49; return; }
    u.done = true; for (const o of this.body[u.i]) o.on = false; for (const a of this.arm) if (a.u === u.i) { a.out = a.to = 0; a.solid.on = false; } this._pose1(u); this.wreckSolid(u.o, { unit: u });
  }

  // ---- how it moves -----------------------------------------------------------------------------------------------
  update(dt) {
    if (!(dt > 0)) return; const P = this.g.player, F = this.floor, lone = this.last === 0, T = this.units[0], kM = 1 / (lone ? 16 : 27 - (6 - this.last) * 1.6), away = P.crashed || !this.fight.live; this.ramCd -= dt; this.baleCd -= dt; this.armCd -= dt; let want = 0, wall = false;
    if (this.mode === 'hunt') {
      const dx = P.x - this.x, dz = P.z - this.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), e = wrap(a - this.h); if (Math.abs(e) > 0.35 && d > 14) this.side = Math.sign(e); this.ring = go(this.ring, d < 48 ? 1 : 0, dt * (d < 48 ? 0.17 : 0.5)); const off = clamp(d * 0.6, 4, 15 - 10 * this.ring) * -this.side, tx = P.x + Math.sin(P.heading) * P.speed * 0.6 + Math.cos(a) * off, tz = P.z + Math.cos(P.heading) * P.speed * 0.6 - Math.sin(a) * off, er = wrap(Math.atan2(tx - this.x, tz - this.z) - this.h), D = Math.max(7, Math.hypot(tx - this.x, tz - this.z)); // past you, not at you: it wants to go round, a little closer every time
      want = Math.abs(er) > 1.5 ? Math.sign(er) * kM : clamp(3 * Math.sin(er) / D, -kM, kM); if (away) want *= 0.4;
      for (const [f, s] of [[27, 0], [21, 0.5], [21, -0.5]]) { const w = F.edge(this.x + Math.sin(this.h + s) * f, this.z + Math.cos(this.h + s) * f); if (w.d < 8) { wall = true; want = (Math.sign(wrap(Math.atan2(w.nx, w.nz) - this.h)) || 1) * kM * clamp(1.35 - w.d / 8, 0.5, 1.2); break; } }
      const s = Math.sign(this.k) || 1, R = 1 / Math.max(0.03, Math.abs(this.k)), full = Math.abs(want) > kM * 0.9 && Math.abs(this.k) > kM * 0.78 && !wall && !away && Math.hypot(P.x - this.x - Math.cos(this.h) * s * R, P.z - this.z + Math.sin(this.h) * s * R) < R; // you are inside, and it is trying to get at you
      this.strain = clamp(this.strain + (full ? dt / (lone ? 3.2 : 4.5 - this.level * 0.35) : -dt * 0.22), 0, 1); if (full && (this.shakeT -= dt * (0.6 + this.strain * 2.4)) < 0) { this.shakeT = 1; this.sound.at('groan', this.units[Math.min(3, this.last)], 0.35 + 0.5 * this.strain, 1.5 - this.strain * 0.5); }
    } else if (this.mode === 'ram') { const e = wrap(Math.atan2(P.x - this.x, P.z - this.z) - this.h); want = Math.abs(e) < 1 && !away ? clamp(e * 0.05, -1 / 60, 1 / 60) : 0; } else if (this.mode !== 'back') want = this.k;
    this.k = go(this.k, want, dt * (lone ? 0.13 : 0.085)); const top = this.to * (1 - 0.18 * Math.abs(this.k) / kM); this.v = go(this.v, top, dt * (Math.abs(top) < Math.abs(this.v) ? { jack: 15, spin: 7, dead: 5 }[this.mode] || 6 : this.mode === 'ram' ? 15 : 5));
    if (this.mode === 'spin') { this.h0 ??= this.h; this.h += this.slide * 1.9 * clamp(this.v / 10, 0, 1) * dt; this.x += Math.sin(this.h0) * this.v * dt; this.z += Math.cos(this.h0) * this.v * dt; } else { this.h0 = undefined; this.h = wrap(this.h + this.v * this.k * dt); this.x += Math.sin(this.h) * this.v * dt; this.z += Math.cos(this.h) * this.v * dt; }
    const e = F.edge(this.x + Math.sin(this.h) * 11.5, this.z + Math.cos(this.h) * 11.5); if (e.d < 0.4) { this.x += e.nx * (0.4 - e.d); this.z += e.nz * (0.4 - e.d); }
    T.x = this.x + Math.sin(this.h) * FWD; T.z = this.z + Math.cos(this.h) * FWD; T.h = this.h; this.fold = go(this.fold, this.mode === 'jack' ? 1 : 0, dt * (this.mode === 'jack' ? 1.1 : 0.7)); // x, z is over the hind axles: that is the point that rolls
    for (let i = 1; i < 7; i++) {
      const u = this.units[i], p = this.units[i - 1]; if (!u.on) { if (u.fall > 0) this._tip(u, dt); continue; } const [hx, hz] = this._hitch(p), ax = u.x + Math.sin(u.h) * u.ax, az = u.z + Math.cos(u.h) * u.ax;
      if (this.mode === 'jack' && this.fold < 1) { const s = ((this.last - i) % 2 ? -1 : 1) * (Math.sign(this.k) || 1), a = u.h + s * dt * (0.5 + 0.2 * i); if (Math.abs(wrap(a - p.h)) < 0.86) u.h = a; } else if (this.v > 0.05) u.h = Math.atan2(hx - ax, hz - az); else if (this.v < -0.05) u.h = p.h - clamp(wrap(p.h - u.h) * (1 + dt * 0.3), -1.2, 1.2);
      u.x = hx - Math.sin(u.h) * u.front; u.z = hz - Math.cos(u.h) * u.front; const w = F.edge(u.x, u.z); if (w.d < 3) { u.x += w.nx * (3 - w.d); u.z += w.nz * (3 - w.d); }
    }
    this._shove(); this._pose(dt); this._life(dt);
  }
  _shove() { // wrecks and bales in its way go along with it for a while
    const w = (this._o ||= { d: 0, nx: 0, nz: 0 }); if (Math.abs(this.v) < 0.5) return; for (const s of this.floor.solids) { if (!s.loose || !s.on) continue; const R = s.r || Math.min(s.hx, s.hz) + 0.4; for (const u of this.units) {
      if (!u.on || Math.abs(u.x - s.x) + Math.abs(u.z - s.z) > 20) continue; outline(this.body[u.i][0], s.x, s.z, w); if (w.d > R) continue; const m = R - w.d, mx = w.nx * m, mz = w.nz * m, e = this.floor.edge(s.x + mx, s.z + mz);
      if (e.d < 2) { if (u.i === 0) this.v *= 0.96; if (s.bale) { s.on = false; s.bale.m.visible = false; s.bale.t = -1; s.bale.o = null; this.fight.slam(s.x, s.z, 0.35); } continue; }
      s.x += mx; s.z += mz; if (s.unit) { s.unit.x += mx; s.unit.z += mz; this._pose1(s.unit); } else if (s.bale) { s.bale.m.position.x += mx; s.bale.m.position.z += mz; } if (Math.random() < 0.2) this.g.sparks.burst({ x: s.x - w.nx * R, y: 0.4, z: s.z - w.nz * R }, 5, 6); if (Math.random() < 0.06) this.sound.at('groan', s, 0.5, 1.6); } }
  }
  _pose1(u) { const y = this.floor.base(u.x, u.z), a = u.fall > 0 ? Math.min(1.5, u.fall) * u.tip : 0, up = Math.abs(Math.sin(a)) * u.hw * 0.96; u.o.position.set(u.x - Math.cos(u.h) * Math.sin(a) * 1.6, y + up, u.z + Math.sin(u.h) * Math.sin(a) * 1.6); u.o.rotation.set(u.pitch.x, u.h, a || u.roll.x, 'YXZ'); u.o.updateMatrixWorld(true); WHEELS[u.i].forEach(([x, z, r], k) => this.wheels.put((u.i ? 6 + (u.i - 1) * 4 : 0) + k, u.o.matrixWorld, x, r, z, u.spin / r / Z, k < 2 && !u.i ? clamp(this.k * 5.2, -0.5, 0.5) : 0, 0, r)); }
  _pose(dt) { // it leans out of its own turn, and the tail does more of it than the head
    const lat = this.v * this.v * this.k, s = this.mode === 'hunt' ? this.strain : 0; this.dipX += (this.dip - this.dipX) * Math.min(1, dt * 7);
    for (const u of this.units) { if (dt > 0 && u.on) { const n = this.v ? (Math.random() - 0.5) * 0.02 * Math.min(1, Math.abs(this.v) / 9) : 0; u.roll.step(-lat * (0.007 + 0.0017 * u.i) - Math.sign(this.k) * s * 0.055 * (u.i + 1) / 4 + n, dt); u.pitch.step(u.i ? n : this.dipX * 0.05 + n, dt); u.spin += this.v * dt * (this.mode === 'spin' || (this.mode === 'jack' && u.i) ? 0.2 : 1); } if (!u.done) this._pose1(u); }
    for (const a of this.arm) { if (dt > 0) a.out = go(a.out, a.to, dt * (a.to >= 1 ? 3.6 : 1.3)); a.p.rotation.y = -a.s * a.out * 1.52; a.solid.on = a.out > 0.18 && this.units[a.u].on; } this.root.updateMatrixWorld(); this.arm.forEach((a, i) => this.arms.set(i, a.p.matrixWorld)); this.arms.done(); this.wheels.done();
    this.throwA += ((this.throwK ? 2.3 : -0.25) - this.throwA) * Math.min(1, dt * (this.throwK ? 16 : 2.4)); this.thrower.rotation.x = -this.throwA; if (this.throwA > 2.1) this.throwK = 0; this.push.set(this.pA, this.pB.set(0, 3.0 + Math.sin(this.throwA) * 1.7, -1.6 + Math.cos(this.throwA) * 1.7)); this.gate.rotation.z = this.gateA;
  }
  _life(dt) { // smoke, lamps, the noise of it
    const G = this.g, m = this.T.matrixWorld, p = this.power, v = Math.abs(this.v), mo = this.voice.motor, ro = this.voice.road, mid = this.units[Math.ceil(this.last / 2)], q = (this._q ||= new THREE.Vector3()); mo.pos.x = this.x; mo.pos.z = this.z; ro.pos.x = mid.x; ro.pos.z = mid.z; const load = this.mode === 'ram' || this.dip > 0.5 ? 1 : this.mode === 'jack' || this.mode === 'stuck' ? 0.25 : 0.55; mo.level = p * (0.45 + 0.6 * load); mo.rate = 0.72 + 0.5 * load + v * 0.012; ro.level = clamp(v / 16, 0, 1); ro.rate = 0.8 + v / 22;
    this.smokeT -= dt * p * (0.5 + load + this.level * 0.4); if (this.smokeT < 0 && p > 0.05) { this.smokeT = 0.11; q.set((Math.random() < 0.5 ? -1 : 1) * 1.55, 6.3, Math.random() < 0.5 ? -0.05 : -2.75).applyMatrix4(m); G.smoke._emit(q.x, q.y, q.z, (Math.random() - 0.5) * 0.8, 2.6 + load * 3, (Math.random() - 0.5) * 0.8, 1.2 + Math.random(), 0.9 + load * 1.3 + this.level * 0.4, 0, 0); if (this.mode === 'ram') G.sparks.spray(q, { x: 0, y: 1, z: 0 }, 3, 7, 0.5); }
    if (this.strain > 0.25 && this.mode === 'hunt' && Math.random() < dt * 22 * this.strain) { const u = this.units[Math.min(1 + Math.floor(Math.random() * Math.max(1, this.last)), this.last)]; q.set((Math.random() - 0.5) * 3, 0.2, u.i ? 4.5 : -3).applyMatrix4(u.o.matrixWorld); if (Math.random() < 0.5) G.sparks.burst({ x: q.x, y: 1.2, z: q.z }, 5, 5); else G.dust.spawn(q, 0.9); }
    if (v > 4 && Math.random() < dt * v * 1.1) { const u = this.units[Math.floor(Math.random() * (this.last + 1))], s = Math.random() < 0.5 ? -1 : 1; G.smoke._emit(u.x + Math.cos(u.h) * s * 1.7, 0.3, u.z - Math.sin(u.h) * s * 1.7, (Math.random() - 0.5) * 2, 0.7, (Math.random() - 0.5) * 2, 1.2 + Math.random(), 1.0 + Math.random() * 1.3, 1, 2); }
    const L = this.lamps, blink = Math.sin(this.t * 17) > 0, C = [0x060403, 0x49d06a, 0xffb040, 0xff2410][this.sig], k = this.sig === 3 ? (blink ? 7 : 1.5) : this.sig ? 3 : 1; for (let i = 0; i < 4; i++) L.set(i, 0xffe2b0, p * (this.sig === 3 ? 9 : 5)); for (let i = 4; i < 14; i++) L.set(i, C, k * (this.alive ? 1 : 0.2)); this.tail.all(0xff2a12, p * (this.to < 6 || this.mode === 'jack' ? 6 : 1.4));
  }
  heart() { const u = this.units[this.mode === 'jack' ? this.last : 0], h = (this._h ||= { x: 0, y: 5, z: 0 }); h.x = u.x; h.z = u.z; return h; }
  won() { this.to = 0; this.mode = 'idle'; for (const a of this.arm) a.to = 0; }

  *fall() { // it tries to leave. One wheel digs in, and the booth goes over with all it weighs
    const F = this.fight, G = this.g, T = this.units[0], s = Math.sign(this.k) || 1; this.sig = 0; this.engine.open = false; this.dip = 0; this.mode = 'dead'; this.to = 15; let n = 0, t = 0, down = 0; this.sound.at('rev', T, 1.3); yield () => { if (n++ % 5 === 0) G.smoke.column({ x: this.x, y: 3.6, z: this.z }, 2, 1.4); const e = this.floor.edge(this.x + Math.sin(this.h) * 26, this.z + Math.cos(this.h) * 26); return n > 95 || e.d < 4; };
    this.sound.at('snap', T, 1.2); this.k = s / 11; T.fall = 1e-4; T.tip = -s; T.vRoll = 0.4; this.to = 0;
    yield () => { t += DT; if (T.fall < 1.5) { T.vRoll += (0.35 + Math.sin(T.fall) * 2.6) * DT; T.fall = Math.min(1.5, T.fall + T.vRoll * DT); if (T.fall >= 1.5) { down = t; F.slam(T.x, T.z, 1.5); G.shake = Math.max(G.shake, 0.8); for (let q = 0; q < 14; q++) G.smoke.column({ x: T.x + (q % 5 - 2) * 2.6, y: 0.4, z: T.z + (q % 3 - 1) * 3 }, 2, 1.8); G.audio.explosion(T.o.position, 1, 'collapse'); G.wreckage.blast({ x: T.x, y: 1.6, z: T.z }, 0, 1.2); } } else if (Math.abs(this.v) > 0.3 && Math.random() < 0.6) { G.sparks.burst({ x: T.x, y: 0.3, z: T.z }, 8, 9); F.quake(T.x, T.z, 0.3); } return down && t > down + 1.7; };
    this.mode = 'gone'; this.power = 0.12; let k = 0; this.sound.at('groan', T, 0.6, 1.5); yield () => { k += DT; if (Math.random() < 0.12) G.smoke.column({ x: T.x, y: 2, z: T.z }, 1, 1.5); this.gateA = ease(k / 2.2) * 1.5; return k > 3.2; };
  }
}
export { Collector as Boss };
