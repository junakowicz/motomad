// Persistent career: the machines, what a mechanic has done to them, and the three
// skills of the rider, stored in localStorage. How many points there are to spend is
// never written down: it follows from the experience (rpg.js) and what has been
// learned already (skills.js), so it can neither be lost nor counted twice.

import { BIKES } from './bikes.js';
import { ARMS, ARM_IDS, MOST_CREDIT, SKILLS, canLearn, cleanSkills, convert, freePoints, nextPrice, sound, tenLevels, worth } from './skills.js';

const KEY = 'motomad-career', RIDER = 'motomad-rpg';
export const FREE = BIKES.filter((b) => !b.price).map((b) => b.id); // everybody starts with these

// What a mechanic does to a bike, a level at a time. Bolted to one machine, so every
// bike starts with none of it and keeps its own; what you have learned comes along.
// How many levels there are is how many costs there are, and nobody else counts them.
export const MONEY = 'scrap'; // things cost scrap, skills cost points
export const UPGRADES = { // gives: what each level adds, as a part of what the bike has from the factory. All five of the engine come to DONE in bikes.js
  engine: { name: 'ENGINE', gives: { topSpeed: 0.036, accel: 0.048 }, desc: '+3.6% top speed and +4.8% acceleration for each level', costs: [150, 210, 270, 330, 390] },
  tires: { name: 'TYRES', gives: { grip: 0.03, leanSpeed: 0.036 }, desc: '+3% grip and a quicker lean for each level', costs: [90, 140, 190, 240, 300] },
  brakes: { name: 'BRAKES', gives: { brake: 0.06 }, desc: '+6% braking power for each level', costs: [60, 100, 140, 180, 210] },
};
export const ON_BIKE = Object.keys(UPGRADES);
// The costs above are for a bike of FULL scrap. Work on a cheaper one costs less and on a dearer one more, in
// proportion, or nobody would ever improve a cheap bike: the next one would cost less than the work
const FULL = 1800, LEAST = 0.28;
const shareOf = (bikeId) => Math.max(LEAST, (BIKES.find((b) => b.id === bikeId)?.price || 0) / FULL);
export const costsOn = (key, bikeId) => UPGRADES[key].costs.map((c) => Math.round((c * shareOf(bikeId)) / 5) * 5);
export const topOf = (key) => UPGRADES[key].costs.length;
export const STAGES = 3; // that you can see on a bike (bikeMesh.js): of five levels one is the first, two and three the second, four and five the third
export const stageOf = (key, lvl) => Math.min(STAGES, Math.ceil((STAGES * (lvl || 0)) / topOf(key)));
export const levelOf = (key, stage) => Math.floor((stage * topOf(key)) / STAGES); // the other way round, for riders who are only given a look
const WERE = 3; // levels there used to be, a long time ago: a save from then is counted up to the next full level. Later there were six, just as good as the five now: whoever had the sixth has the fifth, and everybody else keeps their number
const BARE = { engine: 0, tires: 0, brakes: 0 };

// How many there are of a thing you own: one, and whatever extra says on top.
// Only the machine in Tomorrow makes more than one (copy.js), so an old save has
// none of this and one of everything. A number that makes no sense is no number.
export const extras = (raw, ok) => Object.fromEntries(Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).filter(([k, n]) => Number.isInteger(n) && n > 0 && ok(k)).map(([k, n]) => [k, Math.min(n, 98)]));

// championship points by finishing position (13 riders)
export const RACE_POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1, 0, 0, 0];

// The score of a race: something for the place you came in
export function racePayout(pos) {
  return Math.max(10, 100 - 10 * (pos - 1));
}
// and for each of these on the way: the results page and the race read the same list
export const PAY = { hits: 3, bikeHits: 1, tankers: 8, armour: 15, gunners: 10, gunships: 25, launchers: 5, barrels: 2, kills: 12, intercepts: 2, drones: 10 };

const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const fitted = (t, old) => Object.fromEntries(ON_BIKE.map((k) => { const most = old ? WERE : topOf(k), v = Number.isFinite(t?.[k]) ? Math.min(most, Math.max(0, Math.floor(t[k]))) : 0; return [k, old ? Math.ceil((v * topOf(k)) / WERE) : v]; }));
const experience = () => { try { return sound(JSON.parse(localStorage.getItem(RIDER))?.xp); } catch { return 0; } }; // it lives in the wasteland's save, and rpg.js reads this file

function defaults() {
  return {
    v: 4, // 3: a weapon skill had seven levels, and some were a gift. 2: from before there were weapon skills. 1, or nothing: from when races paid PTS, and a mechanic had three levels of everything
    bikes: [...FREE],
    skills: cleanSkills(), credit: 0, // points nobody rode for: see convert() in skills.js
    tuned: {}, // per machine: { engine, tires, brakes }. They stay on yours: a copy is a new machine
    extra: {}, // bike id: how many more than one
  };
}

