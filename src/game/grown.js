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
  pad: 0.008, name: 'CHITIN SHELL', sleeve: 1.05, price: 760, towns: ['marrow', 'gullport', 'verde'], text: 'A suit of overlapping shell plates. It gives a great deal of armour, but the armour mends only half as fast.', deep: 0.008,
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
  pad: 0.009, name: 'BIONIC HARNESS', sleeve: 1.05, price: 1150, towns: ['gantry', 'neon', 'bitomer'], text: 'Artificial muscles and metal joints over your own. After a hit, your armour starts to mend sooner.', deep: 0.008,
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
  pad: 0.008, name: 'CAST POLYMER', sleeve: 1.05, price: 880, towns: ['monomer', 'bitomer', 'tomorrow'], text: 'A suit cast in one piece. The first time all your armour is gone, it closes and gives some of it back.', deep: 0.008,
  loose: {}, folds: 0, tint: () => null, fits: { shoulders: ['ruff', 'pelt'] }, stands: (a) => 0.014 * ss(0.4, 1.4, a),
  look: (C) => ({ base: mix(0x3d3325, C.rider, 0.08), dark: 0x231c13, acc: 0x3d3325, stuff: [0.45, 0, 0.6], mask: [0, 0.35, 0], patch: 0 }), boot: 0x2c251b, trim: 0x3f3626,
  build: (c, C) => {
    const tea = mix(0x6a5d44, C.rider, 0.06), old = 0x33261a, own = dull(mix(C.body, tea, 0.25)), P = fin(tea, 0.4, 0, 0), B = fin(mix(0x33291c, C.rider, 0.05), 0.55, 0, 0.1), RESIN = fin(0x15130f, 0.28, 0.1, 0.05), t = 0.005;
    // the colour of old resin: brown at the rims, where it was thin, and in the channels
    const cast = (k = () => 0, base = tea) => ({ ...P, on: (u, v) => { const e = Math.max(Math.abs(u * 2 - 1), Math.abs(v * 2 - 1)); return mix(mix(base, old, Math.min(1, 0.55 * ss(0.78, 1, e) + k(u, v))), 0x2a1f13, 0.25 * lump(u * 3, v * 3, 3) ** 2); } });
    const folds = (n, k, h) => (u, v) => k + h * Math.abs(Math.sin(n * PI * v)) ** 0.6, dark = (n) => (u, v) => mix(B.c, 0x17110b, 0.55 * (1 - Math.abs(Math.sin(n * PI * v))));
    const pleat = (part, s0, s1, a0, a1, n, cols, o = {}) => ply(c, part, s0, s1, a0, a1, folds(n, 0.0012, 0.0028), B, { cols, rows: n * 2, rim: 0.002, ...o }, dark(n));
    const groove = (u, w = 0.055) => Math.exp(-(((u - 0.5) / w) ** 2)), channel = { bump: (u) => -0.0036 * groove(u), crown: 0.0025 };
    // The plates: hexagons side by side, each cast by itself and none quite like the next, with the dark of the lining between them. They
    // are as large as a palm is deep on the chest, the back and the thighs, and get smaller where a limb does
    const tone = (id) => mix(mix(tea, 0x7d6f52, 0.6 * h1(id, 4)), old, h1(id, 10) > 0.93 ? 0.7 : 0.5 * h1(id, 9) ** 2), hex = (own2 = () => 0, dark2 = () => 0) => ({ ...P, on: (e, id, a, s) => { const q = mix(mix(tone(id), own, own2(a, s, id)), RESIN.c, dark2(a, s, id)); return e === 2 ? 0x0c0a07 : e === 1 ? mix(q, 0x8a7a5a, 0.2) : mix(q, old, 0.25 * h1(id, 6 + a)); } });
    const cell = c.her ? 0.031 : 0.036, side = (a, m = 270) => Math.abs(((a - m + 540) % 360) - 180), lost = (i, j) => h1(j * 97 + i, 12) > 0.982; // one or two have come off
    // the back: broad over the shoulder blades, narrow at the waist. Black ones down the middle are what it thinks with
    c.comb('taut', [0.3, 1.15, 90], t, hex((a, s) => (s < 0.44 ? 0.85 : 0), (a, s) => (s > 0.44 && side(a, 90) < 4 ? 0.9 : 0)), { size: cell, grow: (s) => 0.8 + 0.2 * ss(0.4, 0.7, s), on: (a, s, x, i, j) => (side(a, 90) < 34 + 24 * ss(0.36, 0.72, s) - 22 * ss(0.92, 1.12, s) && !lost(i, j) ? 1 : 0) });
    if (c.her) c.hard('snug', 0.58, 1.12, 212, 328, t, cast((u) => 0.45 * groove(u, 0.04)), { cols: 18, rows: 13, cut: [0.32, 0.36], long: [0.3, 0.28], bump: (u) => -0.0018 * groove(u, 0.04), crown: 0.002 }); // hers is one smooth casting, and the honeycomb goes round it
    c.comb('taut', [0.31, c.her ? 0.575 : 1.12, 270], t, hex(), { size: cell, grow: (s) => 0.78 + 0.22 * ss(0.5, 0.75, s), on: (a, s) => (side(a) < (c.her ? 46 : 33 + 28 * ss(0.5, 0.72, s) - 20 * ss(1.0, 1.14, s)) ? 1 : 0) });
    for (const a of [0, 180]) if (c.her) c.comb('torso', [0.31, 0.82, a], t, hex(), { size: 0.026, on: (b, s) => (side(b, a) < 27 - 12 * ss(0.55, 0.8, s) ? 1 : 0) }); else pleat('torso', 0.3, 0.84, a - 30, a + 30, 9, 4);
    pleat('torso', 0.2, 0.285, 0, 360, 2, 24, { round: true }); const L = c.belt(0.034, 0.004, B); c.hang(L, 'front', bevel(0.05, 0.04, 0.009, 0.004), P, 0.008);
    for (const [s, m] of SIDES) {
      const u_ = `upperarm_${s}`, l_ = `lowerarm_${s}`, t_ = `thigh_${s}`, c_ = `calf_${s}`, taper = (q, g) => Math.min(1.12, Math.max(0.68, g));
      c.comb(m, [-1.35, 1.35, -0.08, 1.72], t, hex((a, b) => 0.85 * ss(1.0, 0.8, b)), { size: c.her ? 0.027 : 0.031, on: (a, b) => (Math.abs(a) < 1.3 - 0.55 * ss(0.4, -0.1, b) - 0.35 * ss(1.1, 1.7, b) ? 1 : 0), lie: c.her ? 0.001 : 0.002 });
      c.comb(u_, [0.5, 0.88, 0], t, hex(), { size: c.her ? 0.024 : 0.029, grow: taper, on: (a) => (side(a, 0) < 118 ? 1 : 0), stay: true });
      pleat(l_, -0.1, 0.13, -180, 180, 3, 14, { round: true }); c.hard(l_, -0.12, 0.13, -46, 46, t, cast(), { cols: 7, rows: 5, cut: [0.4, 0.35], long: 0.35, crown: 0.005 });
      c.comb(l_, [0.15, 0.71, 0], t, hex(() => 0, (a, q) => (m > 0 && q > 0.28 && q < 0.62 && side(a, 20) < 12 ? 0.9 : 0)), { size: c.her ? 0.022 : 0.027, grow: taper, on: (a) => (side(a, 0) < 135 ? 1 : 0) });
      c.comb(t_, [0.05, 0.72, 68], t, hex(), { size: cell, grow: taper, on: (a, q, x, i, j) => (side(a, m > 0 ? 35 : 68) < (m > 0 ? 82 : 50) - 14 * ss(0.5, 0.72, q) - 12 * ss(0.16, 0.05, q) && !lost(i, j + 7) ? 1 : 0), stay: true }); pleat(t_, 0.73, 0.83, 10, 128, 2, 8);
      c.hard(c_, -0.13, 0.15, 34, 146, t, cast(), { cols: 10, rows: 6, cut: [0.4, 0.35], long: 0.35, crown: 0.006 }); c.comb(c_, [0.165, 0.45, 90], t, hex(), { size: c.her ? 0.024 : 0.028, grow: taper, on: (a) => (side(a, 90) < 74 ? 1 : 0) });
    }
  },
  plate: { f: fin(0x564a35, 0.4, 0, 0.42), g: fin(0x2a241b, 0.5, 0.1, 0.1), way: 'slab' },
};

