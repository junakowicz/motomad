import * as THREE from 'three';
import { Mold, fin, loft, tube, rod, turn, sheet, rbox, place } from './mold.js';
import { S as X, Skin, rng, cut, dent, thick, slab, bolted, wrapped, braided, clampOn, jerry, bedroll, ammoBox, lampCan, loom, noise3, stud } from './scrap.js';
import { makeWheel, guard, forks, caliper, chainRun, line, pclip, perch, oddPaint, HP, numberMat, decal, decals, oneDecal, numPlate, podFilter, mix } from './bikeParts.js';
import { bitoBikes } from './bitoBikes.js';
import { boxerBikes } from './bikeBoxer.js';
import { streamBikes } from './bikeStream.js';
import { scalpelBikes } from './bikeScalpel.js';
import { strokeBike } from './bikeStroke.js';
import { crossBike } from './bikeCross.js';
import { give } from './give.js';
import { CLS } from './finish.js';
import { plateAndGlass, glaze } from './glass.js';

// ---------------------------------------------------------------------------
// The machines you have to earn: rat rod, bobber, cruiser, board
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
// a spring from a to b. belly: how much fatter it is in the middle than at its ends (a barrel spring: 0.3 or so).
// Its ends lie closed and flat, as a wound spring's do, in cups that keep it in place
export function coil(K, a, b, R, turns, wire, f, { belly = 0, cups = null } = {}) {
  const A = V(...a), D = V(...b).sub(A), l = D.length(), q = new THREE.Quaternion().setFromUnitVectors(UP, D.normalize()), n = Math.ceil(turns * 12), end = 0.9 / turns, lay = (wire * 2) / l;
  const rise = (t) => (t < end ? (t / end) * lay : t > 1 - end ? 1 - ((1 - t) / end) * lay : lay + ((t - end) / (1 - 2 * end)) * (1 - 2 * lay)); // the first and last turn hardly climb
  K.add(tube(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, w = t * turns * 6.283, h = belly ? rise(t) : t, r = R * (1 + belly * (Math.sin(h * Math.PI) - 0.35)); return [Math.cos(w) * r, h * l, Math.sin(w) * r]; }), wire, turns * 14, 5).applyQuaternion(q).translate(...a), f);
  if (cups) for (const [p, s] of [[a, 1], [b, -1]]) K.add(turn([[0.001, -0.006 * s], [R * 1.12, -0.006 * s], [R * 1.12, 0.004 * s], [R * 0.86, 0.007 * s], [0.001, 0.007 * s]], 16, 'y').applyQuaternion(q).translate(...p), cups);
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
// ---- the old forks: springers and girders ----------------------------------------
// places on a fork: x to the left, a up along it from the axle, b ahead of it
const onFork = (G) => { const c = Math.cos(G.rake), s = Math.sin(G.rake), P = (x, a, b) => [x, G.rf + a * c + b * s, G.wf - a * s + b * c]; return Object.assign(P, { up: [0, c, -s], along: (y, z) => (y - G.rf) * c - (z - G.wf) * s }); };
// a forging seen from the side: its outline goes round some eyes [a, b, radius]; t thick, standing at x
function forged(P, eyes, x, t, n = 10) {
  const H = hull2(eyes.flatMap(([a, b, r]) => round2(a, b, r, n))), l = H.length, m = [0, 1].map((i) => H.reduce((q, p) => q + p[i], 0) / l), e = Math.min(0.002, t * 0.3), pos = [];
  const ring = (d, inn) => H.map(([a, b]) => { const u = m[0] - a, v = m[1] - b, k = inn / Math.hypot(u, v); return P(x + d, a + u * k, b + v * k); }), S = [ring(-t / 2, e), ring(e - t / 2, 0), ring(t / 2 - e, 0), ring(t / 2, e)], mid = [P(x - t / 2, ...m), P(x + t / 2, ...m)];
  for (let i = 0; i < l; i++) { const j = (i + 1) % l; for (let k = 0; k < 3; k++) pos.push(...S[k][i], ...S[k][j], ...S[k + 1][i], ...S[k][j], ...S[k + 1][j], ...S[k + 1][i]); pos.push(...mid[0], ...S[0][j], ...S[0][i], ...mid[1], ...S[3][i], ...S[3][j]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
// something turned, sitting on a tube at p that runs along d
const spun = (K, p, d, prof, f, seg = 14) => K.add(turn(prof, seg, 'y').applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)).translate(...p), f);
// sheet metal with holes in it, seen from the side: line and holes are rings of [a, b]; x: where it stands, or a function of (a, b)
function pierced(P, line, holes, x, t) {
  const at = typeof x === 'function' ? x : () => x, ring = (l) => l.map(([a, b]) => new THREE.Vector2(a, b)), e = Math.min(0.0016, t * 0.3), shape = new THREE.Shape(ring(line)); for (const h of holes) shape.holes.push(new THREE.Path(ring(h)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: t - 2 * e, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 1, curveSegments: 1, steps: 1 }), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const a = q.getX(i), b = q.getY(i); q.setXYZ(i, ...P(at(a, b) + q.getZ(i) + e - t / 2, a, b)); } g.computeVertexNormals(); return g;
}
// a hexagon nut on a shaft, with what sticks out of it. d: which way it looks, 1 and -1 are the bike's left and right
function nut(K, [x, y, z], d, r = 0.012, h = 0.009, f = X.bolt) {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, Array.isArray(d) ? V(...d).normalize() : V(d, 0, 0)), g = turn([[0.0001, h + 0.004], [r * 0.5, h + 0.004], [r * 0.5, h], [r, h * 0.88], [r, 0]], 6, 'y').toNonIndexed(); g.computeVertexNormals(); K.add(g.applyQuaternion(q).translate(x, y, z), f);
}
const RUST_CHROME = { ...fin(0x96928a, 0.36, 0.92, 0.7), c: (x, y, z) => mix(0x9a958a, 0x5e3a26, clamp(noise3(x * 60 + 3, y * 34, z * 60) * 3.4 - 1.5, 0, 0.9)) }; // plating that has let go of the steel

// a barrel spring that is squeezed between the wheel (its foot) and the bars (its head)
function forkSpring(R, P, x, b, a0, a1, r, turns, w, f, { cups = X.bolt, belly = 0.34, rodF = null } = {}) {
  const [ba, bb] = [b].flat().length > 1 ? b : [b, b], o = P(0, a0, ba), e = P(0, a1, bb), d = [e[1] - o[1], e[2] - o[2]], l = Math.hypot(...d);
  give(R, 'S', (K) => { coil(K, P(x, a0, ba), P(x, a1, bb), r, turns, w, f, { belly, cups }); if (rodF) K.add(rod(P(x, a0, ba), P(x, a1, bb), r * 0.36, 8), rodF); }, { kind: 'rise' }, (v, X0, y, z) => clamp(1 - ((y - o[1]) * d[0] + (z - o[2]) * d[1]) / (l * l), 0, 1));
}
// the axle through both ends of a fork, a spacer to the hub on either side, washers and nuts
function forkAxle(L, M, P, x, hub = 0.066) {
  L.add(rod(P(-x - 0.012, 0, 0), P(x + 0.012, 0, 0), 0.0085, 10), M.steel);
  for (const s of [1, -1]) { L.add(turn([[0.0085, hub], [0.0145, hub], [0.0145, x - 0.0125], [0.0085, x - 0.0125]], 12).rotateY(s > 0 ? 0 : Math.PI).translate(0, ...P(0, 0, 0).slice(1)), M.steel); L.add(turn([[0.0085, 0.0015], [0.0205, 0.0015], [0.0205, 0], [0.0085, 0]], 14).rotateY(s > 0 ? 0 : Math.PI).translate(...P(s * x, 0, 0)), M.steel); nut(L, P(s * (x + 0.0015), 0, 0), s, 0.0155, 0.011); }
}

const headStem = (S, P, lo, top, M) => { S.add(rod(P(0, lo - 0.016, -0.025), P(0, top + 0.004, -0.025), 0.0122, 10), M.steel); nut(S, P(0, top, -0.025), P.up, 0.0185, 0.01); };

// Springer. The rear legs are brazed to the head and end in an eye each. A rocker turns on it, carries the axle in its elbow and
// lifts the front legs, which push the springs up against the perch.
function springer(R, M, G, { x = 0.084, xr = 0.1, lo = 0.609, hi = 0.873, seat = 0.62, bf = 0.0385, f, spring = RUST_CHROME, r = 0.012 }) {
  const { S, L } = R, P = onFork(G), pin = [0.03, -0.07], cle = [0.033, 0.004], yz = (a, b) => P(0, a, b).slice(1);
  const turnBy = (c) => Math.atan2(pin[1], pin[0] - c) - Math.atan2(pin[1], pin[0]), foot = (c) => { const t = turnBy(c), k = Math.cos(t), s = Math.sin(t); return yz(cle[0] * k - cle[1] * s, cle[0] * s + cle[1] * k); };
  for (const s of [1, -1]) {
    // rear leg: tube, flattened and drilled at its foot
    S.add(rod(P(s * xr, 0.075, -0.0672), P(s * 0.064, hi + 0.014, -0.016), r, 10), f); S.add(forged(P, [[...pin, 0.019], [0.088, -0.0665, 0.0125]], s * xr, 0.014), f); S.add(turn([[r, -0.012], [r * 1.22, -0.008], [r * 1.22, 0.008], [r, 0.012]], 12, 'y').rotateX(-G.rake).translate(...P(s * (xr - 0.0012), 0.1, -0.0655)), X.weld);
    S.add(rod(P(s * (x - 0.012), ...pin), P(s * (xr + 0.008), ...pin), 0.0072, 8), M.steel); nut(S, P(s * (xr + 0.007), ...pin), s, 0.0135, 0.009);
    // the rocker: on the axle at one end of it, on the rear leg's pin at the other
    give(R, 'L', (K) => K.add(forged(P, [[0, 0, 0.0215], [...pin, 0.0165], [...cle, 0.0145]], s * x, 0.011), M.steel), { kind: 'swing', pin: yz(0, 0), eye: yz(...pin), to: (c) => yz(pin[0] - c, pin[1]) });
    // front leg: a fork over the rocker, and up to the spring seat
    const top = [s * 0.0675, seat - 0.004, bf]; give(R, 'L', (K) => { for (const o of [-0.0095, 0.0095]) K.add(forged(P, [[...cle, 0.0145], [0.08, 0.0065, 0.0105]], s * x + o, 0.006), M.steel);
      K.add(turn([[0.0001, -0.014], [0.0125, -0.014], [0.015, -0.008], [0.015, 0.008], [0.0112, 0.016], [0.0001, 0.016]], 12, 'y').rotateX(-G.rake).translate(...P(s * x, 0.092, 0.0075)), M.steel); K.add(rod(P(s * x, 0.09, 0.0072), P(...top), r * 0.86, 10), f); K.add(rod(P(s * x - 0.017, ...cle), P(s * x + 0.017, ...cle), 0.006, 8), M.steel); nut(K, P(s * (x + 0.0125), ...cle), s, 0.0115, 0.008); }, { kind: 'swing', pin: yz(seat, bf), eye: yz(...cle), to: foot });
    // seat, spring, and the rod that comes out through the perch
    L.add(rod(P(s * 0.036, seat, bf), P(s * 0.036, hi + 0.056, bf), 0.0062, 8), M.steel); forkSpring(R, P, s * 0.036, bf, seat + 0.018, hi - 0.018, 0.02, 12, 0.0047, spring, { belly: 0.5 });
    { const o = P(s * 0.036, hi + 0.029, bf); L.add(turn([[0.0062, -0.013], [0.0155, -0.013], [0.0155, -0.009], [0.012, -0.0085], [0.012, 0.0035], [0.007, 0.0045], [0.007, 0.007], [0.0105, 0.0075], [0.0105, 0.015], [0.0062, 0.016]], 10, 'y').rotateX(-G.rake).translate(...o), X.bolt); }
  }
  headStem(S, P, lo, hi + 0.011, M); L.add(rbox(0.158, 0.02, 0.034, 0.008, ...P(0, seat, bf), -G.rake), M.cast);
  S.add(rbox(0.178, 0.024, 0.072, 0.01, ...P(0, lo, -0.034), -G.rake), M.cast); S.add(rbox(0.152, 0.022, 0.128, 0.009, ...P(0, hi, 0.003), -G.rake), M.cast);
  forkAxle(L, M, P, x + 0.0055); return P;
}

// Girder. The legs and the ends that hold the axle are one stiff frame; it goes up and down on four short links, and the spring
// stands between it and the perch at the head. Seen from the side the front of it is one straight line, from the top link down to
// the axle, which sits just behind that line. One stout tube a side, pressed flat at the foot
function girder(R, M, G, { x = 0.08, xt = 0.068, lo = 0.437, hi = 0.672, f, spring = RUST_CHROME, metal = M.cast }) {
  const { S, L } = R, P = onFork(G), xl = xt + 0.019, top = 0.0112, edge = (a) => 0.036 + 0.0634 * a, deep = (a) => 0.0165 - ((0.0165 - top) * a) / hi + 0.0035 * (1 - sm((a - 0.05) / 0.08)), mid = (a) => edge(a) - deep(a), tilt = 0.0634 - G.rake;
  for (const s of [1, -1]) {
    L.add(forged(P, [[0, 0, 0.0215], [0.002, edge(0.002) - 0.0128, 0.012], [0.088, edge(0.088) - 0.0118, 0.011], s > 0 ? [0.072, -0.0135, 0.0095] : [0.074, 0.006, 0.0095]], s * x, 0.0135), f); // the end: the leg goes into it, the axle through it
    const at = [[0.05, x, 0.0078], [0.085, x - 0.001, 0.0098], [0.135, x - 0.002, 0.0148], [0.24, x - 0.0045, 0.0145], [0.36, xt + 0.001, 0.0136], [lo - 0.01, xt, 0.013], [hi - 0.004, xt, 0.0112]];
    L.add(loft(at.map(([a, X0, h]) => { const [px, y, z] = P(s * X0, a, mid(a)); return [y, px, z, h, deep(a) * 1.02, 1]; }), { axis: 'y', seg: 12, sub: 3 }), f);
    // the links, and the spindles they turn on: the rear one in the head, the front one in the girder
    for (const [h, back] of [[lo, 0.0035], [hi, 0.01]]) { const rear = [h, back], eye = [h - 0.017, mid(h - 0.017)], yz = ([a, b]) => P(0, a, b).slice(1);
      give(R, 'S', (K) => K.add(forged(P, [[...rear, 0.0125], [...eye, 0.0122]], s * xl, 0.0065), metal), { kind: 'swing', pin: yz(rear), eye: yz(eye), to: (c) => yz([eye[0] + c, eye[1]]) });
      nut(S, P(s * (xl + 0.0032), ...rear), s, 0.0125, 0.008); nut(L, P(s * (xl + 0.0032), ...eye), s, 0.0122, 0.008); L.add(turn([[0.0001, -0.0135], [top, -0.0135], [top, xl - xt - 0.004], [0.0001, xl - xt - 0.004]], 12).rotateY(s > 0 ? 0 : Math.PI).translate(...P(s * xt, ...eye)), metal); }
  }
  const b0 = mid(lo - 0.017), b1 = mid(hi - 0.017);
  headStem(S, P, lo, hi + 0.0125, M); for (const [h, back] of [[lo, 0.0035], [hi, 0.01]]) S.add(rod(P(-xl, h, back), P(xl, h, back), 0.0078, 9), M.steel);
  L.add(rod(P(-xt, lo - 0.017, b0), P(xt, lo - 0.017, b0), 0.009, 9), M.steel); const xs = 0.0275;
  // the two forgings on the steering head; the upper one reaches forward over the spring
  S.add(forged(P, [[lo, 0.0035, 0.013], [lo, -0.03, 0.0135]], 0, 0.104), metal); S.add(forged(P, [[hi, 0.01, 0.0135], [hi, -0.03, 0.0125]], 0, 0.104), metal); S.add(forged(P, [[hi + 0.002, 0, 0.0115], [hi + 0.004, b1 + 0.018, 0.0085]], 0, 0.1), metal);
  for (const s of [1, -1]) { // the seat rides on the girder's own spindle
    L.add(turn([[0.0001, 0.014], [0.0205, 0.014], [0.0205, 0.009], [0.012, 0.004], [0.012, -0.011], [0.0001, -0.011]], 16, 'y').rotateX(tilt).translate(...P(s * xs, lo - 0.017, b0)), metal);
    forkSpring(R, P, s * xs, [b0 + 0.0013, b1], lo + 0.004, hi - 0.013, 0.0172, 13, 0.0038, spring, { belly: 0.5, rodF: M.steel });
    nut(S, P(s * xs, hi + 0.0125, b1), [0, Math.cos(G.rake), -Math.sin(G.rake)], 0.0095, 0.008); // the spring is set up from above
  }
  forkAxle(L, M, P, x + 0.0068); return P;
}

// A girder made to be looked at. Two whole tubes a side: the front one dead straight from the axle to the top link, the one behind
// it drawn like a bow, both let into a forged foot and closed again at the top. Drilled webs in the corners, turned spindles
// between, brass where a turner had some left. It works as the plain one does; here the links stand inside the tubes.
function harp(R, M, G, { x = 0.082, xt = 0.0765, lo = 0.437, hi = 0.672, f, spring, metal }) {
  const { S, L } = R, P = onFork(G), r = 0.0135, q = 0.0115, xl = 0.0495, X0 = (a) => x + ((xt - x) * a) / hi, cf = (a) => 0.0225 + 0.0634 * a, tilt = 0.0634 - G.rake, yz = (a, b) => P(0, a, b).slice(1);
  const bow = new THREE.SplineCurve([[0.09, -0.0125], [0.15, -0.0215], [0.24, -0.027], [0.34, -0.0225], [0.44, -0.005], [0.54, 0.0185], [0.62, 0.0415], [0.655, 0.0525]].map((p) => new THREE.Vector2(...p))).getPoints(56), cr = (a) => { let i = 1; while (i < 56 && bow[i].x < a) i++; const o = bow[i - 1], n = bow[i]; return o.y + ((n.y - o.y) * (a - o.x)) / (n.x - o.x); };
  const lathe = (p, d, prof, m, seg) => spun(L, p, d, prof, m, seg), ring = (R0, h, w) => [[R0 - 0.0005, -h], [R0 + w, -h], [R0 + w * 1.15, 0], [R0 + w, h], [R0 - 0.0005, h]], run = (n, a, b) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  const foot = hull2([[0, 0, 0.0235], [0.004, cf(0.004) + r - 0.0125, 0.0125], [0.1, cf(0.1) + r - 0.0118, 0.0118], [0.098, cr(0.098) - 0.0015, 0.0125], [0.062, -0.02, 0.0095]].flatMap(([a, b, w]) => round2(a, b, w, 18))), drop = Array.from({ length: 22 }, (_, i) => { const t = (i / 22) * 6.28319, w = Math.sin(t / 2) ** 1.5; return [0.0555 - Math.cos(t) * 0.0225, 0.0068 + Math.sin(t) * 0.0135 * w - Math.cos(t) * 0.002]; });
  const arc = (a, dip, n = 9) => run(n, 1, 0).map((t) => [a + dip * Math.sin(t * Math.PI), cr(a) + 0.004 + (cf(a) - cr(a) - 0.009) * t]);
  const low = [...run(4, 0.09, 0.2).map((a) => [a, cf(a) - 0.005]), ...arc(0.2, -0.026).slice(1, -1), ...run(4, 0.2, 0.09).map((a) => [a, cr(a) + 0.004])], high = [...run(4, 0.6, 0.462).map((a) => [a, cr(a) + 0.004]), ...arc(0.462, 0.024).reverse().slice(1, -1), ...run(4, 0.462, 0.6).map((a) => [a, cf(a) - 0.005])], mid = (a) => (cf(a) - r + cr(a) + q) / 2;
  for (const s of [1, -1]) {
    const at = (a, b) => P(s * X0(a), a, b), dir = V(...at(hi, cf(hi))).sub(V(...at(0, cf(0)))).normalize(), dr = (a) => V(...at(a + 0.01, cr(a + 0.01))).sub(V(...at(a - 0.01, cr(a - 0.01)))).normalize();
    L.add(pierced(P, foot, [drop], s * x, 0.0165), f); L.add(tube([...drop, drop[0]].map(([a, b]) => P(s * (x + 0.0079), a, b)), 0.0013, 30, 5), BRASS);
    L.add(rod(at(0.092, cf(0.092)), at(hi + 0.002, cf(hi + 0.002)), r, 16), f); L.add(tube(bow.filter((_, i) => i % 4 === 0).map((p) => at(p.x, p.y)), q, 32, 10), f);
    for (const [w, c, d] of [[r, cf, dir], [q, cr, dr(0.096)]]) lathe(at(0.092, c(0.092)), d, [[w * 0.3, -0.0225], [w * 0.52, -0.018], [w * 0.8, -0.01], [w * 0.97, -0.003], [w, 0.001]], f, 12); // drawn to a point where they are let into the foot
    for (const [w, holes] of [[low, [[0.121, 0.0055], [0.1465, 0.0075]]], [high, [[0.502, 0.0062], [0.5255, 0.0046], [0.5455, 0.0032]]]]) { L.add(pierced(P, w, holes.map(([a, h]) => round2(a, mid(a), h, 14)), (a) => s * X0(a), 0.006), metal); for (const [a, h] of holes) L.add(turn([[h - 0.0006, -0.0036], [h + 0.0016, -0.0036], [h + 0.0016, 0.0036], [h - 0.0006, 0.0036]], 11).translate(...at(a, mid(a))), BRASS); }
    // sockets, bands, spindles
    lathe(at(0.107, cf(0.107)), dir, ring(r, 0.007, 0.0011), BRASS, 16); lathe(at(0.107, cr(0.107)), dr(0.107), [[q, -0.009], [q + 0.0032, -0.009], [q + 0.0032, -0.004], [q + 0.0012, -0.0025], [q + 0.0012, 0.0015], [q + 0.0024, 0.0035], [q + 0.0012, 0.0058], [q - 0.0004, 0.0062]], BRASS); lathe(at(0.213, cf(0.213)), dir, ring(r, 0.0028, 0.0008), BRASS, 16); lathe(at(0.449, cr(0.449)), dr(0.449), ring(q, 0.0028, 0.0014), BRASS, 12);
    for (const a of [0.262, 0.331, 0.4]) { const l = (cf(a) - r - cr(a) - q) / 2 + 0.0012, o = V(0, ...yz(0, 1)).sub(V(0, ...yz(0, 0))), H = [[0.0056, l], [0.0056, l - 0.0035], [0.0031, l - 0.0055], [0.0029, 0.0098], [0.0052, 0.0088], [0.0052, 0.0072], [0.0043, 0.0064], [0.0072, 0.0035], [0.0078, 0]]; lathe(at(a, (cf(a) - r + cr(a) + q) / 2), o, [...H.map(([w, h]) => [w, -h]), ...H.slice(0, -1).reverse()], BRASS, 8); }
    // the top: both tubes in one forging, and a turned finial
    L.add(forged(P, [[hi - 0.0125, cf(hi) - 0.0065, 0.0125], [0.607, cf(0.607) - 0.006, 0.0125], [0.6, cr(0.6) + 0.001, 0.0122], [hi - 0.022, cr(0.65) - 0.001, 0.0122]], s * X0(0.64), 0.0205), f); lathe(at(0.592, cr(0.592)), dr(0.592), ring(q, 0.004, 0.0026), BRASS);
    lathe(at(hi, cf(hi)), dir, [[r + 0.0012, 0.0005], [r + 0.0012, 0.0055], [0.0095, 0.0075], [0.0068, 0.0105], [0.0068, 0.0125], [0.0108, 0.0165], [0.0118, 0.0205], [0.0098, 0.0258], [0.0052, 0.0298], [0.0001, 0.034]], RUBBED, 12);
    // links and the pins they turn on: the rear one goes through the head, the front one through the tube
    for (const [h, bk] of [[lo, 0.0035], [hi, 0.01]]) { const rear = [h, bk], eye = [h - 0.017, cf(h - 0.017)], xo = X0(eye[0]);
      give(R, 'S', (K) => K.add(forged(P, [[...rear, 0.0125], [...eye, 0.0125]], s * xl, 0.0065), metal), { kind: 'swing', pin: yz(...rear), eye: yz(...eye), to: (c) => yz(eye[0] + c, eye[1]) }); nut(S, P(s * (xl + 0.0032), ...rear), s, 0.0115, 0.0055);
      L.add(turn([[0.0001, xl - 0.0055], [0.009, xl - 0.0055], [0.009, xl - 0.0033], [0.0062, xl - 0.0033], [0.0062, xl + 0.0036], [0.0125, xl + 0.0036], [0.0125, xo - 0.008], [0.0001, xo - 0.008]], 12).rotateY(s > 0 ? 0 : Math.PI).translate(0, ...yz(...eye)), M.steel); L.add(turn([[0.0118, xo + 0.006], [0.0118, xo + r + 0.0012], [0.0135, xo + r + 0.0015], [0.0135, xo + r + 0.0035], [0.0092, xo + r + 0.0042], [0.0092, xo + r + 0.0085], [0.0068, xo + r + 0.0125], [0.0001, xo + r + 0.0142]], 12).rotateY(s > 0 ? 0 : Math.PI).translate(0, ...yz(...eye)), RUBBED); }
  }
  const b0 = cf(lo - 0.017), b1 = cf(hi - 0.017);
  headStem(S, P, lo, hi + 0.0125, M); for (const [h, bk] of [[lo, 0.0035], [hi, 0.01]]) { S.add(rod(P(-xl, h, bk), P(xl, h, bk), 0.0078, 9), M.steel); S.add(forged(P, [[h, bk, 0.0133], [h, -0.03, 0.013]], 0, 0.087), metal); }
  S.add(forged(P, [[hi + 0.002, 0, 0.0115], [hi + 0.004, b1 + 0.024, 0.0085]], 0, 0.062), metal); L.add(rod(P(-xt, lo - 0.017, b0), P(xt, lo - 0.017, b0), 0.009, 10), M.steel);
  L.add(turn([[0.0001, 0.014], [0.034, 0.014], [0.0352, 0.0115], [0.034, 0.009], [0.016, 0.004], [0.016, -0.012], [0.0001, -0.012]], 18, 'y').rotateX(tilt).translate(...P(0, lo - 0.017, b0)), BRASS); // the seat rides on the girder's own spindle
  forkSpring(R, P, 0, [b0 + 0.0013, b1], lo + 0.004, hi - 0.013, 0.0262, 11, 0.0056, spring, { belly: 0.5, rodF: M.steel }); nut(S, P(0, hi + 0.0125, b1), [0, Math.cos(G.rake), -Math.sin(G.rake)], 0.013, 0.008, BRASS);
  forkAxle(L, M, P, x + 0.0083); return Object.assign(P, { x: X0, front: cf, back: cr });
}

