import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, rbox } from './mold.js';
import { growth, nerve, learner, CYCLE } from './bitoGuns.js';
import { openwide, falsealarm, jointcustody, twoweeks, pullup, OWN } from './ownGuns.js';
import { matchstick, thetaxman, whitenoise, peckingorder, brinedog, thelull, thunderhead, hearthbreaker, OLD } from './oldRelics.js';

// ---------------------------------------------------------------------------
// Sidearms of the wasteland. Origin in the palm, barrel down +z, sights +y,
// metres. Moving parts are separate meshes so an action can cycle; `hold` tells
// the arm solver how the thing is carried, `kick` how it fights back.
// ---------------------------------------------------------------------------

// side profile (z, y) cut from plate w thick, edges broken; holes are profiles
export function plate(w, pts, b = 0.0025, holes = [], x = 0) {
  const path = (P, C) => { const s = new C(); P.forEach(([z, y, r], i) => {
    if (!r) { if (i) s.lineTo(z, y); else s.moveTo(z, y); return; } // rounded corner
    const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length], u = [a[0] - z, a[1] - y], v = [c[0] - z, c[1] - y], lu = Math.hypot(...u), lv = Math.hypot(...v), q = Math.min(r, lu * 0.49, lv * 0.49);
    const p0 = [z + (u[0] / lu) * q, y + (u[1] / lu) * q], p1 = [z + (v[0] / lv) * q, y + (v[1] / lv) * q]; if (i) s.lineTo(...p0); else s.moveTo(...p0); s.quadraticCurveTo(z, y, ...p1); }); s.closePath(); return s; };
  const S = path(pts, THREE.Shape); for (const h of holes) S.holes.push(path(h, THREE.Path));
  const g = new THREE.ExtrudeGeometry(S, { depth: Math.max(0.001, w - 2 * b), bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 5 });
  return g.translate(0, 0, -(w - 2 * b) / 2).rotateY(-Math.PI / 2).translate(x, 0, 0);
}
export const hollow = (z0, z1, R, r, y, seg = 18) => turn([[r, z1 - 0.02], [r, z1 - 0.0015], [r + 0.0015, z1], [R - 0.0015, z1], [R, z1 - 0.0015], [R, z0], [0.001, z0]], seg, 'z').translate(0, y, 0);
export const screw = (K, f, x, y, z, r = 0.0035) => K.add(turn([[r, 0], [r, 0.0014], [r * 0.7, 0.002], [0.0005, 0.002]].map(([a, b]) => [a, b * Math.sign(x)]), 8).translate(x, y, z), f);

const blued = fin(0x2b2e33, 0.34, 0.9, 0.16), park = fin(0x34363a, 0.55, 0.75, 0.24), bare = fin(0x8f9298, 0.28, 0.95, 0.2), black = fin(0x141518, 0.5, 0.35, 0.06), poly = fin(0x1a1b1e, 0.68, 0.05, 0.02),
  wood = { ...fin(0, 0.48, 0, 0.02), c: (x, y, z) => (Math.sin((y * 0.9 + z * 0.35) * 900 + Math.sin(z * 90) * 2) > 0.2 ? 0x5a3418 : 0x46260f) }, brass = fin(0xb98a3c, 0.28, 0.95, 0.12), olive = fin(0x4b5236, 0.62, 0.25, 0.34), tape = fin(0x6f6a5c, 0.85), leather = fin(0x3c2816, 0.8),
  lens = fin(0xff3018, 0.2, 0, 0, 3.5);

const pistol = (P, lv, tint) => {
  const F = P('body'), y = 0.062;
  // frame: dust cover, guard, raked grip
  F.add(plate(0.023, [[0.118, y - 0.004], [0.118, y - 0.017, 0.004], [0.052, y - 0.02], [0.047, 0.005, 0.01], [0.012, 0.001, 0.008], [0.004, 0.012], [-0.018, -0.068, 0.006], [-0.06, -0.06, 0.008], [-0.042, 0.018], [-0.055, 0.036, 0.008], [-0.062, 0.046, 0.004], [-0.046, y - 0.004]], 0.0028, [[[0.0445, 0.04, 0.008], [0.04, 0.0095, 0.009], [0.016, 0.0065, 0.008], [0.011, 0.038, 0.006]]]), park);
  F.add(plate(0.031, [[0.0, 0.02, 0.006], [-0.017, -0.058, 0.006], [-0.052, -0.05, 0.006], [-0.036, 0.022, 0.006]], 0.004), wood);
  for (const s of [1, -1]) { screw(F, bare, s * 0.0152, 0.012, -0.018); screw(F, bare, s * 0.0152, -0.044, -0.033); }
  F.add(plate(0.004, [[0.034, 0.04], [0.03, 0.02, 0.004], [0.025, 0.019], [0.027, 0.04]], 0.001), bare); // trigger
  F.add(rbox(0.006, 0.006, 0.03, 0.002, 0.0135, 0.046, -0.012), bare); F.add(rbox(0.005, 0.007, 0.02, 0.002, 0.0135, 0.044, 0.03), bare);
  F.add(rbox(0.026, 0.012, 0.045, 0.003, 0, -0.068, -0.041, -0.2), blued);
  const B = P('barrel'); B.add(hollow(0.0, 0.142, 0.0085, 0.0056, y + 0.012), bare);
  const S = P('slide'); // rounded top, serrations, ejection port, sights
  S.add(plate(0.027, [[0.132, y - 0.003], [0.136, y + 0.004, 0.003], [0.136, y + 0.022, 0.006], [0.02, y + 0.026], [-0.05, y + 0.026, 0.006], [-0.056, y + 0.006], [-0.052, y - 0.003]], 0.0055), blued);
  for (let i = 0; i < 8; i++) S.add(rbox(0.0282, 0.02, 0.0018, 0.0006, 0, y + 0.01, -0.047 + i * 0.0042, 0.12), black);
  S.add(rbox(0.012, 0.012, 0.032, 0.002, -0.0085, y + 0.0185, 0.034), black); S.add(turn([[0.0135, -0.006], [0.0145, 0], [0.0095, 0.003]], 16, 'z').translate(0, y + 0.012, 0.135), bare);
  S.add(rbox(0.0035, 0.008, 0.012, 0.001, 0, y + 0.03, 0.124), black); S.add(rbox(0.018, 0.008, 0.009, 0.0015, 0, y + 0.029, -0.044), black); S.add(rbox(0.002, 0.002, 0.001, 0.0004, 0, y + 0.0325, 0.1178), fin(0xfff0c8, 0.4, 0, 0, 1.5));
  const H = P('hammer', [0, y - 0.004, -0.055]); H.add(plate(0.008, [[-0.052, y - 0.008], [-0.062, y + 0.014, 0.003], [-0.071, y + 0.017], [-0.069, y + 0.009], [-0.06, y - 0.008]], 0.0015), bare);
  let mz = 0.145; if (lv >= 2) { S.add(plate(0.029, [[0.139, y - 0.006], [0.139, y + 0.026, 0.004], [0.186, y + 0.026, 0.004], [0.186, y - 0.006, 0.004]], 0.004, [], 0), park); for (const z of [0.153, 0.167]) S.add(rbox(0.016, 0.006, 0.006, 0.001, 0, y + 0.024, z), black); S.add(turn([[0.0075, 0], [0.0085, 0.0012]], 12, 'z').translate(0, y + 0.012, 0.186), black); mz = 0.19; }
  if (lv >= 3) { S.add(plate(0.026, [[-0.032, y + 0.024], [-0.034, y + 0.052, 0.005], [-0.012, y + 0.052, 0.005], [-0.004, y + 0.024]], 0.003), black); S.add(rbox(0.018, 0.017, 0.002, 0.0006, 0, y + 0.041, -0.0075), fin(0x2a1010, 0.1, 0.5)); S.add(rbox(0.004, 0.004, 0.001, 0.0004, 0, y + 0.041, -0.006), lens); F.add(plate(0.022, [[-0.02, -0.062], [-0.03, -0.112, 0.004], [-0.068, -0.103, 0.004], [-0.056, -0.055]], 0.003), bare); }
  if (tint) S.add(rbox(0.0285, 0.004, 0.06, 0.001, 0, y + 0.002, 0.075), tint);
  return { muzzle: [0, y + 0.012, mz], eject: [-0.016, y + 0.02, 0.034], hold: { reach: 0.5, drop: -0.015, in: 0.055, cant: 0.06 }, kick: { z: 0.034, p: 0.3, r: 0.07, w: 24, d: 0.5, body: 0.35, shell: 'brass', flash: 0.75, cyc: 0.07 } };
};

