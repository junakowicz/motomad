import * as THREE from 'three';
import { fin, turn, sheet, rbox } from './mold.js';
import { bevel, h1, ss } from './fit.js';

// ---------------------------------------------------------------------------
// Five suits that give something back: chitin, bionic, polymer, mycelium and a
// hide that grows together again. Same rules and same tools as suits.js, which
// takes them in; they are here because each of them is a lot of modelling.
// What they are good for is in rack.js (STATS), what that does in life.js.
//
// A piece of these is painted corner by corner: ply() and c.hard() hand its colour
// function the place on the piece itself, u across and v along, 0 to 1. They have grown
// onto the body they are on: nothing is more than a finger's breadth thick, and a chest is plain.
// ---------------------------------------------------------------------------
const PI = Math.PI, SIDES = [['l', 1], ['r', -1]];
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex(), clamp = (v) => Math.min(1, Math.max(0, v));
const dull = (c, k = 0.16) => { const o = {}; new THREE.Color(c).getHSL(o); return new THREE.Color().setHSL(o.h, o.s * (1 - k), o.l * (1 - k * 0.5)).getHex(); };
const STEEL = fin(0x77746c, 0.45, 0.85, 0.45), IRON = fin(0x3f3c38, 0.55, 0.8, 0.6), STRAP = fin(0x33241a, 0.8), RUBBER = fin(0x1d1b19, 0.93);
const roof = (u, p = 1.4) => (1 - Math.abs(u * 2 - 1)) ** p, bow = (v, p = 1) => Math.sin(clamp(v) * PI) ** p;
const chip = (x, y, z) => new THREE.BoxGeometry(x, y, z); // too small for round corners
// lumps without a seed: smooth, the same every time
const lump = (x, y, s = 0) => 0.5 + 0.25 * Math.sin(x * 3.1 + s * 2.3 + Math.sin(y * 2.3 + s) * 1.7) + 0.25 * Math.sin(y * 3.7 - s * 1.1 + Math.sin(x * 2.9 - s) * 1.5);

const grid = (cols, rows, fn, du, dv) => (x, y, z, i) => { const W = cols + 1 + 2 * du; return fn(clamp(((i % W) - du) / cols), clamp((Math.floor(i / W) - dv) / rows), x, y, z); };
const ply = (c, part, s0, s1, a0, a1, off, f, o, fn) => c.on(part, s0, s1, a0, a1, off, fn ? { ...f, c: grid(o.cols, o.rows, fn, o.round || o.rim === 0 ? 0 : 1, o.rim === 0 ? 0 : 1) } : f, { stay: /^(thigh|upperarm)/.test(part), ...o });

