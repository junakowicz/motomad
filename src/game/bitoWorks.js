import { CLS } from './finish.js';
import { of, FIN, rgb, mul, mixc, mix, clamp, vec, sst, TAU, SPIN, GILL, RIPPLE } from './bitoCast.js';
import { fan, strip } from './bitoComb.js';

// ---------------------------------------------------------------------------
// What works inside VERSION TEN (bitoTen.js), seen through its honeycomb. Both motors sit in the wheels.
// In the hull: a frame of tubes; behind the saddle the battery, forty round cells in a carrier; in front of it a
// flywheel with windings round it, which takes what the brakes give back and hands it out again;
// above that the power stage, which feeds the two wheels through the orange cables; low in the bow the
// radiator, on the right its pump. A wall down the middle carries all of it, so left and right are
// two different views. What hands do not reach is dark, one working lamp a side was left on.
//   pad()   a small thing with soft edges: a winding, a chip, a strip of metal. 10 triangles
// ---------------------------------------------------------------------------
export const SPINNER = [0, 0.430, 0.072]; // the axle of the flywheel
const H = (i, s = 0) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); }, UP = [0, 1, 0], FW = [0, 0, 1], out = (s) => [s, 0, 0];
const TUBE = of(CLS.BLAST, rgb(0x5d5a55), 0.46, { m: 1, rust: 0.30 }), ALU = of(CLS.BLAST, rgb(0x64625d), 0.46, { m: 1 }), SINK = of(CLS.BRUSHED, rgb(0x5b5c5e), 0.42, { m: 1 }), CAN = of(CLS.BRUSHED, rgb(0x77787a), 0.36, { m: 1 }), COIL = of(CLS.BRUSHED, rgb(0x7d4525), 0.42, { m: 1 }), BUS = of(CLS.BRUSHED, rgb(0x86532e), 0.40, { m: 1 }), NICKEL = of(CLS.BRUSHED, rgb(0x85806f), 0.38, { m: 1 });
const HV = of(CLS.RUBBER, rgb(0x7c4212), 0.60), LOOM = of(CLS.CLOTH, rgb(0x232221), 0.80), WALL = of(CLS.BLAST, rgb(0x4c4d4f), 0.55, { m: 0.8 }), CARRY = of(CLS.POLY, rgb(0x34373a), 0.55, { x: 1 }), BOARD = of(CLS.POLY, rgb(0x16281f), 0.48, { x: 1 }), PLUG = of(CLS.POLY, rgb(0x6c685c), 0.52, { x: 1 }), CHIP = of(CLS.POLY, rgb(0x101112), 0.42, { x: 1 }), LEAF = of(CLS.BLAST, rgb(0x3c3e42), 0.40, { m: 1 }), JUICE = of(CLS.RESIN, rgb(0x6b4a1c), 0.22, { x: 1 });
const lamp = (c, e) => of(CLS.NONE, c, 0.3, { e }), LAMPS = [[0.096, 0.640, -0.020], [-0.100, 0.640, 0.020], [0.070, 0.300, 0.190], [-0.070, 0.300, 0.150]], GLOW = [1.0, 0.82, 0.60], DUST = rgb(0x4a4136);

// o: the middle of its foot; it stands t high along n; h along up, w across; k: how much narrower on top
export function pad(T, o, n, up, [t, h, w], f, { k = 0.25, c = f.c } = {}) {
  const a = vec.unit(vec.cross(up, n)), i = Math.min(h, w) * k * 0.5, C = [[1, 1], [-1, 1], [-1, -1], [1, -1]], at = (u, v, z) => vec.add(vec.add(vec.add(o, a, u), up, v), n, z), ring = (d, z, s) => C.map(([x, y]) => T.v(...at(x * (w / 2 - d), y * (h / 2 - d), z), ...vec.unit(vec.add(vec.add([n[0] * s, n[1] * s, n[2] * s], a, x), up, y)), c, f)), p = ring(0, 0, 0.1), q = ring(i, t, 1.6); strip(T, p, q, true); fan(T, q);
}
const wire = (T, P, r, f, seg = 14, n = 6) => T.pipe(fit(P, r), r, f, { seg, n });
const clampOn = (T, p, d, r, f = FIN.zinc) => T.lathe([[r, -0.004], [r + 0.0022, -0.004], [r + 0.0022, 0.004], [r, 0.004]], p, d, f, 9);
const plug = (T, p, d, up, w = 0.022, f = PLUG) => { const n = vec.unit(vec.cross(up, d)); T.tile(p, d, up, [0.026, 0.013, w], 0.002, f, { n: 1, b: 0.0008 }); pad(T, vec.add(p, up, 0.0062), up, d, [0.003, 0.012, w * 0.4], CARRY); void n; };

