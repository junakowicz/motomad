import { makeRoute, chain } from '../route.js';
import { fbm, vnoise } from '../terrain.js';

// ---------------------------------------------------------------------------
// THE SKIN: from ISLA VERDE to MONOMER over the open sea, on what the plant
// lost in sixty years. It floated together and healed into one piece, thick
// enough to ride on, with sand on top.
//   skbeach  the jungle beach; an airstrip whose lights go on into the water
//   skraft   the first of the skin: sheets, nets and a fish farm grown into it
//   skship   a container ship set fast in it; the road goes through her hold
//   skhand   a steel hand a hundred metres high stands up out of the sea
//   skbank   buoys gone aground, a sandbank, a lighthouse, a drowned forecourt
//   skopen   nothing but skin, poles with rags, and one very big lagoon
//   skout    the outfall: pipes as wide as streets, and what ran out of them
// The road rides one metre and a half over the water. This file also says where
// the skin ends and the sea begins (land) and what it looks like (tint); what
// stands on it is in skinZones.js.
// ---------------------------------------------------------------------------
const skin = makeRoute([
  { s: 210, dy: -0.6 }, { mark: 'strip' }, { s: 170, dy: -1.2 }, { mark: 'lights' }, { a: 40, r: 205, dy: -1.6 }, { s: 130, dy: -0.6 },
  { mark: 'skraft' },
  { a: -52, r: 230, dy: 0.7 }, { s: 110, dy: -0.7 }, { mark: 'farm' }, { a: 66, r: 175, dy: 0.9 }, { s: 130, dy: -0.9 }, { a: -44, r: 250, dy: 0.8 }, { s: 90, dy: -0.8 },
  { mark: 'skship' },
  { s: 270, dy: 0 }, { mark: 'hullA' }, { s: 62, dy: 0 }, { mark: 'hullT' }, { a: -78, r: 108, dy: 0 }, { mark: 'hullB' }, { s: 150, dy: 0.6 },
  { mark: 'skhand' },
  { a: 34, r: 320, dy: -0.6 }, { s: 230, dy: 0.7 }, { mark: 'wave' }, { a: 128, r: 148, dy: -0.7 }, { mark: 'waved' }, { s: 190, dy: 0 },
  { mark: 'skbank' },
  { a: -60, r: 124, dy: 0.5 }, { a: 72, r: 118, dy: -0.3 }, { a: -66, r: 122, dy: 0.4 }, { mark: 'sand' }, { s: 220, dy: 1.6 }, { a: 26, r: 330, dy: 0 }, { s: 130, dy: -2.2 }, { mark: 'gap' }, { s: 210, dy: 0.1 },
  { mark: 'skopen' },
  { s: 200, dy: 0 }, { a: -36, r: 420, dy: 0.5 }, { mark: 'lagoonA' }, { s: 430, dy: 0 }, { mark: 'lagoonB' }, { a: 44, r: 390, dy: 0.4 }, { mark: 'rafted' }, { s: 170, dy: -0.4 },
  { mark: 'skout' },
  { a: 80, r: 104, dy: 1 }, { s: 230, dy: 4 }, { a: -58, r: 170, dy: 6 }, { s: 190, dy: 6 }, { a: 32, r: 260, dy: 2 }, { s: 290, dy: 0 },
]);
const KINDS = ['skbeach', 'skraft', 'skship', 'skhand', 'skbank', 'skopen', 'skout'];
const MARKS = Object.fromEntries([...KINDS.slice(1), 'strip', 'lights', 'farm', 'hullA', 'hullT', 'hullB', 'wave', 'waved', 'sand', 'gap', 'lagoonA', 'lagoonB', 'rafted'].map((k) => [k, skin.frac(k)]));

