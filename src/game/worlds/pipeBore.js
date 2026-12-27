import * as P from './pipeKit.js';
import { shafts } from './ditchLib.js';
const { S, COL, hex, R, pick, tint, mix, ss, clamp, HUES, RST, STL, CON, YEL, GRT, Q, D2, RAD, UP, SKIN, arc, noise } = P;

// ---------------------------------------------------------------------------
// The first bore: cast iron rings of six metres, 26 m across, daylight through
// the inspection hatches, and on the walls the levels of what ran here.
// ---------------------------------------------------------------------------
const A0 = 50, A1 = 310, N = 32, DA = (A1 - A0) / N; // the part of the ring you see over the road
export const EDGE = 10.42; // the gutter's outer kerb: the wheels go no further than this
// what each product left on the wall, by height over the road
const levels = [[0.0, tint(HUES.oil, 1.7)], [0.9, tint(HUES.oil, 1.5)], [1.35, HUES.amber], [2.2, tint(HUES.amber, 0.8)], [2.5, HUES.iron], [3.6, HUES.iron], [3.9, HUES.milk], [4.5, tint(HUES.milk, 0.75)], [4.8, HUES.cast], [9, HUES.cast], [15, tint(HUES.cast, 0.72)], [19, tint(HUES.cast, 0.6)]];
export const wallCol = (a, u, k = 1) => { const y = UP - Math.cos(a * D2) * RAD + (noise(u * 0.02 + 3, a > 180 ? 5 : 1) - 0.5) * 0.9, i = clamp(levels.findIndex((q) => q[0] > y), 1, levels.length - 1), c = y > 19 ? levels[levels.length - 1][1] : mix(levels[i - 1][1], levels[i][1], clamp((y - levels[i - 1][0]) / (levels[i][0] - levels[i - 1][0]))); return tint(c, k * (0.72 + 0.5 * noise(u * 0.07, a * 0.09))); };
// plates from the road to the wall, a gutter, and a kerb whose paint is worn: the edge of what you can ride on
export function gutter(l, u0, u1, sides = [1, -1], { edge = EDGE, col = HUES.concI } = {}) {
  for (const q of sides) {
    const e = edge, L = [[e + 0.42, -0.4], [e + 0.42, 0.34], [e, 0.34], [e - 0.05, -0.16], [e - 0.75, -0.16], [e - 0.8, 0.0], [6.7, 0.0]], pt = q > 0 ? L : L.map(([x, y]) => [-x, y]).reverse();
    P.moulding(l, u0, u1, () => pt, { step: 3, col: (j) => tint(col, 0.75 + 0.35 * noise(j * 0.7, q)), surf: S.conc });
    P.moulding(l, u0, u1, () => (q > 0 ? [[e - 0.02, 0.35], [e - 0.06, 0.05]] : [[-e + 0.06, 0.05], [-e + 0.02, 0.35]]), { step: 1.5, col: (j) => (j % 2 ? HUES.warn : hex(0x1d1a16)), surf: [0.6, 0, 0.35, 0] });
  }
}
// the bore ends in a wall with a hole in it: front face, reveal, and a steel collar bolted on. Drawn at u, seen from dir
function headwall(z, l, u, dir, { w = 23, top = 22, foot = -3 } = {}) {
  const K = l.K, n = 40, a0 = -130 + 180, r0 = RAD + 0.05; void a0; void K;
  P.along(l, u, u + 0.01, { step: 0.01, n: 1, prof: () => [[0, 0], [0, 0]], skip: () => true });
  const m = l.m(u); K.stretch(l.S(u)); K.at(m.x, m.y, m.z, Math.atan2(m.fx, m.fz) + (dir > 0 ? 0 : Math.PI), () => { // z looks out of the pipe
    P.sheet(K, n, 3, (i, j) => { const a = (-127 + 254 * i / n + 180) * D2, s = -Math.sin(a), c = -Math.cos(a), k = j / 3, k2 = Math.min(w / Math.max(1e-3, Math.abs(s)), (c > 0 ? top - UP : UP - foot) / Math.max(1e-3, Math.abs(c))), q = P.lerp(r0, k2, k); return [s * q, Math.max(foot, UP + c * q), 1.2]; }, { mat: 'cast', col: (i, j) => tint(COL.concL, 0.62 + 0.12 * j + 0.2 * noise(i * 0.8, j)), uv: (i, j) => [i * 0.4, j], hard: true });
    for (const [r1, r2, z0, z1, c] of [[r0, r0 + 1.35, 1.2, 1.75, HUES.red], [r0 - 0.02, r0, -1, 1.75, HUES.cast]]) P.sheet(K, n, 3, (i, j) => { const a = (-124 + 248 * i / n + 180) * D2, [r, zz] = [[r1, z0 - 0.4], [r1, z1], [r2, z1], [r2, z0]][j]; return [-Math.sin(a) * r, UP - Math.cos(a) * r, zz]; }, { mat: 'cast', col: c, surf: [0.7, 0.1, 0.75, 0], uv: () => [0, 0], hard: true });
    for (let i = 0; i < 36; i++) { const a = (-122 + 244 * i / 35 + 180) * D2, r = r0 + 0.72; K.at(-Math.sin(a) * r, UP - Math.cos(a) * r, 1.75, 0, () => { K.lathe('kit', [[0.42, 0], [0.42, 0.34]], 6, { rx: Q, ...RST }); K.cyl('kit', 0.2, 0.2, 0.62, 8, { rx: Q, ...STL }); }); }
  });
}

