import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, rbox } from './mold.js';
import { plate, screw } from './guns.js';

// ---------------------------------------------------------------------------
// What people hit each other with (melee.js), made of what lies about: bikes,
// lorries, a building site, a cattle farm. Origin in the palm of the right hand,
// the business end down +z, metres. Every one has its own outline. fore: where the
// left hand goes, for the ones that take two; the marks 2 and 3 are to be seen.
//   chain  the links hang by themselves (Links); disc, ram: parts that move; arm: goes on the forearm
// ---------------------------------------------------------------------------
const steel = fin(0x8d9094, 0.34, 0.92, 0.22), dark = fin(0x35373a, 0.5, 0.8, 0.3), old = fin(0x57524c, 0.6, 0.75, 0.55), edge = fin(0xc4c7ca, 0.2, 0.96, 0.05), black = fin(0x17181a, 0.62, 0.15, 0.04), rubber = fin(0x1d1d1e, 0.85, 0, 0.02), brass = fin(0xb08439, 0.32, 0.92, 0.14),
  leather = fin(0x3f2a18, 0.82), tape = fin(0x6b6657, 0.88), cloth = fin(0x5a2f28, 0.9), red = fin(0x8c2f22, 0.5, 0.2, 0.35), yellow = fin(0xb08a26, 0.55, 0.2, 0.35), copper = fin(0xa5623a, 0.35, 0.9, 0.12), spark = fin(0x9fd4ff, 0.3, 0, 0, 1.6),
  ash = { ...fin(0, 0.6, 0, 0.02), c: (x, y, z) => (Math.sin((y * 0.9 + x * 0.6) * 620 + Math.sin(z * 26) * 1.6) > 0.35 ? 0x7c5b36 : 0x94713f) };
const wrap = (K, z0, z1, r, f, n = 7) => { K.add(rod([0, 0, z0], [0, 0, z1], r, 12), f); for (let i = 0; i < n; i++) { const z = z0 + ((i + 0.5) / n) * (z1 - z0); K.add(turn([[r - 0.001, -0.005], [r + 0.0016, -0.002], [r + 0.0016, 0.002], [r - 0.001, 0.005]], 12, 'z').rotateX(i % 2 ? 0.09 : -0.09).translate(0, 0, z), f); } };
const weld = (K, x, y, z, n = 5, l = 0.02, ax = 0) => { for (let i = 0; i < n; i++) { const d = (i / (n - 1) - 0.5) * l; K.add(new THREE.SphereGeometry(0.0034, 6, 5).translate(x + (ax === 0 ? d : 0), y + (ax === 1 ? d : 0), z + (ax === 2 ? d : 0)), old); } };

