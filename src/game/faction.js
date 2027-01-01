// ---------------------------------------------------------------------------
// THE UNDERGROWTH: your rank on the road, the riders who follow you, and the
// towns that fly your flag. The faction has one idea. A small brown mushroom,
// the mettacap, grows wherever people share a table, and the other way round.
// You carry it from town to town. Win every road into a town, beat what waits in
// its arena (bosses.js), and it is ours.
//
// Everything here is a pure function of the rpg save (rpg.js):
//   founded   you answered the letter
//   crew      [{ id, bike, gun, mount, plate, trust, hurt, rest, rides, wins }]
//   won       { 'track>town': 1 }  a leg into that town that one of us won
//   flags     { town: 1 }
//   sorry     { id: 1 }  walked out on you; coming back costs SORRY scrap
//             { id: 2 }  you let them go while they needed an operation (ops.js). Somebody else paid for it, and that is OWED
//   goal      what the player pinned in the ledger (missions.js)
// ---------------------------------------------------------------------------
import { dressed, wearMods } from './rack.js';
import { SETTLEMENTS, ROADS, levelFromXp } from './rpg.js'; // each way round: only ever used inside functions
import { getBike } from './bikes.js';
import { bikeCount } from './career.js';
import { BIKE_GUNS, gunCount, handGun, isSpare, sparesOf } from './weapons.js';
import { RIVALS } from './rivals.js';
import { LOCALS, POWER_RIDERS } from './wildcards.js';
import { person } from './physique.js';
import { TOP_RANK } from './siege.js';
import { heldBy, mayJoin, strays } from './powers.js';
import { opOf } from './ops.js';
import { perkCrew } from './perks.js';

export const FACTION = { name: 'THE UNDERGROWTH', cap: 'mettacap', color: 0xd9a441, dark: 0x3a2413 };

// ---- rank ------------------------------------------------------------------
export const RANKS = [[1, 'NEWCOMER'], [2, 'DRIFTER'], [3, 'COURIER'], [5, 'ROAD HAND'], [6, 'OUTRIDER'], [8, 'ROAD CAPTAIN'], [10, 'WARDEN'], [13, 'FAMOUS RIDER'], [16, 'LEGEND OF THE BELT']];
export const FOUND_AT = 3, SLOTS = [3, 6, 10]; // the level that brings the letter, and one more rider at each of these
export function rankOf(xp, ended) { // ended: the whole map was yours once, and nobody takes that name away
  const level = levelFromXp(xp), i = RANKS.findLastIndex((r) => r[0] <= level), up = RANKS[i + 1];
  if (ended) return { level, name: TOP_RANK, next: null };
  return { level, name: RANKS[i][1], next: up ? { level: up[0], name: up[1] } : null };
}
export const crewSlots = (s) => { const l = levelFromXp(s.xp); return SLOTS.filter((n) => n <= l).length; };
export const nextSlotAt = (s) => SLOTS[crewSlots(s)] || null;
export const canFound = (s) => !s.founded && s.legsRidden > 0 && levelFromXp(s.xp) >= FOUND_AT; // a level can come from any race, but nobody writes to a rider who has never been out here
export const foundFaction = (s) => (canFound(s) ? { ...s, founded: 1 } : s);

