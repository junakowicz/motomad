import { chain } from '../route.js';
import { dig } from './draftLand.js';

// ---------------------------------------------------------------------------
// FIRST DRAFT: a country that is still being printed, layer by layer, and has
// not been checked. From the last hedges of Tomorrow it gets less finished up to
// the middle, where only the plate is there, and then slowly more so again.
// The shape of the land is in draftLand.js, what stands on it in draftZones.js.
// ---------------------------------------------------------------------------
// The same list of straights and bends as everywhere (route.js), drawn by the
// metre: every bend is eased in and out, and the points come out evenly spaced,
// so no kink sits where a left hander meets a right hander.
function drawn(cmds) {
  const k = [], up = [], marks = {}; for (const c of cmds) { if (c.mark) { marks[c.mark] = k.length; continue; } const a = (c.a || 0) * Math.PI / 180, n = Math.round(c.s ?? Math.abs(a) * c.r); for (let i = 0; i < n; i++) { k.push(a / n); up.push((c.dy || 0) / n); } }
  const L = k.length, soft = (A, w) => { const o = []; let sum = 0; const at = (i) => A[Math.min(L - 1, Math.max(0, i))]; for (let i = -w; i <= w; i++) sum += at(i); for (let i = 0; i < L; i++) { o.push(sum / (2 * w + 1)); sum += at(i + w + 1) - at(i - w); } return o; }, K = soft(soft(k, 14), 10), U = soft(soft(up, 24), 16);
  let x = 0, y = 0, z = 0, h = 0; const N = Math.round(L / 20), points = [[0, 0, 0]]; for (let i = 0, j = 1; i < L; i++) { h += K[i]; x += Math.sin(h); z += Math.cos(h); y += U[i]; if (i + 1 >= j * L / N - 1e-6) { points.push([+x.toFixed(2), +y.toFixed(3), +z.toFixed(2)]); j++; } }
  return { points, length: L, frac: (m) => (marks[m] ?? 0) / L };
}
const draft = drawn([
  // the last hedges
  { s: 260, dy: 2 }, { a: 22, r: 580, dy: 2 }, { s: 145, dy: 1 },
  // up round the terraces, and through the ridge
  { mark: 'layers' }, { s: 70, dy: 1 }, { a: -112, r: 160, dy: 20 }, { s: 70, dy: 5 }, { a: 66, r: 115, dy: 4 },
  { mark: 'cut' }, { s: 260, dy: 3 }, { a: 52, r: 200, dy: -9 },
  // down into the valley with the gantry across it
  { mark: 'printer' }, { s: 150, dy: -11 }, { s: 260, dy: -6 }, { mark: 'gantry' }, { s: 240, dy: 0 },
  // round the supports
  { mark: 'supports' }, { a: -46, r: 110, dy: 1 }, { s: 20 }, { a: 74, r: 92, dy: 1 }, { s: 34 }, { a: -78, r: 84, dy: 1 }, { s: 24 }, { a: 66, r: 100 }, { s: 60, dy: -1 }, { a: -60, r: 80 }, { s: 20 }, { a: 52, r: 115 }, { s: 50 },
  // open country, and what is wrong with it
  { mark: 'mistake' }, { s: 130, dy: 1 }, { a: 22, r: 660, dy: 1 }, { s: 40 }, { mark: 'brA' }, { s: 126 }, { mark: 'brB' }, { s: 90, dy: 1 }, { mark: 'row' }, { s: 330, dy: 1 }, { a: -24, r: 760, dy: 0 }, { s: 220, dy: -1 },
  // the plate
  { mark: 'blank' }, { s: 350 }, { a: -18, r: 780 }, { s: 290 },
  // hard on the brakes, down into the gorge
  { mark: 'scrap' }, { a: 104, r: 46, dy: -7 }, { s: 110, dy: -4 }, { a: -66, r: 88, dy: 0 }, { s: 70, dy: 1 }, { a: -52, r: 120, dy: 1 }, { s: 40 }, { a: 76, r: 78, dy: 2 }, { s: 130, dy: 3 },
  { mark: 'ribs' }, { s: 140, dy: 3 }, { a: 16, r: 660, dy: 2 }, { s: 110, dy: 1 },
]);
const MARKS = ['layers', 'cut', 'printer', 'gantry', 'supports', 'mistake', 'brA', 'brB', 'row', 'blank', 'scrap', 'ribs'], at = (k, m) => draft.frac(k) + m / draft.length;

