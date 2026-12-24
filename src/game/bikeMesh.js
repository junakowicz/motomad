import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { S as X, Skin, rng, cut, dent, thick, slab, bolted, wrapped, clampOn, jerry, bedroll, ammoBox, lampCan, loom, noise3, stud } from './scrap.js';
import { grunge, maskMotion } from './materials.js';
import { buildRider } from './rider.js';
import { buildGun } from './guns.js';

// Procedural motorcycle + rider, asset-free but sculpted: lofted bodywork,
// swept pipes and turned metal, all merged into a handful of meshes that share
// one aged material per machine.
//
// Built facing +Z, pivot at the ground contact point. The machine is jointed the
// way a real one is: root > chassis > steering head > sliding fork legs > wheel,
// and chassis > swingarm > wheel. poseBike() works the suspension.
// createBikeMesh -> { group, chassis, rig, wheels[front,rear], rider, tailOffset, mat, style }

const RAKE = 0.425;

function machineMat() {
  return grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    { attr: true, local: true, amt: 0.95, dust: 0.3, scale: 1.1, bump: 0.0012, worn: true });
}

const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

// resprayed years ago with whatever was left in the tin: the hue survives, the shine does not
function faded(c, k = 0.8) { const q = new THREE.Color(c), h = {}; q.getHSL(h); q.setHSL(h.h, h.s * k, Math.min(0.4, h.l * 0.54 + 0.01)); return mix(q.getHex(), 0x33271b, 0.2); }

function palette(colors) {
  return {
    paint: fin(faded(colors.body), 0.62, 0.05, 0.3, 0, 1), accent: fin(faded(colors.accent, 0.5), 0.68, 0.05, 0.3, 0, 1),
    alloy: fin(0x6f7072, 0.55, 0.85, 0.34), chrome: fin(0x96958f, 0.32, 0.95, 0.34), steel: fin(0x4c4a48, 0.55, 0.8, 0.58),
    cast: fin(0x2f2f30, 0.62, 0.65, 0.4), gold: fin(0x6e6350, 0.45, 0.85, 0.36), dark: fin(0x1a1a1a, 0.72, 0.1, 0.2),
    carbon: fin(0x191918, 0.6, 0.2, 0.2), rubber: fin(0x161514, 0.92, 0, 0), seat: fin(0x241a12, 0.85, 0, 0),
    burnt: fin(0x5c4535, 0.55, 0.8, 0.72), glass: fin(0x12161a, 0.2, 0.3, 0),
    tail: fin(0xc81c10, 0.4, 0, 0, 3.4), lamp: fin(0xffd9a0, 0.3, 0, 0, 1.25),
  };
}

// racing number on a scuffed roundel, cut out of transparency
function numberMat(number, dark = false) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  // brushed on by hand, straight onto the metal, and mostly still there
  g.translate(64, 66); g.rotate(((number * 37) % 11 - 5) * 0.018); g.fillStyle = dark ? '#191613' : '#c9c1ad'; g.font = 'bold 104px "Arial Narrow", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [x, y] of [[0, 0], [2, 1], [-1, 2]]) g.fillText(String(number), x, y); g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-out'; const r = rng(number);
  for (let i = 0; i < 90; i++) { g.beginPath(); g.ellipse(r() * 128, r() * 128, 1 + r() * 7, 0.5 + r() * 1.5, r() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, color: 0xb4aea2, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
}
function decal(grp, mat, w, x, y, z, rx, ry, rz = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.receiveShadow = true; grp.add(m); return m;
}

const h3i = (i, s) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); };

// ---- wheels ----------------------------------------------------------------
function makeWheel(mat, M, { r = 0.32, w = 0.12, kind = 'sport', discs = 2, rim = M.dark, tape = null, tread = 0 }) {
  const K = new Mold({ worn: true });
  const rr = r - (kind === 'cross' ? 0.075 : 0.07), h = w / 2;
  // carcass: beads, bulging sidewalls and a properly round crown
  const crown = [];
  for (let i = 0; i <= 8; i++) { const a = -1.12 + (2.24 * i) / 8; crown.push([r - 0.05 + 0.05 * Math.cos(a), h * Math.sin(a) / Math.sin(1.12)]); }
  const tyre = turn([[rr, -h * 0.7], [rr + 0.012, -h * 0.9], ...crown, [rr + 0.012, h * 0.9], [rr, h * 0.7]], 48);
  // worn slick strip down the middle, scrubbed blue-grey shoulders
  K.add(tyre, { ...M.rubber, c: (x) => (Math.abs(x) < h * 0.4 ? 0x211f1c : Math.abs(x) < h * 0.85 ? 0x151413 : 0x1e1c19) });
  if (kind === 'cross') {
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2, off = i % 2 ? 0.25 : -0.25;
      for (const [x, t] of [[off * w, 0.0], [h * 0.82, 0.35], [-h * 0.82, -0.35]]) {
        const g = new THREE.BoxGeometry(w * 0.27, 0.03, 0.034); place(g, x, r - Math.abs(t) * 0.05 + 0.004, 0, 0, 0, -t); K.add(place(g, 0, 0, 0, a), M.rubber);
      }
    }
  } else {
    if (!tread) for (let i = 0; i < 26; i++) for (const s of [1, -1]) { // hand-grooved block shoulders: these roads are not roads any more
      if (h3i(i, s) < 0.07) continue; // the odd one torn off
      const g = new THREE.BoxGeometry(h * 0.5, 0.02, 0.042); place(g, s * h * 0.7, r - 0.012, 0, 0, s * 0.3, -s * 0.62); K.add(place(g, 0, 0, 0, ((i + (s > 0 ? 0.5 : 0)) / 26) * Math.PI * 2), M.rubber);
    }
    for (let i = 0; i < 22; i++) for (const s of [1, -1]) { // tread cuts
      const g = new THREE.BoxGeometry(h * 0.8, 0.004, 0.009); place(g, s * h * 0.45, r - 0.0065, 0, 0, s * 0.75, -s * 0.42); K.add(place(g, 0, 0, 0, ((i + (s > 0 ? 0.5 : 0)) / 22) * Math.PI * 2), fin(0x050505, 1));
    }
  }
  if (tread && kind !== 'cross') for (let i = 0; i < 24; i++) { // fresh-cut blocks right across, deeper each level
    const t = 0.007 + tread * 0.0024, W = w * 0.25;
    for (const [x, o, tilt] of [[-w * 0.15, 0, 0], [w * 0.15, 0.5, 0], [-h * 0.8, 0.5, 0.5], [h * 0.8, 0, -0.5]]) { const g = new THREE.BoxGeometry(W, t * 2, 0.05); place(g, x, r - (tilt ? 0.012 : 0.001) , 0, 0, 0, tilt); K.add(place(g, 0, 0, 0, ((i + o) / 24) * 6.283), M.rubber); }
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
    K.add(turn([[R * 0.68, x - 0.0025], [R, x - 0.0025], [R, x + 0.0025], [R * 0.68, x + 0.0025], [R * 0.68, x - 0.0025]], 36), { ...M.chrome, r: 0.42, c: (a, y, z) => (Math.hypot(y, z) < R * 0.74 || Math.hypot(y, z) > R * 0.985 ? 0x5a3a26 : 0x85827c) });
    for (let i = 0; i < 6; i++) K.add(place(new THREE.BoxGeometry(0.005, R * 0.75, 0.016), x, 0, 0, (i / 6) * Math.PI), M.gold);
  }
  const m = K.mesh(mat), g = new THREE.Group(); g.add(m); g.userData.spec = { r, w, kind, discs, rim, tape }; return g;
}

// tyre-hugging mudguard: a curved sheet around the axle
function guard(cy, cz, r, w, a0, a1, drop = 0.05) {
  return sheet((u, v) => { // u across, v around (0 = up, + = forward)
    const a = a0 + (a1 - a0) * v, s = u * 2 - 1, end = Math.min(1, Math.min(v, 1 - v) * 6 + 0.45), R = r - Math.pow(Math.abs(s), 2.6) * drop;
    return [s * w * end, cy + Math.cos(a) * R, cz + Math.sin(a) * R];
  }, 10, 16);
}

