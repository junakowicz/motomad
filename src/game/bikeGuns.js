import * as THREE from 'three';
import { Mold, fin, tube, rod, turn, rbox } from './mold.js';

// ---------------------------------------------------------------------------
// The guns that ride on the bike: a bracket off the frame, a yoke, and a head
// that turns. Head space: swivel at the origin, barrel down +z, metres. The
// glowing cells on the back tray are the level, so MK3 is three lights.
// ---------------------------------------------------------------------------
const steel = fin(0x74777a, 0.42, 0.88, 0.4), dark = fin(0x1e1e1f, 0.6, 0.45, 0.22), iron = fin(0x4a3a30, 0.75, 0.6, 0.85), brass = fin(0xa57c36, 0.35, 0.9, 0.25), copper = fin(0xa8552c, 0.35, 0.9, 0.2), rubber = fin(0x141312, 0.92),
  enamel = fin(0xc9cdc6, 0.5, 0.08, 0.5), clay = fin(0x7d5038, 0.4, 0.05, 0.05), cream = fin(0xcbbf9e, 0.6, 0.05, 0.4);
const GLOW = { laser: fin(0xff3a16, 0.25, 0, 0, 1.9), acid: fin(0x9ae62a, 0.25, 0, 0, 1.5), ice: fin(0xa9d8ff, 0.25, 0, 0, 1.5), shock: fin(0x46ccff, 0.25, 0, 0, 1.8), plasma: fin(0xc060ff, 0.25, 0, 0, 1.7) };
const ring = (R, r, z, seg = 24) => new THREE.TorusGeometry(R, r, 7, seg).translate(0, 0, z);
const round = (n, f) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; f(Math.cos(a), Math.sin(a), a, i); } };