const smg = (P, lv, tint) => {
  const F = P('body'), y = 0.07;
  F.add(plate(0.036, [[0.13, y + 0.02, 0.004], [-0.1, y + 0.02, 0.006], [-0.106, y - 0.014, 0.004], [-0.04, y - 0.022], [0.13, y - 0.02, 0.004]], 0.0035), park); // pressed steel box
  for (const z of [-0.07, -0.01, 0.05, 0.11]) F.add(rbox(0.0375, 0.044, 0.004, 0.0015, 0, y - 0.001, z), black); // weld ribs
  F.add(plate(0.026, [[0.062, y - 0.018], [0.056, 0.004, 0.009], [0.014, 0.0, 0.008], [0.004, 0.012], [-0.012, -0.074, 0.006], [-0.05, -0.068, 0.007], [-0.04, 0.02], [-0.05, y - 0.018]], 0.003, [[[0.054, y - 0.026, 0.006], [0.048, 0.012, 0.008], [0.019, 0.009, 0.008], [0.013, y - 0.026, 0.006]]]), poly);
  for (let i = 0; i < 6; i++) F.add(rbox(0.0275, 0.003, 0.03, 0.001, 0, 0.0 - i * 0.0105, -0.0215 - i * 0.0022, -0.2), black);
  F.add(plate(0.005, [[0.038, y - 0.02], [0.032, 0.018, 0.004], [0.027, 0.018], [0.03, y - 0.02]], 0.001), bare);
  // vented shroud over the barrel
  F.add(hollow(0.125, 0.262, 0.0195, 0.0135, y + 0.002), blued); for (let r = 0; r < 6; r++) for (let i = 0; i < 4; i++) { const a = r * 1.047 + (i % 2) * 0.52; F.add(turn([[0.0045, 0], [0.0045, 0.0008], [0.0005, 0.001]], 9, 'y').translate(0, 0.0192, 0).rotateZ(a).translate(0, y + 0.002, 0.15 + i * 0.027), fin(0x050505, 0.9)); }
  F.add(hollow(0.12, lv >= 3 ? 0.3 : 0.285, 0.0085, 0.0056, y + 0.002), bare); let mz = 0.288;
  if (lv >= 3) { F.add(plate(0.03, [[0.262, y - 0.013, 0.004], [0.262, y + 0.017, 0.004], [0.312, y + 0.017, 0.004], [0.312, y - 0.013, 0.004]], 0.003, [[[0.274, y - 0.006], [0.274, y + 0.01], [0.283, y + 0.01], [0.283, y - 0.006]], [[0.291, y - 0.006], [0.291, y + 0.01], [0.3, y + 0.01], [0.3, y - 0.006]]]), park); mz = 0.316; }
  // magazine forward of the guard, taped to a spare
  if (lv < 3) { const L = lv === 2 ? 0.17 : 0.13; F.add(plate(0.02, [[0.108, y - 0.018], [0.108 + L * 0.16, y - L, 0.004], [0.07 + L * 0.16, y - L - 0.004, 0.004], [0.07, y - 0.018]], 0.003), blued); F.add(plate(0.0225, [[0.107 + L * 0.06, y - L * 0.45], [0.107 + L * 0.1, y - L * 0.68], [0.07 + L * 0.1, y - L * 0.7], [0.069 + L * 0.06, y - L * 0.47]], 0.002), tape); }
  else { F.add(turn([[0.001, -0.024], [0.05, -0.024], [0.054, -0.02], [0.054, 0.02], [0.05, 0.024], [0.001, 0.024]], 26).translate(0, y - 0.082, 0.094), blued); F.add(rbox(0.024, 0.045, 0.04, 0.004, 0, y - 0.034, 0.09), blued); for (let i = 0; i < 5; i++) F.add(turn([[0.03, 0], [0.036, 0.002]], 20).translate(0.0245, y - 0.082, 0.094), black); }
  // wire stock folded along the left side, sling loop
  F.add(tube([[0.0205, y + 0.008, -0.098], [0.025, y + 0.01, -0.02], [0.025, y + 0.01, 0.09], [0.024, y - 0.012, 0.1], [0.025, y - 0.014, 0.0], [0.0205, y - 0.01, -0.098]], 0.0028, 30, 6), bare);
  F.add(rbox(0.02, 0.018, 0.012, 0.002, 0, y + 0.026, 0.118), black); F.add(rbox(0.004, 0.012, 0.004, 0.001, 0, y + 0.036, 0.118), bare); F.add(rbox(0.024, 0.014, 0.01, 0.002, 0, y + 0.025, -0.088), black);
  F.add(rbox(0.001, 0.016, 0.05, 0.0004, -0.0183, y + 0.006, 0.045), fin(0x060606, 0.9)); if (lv >= 3) { F.add(rbox(0.026, 0.026, 0.045, 0.004, 0, y + 0.036, -0.02), black); F.add(rbox(0.004, 0.004, 0.001, 0.0004, 0, y + 0.038, 0.003), lens); }
  const B = P('bolt'); B.add(rbox(0.004, 0.012, 0.046, 0.0015, -0.0182, y + 0.006, 0.046), bare); B.add(rod([-0.018, y + 0.012, 0.062], [-0.036, y + 0.014, 0.062], 0.0042, 8), bare); B.add(turn([[0.001, -0.007], [0.0065, -0.005], [0.0065, 0.005], [0.001, 0.007]], 10).translate(-0.04, y + 0.014, 0.062), black);
  if (tint) F.add(hollow(0.2, 0.207, 0.0205, 0.02, y + 0.002), tint);
  return { muzzle: [0, y + 0.002, mz], eject: [-0.022, y + 0.01, 0.045], hold: { reach: 0.43, drop: -0.03, in: 0.05, cant: 0.12 }, kick: { z: 0.017, p: 0.075, r: 0.045, w: 34, d: 0.42, body: 0.12, shell: 'brass', flash: 0.6, cyc: 0.05 } };
};

const scatter = (P, lv, tint) => {
  const F = P('body'), y = 0.07;
  F.add(plate(0.04, [[0.085, y + 0.024, 0.003], [-0.045, y + 0.026, 0.01], [-0.078, y + 0.008, 0.008], [-0.072, y - 0.028, 0.006], [0.085, y - 0.028, 0.004]], 0.004), blued); // receiver, scroll plate
  F.add(plate(0.0415, [[0.06, y + 0.012, 0.004], [-0.03, y + 0.014, 0.006], [-0.03, y - 0.016, 0.006], [0.06, y - 0.016, 0.004]], 0.001), fin(0x5b5a55, 0.4, 0.9, 0.4)); for (const s of [1, -1]) for (const [zz, yy] of [[0.045, 0.006], [-0.018, -0.008]]) screw(F, bare, s * 0.0208, y + yy, zz, 0.005);
  F.add(plate(0.012, [[0.056, y - 0.026], [0.05, 0.004, 0.01], [0.012, 0.002, 0.009], [0.008, y - 0.026]], 0.002, [[[0.049, y - 0.03, 0.006], [0.044, 0.009, 0.008], [0.018, 0.008, 0.008], [0.015, y - 0.03, 0.006]]]), blued); F.add(plate(0.005, [[0.036, y - 0.024], [0.03, 0.017, 0.004], [0.026, 0.018], [0.029, y - 0.024]], 0.001), bare);
  F.add(plate(0.034, [[0.004, 0.052], [0.006, 0.02, 0.01], [-0.02, -0.052, 0.012], [-0.062, -0.058, 0.012], [-0.05, 0.01, 0.02], [-0.074, y + 0.006, 0.01], [-0.066, y + 0.004], [-0.06, y - 0.024]], 0.009), wood); F.add(plate(0.0365, [[-0.012, -0.022], [-0.02, -0.045], [-0.062, -0.049], [-0.056, -0.026]], 0.002), leather); // sawn grip, leather wrap
  for (const x of [0.0165, -0.0165]) F.add(hollow(0.08, 0.4, 0.0152, 0.0115, y + 0.012), blued).parts.at(-1).translate(x, 0, 0);
  F.add(rbox(0.008, 0.006, 0.31, 0.0015, 0, y + 0.027, 0.24), blued); F.add(turn([[0.001, 0.004], [0.004, 0], [0.001, -0.004]], 8, 'z').translate(0, y + 0.033, 0.39), brass); F.add(hollow(0.08, 0.31, 0.0135, 0.009, y - 0.016), park);
  for (const z of lv >= 3 ? [0.19, 0.3, 0.375] : lv === 2 ? [0.3, 0.375] : [0.3]) F.add(plate(0.068, [[z, y + 0.03, 0.006], [z + 0.012, y + 0.03, 0.006], [z + 0.012, z > 0.32 ? y - 0.004 : y - 0.032, 0.006], [z, z > 0.32 ? y - 0.004 : y - 0.032, 0.006]], 0.002), park);
  const U = P('pump'); U.add(loft([[0.135, 0, y - 0.018, 0.022, 0.017, 0.8], [0.15, 0, y - 0.018, 0.026, 0.021, 0.8], [0.26, 0, y - 0.018, 0.026, 0.021, 0.8], [0.275, 0, y - 0.018, 0.021, 0.016, 0.8]], { seg: 20, sub: 2 }), wood); for (let i = 0; i < 8; i++) U.add(loft([[0.157 + i * 0.013, 0, y - 0.018, 0.0272, 0.0222, 0.8], [0.162 + i * 0.013, 0, y - 0.018, 0.0272, 0.0222, 0.8]], { seg: 18, sub: 1 }), fin(0x2c170a, 0.6)); for (const s of [1, -1]) U.add(rbox(0.003, 0.006, 0.11, 0.001, s * 0.0195, y - 0.012, 0.09), bare);
  if (lv >= 3) for (let i = 0; i < 4; i++) { F.add(turn([[0.001, -0.026], [0.0095, -0.026], [0.0095, 0.018], [0.0105, 0.02], [0.0105, 0.026], [0.001, 0.026]], 12, 'y').translate(0.031, y - 0.002, 0.052 - i * 0.022), i % 2 ? fin(0x8a1c12, 0.5) : fin(0x7a1a10, 0.5)); }
  if (tint) F.add(plate(0.043, [[0.062, y + 0.02], [0.07, y + 0.02], [0.07, y - 0.022], [0.062, y - 0.022]], 0.001), tint);
  return { muzzle: [0, y + 0.012, 0.405], eject: [-0.024, y + 0.006, 0.02], hold: { reach: 0.4, drop: -0.05, in: 0.045, cant: 0.1 }, kick: { z: 0.085, p: 0.62, r: 0.16, w: 13, d: 0.55, body: 1, shell: 'hull', flash: 1.7, cyc: 0.5, pump: true } };
};

