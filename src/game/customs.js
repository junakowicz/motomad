import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { S as X, Skin, rng, cut, dent, thick, slab, bolted, wrapped, clampOn, jerry, bedroll, ammoBox, lampCan, loom, noise3, stud } from './scrap.js';
import { makeWheel, guard, forks, caliper, lump, drive, cable, oddPaint, HP, numberMat, decal, numPlate, podFilter, mix } from './bikeParts.js';
import { bitoBikes } from './bitoBikes.js';

// ---------------------------------------------------------------------------
// The machines you have to earn: rat rod, bobber, cruiser, supermoto, board
// tracker, skeleton racer, streamliner and an electric one. Each entry holds all
// that differs from bike to bike: where the wheels and steering sit (rig), the
// wheels, the body, and where extra parts go (tail, rack, discs, engine kit).
// bikeMesh.js puts them together. Same space as there: +z forward, x left, y up.
// ---------------------------------------------------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// a bike with a real fork: the wheel slides along the steering axis
const raked = ({ wf, wr, rf, rr, rake, armP, sag = 0.02, maxF = 0.06, maxR = 0.05, maxSteer = 0.46 }) => {
  const up = V(0, Math.cos(rake), -Math.sin(rake)); return { rake, axis: up, slide: up, pivot: V(0, 0.9, wf - (0.9 - rf) * Math.tan(rake) - 0.02), wf, wr, rf, rr, armP: V(...armP), sag, maxF, maxR, maxSteer };
};
// a bike steered at the hub: the wheel turns a little inside its bodywork
const hubbed = ({ wf, wr, rf, rr, bars, armP }) => ({ axis: UP, slide: UP, pivot: V(...bars), wf, wr, rf, rr, armP: V(...armP), sag: 0.015, maxF: 0.035, maxR: 0.04, maxSteer: 0.3 });

// ---- parts --------------------------------------------------------------------
const both = (K, pts, r, f, seg = 18, rad = 8) => { for (const s of [1, -1]) K.add(tube(pts.map(([x, y, z]) => [x * s, y, z]), r, seg, rad), f); };
const welds = (K, pts, r = 0.02) => { for (const p of pts) for (const s of p[0] ? [1, -1] : [1]) K.add(turn([[r * 0.8, -0.008], [r * 1.12, -0.003], [r * 1.15, 0.003], [r * 0.8, 0.008]], 10, 'z').translate(p[0] * s, p[1], p[2]), X.weld); };
function coil(K, a, b, R, turns, wire, f) {
  const A = V(...a), D = V(...b).sub(A), l = D.length(), q = new THREE.Quaternion().setFromUnitVectors(UP, D.normalize());
  K.add(tube(Array.from({ length: turns * 8 + 1 }, (_, i) => { const t = i / (turns * 8), w = t * turns * 6.283; return [Math.cos(w) * R, t * l, Math.sin(w) * R]; }), wire, turns * 14, 5).applyQuaternion(q).translate(...a), f);
}
// an air-cooled cylinder standing on `at`, leaning `tilt` forward and `roll` sideways
function barrel(K, at, { tilt = 0, roll = 0, r = 0.07, h = 0.16, fins = 8, f, head, dome, seg = 24 }) {
  const G = (g, m) => K.add(place(g, ...at, tilt, 0, roll), m), p = h / fins, P = [[0.001, -0.02], [r * 0.7, -0.02]];
  for (let i = 0; i < fins; i++) { const R = r * (0.9 + 0.1 * Math.sin((i / fins) * 3.14)); P.push([r * 0.7, i * p], [R, i * p + p * 0.16], [R, i * p + p * 0.44], [r * 0.7, i * p + p * 0.6]); }
  G(turn(P, seg, 'y'), f); const H = [[r * 0.7, h]];
  for (let i = 0; i < 3; i++) { const y = h + 0.004 + i * p * 1.05, R = r * (1.1 - i * 0.05); H.push([R, y], [R, y + p * 0.34], [r * 0.76, y + p * 0.5]); }
  H.push([r * 0.72, h + p * 3.4], [r * 0.4, h + p * 4.1], [0.001, h + p * 4.2]); G(turn(H, seg, 'y'), head);
  if (dome) G(rbox(r * 1.35, 0.03, r * 0.85, 0.012, 0, h + p * 4.2, 0), dome);
  return (x, y, z) => V(x, y, z).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, 0, roll))).add(V(...at)).toArray();
}
// big narrow-angle twin: pushrods and carburettor on the right, drive on the left
function vtwin(K, M, { y = 0.4, z = 0.05, k = 1, ang = 0.4, fins = 8, f = M.cast, head = M.alloy, dome = M.steel, rods = M.chrome, filter = true }) {
  const T = (p) => p.map(([a, b]) => [a * k, b * k]);
  K.add(turn(T([[0.001, -0.095], [0.085, -0.095], [0.108, -0.082], [0.112, -0.07], [0.112, 0.07], [0.108, 0.082], [0.085, 0.095], [0.001, 0.095]]), 30).translate(0, y, z), f);
  K.add(rbox(0.19 * k, 0.15 * k, 0.2 * k, 0.03, 0, y - 0.005, z - 0.2 * k), f); K.add(rbox(0.15 * k, 0.05, 0.3 * k, 0.02, 0, y - 0.1 * k, z - 0.07 * k), M.steel);
  // primary case: one long oval of cast metal
  K.add(loft([[0, 0, 0, 0.001, 0.001, 1], [0.001, 0, 0, 0.2 * k, 0.085 * k, 0.8], [0.03, 0, 0, 0.198 * k, 0.083 * k, 0.8], [0.042, 0, 0, 0.17 * k, 0.062 * k, 0.8]], { seg: 28, sub: 1 }).rotateY(HP).translate(0.096 * k, y - 0.005, z - 0.1 * k), head);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; K.add(stud(0.007, 0.005).rotateY(HP).translate(0.096 * k + 0.036, y - 0.005 + Math.sin(a) * 0.069 * k, z - 0.1 * k + Math.cos(a) * 0.176 * k), M.steel); }
  // timing cover
  K.add(turn(T([[0.075, 0], [0.074, -0.022], [0.06, -0.034], [0.001, -0.036]]), 22).translate(-0.095 * k, y + 0.005, z + 0.01), head); K.add(turn(T([[0.026, 0], [0.026, -0.012], [0.001, -0.014]]), 14).translate(-0.13 * k, y + 0.005, z + 0.01), dome);
  const out = {};
  for (const e of [1, -1]) {
    const t = e * ang, at = [0, y + 0.08 * k * Math.cos(t), z + 0.08 * k * Math.sin(t)], W = barrel(K, at, { tilt: t, r: 0.076 * k, h: 0.15 * k, fins, f, head, dome });
    for (const d of [-0.022, 0.022]) { const a = W(-0.079 * k, 0.17 * k, d), b = [-0.098 * k, y + 0.05, z + e * 0.028 + d * 0.5]; K.add(rod(b, a, 0.0075 * k, 8), rods); K.add(rod(b, [b[0], b[1] + 0.03, b[2] + e * 0.008], 0.011 * k, 8), M.steel); }
    out[e > 0 ? 'front' : 'rear'] = W(-0.02, 0.185 * k, e * 0.07 * k);
  }
  const cy = y + 0.215 * k; K.add(rod([-0.03, cy, z], [-0.115 * k, cy - 0.004, z], 0.02 * k, 10), M.steel); K.add(rbox(0.05, 0.07, 0.055, 0.012, -0.085 * k, cy - 0.02, z), X.plate);
  if (filter) { K.add(turn(T([[0.001, 0], [0.066, 0], [0.07, -0.008], [0.07, -0.034], [0.062, -0.044], [0.001, -0.046]]), 26).translate(-0.112 * k, cy, z), head); K.add(turn(T([[0.0705, -0.012], [0.073, -0.012], [0.073, -0.03], [0.0705, -0.03]]), 26).translate(-0.112 * k, cy, z), X.rusty); }
  return out;
}
// girder / springer: two thin legs a side, a pair of coils at the top, a rocker at the axle
function springer(S, L, M, { rake, x = 0.075, ay, az, top = 0.97, f, spring = fin(0x5c2a1e, 0.6, 0.4, 0.6), r = 0.012, blades = false }) {
  const d = (y) => az - (y - ay) * Math.tan(rake), n = (y, o) => [y, d(y) + o]; const lo = ay + 0.045;
  for (const s of [1, -1]) {
    const leg = (o0, o1, y0, y1, q) => { const [a, za] = n(y0, o0), [b, zb] = n(y1, o1); S.add(blades ? loft([[a, s * x, za, q * 0.8, q * 1.5, 1], [(a + b) / 2, s * x * 0.92, (za + zb) / 2 + 0.004, q * 0.9, q * 2.1, 1], [b, s * x * 0.82, zb, q * 0.7, q * 1.4, 1]], { axis: 'y', seg: 10, sub: 4 }) : rod([s * x, a, za], [s * x * 0.86, b, zb], q, 10), f); };
    leg(-0.05, -0.022, lo, top, r); leg(0.012, 0.05, lo + 0.02, top - 0.075, r * 0.82);
    for (const y of [0.3, 0.62]) { const h = lo + (top - lo) * y; S.add(rod([s * x * 0.95, ...n(h, -0.038)], [s * x * 0.95, ...n(h, 0.026)], r * 0.6, 6), f); }
    L.add(loft([[0.05, 0, 0, 0.012, 0.012, 0.8], [0, 0, 0, 0.012, 0.017, 0.8], [-0.075, 0, 0.03, 0.011, 0.013, 0.8]], { seg: 10, sub: 2 }).translate(s * (x + 0.012), ay, az - 0.01), M.steel); L.add(turn([[0.001, -0.012], [0.017, -0.012], [0.017, 0.012], [0.001, 0.012]], 10).translate(s * (x + 0.028), ay, az), X.bolt);
    const [y0, z0] = n(top - 0.21, 0.044), [y1, z1] = n(top - 0.02, 0.052); coil(S, [s * x * 0.55, y0, z0], [s * x * 0.55, y1, z1], 0.02, 7, 0.0048, spring); S.add(rod([s * x * 0.55, y0 - 0.02, z0], [s * x * 0.55, y1 + 0.02, z1], 0.007, 8), M.steel);
  }
  for (const [y, o] of [[top - 0.012, 0.012], [top - 0.215, 0.012]]) S.add(rbox(x * 2 + 0.03, 0.022, 0.1, 0.01, 0, y, d(y) + o, -rake), M.cast);
  L.add(rod([-x, ay, az], [x, ay, az], 0.011), M.steel);
}
// leather on two coils; nose toward +z
function saddle(K, M, y, z, { w = 0.13, len = 0.32, f = X.leather, drop = 0.11, base = X.rusty, t = 0.014 }) {
  const half = (v) => (0.03 + (w - 0.03) * sm((v - 0.12) * 1.5)) * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.max(0, (v - 0.74) / 0.262), 2))) * Math.min(1, 0.45 + v * 7);
  K.add(thick(sheet((u, v) => { const s = u * 2 - 1; return [s * half(v), y + 0.034 * sm((v - 0.55) * 2.4) - 0.022 * (1 - v) ** 4 - Math.pow(Math.abs(s), 2.4) * (0.02 + 0.05 * (1 - v * 0.6)) - 0.012 * Math.sin(v * 3.1) * (1 - s * s), z + len * (0.55 - v)]; }, 18, 22), t), f);
  for (const s of [1, -1]) { coil(K, [s * w * 0.6, y - drop, z - len * 0.3], [s * w * 0.6, y - 0.022, z - len * 0.3], 0.023, 5, 0.0055, base); K.add(rod([s * w * 0.6, y - drop, z - len * 0.3], [s * 0.03, y - drop, z - len * 0.1], 0.009, 6), base); }
  K.add(rod([0, y - 0.03, z + len * 0.45], [0, y - drop, z + len * 0.4], 0.011, 8), base);
}
const grips = (S, M, a, b, r = 0.0165, f = X.leather) => { for (const s of [1, -1]) { const p = (q) => [q[0] * s, q[1], q[2]]; S.add(tube([p(a), p(a.map((v, i) => (v + b[i]) / 2)), p(b)], (t) => r + 0.0028 * ((t * 10) % 1), 40, 9), f); const e = V(...b).sub(V(...a)).normalize(), c = V(...b).addScaledVector(e, -0.13); S.add(tube([p([c.x, c.y - 0.004, c.z + 0.012]), p([c.x + e.x * 0.05, c.y - 0.004, c.z + 0.045]), p([b[0] - 0.005, b[1] - 0.004, b[2] + 0.05])], 0.0055, 8, 6), M.steel); } };
function chain(A, M, { x = -0.095, py, pz, ay, az, R = 0.1, q = 0.038 }) {
  A.add(turn([[R * 0.62, x - 0.003], [R, x - 0.003], [R, x + 0.003], [R * 0.62, x + 0.003], [R * 0.62, x - 0.003]], 30).translate(0, ay, az), M.steel); for (let i = 0; i < 5; i++) A.add(place(rbox(0.006, R * 0.68, 0.02, 0.002, 0, R * 0.36, 0), x, ay, az, (i / 5) * 6.283), M.steel);
  A.add(tube([[x, ay + R, az], [x, py + q, pz], [x, py, pz + q], [x, py - q, pz], [x, ay - R, az], [x, ay, az - R], [x, ay + R, az]], 0.0078, 60, 5), fin(0x3a2c20, 0.6, 0.7, 0.5));
}
const pegs = (K, M, [x, y, z], from) => { for (const s of [1, -1]) { K.add(rod([s * from[0], from[1], from[2]], [s * (x - 0.05), y - 0.022, z], 0.011, 8), M.steel); K.add(rod([s * (x - 0.055), y - 0.022, z], [s * (x + 0.055), y - 0.022, z], 0.014, 10), X.rusty); } };
const openEnd = (K, M, p, d, r) => K.add(turn([[r * 0.72, 0.004], [r * 1.05, 0.004], [r * 1.05, -0.012], [r * 0.72, -0.03]], 16, 'z').applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...d).normalize())).translate(...p), M.dark);
const gauge = (K, M, x, y, z, r = 0.032, tip = -0.7) => { K.add(turn([[0.001, 0.012], [r * 0.9, 0.01], [r, 0], [r * 0.94, -0.03], [0.001, -0.034]], 18, 'y').rotateX(tip).translate(x, y, z), M.cast); K.add(turn([[0.001, 0.0135], [r * 0.86, 0.0115]], 18, 'y').rotateX(tip).translate(x, y, z), fin(0xa39a80, 0.4)); };
const wood = (seed, a = 0x6e4a2a, b = 0x3a2414) => ({ ...fin(a, 0.72, 0, 0.1, 0, 0), c: (x, y, z) => mix(a, b, clamp(noise3(x * 60 + seed, y * 60, z * 5) * 1.25 - 0.2, 0, 1)) });

// what each engine level bolts on, at places the machine names
const engineKit = ({ pipe, blower, stacks = [], cover }) => (K, lvl) => {
  const hot = fin(0x5f4534, 0.5, 0.85, 0.75), chrome = fin(0x77736c, 0.42, 0.9, 0.55);
  if (lvl >= 1) { K.add(tube(pipe, (t) => 0.021 + 0.022 * sm((t - 0.55) * 4) + (t > 0.96 ? -0.006 : 0), 40, 12), hot); clampOn(K, pipe, 0.022, 0.12); clampOn(K, pipe, 0.043, 0.86); }
  if (lvl >= 2) { const [x, y, z] = blower, s = Math.sign(x) || 1; K.add(rbox(0.07, 0.09, 0.14, 0.016, x, y, z), chrome); for (let i = 0; i < 5; i++) K.add(rbox(0.078, 0.096, 0.008, 0.003, x, y, z - 0.052 + i * 0.026), chrome); K.add(turn([[0.02, 0], [0.034, s * 0.02], [0.046, s * 0.05], [0.042, s * 0.05], [0.028, s * 0.02], [0.016, 0]], 18).translate(x + s * 0.034, y + 0.008, z), M_BRASS); }
  if (lvl >= 3) { for (const p of stacks) { K.add(tube(p, 0.016, 12, 9), hot); openEnd(K, { dark: fin(0x0c0b0a, 0.9) }, p[p.length - 1], V(...p[p.length - 1]).sub(V(...p[p.length - 2])).toArray(), 0.016); } if (cover) K.add(rbox(...cover), fin(0x5c2018, 0.6, 0.2, 0.5)); }
};
const M_BRASS = fin(0x8a6a30, 0.38, 0.9, 0.3);