// a round cell seen end-on: its button, the groove round it, its rim
function can(T, s, x, y, z, deep, c) {
  const n = 12, ring = (r, h, f, k, N) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * TAU, u = Math.cos(a), v = Math.sin(a); return T.v(s * (x + h), y + u * r, z + v * r, ...vec.unit([s * N, u * (1 - N), v * (1 - N)]), k, f); }), a = ring(0.0082, 0.0002, NICKEL, mul(c, 1.2), 0.97), b = ring(0.0100, -0.0016, CAN, mul(c, 0.20), 0.9), d = ring(0.0106, 0.0002, CAN, c, 0.97), g = ring(0.0222, 0.0002, CAN, c, 0.88), e = ring(0.0236, -deep, CAN, mul(c, 0.30), 0.1);
  fan(T, a); strip(T, b, d, true); strip(T, d, g, true); strip(T, g, e, true);
}
let fit = (P) => P; // keeps a line inside the skin, clear of the pans
export function innards(T, { hull, comb }) { // T: a Lump(true)
  const [, ay, az] = SPINNER, open = comb.cells.filter((c) => c.pan.ledge).map((c) => c.o), seen = (y, z, r = 0.066) => open.some((o) => Math.hypot(o[1] - y, o[2] - z) < r);
  fit = (P, r) => P.map(([x, y, z]) => [Math.sign(x) * Math.min(Math.abs(x), Math.max(0.012, hull.X(z, y) - 0.027 - r)), y, z]);
  frame(T, hull); battery(T, seen); flywheel(T, ay, az); stage(T); cooling(T); wiring(T);
  // the light in there: the deeper, the less comes in through the cells; dust on what looks up; and the lamps
  const wide = hull.table(); for (let k = 0; k < T.p.length / 3; k++) { const q = k * 3, x = T.p[q], y = T.p[q + 1], z = T.p[q + 2], d = wide(z, y) - Math.abs(x), a = mix(1.08, 0.36, sst(0.030, 0.140, d)) * mix(0.5, 1, sst(0.12, 0.38, y)), w = clamp(0.10 + 0.42 * Math.max(0, T.n[q + 1]) + 0.22 * (Math.sin(x * 61 + y * 47) * Math.sin(z * 53 + y * 31) + 0.2), 0, 0.6);
    if (T.s[k * 4 + 3] > 0) continue; for (let i = 0; i < 3; i++) T.c[q + i] = mix(T.c[q + i], DUST[i], w) * a; let e = 0; for (const l of LAMPS) { const r2 = (x - l[0]) ** 2 + (y - l[1]) ** 2 + (z - l[2]) ** 2; e = Math.max(e, Math.exp(-r2 / 0.0225)); } T.s[k * 4 + 3] = 0.03 + 0.27 * e; }
}

// tubes, and the wall between left and right that everything is bolted to
function frame(T, hull) {
  const rows = [0.128, 0.25, 0.38, 0.50, 0.64, 0.70, 0.745, 0.785].map((y) => { let z = -0.384; while (hull.top(z) - 0.035 < y && z < 0.3) z += 0.01; return [y, z, hull.nose(y) - 0.040]; });
  for (const s of [1, -1]) strip(T, rows.map(([y, z]) => T.v(s * 0.005, y, z, s, 0, 0, WALL.c, WALL)), rows.map(([y, , z]) => T.v(s * 0.005, y, z, s, 0, 0, WALL.c, WALL)));
  for (const s of [1, -1]) { const q = (P) => P.map(([z, y, x]) => [s * x, y, z]), t = (P, r = 0.0105, seg = 10) => T.pipe(fit(q(P), r), r, TUBE, { seg, n: 6 });
    t([[-0.384, 0.600, 0.100], [-0.240, 0.606, 0.112], [-0.080, 0.612, 0.120], [0.060, 0.640, 0.122], [0.190, 0.722, 0.116], [0.340, 0.748, 0.070]]); t([[-0.384, 0.327, 0.108], [-0.150, 0.327, 0.118], [0.080, 0.325, 0.120], [0.196, 0.310, 0.090], [0.244, 0.296, 0.046]]);
    if (s > 0) { t([[-0.384, 0.590, 0.100], [-0.180, 0.330, 0.118]], 0.0090, 1); t([[-0.026, 0.614, 0.121], [-0.026, 0.327, 0.119]], 0.0090, 1); t([[0.150, 0.690, 0.119], [0.232, 0.540, 0.096], [0.250, 0.436, 0.050]], 0.0090, 8); } else { t([[-0.030, 0.612, 0.121], [-0.200, 0.328, 0.117]], 0.0090, 1); t([[-0.026, 0.327, 0.119], [0.115, 0.676, 0.120]], 0.0090, 1); t([[0.205, 0.722, 0.112], [0.262, 0.540, 0.080], [0.250, 0.436, 0.050]], 0.0090, 8); }
    for (const [z, y, x] of [[-0.026, 0.327, 0.119], [-0.026, 0.614, 0.121], [-0.190, 0.327, 0.117], [0.130, 0.678, 0.119]]) { T.lathe([[0.0150, -0.018], [0.0150, 0.018]], [s * x, y, z], [0, z > 0.1 ? 0.55 : 0.02, 1], ALU, 9); T.bar([0, y, z], [s * x, y, z], 0.0085, TUBE, 7, false); }
    // where the arms turn: a cast cheek each side, the pin through it
    T.tile([s * 0.098, 0.405, -0.225], out(s), UP, [0.016, 0.130, 0.078], 0.024, ALU, { n: 2, b: 0.003 }); T.lathe([[0.0001, 0.049], [0.0125, 0.049], [0.0150, 0.046], [0.0150, 0.040], [0.0205, 0.039], [0.0205, 0.0365], [0.0125, 0.0365], [0.0125, 0]], [s * 0.098, 0.405, -0.225], out(s), FIN.zinc, 9); for (const [y, z] of [[0.050, 0.022], [0.050, -0.022], [-0.050, 0]]) T.bolt([s * 0.106, 0.405 + y, -0.225 + z], out(s), 0.0042, FIN.zinc, true);
    T.bar([s * 0.090, 0.330, -0.140], [s * 0.150, 0.330, -0.140], 0.016, ALU, 9, false); } // what the footrest is bolted to
}

