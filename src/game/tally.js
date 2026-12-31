// ---------------------------------------------------------------------------
// What you have brought down, for good: one number for each kind of machine,
// over every race there has been, and a reason to care about round ones.
//   every   a boost each time: armour, gun and bullet time are full at once.
//           Ten of what there is a lot of, five of what is rare or hard
//   STEPS   the first, fifth and tenth of those also raise the perk, and it stays
// Nothing here makes a bike faster: whoever only rides loses nothing in a race.
// The others do not shop against it either (keepup.js).
// ---------------------------------------------------------------------------
import { addMods, statLines } from './rack.js';

const KEY = 'motomad-tally', STEPS = [1, 5, 10];
export const TALLY = { // the same kinds the results page pays for (PAY in career.js). mod: what level n of the perk does
  tankers: { label: 'Trucks', every: 10, one: 'TRUCK', many: 'TRUCKS', perk: 'ROAD TOLL', mod: (n) => ({ plate: 5 * n }) },
  armour: { label: 'Armoured vehicles', every: 5, one: 'ARMOURED', many: 'ARMOURED', perk: 'TIN OPENER', mod: (n) => ({ breach: 1 + 0.05 * n }) },
  gunships: { label: 'Aircraft', every: 5, one: 'AIRCRAFT', many: 'AIRCRAFT', perk: 'CLEAR SKIES', mod: (n) => ({ focus: 1 + 0.05 * n }) },
  launchers: { label: 'Rocket towers', every: 10, one: 'ROCKET TOWER', many: 'ROCKET TOWERS', perk: 'QUIET NIGHT', mod: (n) => ({ skyfire: 1 - 0.05 * n }) },
  drones: { label: 'Drones', every: 10, one: 'DRONE', many: 'DRONES', perk: 'SPARE BATTERIES', mod: (n) => ({ recharge: 1 + 0.04 * n }) },
  gunners: { label: 'Door gunners', every: 5, one: 'GUNNER', many: 'GUNNERS', perk: 'STEADY HAND', mod: (n) => ({ gunStun: 1 + 0.05 * n }) },
};
const KINDS = Object.keys(TALLY);

let live = null; // if the browser keeps nothing, it lasts as long as the page
export function loadTally() {
  let t = null; try { t = JSON.parse(localStorage.getItem(KEY)); if (!t) live = null; } catch { t = live; }
  return Object.fromEntries(KINDS.map((k) => [k, Number.isInteger(t?.[k]) && t[k] > 0 ? t[k] : 0]));
}
const save = (t) => { live = t; try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* until the page is closed */ } };

export const perkLevel = (k, n) => STEPS.filter((s) => n >= s * TALLY[k].every).length;
export const perkText = (k, lvl) => statLines(TALLY[k].mod(lvl)).map((l) => l.text).join(', ');
// the next round number, and whether it is one of the big ones
export function ahead(k, n) { const e = TALLY[k].every, at = (Math.floor(n / e) + 1) * e; return { at, perk: STEPS.includes(at / e) }; }
export const perkAhead = (k, n) => { const s = STEPS.find((q) => n < q * TALLY[k].every); return s ? s * TALLY[k].every : 0; };

// one more -> { n, boost, perk: { name, lvl, text } or null }
export function count(k) {
  const t = loadTally(), n = ++t[k], e = TALLY[k].every; save(t); const lvl = perkLevel(k, n);
  return { n, boost: n % e === 0, perk: lvl > perkLevel(k, n - 1) ? { k, name: TALLY[k].perk, lvl, text: perkText(k, lvl) } : null };
}
export const tallyMods = (t = loadTally()) => KINDS.reduce((m, k) => { const l = perkLevel(k, t[k]); return l ? addMods(m, TALLY[k].mod(l)) : m; }, {});
export const roman = (n) => ['', 'I', 'II', 'III'][n];
