import { CLS } from './finish.js';
import { of, FIN, rgb, mul, mixc, mix, clamp, vec, sst, TAU, SPIN, GILL, RIPPLE } from './bitoCast.js';
import { fan, strip } from './bitoComb.js';
import { oval, sweep } from './bitoSkin.js';

// ---------------------------------------------------------------------------
// What works inside VERSION TEN (bitoTen.js), seen through its web. Both motors sit in the wheels.
// In the hull: a frame of tubes; behind the saddle the battery, round cells in a carrier; in front of it the
// heart, behind the biggest opening: a flywheel over a ring of windings, which takes what the brakes give back and hands it out again;
// above that the power stage, which feeds the two wheels through the orange cables, and under the high part of the back two long
// flasks that take a jolt of current faster than any battery can; low in the bow the
// radiator, on the right its pump. A wall down the middle carries all of it, so left and right are
// two different views. What hands do not reach is dark, one working lamp a side was left on.
//   pad()   a small thing with soft edges: a winding, a chip, a strip of metal. 10 triangles
// ---------------------------------------------------------------------------
export const SPINNER = [0, 0.430, 0.072]; // the axle of the flywheel
const H = (i, s = 0) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); }, UP = [0, 1, 0], FW = [0, 0, 1], out = (s) => [s, 0, 0];
const TUBE = of(CLS.BLAST, rgb(0x5d5a55), 0.46, { m: 1, rust: 0.30 }), ALU = of(CLS.BLAST, rgb(0x64625d), 0.46, { m: 1 }), SINK = of(CLS.BRUSHED, rgb(0x5b5c5e), 0.42, { m: 1 }), CAN = of(CLS.BRUSHED, rgb(0x77787a), 0.36, { m: 1 }), COIL = of(CLS.BRUSHED, rgb(0x7d4525), 0.42, { m: 1 }), BUS = of(CLS.BRUSHED, rgb(0x86532e), 0.40, { m: 1 }), NICKEL = of(CLS.BRUSHED, rgb(0x85806f), 0.38, { m: 1 });
const HV = of(CLS.RUBBER, rgb(0x7c4212), 0.60), LOOM = of(CLS.CLOTH, rgb(0x232221), 0.80), WALL = of(CLS.BLAST, rgb(0x4c4d4f), 0.55, { m: 0.8 }), CARRY = of(CLS.POLY, rgb(0x34373a), 0.55, { x: 1 }), BOARD = of(CLS.POLY, rgb(0x16281f), 0.48, { x: 1 }), PLUG = of(CLS.POLY, rgb(0x6c685c), 0.52, { x: 1 }), CHIP = of(CLS.POLY, rgb(0x101112), 0.42, { x: 1 }), LEAF = of(CLS.BLAST, rgb(0x3c3e42), 0.40, { m: 1 }), JUICE = of(CLS.RESIN, rgb(0x6b4a1c), 0.22, { x: 1 });
const lamp = (c, e) => of(CLS.NONE, c, 0.3, { e }), LAMPS = [[0.100, 0.560, -0.030], [-0.100, 0.560, 0.020], [0.070, 0.300, 0.190], [-0.070, 0.300, 0.150], [0.125, 0.500, 0.085], [-0.125, 0.500, 0.085], [0.120, 0.420, -0.290], [-0.120, 0.420, -0.290], [0.100, 0.500, 0.240], [-0.100, 0.500, 0.240]], GLOW = [1.0, 0.82, 0.60], DUST = rgb(0x4a4136);

// o: the middle of its foot; it stands t high along n; h along up, w across; k: how much narrower on top
export function pad(T, o, n, up, [t, h, w], f, { k = 0.25, c = f.c } = {}) {
  const a = vec.unit(vec.cross(up, n)), i = Math.min(h, w) * k * 0.5, C = [[1, 1], [-1, 1], [-1, -1], [1, -1]], at = (u, v, z) => vec.add(vec.add(vec.add(o, a, u), up, v), n, z), ring = (d, z, s) => C.map(([x, y]) => T.v(...at(x * (w / 2 - d), y * (h / 2 - d), z), ...vec.unit(vec.add(vec.add([n[0] * s, n[1] * s, n[2] * s], a, x), up, y)), c, f)), p = ring(0, 0, 0.1), q = ring(i, t, 1.6); strip(T, p, q, true); fan(T, q);
}
// a screw: a head with six sides, and where the key goes in; and a fin, thin, seen from outside: its edge and its two sides
export const stud = (T, p, n, r, f = FIN.zinc, key = true) => { const a = vec.unit(Math.abs(n[0]) > 0.8 ? vec.cross(n, UP) : vec.cross(n, [1, 0, 0])), b = vec.cross(n, a), turn = (p[0] + p[1] * 3 + p[2] * 7) * 40, ring = (R, h, N, f) => Array.from({ length: 6 }, (_, i) => { const t = (i / 6) * TAU + turn, o = vec.add(a.map((v) => v * Math.cos(t)), b, Math.sin(t)); return T.v(...vec.add(vec.add(p, o, R), n, h), ...(N ? n : o), f.c, f); }), h = r * 1.6; fan(T, ring(r * 1.45, h, true, f)); strip(T, ring(r * 1.5, h * 0.95, false, f), ring(r * 1.5, 0, false, f), true); if (key) fan(T, ring(r * 0.72, h + 0.0002, true, FIN.hole)); };
const slat = (T, s, w, h, d, x, y, z, f) => { const X = x + (s * w) / 2, B = x - (s * w) / 2, v = (x, y, z, n) => T.v(x, y, z, ...n, f.c, f), a = y - h / 2, b = y + h / 2; fan(T, [v(X, a, z - d / 2, out(s)), v(X, b, z - d / 2, out(s)), v(X, b, z + d / 2, out(s)), v(X, a, z + d / 2, out(s))]); for (const e of [-1, 1]) fan(T, [v(X, a, z + (e * d) / 2, [0, 0, e]), v(X, b, z + (e * d) / 2, [0, 0, e]), v(B, b, z + (e * d) / 2, [0, 0, e]), v(B, a, z + (e * d) / 2, [0, 0, e])]); };
const wire = (T, P, r, f, seg = 14, n = 6) => T.pipe(fit(P, r), r, f, { seg, n });
const clampOn = (T, p, d, r, f = FIN.zinc) => T.lathe([[r + 0.0010, -0.0044], [r + 0.0022, -0.0040], [r + 0.0022, 0.0040], [r + 0.0010, 0.0044]], p, d, f, 8);
const plug = (T, p, d, up, w = 0.022, f = PLUG) => { const n = vec.unit(vec.cross(up, d)); T.tile(p, d, up, [0.026, 0.013, w], 0.002, f, { n: 1, b: 0.0008 }); pad(T, vec.add(p, up, 0.0062), up, d, [0.003, 0.012, w * 0.4], CARRY); void n; };