// ---- cables and what they pull --------------------------------------------------------
// an outer sheath through these points with a threaded adjuster at the start and a ferrule at the end. kind: see give.js; w(t): its weight along the way
function bowden(R, key, M, pts, { r = 0.0042, kind = null, w = null, seg = 24, ends = [1, 1] } = {}) {
  const put = (build, at) => (kind ? give(R, key, build, { kind }, at) : build(R[key])), c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)));
  put((K) => K.add(tube(pts, r, seg, 5), M.rubber), (v) => { const t = Math.floor(v / 6) / seg; return w(t, c.getPointAt(t)); });
  for (const t of [0, 1]) if (ends[t]) { const q = new THREE.Quaternion().setFromUnitVectors(UP, c.getTangentAt(t).multiplyScalar(t ? 1 : -1)), p = c.getPointAt(t);
    put((K) => { K.add(turn(t ? [[r, -0.017], [r * 1.5, -0.016], [r * 1.5, 0.001], [0.0001, 0.0015]] : [[r, -0.024], [r * 1.45, -0.023], [r * 1.45, -0.012], [r * 2, -0.0115], [r * 2, -0.005], [r * 1.25, -0.0045], [r * 1.25, 0.006], [0.0001, 0.0065]], 7, 'y').applyQuaternion(q).translate(p.x, p.y, p.z), t ? X.bolt : M_BRASS); }, () => w(t, p)); }
}
const wireTo = (K, a, b) => K.add(rod(a, b, 0.0014, 5), fin(0x8a877f, 0.4, 0.9, 0.4));
// a strap round a tube at a and a cable at b; u: which way the tube runs
function clip(K, a, b, r, u, f = X.bolt) {
  const x = V(...b).sub(V(...a)), l = x.length(), y = V(...u); x.normalize(); y.addScaledVector(x, -y.dot(x)).normalize();
  K.add(loft([[-0.0045, 0, 0, l / 2 + r, r * 1.1, 0.9], [0.0045, 0, 0, l / 2 + r, r * 1.1, 0.9]], { axis: 'y', seg: 14, sub: 1 }).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)).setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)), f);
}
// a hand lever on the side s. a, b: the grip's ends, inner and outer; n: [x, y, z] from the bar to where the blade lies. -> where the cable starts, and which way it goes
function handLever(K, M, s, a, b, n, { reach = 0.054 } = {}) {
  const A = V(...a), e = V(...b).sub(A), len = e.length(), N = V(...n); e.normalize(); N.addScaledVector(e, -N.dot(e)).normalize(); const at = (t, h, k = 0) => { const p = A.clone().addScaledVector(e, t).addScaledVector(N, h); return [p.x * s, p.y + k, p.z]; }, m = (v) => V(v.x * s, v.y, v.z), q = new THREE.Quaternion().setFromUnitVectors(UP, m(e));
  K.add(turn([[0.0125, -0.011], [0.0205, -0.011], [0.0215, -0.007], [0.0215, 0.007], [0.0205, 0.011], [0.0125, 0.011]], 14, 'y').applyQuaternion(q).translate(...at(-0.03, 0)), M.cast); K.add(rod(at(-0.03, 0.012), at(-0.022, 0.036), 0.0085, 8), M.cast); K.add(turn([[0.0001, -0.008], [0.0095, -0.008], [0.0095, 0.008], [0.0001, 0.008]], 10, 'y').applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, m(V().crossVectors(e, N)).normalize())).translate(...at(-0.02, 0.038)), X.bolt);
  K.add(tube([at(-0.02, 0.038), at(0.02, reach), at(len * 0.55, reach + 0.004), at(len - 0.004, reach - 0.006)], (t) => (t > 0.99 ? 0.0005 : t > 0.87 ? 0.0068 : 0.0064 - 0.0018 * t), 12, 6), M.steel); return [at(-0.046, 0.034), [-e.x * s, -e.y, -e.z]];
}
// a lever hinged at the end of the bar, as racers had them; its cable runs inside the bar. a, b: the grip's ends; n: from the grip to the blade
function barEnd(K, M, s, a, b, n) {
  const A = V(...a), B = V(...b), e = B.clone().sub(A).normalize(), N = V(...n).addScaledVector(e, -V(...n).dot(e)).normalize(), at = (o, t, h) => { const p = o.clone().addScaledVector(e, t).addScaledVector(N, h); return [p.x * s, p.y, p.z]; }, len = A.distanceTo(B);
  K.add(rod(at(B, -0.004, 0), at(B, 0.018, 0), 0.0148, 12), M.cast); K.add(rod(at(B, 0.011, 0), at(B, 0.013, 0.022), 0.0075, 8), M.cast); K.add(tube([at(B, 0.013, 0.02), at(B, -0.012, 0.035), at(B, -len * 0.55, 0.041), at(A, -0.018, 0.034)], (t) => (t > 0.99 ? 0.0005 : t > 0.87 ? 0.0066 : 0.0062 - 0.0016 * t), 12, 6), M.steel);
  const w = V().crossVectors(e, N).multiplyScalar(0.0115), p = V(...at(B, 0.013, 0.021)); w.x *= s; K.add(rod(p.clone().add(w).toArray(), p.clone().sub(w).toArray(), 0.0048, 7), X.bolt);
}
// a flat belt pulled tight round two pulleys. front, back: [y, z, radius]
function belt(K, x, [y0, z0, r0], [y1, z1, r1], w, t, f) {
  const dy = y0 - y1, dz = z0 - z1, D = Math.hypot(dy, dz), th = Math.atan2(dy, dz), al = Math.asin((r1 - r0) / D), up = th + Math.PI / 2 - al, dn = th - Math.PI / 2 + al, C = [];
  const arc = (y, z, r, a, b, n) => { for (let i = 0; i <= n; i++) { const q = a + ((b - a) * i) / n; C.push([y, z, r, Math.sin(q), Math.cos(q)]); } }; arc(y1, z1, r1, dn + 6.2832, up, 26); arc(y0, z0, r0, up, dn, 18); C.push(C[0]);
  const pos = [], idx = [], put = (X0, [y, z, r, s, c], h) => pos.push(X0, y + s * (r + h), z + c * (r + h)); // four faces, each with corners of its own, so its edges stay sharp
  for (const [p, q] of [[[-1, 1], [1, 1]], [[1, 0], [-1, 0]], [[1, 1], [1, 0]], [[-1, 0], [-1, 1]]]) { const o = pos.length / 3; for (const c of C) { put(x + (p[0] * w) / 2, c, p[1] * t); put(x + (q[0] * w) / 2, c, q[1] * t); } for (let i = 0; i + 1 < C.length; i++) idx.push(o + i * 2, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); K.add(g, f);
}
// a lever on a pin that a cable pulls: a clutch arm. All in one plane, x; pin, end, stop: [y, z]; foot: where the cable's stop is bolted
function pullArm(K, M, x, pin, end, stop, foot) {
  const I = (X0, a, b) => [X0, a, b]; K.add(forged(I, [[...pin, 0.0105], [...end, 0.0065]], x, 0.0055), M.steel); K.add(rod([x - 0.012, ...pin], [x + 0.008, ...pin], 0.0062, 8), M.steel); nut(K, [x + 0.003, ...pin], 1, 0.0095, 0.006); nut(K, [x - 0.003, ...pin], -1, 0.0095, 0.006);
  K.add(rod([x - 0.005, ...end], [x + 0.005, ...end], 0.0042, 7), M_BRASS); K.add(rbox(0.013, 0.012, 0.013, 0.003, x, ...stop), M.cast); K.add(rod([x, ...stop], foot, 0.005, 7), M.steel); wireTo(K, [x, ...stop], [x, ...end]);
}
// a caliper worked by a cable, bolted to the end of the fork. x, R: where the disc runs, and its radius; xl: the inner face of the fork end. -> where the cable has to end
function cableCaliper(L, M, P, x, R, xl, f) {
  const c = [0.045, -0.79 * R], T = P(0, -c[1], c[0]), o = P(0, 0, 0), rx = Math.atan2(T[2] - o[2], T[1] - o[1]); L.add(rbox(0.05, 0.068, 0.046, 0.011, ...P(x, ...c), rx), f); L.add(rbox(0.012, 0.074, 0.03, 0.003, ...P(x, ...c), rx), M.dark);
  L.add(forged(P, [[0.07, -0.0145, 0.012], [0.02, -0.008, 0.012], [c[0] + 0.02, c[1], 0.012], [c[0] - 0.018, c[1], 0.012]], xl - 0.0025, 0.006), M.cast); for (const q of [[c[0] + 0.02, c[1]], [c[0] - 0.018, c[1]]]) nut(L, P(xl, ...q), 1, 0.0075, 0.005); nut(L, P(xl - 0.0055, 0.07, -0.0145), -1, 0.0085, 0.006);
  const xa = xl + 0.0105, end = [c[0] + 0.034, c[1] - 0.026], stop = [c[0] + 0.092, c[1] + 0.03]; L.add(rod(P(xl - 0.004, ...c), P(xa + 0.004, ...c), 0.0105, 12), M.steel); L.add(forged(P, [[...c, 0.0115], [...end, 0.0062]], xa, 0.0055), M.steel); nut(L, P(xa + 0.0025, ...c), 1, 0.0088, 0.006); L.add(rod(P(xa - 0.005, ...end), P(xa + 0.005, ...end), 0.0042, 7), M_BRASS);
  L.add(forged(P, [[0.06, -0.022, 0.0085], [...stop, 0.0085]], xl + 0.002, 0.005), M.cast); L.add(rod(P(xl, ...stop), P(xa + 0.004, ...stop), 0.0072, 9), M.cast); wireTo(L, P(xa, ...stop), P(xa, ...end)); return [xa, stop[0] + 0.012, stop[1] + 0.0065];
}
// a pipe straight out of a port: a flange on two studs, steel that has been blue at the head ever since, and nothing in it. -> its points
const HEAT = [[0, 0x574a3e], [0.05, 0x56504f], [0.1, 0x3f4552], [0.15, 0x4d434b], [0.21, 0x6a5236], [0.32, 0x54473c], [0.6, 0x453a32]];
function straightPipe(K, M, pts, r, seg = 44) {
  const o = pts[0], hue = (x, y, z) => { const d = Math.hypot(x - o[0], y - o[1], z - o[2]); let i = 0; while (i < HEAT.length - 2 && d > HEAT[i + 1][0]) i++; return mix(HEAT[i][1], HEAT[i + 1][1], clamp((d - HEAT[i][0]) / (HEAT[i + 1][0] - HEAT[i][0]), 0, 1)); };
  const steel = { ...fin(0x57483c, 0.42, 0.85, 0.42), c: hue }; K.add(tube(pts.slice(0, -1), r, seg, 10), steel); K.add(rod(pts[pts.length - 2], pts[pts.length - 1], r, 10), steel); const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), d = c.getTangentAt(0.012), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d), p = c.getPointAt(0.03), n = pts.length;
  K.add(loft([[-0.004, 0, 0, r * 1.95, r * 1.2, 0.85], [0.004, 0, 0, r * 1.95, r * 1.2, 0.85]], { seg: 18, sub: 1 }).applyQuaternion(q).translate(p.x, p.y, p.z), M.steel); for (const s of [1, -1]) nut(K, V(s * r * 1.52, 0, 0.004).applyQuaternion(q).add(p).toArray(), d.toArray(), 0.0068, 0.006);
  openEnd(K, M, pts[n - 1], V(...pts[n - 1]).sub(V(...pts[n - 2])).toArray(), r);
}
// a strap round a pipe and the bar that holds it
const hanger = (K, p, r, to) => { K.add(turn([[r, -0.008], [r + 0.0028, -0.008], [r + 0.0028, 0.008], [r, 0.008]], 11, 'z').translate(...p), X.bolt); const d = V(...to).sub(V(...p)).normalize(); K.add(rod([p[0] + d.x * r, p[1] + d.y * r, p[2] + d.z * r], to, 0.0055, 7), X.rusty); nut(K, [p[0] + d.x * (r + 0.006), p[1] + d.y * (r + 0.006), p[2] + d.z * (r + 0.006)], d.toArray(), 0.0085, 0.006); };
// a lamp out in front on two flat arms a side, bolted to the fork's own legs, so it goes up and down with them. x, a0, a1, b: where on the leg
const lampArms = (L, M, P, x, [a0, a1], bs, [y, z], r, f) => { for (const s of [1, -1]) { const e = [s * (r + 0.005), y, z]; for (const [a, b] of [[a0, [bs].flat()[0]], [a1, [bs].flat().at(-1)]]) { const p = P(s * x, a, b); L.add(rod([p[0] + s * 0.008, p[1], p[2]], e, 0.0046, 7), f); clip(L, P(s * x, a, b - 0.004), p, 0.0118, P.up, M.cast); } L.add(rod([s * (r - 0.008), y, z], [s * (r + 0.012), y, z], 0.0052, 8), M.steel); nut(L, [s * (r + 0.0095), y, z], s, 0.0095, 0.007); } };
// leather on two coils; nose toward +z
function saddle(K, M, y, z, { w = 0.13, len = 0.32, f = X.leather, drop = 0.11, base = X.rusty, t = 0.014, sx = w * 0.6, R = 0.023, foot = [0.03, y - drop, z - len * 0.1] }) { // sx: the springs, off the middle; foot: what they stand on
  const half = (v) => (0.03 + (w - 0.03) * sm((v - 0.12) * 1.5)) * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.max(0, (v - 0.74) / 0.262), 2))) * Math.min(1, 0.45 + v * 7);
  K.add(thick(sheet((u, v) => { const s = u * 2 - 1; return [s * half(v), y + 0.034 * sm((v - 0.55) * 2.4) - 0.022 * (1 - v) ** 4 - Math.pow(Math.abs(s), 2.4) * (0.02 + 0.05 * (1 - v * 0.6)) - 0.012 * Math.sin(v * 3.1) * (1 - s * s), z + len * (0.55 - v)]; }, 18, 22), t), f);
  for (const s of [1, -1]) { coil(K, [s * sx, y - drop, z - len * 0.3], [s * sx, y - 0.022, z - len * 0.3], R, 5, 0.0055, base); K.add(rod([s * sx, y - drop, z - len * 0.3], [s * foot[0], foot[1], foot[2]], 0.009, 6), base); }
  K.add(rod([0, y - 0.03, z + len * 0.45], [0, y - drop, z + len * 0.4], 0.011, 8), base);
}
const grips = (S, M, a, b, r = 0.0165, f = X.leather) => { for (const s of [1, -1]) { const p = (q) => [q[0] * s, q[1], q[2]]; S.add(tube([p(a), p(a.map((v, i) => (v + b[i]) / 2)), p(b)], (t) => r + 0.0028 * ((t * 10) % 1), 40, 9), f); const e = V(...b).sub(V(...a)).normalize(), c = V(...b).addScaledVector(e, -0.13); S.add(tube([p([c.x, c.y - 0.004, c.z + 0.012]), p([c.x + e.x * 0.05, c.y - 0.004, c.z + 0.045]), p([b[0] - 0.005, b[1] - 0.004, b[2] + 0.05])], 0.0055, 8, 6), M.steel); } };
const chain = (A, M, { x = -0.095, py, pz, ay, az, R = 0.1, q = 0.038, sag }) => chainRun(A, M, { x, front: [py, pz, q], back: [ay, az, R], sag });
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
// brass that has been left alone, and brass that hands go to
const BRASS = { ...fin(0x94703a, 0.36, 0.92, 0.22), c: (x, y, z) => mix(0xa07a3c, 0x4e3c22, clamp(noise3(x * 44 + 7, y * 44, z * 44) * 2.3 - 0.72, 0, 0.85)) }, RUBBED = fin(0xa98a54, 0.25, 0.95, 0.08);

// ---- rat rod: four dead bikes, one live one -------------------------------------
// What the motor stands on: two tubes across the lower rails with a foot of the crankcase on each, a plate a side
// from the sump down to the rail, and two more from the front of the crankcase to a tube between the down tubes
function ratMounts(K, M) {
  const I = (x, a, b) => [x, a, b], rail = new THREE.CatmullRomCurve3(RAT_RAIL.map((p) => V(...p))), pts = rail.getPoints(240), at = (z) => pts.reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a));
  const bead = (x, y, z) => K.add(turn([[0.0125, -0.006], [0.0185, -0.002], [0.0185, 0.003], [0.0125, 0.008]], 10).translate(x, y, z), X.weld);
  for (const z of [0.125, -0.2]) {
    const p = at(z), y = p.y; K.add(rod([-p.x, y, z], [p.x, y, z], 0.0125, 10), X.rusty); for (const s of [1, -1]) bead(s * (p.x - 0.0165), y, z);
    for (const x of [0.046, -0.046]) { const top = z > 0 ? 0.312 : 0.348; K.add(forged(I, [[y, z, 0.0225], [top, z + 0.02, 0.02], [top, z - 0.02, 0.02]], x, 0.026, 9), M.cast); K.add(rod([x - 0.0165, y, z], [x + 0.0165, y, z], 0.0185, 12), X.bolt); nut(K, [x, y - 0.0205, z], [0, -1, 0], 0.0115, 0.008); }
  }
  for (const s of [1, -1]) {
    const x = s * 0.0795, a = at(0.055), b = at(-0.075); K.add(forged(I, [[0.314, 0.1, 0.0145], [0.314, -0.115, 0.0145], [a.y + 0.004, a.z, 0.013], [b.y + 0.004, b.z, 0.013]], x, 0.009, 8), X.plate); for (const z of [0.1, -0.115]) nut(K, [s * 0.084, 0.314, z], s, 0.0125, 0.009); nut(K, [s * 0.084, 0.314, -0.0075], s, 0.0105, 0.008);
    K.add(tube([[s * 0.0875, a.y + 0.0135, a.z], [s * 0.0885, (a.y + b.y) / 2 + 0.0135, (a.z + b.z) / 2], [s * 0.0895, b.y + 0.0135, b.z]], 0.0038, 8, 5), X.weld);
  }
  const f = pts.filter((p) => p.z > 0.27).reduce((a, b) => (Math.abs(b.y - 0.405) < Math.abs(a.y - 0.405) ? b : a)); K.add(rod([-f.x, f.y, f.z], [f.x, f.y, f.z], 0.0125, 10), X.rusty);
  for (const s of [1, -1]) { bead(s * (f.x - 0.0165), f.y, f.z); K.add(forged(I, [[0.452, 0.142, 0.017], [0.368, 0.146, 0.017], [f.y, f.z, 0.0215]], s * 0.043, 0.0085, 9), X.plate); K.add(rod([s * 0.0335, f.y, f.z], [s * 0.0525, f.y, f.z], 0.0165, 12), X.bolt); }
  for (const [y, z] of [[0.452, 0.142], [0.368, 0.146]]) { K.add(rod([-0.05, y, z], [0.05, y, z], 0.0075, 8), M.steel); for (const s of [1, -1]) nut(K, [s * 0.0475, y, z], s, 0.0115, 0.008); }
}
const RAT_RAIL = [[0.012, 0.88, 0.61], [0.05, 0.66, 0.5], [0.095, 0.28, 0.3], [0.1, 0.235, 0], [0.11, 0.27, -0.36], [0.125, 0.335, -0.7]]; // the lower tube of a side, from the head to the back axle
function buildRat(R, grp, mat, M, number) {
  const { K, S, L, A: W, bare } = R, G = CUSTOMS.rat.rig, r = rng(number), P = M.paint, odd = oddPaint(r), d = (y) => G.wf - (y - G.rf) * Math.tan(G.rake);
  // a chopper: the neck cut and stood up, the fork half as long again as it left the factory
  const F = springer(R, M, G, { f: X.rusty });
  { const [, y, z] = F(0, 0, 0), I = -0.0775; // a drum out of a farm trailer on the right of the front hub
    L.add(turn([[0.02, -0.034], [0.064, -0.034], [0.069, -0.037], [0.069, -0.041], [0.065, -0.043], [0.065, -0.046], [0.069, -0.048], [0.069, -0.052], [0.065, -0.054], [0.065, -0.06], [0.02, -0.06]], 28).translate(0, y, z), X.rusty); L.add(turn([[0.0001, -0.0612], [0.0695, -0.0612], [0.0715, -0.0635], [0.067, -0.0675], [0.034, -0.0715], [0.0001, -0.0715]], 28).translate(0, y, z), M.steel);
    L.add(rod(F(-0.064, -0.01, 0.049), F(-0.084, -0.01, 0.049), 0.0068, 9), M.steel); L.add(forged(F, [[-0.01, 0.049, 0.0105], [0.058, 0.066, 0.0065]], I, 0.0055), M.steel); nut(L, F(-0.0802, -0.01, 0.049), -1, 0.009, 0.006); L.add(rod(F(I - 0.005, 0.058, 0.066), F(I + 0.005, 0.058, 0.066), 0.0042, 7), M_BRASS);
    L.add(forged(F, [[0.03, 0.034, 0.012], [0.132, 0.05, 0.0085]], -0.0735, 0.005), X.plate); L.add(rod(F(-0.071, 0.132, 0.05), F(-0.082, 0.132, 0.05), 0.0072, 9), M.cast); wireTo(L, F(I, 0.132, 0.05), F(I, 0.058, 0.066)); }
  K.add(tube([[0, 1.0, d(1.0) - 0.035], [0, 0.955, 0.33], [0, 0.79, -0.08], [0, 0.65, -0.27]], 0.021, 18, 10), X.rusty); K.add(turn([[0.026, -0.1], [0.03, -0.095], [0.03, 0.09], [0.026, 0.095]], 14, 'y').rotateX(-G.rake).translate(0, 0.94, d(0.94) - 0.035), X.rusty);
  both(K, [[0.012, 0.88, d(0.88) - 0.045], [0.05, 0.66, 0.5], [0.095, 0.28, 0.3], [0.1, 0.235, 0], [0.11, 0.27, -0.36], [0.125, G.rr, G.wr]], 0.0155, X.rusty, 34); both(K, [[0.015, 0.68, -0.23], [0.09, 0.52, -0.46], [0.125, G.rr + 0.01, G.wr]], 0.0145, X.rusty); both(K, [[0.01, 0.7, -0.2], [0.075, 0.26, -0.2]], 0.014, X.rusty, 6);
  welds(K, [[0, 0.79, -0.08], [0, 0.955, 0.33], [0.095, 0.28, 0.3], [0.11, 0.27, -0.36], [0.09, 0.52, -0.46]], 0.017);
  for (const s of [1, -1]) K.add(place(slab(0.14, 0.1, number + s, { bend: 0.002, chop: 0.5 }), s * 0.118, 0.4, -0.5, 0, s * HP, s * 0.7), X.plate);
  ratMounts(K, M); const e = vtwin(K, M, { y: 0.41, z: 0.07, f: M.cast, head: X.plate, dome: X.rusty, rods: X.bolt }); loom(K, [0.02, 0.72, 0.18], [-0.09, 0.45, 0.02], number, 4, 0.05);
  // tank: a rusted-out peanut with somebody's target practice in it
  const tank = dent(loft([[0.46, 0, 1.012, 0.042, 0.026, 0.8], [0.39, 0, 1.0, 0.09, 0.056, 0.78], [0.24, 0, 0.955, 0.108, 0.068, 0.76], [0.09, 0, 0.892, 0.08, 0.052, 0.8], [0.0, 0, 0.848, 0.036, 0.024, 0.85]], { seg: 34, sub: 6 }), number, 0.005, 11, [[0.1, 0.97, 0.27, 0.04, 0.015], [-0.09, 0.93, 0.16, 0.045, 0.016], [0.03, 1.03, 0.32, 0.035, 0.01]]), ts = new Skin([tank]);
  K.add(tank, { ...X.rusty, p: 0 }); ts.patch(K, P, [0.4, 0.965, 0.27], [-1, 0, 0], 0.22, 0.08, 0.36, { chop: 0.8, t: 0.0008, lift: 0.0016, seed: number, nu: 16, nv: 8 }).patch(K, P, [-0.4, 0.955, 0.24], [1, 0, 0], 0.19, 0.08, -0.4, { chop: 0.9, t: 0.0008, lift: 0.0016, seed: number + 3, nu: 16, nv: 8 }).patch(K, X.plate, [0.04, 1.4, 0.18], [0, -1, 0], 0.07, 0.09, 0.2, { bolt: X.bolt, seed: number });
  for (const [y, z] of [[0.985, 0.33], [0.955, 0.3], [0.955, 0.19], [0.915, 0.14], [0.925, 0.24]]) ts.patch(K, fin(0x070606, 1), [0.4, y, z], [-1, 0, 0], 0.017, 0.017, 0, { nu: 3, nv: 3, chop: 0.6, t: 0.0004, lift: 0.0034 });
  K.add(turn([[0.034, 0], [0.036, 0.014], [0.028, 0.02], [0.001, 0.02]], 12, 'y').translate(0, 1.036, 0.32), X.bolt);
  // tractor seat on valve springs, a sack for comfort
  saddle(K, M, 0.725, -0.42, { w: 0.165, len: 0.3, f: X.plate, drop: 0.13, t: 0.005, sx: 0.1255, R: 0.0185, foot: [0.1, 0.494, -0.497] }); K.add(dent(loft([[-0.32, 0, 0.73, 0.06, 0.012, 0.8], [-0.39, 0, 0.735, 0.115, 0.018, 0.75], [-0.49, 0, 0.755, 0.125, 0.02, 0.75], [-0.53, 0, 0.77, 0.09, 0.012, 0.8]], { seg: 22, sub: 4 }), 4, 0.006, 22), X.canvas);
  // rear guard bent out of a road sign
  K.add(thick(dent(cut(guard(G.rr, G.wr, 0.378, 0.1, -1.3, 0.78, 0.035), (x, y, z) => y - 0.42 + (noise3(x * 30, 2, z * 20) - 0.5) * 0.05), number, 0.005, 12), 0.004), { ...fin(0x9a7a1c, 0.6, 0.15, 0.5, 0, 1), c: (x, y, z) => ((((x * 0.9 + y + z) * 9) % 1) + 1) % 1 < 0.45 ? 0x1b1814 : 0x8a6a18 }); both(K, [[0.111, 0.612, -0.902], [0.127, 0.475, -0.8], [0.13, G.rr, G.wr]], 0.0095, X.rusty, 8, 7);
  for (const s of [1, -1]) nut(K, [s * 0.119, 0.612, -0.902], s, 0.0125, 0.007); { const t = [0, 0.612, -0.4425], q = [0, 0.592, -0.366]; K.add(rod([-0.056, q[1], q[2]], [0.056, q[1], q[2]], 0.0085, 8), X.rusty); K.add(place(rbox(0.036, 0.005, 0.1, 0.002, 0, 0, 0), 0, (t[1] + q[1]) / 2 + 0.004, (t[2] + q[2]) / 2, Math.atan2(t[1] - q[1], q[2] - t[2])), X.plate); nut(K, [0, 0.62, -0.449], [0, 0.75, 0.66], 0.0125, 0.007); K.add(rod([-0.041, 0.63, -0.296], [0.041, 0.63, -0.296], 0.0085, 8), X.rusty); for (const s of [1, -1]) K.add(turn([[0.0001, 0.004], [0.022, 0.004], [0.0245, 0.009], [0.0255, 0.008], [0.023, -0.001], [0.0001, -0.001]], 12, 'y').translate(s * 0.1255, 0.588, -0.51), X.rusty); } // the front of it hangs on a crosspiece in the frame
  // rebar sissy bar, stood on the mudguard's stays
  K.add(tube([[-0.111, 0.612, -0.902], [-0.105, 0.98, -0.99], [-0.07, 1.16, -1.034], [0, 1.27, -1.061], [0.07, 1.16, -1.034], [0.105, 0.98, -0.99], [0.111, 0.612, -0.902]], (t) => 0.0085 + 0.001 * Math.sin(t * 420), 100, 6), X.rusty); for (const [y, z] of [[0.86, -0.961], [1.0, -0.995]]) K.add(rod([-0.104, y, z], [0.104, y, z], 0.006, 6), X.rusty); K.add(rod([0, 0.86, -0.961], [0, 1.26, -1.058], 0.006, 6), X.rusty);
  K.add(dent(loft([[0.83, 0, -0.931, 0.075, 0.018, 0.7], [0.88, 0, -0.937, 0.095, 0.03, 0.7], [0.99, 0, -0.964, 0.09, 0.028, 0.7], [1.03, 0, -0.981, 0.06, 0.014, 0.75]], { axis: 'y', seg: 22, sub: 4 }), 6, 0.004, 18), X.leather); // back pad
  if (!bare) bedroll(K, 0, 0.757, -0.866, 0.32, 0.058, number); jerry(K, [0.195, 0.55, -0.44, 0.12, 0, 0], number % 2 ? odd : fin(0x565b42, 0.7, 0.05, 0.45, 0, 1), 0.085, 0.24, 0.17); ammoBox(K, [-0.215, 0.6, -0.5, 0.1, 0, 0], X.rusty); K.add(rod([0.09, 0.48, -0.44], [0.2, 0.42, -0.44], 0.008, 6), X.rusty); K.add(rod([-0.09, 0.52, -0.5], [-0.23, 0.505, -0.5], 0.008, 6), X.rusty);
  // open pipes, wrapped where the leg is, sawn off by eye
  for (const [p0, dy, dz, x] of [[e.front, 0, 0, 0.175], [e.rear, 0.1, -0.02, 0.165]]) {
    const pts = p0 === e.front ? [p0, [-0.1, p0[1] - 0.02, p0[2] + 0.06], [-x, 0.42, 0.2], [-x, 0.34, 0.02], [-x - 0.01, 0.36, -0.36]] : [p0, [-0.1, p0[1] - 0.03, p0[2] - 0.07], [-x, 0.5, -0.16], [-x - 0.008, 0.455, -0.36]];
    wrapped(K, pts, 0.0225, 24, 80); const a = pts[pts.length - 1], b = [a[0] - 0.012, a[1] + 0.12 + dy * 0.2, a[2] - 0.34 + dz]; K.add(tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.02, (a[2] + b[2]) / 2], b], 0.0265, 14, 12), X.rusty); clampOn(K, [a, b], 0.0265, 0.1); openEnd(K, M, b, [-0.02, 0.4, -1], 0.0265);
  }
  chain(W, M, { py: 0.4, pz: -0.14, ay: G.rr, az: G.wr }); // and a saw blade where the chain guard was
  { const R0 = 0.115, c = [0.148, 0.402, -0.09]; K.add(turn([[0.02, 0], [R0, 0], [R0, 0.004], [0.02, 0.004]], 40).translate(...c), X.bolt); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; K.add(place(rbox(0.004, 0.022, 0.016, 0.0015, 0, R0 + 0.006, 0, 0.5), c[0] + 0.002, c[1], c[2], a), X.bolt); } K.add(turn([[0.026, 0], [0.026, 0.014], [0.001, 0.016]], 10).translate(...c), X.rusty); }
  lampCan(L, M, 0, 0.885, 0.85, 0.078, true, true, 0.85); lampArms(L, M, F, 0.0675, [0.545, 0.596], 0.046, [0.885, 0.835], 0.076, X.rusty); lampCan(L, M, 0.15, 0.865, 0.83, 0.042, false, false, 0.9); L.add(rod([0.085, 0.885, 0.835], [0.15, 0.885, 0.8], 0.007, 7), X.rusty); // both hang well ahead of the springs
  const gr = [[0.324, 1.177, 0.2475], [0.436, 1.166, 0.211]]; { const H = [[0.055, 1.083, 0.487], [0.125, 1.096, 0.478], [0.187, 1.146, 0.442], [0.222, 1.203, 0.378], [0.254, 1.215, 0.312], [0.29, 1.191, 0.265], ...gr]; // ape hangers: water pipe, bent round a lamp post
    S.add(tube([...H.map(([x, y, z]) => [-x, y, z]).reverse(), ...H], 0.0125, 90, 9), X.rusty); S.add(rod([-0.19, 1.15, 0.439], [0.19, 1.15, 0.439], 0.0085, 8), X.rusty); welds(S, [[0.19, 1.15, 0.439]], 0.013); }
  const hand = {}; for (const s of [1, -1]) { S.add(rod(F(s * 0.05, 0.88, 0), [s * 0.05, 1.092, 0.483], 0.0135, 8), M.steel); S.add(tube(gr.map(([x, y, z]) => [x * s, y, z]), (t) => 0.0165 + 0.0028 * ((t * 10) % 1), 40, 9), X.leather); hand[s] = handLever(S, M, s, ...gr, [0, -0.42, 0.9])[0]; }
  // front brake: down the right leg to the drum. Clutch: under the tank to the arm on the gearbox. Throttle: into the top of the carburettor
  const slack = (t) => 1 - sm(t / 0.5);
  bowden(R, 'S', M, [hand[-1], [-0.235, 1.12, 0.415], [-0.155, 1.02, 0.605], F(-0.0985, 0.54, 0.05), F(-0.0905, 0.38, 0.0315), F(-0.0915, 0.24, 0.033), F(-0.0775, 0.142, 0.048)], { r: 0.0048, seg: 30, kind: 'rise', w: (t, p) => 1 - sm((F.along(p.y, p.z) - 0.37) / 0.25) }); for (const a of [0.37, 0.23]) { const t = (a - 0.09) / 0.526; clip(L, F(-0.084 + 0.0165 * t, a, 0.0072 + 0.0313 * t), F(-0.0915, a, a > 0.3 ? 0.031 : 0.033), 0.0105, F.up); }
  bowden(R, 'K', M, [hand[1], [0.235, 1.1, 0.42], [0.13, 1.0, 0.53], [0.055, 0.925, 0.45], [0.032, 0.87, 0.28], [0.03, 0.844, 0.15], [0.034, 0.81, -0.02], [0.058, 0.72, -0.155], [0.066, 0.6, -0.166]], { r: 0.0048, seg: 30, kind: 'turn', w: slack }); K.add(rbox(0.03, 0.03, 0.03, 0.006, 0.055, 0.487, -0.205), M.cast); pullArm(K, M, 0.066, [0.505, -0.205], [0.515, -0.165], [0.592, -0.166], [0.036, 0.592, -0.2]);
  { const [x, y, z] = [-0.278, 1.193, 0.279]; S.add(turn([[0.0125, -0.012], [0.02, -0.012], [0.02, 0.012], [0.0125, 0.012]], 14).rotateY(-0.72).translate(x, y, z), M.cast); bowden(R, 'K', M, [[x - 0.002, y - 0.022, z + 0.012], [-0.25, 1.09, 0.375], [-0.14, 0.98, 0.51], [-0.062, 0.915, 0.44], [-0.04, 0.862, 0.25], [-0.066, 0.78, 0.13], [-0.085, 0.655, 0.072]], { kind: 'turn', w: slack }); K.add(turn([[0.0001, 0.018], [0.0085, 0.018], [0.011, 0.012], [0.019, 0.01], [0.019, 0], [0.0001, 0]], 12, 'y').translate(-0.085, 0.637, 0.07), M_BRASS); }
  pegs(K, M, [0.25, 0.4, 0.33], [0.086, 0.362, 0.3695]); for (const s of [1, -1]) clampOn(K, [[s * 0.084, 0.377, 0.378], [s * 0.088, 0.347, 0.36]], 0.0162, 0.5);
  K.add(rbox(0.07, 0.035, 0.02, 0.006, 0.05, 0.62, -0.995, 0.35), M.dark); K.add(rbox(0.056, 0.024, 0.012, 0.004, 0.05, 0.618, -1.007, 0.35), M.tail); K.add(place(slab(0.15, 0.09, number + 21, { bend: 0.01 }), -0.04, 0.52, -1.045, 0.3, Math.PI, 0.12), fin(0x6f6a58, 0.7, 0.3, 0.7, 0, 1));
  const nm = numberMat(number); numPlate(K, grp, nm, [0.165, 0.75, 0.16], 1, odd, 0.19, 0.16, number + 31, 0.1); K.add(rod([0.16, 0.79, 0.16], [0.02, 0.875, 0.16], 0.007, 6), X.rusty);
}

