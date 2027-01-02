import { EASE, HIT } from './skills.js';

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
export const AIM = 66, LOW = 5, TOP = 95, GEAR = 24; // GEAR: what twice the bullet time from gear, clothes and perks would be worth
export const calmOf = (level = 0, focus = 1) => Math.round(EASE * level + (focus - 1) * GEAR); // level: of the FOCUS skill, focus: mods.focus
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// near: metres at which a gun is still at its best, drop: per cent for every 10 metres after that.
// A gun whose rounds fly apart (spread in weapons.js) has its own numbers instead, out of how far they do:
// they are what its cone used to do to a rider of that size, so a better mark and a tighter relic are still better from further off
export const REACH = { pistol: { near: 25, drop: 4 }, smg: { near: 20, drop: 5 }, scatter: { near: 12, drop: 7 }, rail: { near: 60, drop: 2.5 }, thumper: { near: 35, drop: 4 } };
const CONE = { off: 400, near: 0.3, drop: 600 }, reach = (base, spread) => (spread ? { off: CONE.off * spread, near: CONE.near / spread, drop: CONE.drop * spread } : REACH[base] || REACH.pistol); // off: what they lose right away
export const METAL = 1 / 3; // of the rounds that miss a rider: on the bike under them, where they only make sparks
export const ROAD = { lean: 12, back: 8, slow: 15, down: 25, close: 10, by: 10, till: 25 }; // leaning all the way over, shooting behind you, bullet time, somebody who has just been hit (on foot: on the ground), and up to `by` metres from them. At `till` there is nothing left of that

const sum = (list, extra) => { const l = [...list, ...extra].map(([k, v]) => [k, Math.round(v)]).filter(([, v], i) => !i || v); return { chance: clamp(l.reduce((n, [, v]) => n + v, 0), LOW, TOP), list: l }; };
const road = ({ lean = 0, back = false, slow = false, down = false }) => [['LEANING', -ROAD.lean * clamp((Math.abs(lean) - 0.2) / 0.6, 0, 1)], ['BEHIND YOU', back ? -ROAD.back : 0], ['BULLET TIME', slow ? ROAD.slow : 0], ['STUNNED', down ? ROAD.down : 0]];

// a shot. arm: the level of the skill this gun belongs to, skill: its name, calm: calmOf(), base: what kind of gun, spread: its cone, dist: metres,
// lean: radians either way, back: over the shoulder, slow: in bullet time, down: the target is stunned -> { chance, list: [[what, per cent]] }
export function shotOdds({ aim = AIM, arm = 0, skill = '', calm = 0, base = 'pistol', spread = 0, dist = 0, ...now }) {
  const R = reach(base, spread); return sum([['AIM', aim], [skill, HIT * arm], ['FOCUS', calm], ['CLOSE', ROAD.close * clamp((ROAD.till - dist) / (ROAD.till - ROAD.by), 0, 1)], ['SPREAD', -(R.off || 0)], ['FAR', (-Math.max(0, dist - R.near) / 10) * R.drop]], road(now));
}
// the number at the sight or beside you, and the one that is rolled: in fives, or it would flicker with every metre
export const inFives = (chance) => Math.round(chance / 5) * 5;

// ---- the other riders. How often they find somebody at so many metres was settled before there was a chance, and on
// the whole it stays that: OFTEN. Inside it they go by the same sum as you, for somebody who begins at THEIRS, held
// against everybody else who shoots around there. So a rail gun finds you from further off and a scattergun does not,
// one who leans or whose target is stunned does worse or better, and all of them together hit as often as they did.
// good: times better than the first ones you meet, guns: the kinds that are carried there, kind: theirs
const KINDS = Object.keys(REACH), THEIRS = 28, RIDING = [0, 0, 0, 0, 0, 0, 0.26, 0.38, 0.56, 0.69]; // RIDING: how far over they are when they shoot, measured on nine roads
const OFTEN = (dist) => 25.2 * clamp(1.25 - dist / 75, 0.25, 1);
export function theirOdds({ good = 1, guns = KINDS, base = 'pistol', dist = 0, lean = 0, down = false }) {
  const at = (g, now) => Math.max(2, shotOdds({ aim: THEIRS, base: g, dist, ...now }).list.reduce((n, [, v]) => n + v, 0)), usual = guns.reduce((n, g) => n + RIDING.reduce((m, l) => m + at(g, { lean: l }), 0), 0) / (guns.length * RIDING.length);
  return Math.min(TOP, (OFTEN(dist) * good * at(base, { lean, down })) / usual);
}
// a blow from the bike. weapon: what this one adds or takes off (melee.js aim)
export const swingOdds = ({ aim = AIM, arm = 0, calm = 0, weapon = 0, ...now }) => sum([['AIM', aim], ['MELEE', HIT * arm], ['FOCUS', calm], ['THIS WEAPON', weapon]], road({ ...now, back: false }));
