import { calmOf } from './chance.js';
import { GEAR } from './gear.js';
import { addMods } from './mods.js';
import { levelFromXp } from './skills.js';

// ---------------------------------------------------------------------------
// PERKS. At certain levels you choose one of three on the map, and it stays.
// They work in the wasteland only. Each of them has two levels.
//
//   STEPS   the levels at which you choose. Somebody who wins four races in ten
//           gets one about every twelve rides, and the last one when roughly
//           three quarters of the game are behind them. There are more perks than
//           steps, so nobody ends up with all of them
//   PERKS   id: { name, by, desc, from, mods, .. }
//             by     what the first level gives, and the second: the whole of it, not on top of
//                    the first. Every number is written down here once. desc, mods and the
//                    flags below all get it from here, so the text cannot say something else
//             desc   (n, was) the sentence for it. was: what it was before, when somebody
//                    is offered the second level
//             from   how many times you must have chosen before this one turns up: the
//                    later ones are new when you get there
//             mods   (n) the same names as town gear and clothes (mods.js, Game.js)
//             bag    more room in your bag (barter.js)
//             crew   more armour for your riders (kitOf in faction.js)
//             drill  per cent more to hit for your riders on foot (brawl/mates.js)
//             foot   it only counts in fights on foot. What those do: brawl/kinds.js. Your rivals on
//                    the road do not learn anything from them (keepup.js)
//             not    gear that does all of it already
//             payMore, fuelLess, wiser and richer are for those that are neither mods nor flags
//   AGAIN   a second level is for a perk you have, and not before you have chosen ten times,
//           for the strongest ones fourteen. From then on one of the three is a second level
//
// Nothing is stored but what you have chosen, a second level as the same id once more: how
// many times you may choose follows from your level. Saves from the time when every level brought
// one have more than that. They keep them, and what is left is spread over the levels still to
// come (early). Whoever chose a perk before there were two levels has the first of it.
// ---------------------------------------------------------------------------
export const STEPS = [3, 8, 12, 15, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 44, 48, 52, 56, 59, 62, 65, 68];
const LAST = STEPS[STEPS.length - 1], MOST = 2; // MOST: levels of one perk
export const AGAIN = (id) => (PERKS[id].from < 9 ? 10 : 14);

const up = (n) => 1 + n / 100, down = (n) => 1 - n / 100;
const no = (was, unit = '%', gap = ' ') => (was == null ? '' : `${gap}instead of ${was}${unit}`), late = (was, unit = '%') => no(was, unit, ', '), hits = (n) => calmOf(0, up(n)); // hits: what more bullet time adds to the chance to hit
const F = 'In fights on foot,';

