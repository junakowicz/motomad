import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { grunge, maskMotion } from './materials.js';

// Procedural motorcycle + rider, asset-free but sculpted: lofted bodywork,
// swept pipes and turned metal, all merged into a handful of meshes that share
// one aged material per machine.
//
// Built facing +Z, pivot at the ground contact point. Interface used by
// Game: { group, wheels[front,rear], rider: { group, upper, back, legL, legR,
// shinL, shinR, armR, gunArm, muzzle, pose }, tailOffset, mat }.

const RAKE = 0.425;

function machineMat() {
  return grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    { attr: true, local: true, amt: 0.95, dust: 0.3, scale: 1.1, bump: 0.0012 });
}

const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

function palette(colors) {
  return {
    paint: fin(mix(colors.body, 0x2a2018, 0.14), 0.34, 0.05, 0.36), accent: fin(mix(colors.accent, 0x8a7a62, 0.22), 0.42, 0.05, 0.36),
    alloy: fin(0x9a9ea4, 0.38, 0.95, 0.12), chrome: fin(0xc9ccd0, 0.16, 1, 0.1), steel: fin(0x5a5d62, 0.42, 0.9, 0.3),
    cast: fin(0x3a3c40, 0.55, 0.75, 0.22), gold: fin(0xb8883a, 0.3, 0.95, 0.06), dark: fin(0x17181b, 0.6, 0.1, 0.05),
    carbon: fin(0x101113, 0.34, 0.2, 0), rubber: fin(0x121214, 0.88, 0, 0), seat: fin(0x15140f, 0.82, 0, 0),
    burnt: fin(0x7d5f49, 0.34, 0.95, 0.35), glass: fin(0x0b1016, 0.08, 0.4, 0),
    tail: fin(0xff2014, 0.4, 0, 0, 5), lamp: fin(0xfff0cf, 0.3, 0, 0, 3.2),
  };
}

// racing number on a scuffed roundel, cut out of transparency
function numberMat(number, dark = false) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = dark ? '#1b1b1d' : '#ddd8cc'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
  g.fillStyle = dark ? '#e6dfcf' : '#151517'; g.font = 'bold 74px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(number), 64, 70);
  g.globalCompositeOperation = 'destination-out'; let s = number * 97 + 13; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) { g.beginPath(); g.ellipse(r() * 128, r() * 128, 1 + r() * 5, 0.6 + r() * 1.6, r() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, color: 0xb4aea2, alphaTest: 0.5, roughness: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
}
function decal(grp, mat, w, x, y, z, rx, ry, rz = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.receiveShadow = true; grp.add(m); return m;
}

// ---- wheels ----------------------------------------------------------------
function makeWheel(mat, M, { r = 0.32, w = 0.12, kind = 'sport', discs = 2, rim = M.dark, tape = null }) {
  const K = new Mold();
  const rr = r - (kind === 'cross' ? 0.075 : 0.07), h = w / 2;
  // carcass: beads, bulging sidewalls and a properly round crown
  const crown = [];
  for (let i = 0; i <= 8; i++) { const a = -1.12 + (2.24 * i) / 8; crown.push([r - 0.05 + 0.05 * Math.cos(a), h * Math.sin(a) / Math.sin(1.12)]); }
  const tyre = turn([[rr, -h * 0.7], [rr + 0.012, -h * 0.9], ...crown, [rr + 0.012, h * 0.9], [rr, h * 0.7]], 48);
  // worn slick strip down the middle, scrubbed blue-grey shoulders
  K.add(tyre, { ...M.rubber, c: (x) => (Math.abs(x) < h * 0.4 ? 0x1c1b1a : Math.abs(x) < h * 0.85 ? 0x111113 : 0x18181a) });
  if (kind === 'cross') {
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2, off = i % 2 ? 0.25 : -0.25;
      for (const [x, t] of [[off * w, 0.0], [h * 0.82, 0.35], [-h * 0.82, -0.35]]) {
        const g = new THREE.BoxGeometry(w * 0.27, 0.03, 0.034); place(g, x, r - Math.abs(t) * 0.05 + 0.004, 0, 0, 0, -t); K.add(place(g, 0, 0, 0, a), M.rubber);
      }
    }
  } else {
    for (let i = 0; i < 22; i++) for (const s of [1, -1]) { // tread cuts
      const g = new THREE.BoxGeometry(h * 0.8, 0.004, 0.009); place(g, s * h * 0.45, r - 0.0065, 0, 0, s * 0.75, -s * 0.42); K.add(place(g, 0, 0, 0, ((i + (s > 0 ? 0.5 : 0)) / 22) * Math.PI * 2), fin(0x050505, 1));
    }
  }
  // rim: drop centre with rolled lips
  K.add(turn([[rr + 0.012, -h * 0.74], [rr + 0.006, -h * 0.8], [rr - 0.008, -h * 0.74], [rr - 0.014, -h * 0.6], [rr - 0.034, -h * 0.3], [rr - 0.034, h * 0.3], [rr - 0.014, h * 0.6], [rr - 0.008, h * 0.74], [rr + 0.006, h * 0.8], [rr + 0.012, h * 0.74]], 44), rim);
  if (tape) for (const s of [1, -1]) K.add(turn([[rr + 0.002, s * h * 0.815], [rr - 0.009, s * h * 0.76]], 44), tape);
  if (kind === 'cross') {
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? 0.42 : -0.42);
      K.add(rod([s * 0.035, Math.cos(b) * 0.04, Math.sin(b) * 0.04], [0, Math.cos(a) * (rr - 0.03), Math.sin(a) * (rr - 0.03)], 0.0028, 4), M.steel);
    }
    K.add(turn([[0.012, -0.07], [0.028, -0.066], [0.044, -0.045], [0.026, -0.03], [0.026, 0.03], [0.044, 0.045], [0.028, 0.066], [0.012, 0.07]], 16), M.alloy);
  } else {
    for (let i = 0; i < 5; i++) for (const d of [-0.13, 0.13]) { // split five-spoke
      const g = loft([[0.03, 0, 0, 0.02, 0.017, 0.7], [0.1, 0, 0, 0.012, 0.011, 0.7], [rr - 0.02, 0, 0, 0.015, 0.012, 0.7]], { axis: 'y', seg: 8, sub: 1 });
      place(g, 0, 0, 0, d * 0.9); K.add(place(g, 0, 0, d * 0.06, (i / 5) * Math.PI * 2), rim);
    }
    K.add(turn([[0.014, -0.08], [0.03, -0.078], [0.036, -0.05], [0.05, -0.03], [0.05, 0.03], [0.036, 0.05], [0.03, 0.078], [0.014, 0.08]], 18), M.cast);
  }
  if (discs) for (const s of discs === 2 ? [1, -1] : [1]) {
    const x = s * (discs === 2 ? 0.066 : 0.06), R = discs === 2 ? 0.15 : 0.11;
    K.add(turn([[R * 0.68, x - 0.0025], [R, x - 0.0025], [R, x + 0.0025], [R * 0.68, x + 0.0025], [R * 0.68, x - 0.0025]], 36), { ...M.chrome, r: 0.3, c: (a, y, z) => (Math.sin(Math.atan2(y, z) * 18) > 0.4 ? 0x8d8f92 : 0xc0c2c4) });
    for (let i = 0; i < 6; i++) K.add(place(new THREE.BoxGeometry(0.005, R * 0.75, 0.016), x, 0, 0, (i / 6) * Math.PI), M.gold);
  }
  const m = K.mesh(mat), g = new THREE.Group(); g.add(m); return g;
}

// tyre-hugging mudguard: a curved sheet around the axle
function guard(cy, cz, r, w, a0, a1, drop = 0.05) {
  return sheet((u, v) => { // u across, v around (0 = up, + = forward)
    const a = a0 + (a1 - a0) * v, s = u * 2 - 1, end = Math.min(1, Math.min(v, 1 - v) * 6 + 0.45), R = r - Math.pow(Math.abs(s), 2.6) * drop;
    return [s * w * end, cy + Math.cos(a) * R, cz + Math.sin(a) * R];
  }, 10, 16);
}

function forks(K, M, { usd = true, top = 0.98, x = 0.1, ay = 0.32, az = 0.72, tubeF, slideF }) {
  const dir = (y) => az - (y - ay) * Math.tan(RAKE);
  for (const s of [1, -1]) {
    K.add(rod([s * x, 0.6, dir(0.6)], [s * x, top, dir(top)], usd ? 0.029 : 0.023, 14), tubeF);
    K.add(rod([s * x, ay + 0.02, dir(ay + 0.02)], [s * x, 0.64, dir(0.64)], usd ? 0.021 : 0.03, 14), slideF);
    K.add(turn([[0.03, -0.012], [0.034, -0.008], [0.034, 0.008], [0.03, 0.012]], 14, 'y').rotateX(-RAKE).translate(s * x, 0.6, dir(0.6)), M.dark);
    K.add(rbox(0.045, 0.1, 0.06, 0.014, s * x, ay + 0.025, dir(ay + 0.025), -RAKE), M.cast); // axle foot
    K.add(turn([[0.001, -0.012], [0.016, -0.012], [0.016, 0.012], [0.001, 0.012]], 10).translate(s * (x + 0.03), ay, az), M.steel);
  }
  for (const y of [top - 0.02, top - 0.15]) { K.add(rbox(x * 2 + 0.07, 0.03, 0.075, 0.012, 0, y, dir(y) - 0.012, -RAKE), M.cast); }
  K.add(rod([-x, ay, az], [x, ay, az], 0.012), M.steel);
}

function caliper(K, M, x, y, z, a, f) { K.add(rbox(0.04, 0.095, 0.05, 0.012, x, y, z, a), f); K.add(rbox(0.05, 0.07, 0.022, 0.006, x, y, z, a), M.dark); }

function lump(K, M, { z = 0.05, y = 0.44, tilt = 0.32, head = 0.3 }) { // the engine: cases, finned barrel, covers
  K.add(loft([[-0.25, 0, y - 0.09, 0.1, 0.075, 0.6], [-0.2, 0, y - 0.08, 0.125, 0.1, 0.6], [0.06, 0, y - 0.1, 0.13, 0.1, 0.6], [0.13, 0, y - 0.09, 0.1, 0.08, 0.6]], { seg: 20, sub: 2 }), M.cast);
  for (let i = 0; i < 7; i++) { const t = 0.02 + i * 0.026; K.add(rbox(0.25 - (i % 2) * 0.012, 0.012, 0.2, 0.004, 0, y + t * Math.cos(tilt), z + 0.02 + t * Math.sin(tilt), tilt), i > 4 ? M.alloy : M.cast); }
  K.add(rbox(0.24, 0.17, 0.165, 0.012, 0, y + 0.08, z + 0.045, tilt), M.cast);
  K.add(rbox(0.26, 0.055, 0.19, 0.02, 0, y + 0.21 * Math.cos(tilt), z + 0.02 + 0.21 * Math.sin(tilt), tilt), M.steel);
  // side covers: clutch one way, alternator the other, with bolts
  for (const [s, zz, R] of [[1, -0.12, 0.085], [-1, -0.05, 0.075], [1, 0.03, 0.05]]) {
    K.add(turn([[R, 0], [R, 0.022], [R * 0.86, 0.036], [R * 0.4, 0.04], [0.001, 0.036]].map(([a, b]) => [a, s * b]), 22).translate(s * 0.122, y - 0.08, zz), M.alloy);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; K.add(turn([[0.007, 0], [0.007, s * 0.03], [0.001, s * 0.031]], 6).translate(s * 0.122, y - 0.08 + Math.cos(a) * R * 0.93, zz + Math.sin(a) * R * 0.93), M.steel); }
  }
}