// ---- rat rod: four dead bikes, one live one -------------------------------------
function buildRat(R, grp, mat, M, number) {
  const { K, S, L, A: W, bare } = R, G = CUSTOMS.rat.rig, r = rng(number), P = M.paint, odd = oddPaint(r), d = (y) => G.wf - (y - G.rf) * Math.tan(G.rake);
  // a chopper: the neck cut and stood up, the fork half as long again as it left the factory
  springer(S, L, M, { rake: G.rake, x: 0.074, ay: G.rf, az: G.wf, top: 1.05, f: X.rusty });
  K.add(tube([[0, 1.0, d(1.0) - 0.035], [0, 0.955, 0.33], [0, 0.79, -0.08], [0, 0.65, -0.27]], 0.021, 18, 10), X.rusty); K.add(turn([[0.026, -0.1], [0.03, -0.095], [0.03, 0.09], [0.026, 0.095]], 14, 'y').rotateX(-G.rake).translate(0, 0.94, d(0.94) - 0.035), X.rusty);
  both(K, [[0.012, 0.88, d(0.88) - 0.045], [0.05, 0.66, 0.5], [0.095, 0.28, 0.3], [0.1, 0.235, 0], [0.11, 0.27, -0.36], [0.125, G.rr, G.wr]], 0.0155, X.rusty, 34); both(K, [[0.015, 0.68, -0.23], [0.09, 0.52, -0.46], [0.125, G.rr + 0.01, G.wr]], 0.0145, X.rusty); both(K, [[0.01, 0.7, -0.2], [0.075, 0.26, -0.2]], 0.014, X.rusty, 6);
  welds(K, [[0, 0.79, -0.08], [0, 0.955, 0.33], [0.095, 0.28, 0.3], [0.11, 0.27, -0.36], [0.09, 0.52, -0.46]], 0.017);
  for (const s of [1, -1]) K.add(place(slab(0.14, 0.1, number + s, { bend: 0.002, chop: 0.5 }), s * 0.118, 0.4, -0.5, 0, s * HP, s * 0.7), X.plate);
  const e = vtwin(K, M, { y: 0.41, z: 0.07, f: M.cast, head: X.plate, dome: X.rusty, rods: X.bolt }); loom(K, [0.02, 0.72, 0.18], [-0.09, 0.45, 0.02], number, 4, 0.05);
  // tank: a rusted-out peanut with somebody's target practice in it
  const tank = dent(loft([[0.46, 0, 1.012, 0.042, 0.026, 0.8], [0.39, 0, 1.0, 0.09, 0.056, 0.78], [0.24, 0, 0.955, 0.108, 0.068, 0.76], [0.09, 0, 0.892, 0.08, 0.052, 0.8], [0.0, 0, 0.848, 0.036, 0.024, 0.85]], { seg: 34, sub: 6 }), number, 0.005, 11, [[0.1, 0.97, 0.27, 0.04, 0.015], [-0.09, 0.93, 0.16, 0.045, 0.016], [0.03, 1.03, 0.32, 0.035, 0.01]]), ts = new Skin([tank]);
  K.add(tank, { ...X.rusty, p: 0 }); ts.patch(K, P, [0.4, 0.965, 0.27], [-1, 0, 0], 0.22, 0.08, 0.36, { chop: 0.8, t: 0.0008, lift: 0.0016, seed: number, nu: 16, nv: 8 }).patch(K, P, [-0.4, 0.955, 0.24], [1, 0, 0], 0.19, 0.08, -0.4, { chop: 0.9, t: 0.0008, lift: 0.0016, seed: number + 3, nu: 16, nv: 8 }).patch(K, X.plate, [0.04, 1.4, 0.18], [0, -1, 0], 0.07, 0.09, 0.2, { bolt: X.bolt, seed: number });
  for (const [y, z] of [[0.985, 0.33], [0.955, 0.3], [0.955, 0.19], [0.915, 0.14], [0.925, 0.24]]) ts.patch(K, fin(0x070606, 1), [0.4, y, z], [-1, 0, 0], 0.017, 0.017, 0, { nu: 3, nv: 3, chop: 0.6, t: 0.0004, lift: 0.0034 });
  K.add(turn([[0.034, 0], [0.036, 0.014], [0.028, 0.02], [0.001, 0.02]], 12, 'y').translate(0, 1.036, 0.32), X.bolt);
  // tractor seat on valve springs, a sack for comfort
  saddle(K, M, 0.725, -0.42, { w: 0.165, len: 0.3, f: X.plate, drop: 0.13, t: 0.005 }); K.add(dent(loft([[-0.32, 0, 0.73, 0.06, 0.012, 0.8], [-0.39, 0, 0.735, 0.115, 0.018, 0.75], [-0.49, 0, 0.755, 0.125, 0.02, 0.75], [-0.53, 0, 0.77, 0.09, 0.012, 0.8]], { seg: 22, sub: 4 }), 4, 0.006, 22), X.canvas);
  // rear guard bent out of a road sign
  K.add(thick(dent(cut(guard(G.rr, G.wr, 0.378, 0.1, -1.3, 0.2, 0.035), (x, y, z) => y - 0.42 + (noise3(x * 30, 2, z * 20) - 0.5) * 0.05), number, 0.005, 12), 0.004), { ...fin(0x9a7a1c, 0.6, 0.15, 0.5, 0, 1), c: (x, y, z) => ((((x * 0.9 + y + z) * 9) % 1) + 1) % 1 < 0.45 ? 0x1b1814 : 0x8a6a18 }); both(K, [[0.1, 0.62, -0.78], [0.13, 0.5, -0.74], [0.13, G.rr, G.wr]], 0.008, X.rusty, 8, 6);
  // rebar sissy bar
  K.add(tube([[-0.11, 0.62, -0.78], [-0.105, 0.98, -0.88], [-0.07, 1.16, -0.93], [0, 1.27, -0.96], [0.07, 1.16, -0.93], [0.105, 0.98, -0.88], [0.11, 0.62, -0.78]], (t) => 0.0085 + 0.001 * Math.sin(t * 420), 100, 6), X.rusty); for (const [y, z] of [[0.86, -0.847], [1.0, -0.886]]) K.add(rod([-0.104, y, z], [0.104, y, z], 0.006, 6), X.rusty); K.add(rod([0, 0.86, -0.847], [0, 1.26, -0.958], 0.006, 6), X.rusty);
  K.add(dent(loft([[0.83, 0, -0.815, 0.075, 0.018, 0.7], [0.88, 0, -0.822, 0.095, 0.03, 0.7], [0.99, 0, -0.853, 0.09, 0.028, 0.7], [1.03, 0, -0.872, 0.06, 0.014, 0.75]], { axis: 'y', seg: 22, sub: 4 }), 6, 0.004, 18), X.leather); // back pad
  if (!bare) bedroll(K, 0, 0.79, -0.765, 0.32, 0.058, number); jerry(K, [0.185, 0.55, -0.44, 0.12, 0, 0], number % 2 ? odd : fin(0x565b42, 0.7, 0.05, 0.45, 0, 1), 0.085, 0.24, 0.17); ammoBox(K, [-0.215, 0.6, -0.5, 0.1, 0, 0], X.rusty); K.add(rod([0.09, 0.48, -0.44], [0.2, 0.42, -0.44], 0.008, 6), X.rusty); K.add(rod([-0.09, 0.52, -0.5], [-0.23, 0.505, -0.5], 0.008, 6), X.rusty);
  // open pipes, wrapped where the leg is, sawn off by eye
  for (const [p0, dy, dz, x] of [[e.front, 0, 0, 0.175], [e.rear, 0.1, -0.02, 0.165]]) {
    const pts = p0 === e.front ? [p0, [-0.1, p0[1] - 0.02, p0[2] + 0.06], [-x, 0.42, 0.2], [-x, 0.34, 0.02], [-x - 0.01, 0.36, -0.36]] : [p0, [-0.1, p0[1] - 0.03, p0[2] - 0.07], [-x, 0.5, -0.16], [-x - 0.008, 0.455, -0.36]];
    wrapped(K, pts, 0.0225, 24, 80); const a = pts[pts.length - 1], b = [a[0] - 0.012, a[1] + 0.12 + dy * 0.2, a[2] - 0.34 + dz]; K.add(tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.02, (a[2] + b[2]) / 2], b], 0.0265, 14, 12), X.rusty); clampOn(K, [a, b], 0.0265, 0.1); openEnd(K, M, b, [-0.02, 0.4, -1], 0.0265);
  }
  chain(W, M, { py: 0.4, pz: -0.14, ay: G.rr, az: G.wr }); // and a saw blade where the chain guard was
  { const R0 = 0.115, c = [0.148, 0.402, -0.09]; K.add(turn([[0.02, 0], [R0, 0], [R0, 0.004], [0.02, 0.004]], 40).translate(...c), X.bolt); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; K.add(place(rbox(0.004, 0.022, 0.016, 0.0015, 0, R0 + 0.006, 0, 0.5), c[0] + 0.002, c[1], c[2], a), X.bolt); } K.add(turn([[0.026, 0], [0.026, 0.014], [0.001, 0.016]], 10).translate(...c), X.rusty); }
  lampCan(S, M, 0, 0.9, 0.8, 0.078, true); lampCan(S, M, 0.12, 0.85, 0.765, 0.042, false, false); S.add(rod([0, 0.88, 0.71], [0, 0.865, 0.64], 0.014, 8), X.rusty); S.add(rod([0, 0.83, 0.72], [0.115, 0.83, 0.735], 0.007, 6), X.rusty);
  { const H = [[0.06, 1.082, 0.485], [0.135, 1.1, 0.47], [0.225, 1.165, 0.41], [0.285, 1.228, 0.34], [0.325, 1.228, 0.25], [0.347, 1.2, 0.17], [0.366, 1.16, 0.06]]; // ape hangers: water pipe, bent round a lamp post
    S.add(tube([...H.map(([x, y, z]) => [-x, y, z]).reverse(), ...H], 0.0125, 90, 9), X.rusty); S.add(rod([-0.215, 1.156, 0.417], [0.215, 1.156, 0.417], 0.0085, 8), X.rusty); welds(S, [[0.215, 1.156, 0.417]], 0.013); }
  for (const s of [1, -1]) S.add(rod([s * 0.05, 1.03, 0.525], [s * 0.05, 1.09, 0.483], 0.0135, 8), M.steel); grips(S, M, [0.345, 1.204, 0.18], [0.366, 1.16, 0.06]);
  for (const s of [1, -1]) cable(K, M, [[s * 0.31, 1.225, 0.29], [s * 0.2, 1.1, 0.57], [s * 0.06, 0.82, 0.6], [s * 0.09, 0.5, 0.36]]);
  pegs(K, M, [0.25, 0.4, 0.33], [0.085, 0.36, 0.33]);
  K.add(rbox(0.07, 0.035, 0.02, 0.006, 0.05, 0.62, -0.995, 0.35), M.dark); K.add(rbox(0.056, 0.024, 0.012, 0.004, 0.05, 0.618, -1.007, 0.35), M.tail); K.add(place(slab(0.15, 0.09, number + 21, { bend: 0.01 }), -0.04, 0.52, -1.045, 0.3, Math.PI, 0.12), fin(0x6f6a58, 0.7, 0.3, 0.7, 0, 1));
  const nm = numberMat(number); numPlate(K, grp, nm, [0.165, 0.75, 0.16], 1, odd, 0.19, 0.16, number + 31, 0.1); K.add(rod([0.16, 0.79, 0.16], [0.02, 0.875, 0.16], 0.007, 6), X.rusty);
}

// ---- bobber: everything that did not help it move has been cut off ----------------
function buildBob(R, grp, mat, M, number) {
  const { K, S, L, A: W, bare } = R, G = CUSTOMS.bob.rig, r = rng(number), P = M.paint, A = M.accent, d = (y) => G.wf - (y - G.rf) * Math.tan(G.rake), blk = fin(0x1d1c1b, 0.5, 0.35, 0.35);
  forks(S, L, M, { usd: false, top: 0.95, x: 0.118, ay: G.rf, az: G.wf, rake: G.rake, mid: 0.56, tubeF: M.chrome, slideF: blk }); caliper(L, M, 0.09, G.rf + 0.02, G.wf - 0.14, 0.4, M.cast);
  for (const s of [1, -1]) S.add(loft([[0.62, 0, 0, 0.034, 0.034, 1], [0.72, 0, 0, 0.036, 0.036, 1], [0.8, 0, 0, 0.034, 0.034, 1]], { axis: 'y', seg: 14, sub: 2 }).translate(0, -0.71, 0).rotateX(-G.rake).translate(s * 0.118, 0.71, d(0.71)), blk); // gaiters
  K.add(tube([[0, 0.9, d(0.9) - 0.04], [0, 0.87, 0.2], [0, 0.72, -0.12], [0, 0.63, -0.22]], 0.024, 18, 10), blk); K.add(turn([[0.028, -0.09], [0.033, -0.085], [0.033, 0.08], [0.028, 0.085]], 14, 'y').rotateX(-G.rake).translate(0, 0.86, d(0.86) - 0.035), blk);
  both(K, [[0.012, 0.79, d(0.79) - 0.05], [0.055, 0.55, 0.36], [0.098, 0.25, 0.24], [0.105, 0.225, -0.02], [0.115, 0.26, -0.36], [0.13, G.rr, G.wr]], 0.017, blk, 34); both(K, [[0.018, 0.66, -0.18], [0.095, 0.52, -0.42], [0.13, G.rr + 0.01, G.wr]], 0.016, blk);
  welds(K, [[0.098, 0.25, 0.24], [0.115, 0.26, -0.36], [0.095, 0.52, -0.42]], 0.018);
  const e = vtwin(K, M, { y: 0.405, z: 0.03, f: fin(0x232322, 0.55, 0.5, 0.35), head: fin(0x2c2b2a, 0.5, 0.6, 0.35), dome: M.alloy });
  // small high tank, two-tone, hand-lined
  const tank = dent(loft([[0.4, 0, 0.905, 0.045, 0.03, 0.8], [0.32, 0, 0.91, 0.11, 0.07, 0.74], [0.14, 0, 0.895, 0.128, 0.08, 0.72], [-0.02, 0, 0.85, 0.092, 0.056, 0.78], [-0.09, 0, 0.82, 0.04, 0.026, 0.85]], { seg: 36, sub: 6 }), number, 0.003, 10, [[-0.12, 0.92, 0.18, 0.045, 0.012]]), ts = new Skin([tank]); K.add(tank, P);
  for (const s of [1, -1]) { ts.patch(K, A, [s * 0.4, 0.9, 0.16], [-s, 0, 0], 0.27, 0.075, s * 0.12, { nu: 18, nv: 8, chop: 0.5, t: 0.0006, lift: 0.0014, seed: number }); ts.bead(K, M_BRASS, [[s * 0.4, 0.955, 0.3], [s * 0.4, 0.945, 0.14], [s * 0.4, 0.895, -0.03]], [-s, 0, 0], 0.0026); }
  K.add(turn([[0.036, 0], [0.038, 0.012], [0.03, 0.02], [0.001, 0.021]], 14, 'y').translate(0.03, 0.976, 0.26), M.chrome);
  // oil bag and battery strapped where a seat post would be
  K.add(dent(turn([[0.001, -0.085], [0.06, -0.082], [0.078, -0.06], [0.082, 0], [0.078, 0.06], [0.06, 0.082], [0.001, 0.085]], 24).translate(0, 0.54, -0.205), 3, 0.003, 14), blk); for (const x of [-0.045, 0.045]) K.add(turn([[0.0805, -0.008], [0.084, -0.008], [0.084, 0.008], [0.0805, 0.008]], 24).translate(x, 0.54, -0.205), X.leather);
  saddle(K, M, 0.71, -0.36, { w: 0.14, len: 0.33, f: fin(0x5a3418, 0.62), drop: 0.12, base: M.steel });
  const fd = dent(guard(G.rr, G.wr, 0.392, 0.1, -1.12, 0.35, 0.045), number, 0.003, 12); K.add(thick(fd, 0.004), P); new Skin([fd]).patch(K, A, [0, 1.4, -0.72], [0, -1, 0], 0.05, 0.4, 0, { nu: 4, nv: 20, chop: 0, t: 0.0006, lift: 0.0012 }); both(K, [[0.1, 0.66, -0.86], [0.135, 0.52, -0.8], [0.135, G.rr, G.wr]], 0.009, blk, 10, 7);
  for (const [p0, y1, z1] of [[e.front, 0.34, -0.56], [e.rear, 0.415, -0.5]]) { // two short pipes, one over the other
    const f = p0 === e.front, pts = f ? [p0, [-0.09, p0[1] - 0.01, p0[2] + 0.055], [-0.165, 0.45, 0.2], [-0.17, 0.35, 0.05], [-0.172, y1, -0.2]] : [p0, [-0.09, p0[1] - 0.03, p0[2] - 0.05], [-0.165, 0.47, -0.12], [-0.17, 0.42, -0.24]];
    wrapped(K, pts, 0.022, 26, 80); const a = pts[pts.length - 1], b = [-0.178, y1, z1]; K.add(rod(a, b, 0.0275, 14), M.burnt); clampOn(K, [a, b], 0.0275, 0.06); openEnd(K, M, b, [0, 0, -1], 0.0275);
  }
  chain(W, M, { x: -0.105, py: 0.4, pz: -0.18, ay: G.rr, az: G.wr }); lampCan(S, M, 0, 0.78, 0.63, 0.078, true, number % 2 === 0); S.add(rod([0, 0.78, 0.54], [0, 0.78, 0.5], 0.014, 8), blk); S.add(rod([-0.11, 0.76, 0.53], [0.11, 0.76, 0.53], 0.008, 6), blk);
  S.add(tube([[-0.38, 0.93, 0.29], [-0.24, 0.945, 0.36], [-0.09, 0.965, 0.42], [0, 0.97, 0.425], [0.09, 0.965, 0.42], [0.24, 0.945, 0.36], [0.38, 0.93, 0.29]], 0.0128, 26, 8), blk); for (const s of [1, -1]) S.add(rod([s * 0.05, 0.93, 0.44], [s * 0.05, 0.968, 0.423], 0.016, 8), blk); grips(S, M, [0.26, 0.942, 0.35], [0.38, 0.93, 0.29]); gauge(S, M, 0, 0.985, 0.47, 0.034, 0.4);
  for (const s of [1, -1]) cable(K, M, [[s * 0.2, 0.955, 0.38], [s * 0.14, 0.92, 0.52], [s * 0.05, 0.72, 0.42], [s * 0.09, 0.5, 0.2]]);
  pegs(K, M, [0.25, 0.36, 0.06], [0.1, 0.26, 0.06]);
  // plate and lamp hung off the left end of the axle
  K.add(tube([[0.13, G.rr, G.wr], [0.19, 0.42, -0.8], [0.19, 0.5, -0.88]], 0.009, 10, 7), blk); K.add(place(slab(0.15, 0.11, number + 9, { bend: 0.006, chop: 0.1 }), 0.195, 0.52, -0.93, 0.1, Math.PI - 0.12, 0.04), fin(0x6f6a58, 0.7, 0.3, 0.7, 0, 1)); K.add(rbox(0.06, 0.03, 0.02, 0.008, 0.195, 0.6, -0.925), M.dark); K.add(rbox(0.05, 0.022, 0.012, 0.005, 0.195, 0.6, -0.938), M.tail); K.add(rbox(0.05, 0.018, 0.012, 0.004, 0, 0.56, -1.055, 0.6), M.tail);
  if (!bare) { K.add(rbox(0.05, 0.13, 0.17, 0.016, 0.155, 0.56, -0.34, 0.1), X.leather); for (const z of [-0.29, -0.39]) K.add(rbox(0.056, 0.134, 0.016, 0.004, 0.155, 0.56, z, 0.1), X.rope); }
  const nm = numberMat(number); numPlate(K, grp, nm, [-0.15, 0.56, -0.32], -1, A, 0.15, 0.13, number + 31, 0.06); K.add(rod([-0.145, 0.56, -0.32], [-0.08, 0.55, -0.26], 0.007, 6), blk);
}

