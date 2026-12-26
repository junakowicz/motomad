// Four more riders. They only turn up for LAST ONE STANDING (season.js), which
// starts with seventeen. Described like the twelve in rivals.js and riding under
// the same rules: same machine underneath, same limits, no help.
import { person } from './physique.js';
import { getBike, bikeOf } from './bikes.js';
import { RIVALS } from './rivals.js';

const S = (o) => ({ pace: 1.1, dirt: 0, wet: 0, brake: 0.7, exit: 0.9, tight: 0, line: 0.9, weave: 1, slip: 0.03, fade: 0, react: 0.1, tow: 0, block: 0, push: 0, hang: 0.9, form: 0.012, ...o });
// bike: a machine from bikes.js in their own paint. plate as the regulars around them on the grid wear it.
export const WILDCARDS = [
  { id: 'lantern', name: 'H. LANTERN', tag: 'WAKES UP HALFWAY', stars: 4, bike: 'bob', plate: 1, gun: 'scatter', paint: [0x24242c, 0xd8a83a, 0xd8a83a], style: S({ pace: 1.074, brake: 0.76, exit: 0.95, line: 1, weave: 0.5, slip: 0.015, fade: -0.05, react: 0.65, hang: 0.85 }),
    look: person({ who: 'm', build: { tall: 1.12, shoulder: 1.06, chest: [1.02, 1], waist: [0.96, 1], arms: 0.94, legs: 0.96 }, rider: 0x2a2620, suit: 'robe', lid: 'miner', scarf: 0xb8862e }) },
  { id: 'monsoon', name: 'C. MONSOON', tag: 'PRAYS FOR RAIN', stars: 3, bike: 'gp500', plate: 1, gun: 'smg', paint: [0x33566e, 0xd2d6d2, 0x33566e], style: S({ pace: 1.096, wet: -0.03, dirt: -0.01, brake: 0.64, exit: 0.92, line: 1.02, weave: 0.6, slip: 0.02, push: -0.3 }),
    look: person({ who: 'w', build: { tall: 0.97, hip: 1.24, waist: [0.68, 0.8], arms: 0.86, legs: 1.1 }, rider: 0x3a4a54, suit: 'hazard', lid: 'wrap', braid: 0xb9b4a8, loose: true }) },
  { id: 'brake', name: 'E. BRAKE', tag: 'CANNOT FIND THE LEVER', stars: 2, bike: 'motard', plate: 0, gun: 'pistol', paint: [0xd8d2c2, 0xb02a1e, 0xb02a1e], style: S({ pace: 1.13, dirt: 0.01, brake: 0.95, exit: 1, line: 0.65, weave: 1.7, slip: 0.3, fade: 0.03, react: 0, form: 0.028, hang: 0.95 }),
    look: person({ who: 'm', build: { tall: 0.93, shoulder: 0.94, chest: [0.86, 0.86], waist: [0.82, 0.86], arms: 0.78, legs: 0.82, neck: 0.86 }, rider: 0x6a2420, suit: 'scrap', lid: 'plate', wear: [['nails']] }) },
  { id: 'turn', name: 'U. TURN', tag: 'LOST SINCE MONDAY', stars: 1, bike: 'mx250', plate: 0, gun: 'rail', paint: [0x4c7a5a, 0xe6d9a8, 0xe6d9a8], style: S({ pace: 1.175, brake: 0.5, exit: 0.7, line: 0.45, weave: 2.2, slip: 0.12, react: 0.45, push: -0.8, form: 0.024, hang: 0.55 }),
    look: person({ who: 'm', build: { tall: 1.04, chest: [1.16, 1.2], waist: [1.42, 1.5], seat: [1.3, 1.24], arms: 1.1, legs: 1.12, belly: 0.1 }, rider: 0x5c6a4a, suit: 'rags', lid: 'riot', scarf: 0xc9a84a, wear: [['saw'], ['tools']] }) },
];

// anybody who races, by the name on the results board
export const riderOf = (name) => RIVALS.find((r) => r.name === name) || WILDCARDS.find((w) => w.name === name) || null;
export function machineOf(name) { const w = WILDCARDS.find((q) => q.name === name); return w ? getBike(w.bike) : bikeOf(name); }

// a place on the grid of a race (`grid` in Game), ready made: castOf in crewRide.js hands it on as it is
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
export function wildCast(id) {
  const n = WILDCARDS.findIndex((w) => w.id === id), w = WILDCARDS[n], [body, accent, helmet] = w.paint;
  return { side: 'foe', id, i: null, friend: false, name: w.name, tag: w.tag, stars: w.stars, style: w.style, look: w.look, bike: getBike(w.bike), number: RIVALS.length + n, colors: { body, accent, helmet, rider: w.look.rider }, dot: hex(body),
    tier: w.plate, rank: w.plate, armorMax: 70 + 30 * w.plate, engine: w.plate, gun: w.gun, gunLvl: 1, power: 1, mount: null, robot: false };
}