function forks(K, L, M, { usd = true, top = 0.98, x = 0.1, ay = 0.32, az = 0.72, tubeF, slideF }) {
  const dir = (y) => az - (y - ay) * Math.tan(RAKE);
  for (const s of [1, -1]) {
    K.add(rod([s * x, 0.6, dir(0.6)], [s * x, top, dir(top)], usd ? 0.029 : 0.023, 14), tubeF);
    L.add(rod([s * x, ay + 0.02, dir(ay + 0.02)], [s * x, 0.7, dir(0.7)], usd ? 0.021 : 0.03, 14), slideF);
    K.add(turn([[0.03, -0.012], [0.034, -0.008], [0.034, 0.008], [0.03, 0.012]], 14, 'y').rotateX(-RAKE).translate(s * x, 0.6, dir(0.6)), M.dark);
    L.add(rbox(0.045, 0.1, 0.06, 0.014, s * x, ay + 0.025, dir(ay + 0.025), -RAKE), M.cast); // axle foot
    L.add(turn([[0.001, -0.012], [0.016, -0.012], [0.016, 0.012], [0.001, 0.012]], 10).translate(s * (x + 0.03), ay, az), M.steel);
  }
  for (const y of [top - 0.02, top - 0.15]) { K.add(rbox(x * 2 + 0.07, 0.03, 0.075, 0.012, 0, y, dir(y) - 0.012, -RAKE), M.cast); }
  L.add(rod([-x, ay, az], [x, ay, az], 0.012), M.steel);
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

function drive(C, K, M, { py = 0.42, pz = -0.2, ay = 0.32, az = -0.68, x = 0.085, f }) { // swingarm, sprocket, chain, shock
  for (const s of [1, -1]) {
    K.add(loft([[pz, s * (x + 0.005), py, 0.022, 0.045, 0.6], [pz - 0.18, s * (x + 0.03), py - 0.015, 0.02, 0.048, 0.6], [az + 0.08, s * (x + 0.035), ay + 0.01, 0.017, 0.034, 0.6], [az - 0.07, s * (x + 0.035), ay, 0.015, 0.03, 0.6]], { seg: 12, sub: 3 }), f);
    K.add(turn([[0.001, 0], [0.018, 0], [0.018, s * 0.016], [0.001, s * 0.018]], 8).translate(s * (x + 0.05), ay, az), M.steel);
  }
  K.add(rbox(x * 2, 0.07, 0.07, 0.02, 0, py - 0.01, pz - 0.06), f);
  const cx = -(x + 0.012), R = 0.095, q = 0.035;
  K.add(turn([[R * 0.6, cx - 0.003], [R, cx - 0.003], [R, cx + 0.003], [R * 0.6, cx + 0.003]], 30).translate(0, ay, az), M.steel);
  K.add(tube([[cx, ay + R, az], [cx, py - 0.05 + q, pz + 0.06], [cx, py - 0.05, pz + 0.06 + q], [cx, py - 0.05 - q, pz + 0.05], [cx, ay - R, az], [cx, ay, az - R], [cx, ay + R, az]], 0.0075, 60, 5), fin(0x3a2c20, 0.6, 0.7, 0.5));
  const sx = 0, a = [sx, 0.72, -0.3], b = [sx, 0.42, -0.31]; C.add(rod(a, b, 0.02, 10), M.dark);
  C.add(tube(Array.from({ length: 41 }, (_, i) => { const t = i / 40, w = t * 6 * 6.283; return [Math.cos(w) * 0.036, 0.69 - t * 0.2, -0.302 + Math.sin(w) * 0.036]; }), 0.0065, 120, 5), fin(0x5c2a1e, 0.6, 0.4, 0.6));
}

const cable = (K, M, pts, r = 0.0055) => K.add(tube(pts, r, 14, 5), M.rubber);

// ---- shared salvage bits -----------------------------------------------------
const ODD = [0x5a6350, 0x77705f, 0x6b3a28, 0x465561, 0x857344, 0x6a6a66];
const oddPaint = (r) => fin(ODD[Math.floor(r() * ODD.length)], 0.7, 0.05, 0.4, 0, 1);
const HP = Math.PI / 2;

// a number brushed onto whatever plate is there to carry it
function numPlate(K, grp, nm, [x, y, z], s, f, w, h, seed, tilt = 0) {
  bolted(K, w, h, seed, f, X.bolt, [x, y, z, 0, s * HP, tilt], { bend: 0.006 });
  decal(grp, nm, Math.min(w, h) * 0.84, x + s * 0.0045, y, z, 0, s * HP, tilt);
}
function podFilter(K, x, y, z, s) { // cone filter jammed straight on the carb
  K.add(rod([x + s * 0.004, y, z], [x * 0.55, y - 0.005, z + 0.16], 0.021, 10), X.bolt); K.add(rbox(0.05, 0.07, 0.06, 0.01, x * 0.8, y - 0.012, z + 0.06), X.plate);
  K.add(turn([[0.02, 0], [0.024, 0.012], [0.04, 0.016], ...Array.from({ length: 9 }, (_, i) => [0.038 - i * 0.0012 - (i % 2) * 0.004, 0.02 + i * 0.006]), [0.027, 0.074], [0.001, 0.076]].map(([a, b]) => [a, s * b]), 20).translate(x, y, z), fin(0x4a2a20, 0.9, 0, 0.2));
  K.add(turn([[0.041, 0.012], [0.043, 0.012], [0.043, 0.022], [0.041, 0.022]].map(([a, b]) => [a, s * b]), 18).translate(x, y, z), X.bolt);
}

// ---- superbike: what is left of one ------------------------------------------
function buildSportBody(R, grp, mat, M, number) {
  const { K, S, L, A: W } = R, r = rng(number), P = M.paint, A = M.accent, odd = oddPaint(r), side = number % 2 ? 1 : -1; // which flank kept its fairing
  forks(S, L, M, { top: 1.0, tubeF: M.gold, slideF: M.chrome });
  caliper(L, M, 0.078, 0.33, 0.585, 0.5, M.cast); caliper(L, M, -0.078, 0.33, 0.585, 0.5, M.steel);
  L.add(thick(dent(cut(guard(0.32, 0.72, 0.356, 0.078, -1.0, 0.75), (x, y, z) => 0.94 - z + (noise3(x * 40, y * 30, 3) - 0.5) * 0.05), number, 0.004, 14)), P);
  for (const s of [1, -1]) { L.add(rod([s * 0.074, 0.62, 0.58], [s * 0.1, 0.48, 0.65], 0.006, 6), M.steel); L.add(rod([s * 0.076, 0.6, 0.86], [s * 0.1, 0.36, 0.72], 0.005, 6), M.steel); }

  // face: two lamps off two different wrecks behind a cut steel screen
  lampCan(S, M, -0.055, 0.865, 0.64, 0.078, true); lampCan(S, M, 0.092, 0.835, 0.625, 0.055, number % 3 === 1);
  S.add(rod([-0.16, 0.8, 0.53], [0.16, 0.8, 0.53], 0.009, 6), M.steel); for (const s of [1, -1]) S.add(rod([s * 0.1, 0.8, 0.53], [s * 0.1, 0.84, 0.48], 0.008, 6), M.steel);
  bolted(S, 0.29, 0.2, number + 5, X.plate, X.bolt, [0, 1.035, 0.53, -0.62, 0, 0.03], { bend: 0.035, chop: 0.4 });
  S.add(place(slab(0.15, 0.075, number + 8, { bend: 0.01 }), 0.055, 1.02, 0.549, -0.62, 0, -0.12), A);
  for (const s of [1, -1]) S.add(rod([s * 0.1, 0.96, 0.55], [s * 0.1, 0.94, 0.45], 0.006, 6), M.steel);
  S.add(turn([[0.001, 0.012], [0.034, 0.01], [0.04, 0], [0.038, -0.035], [0.001, -0.04]], 18, 'y').rotateX(-0.5).translate(-0.04, 1.02, 0.44), M.cast); S.add(turn([[0.001, 0.0135], [0.033, 0.0115]], 18, 'y').rotateX(-0.5).translate(-0.04, 1.02, 0.44), fin(0xa39a80, 0.4));
  loom(S, [-0.05, 0.86, 0.56], [0.03, 0.97, 0.42], number + 2, 3, 0.03);

  // the flank that survived: top half of a race fairing, torn off below
  const panel = (s, u, v) => {
    const y = 0.93 - v * 0.63, lead = 0.62 - v * 0.34 + Math.sin(v * 3.1) * 0.05, trail = 0.18 - v * 0.24 - Math.sin(v * 3.14) * 0.1, z = lead + (trail - lead) * u;
    return [s * (0.186 + 0.018 * Math.sin(v * 2.6 + 0.4) - 0.012 * Math.cos(u * 3.14) - (v > 0.38 && v < 0.6 ? 0.012 * Math.sin((v - 0.38) / 0.22 * Math.PI) : 0)), y, z];
  };
  const torn = (x, y, z) => Math.min(y - 0.575 - (z - 0.2) * 0.28 - (noise3(z * 17, y * 9, number) - 0.5) * 0.1 - (noise3(z * 70, 1, number) - 0.5) * 0.025, 0.55 - z + (noise3(y * 16, 4, number) - 0.5) * 0.07);
  const hits = [[side * 0.2, 0.74, 0.3, 0.06, 0.014], [side * 0.2, 0.85, 0.12, 0.04, 0.01]], q = { 1: 1, '-1': -1 }[side];
  K.add(thick(dent(cut(sheet((u, v) => panel(q, u, v), 30, 34), torn), number, 0.004, 11, hits), 0.0035), P);
  const flash = (d0, d1) => sheet((u, w) => { const d = d0 + (d1 - d0) * w; let v = 0.6; const uu = 0.012 + u * 0.976;
    for (let i = 0; i < 12; i++) { const lead = 0.62 - v * 0.34 + Math.sin(v * 3.1) * 0.05, trail = 0.18 - v * 0.24 - Math.sin(v * 3.14) * 0.1, z = lead + (trail - lead) * uu; v += ((0.93 - (0.56 + (z - 0.2) * 0.7 + d)) / 0.63 - v) * 0.6; }
    const p = panel(q, uu, Math.min(0.99, Math.max(0.01, v))); p[0] += q * 0.0045; return p; }, 34, 5);
  K.add(dent(cut(flash(0, 0.06), torn), number, -0.004, 11, hits.map((k) => [...k.slice(0, 4), -k[4]])), A);
  const sk = new Skin([sheet((u, v) => panel(q, u, v), 18, 20)]);
  sk.patch(K, X.plate, [q * 0.4, 0.72, 0.22], [-q, 0, 0], 0.15, 0.1, 0.2, { bolt: X.bolt, seed: number, lift: 0.007 });
  for (const [y, z] of [[0.86, 0.42], [0.66, 0.4]]) K.add(rod([q * 0.19, y, z], [q * 0.1, y - 0.02, z - 0.06], 0.007, 6), M.steel);
  // the other one: nothing but bolted offcuts on a rail
  K.add(tube([[-q * 0.08, 0.86, 0.38], [-q * 0.18, 0.82, 0.34], [-q * 0.188, 0.72, 0.1], [-q * 0.13, 0.62, -0.1]], 0.009, 14, 6), M.steel);
  bolted(K, 0.3, 0.13, number + 11, odd, X.bolt, [-q * 0.2, 0.79, 0.22, 0, -q * HP, q * 0.24], { bend: 0.01 });
  bolted(K, 0.17, 0.16, number + 14, X.rusty, X.bolt, [-q * 0.196, 0.68, 0.33, 0, -q * HP, q * 0.1], { bend: 0.008 });

  // trellis frame, repaired more than once
  for (const s of [1, -1]) {
    const T = [[s * 0.045, 0.9, 0.4], [s * 0.125, 0.84, 0.24], [s * 0.142, 0.7, 0.0], [s * 0.118, 0.46, -0.2]], B = [[s * 0.045, 0.78, 0.44], [s * 0.13, 0.7, 0.26], [s * 0.145, 0.55, 0.02], [s * 0.12, 0.44, -0.18]];
    K.add(tube(T, 0.0165, 18, 8), M.steel); K.add(tube(B, 0.0145, 18, 8), M.steel);
    for (const [a, b] of [[0, 1], [1, 1], [1, 2], [2, 2], [2, 3]]) { const m = (p, o) => { const e = p[o], f = p[Math.min(3, o + 1)]; return o === 1 || o === 2 ? e : [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2, (e[2] + f[2]) / 2]; }; K.add(rod(m(T, a), m(B, b), 0.0095, 6), M.steel); }
    for (const p of [T[1], T[2], B[1], B[2]]) K.add(turn([[0.016, -0.007], [0.0205, -0.003], [0.021, 0.003], [0.016, 0.007]], 10, 'z').translate(...p), X.weld);
    K.add(place(slab(0.13, 0.075, number + s, { bend: 0.003, chop: 0.5 }), s * 0.155, 0.62, 0.02, 0, s * HP, s * 0.75), X.plate); // gusset
    K.add(tube([[s * 0.11, 0.7, -0.12], [s * 0.1, 0.8, -0.45], [s * 0.055, 0.915, -0.86]], 0.0125, 12, 8), M.steel);
    K.add(tube([[s * 0.11, 0.5, -0.22], [s * 0.1, 0.72, -0.5], [s * 0.07, 0.875, -0.72]], 0.0105, 10, 8), M.steel);
  }
  lump(K, M, { y: 0.45 }); podFilter(K, 0.12, 0.6, -0.1, 1); podFilter(K, -0.12, 0.6, -0.1, -1);
  K.add(rbox(0.25, 0.22, 0.035, 0.008, 0, 0.56, 0.36, -0.28), M.dark);
  for (let i = 0; i < 9; i++) K.add(rbox(0.23, 0.006, 0.01, 0.002, 0, 0.475 + i * 0.02, 0.354 + i * 0.0058 + 0.021, -0.28), M.steel);
  for (let i = 0; i < 6; i++) K.add(rod([-0.115 + i * 0.046, 0.455, 0.37], [-0.115 + i * 0.046, 0.665, 0.43], 0.0028, 4), X.bolt); // stone guard
  K.add(tube([[0.1, 0.66, 0.38], [0.15, 0.7, 0.28], [0.13, 0.62, 0.14]], 0.014, 12, 8), M.rubber); K.add(tube([[-0.1, 0.46, 0.33], [-0.15, 0.42, 0.24], [-0.12, 0.42, 0.12]], 0.013, 12, 8), M.rubber);
  // bash plate instead of a belly pan
  K.add(thick(dent(cut(sheet((u, v) => { const a = (u * 2 - 1) * 1.2, w = 0.13 * (1 - 0.25 * v); return [Math.sin(a) * w, 0.27 - Math.cos(a) * 0.07 + (v < 0.25 ? (0.25 - v) * 0.5 : 0), 0.3 - v * 0.42]; }, 18, 12), (x, y, z) => z + 0.11 + (noise3(x * 30, 2, z * 9) - 0.5) * 0.05), number + 1, 0.005, 14), 0.005), X.plate);
  drive(K, W, M, { f: M.steel });

  // tank: the one piece everybody keeps. Dented, patched, strapped down
  const tk = [[0.36, 0, 0.9, 0.07, 0.045, 0.72], [0.3, 0, 0.91, 0.12, 0.078, 0.68], [0.18, 0, 0.915, 0.148, 0.096, 0.66], [0.04, 0, 0.9, 0.138, 0.096, 0.68], [-0.1, 0, 0.87, 0.1, 0.08, 0.74], [-0.19, 0, 0.845, 0.08, 0.048, 0.8]];
  const tank = dent(loft(tk, { seg: 36, sub: 6 }), number, 0.004, 10, [[0.13, 0.95, 0.2, 0.05, 0.016], [-0.12, 0.93, 0.05, 0.06, 0.018], [0.05, 1.01, 0.1, 0.04, 0.008]]), ts = new Skin([tank]);
  ts.patch(K, X.plate, [0.3, 0.99, 0.2], [-1, -0.45, 0], 0.1, 0.075, 0.2, { bolt: X.bolt, seed: number + 2 }).patch(K, odd, [-0.3, 0.98, 0.12], [1, -0.4, 0], 0.13, 0.08, -0.25, { bolt: X.bolt, seed: number + 4 });
  ts.patch(K, X.leather, [0.055, 1.3, 0.07], [0, -1, 0], 0.034, 0.46, 0, { nu: 3, nv: 26, chop: 0, t: 0.003 });
  ts.bead(K, X.weld, [[0.3, 0.9, 0.3], [0.3, 0.885, 0.15], [0.3, 0.87, -0.05]], [-1, 0, 0]).bead(K, X.weld, [[-0.3, 0.9, 0.3], [-0.3, 0.885, 0.15], [-0.3, 0.87, -0.05]], [1, 0, 0]);
  K.add(tank, P);
  K.add(turn([[0.042, 0], [0.042, 0.012], [0.03, 0.018], [0.001, 0.018]], 12, 'y').rotateX(0.06).translate(-0.03, 1.006, 0.17), X.rusty);

  // seat: split vinyl, taped; tail hacked off short with a roll tied on
  K.add(dent(loft([[-0.12, 0, 0.8, 0.08, 0.03, 0.8], [-0.2, 0, 0.8, 0.115, 0.036, 0.8], [-0.42, 0, 0.812, 0.135, 0.04, 0.75], [-0.6, 0, 0.86, 0.12, 0.045, 0.8]], { seg: 24, sub: 5 }), number, 0.005, 20), M.seat);
  for (const z of [-0.28, -0.47]) K.add(loft([[z, 0, z < -0.4 ? 0.822 : 0.805, 0.136, 0.044, 0.75], [z - 0.05, 0, z < -0.4 ? 0.832 : 0.808, 0.138, 0.044, 0.75]], { seg: 20, sub: 1 }), X.tape);
  K.add(thick(dent(cut(loft([[-0.42, 0, 0.8, 0.14, 0.035, 0.7], [-0.54, 0, 0.845, 0.14, 0.05, 0.66], [-0.7, 0, 0.905, 0.115, 0.046, 0.66], [-0.86, 0, 0.95, 0.08, 0.03, 0.7], [-0.9, 0, 0.955, 0.07, 0.02, 0.7]], { seg: 28, sub: 5 }), (x, y, z) => y - 0.83 - (-0.5 - z) * 0.3 + (noise3(z * 20, x * 10, 5) - 0.5) * 0.03), number + 3, 0.004, 13), 0.003), P);
  if (!R.bare) { bedroll(K, 0, 1.0, -0.71, 0.36, 0.062, number); K.add(tube([[0.15, 0.94, -0.7], [0.1, 0.87, -0.74], [0.08, 0.86, -0.7]], 0.004, 8, 4), X.rope); K.add(tube([[-0.15, 0.94, -0.7], [-0.1, 0.87, -0.74], [-0.08, 0.86, -0.7]], 0.004, 8, 4), X.rope); }
  K.add(rbox(0.095, 0.03, 0.02, 0.006, 0.0, 0.935, -0.912, 0.1), M.dark); K.add(rbox(0.075, 0.02, 0.012, 0.004, 0.0, 0.936, -0.922, 0.1), M.tail);
  K.add(tube([[0, 0.9, -0.84], [0.004, 0.8, -0.93], [0.012, 0.7, -0.96]], 0.007, 8, 6), M.steel);
  K.add(place(slab(0.15, 0.1, number + 21, { bend: 0.01, chop: 0.1 }), 0.014, 0.7, -0.975, 0.25, Math.PI, 0.16), fin(0x6f6a58, 0.7, 0.3, 0.7, 0, 1));
  W.add(thick(dent(cut(guard(0.32, -0.68, 0.365, 0.105, -0.4, 0.75, 0.04), (x, y, z) => 1 - 0 * x), 7, 0.004, 14)), X.plate);
  if (number % 3) { jerry(K, [-0.19, 0.73, -0.52, 0.1, 0, 0], number % 3 === 1 ? odd : fin(0x565b42, 0.7, 0.05, 0.45, 0, 1), 0.085, 0.24, 0.18); K.add(rod([-0.1, 0.6, -0.4], [-0.21, 0.605, -0.4], 0.007, 6), M.steel); K.add(rod([-0.1, 0.62, -0.62], [-0.21, 0.6, -0.62], 0.007, 6), M.steel); } else ammoBox(K, [-0.18, 0.74, -0.52, 0.1, 0, 0], X.rusty);

  // headers in rags, a can made from pipe
  for (const x of [-0.075, -0.025, 0.025, 0.075]) wrapped(K, [[x, 0.63, 0.17], [x, 0.57, 0.27], [x * 0.95, 0.4, 0.27], [x * 0.6, 0.27, 0.17], [x * 0.3, 0.24, 0.02]], 0.0155, 18, 46);
  const ep = [[0, 0.24, 0.02], [0.04, 0.235, -0.14], [0.12, 0.29, -0.3], [0.165, 0.4, -0.42]]; K.add(tube(ep, 0.026, 18, 10), M.burnt); clampOn(K, ep, 0.026, 0.35); clampOn(K, ep, 0.026, 0.94);
  K.add(dent(turn([[0.024, -0.36], [0.05, -0.39], [0.05, -0.5], [0.053, -0.505], [0.053, -0.52], [0.05, -0.525], [0.05, -0.69], [0.03, -0.71], [0.03, -0.75], [0.024, -0.75], [0.024, -0.7]].map(([a, b]) => [a, -b]), 20, 'z').rotateY(Math.PI), number, 0.004, 16).rotateX(0.42).translate(0.172, 0.21, -0.025), X.rusty);
  K.add(rbox(0.008, 0.12, 0.03, 0.003, 0.145, 0.53, -0.52), M.steel);

  for (const s of [1, -1]) {
    S.add(rod([s * 0.1, 0.965, 0.445], [s * 0.3, 0.99, 0.4], 0.0115, 8), M.steel); S.add(tube([[s * 0.2, 0.978, 0.422], [s * 0.255, 0.985, 0.41], [s * 0.31, 0.992, 0.398]], (t) => 0.0165 + 0.0025 * ((t * 11) % 1), 44, 9), X.leather);
    S.add(tube([[s * 0.17, 0.98, 0.45], [s * 0.22, 0.985, 0.475], [s * (0.3 - (s > 0 ? 0.03 : 0)), 0.985, 0.46]], 0.0055, 8, 6), M.steel);
    K.add(rbox(0.09, 0.012, 0.03, 0.004, s * 0.215, 0.39, -0.18), M.steel); K.add(rbox(0.01, 0.16, 0.05, 0.004, s * 0.16, 0.45, -0.2, 0.4), M.cast);
    cable(K, M, [[s * 0.17, 0.98, 0.45], [s * 0.17, 0.9, 0.57], [s * 0.12, 0.7, 0.57], [s * 0.085, 0.4, 0.6]]);
  }
  loom(K, [0.06, 0.82, 0.36], [0.13, 0.52, 0.1], number, 4, 0.06); loom(K, [-0.08, 0.78, -0.2], [-0.11, 0.47, 0.02], number + 1, 3, 0.05);
  const nm = numberMat(number); numPlate(K, grp, nm, [0.202, 0.52, 0.2], 1, X.plate, 0.17, 0.15, number + 31, 0.08); numPlate(K, grp, nm, [-0.2, 0.53, 0.18], -1, odd, 0.17, 0.15, number + 33, -0.1);
  for (const s of [1, -1]) K.add(rod([s * 0.2, 0.54, 0.17], [s * 0.12, 0.54, 0.12], 0.007, 6), M.steel);
}

// ---- motocrosser: farm-fixed ---------------------------------------------------
function buildCrossBody(R, grp, mat, M, number) {
  const { K, S, L, A: W } = R, r = rng(number), P = M.paint, A = M.accent, odd = oddPaint(r), q = number % 2 ? 1 : -1;
  forks(S, L, M, { top: 1.08, tubeF: M.gold, slideF: M.chrome });
  caliper(L, M, 0.075, 0.34, 0.6, 0.5, M.cast);
  for (const s of [1, -1]) L.add(thick(dent(cut(sheet((u, v) => { const a = (u * 2 - 1) * 1.2, y = 0.36 + v * 0.26, z = 0.72 - (y - 0.32) * 0.4523; return [s * (0.1 + Math.cos(a) * 0.036), y, z + Math.sin(a) * 0.045 + 0.014]; }, 10, 14), (x, y) => (s === q ? 1 : 0.55 - y + (noise3(x * 60, y * 20, 1) - 0.5) * 0.06)), s + 4, 0.003, 18), 0.003), s === q ? A : X.plate);
  // beak: snapped short, stitched back together with wire
  const beakF = (u, v) => { const s = u * 2 - 1, w = 0.05 + 0.05 * Math.sin(Math.min(1, v * 1.25) * 2.6), z = 1.08 - v * 0.68; return [s * w, 0.765 + Math.sin(v * 2.7) * 0.045 - Math.pow(Math.abs(s), 2.4) * 0.03 - (1 - v) * 0.02, z]; };
  const beak = dent(cut(sheet(beakF, 14, 28), (x, y, z) => 0.985 - z + (noise3(x * 45, 3, number) - 0.5) * 0.09), number, 0.004, 12);
  const bs = new Skin([beak]); S.add(thick(beak, 0.0035), P); bs.patch(S, X.plate, [0.02, 1.2, 0.72], [0, -1, 0], 0.11, 0.1, 0.35, { bolt: X.bolt, seed: number });
  for (const z of [0.86, 0.9]) S.add(rod([-0.03, 0.809, z], [0.045, 0.809, z + 0.018], 0.0022, 4), X.bolt);
  // number plate cut from a road sign; caged lamp hung underneath
  S.add(thick(dent(sheet((u, v) => { const s = u * 2 - 1, w = 0.1 - Math.abs(v - 0.4) * 0.05; return [s * w, 1.1 - v * 0.25, 0.545 + v * 0.105 - s * s * 0.03]; }, 12, 12), 3, 0.004, 16, [[0.05, 0.92, 0.6, 0.04, 0.012]])), fin(0x9a8f74, 0.6, 0.1, 0.4, 0, 1));
  lampCan(S, M, 0, 0.865, 0.69, 0.05, true);
  for (const s of [1, -1]) {
    K.add(tube([[s * 0.03, 0.9, 0.42], [s * 0.1, 0.78, 0.2], [s * 0.115, 0.68, -0.08], [s * 0.11, 0.45, -0.2]], 0.021, 16, 10), M.steel);
    K.add(tube([[s * 0.02, 0.84, 0.42], [s * 0.08, 0.5, 0.29], [s * 0.1, 0.26, 0.18], [s * 0.1, 0.25, -0.12], [s * 0.11, 0.43, -0.21]], 0.016, 20, 8), M.steel);
    K.add(tube([[s * 0.1, 0.72, -0.1], [s * 0.09, 0.84, -0.45], [s * 0.05, 0.88, -0.86]], 0.012, 10, 8), M.steel); K.add(tube([[s * 0.11, 0.5, -0.2], [s * 0.09, 0.8, -0.5]], 0.01, 6, 6), M.steel);
    K.add(place(slab(0.11, 0.09, number + s, { bend: 0.002, chop: 0.55 }), s * 0.137, 0.66, -0.06, 0, s * HP, s * 0.5), X.plate);
    for (const p of [[s * 0.1, 0.78, 0.2], [s * 0.112, 0.7, -0.06], [s * 0.09, 0.8, -0.48]]) K.add(turn([[0.018, -0.008], [0.024, -0.003], [0.0245, 0.003], [0.018, 0.008]], 10, 'z').translate(...p), X.weld);
    // crash bar out of water pipe
    K.add(tube([[s * 0.09, 0.6, 0.3], [s * 0.2, 0.55, 0.3], [s * 0.225, 0.42, 0.24], [s * 0.1, 0.3, 0.2]], 0.0105, 20, 8), X.rusty);
    K.add(rbox(0.05, 0.22, 0.12, 0.008, s * 0.115, 0.7, 0.26, -0.2), M.dark); for (let i = 0; i < 6; i++) K.add(rbox(0.052, 0.007, 0.115, 0.002, s * 0.116, 0.62 + i * 0.032, 0.276 - i * 0.0064, -0.2), M.steel);
    if (s === q) { // one real shroud
      const f = (u, v) => { const lead = 0.43 - v * 0.22, trail = -0.06 + v * 0.18, z = lead + (trail - lead) * u, y = 0.93 - v * 0.4 - u * 0.02; return [s * (0.145 + 0.03 * Math.sin((1 - u) * 2.2) * (1 - v * 0.55)), y, z]; }, tear = (x, y, z) => y - 0.575 - (noise3(z * 24, 2, number) - 0.5) * 0.09, hit = [[s * 0.17, 0.78, 0.25, 0.05, 0.014]];
      K.add(thick(dent(cut(sheet(f, 22, 22), tear), number, 0.004, 12, hit), 0.0035), P);
      K.add(dent(cut(sheet((u, v) => { v = 0.05 + v * 0.9; const k = Math.min(0.97, Math.max(0.03, 0.34 + u * 0.2 - v * 0.22 + 0.08)), p = f(k, v); p[0] += s * 0.0045; return p; }, 6, 22), tear), number, 0.004, 12, hit), A);
      new Skin([sheet(f, 14, 14)]).patch(K, X.plate, [s * 0.4, 0.84, 0.07], [-s, 0, 0], 0.1, 0.08, 0.3, { bolt: X.bolt, seed: number + 6, lift: 0.007 });
    } else { // and one beaten out of whatever was lying about
      bolted(K, 0.32, 0.17, number + 9, odd, X.bolt, [s * 0.17, 0.82, 0.2, 0, s * HP, -s * 0.12], { bend: 0.014, chop: 0.5 }); bolted(K, 0.17, 0.13, number + 10, X.rusty, X.bolt, [s * 0.168, 0.7, 0.28, 0, s * HP, s * 0.2], { bend: 0.006 });
    }
    K.add(rbox(0.1, 0.014, 0.045, 0.004, s * 0.22, 0.375, -0.08), M.steel); for (let i = 0; i < 4; i++) K.add(rbox(0.008, 0.012, 0.045, 0.002, s * (0.18 + i * 0.025), 0.386, -0.08), M.steel);
  }
  const tank = dent(loft([[0.33, 0, 0.88, 0.06, 0.04, 0.75], [0.24, 0, 0.9, 0.115, 0.07, 0.68], [0.08, 0, 0.88, 0.12, 0.072, 0.68], [-0.04, 0, 0.86, 0.09, 0.05, 0.75]], { seg: 30, sub: 6 }), number, 0.004, 12, [[0.08, 0.95, 0.12, 0.045, 0.014]]), ts = new Skin([tank]);
  ts.patch(K, X.leather, [-0.05, 1.3, 0.12], [0, -1, 0], 0.03, 0.34, 0, { nu: 3, nv: 20, chop: 0 }).patch(K, X.plate, [0.25, 1.05, 0.05], [-1, -0.8, 0], 0.08, 0.06, 0.2, { bolt: X.bolt, seed: 3 }); K.add(tank, P);
  K.add(turn([[0.034, 0], [0.036, 0.02], [0.03, 0.026], [0.001, 0.026]], 10, 'y').translate(0.02, 0.968, 0.18), X.rusty);
  K.add(dent(loft([[0.12, 0, 0.925, 0.05, 0.02, 0.8], [0.0, 0, 0.9, 0.09, 0.05, 0.75], [-0.3, 0, 0.87, 0.115, 0.05, 0.72], [-0.6, 0, 0.9, 0.11, 0.045, 0.72], [-0.68, 0, 0.915, 0.09, 0.025, 0.8]], { seg: 24, sub: 6 }), number, 0.005, 18), M.seat);
  for (const z of [-0.18, -0.38, -0.53]) K.add(loft([[z, 0, 0.885, 0.117, 0.053, 0.72], [z - 0.045, 0, 0.885, 0.117, 0.053, 0.72]], { seg: 20, sub: 1 }), X.tape);
  K.add(thick(dent(cut(sheet((u, v) => { const s = u * 2 - 1, w = 0.115 - v * 0.03; return [s * w, 0.9 + v * 0.1 - Math.pow(v, 3) * 0.02 - Math.pow(Math.abs(s), 2.5) * 0.045, -0.6 - v * 0.44]; }, 14, 16), (x, y, z) => z + 0.94 + (noise3(x * 40, 8, number) - 0.5) * 0.08), number + 2, 0.004, 13)), P);
  // rebar rack and a roll
  for (const s of [1, -1]) { K.add(tube([[s * 0.09, 0.84, -0.5], [s * 0.115, 0.95, -0.62], [s * 0.115, 0.995, -0.94]], (t) => 0.0065 + 0.0008 * Math.sin(t * 260), 60, 6), X.rusty); } for (const z of [-0.7, -0.8, -0.92]) K.add(rod([-0.115, 0.975 + (-0.7 - z) * 0.07, z], [0.115, 0.975 + (-0.7 - z) * 0.07, z], 0.0055, 6), X.rusty);
  if (!R.bare) { bedroll(K, 0, 1.05, -0.79, 0.34, 0.062, number); }
  K.add(rbox(0.075, 0.028, 0.02, 0.006, 0, 0.955, -0.95, 0.2), M.dark); K.add(rbox(0.06, 0.02, 0.012, 0.004, 0, 0.955, -0.963, 0.2), M.tail);
  lump(K, M, { y: 0.44, z: 0.02, tilt: 0.12 }); podFilter(K, -0.11, 0.62, -0.1, -1);
  K.add(thick(dent(sheet((u, v) => { const a = (u * 2 - 1) * 1.1; return [Math.sin(a) * 0.14, 0.275 - Math.cos(a) * 0.05 + Math.pow(1 - v, 3) * 0.12, 0.25 - v * 0.4]; }, 14, 12), 5, 0.006, 15), 0.005), X.plate);
  drive(K, W, M, { f: M.steel, x: 0.08 });
  const pipe = [[0.03, 0.6, 0.12], [0.06, 0.54, 0.26], [0.13, 0.4, 0.3], [0.165, 0.42, 0.14], [0.155, 0.58, 0.0], [0.145, 0.68, -0.18], [0.14, 0.72, -0.34]];
  K.add(dent(tube(pipe, (t) => 0.02 + 0.043 * Math.pow(Math.sin(Math.min(1, t * 1.12) * Math.PI), 1.5) + (Math.abs((t * 9) % 1 - 0.5) > 0.47 ? 0.002 : 0), 80, 14), number, 0.004, 16), X.rusty); clampOn(K, pipe, 0.021, 0.02); clampOn(K, pipe, 0.024, 0.93);
  const can = [[0.142, 0.727, -0.33], [0.142, 0.768, -0.62]]; wrapped(K, can, 0.036, 16, 60); K.add(rod(can[1], [0.142, 0.78, -0.68], 0.018, 10), M.burnt);
  S.add(tube([[-0.36, 1.05, 0.36], [-0.22, 1.07, 0.4], [-0.09, 1.07, 0.42], [0, 1.065, 0.42], [0.09, 1.07, 0.42], [0.22, 1.07, 0.4], [0.36, 1.05, 0.36]], 0.0125, 24, 8), M.steel);
  S.add(tube([[-0.14, 1.12, 0.415], [0, 1.12, 0.417], [0.14, 1.12, 0.415]], (t) => 0.019 + 0.003 * ((t * 9) % 1), 50, 9), X.wrap);
  for (const s of [1, -1]) {
    S.add(rod([s * 0.1, 1.07, 0.42], [s * 0.14, 1.12, 0.415], 0.009, 6), M.steel); S.add(tube([[s * 0.25, 1.067, 0.39], [s * 0.31, 1.059, 0.375], [s * 0.37, 1.049, 0.357]], (t) => 0.0165 + 0.003 * ((t * 10) % 1), 44, 9), X.leather);
    S.add(thick(dent(cut(sheet((u, v) => { const a = u * 1.5; return [s * (0.37 - Math.sin(a) * 0.17), 1.115 - v * 0.12, 0.37 + Math.sin(u * 2.4) * 0.085]; }, 16, 8), (x, y) => (s === q ? 1 : 0.1) * 0.2 + y - 1.03 - (noise3(x * 30, 2, 2) - 0.5) * 0.03), s + 9, 0.004, 16)), s === q ? P : X.plate);
    cable(K, M, [[s * 0.2, 1.07, 0.43], [s * 0.15, 1.0, 0.56], [s * 0.13, 0.8, 0.56], [s * 0.09, 0.42, 0.62]]);
  }
  loom(S, [0.02, 0.88, 0.6], [0.06, 1.06, 0.43], number, 3, 0.03); loom(K, [-0.05, 0.84, 0.36], [-0.12, 0.5, 0.05], number + 3, 4, 0.05);
  const nm = numberMat(number, true); decal(R.steer, nm, 0.15, 0, 1.0, 0.597, -0.4, 0);
  numPlate(K, grp, nm, [0.19, 0.83, -0.42], 1, fin(0x8f866f, 0.65, 0.1, 0.4, 0, 1), 0.2, 0.17, number + 41, 0.06);
  if (number % 3) { numPlate(K, grp, nm, [-0.15, 0.8, -0.36], -1, odd, 0.19, 0.17, number + 43, -0.08); jerry(K, [-0.19, 0.72, -0.62, 0.05, 0, 0], fin(0x565b42, 0.7, 0.05, 0.45, 0, 1), 0.085, 0.22, 0.17); K.add(rod([-0.08, 0.62, -0.6], [-0.2, 0.608, -0.62], 0.008, 6), X.rusty); } else numPlate(K, grp, nm, [-0.15, 0.78, -0.42], -1, X.plate, 0.22, 0.18, number + 43, -0.08);
}

// ---- the prototype, thirty years after its last factory service ------------------
function buildAkiraBody(R, grp, mat, M, number) {
  const { K, S, L, A: W } = R, r = rng(number), P = M.paint, A = M.accent, odd = oddPaint(r);
  const wob = (k, s) => (x, y, z) => (noise3(x * k + s, y * k, z * k) - 0.5), n1 = wob(14, 2), n2 = wob(55, 5);
  // front shell: boxy, wheel arch cut out with a torch, plates over the holes
  const shell = dent(cut(loft([[1.12, 0, 0.6, 0.09, 0.05, 0.5], [1.05, 0, 0.63, 0.135, 0.085, 0.45], [0.88, 0, 0.66, 0.165, 0.11, 0.42], [0.66, 0, 0.68, 0.19, 0.125, 0.42], [0.45, 0, 0.685, 0.2, 0.105, 0.45], [0.3, 0, 0.68, 0.17, 0.065, 0.55]], { seg: 44, sub: 6 }),
    (x, y, z) => Math.hypot(y - 0.3, z - 0.95) - 0.378 - n1(x, y, z) * 0.02), number, 0.0045, 9, [[0.19, 0.7, 0.62, 0.07, 0.02], [-0.17, 0.72, 0.8, 0.06, 0.016], [0.06, 0.78, 0.9, 0.05, 0.012]]);
  const ss = new Skin([shell]); K.add(thick(shell, 0.004), P);
  ss.patch(K, X.plate, [0.5, 0.68, 0.78], [-1, 0, 0], 0.17, 0.12, 0.15, { bolt: X.bolt, seed: number + 1 }).patch(K, odd, [-0.5, 0.7, 0.56], [1, 0, 0], 0.2, 0.13, -0.1, { bolt: X.bolt, seed: number + 2 }).patch(K, X.rusty, [0.06, 1.2, 0.72], [0, -1, 0], 0.13, 0.17, 0.2, { bolt: X.bolt, seed: number + 3 });
  ss.patch(K, A, [-0.075, 1.2, 0.72], [0, -1, 0], 0.05, 0.6, 0, { nu: 4, nv: 28, chop: 0, t: 0.0006, lift: 0.0012 }); // old race stripe
  for (const s of [1, -1]) ss.bead(K, X.weld, [[s * 0.5, 0.725, 1.0], [s * 0.5, 0.74, 0.7], [s * 0.5, 0.74, 0.4]], [-s, 0, 0]);
  ss.bead(K, X.weld, [[-0.2, 1.2, 0.99], [0, 1.2, 0.985], [0.2, 1.2, 0.99]], [0, -1, 0]).bead(K, X.weld, [[-0.2, 1.2, 0.5], [0, 1.2, 0.506], [0.2, 1.2, 0.5]], [0, -1, 0]);
  lampCan(K, M, -0.07, 0.625, 1.125, 0.058, true); lampCan(K, M, 0.075, 0.62, 1.12, 0.05, number % 3 === 1);
  K.add(tube([[-0.16, 0.56, 0.96], [-0.13, 0.55, 1.13], [0, 0.548, 1.185], [0.13, 0.55, 1.13], [0.16, 0.56, 0.96]], 0.011, 26, 8), X.rusty); // bull bar
  L.add(thick(dent(guard(0.3, 0.95, 0.338, 0.1, -1.1, 0.35, 0.03), 4, 0.004, 13)), X.plate);
  // steel screen with a slit's worth of old visor
  K.add(thick(dent(cut(sheet((u, v) => { const s = u * 2 - 1; return [Math.sin(s * 1.25) * (0.17 + v * 0.01), 0.75 + v * 0.17 - (1 - Math.cos(s * 1.25)) * 0.07, 0.58 - v * 0.17 - (1 - Math.cos(s * 1.25)) * 0.12]; }, 18, 12), (x, y, z) => 0.905 + n1(x, y, z) * 0.05 - y), 6, 0.003, 14)), X.plate);

  // exposed hub-steer arms, springs, deck rails
  for (const s of [1, -1]) {
    K.add(loft([[0.9, s * 0.135, 0.31, 0.018, 0.035, 0.6], [0.7, s * 0.15, 0.34, 0.02, 0.05, 0.6], [0.4, s * 0.17, 0.36, 0.02, 0.05, 0.6]], { seg: 10, sub: 3 }), M.steel);
    W.add(loft([[-0.98, s * 0.155, 0.34, 0.018, 0.035, 0.6], [-0.7, s * 0.165, 0.34, 0.02, 0.05, 0.6], [-0.4, s * 0.17, 0.36, 0.02, 0.05, 0.6]], { seg: 10, sub: 3 }), M.steel);
    for (const [a, b] of [[[s * 0.165, 0.375, 0.6], [s * 0.15, 0.6, 0.46]], [[s * 0.18, 0.38, -0.62], [s * 0.17, 0.66, -0.52]]]) {
      K.add(rod(a, b, 0.012, 8), M.chrome); const A0 = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A0), l = D.length(), Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize());
      K.add(tube(Array.from({ length: 36 }, (_, i) => { const t = i / 35, w = t * 6 * 6.283; return [Math.cos(w) * 0.03, (0.12 + t * 0.76) * l, Math.sin(w) * 0.03]; }), 0.006, 110, 5).applyQuaternion(Q).translate(...a), fin(0x5c2a1e, 0.6, 0.4, 0.6));
    }
    K.add(rbox(0.1, 0.016, 0.26, 0.006, s * 0.275, 0.278, 0.27), M.steel); for (let i = 0; i < 5; i++) K.add(rbox(0.09, 0.006, 0.012, 0.002, s * 0.275, 0.288, 0.19 + i * 0.04), X.rusty);
    K.add(tube([[s * 0.17, 0.36, 0.5], [s * 0.215, 0.26, 0.4], [s * 0.22, 0.245, 0.0], [s * 0.215, 0.25, -0.4], [s * 0.17, 0.35, -0.56]], 0.019, 30, 9), X.rusty);
    for (const z of [0.3, 0, -0.32]) K.add(rod([s * 0.218, 0.25, z], [s * 0.12, 0.33, z], 0.011, 6), M.steel);
    // pipes: wrapped down the flank, cut off square behind the seat
    const e = [[s * 0.1, 0.52, 0.2], [s * 0.2, 0.44, 0.17], [s * 0.225, 0.34, 0.0], [s * 0.225, 0.31, -0.4]]; wrapped(K, e, 0.024, 26, 90); K.add(tube([[s * 0.225, 0.31, -0.4], [s * 0.23, 0.3, -0.7], [s * 0.225, 0.29, -1.1]], 0.03, 14, 12), X.rusty); clampOn(K, [[s * 0.225, 0.31, -0.4], [s * 0.23, 0.3, -0.7], [s * 0.225, 0.29, -1.1]], 0.03, 0.08); K.add(turn([[0.024, 0.02], [0.031, 0], [0.024, 0]], 14, 'z').translate(s * 0.225, 0.29, -1.1), M.dark);
    K.add(rod([s * 0.225, 0.31, -0.78], [s * 0.17, 0.6, -0.7], 0.007, 6), M.steel);
  }
  // deck: a box frame around a bigger engine than it was born with
  K.add(dent(loft([[0.42, 0, 0.35, 0.13, 0.075, 0.45], [0.3, 0, 0.34, 0.15, 0.085, 0.42], [-0.35, 0, 0.33, 0.15, 0.085, 0.42], [-0.58, 0, 0.36, 0.13, 0.08, 0.45]], { seg: 28, sub: 4 }), 8, 0.004, 12), M.cast);
  for (const s of [1, -1]) { bolted(K, 0.3, 0.11, number + s + 4, s > 0 ? P : odd, X.bolt, [s * 0.168, 0.36, -0.16, 0, s * HP, 0], { bend: 0.004 }); K.add(tube([[s * 0.14, 0.66, 0.34], [s * 0.15, 0.55, 0.0], [s * 0.15, 0.46, -0.3], [s * 0.16, 0.6, -0.56]], 0.0145, 22, 8), M.steel); }
  lump(K, M, { y: 0.45, z: 0.12 }); podFilter(K, 0.12, 0.6, 0.02, 1); podFilter(K, -0.12, 0.6, 0.02, -1);
  K.add(dent(loft([[-0.06, 0, 0.49, 0.12, 0.03, 0.75], [-0.3, 0, 0.5, 0.17, 0.045, 0.7], [-0.5, 0, 0.54, 0.17, 0.06, 0.7], [-0.58, 0, 0.62, 0.16, 0.07, 0.75]], { seg: 24, sub: 5 }), number, 0.006, 16), M.seat);
  for (const z of [-0.2, -0.4]) K.add(loft([[z, 0, z < -0.3 ? 0.516 : 0.495, z < -0.3 ? 0.174 : 0.15, z < -0.3 ? 0.056 : 0.044, 0.7], [z - 0.055, 0, z < -0.3 ? 0.527 : 0.499, z < -0.3 ? 0.174 : 0.163, z < -0.3 ? 0.06 : 0.047, 0.7]], { seg: 22, sub: 1 }), X.tape);

  // tail: angular box over the wheel, arch hacked out, luggage lashed on
  const tail = dent(cut(loft([[-0.58, 0, 0.7, 0.13, 0.1, 0.5], [-0.66, 0, 0.71, 0.18, 0.135, 0.42], [-0.9, 0, 0.72, 0.195, 0.125, 0.4], [-1.12, 0, 0.7, 0.18, 0.1, 0.42], [-1.26, 0, 0.67, 0.14, 0.06, 0.48]], { seg: 44, sub: 6 }),
    (x, y, z) => Math.min(Math.hypot(y - 0.34, z + 0.95) - 0.41 - n1(x, y, z) * 0.02, y - 0.57 - n2(x, y, z) * 0.012)), number + 3, 0.0045, 9, [[0.19, 0.76, -0.85, 0.07, 0.02], [-0.18, 0.74, -1.05, 0.07, 0.022]]);
  const sk = new Skin([tail]); K.add(thick(tail, 0.004), P);
  sk.patch(K, X.plate, [-0.5, 0.77, -0.86], [1, 0, 0], 0.24, 0.1, 0.05, { bolt: X.bolt, seed: number + 5 }).patch(K, odd, [0.5, 0.76, -1.08], [-1, 0, 0], 0.16, 0.1, 0.1, { bolt: X.bolt, seed: number + 6 }).patch(K, X.rusty, [0.03, 1.3, -1.1], [0, -1, 0], 0.18, 0.13, 0.1, { bolt: X.bolt, seed: number + 7 });
  for (const s of [1, -1]) sk.bead(K, X.weld, [[s * 0.5, 0.8, -0.68], [s * 0.5, 0.8, -0.9], [s * 0.5, 0.77, -1.14]], [-s, 0, 0]);
  if (!R.bare) { bedroll(K, 0, 0.9, -0.84, 0.38, 0.066, number); for (const s of [1, -1]) K.add(tube([[s * 0.09, 0.96, -0.84], [s * 0.16, 0.92, -0.9], [s * 0.2, 0.8, -0.92], [s * 0.19, 0.68, -0.9]], 0.0045, 14, 5), X.rope); }
  W.add(thick(dent(guard(0.34, -0.95, 0.372, 0.125, -1.0, 0.2, 0.03), 9, 0.004, 12)), X.plate);
  jerry(K, [0.265, 0.56, -0.62, 0, 0, 0], fin(0x565b42, 0.7, 0.05, 0.45, 0, 1), 0.09, 0.25, 0.19); ammoBox(K, [-0.265, 0.55, -0.62, 0, 0, 0], X.rusty);
  for (const s of [1, -1]) for (const z of [-0.56, -0.68]) K.add(rod([s * 0.31, 0.43, z], [s * 0.15, 0.44, z], 0.008, 6), M.steel);
  K.add(rod([-0.1, 0.63, -1.2], [-0.1, 0.57, -1.3], 0.007, 6), M.steel); K.add(rod([0.1, 0.63, -1.2], [0.1, 0.57, -1.3], 0.007, 6), M.steel);
  K.add(place(slab(0.27, 0.075, 12, { bend: 0.006 }), 0, 0.57, -1.305, 0, Math.PI, 0.03), X.plate); K.add(rbox(0.06, 0.03, 0.02, 0.006, -0.085, 0.572, -1.316), M.tail); K.add(rbox(0.06, 0.03, 0.02, 0.006, 0.085, 0.568, -1.316), M.tail);

  S.add(tube([[-0.3, 0.75, 0.33], [-0.15, 0.77, 0.4], [0, 0.77, 0.42], [0.15, 0.77, 0.4], [0.3, 0.75, 0.33]], 0.0125, 16, 8), M.steel);
  for (const s of [1, -1]) S.add(tube([[s * 0.21, 0.76, 0.365], [s * 0.26, 0.755, 0.346], [s * 0.31, 0.748, 0.325]], (t) => 0.0165 + 0.003 * ((t * 10) % 1), 44, 9), X.leather);
  for (const x of [-0.06, 0.05]) { K.add(turn([[0.001, 0.012], [0.032, 0.01], [0.038, 0], [0.036, -0.04], [0.001, -0.045]], 18, 'y').rotateX(-0.5).translate(x, 0.8, 0.455), M.cast); K.add(turn([[0.001, 0.0135], [0.031, 0.0115]], 18, 'y').rotateX(-0.5).translate(x, 0.8, 0.455), fin(0xa39a80, 0.4)); }
  loom(K, [0.05, 0.76, 0.42], [0.13, 0.5, 0.05], number, 4, 0.05); loom(K, [-0.05, 0.76, 0.42], [-0.13, 0.5, -0.1], number + 1, 4, 0.06);
  const nm = numberMat(number); numPlate(K, grp, nm, [0.232, 0.5, 0.52], 1, odd, 0.24, 0.19, number + 51, 0.05); numPlate(K, grp, nm, [-0.232, 0.5, 0.52], -1, X.plate, 0.24, 0.19, number + 53, -0.06);
  for (const s of [1, -1]) K.add(rod([s * 0.23, 0.52, 0.52], [s * 0.15, 0.6, 0.5], 0.008, 6), M.steel);
}

