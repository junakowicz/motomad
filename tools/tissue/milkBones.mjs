import { Solid, curve, inset, mix } from './field.mjs';

// The skeleton of MILK TEETH, drawn by hand along the way the loads go. Metres, bike space: x to the rider's left (only x > 0 is
// said, the other side is its mirror image), y up, z ahead. A point is [x, y, z, r].
// Everything between two nodes is straight, because what only pushes or pulls is: a truss carved from ivory. A strut is a blade with a ridge on it, thinner
// half way than at its ends, and where struts meet there is a small fillet and nothing more. What carries much is thick, what only holds it straight is thin.
//
//   fore  turns with the bars: a straight leg either side with a socket in it, a knee over the wheel, and from there a hood over the steering head
//   tusk  goes up and down with the front wheel: the axle at its tip, its root in the socket, and on the root a hook for the muscle that pushes it out
//   back  a beam from the head to the hip, a post from the head down to the keel, the keel level. The muscles pull the crank towards the shoulder and
//         towards the foot of the post; from the crank a fan of struts goes to everything that has to answer
//   hind  the back wheel's limb, one triangle: a level stay from the pivot to the axle, a horn over it where the springs pull, thinner struts between them
//   spoke one fifth of a wheel
export const WF = 0.735, RF = 0.305, WR = -0.72, RR = 0.32, RAKE = 0.42, TAN = Math.tan(RAKE), AX = (y) => WF - (y - RF) * TAN - 0.02;
// the tusks slide along the steering axis: a line TZ(y) in the side view, x out from the middle. LIP: how high the mouth of the socket is
export const TX = 0.1175, LIP = 0.565, TZ = (y) => 0.652 - (y - 0.60) * TAN, HOOK = [0.703, 0.547];
// where the back limb turns, level with the axle; the pulley of the tendons over it; the crank
export const HIP = [0.320, -0.215], PULLEY = [0.400, -0.215], CRANK = [0.388, -0.055];

const RIDGE = { n: [1, 0, 0], flat: 0.66, e: 1.34 }, rod = (p, o = RIDGE) => ({ p, ...o }), bar = (...p) => ({ p }); // bar: a round one, for what goes across
// from node to node, w: how much of it is left half way
const strut = (a, b, w = 0.68, o = RIDGE) => rod([a, ...[0.22, 0.42, 0.58, 0.78].map((t, i) => on(a, b, t, mix(a[3], b[3], t) * (i % 3 ? w : mix(1, w, 0.72)))), b], o);
const line = (P, o = {}) => ({ p: curve(P, o.sub ?? 6), ...o }), on = (a, b, t, r) => [0, 1, 2].map((i) => mix(a[i], b[i], t)).concat(r); // a point on the way from a to b
const boss = (x, t, r, [y, z], n = 18) => ({ plate: Array.from({ length: n }, (_, i) => [y + r * Math.cos((i / n) * 6.2832), z + r * Math.sin((i / n) * 6.2832)]), x: [x, 0, 0, 0, 0], t, c: 0.004 }); // a round eye with flat sides
// a web between two chords, as thick as 2 t, and the holes in it. A hole is three or more nodes [y, z], each side of it then moved in by half of what stays there
const web = (S, x, t, P, holes, k = 0.0045) => { S.add(0.004, [{ plate: P, x, t, c: 0.0045, r: 0.004 }], k); if (holes.length) S.cut(0.0045, holes.map(([d, ...N]) => ({ plate: inset(N, d), x, t: 0.05, c: 0, r: 0.0085 }))); return S; };
const cylinder = (y0, y1, r) => ({ p: [[0, y0, AX(y0), r], [0, y1, AX(y1), r]] });
const turned = (x, y, z, a) => { const dz = z - AX(y); return [x * Math.cos(a) + dz * Math.sin(a), y, AX(y) + dz * Math.cos(a) - x * Math.sin(a)]; };
// a flat hole with a round outline: from x - t to x + t, r round the points [y, z]
const slab = (x, t, r, P) => ({ p: P.map(([y, z]) => [x, y, z, r]), n: [1, 0, 0], flat: t / r });
// what the tusk needs on its way: half its width `r` and half its thickness `t` from y0 to y1 on its line, both already with the travel in them
const way = (y0, y1, r, t, dz = 0) => ({ p: [[TX, y0, TZ(y0) + dz, r], [TX, y1, TZ(y1) + dz, r]], n: [1, 0, 0], flat: t / r });
const UPW = [Math.sin(RAKE), Math.cos(RAKE)], off = (y, d, x, r) => [x, y + UPW[0] * d, TZ(y) + UPW[1] * d, r]; // d: ahead of the tusk's line, square to it
const T = (y, dz) => AX(y) + dz;

