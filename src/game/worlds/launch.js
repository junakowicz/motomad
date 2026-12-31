import { makeRoute, chain } from '../route.js';

// ---------------------------------------------------------------------------
// The spaceport that never stopped counting, and the model city nobody ever
// moved into. What stands beside these roads: launchRoad.js and launchModel.js.
// ---------------------------------------------------------------------------

// in through the listening dishes, down between the dead stages and through
// one of them, straight through the assembly hall, up the crawlerway to the
// pad, under the rocket, over the marsh, and round the foot of the lift
const launch = makeRoute([
  { s: 330, dy: 2 },
  { a: 48, r: 300, dy: 3 },
  { s: 160, dy: 5 },
  { a: -62, r: 240, dy: -3 },
  { mark: 'bones' },
  { s: 140, dy: 6 },
  { a: -45, r: 170, dy: 3 },
  { s: 110, dy: -4 },
  { a: 70, r: 130, dy: -3 },
  { s: 210 },
  { a: -52, r: 110, dy: 5 },
  { s: 130, dy: 4 },
  { a: 60, r: 190, dy: -6 },
  { mark: 'hall' },
  { s: 620, dy: -2 },
  { a: -75, r: 120, dy: 2 },
  { mark: 'crawl' },
  { s: 330, dy: 3 },
  { a: 28, r: 420, dy: 4 },
  { s: 300, dy: 9 },
  { a: -20, r: 380, dy: 4 },
  { mark: 'pad' },
  { s: 120, dy: 6 },
  { a: 80, r: 95, dy: -5 },
  { mark: 'trench' },
  { s: 130, dy: -15 },
  { s: 200, dy: -2 },
  { a: -38, r: 210, dy: 8 },
  { s: 140, dy: 6 },
  { mark: 'marsh' },
  { a: -35, r: 260, dy: -9 },
  { mark: 'water' },
  { s: 380 },
  { a: 50, r: 230 },
  { s: 290 },
  { mark: 'shore' },
  { s: 40 },
  { mark: 'anchor' },
  { s: 120, dy: 4 },
  { a: -60, r: 140, dy: 5 },
  { a: 215, r: 150, dy: 14 },
  { s: 140 },
]);

// out of the dirt by the canal, in at the gate, past the homes, through the
// dome, down the boulevard and round the car park, over the hill with the
// hotel, behind the scenery, and out at the front desk
const model = makeRoute([
  { s: 300, dy: 1 },
  { mark: 'brA' }, { s: 120 }, { mark: 'brB' },
  { a: -50, r: 150, dy: 3 },
  { s: 90, dy: 3 },
  { a: 65, r: 120, dy: 4 },
  { s: 170, dy: 4 },
  { mark: 'homes' },
  { s: 120 },
  { a: 45, r: 260, dy: -3 },
  { s: 140, dy: -2 },
  { a: -80, r: 170, dy: -3 },
  { s: 160, dy: -2 },
  { a: 38, r: 220, dy: -2 },
  { mark: 'dome' },
  { s: 90, dy: -4 },
  { a: -30, r: 280, dy: -3 },
  { s: 260 },
  { a: 72, r: 110, dy: 5 },
  { s: 120, dy: 4 },
  { mark: 'boulevard' },
  { s: 720, dy: 3 },
  { a: 165, r: 52, dy: 7 },
  { s: 130, dy: 6 },
  { mark: 'hotel' },
  { a: -60, r: 150, dy: 10 },
  { s: 150, dy: 9 },
  { a: 70, r: 170, dy: 6 },
  { s: 200, dy: -6 },
  { a: -50, r: 140, dy: -9 },
  { mark: 'backs' },
  { s: 180, dy: -8 },
  { a: -58, r: 115, dy: -4 },
  { s: 280 },
  { a: 75, r: 140, dy: 2 },
  { s: 90 },
  { mark: 'plaza' },
  { s: 140, dy: 2 },
  { a: -35, r: 240, dy: 2 },
  { s: 260 },
  { a: 30, r: 300 },
  { s: 180 },
]);

const BIKES = {
  sport: { grip: 1.0, topSpeed: 1.0, accel: 1.0 },
  cross: { grip: 0.92, topSpeed: 0.92, accel: 1.0 },
};

