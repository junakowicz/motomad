import { gunAt } from '../weapons.js';
import { rider } from './kinds.js';
const of = (n) => ({ short: n, long: n, energy: n, melee: n, focus: n });
// what somebody typically has on them by the time they stand in one of the three pits: for the table of who wins (.brawl-run.mjs)
export const KITS = {
  'a new rider: pistol, no suit': () => rider(gunAt('pistol', 1), {}, { level: 1, bag: { cans: 3 } }),
  'early: chatterbox, jacket': () => rider(gunAt('smg', 1), { plate: 12 }, { level: 4, plate: 1, arms: of(1), bag: { cans: 2, bandage: 1 } }),
  'middle: scatter II, scrap suit': () => rider(gunAt('scatter', 2), { plate: 46, lean: 0.95 }, { level: 7, plate: 2, arms: of(2), bag: { bandage: 1 } }),
  'middle: matchstick, hide suit': () => rider(gunAt('matchstick', 1), { plate: 34 }, { level: 7, plate: 2, arms: of(2), bag: { bandage: 1 } }),
  'late: prophet rail III, garrison suit': () => rider(gunAt('rail', 3), { plate: 60, lean: 0.97 }, { level: 10, plate: 3, arms: of(3), bag: { bandage: 2 } }),
  'late: fast learner, chitin': () => rider(gunAt('learner', 1), { plate: 62, lean: 0.97 }, { level: 10, plate: 3, arms: of(3), bag: { bandage: 2 } }),
};
