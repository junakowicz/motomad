import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { grunge } from './materials.js';

// ---------------------------------------------------------------------------
// Hardware — sculpted meshes for everything that hunts the pack or blows up
// beside it. Pure geometry: vehicles.js and Game own movement and damage.
// ---------------------------------------------------------------------------

export const ironMat = (scale = 0.6) => grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { attr: true, local: true, amt: 1, dust: 0.45, scale, bump: 0.006 });

export const F = {
  olive: fin(0x4b5038, 0.62, 0.25, 0.42), oliveD: fin(0x33372a, 0.66, 0.25, 0.45), dark: fin(0x17181a, 0.7, 0.2, 0.2), steel: fin(0x585c60, 0.45, 0.85, 0.42), bare: fin(0x85888a, 0.35, 0.95, 0.35),
  rust: fin(0x5b3420, 0.9, 0.2, 0.7), glass: fin(0x0a1014, 0.08, 0.5, 0), rubber: fin(0x141414, 0.92), hazard: fin(0xb8861a, 0.6, 0.1, 0.38), white: fin(0xa8a294, 0.6, 0.15, 0.4), red: fin(0x8f2318, 0.55, 0.1, 0.42), conc: fin(0x7f7a70, 0.95, 0, 0.12), sand: fin(0x7c6c50, 0.98), beacon: fin(0xff1c10, 0.4, 0, 0, 7), lamp: fin(0xfff0cc, 0.3, 0, 0, 1.6), tail: fin(0xff2010, 0.4, 0, 0, 2.5),
};
export const mirror = (fn) => { for (const s of [1, -1]) fn(s); };
export const wheel = (K, x, y, z, r, w) => {
  const g = (p) => turn(p.map(([a, b]) => [a, b]), 26).translate(x, y, z), h = w / 2, s = Math.sign(x) || 1;
  K.add(g([[r * 0.58, -h], [r * 0.92, -h], [r, -h * 0.7], [r, h * 0.7], [r * 0.92, h], [r * 0.58, h]]), F.rubber);
  K.add(g([[0.001, s * h * 0.7], [r * 0.2, s * h * 0.7], [r * 0.24, s * h * 0.2], [r * 0.5, s * h * 0.35], [r * 0.6, s * h * 0.98]]), F.steel);
  for (let i = 0; i < 8; i++) { const a = i * 0.785; K.add(rbox(0.03, r * 0.09, r * 0.09, 0.01, x + s * h * 0.42, y + Math.cos(a) * r * 0.36, z + Math.sin(a) * r * 0.36), F.bare); }
};