// ---- chitin ----------------------------------------------------------------
const chitin = {
  pad: 0.008, name: 'CHITIN SHELL', sleeve: 1.05, price: 760, towns: ['marrow', 'gullport', 'verde'], text: 'Plates of shell that slide over each other when you bend. Hard to get through, but it mends slowly.', deep: 0.008,
  loose: {}, folds: 0, tint: () => null, fits: { shoulders: ['ruff', 'pelt'] }, stands: (a) => 0.012 * ss(0.4, 1.4, a),
  look: (C) => ({ base: mix(0x2b2018, C.rider, 0.08), dark: 0x17100b, acc: 0x2b2018, stuff: [0.62, 0, 0.9], mask: [0, 0.5, 0.05], patch: 0 }), boot: 0x2a1f17, trim: 0x38291b,
  build: (c, C) => {
    const tone = mix(0x33251a, C.rider, 0.08), lip = 0x66523a, root = 0x120c08, F = fin(tone, 0.34, 0, 0.2), HORN = fin(0x5f4d34, 0.45, 0, 0.3), own = dull(C.body);
    // dark where it is tucked under the next one, a ring for every time it has grown, pale and thin at the free edge. e: 0 there, 1 at the root
    const shell = (u, e, k = 0, s = 0) => { let q = mix(mix(tone, 0x67523a, k), root, 0.8 * ss(0.5, 1, e)); q = mix(q, lip, 0.72 * ss(0.2, 0, e) + 0.3 * ss(0.8, 1, Math.abs(u * 2 - 1))); return mix(q, root, 0.18 * h1(Math.round(u * 9) + s, Math.round(e * 5))); };
    const up = (k, s) => ({ ...F, on: (u, v) => shell(u, v, k, s) }), down = (k, s) => ({ ...F, on: (u, v) => shell(u, 1 - v, k, s) }), t = 0.003, over = (h) => (u, v) => h * (1 - v), under = (h) => (u, v) => h * v;
    const knob = (r) => turn([[r, -0.002], [r * 0.84, r * 0.6], [0.0008, r * 1.3]], 6, 'y');
    // the back, seven of them, each lying on the one below it. Somebody has painted two
    [52, 56, 60, 63, 64, 62, 56].forEach((w, i) => { const s = 0.262 + i * 0.122, f = up(0, i); if (i === 3 || i === 5) f.on = (u, v) => mix(shell(u, v, 0, i), own, Math.abs(u * 2 - 1) < 0.86 && v > 0.12 && v < 0.72 ? 0.5 + 0.35 * h1(Math.round(u * 13), Math.round(v * 6) + i) : 0); c.hard('taut', s, s + (c.her ? 0.17 : 0.15), 90 - w, 90 + w, t, f, { cols: 14, rows: 4, cut: [0.12, i === 6 ? 0.36 : c.her ? 0.02 : 0.14], long: [0.3, i === 6 ? 0.6 : 0.3], lie: c.her ? over(0.0045) : over(0.0078), ridge: 0.0015, hem: (u, v) => -(1 - v) * 0.034 * roof(u, 0.8) }); for (const a of [-12, 12]) c.at('taut', s + 0.012, 90 + a, 0.0075, knob(0.0046), HORN); });
    for (const a of [0, 180]) for (let i = 0; i < (c.her ? 3 : 6); i++) c.hard('torso', 0.27 + i * 0.09, 0.395 + i * 0.09, a - 31, a + 31, 0.0022, up(0.35, i), { cols: 6, rows: 2, cut: 0, lie: over(0.003) });
    [46, 49, 52, 55, 56, 52].forEach((w, i) => { const s = 0.285 + i * 0.145; c.hard('snug', s, s + 0.19, 270 - w, 270 + w, t, up(0.2, i + 9), { cols: 16, rows: 5, cut: [0.1, i === 5 ? 0.4 : 0.02], long: [0.35, i === 5 ? 0.6 : 0.35], lie: over(0.0048), hem: (u, v) => (i === 5 && v > 0.5 ? -0.1 * (v - 0.5) * roof(u, 0.7) : (1 - v) * 0.02 * roof(u, 0.8)) }); });
    const B = c.belt(0.04, 0.0045, STRAP); c.hang(B, 'front', bevel(0.046, 0.044, 0.008, 0.004), HORN, 0.008);
    for (const [s, m] of SIDES) {
      const k = c.her ? 0.003 : 0.0042; [[1.2, -0.08, 0.44], [1.16, 0.3, 0.78], [1.08, 0.64, 1.1], [0.96, 0.96, 1.42]].forEach(([w, b0, b1], i) => c.pad(m, -w, w, b0, b1, t, down(i ? 0 : 0.2, i), { cols: 11, rows: 4, cut: [i ? 0.03 : 0.3, 0.16], long: 0.35, lie: (u, v) => k * v + (3 - i) * 0.0012, ridge: 0.0015 }));
      for (let i = 0; i < 2; i++) c.hard(`upperarm_${s}`, 0.52 + i * 0.13, 0.69 + i * 0.13, -110, 110, t, down(0.1, i), { cols: 10, rows: 3, cut: 0.05, lie: under(0.0035) });
      c.hard(`lowerarm_${s}`, -0.13, 0.15, -50, 50, 0.004, down(0.1, 7), { cols: 7, rows: 5, cut: [0.4, 0.3], long: 0.35, crown: 0.005 });
      for (let i = 0; i < 4; i++) c.hard(`lowerarm_${s}`, 0.13 + i * 0.14, 0.3 + i * 0.14, -124, 124, t, down(0, i), { cols: 12, rows: 3, cut: [0.05, 0.1], lie: under(0.0035), ridge: 0.002 });
      for (let i = 0; i < 4; i++) c.hard(`thigh_${s}`, 0.055 + i * 0.145, 0.235 + i * 0.145, m > 0 ? -44 : 18, 114, t, down(0.1, i), { cols: 10, rows: 3, cut: [0.03, 0.12], lie: under(0.0042), stay: true, hem: (u, v) => v * 0.022 * roof(u, 0.8) });
      c.hard(`calf_${s}`, -0.13, 0.16, 34, 146, 0.0045, down(0.1, 8), { cols: 9, rows: 6, cut: [0.4, 0.3], long: 0.35, crown: 0.006 }); for (let i = 0; i < 2; i++) c.hard(`calf_${s}`, 0.14 + i * 0.13, 0.31 + i * 0.13, 22, 158, t, down(0, i), { cols: 10, rows: 3, cut: [0.03, 0.12], lie: under(0.0038) });
    }
  },
  plate: { f: fin(0x35261a, 0.38, 0, 0.35), g: fin(0x5f4d34, 0.45, 0, 0.3), way: 'shell', chest: 0.0096 },
};