// a round cell seen end-on: its button, the groove round it, its rim. free(a): nothing stands beside it in that direction, so its side shows
function can(T, s, x, y, z, deep, c, free) {
  const n = 12, ring = (n, r, h, f, k, N) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * TAU, u = Math.cos(a), v = Math.sin(a); return T.v(s * (x + h), y + u * r, z + v * r, ...vec.unit([s * N, u * (1 - N), v * (1 - N)]), k, f); }), a = ring(8, 0.0082, 0.0002, NICKEL, mul(c, 1.2), 0.97), b = ring(8, 0.0100, -0.0016, CAN, mul(c, 0.20), 0.9), d = ring(8, 0.0107, 0.0002, CAN, c, 0.97), g = ring(n, 0.0222, 0.0002, CAN, c, 0.88), e = ring(n, 0.0236, -deep, CAN, mul(c, 0.30), 0.1);
  fan(T, a); strip(T, b, d, true); for (let i = 0; i < 4; i++) { const o = i * 2, q = i * 3, r = (k) => g[(q + k) % n], [u, v, w] = [d[o], d[o + 1], d[(o + 2) % 8]]; fan(T, [u, r(0), r(1)]); fan(T, [u, r(1), r(2), v]); fan(T, [v, r(2), r(3), w]); }
  for (let i = 0; i < n; i++) if (free(((i + 1) / n) * TAU)) { const j = (i + 1) % n; fan(T, [g[i], g[j], e[j], e[i]]); }
}
// What nobody can see is left out: whatever looks inwards, to the wall in the middle. EYES: which ways one looks in, on the left side
const EYES = [-0.35, 0, 0.45, 0.95].flatMap((e) => [-0.95, -0.5, 0, 0.5, 0.95].map((a) => [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)]));
function shed(T) {
  const I = [], p = T.p; for (let t = 0; t < T.i.length; t += 3) { const a = T.i[t] * 3, b = T.i[t + 1] * 3, c = T.i[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z), m = p[a] + p[b] + p[c], s = m < 0 ? -1 : 1;
    if (l > 1e-12 && (Math.abs(m) < 0.02 || EYES.some((e) => x * e[0] * s + y * e[1] + z * e[2] > 0.06 * l))) I.push(T.i[t], T.i[t + 1], T.i[t + 2]); } T.i = I;
}
let fit = (P) => P; // keeps a line inside the skin, clear of the pans
export function innards(T, { hull, comb }) { // T: a Lump(true)
  const [, ay, az] = SPINNER, open = comb.cells.filter((c) => c.open), seen = (y, z, r = 0.012) => open.some(({ o, r: q }) => Math.hypot(o[1] - y, o[2] - z) < q * 1.35 + r);
  fit = (P, r) => P.map(([x, y, z]) => [Math.sign(x) * Math.min(Math.abs(x), Math.max(0.012, hull.X(z, y) - 0.027 - r)), y, z]);
  frame(T, hull); battery(T, seen); flywheel(T, ay, az); stage(T); flasks(T); cooling(T); wiring(T);
  // the light in there: the deeper, the less comes in through the cells; dust on what looks up; and the lamps
  const wide = hull.table(); shed(T); for (let k = 0; k < T.p.length / 3; k++) { const q = k * 3, x = T.p[q], y = T.p[q + 1], z = T.p[q + 2], d = wide(z, y) - Math.abs(x), a = mix(1.08, 0.36, sst(0.030, 0.140, d)) * mix(0.5, 1, sst(0.12, 0.38, y)), w = clamp(0.10 + 0.42 * Math.max(0, T.n[q + 1]) + 0.22 * (Math.sin(x * 61 + y * 47) * Math.sin(z * 53 + y * 31) + 0.2), 0, 0.6);
    if (T.s[k * 4 + 3] > 0) continue; for (let i = 0; i < 3; i++) T.c[q + i] = mix(T.c[q + i], DUST[i], w) * a; let e = 0; for (const l of LAMPS) { const r2 = (x - l[0]) ** 2 + (y - l[1]) ** 2 + (z - l[2]) ** 2; e = Math.max(e, Math.exp(-r2 / 0.0225)); } T.s[k * 4 + 3] = 0.03 + 0.27 * e; }
}

