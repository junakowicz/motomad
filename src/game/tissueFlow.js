import * as THREE from 'three';
import { CLS } from './finish.js';
import { graded, of, FIN, rgb, mul, mix, clamp, sst, vec as D, TAU, WHEEL, SQUAT, SWAY, ROCK, THROB } from './bitoCast.js';

// ---------------------------------------------------------------------------
// What drives SOFT TISSUE (bitoBikes.js): a fluid that goes round. All of it is on
// the right, where you can follow it with a finger.
//   out     the muscle in front squeezes it out of its head into a windpipe, which
//           goes down along the frame, under the crank and straight back
//   wheel   it runs into a snail of bone on the back axle along its rim, from below,
//           pushes the blades round and leaves in the middle. The blades sit on the hub
//   back    a second windpipe takes it from the middle up to the head of the other
//           muscle, the one behind
//   valves  a rocker in the shell behind the crank pinches one vein while it lets go
//           of the other; one opens the way out, the other the way back
// The muscles take turns, so it comes in slugs. The angle of the crank (uLive.z) says
// where they are: everything stands still with it and everything goes with it.
// ---------------------------------------------------------------------------
export const RING = 0.0146, SLUG = 0.42; // metres from ring to ring, and from one slug to the next. bitoCast.js draws both
const RIB = 0.0025, HIP = [0.336, -0.677], AXLE = [0.345, -0.825], VALVE = [0.262, -0.310], XC = -0.1195; // how far a ring stands out; the pin of the back link; axle; rocker; the middle of the snail
const R0 = 0.0640, rho = (p) => mix(0.0225, 0.0075, Math.max(0, p)), RIM = (p) => R0 + rho(p); // the snail: round the blades, wide where it comes in, narrow where it ends. p: 0..1 once round
const on = (r, p, x) => [x, AXLE[0] - r * Math.cos(p * TAU), AXLE[1] - r * Math.sin(p * TAU)]; // from below, back, up and forward: the way the wheel turns

// a line in space, measured along itself
function track(P) {
  const c = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), v = new THREE.Vector3(); c.arcLengthDivisions = 600; const L = c.getLength(), at = (s) => { c.getPointAt(clamp(s / L, 0, 1), v); return [v.x, v.y, v.z]; };
  return { L, at, dir: (s) => D.unit(D.sub(at(Math.min(L, s + 0.002)), at(Math.max(0, s - 0.002)))), near: (z, a = 0, b = L) => { let m = 9, o = 0; for (let i = 0; i <= 400; i++) { const s = mix(a, b, i / 400), d = Math.abs(at(s)[2] - z); if (d < m) { m = d; o = s; } } return o; } };
}
const IN = -0.055, MOUTH = on(RIM(0), IN, XC); // it comes in from ahead and a little above, straight along the rim
const OUT = track([[-0.050, 0.612, 0.250], [-0.062, 0.602, 0.292], [-0.086, 0.566, 0.344], [-0.099, 0.508, 0.380], [-0.103, 0.446, 0.385], [-0.1055, 0.394, 0.364], [-0.1060, 0.340, 0.330], [-0.1055, 0.280, 0.297], [-0.1030, 0.222, 0.252], [-0.0990, 0.178, 0.188], [-0.0960, 0.155, 0.110], [-0.0955, 0.1495, 0.030], [-0.0960, 0.150, -0.060], [-0.0945, 0.1540, -0.160], [-0.0960, 0.1595, -0.270], [-0.1035, 0.1715, -0.370], [-0.1185, 0.1980, -0.460], [-0.1310, 0.238, -0.540], [-0.1355, 0.276, -0.615], [-0.1345, 0.293, -0.680], [-0.1285, 0.288, -0.735], [XC, MOUTH[1] + 0.0060, MOUTH[2] + 0.0165], MOUTH]);
const BACK = track([[-0.1240, ...AXLE], [-0.1400, 0.3455, -0.8245], [-0.1520, 0.3515, -0.8080], [-0.1550, 0.3590, -0.7790], [-0.1530, 0.3690, -0.7370], [-0.1480, 0.3850, -0.6850], [-0.1415, 0.4120, -0.6270], [-0.1365, 0.4460, -0.5710], [-0.1330, 0.4770, -0.5160], [-0.1250, 0.5030, -0.4580], [-0.1120, 0.5200, -0.3900], [-0.0920, 0.5370, -0.3200], [-0.0755, 0.5570, -0.2620], [-0.0630, 0.5830, -0.2150], [-0.0500, 0.6075, -0.1780], [-0.0360, 0.6220, -0.1420]]);
const TURN = TAU * (R0 + 0.015);
// Everything keeps the time of the muscles. The one in front is at its thickest 2.17 rad after the crank's highest point (PULL in bitoCast.js): that is when
// a slug leaves its head, and also when one runs into the other head, where the muscle lets go. LEAD: how far the fluid counts as having come where the way out starts, LAP: where the way back does
const FULL = (2.17 / TAU) * SLUG, LEAD = FULL - 0.05, LAP = (() => { const l = OUT.L + LEAD + TURN * 0.5; return l + (((FULL - (l + BACK.L - 0.05)) % SLUG) + SLUG) % SLUG; })();

