import * as THREE from 'three';
import { Mold, fin, loft, tube, sheet } from './mold.js';

// ---------------------------------------------------------------------------
// What lives around the settlements. Each animal is a handful of moulded parts
// on pivots, nose down +z, feet on y = 0. The shapes are built once and shared.
// ---------------------------------------------------------------------------
const ball = (r, x, y, z) => new THREE.SphereGeometry(r, 10, 8).translate(x, y, z);
const noise = (x, y, z) => Math.sin(x * 61 + z * 37) * Math.sin(y * 53 - z * 71);

const MAKE = {
  coyote(P) {
    const coat = fin((x, y, z) => (y < 0.47 ? 0xd0b88e : y > 0.62 + noise(x, y, z) * 0.02 ? 0x6e5940 : noise(x, y, z) > 0.25 ? 0x9a7f5e : 0xb0946c), 0.96), tan = fin(0xb88f5e, 0.96), eye = fin(0xffb040, 0.2, 0, 0, 1.2);
    P('body', null, [0, 0, 0]).add(loft([[-0.45, 0, 0.58, 0.035, 0.05], [-0.38, 0, 0.575, 0.088, 0.115], [-0.2, 0, 0.56, 0.092, 0.115], [0.02, 0, 0.545, 0.105, 0.14], [0.22, 0, 0.55, 0.108, 0.165], [0.36, 0, 0.6, 0.082, 0.12], [0.42, 0, 0.63, 0.05, 0.07]], { seg: 22, sub: 4 }), coat);
    const H = P('head', 'body', [0, 0.63, 0.33]);
    H.add(loft([[-0.06, 0, -0.03, 0.08, 0.105], [0.06, 0, 0.06, 0.072, 0.092], [0.15, 0, 0.145, 0.07, 0.074], [0.22, 0, 0.165, 0.066, 0.064], [0.285, 0, 0.145, 0.036, 0.039], [0.38, 0, 0.128, 0.024, 0.026], [0.415, 0, 0.128, 0.012, 0.014]], { seg: 18, sub: 4 }), fin((x, y, z) => (z > 0.402 ? 0x100c0a : y < 0.125 && z > 0.12 ? 0xb5a283 : z > 0.26 ? 0xb88f5e : noise(x, y, z) > 0.2 ? 0x947a5a : 0xb0946c), 0.94));
    for (const s of [1, -1]) { H.add(loft([[0, 0, 0, 0.034, 0.014], [0.06, 0, -0.004, 0.026, 0.01], [0.125, 0, -0.008, 0.003, 0.003]], { axis: 'y', seg: 10, sub: 2 }).rotateZ(-s * 0.22).translate(s * 0.045, 0.205, 0.17), tan); H.add(ball(0.0085, s * 0.043, 0.178, 0.262), eye); }
    P('tail', 'body', [0, 0.6, -0.43]).add(tube([[0, 0.01, 0.03], [0, -0.05, -0.1], [0, -0.17, -0.2], [0, -0.3, -0.25]], (t) => 0.026 + 0.034 * Math.sin(Math.min(1, t * 1.15) * Math.PI) + (t > 0.98 ? -0.022 : 0), 18, 10), fin((x, y) => (y < -0.23 ? 0x2a2018 : 0x9a7f5e), 0.97));
    for (const [n, x, y, z, r] of [['fl', 0.072, 0.5, 0.25, 0.046], ['fr', -0.072, 0.5, 0.25, 0.046], ['bl', 0.07, 0.53, -0.32, 0.068], ['br', -0.07, 0.53, -0.32, 0.068]]) {
      const back = n[0] === 'b', kz = back ? -0.05 : -0.02;
      P(n, 'body', [x, y, z]).add(loft([[0.05, 0, 0, r * 0.7, r * 1.25], [-0.06, 0, back ? 0.01 : 0, r * 0.75, r * 1.2], [-0.16, 0, 0, r * 0.5, r * 0.65], [-0.27, 0, kz, 0.021, 0.027]], { axis: 'y', seg: 12, sub: 3 }), tan);
      P(`${n}2`, n, [0, -0.26, kz]).add(loft([[0.015, 0, 0, 0.02, 0.027], [-0.1, 0, 0.004, 0.0145, 0.018], [y * -1 + 0.29, 0, 0.012, 0.016, 0.02], [y * -1 + 0.275, 0, 0.03, 0.024, 0.036], [y * -1 + 0.26, 0, 0.032, 0.021, 0.034]], { axis: 'y', seg: 10, sub: 2 }), tan);
    }
  },
  lizard(P) {
    const hide = fin((x, y, z) => (y < 0.09 ? 0xa39160 : Math.sin(z * 34 + noise(x, y, z) * 1.5) > 0.45 ? 0x2c2a1c : noise(x * 2, y, z) > 0.35 ? 0x9a8a4c : 0x5f5d38), 0.62), claw = fin(0x17130d, 0.5);
    P('body', null, [0, 0, 0]).add(loft([[-0.3, 0, 0.135, 0.055, 0.05], [-0.2, 0, 0.14, 0.085, 0.065], [0, 0, 0.145, 0.115, 0.078], [0.16, 0, 0.155, 0.095, 0.07], [0.27, 0, 0.175, 0.058, 0.054]], { seg: 22, sub: 5 }), hide);
    const H = P('head', 'body', [0, 0.17, 0.25]);
    H.add(loft([[-0.02, 0, 0, 0.056, 0.052], [0.1, 0, 0.035, 0.044, 0.042], [0.17, 0, 0.045, 0.054, 0.042], [0.25, 0, 0.038, 0.04, 0.03], [0.34, 0, 0.03, 0.02, 0.016], [0.36, 0, 0.029, 0.008, 0.008]], { seg: 16, sub: 4 }), hide);
    for (const s of [1, -1]) H.add(ball(0.012, s * 0.044, 0.066, 0.2), fin(0xe0a030, 0.15, 0, 0, 0.8));
    P('tail', 'body', [0, 0.135, -0.27]).add(loft([[0.03, 0, 0, 0.056, 0.05], [-0.14, 0, -0.03, 0.042, 0.042], [-0.32, 0, -0.07, 0.028, 0.03]], { seg: 14, sub: 5 }), hide);
    P('tail2', 'tail', [0, -0.068, -0.31]).add(loft([[0.02, 0, 0, 0.029, 0.031], [-0.2, 0, -0.03, 0.016, 0.018], [-0.46, 0, -0.045, 0.003, 0.004]], { seg: 12, sub: 6 }), hide);
    for (const [n, s, z] of [['fl', 1, 0.16], ['fr', -1, 0.16], ['bl', 1, -0.2], ['br', -1, -0.2]]) {
      const L = P(n, 'body', [s * 0.075, 0.14, z]); L.add(tube([[0, 0, 0], [s * 0.1, 0.025, z > 0 ? -0.02 : 0.03], [s * 0.15, -0.05, 0], [s * 0.155, -0.125, 0.02]], (t) => 0.03 - t * 0.014, 12, 8), hide);
      for (const a of [-0.5, 0, 0.5]) L.add(tube([[s * 0.155, -0.126, 0.02], [s * 0.155 + Math.sin(a + s * 0.3) * 0.05, -0.13, 0.03 + Math.cos(a) * 0.05]], 0.006, 2, 5), claw);
    }
  },
  rat(P) {
    const fur = fin((x, y, z) => (y < 0.055 ? 0x8a7c68 : noise(x * 3, y * 2, z * 3) > 0.15 ? 0x3a322b : 0x4d4238), 0.95), pink = fin(0xb07a6c, 0.6);
    P('body', null, [0, 0, 0]).add(loft([[-0.17, 0, 0.075, 0.03, 0.035], [-0.1, 0, 0.095, 0.066, 0.07], [0, 0, 0.09, 0.06, 0.064], [0.1, 0, 0.08, 0.044, 0.048], [0.14, 0, 0.082, 0.034, 0.036]], { seg: 16, sub: 4 }), fur);
    const H = P('head', 'body', [0, 0.085, 0.12]); H.add(loft([[-0.01, 0, 0, 0.034, 0.036], [0.05, 0, 0.008, 0.034, 0.034], [0.1, 0, -0.002, 0.018, 0.018], [0.128, 0, -0.006, 0.006, 0.007]], { seg: 14, sub: 4 }), fur); H.add(ball(0.007, 0, -0.005, 0.129), pink);
    for (const s of [1, -1]) { H.add(new THREE.SphereGeometry(0.024, 12, 8).scale(1, 1, 0.3).translate(s * 0.03, 0.04, 0.03), pink); H.add(ball(0.0075, s * 0.024, 0.02, 0.075), fin(0xff5030, 0.15, 0, 0, 1.6)); }
    P('tail', 'body', [0, 0.07, -0.16]).add(tube([[0, 0, 0.02], [0.01, -0.03, -0.1], [-0.02, -0.055, -0.2], [0.02, -0.058, -0.32]], (t) => 0.011 - t * 0.009, 16, 6), pink);
    for (const [n, s, z] of [['fl', 1, 0.08], ['fr', -1, 0.08], ['bl', 1, -0.1], ['br', -1, -0.1]]) P(n, 'body', [s * 0.042, 0.06, z]).add(tube([[0, 0.01, 0], [s * 0.01, -0.025, z > 0 ? 0.004 : 0.014], [s * 0.01, -0.052, 0.002], [s * 0.01, -0.056, 0.03]], (t) => (z > 0 ? 0.013 : 0.021) * (1 - t * 0.7), 8, 6), pink);
  },
  scorpion(P) { // whatever leaked into the salt gave it a second tail
    const shell = { ...fin(0, 0.38, 0.1), c: (x, y, z) => (noise(x, y, z) > 0.3 ? 0x8a4a22 : y > 0.24 ? 0x4a2614 : 0x6b3618) }, limbs = fin(0x54301a, 0.45), acid = fin(0x6fd01e, 0.2, 0, 0, 1.1), black = fin(0x120c08, 0.35);
    const B = P('body', null, [0, 0, 0]); B.add(loft([[0.02, 0, 0.19, 0.13, 0.06], [0.14, 0, 0.195, 0.14, 0.066], [0.25, 0, 0.185, 0.1, 0.05], [0.29, 0, 0.18, 0.06, 0.03]], { seg: 20, sub: 3 }), shell);
    for (let i = 0; i < 5; i++) { const z = 0.03 - i * 0.075, r = 0.142 - Math.abs(i - 1.4) * 0.012; B.add(loft([[z + 0.01, 0, 0.19, r * 0.9, 0.055], [z - 0.03, 0, 0.195, r, 0.07], [z - 0.072, 0, 0.19, r * 0.95, 0.062], [z - 0.08, 0, 0.19, r * 0.8, 0.045]], { seg: 20, sub: 2 }), shell); }
    for (const [x, y, z] of [[0.022, 0.25, 0.17], [-0.022, 0.25, 0.17], [0.07, 0.22, 0.25], [-0.07, 0.22, 0.25], [0.05, 0.262, -0.05], [-0.06, 0.262, -0.13], [0.02, 0.268, -0.2]]) B.add(ball(z > 0.1 ? 0.014 : 0.02, x, y, z), acid);
    for (const s of [1, -1]) {
      const C = P(s > 0 ? 'cl' : 'cr', 'body', [s * 0.1, 0.18, 0.22]); C.add(tube([[0, 0, 0], [s * 0.15, 0.03, 0.05], [s * 0.17, 0.02, 0.2]], (t) => 0.03 + t * 0.008, 12, 8), limbs);
      C.add(loft([[0.17, s * 0.17, 0.02, 0.035, 0.035], [0.25, s * 0.165, 0.02, 0.075, 0.055], [0.33, s * 0.18, 0.02, 0.055, 0.045], [0.45, s * 0.2, 0.02, 0.018, 0.02], [0.52, s * 0.165, 0.02, 0.004, 0.005]], { seg: 14, sub: 4 }), shell); P(s > 0 ? 'cl2' : 'cr2', s > 0 ? 'cl' : 'cr', [s * 0.13, 0.02, 0.29]).add(loft([[0, 0, 0, 0.026, 0.03], [0.1, -s * 0.03, 0, 0.018, 0.02], [0.2, s * 0.015, 0, 0.004, 0.005]], { seg: 10, sub: 4 }), black);
      for (let i = 0; i < 4; i++) { const f = 0.55 - i * 0.42; P(`${s > 0 ? 'l' : 'r'}${i}`, 'body', [s * 0.11, 0.17, 0.15 - i * 0.08]).add(tube([[0, 0, 0], [s * 0.14, 0.13, f * 0.14], [s * 0.27, 0.05, f * 0.26], [s * 0.36, -0.165, f * 0.36]], (t) => 0.021 - t * 0.015, 16, 7), limbs); }
      let up = 'body', at = [s * 0.05, 0.2, -0.33]; // tail in links, curling up and over
      for (let i = 0; i < 5; i++) { const n = `${s > 0 ? 'a' : 'b'}${i}`, r = 0.046 - i * 0.004; P(n, up, at).add(loft([[0.015, 0, 0, r * 0.7, r * 0.7], [-0.04, 0, 0, r, r], [-0.105, 0, 0, r * 0.92, r * 0.92], [-0.13, 0, 0, r * 0.6, r * 0.6]], { seg: 12, sub: 2 }), shell); up = n; at = [0, 0, -0.12]; }
      const T = P(s > 0 ? 'sa' : 'sb', up, at); T.add(new THREE.SphereGeometry(0.046, 14, 10).scale(1, 1, 1.25).translate(0, 0, -0.045), acid); T.add(tube([[0, 0, -0.085], [0, 0.03, -0.14], [0, 0.085, -0.155]], (t) => 0.018 * (1 - t * 0.92), 8, 7), black);
    }
  },
  eel(P) {
    const skin = fin((x, y, z) => (y < -0.028 ? 0x8f9a72 : noise(x * 2, y, z * 2) > 0.3 ? 0x3c4a34 : 0x1f2b27), 0.16, 0.1), glow = fin(0x4ff0d8, 0.2, 0, 0, 2.4), fan = fin(0x2f4a44, 0.35), W = [0.066, 0.078, 0.078, 0.072, 0.062, 0.05, 0.036, 0.02, 0.004], L = 0.19;
    let up = null, at = [0, 0, 0]; P('body', null, at); up = 'body'; at = [0, 0.085, 0.55];
    const H = P('head', up, at); H.add(loft([[-0.02, 0, 0, 0.064, 0.062], [0.09, 0, 0.006, 0.066, 0.056], [0.18, 0, 0.004, 0.046, 0.036], [0.245, 0, -0.002, 0.02, 0.016]], { seg: 16, sub: 4 }), skin); H.add(loft([[0.02, 0, -0.045, 0.05, 0.02], [0.14, 0, -0.052, 0.036, 0.014], [0.21, 0, -0.045, 0.014, 0.007]], { seg: 12, sub: 3 }), fin(0x8f9a72, 0.3));
    for (const s of [1, -1]) { H.add(ball(0.015, s * 0.045, 0.034, 0.13), glow); for (let i = 0; i < 4; i++) H.add(tube([[s * (0.03 - i * 0.004), -0.012, 0.15 + i * 0.02], [s * (0.03 - i * 0.004), -0.04, 0.155 + i * 0.02]], (t) => 0.005 * (1 - t * 0.9), 2, 5), fin(0xe8e0c8, 0.3)); }
    for (let i = 0; i < 8; i++) { const n = `s${i}`, S = P(n, up, i ? [0, 0, -L] : at); S.add(loft([[0.02, 0, 0, W[i], W[i] * 1.02], [-L * 0.5, 0, 0, (W[i] + W[i + 1]) / 2, (W[i] + W[i + 1]) / 2], [-L - 0.02, 0, 0, W[i + 1], W[i + 1] * 1.02]], { seg: 16, sub: 3 }), skin); for (const s of [1, -1]) if (i < 7) S.add(ball(0.013 - i * 0.001, s * W[i] * 0.93, 0.012, -L * 0.45), glow); if (i) S.add(sheet((u, v) => [0, W[i] * 0.8 + v * 0.05 * (1 - (i === 7 ? u : 0)), -u * L], 4, 2), fan); up = n; }
  },
  duck(P) {
    const grey = fin((x, y, z) => (z > 0.1 ? 0x4b2f1f : z < -0.17 ? 0x15161a : noise(x * 2, y * 2, z * 2) > 0.1 ? 0x8f8a80 : 0xa49e92), 0.85), head = fin((x, y, z) => (z < 0.075 ? (z < 0.05 ? 0x4b2f1f : 0xd8d2c4) : 0x14432c), 0.42, 0.25);
    P('body', null, [0, 0, 0]).add(loft([[-0.3, 0, 0.03, 0.045, 0.01], [-0.22, 0, 0.018, 0.055, 0.03], [-0.1, 0, 0, 0.085, 0.072], [0.04, 0, -0.008, 0.092, 0.085], [0.15, 0, 0.004, 0.066, 0.064], [0.2, 0, 0.016, 0.038, 0.04]], { seg: 18, sub: 4 }), grey);
    const H = P('head', 'body', [0, 0.016, 0.17]);
    H.add(loft([[-0.01, 0, 0, 0.038, 0.04], [0.08, 0, 0.02, 0.025, 0.027], [0.14, 0, 0.034, 0.036, 0.037], [0.185, 0, 0.034, 0.034, 0.034], [0.215, 0, 0.028, 0.014, 0.016]], { seg: 14, sub: 4 }), head);
    H.add(loft([[0.2, 0, 0.025, 0.014, 0.013], [0.25, 0, 0.018, 0.019, 0.008], [0.285, 0, 0.016, 0.017, 0.005], [0.292, 0, 0.016, 0.007, 0.003]], { seg: 12, sub: 2 }), fin(0xc98a1e, 0.5));
    const wing = (s, w, c0, c1, f) => [sheet((u, v) => [s * u * w, 0.012 * Math.sin(u * 3), (0.5 - v) * (c0 + (c1 - c0) * u) - u * u * 0.03 - 0.01], 8, 5), f];
    for (const [n, s] of [['wl', 1], ['wr', -1]]) {
      P(n, 'body', [s * 0.06, 0.045, 0.05]).add(...wing(s, 0.24, 0.2, 0.19, fin((x, y, z) => (z < -0.075 ? (Math.abs(x) > 0.08 ? 0x2a4a9a : 0xd8d2c4) : 0x7b756b), 0.8)));
      P(`${n}2`, n, [s * 0.235, 0.008, -0.01]).add(...wing(s, 0.3, 0.19, 0.05, fin((x, y, z) => (z < -0.05 || Math.abs(x) > 0.2 ? 0x2b2826 : 0x6d675e), 0.8)));
    }
  },
};
const SIZE = { coyote: 1.12, lizard: 1.5, duck: 1.55, rat: 1.75, scorpion: 1.55, eel: 1.15 };
// y, r: where to aim and how forgiving. v: metres a second. gait: metres a stride. stop: how long it
// dithers. hp: hits it takes. mean: every nth one turns on you. roll, lift: how it lies when dead.
export const BODY = {
  coyote: { y: 0.55, r: 0.42, v: 5.2, gait: 1.9, stop: 0.55, hp: 1, mean: 3, roll: 1.5, lift: 0.1, cry: 'yelp' },
  lizard: { y: 0.2, r: 0.42, v: 4.1, gait: 0.8, stop: 0.9, hp: 1, mean: 0, roll: 2.9, lift: 0.24, cry: 'yelp' },
  rat: { y: 0.14, r: 0.38, v: 4, gait: 0.55, stop: 0.55, hp: 1, mean: 0, roll: 2.9, lift: 0.14, cry: 'squeak' },
  scorpion: { y: 0.32, r: 0.48, v: 2.9, gait: 0.6, stop: 0.6, hp: 2, mean: 2, roll: 2.9, lift: 0.36, cry: 'crack' },
  eel: { y: 0.15, r: 0.46, v: 3.6, gait: 1.1, stop: 0.4, hp: 1, mean: 3, roll: 1.4, lift: 0, hop: 1.1, cry: 'crack' },
  duck: { y: 0, r: 0.52, v: 4, hp: 1, cry: 'quack' },
};