// ---- the riders you can ask ---------------------------------------------------
// style, stars and tag as in rivals.js. bike is their own old machine, which
// they always have. joins: what it takes, as with parts: scrap, a deed (`or`
// is the scrap that will do instead), or a town that has vouched for you.
const S = (o) => ({ pace: 1.1, dirt: 0, wet: 0, brake: 0.7, exit: 0.9, tight: 0, line: 0.9, weave: 1, slip: 0.03, fade: 0, react: 0.1, tow: 0, block: 0, push: -0.4, hang: 0.9, form: 0.012, ...o });
export const RECRUITS = {
  pip: { name: 'PIP', town: 'ember', tag: 'TOO YOUNG TO BE SCARED', stars: 2, bike: 'mx250', paint: [0x4e7a78, 0xe0c060], joins: { scrap: 50 }, style: S({ pace: 1.12, brake: 0.86, exit: 1, line: 0.8, weave: 1.5, slip: 0.1, react: 0, form: 0.02 }),
    look: person({ who: 'm', build: { tall: 0.88, shoulder: 0.88, chest: [0.78, 0.8], waist: [0.74, 0.76], seat: [0.8, 0.84], arms: 0.68, legs: 0.72, neck: 0.8 }, rider: 0x4e7a78, lid: 'cap', scarf: 0xe0c060, wear: [['feathers', 0x8d8a82]] }) },
  birch: { name: 'BIRCH', town: 'pinehollow', tag: 'LOOKOUT, SHOOTS AT HELICOPTERS', stars: 3, bike: 'mx250', paint: [0x4a5138, 0xc8b890], joins: { trust: 1 }, style: S({ pace: 1.105, dirt: -0.035, brake: 0.66, line: 0.75, weave: 1.1 }),
    look: person({ who: 'w', build: { tall: 1.06, shoulder: 0.94, arms: 0.92, legs: 1.04 }, rider: 0x5c5a44, suit: 'hide', lid: 'cross', braid: 0xc8b890, loose: true, wear: [['antlers'], ['rope']] }) },
  magpie: { name: 'MAGPIE', town: 'gullport', tag: 'STEALS WHAT IS NOT TIED DOWN', stars: 3, bike: 'rat', paint: [0x1e2026, 0xe4e0d6], joins: { scrap: 150 }, style: S({ pace: 1.085, brake: 0.78, tow: 1, line: 1, weave: 0.5, slip: 0.04 }),
    look: person({ who: 'w', build: { tall: 0.94, waist: [0.58, 0.7], arms: 0.7 }, rider: 0x1e2026, suit: 'jacket', lid: 'road', skin: 0x9a6a4a, scarf: 0xe4e0d6, braid: 0x0e0d0c, wear: [['feathers', 0x1a1816], ['chain']] }) },
  flicker: { name: 'FLICKER', town: 'neon', tag: 'HAS NOT SLEPT SINCE SPRING', stars: 4, bike: 'rat', paint: [0x18a0c0, 0xd84a9a], joins: { deed: ['wins', 3], or: 220 }, style: S({ pace: 1.066, dirt: 0.04, brake: 0.86, exit: 1, line: 1.05, weave: 1.2, slip: 0.08, react: 0, form: 0.025, hang: 1 }),
    look: person({ who: 'm', build: { tall: 1.08, shoulder: 0.92, chest: [0.76, 0.76], waist: [0.7, 0.72], seat: [0.78, 0.8], arms: 0.64, legs: 0.68, neck: 0.8 }, rider: 0x23303a, lid: 'road', scarf: 0xd84a9a, wear: [['lamp'], ['aerials']] }) },
  oar: { name: 'AUNTIE OAR', town: 'kampong', tag: 'STEADY AS THE RIVER', stars: 3, bike: 'bob', paint: [0x7a6a3a, 0xa85a30], joins: { trust: 1 }, style: S({ pace: 1.1, dirt: -0.02, wet: -0.05, brake: 0.62, exit: 0.88, line: 0.95, weave: 0.3, slip: 0.005, form: 0.004, hang: 0.6 }),
    look: person({ who: 'w', build: { tall: 0.9, hip: 1.3, waist: [0.9, 0.98], seat: [1.5, 1.4], arms: 1.1, legs: 1.2, belly: 0.01, bust: 0.07 }, rider: 0x4a5a4c, suit: 'robe', lid: 'wrap', scarf: 0xa85a30, wear: [['rope'], ['pots']] }) },
  sluice: { name: 'SLUICE', town: 'lowwater', tag: 'STRONG, SLOW, NEVER FALLS', stars: 3, bike: 'bob', paint: [0x2f5a6a, 0xc07a2a], joins: { deed: ['contracts', 5], or: 220 }, style: S({ pace: 1.1, dirt: -0.03, brake: 0.72, exit: 0.95, line: 0.8, weave: 0.6, slip: 0.01, block: 0.6, push: 0.2, hang: 0.75 }),
    look: person({ who: 'm', build: { tall: 1.1, shoulder: 1.3, hip: 1.1, chest: [1.4, 1.34], waist: [1.24, 1.26], seat: [1.24, 1.2], arms: 1.6, legs: 1.36, neck: 1.4 }, rider: 0x2f3a44, suit: 'hazard', lid: 'miner', wear: [['tyre'], ['tools']] }) },
  ten: { name: 'COUNT TEN', town: 'gantry', tag: 'RESERVE PILOT, COUNTS ALOUD', stars: 4, bike: 'mx250', paint: [0xe4e0d6, 0xd9571a], joins: { scrap: 260 }, style: S({ pace: 1.062, brake: 0.8, exit: 1, line: 1.1, weave: 0.1, slip: 0.005, react: 0, form: 0.004, hang: 0.95 }),
    look: person({ who: 'm', build: { tall: 1.02, chest: [0.94, 0.94], waist: [0.9, 0.92], arms: 0.92, legs: 0.96 }, rider: 0xc8c2b4, suit: 'combat', lid: 'road', wear: [['aerials'], ['grille']] }) },
  seven: { name: 'MODEL SEVEN', town: 'tomorrow', tag: 'ROBOT, STILL UNDER WARRANTY', stars: 5, bike: 'rat', paint: [0xd8dcdc, 0x7ff0d0], joins: { trust: 1 }, robot: true, style: S({ pace: 1.052, wet: 0.03, brake: 0.88, exit: 1, line: 1.12, weave: 0, slip: 0.01, react: 0, form: 0.002, hang: 1 }),
    look: person({ who: 'w', build: { tall: 1.04, waist: [0.6, 0.72], arms: 0.74, legs: 0.96, bust: 0.03 }, rider: 0xd8dcdc, lid: 'road', hump: false }) },
};
// the three who led the others (powers.js), if you gave them another chance and they took it
for (const [id, power, town] of [['quick', 'red', 'kampong'], ['ash', 'cut', 'ember'], ['tally', 'toll', 'brine']]) { const { name, tag, stars, style, look, bike, paint } = POWER_RIDERS.find((r) => r.id === id); RECRUITS[id] = { name, tag, stars, style, look, bike, paint, town, power, joins: { asked: 1 } }; }
export const askable = (s, id) => !RECRUITS[id].power || mayJoin(s, RECRUITS[id].power); // whoever you have heard nothing of is not on any list
export const recruitIn = (town) => Object.keys(RECRUITS).find((id) => RECRUITS[id].town === town && !RECRUITS[id].power) || null;
export const SORRY = 80, OWED = 160, PLATE = [70, 130, 220]; // coming back after a falling-out; armour, a level at a time
export const TRUST = 3;