// ---- assembly ----------------------------------------------------------------
const FORK_UP = new THREE.Vector3(0, Math.cos(RAKE), -Math.sin(RAKE)), UP = new THREE.Vector3(0, 1, 0);

export function createBikeMesh(colors, style = 'sport', number = 0, look = null) {
  const grp = new THREE.Group();
  grp.rotation.order = 'YXZ'; // yaw, then pitch (wheelie), then roll (lean)
  const M = palette(colors), mat = machineMat(), akira = style === 'akira', cross = style === 'cross';
  const chassis = new THREE.Group(), steer = new THREE.Group(), lower = new THREE.Group(), arm = new THREE.Group(), front = new THREE.Group(), rear = new THREE.Group();
  const wm = () => new Mold({ worn: true }), R = { K: wm(), S: wm(), L: wm(), A: wm(), steer: new THREE.Group(), bare: !!look?.bare };
  const rig = akira
    ? { axis: UP, pivot: new THREE.Vector3(0, 0.76, 0.4), slide: UP, wf: 0.95, wr: -0.95, rf: 0.3, rr: 0.34, armP: new THREE.Vector3(0, 0.36, -0.4), sag: 0.02, maxF: 0.05, maxR: 0.05, maxSteer: 0.42 }
    : { axis: FORK_UP, pivot: new THREE.Vector3(0, 0.9, 0.72 - 0.58 * Math.tan(RAKE) - 0.03), slide: FORK_UP, wf: 0.72, wr: -0.68, rf: 0.32, rr: 0.32, armP: new THREE.Vector3(0, 0.41, -0.22), sag: cross ? 0.05 : 0.025, maxF: cross ? 0.13 : 0.06, maxR: cross ? 0.12 : 0.055, maxSteer: cross ? 0.7 : 0.46 };
  let wf, wr, tailOffset;
  if (akira) { // long, low, wheels shrouded in full disc covers
    wf = makeWheel(mat, M, { r: 0.3, w: 0.15, discs: 0, rim: M.steel }); wr = makeWheel(mat, M, { r: 0.34, w: 0.22, discs: 0, rim: M.steel });
    for (const [w, Rr, x] of [[wf, 0.215, 0.062], [wr, 0.255, 0.094]]) {
      const K = new Mold({ worn: true }); // moon discs: beaten flat again, bolted through the rim
      for (const s of [1, -1]) {
        K.add(dent(turn([[0.001, s * (x + 0.02)], [Rr * 0.3, s * (x + 0.02)], [Rr * 0.34, s * (x + 0.008)], [Rr * 0.62, s * (x + 0.005)], [Rr * 0.9, s * x], [Rr, s * (x - 0.012)]], 40), number + s, 0.0035, 13, [[s * x, Rr * 0.5, Rr * 0.3, 0.05, 0.012]]), s > 0 ? M.accent : X.plate);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; K.add(turn([[0.008, 0], [0.008, s * 0.009], [0.001, s * 0.01]], 6).translate(s * x, Math.cos(a) * Rr * 0.86, Math.sin(a) * Rr * 0.86), X.bolt); }
      }
      w.add(K.mesh(mat));
    }
    buildAkiraBody(R, chassis, mat, M, number); tailOffset = new THREE.Vector3(0, 0.57, -1.3);
  } else {
    wf = makeWheel(mat, M, cross ? { w: 0.1, kind: 'cross', discs: 1, rim: M.dark } : { w: 0.125, rim: M.cast });
    wr = makeWheel(mat, M, cross ? { w: 0.135, kind: 'cross', discs: 1, rim: M.dark } : { w: 0.175, discs: 1, rim: M.steel });
    (cross ? buildCrossBody : buildSportBody)(R, chassis, mat, M, number); tailOffset = new THREE.Vector3(0, 0.96, -0.92);
  }
  front.add(wf); rear.add(wr);
  const hang = (parent, o, p, things) => { o.position.copy(p); parent.add(o); const inner = new THREE.Group(); inner.position.copy(p).negate(); o.add(inner); for (const t of things) if (t) inner.add(t); return inner; };
  const mesh = (K) => (K.parts.length ? K.mesh(mat) : null);
  chassis.add(mesh(R.K)); front.position.set(0, rig.rf, rig.wf); rear.position.set(0, rig.rr, rig.wr);
  const si = hang(chassis, steer, rig.pivot, [mesh(R.S), R.steer]);
  if (akira) hang(chassis, lower, new THREE.Vector3(0, rig.rf, rig.wf), [front, mesh(R.L)]); else hang(si, lower, new THREE.Vector3(), [front, mesh(R.L)]);
  hang(chassis, arm, rig.armP, [rear, mesh(R.A)]);
  Object.assign(rig, { steer, lower, arm, home: lower.position.clone(), steerQ: new THREE.Quaternion() });
  // nobody out here has new leathers either
  const old = (c, k, l) => { const q = new THREE.Color(c), h = {}; q.getHSL(h); q.setHSL(h.h, h.s * k, Math.min(0.46, h.l * l)); return mix(q.getHex(), 0x3a2c1e, 0.2); };
  const rider = buildRider({ ...colors, body: old(colors.body, 0.72, 0.5), accent: old(colors.accent, 0.65, 0.52), helmet: old(colors.helmet, 0.74, 0.52) }, M, style, look); chassis.add(rider.group); grp.add(chassis);
  maskMotion(grp);
  const pm = { group: grp, chassis, rig, wheels: [wf, wr], rider, tailOffset, mat, style, M };
  poseBike(pm, 0, 0, 0);
  return pm;
}