function drive(K, M, { py = 0.42, pz = -0.2, ay = 0.32, az = -0.68, x = 0.085, f }) { // swingarm, sprocket, chain, shock
  for (const s of [1, -1]) {
    K.add(loft([[pz, s * (x + 0.005), py, 0.022, 0.045, 0.6], [pz - 0.18, s * (x + 0.03), py - 0.015, 0.02, 0.048, 0.6], [az + 0.08, s * (x + 0.035), ay + 0.01, 0.017, 0.034, 0.6], [az - 0.07, s * (x + 0.035), ay, 0.015, 0.03, 0.6]], { seg: 12, sub: 3 }), f);
    K.add(turn([[0.001, 0], [0.018, 0], [0.018, s * 0.016], [0.001, s * 0.018]], 8).translate(s * (x + 0.05), ay, az), M.steel);
  }
  K.add(rbox(x * 2, 0.07, 0.07, 0.02, 0, py - 0.01, pz - 0.06), f);
  const cx = -(x + 0.012), R = 0.095, q = 0.035;
  K.add(turn([[R * 0.6, cx - 0.003], [R, cx - 0.003], [R, cx + 0.003], [R * 0.6, cx + 0.003]], 30).translate(0, ay, az), M.steel);
  K.add(tube([[cx, ay + R, az], [cx, py - 0.05 + q, pz + 0.06], [cx, py - 0.05, pz + 0.06 + q], [cx, py - 0.05 - q, pz + 0.05], [cx, ay - R, az], [cx, ay, az - R], [cx, ay + R, az]], 0.0075, 60, 5), fin(0x3a2c20, 0.6, 0.7, 0.5));
  const sx = 0, a = [sx, 0.72, -0.3], b = [sx, 0.42, -0.31]; K.add(rod(a, b, 0.02, 10), M.dark);
  K.add(tube(Array.from({ length: 41 }, (_, i) => { const t = i / 40, w = t * 6 * 6.283; return [Math.cos(w) * 0.036, 0.69 - t * 0.2, -0.302 + Math.sin(w) * 0.036]; }), 0.0065, 120, 5), fin(0xb02a18, 0.45, 0.2, 0.15));
}

const cable = (K, M, pts, r = 0.0055) => K.add(tube(pts, r, 14, 5), M.rubber);

// ---- superbike -------------------------------------------------------------
function buildSportBody(grp, mat, M, number) {
  const K = new Mold(), P = M.paint, A = M.accent;
  const two = (cut) => ({ ...P, c: (x, y, z) => (cut(x, y, z) ? A.c : P.c) });
  forks(K, M, { top: 1.0, tubeF: M.gold, slideF: M.chrome });
  caliper(K, M, 0.078, 0.33, 0.585, 0.5, M.gold); caliper(K, M, -0.078, 0.33, 0.585, 0.5, M.gold);
  K.add(guard(0.32, 0.72, 0.352, 0.076, -0.95, 0.75), P);
  for (const s of [1, -1]) K.add(rod([s * 0.072, 0.6, 0.6], [s * 0.1, 0.5, 0.64], 0.007, 6), M.dark);

  // nose cone with paired lamps and an intake mouth
  const nose = loft([[0.95, 0, 0.8, 0.02, 0.012, 0.9], [0.925, 0, 0.805, 0.075, 0.04, 0.85], [0.86, 0, 0.82, 0.125, 0.075, 0.8], [0.74, 0, 0.845, 0.168, 0.108, 0.78], [0.58, 0, 0.86, 0.192, 0.125, 0.78], [0.44, 0, 0.855, 0.2, 0.13, 0.8]], { seg: 28, sub: 4 });
  K.add(nose, two((x, y, z) => Math.abs(x) < 0.035 && y > 0.82));
  for (const s of [1, -1]) {
    K.add(loft([[0, 0, 0, 0.044, 0.02, 0.8], [0.02, 0, 0, 0.036, 0.013, 0.8]], { seg: 14, sub: 1 }).rotateY(s * 0.62).rotateX(-0.25).translate(s * 0.083, 0.838, 0.875), M.lamp);
    K.add(loft([[0, 0, 0, 0.055, 0.03, 0.8], [0.012, 0, 0, 0.05, 0.025, 0.8]], { seg: 14, sub: 1 }).rotateY(s * 0.62).rotateX(-0.25).translate(s * 0.081, 0.838, 0.868), M.dark);
  }
  K.add(rbox(0.085, 0.032, 0.05, 0.012, 0, 0.788, 0.915), M.dark);
  // bubble screen: smoked, wrapping the dash
  K.add(sheet((u, v) => { const s = u * 2 - 1, z = 0.74 - v * 0.33, w = 0.105 + v * 0.05; return [Math.sin(s * 1.35) * w, 0.93 + v * 0.17 - (1 - Math.cos(s * 1.35)) * (0.07 + v * 0.07), z - (1 - Math.cos(s * 1.35)) * 0.1]; }, 14, 8), M.glass);
  K.add(rbox(0.13, 0.06, 0.035, 0.012, 0, 0.985, 0.47, -0.5), M.dark); K.add(rbox(0.1, 0.04, 0.004, 0.001, 0, 0.999, 0.452, -0.5), fin(0x9fd6c0, 0.3, 0, 0, 0.5));

  // side panels: one draped sheet a side, waisted, vented, with a scarred lower lip
  const panel = (s, u, v) => {
    const y = 0.93 - v * 0.63, lead = 0.62 - v * 0.34 + Math.sin(v * 3.1) * 0.05, trail = 0.18 - v * 0.24 - Math.sin(v * 3.14) * 0.1, z = lead + (trail - lead) * u;
    const bulge = 0.19 + 0.028 * Math.sin(v * 2.6 + 0.4) - 0.075 * Math.pow(v, 3.5) - 0.014 * Math.cos(u * 3.14) - (v > 0.38 && v < 0.6 ? 0.016 * Math.sin((v - 0.38) / 0.22 * Math.PI) : 0);
    return [s * bulge, y, z];
  };
  const side = (s) => sheet((u, v) => panel(s, u, v), 18, 24);
  // livery flash: its own skin a hair above the panel, so the edge stays crisp
  const flash = (s, d0, d1) => sheet((u, w) => {
    const d = d0 + (d1 - d0) * w; let v = 0.6; const uu = 0.012 + u * 0.976;
    for (let i = 0; i < 12; i++) { const lead = 0.62 - v * 0.34 + Math.sin(v * 3.1) * 0.05, trail = 0.18 - v * 0.24 - Math.sin(v * 3.14) * 0.1, z = lead + (trail - lead) * uu; v += ((0.93 - (0.52 + (z - 0.2) * 0.7 + d)) / 0.63 - v) * 0.6; }
    const p = panel(s, uu, Math.min(0.99, Math.max(0.01, v))); p[0] += s * 0.0022; return p;
  }, 24, 5);
  for (const s of [1, -1]) {
    K.add(side(s), P); K.add(flash(s, 0, 0.06), A); K.add(flash(s, 0.072, 0.084), A);
    for (let i = 0; i < 3; i++) K.add(rbox(0.012, 0.016, 0.13, 0.005, s * 0.196, 0.66 - i * 0.038, 0.24 - i * 0.012, -0.35), M.dark);
    for (const [y, z] of [[0.86, 0.5], [0.8, 0.22], [0.5, 0.3], [0.38, 0.1]]) K.add(turn([[0.001, 0], [0.008, 0], [0.008, 0.006], [0.001, 0.007]].map(([a, b]) => [a, b * s]), 8).translate(s * 0.202, y, z), M.steel);
  }
  // belly pan
  K.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.35, w = 0.135 * (1 - 0.3 * v); return [Math.sin(a) * w, 0.3 - Math.cos(a) * 0.115 + v * 0.03, 0.3 - v * 0.52]; }, 16, 8), P);

  // twin-spar frame + subframe
  for (const s of [1, -1]) {
    K.add(loft([[0.4, s * 0.045, 0.88, 0.022, 0.05, 0.6], [0.26, s * 0.125, 0.83, 0.02, 0.052, 0.6], [0.0, s * 0.142, 0.68, 0.019, 0.05, 0.6], [-0.2, s * 0.115, 0.44, 0.02, 0.07, 0.6]], { seg: 12, sub: 4 }), M.alloy);
    K.add(tube([[s * 0.11, 0.7, -0.12], [s * 0.1, 0.8, -0.45], [s * 0.05, 0.93, -0.82]], 0.013, 12, 8), M.steel);
    K.add(tube([[s * 0.11, 0.5, -0.22], [s * 0.1, 0.72, -0.5]], 0.011, 6, 8), M.steel);
  }
  lump(K, M, { y: 0.45 });
  K.add(rbox(0.27, 0.24, 0.035, 0.008, 0, 0.56, 0.36, -0.28), M.dark);
  for (let i = 0; i < 9; i++) K.add(rbox(0.25, 0.006, 0.01, 0.002, 0, 0.47 + i * 0.022, 0.352 + i * 0.0064 + 0.021, -0.28), M.steel);
  drive(K, M, { f: M.alloy });

  // tank: long shoulders, knee cut-outs, filler cap
  K.add(loft([[0.36, 0, 0.9, 0.08, 0.05, 0.8], [0.3, 0, 0.915, 0.135, 0.085, 0.8], [0.18, 0, 0.92, 0.165, 0.105, 0.78], [0.04, 0, 0.9, 0.15, 0.105, 0.8], [-0.1, 0, 0.87, 0.105, 0.085, 0.85], [-0.19, 0, 0.845, 0.085, 0.05, 0.9]], { seg: 28, sub: 4 }), two((x, y, z) => Math.abs(x) > 0.05 && Math.abs(x) < 0.085 && y > 0.93));
  K.add(turn([[0.045, 0], [0.045, 0.008], [0.03, 0.012], [0.001, 0.012]], 20, 'y').rotateX(0.06).translate(0, 1.02, 0.17), M.steel);
  // seat + kicked-up tail, taped and patched
  K.add(loft([[-0.12, 0, 0.8, 0.08, 0.03, 0.8], [-0.2, 0, 0.8, 0.115, 0.036, 0.8], [-0.42, 0, 0.812, 0.135, 0.04, 0.75], [-0.55, 0, 0.85, 0.115, 0.05, 0.8]], { seg: 20, sub: 3 }), M.seat);
  K.add(loft([[-0.38, 0, 0.8, 0.14, 0.035, 0.75], [-0.52, 0, 0.845, 0.145, 0.055, 0.72], [-0.7, 0, 0.92, 0.115, 0.05, 0.72], [-0.86, 0, 0.965, 0.07, 0.032, 0.75], [-0.92, 0, 0.975, 0.05, 0.018, 0.8]], { seg: 22, sub: 4 }), two((x, y, z) => z < -0.6 && z > -0.68));
  K.add(rbox(0.095, 0.022, 0.012, 0.005, 0, 0.962, -0.918, 0.2), M.tail);
  // plate hanger, bent, one indicator missing
  K.add(tube([[0, 0.9, -0.82], [0.004, 0.8, -0.94], [0.012, 0.7, -0.98]], 0.008, 8, 6), M.dark);
  K.add(rbox(0.15, 0.1, 0.005, 0.002, 0.014, 0.7, -0.99, 0.25, 0, 0.1), fin(0x8d8a7a, 0.6, 0.4, 0.5));
  K.add(rbox(0.06, 0.018, 0.026, 0.008, 0.07, 0.79, -0.935), fin(0xb55a10, 0.4, 0, 0, 0.4));
  K.add(guard(0.32, -0.68, 0.36, 0.1, -0.35, 0.95, 0.04), M.carbon);

  // 4-2-1 system: headers dive ahead of the engine, sweep under, can kicks up
  for (const x of [-0.075, -0.025, 0.025, 0.075]) K.add(tube([[x, 0.63, 0.17], [x, 0.57, 0.27], [x * 0.95, 0.4, 0.27], [x * 0.6, 0.27, 0.17], [x * 0.3, 0.24, 0.0]], 0.0165, 18, 8), M.burnt);
  K.add(tube([[0, 0.24, 0.02], [0.04, 0.235, -0.14], [0.12, 0.29, -0.3], [0.165, 0.4, -0.42]], 0.027, 16, 10), M.burnt);
  K.add(loft([[-0.36, 0, 0, 0.03, 0.03, 1], [-0.4, 0, 0, 0.05, 0.058, 0.85], [-0.7, 0, 0, 0.052, 0.06, 0.85], [-0.74, 0, 0, 0.04, 0.046, 0.9]], { seg: 18, sub: 2 }).rotateX(0.42).translate(0.172, 0.21, -0.025), M.carbon);
  K.add(turn([[0.03, -0.02], [0.034, 0], [0.026, 0.012], [0.024, -0.02]], 16, 'z').rotateX(0.42).translate(0.172, 0.522, -0.71), M.burnt);
  K.add(rbox(0.008, 0.09, 0.03, 0.003, 0.14, 0.52, -0.52), M.steel);

  // clip-ons, levers, lines, rearsets
  for (const s of [1, -1]) {
    K.add(rod([s * 0.1, 0.965, 0.445], [s * 0.3, 0.99, 0.4], 0.0115, 8), M.dark); K.add(rod([s * 0.2, 0.978, 0.422], [s * 0.31, 0.992, 0.398], 0.0175, 10), M.rubber);
    K.add(tube([[s * 0.17, 0.98, 0.45], [s * 0.22, 0.985, 0.475], [s * 0.3, 0.985, 0.46]], 0.0055, 8, 6), M.alloy);
    K.add(rbox(0.09, 0.012, 0.03, 0.004, s * 0.215, 0.39, -0.18), M.alloy); K.add(rbox(0.01, 0.16, 0.05, 0.004, s * 0.16, 0.45, -0.2, 0.4), M.cast);
    cable(K, M, [[s * 0.17, 0.98, 0.45], [s * 0.15, 0.9, 0.56], [s * 0.1, 0.7, 0.57], [s * 0.085, 0.4, 0.6]]);
  }
  K.add(turn([[0.018, 0], [0.02, 0.035], [0.001, 0.037]], 10, 'y').translate(-0.15, 1.0, 0.45), M.gold);
  grp.add(K.mesh(mat));
  const nm = numberMat(number);
  decal(grp, nm, 0.15, 0.2, 0.44, 0.2, 0, Math.PI / 2); decal(grp, nm, 0.15, -0.2, 0.44, 0.2, 0, -Math.PI / 2);
  decal(grp, nm, 0.105, 0, 0.99, -0.72, -Math.PI / 2 - 0.36, 0, Math.PI);
}

