import { Solid, curve, inset, mix } from './field.mjs';

// The skeleton of SOFT TISSUE, drawn by hand. Metres, bike space: x to the rider's left (only x > 0 is said, the other side is its
// mirror image), y up, z ahead. A point is [x, y, z, r].
// A board-track racer, long and low, a lot of air in it. Its bones are long ones: one even curve each, as thick in the middle as at the ends, and where two meet
// there is a crisp joint and nothing that runs.
//
//   back  one line from the steering head level over the tank, down behind it, past the saddle and out to the upright in front of the back wheel; a pair
//         under it from behind the tank; another pair from the head down round the crank, over the gearbox and out to the foot of the upright
//   fore  turns with the bars: the crown, two straight legs, the clamp for the bars
//   link  short, from the foot of a leg to the front axle; hind: the same for the back axle, with a horn below that the spring muscles pull at
//   head  the cap over one of the two muscles, like the end of a thigh bone, in rings as it grew; case: the capsule round the crank, and the shell round the pulley
export const WF = 0.83, RF = 0.345, WR = -0.825, RR = 0.345, RAKE = 0.29, TAN = Math.tan(RAKE);
export const FOOT = 0.327, AX = (y) => 0.757 - (y - 0.325) * TAN; // the steering axis in the side view, and the line of the legs
export const LEG = 0.083, LINK = 0.1045, UPR = 0.1065, ARM = 0.089; // how far out legs, front links, uprights and back links stand
export const HIP = [0.336, -0.677], HORN = [0.170, -0.738], CRANK = [0.250, 0.055], PULLEY = [0.262, -0.310], MID = 0.055; // where the back link turns; its horn; crank; pulley; the middle between the two muscles

const line = (P, sub = 5) => ({ p: curve(P, sub) }), TAU = Math.PI * 2;
const round = ([y, z], r, n = 20) => Array.from({ length: n }, (_, i) => [y + r * Math.cos((i / n) * TAU), z + r * Math.sin((i / n) * TAU)]);
const slab = (P, x, t, o = {}) => ({ plate: P, x: [x, 0, 0, 0, 0], t, c: 0.0025, ...o }), eye = (at, r, x, t, o) => slab(round(at, r), x, t, o); // flat pieces, seen from the side
const long = (y, z0, z1, r, n = 9) => [...Array.from({ length: n }, (_, i) => { const a = (i / (n - 1)) * Math.PI; return [y + r * Math.cos(a), z1 + r * Math.sin(a)]; }), ...Array.from({ length: n }, (_, i) => { const a = Math.PI + (i / (n - 1)) * Math.PI; return [y + r * Math.cos(a), z0 + r * Math.sin(a)]; })];
const loop = (P, sub = 3) => curve([...P.slice(-2), ...P, ...P.slice(0, 2)].map(([y, z]) => [0, y, z]), sub).slice(2 * sub, (P.length + 2) * sub).map((p) => [p[1], p[2]]); // an outline without corners
const side = (P) => P.map((p) => [p[1], p[2]]);