const rail = (P, lv, tint) => {
  const F = P('body'), y = 0.076, G = tint || fin(0x38f0ff, 0.4, 0, 0, 3);
  F.add(plate(0.05, [[0.15, y + 0.03, 0.006], [-0.04, y + 0.034, 0.01], [-0.13, y + 0.02, 0.012], [-0.14, y - 0.026, 0.01], [-0.05, y - 0.03], [0.15, y - 0.032, 0.008]], 0.005, [[[0.13, y + 0.014, 0.003], [0.04, y + 0.016, 0.003], [0.04, y + 0.004, 0.003], [0.13, y + 0.002, 0.003]]]), park);
  F.add(plate(0.028, [[0.06, y - 0.028], [0.054, 0.004, 0.01], [0.012, 0.001, 0.008], [0.002, 0.012], [-0.014, -0.072, 0.008], [-0.054, -0.066, 0.009], [-0.042, 0.02], [-0.05, y - 0.028]], 0.004, [[[0.052, y - 0.034, 0.007], [0.047, 0.01, 0.008], [0.018, 0.008, 0.008], [0.013, y - 0.034, 0.007]]]), poly); F.add(plate(0.031, [[-0.004, -0.016], [-0.013, -0.052], [-0.05, -0.05], [-0.042, -0.012]], 0.002), tape);
  F.add(plate(0.005, [[0.036, y - 0.03], [0.031, 0.016, 0.004], [0.027, 0.017], [0.029, y - 0.03]], 0.001), bare);
  // capacitor bank and bus bars, hand-wired
  for (let i = 0; i < 3; i++) { F.add(turn([[0.001, -0.022], [0.013, -0.022], [0.0135, 0.016], [0.011, 0.02], [0.001, 0.02]], 16, 'z').translate(0.0, y + 0.047, -0.075 + i * 0.05), i === 1 ? fin(0x6b4a1c, 0.5, 0.2) : fin(0x223a4c, 0.45, 0.2)); F.add(turn([[0.0138, -0.002], [0.0138, 0.002]], 16, 'z').translate(0, y + 0.047, -0.075 + i * 0.05), bare); }
  for (const s of [1, -1]) { F.add(tube([[s * 0.01, y + 0.045, 0.04], [s * 0.032, y + 0.035, 0.07], [s * 0.034, y + 0.0, 0.13], [s * 0.024, y - 0.006, 0.17]], 0.0038, 16, 6), s > 0 ? fin(0x7a1c12, 0.6) : poly); for (let i = 0; i < 6; i++) F.add(rbox(0.004, 0.038, 0.004, 0.001, s * 0.027, y - 0.002, -0.115 + i * 0.011), bare); }
  F.add(plate(0.034, [[0.15, y - 0.012], [0.15, y - 0.036, 0.004], [0.25, y - 0.034, 0.006], [0.262, y - 0.014]], 0.004), poly);
  const S = P('slide'); // the rail pair and its coils ride a sprung sled
  for (const q of [1, -1]) S.add(rbox(0.018, 0.0105, 0.47, 0.002, 0, y + 0.006 + q * 0.0165, 0.355), bare); for (const z of [0.2, 0.3, 0.4, 0.5]) S.add(plate(0.034, [[z, y + 0.036, 0.005], [z + 0.016, y + 0.036, 0.005], [z + 0.016, y - 0.024, 0.005], [z, y - 0.024, 0.005]], 0.002, [[[z + 0.004, y + 0.016], [z + 0.012, y + 0.016], [z + 0.012, y - 0.004], [z + 0.004, y - 0.004]]]), black);
  S.add(plate(0.03, [[0.565, y + 0.032, 0.004], [0.6, y + 0.026, 0.004], [0.6, y + 0.016], [0.575, y + 0.014], [0.575, y - 0.002], [0.6, y - 0.004], [0.6, y - 0.014, 0.004], [0.565, y - 0.02, 0.004]], 0.003), park);
  const C = P('glow'); for (let i = 0; i < 2 + lv; i++) { const z = 0.226 + i * (0.3 / (1 + lv)); C.add(turn([[0.026, -0.009], [0.0305, -0.006], [0.0305, 0.006], [0.026, 0.009], [0.026, -0.009]], 20, 'z').translate(0, y + 0.006, z), { ...brass, r: 0.35 }); C.add(turn([[0.031, -0.0025], [0.0318, 0], [0.031, 0.0025]], 20, 'z').translate(0, y + 0.006, z), G); }
  C.add(rbox(0.051, 0.006, 0.075, 0.002, 0, y + 0.009, 0.085), G);
  return { muzzle: [0, y + 0.006, 0.605], eject: null, hold: { reach: 0.34, drop: -0.05, in: 0.03, cant: 0.05 }, kick: { z: 0.1, p: 0.42, r: 0.1, w: 9.5, d: 0.62, body: 1.1, shell: null, flash: 1.3, cyc: 0.4, blue: true, sled: 0.06 } };
};

const thumper = (P, lv, tint) => {
  const F = P('body'), y = 0.085, R = lv >= 2 ? 0.058 : 0.05;
  F.add(plate(0.044, [[0.03, y + 0.03, 0.006], [-0.06, y + 0.03, 0.01], [-0.075, y - 0.005, 0.01], [-0.055, y - 0.05, 0.008], [0.03, y - 0.045, 0.005]], 0.005), olive);
  F.add(plate(0.03, [[0.052, y - 0.04], [0.048, 0.0, 0.01], [0.012, -0.002, 0.008], [0.002, 0.01], [-0.012, -0.076, 0.008], [-0.054, -0.07, 0.009], [-0.042, 0.02], [-0.05, y - 0.04]], 0.004, [[[0.045, y - 0.044, 0.006], [0.041, 0.007, 0.008], [0.018, 0.005, 0.008], [0.013, y - 0.044, 0.006]]]), poly); F.add(plate(0.005, [[0.036, y - 0.042], [0.031, 0.014, 0.004], [0.027, 0.015], [0.029, y - 0.042]], 0.001), bare);
  F.add(rbox(0.03, 0.012, 0.17, 0.004, 0, y + R + 0.02, 0.08), olive); F.add(rbox(0.024, 0.045, 0.014, 0.003, 0, y + R + 0.0, 0.0), olive); F.add(rbox(0.024, 0.03, 0.014, 0.003, 0, y + R + 0.008, 0.158), olive); // top strap
  F.add(plate(0.014, [[0.04, y + R + 0.026], [0.045, y + R + 0.058, 0.004], [0.075, y + R + 0.058, 0.004], [0.082, y + R + 0.026]], 0.003, [[[0.053, y + R + 0.034], [0.055, y + R + 0.051], [0.068, y + R + 0.051], [0.071, y + R + 0.034]]]), black);
  const D = P('drum', [0, y - 0.012, 0.084]); const cy = y - 0.012;
  D.add(turn([[0.012, -0.046], [R - 0.004, -0.046], [R, -0.042], [R, 0.042], [R - 0.004, 0.046], [0.012, 0.046]], 30, 'z').translate(0, cy, 0.084), olive); D.add(rod([0, cy, 0.03], [0, cy, 0.14], 0.011, 12), bare);
  for (let i = 0; i < 6; i++) { const a = i * 1.0472 + Math.PI / 2, x = Math.cos(a) * R * 0.64, q = cy + Math.sin(a) * R * 0.64; D.add(turn([[0.0185, 0.047], [0.0205, 0.0475], [0.0205, 0.0485]], 14, 'z').translate(x, q, 0.084), bare); D.add(turn([[0.001, 0.0475], [0.0185, 0.047]], 14, 'z').translate(x, q, 0.084), brass); D.add(turn([[0.001, -0.047], [0.019, -0.0468]], 14, 'z').translate(x, q, 0.084), brass); const b = a + 0.5236; D.add(rbox(0.006, 0.012, 0.075, 0.002, 0, R - 0.002, 0).rotateZ(b - Math.PI / 2).translate(0, cy, 0.084), black); }
  const B = P('slide'); const by = cy + R * 0.64; B.add(hollow(0.135, 0.33, 0.0275, 0.0205, by, 24), olive); B.add(turn([[0.0275, 0.3], [0.0315, 0.302], [0.0315, 0.33], [0.022, 0.333]], 24, 'z').translate(0, by, 0), black); for (const z of [0.15, 0.2, 0.25]) B.add(turn([[0.0278, z - 0.004], [0.0295, z - 0.002], [0.0295, z + 0.002], [0.0278, z + 0.004]], 24, 'z').translate(0, by, 0), park);
  F.add(plate(0.02, [[0.15, cy - 0.01], [0.15, cy - 0.045, 0.006], [0.2, cy - 0.05, 0.008], [0.212, by - 0.03], [0.15, by - 0.03]], 0.004), olive); F.add(plate(0.026, [[0.166, cy - 0.04], [0.17, cy - 0.098, 0.008], [0.194, cy - 0.1, 0.008], [0.2, cy - 0.04]], 0.006), poly);
  if (lv >= 3) { F.add(plate(0.026, [[-0.066, y + 0.018], [-0.15, y + 0.012, 0.006], [-0.156, y - 0.055, 0.008], [-0.13, y - 0.055, 0.008], [-0.12, y - 0.012, 0.01], [-0.066, y - 0.014]], 0.005), olive); F.add(plate(0.03, [[-0.15, y + 0.016, 0.004], [-0.164, y + 0.014, 0.004], [-0.168, y - 0.06, 0.004], [-0.152, y - 0.06, 0.004]], 0.004), M_RUB); F.add(rbox(0.005, 0.005, 0.002, 0.0005, 0, y + R + 0.046, 0.078), lens); }
  F.add(rbox(0.0455, 0.012, 0.03, 0.002, 0, y + 0.004, -0.02), fin(0xb9a23a, 0.6, 0.1, 0.3)); if (tint) B.add(turn([[0.0318, 0.314], [0.0325, 0.316], [0.0318, 0.318]], 24, 'z').translate(0, by, 0), tint);
  return { muzzle: [0, by, 0.335], eject: null, hold: { reach: 0.4, drop: -0.06, in: 0.04, cant: 0.08 }, kick: { z: 0.11, p: 0.7, r: 0.14, w: 10, d: 0.58, body: 1.25, shell: null, flash: 1.5, cyc: 0.45, sled: 0.045, smoke: true } };
};
const M_RUB = fin(0x101012, 0.95);
// ---------------------------------------------------------------------------
// The lost machines (LOST in weapons.js). Each was built once, by one person,
// out of something that was never a gun. They sit in the same fist as the frame
// they are carried like, and share its trigger and grip.
// ---------------------------------------------------------------------------
const glassMat = new THREE.MeshStandardMaterial({ color: 0xdfeee6, transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.1, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide });
const around = (n, f) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; f(Math.cos(a), Math.sin(a), a, i); } };
export const lump = (r, k, det = 2, seed = 0) => { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 + k * (Math.sin(x * 5.1 + seed) * Math.sin(y * 6.3 + seed * 2) + 0.6 * Math.sin(z * 7.7 + x * 3 + seed)); p.setXYZ(i, x * r * q, y * r * q, z * r * q); } g.computeVertexNormals(); return g; };
const trigger = (F, y, f = bare) => { F.add(plate(0.011, [[0.054, y - 0.026], [0.05, 0.004, 0.01], [0.012, 0.002, 0.009], [0.006, y - 0.026]], 0.002, [[[0.047, y - 0.03, 0.006], [0.043, 0.009, 0.008], [0.018, 0.008, 0.008], [0.013, y - 0.03, 0.006]]]), blued); F.add(plate(0.005, [[0.036, y - 0.024], [0.03, 0.017, 0.004], [0.026, 0.018], [0.029, y - 0.024]], 0.001), f); };