// -> { mesh, mats, turret, muzzle, rotor, tailRotor }
export function gunship() {
  const grp = new THREE.Group(); grp.rotation.order = 'YXZ'; const m = ironMat(0.45), K = new Mold();
  const camo = { ...F.olive, c: (x, y, z) => { const n = Math.sin(z * 1.9 + x * 2.3) + Math.sin(z * 0.9 - y * 3.1 + 1.7) + Math.sin(x * 3.7 + y * 1.3); return n > 0.9 ? 0x6a5a3c : n < -0.9 ? 0x2c3124 : 0x4b5038; } };
  K.add(loft([[3.0, 0, -0.32, 0.12, 0.12, 0.9], [2.75, 0, -0.28, 0.36, 0.34, 0.85], [2.2, 0, -0.18, 0.56, 0.58, 0.8], [1.3, 0, -0.02, 0.74, 0.78, 0.74], [0.2, 0, 0.06, 0.84, 0.86, 0.7], [-1.0, 0, 0.12, 0.78, 0.8, 0.72], [-1.9, 0, 0.3, 0.46, 0.5, 0.8], [-2.6, 0, 0.42, 0.28, 0.3, 0.9], [-4.6, 0, 0.62, 0.16, 0.18, 1]], { seg: 28, sub: 4 }), camo);
  K.add(loft([[2.42, 0, 0.22, 0.12, 0.06, 0.9], [2.1, 0, 0.34, 0.36, 0.3, 0.85], [1.75, 0, 0.42, 0.42, 0.38, 0.85], [1.45, 0, 0.46, 0.38, 0.3, 0.9]], { seg: 20, sub: 4 }), F.glass);
  K.add(loft([[1.5, 0, 0.55, 0.16, 0.1, 0.9], [1.25, 0, 0.72, 0.4, 0.34, 0.85], [0.9, 0, 0.8, 0.46, 0.4, 0.85], [0.55, 0, 0.8, 0.42, 0.28, 0.9]], { seg: 20, sub: 4 }), F.glass);
  for (const [z, y, r] of [[1.92, 0.4, 0.42], [1.08, 0.78, 0.45]]) K.add(tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * r, y + Math.sin(a) * r * 0.9, z]; }), 0.022, 16, 6), F.oliveD);
  mirror((s) => { // engines, exhausts, stub wings, pods, gear
    K.add(loft([[0.95, s * 0.36, 0.96, 0.2, 0.2, 1], [0.8, s * 0.38, 0.98, 0.27, 0.27, 0.95], [-0.6, s * 0.38, 0.98, 0.28, 0.27, 0.9], [-1.1, s * 0.46, 0.96, 0.18, 0.18, 1]], { seg: 18, sub: 3 }), F.oliveD);
    K.add(turn([[0.17, 0.0], [0.19, 0.03], [0.1, 0.03], [0.02, 0.12]], 18, 'z').translate(s * 0.36, 0.96, 0.94), F.dark); K.add(tube([[s * 0.46, 0.96, -1.0], [s * 0.6, 0.98, -1.25], [s * 0.85, 1.0, -1.35]], 0.14, 8, 12), F.rust);
    K.add(loft([[0, 0, 0, 0.36, 0.06, 0.9], [1.05, 0.02, -0.16, 0.26, 0.04, 0.9]], { seg: 14, sub: 2 }).rotateY(s * Math.PI / 2).translate(s * 0.72, 0.02, -0.1), camo);
    for (const [x, r, n] of [[1.62, 0.21, 7], [1.15, 0.13, 0]]) { K.add(turn([[0.001, 0.62], [r * 0.7, 0.55], [r, 0.42], [r, -0.5], [r * 0.7, -0.62], [0.001, -0.64]], 16, 'z').translate(s * x, -0.36, 0.0), n ? F.steel : F.red); for (let i = 0; i < n; i++) K.add(turn([[0.045, 0], [0.045, 0.02], [0.001, 0.02]], 8, 'z').translate(s * x + Math.cos(i) * r * 0.6 * (i ? 1 : 0), -0.36 + Math.sin(i) * r * 0.6 * (i ? 1 : 0), 0.5), F.dark); K.add(rbox(0.05, 0.22, 0.3, 0.01, s * x, -0.17, 0), F.oliveD); }
    K.add(tube([[s * 0.5, -0.65, 0.2], [s * 0.72, -0.95, 0.15], [s * 0.78, -1.08, 0.1]], 0.05, 8, 8), F.steel); wheel(K, s * 0.86, -1.1, 0.1, 0.23, 0.14);
    K.add(rbox(0.03, 0.62, 0.85, 0.02, s * 0.845, 0.05, 0.35), F.rust); K.add(rbox(0.035, 0.4, 0.5, 0.02, s * 0.8, 0.1, -0.7, 0.2), F.steel); // welded armour
    for (let i = 0; i < 4; i++) K.add(rbox(0.05, 0.05, 0.05, 0.015, s * 0.86, -0.18 + (i >> 1) * 0.46, 0.02 + (i % 2) * 0.66), F.bare);
    K.add(loft([[0, 0, 0, 0.24, 0.035, 0.9], [0.95, -0.1, 0, 0.15, 0.025, 0.9]], { seg: 12, sub: 1 }).rotateY(s * Math.PI / 2).translate(s * 0.1, 0.62, -4.15), camo);
  });
  K.add(sheet((u, v) => [0.06 * Math.sin(u * 3.14), 0.55 + v * 1.25, -4.2 - u * (0.75 - v * 0.25) - v * 0.55], 6, 6), camo); K.add(sheet((u, v) => [-0.06 * Math.sin(u * 3.14), 0.55 + v * 1.25, -4.2 - u * (0.75 - v * 0.25) - v * 0.55], 6, 6), camo);
  K.add(turn([[0.16, 0.9], [0.22, 1.05], [0.14, 1.28], [0.1, 1.38]], 16, 'y').translate(0, 0, -0.1), F.steel); K.add(turn([[0.07, 0], [0.07, 0.05], [0.001, 0.1]].map(([a, b]) => [a, -b]), 12, 'y').translate(0, -0.78, -0.2), F.beacon);
  K.add(rod([0, 0.5, 2.3], [0, 0.55, 3.2], 0.014, 6), F.steel); K.add(rbox(0.1, 0.1, 0.12, 0.03, 0.3, -0.42, 2.62), F.lamp);
  const hull = K.mesh(m); grp.add(hull);
  const turret = new THREE.Group(); turret.position.set(0, -0.7, 2.0); const T = new Mold();
  T.add(turn([[0.001, -0.24], [0.2, -0.2], [0.28, -0.04], [0.26, 0.12], [0.16, 0.2]], 18, 'y'), F.oliveD); for (let i = 0; i < 4; i++) { const a = i * 1.571; T.add(rod([Math.cos(a) * 0.045, -0.05 + Math.sin(a) * 0.045, 0.1], [Math.cos(a) * 0.045, -0.05 + Math.sin(a) * 0.045, 1.15], 0.022, 8), F.steel); }
  T.add(turn([[0.08, 0.95], [0.09, 1.0], [0.08, 1.04]], 14, 'z').translate(0, -0.05, 0), F.dark); turret.add(T.mesh(m)); const muzzle = new THREE.Object3D(); muzzle.position.set(0, -0.05, 1.2); turret.add(muzzle); grp.add(turret);
  const rotor = new THREE.Group(); rotor.position.set(0, 1.35, -0.1); const R = new Mold(); R.add(turn([[0.001, 0.16], [0.12, 0.12], [0.2, 0.02], [0.2, -0.08], [0.1, -0.14]], 14, 'y'), F.steel);
  for (let b = 0; b < 5; b++) { const g = loft([[0.15, 0, 0, 0.05, 0.03, 0.9], [0.7, 0, 0, 0.05, 0.03, 0.9], [0.9, 0.04, 0, 0.19, 0.018, 0.9], [4.3, 0.04, -0.12, 0.17, 0.012, 0.9]], { seg: 10, sub: 1 }); R.add(place(g, 0, 0.02, 0, 0, (b / 5) * Math.PI * 2, 0), F.dark); }
  rotor.add(R.mesh(m)); grp.add(rotor);
  const tailRotor = new THREE.Group(); tailRotor.position.set(0.2, 1.45, -5.0); const Q = new Mold(); Q.add(turn([[0.001, 0.05], [0.07, 0.03], [0.07, -0.1]], 10), F.steel); for (let b = 0; b < 3; b++) { const g = rbox(0.02, 0.72, 0.13, 0.006, 0, 0.42, 0); Q.add(place(g, 0, 0, 0, (b / 3) * Math.PI * 2), F.dark); } tailRotor.add(Q.mesh(m)); grp.add(tailRotor);
  return { mesh: grp, mats: [{ m, hex: 0xffffff }], turret, muzzle, rotor, tailRotor };
}

