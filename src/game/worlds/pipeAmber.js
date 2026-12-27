import * as P from './pipeKit.js';
import { gutter, EDGE } from './pipeBore.js';
import { rail, ramp, trestle } from './pipeWays.js';
const { S, COL, hex, R, pick, tint, mix, ss, clamp, HUES, RST, STL, CON, YEL, GRT, Q, D2, RAD, UP, SKIN, arc, noise } = P;

// ---------------------------------------------------------------------------
// The test section. They wanted to see what ran through it, so they cast seven
// hundred metres of it clear. It went the colour of tea, then of honey; people
// found that a wall that lets light in and keeps rain out is half a house.
// ---------------------------------------------------------------------------
const OUT = RAD + 0.16;
const latOf = (y, r = OUT) => Math.sqrt(Math.max(0, r * r - (y - UP) ** 2)); // how far out the skin is, y over the road

// one room hung on the outside of the wall: q its side, y its floor; its window is cut through the skin
function room(z, l, u, q, y, w, h, d, r, { lit = 1, win = true } = {}) {
  const K = l.K, x = Math.min(latOf(y), latOf(y + h)) + 0.1, far = Math.max(latOf(y), latOf(y + h)), wall = pick(r, ['corr', 'planks', 'corr', 'brick']), c = wall === 'brick' ? [0.8, 0.7, 0.6] : pick(r, [[0.75, 0.68, 0.55], [0.45, 0.55, 0.56], [0.62, 0.42, 0.32], [0.7, 0.66, 0.6]]);
  l.put(u, q * (far + d / 2 - 0.4), () => {
    K.box(wall, d, h, w, { y, col: c, surf: S.rust }); K.box('kit', d + 0.7, 0.18, w + 0.7, { y: y - 0.2, ...RST }); K.box('corr', d + 0.9, 0.14, w + 0.9, { y: y + h + 0.05, rz: -q * 0.07, col: tint(c, 0.7), surf: S.rust });
    for (const zz of [-w / 2 + 0.2, w / 2 - 0.2]) { K.beam([q * d / 2, y - 0.1, zz], [-q * (d / 2 - 0.2), y - d * 0.8, zz], 0.2, RST); K.box('kit', 0.16, h, 0.16, { x: q * (d / 2 + 0.02), y, z: zz, ...RST }); }
    for (let i = 0; i < Math.floor(w / 2.4); i++) { const zz = -w / 2 + (i + 0.5) * w / Math.floor(w / 2.4), on = r() < 0.65; K.box('kit', 0.08, 0.95, 1.1, { x: q * (d / 2 + 0.03), y: y + h * 0.42, z: zz, col: on ? hex(0xffc074) : hex(0x23221f), surf: on ? [0.4, 0, 0, 2.6] : S.glass, ao: 1 }); K.box('kit', 0.14, 0.1, 1.4, { x: q * (d / 2 + 0.05), y: y + h * 0.42 - 0.12, z: zz, ...RST }); }
    if (r() < 0.5) { K.cyl('kit', 0.13, 0.13, 2.4, 8, { x: q * d * 0.2, y: y + h, z: w * 0.3, ...RST }); K.lathe('kit', [[0.3, 0], [0.05, 0.25]], 8, { x: q * d * 0.2, y: y + h + 2.4, z: w * 0.3, ...RST }); }
  });
  if (!win) return; const wy = y + h * 0.52, a = Math.atan2(latOf(wy), UP - wy) / D2; // the window, from inside the pipe: a frame let into the skin, somebody's lamp, somebody's things on the sill
  P.onWall(l, u, q > 0 ? a : 360 - a, RAD - 0.06, () => { const W = Math.min(w - 1.2, 3.6), H = 1.5, o = { col: pick(r, [HUES.blue, HUES.warn, HUES.red, HUES.milk]), surf: S.paint }; K.box('kit', W, H, 0.05, { y: -H / 2, z: -0.05, col: lit ? tint(hex(0xffb35c), 0.8) : hex(0x2a2620), surf: lit ? [0.4, 0, 0, 2.6 + r()] : S.glass, ao: 1 });
    for (const s of [1, -1]) { K.box('kit', 0.18, H + 0.36, 0.26, { x: s * (W / 2 + 0.05), y: -H / 2 - 0.18, z: 0.02, ...o }); K.box('kit', W + 0.4, 0.18, 0.26, { y: s > 0 ? H / 2 : -H / 2 - 0.18, z: 0.02, ...o }); } for (let i = 1; i < Math.round(W / 0.9); i++) K.box('kit', 0.08, H, 0.12, { x: -W / 2 + i * W / Math.round(W / 0.9), y: -H / 2, z: 0.02, ...o }); K.box('kit', W + 0.6, 0.1, 0.5, { y: -H / 2 - 0.24, z: 0.2, ...RST });
    for (let i = 0; i < 4; i++) { const xx = R(r, -W / 2, W / 2), k = R(r, 0.12, 0.32); K.lathe('kit', [[k * 0.35, 0], [k * 0.5, k], [k * 0.4, k * 1.05]], 8, { x: xx, y: -H / 2 - 0.14, z: 0.28, col: pick(r, [COL.rust, HUES.milk, HUES.blue]), surf: S.rust }); } if (lit && r() < 0.6) { const xx = R(r, -W / 3, W / 3); K.lathe('kit', [[0.24, 0], [0.26, 0.42], [0.1, 0.5], [0.13, 0.72], [0.02, 0.8]], 10, { x: xx, y: -H / 2, z: 0.0, col: hex(0x14110d), surf: S.rubber }); } }); // whoever lives there, watching
}