// tubes, and the wall between left and right that everything is bolted to
function frame(T, hull) {
  const rows = [0.128, 0.25, 0.38, 0.50, 0.545, 0.59, 0.64, 0.695, 0.76, 0.815].map((y) => { let z = -0.384, e = hull.nose(y) - 0.040; while (hull.top(z) - 0.035 < y && z < 0.27) z += 0.01; while (hull.top(e) - 0.035 < y && e > z + 0.01) e -= 0.01; return [y, z, e]; });
  for (const s of [1, -1]) strip(T, rows.map(([y, z]) => T.v(s * 0.005, y, z, s, 0, 0, WALL.c, WALL)), rows.map(([y, , z]) => T.v(s * 0.005, y, z, s, 0, 0, WALL.c, WALL)));
  for (const s of [1, -1]) { const q = (P) => P.map(([z, y, x]) => [s * x, y, z]), t = (P, r = 0.0105, seg = 10) => T.pipe(fit(q(P), r), r, TUBE, { seg, n: 6 });
    t([[-0.384, 0.520, 0.100], [-0.240, 0.522, 0.112], [-0.140, 0.540, 0.120], [-0.040, 0.612, 0.118], [0.060, 0.712, 0.106], [0.160, 0.782, 0.080], [0.250, 0.822, 0.040], [0.340, 0.800, 0.026]]); t([[-0.384, 0.327, 0.108], [-0.170, 0.322, 0.118], [-0.060, 0.290, 0.112], [0.080, 0.280, 0.112], [0.180, 0.286, 0.076], [0.206, 0.288, 0.020]]);
    if (s > 0) { t([[-0.384, 0.512, 0.100], [-0.180, 0.330, 0.118]], 0.0090, 1); t([[-0.068, 0.546, 0.119], [-0.068, 0.294, 0.114]], 0.0090, 1); t([[0.076, 0.716, 0.104], [0.108, 0.640, 0.116], [0.236, 0.540, 0.092], [0.250, 0.436, 0.050]], 0.0090, 8); } else { t([[-0.072, 0.545, 0.119], [-0.240, 0.328, 0.116]], 0.0090, 1); t([[-0.068, 0.546, 0.119], [-0.068, 0.294, 0.114]], 0.0090, 1); t([[0.076, 0.716, 0.104], [0.108, 0.640, 0.116], [0.258, 0.540, 0.076], [0.250, 0.436, 0.046]], 0.0090, 8); }
    for (const [z, y, x] of [[-0.068, 0.294, 0.113], [-0.068, 0.546, 0.119], [-0.190, 0.325, 0.117], [0.064, 0.714, 0.105]]) { T.lathe([[0.0150, -0.018], [0.0150, 0.018]], [s * x, y, z], [0, z > 0.1 ? 0.55 : 0.02, 1], ALU, 9); T.bar([0, y, z], [s * x, y, z], 0.0085, TUBE, 7, false); }
    // where the arms turn: a cast cheek each side, the pin through it
    T.tile([s * 0.098, 0.405, -0.225], out(s), UP, [0.016, 0.130, 0.078], 0.024, ALU, { n: 3, b: 0 }); T.lathe([[0.0125, 0.0050], [0.0125, 0.0365], [0.0205, 0.0365], [0.0205, 0.039], [0.0150, 0.040], [0.0150, 0.046], [0.0125, 0.049], [0.0001, 0.049]], [s * 0.098, 0.405, -0.225], out(s), FIN.zinc, 9); for (const [y, z] of [[0.050, 0.022], [0.050, -0.022], [-0.050, 0]]) stud(T, [s * 0.106, 0.405 + y, -0.225 + z], out(s), 0.0046, FIN.zinc, false);
    T.bar([s * 0.080, 0.284, -0.350], [s * 0.128, 0.284, -0.350], 0.016, ALU, 9, false); } // what the footrest is bolted to
}

