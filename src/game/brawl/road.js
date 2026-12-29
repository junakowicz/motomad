import { bannerIn, heldBy, isGone } from '../powers.js';
import { STANDS, quarryOf } from '../quarry.js';
import { SETTLEMENTS, levelFromXp } from '../rpg.js'; // each way round: only ever used inside functions

// ---------------------------------------------------------------------------
// WHAT MEETS YOU ON THE ROAD. You have finished a leg, the results are written
// down, and somebody is standing in the road between you and the town. This file
// only knows when, where and what: applyLegResult (rpg.js) asks it once a leg,
// and whatever it says is in the save before you see it. What they say, what
// they want and what it does to you is in roadTalk.js and meet.js, which come
// with the screen and not with the menu.
//
//   the save   rpg.road { on, pile, last, seen, was, hits, pass, stood }
//                on     what is waiting for you now: { id, seed, from, to, track }, or null
//                pile   what the last ones left and you have not been through yet (spoils.js)
//                last   legs ridden when somebody last stood there: never twice in a row
//                seen   { id: how often }, was: the last one
//                hits   how many bosses you had beaten or tried when you last looked: the leg after one is quiet
//                pass   the Bailiff has written you a receipt
//                stood  { town: legs ridden } when you last stood up for somebody there (stand.js)
//              Read it through roadOf(): old saves and broken ones come out right.
// ---------------------------------------------------------------------------
export const SHARE = { ours: 0.15, free: 0.2, edge: 0.3, theirs: 0.44 }; // of all the legs you finish there, or near enough. edge: out of one of their towns, into somebody else’s
export const QUIET = 2;      // legs at the beginning of a save on which nobody does
const OFTEN = 1 / 0.75;
export const SPECIAL = 0.3;  // of those: something that happens only once

const whole = (v, most = 1e9) => (Number.isFinite(v) ? Math.min(most, Math.max(0, Math.floor(v))) : 0), obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), nums = (v) => Object.fromEntries(Object.entries(obj(v)).filter(([, n]) => Number.isFinite(n) && n >= 0));
export function roadOf(s) {
  const r = obj(s?.road), on = obj(r.on), good = Object.hasOwn(MEET, on.id) && SETTLEMENTS[on.to] && (on.id !== 'stand' || STANDS.includes(on.to));
  return { on: good ? { id: on.id, seed: whole(on.seed, 1e6) || 1, from: SETTLEMENTS[on.from] ? on.from : on.to, to: on.to, track: typeof on.track === 'string' ? on.track : null } : null, pile: Array.isArray(obj(r.pile).things) ? r.pile : null, last: Number.isFinite(r.last) ? r.last : null, seen: nums(r.seen), was: typeof r.was === 'string' ? r.was : null, hits: Number.isFinite(r.hits) ? r.hits : null, pass: +(r.pass === 1), stood: nums(r.stood) };
}
export const pending = (s) => { const r = roadOf(s); return !!(r.on || r.pile); }; // App.jsx asks before it lets you into a town or on to the map

// ---- what kind of country it is round there. The ground things are laid out by it as well (open.js)
export const LAND = { ember: 'sand', brine: 'salt', pinehollow: 'wood', lastlight: 'grass', oracle: 'stone', highcliff: 'grass', gullport: 'sand', verde: 'green', neon: 'city', gorge: 'stone', kampong: 'green', lowwater: 'ditch', mothercap: 'wood', noon: 'salt', gantry: 'yard', tomorrow: 'yard', monomer: 'yard', marrow: 'bone', bitomer: 'city' };