export const AMBER = {
  pdAmber(z, Y) {
    const { l, U, pd } = Y, K = l.K, r = l.r, u0 = U.am, u1 = U.amE, n = Math.round((u1 - u0) / 12), du = (u1 - u0) / n, g0 = pd.plain; void r;
    // ---- the skin: clear along the crown where the sun has the least to go through, dark where it stood full
    const N = 44, sk = (i, u) => { const a = i / N * 360, y = UP - Math.cos(a * D2) * RAD, low = ss(4.5, 0.2, y + 1.2 * noise(u * 0.06, i)); return tint(mix([1, 0.94, 0.84], [0.42, 0.24, 0.12], low * 0.85), 0.9 + 0.2 * noise(u * 0.11, i * 0.8)); };
    P.along(l, u0, u1, { step: 9, n: N, prof: () => Array.from({ length: N + 1 }, (_, i) => arc(i / N * 360, OUT)), mat: 'amber', col: sk, surf: [-0.12, 0, 0, 0.05], uv: (i, u) => [i / N * 82, u] });
    for (let k = 1; k < n; k++) for (const w of [0.55]) P.along(l, u0 + k * du - w, u0 + k * du + w, { step: w, n: N, prof: () => Array.from({ length: N + 1 }, (_, i) => arc(i / N * 360, RAD - 0.12)), mat: 'amber', col: [0.7, 0.5, 0.32], surf: [0.25, 0.22, 0, 0.02], uv: (i, u) => [i / N * 82, u] }); // where one casting is welded to the next, twice as thick
    // ---- what holds it: steel hoops with tie rods between them, every other one on legs. Their shadows are on the wall
    const st = { col: hex(0x4d443a), surf: S.rust }; for (let k = 0; k <= n; k++) { const u = u0 + k * du, end = k === 0 || k === n; if (end) continue; P.flange(l, u, { a0: 0, a1: 360, n: 40, r0: OUT + 0.02, r1: OUT + 0.62, w: 0.1, mat: 'cast', col: st.col, surf: S.rust }); P.flange(l, u, { a0: 0, a1: 360, n: 40, r0: OUT + 0.6, r1: OUT + 0.74, w: 0.3, mat: 'cast', col: tint(st.col, 1.2), surf: S.rust });
      if (k % 2 === 0) { const g = l.ground(u, 0) - l.m(u).y; l.put(u, 0, () => { for (const q of [1, -1]) { K.box('kit', 1.3, 9.6 - 0, 1.1, { x: q * (OUT + 0.6), y: g - 0.5, ...st, taper: 0.8 }); K.beam([q * (OUT + 1.0), g + 0.4, 0], [q * 6, g + 1.4, 0], 0.5, st); K.box('kit', 3.4, 1.6, 3, { x: q * (OUT + 0.6), y: g - 0.7, ...CON }); K.beam([q * (OUT + 0.6), g + 0.6, 0.4], [q * (OUT + 0.6), g + 6, 0.4], 0.12, YEL); } }); l.claim(u, 0, 15); } }
    for (const a of [62, 96, 128, 158, 202, 232, 264, 298]) { const [x, y] = arc(a, OUT + 0.42); P.run(l, u0, u1, x, y, 0.13, { step: 6, round: 5, ...st }); }
    // ---- the floor in it: plates, gutter, kerb, and where the kerb comes in for the bridges on either side
    const e0 = u0 + 25, e1 = u1 - 25, lim = z.t.pdLim; gutter(l, e0, e1);
    for (const [a, b] of [[u0 - 1, e0], [e1, u1 + 1]]) for (const q of [1, -1]) { const f = (u) => (lim(u) ? lim(u)[0] : 10.1) + 0.32, L = (pts) => (q > 0 ? pts : pts.map(([x, y]) => [-x, y]).reverse()); P.moulding(l, a, b, (u) => L([[10.7, 0.3], [f(u), 0.34], [f(u) - 0.05, -0.02], [6.7, -0.02]]), { step: 2, col: (j) => tint(HUES.concI, 0.75 + 0.35 * noise(j * 0.7, q)) }); P.moulding(l, a, b, (u) => L([[f(u) - 0.02, 0.35], [f(u) - 0.08, 0.05]]), { step: 1.5, col: (j) => (j % 2 ? HUES.warn : hex(0x1d1a16)), surf: S.paint }); }
    P.along(l, u0, u1, { step: 6, n: 1, prof: () => [[-10.9, -0.45], [10.9, -0.45]], mat: 'cast', col: tint(COL.steel, 0.4), surf: S.rust, uv: () => [0, 0] }); for (let u = u0 + 3; u < u1; u += 6) { K.stretch(l.S(u)); K.beam(l.at(u, -10.8, -0.75), l.at(u, 10.8, -0.75), 0.3, { t2: 0.5, ...st }); }
    // ---- both mouths: a steel collar, its bolts, and what the thing is called
    for (const [u, d] of [[u0, -1], [u1, 1]]) { P.flange(l, u + d * 0.2, { a0: 0, a1: 360, n: 48, r0: RAD - 0.05, r1: RAD - 0.4, w: 0.9, mat: 'cast', col: HUES.red, surf: S.paint }); P.flange(l, u + d * 0.2, { a0: 0, a1: 360, n: 48, r0: RAD, r1: RAD + 2.0, w: 0.7, mat: 'cast', col: tint(HUES.red, 0.9), surf: S.paint });
      const m = l.m(u + d * 0.2); K.stretch(l.S(u)); K.at(m.x, m.y, m.z, Math.atan2(m.fx, m.fz) + (d < 0 ? Math.PI : 0), () => { for (let i = 0; i < 44; i++) { const a = (i + 0.5) / 44 * P.TAU; K.at(Math.sin(a) * (RAD + 1.2), UP - Math.cos(a) * (RAD + 1.2), 0.7, 0, () => { K.lathe('kit', [[0.42, 0], [0.42, 0.36]], 6, { rx: Q, ...RST }); K.cyl('kit', 0.2, 0.2, 0.7, 8, { rx: Q, ...STL }); }); }
        for (let i = 0; i < 6; i++) K.box('kit', 2.81, 3.2, 0.3, { x: (i - 2.5) * 2.83, y: 23.2, z: 0.1, col: hex(0x1d1a16), surf: S.paint }); // in planks: seen from far off on a small machine it goes when the pipe under it goes
        for (const x of [-7, 7]) K.beam([x, 20, 0], [x, 26.2, 0], 0.3, RST); P.sten(z, 'TEST SECTION', 1.7, { y: 24.4, z: 0.28, col: HUES.warn }); P.sten(z, 'CAST CLEAR   LOOK THROUGH, NOT AT', 0.85, { y: 23.45, z: 0.28, col: HUES.milk }); K.box('kit', 30, 5.2, 2.4, { y: -9.3, z: -1.2, col: tint(COL.conc, 0.8) }); }); }

    // ---- the people. They came for the warmth; on winter mornings the wall glows
    const side = (u) => { for (let k = 0; k <= n; k++) if (Math.abs(u - (u0 + k * du)) < 0.1) return true; return false; }; void side;
    const homes = [[0.085, 1, [[2.4, 0, 6.5], [5.6, 0.5, 5.2]]], [0.17, -1, [[3.2, 0, 7], [6.4, -0.6, 5], [9.6, 0.4, 4.4]]], [0.29, 1, [[3.0, 0, 7.6], [6.2, 0.5, 6.4], [9.4, 0, 5], [12.6, 0.3, 4]]], [0.38, -1, [[2.6, 0, 6]]], [0.47, -1, [[2.6, 0, 7.6], [5.8, 0.6, 6.6], [9.0, -0.4, 6], [12.2, 0, 4.4]]], [0.535, 1, [[4.0, 0, 6.4], [7.2, 0.4, 5.4]]], [0.66, 1, [[2.4, 0, 7], [5.6, 0, 7]]], [0.73, -1, [[3.4, 0, 6.6], [6.6, 0.5, 5.4], [9.8, 0, 4.2]]], [0.86, 1, [[3.0, 0, 6], [6.2, -0.4, 5]]]];
    homes.forEach(([f, q, L], i) => { const u = u0 + (Math.round(f * n) + 0.5) * du; L.forEach(([y, o, w], k) => { room(z, l, u + o, q, y, Math.min(w, 9.6), 2.9, 3.6 - k * 0.25, r, { lit: noise(i * 3, k * 7) > 0.28 }); if (L.length > 2 && k < 2 && i % 2 === 0) room(z, l, u + du * (k ? 1 : -1), q, y + 0.6, 5.5, 2.7, 3.0, r, { lit: r() < 0.6 }); });
      const x = OUT + 5.2, g = l.ground(u, q * x) - l.m(u).y; l.put(u + 5, q * x, () => K.at(0, g, 0, 0, () => P.ladder(K, L[0][0] - g + 1, { cage: 3 }))); l.put(u, q * (OUT + 2.4), () => { for (const zz of [-3, 3]) K.beam([q * 1.0, g, zz], [q * 0.4, L[0][0] - 0.2, zz], 0.26, RST); K.box('kit', 4.5, 0.6, 8, { y: g - 0.3, ...CON }); });
      if (i % 2) l.put(u - 5.2, q * (OUT + 2.0), () => { K.lathe('kit', [[1.1, 0], [1.1, 2.2], [0.1, 2.6]], 16, { y: L[0][0] + 3.4, col: HUES.coat, surf: S.rust }); for (const e of [-0.8, 0.8]) K.beam([e, L[0][0] - 4, 0], [e, L[0][0] + 3.4, 0], 0.16, RST); });
      if (i < homes.length - 1 && homes[i + 1][1] === q) return; { const A = l.at(u + 4, q * (OUT + 4.2), L[0][0] + 2.2), B = l.at(u + 22, q * (OUT + 2.2), L[0][0] + 3.0); K.stretch(l.S(u + 12)); K.cable(A, B, 0.9, 0.025, 8); for (let k = 1; k < 8; k++) { const t = k / 8.4, p = A.map((v, c) => v + (B[c] - v) * t - (c === 1 ? Math.sin(t * Math.PI) * 0.9 : 0)), m = l.m(u + 12); K.at(p[0], p[1] - 1.0, p[2], Math.atan2(m.fx, m.fz) + Q, () => K.box('kit', 0.9, 1.0, 0.03, { col: pick(r, [HUES.milk, HUES.blue, HUES.red, HUES.amber, HUES.coat]), surf: S.paint, ao: 1 })); } } });
    // ---- inside: numbers on the welds, a line of bulbs along the crown, plates stitched over the cracks, gauges
    for (let k = 1, i = 0; k < n; k += 2, i++) { const q = i % 2 ? 1 : -1; P.onWall(l, u0 + (k + 0.5) * du, q * 66, RAD - 0.02, () => P.sten(z, `CLEAR ${String(k).padStart(2, '0')}`, 0.9, { y: -0.4, col: HUES.oil })); }
    { let p = null; for (let u = u0 + 6, i = 0; u < u1 - 4; u += 8, i++) { const c = l.at(u, 0.8 * Math.sin(i), UP + RAD - 0.7); K.stretch(l.S(u)); if (p) K.cable(p, c, 0.7, 0.03, 4); p = c; if (i % 2) { const q = l.at(u, 0.8 * Math.sin(i), UP + RAD - 1.25); K.lathe('kit', [[0.05, 0.5], [0.17, 0.2], [0.13, 0.02], [0.02, 0]], 8, { x: q[0], y: q[1], z: q[2], col: hex(0xffb868), surf: [0.4, 0, 0, i % 7 === 3 ? 0 : 5] }); } } }
    for (let i = 0; i < 26; i++) { const u = R(r, u0 + 12, u1 - 12), a = pick(r, [1, -1]) * R(r, 62, 150); P.onWall(l, u, a, RAD - 0.02, () => { const w = R(r, 1.0, 2.6), h = R(r, 0.5, 1.2), t = R(r, -0.6, 0.6); K.at(0, 0, 0, 0, () => { K.box('kit', w, h, 0.08, { y: -h / 2, ...RST, ao: 1 }); for (let k = 0; k < Math.ceil(w / 0.4); k++) for (const e of [1, -1]) K.box('kit', 0.1, 0.1, 0.06, { x: -w / 2 + 0.2 + k * 0.4, y: e * (h / 2 - 0.13) - 0.05, z: 0.07, ...STL, ao: 1 }); for (const e of [1, -1]) K.beam([e * w / 2, 0, 0.0], [e * (w / 2 + R(r, 0.6, 2.4)), R(r, -0.5, 0.5), 0.0], 0.035, { col: hex(0x2a1608), surf: S.rust }); }, 0, t); }); } // cracks run on past the plate
    for (const [f, q] of [[0.12, -1], [0.41, 1], [0.62, -1], [0.9, -1]]) P.onWall(l, u0 + (Math.round(f * n) + 0.5) * du, q * 72, RAD - 0.1, () => { P.gauge(z, 0.7, 4, 0.05 + f * 0.3, { z: 0.3 }); });

    // ---- off the end: a last few metres of trestle, then concrete, down to the works
    rail(z, l, u1 - 1, u1 + 40); trestle(z, l, u1 + 5, u1 + 40, { step: 14 }); ramp(z, l, u1 + 40, u1 + 150); ramp(z, l, u1 + 150, u1 + 172, { sides: [-1] });
    const warm = { at: () => [0.02, 0.10] }; Y.shade.push([u0, u1, warm, 0.62, 10]); void EDGE; void clamp; void GRT; void SKIN; void YEL; void g0;
  },
};
