import { atMast, bannerIn, heldBy, isGone, owedAt } from '../powers.js';
import { STANDS, quarryOf } from '../quarry.js';
import { SETTLEMENTS, levelFromXp } from '../rpg.js'; // each way round: only ever used inside functions
import { areaOf } from '../regions.js';
import { PAST, WHO, pastOf, plan, planOf } from './plan.js';
import { NAMED, folkOf, isRegular, leadsIn } from './regulars.js';
import { isJob, workOf } from './work.js';
import { opOf } from '../ops.js';

// ---------------------------------------------------------------------------
// WHAT MEETS YOU ON THE ROAD. You have finished a leg, the results are written
// down, and somebody is standing in the road between you and the town. This file
// only knows when, where and what: applyLegResult (rpg.js) asks it once a leg,
// and whatever it says is in the save before you see it. What they say, what
// they want and what it does to you is in roadTalk.js and meet.js, which come
// with the screen and not with the menu.
//
//   the save   rpg.road { on, pile, last, row, seen, was, past, hits, pass, stood, done, work }
//                on     what is waiting for you now: { id, seed, from, to, track, plan, job }, or null. plan: plan.js,
//                       only for ANYBODY, whom nobody has written down. job: which one, of the jobs in that town
//                pile   what the last ones left and you have not been through yet (spoils.js)
//                last   legs ridden when somebody last stood there, row: how many legs one after the other: never three
//                seen   { id: how often }, was: the last one, past: the last few plans, so that the next one is another
//                hits   how many bosses you had beaten or tried when you last looked: the leg after one is quiet
//                pass   the Bailiff has written you a receipt
//                stood  { town: legs ridden } when you last stood up for somebody there (stand.js)
//                done   { job: 1 } the ones of JOBS that you have done, and have what they gave you for (jobs.js)
//                work   the fights that people in the towns have for you now (work.js)
//                folk   the people with a name that you have met, and whether you have beaten them for good (regulars.js). on.lead: the one who stands there now
//              Read it through roadOf(): old saves and broken ones come out right.
// ---------------------------------------------------------------------------
export const SHARE = { ours: 0.4, free: 0.63, edge: 0.75, theirs: 0.88 }; // of the legs you finish there on which somebody can be there at all (calm). edge: out of one of their towns, into somebody else’s. Over a whole career that makes 42 of 100 legs, and those are the four numbers to turn for more or fewer (.meets-run.mjs says what comes out)
export const QUIET = 2;      // legs at the beginning of a save on which nobody does
export const SPECIAL = 0.18; // of those: something that happens only once
export const ROW = 2;        // so many legs one after the other can have somebody, and then there is a quiet one

