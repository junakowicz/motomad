import * as P from './pipeKit.js';
import * as B from './bitoKit.js';
import { BIG, AX } from './pipeLand.js';
import { skinY, TAR } from './pipeTop.js';
const { S, COL, hex, tint, mix, ss, clamp, lerp, HUES, RST, STL, CON, Q, D2, RAD, SKIN, noise } = P;

// ---------------------------------------------------------------------------
// The fall. A main crosses high over the trunk on towers; one day its belly split
// from end to end while it was full, and what was in it ran down over the trunk to
// the bed of the lake and set. Seventy metres of it. They sawed a way through for
// the road and framed it with steel. The sun comes a little way into it.
// ---------------------------------------------------------------------------
const OPEN = 8.75, HIGH = 8.6; // the hole they cut: half its width, and its height
export function fall(z, L, u0) {
  const { T } = L, K = B.ready(z.k), UPX = 15.5 + RAD + SKIN, OUT = RAD + SKIN, m = T.m(u0), { l } = z.yard;
  const floor = (x) => l.ground(u0, x) - m.y;
  T.put(u0, 0, () => {
    // ---- how far it stands out from the middle at a place: pleats that run down it, thicker where it met something and spread
    // columns side by side with a crease between them, and down each column tongue over tongue: every surge ran a little less far, and ends in a lip
    const col = (x, y) => { const w = (x + 2.4 * Math.sin(y * 0.05 + x * 0.06) + 1.2 * noise(x * 0.05, 9)) / 5.6, i = Math.floor(w), t = w - i, r = Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)), len = 13 + 11 * noise(i, 3), v = (24 - y + 40 * noise(i, 6)) / len, j = Math.floor(v), f = v - j; return { i, r, lip: f < 0.9 ? 0.25 + 0.75 * (f / 0.9) ** 1.6 : 1 - (f - 0.9) * 7.5, j }; };
    const wide = (x) => ss(51, 39, Math.abs(x - 2)), rest = (x, in2) => (Math.abs(x) < BIG - 0.05 || in2 ? skinY(Math.min(BIG - 0.3, Math.abs(x))) : floor(x)); // what is under it at x
    const thick = (x, y, s) => { const h = y - rest(x), lo = Math.abs(x) < BIG ? 3.0 * Math.exp(-Math.max(0, h) / 3.2) : 17 * Math.exp(-Math.max(0, h) / 10), c = col(x + (s < 0 ? 37 : 0), y), dn = clamp((18 - y) / 14), n = 3.6 + (2.9 * c.r + 1.7 * c.lip * (0.4 + 0.6 * c.r)) * (0.45 + 0.55 * dn) + 0.35 * Math.sin(x * 2.9 + y * 0.12) + lo; return Math.max(0.12, n * (0.03 + 0.97 * wide(x)) * (1 + 0.25 * ss(20, 27, y))); };
    const tone = (x, y, s) => { const c = col(x + (s < 0 ? 37 : 0), y), n = noise(c.i * 1.7 + s, c.j * 2.3), lit = 0.42 + 0.5 * c.r + 0.25 * c.lip; return tint(mix(mix(B.HUE.milk, B.HUE.amber, 0.25 + 0.6 * n), B.HUE.liver, 0.25 + 0.5 * (1 - c.r) ** 2 + 0.2 * ss(0.4, 0, c.lip)), lit * (0.7 + 0.4 * noise(x * 0.8, y * 0.1))); };
    const xs = []; { const add = (a, b, n, inn = false) => { for (let i = 0; i <= n; i++) xs.push([lerp(a, b, i / n), inn]); }; add(52, BIG, 24); add(BIG, OPEN, 20, true); add(OPEN, -OPEN, 18, 'cut'); add(-OPEN, -BIG, 20, true); add(-BIG, -48, 21); }
    const lint = (x) => HIGH + 0.55 * (1 - (x / OPEN) ** 2) + 0.35 * Math.sin(x * 1.9), foot = (i) => { const [x, k] = xs[i]; return k === 'cut' ? lint(x) : rest(x, k) - 0.4; }, top = 27.5, m1 = 64, W = (x) => { const e = wide(x); return e < 0.5 ? lerp(0.25 + 0.6 * noise(x * 0.9, 2), 1, e * 2) : 1; };
    const yOf = (i, j) => { const x = xs[i][0], y0 = top - 1.2 * noise(x * 0.2, 1), y1 = foot(i), yb = lerp(y0, y1, W(x)); return lerp(y0, yb, (j / m1) ** 0.95); };
    for (const s of [1, -1]) B.sheet(K, xs.length - 1, m1, (i, j) => { const x = xs[i][0], y = yOf(i, j), out = clamp((Math.abs(x) - BIG) / 24) * clamp((-8 - y) / 50) ** 1.5 * 17; return [x + Math.sign(x) * out, y, s * thick(x, y, s)]; }, { col: (i, j) => tone(xs[i][0], yOf(i, j), s), uv: (i, j) => [xs[i][0] * 0.9 + s * 30, yOf(i, j) * 0.8], surf: [B.FLOW, 0, 0.3, 0.34], flip: s < 0 });
    // ---- the way through: sawn faces, level grooves in them, the saw came from both ends
    const arch = Array.from({ length: 23 }, (_, i) => { if (i < 6) return [OPEN, lerp(skinY(OPEN) - 0.4, HIGH - 1.0, i / 5)]; if (i > 16) return [-OPEN, lerp(HIGH - 1.0, skinY(OPEN) - 0.4, (i - 17) / 5)]; const a = (i - 5) / 12 * Math.PI, c = Math.cos(a); return [OPEN * Math.sign(c) * Math.abs(c) ** 0.6, HIGH - 1.0 + 1.5 * Math.sin(a) ** 0.7]; });
    B.sheet(K, 22, 14, (i, j) => { const [x, y] = arch[i], t = j / 14 * 2 - 1, d = thick(x, Math.max(y, rest(x) + 0.1), Math.sign(t) || 1); return [x, y, t * d]; }, { col: (i, j) => tint(mix(B.HUE.milk, B.HUE.amber, 0.32 + 0.4 * noise(i * 0.8, j * 0.3)), 0.8 + 0.3 * (j % 2)), uv: (i, j) => [j * 0.4, i * 1.1], surf: [B.SHELL, 0.035, 0, 0.12], flip: true });
    // ---- threads that ran on a little longer than the rest
    for (let i = 0; i < 26; i++) { const x = lerp(-46, 50, noise(i, 7)), s = i % 2 ? 1 : -1, y0 = Math.abs(x) < OPEN + 2 ? lint(clamp(x, -OPEN, OPEN)) + 1.5 : 10 - 22 * noise(i, 3), len = Math.abs(x) < OPEN + 2 ? 1.6 + 0.8 * noise(i, 9) : Math.min(8 + 24 * noise(i, 9), y0 - rest(x) - 1), zz = s * (thick(x, y0, s) + 0.1); if (len < 1) continue; const r0 = 0.3 + 0.35 * noise(i, 5); B.tube(K, (t) => [x + 0.3 * Math.sin(t * 5 + i), y0 - t * len, zz], (t) => r0 * (1 - 0.55 * t) * (t > 0.96 ? 0.5 : 1) + (t > 0.86 && t < 0.97 ? 0.12 : 0), { n: 7, m: 12, len, col: tint(mix(B.HUE.milk, B.HUE.amber, 0.6), 0.95), surf: [B.FLOW, 0, 0.1, 0.1] }); }
    // ---- and where it came to rest on the bed: tongue over tongue, wrinkled like cold fat
    for (const [cx, R0, h0, sd] of [[46, 74, 3.4, 1], [-42, 66, 3.0, 2], [70, 46, 1.5, 3], [-74, 40, 1.3, 4]]) B.sheet(K, 60, 12, (i, j) => { const a = i / 60 * P.TAU, t = j / 12, rr = R0 * (0.72 + 0.16 * Math.sin(a * 3 + sd) + 0.12 * Math.sin(a * 7 + sd * 2)) * t, x = cx + Math.sin(a) * rr * 0.95, zz = Math.cos(a) * rr * 1.25, y = h0 * Math.sqrt(Math.max(0, 1 - t * t)) + 0.35 * Math.sin(rr * 0.75 + Math.sin(a * 5) * 1.3) * (1 - t) - 0.5; return [x, Math.max(floor(cx) - 3, l.ground(u0 + zz, x) - m.y) + y, zz]; }, { col: (i, j) => tint(mix(B.HUE.milk, B.HUE.amber, 0.35 + 0.4 * noise(i * 0.4, j)), 0.62 + 0.2 * noise(i, j * 0.6)), uv: (i, j) => [i * 1.2, j * 4], surf: [B.FLOW, 0, 0.2, 0.3], wrap: true, flip: true });

    // ---- the main it came out of, and the rags of its belly
    const line = (x) => [x, UPX, 0], c = tint(HUES.coat, 0.8); for (const [a, b] of [[330, 250], [250, 150], [150, 50], [-48, -150], [-150, -250], [-250, -330]]) P.trunk(z, line(a), line(b), { col: c, inner: Math.abs(a + b) < 210, ring: 12.5 });
    P.trunk(z, line(50), line(-48), { col: tint(c, 0.95), a0: -0.32, a1: Math.PI + 0.36, inner: true, ring: 12.5, ends: false });
    for (let i = 0; i < 11; i++) { const s = i % 2 ? 1 : -1, x = 45 - i * 8.8, w = 6 + 4 * noise(i, 2), len = 8 + 9 * noise(i, 8), a0 = -0.34 - 0.0 * i, curl = 0.16 + 0.12 * noise(i, 4); let py = UPX + Math.sin(a0) * OUT, pz = Math.cos(a0) * OUT, an = a0 - Q; const path = [[py, pz]]; for (let k = 1; k <= 7; k++) { an += curl * (1 + k * 0.12); py += Math.sin(an) * len / 7; pz += Math.cos(an) * len / 7; path.push([py, pz]); }
      for (const f of [false, true]) P.sheet(K, 4, 7, (a, j) => { const t = a / 4 - 0.5, [y, zz] = path[j], n = (1 - 0.55 * (j / 7) ** 1.5); return [x + t * w * n + 1.4 * Math.sin(i * 3) * j / 7, y + 0.6 * t * t * j / 7, s * zz]; }, { mat: 'shell', col: (a, j) => tint(mix(c, COL.rust, 0.3 + 0.5 * noise(a + i, j)), f ? 0.55 : 0.85), uv: (a, j) => [a * 0.06 + i * 0.3, j * 0.06], flip: f !== (s < 0) }); }
    // ---- its towers, the nearest pair with one foot on either side of the trunk
    const o = { col: hex(0x6b4a38), surf: S.rust }; for (const x of [64, -64, 150, -150, 250, -250]) { const g = floor(x), y1 = UPX - OUT + 0.4, H = y1 - g, at = (t, a, b) => [x + a * lerp(4.2, 10, t), y1 - H * t, b * lerp(4.6, 9, t)], near = Math.abs(x) < 100, n = near ? 6 : 4; for (const a of [1, -1]) for (const b of [1, -1]) { K.beam(at(0, a, b), at(1, a, b), 1.1, o); K.box('kit', 5, 2.4, 5, { x: x + a * 10, y: g - 1, z: b * 9, ...CON }); }
      for (let k = 0; k < n; k++) for (const [a, b, c2, d] of [[1, 1, -1, 1], [1, -1, -1, -1], [1, 1, 1, -1], [-1, 1, -1, -1]]) { const t0 = k / n, t1 = (k + 1) / n; K.beam(at(t0, a, b), at(t1, c2, d), 0.42, o); if (near) K.beam(at(t0, c2, d), at(t1, a, b), 0.42, o); K.beam(at(t1, a, b), at(t1, c2, d), 0.5, o); }
      K.box('kit', 12, 1.6, 12.5, { x, y: y1 - 1.4, ...o }); for (const b of [1, -1]) K.box('kit', 3, 6, 2.2, { x, y: y1 - 0.2, z: b * 10.4, ...o, taper: 0.6 }); }
    // ---- the frame of the way through, its board and its lamps
    const y0 = skinY(OPEN) - 0.3; for (const s of [1, -1]) { const zz = s * (thick(OPEN, 3, s) + 0.5); for (const q of [1, -1]) { K.box('kit', 0.5, HIGH - y0 + 0.2, 0.55, { x: q * (OPEN - 0.1), y: y0, z: zz, col: tint(HUES.warn, 0.85), surf: S.rust }); for (let k = 0; k < 4; k++) K.box('kit', 0.52, 0.42, 0.57, { x: q * (OPEN - 0.1), y: y0 + 0.5 + k * 0.85, z: zz, col: hex(0x1b1916), surf: S.paint, ao: 1 }); K.beam([q * (OPEN + 0.1), y0 + 5.6, zz], [q * (OPEN - 2.6), HIGH - 0.1, zz], 0.3, { col: tint(HUES.warn, 0.7), surf: S.rust }); K.box('kit', 0.3, 0.4, 0.2, { x: q * (OPEN - 0.5), y: 5.0, z: zz + s * 0.2, col: hex(0xffb060), surf: [0.4, 0, 0, 5], ao: 1 }); }
      K.box('kit', OPEN * 2 + 0.6, 0.6, 0.6, { y: HIGH - 0.2, z: zz, col: tint(HUES.warn, 0.85), surf: S.rust }); K.box('kit', 9.4, 1.7, 0.14, { y: HIGH + 0.5, z: zz + s * 0.35, col: hex(0x1b1916), surf: S.paint }); K.at(0, HIGH + 0.5, zz + s * 0.44, s > 0 ? 0 : Math.PI, () => { P.sten(z, 'CUT THROUGH BY SHIFT 4', 0.72, { y: 0.82, col: HUES.milk, max: 8.8 }); P.sten(z, 'IT TOOK ELEVEN YEARS', 0.6, { y: 0.16, col: HUES.warn, max: 8.8 }); }); }
  });
  for (const x of [64, -64, 150, -150]) l.claim(u0, x, 14); l.claim(u0, 0, 60); void AX; void D2; void STL; void RST; void TAR;
}