// SECOND OPINION: a tin of stationery that learned to disagree. The barrel is a
// pencil, the sight is a clip, and the eye on the lid makes up its own mind.
const second = (P, lv) => {
  const F = P('body'), y = 0.062, tin = fin(0x64705f, 0.5, 0.25, 0.3), tinD = fin(0x3e473c, 0.55, 0.3, 0.3), card = [0xe6dcbc, 0xb8402c, 0xe6dcbc, 0x3d6d8a, 0xe6dcbc, 0xd99a2c], label = fin(0xd8cba2, 0.85), ink = fin(0x2a2620, 0.9), amber = fin(0xffa628, 0.2, 0, 0, 3.4), lead = fin(0x0a0a0b, 0.5, 0.3);
  F.add(plate(0.024, [[0.05, y - 0.012], [0.047, 0.006, 0.01], [0.012, 0.001, 0.008], [0.004, 0.012], [-0.018, -0.068, 0.006], [-0.06, -0.06, 0.008], [-0.042, 0.018], [-0.055, 0.036, 0.008], [-0.058, y - 0.012]], 0.0028, [[[0.0445, 0.04, 0.008], [0.04, 0.0095, 0.009], [0.016, 0.0065, 0.008], [0.011, 0.038, 0.006]]]), poly);
  for (let i = 0; i < 7; i++) F.add(rbox(0.0265, 0.0035, 0.03, 0.001, 0, 0.004 - i * 0.0098, -0.021 - i * 0.0026, -0.24), black); F.add(plate(0.004, [[0.034, 0.045], [0.03, 0.02, 0.004], [0.025, 0.019], [0.027, 0.045]], 0.001), amber);
  // the tin, its label, the lid pushed forward, the file cards standing up behind it
  F.add(plate(0.05, [[0.082, y - 0.014, 0.005], [0.082, y + 0.032, 0.002], [-0.074, y + 0.032, 0.002], [-0.074, y - 0.014, 0.005]], 0.0022), tin); F.add(plate(0.0545, [[0.086, y + 0.025, 0.002], [0.086, y + 0.041, 0.005], [-0.008, y + 0.041, 0.004], [-0.008, y + 0.025, 0.002]], 0.0025), tinD);
  for (const s of [1, -1]) { F.add(rbox(0.0012, 0.026, 0.066, 0.0004, s * 0.0254, y + 0.006, 0.022), label); for (let i = 0; i < 4; i++) F.add(rbox(0.0004, 0.0022, [0.05, 0.036, 0.044, 0.02][i], 0.0001, s * 0.0262, y + 0.014 - i * 0.0055, 0.024 - [0, 0.007, 0.003, 0.015][i] * s), ink); F.add(rbox(0.002, 0.012, 0.012, 0.001, s * 0.0265, y + 0.026, 0.05), bare); }
  card.forEach((c, i) => { const z = -0.016 - i * 0.0095, h = 0.014 + (i % 3) * 0.004; F.add(rbox(0.043, 0.03, 0.0026, 0.0006, 0, y + 0.028, z, -0.1), fin(i % 2 ? 0xd9cda6 : 0xcfc198, 0.9)); F.add(rbox(0.013, h, 0.0028, 0.0008, -0.013 + (i % 3) * 0.013, y + 0.043 + h * 0.4, z - 0.0015, -0.1), fin(c, 0.8)); });
  F.add(plate(0.0535, [[0.004, y - 0.016], [0.0075, y - 0.016], [0.0075, y + 0.0425], [0.004, y + 0.0425]], 0.0006), fin(0x7a4a2a, 0.9)); // rubber band
  { const c = [[0.072, y + 0.04], [0.076, y + 0.054, 0.001], [0.079, y + 0.054, 0.001], [0.083, y + 0.04]]; F.add(plate(0.024, c, 0.0008), black); for (const s of [1, -1]) F.add(tube([[s * 0.009, y + 0.042, 0.071], [s * 0.009, y + 0.056, 0.068], [s * 0.004, y + 0.066, 0.066], [0, y + 0.0665, 0.066]], 0.0011, 10, 5), bare); } // a clip for a front sight
  const S = P('slide'), py = y + 0.006, L = lv > 1 ? 0.035 : 0, hex = (a, b, r0, r1, f) => S.add(turn([[0.0005, a], [r0, a], [r1, b], [0.0005, b]], 6, 'z').translate(0, py, 0), f);
  S.add(turn([[0.0005, 0.076], [0.0152, 0.076], [0.0162, 0.08], [0.0152, 0.084], [0.0162, 0.088], [0.0152, 0.092], [0.0158, 0.097], [0.0005, 0.097]], 22, 'z').translate(0, py, 0), fin(0xb7a978, 0.3, 0.9, 0.15)); hex(0.096, 0.152 + L, 0.0146, 0.0146, fin(0xd48f1e, 0.42, 0.05, 0.1)); hex(0.152 + L, 0.172 + L, 0.0146, 0.0072, { ...fin(0, 0.8), c: (x, yy, z) => (Math.sin(x * 900 + yy * 500) > 0 ? 0xc79a63 : 0xb98a52) });
  S.add(hollow(0.168 + L, 0.19 + L, 0.0074, 0.0046, py, 16), lead); if (lv > 1) S.add(turn([[0.0148, 0.128], [0.0172, 0.129], [0.0172, 0.134], [0.0148, 0.135]], 22, 'z').translate(0, py, 0), bare);
  // the eyes; one more for every level, and none of them agree
  const eye = (n, x, yy, z, r) => { const E = P(n, [x, yy, z]); E.add(new THREE.SphereGeometry(r, 18, 12).translate(x, yy, z), fin(0xe4e0d4, 0.25, 0.1)); E.add(turn([[r * 0.62, r * 0.76], [r * 0.74, r * 0.86], [r * 0.7, r * 1.16], [r * 0.5, r * 1.18]], 18, 'z').translate(x, yy, z), black); E.add(turn([[r * 0.56, r * 0.98], [0.0004, r * 1.08]], 16, 'z').translate(x, yy, z), amber); };
  F.add(turn([[0.011, y + 0.039], [0.0135, y + 0.041], [0.0125, y + 0.047], [0.007, y + 0.049]], 18, 'y').translate(0, 0, 0.034), bare); eye('eye', 0, y + 0.06, 0.034, 0.0145);
  if (lv > 1) { F.add(rod([0.024, y + 0.001, 0.068], [0.033, y - 0.002, 0.072], 0.0045, 8), bare); eye('eye2', 0.036, y - 0.003, 0.074, 0.0098); }
  if (lv > 2) { F.add(rod([0.012, y + 0.04, 0.008], [0.017, y + 0.058, 0.006], 0.0032, 7), bare); eye('eye3', 0.0185, y + 0.064, 0.006, 0.0084); const x = 0.029; // the spare thought, on its cushion
    F.add(lump(0.017, 0.03, 2, 2).scale(0.42, 0.85, 1).translate(x, y + 0.004, -0.04), fin(0x8a1f24, 0.85)); F.add(rbox(0.005, 0.014, 0.014, 0.001, x + 0.0075, y + 0.004, -0.04), lead); F.add(rbox(0.0016, 0.006, 0.006, 0.0005, x + 0.0105, y + 0.004, -0.04), amber); for (let i = 0; i < 4; i++) for (const s of [1, -1]) F.add(rbox(0.0015, 0.0012, 0.005, 0.0003, x + 0.0075, y - 0.0005 + i * 0.003, -0.04 + s * 0.0088), brass); }
  return { muzzle: [0, py, 0.192 + L], eject: null, hold: { reach: 0.5, drop: -0.015, in: 0.055, cant: 0.06 }, kick: { z: 0.026, p: 0.2, r: 0.09, w: 30, d: 0.42, body: 0.25, shell: null, flash: 0, cyc: 0.05 } };
};

