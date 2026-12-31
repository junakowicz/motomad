import * as THREE from 'three';
import { S, COL, hex } from './kit.js';
import * as B from './structures.js';
import * as W from './relics.js';
import { lam, shared } from './materials.js';
import { fbm } from './terrain.js';
import { DITCH_ZONES } from './worlds/ditchZones.js';
import { SPORE_ZONES } from './worlds/sporeZones.js';
import { LAUNCH_ZONES } from './worlds/launchZones.js';
import { DRIP_ZONES } from './worlds/dripZones.js';
import { SPINE_ZONES } from './worlds/spineZones.js';
import { PULSE_ZONES } from './worlds/pulseZones.js';
import { SKIN_ZONES } from './worlds/skinZones.js';
import { DRAFT_ZONES } from './worlds/draftZones.js';
import { PIPE_ZONES } from './worlds/pipeZones.js';

// ---------------------------------------------------------------------------
// Dressing for the two authored roads, mixed into Dresser (districts.js).
// Unlike the generated districts these are laid out by hand: one memorable
// thing per stretch, placed where the road looks at it.
//   ocean cliffs  terrace > shelf > hotels > wrecks > downs > shelf > harbour
//   pilgrim road  pilgrims > shrinewood > nave > stairs > cabletree > hand >
//                 snow > halo
// ---------------------------------------------------------------------------
const { CYAN, AMBER, CHALK } = W, Q = Math.PI / 2, tint = (c, k) => c.map((v) => v * k);
const CREED = ['IT IS THINKING', 'ASK AND IT WILL ANSWER', 'DO NOT DOUBT THE MACHINE', 'IT KNOWS MORE THAN WE DO', 'KNEEL BEFORE THE MACHINE', 'IT REMEMBERS YOU', 'THE ANSWER WILL COME', 'NOTHING IS FORGOTTEN HERE'];

export const WONDER_KINDS = ['terrace', 'shelf', 'hotels', 'wrecks', 'downs', 'harbour', 'pilgrims', 'nave', 'stairs', 'cabletree', 'hand', 'snow', 'halo'];
export const WONDER_WHOLE = new Set(['terrace', 'hotels', 'harbour', 'pilgrims', 'nave', 'cabletree', 'hand', 'halo']); // never cut in two
export const WONDER_FENCE = {
  terrace: ['parapet', 'parapet', 'sleepers', 'wall'], shelf: ['parapet'], hotels: ['parapet', 'jersey', 'cars', 'rubble'], wrecks: ['parapet', 'sleepers', 'none', 'tyres'], downs: ['none', 'sleepers', 'parapet', 'none'], harbour: ['parapet', 'tyres', 'sleepers', 'wall'],
  pilgrims: ['bollards'], shrinewood: ['none', 'bollards', 'boulders'], nave: ['none'], stairs: ['bollards', 'boulders', 'bollards'], cabletree: ['bollards', 'none'], hand: ['boulders', 'bollards'], snow: ['bollards', 'boulders', 'none'], halo: ['bollards'],
};

