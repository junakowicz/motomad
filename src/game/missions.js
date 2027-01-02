// ---------------------------------------------------------------------------
// What to do next, in plain sentences, worked out from the save alone. The
// ledger, the map and the towns all read this; nothing here changes the save
// except pin(), which writes rpg.goal.
//
//   mission  { id, kind, item, name, what, does, who, town, price, left, steps, next }
//     id     'bike:rat', 'gun:laser', 'arm:second', 'talk', 'letter', 'crew', 'flag:noon', 'boss:noon'
//     kind   bike | gun (bolted on) | arm (in the hand) | talk | letter | crew | flag | boss | siege | work (on foot) | haul (several roads in one go)
//     state  flags only: flagState of the town; lost: a road there has to be won back; pays: what an open arena pays
//     left   steps still open; any: one of the steps is enough
//   step     { text, note, state, town, effort, job, ride, key }
//     state  done | next (exactly one while anything is open) | later
//     town   where you have to be for it; ride: { trackId, dest } a leg to win
//     effort what it costs you, roughly in scrap: the cheapest one is suggested
// ---------------------------------------------------------------------------
import { hasLearned, pointsOf } from './skills.js';
import { nextPerk, perkMods } from './perks.js';
import { SETTLEMENTS, ROADS, roadsFrom, levelFromXp, xpForLevel, errand, errandEnds } from './rpg.js';
import { getBike } from './bikes.js';
import { CLOSE, PLAIN, areaOf, behindField, fieldAt, slower } from './regions.js';
import { FRAIL, MARK, armsOf, lasts, standsIn } from './roadguns.js';
import { BIKE_GUNS, LOST, WEAPONS, loadArsenal } from './weapons.js';
import { STATS, inSlot, owns as hangs, wearMods, worn } from './rack.js';
import { loadStyle } from './style.js';
import { lifeOf } from './life.js';
import { addMods } from './mods.js';
import { applyUpgrades, loadCareer, topOf, upgradesOn } from './career.js';
import { PARTS, partDeal } from './parts.js';
import { KEEPERS, jobOf, roadJob } from './keepers.js';
import { wares, folk } from './wares.js';
import { TOWNSFOLK } from './townTalk.js';
import { TRACKS } from './tracks.js';
import { askable, RECRUITS, FOUND_AT, SLOTS, canFound, crewSlots, nextSlotAt, joinDeal, flagState, fastTowns } from './faction.js';
import { arenaState, bossPay } from './bosses.js';
import { GANGS, gangOf, ridesLeft } from './siege.js';
import { POWERS, IDS, waiting, atFork, atMast, canEnd, endsOf, heldBy, isGone, jobNow, owedAt, owedTowns, stateOf } from './powers.js';
import { known, prizeNames } from './brawl/jobs.js';
import { roadOf } from './brawl/road.js';
import { personAt } from './brawl/work.js';
import { howTrust } from './quarry.js';
import { COPIER } from './copy.js';
import { HEALERS } from './healTalk.js';
import { canLearn, freePoints, inPoints } from './skills.js';
import { haulOf, haulsHere } from './haul.js';
import { BAD } from './ops.js';
import { opDeal, waitingFor } from './surgery.js';
import { tape } from './money.js';

// EMBER FLAT -> Ember Flat, for the middle of a sentence; town ids work too
export const cap = (t) => (SETTLEMENTS[t]?.name || t).toLowerCase().replace(/(^|[ -])\p{L}/gu, (c) => c.toUpperCase());
// THE TIN QUEEN needs no second article, and nobody says the small print out loud
export const the = (name) => { const n = name.split(',')[0]; return /^(THE|A|AN) /.test(n) ? n : `the ${n}`; };
export const both = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] || '');
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export const DO = { // deeds as something you go and do
  contracts: (n) => `finish ${many(n, 'contract')}`, hits: (n) => `land ${many(n, 'hit')} on riders`, gunships: (n) => `shoot down ${many(n, 'gunship')}`, launchers: (n) => `destroy ${many(n, 'rocket tower')}`,
  legs: (n) => `ride ${many(n, 'road')}`, top3: (n) => `finish ${many(n, 'race')} in the top three`, kills: (n) => `take out ${many(n, 'rider')}`, wins: (n) => `win ${many(n, 'race')}`,
};
const PAINS = { contracts: 35, hits: 2, gunships: 45, launchers: 20, legs: 18, top3: 25, kills: 25, wins: 40 };
const JOB = { escort: 'You escort one rider, who has to arrive alive.', duel: 'You ride against one rider, alone.', purge: 'You take out a few riders on the road.' };
export const tester = (town) => Object.values(TOWNSFOLK[town] || {}).find((p) => p?.test) || null;
export const owns = () => { const a = loadArsenal(), c = loadCareer(); return { bikes: c.bikes, mounts: a.mounts, owned: a.owned, single: !Object.keys(c.extra || {}).length && !Object.keys(a.extra || {}).length, skills: c.skills, credit: c.credit, had: c.had }; }; // single: one of each thing, nothing copied yet

