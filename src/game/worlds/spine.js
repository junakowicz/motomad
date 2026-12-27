import { makeRoute, chain } from '../route.js';
import { dig } from './spineLand.js';

// ---------------------------------------------------------------------------
// THE LONG BACK: along the body of something that was grown to carry a load,
// walked here and lay down. Nobody says so; the road shows it bit by bit.
//   plots     the test field: what was tried first, in rows, with number plates
//   tailroad  the tail comes out of the ground, a car, a house, a church high
//   longback  the road goes where the cord went, under one arch after another
//   ribhall   ribs of sixty metres, and people who live up there
//   prints    the plain it came across, and for the first time all of it at once
//   hipbone   up over the thigh and round the open knee, then down the shin
//   shoulder  a cutting between bone and sinew, and the lights of Marrow
// What stands along it: spineZones.js. Ground of its own: spineLand.js. Bones: spineBones.js.
// ---------------------------------------------------------------------------
const spine = makeRoute([
  { mark: 'plots' }, { s: 230, dy: 0 }, { a: -18, r: 320, dy: 1 }, { s: 70, dy: 1 }, { a: 30, r: 230, dy: 0 }, { s: 100, dy: -1 }, { a: -12, r: 380, dy: 0 },
  // fast esses, every bend round one bone of the tail
  { mark: 'tail' }, { s: 40, dy: 0 }, { a: 26, r: 190, dy: 0 }, { a: -52, r: 185, dy: 1 }, { a: 56, r: 175, dy: 1 }, { a: -60, r: 165, dy: 1 }, { a: 58, r: 160, dy: 2 }, { a: -28, r: 210, dy: 1 },
  { mark: 'back' }, { s: 90, dy: 4 }, { a: 28, r: 360, dy: 3 }, { s: 60, dy: 0 }, { mark: 'j1' }, { s: 90, dy: 0 }, { a: -50, r: 290, dy: 1 }, { s: 50, dy: 0 }, { a: 40, r: 320, dy: 2 }, { s: 60, dy: 1 },
  { mark: 'hall' }, { s: 60, dy: 0 }, { a: -14, r: 700, dy: -1 }, { s: 110, dy: 0 }, { a: 10, r: 700, dy: 1 }, { s: 40, dy: 1 },
  { mark: 'plain' }, { s: 60, dy: 4 }, { a: -62, r: 255, dy: -2 }, { mark: 'walkA' }, { s: 230, dy: -13 }, { mark: 'walkB' }, { a: 40, r: 320, dy: 0 }, { s: 50, dy: 1 },
  // the one hard part: tight up round the socket, over the thigh, round the knee, and a drop
  { mark: 'hip' }, { s: 70, dy: 3 }, { a: 72, r: 82, dy: 8 }, { s: 60, dy: 7 }, { a: -116, r: 55, dy: 6 }, { s: 34, dy: 1 },
  { mark: 'thighA' }, { s: 165, dy: 3 }, { mark: 'thighB' }, { s: 16, dy: 0 }, { mark: 'kneeA' }, { a: 150, r: 62, dy: 0 }, { mark: 'kneeB' },
  { s: 34, dy: 0 }, { mark: 'j2' }, { s: 62, dy: -6 }, { a: -62, r: 92, dy: -8.6 }, { s: 42, dy: -3.7 }, { s: 42, dy: -3.5 }, { a: -48, r: 125, dy: -5.2 }, { s: 50, dy: -1 },
  { mark: 'shoulder' }, { s: 40, dy: 0 }, { a: 58, r: 125, dy: 1 }, { s: 60, dy: 1 }, { a: -78, r: 108, dy: 1 }, { s: 70, dy: 0 }, { a: 52, r: 150, dy: 1 }, { s: 50, dy: 0 }, { a: -30, r: 260, dy: -1 },
  { mark: 'lights' }, { s: 110, dy: 0 }, { a: 12, r: 480, dy: 0 }, { s: 310, dy: 0 },
]);