// ---- motocrosser -----------------------------------------------------------
function buildCrossBody(grp, mat, M, number) {
  const K = new Mold(), P = M.paint, A = M.accent;
  forks(K, M, { top: 1.08, tubeF: M.gold, slideF: M.chrome });
  caliper(K, M, 0.075, 0.34, 0.6, 0.5, M.cast);
  for (const s of [1, -1]) K.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.2, y = 0.36 + v * 0.26, z = 0.72 - (y - 0.32) * 0.4523; return [s * (0.1 + Math.cos(a) * 0.036), y, z + Math.sin(a) * 0.045 + 0.014]; }, 8, 6), A);
  // beak fender
  K.add(sheet((u, v) => { const s = u * 2 - 1, w = 0.05 + 0.055 * Math.sin(Math.min(1, v * 1.25) * 2.6), z = 1.08 - v * 0.68; return [s * w, 0.765 + Math.sin(v * 2.7) * 0.05 - Math.pow(Math.abs(s), 2.4) * 0.035 - (1 - v) * 0.03, z]; }, 10, 16), P);
  // number plate with lamp zip-tied on
  K.add(sheet((u, v) => { const s = u * 2 - 1, w = 0.1 - Math.abs(v - 0.4) * 0.05; return [s * w, 1.1 - v * 0.25, 0.545 + v * 0.105 - s * s * 0.03]; }, 8, 8), fin(0xd8d2c2, 0.45, 0, 0.15));
  K.add(turn([[0.001, 0.02], [0.04, 0.015], [0.045, 0], [0.045, -0.05], [0.02, -0.075]], 18, 'z').translate(0, 0.865, 0.68), M.dark); K.add(turn([[0.001, 0.024], [0.037, 0.018]], 18, 'z').translate(0, 0.865, 0.682), M.lamp);
  // cradle frame
  for (const s of [1, -1]) {
    K.add(tube([[s * 0.03, 0.9, 0.42], [s * 0.1, 0.78, 0.2], [s * 0.115, 0.68, -0.08], [s * 0.11, 0.45, -0.2]], 0.021, 16, 10), M.steel);
    K.add(tube([[s * 0.02, 0.84, 0.42], [s * 0.08, 0.5, 0.29], [s * 0.1, 0.26, 0.18], [s * 0.1, 0.25, -0.12], [s * 0.11, 0.43, -0.21]], 0.016, 20, 8), M.steel);
    K.add(tube([[s * 0.1, 0.72, -0.1], [s * 0.09, 0.84, -0.45], [s * 0.05, 0.88, -0.72]], 0.012, 10, 8), M.steel); K.add(tube([[s * 0.11, 0.5, -0.2], [s * 0.09, 0.8, -0.5]], 0.01, 6, 6), M.steel);
    // radiator + shroud
    K.add(rbox(0.05, 0.22, 0.12, 0.008, s * 0.115, 0.7, 0.26, -0.2), M.dark); for (let i = 0; i < 6; i++) K.add(rbox(0.052, 0.007, 0.115, 0.002, s * 0.116, 0.62 + i * 0.032, 0.276 - i * 0.0064, -0.2), M.steel);
    K.add(sheet((u, v) => { const lead = 0.43 - v * 0.22, trail = -0.06 + v * 0.18, z = lead + (trail - lead) * u, y = 0.93 - v * 0.4 - u * 0.02; return [s * (0.145 + 0.04 * Math.sin((1 - u) * 2.2) * (1 - v * 0.55)), y, z]; }, 14, 12), P);
    for (const [o, w] of [[0.34, 0.2], [0.6, 0.07]]) K.add(sheet((u, v) => { v = 0.05 + v * 0.9; const q = Math.min(0.97, Math.max(0.03, o + u * w - v * 0.22 + 0.08)), lead = 0.43 - v * 0.22, trail = -0.06 + v * 0.18, z = lead + (trail - lead) * q, y = 0.93 - v * 0.4 - q * 0.02; return [s * (0.1475 + 0.04 * Math.sin((1 - q) * 2.2) * (1 - v * 0.55)), y, z]; }, 4, 14), A);
    // side plate
    K.add(sheet((u, v) => { const z = -0.28 - u * 0.34 - v * 0.02, y = 0.86 - v * (0.27 - u * 0.12) + u * 0.02; return [s * (0.12 + 0.018 * Math.sin(u * 3.1)), y, z]; }, 10, 8), fin(0xd2ccbc, 0.5, 0, 0.15));
    K.add(rbox(0.1, 0.014, 0.045, 0.004, s * 0.22, 0.375, -0.08), M.steel); for (let i = 0; i < 4; i++) K.add(rbox(0.008, 0.012, 0.045, 0.002, s * (0.18 + i * 0.025), 0.386, -0.08), M.steel);
  }
  // tank + bench + rear fender
  K.add(loft([[0.33, 0, 0.88, 0.06, 0.04, 0.85], [0.24, 0, 0.9, 0.12, 0.075, 0.8], [0.08, 0, 0.88, 0.125, 0.075, 0.8], [-0.04, 0, 0.86, 0.09, 0.05, 0.85]], { seg: 22, sub: 4 }), P);
  K.add(turn([[0.034, 0], [0.036, 0.02], [0.03, 0.026], [0.001, 0.026]], 14, 'y').translate(0, 0.972, 0.16), M.dark);
  K.add(loft([[0.12, 0, 0.925, 0.05, 0.02, 0.8], [0.0, 0, 0.9, 0.09, 0.05, 0.75], [-0.3, 0, 0.87, 0.115, 0.05, 0.72], [-0.6, 0, 0.9, 0.11, 0.045, 0.72], [-0.72, 0, 0.92, 0.09, 0.025, 0.8]], { seg: 20, sub: 4 }), M.seat);
  for (const z of [-0.18, -0.38, -0.56]) K.add(loft([[z, 0, 0.885, 0.116, 0.052, 0.72], [z - 0.045, 0, 0.885, 0.116, 0.052, 0.72]], { seg: 20, sub: 1 }), fin(0x55534e, 0.7)); // duct tape
  K.add(sheet((u, v) => { const s = u * 2 - 1, w = 0.115 - v * 0.03; return [s * w, 0.9 + v * 0.12 - Math.pow(v, 3) * 0.02 - Math.pow(Math.abs(s), 2.5) * 0.045, -0.6 - v * 0.44]; }, 10, 10), P);
  K.add(rbox(0.07, 0.022, 0.014, 0.005, 0, 0.965, -0.96, 0.2), M.tail);
  lump(K, M, { y: 0.44, z: 0.02, tilt: 0.12 });
  K.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.1; return [Math.sin(a) * 0.14, 0.275 - Math.cos(a) * 0.05 + Math.pow(1 - v, 3) * 0.12, 0.25 - v * 0.4]; }, 10, 8), M.alloy); // skid plate
  drive(K, M, { f: M.alloy, x: 0.08 });
  // two-stroke expansion chamber: the fat snaking belly is the whole point
  K.add(tube([[0.03, 0.6, 0.12], [0.06, 0.54, 0.26], [0.13, 0.4, 0.3], [0.165, 0.42, 0.14], [0.155, 0.58, 0.0], [0.145, 0.68, -0.18], [0.14, 0.72, -0.34]], (t) => 0.02 + 0.045 * Math.pow(Math.sin(Math.min(1, t * 1.12) * Math.PI), 1.5), 44, 14), M.burnt);
  K.add(loft([[-0.32, 0, 0, 0.018, 0.018, 1], [-0.35, 0, 0, 0.036, 0.042, 0.85], [-0.58, 0, 0, 0.036, 0.042, 0.85], [-0.61, 0, 0, 0.016, 0.016, 1]], { seg: 16, sub: 2 }).rotateX(0.14).translate(0.142, 0.68, -0.02), M.alloy);
  // tall bars, crossbrace pad, wrapped handguards
  K.add(tube([[-0.36, 1.05, 0.36], [-0.22, 1.07, 0.4], [-0.09, 1.07, 0.42], [0, 1.065, 0.42], [0.09, 1.07, 0.42], [0.22, 1.07, 0.4], [0.36, 1.05, 0.36]], 0.0125, 24, 8), M.dark);
  K.add(rod([-0.14, 1.12, 0.415], [0.14, 1.12, 0.415], 0.024, 10), A);
  for (const s of [1, -1]) {
    K.add(rod([s * 0.1, 1.07, 0.42], [s * 0.14, 1.12, 0.415], 0.009, 6), M.dark); K.add(rod([s * 0.25, 1.067, 0.39], [s * 0.37, 1.049, 0.357], 0.018, 10), M.rubber);
    K.add(sheet((u, v) => { const a = u * 2.2 - 0.4; return [s * (0.37 - Math.sin(u * 1.5) * 0.17), 1.115 - v * 0.12, 0.37 + Math.sin(u * 2.4) * 0.085]; }, 10, 4), P);
    cable(K, M, [[s * 0.2, 1.07, 0.43], [s * 0.15, 1.0, 0.56], [s * 0.11, 0.8, 0.55], [s * 0.09, 0.42, 0.62]]);
  }
  grp.add(K.mesh(mat));
  const nm = numberMat(number, true);
  decal(grp, nm, 0.15, 0, 1.0, 0.594, -0.4, 0); decal(grp, nm, 0.15, 0.142, 0.77, -0.42, 0, Math.PI / 2); decal(grp, nm, 0.15, -0.142, 0.77, -0.42, 0, -Math.PI / 2);
}

