import { KINDS, begin, choose, fought, make, page, ride, rode, stageOf, taleOf } from '../game/hauls.js';
import { RIVALS } from '../game/rivals.js';
import { LOCALS, POWER_RIDERS, WILDCARDS } from '../game/wildcards.js';
import { dice } from '../game/brawl/hex.js';

// ---------------------------------------------------------------------------
// The tab Long hauls, without a screen: which job it is, a road or a fight that is
// over as if somebody had ridden it, and the way to any stage in the middle, with
// everything that would have happened by then. Nothing in here touches the save.
// ---------------------------------------------------------------------------
export const HAUL = { id: 'nan', town: '', legs: 3, seed: 7, who: 1 };
export const jobOf = (h, s = null) => (KINDS.includes(h.id) ? make(h.id, h.town || 'ember', h.seed, { legs: h.legs, s }) : taleOf(h.id));

const WILD = [...WILDCARDS, ...LOCALS, ...POWER_RIDERS], nameOf = (g) => g.name || g.wild?.name || WILD.find((w) => w.id === g.wild)?.name || RIVALS[g.i]?.name;
// how: 'won', 'lost' or 'wreck' -> the state after it. lost: what the road asked for hasn't happened. Some roads can't be lost, only ridden
export function skip(s, how, ctx, r = Math.random, place = 0) { // place: 0 is first
  const o = s.haul.on, st = stageOf(s), as = st.as || 'race', lost = how === 'lost', wreck = how === 'wreck'; if (st.fight) return fought(s, { foes: [], bodies: [], seed: 1 }, { how: lost ? 'lost' : 'won', out: null, used: {}, down: [] }, false);
  const leg = ride(s, ctx), rows = leg.grid.map((g) => ({ name: nameOf(g), side: g.side, id: g.id })), mark = leg.haul.mark, caught = mark && as === 'mark' && how === 'won', me = { name: 'YOU', isPlayer: true, out: wreck };
  if (o.table) { const known = Object.keys(o.table); rows.sort((a, b) => known.includes(b.name) - known.includes(a.name)); }
  if (as === 'escort' && lost) rows.filter((q) => q.side === 'guest').forEach((q) => { q.out = true; }); if (as === 'purge') rows.filter((q) => q.side === 'foe').forEach((q, i) => { q.out = !(lost && !i); }); if (caught) rows.find((q) => q.name === mark.name).out = true;
  const all = [...rows]; all.splice(wreck ? all.length : lost ? (st.top || (as === 'duel' || as === 'parcel' ? 1 : 12)) : as === 'race' && !st.top && !o.table ? 4 : ['race', 'round'].includes(as) ? place : 0, 0, me); all.sort((a, b) => !!a.out - !!b.out); all.forEach((q, i) => { q.pos = i + 1; });
  const L = o.load; return rode(s, leg, all, { ...(as === 'down' && { [st.what]: lost ? 0 : st.n }), life: null, haul: { load: L ? L.n - (r() < 0.5 ? 1 : 0) : null, clock: o.clock ? 25 : null, late: 0, rain: !!st.rain, guest: o.guest ? { life: as === 'escort' && lost ? 0 : 0.45 + r() * 0.5, out: as === 'escort' && lost } : null, mark: mark ? { life: caught ? 0 : mark.life * 0.7, out: !!caught, by: lost ? 60 : 3 } : null } }, false);
}
// from the start to a stage, by whichever way leads there. The straight way first: everything goes well. null: there is none
export function walk(s, T, bike, to, ctx, seed = 5) {
  const first = begin(s, T, { bike, seed, real: false }); if (!to || to === T.start) return first; const r = dice(seed), end = performance.now() + 1500;
  for (let k = 0; k < 900 && performance.now() < end; k++) {
    let q = first; const well = k < 60 ? 1 : 0.7;
    for (let i = 0; i < 40 && !q.haul.on.over; i++) { const go = page(q).opts.filter((p) => !p.locked && p.key !== 'quit' && !/^(use|heal)/.test(p.key)), p = go[Math.floor(r() * go.length)]; if (!p) break; q = ['ride', 'fight'].includes(p.key) ? skip(q, r() < well ? 'won' : r() < 0.7 ? 'lost' : 'wreck', ctx, r, well < 1 ? Math.floor(r() * 3) : 0) : choose(q, p.key, false); if (!q) break; if (q.haul.on.at === to && (!q.haul.on.over || T.stages[to].end !== undefined)) return q; }
  }
  return null;
}