// ---- bobber: everything that did not help it move has been cut off ----------------
function buildBob(R, grp, mat, M, number) {
  const { K, S, L, A: W, bare } = R, G = CUSTOMS.bob.rig, r = rng(number), P = M.paint, A = M.accent, d = (y) => G.wf - (y - G.rf) * Math.tan(G.rake), blk = fin(0x1d1c1b, 0.5, 0.35, 0.35);
  forks(S, L, M, { usd: false, top: 0.95, x: 0.118, ay: G.rf, az: G.wf, rake: G.rake, mid: 0.56, tubeF: M.chrome, slideF: blk }); 
  caliper(L, M, 0.07, G.rf + 0.036, G.wf - 0.09, 0.4, M.cast); L.add(rod([0.082, 0.42, 0.655], [0.112, 0.435, 0.69], 0.009, 7), M.cast); L.add(rod([0.084, 0.35, 0.655], [0.114, 0.362, 0.715], 0.009, 7), M.cast); // the caliper bites the disc, and hangs on two lugs of the left leg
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
  const fd = dent(guard(G.rr, G.wr, 0.392, 0.1, -1.12, 0.35, 0.045), number, 0.003, 12); K.add(thick(fd, 0.004), P); new Skin([fd]).patch(K, A, [0, 1.4, -0.72], [0, -1, 0], 0.05, 0.4, 0, { nu: 4, nv: 20, chop: 0, t: 0.0006, lift: 0.0012 }); for (const [y, z] of [[0.688, -0.692], [0.588, -0.946]]) { both(K, [[0.107, y, z], [0.13, (y + G.rr) / 2 + 0.03, (z + G.wr) / 2 - (z + 0.7) * 0.12], [0.135, G.rr, G.wr]], 0.009, blk, 8, 7); for (const s of [1, -1]) nut(K, [s * 0.1145, y, z], s, 0.0125, 0.007); } // two stays a side
  for (const [p0, y1, z1] of [[e.front, 0.34, -0.56], [e.rear, 0.415, -0.5]]) { // two short pipes, one over the other
    const f = p0 === e.front, pts = f ? [p0, [-0.09, p0[1] - 0.01, p0[2] + 0.055], [-0.165, 0.45, 0.2], [-0.17, 0.35, 0.05], [-0.172, y1, -0.2]] : [p0, [-0.09, p0[1] - 0.03, p0[2] - 0.05], [-0.165, 0.47, -0.12], [-0.17, 0.42, -0.24]];
    braided(K, pts, 0.022, { seed: number + (f ? 0 : 5), pipe: M.burnt }); const a = pts[pts.length - 1], b = [-0.178, y1, z1]; K.add(rod(a, b, 0.0275, 14), M.burnt); clampOn(K, [a, b], 0.0275, 0.06); openEnd(K, M, b, [0, 0, -1], 0.0275);
  }
  chain(W, M, { x: -0.105, py: 0.4, pz: -0.18, ay: G.rr, az: G.wr }); lampCan(S, M, 0, 0.78, 0.63, 0.078, true, number % 2 === 0); S.add(rod([0, 0.78, 0.54], [0, 0.78, 0.5], 0.014, 8), blk); S.add(rod([-0.11, 0.76, 0.53], [0.11, 0.76, 0.53], 0.008, 6), blk);
  S.add(tube([[-0.38, 0.93, 0.29], [-0.24, 0.945, 0.36], [-0.09, 0.965, 0.42], [0, 0.97, 0.425], [0.09, 0.965, 0.42], [0.24, 0.945, 0.36], [0.38, 0.93, 0.29]], 0.0128, 26, 8), blk); for (const s of [1, -1]) S.add(rod([s * 0.05, 0.93, 0.44], [s * 0.05, 0.968, 0.423], 0.016, 8), blk); grips(S, M, [0.26, 0.942, 0.35], [0.38, 0.93, 0.29]); gauge(S, M, 0, 0.985, 0.47, 0.034, 0.4);
  // front brake: oil from the right hand, across behind the lamp, down the left leg and into the caliper. Between the two
  // clips the hose runs straight along the leg, so the wheel can come up without pulling at it
  const E = [0.892, -0.089, -0.446], go = perch(S, M, [-0.25, 0.944, 0.355], [-E[0], E[1], E[2]], { hyd: true }), leg = (y, o = 0) => [0.166, y, d(y) + o];
  line(S, M, [go, [-0.15, 0.945, 0.468], [-0.06, 0.9, 0.512], [0.05, 0.845, 0.53], [0.125, 0.79, 0.56], leg(0.725, 0.006), leg(0.67), leg(0.61), leg(0.562)], { seg: 40, ends: [1, 0] }); pclip(S, leg(0.725, 0.006), [0.146, 0.745, d(0.745)]);
  line(L, M, [leg(0.588), leg(0.54), leg(0.505, -0.002), [0.158, 0.462, 0.664], [0.128, 0.45, 0.65], [0.094, 0.435, 0.66]], { seg: 18, ends: [0, 1] }); pclip(L, leg(0.525), [0.146, 0.525, d(0.525)]); L.add(turn([[0.001, -0.007], [0.0085, -0.006], [0.0085, 0.006], [0.001, 0.007]], 10).translate(0.084, 0.432, 0.664), M.steel);
  // clutch on the left, gas on the right: between the clamps, under the tank, to the arm on the gearbox and to the carburettor
  const cl = perch(S, M, [0.25, 0.944, 0.355], E); line(K, M, [cl, [0.16, 0.94, 0.46], [0.078, 0.885, 0.49], [0.068, 0.85, 0.42], [0.07, 0.795, 0.28], [0.082, 0.762, 0.1], [0.108, 0.7, -0.05], [0.112, 0.6, -0.1], [0.098, 0.535, -0.108]], { seg: 44, adjust: [0.1, 0.93] });
  K.add(rod([0.098, 0.535, -0.108], [0.092, 0.492, -0.112], 0.0016, 4), M.steel); K.add(tube([[0.07, 0.47, -0.145], [0.084, 0.49, -0.135], [0.093, 0.493, -0.106]], 0.006, 6, 6), M.steel); K.add(turn([[0.001, 0.018], [0.013, 0.016], [0.016, 0], [0.016, -0.03]], 12, 'y').translate(0.072, 0.478, -0.148), M.cast); K.add(rod([0.098, 0.548, -0.106], [0.066, 0.542, -0.075], 0.006, 6), M.cast);
  line(K, M, [[-0.246, 0.938, 0.35], [-0.16, 0.925, 0.45], [-0.08, 0.88, 0.49], [-0.068, 0.845, 0.42], [-0.07, 0.79, 0.28], [-0.082, 0.75, 0.13], [-0.087, 0.705, 0.05], [-0.086, 0.655, 0.03]], { seg: 40, adjust: [0.95] });
  // small round-ended boards on forged brackets, a heel's breadth off the frame; brake on the right, gears on the left
  const T1 = 0.1, B = (x, y, z) => [x, 0.352 + y * Math.cos(T1) + (z - 0.06) * Math.sin(T1), 0.06 + (z - 0.06) * Math.cos(T1) - y * Math.sin(T1)];
  for (const s of [1, -1]) {
    const pad = (g, f) => K.add(g.rotateX(-T1).translate(s * 0.262, ...B(0, 0, 0.075).slice(1)), f), oval = (prof) => turn(prof, 26, 'y').scale(1, 1, 2.15);
    pad(oval([[0.001, -0.012], [0.052, -0.012], [0.0575, -0.009], [0.0575, -0.001], [0.0545, -0.0005], [0.054, -0.006], [0.001, -0.006]]), M.steel); pad(oval([[0.001, -0.0035], [0.05, -0.0035], [0.053, -0.007]]), M.rubber);
    for (let i = -3; i <= 3; i++) { const z = i * 0.031, w = 0.0505 * Math.sqrt(1 - (z / 0.118) ** 2); pad(new THREE.BoxGeometry(w * 2, 0.006, 0.011).translate(0, -0.003, z), M.rubber); }
    // two clamps on the bottom tube, two arms that pass under the pipe and meet the tray
    for (const [z, y, x] of [[0.0, 0.2246, 0.1045], [0.12, 0.2199, 0.1033]]) {
      const top = B(0, -0.014, z)[1]; K.add(turn([[0.0168, -0.013], [0.0235, -0.012], [0.0235, 0.012], [0.0168, 0.013]], 14, 'z').translate(s * x, y, z), M.cast); K.add(tube([[s * (x + 0.014), y, z], [s * (x + 0.08), y + 0.03, z], [s * 0.232, top - 0.014, z], [s * 0.258, top, z]], (t) => 0.0135 - t * 0.003, 9, 8), M.cast);
      pad(rbox(0.07, 0.007, 0.032, 0.002, 0, -0.0145, z - 0.075), M.cast); K.add(turn([[0.001, -0.027], [0.006, -0.026], [0.006, 0.02], [0.001, 0.021]], 6, 'y').translate(s * (x + 0.03), y, z), X.bolt); }
    // pedal: a bent arm on a pin at the front of the tray
    const p0 = [s * 0.198, 0.318, 0.165], p2 = s < 0 ? [s * 0.252, 0.424, 0.262] : [s * 0.25, 0.43, 0.246]; K.add(turn([[0.001, -0.022], [0.0085, -0.021], [0.0085, 0.021], [0.001, 0.022]], 8).translate(s * 0.205, p0[1], p0[2]), M.steel); K.add(rod([s * 0.216, 0.318, 0.165], [s * 0.234, 0.33, 0.118], 0.0085, 7), M.cast);
    K.add(tube([p0, [s * 0.2, 0.345, 0.215], [s * 0.212, 0.4, 0.252], p2], 0.0068, 14, 7), M.steel);
    if (s < 0) { K.add(rbox(0.056, 0.034, 0.011, 0.004, p2[0], p2[1], p2[2], -0.5), M.cast); for (const e of [-1, 0, 1]) K.add(place(new THREE.BoxGeometry(0.052, 0.005, 0.006), p2[0], p2[1] + e * 0.01 + 0.003, p2[2] - 0.006 + e * 0.0055, -0.5), M.rubber); }
    else K.add(turn([[0.001, -0.028], [0.0105, -0.027], [0.0105, 0.027], [0.001, 0.028]], 10).translate(...p2), M.rubber);
    // and what it works: a rod to the master cylinder of the back brake, a rod to the gearbox
    const q0 = [s * 0.186, 0.292, 0.158], q1 = s < 0 ? [-0.143, 0.268, -0.02] : [0.156, 0.34, -0.17]; K.add(rod([s * 0.186, 0.322, 0.165], q0, 0.0065, 7), M.steel); K.add(rod(q0, q1, 0.0042, 6), M.steel); for (const q of [q0, q1]) K.add(new THREE.SphereGeometry(0.0082, 8, 6).translate(...q), X.bolt);
    if (s < 0) { K.add(turn([[0.001, 0], [0.012, 0.001], [0.0135, -0.012], [0.0135, -0.07], [0.001, -0.074]], 12, 'z').translate(-0.143, 0.268, -0.022), M.cast); K.add(rbox(0.03, 0.02, 0.04, 0.004, -0.126, 0.25, -0.06), M.cast); }
    else { K.add(rod([0.156, 0.34, -0.17], [0.15, 0.385, -0.178], 0.0062, 7), M.steel); K.add(turn([[0.001, 0.016], [0.011, 0.015], [0.011, 0]], 10).translate(0.136, 0.386, -0.178), M.steel); }
  }
  // plate and lamp hung off the left end of the axle
  K.add(tube([[0.13, G.rr, G.wr], [0.19, 0.42, -0.8], [0.19, 0.5, -0.88]], 0.009, 10, 7), blk); K.add(place(slab(0.15, 0.11, number + 9, { bend: 0.006, chop: 0.1 }), 0.195, 0.52, -0.93, 0.1, Math.PI - 0.12, 0.04), fin(0x6f6a58, 0.7, 0.3, 0.7, 0, 1)); K.add(rbox(0.06, 0.03, 0.02, 0.008, 0.195, 0.6, -0.925), M.dark); K.add(rbox(0.05, 0.022, 0.012, 0.005, 0.195, 0.6, -0.938), M.tail); K.add(rbox(0.05, 0.018, 0.012, 0.004, 0, 0.56, -1.055, 0.6), M.tail);
  if (!bare) { K.add(rbox(0.05, 0.13, 0.17, 0.016, 0.155, 0.56, -0.34, 0.1), X.leather); for (const z of [-0.29, -0.39]) K.add(rbox(0.056, 0.134, 0.016, 0.004, 0.155, 0.56, z, 0.1), X.rope); }
  const nm = numberMat(number); numPlate(K, grp, nm, [-0.15, 0.56, -0.32], -1, A, 0.15, 0.13, number + 31, 0.06); K.add(rod([-0.145, 0.56, -0.32], [-0.08, 0.55, -0.26], 0.007, 6), blk);
}

// ---- cruiser: a church on two solid wheels ----------------------------------------
function buildFat(R, grp, mat, M, number) {
  const { K, S, L, A: W, bare } = R, G = CUSTOMS.fat.rig, r = rng(number), P = M.paint, A = M.accent, odd = oddPaint(r), d = (y) => G.wf - (y - G.rf) * Math.tan(G.rake), sh = (y, n = 0) => n + d(y);
  forks(S, L, M, { usd: false, top: 0.93, x: 0.142, ay: G.rf, az: G.wf, rake: G.rake, mid: 0.52, tubeF: M.chrome, slideF: M.chrome });
  for (const s of [1, -1]) S.add(loft([[0.56, 0, 0, 0.041, 0.05, 1], [0.7, 0, 0, 0.05, 0.056, 1], [0.86, 0, 0, 0.052, 0.058, 1], [0.92, 0, 0, 0.04, 0.046, 1]], { axis: 'y', seg: 18, sub: 3 }).translate(0, -0.72, 0).rotateX(-G.rake).translate(s * 0.142, 0.72, d(0.72)), P); // covers down the fork
  // nacelle and one big lamp, high enough that the mudguard stays under it when the fork is right down
  const ny = 0.902, nz = (o) => sh(ny, o); S.add(dent(loft([[nz(0.13), 0, ny, 0.115, 0.115, 1], [nz(0.06), 0, ny + 0.011, 0.125, 0.12, 0.95], [nz(-0.04), 0, ny + 0.032, 0.12, 0.096, 0.9], [nz(-0.108), 0, ny + 0.046, 0.08, 0.05, 0.9]], { seg: 30, sub: 5 }), number, 0.003, 10), P); lampCan(S, M, 0, ny, nz(0.145), 0.104, true, false);
  for (const x of [-0.035, 0.035]) { S.add(loft([[-0.0985, 0.0105], [-0.09, 0.0145], [-0.05, 0.0185], [0, 0.0205], [0.05, 0.0185], [0.09, 0.0145], [0.0985, 0.0105]].map(([y, z]) => [ny + y, x, nz(0.145) + z, 0.0046, 0.0021, 0.6]), { axis: 'y', seg: 8, sub: 2 }), BRASS); for (const y of [-0.0945, 0.0945]) S.add(stud(0.0036, 0.003).translate(x, ny + y, nz(0.145) + 0.0145), X.bolt); } // two brass bars bent over the glass, screwed to the rim at both ends
  S.add(turn([[0.108, 0], [0.117, 0.008], [0.117, -0.02], [0.112, -0.028]], 30, 'z').translate(0, ny, nz(0.145)), M.chrome); { const y = ny - 0.062; for (const s of [1, -1]) { lampCan(S, M, s * 0.215, y, sh(y, 0.085), 0.05, s > 0 && number % 3 !== 1, false); S.add(rod([s * 0.045, 0.93, nz(-0.05)], [s * 0.045, 0.99, 0.43], 0.0135, 8), M.chrome); } S.add(rod([-0.215, y, sh(y, 0.025)], [0.215, y, sh(y, 0.025)], 0.01, 8), M.chrome); }
  // deep guards over both wheels
  const ff = dent(guard(G.rf, G.wf, 0.392, 0.112, -1.55, 0.95, 0.13), number, 0.004, 10, [[0.1, 0.62, 1.1, 0.07, 0.02]]), fr = dent(guard(G.rr, G.wr, 0.4, 0.145, -1.6, 0.85, 0.15), number + 1, 0.004, 10, [[-0.13, 0.66, -0.95, 0.07, 0.02]]);
  L.add(thick(ff, 0.004), P); K.add(thick(fr, 0.004), P); new Skin([ff]).patch(L, A, [0, 1.4, G.wf + 0.05], [0, -1, 0], 0.06, 0.55, 0, { nu: 4, nv: 26, chop: 0, t: 0.0008, lift: 0.0014 }); const rs = new Skin([fr]); rs.patch(K, A, [0, 1.4, G.wr - 0.08], [0, -1, 0], 0.08, 0.5, 0, { nu: 4, nv: 24, chop: 0, t: 0.0008, lift: 0.0014 }).patch(K, X.plate, [-0.5, 0.6, G.wr - 0.16], [1, 0, 0], 0.13, 0.08, 0.3, { bolt: X.bolt, seed: number });
  for (const s of [1, -1]) { L.add(rod([s * 0.09, 0.585, G.wf - 0.085], [s * 0.13, 0.5, d(0.5) + 0.01], 0.009, 6), M.steel); K.add(tube([[s * 0.15, 0.5, -0.52], [s * 0.165, 0.56, -0.76], [s * 0.16, 0.54, -1.0]], 0.013, 14, 8), M.chrome); }
  // frame, mostly hidden
  K.add(tube([[0, 0.88, d(0.88) - 0.05], [0, 0.8, 0.2], [0, 0.68, -0.16], [0, 0.58, -0.32]], 0.026, 18, 10), M.dark); const down = [[0.014, 0.82, d(0.82) - 0.052], [0.019, 0.76, d(0.76) - 0.076], [0.07, 0.5, 0.42], [0.098, 0.3, 0.325], [0.1, 0.262, 0.215], [0.1, 0.262, -0.16], [0.13, 0.268, -0.42], [0.15, G.rr, G.wr]]; both(K, down, 0.018, M.dark, 44); K.add(rod([0, 0.8, d(0.8) - 0.022], [0, 0.888, d(0.888) - 0.022], 0.03, 16), M.dark); const stay = [[0.05, 0.6, -0.26], [0.13, 0.5, -0.5], [0.15, G.rr, G.wr]]; both(K, stay, 0.018, M.dark);
  const e = vtwin(K, M, { y: 0.42, z: 0.06, k: 1.14, head: M.chrome, dome: M.chrome });
  { const Q = (x, y, z) => [x, y, z], run = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p))).getPoints(120), line = run(down), on = (y) => { let i = 1; while (i < 120 && line[i].y > y) i++; return line[i - 1].clone().lerp(line[i], (line[i - 1].y - y) / (line[i - 1].y - line[i].y)); };
    // the cradle carries the motor: its sump sits on two crossbars and is bolted to a lug on either tube, and a pair of plates holds its nose
    for (const z of [0.112, -0.152]) { K.add(rod([-0.1, 0.2655, z], [0.1, 0.2655, z], 0.0145, 10), M.dark); for (const s of [1, -1]) { K.add(rbox(0.046, 0.007, 0.036, 0.002, s * 0.052, 0.2805, z), M.rubber); K.add(forged(Q, [[0.262, z, 0.0235], [0.304, z, 0.0145]], s * 0.0925, 0.013), M.dark); nut(K, [s * 0.099, 0.305, z], s, 0.011, 0.007); } }
    { const n = on(0.352); K.add(rod([-n.x, n.y, n.z], [n.x, n.y, n.z], 0.0125, 10), M.dark); K.add(rod([-0.068, 0.372, 0.181], [0.068, 0.372, 0.181], 0.016, 12), M.cast); for (const s of [1, -1]) { K.add(pierced(Q, hull2([[n.y, n.z, 0.021], [0.372, 0.181, 0.0225]].flatMap(([a, b, w]) => round2(a, b, w, 16))), [round2((n.y + 0.372) / 2, (n.z + 0.181) / 2, 0.0115, 12)], s * 0.056, 0.007), M.steel); nut(K, [s * 0.0595, 0.372, 0.181], s, 0.012, 0.008); nut(K, [s * 0.0595, n.y, n.z], s, 0.011, 0.007); } }
    // the corner behind the steering head: a rail back under the tank, a strut from its end down to the tube in front, and a drilled plate riveted into the angle
    const A = on(0.748), B = on(0.654), end = [0.036, 0.731, 0.392], T = on(0.574), rail = (t) => V(A.x, A.y + 0.012, A.z - 0.004).lerp(V(...end), t), C = rail(0.62); both(K, [rail(0).toArray(), end], 0.0125, M.dark, 2, 9); both(K, [end, [T.x, T.y, T.z]], 0.0125, M.dark, 2, 9); welds(K, [[...rail(0.07).toArray()]], 0.0125); K.add(rod([-0.043, end[1], end[2]], [0.043, end[1], end[2]], 0.0125, 10), M.dark); K.add(rbox(0.05, 0.016, 0.03, 0.004, 0, 0.749, end[2]), M.rubber);
    // where a plate lies that touches three tubes from outside, at A, B and C (this one thinner by `less`)
    const flat = (A, B, C, less = 0) => { const det = (B.y - A.y) * (C.z - A.z) - (C.y - A.y) * (B.z - A.z), dB = B.x - A.x, dC = C.x - less - A.x, gy = (dB * (C.z - A.z) - dC * (B.z - A.z)) / det, gz = (dC * (B.y - A.y) - dB * (C.y - A.y)) / det; return (y, z) => A.x + 0.0185 + (y - A.y) * gy + (z - A.z) * gz; }, X0 = flat(A, B, C, 0.006);
    const seam = Array.from({ length: 9 }, (_, i) => { const t = i / 8, y = B.y + (C.y - B.y) * t, z = B.z + (C.z - B.z) * t, k = 0.02 * Math.sin(t * Math.PI); return [y + k * 0.75, z + k * 0.66]; }), plate = [[A.y + 0.016, A.z + 0.006], [on(0.7).y, on(0.7).z + 0.009], [B.y - 0.006, B.z + 0.008], ...seam, [C.y + 0.008, C.z - 0.004]];
    for (const s of [1, -1]) { K.add(pierced(Q, plate, [round2(0.716, A.z - 0.052, 0.0125, 14), round2(0.727, A.z - 0.083, 0.0075, 12)], (y, z) => s * X0(y, z), 0.005), M.steel); for (const p of [on(0.742), on(0.712), on(0.684), on(0.66), rail(0.2), rail(0.38), rail(0.56)]) K.add(stud(0.0062, 0.005).rotateY(s * HP).translate(s * (X0(p.y, p.z) + 0.002), p.y, p.z), X.bolt); }
    // behind the gearbox: an upright a side, from the lower rail to the tube under the saddle, inside the chain. Sleeves where they
    // land, a bar between them that the gearbox is bolted to, and a plate in the upper corner
    const cut = (L2, z) => { let i = 1; while (i < 120 && L2[i].z > z) i++; const k = (L2[i - 1].z - z) / (L2[i - 1].z - L2[i].z); return [L2[i - 1].clone().lerp(L2[i], k), L2[i - 1].clone().sub(L2[i]).normalize()]; }, back = run(stay), z0 = -0.309, [f0, fd] = cut(line, z0), [t0, td] = cut(back, -0.334), post = [f0.toArray(), [0.1005, 0.29, z0 - 0.002], [0.09, 0.336, z0 - 0.005], [(t0.x + 0.088) / 2, 0.45, (z0 + t0.z) / 2 - 0.003], t0.toArray()], up = run(post), at = (y) => { let i = 1; while (i < 120 && up[i].y < y) i++; return up[i]; };
    const sleeve = [[0.0175, -0.027], [0.0205, -0.027], [0.0228, -0.023], [0.0228, 0.023], [0.0205, 0.027], [0.0175, 0.027]], bead = [[0.0178, -0.006], [0.0212, -0.003], [0.0216, 0.002], [0.0178, 0.007]], m = at(0.416), P1 = at(0.505), [P2] = cut(back, -0.412), X1 = flat(t0, P1, P2);
    both(K, post, 0.018, M.dark, 26, 9); K.add(rod([-f0.x, f0.y, f0.z], [f0.x, f0.y, f0.z], 0.0125, 9), M.dark); K.add(rod([-t0.x, t0.y - 0.002, t0.z], [t0.x, t0.y - 0.002, t0.z], 0.0135, 9), M.dark); K.add(rod([-m.x, m.y, m.z], [m.x, m.y, m.z], 0.0125, 10), M.dark);
    const edge = Array.from({ length: 9 }, (_, i) => { const t = i / 8, k = 0.017 * Math.sin(t * Math.PI); return [P1.y + (P2.y - P1.y) * t + k * 0.62, P1.z + (P2.z - P1.z) * t + k * 0.78]; }), web = [[t0.y + 0.006, t0.z + 0.011], [P1.y - 0.004, P1.z + 0.009], ...edge, [P2.y + 0.008, P2.z - 0.004], [P2.y + 0.011, P2.z + 0.006]];
    for (const s of [1, -1]) { const q = (v) => [s * v.x, v.y, v.z], w = (d) => V(s * d.x, d.y, d.z); spun(K, q(f0), w(fd), sleeve, M.dark, 12); spun(K, q(t0), w(td), sleeve, M.dark, 12); spun(K, q(at(0.286)), w(at(0.3).clone().sub(at(0.275)).normalize()), bead, X.weld, 10); spun(K, q(at(t0.y - 0.022)), w(at(t0.y - 0.005).clone().sub(at(t0.y - 0.04)).normalize()), bead, X.weld, 10);
      K.add(forged(Q, [[m.y, m.z, 0.0195], [m.y + 0.002, -0.281, 0.0215]], s * 0.044, 0.011), M.cast); nut(K, [s * 0.0495, m.y + 0.002, -0.291], s, 0.0095, 0.006); spun(K, [s * (m.x - 0.0205), m.y, m.z], V(s, 0, 0), [[0.012, -0.004], [0.0158, -0.001], [0.0162, 0.005], [0.012, 0.007]], X.weld, 10);
      K.add(pierced(Q, web, [round2((t0.y + P1.y + P2.y) / 3 + 0.006, (t0.z + P1.z + P2.z) / 3 + 0.006, 0.0085, 12)], (y, z) => s * X1(y, z), 0.005), M.steel); for (const p of [at(0.515), at(0.54), cut(back, -0.372)[0], cut(back, -0.4)[0]]) K.add(stud(0.0062, 0.005).rotateY(s * HP).translate(s * (X1(p.y, p.z) + 0.002), p.y, p.z), X.bolt); } }
  // wide teardrop, with a dashboard down its spine
  const tank = dent(loft([[0.5, 0, 0.835, 0.06, 0.035, 0.85], [0.42, 0, 0.84, 0.125, 0.08, 0.78], [0.24, 0, 0.825, 0.17, 0.102, 0.74], [0.04, 0, 0.77, 0.145, 0.088, 0.76], [-0.12, 0, 0.71, 0.09, 0.055, 0.82], [-0.2, 0, 0.68, 0.04, 0.025, 0.88]], { seg: 40, sub: 6 }), number, 0.003, 9, [[0.16, 0.84, 0.3, 0.06, 0.018], [-0.15, 0.82, 0.1, 0.06, 0.016]]), ts = new Skin([tank]); K.add(tank, P);
  for (const s of [1, -1]) { ts.patch(K, A, [s * 0.5, 0.81, 0.18], [-s, 0.1, 0], 0.32, 0.07, s * 0.16, { nu: 20, nv: 7, chop: 0.7, t: 0.0008, lift: 0.0015, seed: number + s }); ts.bead(K, M.chrome, [[s * 0.5, 0.775, 0.36], [s * 0.5, 0.745, 0.16], [s * 0.5, 0.69, -0.06]], [-s, 0, 0], 0.0034); }
  ts.patch(K, M.chrome, [0, 1.4, 0.16], [0, -1, 0], 0.085, 0.42, 0, { nu: 6, nv: 22, chop: 0.3, t: 0.006 }); gauge(K, M, 0, 0.945, 0.27, 0.048, 0.25); for (const s of [1, -1]) K.add(turn([[0.034, 0], [0.036, 0.012], [0.026, 0.02], [0.001, 0.021]], 14, 'y').rotateZ(-s * 0.35).translate(s * 0.095, 0.918, 0.24), M.chrome);
  // two-step seat, split along the piping
  K.add(dent(loft([[-0.14, 0, 0.645, 0.08, 0.03, 0.8], [-0.24, 0, 0.625, 0.15, 0.04, 0.74], [-0.42, 0, 0.615, 0.185, 0.048, 0.7], [-0.53, 0, 0.66, 0.185, 0.07, 0.7], [-0.58, 0, 0.71, 0.14, 0.05, 0.75], [-0.76, 0, 0.75, 0.115, 0.04, 0.75], [-0.86, 0, 0.745, 0.07, 0.02, 0.8]], { seg: 30, sub: 5 }), number, 0.006, 16), M.seat); K.add(loft([[-0.4, 0, 0.617, 0.188, 0.051, 0.7], [-0.46, 0, 0.628, 0.19, 0.056, 0.7]], { seg: 24, sub: 1 }), X.tape); for (let i = 0; i < 9; i++) for (const s of [1, -1]) K.add(turn([[0.001, 0.006], [0.007, 0.004], [0.009, 0]], 8).scale(s, 1, 1).translate(s * (0.176 + (i > 5 ? -0.01 : 0)), 0.61 + Math.max(0, i - 5) * 0.018, -0.26 - i * 0.034), M.chrome);
  // floorboards, crash bars, shotgun pipes
  for (const s of [1, -1]) { K.add(rbox(0.11, 0.016, 0.27, 0.008, s * 0.285, 0.282, 0.14, -0.06), M.steel); for (let i = 0; i < 6; i++) K.add(rbox(0.095, 0.008, 0.014, 0.003, s * 0.285, 0.293 + i * 0.0024 - 0.006, 0.04 + i * 0.04, -0.06), M.rubber); for (const z of [0.07, 0.205]) K.add(rod([s * 0.1, 0.262, z], [s * 0.27, 0.27, z], 0.0115, 8), M.steel); K.add(place(rbox(0.05, 0.036, 0.05, 0.01), s * 0.0455, 0.622, 0.497, 0.75), M.cast); K.add(tube([[s * 0.056, 0.622, 0.492], [s * 0.13, 0.622, 0.475], [s * 0.24, 0.6, 0.47], [s * 0.3, 0.46, 0.44], [s * 0.255, 0.325, 0.37], [s * 0.102, 0.3, 0.326]], 0.0145, 28, 9), M.chrome); K.add(place(rbox(0.05, 0.036, 0.05, 0.01), s * 0.0995, 0.3, 0.325, 0.35), M.cast); }
  for (const [p0, y1] of [[e.front, 0.3], [e.rear, 0.385]]) {
    const f = p0 === e.front, pts = f ? [p0, [-0.12, p0[1] - 0.01, p0[2] + 0.06], [-0.19, 0.48, 0.28], [-0.2, 0.33, 0.12], [-0.2, y1, -0.14]] : [p0, [-0.12, p0[1] - 0.04, p0[2] - 0.05], [-0.19, 0.46, -0.1], [-0.2, y1, -0.24]]; braided(K, pts, 0.0245, { seed: number + (f ? 2 : 7), pipe: M.burnt }); const a = pts[pts.length - 1];
    K.add(dent(tube([a, [-0.202, y1, -0.5], [-0.205, y1 + 0.005, -1.02]], (t) => 0.03 + 0.012 * sm(t * 7), 24, 14), number, 0.003, 14), M.chrome); clampOn(K, [a, [-0.202, y1, -0.5]], 0.043, 0.3); openEnd(K, M, [-0.205, y1 + 0.005, -1.02], [0, 0, -1], 0.041);
  }
  chain(W, M, { x: -0.125, py: 0.4, pz: -0.2, ay: G.rr, az: G.wr, R: 0.12 }); podFilter(K, -0.14, 0.7, 0.05, -1);
  // bags: one good, one an army leftover
  if (!bare) bedroll(K, 0, 0.838, -0.785, 0.4, 0.062, number); K.add(dent(rbox(0.12, 0.24, 0.32, 0.035, 0.225, 0.56, -0.78, 0, 0, -0.06), 5, 0.006, 12), X.leather); for (const z of [-0.7, -0.86]) K.add(rbox(0.126, 0.246, 0.022, 0.006, 0.226, 0.56, z, 0, 0, -0.06), X.rope); ammoBox(K, [-0.235, 0.6, -0.76, 0, 0, 0.04], odd);
  S.add(tube([[-0.39, 0.93, 0.24], [-0.28, 0.985, 0.33], [-0.12, 1.0, 0.42], [0, 0.985, 0.435], [0.12, 1.0, 0.42], [0.28, 0.985, 0.33], [0.39, 0.93, 0.24]], 0.0145, 30, 9), M.chrome); grips(S, M, [0.29, 0.98, 0.322], [0.39, 0.93, 0.24], 0.0175);
  // front brake: a drum on the left of the wheel, its plate held by the fork leg. The cable goes from the right hand into the nacelle,
  // comes out of the left cover and runs straight down along it, so the wheel can rise past it, to the stop and the arm on the plate
  const E = [0.721, -0.36, -0.591], go = perch(S, M, [-0.282, 0.982, 0.33], [-E[0], E[1], E[2]]), leg = (y) => [0.187, y - 0.022, d(y) - 0.037];
  line(S, M, [go, [-0.215, 1.0, 0.41], [-0.13, 0.985, 0.475], [-0.075, 0.955, 0.5]], { seg: 18, adjust: [0.1] }); line(S, M, [[0.15, 0.80, d(0.8) - 0.03], [0.18, 0.755, d(0.755) - 0.045], leg(0.72), leg(0.64), leg(0.58), leg(0.524)], { seg: 24, ends: [0, 0] }); S.add(turn([[0.001, 0.006], [0.009, 0.004], [0.012, -0.004]], 10, 'z').rotateY(Math.PI * 0.6).translate(0.16, 0.79, d(0.79) - 0.036), M.rubber); pclip(S, leg(0.66), [0.165, 0.65, d(0.65) - 0.022]);
  L.add(turn([[0.001, 0.029], [0.034, 0.028], [0.04, 0.02], [0.098, 0.014], [0.106, 0.008], [0.106, -0.014], [0.1, -0.02]], 34).translate(0.083, G.rf, G.wf), M.cast); for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.52; L.add(place(new THREE.BoxGeometry(0.007, 0.034, 0.005), 0.0985, G.rf + Math.cos(a) * 0.074, G.wf + Math.sin(a) * 0.074, a), M.cast); }
  L.add(rod([0.1, G.rf - 0.055, G.wf - 0.04], [0.13, G.rf - 0.03, G.wf - 0.004], 0.01, 7), M.steel); // what stops the plate from turning
  line(L, M, [leg(0.552), leg(0.5), leg(0.455), [0.168, 0.402, 0.805], [0.132, 0.388, 0.808], [0.114, 0.362, 0.817]], { seg: 18, ends: [0, 1], adjust: [0.93] }); pclip(L, leg(0.495), [0.163, 0.485, d(0.485) - 0.018]); L.add(rbox(0.02, 0.014, 0.018, 0.003, 0.108, 0.358, 0.82), M.cast);
  L.add(rod([0.114, 0.362, 0.817], [0.112, 0.302, 0.836], 0.0016, 4), M.steel); L.add(tube([[0.108, 0.292, 0.878], [0.113, 0.291, 0.856], [0.112, 0.297, 0.832]], 0.0055, 5, 6), M.steel); L.add(turn([[0.001, 0.02], [0.0095, 0.019], [0.0095, 0]], 8).translate(0.095, 0.292, 0.878), X.bolt);
  // clutch and gas: past the end of the tank, along under it, to the arm on the gearbox and to the carburettor
  const cl = perch(S, M, [0.282, 0.982, 0.33], E); line(K, M, [cl, [0.215, 0.99, 0.415], [0.145, 0.93, 0.478], [0.12, 0.85, 0.472], [0.112, 0.765, 0.4], [0.12, 0.722, 0.26], [0.122, 0.688, 0.08], [0.118, 0.62, -0.075], [0.104, 0.56, -0.13]], { seg: 46, adjust: [0.09, 0.94] });
  K.add(rod([0.104, 0.56, -0.13], [0.098, 0.518, -0.134], 0.0016, 4), M.steel); K.add(tube([[0.074, 0.5, -0.17], [0.09, 0.517, -0.16], [0.1, 0.519, -0.128]], 0.0065, 6, 6), M.steel); K.add(turn([[0.001, 0.02], [0.014, 0.018], [0.017, 0], [0.017, -0.03]], 12, 'y').translate(0.074, 0.503, -0.172), M.cast); K.add(rod([0.104, 0.572, -0.127], [0.07, 0.566, -0.095], 0.0065, 6), M.cast);
  line(K, M, [[-0.278, 0.974, 0.325], [-0.205, 0.975, 0.41], [-0.14, 0.92, 0.474], [-0.121, 0.84, 0.466], [-0.12, 0.752, 0.4], [-0.121, 0.718, 0.28], [-0.112, 0.716, 0.14], [-0.098, 0.69, 0.062]], { seg: 40, adjust: [0.95] });
  K.add(rbox(0.11, 0.05, 0.03, 0.012, 0, 0.6, -1.13, 0.5), M.dark); K.add(rbox(0.09, 0.034, 0.014, 0.006, 0, 0.6, -1.147, 0.5), M.tail); K.add(place(slab(0.19, 0.11, number + 21, { bend: 0.008, chop: 0.1 }), 0, 0.5, -1.19, 0.25, Math.PI, 0.06), fin(0x6f6a58, 0.7, 0.3, 0.7, 0, 1));
  const nm = numberMat(number); numPlate(K, grp, nm, [0.292, 0.57, -0.78], 1, X.plate, 0.16, 0.14, number + 31, 0.05);
}

