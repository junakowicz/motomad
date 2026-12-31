import { chain } from '../route.js';

// ---------------------------------------------------------------------------
// Two roads of the south.
//
// THE BIG DITCH, a ship canal that ran dry in a week. The quay is where the
// water used to be; everything after it is the bottom:
//   quay > spill > hold > slide > basin > locks > dust
// Floor level is 0, the old water stood 20 m above it, the rim at 24.
//
// MIRROR SEA, the plant that lights Neo-City. Ruined at the edges, perfect in
// the middle:
//   wire > scrap > field > gallery > tower > bank > shade
// ---------------------------------------------------------------------------
// the same turtle as route.js, walked metre by metre and pegged at even distances: the ruler along
// the road stays true. Every bend is eased in and out over EASE metres, because a machine needs time
// to lean; `soft` does the same for the slopes
const EASE = 44;
const even = (v, w) => { const h = w >> 1, sum = [0]; for (const q of v) sum.push(sum[sum.length - 1] + q); return v.map((_, i) => { const a = Math.max(0, i - h), b = Math.min(v.length, i + h + 1); return (sum[b] - sum[a]) / (2 * h + 1); }); };
function lay(cmds, { peg = 28, soft = 0 } = {}) {
  const marks = {}, st = []; let turn = [], rise = [], dist = 0;
  for (const c of cmds) { if (c.mark) { marks[c.mark] = dist; continue; } const bend = (c.a || 0) * Math.PI / 180, len = c.s ?? Math.abs(bend) * c.r, n = Math.max(1, Math.round(len)); for (let i = 0; i < n; i++) { turn.push(bend / n); rise.push((c.dy || 0) / n); st.push(len / n); dist += len / n; } }
  turn = even(turn, EASE); if (soft) rise = even(rise, soft); const P = [[0, 0, 0, 0]]; let x = 0, y = 0, z = 0, h = 0, d0 = 0; for (let i = 0; i < st.length; i++) { h += turn[i] / 2; x += Math.sin(h) * st[i]; z += Math.cos(h) * st[i]; h += turn[i] / 2; y += rise[i]; d0 += st[i]; P.push([x, y, z, d0]); }
  const n = Math.round(dist / peg), points = []; for (let i = 0, k = 0; i <= n; i++) { const d = dist * i / n; while (k < P.length - 2 && P[k + 1][3] < d) k++; const a = P[k], b = P[k + 1], t = (d - a[3]) / (b[3] - a[3]); points.push([+(a[0] + (b[0] - a[0]) * t).toFixed(2), +(a[1] + (b[1] - a[1]) * t).toFixed(2), +(a[2] + (b[2] - a[2]) * t).toFixed(2)]); }
  return { points, length: dist, frac: (m) => (marks[m] ?? 0) / dist };
}
const canal = lay([
  { s: 270 }, // KAMPONG quay, still in the trees
  { s: 200, dy: -15 }, { a: 42, r: 150, dy: -5 }, { mark: 'floor' }, { s: 190 }, { a: -64, r: 105 }, { s: 130 },
  { mark: 'spill' }, { a: 52, r: 90 }, { s: 60 }, { a: -78, r: 66 }, { s: 80 }, { a: 50, r: 95 }, { s: 330 }, { a: 28, r: 260 },
  { mark: 'hold' }, { s: 330 }, { a: -48, r: 130 }, { s: 70 },
  { mark: 'slide' }, { a: -44, r: 130, dy: 6 }, { s: 90, dy: 7 }, { a: 88, r: 72 }, { s: 90, dy: -5 }, { a: -42, r: 150, dy: -8 }, { s: 130 },
  { mark: 'basin' }, { a: 74, r: 240 }, { s: 200 }, { a: -96, r: 190 }, { s: 150 },
  { mark: 'locks' }, { s: 150 }, { s: 52, dy: 7 }, { s: 118 }, { s: 52, dy: 7 }, { mark: 'leap' }, { s: 118 }, { s: 52, dy: 7 }, { mark: 'top' }, { s: 90 }, { a: 62, r: 95 }, { s: 78 }, { s: 76, dy: -9 }, { s: 118 }, { s: 96, dy: -12 }, { s: 98 },
  { mark: 'dust' }, { a: -70, r: 150 }, { s: 210 }, { a: 66, r: 80 }, { s: 120 }, { a: -40, r: 220 }, { s: 380 },
]);
const mirrors = lay([
  { s: 380 }, { a: -35, r: 260 }, { s: 120, dy: 6 }, { a: 52, r: 130 }, { s: 130, dy: -6 },
  { mark: 'scrap' }, { a: 82, r: 82 }, { s: 110, dy: 8 }, { a: -66, r: 150, dy: -6 }, { s: 90, dy: -2 }, { a: 56, r: 90 }, { s: 140, dy: 3 }, { a: -32, r: 220 },
  { mark: 'field' }, { s: 160 }, { a: -64, r: 290 }, { s: 110 }, { a: 50, r: 210 }, { s: 70 }, { a: -46, r: 260 }, { s: 90 },
  { mark: 'gallery' }, { s: 60 }, { a: -98, r: 105, dy: -7 }, { s: 250 }, { a: 56, r: 95 }, { s: 110 }, { a: -46, r: 120 }, { s: 60, dy: 6 },
  { mark: 'tower' }, { s: 250 }, { a: -52, r: 150 }, { s: 60 }, { a: 128, r: 84 }, { s: 110 }, { a: -78, r: 76 }, { s: 150 },
  { mark: 'bank' }, { s: 200, dy: 15 }, { s: 60 }, { a: 88, r: 290 }, { s: 60 }, { a: -38, r: 250 }, { s: 60 }, { s: 200, dy: -15 }, // level before the curve at both ends: whoever takes off here goes over the edge
  { mark: 'shade' }, { a: -72, r: 110 }, { s: 140, dy: 4 }, { a: 58, r: 66 }, { s: 110, dy: -4 }, { a: -40, r: 150 }, { s: 360 },
], { soft: 40 });