// ---- cruiser: a church on two solid wheels ----------------------------------------
function buildFat(R, grp, mat, M, number) {
  const { K, S, L, A: W, bare } = R, G = CUSTOMS.fat.rig, r = rng(number), P = M.paint, A = M.accent, odd = oddPaint(r), d = (y) => G.wf - (y - G.rf) * Math.tan(G.rake), sh = (y, n = 0) => n + d(y);
  forks(S, L, M, { usd: false, top: 0.93, x: 0.142, ay: G.rf, az: G.wf, rake: G.rake, mid: 0.52, tubeF: M.chrome, slideF: M.chrome });
  for (const s of [1, -1]) S.add(loft([[0.56, 0, 0, 0.046, 0.05, 1], [0.7, 0, 0, 0.05, 0.056, 1], [0.86, 0, 0, 0.052, 0.058, 1], [0.92, 0, 0, 0.04, 0.046, 1]], { axis: 'y', seg: 18, sub: 3 }).translate(0, -0.72, 0).rotateX(-G.rake).translate(s * 0.142, 0.72, d(0.72)), P); // covers down the fork
  // nacelle and one big lamp
  S.add(dent(loft([[sh(0.8, 0.13), 0, 0.8, 0.115, 0.115, 1], [sh(0.8, 0.06), 0, 0.815, 0.125, 0.122, 0.95], [sh(0.8, -0.04), 0, 0.85, 0.12, 0.1, 0.9], [sh(0.8, -0.12), 0, 0.88, 0.08, 0.055, 0.9]], { seg: 30, sub: 5 }), number, 0.003, 10), P); lampCan(S, M, 0, 0.8, sh(0.8, 0.145), 0.104, true, number % 2 === 0);
  S.add(turn([[0.108, 0], [0.117, 0.008], [0.117, -0.02], [0.112, -0.028]], 30, 'z').translate(0, 0.8, sh(0.8, 0.145)), M.chrome); for (const s of [1, -1]) lampCan(S, M, s * 0.19, 0.74, sh(0.74, 0.09), 0.05, s > 0 && number % 3 !== 1, false); S.add(rod([-0.19, 0.74, sh(0.74, 0.03)], [0.19, 0.74, sh(0.74, 0.03)], 0.01, 8), M.chrome);
  // deep guards over both wheels
  const ff = dent(guard(G.rf, G.wf, 0.392, 0.118, -1.55, 0.95, 0.13), number, 0.004, 10, [[0.1, 0.62, 1.1, 0.07, 0.02]]), fr = dent(guard(G.rr, G.wr, 0.4, 0.145, -1.6, 0.85, 0.15), number + 1, 0.004, 10, [[-0.13, 0.66, -0.95, 0.07, 0.02]]);
  L.add(thick(ff, 0.004), P); K.add(thick(fr, 0.004), P); new Skin([ff]).patch(L, A, [0, 1.4, G.wf + 0.05], [0, -1, 0], 0.06, 0.55, 0, { nu: 4, nv: 26, chop: 0, t: 0.0008, lift: 0.0014 }); const rs = new Skin([fr]); rs.patch(K, A, [0, 1.4, G.wr - 0.08], [0, -1, 0], 0.08, 0.5, 0, { nu: 4, nv: 24, chop: 0, t: 0.0008, lift: 0.0014 }).patch(K, X.plate, [-0.5, 0.6, G.wr - 0.16], [1, 0, 0], 0.13, 0.08, 0.3, { bolt: X.bolt, seed: number });
  for (const s of [1, -1]) { L.add(rod([s * 0.115, 0.6, G.wf - 0.1], [s * 0.14, 0.52, d(0.52)], 0.009, 6), M.steel); K.add(tube([[s * 0.15, 0.5, -0.52], [s * 0.165, 0.56, -0.76], [s * 0.16, 0.54, -1.0]], 0.013, 14, 8), M.chrome); }
  // frame, mostly hidden
  K.add(tube([[0, 0.88, d(0.88) - 0.05], [0, 0.8, 0.2], [0, 0.68, -0.16], [0, 0.58, -0.32]], 0.026, 18, 10), M.dark); both(K, [[0.014, 0.76, d(0.76) - 0.06], [0.07, 0.5, 0.42], [0.12, 0.23, 0.3], [0.125, 0.21, -0.05], [0.13, 0.26, -0.42], [0.15, G.rr, G.wr]], 0.018, M.dark, 34); both(K, [[0.05, 0.6, -0.26], [0.13, 0.5, -0.5], [0.15, G.rr, G.wr]], 0.018, M.dark);
  const e = vtwin(K, M, { y: 0.42, z: 0.06, k: 1.14, head: M.chrome, dome: M.chrome });
  // wide teardrop, with a dashboard down its spine
  const tank = dent(loft([[0.5, 0, 0.835, 0.06, 0.035, 0.85], [0.42, 0, 0.84, 0.125, 0.08, 0.78], [0.24, 0, 0.825, 0.17, 0.102, 0.74], [0.04, 0, 0.77, 0.145, 0.088, 0.76], [-0.12, 0, 0.71, 0.09, 0.055, 0.82], [-0.2, 0, 0.68, 0.04, 0.025, 0.88]], { seg: 40, sub: 6 }), number, 0.003, 9, [[0.16, 0.84, 0.3, 0.06, 0.018], [-0.15, 0.82, 0.1, 0.06, 0.016]]), ts = new Skin([tank]); K.add(tank, P);
  for (const s of [1, -1]) { ts.patch(K, A, [s * 0.5, 0.81, 0.18], [-s, 0.1, 0], 0.32, 0.07, s * 0.16, { nu: 20, nv: 7, chop: 0.7, t: 0.0008, lift: 0.0015, seed: number + s }); ts.bead(K, M.chrome, [[s * 0.5, 0.775, 0.36], [s * 0.5, 0.745, 0.16], [s * 0.5, 0.69, -0.06]], [-s, 0, 0], 0.0034); }
  ts.patch(K, M.chrome, [0, 1.4, 0.16], [0, -1, 0], 0.085, 0.42, 0, { nu: 6, nv: 22, chop: 0.3, t: 0.006 }); gauge(K, M, 0, 0.945, 0.27, 0.048, 0.25); for (const s of [1, -1]) K.add(turn([[0.034, 0], [0.036, 0.012], [0.026, 0.02], [0.001, 0.021]], 14, 'y').rotateZ(-s * 0.35).translate(s * 0.095, 0.918, 0.24), M.chrome);
  // two-step seat, split along the piping
  K.add(dent(loft([[-0.14, 0, 0.645, 0.08, 0.03, 0.8], [-0.24, 0, 0.625, 0.15, 0.04, 0.74], [-0.42, 0, 0.615, 0.185, 0.048, 0.7], [-0.53, 0, 0.66, 0.185, 0.07, 0.7], [-0.58, 0, 0.71, 0.14, 0.05, 0.75], [-0.76, 0, 0.75, 0.115, 0.04, 0.75], [-0.86, 0, 0.745, 0.07, 0.02, 0.8]], { seg: 30, sub: 5 }), number, 0.006, 16), M.seat); K.add(loft([[-0.4, 0, 0.617, 0.188, 0.051, 0.7], [-0.46, 0, 0.628, 0.19, 0.056, 0.7]], { seg: 24, sub: 1 }), X.tape); for (let i = 0; i < 9; i++) for (const s of [1, -1]) K.add(turn([[0.001, 0.006], [0.007, 0.004], [0.009, 0]], 8).scale(s, 1, 1).translate(s * (0.176 + (i > 5 ? -0.01 : 0)), 0.61 + Math.max(0, i - 5) * 0.018, -0.26 - i * 0.034), M.chrome);
  // floorboards, crash bars, shotgun pipes
  for (const s of [1, -1]) { K.add(rbox(0.11, 0.016, 0.27, 0.008, s * 0.285, 0.282, 0.14, -0.06), M.steel); for (let i = 0; i < 6; i++) K.add(rbox(0.095, 0.008, 0.014, 0.003, s * 0.285, 0.293 + i * 0.0024 - 0.006, 0.04 + i * 0.04, -0.06), M.rubber); K.add(rod([s * 0.12, 0.25, 0.14], [s * 0.27, 0.272, 0.14], 0.013, 8), M.steel); K.add(tube([[s * 0.06, 0.62, 0.46], [s * 0.24, 0.6, 0.47], [s * 0.3, 0.46, 0.44], [s * 0.26, 0.3, 0.36], [s * 0.11, 0.24, 0.3]], 0.0145, 28, 9), M.chrome); }
  for (const [p0, y1] of [[e.front, 0.3], [e.rear, 0.385]]) {
    const f = p0 === e.front, pts = f ? [p0, [-0.12, p0[1] - 0.01, p0[2] + 0.06], [-0.19, 0.48, 0.28], [-0.2, 0.33, 0.12], [-0.2, y1, -0.14]] : [p0, [-0.12, p0[1] - 0.04, p0[2] - 0.05], [-0.19, 0.46, -0.1], [-0.2, y1, -0.24]]; K.add(tube(pts, 0.026, 34, 11), M.burnt); const a = pts[pts.length - 1];
    K.add(dent(tube([a, [-0.202, y1, -0.5], [-0.205, y1 + 0.005, -1.02]], (t) => 0.03 + 0.012 * sm(t * 7), 24, 14), number, 0.003, 14), M.chrome); clampOn(K, [a, [-0.202, y1, -0.5]], 0.043, 0.3); openEnd(K, M, [-0.205, y1 + 0.005, -1.02], [0, 0, -1], 0.041);
  }
  chain(W, M, { x: -0.125, py: 0.4, pz: -0.2, ay: G.rr, az: G.wr, R: 0.12 }); podFilter(K, -0.14, 0.7, 0.05, -1);
  // bags: one good, one an army leftover
  if (!bare) bedroll(K, 0, 0.838, -0.785, 0.4, 0.062, number); K.add(dent(rbox(0.12, 0.24, 0.32, 0.035, 0.225, 0.56, -0.78, 0, 0, -0.06), 5, 0.006, 12), X.leather); for (const z of [-0.7, -0.86]) K.add(rbox(0.126, 0.246, 0.022, 0.006, 0.226, 0.56, z, 0, 0, -0.06), X.rope); ammoBox(K, [-0.235, 0.6, -0.76, 0, 0, 0.04], odd);
  S.add(tube([[-0.39, 0.93, 0.24], [-0.28, 0.985, 0.33], [-0.12, 1.0, 0.42], [0, 0.985, 0.435], [0.12, 1.0, 0.42], [0.28, 0.985, 0.33], [0.39, 0.93, 0.24]], 0.0145, 30, 9), M.chrome); grips(S, M, [0.29, 0.98, 0.322], [0.39, 0.93, 0.24], 0.0175); for (const s of [1, -1]) cable(K, M, [[s * 0.25, 0.99, 0.36], [s * 0.18, 0.95, 0.52], [s * 0.1, 0.78, 0.46], [s * 0.1, 0.5, 0.3]]);
  K.add(rbox(0.11, 0.05, 0.03, 0.012, 0, 0.6, -1.13, 0.5), M.dark); K.add(rbox(0.09, 0.034, 0.014, 0.006, 0, 0.6, -1.147, 0.5), M.tail); K.add(place(slab(0.19, 0.11, number + 21, { bend: 0.008, chop: 0.1 }), 0, 0.5, -1.19, 0.25, Math.PI, 0.06), fin(0x6f6a58, 0.7, 0.3, 0.7, 0, 1));
  const nm = numberMat(number); numPlate(K, grp, nm, [0.292, 0.57, -0.78], 1, X.plate, 0.16, 0.14, number + 31, 0.05);
}

// ---- supermoto: a motocrosser that grew up in the city ------------------------------
function buildMotard(R, grp, mat, M, number) {
  const { K, S, L, A: W, bare } = R, G = CUSTOMS.motard.rig, r = rng(number), P = M.paint, A = M.accent, odd = oddPaint(r), tr = fin(0x8f3a14, 0.5, 0.35, 0.35, 0, 1);
  forks(S, L, M, { top: 1.05, x: 0.108, ay: G.rf, az: G.wf, rake: G.rake, mid: 0.6, tubeF: M.gold, slideF: M.chrome });
  caliper(L, M, 0.085, G.rf + 0.05, G.wf - 0.15, 0.5, fin(0x9a7a30, 0.45, 0.7, 0.25)); L.add(turn([[0.105, 0.064], [0.16, 0.064], [0.16, 0.069], [0.105, 0.069], [0.105, 0.064]], 40).translate(0, G.rf, G.wf), M.chrome);
  L.add(thick(dent(guard(G.rf, G.wf, 0.335, 0.07, -0.95, 0.62, 0.05), 3, 0.003, 14), 0.003), P);
  // mask: two flat planes and a slit of light, a stub of beak under it
  const mask = dent(sheet((u, v) => { const s = u * 2 - 1, w = 0.115 - Math.abs(v - 0.35) * 0.075; return [s * w, 1.045 - v * 0.27, 0.56 + v * 0.115 - Math.abs(s) * 0.055 + (v > 0.55 ? -(v - 0.55) * 0.12 : 0)]; }, 16, 16), number, 0.002, 14); S.add(thick(mask, 0.004), P); S.add(rbox(0.13, 0.022, 0.02, 0.006, 0, 0.862, 0.632), M.dark); S.add(rbox(0.116, 0.013, 0.014, 0.004, 0, 0.862, 0.641), M.lamp); lampCan(S, M, 0, 0.815, 0.628, 0.036, true, false);
  S.add(thick(dent(cut(sheet((u, v) => { const s = u * 2 - 1, w = 0.05 + 0.035 * Math.sin(v * 2.6); return [s * w, 0.77 + Math.sin(v * 2.4) * 0.03 - Math.pow(Math.abs(s), 2.2) * 0.022, 0.9 - v * 0.46]; }, 12, 18), (x, y, z) => 0.86 - z + (noise3(x * 45, 3, number) - 0.5) * 0.05), number, 0.003, 12), 0.003), A);
  // painted trellis: the whole point of having no fairing
  for (const s of [1, -1]) {
    const T = [[s * 0.04, 0.95, 0.4], [s * 0.115, 0.86, 0.2], [s * 0.13, 0.7, -0.05], [s * 0.115, 0.45, -0.2]], B = [[s * 0.04, 0.8, 0.44], [s * 0.12, 0.68, 0.26], [s * 0.135, 0.52, 0.04], [s * 0.115, 0.42, -0.19]];
    K.add(tube(T, 0.0165, 18, 8), tr); K.add(tube(B, 0.0145, 18, 8), tr); for (const [a, b] of [[0, 1], [1, 1], [1, 2], [2, 2], [2, 3]]) K.add(rod(T[a], B[b], 0.0098, 6), tr); welds(K, [T[1], T[2], B[1], B[2]].filter(() => s > 0), 0.0165);
    K.add(tube([[s * 0.11, 0.74, -0.1], [s * 0.09, 0.83, -0.42], [s * 0.045, 0.93, -0.8]], 0.012, 12, 8), M.steel); K.add(tube([[s * 0.115, 0.5, -0.22], [s * 0.095, 0.76, -0.5]], 0.0105, 8, 7), M.steel);
    // knife-edged shroud: one kept, one cut from tin
    const f = (u, v) => { const z = 0.45 - v * 0.2 - u * (0.5 - v * 0.42); return [s * (0.132 + 0.042 * Math.sin((1 - u) * 1.9) * (1 - v * 0.7)), 0.945 - v * 0.36 - u * 0.03 * (1 - v), z]; };
    K.add(thick(dent(cut(sheet(f, 18, 18), (x, y, z) => y - 0.6 + (z - 0.2) * 0.12 - (noise3(z * 22, 2, number + s) - 0.5) * (s > 0 ? 0.02 : 0.08)), number + s, 0.003, 12, [[s * 0.16, 0.8, 0.2, 0.05, 0.01]]), 0.0035), s > 0 ? P : odd); const sk = new Skin([sheet(f, 14, 14)]); sk.patch(K, A, [s * 0.5, 0.85, 0.14], [-s, 0, 0], 0.26, 0.05, -s * 0.55, { nu: 14, nv: 5, chop: 0.6, t: 0.0008, lift: 0.0056, seed: number }); if (s < 0) sk.patch(K, X.plate, [-0.5, 0.74, 0.26], [1, 0, 0], 0.09, 0.09, 0.2, { bolt: X.bolt, seed: number + 6, lift: 0.0065 });
    K.add(rbox(0.045, 0.2, 0.11, 0.008, s * 0.108, 0.7, 0.29, -0.2), M.dark); for (let i = 0; i < 6; i++) K.add(rbox(0.047, 0.007, 0.105, 0.002, s * 0.109, 0.628 + i * 0.029, 0.305 - i * 0.006, -0.2), M.steel);
    // tail: a blade, open underneath
    K.add(thick(dent(sheet((u, v) => { const z = -0.34 - u * 0.56, h = 0.085 * (1 - u * 0.62); return [s * (0.105 - u * 0.062 + 0.016 * Math.sin(v * 3.14)), 0.895 + u * 0.115 - v * h, z]; }, 18, 8), number + s, 0.0025, 14), 0.003), s > 0 ? P : A);
  }
  K.add(dent(loft([[0.3, 0, 0.93, 0.05, 0.03, 0.8], [0.22, 0, 0.935, 0.105, 0.052, 0.7], [0.06, 0, 0.9, 0.105, 0.055, 0.72], [-0.06, 0, 0.87, 0.075, 0.035, 0.78]], { seg: 28, sub: 5 }), number, 0.003, 12), P); K.add(turn([[0.034, 0], [0.036, 0.016], [0.028, 0.022], [0.001, 0.022]], 12, 'y').translate(0, 0.978, 0.2), M.gold);
  K.add(dent(loft([[0.12, 0, 0.945, 0.045, 0.018, 0.8], [0, 0, 0.915, 0.08, 0.04, 0.72], [-0.28, 0, 0.88, 0.11, 0.045, 0.7], [-0.56, 0, 0.94, 0.095, 0.036, 0.72], [-0.8, 0, 1.0, 0.045, 0.014, 0.8]], { seg: 26, sub: 6 }), number, 0.004, 16), M.seat); for (const z of [-0.2, -0.42]) K.add(loft([[z, 0, z < -0.3 ? 0.906 : 0.89, 0.108, 0.046, 0.7], [z - 0.045, 0, z < -0.3 ? 0.916 : 0.886, 0.109, 0.047, 0.7]], { seg: 20, sub: 1 }), X.tape);
  lump(K, M, { y: 0.45, z: 0.03, tilt: 0.16 }); podFilter(K, 0.115, 0.63, -0.1, 1); K.add(thick(dent(sheet((u, v) => { const a = (u * 2 - 1) * 1.1; return [Math.sin(a) * 0.135, 0.285 - Math.cos(a) * 0.05 + Math.pow(1 - v, 3) * 0.1, 0.25 - v * 0.4]; }, 14, 12), 5, 0.004, 15), 0.005), X.plate);
  drive(K, W, M, { f: M.alloy, x: 0.082, ay: G.rr, az: G.wr });
  // one header, two cans up under the tail
  const pipe = [[0.03, 0.62, 0.13], [0.05, 0.56, 0.25], [0.1, 0.4, 0.28], [0.15, 0.34, 0.1], [0.155, 0.46, -0.1], [0.12, 0.66, -0.26], [0.06, 0.77, -0.42]]; wrapped(K, pipe, 0.021, 40, 110);
  for (const s of [1, -1]) { K.add(tube([[0.04, 0.77, -0.42], [s * 0.04, 0.79, -0.48], [s * 0.052, 0.81, -0.54]], 0.02, 10, 9), M.burnt); K.add(dent(loft([[0, 0, 0, 0.026, 0.026, 1], [0.03, 0, 0, 0.04, 0.046, 0.9], [0.3, 0, 0, 0.042, 0.048, 0.9], [0.33, 0, 0, 0.03, 0.034, 0.95]], { seg: 18, sub: 2 }).rotateY(Math.PI).rotateX(0.24).translate(s * 0.052, 0.81, -0.53), 4, 0.002, 18), M.alloy); openEnd(K, M, [s * 0.052, 0.888, -0.855], [0, 0.24, -1], 0.028); }
  S.add(tube([[-0.38, 1.035, 0.355], [-0.24, 1.055, 0.4], [-0.09, 1.055, 0.42], [0, 1.05, 0.42], [0.09, 1.055, 0.42], [0.24, 1.055, 0.4], [0.38, 1.035, 0.355]], 0.0125, 26, 8), M.gold); grips(S, M, [0.26, 1.053, 0.394], [0.38, 1.035, 0.355]); S.add(tube([[-0.12, 1.095, 0.41], [0, 1.095, 0.412], [0.12, 1.095, 0.41]], 0.017, 10, 9), X.wrap);
  for (const s of [1, -1]) { S.add(rod([s * 0.09, 1.056, 0.42], [s * 0.12, 1.095, 0.41], 0.008, 6), M.steel); S.add(thick(dent(sheet((u, v) => { const a = u * 1.45; return [s * (0.385 - Math.sin(a) * 0.17), 1.085 - v * 0.1 * (0.6 + 0.4 * Math.sin(u * 3)), 0.375 + Math.sin(u * 2.4) * 0.082]; }, 16, 7), s + 9, 0.003, 16), 0.003), s > 0 ? P : X.plate); cable(K, M, [[s * 0.2, 1.05, 0.43], [s * 0.14, 1.0, 0.54], [s * 0.12, 0.8, 0.54], [s * 0.09, 0.42, G.wf - 0.1]]); }
  pegs(K, M, [0.225, 0.465, -0.19], [0.115, 0.45, -0.2]); loom(K, [-0.05, 0.86, 0.36], [-0.11, 0.52, 0.05], number + 3, 4, 0.05);
  K.add(rbox(0.05, 0.026, 0.02, 0.006, 0, 1.0, -0.9, 0.2), M.dark); K.add(rbox(0.042, 0.018, 0.012, 0.004, 0, 1.0, -0.912, 0.2), M.tail); K.add(tube([[0, 0.94, -0.84], [0.004, 0.82, -0.95], [0.008, 0.72, -0.98]], 0.007, 8, 6), M.steel); K.add(place(slab(0.14, 0.1, number + 21, { bend: 0.008 }), 0.01, 0.71, -0.995, 0.25, Math.PI, 0.1), fin(0x6f6a58, 0.7, 0.3, 0.7, 0, 1));
  if (!bare) { K.add(rbox(0.11, 0.07, 0.17, 0.02, 0, 0.99, -0.62, 0.2), X.canvas); for (const z of [-0.57, -0.67]) K.add(rbox(0.114, 0.075, 0.014, 0.004, 0, 0.99 + (-0.62 - z) * 0.2, z, 0.2), X.leather); }
  const nm = numberMat(number); decal(R.steer, nm, 0.13, 0, 0.975, 0.6, -0.4, 0); numPlate(K, grp, nm, [0.128, 0.79, -0.42], 1, fin(0x8f866f, 0.65, 0.1, 0.4, 0, 1), 0.19, 0.14, number + 41, -0.12); numPlate(K, grp, nm, [-0.128, 0.79, -0.42], -1, odd, 0.19, 0.14, number + 43, 0.12);
}