// steer angle (+ = left), fork and shock compression in metres past static sag
export function poseBike(pm, angle, cf, cr) {
  const r = pm.rig, c = pm.chassis, wb = r.wf - r.wr, k = (cf - cr) / wb;
  c.rotation.x = Math.atan(k); c.position.y = -(cr - k * r.wr); // nose drops as the fork dives
  r.steerQ.setFromAxisAngle(r.axis, angle); r.steer.quaternion.copy(r.steerQ);
  if (r.slide === UP) r.lower.quaternion.setFromAxisAngle(UP, Math.max(-0.16, Math.min(0.16, angle)));
  r.lower.position.copy(r.home).addScaledVector(r.slide, cf / r.slide.y);
  r.arm.rotation.x = Math.asin(Math.max(-0.4, Math.min(0.4, cr / Math.abs(r.wr - r.armP.z))));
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
  const K = new Mold({ worn: key === 'gearEngine' }); build(K);
  if (!K.parts.length) return;
  const m = K.mesh(mat); host.userData[key] = m; host.add(m);
}

// what each engine level bolts on; the race bike and the garage card share it
function engineGear(K, engineLvl) {
  const steelB = fin(0x3a4048, 0.35, 0.9, 0.1);
  const chrome = fin(0x77736c, 0.42, 0.9, 0.55), hot = fin(0x5f4534, 0.5, 0.85, 0.75);
  if (engineLvl >= 1) { // second pipe, left side
    K.add(tube([[-0.05, 0.25, 0.08], [-0.1, 0.25, -0.12], [-0.15, 0.33, -0.32], [-0.17, 0.43, -0.44]], 0.025, 16, 10), hot);
    K.add(loft([[-0.38, 0, 0, 0.03, 0.03, 1], [-0.42, 0, 0, 0.048, 0.055, 0.85], [-0.7, 0, 0, 0.05, 0.057, 0.85], [-0.74, 0, 0, 0.036, 0.042, 0.9]], { seg: 16, sub: 2 }).rotateX(0.42).translate(-0.175, 0.21, -0.025), chrome);
  }
  if (engineLvl >= 2) for (const s of [1, -1]) { // supercharger snouts + braided lines
    K.add(turn([[0.018, -0.03], [0.036, -0.02], [0.04, 0.02], [0.03, 0.03], [0.026, 0.0]], 14, 'z').translate(s * 0.215, 0.62, 0.1), chrome); K.add(tube([[s * 0.205, 0.62, 0.06], [s * 0.21, 0.54, 0.0], [s * 0.15, 0.48, -0.02]], 0.013, 10, 8), steelB);
  }
  if (engineLvl >= 3) { // open zoomie stacks, race-red cam cover
    for (const s of [1, -1]) for (let i = 0; i < 2; i++) K.add(tube([[s * 0.12, 0.5, -0.1 - i * 0.05], [s * 0.19, 0.56, -0.26 - i * 0.05], [s * 0.21, 0.68, -0.42 - i * 0.06]], 0.017, 10, 8), hot);
    K.add(rbox(0.27, 0.03, 0.15, 0.01, 0, 0.67, 0.13, 0.32), fin(0x5c2018, 0.6, 0.2, 0.5));
  }
}