// the marks as fractions of the whole road, for laying walls and mirrors across zones
export const MARK = { canal: canal.frac, mirrors: mirrors.frac };

// inside the bank zone: the terrain hollows out beside a road that crosses a lake; ours is dry and full of mirrors
const hollow = { kind: 'lake', from: mirrors.frac('bank') + 0.0015, to: mirrors.frac('shade') - 0.0015 };

export const DITCH_TRACKS = [
  {
    id: 'canal',
    zones: chain(canal, [['ditchquay', 0], ['ditchspill', 'spill'], ['ditchhold', 'hold'], ['ditchslide', 'slide'], ['ditchbasin', 'basin'], ['ditchlocks', 'locks'], ['ditchdust', 'dust']]),
    landmarks: [],
    name: 'THE BIG DITCH',
    subtitle: `Along the floor of a drained ship canal, ${(canal.length / 1000).toFixed(1)} km`,
    surface: 'dirt',
    width: 13,
    margin: 7,
    points: canal.points,
    bumps: null, // silt settles flat; the sills are the jumps
    jumps: [{ sFrac: canal.frac('leap'), height: 1.1, width: 18 }, { sFrac: canal.frac('top'), height: 0.7, width: 17 }],
    tunnels: [],
    bridges: [],
    villages: [],
    offroad: { grip: 0.6, topSpeed: 0.62, drag: 0.045 },
    bikeMods: {
      sport: { grip: 0.88, topSpeed: 0.85, accel: 0.95 },
      cross: { grip: 1.0, topSpeed: 0.97, accel: 1.03 },
    },
    colors: {
      sky: 0xa9b4a4, fog: 0xb0ad98, ground: 0x8d7a5e,
      road: '#6a5f50', roadEdge: '#8f8068', shoulder: 0x7a6a52,
      wallA: '#8d867b', wallB: '#4e5a48',
    },
    fogDist: 760,
    scenery: 'cactus',
  },
  {
    id: 'mirrors',
    zones: [...chain(mirrors, [['sunwire', 0], ['sunscrap', 'scrap'], ['sunfield', 'field'], ['sungallery', 'gallery'], ['suntower', 'tower'], ['sunbank', 'bank'], ['sunshade', 'shade']]), hollow],
    landmarks: [],
    name: 'MIRROR SEA',
    subtitle: `Between ten thousand mirrors that still follow the sun, ${(mirrors.length / 1000).toFixed(1)} km`,
    surface: 'asphalt',
    width: 13,
    margin: 6,
    points: mirrors.points,
    bumps: null, calm: true,
    jumps: [],
    tunnels: [],
    bridges: [],
    villages: [],
    railsAtBends: true,
    offroad: { grip: 0.5, topSpeed: 0.5, drag: 0.055 },
    bikeMods: {
      sport: { grip: 1.0, topSpeed: 1.0, accel: 1.0 },
      cross: { grip: 0.92, topSpeed: 0.92, accel: 1.0 },
    },
    colors: {
      sky: 0xaebcc6, fog: 0xd8d0c0, ground: 0xcfc3aa,
      road: '#5c5c60', roadEdge: '#e8e4d8', shoulder: 0xb8ac94,
      wallA: '#e8e2d2', wallB: '#7c9aa0',
    },
    fogDist: 860,
    scenery: 'cactus',
  },
];