// ---- board tracker: a century old, no brakes to speak of when it was new -----------
function buildBoard(R, grp, mat, M, number) {
  const { K, S, L, A: W } = R, G = CUSTOMS.board.rig, r = rng(number), P = M.paint, A = M.accent, W1 = wood(number), d = (y) => G.wf - (y - G.rf) * Math.tan(G.rake), cop = fin(0x8a4a2a, 0.42, 0.85, 0.35);
  springer(S, L, M, { rake: G.rake, x: 0.062, ay: G.rf, az: G.wf, top: 0.98, f: P, r: 0.0105, spring: M.steel }); caliper(L, M, 0.05, G.rf + 0.05, G.wf - 0.13, 0.5, M.cast); L.add(turn([[0.085, 0.036], [0.135, 0.036], [0.135, 0.04], [0.085, 0.04], [0.085, 0.036]], 36).translate(0, G.rf, G.wf), M.chrome);
  K.add(turn([[0.024, -0.12], [0.029, -0.115], [0.029, 0.1], [0.024, 0.105]], 14, 'y').rotateX(-G.rake).translate(0, 0.85, d(0.85) - 0.025), P);
  K.add(tube([[0, 0.93, d(0.93) - 0.03], [0, 0.92, 0.2], [0, 0.845, -0.14], [0, 0.78, -0.26]], 0.0165, 18, 9), P); K.add(tube([[0, 0.785, d(0.785) - 0.03], [0, 0.765, 0.2], [0, 0.72, -0.14], [0, 0.7, -0.24]], 0.0155, 16, 9), P); K.add(rod([0, 0.79, -0.25], [0, 0.3, -0.2], 0.0165, 9), P);
  K.add(tube([[0, 0.77, d(0.77) - 0.03], [0, 0.56, 0.42], [0, 0.28, 0.3], [0, 0.22, 0.14], [0, 0.22, -0.08], [0, 0.3, -0.2]], 0.0165, 34, 9), P); both(K, [[0.01, 0.3, -0.2], [0.05, 0.31, -0.36], [0.075, G.rr, G.wr]], 0.0125, P); both(K, [[0.01, 0.74, -0.24], [0.05, 0.62, -0.42], [0.075, G.rr, G.wr]], 0.0115, P); welds(K, [[0, 0.92, 0.2], [0, 0.845, -0.14]], 0.018);
  // tank: staves and copper hoops, slung between the top tubes
  const tk = (g) => loft([[0.46, 0, 0.855, 0.03 + g, 0.045 + g, 0.7], [0.42, 0, 0.855, 0.058 + g, 0.062 + g, 0.62], [0.2, 0, 0.842, 0.075 + g, 0.066 + g, 0.6], [-0.06, 0, 0.805, 0.066 + g, 0.058 + g, 0.62], [-0.19, 0, 0.775, 0.036 + g, 0.036 + g, 0.7]], { seg: 32, sub: 7 }); K.add(dent(tk(0), number, 0.0018, 18), W1); for (const [a, b] of [[0.4, 0.375], [0.215, 0.185], [-0.03, -0.055]]) K.add(thick(cut(tk(0.003), (x, y, z) => Math.min(a - z, z - b)), 0.0015), cop);
  const ts = new Skin([tk(0)]); for (const s of [1, -1]) ts.patch(K, A, [s * 0.4, 0.835, 0.295], [-s, 0, 0], 0.13, 0.085, s * 0.05, { nu: 12, nv: 8, chop: 0.3, t: 0.0008, lift: 0.0014, seed: number }).patch(K, P, [s * 0.4, 0.825, 0.065], [-s, 0, 0], 0.2, 0.07, s * 0.1, { nu: 14, nv: 7, chop: 0.4, t: 0.0008, lift: 0.0014, seed: number + 2 });
  for (const z of [0.3, 0.06]) K.add(turn([[0.024, 0], [0.026, 0.016], [0.02, 0.024], [0.001, 0.025]], 12, 'y').translate(0.03, 0.912 - (0.3 - z) * 0.1, z), M_BRASS);
  // motor: tall, naked, breathing straight out of stub pipes
  const e = vtwin(K, M, { y: 0.4, z: 0.075, k: 1.02, ang: 0.37, fins: 10, f: M.steel, head: M.alloy, dome: M_BRASS, rods: M.chrome, filter: false });
  K.add(turn([[0.016, 0], [0.026, -0.016], [0.042, -0.044], [0.038, -0.044], [0.022, -0.016], [0.012, 0]], 18).translate(-0.12, 0.615, 0.075), M_BRASS); K.add(turn([[0.001, -0.032], [0.03, -0.03], [0.034, 0], [0.03, 0.03], [0.001, 0.032]], 18, 'y').translate(-0.105, 0.55, 0.075), M_BRASS);
  for (const [p, q] of [[e.front, 1], [e.rear, -1]]) { const b = [-0.125, p[1] - 0.035, p[2] + q * 0.045], c = [-0.165, p[1] - 0.085, p[2] + q * 0.035]; K.add(tube([p, b, c], (t) => 0.019 + 0.011 * t * t, 14, 11), fin(0x4a3a30, 0.45, 0.85, 0.6)); openEnd(K, M, c, [-0.6, -0.8, q * -0.1], 0.029); }
  both(K, [[0.09, 0.5, 0.2], [0.1, 0.62, 0.16], [0.07, 0.72, 0.1]], 0.0042, cop, 12, 6); K.add(tube([[0.05, 0.76, 0.12], [0.1, 0.66, 0.06], [0.11, 0.5, -0.02], [0.1, 0.44, -0.06]], 0.005, 16, 6), cop); K.add(rod([-0.105, 0.42, 0.21], [-0.105, 0.42, 0.3], 0.03, 14), M.dark); K.add(rod([-0.105, 0.42, 0.3], [-0.105, 0.42, 0.315], 0.022, 12), M_BRASS);
  chain(W, M, { x: -0.066, py: 0.39, pz: -0.17, ay: G.rr, az: G.wr, R: 0.125, q: 0.042 }); W.add(turn([[0.085, 0.05], [0.12, 0.05], [0.12, 0.054], [0.085, 0.054], [0.085, 0.05]], 34).translate(0, G.rr, G.wr), M.chrome);
  saddle(K, M, 0.865, -0.38, { w: 0.115, len: 0.31, f: fin(0x4a2c16, 0.66), drop: 0.1, base: M.steel }); K.add(tube([[0, 0.78, -0.25], [0, 0.775, -0.36], [0, 0.765, -0.44]], 0.012, 8, 8), M.steel); K.add(rod([-0.07, 0.765, -0.45], [0.07, 0.765, -0.45], 0.01, 8), M.steel);
  // bars that reach down and forward, a rag round the crosspiece
  S.add(tube([[-0.3, 0.8, 0.29], [-0.285, 0.8, 0.41], [-0.23, 0.875, 0.5], [-0.1, 0.985, 0.49], [0, 1.0, 0.475], [0.1, 0.985, 0.49], [0.23, 0.875, 0.5], [0.285, 0.8, 0.41], [0.3, 0.8, 0.29]], 0.0118, 44, 8), M.chrome); for (const s of [1, -1]) S.add(tube([[s * 0.288, 0.8, 0.395], [s * 0.295, 0.8, 0.34], [s * 0.3, 0.8, 0.28]], (t) => 0.0158 + 0.0025 * ((t * 9) % 1), 36, 9), X.wrap); S.add(rod([-0.03, 0.99, 0.48], [0.03, 0.99, 0.48], 0.02, 10), X.leather);
  lampCan(S, M, 0, 0.87, 0.66, 0.056, true, false); S.add(turn([[0.057, 0], [0.063, 0.006], [0.063, -0.014], [0.058, -0.02]], 24, 'z').translate(0, 0.87, 0.66), M_BRASS); S.add(rod([0, 0.87, 0.6], [0, 0.87, 0.55], 0.01, 7), M.steel);
  pegs(K, M, [0.2, 0.42, -0.17], [0.04, 0.33, -0.2]); for (const s of [1, -1]) cable(K, M, [[s * 0.22, 0.88, 0.5], [s * 0.1, 0.86, 0.52], [s * 0.05, 0.74, 0.42], [s * 0.07, 0.5, 0.2]], 0.0045);
  K.add(rbox(0.05, 0.026, 0.022, 0.006, 0, 0.72, -0.5), M.dark); K.add(rbox(0.042, 0.018, 0.012, 0.004, 0, 0.72, -0.513), M.tail); K.add(rod([0, 0.76, -0.44], [0, 0.725, -0.49], 0.008, 6), M.steel);
  const nm = numberMat(number); numPlate(K, grp, nm, [0.102, 0.6, -0.3], 1, W1, 0.17, 0.16, number + 31, 0.03); numPlate(K, grp, nm, [-0.102, 0.6, -0.3], -1, W1, 0.17, 0.16, number + 33, -0.04); K.add(rod([-0.1, 0.6, -0.3], [0.1, 0.6, -0.3], 0.007, 6), M.steel);
}