// tyres by level: fresh blocks -> wider and deeper -> widest, bolts through the tread
const TYRE_W = [1, 1.06, 1.14, 1.2];
function tyreFor(mat, M, spec, L, front = false) {
  const w = spec.w * (front ? 1 + (TYRE_W[L] - 1) * 0.35 : TYRE_W[L]), // the front has a fork and a mudguard to clear
    g = makeWheel(mat, M, { ...spec, w, tread: L });
  const K = new Mold();
  if (L >= 2) for (const s of [1, -1]) K.add(turn([[spec.r - 0.066, s * w * 0.4], [spec.r - 0.066, s * w * 0.43], [spec.r - 0.088, s * w * 0.41]], 44), M.chrome); // clamped bead ring
  if (L >= 3) for (let i = 0; i < 24; i++) for (const x of [-0.15, 0.15]) K.add(place(stud(0.0072, 0.013).rotateX(-HP).translate(x * w, spec.r + 0.0145, 0), 0, 0, 0, ((i + (x > 0 ? 0.5 : 0)) / 24) * 6.283), M.chrome);
  if (K.parts.length) g.add(K.mesh(mat));
  return g;
}
function brakeDisc(K, M, x, Rd) { // drilled, bolted to the hub on six fingers; wheel space
  K.add(turn([[Rd * 0.66, x - 0.0045], [Rd, x - 0.0045], [Rd, x + 0.0045], [Rd * 0.66, x + 0.0045], [Rd * 0.66, x - 0.0045]], 52), { ...M.chrome, r: 0.42, rust: 0.12, c: (a, y, z) => (Math.hypot(y, z) < Rd * 0.7 ? 0x5a3a26 : 0x9a9790) });
  for (let i = 0; i < 6; i++) K.add(place(rbox(0.01, Rd * 0.68, 0.018, 0.002, 0, Rd * 0.36, 0), x, 0, 0, (i / 6) * 6.283), M.gold);
  for (let i = 0; i < 24; i++) for (const s of [1, -1]) { const a = (i / 24) * 6.283, q = Rd * (i % 2 ? 0.79 : 0.9); K.add(turn([[0.0055, s * 0.0045], [0.0055, s * 0.0052], [0.0001, s * 0.0052]], 8).translate(x, Math.cos(a) * q, Math.sin(a) * q), fin(0x080706, 1)); }
}
function brakeCaliper(K, M, L, s, x, cy, cz, Rd, t) { // t round the axle, 0 = up, + = forward
  const y = cy + Math.cos(t) * Rd * 0.92, z = cz + Math.sin(t) * Rd * 0.92, k = L > 1 ? 1.12 : 0.95;
  K.add(rbox(0.05, 0.054 * k, 0.1 * k, 0.012, x, y, z, t), { ...M.accent, c: mix(M.accent.c, 0x3d2f22, 0.42), rust: 0.75 });
  for (const e of [-1, 1]) K.add(turn([[0.014 * k, 0], [0.014 * k, s * 0.007], [0.001, s * 0.008]], 14).translate(x + s * 0.025, y - Math.sin(t) * e * 0.024 * k, z + Math.cos(t) * e * 0.024 * k), X.bolt);
  return [x, y, z];
}
const DISC = [0, 0.158, 0.176, 0.192];
// a salvaged scope over one eye -> a rangefinder on top of it -> a radio and whip aerial; helmet space
function focusGear(K, M, L) {
  const lens = fin(0x24170d, 0.12, 0.35, 0.1), tubeAt = (x, y, z, q, f) => { K.add(turn([[0.001, -0.05], [q * 0.8, -0.05], [q * 0.8, 0], [q, 0.004], [q, 0.045], [q * 0.82, 0.045], [q * 0.8, 0.036]], 18, 'z').translate(x, y, z), f); K.add(turn([[0.001, 0.038], [q * 0.8, 0.036]], 16, 'z').translate(x, y, z), lens); };
  if (L >= 1) {
    K.add(rbox(0.014, 0.05, 0.08, 0.004, 0.139, 0.035, 0.05), X.plate); for (const z of [0.025, 0.075]) K.add(stud(0.006, 0.005).rotateY(HP).translate(0.146, 0.05, z), X.bolt);
    K.add(rod([0.142, 0.03, 0.08], [0.132, 0.02, 0.16], 0.007, 8), M.steel); tubeAt(0.105, 0.015, 0.185, 0.026, M.cast);
    loom(K, [0.145, 0.02, 0.03], [0.09, -0.15, -0.08], 5, 2, 0.02);
  }
  if (L >= 2) { tubeAt(0.112, 0.066, 0.165, 0.018, X.rusty); K.add(rbox(0.012, 0.05, 0.02, 0.003, 0.118, 0.042, 0.165), X.bolt); K.add(rbox(0.03, 0.03, 0.1, 0.006, 0.148, 0.072, -0.02), M.cast); }
  if (L >= 3) {
    K.add(rbox(0.036, 0.085, 0.06, 0.006, 0.15, -0.02, -0.05), fin(0x4f553f, 0.7, 0.1, 0.55)); K.add(rbox(0.004, 0.03, 0.036, 0.001, 0.17, -0.005, -0.05), M.dark);
    K.add(tube([[0.15, 0.02, -0.065], [0.155, 0.12, -0.08], [0.15, 0.25, -0.12]], (t) => 0.0048 - t * 0.0025, 14, 6), X.bolt);
  }
}