// shortest way over the roads -> { hops, km, first: the road to take now, roads: all of them }
// Give the flags as well and a road between two towns of ours counts for nothing:
// nobody has to race it. free: how many of those come first.
export function wayTo(from, to, flags = null) {
  const best = { [from]: { km: 0, hops: 0, first: null, roads: [], free: 0 } }, open = [from]; if (from === to) return best[from];
  while (open.length) {
    open.sort((a, b) => best[a].km - best[b].km); const at = open.shift(); if (at === to) return best[at];
    for (const r of roadsFrom(at)) { const q = best[at], own = !!(flags?.[at] && flags[r.dest]), km = q.km + r.km * (own ? 1e-3 : 1); if (best[r.dest] && best[r.dest].km <= km) continue; best[r.dest] = { km, hops: q.hops + (own ? 0 : 1), first: q.first || r, roads: [...q.roads, r], free: own && q.free === q.roads.length ? q.free + 1 : q.free }; if (!open.includes(r.dest)) open.push(r.dest); }
  }
  return { hops: 99, km: 999, first: null, roads: [], free: 0 };
}

const step = (s, o) => { const { hops } = o.town ? wayTo(s.location, o.town, s.flags) : { hops: 0 }; return { note: '', job: null, ride: null, key: null, town: null, done: false, ...o, effort: (o.effort || 0) + hops * 30 }; };
const pays = (s, cost) => Math.max(0, cost - s.scrap) * 1.2 + cost * 0.3, short = (have, need, of) => (have < need ? `You have ${have}${of ? ` ${of}` : ''}.` : '');

// one part, as something to go and do
function partStep(id, s) {
  const p = PARTS[id], d = partDeal(id, s), T = cap(p.town), W = p.who ? cap(folk(p.who).name) : '', X = the(p.name), o = { key: id, town: p.town };
  if (d.own) return step(s, { ...o, done: true, text: `You have ${X}.` });
  const road = p.seen && !d.open && roadJob(id), W2 = p.seen && cap(KEEPERS[id].name); // they want something done on the road first
  if (road && s.asked?.[id]) { // said yes: it hangs at both ends, so the nearer one will do
    const [at, to] = errandEnds(id).sort((a, b) => wayTo(s.location, a, s.flags).km - wayTo(s.location, b, s.flags).km), c = errand(id, s, at);
    return step(s, { ...o, town: at, ride: { trackId: road.on, dest: to }, job: c.type, text: `${c.short.replace(/[A-Z]{2,}/g, cap)} on the road between ${cap(at)} and ${cap(to)}.`, note: `${c.top ? `Finish in the top ${c.top} as well. ` : ''}${W2} pays with ${X}.`, effort: 34 });
  }
  if (road) return step(s, { ...o, text: `Ask ${W2} in ${T} for ${X}.`, note: 'Look for the glint in the town. They want a job done on the road for it.', effort: 38 });
  if (p.seen) return step(s, { ...o, text: d.open ? `Take ${X} from ${cap(KEEPERS[id].name)} in ${T}.` : `Do a job for ${W2} in ${T} to get ${X}.`, note: d.open ? 'You have earned it.' : `Look for the glint in the town. ${jobOf(KEEPERS[id]).title.toLowerCase().replace(/^./, (q) => q.toUpperCase())}, without leaving the town.`, effort: d.open ? 4 : 10 });
  if (p.job) return step(s, { ...o, job: p.job, text: `Take the job in ${T} that pays with ${X}.`, note: JOB[p.job], effort: 34 });
  if (p.trust) return step(s, { ...o, effort: 5, text: d.open ? `${W} in ${T} will give you ${X}.` : `Get ${X} from ${W} in ${T}.`, note: d.open ? 'You only have to ask.' : `Earn the town’s trust first: ${howTrust(p.town)}.` });
  if (d.left) return step(s, { ...o, effort: Math.min(d.left * (PAINS[p.deed[0]] || 30), d.cost ? pays(s, d.cost) : 1e4), text: `Get ${X} from ${W} in ${T}.`, note: `First ${DO[p.deed[0]](p.deed[1])}${d.left < p.deed[1] ? `, ${d.left} to go` : ''}.${d.cost ? ` Or pay ${tape(d.cost)}.` : ''}` });
  if (d.cost) return step(s, { ...o, effort: pays(s, d.cost), text: `Buy ${X} from ${W} in ${T} for ${tape(d.cost)}.`, note: short(s.scrap, d.cost) });
  if (d.fuel) return step(s, { ...o, effort: d.fuel, text: `Swap ${d.fuel} fuel for ${X} with ${W} in ${T}.`, note: short(s.fuel, d.fuel) });
  return step(s, { ...o, text: `${W} in ${T} will give you ${X}.`, note: 'You earned it.' });
}