// ---- skeleton racer: a drawing of a motorcycle, in nickel ------------------------------
const NICKEL = fin(0x9d988c, 0.3, 0.95, 0.16), NICKEL_D = fin(0x7d7a72, 0.42, 0.92, 0.3);
function buildSaint(R, grp, mat, M, number) {
  const { K, S, L, A: W } = R, G = CUSTOMS.saint.rig, r = rng(number), P = M.paint, A = M.accent, d = (y) => G.wf - (y - G.rf) * Math.tan(G.rake), cop = fin(0x8a4a2a, 0.42, 0.85, 0.35), br = { ...A, m: 0.85, r: 0.4, p: 0 };
  springer(S, L, M, { rake: G.rake, x: 0.066, ay: G.rf, az: G.wf, top: 0.985, f: NICKEL, r: 0.0098, blades: true, spring: M.steel });
  for (const s of [1, -1]) S.add(rod([s * 0.058, 0.6, d(0.6) + 0.04], [s * 0.058, 0.9, d(0.9) - 0.03], 0.0055, 6), NICKEL);
  K.add(turn([[0.024, -0.11], [0.03, -0.1], [0.028, 0], [0.03, 0.09], [0.024, 0.1]], 16, 'y').rotateX(-G.rake).translate(0, 0.865, d(0.865) - 0.03), NICKEL);
  // one long straight line from the head to the back axle, one loop under the motor
  both(K, [[0.022, 0.92, d(0.92) - 0.04], [0.048, 0.82, 0.26], [0.075, 0.655, -0.16], [0.096, 0.49, -0.52], [0.105, G.rr + 0.005, G.wr]], 0.0138, NICKEL, 40, 10); both(K, [[0.022, 0.8, d(0.8) - 0.04], [0.045, 0.62, 0.42], [0.075, 0.36, 0.28], [0.08, 0.235, 0.14], [0.08, 0.225, -0.1], [0.09, 0.29, -0.4], [0.105, G.rr - 0.005, G.wr]], 0.0128, NICKEL, 44, 9);
  both(K, [[0.05, 0.8, 0.22], [0.062, 0.62, 0.42]], 0.0085, NICKEL, 6, 7); both(K, [[0.075, 0.655, -0.16], [0.08, 0.225, -0.1]], 0.0095, NICKEL, 6, 7); both(K, [[0.085, 0.6, -0.28], [0.088, 0.28, -0.36]], 0.0085, NICKEL, 6, 7); for (const [y, z] of [[0.82, 0.26], [0.655, -0.16], [0.235, 0.1], [0.29, -0.4]]) K.add(rod([-0.07, y, z], [0.07, y, z], 0.009, 7), NICKEL_D); welds(K, [[0.048, 0.82, 0.26], [0.075, 0.655, -0.16]], 0.0145);
  // tank: a riveted cell in the nose of the frame
  const tk = dent(loft([[0.5, 0, 0.835, 0.035, 0.035, 1], [0.47, 0, 0.83, 0.066, 0.058, 0.9], [0.34, 0, 0.79, 0.078, 0.066, 0.86], [0.18, 0, 0.74, 0.07, 0.056, 0.88], [0.13, 0, 0.725, 0.03, 0.025, 1]], { seg: 30, sub: 5 }), number, 0.0015, 14), ts = new Skin([tk]); K.add(tk, NICKEL); for (const s of [1, -1]) ts.patch(K, A, [s * 0.4, 0.785, 0.32], [-s, 0, 0], 0.13, 0.05, s * 0.3, { nu: 12, nv: 6, chop: 0.5, t: 0.0008, lift: 0.0014, seed: number }); for (const z of [0.43, 0.24]) K.add(loft([[z, 0, 0.758 + z * 0.17, 0.0795, 0.068, 0.88], [z - 0.014, 0, 0.758 + z * 0.17 - 0.003, 0.0795, 0.068, 0.88]], { seg: 28, sub: 1 }), br); K.add(turn([[0.02, 0], [0.024, 0.012], [0.018, 0.022], [0.001, 0.023]], 14, 'y').translate(0, 0.895, 0.36), br);
  // motor: one tall cylinder with its working parts on show
  K.add(turn([[0.001, -0.062], [0.09, -0.062], [0.118, -0.05], [0.124, -0.036], [0.124, 0.036], [0.118, 0.05], [0.09, 0.062], [0.001, 0.062]], 34).translate(0, 0.385, 0.1), NICKEL_D); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; for (const s of [1, -1]) K.add(stud(0.007, 0.006).rotateY(s * HP).translate(s * 0.058, 0.385 + Math.cos(a) * 0.106, 0.1 + Math.sin(a) * 0.106), X.bolt); }
  K.add(turn([[0.06, 0], [0.058, -0.02], [0.04, -0.03], [0.001, -0.032]], 20).translate(-0.06, 0.4, 0.075), NICKEL); K.add(turn([[0.03, 0], [0.03, -0.018], [0.001, -0.02]], 14).translate(-0.06, 0.345, 0.155), br);
  const H = barrel(K, [0, 0.49, 0.1], { tilt: 0.05, r: 0.092, h: 0.2, fins: 11, f: fin(0x2a2927, 0.6, 0.55, 0.4), head: fin(0x33312e, 0.55, 0.6, 0.4), seg: 30 });
  for (const z of [-0.05, 0.05]) { const a = H(0, 0.265, z), b = H(0, 0.325, z); coil(K, a, b, 0.017, 4, 0.004, M.steel); K.add(turn([[0.001, 0.006], [0.02, 0.004], [0.02, -0.002], [0.001, -0.003]], 12, 'y').translate(...b), NICKEL); const t = H(-0.085, 0.3, z * 0.7); K.add(rod([-0.083, 0.44, 0.09 + z * 0.45], t, 0.006, 8), NICKEL); K.add(rbox(0.12, 0.012, 0.014, 0.004, ...H(-0.035, 0.332, z * 0.85), 0.05), NICKEL_D); } K.add(rbox(0.05, 0.045, 0.07, 0.01, ...H(0, 0.285, 0), 0.05), NICKEL);
  // brass on the intake side, drip-feed oiler, copper lines
  K.add(rod(H(0.0, 0.225, -0.085), [0.0, 0.7, -0.08], 0.018, 10), br); K.add(turn([[0.001, -0.045], [0.026, -0.043], [0.03, -0.02], [0.03, 0.02], [0.022, 0.03], [0.022, 0.055], [0.001, 0.058]], 18, 'y').translate(0, 0.69, -0.085), br); K.add(turn([[0.014, 0], [0.024, -0.02], [0.038, -0.05], [0.034, -0.05], [0.02, -0.02], [0.01, 0]], 18, 'z').translate(0, 0.7, -0.105), br);
  K.add(turn([[0.001, 0.03], [0.018, 0.028], [0.02, -0.02], [0.001, -0.024]], 14, 'y').translate(0.085, 0.71, 0.0), M.glass); for (const y of [0.742, 0.684]) K.add(turn([[0.001, 0.006], [0.022, 0.005], [0.022, -0.005], [0.001, -0.006]], 14, 'y').translate(0.085, y, 0), br); K.add(tube([[0.085, 0.68, 0], [0.095, 0.58, 0.02], [0.07, 0.46, 0.04]], 0.0045, 14, 6), cop); K.add(tube([[-0.06, 0.345, 0.16], [-0.1, 0.42, 0.2], [-0.085, 0.6, 0.16], [-0.05, 0.72, 0.1]], 0.0045, 20, 6), cop); K.add(tube([[0.06, 0.33, 0.1], [0.095, 0.36, -0.02], [0.08, 0.4, -0.16]], 0.0045, 14, 6), cop);
  // separate gearbox and an open primary, spinning in the wind
  K.add(dent(loft([[-0.12, 0, 0.36, 0.055, 0.06, 0.8], [-0.16, 0, 0.365, 0.068, 0.078, 0.75], [-0.28, 0, 0.365, 0.066, 0.074, 0.75], [-0.33, 0, 0.355, 0.05, 0.05, 0.8]], { seg: 22, sub: 3 }), 2, 0.002, 14), NICKEL_D); for (const [z, y, q] of [[0.1, 0.385, 0.052], [-0.21, 0.375, 0.085]]) { K.add(turn([[q * 0.45, 0.074], [q, 0.074], [q, 0.094], [q * 0.45, 0.094]], 28).translate(0, y, z), NICKEL); for (let i = 0; i < 5; i++) K.add(turn([[0.0085, 0.094], [0.0085, 0.099], [0.001, 0.1]], 8).translate(0, y + Math.cos(i * 1.2566) * q * 0.7, z + Math.sin(i * 1.2566) * q * 0.7), X.bolt); }
  K.add(tube([[0.084, 0.437, 0.1], [0.084, 0.46, -0.21], [0.084, 0.375, -0.297], [0.084, 0.29, -0.21], [0.084, 0.333, 0.1], [0.084, 0.385, 0.153], [0.084, 0.437, 0.1]], 0.0085, 70, 6), M.rubber);
  K.add(rod([-0.04, 0.42, 0.215], [-0.04, 0.42, 0.315], 0.034, 16), M.dark); K.add(rod([-0.04, 0.42, 0.315], [-0.04, 0.42, 0.33], 0.024, 12), br); K.add(tube([[-0.04, 0.45, 0.28], [-0.03, 0.6, 0.27], ...[H(0.05, 0.25, 0.06)]], 0.0045, 16, 6), fin(0x6a2a1a, 0.7));
  // one clean pipe, all the way out
  const pp = [H(0.0, 0.225, 0.085), [-0.04, 0.68, 0.3], [-0.115, 0.48, 0.34], [-0.13, 0.27, 0.22], [-0.128, 0.225, 0.02], [-0.13, 0.27, -0.4], [-0.135, 0.33, -0.86]]; K.add(tube(pp, (t) => 0.0185 + 0.012 * sm((t - 0.62) * 3), 80, 12), { ...NICKEL, c: (x, y, z) => mix(0x6e4632, 0x938e82, clamp((0.35 - z) * 1.8, 0, 1)) }); openEnd(K, M, pp[6], [0, 0.13, -1], 0.03); for (const t of [0.6, 0.86]) clampOn(K, pp, 0.031, t);
  chain(W, M, { x: -0.088, py: 0.37, pz: -0.22, ay: G.rr, az: G.wr, R: 0.105, q: 0.036 }); W.add(turn([[0.09, 0.056], [0.128, 0.056], [0.128, 0.06], [0.09, 0.06], [0.09, 0.056]], 34).translate(0, G.rr, G.wr), NICKEL); L.add(turn([[0.09, 0.044], [0.135, 0.044], [0.135, 0.048], [0.09, 0.048], [0.09, 0.044]], 34).translate(0, G.rf, G.wf), NICKEL); caliper(L, M, 0.05, G.rf + 0.05, G.wf - 0.125, 0.5, NICKEL_D);
  saddle(K, M, 0.75, -0.42, { w: 0.11, len: 0.31, f: fin(0x6a3216, 0.58), drop: 0.11, base: NICKEL_D }); both(K, [[0.05, 0.72, -0.02], [0.05, 0.655, -0.3], [0.05, 0.64, -0.5]], 0.009, NICKEL, 14, 7);
  S.add(tube([[-0.3, 0.83, 0.33], [-0.26, 0.85, 0.44], [-0.16, 0.95, 0.56], [-0.05, 0.995, 0.57], [0.05, 0.995, 0.57], [0.16, 0.95, 0.56], [0.26, 0.85, 0.44], [0.3, 0.83, 0.33]], 0.0112, 40, 8), NICKEL); for (const s of [1, -1]) S.add(tube([[s * 0.272, 0.842, 0.41], [s * 0.288, 0.835, 0.37], [s * 0.302, 0.83, 0.32]], (t) => 0.0155 + 0.0024 * ((t * 9) % 1), 36, 9), fin(0x6a3216, 0.62));
  lampCan(S, M, 0, 0.8, 0.76, 0.048, true, false); S.add(turn([[0.049, 0], [0.055, 0.006], [0.055, -0.012], [0.05, -0.018]], 24, 'z').translate(0, 0.8, 0.76), NICKEL); S.add(rod([0, 0.8, 0.7], [0, 0.8, 0.65], 0.009, 7), NICKEL_D); gauge(S, M, 0, 1.0, 0.54, 0.028, 0.35);
  pegs(K, M, [0.205, 0.36, -0.2], [0.085, 0.28, -0.22]); for (const s of [1, -1]) cable(K, M, [[s * 0.22, 0.9, 0.52], [s * 0.1, 0.9, 0.6], [s * 0.045, 0.75, 0.5], [s * 0.06, 0.5, 0.26]], 0.0042);
  K.add(rbox(0.034, 0.03, 0.02, 0.008, 0, 0.6, -0.545), NICKEL_D); K.add(turn([[0.001, -0.004], [0.013, -0.002], [0.014, 0.004]], 12, 'z').translate(0, 0.6, -0.557), M.tail); K.add(rod([-0.05, 0.635, -0.5], [0.05, 0.635, -0.5], 0.008, 7), NICKEL); K.add(rod([0, 0.635, -0.5], [0, 0.605, -0.54], 0.007, 6), NICKEL);
  const nm = numberMat(number, true); numPlate(K, grp, nm, [0.112, 0.56, -0.33], 1, NICKEL_D, 0.12, 0.11, number + 31, 0.03);
}

// ---- streamliner: a boat somebody taught to lean ------------------------------------
function buildRegent(R, grp, mat, M, number) {
  const { K, S, L, A: W } = R, G = CUSTOMS.regent.rig, r = rng(number), P = M.gilt ? M.paint : { ...M.paint, c: mix(M.paint.c, 0xd2cdbb, 0.38), p: 0.55, rust: 0.1, m: 0.35, r: 0.42 }, gold = fin(0x8a6c34, 0.4, 0.85, 0.25), alu = fin(0x9a9a96, 0.34, 0.92, 0.18), cop = fin(0x9a5a34, 0.36, 0.92, 0.22), tan = fin(0x8a5a2e, 0.62);
  // lower hull runs forward either side of the front wheel
  const hull = dent(loft([[-0.5, 0, 0.33, 0.1, 0.09, 0.62], [-0.42, 0, 0.345, 0.15, 0.142, 0.52], [-0.1, 0, 0.36, 0.18, 0.165, 0.46], [0.3, 0, 0.36, 0.186, 0.17, 0.46], [0.6, 0, 0.36, 0.182, 0.165, 0.48]], { seg: 44, sub: 6 }), number, 0.0025, 8, [[0.18, 0.4, -0.3, 0.06, 0.012], [-0.18, 0.36, 0.44, 0.06, 0.013]]), hs = new Skin([hull]); K.add(hull, P);
  for (const s of [1, -1]) {
    const pod = dent(loft([[0.52, s * 0.148, 0.36, 0.036, 0.16, 0.5], [0.72, s * 0.148, 0.36, 0.036, 0.158, 0.52], [0.9, s * 0.145, 0.36, 0.034, 0.138, 0.6], [1.02, s * 0.141, 0.36, 0.029, 0.1, 0.75], [1.1, s * 0.136, 0.36, 0.016, 0.045, 0.95], [1.115, s * 0.134, 0.36, 0.004, 0.012, 1]], { seg: 28, sub: 6 }), number + s, 0.002, 9, s > 0 ? [[0.18, 0.4, 0.8, 0.05, 0.01]] : []), ps = new Skin([pod]); K.add(pod, P);
    ps.patch(K, alu, [s * 0.6, 0.36, 0.96], [-s, 0, 0], 0.2, 0.17, 0, { nu: 18, nv: 12, chop: 0.5, t: 0.002, lift: 0.0026, bolt: X.bolt, n: 5, seed: 2 });
    ps.bead(K, gold, [[s * 0.6, 0.475, 0.62], [s * 0.6, 0.473, 0.8], [s * 0.6, 0.446, 0.94], [s * 0.6, 0.38, 1.05]], [-s, 0, 0], 0.0022); hs.bead(K, gold, [[s * 0.6, 0.48, -0.42], [s * 0.6, 0.49, 0.0], [s * 0.6, 0.485, 0.56]], [-s, 0, 0], 0.0022); hs.bead(K, X.weld, [[s * 0.6, 0.3, 0.52], [s * 0.6, 0.4, 0.52], [s * 0.6, 0.47, 0.52]], [-s, 0, 0], 0.003);
    for (let i = 0; i < 10; i++) K.add(stud(0.0055, 0.004).rotateY(s * HP).translate(s * (0.181 + 0.003 * Math.sin(i)), 0.505 - (i > 8 ? 0.02 : 0), -0.36 + i * 0.1), X.bolt);
  }
  // upper body: open-nosed barrel that tapers back into the seat
  const U = (g) => [[0.62, 0, 0.735, 0.158 + g, 0.15 + g, 0.86], [0.5, 0, 0.732, 0.176 + g, 0.162 + g, 0.8], [0.26, 0, 0.71, 0.184 + g, 0.158 + g, 0.74], [0, 0, 0.665, 0.172 + g, 0.135 + g, 0.7], [-0.26, 0, 0.605, 0.15 + g, 0.112 + g, 0.7], [-0.46, 0, 0.562, 0.122 + g, 0.09 + g, 0.74], [-0.56, 0, 0.545, 0.085 + g, 0.06 + g, 0.82]];
  const top = dent(cut(loft(U(0), { seg: 48, sub: 6 }), (x, y, z) => 0.61 - z), number, 0.0025, 8, [[-0.18, 0.76, 0.3, 0.06, 0.013]]), us = new Skin([top]); K.add(thick(top, 0.004), P);
  const line = (z) => (z > 0.12 ? 9 : 0.66 + 0.2 * z + 0.05 * sm((z + 0.1) * 5)); K.add(dent(thick(cut(loft(U(0.008), { seg: 48, sub: 9 }), (x, y, z) => Math.min(y - line(z) + (0.012 - Math.abs(((z * 26) % 1 + 1) % 1 - 0.5) * 0.008), z + 0.545)), 0.012), 3, 0.0025, 20), { ...tan, c: (x, y, z) => { const q = Math.abs(((z * 26 + Math.abs(x) * 5) % 1 + 1) % 1 - 0.5); return mix(0xa87240, 0x4a2c14, q < 0.07 ? 0.75 : 0.12 + noise3(x * 30, y * 30, z * 30) * 0.3); } });
  // machined nose ring, lamp and grille down inside
  K.add(turn([[0.15, 0.62], [0.164, 0.632], [0.174, 0.625], [0.182, 0.56], [0.186, 0.5], [0.182, 0.498], [0.176, 0.56], [0.158, 0.6]], 44, 'z').scale(1, 0.95, 1).translate(0, 0.735, 0), alu); K.add(turn([[0.001, 0.47], [0.16, 0.47]], 30, 'z').translate(0, 0.735, 0), M.dark); for (let i = -4; i <= 4; i++) { const h = Math.sqrt(1 - (i / 5.2) ** 2) * 0.145; K.add(rbox(h * 2, 0.007, 0.012, 0.002, 0, 0.735 + i * 0.028, 0.535), X.plate); } lampCan(K, M, 0, 0.74, 0.578, 0.074, true, false); K.add(turn([[0.074, 0.58], [0.082, 0.588], [0.082, 0.57]], 26, 'z').translate(0, 0.74, 0), alu);
  for (const s of [1, -1]) { us.bead(K, gold, [[s * 0.6, 0.79, 0.48], [s * 0.6, 0.775, 0.26], [s * 0.6, 0.71, 0.0], [s * 0.6, 0.63, -0.3], [s * 0.6, 0.585, -0.48]], [-s, 0, 0], 0.0022); us.bead(K, gold, [[s * 0.6, 0.66, 0.48], [s * 0.6, 0.63, 0.26], [s * 0.6, 0.6, 0.0], [s * 0.6, 0.555, -0.3]], [-s, 0, 0], 0.0022); us.patch(K, M.dark, [s * 0.6, 0.755, 0.39], [-s, 0, 0], 0.17, 0.052, 0, { nu: 12, nv: 6, chop: 0.6, t: 0.001, lift: 0.001 }); }
  hs.patch(K, X.plate, [-0.6, 0.35, -0.24], [1, 0, 0], 0.16, 0.12, 0.1, { bolt: X.bolt, seed: number }); for (const [x, z] of [[-0.05, 0.4], [0.05, 0.4], [0, 0.31]]) gauge(K, M, x, 0.878 - (0.4 - z) * 0.05, z, 0.026, 0.12);
  // the motor lies on its side: a cylinder out of each flank
  for (const s of [1, -1]) {
    barrel(K, [s * 0.14, 0.44, 0.1], { roll: -s * HP, r: 0.078, h: 0.1, fins: 6, f: M.cast, head: alu }); K.add(dent(loft([[0.235, 0.1, 0.44, 0.09, 0.062, 0.72], [0.262, 0.1, 0.44, 0.098, 0.07, 0.7], [0.298, 0.1, 0.44, 0.09, 0.062, 0.74], [0.315, 0.1, 0.44, 0.05, 0.03, 0.85]], { seg: 28, sub: 4 }).applyMatrix4(new THREE.Matrix4().set(0, 0, s, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)), 2, 0.002, 12), fin(0xa3a29d, 0.2, 0.96, 0.12)); K.add(rbox(0.012, 0.012, 0.15, 0.004, s * 0.316, 0.44, 0.1), alu); for (const z of [0.04, 0.16]) K.add(stud(0.009, 0.007).rotateY(s * HP).translate(s * 0.306, 0.44, z), X.bolt);
    K.add(rod([s * 0.2, 0.45, 0.02], [s * 0.18, 0.47, -0.1], 0.024, 12), alu); K.add(turn([[0.024, 0], [0.038, -0.01], [0.04, -0.07], [0.03, -0.084], [0.001, -0.086]], 18, 'z').translate(s * 0.18, 0.47, -0.1), alu);
    // copper goes forward, loops under itself and runs home along the keel
    const pts = [[s * 0.245, 0.44, 0.17], [s * 0.243, 0.44, 0.3], [s * 0.232, 0.405, 0.41], [s * 0.218, 0.31, 0.44], [s * 0.21, 0.225, 0.36], [s * 0.207, 0.205, 0.2], [s * 0.205, 0.205, -0.1], [s * 0.2, 0.215, -0.56]]; K.add(tube(pts, 0.0245, 90, 13), { ...cop, c: (x, y, z) => mix(0x8e5028, 0x6a5a4c, clamp((0.05 - z) * 1.8, 0, 1)) }); openEnd(K, M, pts[7], [0, 0.03, -1], 0.0245); for (const t of [0.05, 0.62, 0.86]) clampOn(K, pts, 0.0245, t);
    // struts to the back wheel
    K.add(tube([[s * 0.11, 0.55, -0.4], [s * 0.125, 0.5, -0.62], [s * 0.125, G.rr + 0.02, G.wr]], 0.0145, 18, 9), alu); W.add(loft([[-0.95, s * 0.115, G.rr, 0.015, 0.032, 0.7], [-0.7, s * 0.118, 0.34, 0.018, 0.034, 0.7], [-0.42, s * 0.115, 0.33, 0.02, 0.04, 0.7]], { seg: 12, sub: 3 }), P); W.add(turn([[0.001, 0], [0.024, 0], [0.024, s * 0.014], [0.001, s * 0.018]], 12).translate(s * 0.13, G.rr, G.wr), X.bolt);
    K.add(rbox(0.012, 0.07, 0.04, 0.004, s * 0.19, 0.33, -0.18), alu);
  }
  const fd = dent(guard(G.rr, G.wr, 0.39, 0.092, -1.75, 0.75, 0.05), number, 0.002, 10); K.add(thick(fd, 0.004), P); new Skin([fd]).patch(K, gold, [0, 1.4, G.wr - 0.05], [0, -1, 0], 0.014, 0.5, 0, { nu: 3, nv: 22, chop: 0, t: 0.0006, lift: 0.0012 }); both(K, [[0.092, 0.6, -1.1], [0.12, 0.5, -1.04], [0.125, G.rr, G.wr]], 0.0085, alu, 10, 7);
  K.add(tube([[-0.1, 0.61, -0.5], [-0.105, 0.72, -0.56], [0, 0.755, -0.575], [0.105, 0.72, -0.56], [0.1, 0.61, -0.5]], 0.0125, 26, 9), alu); // the loop behind the seat
  for (const s of [1, -1]) { S.add(tube([[s * 0.12, 0.79, 0.42], [s * 0.2, 0.795, 0.41], [s * 0.31, 0.785, 0.36]], 0.0125, 14, 8), M.steel); S.add(tube([[s * 0.21, 0.795, 0.405], [s * 0.26, 0.791, 0.386], [s * 0.315, 0.785, 0.358]], (t) => 0.0165 + 0.0025 * ((t * 10) % 1), 40, 9), fin(0x5a3418, 0.66)); S.add(tube([[s * 0.2, 0.79, 0.425], [s * 0.25, 0.787, 0.445], [s * 0.31, 0.78, 0.42]], 0.0055, 8, 6), alu); }
  pegs(K, M, [0.25, 0.345, -0.18], [0.18, 0.33, -0.18]); K.add(rbox(0.1, 0.022, 0.02, 0.008, 0, 0.545, -1.255, 0.9), M.dark); K.add(rbox(0.084, 0.014, 0.012, 0.004, 0, 0.545, -1.267, 0.9), M.tail);
  const nm = numberMat(number, true); for (const s of [1, -1]) decal(grp, nm, 0.13, s * 0.1895, 0.375, 0.42 + (s < 0 ? 0.02 : 0), 0, s * HP, s * 0.03);
}

