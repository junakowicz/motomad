import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { bevel, h1, over, ss } from './fit.js';
import { GROWN } from './grown.js';
import { OWNED } from './ownSuits.js';
import { between, brace, cells, comb, domed, finer, ground, hoop, inset, off, outline, rivets, row, spun, threads } from './fixings.js';

// ---------------------------------------------------------------------------
// Whole outfits. A suit is what the body itself is made of (stuff, loose, tint:
// see cutBody in fit.js) plus everything buckled, riveted or tied over it, and
// the way more plate looks on it once the armour is upgraded.
// Looks only: what a suit is worth in a fight is decided somewhere else entirely.
//
//   c.on(part, s0, s1, a0, a1, off, finish, opts)   a piece cut to the body (fit.js)
//   c.hard / c.both / c.pad                        armour: thin, stiff, with edges; both: and the same on the other side
//   c.belt / c.tie / c.sash                        straps pulled taut: round the waist, round a limb, over one shoulder
//   c.studs / c.line                               rivets, cords on the body
//   c.back / c.arm / c.neck / c.hips / c.limb       rigid parts in that part's frame
//   c.fly                                           something that hangs (wear.js)
//   c.at(part, s, a, off, geometry, f)              a hard thing set on the body: its y points out, its z along the part. c.rig: several that stay together
// A suit is a second skin: cloth and leather lie 2 to 4 mm off the body (loose: a little more than that), armour is
// 3 to 6 mm thick and has the shape of the muscle under it. Nothing on it is a cushion. A woman's chest has no rivets,
// rings, holes or spots on it, on any of them: plain hide or plate, and long seams (c.her).
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const aim = (g, at, dir) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...dir).normalize())).translate(...at);
const STEEL = fin(0x77746c, 0.45, 0.85, 0.45), IRON = fin(0x3f3c38, 0.55, 0.8, 0.6), BRASS = fin(0x8a6a34, 0.45, 0.8, 0.35), RUBBER = fin(0x1d1b19, 0.93), GAP = fin(0x0b0a09, 0.95), STRAP = fin(0x3a2818, 0.8), ROPE = fin(0x8a7450, 0.95), TAPE = fin(0x8b877c, 0.6, 0.05, 0.2);
const SIDES = [['l', 1], ['r', -1]], chipBox = (x, y, z) => new THREE.BoxGeometry(x, y, z); // too small for round corners
const dirt = (c, k = 0.2) => mix(c, 0x2a2118, k);
// two dull tones so a flat sheet of leather or tin has a life behind it
const mottled = (f, k = 0.16, s = 60) => ({ ...f, c: (x, y, z) => mix(f.c, 0x1c1610, k * (0.5 + 0.5 * Math.sin(x * s + Math.sin(y * s * 0.7) * 2 + z * s * 0.4))) });

