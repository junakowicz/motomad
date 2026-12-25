import * as THREE from 'three';
import { S, COL, hex } from '../kit.js';
import * as B from '../structures.js';
import { lam, shared, skin } from '../materials.js';
import { fbm } from '../terrain.js';

// ---------------------------------------------------------------------------
// Workshop for the two southern roads: a ruler that always measures the way
// the road was drawn, whichever way it is ridden; the canal's banks; ships.
// ---------------------------------------------------------------------------
export const Q = Math.PI / 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const pick = (r, l) => l[Math.floor(r() * l.length)], R = (r, a, b) => a + r() * (b - a);
// value along a list of [where, value]; `hard` steps instead of easing
export const track = (keys) => (s) => { if (s <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (s <= keys[i][0]) { const [a, p] = keys[i - 1], [b, q] = keys[i]; return p + (q - p) * ss(a, b, s); } return keys[keys.length - 1][1]; };
export const RUST = { col: COL.rust, surf: S.rust }, STEEL = { col: COL.steel, surf: S.steel }, CONC = { col: COL.conc, surf: S.conc }, WOOD = { col: COL.woodD, surf: S.wood };
export const MUD = hex(0x6a5943), DRY = hex(0x9a8464), ALGA = hex(0x3f4a2c), SCUM = hex(0x24261c), SALT = hex(0xb4ab97), REDLEAD = hex(0x7e2f20), ROCKC = hex(0x857a68);
export const glow = (c, k = 3) => ({ col: c, surf: [0.5, 0, 0, k] });

// u runs from the zone's first metre as the road was drawn; x is left of it, z along it
export class Lay {
  constructor(z, D, seed = 1) { this.z = z; this.K = z.k; this.t = z.t; this.D = D; this.wd = z.t.wallDist; this.L = z.t.length; this.rev = z.t.def.zones[0].from > 0.5; this.sg = this.rev ? -1 : 1; this.len = D.b - D.a; this.a = this.rev ? this.L - D.b : D.a; this.r = z.r = rng(seed * 7919 + 13); }
  S(u) { const f = clamp(this.a + u, 0, this.L); return this.rev ? this.L - f : f; }
  m(u) { const m = this.t.interpAt(this.S(u)), g = this.sg; return { x: m.x, y: m.y, z: m.z, fx: m.tx * g, fz: m.tz * g, lx: m.nx * g, lz: m.nz * g, k: m.curv }; }
  at(u, lat, up = 0) { const m = this.m(u); return [m.x + m.lx * lat, m.y + up, m.z + m.lz * lat]; }
  ground(u, lat) { const m = this.m(u); return this.z.g.height(m.x + m.lx * lat, m.z + m.lz * lat); }
  // draw in a frame on the centreline (or `lat` to the left of it); y 0 is the road, or the ground with { land }
  put(u, lat, fn, { turn = 0, y = 0, rx = 0, rz = 0, sc = 1, land = false, claim = 0 } = {}) {
    const m = this.m(u), x = m.x + m.lx * lat, z = m.z + m.lz * lat, s = this.S(u), g = this.z.g, Y = land ? g.height(x, z) : m.y; this.K.stretch(s); this.z.s0 = s; if (claim) this.claim(u, lat, claim);
    this.K.at(x, Y + y, z, Math.atan2(m.fx, m.fz) + turn, () => fn(this.K, this.r, (lx, lz) => g.height(x + m.lx * lx + m.fx * lz, z + m.lz * lx + m.fz * lz) - Y), rx, rz, sc);
  }
  claim(u, lat, rad) { const [x, , z] = this.at(u, lat); this.z.solid.push([x, z, rad]); this.z.solid0.push([x, z, rad]); }
  // a roof that is no tunnel of the plan (the ground stays open): nothing falls through it or flies in, the engine echoes. The light in there is drawn, so nobody dims the sun
  roof(u0, u1, echo = 1) { const t = this.t, a = Math.min(this.S(u0), this.S(u1)), b = Math.max(this.S(u0), this.S(u1)), was = t.isInTunnel, at = t.tunnelAt; t.setLightDim = () => {}; t.isInTunnel = function (s) { return (s >= a && s <= b) || was.call(this, s); }; t.tunnelAt = function (s) { return Math.max(at.call(this, s), echo * Math.max(0, Math.min(1, (Math.min(s - a, b - s) + 8) / 22))); }; }
  span(...L) { for (const u of L) this.roof(u - 4, u + 4, 0); } // something crosses low overhead: no airliner through it, please
  // is a point `lat` out from here really that far from every other piece of road?
  free(u, lat, pad = 1) { const [x, , z] = this.at(u, lat); return this.z.g.query(x, z).d > this.wd + pad; }
  each(u0, u1, step, fn) { for (let u = u0; u < u1; u += step) fn(u); }
  // props thrown about on free ground
  strew(n, u0, u1, lo, hi, fn, sides = [1, -1]) { for (let i = 0; i < n; i++) { const u = R(this.r, u0, u1), sd = pick(this.r, sides), lat = sd * (this.wd + R(this.r, lo, hi)); if (this.free(u, lat, lo * 0.8)) this.put(u, lat, (K, r) => fn(K, r, sd), { land: true, turn: this.r() * 6.28 }); } }
  tree(kind, u, lat, sc = 1, y = null) { const [x, , z] = this.at(u, lat); this.z.tree(kind, x, y ?? this.z.g.height(x, z), z, this.S(u), sc); }
  green(kind, u, lat, sc = 1, y = null, tn = 1) { const [x, , z] = this.at(u, lat); this.z.f.add(kind, this.S(u), x, y ?? this.z.g.height(x, z), z, { ry: this.r() * 6.28, sc, tint: tn * (0.75 + this.r() * 0.5), hue: (this.r() - 0.4) * 0.5 }); }
  sun() { return this.t.skyDome.material.uniforms.uSun.value; }
}

// ---- canvas textures ---------------------------------------------------------
export function paint(w, h, draw, { srgb = true, wrap = true, seed = 5 } = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rng(seed)); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; }

