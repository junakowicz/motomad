import { MELEE } from '../melee.js';
import { dist } from './hex.js';

// ---------------------------------------------------------------------------
// How somebody goes down for good. Which way it is follows from what killed them,
// and whether it is shown at all is decided here, by the rules and not by the
// picture, so that the same fight with the same moves always looks the same.
// rules.js asks once, where the killing hit is written down:  o.end = ending(...)
// Nothing in here draws anything (endings.js does) and no dice are used up.
//
//   Not every time, or it wears out: always for the last one standing on either
//   side, because that ends the fight. The others, and you while your riders fight
//   on, when it was a bad hit, or far more than they had left.
//   The same for both sides. Only those with a name of their own in the story go
//   down in the ordinary way, whoever they fight for: they turn up again.
//
// The mark it leaves:  t.finish = 'halves'  (one of ENDS) on whoever went down with
// one, and nothing on anybody who went down in the ordinary way. It is set right
// here, so it follows from the fight and its seed only: WOUNDS, BODIES, the detail
// level and a skipped picture change nothing about it. Nobody on your side dies of
// it. Whoever goes down needs an operation afterwards (ops.js), with one of
// these or without. mates.js matesAfter passes  a.finish  on for each of yours,
// and you yourself are paid for as before (life.js).
// ---------------------------------------------------------------------------
export const ENDS = {
  hole: { name: 'Hole through the chest', by: 'one heavy shot: rail, pistol; a knife, a spear' },
  open: { name: 'Chest torn open', by: 'scattergun, close up' },
  riddled: { name: 'Hit after hit', by: 'automatic, or a scattergun from further away' },
  halves: { name: 'Cut in two', by: 'a rail shot at the legs, now and then any rail shot, the claws of a big scorpion, a machete, a disc saw' },
  apart: { name: 'Torn apart', by: 'rocket, blasting powder, fuel drums' },
  melted: { name: 'Melted', by: 'acid' },
  burnt: { name: 'Burnt', by: 'fire' },
  frozen: { name: 'Frozen and broken', by: 'cold' },
  current: { name: 'Burnt through by current', by: 'shock' },
  iron: { name: 'Struck down', by: 'tyre iron, knuckles, chain, sledgehammer, piston' },
  mauled: { name: 'Pulled down', by: 'teeth' },
};
export const MUCH = 0.45;  // this share of a whole life more than they had left counts as far too much
export const NEAR = 3;     // hexes: a scattergun tears somebody open up to here
export const BIG = 1.8;    // a scorpion of this size cuts, a smaller one stings
const LUCK = 0.3;          // one rail shot in so many that is not aimed at the legs cuts them in two as well
const BURNS = { corrosive: 'melted', incendiary: 'burnt', cryo: 'frozen', shock: 'current' };
const mix = (...L) => { let h = 0x9e3779b9; for (const v of L) { h = Math.imul(h ^ (v | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; } return (h >>> 0) / 4294967296; };

// what it was: type, how ('shot', 'swing' or 'blast'), the gun (base, act, pellets, shots) or what they hit with
// (fist: an id, beast and scale: whose teeth), part: what it was aimed at, far: hexes, u: 0..1 -> one of ENDS
export function endOf({ type = 'kinetic', how = 'shot', base = 'pistol', act = null, pellets = 0, shots = 1, fist = null, beast = null, scale = 1, part = 'body', far = 1, u = 1 } = {}) {
  if (BURNS[type]) return BURNS[type]; if (how === 'blast') return 'apart'; if (how === 'swing') return beast === 'scorpion' ? (scale >= BIG ? 'halves' : 'hole') : beast ? 'mauled' : MELEE[fist]?.end || 'iron';
  if (act === 'shove') return 'open'; if (pellets > 1 || base === 'scatter') return far <= NEAR ? 'open' : 'riddled'; if (shots > 1 || base === 'smg') return 'riddled'; return base === 'rail' && (part === 'leg' || (part === 'body' && u < LUCK)) ? 'halves' : 'hole';
}
// somebody who may be shown like that at all: whoever the story still needs may not
export const may = (t) => !t.who && !t.guest && t.mind !== 'heavy';
// f: the fight, t: who has just gone down, by: whose doing it was, left: the life they had, flesh: what went through -> { k, last, seed } or undefined
export function ending(f, t, { by = null, type = 'kinetic', part = 'body', crit = false, flesh = 0, left = 0 } = {}) {
  if (!may(t)) return undefined; const last = !f.all.some((a) => !a.foe === !t.foe && !a.out), much = flesh - left > t.hpMax * MUCH; if (!last && !crit && !much) return undefined;
  let was = null; for (let i = f.log.length - 1; i >= 0 && !was; i--) if (f.log[i].t !== 'out') was = f.log[i].t; const how = was === 'swing' ? 'swing' : /^(lob|throw|fuel|boom)$/.test(was) ? 'blast' : 'shot', g = by?.gun || {}, beast = by?.beast; if (beast && t.beast) return undefined; // animals among themselves: nobody wants to watch that
  const seed = Math.floor(mix(f.turns, t.i, by?.i ?? 9, t.at, Math.round(flesh * 10)) * 65536), far = by ? Math.max(1, dist(by.at, t.at)) : 9;
  t.end = { k: endOf({ type, how, base: g.base, act: g.act, pellets: g.pellets, shots: g.shots, fist: by?.fist?.id, beast, scale: by?.scale, part, far, u: mix(seed, 5) }), last, seed, ...(part !== 'body' ? { part } : {}), ...(g.base && how === 'shot' ? { base: g.base } : {}) }; t.finish = t.end.k; return t.end;
}
