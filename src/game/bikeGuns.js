import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, rbox } from './mold.js';
import { lump, toadstool } from './guns.js';
import { spare, cells, cold, plainly, GLOW as BITO } from './bitoHeads.js';
import { now } from './detail.js';

// ---------------------------------------------------------------------------
// The guns that ride on the bike: a bracket off the frame, a yoke, and a head
// that turns. Head space: swivel at the origin, barrel down +z, metres. The
// glowing cells on the back tray are the level, so MK3 is three lights.
// ---------------------------------------------------------------------------
const steel = fin(0x74777a, 0.42, 0.88, 0.4), dark = fin(0x1e1e1f, 0.6, 0.45, 0.22), iron = fin(0x4a3a30, 0.75, 0.6, 0.85), brass = fin(0xa57c36, 0.35, 0.9, 0.25), copper = fin(0xa8552c, 0.35, 0.9, 0.2), rubber = fin(0x141312, 0.92),
  enamel = fin(0xc9cdc6, 0.5, 0.08, 0.5), clay = fin(0x7d5038, 0.4, 0.05, 0.05), cream = fin(0xcbbf9e, 0.6, 0.05, 0.4);
const GLOW = { laser: fin(0xff3a16, 0.25, 0, 0, 1.9), acid: fin(0x9ae62a, 0.25, 0, 0, 1.5), ice: fin(0xa9d8ff, 0.25, 0, 0, 1.5), shock: fin(0x46ccff, 0.25, 0, 0, 1.8), plasma: fin(0xc060ff, 0.25, 0, 0, 1.7),
  bees: fin(0xffa21e, 0.25, 0, 0, 1.8), mirror: fin(0xffe9a0, 0.25, 0, 0, 1.5), thread: fin(0xe9cf96, 0.35, 0, 0, 0.9), valet: fin(0x35e08c, 0.25, 0, 0, 1.9), above: fin(0xbcd8ff, 0.25, 0, 0, 1.7) };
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
  // ---- out of the south and the east: these bring their own additions for MK2 and MK3 (lv)
  bees(K, g, P, lv) { // a tin hive, line two thousand and six, with its key in the side
    const tin = fin(0xa98431, 0.5, 0.3, 0.5, 0, 1), roof = fin(0x6f7072, 0.45, 0.8, 0.5), top = lv > 1 ? 0.076 : 0.044;
    K.add(rbox(0.108, 0.088, 0.142, 0.007, 0, 0, 0.055), tin); for (const z of [0.004, 0.055, 0.106]) K.add(rbox(0.1125, 0.0915, 0.0055, 0.002, 0, 0, z), brass); K.add(rbox(0.12, 0.006, 0.158, 0.002, 0, -0.044, 0.058), iron);
    if (lv > 1) { K.add(rbox(0.1, 0.034, 0.13, 0.006, 0, 0.061, 0.053), { ...tin, c: 0x9c6f28 }); K.add(rbox(0.106, 0.005, 0.138, 0.0015, 0, 0.0455, 0.054), iron); for (const s of [1, -1]) K.add(rbox(0.006, 0.01, 0.04, 0.002, s * 0.052, 0.062, 0.053), dark); } // a second storey
    for (const s of [1, -1]) K.add(rbox(0.071, 0.0045, 0.172, 0.0015, s * 0.031, top + 0.016, 0.056, 0, 0, -s * 0.42), roof); K.add(rod([0, top + 0.031, -0.03], [0, top + 0.031, 0.142], 0.0042, 8), roof); for (const z of [-0.014, 0.126]) K.add(loft([[z - 0.002, 0, top + 0.004, 0.047, 0.004, 0.5], [z + 0.002, 0, top + 0.012, 0.028, 0.012, 0.5]], { seg: 10, sub: 1 }), tin);
    K.add(turn([[0.001, 0.13], [0.046, 0.13], [0.046, 0.134], [0.001, 0.135]], 6, 'z').rotateZ(0.5236), dark); const hole = (x, y) => { K.add(turn([[0.0125, 0.133], [0.0135, 0.137], [0.0105, 0.1385], [0.0098, 0.134]], 6, 'z').translate(x, y, 0), brass); K.add(turn([[0.01, 0.1352], [0.0005, 0.1356]], 6, 'z').translate(x, y, 0), g); }; hole(0, 0); for (let i = 0; i < 4; i++) { const a = 0.785 + i * 1.571; hole(Math.cos(a) * 0.0335 * 0.9, Math.sin(a) * 0.0335 * 0.86); }
    K.add(rbox(0.06, 0.004, 0.022, 0.001, 0, -0.04, 0.143), roof); K.add(rbox(0.0008, 0.018, 0.036, 0.0003, 0.0568, -0.012, 0.03), fin(0xd8cba2, 0.8)); for (let i = 0; i < 4; i++) K.add(rbox(0.0004, 0.009, 0.0026, 0.0001, 0.0574, -0.012, 0.019 + i * 0.0072), dark);
    { const k = [0.057, 0.014, 0.08], T = P('spin', k); T.add(rod([0.054, k[1], k[2]], [0.078, k[1], k[2]], 0.0048, 10), brass); for (const s of [1, -1]) T.add(new THREE.TorusGeometry(0.0135, 0.0036, 7, 18).rotateY(Math.PI / 2).translate(0.084, k[1] + s * 0.0145, k[2]), brass); T.add(rbox(0.008, 0.012, 0.006, 0.002, 0.082, k[1], k[2]), brass); K.add(turn([[0.013, 0.053], [0.014, 0.057], [0.008, 0.0605]], 16, 'x').translate(0, k[1], k[2]), steel); }
    if (lv > 2) { const y = top + 0.036; K.add(lump(0.013, 0.03, 2).scale(0.8, 0.8, 1.7).translate(0, y + 0.012, 0.035), { ...brass, c: (x, a, z) => (Math.sin(z * 520) > 0.1 ? 0xb98a3c : 0x1c1812) }); K.add(lump(0.0085, 0.02, 2).translate(0, y + 0.014, 0.064), brass); for (const s of [1, -1]) { K.add(rbox(0.036, 0.0012, 0.018, 0.0005, s * 0.022, y + 0.022, 0.042, 0, s * 0.35, s * 0.35), fin(0xcfd6d4, 0.25, 0.7)); K.add(rod([s * 0.004, y + 0.02, 0.07], [s * 0.01, y + 0.03, 0.082], 0.001, 5), dark); K.add(rod([s * 0.008, y + 0.004, 0.04], [s * 0.016, y - 0.004, 0.04], 0.0014, 5), dark); } } // she rides on the roof
    return 0.15;
  },
  mirror(K, g, P, lv) { // a heliostat that lost its field: glass out front on an arm, the works behind it
    const white = fin(0xb9b9b0, 0.5, 0.15, 0.4, 0, 1), glass = fin(0xc9cdc8, 0.05, 1), y = 0.052, z = 0.118, w = 0.196, h = 0.15;
    K.add(turn([[0.001, -0.03], [0.026, -0.03], [0.03, -0.024], [0.03, 0.02], [0.024, 0.026], [0.001, 0.026]], 22, 'x'), dark); K.add(tube([[0, 0.006, 0.0], [0, 0.034, 0.022], [0, y - 0.004, 0.06], [0, y, z - 0.022]], (t) => 0.0135 - t * 0.003, 18, 10), white); K.add(new THREE.SphereGeometry(0.0155, 16, 12).translate(0, y, z - 0.022), steel);
    K.add(rbox(w, h, 0.007, 0.004, 0, y, z), white); K.add(rbox(w - 0.01, h - 0.01, 0.002, 0.001, 0, y, z + 0.0035), dark); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const u = i - 1.5, v = j - 1; K.add(rbox(0.0425, 0.042, 0.0026, 0.0009, u * 0.0452, y + v * 0.0448, z + 0.0056, v * 0.13 + (i % 2) * 0.03, -u * 0.12 + (j % 2) * 0.035), glass); } // twelve small panes, each set a little differently, all of them agreeing for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { K.add(rod([a * 0.007, y + b * 0.006, z - 0.02], [a * w * 0.41, y + b * h * 0.38, z - 0.004], 0.0032, 7), steel); K.add(rbox(0.016, 0.016, 0.0115, 0.002, a * w * 0.46, y + b * h * 0.44, z + 0.0005), brass); }
    K.add(rbox(w * 0.8, 0.01, 0.006, 0.002, 0, y + h * 0.38, z - 0.005), steel); K.add(rbox(w * 0.8, 0.01, 0.006, 0.002, 0, y - h * 0.38, z - 0.005), steel); // stiffeners across the back
    { const r = 0.05; K.add(new THREE.TorusGeometry(r, 0.0045, 6, 20, 2.3).rotateZ(-1.15).rotateY(Math.PI / 2).translate(0.0, y - 0.004, z - 0.026), brass); for (let i = 0; i < 9; i++) { const a = -1.05 + i * 0.2625; K.add(rbox(0.007, 0.004, 0.005, 0.0008, 0, Math.sin(a) * r, -Math.cos(a) * r, a).translate(0, y - 0.004, z - 0.026), brass); } K.add(turn([[0.001, -0.014], [0.0105, -0.012], [0.0105, 0.012], [0.001, 0.014]], 10, 'x').translate(0, 0.012, 0.038), steel); } // the arc it climbs, and the pinion
    const eye = (x, q, f) => { K.add(turn([[0.001, -0.026], [0.013, -0.024], [0.014, -0.004], [0.017, 0], [0.017, 0.03], [0.0145, 0.031], [0.013, 0.006]], 18, 'z').rotateX(-0.34).translate(x, q, z - 0.004), f); K.add(turn([[0.0128, 0.012], [0.0003, 0.0155]], 16, 'z').rotateX(-0.34).translate(x, q, z - 0.004), g); K.add(rbox(0.01, 0.02, 0.012, 0.002, x, q - 0.018, z - 0.004), iron); }; eye(0.05, y + h / 2 + 0.03, dark); // the star tracker: how it knows where to look
    if (lv > 1) for (const s of [1, -1]) { K.add(rbox(0.036, h * 0.72, 0.005, 0.003, s * (w / 2 + 0.02), y, z + 0.007, 0, -s * 0.32), white); K.add(rbox(0.03, h * 0.72 - 0.008, 0.003, 0.001, s * (w / 2 + 0.02) - s * 0.001, y, z + 0.0104, 0, -s * 0.32), glass); K.add(rod([s * (w / 2 - 0.012), y + 0.03, z - 0.003], [s * (w / 2 + 0.022), y + 0.03, z + 0.003], 0.003, 6), steel); } // wings
    if (lv > 2) { eye(-0.05, y + h / 2 + 0.03, white); K.add(rbox(w * 0.36, 0.022, 0.005, 0.002, 0, y + h / 2 + 0.012, z + 0.001), white); K.add(rbox(w * 0.34, 0.016, 0.003, 0.001, 0, y + h / 2 + 0.012, z + 0.0035), glass); }
    return { end: z + 0.012, y };
  },
  thread(K, g, P, lv) { // the spindle off a machine that knitted houses, and what is wound on it now
    const clean = fin(0xd3d6d2, 0.3, 0.05, 0.03), pale = { ...fin(0xe0d2ae, 0.72, 0, 0, 0.1), c: (x, y, z) => (Math.sin(z * 1900 + Math.atan2(y, x) * 2) > 0.1 ? 0xe9dcba : 0xa8946a) }, fat = 0.036 + lv * 0.0045, moss = fin(0x55632d, 0.95);
    const S = P('spin', [0, 0.012, 0.05]), at = (q) => q.translate(0, 0.012, 0); S.add(at(turn([[0.001, -0.036], [0.047, -0.036], [0.049, -0.032], [0.049, -0.026], [0.018, -0.024]], 28, 'z')), clean); S.add(at(turn([[0.018, 0.122], [0.045, 0.124], [0.047, 0.128], [0.045, 0.134], [0.012, 0.136], [0.01, 0.15], [0.001, 0.152]], 28, 'z')), clean);
    const prof = []; for (let i = 0; i <= 34; i++) { const u = i / 34; prof.push([0.019 + (fat - 0.017) * Math.pow(Math.max(0, Math.sin(u * 3.1416)), 0.55) + (i % 2 ? 0.0013 : 0), -0.025 + u * 0.148]); } S.add(at(turn(prof, 26, 'z')), pale); round(6, (c, s, a) => S.add(at(rbox(0.008, 0.02, 0.002, 0.0006, 0, 0.034, -0.037).rotateZ(a)), dark));
    // the guide it leaves by, and the finger that is always out
    K.add(tube([[0.0, -0.05, -0.03], [0.052, -0.048, 0.02], [0.062, -0.02, 0.1], [0.044, 0.012, 0.165], [0.012, 0.012, 0.19]], 0.0052, 30, 8), brass); K.add(new THREE.TorusGeometry(0.0105, 0.0034, 8, 20).translate(0, 0.012, 0.19), brass);
    K.add(tube([[0.034, 0.03, 0.1], [0.026, 0.026, 0.14], [0.004, 0.014, 0.18], [0, 0.012, 0.198], [0.004, 0.004, 0.214], [0.014, 0.0, 0.222], [0.018, 0.008, 0.226]], (t) => 0.0034 * (1 - t * 0.55), 40, 7), pale);
    { const p = []; for (let i = 0; i <= 50; i++) { const a = (i / 50) * 6.283 * 4; p.push([Math.cos(a) * 0.026, 0.012 + Math.sin(a) * 0.026, -0.041 - (i / 50) * 0.022]); } K.add(tube(p, 0.0031, 110, 6), steel); } // rudder cable for a backbone
    const creep = (P0, r = 0.0026) => K.add(tube(P0, (t) => r * (1 - t * 0.7), 18, 5), pale); creep([[0.03, -0.02, -0.02], [0.056, -0.03, -0.012], [0.07, -0.05, 0.0], [0.066, -0.066, 0.012]]); creep([[-0.03, -0.01, 0.0], [-0.058, -0.02, 0.012], [-0.071, -0.044, 0.004], [-0.069, -0.07, -0.006]]); creep([[0.02, -0.03, 0.03], [0.04, -0.05, 0.03], [0.03, -0.068, 0.018]]); K.add(lump(0.014, 0.2, 2, 3).scale(1.1, 0.5, 1.3).translate(0.05, -0.05, 0.018), moss);
    if (lv > 1) { creep([[0.034, 0.04, -0.02], [0.02, 0.066, -0.03], [-0.012, 0.062, -0.05], [-0.03, 0.036, -0.058]], 0.003); creep([[-0.03, 0.04, 0.02], [-0.052, 0.03, 0.05], [-0.056, -0.0, 0.085]], 0.003); toadstool(K, 0.05, -0.044, 0.016, 0.0105, 0.2, -0.5, 0xc08a48); toadstool(K, 0.062, -0.05, 0.03, 0.007, 0.5, -0.9, 0xc08a48); }
    if (lv > 2) { toadstool(K, 0.036, -0.044, 0.034, 0.013, 0.6, -0.1, 0xd09a54); toadstool(K, -0.066, -0.034, 0.008, 0.009, 0, 0.9, 0xd09a54); toadstool(K, -0.062, -0.02, 0.016, 0.0065, 0.2, 0.8, 0xd09a54); K.add(new THREE.TorusGeometry(0.0105, 0.0026, 8, 20).translate(0.0, 0.034, 0.182), brass); creep([[0.02, 0.05, 0.1], [0.006, 0.05, 0.14], [0, 0.034, 0.182], [-0.004, 0.036, 0.204], [-0.014, 0.044, 0.208]], 0.003); }
    return { end: 0.226, y: 0.012 };
  },
  valet(K, g, P, lv) { // somebody has to say it nicely
    const shell = fin(0xdfe1dc, 0.3, 0.03, 0.03), face = fin(0x1b2023, 0.35, 0.2), trim = fin(0xb4b8ba, 0.2, 0.95, 0.03), mint = fin(0x2f8f78, 0.5), paper = fin(0xf0ead2, 0.85), z1 = 0.092;
    K.add(loft([[-0.05, 0, 0.006, 0.036, 0.034, 0.5], [-0.044, 0, 0.006, 0.05, 0.047, 0.45], [0.0, 0, 0.006, 0.054, 0.051, 0.42], [0.05, 0, 0.006, 0.054, 0.051, 0.42], [0.082, 0, 0.006, 0.051, 0.048, 0.45], [z1, 0, 0.006, 0.04, 0.038, 0.5]], { seg: 36, sub: 3 }), shell); K.add(loft([[0.012, 0, 0.006, 0.0552, 0.0522, 0.42], [0.0145, 0, 0.006, 0.0552, 0.0522, 0.42]], { seg: 36, sub: 1 }), face);
    for (const s of [1, -1]) { K.add(turn([[0.001, z1 + 0.004], [0.0085, z1 + 0.002], [0.0115, z1 - 0.004]], 20, 'z').translate(s * 0.021, 0.021, 0), face); K.add(turn([[0.0115, z1 - 0.006], [0.0135, z1 - 0.003], [0.0118, z1 + 0.0015], [0.0105, z1]], 20, 'z').translate(s * 0.021, 0.021, 0), trim); K.add(turn([[0.0026, z1 + 0.0035], [0.0003, z1 + 0.0045]], 10, 'z').translate(s * 0.021 + 0.003, 0.0245, 0), shell); } // two sensors that look like eyes
    K.add(tube([[-0.019, -0.006, z1 - 0.0005], [-0.01, -0.0125, z1 + 0.0015], [0.01, -0.0125, z1 + 0.0015], [0.019, -0.006, z1 - 0.0005]], 0.0028, 18, 7), face); // and a slot that looks like a smile
    K.add(turn([[0.0215, 0.052], [0.0225, 0.057], [0.0185, 0.0605]], 24, 'y').translate(0, 0, 0.042), trim); K.add(turn([[0.0178, 0.057], [0.0178, 0.069], [0.0145, 0.0785], [0.007, 0.0825], [0.0003, 0.0832]], 22, 'y').translate(0, 0, 0.042), g);
    // the ticket is still running
    K.add(rbox(0.0025, 0.007, 0.034, 0.001, 0.0545, -0.018, 0.06), face); { const T = new THREE.PlaneGeometry(0.03, 0.05, 1, 8), q = T.attributes.position; for (let i = 0; i < q.count; i++) { const u = (0.025 - q.getY(i)) / 0.05, x = q.getX(i); q.setXYZ(i, 0.0545 + 0.016 * Math.sin(u * 2.6), -0.018 - u * 0.036, 0.06 + x); } T.computeVertexNormals(); K.add(T, paper); for (let i = 0; i < 3; i++) K.add(rbox(0.0008, 0.0016, 0.021 - i * 0.004, 0.0003, 0.0626 + i * 0.0035, -0.025 - i * 0.0062, 0.06, 0, 0, 0.5), i ? face : fin(0xb03324, 0.8)); }
    K.add(turn([[0.0185, 0.0538], [0.0185, 0.0558], [0.0003, 0.0562]], 26, 'x').translate(0, 0.014, -0.012), mint); K.add(rbox(0.0012, 0.021, 0.0042, 0.0004, 0.0568, 0.014, -0.0165), shell); K.add(new THREE.TorusGeometry(0.0052, 0.0019, 6, 16).rotateY(Math.PI / 2).translate(0.0568, 0.0192, -0.011), shell); // P
    K.add(rod([-0.03, 0.05, -0.025], [-0.037, 0.125 + lv * 0.012, -0.05], 0.0016, 6), trim); K.add(new THREE.SphereGeometry(0.0046, 12, 9).translate(-0.037, 0.127 + lv * 0.012, -0.05), mint); for (const x of [-0.028, 0.028]) K.add(rbox(0.012, 0.012, 0.07, 0.003, x, -0.048, 0.012), rubber);
    if (lv > 1) { K.add(loft([[0.066, 0, -0.03, 0.058, 0.0075, 0.6], [0.09, 0, -0.03, 0.05, 0.0075, 0.6], [0.1, 0, -0.03, 0.034, 0.006, 0.7]], { seg: 24, sub: 3 }), trim); for (const s of [1, -1]) { K.add(turn([[0.008, 0.0525], [0.0085, 0.055], [0.0065, 0.057]], 16, 'y').translate(s * 0.03, 0, 0.066), trim); K.add(turn([[0.0063, 0.055], [0.005, 0.0615], [0.0003, 0.064]], 14, 'y').translate(s * 0.03, 0, 0.066), fin(0xff9a24, 0.3, 0, 0, 1.6)); } } // a bumper, and lamps to say which way
    if (lv > 2) { for (const s of [1, -1]) K.add(loft([[0, 0, 0, 0.004, 0.0035, 0.8], [0.008, 0, 0, 0.0045, 0.008, 0.7], [0.021, 0, 0, 0.005, 0.0125, 0.6]], { seg: 12, sub: 2 }).rotateY(s * Math.PI / 2).translate(0, -0.0245, z1 + 0.0085), fin(0x15161a, 0.7)); K.add(rbox(0.009, 0.0095, 0.011, 0.003, 0, -0.0245, z1 + 0.0095), fin(0x2a2c33, 0.6)); } // dressed for it
    return { end: z1 + 0.012, y: 0.006 };
  },
  above(K, g, P, lv) { // a dish in gold foil, a tracker that knows its stars, and the key left in the lock
    const foil = { ...fin(0xe0a83c, 0.22, 1, 0), c: (x, y, z) => (Math.sin(x * 310 + z * 270) * Math.sin(y * 290 + x * 170) > 0.3 ? 0xffd070 : 0xc98f2c) }, white = fin(0xc9cbc6, 0.45, 0.1, 0.18), R = 0.082, tip = (q) => q.rotateX(-0.5).translate(0, 0.036, 0.052);
    const crease = (q, k) => { const o = q.toNonIndexed(), p = o.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 210 + y * 160) * Math.sin(y * 190 - z * 240) + Math.sin(x * 97 - y * 121 + 2); p.setXYZ(i, x + n * k * 0.4, y - n * k * 0.3, z + n * k); } o.deleteAttribute('normal'); o.computeVertexNormals(); return o; };
    K.add(rbox(0.07, 0.062, 0.088, 0.008, 0, 0, 0.004), white); K.add(crease(rbox(0.074, 0.046, 0.05, 0.006, 0, 0.0, 0.0), 0.0009), foil); K.add(tube([[0, 0.02, 0.01], [0, 0.034, 0.022], [0, 0.04, 0.04]], 0.012, 10, 10), dark);
    { const pr = [], n = 9; for (let i = 0; i <= n; i++) { const r = 0.004 + (R - 0.004) * (i / n); pr.push([r, (r * r) / (R * R) * 0.032]); } for (let i = n; i >= 0; i--) { const r = 0.004 + (R - 0.004) * (i / n); pr.push([r + 0.0006, (r * r) / (R * R) * 0.032 - 0.0045]); } K.add(tip(crease(turn(pr, 26, 'z'), 0.0012)), foil); K.add(tip(new THREE.TorusGeometry(R, 0.0036, 7, 36).translate(0, 0, 0.031)), steel); }
    round(8, (c, s) => K.add(tip(tube([0.15, 0.45, 0.72, 0.97].map((u) => [c * R * u, s * R * u, u * u * 0.032 - 0.0075]), 0.0024, 12, 6)), steel)); round(3, (c, s, a) => { const q = [Math.cos(a + 0.52), Math.sin(a + 0.52)]; K.add(tip(rod([q[0] * R * 0.93, q[1] * R * 0.93, 0.029], [q[0] * 0.007, q[1] * 0.007, 0.088], 0.0022, 6)), white); }); K.add(tip(turn([[0.001, 0.099], [0.0085, 0.098], [0.0105, 0.09], [0.0125, 0.079], [0.0112, 0.079]], 18, 'z')), white); K.add(tip(turn([[0.0108, 0.0805], [0.0003, 0.0775]], 16, 'z')), g);
    // star tracker, looking straight up past everybody
    K.add(turn([[0.001, 0.02], [0.013, 0.022], [0.0135, 0.052], [0.018, 0.056], [0.019, 0.086], [0.0165, 0.087], [0.0145, 0.06]], 20, 'y').translate(-0.05, 0, -0.022), dark); K.add(turn([[0.0145, 0.066], [0.0003, 0.0695]], 16, 'y').translate(-0.05, 0, -0.022), g); K.add(rbox(0.02, 0.014, 0.018, 0.002, -0.041, 0.026, -0.022), iron);
    { const z = 0.018; K.add(turn([[0.013, 0.0352], [0.013, 0.039], [0.006, 0.0395]], 16, 'x').translate(0, 0.004, z), steel); K.add(rod([0.036, 0.004, z], [0.058, 0.004, z], 0.0028, 7), brass); K.add(new THREE.TorusGeometry(0.0098, 0.0028, 7, 18).rotateY(Math.PI / 2).translate(0.06, 0.004, z).rotateX(0), brass); K.add(tube([[0.061, -0.005, z], [0.066, -0.026, z + 0.002], [0.062, -0.04, z - 0.004]], 0.0012, 10, 5), fin(0xa03222, 0.8)); K.add(rbox(0.002, 0.014, 0.02, 0.0008, 0.062, -0.046, z - 0.004), fin(0xb03a28, 0.7)); } // the uplink key and its red tag
    K.add(tube([[-0.02, -0.02, -0.04], [-0.045, -0.034, -0.05], [-0.055, -0.01, -0.035], [-0.05, 0.018, -0.024]], 0.0042, 18, 6), rubber);
    if (lv > 1) for (const s of [1, -1]) { K.add(rod([s * 0.034, -0.008, -0.022], [s * 0.066, -0.008, -0.022], 0.0032, 7), steel); K.add(rbox(0.074, 0.0035, 0.05, 0.001, s * 0.102, -0.008, -0.022, 0.32), steel); for (let i = 0; i < 3; i++) K.add(rbox(0.0215, 0.0012, 0.045, 0.0004, s * (0.0785 + i * 0.0235), -0.0055, -0.0212, 0.32), fin(0x16264a, 0.15, 0.6)); } // it has opened its wings
    if (lv > 2) { const p = []; for (let i = 0; i <= 60; i++) { const a = (i / 60) * 6.283 * 6; p.push([0.05 + Math.cos(a) * 0.0085, 0.036 + (i / 60) * 0.07, -0.03 + Math.sin(a) * 0.0085]); } K.add(tube(p, 0.0016, 120, 5), copper); K.add(rod([0.05, 0.02, -0.03], [0.05, 0.112, -0.03], 0.0024, 6), white); K.add(turn([[0.019, 0.032], [0.019, 0.035], [0.001, 0.036]], 18, 'y').translate(0.05, 0, -0.03), steel); K.add(tip(new THREE.TorusGeometry(R + 0.009, 0.0022, 6, 36).translate(0, 0, 0.035)), g); }
    return { end: 0.128, y: 0.078 };
  },
};

