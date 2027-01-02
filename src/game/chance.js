import { ARM_IDS, EASE, HIT } from './skills.js';

// ---------------------------------------------------------------------------
// The chance to hit somebody, on the road. It is put together like the one in the
// fights on foot (odds() in brawl/rules.js), with the same words and the same numbers
// wherever both know the same thing:
//   AIM     where everybody begins
//   the skill for this kind of weapon, HIT per cent a level (skills.js)
//   FOCUS   EASE per cent a level, for every weapon, and more from gear, clothes and perks
// and then what there is only on a road: metres instead of hexes, CLOSE for whoever goes
// right up to them, a bike that leans, bullet time. You still have to point at somebody. This decides what comes of it.
//
// A round that misses strikes their bike (METAL of them) or goes past. Nothing in here knows
// about pictures, the save or the race: whoever asks says how it is. What is checked about
// it, and how it compares with the cones there were before: node .chance-run.mjs
// ---------------------------------------------------------------------------
export const AIM = 30, LOW = 5, TOP = 95, GEAR = 24; // GEAR: what twice the bullet time from gear, clothes and perks would be worth
export const calmOf = (level = 0, focus = 1) => Math.round(EASE * level + (focus - 1) * GEAR); // level: of the FOCUS skill, focus: mods.focus
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---- how well the others aim, on the road and on foot. All their numbers are those of people who have learned all they ever will (SURE),
// and sharp() says how much of that there is in an area (SHARP). NORM is how well somebody aims who is at home there, which is homeSide()
// in brawl/home.js: node .chance-run.mjs holds them together. Nobody ever aims worse than people there do because you have learned little.
// Once you have learned more than they have, they come after you by half (EYE), so a lesson is always worth its points
export const NORM = [AIM, AIM, 48, 60, 70, 78, 84], SHARP = [0.46, 0.46, 0.66, 0.8, 0.92, 1, 1], SURE = 72, EYE = 0.5;
export const sharp = (area = 1, yours = 0, S = SHARP) => Math.min(1, S[area] + (EYE * Math.max(0, yours - NORM[area])) / SURE);
// On foot people in the first area aim as well as you do there, and have little life (SLIGHT): with both sides missing a lot a fight would take twenty rounds
export const AFOOT = [0.55, 0.55, 0.69, 0.81, 0.92, 1, 1], sharpAfoot = (area, yours = 0) => sharp(area, yours, AFOOT);
// people of the first areas have less life and armour on foot: where every other round misses, a fight would take twice as long
export const SLIGHT = [1, 0.55, 0.8, 0.92, 1, 1, 1];
export function slight(f, area) { const k = SLIGHT[area] || 1; if (k < 1) for (const q of ['hp', 'hpMax', 'armor', 'armorMax', 'limb']) f[q] = Math.round(f[q] * k); return f; }
export const bestAim = (skills, calm = 0) => Math.min(TOP, AIM + HIT * Math.max(0, ...ARM_IDS.map((k) => skills?.[k] || 0)) + Math.max(0, calm)); // with the kind of weapon you know best
// whatever makes a shot harder takes its full number from somebody who has learned everything, and as much less as the others hit less:
// it costs everybody the same share of their hits. What makes one easier adds the same for all. What is more than a whole aim (SURE)
// counts in full for everybody, or somebody who has learned more would hit less often from very far away
export const shareOf = (eye) => Math.min(1, Math.max(0, eye) / SURE);
// and on the road everybody stands so much less than their plate and life would say (keepup.js), or nobody of the first areas could be shot off their bike in one race.
// BEAR: in that area. bears(): against somebody who hits as well as you
export const BEAR = [0.46, 0.46, 0.66, 0.8, 0.86, 0.9, 0.92], bears = (yours) => Math.min(1, Math.max(BEAR[1], yours / SURE));
export const learnt = (yours) => Math.min(1, yours / SURE); // your own riders learn it along with you