// ---- Kaneda-class prototype --------------------------------------------------
function buildAkiraBody(grp, mat, M, number) {
  const K = new Mold(), P = M.paint, A = M.accent;
  // great sloping cowl flowing from the wheel up to the bars
  K.add(loft([[1.2, 0, 0.36, 0.05, 0.03, 0.8], [1.14, 0, 0.4, 0.15, 0.08, 0.72], [1.0, 0, 0.48, 0.2, 0.13, 0.68], [0.8, 0, 0.57, 0.235, 0.15, 0.66], [0.6, 0, 0.64, 0.255, 0.145, 0.66], [0.4, 0, 0.67, 0.25, 0.11, 0.7], [0.28, 0, 0.66, 0.22, 0.07, 0.75]], { seg: 32, sub: 4 }), { ...P, c: (x, y, z) => (z > 0.5 && z < 0.56 ? A.c : P.c) });
  for (const s of [1, -1]) {
    K.add(sheet((u, v) => { const z = 1.12 - u * 0.72, y = 0.5 - v * (0.2 + 0.1 * Math.sin(u * 3)); return [s * (0.19 + 0.06 * Math.sin(u * 2.2) - v * 0.03), y, z]; }, 14, 8), P);
    K.add(rbox(0.008, 0.09, 0.14, 0.003, s * 0.262, 0.6, 0.52), A);
    K.add(rbox(0.05, 0.016, 0.22, 0.006, s * 0.23, 0.47, 0.24), M.dark);
  }
  K.add(loft([[0, 0, 0, 0.13, 0.03, 0.7], [0.022, 0, 0, 0.12, 0.02, 0.7]], { seg: 18, sub: 1 }).rotateX(-0.6).translate(0, 0.485, 1.105), M.lamp);
  K.add(sheet((u, v) => { const s = u * 2 - 1; return [Math.sin(s * 1.3) * (0.17 + v * 0.02), 0.76 + v * 0.17 - (1 - Math.cos(s * 1.3)) * 0.09, 0.6 - v * 0.2 - (1 - Math.cos(s * 1.3)) * 0.12]; }, 14, 6), M.glass);
  // hub-steer arms and deck
  for (const s of [1, -1]) {
    K.add(loft([[0.98, s * 0.125, 0.3, 0.018, 0.035, 0.6], [0.7, s * 0.15, 0.34, 0.02, 0.05, 0.6], [0.4, s * 0.17, 0.36, 0.02, 0.05, 0.6]], { seg: 10, sub: 3 }), M.steel);
    K.add(loft([[-0.98, s * 0.155, 0.34, 0.018, 0.035, 0.6], [-0.7, s * 0.165, 0.34, 0.02, 0.05, 0.6], [-0.4, s * 0.17, 0.36, 0.02, 0.05, 0.6]], { seg: 10, sub: 3 }), M.steel);
    K.add(rbox(0.09, 0.02, 0.2, 0.006, s * 0.265, 0.285, 0.05), M.dark); K.add(rbox(0.03, 0.05, 0.95, 0.012, s * 0.215, 0.25, -0.03), A);
    K.add(loft([[-1.3, s * 0.14, 0.27, 0.036, 0.036, 1], [-1.27, s * 0.14, 0.27, 0.05, 0.05, 1], [-0.95, s * 0.14, 0.27, 0.045, 0.045, 1]], { seg: 14, sub: 1 }), M.burnt);
  }
  K.add(loft([[0.52, 0, 0.36, 0.19, 0.09, 0.6], [0.3, 0, 0.34, 0.215, 0.1, 0.55], [-0.3, 0, 0.33, 0.215, 0.1, 0.55], [-0.6, 0, 0.36, 0.19, 0.1, 0.6]], { seg: 24, sub: 2 }), P);
  for (let i = 0; i < 5; i++) K.add(rbox(0.444, 0.012, 0.03, 0.004, 0, 0.3 + i * 0.026, -0.1), M.dark);
  lump(K, M, { y: 0.45, z: 0.12 });
  // bucket seat against the bulbous rear cowl
  K.add(loft([[-0.06, 0, 0.49, 0.12, 0.03, 0.75], [-0.3, 0, 0.5, 0.17, 0.045, 0.7], [-0.5, 0, 0.54, 0.17, 0.06, 0.7], [-0.6, 0, 0.62, 0.16, 0.07, 0.75]], { seg: 20, sub: 3 }), M.seat);
  K.add(loft([[-0.52, 0, 0.6, 0.16, 0.12, 0.8], [-0.64, 0, 0.61, 0.24, 0.2, 0.78], [-0.86, 0, 0.6, 0.27, 0.22, 0.76], [-1.1, 0, 0.58, 0.235, 0.17, 0.78], [-1.26, 0, 0.56, 0.16, 0.09, 0.8], [-1.31, 0, 0.555, 0.11, 0.05, 0.8]], { seg: 30, sub: 4 }), { ...P, c: (x, y, z) => (Math.abs(x) < 0.05 && y > 0.6 ? A.c : P.c) });
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) K.add(rbox(0.014, 0.02, 0.15, 0.004, s * (0.262 - i * 0.004), 0.7 - i * 0.035, -0.74, 0.1), M.dark);
  K.add(rbox(0.21, 0.035, 0.02, 0.008, 0, 0.57, -1.315), M.tail);
  K.add(tube([[-0.3, 0.75, 0.33], [-0.15, 0.77, 0.4], [0, 0.77, 0.42], [0.15, 0.77, 0.4], [0.3, 0.75, 0.33]], 0.0125, 16, 8), M.dark);
  for (const s of [1, -1]) K.add(rod([s * 0.21, 0.76, 0.365], [s * 0.31, 0.748, 0.325], 0.018, 10), M.rubber);
  K.add(rbox(0.2, 0.05, 0.05, 0.015, 0, 0.77, 0.45, -0.5), M.dark); K.add(rbox(0.16, 0.03, 0.004, 0.001, 0, 0.785, 0.424, -0.5), fin(0x4fe0ff, 0.3, 0, 0, 1.6));
  grp.add(K.mesh(mat));
  const nm = numberMat(number);
  decal(grp, nm, 0.19, 0.277, 0.58, -0.92, 0, Math.PI / 2 + 0.06); decal(grp, nm, 0.19, -0.277, 0.58, -0.92, 0, -Math.PI / 2 - 0.06);
}

// ---- rider -----------------------------------------------------------------
const limb = (sec) => loft(sec, { axis: 'y', seg: 14, sub: 3 });