// ---- the electric one: no engine note, no apology --------------------------------------
const GLOW = fin(0x8fd8ff, 0.3, 0, 0, 2.2);
function buildVolt(R, grp, mat, M, number) {
  const { K, S, A: W } = R, G = CUSTOMS.volt.rig, P = M.paint, blk = M.gilt ? P : { ...P, r: 0.5, m: 0.2, rust: 0.02, p: 0 }, alu = fin(0xa4a7a8, 0.27, 0.95, 0.07), steel = fin(0x8b8f91, 0.36, 0.92, 0.12), deep = fin(0x0c0d0e, 0.8, 0.1, 0);
  // the frame is one ribbed band a side: front hub, over the top, back hub
  const C = new THREE.CatmullRomCurve3([[G.wf, G.rf], [0.86, 0.52], [0.68, 0.77], [0.46, 0.905], [0.2, 0.85], [-0.12, 0.735], [-0.46, 0.63], [-0.74, 0.51], [G.wr, G.rr]].map(([z, y]) => V(0, y, z)), false, 'centripetal'), wide = [0.17, 0.165, 0.125, 0.092, 0.095, 0.085, 0.09, 0.135, 0.17], xs = [0.142, 0.142, 0.128, 0.108, 0.104, 0.118, 0.142, 0.158, 0.162];
  const at = (a, u) => { const f = u * 8, i = Math.min(7, Math.floor(f)); return a[i] + (a[i + 1] - a[i]) * sm(f - i); }, p = V(0, 0, 0), t = V(0, 0, 0);
  const band = (s, inner) => (v, u) => { C.getPoint(u, p); C.getTangent(u, t); const q = v * 2 - 1, w = at(wide, u), nx = -t.z, nz = t.y; // normal in the side plane
    const rib = inner ? 0 : 0.0034 * Math.pow(Math.abs(Math.sin(v * 3.14159 * 13)), 0.6) * Math.min(1, (1 - Math.abs(q)) * 8), roll = Math.pow(Math.abs(q), 3.2) * 0.034;
    return [s * (at(xs, u) + rib - roll), p.y + (nx === 0 && nz === 0 ? 0 : t.z * -w * q), p.z + t.y * w * q]; };
  for (const s of [1, -1]) {
    K.add(thick(sheet(band(s), 52, 46), 0.018), blk);
    for (const [z, y, u, x] of [[G.wf, G.rf, 0, 0.142], [G.wr, G.rr, 1, 0.162]]) { // hub covers: a dished disc the band grows out of
      K.add(turn([[0.001, x - 0.034], [0.074, x - 0.034], [0.084, x - 0.026], [0.096, x + 0.002], [0.112, x + 0.006], [0.15, x + 0.003], [0.168, x - 0.012], [0.17, x - 0.03], [0.15, x - 0.036]].map(([a, b]) => [a, s * b]), 48).translate(0, y, z), blk); K.add(turn([[0.0865, x - 0.0235], [0.093, x - 0.007], [0.0965, x - 0.004]].map(([a, b]) => [a, s * b]), 48).translate(0, y, z), deep); K.add(turn([[0.001, 0], [0.026, 0], [0.028, -0.006]].map(([a, b]) => [a, s * (x - 0.03 + b)]), 20).translate(0, y, z), steel);
    }
  }
  // spine joining the two bands, folded like paper at the top
  K.add(loft([[0.6, 0, 0.83, 0.06, 0.014, 0.6], [0.5, 0, 0.9, 0.1, 0.03, 0.55], [0.38, 0, 0.925, 0.104, 0.045, 0.5], [0.16, 0, 0.87, 0.098, 0.05, 0.5], [-0.1, 0, 0.775, 0.1, 0.034, 0.55], [-0.26, 0, 0.71, 0.09, 0.014, 0.6]], { seg: 36, sub: 6 }), blk); for (let i = 0; i < 7; i++) K.add(rbox(0.13 - i * 0.004, 0.0035, 0.012, 0.0015, 0, 0.972 - i * 0.0135, 0.36 - i * 0.034, 0.36), deep);
  new Skin([sheet(band(-1, true), 20, 60)]).patch(K, X.tape, [-0.6, 0.66, -0.4], [1, 0, 0], 0.055, 0.2, -0.35, { nu: 5, nv: 12, t: 0.0016, lift: 0.0065 });
  // power unit: a block of cooling fins that leans forward, breathing only when parked
  for (let i = 0; i < 17; i++) { const q = i / 16, y = 0.19 + q * 0.35, z0 = 0.46 - q * 0.06 + 0.02 * Math.sin(q * 3), z1 = -0.3 + q * 0.12, w = 0.13 + 0.055 * Math.sin(q * 2.6 + 0.35); K.add(loft([[z1, 0, y, w * 0.72, 0.0055, 0.4], [z1 + 0.05, 0, y, w, 0.0065, 0.35], [z0 - 0.2, 0, y, w, 0.0065, 0.35], [z0 - 0.03, 0, y, w * 0.62, 0.006, 0.4], [z0, 0, y, w * 0.4, 0.003, 0.5]], { seg: 20, sub: 2 }), alu); }
  K.add(loft([[-0.26, 0, 0.36, 0.1, 0.17, 0.5], [0.3, 0, 0.36, 0.11, 0.17, 0.5], [0.4, 0, 0.36, 0.06, 0.15, 0.6]], { seg: 20, sub: 2 }), deep);
  // and it fills the frame: the same fins carry on up, cut to the line of the bands, until they are inside them
  const under = (y) => (y < 0.65 ? -0.5 + ((y - 0.54) / 0.11) * 0.34 : -0.16 + ((y - 0.65) / 0.105) * 0.32);
  for (let i = 1; i < 12; i++) { const y = 0.54 + i * 0.0219, z1 = Math.max(-0.4, under(y)), z0 = 0.4 + (y - 0.54) * 0.32, w = 0.136 - (y - 0.54) * 0.13; if (z0 - z1 > 0.12) K.add(loft([[z1, 0, y, w * 0.86, 0.0055, 0.4], [z1 + 0.05, 0, y, w, 0.0065, 0.35], [z0 - 0.14, 0, y, w, 0.0065, 0.35], [z0 - 0.03, 0, y, w * 0.74, 0.006, 0.4], [z0, 0, y, w * 0.5, 0.003, 0.5]], { seg: 20, sub: 2 }), alu); }
  K.add(loft([[-0.4, 0, 0.53, 0.09, 0.07, 0.5], [-0.24, 0, 0.55, 0.108, 0.1, 0.45], [0, 0, 0.6, 0.106, 0.14, 0.45], [0.22, 0, 0.63, 0.1, 0.17, 0.45], [0.38, 0, 0.66, 0.084, 0.18, 0.5], [0.5, 0, 0.74, 0.06, 0.12, 0.6]], { seg: 24, sub: 3 }), deep);
  for (const s of [1, -1]) {
    K.add(loft([[-0.12, s * 0.186, 0.44, 0.02, 0.03, 0.6], [-0.08, s * 0.192, 0.44, 0.032, 0.056, 0.55], [0.1, s * 0.192, 0.44, 0.032, 0.056, 0.55], [0.14, s * 0.186, 0.44, 0.02, 0.034, 0.6]], { seg: 24, sub: 4 }), fin(0xb4b7b8, 0.18, 0.97, 0.04)); K.add(rbox(0.012, 0.01, 0.16, 0.004, s * 0.224, 0.452, 0.01), deep); K.add(rbox(0.01, 0.006, 0.15, 0.002, s * 0.2255, 0.428, 0.01), GLOW);
    K.add(loft([[-0.62, s * 0.135, 0.33, 0.012, 0.01, 0.6], [-0.5, s * 0.16, 0.325, 0.03, 0.022, 0.55], [-0.2, s * 0.17, 0.3, 0.036, 0.028, 0.5], [0.02, s * 0.15, 0.285, 0.03, 0.02, 0.55]], { seg: 18, sub: 4 }), steel); // deck
    K.add(rbox(0.11, 0.012, 0.085, 0.005, s * 0.235, 0.325, -0.24, -0.05), alu); K.add(rbox(0.012, 0.03, 0.18, 0.005, s * 0.182, 0.32, -0.28), steel);
    for (const [z, y, h, tilt] of [[0.4, 0.69, 0.2, -0.35], [-0.31, 0.53, 0.17, 0.4]]) { // cast hangers: frame to block, two bolts each end
      K.add(rbox(0.026, h, 0.062, 0.01, s * 0.128, y, z, tilt), blk); for (const e of [1, -1]) K.add(turn([[0.001, 0.006], [0.0095, 0.005], [0.011, 0]].map(([q, r]) => [q, s * r]), 8).translate(s * 0.141, y + Math.cos(tilt) * e * (h / 2 - 0.022), z + Math.sin(tilt) * e * (h / 2 - 0.022)), steel);
    }
    K.add(rod([s * 0.075, 0.6, -0.3], [s * 0.06, 0.745, -0.4], 0.012, 8), alu); K.add(rod([s * 0.08, 0.57, -0.44], [s * 0.066, 0.75, -0.5], 0.012, 8), alu);
    W.add(rbox(0.018, 0.05, 0.3, 0.006, s * 0.128, 0.35, -0.72), deep);
    S.add(tube([[s * 0.06, 0.87, 0.44], [s * 0.16, 0.885, 0.425], [s * 0.31, 0.872, 0.36]], 0.0135, 14, 9), alu); S.add(tube([[s * 0.2, 0.884, 0.41], [s * 0.255, 0.88, 0.388], [s * 0.315, 0.871, 0.358]], (q) => 0.0165 + 0.0018 * ((q * 14) % 1), 44, 9), deep); S.add(tube([[s * 0.19, 0.882, 0.43], [s * 0.25, 0.875, 0.45], [s * 0.315, 0.866, 0.418]], 0.0055, 8, 6), alu);
    K.add(rbox(0.008, 0.012, 0.2, 0.003, s * 0.052, 0.735, -0.5, -0.12), M.tail);
  }
  // the seat hangs in the air on four struts
  K.add(thick(sheet((u, v) => { const s = u * 2 - 1, w = (0.05 + 0.105 * sm(v * 1.7)) * (1 - 0.5 * sm((v - 0.72) * 3.6)); return [s * w, 0.758 - 0.018 * Math.sin(v * 3.1) + 0.055 * v * v - s * s * 0.014 + 0.0022 * Math.sin(u * 60) * Math.sin(v * 80), -0.18 - v * 0.46]; }, 40, 46), 0.022), { ...deep, r: 0.75 }); K.add(rbox(0.1, 0.01, 0.34, 0.004, 0, 0.735, -0.4, -0.06), steel);
  // windscreen: two steel ribs and what is left of the glass
  const gl = (u, v) => { const s = u * 2 - 1; return [s * (0.088 - v * 0.02), 0.83 + v * 0.18, 0.66 - v * 0.17 - s * s * 0.05]; }; K.add(thick(cut(sheet(gl, 20, 16), (x, y, z) => 0.995 - y - Math.abs(x) * 0.25 + (noise3(x * 50, 2, 1) - 0.5) * 0.02), 0.003), fin(0x6f7f86, 0.08, 0.75, 0)); for (const s of [1, -1]) K.add(tube([[s * 0.086, 0.8, 0.64], [s * 0.084, 0.88, 0.572], [s * 0.066, 1.0, 0.468]], 0.0065, 14, 7), alu);
  K.add(tube([[-0.082, 0.79, 0.672], [-0.06, 0.725, 0.728], [0, 0.705, 0.745], [0.06, 0.725, 0.728], [0.082, 0.79, 0.672]], 0.0085, 26, 8), fin(0xe8f6ff, 0.3, 0, 0, 2.6)); K.add(tube([[-0.092, 0.795, 0.662], [-0.068, 0.718, 0.724], [0, 0.694, 0.742], [0.068, 0.718, 0.724], [0.092, 0.795, 0.662]], 0.012, 26, 8), deep);
  const nm = numberMat(number); decal(grp, nm, 0.105, 0.1735, 0.52, -0.72, 0, HP, 0.5); decal(grp, nm, 0.105, -0.1735, 0.52, -0.72, 0, -HP, -0.5);
}
function voltGear(K, lvl) { // more storage, thicker copper, and finally cells that light up
  const cop = fin(0x9a5a34, 0.36, 0.92, 0.2), can = fin(0x2a2e31, 0.4, 0.5, 0.1);
  if (lvl >= 1) for (const s of [1, -1]) for (let i = 0; i < 3; i++) { K.add(turn([[0.001, 0.055], [0.023, 0.053], [0.026, 0.045], [0.026, -0.045], [0.001, -0.055]], 14, 'y').translate(s * 0.155, 0.62, -0.02 - i * 0.06), can); K.add(turn([[0.0265, 0.03], [0.028, 0.026], [0.028, 0.016], [0.0265, 0.012]], 14, 'y').translate(s * 0.155, 0.62, -0.02 - i * 0.06), cop); }
  if (lvl >= 2) for (const s of [1, -1]) for (const o of [0, 0.022]) K.add(tube([[s * 0.155, 0.685, 0.0 - o], [s * 0.185, 0.6, 0.14 - o], [s * 0.2, 0.52, 0.2 - o], [s * 0.195, 0.36, 0.22 - o]], 0.0085, 24, 8), cop);
  if (lvl >= 3) for (const s of [1, -1]) for (let i = 0; i < 4; i++) { K.add(rbox(0.012, 0.05, 0.034, 0.005, s * 0.183, 0.25, 0.2 - i * 0.05), can); K.add(rbox(0.006, 0.036, 0.02, 0.002, s * 0.191, 0.25, 0.2 - i * 0.05), GLOW); }
}

