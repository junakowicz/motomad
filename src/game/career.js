// Persistent career: PTS wallet + upgrade levels, stored in localStorage.
// PTS come from race finishes and gunplay; they buy upgrades and hand guns in
// the Garage. Machines are never sold for PTS: see bikes.js and parts.js.

import { BIKES } from './bikes.js';

const KEY = 'motomad-career';
const FREE = BIKES.filter((b) => !b.price).map((b) => b.id); // everybody starts with these

export const UPGRADES = {
  engine: { name: 'ENGINE', desc: '+6% top speed, +8% acceleration per level', costs: [400, 800, 1400] },
  tires: { name: 'TYRES', desc: '+5% grip, quicker lean per level', costs: [300, 600, 1000] },
  brakes: { name: 'BRAKES', desc: '+10% braking power per level', costs: [200, 400, 700] },
  armour: { name: 'ARMOUR', desc: 'shorter stuns, longer immunity per level', costs: [300, 600, 1000] },
  gun: { name: 'PISTOL', desc: 'faster fire, harder-hitting rounds per level', costs: [350, 700, 1200] },
  focus: { name: 'FOCUS', desc: 'longer, faster-recharging bullet time per level', costs: [300, 600, 1000] },
};

// Bolted to one machine, so every bike starts with none of them and keeps its
// own; the rest is on the rider and comes along on whatever you ride.
export const ON_BIKE = ['engine', 'tires', 'brakes'];
const BARE = { engine: 0, tires: 0, brakes: 0 };

// How many there are of a thing you own: one, and whatever extra says on top.
// Only the machine in Tomorrow makes more than one (copy.js), so an old save has
// none of this and one of everything. A number that makes no sense is no number.
export const extras = (raw, ok) => Object.fromEntries(Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).filter(([k, n]) => Number.isInteger(n) && n > 0 && ok(k)).map(([k, n]) => [k, Math.min(n, 98)]));

// championship points by finishing position (13 riders)
export const RACE_POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1, 0, 0, 0];

// PTS payout by finishing position
export function racePayout(pos) {
  return Math.max(10, 100 - 10 * (pos - 1));
}
// and for each of these on the way: the results page and the race read the same list
export const PAY = { hits: 3, bikeHits: 1, tankers: 8, armour: 15, gunners: 10, gunships: 25, launchers: 5, barrels: 2, kills: 12, intercepts: 2, drones: 10 };

function defaults() {
  return {
    points: 0,
    bikes: [...FREE],
    upgrades: { armour: 0, gun: 0, focus: 0 },
    tuned: {}, // per machine: { engine, tires, brakes }. They stay on yours: a copy is a new machine
    extra: {}, // bike id: how many more than one
  };
}

export function loadCareer() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const c = JSON.parse(raw);
    const bikes = [...new Set([...FREE, ...(Array.isArray(c.bikes) ? c.bikes : [])])], { engine = 0, tires = 0, brakes = 0, ...own } = c.upgrades || {};
    // a save from when all machines shared one set: each one you have by now keeps it
    const tuned = c.tuned || Object.fromEntries(bikes.map((id) => [id, { engine, tires, brakes }]));
    return { ...defaults(), ...c, upgrades: { ...defaults().upgrades, ...own }, tuned, bikes, extra: extras(c.extra, (id) => bikes.includes(id) && BIKES.some((b) => b.id === id && b.price)) };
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

export function addPoints(n) {
  const c = loadCareer();
  c.points += n;
  saveCareer(c);
  return c;
}

// everything that counts while you ride this machine
export const upgradesOn = (bikeId, c = loadCareer()) => ({ ...c.upgrades, ...BARE, ...c.tuned?.[bikeId] });

// returns the updated career, or null if unaffordable / maxed
export function buyUpgrade(key, bikeId) {
  const c = loadCareer();
  const def = UPGRADES[key], fits = ON_BIKE.includes(key);
  if (fits && !c.bikes.includes(bikeId)) return null;
  const lvl = upgradesOn(bikeId, c)[key] || 0;
  if (!def || lvl >= def.costs.length) return null;
  const cost = def.costs[lvl];
  if (c.points < cost) return null;
  c.points -= cost;
  if (fits) c.tuned = { ...c.tuned, [bikeId]: { ...BARE, ...c.tuned[bikeId], [key]: lvl + 1 } }; else c.upgrades[key] = lvl + 1;
  saveCareer(c);
  return c;
}

export const bikeCount = (id, c = loadCareer()) => (c.bikes.includes(id) ? 1 + (c.extra?.[id] || 0) : 0);
export const ownsBike = (id, c = loadCareer()) => c.bikes.includes(id);
export const ownedBikes = (c = loadCareer()) => BIKES.filter((b) => c.bikes.includes(b.id)); // worst first
// a machine that has been paid for, out in a settlement
export function grantBike(id) {
  const c = loadCareer(); if (!c.bikes.includes(id)) c.bikes.push(id);
  saveCareer(c); return c;
}

// player's bike spec with upgrade multipliers applied
export function applyUpgrades(bike, up) {
  return {
    ...bike,
    topSpeed: bike.topSpeed * (1 + 0.06 * up.engine),
    accel: bike.accel * (1 + 0.08 * up.engine),
    grip: bike.grip * (1 + 0.05 * up.tires),
    leanSpeed: bike.leanSpeed * (1 + 0.06 * up.tires),
    brake: bike.brake * (1 + 0.1 * up.brakes),
  };
}
