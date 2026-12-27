import { DITCH_LOOKS, DITCH_MOODS } from './worlds/ditch.js';
import { SPORE_LOOKS, SPORE_MOODS } from './worlds/spore.js';
import { LAUNCH_LOOKS, LAUNCH_MOODS } from './worlds/launch.js';
import { BITO_LOOKS, BITO_MOODS } from './worlds/bito.js';

// ---------------------------------------------------------------------------
// Art direction. Every stage gets its own weather, light and dirt, and every
// zone along a stage bends that mood again — so one road reads as a journey
// through different places instead of the same field for six kilometres.
//
// sky:  zen/hor/fog/lit/dark are colours, az/el the sun in degrees (az is
//       relative to the stage's opening straight, so 20..60 keeps it in view)
// ground: tints multiplied over the baked soil/grass/rock/sand layers
// mix:  how much grass, stones and sand the open ground carries
// hills: metres of relief away from the road
// ---------------------------------------------------------------------------

const BASE = {
  sky: {
    zen: 0x4c5a66, hor: 0xb7a58c, fog: 0xb09a7e, sun: 0xffc98a, lit: 0xf2dcc0, dark: 0x4b4a4d,
    ground: 0x5a4c3c, az: 38, el: 15, cover: 0.56, dense: 0.24, ridge: 0.7, city: 0.7, smoke: 0.5,
    disc: 1, haloP: 9,
  },
  sun: 0xffd2a0, sunK: 5.2, env: 1.0, exposure: 1.0,
  ground: { soil: 0xb39a7c, grass: 0xa8965e, rock: 0xa39685, sand: 0xc2aa84, gravel: 0x9d9488 },
  mix: { grass: 0.55, gravel: 0.35, sand: 0.2 },
  road: { tar: 0x6b6762, dirt: 0x9a8060 },
  hills: 34, hillScale: 1, water: 0x20302e,
  flora: { kind: 'dead', trees: 1, bushes: 1, grass: 1, grassTint: 0xb59e62, leafTint: 0x6d6a3a },
  grade: { lift: [0.012, 0.010, 0.006], gain: [1.03, 1.0, 0.94], sat: 0.92, con: 1.06, shadow: [0.94, 1.0, 1.06] },
};

const merge = (a, b) => {
  const o = { ...a };
  for (const k in b || {}) {
    o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(a[k] || {}, b[k]) : b[k];
  }
  return o;
};