// sets the states: one step is next, the cheapest of those that can be done now
function mission(m, steps, last = null) {
  const open = steps.filter((q) => !q.done), all = last ? [...steps, last] : steps, now = open.length ? open.reduce((a, b) => (b.effort < a.effort ? b : a)) : last;
  for (const q of all) q.state = q.done ? 'done' : q === now ? 'next' : 'later';
  if (last && last !== now) last.note = ''; // no use counting your scrap before it is time to pay
  return { item: null, does: '', who: null, town: now?.town || null, price: 0, any: false, ...m, steps: all, next: now || null, left: all.filter((q) => !q.done).length };
}

const WHAT = { bike: 'Bike', gun: 'Bike gun', arm: 'Gun' };
// what a bike is good for: the towns without a flag whose roads are too fast for the best one you have, and not for this one with everything done to it
function serves(w, s) {
  if (w.kind !== 'bike' || !s.founded) return ''; const now = fastest(), b = applyUpgrades(getBike(w.id), { engine: topOf('engine'), tires: topOf('tires'), brakes: topOf('brakes') });
  const l = Object.keys(SETTLEMENTS).filter((t) => !s.flags?.[t] && lateAt(t, now) > CLOSE && lateAt(t, b) <= CLOSE).sort((x, y) => areaOf(x) - areaOf(y)); if (!l.length) return '';
  return ` With all upgrades it is fast enough for the roads to ${l.length > 3 ? `${l.slice(0, 3).map(cap).join(', ')} and ${many(l.length - 3, 'more town')}` : both(l.map(cap))}. ${l.length > 1 ? 'They have' : 'It has'} no flag yet.`;
}
const does = (w) => (w.kind === 'bike' ? getBike(w.id).tagline : `${(w.kind === 'gun' ? BIKE_GUNS : LOST)[w.id].does}.${w.kind === 'gun' ? ' It aims by itself.' : ''}`);
export function itemMission(w, s) { // w: a row of wares()
  const W = cap(w.who.name), T = cap(w.town), parts = w.parts.map((p) => partStep(p.id, s));
  const buy = step(s, { town: w.town, key: 'buy', effort: pays(s, w.price), text: `${parts.length ? 'Bring' : 'Take'} ${tape(w.price)} to ${W} in ${T}.`, note: short(s.scrap, w.price) || (parts.length ? '' : 'It needs no parts.') });
  return mission({ id: `${w.kind}:${w.id}`, kind: w.kind, item: w.id, name: w.name, what: WHAT[w.kind], does: does(w) + serves(w, s), who: W, town: w.town, price: w.price }, parts, buy);
}

function talkMission(s, shop) { // nobody has told you anything yet
  const dark = new Set(shop.filter((w) => !w.known && !w.own && !w.sold).map((w) => w.town)); if (!dark.size) return null;
  const town = [...dark].sort((a, b) => wayTo(s.location, a).km - wayTo(s.location, b).km)[0], n = Object.values(TOWNSFOLK[town] || {}).filter((p) => p?.id && !s.met?.[p.id]).length;
  return mission({ id: 'talk', kind: 'talk', name: 'TALK TO PEOPLE', what: 'Free', does: 'The people who sell bikes and guns tell you what they need, and then it is written down here.' },
    [step(s, { key: 'talk', town, text: town === s.location ? `Walk into ${cap(town)} and talk.` : `Ride to ${cap(town)}, walk in and talk.`, note: `${many(n, 'person', 'people')} there ${n === 1 ? 'does' : 'do'} not know you yet.` })]);
}

// the first skill point there ever was, and nobody has said yet what it is for. Whoever has learned something knows
function learnMission(s, own) {
  if (!own.skills || hasLearned(own)) return null; const c = { skills: own.skills, credit: own.credit || 0 }, T = cap(s.location); if (!canLearn(c, s.xp)) return null;
  return mission({ id: 'learn', kind: 'learn', name: 'LEARN A SKILL', what: 'Free', does: 'Every level brings skill points. The healer in each town teaches you a skill for them.' },
    [step(s, { key: 'learn', town: s.location, effort: 5, text: `Walk into ${T} and talk to ${cap(HEALERS[s.location].name)}, under the green cross.`, note: `You have ${inPoints(freePoints(c, s.xp))}.` })]);
}

// somebody of yours needs an operation (ops.js). Any healer can do it, so it is always the one right here
function opMission(s) {
  const l = s.founded ? waitingFor(s) : []; if (!l.length) return null; const T = cap(s.location), W = cap(HEALERS[s.location].name), d = opDeal(s, l[0].id), names = both(l.map((m) => m.name));
  return mission({ id: 'op', kind: 'crew', name: `AN OPERATION FOR ${l.length > 1 ? `${l.length} RIDERS` : l[0].name.toUpperCase()}`, what: 'Crew', does: `${l.length > 1 ? `${names} cannot` : `${names} was ${BAD[l[0].kind]}, and cannot`} ride or fight. A healer in any town can operate and needs one biopolymer mortar for each rider.` },
    [step(s, { key: 'op', town: s.location, effort: 10 + pays(s, d.cost), text: d.why === 'none' ? `${W} in ${T} has no mortar left. Try another town.` : `Talk to ${W} in ${T}, under the green cross.`, note: d.why === 'none' ? '' : `${d.own ? 'You have a mortar. ' : ''}${d.cost ? `The ${l.length > 1 ? 'first ' : ''}operation costs ${tape(d.cost)}.` : 'It costs you nothing.'} ${short(s.scrap, d.cost)}`.trim() })]);
}

