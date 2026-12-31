import { makeRoute, chain } from '../route.js';
import { dig } from './pipeLand.js';

// ---------------------------------------------------------------------------
// PIPE DREAM: the main between the plant and the office. It carried everything
// the company ever made, and it is wide enough for thirty bikes.
//   pdFarm   the tank farm behind Monomer, and a ramp down into the mouth
//   pdBore   the first bore: cast rings, 26 m across, daylight through hatches
//   pdBreak  the main has cracked over a valley: the lower half is the bridge,
//            the upper half hangs in cables. Out through a hole in its side
//   pdValve  beside the main, and through the valve hall, round the blade
//   pdBack   up onto the back of the main, over the bed of a lake that has
//            gone: a frozen fall, a missing length, a ship, an engine
//   pdAmber  the see-through stretch, with rooms built on it from outside
//   pdSort   the sorting house under Bitomer, a last hard corner, the finish
// The ground is shaped in pipeLand.js, the parts come out of pipeKit.js.
// ---------------------------------------------------------------------------
// a bend in short steps, so that the curve through its points is a true arc
const bend = (a, r, dy = 0) => { const k = Math.max(1, Math.round(Math.abs(a) / 21)); return Array.from({ length: k }, () => ({ a: a / k, r, dy: dy / k })); };
// the same with a softer way in and out, for the bends that are taken flat out; dy: in all, or a list with every step's own
const sweep = (a, r, k, dy = 0) => Array.from({ length: k }, (_, i) => { const q = a / (k - 1), e = i === 0 || i === k - 1; return { a: e ? q / 2 : q, r: e ? r * 2 : r, dy: Array.isArray(dy) ? dy[i] : dy / k }; });
const road = makeRoute([
  { s: 200, dy: 0 }, ...bend(24, 260), { s: 120, dy: 0 }, ...bend(-34, 170), { s: 105, dy: -0.5 },
  { mark: 'ramp' }, { s: 160, dy: -8.5 },
  { mark: 'b1' }, { s: 45, dy: -0.5 }, ...sweep(24, 740, 5), { s: 30, dy: 0.4 }, ...sweep(-31, 700, 5, 0.8), { s: 75, dy: 0.3 },
  { mark: 'gap' }, { s: 170, dy: 0 }, { s: 36, dy: 0 }, { s: 24, dy: 0 },
  { mark: 'slit' }, ...bend(62, 76), { s: 34, dy: 0 }, ...bend(-76, 86, 0.6), { s: 130, dy: 0.8 }, ...bend(20, 160, 0.4), { s: 30, dy: 0.1 }, { s: 60, dy: 0.1 },
  { mark: 'hall' }, { s: 250, dy: 0 },
  { mark: 'hallE' }, { s: 40, dy: 0.2 }, { s: 24, dy: 0.6 }, ...bend(-20, 300, 7.6), { s: 85, dy: 9 }, ...bend(24, 260, 9), { s: 36, dy: 0.8 },
  { mark: 'top' }, { s: 40, dy: 0 }, ...sweep(28, 560, 5, [-0.8, -4.2, -5.4, -4.0, -0.8]), { s: 70, dy: 0 }, { mark: 'sleeve' }, { s: 105, dy: 0 }, ...sweep(-36, 540, 5, [0.6, 2.7, 3.6, 2.7, 0.6]), { s: 30, dy: 0 },
  { mark: 'down' }, ...bend(-16, 190, -2.8), { s: 90, dy: -8.2 }, ...bend(36, 160, -4.8),
  { mark: 'am' }, { s: 40, dy: 0 }, ...sweep(20, 760, 5), { s: 20, dy: 0 }, ...sweep(-14, 740, 4), { s: 60, dy: 0 },
  { mark: 'amE' }, { s: 50, dy: -1.6 }, ...bend(-50, 120, -3.6), { s: 90, dy: -1.6 }, ...bend(36, 140), { s: 75, dy: 0 },
  { mark: 'sort' }, { s: 84, dy: 0 }, { s: 24, dy: 0 }, ...bend(90, 54), { s: 24, dy: 0 }, { s: 76, dy: 0 },
  { mark: 'sortE' }, { s: 215, dy: 0 },
]);
const MARKS = ['ramp', 'b1', 'gap', 'slit', 'hall', 'hallE', 'top', 'sleeve', 'down', 'am', 'amE', 'sort', 'sortE'], f = Object.fromEntries(MARKS.map((k) => [k, road.frac(k)])), at = (k, m) => f[k] + m / road.length;

