import { COL, S, hex } from '../kit.js';
import * as B from '../structures.js';
import { CLOTHS, DWOOD, IRON, Q, R, STEEL, WOOD, backdrop, barrel, bulbs, cloth, clutter, crate, jerry, ladder, lantern, laundry, pick, pole, saguaro, scrapWall, tint, tyre, tyres } from '../townKit.js';
import { at } from './hex.js';

// ---------------------------------------------------------------------------
// What the pit looks like: a yard with six sides, behind the last houses. Three
// tall ones stand at the back (their gate, a stack of containers, two more on
// the left), a dead bus on the right, and the two towards the lens stay low,
// tyres and concrete, so that you look in over them. Turn the lens, and what
// comes between you and the fight is cut down to chest height (world.js).
// What lies inside is ground.js's: the same list stops the bullets.
//
// T is the towns' own builder (hub.js), so everything is made of the same stuff.
// ---------------------------------------------------------------------------
const SIN = Math.sqrt(3) / 2;
export const EDGE = 10.05, CORNER = EDGE / SIN; // from the middle to a wall, and to a post
export const out = (k) => { const a = ((30 + 60 * k) * Math.PI) / 180; return [Math.cos(a), Math.sin(a)]; };
const row = (T, n, d, put) => { for (let i = 0; i < n; i++) put((i - (n - 1) / 2) * d, i); };
const stackOf = (K, r, n) => { for (let i = 0; i < n; i++) tyre(K, R(r, -0.05, 0.05), i * 0.2, R(r, -0.05, 0.05), R(r, 0.33, 0.37), R(r, -0.03, 0.03)); };