const R = 0.0165;
export const SPINE = [[0, 0.833, 0.600, 0.0190], [0, 0.8325, 0.550, 0.0172], [0, 0.8315, 0.370, R], [0, 0.831, 0.200, R], [0, 0.826, 0.100, R], [0, 0.804, 0.000, R], [0, 0.767, -0.088, R], [0, 0.722, -0.172, R], [0, 0.672, -0.243, R], [0, 0.622, -0.303, 0.0170], [0, 0.592, -0.340, 0.0175]];
export const UNDER = [[0.0030, 0.754, -0.112, 0.0110], [0.0100, 0.712, -0.146, 0.0130], [0.0150, 0.656, -0.208, 0.0142], [0.0220, 0.596, -0.288, 0.0150], [0.0450, 0.567, -0.347, 0.0155], [0.0780, 0.549, -0.410, 0.0158], [0.0985, 0.536, -0.462, 0.0160], [UPR, 0.527, -0.508, 0.0165], [UPR, 0.522, -0.548, 0.0165]];
export const CRADLE = [[0.0100, 0.768, 0.602, 0.0185], [0.0140, 0.738, 0.577, 0.0172], [0.0200, 0.685, 0.531, R], [0.0280, 0.614, 0.466, R], [0.0360, 0.541, 0.407, R], [0.0450, 0.474, 0.360, R], [0.0530, 0.410, 0.325, R], [0.0590, 0.354, 0.301, R], [0.0630, 0.294, 0.283, R], [0.0660, 0.230, 0.254, R], [0.0670, 0.172, 0.203, R], [0.0670, 0.132, 0.135, R], [0.0670, 0.1195, 0.060, R], [0.0680, 0.130, -0.015, R], [0.0710, 0.166, -0.078, R], [0.0770, 0.222, -0.128, R], [0.0840, 0.283, -0.171, R], [0.0920, 0.338, -0.216, R], [0.0990, 0.369, -0.268, R], [0.1040, 0.378, -0.330, R], [UPR, 0.368, -0.396, R], [UPR, 0.343, -0.476, R], [UPR, 0.312, -0.545, R], [UPR, 0.286, -0.598, 0.0178]];
// the upright, forged in the picture and grown here: a block on top, a waist, the eye for the link, the foot the lower tube ends in
const UPRIGHT = [[0.546, -0.500], [0.524, -0.514], [0.480, -0.566], [0.424, -0.603], [0.362, -0.612], [0.322, -0.590], [0.303, -0.572], [0.276, -0.584], [0.250, -0.632], [0.262, -0.656], [0.306, -0.700], [0.336, -0.713], [0.372, -0.704], [0.446, -0.658], [0.510, -0.612], [0.532, -0.586]];

export function back() {
  const S = new Solid(); S.add(0.0030, [line(SPINE), line(UNDER), line(CRADLE)], 0.004);
  // the head: a cone with a lip at either end, and a web in the corner between the two lines that leave it
  S.add(0.0035, [{ p: [[0, 0.752, AX(0.752), 0.0275], [0, 0.852, AX(0.852), 0.0205]] }], 0.007); S.add(0.002, [{ p: [[0, 0.7515, AX(0.7515), 0.0305], [0, 0.7595, AX(0.7595), 0.0300]] }, { p: [[0, 0.8455, AX(0.8455), 0.0238], [0, 0.852, AX(0.852), 0.0238]] }], 0.002);
  S.add(0.003, [slab([[0.826, 0.452], [0.803, 0.512], [0.775, 0.538], [0.738, 0.542], [0.690, 0.522], [0.690, 0.540], [0.738, 0.582], [0.775, 0.606], [0.826, 0.600]], 0, 0.0062, { r: 0.004 })], 0.007);
  // what holds left and right together: under the crank, behind the gearbox, and where the spine ends between its two branches
  S.add(0.003, [{ p: [[0, 0.1205, 0.075, 0.0125], [0.067, 0.1205, 0.075, 0.0125]] }, { p: [[0, 0.3665, -0.412, 0.0110], [UPR, 0.3665, -0.412, 0.0120]] }, { p: [[0, 0.572, -0.350, 0.0130], [0.046, 0.569, -0.348, 0.0130]] }], 0.006);
  S.add(0.003, [slab(loop(UPRIGHT), UPR, 0.0068, { c: 0.0030 })], 0.007); S.cut(0.002, [slab(loop(inset(UPRIGHT, 0.0125)), UPR + 0.0100, 0.0055, { c: 0 })]); // a rim all round it
  S.add(0.002, [eye(HIP, 0.0250, UPR, 0.0100), eye([0.326, -0.505], 0.0150, 0.0960, 0.0215)], 0.003); // the eye; and an ear on the lower tube where the spring muscles take hold
  S.run = [side(SPINE), side(UNDER.slice(1)), side(CRADLE), [[0.548, -0.53], [0.44, -0.625], [0.336, -0.677]], [[0.336, -0.690], [0.262, -0.630]]]; return S;
}