const MAKE = {
  // a bar with a socket for the wheel nuts at one end and a lip for the tyre at the other
  iron(P) {
    const K = P('body'); K.add(tube([[0, 0, -0.09], [0, 0, 0.1], [0, 0, 0.34], [0, 0.006, 0.395], [0, 0.034, 0.43], [0, 0.075, 0.436]], 0.0105, 34, 9), steel);
    K.add(turn([[0.011, 0.062], [0.0185, 0.068], [0.0195, 0.112], [0.0165, 0.114], [0.0125, 0.113], [0.0125, 0.096], [0.0005, 0.096]], 12, 'y').translate(0, 0, 0.436), dark);
    K.add(loft([[-0.165, 0, 0.012, 0.015, 0.0022, 0.6], [-0.14, 0, 0.004, 0.0145, 0.004, 0.7], [-0.1, 0, 0, 0.0115, 0.009, 0.9], [-0.085, 0, 0, 0.0105, 0.0105, 1]], { seg: 12 }), steel);
    return {};
  },
  // four rings and a bar for the palm. The fingers go one above the other, as round the grip of a gun
  knuckles(P, lv) {
    const K = P('body'), y0 = 0.034, z = 0.052; for (let i = 0; i < 4; i++) { const y = y0 - i * 0.0235, q = z - Math.abs(i - 1.2) * 0.0035; K.add(new THREE.TorusGeometry(0.0128, 0.0042, 8, 18).rotateY(Math.PI / 2).scale(2.1, 1, 1).translate(0, y, q - 0.012), steel); K.add(loft([[q - 0.002, 0, y, 0.0115, 0.0112, 0.75], [q + 0.009, 0, y, 0.0095, 0.0098, 0.7], [q + 0.015, 0, y, lv > 2 ? 0.004 : 0.0068, lv > 2 ? 0.0045 : 0.0072, 0.8], ...(lv > 2 ? [[q + 0.03, 0, y, 0.0008, 0.0008, 1]] : [])], { seg: 10, sub: 2 }), lv > 2 ? edge : steel); }
    K.add(plate(0.012, [[z - 0.026, y0 + 0.012, 0.005], [z - 0.02, y0 + 0.016, 0.005], [z - 0.016, -0.046, 0.005], [z - 0.024, -0.05, 0.005]], 0.002), dark); K.add(rod([0, y0 + 0.004, -0.004], [0, -0.046, -0.012], 0.0095, 10), tape); for (const [y, q] of [[y0 + 0.012, 0], [-0.049, -0.008]]) K.add(rod([0, y, z - 0.018], [0, y - 0.004, q], 0.0052, 8), dark); if (lv > 1) { K.add(rbox(0.026, 0.092, 0.006, 0.002, 0, -0.002, z + 0.001), dark); for (const y of [0.022, -0.026]) K.add(turn([[0.005, 0], [0.005, 0.003], [0.0005, 0.004]], 6, 'z').translate(0, y, z + 0.004), brass); }
    return { fist: true };
  },
  // a file ground to a point; the teeth it had are still on the flat of it
  knife(P, lv) {
    const K = P('body'); K.add(plate(0.0062, [[0.06, 0.0165], [0.215, 0.015], [0.262, 0.006, 0.02], [0.288, -0.008], [0.25, -0.0135, 0.03], [0.06, -0.0165]], 0.0024), edge); K.add(plate(0.0072, [[0.062, 0.0145], [0.2, 0.013], [0.2, -0.001], [0.062, -0.002]], 0.0006), dark); for (let i = 0; i < 17; i++) K.add(rbox(0.0082, 0.0165, 0.0013, 0.0004, 0, 0.006, 0.069 + i * 0.0077, 0.6), steel);
    K.add(rbox(0.015, 0.056, 0.007, 0.0025, 0, -0.001, 0.057), dark); wrap(K, -0.058, 0.053, 0.0135, leather, 9); K.add(turn([[0.0005, -0.076], [0.013, -0.074], [0.0165, -0.066], [0.0145, -0.057], [0.0005, -0.056]], 14, 'z'), lv > 1 ? brass : dark);
    if (lv > 1) for (const y of [0.026, -0.028]) K.add(new THREE.SphereGeometry(0.0062, 9, 7).translate(0, y, 0.057), brass); if (lv > 2) for (let i = 0; i < 6; i++) K.add(plate(0.0052, [[0.083 + i * 0.0175, 0.0145], [0.0895 + i * 0.0175, 0.0225], [0.097 + i * 0.0175, 0.0145]], 0.001), edge); // teeth along the back
    return {};
  },
  // a wooden handle, a shackle, and the drive chain of a bike with a small sprocket at the end of it
  chain(P, lv) {
    const K = P('body'); K.add(loft([[-0.09, 0, 0, 0.0165, 0.0175], [-0.07, 0, 0, 0.0185, 0.0195], [-0.01, 0, 0, 0.0145, 0.0155], [0.05, 0, 0, 0.0165, 0.0175], [0.085, 0, 0, 0.0155, 0.016]], { seg: 14 }), ash); for (const z of [-0.082, 0.072]) K.add(turn([[0.016, z - 0.007], [0.0188, z - 0.006], [0.0188, z + 0.006], [0.016, z + 0.007]], 14, 'z'), dark); K.add(new THREE.TorusGeometry(0.012, 0.0036, 7, 14).rotateY(Math.PI / 2).translate(0, 0, 0.097), steel); if (lv > 1) wrap(K, -0.045, 0.045, 0.0172, tape, 6);
    // four links to a piece, lying along +z from its own pin
    const link = (Q, n, last) => { for (let i = 0; i < n; i++) { const z = i * LINK, w = i % 2 ? 0.0066 : 0.0096; for (const s of [1, -1]) Q.add(rbox(0.0024, 0.0118, LINK + 0.0112, 0.0045, s * w, 0, z + LINK / 2), i % 2 ? old : dark); Q.add(rod([-0.0128, 0, z], [0.0128, 0, z], 0.003, 7), steel); Q.add(rod([-0.0058, 0, z], [0.0058, 0, z], 0.0056, 9), steel); }
      if (!last) return; const z = n * LINK + 0.03, T = 11, R = 0.041, pts = []; for (let i = 0; i < T; i++) { const a = (i / T) * Math.PI * 2, d = Math.PI / T; for (const [k, r] of [[-0.62, R - 0.009], [-0.24, R], [0.24, R], [0.62, R - 0.009]]) pts.push([z + Math.cos(a + k * d) * r, Math.sin(a + k * d) * r]); } const hole = (r, y, q) => Array.from({ length: 10 }, (_, i) => [q + Math.cos((i / 10) * -6.283) * r, y + Math.sin((i / 10) * -6.283) * r]);
      Q.add(plate(lv > 2 ? 0.011 : 0.0075, pts, 0.0014, [hole(0.0105, 0, z), ...[0, 1, 2, 3].map((i) => hole(0.0052, Math.sin(i * 1.571 + 0.78) * 0.0215, z + Math.cos(i * 1.571 + 0.78) * 0.0215))]), lv > 1 ? edge : steel); if (lv > 2) for (let i = 0; i < T; i += 2) { const a = (i / T) * 6.283; Q.add(turn([[0.0055, 0], [0.004, 0.006], [0.0004, 0.02]], 7, 'y').rotateX(Math.PI / 2 - a).translate(0, Math.sin(a) * (R - 0.004), z + Math.cos(a) * (R - 0.004)), edge); } };
    for (let i = 0; i < PIECES; i++) link(P(`link${i}`), 4, i === PIECES - 1); return { chain: { at: [0, 0, 0.108], piece: LINK * 4, n: PIECES } };
  },
  // one leaf out of a lorry's spring: wide, a little bent, the hole for the bolt still in it
  machete(P, lv) {
    const K = P('body'); K.add(plate(0.0068, [[0.052, 0.014], [0.2, 0.021], [0.4, 0.034], [0.53, 0.05, 0.02], [0.552, 0.03, 0.02], [0.52, -0.014, 0.05], [0.42, -0.034, 0.08], [0.25, -0.0335, 0.1], [0.085, -0.021, 0.02], [0.052, -0.015]], 0.0026, [Array.from({ length: 12 }, (_, i) => [0.47 + Math.cos(i * -0.5236) * 0.0085, 0.02 + Math.sin(i * -0.5236) * 0.0085])]), old);
    K.add(plate(0.0036, [[0.09, -0.0195], [0.25, -0.0285], [0.42, -0.0285], [0.522, -0.008], [0.5555, 0.03], [0.5235, -0.017, 0.05], [0.42, -0.0385, 0.08], [0.25, -0.0385, 0.1], [0.09, -0.0255]], 0.0014), edge); // what the grindstone left bright
    for (const s of [1, -1]) K.add(plate(0.009, [[-0.062, 0.013, 0.006], [0.056, 0.0145, 0.004], [0.056, -0.0155, 0.004], [-0.052, -0.017, 0.006], [-0.074, -0.026, 0.008], [-0.08, 0.004, 0.008]], 0.003, [], s * 0.0078), ash); for (const z of [-0.045, 0, 0.042]) for (const s of [1, -1]) screw(K, brass, s * 0.0122, -0.001, z, 0.0046);
    if (lv > 1) { wrap(K, -0.03, 0.03, 0.0182, cloth, 5); K.add(rbox(0.024, 0.062, 0.008, 0.003, 0, -0.004, 0.058), dark); } if (lv > 2) for (let i = 0; i < 9; i++) K.add(plate(0.0056, [[0.18 + i * 0.026, 0.018 + i * 0.0019], [0.189 + i * 0.026, 0.0305 + i * 0.0019], [0.203 + i * 0.026, 0.0195 + i * 0.0019]], 0.0012), edge);
    return {};
  },
  // scaffolding pipe, and a blade that somebody has welded into the slot at the end
  spear(P, lv) {
    const K = P('body'); const S = 0.32; K.add(rod([0, 0, -0.62], [0, 0, 0.86], 0.0165, 14), old); K.add(turn([[0.0165, -0.62], [0.0195, -0.625], [0.0195, -0.665], [0.0005, -0.668]], 14, 'z'), rubber); wrap(K, -0.07 - S, 0.08 - S, 0.0185, tape, 8); wrap(K, 0.1, 0.28, 0.0185, tape, 9);
    K.add(plate(0.0072, [[0.79, 0.013], [0.875, 0.0145], [0.905, 0.04, 0.006], [0.97, 0.034, 0.05], [1.16, 0], [0.97, -0.034, 0.05], [0.905, -0.04, 0.006], [0.875, -0.0145], [0.79, -0.013]], 0.0028), edge); K.add(plate(0.0088, [[0.88, 0.005], [1.09, 0], [0.88, -0.005]], 0.003), dark); for (const s of [1, -1]) { weld(K, s * 0.0085, 0.012, 0.862, 5, 0.03, 2); weld(K, s * 0.0085, -0.012, 0.862, 5, 0.03, 2); } K.add(turn([[0.017, 0.79], [0.0225, 0.795], [0.0225, 0.82], [0.017, 0.825]], 14, 'z'), dark); K.add(rod([0, 0.02, 0.807], [0, 0.034, 0.807], 0.0045, 6), steel);
    if (lv > 1) for (const s of [1, -1]) K.add(tube([[0, s * 0.02, 0.8], [0, s * 0.058, 0.82], [0, s * 0.082, 0.87], [0, s * 0.075, 0.925]], (t) => 0.0065 * (1 - t * 0.85), 14, 7), steel); // hooks that stop it going in too far
    if (lv > 2) { for (let i = 0; i < 7; i++) K.add(tube([[Math.sin(i * 2.4) * 0.016, Math.cos(i * 2.4) * 0.016, 0.775], [Math.sin(i * 2.4) * 0.034, Math.cos(i * 2.4) * 0.034 - 0.03, 0.74], [Math.sin(i * 2.4) * 0.03, Math.cos(i * 2.4) * 0.03 - 0.1 - (i % 3) * 0.02, 0.728]], 0.004, 8, 5), i % 2 ? cloth : leather); K.add(turn([[0.017, 0.7], [0.0205, 0.703], [0.0205, 0.765], [0.017, 0.768]], 14, 'z'), brass); }
    return { fore: 0.5, back: S };
  },
  // six kilos of steel on a handle of ash
  sledge(P, lv) {
    const K = P('body'), z = 0.6; K.add(loft([[-0.33, 0, 0, 0.0175, 0.022], [-0.3, 0, 0, 0.0155, 0.0195], [-0.1, 0, 0, 0.0145, 0.018], [0.2, 0, 0, 0.0145, 0.018], [0.45, 0, 0, 0.0155, 0.021], [z + 0.045, 0, 0, 0.0145, 0.02]], { seg: 14 }), ash);
    K.add(loft([[-0.105, 0, 0, 0.032, 0.032, 0.5], [-0.1, 0, 0, 0.0365, 0.0365, 0.55], [-0.07, 0, 0, 0.0365, 0.0365, 0.55], [-0.05, 0, 0, 0.0315, 0.0335, 0.7], [0.05, 0, 0, 0.0315, 0.0335, 0.7], [0.07, 0, 0, 0.0365, 0.0365, 0.55], [0.1, 0, 0, 0.0365, 0.0365, 0.55], [0.105, 0, 0, 0.032, 0.032, 0.5]], { seg: 16, sub: 2 }).rotateX(Math.PI / 2).translate(0, 0, z), dark); for (const s of [1, -1]) K.add(turn([[0.0005, s * 0.1075], [0.026, s * 0.1065], [0.0315, s * 0.103]], 16, 'y').translate(0, 0, z), edge);
    K.add(rbox(0.006, 0.026, 0.012, 0.002, 0, 0, z + 0.045), steel); wrap(K, -0.3, -0.16, 0.0205, tape, 7); if (lv > 1) { for (const s of [1, -1]) K.add(rbox(0.005, 0.03, 0.2, 0.002, s * 0.0185, 0, z - 0.13), steel); for (const q of [0.2, 0.09]) for (const s of [1, -1]) screw(K, brass, s * 0.021, 0, z - q, 0.005); wrap(K, -0.05, 0.06, 0.0185, leather, 6); }
    if (lv > 2) for (const s of [1, -1]) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) K.add(turn([[0.0095, 0], [0.0085, 0.004], [0.0004, 0.026]], 4, 'y').scale(1, s, 1).translate(a * 0.0165, s * 0.105, z + b * 0.0165), edge);
    return { fore: -0.23 };
  },
  // a rod with two points at the end of it, and the battery on the handle
  prod(P, lv) {
    const K = P('body'); K.add(rod([0, 0, 0.09], [0, 0, 0.56], 0.0095, 12), yellow); for (const z of [0.12, 0.3, 0.48]) K.add(turn([[0.0095, z - 0.012], [0.0125, z - 0.01], [0.0125, z + 0.01], [0.0095, z + 0.012]], 12, 'z'), black); wrap(K, -0.06, 0.07, 0.0158, rubber, 9); K.add(turn([[0.016, 0.07], [0.027, 0.074], [0.027, 0.084], [0.012, 0.094]], 16, 'z'), black);
    K.add(rbox(0.046, 0.066, 0.09, 0.007, 0, -0.008, -0.108), black); K.add(rbox(0.049, 0.018, 0.092, 0.004, 0, 0.006, -0.108), red); for (const s of [1, -1]) K.add(turn([[0.0055, 0], [0.0055, 0.009], [0.0005, 0.01]], 8, 'y').translate(s * 0.012, 0.025, -0.13), s > 0 ? copper : steel);
    K.add(tube([[0.012, 0.034, -0.13], [0.02, 0.048, -0.09], [0.024, 0.036, 0.02], [0.018, 0.018, 0.1], [0.0125, 0.006, 0.2]], 0.0032, 26, 6), red); K.add(rbox(0.05, 0.03, 0.028, 0.006, 0, 0, 0.565), black);
    for (const s of [1, -1]) { K.add(tube([[s * 0.014, 0, 0.57], [s * 0.027, 0, 0.6], [s * 0.027, 0, 0.655]], (t) => 0.0042 * (1 - t * 0.35), 12, 7), copper); K.add(new THREE.SphereGeometry(0.0055, 9, 7).translate(s * 0.027, 0, 0.657), brass); } const n = lv > 1 ? 13 : 7; for (let i = 0; i < n; i++) K.add(new THREE.TorusGeometry(0.0125, 0.0024, 6, 14).translate(0, 0, 0.545 - i * 0.0052), copper);
    if (lv > 2) { K.add(rbox(0.04, 0.05, 0.06, 0.006, 0, -0.056, -0.1), black); K.add(rbox(0.042, 0.006, 0.05, 0.002, 0, -0.05, -0.1), spark); for (const s of [1, -1]) K.add(tube([[0, s * 0.013, 0.57], [0, s * 0.026, 0.6], [0, s * 0.026, 0.64]], (t) => 0.004 * (1 - t * 0.35), 12, 7), copper); }
    P('arc').add(new THREE.SphereGeometry(0.0042, 7, 5).scale(5.6, 0.5, 0.5).translate(0, 0, 0.657), spark); return { arc: [0, 0, 0.657] };
  },
  // for cutting rails: a tank, a small engine, a belt and a disc that nothing covers any more
  saw(P, lv) {
    const K = P('body'), D = P('disc', [-0.052, -0.006, 0.42]); K.add(tube([[0, -0.052, -0.075], [0, -0.03, -0.088], [0, 0.018, -0.07], [0, 0.026, -0.02], [0, 0.02, 0.055]], 0.0125, 26, 9), rubber); K.add(tube([[0, -0.052, -0.075], [0, -0.066, -0.02], [0, -0.058, 0.05]], 0.0105, 16, 9), black); // the back handle is round the hand
    K.add(rbox(0.12, 0.13, 0.15, 0.018, 0.012, -0.018, 0.13), red); K.add(rbox(0.1, 0.05, 0.12, 0.014, 0.012, 0.062, 0.12), black); for (let i = 0; i < 7; i++) K.add(rbox(0.018, 0.09, 0.0045, 0.0015, 0.078, -0.02, 0.085 + i * 0.0145), steel); K.add(turn([[0.0005, 0.074], [0.04, 0.074], [0.044, 0.07], [0.044, 0.06]], 20, 'x').translate(0, -0.024, 0.16), dark); K.add(turn([[0.011, 0], [0.014, 0.004], [0.014, 0.012], [0.0005, 0.013]], 10, 'y').translate(0.03, 0.086, 0.1), yellow); K.add(tube([[0.07, 0.03, 0.18], [0.098, 0.034, 0.2], [0.1, 0.03, 0.245]], 0.011, 12, 9), old);
    K.add(tube([[-0.055, -0.03, 0.19], [-0.062, 0.075, 0.196], [-0.03, 0.118, 0.2], [0.05, 0.118, 0.2], [0.084, 0.07, 0.196], [0.076, -0.03, 0.19]], 0.0105, 34, 9), black); // the front one goes over the top
    K.add(plate(0.013, [[0.17, 0.03, 0.01], [0.42, 0.03, 0.03], [0.455, -0.006, 0.03], [0.42, -0.042, 0.03], [0.17, -0.05, 0.01]], 0.004, [], -0.034), dark); for (const [y, z] of [[0.01, 0.2], [-0.03, 0.2], [-0.006, 0.31]]) screw(K, brass, -0.041, y, z, 0.006);
    const T = lv > 2 ? 22 : 30, R = 0.158 + (lv > 1 ? 0.012 : 0), pts = []; for (let i = 0; i < T; i++) { const a = (i / T) * 6.2832, d = 6.2832 / T; pts.push([0.42 + Math.cos(a) * R, -0.006 + Math.sin(a) * R], [0.42 + Math.cos(a + d * 0.3) * (R - (lv > 2 ? 0.019 : 0.009)), -0.006 + Math.sin(a + d * 0.3) * (R - (lv > 2 ? 0.019 : 0.009))]); } const ring = (r, n, k = 1) => Array.from({ length: 6 }, (_, j) => [0.42 + Math.cos(n) * r + Math.cos(-j * 1.047) * 0.012 * k, -0.006 + Math.sin(n) * r + Math.sin(-j * 1.047) * 0.012 * k]);
    D.add(plate(0.0046, pts, 0.0015, [0, 1, 2, 3, 4].map((i) => ring(0.092, i * 1.2566)), -0.052), edge); D.add(turn([[0.0005, -0.0125], [0.03, -0.0115], [0.034, -0.006], [0.034, 0.006], [0.03, 0.0115]], 20, 'x').translate(-0.052, -0.006, 0.42), dark); D.add(turn([[0.011, -0.02], [0.011, -0.011]], 6, 'x').translate(-0.052, -0.006, 0.42), brass); D.add(turn([[0.0005, -0.0205], [0.011, -0.02]], 6, 'x').translate(-0.052, -0.006, 0.42), brass);
    return { disc: 'disc', fore: [0.01, 0.118, 0.2], side: true };
  },
  // a steel glove. The cylinder lies along the forearm, and the ram comes out over the knuckles
  piston(P, lv) {
    const K = P('body'), R = P('ram', [0, 0, 0.05]), A = P('arm'); K.add(loft([[-0.055, 0, -0.006, 0.043, 0.05, 0.7], [-0.02, 0, -0.004, 0.049, 0.056, 0.6], [0.03, 0, -0.002, 0.049, 0.056, 0.55], [0.055, 0, -0.002, 0.045, 0.052, 0.5]], { seg: 20 }), dark); for (let i = 0; i < 4; i++) { const y = 0.036 - i * 0.0245; K.add(rbox(0.098, 0.019, 0.05, 0.005, 0, y, 0.026), steel); } for (const s of [1, -1]) for (const y of [0.034, -0.038]) screw(K, brass, s * 0.0495, y, -0.012, 0.005);
    K.add(turn([[0.022, 0.052], [0.026, 0.055], [0.026, 0.068], [0.016, 0.07]], 18, 'z'), brass); R.add(rod([0, 0, 0.02], [0, 0, 0.088], 0.0145, 14), edge); R.add(loft([[0.08, 0, 0, 0.034, 0.04, 0.45], [0.086, 0, 0, 0.039, 0.045, 0.45], [0.112, 0, 0, 0.039, 0.045, 0.45], [0.118, 0, 0, 0.034, 0.04, 0.45]], { seg: 16, sub: 2 }), steel); for (const x of [-0.018, 0.018]) for (const y of [-0.022, 0, 0.022]) R.add(turn([[0.0085, 0], [0.0075, 0.006], [0.0004, lv > 2 ? 0.024 : 0.012]], 4, 'z').translate(x, y, 0.117), lv > 2 ? edge : dark);
    // along the forearm: z runs from the wrist back to the elbow, y away from the arm
    A.add(turn([[0.0005, 0.018], [0.024, 0.02], [0.028, 0.026], [0.028, 0.17], [0.024, 0.178], [0.0005, 0.18]], 20, 'z').translate(0, 0.062, 0), red); for (const z of [0.045, 0.15]) { A.add(turn([[0.0285, z - 0.009], [0.0315, z - 0.008], [0.0315, z + 0.008], [0.0285, z + 0.009]], 20, 'z').translate(0, 0.062, 0), steel); A.add(turn([[0.046, z - 0.012], [0.0505, z - 0.011], [0.0512, z], [0.0505, z + 0.011], [0.046, z + 0.012], [0.046, z - 0.012]], 22, 'z'), leather); A.add(rbox(0.026, 0.024, 0.016, 0.004, 0, 0.042, z), dark); } A.add(turn([[0.0005, 0.17], [0.013, 0.172], [0.013, 0.194], [0.0005, 0.196]], 12, 'z').translate(0, 0.062, 0), brass); A.add(tube([[0.02, 0.072, 0.03], [0.034, 0.078, 0.0], [0.03, 0.062, -0.035]], 0.0055, 14, 7), rubber);
    if (lv > 1) { A.add(turn([[0.0005, 0.03], [0.014, 0.032], [0.017, 0.038], [0.017, 0.15], [0.0005, 0.156]], 16, 'z').translate(0.042, 0.046, 0), yellow); A.add(tube([[0.042, 0.046, 0.155], [0.04, 0.056, 0.19], [0.014, 0.062, 0.2]], 0.0045, 12, 6), rubber); }
    return { fist: true, ram: 'ram', arm: 'arm' };
  },
};
const LINK = 0.0165, PIECES = 8;