// ---- mycelium --------------------------------------------------------------
const mycelium = {
  pad: 0.007, name: 'MYCELIUM FELT', sleeve: 1.05, price: 460, towns: ['mothercap', 'pinehollow', 'lowwater'], text: 'An old jacket with a fungus growing through it. More of your life comes back after every ride.', deep: 0.007,
  loose: { upperarm: 0.0015, thigh: 0.001 }, folds: 0, fits: {}, stands: (a) => 0.012 * ss(0.4, 1.4, a),
  // how much has grown where: most on the chest, the back, the forearms, the thighs and the shins, least where it bends
  tint: (b, t, side, n, p) => { const k = side === '_l' ? 0 : 4, l = lump(p.x * 9, p.y * 9 + p.z * 7, 2 + k), at = (lo, hi) => bow((t - lo) / (hi - lo), 0.6) * (t > lo && t < hi ? 1 : 0); const m = b === 'lowerarm' ? at(0.02, 0.86) * (0.4 + 0.65 * l) : b === 'upperarm' ? at(0.42, 1.0) * (0.3 + 0.65 * l) + 0.55 * ss(0.3, 0, t) : b === 'thigh' ? at(-0.05, 0.86) * (0.14 + 0.6 * l + 0.5 * n.z) : b === 'calf' ? at(-0.02, 0.6) * (0.12 + 0.55 * l + 0.5 * n.z) : b === 'pelvis' ? 0.12 : b === 'neck_01' || b === 'head' || b === 'hand' || b === 'foot' || b === 'ball' ? 0 : b === 'clavicle' ? 0.14 + 0.4 * l + 0.6 * Math.max(0, n.z) : clamp(0.06 + 0.8 * l + (b === 'spine_03' ? 0.4 : 0.1) * n.z); return [0, 0, clamp(m)]; },
  look: (C) => ({ base: mix(0x3a2b1d, C.rider, 0.08), dark: 0x1d150e, acc: 0x3a2b1d, shirt: mix(0x6e6550, C.rider, 0.05), stuff: [0.78, 0, 0.9], mask: [0, 0.4, 0.05], patch: 0, grown: 1 }), boot: 0x2b2016, trim: 0x3b2f21,
  build: (c, C) => {
    const own = dull(C.body, 0.24), DYED = fin(own, 0.9), her = c.her;
    // what it is made of: threads, cream where they are young and thick, brown towards the ends and where they are old
    const FIBRE = { ...fin(0x8f8466, 1.2), // rougher than 1: too fine to be made of cubes (voxel.js)
      on: (k, e, id) => mix(mix(k ? 0x857a5c : 0x9c9174, 0x584a36, 0.75 * h1(id, 3) ** 1.6), 0x453726, k ? 0.3 * Math.abs(e * 2 - 1) ** 3 : 0.55 * e ** 2) };
    const run = (part, s0, s1, n, cords, o = {}) => c.threads(part, s0, s1, FIBRE, { n, cords, stay: /^(thigh|upperarm)/.test(part), ...o });
    // brackets, the size of a coin to half a palm: what the bark had on it when they cut it. Whoever wears it has dipped their rims
    const shelf = (R) => sheet((u, v) => { const a = (u - 0.5) * PI * 1.12, t = v * 2, k = t <= 1 ? t : 2 - t, r = R * k * (1 + 0.07 * Math.sin(u * 17)); return [Math.sin(a) * r, Math.cos(a) * r * 0.86 - 0.004, (t <= 1 ? 1 : -1) * R * 0.1 * (1 - k * k) - 0.16 * R * k * k + 0.05 * R * Math.sin(u * 13) * k]; }, 9, 8).rotateX(-1.3), zones = grid(9, 8, (u, v) => { const k = v <= 0.5 ? v * 2 : 2 - v * 2; return v > 0.5 ? 0x4a3f2e : k > 0.74 ? own : [0x2a1f15, 0x463423, 0x33261a, 0x54422d, 0x3a2b1d][Math.min(4, Math.floor(k * 5.2))]; }, 0, 0);
    const BRACKET = { ...fin(0x5b4530, 0.85), c: zones }, front = her ? 'snug' : 'torso';
    // her chest: one smooth skin of felt from the ribs to the collar, thin at its edges, where it goes over into what has grown round it
    if (her) { const at = (u, v) => { const x = u + 0.05 * Math.sin(v * 17 + 1) * Math.sin(v * 7), y = v + 0.05 * Math.sin(u * 19) * Math.sin(u * 8 + 1); return 1.8 * ss(0, 0.22, x) * ss(1, 0.78, x) * ss(0, 0.2, y) * ss(1, 0.76, y) - 0.4; }, lie = (u, v) => { const k = at(u, v); return 0.0015 + (k < 0 ? k * 0.012 : 0.001 + 0.003 * Math.min(1, k) ** 0.6); }, tone = mix(0x605845, C.rider, 0.05); // r 1.6: felt, with the threads of the suit running on over it (kitMat, rider.js)
      ply(c, 'snug', 0.5, 1.1, 208, 332, lie, fin(0x5a503c, 1.6), { cols: 18, rows: 14, rim: 0, grown: true }, (u, v) => mix(mix(0x443824, tone, ss(-0.1, 0.8, at(u, v))), 0x453a28, 0.2 * h1(Math.round(u * 70), Math.round(v * 9)))); }
    for (const [s, a, r] of [[0.74, 127, 0.024], [0.84, 115, 0.031], [0.86, 136, 0.028], [0.97, 124, 0.038], [0.56, 66, 0.022], [0.64, 57, 0.027]]) c.at('taut', s, a, 0.004, shelf(r), BRACKET);
    const B = c.belt(0.04, 0.0045, STRAP); c.hang(B, 'front', bevel(0.046, 0.044, 0.008, 0.004), IRON, 0.008);
    // the back: two old cords up from the belt either side of the spine, one round each side, and everything that has come out of them since
    run('taut', 0.27, 1.2, 96, [[[0.27, 78], [0.46, 70], [0.68, 76], [0.88, 62], [1.12, 54]], [[0.27, 104], [0.5, 112], [0.72, 101], [0.92, 110], [1.16, 122]], [[0.3, 40], [0.52, 46], [0.76, 36], [0.96, 44]], [[0.3, 142], [0.5, 134], [0.74, 146], [0.94, 134]], [[0.68, 76], [0.78, 90], [0.92, 110]]], { seed: 3, long: [0.07, 0.2] });
    // the front: up from the belt over the belly and round the chest to the collar. On her it goes round and leaves the chest itself alone
    const belly = [[[0.27, 246], [0.4, 238], [0.52, 247], [0.62, her ? 226 : 236]], [[0.27, 292], [0.38, 301], [0.5, 291], [0.6, her ? 314 : 304]], [[0.4, 238], [0.46, 262], [0.5, 291]]];
    if (her) { run('torso', 0.27, 0.6, 60, belly, { seed: 5, long: [0.05, 0.13] }); run('snug', 0.55, 1.22, 36, [[[0.6, 206], [0.8, 200], [0.98, 214], [1.14, 236]], [[0.6, 334], [0.8, 340], [0.98, 326], [1.14, 304]]], { seed: 7, long: [0.04, 0.09], loose: 0, on: (s, a) => Math.abs(a - 270) > 58 - 30 * ss(0.94, 1.12, s) }); }
    else run('torso', 0.27, 1.2, 112, [...belly, [[0.62, 236], [0.74, 214], [0.92, 218], [1.1, 240]], [[0.6, 304], [0.76, 327], [0.92, 320], [1.12, 298]], [[0.92, 218], [0.86, 246], [0.74, 262]], [[0.76, 327], [0.7, 300], [0.78, 282]]], { seed: 5, long: [0.06, 0.17] });
    for (const [s, m] of SIDES) {
      const u_ = `upperarm_${s}`, l_ = `lowerarm_${s}`, t_ = `thigh_${s}`, c_ = `calf_${s}`, k = m > 0 ? 0 : 6; if (m < 0) for (const [a, b, r] of [[270, 0.24, 0.03], [330, 0.36, 0.027], [300, 0.46, 0.022]]) c.at(u_, b, a, 0.004, shelf(r), BRACKET);
      c.tie(u_, 0.5, 0.026, 0.0028, DYED, 0.002);
      run(u_, 0.16, 0.98, 34, [[[0.2, 30], [0.42, 50], [0.7, 24], [0.96, 40]], [[0.24, 250], [0.5, 232], [0.74, 262], [0.95, 246]]], { seed: 11 + k, long: [0.04, 0.12] });
      run(l_, 0.02, 0.78, 34, [[[0.02, 40], [0.24, 12], [0.48, 34], [0.76, 4]], [[0.04, 210], [0.3, 236], [0.52, 204], [0.76, 228]]], { seed: 23 + k, long: [0.04, 0.12] });
      run(t_, 0.04, 0.94, 50, [[[0.08, 26], [0.3, 44], [0.55, 22], [0.78, 58], [0.94, 82]], [[0.14, 96], [0.36, 82], [0.6, 104], [0.92, 92]], [[0.3, 44], [0.42, 66], [0.6, 104]], ...(m > 0 ? [[[0.12, 320], [0.4, 300], [0.66, 316], [0.88, 286]]] : [[[0.4, 254], [0.6, 268], [0.9, 250]]])], { seed: 31 + k, long: [0.06, 0.17] });
      run(c_, -0.02, 0.44, 28, [[[-0.02, 76], [0.14, 60], [0.3, 78], [0.44, 64]], [[0, 112], [0.2, 128], [0.42, 108]]], { seed: 43 + k, long: [0.04, 0.11] }); for (let i = 0; i < 2; i++) c.tie(c_, 0.27 + i * 0.09, 0.022, 0.003, STRAP, 0.003);
    }
  },
  plate: { f: { ...fin(0x5f5646, 0.97), c: (x, y, z) => mix(0x665d4c, 0x35281b, 0.7 * h1(Math.round(x * 60), Math.round(y * 60 + z * 40))) }, g: fin(0x5d5039, 0.9), way: 'tied', calm: 0x5b5242 },
};

// ---- the hide that heals ---------------------------------------------------
const healing = {
  pad: 0.008, name: 'HEALING HIDE', sleeve: 1.05, price: 820, towns: ['verde', 'kampong', 'marrow'], text: 'A living hide that closes its own holes. When nobody has hit you for a moment, it gives you life back.', deep: 0.007,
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