// swivel point on the chassis, and where on the frame its bracket is bolted (rider's left)
const SPOT = { // [where it swivels, where the outrigger is clamped, what of the bike carries it if not the frame]. Far enough out that the riding camera sees it past the rider's arm; clear of bars, hands and elbows at full lock and full lean
  cross: [[0.44, 0.87, 0.6], [0.134, 0.787, 0.562]],
  stroke: [[0.44, 0.88, 0.5], [0.03, 0.6, 0.3]],
  rat: [[0.4, 0.9, 0.35], [0.16, 0.76, 0.257]],
  bob: [[0.46, 0.92, 0.55], [0.104, 0.85, 0.507]],
  fat: [[0.52, 0.92, 0.45], [0.239, 0.615, 0.463]],
  motard: [[0.45, 0.68, 0.52], [0.106, 0.62, 0.33]],
  board: [[0.43, 0.95, 0.42], [0.115, 0.569, 0.29]],
  saint: [[0.45, 0.98, 0.36], [0.124, 0.591, 0.326]],
  sport: [[0.46, 0.92, 0.55], [0.077, 0.572, 0.39]],
  regent: [[0.42, 0.95, 0.6], [0.159, 0.815, 0.573]],
  akira: [[0.45, 0.9, 0.6], [0.152, 0.79, 0.6]],
  volt: [[0.43, 0.95, 0.7], [0.161, 0.687, 0.725]],
  fever: [[0.48, 0.95, 0.54], [0.208, 0.706, 0.42]],
  milk: [[0.44, 0.88, 0.55], [0.112, 0.660, 0.384]],
  tissue: [[0.44, 0.88, 0.52], [0.058, 0.488, 0.340]],
  nature: [[0.42, 0.95, 0.64], [0.089, 0.615, 0.514]],
  ten: [[0.28, 0.87, 0.77], [0.141, 0.66, 0.595], 'steer'], // on the outer face of the fork blade, ahead of the wings, and it turns with the bars: beside them it would dig into the road at full lean, and the wings would sweep into it at full lock
};
const FALLBACK = [[0.45, 0.9, 0.6], [0.1, 0.8, 0.5]];
export const spotFor = (style) => SPOT[style] || FALLBACK;