// price in scrap; towns: who sells it. fits: what else can be worn with it. deep: how far it stands off the back. sleeve: how thick round the upper arm. pad: how thick what it has on the shoulders is
export const SUITS = {
  race: { name: 'RACING LEATHERS', price: 0, towns: [], text: 'The leathers you arrived in. They are old and give no extra protection.' },

  jacket: {
    pad: 0.006, name: 'ONE GOOD SLEEVE', sleeve: 1.03, price: 320, towns: ['ember', 'brine', 'highcliff', 'tomorrow'], text: 'A road jacket with one sleeve. The other one is still on a fence near Pine Hollow.', deep: 0.002,
    loose: { spine_01: 0.0015, spine_02: 0.001 }, folds: 0,
    tint: (b, t, s) => (s === '_l' && ((b === 'upperarm' && t > 0.2) || b === 'lowerarm') ? [1, 0, 0] : b === 'thigh' || b === 'calf' ? [0, 1, 0] : b === 'pelvis' ? [0, 0.9, 0] : null), stands: (a) => 0.012 * ss(0.5, 1.5, a),
    look: (C) => ({ base: mix(0x3b2718, C.rider, 0.4), dark: 0x1d1510, acc: mix(0x4a2c1c, C.body, 0.42), legs: 0x33363a, stuff: [0.5, 0, 0.95], mask: [0.9, 0.7, 0.12], patch: 0.12 }), boot: 0x2a1c12, trim: 0x4a3420,
    build: (c, C) => {
      const L = mottled(fin(mix(0x3b2718, C.rider, 0.4), 0.52)), R = mottled(fin(mix(0x4a2c1c, C.body, 0.42), 0.5)), E = fin(0x20160f, 0.75), Z = fin(0x6f6c64, 0.42, 0.85, 0.3);
      c.belt(0.03, 0.0035, E, -0.027); const B = c.belt(0.034, 0.0045, STRAP, 0.006); c.hang(B, 'front', bevel(0.05, 0.042, 0.006, 0.003), STEEL, 0.008); c.hang(B, 'front', bevel(0.03, 0.024, 0.008, 0.002), E, 0.0085); // hem, and the belt over it
      // one side over the other: the zip runs slantwise up to the collar, and the flap it closes is folded open at the top
      const P = c.her ? 'snug' : 'taut', Zp = c.her ? 'torso' : 'taut', zh = c.her ? 0.0018 : 0, zip = [[0.3, 262], [0.42, 259], [0.55, 258], [0.68, 260], [0.8, 263.5]]; c.line(Zp, zip.map(([s, a]) => [s, a, 0.0026 - zh]), 0.0034, E, 28, 0.45); c.line(Zp, zip.map(([s, a]) => [s, a, 0.0038 - zh]), 0.0019, Z, 28);
      const w = c.her ? 38 : 25, lap = c.her ? { cut: [0.96, 0.45], long: [0.62, 0.3] } : { cut: [0.97, 0.12], long: [0.9, 0.06] }; c.hard(P, 0.8, 1.16, 264 - w, 264, 0.0026, L, { cols: 6, rows: 9, ...lap, pin: 1 }); c.hard(P, 0.84, 1.16, 276, 276 + w, 0.0026, L, { cols: 6, rows: 9, ...lap, pin: 0 }); // his chest is broad: the same flap on it is a narrow one
      c.line('torso', [[0.43, 290, 0.003], [0.46, 302, 0.003], [0.5, 315, 0.003]], 0.0021, Z); c.line('torso', [[0.44, 243, 0.003], [0.47, 232, 0.003], [0.5, 222, 0.003]], 0.0021, Z); // pockets
      for (let i = 0; i < 5; i++) c.pad(-1, -0.95, 0.95, 0.02 + i * 0.225, 0.225 + i * 0.225, 0.0042, L, { cols: 9, rows: 3, cut: 0.1, long: 0.3, crown: 0.001 }); // ribbed on the side you fall on
      c.hard('lowerarm_r', -0.12, 0.24, -44, 44, 0.004, E, { cols: 6, rows: 5, cut: [0.4, 0.5], long: [0.25, 0.5], crown: 0.002 });
      c.on('upperarm_l', 0.12, 0.27, 0, 360, (u, v) => 0.0032 + 0.001 * v, L, { cols: 26, rows: 3, round: true, rim: 0.003, hem: (u, v) => v * 0.09 * (h1(Math.floor(u * 25), 4) - 0.35) }); // what is left of the other one
      for (let i = 0; i < 5; i++) c.on('lowerarm_l', 0.2 + i * 0.1, 0.315 + i * 0.1, 0, 360, (c.her ? 0.0026 : 0.004) + (i % 2) * 0.0012, { ...fin(0x7d725d, 0.96), c: () => (i % 3 ? 0x7d725d : 0x665b48) }, { cols: 16, rows: 1, round: true, rim: 0.0025, hem: (u) => 0.03 * Math.sin(u * 2 * PI + i) }); // bandage
      for (const [s] of SIDES) c.hard(`calf_${s}`, -0.13, 0.24, 40, 140, 0.004, fin(0x2c2018, 0.75), { cols: 8, rows: 6, cut: [0.35, 0.45], long: [0.25, 0.4], crown: 0.003 });
    },
    plate: { f: fin(0x5f6062, 0.5, 0.85, 0.55), g: STRAP, way: 'strapped' },
  },

  hide: {
    pad: 0.009, name: 'RIVETED HIDE', sleeve: 1.04, price: 420, towns: ['pinehollow', 'highcliff', 'gorge'], text: 'Four layers of boiled harness leather. It protects you well and slows you a little in corners.', deep: 0.005,
    loose: { upperarm: 0.0015, lowerarm: 0.0015, thigh: 0.001 }, folds: 0,
    tint: (b) => (b === 'upperarm' || b === 'lowerarm' || b === 'clavicle' || b === 'neck_01' ? [0, 0, 1] : ['thigh', 'calf', 'pelvis'].includes(b) ? [0, 1, 0] : null),
    look: (C) => ({ base: 0x2c1d12, dark: 0x1c130c, acc: 0x2c1d12, shirt: mix(0x6f644e, C.rider, 0.18), legs: mix(0x3a3126, C.rider, 0.2), stuff: [0.6, 0, 0.9], mask: [0, 0.5, 0.08], patch: 0 }), boot: 0x2f1f13, trim: 0x54381f,
    build: (c, C) => {
      const q = mix(0x5a3a20, C.rider, 0.28), H = mottled(fin(q, 0.55), 0.3, 40), D = mottled(fin(mix(q, 0x15100b, 0.45), 0.62), 0.2), R = mottled(fin(mix(q, C.body, 0.42), 0.55), 0.25, 40), t = 0.0045;
      // every plate of it is held along all its edges: a dull brass head over an iron washer, a finger's breadth from the next. On her chest there are none
      const HEAD = fin(0x6b5630, 0.48, 0.8, 0.3), WASH = fin(0x3d352c, 0.6, 0.75, 0.7), nail = (on, box, k, f, o, n) => { c.hard(on, ...box, k, f, o); c.nails(on, box, k, HEAD, WASH, o, n); }, pair = (on, [s0, s1, a0, a1], k, f, o, n) => { nail(on, [s0, s1, a0, a1], k, f, o, n); nail(on, [s0, s1, 180 - a1, 180 - a0], k, f, { ...o, pin: 1 - (o.pin ?? 0.5) }, n); };
      if (c.her) breast(c, t, H, { cut: [0.26, 0.62], long: [0.2, 0.66] }); else pair('taut', [0.69, 1.12, 209, 268.5], t, H, { cols: 6, rows: 8, cut: [0.34, 0.32], long: [0.3, 0.34], pin: 1 }, { every: 0.031 });
      for (const [i, [s0, s1]] of (c.her ? [[0.37, 0.505]] : [[0.37, 0.505], [0.52, 0.66]]).entries()) pair('taut', [s0, s1, 232, 268], 0.004, i ? H : D, { cols: 4, rows: 3, cut: 0.18, long: 0.3, pin: 1 }, { sides: 'bt', every: 0.024, inset: 0.0075, r: 0.0036 });
      nail('taut', [0.66, 1.13, 32, 148], t, H, { cols: 11, rows: 8, cut: [0.34, 0.36], long: [0.4, 0.26] }, { every: 0.032 }); nail('taut', [0.5, 0.645, 50, 130], 0.004, D, { cols: 9, rows: 3, cut: [0.16, 0.05], long: 0.4 }, { every: 0.03, inset: 0.0075 }); nail('taut', [0.35, 0.485, 56, 124], 0.004, H, { cols: 9, rows: 3, cut: [0.1, 0.08], long: 0.4 }, { every: 0.03, inset: 0.0075 });
      // laced down both flanks, as tight as it goes
      for (const a of [0, 180]) { c.on('torso', 0.3, 0.8, a - 9, a + 9, 0.0012, GAP, { cols: 2, rows: 10, rim: 0.001 }); c.line('torso', Array.from({ length: 19 }, (_, i) => [0.31 + i * 0.0265, a + (i % 2 ? 11 : -11), i % 2 ? 0.0045 : 0.005]), 0.0019, ROPE, 36); }
      const B = c.belt(0.044, 0.0045, STRAP); c.hang(B, 'front', bevel(0.056, 0.052, 0.007, 0.004), HEAD, 0.008); c.hang(B, 'front', bevel(0.034, 0.03, 0.009, 0.002), GAP, 0.0085);
      const stud = (r) => turn([[r * 1.7, -0.001], [r * 0.95, 0.0011], [r * 0.7, r * 0.55], [0.0005, r * 0.78]], 6, 'z'); for (let i = 0; i < 14; i++) { const w = 0.34 + ((i + 0.5) / 14) * (2 * PI - 0.68), q = [Math.sin(w), 0, Math.cos(w)]; c.hang(B, q, stud(0.0042), HEAD, 0.0058); } // and the belt all the way round
      for (const [s, m] of SIDES) {
        const n = m < 0 ? 4 : 3; for (let i = n - 1; i >= 0; i--) { const box = [-1.05, 1.05, 0.0 + i * 0.32, 0.38 + i * 0.32], o = { cols: 8, rows: 2, cut: [0.14, 0.05], long: [0.45, 0.2], lie: 0.0055 * (n - 1 - i) / (n - 1) }; c.pad(m, ...box, 0.0042, i % 2 ? D : R, o); c.nails(m, box, 0.0042, HEAD, WASH, o, { sides: i ? 'lr' : 'lrb', every: 0.024, inset: 0.007, r: 0.0036 }); } // lames, more of them on the gun side
        const G = { cols: 12, rows: 3, cut: 0.08, long: 0.16 }; nail(`lowerarm_${s}`, [0.18, 0.7, -128, 128], 0.004, H, G, { sides: 'lr', every: 0.03, inset: 0.0075, r: 0.0036 });
        for (const at of [0.26, 0.44, 0.62]) { const T = c.tie(`lowerarm_${s}`, at, 0.017, 0.003, STRAP, 0.0045); for (const q of [[m, 0, 0.35], [m, 0, -0.55], [m * 0.2, 0.6, -0.8]]) c.hang(T, q, stud(0.0034), HEAD, 0.0076); }
        nail(`thigh_${s}`, [0.06, 0.4, 14, 118], 0.0042, H, { cols: 8, rows: 5, cut: [0.18, 0.12], long: 0.25, stay: true }, { every: 0.031 }); nail(`thigh_${s}`, [0.42, 0.72, 22, 122], 0.0042, D, { cols: 8, rows: 4, cut: [0.3, 0.05], long: 0.3, stay: true }, { every: 0.031 });
        nail(`calf_${s}`, [-0.13, 0.24, 38, 142], 0.0048, H, { cols: 9, rows: 7, cut: [0.35, 0.45], long: [0.25, 0.4], crown: 0.004 }, { every: 0.028, inset: 0.0075, r: 0.0036 }); nail(`calf_${s}`, [0.26, 0.42, 40, 140], 0.004, D, { cols: 8, rows: 3, cut: 0.12 }, { every: 0.028, inset: 0.0075, r: 0.0036 });
      }
    },
    plate: { f: mottled(fin(0x44291a, 0.6), 0.25, 40), g: BRASS, way: 'laced' },
  },

  scrap: {
    pad: 0.007, name: 'DOORS AND SIGNS', sleeve: 1.05, price: 540, towns: ['gorge', 'verde'], text: 'Armour made of a car door and a road sign. It is strong, but slow in corners.',
    loose: { upperarm: 0.0015, thigh: 0.001 }, folds: 0,
    tint: (b) => (['thigh', 'calf', 'pelvis'].includes(b) ? [0, 1, 0] : [0, 0, 1]), fits: { shoulders: false }, deep: 0.007,
    look: (C) => ({ base: 0x3a352c, dark: 0x201c17, acc: 0x3a352c, shirt: mix(0x4a4438, C.rider, 0.2), legs: 0x3b3a35, stuff: [0.85, 0, 0.9], mask: [0, 0.6, 0.05], patch: 0.4 }), boot: 0x221a14, trim: 0x4a4640,
    build: (c, C) => {
      const paint = dirt(mix(C.body, 0x6a6455, 0.3), 0.14), door = { ...fin(paint, 0.42, 0.35, 0.7) }, tin = fin(0x6f6d66, 0.45, 0.85, 0.7), W = fin(0x8c8a80, 0.55, 0.9, 0.35), ye = fin(0x9a7a2a, 0.5, 0.4, 0.75), INK = fin(0x1c1814, 0.7), bolt = (r) => turn([[r, -0.002], [r, 0.003], [r * 0.7, 0.005], [0.001, 0.0052]], 7, 'y');
      // the door, beaten flat onto a back: a crease across it, the rubber of its window, a handle, a lock
      c.hard('taut', 0.31, 1.14, 32, 148, 0.0055, door, { cols: 14, rows: 14, cut: [0.4, 0.34], long: [0.5, 0.24] }); c.line('taut', [[0.69, 40, 0.0075], [0.67, 65, 0.0085], [0.665, 90, 0.0085], [0.67, 115, 0.0085], [0.69, 140, 0.0075]], 0.0045, door, 20, 0.6);
      c.line('taut', [[0.75, 134, 0.0084], [0.9, 139, 0.0084], [1.06, 128, 0.0084], [1.08, 90, 0.0084], [1.06, 52, 0.0084], [0.9, 41, 0.0084], [0.75, 46, 0.0084], [0.74, 90, 0.0084], [0.75, 134, 0.0084]], 0.0026, RUBBER, 48); c.hard('taut', 0.775, 1.045, 48, 132, 0.0006, INK, { cols: 14, rows: 9, cut: [0.06, 0.26], long: [0.2, 0.45], lie: (u) => 0.0066 + 0.003 * (2 * u - 1) ** 2 });
      c.rig('taut', 0.6, 62, 0.0065, [[bevel(0.062, 0.012, 0.015, 0.005).translate(0, 0.006, 0), STEEL], [chipBox(0.07, 0.003, 0.022), INK], [turn([[0.008, -0.002], [0.008, 0.004], [0.001, 0.005]], 10, 'y').translate(-0.045, 0, -0.004), IRON]]);
      for (const [s, a] of [[0.4, 68], [0.4, 112], [0.56, 50], [0.56, 130], [1.105, 66], [1.105, 114]]) c.at('taut', s, a, 0.006, bolt(0.0062), W);
      // the sign, cut down to a shield: straight across the top with two horns, down the sides, and in to a point on the belly. The cut edge is beaten
      // over all the way round, what is left of its black border runs inside of that, and its arrow has gone brown
      const [d0, d1, wa] = c.her ? [0.345, 1.035, 56] : [0.36, 1.07, 60], wide = (v) => (v > 0.62 ? 1 - 0.05 * ((v - 0.62) / 0.38) ** 2 : 0.012 + 0.988 * (2 * Math.sqrt(1 - (0.866 * (1 - v / 0.62)) ** 2) - 1)), horn = (u, v) => 0.05 * (2 * u - 1) ** 2 * ss(0.7, 1, v) - 0.012 * ss(0.8, 1, v), edge = (inn) => { const at = (u, v) => [d0 + (d1 - d0) * (v + horn(u, v)), 270 + wa * (2 * u - 1) * wide(v), inn], L = []; for (let i = 0; i <= 8; i++) L.push(at(i / 8, 1)); for (let i = 1; i <= 15; i++) L.push(at(1, 1 - i / 15)); for (let i = 1; i < 15; i++) L.push(at(0, i / 15)); return L; };
      const L = c.her ? 'snug' : 'taut'; c.hard(L, d0, d1, 270 - wa, 270 + wa, 0.0048, ye, { cols: 14, rows: 18, wide, hem: horn, long: [0.5, 0.3], fine: true }); c.hoop(L, edge(0), [[-0.0022, 0.0004], [-0.0026, 0.0056], [0.0008, 0.0078], [0.0062, 0.0074], [0.0078, 0.0046]], { ...W, c: 0x77736a }, { rough: 0.0011 }); c.border(L, edge(0.0066), 0.0145, 0.0205, INK);
      for (const [s0, s1, a0, a1, ct, lg] of [[0.62, 0.82, 265, 275, 0, 0.2], [0.8, 0.945, 249, 291, [0, 0.96], [0.05, 0.94]]]) c.hard(L, s0, s1, a0, a1, 0.0009, INK, { cols: 6, rows: 10, cut: ct, long: lg, lie: 0.0052 });
      c.rivet('taut', [[d0 + 0.075, 270, 0.0048], ...(c.her ? [] : [[d1 - 0.012, 270 - wa * 0.76, 0.0048], [d1 - 0.012, 270 + wa * 0.76, 0.0048], [0.68, 270 - wa * 0.72, 0.0048], [0.68, 270 + wa * 0.72, 0.0048]])], W, IRON, { r: 0.0062, washer: 1.6 });
      for (const m of [0, 1]) { const a = (x) => (m ? 180 - x : x), o = { cols: 5, rows: 4, cut: [0.05, 0.42], long: [0.2, 0.8], pin: m ? 1 : 0 }; c.hard('taut', 0.325, 0.49, Math.min(a(206), a(256)), Math.max(a(206), a(256)), 0.004, m ? tin : door, o); } // a tin either side of the point
      for (const s of [0.42, 0.66]) for (const a of [0, 180]) c.on('torso', s, s + 0.045, a - 56, a + 56, 0.0028, STRAP, { cols: 12, rows: 3, rim: 0.0024 }); // what holds back and front together
      for (const x of [0, 1]) c.brace((c.her ? [[0.975, 226], [1.02, 206], [1.05, 186], [1.05, 162], [1.025, 143], [0.995, 133, 0.0065]] : [[1.075, 229], [1.18, 209], [1.24, 185], [1.24, 160], [1.18, 144], [1.09, 133, 0.0065]]).map(([s, w, h = 0.0012]) => ['torso', s, x ? 180 - w : w, h]), 0.025, 0.0026, [STRAP, IRON, W], { ends: 2, skin: 3 }); // and over the shoulders, the way a man carries two boards
      const B = c.belt(0.044, 0.0045, STRAP); c.hang(B, 'front', turn([[0.03, -0.004], [0.03, 0], [0.026, 0.004], [0.014, 0.004], [0.012, 0.0065], [0.001, 0.007]], 18, 'z'), W, 0.009);
      // a hub cap, beaten to the shape of the shoulder, and on the other one three number plates, folded
      c.pad(1, -0.98, 0.98, 0.0, 1.16, 0.0045, tin, { cols: 12, rows: 8, cut: 0.62, long: 0.42, crown: 0.003 }); c.pad(1, -0.6, 0.6, 0.2, 0.94, 0.0022, fin(0x4c4a45, 0.5, 0.85, 0.6), { cols: 10, rows: 6, cut: 0.62, long: 0.42, lie: 0.0052 }); c.pad(1, -0.36, 0.36, 0.34, 0.8, 0.003, tin, { cols: 8, rows: 5, cut: 0.62, long: 0.42, lie: 0.0078, crown: 0.002 });
      for (let i = 2; i >= 0; i--) c.pad(-1, -0.95, 0.95, 0.0 + i * 0.36, 0.44 + i * 0.36, 0.0035, fin([0x9a9684, 0x39506a, 0x8f8b7c][i], 0.5, 0.4, 0.6), { cols: 8, rows: 3, cut: 0.05, long: 0.15, lie: 0.0022 * (2 - i) }); for (const [s] of SIDES) c.tie(`upperarm_${s}`, 0.5, 0.02, 0.003, STRAP);
      for (const [s, m] of SIDES) {
        c.hard(`lowerarm_${s}`, 0.14, 0.7, -80, 96, 0.0042, m > 0 ? tin : door, { cols: 9, rows: 5, cut: [0.12, 0.05], long: 0.2 }); for (const at of [0.25, 0.58]) c.tie(`lowerarm_${s}`, at, 0.018, 0.003, STRAP, 0.0045);
        c.hard(`thigh_${s}`, 0.08, 0.68, 12, 116, 0.0048, m > 0 ? door : tin, { cols: 9, rows: 8, cut: [0.3, 0.14], long: [0.3, 0.16], stay: true }); for (const [t, a] of [[0.14, 26], [0.14, 102], [0.6, 38], [0.6, 92]]) c.at(`thigh_${s}`, t, a, 0.005, bolt(0.0056), W);
        c.hard(`calf_${s}`, -0.13, 0.22, 36, 144, 0.0045, tin, { cols: 9, rows: 6, cut: [0.4, 0.45], long: [0.3, 0.4], crown: 0.005 }); c.hard(`calf_${s}`, 0.25, 0.42, 44, 136, 0.004, m > 0 ? tin : door, { cols: 7, rows: 3, cut: 0.12 });
      }
    },
    plate: { f: fin(0x6a675f, 0.48, 0.85, 0.75), g: fin(0x9a968c, 0.5, 0.9, 0.3), way: 'bolted', on: 0.0118 },
  },

  combat: {
    pad: 0.009, name: 'GARRISON PLATE', sleeve: 1.06, price: 680, towns: ['oracle', 'neon', 'gantry'], text: 'Army armour that several soldiers wore before you. The last name in the collar has been scratched out twice.', deep: 0.006,
    loose: { upperarm: 0.001, thigh: 0.001 }, folds: 0, tint: () => [0, 1, 0], fits: {}, stands: (a) => 0.011 * ss(0.4, 1.4, a),
    // where the cloth has gone pale: elbows and knees, the seat, the cuffs, over the shoulders and round the neck
    rub: (b, t, n, p) => (b === 'upperarm' ? 0.75 * ss(0.84, 1, t) : b === 'lowerarm' ? 0.75 * ss(0.14, 0, t) + 0.8 * ss(0.72, 0.9, t) : b === 'thigh' ? 0.8 * ss(0.84, 1, t) + 0.3 * ss(0.2, 0, t) : b === 'calf' ? 0.8 * ss(0.12, 0, t) : b === 'pelvis' ? 0.16 : b === 'clavicle' ? 0.22 : b === 'neck_01' ? 0.4 : 0.03),
    look: (C) => ({ base: 0x2f3128, dark: 0x1c1d19, acc: 0x2f3128, legs: mix(0x454333, C.rider, 0.2), stuff: [0.95, 0, 0.95], mask: [0, 0.7, 0], patch: 0, weave: [225, 1] }), boot: 0x1b1a17, trim: 0x34362c,
    build: (c, C) => {
      const q = mix(0x4b4f40, C.body, 0.16), A1 = fin(q, 0.52, 0.12, 0.25), A2 = fin(mix(q, 0x15150f, 0.35), 0.6, 0.1, 0.2), R = fin(mix(0x4b4f40, C.body, 0.62), 0.5, 0.1, 0.35), G = fin(0x141412, 0.9), t = 0.0055;
      // the plates are sewn into the cloth, and where that comes out from under one it is worn down to the pale of the yarn
      const HEM = fin(0x6a6550, 0.97), sewn = (on, box, k, f, o) => { c.hard(on, ...box, k, f, o); c.bind(on, box, 0.0062, HEM, o); }, two = (on, [s0, s1, a0, a1], k, f, o = {}) => { sewn(on, [s0, s1, a0, a1], k, f, o); sewn(on, [s0, s1, 180 - a1, 180 - a0], k, f, { ...o, pin: 1 - (o.pin ?? 0.5) }); };
      breast(c, t, A1, { ridge: 0.0015 }); if (!c.her) for (const x of [0, 1]) c.bind('taut', [0.69, 1.12, x ? 270.5 : 209, x ? 331 : 269.5], 0.0075, HEM, { cut: [0.34, 0.32], long: [0.3, 0.34], pin: x ? 0 : 1, n: 5 }); if (!c.her) c.both('taut', 0.95, 1.01, 232, 258, 0.0014, G, { cols: 5, rows: 6, cut: 0.1, lie: 0.0098 }); // where the names were
      belly(c, 0.0048, [A2, A1], c.her ? [[0.3, 0.405], [0.42, 0.52]] : [[0.31, 0.42], [0.435, 0.545], [0.56, 0.675]]); if (!c.her) two('torso', [0.36, 0.64, 196, 226], 0.0045, A2, { cols: 4, rows: 5, cut: [0.3, 0.2], long: 0.3 }); // belly and flanks
      // the back: one plate a shoulder blade, one down the spine, one across the loins
      two('taut', [0.67, 1.12, 32, 74], t, A1, { cols: 6, rows: 10, cut: [0.5, 0.42], long: [0.45, 0.3], pin: 1 }); for (let i = 0; i < 7; i++) c.hard('taut', 0.45 + i * 0.096, 0.538 + i * 0.096, 78 - i, 102 + i, 0.0055, i > 3 ? R : A2, { cols: 5, rows: 3, cut: [0.2, 0.1], long: 0.35, ridge: 0.0015 }); two('taut', [0.45, 0.65, 40, 75], 0.0045, A2, { cols: 5, rows: 4, cut: [0.1, 0.32], long: [0.3, 0.5], pin: 1 }); sewn('taut', [0.3, 0.435, 50, 130], 0.0048, A1, { cols: 9, rows: 3, cut: [0.12, 0.05], long: 0.4 });
      c.both('taut', 0.86, 0.94, 40, 71, 0.0014, R, { cols: 4, rows: 3, cut: 0.08, lie: 0.006 });
      const B = c.belt(0.046, 0.004, G); c.hang(B, 'front', bevel(0.052, 0.04, 0.008, 0.004), A2, 0.008); for (const x of [1, -1]) for (const z of [0.75, 0.1, -0.7]) c.hang(B, [x, 0, z], bevel(0.046, 0.056, 0.017, 0.005), A2, 0.012);
      for (const [s, m] of SIDES) {
        c.pad(m, -1.0, 1.0, 0.74, 1.42, 0.0045, A2, { cols: 10, rows: 4, cut: [0.05, 0.3], long: 0.4 }); c.bind(m, [-1.12, 1.12, -0.04, 0.96], 0.0075, HEM, { cut: [0.34, 0.16], long: [0.4, 0.3], n: 7 }); c.pad(m, -1.12, 1.12, -0.04, 0.96, t, R, { cols: 11, rows: 7, cut: [0.34, 0.16], long: [0.4, 0.3], lie: c.her ? 0.0015 : 0.0035, ridge: 0.002 }); c.pad(m, -0.34, 0.34, 0.3, 0.66, 0.0014, G, { cols: 4, rows: 3, cut: 0.15, lie: c.her ? 0.0085 : 0.0105 });
        sewn(`upperarm_${s}`, [0.5, 0.84, -62, 62], 0.0045, A1, { cols: 7, rows: 4, cut: 0.22, long: 0.3 }); sewn(`lowerarm_${s}`, [-0.13, 0.12, -44, 44], 0.0045, A2, { cols: 6, rows: 4, cut: [0.4, 0.2], long: 0.35, crown: 0.004 }); sewn(`lowerarm_${s}`, [0.15, 0.7, -104, 104], 0.0048, A1, { cols: 11, rows: 5, cut: [0.14, 0.04], long: 0.22, ridge: 0.002 }); c.tie(`lowerarm_${s}`, 0.6, 0.018, 0.003, G, 0.005);
        sewn(`thigh_${s}`, [0.06, 0.66, 40, 124], t, A1, { cols: 8, rows: 8, cut: [0.34, 0.2], long: [0.34, 0.2], stay: true, ridge: 0.002 }); sewn(`thigh_${s}`, [0.1, 0.36, -26, 34], 0.005, A2, { cols: 5, rows: 5, cut: [0.3, 0.1], long: 0.35, stay: true });
        sewn(`calf_${s}`, [-0.13, 0.2, 36, 144], 0.005, A2, { cols: 9, rows: 6, cut: [0.4, 0.45], long: [0.3, 0.4], crown: 0.005 }); sewn(`calf_${s}`, [0.23, 0.43, 36, 144], 0.0048, A1, { cols: 8, rows: 3, cut: [0.05, 0.12], long: 0.3 });
      }
    },
    plate: { f: fin(0x5b5e4e, 0.62, 0.15, 0.2), g: fin(0x1d1d1a, 0.8), way: 'carrier', chest: 0.0106 },
  },

  robe: {
    pad: 0.008, name: 'LONG WALKER', sleeve: 1.05, price: 380, towns: ['lastlight', 'kampong', 'mothercap', 'noon'], text: 'A light robe of tent canvas, in which its first owner crossed the salt on foot. Your armour mends faster under it.', fly: 1, tails: ['robe'], deep: 0.006,
    loose: { upperarm: 0.0015, lowerarm: 0.0015, thigh: 0.0015 }, folds: 0, tint: (b) => (b === 'thigh' || b === 'calf' || b === 'pelvis' ? [0, 1, 0] : null), fits: { back: ['spine', 'bottles', 'spanner', 'hump'] }, stands: (a) => 0.012 * ss(0.3, 1.3, a),
    look: (C) => ({ base: mix(0x6a5a40, C.rider, 0.25), dark: mix(0x4a3e2c, C.rider, 0.25), acc: mix(0x6a5a40, C.rider, 0.25), legs: 0x4a4134, stuff: [0.94, 0, 0.75], mask: [0, 0.5, 0], patch: 0.1 }), boot: 0x3a281a, trim: 0x6a5a40,
    build: (c, C) => {
      const q = mix(0x86744f, C.rider, 0.25), F = { ...mottled(fin(q, 0.95), 0.25, 26) }, D = mottled(fin(mix(q, 0x2a2116, 0.32), 0.95), 0.2, 26), S = mottled(fin(dirt(mix(C.body, 0x6a5a40, 0.3), 0.22), 0.94), 0.25, 24), t = 0.0026; // S: the one good piece of cloth on it
      // wound about the body: one side over the other in front, and pulled in at the waist
      c.hard('snug', 0.33, 1.15, 222, c.her ? 344 : 336, t, S, { cols: 16, rows: 18, cut: [0, 0.74], long: [0.05, 0.86], pin: 1, lie: 0.0018 }); c.hard('snug', 0.33, 1.15, c.her ? 196 : 204, 318, t, F, { cols: 16, rows: 18, cut: [0, 0.74], long: [0.05, 0.86], pin: 0, lie: 0.004 });
      const hood = c.her ? 0.0032 : 0; // a narrow back is rounder, and the cloth under it comes up between its corners
      c.hard('taut', 0.3, 1.14, c.her ? 26 : 34, c.her ? 154 : 146, t, F, { cols: 14, rows: 12, cut: [0.1, 0.3], long: [0.4, 0.3], fine: c.her, lie: c.her ? 0 : 0.0012 }); c.hard('taut', 0.7, 1.2, 46, 134, 0.003, S, { cols: 12, rows: 9, cut: [0.92, 0.12], long: [0.72, 0.12], lie: (c.her ? 0.0026 : 0.0034) + hood, crown: 0.002, fine: c.her }); // the hood hangs flat behind
      c.line('taut', [[1.12, 63, 0.006 + hood], [1.02, 74, 0.0075 + hood], [0.84, 88, 0.0075 + hood]], 0.0022, S, 14); c.line('taut', [[1.12, 117, 0.006 + hood], [1.02, 106, 0.0075 + hood], [0.84, 92, 0.0075 + hood]], 0.0022, S, 14); // and creases as it does
      for (let i = 0; i < 5; i++) c.on(i < 2 ? 'taut' : 'snug', 0.2 + i * 0.056, 0.275 + i * 0.056, 0, 360, [0.0062, 0.0078, 0.0104, 0.0115, 0.0104][i], i % 2 ? D : F, { cols: 30, rows: 1, round: true, rim: 0.0028, hem: (u) => 0.012 * Math.sin(u * 2 * PI * (1 + (i % 2)) + i * 1.9) });
      const B = c.belt(0.05, 0.003, D, 0.012, 0.0088); for (const [r, g] of [[0.004, 0.0116], [0.02, 0.0116]]) c.belt(0.0105, 0.0065, ROPE, r, g); c.hang(B, 'front', bevel(0.034, 0.036, 0.013, 0.006), ROPE, 0.014);
      for (const [s, m] of SIDES) {
        c.pad(m, -1.12, 1.12, 0.0, m > 0 ? 1.25 : 0.8, 0.0026, m > 0 ? D : F, { cols: 11, rows: 7, cut: [0.3, 0.12], long: [0.35, 0.2] });
        for (let i = 0; i < 6; i++) c.on(`lowerarm_${s}`, 0.1 + i * 0.095, 0.21 + i * 0.095, 0, 360, (c.her ? 0.0024 : 0.0036) + (i % 2) * 0.0011, i % 3 === 1 ? D : F, { cols: 16, rows: 1, round: true, rim: 0.0022, hem: (u) => 0.026 * Math.sin(u * 2 * PI + i * 1.5) });
        for (let i = 0; i < 4; i++) c.on(`calf_${s}`, 0.08 + i * 0.075, 0.17 + i * 0.075, 0, 360, 0.0026 + (i % 2) * 0.0011, i % 2 ? D : F, { cols: 18, rows: 1, round: true, rim: 0.0022, hem: (u) => 0.02 * Math.sin(u * 2 * PI + i * 1.7) });
      }
      c.on('taut', 0.03, 0.24, 36, 144, 0.0034, F, { cols: 16, rows: 6, rim: 0.003, hem: (u) => -0.05 * Math.sin(u * PI) }); // laid over the seat; the tail comes out from under it, sitting or standing
      c.fly({ part: 'hips', at: [0, 0.055, -0.063], dir: [0, -0.42, -0.9], len: 0.6, soft: 24, most: 1.3, droop: 0.75, w: 6, clear: null, floor: -0.42 }, (G) => { for (const s of [1, -1]) G.add(sheet((u, v) => { const x = s * (0.014 * v + u * (0.09 + ss(0, 0.5, v) * 0.012 + v * 0.08)), L = 0.6 * (0.88 + 0.12 * h1(Math.floor(u * 7), s + 5)), side = Math.max(0, u - 0.4) / 0.6, d = v * L, y = 0.085 - d * 0.42 - side * side * 0.03 + (0.016 * Math.sin(v * 7.5 + u * 3 + s) + 0.009 * Math.sin(u * 15 + s)) * ss(0.12, 0.7, v), z = -0.056 - 0.01 * ss(0, 0.2, v) - d * 0.9 + side * side * 0.07 * (1 - v * 0.4) + 0.006 * Math.sin(u * 14 + v * 4) * ss(0, 0.3, v); return [x, y, z]; }, 10, 9), F); });
    },
    plate: { f: fin(0x5d5a50, 0.55, 0.75, 0.7), g: ROPE, way: 'tied', chest: 0.0108, on: 0.0104, yoke: 0.0104 },
  },

  rags: {
    pad: 0.01, name: 'PIT RAGS', sleeve: 1.03, price: 260, towns: ['gullport', 'gorge', 'neon'], text: 'Pieces of tyre, wire and fur sewn together. They are light, so you lean faster.', deep: 0.005,
    loose: { thigh: 0.0015, calf: 0.001 }, folds: 0, tint: (b) => (b === 'upperarm' || b === 'lowerarm' ? [1, 0, 0] : ['thigh', 'calf', 'pelvis'].includes(b) ? [0, 1, 0] : /spine|clav|neck/.test(b) ? [0, 0, 1] : null), // an old undershirt, up to the neck
    look: (C) => ({ base: 0x3b3227, dark: 0x1f1a15, acc: 0x3b3227, shirt: 0x5a4d3c, legs: mix(0x4b3f30, C.rider, 0.35), stuff: [0.86, 0, 0.95], mask: [0, 0.5, 0], patch: 0.4 }), boot: 0x2b2018, trim: 0x4b3a28, fits: { shoulders: ['spikes', 'pelt', 'ruff'] },
    build: (c, C) => {
      const q = mix(0x4b3a28, C.rider, 0.35), F = mottled(fin(q, 0.8), 0.4, 35), D = fin(0x211a14, 0.85), PAINT = { ...fin(dirt(C.body, 0.18), 0.7), c: (x, y, z) => mix(dirt(C.body, 0.18), q, h1(Math.round(x * 90), Math.round((y + z) * 60)) > 0.72 ? 0.7 : 0.05) };
      const torn = (n, k, s) => (u, v) => (v < 0.35 ? k * (h1(Math.floor(u * n), s) - 0.35) * (1 - v / 0.35) : 0);
      // what is left of a leather vest, as tight as the skin under it
      const hang = (n, k, sd, dip) => (u, v) => torn(n, k, sd)(u, v) - dip * Math.max(0, 1 - Math.abs(u * 2 - 1) * 2.1) * ss(0.7, 1, v);
      c.hard('taut', 0.46, 1.19, 26, 154, 0.0036, F, { cols: 22, rows: 14, cut: [0, 0.32], long: [0.05, 0.4], hem: hang(21, 0.13, 3, 0.06) }); c.hard('snug', 0.42, 1.19, 210, 330, 0.0036, F, { cols: 22, rows: 15, cut: [0, 0.36], long: [0.05, 0.42], hem: hang(19, 0.1, 8, 0.12), lie: 0.0012 });
      c.hard('taut', 0.83, 0.93, 40, 140, 0.0006, PAINT, { cols: 14, rows: 3, cut: 0, lie: 0.0056 }); c.hard('taut', 0.97, 1.05, 48, 132, 0.0006, PAINT, { cols: 12, rows: 2, cut: 0, lie: 0.0056 }); // a colour, by hand
      for (const a of [0, 180]) for (let i = 0; i < 4; i++) { const w = a ? 1 : -1; c.line('torso', [-36, -30, -20, -10, 0, 10, 20, 30, 36].map((d) => [0.47 + i * 0.075 - 0.02 * (d / 36) ** 2, a + w * d, Math.abs(d) > 28 ? 0.0058 : 0.0022]), 0.002, ROPE, 16); } // held together at the sides
      if (!c.her) { const cloth = ['taut', 0.4, 1.2, 20, 160]; c.sash(1, 0.034, 0.0034, STRAP, { gap: 0.0154, cloth: [...cloth, 0.0068] }); c.sash(-1, 0.03, 0.0034, STRAP, { gap: 0.019, cloth: [...cloth, 0.0104] }); }
      const B = c.belt(0.044, 0.0045, STRAP); c.hang(B, 'front', turn([[0.015, -0.002], [0.017, 0.003], [0.024, 0.003], [0.026, -0.002]], 16, 'z'), STEEL, 0.008); for (const r of [-0.007, 0.007]) c.belt(0.0036, 0.0055, IRON, r, 0.0045); // wire
      // a slice of tyre on the gun side
      const h = c.her ? 0.0055 : 0.008; c.pad(-1, -1.2, 1.2, -0.05, 1.3, h, RUBBER, { cols: 12, rows: 9, cut: [0.3, 0.2], long: [0.3, 0.25] }); for (let j = 0; j < 4; j++) for (const [x, k] of [[-0.98, 0], [-0.32, 1], [0.34, 0]]) c.pad(-1, x, x + 0.62, 0.1 + j * 0.27 + k * 0.04, 0.29 + j * 0.27 + k * 0.04, 0.0036, RUBBER, { cols: 3, rows: 1, cut: 0, lie: h + 0.0003 });
      for (let r = 3; r >= 0; r--) for (let i = 0; i < 7; i++) { const a = -1.22 + (i + (r % 2) * 0.5) * 0.33, b = -0.02 + r * 0.27; c.pad(1, a, a + 0.42, b, b + 0.42 + 0.1 * h1(i, r), 0.0026, fin([0x5a4a36, 0x3a2f24, 0x4a3b2b][Math.floor(h1(i + r * 9, 4) * 3)], 0.97), { cols: 2, rows: 3, cut: [0, 0.94], long: [0.1, 0.72], lie: 0.0012 * (3 - r), crown: 0.002 }); } // and somebody's dog
      for (const [s, m] of SIDES) {
        for (let i = 0; i < (m > 0 ? 6 : 4); i++) c.on(`lowerarm_${s}`, 0.12 + i * 0.095, 0.23 + i * 0.095, 0, 360, (c.her ? 0.0026 : 0.0042) + (i % 2) * 0.001, fin(i % 3 ? 0x5d5140 : 0x40362a, 0.96), { cols: 15, rows: 1, round: true, rim: 0.0024, hem: (u) => 0.03 * Math.sin(u * 2 * PI + i * 1.3) });
        c.tie(`upperarm_${s}`, 0.52, 0.026, 0.003, m > 0 ? STRAP : PAINT); c.hard(`calf_${s}`, -0.13, 0.22, 36, 144, 0.0065, RUBBER, { cols: 8, rows: 6, cut: [0.35, 0.4], long: [0.3, 0.35], crown: 0.003 }); for (let j = 0; j < 3; j++) c.hard(`calf_${s}`, -0.06 + j * 0.075, -0.02 + j * 0.075, 50, 130, 0.0026, RUBBER, { cols: 6, rows: 1, cut: 0, lie: 0.0084 }); c.tie(`calf_${s}`, 0.28, 0.024, 0.003, STRAP);
        c.on(`thigh_${s}`, m > 0 ? 0.03 : 0.08, m > 0 ? 0.46 : 0.36, 24, 116, 0.0042, F, { cols: 12, rows: 7, stay: true, rim: 0.0034, hem: (u, v) => (v > 0.6 ? 0.1 * (h1(Math.floor(u * 11), 5 + m) - 0.6) * (v - 0.6) * 2.5 : 0) });
      }
    },
    plate: { f: RUBBER, g: STEEL, way: 'tread', chest: 0.0088, yoke: 0.0062 },
  },

  hazard: {
    pad: 0.006, name: 'YELLOW SKIN', sleeve: 1.03, price: 600, towns: ['verde', 'noon', 'lowwater'], text: 'A sealed suit, made for one afternoon of work near a leak. It adds little armour but more life.', deep: 0.03,
    loose: { spine_01: 0.001, spine_02: 0.001, thigh: 0.001 }, folds: 0, tint: () => null, fits: { shoulders: ['tyre', 'pelt', 'ruff'], back: ['bottles', 'cape', 'spanner'] }, stands: (a) => 0.012 * ss(0.3, 1.3, a),
    look: (C) => ({ base: mix(0x94762c, C.rider, 0.12), dark: 0x5c4a20, acc: mix(0x94762c, C.rider, 0.12), stuff: [0.36, 0, 0.7], mask: [0, 0.6, 0], patch: 0.06 }), boot: 0x23291f, trim: 0x23291f,
    build: (c, C) => {
      const q = mix(0x94762c, C.rider, 0.12), F = fin(mix(q, 0x3a2f18, 0.2), 0.42), K = fin(0x2a2b27, 0.55, 0.1, 0.2), T = TAPE, R = fin(dirt(C.body, 0.12), 0.5), sh = fin(0x55594a, 0.55, 0.3, 0.45);
      c.hard(c.her ? 'near' : 'snug', 0.24, c.her ? 1.14 : 1.21, 262.5, 277.5, 0.0032, F, { cols: 4, rows: 16, cut: 0 }); for (const s of c.her ? [0.3, 0.42] : [0.34, 0.48, 0.62, 0.76, 0.9, 1.04]) c.studs(c.her ? 'near' : 'snug', [[s, 270]], 0.0062, IRON, 0.0036); // storm flap
      const B = c.belt(0.044, 0.0045, K); c.hang(B, 'front', bevel(0.05, 0.048, 0.008, 0.004), STEEL, 0.008);
      // the filter: flat on the small of the back, with one hose under the arm to a valve in front
      const drum = turn([[0.001, -0.062], [0.024, -0.062], [0.028, -0.056], [0.028, 0.056], [0.024, 0.062], [0.001, 0.062]], 14, 'z').scale(1, 0.62, 1), ring = turn([[0.0285, -0.004], [0.0305, 0], [0.0285, 0.004]], 14, 'z').scale(1, 0.62, 1);
      c.rig('taut', 0.72, 90, 0.004, [[rbox(0.12, 0.024, 0.15, 0.008).translate(0, 0.008, 0), sh], [chipBox(0.07, 0.003, 0.02).translate(0, 0.0205, 0.045), K], [chipBox(0.07, 0.003, 0.006).translate(0, 0.0205, 0.014), K], [chipBox(0.07, 0.003, 0.006).translate(0, 0.0205, 0), K], ...[1, -1].flatMap((x) => [[drum.clone().translate(x * 0.088, 0.008, 0), fin(x > 0 ? 0x6b6a5c : 0x5f4a3a, 0.5, 0.4, 0.55)], ...[-0.036, 0.036].map((z) => [ring.clone().translate(x * 0.088, 0.008, z), IRON])])]);
      c.line('taut', [[0.63, 58, 0.012], [0.57, 38, 0.0125], [0.54, 15, 0.0115], [0.51, -8, 0.0115], [0.47, -30, 0.0115], [0.435, -48, 0.0095]], 0.0092, K, 40); c.rig('taut', 0.425, 310, 0.003, [[turn([[0.019, -0.003], [0.019, 0.007], [0.014, 0.011], [0.001, 0.0115]], 12, 'y'), IRON]]);
      c.both('taut', 0.84, 0.995, 60, 69, 0.003, K, { cols: 2, rows: 5, cut: 0 }); // what it hangs by
      c.hard('taut', 0.99, 1.075, 34, 146, 0.0008, R, { cols: 16, rows: 2, cut: 0, lie: 0.0014 });
      for (const [s, m] of SIDES) {
        for (const [t, w] of [[0.6, 0.07], [0.68, 0.05]]) c.on(`lowerarm_${s}`, t, t + w, 0, 360, 0.0026 + (t > 0.65 ? 0.001 : 0), T, { cols: 16, rows: 1, round: true, rim: 0.0022 }); for (const t of [0.29, 0.34]) c.on(`calf_${s}`, t, t + 0.06, 0, 360, 0.0026 + (t > 0.31 ? 0.001 : 0), T, { cols: 18, rows: 1, round: true, rim: 0.0022 });
        c.tie(`upperarm_${s}`, 0.5, 0.034, 0.0022, R, 0.0024);
        c.hard(`calf_${s}`, -0.13, 0.22, 36, 144, 0.0045, K, { cols: 8, rows: 6, cut: [0.35, 0.45], long: [0.3, 0.4], crown: 0.004 }); c.hard(`lowerarm_${s}`, -0.12, 0.16, -46, 46, 0.004, K, { cols: 6, rows: 5, cut: [0.4, 0.45], long: 0.35, crown: 0.003 });
        c.pad(m, -0.8, 0.8, 0.05, 0.9, 0.003, F, { cols: 8, rows: 6, cut: 0.3, long: 0.35 });
      }
      c.hard('thigh_l', 0.16, 0.3, 40, 92, 0.0012, T, { cols: 8, rows: 4, cut: 0, stay: true, lie: 0.0012 }); c.hard('thigh_l', 0.12, 0.34, 58, 74, 0.0012, T, { cols: 3, rows: 6, cut: 0, stay: true, lie: 0.0026 }); // mended
    },
    plate: { f: fin(0x33342f, 0.72, 0.25, 0.15), g: IRON, way: 'lead', pack: true, on: 0.0034, chest: 0.0036 },
  },

  power: {
    pad: 0.014, name: 'THE LAST SHIFT', sleeve: 1.1, price: 1900, towns: ['gantry'], text: 'A powered suit that was built to lift engines. It is the strongest suit, and the heaviest.', deep: 0.036,
    loose: {}, folds: 0, tint: () => null, fits: { shoulders: false, neck: ['chain'], back: ['spanner', 'cape', 'spine'] }, stands: (a) => 0.022 * ss(0.5, 1.5, a),
    look: () => ({ base: 0x1d1c1a, dark: 0x121110, acc: 0x26241f, stuff: [0.8, 0, 1], mask: [0.3, 1, 0], patch: 0 }), boot: 0x2c2b28, trim: 0x55534a, heavy: true,
    build: (c, C) => {
      const q = mix(0x5e5a4c, dirt(C.rider, 0.25), 0.42), A1 = fin(q, 0.45, 0.65, 0.6), A2 = fin(mix(q, 0x14120f, 0.42), 0.52, 0.62, 0.6), G = fin(0x181715, 0.85, 0.2, 0.2), H = fin(0x8f8c82, 0.3, 0.9, 0.25), R = fin(dirt(mix(C.body, 0x5e5a4c, 0.12), 0.14), 0.45, 0.35, 0.75), t = c.her ? 0.0065 : 0.0085;
      // machined slabs, flat, with corners: a breastplate, a plated belly, a back like a door
      if (c.her) c.hard('snug', 0.585, 1.05, 206, 334, t, { ...A1, r: A1.r + 0.05, rust: 0 }, { cols: 20, rows: 14, cut: [0.3, 0.16], long: [0.2, 0.12] }); else { c.hard('taut', 0.67, 1.13, 205, 335, t, A1, { cols: 16, rows: 11, cut: [0.3, 0.36], long: [0.26, 0.3], ridge: 0.005 }); c.both('taut', 0.8, 0.86, 222, 254, 0.0016, G, { cols: 4, rows: 2, cut: 0.1, lie: 0.0112 }); }
      const n = c.her ? 2 : 3; for (let i = 0; i < n; i++) c.hard('taut', (c.her ? 0.3 : 0.315) + i * 0.118, (c.her ? 0.4 : 0.425) + i * 0.118, 220 - i * 4, 320 + i * 4, c.her ? 0.005 : 0.0068, i % 2 ? A1 : A2, { cols: 10, rows: 3, cut: [0.14, 0.06], long: 0.35, ridge: 0.002 });
      for (const a of [0, 180]) for (let i = 0; i < (c.her ? 3 : 5); i++) c.on('torso', (c.her ? 0.32 : 0.36) + i * 0.066, (c.her ? 0.355 : 0.395) + i * 0.066, a - 34, a + 34, c.her ? 0.0018 : 0.004, G, { cols: 8, rows: c.her ? 2 : 1, rim: c.her ? 0.0018 : 0.004 }); // bellows
      c.hard('taut', 0.62, 1.15, c.her ? 28 : 34, c.her ? 152 : 146, t, A1, { cols: 16, rows: 12, cut: [0.4, 0.36], long: [0.34, 0.26] }); c.hard('taut', 0.31, 0.6, 46, 134, 0.0068, A2, { cols: 10, rows: 6, cut: [0.12, 0.3], long: [0.2, 0.35] }); c.both('taut', 0.94, 1.03, 36, 62, 0.0014, R, { cols: 4, rows: 3, cut: 0, lie: t + 0.0004 });
      // the cell on its back, and what cools it
      c.rig('taut', 0.81, 90, t, [[rbox(0.105, 0.03, 0.17, 0.009).translate(0, 0.012, 0), A2], ...[0, 1, 2, 3].map((i) => [chipBox(0.066, 0.004, 0.007).translate(0, 0.0272, -0.052 + i * 0.016), G]), [chipBox(0.03, 0.003, 0.007).translate(0, 0.0275, 0.05), fin(0xd98a2b, 0.4, 0, 0, 1.5)], ...[1, -1].flatMap((x) => [[turn([[0.001, -0.075], [0.0125, -0.073], [0.015, -0.066], [0.015, 0.066], [0.0125, 0.073], [0.001, 0.075]], 10, 'z').translate(x * 0.069, 0.012, 0), A1], [chipBox(0.03, 0.01, 0.012).translate(x * 0.056, 0.012, 0.035), G], [chipBox(0.03, 0.01, 0.012).translate(x * 0.056, 0.012, -0.035), G]])]);
      const B = c.belt(0.058, 0.0075, A2); c.hang(B, 'front', bevel(0.066, 0.058, 0.01, 0.004), A1, 0.012); for (const x of [1, -1]) c.hang(B, [x, 0, 0.35], bevel(0.05, 0.05, 0.008, 0.003), A1, 0.012);
      // Nothing on it hangs from the cloth: flat steel runs from each plate to the next, with a line of the shift's colour down it, gripped and bolted at both ends
      const LINE = mix(R.c, 0x5a2a1c, 0.3), BAR = { ...fin(0x67645a, 0.46, 0.8, 0.5), on: (e, u) => (e === 2 ? mix(LINE, 0x67645a, 0.8 * ss(0.62, 0.9, h1(Math.round(u * 97), 3))) : e ? 0x8f8b80 : mix(0x67645a, 0x3a362f, 0.5 * h1(Math.round(u * 97), 5))) }, GRIP = fin(0x2e2c28, 0.55, 0.75, 0.5), NUT = fin(0x9a968b, 0.4, 0.9, 0.3), fs = [BAR, GRIP, NUT], bar = (list, o, w = 0.021) => c.brace(list, w, 0.003, fs, { stripe: 0.34, seg: 3, clear: 0.0035, ...o }), T = (s, a, h) => ['taut', s, a, h];
      for (const x of [0, 1]) { const a = (y) => (x ? 180 - y : y), m = x ? 1 : -1;
        if (c.her) bar([['snug', 0.592, a(244), -0.001], T(0.53, a(243), 0.0062), T(0.4, a(243), 0.0064), T(0.285, a(243), 0.0095)], { ends: 2 }); else { bar([T(0.735, a(247), 0.0115), T(0.665, a(247), 0.0095), T(0.52, a(247), 0.0088), T(0.4, a(247), 0.0088), T(0.295, a(247), 0.0115)]); }
        bar([T(0.67, a(64), t + 0.001), T(0.6, a(64), 0.0085), T(0.45, a(65), 0.0082), T(0.295, a(66), 0.0105)]);
        bar(c.her ? [['snug', 0.955, a(227), t + 0.0012], ['snug', 0.99, a(217), t + 0.0008], [m, 1.12, 0.42, t + 0.003]] : [T(1.05, a(227), t + 0.0042), [m, 1.12, 0.38, t + 0.0068]], { seg: c.her ? 4 : 9, ...(c.her ? { grip: [0.016, 0.006, 0.005] } : {}) }); bar([T(1.05, a(52), t + 0.0025), T(1.05, a(40), t + 0.002), [-m, -1.6, 0.34, 0.004], [-m, -1.12, 0.42, t + (c.her ? 0.003 : 0.0065)]]);
        if (!c.her) bar([T(0.8, a(211), t + 0.0005), T(0.79, a(196), 0.0052), T(0.78, a(180), 0.003), T(0.78, a(163), 0.0052), T(0.79, a(146), t + 0.0005)]); }
      for (const [s, m] of SIDES) {
        const U = `upperarm_${s}`, W = `lowerarm_${s}`, Q = `thigh_${s}`, K = `calf_${s}`;
        for (const a of [-36, 36]) bar([[m, a / 60, 1.48, 0.0068], [U, 0.56, a, 0.0068]], { grip: [0.017, 0.006, 0.0058], seg: 6, clear: 0.0045 }, 0.017);
        bar([[U, 0.79, 84, 0.0068], [U, 0.95, 86, 0.004], [W, 0.2, 114, 0.0084]], { grip: [0.017, 0.006, 0.0058] }, 0.017);
        bar([[Q, 0.62, m > 0 ? 26 : 38, 0.0088], [Q, 0.8, 16, 0.006], [K, 0.0, 6, 0.0075]], { ends: 1, stay: [Q, K] }, 0.024); bar([[K, 0.0, 6, 0.0075], [K, 0.12, 8, 0.006], [K, 0.27, 10, 0.0076]], { ends: 2, stay: [Q, K] }, 0.024); c.at(K, 0.0, 6, 0.009, turn([[0.022, -0.006], [0.022, 0.0035], [0.0185, 0.006], [0.0085, 0.006], [0.0075, 0.0095], [0.001, 0.01]], 14, 'y'), fin(0x6b675d, 0.42, 0.85, 0.5));
        for (const a of [58, 122]) bar([[K, 0.13, a, 0.0078], [K, 0.21, a, 0.006], [K, 0.275, a, 0.0072]], { grip: [0.015, 0.006, 0.0058] }, 0.017);
      }
      for (const [s, m] of SIDES) {
        // shoulders you could stand on
        c.pad(m, -1.12, 1.12, 0.92, 1.62, 0.0062, A2, { cols: 11, rows: 5, cut: [0.05, 0.28], long: [0.2, 0.4] }); c.pad(m, -1.28, 1.28, -0.12, 1.08, t, A1, { cols: 14, rows: 9, cut: [0.32, 0.12], long: [0.34, 0.2], lie: c.her ? 0.002 : 0.005, ridge: c.her ? 0.002 : 0.004 }); c.pad(m, -1.2, 1.2, 0.8, 0.95, 0.0014, R, { cols: 10, rows: 1, cut: 0, lie: t + (c.her ? 0.0048 : 0.0082) });
        c.hard(`upperarm_${s}`, 0.5, 0.85, -140, 140, 0.0062, A2, { cols: 14, rows: 4, cut: 0.08, long: 0.25 }); c.hard(`lowerarm_${s}`, -0.14, 0.13, -50, 50, 0.0066, A2, { cols: 7, rows: 5, cut: [0.4, 0.25], long: 0.35, crown: 0.005 }); c.hard(`lowerarm_${s}`, 0.15, 0.71, -146, 146, 0.0078, A1, { cols: 16, rows: 6, cut: [0.08, 0.02], long: 0.16, ridge: 0.003 }); c.hard(`lowerarm_${s}`, 0.52, 0.58, -140, 140, 0.0014, R, { cols: 14, rows: 1, cut: 0, lie: 0.0098 });
        c.hard(`thigh_${s}`, 0.05, 0.7, m > 0 ? -46 : 20, 118, 0.0075, A1, { cols: 12, rows: 9, cut: [0.26, 0.16], long: [0.3, 0.16], stay: true, ridge: 0.003 }); c.hard(`calf_${s}`, -0.14, 0.2, 32, 148, 0.0075, A2, { cols: 9, rows: 7, cut: [0.4, 0.42], long: [0.3, 0.35], crown: 0.006 }); c.hard(`calf_${s}`, 0.225, 0.44, -168, 168, 0.007, A1, { cols: 18, rows: 3, cut: 0.05, long: 0.3 });
      }
    },
    plate: { f: fin(0x6f6b5c, 0.46, 0.7, 0.55), g: fin(0x8f8c82, 0.35, 0.9, 0.3), way: 'slab', pack: true, on: 0.0115, chest: 0.0125 },
  },
  ...OWNED, // two that nobody sells
  ...GROWN, // chitin, bionic, polymer, mycelium, and a hide that heals
};
// everything a suit's `build` calls c.*; b: the bench of wear.js, F: the limbs' own frames
export function workbench(b, { kit, D, fit, limbs, her = false }) {
  const J = D.J, up = J.neck_01.clone().sub(J.spine_03).normalize(), front = V(0, -1, 0.6).addScaledVector(up, -V(0, -1, 0.6).dot(up)).normalize(), TORSO = ['spine_03', 'spine_02', 'spine_01', 'pelvis', 'clavicle_l', 'clavicle_r', 'neck_01'];
  // cut(fit) => [{ g, si, sw }, …] a piece of a suit, cut on the very body that wears it. On the riders it is cut a second time when they get off, on the body that stands there (physique.js)
  const own = !!fit.D.town, put = (fs, cut, grown = false) => cut(fit).forEach((p, i) => { const K = new Mold(); K.add(p.g, dyed(fs[i], p.uv)); kit.push(K.parts[0], p.si, p.sw); if (own) K.parts[0].userData = { ...K.parts[0].userData, cut: true, grown, again: (S) => { S.done ||= new Map(); if (!S.done.has(cut)) S.done.set(cut, cut(S.fit)); const q = S.done.get(cut)[i]; return { pos: q.g.attributes.position.array, si: q.si, sw: q.sw }; } }; }), w = {}; // (a clone of a geometry shares its userData, so it gets its own)
  const dyed = (f, uv) => (f.on && uv ? { ...f, c: (x, y, z, i) => f.on(...uv[i]) } : f); // f.on(u, v): the colour of a plate, by where on it
  // a shoulder as its joint sees it: up along the back, out of the chest, whichever way they hold themselves
  const shoulder = (F, m) => { const Q = F.D.J, y = Q.neck_01.clone().sub(Q.spine_03).setX(0).normalize(), z = V(0, -y.z, y.y); return new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z).setPosition(Q[m > 0 ? 'upperarm_l' : 'upperarm_r']); };
  const follow = (F, n, id, home = -1) => { const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { const q = id(i); si[i * 4 + c] = home < 0 ? F.SI[q * 4 + c] : home; sw[i * 4 + c] = F.SW[q * 4 + c]; } return { si, sw }; };
  const seat = (F, part, s, a, off) => { const q = F.spot(part, s, a, off, w), y = q.d.clone(), z = q.n.clone().addScaledVector(y, -q.n.dot(y)).normalize(); return [new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z).setPosition(q.p), q.id]; }, home = (F, part) => F.D.bi[part] ?? -1;
  const crease = (s) => 0.0034 * ss(0.3, 0.12, s);
  const laid = ([part, s0, s1, a0, a1, off], t) => (q, F = fit) => { const n = q.L.pts.length, C = q.pos.length / 3 / n, p = V(), up = q.L.pts.map((_, i) => { let k = 0; for (let j = 1; j < C - 1; j++) { const h = F.above(part, p.fromArray(q.pos, (i * C + j) * 3)); if (h && h[1] > s0 && h[1] < s1 && h[2] > a0 && h[2] < a1) k = Math.max(k, off + t - h[0]); } return k; }); for (let go = 0; go < 2; go++) { const o = up.slice(); up.forEach((k, i) => { up[i] = Math.max(k, 0.6 * Math.max(o[(i + 1) % n], o[(i + n - 1) % n])); }); } up.forEach((k, i) => { if (!k) return; const d = q.L.out[i]; q.L.pts[i].addScaledVector(d, k); for (let j = 0; j < C; j++) { const v = i * C + j; q.pos[v * 3] += d.x * k; q.pos[v * 3 + 1] += d.y * k; q.pos[v * 3 + 2] += d.z * k; q.high[v] += k; } }); };
  const c = { ...b, her, nape: fit.nape ?? 1.25,
    // stay: it goes with that one bone and no other, so a hard thing on a thigh is not pulled long when the hip opens. The crease
    // of the hip comes up under its top end when that leg stands in front: crease() keeps it clear of that
    on: (part, s0, s1, a0, a1, off, f, o) => put([f], (F) => { const p = F.plate(part, s0, s1, a0, a1, o?.stay && /^thigh/.test(part) ? (u, v) => (typeof off === 'function' ? off(u, v) : off) + crease(s0 + (s1 - s0) * v) : off, o); if (o?.stay) p.si.fill(F.D.bi[part]); return [p]; }, !!o?.grown),
    // armour, t metres thick, on a part or over a shoulder (m: 1 left, -1 right): see shell in fit.js
    hard: (part, s0, s1, a0, a1, t, f, o) => put([f, GAP], (F) => { const p = F.hard(part, s0, s1, a0, a1, t, her && part === 'snug' ? { fine: true, ...o } : o?.stay && /^thigh/.test(part) ? { rise: (v) => crease(s0 + (s1 - s0) * v), ...o } : o); if (o?.stay) p.forEach((x) => x.si.fill(F.D.bi[part])); return p; }),
    pad: (m, a0, a1, b0, b1, t, f, o) => put([f, GAP], (F) => F.cap(m, shoulder(F, m), undefined, a0, a1, b0, b1, t, o)),
    studs: (part, list, r, f, off) => { for (const [s, a] of list) put([f], (F) => { const q = F.spot(part, s, a, off + (/^thigh/.test(part) ? crease(s) : 0), w), id = q.id, g = aim(turn([[r, -0.001], [r * 0.78, r * 0.6], [0.001, r * 0.78]], 7, 'y'), q.p.toArray(), q.d.toArray()); return [{ g, ...follow(F, g.attributes.position.count, () => id) }]; }); },
    // a cord or a strap through points [s, a, off]; flat < 1 presses it onto the body
    line: (part, pts, r, f, seg = 18, flat = 1, stay = false) => put([f], (F) => { const q = pts.map(([s, a, o]) => { const z = F.spot(part, s, a, o, w); return [z.p.toArray(), z.id, z.d.clone()]; }), rad = flat < 1 ? 6 : 5, g = tube(q.map((x) => x[0]), r, seg, rad), P = g.attributes.position; const at = (i) => q[Math.min(q.length - 1, Math.round((Math.floor(i / (rad + 1)) / seg) * (q.length - 1)))];
      if (flat < 1) { const c = V(), p = V(); for (let k = 0; k <= seg; k++) { c.set(0, 0, 0); for (let j = 0; j < rad; j++) c.add(p.fromBufferAttribute(P, k * (rad + 1) + j)); c.divideScalar(rad); const d = at(k * (rad + 1))[2]; for (let j = 0; j <= rad; j++) { const i = k * (rad + 1) + j; p.fromBufferAttribute(P, i).sub(c); p.addScaledVector(d, -p.dot(d) * (1 - flat)).add(c); P.setXYZ(i, p.x, p.y, p.z); } } g.computeVertexNormals(); }
      return [{ g, ...follow(F, P.count, (i) => at(i)[1], stay ? F.D.bi[part] : -1) }]; }),
    at: (part, s, a, off, g0, f) => c.rig(part, s, a, off + (/^thigh/.test(part) ? crease(s) : 0), [[g0, f]]),
    // several hard things that hang together: list of [geometry, finish]. x: to the rider's left on the back, to the right on the chest
    rig: (part, s, a, off, list) => put(list.map((x) => x[1]), (F) => { const [m, id] = seat(F, part, s, a, off); return list.map(([g0]) => { const g = g0.clone().applyMatrix4(m); return { g, ...follow(F, g.attributes.position.count, () => id, home(F, part)) }; }); }),
    // ---- many of a thing at once (fixings.js). A place on the body is a part, or m, 1 or -1, for a shoulder
    // a honeycomb of small plates round the angle a. o: size, grow, on (cells), lie, gap, wild (comb), stay. On a shoulder instead of s0, s1, a: a0, a1, b0, b1
    comb: (on, box, t, f, o = {}) => { let lay = null; const pad = typeof on === 'number'; put([f], (F) => { const at = ground(F, on, { stay: !!o.stay, frame: shoulder }); lay ||= pad ? domed(on, ...box, o) : cells(F, on, ...box, o); return comb(at, lay, t, o.stay && /^thigh/.test(on) ? { lift: crease, ...o } : o); }); },
    // rivets with washers along the edges of a plate that was cut with the same numbers: [the head, the washer]. n: every, inset, sides, r
    nails: (on, box, t, f, g, o = {}, n = {}) => { let lay = null; const pad = typeof on === 'number'; put([{ ...f, on: (k) => (k ? f.c : g.c) }], (F) => { const at = ground(F, on, { stay: !!o.stay, frame: shoulder }), up = o.stay && /^thigh/.test(on) ? crease : () => 0; lay ||= pad ? row(at, [box[0], box[1], box[2], box[3]], false, { ...o, t }, n) : row(at, [box[2], box[3], box[0], box[1]], true, { ...o, t }, n); return rivets((x, y, h) => at(x, y, h + up(x)), lay, n.r || 0.0042, n); }); },
    // the same, one by one: list of [s, a, h]
    rivet: (on, list, f, g, n = {}) => put([{ ...f, on: (k) => (k ? f.c : g.c) }], (F) => rivets(ground(F, on, { stay: !!n.stay, frame: shoulder }), list, n.r || 0.0042, n)),
    // a band over the places in list, [part, s, a, h] or [m, a, b, h] each, and what grips its ends: finishes [the band, the grips, the bolts]. stay: those that go with
    // one bone. skin: a strap, close to the body all the way, with so many places on it between two of the list. clear: at least so far off the body everywhere
    brace: (list, w, t, fs, { stay = null, skin = 0, clear = 0, ...o } = {}) => put(fs, (F) => { const G = new Map(), g = (on) => { if (!G.has(on)) G.set(on, ground(F, on, { frame: shoulder, stay: !!stay?.includes(on), skin: !!skin })); return G.get(on); }; return brace((skin ? finer(list, skin) : list).map(([on, x, y, h]) => g(on)(x, y, h)), w, t, skin ? { seg: 1, ...o } : { ...o, clear: clear && off(F, clear) }); }),
    // a rim beaten over an edge, or a line painted along it: a loop of [s, a, h] and its section [[in, up], …]
    hoop: (on, list, prof, f, o = {}) => put([f], (F) => hoop(ground(F, on, { stay: !!o.stay, frame: shoulder }), list, prof, o)),
    // the cloth a plate is sewn onto, where it comes out from under it: w metres of it all the way round, worn pale and frayed. o: as the plate was cut
    bind: (on, box, w, f, o = {}) => { const pad = typeof on === 'number', L = outline(pad ? box : [box[2], box[3], box[0], box[1]], !pad, o, o.n || 4); put([{ ...f, on: (e, u, i) => mix(f.c, 0x23221a, (e ? 0.05 : 0.6) + 0.5 * h1(i, 31) ** 2) }], (F) => hoop(ground(F, on, { stay: !!o.stay, frame: shoulder }), o.stay && /^thigh/.test(on) ? L.map(([x, y]) => [x, y, crease(x)]) : L, [[-w, 0.0004], [-w * 0.55, 0.0019], [0.002, 0.0019]], { rough: 0.004 })); },
    // and a line painted inside of it, from d0 to d1 metres in
    border: (part, list, d0, d1, f) => { let A, B; put([f], (F) => { A ||= inset(F, part, list, d0); B ||= inset(F, part, list, d1); return between(ground(F, part), A, B); }); },
    // threads that have grown over a part
    threads: (part, s0, s1, f, o = {}) => { let lay = null; put([f], (F) => spun(ground(F, part, { stay: !!o.stay }), (lay ||= threads(F, part, s0, s1, o)), o.round), true); },
    both: (part, s0, s1, a0, a1, t, f, o = {}) => { c.hard(part, s0, s1, a0, a1, t, f, o); c.hard(part, s0, s1, 180 - a1, 180 - a0, t, f, { ...o, pin: 1 - (o.pin ?? 0.5), hem: o.hem && ((u, v) => o.hem(1 - u, v)) }); },
    // round the waist, where the leathers have their belt. rise: so much higher up
    belt: (width, t, f, rise = 0, gap = 0.0012) => { const n = V(0, 0.86, 0.5).normalize(), ok = ['pelvis', 'spine_01', 'spine_02']; return kit.strap(J.spine_01.clone().addScaledVector(n, 0.012 + rise), n, ok, width, t, f, gap, true, [...ok, 'thigh_l', 'thigh_r']); },
    tie: (part, at, width, t, f, gap = 0.0008) => { const [n, sd] = part.split('_'), a = J[part], d = J[`${{ upperarm: 'lowerarm', lowerarm: 'hand', thigh: 'calf', calf: 'foot' }[n]}_${sd}`].clone().sub(a); return kit.strap(a.clone().addScaledVector(d, at), d, [part, ...{ upperarm: [`clavicle_${sd}`, `lowerarm_${sd}`], lowerarm: [`upperarm_${sd}`, `hand_${sd}`], thigh: ['pelvis', `calf_${sd}`], calf: [`thigh_${sd}`] }[n]], width, t, f, gap); },
    // cloth: [part, s0, s1, a0, a1, off] of what it lies on: that spans the hollow of a strong back where the strap alone would dip into it
    // over the shoulder on side m and down to the ribs or the hip on the other. low: how far out and how far above the waist, over: 0 at the neck, 1 on the arm
    sash: (m, width, t, f, { low = [0.135, 0.075], over = 0.5, gap = 0.0012, cloth = null } = {}) => { const q = m > 0 ? 'l' : 'r', top = J[`clavicle_${q}`].clone().lerp(J[`upperarm_${q}`], over), end = J.spine_01.clone().addScaledVector(up, low[1]).setX(-m * low[0]), n = V().crossVectors(top.sub(end), front).normalize(); if (n.dot(up) < 0) n.negate(); kit.lay = cloth && laid(cloth, t); const L = kit.strap(end, n, TORSO, width, t, f, gap, true); kit.lay = null; return L; },
    // a buckle, a pouch: something hard on such a strap, on the side that faces d. x along the strap, y across it, z out
    hang: (L, d, g, f, h = 0.004) => { if (!L) return; const v = d === 'front' ? front : d === 'back' ? front.clone().negate() : V(...d).normalize(); kit.hang(L, v, g, f, h); },
    gorget: (f, high, o) => kit.collar(f, high, o), limb: (n, fn) => kit.on(n, limbs[n], fn), foot: (s, fn) => kit.on(`foot_${s}`, limbs[`foot_${s}`], fn), D };
  return c;
}
// a breastplate: a plate for each side and a seam down the middle. On a man they are flat, as his chest is, on a woman they run smoothly over hers, with nothing on them
const breast = (c, t, f, o = {}) => (c.her ? c.both('snug', 0.585, 1.0, 208, 268.6, t, { ...f, r: f.r + 0.05, rust: 0 }, { cols: 10, rows: 13, cut: [0.42, 0.36], long: [0.34, 0.3], pin: 1, ...o }) : c.both('taut', 0.69, 1.12, 209, 268.5, t, f, { cols: 7, rows: 9, cut: [0.34, 0.32], long: [0.3, 0.34], pin: 1, ...o }));
// two plates a row on the belly. On a woman they end under the bust
const belly = (c, t, f, rows = [[0.37, 0.505], [0.52, 0.66]], o = {}) => rows.forEach(([a, b], i) => { if (!c.her || b < 0.58) c.both('taut', a, b, 232, 268, t, Array.isArray(f) ? f[i % f.length] : f, { cols: 4, rows: 3, cut: 0.18, long: 0.3, pin: 1, ...o }); });
// the racing leathers' own hard parts: what a rider lands on, and a low fairing down the back
export function leathers(c, C, { hump, bare }) {
  const P = fin(0x24262a, 0.42, 0.1, 0.12), A = fin(mix(C.body, 0x2a2420, 0.25), 0.45, 0, 0.2), G = fin(0x6e6a62, 0.5, 0.3, 0.3);
  for (let i = 0; i < 5; i++) { const w = 13 + i * 1.5; c.hard('torso', 0.4 + i * 0.083, 0.476 + i * 0.083, 90 - w, 90 + w, c.her ? 0.0045 : 0.0055, P, { cols: 4, rows: 3, cut: [0.34, 0.12], long: 0.4 }); }
  if (hump) c.hard('torso', 0.79, 1.0, 70, 110, c.her ? 0.0045 : 0.006, P, { cols: 10, rows: 6, crown: c.her ? 0.0035 : 0.012, cut: [0.45, 0.4], long: [0.35, 0.3] });
  for (const [s, m] of SIDES) {
    if (bare) { c.pad(m, -1.0, 1.0, 0.06, 1.1, 0.005, A, { cols: 10, rows: 7, cut: [0.3, 0.42], long: [0.25, 0.4], lie: 0.002 }); c.pad(m, -0.42, 0.42, 0.4, 0.9, 0.003, G, { cols: 5, rows: 3, cut: [0.2, 0.45], long: 0.4, lie: 0.0072 }); }
    c.hard(`lowerarm_${s}`, -0.13, 0.27, -42, 42, 0.005, P, { cols: 6, rows: 6, crown: 0.004, cut: [0.4, 0.55], long: [0.25, 0.5] }); c.hard(`lowerarm_${s}`, -0.02, 0.13, -17, 17, 0.003, G, { cols: 3, rows: 3, cut: 0.35, lie: 0.0085 });
    c.hard(`calf_${s}`, -0.13, 0.22, 42, 138, 0.0055, P, { cols: 8, rows: 7, crown: 0.005, cut: [0.4, 0.5], long: [0.25, 0.45] }); c.hard(`calf_${s}`, -0.02, 0.2, -14, 26, 0.013, G, { cols: 4, rows: 3, cut: 0.3 });
  }
}
export const suitOf = (look) => (look?.suit && look.suit !== 'race' && SUITS[look.suit]) || null;