export const WONDERS = {
  // ---- placing ---------------------------------------------------------------
  // the free stretch nearest to where the design wants it
  spot(D, f, len = 20, curv = 1 / 60) { const s0 = D.a + (D.b - D.a) * f; for (let k = 0; k < 40; k++) { const s = s0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 12; if (s - len < D.a || s + len > D.b) continue; if (![-1, -0.5, 0, 0.5, 1].some((q) => this.blocked(s + q * len)) && Math.abs(this.sm(s).curv) < curv) return s; } return null; },
  // frame over the road: x points back at the rider, z to the left
  over_(s, fn) { if (s == null) return; const m = this.sm(s); this.k.stretch(s); this.s0 = s; this.k.at(m.x, m.y, m.z, Math.atan2(m.nx, m.nz), () => fn(this.k, this.r, (z, x = 0) => this.g.height(m.x + m.nx * z - m.tx * x, m.z + m.nz * z - m.tz * x) - m.y)); },
  // out in the water, facing the road; far enough from every bend of it
  sea_(s, dd, fn, { y = 0, turn = 0, room = 26, foam = 0 } = {}) { const sg = this.g.seaSide, [x, z, m] = this.pt(s, sg, dd), q = this.g.query(x, z); if (q.d < this.t.wallDist + room || q.side !== sg || this.g.heightQ(x, z, q) > this.g.sea + 3) return false; for (const o of this.solid0) if (Math.hypot(x - o[0], z - o[1]) < o[2] + room * 0.5) return false; this.solid0.push([x, z, room * 0.6]); this.k.stretch(s); this.s0 = s; this.k.at(x, this.g.sea + y, z, Math.atan2(-m.nx * sg, -m.nz * sg) + turn, () => fn(this.k, this.r)); if (foam) (this.rings ||= []).push([x, z, foam]); return true; },
  lip(s) { const m = this.sm(s); for (let dd = 1; dd < 80; dd += 1.5) { const [x, z] = this.pt(s, this.g.seaSide, dd); if (this.g.height(x, z) < m.y - 5) return dd; } return 80; },
  board(s, side, dd, w, h, y, draw, { em = 0.9, turn = 0, tilt = 0, post = true } = {}) { if (s == null || this.blocked(s)) return; const [x, z, m] = this.pt(s, side, dd), gy = this.g.height(x, z), ry = m.angle + Math.PI + side * -0.32 + turn, tex = signTex(1024, Math.round(1024 * h / w), draw, this.r); this.k.stretch(s); this.k.at(x, gy, z, ry, () => { if (post) for (const p of [-w * 0.4, w * 0.4]) this.k.beam([p, -2, -0.3], [p, y + h, -0.3], 0.3, { surf: S.rust }); this.k.box('kit', w + 0.5, h + 0.5, 0.35, { y: y - 0.25, z: -0.2, rz: tilt, col: COL.dark, surf: S.rust }); });
    const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lam({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: em, roughness: 0.6 }, { rust: 0.15, amt: 0.7, dust: 0 })); me.position.set(x, gy + y + h / 2, z).add(new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)).multiplyScalar(0.02)); me.rotation.set(0, ry, tilt, 'YXZ'); this.scene.add(me); this.t.disposables.push(tex, me.geometry, me.material); },
  creed(s, side, dd = 3, big = 1) { const txt = CREED[(this.cr = (this.cr ?? Math.floor(this.r() * 8)) + 1) % CREED.length], amber = this.r() < 0.4; this.board(s, side, dd, 9 * big, 4.2 * big, 3.2, (g, w, h) => screen(g, w, h, txt, amber ? '#ffb04a' : '#5fe0ff', this.r), { em: 1.5, tilt: (this.r() - 0.5) * 0.06 }); },

  // a great head beside the road, looking back at whoever is coming up it
  face_(s, side, dd, up, o, rx = 0, rz = 0) { if (this.blocked(s)) return; const [x, z, m] = this.pt(s, side, dd), y = this.g.height(x, z); this.k.stretch(s); this.s0 = s; this.solid.push([x, z, o.h * 0.5]); this.solid0.push([x, z, o.h * 0.6]); this.k.at(x, y + up, z, m.angle + Math.PI - side * 0.45, () => { W.machineFace(this.k, this.r, o); }, rx, rz); this.k.at(x, y, z, 0, () => B.rubble(this.k, this.r, o.h * 0.9, o.h * 0.8, 46, { big: 3 })); },

  // ---- the ocean road -----------------------------------------------------------
  stacks(D, n, lo = 48, hi = 210) { for (let i = 0; i < n; i++) { const s = D.a + (D.b - D.a) * (i + this.r()) / n, h = 16 + this.r() * 34, w = 5 + this.r() * 6; this.sea_(s, lo + this.r() * (hi - lo), (K, r) => W.stack(K, r, h, w), { foam: w * 1.9 }); } },
  boulders_(D, k = 0.09) { this.scatter(D, (D.b - D.a) * k, 1.0, 8, (x, y, z, s) => { this.k.stretch(s); this.k.rock(0.4 + this.r() * this.r() * 2.4, this.r, { x, y, z, col: this.rockCol(), surf: S.rock, detail: 1 }); }, { sides: [-this.g.seaSide] }); },
  // half a tunnel: roof on the rock side, columns on the drop
  gallery_(s0, len) {
    const sg = this.g.seaSide, wd = this.t.wallDist, H = 7.4; for (let s = s0 - len / 2; s <= s0 + len / 2; s += 6) this.over_(s, (K, r, gy) => {
      const e = sg * (wd + 0.7), i = -sg * (wd + 2.2), end = s + 6 > s0 + len / 2; K.box('kit', 1.0, H + 6, 1.1, { z: e, y: -6, col: COL.concL }); K.hull([[e - sg * 0.5, H - 0.1], [e - sg * 2.6, H - 0.1], [e - sg * 0.5, H - 2.4]], 0.4, 0.4, { col: COL.conc, surf: S.conc }); K.box('kit', 1.0, H + 3, 1.0, { z: i, y: -3, col: COL.conc });
      if (!end) { K.box('kit', 6.3, 0.9, 1.4, { x: -3, y: H, z: e, col: COL.concL }); if (r() > 0.1) { const w = Math.abs(e - i) + 1.6; K.box('kit', 6.02, 0.5, w, { x: -3, y: H + 0.9, z: (e + i) / 2, rx: -sg * 0.05, col: tint(COL.conc, 0.85 + r() * 0.25) }); if (r() < 0.7) B.rubble(K, r, 1, 1, 0); for (let q = 0; q < 4; q++) K.rock(0.5 + r() * 1.3, r, { x: -r() * 6, y: H + 1.6, z: i + sg * r() * 7, col: this.rockCol(), surf: S.rock, detail: 1 }); } else for (let q = 0; q < 5; q++) K.beam([-1 - q, H + 1.1, i], [-1 - q, H + 0.6 - r() * 1.4, i + sg * (3 + r() * 6)], 0.06, W.RUST);
        K.box('kit', 6.1, 6 + H, 0.7, { x: -3, y: -3, z: i - sg * 0.6, col: tint(COL.concL, 0.9) }); } K.box('kit', 0.9, 0.7, Math.abs(e - i), { y: H + 0.2, z: (e + i) / 2, col: COL.conc }); void gy;
    });
  },
  shelf(D) {
    const sg = this.g.seaSide, wd = this.t.wallDist, len = D.b - D.a; this.boulders_(D, 0.14);
    // the sea cut a door in the headland and the road goes through it
    const a = this.spot(D, D.part ? 0.72 : 0.3, 16, 1 / 150); this.over_(a, (K, r) => { const e = sg * (wd + 7.5), i = -sg * (wd + 9); W.crag(K, r, [[0, -62, e + sg * 7], [1, -20, e + sg * 2], [0, 7, e + sg * 0.6], [-1, 17.5, e * 0.36], [0, 18.5, i * 0.4], [1, 15, i], [0, 6, i - sg * 9]], [11, 7.6, 5.8, 5.6, 6.4, 8, 11], { n: 34, seg: 20, rough: 0.26, cap: W.TURF }); });
    const g = this.spot(D, D.part ? 0.3 : 0.75, 48, 1 / 150); if (g != null && len > 400) this.gallery_(g, 84);
    this.stacks(D, Math.round(len / 85)); for (const f of [0.18, 0.55, 0.85]) { const w = 20 + this.r() * 18, h = 17 + this.r() * 14; this.sea_(D.a + len * f, 78 + this.r() * 60, (K, r) => W.seaArch(K, r, w, h), { room: 34, turn: (this.r() - 0.5) * 1.6, foam: 17 }); }
    if (!D.part) this.sea_(D.a + len * 0.35, 390, (K, r) => W.rig(K, r), { room: 120, foam: 0 });
    for (let s = D.a + 30; s < D.b; s += 34) if (!this.blocked(s) && (g == null || Math.abs(s - g) > 52) && this.r() < 0.6) this.put(s, -sg, 0.4, 2, 1, (K, r) => B.lampPost(K, r, { h: 7.5 }), { force: true });
    for (const s of [0.42, 0.62]) { const p = this.spot(D, s, 12); if (p != null) this.put(p, -sg, 0.6, 9, 3, (K, r) => B.truck(K, r), { force: true, turn: Q }); }
  },
  terrace(D) {
    const sg = this.g.seaSide; for (const side of [1, -1]) this.row(D, side, 2.6, () => [11, 9, (K, r) => B.house(K, r, {})], { jit: 3, gapP: 0.18, gap: 8 }); this.row(D, -sg, 17, () => [18, 13, (K, r) => B.block(K, r, { w: 17, d: 11, floors: 3 + Math.floor(r() * 4) })], { jit: 8, gapP: 0.2, gap: 12 });
    this.put(D.a + (D.b - D.a) * 0.62, -sg, 46, 34, 34, (K, r) => K.at(0, 0, -14, 0, () => B.dish(K, r, { rad: 15 }))); this.stacks(D, 4, 60, 170); this.poles(D); this.clutter(D, 0.7);
  },
  // a resort strip, one storm at a time going into the sea
  hotels(D) {
    const sg = this.g.seaSide, len = D.b - D.a; this.row(D, sg, 4, () => { const w = 15 + this.r() * 12; return [w, 12, (K, r) => B.block(K, r, { w, d: 11, floors: 5 + Math.floor(r() * 7) })]; }, { gapP: 0.42, gap: 26 });
    for (const f of [0.12, 0.36, 0.58, 0.8]) { const s = this.spot(D, f, 14); if (s == null) continue; const l = this.lip(s); this.put(s, sg, l - 3, 22, 14, (K, r) => K.at(0, -1.5, 1, 0, () => B.block(K, r, { w: 22, d: 13, floors: 8 + Math.floor(r() * 5), shop: false }), -0.2 - r() * 0.14, (r() - 0.5) * 0.16), { force: true, minY: this.sm(s).y - 5 }); this.sea_(s, l + 26, (K, r) => { B.rubble(K, r, 22, 14, 46, { big: 3.4 }); K.at(3, -5, 0, r(), () => B.block(K, r, { w: 18, d: 12, floors: 4, shop: false }), 0.5, 0.35); }, { room: 24, foam: 15 }); }
    this.sea_(D.a + len * 0.5, 120, (K, r) => K.at(0, -16, 0, 0.5, () => B.skyscraper(K, r, { w: 24, d: 22, h: 92 }), 0.12, -0.24), { room: 40, foam: 22 });
    this.row(D, -sg, 5, () => { if (this.r() < 0.5) { const w = 22 + this.r() * 14, h = 60 + this.r() * 60; return [w + 5, 27, (K, r) => B.skyscraper(K, r, { w, d: 20, h, over: 0.4 }), 2]; } const w = 16 + this.r() * 18; return [w, 14, (K, r) => B.block(K, r, { w, d: 13, floors: 6 + Math.floor(r() * 8), over: 0.5 })]; }, { gapP: 0.1, gap: 12 }); this.lamps(D); this.clutter(D, 1.3);
  },
  // a freighter broke her back below, and people moved in along the edge
  wrecks(D) {
    const sg = this.g.seaSide, len = D.b - D.a, hull = (f, dd, L, turn, rz) => { for (let k = 0; k < 6; k++) if (this.sea_(D.a + len * (f + (k % 2 ? 1 : -1) * k * 0.03), dd + k * 6, (K, r) => K.at(0, -L * 0.03, 0, turn, () => B.shipHull(K, r, { L }), 0.05, rz), { room: L * 0.3, foam: L * 0.2 })) return; };
    if (!D.part) { hull(0.35, 74, 150, 0.5, 0.2); hull(0.72, 110, 96, -0.5, -0.32); } else { hull(0.3, 80, 120, -0.35, 0.26); hull(0.66, 130, 150, 0.9, -0.12); }
    for (let i = 0; i < 9; i++) this.sea_(D.a + len * (0.15 + this.r() * 0.7), 38 + this.r() * 70, (K, r) => { for (let q = 0; q < 4; q++) K.at(r() * 14 - 7, r() * 1.4, r() * 10 - 5, r() * 6, () => B.container(K, r), r() * 0.6, r() * 0.7); }, { room: 18, foam: 7 });
    for (let s = D.a + 40; s < D.b - 20; s += 88) { if (this.blocked(s)) continue; const l = this.lip(s); if (l > 20) continue; this.over_(s, (K, r) => { const z = sg * (this.t.wallDist + 1.6); for (const x of [-1.6, 1.6]) K.beam([x, -3, z], [0, 7.5, z + sg * 2.6], 0.32, { col: COL.wood, surf: S.wood, round: 7 }); K.beam([0, 7.5, z + sg * 2.6], [0, 1, z - sg * 0.5], 0.09, W.RUST); K.lathe('kit', [[0.55, -0.9], [0.55, 0.9]], 14, { x: 0, y: 1.1, z, rz: Q, ...W.RUST }); K.cable([0, 7.3, z + sg * 2.6], [r() * 16 - 8, -40, z + sg * 44], 6, 0.05, 14); K.at(0, -9 - r() * 14, z + sg * 6, r(), () => B.container(K, r), 0.1, 0.12); }); }
    this.row(D, -sg, 2.4, () => [6 + this.r() * 2, 5.2, (K, r) => { B.shack(K, r); if (r() < 0.4) K.at(0, 2.75, -0.7, (r() - 0.5) * 0.3, () => B.shack(K, r), 0, 0, 0.85); }], { jit: 3, gapP: 0.35, gap: 14 }); this.row(D, -sg, 13, () => [30, 9, (K, r) => { for (let y = 0; y < 3; y++) for (let i = 0; i < 4; i++) if (r() > y * 0.3) B.container(K, r, { x: (i - 1.5) * 6.5, y: y * 2.6, z: -2 }); }], { jit: 6, gapP: 0.4, gap: 24 });
    this.put(D.a + len * 0.5, -sg, 22, 52, 14, (K, r) => K.at(0, 0, -7, 0, () => B.portalCrane(K, r, { h: 34 }))); this.boulders_(D, 0.06); this.stacks(D, 3, 120, 230); this.fires(D, 2); this.poles(D);
  },
  downs(D) {
    const sg = this.g.seaSide, len = D.b - D.a; for (const [f, side, dd, bl] of [[0.06, -1, 30, 3], [0.22, -1, 74, 3], [0.36, -1, 36, 2], [0.52, -1, 90, 3], [0.68, -1, 40, 3], [0.84, -1, 70, 2], [0.95, -1, 34, 3]]) this.put(D.a + len * f, side * sg, dd, 9, 9, (K, r) => K.at(0, 0, -4, r() * 0.8 - 0.4, () => W.windTurbine(K, r, { blades: bl })), { pad: 8 });
    for (const f of [0.14, 0.44, 0.76]) { const s = this.spot(D, f, 12); if (s != null) this.put(s, -sg, 4, 15, 15, (K, r) => K.at(0, 0, 0, 0.4, () => W.bunker(K, r))); }
    this.sea_(D.a + len * 0.4, 330, (K, r) => W.rig(K, r), { room: 120 }); this.stacks(D, 6, 46, 160); this.sea_(D.a + len * 0.62, 84, (K, r) => W.seaArch(K, r, 34, 26, 11), { room: 36, foam: 20 });
    this.scatter(D, len * 0.05, 3, 80, (x, y, z, s) => { this.k.stretch(s); this.k.rock(0.5 + this.r() * 1.6, this.r, { x, y, z, col: this.rockCol(), surf: S.rock, detail: 1 }); }); this.scatter(D, len * 0.02, 6, 70, (x, y, z, s) => this.tree(this.r() < 0.5 ? 'treeB' : 'deadA', x, y, z, s, 0.75), { sides: [-sg] });
    for (const side of [1, -1]) for (let s = D.a; s < D.b; s += 7) if (this.r() < 0.55 && !this.blocked(s)) this.put(s, side, 13, 7, 1, (K, r) => { for (let i = 0; i < 9; i++) K.rock(0.4, r, { x: i * 0.78 - 3.1, y: 0.2 + (i % 2) * 0.32, col: tint(CHALK, 0.6 + r() * 0.3), surf: S.rock }); }, { force: true });
  },
  harbour(D) {
    const sg = this.g.seaSide, len = D.b - D.a; for (const side of [1, -1]) this.row(D, side, 2.6, () => [11, 9, (K, r) => B.house(K, r, {})], { jit: 3, gapP: 0.2, gap: 8 }); this.row(D, -sg, 17, () => { const w = 16 + this.r() * 10; return [w, 13, (K, r) => B.block(K, r, { w, d: 12, floors: 3 + Math.floor(r() * 4) })]; }, { jit: 7, gapP: 0.2, gap: 10 });
    const s = D.a > this.t.length / 2 ? this.t.finishS - 40 : 100, l = Math.min(this.lip(s), 60); this.put(s, sg, l - 9, 20, 18, (K, r) => K.at(0, 0, -7, 0, () => W.lighthouse(K, r, { h: 44 })), { force: true }); const s2 = D.a + len * 0.12; this.sea_(s2, 96, (K, r) => { W.crag(K, r, [[0, -10, 0], [0, 2, 0], [1, 8, 0]], [22, 17, 13], { n: 8, cap: W.TURF }); K.at(0, 9, 0, 0, () => W.lighthouse(K, r, { h: 26, lit: false })); }, { room: 34, foam: 26 });
    for (let i = 0; i < 11; i++) this.sea_(D.b - 40 - i * 15, 66 + Math.abs(i - 5) * 5, (K, r) => { for (let q = 0; q < 9; q++) K.box('kit', 3, 3, 3, { x: r() * 14 - 7, y: r() * 2 - 1.4, z: r() * 8 - 4, ry: r() * 3, rx: r(), rz: r(), col: tint(COL.concL, 0.7 + r() * 0.3) }); }, { room: 10, foam: i % 2 ? 9 : 0 });
    this.sea_(D.b - 130, 150, (K, r) => K.at(0, -2, 0, 0.9, () => B.shipHull(K, r, { L: 70 }), 0, 0.12), { room: 30, foam: 14 }); this.poles(D); this.lamps(D); this.clutter(D, 0.8); this.stacks(D, 3, 120, 260);
  },
  // the face of the land. A height grid cannot hold a cliff, so this is a wall
  // of rock hung from the lip: buttresses, clefts, bedding, stains
  cliffs() {
    const t = this.t, K = this.k, sg = this.g.seaSide, sea = this.g.sea, B1 = K.buf('kit'), st = Math.max(1, Math.round(3.4 / t.ds)), NR = 15, L = []; for (let i = 0; i < t.N; i += st) { const s = i * t.ds, m = t.samples[i]; let l = -1; for (let dd = 0.8; dd < 80; dd += 0.7) { const [x, z] = this.pt(s, sg, dd); if (this.g.height(x, z) < m.y - 4) { l = dd; break; } } const [x, z] = this.pt(s, sg, Math.max(0, l - 3)); L.push([s, l, this.g.height(x, z)]); }
    let prev = null; L.forEach(([s, l0, top0], k) => { const nb = [-2, -1, 0, 1, 2].map((q) => L[k + q]).filter((q) => q && q[1] > 1.5); if (l0 < 1.5 || nb.length < 4 || Math.max(...nb.map((q) => q[2])) - Math.min(...nb.map((q) => q[2])) > 9) { prev = null; return; }
      const l = nb.reduce((a, q) => a + q[1], 0) / nb.length, top = top0 - 0.1, H = top - (sea - 3), col = []; for (let j = 0; j <= NR; j++) { const t0 = j / NR, y = top - H * t0, but = Math.pow(fbm(s / 26, 3 + y / 90, 3), 1.5) * 17 - 3, cleft = Math.pow(1 - Math.abs(2 * fbm(s / 11 + 40, y / 60, 2) - 1), 7) * 4.5, bed = (fbm(y / 3.1, s / 70 + 9, 2) - 0.5) * 2.6, talus = Math.pow(Math.max(0, t0 - 0.74) / 0.26, 1.6) * 7; const o = l - 2.6 + (j === 0 ? 0 : 3.2 + 6.5 * Math.pow(t0, 0.75) + Math.max(-1.2, but * Math.min(1, t0 * 3.5)) - cleft * Math.min(1, t0 * 4) + bed + talus + (fbm(s / 4, y / 4, 2) - 0.5) * 2.2), [x, z] = this.pt(s, sg, o); col.push([x, j ? y + (fbm(s / 6, j * 3, 2) - 0.5) * 1.6 : y, z]); }
      if (prev) { K.stretch(s); for (let j = 0; j < NR; j++) { const y = col[j][1], n = fbm(s / 19, y / 7, 3), str = fbm(s / 3.5 + 60, y / 55, 2), foot = Math.max(0, Math.min(1, (y - sea) / 6)); let c = 0.74 + 0.42 * n - 0.34 * Math.max(0, str - 0.5) * 2; if (fbm(y / 1.6, 4, 2) > 0.66) c *= 0.8; const C = j === 0 ? [W.TURF[0] * 0.8, W.TURF[1] * 0.8, W.TURF[2] * 0.7] : [CHALK[0] * c * (0.5 + 0.5 * foot), CHALK[1] * c * (0.55 + 0.45 * foot), CHALK[2] * c * (0.5 + 0.5 * foot)], a = prev[j], b = col[j], d = col[j + 1], e = prev[j + 1], F = sg > 0 ? [d, e, a, b] : [e, d, b, a]; K.quad('kit', F[0], F[1], F[2], F[3], C, S.rock); } } prev = col; }); void B1;
  },
  // past the camera's reach the sea is one flat band of colour up to the sky
  horizon(col) {
    const g = new THREE.RingGeometry(this.t.def.fogDist * 0.36, 40000, 72, 1).rotateX(-Q), m = new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uHor: { value: col }, uSea: { value: this.g.sea } },
      vertexShader: '#include <common>\n#include <fog_pars_vertex>\nuniform float uSea; void main(){ vec4 mvPosition=viewMatrix*vec4(cameraPosition.x+position.x,uSea,cameraPosition.z+position.z,1.); gl_Position=projectionMatrix*mvPosition; gl_Position.z=gl_Position.w*.99999;\n#include <fog_vertex>\n}',
      fragmentShader: '#include <common>\n#include <fog_pars_fragment>\nuniform vec3 uHor; void main(){ gl_FragColor=vec4(0.,0.,0.,1.);\n#include <fog_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,uHor,.66*(1.-.45*smoothstep(1500.,12000.,length(vFogW)))); }' });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = -1; this.scene.add(me); this.t.disposables.push(g, m);
  },
  // white water where the chalk meets the sea, from the same ground the eye sees
  surf() {
    const t = this.t, P = [], A = [], I = [], sea = this.g.sea + 0.22; let prev = -1; const add = (x, z, u, v) => { P.push(x, sea, z); A.push(u, v); return P.length / 3 - 1; };
    for (let i = 0; i < t.N; i += 2) { const s = i * t.ds; let hit = 0; for (let dd = 1; dd < 130; dd += dd < 40 ? 1 : 4) { const [x, z] = this.pt(s, this.g.seaSide, dd); if (this.g.height(x, z) < this.g.sea + 0.4) { hit = dd; break; } } if (!hit) { prev = -1; continue; } const c = [0, 9, 22].map((d, k) => { const [x, z] = this.pt(s, this.g.seaSide, hit + d); return add(x, z, k / 2, s / 9); }); if (prev >= 0) for (const k of [0, 1]) I.push(prev + k, c[0] + k, prev + k + 1, prev + k + 1, c[0] + k, c[0] + k + 1); prev = c[0]; }
    for (const [x, z, r] of this.rings || []) { let p = -1; const n = 22; for (let k = 0; k <= n; k++) { const a = k / n * 6.2832, w = 1 + 0.16 * Math.sin(a * 3 + x), c = [0.72, 1.05, 1.75].map((q, j) => add(x + Math.cos(a) * r * q * w, z + Math.sin(a) * r * q * w, j / 2, a * r / 9)); if (p >= 0) for (const j of [0, 1]) I.push(p + j, c[0] + j, p + j + 1, p + j + 1, c[0] + j, c[0] + j + 1); p = c[0]; } }
    const g = new THREE.BufferGeometry(), N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I);
    const m = new THREE.MeshStandardMaterial({ color: 0xdfe8e4, roughness: 1, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uTime = shared.time; sh.uniforms.tGrime = shared.grime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aF; varying vec2 vF; varying vec3 vSW;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvF=aF; vSW=(modelMatrix*vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vF; varying vec3 vSW; uniform float uTime; uniform sampler2D tGrime;').replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 p=vSW.xz; float n=texture2D(tGrime,p*.045+vec2(uTime*.004,0.)).a, k=texture2D(tGrime,p*.13-vec2(0.,uTime*.009)).r, b=texture2D(tGrime,p*.011).a; float w=.5+.5*sin(uTime*.55+b*9.+vF.y*.25); // the swell runs in and drains out
          float reach=.30+.38*w; float a=smoothstep(reach+.22,reach-.12,vF.x+(n-.5)*.7)*(.55+.45*k)+smoothstep(.07,.0,abs(vF.x-reach-.12+(n-.5)*.35))*.55; diffuseColor.a=clamp(a,0.,1.)*smoothstep(1.,.8,vF.x)*.92; }`); };
    const me = new THREE.Mesh(g, m); me.renderOrder = 2; me.receiveShadow = true; this.scene.add(me); t.disposables.push(g, m);
  },

  // ---- the pilgrim road ------------------------------------------------------------
  statues(D, step = 27, { from = D.a + 20, to = D.b - 8, sides = [1, -1], sc = 1 } = {}) { for (let s = from; s < to; s += step) for (const side of sides) if (!this.blocked(s)) this.put(s, side, 1.4, 4.6 * sc, 5 * sc, (K, r) => (r() < 0.1 ? B.rubble(K, r, 4, 4, 14, { big: 1.5 }) : W.pilgrim(K, r, { s: sc })), { pad: 0.8 }); },
  gate(s, txt, c = CYAN) {
    if (s == null) return; const w = this.t.halfWidth + 3.4, H = 10.5; this.over_(s, (K, r, gy) => { for (const q of [-1, 1]) { K.box('kit', 1.7, H + 4, 1.7, { z: q * w, y: Math.min(-1, gy(q * w)) - 2, taper: 0.86, col: W.VOIDBLACK, surf: [0.4, 0.2, 0.2, 0] }); for (let i = 0; i < 12; i++) K.box('kit', 2.5, 0.14, 2.5, { z: q * w, y: 1 + i * 0.62, col: hex(0x8c7a50), surf: S.rust }); K.box('kit', 0.05, 7, 0.18, { x: 0.88, z: q * w, y: 1, ...W.glow(c, 5) }); }
      K.box('kit', 1.5, 1.2, w * 2 + 6, { y: H - 2.6, col: hex(0x5a2a20), surf: S.paint }); K.box('kit', 1.9, 0.9, w * 2 + 9, { y: H + 0.6, col: hex(0x7a3024), surf: S.paint }); for (const q of [-1, 1]) K.box('kit', 1.9, 0.9, 4, { z: q * (w + 5.6), y: H + 0.95, rx: -q * 0.24, col: hex(0x7a3024), surf: S.paint }); K.box('kit', 0.05, 0.12, w * 2 + 4, { x: 0.78, y: H - 2.1, ...W.glow(c, 6) }); for (let i = 0; i < 7; i++) K.cable([0, H - 2.6, (i - 3) * w * 0.27], [0, H - 3.6 - r() * 0.8, (i - 3) * w * 0.27], 0, 0.02, 2); });
    const m = this.sm(s), tex = signTex(1024, 220, (g, W0, H0) => screen(g, W0, H0, txt, c === AMBER ? '#ffb04a' : '#5fe0ff', this.r, 0.62), this.r), me = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 2.06), lam({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.6, side: THREE.DoubleSide }, { rust: 0.1, amt: 0.5, dust: 0 })); me.position.set(m.x - m.tx * 1.0, m.y + 9.55, m.z - m.tz * 1.0); me.rotation.y = m.angle + Math.PI; this.scene.add(me); this.t.disposables.push(tex, me.geometry, me.material);
  },
  flags(s, n = 1) { if (s == null) return; const wd = this.t.wallDist; for (let i = 0; i < n; i++) this.over_(s + i * 9, (K, r, gy) => { const h = 9 + r() * 4, a = [-r() * 5, gy(-wd - 2), -wd - 2], b = [r() * 5, gy(wd + 2), wd + 2]; for (const p of [a, b]) K.beam([p[0], p[1] - 2, p[2]], [p[0], p[1] + h, p[2]], 0.2, { col: COL.woodD, surf: S.wood, round: 6 }); const lo = 6.4; W.prayerLine(K, r, [a[0], Math.max(lo + 2.4, a[1] + h), a[2]], [b[0], Math.max(lo + 2.4, b[1] + h), b[2]], 1.6); W.prayerLine(K, r, [a[0], Math.max(lo + 2.4, a[1] + h), a[2]], [a[0] + 24, a[1] + 1, a[2] - 5], 1.4); }); },
  alongFlags(D, side, p = 0.7) { let q = null; for (let s = D.a + 10; s < D.b - 10; s += 21) { if (this.blocked(s)) { q = null; continue; } const [x, z] = this.pt(s, side, 1.8), y = this.g.height(x, z); this.k.stretch(s); this.k.beam([x, y - 1.5, z], [x, y + 6.4, z], 0.17, { col: COL.woodD, surf: S.wood, round: 6 }); if (q && this.r() < p) W.prayerLine(this.k, this.r, q, [x, y + 6.2, z], 1.5); q = [x, y + 6.2, z]; } },
  lanterns(D, n) { this.scatter(D, n, 0.4, 6, (x, y, z, s) => { this.k.stretch(s); const c = this.r() < 0.8 ? AMBER : CYAN; this.k.box('kit', 0.26, 0.3, 0.26, { x, y, z, ry: this.r() * 3, ...W.glow(c, 7) }); this.k.box('kit', 0.36, 0.07, 0.36, { x, y: y + 0.3, z, ...W.RUST }); }); },
  pilgrims(D) {
    this.statues(D); const f = this.spot(D, 0.55, 16); if (f != null) this.face_(f + 26, 1, 15, 7, { h: 27, eyes: [0, 1] }, -0.12, 0.42); this.gate(this.spot(D, 0.36, 10), 'PILGRIMS ENTER HERE', AMBER); this.forest(D, { dens: 0.6, ruins: false }); this.lanterns(D, 70); this.creed(this.spot(D, 0.8, 10), -1, 7);
  },
  shrinewood(D) {
    const len = D.b - D.a; for (const [f, side] of [[0.2, 1], [0.62, -1]]) { const s = this.spot(D, f, 14); if (s != null) this.put(s, side, 7, 16, 14, (K, r) => W.pagoda(K, r, { n: 4, w: 12 })); } for (let i = 0; i < len / 70; i++) this.put(D.a + (i + this.r()) * 70, this.r() < 0.5 ? 1 : -1, 2.5 + this.r() * 5, 6, 4, (K, r) => W.monolith(K, r, { w: 2.6 + r() * 1.6, h: 8 + r() * 7, d: 1.6, k: 3 }));
    if (D.part === 0 || !D.parts || D.parts === 1) this.gate(this.spot(D, 0.45, 10), 'TO THE MACHINE TEMPLE'); this.forest(D, { dens: 0.95, ruins: false }); this.lanterns(D, 40); this.creed(this.spot(D, 0.85, 10), D.part ? 1 : -1, 5);
  },
  // two walls of dead servers and a vault of ribs; some of it still blinks
  nave(D) {
    const t = this.t, wd = t.wallDist; for (const side of [1, -1]) { this.along(D, side, 1.5, 9.2, (K, r) => W.rackBay(K, r, { w: 9.2, h: 13 + r() * 2.5 })); this.row(D, side, 9, () => { const w = 22 + this.r() * 16; return [w, 18, (K, r) => B.factoryHall(K, r, { len: w, d: 17, h: 17 + r() * 5 })]; }, { gapP: 0.1, jit: 4 }); this.row(D, side, 38, () => [30, 28, (K, r) => B.skyscraper(K, r, { w: 24, d: 22, h: 50 + r() * 50 })], { jit: 16, gapP: 0.35, gap: 24 }); }
    let i = 0; for (let s = D.a + 16; s < D.b - 8; s += 18.4, i++) { if (this.blocked(s)) continue; this.over_(s, (K, r) => { const w = wd + 1.4, H = 15, top = 27, P = (q) => { const u = Math.abs(q); return [0, H + (top - H) * (1 - Math.pow(u, 1.8)), q * w]; }, o = { col: hex(0x4a4640), surf: S.rust }, gone = i % 5 === 3; for (let k = -8; k < 8; k++) { if (gone && k > -3 && k < 4) continue; const a = P(k / 8), b = P((k + 1) / 8); K.beam(a, b, 0.75, { ...o, t2: 1.1 }); K.beam([a[0], a[1] + 1.8, a[2] * 1.04], [b[0], b[1] + 1.8, b[2] * 1.04], 0.35, o); K.beam([a[0], a[1] + 1.8, a[2] * 1.04], b, 0.18, o); } for (const q of [-1, 1]) K.box('kit', 1.7, H + 3, 1.6, { y: -2, z: q * (w + 0.5), col: COL.concD });
        if (i % 3 === 1) K.at(0, 17.4, 0, 0, () => { K.at(0, 0, 0, 0, () => W.ring(K, r, { rad: 3.4, t: 0.18, rays: 0, gap: 0.05, seg: 26, c: AMBER, k: 7 }), Q); for (const [x, z] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) K.cable([x, 0, z], [0, 8, 0], 0, 0.04, 2); }); for (let k = 0; k < 3; k++) K.cable([0, P(-0.7)[1], -w * 0.7], [r() * 6 - 3, 16 + r() * 5, w * (r() - 0.2)], 2 + r() * 2, 0.06, 9); }); }
    this.over_(D.b - 26, (K, r) => K.at(0, 20.5, 0, Q, () => { W.ring(K, r, { rad: 7.4, t: 0.42, rays: 0, gap: 0, seg: 44, c: CYAN, k: 7 }); W.ring(K, r, { rad: 3.4, t: 0.3, rays: 0, gap: 0, seg: 28, c: AMBER, k: 7 }); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832; K.beam([Math.cos(a) * 3.8, Math.sin(a) * 3.8, 0], [Math.cos(a) * 7, Math.sin(a) * 7, 0], 0.3, W.RUST); } }));
    this.gate(D.a + 6 > 20 ? D.a + 4 : null, 'HALL OF THE SERVERS', AMBER); for (const f of [0.3, 0.7]) this.statues(D, 999, { from: D.a + (D.b - D.a) * f, to: D.a + (D.b - D.a) * f + 1 }); this.lanterns(D, 60); this.clutter(D, 0.25);
  },
  // the hairpins: one great relic inside every loop
  stairs(D) {
    const t = this.t, S0 = t.samples; for (const bi of t.bends) { const s = bi * t.ds; if (s < D.a || s > D.b || Math.abs(S0[bi].curv) < 1 / 110) continue; const m = S0[bi], rad = 1 / Math.abs(m.curv), q0 = S0[bi + Math.round(24 / t.ds)] || m, sg = Math.sign((q0.x - m.x) * m.nx + (q0.z - m.z) * m.nz) || 1, x = m.x + m.nx * sg * rad, z = m.z + m.nz * sg * rad, y = this.g.height(x, z), e = S0[Math.max(0, bi - Math.round(130 / t.ds))], ry = Math.atan2(e.x - x, e.z - z), n = (this.loops = (this.loops || 0) + 1); this.k.stretch(s); this.s0 = s; this.solid.push([x, z, 24]); this.solid0.push([x, z, 26]);
      this.k.at(x, y, z, ry, () => { const K = this.k, r = this.r; if (n % 3 === 1) K.at(0, 14, 0, 0, () => W.machineFace(K, r, { h: 46, halo: true }), -0.1, 0.05); else if (n % 3 === 2) { for (const [px, pz, k] of [[0, 6, 5], [-17, -4, 3], [17, -6, 4]]) K.at(px, 0, pz, 0, () => W.pagoda(K, r, { n: k, w: 9 + k * 1.6 })); } else { K.at(0, 0, 0, 0, () => W.ring(K, r, { rad: 24, t: 1.1, rays: 26, c: CYAN, gap: 0.2 }), -0.12, 0.1); for (const q of [-13, 13]) K.at(q, 0, 7, 0, () => W.monolith(K, r, { w: 4, h: 15 })); } }); }
    const len = D.b - D.a, T = this.timber(); for (let i = 0; i < len / 95; i++) { const s = this.spot(D, (i + 0.5) / (len / 95), 10, 1 / 90); if (s == null) continue; if (i % 3 === 0) this.flags(s, 2); else if (i % 3 === 1) this.creed(s, this.r() < 0.5 ? 1 : -1, 3); else this.put(s, this.r() < 0.5 ? 1 : -1, 5, 13, 12, (K, r) => W.pagoda(K, r, { n: 3, w: 10 })); }
    this.alongFlags(D, 1, 0.45); this.scatter(D, len * 0.16, 2, 60, (x, y, z, s) => this.tree(T[Math.floor(this.r() * T.length)], x, y, z, s, 0.8)); this.scatter(D, len * 0.09, 1, 40, (x, y, z, s) => { this.k.stretch(s); this.k.rock(0.6 + this.r() * this.r() * 4.5, this.r, { x, y, z, col: this.rockCol(), surf: S.rock, detail: 1 }); }); this.lanterns(D, len * 0.05); for (let i = 0; i < len / 120; i++) this.put(D.a + (i + this.r()) * 120, this.r() < 0.5 ? 1 : -1, 4 + this.r() * 12, 5, 4, (K, r) => W.monolith(K, r, { w: 3 + r() * 2, h: 11 + r() * 12 }));
  },
  cabletree(D) {
    const len = D.b - D.a, s = this.spot(D, 0.42, 18, 1 / 120) ?? D.a + len * 0.4, big = (at, side, h, reach, dd) => this.put(at, side, dd, 14, 14, (K, r) => K.at(0, -1, -7, 0, () => W.cableTree(K, r, { h, reach })), { force: true, pad: 0 }); big(s, 1, 46, 31, 3); big(s + 74, -1, 34, 25, 3); big(s - 92, -1, 28, 20, 4); big(s + 40, 1, 24, 18, 42);
    for (const [f, side] of [[0.1, 1], [0.28, -1], [0.66, 1], [0.86, -1]]) this.creed(this.spot(D, f, 10), side, 4, 1.15); for (const side of [1, -1]) this.alongFlags(D, side, 0.8); this.statues(D, 46, { from: D.a + 30 }); this.lanterns(D, 130); this.gate(this.spot(D, 0.88, 12), 'CONNECT YOURSELF HERE', CYAN);
    for (let i = 0; i < len / 60; i++) this.put(D.a + (i + this.r()) * 60, i % 2 ? 1 : -1, 14 + this.r() * 26, 10, 6, (K, r) => W.rackBay(K, r, { w: 9, h: 7 + r() * 6, live: 0.4 })); this.scatter(D, len * 0.07, 1, 34, (x, y, z, q) => { this.k.stretch(q); this.k.rock(0.5 + this.r() * this.r() * 3, this.r, { x, y, z, col: this.rockCol(), surf: S.rock, detail: 1 }); });
  },
  // it reaches out of the gorge beside the bridge
  hand(D) {
    const b = this.t.def.bridges[0], s = (b.from + b.to) / 2 * this.t.length, m = this.sm(s); for (const [side, dd, turn] of [[1, 34, 0.5], [-1, 66, -0.6]]) { const x = m.x + m.nx * side * dd, z = m.z + m.nz * side * dd; this.k.stretch(s); this.k.at(x, m.y - (side > 0 ? 7 : 20), z, Math.atan2(-m.nx * side, -m.nz * side) + turn * side * -1, () => W.giantHand(this.k, this.r, { c: side > 0 ? CYAN : AMBER }), side > 0 ? 0.1 : 0.24, side > 0 ? 0.06 : -0.2, side > 0 ? 1.25 : 1); }
    this.scatter(D, 26, 1, 40, (x, y, z, q) => { this.k.stretch(q); this.k.rock(0.8 + this.r() * this.r() * 5, this.r, { x, y, z, col: this.rockCol(), surf: S.rock, detail: 1 }); }); this.lanterns(D, 20);
  },
  snow(D) {
    const len = D.b - D.a, up = -(this.t.def.dropSide || -1); // the side the mountain is on
    for (let i = 0; i < len / 46; i++) { const s = D.a + (i + 0.3 + this.r() * 0.5) * 46; this.put(s, i % 2 ? 1 : -1, 3 + this.r() * 5, 7, 5, (K, r) => K.at(0, 0, 0, 0, () => W.monolith(K, r, { w: 3.6 + r() * 2.6, h: 14 + r() * 14, k: 5 }), (r() - 0.5) * 0.12, (r() - 0.5) * 0.2)); if (this.r() < 0.55) this.put(s, i % 2 ? -1 : 1, 16 + this.r() * 50, 9, 6, (K, r) => W.monolith(K, r, { w: 6, h: 26 + r() * 18, d: 3.4, c: r() < 0.7 ? CYAN : AMBER })); }
    const s = this.spot(D, D.part ? 0.5 : 0.4, 16, 1 / 100); if (s != null) this.put(s, up, 12, 44, 40, (K, r) => (D.part ? K.at(0, 0, -16, 0, () => { B.dish(K, r, { rad: 17 }); K.at(-30, 0, -8, 0, () => B.dish(K, r, { rad: 11 })); }) : null), { force: true }); if (s != null && !D.part) this.face_(s + 60, up, 27, 9, { h: 44, eyes: [1, 0] }, -0.2, 0.16);
    for (const f of [0.16, 0.7, 0.9]) this.put(D.a + len * f, this.r() < 0.5 ? 1 : -1, 30 + this.r() * 30, 6, 6, (K, r) => B.radioMast(K, r, { h: 50 + r() * 30 })); for (const f of [0.25, 0.75]) this.flags(this.spot(D, f, 14, 1 / 100), 3); this.creed(this.spot(D, 0.58, 10), 1, 4); this.lanterns(D, len * 0.06);
    this.scatter(D, len * 0.08, 1, 70, (x, y, z, q) => { this.k.stretch(q); this.k.rock(0.6 + this.r() * this.r() * 4, this.r, { x, y, z, col: this.rockCol(), surf: S.rock, detail: 1 }); });
  },
  // the summit: ride through the ring, under the face that never answered
  halo(D) {
    // laid out toward the summit, whichever way the road is ridden
    const t = this.t, up = D.a > t.length / 2, at = (s) => (up ? s : t.length - s), lo = up ? D.a : t.length - D.b, f = t.length - 60; for (let s = Math.max(lo + 20, f - 400); s < f + 30; s += 31) for (const side of [1, -1]) this.put(at(s), side, 1.6, 4, 3.4, (K, r) => W.monolith(K, r, { w: 2.8, h: 12 + r() * 2, d: 2, c: AMBER, k: 5 }), { pad: 0.6 }); for (let s = lo + 10; s < f; s += 62) this.put(at(s), this.r() < 0.5 ? 1 : -1, 9, 13, 12, (K, r) => W.pagoda(K, r, { n: 3 + Math.floor(r() * 3), w: 11 })); this.flags(this.spot(D, 0.3, 16), 3); this.flags(this.spot(D, 0.6, 16), 3);
    this.over_(at(f - 150), (K, r) => K.at(0, 15, 0, Q, () => W.ring(K, r, { rad: 30, t: 1.35, rays: 36, c: AMBER, gap: 0.12, seg: 72, k: 7 })));
    const e = at(t.length - 4), m = this.sm(e), o = up ? 122 : -122, x = m.x + m.tx * o, z = m.z + m.tz * o, y = this.g.height(x, z); this.k.stretch(e); this.solid.push([x, z, 46]); this.k.at(x, Math.max(y, m.y - 6), z, m.angle + (up ? Math.PI : 0), () => { const K = this.k, r = this.r; [[78, 9], [60, 8], [43, 8], [28, 7]].reduce((h, [w, q], i) => { K.box('factory', w, q + (i ? 0 : 14), w * 0.7, { y: h - (i ? 0 : 14), z: 0, taper: 0.93, col: [0.75, 0.75, 0.8] }); for (let k = 0; k < w / 3.4; k++) K.box('kit', 0.4, 2.4, 0.2, { x: (k + 0.5) * 3.4 - w / 2 + 0.4, y: h + q * 0.42, z: w * 0.35 * 0.965 + 0.1, ...W.glow(k % 5 ? CYAN : AMBER, 4) }); return h + q; }, 0); for (let i = 0; i < 32; i++) K.box('kit', 12, 1.02, 1.5, { y: i - 0.2, z: 38 - i * 1.02, col: COL.concL }); K.at(0, 53, 0, 0, () => W.machineFace(K, r, { h: 40, broken: true, eyes: [1, 1], halo: true })); for (const q of [-1, 1]) K.at(q * 33, 9, 12, 0, () => W.pilgrim(K, r, { s: 3 })); });
    this.lanterns(D, 110);
  },
  // a floor of cloud with the land standing up through it
  cloudSea(under) {
    const t = this.t, R0 = t.center.r + t.def.fogDist * 0.9, n = 110, g = new THREE.PlaneGeometry(R0 * 2, R0 * 2, n, n).rotateX(-Q).translate(t.center.x, 0, t.center.z), P = g.attributes.position, H = new Float32Array(P.count); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), q = this.g.query(x, z), y = q.base - under; P.setY(i, y); H[i] = y - this.g.heightQ(x, z, q); } g.setAttribute('aD', new THREE.BufferAttribute(H, 1));
    const lit = new THREE.Color(this.look.sky.lit), dk = new THREE.Color(this.look.sky.dark).lerp(lit, 0.45), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uT: shared.time, uL: { value: lit }, uD: { value: dk }, uFog: { value: this.scene.fog.color }, uFar: { value: t.def.fogDist } },
      vertexShader: 'attribute float aD; varying float vD; varying vec3 vW; void main(){ vD=aD; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying float vD; varying vec3 vW; uniform float uT,uFar; uniform vec3 uL,uD,uFog; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); a*=.5; p=mat2(1.6,1.2,-1.2,1.6)*p+7.1; } return s; }
        void main(){ vec2 p=vW.xz*.0075+vec2(uT*.006,0.); float f=fb(p+fb(p*1.7)*.8), e=fb(p+vec2(.18,.12)+fb(p*1.7)*.8); float dy=cameraPosition.y-vW.y, d=length(cameraPosition-vW); float a=smoothstep(.0,20.,vD+(f-.5)*34.)*smoothstep(.24,.52,f+.12)*smoothstep(8.,20.,dy)*smoothstep(25.,110.,d);
          vec3 c=mix(uD,uL,clamp(.5+(f-e)*3.4+(f-.45)*.8,0.,1.)); float k=1.-exp(-pow(d/(uFar*1.25),1.6)); gl_FragColor=vec4(mix(c,uFog,clamp(k,0.,1.)),a*.94); }` });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 1; this.scene.add(me); t.disposables.push(g, m);
  },
};