function letterMission(s) {
  if (s.founded) return null; const open = canFound(s), need = xpForLevel(FOUND_AT) - s.xp;
  return mission({ id: 'letter', kind: 'letter', name: open ? 'A LETTER FOR YOU' : 'GET NOTICED', what: 'Free', does: open ? 'It came a long way from the south, and it is addressed to you.' : 'At that level Mother Veil hears of you and writes to you. She knows how the towns can be joined again.' },
    [step(s, { key: 'level', done: open, effort: Math.max(0, need) * 0.8, text: open ? 'People know your name.' : `Reach level ${FOUND_AT}.`, note: open ? '' : `${need} XP to go. Every race brings some, and a win brings more.` })],
    step(s, { key: 'letter', text: 'Open the letter.', note: open ? 'It is on the map.' : '' }));
}

export function joinText(id, s) { // what it takes for one of them to come along
  const r = RECRUITS[id], d = joinDeal(id, s), W = cap(r.name), T = cap(r.town), o = { key: id, town: r.town };
  if (d.sorry) return step(s, { ...o, effort: pays(s, d.cost), text: `${W} in ${T} comes back for ${tape(d.cost)}.`, note: d.owes ? 'Somebody else paid for the operation, and wants the money back.' : 'The tape is your apology.' });
  if (d.trust) return step(s, { ...o, effort: 5, text: `Ask ${W} in ${T}.`, note: d.open ? '' : `Earn the town’s trust first: ${howTrust(r.town)}.` });
  if (d.left) return step(s, { ...o, effort: Math.min(d.left * (PAINS[d.deed[0]] || 30), pays(s, d.cost)), text: `Ask ${W} in ${T}.`, note: `First ${DO[d.deed[0]](d.deed[1])}${d.left < d.deed[1] ? `, ${d.left} to go` : ''}. Or pay ${tape(d.cost)}.` });
  return step(s, { ...o, effort: pays(s, d.cost), text: d.cost ? `Ask ${W} in ${T}. It costs ${tape(d.cost)}.` : `Ask ${W} in ${T}.`, note: d.cost ? short(s.scrap, d.cost) : 'You have done what they asked for.' });
}
function crewMission(s) {
  if (!s.founded) return null; const n = s.crew?.length || 0, m = { id: 'crew', kind: 'crew', what: 'Crew', any: true };
  if (n >= crewSlots(s)) {
    const at = nextSlotAt(s); if (!at) return null;
    return mission({ ...m, name: 'A BIGGER CREW', does: 'At certain levels there is room for one more rider in your crew.' }, [step(s, { key: 'level', effort: (xpForLevel(at) - s.xp) * 0.8, text: `Reach level ${at}.`, note: `Then there is room for ${n === 1 ? 'a second' : 'a third'} rider.` })]);
  }
  const free = Object.keys(RECRUITS).filter((id) => askable(s, id) && !s.crew?.some((c) => c.id === id)), met = free.filter((id) => s.met?.[id] || RECRUITS[id].power).map((id) => joinText(id, s)).sort((a, b) => a.effort - b.effort).slice(0, 3);
  if (!met.length) { const town = free.map((id) => RECRUITS[id].town).sort((a, b) => wayTo(s.location, a).km - wayTo(s.location, b).km)[0]; met.push(step(s, { key: 'look', effort: 5, town, text: `Walk into ${cap(town)} and talk to everybody.`, note: 'Somebody there has a bike and would ride with you.' })); }
  return mission({ ...m, name: n ? 'ANOTHER RIDER' : 'YOUR FIRST RIDER', does: met.length > 1 ? 'Your crew has a free place. Any of these riders can take it.' : 'Your crew has a free place.' }, met);
}

// somebody rides with you, and you have one of each thing: there is a machine for that (copy.js)
function copyMission(s, own) {
  if (!own.single || !s.crew?.length || !(own.bikes.some((id) => getBike(id).price) || Object.values(own.mounts).some(Boolean))) return null; const T = cap(COPIER.town);
  return mission({ id: 'copy', kind: 'crew', name: 'COPY YOUR BIKE AND GUN', what: 'Crew', does: 'Your riders can have the same bike and gun as you, if you make a copy for each of them.' },
    [step(s, { key: 'copy', town: COPIER.town, effort: 120, text: s.location === COPIER.town ? `Walk into ${T} and use the copy machine.` : `Ride to ${T} and use the copy machine.`, note: 'A copy costs 3 percent more than the first one did.' })]);
}