export const LAUNCH_TRACKS = [
  {
    id: 'launch',
    // the marsh is water because a `lake` lies inside it: terrain.js floods
    // lakes only, and the zone that starts first keeps the dressing
    zones: [...chain(launch, [['cdDishes', 0], ['cdBones', 'bones'], ['cdHall', 'hall'], ['cdCrawl', 'crawl'], ['cdPad', 'pad'], ['cdTrench', 'trench'], ['cdMarsh', 'marsh'], ['cdAnchor', 'anchor']]),
      { kind: 'lake', from: launch.frac('water'), to: launch.frac('shore') }],
    landmarks: [],
    name: 'COUNTDOWN ROAD',
    subtitle: `Past the last rockets to the foot of the lift, ${(launch.length / 1000).toFixed(1)} km`,
    surface: 'asphalt',
    width: 13,
    margin: 6,
    railsAtBends: true, // the causeway and the crawlerway stand high, but nobody ever railed them
    points: launch.points,
    bumps: null, calm: true,
    jumps: [],
    tunnels: [],
    bridges: [],
    villages: [],
    offroad: { grip: 0.5, topSpeed: 0.5, drag: 0.055 },
    bikeMods: BIKES,
    colors: {
      sky: 0x7e98ac, fog: 0xcdb08a, ground: 0xa88a62,
      road: '#5c5a58', roadEdge: '#e4d6b4', shoulder: 0x9c8258,
      wallA: '#e2d6b8', wallB: '#b8602c',
    },
    fogDist: 860,
    scenery: 'cactus',
  },
  {
    id: 'model',
    ownRails: true, // white ones with a coral line, not rusty steel
    newRoad: ['mcHomes', 'mcDome', 'mcBoulevard', 'mcHotel', 'mcPlaza'], // somebody still looks after it, inside the gate
    zones: chain(model, [['mcCanal', 0], ['mcHomes', 'homes'], ['mcDome', 'dome'], ['mcBoulevard', 'boulevard'], ['mcHotel', 'hotel'], ['mcBacks', 'backs'], ['mcPlaza', 'plaza']]),
    landmarks: [],
    name: 'MODEL CITY',
    subtitle: `A town built as an exhibition, where nobody has ever lived, ${(model.length / 1000).toFixed(1)} km`,
    surface: 'asphalt',
    width: 13,
    margin: 6,
    railsAtBends: true,
    points: model.points,
    bumps: null,
    jumps: [],
    tunnels: [],
    bridges: [{ from: model.frac('brA'), to: model.frac('brB'), water: true }],
    villages: [],
    offroad: { grip: 0.5, topSpeed: 0.5, drag: 0.055 },
    bikeMods: BIKES,
    colors: {
      sky: 0x5a6c98, fog: 0x8f93ac, ground: 0x6f7f58,
      road: '#56585f', roadEdge: '#f2f0ea', shoulder: 0x7c8478,
      wallA: '#eceae2', wallB: '#58a890',
    },
    fogDist: 760,
    scenery: 'cactus',
  },
];

