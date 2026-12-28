import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { h1, ss } from './fit.js';

// ---------------------------------------------------------------------------
// Whole outfits. A suit is what the body itself is made of (stuff, loose, tint:
// see cutBody in fit.js) plus everything buckled, riveted or tied over it, and
// the way more plate looks on it once the armour is upgraded.
// Looks only: what a suit is worth in a fight is decided somewhere else entirely.
//
//   c.on(part, s0, s1, a0, a1, off, finish, opts)   a piece cut to the body (fit.js)
//   c.band / c.studs / c.line                       straps, rivets, cords on the body
//   c.back / c.arm / c.neck / c.hips / c.limb       rigid parts in that part's frame
//   c.fly                                           something that hangs (wear.js)
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const aim = (g, at, dir) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...dir).normalize())).translate(...at);
const STEEL = fin(0x77746c, 0.45, 0.85, 0.45), IRON = fin(0x3f3c38, 0.55, 0.8, 0.6), BRASS = fin(0x8a6a34, 0.45, 0.8, 0.35), RUBBER = fin(0x1d1b19, 0.93), STRAP = fin(0x3a2818, 0.8), ROPE = fin(0x8a7450, 0.95), TAPE = fin(0x8b877c, 0.6, 0.05, 0.2);
const SIDES = [['l', 1], ['r', -1]];
const dirt = (c, k = 0.2) => mix(c, 0x2a2118, k);
// two dull tones so a flat sheet of leather or tin has a life behind it
const mottled = (f, k = 0.16, s = 60) => ({ ...f, c: (x, y, z) => mix(f.c, 0x1c1610, k * (0.5 + 0.5 * Math.sin(x * s + Math.sin(y * s * 0.7) * 2 + z * s * 0.4))) });