export function fore() {
  const S = new Solid(), leg = [[0, 0.7240, AX(0.7240), 0.0225], [0.040, 0.7240, AX(0.7240), 0.0225], [0.068, 0.7130, AX(0.7130), 0.0230], [LEG, 0.6750, AX(0.6750), 0.0225], [LEG, 0.560, AX(0.560), 0.0192], [LEG, 0.430, AX(0.430), 0.0160], [LEG, FOOT + 0.004, AX(FOOT + 0.004), 0.0135]];
  S.add(0.003, [line(leg, 5), { p: [[0, 0.724, AX(0.724), 0.0100], [0, 0.872, AX(0.872), 0.0100]] }], 0.004);
  S.add(0.002, [{ p: [[0, 0.7345, AX(0.7345), 0.0300], [0, 0.7440, AX(0.7440), 0.0300]] }], 0.006); // the lower race sits in this
  S.add(0.002, [eye([FOOT, AX(FOOT)], 0.0180, 0.0850, 0.0130)], 0.004); // the foot
  S.add(0.003, [{ p: [[0.074, 0.724, AX(0.724) + 0.004, 0.0165], [0.084, 0.7440, 0.668, 0.0128]] }, { p: [[0.022, 0.735, 0.652, 0.0085], [0.022, 0.766, 0.684, 0.0060]] }], 0.006); // where the bows grow out of the crown; two fingers for the lamp
  S.add(0.003, [{ p: [[0, 0.8640, AX(0.8640), 0.0190], [0, 0.8900, AX(0.8900), 0.0180]] }, { p: [[0, 0.8770, 0.6035, 0.0190], [0.036, 0.8770, 0.6035, 0.0172]] }], 0.005); // the clamp on top, and the bars go through it
  S.run = [[[0.89, AX(0.89)], [0.32, AX(0.32)]]]; return S;
}

export function link() {
  const S = new Solid(), P = [[0.3435, 0.752], [0.3375, 0.772], [0.3345, 0.788], [0.3420, 0.800], [0.3890, 0.8045], [0.3965, 0.8150], [0.3900, 0.8265], [0.3680, 0.8470], [0.3450, 0.8520], [0.3260, 0.8450], [0.3080, 0.8220], [0.2985, 0.7920], [0.3050, 0.7640], [0.3130, 0.7460], [0.3270, 0.7390], [0.3390, 0.7430]];
  S.add(0.003, [slab(loop(P), LINK, 0.0052)], 0.004); S.add(0.002, [eye([FOOT, AX(FOOT)], 0.0142, LINK, 0.0068), eye([RF, WF], 0.0170, LINK, 0.0074), eye([0.383, 0.815], 0.0108, LINK, 0.0066)], 0.003); S.run = [[[0.327, 0.757], [0.311, 0.792], [0.345, 0.832]]]; return S;
}

export function hind() {
  const S = new Solid(), P = [[0.3610, -0.6680], [0.3600, -0.7000], [0.3580, -0.7600], [0.3720, -0.8120], [0.3700, -0.8400], [0.3520, -0.8530], [0.3280, -0.8500], [0.3040, -0.8250], [0.2560, -0.7830], [0.1960, -0.7600], [0.1640, -0.7540], [0.1540, -0.7400], [0.1600, -0.7240], [0.1850, -0.7180], [0.2450, -0.7120], [0.2980, -0.6860], [0.3120, -0.6640], [0.3360, -0.6530]];
  S.add(0.003, [slab(loop(P), ARM, 0.0055)], 0.004); S.cut(0.003, [slab(loop([[0.326, -0.712], [0.324, -0.750], [0.318, -0.782], [0.296, -0.774], [0.268, -0.754], [0.262, -0.736], [0.280, -0.722]]), ARM, 0.02, { c: 0 })]);
  S.add(0.002, [eye(HIP, 0.0205, ARM, 0.0072), eye([RR, WR], 0.0215, ARM, 0.0076), eye(HORN, 0.0112, ARM, 0.0072)], 0.003); S.run = [[[0.336, -0.677], [0.345, -0.825]], [[0.336, -0.680], [0.170, -0.738]]]; return S;
}

