import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { S as X, rng, bolted } from './scrap.js';
import { grunge } from './materials.js';
import { now as lvl } from './detail.js';

// Parts every machine is put together from: paint and metal finishes, wheels,
// forks, engines, plates. bikeMesh.js builds the first three bikes out of them,
// customs.js the rest.

export const RAKE = 0.425;

// coat: some of it is under clear lacquer (which corners, the machine's own shader says)
export function machineMat(coat = false) {
  return grunge(coat && lvl.rank > 1 ? new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.16 }) : new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    { attr: true, local: true, amt: 0.95, dust: 0.3, scale: 1.1, bump: 0.0012, worn: true, art: true, fine: true });
}

export const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

// resprayed years ago with whatever was left in the tin: the hue survives, the shine does not
export function faded(c, k = 0.8) { const q = new THREE.Color(c), h = {}; q.getHSL(h); q.setHSL(h.h, h.s * k, Math.min(0.4, h.l * 0.54 + 0.01)); return mix(q.getHex(), 0x33271b, 0.2); }

export function palette(colors) {
  return {
    // gilt: gold leaf, for the one who had the whole map
    gilt: !!colors.gold, paint: colors.gold ? fin(0xd29a38, 0.22, 1, 0.03) : fin(faded(colors.body), 0.62, 0.05, 0.3, 0, 1), accent: colors.gold ? fin(0x9a6420, 0.34, 0.9, 0.08) : fin(faded(colors.accent, 0.5), 0.68, 0.05, 0.3, 0, 1),
    alloy: fin(0x6f7072, 0.55, 0.85, 0.34), chrome: fin(0x96958f, 0.32, 0.95, 0.34), steel: fin(0x4c4a48, 0.55, 0.8, 0.58),
    cast: fin(0x2f2f30, 0.62, 0.65, 0.4), gold: fin(0x6e6350, 0.45, 0.85, 0.36), dark: fin(0x1a1a1a, 0.72, 0.1, 0.2),
    carbon: fin(0x191918, 0.6, 0.2, 0.2), rubber: fin(0x161514, 0.92, 0, 0), seat: fin(0x241a12, 0.85, 0, 0),
    burnt: fin(0x5c4535, 0.55, 0.8, 0.72), glass: fin(0x12161a, 0.2, 0.3, 0),
    tail: fin(0xc81c10, 0.4, 0, 0, 3.4), lamp: fin(0xffd9a0, 0.3, 0, 0, 1.25),
  };
}

// racing number on a scuffed roundel, cut out of transparency
export function numberMat(number, dark = false) {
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
export function decal(grp, mat, w, x, y, z, rx, ry, rz = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.receiveShadow = true; grp.add(m); return m;
}

export const h3i = (i, s) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); };

// ---- wheels ----------------------------------------------------------------
// kind: 'cross' has knobs, 'sport' road rubber. spokes: 'wire', 'split' or 'none';
// slick: no hand-cut shoulders; rubber: [middle, crown, wall] colours; hub: finish
export function makeWheel(mat, M, opt) {
  const { r = 0.32, w = 0.12, kind = 'sport', discs = 2, rim = M.dark, tape = null, tread = 0, spokes = kind === 'cross' ? 'wire' : 'split', slick = false, rubber = [0x211f1c, 0x151413, 0x1e1c19], hub = null, hubR = 1 } = opt;
  const K = new Mold({ worn: true });
  const rr = r - (kind === 'cross' ? 0.075 : 0.07), h = w / 2;
  // carcass: beads, bulging sidewalls and a properly round crown
  const crown = [];
  for (let i = 0; i <= 8; i++) { const a = -1.12 + (2.24 * i) / 8; crown.push([r - 0.05 + 0.05 * Math.cos(a), h * Math.sin(a) / Math.sin(1.12)]); }
  const tyre = turn([[rr, -h * 0.7], [rr + 0.012, -h * 0.9], ...crown, [rr + 0.012, h * 0.9], [rr, h * 0.7]], 48);
  // worn slick strip down the middle, scrubbed blue-grey shoulders
  K.add(tyre, { ...M.rubber, c: (x) => (Math.abs(x) < h * 0.4 ? rubber[0] : Math.abs(x) < h * 0.85 ? rubber[1] : rubber[2]) });
  if (kind === 'cross') {
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2, off = i % 2 ? 0.25 : -0.25;
      for (const [x, t] of [[off * w, 0.0], [h * 0.82, 0.35], [-h * 0.82, -0.35]]) {
        const g = new THREE.BoxGeometry(w * 0.27, 0.03, 0.034); place(g, x, r - Math.abs(t) * 0.05 + 0.004, 0, 0, 0, -t); K.add(place(g, 0, 0, 0, a), M.rubber);
      }
    }
  } else {
    if (!tread && !slick) for (let i = 0; i < 26; i++) for (const s of [1, -1]) { // hand-grooved block shoulders: these roads are not roads any more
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
  if (spokes === 'wire') {
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? 0.42 : -0.42);
      K.add(rod([s * 0.035, Math.cos(b) * 0.04, Math.sin(b) * 0.04], [0, Math.cos(a) * (rr - 0.03), Math.sin(a) * (rr - 0.03)], 0.0028, 4), M.steel);
    }
    K.add(turn([[0.012, -0.07], [0.028, -0.066], [0.044, -0.045], [0.026, -0.03], [0.026, 0.03], [0.044, 0.045], [0.028, 0.066], [0.012, 0.07]].map(([a, b]) => [a * hubR, b]), 16), hub || M.alloy);
  } else if (spokes === 'split') {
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
  const m = K.mesh(mat), g = new THREE.Group(); g.add(m); g.userData.spec = { ...opt, r, w, kind, discs, rim, tape }; return g;
}