// ---- where the skin ends ---------------------------------------------------------
// metres of ground past the corridor, [place, metres on from it, left, right] seen from ISLA VERDE
const SEA = -5.2, FLAT = -4.0; // the water, and the skin where nothing lifts it
const EDGE = [
  [0, 0, 170, 64], ['strip', 0, 150, 56], ['lights', -30, 120, 40], ['lights', 70, 70, 9], ['skraft', -60, 40, 12], ['skraft', 40, 14, 10], ['skraft', 130, 12, 34], ['skraft', 220, 40, 60],
  ['farm', 0, 44, 58], ['farm', 130, 52, 52], ['farm', 230, 46, 14], ['farm', 330, 15, 12], ['farm', 430, 10, 30], ['skship', -40, 26, 46], ['skship', 60, 60, 74], ['hullA', 0, 66, 62], ['hullT', 40, 80, 40], ['hullB', 0, 26, 38], ['hullB', 60, 10, 30],
  ['skhand', 0, 9, 24], ['skhand', 180, 14, 34], ['wave', -100, 9, 40], ['wave', 0, 7, 26], ['wave', 160, 7, 12], ['waved', -60, 8, 30], ['waved', 60, 30, 46], ['skbank', 0, 44, 40], ['skbank', 200, 40, 44], ['sand', -40, 60, 54],
  ['sand', 60, 100, 88], ['sand', 230, 96, 70], ['gap', -90, 60, 60], ['gap', 2, 52, 48], ['gap', 26, 1.5, 1.5], ['gap', 74, 1.5, 1.5], ['gap', 100, 60, 50], ['skopen', -60, 80, 80], ['skopen', 60, 130, 120], ['lagoonA', 0, 210, 210], ['lagoonB', 0, 210, 210], ['rafted', 0, 110, 90],
  ['skout', 0, 40, 60], ['skout', 120, 26, 50], ['skout', 300, 46, 46], ['skout', 560, 58, 44], ['skout', 760, 60, 60], ['skout', 2000, 70, 70],
];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
// the plan of the ground, worked out once for a road: everything per sample of the track, in the direction it is ridden
export function ground(T) {
  if (T.skin) return T.skin; const t = T.t, L = t.length, rev = t.def.zones[0].from > 0.5, k = t.def.marks, at = (m) => (m ? k[m] * L : 0), keys = EDGE.map(([m, d, l, r]) => [at(m) + d, l, r]);
  const N = t.N, w = [new Float32Array(N), new Float32Array(N)], lag = new Float32Array(N), isle = new Float32Array(N), spill = new Float32Array(N), white = new Float32Array(N), sand = new Float32Array(N); let j = 0;
  for (let i = 0; i < N; i++) {
    const S = i * t.ds; while (j < keys.length - 2 && S > keys[j + 1][0]) j++; const [a, l0, r0] = keys[j], [b, l1, r1] = keys[j + 1], q = sst(a, b, S), n = rev ? N - 1 - i : i; // n: this sample in the way the road is ridden now
    w[rev ? 1 : 0][n] = lerp(l0, l1, q); w[rev ? 0 : 1][n] = lerp(r0, r1, q);
    lag[n] = sst(at('lagoonA') - 30, at('lagoonA') + 40, S) * sst(at('lagoonB') + 30, at('lagoonB') - 40, S); isle[n] = sst(at('skraft') - 40, at('lights') - 60, S); spill[n] = sst(at('skout') + 90, at('skout') + 330, S); white[n] = clamp((S - at('skout') - 120) / (L - 260 - at('skout') - 120), 0, 1);
    sand[n] = Math.max(isle[n], sst(at('sand') - 60, at('sand') + 40, S) * sst(at('skopen') + 60, at('skopen') - 60, S));
  }
  return (T.skin = { w, lag, isle, spill, white, sand, rev, sg: rev ? -1 : 1, s: (i) => (rev ? L - i * t.ds : i * t.ds) });
}
// the height of it. dd: metres past the corridor
function land(T, x, z, q) {
  const G = ground(T), i = q.i, dd = q.d - T.t.wallDist, W = G.w[q.side > 0 ? 0 : 1][i], n2 = fbm(x / 46 + 3, z / 46, 3), n3 = vnoise(x / 9, z / 9), isle = G.isle[i], lag = G.lag[i], sp = G.spill[i];
  const w = W * (1 + (fbm(x / 38 + 9, z / 38, 2) - 0.45) * 0.9 * sst(4, 40, W)) + (fbm(x / 11, z / 11 + 5, 2) - 0.45) * Math.min(7, W * 0.5) + (q.over > 0 && isle > 0.5 ? 160 : q.over > 0 ? 70 : 0);
  let h = q.y - 0.32 + (n3 - 0.5) * 0.34 * sst(-2, 4, dd);
  h += ((n2 - 0.42) * 1.5 + Math.max(0, 0.05 - Math.abs(fbm(x / 30 + 1, z / 30 + 7, 2) - 0.5)) * 13) * sst(2, 16, dd) * (1 - 0.7 * lag); // long swells it froze in, and the seams
  if (sp > 0) h = lerp(h, Math.min(h, FLAT + 0.5 + (n2 - 0.4) * 3 + Math.max(0, q.y - FLAT) * 0.45 * Math.pow(0.5 + 0.5 * Math.sin((fbm(x / 60, z / 60, 2) * 7 - dd * 0.045) * 3), 0.6)), sp * sst(10, 40, dd)); // what the plant spilled: a bank that has run, in steps
  if (isle > 0) h += isle * (q.side === G.sg ? sst(8, 90, dd) * (3 + 13 * fbm(x / 120, z / 120, 3)) : -sst(2, 46, dd) * 1.6) * (q.over > 0 && q.side !== G.sg ? 0.5 : 1); // dunes and forest inland, a beach on the other hand
  h = lerp(h, SEA - 4.2 + n2, sst(w - 1.5, w + 3.5 + isle * 34, dd));
  if (lag > 0) h = lerp(h, SEA - 0.42 + (n2 - 0.4) * 0.7 + (n3 - 0.5) * 0.12, lag * sst(1.5, 6, dd) * sst(196, 178, dd + (n2 - 0.4) * 40)); // ankle deep, and warm
  if (dd < 0) h -= sst(0, 3, -dd) * 0.0; else if (dd > w + 20) h -= 5 * sst(w + 20, w + 60, dd);
  return h;
}
// sand over plastic: pale, wind-sorted, and here and there the skin itself shows through in the colours of what it was
const FADED = [[1.02, 1.0, 0.95], [0.80, 0.92, 0.95], [0.84, 0.95, 0.86], [1.05, 0.93, 0.84], [0.70, 0.74, 0.76]];
function tint(T, x, z, q, out) {
  const G = ground(T), i = q.i, dd = q.d - T.t.wallDist, h = T._h, isle = G.isle[i], sp = G.spill[i], up = h - SEA, a = fbm(x / 17 + 31, z / 17, 3), b = vnoise(x / 26 + 11, z / 26), c = fbm(x / 5.5, z / 5.5 + 19, 2), v = 0.86 + 0.28 * fbm(x / 21, z / 21 + 9, 2), jungle = isle * sst(6, 26, dd) * (q.side === G.sg ? 1 : 0.25);
  const bare = sst(0.50, 0.60, a) * (1 - isle) * (1 - G.sand[i] * 0.6) * (0.35 + 0.65 * sst(-3, 5, dd)) * (1 - 0.75 * sp), F = FADED[Math.floor(b * 4.99)], wet = sst(0.75, 0.05, up); let r = 1, g = 1, bl = 1;
  r = lerp(r, F[0] * 0.86, bare); g = lerp(g, F[1] * 0.86, bare); bl = lerp(bl, F[2] * 0.86, bare);
  const wh = G.white[i], w = sst(0.62 - 0.42 * wh, 0.74 - 0.36 * wh, fbm(x / 26, z / 26 + 40, 3) + 0.10 * sst(2, 14, dd)) * sst(0, 0.08, wh); r = lerp(r, 1.34, w); g = lerp(g, 1.40, w); bl = lerp(bl, 1.58, w); // beads lie on it like the first snow
  { const e = q.d - T.t.halfWidth; if (e < 4.6) { const k = sst(0.5 + 4.1 * sst(0.25, 0.8, vnoise(x / 8 + 3, z / 8)), 0.1, e) * (1 - w); r *= lerp(1, 0.50, k); g *= lerp(1, 0.51, k); bl *= lerp(1, 0.54, k); } } // trodden as far as the wheels go, and no two metres alike: the road has no ruled edge
  r *= lerp(1, 0.52, wet); g *= lerp(1, 0.56, wet); bl *= lerp(1, 0.58, wet); const k = v * (0.93 + 0.14 * c);
  out[0] = clamp(jungle * 1.2 - 0.1, 0, 1); out[1] = clamp(0.25 + bare * 0.75 - w, 0, 1) * (1 - jungle * 0.6); out[2] = clamp(1.05 - bare * 0.85 - jungle * 0.8, 0, 1); out[3] = 0; out[4] = r * k; out[5] = g * k; out[6] = bl * k;
}