// ---- bionic ----------------------------------------------------------------
const bionic = {
  pad: 0.009, name: 'BIONIC HARNESS', sleeve: 1.05, price: 1150, towns: ['gantry', 'neon', 'bitomer'], text: 'Fibre muscles and metal joints over your own. The armour starts to mend much sooner after a hit.', deep: 0.008,
  loose: {}, folds: 0, tint: () => null, fits: { shoulders: ['ruff', 'pelt'], back: ['spanner', 'cape', 'bottles'] }, stands: (a) => 0.012 * ss(0.4, 1.4, a),
  look: (C) => ({ base: mix(0x26231f, C.rider, 0.06), dark: 0x141210, acc: 0x26231f, stuff: [0.8, 0, 0.9], mask: [0, 0.6, 0], patch: 0 }), boot: 0x24211d, trim: 0x37312a,
  build: (c, C) => {
    const RED = 0x4a2a20, TAN = 0x5a4430, GAP = 0x0e0907, FIB = fin(RED, 0.46, 0, 0), BONE = fin(mix(0x63573f, C.rider, 0.05), 0.55, 0, 0.3), RESIN = fin(0x15130f, 0.3, 0.1, 0.05), OWN = fin(dull(C.body), 0.45, 0.35, 0.45);
    // strands side by side over the muscle they help, held at both ends by a clamp
    const strands = (n, sd) => (u, v) => { const k = Math.min(n - 1, Math.floor(u * n)), q = u * n - Math.round(u * n), t = mix(RED, TAN, 0.7 * h1(k, sd) ** 2); return Math.abs(q) < 0.1 ? GAP : mix(t, GAP, 0.45 * ss(0.22, 0, Math.min(v, 1 - v))); }, cord = (n, belly) => (u, v) => belly * bow(v, 0.65) * (0.35 + 0.65 * bow(u, 0.6)) + 0.0022 * Math.abs(Math.sin(n * PI * u)) ** 0.7;
    const muscle = (part, s0, s1, a0, a1, n, belly, { ends = 3, clamp = IRON, ...o } = {}) => { c.hard(part, s0, s1, a0, a1, 0.0014, { ...FIB, on: strands(n, Math.round(a0 + s0 * 50)) }, { cols: n * 4, rows: 6, cut: 0, long: 0.2, bump: cord(n, belly), stay: /^(thigh|upperarm)/.test(part), ...o });
      for (const [on, t] of [[ends & 1, s0], [ends & 2, s1]]) if (on) c.hard(part, t - 0.017, t + 0.017, a0 - 2, a1 + 2, 0.0028, clamp, { cols: Math.max(4, n), rows: 1, cut: 0, lie: 0.003, stay: /^(thigh|upperarm)/.test(part) }); };
    const disc = (r) => turn([[r, -0.004], [r, 0.003], [r * 0.8, 0.0055], [r * 0.5, 0.0035], [r * 0.3, 0.0035], [r * 0.24, 0.007], [0.001, 0.0075]], 12, 'y');
    for (const m of [1, -1]) { const a = (d) => 90 + m * d, span = (d0, d1) => [Math.min(a(d0), a(d1)), Math.max(a(d0), a(d1))], f = (d) => 270 + m * d, fs = (d0, d1) => [Math.min(f(d0), f(d1)), Math.max(f(d0), f(d1))];
      muscle('taut', 0.46, 0.83, ...span(13, 62), 7, 0.0035); muscle('taut', 0.87, 1.13, ...span(13, 50), 6, 0.0025, { clamp: OWN }); muscle('torso', 0.27, 0.46, ...span(13, 40), 4, 0.002, { ends: 1 }); // the back
      muscle('snug', c.her ? 0.58 : 0.7, 1.06, ...fs(6, 54), 8, c.her ? 0.001 : 0.0025, { lie: 0.001 }); muscle('torso', 0.33, c.her ? 0.54 : 0.65, ...fs(5, 27), 4, 0.002); muscle('torso', 0.31, 0.55, ...fs(36, 70), 5, 0.0025); // chest and belly
      c.line('taut', [[0.24, a(8.5), 0.004], [0.45, a(8), 0.0045], [0.7, a(8), 0.0045], [1.12, a(9), 0.0045]], 0.0036, RUBBER, 24); // cables down both sides of the spine
    }
    for (let i = 0; i < 11; i++) { const s = 0.25 + i * 0.084, w = 0.034 - Math.abs(i - 6) * 0.0012; c.rig('taut', s, 90, 0.002, [[bevel(w, 0.011, 0.028, 0.004), BONE], [chip(0.011, 0.004, 0.011).translate(0, 0.0056, 0), RESIN]]); }
    c.hard('snug', 0.4, 1.12, 265.5, 274.5, 0.0045, BONE, { cols: 2, rows: 12, cut: [0.3, 0.5], long: 0.1, ridge: 0.001 });
    const B = c.belt(0.034, 0.004, STRAP); for (const x of [1, -1]) c.hang(B, [x, 0, 0], turn([[0.02, -0.004], [0.02, 0.003], [0.015, 0.005], [0.001, 0.005]], 12, 'z'), STEEL, 0.007); c.hang(B, 'front', bevel(0.04, 0.03, 0.007, 0.003), OWN, 0.007);
    for (const [s, m] of SIDES) {
      const u_ = `upperarm_${s}`, l_ = `lowerarm_${s}`, t_ = `thigh_${s}`, c_ = `calf_${s}`, k = c.her ? 0.0022 : 0.004;
      c.pad(m, -1.2, 1.2, 0.02, 1.36, 0.0014, { ...FIB, on: strands(8, 77 + m) }, { cols: 32, rows: 7, cut: [0.25, 0.1], long: 0.25, bump: cord(8, k) }); for (const [b, w] of [[0.02, 0.92], [1.32, 1.12]]) c.pad(m, -w, w, b - 0.05, b + 0.05, 0.0028, IRON, { cols: 10, rows: 1, cut: 0, lie: 0.003 }); c.pad(m, -0.34, 0.34, 0.42, 0.86, 0.0028, OWN, { cols: 5, rows: 4, cut: 0.4, long: 0.35, lie: k + 0.004 });
      muscle(u_, 0.52, 0.88, 42, 128, 4, 0.002); muscle(u_, 0.52, 0.88, 206, 318, 5, 0.002);
      for (const [p, a, b] of [[u_, 0.5, 0.98], [l_, 0.03, 0.62], [c_, 0.05, 0.42], ...(m > 0 ? [[t_, 0.06, 0.97]] : [])]) { c.line(p, [[a, 0, 0.0055], [(a + b) / 2, 0, 0.0055], [b, 0, 0.0055]], 0.0042, STEEL, 10, 1, true); for (const t of [0.26, 0.74]) c.at(p, a + (b - a) * t, 0, 0.004, chip(0.018, 0.012, 0.026), IRON); }
      c.at(l_, 0.0, 0, 0.004, disc(0.02), STEEL); c.at(c_, 0.0, 0, 0.004, disc(0.026), STEEL);
      muscle(l_, 0.13, 0.6, 24, 128, 5, 0.0022); muscle(l_, 0.13, 0.6, 232, 336, 5, 0.002); c.on(l_, 0.63, 0.71, 0, 360, 0.0045, IRON, { cols: 18, rows: 1, round: true, rim: 0.004 });
      muscle(t_, 0.1, 0.76, 22, 68, 5, 0.0035); muscle(t_, 0.1, 0.8, 74, 122, 5, 0.0035); if (m > 0) muscle(t_, 0.17, 0.7, 252, 314, 6, 0.003); // behind, clear of the other leg
      c.hard(c_, -0.12, 0.14, 40, 140, 0.0045, BONE, { cols: 9, rows: 6, cut: [0.4, 0.35], long: 0.35, crown: 0.005 }); c.hard(c_, 0.17, 0.43, 52, 128, 0.004, BONE, { cols: 7, rows: 4, cut: 0.15, ridge: 0.003 });
      muscle(c_, 0.17, 0.42, 212, 328, 6, 0.002);
    }
  },
  plate: { f: fin(0x564b38, 0.6, 0.05, 0.4), g: STEEL, way: 'carrier' },
};

