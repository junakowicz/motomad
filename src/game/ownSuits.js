import * as THREE from 'three';
import { fin, turn, sheet } from './mold.js';
import { bevel, h1, ss } from './fit.js';

// ---------------------------------------------------------------------------
// Two suits nobody sells, out of the long hauls (`from`: where theirs begins): the
// oilskin off the ship, and what somebody was going to wear on the last lift.
// Same rules and same tools as suits.js, which takes them in.
// ---------------------------------------------------------------------------
const PI = Math.PI, SIDES = [['l', 1], ['r', -1]];
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex(), clamp = (v) => Math.min(1, Math.max(0, v));
const STEEL = fin(0x77746c, 0.45, 0.85, 0.45), IRON = fin(0x3f3c38, 0.55, 0.8, 0.6), BRASS = fin(0x7a5f30, 0.48, 0.8, 0.4), RUBBER = fin(0x1d1b19, 0.93), WOOD = fin(0x4a321d, 0.7);
const chip = (x, y, z) => new THREE.BoxGeometry(x, y, z);

// ---- the oilskin -----------------------------------------------------------
// Cotton with forty coats of linseed oil in it: yellow where it is rubbed, brown where it folds. It is a coat, and it buttons to one side.
const oilskin = {
  pad: 0.007, name: 'THE YELLOW OILSKIN', sleeve: 1.04, from: 'ember', text: 'Nan wore it on the night when the Salt Mercy ran aground, and it is still dry inside. Rain does not cost you any grip in it.', fly: 1, tails: ['oilskin'], deep: 0.006,
  loose: { spine_01: 0.001, upperarm: 0.0015, lowerarm: 0.0015 }, folds: 0, tint: (b) => (b === 'thigh' || b === 'calf' || b === 'pelvis' ? [0, 1, 0] : null), fits: { back: ['spine', 'bottles', 'spanner', 'hump'] }, stands: (a) => 0.012 * ss(0.3, 1.3, a),
  look: (C) => ({ base: mix(0x7f6122, C.rider, 0.04), dark: 0x1b2023, acc: mix(0x7f6122, C.rider, 0.04), legs: 0x23292b, stuff: [0.44, 0, 0.8], mask: [0, 0.35, 0], patch: 0 }), boot: 0x14191a, trim: 0x262a29,
  build: (c, C) => {
    const q = mix(0x8b6b25, C.rider, 0.04), wax = (k, s = 0) => (u, v) => mix(q, 0x33240f, clamp(k + 0.32 * ss(0.12, 0, Math.min(u, 1 - u, v, 1 - v)) + 0.26 * Math.abs(Math.sin(v * 9 + Math.sin(u * 7 + s) * 1.4 + s)) ** 5 + 0.14 * h1(Math.round(u * 12) + s, Math.round(v * 12)))); // brown in every crease, and along every edge
    const F = (k = 0.08, s = 0) => ({ ...fin(q, 0.4), on: wax(k, s) }), Y = { ...fin(q, 0.42), c: (x, y, z) => mix(q, 0x33240f, 0.12 + 0.2 * Math.abs(Math.sin(x * 38 + Math.sin(y * 30) + z * 24)) ** 4) }, HEM = fin(mix(q, 0x33240f, 0.5), 0.5), CORD = { ...fin(0x3a2616, 0.96), on: (u) => (Math.sin(u * 190) > 0 ? 0x442d1a : 0x2c1c10) }, OWN = fin(mix(C.body, 0x2f251a, 0.62), 0.8), LINE = fin(0x7c7052, 0.95), t = 0.0026, W = c.her ? 'snug' : 'taut';
    // the front: one broad side over the other, from the throat to the far hip
    c.hard('snug', 0.33, 1.14, c.her ? 214 : 210, 282, t, F(0.16, 3), { cols: 11, rows: 14, cut: [0.02, 0.2], long: [0.04, 0.2], pin: 1 });
    c.hard('snug', 0.33, 1.15, 244, c.her ? 330 : 334, t, F(0.06, 1), { cols: 13, rows: 16, cut: [0.02, 0.24], long: [0.04, 0.22], pin: 0, lie: 0.0032 });
    // wooden toggles down the edge of it, each in a loop of cod line. On her they stop below the ribs, and one closes the throat
    for (const s of c.her ? [0.385, 0.475] : [0.385, 0.49, 0.6, 0.72, 0.84]) { c.line(W, [[s + 0.012, 236, 0.0055], [s + 0.006, 243, 0.0085], [s, 249.5, 0.0085], [s - 0.006, 243, 0.0085], [s - 0.012, 236, 0.0055]], 0.0016, LINE, 14); c.at(W, s, 250, 0.0075, turn([[0.0008, -0.0135], [0.0036, -0.0125], [0.0046, 0], [0.0036, 0.0125], [0.0008, 0.0135]], 8, 'z'), WOOD); }
    // the yoke over the shoulders, open at the bottom so that it breathes, and so that the water has somewhere to go
    c.hard('taut', c.her ? 0.8 : 0.78, 1.17, 30, 150, 0.0028, F(0.02, 5), { cols: 20, rows: 9, cut: [0, 0.3], long: [0.05, 0.4], lie: (u, v) => 0.001 + 0.005 * (1 - v) ** 2, hem: (u, v) => (1 - v) * 0.035 * Math.abs(Math.sin(u * PI * 3)) });
    c.hard('taut', 0.3, 0.84, 36, 144, t, F(0.14, 7), { cols: 14, rows: 10, cut: [0.06, 0.02], long: 0.2 }); c.line('taut', [[0.31, 90, 0.0042], [0.55, 90, 0.0042], [0.78, 90, 0.0042]], 0.0018, HEM, 14, 0.5);
    for (const [s, m] of SIDES) c.pad(m, -1.12, 1.12, 0, 1.18, 0.0026, F(0.04, 9 + m), { cols: 12, rows: 8, cut: [0.26, 0.1], long: [0.3, 0.2], lie: 0.001 });
    c.gorget(CORD, (a) => 0.014 + 0.012 * ss(0.4, 2.2, a), { out: 0.004 }); // corduroy: the only soft thing on it
    // the belt is a strop off the winch
    c.belt(0.052, 0.003, HEM, -0.028, 0.003); const B = c.belt(0.034, 0.0045, OWN, 0.008, 0.0034); c.hang(B, 'front', turn([[0.0165, -0.003], [0.0205, 0], [0.0165, 0.003], [0.0135, 0], [0.0165, -0.003]], 16, 'z'), BRASS, 0.0095); c.hang(B, 'front', bevel(0.006, 0.036, 0.004, 0.0015), BRASS, 0.011); c.hang(B, [0.9, 0, -0.45], bevel(0.034, 0.05, 0.016, 0.005), WOOD, 0.012); c.hang(B, [0.9, 0, -0.45], bevel(0.036, 0.012, 0.018, 0.003, 0, 0.012, 0), HEM, 0.0125);
    for (const [s, m] of SIDES) {
      const l_ = `lowerarm_${s}`, c_ = `calf_${s}`, t_ = `thigh_${s}`;
      c.hard(l_, -0.13, 0.17, -62, 62, 0.0024, F(0.2, m), { cols: 8, rows: 6, cut: 0.2, long: 0.25 }); // elbows
      c.on(l_, 0.55, 0.735, 0, 360, (u, v) => 0.0032 + 0.0022 * v, Y, { cols: 20, rows: 3, round: true, rim: 0.0034 }); c.tie(l_, 0.63, 0.016, 0.0022, HEM, 0.0052); c.at(l_, 0.63, 40, 0.0085, bevel(0.012, 0.004, 0.018, 0.0015), BRASS);
      // bibs, double at the knee, and boots with the tops turned down
      c.hard(t_, 0.44, 0.93, 28, 152, 0.0046, { ...fin(0x2c3335, 0.5), on: (u, v) => mix(0x2f3739, 0x15191a, 0.5 * Math.abs(Math.sin(v * 11 + Math.sin(u * 5))) ** 4 + 0.4 * ss(0.1, 0, Math.min(u, 1 - u, v, 1 - v))) }, { cols: 10, rows: 9, cut: 0.1, long: 0.15, stay: true });
      c.hard(c_, -0.12, 0.2, 34, 146, 0.0034, { ...fin(0x2a3133, 0.52), on: (u, v) => mix(0x30383a, 0x15191a, 0.45 * ss(0.14, 0, Math.min(u, 1 - u, v, 1 - v)) + 0.3 * Math.abs(Math.sin(v * 13)) ** 4) }, { cols: 9, rows: 6, cut: [0.3, 0.25], long: 0.3, crown: 0.002 });
      c.on(c_, 0.27, 0.37, 0, 360, (u, v) => 0.0068 - 0.0016 * v, { ...fin(0x6f6750, 0.85), c: (x, y, z) => mix(0x7a7158, 0x3a3427, 0.3 + 0.3 * Math.sin(x * 60 + z * 50)) }, { cols: 22, rows: 2, round: true, rim: 0.0036, hem: (u) => 0.012 * Math.sin(u * 2 * PI) });
    }
    c.hard('upperarm_l', 0.56, 0.72, -34, 30, 0.0014, { ...fin(0x5b6a5c, 0.75), on: (u, v) => mix(0x66755f, 0x2f372c, 0.6 * ss(0.12, 0, Math.min(u, 1 - u, v, 1 - v))) }, { cols: 6, rows: 4, cut: 0.12, lie: 0.003 }); // somebody mended it, with what there was
    // the skirt: laid over the seat, and split behind so that you can ride in it. Yellow outside, dark and dry inside
    c.on('taut', 0.03, 0.235, 32, 148, 0.0032, Y, { cols: 18, rows: 6, rim: 0.003, hem: (u) => -0.04 * Math.sin(u * PI) });
    c.fly({ part: 'hips', at: [0, 0.055, -0.063], dir: [0, -0.42, -0.9], len: 0.44, soft: 17, most: 1.15, droop: 0.85, w: 7, clear: null, floor: -0.4 }, (G) => { for (const s of [1, -1]) for (const k of [0, 1]) G.add(sheet((u, v) => { const x = s * (0.012 * v + u * (0.104 + ss(0, 0.5, v) * 0.014 + v * 0.07)), L = 0.44 * (1 - 0.12 * u * u), side = Math.max(0, u - 0.4) / 0.6, d = v * L, edge = ss(0.92, 1, v) * 0.004; return [x, 0.085 - k * 0.0034 - d * 0.42 - side * side * 0.03 + (0.011 * Math.sin(v * 5.5 + u * 2 + s) + 0.006 * Math.sin(u * 11 + s)) * ss(0.12, 0.7, v) - edge * k, -0.056 - 0.01 * ss(0, 0.2, v) - d * 0.9 + side * side * 0.07 * (1 - v * 0.4) + 0.005 * Math.sin(u * 11 + v * 3) * ss(0, 0.3, v)]; }, 9, 8), k ? fin(0x2a2118, 0.9) : { ...Y, c: (x, y, z) => mix(q, 0x33240f, 0.12 + 0.24 * Math.abs(Math.sin(x * 44 + z * 9)) ** 5 + 0.3 * ss(-0.4, -0.46, z)) }); });
  },
  plate: { f: fin(0x4b5357, 0.55, 0.75, 0.6), g: fin(0x8a7d5e, 0.92), way: 'tied', chest: 0.0098, on: 0.0066, yoke: 0.0072 },
};