// 48 m of canal wall, 24 m deep: cast in lifts, lived in by water for a century
function wallPaint(g, W, H, r) {
  const M = W / 48, Y = (m) => m * M, bands = [[0, '#9b9384'], [2.6, '#928a7b'], [3.4, '#a59c8a'], [3.75, '#c2b8a2'], [3.95, '#23251c'], [5.0, '#2c3022'], [6.4, '#454c32'], [9.5, '#565a3e'], [11.6, '#626046'], [11.9, '#8d8468'], [12.2, '#4a4a35'], [15, '#66603f'], [16.4, '#726547'], [16.7, '#9a8a6a'], [17.1, '#5f543e'], [21, '#6e5d45'], [24, '#7c6a4f']];
  const gr = g.createLinearGradient(0, 0, 0, H); for (const [m, c] of bands) gr.addColorStop(clamp(m / 24), c); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // panels set on different days
  for (let x = 0; x < 8; x++) for (let y = 0; y < 10; y++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,18,14' : '220,210,190'},${0.02 + r() * 0.09})`; g.fillRect(x * W / 8, Y(y * 2.4), W / 8, Y(2.4)); }
  for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H, a = 6 + r() * 70; const q = g.createRadialGradient(x, y, 0, x, y, a); const dk = r() < 0.6; q.addColorStop(0, `rgba(${dk ? '26,24,16' : '190,176,146'},${0.05 + r() * 0.14})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - a, y - a, a * 2, a * 2); }
  // weed and slime hanging from the old waterline, and from every ring where the water paused
  const drip = (x, y, w, l, c, a) => { const q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x, y, w, l); };
  for (let i = 0; i < 900; i++) drip(r() * W, Y(3.9 + r() * 0.5), 1 + r() * 7, Y(0.6 + r() * r() * 9), r() < 0.7 ? '22,30,14' : '60,72,30', 0.25 + r() * 0.5);
  for (let i = 0; i < 420; i++) drip(r() * W, Y(11.9 + r() * 0.3), 1 + r() * 8, Y(0.5 + r() * 4), '34,36,20', 0.2 + r() * 0.35);
  for (let i = 0; i < 420; i++) drip(r() * W, Y(16.7 + r() * 0.3), 2 + r() * 9, Y(0.5 + r() * 5), '52,42,28', 0.2 + r() * 0.4);
  for (let i = 0; i < 120; i++) drip(r() * W, Y(r() * 1.2), 2 + r() * 10, Y(1 + r() * 7), r() < 0.45 ? '92,46,20' : '30,28,24', 0.15 + r() * 0.35);
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(196,186,160,${0.2 + r() * 0.5})`; const y = pick(r, [3.7, 3.8, 11.75, 16.55]) + (r() - 0.5) * 0.5; g.fillRect(r() * W, Y(y), 1 + r() * 9, 1 + r() * 3); } // barnacles and salt
  // joints
  for (let y = 0; y <= 10; y++) { g.fillStyle = 'rgba(12,11,8,.62)'; g.fillRect(0, Y(y * 2.4) - 2, W, 3.5); g.fillStyle = 'rgba(220,210,190,.13)'; g.fillRect(0, Y(y * 2.4) + 2, W, 2); }
  for (let x = 0; x < 8; x++) { g.fillStyle = 'rgba(10,9,7,.7)'; g.fillRect(x * W / 8, 0, 4, H); if (r() < 0.7) drip(x * W / 8 - 10, Y(2.4 * Math.floor(r() * 5)), 26, Y(6 + r() * 8), r() < 0.5 ? '176,166,140' : '30,26,18', 0.5); }
  g.fillStyle = 'rgba(14,12,9,.55)'; for (let x = 0; x < 32; x++) for (let y = 0; y < 20; y++) if (r() < 0.85) { g.beginPath(); g.arc((x + 0.5) * W / 32, Y(y * 1.2 + 0.6), 3, 0, 7); g.fill(); }
  // spalled patches with the bars showing
  for (let i = 0; i < 8; i++) { const x = r() * W, y = Y(1 + r() * 20), a = Y(0.25 + r() * r() * 0.9); g.save(); g.beginPath(); for (let k = 0; k <= 11; k++) { const t = k / 11 * 6.283, d = a * (0.6 + r() * 0.5); g[k ? 'lineTo' : 'moveTo'](x + Math.cos(t) * d * 1.4, y + Math.sin(t) * d); } g.closePath(); g.fillStyle = 'rgba(66,57,44,.8)'; g.fill(); g.strokeStyle = 'rgba(190,178,150,.35)'; g.lineWidth = 3; g.stroke(); g.clip(); g.strokeStyle = 'rgba(74,42,24,.9)'; g.lineWidth = 3; for (let k = -4; k < 5; k++) { g.beginPath(); g.moveTo(x + k * 14, y - a); g.lineTo(x + k * 14 + (r() - 0.5) * 9, y + a); g.stroke(); } g.beginPath(); g.moveTo(x - a * 2, y); g.lineTo(x + a * 2, y + 5); g.stroke(); g.restore(); for (let k = 0; k < 5; k++) drip(x + (r() - 0.5) * a * 2, y + a * 0.6, 3 + r() * 6, Y(1 + r() * 4), '104,48,20', 0.5); }
  // the depth gauge somebody painted, for ships
  g.font = `900 ${Y(0.95)}px Arial Narrow, Arial, sans-serif`; g.textAlign = 'center'; for (let m = 0; m < 11; m++) { const y = Y(4.4 + m * 1.75); g.fillStyle = `rgba(214,206,186,${0.75 - m * 0.03})`; g.fillText(String(18 - m), W * 0.31, y); g.fillRect(W * 0.325, y - Y(0.35), Y(0.7), Y(0.12)); g.fillRect(W * 0.325, y - Y(0.95), Y(0.35), Y(0.09)); }
  g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(90,80,60,${r() * 0.25})`; g.fillRect(r() * W, r() * H, 2 + r() * 30, 1 + r() * 4); } g.globalCompositeOperation = 'source-over';
}

// 24 m of ship's side: welded plates over tired frames, and the rust that finds the seams
function platePaint(g, W, H, r) {
  const M = W / 24; g.fillStyle = '#d2cdc2'; g.fillRect(0, 0, W, H); const seam = [];
  for (let j = 0; j < 12; j++) { const o = (j % 2) * 3 + r(); for (let i = -1; i < 5; i++) { const x = (i * 6 + o) * M, y = j * 2 * M, k = r(); g.fillStyle = k < 0.5 ? `rgba(20,18,16,${r() * 0.2})` : `rgba(255,250,240,${r() * 0.2})`; g.fillRect(x, y, 6 * M, 2 * M); seam.push([x, y]); } }
  for (let x = 0; x < 32; x++) { const q = g.createLinearGradient(x * W / 32, 0, (x + 1) * W / 32, 0); q.addColorStop(0, 'rgba(0,0,0,.17)'); q.addColorStop(0.3, 'rgba(255,255,255,.08)'); q.addColorStop(1, 'rgba(0,0,0,.02)'); g.fillStyle = q; g.fillRect(x * W / 32, 0, W / 32, H); }
  const wrap = (x, y, f) => { for (const a of [-W, 0, W]) for (const b of [-H, 0, H]) { g.save(); g.translate(x + a, y + b); f(); g.restore(); } };
  for (const [x, y] of seam) { g.fillStyle = 'rgba(10,8,6,.6)'; g.fillRect(x, y - 1, 6 * M, 2.5); g.fillRect(x - 1, y, 2.5, 2 * M); g.fillStyle = 'rgba(255,250,235,.22)'; g.fillRect(x, y + 2, 6 * M, 1.5); }
  for (let i = 0; i < 90; i++) { const [sx, sy] = pick(r, seam), x = sx + r() * 6 * M, a = M * (0.2 + r() * r() * 1.6), sh = r(), c = sh < 0.5 ? '96,44,16' : sh < 0.8 ? '58,28,14' : '150,84,36'; wrap(x, sy + r() * 9, () => { const q = g.createRadialGradient(0, 0, 0, 0, 0, a); q.addColorStop(0, `rgba(${c},${0.5 + r() * 0.4})`); q.addColorStop(0.55, `rgba(${c},.4)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.scale(1 + r(), 0.6 + r() * 0.5); g.fillRect(-a, -a, a * 2, a * 2); }); }
  for (let i = 0; i < 330; i++) { const [sx, sy] = pick(r, seam), x = ((sx + r() * 6 * M) % W + W) % W, l = M * (0.6 + r() * r() * 5), w = 1 + r() * 6, q = g.createLinearGradient(0, sy, 0, sy + l), c = r() < 0.7 ? '110,54,22' : '30,26,20'; q.addColorStop(0, `rgba(${c},${0.35 + r() * 0.4})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x, sy, w, l); }
  for (let i = 0; i < 700; i++) { const a = 2 + r() * r() * 13, x = r() * W, y = r() * H; g.fillStyle = r() < 0.6 ? `rgba(74,34,14,${0.4 + r() * 0.5})` : `rgba(30,18,10,${0.3 + r() * 0.5})`; g.beginPath(); for (let k = 0; k <= 7; k++) { const t = k / 7 * 6.283, d = a * (0.5 + r() * 0.7); g[k ? 'lineTo' : 'moveTo'](x + Math.cos(t) * d, y + Math.sin(t) * d * 0.7); } g.fill(); }
  g.strokeStyle = 'rgba(235,228,210,.25)'; for (let i = 0; i < 60; i++) { g.lineWidth = 0.6 + r() * 1.4; const x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.3) * 160, y + (r() - 0.5) * 14); g.stroke(); }
}
// painted steel for everything that was built by a shipyard, poured by the kit like its own skins
export function steel(z) { const K = z.k; if (K.mats.plate) return; const t = paint(1024, 1024, platePaint, { seed: 8 }); t.wrapT = THREE.RepeatWrapping; z.t.disposables.push(t); K.mats.plate = lam({ map: t, bumpMap: t, bumpScale: 1.1, vertexColors: true, roughness: 0.66, metalness: 0.12 }, { amt: 0.75, rust: 0.42, dust: 0.45, bump: 0.02 }); K.tile.plate = 24; }
// the same stained wall as a skin of the kit, for whoever builds with it by hand: 48 m wide, 24 m deep, v 1 at the coping
export function tide(z) { const K = z.k; if (K.mats.tide) return; const t = paint(2048, 1024, wallPaint); z.t.disposables.push(t); K.mats.tide = lam({ map: t, bumpMap: t, bumpScale: 1.6, vertexColors: true, roughness: 0.95 }, { amt: 0.7, rust: 0, dust: 0.5, bump: 0.02 }); K.tile.tide = 24; }
// letters on a plate, in the frame the kit is drawing in; faces +z
export function letters(z, txt, w, h, { x = 0, y = 0, z: zz = 0, ry = 0, rx = 0, rz = 0, col = '#d9d2c0', worn = 0.35, basis = null } = {}) {
  const t = paint(1024, Math.max(64, Math.round(1024 * h / w)), (g, W, H, r) => { g.clearRect(0, 0, W, H); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = H * 0.9; g.font = `900 ${f}px Arial, sans-serif`; const m = g.measureText(txt).width; if (m > W * 0.96) { f *= W * 0.96 / m; g.font = `900 ${f}px Arial, sans-serif`; } g.fillText(txt, W / 2, H / 2); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900 * worn; i++) { g.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.7})`; g.beginPath(); g.ellipse(r() * W, r() * H, 1 + r() * r() * 30, 1 + r() * r() * 9, r() * 3, 0, 7); g.fill(); } }, { wrap: false, seed: txt.length * 7 + 3 });
  const g = new THREE.PlaneGeometry(w, h), m = lam({ map: t, transparent: true, alphaTest: 0.25, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, { amt: 0.8, rust: 0.2, dust: 0 }), me = new THREE.Mesh(g, m); me.matrixAutoUpdate = false; me.matrix.copy(z.k.M).multiply(basis || new THREE.Matrix4().compose(new THREE.Vector3(x, y, zz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1))); me.receiveShadow = true; z.scene.add(me); z.t.disposables.push(t, g, m);
}