// ---- board tracker: a century old, no brakes to speak of when it was new -----------
function buildBoard(R, grp, mat, M, number) {
  const { K, S, L, A: W } = R, G = CUSTOMS.board.rig, r = rng(number), P = M.paint, A = M.accent, W1 = wood(number), d = (y) => G.wf - (y - G.rf) * Math.tan(G.rake), cop = fin(0x8a4a2a, 0.42, 0.85, 0.35);
  const F = girder(R, M, G, { f: P, xt: 0.071, spring: fin(0x66625b, 0.42, 0.9, 0.5) }), stop = cableCaliper(L, M, F, 0.047, 0.132, 0.0733, M.cast);
  K.add(turn([[0.024, -0.095], [0.029, -0.09], [0.029, 0.108], [0.024, 0.113]], 14, 'y').rotateX(-G.rake).translate(0, 0.85, d(0.85) - 0.025), P);
  K.add(tube([[0, 0.93, d(0.93) - 0.03], [0, 0.92, 0.2], [0, 0.845, -0.14], [0, 0.78, -0.26]], 0.0165, 18, 9), P); K.add(tube([[0, 0.802, d(0.802) - 0.03], [0, 0.768, 0.2], [0, 0.72, -0.14], [0, 0.7, -0.24]], 0.0155, 16, 9), P); K.add(rod([0, 0.79, -0.25], [0, 0.3, -0.2], 0.0165, 9), P);
  K.add(tube([[0, 0.79, d(0.79) - 0.03], [0, 0.56, 0.42], [0, 0.28, 0.3], [0, 0.22, 0.14], [0, 0.22, -0.08], [0, 0.3, -0.2]], 0.0165, 34, 9), P); both(K, [[0.01, 0.3, -0.2], [0.05, 0.31, -0.36], [0.075, G.rr, G.wr]], 0.0125, P); both(K, [[0.01, 0.74, -0.24], [0.05, 0.62, -0.42], [0.075, G.rr, G.wr]], 0.0115, P); welds(K, [[0, 0.92, 0.2], [0, 0.845, -0.14]], 0.018);
  // tank: staves and copper hoops, slung between the top tubes
  const tk = (g) => loft([[0.46, 0, 0.855, 0.03 + g, 0.045 + g, 0.7], [0.42, 0, 0.855, 0.058 + g, 0.062 + g, 0.62], [0.2, 0, 0.842, 0.075 + g, 0.066 + g, 0.6], [-0.06, 0, 0.805, 0.066 + g, 0.058 + g, 0.62], [-0.19, 0, 0.775, 0.036 + g, 0.036 + g, 0.7]], { seg: 32, sub: 7 }); K.add(dent(tk(0), number, 0.0018, 18), W1); for (const [a, b] of [[0.4, 0.375], [0.215, 0.185], [-0.03, -0.055]]) K.add(thick(cut(tk(0.003), (x, y, z) => Math.min(a - z, z - b)), 0.0015), cop);
  const ts = new Skin([tk(0)]); for (const s of [1, -1]) ts.patch(K, A, [s * 0.4, 0.835, 0.295], [-s, 0, 0], 0.13, 0.085, s * 0.05, { nu: 12, nv: 8, chop: 0.3, t: 0.0008, lift: 0.0014, seed: number }).patch(K, P, [s * 0.4, 0.825, 0.065], [-s, 0, 0], 0.2, 0.07, s * 0.1, { nu: 14, nv: 7, chop: 0.4, t: 0.0008, lift: 0.0014, seed: number + 2 });
  for (const z of [0.3, 0.06]) K.add(turn([[0.024, 0], [0.026, 0.016], [0.02, 0.024], [0.001, 0.025]], 12, 'y').translate(0.03, 0.912 - (0.3 - z) * 0.1, z), M_BRASS);
  // motor: tall, naked, breathing straight out of stub pipes
  const e = vtwin(K, M, { y: 0.4, z: 0.075, k: 1.02, ang: 0.37, fins: 10, f: M.steel, head: M.alloy, dome: M_BRASS, rods: M.chrome, filter: false });
  K.add(turn([[0.016, 0], [0.026, -0.016], [0.042, -0.044], [0.038, -0.044], [0.022, -0.016], [0.012, 0]], 18).translate(-0.12, 0.615, 0.075), M_BRASS); K.add(turn([[0.001, -0.032], [0.03, -0.03], [0.034, 0], [0.03, 0.03], [0.001, 0.032]], 18, 'y').translate(-0.105, 0.55, 0.075), M_BRASS);
  // a straight pipe from each head: down, under the boot and out past the axle, one over the other, cut off with a saw
  { const [a, b] = [e.front, e.rear], lo = [a, [-0.07, a[1] - 0.004, a[2] + 0.066], [-0.128, a[1] - 0.1, 0.352], [-0.15, 0.41, 0.322], [-0.141, 0.312, 0.21], [-0.137, 0.286, 0.06], [-0.135, 0.283, -0.12], [-0.135, 0.283, -0.83]], up = [b, [-0.085, b[1] - 0.012, b[2] - 0.052], [-0.143, b[1] - 0.09, b[2] - 0.028], [-0.163, 0.43, -0.012], [-0.154, 0.349, -0.062], [-0.141, 0.331, -0.16], [-0.139, 0.329, -0.27], [-0.139, 0.329, -0.76]];
    straightPipe(K, M, lo, 0.0195, 26); straightPipe(K, M, up, 0.0195, 23); for (const z of [-0.36, -0.62]) { const y = z < -0.5 ? 0.351 : 0.312, x = z < -0.5 ? 0.068 : 0.052; hanger(K, [-0.135, 0.283, z], 0.0195, [-x, y, z + 0.02]); hanger(K, [-0.139, 0.329, z - 0.012], 0.0195, [-x, y, z + 0.018]); } }
  both(K, [[0.078, 0.468, 0.158], [0.099, 0.54, 0.186], [0.099, 0.66, 0.158], [0.055, 0.785, 0.13]], 0.0042, cop, 16, 6); K.add(tube([[0.05, 0.785, 0.08], [0.1, 0.66, 0.06], [0.11, 0.5, -0.02], [0.1, 0.44, -0.06]], 0.005, 16, 6), cop); K.add(rod([-0.09, 0.42, 0.15], [-0.098, 0.42, 0.27], 0.029, 14), M.dark); K.add(rod([-0.098, 0.42, 0.27], [-0.098, 0.42, 0.284], 0.022, 12), M_BRASS);
  chain(W, M, { x: -0.066, py: 0.39, pz: -0.17, ay: G.rr, az: G.wr, R: 0.125, q: 0.042 });
  saddle(K, M, 0.865, -0.38, { w: 0.115, len: 0.31, f: fin(0x4a2c16, 0.66), drop: 0.1, base: M.steel }); K.add(tube([[0, 0.78, -0.25], [0, 0.775, -0.36], [0, 0.765, -0.44]], 0.012, 8, 8), M.steel); K.add(rod([-0.07, 0.765, -0.45], [0.07, 0.765, -0.45], 0.01, 8), M.steel);
  // bars that reach down and forward, a rag round the crosspiece
  S.add(tube([[-0.3, 0.8, 0.29], [-0.285, 0.8, 0.41], [-0.23, 0.875, 0.5], [-0.1, 0.985, 0.49], [0, 1.0, 0.475], [0.1, 0.985, 0.49], [0.23, 0.875, 0.5], [0.285, 0.8, 0.41], [0.3, 0.8, 0.29]], 0.0118, 44, 8), M.chrome); for (const s of [1, -1]) S.add(tube([[s * 0.288, 0.8, 0.395], [s * 0.295, 0.8, 0.34], [s * 0.3, 0.8, 0.28]], (t) => 0.0158 + 0.0025 * ((t * 9) % 1), 36, 9), X.wrap); S.add(rod([-0.018, 0.999, 0.4755], [0.018, 0.999, 0.4755], 0.0165, 10), X.leather); for (const s of [1, -1]) { S.add(rod(F(s * 0.032, 0.68, -0.028), [s * 0.032, 0.998, 0.4765], 0.0095, 9), M.cast); S.add(turn([[0.0118, -0.009], [0.0185, -0.009], [0.0185, 0.009], [0.0118, 0.009]], 12).translate(s * 0.032, 0.9985, 0.476), M.cast); barEnd(S, M, s, [0.288, 0.8, 0.395], [0.3, 0.8, 0.28], [0.45, -0.9, 0]); }
  lampCan(L, M, 0, 0.87, 0.778, 0.056, true, false, 0.8); L.add(turn([[0.057, 0], [0.063, 0.006], [0.063, -0.014], [0.058, -0.02]], 24, 'z').translate(0, 0.87, 0.778), M_BRASS); lampArms(L, M, F, 0.071, [0.505, 0.565], [0.0655, 0.0695], [0.87, 0.762], 0.055, M.steel);
  pegs(K, M, [0.2, 0.42, -0.17], [0.04, 0.33, -0.2]);
  // the left lever pulls the front brake, down the girder; the right one the clutch, under the tank; the twist grip the carburettor
  bowden(R, 'S', M, [[0.231, 0.874, 0.502], [0.215, 0.842, 0.575], [0.145, 0.79, 0.612], F(0.092, 0.385, -0.004), F(0.0765, 0.3, 0.0195), F(0.0785, 0.19, 0.011), F(...stop)], { kind: 'rise', w: (t, p) => 1 - sm((F.along(p.y, p.z) - 0.31) / 0.15) }); clip(L, F(0.0737, 0.3, 0.041), F(0.0765, 0.3, 0.0195), 0.0143, F.up); clip(L, F(0.0768, 0.19, 0.033), F(0.0785, 0.19, 0.011), 0.0149, F.up);
  bowden(R, 'K', M, [[-0.231, 0.874, 0.502], [-0.2, 0.835, 0.562], [-0.105, 0.79, 0.535], [-0.045, 0.75, 0.42], [-0.036, 0.732, 0.26], [-0.058, 0.706, 0.14], [-0.0875, 0.653, 0.077]], { kind: 'turn', w: (t) => 1 - sm(t / 0.5) }); K.add(turn([[0.0001, 0.016], [0.0085, 0.016], [0.018, 0.009], [0.018, 0], [0.0001, 0]], 12, 'y').translate(-0.0875, 0.634, 0.075), M_BRASS);
  bowden(R, 'K', M, [[-0.205, 0.903, 0.5], [-0.17, 0.868, 0.565], [-0.085, 0.815, 0.53], [-0.026, 0.781, 0.4], [-0.0215, 0.759, 0.2], [-0.0215, 0.72, -0.08], [-0.036, 0.63, -0.172], [-0.042, 0.548, -0.168]], { seg: 30, kind: 'turn', w: (t) => 1 - sm(t / 0.42) }); K.add(rbox(0.026, 0.03, 0.028, 0.006, -0.032, 0.476, -0.205), M.cast); pullArm(K, M, -0.042, [0.492, -0.205], [0.494, -0.163], [0.54, -0.167], [-0.01, 0.54, -0.225]); for (const [z, y] of [[0.2, 0.767], [-0.06, 0.7315]]) clip(K, [0, y, z], [-0.0215, y - 0.0085, z], 0.0165, [0, 0.13, 1]);
  K.add(rbox(0.05, 0.026, 0.022, 0.006, 0, 0.72, -0.5), M.dark); K.add(rbox(0.042, 0.018, 0.012, 0.004, 0, 0.72, -0.513), M.tail); K.add(rod([0, 0.76, -0.44], [0, 0.725, -0.49], 0.008, 6), M.steel);
  const nm = numberMat(number); numPlate(K, grp, nm, [0.102, 0.6, -0.3], 1, W1, 0.17, 0.16, number + 31, 0.03); numPlate(K, grp, nm, [-0.102, 0.6, -0.3], -1, W1, 0.17, 0.16, number + 33, -0.04); K.add(rod([-0.1, 0.6, -0.3], [0.1, 0.6, -0.3], 0.007, 6), M.steel);
}

// ---- skeleton racer: a drawing of a motorcycle, in nickel ------------------------------
const NICKEL = fin(0x9d988c, 0.3, 0.95, 0.16), NICKEL_D = fin(0x7d7a72, 0.42, 0.92, 0.3);
// the one big cylinder: an oval of iron, longer along the bike than across it. Its fins stand on it like a cone upside down: the hotter the iron, the
// wider the fin. The pushrods go up through them. hx, hz: half of the widest fin across and along; low: the lowest one as a part of that; core: the
// barrel; foot: half as long as its flange; y0: where the fins begin
function pot(K, at, tilt, { hx, hz, h, y0, fins, low, core, foot, f }) {
  const p = (h - y0) / fins, c = hz * core, P = [[0.001, -0.006], [foot * 0.97, -0.006], [foot, -0.003], [foot, 0.004], [foot * 0.97, 0.007], [c * 1.04, 0.0085], [c, y0]];
  for (let i = 0; i < fins; i++) { const R = hz * (low + (1 - low) * (i / (fins - 1)) ** 1.15), y = y0 + i * p; P.push([c, y], [R - 0.002, y + p * 0.12], [R, y + p * 0.2], [R, y + p * 0.4], [R - 0.002, y + p * 0.48], [c, y + p * 0.6]); }
  P.push([c, h], [0.001, h]); const g = turn(P, 48, 'y').scale(hx / hz, 1, 1);
  K.add(place(g, ...at, tilt), { ...f, c: (x, y, z) => { const w = Math.hypot(x / hx, (z - at[2] - (y - at[1]) * tilt) / hz) / (low + (1 - low) * clamp((y - at[1] - y0) / (h - y0), 0, 1) ** 1.15); return mix(f.c, 0x5b564e, clamp((w - 0.9) * 12, 0, 1) * clamp(noise3(x * 40, y * 40, z * 40) * 1.6 - 0.15, 0, 0.9)); } });
}
// Copper wire wound flat round both front tubes at once, like the element of a heater: hot oil goes up through it and comes back cool. line: where the
// left tube runs. banks: [from, to] along it, each of whole turns. -> its two ends
function cooler(K, line, r, banks, { wire = 0.0052, pitch = 0.0136, f }) {
  const cv = new THREE.CatmullRomCurve3(line.map((p) => V(...p))), l = cv.getLength(), D = r + wire + 0.0012, at = (t) => { const p = cv.getPointAt(t), d = cv.getTangentAt(t); d.x = 0; d.normalize(); return { p, d, n: V().crossVectors(d, V(1, 0, 0)) }; }, pts = [];
  const lap = (t, u) => { const { p, n } = at(t), L = 4 * p.x + 2 * Math.PI * D; let s = (((u % 1) + 1) % 1) * L, x, y; // u = 0: the middle of the left end
    const q = (HP * D), go = (s0, len, fn) => { const k = s - s0; if (k >= -1e-9 && k <= len + 1e-9 && x === undefined) [x, y] = fn(k / len); };
    go(0, q, (k) => [p.x + Math.cos(k * HP) * D, Math.sin(k * HP) * D]); go(q, 2 * p.x, (k) => [p.x - 2 * p.x * k, D]); go(q + 2 * p.x, 2 * q, (k) => [-p.x - Math.sin(k * Math.PI) * D, Math.cos(k * Math.PI) * D]); go(3 * q + 2 * p.x, 2 * p.x, (k) => [-p.x + 2 * p.x * k, -D]); go(3 * q + 4 * p.x, q, (k) => [p.x + Math.sin(k * HP) * D, -Math.cos(k * HP) * D]);
    return V(x, p.y, p.z).addScaledVector(n, y); };
  banks.forEach(([a, b], i) => { const turns = Math.round(((b - a) * l) / pitch) + (i === banks.length - 1 ? 0.5 : 0), N = Math.round(turns * 22), run = Array.from({ length: N + 1 }, (_, k) => lap(a + ((b - a) * k) / N, (k / N) * turns)); if (i) { const { p } = at((banks[i - 1][1] + a) / 2); pts.push(V(p.x + D + 0.009, p.y, p.z)); } pts.push(...run); });
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), pts.length * 1.15 | 0, wire, 5); K.add(g, f);
  for (const t of banks.flatMap(([a, b]) => [a - 0.011 / l, b + 0.011 / l])) { // a brass plate across both tubes at each end of a bank, in two halves, with a screw through it between them
    const { p, d, n } = at(t), m = new THREE.Matrix4().makeBasis(V(1, 0, 0), n, V().crossVectors(V(1, 0, 0), n)).setPosition(0, p.y, p.z), put = (g2, f2) => K.add(g2.applyMatrix4(m), f2); put(loft([[-0.0026, 0, 0, p.x + D + 0.0035, D + 0.0045, 0.42], [0.0026, 0, 0, p.x + D + 0.0035, D + 0.0045, 0.42]], { seg: 28, sub: 1 }), BRASS);
    for (const s of p.x > 0.04 ? [0.55, -0.55] : [0]) nut(K, V(s * p.x, D + 0.0035, 0).applyMatrix4(m).toArray(), n.toArray(), 0.0068, 0.006, X.bolt); }
  return [pts[0].toArray(), pts[pts.length - 1].toArray()];
}
const spark = (p, u) => turn([[0.0001, 0.04], [0.006, 0.0385], [0.0072, 0.024], [0.0072, 0.01], [0.0112, 0.009], [0.0112, -0.004]], 8, 'y').applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, u)).translate(...p); // a spark plug, looking along u
const COPPER = { ...fin(0xb0643a, 0.27, 0.95, 0.12), c: (x, y, z) => mix(0xb96a3c, 0x5c3424, clamp(noise3(x * 50 + 2, y * 50, z * 50) * 2.2 - 0.95, 0, 0.75)) };
const SAINT_UP = [[0.022, 0.92, 0.5755], [0.062, 0.82, 0.26], [0.09, 0.757, 0.1], [0.088, 0.655, -0.16], [0.096, 0.49, -0.52], [0.105, 0.37, -0.8]], SAINT_LOW = [[0.022, 0.8, 0.6305], [0.045, 0.62, 0.42], [0.075, 0.36, 0.28], [0.08, 0.235, 0.14], [0.08, 0.225, -0.1], [0.09, 0.29, -0.4], [0.105, 0.36, -0.8]];
function buildSaint(R, grp, mat, M, number) {
  const { K, S, L, A: W } = R, G = CUSTOMS.saint.rig, r = rng(number), P = M.paint, A = M.accent, d = (y) => G.wf - (y - G.rf) * Math.tan(G.rake), cop = fin(0x8a4a2a, 0.42, 0.85, 0.35), br = { ...A, m: 0.85, r: 0.4, p: 0 };
  const F = harp(R, M, G, { f: NICKEL, spring: fin(0x7d7a72, 0.36, 0.95, 0.34), metal: NICKEL_D }), stop = cableCaliper(L, M, F, 0.05, 0.132, 0.0738, NICKEL_D);
  K.add(turn([[0.024, -0.11], [0.03, -0.1], [0.028, 0], [0.03, 0.09], [0.024, 0.1]], 16, 'y').rotateX(-G.rake).translate(0, 0.865, d(0.865) - 0.03), NICKEL);
  K.add(sheet((u, v) => { const e = v * 2 - 1, t = HP + (u - 0.5) * 1.5 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(e), 2.6)), 0.45); return [Math.sin(t) * 0.0302, e * 0.024, Math.cos(t) * 0.0302]; }, 8, 14).rotateX(-G.rake).translate(0, 0.865, d(0.865) - 0.03), RUBBED); for (const k of [-0.0185, 0.0185]) K.add(stud(0.0028, 0.002).rotateY(HP).translate(0.0304, 0.865 + k * Math.cos(G.rake), d(0.865) - 0.03 - k * Math.sin(G.rake)), X.bolt);
  // one long straight line from the head to the back axle, one loop under the motor
  both(K, SAINT_UP, 0.0138, NICKEL, 44, 10); both(K, SAINT_LOW, 0.0128, NICKEL, 44, 9);
  both(K, [[0.071, 0.803, 0.22], [0.055, 0.62, 0.42]], 0.0085, NICKEL, 6, 7); both(K, [[0.086, 0.655, -0.16], [0.074, 0.5, -0.138], [0.0735, 0.3, -0.11], [0.08, 0.225, -0.1]], 0.0095, NICKEL, 12, 7); both(K, [[0.09, 0.6, -0.28], [0.088, 0.28, -0.36]], 0.0085, NICKEL, 6, 7); for (const [y, z, x] of [[0.82, 0.26, 0.062], [0.615, -0.25, 0.089], [0.323, 0.25, 0.077], [0.222, -0.06, 0.08], [0.29, -0.4, 0.09]]) K.add(rod([-x, y, z], [x, y, z], 0.009, 7), NICKEL_D); welds(K, [[0.062, 0.82, 0.26], [0.088, 0.655, -0.16]], 0.0145);
  // tank: a riveted cell in the nose of the frame, cut short for the cylinder
  const cy = (z) => 0.77 + 0.319 * (z - 0.29), tk = dent(loft([[0.532, 0, 0.842, 0.034, 0.034, 1], [0.5, 0, 0.836, 0.066, 0.058, 0.9], [0.4, 0, 0.805, 0.08, 0.07, 0.86], [0.3, 0, 0.773, 0.079, 0.066, 0.86], [0.252, 0, 0.758, 0.062, 0.052, 0.9], [0.24, 0, 0.754, 0.03, 0.025, 1]], { seg: 30, sub: 5 }), number, 0.0015, 14), ts = new Skin([tk]); K.add(tk, NICKEL); for (const s of [1, -1]) ts.patch(K, A, [s * 0.4, 0.797, 0.375], [-s, 0, 0], 0.11, 0.05, s * 0.3, { nu: 12, nv: 6, chop: 0.5, t: 0.0008, lift: 0.0014, seed: number }); for (const z of [0.46, 0.31]) K.add(loft([[z, 0, cy(z), 0.0815, 0.0705, 0.86], [z - 0.014, 0, cy(z - 0.014), 0.0815, 0.0705, 0.86]], { seg: 28, sub: 1 }), br); K.add(turn([[0.02, 0], [0.024, 0.012], [0.018, 0.022], [0.001, 0.023]], 14, 'y').translate(0, 0.866, 0.385), br);
  // motor: one cylinder as big as the frame has room for, with its working parts on show. It hangs low, its case between the rails and bolted to them
  K.add(turn([[0.001, -0.062], [0.09, -0.062], [0.118, -0.05], [0.124, -0.036], [0.124, 0.036], [0.118, 0.05], [0.09, 0.062], [0.001, 0.062]], 34).translate(0, 0.33, 0.1), NICKEL_D); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; for (const s of [1, -1]) K.add(stud(0.007, 0.006).rotateY(s * HP).translate(s * 0.058, 0.33 + Math.cos(a) * 0.106, 0.1 + Math.sin(a) * 0.106), BRASS); }
  for (const s of [1, -1]) for (const [z, y] of [[0.158, 0.243], [0.05, 0.218]]) { K.add(rbox(0.036, 0.026, 0.03, 0.006, s * 0.064, y + 0.012, z), NICKEL_D); K.add(rod([s * 0.05, y, z], [s * 0.098, y, z], 0.0062, 7), M.steel); nut(K, [s * 0.0945, y, z], s, 0.0112, 0.008, BRASS); } // what it is bolted by
  K.add(turn([[0.05, 0.06], [0.088, 0.06], [0.0885, 0.0645], [0.084, 0.0672], [0.0675, 0.0672], [0.064, 0.071], [0.05, 0.071]], 34).translate(0, 0.33, 0.1), BRASS); for (let i = 0; i < 6; i++) { const a = (i + 0.35) * 1.0472; K.add(stud(0.0055, 0.005).rotateY(HP).translate(0.067, 0.33 + Math.cos(a) * 0.0762, 0.1 + Math.sin(a) * 0.0762), X.bolt); } // the housing of the main bearing
  K.add(turn([[0.06, 0], [0.058, -0.02], [0.04, -0.03], [0.001, -0.032]], 24).translate(-0.06, 0.345, 0.075), BRASS); for (let i = 0; i < 5; i++) K.add(stud(0.0045, 0.004).rotateY(-HP).translate(-0.0835, 0.345 + Math.cos(i * 1.2566) * 0.05, 0.075 + Math.sin(i * 1.2566) * 0.05), X.bolt); K.add(turn([[0.03, 0], [0.03, -0.018], [0.001, -0.02]], 14).translate(-0.06, 0.29, 0.155), BRASS); nut(K, [-0.0795, 0.29, 0.155], -1, 0.0125, 0.008, RUBBED);
  // the crankcase opens out into a square flange for it
  K.add(loft([[0.353, 0, 0.1, 0.054, 0.1, 0.8], [0.381, 0, 0.1, 0.0605, 0.123, 0.66], [0.411, 0, 0.1, 0.0625, 0.129, 0.6], [0.4215, 0, 0.1, 0.09, 0.136, 0.62], [0.429, 0, 0.1, 0.097, 0.139, 0.62]], { axis: 'y', seg: 32, sub: 2 }), NICKEL_D); for (const s of [1, -1]) for (const z of [0.2, 0.005]) { const p = [s * 0.071, 0.4225, z]; K.add(rod(p, [p[0], 0.407, z], 0.0062, 7), M.steel); nut(K, [p[0], 0.4175, z], [0, -1, 0], 0.0105, 0.009, BRASS); }
  const at = [0, 0.435, 0.1], tilt = 0.05, H = (x, y, z) => V(x, y, z).applyMatrix4(new THREE.Matrix4().makeRotationX(tilt)).add(V(...at)).toArray(), IRON = fin(0x2a2927, 0.6, 0.55, 0.4), HEAD = fin(0x3b3833, 0.52, 0.65, 0.4); pot(K, at, tilt, { hx: 0.142, hz: 0.19, h: 0.206, y0: 0.0155, fins: 11, low: 0.69, core: 0.585, foot: 0.138, f: IRON });
  { const r = 0.13, h = 0.206, p = 0.0182, q = [[0.001, h - 0.002], [0.142, h - 0.002], [0.144, h + 0.001], [0.144, h + 0.0085], [0.142, h + 0.011], [r * 0.86, h + 0.0118]]; for (let i = 0; i < 3; i++) { const y = h + 0.013 + i * p, R = r * (1 - i * 0.07); q.push([r * 0.74, y], [R, y + p * 0.12], [R, y + p * 0.42], [r * 0.74, y + p * 0.6]); } q.push([r * 0.72, h + p * 3.75], [r * 0.5, h + p * 4.2], [0.001, h + p * 4.25]); K.add(place(turn(q, 40, 'y').scale(0.62, 1, 1), ...at, tilt), HEAD); // the head: narrower, so it goes up between the tubes
    for (const s of [1, -1]) for (const z of [0.083, -0.083]) nut(K, H(s * 0.052, h + 0.0105, z * 1.2), [0, 1, tilt], 0.0088, 0.0085, BRASS); K.add(place(rbox(0.072, 0.028, 0.15, 0.012, 0, h + p * 4.25, 0), ...at, tilt), HEAD); }
  K.add(rbox(0.05, 0.036, 0.094, 0.009, -0.088, 0.397, 0.09), NICKEL_D); // what the pushrods stand in
  for (const z of [-0.05, 0.05]) { const a = H(0, 0.265, z), b = H(0, 0.325, z); coil(K, a, b, 0.017, 4, 0.004, M.steel); K.add(turn([[0.001, 0.006], [0.02, 0.004], [0.02, -0.002], [0.001, -0.003]], 12, 'y').translate(...b), BRASS);
    const g = [-0.097, 0.413, 0.09 + z * 0.46], t = [-0.0655, 0.7665, 0.1165 + z * 1.0], u = V(...t).sub(V(...g)).normalize(), on = (k) => V(...g).addScaledVector(u, k).toArray(); K.add(rod(g, t, 0.0062, 9), NICKEL); K.add(rod(on(0.02), on(0.292), 0.0088, 10), NICKEL_D); nut(K, on(0.001), u.toArray(), 0.0125, 0.016, BRASS); nut(K, on(0.288), u.toArray(), 0.0112, 0.012, BRASS);
    const e = H(0.022, 0.332, z * 0.85), w = V(...e).sub(V(t[0] - 0.006, t[1] + 0.0045, t[2])); K.add(rbox(w.length(), 0.012, 0.0145, 0.004).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), w.clone().normalize())).translate(e[0] - w.x / 2, e[1] - w.y / 2, e[2] - w.z / 2), NICKEL_D); K.add(turn([[0.0001, 0.011], [0.0065, 0.0095], [0.0085, 0.004], [0.0085, -0.004]], 9, 'y').translate(t[0], t[1] + 0.008, t[2]), RUBBED); }
  K.add(rbox(0.062, 0.045, 0.074, 0.01, ...H(-0.012, 0.288, 0), 0.05), NICKEL); K.add(rod(H(-0.036, 0.31, -0.055), H(-0.036, 0.31, 0.055), 0.0095, 10), M.steel); for (const z of [-0.02, 0.02]) K.add(turn([[0.0001, 0.02], [0.007, 0.0185], [0.009, 0.015], [0.009, 0.008], [0.0048, 0.006], [0.0048, -0.002], [0.0001, -0.002]], 10, 'y').translate(...H(-0.012, 0.3115, z)), RUBBED); // two grease cups
  // brass on the intake side, drip-feed oiler, copper lines
  K.add(rod(H(0.0, 0.232, -0.06), [0.0, 0.664, -0.14], 0.018, 10), BRASS); K.add(turn([[0.018, -0.005], [0.027, -0.005], [0.027, 0.004], [0.018, 0.006]], 14, 'z').translate(0, 0.6655, -0.045), BRASS); K.add(turn([[0.001, -0.045], [0.026, -0.043], [0.03, -0.02], [0.03, 0.02], [0.022, 0.03], [0.022, 0.055], [0.001, 0.058]], 18, 'y').translate(0, 0.654, -0.15), BRASS); K.add(turn([[0.014, 0], [0.024, -0.02], [0.038, -0.05], [0.034, -0.05], [0.02, -0.02], [0.01, 0]], 18, 'z').translate(0, 0.664, -0.17), BRASS);
  { const o = [0.074, 0.592, -0.098]; K.add(turn([[0.001, 0.03], [0.018, 0.028], [0.02, -0.02], [0.001, -0.024]], 14, 'y').translate(...o), M.glass); for (const y of [0.032, -0.026]) K.add(turn([[0.001, 0.006], [0.022, 0.005], [0.022, -0.005], [0.001, -0.006]], 14, 'y').translate(o[0], o[1] + y, o[2]), BRASS); K.add(rod([o[0], o[1] + 0.034, o[2]], [0.0885, 0.672, -0.106], 0.0058, 8), M.steel); clip(K, [0.0885, 0.683, -0.09], [0.0885, 0.672, -0.106], 0.0145, [0, 0.36, 1], M.cast);
    K.add(tube([[o[0], o[1] - 0.03, o[2]], [0.079, 0.5, -0.088], [0.066, 0.425, -0.062], [0.044, 0.397, -0.012]], 0.0045, 14, 6), COPPER); K.add(tube([[0.06, 0.275, 0.1], [0.084, 0.335, -0.03], [0.08, 0.4, -0.16]], 0.0045, 14, 6), COPPER); for (const [p, q] of [[[o[0], o[1] - 0.031, o[2]], [0, -1, 0]], [[0.0465, 0.3975, -0.018], [0.42, 0.08, -0.9]], [[0.083, 0.392, -0.142], [0.18, -0.3, 0.93]]]) nut(K, p, V(...q).normalize().toArray(), 0.0092, 0.012, BRASS); }
  // the oil cooler round the front tubes: out of the pump, up through it, and into the head
  { const [a, b] = cooler(K, SAINT_LOW, 0.0128, [[0.052, 0.15], [0.186, 0.281]], { f: COPPER }), T2 = [a, [a[0] + 0.022, a[1] - 0.012, a[2] - 0.045], [0.09, 0.722, 0.42], [0.0965, 0.728, 0.3], [0.099, 0.724, 0.23], [0.093, 0.697, 0.165], [0.068, 0.683, 0.125]], B2 = [b, [b[0] - 0.02, b[1] - 0.03, b[2] - 0.01], [-0.099, 0.41, 0.262], [-0.094, 0.33, 0.212], [-0.063, 0.292, 0.166]];
    for (const l of [T2, B2]) K.add(tube(l, 0.0052, 40, 7), COPPER); nut(K, [0.072, 0.684, 0.1285], [1, 0.2, 0.6], 0.0108, 0.013, BRASS); nut(K, [-0.066, 0.2935, 0.1705], [-0.45, 0.2, 0.8], 0.0108, 0.013, BRASS); for (const p of [[0.0965, 0.728, 0.3], [-0.099, 0.41, 0.262]]) { const u = p[0] > 0 ? [0.071, 0.802, 0.223] : [-0.0705, 0.4, 0.298]; K.add(rod(p, u, 0.0034, 6), M.steel); K.add(turn([[0.0052, -0.006], [0.0078, -0.006], [0.0078, 0.006], [0.0052, 0.006]], 10, 'z').translate(...p), BRASS); } }
  // separate gearbox and an open primary, spinning in the wind
  K.add(dent(loft([[-0.12, 0, 0.36, 0.055, 0.06, 0.8], [-0.16, 0, 0.365, 0.068, 0.078, 0.75], [-0.28, 0, 0.365, 0.066, 0.074, 0.75], [-0.33, 0, 0.355, 0.05, 0.05, 0.8]], { seg: 22, sub: 3 }), 2, 0.002, 14), NICKEL_D); K.add(turn([[0.0001, 0.018], [0.012, 0.017], [0.0145, 0.013], [0.0145, 0.004], [0.019, 0.003], [0.019, -0.004], [0.0001, -0.004]], 12, 'y').translate(0.022, 0.4245, -0.2), RUBBED);
  for (const [z, y, q, h] of [[0.1, 0.33, 0.05, 0.0325], [-0.21, 0.375, 0.084, 0.058]]) { // pulleys: turned, drilled, keyed to shafts that come out of the cases
    K.add(turn([[h - 0.012, 0.094], [q - 0.012, 0.094], [q - 0.01, 0.0885], [q + 0.0085, 0.0885], [q + 0.0085, 0.0905], [q, 0.0915], [q, 0.1085], [q - 0.01, 0.11], [q - 0.012, 0.103], [h - 0.012, 0.101], [h - 0.012, 0.094]], 32).translate(0, y, z), NICKEL); K.add(turn([[0.0001, 0.05], [0.017, 0.05], [0.017, 0.088], [0.023, 0.09], [0.023, 0.109], [0.015, 0.112], [0.0001, 0.112]], 18).translate(0, y, z), BRASS); nut(K, [0.111, y, z], 1, 0.0135, 0.008);
    for (let i = 0; i < 5; i++) K.add(turn([[0.0075, 0.1], [0.0075, 0.105], [0.0001, 0.106]], 7).translate(0, y + Math.cos(i * 1.2566) * h, z + Math.sin(i * 1.2566) * h), X.bolt); }
  belt(K, 0.1, [0.33, 0.1, 0.0502], [0.375, -0.21, 0.0842], 0.0155, 0.0048, M.rubber);
  K.add(rod([-0.03, 0.392, 0.2], [-0.03, 0.392, 0.286], 0.032, 16), M.dark); K.add(rod([-0.03, 0.392, 0.286], [-0.03, 0.392, 0.299], 0.023, 12), RUBBED); for (const z of [0.228, 0.274]) K.add(turn([[0.0318, -0.005], [0.0338, -0.005], [0.0338, 0.005], [0.0318, 0.005]], 18, 'z').translate(-0.03, 0.392, z), BRASS); { const w = H(0.05, 0.244, 0.09), u = V(0.45, 0.45, 0.77).normalize(), e = V(...w).addScaledVector(u, 0.04).toArray(); K.add(spark(w, u), fin(0xb9b0a0, 0.35)); K.add(tube([[-0.03, 0.42, 0.268], [-0.028, 0.5, 0.29], [0.004, 0.595, 0.318], [0.045, 0.668, 0.3], [e[0] + 0.012, e[1] + 0.012, e[2] + 0.02], e], 0.0045, 24, 6), fin(0x6a2a1a, 0.7)); }
  // one clean pipe, all the way out
  const pp = [H(-0.036, 0.236, 0.08), [-0.074, 0.675, 0.256], [-0.122, 0.618, 0.318], [-0.139, 0.48, 0.322], [-0.136, 0.28, 0.225], [-0.13, 0.225, 0.02], [-0.13, 0.27, -0.4], [-0.135, 0.33, -0.86]]; K.add(tube(pp, (t) => 0.0185 + 0.012 * sm((t - 0.62) * 3), 80, 12), { ...NICKEL, c: (x, y, z) => mix(0x6e4632, 0x938e82, clamp((0.35 - z) * 1.8, 0, 1)) }); openEnd(K, M, pp[7], [0, 0.13, -1], 0.03);
  { const q = new THREE.CatmullRomCurve3(pp.map((p) => V(...p))), a = q.getPointAt(0.03); K.add(turn([[0.018, -0.009], [0.0305, -0.009], [0.0305, -0.0045], [0.0238, -0.0035], [0.0238, 0], [0.0305, 0.001], [0.0305, 0.0055], [0.0238, 0.0065], [0.0238, 0.0105], [0.0185, 0.012]], 20, 'z').applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), q.getTangentAt(0.03))).translate(a.x, a.y, a.z), BRASS); } // the ribbed nut that holds it in the head
  for (const [t, r] of [[0.56, 0.0195], [0.86, 0.0295]]) clampOn(K, pp, r, t);
  chain(W, M, { x: -0.088, py: 0.37, pz: -0.22, ay: G.rr, az: G.wr, R: 0.105, q: 0.036 });
  saddle(K, M, 0.75, -0.42, { w: 0.11, len: 0.31, f: fin(0x6a3216, 0.58), drop: 0.11, base: NICKEL_D }); both(K, [[0.091, 0.71, -0.03], [0.07, 0.69, -0.12], [0.055, 0.655, -0.3], [0.05, 0.64, -0.5]], 0.009, NICKEL, 18, 7);
  S.add(tube([[-0.3, 0.83, 0.33], [-0.26, 0.85, 0.44], [-0.16, 0.95, 0.56], [-0.05, 0.995, 0.57], [0.05, 0.995, 0.57], [0.16, 0.95, 0.56], [0.26, 0.85, 0.44], [0.3, 0.83, 0.33]], 0.0112, 40, 8), NICKEL); for (const s of [1, -1]) S.add(tube([[s * 0.272, 0.842, 0.41], [s * 0.288, 0.835, 0.37], [s * 0.302, 0.83, 0.32]], (t) => 0.0155 + 0.0024 * ((t * 9) % 1), 36, 9), fin(0x6a3216, 0.62));
  for (const s of [1, -1]) { S.add(turn([[0.0112, -0.01], [0.0185, -0.01], [0.0185, 0.01], [0.0112, 0.01]], 12).translate(s * 0.03, 0.9955, 0.57), NICKEL_D); S.add(rod(F(s * 0.03, 0.676, -0.012), [s * 0.03, 0.99, 0.5715], 0.0095, 8), NICKEL_D); barEnd(S, M, s, [0.272, 0.842, 0.41], [0.302, 0.83, 0.32], [0.45, -0.9, 0]); }
  lampCan(L, M, 0, 0.862, 0.842, 0.048, true, false, 0.75); L.add(turn([[0.049, 0], [0.055, 0.006], [0.055, -0.012], [0.05, -0.018]], 24, 'z').translate(0, 0.862, 0.842), NICKEL); for (const s of [1, -1]) { const e = [s * 0.053, 0.862, 0.827]; for (const a of [0.487, 0.552]) { const x = F.x(a), b = F.front(a); L.add(turn([[0.013, -0.005], [0.0152, -0.005], [0.0152, 0.005], [0.013, 0.005]], 16, 'y').rotateX(0.0634 - G.rake).translate(...F(s * x, a, b)), BRASS); L.add(rod(F(s * (x + 0.007), a, b + 0.0125), e, 0.0046, 7), NICKEL); } L.add(rod([s * 0.04, e[1], e[2]], [s * 0.06, e[1], e[2]], 0.0052, 8), M.steel); nut(L, [s * 0.0575, e[1], e[2]], s, 0.0095, 0.007, BRASS); } gauge(S, M, 0, 1.0, 0.54, 0.028, 0.35);
  pegs(K, M, [0.205, 0.36, -0.2], [0.085, 0.28, -0.22]);
  // left lever: front brake. Right one: the clutch, along the frame with the throttle's cable
  bowden(R, 'S', M, [[0.163, 0.946, 0.563], [0.168, 0.9, 0.64], [0.13, 0.82, 0.69], F(0.1, 0.4, 0.014), F(0.0985, 0.335, -0.014), F(0.094, 0.27, -0.0345), F(0.0835, 0.2, F.back(0.2) - 0.0165), F(...stop)], { r: 0.004, kind: 'rise', w: (t, p) => 1 - sm((F.along(p.y, p.z) - 0.31) / 0.15) }); for (const [a, x, b] of [[0.27, 0.094, -0.0345], [0.2, 0.0835, F.back(0.2) - 0.0165]]) clip(L, F(F.x(a), a, F.back(a)), F(x, a, b), 0.0118, F.up, NICKEL_D);
  bowden(R, 'K', M, [[-0.163, 0.946, 0.563], [-0.14, 0.935, 0.63], [-0.068, 0.92, 0.585], [-0.034, 0.888, 0.42], [-0.057, 0.842, 0.26], [-0.088, 0.7785, 0.1], [-0.084, 0.75, -0.015], [-0.062, 0.768, -0.075], [-0.028, 0.77, -0.122], [-0.004, 0.75, -0.146], [0, 0.714, -0.15]], { r: 0.004, seg: 32, kind: 'turn', w: (t) => 1 - sm(t / 0.4) });
  bowden(R, 'K', M, [[-0.14, 0.963, 0.562], [-0.115, 0.95, 0.625], [-0.062, 0.905, 0.57], [-0.052, 0.876, 0.41], [-0.071, 0.835, 0.26], [-0.1, 0.7725, 0.1], [-0.1005, 0.695, -0.09], [-0.101, 0.61, -0.172], [-0.07, 0.522, -0.182]], { r: 0.004, seg: 32, kind: 'turn', w: (t) => 1 - sm(t / 0.4) }); K.add(rbox(0.03, 0.026, 0.028, 0.006, -0.06, 0.434, -0.226), NICKEL_D); pullArm(K, M, -0.068, [0.449, -0.226], [0.456, -0.186], [0.515, -0.184], [-0.077, 0.52, -0.142]);
  for (const [z, y, x] of [[0.41, 0.869, 0.044], [0.0, 0.7175, 0.0905]]) clip(K, [-x, y, z], [-x - 0.012, y + 0.012, z], 0.0145, [-0.05, 0.36, 1], NICKEL_D);
  K.add(rbox(0.034, 0.03, 0.02, 0.008, 0, 0.6, -0.545), NICKEL_D); K.add(turn([[0.001, -0.004], [0.013, -0.002], [0.014, 0.004]], 12, 'z').translate(0, 0.6, -0.557), M.tail); K.add(rod([-0.05, 0.635, -0.5], [0.05, 0.635, -0.5], 0.008, 7), NICKEL); K.add(rod([0, 0.635, -0.5], [0, 0.605, -0.54], 0.007, 6), NICKEL);
  const nm = numberMat(number, true); numPlate(K, grp, nm, [0.121, 0.56, -0.33], 1, NICKEL_D, 0.12, 0.11, number + 31, 0.03);
}

