import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, rbox } from './mold.js';

// ---------------------------------------------------------------------------
// Sidearms of the wasteland. Origin in the palm, barrel down +z, sights +y,
// metres. Moving parts are separate meshes so an action can cycle; `hold` tells
// the arm solver how the thing is carried, `kick` how it fights back.
// ---------------------------------------------------------------------------

// side profile (z, y) cut from plate w thick, edges broken; holes are profiles
function plate(w, pts, b = 0.0025, holes = [], x = 0) {
  const path = (P, C) => { const s = new C(); P.forEach(([z, y, r], i) => {
    if (!r) { if (i) s.lineTo(z, y); else s.moveTo(z, y); return; } // rounded corner
    const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length], u = [a[0] - z, a[1] - y], v = [c[0] - z, c[1] - y], lu = Math.hypot(...u), lv = Math.hypot(...v), q = Math.min(r, lu * 0.49, lv * 0.49);
    const p0 = [z + (u[0] / lu) * q, y + (u[1] / lu) * q], p1 = [z + (v[0] / lv) * q, y + (v[1] / lv) * q]; if (i) s.lineTo(...p0); else s.moveTo(...p0); s.quadraticCurveTo(z, y, ...p1); }); s.closePath(); return s; };
  const S = path(pts, THREE.Shape); for (const h of holes) S.holes.push(path(h, THREE.Path));
  const g = new THREE.ExtrudeGeometry(S, { depth: Math.max(0.001, w - 2 * b), bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 5 });
  return g.translate(0, 0, -(w - 2 * b) / 2).rotateY(-Math.PI / 2).translate(x, 0, 0);
}
const hollow = (z0, z1, R, r, y, seg = 18) => turn([[r, z1 - 0.02], [r, z1 - 0.0015], [r + 0.0015, z1], [R - 0.0015, z1], [R, z1 - 0.0015], [R, z0], [0.001, z0]], seg, 'z').translate(0, y, 0);
const screw = (K, f, x, y, z, r = 0.0035) => K.add(turn([[r, 0], [r, 0.0014], [r * 0.7, 0.002], [0.0005, 0.002]].map(([a, b]) => [a, b * Math.sign(x)]), 8).translate(x, y, z), f);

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
const MAKE = { pistol, smg, scatter, rail, thumper };

// -> { group, parts: {name: Object3D}, muzzle, eject, hold, kick, id }
export function buildGun(id, mat, lv = 1, tintHex = null) {
  const molds = {}, piv = {}, P = (n, p) => { if (p) piv[n] = p; return (molds[n] ??= new Mold()); };
  const spec = (MAKE[id] || pistol)(P, lv, tintHex ? fin(tintHex, 0.4, 0, 0, 2.2) : null), group = new THREE.Group(), parts = {};
  for (const n in molds) { const o = new THREE.Group(), m = molds[n].mesh(mat), p = piv[n] || [0, 0, 0]; o.position.set(...p); m.position.set(-p[0], -p[1], -p[2]); o.add(m); o.userData.home = o.position.clone(); parts[n] = o; group.add(o); }
  return { id, lv, group, parts, ...spec, t: 9, turn: 0 };
}

// run the action: t = seconds since the shot
export function cycleGun(g, dt) {
  g.t += dt; const k = g.kick, t = g.t, p = g.parts, back = (a, b, l) => (t < a ? t / a : t < a + b ? 1 - (t - a) / b : 0) * l;
  if (g.id === 'pistol') { p.slide.position.z = -back(0.022, 0.06, 0.036); p.hammer.rotation.x = -back(0.02, 0.05, 0.7) - 0.0; p.barrel.rotation.x = -back(0.02, 0.06, 0.03); }
  else if (g.id === 'smg') p.bolt.position.z = -back(0.018, 0.035, 0.05);
  else if (g.id === 'scatter') { const u = t - 0.24; p.pump.position.z = -(u < 0 ? 0 : u < 0.09 ? u / 0.09 : u < 0.14 ? 1 : u < 0.24 ? 1 - (u - 0.14) / 0.1 : 0) * 0.075; }
  else if (g.id === 'rail') { p.slide.position.z = -back(0.03, 0.34, k.sled); p.glow.position.z = p.slide.position.z * 0.6; const s = 1 + 0.05 * Math.max(0, 1 - t * 4); p.glow.scale.set(s, s, 1); p.glow.position.y = -0.082 * (s - 1); }
  else if (g.id === 'thumper') { p.slide.position.z = -back(0.03, 0.25, k.sled); const u = Math.min(1, Math.max(0, (t - 0.16) / 0.14)); p.drum.rotation.z = -1.0472 * (g.turn - 1 + u * u * (3 - 2 * u)); }
}
export function fireGun(g) { g.t = 0; g.turn = (g.turn % 6) + 1; }