// her name on the flare of the bow, lying in the plating; sd 1 is her port side as drawn
export function named(z, at, txt, sd, { t0 = 0.8, t1 = 0.94, h = 1.8, lo = 5, hi = 7 } = {}) {
  const p = (t, j) => { const v = at(t)[j]; return new THREE.Vector3(v[0] * sd, v[1], v[2]); }, a = p(t0, lo), b = p(t1, lo), c = p(t0, hi), d = p(t1, hi), along = b.clone().add(d).sub(a).sub(c).multiplyScalar(-0.5 * sd), W = along.length(), up = c.clone().add(d).sub(a).sub(b), mid = a.clone().add(b).add(c).add(d).multiplyScalar(0.25); along.normalize(); up.addScaledVector(along, -up.dot(along)).normalize(); const n = along.clone().cross(up);
  if (n.x * sd < 0) { along.negate(); n.negate(); } mid.addScaledVector(n, 0.5); letters(z, txt, W * 0.94, h, { basis: new THREE.Matrix4().makeBasis(along, up, n).setPosition(mid) });
}

const hash = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
// rough ground hung as a cloth: columns of points running away from the rider's
// side, a colour for each, lit smoothly and dressed in the cliffs' own rock
export function stone(z, cols, tone, left, u0 = 0, du = 1, soil = false) {
  const K = z.k, mt = soil ? 'soil' : 'stone', tl = soil ? 4 : 6.4, dk = soil ? [0.34, 0.3, 0.25] : [0.44, 0.385, 0.31], nr = cols[0].length, nc = cols.length, N = cols.map((c) => c.map(() => [0, 0, 0])), sg = left ? 1 : -1;
  if (soil && !K.mats.soil) K.mats.soil = skin(K.bakery.get('soil', { relief: 0.09, metres: 4 }), { vertexColors: true }, { amt: 0.5, dust: 0.35, rust: 0, bump: 0.012 });
  if (!K.mats.stone) K.mats.stone = skin(K.bakery.get('rock', { relief: 0.22, metres: 4 }), { vertexColors: true, flatShading: true }, { amt: 0.5, dust: 0.5, rust: 0, bump: 0.012 });
  for (let i = 0; i + 1 < nc; i++) for (let j = 0; j + 1 < nr; j++) { const a = cols[i][j], b = cols[i + 1][j], c = cols[i][j + 1], d = cols[i + 1][j + 1]; for (const [p, q, r, ia, ja, ib, jb, ic, jc] of [[a, c, b, i, j, i, j + 1, i + 1, j], [b, c, d, i + 1, j, i, j + 1, i + 1, j + 1]]) { const x1 = q[0] - p[0], y1 = q[1] - p[1], z1 = q[2] - p[2], x2 = r[0] - p[0], y2 = r[1] - p[1], z2 = r[2] - p[2], n = [(y1 * z2 - z1 * y2) * sg, (z1 * x2 - x1 * z2) * sg, (x1 * y2 - y1 * x2) * sg]; for (const [I, J] of [[ia, ja], [ib, jb], [ic, jc]]) for (let k = 0; k < 3; k++) N[I][J][k] += n[k]; } }
  const run = Math.max(8, Math.round(110 / du));
  for (let s = 0; s < nc - 1; s += run) {
    const e = Math.min(nc - 1, s + run), P = [], M = [], U = [], C = [], X = [];
    for (let i = s; i <= e; i++) { for (let j = 0; j < nr; j++) { const p = cols[i][j], q = N[i][j], l = Math.hypot(...q) || 1, t = tone[i][j]; P.push(...p); M.push(q[0] / l, q[1] / l, q[2] / l); U.push((u0 + i * du) * sg / tl, (soil ? -j * 0.55 : p[1]) / tl); C.push(t[0] / dk[0], t[1] / dk[1], t[2] / dk[2]); } }
    for (let i = 0; i < e - s; i++) for (let j = 0; j + 1 < nr; j++) { const a = i * nr + j, b = a + nr, c = a + 1, d = b + 1; if (left) X.push(a, c, b, b, c, d); else X.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(X);
    const m = new THREE.Mesh(g, K.mats[mt]); m.castShadow = m.receiveShadow = true; z.scene.add(m); z.t.disposables.push(g);
  }
}

// ---- banks ---------------------------------------------------------------------
// A bank stands `dd(f)` metres behind the hard edge of the road from f0 to f1
// (metres along the whole road), its top at height rim(f). The water always
// stood 3.8 m under the rim, so the stains hang from there.
const APRON = 15;
export class Banks {
  constructor(z) { const D = { a: 0, b: z.t.length }; this.l = new Lay(z, D, 3); this.z = z; this.K = z.k; this.parts = new Map(); this.tex = paint(2048, 1024, wallPaint); this.mat = lam({ map: this.tex, bumpMap: this.tex, bumpScale: 1.6, vertexColors: true, roughness: 0.95 }, { amt: 0.7, rust: 0, dust: 0.5, bump: 0.02 }); z.t.disposables.push(this.tex, this.mat); this.r = rng(99); }
  // foot of the wall, `up` metres out from the straight face
  p(f, side, out) { return this.l.at(f, side * (this.l.wd + out)); }
  cell(f) { const k = Math.floor(this.l.S(f) / 110); let c = this.parts.get(k); if (!c) this.parts.set(k, c = { P: [], N: [], U: [], C: [], I: [] }); return c; }
  quad(f, side, A, Bq, D, E, uv, col) { // corners given for the left bank; the right one is wound the other way
    const c = this.cell(f), n = c.P.length / 3, V = side > 0 ? [A, Bq, D, E] : [Bq, A, E, D], u = side > 0 ? uv : [uv[1], uv[0], uv[3], uv[2]].map((q) => [-q[0], q[1]]), ax = V[1][0] - V[0][0], ay = V[1][1] - V[0][1], az = V[1][2] - V[0][2], bx = V[3][0] - V[0][0], by = V[3][1] - V[0][1], bz = V[3][2] - V[0][2], N = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx], L = Math.hypot(...N) || 1;
    V.forEach((v, i) => { c.P.push(v[0], v[1], v[2]); c.N.push(N[0] / L, N[1] / L, N[2] / L); c.U.push(u[i][0], u[i][1]); c.C.push(...col[i > 1 ? 1 : 0]); }); c.I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  // cast concrete, stepping back twice on the way up
  cast(side, f0, f1, dd, rim, { col = [1, 1, 1], apron = APRON, trim = true, turf = false, ends = [1, 1] } = {}) {
    const st = 5, n = Math.max(1, Math.round((f1 - f0) / st)), K = this.K, r = this.r, STEP = [[0, 0], [9.2, 0], [9.2, -0.45], [16.4, -0.45], [16.4, -0.9]]; let prev = null;
    for (let i = 0; i <= n; i++) {
      const f = f0 + (f1 - f0) * i / n, o = dd(f), y1 = rim(f), foot = Math.min(this.l.m(f).y, this.z.g.height(...((q) => [q[0], q[2]])(this.p(f, side, o + 1)))) - 2.5, H = y1 - foot, pts = [];
      for (const [d, back] of STEP) if (d < H - 0.5) { const q = this.p(f, side, o + back); pts.push([q[0], y1 - d, q[2], d]); } { const q = this.p(f, side, o + STEP[Math.min(STEP.length - 1, H > 16.9 ? 4 : H > 9.7 ? 2 : 0)][1] - 0.35); pts.push([q[0], foot, q[2], H]); }
      const s = { f, o, y1, foot, pts, u: f / 48 }; if (prev) { const m = Math.min(prev.pts.length, pts.length); for (let j = 0; j < m - 1; j++) { const a = prev.pts, b = pts, lj = j === m - 2 ? a.length - 1 : j + 1, bj = j === m - 2 ? b.length - 1 : j + 1, flat = Math.abs(a[j][1] - a[lj][1]) < 0.05, k = flat ? 1.1 : 1; const c0 = tint(col, k * (lj > 2 ? 0.86 : 1)), c1 = tint(col, k); this.quad(f, side, a[lj], b[bj], b[j], a[j], [[prev.u, 1 - a[lj][3] / 24], [s.u, 1 - b[bj][3] / 24], [s.u, 1 - b[j][3] / 24], [prev.u, 1 - a[j][3] / 24]], [c0, c1]); } this.cap(side, prev, s, apron, turf, col); }
      if (i === 0 && ends[0]) this.end(side, s, apron, false); if (i === n && ends[1]) this.end(side, s, apron, true); prev = s;
    }
    if (trim) this.trim(side, f0, f1, dd, rim, col); void K; void r;
  }
  // coping stone and the quay behind it
  cap(side, a, b, apron, turf, col) {
    const K = this.K, q = (s, out, y) => { const p = this.p(s.f, side, s.o + out); return [p[0], s.y1 + y, p[2]]; }, Z = (A, Bq, D, E, c, su) => (side > 0 ? K.quad('kit', A, Bq, D, E, c, su) : K.quad('kit', Bq, A, E, D, c, su)); K.stretch(this.l.S(b.f)); const c = mix(tint(COL.concL, 0.92), [COL.concL[0] * col[0], COL.concL[1] * col[1], COL.concL[2] * col[2]], 0.7), k = 0.86 + this.r() * 0.22;
    Z(q(a, -0.55, -0.9), q(b, -0.55, -0.9), q(b, -0.55, 0.12), q(a, -0.55, 0.12), tint(c, k), S.conc); Z(q(a, 0.05, -0.9), q(b, 0.05, -0.9), q(b, -0.55, -0.9), q(a, -0.55, -0.9), tint(c, 0.4), S.conc); Z(q(a, -0.55, 0.12), q(b, -0.55, 0.12), q(b, 1.1, 0.12), q(a, 1.1, 0.12), tint(c, k), S.conc);
    if (apron) Z(q(a, 1.1, 0.1), q(b, 1.1, 0.1), q(b, apron, turf ? -0.6 : 0.1), q(a, apron, turf ? -0.6 : 0.1), turf ? hex(0x5c5a38) : tint(c, 0.8), turf ? S.rock : S.conc);
    if (apron) Z(q(b, apron, 0.1), q(a, apron, 0.1), q(a, apron, -9), q(b, apron, -9), tint(c, 0.6), S.conc);
  }
  end(side, s, apron, last) { const K = this.K, A = this.p(s.f, side, s.o - 0.95), Bq = this.p(s.f, side, s.o + apron), lo = s.foot; const q = [[A[0], lo, A[2]], [Bq[0], lo, Bq[2]], [Bq[0], s.y1, Bq[2]], [A[0], s.y1 + 0.1, A[2]]]; if ((side > 0) === last) q.reverse(); K.stretch(this.l.S(s.f)); K.quad('kit', q[0], q[1], q[2], q[3], tint(COL.conc, 0.62), S.conc, null, (side > 0) === last ? 1 : 0.6, (side > 0) === last ? 0.6 : 1); }
  // what breaks up a wall: buttresses, ladders, timber fenders, rings, culverts
  trim(side, f0, f1, dd, rim, col) {
    const K = this.K, r = this.r, l = this.l; let n = 0;
    for (let f = f0 + 7; f < f1 - 5; f += 12, n++) {
      const o = dd(f), m = l.m(f), top = rim(f) - m.y, q = r(); if (top < 3) continue; const slope = (dd(f + 3) - dd(f - 3)) / 6;
      l.put(f, side * (l.wd + o), (_, __, gy) => { K.at(0, 0, 0, side * Math.atan(slope) - side * Q, () => { // z looks at the road, x runs along the wall
        const by = Math.min(0, gy(0, 0)) - 1; const shade = (y) => { const d = top - y; return d < 3.6 ? tint(COL.concL, 0.8) : d < 5.2 ? SCUM : d < 11.5 ? mix(ALGA, COL.concD, 0.35) : d < 16.6 ? mix(ALGA, MUD, 0.6) : MUD; };
        if (n % 2 === 0) { const w = 1.7, lv = [by, top - 16.6, top - 11.7, top - 5.1, top - 3.8, top - 0.9].filter((y, i, a) => i === 0 || y > by + 0.6); for (let i = 0; i + 1 < lv.length; i++) { const y0 = lv[i], h = lv[i + 1] - y0; if (h > 0.05) K.box('kit', w, h, 1.5, { y: y0, z: 0.35, col: tint(shade(y0 + h / 2), 0.95 + r() * 0.16), ao: 0.9, caps: i === lv.length - 2 }); } K.hull([[1.1, top - 0.9], [-0.4, top - 0.9], [-0.4, top + 0.25], [1.1, top - 0.1]], w * 0.62, w * 0.62, { ...CONC, col: tint(COL.concL, 0.85) }); }
        else if (q < 0.26 && top > 8) { for (const x of [-0.32, 0.32]) K.beam([x, by, 1.2], [x, top + 0.9, 0.75], 0.09, RUST); for (let y = 0.4; y < top; y += 0.62) if (r() > 0.09) K.beam([-0.32, y, 1.2 - y / top * 0.4], [0.32, y, 1.2 - y / top * 0.4], 0.055, RUST); K.beam([-0.32, top + 0.9, 0.75], [-0.32, top + 0.9, -0.9], 0.08, RUST); K.beam([0.32, top + 0.9, 0.75], [0.32, top + 0.9, -0.9], 0.08, RUST); }
        else if (q < 0.55 && top > 9) { for (let i = -2; i <= 2; i++) { if (r() < 0.12) continue; const h = Math.min(top - 1.4, 15) * (r() < 0.25 ? 0.55 : 1), tl = (r() - 0.5) * (r() < 0.2 ? 0.16 : 0.015); K.at(i * 1.7, by, 1.15, 0, () => K.box('kit', 0.55, h - by, 0.55, { col: mix(COL.woodD, ALGA, 0.35), surf: S.wood }), 0, tl); } for (const y of [top * 0.34, top * 0.66]) if (y > 2 && y < 14) K.box('kit', 8.6, 0.45, 0.35, { y, z: 0.98, col: COL.woodD, surf: S.wood }); }
        else if (q < 0.68 && top > 10) { const y = R(r, 3.5, top * 0.5), rad = R(r, 1.1, 1.9); K.lathe('kit', [[rad + 0.55, 0], [rad + 0.55, 0.7], [rad, 0.7], [rad, -0.2]], 18, { y, z: 0.55, rx: Q, col: tint(COL.concD, 0.9) }); K.lathe('kit', [[rad, 0], [0.02, 0.01]], 18, { y, z: 1.0, rx: Q, col: [0.01, 0.01, 0.01] }); for (let i = 0; i < 3; i++) if (r() < 0.8) K.beam([(i - 1) * rad * 0.55, y - rad, 1.3], [(i - 1) * rad * 0.55, y + rad, 1.3], 0.1, RUST); }
        else if (q < 0.9) for (let i = 0; i < 2; i++) { const y = top - 2.2 - i * 6; if (y > 1.5) { K.box('kit', 1.3, 1.5, 0.12, { y: y - 0.75, z: 0.95 - (i ? 0.0 : 0.0), col: [0.03, 0.03, 0.03] }); K.lathe('kit', [[0.42, -0.06], [0.42, 0.06], [0.56, 0.06], [0.56, -0.06], [0.42, -0.06]], 12, { y: y - 0.35, z: 1.15, rx: Q - 0.25, ...RUST }); } }
      }); void m; void _; void __; });
    } void col;
  }
  // blasted rock, for the cuttings: a height grid cannot hold a cliff, so hang one
  rock(side, f0, f1, dd, rim, { col = ROCKC, apron = APRON, dry = 0, rough = 1, ends = [1, 1], turf = true } = {}) {
    const K = this.K, l = this.l, NR = 30, n = Math.max(2, Math.round((f1 - f0) / 1.15)), cols = [], tone = [], T = turf ? mix(hex(0x5f5c38), DRY, dry * 0.8) : DRY; let prev = null;
    for (let i = 0; i <= n; i++) {
      const f = f0 + (f1 - f0) * i / n, o = dd(f), y1 = rim(f), m = l.m(f), g = this.p(f, side, o + 2), foot = Math.min(m.y, this.z.g.height(g[0], g[2])) - 2, H = y1 - foot, w = f + side * 700, c = [], q = [];
      const but = Math.pow(fbm(w / 24, 3, 3), 1.4) * 7 - 2.2, dip = (fbm(w / 70, 21, 2) - 0.5) * 7; // buttresses, and beds that do not lie level
      for (let j = 0; j <= NR; j++) {
        const t = j / NR, y = y1 - H * t, d = y1 - y;
        // it breaks along beds and joints: every block sits in or out by its own amount
        const bed = (y + dip + (fbm(w / 7, y / 9, 2) - 0.5) * 1.1) / 2.3 + 60, B = Math.floor(bed), jn = (w + hash(B, 3) * 9 + (fbm(y / 5, B, 2) - 0.5) * 2) / (3.4 + hash(B, 7) * 3.6), J = Math.floor(jn), blk = hash(B, J * 1.7 + 11), gap = Math.min(bed - B, 1 - bed + B) * 2.3, seam = Math.min((jn - J) * 4, (1 - jn + J) * 4);
        const tal = Math.pow(Math.max(0, t - 0.74) / 0.26, 1.5) * 3.6, bare = 1 - ss(0.74, 0.92, t);
        const out = o + 2.3 + (-Math.max(-1.6, but) * Math.min(1, t * 5) * 0.62 - t * 1.9 - tal + ((blk - 0.5) * 1.5 + hash(B, 19) * 0.9 - 0.45 + (gap < 0.3 ? 0.45 : 0) + (seam < 0.35 ? 0.35 : 0)) * bare + (fbm(w / 7.5, y / 7, 3) - 0.5) * 1.6 + (fbm(w / 1.5, y / 1.4 + 9, 2) - 0.5) * 0.55) * rough;
        const v = this.p(f, side, Math.max(0.15, j ? out : o + 2.3 + (fbm(w / 4, 40, 2) - 0.5) * 1.2)); c.push([v[0], j ? y : y1, v[2]]);
        const nn = fbm(w / 13, d / 5, 3); let C = tint(col, (0.72 + nn * 0.5) * (0.86 + blk * 0.28) * (gap < 0.3 || seam < 0.35 ? 0.72 : 1)); C = d < 3.4 ? C : d < 5.2 ? mix(C, SCUM, 0.6 * ss(3.4, 4.2, d) * (1 - dry * 0.7)) : d < 11.6 ? mix(C, ALGA, (0.6 - nn * 0.3) * (1 - dry)) : d < 12.4 ? mix(C, SALT, 0.4) : mix(C, dry > 0.5 ? DRY : MUD, 0.5); q.push(C);
      }
      cols.push(c); tone.push(q); const s = { f, o: o + 2.3, y1, foot, c };
      if (i % 4 === 0 || i === n) { if (prev && apron) { K.stretch(l.S(f)); const q2 = (p, up, y) => { const v = this.p(p.f, side, p.o + up); return [v[0], p.y1 + y, v[2]]; }, e = (p) => [p.c[0][0], p.y1, p.c[0][2]], top = [e(prev), e(s), q2(s, apron, 0.5), q2(prev, apron, 0.5)]; if (side < 0) { [top[0], top[1]] = [top[1], top[0]]; [top[2], top[3]] = [top[3], top[2]]; } K.quad('kit', top[0], top[1], top[2], top[3], T, S.rock); } prev = s; }
      if ((i === 0 && ends[0]) || (i === n && ends[1])) this.end(side, { f, o: o + 2, y1, foot }, apron, i === n);
    }
    stone(this.z, cols, tone, side > 0, f0 + side * 700, (f1 - f0) / n);
  }
  build() { for (const [, c] of this.parts) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(c.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c.C, 3)); g.setIndex(c.I); const m = new THREE.Mesh(g, this.mat); m.castShadow = m.receiveShadow = true; this.z.scene.add(m); this.z.t.disposables.push(g); } }
}