// -> { mesh, mats }
export function tanker(i) {
  const grp = new THREE.Group(), m = ironMat(0.4), K = new Mold(), paint = fin([0x3c5a6c, 0x7c3128, 0x4a5c42, 0x8a6c30, 0x5c4a5e][i % 5], 0.55, 0.15, 0.48);
  mirror((s) => { K.add(rbox(0.12, 0.24, 7.7, 0.03, s * 0.5, 0.72, -0.35), F.rust); });
  for (let z = -3.8; z < 3; z += 1.1) K.add(rbox(1.0, 0.14, 0.12, 0.02, 0, 0.72, z), F.rust);
  // cab: snub-nosed, split screen, ploughed bumper
  K.add(loft([[3.95, 0, 1.12, 0.78, 0.42, 0.55], [3.85, 0, 1.16, 0.92, 0.5, 0.5], [3.3, 0, 1.22, 0.98, 0.58, 0.5], [2.9, 0, 1.22, 0.98, 0.58, 0.5]], { seg: 28, sub: 2 }), paint);
  K.add(loft([[0.62, 0, 2.9, 0.98, 1.0, 0.4], [1.75, 0, 2.86, 0.98, 1.0, 0.4], [2.1, 0, 2.8, 0.94, 0.9, 0.42], [2.62, 0, 2.66, 0.82, 0.66, 0.45], [2.72, 0, 2.62, 0.72, 0.56, 0.5]], { axis: 'y', seg: 32, sub: 2 }), paint);
  mirror((s) => { K.add(sheet((u, v) => [s * (0.05 + u * 0.72 - v * 0.02), 1.86 + v * 0.56, 3.79 - v * 0.44 - Math.pow(u, 5) * 0.22], 6, 4), F.glass); K.add(sheet((u, v) => [s * (0.985 - v * 0.09), 1.84 + v * 0.52, 2.35 + u * 0.85 - v * u * 0.22], 4, 4), F.glass);
    K.add(turn([[0.001, 0.05], [0.12, 0.03], [0.14, 0]], 16, 'z').translate(s * 0.66, 1.12, 3.97), F.lamp); K.add(turn([[0.15, 0.05], [0.17, 0.02], [0.17, -0.06]], 16, 'z').translate(s * 0.66, 1.12, 3.96), F.bare);
    K.add(tube([[s * 0.97, 1.2, 1.78], [s * 0.97, 2.7, 1.78], [s * 0.97, 3.3, 1.66]], 0.075, 12, 10), F.bare); K.add(tube([[s * 0.95, 2.3, 3.3], [s * 1.25, 2.25, 3.42], [s * 1.25, 1.8, 3.42], [s * 0.96, 1.7, 3.3]], 0.016, 12, 6), F.steel); K.add(rbox(0.05, 0.42, 0.2, 0.015, s * 1.26, 2.02, 3.42), F.dark);
    K.add(sheet((u, v) => { const a = -1.35 + v * 2.7; return [s * (0.72 + u * 0.36), 0.5 + Math.cos(a) * 0.66, 2.7 + Math.sin(a) * 0.68]; }, 3, 12), paint); K.add(sheet((u, v) => [s * (0.68 + u * 0.42), 0.95 - v * 0.62, -4.02], 2, 2), F.rubber); K.add(rbox(0.2, 0.1, 0.03, 0.01, s * 0.7, 0.86, -4.05), F.tail);
    K.add(turn([[0.001, 0.62], [0.27, 0.6], [0.29, 0.56], [0.29, -0.56], [0.27, -0.6], [0.001, -0.62]], 18, 'z').translate(s * 0.86, 0.72, 0.9), F.bare); });
  for (let k = 0; k < 7; k++) K.add(rbox(0.95, 0.035, 0.03, 0.01, 0, 0.86 + k * 0.09, 3.975), F.dark);
  K.add(sheet((u, v) => { const a = u * 2 - 1; return [a * 1.12, 0.28 + v * 0.52, 4.38 - Math.abs(a) * 0.38 + (v - 0.5) * (v - 0.5) * 0.4]; }, 12, 5), F.rust); for (let k = -3; k <= 3; k++) K.add(turn([[0.05, 0], [0.001, 0.3]], 8, 'z').translate(k * 0.3, 0.55, 4.28 - Math.abs(k) * 0.1), F.bare); // ram with teeth
  // cistern: dished ends, ring stiffeners, catwalk, valves, ladder
  const tank = { ...F.white, c: (x, y, z) => ((z > -2.62 && z < -2.18) || (z > 0.18 && z < 0.62) ? 0x8f2318 : y > 1.72 && y < 1.92 ? 0x6e2a1c : 0xa8a294) };
  K.add(loft([[-3.92, 0, 1.92, 0.3, 0.26, 1], [-3.85, 0, 1.92, 0.72, 0.64, 1], [-3.65, 0, 1.92, 0.98, 0.9, 0.96], [-3.4, 0, 1.92, 1.05, 0.98, 0.95], [1.25, 0, 1.92, 1.05, 0.98, 0.95], [1.5, 0, 1.92, 0.94, 0.86, 0.97], [1.66, 0, 1.92, 0.6, 0.52, 1]], { seg: 36, sub: 6 }), tank);
  for (const z of [-3.2, -1.6, 0, 1.2]) K.add(loft([[z, 0, 1.92, 1.075, 1.005, 0.95], [z + 0.07, 0, 1.92, 1.075, 1.005, 0.95]], { seg: 36, sub: 1 }), F.steel);
  K.add(rbox(0.5, 0.04, 4.6, 0.01, 0, 2.93, -1.1), F.steel); for (const z of [-2.6, -0.9, 0.7]) { K.add(turn([[0.24, 0], [0.24, 0.12], [0.2, 0.17], [0.001, 0.18]], 16, 'y').translate(0, 2.93, z), F.rust); }
  mirror((s) => { K.add(rod([s * 0.32, 3.2, -3.3], [s * 0.32, 3.2, 1.1], 0.018, 6), F.steel); for (let z = -3.3; z <= 1.1; z += 1.1) K.add(rod([s * 0.32, 2.9, z], [s * 0.32, 3.2, z], 0.014, 6), F.steel); K.add(rod([s * 0.2, 0.8, -4.0], [s * 0.2, 2.95, -3.86], 0.02, 6), F.steel); });
  for (let y = 1.0; y < 2.9; y += 0.27) K.add(rod([-0.2, y, -3.99 + (y - 0.8) * 0.06], [0.2, y, -3.99 + (y - 0.8) * 0.06], 0.014, 6), F.steel);
  K.add(rbox(0.62, 0.62, 0.02, 0.01, 0.55, 1.7, -3.95, 0, 0, Math.PI / 4), F.hazard); K.add(rbox(0.4, 0.4, 0.025, 0.01, 0.55, 1.7, -3.955, 0, 0, Math.PI / 4), F.dark); K.add(rbox(2.2, 0.16, 0.16, 0.03, 0, 0.62, -4.06), F.rust); K.add(tube([[-0.6, 0.95, -3.95], [-0.75, 0.6, -4.12], [-0.3, 0.55, -4.16], [0.1, 0.72, -4.1]], 0.045, 16, 8), F.rubber);
  for (const z of [2.7]) mirror((s) => wheel(K, s * 0.92, 0.5, z, 0.5, 0.3)); for (const z of [-2.1, -3.3]) mirror((s) => { wheel(K, s * 0.98, 0.5, z, 0.5, 0.26); wheel(K, s * 0.66, 0.5, z, 0.5, 0.26); });
  grp.add(K.mesh(m)); return { mesh: grp, mats: [{ m, hex: 0xffffff }] };
}