const whole = (v, most = 1e9) => (Number.isFinite(v) ? Math.min(most, Math.max(0, Math.floor(v))) : 0), obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), nums = (v) => Object.fromEntries(Object.entries(obj(v)).filter(([, n]) => Number.isFinite(n) && n >= 0));
export const ANYBODY = 'anybody';
// the ordinary ones were written down once, and somebody may still be standing in front of one of them
const OLD = { chain: 'toll:line:strewn:mixed:chain', pace: 'red:line:strewn:spray:bet', logs: 'cut:line:strewn:pistols:logs', strip: 'pickers:busy:strewn:mixed:wreck', cart: 'guards:line:strewn:mixed:price', iron: 'iron:line:strewn:pistols:guns', cloth: 'flag:line:strewn:mixed:ladder', pack: 'coyotes:line:strewn:teeth:load', rats: 'rats:line:strewn:teeth:bus', lizards: 'lizards:line:strewn:teeth:warm', scorpions: 'scorpions:line:strewn:teeth:camp' };
export function roadOf(s) {
  const r = obj(s?.road), was = obj(r.on), done = nums(r.done), work = workOf(r.work, done), old = typeof was.id === 'string' && Object.hasOwn(OLD, was.id), on = old ? { ...was, id: ANYBODY, plan: OLD[was.id] } : was, last = Number.isFinite(r.last) ? r.last : null, job = on.id === 'job' ? on.job ?? on.to : null; // before there were more of them, a job was called what its town is called
  const good = Object.hasOwn(MEET, on.id) && SETTLEMENTS[on.to] && (on.id !== ANYBODY || !!planOf(on.plan)) && (on.id !== 'stand' || STANDS.includes(on.to)) && (on.id !== 'job' || isJob(work, done, on.to, job)) && (on.id !== 'banner' || !!owedAt(s, on.to));
  return { on: good ? { id: on.id, ...(on.id === ANYBODY && { plan: on.plan, ...(isRegular(on.lead) && { lead: on.lead }) }), ...(job && { job }), seed: whole(on.seed, 1e6) || 1, from: SETTLEMENTS[on.from] ? on.from : on.to, to: on.to, track: typeof on.track === 'string' ? on.track : null } : null, pile: Array.isArray(obj(r.pile).things) ? r.pile : null, last, row: last == null ? 0 : Math.min(ROW, whole(r.row) || 1), past: pastOf(r.past), done, work, seen: nums(r.seen), was: typeof r.was === 'string' ? r.was : null, hits: Number.isFinite(r.hits) ? r.hits : null, pass: +(r.pass === 1), stood: nums(r.stood), folk: folkOf(r.folk) };
}
// in front of the mast: at the end of the race (powers.js, on the leg's own copy of the save), or because you have come back for it
// It is not one of the others: a leg that ends here neither breaks a row nor makes it longer
export function goMast(s, town, from = town, track = null) { const o = owedAt(s, town), r = roadOf(s); if (o) s.road = { ...r, on: { id: 'banner', seed: o.seed, from, to: town, track: track || null }, last: track && r.last === s.legsRidden - 1 ? s.legsRidden : r.last }; return s; }
export const toMast = (s) => (s.location && atMast(s, s.location) && !roadOf(s).on ? goMast({ ...s }, s.location) : null); // -> new state, or null if there is nothing to fight for here, or not today
export const pending = (s) => { const r = roadOf(s); return !!(r.on || r.pile); }; // App.jsx asks before it lets you into a town or on to the map

// ---- what kind of country it is round there. The ground things are laid out by it as well (open.js)
export const LAND = { ember: 'sand', brine: 'salt', pinehollow: 'wood', lastlight: 'grass', oracle: 'stone', highcliff: 'grass', gullport: 'sand', verde: 'green', neon: 'city', gorge: 'stone', kampong: 'green', lowwater: 'ditch', mothercap: 'wood', noon: 'salt', gantry: 'yard', tomorrow: 'yard', monomer: 'yard', marrow: 'bone', bitomer: 'city' };

// ---- who can be there. w: how likely, given x { to, from, land, prey, power, whose, level, mates, s }; once: it only ever happens one time
export const MEET = {
  [ANYBODY]: { w: () => 1 }, // people or animals nobody has written down: plan.js says who, gen.js makes them
  stand: { w: () => 0 },  // never by itself: somebody in a town asked you to be there (stand.js)
  job: { w: () => 0 },    // nor this (jobs.js)
  banner: { w: () => 0 }, // nor this: the banner race is won, and they are standing under it (banner.js)
  // ---- once
  chairs: { once: 1, w: (x) => ['tomorrow', 'monomer', 'marrow', 'bitomer', 'mothercap'].includes(x.to) },
  doorman: { once: 1, w: (x) => obj(obj(x.s.pit).rung).ember >= 4 },
  name: { once: 1, w: (x) => !!x.s.founded && x.power == null },
  courier: { once: 1, w: (x) => x.area >= 2 && ['sand', 'wood', 'grass', 'stone'].includes(x.land) },
  bailiff: { once: 1, w: (x) => !isGone(x.s, 'toll') && (x.power === 'toll' || heldBy(x.s, x.from) === 'toll') },
  twitch: { once: 1, w: (x) => !isGone(x.s, 'red') && x.area >= 3 },
  tree: { once: 1, w: (x) => !isGone(x.s, 'cut') && ['wood', 'grass', 'green'].includes(x.land) },
  carrier: { once: 1, w: (x) => x.area >= 3 && ['salt', 'sand', 'bone', 'stone'].includes(x.land) },
};
export const TOLL = (area) => 3 + 5 * area; // what they want for letting you by: more where there is more
export const SPECIALS = Object.keys(MEET).filter((k) => MEET[k].once);