// QUIET PLEASE: a bird scarer with a foghorn in its neck. The bell cracked once,
// and the plates over the crack are most of why it still holds together.
const hush = (P, lv) => {
  const F = P('body'), y = 0.082, red = fin(0x7a2417, 0.55, 0.2, 0.55), bone = fin(0xc9bb96, 0.55, 0.12, 0.45), gold = fin(0xe0b45c, lv > 2 ? 0.1 : 0.24, 1, lv > 2 ? 0 : 0.12), lath = (pts, f, K = F) => K.add(turn(pts, 34, 'z').translate(0, y, 0), f);
  F.add(plate(0.034, [[0.004, 0.04], [0.006, 0.02, 0.01], [-0.02, -0.052, 0.012], [-0.062, -0.058, 0.012], [-0.05, 0.01, 0.02], [-0.06, y - 0.05, 0.01], [-0.02, y - 0.04]], 0.009), wood); F.add(plate(0.0365, [[-0.012, -0.022], [-0.02, -0.045], [-0.062, -0.049], [-0.056, -0.026]], 0.002), leather); trigger(F, 0.062);
  // the drum that pulls the air back
  lath([[0.001, -0.082], [0.018, -0.08], [0.02, -0.07], [0.044, -0.064], [0.06, -0.05], [0.0625, -0.03]], red); lath([[0.0625, -0.031], [0.071, -0.03], [0.071, -0.02], [0.0625, -0.019]], bare); lath([[0.0625, -0.0185], [0.071, -0.0175], [0.071, -0.008], [0.0625, -0.007]], bare); lath([[0.0625, -0.008], [0.06, 0.004], [0.046, 0.018], [0.031, 0.026], [0.028, 0.05]], red);
  around(12, (c, s) => { F.add(turn([[0.001, -0.036], [0.0044, -0.035], [0.0044, -0.004], [0.001, -0.003]], 6, 'z').translate(c * 0.0668, y + s * 0.0668, 0), brass); }); around(7, (c, s) => F.add(rbox(0.0055, 0.03, 0.004, 0.001, 0, 0.036, -0.0655, 0.35).rotateZ(Math.atan2(s, c)).translate(0, y, 0), red));
  // foghorn throat: cast rings, then a hose round it to the bottle
  lath([[0.028, 0.046], [0.034, 0.05], [0.034, 0.058], [0.027, 0.062], [0.0275, 0.07], [0.035, 0.074], [0.035, 0.082], [0.0285, 0.086], [0.029, 0.096], [0.0375, 0.1], [0.0375, 0.108], [0.031, 0.112]], red);
  F.add(turn([[0.001, -0.052], [0.013, -0.049], [0.0165, -0.04], [0.0165, 0.045], [0.012, 0.056], [0.006, 0.058], [0.006, 0.066], [0.001, 0.066]], 18, 'z').translate(0.0, y - 0.062, 0.088), fin(0x4b5a50, 0.5, 0.3, 0.4)); for (const z of [0.064, 0.112]) F.add(turn([[0.0168, z - 0.004], [0.019, z - 0.003], [0.019, z + 0.003], [0.0168, z + 0.004]], 18, 'z').translate(0, y - 0.062, 0), bare);
  F.add(rbox(0.01, 0.03, 0.03, 0.002, 0, y - 0.04, 0.078), blued); F.add(tube([[0, y - 0.062, 0.15], [0.02, y - 0.058, 0.166], [0.05, y - 0.03, 0.13], [0.05, y, 0.06], [0.034, y + 0.012, 0.022]], 0.0052, 26, 7), M_RUB);
  // the bell: bone-coloured outside, somebody has polished the inside
  const B = P('slide'), m = 0.33, out = [[0.031, 0.108], [0.0335, 0.15], [0.039, 0.19], [0.049, 0.23], [0.065, 0.27], [0.086, 0.305], [0.102, m]]; lath(out, bone, B); lath([[0.102, m], [0.106, m - 0.001], [0.1075, m + 0.004], [0.105, m + 0.009], [0.0995, m + 0.008]], fin(0xa8895a, 0.35, 0.9, 0.2), B);
  lath([[0.0995, m + 0.008], [0.083, 0.309], [0.062, 0.273], [0.046, 0.232], [0.036, 0.19], [0.0305, 0.15], [0.028, 0.13]].map(([r, z]) => [r, z]), gold, B); lath([[0.0285, 0.142], [0.02, 0.137], [0.001, 0.134]], black, B); lath([[0.02, 0.1385], [0.013, 0.146], [0.001, 0.15]], red, B);
  { const R = (z) => { for (let i = 1; i < out.length; i++) if (z <= out[i][1]) { const [a, b] = [out[i - 1], out[i]]; return a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]); } return 0.1; };
    for (const a of [0.35, 3.5]) { const c = [], n = 6; for (let i = 0; i <= n; i++) { const z = 0.19 + i * 0.022, w = a + Math.sin(i * 2.4) * 0.09, r = R(z) + 0.0004; c.push([Math.cos(w) * r, y + Math.sin(w) * r, z]); } B.add(tube(c, 0.0016, 20, 5), black); // the crack
      for (let i = 0; i < 3; i++) { const z = 0.206 + i * 0.043, r = R(z) + 0.0016, t = Math.atan2(R(z + 0.012) - R(z - 0.012), 0.024); B.add(rbox(0.0026, 0.03 + i * 0.006, 0.017, 0.0008, 0, 0, 0, 0, 0, 0).rotateY(-t).translate(r, 0, z).rotateZ(a).translate(0, y, 0), bare); for (const q of [1, -1]) B.add(turn([[0.003, 0], [0.003, 0.0014], [0.0005, 0.0024]], 7, 'x').rotateY(-t).translate(r + 0.001, q * (0.0105 + i * 0.003), z).rotateZ(a).translate(0, y, 0), brass); } } }
  if (lv > 1) for (const s of [1, -1]) { F.add(turn([[0.001, 0.03], [0.011, 0.032], [0.011, 0.15], [0.008, 0.152], [0.008, 0.12]], 14, 'z').translate(s * 0.032, y + 0.043, 0), brass); F.add(rbox(0.012, 0.022, 0.008, 0.002, s * 0.027, y + 0.03, 0.054), blued); F.add(rbox(0.012, 0.022, 0.008, 0.002, s * 0.027, y + 0.032, 0.104), blued); } // two pipes to swallow what comes back
  if (lv > 2) { F.add(rbox(0.012, 0.012, 0.05, 0.003, 0, y + 0.074, -0.02), black); lath([[0.108, m - 0.006], [0.1125, m - 0.002], [0.1125, m + 0.009], [0.1075, m + 0.012]], gold, B); around(8, (c, s) => B.add(turn([[0.004, m + 0.01], [0.004, m + 0.013], [0.0005, m + 0.015]], 7, 'z').translate(c * 0.1085, y + s * 0.1085, 0), brass)); }
  return { muzzle: [0, y, m + 0.01], eject: null, hold: { reach: 0.4, drop: -0.05, in: 0.045, cant: 0.1 }, kick: { z: 0.1, p: 0.34, r: 0.2, w: 11, d: 0.5, body: 1.15, shell: null, flash: 0, cyc: 0.5, sled: 0.032 } };
};