// -> { mesh, head, muzzles, beacon, nextTube, mats }
export function launcher() {
  const grp = new THREE.Group(), m = ironMat(0.5), K = new Mold(); let s0 = 5; const r = () => ((s0 = (s0 * 16807) % 2147483647) / 2147483647);
  K.add(rbox(2.7, 0.6, 2.7, 0.06, 0, 0.1, 0), F.conc); K.add(rbox(2.72, 0.12, 0.03, 0.01, 0, 0.3, 1.36), F.hazard);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 26; i++) { const a = ((i + row * 0.5) / 26) * 6.283, R = 1.95 - row * 0.05; if (Math.abs(Math.sin(a - 1.57)) < 0.12 && Math.sin(a) < 0) continue; K.add(loft([[-0.24, 0, 0, 0.06, 0.05, 0.8], [-0.17, 0, 0, 0.13, 0.085, 0.75], [0.17, 0, 0, 0.13, 0.085, 0.75], [0.24, 0, 0, 0.06, 0.05, 0.8]], { seg: 8, sub: 1 }).rotateY(-a + (r() - 0.5) * 0.2).translate(Math.cos(a) * R, 0.1 + row * 0.155, Math.sin(a) * R), F.sand); }
  const X = (y) => 0.72 - (y / 3.85) * 0.22; const C = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (const [a, b] of C) K.add(rod([a * X(0.3), 0.3, b * X(0.3)], [a * X(3.85), 3.85, b * X(3.85)], 0.055, 6), F.rust);
  for (let k = 0; k < 4; k++) { const y0 = 0.4 + k * 0.86, y1 = y0 + 0.86; for (let q = 0; q < 4; q++) { const [a, b] = C[q], [c, d] = C[(q + 1) % 4]; K.add(rod([a * X(y0), y0, b * X(y0)], [c * X(y1), y1, d * X(y1)], 0.024, 5), F.steel); K.add(rod([c * X(y0), y0, d * X(y0)], [a * X(y1), y1, b * X(y1)], 0.024, 5), F.steel); K.add(rod([a * X(y1), y1, b * X(y1)], [c * X(y1), y1, d * X(y1)], 0.03, 5), F.rust); } }
  K.add(rbox(1.05, 0.6, 0.04, 0.01, 0, 2.5, 0.62), F.hazard); for (let i = -1; i < 2; i++) K.add(rbox(0.12, 0.74, 0.045, 0.005, i * 0.34, 2.5, 0.622, 0, 0, 0.6), F.dark);
  K.add(rbox(2.1, 0.1, 2.1, 0.02, 0, 3.88, 0), F.steel); for (let q = 0; q < 4; q++) { const [a, b] = C[q], [c, d] = C[(q + 1) % 4]; K.add(rod([a, 3.9, b], [a, 4.55, b], 0.028, 6), F.hazard); if (q !== 2) for (const y of [4.25, 4.55]) K.add(rod([a, y, b], [c, y, d], 0.022, 6), F.hazard); }
  K.add(turn([[0.6, 3.93], [0.6, 4.02], [0.42, 4.1], [0.36, 4.7], [0.44, 4.78]], 20, 'y'), F.olive); K.add(rbox(0.5, 0.5, 0.35, 0.03, -0.72, 4.18, -0.7), F.oliveD); K.add(tube([[-0.6, 4.1, -0.5], [-0.3, 3.98, -0.4], [-0.2, 4.4, -0.3]], 0.03, 10, 6), F.rubber); K.add(rod([0.95, 3.9, -0.95], [0.95, 6.6, -0.95], 0.016, 5), F.steel);
  grp.add(K.mesh(m));
  const bm = ironMat(); const B = new Mold(); B.add(turn([[0.001, 0.14], [0.09, 0.1], [0.12, 0], [0.09, -0.08], [0.001, -0.08]], 12, 'y'), F.beacon); const beacon = B.mesh(bm); beacon.position.set(0.95, 4.68, 0.95); grp.add(beacon);
  const head = new THREE.Group(); head.position.y = 5.0; const H = new Mold(), muzzles = [];
  H.add(loft([[-0.75, 0, 0, 0.5, 0.26, 0.5], [-0.55, 0, 0, 0.88, 0.38, 0.45], [0.5, 0, 0, 0.88, 0.36, 0.45], [0.68, 0, 0, 0.7, 0.26, 0.5]], { seg: 24, sub: 2 }), F.olive);
  mirror((s) => { H.add(turn([[0.2, -0.86], [0.27, -0.84], [0.27, 1.3], [0.31, 1.32], [0.31, 1.48], [0.24, 1.48], [0.24, 0.6]], 20, 'z').translate(s * 0.5, 0.15, 0), F.oliveD); H.add(turn([[0.001, 1.34], [0.08, 1.24], [0.15, 1.0], [0.16, 0.6]], 14, 'z').translate(s * 0.5, 0.15, 0), F.red); for (const z of [-0.4, 0.3, 0.95]) H.add(turn([[0.275, -0.03], [0.292, -0.02], [0.292, 0.02], [0.275, 0.03]], 18, 'z').translate(s * 0.5, 0.15, z), F.steel); H.add(sheet((u, v) => [s * (0.86 + v * 0.1), -0.4 + u * 1.0, 0.75 - v * 1.3], 4, 4), F.rust);
    const o = new THREE.Object3D(); o.position.set(s * 0.5, 0.15, 1.55); head.add(o); muzzles.push(o); });
  H.add(rbox(0.46, 0.38, 0.5, 0.05, 0, 0.62, -0.15), F.dark); H.add(turn([[0.12, 0.12], [0.14, 0.1], [0.14, 0]], 14, 'z').translate(0, 0.62, 0.08), F.steel); H.add(turn([[0.001, 0.09], [0.09, 0.06], [0.11, 0]], 14, 'z').translate(0, 0.62, 0.09), F.beacon); head.add(H.mesh(m)); grp.add(head);
  return { mesh: grp, head, muzzles, beacon, nextTube: 0, mats: [{ m, hex: 0xffffff }] };
}