export const SKIN_TRACKS = [
  {
    id: 'skin',
    zones: chain(skin, KINDS.map((k, i) => [k, i ? k : 0])),
    landmarks: [],
    name: 'THE SKIN',
    subtitle: `Over sixty years of floating rubbish that carries a road, ${(skin.length / 1000).toFixed(1)} km`,
    surface: 'dirt',
    width: 15,
    margin: 5,
    points: skin.points,
    fine: true, // steps of the road all as long as each other (track.js)
    seaLevel: SEA,
    land, tint,
    bumps: null,
    // two, and both of them because of what is under them: the lip of a channel, which who does not fly over rides through, a hand deep, and a place where one raft rode up on another
    jumps: [{ sFrac: skin.frac('gap') + 4 / skin.length, height: 1.2, width: 19 }, { sFrac: skin.frac('gap') + 40 / skin.length, height: -1.12, width: 15 }, { sFrac: skin.frac('gap') + 62 / skin.length, height: -1.12, width: 15 }, { sFrac: skin.frac('rafted') + 62 / skin.length, height: 1.4, width: 19 }],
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
      road: '#b9b2a0', roadEdge: '#d8d0bc', shoulder: 0x9a9080,
      wallA: '#d8d0bc', wallB: '#8a4a3a',
    },
    fogDist: 860,
    scenery: 'cactus',
    marks: MARKS, // the places the scenery is hung on, from ISLA VERDE (skinZones.js)
  },
];