export function fore() {
  const S = new Solid(), knee = off(0.745, 0.0560, 0.1155, 0.0225), brow = [0.098, 0.905, 0.512, 0.0215], low = [0.1105, 0.735, T(0.735, -0.028), 0.0190], lid = [0.102, 0.915, T(0.915, -0.046), 0.0185], N = [knee, brow, lid, low].map((p) => [p[1], p[2]]);
  // the head of it: a web with two holes, and a strut between them from the neck's rim up to the brow
  web(S, [0.1080, 0.80, 0.52, -0.055, 0.03], 0.0090, N, [[[0.010, 0.0115, -0.05], N[0], N[1], N[3]], [[0.0115, 0.012, 0.012], N[3], N[1], N[2]]]);
  // the leg: two edges that run along the tusk. The front one goes over the knee to the hood, the rear one ends at the rim round the neck
  S.add(0.0045, [rod([off(LIP + 0.004, 0.0478, TX, 0.0135), off(0.602, 0.0520, TX, 0.0165), knee, brow]), rod([off(LIP + 0.004, -0.0470, TX, 0.0130), off(0.606, -0.0655, TX, 0.0165), low, lid])], 0.005);
  // the way the tusk goes (it comes up 60 mm and hangs down 25), its hook, and the muscle behind it
  S.cut(0.003, [way(0.44, 0.625, 0.0365, 0.0235), way(0.60, 0.790, 0.0275, 0.0190), { p: [[TX, 0.690, 0.590, 0.021], [TX, 0.776, 0.552, 0.0215], [TX + 0.002, 0.777, 0.526, 0.0195]] }, { p: [[TX + 0.002, 0.655, 0.566, 0.018], [TX + 0.002, 0.772, 0.514, 0.017]], n: [1, 0, 0], flat: 1.05 }, { p: [[TX + 0.002, 0.572, 0.616, 0.0165], [TX + 0.002, 0.620, 0.592, 0.0235], [TX + 0.002, 0.665, 0.571, 0.0215]] }, { p: [[TX + 0.002, 0.668, 0.560, 0.0165], [TX + 0.002, 0.690, 0.552, 0.0165]] }]);
  // the mouth: a lip all the way round. Above it straps hold root and muscle in, as they do in a finger
  const ov = (y, fw, bk, xo, xi, r, ri) => [bar(off(y, fw, TX, r * 1.15), off(y, fw * 0.62, mix(TX, xo, 0.86), r), off(y, 0, xo, r), off(y, bk * 0.62, mix(TX, xo, 0.86), r), off(y, bk, TX, r * 1.15)), bar(off(y, fw, TX, r * 1.1), off(y, fw * 0.62, mix(TX, xi, 0.86), ri), off(y, 0, xi, ri), off(y, bk * 0.62, mix(TX, xi, 0.86), ri), off(y, bk, TX, r * 1.1))];
  S.add(0.004, ov(LIP, 0.0478, -0.0470, 0.1500, 0.0900, 0.0096, 0.0062), 0.006);
  S.add(0.004, [bar(off(0.596, 0.0530, 0.120, 0.0120), off(0.602, 0.022, 0.1460, 0.0088), off(0.616, -0.044, 0.1490, 0.0086), off(0.620, -0.0655, 0.122, 0.0120)), bar(off(0.650, 0.0560, 0.119, 0.0120), off(0.656, 0.024, 0.1445, 0.0088), off(0.662, -0.048, 0.1475, 0.0084), off(0.662, -0.0695, 0.119, 0.0105)),
    bar(off(0.620, 0.0550, 0.114, 0.0090), off(0.626, 0.010, 0.0922, 0.0060), off(0.624, -0.046, 0.0930, 0.0060), off(0.620, -0.0660, 0.114, 0.0090)), bar(off(0.688, 0.0580, 0.112, 0.0090), off(0.690, 0.010, 0.0922, 0.0060), off(0.674, -0.052, 0.0930, 0.0062), off(0.662, -0.0695, 0.110, 0.0085))], 0.006);
  // the hood: two flat sides that meet in a ridge over the steering head, a rim behind that keeps its distance to the socket however the bars are turned
  S.add(0.005, [{ plate: [[-0.02, 0.538], [0.098, 0.519], [0.102, 0.392], [0.05, T(0.938, -0.090)], [-0.02, T(0.945, -0.098)]], lie: true, x: [0.940, 0, 0.45, -0.24, -0.16], t: 0.0085, c: 0.004 }, rod([brow, [0.102, 0.915, T(0.915, -0.046), 0.0160]]), bar([0, 0.922, 0.530, 0.0165], brow), bar([0, 0.940, T(0.940, 0.02), 0.026], [0, 0.944, T(0.944, -0.05), 0.022])], 0.007);
  // the brow over the wheel, with the lamp in it, and the lower jaw
  S.add(0.005, [bar([0, 0.808, 0.672, 0.0160], [0.113, 0.782, 0.634, 0.0145]), bar([0, 0.696, T(0.696, 0.055), 0.016], [0.0860, 0.697, T(0.697, 0.058), 0.0080]), bar([0, 0.684, T(0.684, -0.004), 0.030], [0.06, 0.680, T(0.680, 0.000), 0.0205], [0.105, 0.669, 0.527, 0.0130])], 0.007);
  // horns: the bars grow out of the hood
  S.add(0.005, [rod([[0.096, 0.892, 0.520, 0.0240], [0.172, 0.911, 0.441, 0.0168]], {}), rod([[0.113, 0.826, 0.585, 0.0130], [0.143, 0.893, 0.468, 0.0115]], {})], 0.007);
  // room for the neck of the back to swing in
  S.cut(0.004, [cylinder(0.728, 0.872, 0.056), ...[0, 0.16, 0.32, 0.48, 0.62, 0.76].flatMap((a) => [0.728, 0.79, 0.846].map((y) => { const p = turned(0, y, AX(y) - 0.045, -a), q = turned(0, y, AX(y) - 0.17, -a); return { p: [[0, y, AX(y), 0.040], [...p, a > 0.7 ? 0.034 : 0.044], [...q, a > 0.7 ? 0.036 : a > 0.5 ? 0.044 : 0.050]] }; }))]);
  return S;
}

