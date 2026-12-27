import * as THREE from 'three';
import { S, COL, hex } from '../kit.js';
import { mulberry } from '../districts.js';
import { Wood } from './sporeWood.js';
import { glows } from './launchLay.js';
import { bake } from './sporeKit.js';
import * as M from './spineBones.js';
import { cast } from './spineMat.js';
import { reversed, plan } from './spineLand.js';
import { hallHum } from './spineHum.js';

// ---------------------------------------------------------------------------
// Back: what the zones of THE LONG BACK (spineZones.js) are laid out with. It
// speaks of places as SPOREWOOD does (sporeWood.js): metres from the Monomer
// end, sides seen from there, dd metres out from the line that holds the road.
//   pt(S, lat, y)  a point by the road: metres to the left, metres over the tar
//   run()          the same for a whole line of [S, lat, y]
//   board()        painted signs and number plates; all of them are one picture
//   verge()        what holds the road in, so that no wall is an unseen one
//   lamp()         a bulb with a glow round it
// ---------------------------------------------------------------------------
const { HUE, TAU, clamp, mix, sst, mul, mixc, R, SHELL, SINEW, BONE } = M;
export const pick = (r, a) => a[Math.floor(r() * a.length)];
export const RUST = { col: COL.rust, surf: S.rust }, WOOD = { col: COL.wood, surf: S.wood }, DWOOD = { col: COL.woodD, surf: S.wood }, ROPE = hex(0x8a7a58), WARM = hex(0xffc27a);
const ENAMEL = '#d9d5c4';