// ---- polymer ---------------------------------------------------------------
const polymer = {
  pad: 0.008, name: 'CAST POLYMER', sleeve: 1.05, price: 880, towns: ['monomer', 'bitomer', 'tomorrow'], text: 'One piece out of a mould. The first time all your armour is gone, it closes and gives some back.', deep: 0.008,
  loose: {}, folds: 0, tint: () => null, fits: { shoulders: ['ruff', 'pelt'] }, stands: (a) => 0.014 * ss(0.4, 1.4, a),
  look: (C) => ({ base: mix(0x3d3325, C.rider, 0.08), dark: 0x231c13, acc: 0x3d3325, stuff: [0.45, 0, 0.6], mask: [0, 0.35, 0], patch: 0 }), boot: 0x2c251b, trim: 0x3f3626,
  build: (c, C) => {
    const tea = mix(0x6a5d44, C.rider, 0.06), old = 0x33261a, own = dull(mix(C.body, tea, 0.25)), P = fin(tea, 0.32, 0, 0), B = fin(mix(0x33291c, C.rider, 0.05), 0.55, 0, 0.1), RESIN = fin(0x15130f, 0.28, 0.1, 0.05), t = 0.005;
    // the colour of old resin: brown at the rims, where it was thin, and in the channels
    const cast = (k = () => 0, base = tea) => ({ ...P, on: (u, v) => { const e = Math.max(Math.abs(u * 2 - 1), Math.abs(v * 2 - 1)); return mix(mix(base, old, Math.min(1, 0.55 * ss(0.78, 1, e) + k(u, v))), 0x2a1f13, 0.25 * lump(u * 3, v * 3, 3) ** 2); } });
    const folds = (n, k, h) => (u, v) => k + h * Math.abs(Math.sin(n * PI * v)) ** 0.6, dark = (n) => (u, v) => mix(B.c, 0x17110b, 0.55 * (1 - Math.abs(Math.sin(n * PI * v))));
    const pleat = (part, s0, s1, a0, a1, n, cols, o = {}) => ply(c, part, s0, s1, a0, a1, folds(n, 0.0012, 0.0028), B, { cols, rows: n * 2, rim: 0.002, ...o }, dark(n));
    const groove = (u, w = 0.055) => Math.exp(-(((u - 0.5) / w) ** 2)), channel = { bump: (u) => -0.0036 * groove(u), crown: 0.0025 };
    // the back: two halves of one casting with a channel between them, and what it knows in the channel
    c.hard('taut', 0.5, 1.14, c.her ? 28 : 37, c.her ? 152 : 143, t, cast((u) => 0.6 * groove(u)), { cols: 20, rows: 12, cut: [0.16, 0.36], long: [0.3, 0.26], ...channel }); c.hard('taut', 0.29, 0.485, 36, 144, t, cast((u) => 0.6 * groove(u), own), { cols: 16, rows: 4, cut: [0.06, 0.02], long: 0.4, ...channel });
    for (let i = 0; i < 9; i++) c.at('taut', 0.58 + i * 0.055, 90, 0.002, chip(0.0125, 0.006, 0.0125), RESIN);
    c.hard('snug', c.her ? 0.58 : 0.68, 1.12, 212, 328, t, cast((u) => 0.45 * groove(u, 0.04)), { cols: 18, rows: 13, cut: [0.32, 0.36], long: [0.3, 0.28], bump: (u) => (c.her ? -0.0018 : -0.0036) * groove(u, 0.04), crown: 0.002 });
    for (let i = 0; i < (c.her ? 2 : 3); i++) c.hard('taut', (c.her ? 0.455 : 0.555) - i * 0.118, (c.her ? 0.56 : 0.662) - i * 0.118, 222 + i * 4, 318 - i * 4, t, cast((u) => 0.45 * groove(u, 0.05) + 0.08 * i), { cols: 14, rows: 3, cut: 0.1, long: 0.4, ...channel }); // the front, and the bands under it
    for (const a of [0, 180]) pleat('torso', 0.3, c.her ? 0.57 : 0.84, a - 36, a + 36, c.her ? 5 : 10, 7); pleat('torso', 0.2, 0.285, 0, 360, 2, 28, { round: true }); const L = c.belt(0.034, 0.004, B); c.hang(L, 'front', bevel(0.05, 0.04, 0.009, 0.004), P, 0.008);
    for (const [s, m] of SIDES) {
      const u_ = `upperarm_${s}`, l_ = `lowerarm_${s}`, t_ = `thigh_${s}`, c_ = `calf_${s}`;
      c.pad(m, -1.0, 1.0, 0.86, 1.46, 0.0016, { ...B, on: dark(4) }, { cols: 9, rows: 12, cut: 0.05, bump: (u, v) => 0.0026 * Math.abs(Math.sin(4 * PI * v)) ** 0.6 }); c.pad(m, -1.2, 1.2, -0.1, 1.0, t, cast(undefined, own), { cols: 13, rows: 8, cut: [0.34, 0.2], long: 0.34, crown: c.her ? 0.001 : 0.003, lie: c.her ? 0.001 : 0.003 });
      c.hard(u_, 0.54, 0.86, -130, 130, t, cast(), { cols: 14, rows: 4, cut: 0.08, long: 0.3, crown: 0.002 }); pleat(l_, -0.1, 0.13, -180, 180, 4, 16, { round: true });
      c.hard(l_, -0.12, 0.13, -46, 46, t, cast(), { cols: 7, rows: 5, cut: [0.4, 0.35], long: 0.35, crown: 0.005 }); c.hard(l_, 0.15, 0.71, -146, 146, t, cast(), { cols: 16, rows: 6, cut: [0.06, 0.02], long: 0.2, crown: 0.002 }); if (m > 0) for (let i = 0; i < 5; i++) c.at(l_, 0.3 + i * 0.075, 20, 0.0055, chip(0.011, 0.005, 0.011), RESIN);
      c.hard(t_, 0.05, 0.4, m > 0 ? -46 : 18, 116, t, cast(), { cols: 11, rows: 6, cut: [0.24, 0.05], long: 0.35, crown: 0.003, stay: true }); c.hard(t_, 0.415, 0.7, m > 0 ? -40 : 22, 116, t, cast(), { cols: 11, rows: 5, cut: [0.05, 0.2], long: 0.35, crown: 0.002, stay: true }); pleat(t_, 0.71, 0.83, 10, 128, 2, 10);
      c.hard(c_, -0.13, 0.15, 34, 146, t, cast(), { cols: 10, rows: 6, cut: [0.4, 0.35], long: 0.35, crown: 0.006 }); c.hard(c_, 0.17, 0.44, 20, 160, t, cast(), { cols: 12, rows: 4, cut: [0.1, 0.03], long: 0.3, crown: 0.002 });
    }
  },
  plate: { f: fin(0x564a35, 0.4, 0, 0.42), g: fin(0x2a241b, 0.5, 0.1, 0.1), way: 'slab' },
};