function buildRider(colors, M, mat, style) {
  const akira = style === 'akira', cross = style === 'cross';
  const base = colors.rider, suitC = mix(base, 0x4a3f34, 0.35), dk = mix(base, 0x0a0a0b, 0.6), acc = mix(colors.body, 0x2a2420, 0.25);
  const suit = fin(suitC, 0.62, 0, 0), dark = fin(dk, 0.7), stripe = fin(acc, 0.55), strap = fin(0x4a3420, 0.75), buckle = fin(0x8c8574, 0.4, 0.8, 0.3), plate = fin(0x24262a, 0.42, 0.1, 0.05);
  const riderGroup = new THREE.Group();
  riderGroup.position.set(0, akira ? 0.62 : 0.8, akira ? -0.36 : -0.3); // akira: low, reclined
  const hips = new Mold();
  hips.add(loft([[-0.14, 0, 0.0, 0.1, 0.06, 0.85], [-0.08, 0, 0.02, 0.16, 0.1, 0.85], [0.04, 0, 0.04, 0.155, 0.105, 0.85], [0.12, 0, 0.05, 0.11, 0.07, 0.9]], { seg: 20, sub: 3 }), suit);
  riderGroup.add(hips.mesh(mat));

  // --- upper body (pivots at the hips); `back` is the torso's own frame, so
  // anything strapped to the rider lies flat on the leathers
  const tilt = akira ? 0.32 : 0.8, upper = new THREE.Group(), back = new THREE.Group();
  back.position.set(0, akira ? 0.36 : 0.32, akira ? 0.05 : 0.12); back.rotation.x = tilt; upper.add(back);
  const T = new Mold();
  T.add(loft([[-0.33, 0, -0.01, 0.125, 0.085, 0.9], [-0.2, 0, 0, 0.142, 0.1, 0.85], [-0.05, 0, 0, 0.158, 0.115, 0.82], [0.08, 0, 0, 0.178, 0.12, 0.8], [0.17, 0, -0.005, 0.18, 0.105, 0.82], [0.235, 0, 0, 0.125, 0.075, 0.9], [0.27, 0, 0.01, 0.07, 0.062, 1]], { axis: 'y', seg: 32, sub: 5 }),
    { ...suit, c: (x, y) => (Math.abs(x) > 0.135 && y < 0.12 ? dk : y > 0.105 && y < 0.135 ? acc : suitC) });
  T.add(loft([[0.22, 0, 0.01, 0.075, 0.07, 1], [0.29, 0, 0.015, 0.064, 0.062, 1]], { axis: 'y', seg: 16, sub: 1 }), dark); // collar
  // spine protector segments, kidney belt, bandolier
  for (let i = 0; i < 5; i++) T.add(rbox(0.105 - Math.abs(i - 2) * 0.01, 0.05, 0.022, 0.009, 0, 0.115 - i * 0.062, -0.117 + Math.abs(i - 1.5) * 0.004), plate);
  T.add(loft([[-0.27, 0, -0.005, 0.142, 0.104, 0.86], [-0.2, 0, 0, 0.152, 0.111, 0.85]], { axis: 'y', seg: 28, sub: 1 }), strap); T.add(rbox(0.05, 0.05, 0.012, 0.005, 0, -0.235, 0.108), buckle);
  T.add(tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [Math.cos(a) * 0.172, 0.0 + Math.cos(a) * 0.17, Math.sin(a) * 0.128]; }), 0.011, 40, 6), strap);
  for (let i = 0; i < 5; i++) { const a = 0.5 + i * 0.32; T.add(rbox(0.022, 0.045, 0.02, 0.006, Math.cos(a) * 0.174, Math.cos(a) * 0.17, Math.sin(a) * 0.136, 0, 0, -0.75), i % 2 ? buckle : strap); }
  for (const s of [1, -1]) T.add(loft([[-0.05, 0, 0, 0.045, 0.05, 0.9], [0.02, 0, 0, 0.068, 0.066, 0.85], [0.055, 0, 0, 0.03, 0.03, 0.9]], { axis: 'y', seg: 16, sub: 3 }).rotateZ(-s * 0.55).translate(s * 0.182, 0.16, 0), plate);
  if (style === 'sport') T.add(loft([[-0.02, 0, -0.1, 0.02, 0.01, 0.9], [0.06, 0, -0.115, 0.07, 0.035, 0.85], [0.17, 0, -0.105, 0.085, 0.05, 0.85], [0.235, 0, -0.08, 0.05, 0.03, 0.9]], { axis: 'y', seg: 18, sub: 4 }), { ...stripe, c: (x) => (Math.abs(x) < 0.014 ? 0xc9c2b0 : acc) });
  back.add(T.mesh(mat));

  // helmet: shell, chin bar, smoked visor on hinges, vents, scuffed stripe
  const head = new THREE.Group(); head.position.set(0, akira ? 0.68 : 0.54, akira ? 0.18 : 0.48);
  const H = new Mold(), hc = colors.helmet, ac = colors.accent, hcw = mix(hc, 0x3a3024, 0.16);
  const sph = (a, e, r = 1) => { // azimuth from +z, elevation -> helmet surface
    let x = Math.sin(a) * Math.cos(e) * 0.148, y = Math.sin(e) * 0.163, z = Math.cos(a) * Math.cos(e) * 0.172;
    if (z > 0 && y < 0.0) z += 0.03 * Math.min(1, -y * 14) * (z / 0.172); // chin bar juts
    if (z < 0) z *= 1.04;
    return [x * r, Math.max(y, -0.125) * r, z * r];
  };
  H.add(sheet((u, v) => sph((u * 2 - 1) * Math.PI, (v - 0.5) * Math.PI), 56, 34), { c: () => hcw, r: 0.3, m: 0.05, rust: 0.3, e: 0 });
  for (const [x0, x1, f] of [[-0.02, 0.02, fin(mix(ac, 0x8a7a62, 0.2), 0.34, 0.05, 0.3)], [0.026, 0.032, fin(0xb8b0a0, 0.4)], [-0.032, -0.026, fin(0xb8b0a0, 0.4)]]) H.add(sheet((u, v) => { // stripe over the crown
    const x = x0 + (x1 - x0) * u, t = 0.62 + v * 1.9, k = Math.sqrt(Math.max(0, 1 - (x / 0.148) ** 2)) * 1.006; return [x, Math.sin(t) * 0.163 * k, Math.cos(t) * 0.172 * k * (Math.cos(t) < 0 ? 1.04 : 1)]; }, 2, 24), f);
  const vw = cross ? 0.95 : 1.12, e0 = cross ? -0.12 : -0.08, e1 = 0.5;
  H.add(sheet((u, v) => sph((u * 2 - 1) * (vw + 0.07), e0 - 0.06 + v * (e1 - e0 + 0.12), 1.006), 24, 8), M.dark);
  H.add(sheet((u, v) => sph((u * 2 - 1) * vw * (1 - 0.1 * v), e0 + v * (e1 - e0), 1.018), 24, 8), cross ? fin(0xb06a1c, 0.1, 0.75) : M.glass);
  for (const s of [1, -1]) { H.add(turn([[0.001, 0.012], [0.02, 0.01], [0.022, 0]].map(([a, b]) => [a, b * s]), 14).translate(s * 0.147, 0.018, 0.02), M.steel); H.add(rbox(0.022, 0.012, 0.055, 0.005, s * 0.062, 0.137, 0.05, 0.25), M.dark); }
  for (let i = 0; i < 3; i++) H.add(rbox(0.05, 0.007, 0.012, 0.002, 0, -0.045 - i * 0.017, 0.196 - i * 0.002), M.dark);
  if (cross) H.add(sheet((u, v) => { const s = u * 2 - 1; return [s * (0.115 - v * 0.03), 0.128 + v * 0.035 - s * s * 0.03, 0.09 + v * 0.17]; }, 10, 6), { ...M.paint, c: (x) => (Math.abs(x) < 0.02 ? ac : hc) });
  else H.add(sheet((u, v) => { const s = u * 2 - 1; return [s * (0.07 - v * 0.012), 0.105 - v * 0.012 - s * s * 0.02, -0.145 - v * 0.062]; }, 8, 4), M.dark);
  head.add(H.mesh(mat)); upper.add(head); riderGroup.add(upper);

  // --- legs: two-bone chains (hip pivot > thigh 0.3 m > knee pivot > shin
  // 0.3 m + boot). Game.solveLegIK pins the boot to the footpeg every frame.
  const legs = {};
  for (const side of [1, -1]) {
    const leg = new THREE.Group(), shin = new THREE.Group(); leg.position.set(0.17 * side, -0.02, 0); shin.position.set(0, -0.3, 0);
    const A = new Mold(), B = new Mold(), out = side;
    A.add(limb([[0.06, -0.03 * side, 0, 0.062, 0.075], [-0.03, -0.012 * side, 0, 0.082, 0.094], [-0.14, 0, 0, 0.078, 0.086], [-0.25, 0, 0, 0.06, 0.066], [-0.325, 0, 0, 0.05, 0.055]]), { ...suit, c: (x) => (x * out > 0.045 ? dk : suitC) });
    if (side === -1) { A.add(rbox(0.036, 0.13, 0.085, 0.014, -0.082, -0.1, 0), strap); A.add(rbox(0.03, 0.06, 0.03, 0.01, -0.088, -0.02, 0.01), M.dark); } // holster
    else A.add(limb([[-0.12, 0, 0, 0.083, 0.091], [-0.15, 0, 0, 0.081, 0.089]]), strap);
    leg.add(A.mesh(mat));
    B.add(limb([[0.04, 0, 0, 0.046, 0.05], [0, 0, 0, 0.056, 0.06], [-0.09, 0, -0.012, 0.056, 0.064], [-0.18, 0, -0.004, 0.048, 0.054], [-0.24, 0, 0, 0.042, 0.048]]), suit);
    B.add(loft([[0.07, 0, 0.032, 0.03, 0.016, 0.8], [0.02, 0, 0.048, 0.05, 0.028, 0.75], [-0.04, 0, 0.044, 0.048, 0.026, 0.75], [-0.1, 0, 0.034, 0.034, 0.018, 0.8]], { axis: 'y', seg: 16, sub: 3 }), plate);
    B.add(loft([[-0.1, 0, 0.03, 0.036, 0.024, 0.8], [-0.24, 0, 0.032, 0.034, 0.024, 0.8]], { axis: 'y', seg: 12, sub: 1 }), plate);
    B.add(limb([[-0.13, 0, 0, 0.06, 0.066], [-0.2, 0, 0, 0.054, 0.062], [-0.26, 0, 0.002, 0.048, 0.062], [-0.3, 0, 0.01, 0.046, 0.07]]), dark);
    B.add(loft([[-0.065, 0, -0.292, 0.036, 0.034, 0.8], [0.0, 0, -0.285, 0.044, 0.045, 0.8], [0.08, 0, -0.3, 0.046, 0.032, 0.8], [0.15, 0, -0.306, 0.036, 0.022, 0.85]], { seg: 16, sub: 3 }), dark);
    B.add(rbox(0.088, 0.018, 0.22, 0.008, 0, -0.327, 0.045), M.rubber);
    for (const y of [-0.17, -0.225]) { B.add(limb([[y, 0, 0, 0.062, 0.068], [y - 0.02, 0, 0, 0.061, 0.067]]), strap); B.add(rbox(0.012, 0.024, 0.03, 0.004, side * 0.06, y - 0.01, 0.01), buckle); }
    shin.add(B.mesh(mat)); leg.add(shin); riderGroup.add(leg);
    if (side === 1) { legs.legL = leg; legs.shinL = shin; } else { legs.legR = leg; legs.shinR = shin; }
  }
  // where the feet live, in BIKE space (rearsets / MX pegs / feet-forward)
  const footY = akira ? 0.32 : cross ? 0.4 : 0.42, footZ = akira ? 0.05 : cross ? -0.08 : -0.18, footX = akira ? 0.26 : cross ? 0.21 : 0.2;

  // --- arms: Game.solveArmIK pins the glove to the grip every frame
  const armL1 = akira ? 0.3 : 0.26, armL2 = akira ? 0.34 : 0.3;
  let armL = null, armR = null, elbowL = null, elbowR = null;
  const glove = (K, y) => {
    K.add(limb([[y + 0.12, 0, 0, 0.052, 0.054], [y + 0.05, 0, 0, 0.038, 0.042], [y + 0.02, 0, 0, 0.036, 0.04]]), dark);
    K.add(rbox(0.078, 0.085, 0.062, 0.022, 0, y - 0.005, 0.012), dark); K.add(rbox(0.074, 0.03, 0.018, 0.008, 0, y + 0.002, 0.048), plate);
    for (let i = 0; i < 4; i++) K.add(rbox(0.017, 0.045, 0.05, 0.008, -0.029 + i * 0.0193, y - 0.04, 0.024), dark);
  };
  for (const side of [1, -1]) {
    const arm = new THREE.Group(), elbow = new THREE.Group(); arm.position.set(0.19 * side, 0.42, 0.15); elbow.position.set(0, -armL1, 0);
    const A = new Mold(), B = new Mold();
    A.add(limb([[0.045, 0, 0, 0.045, 0.045], [0, 0, 0, 0.066, 0.066], [-0.1, 0, 0, 0.058, 0.06], [-armL1 - 0.02, 0, 0, 0.044, 0.046]]), { ...suit, c: (x, y) => (y < -0.1 && y > -0.13 ? acc : suitC) });
    B.add(limb([[0.035, 0, 0, 0.038, 0.04], [0, 0, 0, 0.049, 0.051], [-0.09, 0, 0, 0.051, 0.052], [-armL2 + 0.04, 0, 0, 0.035, 0.037]]), suit);
    B.add(loft([[0.05, 0, -0.03, 0.026, 0.014, 0.8], [0, 0, -0.042, 0.038, 0.022, 0.8], [-0.12, 0, -0.038, 0.03, 0.02, 0.8]], { axis: 'y', seg: 12, sub: 2 }), plate); glove(B, -armL2);
    arm.add(A.mesh(mat)); elbow.add(B.mesh(mat)); arm.add(elbow); riderGroup.add(arm);
    if (side === -1) { armR = arm; elbowR = elbow; } else { armL = arm; elbowL = elbow; }
  }
  const gripX = akira ? 0.26 : cross ? 0.29 : 0.24, gripY = akira ? 0.75 : cross ? 1.06 : 1.0, gripZ = akira ? 0.34 : cross ? 0.4 : 0.42;
  const shX = 0.19, shY = akira ? 0.5 : 0.44, shZ = akira ? 0.1 : 0.24; // upper-body space

  // --- gun arm, built along +Z so lookAt aims it
  const gunArm = new THREE.Group(); gunArm.position.set(-0.19, akira ? 0.48 : 0.42, akira ? 0.12 : 0.28);
  const G = new Mold();
  G.add(loft([[-0.04, 0, 0, 0.045, 0.045, 1], [0, 0, 0, 0.064, 0.064, 1], [0.12, 0, 0, 0.057, 0.058, 1], [0.28, 0, 0, 0.047, 0.05, 1], [0.38, 0, 0, 0.05, 0.05, 1], [0.54, 0, 0, 0.036, 0.037, 1]], { seg: 16, sub: 3 }), suit);
  G.add(loft([[0.44, 0, 0, 0.053, 0.054, 1], [0.53, 0, 0, 0.04, 0.042, 1], [0.56, 0, 0, 0.036, 0.04, 1]], { seg: 14, sub: 2 }), dark);
  G.add(rbox(0.07, 0.085, 0.075, 0.022, 0, -0.005, 0.585), dark); for (let i = 0; i < 3; i++) G.add(rbox(0.06, 0.02, 0.03, 0.008, 0, -0.03 + i * 0.022, 0.627), dark);
  G.add(rbox(0.034, 0.045, 0.19, 0.006, 0, 0.042, 0.665), M.dark); G.add(rbox(0.038, 0.04, 0.21, 0.006, 0, 0.086, 0.655), M.steel);
  for (let i = 0; i < 5; i++) G.add(rbox(0.0395, 0.03, 0.004, 0.001, 0, 0.086, 0.565 + i * 0.009), M.dark);
  G.add(rod([0, 0.086, 0.75], [0, 0.086, 0.772], 0.0095, 10), M.dark); G.add(rbox(0.006, 0.012, 0.012, 0.002, 0, 0.111, 0.745), M.alloy); G.add(rbox(0.032, 0.11, 0.048, 0.008, 0, -0.025, 0.595, 0.25), M.dark);
  gunArm.add(G.mesh(mat));
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.075, 0.76); gunArm.add(muzzle);
  gunArm.visible = false; riderGroup.add(gunArm);

  return {
    group: riderGroup, upper, back, head,
    legL: legs.legL, legR: legs.legR, shinL: legs.shinL, shinR: legs.shinR,
    armR, gunArm, muzzle,
    // per-style pose baselines consumed by Game.applyRiderPose
    baseY: akira ? 0.62 : 0.8,
    footL: new THREE.Vector3(footX, footY, footZ), footR: new THREE.Vector3(-footX, footY, footZ),
    armL, elbowL, elbowR, armL1, armL2,
    gripL: new THREE.Vector3(gripX, gripY, gripZ), gripR: new THREE.Vector3(-gripX, gripY, gripZ),
    shoulderL: new THREE.Vector3(shX, shY, shZ), shoulderR: new THREE.Vector3(-shX, shY, shZ),
    // where the left boot plants on the ground when stopped (bike space)
    footDownL: new THREE.Vector3(akira ? 0.28 : 0.25, 0.04, akira ? -0.3 : -0.28),
    pose: { roll: 0, offX: 0, offY: 0, headRoll: 0, stand: 0, tuck: 0, legL: 0, legR: 0, kneeL: 0, kneeR: 0, legDown: 0 },
  };
}

