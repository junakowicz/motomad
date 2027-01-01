// ---------------------------------------------------------------------------
// The mettacap, painted: the mark of THE UNDERGROWTH. Plain 2D canvas, nothing
// imported, so any screen can use it.
//
//   drawCap(ctx, x, y, size, { color, detail, wobble, seed })
//     x, y    middle of the mark; size: the square it fits in, in canvas units
//     color   the paint, dark brown on ochre by default. Lines inside the cap
//             are gaps, not a second colour, so it works on any ground
//     detail  0 silhouette, 1 with gills, 2 with brush marks and the little
//             one beside it. Left out: chosen from the size (at scale 1)
//     wobble  0..1, how unsteady the hand was
//
//   capIcon(px, { color, ground, round }) -> canvas, cached; ground null: clear
// ---------------------------------------------------------------------------
export const INK = '#3a2413', CLOTH = '#d9a441';

const bez = (out, p0, p1, p2, p3, n) => { for (let i = 1; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * s * p0[0] + 3 * s * s * t * p1[0] + 3 * s * t * t * p2[0] + t * t * t * p3[0], s * s * s * p0[1] + 3 * s * s * t * p1[1] + 3 * s * t * t * p2[1] + t * t * t * p3[1]]); } return out; };
const shape = (from, segs, n = 14) => { const o = [from]; let p = from; for (const [a, b, c] of segs) { bez(o, p, a, b, c, n); p = c; } return o; };
// in a box from -0.5 to 0.5, y down
const HAT = shape([-0.455, 0.035], [[[-0.47, -0.17], [-0.30, -0.385], [-0.07, -0.425]], [[-0.045, -0.47], [0.035, -0.475], [0.06, -0.43]], [[0.30, -0.395], [0.47, -0.19], [0.462, 0.02]], [[0.462, 0.085], [0.41, 0.095], [0.37, 0.07]], [[0.20, -0.02], [-0.18, -0.025], [-0.36, 0.08]], [[-0.41, 0.105], [-0.455, 0.09], [-0.455, 0.035]]]);
const LEG = shape([-0.068, 0.085], [[[-0.05, 0.20], [-0.115, 0.30], [-0.125, 0.40]], [[-0.13, 0.45], [0.10, 0.46], [0.10, 0.40]], [[0.09, 0.29], [0.062, 0.21], [0.075, 0.085]], [[0.03, 0.07], [-0.02, 0.07], [-0.068, 0.085]]]);
const FLOOR = shape([-0.40, 0.452], [[[-0.2, 0.425], [0.2, 0.425], [0.43, 0.445]], [[0.44, 0.47], [0.2, 0.478], [0.02, 0.482]], [[-0.15, 0.485], [-0.33, 0.478], [-0.40, 0.452]]]);
const SHINE = [shape([-0.345, -0.055], [[[-0.33, -0.17], [-0.24, -0.27], [-0.12, -0.325]], [[-0.20, -0.255], [-0.27, -0.17], [-0.285, -0.06]], [[-0.30, -0.04], [-0.335, -0.035], [-0.345, -0.055]]]), shape([-0.21, -0.085], [[[-0.19, -0.16], [-0.14, -0.22], [-0.075, -0.255]], [[-0.12, -0.20], [-0.15, -0.14], [-0.165, -0.09]], [[-0.175, -0.07], [-0.205, -0.07], [-0.21, -0.085]]])];
const GILLS = Array.from({ length: 13 }, (_, i) => { const t = (i - 6) / 6.4, s = Math.sign(t) || 1, a = Math.abs(t); return i === 6 ? null : [t * 0.36, 0.062 - 0.078 * (1 - a * a) + 0.022, s * (0.052 + a * 0.055), 0.115 + 0.008 * (1 - a), 0.0125 + 0.006 * a]; }).filter(Boolean);
const place = (pts, k, dx, dy) => pts.map(([x, y]) => [x * k + dx, y * k + dy]);

export function drawCap(ctx, x, y, size, { color = INK, detail = size < 30 ? 0 : size < 72 ? 1 : 2, wobble = size > 200 ? 0.6 : 0, seed = 1 } = {}) {
  const w = wobble * 0.006, P = ([a, b], q) => [x + size * (a + w * (Math.sin(b * 31 + seed * 3 + q) + 0.6 * Math.sin(a * 57 + seed))), y + size * (b + w * (Math.sin(a * 29 + seed * 5 + q) + 0.6 * Math.sin(b * 61 + seed)))];
  const trace = (pts, q = 0) => { pts.forEach((p, i) => { const [a, b] = P(p, q); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.closePath(); };
  ctx.save(); ctx.fillStyle = color;
  ctx.beginPath(); trace(HAT); if (detail > 1) for (const s of SHINE) trace([...s].reverse(), 2); ctx.fill('evenodd');
  ctx.beginPath(); trace(detail ? LEG : place(LEG, 1.0, 0, -0.015).map(([a, b]) => [a * 1.25, b])); ctx.fill(); ctx.beginPath(); trace(FLOOR); ctx.fill();
  if (detail) { ctx.beginPath(); for (const [ax, ay, bx, by, t] of GILLS) trace([[ax - t, ay], [ax + t, ay], [bx + t * 0.4, by], [bx - t * 0.4, by]]); ctx.fill(); }
  if (detail > 1) { ctx.beginPath(); trace(place(HAT, 0.3, 0.292, 0.308)); ctx.fill(); ctx.beginPath(); trace(place(LEG, 0.3, 0.292, 0.314)); ctx.fill(); }
  ctx.restore();
}

const icons = new Map();
export function capIcon(px = 64, { color = INK, ground = CLOTH, round = false } = {}) {
  const key = `${px}|${color}|${ground}|${round}`; let c = icons.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); if (ground) { g.fillStyle = ground; if (round) { g.beginPath(); g.arc(px / 2, px / 2, px / 2, 0, 7); g.fill(); } else g.fillRect(0, 0, px, px); }
  drawCap(g, px / 2, px / 2, px * (ground ? (round ? 0.72 : 0.84) : 1), { color }); icons.set(key, c); return c;
}
