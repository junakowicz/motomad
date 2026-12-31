// Four more riders. They only turn up for LAST ONE STANDING (season.js), which
// starts with seventeen. Described like the twelve in rivals.js and riding under
// the same rules: same machine underneath, same limits, no help.
import { person } from './physique.js';
import { levelOf } from './career.js';
import { getBike, bikeOf } from './bikes.js';
import { RIVALS } from './rivals.js';

const S = (o) => ({ pace: 1.1, dirt: 0, wet: 0, brake: 0.7, exit: 0.9, tight: 0, line: 0.9, weave: 1, slip: 0.03, fade: 0, react: 0.1, tow: 0, block: 0, push: 0, hang: 0.9, form: 0.012, ...o });
// bike: a machine from bikes.js in their own paint. plate as the regulars around them on the grid wear it.
export const WILDCARDS = [
  { id: 'lantern', name: 'H. LANTERN', tag: 'SLOW AT FIRST, FAST LATER', stars: 4, bike: 'bob', plate: 1, gun: 'scatter', paint: [0x24242c, 0xd8a83a, 0xd8a83a], style: S({ pace: 1.074, brake: 0.76, exit: 0.95, line: 1, weave: 0.5, slip: 0.015, fade: -0.05, react: 0.65, hang: 0.85 }),
    look: person({ who: 'm', build: { tall: 1.12, shoulder: 1.06, chest: [1.02, 1], waist: [0.96, 1], arms: 0.94, legs: 0.96 }, rider: 0x2a2620, suit: 'robe', lid: 'miner', scarf: 0xb8862e }) },
  { id: 'monsoon', name: 'C. MONSOON', tag: 'FASTER IN THE RAIN', stars: 3, bike: 'gp500', plate: 1, gun: 'smg', paint: [0x33566e, 0xd2d6d2, 0x33566e], style: S({ pace: 1.096, wet: -0.03, dirt: -0.01, brake: 0.64, exit: 0.92, line: 1.02, weave: 0.6, slip: 0.02, push: -0.3 }),
    look: person({ who: 'w', build: { tall: 0.97, hip: 1.24, waist: [0.68, 0.8], arms: 0.86, legs: 1.1 }, rider: 0x3a4a54, suit: 'hazard', lid: 'wrap', braid: 0xb9b4a8, loose: true }) },
  { id: 'brake', name: 'E. BRAKE', tag: 'BRAKES TOO LATE', stars: 2, bike: 'motard', plate: 0, gun: 'pistol', paint: [0xd8d2c2, 0xb02a1e, 0xb02a1e], style: S({ pace: 1.13, dirt: 0.01, brake: 0.95, exit: 1, line: 0.65, weave: 1.7, slip: 0.3, fade: 0.03, react: 0, form: 0.028, hang: 0.95 }),
    look: person({ who: 'm', build: { tall: 0.93, shoulder: 0.94, chest: [0.86, 0.86], waist: [0.82, 0.86], arms: 0.78, legs: 0.82, neck: 0.86 }, rider: 0x6a2420, suit: 'scrap', lid: 'plate', wear: [['nails']] }) },
  { id: 'turn', name: 'U. TURN', tag: 'THE SLOWEST OF ALL', stars: 1, bike: 'mx250', plate: 0, gun: 'rail', paint: [0x4c7a5a, 0xe6d9a8, 0xe6d9a8], style: S({ pace: 1.175, brake: 0.5, exit: 0.7, line: 0.45, weave: 2.2, slip: 0.12, react: 0.45, push: -0.8, form: 0.024, hang: 0.55 }),
    look: person({ who: 'm', build: { tall: 1.04, chest: [1.16, 1.2], waist: [1.42, 1.5], seat: [1.3, 1.24], arms: 1.1, legs: 1.12, belly: 0.1 }, rider: 0x5c6a4a, suit: 'rags', lid: 'riot', scarf: 0xc9a84a, wear: [['saw'], ['tools']] }) },
];

