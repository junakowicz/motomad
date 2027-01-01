import { GEAR } from './gear.js';
import { addMods } from './mods.js';
import { levelFromXp } from './skills.js';

// ---------------------------------------------------------------------------
// PERKS. At certain levels you choose one of three on the map, and it stays.
// They work in the wasteland only.
//
//   STEPS   the levels at which you choose. Somebody who wins four races in ten
//           gets one about every twelve rides, and the last one when roughly
//           three quarters of the game are behind them. There are more perks than
//           steps, so nobody ends up with all of them
//   PERKS   id: { name, desc, from, mods, .. }
//             from   how many you must have chosen before this one turns up: the
//                    later ones are new when you get there
//             mods   the same names as town gear and clothes (mods.js, Game.js)
//             bag    more room in your bag (barter.js)
//             crew   more armour for your riders (kitOf in faction.js)
//             not    gear that does all of it already
//             scraprat and wastelander are looked up by name where scrap is paid
//             and fuel is used
//
// Nothing is stored but the perks themselves: how many you may choose follows from
// your level. Saves from the time when every level brought one have more than that.
// They keep them, and what is left is spread over the levels still to come (early).
// ---------------------------------------------------------------------------
export const STEPS = [3, 8, 12, 15, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40];
const LAST = STEPS[STEPS.length - 1];

export const PERKS = {
  tailgater: { name: 'TAILGATER', from: 0, mods: { draft: 1.45 }, desc: 'The slipstream behind another bike pulls you 45% harder.' },
  deadeye: { name: 'DEADEYE', from: 0, mods: { gunCd: 0.78 }, desc: 'All your guns fire 22% faster.' },
  ironhide: { name: 'IRONHIDE', from: 0, mods: { armour: 0.82 }, desc: 'Hits and rocket blasts stun you for 18% less time.' },
  deadmans: { name: 'DEAD MAN’S THROTTLE', from: 0, mods: { selfStun: 0.6 }, desc: 'When another rider shoots you, you are stunned for 40% less time.' },
  scraprat: { name: 'RIVET RAT', from: 0, mods: {}, desc: 'You earn 30% more rivets.' },
  coldfocus: { name: 'COLD FOCUS', from: 0, mods: { focus: 1.35 }, desc: 'You have 35% more bullet time.' },
  leadwrist: { name: 'LEAD WRIST', from: 0, mods: { gunStun: 1.25 }, desc: 'The riders you hit are stunned for 25% longer.' },
  wastelander: { name: 'WASTELANDER', from: 0, mods: {}, desc: 'Every ride costs 25% less fuel.' },
  latebraker: { name: 'LATE BRAKER', from: 0, mods: { brake: 1.12 }, desc: 'Your brakes are 12% stronger.' },
  thickskin: { name: 'THICK SKIN', from: 0, mods: { life: 20 }, desc: 'You have 20 more life, on the road and in fights on foot.' },
  quickcharge: { name: 'QUICK CHARGE', from: 0, mods: { recharge: 1.15 }, desc: 'Your guns recharge 15% faster.' },

  lightbody: { name: 'LIGHT BODY', from: 4, mods: { lean: 1.06 }, desc: 'The bike leans into corners 6% faster. In fights on foot you are harder to hit.' },
  dirtrider: { name: 'DIRT RIDER', from: 4, mods: { dirt: 1.08 }, desc: 'You have 8% more grip on dirt.' },
  rainrider: { name: 'RAIN RIDER', from: 4, mods: { rain: 1.08 }, not: 'stormtyres', desc: 'You have 8% more grip in the rain.' },
  fieldrepairs: { name: 'FIELD REPAIRS', from: 4, mods: { wait: 0.85, mend: 1.25 }, desc: 'Your armour starts mending 15% sooner, and mends 25% faster.' },
  packmule: { name: 'PACK MULE', from: 4, mods: {}, bag: 8, desc: 'Your bag holds 8 more things.' },
  lowprofile: { name: 'LOW PROFILE', from: 4, mods: { skyfire: 0.8 }, desc: 'Rockets are fired at the road 20% less often.' },
  deepcharge: { name: 'DEEP CHARGE', from: 4, mods: { charge: 1.2 }, desc: 'Your guns hold 20% more charge.' },

  hardlaunch: { name: 'HARD LAUNCH', from: 9, mods: { accel: 1.04 }, desc: 'Your bike accelerates 4% harder.' },
  secondplate: { name: 'SECOND PLATE', from: 9, mods: { plate: 25 }, desc: 'You have 25 more armour, on the road and in fights on foot.' },
  wrecker: { name: 'WRECKER', from: 9, mods: { breach: 1.25 }, desc: 'You do 25% more damage to trucks, aircraft, rocket towers and bosses.' },
  soundsleeper: { name: 'SOUND SLEEPER', from: 9, mods: { grow: 6 }, desc: 'You get another 6% of your life back after every ride.' },
  captain: { name: 'CAPTAIN', from: 9, mods: {}, crew: 25, desc: 'Your riders have 25 more armour, on the road and in fights on foot.' },
  quickfeet: { name: 'QUICK FEET', from: 9, mods: { ap: 1 }, desc: 'You have one more action point in every turn of a fight on foot.' },
};
export const PERKS_ALL = Object.keys(PERKS).length, PERKS_MOST = STEPS.length;