// a bulldozed ridge of mud where nothing bigger marks the edge of the road
export function berm(l, side, u0, u1, { h = 1.7, w = 5.4, dd = 0.1, col = MUD, step = 0.9, dry = 0, weeds = 0.1, stones = 0.16 } = {}) {
  const K = l.K, n = Math.max(2, Math.round((u1 - u0) / step)), du = (u1 - u0) / n, NP = 13, prof = track([[0, 0], [0.09, 0.34], [0.2, 0.78], [0.34, 1], [0.5, 0.88], [0.7, 0.42], [1, 0]]), cols = [], tone = [];
  for (let i = 0; i <= n; i++) {
    const u = u0 + (u1 - u0) * i / n, f = l.a + u, e = Math.min(1, i * du * 0.12, (n - i) * du * 0.12), hump = fbm(f / 8.5 + side * 5, 2.5, 2), k = h * (0.3 + 1.35 * hump) * (0.12 + 0.88 * e), wob = (fbm(f / 13 + side * 31, 8, 2) - 0.5) * 1.6, c = [], q = [];
    for (let j = 0; j <= NP; j++) { const a = j / NP, b = prof(a), lat = l.wd + dd + a * w + (j ? wob * Math.min(1, a * 3) + 0.5 * a : 0) + (fbm(f / 2.7, a * 24 + side * 9, 2) - 0.5) * 0.8 * (j ? 1 : 0.35), p = l.at(u, side * lat); c.push([p[0], j && j < NP ? p[1] - 0.3 + k * b + (fbm(f / 2.1, a * 14 + 2, 3) - 0.5) * 0.7 * b + (fbm(f / 0.9, a * 40, 2) - 0.5) * 0.16 * b : Math.min(l.z.g.height(p[0], p[2]), p[1]) - 0.5, p[2]]); q.push(tint(mix(col, DRY, dry), 0.66 + 0.6 * fbm(f / 5, a * 18 + side, 3))); }
    cols.push(c); tone.push(q);
    if (i % 3 === 2) { K.stretch(l.S(u)); const top = c[5], out = c[9]; if (l.r() < stones) K.rock(R(l.r, 0.25, 0.9), l.r, { x: top[0], y: top[1] - 0.1, z: top[2], col: tint(ROCKC, 0.7 + l.r() * 0.4), surf: S.rock, detail: 1 }); if (l.r() < weeds) l.z.f.add(dry > 0.5 ? 'bushD' : 'fern', l.S(u), out[0], out[1] - 0.1, out[2], { ry: l.r() * 6, sc: R(l.r, 0.5, 1.1), tint: R(l.r, 0.7, 1.2), hue: 0 }); }
  }
  stone(l.z, cols.map((c) => c.slice().reverse()), tone.map((c) => c.slice().reverse()), side > 0, l.a + u0, du, true);
}
// what is left of the water: still, black, shrinking
export function pools(l, list) {
  const P = [], I = []; for (const [u, lat, rad, k = 0.6] of list) { const y = l.ground(u, lat) + 0.03, o = P.length / 3, n = 26, m = l.m(u); P.push(m.x + m.lx * lat, y, m.z + m.lz * lat); for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = rad * (0.62 + 0.7 * fbm(Math.cos(a) * 1.3 + u, Math.sin(a) * 1.3 + lat, 2)), dx = Math.cos(a) * q * k, dz = Math.sin(a) * q; P.push(m.x + m.lx * (lat + dx) + m.fx * dz, y, m.z + m.lz * (lat + dx) + m.fz * dz); I.push(o, o + 1 + (i + 1) % n, o + 1 + i); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal.array; for (let i = 0; i < N.length; i += 3) { N[i] = 0; N[i + 1] = 1; N[i + 2] = 0; }
  const m = new THREE.MeshStandardMaterial({ color: 0x14170f, roughness: 0.07, metalness: 0.0, side: THREE.DoubleSide, envMapIntensity: 1.3 }), me = new THREE.Mesh(g, m); me.receiveShadow = true; l.z.scene.add(me); l.z.t.disposables.push(g, m);
}

// ---- things that floated ---------------------------------------------------------
const BOX = [[0.98, 0.42, 0.32], [0.42, 0.6, 0.78], [0.52, 0.7, 0.58], [1.05, 0.76, 0.36], [0.92, 0.9, 0.84], [0.72, 0.36, 0.3], [0.4, 0.48, 0.58], [0.95, 0.56, 0.32], [0.8, 0.78, 0.7]];
export const boxCol = (r) => tint(pick(r, BOX), 0.7 + r() * 0.42);
// a twenty or forty foot box, doors on the +z end
export function crate(K, r, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, long = true, col = boxCol(r), open = false } = {}) {
  const L = long ? 12.19 : 6.06, H = 2.6, W = 2.44; K.at(x, y, z, ry, () => { K.box('corr', W, H, L, { col, capCol: tint(col, 0.42) }); const f = { col: tint(col, 0.36), surf: S.rust }; for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box('kit', 0.2, H + 0.06, 0.2, { x: sx * (W / 2 - 0.06), z: sz * (L / 2 - 0.06), y: -0.02, ...f }); if (open) { K.box('kit', W - 0.3, H - 0.35, 0.06, { y: 0.17, z: L / 2 + 0.01, col: [0.012, 0.011, 0.01] }); for (const sx of [-1, 1]) K.at(sx * W / 2, 0.1, L / 2, sx * (0.6 + r()), () => K.box('kit', 0.08, H - 0.2, W / 2, { z: W / 4, col: tint(col, 0.35), surf: S.paint })); } else for (const x0 of [-0.75, -0.35, 0.35, 0.75]) K.box('kit', 0.05, H - 0.2, 0.06, { x: x0, y: 0.1, z: L / 2 + 0.03, col: tint(COL.steel, 0.8), surf: S.steel }); }, rx, rz);
}
export function propeller(K, r, rad = 4, n = 5, { bent = 0 } = {}) { // shaft along z, bronze under the growth
  const c = hex(0x7c6030), su = [0.42, 0.55, 0.35, 0]; K.lathe('kit', [[0.05, -rad * 0.3], [rad * 0.13, -rad * 0.24], [rad * 0.2, 0], [rad * 0.19, rad * 0.3]], 16, { rx: Q, col: c, surf: su });
  for (let i = 0; i < n; i++) K.at(0, 0, 0, 0, () => { const P = []; for (let j = 0; j <= 6; j++) { const t = j / 6, q = rad * (0.14 + 0.86 * t), w = rad * (0.16 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)) * (t > 0.92 ? 0.5 : 1)), tw = lerp(1.05, 0.38, t), sk = rad * 0.22 * t * t, bn = i < bent ? t * t * rad * 0.28 : 0; P.push([[-Math.cos(tw) * w + sk, q, Math.sin(tw) * w + bn], [Math.cos(tw) * w + sk, q, -Math.sin(tw) * w + bn]]); }
    for (let j = 0; j < 6; j++) { const a = P[j], b = P[j + 1], cc = tint(c, 0.8 + 0.4 * (j / 6)); K.quad('kit', a[0], a[1], b[1], b[0], cc, su); K.quad('kit', a[1], a[0], b[0], b[1], tint(cc, 0.8), su); } }, 0, i / n * 6.283);
}