const HEADS = {
  laser(K, g) {
    K.add(rbox(0.092, 0.08, 0.17, 0.01, 0, 0, 0.03), iron);
    for (let i = 0; i < 8; i++) K.add(rbox(0.112, 0.098, 0.005, 0.0015, 0, 0, -0.035 + i * 0.019), steel);
    K.add(turn([[0.03, 0.1], [0.044, 0.108], [0.044, 0.15], [0.05, 0.156], [0.052, 0.245], [0.046, 0.247], [0.043, 0.18], [0.03, 0.176]], 26, 'z'), dark);
    K.add(turn([[0.042, 0.182], [0.03, 0.196], [0.001, 0.203]], 26, 'z'), g);
    for (const y of [-0.018, 0, 0.018]) K.add(rod([-0.046, y, 0.236], [0.046, y, 0.236], 0.0025, 6), iron); // the furnace door's own bars
    round(6, (c, s) => K.add(turn([[0.005, 0.156], [0.005, 0.151], [0.001, 0.15]], 6, 'z').translate(c * 0.047, s * 0.047, 0), brass));
    K.add(tube([[0.04, 0.045, 0.09], [0.05, 0.075, 0.03], [0.02, 0.06, -0.06]], 0.006, 16, 6), rubber); return 0.25;
  },
  acid(K, g) {
    K.add(turn([[0.001, -0.05], [0.034, -0.048], [0.038, -0.03], [0.038, 0.085], [0.03, 0.1], [0.018, 0.106], [0.001, 0.106]], 22, 'z'), dark);
    for (const z of [-0.025, 0.075]) K.add(turn([[0.038, z - 0.007], [0.043, z - 0.005], [0.043, z + 0.005], [0.038, z + 0.007]], 22, 'z'), brass);
    K.add(turn([[0.001, 0.042], [0.033, 0.044], [0.036, 0.055], [0.036, 0.118], [0.026, 0.132], [0.001, 0.133]], 22, 'y').translate(0, 0, 0.025), g); // the jar
    for (const y of [0.042, 0.128]) K.add(turn([[0.028, y - 0.006], [0.04, y - 0.004], [0.04, y + 0.006], [0.028, y + 0.009], [0.001, y + 0.009]], 22, 'y').translate(0, 0, 0.025), steel);
    round(5, (c, s) => K.add(rod([c * 0.04, 0.04, 0.025 + s * 0.04], [c * 0.04, 0.13, 0.025 + s * 0.04], 0.0028, 6), iron));
    K.add(tube([[0, 0, 0.1], [0, 0.002, 0.15], [0, 0.012, 0.2]], (t) => 0.015 - t * 0.003, 14, 12), copper);
    K.add(turn([[0.01, 0.19], [0.024, 0.2], [0.028, 0.222], [0.022, 0.224], [0.009, 0.2]], 18, 'z').translate(0, 0.014, 0), brass); K.add(turn([[0.009, 0.2], [0.001, 0.206]], 12, 'z').translate(0, 0.014, 0), g);
    K.add(tube([[0.03, 0.13, 0.03], [0.062, 0.11, 0.06], [0.055, 0.03, 0.1], [0.012, 0.01, 0.13]], 0.0055, 20, 6), rubber); return 0.23;
  },
  ice(K, g) {
    K.add(turn([[0.001, -0.055], [0.036, -0.052], [0.046, -0.036], [0.046, 0.05], [0.036, 0.066], [0.02, 0.07], [0.001, 0.07]], 26, 'z'), enamel);
    K.add(turn([[0.046, 0.002], [0.05, 0.004], [0.05, 0.014], [0.046, 0.016]], 26, 'z'), steel);
    K.add(turn([[0.019, 0.06], [0.019, 0.25], [0.012, 0.252], [0.012, 0.2]], 18, 'z'), steel); K.add(turn([[0.012, 0.215], [0.001, 0.222]], 14, 'z'), g);
    for (let i = 0; i < 9; i++) K.add(turn([[0.019, 0], [0.036 - i * 0.0012, 0.001], [0.036 - i * 0.0012, 0.0035], [0.019, 0.0045]], 22, 'z').translate(0, 0, 0.084 + i * 0.0155), i % 2 ? cream : steel);
    { const p = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.283 * 5; p.push([Math.cos(a) * 0.041, Math.sin(a) * 0.041, 0.078 + i / 60 * 0.13]); } K.add(tube(p, 0.0042, 130, 6), copper); }
    round(7, (c, s, a, i) => K.add(new THREE.ConeGeometry(0.005, 0.022 + (i % 3) * 0.012, 5).rotateX(Math.PI).translate(c * 0.03, -0.045 - (i % 3) * 0.006, 0.1 + i * 0.02), g)); // icicles
    return 0.255;
  },
  shock(K, g) {
    K.add(rbox(0.076, 0.07, 0.1, 0.012, 0, 0, 0), dark); K.add(turn([[0.03, 0.045], [0.04, 0.05], [0.04, 0.06], [0.03, 0.064]], 22, 'z'), brass);
    { const p = [[0.02, 0.058]]; for (let i = 0; i < 4; i++) { const z = 0.064 + i * 0.03; p.push([0.022, z], [0.039 - i * 0.003, z + 0.009], [0.036 - i * 0.003, z + 0.016], [0.022, z + 0.022]); } p.push([0.016, 0.186], [0.001, 0.188]); K.add(turn(p, 26, 'z'), clay); }
    K.add(rod([0, 0, 0.18], [0, 0, 0.21], 0.007, 8), copper); K.add(new THREE.SphereGeometry(0.024, 18, 12).translate(0, 0, 0.226), g);
    round(3, (c, s) => K.add(tube([[c * 0.03, s * 0.03, 0.04], [c * 0.06, s * 0.06, 0.1], [c * 0.062, s * 0.062, 0.19], [c * 0.036, s * 0.036, 0.252]], 0.0046, 22, 7), steel)); // horns the arc climbs off
    K.add(tube([[-0.03, 0.03, 0.03], [-0.05, 0.06, -0.02], [-0.02, 0.05, -0.07]], 0.006, 14, 6), rubber); return 0.25;
  },
  plasma(K, g) {
    K.add(new THREE.SphereGeometry(0.043, 24, 16).scale(1, 1, 1.45).translate(0, 0, 0.022), g); // the cutter's chamber, seen through its cage
    round(8, (c, s) => K.add(tube([[c * 0.022, s * 0.022, -0.05], [c * 0.05, s * 0.05, -0.02], [c * 0.052, s * 0.052, 0.06], [c * 0.03, s * 0.03, 0.105]], 0.0055, 16, 6), iron));
    for (const z of [-0.046, 0.1]) K.add(turn([[0.001, z - 0.008], [0.036, z - 0.008], [0.04, z], [0.036, z + 0.008], [0.001, z + 0.008]], 24, 'z'), dark);
    K.add(turn([[0.02, 0.1], [0.02, 0.2], [0.046, 0.25], [0.041, 0.252], [0.015, 0.2]], 24, 'z'), steel); K.add(turn([[0.017, 0.2], [0.001, 0.206]], 16, 'z'), g);
    for (const z of [0.122, 0.146, 0.17]) { K.add(ring(0.031, 0.0085, z), copper); K.add(ring(0.031, 0.0028, z + 0.012), g); }
    return 0.255;
  },
};