export const PERKS = {
  tailgater: { name: 'TAILGATER', from: 0, by: [15, 28], mods: (n) => ({ draft: up(n) }), desc: (n, was) => `The slipstream behind another bike pulls you ${n}% harder${no(was)}.` },
  deadeye: { name: 'DEADEYE', from: 0, by: [8, 14], mods: (n) => ({ gunCd: down(n) }), desc: (n, was) => `All your guns fire ${n}% faster${no(was)}.` },
  ironhide: { name: 'IRONHIDE', from: 0, by: [7, 13], mods: (n) => ({ armour: down(n) }), desc: (n, was) => `Hits and rocket blasts stun you for ${n}% less time${no(was)}.` },
  deadmans: { name: 'DEAD MAN’S THROTTLE', from: 0, by: [15, 28], mods: (n) => ({ selfStun: down(n) }), desc: (n, was) => `When another rider shoots you, you are stunned for ${n}% less time${no(was)}.` },
  scraprat: { name: 'TAPE RAT', from: 0, by: [10, 20], desc: (n, was) => `You earn ${n}% more tape${no(was)}.` },
  coldfocus: { name: 'COLD FOCUS', from: 0, by: [12, 24], mods: (n) => ({ focus: up(n) }), desc: (n, was) => `You have ${n}% more bullet time${no(was)}, and you hit ${hits(n)}% more often${was == null ? '' : no(hits(was))}.` },
  leadwrist: { name: 'LEAD WRIST', from: 0, by: [8, 16], mods: (n) => ({ gunStun: up(n) }), desc: (n, was) => `The riders you hit are stunned for ${n}% longer${no(was)}.` },
  wastelander: { name: 'WASTELANDER', from: 0, by: [10, 18], desc: (n, was) => `Every ride costs ${n}% less fuel${no(was)}.` },
  latebraker: { name: 'LATE BRAKER', from: 0, by: [4, 8], mods: (n) => ({ brake: up(n) }), desc: (n, was) => `Your brakes are ${n}% stronger${no(was)}.` },
  thickskin: { name: 'THICK SKIN', from: 0, by: [8, 15], mods: (n) => ({ life: n }), desc: (n, was) => `You have ${n} more life${no(was, '')}, on the road and in fights on foot.` },
  quickcharge: { name: 'QUICK CHARGE', from: 0, by: [6, 11], mods: (n) => ({ recharge: up(n) }), desc: (n, was) => `Your guns recharge ${n}% faster${no(was)}.` },

  lightbody: { name: 'LIGHT BODY', from: 4, by: [2, 4], mods: (n) => ({ lean: up(n) }), desc: (n, was) => `The bike leans into corners ${n}% faster${no(was)}. In fights on foot you are harder to hit.` },
  dirtrider: { name: 'DIRT RIDER', from: 4, by: [3, 6], mods: (n) => ({ dirt: up(n) }), desc: (n, was) => `You have ${n}% more grip on dirt${no(was)}.` },
  rainrider: { name: 'RAIN RIDER', from: 4, by: [3, 6], mods: (n) => ({ rain: up(n) }), not: 'stormtyres', desc: (n, was) => `You have ${n}% more grip in the rain${no(was)}.` },
  fieldrepairs: { name: 'FIELD REPAIRS', from: 4, by: [[6, 10], [12, 20]], mods: ([a, b]) => ({ wait: down(a), mend: up(b) }), desc: ([a, b], was = []) => `Your armour starts mending ${a}% sooner${no(was[0])}, and mends ${b}% faster${no(was[1])}.` },
  packmule: { name: 'PACK MULE', from: 4, by: [4, 8], bag: 1, desc: (n, was) => `Your bag holds ${n} more things${no(was, '')}.` },
  lowprofile: { name: 'LOW PROFILE', from: 4, by: [8, 15], mods: (n) => ({ skyfire: down(n) }), desc: (n, was) => `Rockets are fired at the road ${n}% less often${no(was)}.` },
  deepcharge: { name: 'DEEP CHARGE', from: 4, by: [8, 15], mods: (n) => ({ charge: up(n) }), desc: (n, was) => `Your guns hold ${n}% more charge${no(was)}.` },

  hardlaunch: { name: 'HARD LAUNCH', from: 9, by: [1.5, 3], mods: (n) => ({ accel: up(n) }), desc: (n, was) => `Your bike accelerates ${n}% harder${no(was)}.` },
  secondplate: { name: 'SECOND PLATE', from: 9, by: [10, 18], mods: (n) => ({ plate: n }), desc: (n, was) => `You have ${n} more armour${no(was, '')}, on the road and in fights on foot.` },
  wrecker: { name: 'WRECKER', from: 9, by: [10, 20], mods: (n) => ({ breach: up(n) }), desc: (n, was) => `You do ${n}% more damage to trucks, aircraft, rocket towers and bosses${late(was)}.` },
  soundsleeper: { name: 'SOUND SLEEPER', from: 9, by: [2, 4], mods: (n) => ({ grow: n }), desc: (n, was) => `You get another ${n}% of your life back after every ride${late(was)}.` },
  captain: { name: 'CAPTAIN', from: 9, by: [10, 18], crew: 1, desc: (n, was) => `Your riders have ${n} more armour${no(was, '')}, on the road and in fights on foot.` },
  quickfeet: { name: 'QUICK FEET', from: 9, foot: 1, by: [1, 2], mods: (n) => (n > 1 ? { ap: 1 } : { ap1: 1 }), desc: (n, was) => `You have one more action point in ${n > 1 ? 'every' : 'the first'} turn of a fight on foot${was ? ', instead of only in the first' : ''}.` },

  // ---- for the fights on foot, and for melee on the road
  strongarm: { name: 'STRONG ARM', from: 0, by: [8, 16], mods: (n) => ({ brawn: up(n), swing: up(n) }), desc: (n, was) => `Your melee weapons do ${n}% more damage${no(was)}, on the road and in fights on foot.` },
  hotloads: { name: 'HOT LOADS', from: 0, foot: 1, by: [5, 10], mods: (n) => ({ might: up(n) }), desc: (n, was) => `${F} your guns do ${n}% more damage${no(was)}.` },
  longsight: { name: 'LONG SIGHT', from: 0, foot: 1, by: [20, 40], mods: (n) => ({ sight: down(n) }), desc: (n, was) => `${F} distance takes ${n}% less off your chance to hit${late(was)}.` },
  softspots: { name: 'SOFT SPOTS', from: 0, foot: 1, by: [2, 4], mods: (n) => ({ luck: n }), desc: (n, was) => `${F} ${n}% more of your hits do extra damage${late(was)}.` },
  sidestep: { name: 'SIDESTEP', from: 0, foot: 1, by: [2, 4], mods: (n) => ({ duck: n }), desc: (n, was) => `${F} everybody hits you ${n}% less often${no(was)}.` },
  animalsense: { name: 'ANIMAL SENSE', from: 0, foot: 1, by: [10, 20], mods: (n) => ({ tame: down(n) }), desc: (n, was) => `${F} animals do ${n}% less damage to you${late(was)}.` },
  backtothewall: { name: 'BACK TO THE WALL', from: 0, foot: 1, by: [4, 8], mods: (n) => ({ cornered: n }), desc: (n, was) => `${F} you hit ${n}% more often${no(was)} when you have less than half of your life left.` },
  goodhands: { name: 'GOOD HANDS', from: 0, foot: 1, by: [20, 40], mods: (n) => ({ salve: up(n) }), desc: (n, was) => `${F} a bandage gives back ${n}% more life${no(was)}.` },
  goodmemory: { name: 'GOOD MEMORY', from: 0, by: [4, 8], desc: (n, was) => `You get ${n}% more experience${no(was)} for everything you do in the wasteland.` },

  longarm: { name: 'LONG ARM', from: 4, by: [15, 30], mods: (n) => ({ stretch: n / 100 }), desc: (n, was) => `With a melee weapon you reach ${n} cm further on the road${late(was, ' cm')}.` },
  scavenger: { name: 'SCAVENGER', from: 4, foot: 1, by: [20, 40], desc: (n, was) => `People you have beaten in a fight carry ${n}% more that you can take${late(was)}.` },
  closequarters: { name: 'CLOSE QUARTERS', from: 4, foot: 1, by: [30, 60], mods: (n) => ({ close: down(n) }), desc: (n, was) => `${F} an enemy next to you disturbs your aim ${n}% less${no(was)} when you use an SMG or a long gun.` },
  onguard: { name: 'ON GUARD', from: 4, foot: 1, by: [20, 40], mods: (n) => ({ guard: up(n) }), desc: (n, was) => `${F} the action points you keep protect you ${n}% better${no(was)}.` },
  hardcase: { name: 'HARD CASE', from: 4, foot: 1, by: [4, 8], mods: (n) => ({ thick: down(n) }), desc: (n, was) => `${F} you take ${n}% less damage${no(was)}.` },
  anatomy: { name: 'ANATOMY', from: 4, foot: 1, by: [12, 24], mods: (n) => ({ eye: down(n) }), desc: (n, was) => `${F} aiming at the head, an arm or the legs takes ${n}% less off your chance to hit${late(was)}.` },
  hotcoils: { name: 'HOT COILS', from: 4, foot: 1, by: [6, 12], mods: (n) => ({ hot: up(n) }), desc: (n, was) => `${F} your energy guns do ${n}% more damage${no(was)}.` },
  powderhand: { name: 'POWDER HAND', from: 4, foot: 1, by: [12, 24], mods: (n) => ({ blast: up(n) }), desc: (n, was) => `${F} your launchers and your blasting powder do ${n}% more damage${no(was)}.` },
  openbag: { name: 'OPEN BAG', from: 4, foot: 1, by: [1, 2], mods: (n) => ({ pockets: n }), desc: (n, was) => `${F} everything you use from your bag costs ${n} AP less${no(was, '')}.` },

  lighttrigger: { name: 'LIGHT TRIGGER', from: 9, foot: 1, by: [1, 2], mods: (n) => (n > 1 ? { trigger: 1 } : { trigger1: 1 }), desc: (n, was) => `${F} ${n > 1 ? 'every shot' : 'the first shot in each of your turns'} costs 1 AP less${was ? ' instead of only the first in each turn' : ''}, but always at least two.` },
  secondswing: { name: 'SECOND SWING', from: 9, foot: 1, by: [1, 2], mods: (n) => (n > 1 ? { combo: 1 } : { combo1: 1 }), desc: (n, was) => `${F} ${n > 1 ? 'every melee blow' : 'the first melee blow in each of your turns'} costs 1 AP less${was ? ' instead of only the first in each turn' : ''}, but always at least two.` },
  deepwounds: { name: 'DEEP WOUNDS', from: 9, foot: 1, by: [10, 20], mods: (n) => ({ deep: up(n) }), desc: (n, was) => `${F} your hits with extra damage do another ${n}% more${no(was)}.` },
  coldshot: { name: 'COLD SHOT', from: 9, foot: 1, by: [5, 9], mods: (n) => ({ snipe: n }), desc: (n, was) => `${F} ${n}% more of your aimed shots do extra damage${late(was)}.` },
  executioner: { name: 'EXECUTIONER', from: 9, foot: 1, by: [6, 11], mods: (n) => ({ slay: n }), desc: (n, was) => `${F} ${n}% more of your melee hits do extra damage${late(was)}.` },
  sergeant: { name: 'SERGEANT', from: 9, foot: 1, by: [2, 4], drill: 1, desc: (n, was) => `${F} your riders hit ${n}% more often${no(was)}.` },
};
export const PERKS_ALL = Object.keys(PERKS).length, PERKS_MOST = STEPS.length, PERKS_ROAD = PERKS_MOST; // PERKS_ROAD: when you have chosen this many times for the road, your rivals have learned everything you can

