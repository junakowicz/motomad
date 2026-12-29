// ---------------------------------------------------------------------------
// The ground a fight on foot is fought on: hexes, 1.5 m from one middle to the
// next, points up (the picture stands on the same numbers: at()). A hex is one
// whole number, so that sets and maps of them cost nothing.
// ---------------------------------------------------------------------------
export const STEP = 1.5, SIZE = STEP / Math.sqrt(3), W = 64, H0 = 32;
export const hex = (q, r) => (r + H0) * W + q + H0, qOf = (h) => (h % W) - H0, rOf = (h) => Math.floor(h / W) - H0;
export const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]; // +x first, then round towards +z
const D = DIRS.map(([q, r]) => r * W + q);
export const next = (h, d) => h + D[((d % 6) + 6) % 6];
export const round = (h) => D.map((d) => h + d);
export const dist = (a, b) => { const q = qOf(a) - qOf(b), r = rOf(a) - rOf(b); return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2; };
export const at = (h) => [STEP * (qOf(h) + rOf(h) / 2), 1.5 * SIZE * rOf(h)]; // -> [x, z] in metres
export function under(x, z) { // the hex a point on the ground is in
  const r = z / (1.5 * SIZE), q = x / STEP - r / 2, s = -q - r; let a = Math.round(q), b = Math.round(r); const c = Math.round(s), da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c - s);
  if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return hex(a, b);
}
export function disc(c, n) { const o = []; for (let q = -n; q <= n; q++) for (let r = Math.max(-n, -q - n); r <= Math.min(n, -q + n); r++) o.push(hex(qOf(c) + q, rOf(c) + r)); return o; }
// the hexes a straight line goes through, both ends left out. side: which way to lean where it runs exactly along an edge
export function line(a, b, side = 1) {
  const n = dist(a, b), o = [], aq = qOf(a) + 1e-4 * side, ar = rOf(a) + 2e-4 * side, bq = qOf(b) + 1e-4 * side, br = rOf(b) + 2e-4 * side;
  for (let i = 1; i < n; i++) { const t = i / n, q = aq + (bq - aq) * t, r = ar + (br - ar) * t, s = -q - r; let x = Math.round(q), y = Math.round(r); const z = Math.round(s), dx = Math.abs(x - q), dy = Math.abs(y - r), dz = Math.abs(z - s); if (dx > dy && dx > dz) x = -y - z; else if (dy > dz) y = -x - z; o.push(hex(x, y)); }
  return o;
}
export const heading = (a, b) => { const [x, z] = at(a), [u, v] = at(b); return ((Math.round(Math.atan2(v - z, u - x) / (Math.PI / 3)) % 6) + 6) % 6; }; // the nearest of the six ways from a to b
export function dice(seed) { let s = (seed >>> 0) || 1; const f = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return f; }