// THE GARDENER: a small cask, a lock-gate bellows behind it to make it cough,
// and the next puffball asleep under glass on top. Things grow on it.
const bark = { ...fin(0, 0.82, 0, 0.02), c: (x, y, z) => { const a = Math.atan2(y - 0.102, x), st = Math.abs(((a * 14) / 6.2832) % 1), g = Math.sin(z * 60 + Math.floor((a * 14) / 6.2832) * 1.9 + Math.sin(a * 40) * 0.6); return st < 0.1 || st > 0.94 ? 0x1d1209 : g > 0.35 ? 0x6d4a2a : g > -0.4 ? 0x5a3b20 : 0x4b3019; } };
export const toadstool = (K, x, y, z, r, tx, tz, c = 0xb9763a) => { const T = (g) => g.rotateX(tx).rotateZ(tz).translate(x, y, z); K.add(T(turn([[r * 0.2, -r * 0.2], [r * 0.16, r * 0.5], [r * 0.24, r * 1.05]], 9, 'y')), fin(0xe2d3ae, 0.8)); K.add(T(turn([[r * 0.24, r * 1.02], [r * 0.95, r * 0.86], [r, r * 0.95], [r * 0.86, r * 1.3], [r * 0.45, r * 1.58], [0.0003, r * 1.66]], 14, 'y')), { ...fin(c, 0.6), c: (a, b, d) => (Math.sin(a * 900 + d * 700) * Math.sin(b * 800 + d * 500) > 0.55 ? 0xead9b4 : c) }); };
const gardener = (P, lv) => {
  const F = P('body'), y = 0.102, iron = fin(0x3a322b, 0.7, 0.7, 0.7), moss = { ...fin(0x4c5a26, 0.95), c: (a, b, c) => (Math.sin(a * 700 + c * 900) > 0.1 ? 0x59692c : 0x3b4a20) }, lath = (pts, f, K = F, seg = 28) => K.add(turn(pts, seg, 'z').translate(0, y, 0), f);
  F.add(plate(0.03, [[0.01, y - 0.04], [0.002, 0.03, 0.008], [0.002, 0.01, 0.01], [-0.013, -0.04, 0.02], [-0.006, -0.075, 0.01], [-0.05, -0.08, 0.012], [-0.056, -0.05, 0.02], [-0.04, 0.005, 0.02], [-0.052, 0.036, 0.01], [-0.034, y - 0.04]], 0.008), wood); trigger(F, 0.066, brass); for (let i = 0; i < 4; i++) F.add(plate(0.0325, [[-0.002 - i * 0.003, -0.004 - i * 0.012], [-0.043 - i * 0.003, 0.0 - i * 0.012], [-0.044 - i * 0.003, -0.006 - i * 0.012], [-0.003 - i * 0.003, -0.01 - i * 0.012]], 0.0025), fin(0x8a7a52, 0.95)); // twine
  // the cask, hooped, its mouth soft with moss
  lath([[0.001, 0.02], [0.044, 0.02], [0.05, 0.06], [0.0565, 0.13], [0.056, 0.19], [0.051, 0.25], [0.0475, 0.29], [0.0445, 0.293], [0.041, 0.29], [0.0405, 0.255]], bark); lath([[0.041, 0.258], [0.001, 0.25]], fin(0x080604, 1)); for (const [z, r] of [[0.034, 0.047], [0.092, 0.0542], [0.208, 0.0555], [0.272, 0.0497]]) lath([[r - 0.001, z - 0.007], [r + 0.0022, z - 0.006], [r + 0.0022, z + 0.006], [r - 0.001, z + 0.007]], iron);
  around(11, (c, s, a, i) => F.add(lump(0.0085 + (i % 3) * 0.002, 0.2, 1, i).scale(1, 1, 0.7).translate(c * 0.046, y + s * 0.046, 0.289 + (i % 2) * 0.003), moss)); F.add(lump(0.02, 0.18, 2, 3).scale(0.5, 0.9, 1.5).translate(0.05, y - 0.006, 0.15), moss); F.add(lump(0.017, 0.2, 2, 8).scale(1, 0.4, 1.4).translate(0.03, y + 0.045, 0.235), moss);
  toadstool(F, 0.052, y + 0.006, 0.142, 0.0125, 0.2, -0.95); toadstool(F, 0.0545, y - 0.012, 0.165, 0.009, 0.4, -1.2); toadstool(F, 0.034, y + 0.05, 0.238, 0.01, 0.3, -0.4);
  if (lv > 1) { toadstool(F, 0.053, y + 0.02, 0.17, 0.0145, 0.1, -0.8); toadstool(F, 0.051, y - 0.022, 0.13, 0.008, -0.2, -1.4); toadstool(F, -0.045, y + 0.036, 0.16, 0.013, 0, 0.8); F.add(lump(0.016, 0.2, 2, 5).scale(0.6, 1, 1.4).translate(-0.047, y + 0.024, 0.16), moss); }
  if (lv > 2) { for (const [x, yy, z, r, tx, tz] of [[0.044, 0.034, 0.255, 0.017, 0.5, -0.7], [0.054, 0.004, 0.2, 0.0115, 0.2, -1.1], [0.02, 0.056, 0.206, 0.0125, 0.3, -0.2], [-0.03, 0.05, 0.225, 0.015, 0.4, 0.5], [0.05, -0.024, 0.18, 0.0095, 0.4, -1.5]]) toadstool(F, x, y + yy, z, r, tx, tz, 0xd2924a); for (let i = 0; i < 6; i++) F.add(tube([[0.03 - i * 0.012, y - 0.05, 0.12 + i * 0.022], [0.032 - i * 0.011, y - 0.07, 0.124 + i * 0.022], [0.028 - i * 0.012, y - 0.078 - (i % 3) * 0.012, 0.12 + i * 0.024]], (t) => 0.0024 * (1 - t * 0.7), 8, 5), fin(0xb7a27a, 0.9)); }
  // bellows: two boards and the leather between them
  const boardAt = (K, z) => K.add(plate(0.092, [[z - 0.005, y - 0.056, 0.002], [z - 0.005, y + 0.05, 0.002], [z + 0.005, y + 0.05, 0.002], [z + 0.005, y - 0.056, 0.002]], 0.002), wood); boardAt(F, 0.014);
  const W = P('bellows', [0, y, 0.01]), pl = []; for (let i = 0; i <= 12; i++) pl.push([-0.082 + i * 0.0075, 0, y - 0.003, i % 2 ? 0.033 : 0.044, i % 2 ? 0.038 : 0.05, 0.55]); W.add(loft(pl, { seg: 28, sub: 1 }), { ...leather, c: (a, b, z) => (Math.sin(z * 838) > 0 ? 0x5a3520 : 0x2c180c) }); for (let i = 0; i < 6; i++) W.add(loft([[-0.0765 + i * 0.015, 0, y - 0.003, 0.0452, 0.0512, 0.55], [-0.0725 + i * 0.015, 0, y - 0.003, 0.0452, 0.0512, 0.55]], { seg: 24, sub: 1 }), brass);
  const D = P('board', [0, y, -0.088]); boardAt(D, -0.088); D.add(turn([[0.001, -0.108], [0.009, -0.106], [0.011, -0.1], [0.011, -0.093]], 14, 'z').translate(0, y + 0.01, 0), brass); D.add(tube([[-0.02, y + 0.048, -0.094], [-0.02, y + 0.062, -0.104], [0.02, y + 0.062, -0.104], [0.02, y + 0.048, -0.094]], 0.004, 16, 7), iron); for (const s of [1, -1]) F.add(rod([s * 0.043, y - 0.05, 0.016], [s * 0.043, y - 0.05, -0.1], 0.0032, 7), iron);
  // the bell jar and who is under it
  const jy = y + 0.056, jz = 0.148; F.add(turn([[0.03, jy - 0.012], [0.037, jy - 0.006], [0.037, jy + 0.002], [0.033, jy + 0.006], [0.001, jy + 0.006]], 24, 'y').translate(0, 0, jz), brass); for (const s of [1, -1]) F.add(rbox(0.007, 0.018, 0.012, 0.002, 0, jy - 0.002, jz + s * 0.037), iron); F.add(lump(0.027, 0.12, 2, 1).scale(1, 0.24, 1).translate(0, jy + 0.007, jz), moss);
  const N = P('ball', [0, jy + 0.01, jz]); N.add(lump(0.0195, 0.05, 3, 4).translate(0, jy + 0.028, jz), { ...fin(0xe7d6b0, 0.9), c: (a, b, c) => (Math.sin(a * 800) * Math.sin(b * 760 + c * 640) > 0.35 ? 0xb89766 : 0xeadcba) }); N.add(turn([[0.005, jy + 0.045], [0.0035, jy + 0.05], [0.0004, jy + 0.047]], 9, 'y').translate(0, 0, jz), fin(0x6b4a28, 0.9));
  const glass = turn([[0.0325, jy + 0.005], [0.0325, jy + 0.034], [0.029, jy + 0.05], [0.019, jy + 0.0615], [0.005, jy + 0.066], [0.0045, jy + 0.07], [0.0075, jy + 0.0745], [0.0045, jy + 0.079], [0.0003, jy + 0.0795]], 26, 'y').translate(0, 0, jz);
  return { muzzle: [0, y, 0.3], eject: null, glass, hold: { reach: 0.4, drop: -0.06, in: 0.04, cant: 0.08 }, kick: { z: 0.07, p: 0.5, r: 0.1, w: 9, d: 0.6, body: 0.8, shell: null, flash: 0, cyc: 0.6 } };
};