export function drone(m) {
  const grp = new THREE.Group(), K = new Mold(), rotors = [];
  K.add(loft([[-0.34, 0, 0, 0.1, 0.05, 0.8], [-0.22, 0, 0.01, 0.2, 0.1, 0.7], [0.18, 0, 0.01, 0.2, 0.1, 0.7], [0.34, 0, -0.01, 0.1, 0.05, 0.8]], { seg: 18, sub: 3 }), F.dark);
  K.add(rbox(0.2, 0.06, 0.26, 0.02, 0, 0.13, -0.02), F.olive); K.add(turn([[0.001, 0.05], [0.05, 0.04], [0.06, 0]], 12, 'z').translate(0, -0.03, 0.34), F.glass); for (const x of [-0.08, 0.08]) K.add(turn([[0.001, 0.1], [0.045, 0.05], [0.045, -0.08], [0.02, -0.11]], 10, 'z').translate(x, -0.15, 0), F.olive);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    K.add(tube([[a * 0.14, 0.03, b * 0.14], [a * 0.3, 0.08, b * 0.3], [a * 0.46, 0.06, b * 0.46]], 0.024, 6, 8), F.steel); K.add(turn([[0.001, 0.09], [0.05, 0.08], [0.055, 0], [0.04, -0.05]], 12, 'y').translate(a * 0.46, 0.06, b * 0.46), F.bare); K.add(tube([[a * 0.4, 0.04, b * 0.4], [a * 0.42, -0.2, b * 0.42]], 0.01, 3, 5), F.steel);
    const R = new Mold(); for (let k = 0; k < 2; k++) R.add(place(rbox(0.27, 0.006, 0.035, 0.002, 0.14, 0, 0, 0.2), 0, 0, 0, 0, k * Math.PI), F.dark); const rot = R.mesh(m); rot.position.set(a * 0.46, 0.16, b * 0.46); grp.add(rot); rotors.push(rot);
  }
  grp.add(K.mesh(m)); return { grp, rotors };
}