// round cells lying across, their ends in a carrier, strips of nickel and copper from one to the next. On the right most of them are behind the board that counts them
function battery(T, seen) {
  const y0 = 0.283, z0 = -0.352, D = 0.0520, Q = []; for (let r = 0; r < 7; r++) for (let i = 0; i < 7; i++) { const y = y0 + r * D * 0.866, z = z0 + (i + (r & 1 ? 0.5 : 0)) * D; if (z < -0.045 && y < 0.60) Q.push([y, z, r, i]); }
  for (const s of [1, -1]) { const X = 0.093, face = 0.076, C = [[0.258, -0.378], [0.600, -0.378], [0.600, -0.036], [0.258, -0.036]]; fan(T, C.map(([y, z]) => T.v(s * face, y, z, s, 0, 0, CARRY.c, CARRY))); // the carrier, its rim, two rods that hold it together
    for (const [a, b, n] of [[C[1], C[2], UP], [C[2], C[3], FW], [C[3], C[0], [0, -1, 0]]]) strip(T, [a, b].map(([y, z]) => T.v(s * (face + 0.012), y, z, ...n, CARRY.c, CARRY)), [a, b].map(([y, z]) => T.v(0, y, z, ...n, CARRY.c, CARRY))); for (const [a, b] of [[C[1], C[2]], [C[0], C[3]]]) T.tile([s * (face + 0.007), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2], out(s), UP, [0.022, 0.012, b[1] - a[1]], 0.002, ALU, { n: 1, b: 0.001 });
    const shown = Q.filter(([y, z]) => seen(y, z) && (s > 0 || z < -0.215 || y > 0.545)); for (const [y, z, r, i] of shown) can(T, s, X, y, z, X - face, mul(CAN.c, H(r * 7 + i, s) > 0.86 ? 0.6 : 0.85 + 0.3 * H(i, r + s)));
    for (const [y, z, r, i] of shown) { const up = r & 1, w = Q.find((q) => q[2] === r && q[3] === i + 1); if (w && (i + r) % 2 === 0) pad(T, [s * (X + 0.0004), y, (z + w[1]) / 2], out(s), UP, [0.0014, 0.0165, D + 0.018], up ? BUS : NICKEL, { k: 0.2 }); const v = Q.find((q) => q[2] === r + 1 && Math.abs(q[1] - (z + D / 2)) < 0.005); if (v && (i + r) % 2 === 1) { const m = [s * (X + 0.0006), (y + v[0]) / 2, (z + v[1]) / 2], d = vec.unit([0, v[0] - y, v[1] - z]); pad(T, m, out(s), d, [0.0014, D + 0.014, 0.0145], up ? NICKEL : BUS, { k: 0.2 }); } }
    if (s > 0) { for (let i = 0; i < 6; i++) { const y = y0 + 0.024 + i * D * 0.866, z = -0.058 - (i % 3) * 0.006; T.pipe([[X + 0.006, y, z], [X + 0.012, y + 0.01, z + 0.016], [X + 0.010, y + 0.03, -0.040], [X + 0.012, 0.560, -0.038]], 0.0016, i % 2 ? HV : LOOM, { seg: 5, n: 4 }); } plug(T, [X + 0.012, 0.572, -0.038], UP, FW, 0.026); } // a thin wire from every row
  }
  // between it and the flywheel, through the wall: the box where the current is shared out
  T.tile([0, 0.558, 0.004], [1, 0, 0], UP, [0.150, 0.092, 0.058], 0.006, FIN.dark, { n: 1, b: 0.002 }); pad(T, [0.075, 0.578, 0.004], [1, 0, 0], UP, [0.0010, 0.024, 0.030], of(CLS.NONE, rgb(0x8a6a1c), 0.6), { k: 0 }); for (const s of [1, -1]) for (const e of [-0.014, 0.014]) T.lathe([[0.0100, 0], [0.0100, 0.010], [0.0080, 0.014]], [s * 0.074, 0.536, 0.004 + e], out(s), s > 0 ? HV : FIN.brass, 7);
  // the right side of it: a cold plate with the board on it, a fuse, two contactors, the way out
  const X = -0.097, n = out(-1); T.tile([X, 0.440, -0.122], n, UP, [0.008, 0.210, 0.158], 0.010, SINK, { n: 1, b: 0.0016 }); T.tile([X - 0.0065, 0.474, -0.112], n, UP, [0.003, 0.118, 0.118], 0.004, BOARD, { n: 1, b: 0 }); const on = (y, z, d = 0.0082) => [X - d, y, z];
  for (const [y, z, h, w, t, f] of [[0.500, -0.100, 0.026, 0.026, 0.004, CHIP], [0.462, -0.128, 0.018, 0.030, 0.0036, CHIP], [0.462, -0.082, 0.014, 0.014, 0.003, CHIP], [0.522, -0.142, 0.008, 0.026, 0.009, PLUG], [0.522, -0.074, 0.008, 0.020, 0.009, PLUG], [0.436, -0.140, 0.010, 0.010, 0.012, CAN], [0.436, -0.126, 0.010, 0.010, 0.012, CAN], [0.436, -0.086, 0.007, 0.036, 0.005, BUS], [0.498, -0.148, 0.020, 0.008, 0.003, CHIP]]) pad(T, on(y, z), n, UP, [t, h, w], f, { k: 0.15 }); for (let i = 0; i < 7; i++) pad(T, on(0.482, -0.066 - i * 0.0065), n, UP, [0.0018, 0.007, 0.0035], i % 3 ? NICKEL : CHIP, { k: 0.1 });
  for (const [z, f] of [[-0.080, CARRY], [-0.128, CARRY]]) { T.lathe([[0.0190, 0], [0.0190, 0.026], [0.0165, 0.029], [0.0060, 0.029], [0.0060, 0.036], [0.0001, 0.036]], [X - 0.004, 0.372, z], n, f, 9); T.lathe([[0.0195, 0.008], [0.0200, 0.008], [0.0200, 0.013], [0.0195, 0.013]], [X - 0.004, 0.372, z], n, HV, 9); } pad(T, [X - 0.040, 0.372, -0.104], n, UP, [0.003, 0.012, 0.066], BUS, { k: 0.2 });
}