// round cells lying across, their ends in a carrier, strips of nickel and copper from one to the next. On the right most of them are behind the board that counts them
function battery(T, seen) {
  const y0 = 0.283, z0 = -0.352, D = 0.0520, Q = []; for (let r = 0; r < 7; r++) for (let i = 0; i < 7; i++) { const y = y0 + r * D * 0.866, z = z0 + (i + (r & 1 ? 0.5 : 0)) * D; if (z < -0.045 && y < 0.50) Q.push([y, z, r, i]); }
  for (const s of [1, -1]) { const X = 0.093, face = 0.076, C = [[0.258, -0.378], [0.500, -0.378], [0.500, -0.036], [0.258, -0.036]]; fan(T, C.map(([y, z]) => T.v(s * face, y, z, s, 0, 0, CARRY.c, CARRY))); // the carrier, its rim, two rods that hold it together
    for (const [a, b, n] of [[C[1], C[2], UP], [C[2], C[3], FW], [C[3], C[0], [0, -1, 0]]]) strip(T, [a, b].map(([y, z]) => T.v(s * (face + 0.012), y, z, ...n, CARRY.c, CARRY)), [a, b].map(([y, z]) => T.v(0, y, z, ...n, CARRY.c, CARRY))); for (const [a, b] of [[C[1], C[2]], [C[0], C[3]]]) T.tile([s * (face + 0.007), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2], out(s), UP, [0.022, 0.012, b[1] - a[1]], 0.002, ALU, { n: 1, b: 0.001 });
    const shown = Q.filter(([y, z]) => seen(y, z) && (s > 0 || z < -0.215)); for (const [y, z, r, i] of shown) can(T, s, X, y, z, X - face, mul(CAN.c, H(r * 7 + i, s) > 0.86 ? 0.6 : 0.85 + 0.3 * H(i, r + s)), (a) => !shown.some((q) => Math.hypot(q[0] - y - Math.cos(a) * D, q[1] - z - Math.sin(a) * D) < 0.014));
    for (const [y, z, r, i] of shown) { const up = r & 1, w = Q.find((q) => q[2] === r && q[3] === i + 1); if (w && (i + r) % 2 === 0) pad(T, [s * (X + 0.0004), y, (z + w[1]) / 2], out(s), UP, [0.0014, 0.0165, D + 0.018], up ? BUS : NICKEL, { k: 0.2 }); const v = Q.find((q) => q[2] === r + 1 && Math.abs(q[1] - (z + D / 2)) < 0.005); if (v && (i + r) % 2 === 1) { const m = [s * (X + 0.0006), (y + v[0]) / 2, (z + v[1]) / 2], d = vec.unit([0, v[0] - y, v[1] - z]); pad(T, m, out(s), d, [0.0014, D + 0.014, 0.0145], up ? NICKEL : BUS, { k: 0.2 }); } }
    if (s > 0) { for (let i = 0; i < 6; i++) { const y = y0 + 0.024 + Math.min(i, 4) * D * 0.866, z = -0.058 - (i % 3) * 0.006; T.pipe([[X + 0.006, y, z], [X + 0.012, y + 0.01, z + 0.016], [X + 0.010, y + 0.03, -0.040], [X + 0.012, 0.560, -0.038]], 0.0016, i % 2 ? HV : LOOM, { seg: 4, n: 3 }); } plug(T, [X + 0.012, 0.572, -0.038], UP, FW, 0.026); } // a thin wire from every row
  }
  // under it, across: a tray of cast fins with a pipe laid through, there and back, that keeps the cells at one temperature
  T.tile([0, 0.206, -0.276], UP, FW, [0.074, 0.200, 0.112], 0.008, ALU, { n: 1, b: 0.002 }); for (const s of [1, -1]) { for (let i = 0; i < 13; i++) slat(T, s, 0.012, 0.062, 0.0030, s * 0.060, 0.206, -0.366 + i * 0.0148, { ...ALU, c: mul(ALU.c, 0.85 + 0.3 * H(i, 9)) }); T.pipe([[s * 0.075, 0.222, -0.374], [s * 0.076, 0.223, -0.300], [s * 0.076, 0.223, -0.195], [s * 0.074, 0.206, -0.180], [s * 0.071, 0.190, -0.195], [s * 0.071, 0.190, -0.300], [s * 0.071, 0.190, -0.374]], 0.0062, BUS, { seg: 14, n: 5 }); for (const z of [-0.335, -0.240]) T.tile([s * 0.077, 0.206, z], vec.unit([s, -0.12, 0]), UP, [0.012, 0.052, 0.012], 0.002, FIN.zinc, { n: 1, b: 0 }); }
  // between it and the flywheel, through the wall: the box where the current is shared out
  T.tile([0, 0.558, 0.004], [1, 0, 0], UP, [0.150, 0.092, 0.058], 0.006, FIN.dark, { n: 1, b: 0.002 }); pad(T, [0.075, 0.578, 0.004], [1, 0, 0], UP, [0.0010, 0.024, 0.030], of(CLS.NONE, rgb(0x8a6a1c), 0.6), { k: 0 }); for (const s of [1, -1]) for (const e of [-0.014, 0.014]) T.lathe([[0.0100, 0], [0.0100, 0.010], [0.0080, 0.014]], [s * 0.074, 0.536, 0.004 + e], out(s), s > 0 ? HV : FIN.brass, 7);
  // the right side of it: a cold plate with the board on it, a fuse, two contactors, the way out
  const X = -0.097, n = out(-1); T.tile([X, 0.440, -0.122], n, UP, [0.008, 0.210, 0.158], 0.010, SINK, { n: 1, b: 0.0016 }); T.tile([X - 0.0065, 0.474, -0.112], n, UP, [0.003, 0.118, 0.118], 0.004, BOARD, { n: 1, b: 0 }); const on = (y, z, d = 0.0082) => [X - d, y, z];
  for (const [y, z, h, w, t, f] of [[0.500, -0.100, 0.026, 0.026, 0.004, CHIP], [0.462, -0.128, 0.018, 0.030, 0.0036, CHIP], [0.462, -0.082, 0.014, 0.014, 0.003, CHIP], [0.522, -0.142, 0.008, 0.026, 0.009, PLUG], [0.522, -0.074, 0.008, 0.020, 0.009, PLUG], [0.436, -0.140, 0.010, 0.010, 0.012, CAN], [0.436, -0.126, 0.010, 0.010, 0.012, CAN], [0.436, -0.086, 0.007, 0.036, 0.005, BUS], [0.498, -0.148, 0.020, 0.008, 0.003, CHIP]]) pad(T, on(y, z), n, UP, [t, h, w], f, { k: 0.15 }); for (let i = 0; i < 7; i++) pad(T, on(0.482, -0.066 - i * 0.0065), n, UP, [0.0018, 0.007, 0.0035], i % 3 ? NICKEL : CHIP, { k: 0.1 });
  for (const [z, f] of [[-0.080, CARRY], [-0.128, CARRY]]) { T.lathe([[0.0190, 0], [0.0190, 0.026], [0.0165, 0.029], [0.0060, 0.029], [0.0060, 0.036], [0.0001, 0.036]], [X - 0.004, 0.372, z], n, f, 9); T.lathe([[0.0195, 0.008], [0.0200, 0.008], [0.0200, 0.013], [0.0195, 0.013]], [X - 0.004, 0.372, z], n, HV, 9); } pad(T, [X - 0.040, 0.372, -0.104], n, UP, [0.003, 0.012, 0.066], BUS, { k: 0.2 });
}