export const BORE = {
  pdBore(z, Y) {
    const { l, U } = Y, K = l.K, r = l.r, u0 = U.b1, u1 = U.gap, LT = new P.Light({ base: 0.042 }), n6 = Math.round((u1 - u0) / 6), du = (u1 - u0) / n6;
    const W = (u, a, rad = RAD) => { const [x, y] = arc(a, rad); return l.at(u, x, y); }, m0 = l.m(u0), m1 = l.m(u1);
    // ---- where the light comes in
    LT.day(l.at(u0, 0, UP), [m0.fx, 0, m0.fz], 480, 1.5, 190).day(l.at(u1, 0, UP), [-m1.fx, 0, -m1.fz], 480, 1.7, 210); P.mouth(z, l.at(u0, 0, 5), 60); P.mouth(z, l.at(u1, 0, 5), 60);
    const holes = []; for (let k = 7, i = 0; k < n6 - 6; k += [11, 13, 10, 14][i++ % 4]) holes.push({ k, i0: i % 2 ? 8 : 22 }); // two cells of the ring wide, half a ring long, on one shoulder or the other
    for (const h of holes) { h.u = u0 + (h.k + 0.25) * du; h.a = A0 + (h.i0 + 1) * DA; h.p = W(h.u, h.a); h.c = W(h.u, h.a, 0); LT.day(h.p, h.c.map((v, i) => (v - h.p[i]) / RAD), 11, 30, 100); }
    const hole = (i, j) => { if (j & 1) return false; const k = j >> 1; for (const h of holes) if (h.k === k && (i === h.i0 || i === h.i0 + 1)) return true; return false; };
    const lamps = []; for (let u = u0 + 15, i = 0; u < u1 - 10; u += 18, i++) for (const sd of [1, -1]) { const on = P.noise(i * 7.3 + sd * 40, 2) > 0.8 ? 0 : 1; lamps.push([u, sd * 79, on]); if (on) LT.lamp(W(u, sd * 79, RAD - 1.1), 9); } // two rows of them: they draw the bend ahead
    const gauges = [[0.09, 1], [0.31, -1], [0.55, 1], [0.8, -1]].map(([f, q]) => [u0 + Math.round(f * n6 + 0.5) * du - 3, q * 70]); for (const [u, a] of gauges) LT.lamp(W(u, a, RAD - 2.2), 7, 16);
    P.indoors(z, LT, () => {
      // ---- the rings
      P.along(l, u0, u1, { step: du / 2, n: N, prof: () => Array.from({ length: N + 1 }, (_, i) => arc(A0 + i * DA)), col: (i, u) => wallCol(A0 + i * DA, u), surf: [0.8, 0, 0.32, 0], uv: (i, u) => [(A0 + i * DA) * D2 * RAD / 12, (u - u0) / du / 2], flip: true, skip: hole });
      for (let k = 1; k < n6; k++) { const u = u0 + k * du, big = k % 10 === 0; P.flange(l, u, { a0: 57, a1: 303, r1: RAD - (big ? 0.55 : 0.34), w: big ? 0.42 : 0.2, col: (i) => tint(wallCol(A0 + i * DA, u), big ? 0.85 : 1.05), surf: [0.75, 0, big ? 0.7 : 0.4, 0] });
        const li = []; for (let a = 56; a < 92; a += 6) li.push(a, 360 - a); P.boltsOn(l, u, li, RAD - 0.17, { s: big ? 0.17 : 0.13, w: big ? 0.42 : 0.2 }); }
      gutter(l, u0 - 0.5, u1);
      for (const q of [1, -1]) P.along(l, u0, u1, { step: 6, n: 1, prof: () => (q > 0 ? [[11.7, 0.3], [EDGE + 0.4, 0.3]] : [[-EDGE - 0.4, 0.3], [-11.7, 0.3]]), col: tint(HUES.concI, 0.6), uv: (i, u) => [i * 0.1, u / 12] });
      // ---- hatches: a cast frame, a throat through the shell, the lid thrown back on its hinge
      for (const h of holes) {
        P.onWall(l, h.u, h.a, RAD, () => { const w = du / 2, b = 2 * DA * D2 * RAD, o = { col: tint(HUES.cast, 0.8), surf: S.rust };
          for (const q of [1, -1]) { K.box('kit', 0.4, b + 0.8, 1.5, { x: q * (w / 2 + 0.18), y: -b / 2 - 0.4, z: -0.55, ...o }); K.box('kit', w, 0.4, 1.5, { y: q > 0 ? b / 2 : -b / 2 - 0.4, z: -0.55, ...o }); for (let i = 0; i < 6; i++) K.box('kit', 0.16, 0.16, 0.1, { x: q * (w / 2 + 0.18), y: -b / 2 + (i + 0.4) * b / 6, z: 0.24, ...RST }); }
          for (let i = 1; i < 4; i++) K.beam([-w / 2 + i * w / 4, -b / 2, -0.7], [-w / 2 + i * w / 4, b / 2, -0.7], 0.09, RST); });
        // a ladder up to every other one
        if (h.k % 2) { const q = h.a > 180 ? -1 : 1; let p = null; for (let a = 57; a < (q > 0 ? h.a : 360 - h.a) - 6; a += 4) { const c = W(h.u + 2.4, q * a, RAD - 0.5), d = W(h.u + 2.95, q * a, RAD - 0.5); K.stretch(l.S(h.u)); if (p) { K.beam(p[0], c, 0.06, YEL); K.beam(p[1], d, 0.06, YEL); for (const f of [0, 0.5]) K.beam(p[0].map((v, i) => v + (c[i] - v) * f), p[1].map((v, i) => v + (d[i] - v) * f), 0.04, YEL); } p = [c, d]; } }
      }
      // ---- what runs along the wall: a cable tray, a small line with its valves, lamps
      const lat = (a, rr) => arc(a, rr)[0], up = (a, rr) => arc(a, rr)[1];
      P.run(l, u0, u1, lat(84, RAD - 0.62), up(84, RAD - 0.62), 0.55, { t2: 0.12, step: 6, ...GRT }); for (const [d, c] of [[0.16, COL.black], [-0.02, hex(0x5a2018)], [-0.18, COL.black]]) P.run(l, u0, u1, lat(84, RAD - 0.62) + d, up(84, RAD - 0.62) + 0.12, 0.11, { step: 6, round: 5, col: c, surf: S.rubber });
      P.run(l, u0, u1, lat(-88, RAD - 0.75), up(-88, RAD - 0.75), 0.42, { step: 6, round: 8, col: HUES.blue, surf: S.paint }); P.run(l, u0, u1, lat(-94, RAD - 0.65), up(-94, RAD - 0.65), 0.2, { step: 6, round: 6, ...RST });
      for (let k = 1; k < n6; k += 1) for (const a of [84, -91]) { const A = W(u0 + k * du, a, RAD - 0.2), B = W(u0 + k * du, a, RAD - 0.95); K.stretch(l.S(u0 + k * du)); K.beam(A, B, 0.12, RST); }
      lamps.forEach(([u, a, on]) => P.onWall(l, u, a, RAD - 0.42, () => P.bulkhead(K, on * 0.8)));
      for (let k = 14, i = 0; k < n6; k += 23, i++) P.onWall(l, u0 + (k + 0.5) * du, -88, RAD - 0.75, () => P.gate(K, 0.3, { wh: HUES.red }));
      // ---- writing on the wall, dials, patches, a sleeve or two
      for (let k = 3, i = 1; k < n6 - 1; k += 8, i++) { for (const a of [i % 2 ? 73 : -73, i % 2 ? -73 : 73]) P.onWall(l, u0 + (k + 0.5) * du, a, RAD - 0.06, () => P.sten(z, a * (i % 2 ? 1 : -1) > 0 ? `RING ${String(k * 6).padStart(3, '0')}` : ['MAIN 1', 'FLOW >', '26 M', 'MAIN 1'][i % 4], 0.95, { y: -0.2, col: HUES.milk, inn: true })); }
      gauges.forEach(([u, a], i) => P.onWall(l, u, a, RAD - 0.2, () => { K.box('kit', 2.6, 3.0, 0.3, { y: -1.6, col: tint(HUES.blue, 0.8), surf: S.paint, ao: 1 }); P.gauge(z, 0.95, [4, 10, 16, 6][i], [0.02, 0.6, 0.97, 0.3][i], { y: 0.2, z: 0.62, inn: true }); for (const q of [-0.8, 0.8]) P.gauge(z, 0.3, 40, 0.1 + 0.3 * i * 0.5, { x: q, y: -1.0, z: 0.42, inn: true }); }));
      for (let i = 0; i < 46; i++) { const u = R(r, u0 + 10, u1 - 10), a = pick(r, [1, -1]) * R(r, 62, 128); P.onWall(l, u, a, RAD - 0.03, () => { const w = R(r, 0.9, 2.2), h = R(r, 0.7, 1.6), c = pick(r, [COL.rust, HUES.cast, HUES.blue, HUES.coat]); K.box('kit', w, h, 0.09, { y: -h / 2, col: c, surf: S.rust, ao: 1 }); for (const x of [-1, 1]) for (const y of [-1, 1]) K.box('kit', 0.09, 0.09, 0.05, { x: x * (w / 2 - 0.1), y: y * (h / 2 - 0.1) - 0.045, z: 0.05, ...STL, ao: 1 }); }); }
      for (const f of [0.22, 0.47, 0.71]) { const u = u0 + Math.round(f * n6 + 0.5) * du - du / 2; P.flange(l, u, { a0: 57, a1: 303, r1: RAD - 0.12, w: 1.5, col: (i) => tint(COL.rust, 0.8 + 0.4 * noise(i, f)), surf: [0.8, 0, 0.8, 0] }); for (const a of [70, 116, 180, 244, 290]) P.onWall(l, u, a, RAD - 0.12, () => { for (const x of [-0.5, 0.5]) K.box('kit', 0.36, 1.1, 0.4, { x, y: -0.55, z: 0.1, ...STL }); for (const y of [-0.32, 0.32]) K.beam([-0.8, y, 0.2], [0.8, y, 0.2], 0.12, STL); }); } // a repair clamp: two halves drawn together
      // what is left of the last batch, blown along the gutters
      for (let i = 0; i < 120; i++) { const u = R(r, u0, u1), q = pick(r, [1, -1]); l.put(u, q * R(r, 9.75, 10.35), () => K.rock(R(r, 0.05, 0.2), r, { y: -0.1, col: tint(HUES.milk, R(r, 0.6, 1)), flat: 0.5 })); }
    });
    // ---- the lids outside, and the light that falls through
    const beams = []; for (const h of holes) {
      P.onWall(l, h.u, h.a, RAD + SKIN, () => K.box('kit', 3.4, 0.3, 4.2, { y: 2.3, z: -4.3, rx: 0.12, ...RST }));
      const d = h.c.map((v, i) => (v - h.p[i]) / RAD), g = [d[0] * 0.75, d[1] * 0.75 - 0.35, d[2] * 0.75], n = Math.hypot(...g), v = g.map((q) => q / n), len = (h.p[1] - l.at(h.u, 0, 0)[1]) / -v[1], m = l.m(h.u), f = [m.fx, 0, m.fz], s = [v[1] * f[2] - v[2] * f[1], v[2] * f[0] - v[0] * f[2], v[0] * f[1] - v[1] * f[0]];
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + 0.3, e = f.map((q, k) => q * Math.cos(a) + s[k] * Math.sin(a)), q = (k, t) => h.p.map((o, c) => o + v[c] * len * t + e[c] * k); beams.push([q(-1.5, 0), q(1.5, 0), q(2.7, 1), q(-2.7, 1)]); }
    }
    const sh = shafts(z, beams, { k: 0.075, col: 0xe6ecdf }); sh.frustumCulled = false;
    // ---- its back, seen from the farm and from the valley: plates, rings, and the hatches standing open
    P.along(l, u0, u1, { step: 12, n: 14, prof: () => Array.from({ length: 15 }, (_, i) => arc(82 + i * 14, RAD + SKIN)), mat: 'shell', col: (i, u) => tint(HUES.coat, 0.6 + 0.35 * Math.sin(i / 14 * Math.PI) + 0.1 * noise(u * 0.1, i)), uv: (i, u) => [i * 14 * D2 * RAD / 24, u / 24], skip: (i, j, u) => holes.some((h) => h.u > u - 1 && h.u < u + 13 && Math.abs(82 + (i + 0.5) * 14 - h.a) < 16) });
    for (let k = 0; k <= n6; k += 3) P.flange(l, u0 + k * du, { a0: 82, a1: 278, n: 14, r0: RAD + SKIN, r1: RAD + SKIN + 0.4, w: 0.3, mat: 'shell', col: tint(HUES.coat, 0.5) });
    headwall(z, l, u0, -1);
    l.put(u0, 0, () => { K.at(0, 21.2, -1.3, Math.PI, () => { P.sten(z, 'MAIN 1', 3.4, { x: -10.4, y: -2.3, col: HUES.oil }); P.sten(z, 'TO BITOMER', 1.7, { x: 11.5, y: -1.2, col: HUES.oil }); P.sten(z, 'BORE 26 M   CLEAR 11 M', 0.95, { x: 11.5, y: -2.5, col: HUES.oil }); }); });
    void CON;
    Y.shade.push([u0 - 6, u1 + 6, LT, 0, 40]);
  },
};
