import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox } from './mold.js';
import { F, mirror, wheel, ironMat, tanker } from './hardware.js';

// ---------------------------------------------------------------------------
// Convoy — what else still rolls: army trucks, scrap haulers, a missile
// carrier and two things with real armour. Same frame as the tanker: +z is
// forward, wheels on y = 0, near enough nine metres long. Pure geometry.
// ---------------------------------------------------------------------------
const army = { ...F.olive, c: (x, y, z) => { const n = Math.sin(z * 1.5 + x * 1.9) + Math.sin(z * 0.8 - y * 2.6 + 1.1) + Math.sin(x * 2.9 + y * 1.2 + z * 0.5); return n > 0.85 ? 0x6b5b3c : n < -0.95 ? 0x2a2f23 : 0x4b5038; } };
const desert = { ...F.olive, c: (x, y, z) => { const n = Math.sin(z * 1.2 + x * 1.7) + Math.sin(z * 0.7 - y * 2.2 + 2.1); return n > 0.8 ? 0x5b4a33 : 0x85754f; } };
const canvas = fin(0x55543a, 0.96, 0, 0.1), track = fin(0x26231f, 0.7, 0.5, 0.6);
const start = () => { const grp = new THREE.Group(), m = ironMat(0.4); return { grp, m, K: new Mold(), done(K) { grp.add(K.mesh(m)); return { mesh: grp, mats: [{ m, hex: 0xffffff }] }; } }; };
const frame = (K, a, b) => { mirror((s) => K.add(rbox(0.12, 0.24, b - a, 0.03, s * 0.5, 0.78, (a + b) / 2), F.rust)); for (let z = a + 0.3; z < b; z += 1.1) K.add(rbox(1.0, 0.14, 0.12, 0.02, 0, 0.78, z), F.rust); K.add(rbox(2.3, 0.18, 0.16, 0.03, 0, 0.66, a), F.rust); mirror((s) => K.add(rbox(0.2, 0.1, 0.04, 0.01, s * 0.95, 0.84, a - 0.05), F.tail)); };

// bonneted army cab: long nose, split screen, brush guard. z0 = back of cab
function bonnet(K, z0, paint) {
  K.add(loft([[z0 + 2.3, 0, 1.28, 0.6, 0.42, 0.5], [z0 + 2.2, 0, 1.3, 0.72, 0.5, 0.5], [z0 + 1.2, 0, 1.36, 0.82, 0.56, 0.5]], { seg: 28, sub: 3 }), paint);
  K.add(loft([[0.85, 0, z0 + 0.6, 1.08, 0.66, 0.35], [1.8, 0, z0 + 0.6, 1.08, 0.66, 0.35], [2.5, 0, z0 + 0.5, 0.98, 0.52, 0.38], [2.62, 0, z0 + 0.48, 0.85, 0.44, 0.45]], { axis: 'y', seg: 30, sub: 2 }), paint);
  mirror((s) => {
    K.add(rbox(0.78, 0.48, 0.03, 0.02, s * 0.44, 2.14, z0 + 1.15, -0.2), F.glass); K.add(rbox(0.03, 0.44, 0.62, 0.02, s * 1.045, 2.12, z0 + 0.55, 0, 0, s * 0.12), F.glass);
    K.add(sheet((u, v) => { const a = -1.35 + v * 2.7; return [s * (0.66 + u * 0.52), 0.56 + Math.cos(a) * 0.72, z0 + 1.62 + Math.sin(a) * 0.74]; }, 3, 12), paint);
    K.add(turn([[0.001, 0.05], [0.11, 0.03], [0.13, 0]], 16, 'z').translate(s * 0.92, 1.42, z0 + 2.16), F.lamp); K.add(turn([[0.14, 0.05], [0.16, 0.02], [0.16, -0.12]], 16, 'z').translate(s * 0.92, 1.42, z0 + 2.15), F.dark);
    for (const x of [0.3, 0.75]) K.add(rod([s * x, 0.7, z0 + 2.5], [s * x, 1.75, z0 + 2.44], 0.03, 8), F.steel); K.add(rod([s * 1.08, 2.3, z0 + 1.05], [s * 1.36, 2.35, z0 + 1.2], 0.014, 5), F.steel); K.add(rbox(0.05, 0.36, 0.2, 0.015, s * 1.37, 2.15, z0 + 1.2), F.dark); wheel(K, s * 0.95, 0.56, z0 + 1.62, 0.56, 0.32);
  });
  for (let k = 0; k < 7; k++) K.add(rbox(0.035, 0.6, 0.03, 0.01, -0.36 + k * 0.12, 1.3, z0 + 2.31), F.dark); for (const y of [1.0, 1.7]) K.add(rod([-0.8, y, z0 + 2.48], [0.8, y, z0 + 2.48], 0.03, 8), F.steel); K.add(rbox(2.2, 0.26, 0.2, 0.05, 0, 0.72, z0 + 2.42), F.rust);
  K.add(tube([[1.05, 1.0, z0 - 0.02], [1.12, 2.6, z0 - 0.02], [1.12, 3.05, z0 - 0.14]], 0.07, 12, 10), F.bare);
}
const duals = (K, zs, r = 0.54) => { for (const z of zs) mirror((s) => { wheel(K, s * 1.0, r, z, r, 0.28); wheel(K, s * 0.66, r, z, r, 0.28); }); };