export class Back {
  constructor(dr) {
    this.dr = dr; this.K = cast(dr.k); this.F = dr.f; this.t = dr.t; this.g = dr.g; this.L = dr.t.length; this.wd = dr.t.wallDist; this.hw = dr.t.halfWidth; this.rev = reversed(dr.t); this.dir = this.rev ? -1 : 1; this.r = mulberry(41); this.feet = []; this.shaftList = []; this.bulbs = []; this.cells = [];
    const P = plan(this.t); this.m = P.m; this.prints = P.feet; this.knee = P.knee; this.hip = P.hip; this.low = P.low; const h = [this.s(P.m.hall), this.s(P.m.plain)]; this.t.hum = hallHum(Math.min(...h), Math.max(...h)); dr.billboards = () => {}; // nobody advertises on a body
    const { az, el } = dr.look.sky, a = az * Math.PI / 180, e = el * Math.PI / 180; this.sun = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); this.species();
  }
  plant(lay, kinds) { const old = this.dr.barriers; this.dr.barriers = function () { old.call(this); for (const q of this.hard) q.fill(1); }; // all along this road something stands at the verge: nobody rides off an edge through it
     const m = this.m, at = [0, m.tail, m.back, m.hall, m.plain, m.hip, m.shoulder, this.L]; kinds.forEach((k, i) => { this.r = mulberry(500 + i * 91); lay[k](this, at[i], at[i + 1]); }); this.air(); glows(this.dr, this.bulbs); this.paint(); }

  // ---- places ------------------------------------------------------------------
  pt(S0, lat, y = 0) { const m = this.f(S0); return [m.x + m.nx * lat, m.y + y, m.z + m.nz * lat]; }
  run(list) { return list.map((p) => this.pt(...p)); }
  // the frame across the road at S as a function: [left, up, on] -> world. For things that hang between two frames
  frame(S0) { const m = this.f(S0); return (p) => [m.x + m.nx * p[0] + m.tx * p[2], m.y + p[1], m.z + m.nz * p[0] + m.tz * p[2]]; }
  // a line along the road: lat and y may change on the way
  way(a, b, lat, y, step = 9) { const n = Math.max(2, Math.round((b - a) / step)), L = typeof lat === 'function' ? lat : () => lat, Y = typeof y === 'function' ? y : () => y; return Array.from({ length: n + 1 }, (_, i) => { const s = a + (b - a) * i / n; return this.pt(s, L(s), Y(s)); }); }
  side(S0, side) { return (this.rev ? -side : side) > 0 ? 'wallL' : 'wallR'; }
  railed(S0, side) { const s = this.s(S0), q = this.rev ? -side : side, i = s / this.t.ds; return this.t.rails.some(([a, b, k]) => k === q && i > a - 1 && i < b + 1); }
  lamp(x, y, z, size = 5, c = WARM, k = 1, blink = 0) { const p = new THREE.Vector3(x, y, z).applyMatrix4(this.K.M); this.bulbs.push([p.x, p.y, p.z, size, c[0] * k, c[1] * k, c[2] * k, blink]); this.K.lathe('kit', [[0.02, -0.09], [0.09, 0], [0.02, 0.1]], 6, { x, y, z, col: c, surf: [0.6, 0, 0, 9] }); }
  claimAt(S0, side, dd, rad) { const [x, z] = this.pos(S0, side, dd); this.feet.push([x, z, rad]); this.dr.solid.push([x, z, rad]); this.dr.solid0.push([x, z, rad]); }

  // ---- signs: every board is a cell of one canvas and four corners of one mesh ----
  // o: bg, fg, lines [[text, size, y, font?]], w and h in metres, in the frame of the kit, facing +z
  board(w, h, draw, { x = 0, y = 0, z = 0, ry = 0, two = false, back = true, px = 96, col = COL.dark } = {}) {
    const W = Math.min(1000, Math.round(w * px)), H = Math.round(W * h / w), K = this.K, put = (a) => { const M4 = K.M.clone().multiply(new THREE.Matrix4().makeRotationY(a).setPosition(x, y, z)), o = 0.035; this.cells.push({ W, H, draw, at: [[-w / 2, 0, o], [w / 2, 0, o], [w / 2, h, o], [-w / 2, h, o]].map((p) => new THREE.Vector3(...p).applyMatrix4(M4)), n: new THREE.Vector3(0, 0, 1).transformDirection(M4), seed: this.cells.length }); };
    put(ry); if (two) put(ry + Math.PI); if (back) K.box('kit', w + 0.03, h + 0.03, 0.05, { x, y: y - 0.015, z, ry, col, surf: S.rust });
  }
  // white enamel with a number, and a few words underneath from whoever kept the book
  plate(n, words, { w = 0.62, y = 0.55, ry = 0, x = 0, z = 0 } = {}) {
    const K = this.K; K.beam([x, -0.3, z - 0.03], [x, y + 0.1, z - 0.03], 0.05, RUST); this.board(w, w * 0.62, (g, W, H) => { g.fillStyle = ENAMEL; g.fillRect(0, 0, W, H); g.strokeStyle = '#1d2326'; g.lineWidth = W * 0.02; g.strokeRect(W * 0.03, W * 0.03, W * 0.94, H - W * 0.06); g.fillStyle = '#15191b'; g.textAlign = 'center'; g.font = `bold ${H * 0.5}px Arial Narrow, Arial`; g.fillText(n, W / 2, H * 0.55, W * 0.9); g.font = `${H * 0.17}px Courier New, monospace`; g.fillText(words, W / 2, H * 0.82, W * 0.88); }, { x, y, z, ry, px: 190 });
  }
  painted(w, h, lines, { bg = '#6f7d72', fg = '#e4dcc4', legs = 2, y = 1.4, px = 96, edge = true, ...o } = {}) { // a road sign or a hand painted board on posts
    const K = this.K; for (let i = 0; i < legs; i++) { const x = legs > 1 ? (i / (legs - 1) - 0.5) * w * 0.8 : 0; K.beam([x, -0.8, -0.08], [x, y + h, -0.08], 0.11, RUST); }
    this.board(w, h, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); if (edge) { g.strokeStyle = fg; g.lineWidth = Math.max(2, W * 0.012); g.strokeRect(W * 0.02, W * 0.02, W * 0.96, H - W * 0.04); } g.fillStyle = fg; g.textAlign = 'center'; for (const [t, q, yy, font] of lines) { g.font = `${font || 'bold'} ${H * q}px ${font === 'italic' ? 'Georgia' : 'Arial Narrow, Arial'}`; g.fillText(t, W / 2, H * yy, W * 0.92); } }, { y, px, ...o });
  }
  paint() {
    if (!this.cells.length) return; const SZ = 2048, cv = document.createElement('canvas'); cv.width = cv.height = SZ; const g = cv.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, SZ, SZ); const list = [...this.cells].sort((a, b) => b.H - a.H); let k = 1; // if they do not all fit they are painted smaller
    const lay = (q) => { let x = 0, y = 0, row = 0; for (const c of list) { const w = Math.ceil(c.W * q) + 4, h = Math.ceil(c.H * q) + 4; if (x + w > SZ) { x = 0; y += row; row = 0; } c.x = x + 2; c.y = y + 2; c.w = w - 4; c.h = h - 4; x += w; row = Math.max(row, h); } return y + row <= SZ; }; while (!lay(k)) k *= 0.93;
    const P = [], N = [], U = []; for (const c of list) { const r = mulberry(c.seed * 31 + 5); g.save(); g.beginPath(); g.rect(c.x - 1, c.y - 1, c.w + 2, c.h + 2); g.clip(); g.translate(c.x, c.y); c.draw(g, c.w, c.h); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${50 + r() * 50},${30 + r() * 22},14,${0.05 + r() * 0.2})`; if (r() < 0.5) g.fillRect(r() * c.w, r() * c.h * 0.6, 1 + r() * c.w * 0.02, c.h * (0.2 + r() * 0.8)); else { g.beginPath(); g.ellipse(r() * c.w, r() * c.h, r() * r() * c.w * 0.07, r() * r() * c.h * 0.12, r() * 3, 0, 7); g.fill(); } } g.restore();
      const u = [c.x / SZ, (c.x + c.w) / SZ], v = [1 - (c.y + c.h) / SZ, 1 - c.y / SZ], T = [[u[0], v[0]], [u[1], v[0]], [u[1], v[1]], [u[0], v[1]]]; for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...c.at[i].toArray()); N.push(...c.n.toArray()); U.push(...T[i]); } }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); const me = new THREE.Mesh(geo, m); me.receiveShadow = true; this.dr.scene.add(me); this.t.disposables.push(tex, m, geo);
  }

  // ---- small things, drawn once -----------------------------------------------------
  species() {
    const F = this.F, K = this.K, add = (name, range, fn, seed = 5, cast = true) => { const B = K.constructor.prototype, k = Object.assign(Object.create(B), { chunks: new Map(), key: 0, M: new THREE.Matrix4(), stack: [], verts: 0, tile: K.tile }); fn(k, mulberry(seed)); const parts = []; for (const [id, b] of k.chunks) { const mat = id.split('|')[1], g = new THREE.BufferGeometry(); for (const [n, q, c] of [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['uv', 'uv', 2], ['aSurf', 'surf', 4]]) if (b[q]) g.setAttribute(n, new THREE.BufferAttribute(b[q].done(), c)); parts.push({ geo: g, mat: K.mats[mat], cast, tint: true }); F.disp.push(g); } F.types[name] = { parts, range }; };
    void bake; for (const [i, a] of [0.44, 0.5, 0.4].entries()) add('knuckle' + i, 230, (k, r) => k.at(0, a * 0.7, 0, 0, () => M.vertebra(k, r, a, { lod: 2, spine: 0.25, wing: 0.35, lit: 0.05, tea: 0.8, foot: 0.4 })), 60 + i);
    add('stub', 150, (k, r) => { const c = M.line([[0, -0.2, 0], [0.05, 0.35, 0.02], [0.02, 0.62, 0.1]]); M.loft(k, c, M.across(c, [0, 0, 1]), (t) => { const q = 0.11 * M.cap(clamp(t, 0.02, 0.98), 0.2); return [q, q * 0.8]; }, { n: 6, m: 5, col: M.bony(r, { tea: 0.8 }) }); }, 9); // something that did not come up
    add('chip', 120, (k, r) => { for (let i = 0; i < 4; i++) k.at(R(r, -0.7, 0.7), 0.02, R(r, -0.7, 0.7), r() * TAU, () => { const l = R(r, 0.2, 0.7), c = (t) => [(t - 0.5) * l, 0.04, 0]; M.loft(k, c, M.across(c, [0, 0, 1]), (t, a) => { const q = 0.07 * M.cap(clamp(t, 0.03, 0.97), 0.3) * (1 + 0.4 * Math.sin(a * 2 + t * 5)); return [q, q * 1.6]; }, { n: 5, m: 3, col: M.bony(r, { tea: 0.7 }) }); }); }, 12, false);
    add('tuft', 130, (k, r) => { for (let i = 0; i < 9; i++) { const a = r() * TAU, l = R(r, 0.35, 0.95), q = 0.12 * r(), o = R(r, 0.1, 0.4), c = M.line([[Math.cos(a) * q, -0.05, Math.sin(a) * q], [Math.cos(a) * (q + o * 0.3), l * 0.6, Math.sin(a) * (q + o * 0.3)], [Math.cos(a) * (q + o), l, Math.sin(a) * (q + o)]]); M.loft(k, c, M.across(c, [0.01, 0, 1]), (t) => [0.016 * (1 - 0.8 * t), 0.016 * (1 - 0.8 * t)], { n: 3, m: 3, col: mul(mixc(HUE.sinew, HUE.muscle, r()), R(r, 0.5, 1)), surf: [SINEW, 0, 0.1, 0.3], len: l, tiles: 1 }); } }, 14, false); // fibres that came up like grass
  }

  // ---- what holds the road in --------------------------------------------------------
  // the wall of the track is at dd = 0; these stand just behind it
  verge(a, b, kinds, { sides = [1, -1], lo = 30, hi = 70 } = {}) { const r = this.r; for (const side of sides) { let S0 = a; while (S0 < b - 3) { const l = Math.min(b - S0, R(r, lo, hi)); this[pick(r, kinds)](S0, S0 + l, side); S0 += l; } } }
  spots(a, b, side, step, fn) { let p = null; for (let S0 = a; S0 <= b + 0.01; S0 += step) { if (this.railed(S0, side) || this.t.isOnBridge(this.s(S0))) { p = null; continue; } const [x, z, m] = this.pos(S0, side, 0.45), q = [x, m.y - 0.28, z]; this.key(S0); fn(S0, q, p, m, Math.atan2(-m.nx * side, -m.nz * side)); p = q; } }
  knuckles(a, b, side) { const r = this.r; this.spots(a, b, side, 1.9, (S0, q, p, m, ry) => { if (r() < 0.05) return; this.F.add('knuckle' + Math.floor(r() * 3), this.s(S0), q[0] + m.nx * side * 0.35, q[1], q[2] + m.nz * side * 0.35, { ry: ry + Math.PI / 2 + R(r, -0.25, 0.25), sc: R(r, 0.9, 1.25), tilt: R(r, -0.1, 0.1), tint: R(r, 0.8, 1.15), hue: R(r, -0.1, 0.1) }); }); }
  // a tendon that was laid along the tar on saddles, thick as a thigh
  cord(a, b, side) { const r = this.r, K = this.K, N = []; this.spots(a, b, side, 3.2, (S0, q, p, m, ry) => { N.push([q[0] + m.nx * side * 0.35, q[1] + 0.52 + R(r, -0.05, 0.05), q[2] + m.nz * side * 0.35]); K.at(q[0] + m.nx * side * 0.35, q[1], q[2] + m.nz * side * 0.35, ry, () => { K.box('kit', 0.5, 0.5, 0.9, { y: -0.2, taper: 0.8, col: COL.concD }); for (const s of [1, -1]) K.box('kit', 0.34, 0.5, 0.1, { y: 0.2, z: s * 0.36, rx: s * -0.12, col: COL.conc }); }); }); if (N.length > 2) for (let i = 0; i < N.length - 1; i += 14) { const part = N.slice(i, i + 15); if (part.length < 3 || part.some((v, k) => k && Math.hypot(v[0] - part[k - 1][0], v[2] - part[k - 1][2]) > 5)) continue; const s = this.s(a + i * 3.2); K.stretch(s); M.tendon(K, r, part, 0.27, { n: 7, step: 3, dirt: 0.55, wet: 0.2, k: 0.85 }); } }
  posts(a, b, side) { const r = this.r, K = this.K; this.spots(a, b, side, 3, (S0, q, p, m, ry) => { const h = 1.05; K.at(q[0], q[1], q[2], ry, () => { K.box('kit', 0.2, h + 0.3, 0.2, { y: -0.3, taper: 0.85, col: r() < 0.3 ? COL.concD : COL.conc }); K.box('kit', 0.205, 0.16, 0.205, { y: h - 0.32, col: r() < 0.5 ? COL.red : COL.white, surf: S.paint }); }, R(r, -0.08, 0.08), R(r, -0.08, 0.08)); if (p) for (const y of [0.42, 0.85]) if (r() > 0.05) K.cable([p[0], p[1] + y, p[2]], [q[0], q[1] + y, q[2]], 0.05, 0.022, 3, COL.rust); }); }
  slabs(a, b, side) { const r = this.r, K = this.K; this.spots(a, b, side, 2.5, (S0, q, p, m, ry) => { const h = r() < 0.12 ? 0.3 : R(r, 0.62, 0.72); K.at(q[0] + m.nx * side * 0.2, q[1], q[2] + m.nz * side * 0.2, ry + R(r, -0.05, 0.05), () => { K.box('kit', 2.42, h + 0.3, 0.55, { y: -0.3, taper: 0.93, col: mul(COL.conc, R(r, 0.7, 1.05)) }); if (r() < 0.25) K.box('kit', 2.3, 0.14, 0.56, { y: h - 0.22, col: r() < 0.5 ? COL.yellow : COL.white, surf: S.paint }); }, R(r, -0.05, 0.05)); }); }
  // fence posts of the test field: most of them are held
  hands(a, b, side) { const r = this.r, K = this.K; this.spots(a, b, side, 3.1, (S0, q, p, m, ry) => { K.at(q[0], q[1], q[2], ry + R(r, -0.2, 0.2), () => { K.box('kit', 0.14, 1.55, 0.14, { y: -0.3, taper: 0.9, ...(r() < 0.6 ? WOOD : DWOOD) }); if (r() < 0.62) K.at(0, 0, 0, r() * TAU, () => M.grip(K, r, { q: 0.08, s: R(r, 0.95, 1.35), y: R(r, 0.48, 0.66), right: r() < 0.5 ? 1 : -1 })); }, R(r, -0.07, 0.07), R(r, -0.07, 0.07)); if (p) for (const y of [0.35, 0.72, 1.08]) if (r() > 0.07) K.cable([p[0], p[1] + y, p[2]], [q[0], q[1] + y, q[2]], R(r, 0.02, 0.12), 0.012, 3, COL.rust); }); }
  none() {}

  litter(a, b, per100, { lo = 0.4, hi = 26, types = ['chip', 'chip', 'stub', 'tuft'], sc = [0.7, 1.5] } = {}) { this.cover(a, b, types, per100, lo, hi, { n: [1, 3], sc, spread: 3 }); }

  // ---- people ------------------------------------------------------------------------------
  // a rope ladder from the ground (or a floor) at y0 up to y1, in the kit frame
  ladder(x, y0, y1, z, { sway = 0.3 } = {}) { const K = this.K, r = this.r, h = y1 - y0, n = Math.max(2, Math.round(h / 0.42)), sd = r() * 6, p = (t, s) => [x + s * 0.24 + Math.sin(t * 5 + sd) * sway * t * (1 - t), y1 - h * t, z + Math.cos(t * 4 + sd) * sway * t * (1 - t)]; for (const s of [1, -1]) for (let i = 0; i < 8; i++) K.beam(p(i / 8, s), p((i + 1) / 8, s), 0.035, { round: 3, col: ROPE, surf: S.wood }); for (let i = 1; i < n; i++) if (r() > 0.05) K.beam(p(i / n, 1.2), p(i / n, -1.2), 0.045, { round: 4, ...WOOD }); }
  // washing between two points of the kit frame
  washing(A, B, { sag = 0.6, n = 0, y = 0 } = {}) { const K = this.K, r = this.r, l = Math.hypot(B[0] - A[0], B[2] - A[2]), N = n || Math.floor(l / 0.9), ry = Math.atan2(-(B[2] - A[2]), B[0] - A[0]); K.cable(A, B, sag, 0.012, 8, ROPE); void y; for (let i = 0; i < N; i++) { const t = (i + 0.5 + R(r, -0.2, 0.2)) / N; if (r() < 0.2) continue; const w = R(r, 0.35, 0.8), h = R(r, 0.4, 1.1), c = pick(r, [hex(0x9a8f7a), hex(0x7a4436), hex(0x566470), hex(0xb0a68e), hex(0x6a6a4c), hex(0x8a6a3a), hex(0x4a4e58)]); K.box('kit', w, h, 0.03, { x: mix(A[0], B[0], t), y: mix(A[1], B[1], t) - Math.sin(t * Math.PI) * sag - h, z: mix(A[2], B[2], t), ry, rx: R(r, -0.08, 0.08), rz: R(r, -0.05, 0.05), taper: R(r, 0.85, 1.1), col: c, surf: S.cloth }); } }
  // a hut on a floor of planks, its door to +z. It stands on whatever the frame stands on
  hut(w, d, h, { lit = true, floor = 1.1, props = 0, col = null } = {}) {
    const K = this.K, r = this.r, wall = pick(r, ['corr', 'planks', 'planks', 'corr']), c = col || (wall === 'corr' ? pick(r, [[1.1, 0.62, 0.45], [0.72, 0.85, 0.9], [1, 0.95, 0.8], [0.6, 0.72, 0.55]]) : pick(r, [[0.9, 0.85, 0.78], [0.7, 0.66, 0.6], [1, 0.9, 0.74]]));
    K.box('planks', w + floor, 0.14, d + floor * 1.6, { y: -0.14, z: floor * 0.4, col: [0.8, 0.76, 0.7] }); for (const x of [-0.42, 0, 0.42]) K.beam([x * (w + floor), -0.24, -d / 2 - 0.4], [x * (w + floor), -0.24, d / 2 + floor + 0.2], 0.2, DWOOD);
    K.box(wall, w, h, d, { col: c, caps: false }); K.box('kit', 0.95, 1.9, 0.08, { x: -w * 0.2, z: d / 2 + 0.02, ...DWOOD }); const lx = w * 0.24; K.box('kit', 0.9, 0.8, 0.1, { x: lx, y: 0.95, z: d / 2 + 0.01, ...DWOOD }); K.box('kit', 0.72, 0.62, 0.13, { x: lx, y: 1.04, z: d / 2 + 0.01, col: lit ? WARM : COL.glass, surf: lit ? [0.6, 0, 0, 3.2] : S.glass }); K.box('kit', 0.05, 0.64, 0.15, { x: lx, y: 1.03, z: d / 2 + 0.01, ...DWOOD }); K.box('kit', 0.13, 0.6, 0.7, { x: w / 2, y: 1.04, z: -d * 0.1, col: lit ? WARM : COL.glass, surf: lit ? [0.6, 0, 0, 2.4] : S.glass });
    K.at(0, h, 0, 0, () => K.box('corr', w + 0.7, 0.07, d + 0.9, { col: pick(r, [[1, 0.6, 0.44], [0.75, 0.75, 0.78], [0.9, 0.8, 0.6]]) }), 0.13 + r() * 0.08); if (r() < 0.7) { K.cyl('kit', 0.09, 0.09, 1.5, 7, { x: -w * 0.3, y: h - 0.1, z: -d * 0.2, ...RUST }); K.lathe('kit', [[0.2, 0], [0.02, 0.18]], 7, { x: -w * 0.3, y: h + 1.45, z: -d * 0.2, ...RUST }); }
    const fz = d / 2 + floor * 0.95; for (const x of [-(w + floor) / 2 + 0.1, (w + floor) / 2 - 0.1]) K.beam([x, 0, fz], [x, 1, fz], 0.07, WOOD); if (r() < 0.8) K.beam([-(w + floor) / 2 + 0.1, 0.95, fz], [(w + floor) / 2 - 0.1, 0.95, fz], 0.05, WOOD); if (props) for (const x of [-0.42, 0.42]) K.beam([x * w, -0.2, d / 2 + floor * 0.7], [x * w * 0.6, -props, -d / 2], 0.16, DWOOD); // struts back to what holds it
    if (lit) this.lamp(lx, 1.35, d / 2 + 0.25, 5.5, WARM, 0.55);
  }
  // a string of bulbs through points of the kit frame
  string(pts, { sag = 0.7, step = 2.2, size = 3.4, k = 0.6 } = {}) { const K = this.K; for (let i = 1; i < pts.length; i++) { const A = pts[i - 1], B = pts[i], l = Math.hypot(...A.map((v, q) => v - B[q])); K.cable(A, B, sag, 0.014, 7); for (let d = step / 2; d < l; d += step) { const t = d / l; this.lamp(mix(A[0], B[0], t), mix(A[1], B[1], t) - Math.sin(t * Math.PI) * sag - 0.1, mix(A[2], B[2], t), size, WARM, k); } } }
}
for (const k of ['s', 'f', 'pos', 'key', 'ground', 'over', 'at', 'claim', 'box', 'inst', 'stick', 'free', 'cover', 'shaft', 'air', 'narrow']) Back.prototype[k] = Wood.prototype[k];
void SHELL; void BONE; void sst;