const LOOKS = {
  ...DITCH_LOOKS, ...SPORE_LOOKS, ...LAUNCH_LOOKS, ...BITO_LOOKS, // the south and the east
  // sulphur sunset over a dead coast road
  riviera: {
    sky: { zen: 0x465a6c, hor: 0xcfa36e, fog: 0xb99468, sun: 0xffb56a, lit: 0xffdcae, dark: 0x57504e, az: 28, el: 13, cover: 0.55, smoke: 0.7, city: 0.9 },
    sun: 0xffc284, hills: 30,
  },
  // cold rain-washed gorge under a lid of cloud
  valley: {
    sky: { zen: 0x5c6a72, hor: 0x9da9a8, fog: 0x8e9b99, sun: 0xf5ead2, lit: 0xd3d8d6, dark: 0x4e585c, az: 40, el: 27, cover: 0.68, dense: 0.34, city: 0.2, ridge: 1.3, smoke: 0.15, disc: 0.5 },
    sun: 0xf4e8d4, sunK: 4.0, env: 1.15, hills: 85,
    ground: { soil: 0x83745e, grass: 0x7f8152, rock: 0x8b8a84, sand: 0x9d917c, gravel: 0x85837e },
    mix: { grass: 0.75, gravel: 0.3, sand: 0 },
    flora: { kind: 'conifer', trees: 1, grassTint: 0x8d8c55, leafTint: 0x55603a },
    grade: { lift: [0.006, 0.011, 0.014], gain: [0.96, 1.0, 1.02], sat: 0.84, con: 1.08, shadow: [0.92, 1.0, 1.07] },
  },
  // storm front coming in off the sea, hard light under it
  cliffs: {
    sky: { zen: 0x33424f, hor: 0x9fb0b4, fog: 0x8fa0a4, sun: 0xffe6bd, lit: 0xe9e6da, dark: 0x343d46, az: 48, el: 20, cover: 0.66, dense: 0.2, city: 0.4, ridge: 0.4, smoke: 0.2 },
    sun: 0xffe2b8, sunK: 5.4, hills: 40, water: 0x1a3038,
    ground: { soil: 0x96876f, grass: 0x92905c, rock: 0x9c9890, sand: 0xb7aa92 },
    mix: { grass: 0.62, gravel: 0.45, sand: 0.12 },
    flora: { kind: 'palm', grassTint: 0xa09a60 },
    grade: { lift: [0.004, 0.010, 0.016], gain: [0.98, 1.0, 1.01], sat: 0.9, con: 1.1, shadow: [0.9, 1.0, 1.08] },
  },
  // fever-green jungle rot
  isla: {
    sky: { zen: 0x52665f, hor: 0xb5b98c, fog: 0x98a47c, sun: 0xfff0b0, lit: 0xe8e6bc, dark: 0x4b574c, az: 32, el: 24, cover: 0.6, city: 0.25, ridge: 1.0, smoke: 0.2 },
    sun: 0xfff0be, sunK: 4.6, hills: 55, water: 0x1f3a2f,
    ground: { soil: 0x7d6a50, grass: 0x737b40, rock: 0x7f8272, sand: 0x9d9168 },
    mix: { grass: 0.85, gravel: 0.2, sand: 0 },
    flora: { kind: 'jungle', bushes: 2.2, grass: 1.5, grassTint: 0x7f8c42, leafTint: 0x4f6a2c },
    grade: { lift: [0.008, 0.012, 0.004], gain: [1.0, 1.0, 0.94], sat: 0.84, con: 1.07, shadow: [0.94, 1.03, 0.98] },
  },
  // blood-orange evening over burned-out villas
  corniche: {
    sky: { zen: 0x3c4560, hor: 0xe08a55, fog: 0xc08262, sun: 0xff9450, lit: 0xffc08a, dark: 0x5a4650, az: 24, el: 8, cover: 0.52, smoke: 0.4, city: 0.6, ridge: 0.6 },
    sun: 0xffa468, sunK: 5.6, hills: 55, water: 0x2a2c38,
    ground: { soil: 0xa8876a, grass: 0xa58c56, rock: 0xa08a78 },
    flora: { kind: 'palm', grassTint: 0xb8985a },
    grade: { lift: [0.014, 0.008, 0.012], gain: [1.05, 0.98, 0.93], sat: 0.98, con: 1.07, shadow: [0.95, 0.96, 1.08] },
  },
  // iron-red gorge, dust hanging in the light
  canyon: {
    sky: { zen: 0x7a6a62, hor: 0xd99a68, fog: 0xc08457, sun: 0xffcf94, lit: 0xffdfb8, dark: 0x7a5c4c, az: 34, el: 22, cover: 0.42, dense: 0.3, smoke: 0.1, city: 0, ridge: 1.5 },
    sun: 0xffd09c, sunK: 5.8, hills: 95,
    ground: { soil: 0xb57a50, grass: 0xa88a55, rock: 0xb57352, sand: 0xc48e60, gravel: 0xa3765a, },
    mix: { grass: 0.15, gravel: 0.5, sand: 0.45 }, road: { tar: 0x6e645c, dirt: 0xac7348 },
    flora: { kind: 'desert', trees: 0.7, grass: 0.45, grassTint: 0xb8935a },
    grade: { lift: [0.014, 0.007, 0.003], gain: [1.05, 0.99, 0.92], sat: 1.0, con: 1.08, shadow: [1.0, 0.97, 1.0] },
  },
  // monsoon light through drowned forest
  kampong: {
    sky: { zen: 0x4b5a5a, hor: 0x9aa794, fog: 0x7f8e7c, sun: 0xf3f0cc, lit: 0xcfd6c6, dark: 0x465250, az: 42, el: 30, cover: 0.74, dense: 0.36, city: 0.1, ridge: 0.9, smoke: 0.2, disc: 0.3 },
    sun: 0xf0ecd0, sunK: 3.7, env: 1.15, hills: 40, water: 0x27352a,
    ground: { soil: 0x6d5a44, grass: 0x687040, rock: 0x74776c, sand: 0x857a5e },
    mix: { grass: 0.9, gravel: 0.15, sand: 0 }, road: { tar: 0x5d5c58, dirt: 0x77614a },
    flora: { kind: 'jungle', bushes: 2.4, grass: 1.6, grassTint: 0x72803c, leafTint: 0x435e2a },
    grade: { lift: [0.005, 0.011, 0.008], gain: [0.97, 1.02, 0.95], sat: 0.88, con: 1.08, shadow: [0.92, 1.02, 1.0] },
  },
  neo: {
    sky: { zen: 0x05070e, hor: 0x1d1a2c, fog: 0x17182a, sun: 0x8fa4d8, lit: 0x3a3448, dark: 0x0b0c14, ground: 0x0a0a10, az: 40, el: 32, cover: 0.62, city: 1.4, ridge: 0.25, smoke: 0.6, disc: 0.25, haloP: 30, glow: 0.12 },
    sun: 0x9db4e8, sunK: 0.7, env: 1.5, exposure: 1.35, hills: 8,
    ground: { soil: 0x5c5852, grass: 0x55563f, rock: 0x66666a, sand: 0x6a655c, gravel: 0x68686a },
    mix: { grass: 0.2, gravel: 0.75, sand: 0.05 }, road: { tar: 0x4a4a4d, dirt: 0x5a5048 },
    flora: { kind: 'dead', trees: 0.3, grass: 0.4 },
    grade: { lift: [0.004, 0.006, 0.013], gain: [1.02, 0.98, 1.06], sat: 1.08, con: 1.06, shadow: [0.92, 0.98, 1.12] },
  },
  // white-hot noon with a dust wall on the horizon
  mojave: {
    sky: { zen: 0x7a8890, hor: 0xe2bd88, fog: 0xd0a876, sun: 0xffe3b4, lit: 0xfff0d6, dark: 0x9a8268, az: 30, el: 26, cover: 0.38, dense: 0.34, city: 0.15, ridge: 1.0, smoke: 0.15 },
    sun: 0xffe2b6, sunK: 6.0, hills: 48,
    ground: { soil: 0xc09a6c, grass: 0xb59c60, rock: 0xb08a68, sand: 0xd0ab78, gravel: 0xad9072 },
    mix: { grass: 0.15, gravel: 0.42, sand: 0.6 }, road: { tar: 0x66605a, dirt: 0xad8659 },
    flora: { kind: 'desert', trees: 0.9, grass: 0.5, grassTint: 0xc0a262 },
    grade: { lift: [0.012, 0.008, 0.003], gain: [1.04, 1.0, 0.93], sat: 0.95, con: 1.05, shadow: [1.0, 0.98, 1.0] },
  },
  // the forest is still burning somewhere
  firebreak: {
    sky: { zen: 0x4e4a4c, hor: 0xb08468, fog: 0x86705f, sun: 0xff8a48, lit: 0xe0a880, dark: 0x352e2e, az: 26, el: 14, cover: 0.62, dense: 0.4, city: 0, ridge: 1.3, smoke: 1 },
    sun: 0xffbe90, sunK: 4.6, hills: 75,
    ground: { soil: 0x6c5a4a, grass: 0x6f6540, rock: 0x716a64, sand: 0x7e7162, gravel: 0x6e6862 },
    mix: { grass: 0.5, gravel: 0.35, sand: 0.2 }, road: { tar: 0x57534f, dirt: 0x71624f },
    flora: { kind: 'conifer', trees: 0.9, grassTint: 0x8c7a48, leafTint: 0x4a4a2c, char: 0.45 },
    grade: { lift: [0.012, 0.006, 0.004], gain: [1.03, 0.99, 0.95], sat: 0.72, con: 1.04, shadow: [0.95, 0.97, 1.03] },
  },
  // blinding salt, bruised sky
  saltpan: {
    sky: { zen: 0x56687a, hor: 0xd8d2c4, fog: 0xc9c1b0, sun: 0xfff2d8, lit: 0xfffaf0, dark: 0x77818a, az: 36, el: 25, cover: 0.46, dense: 0.22, city: 0.25, ridge: 0.5, smoke: 0.1 },
    sun: 0xfff0d6, sunK: 5.0, hills: 12,
    ground: { soil: 0xd8cebc, grass: 0xb9ac7c, rock: 0xc4b8a4, sand: 0xeae2d2, gravel: 0xc2b8a6 },
    mix: { grass: 0.08, gravel: 0.12, sand: 0.5 }, road: { tar: 0x6d6963, dirt: 0xb8a68a },
    flora: { kind: 'desert', trees: 0.35, grass: 0.3, grassTint: 0xc6b480 },
    grade: { lift: [0.006, 0.008, 0.012], gain: [1.01, 1.0, 0.98], sat: 0.86, con: 1.08, shadow: [0.93, 0.99, 1.07] },
  },
  mangrove: {
    sky: { zen: 0x4d5a4c, hor: 0x9fa57a, fog: 0x7d8763, sun: 0xf0e6a6, lit: 0xcfcf9e, dark: 0x424b3a, az: 40, el: 22, cover: 0.72, dense: 0.4, city: 0.05, ridge: 0.5, smoke: 0.3, disc: 0.5 },
    sun: 0xeee0a8, sunK: 3.9, env: 1.1, hills: 16, water: 0x252a18,
    ground: { soil: 0x5f5038, grass: 0x606838, rock: 0x696a58, sand: 0x7a6c4a },
    mix: { grass: 0.8, gravel: 0.1, sand: 0.1 }, road: { tar: 0x504e48, dirt: 0x6c5a40 },
    flora: { kind: 'jungle', bushes: 2.2, grass: 1.7, grassTint: 0x747a38, leafTint: 0x46552a },
    grade: { lift: [0.008, 0.012, 0.003], gain: [1.0, 1.02, 0.87], sat: 0.9, con: 1.08, shadow: [0.95, 1.03, 0.95] },
  },
  quarry: {
    sky: { zen: 0x66696c, hor: 0xc4a684, fog: 0xa98f72, sun: 0xffd9a8, lit: 0xeedcc4, dark: 0x5c5650, az: 34, el: 18, cover: 0.58, city: 0.4, ridge: 0.9, smoke: 0.5 },
    sun: 0xffd4a2, sunK: 5.0, hills: 60,
    ground: { soil: 0x9f8467, grass: 0x97875a, rock: 0xa4917a, sand: 0xb0966f, gravel: 0x9a8c7b },
    mix: { grass: 0.15, gravel: 0.8, sand: 0.25 }, road: { tar: 0x605b56, dirt: 0x917252 },
    flora: { kind: 'dead', trees: 0.6, grass: 0.5 },
  },
  // violet storm dusk on the wreck beach
  dunecoast: {
    sky: { zen: 0x353d52, hor: 0xb08e8c, fog: 0x94828a, sun: 0xffb48c, lit: 0xe8c4b4, dark: 0x3b3c4c, az: 30, el: 11, cover: 0.6, dense: 0.24, city: 0.5, ridge: 0.3, smoke: 0.2 },
    sun: 0xffbf98, sunK: 5.0, hills: 22, water: 0x232c38,
    ground: { soil: 0xab9880, grass: 0xa59c6c, rock: 0x95908a, sand: 0xc9b596, gravel: 0xa19a90 },
    mix: { grass: 0.45, gravel: 0.1, sand: 0.75 }, road: { tar: 0x605e5c, dirt: 0xa08c70 },
    flora: { kind: 'palm', trees: 0.6, grass: 1.2, grassTint: 0xb0a46c },
    grade: { lift: [0.010, 0.007, 0.014], gain: [1.02, 0.98, 1.0], sat: 0.94, con: 1.07, shadow: [0.95, 0.95, 1.1] },
  },
  // the morning after a storm: washed air, chalk, a cold green sea
  seacliffs: {
    sky: { zen: 0x3f6076, hor: 0xc2cfcb, fog: 0xa9bfc2, sun: 0xfff0d0, lit: 0xf6f2e6, dark: 0x5d6b75, az: 62, el: 31, cover: 0.5, dense: 0.2, city: 0.12, ridge: 0.25, smoke: 0.1 },
    sun: 0xfff0d6, sunK: 6.2, hills: 34, water: 0x245a60,
    ground: { soil: 0xc4bba4, grass: 0x8d9a58, rock: 0xe6e1d2, sand: 0xd8d0ba, gravel: 0xcfc8b6 },
    mix: { grass: 0.85, gravel: 0.25, sand: 0.05 }, road: { tar: 0x6c6b68, dirt: 0xb0a68e },
    flora: { kind: 'dead', trees: 0.5, bushes: 1, grass: 1.1, grassTint: 0x9aa65c },
    grade: { lift: [0.004, 0.009, 0.013], gain: [1.0, 1.01, 1.0], sat: 0.95, con: 1.1, shadow: [0.92, 1.01, 1.07] },
  },
  // blue hour on the holy mountain: last gold on the peaks, lamps still lit
  ascent: {
    sky: { zen: 0x27364f, hor: 0xd8a486, fog: 0x7f8aa2, sun: 0xffb27a, lit: 0xf0c4a8, dark: 0x3c465c, az: 30, el: 10, cover: 0.44, dense: 0.24, city: 0, ridge: 2.0, smoke: 0.05, haloP: 11 },
    sun: 0xffbd8a, sunK: 4.2, env: 1.0, exposure: 1.06, hills: 60, water: 0x1a2836,
    ground: { soil: 0x7d7466, grass: 0x74764e, rock: 0x7e7d80, sand: 0xe2e8ee, gravel: 0x84827e },
    mix: { grass: 0.6, gravel: 0.45, sand: 0 }, road: { tar: 0x5a5a5e, dirt: 0x756a5c },
    flora: { kind: 'conifer', trees: 0.9, grass: 0.8, grassTint: 0x8a8656, leafTint: 0x46543c },
    grade: { lift: [0.006, 0.008, 0.016], gain: [1.02, 0.99, 1.02], sat: 0.96, con: 1.09, shadow: [0.9, 0.97, 1.12] },
  },
};