export const SPINE_TRACKS = [
  {
    id: 'spine',
    zones: chain(spine, [['plots', 0], ['tailroad', 'tail'], ['longback', 'back'], ['ribhall', 'hall'], ['prints', 'plain'], ['hipbone', 'hip'], ['shoulder', 'shoulder']]),
    landmarks: [],
    name: 'THE LONG BACK',
    subtitle: `Up the back of something that lay down, ${(spine.length / 1000).toFixed(1)} km`,
    surface: 'asphalt',
    width: 13.5,
    margin: 5,
    points: spine.points,
    fine: true, // every 3 m step really is 3 m, or a bike hops where the road only bends
    bumps: null, // it was laid by people who had time
    jumps: [{ sFrac: spine.frac('j1'), height: 1.5, width: 14 }, { sFrac: spine.frac('j2'), height: 1.3, width: 13 }],
    tunnels: [],
    bridges: [{ from: spine.frac('thighA'), to: spine.frac('thighB'), own: true }], // own: the scenery brings the bridge
    villages: [],
    railsAtBends: true,
    dig, // the ground gives way to feet of that size
    offroad: { grip: 0.6, topSpeed: 0.62, drag: 0.045 },
    bikeMods: {
      sport: { grip: 1.0, topSpeed: 1.0, accel: 1.0 },
      cross: { grip: 0.92, topSpeed: 0.92, accel: 1.0 },
    },
    colors: {
      sky: 0xaeb4b0, fog: 0xc0b8a8, ground: 0x8a8274,
      road: '#5c5a54', roadEdge: '#d8d0bc', shoulder: 0x9a9080,
      wallA: '#d8d0bc', wallB: '#8a4a3a',
    },
    fogDist: 860,
    scenery: 'cactus',
    // the places the scenery is hung on, from this end
    marks: Object.fromEntries(['tail', 'back', 'j1', 'hall', 'plain', 'walkA', 'walkB', 'hip', 'thighA', 'thighB', 'kneeA', 'kneeB', 'j2', 'shoulder', 'lights'].map((k) => [k, spine.frac(k)])),
  },
];

// a high lid of cloud with one warm tear in it, low ahead on the left
export const SPINE_LOOKS = {
  spine: {
    sky: { zen: 0x59676f, hor: 0xa9aca4, fog: 0x969b98, sun: 0xffdcb0, lit: 0xd6d5cd, dark: 0x50575a, az: 32, el: 20, cover: 0.80, dense: 0.46, city: 0, ridge: 0.45, smoke: 0.04, disc: 0.4, haloP: 17, glow: 0.46 },
    sun: 0xffe6c8, sunK: 3.8, env: 1.25, hills: 16, water: 0x23262a,
    ground: { soil: 0x6f695d, grass: 0x73724e, rock: 0x7e7a70, sand: 0x948d7c, gravel: 0x8c867a },
    mix: { grass: 0.55, gravel: 0.34, sand: 0.02 }, road: { tar: 0x4c4b48, dirt: 0x8d8470 },
    flora: { kind: 'dead', trees: 0.08, bushes: 0.16, grass: 0.7, grassTint: 0x77745c, leafTint: 0x55563c },
    grade: { lift: [0.008, 0.010, 0.011], gain: [1.0, 1.0, 0.98], sat: 0.94, con: 1.08, shadow: [0.95, 1.0, 1.04] },
  },
};
export const SPINE_MOODS = {
  plots: { fog: 0xa3a7a4, k: 0.4, dense: 1.15, sun: 0.8, amb: 1.05, ground: { field: 0.35, grass: 0.4 } }, // flat grey morning, nothing casts much of a shadow
  tailroad: { fog: 0x9ca19d, k: 0.45, dense: 1.0, sun: 1.0, amb: 1.0, ground: { grass: 0.5 } },
  longback: { fog: 0x92948e, k: 0.5, dense: 1.1, sun: 1.3, amb: 0.9, ground: { rubble: 0.5 } }, // light and shade by turns
  ribhall: { fog: 0xa39c90, k: 0.55, dense: 1.3, sun: 1.35, amb: 0.88, ground: { mud: 0.4, rubble: 0.3 } }, // the warm break in the clouds stands in the windows
  prints: { fog: 0xa9b0b1, k: 0.55, dense: 0.7, sun: 0.95, amb: 1.15, ground: { mud: 0.7, grass: 0.4 } }, // cold and wide
  hipbone: { fog: 0x9da19e, k: 0.45, dense: 0.8, sun: 1.15, amb: 1.0, ground: { rock: 0.5 } },
  shoulder: { fog: 0x968d80, k: 0.55, dense: 1.3, sun: 0.9, amb: 0.8, ground: { mud: 0.4, rock: 0.4 } }, // late, with lamps
};