export function createBikeMesh(colors, style = 'sport', number = 0) {
  const grp = new THREE.Group();
  grp.rotation.order = 'YXZ'; // yaw, then pitch (wheelie), then roll (lean)
  const M = palette(colors), mat = machineMat();
  let front, rear, tailOffset;
  if (style === 'akira') { // long, low, wheels shrouded in full disc covers
    front = makeWheel(mat, M, { r: 0.3, w: 0.15, discs: 0, rim: M.accent }); rear = makeWheel(mat, M, { r: 0.34, w: 0.22, discs: 0, rim: M.accent });
    for (const [w, R, x] of [[front, 0.215, 0.062], [rear, 0.255, 0.094]]) {
      const K = new Mold();
      for (const s of [1, -1]) { K.add(turn([[0.001, s * (x + 0.02)], [R * 0.3, s * (x + 0.02)], [R * 0.34, s * (x + 0.008)], [R * 0.9, s * x], [R, s * (x - 0.012)]], 36), { ...M.accent, c: (a, y, z) => (Math.abs(Math.atan2(y, z)) < 0.22 ? colors.body : colors.accent) }); }
      w.add(K.mesh(mat));
    }
    front.position.set(0, 0.3, 0.95); rear.position.set(0, 0.34, -0.95); grp.add(front, rear);
    buildAkiraBody(grp, mat, M, number); tailOffset = new THREE.Vector3(0, 0.57, -1.3);
  } else {
    const cross = style === 'cross';
    front = makeWheel(mat, M, cross ? { w: 0.1, kind: 'cross', discs: 1, rim: M.dark } : { w: 0.125, tape: M.accent });
    rear = makeWheel(mat, M, cross ? { w: 0.135, kind: 'cross', discs: 1, rim: M.dark } : { w: 0.175, discs: 1, tape: M.accent });
    front.position.set(0, 0.32, 0.72); rear.position.set(0, 0.32, -0.68); grp.add(front, rear);
    (cross ? buildCrossBody : buildSportBody)(grp, mat, M, number); tailOffset = new THREE.Vector3(0, 0.96, -0.92);
  }
  const rider = buildRider(colors, M, mat, style); grp.add(rider.group);
  maskMotion(grp);
  return { group: grp, wheels: [front, rear], rider, tailOffset, mat, style };
}

export function createBlobShadow() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 64;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.3), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

// ---------------------------------------------------------------------------
// applyGearVisuals — the loadout you bought is the loadout you SEE. Bolts
// weapon furniture onto the gun arm, armour plate onto the rider, and
// exhaust hardware onto the bike by career engine level. Idempotent: strips
// its previous additions first, so weapon hot-swaps in-race re-dress cleanly.
// Shared by the race (player mesh) and the garage viewer.
// ---------------------------------------------------------------------------

function mount(host, key, build, mat) {
  const old = host.userData[key];
  if (old) { host.remove(old); old.geometry?.dispose(); host.userData[key] = null; }
  const K = new Mold(); build(K);
  if (!K.parts.length) return;
  const m = K.mesh(mat); host.userData[key] = m; host.add(m);
}

export function applyGearVisuals(pm, { weaponId = 'pistol', armourLvl = 0, engineLvl = 0, rank = 0 } = {}) {
  const dark = fin(0x22252a, 0.5, 0.6, 0.15), olive = fin(0x4a5238, 0.6, 0.2, 0.3), bronze = fin(0x7a5a34, 0.38, 0.9, 0.2), wood = fin(0x54331a, 0.6), glow = fin(0x38f0ff, 0.4, 0, 0, 4), steelB = fin(0x3a4048, 0.35, 0.9, 0.1);

  // ---- weapon furniture on the gun arm (stock pistol stays underneath) --
  if (pm.rider.gunArm) mount(pm.rider.gunArm, 'gearGun', (K) => {
    if (weaponId === 'smg') {
      K.add(rod([0, 0.085, 0.6], [0, 0.085, 0.9], 0.025, 12), dark); K.add(rod([0, 0.085, 0.9], [0, 0.085, 0.95], 0.014, 10), steelB);
      for (let i = 0; i < 6; i++) K.add(turn([[0.026, -0.004], [0.028, 0], [0.026, 0.004]], 12, 'z').translate(0, 0.085, 0.72 + i * 0.03), steelB);
      K.add(rbox(0.028, 0.19, 0.045, 0.006, 0, -0.07, 0.69, 0.15), dark); K.add(rbox(0.036, 0.075, 0.04, 0.01, 0, 0.02, 0.8), wood); K.add(tube([[0, 0.09, 0.56], [0, 0.1, 0.42], [0, 0.03, 0.38]], 0.007, 10, 6), steelB);
    } else if (weaponId === 'scatter') {
      for (const x of [0.02, -0.02]) K.add(rod([x, 0.088, 0.6], [x, 0.088, 0.98], 0.019, 12), bronze);
      K.add(rbox(0.07, 0.055, 0.14, 0.014, 0, 0.045, 0.78), wood); for (const z of [0.74, 0.92]) K.add(rbox(0.084, 0.046, 0.016, 0.004, 0, 0.088, z), dark);
    } else if (weaponId === 'rail') {
      for (const y of [0.105, 0.065]) K.add(rbox(0.014, 0.012, 0.52, 0.003, 0, y, 0.89), steelB);
      for (let i = 0; i < 5; i++) K.add(turn([[0.034, -0.009], [0.042, -0.005], [0.042, 0.005], [0.034, 0.009], [0.034, -0.009]], 14, 'z').translate(0, 0.085, 0.7 + i * 0.09), i % 2 ? dark : glow);
      K.add(rbox(0.06, 0.08, 0.13, 0.012, 0, 0.0, 0.72), dark); cable(K, { rubber: dark }, [[0.03, 0.0, 0.7], [0.08, 0.04, 0.5], [0.05, 0.02, 0.3]], 0.007);
    } else if (weaponId === 'thumper') {
      K.add(turn([[0.04, 0.62], [0.052, 0.64], [0.05, 0.92], [0.058, 0.925], [0.058, 0.95], [0.043, 0.95], [0.043, 0.8]], 18, 'z').translate(0, 0.075, 0), olive);
      K.add(turn([[0.001, -0.045], [0.07, -0.045], [0.074, -0.03], [0.074, 0.03], [0.07, 0.045], [0.001, 0.045]], 18, 'z').translate(0, -0.005, 0.7), olive); for (let i = 0; i < 6; i++) K.add(rod([Math.cos(i * 1.047) * 0.045, -0.005 + Math.sin(i * 1.047) * 0.045, 0.74], [Math.cos(i * 1.047) * 0.045, -0.005 + Math.sin(i * 1.047) * 0.045, 0.75], 0.017, 10), dark);
    }
  }, pm.mat);

  // ---- armour plate, one tier at a time, laid on the torso's own frame ----
  if (pm.rider.back) mount(pm.rider.back, 'gearArmor', (K) => {
    const steel = fin(0x767c82, 0.4, 0.85, 0.42), steelD = fin(0x4a5056, 0.45, 0.85, 0.5), amber = fin(0xff9a18, 0.5, 0, 0.05, 0.9), rivet = fin(0x9a968c, 0.4, 0.9, 0.2);
    const curved = (w, h, z0, bow, f, y0, s = -1) => K.add(sheet((u, v) => { const a = u * 2 - 1, k = 1 - Math.pow(Math.abs(v * 2 - 1), 4) * 0.12; return [a * w * k, y0 + (0.5 - v) * h, s * (z0 - a * a * bow)]; }, 12, 8), f);
    if (armourLvl >= 1) for (const s of [1, -1]) for (let i = 0; i < 3; i++) { // lapped pauldrons
      K.add(sheet((u, v) => { const a = -1.25 + u * 2.5, r = 0.088 + i * 0.007; return [Math.sin(v * 1.1 + 0.05 + i * 0.32) * r, Math.cos(v * 1.1 + 0.05 + i * 0.32) * r * Math.cos(a * 0.75), Math.sin(a) * r]; }, 10, 5).scale(s, 1, 1).rotateZ(-s * 0.2).translate(s * 0.165, 0.15 - i * 0.012, 0), i % 2 ? steelD : steel);
    }
    if (armourLvl >= 2) { curved(0.155, 0.34, 0.152, 0.035, steelD, 0.0); curved(0.15, 0.24, 0.142, 0.035, steel, 0.05, 1); for (const s of [1, -1]) for (const y of [0.13, -0.13]) K.add(turn([[0.001, 0.006], [0.01, 0.003], [0.011, 0]], 8, 'z').rotateY(Math.PI).translate(s * 0.115, y, -0.142), rivet); }
    if (armourLvl >= 3) { for (let i = 0; i < 5; i++) K.add(loft([[0, 0, 0, 0.036, 0.012, 0.8], [0.055, 0, 0, 0.012, 0.02, 0.8]], { axis: 'y', seg: 8, sub: 1 }).rotateX(-0.45).translate(0, 0.12 - i * 0.066, -0.16), steel); K.add(sheet((u, v) => { const a = (u - 0.5) * 5; return [Math.sin(a) * (0.1 + v * 0.02), 0.2 + v * 0.075, -Math.cos(a) * (0.095 + v * 0.015)]; }, 18, 3), steel); }
    // rank chevrons: the pack wears its plate count in amber you can COUNT at
    // 30 m. Bare back = nothing to chew through but flesh.
    for (let k = 0; k < rank; k++) for (const s of [1, -1]) K.add(rbox(0.09, 0.024, 0.01, 0.003, s * 0.036, 0.1 - k * 0.07, armourLvl >= 3 ? -0.185 : -0.163, 0, 0, s * 0.55), amber);
  }, pm.mat);

  // ---- engine hardware by level -----------------------------------------
  const chrome = fin(0xb8bcc2, 0.2, 1, 0.12), hot = fin(0x7d5f49, 0.34, 0.95, 0.35);
  mount(pm.group, 'gearEngine', (K) => {
    if (engineLvl >= 1) { // second pipe, left side
      K.add(tube([[-0.05, 0.25, 0.08], [-0.1, 0.25, -0.12], [-0.15, 0.33, -0.32], [-0.17, 0.43, -0.44]], 0.025, 16, 10), hot);
      K.add(loft([[-0.38, 0, 0, 0.03, 0.03, 1], [-0.42, 0, 0, 0.048, 0.055, 0.85], [-0.7, 0, 0, 0.05, 0.057, 0.85], [-0.74, 0, 0, 0.036, 0.042, 0.9]], { seg: 16, sub: 2 }).rotateX(0.42).translate(-0.175, 0.21, -0.025), chrome);
    }
    if (engineLvl >= 2) for (const s of [1, -1]) { // supercharger snouts + braided lines
      K.add(turn([[0.018, -0.03], [0.036, -0.02], [0.04, 0.02], [0.03, 0.03], [0.026, 0.0]], 14, 'z').translate(s * 0.215, 0.62, 0.1), chrome); K.add(tube([[s * 0.205, 0.62, 0.06], [s * 0.21, 0.54, 0.0], [s * 0.15, 0.48, -0.02]], 0.013, 10, 8), steelB);
    }
    if (engineLvl >= 3) { // open zoomie stacks, race-red cam cover
      for (const s of [1, -1]) for (let i = 0; i < 2; i++) K.add(tube([[s * 0.12, 0.5, -0.1 - i * 0.05], [s * 0.19, 0.56, -0.26 - i * 0.05], [s * 0.21, 0.68, -0.42 - i * 0.06]], 0.017, 10, 8), hot);
      K.add(rbox(0.27, 0.03, 0.15, 0.01, 0, 0.67, 0.13, 0.32), fin(0x9a2014, 0.4, 0.1, 0.2));
    }
  }, pm.mat);
  maskMotion(pm.group);
}