const trackName = (id) => TRACKS.find((t) => t.id === id)?.name || id;
// the road a machine took back when it beat you. The arena only opens with all of them won, so whatever is missing after a lost fight is that one
export function lostRoad(s, town) {
  if (!s.tries?.[town] || s.bosses?.[town]) return null; const l = flagState(s, town).legs.find((q) => !q.won); return l ? { trackId: l.trackId, from: l.from, name: trackName(l.trackId) } : null;
}
// seconds you would be behind in a race for a road into this town, on the best bike you have (regions.js), as the map says it. More than CLOSE: then almost anything else comes first
const fastest = (c = loadCareer()) => { let b = null; for (const id of c.bikes) { const q = applyUpgrades(getBike(id), upgradesOn(id, c)); if (!b || slower(q, b, PLAIN) < 0) b = q; } return b; };
export const lateAt = (town, b = fastest()) => behindField(b, town, true, PLAIN);
// What you have on for the guns on that road (roadguns.js): the same sum as in a race (Game.js)
export function armourNow(s, c = loadCareer(), st = loadStyle()) { const m = addMods(perkMods(s.perks || [], s.gear || []), wearMods(st)); return { armour: Math.round(90 + 30 * upgradesOn(c.bikes[0], c).armour + (m.plate || 0)), life: Math.round(100 + (m.life || 0)) }; }
// what they shoot with on the way to this town: the guns of the area, or better ones if your armour stands them (roadguns.js)
export function gunsOn(town, s, on = armourNow(s)) { const a = Math.max(areaOf(town), standsIn(on.armour, on.life)), arms = armsOf(a); return { gun: WEAPONS[arms.at(-1)].name, mark: MARK[a], hits: lasts(a, on.armour, on.life * lifeOf(s).at) }; }
// the next better suit for somebody who wears this one, and the nearest town that sells it. One you have and do not wear comes first
export function betterSuit(s, st = loadStyle()) {
  const plate = (id) => STATS[id]?.plate || 0, has = plate(worn(st).find((id) => id.startsWith('suit:'))), l = inSlot('suit').filter((q) => plate(q.id) >= has + 6), near = (q) => Math.min(...q.towns.map(areaOf));
  const mine = l.filter((q) => hangs(s, q.id)).sort((a, b) => plate(b.id) - plate(a.id))[0]; if (mine) return { suit: mine, own: true, town: null };
  const suit = l.filter((q) => q.towns.length).sort((a, b) => near(a) - near(b) || plate(b.id) - plate(a.id))[0]; return suit ? { suit, own: false, town: [...suit.towns].sort((a, b) => wayTo(s.location, a, s.flags).km - wayTo(s.location, b, s.flags).km)[0] } : null;
}
export const suitHint = (s) => { const b = betterSuit(s); return !b ? '' : b.own ? `Put on ${b.suit.name}, which you have.` : `You can buy better armour in ${b.town === s.location ? 'this town' : cap(b.town)}: ${b.suit.name}.`; };
export function flagMission(town, s) {
  const slow = lateAt(town) > CLOSE, frail = gunsOn(town, s).hits < FRAIL, { bike, lvl } = fieldAt(town, true);
  const f = flagState(s, town), T = cap(town), lost = lostRoad(s, town), took = !f.flag && GANGS[s.fallen?.[town]];
  const legs = f.legs.map((l) => { const name = trackName(l.trackId), F = cap(l.from), back = lost?.trackId === l.trackId; return step(s, { key: l.trackId, done: l.won, town: l.from, ride: { trackId: l.trackId, dest: town }, effort: 40, text: l.won ? `${name}, from ${F}: won.` : `Win ${name}${back ? ' back' : ''}, riding from ${F} to ${T}.`, note: l.won ? '' : `Take the contract for it in ${F}, and come first yourself.` }); });
  return mission({ id: `flag:${town}`, kind: 'flag', name: took ? `TAKE BACK ${SETTLEMENTS[town].name}` : lost ? `WIN BACK ${lost.name}` : `A FLAG FOR ${SETTLEMENTS[town].name}`, lost: !!(lost || took), slow: slow && !f.roads, what: 'Town', does: took ? `${took.name} pulled the flag down and kept one road. Win that road, then plant the flag again.` : lost ? `You lost this road when you lost in the arena of ${T}. Win it again, and the arena opens.` : 'Win every road that leads into the town, in that direction. That opens its arena. Beat the boss there, and you can plant your flag with a mettacap in the ground.' + (slow && !f.roads ? ` The rivals here have bikes as fast as a ${bike.name} with ${lvl} engine upgrade${lvl > 1 ? 's' : ''}, and none of yours is fast enough yet.` : '') + (frail && !f.roads ? ` Their guns are too strong for your armour. ${suitHint(s)}` : ''), state: f, pays: f.roads && !f.boss ? bossPay(s, town).scrap : 0 }, [...legs, ...bannerStep(town, s), pit(town, s)], s.founded && !f.flag ? step(s, { key: 'plant', town, text: `Plant the flag in ${T}.`, note: f.ready ? 'Walk into the town. Everybody is waiting.' : '' }) : null);
}
// somebody else's banner is in the way: beat four of them on any road that touches the town, and then whoever stands under it
function bannerStep(town, s) {
  const id = heldBy(s, town); if (!id) return []; if (owedAt(s, town)) return [step(s, { key: 'banner', town, effort: 30, text: `Take their banner down in ${cap(town)}, in a fight on foot.`, note: s.location === town && !atMast(s, town) ? 'You lost that fight. Ride a road or go to a healer first, and try again.' : `You have won the race for it. ${spoken(id).replace('the', 'The')} are still guarding it.` })]; const near = [town, ...roadsFrom(town).map((r) => r.dest)].sort((a, b) => wayTo(s.location, a, s.flags).km - wayTo(s.location, b, s.flags).km)[0], T = cap(town), roads = roadsFrom(near), road = near === town ? roads[(s.legsRidden || 0) % roads.length] : roads.find((r) => r.dest === town); // the one the job is on
  return [step(s, { key: 'banner', town: near, ride: { trackId: road.trackId, dest: road.dest, raid: town }, effort: 45, text: `Win the banner race for ${T}, then fight for the banner.`, note: `${spoken(id).replace('the', 'The')} hold it. The contract is on the board in ${near === town ? T : `${cap(near)} and in ${T}`}.` })];
}
// one of the three who are against us, from the first talk to the last decision
export const spoken = (id) => POWERS[id].name.split(' ').map((w, i) => (i ? cap(w) : 'the')).join(' ');
export function powerMission(id, s) {
  if (isGone(s, id) && !waiting(s, id)) return null; const P = POWERS[id], q = stateOf(s, id), W = cap(P.from.name), T = cap(P.from.town), o = { town: P.from.town };
  const m = { id: `power:${id}`, kind: 'power', power: id, name: q.on ? `BREAK ${P.name}` : `WHO ARE ${P.name}?`, what: 'Job', does: P.what };
  if (waiting(s, id)) return mission({ ...m, name: `DECIDE ABOUT ${P.lead.name}`, does: `${cap(P.lead.name)} has lost and is waiting for your decision.` }, [step(s, { ...o, key: 'fate', effort: 5, text: `Talk to ${cap(P.lead.name)} in ${T}.`, note: 'Only you can decide what happens now.' })]);
  if (!q.on) return mission(m, [step(s, { ...o, key: 'ask', effort: 12, text: `Talk to ${W} in ${T}.`, note: 'They know this faction well, and they need a rider.' })]);
  const steps = P.jobs.map((k, i) => { const done = i < q.step, [at, to] = endsOf(k.on).sort((a, b) => wayTo(s.location, a, s.flags).km - wayTo(s.location, b, s.flags).km); if (i > q.step || (i === q.step && atFork(s, id))) return null; // what comes after that, nobody knows yet
    return step(s, { key: `job${i}`, done, town: at, ride: done ? null : { trackId: k.on, dest: to }, job: done ? null : 'power', effort: 36, text: done ? `${cap(k.title)}: done.` : `${cap(k.title)}, on the road between ${cap(at)} and ${cap(to)}.`, note: done ? '' : `Job ${i + 1} of ${P.jobs.length}. It is on the board in both towns.` }); }).filter(Boolean);
  if (atFork(s, id)) steps.push(step(s, { ...o, key: 'fork', effort: 5, text: `Talk to ${W} in ${T} about ${the(cap(P.fork.name)).replace(/^The /, 'the ').replace(/^the the/i, 'the')}.`, note: 'You have to make a decision before the next job.' }));
  return mission(m, steps, canEnd(s, id) ? step(s, { ...o, key: 'decide', effort: 5, text: `Go to ${W} in ${T}, and decide.`, note: 'You decide how this ends.' }) : null);
}
// the arena as a step. Nobody says who is in there before the doors are open
function pit(town, s) {
  const { boss, state } = arenaState(s, town), T = cap(town), o = { key: 'arena', town };
  return step(s, state === 'beaten' ? { ...o, done: true, text: `${boss.name} is beaten.` } : state === 'open' ? { ...o, text: `Beat ${boss.name} in ${T}.`, note: boss.hint, effort: 25 } : { ...o, text: `Beat the boss in the arena of ${T}.`, note: 'The arena opens when all the roads are won.', effort: 1e3 });
}
export function bossMission(town, s) {
  const { boss } = arenaState(s, town);
  return mission({ id: `boss:${town}`, kind: 'boss', item: town, name: boss.name, what: 'Arena', does: `${boss.what}. It measures ${boss.size} metres.`, pays: bossPay(s, town).scrap }, [pit(town, s)]);
}
// something that has to be done on foot, for somebody who has told you about it. You get a thing for it and not money (brawl/jobs.js). The ones that are always there come after everything that is only there once
function workMission(j, s) {
  const { town, who } = j, T = cap(town);
  return mission({ id: `work:${j.id}`, kind: 'work', name: j.title, what: 'Job', does: `${cap(who.name)} in ${T} needs help with a fight on foot. You get: ${prizeNames(j.prize)}.` }, [step(s, { key: 'work', town, effort: j.made ? 95 : 75, text: `Ask ${cap(who.name)} in ${T} if they need help.`, note: j.ready ? 'It is a fight on foot, and your crew fights with you.' : 'Ask again after your next ride.' })]);
}
// what you have earned with one of them and had no room for
function keptMission(town, by, l, s) {
  const who = cap(personAt(town, by).name), T = cap(town);
  return mission({ id: `kept:${town}:${by}`, kind: 'work', name: 'KEPT FOR YOU', what: 'Yours', does: `${who} in ${T} is keeping something for you, because your bag was full: ${prizeNames(l.map((k) => ({ kind: 'good', ...k })))}.` }, [step(s, { key: 'kept', town, effort: 60, text: `Pick it up from ${who} in ${T}.`, note: 'Make some room in your bag first.' })]);
}
// jobs over several roads (haul.js). The first of all, and then whatever is told only once and somebody you know is asking for. Their rules may not be here yet
function haulMissions(s) {
  const h = haulOf(s), H = haulsHere(), l = !H ? [] : H.open(s).map((q) => H.told(q, s)).map((t) => { const T = cap(t.town); return mission({ id: t.id, kind: 'haul', haul: t.id.slice(5), name: t.name, what: 'Long haul', does: `${t.does} ${many(t.legs, 'road')} one after the other, and ${t.fights ? many(t.fights, 'fight') : 'no fights'}.${t.brings ? ` You get: ${t.brings}.` : ''}` },
    [step(s, { key: 'haul', town: t.town, effort: 70 + t.legs * 25, text: `Talk to ${t.who} in ${T}.`, note: t.ready ? 'It is on the board there as well.' : t.why })]); });
  if (!h.n && !h.past.length && (s.legsRidden || 0) >= 2) l.unshift(mission({ id: 'haul:first', kind: 'haul', haul: 'first', name: 'A LONG HAUL', what: 'Long haul', does: 'Several roads one after the other, with a page of the story in between and usually a fight on the way. It pays more than riding them one by one.' },
    [step(s, { key: 'haul', town: 'ember', effort: 70, text: s.location === 'ember' ? 'Take the spark plugs to Gullport.' : 'Ride to Ember Flat, and take the spark plugs to Gullport.', note: 'It is on the board, under LONG HAULS: two roads and one easy fight.' })]));
  return l;
}
// a gang is on its way to a town of ours: get next door, and ride in ahead of them
function siegeMission(s) {
  const g = gangOf(s); if (!g) return null; const { town, left } = s.siege, T = cap(town);
  const near = roadsFrom(town).map((r) => [wayTo(s.location, r.dest, s.flags).km, r]).sort((a, b) => a[0] - b[0])[0][1], from = near.dest;
  return mission({ id: 'siege', kind: 'siege', name: `DEFEND ${SETTLEMENTS[town].name}`, lost: true, what: 'Town', does: `${g.name} want this town. ${g.say}` },
    [step(s, { key: 'siege', town: from, ride: { trackId: near.trackId, dest: town }, effort: 5, text: `Win the race from ${cap(from)} to ${T}.`, note: `${ridesLeft(left).replace(/^./, (c) => c.toUpperCase())}. Any road into ${T} will do, and it also counts if one of your riders wins.` })]);
}
export function nextFlag(s) { // the town that is closest to being ours
  const free = Object.keys(SETTLEMENTS).filter((t) => !s.flags?.[t]); if (!free.length) return null;
  const best = fastest(), cost = (t) => { const f = flagState(s, t); const { km } = wayTo(s.location, t, s.flags); return f.ready ? km - 1e3 : (f.need - f.won) * 20 + km * 0.6 + Math.max(0, lateAt(t, best) - CLOSE) * 10; }; // a town where you would lose every race comes late
  return free.map((t) => [cost(t), t]).sort((a, b) => a[0] - b[0])[0][1];
}