// YESTERDAY: a sealed white sample. Nobody opened it, so nothing in it has worn
// out. Its clock runs the short way round to the shot it still owes you.
const yesterday = (P, lv) => {
  const F = P('body'), y = 0.078, white = fin(0xdfe2de, 0.2, 0.02, 0), warm = fin(0xc7cac4, 0.35, 0.05, 0), grey = fin(0x6e7478, 0.5, 0.2, 0.02), pale = fin(0x9fd8ff, 0.25, 0, 0, 2.6), seal = fin(0xd8571e, 0.6), paper = fin(0xe9dfc2, 0.85), ink = fin(0x23262a, 0.8);
  F.add(plate(0.054, [[0.3, y - 0.034, 0.016], [0.3, y + 0.036, 0.016], [-0.128, y + 0.036, 0.018], [-0.128, y - 0.03, 0.02], [-0.06, y - 0.036, 0.01]], 0.007), white); F.add(plate(0.0555, [[0.292, y - 0.0012], [0.292, y + 0.0012], [-0.129, y + 0.0012], [-0.129, y - 0.0012]], 0.0003), black); // where the lid meets the box
  F.add(plate(0.027, [[0.055, y - 0.03], [0.05, 0.004, 0.01], [0.012, 0.001, 0.008], [0.002, 0.012], [-0.014, -0.072, 0.01], [-0.054, -0.066, 0.011], [-0.042, 0.02], [-0.05, y - 0.03]], 0.004, [[[0.047, y - 0.036, 0.007], [0.043, 0.01, 0.008], [0.018, 0.008, 0.008], [0.013, y - 0.036, 0.007]]]), warm); F.add(plate(0.0295, [[-0.004, -0.004], [-0.014, -0.056], [-0.05, -0.052], [-0.042, 0.002]], 0.002), grey); F.add(plate(0.005, [[0.036, y - 0.032], [0.031, 0.016, 0.004], [0.027, 0.017], [0.029, y - 0.032]], 0.001), seal);
  for (const s of [1, -1]) for (const z of [0.03, 0.262]) { F.add(rbox(0.004, 0.022, 0.018, 0.0015, s * 0.0275, y, z), bare); F.add(rbox(0.003, 0.009, 0.012, 0.001, s * 0.03, y + 0.004, z), grey); } // latches nobody has undone
  // the seal, the label, and the tag with the year on it
  F.add(plate(0.0552, [[0.196, y - 0.0345], [0.216, y - 0.0345], [0.216, y + 0.0365], [0.196, y + 0.0365]], 0.0006), seal); for (const s of [1, -1]) { F.add(rbox(0.0006, 0.026, 0.074, 0.0002, s * 0.0274, y + 0.0165, 0.132), paper); for (let i = 0; i < 4; i++) F.add(rbox(0.0004, 0.0026, [0.06, 0.052, 0.034, 0.02][i], 0.0001, s * 0.0279, y + 0.025 - i * 0.0056, 0.133 - s * [0, 0.004, 0.013, 0.02][i]), i === 2 ? seal : ink); }
  F.add(tube([[0.006, y + 0.052, 0.186], [0.034, y + 0.03, 0.188], [0.036, y + 0.0, 0.186]], 0.0009, 10, 4), ink); F.add(plate(0.0014, [[0.17, y + 0.0], [0.204, y + 0.004], [0.202, y - 0.03, 0.003], [0.172, y - 0.032, 0.003]], 0.0002, [], 0.0365), paper); for (let i = 0; i < 3; i++) F.add(rbox(0.0004, 0.0024, 0.02 - i * 0.004, 0.0001, 0.0375, y - 0.008 - i * 0.006, 0.187), i ? ink : seal);
  F.add(tube([[0, y + 0.03, 0.05], [0, y + 0.056, 0.056], [0, y + 0.062, 0.08], [0, y + 0.062, 0.17], [0, y + 0.056, 0.194], [0, y + 0.03, 0.2]], 0.0064, 34, 9), grey); for (const z of [0.05, 0.2]) F.add(turn([[0.012, y + 0.032], [0.012, y + 0.038], [0.007, y + 0.042]], 14, 'y').translate(0, 0, z), bare);
  // the only opening in it
  const S = P('slide'); S.add(plate(0.04, [[0.29, y - 0.024], [0.29, y + 0.026], [0.52, y + 0.018, 0.008], [0.52, y - 0.016, 0.008]], 0.006, []), white); S.add(plate(0.0425, [[0.47, y - 0.021, 0.003], [0.47, y + 0.023, 0.003], [0.492, y + 0.022, 0.003], [0.492, y - 0.02, 0.003]], 0.003), grey); S.add(rbox(0.026, 0.022, 0.004, 0.004, 0, y + 0.001, 0.52), black); S.add(turn([[0.0075, 0.522], [0.0062, 0.5215], [0.0004, 0.5235]], 18, 'z').translate(0, y + 0.001, 0), pale);
  const C = P('glow'); for (const s of [1, -1]) for (let i = 0; i < (lv > 1 ? 2 : 1); i++) C.add(rbox(0.0024, 0.0032, 0.15 - i * 0.05, 0.001, s * 0.0202, y + (lv > 1 ? 0.007 : 0.001) - i * 0.012, 0.385), pale);
  // two clocks and they agree: one on the side, one facing you
  const dial = (K, T, r) => { const D = (g, f) => K.add(T(g), f); D(turn([[r * 1.0, 0], [r * 1.16, 0.001], [r * 1.16, 0.006], [r * 1.02, 0.0078], [r * 0.98, 0.006]], 30, 'z'), ink); D(turn([[r, 0.0042], [0.0004, 0.0042]], 30, 'z'), fin(0xf1efe2, 0.4)); for (let i = 0; i < 12; i++) D(rbox(i % 3 ? r * 0.045 : r * 0.1, r * (i % 3 ? 0.13 : 0.2), 0.0006, 0.0001, 0, r * 0.82, 0.0047).rotateZ((i / 12) * 6.2832), ink); D(rbox(r * 0.11, r * 0.5, 0.0008, 0.0002, 0, r * 0.2, 0.0054).rotateZ(-0.62), ink); };
  const hand = (T, r, K) => { K.add(T(rbox(r * 0.075, r * 0.92, 0.0009, 0.0002, 0, r * 0.32, 0.0066)), seal); K.add(T(turn([[r * 0.1, 0.006], [r * 0.09, 0.0078], [0.0003, 0.0082]], 12, 'z')), seal); };
  const A = (g) => g.rotateY(Math.PI / 2).translate(0.027, y + 0.002, -0.078), Z = (g) => g.rotateY(Math.PI).translate(0, y + 0.005, -0.1275); dial(F, A, 0.0265); dial(F, Z, 0.0225); hand(A, 0.0265, P('hand', [0.027, y + 0.002, -0.078])); hand(Z, 0.0225, P('hand2', [0, y + 0.005, -0.1275]));
  for (let i = 0; i < 10; i++) F.add(rbox(0.007, 0.004, 0.0075, 0.0012, 0, y + 0.0365, -0.092 + i * 0.0125), i < [0, 3, 6, 10][lv] ? fin(0xff6a22, 0.3, 0, 0, 1.9) : grey); // ten seconds, some of them lit
  if (lv > 2) { S.add(plate(0.0455, [[0.4, y - 0.026, 0.004], [0.4, y + 0.029, 0.004], [0.412, y + 0.029, 0.004], [0.412, y - 0.026, 0.004]], 0.003), bare); S.add(plate(0.0465, [[0.33, y - 0.027, 0.004], [0.33, y + 0.03, 0.004], [0.342, y + 0.03, 0.004], [0.342, y - 0.027, 0.004]], 0.003), bare); F.add(rbox(0.018, 0.012, 0.05, 0.003, 0, y + 0.074, 0.12), white); F.add(rbox(0.008, 0.006, 0.002, 0.001, 0, y + 0.074, 0.094), pale); }
  return { muzzle: [0, y + 0.001, 0.526], eject: null, hold: { reach: 0.34, drop: -0.05, in: 0.03, cant: 0.05 }, kick: { z: 0.05, p: 0.2, r: 0.05, w: 8, d: 0.7, body: 0.6, shell: null, flash: 0, cyc: 0.4, sled: 0.05 } };
};

// HEAVY THOUGHT: a crumb of the anchor in a cage. The bars were straight when
// they were made, and the plumb bob has stopped believing in down.
const heavy = (P, lv) => {
  const F = P('body'), y = 0.098, yel = fin(0xa8821f, 0.6, 0.2, 0.55), iron = fin(0x413c38, 0.6, 0.75, 0.5), cz = 0.088, R = 0.056, rock = { ...fin(0, 0.92), c: (x, yy, z) => { const q = z + Math.sin(x * 60 + yy * 45) * 0.004, k = Math.floor(q / 0.0135); return [0x7d6f5c, 0x4c4238, 0x8f8268, 0x6b3f2a, 0x595550, 0x9a8d72, 0x2f2b28][((k % 7) + 7) % 7]; } }, dead = fin(0x050409, 0.95), vio = fin(0x9a5cff, 0.3, 0, 0, 2.6 + lv * 0.5), lath = (pts, f, K = F, seg = 26) => K.add(turn(pts, seg, 'z').translate(0, y, 0), f);
  F.add(plate(0.03, [[0.052, y - 0.052], [0.048, 0.0, 0.01], [0.012, -0.002, 0.008], [0.002, 0.01], [-0.012, -0.076, 0.008], [-0.054, -0.07, 0.009], [-0.042, 0.02], [-0.05, y - 0.052]], 0.004, [[[0.045, y - 0.057, 0.006], [0.041, 0.007, 0.008], [0.018, 0.005, 0.008], [0.013, y - 0.057, 0.006]]]), poly); F.add(plate(0.005, [[0.036, y - 0.055], [0.031, 0.014, 0.004], [0.027, 0.015], [0.029, y - 0.055]], 0.001), bare); F.add(plate(0.036, [[0.062, y - 0.056, 0.003], [0.062, y - 0.044], [-0.062, y - 0.044], [-0.062, y - 0.056, 0.003]], 0.002), yel);
  // end plates; bars that lean in on the way across
  for (const [a, b] of [[0.0, 0.014], [0.166, 0.18]]) { lath([[0.03, a], [R + 0.01, a], [R + 0.012, a + 0.003], [R + 0.012, b - 0.003], [R + 0.01, b], [0.03, b]], yel); around(9, (c, s) => F.add(turn([[0.0055, b], [0.0055, b + 0.005], [0.0005, b + 0.006]], 6, 'z').translate(c * (R + 0.002), y + s * (R + 0.002), 0), bare)); } lath([[0.001, 0.004], [0.032, 0.004]], iron); lath([[0.001, 0.176], [0.032, 0.176]], iron);
  around(9, (c, s, a, i) => { const b = 0.026 + (i % 3) * 0.004, k = a + (i % 2 ? 0.12 : -0.1); F.add(tube([[c * R, y + s * R, 0.01], [c * R * 0.97, y + s * R * 0.97, 0.034], [Math.cos(k) * (b + 0.01), y + Math.sin(k) * (b + 0.01), cz - 0.02], [Math.cos(k) * b, y + Math.sin(k) * b, cz], [Math.cos(k) * (b + 0.01), y + Math.sin(k) * (b + 0.01), cz + 0.02], [c * R * 0.97, y + s * R * 0.97, 0.146], [c * R, y + s * R, 0.17]], 0.0042, 28, 7), i % 3 ? iron : bare); });
  const N = P('crumb', [0, y, cz]); { const g = new THREE.IcosahedronGeometry(1, 0), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), v = q.getY(i), z = q.getZ(i), k = 0.0165 + 0.006 * Math.sin(x * 7 + v * 5 + z * 3); q.setXYZ(i, x * k, v * k * 1.15, z * k); } g.computeVertexNormals(); N.add(g.translate(0, y, cz), dead); } for (const [rx, ry] of [[0.4, 0.3], [1.5, 0.9]]) N.add(new THREE.TorusGeometry(0.0212, 0.0009, 5, 30).rotateX(rx).rotateY(ry).translate(0, y, cz), vio);
  // the core sample is the barrel; it has already been to the bottom once
  const S = P('slide'); S.add(turn([[0.021, 0.36], [0.034, 0.36], [0.034, 0.185], [0.001, 0.185]], 26, 'z').translate(0, y, 0), rock); S.add(turn([[0.021, 0.36], [0.02, 0.3], [0.001, 0.298]], 20, 'z').translate(0, y, 0), dead); for (const z of [0.2, 0.262, 0.345]) S.add(turn([[0.0345, z - 0.008], [0.039, z - 0.007], [0.039, z + 0.007], [0.0345, z + 0.008]], 26, 'z').translate(0, y, 0), z > 0.3 ? yel : iron); for (const a of [0.8, 2.35, 3.95, 5.5]) S.add(rod([Math.cos(a) * 0.0385, y + Math.sin(a) * 0.0385, 0.19], [Math.cos(a) * 0.0385, y + Math.sin(a) * 0.0385, 0.352], 0.0032, 6), bare); S.add(turn([[0.0235, 0.3585], [0.0225, 0.3612], [0.0215, 0.3585]], 20, 'z').translate(0, y, 0), vio);
  // the plumb bob, hung from an arm out front, pointing at what it believes in
  F.add(tube([[0.034, y + 0.05, 0.172], [0.056, y + 0.075, 0.18], [0.068, y + 0.074, 0.2]], 0.0038, 14, 7), yel); const B = P('bob', [0.068, y + 0.072, 0.2]), h = [0.068, y + 0.072, 0.2], u = [0.034, y + 0.02, cz + 0.022], at = (t) => h.map((v, i) => v + (u[i] - v) * t); B.add(rod(at(0), at(0.52), 0.0009, 5), fin(0xd8c79a, 0.9)); { const g = turn([[0.0005, 0], [0.005, 0.003], [0.0055, 0.008], [0.0115, 0.013], [0.012, 0.024], [0.0065, 0.036], [0.0004, 0.052]], 14, 'z'), d = new THREE.Vector3(u[0] - h[0], u[1] - h[1], u[2] - h[2]).normalize(), p = at(0.5); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d))).translate(...p); B.add(g, brass); }
  // lift cable on its drum, and the demonstration weight that keeps the back down
  F.add(turn([[0.001, -0.052], [0.034, -0.052], [0.036, -0.048], [0.036, -0.044], [0.027, -0.043], [0.027, -0.01], [0.036, -0.009], [0.036, -0.004], [0.034, 0], [0.001, 0]], 24, 'z').translate(0, y, 0), iron); for (let i = 0; i < 6; i++) F.add(new THREE.TorusGeometry(0.0292, 0.003, 6, 26).translate(0, y, -0.0395 + i * 0.0054), fin(0x8c8a84, 0.45, 0.85, 0.35)); F.add(tube([[0.02, y + 0.022, -0.012], [0.03, y + 0.046, 0.006], [0.026, y + 0.066, 0.05], [0.018, y + 0.068, 0.12], [0.02, y + 0.052, 0.166]], 0.0032, 26, 6), fin(0x8c8a84, 0.45, 0.85, 0.35));
  const wt = (z, k) => { F.add(plate(0.052 * k, [[z + 0.02 * k, y - 0.055 * k], [z + 0.014 * k, y + 0.03 * k, 0.003], [z - 0.014 * k, y + 0.03 * k, 0.003], [z - 0.02 * k, y - 0.055 * k]], 0.003), iron); F.add(new THREE.TorusGeometry(0.0095 * k, 0.0026, 6, 16).rotateY(Math.PI / 2).translate(0, y + 0.037 * k, z), brass); for (const s of [1, -1]) F.add(rbox(0.001, 0.018 * k, 0.018 * k, 0.0004, s * 0.0262 * k, y - 0.016 * k, z), brass); }; wt(-0.074, 1); if (lv > 1) wt(-0.108, 0.78);
  if (lv > 2) { for (const s of [1, -1]) F.add(tube([[s * 0.06, y - 0.02, 0.012], [s * 0.066, y - 0.008, 0.05], [s * 0.046, y - 0.002, cz], [s * 0.066, y - 0.008, 0.126], [s * 0.06, y - 0.02, 0.17]], 0.0052, 24, 8), yel); lath([[0.04, cz - 0.004], [0.044, cz - 0.003], [0.044, cz + 0.003], [0.04, cz + 0.004], [0.04, cz - 0.004]], fin(0xb48cff, 0.4, 0.4, 0, 0.7)); }
  return { muzzle: [0, y, 0.368], eject: null, hold: { reach: 0.4, drop: -0.06, in: 0.04, cant: 0.08 }, kick: { z: 0.12, p: 0.3, r: 0.1, w: 7.5, d: 0.62, body: 1.2, shell: null, flash: 0, cyc: 0.6, sled: 0.05 } };
};
const MAKE = { pistol, smg, scatter, rail, thumper, second, hush, gardener, yesterday, heavy, growth, nerve, learner, openwide, falsealarm, jointcustody, twoweeks, pullup, matchstick, thetaxman, whitenoise, peckingorder, brinedog, thelull, thunderhead, hearthbreaker };