// -> { id, lvl, group, parts, fore, ... }. The shapes are kept: five people with the same thing share them
const KEPT = new Map();
export function buildBlow(id, mat, lvl = 1) {
  const known = Object.hasOwn(MAKE, id) ? id : 'iron', key = `${known}:${lvl}`; if (!KEPT.has(key)) { const molds = {}, piv = {}, spec = MAKE[known]((n, p) => { if (p) piv[n] = p; return (molds[n] ??= new Mold()); }, lvl), G = {}; for (const n in molds) G[n] = molds[n].mesh(mat).geometry; KEPT.set(key, { spec, G, piv }); }
  const { spec, G, piv } = KEPT.get(key), group = new THREE.Group(), parts = {}; for (const n in G) { const o = new THREE.Group(), m = new THREE.Mesh(G[n], mat), p = piv[n] || [0, 0, 0]; m.castShadow = true; o.position.set(p[0], p[1], p[2]); m.position.set(-p[0], -p[1], -p[2]); if (spec.back) o.position.z += spec.back; o.add(m); parts[n] = o; group.add(o); }
  const b = { id: known, lvl, group, parts, ...spec }; if (spec.chain) { b.links = new Links(b, spec.chain); b.links.rest(); } if (parts.arc) parts.arc.visible = false; return b;
}

