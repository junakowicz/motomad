import * as THREE from 'three';
import { fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { h1, ss } from './fit.js';

// ---------------------------------------------------------------------------
// What is on a head. Modelled round the helmet's middle: x left, y up, z to the
// front, the skull inside 0.134 x 0.152 x 0.166. Every lid keeps clear of the
// collar (y > -0.13) and of the bars.
//   top   how much bigger than a race helmet its dome is, so that a crest still
//         sits on it; 0: nothing can be fixed to it
//   face  whether something can go in front (a grille, a welder's plate)
// ---------------------------------------------------------------------------
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const STEEL = fin(0x77746c, 0.45, 0.85, 0.45), IRON = fin(0x3c3a37, 0.55, 0.8, 0.6), RUST = fin(0x5a3a26, 0.7, 0.5, 0.85), RUBBER = fin(0x1d1b19, 0.9), LEATHER = fin(0x3e2a1a, 0.75), DARK = fin(0x0d0d0d, 0.9), BONE = fin(0xb9ab8a, 0.7);
const aim = (g, at, dir) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...dir).normalize())).translate(...at);
const shell = (a, e, r = 1) => [Math.sin(a) * Math.cos(e) * 0.134 * r, Math.sin(e) * 0.152 * r, Math.cos(a) * Math.cos(e) * 0.166 * r * (Math.cos(a) < 0 ? 1.05 : 1)];
const ridge = (t, r = 1, x = 0) => { const k = Math.sqrt(Math.max(0, 1 - (x / 0.134) ** 2)); return [x, Math.sin(t) * 0.152 * k * r, Math.cos(t) * 0.166 * k * r * (Math.cos(t) < 0 ? 1.05 : 1)]; };
const dome = (H, r, e0, f, nu = 40, nv = 12, warp = null) => H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI, e = e0(a) + v * (PI / 2 - e0(a)), p = shell(a, e, r); return warp ? warp(p, a, e) : p; }, nu, nv), f);
const hoop = (H, y, w, r, f, a0 = -PI, a1 = PI, n = 32) => H.add(sheet((u, v) => { const a = a0 + (a1 - a0) * u, yy = y + (v - 0.5) * w, k = Math.sqrt(Math.max(0.04, 1 - (yy / 0.152) ** 2)); return [Math.sin(a) * 0.134 * k * r, yy, Math.cos(a) * 0.166 * k * r * (Math.cos(a) < 0 ? 1.05 : 1)]; }, n, 1), f);
const bolt = (H, at, f = STEEL, r = 0.007) => H.add(aim(turn([[r, -0.001], [r * 0.8, r * 0.6], [0.001, r * 0.75]], 7, 'y'), at, at), f);
const facets = (g) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return q; };
// a rag or a knitted thing over everything the lid leaves open
const under = (H, f, { r = 0.94, a = PI, top = 0.35, folds = 0.012 } = {}) => H.add(sheet((u, v) => { const b = (u * 2 - 1) * a, e = top - v * (top + 1.12), p = shell(b, e, r + folds * Math.sin(v * 19 + b * 2)); return [p[0] * (1 - 0.1 * ss(0.5, 1, v)), Math.max(p[1], -0.13), p[2] + (Math.cos(b) > 0 ? 0.014 * Math.sin(v * PI) : 0)]; }, a > 3 ? 34 : 24, 14), f);
const cloth = (c) => { const q = mix(c, 0x2a231a, 0.22); return { ...fin(q, 0.96), c: (x, y) => mix(q, 0x17120d, 0.1 + 0.24 * (0.5 + 0.5 * Math.sin(y * 170 + x * 25))) }; };
const roll = (H, f) => H.add(loft([[-0.135, 0, 0, 0.088, 0.1, 0.95], [-0.1, 0, 0, 0.1, 0.115, 0.95]], { axis: 'y', seg: 20, sub: 1 }), f);
const goggles = (H, { y = -0.004, z = 0.146, gap = 0.043, R = 0.035, glass = fin(0xa85f1c, 0.1, 0.7), rim = IRON, band = LEATHER, r = 1.02 }) => {
  H.add(tube(Array.from({ length: 11 }, (_, i) => { const a = (i / 10 * 2 - 1) * 1.05, p = shell(a, 0, 1.0); return [p[0], y - 0.026 * Math.cos(a * 1.5), p[2] + 0.008]; }), 0.0095, 20, 6), LEATHER);
  for (const s of [1, -1]) { const at = [s * gap, y, z], d = [s * 0.24, 0, 1]; H.add(aim(turn([[R, -0.014], [R * 1.14, 0.002], [R * 1.1, 0.018], [R * 0.93, 0.02], [R * 0.9, 0.012]], 18, 'y'), at, d), rim); H.add(aim(turn([[R * 0.92, 0.013], [R * 0.5, 0.018], [0.001, 0.0195]], 14, 'y'), at, d), glass); }
  H.add(rod([-0.012, y + 0.004, z + 0.016], [0.012, y + 0.004, z + 0.016], 0.005, 6), rim); if (band) hoop(H, y, 0.024, r, band, 0.66, 2 * PI - 0.66, 28);
};