// A ship on her keel. z runs aft to bow, y 0 is the keel. `from`..`to` keeps
// only that part of her, open at the cut.
export function ship(K, r, { L = 180, W = 14, H = 18, T = 10, top = hex(0x22303a), red = REDLEAD, from = 0, to = 1, house = 0.1, cargo = 0.7, prop = true, bent = 0, weed = 0.5, plate = 5.5, name = null } = {}) {
  const at = (t) => {
    const qb = Math.max(0, (t - 0.76) / 0.24), qs = Math.max(0, (0.18 - t) / 0.18), kb = W * 0.88 * (1 - Math.pow(qb, 1.35)) * (1 - 0.94 * Math.pow(qs, 1.1)), wl = W * (1 - Math.pow(qb, 1.9)) * (1 - 0.62 * Math.pow(qs, 1.8)), dk = W * (1 - Math.pow(qb, 3.4)) * (1 - 0.16 * qs * qs), y0 = T * 0.94 * Math.pow(qs, 1.35), sh = 4.2 * Math.pow(qb, 1.4) + 1.4 * qs, Z = -L / 2 + t * L;
    const z = (y) => Z + qb * qb * (Math.pow(Math.max(0, y) / H, 1.3) * L * 0.055 - L * 0.012) - qs * qs * Math.max(0, (y - T) / H) * 6;
    const rows = [[0, y0], [kb, y0 + 0.02], [lerp(kb, wl, 0.72), y0 + (T - y0) * 0.24], [lerp(kb, wl, 0.94), y0 + (T - y0) * 0.55], [wl, T], [lerp(wl, dk, 0.3), T + (H - T) * 0.36], [lerp(wl, dk, 0.66), T + (H - T) * 0.7], [dk, H + sh]]; return rows.map(([x, y]) => [x, y, z(y)]);
  };
  const gv = [0, W * 0.88, W * 0.88 + 3.4, W * 0.88 + 6.4, W * 0.88 + 11]; gv.push(gv[4] + (H - T) * 0.36, gv[4] + (H - T) * 0.7, gv[4] + H - T); const N = Math.max(4, Math.round((to - from) * L / plate)), sec = [], hull = K.mats.plate ? 'plate' : 'kit'; for (let i = 0; i <= N; i++) sec.push(at(lerp(from, to, i / N))); const cut0 = from > 0.01, cut1 = to < 0.99;
  const colr = (j, i) => { const k = 0.78 + r() * 0.36; if (j < 4) return tint(mix(red, mix(ALGA, MUD, 0.4), weed * (j === 0 ? 0.8 : j === 1 ? 0.62 : j === 2 ? 0.34 : 0.16) + (r() < 0.12 ? 0.25 : 0)), k); void i; return tint(j === 4 ? mix(top, SCUM, 0.4) : r() < 0.07 ? mix(top, COL.rust, 0.6) : top, k); };
  for (let i = 0; i < N; i++) for (let j = 0; j < 7; j++) for (const s of [-1, 1]) { const f = (p) => [p[0] * s, p[1], p[2]], a = f(sec[i][j]), b = f(sec[i + 1][j]), d = f(sec[i + 1][j + 1]), e = f(sec[i][j + 1]), c = tint(colr(j, i), 1.35), u0 = a[2] / 24 + s * 0.31, u1 = b[2] / 24 + s * 0.31, v0 = -gv[j] / 24, v1 = -gv[j + 1] / 24; if (s > 0) K.quad(hull, b, a, e, d, c, S.paint, [[u1, -v0], [u0, -v0], [u0, -v1], [u1, -v1]]); else K.quad(hull, a, b, d, e, c, S.paint, [[u0, -v0], [u1, -v0], [u1, -v1], [u0, -v1]]); if ((cut0 && i < 4) || (cut1 && i > N - 5)) { const q = tint(COL.rust, 0.34 + r() * 0.16); if (s > 0) K.quad('kit', a, b, d, e, q, S.rust); else K.quad('kit', b, a, e, d, q, S.rust); } }
  // deck with a bulwark along it
  for (let i = 0; i < N; i++) { const a = sec[i][7], b = sec[i + 1][7]; K.quad('kit', [-a[0], a[1] - 0.05, a[2]], [-b[0], b[1] - 0.05, b[2]], [b[0], b[1] - 0.05, b[2]], [a[0], a[1] - 0.05, a[2]], tint(hex(0x5a3427), 0.7 + r() * 0.3), S.rust); for (const s of [-1, 1]) if (r() > 0.06) K.beam([a[0] * s, a[1] + 0.5, a[2]], [b[0] * s, b[1] + 0.5, b[2]], 0.14, { col: tint(top, 0.8), surf: S.rust, t2: 1.1 }); }
  const cross = (i, dir) => { // the open end: decks and frames, and dark behind them
    const s = sec[i], z0 = (y) => { const q = s.reduce((p, v) => (Math.abs(v[1] - y) < Math.abs(p[1] - y) ? v : p)); return q; }, bk = sec[clamp(i + dir * 3, 0, N)]; for (let j = 0; j < 7; j++) { const a = bk[j], b = bk[j + 1], c = tint(COL.rust, 0.2); const F = [[-a[0], a[1], a[2]], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [-b[0], b[1], b[2]]]; if (dir > 0) F.reverse(); K.quad('kit', F[0], F[1], F[2], F[3], c, S.rust); }
    for (const y of [1.6, H * 0.36, H * 0.68]) { const e = z0(y), w = e[0] * 0.97, d = 9 + r() * 7; K.box('kit', w * 2, 0.35, d, { y, z: e[2] + dir * (d / 2 + r() * 2), ...RUST }); for (let k = 0; k < 7; k++) if (r() < 0.75) K.beam([R(r, -w, w), y, e[2] + dir * 0.6], [R(r, -w, w), y - R(r, 0.6, 3), e[2] - dir * R(r, 0.2, 2.4)], 0.12, RUST); }
    for (let x = -W * 0.8; x <= W * 0.8; x += W * 0.32) K.beam([x, 1, s[3][2] + dir * 1.4], [x, H, s[7][2] + dir * 1.4], 0.4, RUST); for (let k = 0; k < 16; k++) { const sd = r() < 0.5 ? -1 : 1, j = 1 + Math.floor(r() * 6), p = s[j]; K.box('kit', 0.1, R(r, 0.8, 2.4), R(r, 1, 3), { x: p[0] * sd, y: p[1], z: p[2] - dir * R(r, 0.2, 1.2), ry: (r() - 0.5) * 0.7, rz: (r() - 0.5) * 0.4, col: tint(j < 4 ? red : top, 0.8), surf: S.rust }); }
  };
  if (cut0) cross(0, 1); if (cut1) cross(N, -1);
  if (!cut0) { const s = sec[0]; for (let j = 0; j < 7; j++) { const a = s[j], b = s[j + 1]; K.quad('kit', [a[0], a[1], a[2]], [-a[0], a[1], a[2]], [-b[0], b[1], b[2]], [b[0], b[1], b[2]], j < 4 ? tint(red, 0.8) : top, S.rust); } }
  if (!cut0 && prop) { const z = -L / 2 + 6.4; K.at(0, T * 0.4, z, 0, () => propeller(K, r, T * 0.4, 5, { bent }), 0, r()); K.beam([0, T * 0.4, z], [0, T * 0.44, z + 9], 1.5, { col: tint(red, 0.8), surf: S.rust, round: 10 }); K.box('kit', 0.9, T * 0.86, 4.6, { y: T * 0.02, z: z - 5.0, taper: 0.92, col: mix(red, ALGA, 0.3), surf: S.rust }); K.beam([0, T * 0.8, z - 4.2], [0, T * 1.2, z - 4.2], 0.8, { round: 8, ...RUST }); }
  if (!cut1) { K.lathe('kit', [[0.1, 0], [T * 0.2, T * 0.12], [T * 0.27, T * 0.4], [T * 0.27, T * 1.4]], 14, { y: T * 0.3, z: L * 0.5 + T * 0.12, rx: -Q, col: mix(red, ALGA, 0.25), surf: S.rust }); const b = at(0.93); for (const s of [-1, 1]) K.at(b[6][0] * s + s * 0.35, b[6][1] - 1.4, b[6][2], s * 1.15, () => { K.box('kit', 0.5, 4.4, 0.5, { y: -3.8, ...STEEL }); K.beam([-1.7, -2.4, 0.2], [0, -3.9, 0.2], 0.55, STEEL); K.beam([1.7, -2.4, 0.2], [0, -3.9, 0.2], 0.55, STEEL); K.lathe('kit', [[1.0, 0], [1.0, 0.5], [0.6, 0.6]], 10, { y: 0.3, z: -0.3, rx: Q, ...RUST }); }); }
  // wheelhouse block aft
  if (house && from < house && to > house + 0.05) { const z = -L / 2 + (house + 0.05) * L, wh = hex(0xb9b3a2), h = [0, 3.1, 6.1, 9.1, 12.1, 15.1]; h.forEach((y, i) => { const w = W * (i < 4 ? 1.62 : 1.3), d = i < 4 ? 13 : 10; K.box('kit', w, 2.9, d, { y: H + y, z, col: tint(wh, 0.8 + r() * 0.25), surf: S.paint }); K.box('kit', w + 1.1, 0.22, d + 1.6, { y: H + y + 2.85, z, col: tint(wh, 0.6), surf: S.rust }); for (const s of [-1, 1]) { const n = Math.floor(w / 2.5); for (let k = 0; k < n; k++) if (r() > 0.12) K.box('kit', i === 5 ? 1.9 : 1.0, 1.1, 0.12, { x: (k - (n - 1) / 2) * 2.4, y: H + y + 1.15, z: z + s * (d / 2 + 0.02), col: [0.02, 0.025, 0.03], surf: S.glass }); for (let k = 0; k < 4; k++) K.box('kit', 0.12, 1.1, 1, { x: s * (w / 2 + 0.02), y: H + y + 1.15, z: z + (k - 1.5) * 2.7, col: [0.02, 0.025, 0.03], surf: S.glass }); } });
    K.box('kit', W * 2.1, 2.6, 4.2, { y: H + 15.1, z: z + 3.6, col: wh, surf: S.paint }); K.box('kit', 5, 8, 5.5, { y: H + 12, z: z - 9, taper: 0.8, col: tint(REDLEAD, 1.1), surf: S.rust }); K.beam([0, H + 18, z], [0, H + 28, z], 0.7, RUST); K.beam([-3, H + 25, z], [3, H + 25, z], 0.3, RUST); K.box('kit', 5, 0.5, 0.4, { y: H + 26.5, z, ry: r() * 3, ...STEEL }); }
  // deck cargo, only the boxes that can be seen
  if (cargo) { const n = Math.floor(W * 1.86 / 2.5), t0 = Math.max(from + 0.03, house ? house + 0.13 : 0.06), t1 = Math.min(to - 0.03, 0.88); for (let z = -L / 2 + t0 * L + 6.5; z < -L / 2 + t1 * L - 6; z += 13.4) { const ht = Math.round(R(r, 2, 6) * (0.4 + cargo)); K.box('kit', W * 1.9, 1.3, 12.6, { y: H, z, col: tint(COL.rust, 0.8), surf: S.rust }); if (r() > cargo) continue; for (let x = 0; x < n; x++) { const hx = ht - (r() < 0.3 ? 1 + Math.floor(r() * 2) : 0); for (let y = 0; y < hx; y++) if (y >= hx - 1 || x === 0 || x === n - 1 || r() < 0.4) crate(K, r, { x: (x - (n - 1) / 2) * 2.5, y: H + 1.3 + y * 2.62, z, rz: y > 3 && r() < 0.1 ? 0.1 : 0 }); } } }
  void name; return at;
}
// pilot boat, launch, tug: 7 to 22 m
export function boat(K, r, { L = 11, col = hex(0xb0501c), cabin = true, tug = false } = {}) {
  const w = L * 0.15, h = L * 0.17, N = 9, sec = []; for (let i = 0; i <= N; i++) { const t = i / N, q = Math.max(0, (t - 0.55) / 0.45), b = w * (1 - Math.pow(q, 2.3)) * (0.86 + 0.14 * Math.min(1, t * 5)), sh = h * (1 + 0.55 * q * q); sec.push([[0, h * 0.5 * q * q * 0.6, 0], [b * 0.62, h * 0.3 + h * 0.3 * q, 0], [b, h * 0.62 + h * 0.2 * q, 0], [b * 1.04, sh, 0]].map(([x, y], j) => [x, y, -L / 2 + t * L * (0.93 + 0.07 * (j / 3))])); }
  for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) for (const s of [-1, 1]) { const f = (p) => [p[0] * s, p[1], p[2]], a = f(sec[i][j]), b = f(sec[i + 1][j]), d = f(sec[i + 1][j + 1]), e = f(sec[i][j + 1]), c = tint(j < 1 ? REDLEAD : j < 2 ? mix(REDLEAD, col, 0.5) : col, 0.8 + r() * 0.3); K.quad('kit', ...(s > 0 ? [b, a, e, d] : [a, b, d, e]), c, S.paint); if (j === 2) K.quad('kit', ...(s > 0 ? [a, b, d, e] : [b, a, e, d]), tint(c, 0.45), S.paint); }
  { const s = sec[0]; for (let j = 0; j < 3; j++) K.quad('kit', s[j], [-s[j][0], s[j][1], s[j][2]], [-s[j + 1][0], s[j + 1][1], s[j + 1][2]], s[j + 1], tint(col, 0.75), S.paint); } for (let i = 0; i < N; i++) { const a = sec[i][2], b = sec[i + 1][2]; K.quad('kit', [-a[0], a[1], a[2]], [-b[0], b[1], b[2]], b, a, tint(COL.wood, 0.8), S.wood); }
  if (cabin) { const y = h * 0.68, c = hex(0xc4bca8); K.box('kit', w * 1.35, L * 0.17, L * 0.3, { y, z: L * 0.03, taper: 0.9, col: c, surf: S.paint }); for (const s of [-1, 1]) for (const z of [-0.06, 0.03, 0.12]) K.box('kit', 0.08, L * 0.06, L * 0.06, { x: s * w * 0.65, y: y + L * 0.085, z: L * z, col: [0.02, 0.02, 0.025], surf: S.glass }); K.box('kit', w * 1.05, L * 0.06, 0.08, { y: y + L * 0.085, z: L * 0.178, col: [0.02, 0.02, 0.025], surf: S.glass }); K.box('kit', w * 1.5, 0.12, L * 0.36, { y: y + L * 0.17, z: L * 0.03, col: tint(c, 0.7), surf: S.rust }); K.beam([0, y + L * 0.17, 0], [0, y + L * 0.4, -L * 0.04], 0.1, RUST); }
  if (tug) { K.lathe('kit', [[L * 0.05, 0], [L * 0.045, L * 0.24]], 12, { y: h * 0.8, z: -L * 0.15, ...RUST }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) K.lathe('kit', [[0.3, 0], [0.62, 0.06], [0.62, 0.34], [0.3, 0.4]], 9, { x: s * (w * 1.06), y: h * 0.75, z: -L * 0.36 + i * L * 0.11, rz: s * -Q, col: COL.rubber, surf: S.rubber }); }
}
// channel buoy, 4 to 7 m of it, usually on its side
export function buoy(K, r, { s = 1, col = pick(r, [hex(0x8c2a1c), hex(0x2f5a3c), hex(0xa88a2c)]) } = {}) { const o = { col, surf: S.rust }; K.lathe('kit', [[0.4 * s, -2.6 * s], [0.5 * s, -0.5 * s], [1.75 * s, -0.25 * s], [1.85 * s, 0.7 * s], [1.6 * s, 0.95 * s], [0.6 * s, 1.0 * s]], 18, { ...o, col: tint(col, 0.8) }); for (let i = 0; i < 4; i++) { const a = i * Q + 0.4; K.beam([Math.cos(a) * 1.1 * s, 0.9 * s, Math.sin(a) * 1.1 * s], [Math.cos(a) * 0.35 * s, 3.7 * s, Math.sin(a) * 0.35 * s], 0.14 * s, o); } for (const y of [1.9, 2.9]) K.lathe('kit', [[(1.35 - y * 0.24) * s, 0], [(1.35 - y * 0.24) * s, 0.12 * s]], 10, { y: y * s, ...o, inner: true }); K.lathe('kit', [[0.42 * s, 0], [0.42 * s, 0.5 * s], [0.05, 0.75 * s]], 10, { y: 3.65 * s, col: hex(0x9a968a), surf: S.glass }); }
// a mooring post meant for ships
export function bollard(K, r, s = 1, col = null) { K.box('kit', 3.4 * s, 0.5 * s, 3.0 * s, { y: -0.2, col: tint(COL.concD, 0.9 + r() * 0.2) }); K.lathe('kit', [[1.0 * s, 0.2 * s], [0.78 * s, 0.6 * s], [0.72 * s, 1.5 * s], [1.25 * s, 1.85 * s], [1.3 * s, 2.2 * s], [0.9 * s, 2.5 * s], [0.05, 2.6 * s]], 18, { col: col || tint(COL.dark, 1.5), surf: S.rust }); for (let i = 0; i < 6; i++) K.cyl('kit', 0.12 * s, 0.12 * s, 0.22 * s, 6, { x: Math.cos(i * 1.047) * 1.3 * s, y: 0.28 * s, z: Math.sin(i * 1.047) * 1.2 * s, ...RUST }); }
export function chain(K, A, Bq, sag, t = 0.3, n = null) { const L = Math.hypot(Bq[0] - A[0], Bq[1] - A[1], Bq[2] - A[2]) + sag, m = n || Math.max(3, Math.round(L / (t * 3.2))); let p = A; for (let i = 1; i <= m; i++) { const u = i / m, q = [lerp(A[0], Bq[0], u), lerp(A[1], Bq[1], u) - Math.sin(u * Math.PI) * sag, lerp(A[2], Bq[2], u)]; K.beam(p, q, i % 2 ? t : t * 0.55, { ...RUST, t2: i % 2 ? t * 0.55 : t }); p = q; } }