// ---------------------------------------------------------------------------
// markBounty — the Guild has a price on this rider. Hazard-striped tail plate,
// a blood-red X across their back, and a warpaint helmet, so the mark reads
// from behind at speed even before the skull pin swims into view.
// ---------------------------------------------------------------------------

export function markBounty(pm) {
  if (pm.group.userData.bountyMark) return; // once per mesh
  const red = fin(0xd81c14, 0.5, 0, 0, 0.7), black = fin(0x141414, 0.6);
  const K = new Mold(); // hazard-striped plate bolted over the tail
  for (let i = 0; i < 6; i++) K.add(rbox(0.05, 0.13, 0.006, 0.002, -0.125 + i * 0.05, pm.tailOffset.y - 0.13, pm.tailOffset.z - 0.03, 0.15, 0, -0.35), i % 2 ? black : red);
  const g = K.mesh(pm.mat); pm.group.userData.bountyMark = g; pm.group.add(g);
  if (pm.rider.back) { // red X — the part you stare at while chasing
    const X = new Mold(); for (const r of [0.72, -0.72]) X.add(rbox(0.045, 0.36, 0.01, 0.004, 0, 0.0, -0.19, 0, 0, r), red);
    const m = X.mesh(pm.mat); pm.rider.back.userData.bountyX = m; pm.rider.back.add(m);
  }
  if (pm.rider.head) { const W = new Mold(); for (const s of [1, -1]) W.add(rbox(0.03, 0.012, 0.22, 0.004, s * 0.05, 0.158, -0.01), red); pm.rider.head.add(W.mesh(pm.mat)); }
}

// ---------------------------------------------------------------------------
// makeVariantModel — garage upgrade-preview turntable models. One little
// display piece per (kind, lvl), primitives only, centred on the origin and
// sized for the ~200x140 thumbnail camera (z≈2.2, y≈0.55, fov 32). Levels
// escalate visibly: more hardware at 2, glow accents at 3. Palettes rhyme
// with applyGearVisuals so the preview matches the in-race furniture.
// ---------------------------------------------------------------------------

function vmMat(c, emissive = 0) {
  return new THREE.MeshLambertMaterial(
    emissive ? { color: c, emissive, emissiveIntensity: 0.8 } : { color: c });
}

function vmBox(parent, w, h, d, m, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  b.rotation.x = rx;
  b.rotation.z = rz;
  parent.add(b);
  return b;
}

function vmCyl(parent, rTop, rBot, len, m, x = 0, y = 0, z = 0, axis = 'y', seg = 10) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, seg);
  if (axis === 'x') geo.rotateZ(Math.PI / 2);
  else if (axis === 'z') geo.rotateX(Math.PI / 2);
  const c = new THREE.Mesh(geo, m);
  c.position.set(x, y, z);
  parent.add(c);
  return c;
}

// ring in the XY plane (normal +Z, i.e. facing the thumbnail camera)
function vmRing(parent, r, tube, m, x = 0, y = 0, z = 0, seg = 16) {
  const t = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 7, seg), m);
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

// engine block + exhaust hardware: 1 pipe -> twins + oil cooler -> quad
// stack tips, race-red cam cover and a hint of header heat
function vmEngine(g, lvl) {
  const chrome = vmMat(0xb8bcc2);
  vmBox(g, 0.48, 0.38, 0.4, vmMat(0x33363a), 0, -0.1, 0);            // crankcase
  vmBox(g, 0.46, 0.03, 0.42, vmMat(0x474e55), 0, 0.1, 0);            // cooling fin
  vmBox(g, 0.4, 0.12, 0.34, vmMat(0x646c74), 0, 0.17, 0);            // cylinder head
  vmCyl(g, 0.11, 0.11, 0.5, vmMat(0x8a8f98), 0, -0.2, 0.12, 'x');    // clutch cases
  for (const s of lvl >= 2 ? [1, -1] : [1]) {
    vmCyl(g, 0.035, 0.045, 0.55, chrome, s * 0.22, -0.14, -0.12, 'z')
      .rotation.x = -0.22;                                           // header pipe
    if (lvl < 3) vmCyl(g, 0.06, 0.075, 0.3, chrome, s * 0.24, 0, -0.44, 'z')
      .rotation.x = -0.3;                                            // muffler can
  }
  if (lvl >= 2) {
    vmBox(g, 0.3, 0.14, 0.06, vmMat(0x22252a), 0, 0, 0.27, -0.12);   // oil cooler
    if (lvl === 2) vmCyl(g, 0.015, 0.015, 0.3, chrome, 0.14, 0.1, 0.16, 'y')
      .rotation.x = 0.6;                                             // braided line
  }
  if (lvl >= 3) {
    for (let i = 0; i < 4; i++) vmCyl(g, 0.048, 0.036, 0.22,          // quad stack
      vmMat(0x33363a), -0.18 + i * 0.12, 0.14, -0.38, 'z').rotation.x = -0.55;
    vmBox(g, 0.34, 0.07, 0.3, vmMat(0x8a2018), 0, 0.27, 0);          // race cam cover
    vmBox(g, 0.36, 0.05, 0.04, vmMat(0x551505, 0xff5a22), 0, -0.02, 0.23); // heat glow
  }
}

// single wheel: street -> wider sport w/ blue sidewall -> widest slick w/
// red sidewall and a hot brake-disc glow in the hub
function vmTires(g, lvl) {
  const width = lvl === 1 ? 1 : lvl === 2 ? 1.3 : 1.6;
  const tube = lvl === 1 ? 0.12 : lvl === 2 ? 0.13 : 0.14;
  const R = 0.36;
  vmRing(g, R, tube, vmMat(0x1a1a1e), 0, 0, 0, 20).scale.z = width;  // tyre
  const hubLen = 0.12 + 0.14 * width;
  vmCyl(g, 0.085, 0.085, hubLen, vmMat(0x8a8f98), 0, 0, 0, 'z');     // hub
  const spokeM = vmMat(0x22252a);
  for (let i = 0; i < 3; i++)
    vmBox(g, 0.05, (R - tube * 0.5) * 2, 0.055, spokeM, 0, 0, 0, 0, i * Math.PI / 3);
  if (lvl >= 2) {
    const bandM = vmMat(lvl === 3 ? 0xbb2418 : 0x2b5fc2);            // sidewall band
    for (const s of [1, -1]) vmRing(g, R, 0.03, bandM, 0, 0, s * (tube * width - 0.01), 18);
  }
  if (lvl >= 3) for (const s of [1, -1]) vmCyl(g, 0.19, 0.19, 0.02,  // disc glow
    vmMat(0x552200, 0xff6a22), 0, 0, s * (hubLen / 2 + 0.012), 'z', 18);
  else if (lvl === 2) for (const s of [1, -1]) vmCyl(g, 0.15, 0.15, 0.015,
    vmMat(0xb8bcc2), 0, 0, s * (hubLen / 2 + 0.01), 'z', 16);        // sport rotor
}

// brake disc + caliper on a hub: small steel -> big drilled + red caliper
// -> twin discs, gold calipers, faintly hot rim
function vmBrakes(g, lvl) {
  const discR = lvl === 1 ? 0.3 : 0.42;
  vmCyl(g, 0.08, 0.08, 0.22, vmMat(0x8a8f98), 0, 0, 0, 'z');         // hub
  const discM = vmMat(lvl === 1 ? 0x9aa0a8 : 0xb8bcc2);
  for (const z of lvl >= 3 ? [0.06, -0.06] : [0]) {
    vmCyl(g, discR, discR, 0.025, discM, 0, 0, z, 'z', 24);          // rotor
    if (lvl >= 2) vmCyl(g, discR * 0.72, discR * 0.72, 0.034,        // drilled band
      vmMat(0x474e55), 0, 0, z, 'z', 22);
  }
  const calM = vmMat(lvl >= 3 ? 0xc9a227 : lvl === 2 ? 0xbb2418 : 0x474e55);
  for (const s of lvl >= 3 ? [1, -1] : [1])
    vmBox(g, 0.14, 0.16, lvl >= 3 ? 0.26 : 0.16, calM, 0, s * (discR - 0.03), 0);
  if (lvl >= 3) vmRing(g, discR + 0.015, 0.014, vmMat(0x552200, 0xff6a22), 0, 0, 0, 26);
}

// torso bust wearing the tier — applyGearVisuals steel palette: pauldrons
// -> chest/back slabs -> spine ridge + collar + status lamp
function vmArmour(g, lvl) {
  const steel = vmMat(0x646c74), steelDark = vmMat(0x474e55);
  vmBox(g, 0.4, 0.52, 0.24, vmMat(0x2a2d33), 0, -0.14, 0);           // bust
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), vmMat(0x16161a));
  head.position.set(0, 0.3, 0);
  g.add(head);
  for (const s of [1, -1]) {                                         // pauldrons
    vmBox(g, 0.17, 0.07, 0.2, steel, s * 0.26, 0.1, 0);
    vmBox(g, 0.15, 0.05, 0.18, steelDark, s * 0.28, 0.15, 0);
  }
  if (lvl >= 2) {
    vmBox(g, 0.32, 0.3, 0.05, steel, 0, -0.1, 0.15);                 // chest slab
    vmBox(g, 0.32, 0.34, 0.05, steelDark, 0, -0.1, -0.15);           // back slab
  }
  if (lvl >= 3) {
    vmBox(g, 0.08, 0.34, 0.06, steelDark, 0, -0.04, -0.2);           // spine ridge
    vmBox(g, 0.28, 0.07, 0.26, steel, 0, 0.14, 0);                   // collar
    vmBox(g, 0.05, 0.05, 0.02, vmMat(0x0b3a42, 0x38f0ff), 0.09, -0.02, 0.18); // lamp
  }
}