// everything open, most useful first
export function missions(s, own = owns()) {
  const shop = wares(s, own.bikes, own.mounts, own.owned), items = shop.filter((w) => w.known && !w.own && !w.sold).map((w) => itemMission(w, s)).sort((a, b) => a.left - b.left || a.price - b.price);
  const lost = Object.keys(SETTLEMENTS).filter((t) => lostRoad(s, t)), us = [siegeMission(s), ...lost.map((t) => flagMission(t, s)), opMission(s), learnMission(s, own), letterMission(s), crewMission(s), copyMission(s, own)], pinned = /^flag:/.test(s.goal || '') ? s.goal.slice(5) : null; // what was taken comes first
  if (s.founded) { const best = nextFlag(s); for (const t of new Set([pinned && SETTLEMENTS[pinned] && !s.flags?.[pinned] ? pinned : null, ...owedTowns(s), best])) if (t && !lost.includes(t)) us.push(flagMission(t, s)); }
  for (const t of Object.keys(SETTLEMENTS)) if (arenaState(s, t).state === 'open' && (s.goal === `boss:${t}` || !us.some((m) => m?.id === `flag:${t}`))) us.push(bossMission(t, s)); // not twice: a flag that is being worked on has the arena among its steps
  for (const id of [...IDS].sort((a, b) => stateOf(s, b).on - stateOf(s, a).on)) { const m = powerMission(id, s); if (m) us.push(m); }
  us.push(...known(s).map((j) => workMission(j, s))); for (const k of new Set(roadOf(s).work.kept.map((q) => `${q.town}:${q.by}`))) { const [t, by] = k.split(':'); us.push(keptMission(t, by, roadOf(s).work.kept.filter((q) => q.town === t && q.by === by), s)); }
  us.push(...haulMissions(s));
  const talk = items.length ? null : talkMission(s, shop);
  return [...us, talk, ...items].filter(Boolean);
}
const hot = (m) => (m.kind === 'letter' && m.left === 1) || (m.kind === 'flag' && m.left === 1); // it only has to be opened, or planted
const worth = (m) => (hot(m) ? -1e4 : m.lost ? -200 : m.slow ? 100 : 0) + (m.next?.effort || 0) + (m.any ? 0 : (m.left - 1) * 10) + (m.kind === 'talk' ? -60 : m.kind === 'learn' ? -80 : m.id === 'op' ? -130 : 0);
export const suggest = (list) => (list.length ? list.reduce((a, b) => (worth(b) < worth(a) ? b : a)) : null);
export const pin = (s, id) => ({ ...s, goal: s.goal === id ? null : id });