// tyres, brakes and focus: only rebuilt when a level changes, since a weapon
// swap mid-race comes through here too
function fitUpgrades(pm, { tires = 0, brakes = 0, focus = 0 }) {
  const u = pm.group.userData, { M, mat, rig } = pm, akira = pm.style === 'akira', cross = pm.style === 'cross';
  if ((u.tireLvl || 0) !== tires) {
    for (const w of pm.wheels) {
      const spec = w.userData.spec, old = w.userData.tyre || [w.children[0]]; for (const m of old) { w.remove(m); m.geometry.dispose(); }
      w.userData.tyre = [...tyreFor(mat, M, spec, tires, w === pm.wheels[0]).children]; w.add(...w.userData.tyre);
    }
    u.tireLvl = tires;
  }
  if ((u.brakeLvl || 0) !== brakes) {
    const Rd = DISC[brakes] * (cross ? 0.86 : 1), xs = akira ? [0.1, -0.1] : cross ? [0.06] : [0.066, -0.066], F = [rig.rf, rig.wf], B = [rig.rr, rig.wr];
    mount(pm.wheels[0], 'gearDisc', (K) => { if (brakes) for (const x of xs) brakeDisc(K, M, x, Rd); }, mat);
    mount(rig.lower.children[0], 'gearCaliper', (K) => { if (brakes) for (const x of xs) {
      const s = Math.sign(x); for (const t of brakes > 2 ? [-1.0, -1.85] : [-1.4]) {
        const p = brakeCaliper(K, M, brakes, s, x + s * 0.004, ...F, Rd, t);
        if (brakes > 1 && !akira) K.add(tube([p, [p[0] + s * 0.03, p[1] + 0.07, p[2] - 0.05], [s * 0.128, 0.56, 0.6], [s * 0.125, 0.66, 0.555]], 0.0055, 18, 6), X.plate); // braided line up the leg
      }
      if (!akira) K.add(rod([s * 0.1, F[0] + 0.12, F[1] - 0.055], [x + s * 0.02, F[0] + 0.07, F[1] - Rd * 0.85], 0.011, 6), M.steel); // bracket off the slider
    } }, mat);
    const rear = brakes > 1 && !akira; // the back gets one from the second level
    mount(pm.wheels[1], 'gearDisc', (K) => { if (rear) brakeDisc(K, M, 0.066, Rd * 0.78); }, mat);
    mount(rig.arm.children[0], 'gearCaliper', (K) => { if (rear) { const p = brakeCaliper(K, M, 1, 1, 0.07, ...B, Rd * 0.78, 0.9); K.add(rod(p, [0.115, B[0] + 0.03, B[1] + 0.2], 0.009, 6), M.steel); } }, mat);
    u.brakeLvl = brakes;
  }
  if (pm.rider.head && (u.focusLvl || 0) !== focus) { mount(pm.rider.head, 'gearFocus', (K) => focusGear(K, M, focus), mat); u.focusLvl = focus; }
}