// How a piece of pipe between the frame and the link gives when the wheel comes up: as a springy one does that is held at both ends. It bends, most where it
// lies furthest from the pin, and only a little of it goes into the gaps between its rings. a: its end on the frame, b: its end on the link
// -> s -> [up, ahead] in metres a metre of travel, and how far it turns there
const SLACK = 0.0002;
function limp(C, a, b) {
  const N = 60, h = Math.abs(b - a) / N, P = Array.from({ length: N + 1 }, (_, i) => C.at(mix(a, b, i / N))), k = 1 / (HIP[1] - AXLE[1]), M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], W = [1, ...HIP], w = (i) => (i % N ? 1 : 0.5) * h, G = (i) => { const p = P[Math.max(0, i - 1)], q = P[Math.min(N, i + 1)], l = D.len(D.sub(q, p)); return [0, (p[2] - q[2]) / l, (q[1] - p[1]) / l]; };
  P.forEach((p, i) => { const q = [1, p[1], p[2]], g = G(i); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) M[r][c] += (q[r] * q[c] + SLACK * g[r] * g[c]) * w(i); }); const det = (m) => D.dot(m[0], D.cross(m[1], m[2])), d = det(M), X = [0, 1, 2].map((c) => det(M.map((r, i) => r.map((v, j) => (j === c ? W[i] : v)))) / d);
  const T = [[0, 0, 0]], turn = (p) => X[0] + X[1] * p[1] + X[2] * p[2], give = (i) => { const g = G(i); return SLACK * (X[1] * g[1] + X[2] * g[2]); };
  for (let i = 1; i <= N; i++) { const [y, z, o] = T[i - 1], n = o + (turn(P[i - 1]) + turn(P[i])) / 2 * h, m = (o + n) / 2, e = (give(i - 1) + give(i)) / 2, dy = P[i][1] - P[i - 1][1], dz = P[i][2] - P[i - 1][2]; T.push([y + (e * dy - m * dz) * k, z + (e * dz + m * dy) * k, n]); }
  return (s) => { const f = clamp((s - a) / (b - a), 0, 1) * N, i = Math.min(N - 1, Math.floor(f)), t = f - i; return [mix(T[i][0], T[i + 1][0], t), mix(T[i][1], T[i + 1][1], t), mix(T[i][2], T[i + 1][2], t) * k]; };
}

// A windpipe along C from a to b: rings of cartilage in a dark skin. from: how far the fluid has come at the start of C; per: corners between
// two rings; glass: it is only what runs in it that you see, behind a thin wall
function gut(T, C, a, b, r, f, { from = LEAD, n = 10, per = 2, give = null, glass = false } = {}) {
  const lo = Math.min(a, b), hi = Math.max(a, b), low = graded(), st = glass ? (hi - lo) / 2 : low ? 0.034 : RING / per, S = [lo]; for (let k = Math.ceil((lo + from) / st + 0.2); k * st - from < hi - st * 0.2; k++) S.push(k * st - from); S.push(hi); if (low) n = 7;
  const o = T.p.length / 3; let u = null; for (const s of S) { const p = C.at(s), t = C.dir(s), x = s + from, up = glass ? 0 : low ? 0.7 : Math.pow(Math.abs(Math.sin(Math.PI * x / RING)), 0.7), R = r(s) + RIB * up, c = glass ? f.c : [0.66 + 0.40 * up, 0.58 + 0.48 * up, 0.56 + 0.50 * up].map((v, i) => f.c[i] * v); // the copies far off have only these colours to show the rings with
    u ||= Math.abs(t[0]) > 0.8 ? [0, 1, 0] : [1, 0, 0]; u = D.unit(D.add(u, t, -D.dot(u, t))); const w = D.cross(t, u), g = give?.(s);
    for (let j = 0; j <= n; j++) { const q = (j / n) * TAU, N = D.add([u[0] * Math.cos(q), u[1] * Math.cos(q), u[2] * Math.cos(q)], w, Math.sin(q)), e = D.add(p, N, R); T.v(...e, ...N, c, f, x, glass ? 11 : 10, g ? [0, g[0] - g[2] * (e[2] - p[2]), g[1] + g[2] * (e[1] - p[1]), SQUAT] : glass ? null : [0.0021 * sst(lo, lo + 0.03, s) * sst(hi, hi - 0.03, s), (x / SLUG) * TAU, 0, THROB]); } }
  for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j < n; j++) { const k = o + i * (n + 1) + j; T.i.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } return T;
}