// price in scrap; towns: who sells it. fits: what else can be worn with it. deep: how far it stands off the back. sleeve: how thick round the upper arm
export const SUITS = {
  race: { name: 'RACING LEATHERS', price: 0, towns: [], text: 'What you came in. They have been down the road before you.' },

  jacket: {
    name: 'ONE GOOD SLEEVE', sleeve: 1.08, price: 320, towns: ['ember', 'highcliff', 'tomorrow'], text: 'A road jacket. The other sleeve is still on a fence near Pinehollow.',
    loose: { spine_01: 0.014, spine_02: 0.016, spine_03: 0.012, clavicle: 0.01, upperarm_r: 0.016, lowerarm_r: 0.013, pelvis: 0.006, thigh: 0.008, calf: 0.006 }, folds: 0.55,
    tint: (b, t, s) => (s === '_l' && ((b === 'upperarm' && t > 0.1) || b === 'lowerarm') ? [1, 0, 0] : b === 'thigh' || b === 'calf' ? [0, 1, 0] : b === 'pelvis' ? [0, 0.9, 0] : null),
    look: (C) => ({ base: mix(0x3b2718, C.rider, 0.4), dark: 0x1d1510, acc: mix(0x4a3322, C.rider, 0.3), legs: 0x33363a, stuff: [0.58, 0, 0.75], mask: [0.35, 0.4, 0.1], patch: 0.25 }), boot: 0x2a1c12, trim: 0x4a3420,
    build: (c, C) => {
      const L = mottled(fin(mix(0x3b2718, C.rider, 0.4), 0.6)), E = fin(0x20160f, 0.75);
      c.on('torso', 0.24, 0.34, 0, 360, 0.024, E, { cols: 24, rows: 1, round: true }); c.on('torso', 0.262, 0.318, 0, 360, 0.031, STRAP, { cols: 24, rows: 1, round: true }); c.on('torso', 0.25, 0.33, 262, 278, 0.038, STEEL, { cols: 2, rows: 1 }); // hem and belt
      for (const [a0, a1] of [[272, 318], [222, 268]]) c.on('torso', 0.78, 1.02, a0, a1, (u, v) => 0.026 + 0.012 * v, L, { cols: 6, rows: 4, hem: (u, v) => (v < 0.3 ? 0.1 * Math.abs(u - (a0 > 270 ? 0 : 1)) : 0) }); // lapels
      c.neck((T) => T.add(sheet((u, v) => { const a = (u - 0.5) * 5.0, r = 0.096 + v * 0.026; return [Math.sin(a) * r, -0.02 + v * 0.062 + 0.012 * Math.cos(a), -Math.cos(a) * r * 1.02]; }, 22, 3), L)); // collar, up
      c.line('torso', [[0.34, 262, 0.03], [0.5, 264, 0.026], [0.66, 256, 0.026], [0.8, 246, 0.03]], 0.0048, STEEL); c.line('torso', [[0.58, 296, 0.024], [0.6, 312, 0.022], [0.63, 326, 0.022]], 0.004, STEEL);
      for (let i = 0; i < 4; i++) c.on('upperarm_r', 0.02 + i * 0.1, 0.11 + i * 0.1, -70, 80, (u, v) => 0.021 + 0.009 * Math.sin(v * PI), L, { cols: 9, rows: 3 }); // quilted on the side you fall on
      c.on('upperarm_l', 0.0, 0.17, 0, 360, (u, v) => 0.014 + 0.012 * v, L, { cols: 26, rows: 3, round: true, hem: (u, v) => v * 0.09 * (h1(Math.floor(u * 25), 4) - 0.35) }); // what is left of the other one
      for (let i = 0; i < 6; i++) c.on('lowerarm_l', 0.2 + i * 0.09, 0.3 + i * 0.09, 0, 360, 0.004 + (i % 2) * 0.0015, { ...fin(0x7d725d, 0.96), c: () => (i % 3 ? 0x7d725d : 0x665b48) }, { cols: 14, rows: 1, round: true, rim: 0.003, hem: (u) => 0.03 * Math.sin(u * 2 * PI + i) }); // bandage
      for (const [s] of SIDES) c.on(`calf_${s}`, -0.06, 0.2, 48, 132, 0.018, fin(0x2c2018, 0.8), { cols: 7, rows: 3 });
      c.on('torso', 0.79, 0.808, 24, 156, 0.0235, E, { cols: 12, rows: 1, rim: 0.004 }); // the seam across the shoulders
    },
    plate: { f: fin(0x5f6062, 0.5, 0.85, 0.55), g: STRAP, way: 'strapped' },
  },

  hide: {
    name: 'RIVETED HIDE', sleeve: 1.06, price: 420, towns: ['gorge', 'pinehollow'], text: 'Four layers of harness leather, boiled in something nobody will name. It creaks before you do.',
    loose: { spine_01: 0.004, upperarm: 0.02, lowerarm: 0.016, thigh: 0.014, calf: 0.01, clavicle: 0.006, pelvis: 0.006 }, folds: 0.6,
    tint: (b) => (b === 'upperarm' || b === 'lowerarm' || b === 'clavicle' || b === 'neck_01' ? [0, 0, 1] : ['thigh', 'calf', 'pelvis'].includes(b) ? [0, 1, 0] : null),
    look: (C) => ({ base: 0x2c1d12, dark: 0x1c130c, acc: 0x2c1d12, shirt: mix(0x6f644e, C.rider, 0.18), legs: mix(0x3a3126, C.rider, 0.2), stuff: [0.7, 0, 0.55], mask: [0, 0.3, 0.05], patch: 0 }), boot: 0x2f1f13, trim: 0x54381f,
    build: (c, C) => {
      const q = mix(0x5a3a20, C.rider, 0.28), H = mottled(fin(q, 0.62), 0.3, 40), D = mottled(fin(mix(q, 0x15100b, 0.45), 0.7), 0.2);
      c.on('torso', 0.3, 0.97, 28, 152, 0.018, H, { cols: 13, rows: 9 }); c.on('torso', 0.34, 0.95, 206, 334, 0.018, H, { cols: 13, rows: 9, hem: (u, v) => (v > 0.7 ? -0.12 * (v - 0.7) / 0.3 * (1 - Math.abs(u * 2 - 1) ** 2) : 0) }); // front and back
      c.on('torso', 0.36, 0.6, 40, 140, 0.027, D, { cols: 10, rows: 3 }); c.on('torso', 0.4, 0.62, 216, 324, 0.027, D, { cols: 10, rows: 3 });
      for (const s of [0.4, 0.52, 0.64]) for (const a of [0, 180]) { c.on('torso', s, s + 0.045, a - 34, a + 34, 0.026, STRAP, { cols: 7, rows: 1 }); c.on('torso', s - 0.005, s + 0.05, a - 7, a + 7, 0.032, STEEL, { cols: 1, rows: 1 }); }
      c.studs('torso', [...[36, 60, 90, 120, 144].map((a) => [0.33, a]), ...[45, 135].flatMap((a) => [[0.7, a], [0.8, a], [0.89, a]]), ...[215, 240, 300, 325].map((a) => [0.37, a]), [0.72, 222], [0.82, 228], [0.72, 318], [0.82, 312]], 0.0075, BRASS, 0.018);
      for (const [s, m] of SIDES) {
        const n = m < 0 ? 4 : 3; for (let i = 0; i < n; i++) c.arm(m, (A) => A.add(sheet((u, v) => { const a = -1.35 + u * 2.7, b = -0.12 + i * 0.34 + v * 0.5, r = 0.098 + (n - i) * 0.006 + 0.012 * v; return [m * Math.sin(b) * r, Math.cos(b) * r * Math.cos(a * 0.62) - 0.006, Math.sin(a) * r * 0.98]; }, 12, 3), i % 2 ? D : H)); // lames, more of them on the gun side
        c.arm(m, (A) => { for (let i = 0; i < n; i++) for (const a of [-0.8, 0, 0.8]) { const b = 0.2 + i * 0.34, r = 0.114 + (n - i) * 0.006; A.add(aim(turn([[0.008, 0], [0.006, 0.004], [0.001, 0.005]], 7, 'y'), [m * Math.sin(b) * r, Math.cos(b) * r * Math.cos(a * 0.62) - 0.006, Math.sin(a) * r * 0.95], [m * Math.sin(b), Math.cos(b), Math.sin(a) * 0.7]), BRASS); } });
        c.on(`lowerarm_${s}`, 0.2, 0.74, -150, 150, 0.018, H, { cols: 14, rows: 4 }); for (const t of [0.28, 0.46, 0.64]) c.on(`lowerarm_${s}`, t, t + 0.06, 0, 360, 0.0235, STRAP, { cols: 14, rows: 1, round: true });
        for (const [k, a] of [[0, -40], [1, 8], [2, 56]]) c.on(`thigh_${s}`, -0.04, 0.34 - 0.04 * (k % 2), a - 20, a + 21, (u, v) => 0.02 + 0.008 * v + 0.003 * k, k % 2 ? D : H, { cols: 4, rows: 4 }); // tassets
        c.on(`calf_${s}`, -0.08, 0.2, 30, 150, (u, v) => 0.017 + 0.012 * Math.sin(v * PI), H, { cols: 9, rows: 4 });
      }
    },
    plate: { f: mottled(fin(0x44291a, 0.6), 0.25, 40), g: BRASS, way: 'laced' },
  },

  scrap: {
    name: 'DOORS AND SIGNS', sleeve: 1.12, price: 540, towns: ['ember', 'gullport'], text: 'The back was a car door. The front told people to slow down.',
    loose: { spine_01: 0.006, upperarm: 0.018, lowerarm: 0.012, thigh: 0.012, calf: 0.008, pelvis: 0.006, clavicle: 0.006 }, folds: 0.6,
    tint: (b) => (['thigh', 'calf', 'pelvis'].includes(b) ? [0, 1, 0] : [0, 0, 1]), fits: { shoulders: false }, deep: 0.022,
    look: (C) => ({ base: 0x3a352c, dark: 0x201c17, acc: 0x3a352c, shirt: mix(0x4a4438, C.rider, 0.2), legs: 0x3b3a35, stuff: [0.88, 0, 0.45], mask: [0, 0.4, 0.05], patch: 0.6 }), boot: 0x221a14, trim: 0x4a4640,
    build: (c, C) => {
      const paint = dirt(mix(C.body, 0x6a6455, 0.35), 0.18), door = { ...fin(paint, 0.46, 0.35, 0.7) }, tin = fin(0x6f6d66, 0.5, 0.85, 0.7), W = fin(0x8c8a80, 0.55, 0.9, 0.35);
      c.pack(0.036, (B) => { // the door: a crease down its length, a handle, the rubber of its window
        const w = 0.176, y0 = -0.2, y1 = 0.205, zz = (x, y) => -0.139 - 0.012 * Math.exp(-((y - 0.055) ** 2) / 0.0012) + x * x * 1.15 + Math.max(0, -y - 0.05) * 0.14 + 0.0035 * Math.sin(x * 31 + y * 23);
        const out = (x, y) => x * (1 - 0.1 * ss(0.12, 0.21, y) - 0.12 * ss(-0.12, -0.21, y)); B.add(sheet((u, v) => { const x = (u * 2 - 1) * w, y = y0 + v * (y1 - y0); return [out(x, y), y, zz(x, y)]; }, 14, 14), door);
        for (const [a, b] of [[[-w, y0], [w, y0]], [[w, y0], [w, y1]], [[w, y1], [-w, y1]], [[-w, y1], [-w, y0]]]) B.add(tube([0, 0.25, 0.5, 0.75, 1].map((t) => { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; return [out(x, y), y, zz(x, y)]; }), 0.0046, 8, 5), tin);
        B.add(place(rbox(0.075, 0.018, 0.016, 0.006), 0.085, 0.082, zz(0.085, 0.082) - 0.01), STEEL); B.add(turn([[0.001, -0.012], [0.011, -0.01], [0.012, 0]], 10, 'z').translate(0.026, 0.082, zz(0.026, 0.082)), IRON);
        for (const x of [-0.13, 0.13]) for (const y of [-0.15, 0.15]) B.add(turn([[0.001, -0.007], [0.009, -0.005], [0.01, 0.001]], 8, 'z').translate(out(x, y), y, zz(x, y)), W);
      });
      c.back((B) => { // the sign: a diamond, arrow gone brown
        const ye = fin(0x9a7a2a, 0.5, 0.4, 0.75), R = 0.165, z = (x, y) => 0.135 - x * x * 1.3 - (y - 0.03) ** 2 * 0.7; B.add(sheet((u, v) => { const p = (u * 2 - 1), q = (v * 2 - 1), x = (p + q) * R * 0.5 * 1.02, y = 0.02 + (q - p) * R * 0.5 * 1.25; return [x, y, z(x, y)]; }, 10, 10), ye);
        for (const [x0, y0, x1, y1, w] of [[0, -0.07, 0, 0.09, 0.022], [0, 0.1, -0.05, 0.045, 0.02], [0, 0.1, 0.05, 0.045, 0.02]]) B.add(sheet((u, v) => { const x = x0 + (x1 - x0) * v + (u - 0.5) * w, y = y0 + (y1 - y0) * v; return [x, y, z(x, y) + 0.0022]; }, 2, 6), fin(0x1c1814, 0.7));
      });
      for (const s of [0.42, 0.66]) for (const a of [0, 180]) c.on('torso', s, s + 0.05, a - 62, a + 62, 0.02, STRAP, { cols: 12, rows: 1 });
      c.arm(1, (A) => { A.add(aim(turn([[0.001, 0.03], [0.03, 0.03], [0.034, 0.022], [0.062, 0.02], [0.088, 0.012], [0.104, -0.004], [0.108, -0.012], [0.1, -0.01]], 26, 'y'), [0.05, 0.062, 0.0], [0.72, 0.68, -0.05]), { ...tin, c: (x, y, z) => (Math.sin(Math.atan2(z, x - y) * 10) > 0.72 ? 0x4c4a45 : 0x85827a) }); for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI; const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0.72, 0.68, -0.05).normalize()), p = V(Math.cos(a) * 0.02, 0.031, Math.sin(a) * 0.02).applyQuaternion(q); A.add(aim(turn([[0.005, 0], [0.004, 0.005], [0.001, 0.006]], 6, 'y'), [0.05 + p.x, 0.062 + p.y, p.z], [0.72, 0.68, -0.05]), IRON); } }); // a hub cap
      for (let i = 0; i < 3; i++) c.arm(-1, (A) => A.add(sheet((u, v) => { const a = -1.05 + u * 2.1, b = 0.02 + i * 0.4 + v * 0.55, r = 0.112 - i * 0.003 + 0.014 * v; return [-Math.sin(b) * r, Math.cos(b) * r * Math.cos(a * 0.6) - 0.004, Math.sin(a) * r * 0.92]; }, 8, 3), { ...fin([0x9a9684, 0x39506a, 0x8f8b7c][i], 0.5, 0.4, 0.6) })); // number plates, folded
      for (const [s, m] of SIDES) {
        c.on(`lowerarm_${s}`, 0.14, 0.72, -75, 95, 0.02, m > 0 ? tin : door, { cols: 8, rows: 3 }); for (const t of [0.24, 0.56]) c.on(`lowerarm_${s}`, t, t + 0.05, 0, 360, 0.026, STRAP, { cols: 14, rows: 1, round: true });
        c.on(`thigh_${s}`, 0.06, 0.58, -38, 74, 0.02, m > 0 ? door : tin, { cols: 8, rows: 4, hem: (u, v) => 0.05 * (u - 0.5) * (v - 0.5) }); c.studs(`thigh_${s}`, [[0.12, -28], [0.12, 64], [0.52, -28], [0.52, 64]], 0.0075, W, 0.02); for (const t of [0.2, 0.44]) c.on(`thigh_${s}`, t, t + 0.05, 74, 322, 0.012, STRAP, { cols: 12, rows: 1 });
        c.on(`calf_${s}`, -0.08, 0.18, 22, 150, (u, v) => 0.018 + 0.016 * Math.sin(v * PI), tin, { cols: 8, rows: 4 });
      }
      c.line('torso', [[0.98, 30, 0.02], [0.99, 0, 0.022], [0.96, 330, 0.024], [0.88, 312, 0.026]], 0.007, STRAP); c.line('torso', [[0.98, 150, 0.02], [0.99, 180, 0.022], [0.96, 210, 0.024], [0.88, 228, 0.026]], 0.007, STRAP);
    },
    plate: { f: fin(0x6a675f, 0.48, 0.85, 0.75), g: fin(0x9a968c, 0.5, 0.9, 0.3), way: 'bolted' },
  },

  combat: {
    name: 'GARRISON PLATE', sleeve: 1.14, price: 680, towns: ['oracle', 'gorge', 'gantry'], text: 'Issued, returned, issued again. The last name inside the collar has been scratched out twice.',
    loose: { upperarm: 0.012, lowerarm: 0.01, thigh: 0.012, calf: 0.006, spine_01: 0.008, pelvis: 0.006 }, folds: 0.55, tint: () => [0, 1, 0], fits: {},
    look: (C) => ({ base: 0x2f3128, dark: 0x1c1d19, acc: 0x2f3128, legs: mix(0x3a3c30, C.rider, 0.3), stuff: [0.9, 0, 0.5], mask: [0, 0.35, 0], patch: 0 }), boot: 0x1b1a17, trim: 0x34362c,
    build: (c, C) => {
      const q = mix(0x4b4f40, C.body, 0.16), A1 = fin(q, 0.6, 0.12, 0.22), A2 = fin(mix(q, 0x15150f, 0.35), 0.66, 0.1, 0.2), G = fin(0x141412, 0.9);
      const ridge = (h, k) => (u) => k + h * Math.pow(1 - Math.abs(u * 2 - 1), 0.7);
      c.on('torso', 0.66, 0.985, 34, 146, 0.03, A1, { cols: 12, rows: 5 }); c.on('torso', 0.47, 0.645, 30, 150, 0.026, A2, { cols: 12, rows: 3 }); c.on('torso', 0.3, 0.455, 34, 146, 0.024, A1, { cols: 12, rows: 3 }); // the back in three
      c.on('torso', 0.67, 0.96, 212, 328, ridge(0.014, 0.026), A1, { cols: 14, rows: 5, hem: (u, v) => (v > 0.6 ? -0.16 * (v - 0.6) * (1 - Math.abs(u * 2 - 1) ** 2) : 0) }); c.on('torso', 0.5, 0.655, 216, 324, ridge(0.008, 0.024), A2, { cols: 12, rows: 3 }); c.on('torso', 0.35, 0.485, 220, 320, 0.022, A1, { cols: 12, rows: 3 });
      for (const a of [0, 180]) c.on('torso', 0.42, 0.72, a - 24, a + 24, 0.018, A2, { cols: 5, rows: 4 }); c.on('torso', 0.235, 0.29, 0, 360, 0.02, G, { cols: 24, rows: 1, round: true });
      c.on('torso', 0.82, 0.835, 40, 140, 0.0335, G, { cols: 10, rows: 1, rim: 0.004 });
      for (const [x, y] of [[0.1, 0], [-0.1, 0], [0.155, -0.02], [-0.155, -0.02]]) c.hips((B) => { const r = x > 0 ? 0.55 : -0.55; B.add(place(rbox(0.05, 0.062, 0.03, 0.007), x, y, -0.128 + Math.abs(x) * 0.42, 0, PI - r * Math.abs(x) * 6, 0), A2); });
      for (const [s, m] of SIDES) {
        c.arm(m, (A) => { const D = (r0, b0, b1, f, z = 0) => A.add(sheet((u, v) => { const a = -1.45 + u * 2.9, b = b0 + (b1 - b0) * v, r = r0 + 0.006 * Math.sin(v * PI); return [m * Math.sin(b) * r * 1.04, Math.cos(b) * r * Math.cos(a * 0.6) - 0.004 + z, Math.sin(a) * r]; }, 14, 6), f); D(0.108, -0.32, 1.02, A1); D(0.103, 1.0, 1.52, A2); A.add(place(rbox(0.05, 0.008, 0.075, 0.003), m * 0.052, 0.103, 0, 0, 0, -m * 0.5), G); });
        c.on(`upperarm_${s}`, 0.42, 0.76, -100, 100, 0.018, A1, { cols: 9, rows: 3 }); c.on(`lowerarm_${s}`, -0.08, 0.14, -60, 60, (u, v) => 0.016 + 0.01 * Math.sin(v * PI), A2, { cols: 7, rows: 3 }); c.on(`lowerarm_${s}`, 0.18, 0.76, -105, 105, 0.018, A1, { cols: 10, rows: 3 });
        c.on(`thigh_${s}`, 0.08, 0.66, -52, 96, 0.018, A1, { cols: 10, rows: 4 }); c.on(`thigh_${s}`, 0.24, 0.27, -50, 94, 0.0215, G, { cols: 8, rows: 1, rim: 0.004 }); c.on(`calf_${s}`, -0.1, 0.13, 32, 148, (u, v) => 0.018 + 0.016 * Math.sin(v * PI), A2, { cols: 8, rows: 4 }); c.on(`calf_${s}`, 0.17, 0.4, 24, 156, 0.02, A1, { cols: 8, rows: 2 });
      }
    },
    plate: { f: fin(0x5b5e4e, 0.62, 0.15, 0.2), g: fin(0x1d1d1a, 0.8), way: 'carrier' },
  },

  robe: {
    name: 'LONG WALKER', sleeve: 1.22, price: 380, towns: ['lastlight', 'kampong', 'mothercap', 'noon'], text: 'Tent canvas, mostly. Whoever wore it first crossed the salt on foot and never said why.', fly: 1, tails: ['robe'],
    loose: { spine_01: 0.02, spine_02: 0.022, spine_03: 0.014, clavicle: 0.012, upperarm: 0.026, lowerarm: 0.03, pelvis: 0.014, thigh: 0.02, calf: 0.012 }, folds: 0.62, tint: (b) => (b === 'thigh' || b === 'calf' ? [0, 1, 0] : null), fits: { back: ['spine', 'bottles', 'spanner', 'hump'] },
    look: (C) => ({ base: mix(0x7b6a4c, C.rider, 0.3), dark: mix(0x5a4c36, C.rider, 0.3), acc: mix(0x7b6a4c, C.rider, 0.3), legs: 0x4a4134, stuff: [0.94, 0, 0.3], mask: [0, 0.25, 0], patch: 0.12 }), boot: 0x3a281a, trim: 0x6a5a40,
    build: (c, C) => {
      const q = mix(0x7b6a4c, C.rider, 0.3), F = { ...fin(q, 0.95), c: (x, y, z) => mix(q, 0x2a2116, 0.08 + 0.22 * h1(Math.round(x * 26), Math.round(z * 12 + y * 9))) }, D = fin(mix(q, 0x2a2116, 0.35), 0.95);
      c.on('torso', 0.24, 1.0, 236, 306, (u, v) => 0.034 + 0.006 * Math.sin(v * 9 + u * 3), F, { cols: 7, rows: 8, hem: (u, v) => (1 - v) * 0.02 - (v > 0.8 ? u * 0.05 : 0) }); // one side over the other
      c.on('torso', 0.7, 1.02, -40, 220, (u, v) => 0.036 - 0.012 * v + 0.006 * Math.sin(u * 21) * (1 - v), D, { cols: 26, rows: 4, hem: (u, v) => (1 - v) * 0.05 * (h1(Math.floor(u * 25), 7) - 0.5) }); // shoulder cape, frayed
      c.neck((T) => { // the hood, down: a heavy fold round the neck and a bag behind it
        T.add(sheet((u, v) => { const a = (u - 0.5) * 2 * PI, b = v * 2 * PI, back = 0.5 + 0.5 * Math.cos(a), r = 0.022 + 0.014 * back, R = 0.103 + 0.02 * back; return [Math.sin(a) * (R + Math.cos(b) * r), 0.004 + Math.sin(b) * r * 1.15 + 0.01 * Math.sin(a * 5) - 0.03 * back, -Math.cos(a) * (R + Math.cos(b) * r)]; }, 28, 8), F);
        T.add(sheet((u, v) => { const x = u * 2 - 1, k = Math.sin(v * PI * 0.92 + 0.12); return [x * 0.092 * (1 - 0.45 * v * v), -0.012 - v * 0.115, -0.118 - 0.034 * k * (1 - x * x) + 0.004 * Math.sin(x * 11 + v * 5) + v * 0.012]; }, 12, 7), F); });
      for (const [o, r] of [[0.262, 0.0095], [0.29, 0.0105], [0.315, 0.0095]]) c.line('torso', Array.from({ length: 25 }, (_, i) => [o + 0.012 * Math.sin(i * 0.8), i * 15, 0.036]), r, ROPE, 60); c.hips((B) => { for (const [x, l] of [[0.03, 0.16], [0.052, 0.12]]) B.add(tube([[x, 0.03, 0.15], [x + 0.01, -0.03, 0.165], [x + 0.006, -l, 0.15]], 0.0085, 8, 6), ROPE); });
      for (const [s] of SIDES) { c.on(`lowerarm_${s}`, 0.34, 0.8, 0, 360, (u, v) => 0.018 + 0.02 * v, F, { cols: 18, rows: 3, round: true, hem: (u, v) => 0.03 * v * Math.sin(u * 13) }); for (let i = 0; i < 5; i++) c.on(`calf_${s}`, 0.02 + i * 0.075, 0.1 + i * 0.075, 0, 360, 0.014, D, { cols: 14, rows: 1, round: true, rim: 0.004, hem: (u) => 0.03 * Math.sin(u * 2 * PI + i * 1.7) }); }
      c.fly({ part: 'hips', at: [0, 0.055, -0.115], dir: [0, -0.42, -0.9], len: 0.6, soft: 24, most: 1.3, droop: 0.75, w: 6, clear: null, floor: -0.42 }, (G) => { for (const s of [1, -1]) G.add(sheet((u, v) => { const x = s * (0.03 * v + u * (0.2 + v * 0.13)), L = 0.6 * (0.9 + 0.1 * h1(Math.floor(u * 7), s + 5)), side = Math.max(0, u - 0.5) / 0.5, d = v * L, y = 0.07 - d * 0.42 - side * side * 0.05 + (0.026 * Math.sin(v * 8.5 + u * 3 + s) + 0.014 * Math.sin(u * 15 + s)) * Math.min(1, v * 1.6), z = -0.13 - d * 0.9 + side * side * 0.16 * (1 - v * 0.5) + 0.01 * Math.sin(u * 14 + v * 4); return [x, y, z]; }, 10, 9), F); });
    },
    plate: { f: fin(0x5d5a50, 0.55, 0.75, 0.7), g: ROPE, way: 'tied' },
  },

  rags: {
    name: 'PIT RAGS', sleeve: 1.06, price: 260, towns: ['neon', 'gorge'], text: 'Tyre, wire, fur, spite. Nobody has ever asked who the tailor was.',
    loose: { thigh: 0.016, calf: 0.012, pelvis: 0.01, spine_03: 0.004 }, folds: 0.65, tint: (b, t) => (b === 'upperarm' || b === 'lowerarm' || b === 'clavicle' || b === 'spine_01' || (b === 'spine_02' && t < 0.55) || b === 'neck_01' ? [1, 0, 0] : ['thigh', 'calf', 'pelvis'].includes(b) ? [0, 1, 0] : null),
    look: (C) => ({ base: 0x3b3227, dark: 0x1f1a15, acc: 0x3b3227, legs: mix(0x4b3f30, C.rider, 0.35), stuff: [0.86, 0, 0.7], mask: [0, 0.4, 0], patch: 1 }), boot: 0x2b2018, trim: 0x4b3a28, fits: { shoulders: ['spikes', 'pelt', 'ruff'] },
    build: (c, C) => {
      const q = mix(0x4b3a28, C.rider, 0.35), F = mottled(fin(q, 0.85), 0.4, 35), D = fin(0x211a14, 0.85);
      const torn = (n, k, s) => (u, v) => (v < 0.35 ? k * (h1(Math.floor(u * n), s) - 0.4) * (1 - v / 0.35) : 0);
      c.on('torso', 0.52, 0.96, 22, 158, 0.012, F, { cols: 22, rows: 5, hem: torn(21, 0.13, 3) }); c.on('torso', 0.54, 0.9, 206, 334, 0.012, F, { cols: 20, rows: 5, hem: torn(19, 0.11, 8) });
      for (const [a, b, m] of [[0.92, 0.3, 1], [0.92, 0.36, -1]]) { const n = 14, seg = (o, w, f) => c.line('torso', Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a + (b - a) * t, 90 + m * (-52 + 104 * t), o]; }), w, f, 26, 0.36); seg(0.021, 0.016, STRAP); } // crossed behind
      c.line('torso', Array.from({ length: 13 }, (_, i) => [0.9 - i * 0.046, 232 + i * 7, 0.021]), 0.016, STRAP, 26, 0.36);
      c.arm(-1, (A) => { const f = (u, v, k = 0) => { const a = -1.3 + u * 2.6, b = -0.25 + v * 1.6, r = 0.104 + k; return [-Math.sin(b) * r, Math.cos(b) * r * Math.cos(a * 0.62) - 0.008, Math.sin(a) * r * 0.98]; }; A.add(sheet((u, v) => f(u, v), 14, 8), RUBBER); for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { const p = f((i + (j % 2 ? 0.75 : 0.3)) / 7.4, 0.14 + j * 0.23, 0.004), z = f((i + (j % 2 ? 0.75 : 0.3)) / 7.4, 0.14 + j * 0.23, 0.05); A.add(aim(new THREE.BoxGeometry(0.026, 0.015, 0.022), p, [z[0] - p[0], z[1] - p[1], z[2] - p[2]]), RUBBER); } }); // a slice of tyre
      c.arm(1, (A) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const k = i + r * 9, a = -1.25 + ((i + (r % 2) * 0.5) / 8.5) * 2.5, b = -0.1 + r * 0.34, R = 0.09, p = [Math.sin(b) * R, Math.cos(b) * R * Math.cos(a * 0.62), Math.sin(a) * R], e = [Math.sin(b + 0.62) * (R + 0.034), Math.cos(b + 0.62) * (R + 0.03) * Math.cos(a * 0.62), Math.sin(a) * (R + 0.012)]; A.add(tube([p, [(p[0] + e[0]) / 2 + 0.012, (p[1] + e[1]) / 2 + 0.014, (p[2] + e[2]) / 2], e], (t) => 0.018 * (1 - 0.8 * t), 4, 5), fin(h1(k, 4) > 0.5 ? 0x5a4a36 : 0x3a2f24, 0.97)); } }); // and somebody's dog
      for (const [s, m] of SIDES) {
        for (let i = 0; i < (m > 0 ? 7 : 4); i++) c.on(`lowerarm_${s}`, 0.12 + i * 0.09, 0.22 + i * 0.09, 0, 360, 0.0045, fin(i % 3 ? 0x5d5140 : 0x40362a, 0.96), { cols: 14, rows: 1, round: true, rim: 0.003, hem: (u) => 0.035 * Math.sin(u * 2 * PI + i * 1.3) });
        c.on(`upperarm_${s}`, 0.5, 0.58, 0, 360, 0.007, STRAP, { cols: 14, rows: 1, round: true }); c.on(`calf_${s}`, -0.1, 0.16, 28, 152, (u, v) => 0.02 + 0.014 * Math.sin(v * PI), RUBBER, { cols: 8, rows: 4 }); for (let i = 0; i < 3; i++) c.on(`calf_${s}`, 0.17 + i * 0.07, 0.25 + i * 0.07, 0, 360, 0.016, D, { cols: 14, rows: 1, round: true, rim: 0.004 });
        c.on(`thigh_${s}`, 0.0, 0.4, -46, 60, 0.024, F, { cols: 12, rows: 4, hem: (u, v) => (v > 0.6 ? 0.12 * (h1(Math.floor(u * 11), 5 + m) - 0.5) * (v - 0.6) * 2.5 : 0) });
      }
    },
    plate: { f: RUBBER, g: STEEL, way: 'tread' },
  },

  hazard: {
    name: 'YELLOW SKIN', sleeve: 1.14, price: 600, towns: ['brine', 'verde', 'lowwater'], text: 'Made for one afternoon near something that leaked. Taped shut from the inside by somebody careful.', deep: 0.03,
    loose: { spine_01: 0.03, spine_02: 0.03, spine_03: 0.02, clavicle: 0.012, upperarm: 0.026, lowerarm: 0.024, pelvis: 0.024, thigh: 0.03, calf: 0.024 }, folds: 0.42, tint: () => null, fits: { shoulders: ['tyre', 'pelt', 'ruff'], back: ['bottles', 'cape', 'spanner'] },
    look: (C) => ({ base: mix(0x94762c, C.rider, 0.18), dark: mix(0x7a6126, C.rider, 0.18), acc: mix(0x94762c, C.rider, 0.18), stuff: [0.5, 0, 0.16], mask: [0, 0.25, 0], patch: 0.12 }), boot: 0x23291f, trim: 0x23291f,
    build: (c, C) => {
      const q = mix(0x94762c, C.rider, 0.18), F = fin(mix(q, 0x3a2f18, 0.2), 0.55), K = fin(0x2a2b27, 0.7, 0.1, 0.2), T = TAPE;
      c.on('torso', 0.26, 0.98, 258, 282, 0.038, F, { cols: 4, rows: 8 }); c.studs('torso', [0.34, 0.46, 0.58, 0.7, 0.82].map((s) => [s, 270]), 0.0085, IRON, 0.038); // storm flap
      c.on('torso', 0.25, 0.31, 0, 360, 0.036, K, { cols: 24, rows: 1, round: true }); c.on('torso', 0.24, 0.32, 262, 278, 0.044, STEEL, { cols: 2, rows: 1 });
      c.neck((N) => { for (let i = 0; i < 3; i++) N.add(turn([[0.09, -0.012], [0.102 - i * 0.004, -0.002], [0.09, 0.01]], 22, 'y').translate(0, -0.008 + i * 0.02, 0), i % 2 ? K : F); });
      c.pack(0.058, (B) => { // the filter pack: a box, two canisters, one hose over the shoulder
        const z = -0.176, sh = fin(0x55594a, 0.6, 0.2, 0.45); B.add(place(rbox(0.2, 0.2, 0.06, 0.016), 0, 0.045, z + 0.004), sh); B.add(place(rbox(0.13, 0.03, 0.012, 0.004), 0, 0.115, z - 0.028), K);
        for (const s of [1, -1]) { B.add(turn([[0.001, -0.076], [0.036, -0.074], [0.04, -0.066], [0.04, 0.066], [0.036, 0.074], [0.001, 0.076]], 18, 'y').translate(s * 0.128, 0.035, z + 0.004), fin(s > 0 ? 0x6b6a5c : 0x5f4a3a, 0.5, 0.4, 0.55)); for (const y of [-0.03, 0.09]) B.add(turn([[0.0412, -0.006], [0.043, 0], [0.0412, 0.006]], 18, 'y').translate(s * 0.128, y, z + 0.004), IRON); }
        B.add(tube([[0.05, 0.15, z + 0.01], [0.085, 0.215, -0.135], [0.13, 0.205, -0.03], [0.115, 0.13, 0.09], [0.05, 0.09, 0.135]], (t) => 0.0165 + 0.0022 * Math.sin(t * 150), 60, 7), K); for (const s of [1, -1]) B.add(tube([[s * 0.085, 0.15, z + 0.02], [s * 0.09, 0.22, -0.1], [s * 0.092, 0.19, 0.03]], 0.0115, 10, 6), K);
      });
      for (const [s] of SIDES) { for (const [t, w] of [[0.76, 0.07], [0.84, 0.05]]) c.on(`lowerarm_${s}`, t, t + w, 0, 360, 0.012, T, { cols: 14, rows: 1, round: true, rim: 0.004 }); for (const t of [0.34, 0.4]) c.on(`calf_${s}`, t, t + 0.06, 0, 360, 0.021 - (t - 0.34) * 0.1, T, { cols: 16, rows: 1, round: true, rim: 0.004 });
        c.on(`calf_${s}`, -0.1, 0.16, 34, 146, (u, v) => 0.032 + 0.008 * Math.sin(v * PI), K, { cols: 8, rows: 4 }); c.on(`lowerarm_${s}`, -0.08, 0.12, -56, 56, 0.032, K, { cols: 7, rows: 3 }); }
      c.on('thigh_l', 0.3, 0.47, 20, 60, 0.036, T, { cols: 3, rows: 2, rim: 0.004 }); c.on('torso', 0.6, 0.7, 140, 158, 0.036, T, { cols: 3, rows: 2, rim: 0.004 }); // mended
    },
    plate: { f: fin(0x33342f, 0.72, 0.25, 0.15), g: IRON, way: 'lead' },
  },

  power: {
    name: 'THE LAST SHIFT', sleeve: 1.42, price: 1900, towns: ['oracle'], text: 'It was built to lift engines, not people. It hums when nobody is in it.', deep: 0.05,
    loose: { spine_01: 0.004 }, folds: 0, tint: () => null, fits: { shoulders: false, neck: ['chain'], back: ['spanner', 'cape', 'spine'] },
    look: () => ({ base: 0x1d1c1a, dark: 0x121110, acc: 0x26241f, stuff: [0.85, 0, 1], mask: [0.3, 1, 0], patch: 0 }), boot: 0x2c2b28, trim: 0x55534a, heavy: true,
    build: (c, C) => {
      const q = mix(0x5e5a4c, dirt(C.rider, 0.25), 0.42), A1 = fin(q, 0.5, 0.62, 0.6), A2 = fin(mix(q, 0x14120f, 0.42), 0.56, 0.6, 0.6), G = fin(0x181715, 0.85, 0.2, 0.2), H = fin(0x8f8c82, 0.3, 0.9, 0.25);
      const round = (k, h) => (u, v) => k + h * Math.sin(Math.min(1, Math.max(0, v)) * PI) ** 0.7 * Math.sin(Math.min(1, Math.max(0, u)) * PI) ** 0.6;
      c.on('torso', 0.52, 1.0, 14, 166, round(0.026, 0.026), A1, { cols: 14, rows: 7, rim: 0.016 }); c.on('torso', 0.28, 0.56, 18, 162, round(0.026, 0.01), A2, { cols: 12, rows: 4, rim: 0.012 });
      c.on('torso', 0.56, 0.97, 198, 342, round(0.026, 0.032), A1, { cols: 14, rows: 7, rim: 0.016, hem: (u, v) => (v > 0.7 ? -0.12 * (v - 0.7) / 0.3 * (1 - Math.abs(u * 2 - 1) ** 2) : 0) }); for (let i = 0; i < 3; i++) c.on('torso', 0.31 + i * 0.085, 0.405 + i * 0.085, 206, 334, 0.03 - i * 0.002, i % 2 ? A1 : A2, { cols: 12, rows: 1, rim: 0.012 }); // barrel chest, plated belly
      for (const a of [0, 180]) for (let i = 0; i < 4; i++) c.on('torso', 0.4 + i * 0.09, 0.45 + i * 0.09, a - 30, a + 30, 0.016, G, { cols: 6, rows: 1, rim: 0.012 }); // bellows
      c.on('torso', 0.215, 0.3, 0, 360, 0.034, A2, { cols: 24, rows: 1, round: true, rim: 0.016 });
      c.neck((N) => N.add(sheet((u, v) => { const a = (u - 0.5) * 2 * PI, back = 0.5 + 0.5 * Math.cos(a), w = v * 2 - 1; return [Math.sin(a) * (0.128 + 0.012 * v), -0.052 + v * (0.028 + 0.03 * back), -Math.cos(a) * (0.122 + 0.012 * v) + 0.004 * w]; }, 26, 3), A2));
      c.pack(0.056, (B) => { // the cell on its back, and what cools it
        const z = -0.186; B.add(loft([[-0.12, 0, z + 0.012, 0.06, 0.03, 0.7], [-0.1, 0, z, 0.078, 0.04, 0.7], [0.12, 0, z - 0.004, 0.084, 0.042, 0.7], [0.155, 0, z + 0.012, 0.064, 0.03, 0.7]], { axis: 'y', seg: 18, sub: 2 }), A2);
        for (let i = 0; i < 4; i++) B.add(place(rbox(0.1, 0.009, 0.012, 0.003), 0, -0.07 + i * 0.022, z - 0.04), G); B.add(place(rbox(0.036, 0.009, 0.008, 0.003), 0, 0.1, z - 0.045), fin(0xd98a2b, 0.4, 0, 0, 1.5));
        for (const s of [1, -1]) { B.add(turn([[0.001, -0.1], [0.02, -0.098], [0.024, -0.09], [0.024, 0.09], [0.02, 0.098], [0.001, 0.1]], 12, 'y').translate(s * 0.108, 0.02, z + 0.014), A1); B.add(tube([[s * 0.108, 0.115, z + 0.014], [s * 0.1, 0.165, -0.165], [s * 0.074, 0.18, -0.14]], 0.0095, 10, 6), G); }
      });
      for (const [s, m] of SIDES) {
        c.arm(m, (A) => { // shoulders you could stand on
          const D = (r, b0, b1, f, k = 0.012) => A.add(sheet((u, v) => { const a = -1.5 + u * 3.0, b = b0 + (b1 - b0) * v, R = r + k * Math.sin(v * PI); return [m * (Math.sin(b) * R * 1.06 + 0.012), Math.cos(b) * R * Math.cos(a * 0.58) - 0.004, Math.sin(a) * R * 1.02]; }, 16, 7), f); D(0.13, -0.42, 1.12, A1, 0.014); D(0.122, 1.02, 1.72, A2, 0.006);
          A.add(tube(Array.from({ length: 9 }, (_, i) => { const a = -1.5 + (i / 8) * 3.0, b = 1.12, R = 0.131; return [m * (Math.sin(b) * R * 1.06 + 0.012), Math.cos(b) * R * Math.cos(a * 0.58) - 0.004, Math.sin(a) * R * 1.02]; }), 0.0068, 18, 6), A2); for (const a of [-0.9, 0, 0.9]) { const b = 0.35, R = 0.145; A.add(aim(turn([[0.0115, -0.004], [0.0115, 0.004], [0.008, 0.007], [0.001, 0.0075]], 8, 'y'), [m * (Math.sin(b) * R * 1.06 + 0.01), Math.cos(b) * R * Math.cos(a * 0.58) - 0.004, Math.sin(a) * R], [m * Math.sin(b), Math.cos(b), Math.sin(a) * 0.8]), H); }
        });
        c.on(`upperarm_${s}`, 0.4, 0.8, 0, 360, 0.02, A2, { cols: 16, rows: 3, round: true, rim: 0.012 }); c.on(`lowerarm_${s}`, -0.12, 0.13, -62, 62, (u, v) => 0.026 + 0.018 * Math.sin(v * PI), A1, { cols: 8, rows: 4, rim: 0.014 }); c.on(`lowerarm_${s}`, 0.16, 0.84, 0, 360, (u, v) => 0.027 + 0.012 * Math.sin(v * PI), A1, { cols: 18, rows: 5, round: true, rim: 0.016 }); c.on(`lowerarm_${s}`, 0.74, 0.8, 0, 360, 0.04, A2, { cols: 18, rows: 1, round: true, rim: 0.01 });
        c.limb(`upperarm_${s}`, (A) => A.add(rod([m * 0.03, -0.09, -0.062], [m * 0.02, -0.24, -0.056], 0.008, 7), H)); c.limb(`thigh_${s}`, (A) => { A.add(rod([m * 0.085, -0.12, -0.03], [m * 0.075, -0.36, -0.03], 0.0105, 7), H); A.add(rod([m * 0.086, -0.08, -0.03], [m * 0.082, -0.22, -0.03], 0.016, 8), G); }); // rams
        c.on(`thigh_${s}`, 0.0, 0.7, -66, 118, round(0.024, 0.016), A1, { cols: 12, rows: 5, rim: 0.016 }); c.on(`calf_${s}`, -0.13, 0.12, 24, 156, (u, v) => 0.026 + 0.022 * Math.sin(v * PI), A2, { cols: 9, rows: 4, rim: 0.014 }); c.on(`calf_${s}`, 0.15, 0.9, 0, 360, (u, v) => 0.03 + 0.008 * Math.sin(v * PI), A1, { cols: 18, rows: 5, round: true, rim: 0.014 }); c.on(`calf_${s}`, 0.42, 0.47, 0, 360, 0.042, A2, { cols: 18, rows: 1, round: true, rim: 0.008 });
        c.foot(s, (F) => F.add(loft([[-0.082, 0, -0.03, 0.04, 0.04, 0.8], [-0.04, 0, -0.02, 0.054, 0.056, 0.8], [0.06, 0, -0.034, 0.056, 0.046, 0.75], [0.14, 0, -0.05, 0.06, 0.034, 0.7], [0.21, 0, -0.056, 0.046, 0.026, 0.7]], { seg: 16, sub: 2 }), A1));
      }
    },
    plate: { f: fin(0x6f6b5c, 0.46, 0.7, 0.55), g: fin(0x8f8c82, 0.35, 0.9, 0.3), way: 'slab' },
  },
};
// everything a suit's `build` calls c.*; b: the bench of wear.js, F: the limbs' own frames
export function workbench(b, { kit, D, fit, limbs }) {
  const push = (g, si, sw, f) => { const K = new Mold(); K.add(g, f); kit.push(K.parts[0], si, sw); }, w = {};
  const follow = (n, id) => { const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { const q = id(i); si[i * 4 + c] = fit.SI[q * 4 + c]; sw[i * 4 + c] = fit.SW[q * 4 + c]; } return [si, sw]; };
  return { ...b,
    on: (part, s0, s1, a0, a1, off, f, o) => { const p = fit.plate(part, s0, s1, a0, a1, off, o); push(p.g, p.si, p.sw, f); },
    studs: (part, list, r, f, off) => { for (const [s, a] of list) { const q = fit.spot(part, s, a, off, w), id = q.id, g = aim(turn([[r, -0.001], [r * 0.78, r * 0.6], [0.001, r * 0.78]], 7, 'y'), q.p.toArray(), q.d.toArray()); push(g, ...follow(g.attributes.position.count, () => id), f); } },
    // a cord or a strap through points [s, a, off]; flat < 1 presses it onto the body
    line: (part, pts, r, f, seg = 18, flat = 1) => { const q = pts.map(([s, a, o]) => { const z = fit.spot(part, s, a, o, w); return [z.p.toArray(), z.id, z.d.clone()]; }), rad = flat < 1 ? 6 : 5, g = tube(q.map((x) => x[0]), r, seg, rad), P = g.attributes.position; const at = (i) => q[Math.min(q.length - 1, Math.round((Math.floor(i / (rad + 1)) / seg) * (q.length - 1)))];
      if (flat < 1) { const c = V(), p = V(); for (let k = 0; k <= seg; k++) { c.set(0, 0, 0); for (let j = 0; j < rad; j++) c.add(p.fromBufferAttribute(P, k * (rad + 1) + j)); c.divideScalar(rad); const d = at(k * (rad + 1))[2]; for (let j = 0; j <= rad; j++) { const i = k * (rad + 1) + j; p.fromBufferAttribute(P, i).sub(c); p.addScaledVector(d, -p.dot(d) * (1 - flat)).add(c); P.setXYZ(i, p.x, p.y, p.z); } } g.computeVertexNormals(); }
      push(g, ...follow(P.count, (i) => at(i)[1]), f); },
    limb: (n, fn) => kit.on(n, limbs[n], fn), foot: (s, fn) => kit.on(`foot_${s}`, limbs[`foot_${s}`], fn), D };
}
export const suitOf = (look) => (look?.suit && look.suit !== 'race' && SUITS[look.suit]) || null;