// the same for a shelf: in nobody's hand, and now and then it shows what it does. step(dt) keeps it going
export function showBlow(id, mat, lvl = 1) {
  const b = buildBlow(id, mat, lvl); if (b.parts.arm) b.parts.arm.position.set(0, 0.1, -0.1); let t = 0, was = 0;
  b.step = (dt) => { t += dt; const u = t % 2.6; if (b.chain) return; if (b.ram && u < was) b.out = 1; was = u; stepBlow(b, dt, b.disc ? 0.25 : u > 2 ? 1 : 0); }; return b;
}

// a chain that hangs from the end of its handle, gets left behind and is thrown out by a swing. Pieces of a fixed length between points that remember where they were
const a_ = new THREE.Vector3(), b_ = new THREE.Vector3(), q_ = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
class Links {
  constructor(b, { at, piece, n }) { this.b = b; this.at = new THREE.Vector3(...at); this.l = piece; this.p = Array.from({ length: n + 1 }, () => new THREE.Vector3()); this.o = Array.from({ length: n + 1 }, () => new THREE.Vector3()); this.set = false; }
  // nobody holds it: laid out in a long bow, as it is to be shown
  rest() { let y = this.at.y, z = this.at.z; for (let i = 0; i < this.p.length - 1; i++) { const a = -0.2 - i * 0.2, L = this.b.parts[`link${i}`]; L.position.set(0, y, z); L.quaternion.setFromAxisAngle(a_.set(1, 0, 0), -a); y += Math.sin(a) * this.l; z += Math.cos(a) * this.l; } }
  step(dt) {
    const G = this.b.group, P = this.p, O = this.o, n = P.length; G.updateWorldMatrix(true, false); a_.copy(this.at).applyMatrix4(G.matrixWorld); const s = G.matrixWorld.getMaxScaleOnAxis(), l = this.l * s;
    if (!this.set || P[0].distanceTo(a_) > 1.5) { for (let i = 0; i < n; i++) { P[i].copy(a_); P[i].y -= i * l; O[i].copy(P[i]); } this.set = true; }
    const from = b_.copy(P[0]).clone(), many = Math.min(8, Math.max(1, Math.ceil(dt / 0.009))), h = Math.min(dt, 0.07) / many; for (let k = 1; k <= many && h > 0; k++) {
      P[0].lerpVectors(from, a_, k / many); for (let i = 1; i < n; i++) { const x = P[i].x, y = P[i].y, z = P[i].z, d = 1 - 1.1 * h; P[i].x += (x - O[i].x) * d; P[i].y += (y - O[i].y) * d - 9.81 * h * h; P[i].z += (z - O[i].z) * d; O[i].set(x, y, z); if (P[i].y < 0.02) { P[i].y = 0.02; O[i].x += (x - O[i].x) * 0.4; O[i].z += (z - O[i].z) * 0.4; } }
      for (let r = 0; r < 10; r++) for (let i = 1; i < n; i++) { b_.subVectors(P[i], P[i - 1]); const e = b_.length() || 1e-6, w = i === 1 ? 1 : 0.5; b_.multiplyScalar((e - l) / e); P[i].addScaledVector(b_, -w); if (i > 1) P[i - 1].addScaledVector(b_, 1 - w); }
    }
    G.getWorldQuaternion(q_).invert(); const q0 = q_.clone(); for (let i = 0; i < n - 1; i++) { const L = this.b.parts[`link${i}`]; L.position.copy(a_.copy(P[i])); G.worldToLocal(L.position); b_.subVectors(P[i + 1], P[i]).applyQuaternion(q0).normalize(); L.quaternion.setFromUnitVectors(Z, b_); }
  }
}

// what moves by itself. on: 0..1 how hard it is at it
export function stepBlow(b, dt, on = 0) {
  if (b.links) b.links.step(dt); if (b.disc) { b.spin = (b.spin || 0) + (on * 46 - (b.spin || 0)) * (1 - Math.exp(-dt * (on ? 7 : 1.6))); b.parts.disc.rotation.x += b.spin * dt; } if (b.ram) { b.out = Math.max(0, (b.out || 0) - dt * 3.4); b.parts.ram.position.z = 0.05 + 0.085 * b.out; } if (b.arc) b.parts.arc.visible = on > 0.05 && Math.random() < 0.75;
}
