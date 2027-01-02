import { RECRUITS, crewOf, kitOf, ready } from '../faction.js';
import { lifeOf } from '../life.js';
import { perkDrill } from '../perks.js';
import { gunAt, gunModel } from '../weapons.js';
import { POWER_RIDERS } from '../wildcards.js';
import { dressed } from '../rack.js';
import { bestAim, calmOf, learnt } from '../chance.js';
import { loadCareer } from '../career.js';
import { rider } from './kinds.js';

// ---------------------------------------------------------------------------
// Your riders on foot. Whoever rode the leg with you gets off and stands beside
// you, with the gun they carry (their own pistol, or what you have lent them),
// in the clothes they wear, with the life and the wounds they came with. How they
// fight is the last one of minds.js; the pictures are cast.js's.
//
// They are not you: a little less armour and life, and they aim as well as the
// stars next to their name say and as you have learned to (learnt in chance.js). When they go down they need an
// operation (ops.js). Nobody dies and nobody leaves.
// ---------------------------------------------------------------------------
export const MOST = 3; // beside you
// -> [{ id, name, look, paint, plate, wounds, a }]: a is what rules.js wants, the rest is for the picture. ctx: faction.js
export function matesOf(s, ctx) {
  if (!s?.founded) return []; const c = (ctx?.career || loadCareer()).skills, yours = bestAim(c, calmOf(c?.focus)), life = lifeOf(s), here = new Set(ready(s).map((m) => m.id));
  return crewOf(s).filter((m) => here.has(m.id)).slice(0, MOST).map((m) => { const kit = kitOf(s, m, ctx); return mate(m.id, { gun: kit.gun, mark: kit.gunLvl, plate: kit.plate, worn: kit.worn, dress: m.dress, at: life.fit[m.id] ?? 1, wounds: life.crew[m.id] || [], drill: perkDrill(s), yours }); });
}
export function mate(id, { gun = 'pistol', mark = 1, plate = 0, worn = 0, dress = null, at = 1, wounds = [], drill = 0, yours = 99 } = {}) { // drill: what you have taught them (perks.js), yours: how well you hit
  const r = RECRUITS[id], w = gunAt(gun, mark), k = rider(w, {}, { plate: 0 }), armor = Math.round(45 + 25 * plate + worn), hpMax = 80;
  return { id, name: r.name, look: dressed(r.look, dress), paint: r.paint, plate, wounds, gun: gunModel(gun), mark: w.lvl, a: { ...k, kind: 'mate', id, name: r.name, mind: 'mate', sure: learnt(yours), skill: Math.round((52 + 3 * r.stars) * learnt(yours)) + drill, quick: 6.5, ap: 7, apMax: 7, dodge: 0, hp: Math.max(1, Math.round(hpMax * at)), hpMax, armor, armorMax: armor, limb: 45, bag: {} } };
}
// somebody who happens to be there: a rider with a name (wildcards.js), who starts a little late
export function guest(id, sharp = 1) { const r = POWER_RIDERS.find((q) => q.id === id), base = { smg: 'smg', scatter: 'scatter', rail: 'rail' }[r.gun] || 'pistol', k = rider(gunAt(base, 1), {}, {}); return { id, name: r.name, look: r.look, paint: r.paint, plate: 1, wounds: [], gun: base, mark: 1, guest: 1, a: { ...k, kind: 'mate', id, guest: 1, name: r.name, mind: 'mate', sure: sharp, skill: Math.round((52 + 3 * r.stars) * sharp), quick: 1, ap: 7, apMax: 7, dodge: 0, hp: 80, hpMax: 80, armor: 55, armorMax: 55, limb: 45, bag: {} } }; }
// what the fight left of them, for bodies() in meet.js: f is the Brawl -> { fit: { id: share }, out: [ids], ends: { id: how } }. ends: those who went down with a finishing hit
export const matesAfter = (f) => { const M = f.all.filter((a) => a.i && !a.foe && !a.guest); return { fit: Object.fromEntries(M.map((a) => [a.id, a.out === 'down' ? 0 : a.hp / a.hpMax])), out: M.filter((a) => a.out === 'down').map((a) => a.id), ends: Object.fromEntries(M.filter((a) => a.out === 'down' && a.finish).map((a) => [a.id, a.finish])) }; };
