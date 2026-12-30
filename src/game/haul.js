// ---------------------------------------------------------------------------
// A LONG HAUL: a job of two to five roads, ridden in one go. Between the roads there
// is one screen and no map, most of the time with a fight on foot, and three chances
// for the whole of it. This file is the little bit that comes with the menu: what
// the save says about it, and the door to the rest.
//
//   the save   rpg.haul { on, done, again, past, n }
//                on     the one you are in the middle of (haulRun.js says what is in it), or null
//                done   { story: which end it had } the ones that only happen once
//                again  { story: legs ridden } it went wrong, and from then on they ask again
//                past   the last few of the ones that repeat, so that the next one is another
//                n      how many you have finished
//              Read it through haulOf(): old saves and broken ones come out right.
//
//   hauls.js       everything else, fetched when somebody needs it (loadHauls)
//   haulRun.js     how one goes: from page to road to fight to the end
//   haulRide.js    what it adds to a race: a load, a clock, somebody who is already hurt
//   haulFight.js   who stands in the road between two of them
//   haulKinds.js   the ones that repeat, and which town has what today. Their words: haulTalk.js, their people: haulFolk.js
//   tales/         the ones that are told once, a file for each. tales/index.js says how to write one
//   ui/Haul.jsx    the screens
// ---------------------------------------------------------------------------
export const NAME = 'LONG HAUL', CHANCES = 3;

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), num = (v, a, b, or) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : or);
const nums = (v) => Object.fromEntries(Object.entries(obj(v)).filter(([, n]) => Number.isFinite(n)));
export function haulOf(s) {
  const h = obj(s?.haul), o = obj(h.on), good = typeof o.id === 'string' && typeof o.at === 'string' && typeof o.here === 'string';
  return {
    on: good ? { ...o, seed: Math.floor(num(o.seed, 1, 1e9, 1)), left: Math.round(num(o.left, 0, CHANCES, CHANCES)), n: Math.floor(num(o.n, 0, 99, 0)), m: Math.floor(num(o.m, 0, 99, 0)), flags: Array.isArray(o.flags) ? o.flags.filter((f) => typeof f === 'string') : [], got: { scrap: 0, xp: 0, ...nums(o.got) } } : null,
    done: Object.fromEntries(Object.entries(obj(h.done)).filter(([, v]) => typeof v === 'string')), again: nums(h.again), past: (Array.isArray(h.past) ? h.past : []).filter((p) => typeof p === 'string').slice(-40), n: Math.floor(num(h.n, 0, 1e6, 0)),
  };
}
export const hauling = (s) => !!haulOf(s).on; // App.jsx asks before it lets you anywhere else

let door = null, here = null;
export const haulsHere = () => here; // the rest, if it has come already
export const loadHauls = () => (door ||= import('./hauls.js').then((m) => (here = m), (e) => { door = null; throw e; }));