// per-zone bend of the mood: fog tint (mixed in by k), density multiplier,
// sun and ambient scaling, and what the ground turns into
export const ZONE_MOODS = {
  ...DITCH_MOODS, ...SPORE_MOODS, ...LAUNCH_MOODS, ...BITO_MOODS,
  burned: { fog: 0x4a3a30, k: 0.55, dense: 1.7, sun: 0.75, amb: 0.8, ground: { ash: 1 } },
  barren: { fog: 0xc2b294, k: 0.25, dense: 1.25, sun: 1.1, amb: 1.0, ground: { crack: 1 } },
  grove: { fog: 0x5d6a4a, k: 0.28, dense: 1.35, sun: 0.92, amb: 0.85, ground: { grass: 1 } },
  town: { fog: 0x7d776e, k: 0.4, dense: 1.5, sun: 0.95, amb: 0.9, ground: { rubble: 1 } },
  lake: { fog: 0x90a09a, k: 0.35, dense: 1.6, sun: 0.95, amb: 1.05, ground: { mud: 1 } },
  cut: { fog: 0x8d7a66, k: 0.25, dense: 1.2, sun: 1.0, amb: 0.85, ground: { rock: 1 } },
  fields: { fog: 0xc9a968, k: 0.2, dense: 0.9, sun: 1.1, amb: 1.0, ground: { field: 1 } },
  orchard: { fog: 0xa8a07c, k: 0.2, dense: 1.1, sun: 1.0, amb: 1.0, ground: { grass: 0.7 } },
  dunes: { fog: 0xd0ab7a, k: 0.4, dense: 1.4, sun: 1.05, amb: 1.05, ground: { sand: 1 } },
  spires: { fog: 0xb08a68, k: 0.3, dense: 1.15, sun: 1.05, amb: 0.95, ground: { rock: 0.6 } },
  // the ocean road: edge = turf before the drop (x100 m), wall = rock inland
  terrace: { fog: 0xaebfbd, k: 0.2, dense: 1.0, sun: 1.0, amb: 1.0, ground: { edge: 0.34, urban: 0.5 } },
  shelf: { fog: 0xb6cbcd, k: 0.3, dense: 0.8, sun: 1.05, amb: 1.0, ground: { edge: 0.02, wall: 1, rock: 0.5 } },
  hotels: { fog: 0xa5b0ae, k: 0.35, dense: 1.05, sun: 1.0, amb: 0.95, ground: { edge: 0.27, rubble: 0.7, urban: 0.8 } },
  wrecks: { fog: 0x9fb0ae, k: 0.4, dense: 1.0, sun: 0.95, amb: 0.95, ground: { edge: 0.03, wall: 0.35, mud: 0.3 } },
  downs: { fog: 0xbccbc0, k: 0.3, dense: 0.72, sun: 1.12, amb: 1.05, ground: { edge: 0.15, grass: 1 } },
  harbour: { fog: 0xacb9b8, k: 0.3, dense: 1.05, sun: 1.0, amb: 1.0, ground: { edge: 0.42, urban: 0.5 } },
  // the pilgrim road
  pilgrims: { fog: 0x6f7a80, k: 0.6, dense: 1.75, sun: 0.7, amb: 0.95, ground: { grass: 0.8 } },
  nave: { fog: 0x4f6072, k: 0.6, dense: 1.55, sun: 0.75, amb: 0.8, ground: { rubble: 0.8, urban: 1 } },
  stairs: { fog: 0x8f98ac, k: 0.35, dense: 1.15, sun: 1.0, amb: 0.95, ground: { rock: 0.7 } },
  cabletree: { fog: 0x8c8296, k: 0.4, dense: 1.05, sun: 1.05, amb: 0.95, ground: { rock: 0.4, rubble: 0.4 } },
  hand: { fog: 0xa59ab0, k: 0.3, dense: 0.8, sun: 1.1, amb: 1.0, ground: { rock: 1 } },
  snow: { fog: 0xb4bcd0, k: 0.45, dense: 0.8, sun: 1.12, amb: 1.05, ground: { rock: 0.5, drop: 1, edge: 0.015 } },
  halo: { fog: 0xc8b8c0, k: 0.45, dense: 0.72, sun: 1.2, amb: 1.05, ground: { rock: 0.3, drop: 1, edge: 0.26 } },
};

// The stage palettes above are written bold, like a mood board. Real air is
// greyer than that: pull haze and light toward neutral so colour comes from
// things (rust, moss, paint, sky) and not from a wash over the lens.
const soften = (hex, k, cool = 0) => {
  let r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
  const l = r * 0.3 + g * 0.59 + b * 0.11;
  r += (l - r) * k; g += (l - g) * k; b += (l - b) * k + cool;
  const c = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (c(r) << 16) | (c(g) << 8) | c(b);
};
export function getLook(id) {
  const L = merge(BASE, LOOKS[id]);
  if (id !== 'neo') {
    const s = L.sky;
    s.fog = soften(s.fog, 0.5, 6); s.hor = soften(s.hor, 0.38, 4); s.lit = soften(s.lit, 0.35, 4);
    s.sun = soften(s.sun, 0.22); s.zen = soften(s.zen, -0.35, 8); L.sun = soften(L.sun, 0.25);
    L.env *= 1.4; L.sunK *= 1.3;
  }
  if (id === 'neo') L.env *= 1.9;
  L.grade.gain = L.grade.gain.map((v) => 1 + (v - 1) * 0.4);
  return L;
}
