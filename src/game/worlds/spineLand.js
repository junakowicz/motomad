// ---------------------------------------------------------------------------
// The ground of THE LONG BACK. dig() has the last word on the height of every
// piece of land there (terrain.js asks it): the footprints on the plain, the
// pit under the knee, and the bank the body pushed up when it lay down.
// Places are in metres from the Monomer end, whichever way the road is ridden.
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const plans = new WeakMap();
export const reversed = (t) => t.def.zones[0].from > 0.5; // ridden the other way the zones keep their order and change their places
// the road at S metres from Monomer: position, forward and left
export function along(t, S) { const L = t.length, rev = reversed(t), d = rev ? -1 : 1, m = t.interpAt(t.clampS(rev ? L - S : S)); return { x: m.x, y: m.y, z: m.z, tx: m.tx * d, tz: m.tz * d, nx: m.nx * d, nz: m.nz * d, h: Math.atan2(m.tx * d, m.tz * d) }; }

// where it put its feet. It came from the right, crossed where the road is now
// and lay down on the left: [x, z, heading, half length, half width, depth]
export function plan(t) {
  let P = plans.get(t); if (P) return P; const L = t.length, k = t.def.marks, m = Object.fromEntries(Object.entries(k).map(([n, f]) => [n, f * L]));
  const c = along(t, (m.walkA + m.walkB) / 2 + 6), feet = [], turn = 0.16; // it did not come quite square to the road
  for (const [out, side, big] of [[-352, 1, 1], [-292, -1, 1], [-222, 1, 1.04], [-158, -1, 1], [-96, 1, 1], [-45, -1, 1], [46, 1, 1.03], [104, -1, 1]]) { // out: along the way it went, side: left or right foot
    const h = c.h + Math.PI / 2 + turn, fx = Math.sin(h), fz = Math.cos(h), g = side * 33; feet.push({ x: c.x + fx * out + fz * g, z: c.z + fz * out - fx * g, h: h + side * -0.12, l: 23 * big, w: 16.5 * big, d: 4.2 });
  }
  const a = along(t, m.kneeA), b = along(t, m.kneeB), R = 62, knee = { x: a.x + a.nx * R, z: a.z + a.nz * R, y: (a.y + b.y) / 2, r: 47, h: a.h };
  // the ball of the hip sits inside the hairpin before the bridge
  const e = along(t, m.thighA), hip = { x: e.x - e.tx * 33 - e.nx * 53, z: e.z - e.tz * 33 - e.nz * 53, y: e.y - 3, r: 40 };
  // the plain lies lower than the road, which comes down to it from the lip under the last rib: nobody would see otherwise what is pressed into it
  P = { m, feet, knee, hip, low: along(t, m.walkB).y - 4 }; plans.set(t, P); return P;
}
// the outline of a foot in its own frame (z forward): 0 inside at the deepest, 1 at the edge. Four pads in front, one heel
export function foot(f, x, z) {
  const dx = x - f.x, dz = z - f.z, c = Math.cos(f.h), s = Math.sin(f.h), u = (dx * c - dz * s) / f.w, v = (dx * s + dz * c) / f.l; let e = Math.hypot(u, (v + 0.12) / 0.86);
  for (const [a, b, q] of [[-0.62, 0.62, 0.36], [-0.22, 0.86, 0.38], [0.24, 0.86, 0.38], [0.64, 0.6, 0.35]]) e = Math.min(e, Math.hypot(u - a, (v - b) * f.l / f.w) / q); return e;
}

export function dig(h, x, z, q, land) {
  const t = land.t, P = plan(t), dd = q.d - t.wallDist, keep = sst(3, 16, dd); if (keep <= 0) return h;
  const S = reversed(t) ? t.length - q.i * t.ds : q.i * t.ds, m = P.m; if (S > m.plain && S < m.hip) h += (Math.min(h, P.low) - h) * sst(m.plain + 40, m.plain + 170, S) * sst(m.hip - 10, m.walkB + 40, S) * sst(3, 34, dd);
  if (q.d < 420) for (const f of P.feet) { const dx = x - f.x, dz = z - f.z; if (dx * dx + dz * dz > 2600) continue; const e = foot(f, x, z), y = P.low - 0.3; h += (sst(1.5, 1.14, e) * sst(0.86, 1.06, e) * 1.6) * keep; h += (Math.min(h, y - f.d) - h) * sst(1.06, 0.82, e) * keep; } // mud goes up round it as far as it went down in it
  // the back stands above its surroundings, and in the cutting the land stands above the road
  if (S > m.back && S < m.hall + 30) h -= 7.5 * sst(m.back + 10, m.back + 90, S) * sst(m.hall + 30, m.hall - 70, S) * sst(2.5, 17, dd) * sst(190, 90, dd);
  if (S > m.shoulder + 20 && S < m.lights + 10) h += 13 * sst(m.shoulder + 20, m.shoulder + 90, S) * sst(m.lights + 10, m.lights - 80, S) * sst(10, 26, dd) * sst(220, 120, dd);
  // the leg is a ridge: outside the knee and the hairpin the land falls away
  if (S > m.hip + 150 && S < m.kneeB + 60) h -= 10 * sst(m.hip + 150, m.hip + 260, S) * sst(m.kneeB + 60, m.kneeB - 20, S) * sst(9, 44, dd);
  for (const [K, deep] of [[P.knee, 15], [P.hip, 17]]) { const d = Math.hypot(x - K.x, z - K.z); if (d < K.r + 6) h += (Math.min(h, K.y - deep) - h) * sst(K.r, K.r - 9, d) * keep; } // the joints sit in pits
  return h;
}
