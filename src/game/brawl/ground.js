import { DIRS, W, dice, dist, disc, hex, next, round } from './hex.js';

// ---------------------------------------------------------------------------
// The pit: a six-sided yard with something heavy along every side and a gate in
// two of them, across from each other. You come in through one, they come in
// through the other, and whoever walks out through either is out of the fight.
// What stands inside is dealt out anew by the seed. The rules and the picture
// both read this one description, so what you see is what stops a bullet.
//   tall   nobody sees or shoots over it
//   low    you can shoot over it, and it hides whoever stands right behind it
//   fuel   low, and it goes up when something hits it
//
// open: the same six sides somewhere by a road, with nothing round them (road.js).
// You come from one side and can go back over all of it; they have the other. What
// lies about is what lies about there: open is { lows, talls }, names out of THINGS
//   shape  'bar': something low all the way across the middle, with two ways through
//          'narrow': something tall down both sides, and the road between
//   mid    you are standing in the middle of it when it starts, and not at the edge
// ---------------------------------------------------------------------------
export const R = 7;
export const side = (k) => { const c = [DIRS[k % 6][0] * R, DIRS[k % 6][1] * R], [q, r] = DIRS[(k + 2) % 6]; return Array.from({ length: R + 1 }, (_, i) => hex(c[0] + q * i, c[1] + r * i)); }; // the hexes along side k, whose outside is at 30 + 60k degrees
export const gateOf = (k) => { const s = side(k), m = (s.length >> 1) - 1; return [s[m], s[m + 1]]; };

// what can stand in it: how many hexes in a row, and what it does
export const THINGS = {
  box: { n: 2, tall: 1 }, stack: { n: 1, tall: 1 }, sheet: { n: 2, tall: 1 },
  wreck: { n: 3 }, tyres: { n: 1 }, tyrerow: { n: 2 }, block: { n: 2 }, bags: { n: 3, bend: 1 }, crate: { n: 1 }, barrels: { n: 1 }, fuel: { n: 1, fuel: 1 },
  // out in the open
  rock: { n: 1 }, rocks: { n: 2 }, boulder: { n: 1, tall: 1 }, log: { n: 2 }, trunk: { n: 1, tall: 1 }, stump: { n: 1 }, cart: { n: 2 }, reel: { n: 1 }, growth: { n: 2 },
};
const LOWS = ['wreck', 'tyres', 'tyrerow', 'block', 'bags', 'crate', 'barrels', 'tyres', 'block'], TALLS = ['box', 'stack', 'sheet'];

export function lay(seed, { gate = 0, tall = 2, low = 5, fuel = 1, open: out = null, close = 0, shape = null, mid = 0 } = {}) {
  const rnd = dice(seed * 7919 + 17), all = new Set(disc(hex(0, 0), R)), way = out ? side : gateOf, mine = way(gate), theirs = way(gate + 3), [door, far] = [gateOf(gate), gateOf(gate + 3)], TALL = out?.talls || TALLS, LOW = out?.lows || LOWS, gates = [...mine, ...theirs], used = new Map(), things = [];
  const free = (h) => all.has(h) && !used.has(h), open = () => { // everywhere can be walked to
    const seen = new Set([door[0]]), q = [door[0]]; while (q.length) for (const h of round(q.pop())) if (free(h) && !seen.has(h)) { seen.add(h); q.push(h); } return seen.size === all.size - used.size;
  };
  const put = (kind) => {
    const T = THINGS[kind]; for (let go = 0; go < 60; go++) {
      let h = hex(Math.floor(rnd() * 13) - 6, Math.floor(rnd() * 13) - 6), d = Math.floor(rnd() * 6); const hs = [h];
      for (let i = 1; i < T.n; i++) { if (T.bend && i === T.n - 1) d = (d + 1) % 6; h = next(h, d); hs.push(h); } if (T.bend) d = (d + 5) % 6;
      if (!hs.every(free) || hs.some((x) => dist(x, hex(0, 0)) > R - 1 || gates.some((g) => dist(x, g) < 3) || round(x).some((y) => used.has(y)) || (T.tall && dist(x, hex(0, 0)) < 2))) continue;
      for (const x of hs) used.set(x, T.tall ? 2 : 1); if (!open()) { for (const x of hs) used.delete(x); continue; }
      things.push({ kind, hs, d, turn: Math.floor(rnd() * 1e6) }); return;
    }
  };
  const force = (kind, hs, d) => { if (!hs.every(free)) return; for (const x of hs) used.set(x, THINGS[kind].tall ? 2 : 1); if (!open()) { for (const x of hs) used.delete(x); return; } things.push({ kind, hs, d, turn: Math.floor(rnd() * 1e6) }); }; // where it is meant to be, whatever is next to it
  if (shape === 'bar') { const kinds = LOW.filter((k) => THINGS[k].n < 3 && !THINGS[k].bend && k !== 'barrels'), a = -4 + Math.floor(rnd() * 3), b = 2 + Math.floor(rnd() * 3), row = Math.floor(rnd() * 2) - 1, one = kinds[Math.floor(rnd() * kinds.length)]; for (let q = -6; q <= 6;) { const kind = rnd() < 0.7 ? one : kinds[Math.floor(rnd() * kinds.length)], n = THINGS[kind].n, at = q - Math.ceil(row / 2); if ([a, b].some((g) => g >= q && g < q + n)) { q++; continue; } force(kind, Array.from({ length: n }, (_, i) => hex(at + i, row)), 0); q += n; } }
  if (shape === 'narrow') { const kinds = TALL.filter((k) => THINGS[k].n === 1), one = kinds.length ? kinds : ['boulder']; for (const s of [-1, 1]) for (let z = -4; z <= 4; z += rnd() < 0.72 ? 1 : 2) { const x = s * (4 + (rnd() < 0.4 ? 1 : 0)); force(one[Math.floor(rnd() * one.length)], [hex(Math.round(x - z / 2), z)], 0); } }
  for (let i = 0; i < tall; i++) put(TALL[Math.floor(rnd() * TALL.length)]); const pick = [...LOW].sort(() => rnd() - 0.5); for (let i = 0; i < low; i++) put(pick[i % pick.length]); for (let i = 0; i < fuel; i++) put('fuel');
  const tallSet = new Set(), lowSet = new Set(), fuelAt = new Set(); for (const t of things) for (const h of t.hs) { (THINGS[t.kind].tall ? tallSet : lowSet).add(h); if (THINGS[t.kind].fuel) fuelAt.add(h); }
  // where they start: across from you, spread out, nobody on top of anybody
  const deep = (h, n) => { for (let i = 0; i < n; i++) h = next(h, gate + (i % 2 ? 5 : 4)); return h; }, inner = deep(far[0], 1 + close), pool = [...all].filter((h) => free(h) && Math.min(dist(h, deep(far[0], close)), dist(h, deep(far[1], close))) <= 4).sort((a, b) => dist(a, inner) - dist(b, inner) || a - b);
  const me = mid ? [...all].filter(free).sort((a, b) => dist(a, hex(0, 0)) - dist(b, hex(0, 0)) || a - b)[0] : door[0], beside = [...all].filter((h) => free(h) && h !== me && dist(h, me) <= 4).sort((a, b) => dist(a, me) - dist(b, me) || a - b); // and whoever came with you, round you
  return { seed, R, gate, open: !!out, all, things, tall: tallSet, low: lowSet, fuel: fuelAt, mine, theirs, gates: new Set(gates), you: me, pool, beside, W };
}