export const perksOf = (s) => [...new Set(Array.isArray(s?.perks) ? s.perks : [])].filter((id) => Object.hasOwn(PERKS, id));
const gives = (s, k) => perksOf(s).reduce((n, id) => n + (PERKS[id][k] || 0), 0);
export const perkRoom = (s) => gives(s, 'bag'), perkCrew = (s) => gives(s, 'crew');

// the level at which perk number k comes, counted from 0
function stepOf(s, k) {
  const E = Array.isArray(s?.early) ? s.early : null; if (!E || !(k >= E[0]) || !(E[1] < LAST)) return STEPS[k];
  return Math.min(STEPS[k], Math.ceil(E[1] + ((k - E[0] + 1) * (LAST - E[1])) / (PERKS_MOST - E[0])));
}
export const perksDue = (s) => { const lv = levelFromXp(s.xp); let k = perksOf(s).length, n = 0; while (k < PERKS_MOST && stepOf(s, k) <= lv) { k++; n++; } return n; }; // how many you can choose now
export const nextPerk = (s) => { const k = perksOf(s).length + perksDue(s); return k < PERKS_MOST ? stepOf(s, k) : null; }; // and the level of the one after those
// a save from before, when every level brought one
export function spread(s) {
  const { pendingPerks, ...q } = s, n = perksOf(q).length, lv = levelFromXp(q.xp);
  return n > STEPS.filter((l) => l <= lv).length ? { ...q, early: [n, lv] } : q;
}

// The three to choose from. The same ones as long as nothing has happened in between, so that closing the page does not
// deal them again, and none of those you saw the last time (saw)
export function perkOffer(s) {
  const own = perksOf(s), can = Object.keys(PERKS).filter((id) => { const p = PERKS[id]; return !own.includes(id) && own.length >= p.from && !(p.not && s.gear?.includes(p.not)) && !(p.crew && !s.crew?.length); });
  const fresh = can.filter((id) => !s.saw?.includes?.(id)), pool = fresh.length >= 3 ? fresh : can, out = [];
  let seed = (Math.floor(s.xp) * 2654435761 + own.length * 104729 + 7) >>> 0; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; rnd();
  while (out.length < 3 && pool.length) out.push(...pool.splice(Math.floor(rnd() * pool.length), 1));
  return out;
}
export const choosePerk = (s, id) => (perksDue(s) > 0 && perkOffer(s).includes(id) ? { perks: [...s.perks, id], saw: perkOffer(s) } : null); // what changes in the save

// what Game gets from the perks and the town gear you own
export function perkMods(perks, gear = []) {
  const m = [...perksOf({ perks }).map((id) => PERKS[id].mods), ...gear.map((id) => GEAR[id]?.mods)].reduce(addMods, { draft: 1, gunCd: 1, armour: 1, selfStun: 1, focus: 1, gunStun: 1 });
  m.gear = gear; m.perks = perksOf({ perks }).length; return m; // perks: how many, for the others to keep up with (keepup.js)
}
