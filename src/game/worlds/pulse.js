import { makeRoute, chain } from '../route.js';

// ---------------------------------------------------------------------------
// LIVE WIRE: the last road of the south, from the bone of Marrow to the front
// desk of BITOMER. Everything the company knows runs along it, as light.
//   cord      a nerve as thick as a train comes out of the bone and keeps you
//             company; its squares wake up as you pass
//   stacks    a town of memory: cabinets as big as blocks of flats, a fast
//             narrow street, and one that fell over and is ridden through
//   junction  every bundle there is, tied in one knot, and the road under it
//   plain     the cord goes under and comes up as a delta of nerves; one lit sign: PLEASE WAIT
//   bridge    a deck held over a dry gorge by tendons
//   park      the staff car park, since a Friday sixty years ago
//   avenue    office plants as tall as houses, and the head office going on
//             floor by floor
// What stands along it is in pulseZones.js, what it is made of in pulseKit.js.
// ---------------------------------------------------------------------------
const pulse = makeRoute([
  // cord: open and quick, leaning from one side of the nerve to the other
  { s: 300, dy: 0 }, { a: -32, r: 270, dy: 2 }, { s: 150, dy: 2 }, { mark: 'over' }, { a: 46, r: 230, dy: -2 }, { s: 150, dy: -2 },
  { mark: 'warmstacks' },
  { s: 190, dy: 0 }, { a: 30, r: 175, dy: 0 }, { s: 100, dy: 0 }, { a: -44, r: 145, dy: 0 }, { s: 84, dy: 0 }, { mark: 'fallA' }, { s: 74, dy: 0 }, { mark: 'fallB' }, { s: 130, dy: 0 }, { a: 80, r: 74, dy: 0 }, { s: 190, dy: 0 }, { a: -22, r: 300, dy: 0 },
  { mark: 'junction' },
  { s: 150, dy: -1 }, { mark: 'knotA' }, { a: -112, r: 54, dy: -1 }, { mark: 'knotB' }, { s: 130, dy: 1 }, { a: 24, r: 220, dy: 1 },
  { mark: 'plain' },
  { s: 430, dy: -2 }, { a: 12, r: 900, dy: 0 }, { mark: 'j1' }, { s: 480, dy: 1 }, { a: -8, r: 1000, dy: 1 }, { s: 300, dy: 2 }, { mark: 'sign' }, { a: -74, r: 88, dy: 2 },
  { mark: 'bridge' },
  { s: 80, dy: 1 }, { mark: 'brA' }, { s: 70, dy: 1 }, { a: 50, r: 340, dy: 2 }, { s: 70, dy: -1 }, { mark: 'brB' }, { s: 110, dy: -2 }, { a: -58, r: 96, dy: -1 },
  { mark: 'park' },
  { s: 210, dy: 0 }, { a: 34, r: 175, dy: 0 }, { s: 90, dy: 0 }, { mark: 'j2' }, { s: 80, dy: 0 }, { a: -42, r: 150, dy: 1 }, { s: 130, dy: 1 },
  { mark: 'avenue' },
  { a: 26, r: 230, dy: 1 }, { s: 860, dy: 7 },
]);

export const PULSE_TRACKS = [
  {
    id: 'pulse',
    zones: chain(pulse, [['cord', 0], ['warmstacks', 'warmstacks'], ['junction', 'junction'], ['plain', 'plain'], ['bridge', 'bridge'], ['park', 'park'], ['avenue', 'avenue']]),
    landmarks: [],
    name: 'LIVE WIRE',
    subtitle: `Along the cables that lead into the machine, ${(pulse.length / 1000).toFixed(1)} km`,
    surface: 'asphalt', fine: true,
    night: true, neon: false, // dark, with lamps of its own; the signs of the city stay in the city
    newRoad: ['cord', 'warmstacks', 'junction', 'avenue'], // looked after to the last day, except where nobody important ever drove
    railsAtBends: true, ownRails: true, // the scenery casts its own
    width: 14,
    margin: 5,
    points: pulse.points,
    bumps: null,
    // a cable as thick as a cow under the road, and a speed bump nobody has slowed down for since
    jumps: [{ sFrac: pulse.frac('j1'), height: 1.9, width: 19 }, { sFrac: pulse.frac('j2'), height: 1.35, width: 14 }],
    tunnels: [],
    bridges: [{ from: pulse.frac('brA'), to: pulse.frac('brB'), water: false, own: true, deep: 46 }],
    villages: [],
    offroad: { grip: 0.6, topSpeed: 0.62, drag: 0.045 },
    bikeMods: {
      sport: { grip: 1.0, topSpeed: 1.02, accel: 1.0 },
      cross: { grip: 0.92, topSpeed: 0.93, accel: 1.0 },
    },
    colors: {
      sky: 0x1c2230, fog: 0x2a2b30, ground: 0x3a362e,
      road: '#26272b', roadEdge: '#b8a987', shoulder: 0x4a4438,
      wallA: '#a8906a', wallB: '#5a4a3a',
    },
    fogDist: 820,
    scenery: 'cactus',
    // the places the scenery is hung on, from the Marrow end
    marks: Object.fromEntries(['over', 'warmstacks', 'fallA', 'fallB', 'junction', 'knotA', 'knotB', 'plain', 'j1', 'sign', 'bridge', 'brA', 'brB', 'park', 'j2', 'avenue'].map((k) => [k, pulse.frac(k)])),
  },
];