// the career service pistol: stock -> long slide + compensator -> reflex
// sight + extended mag
function vmGun(g, lvl) {
  const dark = vmMat(0x22252a), metal = vmMat(0x8a8f98);
  const slideLen = lvl >= 2 ? 0.6 : 0.48;
  const slideZ = lvl >= 2 ? 0.06 : 0;
  vmBox(g, 0.11, 0.14, 0.44, dark, 0, -0.02, 0);                     // frame
  vmBox(g, 0.12, 0.12, slideLen, metal, 0, 0.11, slideZ);            // slide
  vmBox(g, 0.03, 0.04, 0.05, metal, 0, 0.19, slideZ + slideLen / 2 - 0.04); // sight
  vmBox(g, 0.1, 0.3, 0.15, dark, 0, -0.24, -0.14, 0.22);             // grip
  vmBox(g, 0.03, 0.03, 0.14, dark, 0, -0.12, 0.1);                   // trigger guard
  if (lvl >= 2)
    vmBox(g, 0.13, 0.14, 0.14, vmMat(0xb8bcc2), 0, 0.11, slideZ + slideLen / 2 + 0.07);
  if (lvl >= 3) {
    vmBox(g, 0.09, 0.08, 0.13, dark, 0, 0.22, -0.12);                // reflex body
    vmBox(g, 0.06, 0.05, 0.015, vmMat(0x0b3a42, 0x38f0ff), 0, 0.23, -0.05); // lens
    vmBox(g, 0.08, 0.14, 0.12, metal, 0, -0.42, -0.22, 0.22);        // extended mag
  }
}

// rider helmet with a HUD visor: plain -> side pod -> glowing strip + aerial
function vmFocus(g, lvl) {
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 9), vmMat(0x474e55));
  shell.scale.set(0.95, 1, 1.05);
  g.add(shell);
  vmBox(g, 0.32, 0.14, 0.18, vmMat(0x33363a), 0, -0.24, 0.24);       // chin bar
  vmBox(g, 0.38, 0.16, 0.08, vmMat(0x14202c), 0, 0.02, 0.34);        // visor
  if (lvl >= 2) {
    vmBox(g, 0.08, 0.13, 0.2, vmMat(0x22252a), 0.36, -0.04, 0.1);    // HUD side pod
    vmBox(g, 0.02, 0.05, 0.05, vmMat(0xb8bcc2), 0.41, 0, 0.16);      // pod lens
  }
  if (lvl >= 3) {
    vmBox(g, 0.4, 0.045, 0.02, vmMat(0x0b3a42, 0x38f0ff), 0, 0.07, 0.39); // HUD strip
    vmCyl(g, 0.012, 0.012, 0.3, vmMat(0x22252a), 0.36, 0.14, 0.04, 'y', 6); // antenna
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), vmMat(0x0b3a42, 0x38f0ff));
    tip.position.set(0.36, 0.3, 0.04);
    g.add(tip);
  }
}

// ---- armory weapons, standalone and bigger than the on-arm furniture ----

// slab-sided sidearm, bronze grip; MK2 suppressor, MK3 scope block
function vmWPistol(g, lvl) {
  const dark = vmMat(0x22252a), gun = vmMat(0x33363a);
  vmBox(g, 0.12, 0.13, 0.48, gun, 0, 0.1, 0);                        // slide
  vmBox(g, 0.11, 0.13, 0.42, dark, 0, -0.03, 0);                     // frame
  vmCyl(g, 0.04, 0.04, 0.18, dark, 0, 0.1, 0.3, 'z');                // barrel
  vmBox(g, 0.1, 0.28, 0.15, vmMat(0x6a4f30), 0, -0.24, -0.13, 0.2);  // bronze grip
  vmBox(g, 0.03, 0.03, 0.14, dark, 0, -0.13, 0.08);                  // trigger guard
  if (lvl >= 2) vmCyl(g, 0.06, 0.06, 0.3, dark, 0, 0.1, 0.5, 'z');   // suppressor
  if (lvl >= 3) {
    vmBox(g, 0.09, 0.1, 0.18, gun, 0, 0.23, -0.08);                  // scope block
    vmBox(g, 0.05, 0.05, 0.015, vmMat(0x0b3a42, 0x38f0ff), 0, 0.24, 0.02); // lens
  }
}

// stick-mag machine pistol; MK2 extended stick, MK3 drum + muzzle brake
function vmWSmg(g, lvl) {
  const dark = vmMat(0x22252a), gun = vmMat(0x33363a);
  vmBox(g, 0.13, 0.15, 0.55, dark, 0, 0.05, -0.02);                  // receiver
  vmCyl(g, 0.05, 0.05, 0.32, gun, 0, 0.07, 0.4, 'z');                // barrel shroud
  vmBox(g, 0.09, 0.2, 0.12, dark, 0, -0.13, -0.2, 0.15);             // pistol grip
  vmBox(g, 0.1, 0.05, 0.24, gun, 0, 0.05, -0.4);                     // wire stock
  if (lvl < 3) {
    const magLen = lvl === 2 ? 0.4 : 0.26;                           // stick magazine
    vmBox(g, 0.05, magLen, 0.09, dark, 0, -0.05 - magLen / 2, 0.1, 0.12);
  } else {
    vmCyl(g, 0.13, 0.13, 0.08, dark, 0, -0.14, 0.1, 'x');            // drum mag
    vmBox(g, 0.07, 0.06, 0.1, vmMat(0xb8bcc2), 0, 0.07, 0.6);        // muzzle brake
    vmBox(g, 0.04, 0.04, 0.02, vmMat(0x0b3a42, 0x38f0ff), 0, 0.16, -0.15); // hot sight
  }
}

// twin bronze tubes + pump; MK2 one barrel band, MK3 three
function vmWScatter(g, lvl) {
  const wood = vmMat(0x54401f), band = vmMat(0x33363a);
  const bronze = vmMat(0x6a4f30);
  for (const s of [1, -1]) vmCyl(g, 0.05, 0.05, 0.72, bronze, 0, 0.05 + s * 0.055, 0.08, 'z');
  vmBox(g, 0.13, 0.19, 0.28, vmMat(0x22252a), 0, 0.03, -0.3);        // receiver
  vmBox(g, 0.1, 0.2, 0.16, wood, 0, -0.15, -0.44, 0.35);             // grip stock
  vmBox(g, 0.12, 0.09, 0.2, wood, 0, -0.07, 0.12);                   // pump slide
  vmBox(g, 0.03, 0.04, 0.03, lvl >= 3 ? vmMat(0x553311, 0xffaa33) : vmMat(0xb8bcc2),
    0, 0.17, 0.42);                                                  // bead sight
  if (lvl >= 2) vmBox(g, 0.13, 0.24, 0.06, band, 0, 0.05, 0.24);     // barrel band
  if (lvl >= 3) {
    vmBox(g, 0.13, 0.24, 0.06, band, 0, 0.05, 0.02);                 // second band
    vmBox(g, 0.13, 0.24, 0.06, band, 0, 0.05, 0.4);                  // muzzle band
  }
}

// long rod with cyan coils; MK2 an extra coil, MK3 a glowing capacitor
function vmWRail(g, lvl) {
  const dark = vmMat(0x22252a), rodM = vmMat(0x3a4048);
  vmBox(g, 0.14, 0.17, 0.4, dark, 0, 0.02, -0.3);                    // receiver
  vmBox(g, 0.08, 0.19, 0.11, dark, 0, -0.15, -0.38, 0.15);           // grip
  vmCyl(g, 0.024, 0.024, 0.68, rodM, 0, 0.06, 0.24, 'z');            // rail rod
  vmCyl(g, 0.035, 0.02, 0.09, rodM, 0, 0.06, 0.6, 'z');              // emitter tip
  const coilM = vmMat(0x224448, 0x38f0ff);
  for (let i = 0; i < (lvl === 1 ? 2 : 3); i++)
    vmRing(g, 0.07, 0.018, coilM, 0, 0.06, 0.02 + i * 0.18, 12);     // coil rings
  if (lvl >= 3) vmCyl(g, 0.055, 0.055, 0.16, vmMat(0x0b3a42, 0x38f0ff),
    0, 0.15, -0.2, 'z');                                             // capacitor
}

// fat olive tube + drum; MK2 bigger drum, MK3 shoulder stock + hot sight
function vmWThumper(g, lvl) {
  const olive = vmMat(0x4a5238), oliveD = vmMat(0x3a4030), dark = vmMat(0x22252a);
  vmCyl(g, 0.105, 0.105, 0.55, olive, 0, 0.05, 0.1, 'z');            // launch tube
  vmCyl(g, 0.115, 0.115, 0.07, dark, 0, 0.05, 0.36, 'z');            // muzzle collar
  vmBox(g, 0.13, 0.16, 0.24, oliveD, 0, 0.03, -0.3);                 // receiver
  const drumR = lvl >= 2 ? 0.17 : 0.13;
  vmCyl(g, drumR, drumR, lvl >= 2 ? 0.11 : 0.09, oliveD, 0, -0.08, -0.05, 'x'); // drum
  vmBox(g, 0.09, 0.19, 0.11, dark, 0, -0.14, -0.34, 0.15);           // grip
  vmBox(g, 0.07, 0.13, 0.09, dark, 0, -0.09, 0.22);                  // foregrip
  if (lvl >= 3) {
    vmBox(g, 0.09, 0.12, 0.28, dark, 0, 0.03, -0.54);                // shoulder stock
    vmBox(g, 0.11, 0.17, 0.05, oliveD, 0, 0.03, -0.7);               // butt pad
    vmBox(g, 0.04, 0.04, 0.02, vmMat(0x553311, 0xffaa33), 0, 0.17, 0.3); // hot sight
  }
}

export function makeVariantModel(kind, lvl) {
  const L = Math.max(1, Math.min(3, Math.round(lvl) || 1));
  const g = new THREE.Group();
  const build = {
    engine: vmEngine, tires: vmTires, brakes: vmBrakes, armour: vmArmour,
    gun: vmGun, focus: vmFocus,
    'w:pistol': vmWPistol, 'w:smg': vmWSmg, 'w:scatter': vmWScatter,
    'w:rail': vmWRail, 'w:thumper': vmWThumper,
  }[kind];
  if (build) build(g, L);
  else vmBox(g, 0.4, 0.4, 0.4, vmMat(0x22252a));                     // unknown: crate
  // centre on the origin, cap the footprint for the turntable camera
  const bb = new THREE.Box3().setFromObject(g);
  const c = bb.getCenter(new THREE.Vector3());
  const size = bb.getSize(new THREE.Vector3());
  const d = Math.max(size.x, size.y, size.z);
  const root = new THREE.Group();
  g.position.set(-c.x, -c.y, -c.z);
  root.add(g);
  if (d > 1.05) root.scale.setScalar(1.05 / d);
  return root;
}