// ---- the red one: a low electric capsule somebody saw once in a very old film ------------
// slab sides, a covered front wheel that sticks right out, a cockpit you climb
// down into and a tail as high as your shoulder blades
const HOT = fin(0xff3a22, 0.3, 0, 0, 1.9), ICE = fin(0xfff1dc, 0.3, 0, 0, 2.6);
const hull2 = (P) => { // convex outline of [z, y] points
  const Q = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (L) => { const H = []; for (const p of L) { while (H.length > 1 && x(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); } H.pop(); return H; };
  return [...half(Q), ...half(Q.reverse())];
};
const round2 = (z, y, r, n = 40) => Array.from({ length: n }, (_, i) => [z + Math.cos((i / n) * 6.283) * r, y + Math.sin((i / n) * 6.283) * r]);
// a flat side panel cut to that outline; xf(z, y) says how far out it stands, and its edges are rolled in
function panel(P, s, xf, { nu = 56, nv = 18, roll = 0.012, t = 0.012 } = {}) {
  const H = hull2(P), z0 = Math.min(...H.map((p) => p[0])), z1 = Math.max(...H.map((p) => p[0]));
  const span = (z) => { let lo = 1e9, hi = -1e9; H.forEach((a, i) => { const b = H[(i + 1) % H.length], d = b[0] - a[0]; if ((a[0] - z) * (b[0] - z) > 0) return; for (const y of Math.abs(d) < 1e-9 ? [a[1], b[1]] : [a[1] + ((b[1] - a[1]) * (z - a[0])) / d]) { lo = Math.min(lo, y); hi = Math.max(hi, y); } }); return [lo, hi]; };
  const g = sheet((v, u) => { const z = z0 + (z1 - z0) * clamp(0.5 - 0.5 * Math.cos(u * Math.PI), 2e-4, 1 - 2e-4), [lo, hi] = span(z), q = 0.5 - 0.5 * Math.cos(v * Math.PI), y = lo + (hi - lo) * q, e = Math.min((q * (hi - lo)) / 0.022, ((1 - q) * (hi - lo)) / 0.022, (z - z0) / 0.022, (z1 - z) / 0.022, 1); return [s * (xf(z, y) - roll * (1 - e) ** 2), y, z]; }, nv, nu);
  let out = 0; for (let k = 0; k < g.attributes.normal.count; k++) out += g.attributes.normal.getX(k) * s; if (out < 0) { const x = g.index.array; for (let k = 0; k < x.length; k += 3) { const a = x[k]; x[k] = x[k + 1]; x[k + 1] = a; } g.computeVertexNormals(); }
  return { g, solid: () => thick(g, t) };
}
// stickers: one sheet of them, half scraped off
function stickerMat() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g = cv.getContext('2d'), F = '"Arial Narrow", Impact, sans-serif';
  const cell = (n, f) => { g.save(); g.translate((n % 4) * 256, Math.floor(n / 4) * 128); f(); g.restore(); }, box = (bg, fg, txt, px, line) => () => { g.fillStyle = bg; g.fillRect(8, 26, 240, 76); if (line) { g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(14, 32, 228, 64); } g.fillStyle = fg; g.font = `bold ${px}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 66, 214); };
  const disc = (c, r = 56) => { g.fillStyle = c; g.beginPath(); g.arc(128, 64, r, 0, 7); g.fill(); };
  cell(0, box('#14120f', '#e6dfcf', 'ORACLE', 66)); cell(1, box('#e2dac8', '#b3241a', 'MOTOMAD', 62, true)); cell(2, () => { g.fillStyle = '#17130f'; g.beginPath(); g.moveTo(128, 4); g.lineTo(192, 120); g.lineTo(64, 120); g.fill(); g.fillStyle = '#d9a21e'; g.beginPath(); g.moveTo(128, 20); g.lineTo(178, 112); g.lineTo(78, 112); g.fill(); g.fillStyle = '#17130f'; g.beginPath(); g.moveTo(136, 40); g.lineTo(112, 80); g.lineTo(127, 80); g.lineTo(120, 106); g.lineTo(146, 68); g.lineTo(130, 68); g.fill(); });
  cell(3, () => { disc('#e2dac8'); g.fillStyle = '#1f5a3c'; for (const a of [0, Math.PI]) { g.beginPath(); g.moveTo(128, 64); g.arc(128, 64, 47, a, a + Math.PI / 2); g.fill(); } }); cell(4, () => { disc('#17130f'); disc('#d9a21e', 49); g.fillStyle = '#17130f'; g.font = `bold 72px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('88', 128, 68, 74); });
  cell(5, () => { g.fillStyle = '#e2dac8'; g.fillRect(8, 40, 240, 48); g.fillStyle = '#b3241a'; g.fillRect(8, 57, 240, 14); disc('#27406e', 40); g.fillStyle = '#e2dac8'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, r = i % 2 ? 17 : 31; g.lineTo(128 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); disc('#27406e', 9); }); cell(6, box('#d9a21e', '#17130f', 'DANGER 900 V', 44, true)); cell(7, box('#e2dac8', '#27406e', 'GOOD LUCK', 54));
  g.globalCompositeOperation = 'destination-out'; const r = rng(41); for (let i = 0; i < 260; i++) { g.beginPath(); g.ellipse(r() * 1024, r() * 256, 1 + r() * 9, 0.5 + r() * 1.8, r() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, color: 0xefe8da, alphaTest: 0.5, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
}
function stickers(grp, skins, list) { // [cell, side, z, y, width, turn]
  const pos = [], uv = [], idx = [], N = 4;
  for (const [cell, s, z, y, w, rot] of list) {
    const sk = skins[s], b = pos.length / 3, h = w / 2; sk.lift = 0.0016; let ok = true;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const a = (i / N - 0.5) * w, c = (j / N - 0.5) * h, r = a * Math.cos(rot) - c * Math.sin(rot), v = a * Math.sin(rot) + c * Math.cos(rot), p = sk.hit(V(s * 0.7, y + v, z - s * r), V(-s, 0, 0)); if (!p) ok = false; pos.push(...(p || V(0, 0.4, 0)).toArray()); uv.push(((cell % 4) + i / N) / 4, 1 - (Math.floor(cell / 4) + 1 - j / N) / 2); }
    if (ok) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = b + j * (N + 1) + i; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, stickerMat()); m.receiveShadow = true; grp.add(m);
}
// panel gap: a thin dark line laid on the surface
function seam(T, sk, s, pts) {
  const out = []; sk.lift = 0.0004; for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < (pts.length > 6 ? 2 : 6); k++) { const t = k / (pts.length > 6 ? 2 : 6), a = pts[i], b = pts[i + 1], h = sk.hit(V(a[0], a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t), V(-s, 0, 0)); if (h) out.push(h.toArray()); }
  if (out.length > 2) T.add(tube(out, 0.0022, out.length * 2, 4), fin(0x240606, 0.8));
}
function buildFever(R, grp, mat, M, number) {
  const { K, S, A: W } = R, G = CUSTOMS.fever.rig, r = rng(number), red = M.gilt ? M.paint : { ...M.paint, c: mix(M.paint.c, 0xf52a12, 0.84), p: 0.34, rust: 0.08, m: 0.12, r: 0.4 }, deep = { ...red, c: mix(M.paint.c, M.gilt ? 0x4a2c0c : 0x6e0d0c, 0.7) }, alu = fin(0x9a9c9e, 0.34, 0.94, 0.14), dk = fin(0x17181a, 0.55, 0.45, 0.1), con = fin(0x1d2126, 0.42, 0.35, 0.04), line = fin(0x240606, 0.8), side = {}, back = {};
  const ring = (T, s, x, y, z, q, w = 0.006, f = line) => T.add(turn([[q - w, x - 0.004], [q - w * 0.6, x + 0.002], [q + w * 0.6, x + 0.002], [q + w, x - 0.004]].map(([a, b]) => [a, s * b]), 30).translate(0, y, z), f);
  const cap = (T, s, x, y, z, q, f, h = 0.012) => T.add(turn([[0.001, x + h * 0.7], [q * 0.8, x + h], [q * 0.96, x + h * 0.6], [q, x - 0.006]].map(([a, b]) => [a, s * b]), 26).translate(0, y, z), f);
  // cowl: a flat-topped box, narrower only at its very ends
  const cowl = dent(loft([[1.14, 0, 0.738, 0.12, 0.01, 0.42], [1.09, 0, 0.742, 0.172, 0.026, 0.32], [0.9, 0, 0.744, 0.196, 0.058, 0.27], [0.65, 0, 0.765, 0.202, 0.096, 0.26], [0.42, 0, 0.782, 0.202, 0.122, 0.26], [0.27, 0, 0.79, 0.186, 0.124, 0.3], [0.225, 0, 0.79, 0.16, 0.104, 0.36]], { seg: 40, sub: 5 }), number, 0.0018, 8, [[0.05, 0.84, 0.86, 0.05, 0.007]]), cs = new Skin([cowl]); K.add(cowl, red);
  // canopy: one smoked bubble let into the top
  K.add(loft([[1.0, 0, 0.778, 0.09, 0.006, 0.9], [0.88, 0, 0.8, 0.135, 0.028, 0.85], [0.68, 0, 0.848, 0.155, 0.05, 0.82], [0.47, 0, 0.882, 0.15, 0.062, 0.8], [0.32, 0, 0.898, 0.125, 0.058, 0.8], [0.25, 0, 0.89, 0.1, 0.04, 0.85]], { seg: 32, sub: 5 }), fin(0x5e0f0f, 0.07, 0.6)); K.add(tube([[0.105, 0.894, 0.245], [0.15, 0.897, 0.4], [0.165, 0.876, 0.62], [0.148, 0.815, 0.86], [0.09, 0.786, 0.985], [0, 0.779, 1.012], [-0.09, 0.786, 0.985], [-0.148, 0.815, 0.86], [-0.165, 0.876, 0.62], [-0.15, 0.897, 0.4], [-0.105, 0.894, 0.245]], 0.0085, 90, 7), line);
  for (const s of [1, -1]) {
    // one plate from the cockpit down to the hub: it is the fork, the mudguard and the billboard
    const out = (z, y) => 0.133 + 0.074 * sm((y - 0.4) / 0.27), F = panel([...round2(G.wf, G.rf, 0.242), [1.1, 0.722], [0.268, 0.742], [0.25, 0.7], [0.262, 0.52], [0.3, 0.5]], s, out, { nu: 54, nv: 22 }); dent(F.g, number + s, 0.0016, 8, s > 0 ? [[0.19, 0.6, 0.66, 0.05, 0.008]] : [[-0.14, 0.32, 0.98, 0.06, 0.008]]); const fs = side[s] = new Skin([F.g]); K.add(F.solid(), red);
    seam(K, fs, s, [[s * 0.6, 0.698, 1.09], [s * 0.6, 0.71, 0.28]]); seam(K, fs, s, Array.from({ length: 12 }, (_, i) => { const a = -0.75 + (i / 11) * 2.35; return [s * 0.6, G.rf + Math.sin(a + 1.9) * 0.21, G.wf + Math.cos(a + 1.9) * 0.21]; }));
    ring(K, s, 0.1335, G.rf, G.wf, 0.05); cap(K, s, 0.132, G.rf, G.wf, 0.034, alu); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 0.3; K.add(stud(0.006, 0.004).rotateY(s * HP).translate(s * 0.134, G.rf + Math.sin(a) * 0.066, G.wf + Math.cos(a) * 0.066), X.bolt); }
    if (s < 0) fs.patch(K, X.plate, [-0.6, 0.6, 0.42], [1, 0, 0], 0.15, 0.1, 0.06, { bolt: X.bolt, seed: number + 4, lift: 0.004 });
    // behind the plate: conduit, a cooler, and nothing you should put a finger in
    for (let i = 0; i < 6; i++) K.add(rbox(0.05, 0.13, 0.007, 0.002, s * 0.125, 0.475, 0.55 - i * 0.03), alu); K.add(tube([[s * 0.12, 0.62, 0.5], [s * 0.135, 0.5, 0.57], [s * 0.138, 0.41, 0.54], [s * 0.13, 0.34, 0.44]], 0.0105, 24, 8), fin(0xb4541a, 0.6, 0.05, 0.1)); K.add(tube([[s * 0.14, 0.62, 0.34], [s * 0.16, 0.5, 0.36], [s * 0.15, 0.36, 0.32]], 0.009, 20, 8), dk);
    // drive casing on the flank of the belly, two round covers in it
    const D = panel([...round2(-0.4, 0.275, 0.138), ...round2(-0.06, 0.262, 0.088), [0.12, 0.3]], s, (z) => 0.214 - 0.05 * sm((z - 0.02) * 6), { nu: 40, nv: 14, roll: 0.022, t: 0.03 }), ds = new Skin([D.g]); K.add(D.solid(), red);
    for (const [z, y, q] of [[-0.4, 0.275, 0.092], [-0.085, 0.262, 0.05]]) { ring(K, s, 0.2145, y, z, q, 0.007); cap(K, s, 0.206, y, z, q - 0.012, deep, 0.018); ring(K, s, 0.2235, y, z, q * 0.62, 0.003, HOT); K.add(rbox(0.008, 0.008, q * 1.5, 0.003, s * 0.225, y, z, 0.5), dk); } seam(K, ds, s, [[s * 0.6, 0.34, -0.2], [s * 0.6, 0.2, -0.24]]);
    // back arm: as wide as the plate in front, ending in a cover over the hub
    const B = panel([...round2(G.wr, G.rr, 0.21), [-0.6, 0.665], [-0.5, 0.6], [-0.48, 0.42], [-0.6, 0.35]], s, (z) => 0.152 + 0.014 * sm((z + 0.8) * 5), { nu: 44, nv: 18 }); dent(B.g, number + 6 + s, 0.0014, 8); const bs = back[s] = new Skin([B.g]); W.add(B.solid(), red);
    ring(W, s, 0.152, G.rr, G.wr, 0.176, 0.004); ring(W, s, 0.152, G.rr + 0.095, G.wr - 0.04, 0.043, 0.004); cap(W, s, 0.15, G.rr + 0.095, G.wr - 0.04, 0.034, deep); ring(W, s, 0.152, G.rr - 0.11, G.wr + 0.05, 0.03, 0.004); cap(W, s, 0.15, G.rr - 0.11, G.wr + 0.05, 0.023, deep); cap(W, s, 0.152, G.rr, G.wr, 0.03, alu);
    seam(W, bs, s, [[s * 0.6, 0.6, -0.72], [s * 0.6, 0.52, -0.745], [s * 0.6, 0.5, -0.71], [s * 0.6, 0.37, -0.75]]);
    // bars at the back edge of the cowl, turned down to the rider
    S.add(tube([[s * 0.1, 0.872, 0.37], [s * 0.17, 0.918, 0.372], [s * 0.225, 0.92, 0.348], [s * 0.327, 0.902, 0.29]], 0.0135, 22, 9), alu); grips(S, M, [0.205, 0.9205, 0.358], [0.327, 0.902, 0.29], 0.0165, fin(0x17120f, 0.8)); S.add(rbox(0.045, 0.04, 0.05, 0.01, s * 0.175, 0.921, 0.372, 0, s * 0.5), dk);
    // levers and switches down the side of the console
    for (let i = 0; i < 3; i++) K.add(rbox(0.012, 0.02, 0.034, 0.003, s * (0.118 - i * 0.004), 0.7 - i * 0.055, 0.185 - i * 0.075, -0.75), [fin(0x6c7fa6, 0.4, 0.3), fin(0xa8a49a, 0.5), HOT][i]);
    K.add(rbox(0.1, 0.014, 0.17, 0.005, s * 0.245, 0.268, 0.24, 0.08), dk); for (let i = 0; i < 4; i++) K.add(rbox(0.088, 0.006, 0.011, 0.002, s * 0.247, 0.279 - i * 0.003, 0.185 + i * 0.036, 0.08), alu); K.add(rod([s * 0.15, 0.27, 0.24], [s * 0.25, 0.262, 0.24], 0.012, 8), dk); // boards for the boots
  }
  // console: a black box that slides down out of the cowl and stops at the belt buckle
  K.add(loft([[0.32, 0, 0.765, 0.135, 0.09, 0.35], [0.21, 0, 0.715, 0.13, 0.09, 0.32], [0.07, 0, 0.6, 0.112, 0.08, 0.32], [-0.05, 0, 0.515, 0.096, 0.055, 0.35], [-0.12, 0, 0.475, 0.08, 0.03, 0.4]], { seg: 34, sub: 5 }), con);
  K.add(rbox(0.17, 0.012, 0.1, 0.005, 0, 0.838, 0.185, -0.55), dk); K.add(rbox(0.09, 0.004, 0.07, 0.002, -0.022, 0.8465, 0.183, -0.55), fin(0x3fb8a8, 0.3, 0, 0, 1.1)); for (const [x, z] of [[0.05, 0.205], [0.05, 0.165]]) gauge(K, M, x, 0.846 + (z - 0.185) * 0.6, z, 0.018, -0.55);
  for (let i = 0; i < 6; i++) K.add(rbox(0.018, 0.01, 0.014, 0.003, (i % 3 - 1) * 0.032, 0.724 - Math.floor(i / 3) * 0.03, 0.1 - Math.floor(i / 3) * 0.035, -0.68), i === 4 ? HOT : i % 2 ? fin(0xa8a49a, 0.5) : fin(0x6c7fa6, 0.4, 0.3));
  // belly: a flat-bottomed boat full of cells
  const boat = dent(loft([[0.67, 0, 0.355, 0.12, 0.04, 0.5], [0.6, 0, 0.335, 0.162, 0.095, 0.4], [0.42, 0, 0.295, 0.184, 0.136, 0.32], [0.1, 0, 0.27, 0.192, 0.128, 0.3], [-0.2, 0, 0.268, 0.19, 0.126, 0.3], [-0.44, 0, 0.278, 0.182, 0.13, 0.34], [-0.55, 0, 0.29, 0.15, 0.11, 0.42], [-0.59, 0, 0.3, 0.1, 0.07, 0.5]], { seg: 40, sub: 4 }), number, 0.0016, 8), bo = new Skin([boat]); K.add(boat, red);
  for (const s of [1, -1]) { seam(K, bo, s, [[s * 0.6, 0.37, 0.56], [s * 0.6, 0.36, 0.3], [s * 0.6, 0.35, 0.16]]); seam(K, bo, s, [[s * 0.6, 0.4, 0.36], [s * 0.6, 0.18, 0.44]]); bo.patch(K, dk, [s * 0.6, 0.26, 0.5], [-s, 0, 0], 0.09, 0.05, 0.1, { nu: 6, nv: 5, chop: 0.3, t: 0.001, lift: 0.002 }); }
  K.add(loft([[0.66, 0, 0.55, 0.1, 0.11, 0.5], [0.5, 0, 0.53, 0.112, 0.15, 0.45], [0.28, 0, 0.55, 0.112, 0.16, 0.45], [0.1, 0, 0.45, 0.115, 0.09, 0.45], [-0.3, 0, 0.44, 0.14, 0.08, 0.45], [-0.5, 0, 0.46, 0.14, 0.1, 0.45]], { seg: 28, sub: 4 }), dk); // everything the plates hide
  // seat and the wall behind it
  K.add(dent(loft([[-0.06, 0, 0.5, 0.08, 0.025, 0.7], [-0.16, 0, 0.51, 0.15, 0.035, 0.6], [-0.36, 0, 0.515, 0.17, 0.045, 0.55], [-0.46, 0, 0.54, 0.165, 0.06, 0.55]], { seg: 28, sub: 5 }), number, 0.003, 14), fin(0x201513, 0.8));
  const wall = dent(loft([[0.34, 0, -0.47, 0.15, 0.09, 0.4], [0.42, 0, -0.475, 0.178, 0.115, 0.32], [0.58, 0, -0.485, 0.187, 0.135, 0.28], [0.74, 0, -0.53, 0.186, 0.142, 0.28], [0.86, 0, -0.585, 0.178, 0.13, 0.3], [0.92, 0, -0.6, 0.15, 0.1, 0.4]], { axis: 'y', seg: 40, sub: 4 }), number + 2, 0.0016, 8), ws = new Skin([wall]); K.add(wall, red);
  for (let i = 0; i < 4; i++) K.add(dent(loft([[0.6 + i * 0.062, 0, -0.362 - i * 0.024, 0.11, 0.012, 0.6], [0.612 + i * 0.062, 0, -0.366 - i * 0.024, 0.13, 0.026, 0.55], [0.644 + i * 0.062, 0, -0.378 - i * 0.024, 0.13, 0.026, 0.55], [0.656 + i * 0.062, 0, -0.383 - i * 0.024, 0.11, 0.012, 0.6]], { axis: 'y', seg: 24, sub: 3 }), i, 0.002, 18), fin(0x201513, 0.8));
  for (const s of [1, -1]) { seam(K, ws, s, [[s * 0.6, 0.6, -0.36], [s * 0.6, 0.6, -0.58]]); seam(K, ws, s, [[s * 0.6, 0.84, -0.47], [s * 0.6, 0.62, -0.42], [s * 0.6, 0.42, -0.4]]); }
  // tail: a blunt pod, high up, that stops short of the back of the wheel
  const pod = dent(loft([[-0.455, 0, 0.9, 0.12, 0.035, 0.45], [-0.5, 0, 0.912, 0.16, 0.082, 0.36], [-0.62, 0, 0.915, 0.18, 0.1, 0.32], [-0.8, 0, 0.887, 0.178, 0.088, 0.32], [-0.97, 0, 0.848, 0.158, 0.066, 0.36], [-1.08, 0, 0.82, 0.125, 0.042, 0.42], [-1.115, 0, 0.812, 0.09, 0.02, 0.55]], { seg: 40, sub: 5 }), number + 3, 0.0016, 8, [[0.1, 0.96, -0.9, 0.06, 0.009]]), ps = new Skin([pod]); K.add(pod, red);
  for (const s of [1, -1]) { seam(K, ps, s, [[s * 0.6, 0.862, -0.52], [s * 0.6, 0.85, -0.8], [s * 0.6, 0.825, -1.0]]); K.add(turn([[0.001, s * 0.186], [0.03, s * 0.185], [0.036, s * 0.176]], 26).scale(1, 0.72, 1.3).translate(0, 0.925 - 0.0, -0.74), fin(0xe08a1c, 0.35, 0, 0, 0.9)); ring(K, s, 0.1795, 0.925, -0.74, 0.045, 0.003); }
  if (!R.bare) ps.patch(K, X.plate, [-0.6, 0.9, -0.92], [1, 0, 0], 0.13, 0.08, -0.12, { bolt: X.bolt, seed: number + 5, lift: 0.004 });
  K.add(rbox(0.2, 0.034, 0.02, 0.008, 0, 0.8, -1.088, 0.25), dk); K.add(rbox(0.18, 0.018, 0.014, 0.005, 0, 0.8, -1.099, 0.25), M.tail);
  // lights: two slots under the lip of the nose
  K.add(rbox(0.27, 0.034, 0.024, 0.008, 0, 0.733, 1.13), dk); for (const s of [1, -1]) K.add(rbox(0.1, 0.02, 0.014, 0.005, s * 0.066, 0.733, 1.142), ICE);
  stickers(grp, side, [[0, 1, 0.42, 0.648, 0.26, 0.05], [1, 1, 0.66, 0.53, 0.28, 0.03], [3, 1, 0.9, 0.455, 0.2, 0.4], [5, 1, 0.87, 0.655, 0.25, 0], [2, 1, 1.13, 0.515, 0.19, 0.3], [4, 1, 1.23, 0.36, 0.17, -0.3], [7, 1, 1.1, 0.19, 0.2, -0.14], [6, -1, 0.7, 0.65, 0.26, 0.02], [1, -1, 0.86, 0.52, 0.27, -0.05], [4, -1, 1.17, 0.47, 0.18, 0.2], [3, -1, 1.0, 0.24, 0.17, 0.1]]);
  const nm = numberMat(number); for (const s of [1, -1]) decal(grp, nm, 0.15, s * 0.19, 0.735, -0.56, 0, s * HP, 0);
}
function feverGear(K, lvl) { // bigger capacitors, a second set of leads, and then it starts to glow
  const cop = fin(0xa0592c, 0.34, 0.92, 0.12), can = fin(0x2a2e31, 0.4, 0.5, 0.1);
  if (lvl >= 1) for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const z = 0.2 - i * 0.062; K.add(turn([[0.001, 0.05], [0.023, 0.048], [0.026, 0.04], [0.026, -0.05], [0.001, -0.055]], 14, 'y').translate(s * 0.158, 0.445, z), can); K.add(turn([[0.0265, 0.028], [0.0285, 0.024], [0.0285, 0.012], [0.0265, 0.008]], 14, 'y').translate(s * 0.158, 0.445, z), cop); }
  if (lvl >= 2) for (const s of [1, -1]) for (const o of [0, 0.026]) K.add(tube([[s * 0.17, 0.56, 0.44 - o], [s * 0.192, 0.47, 0.5 - o], [s * 0.196, 0.4, 0.47 - o], [s * 0.185, 0.33, 0.4 - o]], 0.0085, 26, 8), cop);
  if (lvl >= 3) for (const s of [1, -1]) for (let i = 0; i < 5; i++) { K.add(rbox(0.012, 0.05, 0.034, 0.005, s * 0.19, 0.5, -0.4 - i * 0.045), can); K.add(rbox(0.006, 0.036, 0.02, 0.002, s * 0.1975, 0.5, -0.4 - i * 0.045), HOT); }
}

