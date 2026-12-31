import { CatmullRomCurve3, Vector3 } from 'three';
import { makeRoute, chain } from '../route.js';

// ---------------------------------------------------------------------------
// THE DRIP: the plastic works from outside, on the way down from Mothercap.
//   rags      the last of the mushroom wood, choked with sheeting off the works
//   beads     dunes of pellets, buried hopper wagons, silos that lean
//   pour      polymer came down a hillside and set: cut through it, then behind it
//   samples   a lake of it, set and cracked, with samples as big as houses
//   extruder  the hall it was made in, ridden from one end to the other
//   breath    nothing but wind, tracks and a chair
//   snowgate  the works of Monomer, and the tower it snows from
// What stands along it is in dripZones.js, laid out with dripLay.js.
// ---------------------------------------------------------------------------
const drip = makeRoute([
  { s: 240, dy: 0 }, { a: 28, r: 280, dy: -1 }, { s: 90, dy: 0 }, { a: -46, r: 185, dy: -2 }, { s: 130, dy: -2 }, { a: 22, r: 300, dy: 0 },
  { mark: 'beads' },
  { a: 64, r: 235, dy: 2 }, { s: 105, dy: 1 }, { mark: 'j1' }, { s: 110, dy: 0 }, { a: -72, r: 205, dy: 1 }, { s: 130, dy: 1 }, { mark: 'silos' }, { s: 130, dy: 1 },
  { mark: 'pour' },
  { s: 80, dy: 4 }, { a: 46, r: 130, dy: 8 }, { mark: 'cutA' }, { s: 130, dy: 9 }, { mark: 'cutB' }, { a: -90, r: 74, dy: 4 }, { s: 40, dy: 0 },
  { mark: 'curtA' }, { a: 38, r: 400, dy: 0 }, { s: 30, dy: 0 }, { mark: 'curtB' }, { s: 60, dy: -4 }, { a: 32, r: 170, dy: -7 },
  { mark: 'samples' },
  { s: 110, dy: -9 }, { mark: 'lakeA' }, { a: -26, r: 430, dy: -4 }, { s: 360, dy: 0 }, { a: 36, r: 340, dy: 0 }, { mark: 'lakeB' }, { s: 100, dy: 2 },
  { mark: 'extruder' },
  { a: 80, r: 86, dy: 2 }, { s: 90, dy: 1 }, { mark: 'hallA' }, { s: 330, dy: 0 }, { mark: 'hallB' }, { s: 100, dy: 1 },
  { mark: 'breath' },
  { a: -60, r: 270, dy: 4 }, { s: 110, dy: 3 }, { mark: 'j2' }, { s: 130, dy: -2 }, { a: 40, r: 350, dy: 0 },
  { mark: 'snowgate' },
  { s: 150, dy: 1 }, { a: -78, r: 88, dy: 4 }, { s: 130, dy: 3 }, { a: 44, r: 165, dy: 3 }, { mark: 'works' }, { s: 400, dy: 2 },
]);
// The same line through 201 points equally far apart. The curve in track.js measures its own length in 200 steps: with one step per piece
// its 3 m samples are really 3 m apart, and no bike hops downhill where two samples disagree about how far along it is.
const even = (pts) => { const c = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), false, 'centripetal'); c.arcLengthDivisions = pts.length * 60; return c.getSpacedPoints(200).map((p) => [+p.x.toFixed(2), +p.y.toFixed(3), +p.z.toFixed(2)]); };
const ZONES = [['rags', 0], ['beads', 'beads'], ['pour', 'pour'], ['samples', 'samples'], ['extruder', 'extruder'], ['breath', 'breath'], ['snowgate', 'snowgate']];