// The heart, the same from both sides: a drum, in it a ring of windings that stand still, and in front of them the wheel that turns:
// a heavy rim with teeth, six arms, a hub on an axle through all of it. Nothing hangs in front of it
function flywheel(T, y, z) {
  const pt = (r, a, x) => [x, y + Math.cos(a) * r, z + Math.sin(a) * r], X = [1, 0, 0], C = [0, y, z], lathe = (P, f, n) => T.lathe(P, C, X, f, n), up = (a) => [0, Math.cos(a), Math.sin(a)], IRON = of(CLS.BRUSHED, rgb(0x3a3b3d), 0.44, { m: 1 }), STEEL = of(CLS.BRUSHED, rgb(0x6f6f6d), 0.34, { m: 1 }), ARM = of(CLS.BLAST, rgb(0x505254), 0.42, { m: 1 });
  for (const s of [1, -1]) { const m0 = T.mark();
    lathe([[0.1165, 0], [0.1165, 0.0845], [0.1150, 0.0865], [0.1082, 0.0865], [0.1072, 0.0600]], ALU, 36); lathe([[0.1072, 0.0600], [0.0300, 0.0600]], { ...ALU, c: mul(ALU.c, 0.22) }, 24); // the drum and its floor
    for (let i = 0; i < 12; i++) stud(T, pt(0.1118, ((i + 0.5) / 12) * TAU, 0.0862), X, 0.0034);
    const n = 18; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = mul(COIL.c, 0.80 + 0.42 * H(i, 3)); // iron teeth, and copper round each in three layers
      for (const [q, h, w, l] of [[0.0600, 0.0200, 0.0268, 0.0400], [0.0800, 0.0045, 0.0232, 0.0365], [0.0845, 0.0035, 0.0186, 0.0325]]) pad(T, pt(0.0790, a, q), X, up(a), [h, l, w], COIL, { k: 0.45, c: mul(c, q > 0.082 ? 1.12 : q > 0.07 ? 0.92 : 0.70) }); pad(T, pt(0.0790, a, 0.0880), X, up(a), [0.0016, 0.0250, 0.0088], IRON, { k: 0.2 }); if (i % 3 === 1) pad(T, pt(0.1005, a + 0.17, 0.0800), X, up(a), [0.0060, 0.0070, 0.0190], CARRY, { k: 0.2 }); }
    lathe([[0.0560, 0.0600], [0.0560, 0.0800], [0.0548, 0.0815], [0.0424, 0.0815], [0.0418, 0.0740]], BOARD, 24); for (let i = 0; i < 9; i++) { const a = ((i + 0.3) / 9) * TAU; pad(T, pt(0.0490, a, 0.0815), X, up(a), [0.0028, 0.0060, i % 3 ? 0.0060 : 0.0110], i % 3 ? NICKEL : CHIP, { k: 0.15 }); } // a ring that feels where the wheel is
    T.pipe((t) => pt(0.0990, -2.5 + t * 3.6, 0.0815), 0.0030, HV, { seg: 14, n: 4 }); T.pipe((t) => pt(0.0990, 1.45 + t * 2.0, 0.0815), 0.0026, BUS, { seg: 8, n: 4 });
    T.moving([0, 0, 0, SPIN], () => { lathe([[0.1034, 0.0900], [0.1034, 0.0988], [0.1022, 0.1000], [0.0980, 0.1000], [0.0968, 0.0985], [0.0968, 0.0900]], STEEL, 40); for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; pad(T, vec.add(pt(0.1030, a, 0.0945), X, 0), up(a), X, [0.0032, 0.0088, 0.0086], IRON, { k: 0.5 }); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, sec = ([r, x, w, h, t = 0]) => oval(pt(r, a + t, x), X, h, vec.cross(X, up(a)), w, 8, 0.8); sweep(T, [[0.0180, 0.1040, 0.0088, 0.0055], [0.0360, 0.1035, 0.0056, 0.0042], [0.0620, 0.0990, 0.0042, 0.0032], [0.0850, 0.0960, 0.0050, 0.0032], [0.0985, 0.0950, 0.0092, 0.0036]].map(sec), ARM, { smooth: 2, caps: [false, false] }); stud(T, pt(0.0225, a + 0.5236, 0.1068), X, 0.0030, FIN.zinc, false); }
      lathe([[0.0290, 0.0900], [0.0290, 0.1035], [0.0275, 0.1062], [0.0165, 0.1068], [0.0160, 0.1040]], ARM, 24); });
    lathe([[0.0162, 0.1000], [0.0162, 0.1090], [0.0150, 0.1105], [0.0112, 0.1105], [0.0106, 0.1085], [0.0104, 0.1085], [0.0104, 0.1180], [0.0090, 0.1196], [0.0001, 0.1196]], STEEL, 18); // the bearing, and the end of the axle
    if (s < 0) T.flip(m0); }
}

// the same from afar, for the light build: the windings, the ring on them, the wheel that turns in front. One side of it
export function heart(T) {
  const [, y, z] = SPINNER, X = [1, 0, 0], pt = (r, a, x) => [x, y + Math.cos(a) * r, z + Math.sin(a) * r], up = (a) => [0, Math.cos(a), Math.sin(a)], IRON = of(CLS.BRUSHED, rgb(0x3a3b3d), 0.44, { m: 1 }), ARM = of(CLS.BLAST, rgb(0x505254), 0.42, { m: 1 }), lathe = (P, f, n) => T.lathe(P, [0, y, z], X, f, n);
  lathe([[0.1165, 0.0600], [0.1150, 0.0865], [0.1072, 0.0865]], ALU, 24); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; pad(T, pt(0.0790, a, 0.0640), X, up(a), [0.0230, 0.0385, 0.0262], COIL, { k: 0.40, c: mul(COIL.c, 0.70 + 0.42 * H(i, 3)) }); pad(T, pt(0.0790, a, 0.0866), X, up(a), [0.0020, 0.0250, 0.0088], IRON, { k: 0 }); } lathe([[0.0560, 0.0640], [0.0550, 0.0815], [0.0424, 0.0815]], BOARD, 14);
  T.moving([0, 0, 0, SPIN], () => { lathe([[0.1034, 0.0920], [0.1022, 0.1000], [0.0968, 0.0990]], of(CLS.BRUSHED, rgb(0x6f6f6d), 0.34, { m: 1 }), 24); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; pad(T, pt(0.0600, a, 0.0920), X, up(a), [0.0070, 0.0820, 0.0110], ARM, { k: 0.3 }); } lathe([[0.0290, 0.0900], [0.0275, 0.1062], [0.0120, 0.1080], [0.0100, 0.1190], [0.0001, 0.1190]], ARM, 12); });
}

