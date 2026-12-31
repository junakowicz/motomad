import * as THREE from 'three';
import { Kit, S, COL, hex } from './kit.js';
import * as B from './structures.js';
import { CHALK, AMBER } from './relics.js';
import { fbm, waterMaterial } from './terrain.js';
import { lam, shared } from './materials.js';
import { WONDERS, WONDER_KINDS, WONDER_WHOLE, WONDER_FENCE } from './wonders.js';

// ---------------------------------------------------------------------------
// Districts — the stage as a designed ride. Every road is cut into stretches
// of 170-380 m. Dense stretches stand complexes right at the fence so nothing
// behind them is ever seen; between them the road breaks out into open ground
// with something colossal on the skyline. The authored zones keep their
// places; everything between them is filled from the stage's own palette, and
// no two neighbours repeat.
// ---------------------------------------------------------------------------

export function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const seedOf = (id, k) => { let s = k; for (const c of id) s = (s * 33 + c.charCodeAt(0)) >>> 0; return s; };

const PALETTE = {
  riviera: ['factory', 'overgrown', 'skyline', 'port', 'viaduct', 'refinery'],
  valley: ['forest', 'power', 'overgrown', 'forest', 'factory', 'viaduct'],
  cliffs: ['skyline', 'port', 'overgrown', 'viaduct', 'factory', 'refinery'],
  isla: ['overgrown', 'forest', 'factory', 'overgrown', 'refinery', 'forest'],
  corniche: ['blocks', 'overgrown', 'viaduct', 'skyline', 'port', 'factory'],
  canyon: ['refinery', 'viaduct', 'power', 'factory', 'slum', 'railyard'],
  kampong: ['forest', 'overgrown', 'factory', 'forest', 'overgrown', 'power'],
  neo: ['skyline', 'viaduct', 'skyline', 'refinery', 'blocks', 'factory'],
  mojave: ['refinery', 'slum', 'power', 'railyard', 'viaduct', 'factory'],
  firebreak: ['forest', 'factory', 'forest', 'power', 'overgrown', 'railyard'],
  saltpan: ['refinery', 'port', 'railyard', 'power', 'slum', 'viaduct'],
  mangrove: ['overgrown', 'forest', 'port', 'overgrown', 'refinery', 'forest'],
  quarry: ['factory', 'railyard', 'power', 'refinery', 'blocks', 'viaduct'],
  dunecoast: ['port', 'skyline', 'slum', 'viaduct', 'blocks', 'power'],
};
const URBAN = { skyline: 1, blocks: 1, overgrown: 0.9, factory: 1, refinery: 1, power: 0.9, port: 0.95, viaduct: 0.5, slum: 0.7, railyard: 0.9, village: 0.6, forest: 0, open: 0 };
const ZONE_KIND = { town: ['skyline', 'blocks'], burned: ['burnt'], grove: ['forest'], cut: ['cut'], orchard: ['overgrown'], fields: ['open'], barren: ['open'], lake: ['drowned'], dunes: ['dunes'], spires: ['spires'] };
for (const k of WONDER_KINDS) ZONE_KIND[k] = [k];
const GIANTS = ['cooling', 'bridge', 'colossus', 'towers', 'dish', 'ferris', 'cranes', 'airliner', 'stacks', 'ship'];

// cut the stage into districts; pure function of the stage, so the terrain,
// the mood track and the dressing all agree
export function planDistricts(track) {
  const def = track.def, L = track.length, rng = mulberry(seedOf(def.id, 71));
  const pal = PALETTE[def.id] || PALETTE.riviera; let pi = 0, gi = Math.floor(rng() * GIANTS.length); const out = [];
  const marks = [];
  for (const z of def.zones || []) marks.push({ a: z.from * L, b: z.to * L, zone: z.kind });
  for (const v of def.villages || []) marks.push({ a: v.from * L, b: v.to * L, village: v.style });
  marks.sort((p, q) => p.a - q.a);
  const gap = (a, b) => { // alternate walls of ruin with breathing space
    let s = a, dense = true;
    while (b - s > 60) {
      let len = dense ? 230 + rng() * 170 : 130 + rng() * 110; if (b - s - len < 90) len = b - s;
      if (dense) { const k = pal[pi++ % pal.length]; out.push({ a: s, b: s + len, kind: k, urban: URBAN[k] ?? 0, seed: rng() * 1e9 | 0, giant: null }); } else out.push({ a: s, b: s + len, kind: 'open', urban: 0, seed: rng() * 1e9 | 0, giant: GIANTS[gi++ % GIANTS.length] });
      s += len; dense = !dense;
    }
  };
  let s = 0;
  for (const m of marks) {
    if (m.a > s + 60) gap(s, m.a); const a = Math.max(s, m.a); if (m.b <= a) continue;
    if (m.village) out.push({ a, b: m.b, kind: 'village', style: m.village, urban: URBAN.village, seed: rng() * 1e9 | 0 });
    else { const ks = def.snow && m.zone === 'grove' ? ['shrinewood'] : ZONE_KIND[m.zone] || ['open'], n = m.b - a > 480 && ks.length === 1 && ks[0] !== 'cut' && !WONDER_WHOLE.has(ks[0]) ? 2 : ks.length; for (let i = 0; i < n; i++) { let k = ks[i % ks.length]; const q = { a: a + (m.b - a) * i / n, b: a + (m.b - a) * (i + 1) / n, kind: k, part: i, parts: n, zone: m.zone, urban: URBAN[k] ?? 0, seed: rng() * 1e9 | 0, giant: ['open', 'dunes', 'spires', 'drowned'].includes(k) ? GIANTS[gi++ % GIANTS.length] : null }; out.push(q); } }
    s = m.b;
  }
  if (L - s > 60) gap(s, L);
  return out;
}

// barriers a rider thrown at them goes over, not through
const LOW = { parapet: 1, bollards: 1, sleepers: 1, boulders: 1, tyres: 1 };