function screen(g, w, h, txt, c, r, k = 0.5) { // a panel nobody ever switched off
  g.fillStyle = '#05090c'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.globalAlpha = 0.09; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2); g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle'; const words = txt.split(' '), lines = txt.length > 16 && h > w * 0.3 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [txt]; let s = h * k / lines.length * 1.25; g.shadowColor = c; g.shadowBlur = 18; do { g.font = `bold ${s}px "Courier New", monospace`; s -= 3; } while (Math.max(...lines.map((l) => g.measureText(l).width)) > w * 0.9);
  lines.forEach((l, i) => g.fillText(l, w / 2, h * (h > w * 0.3 ? 0.42 : 0.5) + (i - (lines.length - 1) / 2) * s * 1.15)); g.shadowBlur = 0; if (h > w * 0.3) { g.strokeStyle = c; g.lineWidth = 5; g.strokeRect(w * 0.12, h * 0.8, w * 0.76, h * 0.07); g.fillRect(w * 0.13, h * 0.815, w * 0.74 * (0.9 + r() * 0.09), h * 0.04); } g.fillStyle = '#05090c'; for (let i = 0; i < 5; i++) g.fillRect(r() * w, 0, 2 + r() * 12, h); for (let i = 0; i < 3; i++) { g.drawImage(g.canvas, 0, h * r(), w, h * 0.05, (r() - 0.5) * 60, h * r(), w, h * 0.05); }
}
function signTex(w, h, draw, r) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); draw(g, w, h); void r; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
void fbm;

// ---- the south and the east ------------------------------------------------------
// each file: { kinds: [...], whole: [...], fence: { kind: [...] }, draw: { kind(D) {}, helper_() {} } }
for (const Z of [DITCH_ZONES, SPORE_ZONES, LAUNCH_ZONES, DRIP_ZONES, SPINE_ZONES, PULSE_ZONES, SKIN_ZONES, DRAFT_ZONES, PIPE_ZONES]) { WONDER_KINDS.push(...Z.kinds); for (const k of Z.whole) WONDER_WHOLE.add(k); Object.assign(WONDER_FENCE, Z.fence); Object.assign(WONDERS, Z.draw); }