// the power stage: left a block of fins with three switches under a copper bar each, right the cans that smooth the current, and shutters that open when it gets hot
function stage(T) {
  T.tile([0.050, 0.608, 0.191], [1, 0, 0], UP, [0.072, 0.094, 0.174], 0.008, SINK, { n: 1, b: 0.002 }); for (let i = 0; i < 11; i++) { const z = 0.112 + i * 0.0112; if (i === 5) continue; slat(T, 1, 0.026, 0.086, 0.0026, 0.098, 0.608, z, { ...SINK, c: mul(SINK.c, 0.9 + 0.25 * H(i, 5)) }); }
  for (const i of [5, 11]) { const z = 0.112 + i * 0.0112; pad(T, [0.085, 0.608, z], [1, 0, 0], UP, [0.020, 0.090, 0.011], BUS, { k: 0.2 }); for (const y of [0.577, 0.639]) stud(T, [0.105, y, z], [1, 0, 0], 0.0036); }
  T.tile([0.058, 0.548, 0.200], [1, 0, 0], UP, [0.060, 0.020, 0.180], 0.004, BOARD, { n: 1, b: 0.001 }); for (let i = 0; i < 6; i++) pad(T, [0.0875, 0.548, 0.124 + i * 0.028], [1, 0, 0], UP, [0.008, 0.013, 0.018], i % 2 ? PLUG : CHIP, { k: 0.15 });
  // in the neck, on both sides: where the cables for the front wheel and the bars are plugged in, two round sockets on a cast block
  T.tile([0, 0.636, 0.336], [1, 0, 0], UP, [0.060, 0.100, 0.086], 0.014, ALU, { n: 2, b: 0 }); for (const s of [1, -1]) for (const [y, z, r] of [[0.652, 0.322, 0.0235], [0.606, 0.346, 0.0170]]) { T.lathe([[r, 0], [r, 0.012], [r - 0.002, 0.014], [r - 0.005, 0.014], [r - 0.005, 0.006]], [s * 0.030, y, z], out(s), FIN.zinc, 16); T.lathe([[r - 0.005, 0.006], [r - 0.006, 0.018], [0.0001, 0.018]], [s * 0.030, y, z], out(s), r > 0.02 ? HV : CARRY, 14); for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; stud(T, [s * 0.030, y + Math.cos(a) * (r + 0.0052), z + Math.sin(a) * (r + 0.0052)], out(s), 0.0026, FIN.zinc, false); } T.pipe([[s * 0.046, y, z], [s * 0.053, y + 0.003, z + 0.003], [s * 0.044, y + 0.018, z + 0.014], [s * 0.022, y + 0.032, z + 0.034]], r * 0.42, r > 0.02 ? HV : LOOM, { seg: 7, n: 6 }); }
  // right
  T.tile([-0.045, 0.608, 0.200], [-1, 0, 0], UP, [0.070, 0.094, 0.200], 0.008, FIN.dark, { n: 1, b: 0.002 }); for (let i = 0; i < 4; i++) { T.lathe([[0.0195, 0], [0.0195, 0.034], [0.0180, 0.037], [0.0150, 0.0365], [0.0001, 0.0365]], [-0.080, 0.600, 0.122 + i * 0.042], [-1, 0, 0], i === 2 ? { ...CARRY, c: rgb(0x2a3138) } : CARRY, 11); T.lathe([[0.0130, 0.0372], [0.0001, 0.0372]], [-0.080, 0.600, 0.122 + i * 0.042], [-1, 0, 0], CAN, 11); } pad(T, [-0.1175, 0.600, 0.185], [-1, 0, 0], UP, [0.003, 0.011, 0.146], BUS, { k: 0.2 });
  // under it the box that decides: small squares, and each of them knows where to go
  T.tile([-0.062, 0.532, 0.186], [-1, 0, 0], UP, [0.060, 0.054, 0.088], 0.006, FIN.dark, { n: 1, b: 0.002 }); T.tile([-0.0925, 0.532, 0.180], [-1, 0, 0], UP, [0.003, 0.040, 0.062], 0.003, of(CLS.CELLS, rgb(0x2c3034), 0.30, { m: 0.6, y: 0.30 }), { n: 1, b: 0 });
  const M = 5; for (let i = 0; i < M; i++) for (let j = 0; j < 3; j++) { const z = 0.218 + i * 0.0150, y = 0.640 + j * 0.0160 - 0.03, o = [-0.0810, y, z]; T.moving((x, yy) => [-0.009 * clamp((yy - y + 0.007) / 0.014, 0, 1), 0, 0, GILL + (i + j) / (M + 3)], () => pad(T, o, [-1, 0, 0], UP, [0.0030, 0.0140, 0.0128], LEAF, { k: 0.15, c: mul(LEAF.c, 0.8 + 0.5 * H(i, j)) })); }
}

// two flasks under the back, one to a side, laid as the back falls: bands round them, a ribbed collar at the upper end, and out of each a cable down to the sockets in the neck
function flasks(T) {
  const a = [0.112, 0.690], b = [0.276, 0.762], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [0, (b[1] - a[1]) / l, (b[0] - a[0]) / l], SHELL = of(CLS.POLY, rgb(0x232629), 0.34, { x: 1 });
  for (const s of [1, -1]) { const o = [s * 0.036, a[1], a[0]], up = vec.unit([0, d[2], -d[1]]);
    T.lathe([[0.0001, -0.006], [0.0130, -0.006], [0.0235, 0.000], [0.0275, 0.009], [0.0272, l * 0.71]], o, d, SHELL, 12); T.lathe([[0.0225, l * 0.71], [0.0225, l * 0.71 + 0.040]], o, d, { ...SINK, c: mul(SINK.c, 0.45) }, 10); for (let i = 0; i < 5; i++) T.lathe([[0.0285, l * 0.71 + 0.0010 + i * 0.0085], [0.0285, l * 0.71 + 0.0050 + i * 0.0085]], o, d, SINK, 12); T.lathe([[0.0230, l * 0.94], [0.0135, l], [0.0001, l]], o, d, ALU, 10);
    for (const k of [0.14, 0.36, 0.58]) { T.lathe([[0.0290, -0.0050], [0.0290, 0.0050]], vec.add(o, d, l * k), d, k === 0.36 ? BUS : FIN.zinc, 12); pad(T, vec.add(vec.add(o, d, l * k), [s, 0, 0], 0.0275), out(s), d, [0.0055, 0.010, 0.012], FIN.zinc); }
    pad(T, vec.add(vec.add(o, d, l * 0.47), [s, 0, 0], 0.0272), out(s), d, [0.0010, 0.022, 0.016], of(CLS.NONE, rgb(0x8a6a1c), 0.6), { k: 0 });
    const foot = vec.add(o, d, -0.004); T.pipe([foot, vec.add(foot, d, -0.022), [s * 0.056, a[1] - 0.026, a[0] - 0.030], [s * 0.078, a[1] - 0.052, a[0] - 0.012]], 0.0080, HV, { seg: 7, n: 6 }); void up; }
  T.tile([0, 0.706, 0.192], vec.unit([0, d[2], -d[1]]), d, [0.016, 0.110, 0.070], 0.004, ALU, { n: 1, b: 0.002 }); // the shelf they lie on
}