// ---- more plate, on this suit's own terms ------------------------------------------------
// Drawn in the frame the race's armour hangs in (bikeMesh.js). One more pair of
// shoulders, then a back and a front, then a spine and a collar: a tier can be
// counted from behind on whatever somebody wears.
export function suitArmour(K, S, lvl) {
  if (!lvl) return; const { f, g, way } = S.plate, d = S.deep || 0, z0 = -0.156 - d, r0 = S.heavy ? 0.158 : 0.125, dark = { ...f, c: mix(typeof f.c === 'function' ? 0x4a3a2a : f.c, 0x100e0c, 0.4) };
  for (const m of [1, -1]) for (let i = 0; i < 3; i++) { // lvl 1: lames standing over the shoulder
    const r = r0 + 0.013 - i * 0.003, b0 = 0.05 + i * 0.33; K.add(sheet((u, v) => { const a = -0.94 + u * 1.88, b = b0 + v * 0.42, R = r + 0.018 * v; return [m * (0.165 + Math.sin(b) * R - 0.02), 0.13 + Math.cos(b) * R * Math.cos(a * 0.6) - 0.02, Math.sin(a) * R * 0.95]; }, 10, 3), i % 2 ? dark : f);
    if (way !== 'tread') for (const a of [-0.75, 0.75]) { const b = b0 + 0.3, R = r + 0.014; K.add(aim(turn([[0.008, 0], [0.006, 0.005], [0.001, 0.006]], 6, 'y'), [m * (0.145 + Math.sin(b) * R), 0.11 + Math.cos(b) * R * Math.cos(a * 0.6), Math.sin(a) * R * 0.95], [m * Math.sin(b), Math.cos(b), Math.sin(a) * 0.6]), g); }
  }
  if (lvl >= 2) {
    const zf = (x, y) => z0 + x * x * (S.heavy ? 1.4 : 2.0) + (way === 'bolted' ? 0.004 * Math.sin(x * 40 + y * 31) : 0), H = 0.33, W = S.heavy ? 0.165 : 0.142, bite = way === 'tied' || way === 'bolted';
    const slab = (y0, y1, w, off, m) => { const n = 12; K.add(sheet((u, v) => { const x = (u * 2 - 1) * w * (1 - 0.12 * Math.pow(Math.abs(v * 2 - 1), 4)), y = y0 + v * (y1 - y0) + (bite && u > 0.75 && v > 0.8 ? -0.02 : 0); return [x, y, zf(x, y) + off]; }, n, 6), m); for (const [ya, yb, s] of [[y0, y0, 0], [y1, y1, 0], [y0, y1, 1], [y0, y1, -1]]) K.add(sheet((u, v) => { const x = s ? s * w * (1 - 0.12 * Math.pow(Math.abs(u * 2 - 1), 4)) : (u * 2 - 1) * w * 0.88, y = ya + (yb - ya) * u; return [x, y, zf(x, y) + off + v * 0.012]; }, 8, 1), m); };
    if (way === 'carrier' || way === 'slab') { slab(0.02, 0.165, W, -0.006, f); slab(-0.165, 0.005, W * 0.94, -0.002, dark); } else if (way === 'tread') { for (let i = 0; i < 5; i++) { slab(-0.16 + i * 0.066, -0.105 + i * 0.066, W * (0.88 + 0.03 * i), -0.004 * (i % 2), f); for (let k = -3; k <= 3; k++) K.add(rbox(0.026, 0.03, 0.012, 0.003, k * 0.037 + (i % 2) * 0.012, -0.132 + i * 0.066, zf(k * 0.037, 0) - 0.008), RUBBER); } } else slab(-0.165, 0.165, W, 0, f);
    for (const x of [-1, 1]) for (const y of [-0.135, 0.13]) K.add(turn([[0.001, -0.008], [0.0095, -0.006], [0.011, 0.002]], 8, 'z').translate(x * W * 0.82, y, zf(x * W * 0.82, y) - 0.004), way === 'laced' ? BRASS : way === 'strapped' || way === 'tied' ? STEEL : g);
    if (way === 'strapped' || way === 'laced' || way === 'lead' || way === 'tied') for (const y of [0.075, -0.085]) K.add(sheet((u, v) => { const x = (u * 2 - 1) * (W + 0.02); return [x, y + (v - 0.5) * 0.03, zf(x, y) - 0.0045]; }, 10, 1), way === 'tied' ? ROPE : STRAP);
    const zc = 0.142 + d * 0.6; K.add(sheet((u, v) => { const x = (u * 2 - 1) * 0.135 * (1 - 0.14 * Math.pow(Math.abs(v * 2 - 1), 4)), y = 0.05 + (0.5 - v) * 0.22; return [x, y, zc - x * x * 1.9]; }, 10, 5), f); void H;
  }
  if (lvl >= 3) {
    for (let i = 0; i < 5; i++) K.add(loft([[0, 0, 0, 0.038, 0.013, 0.8], [0.055, 0, 0, 0.013, 0.021, 0.8]], { axis: 'y', seg: 8, sub: 1 }).rotateX(-0.45).translate(0, 0.12 - i * 0.066, z0 - 0.012), way === 'tread' || way === 'laced' || way === 'lead' ? STEEL : f);
    K.add(sheet((u, v) => { const a = (u - 0.5) * 4.6, R = 0.112 + d * 0.5; return [Math.sin(a) * (R + v * 0.012), 0.112 + v * 0.05 + 0.014 * Math.cos(a), -Math.cos(a) * (R + v * 0.014) - 0.012]; }, 18, 2), dark); // gorget
  }
}