// ---- mycelium --------------------------------------------------------------
const mycelium = {
  pad: 0.007, name: 'MYCELIUM FELT', sleeve: 1.05, price: 460, towns: ['mothercap', 'pinehollow', 'lowwater'], text: 'An old jacket that something has grown through. More of your life comes back after every ride.', deep: 0.007,
  loose: { upperarm: 0.0015, thigh: 0.001 }, folds: 0, tint: (b) => (['thigh', 'calf', 'pelvis'].includes(b) ? [0, 1, 0] : null), fits: {}, stands: (a) => 0.012 * ss(0.4, 1.4, a),
  look: (C) => ({ base: mix(0x3a2b1d, C.rider, 0.08), dark: 0x1d150e, acc: 0x3a2b1d, legs: mix(0x332a1d, C.rider, 0.08), stuff: [0.7, 0, 0.9], mask: [0, 0.4, 0.05], patch: 0.1 }), boot: 0x2b2016, trim: 0x3b2f21,
  build: (c, C) => {
    const pale = mix(0x625a47, C.rider, 0.05), stain = 0x33261a, FELT = fin(pale, 0.98), CORD = fin(mix(0x7d7258, C.rider, 0.05), 0.95), own = dull(C.body, 0.24), DYED = fin(own, 0.9);
    // a growth: thick in places, gone in others. Where it is thinner than nothing it is under the leather. even: one closed skin of it
    const grow = (part, s0, s1, a0, a1, h, cols, rows, sd, o = {}) => { const at = (u, v) => { const e = o.oval ? ss(1, 0.6, ((Math.abs(2 * u - 1) ** o.oval + Math.abs(2 * v - 1) ** o.oval)) ** (1 / o.oval)) : (o.round ? 1 : ss(0, 0.2, u) * ss(1, 0.8, u)) * ss(0, 0.16, v) * ss(1, 0.84, v); return (o.oval ? 1.5 * (0.6 + 0.8 * lump(u * 3.4, v * 2.6, sd)) : o.even ? 1.7 : 1.9 * (0.5 + 0.8 * lump(u * (a1 - a0) / 34, v * (s1 - s0) * 9, sd))) * e - 0.45 + 0.1 * (h1(Math.round(u * 60), Math.round(v * 40) + sd) - 0.5); };
      ply(c, part, s0, s1, a0, a1, (u, v) => { const k = at(u, v); return (o.under || 0) + (k < 0 ? k * (o.oval ? 0.035 : 0.012) : 0.001 + h * Math.min(1, k) ** 0.6); }, FELT, { cols, rows, rim: 0, grown: true, ...o }, (u, v) => { const k = clamp(at(u, v)); return mix(mix(stain, pale, ss(0, 0.95, k)), 0x3f3527, (o.even ? 0.16 : 0.45) * h1(Math.round(u * 70), Math.round(v * 50) + sd)); }); };
    const thread = (part, pts, r) => c.line(part, pts, (t) => r * (1 - 0.6 * t), CORD, 10, 0.7, part !== 'taut');
    // brackets, the size of a coin to half a palm: what the bark had on it when they cut it. Whoever wears it has dipped their rims
    const shelf = (R) => sheet((u, v) => { const a = (u - 0.5) * PI * 1.12, t = v * 2, k = t <= 1 ? t : 2 - t, r = R * k * (1 + 0.07 * Math.sin(u * 17)); return [Math.sin(a) * r, Math.cos(a) * r * 0.86 - 0.004, (t <= 1 ? 1 : -1) * R * 0.1 * (1 - k * k) - 0.16 * R * k * k + 0.05 * R * Math.sin(u * 13) * k]; }, 9, 8).rotateX(-1.3), zones = grid(9, 8, (u, v) => { const k = v <= 0.5 ? v * 2 : 2 - v * 2; return v > 0.5 ? 0x4a3f2e : k > 0.74 ? own : [0x2a1f15, 0x463423, 0x33261a, 0x54422d, 0x3a2b1d][Math.min(4, Math.floor(k * 5.2))]; }, 0, 0);
    const BRACKET = { ...fin(0x5b4530, 0.85), c: zones };
    grow('taut', 0.32, 1.16, 16, 164, 0.0048, 24, 16, 2); grow(c.her ? 'snug' : 'torso', c.her ? 0.5 : 0.62, 1.1, 208, 332, 0.0034, 18, 14, 5, c.her ? { even: true, under: 0.0015 } : { even: true, under: 0.0015, oval: 3 }); for (const [a, k] of [[0, 7], [180, 9]]) grow('torso', 0.34, c.her ? 0.6 : 0.8, a - 34, a + 34, 0.0034, 9, c.her ? 7 : 10, k); if (!c.her) grow('torso', 0.33, 0.61, 226, 314, 0.0028, 14, 8, 12, { oval: 3 });
    for (const [s, a, r] of [[0.74, 127, 0.024], [0.84, 115, 0.031], [0.86, 136, 0.028], [0.97, 124, 0.038], [0.56, 66, 0.022], [0.64, 57, 0.027]]) c.at('taut', s, a, 0.004, shelf(r), BRACKET);
    const B = c.belt(0.04, 0.0045, STRAP); c.hang(B, 'front', bevel(0.046, 0.044, 0.008, 0.004), IRON, 0.008);
    for (const [a, d, w] of [[72, -44, 0.0032], [84, -20, 0.0028], [98, 26, 0.0034], [112, 48, 0.0029]]) thread('taut', [[1.02, a, 0.0062], [0.84, a + d * 0.3 + 5, 0.0062], [0.64, a + d * 0.55 - 5, 0.0058], [0.46, a + d * 0.8 + 4, 0.005], [0.33, a + d, 0.003]], w);
    for (const [s, m] of SIDES) {
      const u_ = `upperarm_${s}`, l_ = `lowerarm_${s}`, t_ = `thigh_${s}`, c_ = `calf_${s}`, k = m > 0 ? 0 : 6, h = c.her ? 0.003 : 0.0045;
      const at = (u, v) => clamp(1.9 * (0.55 + 0.7 * lump(u * 4 + k, v * 3.2, k + 1)) * ss(0, 0.12, u) * ss(1, 0.88, u) * ss(0, 0.1, v) * ss(1, 0.8, v) - 0.3); c.pad(m, -1.18, 1.18, -0.05, 1.4, 0.0012, { ...FELT, on: (u, v) => mix(mix(stain, pale, ss(0, 0.95, at(u, v))), 0x3f3527, 0.45 * h1(Math.round(u * 40), Math.round(v * 30) + k)) }, { cols: 15, rows: 10, cut: 0.3, long: 0.25, bump: (u, v) => h * at(u, v) ** 0.6 });
      if (m < 0) for (const [a, b, r] of [[270, 0.24, 0.03], [330, 0.36, 0.027], [300, 0.46, 0.022]]) c.at(u_, b, a, 0.004, shelf(r), BRACKET);
      for (const [a, d, w] of [[-40, 60, 0.0028], [30, -50, 0.003], [95, 40, 0.0026], [200, -40, 0.0025]]) thread(l_, [[0.06, a + d, 0.005], [0.26, a + d * 0.5, 0.005], [0.45, a + d * 0.7, 0.0045], [0.66, a + d * 0.2, 0.003]], w * 0.9);
      grow(l_, 0.1, 0.72, -180, 180, 0.0036, 20, 9, 11 + k, { round: true, under: 0.001 }); grow(u_, 0.48, 0.84, -160, 160, 0.0034, 18, 6, 21 + k); c.tie(u_, 0.5, 0.026, 0.0028, DYED, 0.004);
      grow(t_, 0.05, 0.72, m > 0 ? -52 : 10, 122, 0.0044, 16, 12, 14 + k); for (const [a, d, w] of [[20, -36, 0.003], [64, 30, 0.0034], [104, -26, 0.0029]]) { thread(t_, [[0.3, a, 0.005], [0.46, a + d * 0.4, 0.005], [0.62, a + d * 0.6, 0.004], [0.76, a + d, 0.002]], w); thread(c_, [[0.08, a + d * 0.4 + 10, 0.006], [0.18, a + d * 0.7 + 6, 0.005], [0.29, a + d * 0.4 + 12, 0.004], [0.4, a + d * 0.6 + 12, 0.003]], w * 0.9); }
      grow(c_, -0.06, 0.42, 14, 166, 0.0046, 13, 10, 17 + k); for (let i = 0; i < 2; i++) c.tie(c_, 0.27 + i * 0.09, 0.022, 0.003, STRAP, 0.003);
    }
  },
  plate: { f: { ...fin(0x5f5646, 0.97), c: (x, y, z) => mix(0x665d4c, 0x35281b, 0.7 * h1(Math.round(x * 60), Math.round(y * 60 + z * 40))) }, g: fin(0x5d5039, 0.9), way: 'tied', calm: 0x5b5242 },
};