// -> { group, parts: {name: Object3D}, muzzle, eject, hold, kick, id }
export function buildGun(id, mat, lv = 1, tintHex = null) {
  const molds = {}, piv = {}, P = (n, p) => { if (p) piv[n] = p; return (molds[n] ??= new Mold()); };
  const spec = (MAKE[id] || pistol)(P, lv, tintHex ? fin(tintHex, 0.4, 0, 0, 2.2) : null), group = new THREE.Group(), parts = {};
  for (const n in molds) { const o = new THREE.Group(), m = molds[n].mesh(mat), p = piv[n] || [0, 0, 0]; o.position.set(...p); m.position.set(-p[0], -p[1], -p[2]); o.add(m); o.userData.home = o.position.clone(); parts[n] = o; group.add(o); }
  if (spec.glass) { const m = new THREE.Mesh(spec.glass, glassMat); m.renderOrder = 3; group.add(m); }
  const g = { id, lv, group, parts, ...spec, t: 9, turn: 0 }; if (OLD[id]) OLD[id](g, parts, 9, 0); // at rest from the first picture on
  return g;
}

// run the action: t = seconds since the shot
export function cycleGun(g, dt) {
  g.t += dt; const k = g.kick, t = g.t, p = g.parts, back = (a, b, l) => (t < a ? t / a : t < a + b ? 1 - (t - a) / b : 0) * l;
  const own = CYCLE[g.id] || OWN[g.id] || OLD[g.id]; if (own) own(g, p, t, dt);
  else if (g.id === 'pistol') { p.slide.position.z = -back(0.022, 0.06, 0.036); p.hammer.rotation.x = -back(0.02, 0.05, 0.7) - 0.0; p.barrel.rotation.x = -back(0.02, 0.06, 0.03); }
  else if (g.id === 'smg') p.bolt.position.z = -back(0.018, 0.035, 0.05);
  else if (g.id === 'scatter') { const u = t - 0.24; p.pump.position.z = -(u < 0 ? 0 : u < 0.09 ? u / 0.09 : u < 0.14 ? 1 : u < 0.24 ? 1 - (u - 0.14) / 0.1 : 0) * 0.075; }
  else if (g.id === 'rail') { p.slide.position.z = -back(0.03, 0.34, k.sled); p.glow.position.z = p.slide.position.z * 0.6; const s = 1 + 0.05 * Math.max(0, 1 - t * 4); p.glow.scale.set(s, s, 1); p.glow.position.y = -0.082 * (s - 1); }
  else if (g.id === 'thumper') { p.slide.position.z = -back(0.03, 0.25, k.sled); const u = Math.min(1, Math.max(0, (t - 0.16) / 0.14)); p.drum.rotation.z = -1.0472 * (g.turn - 1 + u * u * (3 - 2 * u)); }
  else if (g.id === 'second') { // the eyes look about in small steps, quicker after a shot
    p.slide.position.z = -back(0.018, 0.07, 0.022); g.look = (g.look || 0) - dt * (t < 0.7 ? 3 : 1); if (g.look <= 0) { g.look = 0.22 + Math.random() * 0.5; for (const n of ['eye', 'eye2', 'eye3']) if (p[n]) { p[n].wy = t < 0.5 ? 0 : (Math.random() - 0.5) * 1.5; p[n].wx = t < 0.5 ? 0 : (Math.random() - 0.5) * 0.7; } }
    const q = 1 - Math.exp(-dt * 38); for (const n of ['eye', 'eye2', 'eye3']) if (p[n]) { p[n].rotation.y += ((p[n].wy || 0) - p[n].rotation.y) * q; p[n].rotation.x += ((p[n].wx || 0) - p[n].rotation.x) * q; }
  } else if (g.id === 'hush') { p.slide.position.z = t < 0.3 ? -Math.min(1, t / 0.05) * 0.012 : Math.max(0, 1 - (t - 0.3) / 0.3) * k.sled; const s = 1 + 0.05 * Math.max(0, 1 - Math.abs(t - 0.34) * 7) * Math.sin(t * 90); p.slide.scale.set(s, s, 1); p.slide.position.y = -0.082 * (s - 1); } // breathes in, then out
  else if (g.id === 'gardener') { const sq = t < 0.07 ? t / 0.07 : Math.max(0, 1 - (t - 0.07) / 0.8), c = 1 - 0.55 * sq; p.bellows.scale.z = c; p.board.position.z = 0.01 + (-0.088 - 0.01) * c; const u = clamp01((t - 0.55) / 0.75), b = t > 8 ? 1 : u * u * (3 - 2 * u); p.ball.scale.setScalar(Math.max(0.001, b)); } // the next one swells up under the glass
  else if (g.id === 'yesterday') { p.slide.position.z = -back(0.05, 0.5, k.sled); p.glow.position.z = p.slide.position.z; const late = 1.4 - 0.1 * g.lv, a = -6.2832 * (t < late ? t / late : 0); p.hand.rotation.x = -a; p.hand2.rotation.z = a; } // once round, and the shot lands again
  else if (g.id === 'heavy') { p.slide.position.z = -back(0.04, 0.5, k.sled); g.sway = (g.sway || 0) + dt; const s = 1 - 0.75 * Math.max(0, 1 - t / 0.9); p.crumb.scale.setScalar(s); p.crumb.rotation.set(g.sway * 0.31, g.sway * 0.47, 0); const w = Math.max(0, 1 - t / 1.1); p.bob.rotation.set(0.05 * Math.sin(g.sway * 2.1) + 0.5 * w * Math.sin(t * 9), 0.05 * Math.sin(g.sway * 1.7) - 0.4 * w * Math.sin(t * 11), 0); } // while it is out, the bob hangs loose
}
const clamp01 = (v) => Math.min(1, Math.max(0, v));
export function fireGun(g) { g.t = 0; g.turn = (g.turn % 6) + 1; }
