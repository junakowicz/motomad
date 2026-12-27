import { S, COL, hex } from '../kit.js';
import { vnoise } from '../terrain.js';
import * as D from './ditchLib.js';
import { roof } from './launchLay.js';
import * as M from './skinKit.js';
import { clamp, mix, mul, mixc, R } from './bitoKit.js';

// ---------------------------------------------------------------------------
// The ship that got stuck. She came in out of a fog, the skin closed behind her,
// and a winter later she broke in two. Her stern lies beside the road; the road
// goes in where she broke, down her hold, and out through the tear in her side.
//   hold   middle part, drawn here: z 0 (the break) to LH, x to the left, y 0 is
//          her keel; RISE is how high the road runs above it
//   bow, stern   the same hull out of ditchLib.js, cut where she broke
// ---------------------------------------------------------------------------
const { pick, RUST } = M, Q = Math.PI / 2, BL = 250, W0 = 17, H0 = 21, T0 = 10, RISE = 3.7, LH = 150, BAY = 6, HEEL = 0.11;
const TOP = hex(0x3f5a60), RED = hex(0x8a3f2c), INN = mul(COL.rust, 0.78), TEAR = [61, 109];
const kb = W0 * 0.88, ROWS = [[0, 0], [kb, 0.02], [mix(kb, W0, 0.72), T0 * 0.24], [mix(kb, W0, 0.94), T0 * 0.55], [W0, T0], [W0, T0 + (H0 - T0) * 0.36], [W0, T0 + (H0 - T0) * 0.7], [W0, H0]]; // half her section, keel to deck
export const HALF = 9.6; // the corridor in there
export function wreck(W) {
  D.steel(W.dr); const K = W.K, A = W.m.hullA, k = W.r, frame = (fn, dx = 0, dy = -RISE, z = 0) => { const m = W.f(A); W.key(A); K.at(m.x, m.y, m.z, m.h, () => K.at(0, 0, 0, 0, () => K.at(dx + 0.9, dy, z, 0, () => fn(m)), 0, HEEL)); };
  // which plates of her are left. The right flank is torn open where the road goes out
  const gone = (s, i, j) => { const z = (i + 0.5) * BAY; if (s < 0 && j >= 1 && j <= 5) { const e = 2.5 + 5 * vnoise(i * 0.8 + 3, j * 1.7); if (z > TEAR[0] - e && z < TEAR[1] + e - (j > 4 ? 9 : 0)) return true; } if (j > 5 && z > 20) return vnoise(i * 0.45 + s * 5, 9) > 0.86; return j >= 2 && vnoise(i * 0.62 + s * 13, j * 0.8 + 4) > (z < 14 ? 0.44 : 0.60); };
  const n = LH / BAY, key = (z) => K.stretch(W.s(A + Math.min(z, 80)));
  frame(() => {
    for (let i = 0; i < n; i++) { const z0 = i * BAY, z1 = z0 + BAY; key(z0);
      for (const s of [1, -1]) for (let j = 1; j < 7; j++) { const [xa, ya] = ROWS[j], [xb, yb] = ROWS[j + 1], c = mul(j < 4 ? mixc(RED, hex(0x5a5a40), j === 1 ? 0.6 : j === 2 ? 0.35 : 0.1) : k() < 0.12 ? mixc(TOP, COL.rust, 0.6) : TOP, 1.15 + k() * 0.35), rag = z0 < 1 ? R(k, -3.4, 2.2) : 0;
        if (gone(s, i, j)) { if (k() < 0.35 && !(s < 0 && z1 > TEAR[0] - 8 && z0 < TEAR[1] + 8)) { const yy = mix(ya, yb, k()), l = R(k, 1.2, 3); K.box('kit', 0.09, R(k, 1, 2.6), l, { x: s * (xa + R(k, -0.2, 0.5)), y: yy, z: z0 + l * 0.4, ry: s * R(k, 0.1, 0.7), rz: R(k, -0.3, 0.3), col: mul(TOP, 1.1), surf: S.rust }); } continue; }
        const u = (z, y) => [z / 24 + s * 0.31, y / 24], P = [[xa * s, ya, z0 + rag], [xa * s, ya, z1], [xb * s, yb, z1], [xb * s, yb, z0 + rag]], V = P.map((p) => u(p[2], p[1])), I = P.map(([x, y, z]) => [x - s * 0.08, y, z]);
        if (s > 0) { K.quad('plate', P[1], P[0], P[3], P[2], c, null, [V[1], V[0], V[3], V[2]]); K.quad('kit', I[0], I[1], I[2], I[3], mul(INN, 0.7 + k() * 0.5), S.rust, null, 0.7, 1); } else { K.quad('plate', P[0], P[1], P[2], P[3], c, null, V); K.quad('kit', I[1], I[0], I[3], I[2], mul(INN, 0.7 + k() * 0.5), S.rust, null, 0.7, 1); }
      }
      if (z0 > 8 && vnoise(i * 0.7, 2) < 0.8) for (const s of [1, -1]) { K.box('kit', 3.5, 0.24, BAY, { x: s * (W0 - 1.75), y: H0 - 0.24, z: z0 + 3, col: mul(hex(0x5a3a2e), 0.8 + k() * 0.3), surf: S.rust }); K.box('kit', 0.22, 1.8, BAY, { x: s * (W0 - 3.6), y: H0 - 0.3, z: z0 + 3, col: mul(TOP, 0.9 + k() * 0.3), surf: S.rust }); if (k() > 0.2) for (const y of [0.55, 1.1]) K.beam([s * (W0 - 0.15), H0 + y, z0], [s * (W0 - 0.15), H0 + y - R(k, 0, 0.12), z1], 0.07, RUST); K.beam([s * (W0 - 0.15), H0, z0], [s * (W0 - 0.15), H0 + 1.1, z0], 0.09, RUST); }
    }
    // web frames: this is what the light falls through
    for (let i = 0; i <= n; i++) for (const s of [1, -1]) { const z = i * BAY, cut = s < 0 && z > TEAR[0] && z < TEAR[1]; key(z); const inn = ROWS.map(([x, y], j) => (j === 0 ? [0, 1.7] : j === 1 ? [x - 1.6, 1.7] : [x - 1.45, y])); for (let j = 1; j < 7; j++) { if (cut && j < 6) continue; const a = ROWS[j], b = ROWS[j + 1], c = inn[j], d = inn[j + 1], col = mul(INN, 0.75 + k() * 0.4), o = z === 0 ? R(k, -0.9, 0.9) * (j / 6) : 0, v = (p, dz) => [p[0] * s, p[1], z + dz]; K.quad('kit', v(a, 0.05), v(c, 0.05), v(d, 0.05 + o), v(b, 0.05 + o), col, S.rust); K.quad('kit', v(c, -0.05), v(a, -0.05), v(b, -0.05 + o), v(d, -0.05 + o), col, S.rust); const f = (p, dz) => [p[0] * s, p[1], z + dz]; K.quad('kit', f(c, -0.24), f(c, 0.24), f(d, 0.24 + o), f(d, -0.24 + o), mul(col, 1.25), S.rust); K.quad('kit', f(c, 0.24), f(c, -0.24), f(d, -0.24 + o), f(d, 0.24 + o), mul(col, 0.8), S.rust); }
      if (cut) K.beam([s * (W0 - 0.7), H0, z], [s * (W0 - 0.7) + R(k, -0.8, 1.4), H0 - R(k, 2, 5.4), z + R(k, -1, 1)], 0.4, { ...RUST, t2: 1.1 }); }
    // stringers she was walked along on, port and starboard
    for (const y of [T0 * 0.55, T0 + 1.2, T0 + 6.4]) for (const s of [1, -1]) for (let i = 0; i < n; i++) { const z = i * BAY; if ((s < 0 && z + 3 > TEAR[0] - 3 && z + 3 < TEAR[1] + 3) || vnoise(i * 0.5 + y, s * 3) > 0.74) continue; key(z); K.box('kit', 1.45, 0.12, BAY - 0.1, { x: s * (W0 - 0.8), y, z: z + 3, col: mul(INN, 0.9 + k() * 0.4), surf: S.rust }); }
    // across her, deck to deck: box beams between the hatches. The first two have come down at one end
    for (const [z, a, b] of [[1.5, 1, 0], [30, 1, 1], [60, 1, 1], [90, 1, 1], [120, 1, 0.55], [LH, 1, 1]]) { key(z); const w = W0 - 3.6; if (a && b === 1) K.box('plate', w * 2, 2.1, 1.7, { y: H0 - 1.2, z, col: mul(TOP, 1.2), uo: z }); else { K.at(w, H0 - 0.2, z, 0, () => K.box('plate', w * 1.15, 2.1, 1.7, { x: -w * 0.57, y: -1, col: mul(TOP, 1.2) }), 0, 0.16); if (b) K.at(-w, H0 - 0.2, z, 0, () => K.box('plate', w * 0.5, 2.1, 1.7, { x: w * 0.25, y: -1, col: mul(TOP, 1.2) }), 0, -0.3); for (let q = 0; q < 6; q++) K.cable([R(k, -8, 10), H0 - 1, z], [R(k, -8, 10), H0 - R(k, 4, 9), z + R(k, -1, 1)], 0, 0.035, 2); } }
    // one hatch cover still lies where it should; one is down, on its edge, in the hold
    const cover = (o) => K.at(o.x, o.y, o.z, o.ry || 0, () => { K.box('plate', 12.6, 0.9, 13.4, { col: mul(hex(0x7a4a34), 1.5) }); for (const u of [-4, 0, 4]) K.box('kit', 0.3, 0.5, 13.2, { x: u, y: -0.5, col: INN, surf: S.rust }); }, o.rx || 0, o.rz || 0);
    key(40); cover({ x: 6.6, y: H0 + 1.5, z: 38 }); cover({ x: 6.4, y: H0 + 1.5, z: 52.4, ry: 0.05 }); cover({ x: -7.4, y: H0 + 1.4, z: 23, rz: -0.2, ry: 0.12 }); for (const [x, z, h] of [[3.4, 38, 3], [6, 38, 3], [8.6, 38, 2], [11.2, 38, 3], [6, 52, 2], [8.6, 52, 1]]) for (let y = 0; y < h; y++) D.crate(K, k, { x: x + R(k, -0.05, 0.05), y: H0 + 2.42 + y * 2.62, z }); D.crate(K, k, { x: 1.2, y: H0 + 1.1, z: 52, rz: 0.5, ry: 0.08 });
    key(112); K.at(W0 - 4.3, 2.2, 108, 0, () => K.box('plate', 0.9, 13, 13.6, { y: 0, col: mul(hex(0x7a4a34), 1.5) }), 0, 0.2);
    // guides and what still stands in them
    for (const s of [1, -1]) for (let b = 0; b < (s > 0 ? 7 : 4); b++) { const z = 8.4 + b * 13.4, hi = (s > 0 ? [6, 1, 7, 2, 0, 5, 3] : [5, 7, 0, 2])[b]; key(z); for (const x of [10.35, 12.95, 15.5]) for (const e of [-6.35, 6.35]) { if ((b === 0 && e < 0 && x < 11 && k() < 0.6) || (s < 0 && b === 3 && x < 11)) continue; K.beam([s * x, 1.7, z + e], [s * x + R(k, -0.05, 0.05), H0 - R(k, 0.4, 5), z + e], 0.16, { ...RUST, t2: 0.3 }); }
      for (const [c, x] of [[0, 11.72], [1, 14.3]]) { const h = hi < 3 && !c ? 0 : Math.max(hi ? 1 : 0, hi - (c ? 0 : Math.floor(k() * 3))); for (let y = 0; y < h; y++) { if (x > 14 && y * 2.62 + 1.7 < 3) continue; D.crate(K, k, { x: s * x, y: 1.75 + y * 2.62, z: z + R(k, -0.06, 0.06), open: k() < 0.12, ry: k() < 0.5 ? Math.PI : 0 }); } } }
    // bulkheads: the first has a hole a street wide in it, the second is the end of the road for anybody who does not turn
    const wall = (z, open, skip = 0) => { key(z); for (let x = -W0; x < W0 - 0.5; x += 2.1) for (let y = 1.7; y < H0 - 0.4; y += 2) { const cx = x + 1.05, cy = y + 1; if (open(cx, cy) || k() < skip) continue; const e = open(cx - 2.1, cy) || open(cx + 2.1, cy) || open(cx, cy - 2) || open(cx, cy + 2); K.box('plate', 2.12, 2.02, 0.24, { x: cx, y, z: z + (e ? R(k, -0.5, 0.5) : 0), ry: e ? R(k, -0.35, 0.35) : 0, rx: e ? R(k, -0.3, 0.3) : 0, col: mul(hex(0x8f6a54), 1.0 + k() * 0.4), uo: x / 24, vo: y / 24, caps: false }); } for (let x = -W0 + 1.05; x < W0; x += 4.2) if (!open(x, 4) && !open(x, 12)) K.beam([x, 1.7, z - 0.3], [x, H0 - 1, z - 0.3], 0.3, { ...RUST, t2: 0.5 }); };
    wall(41.9, (x, y) => Math.abs(x - 0.6) < 11.2 + 1.6 * vnoise(y * 0.5, 3) && y < 15.6 + 2.4 * vnoise(x * 0.4, 8)); wall(LH - 0.4, (x, y) => Math.hypot(x - 8, y - 14) < 2.6 || Math.hypot(x + 5, y - 17) < 1.7, 0.015);
    // her name, on the side that you see when you come from the other end
    K.at(-W0 - 0.12, 14.4, 30, -Q, () => D.letters(W.dr, 'EVER TAKEN', 50, 5.4, { col: '#cfcabb', worn: 0.5 }));
  });
  // the bow, still whole, looking at nothing
  frame(() => { K.stretch(W.s(A + 96)); const at = D.ship(K, k, { L: BL, W: W0, H: H0, T: T0, top: TOP, red: RED, from: 0.762, to: 1, house: 0, cargo: 0.7, weed: 0.7, plate: 6 }); }, 0, -RISE, LH - 0.762 * BL + BL / 2);
  // the stern lies where the current left it, turned away and further over
  const S1 = A - 96, [x, z, m] = W.pos(S1, -1, 34), ry = m.h + 2.72; W.key(S1); for (let q = -2; q <= 1; q++) { const o = q * 17; W.claim(x + Math.sin(ry) * o, z + Math.cos(ry) * o, 14, { force: true }); }
  K.at(x, m.y - 4.6, z, ry, () => { const at = D.ship(K, k, { L: BL, W: W0, H: H0, T: T0, top: TOP, red: RED, from: 0, to: 0.31, house: 0.12, cargo: 0.95, weed: 0.7, plate: 6 }); K.at(0, 17.6, -BL / 2 - 5.4, Math.PI, () => { D.letters(W.dr, 'EVER TAKEN', 20, 2.6, { col: '#cfcabb', worn: 0.4 }); D.letters(W.dr, 'PORT OF NOWHERE', 13, 1.3, { y: -2.5, col: '#cfcabb', worn: 0.5 }); }); }, 0.03, 0.15);
  // the corridor in there is as wide as she is, less what stands along her sides
  W.narrow(A - 3, W.m.hullT + 86, HALF - 0.3, HALF); roof(W.dr, W.s(A), W.s(A + 102), 0.12);
  for (const [sd, z0, z1] of [[1, 15, 28.4], [1, 42, 53], [-1, 28.5, 61]]) W.rowOf(A + z0, A + z1, sd, 3.2, HALF - W.wd + 0.75, ['kBox', 'kNet', 'kRidB', 'kDrum', 'kPal']); // where no box stands to hold a rider in
  for (const side of [1, -1]) for (let S0 = A - 9; S0 < A + 1; S0 += 3) { const q = W.t.samples[Math.round(W.t.clampS(W.s(S0 + 1.2)) / W.t.ds)]; W.rowOf(S0, S0 + 3, side, 3, (side * W.dir > 0 ? q.wallL : q.wallR) - W.wd + 0.8, ['kRidA', 'kRidB', 'kNet']); } // and up to the first frame
  const e0 = A - 4, e1 = W.m.hullT + 100; W.hold(e0, e1); W.rowOf(A + 52, W.m.hullT + 84, 1, 3.3, HALF - W.wd + 0.8, ['kRidA', 'kNet', 'kRidC', 'kNetB', 'kBox']); W.rowOf(A + 60, W.m.hullT + 46, -1, 3.3, HALF - W.wd + 0.8, ['kRidB', 'kNetB', 'kRidA']); W.rowOf(A - 2, A + 52, 1, 6, HALF - W.wd + 0.6, ['kLit', 'kNetB', 'kFlat'], { sc: [0.4, 0.6] }); W.rowOf(A - 2, A + 60, -1, 6, HALF - W.wd + 0.6, ['kLit', 'kNetB', 'kFlat'], { sc: [0.4, 0.6] });
  for (const [sd, a, b] of [[1, W.m.hullT + 84, e1], [-1, W.m.hullT + 46, e1]]) for (let S0 = a; S0 < b; S0 += 3.3) { const w = clamp((S0 - W.m.hullT - 86) / 27, 0, 1); W.rowOf(S0, S0 + 3.3, sd, 3.3, mix(HALF, W.wd, w) - W.wd + 0.8, ['kRidA', 'kRidB', 'kNet', 'kRidC']); }
  const H = W.m.hullT; spill(W, [[A - 40, 1, 7, 0.5, 0.12, 1.1], [A - 58, 1, 19, 1.3, -0.1, 0.9, { long: false }], [A - 26, 1, 24, 0.9, 0.2, 1.3], [A - 32, -1, 9, 2.2, -0.14, 1.0, { open: true }],
    [H + 42, -1, 4.6, 0.35, 0.1, 0.9], [H + 55, -1, 11, 1.25, -0.16, 1.2, { open: true }], [H + 62, -1, 21, 0.2, 0.3, 0.8, { long: false }], [H + 74, 1, 5.4, 0.5, -0.12, 1.0], [H + 92, 1, 14, 1.4, 0.18, 1.3], [H + 108, -1, 6.2, 2.0, 0.42, 1.0, { long: false }], [H + 124, -1, 13, 0.8, -0.1, 1.2], [H + 146, 1, 5, 0.15, 0.08, 0.8], [H + 170, -1, 12, 1.1, 0.2, 1.4], [H + 196, 1, 8, 0.7, -0.26, 1.2, { long: false }], [W.m.skhand + 60, -1, 7, 0.4, 0.1, 1.2]]);
}
// boxes that went over the side, where the sand has stopped them. list: [place, side, past the corridor, turn, lean, sunk]
function spill(W, list) { for (const [S0, side, dd, ry, rz = 0, sunk = 0.5, o = {}] of list) { const [x, z] = W.pos(S0, side, dd), l = o.long === false ? 3 : 5.6, h = W.ground(x, z); W.key(S0); const m = W.f(S0); W.K.at(x, h - sunk, z, m.h + ry, () => D.crate(W.K, W.r, o), o.rx || 0, rz); for (const q of [-1, 1]) W.feet.push([x + Math.sin(m.h + ry) * l * q * 0.6, z + Math.cos(m.h + ry) * l * q * 0.6, 2.6]); W.dr.solid0.push([x, z, l + 1.5]); } }
