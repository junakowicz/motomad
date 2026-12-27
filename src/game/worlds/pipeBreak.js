import * as P from './pipeKit.js';
import { sheet as poly, FLOW, SHELL, HUE, ready as polyReady } from './bitoKit.js';
import { gutter, wallCol, EDGE } from './pipeBore.js';
const { S, COL, hex, R, pick, tint, mix, ss, clamp, lerp, HUES, RST, STL, CON, YEL, GRT, Q, D2, RAD, UP, SKIN, arc, noise } = P;

// ---------------------------------------------------------------------------
// The break. The main cracked over the valley and its upper half was lifted off
// in three pieces to see what could be done. They still hang there. The lower
// half is the bridge. On the far bank the road leaves by a hole cut in its side;
// straight on, the main is full: the last batch set in it.
// ---------------------------------------------------------------------------
const OUT = RAD + SKIN;
// the main's own line over the valley, w metres from its middle; the same shape as a Lay
export function axis(z, Y) { const { l, U, pd } = Y, M = pd.mid, c = (U.gap + U.slit) / 2, A = { K: l.K, r: l.r, z, rev: l.rev, L: l.L, S: (w) => l.S(clamp(c + w, 0, l.L)), m: (w) => ({ x: M.x + M.fx * w, y: M.y, z: M.z + M.fz * w, fx: M.fx, fz: M.fz, lx: M.lx, lz: M.lz, k: 0 }), at: (w, lat, up = 0) => [M.x + M.fx * w + M.lx * lat, M.y + up, M.z + M.fz * w + M.lz * lat] }; A.ground = (w, lat) => { const p = A.at(w, lat); return z.g.height(p[0], p[2]) - M.y; }; A.put = (w, lat, fn, o = {}) => { const p = A.at(w, lat); l.K.stretch(A.S(w)); l.K.at(p[0], p[1] + (o.y || 0), p[2], Math.atan2(M.fx, M.fz) + (o.turn || 0), () => fn(l.K, l.r), o.rx || 0, o.rz || 0); }; return A; }

// how far up the wall still stands, in degrees from the bottom: torn, never lower than a man
const W0 = -115, SLIT = [119, 174];
// It let go along the ring joints, so every ring has its own height, and some went right down to the kerb
const step = (k, q) => [60.6, 61.4, 72, 60.8, 66, 61, 83, 63, 60.6, 70][Math.floor(noise(k * 1.37 + q * 11, 3 + q) * 9.99)];
const torn = (w, q) => { const k = Math.floor((w - W0) / 6), f = (w - W0) / 6 - k; let a = lerp(step(k, q), step(k + 1, q), ss(0.86, 1.0, f)) + 2.6 * noise(w * 0.9, q * 3); a = Math.max(a, 180 - 112 * ss(W0 + (q > 0 ? 3 : 1), W0 + (q > 0 ? 26 : 17), w + 3 * noise(w * 0.5, q))); a = Math.max(a, 180 * ss(q > 0 ? SLIT[1] - 1 : 150, q > 0 ? SLIT[1] + 5 : SLIT[1] + 3, w)); return Math.min(180, a); };