// the beam: how high its two edges are over z, and how far out
const YU = (z) => 0.735 + (z + 0.205) * 0.3535, YL = (z) => 0.602 + (z + 0.230) * 0.3010, XB = (z) => 0.104 + (z + 0.22) * 0.0185, up = (z, r) => [XB(z), YU(z), z, r], lo = (z, r) => [XB(z), YL(z), z, r];
export function back() {
  const S = new Solid(), [cy, cz] = CRANK, [hy, hz] = HIP, X = 0.098, C = [X, cy, cz, 0.020], hip = [0.104, YL(-0.230), -0.230, 0.0270], chin = [0.0790, 0.362, 0.3130, 0.0265], keel = [0.0845, 0.303, 0.232, 0.0255], neck = [0.113, 0.728, T(0.728, -0.106), 0.0275];
  // the beam: a web between two straight edges. In front, where the shoulder's load comes in, it stays whole and is a shield; behind it two holes, then it is whole again at the hip
  const U = (z) => [YU(z), z], O = (z) => [YL(z), z], M = (z) => [mix(YL(z), YU(z), 0.5), z], face = (a, b, s) => web(S, [0.1190, M(0)[0], 0, -s * 0.17, 0.0165 + s * 0.17 * 0.3273], 0.0085, [M(b), M(a), s > 0 ? U(a) : O(a), s > 0 ? U(b) : O(b)], []); // two flat faces that meet in an edge half way up
  face(0.402, 0.034, 1); face(0.402, 0.034, -1); web(S, [0.1080, 0.70, 0.0, -0.006, 0.0195], 0.0085, [U(0.060), U(-0.205), O(-0.230), O(0.060)], [[[0, 0, 0.0145], O(0.034), U(0.034), U(-0.082)], [[0.0145, 0, 0], O(0.022), U(-0.094), O(-0.094)]]);
  S.add(0.0045, [rod([up(0.341, 0.0245), up(0.20, 0.0265), up(-0.205, 0.0225)]), rod([lo(0.390, 0.0230), hip]), strut(up(-0.205, 0.0230), hip, 0.90)], 0.005);
  // the shield's two sides go on over the top and meet in the spine; ribs behind
  const ys = (z) => 0.765 + (z + 0.125) * 0.415; S.add(0.0045, [{ plate: [[-0.02, 0.322], [-0.02, 0.150], [0.108, 0.100], [0.114, 0.338]], lie: true, x: [ys(0.24) + 0.002, 0, 0.24, -0.285, 0.375], t: 0.0070, c: 0.004 }, bar([0, ys(0.31), 0.31, 0.0170], [0, ys(-0.125), -0.125, 0.0135]), ...[[0.120, 0.050, 0.0120], [0.010, -0.050, 0.0110], [-0.110, -0.155, 0.0115]].map(([a, b, r]) => bar([0, ys(a), a, r], up(b, r)))], 0.006);
  // the lip of the socket
  S.add(0.0045, [rod([neck, [0.117, 0.745, T(0.745, -0.095), 0.0160], [0.117, 0.900, T(0.900, -0.095), 0.0165], [0.110, 0.928, T(0.928, -0.104), 0.0170]]), bar([0.110, 0.928, T(0.928, -0.104), 0.0140], [0.066, 0.943, T(0.943, -0.146), 0.0145], [0, 0.948, T(0.948, -0.158), 0.0155])], 0.006);
  // the post, its chin, the keel, and what goes up from the post to the beam
  S.add(0.0060, [strut(chin, neck, 0.84), rod([chin, keel, [0.0905, 0.303, 0.010, 0.0205], [0.0955, 0.303, hz, 0.0265]]), strut(on(chin, neck, 0.48, 0.0200), lo(0.178, 0.0225), 0.66)], 0.007);
  // the hip: a post from the beam down to the pivot, and what goes out from the crank: up to where the shield ends, back to the hip, back to the pivot, down to the keel
  S.add(0.0060, [strut(hip, [X, hy, hz, 0.0280], 0.80, { n: [1, 0, 0], flat: 0.50, e: 1.5 }), strut(C, [X, hy + 0.004, hz, 0.0245], 0.80), strut([X, cy, cz, 0.0240], [0.104, YL(-0.215), -0.215, 0.0230], 0.66), strut([X, cy, cz, 0.0250], lo(0.045, 0.0245), 0.66), strut([X, cy, cz, 0.0235], [0.0865, 0.303, 0.112, 0.0220], 0.70), boss(X, 0.0165, 0.0580, CRANK), boss(X, 0.0165, 0.0350, HIP), boss(0.0945, 0.0080, 0.0270, PULLEY)], 0.006);
  // what goes across
  S.add(0.005, [bar([0, 0.276, 0.10, 0.0125], [0.084, 0.299, 0.10, 0.0140]), bar([0, 0.288, 0.215, 0.0115], [0.080, 0.300, 0.235, 0.0135]), bar([0, 0.404, 0.331, 0.0165], [0.0800, 0.404, 0.3220, 0.0175]), bar([0, 0.552, 0.368, 0.0105], [0.096, 0.552, 0.3650, 0.0120]), bar([0, 0.742, 0.352, 0.0165], [0.114, 0.776, 0.352, 0.0155]), bar([0, 0.598, -0.240, 0.0135], [0.104, 0.592, -0.232, 0.0140])], 0.006);
  // the seat's rails: a web between two edges, two holes in it
  const r0 = [0.103, 0.742, -0.135, 0.0205], r1 = [0.040, 0.774, -0.570, 0.0150], q0 = [0.103, 0.630, -0.224, 0.0185], q1 = [0.047, 0.764, -0.545, 0.0150], R = (t) => [mix(r0[1], r1[1], t), mix(r0[2], r1[2], t)], Q = (t) => [mix(q0[1], q1[1], t), mix(q0[2], q1[2], t)], rib = (t, r) => { const a = on(r0, r1, t, r); return bar([0, a[1], a[2], r], a); };
  web(S, [0.0985, 0.70, -0.224, 0, 0.158], 0.0065, [R(0), R(1), Q(1), Q(0)], [[[0.004, 0.0105, 0.009], R(0.16), R(0.50), Q(0.17)], [[0.0105, 0.004, 0.006], Q(0.215), R(0.55), Q(0.74)]]);
  S.add(0.0045, [rod([r0, r1]), rod([q0, q1]), bar(r1, [0, 0.782, -0.600, 0.0135]), rib(0.33, 0.0110), rib(0.62, 0.0095), bar([0, 0.742, -0.508, 0.0145], on(q0, q1, 0.885, 0.0135))], 0.005);
  // nothing nearer to the ball than this, and room for the horns at full lock; flat faces where the crank, the arm and what they pull at turn; then the neck that goes into the ball
  S.cut(0.003, [cylinder(0.58, 0.915, 0.1325), cylinder(0.90, 1.05, 0.127), ...[0.22, 0.34, 0.46].map((a) => ({ p: [[...turned(0.136, 0.892, 0.450, a), 0.031], [...turned(0.172, 0.908, 0.437, a), 0.027]] })), ...[0.40, 0.47].map((a) => ({ p: [[...turned(0.142, 0.876, 0.452, a), 0.0285]] }))]);
  const sunk = [boss(0.1375, 0.0385, 0.0920, CRANK, 24), { plate: [[0.366, -0.05], [0.366, -0.262], [0.436, -0.262], [0.452, -0.05]], x: [0.1375, 0, 0, 0, 0], t: 0.0385, c: 0.001 }];
  S.cut(0.006, sunk.map((q) => ({ ...q, flare: 1.7 }))); // with a slope down into them
  S.cut(0.002, [...sunk, slab(0.030, 0.0525, 0.088, [[cy, cz], [cy + 0.01, cz + 0.02]]), slab(0.030, 0.0520, 0.070, [[hy, hz - 0.06], [hy, hz]])]);
  S.add(0.0045, [rod([[0.104, 0.556, -0.228, 0.0215], [0.1500, 0.470, -0.213, 0.0165], [0.1525, 0.360, -0.202, 0.0165]]), bar([0.103, 0.318, -0.214, 0.0140], [0.1510, 0.355, -0.203, 0.0115])], 0.006); // what the footrest stands on
  S.add(0.007, [{ p: [[0, 0.728, AX(0.728), 0.040], [0, 0.852, AX(0.852), 0.040]] }, bar([0, 0.742, AX(0.742), 0.034], [0.058, 0.735, 0.385, 0.0225], [0.106, 0.780, 0.322, 0.0190]), bar([0, 0.840, AX(0.840), 0.034], [0.048, 0.853, 0.333, 0.0185], [0.108, 0.882, 0.268, 0.0165]), bar([0.026, 0.745, 0.425, 0.017], [0.050, 0.852, 0.335, 0.0145])], 0.007);
  return S;
}