// ---- streamliner: a boat somebody taught to lean ------------------------------------
// a hole cut in sheet metal, seen from the side: squarer than an ellipse. oval: below 1 inside it; ovalAt: once round its edge
const oval = ({ cy, cz, ay, az }, y, z) => Math.abs((y - cy) / ay) ** 2.5 + Math.abs((z - cz) / az) ** 2.5, ovalAt = (u, ay, az) => { const e = (v) => Math.sign(v) * Math.abs(v) ** 0.8; return [e(Math.sin(u * 6.28319)) * ay, e(Math.cos(u * 6.28319)) * az]; };
// what makes a hole in a skin a made thing: its edge rolled over a wire, a riveted collar round it (wide), and walls going in (to x = deep).
// Rays from x = `from`, going `dir` along x, find the skin
function port(K, skin, from, dir, o, { lip, f, wide = 0.02, n = 10, deep = null, well }) {
  const N = 32, at = (u, out, lift) => { const [y, z] = ovalAt(u, o.ay + out, o.az + out); skin.lift = lift; const p = skin.hit(V(from, o.cy + y, o.cz + z), V(dir, 0, 0)); return p ? p.toArray() : [from ? -dir * 0.1 : dir * 0.11, o.cy + y, o.cz + z]; };
  K.add(tube(Array.from({ length: N + 1 }, (_, i) => at(i / N, 0, lip * 0.25)), lip, N, 6), f); const R = [[0, 0.002], [wide * 0.92, 0.002], [wide, -0.001]]; K.add(sheet((u, v) => at(u, ...R[Math.round(v * 2)]), N, 2), f);
  if (deep !== null) K.add(sheet((u, v) => { const p = at(u, 0, 0); return [p[0] + (deep - p[0]) * v, p[1], p[2]]; }, N, 1), well);
  for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n, wide * 0.55, 0.002); K.add(rivet(0.0046).rotateY(-dir * HP).translate(...p), X.bolt); }
}
const rivet = (r) => turn([[0.0005, r * 0.8], [r * 0.85, r * 0.45], [r, -0.001]], 6, 'z');
// a painted line laid on a skin, through points seen from the side s
function stripe(K, skin, f, s, pts, n = 6) { skin.lift = 0.0004; const o = []; for (let i = 0; i + 1 < pts.length; i++) for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, p = skin.hit(V(s * 0.6, pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t), V(-s, 0, 0)); if (p) o.push(p.toArray()); } K.add(tube(o, 0.0021, o.length * 2, 5), f); }
// a toothed belt from a pulley on the end of the shaft the back arm turns on, so it stays as tight when the wheel moves
function regentBelt(K, W, M, G, alu) {
  const x = -0.1105, [, py, pz] = G.armP, at = (T, p, seg, y, z, f) => T.add(turn(p.map(([q, h]) => [q, x + h]), seg).translate(0, y, z), f), R0 = 0.037, R1 = 0.092;
  K.add(turn([[0.001, -0.02], [0.05, -0.024], [0.05, -0.07], [0.043, -0.078], [0.021, -0.08], [0.021, -0.0985]], 26).translate(0, py, pz + 0.004), M.cast); K.add(turn([[0.001, 0.02], [0.05, 0.024], [0.05, 0.07], [0.043, 0.078], [0.021, 0.08], [0.021, 0.125]], 26).translate(0, py, pz + 0.004), M.cast); // the gearbox ends in this: the shaft's two bearings
  at(W, [[0.013, 0.012], [R0 + 0.007, 0.012], [R0 + 0.007, 0.0102], [R0, 0.0098], [R0, -0.0098], [R0 + 0.007, -0.0102], [R0 + 0.007, -0.012], [0.013, -0.012]], 26, py, pz, M.steel);
  at(W, [[R1 - 0.012, 0.0115], [R1 + 0.005, 0.0115], [R1, 0.0098], [R1, -0.0098], [R1 + 0.005, -0.0115], [R1 - 0.012, -0.0115], [R1 - 0.014, -0.004], [0.036, 0.001], [0.034, -0.0085], [0.012, -0.0095]], 44, G.rr, G.wr, alu); at(W, [[0.04, 0.06], [0.034, 0.052], [0.034, 0.012], [R1 - 0.012, 0.006], [R1 - 0.012, 0.0115]], 28, G.rr, G.wr, M.cast);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; W.add(turn([[0.0001, 0], [0.0125, 0]].map(([q, h]) => [q, x - 0.0024 + h]), 12).translate(0, G.rr + Math.sin(a) * 0.057, G.wr + Math.cos(a) * 0.057), fin(0x080706, 1)); if (i < 5) nut(W, [x - 0.0085, G.rr + Math.sin(a * 1.4 + 0.3) * 0.0255, G.wr + Math.cos(a * 1.4 + 0.3) * 0.0255], -1, 0.0058, 0.004); }
  belt(W, x, [py, pz, R0], [G.rr, G.wr, R1], 0.019, 0.0052, fin(0x1b1a18, 0.85));
}
function buildRegent(R, grp, mat, M, number) {
  const { K, S, L, A: W } = R, G = CUSTOMS.regent.rig, r = rng(number), P = M.gilt ? M.paint : { ...M.paint, c: mix(M.paint.c, 0xd2cdbb, 0.38), p: 0.55, rust: 0.1, m: 0.35, r: 0.42 }, gold = fin(0x8a6c34, 0.4, 0.85, 0.25), alu = fin(0x9a9a96, 0.34, 0.92, 0.18), cop = fin(0x9a5a34, 0.36, 0.92, 0.22), tan = fin(0x8a5a2e, 0.62);
  // lower hull runs forward either side of the front wheel. It is a shell: the motor looks out of a hole in each flank, and the axle out of one in each arm
  const EY = 0.342, EZ = 0.1, eng = { cy: EY, cz: EZ, ay: 0.093, az: 0.122 }, eye = { cy: G.rf, cz: G.wf, ay: 0.064, az: 0.058 }, inside = (o) => (x, y, z) => (Math.abs(x) < 0.05 ? 1 : oval(o, y, z) - 1);
  const hull = dent(loft([[-0.5, 0, 0.325, 0.07, 0.084, 0.64], [-0.42, 0, 0.332, 0.14, 0.12, 0.54], [-0.1, 0, 0.336, 0.18, 0.135, 0.46], [0.1, 0, 0.336, 0.185, 0.136, 0.46], [0.3, 0, 0.336, 0.186, 0.136, 0.46], [0.6, 0, 0.336, 0.182, 0.134, 0.48]], { seg: 44, sub: 6 }), number, 0.0025, 8, [[0.18, 0.4, -0.3, 0.06, 0.012], [-0.18, 0.36, 0.44, 0.06, 0.013]]), hs = new Skin([hull]); K.add(cut(hull, inside(eng)), P);
  for (const s of [1, -1]) {
    const pod = dent(loft([[0.52, s * 0.148, 0.34, 0.036, 0.13, 0.5], [0.72, s * 0.148, 0.342, 0.036, 0.129, 0.52], [0.9, s * 0.146, 0.345, 0.034, 0.118, 0.58], [1.02, s * 0.143, 0.345, 0.031, 0.1, 0.66], [1.12, s * 0.139, 0.345, 0.024, 0.068, 0.8], [1.18, s * 0.136, 0.345, 0.013, 0.032, 0.95], [1.195, s * 0.134, 0.345, 0.004, 0.01, 1]], { seg: 28, sub: 6 }), number + s, 0.002, 9, s > 0 ? [[0.18, 0.4, 0.8, 0.05, 0.01]] : []), ps = new Skin([pod]); K.add(cut(pod, inside(eye)), P);
    port(K, hs, s * 0.6, -s, eng, { lip: 0.0075, f: alu, wide: 0.024, n: 12, deep: s * 0.119, well: M.dark }); port(K, ps, s * 0.6, -s, eye, { lip: 0.0055, f: alu, wide: 0.022, n: 10, deep: s * 0.114, well: M.dark }); port(K, ps, 0, s, eye, { lip: 0.0045, f: alu, wide: 0.014, n: 0 });
    stripe(K, ps, gold, s, [[0.445, 0.6], [0.446, 0.8], [0.436, 0.92]]); for (const l of [[[0.415, -0.42], [0.435, -0.24], [0.44, -0.08]], [[0.442, 0.27], [0.444, 0.4], [0.445, 0.56]]]) stripe(K, hs, gold, s, l); hs.bead(K, X.weld, [[s * 0.6, 0.27, 0.52], [s * 0.6, 0.36, 0.52], [s * 0.6, 0.44, 0.52]], [-s, 0, 0], 0.003);
    hs.lift = 0; for (let i = 0; i < 10; i++) { const p = hs.hit(V(s * 0.6, 0.458 - (i ? 0 : 0.012), -0.38 + i * 0.1), V(-s, 0, 0)); if (p) K.add(rivet(0.0052).rotateX(-0.7).rotateY(s * HP).translate(...p.toArray()), X.bolt); }
    // front axle: a cast box that slides between two bars inside the arm, as on a locomotive, with a spring on its head. The wheel swivels on a kingpin inside the hub
    for (const e of [1, -1]) K.add(rod([s * 0.142, 0.268, G.wf + e * 0.045], [s * 0.142, 0.424, G.wf + e * 0.045], 0.0065, 8), M.chrome); coil(K, [s * 0.142, 0.39, G.wf], [s * 0.142, 0.428, G.wf], 0.0155, 2.5, 0.004, X.bolt);
    L.add(rbox(0.05, 0.062, 0.046, 0.008, s * 0.142, G.rf, G.wf), M.cast); L.add(turn([[0.001, 0.056], [0.007, 0.055], [0.0075, 0.04], [0.021, 0.038], [0.021, 0.03]], 10, 'y').translate(s * 0.142, G.rf, G.wf), M.steel); L.add(rbox(0.054, 0.007, 0.05, 0.002, s * 0.142, G.rf - 0.024, G.wf), X.bolt);
    L.add(turn([[0.001, 0.198], [0.008, 0.197], [0.01, 0.191], [0.01, 0.182], [0.019, 0.182], [0.019, 0.17], [0.027, 0.169], [0.027, 0.165], [0.001, 0.164]].map(([q, h]) => [q, s * h]), 6).translate(0, G.rf, G.wf), X.bolt); L.add(turn([[0.018, 0.06], [0.018, 0.17]].map(([q, h]) => [q, s * h]), 12).translate(0, G.rf, G.wf), M.steel);
    L.add(turn([[0.044, 0.087], [0.0465, 0.09], [0.044, 0.0945], [0.0385, 0.096], [0.04, 0.1], [0.037, 0.1045], [0.031, 0.106], [0.03, 0.11], [0.018, 0.113]].map(([q, h]) => [q, s * h]), 20).translate(0, G.rf, G.wf), M.rubber);
  }
  // steering: an arm on the hub, and a rod back through the bulkhead to the foot of the column
  // It stays under the callipers of a better brake, and runs inwards behind the tyre, so that at full lock it touches neither tyre nor arm
  { const y = G.rf - 0.1, z = G.wf - 0.07, ye = 0.3; for (const s of [1, -1]) L.add(turn([[0.018, 0.0795], [0.044, 0.0795], [0.047, 0.081], [0.047, 0.0865], [0.044, 0.088], [0.018, 0.088]].map(([q, h]) => [q, s * h]), 22).translate(0, G.rf, G.wf), M.steel);
    L.add(tube([[0.084, G.rf - 0.03, G.wf - 0.012], [0.0865, G.rf - 0.066, G.wf - 0.036], [0.088, y + 0.004, z + 0.004]], (t) => 0.0105 - 0.003 * t, 8, 8), M.steel); L.add(turn([[0.001, 0.014], [0.0085, 0.012], [0.0125, 0.004], [0.0125, -0.005], [0.007, -0.013], [0.001, -0.014]], 10, 'y').translate(0.088, y, z), M.rubber); L.add(rod([0.088, y, z], [0.055, ye, 0.572], 0.0065, 7), alu);
    K.add(turn([[0.001, 0.0015], [0.043, 0.0015]], 24, 'z').translate(0.055, ye, 0.6), M.dark); K.add(turn([[0.041, 0], [0.042, 0.005], [0.046, 0.007], [0.051, 0.004], [0.052, -0.002]], 24, 'z').translate(0.055, ye, 0.6), alu); }
  // upper body: open-nosed barrel that tapers back into the seat
  const U = (g) => [[0.62, 0, 0.735, 0.158 + g, 0.15 + g, 0.86], [0.5, 0, 0.732, 0.176 + g, 0.162 + g, 0.8], [0.26, 0, 0.71, 0.184 + g, 0.158 + g, 0.74], [0, 0, 0.665, 0.172 + g, 0.135 + g, 0.7], [-0.26, 0, 0.605, 0.15 + g, 0.112 + g, 0.7], [-0.46, 0, 0.562, 0.122 + g, 0.09 + g, 0.74], [-0.56, 0, 0.545, 0.085 + g, 0.06 + g, 0.82]];
  const top = dent(cut(loft(U(0), { seg: 48, sub: 6 }), (x, y, z) => 0.56 - z), number, 0.0025, 8, [[-0.18, 0.76, 0.3, 0.06, 0.013]]), us = new Skin([top]); K.add(top, P);
  const line = (z) => (z > 0.12 ? 9 : 0.66 + 0.2 * z + 0.05 * sm((z + 0.1) * 5)); K.add(dent(thick(cut(loft(U(0.008), { seg: 48, sub: 9 }), (x, y, z) => Math.min(y - line(z) + (0.012 - Math.abs(((z * 26) % 1 + 1) % 1 - 0.5) * 0.008), z + 0.545)), 0.012), 3, 0.0025, 20), { ...tan, c: (x, y, z) => { const q = Math.abs(((z * 26 + Math.abs(x) * 5) % 1 + 1) % 1 - 0.5); return mix(0xa87240, 0x4a2c14, q < 0.07 ? 0.75 : 0.12 + noise3(x * 30, y * 30, z * 30) * 0.3); } });
  // what carries it: a wedge of tube a side, closed at the nose, with the hull hung under it and the body strapped on top; a cast pillar round the steering
  // column, the head of the motor's own casting amidships, and at the back a saddle and two stays
  { const deck = (x, z) => { hs.lift = 0; return hs.hit(V(x, 1.2, z), V(0, -1, 0)).y; }, belly = (x, z) => { us.lift = 0; return us.hit(V(x, 0.3, z), V(0, 1, 0)).y; }, X0 = 0.102, lo = (z) => deck(X0, z) + 0.0095, up = (z) => belly(X0, z) - 0.0105;
    for (const s of [1, -1]) {
      const x = s * X0, jy = (lo(-0.3) + up(-0.3)) / 2, end = [x, jy, -0.335]; K.add(tube([end, [x, lo(-0.24), -0.24], [x, lo(-0.1), -0.1], [x, lo(0.12), 0.12], [x, lo(0.32), 0.32], [x, lo(0.45), 0.45], [x, lo(0.45) + 0.018, 0.492], [x, up(0.45) - 0.02, 0.497], [x, up(0.45), 0.455], [x, up(0.32), 0.32], [x, up(0.12), 0.12], [x, up(-0.08), -0.08], [x, up(-0.22), -0.22], end], 0.0105, 64, 7), alu);
      K.add(rbox(0.014, 0.034, 0.05, 0.004, x, jy - 0.006, -0.342), M.cast); K.add(turn([[0.001, 0.017], [0.0075, 0.015], [0.0085, 0.006]].map(([q, h]) => [q, s * h]), 6).translate(x, jy, -0.346), X.bolt);
      const Z = [0.45, 0.37, 0.29, 0.21, 0.13, 0.05, -0.03, -0.11]; for (let i = 0; i + 1 < Z.length; i++) K.add(rod([x, (i % 2 ? up : lo)(Z[i]), Z[i]], [x, (i % 2 ? lo : up)(Z[i + 1]), Z[i + 1]], 0.0068, 7), alu);
      for (const z of [0.33, 0.17, -0.07, -0.19]) for (const [on, at, e] of [[deck, lo(z), 1], [belly, up(z), -1]]) { // straps over the tube, riveted through the skin
        const foot = (d) => [x + d, on(x + d, z) + e * 0.002], w = [foot(-0.029), foot(-0.013), [x - 0.0115, at + e * 0.004], [x - 0.0065, at + e * 0.0105], [x, at + e * 0.0125], [x + 0.0065, at + e * 0.0105], [x + 0.0115, at + e * 0.004], foot(0.013), foot(0.029)]; K.add(thick(sheet((u, v) => { const [p, q] = w[Math.round(u * 8)]; return [p, q, z + (v - 0.5) * 0.017]; }, 8, 1), 0.0015 * e), X.bolt); for (const d of [-0.021, 0.021]) { const [p, q] = foot(d); K.add(rivet(0.0045).rotateX(-e * HP).translate(p, q + e * 0.001, z), X.bolt); } }
      for (const z of [0.41, 0.09]) { const a = lo(z) + 0.004, b = up(z) - 0.004; K.add(rbox(0.004, b - a, 0.052, 0.0018, x + s * 0.0125, (a + b) / 2, z), X.plate); for (const y of [a + 0.007, b - 0.007]) for (const e of [1, -1]) K.add(rivet(0.0045).rotateY(s * HP).translate(x + s * 0.0148, y, z + e * 0.018), X.bolt); }
      K.add(tube([[s * 0.175, 0.372, -0.372], [s * 0.17, 0.43, -0.395], [s * 0.138, 0.495, -0.43], [s * 0.112, 0.545, -0.45]], 0.0105, 12, 8), alu); for (const [y, z, w] of [[0.372, -0.372, 0.184], [0.54, -0.448, 0.12]]) K.add(turn([[0.001, 0.008], [0.013, 0.006], [0.015, -0.008]].map(([q, h]) => [q, s * h]), 6).translate(s * w, y, z), X.bolt);
    }
    const pillar = (z, w, l, n) => { const a = deck(0, z) - 0.004, b = belly(0, z) + 0.004, m = (a + b) / 2, h = b - a; K.add(loft([[a, 0, z, w, l, 0.5], [a + 0.009, 0, z, w * 0.98, l * 0.98, 0.5], [a + 0.016, 0, z, w * 0.72, l * 0.76, 0.6], [m, 0, z, w * 0.62, l * 0.68, 0.65], [b - 0.016, 0, z, w * 0.72, l * 0.76, 0.6], [b - 0.009, 0, z, w * 0.98, l * 0.98, 0.5], [b, 0, z, w, l, 0.5]], { axis: 'y', seg: 28, sub: 2 }), M.cast); for (let i = 0; i < n; i++) { const c = (i / n) * 6.283 + 0.4; K.add(stud(0.006, 0.005).rotateX(-HP).translate(Math.cos(c) * w * 0.86, a + 0.0095, z + Math.sin(c) * l * 0.86), X.bolt); } };
    pillar(0.41, 0.062, 0.062, 6); pillar(0.1, 0.075, 0.105, 8); K.add(loft([[-0.46, 0, 0.462, 0.05, 0.016, 0.6], [-0.42, 0, 0.466, 0.075, 0.028, 0.55], [-0.3, 0, 0.478, 0.08, 0.026, 0.55], [-0.26, 0, 0.482, 0.06, 0.014, 0.6]], { seg: 20, sub: 2 }), M.cast); }
  // machined nose ring, lamp and grille down inside
  K.add(turn([[0.15, 0.62], [0.164, 0.632], [0.174, 0.625], [0.182, 0.56], [0.186, 0.5], [0.182, 0.498], [0.176, 0.56], [0.158, 0.6]], 44, 'z').scale(1.025, 0.975, 1).translate(0, 0.735, 0), alu); K.add(turn([[0.001, 0.47], [0.16, 0.47]], 30, 'z').translate(0, 0.735, 0), M.dark); for (let i = -4; i <= 4; i++) { const h = Math.sqrt(1 - (i / 5.2) ** 2) * 0.145; K.add(rbox(h * 2, 0.007, 0.012, 0.002, 0, 0.735 + i * 0.028, 0.535), X.plate); } lampCan(K, M, 0, 0.74, 0.578, 0.074, true, false); K.add(turn([[0.074, 0.58], [0.082, 0.588], [0.082, 0.57]], 26, 'z').translate(0, 0.74, 0), alu);
  for (const s of [1, -1]) { stripe(K, us, gold, s, [[0.79, 0.48], [0.775, 0.26], [0.71, 0], [0.63, -0.3], [0.585, -0.48]]); stripe(K, us, gold, s, [[0.66, 0.48], [0.63, 0.26], [0.6, 0], [0.555, -0.3]]); us.patch(K, M.dark, [s * 0.6, 0.755, 0.39], [-s, 0, 0], 0.17, 0.052, 0, { nu: 12, nv: 6, chop: 0.6, t: 0.001, lift: 0.001 }); }
  hs.patch(K, X.plate, [-0.6, 0.335, -0.26], [1, 0, 0], 0.16, 0.12, 0.1, { bolt: X.bolt, seed: number }); for (const [x, z] of [[-0.05, 0.4], [0.05, 0.4], [0, 0.31]]) gauge(K, M, x, 0.878 - (0.4 - z) * 0.05, z, 0.026, 0.12);
  const iron = fin(0x6d6962, 0.52, 0.85, 0.4), zinc = fin(0x8b867b, 0.44, 0.88, 0.35);
  // the motor lies on its side: a cylinder out of each flank, standing on its crankcase at the bottom of the well with air all round
  for (const s of [1, -1]) {
    const x = (v) => v.map(([q, h]) => [q, s * h]), hx = s * 0.243; K.add(sheet((u, v) => { const [cy, cz] = ovalAt(u, eng.ay * v, eng.az * v); return [s * 0.1195, EY + cy, EZ + cz]; }, 36, 2), M.cast); K.add(turn(x([[0.09, 0.118], [0.088, 0.128], [0.066, 0.13]]), 28).translate(0, EY, EZ), M.cast); for (let i = 0; i < 4; i++) { const a = 0.785 + i * HP; K.add(turn(x([[0.001, 0.014], [0.008, 0.012], [0.008, 0]]), 6).translate(s * 0.128, EY + Math.sin(a) * 0.081, EZ + Math.cos(a) * 0.081), X.bolt); }
    barrel(K, [s * 0.122, EY, EZ], { roll: -s * HP, r: 0.069, h: 0.106, fins: 7, f: iron, head: alu });
    for (const e of [1, -1]) { K.add(rod([s * 0.12, EY + 0.071, EZ + e * 0.036], [s * 0.264, EY + 0.069, EZ + e * 0.036], 0.0062, 8), M.chrome); K.add(turn(x([[0.0062, 0.142], [0.0095, 0.139], [0.0095, 0.122]]), 8).translate(0, EY + 0.071, EZ + e * 0.036), M.rubber); }
    K.add(dent(loft([[0.258, -s * EZ, EY + 0.002, 0.08, 0.071, 0.68], [0.263, -s * EZ, EY + 0.002, 0.089, 0.079, 0.68], [0.268, -s * EZ, EY + 0.002, 0.083, 0.073, 0.68], [0.292, -s * EZ, EY + 0.002, 0.084, 0.074, 0.7], [0.307, -s * EZ, EY + 0.002, 0.074, 0.063, 0.74], [0.314, -s * EZ, EY + 0.002, 0.05, 0.04, 0.85]], { seg: 30, sub: 2 }).rotateY(s * HP), 2, 0.0012, 12), fin(0xa3a29d, 0.2, 0.96, 0.12));
    for (let i = -2; i <= 2; i++) K.add(rbox(0.018, 0.0055, [0.142, 0.138, 0.118][Math.abs(i)], 0.0022, s * [0.3125, 0.312, 0.3095][Math.abs(i)], EY + 0.002 + i * 0.0205, EZ), alu); for (const e of [-1, 1]) K.add(turn(x([[0.001, 0.012], [0.006, 0.0105], [0.006, 0.003], [0.0078, 0.002], [0.0078, -0.006]]), 6).translate(s * 0.31, EY + 0.0122, EZ + e * 0.044), X.bolt);
    // breathing in: an elbow off the back of the head up to a carburettor tied to the frame, its mouth open to the rear
    const flange = (y, z, e) => { K.add(turn([[0.026, 0], [0.034, 0], [0.034, 0.009], [0.026, 0.01]].map(([q, h]) => [q, e * h]), 12, 'z').translate(hx, y, z), M.cast); for (const w of [1, -1]) K.add(turn([[0.001, 0.02], [0.0035, 0.019], [0.0035, 0.015], [0.0075, 0.0145], [0.0075, 0.008]].map(([q, h]) => [q, e * h]), 6, 'z').translate(hx + w * 0.021, y + w * 0.021, z), X.bolt); };
    flange(EY + 0.02, EZ - 0.084, -1); K.add(tube([[hx, EY + 0.02, EZ - 0.06], [hx - s * 0.002, EY + 0.025, EZ - 0.094], [s * 0.225, EY + 0.066, EZ - 0.115], [s * 0.196, 0.452, -0.034], [s * 0.185, 0.482, -0.04]], 0.0165, 18, 10), alu);
    const cx = s * 0.184, cz = -0.04; K.add(turn([[0.001, 0.47], [0.024, 0.47], [0.024, 0.477], [0.019, 0.48], [0.019, 0.486], [0.024, 0.49], [0.024, 0.523], [0.017, 0.528], [0.017, 0.544], [0.0195, 0.545], [0.0195, 0.553], [0.006, 0.558], [0.001, 0.558]], 14, 'y').translate(cx, 0, cz), zinc); K.add(turn([[0.013, -0.02], [0.018, -0.024], [0.0185, -0.045], [0.026, -0.062], [0.0275, -0.0625], [0.021, -0.045], [0.0205, -0.02]], 16, 'z').translate(cx, 0.506, cz), alu); K.add(turn([[0.001, -0.046], [0.0185, -0.046]], 14, 'z').translate(cx, 0.506, cz), M.dark);
    K.add(rod([s * 0.1, 0.497, cz - 0.004], [cx, 0.501, cz - 0.004], 0.0055, 6), X.bolt); line(K, M, [[cx, 0.556, cz], [cx * 0.99, 0.585, cz + 0.004], [s * 0.168, 0.605, cz + 0.03], [s * 0.15, 0.612, cz + 0.07]], { seg: 10, r: 0.0036, ends: [1, 0] });
    // and out: copper goes forward, loops under itself and runs home along the keel, hung from the hull on two straps
    flange(EY - 0.008, EZ + 0.084, 1); const pts = [[hx, EY - 0.008, EZ + 0.066], [hx, EY - 0.009, 0.29], [s * 0.236, 0.315, 0.38], [s * 0.223, 0.262, 0.405], [s * 0.213, 0.215, 0.365], [s * 0.207, 0.2, 0.26], [s * 0.205, 0.199, -0.1], [s * 0.2, 0.21, -0.56]]; K.add(tube(pts, 0.0235, 70, 12), { ...cop, c: (x, y, z) => mix(0x8e5028, 0x6a5a4c, clamp((0.05 - z) * 1.8, 0, 1)) }); openEnd(K, M, pts[7], [0, 0.03, -1], 0.0235); for (const t of [0.06, 0.6, 0.86]) clampOn(K, pts, 0.0235, t);
    for (const [z, y] of [[-0.09, 0.2], [-0.36, 0.206]]) K.add(tube([[s * 0.205, y + 0.022, z], [s * 0.192, y + 0.045, z], [s * 0.168, y + 0.07, z], [s * 0.15, y + 0.09, z]], 0.006, 6, 6), X.bolt);
    // the back arm: a deep box with a round eye. It turns on a shaft that comes out of the hull's tail, between the hull and a forged plate bolted to its flank
    const [, py, pz] = G.armP, I = (X0, a, b) => [X0, a, b]; W.add(turn(x([[0.015, 0.1245], [0.053, 0.1245], [0.058, 0.129], [0.058, 0.1475], [0.053, 0.153], [0.015, 0.153]]), 30).translate(0, py, pz), P); W.add(turn(x([[0.0435, 0.1525], [0.047, 0.1552], [0.0505, 0.1525]]), 30).translate(0, py, pz), alu);
    W.add(loft([[G.wr - 0.046, s * 0.1385, G.rr, 0.012, 0.03, 0.6], [G.wr + 0.02, s * 0.1385, G.rr, 0.0138, 0.038, 0.5], [-0.74, s * 0.1385, 0.3425, 0.0142, 0.044, 0.46], [pz - 0.02, s * 0.1385, py, 0.0142, 0.054, 0.5]], { seg: 20, sub: 3 }), P);
    K.add(forged(I, [[py, pz, 0.039], [0.374, -0.368, 0.021], [0.303, -0.372, 0.02]], s * 0.1605, 0.012), M.cast); nut(K, [s * 0.1665, py, pz], s, 0.021, 0.014); K.add(turn(x([[0.021, 0.1665], [0.028, 0.1665], [0.028, 0.169], [0.021, 0.169]]), 18).translate(0, py, pz), M.steel); K.add(turn(x([[0.0145, 0.05], [0.0145, 0.166]]), 14).translate(0, py, pz), M.steel);
    for (const [y, z] of [[0.374, -0.368], [0.303, -0.372], [0.341, -0.425]]) { K.add(turn(x([[0.0125, 0.128], [0.0125, 0.1555]]), 10).translate(0, y, z), M.steel); if (y < 0.37) nut(K, [s * 0.1665, y, z], s, 0.0105, 0.007); }
    // its axle goes through the hub, both arms and an upright slot at the foot of the stays: the wheel goes up and down in that, under a spring, as the front one does
    W.add(turn(x([[0.044, 0.1518], [0.044, 0.1535], [0.02, 0.1545]]), 22).translate(0, G.rr, G.wr), M.steel); W.add(rbox(0.018, 0.032, 0.034, 0.004, s * 0.162, G.rr, G.wr), M.cast); W.add(turn(x([[0.0105, 0.05], [0.0105, 0.2]]), 14).translate(0, G.rr, G.wr), M.steel); W.add(turn(x([[0.012, 0.171], [0.026, 0.171], [0.026, 0.1745], [0.012, 0.1745]]), 18).translate(0, G.rr, G.wr), M.steel); nut(W, [s * 0.1745, G.rr, G.wr], s, 0.0205, 0.015); W.add(turn(x(s > 0 ? [[0.019, 0.066], [0.019, 0.1255]] : [[0.019, 0.118], [0.019, 0.1255]]), 14).translate(0, G.rr, G.wr), M.steel);
    W.add(rod([s * 0.1385, G.rr, G.wr - 0.04], [s * 0.1385, G.rr, G.wr - 0.078], 0.0052, 7), M.steel); nut(W, [s * 0.1385, G.rr, G.wr - 0.046], [0, 0, -1], 0.0105, 0.007);
    for (const e of [1, -1]) K.add(rbox(0.009, 0.118, 0.0095, 0.002, s * 0.162, G.rr + 0.013, G.wr + e * 0.0225), M.cast); K.add(rbox(0.013, 0.013, 0.058, 0.003, s * 0.162, G.rr - 0.049, G.wr), M.cast); K.add(rbox(0.017, 0.017, 0.062, 0.004, s * 0.162, G.rr + 0.077, G.wr), M.cast); coil(K, [s * 0.162, G.rr + 0.02, G.wr], [s * 0.162, G.rr + 0.068, G.wr], 0.0125, 3, 0.0035, X.bolt);
    K.add(tube([[s * 0.11, 0.55, -0.4], [s * 0.13, 0.503, -0.62], [s * 0.161, G.rr + 0.076, G.wr + 0.024]], 0.0145, 18, 9), alu);
    K.add(rbox(0.012, 0.07, 0.04, 0.004, s * 0.182, 0.33, -0.195), alu);
  }
  const fd = dent(guard(G.rr, G.wr, 0.39, 0.092, -1.75, 0.75, 0.05), number, 0.002, 10); K.add(thick(fd, 0.004), P); new Skin([fd]).patch(K, gold, [0, 1.4, G.wr - 0.05], [0, -1, 0], 0.014, 0.5, 0, { nu: 3, nv: 22, chop: 0, t: 0.0006, lift: 0.0012 }); both(K, [[0.0965, 0.648, -1.134], [0.103, 0.615, -1.11], [0.138, 0.51, -1.022], [0.161, G.rr + 0.078, G.wr - 0.022]], 0.0085, alu, 12, 7); for (const s of [1, -1]) nut(K, [s * 0.1, 0.636, -1.126], s, 0.0125, 0.008);
  regentBelt(K, W, M, G, alu);
  K.add(tube([[-0.094, 0.58, -0.485], [-0.106, 0.64, -0.518], [-0.103, 0.72, -0.56], [0, 0.755, -0.575], [0.103, 0.72, -0.56], [0.106, 0.64, -0.518], [0.094, 0.58, -0.485]], 0.0125, 26, 9), alu); // the loop behind the seat
  for (const s of [1, -1]) { S.add(tube([[s * 0.12, 0.79, 0.42], [s * 0.2, 0.795, 0.41], [s * 0.31, 0.785, 0.36]], 0.0125, 14, 8), M.steel); S.add(tube([[s * 0.21, 0.795, 0.405], [s * 0.26, 0.791, 0.386], [s * 0.315, 0.785, 0.358]], (t) => 0.0165 + 0.0025 * ((t * 10) % 1), 40, 9), fin(0x5a3418, 0.66)); S.add(tube([[s * 0.2, 0.79, 0.425], [s * 0.25, 0.787, 0.445], [s * 0.31, 0.78, 0.42]], 0.0055, 8, 6), alu); line(S, M, [[s * 0.203, 0.789, 0.428], [s * 0.188, 0.782, 0.44], [s * 0.176, 0.766, 0.43], [s * 0.166, 0.755, 0.405]], { seg: 8, ends: [1, 0] }); }
  pegs(K, M, [0.25, 0.345, -0.195], [0.175, 0.33, -0.195]); K.add(rbox(0.1, 0.022, 0.02, 0.008, 0, 0.545, -1.255, 0.9), M.dark); K.add(rbox(0.084, 0.014, 0.012, 0.004, 0, 0.545, -1.267, 0.9), M.tail);
  decals(grp, numberMat(number, true), 0.12, [1, -1].map((s) => [s * 0.1885, 0.345, 0.425 + (s < 0 ? 0.015 : 0), 0, s * HP, s * 0.03]));
}

