import * as P from './pipeKit.js';
const { S, COL, hex, tint, clamp, lerp, HUES, RST, CON, noise } = P;

// ---------------------------------------------------------------------------
// The ways up and down: a road between concrete walls as long as it is low, and
// on a steel trestle when it is high. Its rail stands exactly where the wheels stop.
// ---------------------------------------------------------------------------
const limits = (z, u) => { const L = z.t.pdLim(u); return L || [z.t.wallDist, z.t.wallDist]; };
const swap = (q, L) => (q > 0 ? L : L.map(([x, y]) => [-x, y]).reverse());
export const bumpAt = (z, l, u) => z.t.bump(l.S(u));

// the plates beside the asphalt and the handrail on its posts, u0 to u1
export function rail(z, l, u0, u1, { sides = [1, -1], lamps = true, plate = true } = {}) {
  const K = l.K, off = (u, q) => limits(z, u)[q > 0 ? 0 : 1] + 0.4; for (const q of sides) {
    const f = (u) => off(u, q); if (plate) P.moulding(l, u0, u1, (u) => swap(q, [[f(u) + 0.5, -0.5], [f(u) + 0.5, -0.03], [f(u) + 0.16, -0.03], [6.7, -0.03]]), { step: 3, col: (j) => tint(COL.steel, 0.55 + 0.25 * noise(j * 0.9, q)), surf: S.rust });
    for (const [y, t] of [[1.14, 0.15], [0.72, 0.1], [0.36, 0.1]]) P.run(l, u0, u1, (u) => q * f(u), y, t, { step: 4, round: 6, col: y > 1 ? HUES.warn : HUES.milk, surf: S.paint }); P.run(l, u0, u1, (u) => q * (f(u) + 0.03), 0.08, 0.05, { step: 4, t2: 0.24, col: HUES.warn, surf: S.paint });
    const n = Math.round((u1 - u0) / 4); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, x = q * f(u); K.stretch(l.S(u)); K.beam(l.at(u, x, -0.4), l.at(u, x, 1.18), 0.13, { col: i % 6 === 0 ? HUES.red : HUES.warn, surf: S.paint }); K.beam(l.at(u, x + q * 0.42, -0.25), l.at(u, x, 0.66), 0.08, RST); if (lamps && i % 6 === 0) l.put(u, x, () => K.box('kit', 0.16, 0.14, 0.16, { y: 1.18, col: hex(0xffa040), surf: [0.4, 0, 0, 4], ao: 1 })); }
  }
}
// low down the way up is a wall of concrete either side with a parapet on it
export function ramp(z, l, u0, u1, { sides = [1, -1] } = {}) { const K = l.K; for (const q of sides) { const f = (u) => limits(z, u)[q > 0 ? 0 : 1] + 0.42, g = (u) => l.ground(u, q * (f(u) + 0.7)) - l.m(u).y - 0.8;
  P.moulding(l, u0, u1, (u) => swap(q, [[f(u) + 1.0, Math.min(-0.3, g(u))], [f(u) + 0.62, 0.1], [f(u) + 0.5, 0.98], [f(u) + 0.02, 0.98], [f(u) - 0.12, 0.34], [f(u) - 0.16, -0.03], [6.7, -0.02]]), { step: 5, col: (j) => tint(COL.concL, 0.72 + 0.22 * noise(j * 0.8, q)) });
  P.moulding(l, u0, u1, (u) => swap(q, [[f(u), 0.9], [f(u) - 0.115, 0.42]]), { step: 2, col: (j) => (j % 2 ? HUES.warn : hex(0x1d1a16)), surf: S.paint });
  for (let u = u0 + 5; u < u1; u += 10) { const h = -g(u); if (h > 1.6) l.put(u, q * (f(u) + 0.82), () => K.box('kit', 0.7, h, 1.0, { y: -h - 0.1, rz: q * 0.02, col: tint(COL.conc, 0.7) })); } } }
// and high up it is a trestle. foot(x, z) -> the height its legs stand on, or null for the ground
export function trestle(z, l, u0, u1, { step = 16, foot = null } = {}) {
  const K = l.K, o = { col: hex(0x6a4a3a), surf: S.rust }; P.moulding(l, u0, u1, () => [[8.2, -0.36], [-8.2, -0.36]].reverse(), { step: 6, col: tint(COL.steel, 0.3), surf: S.rust });
  for (const x of [-6.2, 6.2]) P.moulding(l, u0, u1, () => [[x + 0.35, -1.7], [x + 0.35, -1.6], [x + 0.08, -1.6], [x + 0.08, -0.4], [x - 0.08, -0.4], [x - 0.08, -1.6], [x - 0.35, -1.6], [x - 0.35, -1.7]], { step: 6, close: true, ...o }); for (let u = u0 + 2; u < u1; u += 4) { K.stretch(l.S(u)); K.beam(l.at(u, -8.1, -0.55), l.at(u, 8.1, -0.55), 0.22, { t2: 0.34, ...o }); }
  const n = Math.max(1, Math.round((u1 - u0) / step)); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, m = l.m(u), legs = [6.2, -6.2].map((x) => { let g = l.ground(u, x) - m.y, bat = 1 + 0.02 * Math.min(18, -g); const p = l.at(u, x * bat), h = foot && foot(p[0], p[2]); if (h != null) g = Math.max(g, h - m.y - 0.1); return { x, b: x * bat, g: g - 0.4, on: h != null && h - m.y > l.ground(u, x) - m.y }; });
    l.put(u, 0, () => { K.box('kit', 14.4, 0.9, 0.9, { y: -2.6, ...o }); for (const q of legs) { for (const zz of [-0.7, 0.7]) K.beam([q.x, -1.8, zz * 0.6], [q.b, q.g, zz], 0.42, o); for (let y = -4.5; y > q.g + 1; y -= 3.2) { const f = (y + 1.8) / (q.g + 1.8); K.beam([lerp(q.x, q.b, f), y, -0.7], [lerp(q.x, q.b, f), y, 0.7], 0.16, o); } K.box('kit', q.on ? 1.8 : 2.6, q.on ? 0.3 : 1.4, q.on ? 2.6 : 3.2, { x: q.b, y: q.g - (q.on ? 0.1 : 0.9), ...(q.on ? RST : CON) }); }
      const lo = Math.max(legs[0].g, legs[1].g) + 0.6, hi = -3.0, H = hi - lo, k = Math.max(1, Math.round(H / 8)); if (H > 2.5) for (let j = 0; j < k; j++) { const y0 = hi - j * H / k, y1 = hi - (j + 1) * H / k, at = (q, y) => lerp(q.x, q.b, clamp((y + 1.8) / (q.g + 1.8))), [a, b] = legs; K.beam([at(a, y0), y0, 0], [at(b, y1), y1, 0], 0.26, o); K.beam([at(b, y0), y0, 0], [at(a, y1), y1, 0], 0.26, o); K.beam([at(a, y1), y1, 0], [at(b, y1), y1, 0], 0.24, o); } });
    if (legs.some((q) => !q.on)) l.claim(u, 0, 10); }
}