export const PIPE_TRACKS = [
  {
    id: 'pipe',
    zones: chain(road, [['pdFarm', 0], ['pdBore', 'b1'], ['pdBreak', 'gap'], ['pdValve', 'slit'], ['pdBack', 'hallE'], ['pdAmber', 'am'], ['pdSort', 'amE']]),
    landmarks: [],
    name: 'PIPE DREAM',
    subtitle: `Through the inside of a great pipeline, ${(road.length / 1000).toFixed(1)} km`,
    surface: 'asphalt',
    width: 13.5,
    margin: 5,
    points: road.points,
    bumps: null, calm: true,
    // one jump: over a length of the main that was never laid, through the ring that still hangs there
    jumps: [{ sFrac: f.sleeve, height: 1.4, width: 24 }],
    tunnels: [],
    // what does not lie on the ground, and is drawn by hand (own: world.js)
    bridges: [{ from: at('ramp', 40), to: at('slit', 24), own: true }, { from: at('hallE', 20), to: at('amE', 150), own: true }],
    villages: [],
    railsAtBends: true, ownRails: true,
    marks: f, dig, fine: true,
    offroad: { grip: 0.6, topSpeed: 0.62, drag: 0.045 },
    bikeMods: {
      sport: { grip: 1.0, topSpeed: 1.0, accel: 1.0 },
      cross: { grip: 0.92, topSpeed: 0.92, accel: 1.0 },
    },
    colors: {
      sky: 0xaeb4b0, fog: 0xc0b8a8, ground: 0x8a8274,
      road: '#4c4a46', roadEdge: '#d8d0bc', shoulder: 0x9a9080,
      wallA: '#d8d0bc', wallB: '#8a4a3a',
    },
    fogDist: 760,
    scenery: 'cactus',
  },
];

export const PIPE_LOOKS = {
  pipe: {
    sky: { zen: 0x6f8794, hor: 0xdccfb4, fog: 0xb9b2a2, sun: 0xffe6c0, lit: 0xf6eedc, dark: 0x747a7c, az: 104, el: 18, cover: 0.4, dense: 0.26, city: 0.1, ridge: 0.3, smoke: 0.06 },
    sun: 0xffe8c8, sunK: 4.9, env: 1.05, hills: 10, water: 0x3a3f3c,
    ground: { soil: 0x8a806f, grass: 0x7c7a58, rock: 0x8c867a, sand: 0xc6bca6, gravel: 0xa19989 },
    mix: { grass: 0.12, gravel: 0.45, sand: 0.35 }, road: { tar: 0x55534d, dirt: 0xb0a68e },
    flora: { kind: 'dead', trees: 0.2, bushes: 0.3, grass: 0.35, grassTint: 0x8a8460, leafTint: 0x5a5a30 },
    grade: { lift: [0.008, 0.009, 0.009], gain: [1.0, 1.0, 0.98], sat: 0.95, con: 1.08, shadow: [0.96, 1.0, 1.03] },
  },
};
export const PIPE_MOODS = {
  pdFarm: { fog: 0xc4bca8, k: 0.4, dense: 1.05, sun: 1.0, amb: 1.0, ground: { urban: 0.7, rubble: 0.1 } }, // chalky: there is plastic in the air
  pdBore: { fog: 0x24241f, k: 0.92, dense: 1.7, sun: 1.0, amb: 0.95, ground: { rock: 0.5 } }, // the far end is dark until it is not
  pdBreak: { fog: 0xc0c4be, k: 0.5, dense: 0.95, sun: 1.12, amb: 1.05, ground: { rock: 1 } },
  pdValve: { fog: 0xb8b09c, k: 0.45, dense: 1.05, sun: 1.0, amb: 0.95, ground: { urban: 0.5 } },
  pdBack: { fog: 0xb4c2ca, k: 0.75, dense: 0.62, sun: 1.15, amb: 0.85, ground: { sand: 1, crack: 0.8 } }, // clear air over a white lake bed
  pdAmber: { fog: 0xb98f56, k: 0.55, dense: 1.8, sun: 1.1, amb: 0.85, ground: { crack: 0.6 } }, // honey
  pdSort: { fog: 0xb4aa94, k: 0.45, dense: 1.1, sun: 1.0, amb: 0.95, ground: { urban: 0.8 } },
};
