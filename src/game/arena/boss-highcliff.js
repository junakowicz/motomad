import * as THREE from 'three';
import { Boss, wrap, ease } from './boss.js';
import { Many, Hot, Lamps, Signs, Legs, limb, Spring, ram, go, goA, tint, rr, S, COL, hex, Q, RUST, STEEL, DARK, YEL } from './parts.js';
import { circle } from './floor.js';
import { waterMaterial } from '../terrain.js';
import * as B from '../structures.js';
import * as L from '../relics.js';

// ---------------------------------------------------------------------------
// THE LISTENER: a radio dish on three legs. It is blind. It knows where you
// are by the noise you make (Fight.noise) and by nothing else: the lamps round
// the dish show how much it hears. Loud, it shouts back along the line it is
// facing. Quiet for two seconds, it goes to where it last heard you, puts its
// head down and turns its back on everybody. The sirens on the poles are
// louder than any bike.
//   fix     0..1 how sure it is     ear   where it thinks you are
//   quiet   seconds without a sound wary  seconds in which it cannot be fooled again
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), DT = 1 / 60, TAU = Math.PI * 2;
const RAD = 12.4, DEEP = (r) => r * r * 0.024, L1 = 11.5, L2 = 17, REST = 13.6, TALL = 12.4, LOW = 6.6, PETALS = 8, LANE = 8.6; // the dish: a paraboloid that looks along +z
const PALE = hex(0xb8b5a8), ARMY = hex(0x5a6152), _a = V(), _b = V(), _c = V(), _t = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

export const says = ['Part of the dish fell off. It shouts twice now.', 'Its shouts bounce back off the walls now.'];
export const nudge = 'Those poles are sirens. Shoot one, and it goes there. If you stay off the gas it loses you too, and bends down with its back open.';

export const arena = {
  shape: { r: 97 }, floor: 'slab', wet: 0.4, fogDist: 900, masts: 5, stone: 0x928c7e, crowd: 0.9, bannerCount: 8, banners: ['QUIET PLEASE', 'NO CLAPPING', 'SHE HEARS YOU', 'ENGINES OFF, PLEASE'],
  land(x, z, d) { const a = Math.atan2(x, z), sea = Math.max(0, Math.cos(a - 1.9)), k = clamp((sea - 0.12) / 0.3, 0, 1), up = clamp((d - 20) / 120, 0, 1); return (-0.3 + up * 13 * (0.6 + 0.4 * Math.sin(x * 0.021 + z * 0.013)) + clamp((d - 150) / 300, 0, 1) * 34) * (1 - k) - k * clamp((d - 9) / 7, 0, 1) * 40; }, // the sea side breaks off nine metres behind the wall
  low: (t) => t > 0.16 && t < 0.44, // no stands there: nothing but the wall and the view
  lowBay(P, K, r, W, i) { if (i % 3 === 1) mirror(K, r, 7.4, 10.5, -3.2); else { K.box('kit', W, 0.35, 5, { z: -3, y: -0.3, col: tint(COL.conc, 0.8) }); for (const x of [-W / 3, W / 3]) K.beam([x, 2.4, -0.4], [x, 3.6, -0.4], 0.08, RUST); K.beam([-W / 2, 3.5, -0.4], [W / 2, 3.5, -0.4], 0.07, RUST); for (let k = 0; k < 5; k++) P.seat(rr(r, -W / 2, W / 2), 0.05, rr(r, -4.6, -1.4), 0); } },
  paint(g, r, f) { // the bearings: a compass sixty years wide, for something that no longer looks at it
    g.strokeStyle = 'rgba(196,192,178,.5)'; g.fillStyle = 'rgba(196,192,178,.5)'; for (const [R, w] of [[24, 0.5], [52, 0.35], [80, 0.5]]) { g.lineWidth = w; for (let i = 0; i < 40; i++) { if (r() < 0.2) continue; g.beginPath(); g.arc(0, 0, R, i / 40 * TAU, (i + 0.94) / 40 * TAU); g.stroke(); } }
    for (let i = 0; i < 72; i++) { if (r() < 0.12) continue; const a = i * 5 * Math.PI / 180, l = i % 6 ? 2 : 5; g.save(); g.rotate(a); g.fillRect(-0.18, -80, 0.36, l); if (i % 6 === 0) { g.font = '700 4.6px Impact, sans-serif'; g.textAlign = 'center'; g.fillText(String(i * 5).padStart(3, '0'), 0, -69); } g.restore(); } void f;
  },
  outside(P, K, r) {
    const R = P.f.reach, sea = waterMaterial(0x1a3038, { rough: 0.16 }), m = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500).rotateX(-Q), sea); m.position.set(Math.sin(1.9) * 780, -26, Math.cos(1.9) * 780); P.scene.add(m); P.disp.push(m.geometry, sea);
    const far = (a, d, ry, fn, y) => { const x = Math.sin(a) * (R + d), z = Math.cos(a) * (R + d); K.key = `far${Math.floor(((a + 7) % 6.28) / 1.6)}`; K.at(x, y ?? P.height(x, z) - 0.5, z, a + Math.PI + ry, () => fn(K, r)); };
    far(1.55, 105, 0, () => { K.at(0, -14, 0, 0, () => L.stack(K, r, 24, 17)); K.at(0, 9, 0, 0, () => L.lighthouse(K, r, { h: 36 })); }, -26); far(2.02, 190, 0.3, () => L.seaArch(K, r, 34, 40), -26); far(2.35, 120, 0, () => L.stack(K, r, 38, 9), -26); far(1.2, 170, 0, () => L.stack(K, r, 30, 11), -26);
    far(3.35, 62, 0.4, () => B.dish(K, r, { rad: 17 })); far(-2.62, 74, -0.3, () => B.dish(K, r, { rad: 13 })); far(-2.1, 90, 0, () => B.radioMast(K, r, { h: 78 })); far(0.62, 84, 0, () => B.radioMast(K, r, { h: 60 })); far(3.0, 118, 0, () => B.frame(K, r, { w: 30, d: 14, floors: 5 }));
    for (const [a, d] of [[-1.75, 46], [-1.52, 58], [-1.35, 44], [-1.1, 60], [-0.86, 46], [-0.6, 62]]) far(a, d, rr(r, -0.3, 0.3), () => B.house(K, r)); far(-1.3, 110, 0, () => L.windTurbine(K, r, { h: 52, blades: 2 }));
    for (const [a, w, h] of [[2.86, 15, 17], [-2.86, 13, 14]]) far(a, 29, 0, () => mirror(K, r, w, h, 0));
  },
  things(P, K, r) {
    for (const [a, d, ry] of [[0.55, 40, 0.5], [2.3, 36, 2.1], [3.9, 41, 3.8], [5.5, 37, 5.2]]) P.cover(Math.sin(a) * d, Math.cos(a) * d, ry, [7.6, 2.4], 5.4, 95, (M, q) => mirror(M, q, 7.4, 5.2, -0.9));
    P.ramp(52, 40, -2.3, 7, 11, 1.7); P.ramp(-58, -22, 1.2, 7, 11, 1.7);
    P.sirens = [[0.05, 56], [1.3, 58], [2.62, 55], [3.75, 60], [5.05, 57]].map(([a, d]) => siren(P, Math.sin(a) * d, Math.cos(a) * d, r));
  },
};