export const BREAK = {
  pdBreak(z, Y) {
    const { l, U, pd } = Y, K = l.K, r = l.r, A = axis(z, Y), M = pd.mid, end = SLIT[1] + 8; polyReady(K);
    // ---- the lower half: its two walls inside and out, the torn edge, the belly underneath
    const wall = (w0, w1, q) => {
      const n = 9, ang = (w, i) => 48 + (torn(w, q) - 48) * i / n, side = (rr) => (w) => Array.from({ length: n + 1 }, (_, i) => arc(q > 0 ? ang(w, i) : 360 - ang(w, n - i), rr)), idx = (i) => (q > 0 ? i : n - i);
      P.along(A, w0, w1, { step: 1.5, n, prof: side(RAD), mat: 'ring', col: (i, w) => tint(wallCol(ang(w, idx(i)), w, 1.1), 0.8 + 0.45 * noise(w * 0.5, i * 0.6)), surf: [0.75, 0.1, 0.62, 0], uv: (i, w) => [ang(w, idx(i)) * D2 * RAD / 12, (w - W0) / 12], flip: true });
      P.along(A, w0, w1, { step: 1.5, n, prof: side(OUT), mat: 'shell', col: (i, w) => tint(HUES.coat, 0.75 + 0.2 * noise(w * 0.3, i)), uv: (i, w) => [ang(w, idx(i)) * D2 * OUT / 24, w / 24] });
      P.along(A, w0, w1, { step: 1.5, n: 1, prof: (w) => { const a = torn(w, q), I = arc(q > 0 ? a : 360 - a, RAD), O = arc(q > 0 ? a : 360 - a, OUT); return q > 0 ? [O, I] : [I, O]; }, mat: 'cast', col: (i, w) => mix(COL.rust, hex(0xb06a34), noise(w, i)), surf: [0.6, 0.3, 0.8, 0], uv: () => [0, 0], hard: true });
    };
    wall(W0 - 0.2, SLIT[0], 1); wall(W0 - 0.2, end, -1); wall(SLIT[1], end, 1);
    P.along(A, W0 - 6, end, { step: 6, n: 12, prof: (w) => { const e = w > SLIT[0] - 4 && w < SLIT[1] + 4 ? 49 : 60; return Array.from({ length: 13 }, (_, i) => arc(-60 + i * (60 + e) / 12, OUT)); }, mat: 'shell', col: (i, w) => tint(HUES.coat, 0.55 + 0.25 * noise(w * 0.2, i)), uv: (i, w) => [i * 10 * D2 * OUT / 24, w / 24] });
    for (let w = W0; w < end; w += 6) { const L = w > SLIT[0] && w < SLIT[1] ? 52 : torn(w, 1) - 2, Rr = torn(w, -1) - 2; P.flange(A, w, { a0: -Rr, a1: L, n: 16, r0: OUT, r1: OUT + 0.45, w: 0.3, mat: 'shell', col: tint(HUES.coat, 0.5) });
      if (L > 60) P.flange(A, w, { a0: 57, a1: L, n: 5, r1: RAD - 0.32, mat: 'cast', col: tint(HUES.cast, 0.9), surf: [0.7, 0.1, 0.7, 0] }); P.flange(A, w, { a0: 360 - Rr, a1: 303, n: 5, r1: RAD - 0.32, mat: 'cast', col: tint(HUES.cast, 0.9), surf: [0.7, 0.1, 0.7, 0] }); const li = []; for (let a = 60; a < 86; a += 6) { if (a < L - 2) li.push(a); if (a < Rr - 2) li.push(360 - a); } P.boltsOn(A, w, li, RAD - 0.17); }
    // ---- the deck in it
    gutter(A, W0, SLIT[0] - 3, [1]); gutter(A, W0, 128, [-1]);
    P.moulding(A, 116, end - 1, () => [[14, -0.6], [11, -0.06], [-10.7, -0.06], [-10.75, -0.5]], { step: 3, col: (j) => tint(HUES.concI, 0.7 + 0.35 * noise(j, 9)) });
    for (const q of [1, -1]) for (let w = W0 + 9; w < 112; w += 6 * (1 + Math.floor(r() * 2))) if (torn(w, q) > 70) P.onWall(A, w + 3, q * 66, RAD - 0.04, () => { K.box('kit', R(r, 1.2, 2.2), 1.1, 0.12, { y: -0.6, col: pick(r, [COL.rust, HUES.blue, HUES.coat]), surf: S.rust, ao: 1 }); });
    // the hole in its side: burnt through with torches, the edges dressed with channel, and which way to go
    for (const [w, sd] of [[SLIT[0], -1], [SLIT[1], 1]]) { let p = null; for (let a = 50; a <= torn(w + sd * 0.5, 1); a += 5) { const [x, y] = arc(a, RAD + SKIN / 2), c = A.at(w, x, y); K.stretch(A.S(w)); if (p) K.beam(p, c, 1.25, { t2: 0.3, col: HUES.warn, surf: S.paint }); p = c; } }

    // ---- what carries it: three piers off the valley floor, each with a saddle
    for (const w of [-52, 6, 60]) {
      const g = Math.min(A.ground(w, 9), A.ground(w, -9), A.ground(w, 0)) - 2, y = UP - OUT - 1.6, H = y - g; A.put(w, 0, () => {
        K.at(0, 0, 0, 0, () => P.saddle(K, -OUT - 1.6, { half: 10, w: 4 }), 0, 0); }, { y: UP });
      A.put(w, 0, () => { for (const q of [1, -1]) { K.box('kit', 4.2, H, 4.6, { x: q * 6.6, y: g, col: tint(COL.concL, 0.86), taper: 0.8, ao: 0.6 }); for (let y2 = g + 6; y2 < y - 4; y2 += 7) K.box('kit', 4.7, 0.5, 5.0, { x: q * 6.6 * 1, y: y2, col: tint(COL.conc, 0.7) }); } for (const f of [0.35, 0.7]) K.box('kit', 13.5, 2.0, 2.4, { y: g + H * f, col: tint(COL.conc, 0.9) }); K.box('kit', 24, 2.4, 6.2, { y: y - 0.6, col: COL.conc }); K.box('kit', 25, 3, 12, { y: g - 1, col: tint(COL.concD, 1.1) }); for (const q of [1, -1]) K.at(q * 11.6, y + 2, 2.7, 0, () => P.railing(K, 3)); K.at(9.2, g + 2, 2.6, 0, () => P.ladder(K, H - 1, { cage: 3 })); });
      l.claim((U.gap + U.slit) / 2 + w, 0, 14);
    }
    for (const w of [-40, -20, 24, 44]) for (const q of [1, -1]) { const [x, y] = arc(q * 42, OUT + 0.3), a = A.at(w, x, y), sgn = w < -30 || (w > 0 && w < 30) ? -1 : 1, b = A.at(w + sgn * 12, q * 9.6, UP - OUT - 1.2); K.stretch(A.S(w)); K.beam(a, b, 0.5, { ...RST }); } // struts somebody added

    // ---- towers on either bank, a cable over the valley, and three pieces of pipe on it
    const TW = [-121, 100], TY = 62, TX = 21.5, cab = (w) => { const f = (w - TW[0]) / (TW[1] - TW[0]); return TY - 2 - 4 * 19 * f * (1 - f); };
    for (const w of TW) { const feet = []; for (const q of [1, -1]) { const g = A.ground(w, q * TX) - 1.5; feet.push(g); A.put(w, q * TX, () => { const h = TY - g, o = { col: hex(0x7a3a26), surf: S.rust }; for (const x of [-1.5, 1.5]) for (const zz of [-1.9, 1.9]) K.beam([x * 1.25, g, zz * 1.25], [x, TY, zz], 0.55, o); for (let y = 0, i = 0; y < h - 5; y += 5, i++) for (const e of [1, -1]) { K.beam([-1.6, g + y, e * 2.1], [1.6, g + y + 5, e * 2.1], 0.2, o); K.beam([e * 1.7, g + y, i % 2 ? -2 : 2], [e * 1.7, g + y + 5, i % 2 ? 2 : -2], 0.2, o); K.beam([-1.6, g + y + 5, e * 2.05], [1.6, g + y + 5, e * 2.05], 0.18, o); } K.box('kit', 7, 3, 8, { y: g - 0.6, ...CON }); K.box('kit', 4.6, 1.6, 5.2, { y: TY, ...RST }); K.lathe('kit', [[1.5, -0.4], [1.9, -0.4], [1.9, 0.4], [1.5, 0.4]], 18, { y: TY + 1.9, rz: Q, ...STL }); }); l.claim((U.gap + U.slit) / 2 + w, q * TX, 4); }
      A.put(w, 0, () => { for (const y of [TY - 3, TY - 17]) { K.box('kit', TX * 2, 1.3, 2.2, { y, col: hex(0x7a3a26), surf: S.rust }); for (let i = 0; i < 6; i++) K.beam([-TX + i * TX / 3, y - (y > 50 ? 4 : 0), 0], [-TX + (i + 1) * TX / 3, y + (y > 50 ? 0 : 4), 0], 0.35, { col: hex(0x7a3a26), surf: S.rust }); } for (const q of [1, -1]) { K.box('kit', 0.5, 0.5, 0.5, { x: q * TX, y: TY + 4.4, ...P.glow(hex(0xff3a1c), 6) }); K.beam([q * TX, TY + 1, 0], [q * TX, TY + 4.4, 0], 0.16, RST); } }); }
    for (const q of [1, -1]) { let p = null; for (let i = 0; i <= 26; i++) { const w = lerp(TW[0], TW[1], i / 26), c = A.at(w, q * TX * lerp(1, 0.7, Math.sin(i / 26 * Math.PI)), cab(w) + 2.4); K.stretch(A.S(w)); if (p) K.beam(p, c, 0.42, { round: 6, col: hex(0x3a2c22), surf: S.rust }); p = c; }
      // on the far bank the road turns out to the left: that anchor stands short of it
      for (const [w, d, lx] of [[TW[0], -62, TX + 10], q > 0 ? [TW[1], 34, TX + 20] : [TW[1], 66, TX + 10]]) { const g = A.ground(w + d, q * lx), b = A.at(w + d, q * lx, g + 1); K.beam(A.at(w, q * TX, TY + 2.4), b, 0.42, { round: 6, col: hex(0x3a2c22), surf: S.rust }); A.put(w + d, q * lx, () => { K.box('kit', 6, 4.5, 9, { y: g - 2, col: tint(COL.conc, 0.8), taper: 0.8 }); }); l.claim((U.gap + U.slit) / 2 + w + d, q * lx, 6); } }
    const B0 = 93, B1 = 267, n = 22; // the pieces: [from, to, lift, pitch, roll]
    [[-88, -43, 10.5, 0.03, 0.05], [-31, 21, 15.5, -0.022, -0.075], [36, 79, 9.6, -0.045, 0.045]].forEach(([w0, w1, up, pitch, roll], k) => {
      const c = (w0 + w1) / 2, cr = Math.cos(roll), sr = Math.sin(roll), jag = (i, e) => { const a = i / n; return e * (1.2 + 4.2 * noise(a * 7 + k * 3, e * 2) + 2.2 * noise(a * 23, e + k)); }, at = (w, a, rr) => { const [x, y0] = arc(a, rr), y = y0 - UP; return [x * cr - y * sr, UP + up + x * sr + y * cr + (w - c) * pitch]; };
      const m = Math.round((w1 - w0) / 3), P3 = (rr) => (i, j) => { const a = lerp(B0, B1, i / n), w = lerp(w0 + jag(i, 1), w1 + jag(i, -1), j / m), [x, y] = at(w, a, rr); return A.at(w, x, y); }; K.stretch(A.S(c));
      P.sheet(K, n, m, P3(RAD), { mat: 'ring', col: (i, j) => tint(wallCol(lerp(B0, B1, i / n), j * 3 + k * 50, 1.25), 0.95), surf: [0.75, 0.1, 0.55, 0], uv: (i, j) => [lerp(B0, B1, i / n) * D2 * RAD / 12, j / 4], flip: true });
      P.sheet(K, n, m, P3(OUT), { mat: 'shell', col: (i, j) => tint(HUES.coat, 0.75 + 0.3 * noise(i * 0.6, j * 0.4)), uv: (i, j) => [i * 0.16, j / 8] });
      const rim = (f) => P.sheet(K, f.length - 1, 1, (i, j) => f[i][j], { mat: 'cast', col: (i) => mix(COL.rust, hex(0xa86432), noise(i * 1.7, k)), surf: [0.6, 0.3, 0.85, 0], uv: () => [0, 0], hard: true }), PI = P3(RAD), PO = P3(OUT), row = (j) => Array.from({ length: n + 1 }, (_, i) => [PI(i, j), PO(i, j)]), sid = (i) => Array.from({ length: m + 1 }, (_, j) => [PI(i, j), PO(i, j)]);
      rim(row(0)); rim(row(m).reverse()); rim(sid(0).reverse()); rim(sid(n));
      for (let w = Math.ceil((w0 + 6) / 6) * 6; w < w1 - 5; w += 6) for (const [rr, r1] of [[RAD, RAD - 0.34], [OUT, OUT + 0.42]]) { const f = 0.24, rows = [[-f, rr], [-f, r1], [f, r1], [f, rr]]; P.sheet(K, n, 3, (i, j) => { const [o, q] = rows[j], [x, y] = at(w + o, lerp(B0, B1, i / n), q); return A.at(w + o, x, y); }, { mat: 'cast', col: tint(rr === RAD ? HUES.cast : HUES.coat, 0.62), surf: [0.75, 0.1, 0.7, 0], uv: () => [0, 0], hard: true, flip: rr === RAD }); }
      // lifting beams over its back, lugs, and hangers to the cable
      for (const f of [0.2, 0.8]) { const w = lerp(w0, w1, f), top = at(w, 180, OUT + 0.5), L = [128, 232].map((a) => at(w, a, OUT + 0.2)); K.stretch(A.S(w)); const y = top[1] + 3.2, q = TX * lerp(1, 0.7, Math.sin((w - TW[0]) / (TW[1] - TW[0]) * Math.PI)); K.beam(A.at(w, 11.5, y), A.at(w, -11.5, y), 1.0, { t2: 0.7, col: HUES.warn, surf: S.paint }); L.forEach(([x, yy], i) => { const s = i ? -1 : 1; K.beam(A.at(w, x, yy), A.at(w, s * 11, y), 0.2, { col: COL.dark, surf: S.rust }); const [x2, y2] = at(w, 180 - s * 14, OUT + 0.2); K.beam(A.at(w, x2, y2), A.at(w, s * 5, y), 0.2, { col: COL.dark, surf: S.rust }); K.beam(A.at(w, s * 11, y), A.at(w, s * q, cab(w) + 2.4), 0.24, { round: 5, col: COL.dark, surf: S.rust }); }); }
      for (let i = 0; i < 9; i++) { const a = R(r, 100, 260), w = lerp(w0 + 5, w1 - 5, r()), p = at(w, a, RAD - 0.05), len = R(r, 1.5, 6); K.stretch(A.S(w)); K.cable(A.at(w, ...p), A.at(w + R(r, -0.5, 0.5), p[0], p[1] - len), 0, 0.035, 2, COL.black); } // cable ends
    });

    // ---- the last batch: it ran out of the crack, down the bank and into the valley, and set
    const run = (w0, lat0, w1, lat1, wide, col, sd) => { const m = 34, n2 = 14, path = Array.from({ length: m + 1 }, (_, j) => { const t = j / m; return [lerp(w0, w1, t), lerp(lat0, lat1, t * t) + Math.sin(t * 7 + sd) * 3 * t]; }); K.stretch(A.S(w0)); poly(K, n2, m, (i, j) => { const t = j / m, [w, la] = path[j], a = (i / n2 - 0.5) * 2, half = wide * (0.32 + 0.75 * t * t + 0.12 * noise(j * 0.5, sd)), x = la + a * half, g = A.ground(w, x), h = (1 - a * a) ** 0.6 * (1.6 + 1.2 * noise(j * 0.35, sd + 3)) * (0.7 + 0.35 * Math.sin(a * 9 + sd)); return A.at(w, x, g - 0.5 + h); }, { col: (i, j) => mix(col, tint(col, 0.6), noise(i * 0.7, j * 0.3)), surf: [FLOW, 0, 0.25, 0.25], uv: (i, j) => [i * 0.9, j * 2.2], flip: true }); };
    run(-108, 13, -38, 46, 13, HUE.amber, 1); run(-104, -14, -30, -40, 9, HUE.milk, 5); run(103, -12, 38, -30, 10, HUE.tea, 9);
    { const n2 = 30, w = -8, la = 44; K.stretch(A.S(w)); poly(K, n2, 5, (i, j) => { const a = i / n2 * P.TAU, q = j / 5 * (30 + 9 * noise(i * 0.5, 3)), x = la + Math.cos(a) * q * 1.4, w2 = w + Math.sin(a) * q; return A.at(w2, x, A.ground(w2, x) + (j === 5 ? -0.8 : 0.9 - j * 0.1)); }, { col: (i, j) => mix(HUE.amber, HUE.milk, 0.35 + 0.4 * noise(i * 0.4, j)), surf: [FLOW, 0, 0.35, 0.3], uv: (i, j) => [i, j * 6], flip: true }); }
    // strings of it off the torn lip
    for (let i = 0; i < 26; i++) { const w = R(r, W0 + 4, 80), q = pick(r, [1, -1]), [x, y] = arc(q * R(r, 30, 52), OUT + 0.1), len = R(r, 2, 11); K.stretch(A.S(w)); K.beam(A.at(w, x, y - len), A.at(w, x, y), 0.1, { t2: 0.1, col: pick(r, [HUES.amber, HUES.milk]), surf: [0.3, 0, 0, 0] }); }
    // ---- straight on: the main is full. A plug of old resin fills it to the crown
    { const n2 = 36, w = SLIT[1] + 3; K.stretch(A.S(w)); poly(K, n2, 7, (i, j) => { const a = i / n2 * P.TAU, q = j / 7 * (RAD - 0.02), [x, y] = [Math.sin(a) * q, UP - Math.cos(a) * q], b = 1.6 * Math.sqrt(1 - (j / 7) ** 2) + 1.6 * noise(x * 0.35 + 9, y * 0.16) * Math.sqrt(1 - (j / 7) ** 4); return A.at(w + 1.5 - b, x, y); }, { col: (i, j) => tint(mix(HUE.tea, HUE.amber, noise(i * 0.7, j * 0.8)), 0.45 + 0.6 * noise(j * 1.3, i * 0.5)), surf: [FLOW, 0, 0.5, 0.12], uv: (i, j) => [i * 0.8, j * 1.9], flip: false });
      poly(K, 18, 12, (i, j) => { const a = (i / 18 - 0.5) * 2, t = j / 12, half = 4.5 + 5 * t; return A.at(w - 2.5 - t * 13, a * half - 3.5, 5.6 * (1 - t) ** 2 * (1 - 0.4 * a * a) - 0.3 + 0.35 * noise(i * 0.8, j) * (1 - t)); }, { col: (i, j) => mix(HUE.amber, HUE.tea, noise(i * 0.5, j * 0.5)), surf: [FLOW, 0, 0.3, 0.25], uv: (i, j) => [i * 0.6, j * 1.2], flip: false }); }
    A.put(SLIT[1] - 1, 0, () => { P.sten(z, 'FULL', 5.5, { y: UP + 1.2, ry: Math.PI, z: -1.2, col: tint(HUES.oil, 1.2) }); });
    void SHELL; void GRT; void YEL; void STL; void EDGE; void M; void clamp;
  },
};