// the radiator low in the bow, the pump and its bottle on the right, hoses to what gets hot
function cooling(T) {
  const n = vec.unit([0, 0.18, 1]), up = vec.unit([0, 1, -0.18]), at = (x, u, v = 0) => vec.add(vec.add([x, 0.458, 0.262], up, u), n, v); T.tile(at(0, 0), n, up, [0.026, 0.144, 0.066], 0.003, { ...FIN.dark, c: mul(FIN.dark.c, 0.55) }, { n: 1, b: 0.001 });
  for (const s of [1, -1]) { T.tile(at(s * 0.039, 0), out(s), up, [0.012, 0.158, 0.034], 0.004, ALU, { n: 1, b: 0.0015 }); for (let i = 0; i < 11 && s > 0; i++) T.box(0.066, 0.0016, 0.030, ...at(0, -0.062 + i * 0.0124), SINK, Math.atan2(-0.18, 1) * -1); } T.lathe([[0.0140, 0], [0.0140, 0.014], [0.0155, 0.014], [0.0155, 0.020], [0.0001, 0.021]], at(0.036, 0.078), up, FIN.brass, 9);
  const hose = (P, r = 0.0088, f = FIN.hose) => { P = fit(P, r + 0.002); T.pipe(P, r, f, { seg: 10, n: 6 }); const L = P.length; for (const [a, b] of [[P[0], P[1]], [P[L - 1], P[L - 2]]]) { const d = vec.unit(vec.sub(b, a)); clampOn(T, vec.add(a, d, 0.012), d, r); T.lathe([[r * 1.25, -0.006], [r * 1.25, 0.003], [r * 0.9, 0.005]], a, d, FIN.brass, 7); } };
  hose([at(0.046, -0.056), [0.086, 0.392, 0.232], [0.114, 0.432, 0.220], [0.114, 0.500, 0.224], [0.096, 0.546, 0.250]], 0.0098); hose([[0.062, 0.236, 0.190], [0.098, 0.236, 0.164], [0.110, 0.242, 0.100], [0.106, 0.244, 0.030], [0.100, 0.262, -0.060], [0.090, 0.280, -0.100]], 0.0100, FIN.braid);
  // left, low: what makes twelve volts out of four hundred
  T.tile([0.066, 0.262, 0.004], [1, 0, 0], UP, [0.056, 0.088, 0.130], 0.008, ALU, { n: 1, b: 0.002 }); for (let i = 0; i < 9; i++) slat(T, 1, 0.010, 0.074, 0.0030, 0.098, 0.262, -0.044 + i * 0.012, ALU); plug(T, [0.090, 0.312, 0.052], UP, FW, 0.030); plug(T, [0.090, 0.312, -0.030], UP, FW, 0.020, HV);
  // right: two rings and a ball, that is how it knows which way is down
  T.lathe([[0.0270, -0.006], [0.0320, -0.006], [0.0320, 0.006], [0.0270, 0.006], [0.0270, -0.006]], [-0.094, 0.446, 0.226], [-1, 0.15, 0.1], FIN.brass, 14); T.lathe([[0.0200, -0.004], [0.0240, -0.004], [0.0240, 0.004], [0.0200, 0.004], [0.0200, -0.004]], [-0.094, 0.446, 0.226], [-0.7, 0.2, 0.7], SINK, 12); T.lathe([[0.0001, -0.0150], [0.0106, -0.0106], [0.0150, 0], [0.0106, 0.0106], [0.0001, 0.0150]], [-0.094, 0.446, 0.226], UP, ALU, 9);
  // a filter under a lid, and the fuses
  T.lathe([[0.0001, -0.052], [0.0190, -0.050], [0.0225, -0.044], [0.0225, 0.030], [0.0250, 0.032], [0.0250, 0.044], [0.0200, 0.048], [0.0085, 0.049], [0.0001, 0.058]], [0.060, 0.335, 0.172], UP, ALU, 11); clampOn(T, [0.060, 0.318, 0.172], UP, 0.0228); T.tile([0.074, 0.270, 0.120], [1, 0, 0], UP, [0.044, 0.050, 0.062], 0.005, CARRY, { n: 1, b: 0.0016 }); for (let i = 0; i < 8; i++) pad(T, [0.096, i & 1 ? 0.281 : 0.260, 0.099 + (i >> 1) * 0.014], [1, 0, 0], UP, [0.006, 0.013, 0.0052], of(CLS.POLY, rgb([0x7c5a1e, 0x6a2c22, 0x34506a, 0x6c685c][(i * 5 + (i >> 2)) % 4]), 0.4, { x: 1 }), { k: 0.15 });
  // right: a round pump with its motor behind it, the bottle over it
  const p = [-0.076, 0.276, 0.082]; T.lathe([[0.0270, -0.040], [0.0270, -0.004], [0.0330, -0.002], [0.0330, 0.010], [0.0290, 0.014], [0.0140, 0.017], [0.0130, 0.030], [0.0001, 0.029]], p, [-1, 0, 0], ALU, 14); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; stud(T, vec.add(p, [-0.010, Math.cos(a) * 0.0300, Math.sin(a) * 0.0300]), [-1, 0, 0], 0.0030, FIN.zinc, false); }
  hose([[-0.104, 0.276, 0.082], [-0.116, 0.272, 0.110], [-0.100, 0.270, 0.160], [-0.066, 0.262, 0.190]]); hose([[-0.080, 0.300, 0.094], [-0.112, 0.312, 0.140], [-0.108, 0.350, 0.198], [-0.108, 0.420, 0.206], [-0.104, 0.500, 0.202], [-0.088, 0.548, 0.180]], 0.0080, FIN.braid); hose([[-0.076, 0.250, 0.070], [-0.102, 0.236, 0.040], [-0.106, 0.250, -0.010], [-0.112, 0.290, -0.052], [-0.101, 0.336, -0.070]]);
  T.lathe([[0.0001, -0.052], [0.0170, -0.052], [0.0215, -0.046], [0.0215, 0.040], [0.0170, 0.048], [0.0110, 0.050]], [-0.080, 0.512, 0.268], UP, JUICE, 12); T.lathe([[0.0135, 0.048], [0.0135, 0.062], [0.0001, 0.063]], [-0.080, 0.512, 0.268], UP, CARRY, 9); for (const e of [-0.026, 0.022]) T.lathe([[0.0232, e - 0.004], [0.0232, e + 0.004]], [-0.080, 0.512, 0.268], UP, FIN.zinc, 12);
  T.tile([-0.060, 0.226, -0.060], [-1, 0, 0], UP, [0.050, 0.060, 0.170], 0.006, ALU, { n: 1, b: 0.002 }); for (const z of [-0.040, -0.010, 0.020, 0.050]) T.lathe([[0.0105, 0], [0.0105, 0.010], [0.0080, 0.012], [0.0080, 0.018]], [-0.084, 0.232, z - 0.080], [-1, 0, 0], FIN.brass, 7);
}