// ---- what somebody has
// everything they have chosen, in that order: a second level is the same id once more. Nothing that is not a perk, and never a third
export const choices = (s) => { const n = {}; return (Array.isArray(s?.perks) ? s.perks : []).filter((id) => Object.hasOwn(PERKS, id) && (n[id] = (n[id] || 0) + 1) <= MOST); };
export const perksOf = (s) => [...new Set(choices(s))], levelIn = (s, id) => choices(s).filter((q) => q === id).length; // each of them once, and which level of it: 0, 1 or 2
export const titleOf = (id, level) => `${PERKS[id].name} ${'I'.repeat(level)}`, textOf = (id, level = 1, was = false) => PERKS[id].desc(PERKS[id].by[level - 1], was && level > 1 ? PERKS[id].by[level - 2] : undefined); // was: say what it was before as well
export const modsOf = (id, level) => PERKS[id].mods?.(PERKS[id].by[level - 1]) || {};
const by = (s, id) => PERKS[id].by[levelIn(s, id) - 1] || 0, sum = (s, k) => perksOf(s).reduce((n, id) => n + (PERKS[id][k] ? by(s, id) : 0), 0);
export const perkRoom = (s) => sum(s, 'bag'), perkCrew = (s) => sum(s, 'crew'), perkDrill = (s) => sum(s, 'drill');
export const payMore = (s) => up(by(s, 'scraprat')), fuelLess = (s) => down(by(s, 'wastelander')); // what you are paid, and what a ride takes out of the tank, as a factor
export const wiser = (s, xp) => Math.round(xp * up(by(s, 'goodmemory'))), richer = (s) => up(by(s, 'scavenger')); // experience, and what somebody you beat has on them

