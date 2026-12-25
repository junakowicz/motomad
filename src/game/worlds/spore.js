import { makeRoute, chain } from '../route.js';

// ---------------------------------------------------------------------------
// SPOREWOOD: a suburb that a forest of giant mushrooms has grown over.
//   lifted    a street of family houses, carried up by what grows under them
//   shelves   tower blocks and pylons with bracket fungus up their sides
//   market    a supermarket you ride through; its ceiling has become gills
//   stub      a motorway that ends in the air, with a fallen cap across it
//   inkwood   the dark: ink caps, a light of its own, and one fallen trunk
//   ring      open sky, and nine stems standing round it like a church
//   strings   people: lanterns, carved steps, rope bridges, Mothercap ahead
// What stands along it is in sporeZones.js, the mushrooms in sporeKit.js.
// ---------------------------------------------------------------------------
const sporewood = makeRoute([
  // lifted: an ordinary street, gently bent
  { s: 250, dy: 0 }, { a: -36, r: 180, dy: 2 }, { s: 120, dy: 2 }, { mark: 'j1' }, { s: 60, dy: 0 }, { a: 58, r: 115, dy: 1 }, { s: 90, dy: -1 }, { a: -30, r: 170, dy: -2 },
  { mark: 'shelves' },
  { s: 80, dy: -4 }, { a: -66, r: 82, dy: -4 }, { s: 165, dy: -6 }, { a: 74, r: 105, dy: -3 }, { s: 98, dy: -1 }, { a: -30, r: 190, dy: 0 }, { s: 32, dy: 0 },
  { mark: 'market' },
  { s: 120, dy: 0 }, { mark: 'hallA' }, { s: 156, dy: 0 }, { mark: 'hallB' }, { s: 66, dy: 0 }, { a: 78, r: 58, dy: 0 }, { s: 90, dy: 2 },
  { mark: 'stub' },
  { a: -42, r: 150, dy: 9 }, { s: 150, dy: 15 }, { a: -46, r: 140, dy: 8 }, { s: 150, dy: 2 }, { mark: 'cap' }, { s: 130, dy: 0 }, { mark: 'j2' }, { a: 34, r: 230, dy: -4 }, { s: 100, dy: -11 },
  { mark: 'inkwood' },
  { s: 60, dy: -7 }, { a: 128, r: 46, dy: -7 }, { s: 130, dy: -9 }, { a: -62, r: 90, dy: -4 }, { s: 110, dy: 0 }, { mark: 'trunkA' }, { a: 96, r: 205, dy: 1 }, { mark: 'trunkB' },
  { s: 70, dy: 2 },
  { mark: 'ring' },
  { a: -52, r: 105, dy: 5 }, { s: 90, dy: 4 }, { mark: 'j3' }, { s: 70, dy: 0 }, { a: -64, r: 185, dy: 1 }, { s: 110, dy: 4 }, { a: 46, r: 125, dy: 6 },
  { mark: 'strings' },
  { s: 130, dy: 9 }, { a: -72, r: 78, dy: 8 }, { s: 120, dy: 10 }, { a: 98, r: 64, dy: 7 }, { s: 115, dy: 9 }, { a: -40, r: 180, dy: 3 }, { s: 170, dy: 3 }, { a: 24, r: 330, dy: 0 }, { s: 244, dy: 0 },
]);