// the one thing on the map: what you pinned, or else the cheapest step there is
export function goalOf(s, own = owns(), list = missions(s, own)) {
  const mine = list.find((m) => m.id === s.goal), m = mine || suggest(list); if (!m) return null;
  const town = m.next?.town || null, way = town ? wayTo(s.location, town, s.flags) : null, ride = m.next?.ride, fast = way?.free ? way.roads[way.free - 1].dest : null; // as far as our own roads go, nobody has to race
  return { fast: fastTowns(s).includes(fast) ? fast : null, mission: m, step: m.next, pinned: !!mine, town, here: town === s.location, way: town === s.location ? (ride ? roadsFrom(town).find((r) => r.trackId === ride.trackId) : null) : way?.first || null };
}

// ---- hearsay: one line each, about things nobody has offered you yet ---------------
const HEARD = {
  laser: 'A mechanic in Ember Flat wants to build a gun from the eye of an old furnace.', acid: 'At the salt pans of Brineworks there is an acid that eats through every jar.', ice: 'A boat mechanic in Gullport wants to build a gun from the freezer of a trawler.',
  shock: 'The airliner on Isla Verde has stored the lightning of many storms.', plasma: 'The miners at Gorge Camp have a rock cutter that is too bright to look at.', bees: 'In the ship at Low Water there is a box that has been buzzing for sixty years.',
  mirror: 'One of the mirrors at Noon has stopped following the sun and follows people.', thread: 'The fungus at Mothercap has threads that take hold of people and do not let go quickly.', valet: 'In Tomorrow there is a box that makes new cars stop and park.',
  above: 'At Gantry they talk by radio to a machine in the sky, and it answers.', second: 'There is a gun in Low Water that corrects the aim of whoever fires it.', hush: 'At Noon they have the machine that scared all the birds away from the mirrors.',
  gardener: 'In Mothercap they grow their houses, and there is one barrel that nobody may water.', yesterday: 'A mechanic in Tomorrow keeps a sealed box, and the date on it is wrong.', heavy: 'In a workshop at Gantry, everything on the bench leans the same way.',
  spare: 'In the plant at Monomer there is an artificial arm that waves at people.', cells: 'In Marrow, pieces of the walls go out at night and come back with metal.', cold: 'An office worker in Bitomer keeps an old computer virus in a box, and the box sneezes.',
  growth: 'A bedroom in Monomer is full of foam from wall to wall. It was one spoonful.', nerve: 'Two people in Marrow are joined by one nerve. When one stubs a toe, both of them feel it.', learner: 'There is a gun in Bitomer that learns more about a rider with every hit.',
};
export function rumours(s, own = owns()) {
  return wares(s, own.bikes, own.mounts, own.owned).filter((w) => !w.known && !w.own && !w.sold).map((w) => ({ id: `${w.kind}:${w.id}`, kind: w.kind, km: wayTo(s.location, w.town).km, text: w.kind === 'bike' ? getBike(w.id).clue : HEARD[w.id] })).sort((a, b) => a.km - b.km);
}

// what a level brings, for the bar on the faction page
export function levelBrings(level, s) {
  const slot = SLOTS.indexOf(level), at = nextPerk(s), perk = at !== null && at <= level;
  return level === FOUND_AT ? 'A letter, and room for your first rider' : slot > 0 ? `Room for a ${slot === 1 ? 'second' : 'third'} rider` : `${['', 'A skill point', 'Two skill points', 'Three skill points'][pointsOf(level)]}${perk ? ' and a perk' : ''}`;
}
export const levelOf = (s) => levelFromXp(s.xp), roadsTotal = ROADS.length * 2;