// air, light and ground per road (looks.js), and what each zone does to them
export const DITCH_LOOKS = {
  // steam off warm mud at one end, dust at the other, and never much sky
  canal: {
    sky: { zen: 0x5f7f92, hor: 0xe6d8b4, fog: 0xc0b492, sun: 0xffe4b4, lit: 0xfff4de, dark: 0x868a82, az: 34, el: 41, cover: 0.5, dense: 0.3, city: 0, ridge: 0.4, smoke: 0.05, cloudK: 1.1, skyK: 1.12 },
    sun: 0xffe4b8, sunK: 6.0, env: 1.12, hills: 7, water: 0x2c3528,
    ground: { soil: 0x8d7c66, grass: 0x6f7444, rock: 0x8b8272, sand: 0xa09078, gravel: 0x8c8474 },
    mix: { grass: 0.12, gravel: 0.34, sand: 0.3 }, road: { tar: 0x5f5a52, dirt: 0x847360 },
    flora: { kind: 'jungle', trees: 1, bushes: 1.5, grass: 0.45, grassTint: 0x7c8444, leafTint: 0x4d662e },
    grade: { lift: [0.007, 0.009, 0.006], gain: [1.01, 1.01, 0.96], sat: 0.9, con: 1.08, shadow: [0.95, 1.0, 1.03] },
  },
  // the sun is held up there by ten thousand arguments
  mirrors: {
    sky: { zen: 0x7ba0bc, hor: 0xf2ead8, fog: 0xdcd2bc, sun: 0xfff2dc, lit: 0xfffaf0, dark: 0xa4a8a8, az: 184, el: 57, cover: 0.32, dense: 0.34, city: 0.1, ridge: 0.45, smoke: 0.02, haloP: 7, skyK: 1.35, cloudK: 1.25, fogK: 1.1 },
    sun: 0xfff2dc, sunK: 5.0, env: 1.05, exposure: 0.96, hills: 9,
    ground: { soil: 0xb0a48e, grass: 0x9c9474, rock: 0xa09688, sand: 0xbeb29a, gravel: 0xaaa190 },
    mix: { grass: 0.06, gravel: 0.3, sand: 0.45 }, road: { tar: 0x6b6863, dirt: 0xa8987c },
    flora: { kind: 'desert', trees: 0.12, grass: 0.18, grassTint: 0xc6b480 },
    grade: { lift: [0.006, 0.007, 0.010], gain: [1.02, 1.0, 0.97], sat: 0.92, con: 1.08, shadow: [0.94, 0.99, 1.06] },
  },
};
export const DITCH_MOODS = {
  ditchquay: { fog: 0x93a088, k: 0.55, dense: 1.35, sun: 0.92, amb: 1.0, ground: { mud: 0.8, grass: 0.5, urban: 0.7 } },
  ditchspill: { fog: 0xa8a486, k: 0.45, dense: 1.15, sun: 1.0, amb: 0.95, ground: { mud: 0.6, crack: 0.3, urban: 0.9 } },
  ditchhold: { fog: 0x9c8f74, k: 0.4, dense: 1.1, sun: 1.0, amb: 0.9, ground: { mud: 0.5, crack: 0.4, urban: 0.9 } },
  ditchslide: { fog: 0x7f9070, k: 0.6, dense: 1.5, sun: 0.92, amb: 0.95, ground: { grass: 1, mud: 0.4 } },
  ditchbasin: { fog: 0xc4bca0, k: 0.4, dense: 0.7, sun: 1.08, amb: 1.05, ground: { crack: 0.8, mud: 0.2, urban: 0.5 } },
  ditchlocks: { fog: 0xc0ac88, k: 0.4, dense: 1.0, sun: 1.05, amb: 0.95, ground: { crack: 0.6, rubble: 0.2, urban: 1 } },
  ditchdust: { fog: 0xd2b48a, k: 0.55, dense: 1.35, sun: 1.05, amb: 1.0, ground: { crack: 1, sand: 0.12, urban: 0.6 } },
  sunwire: { fog: 0xb0aca4, k: 0.5, dense: 1.3, sun: 0.9, amb: 0.95, ground: { crack: 0.4, rubble: 0.3, urban: 0.6 } },
  sunscrap: { fog: 0xd8bf96, k: 0.5, dense: 1.45, sun: 1.0, amb: 1.0, ground: { sand: 0.75 } },
  sunfield: { fog: 0xdcd2be, k: 0.35, dense: 0.85, sun: 1.08, amb: 1.0, ground: { crack: 0.35, urban: 0.45 } },
  sungallery: { fog: 0xcfc6b4, k: 0.35, dense: 1.0, sun: 1.05, amb: 0.95, ground: { crack: 0.3, urban: 0.7 } },
  suntower: { fog: 0xe6dcc6, k: 0.5, dense: 1.05, sun: 1.12, amb: 1.0, ground: { crack: 0.9, ash: 0.25, urban: 0.6 } },
  sunbank: { fog: 0xd6d4cc, k: 0.35, dense: 0.62, sun: 1.1, amb: 1.05, ground: { lake: 1, crack: 0.2 } },
  sunshade: { fog: 0xdcc8a4, k: 0.45, dense: 1.1, sun: 1.05, amb: 1.0, ground: { crack: 0.6, sand: 0.2, urban: 0.4 } },
};