// ---- when you choose
// the level at which choice number k comes, counted from 0
function stepOf(s, k) {
  const E = Array.isArray(s?.early) ? s.early : null; if (!E || !(k >= E[0]) || !(E[1] < LAST)) return STEPS[k];
  return Math.min(STEPS[k], Math.ceil(E[1] + ((k - E[0] + 1) * (LAST - E[1])) / (PERKS_MOST - E[0])));
}
export const perksDue = (s) => { const lv = levelFromXp(s.xp); let k = choices(s).length, n = 0; while (k < PERKS_MOST && stepOf(s, k) <= lv) { k++; n++; } return n; }; // how many times you can choose now
export const nextPerk = (s) => { const k = choices(s).length + perksDue(s); return k < PERKS_MOST ? stepOf(s, k) : null; }; // and the level of the one after those
// a save from before, when every level brought one
export function spread(s) {
  const { pendingPerks, ...q } = s, n = choices(q).length, lv = levelFromXp(q.xp);
  return n > STEPS.filter((l) => l <= lv).length ? { ...q, early: [n, lv] } : q;
}

// The three to choose from. The same ones as long as nothing has happened in between, so that closing the page does not
// deal them again, and none of those you saw the last time (saw). One of the three is for the fights on foot and one is not,
// and from the eleventh time on the third is a second level, as long as there are any
export function perkOffer(s) {
  const n = choices(s).length, use = Object.keys(PERKS).filter((id) => { const p = PERKS[id]; return !(p.not && s.gear?.includes(p.not)) && !((p.crew || p.drill) && !s.crew?.length); });
  const fresh = (l, k) => { const q = l.filter((id) => !s.saw?.includes?.(id)); return q.length >= k ? q : l; }, pool = fresh(use.filter((id) => !levelIn(s, id) && n >= PERKS[id].from), 3), more = fresh(use.filter((id) => levelIn(s, id) === 1 && n >= AGAIN(id)), 1), out = [];
  let seed = (Math.floor(s.xp) * 2654435761 + n * 104729 + 7) >>> 0; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; rnd();
  const draw = (from, of = () => true) => { const l = from.filter(of), id = l[Math.floor(rnd() * l.length)]; if (id) { from.splice(from.indexOf(id), 1); out.push(id); } };
  draw(pool, (id) => !PERKS[id].foot); draw(pool, (id) => PERKS[id].foot); draw(more); while (out.length < 3 && pool.length + more.length) draw(pool.length ? pool : more); const k = Math.floor(rnd() * 3); return [...out.slice(k), ...out.slice(0, k)];
}
export const choosePerk = (s, id) => (perksDue(s) > 0 && perkOffer(s).includes(id) ? { perks: [...choices(s), id], saw: perkOffer(s) } : null); // what changes in the save

// what Game gets from the perks and the town gear you own
export function perkMods(perks, gear = []) {
  const s = { perks }, m = [...perksOf(s).map((id) => modsOf(id, levelIn(s, id))), ...gear.map((id) => GEAR[id]?.mods)].reduce(addMods, { draft: 1, gunCd: 1, armour: 1, selfStun: 1, focus: 1, gunStun: 1 });
  m.gear = gear; m.perks = choices(s).filter((id) => !PERKS[id].foot).length; return m; // perks: how many times you have chosen one that counts on the road, for the others to keep up with (keepup.js)
}