// The sun went down behind Marrow a while ago. What is left of it is amber and low as far as
// the junction; from there on it is the moon and the glow of the office (pulseNight.js).
export const PULSE_LOOKS = {
  pulse: {
    sky: { zen: 0x121a26, hor: 0x8a6a4c, fog: 0x3c3634, sun: 0xffa860, lit: 0x7a5e4c, dark: 0x181a20, ground: 0x0e0d0c, az: 158, el: 4, cover: 0.62, dense: 0.42, city: 0.0, ridge: 0.35, smoke: 0.12, disc: 0.0, haloP: 7, glow: 0.42 },
    sun: 0xffb478, sunK: 5.4, env: 2.7, exposure: 1.3, hills: 9, water: 0x14161a,
    ground: { soil: 0x5a5144, grass: 0x4c4a38, rock: 0x6a645a, sand: 0x7c7262, gravel: 0x6a655c },
    mix: { grass: 0.15, gravel: 0.5, sand: 0.3 }, road: { tar: 0x82848a, dirt: 0x6a6050 },
    flora: { kind: 'dead', trees: 0.1, bushes: 0.3, grass: 0.45, grassTint: 0x6a6448, leafTint: 0x3a3a24 },
    grade: { lift: [0.006, 0.007, 0.009], gain: [1.0, 1.0, 0.98], sat: 0.94, con: 1.08, shadow: [0.95, 1.0, 1.05] },
  },
  // the same place an hour later and on foot: a moon behind the building, and what the building has left on
  bitomer: {
    sky: { zen: 0x10161f, hor: 0x3c3c40, fog: 0x24262a, sun: 0xa8bcd8, lit: 0x4a4c52, dark: 0x14161a, ground: 0x0e0d0c, az: 38, el: 42, cover: 0.55, dense: 0.4, city: 0.0, ridge: 0.3, smoke: 0.1, disc: 0.0, haloP: 7, glow: 0.3 },
    sun: 0xa8bcd8, sunK: 1.3, env: 1.5, exposure: 1.25, hills: 5, water: 0x14161a,
    ground: { soil: 0x4a443a, grass: 0x43412f, rock: 0x5c584e, sand: 0x6a6356, gravel: 0x5a564e },
    mix: { grass: 0.15, gravel: 0.6, sand: 0.2 }, road: { tar: 0x3a3b3e, dirt: 0x585044 },
    flora: { kind: 'dead', trees: 0.1, bushes: 0.3, grass: 0.45, grassTint: 0x6a6448, leafTint: 0x3a3a24 },
    grade: { lift: [0.006, 0.007, 0.009], gain: [1.0, 1.0, 0.98], sat: 0.96, con: 1.06, shadow: [0.95, 1.0, 1.06] },
  },
};
export const PULSE_MOODS = {
  cord: { fog: 0x8a7258, k: 0.5, dense: 1.0, sun: 1.0, amb: 1.0, ground: { crack: 0.5 } },
  warmstacks: { fog: 0x4a4640, k: 0.9, dense: 1.25, sun: 0.75, amb: 0.8, ground: { urban: 1, rubble: 0.4 } },
  junction: { fog: 0x2a2c30, k: 1, dense: 1.35, sun: 0.55, amb: 0.62, ground: { crack: 0.6 } },
  plain: { fog: 0x36404c, k: 0.8, dense: 0.8, sun: 1.0, amb: 1.0, ground: { crack: 1 } },
  bridge: { fog: 0x4a4a4c, k: 0.8, dense: 0.85, sun: 1.0, amb: 1.0, ground: { rock: 0.8 } },
  park: { fog: 0x5a5040, k: 0.8, dense: 1.05, sun: 0.9, amb: 0.95, ground: { urban: 1 } },
  avenue: { fog: 0x504a44, k: 0.8, dense: 0.9, sun: 0.9, amb: 1.0, ground: { urban: 0.7 } },
};