// a wall that listens: poured in the last war but five, for hearing aeroplanes
function mirror(K, r, w, h, z0) {
  const n = 8, c = tint(COL.concL, rr(r, 0.86, 1.02)), R = Math.min(w, h) * 0.47, at = (i, j) => { const x = (i / n - 0.5) * w, y = j / n * h, q = Math.hypot(x, y - h * 0.52) / R; return [x, y - 0.3, z0 + 0.9 - (q < 1 ? (1 - q * q) * R * 0.42 : 0)]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) K.quad('kit', at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), tint(c, rr(r, 0.86, 1.04) * (0.72 + 0.28 * j / n)), S.conc);
  const d = R * 0.42 + 0.5; for (const s of [-1, 1]) K.box('kit', 0.5, h, d + 0.9, { x: s * (w / 2 - 0.02), y: -0.3, z: z0 + 0.45 - d / 2, col: tint(c, 0.8) }); K.box('kit', w + 0.4, 0.5, d + 1.1, { y: h - 0.4, z: z0 + 0.45 - d / 2, col: c }); K.box('kit', w, h, 0.35, { y: -0.3, z: z0 + 0.35 - d, col: tint(c, 0.75) }); for (const s of [-1, 1]) K.at(s * w * 0.3, 0, z0 - d + 0.4, 0, () => K.hull([[0.2, -0.3], [0.2, h * 0.7], [-2.2, -0.3]], 0.3, 0.3, { col: tint(c, 0.7), surf: S.conc }));
}
// a siren on a pole. Any round sets it off; what comes to see about it flattens it
function siren(P, x, z, r) {
  const y = P.f.base(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = r() * 6; P.scene.add(g);
  g.add(P.make((K) => { K.box('kit', 1.7, 0.5, 1.7, { y: -0.3, col: COL.conc }); K.cyl('kit', 0.17, 0.12, 7, 9, { y: 0.1, ...RUST }); for (const s of [-1, 1]) K.beam([s * 0.6, 0.2, 0], [0, 2.4, 0], 0.09, RUST); K.box('kit', 0.6, 0.9, 0.34, { y: 1.7, z: 0.22, col: tint(COL.red, 0.8), surf: S.paint });
    K.at(0, 6.4, 0, 0, () => { K.cyl('kit', 0.42, 0.42, 0.8, 12, { ...YEL }); for (let k = 0; k < 4; k++) K.lathe('kit', [[0.16, 0], [0.2, 0.5], [0.62, 1.15]], 12, { x: Math.sin(k * Q) * 0.3, z: Math.cos(k * Q) * 0.3, y: 0.4, rx: Q, ry: k * Q, col: tint(COL.yellow, 0.95), surf: S.paint, cap: false, inner: true }); K.lathe('kit', [[0.9, 0.9], [0.5, 1.2], [0.05, 1.3]], 14, { ...DARK, inner: true }); }); }));
  const s = { x, y, z, g, on: false, gone: false, t: 0, hp: 1 }, o = circle(x, z, 0.5, -1, 6), h = circle(x, z, 1.5, 5.6, 8.2, { cover: true }); o.cover = true; o.struck = h.struck = (q, d) => { void q; if (s.gone || s.on) return; if ((s.hp -= Math.max(d, 0.34)) <= 0) s.wake?.(s); }; s.solids = [o, h]; P.solids.push(o, h); return s;
}

export class Listener extends Boss {
  build() {
    const { make, disp, r } = this, q = r; this.sirens = this.place.sirens; this.sirenLamps = new Lamps(this.root, disp, this.sirens.map((s) => [s.x, s.y + 7.9, s.z]), 0.34);
    this.body = new THREE.Group(); this.house = new THREE.Group(); this.neck = new THREE.Group(); this.dish = new THREE.Group(); this.root.add(this.body, this.house); this.house.add(this.neck); this.neck.add(this.dish);
    this.body.add(make((K) => { // three hips under a round deck, and what hangs below it
      K.lathe('kit', [[0.4, -1.9], [2.4, -1.8], [3.3, -0.9], [5.2, -0.7], [5.5, 0.1], [5.2, 0.5], [0.2, 0.6]], 24, { col: ARMY, surf: S.paint }); K.lathe('kit', [[3.4, 0.5], [3.5, 1.25], [0.3, 1.3]], 28, { ...DARK }); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; K.box('kit', 0.22, 0.5, 0.3, { x: Math.cos(a) * 3.55, z: Math.sin(a) * 3.55, y: 0.62, ry: -a, ...STEEL }); }
      for (let k = 0; k < 3; k++) K.at(0, 0, 0, k / 3 * TAU, () => { K.hull([[2.4, -1.5], [6.0, -0.9], [6.6, 0.4], [6.0, 1.7], [4.2, 1.2], [2.4, 0.5]], 1.25, 1.25, { col: tint(ARMY, 0.9), surf: S.paint }); for (const s of [-1, 1]) K.lathe('kit', [[1.15, 0], [1.15, 0.45], [0.7, 0.5], [0.65, 0.8]], 16, { x: s * 1.2, y: 0.4, z: 5.6, rz: -s * Q, ...STEEL }); K.box('kit', 0.7, 0.8, 2.4, { x: 2.6, y: -0.2, z: 3.4, ...RUST }); });
      for (let i = 0; i < 9; i++) { const a = q() * TAU, R = rr(q, 1, 3.4), l = rr(q, 1.6, 4.4); K.beam([Math.cos(a) * R, -1.3, Math.sin(a) * R], [Math.cos(a) * R + rr(q, -0.3, 0.3), -1.3 - l, Math.sin(a) * R], 0.07, DARK); } K.box('kit', 1.7, 0.5, 1.7, { y: -2.5, ...RUST }); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, b = (i + 1) / 14 * TAU; K.beam([Math.cos(a) * 5.4, 0.4, Math.sin(a) * 5.4], [Math.cos(a) * 5.4, 1.5, Math.sin(a) * 5.4], 0.06, RUST); if (q() < 0.8) K.beam([Math.cos(a) * 5.4, 1.45, Math.sin(a) * 5.4], [Math.cos(b) * 5.4, 1.45, Math.sin(b) * 5.4], 0.05, RUST); }
    }));
    this.house.add(make((K) => { // engine house and control room, turning on the ring; the hut they listened in
      K.box('kit', 6.0, 0.5, 9.4, { y: 1.3, z: -0.7, ...DARK }); K.box('kit', 5.6, 2.9, 4.6, { y: 1.8, z: -2.4, col: ARMY, surf: S.paint }); K.box('kit', 5.9, 0.25, 5.0, { y: 4.7, z: -2.4, col: tint(ARMY, 0.75), surf: S.rust }); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) K.box('kit', 0.1, 0.12, 3.6, { x: s * 2.84, y: 2.2 + i * 0.36, z: -2.5, rz: s * 0.45, ...DARK });
      K.at(-1.3, 4.95, -1.4, 0, () => { K.box('corr', 2.7, 2.1, 2.5, { col: [0.62, 0.66, 0.58] }); K.box('kit', 2.4, 0.8, 0.08, { y: 0.8, z: 1.27, col: hex(0xffcf86), surf: [0.4, 0, 0, 1.6] }); K.box('kit', 0.08, 0.8, 1.7, { x: -1.37, y: 0.8, col: hex(0xffcf86), surf: [0.4, 0, 0, 1.2] }); K.box('kit', 3.0, 0.16, 2.9, { y: 2.1, ...RUST }); K.beam([0.9, 2.1, -0.8], [0.9, 5.4, -0.8], 0.08, STEEL); K.beam([0.5, 4.6, -0.8], [1.3, 4.6, -0.8], 0.05, STEEL); });
      for (const x of [0.9, 1.9]) { K.cyl('kit', 0.26, 0.3, 2.9, 10, { x, y: 4.8, z: -3.4, ...DARK }); K.lathe('kit', [[0.34, 0], [0.36, 0.5]], 10, { x, y: 7.4, z: -3.4, ...RUST, cap: false }); } K.box('kit', 1.7, 1.1, 1.1, { x: 1.5, y: 4.9, z: -1.2, ...RUST });
      for (const s of [-1, 1]) { K.at(s * 1.9, 0, 0.4, 0, () => K.hull([[-0.4, 1.4], [3.2, 1.4], [3.0, 3.3], [2.0, 4.4], [1.0, 4.0]], 0.42, 0.42, { col: tint(ARMY, 0.85), surf: S.paint })); K.lathe('kit', [[0.75, 0], [0.75, 0.3], [0.3, 0.42]], 14, { x: s * 2.3, y: 3.4, z: 2.7, rz: -s * Q, ...STEEL }); }
      for (const x of [-2.4, -0.82, 0.82, 2.4]) K.box('kit', 0.3, 2.3, 0.7, { x, y: 1.9, z: -4.9, ...DARK }); K.box('kit', 5.3, 0.4, 0.8, { y: 4.1, z: -4.9, ...DARK }); K.box('kit', 5.3, 0.3, 1.1, { y: 1.65, z: -5.0, ...DARK });
    }));
    // three glass valves as tall as a man, behind a flap
    const hot = new Hot(make, this.house, disp, (K) => { for (let k = -1; k <= 1; k++) { K.lathe('kit', [[0.42, 0], [0.56, 0.4], [0.56, 1.35], [0.3, 1.8], [0.05, 1.86]], 14, { x: k * 1.62 }); } }, { col: 0xff7a22, y: 3.0, z: -5.4, size: 9 }); hot.mesh.position.set(0, 1.98, -4.9);
    this.valves = [-1, 0, 1].map((k) => this.weak(this.house, { x: k * 1.62, y: 2.95, z: -5.0, r: 1.15, name: 'valve', glow: k ? null : hot.set })); this.flap = new THREE.Group(); this.flap.position.set(0, 4.3, -5.35); this.house.add(this.flap); this.flap.add(make((K) => { K.box('kit', 5.4, 2.6, 0.16, { y: -2.6, col: tint(ARMY, 1.05), surf: S.paint }); for (const x of [-1.8, 0, 1.8]) K.box('kit', 0.2, 2.5, 0.26, { x, y: -2.55, z: -0.08, ...RUST }); K.at(-2.7, 0, 0, 0, () => K.cyl('kit', 0.16, 0.16, 5.4, 10, { rz: -Q, ...STEEL })); }));
    const sg = new Signs(disp, q, [['ABSOLUTE SILENCE', '#7b2418', '#e4d8b8'], ['HIGHCLIFF LISTENING STATION', '#2f3a30', '#cfc9b0']]); sg.put(this.flap, 0, 4.4, 0.9, 0, -1.25, -0.2, Math.PI); for (const s of [-1, 1]) sg.put(this.house, 1, 4.2, 0.62, s * 2.82, 4.32, -2.4, s * Q);
    // the neck: a cradle on a pin, the dish hung out in front of it
    this.neck.position.set(0, 3.4, 2.7); this.neck.add(make((K) => { for (const s of [-1, 1]) { K.beam([s * 1.7, 0, -0.2], [s * 0.9, 0.6, 4.2], 0.62, { col: tint(ARMY, 0.95), surf: S.paint }); K.beam([s * 1.7, 0, -0.2], [s * 0.9, -1.3, 3.8], 0.3, RUST); } K.at(-1.9, 0, 0, 0, () => K.cyl('kit', 0.55, 0.55, 3.8, 14, { rz: -Q, ...STEEL })); K.box('kit', 2.3, 0.4, 0.5, { y: 0.3, z: 3.2, ...DARK }); }));
    this.dish.position.set(0, 0.4, 4.4); this.hub = make((K) => { K.lathe('kit', [[0.3, -1.7], [1.5, -1.6], [2.1, -0.4], [2.1, 0.1], [0.2, 0.15]], 20, { rx: Q, col: ARMY, surf: S.paint }); for (let k = 0; k < 8; k++) K.box('kit', 0.3, 0.3, 1.3, { x: Math.cos(k * 0.785) * 1.75, y: Math.sin(k * 0.785) * 1.75, z: -0.7, ...RUST });
      const P = (a, R, z) => [Math.cos(a) * R, Math.sin(a) * R, z], n = 48, z1 = DEEP(RAD); for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; K.beam(P(a, RAD + 0.1, z1), P(b, RAD + 0.1, z1), 0.34, { col: tint(PALE, 0.7), surf: S.paint }); K.beam(P(a, RAD - 0.9, z1 - 1.1), P(b, RAD - 0.9, z1 - 1.1), 0.2, RUST); K.beam(P(a, RAD + 0.1, z1), P(i % 2 ? b : a, RAD - 0.9, z1 - 1.1), 0.12, RUST); } // the frame: panels fall out of it, it stays round
      for (let k = 0; k < PETALS; k++) { const a = k / PETALS * TAU; for (const [r0, z0, r2, z2] of [[1.9, -0.9, 7, 0.1], [7, 0.1, RAD - 0.9, z1 - 1.1]]) K.beam(P(a, r0, z0), P(a, r2, z2), 0.24, RUST); } }); this.dish.add(this.hub);
    this.petal = Array.from({ length: PETALS }, (_, k) => { const o = make((K) => petal(K, q)), a = (k + 0.5) / PETALS * TAU; o.position.set(Math.cos(a) * 7, Math.sin(a) * 7, DEEP(7)); o.rotation.set(0, 0, a); o.userData.home = { p: o.position.clone(), r: o.rotation.clone() }; this.dish.add(o); return o; });
    this.horn = make((K) => { for (let k = 0; k < 3; k++) { const a = Q + k / 3 * TAU, c = Math.cos(a), s = Math.sin(a), p = (t) => [c * (9.4 - 8.7 * t), s * (9.4 - 8.7 * t), DEEP(9.4) + (9.2 - DEEP(9.4)) * t]; for (const d of [-0.28, 0.28]) K.beam([p(0)[0] - s * d, p(0)[1] + c * d, p(0)[2]], [p(1)[0] - s * d * 0.4, p(1)[1] + c * d * 0.4, p(1)[2]], 0.17, STEEL); for (let i = 1; i < 9; i++) { const u = p(i / 9), v = p((i + 0.6) / 9), f = 0.28 * (1 - i / 14); K.beam([u[0] - s * f, u[1] + c * f, u[2]], [v[0] + s * f, v[1] - c * f, v[2]], 0.07, RUST); } } K.lathe('kit', [[0.5, 0], [0.95, 0.5], [0.95, 1.9], [0.4, 2.3]], 14, { z: 10.4, rx: -Q, ...YEL }); K.lathe('kit', [[0.35, 0], [0.8, 1.0]], 14, { z: 9.0, rx: -Q, ...DARK, inner: true, cap: false }); K.beam([0, 0, 0.1], [0, 0, 8.4], 0.1, DARK); }); this.dish.add(this.horn);
    this.rim = new Lamps(this.dish, disp, Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU - Q; return [Math.cos(a) * (RAD + 0.15), Math.sin(a) * (RAD + 0.15), DEEP(RAD) + 0.1]; }), 0.3);
    this.nod1 = ram(make, this.house, 0.3); this.nod2 = ram(make, this.house, 0.3);
    this.fight.hits.look('bolt', make((K) => K.box('kit', 0.4, 0.4, 1.2, STEEL)));
    // legs: hip, thigh, knee, shin, foot
    this.legsM = [0, 1, 2].map((k) => {
      const thigh = make((K) => { K.hull([[-0.95, 0.6], [0.95, 0.6], [0.7, -L1 + 0.4], [-0.7, -L1 + 0.4]], 0.62, 0.62, { col: ARMY, surf: S.paint }); for (const s of [-1, 1]) { K.lathe('kit', [[1.0, 0], [1.0, 0.3], [0.5, 0.4]], 14, { x: s * 0.62, y: -L1, rz: -s * Q, ...STEEL }); K.box('kit', 0.12, L1 * 0.7, 0.5, { x: s * 0.68, y: -L1 * 0.85, ...RUST }); } for (let i = 1; i < 8; i++) K.box('kit', 1.34, 0.12, 1.9 - i * 0.07, { y: -i * 1.35, ...DARK }); K.beam([0.3, 0, -1.0], [0.3, -L1 + 0.5, -0.95], 0.2, YEL); }),
        shin = make((K) => { const w = (t) => 0.82 - 0.36 * t; for (const x of [-1, 1]) for (const z of [-1, 1]) K.beam([x * w(0), -0.4, z * w(0)], [x * w(1), -L2 + 1.5, z * w(1)], 0.27, { col: tint(ARMY, 0.9), surf: S.paint }); for (let i = 0; i < 9; i++) { const t = i / 9, u = (i + 1) / 9, y = (e) => -0.4 - (L2 - 1.9) * e, f = i % 2 ? 1 : -1; for (const s of [-1, 1]) { K.beam([s * w(t), y(t), f * w(t)], [s * w(u), y(u), -f * w(u)], 0.11, RUST); K.beam([f * w(t), y(t), s * w(t)], [-f * w(u), y(u), s * w(u)], 0.11, RUST); } } K.box('kit', 2.0, 2.6, 0.22, { y: -5.4, z: 0.95, col: tint(ARMY, 1.05), surf: S.paint }); K.box('kit', 1.8, 0.7, 1.8, { y: -0.7, ...DARK }); K.lathe('kit', [[0.34, -L2 + 0.35], [0.5, -L2 + 0.9], [0.78, -L2 + 1.5], [0.78, -L2 + 2.0], [0.3, -L2 + 2.1]], 14, { ...STEEL }); K.lathe('kit', [[0.86, -L2 - 0.1], [0.9, -L2 + 0.3], [0.6, -L2 + 0.75]], 14, { ...RUST }); K.cyl('kit', 0.24, 0.24, L2 - 4, 8, { y: -L2 + 2, ...DARK }); for (let i = 0; i < 12; i++) K.box('kit', 0.6, 0.06, 0.06, { y: -2 - i * 1.05, z: -0.92 + i * 0.03, ...RUST }); }),
        foot = make((K) => { K.lathe('kit', [[2.35, 0], [2.4, 0.5], [2.0, 0.95], [1.1, 1.25], [0.9, 1.9]], 20, { col: tint(COL.steel, 0.7), surf: S.rust }); for (let i = 0; i < 6; i++) K.box('kit', 0.4, 0.9, 1.6, { x: Math.cos(i / 6 * TAU) * 1.55, z: Math.sin(i / 6 * TAU) * 1.55, y: 0.35, ry: -i / 6 * TAU + Q, ...RUST }); K.lathe('kit', [[0.02, -0.75], [0.75, 0], [0.02, 0.75]], 14, { y: 1.75, ...STEEL }); for (let i = 0; i < 8; i++) K.box('kit', 0.5, 0.3, 0.5, { x: Math.cos(i / 8 * TAU) * 2.15, z: Math.sin(i / 8 * TAU) * 2.15, y: -0.05, ry: -i / 8 * TAU, ...DARK }); });
      this.root.add(thigh, shin, foot); this.solid(foot, { r: 2.35, y0: 0, y1: 1.5, run: 46, name: 'a foot', press: true }); this.solid(foot, { r: 0.95, y0: 1.4, y1: 8, run: 46, name: 'a foot' }); return { thigh, shin, foot, hip: V(Math.sin(k / 3 * TAU) * 5.9, 0.4, Math.cos(k / 3 * TAU) * 5.9), lamps: new Lamps(shin, disp, [0, 1, 2, 3].map((i) => [0, -5.0 + i * 0.62, 1.12]), 0.2) };
    });
    this.legs = new Legs([0, 1, 2].map((k) => [Math.sin(k / 3 * TAU) * REST, Math.cos(k / 3 * TAU) * REST]), { step: 5.5, time: 0.95, lift: 3.4, lead: 0.35, onLift: (i, f) => this.sound.at('hiss', f, 0.55, 0.8), onPlant: (i, f) => { this.fight.slam(f.x, f.z, 0.5); this.kick(f, 0.5); } });
    this.solid(this.house, { z: -1.2, w: 6.4, d: 8.8, y0: 1.2, y1: 5.2, name: 'the engine house' }); this.solid(this.body, { r: 5.5, y0: -1.2, y1: 1.3, name: 'the deck' }); this.face = this.solid(this.dish, { w: 21, d: 2.4, y0: -11, y1: 11, z: 1.4, name: 'the dish' }); this.stem = this.solid(this.dish, { w: 4, d: 3, z: -0.6, y0: -2, y1: 2, name: 'the dish' });
    this.sY = new Spring(0, 0.55, 0.5); this.sA = new Spring(0, 0.8, 0.28); this.sB = new Spring(0, 0.8, 0.28); this.sE = new Spring(0, 0.7, 0.42); this.vo = this.sound.voice('diesel', { pos: V(0, 9, 0), ref: 24, gain: 0.42 }); this.vp = this.sound.voice('pump', { pos: V(0, 9, 0), ref: 26, gain: 0.4 }); this.vs = this.sound.voice('siren', { pos: V(0, 8, 0), ref: 34, gain: 0.62 }); this.vh = this.sound.voice('rush', { pos: V(0, 12, 0), ref: 26, gain: 0.3 });
    this.ear = V(); this.dust = 0;
  }
  start() {
    Object.assign(this, { x: 0, z: 10, vx: 0, vz: 0, h: Math.PI, hy: 0.6, aim: Math.PI, rate: 0.5, el: 0.2, wantEl: 0.2, Y: LOW - 1.6, wantY: LOW - 1.6, tx: 0, tz: 10, pace: 0, fix: 0, quiet: 0, wary: 5, call: null, mode: 'sleep', open: 0, n: 0, power: 0, stomp: null, sm: 0, folded: 0, roll: null, hear: 0 }); this.ear.set(0, 0, -60);
    for (const p of this.petal) { this.dish.add(p); p.position.copy(p.userData.home.p); p.rotation.copy(p.userData.home.r); p.visible = true; } this.house.add(this.neck); this.neck.position.set(0, 3.4, 2.7); this.neck.add(this.dish); this.dish.position.set(0, 0.4, 4.4); this.dish.rotation.set(0, 0, 0); this.dish.add(this.horn); this.horn.position.set(0, 0, 0); this.horn.rotation.set(0, 0, 0); this.horn.visible = true; this.neck.rotation.set(0, 0, 0); this.nod1.visible = this.nod2.visible = true;
    for (const s of [this.sA, this.sB]) s.set(0); this.sY.set(this.Y); this.sE.set(0.2); this.legs.place(this.x, this.z, this.h); this.legs.hold = true; this.legs.max = 1; this.legs.time = 0.95; for (const s of this.sirens) { s.on = s.gone = false; s.hp = 1; s.t = 0; s.g.visible = true; s.g.rotation.x = 0; for (const o of s.solids) o.on = true; s.wake = (q) => this.wail(q); } this.pose(0);
  }
  wake(k) { this.power = ease(k / 0.5); this.wantY = LOW - 1.6 + (TALL - LOW + 1.6) * ease((k - 0.12) / 0.7); this.wantEl = k > 0.35 ? 0.75 - 0.75 * ease((k - 0.6) / 0.3) : 0.2; if (k > 0.45) this.aim = Math.PI; if (k > 0.1 && !this._w) { this._w = true; this.sound.at('groan', { x: this.x, y: 8, z: this.z }, 1.2, 0.8); } if (!k) this._w = false; if (k >= 1 && this.mode === 'sleep') { this.mode = 'hunt'; this.legs.hold = false; } }
  heart() { const h = (this._h ||= { x: 0, y: 10, z: 0 }); h.x = this.x; h.z = this.z; h.y = this.Y + 2; return h; }
  kick(f, k) { const dx = f.x - this.x, dz = f.z - this.z, l = Math.hypot(dx, dz) || 1, c = Math.cos(this.h), s = Math.sin(this.h); this.sA.v += (dx * s + dz * c) / l * 0.35 * k; this.sB.v -= (dx * c - dz * s) / l * 0.35 * k; this.sY.v -= 2.6 * k; }
  wail(s) { s.on = true; s.t = 10; this.call = s; this.quiet = 0; this.sound.at('rev', s, 0.8, 1.2); }

  // ---- what it hears -----------------------------------------------------------------------------
  listen(dt) {
    const F = this.fight, P = this.g.player, n = F.noise, s = this.call; for (const q of this.sirens) if (q.on && (q.t -= dt) <= 0) { q.on = false; q.gone = true; if (this.call === q) this.call = null; } this.vs.level += ((s?.on ? Math.min(1, (10 - s.t) * 0.9, s.t * 0.8) : 0) - this.vs.level) * Math.min(1, dt * 4); this.vs.rate = 0.55 + 0.5 * this.vs.level; if (s) { this.vs.pos.x = s.x; this.vs.pos.z = s.z; }
    if (this.wary > 0) this.wary -= dt; if (s?.on) { this.ear.set(s.x, 0, s.z); this.fix = 1; this.hear = 1; this.quiet = 0; return; }
    const lo = 0.3 - 0.05 * this.level; this.hear += (clamp((n - 0.12) / 0.75, 0, 1) - this.hear) * Math.min(1, dt * 8); if (n > lo) { this.fix = Math.min(1, this.fix + dt * (0.6 + (n - lo) * 3.4)); this.quiet = Math.max(0, this.quiet - dt * 24 * (n - lo)); const k = 1 - Math.exp(-dt * (2 + 9 * n)); this.ear.x += (P.x - this.ear.x) * k; this.ear.z += (P.z - this.ear.z) * k; } else { this.quiet = Math.min(2.6, this.quiet + dt); this.fix = Math.max(this.wary > 0 ? 0.45 : 0, this.fix - dt * 0.5); if (this.wary > 0) { const k = 1 - Math.exp(-dt * 1.1); this.ear.x += (P.x - this.ear.x) * k; this.ear.z += (P.z - this.ear.z) * k; } }
  }
  get lost() { return this.quiet > 1.7 && this.wary <= 0 && !this.call; }

  // ---- what it does ----------------------------------------------------------------------------------
  *brain() {
    const P = this.g.player; yield 0.9;
    for (;;) {
      if (this.call) { yield* this.answer(this.call); continue; } if (P.crashed) { yield 0.5; continue; } if (this.lost) { yield* this.search(); continue; }
      const d = Math.hypot(P.x - this.x, P.z - this.z); if (this.fix < 0.3) { yield 0.15; continue; } if (d < 21) { yield* this.stamp(); if (this.level > 0 && !this.call) yield* this.stamp(0.95); } else if (this.level > 0 && ++this.n % 3 === 0) yield* this.hush(); else { yield* this.shout(); if (this.level === 1 && !this.call && !this.lost) yield* this.shout(0.5); }
      this.rate = 0.55; yield 1.7 - 0.35 * this.level - 0.6 * this.fight.bored;
    }
  }
  reach(x, z, a, out) { const f = this.floor, dx = Math.sin(a), dz = Math.cos(a); let l = 2; while (l < 210 && f.edge(x + dx * l, z + dz * l).d > 0.4) l += 2; out.x = x + dx * l; out.z = z + dz * l; const e = f.edge(out.x, out.z); out.l = l; const k = 2 * (dx * e.nx + dz * e.nz); out.back = Math.atan2(dx - k * e.nx, dz - k * e.nz); return out; }
  *shout(turn = 1.5) { // it faces what it hears, fills up, and lets go along the line it is facing by then. It cannot turn once it is full
    const F = this.fight; this.mode = 'shout'; this.tx = this.x; this.tz = this.z; this.wantEl = -0.1; let t = 0; this.rate = 1.15; const lead = () => { const to = F.noise > 0.28 ? F.ahead(T - Math.max(0, t), 0.97) : this.ear; return Math.atan2(to.x - this.x, to.z - this.z); }; const T = 1.45; yield () => { t += DT; const k = t; t = 0; this.aim = lead(); t = k; return t > turn || (t > 0.25 && Math.abs(wrap(this.aim - this.hy)) < 0.12); }; if (this.call) { this.mode = 'hunt'; return; }
    const ln = {}, echo = this.level > 1; const told = F.tell('shout', T); this.sound.at('inhale', { x: this.x, y: 12, z: this.z }, 1.1); this.charge = 0.001; const m = F.hits.marks.lane(0, 0, 0, 1, LANE, T, { col: [1, 0.36, 0.1] }), m2 = echo ? F.hits.marks.lane(0, 0, 0, 1, LANE, T + 0.25, { col: [1, 0.36, 0.1] }) : null; t = 0;
    yield () => { t += DT; this.charge = t / T; if (t < 0.4 && !this.lost) { this.aim = lead(); this.rate = 1.15; } else { this.aim = this.hy; this.rate = 0; } this.reach(this.x + Math.sin(this.hy) * 9, this.z + Math.cos(this.hy) * 9, this.hy, ln); m.x = this.x + Math.sin(this.hy) * 9; m.z = this.z + Math.cos(this.hy) * 9; m.ry = this.hy; m.len = ln.l; if (m2) { m2.x = ln.x; m2.z = ln.z; m2.ry = ln.back; const q = this.reach(ln.x + Math.sin(ln.back) * 2, ln.z + Math.cos(ln.back) * 2, ln.back, this._r2 ||= {}); m2.len = Math.min(q.l, 80); } return t >= T; };
    this.charge = 0; this.fire(m, told, 44); if (m2) { yield 0.25; this.fire(m2, told, 34); } this.mode = 'hunt'; yield 0.35;
  }
  fire(m, told, dmg) { // a wall of air, all along the lane at once
    const F = this.fight, G = this.g, P = G.player, dx = Math.sin(m.ry), dz = Math.cos(m.ry); this.sound.at('blast', { x: m.x, y: 6, z: m.z }, 1.3); this.sA.v += 0.7; this.puff = 1; F.quake(P.x, P.z, clamp(1.1 - Math.abs((P.x - m.x) * dz - (P.z - m.z) * dx) / 60, 0.2, 0.8));
    for (let u = 1; u < m.len; u += 2.1) for (const s of [-1, 0, 1]) { const x = m.x + dx * u + dz * s * LANE * 0.36, z = m.z + dz * u - dx * s * LANE * 0.36; G.smoke._emit(x, 0.3 + Math.random() * 0.8, z, dx * (13 + Math.random() * 9) + dz * s * 3, 0.8 + Math.random() * 1.6, dz * (13 + Math.random() * 9) - dx * s * 3, 0.9 + Math.random() * 0.6, 1.2 + Math.random() * 1.3, 1, 2); }
    const rx = P.x - m.x, rz = P.z - m.z, u = rx * dx + rz * dz, q = Math.abs(rx * dz - rz * dx); if (u > -1 && u < m.len + 2 && q < LANE / 2 + 0.3 && !F.behind(m.x, m.z)) F.harm('shout', q < LANE * 0.36 ? dmg : dmg * 0.6, { throwUp: q < LANE * 0.36 ? 3.4 : 0, push: [dx * 11, dz * 11], stun: 0.9, told });
    for (const o of this.place.covers) if (o.on) { const x = o.x - m.x, z = o.z - m.z, a = x * dx + z * dz; if (a > 0 && a < m.len && Math.abs(x * dz - z * dx) < LANE / 2 + 1) F.hitCover(o, 60); }
  }
  *stamp(T = 1.2, at = null) { // the nearest foot goes up over you
    const F = this.fight, p = at || F.ahead(T, 0.75); let k = 0, best = 1e9; for (let i = 0; i < 3; i++) { this.legs.want(i, this.x, this.z, this.h, _a); const d = Math.hypot(_a.x - p.x, _a.z - p.z); if (d < best) { best = d; k = i; } } this.legs.want(k, this.x, this.z, this.h, _a); const far = Math.min(1, 9.5 / Math.max(best, 0.1)), f = this.legs.f[k], x = _a.x + (p.x - _a.x) * far, z = _a.z + (p.z - _a.z) * far; this.mode = 'stamp'; this.tx = this.x; this.tz = this.z; let w = 0; yield () => { w += DT; return this.legs.lifted() === 0 || w > 1; }; this.legs.hold = true;
    F.tell('a foot', T); F.hits.marks.ring_(x, z, 4.8, T); this.sound.at('hiss', f, 1, 0.8); this.sound.at('groan', f, 0.6, 1.5); this.stomp = { k, t: 0, T, ax: f.x, az: f.z, x, z }; this.aim = Math.atan2(x - this.x, z - this.z); this.rate = 0.7; this.wantEl = -0.35; yield () => !this.stomp || this.stomp.t >= T; this.stomp = null;
    const P = this.g.player, d = Math.hypot(P.x - x, P.z - z); f.x = x; f.z = z; f.y = this.floor.base(x, z); f.up = -1; F.slam(x, z, 1.25); F.quake(x, z, 1); this.kick(f, 2.2); if (d < 5.2) F.harm('a foot', d < 3 ? 54 : 30, { from: { x, z }, throwUp: d < 3.4 ? 4 : 0, stun: 0.9 }); F.breakCover(x, z, 3.6, 200); yield 0.5; this.legs.hold = false; this.wantEl = 0; this.mode = 'hunt';
  }
  *hush() { // everything stops, the lamps go out, and it holds its breath. Anything it hears now, it answers at once
    const F = this.fight; this.mode = 'hush'; this.tx = this.x; this.tz = this.z; this.wantEl = 0.95; F.tell('hush', 1.3); this.sound.at('lock', { x: this.x, y: 12, z: this.z }, 1.1); this.legs.hold = true; if (!this._said) { this._said = true; F.line('It is listening. No gas and no shots now.', 3); } yield 1.3; let t = 0, heard = false; yield () => { t += DT; if (this.call) return true; if (F.noise > 0.34 - 0.04 * this.level) heard = true; return heard || t > 2.4; }; this.legs.hold = false; this.wantEl = 0; this.mode = 'hunt';
    if (this.call) return; if (heard) { this.ear.set(this.g.player.x, 0, this.g.player.z); this.fix = 1; yield* this.shout(0.8); } else { this.wary = this.fix = 0; this.quiet = 2.6; yield* this.search(); }
  }
  *search() { // nothing. It goes to the last place it heard anything, and puts its head down there
    const e = { x: this.ear.x, z: this.ear.z }; this.mode = 'seek'; this.rate = 0.9; let t = 0; const d0 = Math.hypot(e.x - this.x, e.z - this.z); this.goTo(e, 13, 5.2); this.aim = Math.atan2(e.x - this.x, e.z - this.z); yield () => { t += DT; this.aim = Math.atan2(e.x - this.x, e.z - this.z); return this.fix > 0.35 || (t > 1 && Math.hypot(this.tx - this.x, this.tz - this.z) < 1.5) || t > 2.4 + Math.min(1, d0 / 60); }; if (this.call || this.fix > 0.35) { this.mode = 'hunt'; return; } yield* this.down(7.8 - 0.5 * this.level, e);
  }
  *answer(s) { // somebody else is making more noise
    this.mode = 'seek'; this.rate = 1.0; let t = 0; this.legs.time = 0.72; this.goTo(s, 14.5, 8); yield () => { t += DT; this.aim = Math.atan2(s.x - this.x, s.z - this.z); return !s.on || Math.hypot(this.tx - this.x, this.tz - this.z) < 1.6 || t > 9.5; }; this.legs.time = 0.95; if (s.on && Math.hypot(s.x - this.x, s.z - this.z) < 25) yield* this.stamp(1.05, s); this.flat(s); if (this.call === s) this.call = null; yield* this.down(8.6 - 0.4 * this.level, s);
  }
  flat(s) { s.on = false; s.gone = true; s.g.rotation.x = 1.5; for (const o of s.solids) o.on = false; }
  *down(T, e) {
    this.mode = 'down'; this.fight.tell('the dish', 0.8); this.pace = 0; this.tx = this.x; this.tz = this.z; this.wantY = LOW; this.wantEl = -0.85; this.sound.at('hiss', { x: this.x, y: 6, z: this.z }, 1.2, 0.7); this.sound.at('groan', { x: this.x, y: 6, z: this.z }, 0.8, 1.2); yield 0.8; for (const w of this.valves) w.open = true; this.sound.at('lock', { x: this.x, y: 6, z: this.z }, 0.9); let t = 0; const a = Math.atan2(e.x - this.x, e.z - this.z); this.rate = 0.22; yield () => { t += DT; this.aim = a + Math.sin(t * 0.9) * 0.3; return t > T; };
    for (const w of this.valves) w.open = false; this.fight.tell('a foot', 0.9); this.sound.at('lock', { x: this.x, y: 6, z: this.z }, 1); this.wantY = TALL; this.wantEl = 0; this.rate = 0.6; this.mode = 'hunt'; this.wary = 9 - this.level; this.fix = 1; this.ear.set(this.g.player.x, 0, this.g.player.z); yield 1.1;
  }
  goTo(p, near, pace) { const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz) || 1, k = Math.max(0, d - near) / d; this.tx = this.x + dx * k; this.tz = this.z + dz * k; this.pace = pace; }

  hurt(n) {
    for (const w of this.valves) w.open = false; this.jobs.length = 0; this.stomp = null; this.charge = 0; this.legs.hold = false; this.legs.time = 0.95; this.wantY = TALL; this.wantEl = 0; this.mode = 'hunt'; this.wary = 6; this.fight.quake(this.x, this.z, 0.9); this.sound.at('snap', { x: this.x, y: 14, z: this.z }, 1.3);
    for (const k of n === 1 ? [0, 1] : [3, 4, 6]) { const p = this.petal[k]; if (p.parent !== this.dish) continue; const a = p.userData.home.r.z, side = Math.cos(a), sx = Math.cos(this.hy), sz = -Math.sin(this.hy); this.shed(p, { vx: sx * side * -9 + Math.sin(this.hy) * (2 + k * 1.6), vz: sz * side * -9 + Math.cos(this.hy) * (2 + k * 1.6), up: 3 + k * 0.3, spin: [0.5, 0.2 * side, side * 0.5], rest: { x: -Q + 0.12, z: 0 }, low: 0.9, weight: 1.6 }); }
    if (n === 2) { this.horn.rotation.set(0.24, 0.1, 0.3); this.horn.position.y = -0.7; } this.run((function* (me) { yield 1.5; yield* me.brain(); })(this), 'brain');
  }
  stagger() { this.sA.v += 0.5; this.sB.v += 0.4; }
  won() { this.mode = 'idle'; this.wantY = TALL; this.wantEl = 0.3; this.legs.hold = false; for (const w of this.valves) w.open = false; }

  // ---- how it stands ------------------------------------------------------------------------------------
  update(dt) {
    if (!(dt > 0)) { this.pose(0); return; } const f = this.floor, L = this.legs;
    if (this.alive) {
      if (this.fight.live) this.listen(dt); if (this.mode === 'hunt' && this.fight.live) { const d = Math.hypot(this.ear.x - this.x, this.ear.z - this.z); if (d > 38) this.goTo(this.ear, 34, 3.4 + 0.4 * this.level); else { this.tx = this.x; this.tz = this.z; } this.aim = Math.atan2(this.ear.x - this.x, this.ear.z - this.z); }
      const dx = this.tx - this.x, dz = this.tz - this.z, d = Math.hypot(dx, dz), v = d > 0.6 && !L.hold ? Math.min(this.pace, d * 0.9) * (0.45 + 0.55 * Math.min(1, L.lifted())) : 0, k = Math.min(1, dt * 1.7); this.vx += ((d ? dx / d * v : 0) - this.vx) * k; this.vz += ((d ? dz / d * v : 0) - this.vz) * k; this.x += this.vx * dt; this.z += this.vz * dt; const e = f.edge(this.x, this.z); if (e.d < 21) { this.x += e.nx * (21 - e.d); this.z += e.nz * (21 - e.d); }
      if (v > 1) this.h = goA(this.h, Math.atan2(this.vx, this.vz) - Math.round(wrap(Math.atan2(this.vx, this.vz) - this.h) / (TAU / 3)) * TAU / 3, dt * 0.2); this.hy = goA(this.hy, this.aim, dt * this.rate * this.power); this.Y = go(this.Y, this.wantY, dt * 6.2); L.update(dt, this.x, this.z, this.h, this.vx, this.vz, 0, f);
    }
    const s = this.stomp; if (s) { s.t += dt; const u = clamp(s.t / s.T, 0, 1), q = L.f[s.k], m = ease(u / 0.72); q.x = s.ax + (s.x - s.ax) * m; q.z = s.az + (s.z - s.az) * m; q.y = 8.4 * (u < 0.8 ? Math.sin(Math.min(1, u / 0.62) * Q) : 1 - ((u - 0.8) / 0.2) ** 2); }
    let la = 0, lb = 0; const c = Math.cos(this.h), n = Math.sin(this.h); for (const q of L.f) { const up = Math.min(1, q.y / 6); if (up > 0.02) { const ax = q.x - this.x, az = q.z - this.z, l = Math.hypot(ax, az) || 1; la -= (ax * n + az * c) / l * 0.09 * up; lb += (ax * c - az * n) / l * 0.09 * up; } } if (this.alive) { this.sA.step(la + (this.mode === 'down' ? 0.02 : 0), dt); this.sB.step(lb, dt); this.sY.step(this.Y + Math.sin(this.t * 0.9) * 0.08 * this.power, dt); this.sE.step(this.wantEl, dt); }
    this.open += ((this.valves[0].open ? 1 : 0) - this.open) * Math.min(1, dt * 5); this.pose(dt); this.life_(dt);
  }
  pose() {
    const y = this.floor.base(this.x, this.z); this.root.position.set(0, 0, 0); this.body.position.set(this.x, y + this.sY.x, this.z); this.body.rotation.set(this.sA.x, this.h, this.sB.x, 'YXZ'); this.body.updateMatrixWorld(true);
    _q.setFromAxisAngle(_a.set(0, 1, 0), this.hy - this.h); this.house.quaternion.copy(this.body.quaternion).multiply(_q); this.house.position.copy(this.body.position); const e = this.sE.x, nod = clamp(-e * 0.55, 0, 0.55); if (this.dish.parent === this.neck) { this.neck.rotation.x = nod - Math.max(0, e) * 0.2; this.dish.rotation.x = -e - nod + Math.max(0, e) * 0.2; } this.flap.rotation.x = this.open * 1.75;
    if (this.nod1.visible) for (const s of [-1, 1]) (s < 0 ? this.nod1 : this.nod2).set(_a.set(s * 1.5, 1.6, 2.6), _b.set(s * 0.95, -1.0, 3.4).applyEuler(this.neck.rotation).add(this.neck.position));
    for (let i = 0; i < 3; i++) { const l = this.legsM[i], f = this.legs.f[i]; _a.copy(l.hip).applyMatrix4(this.body.matrixWorld); _b.set(f.x, f.y + 1.75, f.z); _c.set(_a.x - this.x, 0, _a.z - this.z).normalize().setY(0.75).normalize(); limb(l.thigh, l.shin, null, _a, _b, L1, L2, _c); l.foot.position.set(f.x, f.y, f.z); l.foot.rotation.y = i; }
    const k = Math.cos(e), q = Math.abs(Math.sin(e)); this.face.h0 = -11 * Math.max(0.25, k); this.face.h1 = 11 * Math.max(0.25, k); this.face.hz = 1.2 + 8 * q;
  }
  life_(dt) {
    const G = this.g, pw = this.power, lift = this.legs.lifted() || this.stomp ? 1 : 0; for (const v of [this.vo, this.vp, this.vh]) { v.pos.x = this.x; v.pos.z = this.z; } this.vo.level = pw * (0.55 + 0.3 * lift); this.vo.rate = 0.8 + 0.2 * lift + 0.3 * (this.charge || 0); this.vp.level = pw * (lift * 0.7 + Math.min(0.4, Math.abs(this.Y - this.wantY) * 0.2)); this.vp.rate = 0.85; this.vh.level = pw * (this.charge || 0) * 1.2; this.vh.rate = 0.7 + (this.charge || 0) * 0.9;
    // the lamps are its face: how much it hears; red while it fills up; out while it holds its breath
    const h = this.hear, ch = this.charge || 0, hold = this.mode === 'hush', dn = this.mode === 'down', wary = this.wary > 0; for (let i = 0; i < 24; i++) { const p = 1 - Math.abs(i - 12) / 12, on = ch ? p <= ch * 1.05 : p <= h; const k = this.alive ? pw : 0; if (hold) this.rim.set(i, 0xbfd4ff, k * (Math.sin(this.t * 7) > 0.3 ? 2.2 : 0.05)); else if (ch) this.rim.set(i, 0xff3312, k * (on ? 7 : 0.2)); else if (dn) this.rim.set(i, 0x66808a, k * (i % 4 ? 0.1 : 0.8)); else this.rim.set(i, on ? 0xffa030 : wary ? 0x7a2a10 : 0x203038, k * (on ? 4.5 : 0.7)); }
    for (const l of this.legsM) for (let i = 0; i < 4; i++) l.lamps.set(i, ch ? 0xff3312 : hold ? 0xbfd4ff : 0xffa030, (this.alive ? pw : 0) * (ch ? 6 : hold ? (Math.sin(this.t * 7) > 0.3 ? 2 : 0.05) : h > (i + 0.4) / 4 ? 4.5 : 0.08));
    this.sirens.forEach((s, i) => this.sirenLamps.set(i, 0xff3a10, s.gone ? 0 : s.on ? (Math.sin(this.t * 13) > 0 ? 9 : 0.4) : 0.35 + 0.35 * Math.max(0, Math.sin(this.t * 1.7 + i)))); for (const s of this.sirens) if (s.on) s.g.rotation.y += dt * 0.6;
    if ((this.sm -= dt * pw) < 0 && pw > 0.1) { this.sm = 0.13 - 0.03 * this.level; for (const x of [0.9, 1.9]) { _t.set(x, 8, -3.4).applyMatrix4(this.house.matrixWorld); G.smoke._emit(_t.x, _t.y, _t.z, rr(Math.random, -0.4, 0.4), 2.6, rr(Math.random, -0.4, 0.4), 1.2 + Math.random(), 0.8 + 0.4 * this.level, 0, 0); } if (this.level > 1 && Math.random() < 0.5) { _t.set(0, 3, 0).applyMatrix4(this.dish.matrixWorld); G.smoke.column({ x: _t.x, y: _t.y, z: _t.z }, 1, 0.9); if (Math.random() < 0.4) G.sparks.burst(_t, 8, 5); } }
  }

  *fall() { // it hears something nobody else does. Then a knee goes, and the dish leaves on its rim
    const F = this.fight, G = this.g, P = G.player; this.stomp = null; this.legs.hold = true; this.charge = 0; for (const s of this.sirens) s.on = false; this.vs.level = 0; this.nod1.visible = this.nod2.visible = true; let t = 0; const e0 = this.sE.x, y0 = this.sY.x; this.sound.at('groan', { x: this.x, y: 9, z: this.z }, 1.3, 0.7);
    yield () => { t += DT; const k = ease(t / 1.9); this.sE.x = e0 + (0.95 - e0) * k; this.sY.x = y0 + (TALL + 0.6 - y0) * k; return t > 2.5; }; // head up, one last time
    this.sound.at('snap', { x: this.x, y: 14, z: this.z }, 1.4); F.quake(this.x, this.z, 0.5); this.nod1.visible = this.nod2.visible = false; const across = Math.atan2(this.x - P.x, this.z - P.z), far = (a) => this.floor.edge(this.x + Math.sin(a) * 42, this.z + Math.cos(a) * 42).d, away = across + (far(across + 1.35) > far(across - 1.35) ? 1.35 : -1.35); this.run(this.wheel(away), 'fall2');
    const lx = Math.sin(this.h), lz = Math.cos(this.h), A0 = this.sA.x, B0 = this.sB.x, dir = this.r() < 0.5 ? 1 : -1, y1 = this.sY.x, f0 = this.legs.f.map((f) => ({ x: f.x, z: f.z })); let w = 0, k = 0; t = 0; void lx; void lz;
    yield () => { t += DT; w += (0.22 + 1.6 * k) * DT; k = Math.min(1, k + w * DT); this.sY.x = y1 + (2.3 - y1) * k; this.sA.x = A0 + 0.2 * k; this.sB.x = B0 + 0.34 * dir * k; this.power = 1 - 0.7 * k; this.legs.f.forEach((f, i) => { const o = f0[i], ax = o.x - this.x, az = o.z - this.z, l = Math.hypot(ax, az) || 1, s = (i ? 3.4 : 1.2) * k; f.x = o.x + ax / l * s; f.z = o.z + az / l * s; }); if (Math.random() < 0.2) G.sparks.burst(_t.set(this.x + rr(Math.random, -5, 5), this.sY.x, this.z + rr(Math.random, -5, 5)), 8, 6); if (Math.random() < 0.1) this.sound.at('step', { x: this.x, y: 5, z: this.z }, 0.5); return k >= 1; };
    F.slam(this.x, this.z, 1.5); F.quake(this.x, this.z, 1); G.audio.explosion({ x: this.x, y: 2, z: this.z }, 1.1, 'collapse'); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; G.smoke.column({ x: this.x + Math.sin(a) * 7, y: 0.4, z: this.z + Math.cos(a) * 7 }, 2, 1.7); } this.sA.v = this.sB.v = 0; yield () => { this.power = Math.max(0, this.power - DT * 0.4); if (Math.random() < 0.12) G.smoke.column({ x: this.x + rr(Math.random, -3, 3), y: 4, z: this.z + rr(Math.random, -3, 3) }, 1, 1.4); return this.flatDish; };
    yield 0.8;
  }
  *wheel(a) { // twenty-five metres of dish, rolling away by itself across the rider's view, slower and slower, like a coin
    const F = this.fight, G = this.g, d = this.dish; this.flatDish = false; this.face.on = this.stem.on = false; d.updateWorldMatrix(true, false); d.getWorldPosition(_t); G.scene.attach(d); this.horn.visible = false; const p0 = d.position.clone(), q0 = d.quaternion.clone(), q1 = new THREE.Quaternion(), side = V(), axis = V(), fw = V(), up = V(0, 1, 0), c = V(); let t = 0, lean = 0.1, wl = 0, v = 12, spin = 0, x = p0.x + Math.sin(a) * 3, z = p0.z + Math.cos(a) * 3, thump = 0; const RM = RAD, DP = DEEP(RAD); this.sound.at('groan', p0, 1.2, 1.1); this.dustR = 0;
    const put = () => { fw.set(Math.sin(a), 0, Math.cos(a)); side.set(fw.z, 0, -fw.x); axis.copy(side).multiplyScalar(Math.cos(lean)).addScaledVector(up, -Math.sin(lean)); c.set(x, this.floor.base(x, z) + RM * Math.cos(lean) + 0.2, z); _a.crossVectors(axis, fw).normalize(); _b.copy(fw); _m.makeBasis(_b, _a.crossVectors(axis, _b).normalize(), axis); q1.setFromRotationMatrix(_m).multiply(_q.setFromAxisAngle(_c.set(0, 0, 1), spin)); c.addScaledVector(axis, -DP); };
    put(); let vy = 0, y = p0.y; yield () => { t += DT; const u = ease(t / 0.9); put(); vy += 14 * DT; y -= vy * DT; d.quaternion.copy(q0).slerp(q1, u); d.position.set(p0.x + (c.x - p0.x) * u, Math.max(c.y, y), p0.z + (c.z - p0.z) * u); return t > 0.9 && y <= c.y; }; F.slam(x, z, 1.4); F.quake(x, z, 0.9); vy = 0;
    yield () => { const e = this.floor.edge(x, z); if (e.d < RM + 4) { const k = Math.atan2(e.nx, e.nz); a = goA(a, k, DT * 1.4); } v = Math.max(0.8, v - DT * 1.9); x += Math.sin(a) * v * DT; z += Math.cos(a) * v * DT; a += (0.12 + 0.9 * Math.max(0, lean - 0.2)) * DT; spin -= v / RM * DT; wl += (0.012 + 0.2 * lean * lean + (v < 3.4 ? 0.45 : 0)) * DT; lean += wl * DT; if ((thump += v * DT) > 4.6) { thump = 0; F.slam(x, z, 0.55); } if (Math.random() < 0.5) G.smoke._emit(x, 0.3, z, rr(Math.random, -1, 1), 1.4, rr(Math.random, -1, 1), 1, 1.8, 1, 2); put(); d.quaternion.copy(q1); d.position.copy(c); return lean >= Q - 0.02; };
    lean = Q; put(); d.quaternion.copy(q1); d.position.copy(c); F.slam(x, z, 1.5); F.quake(x, z, 1); for (let i = 0; i < 14; i++) { const k = i / 14 * TAU; G.smoke.column({ x: x + Math.sin(k) * RM, y: 0.3, z: z + Math.cos(k) * RM }, 2, 1.4); } G.audio.explosion({ x, y: 1, z }, 0.9, 'collapse'); const o = circle(x, z, RM - 0.4, -1, DP + 0.6, { name: 'wreck', loose: true }); this.floor.solids.push(o); F.freeRider(o); this.flatDish = true;
  }
}
// one eighth of the dish, round its own middle seven metres out: skin on both sides, a rim, ribs behind
function petal(K, r) {
  const n = 5, H = Math.PI / PETALS, R = (i) => 1.7 + (RAD - 1.7) * i / n, at = (i, k, off = 0) => { const q = R(i), a = k * H * 0.985; return [Math.cos(a) * q - 7, Math.sin(a) * q, DEEP(q) - DEEP(7) + off]; }, hole = r() < 0.7 ? Math.floor(r() * n * 4) : -1;
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { if (i * 4 + k === hole) continue; const a = -1 + k / 2, b = a + 0.48, c = tint(PALE, rr(r, 0.78, 1.06)); K.quad('kit', at(i, a), at(i + 0.97, a), at(i + 0.97, b), at(i, b), c, S.paint); K.quad('kit', at(i, a, -0.16), at(i, b, -0.16), at(i + 0.97, b, -0.16), at(i + 0.97, a, -0.16), tint(COL.rust, rr(r, 0.7, 1.1)), S.rust); }
  for (let i = 0; i < n; i++) K.beam(at(i, -1, -0.2), at(i, 0, -0.2), 0.16, RUST), K.beam(at(i, 0, -0.2), at(i, 1, -0.2), 0.16, RUST);
  for (const k of [-0.94, 0, 0.94]) { for (let i = 0; i < n; i++) { K.beam(at(i, k, -0.25), at(i + 1, k, -0.25), 0.15, STEEL); const d0 = -2.2 * (1 - i / n) - 0.3, d1 = -2.2 * (1 - (i + 1) / n) - 0.3; K.beam(at(i, k, d0), at(i + 1, k, d1), 0.17, RUST); K.beam(at(i, k, d0), at(i + 1, k, -0.25), 0.09, RUST); } }
}
export { Listener as Boss };