// windings round a wheel that turns. Left: open. Right: a lid with fins, and the box where its three cables go in
function flywheel(T, y, z) {
  const R = 0.099, pt = (r, a, x) => [x, y + Math.cos(a) * r, z + Math.sin(a) * r], n = 18; T.lathe([[R - 0.013, 0.108], [R - 0.004, 0.108], [R, 0.104], [R, 0.082], [R + 0.004, 0.080], [R + 0.004, 0.062], [R, 0.060], [R, -0.066], [R + 0.004, -0.068], [R + 0.004, -0.080], [R - 0.004, -0.085], [R - 0.050, -0.096], [0.030, -0.098], [0.028, -0.110], [0.0001, -0.110]], [0, y, z], [1, 0, 0], ALU, 24);
  { const a = [], b = [], c = []; for (let i = 0; i < 20; i++) { const t = (i / 20) * TAU, N = [0, -Math.cos(t), -Math.sin(t)]; a.push(T.v(...pt(R - 0.013, t, 0.108), ...N, ALU.c, ALU)); b.push(T.v(...pt(R - 0.013, t, 0.070), ...N, mul(ALU.c, 0.5), ALU)); c.push(T.v(...pt(0.040, t, 0.070), 1, 0, 0, mul(ALU.c, 0.25), ALU)); } strip(T, a, b, true); const d = b.map((_, i) => T.v(...pt(R - 0.013, (i / 20) * TAU, 0.070), 1, 0, 0, mul(ALU.c, 0.35), ALU)); strip(T, d, c, true); }
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, up = [0, Math.cos(a), Math.sin(a)], c = mul(COIL.c, 0.75 + 0.45 * H(i, 3)); pad(T, pt(0.0680, a, 0.071), [1, 0, 0], up, [0.026, 0.034, 0.0215], COIL, { k: 0.55, c }); pad(T, pt(0.0490, a, 0.071), [1, 0, 0], up, [0.015, 0.008, 0.0125], SINK, { k: 0.1 }); if (i % 3 === 0) pad(T, pt(0.0680, a, 0.0968), [1, 0, 0], up, [0.0015, 0.007, 0.018], CARRY, { k: 0 }); }
  for (const [r, k, f] of [[0.0835, 0, HV], [0.0825, 2.1, BUS]]) T.pipe((t) => pt(r, -2.4 + k + t * 3.4, 0.096 + k * 0.001), 0.0026, f, { seg: 16, n: 5 });
  T.moving([0, 0, 0, SPIN], () => { T.lathe([[0.0440, 0.066], [0.0440, 0.082], [0.0415, 0.085], [0.0340, 0.085], [0.0330, 0.080], [0.0200, 0.080], [0.0180, 0.085], [0.0120, 0.085], [0.0120, 0.094]], [0, y, z], [1, 0, 0], SINK, 18); for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * TAU; pad(T, pt(0.0268, a, 0.0800), [1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0.0035, 0.0100, 0.0105], i % 2 ? NICKEL : FIN.dark, { k: 0.2 }); } });
  for (let i = 0; i < 3; i++) { const a = 0.5 + (i / 3) * TAU, p = pt(0.094, a, 0.111), q = pt(0.014, a, 0.102), m = vec.lerp(p, q, 0.5); T.tile(m, [1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0.008, 0.090, 0.011], 0.003, ALU, { n: 1, b: 0.0014 }); T.bolt(pt(0.0925, a, 0.115), [1, 0, 0], 0.0040, FIN.zinc); } T.lathe([[0.0200, 0], [0.0200, 0.010], [0.0170, 0.013], [0.0110, 0.013], [0.0100, 0.010], [0.0001, 0.010]], [0.098, y, z], [1, 0, 0], ALU, 12); // three arms with the bearing
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.22; if (Math.cos(a) > 0.93) continue; pad(T, pt(0.062, a, -0.090), [-1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0.018, 0.058, 0.0052], ALU, { k: 0.4 }); } for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; T.bolt(pt(R - 0.001, a, i & 1 ? 0.090 : 0.091), [1, 0, 0], 0.0036, FIN.zinc); }
  T.tile([-0.088, y + 0.088, z + 0.022], [-1, 0, 0], UP, [0.044, 0.046, 0.084], 0.007, FIN.dark, { n: 2, b: 0.002 }); for (const e of [-0.027, 0, 0.027]) T.lathe([[0.0115, 0], [0.0115, 0.006], [0.0095, 0.012]], [-0.100, y + 0.111, z + 0.022 + e], UP, FIN.brass, 8); pad(T, [-0.110, y + 0.088, z + 0.022], [-1, 0, 0], UP, [0.0012, 0.020, 0.034], of(CLS.NONE, rgb(0x8a6a1c), 0.6), { k: 0 });
}

