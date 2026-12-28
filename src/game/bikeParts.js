import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { S as X, rng, bolted } from './scrap.js';
import { grunge } from './materials.js';
import { now as lvl } from './detail.js';

// Parts every machine is put together from: paint and metal finishes, wheels,
// forks, engines, plates. customs.js and the bike*.js files build the bikes
// out of them, bikeMesh.js puts them on their wheels.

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

// the same number in several places, [x, y, z, rx, ry, rz] each, drawn in one go
export function decals(grp, mat, w, at) {
  const g = mergeGeometries(at.map(([x, y, z, rx, ry, rz = 0]) => new THREE.PlaneGeometry(w, w).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z))));
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; grp.add(m); return m;
}
// all the decals of one material under grp, put together: one draw instead of one each
export function oneDecal(grp, mat) {
  const D = grp.children.filter((o) => o.isMesh && o.material === mat); if (D.length < 2) return;
  const g = mergeGeometries(D.map((o) => { o.updateMatrix(); return o.geometry.applyMatrix4(o.matrix); })), m = new THREE.Mesh(g, mat); m.receiveShadow = true; for (const o of D) { grp.remove(o); o.geometry.dispose(); } grp.add(m);
}

export const h3i = (i, s) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); };

// ---- wheels ----------------------------------------------------------------
// spokes: 'wire' (lace: how many), 'split', 'none', or (K, rr) => hub and spokes of its own;
// slick: no hand-cut shoulders; knobs: a dirt tyre, through every level; rubber: [middle, crown, wall] colours; wall: how tall the tyre is; grain: its finish class; hub, spoke: finish; core: (K, M, opt) => more of it in the same mesh; mud: false keeps it black
export function makeWheel(mat, M, opt) {
  const { r = 0.32, w = 0.12, discs = 2, rim = M.dark, tape = null, tread = 0, spokes = 'split', slick = false, rubber = [0x211f1c, 0x151413, 0x1e1c19], hub = null, hubR = 1, discAt = null, spoke = M.steel, lace = 28, wall = 0.07, grain, knobs = false, core = null, mud = true } = opt; // discAt: [how far out, radius] of a single disc, on arms that reach it
  const K = new Mold(mud ? { worn: true } : { fine: true });
  const rr = r - wall, h = w / 2;
  // carcass: beads, bulging sidewalls and a properly round crown
  const crown = [];
  for (let i = 0; i <= 8; i++) { const a = -1.12 + (2.24 * i) / 8; crown.push([r - 0.05 + 0.05 * Math.cos(a), h * Math.sin(a) / Math.sin(1.12)]); }
  const bulge = (s) => (wall > 0.07 ? [[r - 0.055, s * h]] : []), tyre = turn([[rr, -h * 0.7], [rr + 0.012, -h * 0.9], ...bulge(-1), ...crown, ...bulge(1), [rr + 0.012, h * 0.9], [rr, h * 0.7]], 48);
  // worn slick strip down the middle, scrubbed blue-grey shoulders
  K.add(tyre, { ...M.rubber, k: grain, c: (x) => (Math.abs(x) < h * 0.4 ? rubber[0] : Math.abs(x) < h * 0.85 ? rubber[1] : rubber[2]) });
  if (!tread && !slick) for (let i = 0; i < 26; i++) for (const s of [1, -1]) { // hand-grooved block shoulders: these roads are not roads any more
    if (h3i(i, s) < 0.07) continue; // the odd one torn off
    const g = new THREE.BoxGeometry(h * 0.5, 0.02, 0.042); place(g, s * h * 0.7, r - 0.012, 0, 0, s * 0.3, -s * 0.62); K.add(place(g, 0, 0, 0, ((i + (s > 0 ? 0.5 : 0)) / 26) * Math.PI * 2), M.rubber);
  }
  if (knobs) for (let i = 0; i < 30; i++) for (const [x, t] of [[(i % 2 ? 0.25 : -0.25) * w, 0], [h * 0.82, 0.35], [-h * 0.82, -0.35]]) {
    const g = new THREE.BoxGeometry(w * 0.27, 0.03, 0.034); place(g, x, r - Math.abs(t) * 0.05 + 0.004, 0, 0, 0, -t); K.add(place(g, 0, 0, 0, (i / 30) * Math.PI * 2), M.rubber);
  }
  else for (let i = 0; i < 22; i++) for (const s of [1, -1]) { // tread cuts
    const g = new THREE.BoxGeometry(h * 0.8, 0.004, 0.009); place(g, s * h * 0.45, r - 0.0065, 0, 0, s * 0.75, -s * 0.42); K.add(place(g, 0, 0, 0, ((i + (s > 0 ? 0.5 : 0)) / 22) * Math.PI * 2), fin(0x050505, 1));
  }
  if (tread && !knobs) for (let i = 0; i < 24; i++) { // fresh-cut blocks right across, deeper each level
    const t = 0.007 + tread * 0.0024, W = w * 0.25;
    for (const [x, o, tilt] of [[-w * 0.15, 0, 0], [w * 0.15, 0.5, 0], [-h * 0.8, 0.5, 0.5], [h * 0.8, 0, -0.5]]) { const g = new THREE.BoxGeometry(W, t * 2, 0.05); place(g, x, r - (tilt ? 0.012 : 0.001) , 0, 0, 0, tilt); K.add(place(g, 0, 0, 0, ((i + o) / 24) * 6.283), M.rubber); }
  }
  // rim: drop centre with rolled lips
  K.add(turn([[rr + 0.012, -h * 0.74], [rr + 0.006, -h * 0.8], [rr - 0.008, -h * 0.74], [rr - 0.014, -h * 0.6], [rr - 0.034, -h * 0.3], [rr - 0.034, h * 0.3], [rr - 0.014, h * 0.6], [rr - 0.008, h * 0.74], [rr + 0.006, h * 0.8], [rr + 0.012, h * 0.74]], 44), rim);
  if (tape) for (const s of [1, -1]) K.add(turn([[rr + 0.002, s * h * 0.815], [rr - 0.009, s * h * 0.76]], 44), tape);
  if (typeof spokes === 'function') spokes(K, rr); // hub and spokes of its own
  else if (spokes === 'wire') {
    for (let i = 0; i < lace; i++) {
      const a = (i / lace) * Math.PI * 2, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? 0.42 : -0.42);
      K.add(rod([s * 0.035, Math.cos(b) * 0.04, Math.sin(b) * 0.04], [0, Math.cos(a) * (rr - 0.03), Math.sin(a) * (rr - 0.03)], lace > 28 ? 0.0021 : 0.0028, 4), spoke);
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
    const [x, R] = discAt || [s * (discs === 2 ? 0.066 : 0.06), discs === 2 ? 0.15 : 0.11];
    K.add(turn([[R * 0.68, x - 0.0025], [R, x - 0.0025], [R, x + 0.0025], [R * 0.68, x + 0.0025], [R * 0.68, x - 0.0025]], 36), { ...M.chrome, r: 0.42, c: (a, y, z) => (Math.hypot(y, z) < R * 0.74 || Math.hypot(y, z) > R * 0.985 ? 0x5a3a26 : 0x85827c) });
    for (let i = 0; i < 6; i++) K.add(place(new THREE.BoxGeometry(0.005, R * 1.44, 0.016), x, 0, 0, (i / 6) * Math.PI), M.gold);
  }
  core?.(K, M, opt); const m = K.mesh(mat), g = new THREE.Group(); g.add(m); g.userData.spec = { ...opt, r, w, discs, rim, tape }; return g;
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

// Roller chain round two sprockets. front, back: [y, z, pitch radius]. The run is
// worked out from the circles themselves, so it lies in the teeth; the lower side
// hangs a little, as one does on a machine nobody adjusts.
const LINK = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], SIDES = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [1, 2, 6, 5], [0, 4, 7, 3]];
const CHAIN = fin(0x4a4038, 0.45, 0.85, 0.28);
export function sprocket(K, [x, cy, cz], R, f, { teeth = Math.round((R * 6.283) / 0.0159), hole = 0.62, arms = 5, hub = 0.03, t = 0.006 } = {}) {
  const n = teeth * 4, pos = [], idx = [], add = (r, a, h) => pos.push(x + h, cy + Math.cos(a) * r, cz + Math.sin(a) * r), out = [1.045, 1.045, 0.965, 0.965];
  for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, r = R * out[i % 4]; for (const h of [-t / 2, t / 2]) { add(R * hole, a, h); add(r, a, h); } }
  for (let i = 0; i < n; i++) { const o = i * 4, p = o + 4; idx.push(o, o + 1, p, o + 1, p + 1, p, o + 2, p + 2, o + 3, o + 3, p + 2, p + 3, o + 1, o + 3, p + 1, o + 3, p + 3, p + 1, o, p, o + 2, p, p + 2, o + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const q = g.toNonIndexed(); q.computeVertexNormals(); K.add(q, f);
  if (hole > 0.4) { for (let i = 0; i < arms; i++) K.add(place(rbox(t, R * hole - hub * 0.6, R * 0.2, 0.002, 0, (R * hole + hub * 0.6) / 2, 0), x, cy, cz, (i / arms) * 6.283), f); }
  K.add(turn([[0.001, -t], [hub, -t], [hub, t], [0.001, t]], 16).translate(x, cy, cz), f);
}
export function chainRun(K, M, { x, front: [y0, z0, r0], back: [y1, z1, r1], sag = 0.012, f = CHAIN, gear = M.steel, front2 = true }) {
  sprocket(K, [x, y1, z1], r1, gear, { hub: Math.min(0.034, r1 * 0.4) }); if (front2) sprocket(K, [x, y0, z0], r0, gear, { hole: 0.3, hub: r0 * 0.4 });
  // both circles touched by two straight lines: over the top and along the bottom
  const dy = y0 - y1, dz = z0 - z1, D = Math.hypot(dy, dz), th = Math.atan2(dy, dz), al = Math.asin((r1 - r0) / D), at = (cy, cz, r, a) => [cy + Math.sin(a) * r, cz + Math.cos(a) * r];
  const up = th + Math.PI / 2 - al, dn = th - Math.PI / 2 + al, P = []; const arc = (cy, cz, r, a, b) => { const n = Math.max(4, Math.ceil(Math.abs(b - a) * r / 0.004)); for (let i = 0; i <= n; i++) P.push(at(cy, cz, r, a + ((b - a) * i) / n)); };
  arc(y1, z1, r1, dn + 6.2832, up); arc(y0, z0, r0, up, dn); // round the back wheel, along the top, round the front
  { const [ay, az] = at(y0, z0, r0, dn), [by, bz] = at(y1, z1, r1, dn); for (let i = 1; i < 24; i++) { const t = i / 24; P.push([ay + (by - ay) * t - sag * 4 * t * (1 - t), az + (bz - az) * t]); } }
  P.push(P[0]); const len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = len[len.length - 1], n = 2 * Math.round(L / 0.0159 / 2), pos = [], w = (s) => { s = ((s % L) + L) % L; let i = 1; while (len[i] < s) i++; const t = (s - len[i - 1]) / (len[i] - len[i - 1] || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; };
  for (let i = 0; i < n; i++) {
    const [ay, az] = w((i / n) * L), [by, bz] = w(((i + 1) / n) * L), l = Math.hypot(by - ay, bz - az) || 1, uy = (by - ay) / l, uz = (bz - az) / l, wide = i % 2 ? 0.0064 : 0.0042, h = i % 2 ? 0.0056 : 0.0062, half = l / 2 + 0.0024, c = LINK.map(([a, b, e]) => [x + a * wide, (ay + by) / 2 + uy * e * half + uz * b * h, (az + bz) / 2 + uz * e * half - uy * b * h]);
    for (const [a, b, d, e] of SIDES) for (const k of [a, d, b, a, e, d]) pos.push(...c[k]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); K.add(g, f);
}

// One spring leg behind the engine, leaning forward the way it is loaded: its foot on a bridge between the arms (K), its head
// on a tube across the frame (C). The rod and the cup it stands in go up and down with the arm, the spring stays in the frame
function monoshock(C, K, M, { up = [0.735, -0.085], lo = [0.462, -0.335], half = 0.105, r = 0.034, f = fin(0x5c2a1e, 0.6, 0.4, 0.6) } = {}) {
  const dy = up[0] - lo[0], dz = up[1] - lo[1], l = Math.hypot(dy, dz), tilt = Math.atan2(dz, dy), G = (g, d) => g.rotateX(tilt).translate(0, lo[0] + (dy / l) * d, lo[1] + (dz / l) * d), on = (T, prof, m, n = 18) => T.add(G(turn(prof, n, 'y'), 0), m);
  K.add(rbox(0.17, 0.032, 0.05, 0.01, 0, lo[0] - 0.036, lo[1] - 0.004), M.steel); for (const s of [1, -1]) K.add(rbox(0.008, 0.052, 0.036, 0.004, s * 0.021, lo[0] - 0.006, lo[1]), M.steel);
  K.add(rod([-0.034, lo[0], lo[1]], [0.034, lo[0], lo[1]], 0.0085, 8), M.dark); K.add(rod([-0.0155, lo[0], lo[1]], [0.0155, lo[0], lo[1]], 0.0175, 12), M.cast);
  on(K, [[0.001, 0.012], [0.012, 0.012], [0.013, 0.03], [r * 0.7, 0.036], [r + 0.0085, 0.04], [r + 0.0095, 0.066], [r + 0.0065, 0.066], [r * 0.9, 0.046], [0.0085, 0.046], [0.0085, l * 0.62]], M.chrome);
  const a = l * 0.17, b = l * 0.82, n = 7, N = n * 14; // seven turns between the cup and the adjuster ring
  C.add(G(tube(Array.from({ length: N + 1 }, (_, i) => { const t = i / N, w = t * n * 6.2832; return [Math.cos(w) * r, a + (b - a) * t, Math.sin(w) * r]; }), 0.0062, N + 10, 5), 0), f);
  on(C, [[0.001, l * 0.4], [0.0165, l * 0.4], [0.0185, l * 0.42], [0.0195, l * 0.8], [r + 0.009, l * 0.822], [r + 0.009, l * 0.845], [0.0225, l * 0.855], [0.0225, l * 0.9], [0.014, l * 0.93], [0.001, l * 0.94]], M.dark);
  C.add(rod([-half, ...up], [half, ...up], 0.0125, 10), M.steel); C.add(rod([-0.0165, ...up], [0.0165, ...up], 0.0215, 14), M.cast);
  C.add(G(loft([[-0.036, 0, 0, 0.0165, 0.0165, 1], [0.036, 0, 0, 0.0165, 0.0165, 1]], { seg: 14, sub: 1 }).rotateX(Math.PI / 2 - 0.35).translate(0, 0, -0.045), l * 0.86), M.cast); // the little tank for its oil
}

export function drive(C, K, M, { py = 0.42, pz = -0.2, ay = 0.32, az = -0.68, x = 0.085, f, shock = {} }) { // swingarm, sprocket, chain, shock
  for (const s of [1, -1]) {
    K.add(loft([[pz, s * (x + 0.005), py, 0.022, 0.045, 0.6], [pz - 0.18, s * (x + 0.03), py - 0.015, 0.02, 0.048, 0.6], [az + 0.08, s * (x + 0.035), ay + 0.01, 0.017, 0.034, 0.6], [az - 0.07, s * (x + 0.035), ay, 0.015, 0.03, 0.6]], { seg: 12, sub: 3 }), f);
    K.add(turn([[0.001, 0], [0.018, 0], [0.018, s * 0.016], [0.001, s * 0.018]], 8).translate(s * (x + 0.05), ay, az), M.steel);
  }
  K.add(rbox(x * 2, 0.07, 0.07, 0.02, 0, py - 0.01, pz - 0.06), f);
  chainRun(K, M, { x: -(x + 0.012), front: [py - 0.05, pz + 0.05, 0.036], back: [ay, az, 0.095] });
  monoshock(C, K, M, shock);
}

export const cable = (K, M, pts, r = 0.0055) => K.add(tube(pts, r, 14, 5), M.rubber);
// A cable or hose that goes from one thing to another: a ferrule crimped on each end (ends: which), and screw
// adjusters with their locknuts at `adjust` (0..1 along it)
export function line(K, M, pts, { r = 0.0044, f = M.rubber, seg = 24, ends = [1, 1], adjust = [], metal = M.steel } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  const on = (t, prof, s = 1, n = 8) => { const p = c.getPointAt(t); K.add(turn(prof.map(([a, b]) => [a * r, b]), n, 'z').applyQuaternion(q.setFromUnitVectors(Z, c.getTangentAt(t).multiplyScalar(s))).translate(p.x, p.y, p.z), metal); };
  K.add(tube(pts, r, seg, 6), f); if (ends[0]) on(0, FERRULE); if (ends[1]) on(1, FERRULE, -1);
  for (const t of adjust) { on(t, [[1, -0.016], [1.75, -0.014], [1.75, 0.002], [1.2, 0.003], [1.2, 0.01], [1, 0.011]], 1, 10); on(t, [[1.2, 0.003], [2.1, 0.0032], [2.1, 0.0075], [1.2, 0.008]], 1, 6); }
}
const FERRULE = [[0.001, -0.005], [1.5, -0.005], [1.65, -0.003], [1.65, 0.004], [1.4, 0.005], [1.4, 0.014], [1.02, 0.016]];
// a cable clip: a loop of strip round the line at p, bolted down at q
export function pclip(K, p, q, r = 0.0044) {
  const a = new THREE.Vector3(...p), d = new THREE.Vector3(...q).sub(a), l = d.length(); d.normalize(); const s = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d));
  K.add(tube([0, 1, 2, 3, 4, 5, 6].map((i) => { const w = (i / 6) * 5.4 + 0.44, u = new THREE.Vector3().crossVectors(s, d); return a.clone().addScaledVector(d, Math.cos(w) * r * 1.35).addScaledVector(u, Math.sin(w) * r * 1.35).toArray(); }), r * 0.42, 10, 5), X.bolt);
  K.add(rod(a.clone().addScaledVector(d, r).toArray(), q, r * 0.75, 5), X.bolt); if (l > r * 3) K.add(turn([[0.001, 0.004], [r * 1.5, 0.003], [r * 1.5, -0.003]], 6, 'z').applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d)).translate(...q), X.bolt);
}
// The lever's end of it all: a perch clamped round the bar at p, bar running along e, with the barrel the cable leaves
// through; hyd: a brake that works with oil, so a cylinder and its little tank instead
export function perch(S, M, p, e, { r = 0.013, hyd = false } = {}) {
  const E = new THREE.Vector3(...e).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), E), put = (g, f) => S.add(g.applyQuaternion(q).translate(...p), f);
  put(turn([[r, -0.012], [r + 0.006, -0.011], [r + 0.006, 0.011], [r, 0.012]], 12, 'z'), M.cast);
  const o = new THREE.Vector3(p[0], p[1] - 0.002, p[2] + r + 0.01).addScaledVector(E, -0.004); S.add(rbox(0.02, 0.016, 0.026, 0.004, o.x, o.y, o.z), M.cast);
  if (hyd) { S.add(turn([[0.001, -0.03], [0.0095, -0.029], [0.0095, 0.02], [0.001, 0.021]], 10, 'z').applyQuaternion(q).translate(o.x, o.y, o.z), M.cast); S.add(rbox(0.036, 0.024, 0.026, 0.005, o.x - E.x * 0.008, o.y + 0.02, o.z - E.z * 0.008), M.cast); S.add(rbox(0.039, 0.004, 0.029, 0.0015, o.x - E.x * 0.008, o.y + 0.034, o.z - E.z * 0.008), X.bolt); }
  return o.addScaledVector(E, hyd ? -0.032 : -0.012).toArray(); // where the line starts, heading along -e
}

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