// Two tendons go through between this limb's inner strut and its outer ones, at x 0.103 to 0.128: what stands in front of the wheel is nearer in, the rest farther out
export function hind() {
  const S = new Solid(), [hy, hz] = HIP, a0 = [0.122, hy, -0.365, 0.0260], a1 = [0.1480, hy, -0.465, 0.0255], a2 = [0.1510, hy, -0.700, 0.0215], horn = [0.136, 0.628, -0.372, 0.0275], tip = [0.1510, 0.338, -0.706, 0.0205], B = (z) => [hy, z], H = (t) => [mix(horn[1], tip[1], t), mix(horn[2], tip[2], t)];
  // a web from the horn to the axle. Its holes get smaller towards the axle, as the load that is left in it does
  web(S, [0.1435, 0.45, -0.40, -0.016, -0.026], 0.0080, [B(-0.385), H(0), H(1), B(-0.700)], [[[0.0125, 0.012, 0.0120], B(-0.402), H(0.015), H(0.40)], [[0.0120, 0.0105, 0.012], B(-0.402), H(0.40), B(-0.545)], [[0.0105, 0.010, 0.0085], B(-0.545), H(0.40), H(0.715)], [[0.0085, 0.006, 0.010], B(-0.545), H(0.715), B(-0.640)]]);
  S.add(0.0050, [rod([[0.056, hy, hz, 0.0265], [0.064, hy, -0.262, 0.0260], a0, a1, a2, [0.151, hy, -0.750, 0.0210]]), rod([horn, tip]), rod([[0.055, hy + 0.004, hz - 0.004, 0.0245], [0.059, 0.392, -0.252, 0.0200], [0.067, 0.470, -0.291, 0.0190], [0.103, 0.562, -0.338, 0.0215], horn])], 0.006);
  S.add(0.005, [bar([0, hy, hz, 0.0260], [0.056, hy, hz, 0.0260]), bar([0, hy + 0.012, -0.300, 0.0170], [0.086, hy, -0.300, 0.0180]), bar([0, 0.614, -0.368, 0.0155], [0.100, 0.614, -0.368, 0.0160], horn), bar([0, 0.478, -0.292, 0.0120], [0.070, 0.478, -0.2955, 0.0130])], 0.006);
  S.cut(0.002, [{ plate: [[0.2805, -0.40], [0.2805, -0.80], [0.3595, -0.80], [0.3595, -0.665], [0.30, -0.655]], x: [0.2050, 0, 0, 0, 0], t: 0.0385, c: 0.001 }]); // a flat place for the axle's plate
  S.cut(0.003, [{ p: [[0.1155, 0.4245, -0.215, 0.0135], [0.1155, 0.4105, -0.72, 0.0135]], n: [1, 0, 0], flat: 1.24 }, boss(0.1130, 0.0165, 0.1000, [RR, WR], 26)]); // two tendons run here, and the cams they pull at swing in there
  S.add(0.004, [bar([0.120, hy - 0.010, -0.364, 0.0120], [0.1150, hy - 0.036, -0.366, 0.0095])], 0.005); // where the muscles that bring the cams back hold on
  return S;
}