export const DRAFT_TRACKS = [
  {
    id: 'draft',
    zones: chain(draft, [['fdLawn', 0], ['fdLayers', 'layers'], ['fdPrinter', 'printer'], ['fdSupports', 'supports'], ['fdMistake', 'mistake'], ['fdBlank', 'blank'], ['fdScrap', 'scrap'], ['fdRibs', 'ribs']]),
    marks: Object.fromEntries(MARKS.map((k) => [k, draft.frac(k)])),
    dig, // this road shapes its own ground
    landmarks: [],
    name: 'FIRST DRAFT',
    subtitle: `The machine is still printing it, ${(draft.length / 1000).toFixed(1)} km`,
    surface: 'asphalt',
    width: 14,
    margin: 5,
    railsAtBends: true,
    fine: true, // even steps along the curve
    points: draft.points,
    bumps: null,
    // two places where the road was printed with a lump in it
    jumps: [{ sFrac: at('printer', 120), height: 1.5, width: 15 }, { sFrac: at('blank', 215), height: 1.7, width: 16 }],
    tunnels: [],
    bridges: [{ from: draft.frac('brA'), to: draft.frac('brB'), water: false, own: true }],
    villages: [],
    offroad: { grip: 0.6, topSpeed: 0.62, drag: 0.045 },
    bikeMods: {
      sport: { grip: 1.0, topSpeed: 1.0, accel: 1.0 },
      cross: { grip: 0.92, topSpeed: 0.92, accel: 1.0 },
    },
    colors: {
      sky: 0xaeb4b0, fog: 0xc0b8a8, ground: 0x8a8274,
      road: '#6a6a64', roadEdge: '#d8d0bc', shoulder: 0x9a9080,
      wallA: '#d8d0bc', wallB: '#8a4a3a',
    },
    fogDist: 860,
    scenery: 'cactus',
  },
];

export const DRAFT_LOOKS = {
  // noon that has started to lean: hard light from the side, long rolls of cloud
  draft: {
    sky: { zen: 0x557b98, hor: 0xd9d3c2, fog: 0xbdb6a4, sun: 0xffe9c8, lit: 0xfbf5e8, dark: 0x9698a0, az: 118, el: 33, cover: 0.42, dense: 0.26, city: 0.04, ridge: 0.42, smoke: 0.04 },
    sun: 0xffe6c4, sunK: 5.6, env: 1.4, exposure: 1.04, hills: 14, water: 0x3a3f3c,
    ground: { soil: 0x8f8068, grass: 0x7c7650, rock: 0x8c8474, sand: 0xb8ac94, gravel: 0x9c9482 },
    mix: { grass: 0.32, gravel: 0.45, sand: 0.25 }, road: { tar: 0x5c5a54, dirt: 0xa89c84 },
    flora: { kind: 'dead', trees: 0.3, bushes: 0.5, grass: 0.5, grassTint: 0x948a5c, leafTint: 0x5e5e36 },
    grade: { lift: [0.006, 0.008, 0.010], gain: [1.02, 1.0, 0.97], sat: 0.95, con: 1.08, shadow: [0.94, 1.0, 1.05] },
  },
};

export const DRAFT_MOODS = {
  fdLawn: { fog: 0xaeb0a0, k: 0.2, dense: 1.0, sun: 1.0, amb: 1.0, ground: { grass: 0.8 } },
  fdLayers: { fog: 0xb8a98c, k: 0.25, dense: 0.95, sun: 1.05, amb: 0.95, ground: { rock: 0.3 } },
  fdPrinter: { fog: 0xaaa698, k: 0.2, dense: 0.72, sun: 1.05, amb: 0.95, ground: { rubble: 0.35 } },
  fdSupports: { fog: 0xb4a88e, k: 0.3, dense: 1.15, sun: 1.05, amb: 0.9, ground: { rubble: 0.5 } },
  fdMistake: { fog: 0xb0ac96, k: 0.2, dense: 0.72, sun: 1.05, amb: 1.0, ground: { grass: 0.6 } },
  fdBlank: { fog: 0xcac3b0, k: 0.45, dense: 0.95, sun: 1.1, amb: 1.05, ground: { sand: 0.25, crack: 0.5 } },
  fdScrap: { fog: 0x9c9280, k: 0.3, dense: 1.1, sun: 0.95, amb: 0.85, ground: { rubble: 0.8 } },
  fdRibs: { fog: 0xa89c86, k: 0.25, dense: 0.95, sun: 1.0, amb: 0.95, ground: { mud: 0.3, grass: 0.3 } },
};