// ---- the spare suit --------------------------------------------------------
// It does not blow up like a balloon when the air goes: a tube runs down every limb, and when the tube fills, it pulls the lacing
// tight and the whole suit with it. Cut for somebody who was never called up.
const lastlift = {
  pad: 0.006, name: 'THE SPARE SUIT', sleeve: 1.03, from: 'gantry', text: 'An unused space suit. The last lift had twelve suits but only eleven seats. It presses back when you are hit, so stuns do not last as long.', deep: 0.012,
  loose: {}, folds: 0, tint: (b, t) => ((b === 'lowerarm' && t > 0.62) || b === 'neck_01' ? [0, 1, 0] : null), fits: { back: ['spanner', 'cape', 'bottles'] }, stands: (a) => 0.012 * ss(0.4, 1.4, a),
  look: (C) => ({ base: mix(0x5b5e50, C.rider, 0.1), dark: 0x23241f, acc: mix(0x5b5e50, C.rider, 0.1), legs: 0x23241f, stuff: [0.55, 0.05, 0.6], mask: [0, 0.45, 0], patch: 0 }), boot: 0x2b2a24, trim: 0x3a3a31,
  build: (c, C) => {
    const q = mix(0x676a5a, C.rider, 0.1), cloth = (k, s = 0) => ({ ...fin(q, 0.56), on: (u, v) => mix(q, 0x22231d, clamp(k + 0.35 * ss(0.12, 0, Math.min(u, 1 - u)) + 0.16 * Math.abs(Math.sin(v * 17 + s + Math.sin(u * 6))) ** 4)) }), DARK = fin(0x2a2b26, 0.8), HOSE = fin(0x33352f, 0.62), LACE = fin(0xa49b80, 0.92), OWN = fin(mix(C.body, 0x2a2622, 0.18), 0.6), WEB = fin(0x4d4a3a, 0.9), RED = fin(0x6e2419, 0.6);
    // a tube with its lacing: along `part` at angle a, from s0 to s1, n crossings, w degrees to either side
    const tubed = (part, s0, s1, a, n, w, r = 0.0058, bend = null, off = 0.004) => { const g = (s) => a + (bend ? bend((s - s0) / (s1 - s0)) : 0), at = (t) => s0 + (s1 - s0) * t, stay = /^(thigh|upperarm|lowerarm|calf)/.test(part); c.on(part, s0, s1, a - w, a + w, 0.0012, DARK, { cols: 3, rows: 8, rim: 0.001, stay: /^thigh/.test(part) }); c.line(part, Array.from({ length: 6 }, (_, i) => [at(i / 5), g(at(i / 5)), off]), r, HOSE, 16, 0.8, stay); for (const k of [1, -1]) c.line(part, Array.from({ length: n + 1 }, (_, i) => [at(0.02 + 0.96 * i / n), g(at(i / n)) + (i % 2 ? k : -k) * w * 0.92, i % 2 ? 0.0032 : 0.0032]).flatMap((p, i, L) => (i < L.length - 1 ? [p, [(p[0] + L[i + 1][0]) / 2, (p[1] + L[i + 1][1]) / 2, off + r * 0.86]] : [p])), 0.00125, LACE, n * 4, 1, stay); };
    // the trunk: four panels and a long zip down the back, under a flap
    c.both('taut', 0.31, 1.13, 33, 84, 0.0022, cloth(0.05, 1), { cols: 8, rows: 12, cut: [0.06, 0.24], long: [0.1, 0.3], pin: 1 }); c.hard('taut', 0.35, 1.17, 85.5, 94.5, 0.0034, DARK, { cols: 3, rows: 12, cut: [0.3, 0.2], long: 0.06 }); c.line('taut', [[0.37, 90, 0.0058], [0.7, 90, 0.0058], [1.14, 90, 0.0058]], 0.0016, STEEL, 20, 0.5);
    if (c.her) c.hard('snug', 0.56, 1.1, 213, 327, 0.0022, cloth(0.04, 4), { cols: 16, rows: 12, cut: [0.18, 0.34], long: [0.2, 0.3] }); else c.both('taut', 0.62, 1.12, 210, 268.6, 0.0022, cloth(0.04, 4), { cols: 8, rows: 9, cut: [0.14, 0.34], long: [0.2, 0.3], pin: 1 });
    c.hard('torso', 0.31, c.her ? 0.53 : 0.59, 226, 314, 0.0022, cloth(0.18, 6), { cols: 12, rows: 6, cut: [0.06, 0.12], long: 0.3 });
    for (const a of [2, 178]) tubed('torso', 0.3, 0.92, a, 14, 13, 0.0062, null, 0.0045);
    // where the air goes in: on the belly, well below the ribs. Red is out
    c.rig('torso', 0.43, 270, 0.003, [[bevel(0.092, 0.012, 0.05, 0.004), STEEL], ...[-1, 1].flatMap((x) => [[turn([[0.0135, 0.004], [0.0135, 0.013], [0.0115, 0.016], [0.0085, 0.016], [0.0085, 0.009], [0.0005, 0.009]], 14).translate(x * 0.024, 0, 0), x > 0 ? RED : IRON], [turn([[0.0152, 0.007], [0.0168, 0.0085], [0.0152, 0.01]], 14).translate(x * 0.024, 0, 0), BRASS]]), [bevel(0.02, 0.004, 0.008, 0.0015, 0, 0.008, -0.017), BRASS]]);
    c.line('torso', [[0.42, 289, 0.012], [0.39, 312, 0.013], [0.38, 336, 0.012], [0.41, 354, 0.009]], 0.0062, HOSE, 22); // round to the tube on that side
    // the straps that were to hold him in the seat: over both shoulders and down the back, with a ring to lift him by
    if (!c.her) { const cloth = ['taut', 0.3, 1.18, 20, 160]; c.sash(1, 0.03, 0.0028, WEB, { low: [0.13, 0.04], over: 0.36, gap: 0.0074, cloth: [...cloth, 0.0056] }); c.sash(-1, 0.03, 0.0028, WEB, { low: [0.13, 0.04], over: 0.36, gap: 0.0108, cloth: [...cloth, 0.0088] }); } // over a bust a strap would hang in the air: hers go down the back only
    else c.both('taut', 0.34, 1.16, 52, 62, 0.0028, WEB, { cols: 3, rows: 14, cut: 0, lie: 0.0026 }); c.rig('taut', 0.86, 90, 0.0105, [[bevel(0.052, 0.004, 0.05, 0.002), WEB], [turn([[0.0145, -0.0022], [0.0172, 0], [0.0145, 0.0022], [0.0122, 0], [0.0145, -0.0022]], 16).translate(0, 0.0045, 0), STEEL]]);
    const B = c.belt(0.042, 0.0036, WEB, 0.004, 0.003); c.hang(B, 'front', bevel(0.05, 0.036, 0.007, 0.003), STEEL, 0.0085); c.hang(B, 'front', bevel(0.02, 0.022, 0.0085, 0.002), RED, 0.0095);
    // the ring the helmet would have gone on, low round the neck
    c.gorget(fin(0x6c6e6c, 0.36, 0.9, 0.25), () => 0.011, { out: 0.0065 });
    for (const [s, m] of SIDES) {
      const u_ = `upperarm_${s}`, l_ = `lowerarm_${s}`, t_ = `thigh_${s}`, c_ = `calf_${s}`;
      c.pad(m, -1.0, 1.0, 0.04, 1.02, 0.0022, cloth(0.08, 2 + m), { cols: 10, rows: 7, cut: [0.28, 0.16], long: [0.3, 0.2] }); c.pad(m, -0.5, 0.5, 0.34, 0.62, 0.0014, OWN, { cols: 6, rows: 2, cut: 0.05, lie: 0.0024 });
      tubed(u_, 0.5, 0.97, 8, 7, 24, 0.0052); tubed(l_, 0.05, 0.56, 8, 8, 26, 0.005); c.on(l_, 0.6, 0.665, 0, 360, 0.0042, STEEL, { cols: 18, rows: 1, round: true, rim: 0.0034 }); c.on(l_, 0.672, 0.7, 0, 360, 0.003, DARK, { cols: 16, rows: 1, round: true, rim: 0.0024 });
      c.hard(l_, -0.1, 0.16, -70, -24, 0.0026, DARK, { cols: 4, rows: 4, cut: 0.3, long: 0.35 });
      tubed(t_, 0.13, 0.96, 4, 11, 17, 0.0062); tubed(c_, 0.05, 0.42, 4, 6, 20, 0.0055);
      c.hard(t_, 0.1, 0.8, 30, 122, 0.0044, cloth(0.06, 8 + m), { cols: 9, rows: 10, cut: [0.14, 0.12], long: 0.2, stay: true });
      c.hard(c_, -0.12, 0.19, 40, 140, 0.003, { ...fin(0x3b3c33, 0.7), on: (u, v) => mix(0x45463b, 0x1d1e19, 0.7 * Math.abs(Math.sin(v * 12)) ** 6 + 0.4 * ss(0.12, 0, Math.min(u, 1 - u))) }, { cols: 9, rows: 6, cut: [0.32, 0.3], long: 0.3, crown: 0.002 });
      c.tie(c_, 0.44, 0.02, 0.0026, WEB, 0.0016);
    }
    c.at('thigh_r', 0.42, 66, 0.004, bevel(0.05, 0.006, 0.086, 0.002), fin(0x8b8262, 0.85)); for (let i = 0; i < 4; i++) c.at('thigh_r', 0.42, 66, 0.0074, chip(0.034 - (i === 3 ? 0.014 : 0), 0.0006, 0.003).translate(i === 3 ? 0.007 : 0, 0, -0.026 + i * 0.014), fin(0x2b2820, 0.9)); c.tie('thigh_r', 0.36, 0.014, 0.0022, WEB, 0.0024); // the list of what to do, in order. Nobody ever ticked anything off
  },
  plate: { f: fin(0x6a6c68, 0.48, 0.8, 0.4), g: fin(0xa49b80, 0.92), way: 'laced', chest: 0.0072, on: 0.0098, yoke: 0.0052 },
};

export const OWNED = { oilskin, lastlift };