// ---- who can be there. w: how likely, given x { to, from, land, prey, power, whose, level, mates, s }; once: it only ever happens one time
const beasts = (k, ...lands) => ({ w: (x) => (x.prey === k ? 2.2 : lands.includes(x.land) ? 0.7 : 0) });
export const MEET = {
  chain: { w: (x) => (x.power === 'toll' ? 5 : 0) }, pace: { w: (x) => (x.power === 'red' ? 5 : 0) }, logs: { w: (x) => (x.power === 'cut' ? 5 : 0) },
  strip: { w: () => 1.6 }, cart: { w: () => 1.4 }, iron: { w: (x) => (x.level >= 6 ? 0.9 : 0) }, cloth: { w: (x) => (x.whose === 'ours' ? 4 : 0) },
  pack: beasts('coyote', 'sand', 'wood', 'grass'), rats: beasts('rat', 'city', 'ditch', 'yard'), lizards: beasts('lizard', 'stone', 'green', 'yard'), scorpions: { w: (x) => (x.level < 4 ? 0 : beasts('scorpion', 'salt', 'bone', 'stone').w(x)) },
  stand: { w: () => 0 }, // never by itself: somebody in a town asked you to be there (stand.js)
  // ---- once
  chairs: { once: 1, w: (x) => ['tomorrow', 'monomer', 'marrow', 'bitomer', 'mothercap'].includes(x.to) },
  doorman: { once: 1, w: (x) => obj(obj(x.s.pit).rung).ember >= 4 },
  name: { once: 1, w: (x) => !!x.s.founded && x.power == null },
  courier: { once: 1, w: (x) => x.level >= 3 && ['sand', 'wood', 'grass', 'stone'].includes(x.land) },
  bailiff: { once: 1, w: (x) => !isGone(x.s, 'toll') && (x.power === 'toll' || heldBy(x.s, x.from) === 'toll') },
  twitch: { once: 1, w: (x) => !isGone(x.s, 'red') && x.level >= 4 },
  tree: { once: 1, w: (x) => !isGone(x.s, 'cut') && ['wood', 'grass', 'green'].includes(x.land) },
  carrier: { once: 1, w: (x) => x.level >= 5 && ['salt', 'sand', 'bone', 'stone'].includes(x.land) },
};
export const SPECIALS = Object.keys(MEET).filter((k) => MEET[k].once);

export function around(s, { from, to }) {
  const power = bannerIn(s, to) || heldBy(s, from), whose = s.flags?.[to] ? 'ours' : bannerIn(s, to) ? 'theirs' : heldBy(s, from) ? 'edge' : 'free';
  return { s, to, from, land: LAND[to] || 'sand', prey: quarryOf(to), power: whose === 'ours' ? null : power, whose, level: levelFromXp(s.xp), mates: s.founded ? (s.crew || []).filter((m) => !m.rest && !m.hurt).length : 0 };
}
const bossed = (s) => Object.keys(obj(s.bosses)).length * 1000 + Object.values(nums(s.tries)).reduce((a, b) => a + b, 0);
// not today, whatever the dice say. news: what the results page has to say about the leg (applyLegResult)
export function calm(s, { contract = null, wrecked = false, news = {} }) {
  const r = roadOf(s); return wrecked || s.legsRidden <= QUIET || (r.last != null && s.legsRidden - r.last < 2) || (r.hits != null && r.hits !== bossed(s)) || !!r.on
    || !!(contract && (contract.defend || contract.relicId || contract.partId || contract.trust || contract.power || contract.team)) || !!(news.siege || news.plant || news.echo || (news.arena && news.won)); // somebody is waiting for you already
}
// Called by applyLegResult on its own copy of the save, once everything else has been worked out. OFTEN: it is never two in a row, and about
// a quarter of all legs come right after one, so the dice have to be a little kinder for it to come out as often as SHARE says
export function rollRoad(s, leg, rnd = Math.random) {
  const r = roadOf(s), hits = bossed(s), quiet = calm(s, leg), x = around(s, { from: leg.from, to: leg.to }), f = SHARE[x.whose]; s.road = { ...r, hits };
  if (quiet || rnd() >= f * OFTEN) return null;
  const can = (once) => Object.keys(MEET).filter((k) => !!MEET[k].once === once && !(once && r.seen[k])).map((k) => [k, +MEET[k].w(x) / (!once && r.was === k ? 4 : 1)]).filter(([, w]) => w > 0), one = can(true), all = one.length && Object.keys(r.seen).length && rnd() < SPECIAL ? one : can(false);
  let at = rnd() * all.reduce((a, [, w]) => a + w, 0), id = all[0][0]; for (const [k, w] of all) { id = k; if ((at -= w) < 0) break; }
  s.road = { ...s.road, on: { id, seed: 1 + Math.floor(rnd() * 999999), from: leg.from, to: leg.to, track: leg.track }, last: s.legsRidden, was: id, seen: { ...r.seen, [id]: (r.seen[id] || 0) + 1 } }; return id;
}