export const LIDS = {
  road: { name: 'FULL FACE', price: 0, towns: [], top: 1, face: true, text: 'Yours. It has done its job once already.' },
  cross: { name: 'PEAK AND VISOR', price: 0, towns: [], top: 1, face: true, text: 'A dirt lid with a peak that keeps the sun off.' },
  open: { name: 'HALF SHELL AND GOGGLES', price: 85, towns: ['ember', 'kampong', 'highcliff', 'lowwater'], top: 1, face: false, text: 'Half a helmet, round goggles, and a rag for the rest of your face.' },

  cap: { name: 'DUST CAP', price: 70, towns: ['lastlight', 'gullport', 'mothercap'], top: 0, face: false, text: 'Stitched from a saddle. The ears come down in winter.', build: (H, C) => {
    const q = mix(0x4a3120, C.helmet, 0.22), L = { ...fin(q, 0.66), c: (x, y, z) => mix(q, 0x1a120c, 0.12 + 0.2 * Math.abs(Math.sin(x * 40 + z * 30))) }, seam = fin(mix(q, 0x120c08, 0.5), 0.8);
    under(H, cloth(mix(0x6a5c46, C.accent, 0.15)), { a: 1.6 }); dome(H, 0.985, (a) => (Math.cos(a) > 0.35 ? 0.2 : -0.1 - 0.62 * ss(0.35, -0.1, Math.cos(a)) + 0.1 * ss(-0.5, -1, Math.cos(a))), L, 44, 14);
    for (const x of [0, -0.07, 0.07]) H.add(tube(Array.from({ length: 12 }, (_, i) => ridge(0.32 + (i / 11) * 2.7, 0.99, x)), 0.0042, 20, 5), seam); H.add(tube(Array.from({ length: 13 }, (_, i) => shell((i / 12 * 2 - 1) * 1.15, 0.19, 0.995)), 0.0072, 24, 6), seam);
    for (const s of [1, -1]) { H.add(sheet((u, v) => { const p = shell(s * (1.05 + u * 0.85), -0.1 - v * 0.72, 1.005 + 0.012 * Math.sin(v * PI)); return [p[0], Math.max(p[1], -0.128), p[2]]; }, 6, 6), L); bolt(H, shell(s * 1.4, -0.34, 1.02), STEEL, 0.009); H.add(tube([shell(s * 1.2, -0.62, 1.0), [s * 0.07, -0.118, 0.1], [0, -0.128, 0.125]], 0.006, 10, 5), seam); }
    goggles(H, { glass: fin(0x5c6a4a, 0.12, 0.6), rim: fin(0x8a6a34, 0.4, 0.8, 0.35), r: 1.012 }); roll(H, cloth(0x5a4f3e));
  } },

  bucket: { name: 'THE BUCKET', price: 120, towns: ['ember', 'pinehollow'], top: 0, face: false, text: 'It carried feed. Now it carries an opinion.', build: (H, C) => {
    const q = mix(0x6d6b63, C.helmet, 0.3), T = { ...fin(q, 0.5, 0.75, 0.7) }, y0 = -0.128, y1 = 0.152, wob = (a, y) => 1 + 0.012 * Math.sin(a * 5 + y * 40) + 0.03 * Math.min(0, Math.sin(a * 2 + 1.3) + 0.55) * Math.exp(-((y - 0.07) ** 2) / 0.002);
    const at = (a, y, r = 1) => { const t = (y - y0) / (y1 - y0), k = (1.06 - 0.075 * t) * wob(a, y) * r; return [Math.sin(a) * 0.137 * k, y, Math.cos(a) * 0.168 * k + 0.002]; };
    H.add(sheet((u, v) => at((u * 2 - 1) * PI, y0 + v * (y1 - y0)), 40, 9), T); H.add(sheet((u, v) => { const p = at((u * 2 - 1) * PI, y1 - 0.006, 1 - v * 0.98); return p; }, 30, 2), T); for (const [y, r] of [[y1, 0.0058], [y0 + 0.004, 0.0062]]) H.add(tube(Array.from({ length: 29 }, (_, i) => at((i / 28) * 2 * PI, y)), r, 44, 6), STEEL);
    H.add(tube(Array.from({ length: 21 }, (_, i) => at((i / 20) * 2 * PI, 0.09, 1.004)), 0.0042, 40, 5), T); // the bucket's own rib
    H.add(sheet((u, v) => at((u * 2 - 1) * 1.05, -0.008 + (v - 0.5) * 0.026, 1.006), 18, 1), DARK); for (const y of [0.008, -0.025]) H.add(tube(Array.from({ length: 11 }, (_, i) => at((i / 10 * 2 - 1) * 1.07, y, 1.008)), 0.0036, 18, 5), RUST);
    H.add(sheet((u, v) => at((u - 0.5) * 0.24, -0.03 - v * 0.094, 1.008 + 0.022 * (1 - Math.abs(u * 2 - 1))), 4, 4), T); for (const s of [1, -1]) for (let i = 0; i < 6; i++) H.add(aim(turn([[0.0055, 0], [0.001, 0.0008]], 7, 'y'), at(s * (0.3 + (i % 3) * 0.13), -0.062 - Math.floor(i / 3) * 0.026, 1.006), [Math.sin(s * 0.4), 0, 1]), DARK);
    for (const s of [1, -1]) { bolt(H, at(s * PI / 2, 0.112, 1.02), IRON, 0.013); H.add(tube([at(s * PI / 2, 0.112, 1.04), [s * 0.158, 0.05, -0.02], [s * 0.15, 0.0, -0.05]], 0.0042, 10, 5), IRON); } roll(H, fin(0x1b1714, 0.95)); // half its handle
  } },

  plate: { name: 'WELDED FACE', price: 165, towns: ['gorge', 'neon'], top: 1.01, face: false, text: 'Six offcuts and a steady hand. The seventh offcut is still in the hand.', build: (H, C) => {
    const q = mix(0x5b5a54, C.helmet, 0.26), T = fin(q, 0.5, 0.8, 0.6), T2 = fin(mix(q, 0x1c1712, 0.35), 0.55, 0.8, 0.7), weld = fin(0x8d887c, 0.45, 0.9, 0.35);
    H.add(facets(sheet((u, v) => shell((u * 2 - 1) * PI, 0.24 + v * (PI / 2 - 0.24), 1.012), 10, 4)), T); H.add(facets(sheet((u, v) => { const p = shell(PI + (u * 2 - 1) * 1.9, 0.26 - v * 1.05, 1.0); return [p[0], Math.max(p[1], -0.13), p[2]]; }, 6, 3)), T2);
    const F = [[[-0.128, 0.062, 0.062], [-0.052, 0.068, 0.17], [0.052, 0.068, 0.17], [0.128, 0.062, 0.062]], [[-0.136, 0.012, 0.06], [-0.056, 0.022, 0.184], [0.056, 0.022, 0.184], [0.136, 0.012, 0.06]], [[-0.13, -0.036, 0.062], [-0.05, -0.03, 0.194], [0.05, -0.03, 0.194], [0.13, -0.036, 0.062]], [[-0.1, -0.122, 0.052], [-0.036, -0.128, 0.166], [0.036, -0.128, 0.166], [0.1, -0.122, 0.052]]];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { const [a, b, c, d] = [F[r][k], F[r][k + 1], F[r + 1][k], F[r + 1][k + 1]]; H.add(sheet((u, v) => [0, 1, 2].map((i) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (c[i] * (1 - u) + d[i] * u) * v), 1, 1), (r + k) % 2 ? T2 : T); }
    for (let r = 1; r < 3; r++) H.add(tube([F[r][0], F[r][1], F[r][2], F[r][3]].flatMap((p, i, A) => (i < 3 ? [p, p.map((v, k) => v + (A[i + 1][k] - v) * 0.5)] : [p])), 0.0042, 24, 5), weld); for (const k of [1, 2]) H.add(tube([0, 1, 2, 3].map((r) => F[r][k]), 0.0042, 14, 5), weld);
    for (const s of [1, -1]) { const E = (u, v, o = 0) => { const x = s * (0.02 + u * 0.062), y = 0.024 - v * 0.026 + u * 0.006, z = Math.abs(x) < 0.055 ? 0.187 : 0.187 - (Math.abs(x) - 0.055) * 1.52; return [x, y, z + 0.004 + o]; }; H.add(sheet((u, v) => E(u, v), 5, 1), DARK); H.add(tube([E(0, 0, 0.001), E(1, 0, 0.001), E(1, 1, 0.001), E(0, 1, 0.001), E(0, 0, 0.001)], 0.0034, 20, 5), T2); for (let i = 0; i < 3; i++) H.add(rod([s * 0.03, -0.062 - i * 0.017, 0.191 - i * 0.004], [s * 0.012, -0.066 - i * 0.017, 0.191 - i * 0.004], 0.0042, 5), DARK); bolt(H, [s * 0.136, 0.03, 0.02], STEEL, 0.013); }
    roll(H, LEATHER);
  } },

  combat: { name: 'GARRISON HELMET', price: 175, towns: ['oracle', 'highcliff', 'gantry'], top: 1.06, face: false, text: 'Rated for shrapnel. Not rated for what comes after shrapnel.', build: (H, C) => {
    const q = mix(0x4b4f40, C.helmet, 0.16), A = fin(q, 0.72, 0.1, 0.25), B = fin(mix(q, 0x13130f, 0.45), 0.7, 0.1, 0.2);
    under(H, fin(0x1a1a17, 0.95)); dome(H, 1.06, (a) => (Math.cos(a) > 0.2 ? 0.3 : 0.3 - 0.86 * ss(0.2, -0.25, Math.cos(a)) + 0.2 * ss(-0.5, -1, Math.cos(a))), A, 44, 13); H.add(tube(Array.from({ length: 33 }, (_, i) => { const a = (i / 32 * 2 - 1) * PI, c = Math.cos(a); return shell(a, c > 0.2 ? 0.3 : 0.3 - 0.86 * ss(0.2, -0.25, c) + 0.2 * ss(-0.5, -1, c), 1.066); }), 0.0052, 60, 5), B);
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.22, p = shell(a, 0.3 - v * 0.42, 1.07 + 0.012 * Math.sin(v * PI)); return p; }, 22, 5), fin(0x2a2416, 0.12, 0.65)); H.add(tube(Array.from({ length: 15 }, (_, i) => shell((i / 14 * 2 - 1) * 1.24, -0.12, 1.075)), 0.0055, 26, 5), B); // visor, brown with dust
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.3, p = shell(a, -0.16 - v * 0.62, 1.05); return [p[0], Math.max(p[1], -0.126), p[2] + 0.03 * Math.min(1, v * 2.4) * Math.cos(a)]; }, 18, 6), B); for (const s of [1, -1]) { for (let i = 0; i < 3; i++) H.add(place(rbox(0.026, 0.0055, 0.008, 0.002), s * 0.034, -0.062 - i * 0.015, 0.196 - i * 0.006, 0, s * 0.3), DARK); H.add(place(rbox(0.012, 0.03, 0.09, 0.004), s * 0.142, 0.062, -0.01, 0, 0, s * 0.42), B); H.add(turn([[0.001, 0.014], [0.026, 0.012], [0.03, 0]].map(([x, y]) => [x, y * s]), 14).translate(s * 0.139, -0.024, 0.01), B); }
    H.add(place(rbox(0.05, 0.034, 0.014, 0.004), 0, 0.105, 0.128, -0.75), B); hoop(H, 0.06, 0.018, 1.075, B, 0.9, 2 * PI - 0.9, 26); roll(H, fin(0x1a1a17, 0.95));
  } },

  riot: { name: 'CROWD HELMET', price: 150, towns: ['neon', 'verde', 'gantry'], top: 1.03, face: false, text: 'The shield stopped one bottle. You can still see which one.', build: (H, C) => {
    const q = mix(0x2b3138, C.helmet, 0.2), A = fin(q, 0.42, 0.1, 0.3), B = fin(0x14161a, 0.7);
    under(H, fin(0x17181a, 0.95), { r: 0.92 }); dome(H, 1.03, (a) => (Math.cos(a) > 0.1 ? 0.34 : 0.34 - 1.0 * ss(0.1, -0.2, Math.cos(a))), A, 40, 13); H.add(sheet((u, v) => { const a = PI + (u * 2 - 1) * 1.35, p = shell(a, -0.5 - v * 0.42, 1.03 + v * 0.13); return [p[0], Math.max(-0.14, p[1]), p[2]]; }, 20, 3), B);
    const S = (a, v, r = 1) => { const p = shell(a, 0, 1.23 * r), y = 0.088 - v * 0.212; return [p[0] * 0.94, y, p[2] * (0.985 - 0.1 * v * v) + 0.004]; }; H.add(sheet((u, v) => S((u * 2 - 1) * 1.22, v), 24, 9), { ...fin(0x55605e, 0.14, 0.25, 0.12), c: (x, y) => mix(0x5a6562, 0x2c302e, 0.35 + 0.4 * h1(Math.round(x * 40), Math.round(y * 30)) * (y < -0.02 ? 1 : 0.4)) }); // the shield, scratched blind
    for (const v of [0, 1]) H.add(tube(Array.from({ length: 13 }, (_, i) => S((i / 12 * 2 - 1) * 1.22, v)), 0.0056, 24, 5), B); for (const s of [1, -1]) { H.add(tube([S(s * 1.22, 0), S(s * 1.22, 0.5), S(s * 1.22, 1)], 0.0056, 8, 5), B); H.add(turn([[0.001, 0.014], [0.021, 0.011], [0.024, 0]].map(([x, y]) => [x, y * s]), 14).translate(s * 0.142, 0.07, 0.03), STEEL); H.add(place(rbox(0.006, 0.02, 0.075, 0.002), s * 0.146, 0.074, 0.055, 0, s * 0.1), B); }
    const hit = [0.3, 0.42]; for (let i = 0; i < 9; i++) { const g = (i / 9) * 2 * PI + h1(i, 3) * 0.5, L = 0.18 + 0.3 * h1(i, 5), P = [0, 0.4, 0.75, 1].map((t) => S(hit[0] + Math.cos(g) * L * t * 1.7 + (h1(i, t * 9) - 0.5) * 0.06, Math.min(0.97, Math.max(0.03, hit[1] + Math.sin(g) * L * t + (h1(i, t * 7 + 2) - 0.5) * 0.05)), 1.004)); H.add(tube(P, (t) => 0.0019 * (1 - 0.6 * t), 8, 4), fin(0xc4cbc6, 0.4)); }
    H.add(sheet((u, v) => shell((u * 2 - 1) * 1.0, 0.36 + v * 0.1, 1.045), 14, 1), B); roll(H, B);
  } },

  mask: { name: 'RUBBER HOOD', price: 190, towns: ['brine', 'oracle', 'tomorrow'], top: 0, face: false, text: 'You can hear yourself think in it. That is the bad part.', build: (H, C) => {
    const q = mix(0x3b3d31, C.helmet, 0.22), R = { ...fin(q, 0.62), c: (x, y, z) => mix(q, 0x15150f, 0.1 + 0.18 * (0.5 + 0.5 * Math.sin(y * 60 + z * 22 + x * 9))) }, M = fin(0x1b1b18, 0.6), G = fin(0x46504a, 0.08, 0.75);
    dome(H, 1.03, () => -0.18, R, 40, 14, (p, a, e) => [p[0], p[1] - 0.006 * Math.sin(e * 9 + a * 3), p[2]]); H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI, p = shell(a, -0.16 - v * 0.7, 1.03 + 0.08 * v * v); return [p[0] * (1 + 0.012 * Math.sin(a * 7) * v), Math.max(p[1] - v * 0.012, -0.138), p[2]]; }, 38, 7), R); // rubber sheet, tucked in the collar
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.0, p = shell(a, 0.32 - v * 1.02, 1.05); return [p[0], Math.max(p[1], -0.126), p[2] + 0.02 * Math.sin(v * PI) * Math.cos(a)]; }, 20, 12), M); H.add(tube(Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * 2 * PI, p = shell(Math.sin(t) * 1.02, -0.17 + Math.cos(t) * 0.5, 1.055); return [p[0], Math.max(p[1], -0.126), p[2] + 0.008]; }), 0.0062, 44, 5), M);
    for (const s of [1, -1]) { const at = [s * 0.05, 0.008, 0.158], d = [s * 0.3, 0.04, 1]; H.add(aim(turn([[0.042, -0.012], [0.046, 0.004], [0.043, 0.02], [0.036, 0.022], [0.035, 0.012]], 20, 'y'), at, d), IRON); H.add(aim(turn([[0.036, 0.013], [0.02, 0.0175], [0.001, 0.019]], 16, 'y'), at, d), G); }
    H.add(aim(turn([[0.034, 0], [0.036, 0.016], [0.045, 0.02], [0.047, 0.066], [0.043, 0.071], [0.034, 0.07], [0.001, 0.069]], 20, 'y'), [0, -0.075, 0.172], [0, -0.42, 1]), fin(0x59604a, 0.55, 0.4, 0.55)); for (let i = 0; i < 3; i++) H.add(aim(turn([[0.0475, 0.03 + i * 0.011], [0.049, 0.033 + i * 0.011], [0.0475, 0.036 + i * 0.011]], 20, 'y'), [0, -0.075, 0.172], [0, -0.42, 1]), IRON);
    H.add(aim(turn([[0.022, 0], [0.024, 0.014], [0.001, 0.016]], 12, 'y'), [0.072, -0.078, 0.146], [0.9, -0.2, 0.6]), M); for (const y of [0.05, -0.03]) hoop(H, y, 0.016, 1.045, RUBBER, 0.95, 2 * PI - 0.95, 28);
  } },

  miner: { name: 'SHAFT LAMP', price: 135, towns: ['pinehollow', 'gorge'], top: 0, face: false, text: 'The mine is shut. The lamp has not been told.', build: (H, C) => {
    const q = mix(0x9a7a2c, C.helmet, 0.35), A = { ...fin(mix(q, 0x3a2f1c, 0.22), 0.5, 0.05, 0.4) };
    under(H, cloth(0x4a463e)); dome(H, 1.07, () => 0.22, A, 40, 10); H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI, p = shell(a, 0.225, 1.07), k = 1 + v * (0.16 + 0.1 * Math.max(0, Math.cos(a)) ** 2); return [p[0] * k, p[1] - v * 0.013, p[2] * k]; }, 40, 2), A); H.add(tube(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * 2 * PI, p = shell(a, 0.225, 1.07), k = 1.16 + 0.1 * Math.max(0, Math.cos(a)) ** 2; return [p[0] * k, p[1] - 0.013, p[2] * k]; }), 0.0042, 56, 5), A);
    for (const x of [0, -0.045, 0.045]) H.add(tube(Array.from({ length: 9 }, (_, i) => ridge(0.55 + (i / 8) * 2.0, 1.074, x)), 0.0062, 18, 5), A);
    H.add(place(rbox(0.05, 0.055, 0.03, 0.006), 0, 0.09, 0.158, -0.3), IRON); H.add(aim(turn([[0.02, -0.012], [0.037, 0.004], [0.039, 0.026], [0.034, 0.028], [0.03, 0.014]], 18, 'y'), [0, 0.094, 0.17], [0, 0.02, 1]), STEEL); H.add(aim(turn([[0.03, 0.014], [0.018, 0.02], [0.001, 0.022]], 16, 'y'), [0, 0.094, 0.17], [0, 0.02, 1]), fin(0xffd693, 0.25, 0, 0, 2.6));
    H.add(tube([[0.02, 0.1, 0.15], [0.03, 0.176, 0.06], [0.02, 0.172, -0.06], [0.0, 0.08, -0.18], [0.03, -0.06, -0.172]], 0.0052, 26, 5), RUBBER); H.add(place(rbox(0.07, 0.044, 0.03, 0.006), 0, 0.02, -0.176, 0.1), IRON);
    goggles(H, { R: 0.031, gap: 0.04, glass: fin(0x15171a, 0.08, 0.5), rim: fin(0x4a4a46, 0.4, 0.8, 0.4), r: 0.99 }); roll(H, cloth(0x4a463e));
  } },

  horn: { name: 'BULL IRON', price: 210, towns: ['highcliff', 'lastlight'], top: 0, face: false, text: 'The bull was willing. That is the story, and the seller sticks to it.', build: (H, C) => {
    const q = mix(0x66635b, C.helmet, 0.24), T = fin(q, 0.46, 0.85, 0.55), B = fin(mix(q, 0x2a1c10, 0.4), 0.5, 0.85, 0.65);
    under(H, fin(0x1a1512, 0.95)); dome(H, 1.03, () => 0.12, T, 40, 11, (p, a, e) => [p[0], p[1] + 0.02 * ss(1.0, 1.57, e), p[2]]); hoop(H, 0.02, 0.036, 1.055, B); for (const x of [0]) H.add(sheet((u, v) => { const p = ridge(0.1 + v * 2.95, 1.045, (u - 0.5) * 0.036); return [p[0], p[1] + 0.02 * Math.max(0, Math.sin(0.1 + v * 2.95)) ** 6 + x, p[2]]; }, 2, 20), B); H.add(sheet((u, v) => { const a = (v - 0.5) * PI * 0.98; return [Math.sin(a) * 0.142, Math.cos(a) * 0.162 + 0.012, (u - 0.5) * 0.034]; }, 2, 20), B);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI + 0.2, k = 1.07; bolt(H, [Math.sin(a) * 0.134 * k, 0.02, Math.cos(a) * 0.166 * k * (Math.cos(a) < 0 ? 1.05 : 1)], fin(0x8a6a34, 0.45, 0.8, 0.3), 0.0072); }
    H.add(sheet((u, v) => [(u - 0.5) * (0.026 + v * 0.018), 0.026 - v * 0.098, 0.18 + 0.022 * Math.sin(v * 2.2) - Math.abs(u - 0.5) * 0.016], 4, 5), B); // over the nose
    for (const s of [1, -1]) { H.add(aim(turn([[0.034, -0.004], [0.032, 0.014], [0.027, 0.018]], 14, 'y'), [s * 0.126, 0.07, 0.0], [s, 0.42, 0]), B); H.add(tube([[s * 0.128, 0.072, 0.0], [s * 0.185, 0.094, 0.004], [s * 0.232, 0.142, 0.014], [s * 0.236, 0.206, 0.03], [s * 0.205, 0.25, 0.042]], (t) => 0.0265 * (1 - t) ** 0.72 + 0.002, 22, 9), { ...BONE, c: (x, y) => mix(0x9c8c6a, 0x2a211a, ss(0.15, 0.25, y)) });
      H.add(sheet((u, v) => { const p = shell(s * (0.9 + u * 1.0), 0.0 - v * 0.8, 1.03 + 0.03 * v); return [p[0], Math.max(p[1], -0.13), p[2]]; }, 7, 5), LEATHER); H.add(aim(turn([[0.021, 0], [0.001, 0.003]], 12, 'y'), [s * 0.045, -0.008, 0.155], [s * 0.3, 0, 1]), fin(0x20262a, 0.1, 0.6)); }
    H.add(sheet((u, v) => { const a = PI + (u * 2 - 1) * 1.3, p = shell(a, 0.0 - v * 0.86, 1.03 + 0.09 * v); return [p[0], Math.max(p[1] - 0.01 * v, -0.142), p[2]]; }, 22, 6), { ...fin(0x4c4a45, 0.5, 0.8, 0.5), c: (x, y, z) => ((Math.round(Math.atan2(x, z) * 34) + Math.round(y * 130)) % 2 ? 0x5e5b54 : 0x26231f) }); roll(H, LEATHER); // links at the back
  } },

  wrap: { name: 'SALT WRAP', price: 60, towns: ['kampong', 'brine', 'noon'], top: 0, face: false, text: 'Four metres of cotton. Everybody winds it their own way and is wrong.', build: (H, C) => {
    // one long cloth: each turn lies half over the last, slanting one way on the left and the other on the right, and crosses over the brow
    const q = mix(0x857555, C.helmet, 0.3), turnOf = (a, e) => e * 2.5 + 0.62 * Math.abs(Math.sin(a * 0.5 + 0.35)) * 2 * Math.cos(a * 0.5) ** 2 + 0.34 * Math.sin(a + 0.6), soft = (a, e) => 0.012 * Math.sin(a * 9 + e * 6) * Math.sin(e * 13 + a * 3) + 0.007 * Math.sin(a * 23 - e * 9);
    const lift = (a, e) => { const L = turnOf(a, e), k = L - Math.floor(L); return 0.05 * (k > 0.93 ? (1 - k) / 0.07 : (0.25 + 0.75 * k / 0.93)); }, tone = (x, y, z) => { const a = Math.atan2(x, z), e = Math.asin(Math.max(-1, Math.min(1, y / 0.16))), L = turnOf(a, e), k = L - Math.floor(L), n = Math.floor(L), c = mix(q, n % 2 ? 0x5e5039 : 0x9a8a68, 0.28 + 0.14 * h1(n + 9, 3)); return mix(c, 0x1d160e, 0.05 + 0.5 * (1 - ss(0, 0.16, k)) + 0.12 * h1(Math.round(a * 14), Math.round(e * 14))); }, F = { ...fin(q, 0.97), c: tone };
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI, e = PI / 2 - v * 2.55, flat = Math.max(0, Math.sin(e)) ** 4 * 0.03, p = shell(a, e, 0.985 + lift(a, e) * (1 - 0.6 * Math.max(0, Math.sin(e)) ** 6) + soft(a, e) - flat), low = ss(0.7, 1, v); return [p[0] * (1 - 0.12 * low), Math.max(p[1], -0.132), p[2] + (Math.cos(a) > 0 ? 0.012 * Math.sin(v * PI) : 0)]; }, 56, 40), F);
    for (const s of [1, -1]) H.add(sheet((u, v) => { const x = 0.03 + s * (0.01 + v * 0.026) + (u - 0.5) * (0.034 + 0.012 * v), y = 0.03 - v * (s > 0 ? 0.155 : 0.12); return [x, y + 0.006 * Math.sin(u * 7), -0.176 - 0.016 * Math.sin(v * 5 + s) - 0.02 * v * (1 - v) - 0.005 * Math.cos(u * 9 + v * 6)]; }, 4, 9), { ...fin(mix(q, 0x4a3d2a, 0.3), 0.97) }); H.add(place(rbox(0.05, 0.026, 0.02, 0.009), 0.03, 0.034, -0.176, 0.2, 0.15, 0.3), { ...fin(mix(q, 0x4a3d2a, 0.35), 0.97) }); // tucked in and tied behind
    goggles(H, { y: -0.006, z: 0.158, R: 0.032, gap: 0.041, glass: fin(0x101214, 0.06, 0.5), rim: fin(0x8a6a34, 0.4, 0.85, 0.3), band: null }); roll(H, { ...fin(mix(q, 0x4a3d2a, 0.3), 0.97) });
  } },

  power: { name: 'THE LAST SHIFT, HEAD', price: 620, towns: ['oracle'], top: 0, face: false, text: 'From inside, everything is a little orange and nothing is your problem.', build: (H, C) => {
    const q = mix(0x5e5a4c, mix(C.rider, 0x2a2118, 0.25), 0.42), A = fin(q, 0.48, 0.65, 0.55), B = fin(mix(q, 0x14120f, 0.45), 0.55, 0.6, 0.6), G = fin(0x141311, 0.85), glow = fin(0xe08a2c, 0.3, 0.1, 0, 1.15);
    dome(H, 1.13, () => 0.02, A, 44, 14, (p, a, e) => [p[0], p[1] * 0.98 + 0.004, p[2] * (1 - 0.05 * ss(0.6, 1.4, e))]); H.add(sheet((u, v) => { const a = (u * 2 - 1) * PI, p = shell(a, 0.02 - v * 0.78, 1.13 + 0.05 * Math.sin(v * 2.6)); return [p[0], Math.max(p[1], -0.128), p[2] + 0.018 * Math.max(0, Math.cos(a)) * Math.sin(v * PI)]; }, 44, 7), A);
    H.add(sheet((u, v) => { const a = (u * 2 - 1) * 1.28, p = shell(a, 0.3 - v * 0.14 - 0.04 * Math.cos(a * 2), 1.15 + 0.05 * Math.sin(v * PI)); return p; }, 24, 4), B); // a heavy brow
    for (const s of [1, -1]) { H.add(sheet((u, v) => shell(s * (0.13 + u * 0.66), 0.115 - v * (0.15 - 0.05 * u) + u * 0.02, 1.152), 8, 2), G); H.add(sheet((u, v) => shell(s * (0.18 + u * 0.55), 0.08 - v * (0.085 - 0.03 * u) + u * 0.02, 1.158), 8, 1), glow);
      const at = shell(s * 0.92, -0.5, 1.12), d = [s * 0.9, -0.12, 0.62]; H.add(aim(turn([[0.03, -0.01], [0.036, 0.004], [0.035, 0.026], [0.029, 0.03], [0.001, 0.029]], 16, 'y'), at, d), B); for (let i = 0; i < 3; i++) H.add(aim(new THREE.BoxGeometry(0.042, 0.003, 0.005), [at[0] + d[0] * 0.029, at[1] + (i - 1) * 0.013, at[2] + d[2] * 0.029], d), G); H.add(tube([[at[0] * 1.1, at[1] - 0.012, at[2] - 0.01], [s * 0.158, -0.092, 0.02], [s * 0.13, -0.112, -0.085], [s * 0.07, -0.106, -0.15]], (t) => 0.0135 + 0.0018 * Math.sin(t * 120), 40, 6), G);
      H.add(place(loft([[-0.03, 0, 0, 0.013, 0.011, 0.8], [0.03, 0, 0, 0.013, 0.011, 0.8]], { seg: 10, sub: 1 }), s * 0.15, 0.062, 0.03), B); H.add(turn([[0.001, 0.002], [0.0095, 0]], 10, 'z').translate(s * 0.15, 0.062, 0.062), fin(0xffd693, 0.3, 0, 0, 1.6)); }
    for (let i = 0; i < 4; i++) H.add(sheet((u, v) => { const p = shell((u * 2 - 1) * (0.34 - i * 0.03), -0.34 - i * 0.115 + v * 0.055, 1.185 - i * 0.012); return [p[0], p[1], p[2] + 0.018]; }, 6, 1), G); H.add(sheet((u, v) => { const p = ridge(0.62 + v * 2.2, 1.165, (u - 0.5) * 0.034); return p; }, 2, 16), B); for (const t of [0.8, 1.5, 2.2, 2.7]) bolt(H, ridge(t, 1.17), STEEL, 0.0065);
    H.add(loft([[-0.14, 0, 0, 0.108, 0.118, 1], [-0.128, 0, 0, 0.116, 0.126, 1], [-0.112, 0, 0, 0.108, 0.118, 1]], { axis: 'y', seg: 22, sub: 2 }), G);
  } },
};
export const lidOf = (look, style) => (LIDS[look?.lid] ? look.lid : style === 'cross' ? 'cross' : 'road');