// the cap behind; the one in front is the same, turned round
export function head() {
  const S = new Solid(), P = [[0.5760, -0.1520], [0.6240, -0.1520], [0.6620, -0.1400], [0.6880, -0.1120], [0.6980, -0.0600], [0.6980, 0.0360], [0.5760, 0.0360]], ring = (d) => inset(P, [d, d, d, d, d, d * 0.30, 0]);
  S.add(0.002, [[0, 0.0600, 0.012], [0.0090, 0.0665, 0.0035], [0.0190, 0.0725, 0.0035], [0.0290, 0.0785, 0.0035], [0.0390, 0.0840, 0.0035]].map(([d, t, c]) => slab(ring(d), 0, t, { r: 0.008, c })), 0.0035);
  S.cut(0.002, [slab(inset(P, [0.056, 0.056, 0.056, 0.056, 0.060, 0.030, 0.022]), 0.0900, 0.0110, { r: 0.005, c: 0 })]); // a hollow under the last ring
  S.add(0.002, [slab([[0.5690, -0.1545], [0.5785, -0.1545], [0.5785, 0.0370], [0.5690, 0.0370]], 0, 0.0810, { r: 0.004, c: 0.004 })], 0.003); S.run = [[[0.576, -0.155], [0.640, -0.150], [0.690, -0.100], [0.700, 0.040]]]; return S;
}

export function shell() {
  const S = new Solid(), [cy, cz] = CRANK, egg = [[0.325, -0.385], [0.290, -0.411], [0.245, -0.414], [0.212, -0.396], [0.198, -0.355], [0.193, -0.300], [0.196, -0.245], [0.212, -0.196], [0.245, -0.182], [0.285, -0.200], [0.322, -0.237], [0.344, -0.285], [0.349, -0.330], [0.342, -0.362]];
  S.add(0.003, [eye([cy, cz], 0.1040, 0, 0.0760, { c: 0.020 }), eye([cy, cz], 0.0880, 0, 0.0890, { c: 0.007 }), slab([[0.250, -0.030], [0.330, -0.040], [0.366, -0.050], [0.366, 0.160], [0.330, 0.150], [0.250, 0.140]], 0, 0.0480, { c: 0.008, r: 0.008 })], 0.004);
  S.add(0.002, [slab([[0.3600, -0.0580], [0.3745, -0.0580], [0.3745, 0.0400], [0.3600, 0.0400]], 0, 0.0540, { r: 0.004, c: 0.004 }), slab([[0.3600, 0.0700], [0.3745, 0.0700], [0.3745, 0.1680], [0.3600, 0.1680]], 0, 0.0540, { r: 0.004, c: 0.004 }), eye([cy, cz], 0.0530, 0, 0.1060, { c: 0.005 })], 0.003); S.cut(0.002, [eye([cy, cz], 0.0415, 0.1100, 0.0125, { c: 0 })]);
  S.add(0.003, [{ p: [[0.044, 0.352, 0.156, 0.0125], [0.0625, 0.296, 0.278, 0.0100]], n: [1, 0, 0], flat: 0.62 }, { p: [[0.044, 0.352, -0.046, 0.0125], [0.0770, 0.236, -0.138, 0.0100]], n: [1, 0, 0], flat: 0.62 }], 0.005); // it hangs in the frame by these
  S.add(0.003, [slab(loop(egg), 0, 0.0740, { c: 0.018 }), slab(loop(inset(egg, 0.018)), 0, 0.0840, { c: 0.004 }), slab(long(0.262, -0.352, -0.268, 0.0400), 0, 0.0930, { c: 0.003 }), slab([[0.165, -0.020], [0.255, -0.030], [0.262, -0.215], [0.215, -0.215]], 0, 0.0300, { r: 0.004 })], 0.004);
  S.cut(0.002, [slab(long(0.262, -0.352, -0.268, 0.0310), 0.0900, 0.0280, { c: 0 })]); S.run = [[[0.250, 0.055], [0.250, 0.16]], [[0.262, -0.41], [0.262, -0.19]]]; return S;
}