// ---- wheels ----------------------------------------------------------------------
const wire = (mat, M, r, w, o = {}) => makeWheel(mat, M, { r, w, kind: 'sport', spokes: 'wire', slick: true, ...o });
function dished(mat, M, r, w, x, f, seed) { // solid pressed-steel wheel
  const g = makeWheel(mat, M, { r, w, discs: 0, rim: M.chrome, spokes: 'none' }), K = new Mold({ worn: true }), Q = r - 0.075;
  for (const s of [1, -1]) { K.add(dent(turn([[0.001, x + 0.03], [Q * 0.2, x + 0.028], [Q * 0.26, x + 0.012], [Q * 0.6, x + 0.016], [Q * 0.9, x + 0.002], [Q, x - 0.02]].map(([a, b]) => [a, s * b]), 48), seed + s, 0.0018, 12, [[s * x, Q * 0.55, Q * 0.2, 0.05, 0.009]]), f); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; K.add(turn([[0.01, 0], [0.01, s * 0.01], [0.001, s * 0.012]], 8).translate(s * (x + 0.026), Math.cos(a) * Q * 0.14, Math.sin(a) * Q * 0.14), X.bolt); } }
  const d = K.mesh(mat); g.add(d); return g;
}
function turbine(mat, M, r, w, x) { // closed black wheel, vanes round the rim
  const f = fin(0x17181a, 0.6, 0.15, 0.05), g = makeWheel(mat, M, { r, w, discs: 0, rim: f, spokes: 'none', slick: true, rubber: [0x191919, 0x121212, 0x161616] }), K = new Mold(), Q = r - 0.075;
  for (const s of [1, -1]) { K.add(turn([[0.001, x], [Q * 0.8, x], [Q * 0.99, x - 0.016]].map(([a, b]) => [a, s * b]), 48), f); for (let i = 0; i < 26; i++) K.add(place(rbox(0.012, 0.055, 0.009, 0.003, s * (x + 0.002), Q * 0.86, 0, 0, 0, 0), 0, 0, 0, (i / 26) * 6.283), f); }
  g.add(K.mesh(mat)); return g;
}

function disc(mat, M, r, w, x, seed) { // fat tyre on a pressed disc; most of it is behind a cover anyway
  const g = makeWheel(mat, M, { r, w, discs: 0, rim: fin(0x17181a, 0.6, 0.15, 0.05), spokes: 'none', slick: true }), K = new Mold({ worn: true }), Q = r - 0.075, pol = fin(0x77756f, 0.42, 0.9, 0.35);
  for (const s of [1, -1]) { K.add(dent(turn([[0.001, x], [Q * 0.8, x], [Q * 0.94, x - 0.002], [Q, x - 0.018]].map(([a, b]) => [a, s * b]), 52), seed + s, 0.0012, 14), pol); for (let i = 0; i < 12; i++) K.add(turn([[0.0085, 0], [0.0085, s * 0.008], [0.001, s * 0.01]], 6).translate(s * x, Math.cos((i / 12) * 6.283) * Q * 0.92, Math.sin((i / 12) * 6.283) * Q * 0.92), X.bolt); }
  g.add(K.mesh(mat)); return g;
}

// ---- the catalogue ------------------------------------------------------------------
// tail: where the tail lamp is. rack: [y, z] of the shelf town parts hang from, and
// legs down to the frame. discs: [front x, rear x, scale] for bigger brakes.
export const CUSTOMS = {
  rat: {
    rig: raked({ wf: 1.08, wr: -0.7, rf: 0.365, rr: 0.335, rake: 0.69, armP: [0, 0.4, -0.2], sag: 0.012, maxF: 0.05, maxR: 0.02, maxSteer: 0.42 }), build: buildRat, tail: [0, 0.62, -1.01], rack: [0.9, -0.9, [0.1, 0.55, -0.8]], discs: [0.05, 0.05, 0.86], oneDisc: true,
    wheels: (mat, M) => [wire(mat, M, 0.365, 0.072, { discs: 0, rim: X.rusty, hub: X.rusty, slick: false }), wire(mat, M, 0.335, 0.165, { discs: 0, rim: M.dark, hub: X.plate, slick: false })],
    engine: engineKit({ pipe: [[0.05, 0.66, 0.2], [0.12, 0.56, 0.26], [0.17, 0.36, 0.16], [0.175, 0.31, -0.1], [0.19, 0.36, -0.5]], blower: [0.15, 0.61, 0.07], stacks: [[[-0.08, 0.66, 0.14], [-0.15, 0.7, 0.12], [-0.19, 0.8, 0.04]], [[-0.08, 0.66, 0.0], [-0.15, 0.69, -0.03], [-0.19, 0.78, -0.12]]], cover: [0.12, 0.024, 0.12, 0.008, 0, 0.775, 0.07] }), lamps: [[0, 0.9, 0.84]], room: 1.22,
  },
  bob: {
    rig: raked({ wf: 0.74, wr: -0.7, rf: 0.345, rr: 0.345, rake: 0.47, armP: [0, 0.4, -0.2], sag: 0.018, maxF: 0.055, maxR: 0.03 }), build: buildBob, tail: [0, 0.58, -1.05], rack: [0.84, -0.9, [0.1, 0.62, -0.86]], discs: [0.07, 0.06, 1], oneDisc: true,
    wheels: (mat, M) => [wire(mat, M, 0.345, 0.15, { discs: 1, rim: M.dark, slick: false, rubber: [0x24221e, 0x191816, 0x211f1b] }), wire(mat, M, 0.345, 0.165, { discs: 1, rim: M.dark, slick: false, rubber: [0x24221e, 0x191816, 0x211f1b] })],
    engine: engineKit({ pipe: [[0.05, 0.64, 0.16], [0.12, 0.54, 0.22], [0.165, 0.34, 0.12], [0.17, 0.3, -0.12], [0.185, 0.34, -0.46]], blower: [0.15, 0.6, 0.03], stacks: [[[-0.08, 0.64, 0.1], [-0.15, 0.68, 0.08], [-0.19, 0.78, 0.0]], [[-0.08, 0.64, -0.04], [-0.15, 0.67, -0.07], [-0.19, 0.76, -0.16]]], cover: [0.12, 0.024, 0.12, 0.008, 0, 0.77, 0.03] }), lamps: [[0, 0.78, 0.66]], room: 1.02,
  },
  fat: {
    rig: raked({ wf: 0.92, wr: -0.82, rf: 0.34, rr: 0.34, rake: 0.54, armP: [0, 0.4, -0.3], sag: 0.022, maxF: 0.065, maxR: 0.05, maxSteer: 0.42 }), build: buildFat, tail: [0, 0.62, -1.14], rack: [0.96, -0.98, [0.12, 0.66, -0.98]], discs: [0.118, 0.13, 1], wide: true,
    wheels: (mat, M) => [dished(mat, M, 0.34, 0.17, 0.066, M.alloy, 3), dished(mat, M, 0.34, 0.215, 0.084, M.alloy, 5)],
    engine: engineKit({ pipe: [[0.06, 0.7, 0.24], [0.15, 0.6, 0.3], [0.2, 0.42, 0.26], [0.205, 0.34, 0.0], [0.21, 0.35, -0.5]], blower: [0.175, 0.66, 0.06], stacks: [[[-0.09, 0.7, 0.16], [-0.18, 0.73, 0.14], [-0.23, 0.82, 0.06]], [[-0.09, 0.7, 0.0], [-0.18, 0.72, -0.03], [-0.23, 0.8, -0.12]]] }), lamps: [[0, 0.8, 1.0], [0.19, 0.74, 0.89]], room: 1.17,
  },
  motard: {
    rig: raked({ wf: 0.71, wr: -0.68, rf: 0.305, rr: 0.305, rake: 0.42, armP: [0, 0.41, -0.22], sag: 0.035, maxF: 0.105, maxR: 0.1, maxSteer: 0.62 }), build: buildMotard, tail: [0, 1.0, -0.92], rack: [1.04, -0.82, [0.04, 0.94, -0.8]], discs: [0.066, 0.066, 0.94], oneDisc: true, mx: true,
    wheels: (mat, M) => [wire(mat, M, 0.305, 0.12, { discs: 0, rim: M.gold }), wire(mat, M, 0.305, 0.165, { discs: 1, rim: M.gold })],
    engine: engineKit({ pipe: [[-0.03, 0.62, 0.14], [-0.08, 0.5, 0.26], [-0.14, 0.36, 0.2], [-0.16, 0.36, -0.04], [-0.17, 0.44, -0.4]], blower: [-0.165, 0.62, 0.06], stacks: [[[0.12, 0.52, -0.1], [0.18, 0.58, -0.2], [0.2, 0.68, -0.32]], [[-0.12, 0.52, -0.1], [-0.18, 0.58, -0.2], [-0.2, 0.68, -0.32]]], cover: [0.25, 0.026, 0.14, 0.008, 0, 0.69, 0.06, 0.16] }), lamps: [[0, 0.862, 0.66], [0, 0.815, 0.65]], room: 1.04,
  },
  board: {
    rig: raked({ wf: 0.8, wr: -0.72, rf: 0.365, rr: 0.365, rake: 0.42, armP: [0, 0.4, -0.2], sag: 0.012, maxF: 0.045, maxR: 0.016 }), build: buildBoard, tail: [0, 0.73, -0.52], rack: [0.84, -0.8, [0.07, 0.4, -0.72]], discs: [0.045, 0.054, 0.95], oneDisc: true,
    wheels: (mat, M) => [wire(mat, M, 0.365, 0.066, { discs: 0, rim: M.paint, rubber: [0x6e6552, 0x8a8069, 0x7a705a], hubR: 0.9 }), wire(mat, M, 0.365, 0.074, { discs: 0, rim: M.paint, rubber: [0x6e6552, 0x8a8069, 0x7a705a], hubR: 0.9 })],
    engine: engineKit({ pipe: [[0.05, 0.66, 0.2], [0.1, 0.56, 0.26], [0.13, 0.36, 0.2], [0.135, 0.29, -0.02], [0.14, 0.31, -0.46]], blower: [0.15, 0.61, 0.075], stacks: [[[-0.07, 0.68, 0.16], [-0.13, 0.72, 0.14], [-0.17, 0.79, 0.08]], [[-0.07, 0.68, 0.0], [-0.13, 0.71, -0.02], [-0.17, 0.78, -0.08]]] }), lamps: [[0, 0.87, 0.68]], room: 1.06,
  },
  saint: {
    rig: raked({ wf: 0.87, wr: -0.8, rf: 0.365, rr: 0.365, rake: 0.43, armP: [0, 0.38, -0.25], sag: 0.012, maxF: 0.045, maxR: 0.018 }), build: buildSaint, tail: [0, 0.61, -0.57], rack: [0.72, -0.86, [0.1, 0.4, -0.8]], discs: [0.05, 0.06, 0.95], oneDisc: true,
    wheels: (mat, M) => [wire(mat, M, 0.365, 0.074, { discs: 0, rim: M.paint, hub: M.paint, hubR: 2.1 }), wire(mat, M, 0.365, 0.086, { discs: 0, rim: M.paint, hub: M.paint, hubR: 2.1 })],
    engine: engineKit({ pipe: [[0.02, 0.7, 0.2], [0.08, 0.66, 0.3], [0.125, 0.46, 0.33], [0.13, 0.27, 0.2], [0.135, 0.24, -0.1], [0.14, 0.31, -0.6]], blower: [-0.13, 0.62, -0.02], stacks: [[[-0.05, 0.74, 0.18], [-0.12, 0.79, 0.16], [-0.16, 0.87, 0.08]], [[0.05, 0.74, 0.18], [0.12, 0.79, 0.16], [0.16, 0.87, 0.08]]] }), lamps: [[0, 0.8, 0.78]], room: 1.12,
  },
  regent: {
    rig: hubbed({ wf: 1.02, wr: -0.92, rf: 0.345, rr: 0.345, bars: [0, 0.79, 0.42], armP: [0, 0.34, -0.42] }), build: buildRegent, tail: [0, 0.56, -1.27], rack: [0.84, -1.02, [0.09, 0.72, -0.98]], discs: [0.075, 0.07, 0.95],
    wheels: (mat, M) => [wire(mat, M, 0.345, 0.115, { discs: 0, rim: M.dark }), wire(mat, M, 0.345, 0.15, { discs: 1, rim: M.dark })],
    engine: engineKit({ pipe: [[0.24, 0.42, 0.05], [0.255, 0.33, -0.02], [0.245, 0.275, -0.2], [0.24, 0.27, -0.66]], blower: [-0.2, 0.55, -0.02], stacks: [[[-0.24, 0.5, 0.12], [-0.27, 0.56, 0.08], [-0.28, 0.62, -0.02]], [[0.24, 0.5, 0.12], [0.27, 0.56, 0.08], [0.28, 0.62, -0.02]]] }), lamps: [[0, 0.74, 0.62]], room: 1.26,
  },
  volt: {
    rig: hubbed({ wf: 0.98, wr: -0.95, rf: 0.355, rr: 0.36, bars: [0, 0.87, 0.42], armP: [0, 0.35, -0.45] }), build: buildVolt, tail: [0, 0.76, -0.66], rack: [0.86, -0.9, [0.1, 0.62, -0.72]], discs: [0.108, 0.13, 1], electric: true, clean: true,
    wheels: (mat, M) => [turbine(mat, M, 0.355, 0.195, 0.07), turbine(mat, M, 0.36, 0.24, 0.09)], engine: voltGear, lamps: [[0, 0.71, 0.76]], room: 1.24,
  },
  fever: {
    rig: { ...hubbed({ wf: 1.08, wr: -1.02, rf: 0.352, rr: 0.368, bars: [0, 0.86, 0.33], armP: [0, 0.4, -0.5] }), maxF: 0.02, maxR: 0.03, turn: 0.05 }, build: buildFever, tail: [0, 0.8, -1.12], rack: [1.06, -0.72, [0.1, 1.0, -0.74]], discs: [0.095, 0.12, 0.8], electric: true,
    wheels: (mat, M) => [disc(mat, M, 0.352, 0.18, 0.07, 3), disc(mat, M, 0.368, 0.24, 0.1, 7)], engine: feverGear, lamps: [[0, 0.733, 1.16]], room: 1.34,
  },
};
// the three out of the works below Mothercap
Object.assign(CUSTOMS, bitoBikes({ raked, hubbed }));