// ---- the places. behind: what stands about outside; hue: their paint on the gate
export const PLACES = {
  ember: { look: 'mojave', grade: { sat: 0.8, gain: [1.0, 1.0, 1.0] }, sun: [-62, 29], mix: [0.05, 0.14, 0.46], lamp: 0xffb878, road: [],
    behind(T) { const { K, r } = T; for (const [x, z, h] of [[-15, 6, 4.4], [-9, -18, 5.2], [17, -7, 3.6], [6, 19, 4], [-18, -9, 5.6]]) T.put(x, z, r() * 6, () => saguaro(K, r, h), { r: 0.32 });
      T.put(-16.5, -16, 0, () => B.waterTower(K, r, { h: 14 }), { r: 3.4 }); T.at(-21, 2, Q, () => T.solid(() => B.shack(K, r))); T.at(4, -20, 0.2, () => T.solid(() => B.house(K, r, {})));
      backdrop(T, [[-34, -20, Q * 0.6, () => B.block(K, r, { w: 22, d: 12, floors: 5 })], [8, -36, 0, () => B.factoryHall(K, r, { len: 34, d: 16, h: 9 })], [-38, 14, Q, () => B.silos(K, r, { n: 4, h: 20 })], [32, -26, 0, () => B.pylon(K, r, {})], [-14, 34, 0.4, () => B.pylon(K, r, {})], [30, 26, 2.4, () => B.shack(K, r)]]);
      T.scatter(['grassA', 'grassC'], 150, 13); } },
  neon: { look: 'neo', night: true, wet: 0.55, sun: [-60, 40], mix: [0.05, 0.85, 0.05], lamp: 0xffb070, paved: true, neon: 1, road: [],
    behind(T) { const { K, r } = T; const N = [0xff1f5a, 0x18c8ff, 0xffa020, 0x9a2aff];
      for (const [x, z, ry, h] of [[-13, -30, 0, 70], [12, -34, 0, 95], [-34, -12, Q, 85], [-36, 16, Q, 60], [36, -12, Q, 80], [14, 38, 0, 70], [-14, 36, 0, 60]]) T.put(x, z, ry, () => B.skyscraper(K, r, { w: 20, d: 16, h }));
      for (const [x, z, ry, w, c] of [[-6, -18.5, 0, 9, 0], [5.4, -19, 0, 8, 1], [-19, -4, Q, 9, 2], [-19, 8, Q, 8, 3], [20, -12, -Q, 9, 1]]) T.at(x, z, ry, () => { T.solid(() => K.box('brick', w, 3.2, 6, { z: -3, col: [0.7, 0.68, 0.7] })); K.box(pick(r, ['facadeA', 'facadeB', 'facadeC']), w, 10, 6, { y: 3.2, z: -3, col: [0.8, 0.8, 0.85], uo: r() }); K.box('kit', w + 0.5, 0.3, 0.9, { y: 3.05, z: 0.3, col: COL.concD }); for (const y of [4, 7]) for (const s of [-1, 1]) K.box('kit', 0.07, 2.2, 0.08, { x: s * w * 0.3, y, z: 0.12, col: hex(N[(c + (y > 5 ? 1 : 0)) % 4]), surf: [0.5, 0, 0, 6] }); T.light(0, 4.4, 2.4, N[c], 24); });
      T.scatter(['bushD'], 20, 14); } },
  lowwater: { look: 'canal', sun: [52, 39], mix: [0.08, 0.9, 0.08], lamp: 0xffc080, flat: true, road: [], pools: [[-15.4, 9, 3.4, 5], [15, 12.5, 6, 3.4]], poolCol: 0x1c2018,
    behind(T) { const { K, r } = T, g = hex(0x55685a), wall = (x, z, ry, len, h) => T.at(x, z, ry, () => { K.box('kit', len, h, 2.4, { y: -1, z: -1.2, col: tint(COL.concD, 0.95), ao: 0.5 }); for (let i = -len / 2 + 3; i < len / 2; i += 5.5) { K.box('kit', 0.8, h, 0.5, { x: i, y: -1, z: 0.1, col: tint(COL.concD, 0.72) }); for (let y = 1; y < h - 2; y += 0.8) K.beam([i + 1.6, y, 0.15], [i + 2.1, y, 0.15], 0.07, IRON); } K.box('kit', len, 0.5, 0.3, { y: 5.2, z: 0.05, col: tint(COL.green, 0.35) }); });
      wall(0, -23, 0, 84, 19); wall(-24, 0, Q, 84, 19); K.at(-23, 0, -3, Q, () => { K.box('kit', 15, 17, 0.9, { y: 0, z: 1.2, col: g, surf: S.paint }); for (let y = 1.6; y < 17; y += 3) K.box('kit', 15.4, 0.35, 0.7, { y, z: 1.8, col: tint(g, 0.7), surf: S.rust }); for (let x = -6; x < 7; x += 3) K.box('kit', 0.3, 17, 0.6, { x, z: 1.75, col: tint(g, 0.75), surf: S.rust }); });
      T.at(18, -14, 0.5, () => T.solid(() => K.at(0, 0, 0, 0, () => B.railcar(K, r)))); backdrop(T, [[20, -34, 0, () => B.portalCrane(K, r, {})], [34, 22, 2, () => B.shack(K, r)], [-6, 36, 0.2, () => B.house(K, r, {})]]); clutter(T, [[-14, -16], [15, 2, 2]]); T.scatter(['bushD', 'grassC'], 60, 14); } },
};

// bags of sand, laid like bricks. Rolls with tied ends, so that they read as bags from up here
const SACK = [[0.03, -0.36], [0.07, -0.33], [0.125, -0.24], [0.145, -0.08], [0.145, 0.08], [0.125, 0.24], [0.07, 0.33], [0.03, 0.36]];
const sandbags = (K, r, len, rows = 3) => { for (let j = 0; j < rows; j++) for (let x = -len / 2 + (j % 2) * 0.3, n = 0; x < len / 2 - 0.1 && n < 20; x += 0.6, n++) for (const z of j < rows - 1 ? [-0.14, 0.15] : [0]) K.at(x + R(r, -0.03, 0.03), 0.1 + j * 0.2, z + R(r, -0.03, 0.03), R(r, -0.09, 0.09), () => K.lathe('kit', SACK, 8, { rz: Q, col: tint(hex(0x9a8662), R(r, 0.62, 1.02)), surf: S.cloth, cap: false })); };