// the power stage: left a block of fins with three switches under a copper bar each, right the cans that smooth the current, and shutters that open when it gets hot
function stage(T) {
  T.tile([0.052, 0.628, 0.176], [1, 0, 0], UP, [0.074, 0.112, 0.226], 0.008, SINK, { n: 2, b: 0.002 }); for (let i = 0; i < 17; i++) { const z = 0.078 + i * 0.0122; if (i === 5 || i === 11) continue; T.box(0.026, 0.100 - Math.max(0, i - 11) * 0.004, 0.0026, 0.101, 0.628, z, { ...SINK, c: mul(SINK.c, 0.9 + 0.25 * H(i, 5)) }); }
  for (const i of [5, 11]) { const z = 0.078 + i * 0.0122; pad(T, [0.088, 0.628, z], [1, 0, 0], UP, [0.020, 0.108, 0.011], BUS, { k: 0.2 }); for (const y of [0.590, 0.666]) T.bolt([0.108, y, z], [1, 0, 0], 0.0036, FIN.zinc); }
  T.tile([0.060, 0.560, 0.180], [1, 0, 0], UP, [0.060, 0.020, 0.200], 0.004, BOARD, { n: 1, b: 0.001 }); for (let i = 0; i < 6; i++) pad(T, [0.0895, 0.560, 0.096 + i * 0.030], [1, 0, 0], UP, [0.008, 0.013, 0.018], i % 2 ? PLUG : CHIP, { k: 0.15 });
  // right
  T.tile([-0.045, 0.628, 0.166], [-1, 0, 0], UP, [0.070, 0.118, 0.236], 0.008, FIN.dark, { n: 2, b: 0.002 }); for (let i = 0; i < 4; i++) { T.lathe([[0.0195, 0], [0.0195, 0.036], [0.0180, 0.039], [0.0150, 0.0385], [0.0001, 0.0385]], [-0.080, 0.648, 0.072 + i * 0.043], [-1, 0, 0], i === 2 ? { ...CARRY, c: rgb(0x2a3138) } : CARRY, 9); T.lathe([[0.0001, 0.0392], [0.0130, 0.0392]], [-0.080, 0.648, 0.072 + i * 0.043], [-1, 0, 0], CAN, 9); } pad(T, [-0.1195, 0.648, 0.136], [-1, 0, 0], UP, [0.003, 0.011, 0.150], BUS, { k: 0.2 });
  // under it the box that decides: small squares, and each of them knows where to go
  T.tile([-0.062, 0.532, 0.186], [-1, 0, 0], UP, [0.060, 0.054, 0.088], 0.006, FIN.dark, { n: 1, b: 0.002 }); T.tile([-0.0925, 0.532, 0.180], [-1, 0, 0], UP, [0.003, 0.040, 0.062], 0.003, of(CLS.CELLS, rgb(0x2c3034), 0.30, { m: 0.6, y: 0.30 }), { n: 1, b: 0 });
  const M = 7; for (let i = 0; i < M; i++) for (let j = 0; j < 3; j++) { const z = 0.226 + i * 0.0150, y = 0.598 + j * 0.0165, o = [-0.082, y, z]; T.moving((x, yy) => [-0.009 * clamp((yy - y + 0.007) / 0.014, 0, 1), 0, 0, GILL + (i + j) / (M + 3)], () => pad(T, o, [-1, 0, 0], UP, [0.0030, 0.0140, 0.0128], LEAF, { k: 0.15, c: mul(LEAF.c, 0.8 + 0.5 * H(i, j)) })); }
}