// near: metres at which a gun is still at its best, drop: per cent for every 10 metres after that.
// A gun whose rounds fly apart (spread in weapons.js) has its own numbers instead, out of how far they do:
// they are what its cone used to do to a rider of that size, so a better mark and a tighter relic are still better from further off
export const REACH = { pistol: { near: 25, drop: 4 }, smg: { near: 20, drop: 5 }, scatter: { near: 12, drop: 7 }, rail: { near: 60, drop: 2.5 }, thumper: { near: 35, drop: 4 } };
const CONE = { off: 400, near: 0.3, drop: 600 }, reach = (base, spread) => (spread ? { off: CONE.off * spread, near: CONE.near / spread, drop: CONE.drop * spread } : REACH[base] || REACH.pistol); // off: what they lose right away
export const METAL = 1 / 3; // of the rounds that miss a rider: on the bike under them, where they only make sparks
export const ROAD = { lean: 12, back: 8, slow: 15, down: 25, close: 10, by: 10, till: 25 }; // leaning all the way over, shooting behind you, bullet time, somebody who has just been hit (on foot: on the ground), and up to `by` metres from them. At `till` there is nothing left of that

export const eased = (list, share) => { const all = list.reduce((n, [, v]) => n - Math.min(0, v), 0), k = all > SURE ? (SURE * share + all - SURE) / all : share; return list.map(([w, v]) => [w, Math.round(v < 0 ? v * k : v)]); }; // [[what, per cent]] -> the same for somebody who aims that well
const sum = (list, extra, share = 1) => { const l = eased([...list, ...extra], share).filter(([, v], i) => !i || v); return { chance: clamp(l.reduce((n, [, v]) => n + v, 0), LOW, TOP), list: l }; };
const road = ({ lean = 0, back = false, slow = false, down = false }) => [['LEANING', -ROAD.lean * clamp((Math.abs(lean) - 0.2) / 0.6, 0, 1)], ['BEHIND YOU', back ? -ROAD.back : 0], ['BULLET TIME', slow ? ROAD.slow : 0], ['STUNNED', down ? ROAD.down : 0]];

// a shot. arm: the level of the skill this gun belongs to, skill: its name, calm: calmOf(), base: what kind of gun, spread: its cone, dist: metres,
// lean: radians either way, back: over the shoulder, slow: in bullet time, down: the target is stunned -> { chance, list: [[what, per cent]] }
export function shotOdds({ aim = AIM, arm = 0, skill = '', calm = 0, base = 'pistol', spread = 0, dist = 0, share = shareOf(aim + HIT * arm + calm), ...now }) {
  const R = reach(base, spread); return sum([['AIM', aim], [skill, HIT * arm], ['FOCUS', calm], ['CLOSE', ROAD.close * clamp((ROAD.till - dist) / (ROAD.till - ROAD.by), 0, 1)], ['SPREAD', -(R.off || 0)], ['FAR', (-Math.max(0, dist - R.near) / 10) * R.drop]], road(now), share);
}
// the number at the sight or beside you, and the one that is rolled: in fives, or it would flicker with every metre
export const inFives = (chance) => Math.round(chance / 5) * 5;

// ---- the other riders. How often they find somebody at so many metres was settled before there was a chance, and for
// those who have learned all there is it stays that: OFTEN. The others find them less often (sharp). Inside it they go by the same sum as you, for somebody who begins at THEIRS, held
// against everybody else who shoots around there. So a rail gun finds you from further off and a scattergun does not,
// one who leans or whose target is stunned does worse or better, and all of them together hit as often as they did.
// good: how much of that they have, and what the area adds to it (aiFire in Game.js), guns: the kinds that are carried there, kind: theirs
const KINDS = Object.keys(REACH), THEIRS = 28, RIDING = [0, 0, 0, 0, 0, 0, 0.26, 0.38, 0.56, 0.69]; // RIDING: how far over they are when they shoot, measured on nine roads
const OFTEN = (dist) => 25.2 * clamp(1.25 - dist / 75, 0.25, 1);
export function theirOdds({ good = 1, guns = KINDS, base = 'pistol', dist = 0, lean = 0, down = false }) {
  const at = (g, now) => Math.max(2, shotOdds({ aim: THEIRS, base: g, dist, share: 1, ...now }).list.reduce((n, [, v]) => n + v, 0)), usual = guns.reduce((n, g) => n + RIDING.reduce((m, l) => m + at(g, { lean: l }), 0), 0) / (guns.length * RIDING.length);
  return Math.min(TOP, (OFTEN(dist) * good * at(base, { lean, down })) / usual);
}
// a blow from the bike. weapon: what this one adds or takes off (melee.js aim)
export const swingOdds = ({ aim = AIM, arm = 0, calm = 0, weapon = 0, ...now }) => sum([['AIM', aim], ['MELEE', HIT * arm], ['FOCUS', calm], ['THIS WEAPON', weapon]], road({ ...now, back: false }), shareOf(aim + HIT * arm + calm));