// a drawing of what the walls are made of. seed: the same pit until you have been somewhere, then another
export function buildPit(T, G, P, { hue = 0x9c2f22, title = 'THE PIT' } = {}) {
  const { K, r } = T, paint = hex(hue), wall = (k, fn) => { const [x, z] = out(k + G.gate); T.at(x * EDGE, z * EDGE, Math.atan2(-x, -z), fn); }, seats = [], over = (x, y, z, h = 0) => { const p = T.world(x, y, z), e = K.M.elements; seats.push({ x: p.x, y: p.y, z: p.z, h: h + Math.atan2(e[8], e[10]) }); };
  const daub = (x, y, z, w, h, k = 1) => K.box('kit', w, h, 0.03, { x, y, z, col: tint(paint, k), surf: [0.8, 0, 0.7, 0] });

  // 3: where they come from. Two posts, a grille on a chain, the dark behind it
  wall(3, () => {
    for (const s of [-1, 1]) { K.box('kit', 0.42, 4.7, 0.42, { x: s * 1.95, y: -0.3, z: -0.25, ...IRON }); K.box('kit', 0.6, 0.35, 0.6, { x: s * 1.95, y: 0, z: -0.25, col: COL.concD }); K.at(s * 3.95, 0, -0.45, 0, () => scrapWall(K, r, 3.7, 2.7)); for (let i = 0; i < 3; i++) daub(s * (2.9 + i * 0.8), 1.1 + R(r, -0.1, 0.1), -0.34, 0.5, 0.5, R(r, 0.7, 1)); }
    K.box('kit', 3.6, 2.9, 4, { z: -4.4, col: COL.black }); for (const s of [-1, 1]) K.box('corr', 0.08, 2.9, 3.6, { x: s * 1.8, z: -2.4, col: [0.5, 0.4, 0.35] }); K.box('corr', 3.9, 0.08, 4, { y: 2.9, z: -2.4, col: [0.55, 0.42, 0.36] });
    K.beam([-2.1, 3.55, -0.25], [2.1, 3.62, -0.25], 0.24, IRON); K.beam([-2.1, 4.2, -0.25], [2.1, 4.2, -0.25], 0.14, IRON); for (let x = -1.7; x <= 1.71; x += 0.34) K.beam([x, 2.15 + R(r, -0.02, 0.02), -0.2], [x, 3.5, -0.2], 0.05, STEEL); K.beam([-1.75, 2.25, -0.2], [1.75, 2.25, -0.2], 0.08, STEEL); // the grille, drawn up
    K.cable([-1.6, 3.6, -0.1], [-3.2, 0.6, -0.1], 0.1, 0.02, 5); T.sign(title, 3.5, 0.95, 0, 5.15, -0.1, { big: true }); for (const s of [-1, 1]) lantern(T, s * 1.95, 4.5, -0.25, P.lamp); T.light(0, 2.7, 1.1, P.lamp, 24);
    K.at(-4.6, 0, 0.5, 0.4, () => barrel(K, r, { col: COL.rust })); K.at(-5.1, 0, 0.35, 0.4, () => jerry(K, 0, 0, 0.3, 0.6));
  });
  // 4: two containers, one on the other, and whoever came to watch. A rail so that nobody falls in before their turn
  wall(4, () => {
    K.at(-2.75, 0, -1.5, 0.015, () => B.container(K, r)); K.at(3.5, 0, -1.35, -0.03, () => B.container(K, r)); K.at(3.2, 2.62, -2.2, 0.05, () => B.container(K, r));
    for (let x = -5.6; x <= 0; x += 1.4) K.beam([x, 2.6, -0.42], [x, 3.6, -0.42], 0.06, IRON); K.beam([-5.6, 3.55, -0.42], [0.1, 3.6, -0.42], 0.06, IRON); K.beam([-5.6, 3.1, -0.42], [0.1, 3.12, -0.42], 0.05, IRON);
    cloth(K, [-5.4, 4.7, -0.6], [-0.4, 4.6, -0.55], [-0.5, 5.2, -2.6], [-5.3, 5.3, -2.6], 0.2, pick(r, CLOTHS)); for (const x of [-5.3, -0.45]) { pole(K, x, -0.6, 4.7, 0.07); pole(K, x, -2.6, 5.25, 0.07); }
    over(-4.3, 2.6, -1.0); over(-2.7, 2.6, -1.15); over(-1.2, 2.6, -0.95); ladder(K, -5.95, -2.4, 2.7); daub(-3.4, 0.9, -0.24, 1.6, 1.1, 0.85); T.light(-2.8, 4.1, 0.2, P.lamp, 20); lantern(T, -2.8, 4.3, -0.55, P.lamp); K.at(1.2, 0, -0.3, 0.3, () => tyres(K, r, 3));
  });
  // 2: two more end to end, one of them open and lived in
  wall(2, () => {
    K.at(-3.15, 0, -1.4, -0.02, () => B.container(K, r)); K.at(3.2, 0, -1.6, 0.05, () => B.container(K, r)); K.box('kit', 1.05, 2.2, 0.06, { x: -4.6, y: 0.1, z: -0.14, col: COL.black }); K.at(-3.95, 0.1, 0.1, 1.9, () => K.box('corr', 1.1, 2.2, 0.06, { x: 0.55, col: [0.6, 0.5, 0.42] }));
    K.box('corr', 2.6, 0.06, 1.3, { x: -4.4, y: 2.55, z: 0.45, rx: 0.2, col: [0.8, 0.5, 0.4] }); K.at(-1.4, 0, 0.05, 0.1, () => crate(K, r, 0.8)); laundry(K, r, [0.3, 4.1, -0.5], [6, 4, -0.4]); for (const x of [0.3, 6]) K.beam([x, 2.5, -0.5], [x, 4.15, -0.45], 0.06, WOOD); over(2.2, 2.6, -0.9); daub(3.6, 0.5, -0.36, 2.2, 0.5, 0.8); daub(3.6, 1.3, -0.35, 1.5, 0.35, 0.95);
  });
  // 5: a bus that stopped here
  wall(5, () => { K.at(0.3, -0.16, -1.5, Q + 0.025, () => B.bus(K, r)); K.at(-5.6, 0, -0.1, 0, () => stackOf(K, r, 5)); K.at(5.9, 0, -0.3, 0.6, () => stackOf(K, r, 4)); K.at(4.9, 0, 0.05, 0, () => stackOf(K, r, 2)); daub(-1.4, 0.75, -0.21, 2.4, 0.55, 0.9); });
  // 1, 0: low, towards the lens. Concrete, tyres, bags; your own gate is a gap in it
  wall(1, () => { K.at(-3.7, 0, -0.45, 0.03, () => B.jersey(K, r)); K.at(0.45, 0, -0.5, -0.04, () => B.jersey(K, r)); K.at(3.6, 0, -0.35, 0, () => sandbags(K, r, 2.4, 4)); row(T, 3, 0.72, (x) => K.at(5.2 + x * 0.6, 0, -0.75 - Math.abs(x) * 0.2, 0, () => stackOf(K, r, 4))); K.at(-5.9, 0, -0.6, 0, () => barrel(K, r)); over(-1.6, 0, -1.6); });
  wall(0, () => {
    for (const s of [-1, 1]) { row(T, 4, 0.74, (x) => K.at(s * 3.5 + x, 0, -0.42 + R(r, -0.06, 0.06), 0, () => stackOf(K, r, 4 + Math.floor(r() * 2)))); K.box('kit', 0.26, 1.2, 0.26, { x: s * 1.75, y: -0.2, z: -0.4, ...DWOOD }); lantern(T, s * 1.75, 1.18, -0.4, P.lamp); K.at(s * 5.35, 0, -0.45, 0, () => barrel(K, r)); }
  });
  // posts in the corners and a string of lamps from one to the next, all the way round behind the walls
  const post = (k) => { const a = ((60 * (k + G.gate)) * Math.PI) / 180, c = CORNER + 0.35; return [Math.cos(a) * c, Math.sin(a) * c]; };
  T.at(0, 0, 0, () => { const tall = (k) => (k === 0 || k === 1 ? 3.1 : 5.4); for (let k = 0; k < 6; k++) { const [x, z] = post(k); K.cyl('kit', 0.09, 0.07, tall(k) + 0.6, 7, { x, y: -0.4, z, ...DWOOD }); K.box('kit', 0.5, 0.4, 0.5, { x, y: -0.1, z, col: COL.concD }); }
    for (let k = 0; k < 6; k++) { if (k === 0) continue; const a = post(k), b = post(k + 1); bulbs(T, [a[0], tall(k), a[1]], [b[0], tall((k + 1) % 6), b[1]], 8, 0.7, P.neon ? pick(r, [0xff5a30, 0xffb040, 0x40d0ff]) : 0xffa040); }
    for (const k of [4, 2]) { const [x, z] = post(k), l = Math.hypot(x, z), ax = -x / l, az = -z / l; K.at(x, 5.3, z, Math.atan2(ax, az), () => { K.box('kit', 0.9, 0.5, 0.26, { y: 0, z: 0.1, rx: 0.5, ...STEEL }); K.box('kit', 0.78, 0.38, 0.05, { y: 0.03, z: 0.27, rx: 0.5, col: tint(hex(P.lamp), 0.9), surf: [0.5, 0, 0, P.night ? 7 : 3.4] }); }); T.light(x + ax * 1.8, 4.6, z + az * 1.8, P.lamp, 46); } });

  const fuel = put(T, G); // ---- inside
  // what a hundred fights leave on the ground
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 9.4, x = Math.cos(a) * d, z = Math.sin(a) * d; T.at(x, z, r() * 6, () => { const u = r(); if (u < 0.5) K.rock(R(r, 0.04, 0.12), r, { y: 0.01, col: COL.concD }); else if (u < 0.75) K.box('planks', R(r, 0.3, 0.9), 0.02, 0.12, { y: 0.004, ry: r() * 3, col: [0.6, 0.5, 0.4] }); else K.box('kit', R(r, 0.15, 0.35), 0.015, R(r, 0.1, 0.25), { y: 0.004, ...STEEL }); }); }
  // by night the near side needs one too. The three that matter most come first: slow machines light only those
  if (P.night) { wall(0, () => T.light(-1.2, 4.4, 2.2, P.lamp, 40)); wall(1, () => T.light(1, 4.4, 2.4, P.lamp, 26)); const L = T.lights, n = L.length; T.lights = [L[n - 4], L[n - 2], L[n - 3], L[n - 1], ...L.slice(0, n - 4)]; }
  P.behind(T); return { fuel, seats };
}