// tyre-hugging mudguard: a curved sheet around the axle
export function guard(cy, cz, r, w, a0, a1, drop = 0.05) {
  return sheet((u, v) => { // u across, v around (0 = up, + = forward)
    const a = a0 + (a1 - a0) * v, s = u * 2 - 1, end = Math.min(1, Math.min(v, 1 - v) * 6 + 0.45), R = r - Math.pow(Math.abs(s), 2.6) * drop;
    return [s * w * end, cy + Math.cos(a) * R, cz + Math.sin(a) * R];
  }, 10, 16);
}

export function forks(K, L, M, { usd = true, top = 0.98, x = 0.1, ay = 0.32, az = 0.72, rake = RAKE, mid = 0.6, tubeF, slideF }) {
  const dir = (y) => az - (y - ay) * Math.tan(rake);
  for (const s of [1, -1]) {
    K.add(rod([s * x, mid, dir(mid)], [s * x, top, dir(top)], usd ? 0.029 : 0.023, 14), tubeF);
    L.add(rod([s * x, ay + 0.02, dir(ay + 0.02)], [s * x, mid + 0.1, dir(mid + 0.1)], usd ? 0.021 : 0.03, 14), slideF);
    K.add(turn([[0.03, -0.012], [0.034, -0.008], [0.034, 0.008], [0.03, 0.012]], 14, 'y').rotateX(-rake).translate(s * x, mid, dir(mid)), M.dark);
    L.add(rbox(0.045, 0.1, 0.06, 0.014, s * x, ay + 0.025, dir(ay + 0.025), -rake), M.cast); // axle foot
    L.add(turn([[0.001, -0.012], [0.016, -0.012], [0.016, 0.012], [0.001, 0.012]], 10).translate(s * (x + 0.03), ay, az), M.steel);
  }
  for (const y of [top - 0.02, top - 0.15]) { K.add(rbox(x * 2 + 0.07, 0.03, 0.075, 0.012, 0, y, dir(y) - 0.012, -rake), M.cast); }
  L.add(rod([-x, ay, az], [x, ay, az], 0.012), M.steel);
}

export function caliper(K, M, x, y, z, a, f) { K.add(rbox(0.04, 0.095, 0.05, 0.012, x, y, z, a), f); K.add(rbox(0.05, 0.07, 0.022, 0.006, x, y, z, a), M.dark); }

export function lump(K, M, { z = 0.05, y = 0.44, tilt = 0.32, head = 0.3 }) { // the engine: cases, finned barrel, covers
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

export function drive(C, K, M, { py = 0.42, pz = -0.2, ay = 0.32, az = -0.68, x = 0.085, f }) { // swingarm, sprocket, chain, shock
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

export const cable = (K, M, pts, r = 0.0055) => K.add(tube(pts, r, 14, 5), M.rubber);

// ---- shared salvage bits -----------------------------------------------------
export const ODD = [0x5a6350, 0x77705f, 0x6b3a28, 0x465561, 0x857344, 0x6a6a66];
export const oddPaint = (r) => fin(ODD[Math.floor(r() * ODD.length)], 0.7, 0.05, 0.4, 0, 1);
export const HP = Math.PI / 2;

// a number brushed onto whatever plate is there to carry it
export function numPlate(K, grp, nm, [x, y, z], s, f, w, h, seed, tilt = 0) {
  bolted(K, w, h, seed, f, X.bolt, [x, y, z, 0, s * HP, tilt], { bend: 0.006 });
  decal(grp, nm, Math.min(w, h) * 0.84, x + s * 0.0045, y, z, 0, s * HP, tilt);
}
export function podFilter(K, x, y, z, s) { // cone filter jammed straight on the carb
  K.add(rod([x + s * 0.004, y, z], [x * 0.55, y - 0.005, z + 0.16], 0.021, 10), X.bolt); K.add(rbox(0.05, 0.07, 0.06, 0.01, x * 0.8, y - 0.012, z + 0.06), X.plate);
  K.add(turn([[0.02, 0], [0.024, 0.012], [0.04, 0.016], ...Array.from({ length: 9 }, (_, i) => [0.038 - i * 0.0012 - (i % 2) * 0.004, 0.02 + i * 0.006]), [0.027, 0.074], [0.001, 0.076]].map(([a, b]) => [a, s * b]), 20).translate(x, y, z), fin(0x4a2a20, 0.9, 0, 0.2));
  K.add(turn([[0.041, 0.012], [0.043, 0.012], [0.043, 0.022], [0.041, 0.022]].map(([a, b]) => [a, s * b]), 18).translate(x, y, z), X.bolt);
}