// air, light and ground per road (looks.js), and what each zone does to them
export const LAUNCH_LOOKS = {
  // late afternoon over a dry coast: low yellow sun from the side, long shadows
  launch: {
    sky: { zen: 0x2a6084, hor: 0xe0b684, fog: 0xc7a67e, sun: 0xffb870, lit: 0xf6d6ae, dark: 0x565a68, ground: 0x6a543c, az: 64, el: 12, cover: 0.4, dense: 0.18, ridge: 0.55, city: 0, smoke: 0.12, haloP: 10 },
    sun: 0xffc080, sunK: 5.4, env: 0.92, exposure: 1.0,
    ground: { soil: 0xb8926a, grass: 0x9c8c50, rock: 0xa08468, sand: 0xccaa7a, gravel: 0xa8947c },
    mix: { grass: 0.25, gravel: 0.45, sand: 0.5 }, road: { tar: 0x6a6460, dirt: 0x9a8060 },
    hills: 20, water: 0x26343a,
    flora: { kind: 'desert', trees: 0.5, bushes: 0.8, grass: 0.55, grassTint: 0xb09a5c, leafTint: 0x7a7846 },
    grade: { lift: [0.012, 0.009, 0.007], gain: [1.05, 1.0, 0.93], sat: 0.96, con: 1.08, shadow: [0.97, 0.99, 1.04] },
  },
  // the blue quarter of an hour after sunset, with everything switched on
  model: {
    sky: { zen: 0x0a406c, hor: 0xf6b070, fog: 0x7894aa, sun: 0xffa468, lit: 0xeeae84, dark: 0x34567a, ground: 0x46525a, az: 24, el: 5, cover: 0.42, dense: 0.16, ridge: 0.5, city: 0.35, smoke: 0.02, disc: 0.4, haloP: 7 },
    sun: 0xffb884, sunK: 1.9, env: 1.04, exposure: 1.0,
    ground: { soil: 0x7e746a, grass: 0x6f9a56, rock: 0x7c7a7c, sand: 0x9a9084, gravel: 0x86848a },
    mix: { grass: 0.2, gravel: 0.35, sand: 0.3 }, road: { tar: 0x7a7d82, dirt: 0x756a5c },
    hills: 16, water: 0x1c2c40,
    flora: { kind: 'dead', trees: 0.5, grass: 0.25, grassTint: 0x7f8a58, leafTint: 0x54743c },
    grade: { lift: [0.006, 0.011, 0.015], gain: [1.03, 1.0, 1.0], sat: 1.08, con: 1.05, shadow: [0.87, 1.01, 1.08] },
  },
};
export const LAUNCH_MOODS = {
  cdDishes: { fog: 0xd2b48a, k: 0.25, dense: 0.72, sun: 1.1, amb: 1.0, ground: { crack: 0.8, sand: 0.35, urban: 0.25 } },
  cdBones: { fog: 0xc29a70, k: 0.3, dense: 0.95, sun: 1.05, amb: 0.95, ground: { rock: 0.35, rubble: 0.35, urban: 0.3 } },
  cdHall: { fog: 0xb09880, k: 0.3, dense: 1.0, sun: 1.0, amb: 0.95, ground: { urban: 1, rubble: 0.5 } },
  cdCrawl: { fog: 0xcab08c, k: 0.25, dense: 0.7, sun: 1.1, amb: 1.0, ground: { urban: 0.7, sand: 0.25, crack: 0.4 } },
  cdPad: { fog: 0xc4aa8c, k: 0.25, dense: 0.8, sun: 1.05, amb: 1.0, ground: { urban: 0.8 } },
  cdTrench: { fog: 0x9c8876, k: 0.35, dense: 0.95, sun: 1.0, amb: 0.8, ground: { cut: 0.75, ash: 0.55, urban: 0.6 } },
  cdMarsh: { fog: 0xb8b496, k: 0.45, dense: 1.05, sun: 1.0, amb: 1.05, ground: { lake: 1, mud: 0.8, grass: 0.8 } },
  cdAnchor: { fog: 0xa89a92, k: 0.35, dense: 0.8, sun: 1.0, amb: 0.95, ground: { urban: 1, rubble: 0.4 } },
  mcCanal: { fog: 0x7e7a70, k: 0.45, dense: 1.35, sun: 0.9, amb: 0.85, ground: { crack: 0.9, rubble: 0.6, ash: 0.25 } },
  mcHomes: { fog: 0x8aa0a8, k: 0.25, dense: 0.9, sun: 1.0, amb: 1.0, ground: { grass: 1, urban: 0.55 } },
  mcDome: { fog: 0x7c9ca4, k: 0.3, dense: 0.95, sun: 1.0, amb: 1.0, ground: { grass: 1, urban: 0.5 } },
  mcBoulevard: { fog: 0xa89c98, k: 0.3, dense: 0.9, sun: 1.0, amb: 1.0, ground: { grass: 0.8, urban: 1 } },
  mcHotel: { fog: 0xa89c98, k: 0.3, dense: 0.8, sun: 1.05, amb: 1.0, ground: { grass: 1, urban: 0.4 } },
  mcBacks: { fog: 0x8c7e6e, k: 0.45, dense: 1.15, sun: 0.95, amb: 0.9, ground: { crack: 0.8, rubble: 0.5, urban: 0.6 } },
  mcPlaza: { fog: 0x9aa2a4, k: 0.25, dense: 0.9, sun: 1.0, amb: 1.0, ground: { grass: 1, urban: 0.8 } },
};