const SOUTH = { bees: 1, mirror: 1, thread: 1, valet: 1, above: 1, spare: 1, cells: 1, cold: 1 }, SPOTLESS = { mirror: 1, thread: 1, valet: 1, above: 1 }; // the yoke is from here and looks it; what it carries never broke

Object.assign(HEADS, { spare, cells, cold }); Object.assign(GLOW, BITO);
// plain: the outline and what moves, for a machine nobody looks at from arm's length
export function buildBikeGun(id, lvl, mat, foot = null, plain = false) {
  const g = GLOW[id], root = new THREE.Group(), head = new THREE.Group(), B = new Mold({ worn: true }), wm = () => new Mold({ worn: !SPOTLESS[id] }), K = wm();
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
  const molds = {}, piv = {}, south = !!SOUTH[id], out = plainly(plain, () => HEADS[id](K, g, (n, p) => { piv[n] = p; return (molds[n] ??= wm()); }, lvl)), end = out.end ?? out, up = out.y ?? (id === 'acid' ? 0.014 : 0);
  K.add(rbox(0.05, 0.008, 0.045 + lvl * 0.046, 0.002, 0, -0.03, -0.06 - lvl * 0.023), iron);
  for (let i = 0; i < lvl; i++) { const z = -0.083 - i * 0.046;
    K.add(turn([[0.001, -0.026], [0.018, -0.026], [0.018, -0.006], [0.001, -0.006]], 14, 'y').translate(0, 0, z), dark); K.add(turn([[0.0155, -0.007], [0.0155, 0.032], [0.001, 0.032]], 14, 'y').translate(0, 0, z), g);
    K.add(turn([[0.001, 0.031], [0.0185, 0.031], [0.0185, 0.043], [0.01, 0.048], [0.001, 0.048]], 14, 'y').translate(0, 0, z), dark); K.add(rod([0.019, -0.02, z], [0.019, 0.036, z], 0.002, 5), brass); K.add(rod([-0.019, -0.02, z], [-0.019, 0.036, z], 0.002, 5), brass); }
  if (lvl > 1 && !south) { K.add(rbox(0.05, 0.03, 0.09, 0.005, 0, -0.068, 0.1), dark); for (let i = 0; i < 6; i++) K.add(rbox(0.074, 0.044, 0.005, 0.0015, 0, -0.07, 0.064 + i * 0.0145), steel); K.add(tube([[0.02, -0.066, 0.06], [0.045, -0.06, 0.03], [0.035, -0.045, -0.02]], 0.0055, 14, 6), copper); } // MK2: a cooler under the barrel
  if (lvl > 2 && !south) { const x = 0.103, y = -0.012; K.add(turn([[0.001, -0.16], [0.016, -0.156], [0.021, -0.145], [0.021, 0.055], [0.016, 0.066], [0.001, 0.07]], 18, 'z').translate(x, y, 0), enamel); for (const z of [-0.12, 0.03]) K.add(turn([[0.021, z - 0.008], [0.0245, z - 0.006], [0.0245, z + 0.006], [0.021, z + 0.008]], 18, 'z').translate(x, y, 0), brass); // MK3: a bottle down the outside
    K.add(turn([[0.0215, -0.075], [0.023, -0.07], [0.023, -0.015], [0.0215, -0.01]], 18, 'z').translate(x, y, 0), g); K.add(tube([[x, y, 0.066], [x - 0.01, y + 0.012, 0.1], [0.05, 0.01, 0.115], [0.025, 0.012, 0.1]], 0.0055, 18, 6), rubber); }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, up, end);
  root.add(B.mesh(mat)); head.add(K.mesh(mat), muzzle); root.add(head); if (out.glass) { const m = new THREE.Mesh(out.glass, out.clear); m.renderOrder = 3; head.add(m); }
  const parts = {}; for (const n in molds) { const o = new THREE.Group(), m = molds[n].mesh(mat); o.position.set(...piv[n]); m.position.set(-piv[n][0], -piv[n][1], -piv[n][2]); o.add(m); head.add(o); parts[n] = o; } // what turns by itself
  return { root, head, muzzle, parts, id, lvl, plain };
}

// put one on, change it, or take it off
export function fitBikeGun(pm, want) {
  const old = pm.autoGun, tag = want ? `${want.id}${want.lvl}` : ''; if ((old ? `${old.id}${old.lvl}` : '') === tag) return;
  if (old) { old.root.removeFromParent(); old.root.traverse((o) => o.geometry?.dispose()); pm.autoGun = null; }
  if (!want) return;
  const [p, f, host] = spotFor(pm.style), gun = buildBikeGun(want.id, want.lvl, pm.mat, [f[0] - p[0], f[1] - p[1], f[2] - p[2]], pm.light || now.rank < 2);
  gun.root.position.set(...p); if (host) { gun.root.position.sub(pm.rig.pivot); pm.rig[host].add(gun.root); } else pm.chassis.add(gun.root); pm.autoGun = gun;
}