// ---- the electric one: no engine note, no apology --------------------------------------
const GLOW = fin(0x8fd8ff, 0.3, 0, 0, 2.2);
// the line of its frame in the side view: dead straight up from the back hub, a knee above and ahead of the bars, then dead straight down to the front hub
const SWEEP = { z: 0.575, y: 0.915, end: 0.282 }; SWEEP.rake = Math.atan2(0.98 - SWEEP.z, SWEEP.y - 0.355);
const outward = (g, s) => { let o = 0; const N = g.attributes.normal, x = g.index.array; for (let k = 0; k < N.count; k++) o += N.getX(k) * s; if (o < 0) { for (let k = 0; k < x.length; k += 3) { const a = x[k]; x[k] = x[k + 1]; x[k + 1] = a; } g.computeVertexNormals(); } return g; };
function buildVolt(R, grp, mat, M, number) {
  const { K, S, A: W, F } = R, G = CUSTOMS.volt.rig, P = M.paint, blk = M.gilt ? P : { ...P, r: 0.5, m: 0.2, rust: 0.02, p: 0 }, alu = fin(0xa4a7a8, 0.27, 0.95, 0.07), steel = fin(0x8b8f91, 0.36, 0.92, 0.12), deep = fin(0x0c0d0e, 0.8, 0.1, 0), forged = fin(0x85888a, 0.36, 0.94, 0.16), cop = { ...fin(0x8a5432, 0.44, 0.92, 0.35), c: (x, y, z) => mix(0x94562f, 0x4a3022, clamp(noise3(x * 30, y * 22, z * 30) * 1.6 - 0.45, 0, 0.85)) };
  // the frame is one ribbed band a side, two straight limbs that meet in a knee, folded like sheet metal: every rib turns the corner at once.
  // It is hollow in front, and stops short of the wheel: out of its mouth slides a forged leg that holds the axle
  const { rake } = SWEEP, far = Math.hypot(SWEEP.y - G.rr, SWEEP.z - G.wr), slim = 0.086, a1 = Math.atan2(SWEEP.y - G.rr, SWEEP.z - G.wr) - Math.asin((0.17 - slim) / far), miter = Math.tan((a1 + HP - rake) / 2), low = (t) => [G.wf - Math.sin(rake) * t, G.rf + Math.cos(rake) * t], leg = Math.hypot(G.wf - SWEEP.z, SWEEP.y - G.rf);
  // how far along: 0 the mouth, 5 the knee, 11 the back hub. From the knee back the upper edge is one straight line that touches the hub cover, and the limb only grows deeper below it; seen from above and from behind it is straight too, far enough out for the widest tyre
  const wide = [0.112, 0.114, 0.109, 0.1, 0.091, slim, slim, 0.093, 0.104, 0.12, 0.142, 0.17], xs = [0.17, 0.167, 0.155, 0.137, 0.121, 0.111, 0.124, 0.136, 0.148, 0.16, 0.172, 0.183], down = [SWEEP.end, 0.36, 0.45, 0.54, 0.62, leg], n = wide.length - 1;
  const at = (a, f) => { const i = clamp(Math.floor(f), 0, n - 1), k = f - i, A = a[Math.max(0, i - 1)], B = a[i], D = a[i + 1], E = a[Math.min(n, i + 2)]; return B + 0.5 * k * (D - A + k * (2 * A - 5 * B + 4 * D - E + k * (3 * (B - D) + E - A))); };
  const knee = (f) => { const i = Math.min(4, Math.floor(f)); return f < 5 ? leg - (down[i] + (down[i + 1] - down[i]) * (f - i)) : (f - 5) * ((SWEEP.z - 0.3) / Math.cos(a1)); }; // metres from the knee
  const on = (f, d) => { // [z, y] of a point d outward of the middle line; near the knee the cross lines swing round until they lie on the mitre
    if (f >= 6) { const s6 = knee(6), l = s6 + ((f - 6) / 5) * (Math.sqrt(far * far - (0.17 - slim) ** 2) - s6), e = slim - at(wide, f) + d; return [SWEEP.z - Math.cos(a1) * l - Math.sin(a1) * e, SWEEP.y - Math.sin(a1) * l + Math.cos(a1) * e]; }
    const q = knee(f), l = q - d * miter * Math.max(0, 1 - q / 0.28), front = f < 5, A = front ? rake : a1; return front ? [SWEEP.z + Math.sin(A) * l + Math.cos(A) * d, SWEEP.y - Math.cos(A) * l + Math.sin(A) * d] : [SWEEP.z - Math.cos(A) * l - Math.sin(A) * d, SWEEP.y - Math.sin(A) * l + Math.cos(A) * d]; };
  const web = (f) => (f < 5 ? 1 - sm((knee(f) - 0.27) * 11) : 1 - sm((f - 5.62) * 2.6)), rolled = (f, q) => Math.pow(Math.abs(q), 3.2) * (0.034 - 0.019 * (1 - sm(f / 1.6)) - 0.03 * sm((f - 7.8) / 1.6)) * (q < 0 ? 1 - web(f) : 1); // rolled edges, but not where the gusset goes on
  const ribs = (q) => 0.0034 * Math.pow(Math.abs(Math.sin((q + 1) * 1.5708 * 13)), 0.6);
  const rows = [0, 0.12, 0.35, 0.7, 1, 1.4, 1.8, 2.2, 2.6, 3, 3.4, 3.8, 4.2, 4.6, 4.93, 5, 5.017, 5.1, 5.2, 5.28, 5.36, 5.44, 5.52, 5.6, 5.68, 5.76, 5.86, 6.05, ...Array.from({ length: 16 }, (_, i) => 6.35 + (i / 15) * (n - 6.35))], row = (u) => { const i = Math.min(rows.length - 2, Math.floor(u * (rows.length - 1) + 1e-6)); return rows[i] + (rows[i + 1] - rows[i]) * (u * (rows.length - 1) - i); };
  const band = (s) => (v, u) => { const f = row(u), q = v * 2 - 1, [z, y] = on(f, at(wide, f) * q); return [s * (at(xs, f) + ribs(q) * Math.min(1, (1 - Math.abs(q)) * 8 + (q < 0 ? web(f) : 0), f * 2.5) - rolled(f, q)), y, z]; };
  // the slot the bar swings in: as long as it needs from lock to lock, and so high. How far a point of the side view lies from its middle line
  const bar = [0.4335, 0.8785], swing = 0.036, gap = 0.0235, slot = (z, y) => Math.hypot(Math.max(0, Math.abs(z - bar[0]) - swing), y - bar[1]);
  const along = (g) => place(g, 0, G.rf, G.wf, -rake); // a part made upright on the front axle, laid along the leg
  for (const s of [1, -1]) { const two = (a, b) => (s > 0 ? [a, b] : [-b, -a]), ring = (T, r0, r1, x0, x1, y, z, f, seg = 24, b = 0.004) => T.add(turn([[r0, x0], [r1 - b, x0], [r1, x0 + b], [r1, x1 - b], [r1 - b, x1], [r0, x1], [r0, x0]], seg).translate(0, y, z), f), nut = (T, r, x, y, z, h, f = steel) => T.add(turn([[0.001, h], [r * 0.9, h], [r, h * 0.75], [r, 0]].map(([a, b]) => [a, s * b]), 6).translate(s * x, y, z), f);
    K.add(thick(cut(outward(sheet(band(s), 52, rows.length - 1), s), (x, y, z) => Math.min(Math.hypot(y - G.rr, z - G.wr) - 0.155, slot(z, y) - gap - 0.004)), 0.01, true), blk);
    { const y = G.rr, z = G.wr, N = 12, on = (g) => g.translate(0, y, z), T = (pts, seg, f) => K.add(on(turn(pts.map(([a, b]) => [a, s * b]), seg)), f), polar = (Y, Z) => [Math.hypot(Y - y, Z - z), Math.atan2(Y - y, Z - z)]; // the back hub, closed like a ship's window
      // the frame ends in a round boss with a flat seat on it; its back is the housing of the hub motor
      T([[0.001, 0.114], [0.14, 0.114], [0.154, 0.121], [0.1675, 0.149], [0.17, 0.156], [0.17, 0.1815], [0.1675, 0.1855], [0.158, 0.1865]], 52, blk); T([[0.1625, 0.185], [0.1642, 0.1868], [0.1632, 0.1892], [0.158, 0.1895]], 52, M.rubber); // and the gasket that squeezes out from under the flange
      // the flange: the metal of the front legs, a flat face, its outer edge turned off, a lip round the opening. Rust has crept out from under the bolts and run down a little
      const PCD = 0.1375, bolt = Array.from({ length: N }, (_, i) => { const a = ((i + 0.5) / N) * 6.28319; return [Math.sin(a) * PCD, Math.cos(a) * PCD, noise3(i * 1.7 + 0.3, s * 2.1 + 4, 0.5)]; });
      const stained = { ...forged, c: (X, Y, Z) => { let k = 0; for (const [b, c, q] of bolt) { const dy = Y - y - b, d = Math.hypot(Z - z - c, dy < 0 ? dy * 0.6 : dy); k = Math.max(k, (0.35 + q * 0.6) * (1 - sm((d - 0.006) / 0.014))); } return mix(forged.c, 0x6a4128, k); } };
      T([[0.16, 0.1885], [0.1602, 0.1945], [0.1562, 0.1988], [0.1535, 0.1995], [0.1445, 0.1996], [0.1305, 0.1996], [0.1205, 0.1995], [0.1178, 0.2], [0.1155, 0.2038], [0.113, 0.2048], [0.1075, 0.2046], [0.1045, 0.2022], [0.1036, 0.198], [0.1036, 0.152]], 60, stained);
      for (const [b, c] of bolt) { K.add(turn([[0.0118, 0.1994], [0.0118, 0.2008], [0.0092, 0.2012], [0.0092, 0.2064], [0.0076, 0.2082], [0.001, 0.2088]].map(([q, h]) => [q, s * h]), 6).rotateX(b * 90).translate(0, y + b, z + c), steel); }
      // set back in it the carrier that holds the axle, six spokes to the wall; behind it the windings of the motor in the dark
      const R6 = [0.031, 0.044, 0.05, 0.068, 0.086, 0.092, 0.1045], sp = cut(outward(sheet((u, v) => { const r = R6[Math.round(v * 6)], a = u * 6.28319; return [s * (0.1655 - 0.09 * (r - 0.03)), y + Math.sin(a) * r, z + Math.cos(a) * r]; }, 60, 6), s), (X, Y, Z) => { const [r, a] = polar(Y, Z), k = Math.PI / 3, w = Math.abs(((a / k) % 1 + 1) % 1 - 0.5) * k * r, px = w - (r * k * 0.5 - 0.0085) + 0.008, py = Math.abs(r - 0.068) - 0.021 + 0.008; return Math.hypot(Math.max(px, 0), Math.max(py, 0)) + Math.min(Math.max(px, py), 0) - 0.008; }); K.add(thick(sp, 0.009, true), M.cast);
      const coils = { ...cop, c: (X, Y, Z) => { const [r, a] = polar(Y, Z); return mix(0x120f0d, cop.c(X, Y, Z), 0.7 * sm(Math.abs(Math.sin(a * 9)) * 1.5 - 0.25) * (1 - 0.7 * sm((Math.abs(r - 0.07) - 0.016) / 0.012))); } };
      K.add(sheet((u, v) => { const a = u * 6.28319, r = [0.036, 0.052, 0.07, 0.088, 0.1036][Math.round(v * 4)], h = [0, 0.8, 1, 0.8, 0][Math.round(v * 4)]; return [s * (0.128 + 0.016 * h * (0.45 + 0.55 * Math.abs(Math.sin(a * 9)))), y + Math.sin(a) * r, z + Math.cos(a) * r]; }, 72, 4), coils);
      ring(K, 0.0185, 0.0385, ...two(0.14, 0.17), y, z, M.cast, 26, 0.004); ring(K, 0.012, 0.0305, ...two(0.16, 0.1715), y, z, deep, 20); ring(K, 0.0135, 0.0265, ...two(0.1705, 0.183), y, z, steel, 6, 0.002); ring(K, 0.0125, 0.0165, ...two(0.12, 0.1885), y, z, alu, 14, 0.002); T([[0.001, 0.178], [0.013, 0.178]], 12, deep); } // eye, seal, nut and hollow axle, as in front
    // under the knee the ribs carry on, one inside the other, and fill the corner: a gusset from limb to limb, its free edge hemmed. It ends behind the hanger that bolts the frame to the block
    { const hem = (z) => 0.612 + 0.03 * Math.sin(Math.PI * clamp((z - 0.42) / 0.25, 0, 1)), g = cut(outward(sheet((v, u) => { const f = 1.3 + u * 4.65, k = f > 4.93 && f < 5.06 ? 5 : f, w = at(wide, k), d = w + v * 0.165, [z, y] = on(k, -d); return [s * (at(xs, k) + ribs(-d / w) - rolled(k, 1) * (1 - web(k))), y, z]; }, 48, 26), s), (x, y, z) => Math.min(z - 0.35 - (0.808 - y) * 0.37, y - hem(z)));
      K.add(g, blk); const sk = new Skin([g]); sk.lift = 0; const H = Array.from({ length: 13 }, (_, i) => { const z = 0.432 + i * 0.0192; return sk.hit(V(s * 0.6, hem(z) + 0.003, z), V(-s, 0, 0)); }).filter(Boolean); K.add(tube(H.map((h) => [h.x - s * 0.004, h.y - 0.002, h.z]), 0.0085, 26, 8), blk); }
    // the mouth: inner wall of the hollow, a machined collar over the raw end, a scraper the leg runs through
    K.add(thick(sheet((v, u) => { const k = u * 4, q = (v * 2 - 1) * 0.88, [z, y] = on(k, at(wide, k) * q); return [s * (at(xs, k) - 0.0335), y, z]; }, 3, 8), 0.003), deep);
    K.add(along(loft([[SWEEP.end - 0.014, s * 0.1532, 0, 0.0185, 0.114, 0.36], [SWEEP.end - 0.009, s * 0.1532, 0, 0.0215, 0.1185, 0.32], [SWEEP.end + 0.012, s * 0.1532, 0, 0.0215, 0.1195, 0.32], [SWEEP.end + 0.016, s * 0.1532, 0, 0.0195, 0.117, 0.36]], { axis: 'y', seg: 28, sub: 1 })), alu);
    K.add(along(loft([[SWEEP.end - 0.022, s * 0.153, 0, 0.0145, 0.106, 0.4], [SWEEP.end - 0.013, s * 0.153, 0, 0.0165, 0.11, 0.4]], { axis: 'y', seg: 24, sub: 1 })), deep);
    for (const e of [1, 0, -1]) K.add(along(stud(0.0065, 0.0055).rotateY(s * HP).translate(s * 0.1747, SWEEP.end + 0.0015, e * 0.1)), steel);
    // the leg: the limb goes on in steel, as wide as it was, one forging with the ribs run on into it, and only comes together at the split eye round the axle
    F.add(along(thick(outward(sheet((a, v) => { const q = a * 2 - 1, y = 0.02 + v * 0.315, w = (0.052 + 0.052 * sm((y - 0.03) / 0.115)) * (1 - 0.22 * sm((y - 0.29) / 0.04)), z = q * w, A = Math.abs(q), k = sm((w - Math.abs(z) - 0.006) * 90) * sm((y - 0.066 - Math.abs(z) * 0.55) * 45); return [s * (0.1605 - 0.0145 * A ** 3.2 - k * 0.0065 * (1 - Math.pow(Math.abs(Math.sin((z / 0.104 + 1) * 1.5708 * 7)), 0.6))), y, z]; }, 48, 17), s), 0.017)), forged);
    ring(F, 0.031, 0.0565, ...two(0.138, 0.1705), G.rf, G.wf, forged, 32, 0.005); ring(F, 0.012, 0.031, ...two(0.142, 0.1665), G.rf, G.wf, deep, 20); ring(F, 0.0135, 0.0265, ...two(0.166, 0.177), G.rf, G.wf, steel, 6, 0.002); ring(F, 0.0125, 0.0165, ...two(0.12, 0.183), G.rf, G.wf, alu, 14, 0.002); // eye, bearing seal, nut, the hollow axle
    F.add(along(rbox(0.031, 0.034, 0.05, 0.006, s * 0.154, -0.06, 0)), forged); F.add(along(rbox(0.034, 0.03, 0.0035, 0.001, s * 0.154, -0.062, 0)), deep); for (const e of [1, -1]) F.add(along(turn([[0.001, 0.0305], [0.0058, 0.0305], [0.0065, 0.029], [0.0065, 0.024]], 6, 'z').rotateY(e > 0 ? 0 : Math.PI).translate(s * 0.154, -0.062, 0)), steel); // pinched shut by one bolt
    // hub: what does not roll, the kingpin the wheel steers on, the brake
    ring(F, 0.0165, 0.046, ...two(0.107, 0.1365), G.rf, G.wf, M.cast, 22); for (const e of [1, -1]) { F.add(turn([[0.015, 0.036], [0.017, 0.04], [0.017, 0.06], [0.0145, 0.064], [0.001, 0.064]].map(([a, b]) => [a, b * e]), 14, 'y').translate(s * 0.121, G.rf, G.wf), alu); F.add(turn([[0.0075, 0.063], [0.0075, 0.068], [0.001, 0.069]].map(([a, b]) => [a, b * e]), 6, 'y').translate(s * 0.121, G.rf, G.wf), steel); }
    { const a = 0.95, on = (g, d = 0) => place(g, s * (0.1 + d), G.rf, G.wf, a); F.add(on(loft([[0.02, 0, 0, 0.0055, 0.034, 0.6], [0.08, 0, 0, 0.005, 0.024, 0.6], [0.128, 0, 0, 0.005, 0.036, 0.6]], { axis: 'y', seg: 12, sub: 1 }), 0.026), M.cast);
      F.add(on(rbox(0.041, 0.052, 0.108, 0.012, 0, 0.142, 0)), M.cast); for (const e of [1, -1]) { F.add(on(turn([[0.0155, 0], [0.0155, s * 0.006], [0.001, s * 0.007]], 14).translate(0, 0.143, e * 0.027), 0.02), steel); nut(F, 0.0072, 0.131, G.rf + Math.cos(a) * 0.108 - Math.sin(a) * e * 0.022, G.wf + Math.sin(a) * 0.108 + Math.cos(a) * e * 0.022, 0.006); }
      F.add(tube([[s * 0.121, G.rf + Math.cos(a) * 0.15 + 0.03, G.wf + Math.sin(a) * 0.15 - 0.045], [s * 0.13, 0.51, 1.0], ...[[0.2, 0.078], [0.27, 0.08], [0.31, 0.07]].map(([y, z]) => [s * 0.1345, G.rf + Math.cos(rake) * y + Math.sin(rake) * z, G.wf - Math.sin(rake) * y + Math.cos(rake) * z])], 0.0052, 22, 6), M.rubber); }
    if (s > 0) { // on the left the link that turns it, up behind the leg and into the frame
      F.add(along(tube([[0.123, 0.0, -0.02], [0.125, 0.022, -0.05], [0.128, 0.05, -0.0705]], 0.0088, 8, 8)), M.cast); F.add(along(rod([0.13, 0.052, -0.0705], [0.1345, 0.33, -0.0705], 0.0062, 9)), alu); F.add(along(turn([[0.001, -0.013], [0.0125, -0.009], [0.0125, 0.009], [0.001, 0.013]], 12).translate(0.1295, 0.052, -0.0705)), steel); }
    // where the bar comes through the frame: a machined surround screwed on over the slot, a pleated rubber sheet set back in it, and on the bar a rubber collar that travels with it
    { const X0 = 0.1225, edge = (v, r) => { const a = v * 6.2832, c = Math.cos(a), b = Math.sin(a); return [bar[1] + b * r, bar[0] + c * r + Math.sign(c) * swing * Math.min(1, Math.abs(c) * 9)]; }, cut1 = [[-0.002, -0.0165], [-0.002, 0.0035], [-0.0014, 0.0055], [0.0002, 0.0068], [0.0014, 0.007], [0.0122, 0.007], [0.0134, 0.0068], [0.0152, 0.0048], [0.0156, 0.0035], [0.0156, -0.0095]];
      K.add(outward(sheet((v, u) => { const [o, h] = cut1[Math.round(u * 9)], [y, z] = edge(v, gap + o); return [s * (X0 + h), y, z]; }, 40, 9), s), alu); for (const [z, y] of [[-1, 0], [1, 0], [-0.72, 1], [0.72, 1], [-0.72, -1], [0.72, -1]]) K.add(turn([[0.0045, 0], [0.0045, 0.0022], [0.0036, 0.0032], [0.0018, 0.0032], [0.0018, 0.0012], [0.0005, 0.0012]].map(([a, b]) => [a, s * b]), 6).translate(s * (X0 + 0.007), bar[1] + y * (gap + 0.0068), bar[0] + z * (y ? swing : swing + gap + 0.0068)), steel);
      K.add(sheet((u, v) => { const z = (u * 2 - 1) * (swing + gap), h = Math.sqrt(Math.max(0, gap ** 2 - Math.max(0, Math.abs(z) - swing) ** 2)) + 0.002; return [s * (X0 - 0.0125 + 0.0042 * (1 - Math.abs(((u * 9) % 1) * 2 - 1)) * (1 - Math.abs(v * 2 - 1) ** 3)), bar[1] + (v * 2 - 1) * h, bar[0] + z]; }, 36, 4), M.rubber);
      S.add(turn([[0.0132, 0.0165], [0.0168, 0.0165], [0.0175, 0.0135], [0.0155, 0.011], [0.0185, 0.0085], [0.0165, 0.005], [0.0195, 0.001], [0.0195, -0.014]].map(([a, b]) => [a, s * b]), 14).rotateZ(s * 0.13).rotateY(s * 0.12).translate(s * X0, 0.8803, 0.4325), M.rubber); }
  }
  F.add(rod([-0.15, G.rf, G.wf], [0.15, G.rf, G.wf], 0.0125, 12), steel);
  // the deck between the two bands, one sheet folded over the same knee and tucked in above the lamp, on a dark body that fills the frame from inside
  { const top = (f, d) => on(f, at(wide, f) - d), P = [[0.64, 0.8], [0.683, 0.802], top(3.75, 0.02), top(3.85, 0.018), top(4.93, 0.018), top(5.017, 0.018), top(5.5, 0.018), top(6, 0.018), top(7, 0.02), top(8, 0.026), top(8.28, 0.032), top(8.4, 0.066)], X = [0.09, 0.092, 0.118, 0.117, 0.101, 0.1, 0.103, 0.108, 0.119, 0.133, 0.138, 0.126], c = [0, 1, 2, 3, 4, 5, 5.5, 6, 6.5, 7, 7.5, 8, 9, 10, 11], of = (a, u) => { const f = c[Math.round(u * (c.length - 1))], i = Math.min(P.length - 2, Math.floor(f)); return a[i] === undefined ? 0 : f - i ? (Array.isArray(a[i]) ? a[i].map((q, j) => q + (a[i + 1][j] - q) * (f - i)) : a[i] + (a[i + 1] - a[i]) * (f - i)) : a[i]; };
    K.add(thick(sheet((v, u) => { const q = v * 2 - 1, [z, y] = of(P, u); return [q * of(X, u), y + 0.0026 * Math.pow(Math.abs(Math.sin((q + 1) * 1.5708 * 9)), 0.6) - 0.002, z]; }, 36, c.length - 1), 0.006), blk);
    K.add(loft([[0.655, 0, 0.822, 0.085, 0.03, 0.5], [0.56, 0, 0.88, 0.09, 0.055, 0.5], [0.45, 0, 0.88, 0.09, 0.06, 0.5], [0.3, 0, 0.842, 0.09, 0.048, 0.5], [0.1, 0, 0.785, 0.095, 0.044, 0.5], [-0.1, 0, 0.727, 0.1, 0.036, 0.55], [-0.26, 0, 0.685, 0.095, 0.02, 0.6]], { seg: 20, sub: 2 }), deep); }
  new Skin([sheet(band(-1), 16, rows.length - 1)]).patch(K, X.tape, [-0.6, 0.6, -0.4], [1, 0, 0], 0.055, 0.25, -0.3, { nu: 5, nv: 12, t: 0.0016, lift: 0.0065 });
  // power unit: a block of cooling fins that leans forward, breathing only when parked
  const bay = [0.152, 0.37, 0.232, 0.49], fins = (g, y) => { if (y < bay[2] || y > bay[3]) K.add(g, alu); else { K.add(cut(g, (x, _, z) => bay[0] - z), alu); K.add(cut(g, (x, _, z) => z - bay[1]), alu); } }; // sawn open on both flanks
  for (let i = 0; i < 17; i++) { const q = i / 16, y = 0.19 + q * 0.35, z0 = 0.46 - q * 0.06 + 0.02 * Math.sin(q * 3), z1 = -0.3 + q * 0.12, w = 0.13 + 0.055 * Math.sin(q * 2.6 + 0.35); fins(loft([[z1, 0, y, w * 0.72, 0.0055, 0.4], [z1 + 0.05, 0, y, w, 0.0065, 0.35], [z0 - 0.09, 0, y, w, 0.0065, 0.35], [z0 - 0.03, 0, y, w * 0.7, 0.006, 0.4], [z0, 0, y, w * 0.4, 0.003, 0.5]], { seg: 16, sub: 2 }), y); }
  // in the opening stand the supercapacitors: eight copper cans a side in two rows, a bus bar over each row, thick leads up into the frame
  const tarn = { ...cop, c: (x, y, z) => mix(0x8c4e2c, 0x3c2a1e, clamp(noise3(x * 34 + number, y * 26, z * 34) * 1.5 - 0.35, 0, 1)) }, shrink = fin(0x15171a, 0.55, 0.05, 0.03);
  for (const s of [1, -1]) {
    for (const y of [0.243, 0.369]) {
      for (let i = 0; i < 4; i++) { const z = 0.18 + i * 0.054; K.add(turn([[0.0245, 0], [0.0255, 0.004], [0.0255, 0.026]], 15, 'y').translate(s * 0.1505, y, z), shrink); K.add(turn([[0.0245, 0.025], [0.0245, 0.08], [0.0225, 0.0835], [0.0225, 0.0865], [0.0245, 0.09], [0.0225, 0.094], [0.001, 0.094]], 15, 'y').translate(s * 0.1505, y, z), tarn); K.add(turn([[0.0075, 0.093], [0.0075, 0.107], [0.001, 0.108]], 6, 'y').translate(s * 0.1505, y, z), steel); }
      for (const z of [0.207, 0.315]) K.add(rbox(0.026, 0.0045, 0.082, 0.0015, s * 0.1505, y + 0.0985, z), cop); // two and two, and the next row the other way about
      K.add(rbox(0.004, 0.013, bay[1] - bay[0] + 0.01, 0.0015, s * 0.1775, y + 0.054, (bay[0] + bay[1]) / 2), steel); // strap
    }
    K.add(rbox(0.062, 0.005, bay[1] - bay[0], 0.002, s * 0.146, 0.3665, (bay[0] + bay[1]) / 2), M.cast); K.add(rbox(0.062, 0.005, bay[1] - bay[0], 0.002, s * 0.146, 0.24, (bay[0] + bay[1]) / 2), M.cast);
    for (const z of [bay[0], bay[1]]) { K.add(rbox(0.066, bay[3] - bay[2] + 0.02, 0.009, 0.003, s * 0.147, (bay[2] + bay[3]) / 2, z), alu); for (const y of [0.297, 0.423]) K.add(stud(0.0062, 0.005).rotateY(s * HP).translate(s * 0.1795, y, z), steel); }
    for (const [a, d] of [[[0.156, 0.4685, 0.35], 0], [[0.156, 0.4685, 0.295], 0.034]]) { K.add(tube([a, [0.166, 0.5, a[2] + 0.02], [0.155, 0.56 - d * 0.8, 0.462 - d * 0.7], [0.122, 0.612, 0.512 - d], [0.1, 0.665, 0.516 - d]].map(([x, y, z]) => [s * x, y, z]), 0.0105, 22, 8), d ? cop : M.rubber); K.add(rbox(0.024, 0.008, 0.03, 0.003, s * a[0], a[1] + 0.002, a[2]), cop); } // the leads: one in rubber, one bare
    K.add(tube([[s * 0.1505, 0.468, 0.19], [s * 0.186, 0.452, 0.186], [s * 0.188, 0.37, 0.19], [s * 0.1505, 0.342, 0.19]], 0.0062, 14, 7), cop);
  }
  K.add(loft([[-0.26, 0, 0.36, 0.1, 0.17, 0.5], [0.3, 0, 0.36, 0.11, 0.17, 0.5], [0.4, 0, 0.36, 0.06, 0.15, 0.6]], { seg: 20, sub: 2 }), deep);
  // and it fills the frame: the same fins carry on up, cut to the line of the bands, until they are inside them
  const lower = Array.from({ length: 60 }, (_, i) => on(5.05 + i * 0.09, -at(wide, 5.05 + i * 0.09) + 0.028)), under = (y) => (lower.find((q) => q[1] < y) ?? [-1])[0];
  for (let i = 1; i < 12; i++) { const y = 0.54 + i * 0.0219, z1 = Math.max(-0.4, under(y)), z0 = 0.4 + (y - 0.54) * 0.22, w = 0.136 - (y - 0.54) * 0.13; if (z0 - z1 > 0.12) K.add(loft([[z1, 0, y, w * 0.86, 0.0055, 0.4], [z1 + 0.05, 0, y, w, 0.0065, 0.35], [z0 - 0.14, 0, y, w, 0.0065, 0.35], [z0 - 0.03, 0, y, w * 0.74, 0.006, 0.4], [z0, 0, y, w * 0.5, 0.003, 0.5]], { seg: 16, sub: 2 }), alu); }
  K.add(loft([[-0.4, 0, 0.53, 0.09, 0.07, 0.5], [-0.24, 0, 0.55, 0.108, 0.1, 0.45], [0, 0, 0.6, 0.106, 0.14, 0.45], [0.22, 0, 0.63, 0.1, 0.17, 0.45], [0.38, 0, 0.66, 0.084, 0.18, 0.5], [0.5, 0, 0.755, 0.09, 0.115, 0.5], [0.61, 0, 0.77, 0.09, 0.07, 0.5], [0.65, 0, 0.785, 0.06, 0.04, 0.6]], { seg: 24, sub: 3 }), deep);
  for (const s of [1, -1]) {
    K.add(loft([[-0.12, s * 0.186, 0.44, 0.02, 0.03, 0.6], [-0.08, s * 0.192, 0.44, 0.032, 0.056, 0.55], [0.1, s * 0.192, 0.44, 0.032, 0.056, 0.55], [0.14, s * 0.186, 0.44, 0.02, 0.034, 0.6]], { seg: 24, sub: 4 }), fin(0xb4b7b8, 0.18, 0.97, 0.04)); K.add(rbox(0.012, 0.01, 0.16, 0.004, s * 0.224, 0.452, 0.01), deep); K.add(rbox(0.01, 0.006, 0.15, 0.002, s * 0.2255, 0.428, 0.01), GLOW);
    K.add(loft([[-0.62, s * 0.135, 0.33, 0.012, 0.01, 0.6], [-0.5, s * 0.16, 0.325, 0.03, 0.022, 0.55], [-0.2, s * 0.17, 0.3, 0.036, 0.028, 0.5], [0.02, s * 0.15, 0.285, 0.03, 0.02, 0.55]], { seg: 18, sub: 4 }), steel); // deck
    K.add(rbox(0.11, 0.012, 0.085, 0.005, s * 0.235, 0.325, -0.24, -0.05), alu); K.add(rbox(0.012, 0.03, 0.18, 0.005, s * 0.182, 0.32, -0.28), steel);
    for (const [x, z, y, h, tilt] of [[0.128, 0.39, 0.7, 0.23, -0.35], [0.15, -0.27, 0.49, 0.17, 0.4]]) { // cast hangers: frame to block, two bolts each end
      K.add(rbox(0.026, h, 0.062, 0.01, s * x, y, z, tilt), blk); for (const e of [1, -1]) K.add(turn([[0.001, 0.006], [0.0095, 0.005], [0.011, 0]].map(([q, r]) => [q, s * r]), 8).translate(s * (x + 0.013), y + Math.cos(tilt) * e * (h / 2 - 0.022), z + Math.sin(tilt) * e * (h / 2 - 0.022)), steel);
    }
    K.add(rod([s * 0.075, 0.6, -0.3], [s * 0.06, 0.745, -0.4], 0.012, 8), alu); K.add(rod([s * 0.08, 0.57, -0.44], [s * 0.066, 0.75, -0.5], 0.012, 8), alu);
    W.add(rbox(0.018, 0.05, 0.3, 0.006, s * 0.128, 0.35, -0.72), deep);
    S.add(tube([[s * 0.06, 0.87, 0.44], [s * 0.16, 0.885, 0.425], [s * 0.31, 0.872, 0.36]], 0.0135, 14, 9), alu); S.add(tube([[s * 0.2, 0.884, 0.41], [s * 0.255, 0.88, 0.388], [s * 0.315, 0.871, 0.358]], (q) => 0.0165 + 0.0018 * ((q * 14) % 1), 44, 9), deep); S.add(tube([[s * 0.19, 0.882, 0.43], [s * 0.25, 0.875, 0.45], [s * 0.315, 0.866, 0.418]], 0.0055, 8, 6), alu);
    K.add(rbox(0.008, 0.012, 0.2, 0.003, s * 0.052, 0.735, -0.5, -0.12), M.tail);
  }
  // the seat hangs in the air on four struts
  K.add(thick(sheet((u, v) => { const s = u * 2 - 1, w = (0.05 + 0.105 * sm(v * 1.7)) * (1 - 0.5 * sm((v - 0.72) * 3.6)); return [s * w, 0.758 - 0.018 * Math.sin(v * 3.1) + 0.055 * v * v - s * s * 0.014 + 0.0022 * Math.sin(u * 60) * Math.sin(v * 80), -0.18 - v * 0.46]; }, 40, 46), 0.022), { ...deep, r: 0.75 }); K.add(rbox(0.1, 0.01, 0.34, 0.004, 0, 0.735, -0.4, -0.06), steel);
  K.add(tube([[-0.086, 0.812, 0.688], [-0.063, 0.746, 0.742], [0, 0.726, 0.758], [0.063, 0.746, 0.742], [0.086, 0.812, 0.688]], 0.0085, 26, 8), fin(0xe8f6ff, 0.3, 0, 0, 2.6)); K.add(tube([[-0.1, 0.817, 0.678], [-0.071, 0.739, 0.738], [0, 0.715, 0.755], [0.071, 0.739, 0.738], [0.1, 0.817, 0.678]], 0.012, 26, 8), deep);
  const nm = numberMat(number); decal(grp, nm, 0.105, 0.179, 0.475, -0.7, 0, HP - 0.047, 0.3); decal(grp, nm, 0.105, -0.179, 0.475, -0.7, 0, 0.047 - HP, -0.3); oneDecal(grp, nm);
}
function voltGear(K, lvl) { // more storage, thicker copper, and finally cells that light up
  const cop = fin(0x9a5a34, 0.36, 0.92, 0.2), can = fin(0x2a2e31, 0.4, 0.5, 0.1);
  if (lvl >= 1) for (const s of [1, -1]) { for (let i = 0; i < 3; i++) { const z = 0.06 - i * 0.056; K.add(turn([[0.001, 0.047], [0.0225, 0.045], [0.025, 0.038], [0.025, -0.045], [0.001, -0.05]], 16, 'y').translate(s * 0.147, 0.59, z), cop); K.add(turn([[0.0255, -0.044], [0.0262, -0.04], [0.0262, -0.022], [0.0255, -0.018]], 16, 'y').translate(s * 0.147, 0.59, z), can); } K.add(rbox(0.024, 0.005, 0.15, 0.0015, s * 0.147, 0.639, 0.004), cop); K.add(rbox(0.062, 0.006, 0.175, 0.002, s * 0.144, 0.539, 0.004), can); K.add(rbox(0.004, 0.014, 0.185, 0.0015, s * 0.1735, 0.595, 0.004), can); for (const z of [0.094, -0.086]) K.add(rbox(0.06, 0.02, 0.008, 0.002, s * 0.146, 0.592, z), can); } // three more on a shelf above
  if (lvl >= 2) for (const s of [1, -1]) for (const o of [0, 0.024]) K.add(tube([[s * 0.15, 0.642, 0.055 - o], [s * 0.172, 0.65, 0.09 - o], [s * 0.183, 0.585, 0.15 - o * 0.6], [s * 0.18, 0.52, 0.19 + o * 0.6], [s * 0.153, 0.473, 0.2 + o]], 0.0082, 24, 8), cop);
  if (lvl >= 3) for (const s of [1, -1]) for (let i = 0; i < 4; i++) { K.add(rbox(0.012, 0.05, 0.034, 0.005, s * 0.176, 0.25, 0.115 - i * 0.05), can); K.add(rbox(0.006, 0.036, 0.02, 0.002, s * 0.184, 0.25, 0.115 - i * 0.05), GLOW); }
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
  const { K, S, A: W, F: N } = R, G = CUSTOMS.fever.rig, r = rng(number), red = M.gilt ? M.paint : { ...M.paint, c: mix(M.paint.c, 0xf52a12, 0.84), p: 0.34, rust: 0.08, m: 0.12, r: 0.4 }, deep = { ...red, c: mix(M.paint.c, M.gilt ? 0x4a2c0c : 0x6e0d0c, 0.7) }, alu = fin(0x9a9c9e, 0.34, 0.94, 0.14), dk = fin(0x17181a, 0.55, 0.45, 0.1), con = fin(0x1d2126, 0.42, 0.35, 0.04), line = fin(0x240606, 0.8), mach = fin(0xa7a49c, 0.3, 0.95, 0.14), steel = fin(0x7f7e7a, 0.38, 0.9, 0.3), spring = fin(0xc9a23a, 0.4, 0.55, 0.2), side = {}, back = {}, py = G.armP.y, pz = G.armP.z, ny = G.noseP.y, nz = G.noseP.z;
  const ring = (T, s, x, y, z, q, w = 0.006, f = line) => T.add(turn([[q - w, x - 0.004], [q - w * 0.6, x + 0.002], [q + w * 0.6, x + 0.002], [q + w, x - 0.004]].map(([a, b]) => [a, s * b]), 30).translate(0, y, z), f);
  const cap = (T, s, x, y, z, q, f, h = 0.012) => T.add(turn([[0.001, x + h * 0.7], [q * 0.8, x + h], [q * 0.96, x + h * 0.6], [q, x - 0.006]].map(([a, b]) => [a, s * b]), 26).translate(0, y, z), f);
  let pane = null; // the windscreen, for the one draw it shares with the numbers
  // cowl: a flat-topped box, narrower only at its very ends. Its nose stops on the line that the front edge of the side plates draws, carried on upward
  const cowl = dent(loft([[1.082, 0, 0.744, 0.13, 0.012, 0.4], [1.05, 0, 0.746, 0.172, 0.028, 0.32], [0.88, 0, 0.746, 0.196, 0.058, 0.27], [0.65, 0, 0.765, 0.202, 0.096, 0.26], [0.42, 0, 0.782, 0.202, 0.122, 0.26], [0.27, 0, 0.79, 0.186, 0.124, 0.3], [0.225, 0, 0.79, 0.16, 0.104, 0.36]], { seg: 40, sub: 5 }), number, 0.0018, 8, [[0.05, 0.84, 0.86, 0.05, 0.007]]), cs = new Skin([cowl]); K.add(cowl, red);
  // a tall clear bubble stands on the cowl in front of the hands, its foot in a rubber bead with screws through it, its open edge on a hoop of thin tube that is
  // bolted down on either side. Under it a dark tray, a clock, and the leads that go forward
  { cs.lift = 0; const lid = (x, z) => cs.hit(V(x, 1.2, z), V(0, -1, 0))?.y ?? 0.88, FT = [[0.99, 0.02], [0.965, 0.072], [0.91, 0.112], [0.82, 0.139], [0.7, 0.155], [0.58, 0.161], [0.47, 0.159], [0.385, 0.151]], TOPS = [[0.99, 0.79], [0.955, 0.843], [0.895, 0.915], [0.81, 0.995], [0.715, 1.066], [0.62, 1.12], [0.535, 1.153], [0.462, 1.168]];
    const on = (P, v) => { const n = P.length - 1, q = v * n, i = Math.min(n - 1, Math.floor(q)), t = q - i, g = (k) => P[clamp(k, 0, n)]; return P[0].map((_, j) => { const [a, b, c, d] = [g(i - 1)[j], g(i)[j], g(i + 1)[j], g(i + 2)[j]]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }); };
    const foot = (v, s) => { const [z, x] = on(FT, v); return [s * x, lid(s * x * 0.97, z), z]; }, dome = (u, v, h = 0) => { const a = Math.PI * u, [z0, x0] = on(FT, v), [z1, y1] = on(TOPS, v), y0 = lid(x0 * 0.97, z0) - 0.003, up = Math.sin(a) ** 0.92; return [Math.cos(a) * (x0 + h) * (1 + 0.05 * Math.sin(a * 2) ** 2), y0 + (y1 + h - y0) * up, z0 + (z1 - z0) * up ** 1.5]; };
    const NU = 26, NV = 16, glass = sheet((u, v) => dome(u, v), NU, NV); glass.computeVertexNormals(); glass.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: (NU + 1) * (NV + 1) }, (_, k) => { const u = (k % (NU + 1)) / NU, v = Math.floor(k / (NU + 1)) / NV; return [u, Math.sin(Math.PI * u) * (0.25 + 0.75 * v)]; }).flat(), 2)); for (const k of Object.keys(glass.attributes)) if (!['position', 'normal', 'uv'].includes(k)) glass.deleteAttribute(k);
    const rim = Array.from({ length: 23 }, (_, i) => foot(1 - i / 22, 1)), all = [...rim, ...rim.slice().reverse().map(([x, y, z]) => [-x, y, z])]; K.add(tube(all.map(([x, y, z]) => [x, y + 0.001, z]), 0.0068, 70, 7), M.rubber);
    for (const s of [1, -1]) for (const v of [0.24, 0.42, 0.58, 0.73, 0.87]) { const [x, y, z] = foot(v, s); K.add(turn([[0.001, 0.0095], [0.0045, 0.0095], [0.006, 0.0075], [0.006, 0]], 8, 'y').translate(x * 1.012, y, z), X.bolt); }
    const hoop = Array.from({ length: 25 }, (_, i) => dome(i / 24, 1, 0.001)); K.add(tube(hoop, 0.0056, 48, 7), steel); for (const s of [1, -1]) { const [x, y, z] = foot(1, s); K.add(rbox(0.026, 0.008, 0.036, 0.003, x, y + 0.004, z), steel); for (const d of [0.011, -0.011]) K.add(stud(0.0045, 0.0035).rotateX(-HP).translate(x, y + 0.008, z + d), X.bolt); }
    K.add(sheet((u, v) => { const [z, x] = on(FT, 0.1 + 0.9 * v), q = (u * 2 - 1) * (x - 0.004); return [q, lid(q, z) + 0.0015, z]; }, 14, 18), fin(0x33312e, 0.8, 0.1, 0.15)); // the tray
    for (let i = 0; i < 5; i++) { const z = 0.84 - i * 0.034, w = on(FT, 0.36 + i * 0.05)[1] * 1.1; K.add(rbox(w, 0.007, 0.011, 0.003, 0, lid(0, z) + 0.004, z, 0.25), dk); }
    { const y = lid(0, 0.5); K.add(dent(loft([[0.61, 0, y - 0.02, 0.05, 0.014, 0.8], [0.57, 0, y + 0.004, 0.072, 0.032, 0.7], [0.51, 0, y + 0.022, 0.084, 0.046, 0.62], [0.462, 0, y + 0.028, 0.088, 0.05, 0.6], [0.45, 0, y + 0.028, 0.08, 0.043, 0.6]], { seg: 26, sub: 3 }), number + 31, 0.001, 14), con); const face = (g, x, h, f) => K.add(g.translate(x, y + h, 0.449), f), back = (P, n = 22) => turn(P.map(([a, b]) => [a, -b]), n, 'z');
      for (const [x, q] of [[-0.03, 0.034], [0.043, 0.022]]) { face(back([[q, -0.004], [q, 0.004], [q * 0.9, 0.0065], [q * 0.88, 0.002]]), x, 0.03, alu); face(back([[0.0001, 0.0025], [q * 0.9, 0.0025]]), x, 0.03, fin(0xa39a80, 0.4)); K.add(rod([x, y + 0.03, 0.445], [x + q * 0.5, y + 0.03 + q * 0.55, 0.445], 0.0014, 4), HOT); } }
    for (const s of [1, -1]) K.add(tube([[s * 0.05, lid(0, 0.57) + 0.012, 0.575], [s * 0.085, lid(0.08, 0.63) + 0.014, 0.64], [s * 0.1, lid(0.1, 0.74) + 0.01, 0.74], [s * 0.07, lid(0.07, 0.84) + 0.008, 0.85], [s * 0.02, lid(0.02, 0.92) - 0.004, 0.92]], 0.0065, 26, 6), s > 0 ? fin(0xb4541a, 0.6, 0.05, 0.1) : dk);
    pane = glass; }
  // how far a point of the side view lies outside the front arm: a big round plate over the hub, a small one round the hinge, straight edges between
  const aim = V(0, G.rf - ny, G.wf - nz), span = aim.length(), r1 = 0.108, r2 = 0.222, lean = (r1 - r2) / span, arm = (z, y) => { const t = ((z - nz) * aim.z + (y - ny) * aim.y) / span, q = Math.abs((z - nz) * aim.y - (y - ny) * aim.z) / span, c = Math.sqrt(1 - lean * lean), k = t * c - q * lean; return k < 0 ? Math.hypot(q, t) - r1 : k > c * span ? Math.hypot(q, t - span) - r2 : q * c + t * lean - r1; };
  const lug = [0.955, 0.562], hung = [0.748, 0.685], away = (z, y, a, b) => { const dz = b[0] - a[0], dy = b[1] - a[1], k = clamp(((z - a[0]) * dz + (y - a[1]) * dy) / (dz * dz + dy * dy), 0, 1); return Math.hypot(z - a[0] - dz * k, y - a[1] - dy * k); }; // the two ends of the spring, and how far off its line a point is
  for (const s of [1, -1]) {
    // the side plate, bolted to the frame: mudguard and billboard. It is cut away round the arm that carries the wheel, and over the spring
    const out = (z, y) => 0.136 + 0.07 * sm((y - 0.5) / 0.19), P = panel([[G.wf + 0.183, G.rf + 0.126], [1.1, 0.722], [0.268, 0.742], [0.25, 0.7], [0.262, 0.52], [0.3, 0.48], [0.46, 0.45]], s, out, { nu: 58, nv: 24 }), F = { g: cut(P.g, (x, y, z) => Math.min(arm(z, y) - 0.011 - 0.02 * clamp((z - nz) / 0.45, 0, 1), away(z, y, lug, [0.776, 0.669]) - 0.04, z > nz ? y - 0.565 : 1)) }; dent(F.g, number + s, 0.0016, 8, s > 0 ? [[0.19, 0.6, 0.4, 0.05, 0.008]] : [[-0.2, 0.68, 0.6, 0.06, 0.008]]); const fs = side[s] = new Skin([F.g]); K.add(thick(F.g, 0.014, true), red);
    seam(K, fs, s, [[s * 0.6, 0.706, 1.06], [s * 0.6, 0.71, 0.84]]); seam(K, fs, s, [[s * 0.6, 0.714, 0.7], [s * 0.6, 0.715, 0.28]]); for (const [z, y] of [[1.075, 0.7], [0.29, 0.53], [0.29, 0.69], [0.47, 0.69]]) { const p = fs.hit(V(s * 0.6, y, z), V(-s, 0, 0)); if (p) K.add(stud(0.006, 0.004).rotateY(s * HP).translate(p.x, y, z), X.bolt); }
    // front arm: turns on a hollow bearing like the one behind the rider, holds the axle in the middle of the round plate, and moves with the wheel
    const face = (z) => 0.15 + 0.014 * sm((0.88 - z) * 4.5), Q = panel([...round2(G.wf, G.rf, r2), ...round2(nz, ny, r1)], s, face, { nu: 50, nv: 20 }), A = cut(Q.g, (x, y, z) => Math.min(Math.hypot(y - ny, z - nz) - 0.09, away(z, y, lug, hung) - 0.037)); dent(A, number + 9 + s, 0.0014, 8); N.add(thick(A, 0.028, true), red); const as = new Skin([Q.g]);
    seam(N, as, s, Array.from({ length: 12 }, (_, i) => { const a = -0.35 + (i / 11) * 2.5; return [s * 0.6, G.rf + Math.sin(a + 1.9) * 0.186, G.wf + Math.cos(a + 1.9) * 0.186]; })); seam(N, as, s, [[s * 0.6, 0.47, 0.73], [s * 0.6, 0.425, 0.83], [s * 0.6, 0.4, 0.83]]);
    ring(N, s, 0.1505, G.rf, G.wf, 0.05); cap(N, s, 0.149, G.rf, G.wf, 0.034, alu); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 0.3; N.add(stud(0.006, 0.004).rotateY(s * HP).translate(s * 0.151, G.rf + Math.sin(a) * 0.066, G.wf + Math.cos(a) * 0.066), X.bolt); }
    // the spring: from a pin low in the arm, up and back into a pot under the cowl. The arm lifts, the spring shortens
    { const at = (t, x = 0) => [s * (0.139 + 0.014 * t + x), lug[1] + (hung[1] - lug[1]) * t, lug[0] + (hung[0] - lug[0]) * t]; coil(N, at(0.12), at(0.8), 0.0225, 6.5, 0.0052, spring, { cups: steel }); N.add(rod(at(0), at(0.95), 0.0075, 10), alu); K.add(rod(at(0.73), at(1.06), 0.0295, 20), mach); K.add(rod(at(0.725), at(0.76), 0.032, 20), steel); K.add(rod(at(0.4), at(0.85), 0.0125, 12), dk); K.add(rbox(0.03, 0.06, 0.05, 0.008, s * 0.15, hung[1] + 0.024, hung[0] - 0.02), M.cast);
      N.add(turn([[0.001, 0.153], [0.012, 0.153], [0.0135, 0.151], [0.0135, 0.147], [0.021, 0.146], [0.021, 0.128]].map(([r, x]) => [r, s * x]), 18).translate(0, lug[1], lug[0]), steel); }
    if (s < 0) fs.patch(K, X.plate, [-0.6, 0.57, 0.38], [1, 0, 0], 0.13, 0.08, 0.06, { bolt: X.bolt, seed: number + 4, lift: 0.004 });
    // behind the plate: conduit, a cooler, and nothing you should put a finger in
    for (let i = 0; i < 6; i++) K.add(rbox(0.045, 0.1, 0.007, 0.002, s * 0.112, 0.44, 0.48 - i * 0.03), alu); K.add(tube([[s * 0.106, 0.62, 0.4], [s * 0.108, 0.5, 0.45], [s * 0.114, 0.42, 0.475], [s * 0.13, 0.34, 0.42]], 0.0105, 24, 8), fin(0xb4541a, 0.6, 0.05, 0.1)); K.add(tube([[s * 0.112, 0.62, 0.32], [s * 0.118, 0.5, 0.31], [s * 0.14, 0.36, 0.29]], 0.009, 20, 8), dk);
    // drive casing on the flank of the belly, two round covers in it
    const D = panel([...round2(-0.4, 0.275, 0.138), ...round2(-0.06, 0.262, 0.088), [0.12, 0.3]], s, (z) => 0.214 - 0.05 * sm((z - 0.02) * 6), { nu: 40, nv: 14, roll: 0.022, t: 0.03 }), ds = new Skin([D.g]); K.add(thick(D.g, 0.03, true), red);
    for (const [z, y, q] of [[-0.4, 0.275, 0.092], [-0.085, 0.262, 0.05]]) { ring(K, s, 0.2145, y, z, q, 0.007); cap(K, s, 0.206, y, z, q - 0.012, deep, 0.018); ring(K, s, 0.2235, y, z, q * 0.62, 0.003, HOT); K.add(rbox(0.008, 0.008, q * 1.5, 0.003, s * 0.225, y, z, 0.5), dk); } seam(K, ds, s, [[s * 0.6, 0.34, -0.2], [s * 0.6, 0.2, -0.24]]);
    // back arm: as wide as the plate in front, a cover over the hub at one end and at the other the eye it turns on
    const B = panel([...round2(G.wr, G.rr, 0.21), ...round2(pz, py, 0.13), [pz + 0.13, py + 0.022], [pz + 0.13, py - 0.022]], s, (z) => 0.152 + 0.036 * sm((z + 0.86) * 5), { nu: 50, nv: 20 }); dent(B.g, number + 6 + s, 0.0014, 8); const bs = back[s] = new Skin([B.g]); W.add(thick(cut(B.g, (x, y, z) => Math.hypot(y - py, z - pz) - 0.108), 0.03, true), red);
    ring(W, s, 0.152, G.rr, G.wr, 0.176, 0.004); ring(W, s, 0.152, G.rr + 0.095, G.wr - 0.04, 0.043, 0.004); cap(W, s, 0.15, G.rr + 0.095, G.wr - 0.04, 0.034, deep); ring(W, s, 0.152, G.rr - 0.11, G.wr + 0.05, 0.03, 0.004); cap(W, s, 0.15, G.rr - 0.11, G.wr + 0.05, 0.023, deep); cap(W, s, 0.152, G.rr, G.wr, 0.03, alu);
    seam(W, bs, s, [[s * 0.6, 0.555, -0.7], [s * 0.6, 0.5, -0.735], [s * 0.6, 0.47, -0.7], [s * 0.6, 0.33, -0.745]]);
    // its hinge: a slewing ring as big as a dinner plate, bolted into the arm, running on a hollow drum you can put your head through
    const slew = (T, U, y0, z0, k, d) => { // T turns, U stands still; k: how big, d: how much further in than behind
      const race = (T, P, f, n = 44) => T.add(turn(P.map(([r, x]) => [r * k, s * (x ? x - d : 0)]), n).translate(0, y0, z0), f), bolts = (T, n, r, x, q) => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 6.283; T.add(turn([[0.001, 0.0045], [q * 0.55, 0.0045], [q * 0.6, 0.0062], [q, 0.0056], [q, -0.002]].map(([r, x]) => [r, s * x]), 8).translate(s * (x - d), y0 + Math.cos(a) * r * k, z0 + Math.sin(a) * r * k), steel); } };
      race(T, [[0.0985, 0.146], [0.0985, 0.201], [0.1005, 0.203], [0.1195, 0.203], [0.1225, 0.2], [0.1225, 0.184]], mach); bolts(T, 14, 0.111, 0.203, 0.0062 * k);
      race(U, [[0.0965, 0.15], [0.0965, 0.1965], [0.0995, 0.1965]], dk, 30); // the seal between them
      race(U, [[0.0945, 0.13], [0.0945, 0.2035], [0.093, 0.205], [0.08, 0.205], [0.0775, 0.2025], [0.0775, 0.188], [0.0755, 0.186], [0.0755, 0]], mach); bolts(U, 10, 0.0868, 0.205, 0.0044 * k); };
    slew(W, K, py, pz, 1, 0); slew(N, K, ny, nz, 0.83, 0.024);
    grips(S, M, [0.214, 0.893, 0.182], [0.327, 0.866, 0.115], 0.0165, fin(0x17120f, 0.8));
    // levers and switches down the side of the console
    for (let i = 0; i < 3; i++) K.add(rbox(0.012, 0.02, 0.034, 0.003, s * (0.12 - i * 0.017), 0.7 - i * 0.055, 0.185 - i * 0.075, -0.75), [fin(0x6c7fa6, 0.4, 0.3), fin(0xa8a49a, 0.5), HOT][i]);
    // far ahead, a pedal to put each boot against: ribbed, a lip under the heel, on an arm bolted to the belly
    const sole = (g) => place(g, s * 0.27, 0.36, 0.566, -0.65); K.add(sole(rbox(0.1, 0.012, 0.2, 0.005, 0, -0.0075, -0.015)), dk); for (let i = 0; i < 6; i++) K.add(sole(rbox(0.09, 0.005, 0.01, 0.0018, 0, -0.0005, -0.085 + i * 0.03)), alu); K.add(sole(rbox(0.1, 0.034, 0.01, 0.004, 0, 0.006, -0.116)), alu);
    K.add(tube([[0.15, 0.335, 0.502], [0.205, 0.334, 0.522], [0.245, 0.34, 0.558], [0.305, 0.341, 0.564]].map(([x, y, z]) => [s * x, y, z]), (t) => 0.019 - t * 0.006, 18, 10), alu); K.add(turn([[0.001, 0.183], [0.036, 0.183], [0.039, 0.179], [0.039, 0.155]].map(([r, x]) => [r, s * x]), 20).translate(0, 0.335, 0.502), steel); for (const [dy, dz] of [[0.026, 0], [-0.026, 0], [0, 0.028], [0, -0.028]]) K.add(stud(0.005, 0.004).rotateY(s * HP).translate(s * 0.183, 0.335 + dy * 0.98, 0.502 + dz), X.bolt);
  }
  // bars: one box-section yoke, pressed and welded, in the red of the bike. It turns on a stem behind the canopy, and its ends are the housings the grips stick out of
  { const L = [[-0.2145, 0.8925, 0.1835, 0.021, 0.0195], [-0.2125, 0.897, 0.194, 0.0245, 0.023], [-0.209, 0.911, 0.226, 0.0255, 0.024], [-0.2, 0.928, 0.272, 0.0255, 0.021], [-0.155, 0.9335, 0.288, 0.024, 0.0185], [-0.06, 0.9335, 0.284, 0.023, 0.0175]], P = [...L, ...L.map(([x, ...o]) => [-x, ...o]).reverse()], n = P.length - 1, dir = P.map((p, i) => { const h = (a, b) => { const v = V(b[0] - a[0], 0, b[2] - a[2]).normalize(); return v; }, a = i ? h(P[i - 1], p) : h(p, P[1]), b = i < n ? h(p, P[i + 1]) : a, m = a.clone().add(b).normalize(); return [m.z, -m.x, 1 / Math.max(0.6, m.dot(a))]; });
    const pow = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.24), yoke = sheet((v, u) => { const i = Math.round(u * n), a = v * 6.2832, [x, y, z, w, h] = P[i], [nx, nzz, k] = dir[i], q = pow(Math.cos(a)) * w * k; return [x + nx * q, y + pow(Math.sin(a)) * h, z + nzz * q]; }, 32, n); S.add(dent(yoke, number + 11, 0.0012, 14), red);
    for (const s of [1, -1]) { const e = V(s * 0.113, -0.027, -0.067).normalize(), g = turn([[0.001, -0.004], [0.0225, -0.004], [0.0225, 0.006], [0.0195, 0.0095], [0.001, 0.0095]], 18, 'y').applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, e)).translate(s * 0.2145, 0.8925, 0.1825); S.add(g, dk);
      S.add(rbox(0.026, 0.006, 0.05, 0.002, s * 0.2085, 0.9305, 0.219, -0.36), dk); for (let i = 0; i < 2; i++) S.add(rbox(0.013, 0.006, 0.012, 0.002, s * 0.2085, 0.927 + i * 0.0085, 0.2085 + i * 0.022, -0.36), i ? fin(0xa8a49a, 0.5) : HOT); for (const z of [0.245, 0.27]) S.add(stud(0.0045, 0.0035).rotateY(s * HP).translate(s * (0.2335 - (z - 0.245) * 0.25), 0.92 + (z - 0.245) * 0.3, z), X.bolt); }
    K.add(turn([[0.046, 0.9], [0.046, 0.908], [0.04, 0.911], [0.043, 0.9135], [0.036, 0.9165], [0.036, 0.922], [0.02, 0.922]], 24, 'y').translate(0, 0, 0.285), M.rubber); S.add(turn([[0.001, 0.96], [0.014, 0.96], [0.0165, 0.957], [0.0165, 0.95], [0.03, 0.95], [0.031, 0.948], [0.031, 0.94]], 6, 'y').translate(0, 0, 0.285), steel); }
  // console: a black box that slides down out of the cowl and stops at the belt buckle
  K.add(loft([[0.32, 0, 0.765, 0.135, 0.09, 0.35], [0.21, 0, 0.715, 0.13, 0.09, 0.32], [0.07, 0, 0.6, 0.084, 0.08, 0.32], [-0.05, 0, 0.515, 0.062, 0.055, 0.35], [-0.12, 0, 0.475, 0.05, 0.03, 0.4]], { seg: 34, sub: 5 }), con);
  K.add(rbox(0.17, 0.012, 0.1, 0.005, 0, 0.838, 0.185, -0.55), dk); K.add(rbox(0.09, 0.004, 0.07, 0.002, -0.022, 0.8465, 0.183, -0.55), fin(0x3fb8a8, 0.3, 0, 0, 1.1)); for (const [x, z] of [[0.05, 0.205], [0.05, 0.165]]) gauge(K, M, x, 0.846 + (z - 0.185) * 0.6, z, 0.018, -0.55);
  for (let i = 0; i < 6; i++) K.add(rbox(0.018, 0.01, 0.014, 0.003, (i % 3 - 1) * 0.032, 0.724 - Math.floor(i / 3) * 0.03, 0.1 - Math.floor(i / 3) * 0.035, -0.68), i === 4 ? HOT : i % 2 ? fin(0xa8a49a, 0.5) : fin(0x6c7fa6, 0.4, 0.3));
  // belly: a flat-bottomed boat full of cells
  const boat = dent(loft([[0.67, 0, 0.355, 0.12, 0.04, 0.5], [0.6, 0, 0.335, 0.162, 0.095, 0.4], [0.42, 0, 0.295, 0.184, 0.136, 0.32], [0.1, 0, 0.27, 0.192, 0.128, 0.3], [-0.2, 0, 0.268, 0.19, 0.126, 0.3], [-0.44, 0, 0.278, 0.182, 0.13, 0.34], [-0.55, 0, 0.29, 0.15, 0.11, 0.42], [-0.59, 0, 0.3, 0.1, 0.07, 0.5]], { seg: 40, sub: 4 }), number, 0.0016, 8), bo = new Skin([boat]); K.add(boat, red);
  for (const s of [1, -1]) { seam(K, bo, s, [[s * 0.6, 0.37, 0.56], [s * 0.6, 0.36, 0.3], [s * 0.6, 0.35, 0.16]]); seam(K, bo, s, [[s * 0.6, 0.4, 0.36], [s * 0.6, 0.18, 0.44]]); bo.patch(K, dk, [s * 0.6, 0.26, 0.5], [-s, 0, 0], 0.09, 0.05, 0.1, { nu: 6, nv: 5, chop: 0.3, t: 0.001, lift: 0.002 }); }
  K.add(turn([[0.0815, -0.12], [0.084, -0.117], [0.084, 0.117], [0.0815, 0.12]], 36).translate(0, ny, nz), M.cast); K.add(loft([[0.655, 0, 0.42, 0.06, 0.02, 0.4], [0.6, 0, 0.43, 0.105, 0.045, 0.36], [0.5, 0, 0.44, 0.11, 0.05, 0.36]], { seg: 20, sub: 1 }), M.cast); // the drum of the front arm goes right through too, on a saddle cast onto the belly
  K.add(loft([[0.539, 0, 0.548, 0.09, 0.05, 0.5], [0.49, 0, 0.54, 0.108, 0.13, 0.45], [0.28, 0, 0.55, 0.112, 0.16, 0.45], [0.1, 0, 0.45, 0.115, 0.09, 0.45], [-0.28, 0, 0.44, 0.14, 0.08, 0.45], [-0.405, 0, 0.46, 0.13, 0.1, 0.45]], { seg: 28, sub: 4 }), dk); // everything the plates hide
  // seat and the wall behind it
  K.add(dent(loft([[-0.06, 0, 0.5, 0.08, 0.025, 0.7], [-0.16, 0, 0.51, 0.15, 0.035, 0.6], [-0.36, 0, 0.515, 0.17, 0.045, 0.55], [-0.46, 0, 0.54, 0.165, 0.06, 0.55]], { seg: 28, sub: 5 }), number, 0.003, 14), fin(0x201513, 0.8));
  const wall = cut(dent(loft([[0.34, 0, -0.47, 0.15, 0.09, 0.4], [0.42, 0, -0.475, 0.178, 0.115, 0.32], [0.58, 0, -0.485, 0.187, 0.135, 0.28], [0.74, 0, -0.53, 0.186, 0.142, 0.28], [0.86, 0, -0.585, 0.178, 0.13, 0.3], [0.92, 0, -0.6, 0.15, 0.1, 0.4]], { axis: 'y', seg: 44, sub: 5 }), number + 2, 0.0016, 8), (x, y, z) => Math.hypot(y - py, z - pz) - 0.101 - 0.036 * sm((Math.abs(x) - 0.1) * 18)), ws = new Skin([wall]); K.add(wall, red); K.add(turn([[0.0985, -0.142], [0.101, -0.139], [0.101, -0.06], [0.096, -0.055], [0.096, 0.055], [0.101, 0.06], [0.101, 0.139], [0.0985, 0.142]], 40).translate(0, py, pz), M.cast); K.add(loft([[0.37, 0, -0.5, 0.125, 0.06, 0.4], [0.415, 0, -0.52, 0.12, 0.052, 0.4]], { axis: 'y', seg: 20, sub: 1 }), M.cast); // the drum goes right through, let into the belly below and the back rest above
  for (let i = 0; i < 4; i++) K.add(dent(loft([[0.6 + i * 0.062, 0, -0.362 - i * 0.024, 0.11, 0.012, 0.6], [0.612 + i * 0.062, 0, -0.366 - i * 0.024, 0.13, 0.026, 0.55], [0.644 + i * 0.062, 0, -0.378 - i * 0.024, 0.13, 0.026, 0.55], [0.656 + i * 0.062, 0, -0.383 - i * 0.024, 0.11, 0.012, 0.6]], { axis: 'y', seg: 24, sub: 3 }), i, 0.002, 18), fin(0x201513, 0.8));
  for (const s of [1, -1]) { seam(K, ws, s, [[s * 0.6, 0.66, -0.37], [s * 0.6, 0.66, -0.62]]); seam(K, ws, s, [[s * 0.6, 0.86, -0.5], [s * 0.6, 0.7, -0.44], [s * 0.6, 0.655, -0.43]]); }
  // tail: one shell from the back rest over the wheel. Inside it is a circle about the axle, the same hand's breadth from the tyre all the way round; outside it comes down out of the wall and thins out to the lamp
  const Rin = G.rr + 0.056, hoop = [[-1.12, 0.52, 0.16], [-0.95, 0.655, 0.178], [-0.8, 0.735, 0.182], [-0.62, 0.69, 0.183], [-0.4, 0.598, 0.181], [-0.2, 0.533, 0.178], [0, 0.494, 0.174], [0.3, 0.474, 0.172], [0.6, 0.465, 0.17], [0.82, 0.457, 0.166], [0.93, 0.447, 0.16]], shell = (u) => { const f = u * (hoop.length - 1), i = Math.min(hoop.length - 2, Math.floor(f)), k = f - i, h = (j) => { const g = (q) => hoop[clamp(q, 0, hoop.length - 1)][j], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a))); }; return [h(0), h(1), h(2)]; };
  const low = 0.318, skirt = (t) => Math.max(low, 0.664 > G.rr + low * Math.cos(t) ? (0.664 - G.rr) / Math.max(0.2, Math.cos(t)) : low), hem = (t) => (t < 0 ? skirt(t) : low + (skirt(0) - low) * (1 - sm(t * 2.6))), box = (a, e) => [Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), e), Math.pow(Math.abs(Math.sin(a)), e)];
  const pod = dent(sheet((v, u) => { const [t, R, w] = shell(u), b = hem(t), outer = v < 0.66, a = outer ? (v / 0.66) * Math.PI : ((1 - v) / 0.34) * Math.PI, [cx, sy] = box(a, outer ? 0.3 : 0.26), x = cx * (outer ? w : w - 0.013), q = b + (outer ? 0 : 0.002) + sy * ((outer ? R : Math.min(Rin, R - 0.012)) - b); return [x, G.rr + Math.cos(t) * q, G.wr - Math.sin(t) * q]; }, 66, 34), number + 3, 0.0015, 8, [[0.1, 0.9, -0.82, 0.06, 0.009]]), ps = new Skin([pod]); K.add(pod, red);
  { const [t, R, w] = shell(1), b = hem(t); K.add(sheet((v, u) => { const a = v * Math.PI, [cx, sy] = box(a, 0.3), [dx, dy] = box(a, 0.26), x = cx * w + (dx * (w - 0.013) - cx * w) * u, q = b + sy * (R - b) + (dy * (Rin - 0.002 - b) - sy * (R - b)) * u; return [x, G.rr + Math.cos(t) * q, G.wr - Math.sin(t) * q]; }, 40, 1), red); }
  const over = (t, q, x = 0) => [x, G.rr + Math.cos(t) * q, G.wr - Math.sin(t) * q];
  // behind the rider's neck stands a small triangle, boxed out of wide bar and open from the side: it holds the shoulder pad and takes the push down into the tail through a bolted foot
  { const top = new Skin([wall, pod]); top.patch(K, mach, [0, 1.3, -0.662], [0, -1, 0], 0.152, 0.222, 0, { nu: 8, nv: 10, chop: 0.2, t: 0.004, lift: 0.0045 }); top.lift = -0.004; const on = (x, z) => top.hit(V(x, 1.3, z), V(0, -1, 0))?.y ?? 0.93, corner = [[-0.576, on(0, -0.576)], [-0.592, 1.142], [-0.748, on(0, -0.748)]], way = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, P = []; let eye;
    corner.forEach((c, i) => { const p = way(corner[(i + 2) % 3], c), q = way(c, corner[(i + 1) % 3]), turnBy = Math.acos(clamp(p[0] * q[0] + p[1] * q[1], -1, 1)), R = 0.024, back = R * Math.tan(turnBy / 2), side = Math.sign(p[0] * q[1] - p[1] * q[0]) || 1, m = [c[0] - p[0] * back - p[1] * R * side, c[1] - p[1] * back + p[0] * R * side]; if (i === 1) eye = m; // rounded corners
      const from = Math.atan2(-p[0] * side, p[1] * side); for (let k = 0; k <= 6; k++) { const a = from + side * turnBy * (k / 6), n = [Math.cos(a), Math.sin(a)]; P.push([m[0] + n[0] * R, m[1] + n[1] * R, n[0], n[1]]); } });
    const t = 0.018, e = 0.0024, E = 0.0065, loop = [[1, 0, -E], [1, 0, -e], [1, e, 0], [1, E, 0], [1, t - E, 0], [1, t - e, 0], [1, t, -e], [1, t, -E], [-1, t, -E], [-1, t, -e], [-1, t - e, 0], [-1, t - E, 0], [-1, E, 0], [-1, e, 0], [-1, 0, -e], [-1, 0, -E], [1, 0, -E]], wide = (y) => 0.047 - 0.075 * (y - 0.93), n = P.length;
    K.add(dent(sheet((u, v) => { const [z, y, nz, ny] = P[Math.round(u * n) % n], [s, o, h] = loop[Math.round(v * 16)]; return [s * (wide(y) + h), y - ny * o, z - nz * o]; }, n, 16), number + 21, 0.0008, 14), red);
    for (const s of [1, -1]) { for (const z of [-0.596, -0.725]) K.add(turn([[0.001, 0.007], [0.0062, 0.007], [0.0075, 0.0055], [0.0075, 0]], 6, 'y').translate(s * 0.0645, on(s * 0.0645, z) + 0.003, z), steel); const [z, y] = eye; K.add(turn([[0.001, 0.007], [0.0075, 0.007], [0.009, 0.0045], [0.0135, 0.0035], [0.0135, 0]].map(([a, b]) => [a, s * (b + wide(y) - 0.001)]), 14).translate(0, y, z), steel); }
    { const [z, y] = eye; K.add(rod([-wide(y), y, z], [wide(y), y, z], 0.0085, 10), steel); } // a spacer through the top, so that the two flanks do not fold
    const [a, b] = corner, w = way(a, b), f = (d, h) => [0, a[1] + w[1] * d - w[0] * h, a[0] + w[0] * d + w[1] * h], lean = Math.atan2(w[0], w[1]); K.add(dent(rbox(0.13, 0.112, 0.024, 0.009, ...f(0.118, 0.059), lean), number + 22, 0.0014, 26), fin(0x201513, 0.8));
    K.add(rbox(0.112, 0.094, 0.006, 0.002, ...f(0.118, 0.045), lean), steel); for (const s of [0.026, -0.026]) K.add(rod(f(0.118 + s, -0.004), f(0.118 + s, 0.045), 0.0075, 10), steel); } // the pad stands off on two posts, set to where the shoulders are
  for (const s of [1, -1]) { seam(K, ps, s, Array.from({ length: 12 }, (_, i) => { const p = over(-0.62 + (i / 11) * 1.42, 0.405); return [s * 0.6, p[1], p[2]]; })); const [, ly, lz] = over(-0.5, 0.505), lx = Math.abs(ps.hit(V(s * 0.6, ly, lz), V(-s, 0, 0))?.x ?? 0.18) - 0.001; K.add(turn([[0.001, s * (lx + 0.008)], [0.03, s * (lx + 0.007)], [0.036, s * (lx - 0.002)]], 26).scale(1, 0.72, 1.3).translate(0, ly, lz), fin(0xe08a1c, 0.35, 0, 0, 0.9)); ring(K, s, lx, ly, lz, 0.045, 0.003); }
  if (!R.bare) ps.patch(K, X.plate, [-0.6, ...over(-0.1, 0.42).slice(1)], [1, 0, 0], 0.13, 0.07, -0.02, { bolt: X.bolt, seed: number + 5, lift: 0.004 });
  K.add(place(rbox(0.21, 0.032, 0.02, 0.007, 0, 0, 0), ...over(0.885, 0.4545), -0.885 + HP + Math.PI), dk); K.add(place(rbox(0.19, 0.017, 0.014, 0.005, 0, 0, 0), ...over(0.885, 0.4625), -0.885 + HP + Math.PI), M.tail);
  // lights: two slots across the nose, leaning back with the line of the plates
  { const bar = (g, d) => place(g, 0, 0.739 + d * 0.55, 1.085 + d * 0.83, -0.588); K.add(bar(rbox(0.29, 0.036, 0.026, 0.007, 0, 0, 0), 0), dk); for (const s of [1, -1]) K.add(bar(rbox(0.112, 0.021, 0.012, 0.004, s * 0.07, 0, 0), 0.0105), ICE); }
  stickers(grp, side, [[0, 1, 0.38, 0.648, 0.2, 0.05], [1, 1, 0.385, 0.555, 0.17, 0.03], [5, 1, 1.02, 0.672, 0.16, 0], [6, -1, 0.42, 0.655, 0.2, 0.02], [2, -1, 1.03, 0.665, 0.13, 0.1]]);
  const nm = plateAndGlass(number, { tint: M.gilt ? 'rgba(170,140,90,0.1)' : 'rgba(150,158,152,0.07)', film: 0.55 }); glaze(grp, nm, pane, () => { for (const s of [1, -1]) decal(grp, nm, 0.15, s * 0.19, 0.735, -0.56, 0, s * HP, 0); });
}
function feverGear(K, lvl) { // bigger capacitors, a second set of leads, and then it starts to glow
  const cop = fin(0xa0592c, 0.34, 0.92, 0.12), can = fin(0x2a2e31, 0.4, 0.5, 0.1);
  if (lvl >= 1) for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const z = 0.2 - i * 0.062; K.add(turn([[0.001, 0.05], [0.023, 0.048], [0.026, 0.04], [0.026, -0.05], [0.001, -0.055]], 14, 'y').translate(s * 0.158, 0.445, z), can); K.add(turn([[0.0265, 0.028], [0.0285, 0.024], [0.0285, 0.012], [0.0265, 0.008]], 14, 'y').translate(s * 0.158, 0.445, z), cop); }
  if (lvl >= 2) for (const s of [1, -1]) for (const o of [0, 0.026]) K.add(tube([[s * 0.112, 0.52, 0.42 - o], [s * 0.128, 0.455, 0.452 - o], [s * 0.172, 0.415, 0.462 - o], [s * 0.198, 0.37, 0.44 - o], [s * 0.18, 0.32, 0.4 - o]], 0.0085, 26, 8), cop);
  if (lvl >= 3) for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const y = 0.68 + i * 0.043, z = -0.44 - i * 0.015; K.add(rbox(0.012, 0.034, 0.05, 0.005, s * 0.187, y, z), can); K.add(rbox(0.006, 0.02, 0.036, 0.002, s * 0.1945, y, z), HOT); }
}