// ---- more plate, on this suit's own terms ------------------------------------------------
// Bought later than the suit, cut to the same body and laid on top of it: lames over the shoulders, then a plate on each
// shoulder blade and on the chest, then fins down the spine, a yoke and a gorget. A tier can be counted from behind on
// whatever somebody wears, and what makes the suit that suit still shows between them.
// full: something is carried on the spine already. S.pad: how thick the suit's own shoulders are, S.deep: its back. plate: { f, g, dark, way, on: how thick what the blades lie on is, chest: the same in front,
// pack: something is carried on the spine, yoke: how high the piece below the neck lies, where cloth comes up that far, calm: its colour on her chest, without a pattern }
const RACE = { f: fin(0x5e646a, 0.5, 0.75, 0.42), dark: fin(0x4a5056, 0.45, 0.85, 0.5), g: fin(0x9a968c, 0.4, 0.9, 0.2), way: 'race', on: 0.001 }, AMBER = fin(0xff9a18, 0.5, 0, 0.05, 0.9);
const finGeo = () => loft([[-0.004, 0, 0.002, 0.019, 0.021, 0.8], [0.012, 0, -0.005, 0.011, 0.016, 0.8], [0.026, 0, -0.017, 0.0025, 0.006, 0.8]], { axis: 'y', seg: 6, sub: 1 });
// What is bought for the chest, one way for each kind of suit, so that the suit under it stays the one it was. It lies above the chest and
// on the ribs; only the lead apron goes over everything. On a woman no edge runs across the bust: a plate ends above it, or below it, or lies all over it
const ribs = (c, t, f, s0, s1, a0, a1, o) => c.both('taut', s0, s1, a0, a1, t, f, { cols: 6, rows: 4, cut: [0.3, 0.12], long: [0.34, 0.3], pin: 1, lie: 0.0012, ...o });
const FRONT = {
  // two steel plates high on the chest with the lapels between them, on a strap, and one on either side of the ribs
  strapped(c, t, f, dark, lie, g) { c.both('taut', c.her ? 0.9 : 0.8, 1.1, c.her ? 196 : 214, c.her ? 238 : 250, t, f, { cols: 7, rows: 6, cut: [0.16, 0.42], long: [0.24, 0.3], pin: 0.4, lie }); ribs(c, t, dark, 0.36, c.her ? 0.54 : 0.6, 204, 236); c.both('taut', 0.43, 0.465, 236, 269.5, 0.002, g, { cols: 5, rows: 1, cut: 0, pin: 1, lie: 0.0008 }); },
  // hide over one shoulder only, stitched down, and a piece on the ribs across from it
  laced(c, t, f, dark, lie) { c.hard('taut', c.her ? 0.9 : 0.8, 1.1, 262, c.her ? 344 : 326, t, f, { cols: 12, rows: 6, cut: [0.5, 0.14], long: [0.55, 0.2], pin: 1, lie, hem: (u) => 0.03 * u }); c.hard('taut', 0.35, c.her ? 0.54 : 0.64, 200, 246, t, dark, { cols: 8, rows: 5, cut: [0.14, 0.4], long: [0.2, 0.5], lie: 0.0012 }); for (const a of [272, 288, 304]) c.line('taut', [[c.her ? 0.965 : 0.86, a, lie + t + 0.0015], [c.her ? 0.985 : 0.885, a + 3, lie + t + 0.0015], [c.her ? 1.0 : 0.905, a + 6, lie + t + 0.0015]], 0.0016, ROPE, 6); },
  // a carrier: one plate high up under the throat, and pouch-flat ones round the ribs
  carrier(c, t, f, dark, lie) { c.hard('taut', c.her ? 0.93 : 0.93, 1.1, c.her ? 216 : 236, c.her ? 324 : 304, t, f, { cols: 12, rows: 4, cut: [0.2, 0.08], long: [0.6, 0.3], lie }); for (const [a, b] of c.her ? [[0.36, 0.445], [0.455, 0.54]] : [[0.4, 0.5], [0.51, 0.61], [0.62, 0.72]]) ribs(c, t, dark, a, b, 198, 226, { rows: 2, cut: 0.08, long: 0.2 }); },
  // whatever was found, tied round the neck: a crescent of two halves
  tied(c, t, f, dark, lie) { c.both('taut', c.her ? 0.91 : 0.86, 1.115, c.her ? 192 : 216, 268.5, t, f, { cols: 9, rows: 5, cut: [0.62, 0.06], long: [0.72, 0.16], pin: 1, lie, hem: (u) => 0.02 * (1 - u) }); if (!c.her) ribs(c, t, dark, 0.56, 0.7, 206, 240, { cut: [0.4, 0.1] }); },
  // slices of tyre side by side under the throat, the tread outwards
  tread(c, t, f, dark, lie) { const n = c.her ? 2 : 3, h = c.her ? 0.078 : 0.09; for (let i = 0; i < n; i++) { const k = (n - 1 - i) * 3; c.hard('taut', 1.1 - (n - i) * h, 1.094 - (n - 1 - i) * h, (c.her ? 206 : 226) + k, (c.her ? 334 : 314) - k, t, i % 2 ? dark : f, { cols: 22, rows: 3, cut: 0.05, long: 0.3, lie: c.her ? lie : lie - 0.0044, bump: (u, v) => 0.0026 * ((Math.floor(u * 11) + (v > 0.5)) % 2) }); } },
  // a lead apron, all of a piece from the throat to under the ribs
  lead(c, t, f, dark, lie) { const calm = { ...f, r: f.r + 0.05, rust: 0 }; c.hard(c.her ? 'snug' : 'taut', c.her ? 0.5 : 0.46, 1.08, 214, 326, t, c.her ? calm : f, { cols: 20, rows: 14, cut: [0.22, 0.4], long: [0.16, 0.36], lie }); },
  // lames under the throat, each over the next, and more of them round the ribs
  shell(c, t, f, dark, lie) { for (let i = 0; i < 3; i++) c.hard('taut', (c.her ? 0.93 : 0.86) + i * (c.her ? 0.052 : 0.075), (c.her ? 0.995 : 0.95) + i * (c.her ? 0.052 : 0.075), (c.her ? 206 : 230) + i * 5, (c.her ? 334 : 310) - i * 5, t, i % 2 ? dark : f, { cols: 12, rows: 3, cut: [0.26, 0.05], long: [0.7, 0.2], lie: lie + (2 - i) * 0.0014 }); for (let i = 0; i < 2; i++) ribs(c, t, i % 2 ? f : dark, 0.37 + i * 0.075, 0.455 + i * 0.075, 200, 230, { rows: 2, cut: [0.2, 0.05], lie: 0.0012 + i * 0.0014 }); },
  // a slab that widens towards the shoulders, and one on either flank
  slab(c, t, f, dark, lie) { c.hard('taut', c.her ? 0.92 : 0.84, 1.11, c.her ? 194 : 222, c.her ? 346 : 318, t * 1.25, f, { cols: 16, rows: 6, cut: [0.34, 0.03], long: [0.8, 0.12], lie, ridge: 0.0016 }); ribs(c, t * 1.2, dark, 0.35, c.her ? 0.53 : 0.62, 200, 228, { cut: [0.1, 0.34], long: [0.2, 0.5] }); },
};
export function morePlate(c, S, lvl, rank, { hump = false, shell = false, tyre = false, spikes = false, full = false } = {}) {
  const P = S?.plate || RACE, { f, g, way } = P, dark = P.dark || { ...f, c: mix(typeof f.c === 'function' ? 0x4a3a2a : f.c, 0x100e0c, 0.4) }, t = c.her ? 0.0032 : 0.0044, deep = S?.deep || 0, on = (P.on ?? deep) + (c.her && !S ? 0.0026 : 0), mid = P.pack ? on : S ? deep : hump ? (c.her ? 0.0085 : 0.017) : c.her ? 0.0052 : 0.0062, chest = P.chest ?? deep + 0.0008;
  const grip = way === 'tread' ? { cols: 20, rows: 4, bump: (u, v) => 0.0034 * (((Math.floor(u * 10) + (v > 0.5)) % 2) ? 1 : 0) } : {};
  if (lvl >= 1) for (const [, m] of SIDES) for (let i = 2; i >= 0; i--) { // under a slice of tyre the steel shows round the edge, through steel the spikes still stand
    const w = (tyre ? 1.6 : 1.2) - i * 0.08, b = (tyre ? -0.2 : -0.06) + i * (tyre ? 0.48 : 0.38); c.pad(m, -w, w, b, b + (tyre ? 0.6 : 0.5), t, i % 2 ? dark : f, { cols: 12, rows: 4, cut: [i ? 0.05 : 0.3, 0.1], long: [i ? 0.2 : 0.4, 0.3], lie: (tyre || spikes ? 0.0012 : S ? (S.pad ?? 0.006) * (c.her ? 0.7 : 1) : c.her ? 0.004 : 0.0085) + (2 - i) * 0.0014, ...grip }); }
  if (lvl >= 2) {
    const both = (s0, s1, a0, a1, m, o) => c.both('taut', s0, s1, a0, a1, t, m, { cols: 7, rows: 5, cut: [0.3, 0.24], long: [0.4, 0.3], lie: on, pin: 0.7, ...o }), rivets = (l) => c.studs('taut', l.flatMap(([s, a]) => [[s, a], [s, 180 - a]]), 0.006, way === 'laced' ? BRASS : way === 'tied' || way === 'strapped' ? STEEL : g, on + t);
    if (!shell) { // the shoulder blades
      if (way === 'tread') for (let i = 0; i < 3; i++) both(0.58 + i * 0.17, 0.735 + i * 0.17, 45 - i * 4, 78, f, { ...grip, cols: 14, cut: 0.1, long: 0.3 });
      else if (way === 'shell') for (let i = 0; i < 4; i++) both(0.56 + i * 0.13, 0.72 + i * 0.13, 46 - i * 3.5, 79, i % 2 ? dark : f, { cut: [0.2, 0.04], lie: on + (3 - i) * 0.0014 });
      else if (way === 'carrier' || way === 'slab') { both(0.57, 0.8, 45, 78, dark, { cut: [0.42, 0.05] }); both(0.815, 1.09, 36, 78, f, { cut: [0.05, 0.34], ridge: 0.0015 }); }
      else both(0.57, 1.09, 37, 78, f, { rows: 9, cut: [0.42, 0.24], long: [0.45, 0.24], ridge: way === 'bolted' ? 0 : 0.0018, hem: way === 'bolted' ? (u, v) => 0.018 * Math.sin(u * 7 + v * 2) : null });
      rivets(way === 'tread' || way === 'shell' ? [[0.98, 45], [0.65, 52]] : [[1.03, 47], [1.03, 73], [0.63, 73], [0.8, 45]]);
      // and what holds them together, over whatever is between
      if (way === 'laced' || way === 'tied') for (const [s, z] of way === 'laced' ? [[1.0, -0.08], [0.9, 0.08], [0.82, -0.08], [0.72, 0.08]] : [[0.95, 0], [0.935, 0], [0.7, 0], [0.685, 0]]) c.line('taut', [[s, 74, on + t + 0.002], [s + z / 3, 84, mid + 0.0035], [s + (z * 2) / 3, 96, mid + 0.0035], [s + z, 106, on + t + 0.002]], 0.0022, ROPE, 8);
      if (way === 'strapped' || way === 'lead') for (const s of [0.92, 0.66]) c.hard('taut', s, s + 0.05, 71, 109, 0.0022, STRAP, { cols: 8, rows: 1, cut: 0, lie: Math.max(mid, on + t) + 0.0005 });
    }
    if (way === 'race') { c.hard('taut', c.her ? 0.91 : 0.86, 1.1, 277, c.her ? 344 : 321, t, f, { cols: 7, rows: 5, cut: [0.4, 0.3], long: [0.45, 0.3], pin: 0.3, lie: 0.0012 }); if (!c.her) c.hard('taut', 0.68, 0.87, 219, 263, t, dark, { cols: 7, rows: 4, cut: [0.3, 0.4], long: [0.4, 0.5], pin: 0.7, lie: 0.0012 }); } // either side of the strap
    else if (way === 'bolted') { // the sign stays in sight, point and arrow and all: a steel bar bolted across the head of it, and a plate on the ribs either side
      const [s0, s1, w] = c.her ? [0.945, 1.005, 38] : [0.965, 1.035, 46]; c.hard(c.her ? 'snug' : 'taut', s0, s1, 270 - w, 270 + w, t, { ...f, rust: 0.3 }, { cols: 12, rows: 2, cut: 0.05, long: 0.3, lie: 0.0056 }); if (!c.her) c.rivet('taut', [-40, -14, 14, 40].map((a) => [1.0, 270 + a, 0.0056 + t]), g, dark, { r: 0.006 }); ribs(c, t, f, 0.505, c.her ? 0.585 : 0.7, 194, c.her ? 222 : 218, { cut: [0.1, 0.2] });
    }
    else { const F = { ...f, ...(P.calm && { c: P.calm }), rust: Math.min(f.rust || 0, 0.22) }; FRONT[way](c, t, F, { ...dark, rust: Math.min(dark.rust || 0, 0.3) }, chest, g); } // rust as wide as a hand would pass for skin up here
  }
  if (lvl >= 3) {
    const steel = way === 'tread' || way === 'laced' || way === 'lead' ? STEEL : f; if (!shell && !full) { if (P.pack) for (const a of [52, 128]) for (let i = 0; i < 3; i++) c.rig('taut', 0.62 + i * 0.15, a, on + t, [[finGeo(), steel]]); else for (let i = 0; i < 5; i++) c.rig('taut', 0.55 + i * 0.115, 90, mid, [[finGeo(), steel]]); }
    const top = Math.min(1.215, c.nape + 0.005), low = Math.min(1.125, top - 0.03); // no higher than the shoulders go: above that it stands off her neck
    c.hard('taut', low, top, 46, 134, t, dark, { cols: 14, rows: 2, cut: [0.04, 0.16], long: 0.4, lie: low < 1.09 ? Math.max(P.yoke ?? 0.002, on + t + 0.0004) : P.yoke ?? 0.002 }); c.gorget(dark, (a) => 0.012 * ss(0.9, 2.1, a), { out: 0.0085, t: 0.0045, flare: 0.3 });
  }
  // the pack wears its plate count in amber you can count at 30 m. A bare back: nothing to chew through but flesh
  for (let k = 0; k < rank; k++) c.both('taut', (P.pack ? 0.5 : 0.78) - k * (P.pack ? 0.1 : 0.13), (P.pack ? 0.56 : 0.85) - k * (P.pack ? 0.1 : 0.13), 54, 84, 0.0024, AMBER, { cols: 6, rows: 1, cut: 0, lie: shell ? 0.05 : Math.max(P.pack ? 0 : mid, lvl >= 2 ? on + t + (way === 'tread' ? 0.0036 : 0) : on) + 0.0008, hem: (u) => 0.1 * u });
}
// a price on somebody's head: a red cross over the whole back, on top of whatever is there
export const crossed = (c, S, lvl, { hump = false, shell = false } = {}) => c.both('taut', 0.64, 0.71, 50, 130, 0.003, fin(0xd81c14, 0.5, 0, 0, 0.7), { cols: 18, rows: 1, cut: 0, pin: 0.5, lie: shell ? 0.075 : Math.max(S?.deep || 0, hump && !c.her ? 0.018 : 0.009) + (lvl >= 3 ? 0.014 : lvl >= 2 ? 0.006 : 0) + 0.002, hem: (u) => 0.36 * u });