// the radiator low in the bow, the pump and its bottle on the right, hoses to what gets hot
function cooling(T) {
  const n = vec.unit([0, 0.18, 1]), up = vec.unit([0, 1, -0.18]), at = (x, u, v = 0) => vec.add(vec.add([x, 0.345, 0.250], up, u), n, v); T.tile(at(0, 0), n, up, [0.026, 0.180, 0.066], 0.003, { ...FIN.dark, c: mul(FIN.dark.c, 0.55) }, { n: 1, b: 0.001 });
  for (const s of [1, -1]) { T.tile(at(s * 0.039, 0), out(s), up, [0.012, 0.196, 0.034], 0.004, ALU, { n: 2, b: 0.0015 }); for (let i = 0; i < 11 && s > 0; i++) T.box(0.066, 0.0016, 0.030, ...at(0, -0.080 + i * 0.016), SINK, Math.atan2(-0.18, 1) * -1); } T.lathe([[0.0140, 0], [0.0140, 0.014], [0.0155, 0.014], [0.0155, 0.020], [0.0001, 0.021]], at(0.036, 0.096), up, FIN.brass, 9);
  const hose = (P, r = 0.0088, f = FIN.hose) => { P = fit(P, r + 0.002); T.pipe(P, r, f, { seg: 13, n: 6 }); const L = P.length; for (const [a, b] of [[P[0], P[1]], [P[L - 1], P[L - 2]]]) { const d = vec.unit(vec.sub(b, a)); clampOn(T, vec.add(a, d, 0.012), d, r); T.lathe([[r * 1.25, -0.006], [r * 1.25, 0.003], [r * 0.9, 0.005]], a, d, FIN.brass, 7); } };
  hose([at(0.046, 0.070), [0.074, 0.430, 0.222], [0.112, 0.482, 0.216], [0.108, 0.528, 0.232], [0.094, 0.556, 0.262]]); hose([at(0.046, -0.070), [0.072, 0.262, 0.206], [0.106, 0.250, 0.130], [0.104, 0.246, 0.040], [0.100, 0.262, -0.060], [0.090, 0.280, -0.100]], 0.0095, FIN.braid);
  // left, low: what makes twelve volts out of four hundred
  T.tile([0.066, 0.262, 0.004], [1, 0, 0], UP, [0.056, 0.088, 0.130], 0.008, ALU, { n: 2, b: 0.002 }); for (let i = 0; i < 9; i++) T.box(0.010, 0.074, 0.0030, 0.098, 0.262, -0.044 + i * 0.012, ALU); plug(T, [0.090, 0.312, 0.052], UP, FW, 0.030); plug(T, [0.090, 0.312, -0.030], UP, FW, 0.020, HV);
  // left, over the hose: a coil; right: two rings and a ball, that is how it knows which way is down
  T.lathe([[0.0001, -0.036], [0.0150, -0.036], ...[-0.030, -0.017, -0.004, 0.009, 0.022].flatMap((v) => [[0.0228, v], [0.0228, v + 0.005], [0.0190, v + 0.005], [0.0190, v + 0.013]]), [0.0150, 0.036], [0.0001, 0.036]], [0.052, 0.470, 0.222], [0, 0.35, 1], SINK, 9);
  T.lathe([[0.0270, -0.006], [0.0320, -0.006], [0.0320, 0.006], [0.0270, 0.006], [0.0270, -0.006]], [-0.064, 0.442, 0.226], [-1, 0.15, 0.1], FIN.brass, 14); T.lathe([[0.0200, -0.004], [0.0240, -0.004], [0.0240, 0.004], [0.0200, 0.004], [0.0200, -0.004]], [-0.064, 0.442, 0.226], [-0.7, 0.2, 0.7], SINK, 12); T.lathe([[0.0001, -0.0150], [0.0106, -0.0106], [0.0150, 0], [0.0106, 0.0106], [0.0001, 0.0150]], [-0.064, 0.442, 0.226], UP, ALU, 9);
  // a filter under a lid, and the fuses
  T.lathe([[0.0001, -0.052], [0.0190, -0.050], [0.0225, -0.044], [0.0225, 0.030], [0.0250, 0.032], [0.0250, 0.044], [0.0200, 0.048], [0.0085, 0.049], [0.0085, 0.058], [0.0001, 0.058]], [0.058, 0.335, 0.190], UP, ALU, 11); clampOn(T, [0.058, 0.318, 0.190], UP, 0.0228); T.tile([0.074, 0.270, 0.120], [1, 0, 0], UP, [0.044, 0.050, 0.062], 0.005, CARRY, { n: 1, b: 0.0016 }); for (let i = 0; i < 8; i++) pad(T, [0.096, i & 1 ? 0.281 : 0.260, 0.099 + (i >> 1) * 0.014], [1, 0, 0], UP, [0.006, 0.013, 0.0052], of(CLS.POLY, rgb([0x7c5a1e, 0x6a2c22, 0x34506a, 0x6c685c][(i * 5 + (i >> 2)) % 4]), 0.4, { x: 1 }), { k: 0.15 });
  // right: a round pump with its motor behind it, the bottle over it
  const p = [-0.076, 0.276, 0.082]; T.lathe([[0.0270, -0.040], [0.0270, -0.004], [0.0330, -0.002], [0.0330, 0.010], [0.0290, 0.014], [0.0140, 0.017], [0.0130, 0.030], [0.0105, 0.030], [0.0105, 0.020]], p, [-1, 0, 0], ALU, 14); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; T.bolt(vec.add(p, [-0.010, Math.cos(a) * 0.0300, Math.sin(a) * 0.0300]), [-1, 0, 0], 0.0030, FIN.zinc); }
  hose([[-0.104, 0.276, 0.082], [-0.116, 0.272, 0.110], [-0.092, 0.272, 0.170], at(-0.046, -0.060)]); hose([[-0.080, 0.306, 0.092], [-0.112, 0.340, 0.124], [-0.114, 0.400, 0.160], [-0.104, 0.480, 0.178], [-0.086, 0.560, 0.180]], 0.0080, FIN.braid); hose([[-0.076, 0.250, 0.070], [-0.102, 0.236, 0.040], [-0.106, 0.250, -0.010], [-0.112, 0.290, -0.052], [-0.101, 0.336, -0.070]]);
  T.lathe([[0.0001, -0.052], [0.0170, -0.052], [0.0215, -0.046], [0.0215, 0.040], [0.0170, 0.048], [0.0110, 0.050]], [-0.060, 0.520, 0.262], UP, JUICE, 12); T.lathe([[0.0135, 0.048], [0.0135, 0.062], [0.0001, 0.063]], [-0.060, 0.520, 0.262], UP, CARRY, 9); for (const e of [-0.026, 0.022]) T.lathe([[0.0218, e - 0.004], [0.0232, e - 0.004], [0.0232, e + 0.004], [0.0218, e + 0.004]], [-0.060, 0.520, 0.262], UP, FIN.zinc, 12);
  T.tile([-0.060, 0.226, -0.060], [-1, 0, 0], UP, [0.050, 0.060, 0.170], 0.006, ALU, { n: 1, b: 0.002 }); for (const z of [-0.040, -0.010, 0.020, 0.050]) T.lathe([[0.0105, 0], [0.0105, 0.010], [0.0080, 0.012], [0.0080, 0.018]], [-0.084, 0.232, z - 0.080], [-1, 0, 0], FIN.brass, 7);
}