// orange is what kills. One to each wheel, two from the battery, three to the flywheel. And the thin ones, tied to the frame
function wiring(T) {
  const lug = (p, n, up) => { pad(T, p, n, up, [0.004, 0.020, 0.015], BUS, { k: 0.2 }); T.bolt(vec.add(p, n, 0.004), n, 0.0040, FIN.zinc, true); };
  T.pipe(fit([[0.098, 0.574, 0.104], [0.114, 0.592, 0.060], [0.120, 0.572, 0.006], [0.122, 0.540, -0.046], [0.118, 0.500, -0.096], [0.112, 0.472, -0.150], [0.106, 0.468, -0.212], [0.098, 0.452, -0.250], [0.090, 0.4295, -0.265]], 0.0086), 0.0086, HV, { seg: 18, n: 6 }); lug([0.090, 0.574, 0.112], [1, 0, 0], UP); for (const [p, d] of [[[0.1085, 0.4700, -0.186], [0, -0.1, -1]]]) { clampOn(T, p, d, 0.0088, CARRY); T.box(0.026, 0.008, 0.010, p[0] - 0.014, p[1], p[2], CARRY); }
  T.pipe(fit([[0.092, 0.566, 0.262], [0.096, 0.574, 0.286], [0.084, 0.590, 0.312], [0.050, 0.606, 0.340]], 0.0064), 0.0064, HV, { seg: 7, n: 6 }); lug([0.088, 0.566, 0.254], [1, 0, 0], UP);
  for (const e of [-0.027, 0, 0.027]) T.pipe(fit([[-0.074, 0.536, 0.072 + e * 0.8], [-0.082, 0.552, 0.073 + e * 0.8], [-0.080, 0.568, 0.076 + e * 0.8], [-0.066, 0.584, 0.082 + e * 0.8]], 0.0070), 0.0070, HV, { seg: 6, n: 6 });
  for (const [z, k] of [[-0.080, 0], [-0.128, 1]]) T.pipe(fit([[-0.134, 0.372, z], [-0.142, 0.386, z + 0.012], [-0.140, 0.440, -0.076 - k * 0.020], [-0.134, 0.512, -0.076 - k * 0.020], [-0.120, 0.556, -0.030 - k * 0.012], [-0.080, 0.592, 0.050]], 0.0072), 0.0072, HV, { seg: 11, n: 6 });
  wire(T, [[0.108, 0.538, -0.360], [0.118, 0.538, -0.240], [0.126, 0.545, -0.110], [0.128, 0.588, -0.004], [0.122, 0.640, 0.050], [0.100, 0.676, 0.086], [0.050, 0.690, 0.100]], 0.0070, LOOM, 15, 5); for (const [z, y, x] of [[-0.300, 0.530, 0.113], [-0.160, 0.534, 0.120]]) clampOn(T, [x, y, z], FW, 0.0185, FIN.dark);
  for (const [P, f] of [[[[0.124, 0.544, -0.110], [0.128, 0.556, -0.080], [0.118, 0.568, -0.054], [0.106, 0.574, -0.040]], LOOM], [[[0.126, 0.612, 0.050], [0.128, 0.604, 0.080], [0.112, 0.566, 0.108], [0.096, 0.550, 0.120]], LOOM], [[[-0.108, 0.530, -0.142], [-0.120, 0.546, -0.130], [-0.126, 0.552, -0.080], [-0.122, 0.580, 0.010]], LOOM], [[[-0.108, 0.530, -0.074], [-0.122, 0.543, -0.060], [-0.128, 0.560, -0.040], [-0.122, 0.592, 0.020]], LOOM]]) wire(T, P, 0.0036, f, 7, 4);
  wire(T, [[-0.110, 0.300, -0.350], [-0.122, 0.300, -0.200], [-0.122, 0.286, -0.060], [-0.112, 0.266, 0.060], [-0.106, 0.290, 0.176], [-0.118, 0.420, 0.212], [-0.096, 0.558, 0.236]], 0.0060, LOOM, 14, 5); plug(T, [-0.086, 0.566, 0.236], UP, FW, 0.026);
  // what is on: three small lamps, and the working lamps under the rail
  for (const [p, n, c, e] of [[[-0.1065, 0.516, -0.106], [-1, 0, 0], [0.55, 0.30, 0.08], 1.1], [[-0.1065, 0.516, -0.114], [-1, 0, 0], [0.16, 0.42, 0.20], 0.9], [[0.0965, 0.548, 0.138], [1, 0, 0], [0.55, 0.30, 0.08], 1.1]]) pad(T, p, n, UP, [0.0022, 0.0040, 0.0040], lamp(c, e), { k: 0.3 });
  for (const s of [1, -1]) { const z = s > 0 ? -0.020 : 0.020; T.tile([s * 0.098, 0.5680, z], [0, -1, 0], FW, [0.008, 0.070, 0.016], 0.004, FIN.dark, { n: 1, b: 0 }); pad(T, [s * 0.098, 0.5638, z], [0, -1, 0], FW, [0.0016, 0.060, 0.009], lamp(GLOW, 0.9), { k: 0.1 }); }
  // some of the squares are on their way along the rail
  const sq = of(CLS.CELLS, rgb(0x2c3034), 0.30, { m: 0.6, y: 0.5 }); for (let i = 0; i < 9; i++) { const s = i < 5 ? 1 : -1, z = -0.250 + (s > 0 ? i : i - 5) * 0.0165 + H(i, 1) * 0.004, y = 0.336 + H(i, 2) * 0.002, a = H(i, 4) * 0.5; T.moving([0, 0.004, 0, RIPPLE + i / 9], () => pad(T, [s * (0.1145 + 0.003 * H(i, 6)), y - 0.0018, z], vec.unit([s, 0.4, 0]), vec.unit([0, Math.cos(a), Math.sin(a)]), [0.009, 0.0125, 0.0125], sq, { k: 0.08 })); }
}