export class Dresser {
  constructor(track, terrain, kit, flora, look, { density = 1 } = {}) {
    this.t = track; this.g = terrain; this.k = kit; this.f = flora; this.look = look; this.density = density;
    this.walls = []; this.solid0 = []; // forests that want a backdrop; every disc ever claimed
    this.solid = []; // discs already built on: [x,z,r]
    this.r = mulberry(seedOf(track.def.id, 5));
    kit.ivy = (x, y, z, w, h, top) => {
      const m = kit.M.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(w, top ? h : -h, 1)));
      if (!top) m.multiply(new THREE.Matrix4().makeScale(1, 1, 1)); this.f.addMatrix('ivy', this.s0, m, 0.7 + this.r() * 0.6, (this.r() - 0.5) * 0.5);
    };
    kit.rooftopTrees = (w, d, y, over) => { const n = Math.round(over * w * d / 60); for (let i = 0; i < n; i++) { const p = new THREE.Vector3((this.r() - 0.5) * w * 0.9, y + 0.6, -this.r() * d).applyMatrix4(kit.M); this.f.add(this.r() < 0.5 ? 'treeB' : 'bushL', this.s0, p.x, p.y, p.z, { ry: this.r() * 6, sc: 0.5 + this.r() * 0.5, tint: 0.8 + this.r() * 0.5 }); } };
  }

  sm(s) { return this.t.interpAt(this.t.clampS(s)); }
  blocked(s) { return this.t.isOnBridge(s) || this.t.isInTunnel(s) || s < 6 || s > this.t.length - 6; }
  // world point beside the road; dd metres behind the fence line
  pt(s, side, dd) { const m = this.sm(s), d = this.t.wallDist + dd; return [m.x + m.nx * d * side, m.z + m.nz * d * side, m]; }

  // is a w x d footprint whose front edge is centred here clear of every
  // stretch of road (and of other big things)?
  clear(x, z, ry, w, d, pad = 1.5, claim = true) {
    const c = Math.cos(ry), sn = Math.sin(ry), W = this.t.wallDist + pad, n = Math.max(2, Math.ceil(Math.max(w, d) / 9));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const lx = (i / n - 0.5) * w, lz = -(j / n) * d; const q = this.g.query(x + lx * c + lz * sn, z - lx * sn + lz * c); if (q.d < W) return false; if (this.g.rec.tunnel[q.i] && q.d < 40) return false; }
    const cx = x - d / 2 * sn, cz = z - d / 2 * c, rad = Math.min(w, d) * 0.5; for (const o of this.solid) if (Math.hypot(cx - o[0], cz - o[1]) < rad + o[2] - 1.5) return false;
    if (claim) { this.solid.push([cx, cz, rad]); this.solid0.push([cx, cz, Math.max(w, d) * 0.55]); } return true;
  }

  // stand something beside the road, front to the rider, sunk to the lowest
  // ground under it. fn draws in the local frame.
  put(s, side, dd, w, d, fn, { turn = 0, pad = 1.5, force = false, lift = 0, minY = -1e9 } = {}) {
    if (this.blocked(s)) return false;
    const [x, z, m] = this.pt(s, side, dd), ry = Math.atan2(-m.nx * side, -m.nz * side) + turn;
    if (!force && !this.clear(x, z, ry, w, d, pad)) return false;
    const c = Math.cos(ry), sn = Math.sin(ry); let y = Infinity;
    for (const [a, b] of [[0, 0], [-0.45, 0], [0.45, 0], [0, -0.5]]) y = Math.min(y, this.g.height(x + a * w * c + b * d * sn, z - a * w * sn + b * d * c));
    if (this.g.sea != null && y < this.g.sea - 0.5 && minY < -1e8) return false;
    y = Math.max(y, minY); this.k.stretch(s); this.s0 = s;
    this.k.at(x, y + lift, z, ry, () => fn(this.k, this.r)); return true;
  }

  // continuous frontage: call gen() for the next [width, depth, draw]
  row(D, side, dd, gen, { jit = 1.6, gapP = 0.1, gap = 7, from = D.a, to = D.b } = {}) {
    let s = from + 6, guard = 0;
    while (s < to - 5 && guard++ < 200) {
      const [w, d, fn, extra] = gen(); if (s + w * 0.6 > to + 8) break;
      if (this.r() < gapP) { s += gap * (0.6 + this.r()); continue; }
      const off = dd + this.r() * jit + (extra || 0), curv = Math.abs(this.sm(s + w / 2).curv), ok = this.put(s + w / 2, side, off + curv * w * w * 0.16, w, d, fn);
      s += ok ? w + 0.8 + this.r() * 2.2 : 6;
    }
  }

  scatter(D, n, lo, hi, fn, { sides = [1, -1], pad = 0.3, pow = 1 } = {}) {
    n = Math.round(n * this.density);
    for (let i = 0; i < n; i++) { const s = D.a + this.r() * (D.b - D.a), side = sides[Math.floor(this.r() * sides.length)], dd = lo + Math.pow(this.r(), pow) * (hi - lo); if (this.blocked(s)) continue; const [x, z] = this.pt(s, side, dd); const q = this.g.query(x, z); if (q.d < this.t.wallDist + pad || this.g.rec.tunnel[q.i]) continue; let bad = false; for (const o of this.solid) if (Math.abs(x - o[0]) < o[2] && Math.abs(z - o[1]) < o[2] && Math.hypot(x - o[0], z - o[1]) < o[2]) { bad = true; break; } if (bad) continue; const y = this.g.heightQ(x, z, q); if (this.g.sea != null && y < this.g.sea + 0.5) continue; let wet = false; for (const w of this.g.rivers) if (w.water && y < w.waterY + 0.3 && Math.hypot(x - w.x, z - w.z) < 460) wet = true; for (const l of this.g.lakes) { const f = q.i / this.t.N; if (f > l.from - 0.02 && f < l.to + 0.02 && y < l.y + 0.2) wet = true; } if (wet) continue; fn(x, y, z, s, side, dd); }
  }

  // ---- dressing recipes ------------------------------------------------------
  run() {
    const plan = this.t.plan;
    for (const D of plan) { this.solid = this.solid.slice(-160); this.r = mulberry(D.seed); (this[D.kind] || this.open).call(this, D); }
    this.crossings(); this.barriers(); this.roadside(); this.greenery(); this.water();
    if (this.g.seaSide) { this.cliffs(); this.surf(); } if (this.t.def.clouds != null) this.cloudSea(this.t.def.clouds);
  }

  tree(kind, x, y, z, s, sc = 1, tint = 1, hue = 0) { this.f.add(kind, s, x, y - 0.15, z, { ry: this.r() * 6.28, sc: sc * (0.75 + this.r() * 0.5), sy: 0.9 + this.r() * 0.25, tilt: (this.r() - 0.5) * 0.07, tint: tint * (0.75 + this.r() * 0.5), hue: hue + (this.r() - 0.5) * 0.35 + (this.r() < 0.1 ? 0.7 : 0) }); }

  species() { const k = this.look.flora.kind; return { conifer: ['pineA', 'pineB', 'pineC', 'pineA', 'pineD'], jungle: ['jungleA', 'jungleB', 'treeA', 'jungleB'], palm: ['palmA', 'palmB', 'treeA', 'treeB'], desert: ['cactus', 'cactusB', 'deadA', 'cactus'], dead: ['deadA', 'treeA', 'deadB', 'treeB', 'treeA'] }[k]; }
  // big timber wherever the script says "deep forest", whatever the climate
  timber() { const k = this.look.flora.kind; return k === 'conifer' ? ['pineA', 'pineB', 'pineC', 'pineB', 'pineD', 'deadB'] : k === 'jungle' ? ['jungleA', 'jungleB', 'jungleA', 'jungleB', 'treeA'] : k === 'desert' ? ['deadB', 'deadA', 'treeB', 'deadB'] : ['treeA', 'jungleB', 'treeA', 'deadB', 'jungleB', 'pineD']; }

  forest(D, { dens = 1, ruins = true, burnt = 0 } = {}) {
    const T = this.timber(), len = D.b - D.a, pick = () => (burnt && this.r() < burnt ? (this.r() < 0.5 ? 'charA' : 'charB') : T[Math.floor(this.r() * T.length)]);
    this.walls.push({ D, burnt });
    // things the forest swallowed go first so trees grow round them
    if (ruins) for (let i = 0; i < len / 95; i++) { const q = this.r(), s = D.a + (i + 0.3 + this.r() * 0.5) * 95, side = this.r() < 0.5 ? 1 : -1; if (q < 0.45) this.put(s, side, 4 + this.r() * 6, 17, 12, (K, r) => B.block(K, r, { w: 17, d: 11, floors: 3 + Math.floor(r() * 4), over: burnt ? 0 : 1.6 })); else if (q < 0.7) this.put(s, side, 5, 12, 10, (K, r) => B.house(K, r, { over: 1.3 })); else if (q < 0.85) this.put(s, side, 9, 30, 20, (K, r) => B.factoryHall(K, r, { len: 26, d: 18, h: 9, over: 1.4 })); else this.put(s, side, 12, 8, 8, (K, r) => B.waterTower(K, r)); }
    this.scatter(D, len * 0.5 * dens, 1.0, 11, (x, y, z, s) => this.tree(pick(), x, y, z, s, 0.92)); // the wall
    this.scatter(D, len * 0.6 * dens, 8, 46, (x, y, z, s) => this.tree(pick(), x, y, z, s, 1.05), { pow: 0.8 });
    this.scatter(D, len * 1.5 * dens, 0.4, 20, (x, y, z, s) => this.f.add(burnt ? 'bushD' : this.r() < 0.3 ? 'bushD' : this.look.flora.kind === 'jungle' && this.r() < 0.6 ? 'fern' : 'bushL', s, x, y, z, { ry: this.r() * 6, sc: 0.7 + this.r() * 0.9, tint: burnt ? 0.35 : 0.7 + this.r() * 0.6, hue: (this.r() - 0.4) * 0.6 }), { pow: 1.4 });
    this.scatter(D, len * 0.07, 0.5, 14, (x, y, z, s) => { this.k.stretch(s); const l = 5 + this.r() * 9, a = this.r() * 6.28; this.k.beam([x, y + 0.3, z], [x + Math.cos(a) * l, y + 0.35 + this.r() * 0.8, z + Math.sin(a) * l], 0.35 + this.r() * 0.45, { round: 7, col: burnt ? COL.black : COL.woodD, surf: S.wood }); });
  }
  burnt(D) { this.scatter(D, 3, 26, 60, () => {}); if (this.r() < 0.75) { const side = this.r() < 0.5 ? 1 : -1; this.row(D, side, 4, () => { const w = 16 + this.r() * 16; return [w, 14, (K, r) => B.block(K, r, { w, d: 13, floors: 3 + Math.floor(r() * 6) })]; }, { gapP: 0.35, gap: 18 }); } this.forest(D, { dens: 0.62, ruins: false, burnt: 1 }); this.clutter(D, 0.8); this.fires(D, 5); }

  skyline(D) {
    for (const side of [1, -1]) { this.row(D, side, 4.5, () => { if (this.r() < 0.4) { const w = 20 + this.r() * 16, h = 55 + this.r() * 95; return [w + 5, 27, (K, r) => B.skyscraper(K, r, { w, d: 22, h, over: this.over() }), 3]; } const w = 14 + this.r() * 18; return [w, 14, (K, r) => B.block(K, r, { w, d: 13.6, floors: 6 + Math.floor(r() * 10), over: this.over() })]; }, { gapP: 0.07 });
      this.row(D, side, 40, () => { const w = 22 + this.r() * 16; return [w + 6, 28, (K, r) => B.skyscraper(K, r, { w, d: 24, h: 85 + r() * 115 })]; }, { jit: 22, gapP: 0.12, gap: 20 }); }
    const s = (D.a + D.b) / 2; this.fallenTower(s); this.clutter(D, 1.5); this.lamps(D);
  }
  over() { const k = this.look.flora.kind; return k === 'jungle' ? 1.1 : k === 'conifer' || k === 'palm' ? 0.6 : k === 'dead' ? 0.4 : 0; }

  blocks(D) { for (const side of [1, -1]) { this.row(D, side, 3.4, () => { const w = 14 + this.r() * 22, d = 11 + this.r() * 6; return [w, d, (K, r) => B.block(K, r, { w, d, floors: 3 + Math.floor(r() * 8), over: this.over() })]; }); this.row(D, side, 27, () => { const w = 20 + this.r() * 14; return [w, 14, (K, r) => B.block(K, r, { w, d: 13.6, floors: 9 + Math.floor(r() * 9), shop: false, junk: false })]; }, { jit: 10, gapP: 0.2, gap: 16 }); } this.clutter(D, 1.3); this.lamps(D); }

  overgrown(D) { // the forest taking the city back
    const ov = this.look.flora.kind === 'desert' ? 0.4 : 1.7;
    for (const side of [1, -1]) { this.row(D, side, 5, () => { const w = 15 + this.r() * 18; return [w, 14, (K, r) => B.block(K, r, { w, d: 13.6, floors: 4 + Math.floor(r() * 8), over: ov, junk: false })]; }, { gapP: 0.26, gap: 14, jit: 5 }); this.row(D, side, 34, () => { const w = 20 + this.r() * 14; return [w + 5, 26, (K, r) => B.skyscraper(K, r, { w, h: 60 + r() * 80, over: ov })]; }, { jit: 18, gapP: 0.35, gap: 25 }); }
    this.forest(D, { dens: 0.62, ruins: false }); this.clutter(D, 0.7);
  }

  factory(D) {
    const main = this.r() < 0.5 ? 1 : -1;
    this.row(D, main, 5, () => { const l = 34 + this.r() * 40, d = 24; return [l, d, (K, r) => B.factoryHall(K, r, { len: l, d, h: 10 + r() * 5, over: this.over() * 0.8 })]; }, { gapP: 0.12, gap: 12 });
    this.row(D, -main, 5, () => { const q = this.r(); if (q < 0.4) { const l = 30 + this.r() * 18; return [l, 20, (K, r) => B.factoryHall(K, r, { len: l, d: 20, over: this.over() * 0.8 })]; } if (q < 0.62) { const n = 3 + Math.floor(this.r() * 3); return [n * 7.6, 16, (K, r) => B.silos(K, r, { n, h: 20 + r() * 14 })]; } if (q < 0.8) return [18, 18, (K, r) => { K.at(0, 0, -9, 0, () => B.tank(K, r, { rad: 7.5, h: 11 })); }]; const w = 17 + this.r() * 10; return [w, 13, (K, r) => B.block(K, r, { w, d: 12, floors: 4 + Math.floor(r() * 4), over: this.over() })]; }, { gapP: 0.14 });
    for (let i = 0; i < (D.b - D.a) / 70; i++) this.put(D.a + (i + this.r()) * 70, this.r() < 0.6 ? main : -main, 33 + this.r() * 24, 8, 8, (K, r) => K.at(0, 0, -4, 0, () => B.smokestack(K, r, { h: 45 + r() * 45 })));
    this.put((D.a + D.b) / 2, main, 62, 60, 60, (K, r) => { K.at(0, 0, -30, 0, () => B.coolingTower(K, r, { h: 74, rad: 27 })); });
    this.racks(D, main); this.clutter(D, 1.1);
  }
  racks(D, side) { this.along(D, -side, 1.8, 26, (K, r, l) => B.pipeRack(K, r, { len: l, h: 6.5, n: 4 }), 0.72); }
  along(D, side, dd, l, fn, p = 1) { for (let s = D.a + l / 2; s < D.b - l / 2; s += l) if (this.r() < p) this.put(s, side, dd, l, 1.5, (K, r) => fn(K, r, l + 0.6), { pad: 1.2 }); }

  refinery(D) {
    for (const side of [1, -1]) { this.along(D, side, 3.2, 28, (K, r, l) => B.pipeRack(K, r, { len: l, h: 7 + r() * 2, n: 5 }), 0.75);
      this.row(D, side, 9, () => { const q = this.r(); if (q < 0.38) return [17, 14, (K, r) => { for (let i = 0; i < 4; i++) K.at(-6 + i * 4.2, 0, -4 - r() * 6, 0, () => B.column(K, r, { h: 20 + r() * 26, rad: 1.1 + r() * 1.1 })); B.frame(K, r, { w: 15, d: 9, floors: 4, fh: 4.5, bay: 5, miss: 0.2 }); }]; if (q < 0.7) return [19, 19, (K, r) => K.at(0, 0, -9.5, 0, () => B.tank(K, r, { rad: 8, h: 9 + r() * 6 }))]; if (q < 0.85) return [15, 15, (K, r) => K.at(0, 0, -7.5, 0, () => B.sphereTank(K, r, 6))]; return [24, 16, (K, r) => B.factoryHall(K, r, { len: 22, d: 15, h: 9, corr: true })]; }, { gapP: 0.06, jit: 3 });
      this.row(D, side, 38, () => [22, 22, (K, r) => { if (r() < 0.4) K.at(0, 0, -8, 0, () => B.smokestack(K, r, { h: 60 + r() * 30, brick: false })); else for (let i = 0; i < 3; i++) K.at(-7 + i * 7, 0, -6 - r() * 8, 0, () => B.column(K, r, { h: 32 + r() * 28, rad: 1.7 + r() })); }], { jit: 24, gapP: 0.2, gap: 12 }); }
    this.clutter(D, 0.9); this.fires(D, 2, 40);
  }

  power(D) { const m = this.r() < 0.5 ? 1 : -1, len = D.b - D.a; for (let i = 0; i < Math.max(2, len / 105); i++) this.put(D.a + (i + 0.5) * Math.min(105, len / 2), m, 30 + this.r() * 12, 74, 74, (K, r) => K.at(0, 0, -37, 0, () => B.coolingTower(K, r, { h: 84 + r() * 22, rad: 32 }))); this.row(D, m, 5, () => { const q = this.r(); if (q < 0.5) return [32, 18, (K, r) => B.factoryHall(K, r, { len: 30, d: 17, h: 12, over: this.over() })]; return [20, 14, (K, r) => { B.frame(K, r, { w: 18, d: 10, floors: 3, fh: 5, bay: 6 }); for (const x of [-6, 0, 6]) K.at(x, 0, -5, 0, () => { K.box('kit', 3, 3.4, 4, { col: COL.steel, surf: S.rust }); for (const q2 of [-0.8, 0, 0.8]) K.cyl('kit', 0.2, 0.12, 2, 7, { x: q2, y: 3.4, col: COL.brick, surf: S.glass }); }); }]; }, { gapP: 0.1 });
    this.row(D, -m, 5, () => { const w = 26 + this.r() * 26; return [w, 20, (K, r) => (r() < 0.6 ? B.factoryHall(K, r, { len: w, d: 19, h: 15, over: this.over() }) : B.block(K, r, { w, d: 13, floors: 6, over: this.over() }))]; }, { gapP: 0.16, gap: 14 }); for (let s = D.a + 20; s < D.b; s += 95) this.put(s, -m, 34, 12, 12, (K, r) => K.at(0, 0, -6, 0, () => B.pylon(K, r))); this.clutter(D, 1); }

  port(D) { const m = this.r() < 0.5 ? 1 : -1; for (const side of [m, -m]) this.row(D, side, 3.6, () => { const n = 2 + Math.floor(this.r() * 3); return [n * 6.5, 8, (K, r) => { for (let z = 0; z < 3; z++) for (let i = 0; i < n; i++) { const h = Math.floor(r() * (z ? 5.4 : 4.2)); for (let y = 0; y < h; y++) B.container(K, r, { x: (i - (n - 1) / 2) * 6.45 + (r() - 0.5) * 0.4, y: y * 2.6, z: -1.3 - z * 2.6, ry: (r() - 0.5) * 0.05, rz: y === h - 1 && r() < 0.1 ? 0.22 : 0 }); } }]; }, { gapP: 0.14, gap: 9, jit: 2.5 });
    this.row(D, m, 16, () => [52, 14, (K, r) => K.at(0, 0, -7, 0, () => B.portalCrane(K, r, { h: 30 + r() * 12 }))], { jit: 6, gapP: 0.15, gap: 20 }); this.row(D, -m, 15, () => { const l = 36 + this.r() * 20; return [l, 22, (K, r) => B.factoryHall(K, r, { len: l, d: 20, h: 13, corr: true })]; }, { gapP: 0.2 }); this.put((D.a + D.b) / 2, m, 42, 78, 20, (K, r) => K.at(0, -3, -10, 0, () => B.shipHull(K, r, { L: 76 }), 0.03, 0.09), { minY: this.g.sea != null ? this.g.sea - 1 : -1e9 }); this.clutter(D, 1); }

  railyard(D) { const m = this.r() < 0.5 ? 1 : -1; for (const [dd, p] of [[2.6, 0.75], [7.5, 0.6]]) this.along(D, m, dd, 13.4, (K, r) => { K.box('kit', 14, 0.12, 0.1, { x: 0, y: 0.05, z: -0.6, col: COL.rust, surf: S.rust }); K.box('kit', 14, 0.12, 0.1, { x: 0, y: 0.05, z: -2.1, col: COL.rust, surf: S.rust }); for (let i = 0; i < 9; i++) K.box('kit', 0.26, 0.14, 2.7, { x: -6 + i * 1.5, y: -0.05, z: -1.35, col: COL.woodD, surf: S.wood }); if (r() < p) K.at(0, 0, -1.35, Math.PI / 2 + (r() < 0.12 ? 0.2 : 0), () => B.railcar(K, r), 0, r() < 0.07 ? 1.45 : 0); }); this.row(D, m, 15, () => { const l = 34 + this.r() * 30; return [l, 22, (K, r) => B.factoryHall(K, r, { len: l, d: 21, h: 11, over: this.over() })]; }, { gapP: 0.12 }); this.row(D, -m, 6, () => { const q = this.r(); if (q < 0.4) return [30, 16, (K, r) => B.silos(K, r, { n: 4, h: 28 })]; const l = 26 + this.r() * 20; return [l, 18, (K, r) => B.factoryHall(K, r, { len: l, d: 17, h: 9 })]; }, { gapP: 0.2 }); this.clutter(D, 0.8); }

  slum(D) { for (const side of [1, -1]) { for (const dd of [2.2, 8.5, 15]) this.row(D, side, dd, () => [6 + this.r() * 2, 5.2, (K, r) => { B.shack(K, r); if (dd > 3 && r() < 0.5) K.at(0, 2.75, -0.7, (r() - 0.5) * 0.3, () => B.shack(K, r), 0, 0, 0.85); }], { jit: 2.6, gapP: 0.16, gap: 4 }); this.row(D, side, 27, () => { const w = 20 + this.r() * 16; return [w, 14, (K, r) => B.block(K, r, { w, d: 13, floors: 5 + Math.floor(r() * 7) })]; }, { jit: 12, gapP: 0.3, gap: 20 }); } this.clutter(D, 1.8); this.fires(D, 4); this.poles(D); }

  village(D) { const st = D.style === 'stilt'; for (const side of [1, -1]) { this.row(D, side, 2.4, () => [11, 9, (K, r) => B.house(K, r, { stilt: st, over: this.over() })], { jit: 4, gapP: 0.12, gap: 6 }); this.row(D, side, 17, () => (st ? [12, 9, (K, r) => B.house(K, r, { stilt: true })] : [18, 13, (K, r) => B.block(K, r, { w: 17, d: 11, floors: 3 + Math.floor(r() * 4), over: this.over() })]), { jit: 9, gapP: 0.25, gap: 10 }); } this.scatter(D, (D.b - D.a) * 0.12, 3, 45, (x, y, z, s) => this.tree(this.species()[Math.floor(this.r() * 4)], x, y, z, s, 0.8)); this.clutter(D, 1.1); this.poles(D); }

  // a dead motorway shadowing the road on piers, shedding spans and lorries
  viaduct(D, side = this.r() < 0.5 ? 1 : -1, alone = false) {
    const H = 12.5, step = 26, dd = 11; let prev = null; const pts = [];
    for (let s = D.a; s <= D.b; s += step) { const [x, z, m] = this.pt(s, side, dd); const q = this.g.query(x, z); pts.push(q.d < this.t.wallDist + 7.5 || this.blocked(s) ? null : { x, z, y: m.y + H + Math.sin(s * 0.01) * 1.5, s, g: this.g.height(x, z) }); }
    for (let i = 0; i < pts.length; i++) { const p = pts[i]; if (!p) { prev = null; continue; } this.k.stretch(p.s); const n = pts[i + 1], q = n || pts[i - 1]; if (!q) continue; const ry = Math.atan2(-(q.z - p.z), q.x - p.x) * 1; this.k.at(p.x, p.y, p.z, n ? ry : ry + Math.PI, () => { this.k.at(0, 0, 0, 0, () => B.pier(this.k, this.r, -1.7, { y0: p.g - p.y - 3, w: 9.5 })); }); if (n) { const L = Math.hypot(n.x - p.x, n.z - p.z), gone = this.r() < 0.24; this.k.at(p.x, p.y, p.z, ry, () => { if (gone) { if (this.r() < 0.75) this.k.at(L, 0, 0, Math.PI, () => B.deckSpan(this.k, this.r, L * 0.93, { ragB: true }), 0, -Math.asin(Math.min(0.62, (p.y - p.g) / L)) ); } else { B.deckSpan(this.k, this.r, L, { ragA: !prev && this.r() < 0.6, ragB: false }); if (this.r() < 0.35) this.k.at(L * this.r(), 0.42, (this.r() - 0.5) * 6, Math.PI / 2 + (this.r() - 0.5) * 0.7, () => (this.r() < 0.3 ? B.truck : B.car)(this.k, this.r)); if (this.over() && this.r() < 0.7) for (let v = 0; v < 5; v++) this.k.at(0, 0, 5.6, 0, () => this.k.ivy(this.r() * L, -2.2, 0, 3 + this.r() * 4, 4 + this.r() * 4, true)); } }, 0, Math.atan2(n.y - p.y, L)); prev = gone ? null : p; } }
    if (!alone) { this.row(D, -side, 5, () => { const w = 16 + this.r() * 18; return [w, 14, (K, r) => B.block(K, r, { w, d: 13, floors: 4 + Math.floor(r() * 8), over: this.over() })]; }, { gapP: 0.22, gap: 16 }); this.row(D, side, 34, () => { const w = 22 + this.r() * 12; return [w + 5, 26, (K, r) => B.skyscraper(K, r, { w, h: 60 + r() * 90, over: this.over() })]; }, { jit: 18, gapP: 0.25, gap: 24 }); this.clutter(D, 1.2); this.scatter(D, 40, 1, 40, (x, y, z, s) => this.tree(this.species()[Math.floor(this.r() * 4)], x, y, z, s, 0.75)); }
  }

  cut(D) { const m = this.r() < 0.5 ? 1 : -1; for (let s = D.a + 45; s < D.b - 45; s += 130 + this.r() * 60) this.put(s, m, 2.4, 60, 5, (K, r) => B.damWall(K, r, { len: 58, h: 15 + r() * 9 }), { force: true }); this.scatter(D, (D.b - D.a) * 0.1, 0.6, 9, (x, y, z, s) => { this.k.stretch(s); this.k.rock(0.5 + this.r() * 1.7, this.r, { x, y, z, col: this.rockCol(), surf: S.rock, detail: 1 }); }); this.scatter(D, (D.b - D.a) * 0.16, 12, 70, (x, y, z, s) => this.tree(this.species()[Math.floor(this.r() * 4)], x, y, z, s, 0.85)); for (let i = 0; i < 2; i++) this.put(D.a + (0.25 + 0.5 * i) * (D.b - D.a), -m, 34, 16, 14, (K, r) => B.block(K, r, { w: 15, d: 12, floors: 4, over: this.over() })); this.clutter(D, 0.4); }
  rockCol() { const c = new THREE.Color(this.look.ground.rock).multiplyScalar(0.62 + this.r() * 0.25); return [c.r, c.g, c.b]; }

  drowned(D) { let wy = -99; for (const l of this.g.lakes) if (Math.abs((D.a + D.b) / 2 / this.t.length - (l.from + l.to) / 2) < 0.08) wy = l.y; const o = { minY: wy - 3, pad: 9 }; for (const side of [1, -1]) for (let i = 0; i < (D.b - D.a) / 48; i++) { const s = D.a + (i + this.r()) * 48, q = this.r(), dd = 15 + this.r() * 50; if (q < 0.45) this.put(s, side, dd, 20, 13, (K, r) => B.block(K, r, { w: 14 + r() * 8, d: 11, floors: 2 + Math.floor(r() * 7), shop: false, over: this.over() }), { ...o, turn: this.r() - 0.5 }); else if (q < 0.62) this.put(s, side, dd, 12, 10, (K, r) => B.house(K, r, { stilt: true }), o); else if (q < 0.8) this.put(s, side, dd, 10, 10, (K, r) => B.pylon(K, r), { ...o, turn: this.r() }); else this.put(s, side, dd + 10, 30, 26, (K, r) => B.skyscraper(K, r, { w: 22, h: 40 + r() * 60 }), o); } if (this.r() < 0.6) this.put((D.a + D.b) / 2, 1, 46, 60, 18, (K, r) => K.at(0, 0, -9, 0.3, () => B.shipHull(K, r, { L: 58 }), 0.05, 0.12), o); this.giant(D, 'bridge'); this.scatter(D, (D.b - D.a) * 1.0, 1, 26, (x, y, z, s) => this.f.add('reeds', s, x, y - 0.2, z, { ry: this.r() * 6, sc: 0.7 + this.r() * 0.7, tint: 0.6 + this.r() * 0.5 })); }

  dunes(D) { for (const side of [1, -1]) for (let i = 0; i < (D.b - D.a) / 80; i++) { const s = D.a + (i + this.r()) * 80, q = this.r(); if (q < 0.4) this.put(s, side, 18 + this.r() * 55, 28, 24, (K, r) => K.at(0, -14 - r() * 20, 0, 0, () => B.skyscraper(K, r, { w: 22, h: 55 + r() * 60 }), 0, (r() - 0.5) * 0.3)); else if (q < 0.65) this.put(s, side, 6 + this.r() * 20, 10, 8, (K, r) => K.at(0, -1.4, -4, r(), () => (r() < 0.5 ? B.bus : B.truck)(K, r), 0.1, 0.2)); else if (q < 0.8) this.put(s, side, 25, 12, 12, (K, r) => K.at(0, -5, -6, 0, () => B.pylon(K, r), 0, 0.25)); } this.giant(D, D.giant); this.scatter(D, (D.b - D.a) * 0.05, 1, 30, (x, y, z, s) => this.tree('deadA', x, y, z, s, 0.7)); this.clutter(D, 0.35); }

  spires(D) { this.scatter(D, (D.b - D.a) / 13, 9, 95, (x, y, z, s) => { this.k.stretch(s); const h = 12 + this.r() * 34, r0 = 3 + this.r() * 6, P = []; const c = this.rockCol(); for (let i = 0; i <= 7; i++) { const t = i / 7; P.push([r0 * (1 - 0.62 * t) * (0.78 + 0.44 * this.r()), -3 + t * h]); } P.push([0.2, h - 1]); if (this.g.query(x, z).d < this.t.wallDist + r0 + 2) return; this.k.lathe('kit', P, 9, { x, y, z, ry: this.r() * 6, rz: (this.r() - 0.5) * 0.16, col: c, surf: S.rock }); this.k.rock(r0 * 0.8, this.r, { x: x + r0, y, z, col: c, surf: S.rock, detail: 1 }); }); for (let i = 0; i < 3; i++) this.put(D.a + (i + 0.5) * (D.b - D.a) / 3, this.r() < 0.5 ? 1 : -1, 14, 12, 12, (K, r) => K.at(0, 0, -6, 0, () => (r() < 0.5 ? B.towerCrane(K, r, { h: 34 }) : B.waterTower(K, r)))); this.giant(D, D.giant); this.clutter(D, 0.5); this.scatter(D, (D.b - D.a) * 0.06, 2, 60, (x, y, z, s) => this.tree(this.species()[Math.floor(this.r() * 4)], x, y, z, s, 0.8)); }

  open(D) { this.giant(D, D.giant); const T = this.species(); this.scatter(D, (D.b - D.a) * 0.09 * this.look.flora.trees, 3, 95, (x, y, z, s) => this.tree(T[Math.floor(this.r() * T.length)], x, y, z, s, 0.85)); this.scatter(D, (D.b - D.a) * 0.05, 1.5, 60, (x, y, z, s) => { this.k.stretch(s); this.k.rock(0.4 + this.r() * this.r() * 2.6, this.r, { x, y, z, col: this.rockCol(), surf: S.rock, detail: 1 }); }); const m = this.r() < 0.5 ? 1 : -1; for (let i = 0; i < (D.b - D.a) / 90; i++) { const s = D.a + (i + this.r()) * 90, q = this.r(); if (q < 0.25) this.put(s, m, 14 + this.r() * 24, 12, 10, (K, r) => B.house(K, r, { over: this.over() })); else if (q < 0.4) this.put(s, m, 18, 22, 14, (K, r) => B.silos(K, r, { n: 2, h: 17, rad: 3 })); else if (q < 0.55) this.put(s, m, 8, 10, 6, (K, r) => K.at(0, 0, -3, r() * 3, () => B.bus(K, r), 0, r() < 0.3 ? 1.5 : 0.04)); else if (q < 0.65) this.put(s, m, 16, 8, 8, (K, r) => K.at(0, 0, -4, 0, () => B.waterTower(K, r))); } this.poles(D); this.clutter(D, 0.45); }

  // one colossal thing, far enough out to take in whole
  giant(D, kind) {
    const s = (D.a + D.b) / 2, len = D.b - D.a; for (let q = 0; q < 6; q++) { const side = q % 2 ? -1 : 1, far = 60 + q * 14, P = (w, d, fn, o) => this.put(s + (this.r() - 0.5) * len * 0.4, side, far, w, d, fn, { pad: 12, ...o }); let ok = false;
      if (kind === 'cooling') ok = P(150, 74, (K, r) => { K.at(-38, 0, -37, 0, () => B.coolingTower(K, r, { h: 96 })); K.at(42, 0, -42, 0, () => B.coolingTower(K, r, { h: 90, rad: 31 })); K.at(4, 0, -8, 0, () => B.smokestack(K, r, { h: 80, rad: 3.4 })); });
      else if (kind === 'towers') ok = P(110, 70, (K, r) => { for (let i = 0; i < 5; i++) K.at(-44 + i * 22, 0, -r() * 36, r() * 0.5, () => B.skyscraper(K, r, { w: 18 + r() * 8, d: 20, h: 80 + r() * 110 })); });
      else if (kind === 'colossus') ok = P(44, 30, (K, r) => K.at(0, -1, -14, 0, () => B.colossus(K, r), 0, 0, 1.5));
      else if (kind === 'dish') ok = P(74, 40, (K, r) => { for (const x of [-24, 6, 32]) K.at(x, 0, -14 - r() * 14, 0, () => B.dish(K, r, { rad: 12 + r() * 4 })); });
      else if (kind === 'ferris') ok = P(50, 20, (K, r) => K.at(0, 0, -10, 0.5, () => B.ferris(K, r, { rad: 25 })));
      else if (kind === 'cranes') ok = P(90, 50, (K, r) => { B.frame(K, r, { w: 42, d: 26, floors: 11, bay: 5, miss: 0.4 }); K.at(-30, 0, -14, 0, () => B.towerCrane(K, r, { h: 58 })); K.at(32, 0, -26, 0, () => B.towerCrane(K, r, { h: 46 })); });
      else if (kind === 'airliner') ok = P(46, 44, (K, r) => K.at(0, 0, -20, 0.9, () => B.airliner(K, r)));
      else if (kind === 'stacks') ok = P(80, 40, (K, r) => { for (let i = 0; i < 4; i++) K.at(-27 + i * 18, 0, -26, 0, () => B.smokestack(K, r, { h: 68 + r() * 26, rad: 3.4 })); B.factoryHall(K, r, { len: 74, d: 20, h: 15 }); });
      else if (kind === 'ship') ok = P(96, 24, (K, r) => K.at(0, -2, -12, 0.1, () => B.shipHull(K, r, { L: 92 }), 0.02, 0.1), { minY: this.g.sea != null ? this.g.sea - 2 : -1e9 });
      else ok = P(150, 24, (K, r) => { // hanging bridge that no longer arrives
        for (const x of [-62, 62]) K.at(x, -4, -12, Math.PI / 2, () => B.bridgeTower(K, r, { h: 92 })); for (const z of [-4.5, -19.5]) { for (let i = 0; i < 16; i++) { const f = (t) => [-62 + 124 * t, 90 - Math.sin(t * Math.PI) * 58, z]; K.beam(f(i / 16), f((i + 1) / 16), 0.7, { round: 5, col: COL.dark, surf: S.rust }); const p = f((i + 0.5) / 16); if (r() > 0.2) K.beam(p, [p[0], 27, p[2]], 0.16, { col: COL.dark, surf: S.rust }); } K.beam([-62, 90, z], [-118, 20, z], 0.7, { round: 5, col: COL.dark, surf: S.rust }); K.beam([62, 90, z], [118, 20, z], 0.7, { round: 5, col: COL.dark, surf: S.rust }); } K.at(-118, 26, -12, 0, () => B.deckSpan(K, r, 104, { w: 16, ragB: true })); K.at(18, 26, -12, 0, () => B.deckSpan(K, r, 100, { w: 16, ragA: true })); for (const x of [-104, -86, 86, 104]) K.at(x, 0, -12, 0, () => B.pier(K, r, 24, { w: 14, y0: -12 })); }, { force: q > 3 });
      if (ok) return; }
  }

  // a high-rise that came down across the road and jammed against its
  // neighbour: you ride underneath it
  fallenTower(s) { for (const side of [1, -1]) { if (this.blocked(s)) return; const m = this.sm(s), wd = this.t.wallDist; if (Math.abs(m.curv) > 1 / 160) return; const x = m.x + m.nx * (wd + 34) * side, z = m.z + m.nz * (wd + 34) * side; const ry = Math.atan2(-m.nx * side, -m.nz * side); if (this.g.query(x, z).d < wd + 20) continue; this.k.stretch(s); this.s0 = s; const a = 0.60, w = 17, T = 14; this.k.at(x, m.y - 2, z, ry, () => { this.k.at(0, 0, 0, 0, () => { const L = 92; this.k.at(0, 0, 0, 0, () => { this.k.box('curtain', w, L * 0.8, T, { col: [1, 0.96, 0.9], ao: 1 }); for (let y = 0; y < L * 0.8; y += 13.6) this.k.box('kit', w + 0.7, 0.8, T + 0.7, { y, col: COL.concD, ao: 1 }); B.frame(this.k, this.r, { w: w - 1, d: T - 1, y0: L * 0.8, floors: 4, bay: 5, miss: 0.5 }); }, Math.PI / 2 - a); }); B.rubble(this.k, this.r, 34, 22, 60, { big: 3 }); }); return; } }

  // ---- things over the road ---------------------------------------------------
  crossings() {
    const t = this.t; let last = -500;
    for (const D of t.plan) { this.r = mulberry(D.seed ^ 0x55); const want = { factory: ['gallery', 'pipes'], refinery: ['pipes', 'gallery'], power: ['pipes'], railyard: ['gallery'], viaduct: ['flyover'], blocks: ['walkway', 'flyover'], port: ['gallery'], slum: ['walkway'], overgrown: ['flyover', 'walkway'], cut: ['flyover'], open: this.r() < 0.35 ? ['gantry'] : [] , skyline: ['gantry'], forest: this.r() < 0.4 ? ['flyover'] : [], spires: ['flyover'] }[D.kind] || [];
      want.forEach((k, i) => { const s = D.a + (D.b - D.a) * (D.kind === 'skyline' ? 0.16 : (i + 0.35 + this.r() * 0.3) / want.length); if (this.blocked(s) || s - last < 110 || s < 170 || s > t.finishS - 60) return; if (this.blocked(s + 30) || this.blocked(s - 30)) return; last = s; this.cross(k, s); }); }
  }
  cross(kind, s) {
    const m = this.sm(s), K = this.k, r = this.r, wd = this.t.wallDist, ry = Math.atan2(m.nx, m.nz); K.stretch(s); this.s0 = s; // local z runs across the road
    const gy = (z, x = 0) => this.g.height(m.x + m.nx * z + m.tx * x, m.z + m.nz * z + m.tz * x) - m.y;
    K.at(m.x, m.y, m.z, ry, () => {
      if (kind === 'gallery') { const a = wd + 13, h0 = 9 + r() * 2, h1 = h0 + 5 + r() * 5; B.gallery(K, r, [0, h0, -a], [0, h1, a], {}); for (const z of [-wd - 2.4, wd + 2.4]) B.trestle(K, r, 0, z, h0 + (h1 - h0) * (z + a) / (2 * a), { y0: gy(z) - 2 }); K.box('corr', 8, h1 + 9, 8, { y: gy(a + 3) - 2, z: a + 4, col: [0.6, 0.48, 0.4] }); K.box('corr', 7, h0 + 6, 7, { y: gy(-a - 3) - 2, z: -a - 3.5, col: [0.55, 0.52, 0.48] }); }
      else if (kind === 'pipes') { const h = 7.8 + r() * 1.6, w = wd + 4; for (const z of [-wd - 1.6, wd + 1.6]) for (const x of [-1.6, 1.6]) K.beam([x, gy(z) - 2, z], [x, h, z], 0.36, { col: COL.rust, surf: S.rust }); for (const y of [h, h + 1.9]) for (const x of [-1.6, 1.6]) K.beam([x, y, -w], [x, y, w], 0.24, { col: COL.rust, surf: S.rust }); for (let z = -w; z < w; z += 2.6) for (const x of [-1.6, 1.6]) K.beam([x, h, z], [x, h + 1.9, z + 2.6 > w ? w : z + 2.6], 0.12, { col: COL.rust, surf: S.rust }); for (let i = 0; i < 5; i++) { const x = -1.1 + i * 0.55, q = 0.13 + r() * 0.17; K.pipe([[x, gy(-w - 5), -w - 5], [x, h + 0.2 + q, -w - 4], [x, h + 0.2 + q, w + 4], [x, gy(w + 5), w + 5]], q, 8, { col: [COL.rust, COL.cream, COL.steel, COL.teal, COL.red][i] }); } }
      else if (kind === 'walkway') { const h = 6.6; K.box('kit', 2.6, 0.35, wd * 2 + 9, { y: h, col: COL.conc }); for (const x of [-1.2, 1.2]) { K.box('kit', 0.06, 1.1, wd * 2 + 9, { x, y: h + 0.35, col: COL.rust, surf: S.rust }); } for (const z of [-wd - 2.5, wd + 2.5]) { K.box('kit', 1.3, h + 4, 1, { y: gy(z) - 3, z, col: COL.conc }); for (let i = 0; i < 9; i++) K.box('kit', 1.6, 0.18, 0.6, { x: 1.6 + i * 0.62, y: h - i * 0.7, z, col: COL.conc }); } if (this.over()) for (let i = 0; i < 5; i++) K.at(1.36, 0, 0, Math.PI / 2, () => K.ivy((r() - 0.5) * wd * 2, h - 0.9, 0, 3.5, 3.4, true)); }
      else if (kind === 'gantry') { const h = 6.9, w = wd + 0.8; for (const z of [-w, w]) for (const x of [-0.5, 0.5]) K.beam([x, gy(z) - 2, z], [x, h + 1.4, z], 0.24, { surf: S.rust }); for (const y of [h, h + 1.4]) for (const x of [-0.5, 0.5]) K.beam([x, y, -w], [x, y, w], 0.16, { surf: S.rust }); for (let z = -w; z < w - 0.5; z += 1.5) { K.beam([0.5, h, z], [0.5, h + 1.4, z + 1.5], 0.08); K.beam([-0.5, h + 1.4, z], [-0.5, h, z + 1.5], 0.08); } this.signs = this.signs || []; this.signs.push([s, h]); }
      else { // flyover at an angle, one end down
        const h = 10.5 + r() * 2.5, sk = (r() - 0.5) * 0.7, L = 30; K.at(0, h, 0, sk + Math.PI / 2, () => { for (let i = -3; i < 3; i++) { const x = i * L + (L / 2) * 0; const px = x + L / 2; void px; const far = i === -3 || i === 2; if (far && r() < 0.6) continue; K.at(x, 0, 0, 0, () => B.deckSpan(K, r, L, { w: 12, ragA: i === -2 || i === -3, ragB: i === 1 || i === 2 })); if (r() < 0.4 && !far) K.at(x + 8 + r() * 14, 0.42, (r() - 0.5) * 5, r() * 6, () => (r() < 0.4 ? B.bus : B.car)(K, r)); } for (const i of [-2, -1, 1, 2]) { const x = i * L * (Math.abs(i) === 1 ? 1 : 1); if (Math.abs(x * Math.cos(sk)) < wd + 3) continue; K.at(x, 0, 0, 0, () => B.pier(K, r, -1.7, { y0: -h - 14, w: 10 })); } if (this.over()) for (let v = 0; v < 14; v++) for (const q of [6.1]) K.at(0, 0, q, 0, () => K.ivy((r() - 0.5) * 70, -2.4, 0, 3 + r() * 4, 4 + r() * 3, true)); }); }
    });
  }

  // ---- the fence line: what physically holds the rider in ---------------------
  barriers() {
    const t = this.t, K = this.k, wd = t.wallDist; this.fence = [new Uint8Array(t.N), new Uint8Array(t.N)]; this.hard = [new Uint8Array(t.N), new Uint8Array(t.N)];
    for (const D of t.plan) for (const [si, side] of [[0, 1], [1, -1]]) { const r = (this.r = mulberry(D.seed ^ (77 + si))); let s = D.a; const opts = { skyline: ['jersey', 'cars', 'fence', 'rubble'], blocks: ['jersey', 'cars', 'rubble', 'fence'], factory: ['fence', 'wall', 'jersey', 'fence'], refinery: ['fence', 'fence', 'jersey'], power: ['fence', 'wall', 'fence'], port: ['jersey', 'fence', 'tyres'], railyard: ['fence', 'wall', 'sleepers'], viaduct: ['jersey', 'cars', 'jersey', 'rubble'], slum: ['tyres', 'cars', 'sheet', 'sheet'], village: ['sleepers', 'sheet', 'none', 'wall'], overgrown: ['rubble', 'none', 'cars', 'wall'], burnt: ['cars', 'none', 'rubble'], forest: ['none', 'boulders', 'sleepers', 'none'], cut: ['boulders', 'none'], drowned: ['sleepers', 'boulders', 'none'], open: ['none', 'sleepers', 'boulders', 'fence', 'none'], dunes: ['none', 'tyres', 'none'], spires: ['boulders', 'none'], ...WONDER_FENCE }[D.kind] || ['none'];
      while (s < D.b) { const len = 35 + r() * 75, e = Math.min(D.b, s + len), k = opts[Math.floor(r() * opts.length)]; this.barrier(this.lost(k, s, e, side) ? 'gone' : k, s, e, side, si, r); s = e; } }
    void K; void wd;
  }
  // above a cliff every other length of low wall has gone down it (fall.js opens
  // the way there). What is left says so from a long way off.
  lost(k, a, b, side) {
    const t = this.t, m = Math.floor((a + b) / 2 / t.ds); if (!LOW[k] || b - a < 40) return false;
    if (this.g.seaSide !== side && !(t.def.dropSide === side && this.g.rec.drop[m] > 0.5)) return false;
    this.nLost = (this.nLost || 0) + 1; return t.def.snow ? this.nLost % 3 !== 1 : this.nLost % 2 === 0;
  }
  gone(a, b, side, r) {
    const t = this.t, K = this.k, snow = !!t.def.snow, wall = snow ? COL.concD : tint3(CHALK, 0.66); let post = a + 5;
    for (let s = a + 1; s < b; s += 1.6 + r() * 3.4) {
      if (this.blocked(s)) continue; const [x, z, m] = this.pt(s, side, 0.15 + r() * 0.9), ry = Math.atan2(-m.nx * side, -m.nz * side), end = Math.min(s - a, b - s) < 7, low = (px, pz) => Math.min(m.y - 0.34, ...[-0.7, 0, 0.7].map((q) => this.g.height(px + m.nx * q, pz + m.nz * q))) - 0.06, y = low(x, z); K.stretch(s);
      if (y > m.y - 1) K.at(x, y, z, ry + (r() - 0.5) * (end ? 0.5 : 2.4), () => { if (end || r() < 0.3) K.box('kit', 0.7 + r() * 1.3, (end ? 0.3 : 0.12) + r() * 0.26, 0.5, { rz: (r() - 0.5) * 0.35, col: wall, ao: 0.6 }); else for (let i = 0; i < 3; i++) K.box('kit', 0.16 + r() * 0.34, 0.1 + r() * 0.16, 0.16 + r() * 0.3, { x: (r() - 0.5) * 1.8, z: (r() - 0.5) * 0.9, ry: r() * 3, col: wall }); });
      if (s < post) continue; post = s + 10 + r() * 4; // a rusty marker, whoever still cared: bands of old red and white
      const [px, pz] = this.pt(s, side, 0.2), py = low(px, pz); if (py > m.y - 1) K.at(px, py, pz, m.angle + Math.PI - side * 0.35, () => { K.box('kit', 0.14, 1.75, 0.14, { col: COL.rust, surf: S.rust }); for (let i = 0; i < 4; i++) K.box('kit', 0.46, 0.2, 0.06, { y: 0.86 + i * 0.2, z: 0.1, col: i % 2 ? [0.8, 0.77, 0.7] : [0.7, 0.07, 0.03], surf: S.paint }); }, (r() - 0.5) * 0.3, (r() - 0.6) * 0.45);
    }
  }
  barrier(k, a, b, side, si, r) {
    const t = this.t, K = this.k; if (k === 'none') return; if (k === 'gone') { this.gone(a, b, side, r); return; } this.hard[si].fill(LOW[k] ? 2 : 1, Math.max(0, Math.floor(a / t.ds) - 1), Math.ceil(b / t.ds) + 2);
    if (k === 'fence') { for (let i = Math.ceil(a / t.ds); i < b / t.ds && i < t.N; i++) if (!this.blocked(i * t.ds)) this.fence[si][i] = 1; return; }
    const step = { jersey: 4, cars: 6.4, rubble: 4.5, wall: 5, tyres: 2.3, sheet: 3.1, sleepers: 3.6, boulders: 3.4, parapet: 3.05, bollards: 7 }[k];
    for (let s = a + step / 2; s < b; s += step * (0.95 + r() * 0.15)) { if (this.blocked(s) || r() < 0.07) continue; const [x, z, m] = this.pt(s, side, k === 'cars' ? 1.1 : k === 'rubble' ? 1.2 : 0.35); const q = this.g.query(x, z); if (q.d < t.wallDist - 0.4) continue; const y = m.y - 0.28, ry = Math.atan2(-m.nx * side, -m.nz * side); K.stretch(s);
      K.at(x, y, z, ry, () => { if (k === 'parapet') { const h = 0.52 + r() * 0.1; if (r() < 0.05) { B.rubble(K, r, 2.6, 1.2, 6, { col: tint3(CHALK, 0.8), big: 0.6 }); return; } K.box('kit', 3.0, h, 0.55, { z: -0.1, col: tint3(CHALK, 0.62 + r() * 0.2), ao: 0.6 }); K.box('kit', 3.1, 0.16, 0.72, { y: h, z: -0.1, rz: (r() - 0.5) * 0.02, col: tint3(CHALK, 0.8) }); }
        else if (k === 'bollards') { K.box('kit', 0.6, 1.35, 0.6, { taper: 0.8, col: COL.concD }); if (r() < 0.75) K.box('kit', 0.34, 0.26, 0.34, { y: 1.35, col: AMBER, surf: [0.5, 0, 0, 6] }); K.box('kit', 0.6, 0.1, 0.6, { y: 1.61, col: COL.rust, surf: S.rust }); if (r() > 0.15) K.cable([0, 1.05, 0], [7, 1.05, 0], 0.45, 0.05, 7); }
        else if (k === 'jersey') B.jersey(K, r, { ry: (r() - 0.5) * 0.12, rx: r() < 0.06 ? 1.2 : (r() - 0.5) * 0.05 }); else if (k === 'cars') K.at(0, 0, 0, Math.PI / 2 + (r() - 0.5) * 0.5 + (r() < 0.5 ? Math.PI : 0), () => (r() < 0.1 ? null : B.car(K, r)), 0, r() < 0.12 ? Math.PI * 0.97 : 0); else if (k === 'rubble') B.rubble(K, r, 5, 2.4, 9, { big: 1.1 }); else if (k === 'wall') { const h = 2.5 * (r() < 0.2 ? 0.3 + r() * 0.5 : 1); K.box('brick', 5.1, h, 0.35, { col: [0.95, 0.92, 0.86], uo: r() * 3 }); K.box('kit', 0.5, h + 0.25, 0.5, { x: 2.5, col: COL.concD }); if (h > 2) K.box('kit', 5.2, 0.14, 0.5, { y: h, col: COL.conc }); } else if (k === 'tyres') { const n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) K.lathe('kit', [[0.2, 0], [0.42, 0.03], [0.46, 0.13], [0.42, 0.23], [0.2, 0.25]], 11, { x: (r() - 0.5) * 0.3 - 0.5, y: i * 0.25, z: (r() - 0.5) * 0.2, col: COL.rubber, surf: S.rubber }); for (let i = 0; i < n - 1; i++) K.lathe('kit', [[0.2, 0], [0.42, 0.03], [0.46, 0.13], [0.42, 0.23], [0.2, 0.25]], 11, { x: 0.6 + (r() - 0.5) * 0.2, y: i * 0.25, col: COL.rubber, surf: S.rubber }); } else if (k === 'sheet') { K.box('corr', 3.1, 2 + r() * 0.7, 0.08, { rx: (r() - 0.5) * 0.2, rz: (r() - 0.5) * 0.08, col: [[1.1, 0.6, 0.45], [0.7, 0.85, 0.95], [1, 0.95, 0.85]][Math.floor(r() * 3)] }); K.beam([1.5, -0.4, -0.1], [1.5, 2.6, -0.1], 0.1, { col: COL.woodD, surf: S.wood }); } else if (k === 'sleepers') { K.beam([-1.8, -0.4, 0], [-1.8 + (r() - 0.5) * 0.3, 1.15, 0], 0.16, { col: COL.woodD, surf: S.wood }); if (r() > 0.2) K.beam([-1.8, 0.9, 0.05], [1.8, 0.85 + (r() < 0.2 ? -0.7 : 0), 0.05], 0.13, { t2: 0.05, col: COL.wood, surf: S.wood }); if (r() > 0.35) K.beam([-1.8, 0.45, 0.05], [1.8, 0.45, 0.05], 0.13, { t2: 0.05, col: COL.wood, surf: S.wood }); } else K.rock(0.45 + r() * 0.75, r, { y: 0.1, col: this.rockCol(), surf: S.rock, detail: 1, flat: 0.85 }); }); }
  }

  poles(D) { const side = this.r() < 0.5 ? 1 : -1; let p = null; for (let s = D.a + 8; s < D.b; s += 34) { const [x, z] = this.pt(s, side, 1.6); if (this.blocked(s) || this.g.query(x, z).d < this.t.wallDist + 1) { p = null; continue; } const y = this.g.height(x, z), m = this.sm(s), l = (this.r() - 0.5) * 0.2; this.k.stretch(s); this.k.at(x, y, z, m.angle, () => B.utilityPole(this.k, this.r), l * 0.5, l); const T = [x, y + 8.6, z]; if (p) for (const o of [-1, 0, 1]) if (this.r() > 0.18) this.k.cable([p[0] + m.nx * o * 1.1, p[1], p[2] + m.nz * o * 1.1], [T[0] + m.nx * o * 1.1, T[1], T[2] + m.nz * o * 1.1], 0.9 + this.r() * 0.7, 0.022, 7); p = this.r() < 0.1 ? null : T; } }
  lamps(D) { for (let s = D.a + 14; s < D.b; s += 32) for (const side of [1, -1]) if (this.r() > 0.25) { const [x, z, m] = this.pt(s + side * 6, side, 1); if (this.blocked(s)) continue; const y = this.g.height(x, z); this.k.stretch(s); this.k.at(x, y, z, Math.atan2(-m.nx * side, -m.nz * side), () => B.lampPost(this.k, this.r)); } }

  // wrecks, drums, slabs and litter; heavier the more built-up it is
  clutter(D, k) { const len = D.b - D.a, r = this.r, K = this.k; this.scatter(D, len * 0.05 * k, 1.5, 8, (x, y, z, s) => { K.stretch(s); K.at(x, y, z, r() * 6.28, () => { const q = r(); if (q < 0.5) B.car(K, r); else if (q < 0.58) B.bus(K, r); else if (q < 0.65) B.truck(K, r); else B.rubble(K, r, 4 + r() * 4, 3 + r() * 3, 12, { big: 1.4 }); }, 0, r() < 0.12 ? 1.5 : 0); }, { pad: 2.6 }); this.scatter(D, len * 0.16 * k, 0.6, 14, (x, y, z, s) => { K.stretch(s); K.at(x, y, z, r() * 6.28, () => { const q = r(); if (q < 0.25) { for (let i = 0; i < 1 + r() * 3; i++) K.cyl('kit', 0.29, 0.29, 0.88, 10, { x: r() * 1.3, z: r(), rz: r() < 0.3 ? 1.57 : 0, col: [COL.rust, COL.blue, COL.yellow, COL.green][Math.floor(r() * 4)], surf: S.rust }); } else if (q < 0.4) K.box('kit', 1.2, 0.14, 1, { y: 0.05, col: COL.wood, surf: S.wood }); else if (q < 0.55) K.box('corr', 1.6 + r(), 0.05, 1 + r(), { y: 0.1, rx: r() * 0.3, col: [0.8, 0.6, 0.5] }); else if (q < 0.7) K.lathe('kit', [[0.2, 0], [0.44, 0.1], [0.2, 0.22]], 11, { col: COL.rubber, surf: S.rubber }); else B.rubble(K, r, 2.4, 2, 5, { big: 0.8 }); }); }); }

  // smoulder points: the Game parks smoke plumes and glow on these
  fires(D, n, up = 0) { this.fire = this.fire || []; this.scatter(D, n, 3, 24, (x, y, z, s) => { this.fire.push({ x, y: y + up, z, s }); this.k.stretch(s); if (!up) { B.rubble(this.k, this.r, 3, 3, 9, { col: COL.black, big: 0.9 }); this.k.box('kit', 0.9, 0.06, 0.9, { x, y: y + 0.12, z, col: hex(0xff5a14), surf: [0.9, 0, 0, 7] }); } }); }

  // small stuff on the shoulders themselves; low enough to ride through
  roadside() { const t = this.t, K = this.k, r = (this.r = mulberry(seedOf(t.def.id, 91))), hw = t.halfWidth, n = Math.round(t.length * 0.5 * this.density); for (let i = 0; i < n; i++) { const s = r() * t.length; if (this.blocked(s)) continue; const m = this.sm(s), side = r() < 0.5 ? 1 : -1, d = hw + 0.4 + Math.pow(r(), 0.7) * (t.wallDist - hw - 0.8), x = m.x + m.nx * d * side, z = m.z + m.nz * d * side, y = m.y - 0.2, q = r(); K.stretch(s); if (q < 0.55) K.rock(0.05 + r() * 0.15, r, { x, y: y + 0.02, z, col: this.rockCol() }); else if (q < 0.72) K.box('kit', 0.25 + r() * 0.5, 0.05, 0.2 + r() * 0.3, { x, y, z, ry: r() * 6, rx: r() * 0.2, col: [COL.conc, COL.wood, COL.rust, COL.brick][Math.floor(r() * 4)] }); else if (q < 0.76) K.lathe('kit', [[0.18, 0], [0.33, 0.08], [0.18, 0.18]], 10, { x, y, z, col: COL.rubber, surf: S.rubber }); else if (q < 0.79) K.beam([x, y + 0.03, z], [x + r() - 0.5, y + 0.05, z + r() * 2], 0.06, { col: COL.rust, surf: S.rust }); }
    // fallen cables and signs hang from gantries
    for (const [s, h] of this.signs || []) this.gantrySign(s, h); this.billboards(); }

  gantrySign(s, h) { const m = this.sm(s), txt = [['EXIT 13', 'NO THROUGH ROAD'], ['CITY CENTRE', 'CLOSED'], ['HOSPITAL', 'ALL LANES'], ['AIRPORT', 'NO SERVICE'], ['EVACUATION', 'ROUTE 7']][Math.floor(this.r() * 5)]; const tex = signTexture(512, 192, (g) => { g.fillStyle = '#24483a'; g.fillRect(0, 0, 512, 192); g.strokeStyle = '#cfd2c4'; g.lineWidth = 6; g.strokeRect(10, 10, 492, 172); g.fillStyle = '#d8dacb'; g.textAlign = 'center'; g.font = 'bold 62px Arial'; g.fillText(txt[0], 256, 82, 460); g.font = 'bold 44px Arial'; g.fillText(txt[1], 256, 146, 460); g.fillStyle = 'rgba(140,30,20,.85)'; g.font = 'bold 70px Arial Black'; g.save(); g.translate(256, 100); g.rotate(-0.14); g.fillText(['DEAD', 'TURN BACK', 'LIES', 'GONE'][Math.floor(this.r() * 4)], 0, 20, 480); g.restore(); }, this.r); const me = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.1, 0.1), lam({ map: tex, metalness: 0.2, roughness: 0.6 }, { rust: 0.45, amt: 0.9 })); me.position.set(m.x - m.nx * 2.4, m.y + h + 0.5, m.z - m.nz * 2.4); me.rotation.set(0, m.angle + Math.PI, 0.05); me.castShadow = true; this.scene.add(me); }

  billboards() { if (this.t.def.snow) return; const t = this.t, ADS = [['EAT AT BRINEWORKS', 'fish and salt, every day', '#b59a5a'], ['NEO-CITY', 'the lights are on all night', '#5a7f8c'], ['FREIGHT GUILD', 'food and goods to every town', '#8c4a38'], ['RUST IN PEACE', 'funerals & used parts', '#8a7d68'], ['FUEL UP. PRAY. RIDE.', 'last fuel pumps on this road', '#a8652f'], ['ROOM & BOARD', 'bullet holes mended for free', '#7d8a5a'], ['OBEY THE GUILD', 'no riding after dark', '#7a2a22'], ['CLEAN WATER', 'ask for the price', '#4f7f8a']]; let k = Math.floor(this.r() * 8), side = 1; for (let s = 320; s < t.length - 300; s += 620 + this.r() * 260) { side = -side; const ad = ADS[k++ % 8]; for (let q = 0; q < 5; q++) { const s1 = s + q * 24, [x, z, m] = this.pt(s1, side, 2.6 + q); if (this.blocked(s1) || !this.clear(x, z, m.angle, 9, 3, 1.2)) continue; const y = this.g.height(x, z), tex = signTexture(1024, 420, (g) => { g.fillStyle = ad[2]; g.fillRect(0, 0, 1024, 420); g.fillStyle = 'rgba(235,222,190,.16)'; for (let i = 0; i < 5; i++) g.fillRect(0, 40 + i * 84, 1024, 34); g.fillStyle = '#e9dfc4'; g.textAlign = 'center'; g.font = 'bold 118px Arial Black, Arial'; g.fillText(ad[0], 512, 215, 930); g.font = 'italic 54px Georgia'; g.fillText(ad[1], 512, 318, 880); }, this.r); this.k.stretch(s1); const ry = m.angle + Math.PI + (side > 0 ? -0.3 : 0.3); this.k.at(x, y, z, ry, () => { for (const px of [-3.4, 0, 3.4]) { this.k.beam([px, -1, -0.3], [px, 8.4, -0.3], 0.24, { surf: S.rust }); this.k.beam([px, 0, -2.6], [px, 5.6, -0.3], 0.14, { surf: S.rust }); } this.k.box('kit', 9.6, 0.1, 0.9, { y: 4.1, z: 0.3, col: COL.steel, surf: S.rust }); this.k.box('kit', 9.7, 4.1, 0.1, { y: 4.4, z: -0.12, col: COL.steel, surf: S.rust }); }); const me = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 3.9), lam({ map: tex, roughness: 0.8, alphaTest: 0.5 }, { rust: 0.2, amt: 0.9, dust: 0 })); me.position.set(x + Math.sin(ry) * 0.02, y + 6.4, z + Math.cos(ry) * 0.02); me.rotation.y = ry; me.receiveShadow = true; this.scene.add(me); break; } } }

  // ---- ground cover ------------------------------------------------------------
  greenery() {
    const t = this.t, F = this.look.flora, r = (this.r = mulberry(seedOf(t.def.id, 17))), hw = t.halfWidth, out = new Float32Array(7), n = Math.round(t.length * 9 * F.grass * this.density);
    for (let i = 0; i < n; i++) { const s = r() * t.length, side = r() < 0.5 ? 1 : -1, near = r() < 0.62, d = near ? hw + 0.5 + Math.pow(r(), 0.8) * (t.wallDist - hw + 2) : t.wallDist + r() * r() * 34; if (this.blocked(s)) continue; const m = this.sm(s), x = m.x + m.nx * d * side, z = m.z + m.nz * d * side; const cl = fbm(x / 6.5 + 40, z / 6.5, 2); if (cl < 0.44 + (near && d < hw + 1.4 ? 0.1 : 0)) continue; const q = this.g.query(x, z); if (q.d < hw + 0.4) continue; const h = d < t.wallDist ? m.y - 0.26 : this.g.heightQ(x, z, q); this.g._h = h; this.g.paint(q, x, z, out); if (this.g.snowAt(x, z, h) > 0.45 || r() > out[0] * 1.5 + 0.10 || (this.g.sea != null && h < this.g.sea + 0.8)) continue; const ash = this.g.rec.ash[q.i]; const k = r(), type = k < 0.4 ? 'grassA' : k < 0.62 ? 'grassB' : k < 0.95 || side === this.g.seaSide ? 'grassC' : 'bushD'; if (side === this.g.seaSide && type !== 'grassC' && r() < 0.75) continue; if (d < hw + 2.2 && type !== 'grassC' && r() < 0.6) continue; this.f.add(type, s, x, h - 0.03, z, { ry: r() * 6.28, sc: 0.65 + r() * 0.75, sy: 0.8 + r() * 0.5, tint: (0.72 + r() * 0.5) * (1 - ash * 0.62), hue: (r() - 0.45) * 0.5 }); }
  }

  water() {
    const c = this.look.water, t = this.t, mats = []; const hor = this.g.seaSide ? new THREE.Color(0x3d7480) : null, mk = (g, x, y, z, ry = 0) => { const m = waterMaterial(new THREE.Color(c).multiplyScalar(0.5), { horizon: hor }); mats.push(m); const w = new THREE.Mesh(g, m); w.position.set(x, y, z); w.rotation.y = ry; w.receiveShadow = true; w.layers.enable(1); this.scene.add(w); t.disposables.push(g, m); };
    if (this.g.sea != null) { const g = new THREE.CircleGeometry(t.center.r + t.def.fogDist * 2, 48); g.rotateX(-Math.PI / 2); mk(g, t.center.x, this.g.sea, t.center.z); if (hor) this.horizon(hor); }
    for (const rv of this.g.rivers) { if (!rv.water) continue; let reach = 440; for (let i = 0; i < t.N; i += 3) { if (i > rv.i0 - 12 && i < rv.i1 + 12) continue; const s = t.samples[i], dx = s.x - rv.x, dz = s.z - rv.z, u = Math.abs(dx * rv.tx + dz * rv.tz), v = Math.abs(dx * rv.nx + dz * rv.nz); if (u < rv.half * 1.5 + 30 && s.y < rv.waterY + 3) reach = Math.min(reach, Math.max(40, v - 30)); } const g = new THREE.PlaneGeometry(reach * 2, rv.half * 2 + 70, 1, 1); g.rotateX(-Math.PI / 2); mk(g, rv.x, rv.waterY, rv.z, Math.atan2(rv.tx, rv.tz)); }
    for (const l of this.g.lakes) { const i0 = Math.max(0, Math.floor((l.from - 0.02) * t.N)), i1 = Math.min(t.N - 1, Math.floor((l.to + 0.02) * t.N)); const P = [], I = []; let k = 0; for (let i = i0; i <= i1; i += 4) { const s = t.samples[i]; P.push(s.x + s.nx * 210, l.y, s.z + s.nz * 210, s.x - s.nx * 210, l.y, s.z - s.nz * 210); if (k) I.push(k - 2, k - 1, k, k - 1, k + 1, k); k += 2; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); mk(g, 0, 0, 0); t.disposables.push(); }
    void shared;
  }
}

const tint3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
Object.assign(Dresser.prototype, WONDERS);

export function signTexture(w, h, draw, r = Math.random) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); draw(g, w, h);
  g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${40 + r() * 50},${26 + r() * 24},14,${0.05 + r() * 0.16})`; const x = r() * w; g.fillRect(x, r() * h * 0.5, 1 + r() * 7, h * (0.2 + r() * 0.8)); } for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${70 + r() * 40},40,20,${0.1 + r() * 0.35})`; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * r() * 46, 2 + r() * r() * 26, r() * 3, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(r() * w, r() * h, 2 + r() * 5, 0, 7); g.fill(); } if (r() < 0.6) { const x = r() < 0.5 ? 0 : w, dir = x ? -1 : 1, a = w * (0.08 + r() * 0.22); g.beginPath(); g.moveTo(x, h); g.lineTo(x + dir * a, h); g.lineTo(x + dir * a * 0.6, h * 0.8); g.lineTo(x + dir * a * 0.45, h * 0.72); g.lineTo(x, h * (0.3 + r() * 0.3)); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