export function loadCareer() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const c = JSON.parse(raw), old = !(c.v >= 2) && !plain(c.skills);
    const bikes = [...new Set([...FREE, ...(Array.isArray(c.bikes) ? c.bikes : [])])], { engine = 0, tires = 0, brakes = 0 } = plain(c.upgrades) ? c.upgrades : {};
    // a save from when all machines shared one set: each one you have by now keeps it
    const tuned = Object.fromEntries(Object.entries(plain(c.tuned) ? c.tuned : Object.fromEntries(bikes.map((id) => [id, { engine, tires, brakes }]))).map(([id, t]) => [id, fitted(t, old)]));
    const { points, upgrades, told, had, ...rest } = c, older = !old && !(c.v >= 4), seven = older && c.v >= 3, whole = (v, most) => (Number.isFinite(v) ? Math.min(most, Math.max(0, Math.floor(v))) : 0);
    let now = old ? convert(upgrades, points, experience()) : { skills: cleanSkills(c.skills), credit: whole(c.credit, seven ? 1e3 : MOST_CREDIT), told };
    if (seven) now = { told, ...tenLevels(now, whole(had, 3)) }; else if (older) for (const k of ARM_IDS) now.skills[k] = 0; // from before there were any
    const n = { ...rest, v: 4, skills: now.skills, credit: Math.min(MOST_CREDIT, now.credit), ...(plain(now.told) && { told: now.told }), tuned, bikes, extra: extras(c.extra, (id) => bikes.includes(id) && BIKES.some((b) => b.id === id && b.price)) };
    if (old) { if (!localStorage.getItem(`${KEY}-pts`)) localStorage.setItem(`${KEY}-pts`, raw); saveCareer(n); } else if (older) saveCareer(n); // at once, and then never again. What it was before the PTS went stays beside it
    return n;
  } catch {
    return defaults();
  }
}

export function saveCareer(c) {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* private mode etc — career just won't persist */
  }
}
// they have read what became of their PTS
export function forgetTold() { const { told, ...c } = loadCareer(); if (told) saveCareer(c); }

// everything that counts while you ride this machine, in the old levels (LIKE in skills.js)
export const upgradesOn = (bikeId, c = loadCareer()) => ({ ...worth(c.skills), ...BARE, ...c.tuned?.[bikeId] });

// ---- skills ------------------------------------------------------------------
export const pointsLeft = (c = loadCareer()) => freePoints(c, experience());
export const toSpend = (xp = experience(), c = loadCareer()) => (canLearn(c, xp) ? freePoints(c, xp) : 0); // what the badge says: nothing, as long as you cannot pay for anything with it
// one level more of a skill, paid for in points -> the career after it, or null
export function learn(key) {
  const c = loadCareer(), cost = SKILLS[key] || ARMS[key] ? nextPrice(c, key) : null; if (cost === null || cost > pointsLeft(c)) return null;
  c.skills = { ...c.skills, [key]: c.skills[key] + 1 }; saveCareer(c); return c;
}

// ---- work on a machine ---------------------------------------------------------
export function workOn(key, bikeId, c = loadCareer()) { // -> { lvl, max, cost: null when there is nothing left to do }
  const def = UPGRADES[key], lvl = c.tuned?.[bikeId]?.[key] || 0; return { lvl, max: def.costs.length, cost: costsOn(key, bikeId)[lvl] ?? null };
}
// a level more on this machine, paid for and saved -> { rpg, career, cost }, or null
export function buyUpgrade(key, bikeId, rpg) {
  const c = loadCareer(); if (!UPGRADES[key] || !c.bikes.includes(bikeId)) return null;
  const { lvl, cost } = workOn(key, bikeId, c); if (cost === null || !(rpg?.scrap >= cost)) return null;
  c.tuned = { ...c.tuned, [bikeId]: { ...BARE, ...c.tuned[bikeId], [key]: lvl + 1 } }; saveCareer(c);
  return { rpg: { ...rpg, scrap: rpg.scrap - cost }, career: c, cost };
}

export const bikeCount = (id, c = loadCareer()) => (c.bikes.includes(id) ? 1 + (c.extra?.[id] || 0) : 0);
export const ownsBike = (id, c = loadCareer()) => c.bikes.includes(id);
export const ownedBikes = (c = loadCareer()) => BIKES.filter((b) => c.bikes.includes(b.id)); // worst first
// a machine that has been paid for, out in a settlement
export function grantBike(id) {
  const c = loadCareer(); if (!c.bikes.includes(id)) c.bikes.push(id);
  saveCareer(c); return c;
}

// a machine with what has been done to it
export function applyUpgrades(bike, up) {
  const b = { ...bike }; for (const k of ON_BIKE) for (const [what, part] of Object.entries(UPGRADES[k].gives)) b[what] = bike[what] * (1 + part * (up[k] || 0));
  return b;
}
