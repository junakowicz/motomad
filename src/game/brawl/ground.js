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
// ---------------------------------------------------------------------------
export const R = 7;
export const side = (k) => { const c = [DIRS[k % 6][0] * R, DIRS[k % 6][1] * R], [q, r] = DIRS[(k + 2) % 6]; return Array.from({ length: R + 1 }, (_, i) => hex(c[0] + q * i, c[1] + r * i)); }; // the hexes along side k, whose outside is at 30 + 60k degrees
export const gateOf = (k) => { const s = side(k), m = (s.length >> 1) - 1; return [s[m], s[m + 1]]; };

// what can stand in it: how many hexes in a row, and what it does
export const THINGS = {
  box: { n: 2, tall: 1 }, stack: { n: 1, tall: 1 }, sheet: { n: 2, tall: 1 },
  wreck: { n: 3 }, tyres: { n: 1 }, tyrerow: { n: 2 }, block: { n: 2 }, bags: { n: 3, bend: 1 }, crate: { n: 1 }, barrels: { n: 1 }, fuel: { n: 1, fuel: 1 },
};
const LOWS = ['wreck', 'tyres', 'tyrerow', 'block', 'bags', 'crate', 'barrels', 'tyres', 'block'], TALLS = ['box', 'stack', 'sheet'];

export function lay(seed, { gate = 0, tall = 2, low = 5, fuel = 1 } = {}) {
  const rnd = dice(seed * 7919 + 17), all = new Set(disc(hex(0, 0), R)), mine = gateOf(gate), theirs = gateOf(gate + 3), gates = [...mine, ...theirs], used = new Map(), things = [];
  const free = (h) => all.has(h) && !used.has(h), open = () => { // everywhere can be walked to
    const seen = new Set([mine[0]]), q = [mine[0]]; while (q.length) for (const h of round(q.pop())) if (free(h) && !seen.has(h)) { seen.add(h); q.push(h); } return seen.size === all.size - used.size;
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
  for (let i = 0; i < tall; i++) put(TALLS[Math.floor(rnd() * TALLS.length)]); const pick = [...LOWS].sort(() => rnd() - 0.5); for (let i = 0; i < low; i++) put(pick[i % pick.length]); for (let i = 0; i < fuel; i++) put('fuel');
  const tallSet = new Set(), lowSet = new Set(), fuelAt = new Set(); for (const t of things) for (const h of t.hs) { (THINGS[t.kind].tall ? tallSet : lowSet).add(h); if (THINGS[t.kind].fuel) fuelAt.add(h); }
  // where they start: across from you, spread out, nobody on top of anybody
  const inner = theirs.map((h) => next(h, gate + 4)), pool = [...all].filter((h) => free(h) && Math.min(dist(h, theirs[0]), dist(h, theirs[1])) <= 4).sort((a, b) => dist(a, inner[0]) - dist(b, inner[0]) || a - b);
  return { seed, R, gate, all, things, tall: tallSet, low: lowSet, fuel: fuelAt, mine, theirs, gates: new Set(gates), you: mine[0], pool, W };
}