export function applyGearVisuals(pm, { weaponId = 'pistol', weaponLvl = 1, tint = null, armourLvl = 0, engineLvl = 0, rank = 0, upgrades = {} } = {}) {
  fitUpgrades(pm, upgrades);

  // ---- the weapon itself, in the right fist
  const gm = pm.rider.gunMount, tag = `${weaponId}|${weaponLvl}|${tint}`;
  if (gm.userData.tag !== tag) {
    const old = pm.rider.gun; if (old) { gm.remove(old.group); old.group.traverse((o) => o.geometry?.dispose()); }
    const g = (pm.rider.gun = buildGun(weaponId, pm.mat, weaponLvl, tint)); gm.userData.tag = tag; gm.add(g.group); pm.rider.muzzle.position.set(...g.muzzle);
  }

  // ---- armour plate, one tier at a time, laid on the torso's own frame ----
  if (pm.rider.back) mount(pm.rider.back, 'gearArmor', (K) => {
    const steel = fin(0x767c82, 0.4, 0.85, 0.42), steelD = fin(0x4a5056, 0.45, 0.85, 0.5), amber = fin(0xff9a18, 0.5, 0, 0.05, 0.9), rivet = fin(0x9a968c, 0.4, 0.9, 0.2);
    const curved = (w, h, z0, bow, f, y0, s = -1) => K.add(sheet((u, v) => { const a = u * 2 - 1, k = 1 - Math.pow(Math.abs(v * 2 - 1), 4) * 0.12; return [a * w * k, y0 + (0.5 - v) * h, s * (z0 - a * a * bow)]; }, 12, 8), f);
    const hair = pm.rider.look?.braid; if (hair != null) { // a plait from under the helmet, over whatever is on the back
      const o = [0.012, 0.018, 0.05, 0.055][armourLvl] || 0.012, x = armourLvl ? 0.075 : 0.03, P = [[0, 0.262, -0.05], [x * 0.3, 0.215, -0.088 - o * 0.7], [x * 0.75, 0.14, -0.112 - o], [x, 0.04, -0.112 - o * 0.95], [x * 1.05, -0.12, -0.112 - o * 0.85], [x, -0.18, -0.108 - o * 0.8]];
      if (pm.rider.look.loose) for (let i = 0; i < 9; i++) { // hair let down: locks fanned across the shoulders
        const u = (i - 4) / 4, len = 1 - Math.abs(u) * 0.28 + Math.sin(i * 5.1) * 0.09, h = 0.012 * Math.cos(u * 1.5) + 0.004 * (i % 2);
        K.add(tube([[u * 0.03, 0.262, -0.05], [u * 0.055, 0.21, -0.09 - o * 0.7 - h], [u * 0.085, 0.12, -0.115 - o - h], [u * 0.1 + Math.sin(i * 2.3) * 0.012, 0.02, -0.115 - o - h], [u * 0.105 + Math.sin(i * 3.7) * 0.02, 0.12 - 0.3 * len, -0.112 - o * 0.85 - h]], (t) => 0.028 * (1 - 0.72 * t * t) * (0.9 + 0.1 * Math.sin(t * 9 + i)), 24, 6), fin(i % 3 ? hair : mix(hair, 0x0c0806, 0.35), 0.8));
      } else {
      K.add(tube(P, (t) => (0.031 - t * 0.011) * (0.78 + 0.3 * Math.abs(Math.sin(t * 26))) * (t > 0.97 ? 0.5 : 1), 64, 8), fin(hair, 0.85)); K.add(tube([P[4], P[4].map((v, i) => (v + P[5][i]) / 2)], 0.022, 4, 8), fin(0x5a2018, 0.8)); }
    }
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
  mount(pm.chassis, 'gearEngine', (K) => engineGear(K, engineLvl), pm.mat);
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
  const g = K.mesh(pm.mat); pm.group.userData.bountyMark = g; pm.chassis.add(g);
  if (pm.rider.back) { // red X — the part you stare at while chasing
    const X = new Mold(); for (const r of [0.72, -0.72]) X.add(rbox(0.045, 0.36, 0.01, 0.004, 0, 0.0, -0.19, 0, 0, r), red);
    const m = X.mesh(pm.mat); pm.rider.back.userData.bountyX = m; pm.rider.back.add(m);
  }
  if (pm.rider.head) { const W = new Mold(); for (const s of [1, -1]) W.add(sheet((u, v) => { const x = s * 0.05 + (u - 0.5) * 0.032, z = 0.1 - v * 0.22; return [x, 0.004 + 0.152 * Math.sqrt(Math.max(0, 1 - (x / 0.134) ** 2 - (z / 0.168) ** 2)), z]; }, 3, 14), red); pm.rider.head.add(W.mesh(pm.mat)); }
}

// ---------------------------------------------------------------------------
// makeVariantModel — the parts on the garage cards. Same castings, wheels and
// wear as the bikes, taken off and put on the bench. Built in bike space so oil
// and mud land where they would in use. Each level adds hardware you can see.
// ---------------------------------------------------------------------------
const VM = { body: 0xd41f2c, accent: 0xe6dfd0, helmet: 0x6a6f63, rider: 0x3a352f };

function vmEngine(M, mat, L) {
  const K = new Mold({ worn: true });
  lump(K, M, { y: 0.45 }); podFilter(K, 0.12, 0.6, -0.1, 1); podFilter(K, -0.12, 0.6, -0.1, -1);
  for (const x of [-0.075, -0.025, 0.025, 0.075]) wrapped(K, [[x, 0.63, 0.17], [x, 0.57, 0.27], [x * 0.95, 0.4, 0.27], [x * 0.6, 0.27, 0.17], [x * 0.3, 0.24, 0.02]], 0.0155, 18, 46);
  loom(K, [-0.05, 0.68, 0.1], [-0.12, 0.47, 0.02], 7, 3, 0.03);
  engineGear(K, L); return K.mesh(mat);
}
// the rear wheel of the Falcon with that level's tyre on it
function vmTires(M, mat, L) {
  const g = tyreFor(mat, M, { r: 0.32, w: 0.175, kind: 'sport', discs: 0, rim: M.cast }, L);
  g.traverse((o) => o.geometry?.translate(0, 0.62, 0)); // on the bench, not axle-deep: mud only at the bottom
  return g;
}
function vmBrakes(M, mat, L) {
  const K = new Mold(), Rd = DISC[L];
  K.add(turn([[0.014, -0.085], [0.03, -0.08], [0.036, -0.05], [0.046, -0.03], [0.046, 0.03], [0.036, 0.05], [0.03, 0.08], [0.014, 0.085]], 22), M.cast);
  for (const x of [-0.066, 0.066]) { brakeDisc(K, M, x, Rd); for (const t of L > 2 ? [-1.0, -1.85] : [-1.4]) { const p = brakeCaliper(K, M, L, Math.sign(x), x, 0, 0, Rd, t); if (L > 1) K.add(tube([p, [p[0] * 1.5, p[1] + 0.08, p[2] - 0.05], [p[0] * 1.2, 0.27, -0.13]], 0.0055, 18, 6), X.plate); } }
  return K.mesh(mat);
}
function vmFocus(L) {
  const pm = createBikeMesh(VM, 'sport', 7), r = pm.rider, root = new THREE.Group(); fitUpgrades(pm, { focus: L }); r.gunMount.visible = false; r.group.removeFromParent();
  const at = new THREE.Vector3(), t = new THREE.Group(); // frame the head; the shoulders run off the card
  r.group.updateMatrixWorld(true); r.head.getWorldPosition(at); r.group.position.sub(at); t.add(r.group); t.scale.setScalar(2.5); root.add(t); return root;
}

export function makeVariantModel(kind, lvl) {
  const L = Math.max(1, Math.min(3, Math.round(lvl) || 1));
  const g = new THREE.Group(), frame = kind === 'gun' ? 'pistol' : kind.startsWith('w:') ? kind.slice(2) : null;
  if (frame) { // the very gun you will carry, side on
    const w = buildGun(frame, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide }), L).group, bb = new THREE.Box3().setFromObject(w), c = bb.getCenter(new THREE.Vector3()), n = bb.getSize(new THREE.Vector3());
    w.position.copy(c).negate(); const t = new THREE.Group(), root = new THREE.Group(); t.add(w); t.rotation.y = -Math.PI / 2 + 0.35; t.scale.setScalar(1.12 / Math.max(n.z, n.y * 1.35)); root.add(t); return root;
  }
  if (kind === 'armour') { // the plate on the person who will wear it
    const pm = createBikeMesh({ body: 0x8d8a82, accent: 0xb5532a, helmet: 0x3a3d42, rider: 0x3a352f }, 'sport', 7);
    applyGearVisuals(pm, { weaponId: 'pistol', armourLvl: L, engineLvl: 0 }); const r = pm.rider.group, root = new THREE.Group();
    pm.rider.gunMount.visible = false; r.removeFromParent(); r.position.set(0, -1.12, -0.1); const t = new THREE.Group(); t.add(r); t.scale.setScalar(1.25); root.add(t); return root;
  }
  if (kind === 'focus') return vmFocus(L);
  const M = palette(VM), mat = machineMat(), build = { engine: vmEngine, tires: vmTires, brakes: vmBrakes }[kind];
  if (build) g.add(build(M, mat, L)); else { const K = new Mold({ worn: true }); ammoBox(K, [0, 0, 0], X.rusty); g.add(K.mesh(mat)); }
  // centred, one scale per kind so a bigger part looks bigger
  const c = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()), root = new THREE.Group();
  g.position.copy(c).negate(); root.add(g); root.scale.setScalar({ engine: 1.6, tires: 1.65, brakes: 2.15 }[kind] || 2);
  return root;
}