// swivel point on the chassis, and where on the frame its bracket is bolted (rider's left)
const SPOT = { // [where it swivels, where the outrigger is clamped]. Far enough out that the riding camera sees it past the rider's arm; clear of bars, hands and elbows at full lock and full lean
  cross: [[0.44, 0.87, 0.6], [0.134, 0.787, 0.562]], rat: [[0.4, 0.9, 0.35], [0.16, 0.76, 0.257]], bob: [[0.46, 0.92, 0.55], [0.104, 0.85, 0.507]], fat: [[0.52, 0.92, 0.45], [0.239, 0.615, 0.463]],
  motard: [[0.45, 0.8, 0.55], [0.119, 0.725, 0.548]], board: [[0.43, 0.95, 0.42], [0.115, 0.569, 0.29]], saint: [[0.45, 0.98, 0.36], [0.124, 0.591, 0.326]], sport: [[0.46, 0.92, 0.55], [0.197, 0.745, 0.542]],
  regent: [[0.42, 0.95, 0.6], [0.159, 0.815, 0.573]], akira: [[0.43, 0.93, 0.65], [0.179, 0.765, 0.66]], volt: [[0.43, 0.95, 0.7], [0.151, 0.687, 0.699]], fever: [[0.48, 0.95, 0.58], [0.209, 0.706, 0.55]],
};
const FALLBACK = [[0.45, 0.9, 0.6], [0.1, 0.8, 0.5]];
export const spotFor = (style) => SPOT[style] || FALLBACK;