// the things ground.js dealt, on the hexes it gave them -> { hex: the name of the drums on it }
export function put(T, G) {
  const { K } = T, fuel = new Map();
  for (const t of G.things) {
    const ps = t.hs.map(at), x = ps.reduce((s, p) => s + p[0], 0) / ps.length, z = ps.reduce((s, p) => s + p[1], 0) / ps.length, ry = -(t.d * Math.PI) / 3; let k = t.turn; const q = () => { k = (k * 1664525 + 1013904223) >>> 0; return k / 4294967296; };
    if (t.kind === 'fuel') { fuel.set(t.hs[0], `fuel${t.hs[0]}`); K.key = `fuel${t.hs[0]}`; K.at(x, 0, z, q() * 6, () => { for (const [a, b] of [[-0.3, -0.12], [0.32, -0.16], [0.02, 0.36]]) K.at(a, 0, b, q() * 6, () => { barrel(K, q, { col: hex(0xb02a16) }); K.lathe('kit', [[0.297, 0.36], [0.297, 0.52]], 16, { col: hex(0xc8a02c), surf: S.paint, cap: false }); }); K.at(-0.5, 0, 0.42, 0.8, () => jerry(K, 0, 0, 0, 0)); }); continue; }
    T.at(x, z, ry, () => THING[t.kind](K, q, t, ps, T));
  }
  return fuel;
}