// ---- the hide that heals ---------------------------------------------------
const healing = {
  pad: 0.008, name: 'HEALING HIDE', sleeve: 1.05, price: 820, towns: ['verde', 'kampong', 'marrow'], text: 'A self-regenerating hide. When nobody has hit you for a moment, it closes, and so do you.', deep: 0.007,
  loose: { upperarm: 0.001 }, folds: 0, tint: (b) => (['thigh', 'calf', 'pelvis'].includes(b) ? [0, 0.6, 0] : null), fits: {}, stands: (a) => 0.012 * ss(0.4, 1.4, a),
  look: (C) => ({ base: mix(0x33281f, C.rider, 0.06), dark: 0x1a130e, acc: 0x33281f, legs: mix(0x2a211a, C.rider, 0.06), stuff: [0.6, 0, 1], mask: [0, 0.45, 0.05], patch: 0 }), boot: 0x231b15, trim: 0x352a20,
  build: (c, C) => {
    const hide = mix(0x4a382b, C.rider, 0.07), deep = 0x150f0b, scar = 0x7d6650, young = 0x6b5340, own = dull(C.body), H = fin(hide, 0.56, 0, 0), S = fin(scar, 0.45, 0, 0.05), GUT = fin(own, 0.8);
    // thick skin: it creases across where the body bends, and it is darkest down in the crease. On a chest it lies flat
    const crease = (u, v, n, s = 0) => Math.abs(Math.sin(n * PI * v + 0.9 * Math.sin(u * 5 + s) + 0.5 * Math.sin(u * 13 + s * 2))) ** 0.55, tan = (n, sd, k = 0.7) => ({ ...H, on: (u, v) => mix(mix(hide, deep, k * (1 - crease(u, v, n, sd))), mix(hide, 0x6b5545, 0.6), 0.45 * lump(u * 4, v * 3, sd)) });
    const skin = (part, s0, s1, a0, a1, h, n, cols, rows, sd = 0, { flat = false, ...o } = {}) => c.hard(part, s0, s1, a0, a1, 0.0026, tan(n, sd, flat ? 0.12 : 0.7), { cols, rows, cut: [0.14, 0.14], long: 0.25, bump: (u, v) => (flat ? 0 : h * (crease(u, v, n, sd) - 0.4) * bow(u, 0.4) * bow(v, 0.4)), stay: /^(thigh|upperarm)/.test(part), ...o });
    // a wound that has closed: a welt, pale, with the marks of whatever held it together
    const welt = (part, pts, r, n = 0) => { c.line(part, pts, (t) => r * (0.3 + 0.7 * bow(t, 0.5)), S, 10, 0.62, part !== 'taut'); const at = (t) => { const x = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), f = x - i; return pts[i].map((q, j) => q + (pts[i + 1][j] - q) * f); };
      for (let i = 0; i < n; i++) { const [s, a, o] = at((i + 0.8) / (n + 0.6)), [s1, a1] = at((i + 1.1) / (n + 0.6)), ds = s1 - s, da = (a1 - a) / 300, l = Math.hypot(ds, da) || 1, w = part === 'taut' ? 0.024 : 0.04; c.line(part, [[s - (da / l) * w, a + (ds / l) * w * 300, o - 0.001], [s, a, o + r * 0.6], [s + (da / l) * w, a - (ds / l) * w * 300, o - 0.001]], 0.0019, GUT, 2, 1, part !== 'taut'); } };
    skin('taut', 0.3, 0.62, 22, 158, 0.003, 4, 18, 12, 1); skin('taut', 0.6, 1.16, c.her ? 20 : 31, c.her ? 160 : 149, 0.0022, 4, 20, 14, 2, { cut: [0.05, 0.36], lie: 0.0022, hem: (u, v) => (1 - v) * 0.03 * Math.sin(u * 9 + 1) }); // the back, and over it the shoulder blades in one piece
    skin('torso', 0.31, c.her ? 0.56 : 0.66, 214, 326, 0.0022, 4, 14, 9, 4); skin('snug', c.her ? 0.57 : 0.67, 1.12, 209, 331, 0, 2, 18, 13, 5, { flat: true, cut: [0.3, 0.34], lie: 0.0016 }); for (const a of [0, 180]) skin('torso', 0.3, c.her ? 0.56 : 0.78, a - 31, a + 31, 0.0028, c.her ? 4 : 7, 7, c.her ? 9 : 16, a / 60);
    welt('taut', [[1.04, 126, 0.0062], [0.9, 112, 0.0064], [0.74, 94, 0.0062], [0.58, 82, 0.005], [0.42, 62, 0.004]], 0.005, 10); for (const [k, l] of [[0, 1], [1, 0.8], [2, 0.62]]) welt('taut', [[1.0 - k * 0.02, 44 + k * 9, 0.0058], [0.9 - k * 0.03, 51 + k * 9, 0.006], [0.8 - k * 0.02 + (1 - l) * 0.12, 54 + k * 9, 0.0058]], 0.0034); // one across, sewn; three that nobody sewed
    ply(c, 'taut', 0.36, 0.48, 58, 88, 0.0052, fin(young, 0.45, 0, 0), { cols: 6, rows: 4, rim: 0.003, hem: (u, v) => 0.012 * Math.sin(u * 7) * (v - 0.5) }, (u, v) => mix(young, hide, ss(0.6, 1, Math.max(Math.abs(u * 2 - 1), Math.abs(v * 2 - 1))))); // new, and still thin
    const B = c.belt(0.04, 0.0045, STRAP); c.hang(B, 'front', bevel(0.046, 0.044, 0.008, 0.004), IRON, 0.008);
    for (const [s, m] of SIDES) {
      const u_ = `upperarm_${s}`, l_ = `lowerarm_${s}`, t_ = `thigh_${s}`, c_ = `calf_${s}`, k = m > 0 ? 3 : 8, h = c.her ? 0.002 : 0.0032;
      for (const [w, b0, b1, n, lie] of [[1.05, 0.78, 1.42, 3, 0], [1.2, -0.08, 0.92, 4, c.her ? 0.0015 : 0.003]]) c.pad(m, -w, w, b0, b1, 0.0026, tan(n, k, 0.55), { cols: 12, rows: 10, cut: [0.3, 0.14], long: 0.3, lie, bump: (u, v) => h * (crease(u, v, n, k) - 0.3) * bow(u, 0.4) * bow(v, 0.5) });
      skin(u_, 0.52, 0.86, -130, 130, 0.0024, 4, 13, 9, k); skin(l_, -0.12, 0.2, -100, 100, 0.0028, 4, 10, 9, k + 1, { lie: c.her ? 0 : 0.0022 }); skin(l_, 0.21, 0.71, -160, 160, 0.0024, 5, 15, 12, k + 2, { cut: 0.03, lie: c.her ? 0 : 0.0015 }); c.tie(u_, 0.885, 0.018, 0.0026, GUT, c.her ? 0.0012 : 0.005);
      skin(t_, 0.04, 0.42, m > 0 ? -48 : 16, 118, 0.003, 4, 13, 10, k + 3); skin(t_, 0.41, 0.73, m > 0 ? -38 : 20, 118, 0.0028, 6, 12, 13, k + 4); skin(c_, -0.13, 0.17, 30, 150, 0.0036, 3, 10, 9, k + 5, { cut: [0.36, 0.3], long: 0.35, crown: 0.004 }); skin(c_, 0.17, 0.44, 18, 162, 0.0024, 4, 11, 9, k + 6);
      if (m > 0) { welt(l_, [[0.24, 24, 0.0045], [0.4, 6, 0.0045], [0.56, -14, 0.0045], [0.7, -20, 0.004]], 0.0042, 6); welt(t_, [[0.12, 10, 0.0055], [0.3, 26, 0.0055], [0.46, 34, 0.0055], [0.6, 52, 0.005]], 0.0048, 5); }
      else { for (let i = 0; i < 3; i++) welt(u_, [[0.56 + i * 0.05, -20 + i * 8, 0.0045], [0.68 + i * 0.05, 14 + i * 8, 0.0045], [0.76 + i * 0.05, 44 + i * 8, 0.004]], 0.003); welt(t_, [[0.5, 24, 0.0055], [0.6, 44, 0.0055], [0.7, 66, 0.005]], 0.0045, 4); }
    }
  },
  plate: { f: { ...fin(0x3c2f25, 0.68, 0, 0.1), c: (x, y, z) => mix(0x41332a, 0x1c140f, 0.6 * Math.abs(Math.sin(y * 70 + Math.sin(x * 40) * 0.8 + z * 30)) ** 3) }, g: fin(0x8a7a5e, 0.85), way: 'laced', chest: 0.0098, calm: 0x3b2e25 },
};

export const GROWN = { mycelium, chitin, healing, polymer, bionic };
