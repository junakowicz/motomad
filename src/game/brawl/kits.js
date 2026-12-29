import { UNIQUES, WEAPONS, LOST } from '../weapons.js';
import { rider } from './kinds.js';
// what somebody typically has on them by the time they stand in one of the three pits: for the table of who wins (.brawl-run.mjs)
const gun = (id, lvl) => { const g = LOST[id] || WEAPONS[id]; return UNIQUES[id] ? { id, lvl: 1, base: UNIQUES[id].base, name: UNIQUES[id].name, damageType: UNIQUES[id].damageType, ...UNIQUES[id].stats } : { id, lvl, base: g.base || id, name: g.name, damageType: g.damageType || 'kinetic', act: g.act, ...g.levels[lvl - 1] }; };
export const KITS = {
  'a new rider: pistol, no suit': () => rider(gun('pistol', 1), {}, { level: 1, bag: { cans: 3 } }),
  'early: chatterbox, jacket': () => rider(gun('smg', 1), { plate: 12 }, { level: 4, plate: 1, bag: { cans: 2, bandage: 1 } }),
  'middle: scatter II, scrap suit': () => rider(gun('scatter', 2), { plate: 46, lean: 0.95 }, { level: 7, plate: 2, bag: { bandage: 1 } }),
  'middle: matchstick, hide suit': () => rider(gun('matchstick', 1), { plate: 34 }, { level: 7, plate: 2, bag: { bandage: 1 } }),
  'late: prophet rail III, garrison suit': () => rider(gun('rail', 3), { plate: 60, lean: 0.97 }, { level: 10, plate: 3, bag: { bandage: 2 } }),
  'late: fast learner, chitin': () => rider(gun('learner', 1), { plate: 62, lean: 0.97 }, { level: 10, plate: 3, bag: { bandage: 2 } }),
};