// a crew entry with everything there is to know about the rider in it
export const crewOf = (s) => (s.crew || []).map((m) => ({ ...RECRUITS[m.id], ...m, own: RECRUITS[m.id].bike, bike: m.bike })).filter((m) => m.name);
export function joinDeal(id, s) { // may you ask, and what for
  const r = RECRUITS[id], owes = s.sorry?.[id] === 2, j = owes ? { scrap: Math.max(OWED, r.joins.scrap || 0) } : s.sorry?.[id] ? { scrap: SORRY } : r.joins, off = s.vouch?.[r.town] ? 0.75 : 1;
  const left = j.deed ? Math.max(0, j.deed[1] - (s.deeds?.[j.deed[0]] || 0)) : 0, full = j.scrap || (left ? j.or : 0) || 0;
  return { inCrew: !!s.crew?.some((m) => m.id === id), founded: !!s.founded, room: (s.crew?.length || 0) < crewSlots(s), needsLevel: nextSlotAt(s), deed: j.deed || null, left, trust: !!j.trust, open: r.power ? mayJoin(s, r.power) : j.trust ? !!s.vouch?.[r.town] : !left, cost: Math.round(full * off), full, sorry: !!s.sorry?.[id], owes };
}
export function hireRider(s, id) { // -> new state, or null
  const d = joinDeal(id, s); if (d.inCrew || !d.founded || !d.room || (!d.open && !d.cost) || s.scrap < d.cost) return null;
  const sorry = { ...s.sorry }; delete sorry[id];
  return { ...s, scrap: s.scrap - d.cost, sorry, crew: [...(s.crew || []), { id, bike: null, gun: null, mount: null, plate: 0, trust: TRUST, hurt: 0, rest: false, rides: 0, wins: 0 }] };
}
export const dropRider = (s, id) => ({ ...s, crew: s.crew.filter((m) => m.id !== id), ...(s.crew.some((m) => m.id === id && opOf(m)) && { sorry: { ...s.sorry, [id]: 2 } }) }); // goes home; what you lent comes back
const edit = (s, id, patch) => ({ ...s, crew: s.crew.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
export const restRider = (s, id, rest) => edit(s, id, { rest });

// ---- who carries what ------------------------------------------------------------
// As many as you have, and most things you have once: more of them come out of the
// machine in Tomorrow (copy.js). You take one first, then your riders in the order
// they joined, and whoever is left over rides their own. slot is
// 'bike' | 'gun' | 'mount'; ctx = { career, arsenal, bikeId } (what you own, wear and ride).
const countOf = (slot, id, { career, arsenal: a }) => (slot === 'gun' && isSpare(id) ? sparesOf(id, a).length : slot === 'bike' ? bikeCount(id, career) : gunCount(`${slot === 'gun' ? 'gun' : 'auto'}:${id}`, a));
const askedFor = (s, slot, id) => (s.crew || []).filter((m) => m[slot] === id && RECRUITS[m.id]).map((m) => m.id);
// -> { n, you, crew: [ids who have one], short: [ids you lent one that you use yourself], free }
export function share(s, slot, id, ctx) {
  const n = countOf(slot, id, ctx), you = n > 0 && id === (slot === 'bike' ? ctx.bikeId : slot === 'gun' ? ctx.arsenal.equipped : ctx.arsenal.mount), all = askedFor(s, slot, id), left = Math.max(0, n - (you ? 1 : 0));
  return { n, you, crew: all.slice(0, left), short: all.slice(left), free: Math.max(0, left - all.length) };
}
export function stock(s, slot, ctx) {
  const { career, arsenal: a } = ctx, ids = slot === 'bike' ? career.bikes : slot === 'gun' ? Object.keys(a.owned).filter((id) => a.owned[id] && handGun(id)) : Object.keys(a.mounts).filter((id) => a.mounts[id] && BIKE_GUNS[id]);
  const spare = slot !== 'gun' ? [] : Object.keys(a.spare || {}).filter((x) => x !== 'pistol' && sparesOf(x, a).length).map((x) => ({ id: `spare:${x}`, name: handGun(x).name, lvl: sparesOf(x, a)[0], spare: true, ...share(s, slot, `spare:${x}`, ctx) })); // everybody has a pistol
  return spare.concat(ids.map((id) => ({ id, name: slot === 'bike' ? getBike(id).name : slot === 'gun' ? handGun(id).name : BIKE_GUNS[id].name, lvl: slot === 'gun' ? a.owned[id] : slot === 'mount' ? a.mounts[id] : 0, ...share(s, slot, id, ctx) })));
}
export function lend(s, id, slot, item, ctx) { // item null = back to their own. A spare goes first; with none left it comes off another rider, never off yourself
  const h = item && share(s, slot, item, ctx); if (item && h.n - (h.you ? 1 : 0) < 1) return null;
  const off = !item || h.free || h.crew.includes(id) ? [] : [h.crew.filter((q) => q !== id).at(-1), ...h.short];
  return { ...s, crew: s.crew.map((m) => (m.id === id ? { ...m, [slot]: item } : off.includes(m.id) ? { ...m, [slot]: null } : m)) };
}
export const dressRider = (s, id, dress) => edit(s, id, { dress });
export const lentCount = (s, slot, id) => askedFor(s, slot, id).length;
export const lentTo = (s, slot, id, n = 1) => { const m = askedFor(s, slot, id)[Math.max(1, n) - 1]; return m ? RECRUITS[m].name : null; }; // who goes without if you use one of your n yourself, for screens that only ask
// Lent is lent: a ride only offers you the guns you still have with you. The pistol always is, and so is whatever you set off with
export const withYou = (s, a) => Object.keys(a.owned).filter((id) => a.owned[id] && handGun(id) && (id === 'pistol' || id === a.equipped || gunCount(`gun:${id}`, a) > lentCount(s, 'gun', id)));
// you take one back, and it stays yours however often you change guns after that. With a spare nobody has to give up theirs
export function takeBack(s, slot, id, a) { const n = gunCount(`${slot === 'mount' ? 'auto' : 'gun'}:${id}`, a), out = n < 1 ? [] : askedFor(s, slot, id).slice(n - 1); return out.length ? { ...s, crew: s.crew.map((m) => (out.includes(m.id) ? { ...m, [slot]: null } : m)) } : s; }
// in your hand, and lent out at the same time: older saves can have that, from when the wheel went through all your guns in a ride
export const notYours = (s, a) => a.equipped !== 'pistol' && !withYou(s, { ...a, equipped: null }).includes(a.equipped);
export const plateCost = (m) => PLATE[m.plate] ?? null;
export function plateRider(s, id) { const m = s.crew.find((q) => q.id === id), c = m && plateCost(m); return c == null || s.scrap < c ? null : edit({ ...s, scrap: s.scrap - c }, id, { plate: m.plate + 1 }); }
// what they really turn up on: something you took back for yourself is not there
export function kitOf(s, m, ctx) {
  const has = (slot) => (m[slot] && share(s, slot, m[slot], ctx).crew.includes(m.id) ? m[slot] : null), a = ctx.arsenal, bike = has('bike'), gun0 = has('gun'), mount = has('mount'), own = isSpare(gun0) ? sparesOf(gun0, a)[share(s, 'gun', gun0, ctx).crew.indexOf(m.id)] : 0, gun = own ? gun0.slice(6) : gun0; // of the spare ones, whoever joined first has the best
  return { bike: bike || RECRUITS[m.id].bike, lent: !!bike, gun: gun || 'pistol', gunLvl: own || (gun ? a.owned[gun] : 1), mount: mount ? { id: mount, lvl: a.mounts[mount] } : null, plate: m.plate, worn: (wearMods(m.dress).plate || 0) + perkCrew(s) }; // of what you dress them in, only the armour counts for them
}

// ---- the grid ----------------------------------------------------------------------
// Everybody in a race except you, in grid order, for Game's `grid` option:
//   { side: 'foe', i }                        a regular, by index in rivals.js
//   { side: 'foe', wild }                     somebody local, by id in wildcards.js
//   { side: 'crew', id, name, tag, stars, style, look, paint, robot, kit }
//   { side: 'guest', id, name, tag, stars, style, look, paint, kit }
// Crew take the places of regulars, so the road never gets busier than it was.
export const ready = (s) => (s.crew || []).filter((m) => !m.rest && !m.hurt && !opOf(m));
export function lineup(s, contract, ctx) {
  const crew = !s.founded || contract?.type === 'duel' ? [] : ready(s).map((m) => { const { name, tag, stars, style, look, paint, robot } = RECRUITS[m.id]; return { side: 'crew', id: m.id, name, tag, stars, style, look: dressed(look, m.dress), paint, robot, kit: kitOf(s, m, ctx) }; });
  const foes = contract?.foes ? [...contract.foes] : RIVALS.map((_, i) => i);
  if (!contract?.foes) { // whoever stays at home today, never the one you are after
    let seed = (s.legsRidden * 2654435761 + 7) >>> 0; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let k = 0; k < crew.length; k++) { const can = foes.filter((i) => i !== contract?.targetIdx); foes.splice(foes.indexOf(can[Math.floor(rnd() * can.length)]), 1); }
  }
  const here = contract?.foes ? [] : [...new Set([...(contract?.wild || []), ...LOCALS.filter((l) => l.roads.includes(ctx.trackId)).map((l) => l.id), ...strays(s, ctx.trackId)])].slice(0, 4), wild = new Map(); // people from round here take a regular's place
  here.forEach((id, k) => { const can = foes.map((_, n) => n).filter((n) => foes[n] !== contract?.targetIdx && !wild.has(n)); if (can.length > 4) wild.set(can[Math.min(can.length - 1, 2 + k * 3 + (s.legsRidden % 2))], id); });
  const friends = [...crew, ...(contract?.guest ? [{ side: 'guest', ...contract.guest }] : [])];
  return [...foes.map((i, n) => (wild.has(n) ? { side: 'foe', wild: wild.get(n) } : typeof i === 'number' ? { side: 'foe', i } : { side: 'foe', wild: i })), ...friends]; // friends start at the back, beside you
}

// ---- flags -------------------------------------------------------------------------
export const legKey = (trackId, dest) => `${trackId}>${dest}`;
export const legsInto = (town) => ROADS.filter((r) => r.a === town || r.b === town).map((r) => ({ trackId: r.trackId, from: r.a === town ? r.b : r.a }));
export function flagState(s, town) {
  const legs = legsInto(town).map((l) => ({ ...l, won: !!s.won?.[legKey(l.trackId, town)] })), won = legs.filter((l) => l.won).length;
  const flag = !!s.flags?.[town], roads = won === legs.length, boss = !!s.bosses?.[town], held = flag ? null : heldBy(s, town); // roads first: they open the arena
  return { flag, legs, won, need: legs.length, roads, boss, held, ready: roads && boss && !flag && !held }; // held: somebody else's banner is in the way
}
export const canPlant = (s) => !!s.founded && flagState(s, s.location).ready;
export function plantFlag(s) { // you have to be standing there. A town that is ours vouches for you and shares its fuel
  if (!canPlant(s)) return null; const again = !!s.fallen?.[s.location], fallen = { ...s.fallen }; delete fallen[s.location]; const xp = s.xp + (again ? 0 : 150);
  return { ...s, xp, fallen, flags: { ...s.flags, [s.location]: 1 }, vouch: { ...s.vouch, [s.location]: 1 } };
}
// Both ends of a road ours: no need to race it any more. Over any number of such
// roads in one go. It pays nothing, costs nothing and is not a ride: jobs, hunts
// and the hurt stay as they are.
export function fastTowns(s) { // -> every town you can be in at once
  const seen = new Set(s.flags?.[s.location] ? [s.location] : []), todo = [...seen];
  while (todo.length) { const t = todo.pop(); for (const l of legsInto(t)) if (s.flags[l.from] && !seen.has(l.from)) { seen.add(l.from); todo.push(l.from); } }
  seen.delete(s.location); return [...seen];
}
export const fastTravel = (s, dest) => (fastTowns(s).includes(dest) ? { ...s, location: dest } : null);
export const flagCount = (s) => Object.keys(s.flags || {}).length;
export const TOWNS_ALL = () => Object.keys(SETTLEMENTS).length;
export const allOurs = (s) => flagCount(s) >= TOWNS_ALL();
export const fuelPrice = (s) => (s.flags?.[s.location] ? 0 : heldBy(s, s.location) ? 7 : 5); // scrap for 10 fuel, and something on top for whoever holds the town

// ---- after a ride ------------------------------------------------------------------
// Called by applyLegResult on its own copy of the save, after s.location moved.
// results rows carry side and id; earned.friendly = { id: { hits, wrecked } } is
// what YOU did to your own. Returns what the results page should say about it.
export function afterLeg(s, { road, contract }, results, earned) {
  const news = { won: false, first: false, legsLeft: null, arena: false, plant: false, crew: [], quit: [] }, me = results.find((r) => r.isPlayer), first = results.find((r) => r.pos === 1 && !r.out);
  if (first && (first.isPlayer || first.side === 'crew')) news.first = first.isPlayer ? 'you' : first.name; // enough to hold a town (siege.js)
  if (first?.isPlayer && contract?.claim) { s.won = { ...s.won, [legKey(road.trackId, road.dest)]: 1 }; news.won = 'you'; } // but a road, and with it the flag, only goes to whoever leads, on the contract for it (roadClaim in rpg.js)
  news.open = !s.won?.[legKey(road.trackId, road.dest)]; // still to be won
  const f = flagState(s, road.dest); news.legsLeft = f.need - f.won; news.arena = f.roads && !f.boss; news.plant = !!s.founded && f.ready;
  const rode = new Map(results.filter((r) => r.side === 'crew').map((r) => [r.id, r])); // the ones who were there
  s.crew = (s.crew || []).map((m) => {
    const r = rode.get(m.id), bad = earned?.friendly?.[m.id]; if (!r) return m.hurt ? { ...m, hurt: m.hurt - 1 } : m;
    const n = { ...m, rides: m.rides + 1, wins: m.wins + (r.pos === 1 ? 1 : 0) };
    if (bad?.wrecked) n.trust -= 2; else if (bad?.hits) n.trust -= 1; else if (!r.out) n.trust = Math.min(TRUST, n.trust + 1);
    if (r.out) n.hurt = 2;
    news.crew.push({ id: m.id, name: RECRUITS[m.id].name, pos: r.pos, out: !!r.out, by: bad?.wrecked ? 'you' : null, hits: bad?.hits || 0, trust: Math.max(0, n.trust), was: m.trust, hurt: n.hurt });
    return n;
  }).filter((m) => { if (m.trust > 0) return true; news.quit.push(RECRUITS[m.id].name); s.sorry = { ...s.sorry, [m.id]: 1 }; return false; });
  void me; void contract; return news;
}

// ---- people who need company (escort jobs) --------------------------------------------
export const GUESTS = [
  { id: 'loam', name: 'BROTHER LOAM', tag: 'CARRIES THE SEEDS', stars: 1, bike: 'rat', paint: [0x6a5a3c, 0xd9a441], look: person({ who: 'm', build: { tall: 0.98, belly: 0.08, waist: [1.3, 1.36], seat: [1.14, 1.1] }, rider: 0x6a5a3c, suit: 'robe', lid: 'open', scarf: 0xd9a441, wear: [['rope']] }) },
  { id: 'thimble', name: 'DR. THIMBLE', tag: 'HAS THE ONLY VACCINE', stars: 2, bike: 'mx250', paint: [0xd6d0c0, 0x9c3527], look: person({ who: 'w', build: { tall: 0.92 }, rider: 0xc0b8a4, suit: 'hazard', lid: 'riot', braid: 0x8a8478, wear: [['tools']] }) },
  { id: 'post', name: 'THE POSTMAN', tag: 'NEVER LOST A LETTER', stars: 2, bike: 'bob', paint: [0x2c3a50, 0xc0a050], look: person({ who: 'm', build: { tall: 1.06, chest: [0.9, 0.9] }, rider: 0x2c3a50, suit: 'jacket', lid: 'cap', skin: 0x6a4630, scarf: 0xc0a050, wear: [['tools']] }) },
  { id: 'gutter', name: 'NAN GUTTER', tag: 'NINETY, AND IN A HURRY', stars: 1, bike: 'mx250', paint: [0x7a3426, 0xe0c060], look: person({ who: 'w', build: { tall: 0.86, waist: [0.8, 0.88] }, rider: 0x7a3426, lid: 'open', braid: 0xc8c4bc, wear: [['pots']] }) },
  { id: 'fuse', name: 'FUSE', tag: 'HAS TO SEE A DOCTOR', stars: 3, bike: 'mx250', paint: [0x3a2628, 0xc8b890], look: person({ who: 'm', build: { tall: 0.98, chest: [0.86, 0.86], waist: [0.78, 0.8], arms: 0.78, legs: 0.82 }, rider: 0x3a2628, suit: 'jacket', lid: 'open', skin: 0x8a5f45 }) },
].map((g) => ({ ...g, style: S({ pace: 1.16, brake: 0.6, exit: 0.8, weave: 0.6, slip: 0.02, push: -1, hang: 0.6 }), kit: { bike: g.bike, lent: false, gun: null, gunLvl: 0, mount: null, plate: 1 } }));