function troop() { // canvas tilt over hoops, torn at the back
  const { K, done } = start(); frame(K, -4.0, 3.3); bonnet(K, 1.75, army); duals(K, [-1.6, -2.9]);
  K.add(rbox(2.4, 0.1, 5.4, 0.02, 0, 1.18, -1.3), F.rust); mirror((s) => { K.add(rbox(0.06, 0.72, 5.4, 0.02, s * 1.19, 1.58, -1.3), army); for (let z = -3.7; z < 1.3; z += 0.8) K.add(rbox(0.05, 0.8, 0.08, 0.01, s * 1.23, 1.55, z), F.oliveD); K.add(rbox(0.3, 0.5, 0.7, 0.05, s * 1.0, 0.86, 0.2), F.oliveD); });
  const hoop = (z, o = 0) => Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.45) * (1.17 + o), 1.9 + Math.pow(Math.sin(a), 0.6) * (1.12 + o), z]; });
  for (let z = -3.9; z <= 1.3; z += 1.04) K.add(tube(hoop(z), 0.03, 24, 6), F.steel);
  K.add(sheet((u, v) => { const z = -3.5 + u * 4.85, a = v * Math.PI, sag = Math.abs(Math.sin((z + 3.9) / 1.04 * Math.PI)) * 0.07, tear = u < 0.08 ? Math.sin(v * 23) * 0.16 : 0; return [Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.45) * (1.2 - sag * 0.6), 1.86 + Math.pow(Math.sin(a), 0.6) * (1.17 - sag), z + tear]; }, 40, 28), canvas);
  K.add(rbox(2.36, 0.7, 0.06, 0.02, 0, 1.56, -4.0), army); for (const x of [-0.6, 0.1, 0.65]) K.add(rbox(0.5, 0.45, 0.6, 0.03, x, 1.5, -3.4), F.sand);
  return done(K);
}
function hauler() { // tipper full of somebody's city
  const { K, done } = start(); let q = 11; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647); const p = fin(0x8a5a22, 0.6, 0.15, 0.7); frame(K, -4.0, 3.3); bonnet(K, 1.75, p); duals(K, [-1.6, -2.9], 0.58);
  mirror((s) => { K.add(sheet((u, v) => [s * (1.02 + v * 0.28), 1.12 + v * 1.25, 1.35 - u * 5.2], 14, 4), p); for (let z = -3.6; z < 1.3; z += 0.7) K.add(rod([s * 1.05, 1.1, z], [s * 1.35, 2.4, z], 0.045, 6), F.rust); K.add(rod([s * 1.32, 2.4, 1.4], [s * 1.32, 2.4, -3.9], 0.055, 8), F.rust); });
  K.add(rbox(2.1, 0.1, 5.2, 0.02, 0, 1.12, -1.25), F.rust); K.add(sheet((u, v) => [(u * 2 - 1) * (1.02 + v * 0.28), 1.12 + v * 1.6, 1.38 + v * 0.05], 6, 4), p); K.add(sheet((u, v) => [(u * 2 - 1) * (1.02 + v * 0.26), 1.12 + v * 1.1, -3.85 - v * 0.15], 6, 4), p);
  for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 2.1, z = -3.5 + r() * 4.6, y = 1.7 + r() * 0.85 * (1 - Math.abs(x) * 0.5), k = r(); if (k < 0.4) K.add(rbox(0.3 + r() * 0.5, 0.06 + r() * 0.25, 0.3 + r() * 0.6, 0.02, x, y, z, r() * 3, r() * 3, r()), [F.rust, F.steel, F.red, F.white][r() * 4 | 0]); else if (k < 0.75) K.add(rod([x, y, z], [x + (r() - 0.5) * 1.3, y + r() * 0.9, z + (r() - 0.5) * 1.6], 0.025 + r() * 0.05, 7), r() < 0.5 ? F.rust : F.bare); else K.add(turn([[0.16, -0.1], [0.3, -0.1], [0.32, 0], [0.3, 0.1], [0.16, 0.1]], 16).rotateY(r() * 3).rotateZ(r() * 3).translate(x, y + 0.2, z), F.rubber); }
  return done(K);
}
function carrier() { // one fat missile that never got its orders
  const { K, done } = start(); frame(K, -4.2, 3.9);
  K.add(loft([[0.75, 0, 3.0, 1.18, 0.95, 0.3], [1.6, 0, 2.98, 1.18, 0.97, 0.3], [2.1, 0, 2.86, 1.08, 0.78, 0.33], [2.2, 0, 2.82, 0.95, 0.66, 0.4]], { axis: 'y', seg: 32, sub: 2 }), army);
  mirror((s) => { K.add(rbox(0.86, 0.42, 0.03, 0.02, s * 0.5, 1.84, 3.79, -0.32), F.glass); K.add(turn([[0.001, 0.05], [0.12, 0.03], [0.14, 0]], 16, 'z').translate(s * 0.85, 1.12, 3.98), F.lamp); for (const z of [3.0, 1.6, -1.6, -3.0]) wheel(K, s * 1.0, 0.6, z, 0.6, 0.38); K.add(rbox(0.42, 0.06, 7.6, 0.02, s * 1.0, 1.3, -0.3), army); K.add(rbox(0.4, 0.42, 1.5, 0.05, s * 1.0, 0.98, 0), F.oliveD); for (const z of [0.9, -0.9, -2.7]) K.add(rbox(0.12, 0.5, 0.3, 0.03, s * 0.55, 1.5, z), F.hazard); K.add(rod([s * 0.75, 1.3, -3.9], [s * 0.85, 0.3, -4.1], 0.07, 8), F.steel); });
  K.add(rbox(1.3, 0.14, 6.0, 0.03, 0, 1.32, -1.1), F.steel);
  const R = 0.52, cy = 2.02, shell = { ...F.white, c: (x, y, z) => (z > 2.05 ? 0x8f2318 : z > 1.3 && z < 1.5 ? 0xb8861a : z < -3.1 && z > -3.35 ? 0x26282a : 0x9a968a) };
  K.add(turn([[0.3, -4.35], [0.42, -4.3], [R, -4.1], [R, 1.6], [0.46, 2.15], [0.3, 2.75], [0.1, 3.15], [0.001, 3.22]], 30, 'z').translate(0, cy, 0), shell); K.add(turn([[0.001, -4.0], [0.24, -4.1], [0.34, -4.55]], 20, 'z').translate(0, cy, 0), F.dark);
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785, c = Math.cos(a), n = Math.sin(a); K.add(sheet((u, v) => [c * (R + v * 0.42), cy + n * (R + v * 0.42), -4.2 + u * (1.0 - v * 0.4) + 0], 2, 2), F.steel); }
  for (const z of [0.9, -0.9, -2.7]) K.add(turn([[R + 0.015, -0.05], [R + 0.05, -0.04], [R + 0.05, 0.04], [R + 0.015, 0.05]], 28, 'z').translate(0, cy, z), F.rust);
  return done(K);
}
function apc() { // eight wheels, boat nose, slat cage
  const { K, done } = start();
  K.add(loft([[4.1, 0, 1.38, 0.8, 0.1, 0.3], [3.7, 0, 1.36, 1.05, 0.34, 0.3], [2.4, 0, 1.4, 1.2, 0.64, 0.28], [-3.6, 0, 1.42, 1.2, 0.68, 0.28], [-3.95, 0, 1.4, 1.1, 0.58, 0.3]], { seg: 36, sub: 3 }), army);
  mirror((s) => {
    for (const z of [2.7, 1.2, -1.1, -2.6]) { wheel(K, s * 1.12, 0.6, z, 0.6, 0.36); K.add(sheet((u, v) => { const a = -1.2 + v * 2.4; return [s * (1.0 + u * 0.36), 0.62 + Math.cos(a) * 0.72, z + Math.sin(a) * 0.72]; }, 2, 10), F.oliveD); }
    for (let k = 0; k < 6; k++) K.add(rod([s * 1.46, 1.28 + k * 0.15, 2.3], [s * 1.46, 1.28 + k * 0.15, -3.5], 0.016, 5), F.rust); for (const z of [2.2, 0.3, -1.6, -3.4]) { K.add(rod([s * 1.46, 1.2, z], [s * 1.46, 2.1, z], 0.022, 5), F.rust); K.add(rod([s * 1.16, 1.7, z], [s * 1.46, 1.7, z], 0.02, 5), F.rust); }
    K.add(rbox(0.3, 0.12, 0.03, 0.01, s * 0.5, 1.86, 3.12, -0.7), F.glass); K.add(turn([[0.001, 0.05], [0.09, 0.03], [0.1, 0]], 14, 'z').translate(s * 0.86, 1.62, 3.55), F.lamp); K.add(rbox(0.16, 0.1, 0.04, 0.01, s * 0.95, 1.7, -3.93), F.tail); K.add(rbox(0.5, 0.42, 0.24, 0.04, s * 0.72, 1.5, -4.08), F.oliveD);
    for (let i = 0; i < 3; i++) K.add(turn([[0.001, 0.14], [0.05, 0.14], [0.055, -0.14]], 10, 'y').rotateX(0.7).translate(s * (0.62 + i * 0.13), 2.35, 0.75), F.dark);
  });
  K.add(loft([[2.02, 0, 0.2, 0.86, 0.95, 0.5], [2.4, 0, 0.18, 0.78, 0.82, 0.5], [2.62, 0, 0.08, 0.5, 0.5, 0.6]], { axis: 'y', seg: 28, sub: 2 }), army); K.add(rbox(0.34, 0.3, 0.4, 0.05, 0, 2.33, 1.0), F.oliveD); K.add(rod([0, 2.35, 1.1], [0, 2.42, 3.1], 0.042, 10), F.steel); K.add(turn([[0.04, -0.14], [0.075, -0.12], [0.075, 0.12], [0.04, 0.14]], 12, 'z').translate(0, 2.42, 3.1), F.dark);
  K.add(turn([[0.27, 0], [0.27, 0.07], [0.001, 0.1]], 18, 'y').translate(-0.25, 2.6, 0), F.steel); K.add(rod([0.6, 2.4, -0.5], [0.75, 4.1, -0.9], 0.012, 5), F.steel); K.add(rbox(1.5, 0.3, 0.7, 0.08, 0, 2.2, -2.6), F.sand); K.add(rbox(0.5, 0.36, 0.35, 0.04, 0.7, 2.25, -1.7), F.red); K.add(turn([[0.16, -0.12], [0.34, -0.12], [0.38, 0], [0.34, 0.12], [0.16, 0.12]], 20, 'y').translate(-0.55, 2.18, -1.6), F.rubber);
  return done(K);
}
function tank() { // the real thing, rusting but rolling
  const { K, done } = start(); const mat = desert, W = 1.32;
  K.add(loft([[3.6, 0, 1.0, 0.98, 0.1, 0.3], [3.1, 0, 1.02, 1.0, 0.36, 0.28], [2.2, 0, 1.06, 1.02, 0.5, 0.25], [-3.3, 0, 1.08, 1.02, 0.5, 0.25], [-3.6, 0, 1.08, 1.0, 0.4, 0.3]], { seg: 32, sub: 3 }), mat); K.add(rbox(3.1, 0.1, 6.4, 0.03, 0, 1.44, -0.2), mat);
  mirror((s) => {
    const zs = [2.35, 1.4, 0.45, -0.5, -1.45, -2.4]; for (const z of zs) { wheel(K, s * W, 0.42, z, 0.38, 0.4); }
    wheel(K, s * W, 0.78, 3.15, 0.32, 0.38); wheel(K, s * W, 0.78, -3.15, 0.34, 0.38);
    const path = []; const arc = (z, y, r, a, b) => { for (let i = 0; i <= 7; i++) { const t = a + (b - a) * (i / 7); path.push([z + Math.sin(t) * r, y + Math.cos(t) * r]); } }; arc(3.15, 0.78, 0.38, 0, 2.3); arc(2.35, 0.42, 0.42, 2.5, 3.14); arc(-2.4, 0.42, 0.42, 3.14, 3.8); arc(-3.15, 0.78, 0.4, 4.0, 6.28); path.push(path[0]);
    let run = 0; for (let i = 0; i + 1 < path.length; i++) { const [z0, y0] = path[i], [z1, y1] = path[i + 1], L = Math.hypot(z1 - z0, y1 - y0), a = Math.atan2(y1 - y0, z1 - z0); K.add(rbox(0.46, 0.05, L + 0.03, 0.01, s * W, (y0 + y1) / 2, (z0 + z1) / 2, -a), track); for (; run < L; run += 0.17) { const f = run / L; K.add(rbox(0.5, 0.05, 0.07, 0.01, s * W, y0 + (y1 - y0) * f - Math.cos(a) * 0.0, z0 + (z1 - z0) * f, -a).translate(0, (y0 + y1) / 2 > 0.7 ? 0.025 : -0.0, 0), F.steel); } run -= L; }
    for (let k = 0; k < 5; k++) if (!(s > 0 && k === 3)) K.add(rbox(0.05, 0.52, 1.2, 0.03, s * 1.6, 1.14 - (k === 1 ? 0.05 : 0), 2.4 - k * 1.24, k === 1 ? 0.05 : 0), k % 2 ? F.rust : mat); // side skirts, one long gone
    K.add(turn([[0.001, 0.05], [0.1, 0.03], [0.11, 0]], 14, 'z').translate(s * 0.75, 1.36, 3.28), F.lamp); K.add(rbox(0.18, 0.08, 0.04, 0.01, s * 0.9, 1.3, -3.6), F.tail); K.add(rbox(0.5, 0.34, 1.1, 0.05, s * 1.25, 1.64, -2.2), F.oliveD);
    for (let i = 0; i < 4; i++) K.add(rbox(0.3, 0.14, 0.34, 0.02, s * (0.62 + (i % 2) * 0.32), 1.98 + (i >> 1) * 0.02, 1.2 - (i >> 1) * 0.38, -0.35, s * 0.35), F.olive); // reactive bricks
  });
  K.add(loft([[1.48, 0, 0.1, 1.02, 1.3, 0.55], [1.75, 0, 0.12, 1.12, 1.45, 0.52], [2.1, 0, -0.05, 0.92, 1.15, 0.55], [2.26, 0, -0.15, 0.6, 0.8, 0.6]], { axis: 'y', seg: 34, sub: 3 }), mat); K.add(rbox(0.5, 0.38, 0.4, 0.08, 0, 1.86, 1.42), mat);
  K.add(turn([[0.1, 1.5], [0.1, 3.0], [0.14, 3.05], [0.14, 3.6], [0.095, 3.65], [0.085, 5.1], [0.12, 5.12], [0.12, 5.4], [0.06, 5.4], [0.055, 5.0]], 18, 'z').rotateX(-0.05).translate(0, 1.82, 0), mat);
  K.add(turn([[0.32, 0], [0.32, 0.18], [0.26, 0.22], [0.001, 0.24]], 20, 'y').translate(0.38, 2.2, -0.2), F.oliveD); K.add(rod([0.38, 2.55, -0.1], [0.38, 2.6, 1.05], 0.025, 8), F.dark); K.add(rbox(0.12, 0.16, 0.42, 0.03, 0.38, 2.55, -0.15), F.dark); K.add(rod([-0.6, 2.2, -0.8], [-0.75, 4.0, -1.2], 0.012, 5), F.steel);
  mirror((s) => { K.add(rod([s * 1.0, 1.75, -1.2], [s * 0.95, 1.75, -2.0], 0.02, 5), F.steel); }); for (const y of [1.7, 1.95]) K.add(rod([-0.95, y, -2.0], [0.95, y, -2.0], 0.02, 5), F.steel); K.add(loft([[-0.75, 0, 0, 0.17, 0.17, 1], [0.75, 0, 0, 0.17, 0.17, 1]], { seg: 14, sub: 1 }).rotateY(Math.PI / 2).translate(0, 1.86, -1.76), canvas); K.add(turn([[0.001, 0.5], [0.26, 0.5], [0.28, 0.45], [0.28, -0.45], [0.26, -0.5], [0.001, -0.5]], 16).translate(0, 1.55, -3.75), F.rust);
  return done(K);
}

// hp in pistol rounds, blast scale; armour pays double. zone: half the width,
// tail and nose in metres, measured on the model: what you crash into (hitzone.js)
export const CONVOY = [
  { kind: 'tanker', name: 'TANKER', build: () => tanker(1), hp: 3, blast: 1.5, v: 14, zone: [1.11, -4.2, 4.4] },
  { kind: 'troop', name: 'ARMY TRUCK', build: troop, hp: 4, blast: 1.0, v: 16, zone: [1.23, -4.05, 4.25] },
  { kind: 'apc', name: 'APC', build: apc, hp: 7, blast: 1.15, v: 15, armour: true, zone: [1.46, -4.15, 3.9] },
  { kind: 'hauler', name: 'SCRAP HAULER', build: hauler, hp: 5, blast: 0.95, v: 12, zone: [1.24, -4.05, 4.25] },
  { kind: 'carrier', name: 'MISSILE CARRIER', build: carrier, hp: 4, blast: 1.9, v: 12, zone: [1.2, -4.5, 4.0] },
  { kind: 'tank', name: 'BATTLE TANK', build: tank, hp: 12, blast: 1.3, v: 10, armour: true, zone: [1.6, -4.0, 3.55] },
];