// Three who live below Mothercap and never leave, and one who keeps to the roads
// round Tomorrow. Each takes the place of a regular there (lineup in faction.js), on a machine you will
// not see anywhere else. Same rules for them as for everybody.
export const LOCALS = [
  { id: 'molar', roads: ['model', 'draft', 'sporewood', 'canal'], name: 'G. MOLAR', tag: 'NEVER BROUGHT THE BIKE BACK', stars: 3, bike: 'milk', plate: 2, gun: 'smg', style: S({ pace: 1.079, brake: 0.92, exit: 0.94, line: 0.75, weave: 0.25, slip: 0.045, react: 0.02, push: 0.7, form: 0.013, hang: 0.8 }),
    look: person({ who: 'm', build: { tall: 1.07, shoulder: 1.1, chest: [1.12, 1.1], waist: [1.14, 1.2], arms: 1.12, legs: 1.08 }, rider: 0x5a4c3a, suit: 'robe', lid: 'bucket', scarf: 0xcdb06a, wear: [['spine']] }) },
  { id: 'mould', roads: ['sporewood', 'drip', 'spine', 'skin', 'pipe'], name: 'F. MOULD', tag: 'OFTEN FALLS OFF', stars: 3, bike: 'tissue', plate: 2, gun: 'scatter', style: S({ pace: 1.088, dirt: -0.01, brake: 0.82, exit: 1.05, line: 0.9, weave: 0.9, slip: 0.09, react: 0.1, push: 0.3, form: 0.016 }),
    look: person({ who: 'm', build: { tall: 0.96, shoulder: 1.08, chest: [1.06, 1.04], waist: [1.02, 1.04], arms: 1.08, legs: 1.0 }, rider: 0xb8ae98, suit: 'hazard', lid: 'riot', scarf: 0x9c2f26 }) },
  { id: 'tendon', roads: ['spine', 'drip', 'pulse', 'draft', 'skin'], name: 'V. TENDON', tag: 'LETS THE BIKE STEER', stars: 4, bike: 'nature', plate: 2, gun: 'rail', style: S({ pace: 1.066, brake: 0.7, exit: 1, tight: -0.01, line: 1.15, weave: 0.15, slip: 0.008, react: 0.15, push: -0.6, form: 0.005, hang: 1.08 }),
    look: person({ who: 'w', build: { tall: 1.06, shoulder: 0.96, hip: 1.08, waist: [0.66, 0.76], arms: 0.86, legs: 1.02 }, rider: 0x2e4644, suit: 'jacket', lid: 'wrap', braid: 0xc8b89a }) },
  { id: 'bit', roads: ['pulse', 'spine', 'draft', 'pipe'], name: 'A. BIT', tag: 'THE BIKE CARRIED HIM OFF', stars: 4, bike: 'ten', plate: 2, gun: 'smg', style: S({ pace: 1.058, brake: 0.86, exit: 1.08, line: 1, weave: 0.35, slip: 0.05, fade: 0.012, react: -0.05, form: 0.01 }),
    look: person({ who: 'm', build: { tall: 0.98, shoulder: 0.94, chest: [0.88, 0.9], waist: [0.82, 0.86], arms: 0.82, legs: 0.9 }, rider: 0x2a2b2e, suit: 'combat', lid: 'road' }) },
].map((l) => ({ ...l, paint: (({ body, accent, helmet }) => [body, accent, helmet])(getBike(l.bike).colors) }));
// Whoever rides for the three who are against us (powers.js). power: whose they
// are, and the colour of the cloth over the tail. Same rules as for everybody:
// the Redline start hard and fade, the Clearcut are steady on dirt, the Toll
// Kings lean on you and will not let you by.
const RED = 0x9c1f26, CUT = 0xd6d2c4, TOLL = 0x2c5a90;
const pw = (power, cloth, trim, plate) => (o) => ({ power, plate, paint: [cloth, trim, o.lidc ?? cloth], ...o });
const red = pw('red', RED, 0x1c1a1c, 1), cut = pw('cut', CUT, 0x3c4a2c, 1), toll = pw('toll', TOLL, 0xc09a40, 2);
export const POWER_RIDERS = [
  red({ id: 'twitch', name: 'TWITCH', tag: 'AWAKE FOR NINE DAYS', stars: 3, bike: 'mx250', gun: 'smg', style: S({ pace: 1.07, brake: 0.9, exit: 1, line: 0.85, weave: 1.8, slip: 0.14, fade: 0.05, react: 0, push: 0.4, form: 0.02 }),
    look: person({ who: 'm', build: { tall: 1.06, shoulder: 0.9, chest: [0.78, 0.76], waist: [0.7, 0.72], arms: 0.66, legs: 0.7 }, rider: 0x2a1c1e, suit: 'rags', lid: 'mask', wear: [['bottles', 0x9c1f26]] }) }),
  red({ id: 'fuse', name: 'FUSE', tag: 'QUICK OFF THE START', stars: 3, bike: 'mx250', gun: 'pistol', style: S({ pace: 1.082, brake: 0.86, exit: 1, line: 0.9, weave: 1.3, slip: 0.1, fade: 0.04, react: 0 }),
    look: person({ who: 'm', build: { tall: 0.98, chest: [0.86, 0.86], waist: [0.78, 0.8], arms: 0.78, legs: 0.82 }, rider: 0x3a2628, suit: 'jacket', lid: 'open', skin: 0x8a5f45, scarf: 0x9c1f26 }) }),
  red({ id: 'double', name: 'DOUBLE SHIFT', tag: 'TIRES TOWARDS THE END', stars: 4, bike: 'motard', gun: 'scatter', style: S({ pace: 1.064, brake: 0.88, exit: 1, line: 0.95, weave: 1, slip: 0.09, fade: 0.05, react: 0 }),
    look: person({ who: 'w', build: { tall: 1.04, waist: [0.62, 0.72], arms: 0.74 }, rider: 0x4a1a1e, suit: 'hazard', lid: 'riot', braid: 0x1a1414 }) }),
  red({ id: 'blink', name: 'BLINK', tag: 'NEVER CLOSES HER EYES', stars: 3, bike: 'rat', gun: 'smg', style: S({ pace: 1.078, brake: 0.92, exit: 1, line: 0.8, weave: 1.5, slip: 0.16, fade: 0.04, react: 0, push: 0.3 }),
    look: person({ who: 'w', build: { tall: 0.88, waist: [0.7, 0.8], arms: 0.76 }, rider: 0x281a1c, suit: 'jacket', lid: 'mask', wear: [['nails']] }) }),
  red({ id: 'quick', name: 'MAMA QUICK', tag: 'INVENTED THE DRUG RED', stars: 5, plate: 2, bike: 'gp500', gun: 'rail', style: S({ pace: 1.05, brake: 0.86, exit: 1, line: 1.04, weave: 0.5, slip: 0.04, fade: 0.02, react: 0, hang: 1 }),
    look: person({ who: 'w', build: { tall: 1.02, hip: 1.14, waist: [0.8, 0.88], arms: 0.92 }, rider: 0xc8c0b4, suit: 'hazard', lid: 'road', braid: 0xb8b4ac, scarf: 0x9c1f26, wear: [['bottles', 0x9c1f26], ['tools']] }) }),
  cut({ id: 'stump', name: 'STUMP', tag: 'STEADY ON DIRT', stars: 3, bike: 'mx250', gun: 'pistol', style: S({ pace: 1.09, dirt: -0.03, brake: 0.7, line: 0.8, weave: 0.6, slip: 0.02 }),
    look: person({ who: 'm', build: { tall: 0.88, shoulder: 1.2, chest: [1.24, 1.2], waist: [1.2, 1.22], arms: 1.3, legs: 1.14 }, rider: 0x8a8878, suit: 'hide', lid: 'miner', wear: [['rope']] }) }),
  cut({ id: 'kindling', name: 'KINDLING', tag: 'LIGHTS THEIR FOREST FIRES', stars: 3, bike: 'rat', gun: 'scatter', style: S({ pace: 1.086, dirt: -0.025, brake: 0.8, exit: 1, line: 0.8, weave: 1.1, slip: 0.06, push: 0.3 }),
    look: person({ who: 'w', build: { tall: 1.0, waist: [0.66, 0.76], arms: 0.8 }, rider: 0x6e6c5e, suit: 'scrap', lid: 'plate', scarf: 0xb05a24, wear: [['tools']] }) }),
  cut({ id: 'salt', name: 'SALT', tag: 'SALTS THE GROUND AFTERWARDS', stars: 4, bike: 'bob', gun: 'thumper', style: S({ pace: 1.074, dirt: -0.03, brake: 0.72, line: 0.9, weave: 0.4, slip: 0.015, block: 0.3 }),
    look: person({ who: 'm', build: { tall: 1.14, shoulder: 1.1, chest: [1.04, 1.02], arms: 1.0 }, rider: 0xb8b4a6, suit: 'hazard', lid: 'riot' }) }),
  cut({ id: 'clean', name: 'MR. CLEAN', tag: 'WASHES HIS BIKE TWICE A DAY', stars: 3, bike: 'motard', gun: 'smg', style: S({ pace: 1.082, brake: 0.76, line: 1.08, weave: 0.1, slip: 0.01, form: 0.005 }),
    look: person({ who: 'm', build: { tall: 1.08, chest: [0.9, 0.9], waist: [0.8, 0.84], arms: 0.86 }, rider: 0xd6d2c4, suit: 'combat', lid: 'road' }) }),
  cut({ id: 'ash', name: 'FOREMAN ASH', tag: 'USED TO BE A FARMER', stars: 5, plate: 3, bike: 'fat', gun: 'thumper', style: S({ pace: 1.058, dirt: -0.03, brake: 0.76, exit: 0.98, line: 0.98, weave: 0.2, slip: 0.01, block: 0.4, push: 0.4 }),
    look: person({ who: 'm', build: { tall: 1.12, shoulder: 1.28, chest: [1.3, 1.22], waist: [1.1, 1.12], arms: 1.4, legs: 1.2, neck: 1.3 }, rider: 0x5a584c, suit: 'power', lid: 'bucket', wear: [['saw'], ['chain']] }) }),
  toll({ id: 'change', name: 'SMALL CHANGE', tag: 'COLLECTS THE SMALL TOLLS', stars: 2, plate: 1, bike: 'rat', gun: 'pistol', style: S({ pace: 1.105, brake: 0.68, line: 0.8, weave: 0.9, block: 0.7, push: 0.6 }),
    look: person({ who: 'm', build: { tall: 0.86, chest: [0.94, 0.96], waist: [1.04, 1.1], arms: 0.86 }, rider: 0x24364e, suit: 'scrap', lid: 'cap', wear: [['chain']] }) }),
  toll({ id: 'twice', name: 'PAY TWICE', tag: 'CHARGES FOR EACH WHEEL', stars: 3, bike: 'bob', gun: 'scatter', style: S({ pace: 1.09, brake: 0.76, line: 0.9, weave: 0.6, block: 0.8, push: 0.9 }),
    look: person({ who: 'w', build: { tall: 1.06, shoulder: 1.12, hip: 1.16, waist: [0.9, 0.96], arms: 1.12, legs: 1.14 }, rider: 0x2c4058, suit: 'hide', lid: 'horn', braid: 0x7a3a1e }) }),
  toll({ id: 'bailiff', name: 'THE BAILIFF', tag: 'TAKES THE HOUSES OF DEBTORS', stars: 4, bike: 'fat', gun: 'rail', style: S({ pace: 1.07, brake: 0.74, line: 0.98, weave: 0.3, slip: 0.01, block: 0.9, push: 0.7 }),
    look: person({ who: 'm', build: { tall: 1.14, shoulder: 1.2, chest: [1.2, 1.14], arms: 1.2 }, rider: 0x1c2a3e, suit: 'combat', lid: 'combat', wear: [['chain']] }) }),
  toll({ id: 'receipt', name: 'NO RECEIPT', tag: 'PUSHES YOU OFF THE ROAD', stars: 3, bike: 'motard', gun: 'smg', style: S({ pace: 1.08, brake: 0.86, line: 0.95, weave: 0.7, slip: 0.05, block: 0.5, push: 1 }),
    look: person({ who: 'm', build: { tall: 1.0, chest: [0.96, 0.94], waist: [0.86, 0.88], arms: 0.96 }, rider: 0x2a3446, suit: 'jacket', lid: 'bucket', scarf: 0xc09a40 }) }),
  toll({ id: 'tally', name: 'KING TALLY', tag: 'HIS REAL NAME IS DENNIS', stars: 5, plate: 3, bike: 'fat', gun: 'thumper', style: S({ pace: 1.056, brake: 0.78, exit: 0.98, line: 1, weave: 0.2, slip: 0.01, block: 1, push: 1 }),
    look: person({ who: 'm', build: { tall: 1.08, shoulder: 1.3, chest: [1.4, 1.36], waist: [1.5, 1.52], seat: [1.3, 1.26], arms: 1.4, legs: 1.3, belly: 0.1, neck: 1.4 }, rider: 0x24364e, suit: 'power', lid: 'horn', scarf: 0xc09a40, wear: [['spikes'], ['chain']] }) }),
];
const ALL = [...WILDCARDS, ...LOCALS, ...POWER_RIDERS];
export const wildName = (id) => ALL.find((w) => w.id === id)?.name || '';

// anybody who races, by the name on the results board
export const riderOf = (name) => RIVALS.find((r) => r.name === name) || ALL.find((w) => w.name === name) || null;
export function machineOf(name) { const w = ALL.find((q) => q.name === name); return w ? getBike(w.bike) : bikeOf(name); }

// a place on the grid of a race (`grid` in Game), ready made: castOf in crewRide.js hands it on as it is
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
// who: an id from up there, or somebody described the same way who is only in one long haul (haulFolk.js)
export function wildCast(who) {
  const own = typeof who === 'object', n = own ? ALL.length : ALL.findIndex((w) => w.id === who), w = own ? who : ALL[n], [body, accent, helmet] = w.paint;
  return { side: 'foe', id: w.id, i: null, friend: false, name: w.name, tag: w.tag, stars: w.stars, style: w.style, look: w.look, bike: getBike(w.bike), number: RIVALS.length + n, colors: { body, accent, helmet, rider: w.look.rider }, dot: hex(body),
    tier: w.plate, rank: w.plate, armorMax: 70 + 30 * w.plate, engine: levelOf('engine', w.plate), gun: w.gun, gunLvl: 1, power: 1, mount: null, robot: false, side2: w.power || null };
}