// orange is what kills. One to each wheel, two from the battery, three to the flywheel. And the thin ones, tied to the frame
function wiring(T) {
  const lug = (p, n, up) => { pad(T, p, n, up, [0.004, 0.020, 0.015], BUS, { k: 0.2 }); T.bolt(vec.add(p, n, 0.004), n, 0.0040, FIN.zinc, true); };
  T.pipe(fit([[0.100, 0.586, 0.060], [0.120, 0.566, 0.034], [0.124, 0.520, -0.008], [0.118, 0.492, -0.070], [0.112, 0.482, -0.150], [0.106, 0.474, -0.212], [0.098, 0.452, -0.250], [0.090, 0.4295, -0.265]], 0.0086), 0.0086, HV, { seg: 22, n: 7 }); lug([0.092, 0.592, 0.068], [1, 0, 0], UP); for (const [p, d] of [[[0.1165, 0.489, -0.090], [0, -0.1, -1]], [[0.1085, 0.4775, -0.186], [0, -0.1, -1]]]) { clampOn(T, p, d, 0.0088, CARRY); T.box(0.026, 0.008, 0.010, p[0] - 0.014, p[1], p[2], CARRY); }
  T.pipe(fit([[0.094, 0.668, 0.264], [0.112, 0.690, 0.284], [0.100, 0.722, 0.330], [0.086, 0.742, 0.372]], 0.0074), 0.0074, HV, { seg: 10, n: 7 }); lug([0.088, 0.660, 0.258], [1, 0, 0], UP);
  for (const e of [-0.027, 0, 0.027]) T.pipe(fit([[-0.100, 0.548, 0.094 + e], [-0.106, 0.566, 0.096 + e], [-0.112, 0.584, 0.092 + e * 0.9], [-0.100, 0.606, 0.088 + e * 0.8]], 0.0070), 0.0070, HV, { seg: 7, n: 6 });
  for (const [z, k] of [[-0.080, 0], [-0.128, 1]]) T.pipe(fit([[-0.134, 0.372, z], [-0.142, 0.386, z + 0.012], [-0.140, 0.450, 0.004 - k * 0.022], [-0.132, 0.560, 0.010 - k * 0.022], [-0.112, 0.606, 0.036 - k * 0.012], [-0.082, 0.612, 0.050]], 0.0072), 0.0072, HV, { seg: 13, n: 6 });
  wire(T, [[0.108, 0.628, -0.360], [0.118, 0.626, -0.240], [0.126, 0.630, -0.080], [0.130, 0.655, 0.050], [0.124, 0.700, 0.130], [0.096, 0.745, 0.240]], 0.0070, LOOM, 18, 6); for (const [z, y, x] of [[-0.300, 0.616, 0.113], [-0.160, 0.618, 0.120], [-0.020, 0.624, 0.126]]) clampOn(T, [x, y, z], FW, 0.0185, FIN.dark);
  for (const [P, f] of [[[[0.124, 0.628, -0.110], [0.128, 0.606, -0.070], [0.116, 0.588, -0.046], [0.106, 0.580, -0.040]], LOOM], [[[0.130, 0.655, 0.050], [0.128, 0.616, 0.070], [0.112, 0.576, 0.088], [0.098, 0.562, 0.096]], LOOM], [[[0.128, 0.640, 0.010], [0.132, 0.560, 0.020], [0.130, 0.500, 0.034], [0.118, 0.452, 0.088]], LOOM], [[[-0.108, 0.530, -0.142], [-0.120, 0.560, -0.130], [-0.126, 0.600, -0.080], [-0.122, 0.632, 0.020]], LOOM], [[[-0.108, 0.530, -0.074], [-0.122, 0.550, -0.060], [-0.128, 0.590, -0.040], [-0.122, 0.632, 0.020]], LOOM]]) wire(T, P, 0.0036, f, 9, 5);
  wire(T, [[-0.110, 0.300, -0.350], [-0.122, 0.300, -0.200], [-0.126, 0.306, -0.060], [-0.124, 0.330, 0.060], [-0.108, 0.380, 0.180], [-0.090, 0.470, 0.215], [-0.084, 0.560, 0.230]], 0.0060, LOOM, 18, 6); plug(T, [-0.086, 0.566, 0.236], UP, FW, 0.026);
  // what is on: three small lamps, and the working lamps under the rail
  for (const [p, n, c, e] of [[[-0.1065, 0.516, -0.106], [-1, 0, 0], [0.55, 0.30, 0.08], 1.1], [[-0.1065, 0.516, -0.114], [-1, 0, 0], [0.16, 0.42, 0.20], 0.9], [[0.0985, 0.560, 0.112], [1, 0, 0], [0.55, 0.30, 0.08], 1.1]]) pad(T, p, n, UP, [0.0022, 0.0040, 0.0040], lamp(c, e), { k: 0.3 });
  for (const s of [1, -1]) { const z = s > 0 ? -0.020 : 0.020; T.tile([s * 0.098, 0.6480, z], [0, -1, 0], FW, [0.008, 0.070, 0.016], 0.004, FIN.dark, { n: 1, b: 0.001 }); pad(T, [s * 0.098, 0.6438, z], [0, -1, 0], FW, [0.0016, 0.060, 0.009], lamp(GLOW, 0.9), { k: 0.1 }); }
  // some of the squares are on their way along the rail
  const sq = of(CLS.CELLS, rgb(0x2c3034), 0.30, { m: 0.6, y: 0.5 }); for (let i = 0; i < 9; i++) { const s = i < 5 ? 1 : -1, z = s > 0 ? -0.105 + i * 0.0165 + H(i, 1) * 0.004 : 0.000 + (i - 5) * 0.018, y = 0.340 + H(i, 2) * 0.002, a = H(i, 4) * 0.5; T.moving([0, 0.004, 0, RIPPLE + i / 9], () => T.tile([s * (0.119 + 0.003 * H(i, 6)), y, z], [s, 0.4, 0], vec.unit([0, Math.cos(a), Math.sin(a)]), [0.009, 0.0125, 0.0125], 0.0015, sq, { n: 1, b: 0.001 })); }
}