export function around(s, { from, to }) {
  const power = bannerIn(s, to) || heldBy(s, from), whose = s.flags?.[to] ? 'ours' : bannerIn(s, to) ? 'theirs' : heldBy(s, from) ? 'edge' : 'free';
  return { s, to, from, land: LAND[to] || 'sand', prey: quarryOf(to), power: whose === 'ours' ? null : power, whose, area: areaOf(to), level: levelFromXp(s.xp), mates: s.founded ? (s.crew || []).filter((m) => !m.rest && !m.hurt && !opOf(m)).length : 0 };
}
const bossed = (s) => Object.keys(obj(s.bosses)).length * 1000 + Object.values(nums(s.tries)).reduce((a, b) => a + b, 0);
// not today, whatever the dice say. news: what the results page has to say about the leg (applyLegResult)
export function calm(s, { contract = null, wrecked = false, news = {} }) {
  const r = roadOf(s); return wrecked || s.legsRidden <= QUIET || (r.last != null && s.legsRidden - r.last < 2 && r.row >= ROW) || (r.hits != null && r.hits !== bossed(s)) || !!r.on
    || !!(contract && (contract.defend || contract.relicId || contract.partId || contract.trust || contract.power || contract.team)) || !!(news.siege || news.plant || news.echo || (news.arena && news.won)); // somebody is waiting for you already
}
// somebody with a name, now and then, as long as one is left there who goes with the people on that road, and never with the same kind of people as the last two times -> [id, what kind of people] or null
function named(x, folk, past, rnd) {
  const old = past.slice(0, 2).map((p) => planOf(p)?.who), l = leadsIn(x.to, folk, Object.keys(WHO).filter((k) => WHO[k].w(x) > 0 && !old.includes(k))); if (!l.length || rnd() >= NAMED) return null;
  let at = rnd() * l.reduce((a, [, , w]) => a + w, 0), one = l[0]; for (const q of l) { one = q; if ((at -= q[2]) < 0) break; } return [one[0], one[1][Math.floor(rnd() * one[1].length)]];
}
// Called by applyLegResult on its own copy of the save, once everything else has been worked out
export function rollRoad(s, leg, rnd = Math.random) {
  const r = roadOf(s), hits = bossed(s), quiet = calm(s, leg), x = around(s, { from: leg.from, to: leg.to }), f = SHARE[x.whose]; s.road = { ...r, hits };
  if (quiet || rnd() >= f) return null;
  const can = (once) => Object.keys(MEET).filter((k) => !!MEET[k].once === once && !(once && r.seen[k])).map((k) => [k, +MEET[k].w(x)]).filter(([, w]) => w > 0), one = can(true), all = one.length && Object.keys(r.seen).length && rnd() < SPECIAL ? one : can(false);
  let at = rnd() * all.reduce((a, [, w]) => a + w, 0), id = all[0][0]; for (const [k, w] of all) { id = k; if ((at -= w) < 0) break; }
  const lead = id === ANYBODY ? named(x, r.folk, r.past, rnd) : null, p = id === ANYBODY ? plan(x, r.past, rnd, lead ? { who: lead[1] } : {}) : null, row = r.last === s.legsRidden - 1 ? r.row + 1 : 1;
  s.road = { ...s.road, on: { id, seed: 1 + Math.floor(rnd() * 999999), from: leg.from, to: leg.to, track: leg.track, ...(p && { plan: p }), ...(lead && { lead: lead[0] }) }, last: s.legsRidden, row, was: id, ...(p && { past: [p, ...r.past].slice(0, PAST) }), seen: { ...r.seen, [id]: (r.seen[id] || 0) + 1 } }; return id;
}