export const THING = { // open.js adds what lies about by a road
  // tall: nobody sees over them
  box: (K, r) => { const c = pick(r, [[1.0, 0.45, 0.32], [0.42, 0.58, 0.72], [0.5, 0.66, 0.52], [0.95, 0.74, 0.36]]); K.box('corr', 2.75, 2.2, 1.24, { col: c, capCol: tint(c, 0.32) }); for (const x of [-1.36, 1.36]) for (const z of [-0.6, 0.6]) K.box('kit', 0.1, 2.24, 0.1, { x, z, col: tint(c, 0.5), surf: S.rust }); K.box('kit', 0.06, 1.9, 0.05, { x: 1.4, y: 0.15, z: 0.2, ...STEEL }); if (r() < 0.6) K.at(R(r, -0.8, 0.8), 2.2, 0, r() * 3, () => tyres(K, r, 2)); else K.at(0.4, 2.2, 0, 0.3, () => crate(K, r, 0.6)); },
  stack: (K, r) => { K.at(0, 0, 0, R(r, -0.1, 0.1), () => crate(K, r, 1.12, { ry: 0 })); K.at(R(r, -0.08, 0.08), 0.92, R(r, -0.08, 0.08), R(r, -0.4, 0.4), () => crate(K, r, 1.0, { ry: 0 })); K.at(0.1, 1.74, 0, R(r, -0.6, 0.6), () => crate(K, r, 0.62, { ry: 0 })); K.at(0.72, 0, 0.3, r() * 3, () => jerry(K, 0, 0, 0, 0, COL.green)); },
  sheet: (K, r) => { for (const x of [-1.3, 0, 1.3]) { K.beam([x, -0.2, 0], [x + 0.03, 2.25, 0], 0.1, DWOOD); K.beam([x, 0, -0.62], [x, 1.5, -0.04], 0.08, DWOOD); K.box('kit', 0.4, 0.22, 0.34, { x, z: -0.55, col: COL.concD }); } for (let i = 0; i < 3; i++) K.box(r() < 0.75 ? 'corr' : 'planks', 1.02, R(r, 1.9, 2.25), 0.05, { x: -0.93 + i * 0.93, z: 0.08 + (i % 2) * 0.04, rz: R(r, -0.04, 0.04), col: pick(r, [[0.8, 0.52, 0.4], [0.62, 0.6, 0.54], [0.9, 0.56, 0.38]]) }); },
  // low: you shoot over them, and they hide you
  wreck: (K, r) => K.at(0, 0, 0, Q, () => B.car(K, r, { kind: pick(r, ['sedan', 'hatch', 'pickup']), burnt: r() < 0.6 })),
  tyres: (K, r) => { for (const [x, z, n] of [[-0.32, -0.2, 5], [0.38, -0.1, 4], [0.02, 0.44, 3]]) K.at(x, 0, z, r() * 3, () => stackOf(K, r, n)); },
  tyrerow: (K, r) => row(null, 4, 0.72, (x) => K.at(x, 0, R(r, -0.08, 0.08), r() * 3, () => stackOf(K, r, 4 + Math.floor(r() * 2)))),
  block: (K, r) => { const c = tint(COL.concL, R(r, 0.7, 0.95)); K.box('kit', 2.7, 0.24, 0.8, { col: tint(c, 0.9) }); K.box('kit', 2.66, 0.78, 0.42, { y: 0.22, rz: R(r, -0.015, 0.015), taper: 0.97, col: c }); for (const x of [-0.8, 0.75]) K.beam([x, 0.95, 0], [x + 0.05, 1.12, 0.03], 0.04, { col: COL.rebar, surf: S.rust }); K.box('kit', 0.34, 0.6, 0.03, { x: -0.3, y: 0.3, z: 0.215, col: COL.yellow, surf: S.paint }); K.box('kit', 0.34, 0.6, 0.03, { x: 0.5, y: 0.3, z: 0.215, col: COL.yellow, surf: S.paint }); K.rock(0.16, r, { x: 1.4, z: 0.4 }); K.rock(0.1, r, { x: -1.3, z: 0.5 }); },
  bags: (K, r, t, ps) => { K.at(0, 0, 0, (t.d * Math.PI) / 3, () => { const cx = ps.reduce((s, p) => s + p[0], 0) / 3, cz = ps.reduce((s, p) => s + p[1], 0) / 3; for (let i = 0; i < 2; i++) { const [a, b] = ps[i], [c, d] = ps[i + 1], e = i ? 0.35 : -0.35, dx = (c - a) / 1.5, dz = (d - b) / 1.5; K.at((a + c) / 2 - cx + dx * e, 0, (b + d) / 2 - cz + dz * e, -Math.atan2(dz, dx), () => sandbags(K, r, 2.0, 4)); } }); },
  crate: (K, r) => { K.at(0, 0, 0, R(r, -0.3, 0.3), () => crate(K, r, 1.15, { ry: 0 })); K.at(0.62, 0, 0.5, 0.7, () => K.box('planks', 0.5, 0.42, 0.4, { col: [0.7, 0.6, 0.48], uo: r(), capCol: COL.wood })); },
  barrels: (K, r) => { for (const [x, z] of [[-0.33, -0.18], [0.33, -0.12], [0.0, 0.4]]) K.at(x, 0, z, r() * 6, () => barrel(K, r, { col: pick(r, [COL.rust, COL.blue, COL.green]) })); if (r() < 0.5) K.at(-0.2, 0.9, 0.05, 0.4, () => K.box('planks', 1.1, 0.05, 0.3, { col: [0.7, 0.6, 0.5] })); },
};