// ---- wheels ----------------------------------------------------------------------
const wire = (mat, M, r, w, o = {}) => makeWheel(mat, M, { r, w, kind: 'sport', spokes: 'wire', slick: true, ...o });
function dished(mat, M, r, w, x, f, seed) { // solid pressed-steel wheel
  const g = makeWheel(mat, M, { r, w, discs: 0, rim: M.chrome, spokes: 'none' }), K = new Mold({ worn: true }), Q = r - 0.075;
  for (const s of [1, -1]) { K.add(dent(turn([[0.001, x + 0.03], [Q * 0.2, x + 0.028], [Q * 0.26, x + 0.012], [Q * 0.6, x + 0.016], [Q * 0.9, x + 0.002], [Q, x - 0.02]].map(([a, b]) => [a, s * b]), 48), seed + s, 0.0018, 12, [[s * x, Q * 0.55, Q * 0.2, 0.05, 0.009]]), f); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; K.add(turn([[0.01, 0], [0.01, s * 0.01], [0.001, s * 0.012]], 8).translate(s * (x + 0.026), Math.cos(a) * Q * 0.14, Math.sin(a) * Q * 0.14), X.bolt); } }
  const d = K.mesh(mat); g.add(d); return g;
}
// a small bar with its corners and its outer edge taken off, open where it stands on something: a third of what a rounded box costs, and there are a hundred
function vane(w, h, d, b) {
  const P = [], C = (x, k) => { const y = h / 2 - k, z = d / 2 - k, c = b - k * 0.6; return [[x, -y + c, z], [x, y - c, z], [x, y, z - c], [x, y, -z + c], [x, y - c, -z], [x, -y + c, -z], [x, -y, -z + c], [x, -y, z - c]]; }, L = [C(0, 0), C(w - b, 0), C(w, b * 0.8)];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) { const q = (i + 1) % 8, [a, e, c, g] = [L[j][i], L[j][q], L[j + 1][q], L[j + 1][i]]; P.push(...a, ...c, ...e, ...a, ...g, ...c); } for (let i = 1; i < 7; i++) P.push(...L[2][0], ...L[2][i + 1], ...L[2][i]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
function turbine(mat, M, r, w, x, brake = false) { // closed black wheel, vanes round the rim
  const f = fin(0x17181a, 0.6, 0.15, 0.05), g = makeWheel(mat, M, { r, w, discs: 0, rim: f, spokes: 'none', slick: true, rubber: [0x191919, 0x121212, 0x161616] }), K = new Mold(), Q = r - 0.075;
  for (const s of [1, -1]) { K.add(turn([[0.001, x], [Q * 0.8, x], [Q * 0.99, x - 0.016]].map(([a, b]) => [a, s * b]), 48), f); for (let i = 0; i < 26; i++) K.add(place(vane(0.012, 0.055, 0.009, 0.003), s * (x - 0.004), 0, 0, 0, s < 0 ? Math.PI : 0, 0).translate(0, Q * 0.86, 0).rotateX((i / 26) * 6.283), f); }
  if (brake) for (const s of [1, -1]) { K.add(turn([[0.052, x - 0.002], [0.054, x + 0.016], [0.1, x + 0.022], [0.108, x + 0.022]].map(([a, b]) => [a, s * b]), 30), M.cast); K.add(turn([[0.106, 0.0935], [0.158, 0.0935], [0.158, 0.0995], [0.106, 0.0995], [0.106, 0.0935]].map(([a, b]) => [a, s * b]), 44), { ...M.chrome, r: 0.4, rust: 0.16, c: (a, y, z) => (Math.hypot(y, z) < 0.112 ? 0x5a3a26 : 0x8d8a84) }); }
  g.add(K.mesh(mat)); return g;
}

function disc(mat, M, r, w, x, seed) { // fat tyre on a pressed disc; most of it is behind a cover anyway
  const g = makeWheel(mat, M, { r, w, discs: 0, rim: fin(0x17181a, 0.6, 0.15, 0.05), spokes: 'none', slick: true }), K = new Mold({ fine: true }), Q = r - 0.075, pol = { ...fin(0, 0.13, 1, 0), k: CLS.GLASS, c: (x, y, z) => { const q = Math.hypot(y, z) / Q, n = noise3(y * 9 + seed, z * 9, x) * 0.6 + noise3(y * 31, z * 31, seed) * 0.4; return mix(mix(0xd6d4ce, 0x9c988f, clamp(n * 1.7 - 0.55, 0, 1)), 0x57493a, clamp(sm((q - 0.93) * 14) * 0.8 + (q > 0.57 && q < 0.63 ? 0.55 : 0), 0, 1)); } }; // spun and polished, and kept that way: no mud on it
  for (const s of [1, -1]) { K.add(dent(turn([[0.001, x + 0.004], [Q * 0.3, x + 0.0035], [Q * 0.56, x + 0.001], [Q * 0.6, x - 0.003], [Q * 0.64, x - 0.003], [Q * 0.68, x + 0.001], [Q * 0.86, x], [Q * 0.96, x - 0.003], [Q, x - 0.018]].map(([a, b]) => [a, s * b]), 52), seed + s, 0.0012, 14), pol); for (let i = 0; i < 12; i++) K.add(turn([[0.0085, 0], [0.0085, s * 0.008], [0.001, s * 0.01]], 6).translate(s * x, Math.cos((i / 12) * 6.283) * Q * 0.92, Math.sin((i / 12) * 6.283) * Q * 0.92), X.bolt); }
  g.add(K.mesh(mat)); return g;
}

const PLATED = { ...fin(0xa9a59b, 0.2, 0.96, 0.848), clean: true }, SPOKES = { ...fin(0x9a968c, 0.3, 0.95, 0.3), clean: true }; // rims somebody still polishes: rust has got a hold here and there

// ---- the catalogue ------------------------------------------------------------------
// tail: where the tail lamp is. rack: [y, z] of the shelf town parts hang from, and
// legs down to the frame. discs: [front x, rear x, scale] for bigger brakes.
export const CUSTOMS = {
  rat: {
    rig: raked({ wf: 1.08, wr: -0.7, rf: 0.365, rr: 0.335, rake: 0.69, armP: [0, 0.4, -0.2], sag: 0.012, maxF: 0.05, maxR: 0.02, maxSteer: 0.42 }), build: buildRat, tail: [0, 0.62, -1.01], rack: [0.9, -1.0, [0.112, 0.55, -0.853]], discs: [0.05, 0.05, 0.86], oneDisc: true,
    wheels: (mat, M) => [wire(mat, M, 0.365, 0.072, { discs: 0, rim: X.rusty, hub: X.rusty, slick: false }), wire(mat, M, 0.335, 0.165, { discs: 0, rim: M.dark, hub: X.plate, slick: false })],
    engine: engineKit({ pipe: [[0.05, 0.66, 0.2], [0.12, 0.56, 0.26], [0.17, 0.36, 0.16], [0.175, 0.31, -0.1], [0.19, 0.36, -0.5]], blower: [0.15, 0.61, 0.07], stacks: [[[-0.08, 0.66, 0.14], [-0.15, 0.7, 0.12], [-0.19, 0.8, 0.04]], [[-0.08, 0.66, 0.0], [-0.15, 0.69, -0.03], [-0.19, 0.78, -0.12]]], cover: [0.12, 0.024, 0.12, 0.008, 0, 0.775, 0.07] }), lamps: [[0, 0.885, 0.89]], leg: 0.112, room: 1.22,
  },
  bob: {
    rig: raked({ wf: 0.74, wr: -0.7, rf: 0.345, rr: 0.345, rake: 0.47, armP: [0, 0.4, -0.2], sag: 0.018, maxF: 0.055, maxR: 0.03 }), build: buildBob, tail: [0, 0.58, -1.05], rack: [0.84, -0.9, [0.11, 0.588, -0.94]], discs: [0.07, 0.06, 1], oneDisc: true,
    wheels: (mat, M) => [wire(mat, M, 0.345, 0.15, { discs: 1, rim: M.dark, slick: false, rubber: [0x24221e, 0x191816, 0x211f1b] }), wire(mat, M, 0.345, 0.165, { discs: 1, rim: M.dark, slick: false, rubber: [0x24221e, 0x191816, 0x211f1b] })],
    engine: engineKit({ pipe: [[0.05, 0.64, 0.16], [0.12, 0.54, 0.22], [0.165, 0.34, 0.12], [0.17, 0.3, -0.12], [0.185, 0.34, -0.46]], blower: [0.15, 0.6, 0.03], stacks: [[[-0.08, 0.64, 0.1], [-0.15, 0.68, 0.08], [-0.19, 0.78, 0.0]], [[-0.08, 0.64, -0.04], [-0.15, 0.67, -0.07], [-0.19, 0.76, -0.16]]], cover: [0.12, 0.024, 0.12, 0.008, 0, 0.77, 0.03] }), lamps: [[0, 0.78, 0.66]], room: 1.02,
  },
  fat: {
    rig: raked({ wf: 0.92, wr: -0.82, rf: 0.34, rr: 0.34, rake: 0.54, armP: [0, 0.4, -0.3], sag: 0.022, maxF: 0.065, maxR: 0.05, maxSteer: 0.42 }), build: buildFat, tail: [0, 0.62, -1.14], rack: [0.96, -0.98, [0.110, 0.648, -0.975]], discs: [0.118, 0.13, 1], wide: true,
    wheels: (mat, M) => [dished(mat, M, 0.34, 0.17, 0.066, M.alloy, 3), dished(mat, M, 0.34, 0.215, 0.084, M.alloy, 5)],
    engine: engineKit({ pipe: [[0.06, 0.7, 0.24], [0.15, 0.6, 0.3], [0.2, 0.42, 0.26], [0.205, 0.34, 0.0], [0.21, 0.35, -0.5]], blower: [0.175, 0.66, 0.06], stacks: [[[-0.09, 0.7, 0.16], [-0.18, 0.73, 0.14], [-0.23, 0.82, 0.06]], [[-0.09, 0.7, 0.0], [-0.18, 0.72, -0.03], [-0.23, 0.8, -0.12]]] }), lamps: [[0, 0.902, 0.76], [0.215, 0.84, 0.74]], room: 1.17,
  },
  board: {
    rig: raked({ wf: 0.8, wr: -0.72, rf: 0.365, rr: 0.365, rake: 0.42, armP: [0, 0.4, -0.2], sag: 0.012, maxF: 0.045, maxR: 0.016 }), build: buildBoard, tail: [0, 0.73, -0.52], rack: [0.84, -0.8, [0.074, 0.390, -0.711]], discs: [0.0535, 0.056, 0.95], oneDisc: true, fore: true, aft: 1.24,
    wheels: (mat, M) => [wire(mat, M, 0.365, 0.066, { discs: 1, discAt: [0.047, 0.132], rim: M.paint, rubber: [0x6e6552, 0x8a8069, 0x7a705a], hubR: 0.9 }), wire(mat, M, 0.365, 0.074, { discs: 1, discAt: [0.049, 0.118], rim: M.paint, rubber: [0x6e6552, 0x8a8069, 0x7a705a], hubR: 0.9 })],
    engine: engineKit({ pipe: [[0.05, 0.66, 0.2], [0.1, 0.56, 0.26], [0.13, 0.36, 0.2], [0.135, 0.29, -0.02], [0.14, 0.31, -0.46]], blower: [0.15, 0.61, 0.075], stacks: [[[-0.07, 0.68, 0.16], [-0.13, 0.72, 0.14], [-0.17, 0.79, 0.08]], [[-0.07, 0.68, 0.0], [-0.13, 0.71, -0.02], [-0.17, 0.78, -0.08]]] }), lamps: [[0, 0.87, 0.8]], leg: 0.108, room: 1.06,
  },
  saint: {
    rig: raked({ wf: 0.87, wr: -0.8, rf: 0.365, rr: 0.365, rake: 0.43, armP: [0, 0.38, -0.25], sag: 0.012, maxF: 0.045, maxR: 0.018 }), build: buildSaint, tail: [0, 0.61, -0.57], rack: [0.72, -0.86, [0.1, 0.387, -0.796]], discs: [0.0565, 0.065, 0.95], oneDisc: true, fore: true,
    wheels: (mat, M) => [wire(mat, M, 0.365, 0.074, { discs: 1, discAt: [0.05, 0.132], rim: PLATED, spoke: SPOKES, hub: M.paint, hubR: 2.1 }), wire(mat, M, 0.365, 0.086, { discs: 1, discAt: [0.058, 0.124], rim: PLATED, spoke: SPOKES, hub: M.paint, hubR: 2.1 })],
    engine: engineKit({ pipe: [[0.02, 0.7, 0.2], [0.08, 0.66, 0.3], [0.125, 0.46, 0.33], [0.13, 0.27, 0.2], [0.135, 0.24, -0.1], [0.14, 0.31, -0.6]], blower: [-0.13, 0.62, -0.02], stacks: [[[-0.045, 0.672, 0.2], [-0.11, 0.7, 0.215], [-0.158, 0.775, 0.16], [-0.178, 0.86, 0.08]], [[0.045, 0.672, 0.2], [0.11, 0.69, 0.225], [0.158, 0.775, 0.16], [0.178, 0.86, 0.08]]] }), lamps: [[0, 0.862, 0.864]], leg: 0.108, room: 1.12,
  },
  regent: {
    rig: { ...hubbed({ wf: 1.02, wr: -0.92, rf: 0.345, rr: 0.345, bars: [0, 0.79, 0.42], armP: [0, 0.34, -0.525] }), turn: 0.1 }, build: buildRegent, tail: [0, 0.56, -1.27], rack: [0.84, -1.02, [0.077, 0.705, -0.979]], discs: [0.075, 0.07, 0.95],
    wheels: (mat, M) => [wire(mat, M, 0.345, 0.115, { discs: 0, rim: M.dark, hubR: 1.45 }), wire(mat, M, 0.345, 0.15, { discs: 1, rim: M.dark })],
    engine: engineKit({ pipe: [[0.245, 0.285, 0.07], [0.25, 0.262, 0], [0.245, 0.262, -0.2], [0.24, 0.268, -0.66]], blower: [-0.2, 0.6, -0.02], stacks: [[[-0.24, 0.41, 0.12], [-0.27, 0.49, 0.1], [-0.285, 0.57, 0.02]], [[0.24, 0.41, 0.12], [0.27, 0.49, 0.1], [0.285, 0.57, 0.02]]] }), lamps: [[0, 0.74, 0.62]], room: 1.26,
  },
  volt: {
    rig: { ...hubbed({ wf: 0.98, wr: -0.95, rf: 0.355, rr: 0.36, bars: [0, 0.87, 0.42], armP: [0, 0.35, -0.45] }), slide: V(0, Math.cos(SWEEP.rake), -Math.sin(SWEEP.rake)), turn: 0.08, hub: true }, carrier: true, build: buildVolt, tail: [0, 0.76, -0.66], whip: { x: 0.17, y: 0.614, z: -0.86 }, rack: [0.86, -0.9, [0.155, 0.6, -0.72]], discs: [0.108, 0.13, 1], electric: true, clean: true,
    wheels: (mat, M) => [turbine(mat, M, 0.355, 0.195, 0.07, true), turbine(mat, M, 0.36, 0.24, 0.09)], engine: voltGear, lamps: [[0, 0.732, 0.775]], room: 1.24,
  },
  fever: {
    rig: { ...hubbed({ wf: 1.08, wr: -1.02, rf: 0.352, rr: 0.368, bars: [0, 0.86, 0.285], armP: [0, 0.5, -0.53] }), noseP: V(0, 0.545, 0.61), maxF: 0.02, maxR: 0.03, turn: 0.05 }, build: buildFever, tail: [0, 0.66, -1.38], whip: { x: 0.13, y: 0.868, z: -1.1 }, rack: [0.985, -1.02, [0.1, 0.868, -1.01]], discs: [0.095, 0.12, 0.8], electric: true,
    wheels: (mat, M) => [disc(mat, M, 0.352, 0.18, 0.07, 3), disc(mat, M, 0.368, 0.24, 0.1, 7)], engine: feverGear, lamps: [[0, 0.745, 1.11]], room: 1.34,
  },
};
// Girders: the lines of a better brake go up the outside of the leg and end in a brass union strapped to it, where the lever's cable comes down
for (const [id, xs, r] of [['board', [0.0985, 0.0962, 0.0932], 0.0138], ['saint', [0.0993, 0.0985, 0.0975], 0.0135]]) {
  const G = CUSTOMS[id].rig, F = onFork(G), end = 0.352;
  CUSTOMS[id].hose = (K, M, first) => {
    if (first) { K.add(place(rbox(0.014, 0.036, 0.03, 0.004, 0, 0, 0), ...F(xs[2] - 0.001, end, 0.038), -G.rake), M_BRASS); clip(K, F(xs[2] - 0.0055 - r, end - 0.005, 0.0405), F(xs[2] - 0.0045, end - 0.005, 0.0405), r + 0.003, F.up); K.add(stud(0.006, 0.006).rotateY(HP).translate(...F(xs[2] + 0.006, end + 0.005, 0.038)), X.bolt); }
    const b = first ? 0.045 : 0.031; return [0.18, 0.26, 0.337].map((a, i) => F(xs[i], a, b));
  };
}
// the three out of the works below Mothercap
Object.assign(CUSTOMS, bitoBikes({ raked, hubbed }));
// the big flat twin, with these tools
Object.assign(CUSTOMS, boxerBikes({ raked, wire, engineKit, both, coil, barrel, onFork, forged, nut, forkSpring, bowden, clip, handLever, pullArm, wireTo, openEnd, gauge, stripe, pierced, outline: (eyes) => hull2(eyes.flatMap(([a, b, r]) => round2(a, b, r, 12))) }));
// the streamliner, driven on both wheels
Object.assign(CUSTOMS, streamBikes({ hubbed, wire, coil, forged, nut, bowden, handLever, wireTo, openEnd }));
// the black twin, with these
Object.assign(CUSTOMS, scalpelBikes({ raked, both, coil, onFork, forged, bowden, clip, handLever, pullArm, wireTo, openEnd, headStem, forkAxle, spun }));
// the motocrosser everybody starts on, and the old iron two-stroke
Object.assign(CUSTOMS, crossBike({ raked, wire }));
Object.assign(CUSTOMS, strokeBike({ raked, wire, engineKit, both, coil, barrel, onFork, forged, nut, forkSpring, bowden, clip, handLever, pullArm, wireTo, stripe }));