// A lashing round two round things at once: p and q, how thick they are, along d
function bind(T, p, q, rp, rq, d, len, f, look) {
  const N = graded() ? 2 : Math.round(len / 0.0052) * 2, n = graded() ? 10 : 16, a = D.unit(D.add(D.sub(q, p), d, -D.dot(D.sub(q, p), d))), b = D.cross(d, a), o = T.p.length / 3, l = D.dot(D.sub(q, p), a);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= n; j++) { const t = (j / n) * TAU + 0.01, c = Math.cos(t), s = Math.sin(t), k = Math.abs(Math.sin((Math.PI / 2) * i)), far = l * c + rq > rp, m = far ? D.add(p, a, l) : p, h = (far ? rq : rp) + 0.0014 + 0.0016 * k, e = D.add([a[0] * c, a[1] * c, a[2] * c], b, s); T.v(...D.add(D.add(m, e, h), d, (i / N - 0.5) * len), ...e, look(k), f); }
  for (let i = 0; i < N; i++) for (let j = 0; j < n; j++) { const k = o + i * (n + 1) + j; T.i.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } return T;
}

// ivory(k, rub), stain(k, rub), wrap, lash: the finishes and the lashing of the rest of the machine; M.gilt: all of it is gold
export function tissueFlow({ M, ivory, stain, wrap, lash }) {
  const gold = !!M.gilt, body = ivory(0.8), PIPE = gold ? { ...body, y: 10 } : of(CLS.POLY, rgb(0x9a8a5e), 0.50), SAP = of(CLS.POLY, rgb(0x5e1a08), 0.16), VEIN = gold ? body : of(CLS.POLY, rgb(0x5a2013), 0.40, { x: 1 }), WET = gold ? mul(body.c, 0.35) : rgb(0x32110a), tie = (k) => mul(lash.c, 0.55 + 0.65 * k), wide = (s) => mix(0.0212, 0.0178, sst(0.30, 0.62, s)), slim = (s) => mix(0.0168, 0.0178, sst(0.10, 0.30, s));
  // two collars of bone with the thin wall between them
  const window = (T, C, a, b, r, from) => { gut(T, C, a, b, () => r, SAP, { from, n: 14, glass: true }); for (const [s, w] of [[a, -1], [b, 1]]) T.pipe([D.add(C.at(s), C.dir(s), -w * 0.010), D.add(C.at(s), C.dir(s), w * 0.016)], (t) => r + mix(0.0064, 0.0062, t) - 0.0060 * Math.pow(Math.abs(2 * t - 1), 6), ivory(0.72, 0.3), { seg: 5, n: 14 }); for (const q of [0.6, 2.7, 4.8]) { const m = C.at((a + b) / 2), d = C.dir((a + b) / 2), u = D.unit(D.cross(d, [0, 1, 0])), v = D.cross(d, u), k = D.add([u[0] * Math.cos(q), u[1] * Math.cos(q), u[2] * Math.cos(q)], v, Math.sin(q)), p = D.add(m, k, r + 0.0018), h = (b - a) / 2 - 0.004; T.pipe([D.add(p, d, -h), D.add(p, d, h)], 0.0017, ivory(0.5), { seg: 1, n: 5 }); } };
  const A1 = OUT.near(-0.135, 0.8), A2 = OUT.near(-0.215, 0.8), A3 = OUT.near(-0.430, 0.8), A4 = OUT.near(-0.745, 0.8), B4 = BACK.near(-0.742), B3 = BACK.near(-0.500), B2 = BACK.near(-0.485), B1 = BACK.near(-0.425), sag = limp(OUT, A3, A4), bow = limp(BACK, B3, B4);
  return {
    sag, bow, OUT, BACK, A: [A3, A4], B: [B3, B4],
    // ---- on the frame
    still(B) {
      wrap(B, OUT.at(0.018), OUT.dir(0.018), 0.020, 0.0250); gut(B, OUT, 0, A1, wide, PIPE); window(B, OUT, A1, A2, 0.0168, LEAD); gut(B, OUT, A2, A3, wide, PIPE); gut(B, OUT, A3, A4, wide, PIPE, { give: sag });
      for (const [p, q] of [[[-0.0640, 0.266, 0.2705], 0.280], [[-0.0670, 0.1510, 0.1720], 0.160], [[-0.0670, 0.1197, 0.0550], 0.055]]) { const s = OUT.near(q, 0.45), d = OUT.dir(s), c = OUT.at(s); bind(B, D.add(p, d, D.dot(D.sub(c, p), d)), c, 0.0168, wide(s) + RIB, d, 0.022, lash, tie); }
      gut(B, BACK, B4, B3, slim, PIPE, { from: LAP, give: bow }); gut(B, BACK, B3, B2, slim, PIPE, { from: LAP }); window(B, BACK, B2, B1, 0.0166, LAP); gut(B, BACK, B1, BACK.L, slim, PIPE, { from: LAP });
      { const s = BACK.near(-0.388), d = BACK.dir(s), c = BACK.at(s), p = [-0.0745, 0.5555, -0.388]; bind(B, D.add(p, d, D.dot(D.sub(c, p), d)), c, 0.0162, slim(s) + RIB, d, 0.022, lash, tie); } wrap(B, BACK.at(BACK.L - 0.024), BACK.dir(BACK.L - 0.024), 0.020, 0.0212);
      // where it is filled: a neck on the left of the head behind, with a cap on it
      { const a = [0.0340, 0.6220, -0.1390], d = D.unit([0.60, -0.10, -0.80]); B.lathe([[0.0165, -0.004], [0.0160, 0.020], [0.0172, 0.030], [0.0001, 0.030]], a, d, ivory(0.70, 0.2), 14); B.lathe([[0.0188, 0.026], [0.0196, 0.029], [0.0196, 0.041], [0.0180, 0.044], [0.0060, 0.045], [0.0055, 0.050], [0.0001, 0.051]], a, d, FIN.bronze, 14); wrap(B, D.add(a, d, 0.012), d, 0.014, 0.0166); }
      // ---- the valves: the crank rocks a lever in the shell, and it leans on one vein or on the other
      const [vy, vz] = VALVE, low = vy - 0.019, sw = 0.40; for (const s of [1, -1]) { const x = s * 0.0735;
        B.moving([sw, low, vz, ROCK], () => { B.pipe([[x, low, vz], [x, vy + 0.004, vz], [x, vy + 0.016, vz]], (t) => 0.0075 - 0.0015 * Math.sin(Math.PI * t), ivory(0.62, 0.3), { seg: 5, n: 8, flat: 0.8, ref: [0, 0, 1] }); B.lathe([[0.0001, 0.0062], [0.0085, 0.0062], [0.0110, 0.0042], [0.0110, -0.0062]], [x, vy + 0.016, vz], [s, 0, 0], FIN.steel, 14); });
        B.lathe([[0.0001, 0.0100], [0.0060, 0.0100], [0.0072, 0.0085], [0.0072, 0.0050], [0.0110, 0.0045], [0.0110, -0.0080]], [x, low, vz], [s, 0, 0], FIN.steel, 6);
        for (const w of [1, -1]) B.pipe([[x, vy - 0.045, vz + w * 0.029], [x, vy, vz + w * 0.0315], [x, vy + 0.045, vz + w * 0.029]], 0.0112, VEIN, { seg: 8, n: 9, look: (t) => mul(VEIN.c, 0.8 + 0.5 * Math.sin(Math.PI * t)), move: (t) => [0, 0, 0.0042 * Math.exp(-(((t - 0.66) / 0.20) ** 2)), SWAY] }); }
      // one vein goes down into the pipe out, the other comes out of the shell at the back and goes up to the pipe home
      const s1 = OUT.near(-0.318, 0.8), p1 = OUT.at(s1); B.pipe([[-0.066, 0.212, -0.322], [-0.078, 0.193, -0.321], [p1[0] + 0.004, p1[1] + 0.010, p1[2]]], 0.0098, VEIN, { seg: 6, n: 9 }); wrap(B, [-0.0835, 0.1885, -0.3205], D.unit([-0.6, -0.55, 0]), 0.012, 0.0100);
      const s2 = BACK.near(-0.4120), p2 = BACK.at(s2); B.pipe([[-0.0670, 0.2915, -0.392], [-0.0680, 0.2950, -0.424], [-0.0745, 0.3260, -0.4500], [-0.0800, 0.3750, -0.4520], [-0.0920, 0.4400, -0.4400], [-0.1080, 0.4860, -0.4260], [p2[0] + 0.003, p2[1] - 0.008, p2[2]]], 0.0072, VEIN, { seg: 22, n: 8 }); B.lathe([[0.0165, -0.018], [0.0175, -0.004], [0.0150, 0.003], [0.0080, 0.002]], [-0.0670, 0.2915, -0.404], [0, 0.12, -1], FIN.rubber, 14); wrap(B, D.lerp(p2, [-0.1080, 0.4860, -0.4260], 0.62), D.unit(D.sub(p2, [-0.1080, 0.4860, -0.4260])), 0.010, 0.0074);
    },
    // ---- on the link of the back wheel: the snail, and the ends of both pipes
    arm(Q) {
      gut(Q, OUT, A4, OUT.L - 0.006, wide, PIPE); wrap(Q, OUT.at(A4), OUT.dir(A4), 0.020, wide(A4) + RIB - 0.0005, { n: 10 }); wrap(Q, OUT.at(OUT.L - 0.012), OUT.dir(OUT.L - 0.012), 0.022, 0.0222, { n: 10 });
      const P = (t) => mix(IN - 0.004, 0.965, t); Q.pipe((t) => on(RIM(P(t)), P(t), XC), (t) => rho(P(t)) * (1 + 0.030 * Math.pow(Math.abs(Math.sin(t * 40)), 3)), ivory(0.8, 0.3), { seg: 46, n: 12, ref: [1, 0, 0], cap: true, look: (t) => stain(0.90 - 0.55 * sst(0.06, 0, t) - 0.40 * sst(0.86, 1, t) - 0.12 * Math.pow(Math.abs(Math.cos(t * 40)), 8), 0.35) });
      // a long window in it, with a rim and four ribs across: there the fluid goes round. b: how far round the pipe, from straight outwards to away from the axle
      const E = [0.045, 0.600], side = (p, b, h) => { const k = rho(p) + h, [, y, z] = on(RIM(p) + k * Math.sin(b), p, 0); return [XC - k * Math.cos(b), y, z]; }, mid = 0.10, half = (p) => 0.62 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs((p - 0.3225) / 0.2775), 5)), 0.5);
      { const n = graded() ? 12 : 26, o = Q.p.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= 4; j++) { const p = mix(...E, i / n), b = mid + half(p) * (j / 2 - 1), N = D.unit([-Math.cos(b), ...on(Math.sin(b), p, 0).slice(1).map((v, q) => v - AXLE[q])]); Q.v(...side(p, b, 0.0009), ...N, SAP.c, SAP, OUT.L + LEAD + (p - IN) * TURN, 11); }
        for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const k = o + i * 5 + j; Q.i.push(k, k + 5, k + 1, k + 1, k + 5, k + 6); }
        Q.pipe((t) => { const q = t * TAU, p = mix(...E, 0.5 - 0.5 * Math.cos(q)); return side(p, mid + Math.sign(Math.sin(q)) * half(p) * Math.min(1, Math.abs(Math.sin(q)) * 9), 0.0008); }, 0.0021, ivory(0.55, 0.4), { seg: 44, n: 5, ref: [1, 0, 0] });
        for (const p of [0.13, 0.235, 0.345, 0.46]) Q.pipe([side(p, mid - half(p), 0.0008), side(p, mid - 0.2, 0.0012), side(p, mid + 0.2, 0.0012), side(p, mid + half(p), 0.0008)], 0.0021, ivory(0.60, 0.4), { seg: 4, n: 5 }); }
      const c = [0, ...AXLE], X = [-1, 0, 0], hole = 0.0595; Q.lathe([[hole + 0.0015, 0.1035], [hole, 0.1290], [hole + 0.0008, 0.1330], [hole + 0.0040, 0.1342], [hole + 0.0085, 0.1325], [hole + 0.0110, 0.1275], [hole + 0.0110, 0.1200]], c, X, ivory(0.62, 0.3), 44, (d) => D.lerp(WET, stain(0.62, 0.3), sst(0.142, 0.146, d))); // the rim round the blades
      Q.lathe([[0.0300, 0.0940], [0.0320, 0.0990], [0.0680, 0.1000], [0.0700, 0.1050]], c, X, ivory(0.40), 30); // it stands on the eye of the link
      // what is behind the blades: the fluid, on its way in to the middle
      { const n = graded() ? 20 : 36, o = Q.p.length / 3; [0.0620, 0.0400, 0.0150].forEach((r) => { for (let j = 0; j <= n; j++) Q.v(...on(r, j / n, -0.1025), -1, 0, 0, SAP.c, SAP, OUT.L + LEAD + (0.064 - r) * 3 + (j / n) * SLUG, 11); }); for (let i = 0; i < 2; i++) for (let j = 0; j < n; j++) { const k = o + i * (n + 1) + j; Q.i.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } }
      // three ribs from the rim to the collar in the middle, and the pipe that leaves there
      for (let i = 0; i < 3; i++) { const p = i / 3 + 0.16; Q.pipe([on(0.0225, p, -0.1340), on(0.043, p + 0.012, -0.1350), on(0.0630, p + 0.030, -0.1320)], (t) => 0.0028 + 0.0016 * Math.pow(Math.abs(2 * t - 1), 3), ivory(0.50, 0.3), { seg: 5, n: 6, look: (t) => stain(0.55 - 0.25 * Math.pow(Math.abs(2 * t - 1), 3), 0.2) }); }
      Q.lathe([[0.0165, 0.1270], [0.0235, 0.1275], [0.0250, 0.1310], [0.0240, 0.1390], [0.0205, 0.1430]], c, X, ivory(0.66, 0.3), 20, null); gut(Q, BACK, 0.012, B4, slim, PIPE, { from: LAP }); wrap(Q, BACK.at(0.022), BACK.dir(0.022), 0.012, 0.0200, { n: 10 }); wrap(Q, BACK.at(B4), BACK.dir(B4), 0.020, slim(B4) + RIB - 0.0005, { n: 10 });
    },
    // ---- on the hub: the blades. Wheel space, so they turn with the wheel
    wheel(T) {
      T.moving(WHEEL, () => { T.lathe([[0.0165, 0.0440], [0.0165, 0.1030], [0.0225, 0.1040], [0.0215, 0.1150], [0.0165, 0.1270], [0.0001, 0.1290]], [0, 0, 0], [-1, 0, 0], ivory(0.45), 18);
        const N = 12, K = graded() ? 2 : 4; for (let i = 0; i < N; i++) { const o = T.p.length / 3, f = ivory(0.86, 0.5); for (let k = 0; k <= K; k++) { const t = k / K, r = mix(0.0195, 0.0585, t), a = (i / N) * TAU - 0.80 * Math.pow(t, 1.4), da = -0.80 * 1.4 * Math.pow(t, 0.4) * r / 0.039, l = Math.hypot(1, da), c = Math.cos(a), s = Math.sin(a), n = [-(s + c * da) / l, (c - s * da) / l], h = mix(0.0022, 0.0009, t), col = stain(0.35 + 0.60 * sst(0, 0.45, t), 0.5);
            for (const [w, x, nx] of [[1, 0.1035, 0], [1, 0.1262, 0], [1, 0.1275, 1], [-1, 0.1275, 1], [-1, 0.1262, 0], [-1, 0.1035, 0]]) T.v(-x, c * r + n[0] * w * h * (nx ? 0.6 : 1), s * r + n[1] * w * h * (nx ? 0.6 : 1), nx ? -1 : 0, nx ? 0 : n[0] * w, nx ? 0 : n[1] * w, nx ? col : D.lerp(col, WET, x < 0.11 ? 0.92 : 0.45), f); }
          for (let k = 0; k < K; k++) for (let j = 0; j < 5; j++) { const q = o + k * 6 + j; T.i.push(q, q + 6, q + 1, q + 1, q + 6, q + 7); } const e = o + K * 6; T.i.push(e, e + 5, e + 4, e, e + 4, e + 1, e + 1, e + 4, e + 3, e + 1, e + 3, e + 2); } });
    },
  };
}