// the tusk: fattest where it goes into the socket, the axle through its tip, two ears for the caliper, and the root with its hook
export function tusk() {
  const S = new Solid(), at = (y, r, dz = 0) => [TX, y, TZ(y) + dz, r], b = { n: [1, 0, 0], flat: 0.60 };
  S.add(0.008, [line([[TX, RF, WF, 0.0275], [TX, 0.358, 0.7335, 0.0248], [TX, 0.415, 0.7245, 0.0285], at(0.475, 0.0318), at(0.540, 0.0320), at(0.585, 0.0270), at(0.625, 0.0215), at(0.690, 0.0200), at(0.7120, 0.0200)], b), line([at(0.690, 0.018), [TX, 0.712, 0.586, 0.0165], [TX + 0.002, HOOK[0] + 0.004, HOOK[1] + 0.008, 0.0140], [TX + 0.002, HOOK[0] - 0.008, HOOK[1] + 0.005, 0.0125]], { n: [1, 0, 0], flat: 0.78 })]);
  return S.add(0.007, [line([[0.1075, 0.4290, 0.7370, 0.0095], [0.1125, 0.4250, 0.7180, 0.0165], [0.1090, 0.4160, 0.6880, 0.0115], [0.1070, 0.4100, 0.6660, 0.0095]])], 0.010);
}

export function spoke() { // y: out from the hub, for a rim that is 0.217 inside where it is deepest. One stem, two straight arms: ten places in the rim, all as far from each other
  const S = new Solid(), J = [0, 0.092, 0, 0.0170], R = (r, a, x, w) => [x, r * Math.cos(a), r * Math.sin(a), w], o = { n: [1, 0, 0], flat: 0.78, e: 1.36 }, L = [rod([[0, 0.022, 0, 0.0215], J], o), rod([[0.032, 0.026, 0, 0.0130], [0.004, 0.092, 0, 0.0110]], o)];
  for (const s of [1, -1]) { const e = R(0.224, s * 0.314, 0.002, 0.0205); L.push(rod([J, on(J, e, 0.42, 0.0126), on(J, e, 0.70, 0.0132), e], o)); }
  return S.add(0.0040, L, 0.005);
}