export const SPORE_TRACKS = [
  {
    id: 'sporewood',
    zones: chain(sporewood, [['lifted', 0], ['shelves', 'shelves'], ['market', 'market'], ['stub', 'stub'], ['inkwood', 'inkwood'], ['ring', 'ring'], ['strings', 'strings']]),
    landmarks: [],
    name: 'SPOREWOOD',
    subtitle: `Under caps as wide as houses, ${(sporewood.length / 1000).toFixed(1)} km`,
    surface: 'dirt',
    width: 13,
    margin: 5.5,
    points: sporewood.points,
    bumps: { amp: 0.5, wavelength: 64 },
    jumps: [{ sFrac: sporewood.frac('j1'), height: 1.3, width: 13 }, { sFrac: sporewood.frac('j2'), height: 1.9, width: 17 }, { sFrac: sporewood.frac('j3'), height: 1.7, width: 15 }],
    tunnels: [],
    bridges: [],
    villages: [],
    offroad: { grip: 0.6, topSpeed: 0.62, drag: 0.045 },
    bikeMods: {
      sport: { grip: 0.88, topSpeed: 0.85, accel: 0.95 },
      cross: { grip: 1.0, topSpeed: 0.97, accel: 1.03 },
    },
    colors: {
      sky: 0xa8a890, fog: 0xa89c80, ground: 0x5a4a38,
      road: '#6b5a44', roadEdge: '#8c7f5e', shoulder: 0x55492f,
      wallA: '#8a6a3c', wallB: '#c2b69b',
    },
    fogDist: 700,
    scenery: 'cactus',
    // the places the scenery is hung on, from this end (sporeZones.js)
    marks: Object.fromEntries(['shelves', 'market', 'stub', 'inkwood', 'ring', 'strings', 'j1', 'j2', 'j3', 'hallA', 'hallB', 'cap', 'trunkA', 'trunkB'].map((k) => [k, sporewood.frac(k)])),
  },
];

// low light under a high roof: earth, bone and wet black, with moss for the only green
export const SPORE_LOOKS = {
  sporewood: {
    sky: { zen: 0x5f6a68, hor: 0xc6b48c, fog: 0xa3977a, sun: 0xffe2ac, lit: 0xe9dcbc, dark: 0x4a4a42, az: 34, el: 30, cover: 0.58, dense: 0.3, city: 0.25, ridge: 0.6, smoke: 0.1, disc: 0.7, haloP: 8 },
    sun: 0xffe4b8, sunK: 4.6, env: 1.0, exposure: 1.04, hills: 24, water: 0x17130f,
    ground: { soil: 0x6a5740, grass: 0x666238, rock: 0x6e675b, sand: 0x8a7a5a, gravel: 0x726a5e },
    mix: { grass: 0.7, gravel: 0.18, sand: 0.05 }, road: { tar: 0x4d4943, dirt: 0x75624a },
    flora: { kind: 'dead', trees: 0.5, bushes: 1.4, grass: 0.95, grassTint: 0x6f6a42, leafTint: 0x5a5a30 },
    grade: { lift: [0.010, 0.010, 0.006], gain: [1.0, 1.0, 0.96], sat: 0.98, con: 1.08, shadow: [0.96, 1.01, 1.0] },
  },
};
export const SPORE_MOODS = {
  lifted: { fog: 0xc0b290, k: 0.4, dense: 1.05, sun: 1.08, amb: 1.0, ground: { grass: 1, urban: 0.5 } }, // a warm morning, too quiet
  shelves: { fog: 0x68705f, k: 0.75, dense: 1.75, sun: 0.7, amb: 0.8, ground: { rubble: 0.6, grass: 0.5, urban: 0.9 } }, // green-grey, damp
  market: { fog: 0xaaa58f, k: 0.5, dense: 1.25, sun: 1.0, amb: 0.9, ground: { rubble: 0.8, urban: 1 } }, // dust in the light
  stub: { fog: 0xa9b3b4, k: 0.6, dense: 0.8, sun: 1.15, amb: 1.1, ground: { grass: 0.8 } }, // cool and wide open
  inkwood: { fog: 0x151b1a, k: 0.96, dense: 2.7, sun: 0.26, amb: 0.4, ground: { mud: 1, urban: 0.3 } }, // night at noon
  ring: { fog: 0xd8c48f, k: 0.45, dense: 0.85, sun: 1.3, amb: 1.05, ground: { grass: 1, urban: 0.4 } }, // gold
  strings: { fog: 0x9a7650, k: 0.62, dense: 1.3, sun: 0.85, amb: 0.8, ground: { grass: 0.8 } }, // late, with the lamps lit
};