// a bright windy day at sea: bleached sand, grey-green water, colours that have been out in the sun for sixty years
export const SKIN_LOOKS = {
  skin: {
    sky: { zen: 0x5a87a2, hor: 0xcfd6cf, fog: 0xb4c2c0, sun: 0xfff2d8, lit: 0xfaf6ea, dark: 0x6b7a82, az: 58, el: 36, cover: 0.36, dense: 0.12, city: 0, ridge: 0, smoke: 0.02 },
    sun: 0xfff1da, sunK: 6.0, env: 1.05, hills: 12, water: 0x2b6460,
    ground: { soil: 0x9c927e, grass: 0x6f7f45, rock: 0x8c867a, sand: 0xcfc4a8, gravel: 0xada695 },
    mix: { grass: 0, gravel: 0.3, sand: 0.9 }, road: { tar: 0x8c8d80, dirt: 0xbcb092 },
    flora: { kind: 'palm', trees: 0.3, bushes: 0.8, grass: 0.8, grassTint: 0x94a05a, leafTint: 0x5a7038 },
    grade: { lift: [0.004, 0.008, 0.012], gain: [1.0, 1.01, 1.0], sat: 0.95, con: 1.08, shadow: [0.93, 1.01, 1.06] },
  },
};
export const SKIN_MOODS = {
  skbeach: { fog: 0xb9c6b4, k: 0.3, dense: 1.1, sun: 1.0, amb: 0.95 }, // green light, damp air
  skraft: { fog: 0xb6c8c8, k: 0.3, dense: 0.85, sun: 1.05, amb: 1.05 },
  skship: { fog: 0xb0b4ac, k: 0.4, dense: 1.05, sun: 1.0, amb: 0.95 }, // rust in the haze
  skhand: { fog: 0xa9bcc0, k: 0.45, dense: 0.8, sun: 1.05, amb: 1.0 }, // clear enough to see it come up
  skbank: { fog: 0xc6c6b2, k: 0.35, dense: 0.9, sun: 1.08, amb: 1.05 },
  skopen: { fog: 0xc4d2d0, k: 0.4, dense: 0.75, sun: 1.12, amb: 1.12 }, // nothing in the way
  skout: { fog: 0xc6c9c6, k: 0.65, dense: 1.35, sun: 0.88, amb: 1.1 }, // white air
};