// light that has dust to fall through: thin glowing slabs along the sun
export function shafts(z, list, { k = 0.16, col = 0xffe6b8 } = {}) {
  const P = [], A = [], I = []; for (const f of list) { const n = P.length / 3; f.forEach((v, i) => { P.push(...v); A.push(i % 4 === 0 || i % 4 === 3 ? 0 : 1, i % 4 < 2 ? 0 : 1); }); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: shared.time, uC: { value: new THREE.Color(col).multiplyScalar(k) } },
    vertexShader: 'attribute vec2 aU; varying vec2 vU; varying vec3 vW; varying float vD; void main(){ vU=aU; vW=(modelMatrix*vec4(position,1.)).xyz; vec4 mv=viewMatrix*vec4(vW,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying vec2 vU; varying vec3 vW; varying float vD; uniform float uT; uniform vec3 uC; float h(vec3 p){ p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); } float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); } void main(){ float a=smoothstep(0.,.3,vU.x)*smoothstep(1.,.7,vU.x)*smoothstep(1.,.35,vU.y)*(.45+.75*n(vW*.35+vec3(0.,-uT*.12,uT*.07))); a*=smoothstep(3.,14.,vD)*smoothstep(420.,160.,vD); gl_FragColor=vec4(uC*a,1.); }' });
  const me = new THREE.Mesh(g, m); me.renderOrder = 6; z.scene.add(me); z.t.disposables.push(g, m); return me;
}
void B;