export function rocketGeo() { // nose along +Y, origin at the tail
  const K = new Mold(); K.add(turn([[0.05, 0], [0.085, 0.03], [0.085, 0.8], [0.07, 0.95], [0.03, 1.12], [0.001, 1.18]], 14, 'y'), { ...F.white, c: (x, y) => (y > 0.82 ? 0x8f2318 : y > 0.6 && y < 0.66 ? 0xb8861a : 0x9a958a) });
  for (let i = 0; i < 4; i++) K.add(place(rbox(0.012, 0.22, 0.16, 0.004, 0, 0.12, 0.14), 0, 0, 0, 0, i * 1.571), F.steel); return K.mesh(ironMat(1.2));
}

export function barrelGeo() { // centred like the cylinder it replaces
  const K = new Mold(), h = 0.475, p = [[0.001, -h + 0.02], [0.3, -h + 0.02], [0.32, -h], [0.34, -h + 0.015]]; for (const y of [-0.16, 0.16]) p.push([0.335, y - 0.035], [0.355, y], [0.335, y + 0.035]); p.push([0.34, h - 0.015], [0.32, h], [0.3, h - 0.02], [0.001, h - 0.02]);
  K.add(turn(p, 24, 'y'), { ...F.red, c: (x, y) => (Math.abs(y) < 0.13 ? 0xb08a24 : 0x9a2418) }); K.add(turn([[0.04, h - 0.02], [0.04, h], [0.001, h]], 10, 'y').translate(0.18, 0, 0), F.steel);
  for (let i = 0; i < 6; i++) K.add(place(rbox(0.075, 0.25, 0.008, 0.002, 0, 0, 0.341, 0, 0, 0.5), 0, 0, 0, 0, i * 1.047), F.dark); return K.mesh(null).geometry;
}