export const DRIP_TRACKS = [
  {
    id: 'drip',
    // the lake is one because a `lake` lies inside its zone: terrain.js floods lakes only, and the zone that starts first keeps the dressing
    zones: [...chain(drip, ZONES), { kind: 'lake', from: drip.frac('lakeA'), to: drip.frac('lakeB') }],
    landmarks: [],
    name: 'THE DRIP',
    subtitle: `Plastic falls like snow and hardens on the hill, ${(drip.length / 1000).toFixed(1)} km`,
    surface: 'dirt',
    width: 13,
    margin: 5,
    points: even(drip.points),
    bumps: null,
    // two to fly off, and three low rolls where beads have drifted over the road
    jumps: [{ sFrac: drip.frac('j1'), height: 1.5, width: 20 }, { sFrac: drip.frac('j2'), height: 1.6, width: 21 }, { sFrac: drip.frac('j1') - 330 / drip.length, height: 0.4, width: 18 }, { sFrac: drip.frac('silos') + 40 / drip.length, height: 0.45, width: 18 }, { sFrac: drip.frac('works') - 60 / drip.length, height: 0.4, width: 18 }],
    tunnels: [],
    bridges: [],
    villages: [],
    offroad: { grip: 0.6, topSpeed: 0.62, drag: 0.045 },
    bikeMods: {
      sport: { grip: 0.89, topSpeed: 0.86, accel: 0.95 },
      cross: { grip: 1.0, topSpeed: 0.97, accel: 1.0 },
    },
    colors: {
      sky: 0xaeb4b0, fog: 0xc0b8a8, ground: 0x8a8274,
      road: '#b8ae96', roadEdge: '#d8d0bc', shoulder: 0x9a9080,
      wallA: '#d8d0bc', wallB: '#8a4a3a',
    },
    fogDist: 820,
    scenery: 'cactus',
    sunAt: 58, // the sun shines through the curtain of the pour whichever way it is ridden
    // the places the scenery is hung on, from this end (dripZones.js)
    marks: Object.fromEntries(['beads', 'j1', 'silos', 'pour', 'cutA', 'cutB', 'curtA', 'curtB', 'samples', 'lakeA', 'lakeB', 'extruder', 'hallA', 'hallB', 'breath', 'j2', 'snowgate', 'works'].map((k) => [k, drip.frac(k)])),
  },
];

// low warm sun on old plastic: straw, tea and milk, with a cool grey-blue in the shade
export const DRIP_LOOKS = {
  drip: {
    sky: { zen: 0x74868e, hor: 0xe2cfa8, fog: 0xc4b394, sun: 0xffdca8, lit: 0xf6e6c8, dark: 0x7e7c78, az: 58, el: 23, cover: 0.46, dense: 0.32, city: 0.06, ridge: 0.45, smoke: 0.05, disc: 0.8, haloP: 8 },
    sun: 0xffe0b2, sunK: 5.0, env: 1.02, hills: 13, water: 0x3a3f3c,
    ground: { soil: 0x8a7d68, grass: 0x7a7450, rock: 0x8c8474, sand: 0xcbc1ac, gravel: 0xa49a86 },
    mix: { grass: 0.3, gravel: 0.35, sand: 0.25 }, road: { tar: 0x5a564c, dirt: 0x9a8a6c },
    flora: { kind: 'dead', trees: 0.3, bushes: 0.5, grass: 0.6, grassTint: 0x8c8458, leafTint: 0x5a5a30 },
    grade: { lift: [0.009, 0.009, 0.008], gain: [1.01, 1.0, 0.97], sat: 0.98, con: 1.07, shadow: [0.96, 1.0, 1.03] },
  },
};
export const DRIP_MOODS = {
  rags: { fog: 0xb0a07c, k: 0.5, dense: 1.3, sun: 0.95, amb: 0.9, ground: { grass: 1, mud: 0.3 } }, // the last of the wood's damp
  beads: { fog: 0xd8c6a0, k: 0.4, dense: 0.85, sun: 1.12, amb: 1.05, ground: { sand: 1 } }, // bright and dry
  pour: { fog: 0xcdb384, k: 0.55, dense: 1.05, sun: 1.12, amb: 0.95, ground: { sand: 0.25, rock: 0.4 } }, // honey
  samples: { fog: 0xcfc6b0, k: 0.45, dense: 0.8, sun: 1.1, amb: 1.12, ground: { lake: 1, sand: 0.1 } }, // wide and milky
  extruder: { fog: 0xa8906c, k: 0.6, dense: 1.3, sun: 1.05, amb: 0.8, ground: { urban: 0.8, rubble: 0.5 } }, // dust in the light
  breath: { fog: 0xdcc594, k: 0.35, dense: 0.7, sun: 1.2, amb: 1.1, ground: { grass: 0.7, field: 0.4 } }, // gold, and far
  snowgate: { fog: 0xd6cab2, k: 0.5, dense: 1.15, sun: 1.0, amb: 1.08, ground: { sand: 0.9, urban: 0.25 } }, // white with it
};