export function buildBikeGun(id, lvl, mat, foot = null) {
  const g = GLOW[id], root = new THREE.Group(), head = new THREE.Group(), B = new Mold({ worn: true }), K = new Mold({ worn: true });
  head.rotation.order = 'YXZ';
  // yoke
  B.add(turn([[0.001, -0.098], [0.036, -0.098], [0.038, -0.092], [0.038, -0.076], [0.03, -0.07], [0.001, -0.07]], 22, 'y'), dark); B.add(rbox(0.142, 0.01, 0.05, 0.003, 0, -0.068, 0), iron);
  if (foot) { // nothing on this bike floats
    const [x, y, z] = foot, d = Math.hypot(x, y, z) || 1, q = [x * 0.12, -0.09, z * 0.12];
    // an outrigger: a main tube, a brace under it to a second clamp, a gusset at the root
    B.add(rod(q, foot, 0.0165, 12), iron); B.add(rod([q[0] * 0.4 + x * 0.25, q[1] * 0.75 + y * 0.25, z * 0.25], [x, y - 0.075, z + 0.012], 0.009, 8), steel); B.add(rod([q[0], q[1] + 0.004, q[2] + 0.025], [x, y + 0.035, z + 0.03], 0.0085, 8), steel);
    B.add(rbox(0.026, 0.045, 0.05, 0.005, x, y - 0.075, z + 0.012), iron); B.add(turn([[0.0215, -0.012], [0.0235, -0.008], [0.0235, 0.008], [0.0215, 0.012]], 12, 'x').translate(x * 0.86 + q[0] * 0.14, y * 0.86 + q[1] * 0.14, z * 0.86 + q[2] * 0.14), brass); B.add(rbox(0.03, 0.075, 0.075, 0.006, x, y + 0.012, z + 0.012), iron);
    for (const s of [-0.022, 0.03]) B.add(turn([[0.007, 0], [0.007, 0.006], [0.001, 0.007]], 6, 'x').translate(x + 0.015, y + 0.012 + s, z + 0.012), brass); void d;
  }
  // trunnions, tray, one lit cell a level
  for (const s of [1, -1]) { B.add(rbox(0.008, 0.088, 0.034, 0.003, s * 0.067, -0.026, 0), iron); K.add(turn([[0.013, 0.058], [0.013, 0.076], [0.008, 0.08], [0.001, 0.08]].map(([a, b]) => [a, b * s]), 12, 'x'), brass); }
  const end = HEADS[id](K, g);
  K.add(rbox(0.05, 0.008, 0.045 + lvl * 0.046, 0.002, 0, -0.03, -0.06 - lvl * 0.023), iron);
  for (let i = 0; i < lvl; i++) { const z = -0.083 - i * 0.046;
    K.add(turn([[0.001, -0.026], [0.018, -0.026], [0.018, -0.006], [0.001, -0.006]], 14, 'y').translate(0, 0, z), dark); K.add(turn([[0.0155, -0.007], [0.0155, 0.032], [0.001, 0.032]], 14, 'y').translate(0, 0, z), g);
    K.add(turn([[0.001, 0.031], [0.0185, 0.031], [0.0185, 0.043], [0.01, 0.048], [0.001, 0.048]], 14, 'y').translate(0, 0, z), dark); K.add(rod([0.019, -0.02, z], [0.019, 0.036, z], 0.002, 5), brass); K.add(rod([-0.019, -0.02, z], [-0.019, 0.036, z], 0.002, 5), brass); }
  if (lvl > 1) { K.add(rbox(0.05, 0.03, 0.09, 0.005, 0, -0.068, 0.1), dark); for (let i = 0; i < 6; i++) K.add(rbox(0.074, 0.044, 0.005, 0.0015, 0, -0.07, 0.064 + i * 0.0145), steel); K.add(tube([[0.02, -0.066, 0.06], [0.045, -0.06, 0.03], [0.035, -0.045, -0.02]], 0.0055, 14, 6), copper); } // MK2: a cooler under the barrel
  if (lvl > 2) { const x = 0.103, y = -0.012; K.add(turn([[0.001, -0.16], [0.016, -0.156], [0.021, -0.145], [0.021, 0.055], [0.016, 0.066], [0.001, 0.07]], 18, 'z').translate(x, y, 0), enamel); for (const z of [-0.12, 0.03]) K.add(turn([[0.021, z - 0.008], [0.0245, z - 0.006], [0.0245, z + 0.006], [0.021, z + 0.008]], 18, 'z').translate(x, y, 0), brass); // MK3: a bottle down the outside
    K.add(turn([[0.0215, -0.075], [0.023, -0.07], [0.023, -0.015], [0.0215, -0.01]], 18, 'z').translate(x, y, 0), g); K.add(tube([[x, y, 0.066], [x - 0.01, y + 0.012, 0.1], [0.05, 0.01, 0.115], [0.025, 0.012, 0.1]], 0.0055, 18, 6), rubber); }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, id === 'acid' ? 0.014 : 0, end);
  root.add(B.mesh(mat)); head.add(K.mesh(mat), muzzle); root.add(head);
  return { root, head, muzzle, id, lvl };
}

// put one on, change it, or take it off
export function fitBikeGun(pm, want) {
  const old = pm.autoGun, tag = want ? `${want.id}${want.lvl}` : ''; if ((old ? `${old.id}${old.lvl}` : '') === tag) return;
  if (old) { old.root.removeFromParent(); old.root.traverse((o) => o.geometry?.dispose()); pm.autoGun = null; }
  if (!want) return;
  const [p, f] = spotFor(pm.style), gun = buildBikeGun(want.id, want.lvl, pm.mat, [f[0] - p[0], f[1] - p[1], f[2] - p[2]]);
  gun.root.position.set(...p); pm.chassis.add(gun.root); pm.autoGun = gun;
}