// one mould, many animals
export class Herd {
  constructor(kind, mat) {
    this.kind = kind; this.spec = []; const molds = {};
    MAKE[kind]((name, up, at) => { this.spec.push([name, up, at]); return (molds[name] = new Mold({ worn: true })); });
    this.mesh = Object.fromEntries(Object.entries(molds).filter(([, m]) => m.parts.length).map(([n, m]) => [n, m.mesh(mat)]));
  }
  make() {
    const group = new THREE.Group(), p = {}; group.scale.setScalar(SIZE[this.kind]);
    for (const [n, up, at] of this.spec) { const o = (p[n] = new THREE.Group()); o.position.set(...at); if (this.mesh[n]) o.add(this.mesh[n].clone()); (up ? p[up] : group).add(o); }
    group.rotation.order = 'YXZ'; return { group, p };
  }
  dispose() { for (const m of Object.values(this.mesh)) m.geometry.dispose(); }
}

// phase in strides, run 0..1, t seconds
export function poseBeast(kind, p, { phase = 0, run = 0, t = 0, glide = 0 }) {
  const w = phase * Math.PI * 2, S = Math.sin;
  if (kind === 'coyote') { // bounding: hind pair, then fore pair, the back flexing between
    const still = 1 - run; p.body.rotation.x = S(w) * 0.09 * run; p.body.position.y = Math.max(0, S(w + 0.7)) * 0.09 * run;
    for (const [n, o, k] of [['fl', 0, 1], ['fr', 0.5, 1], ['bl', 2.7, -1], ['br', 3.15, -1]]) { const a = S(w + o); p[n].rotation.x = a * 0.85 * run; p[`${n}2`].rotation.x = (0.35 + Math.max(0, Math.cos(w + o)) * 1.1) * run * (k > 0 ? 1 : 0.85); }
    p.head.rotation.x = -S(w) * 0.12 * run + run * 0.22 + still * S(t * 1.3) * 0.08; p.head.rotation.y = still * S(t * 2.1) * 0.5; p.tail.rotation.x = run * 0.75 + S(w + 1) * 0.15 * run; p.tail.rotation.y = still * S(t * 3) * 0.2;
  } else if (kind === 'lizard') { // the whole spine swings with the feet
    p.body.rotation.y = S(w) * 0.17 * run; p.head.rotation.y = -S(w) * 0.2 * run + (1 - run) * S(t * 1.7) * 0.45; p.head.rotation.x = -(1 - run) * 0.22; p.tail.rotation.y = -S(w - 0.7) * 0.42 * run + (1 - run) * S(t) * 0.1; p.tail2.rotation.y = -S(w - 1.7) * 0.6 * run + (1 - run) * S(t - 1) * 0.2;
    for (const [n, o, s] of [['fl', 0, 1], ['br', 0, -1], ['fr', Math.PI, -1], ['bl', Math.PI, 1]]) { p[n].rotation.y = -s * S(w + o) * 0.6 * run; p[n].rotation.z = s * Math.max(0, Math.cos(w + o)) * 0.4 * run; }
  } else if (kind === 'rat') {
    p.body.rotation.x = S(w) * 0.13 * run; p.body.position.y = Math.max(0, S(w)) * 0.03 * run; p.head.rotation.x = (1 - run) * (S(t * 9) * 0.06 - 0.15); p.head.rotation.y = (1 - run) * S(t * 2.6) * 0.4; p.tail.rotation.y = S(w * 0.5 + 1) * 0.35;
    for (const [n, o] of [['fl', 0], ['fr', 0.4], ['bl', 2.8], ['br', 3.2]]) p[n].rotation.x = S(w + o) * 0.95 * run;
  } else if (kind === 'scorpion') { // tetrapods below, two tails weighing you up above
    p.body.position.y = Math.abs(S(w * 2)) * 0.012 * run;
    for (const [c, s] of [['l', 1], ['r', -1]]) { for (let i = 0; i < 4; i++) { const o = (i + (s > 0 ? 0 : 1)) % 2 ? Math.PI : 0; p[c + i].rotation.y = s * S(w + o) * 0.32 * run; p[c + i].rotation.z = s * Math.max(0, Math.cos(w + o)) * 0.3 * run; }
      const C = s > 0 ? 'cl' : 'cr'; p[C].rotation.y = -s * (0.1 + S(t * 2.3 + s) * 0.14); p[C].rotation.x = -0.12 - S(t * 1.9 + s) * 0.1; p[`${C}2`].rotation.y = s * (0.12 + Math.max(0, S(t * 5 + s)) * 0.3); const b = s > 0 ? 'a' : 'b'; for (let i = 0; i < 5; i++) { p[b + i].rotation.x = (i ? 0.52 : 0.62) + S(t * 2.4 + i * 0.5 + s) * 0.05; if (!i) p[b + i].rotation.y = -s * 0.32 + S(t * 1.6) * 0.08; } p[s > 0 ? 'sa' : 'sb'].rotation.x = 0.35; }
  } else if (kind === 'eel') { const k = 0.35 + run * 0.65; p.head.rotation.y = -S(w) * 0.2 * k; for (let i = 0; i < 8; i++) p[`s${i}`].rotation.y = S(w - i * 0.85) * (0.24 + i * 0.035) * k; p.body.rotation.y = S(w + 0.6) * 0.14 * k; p.body.position.y = 0;
  } else { const f = S(w) * (1 - glide); for (const [n, s] of [['wl', 1], ['wr', -1]]) { p[n].rotation.z = s * (0.12 + f * 0.85); p[`${n}2`].rotation.z = s * (-0.1 + S(w - 0.9) * 0.6 * (1 - glide)); } p.body.position.y = -f * 0.035; }
}
