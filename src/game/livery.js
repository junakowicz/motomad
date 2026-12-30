import * as THREE from 'three';
import { Atlas, artOf, bare, loadPaint, paintArt, stamp } from './decals.js';
import { riderModel } from './rider.js';
import { loadRpg } from './rpg.js';

// ---------------------------------------------------------------------------
// Where paint lands on a rider and a machine. A picture is thrown onto the back
// along the chest, and onto the bodywork from both sides, and whatever is there
// catches it: leather, straps, steel plate, a cape. Every corner gets the place
// it has in the picture (aDec); the shader does the rest.
// ---------------------------------------------------------------------------
export const BACK = { y: -0.07, size: 0.34 }; // in the frame plate is bolted to: metres up the spine, and across
// the best flat stretch of each machine, seen from the side: z, y, across, and how far out bodywork begins
export const SIDE = {
  sport: { z: 0.125, y: 0.82, size: 0.15, x: 0.05 },
  cross: { z: 0.22, y: 0.74, size: 0.31, x: 0.1 },
  stroke: { z: 0.082, y: 0.708, size: 0.135, x: 0.04 },
  motard: { z: 0.12, y: 0.772, size: 0.115, x: 0.07 },
  akira: { z: 0.325, y: 0.7, size: 0.19, x: 0.07 },
  rat: { z: 0.3, y: 0.98, size: 0.18, x: 0.03 },
  bob: { z: 0.29, y: 0.89, size: 0.17, x: 0.03 },
  fat: { z: 0.22, y: 0.82, size: 0.26, x: 0.05 },
  board: { z: 0.24, y: 0.85, size: 0.16, x: 0.02 },
  saint: { z: 0.37, y: 0.83, size: 0.18, x: 0.02 },
  regent: { z: 0.68, y: 0.342, size: 0.31, x: 0.08 },
  fever: { z: -0.22, y: 0.35, size: 0.38, x: 0.08 },
  volt: { z: 0.73, y: 0.69, size: 0.33, x: 0.05 },
  milk: { z: 0.175, y: 0.797, size: 0.128, x: 0.06 },
  tissue: { z: 0.322, y: 0.712, size: 0.096, x: 0.034 },
  nature: { z: 0.225, y: 0.806, size: 0.142, x: 0.05 },
  ten: { z: -0.612, y: 0.695, size: 0.120, x: 0.09 },
};
const Q = 8192, lim = (v) => Math.max(-32767, Math.min(32767, Math.round(v * Q))), ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix4(), _r = new THREE.Matrix3();
const put = (g, fn) => { const P = g.attributes.position, N = g.attributes.normal, n = P.count, a = new Int16Array(n * 4); for (let i = 0; i < n; i++) { const [u, v, on, w] = fn(_p.fromBufferAttribute(P, i), _n.fromBufferAttribute(N, i), i); a[i * 4] = lim(u); a[i * 4 + 1] = lim(v); a[i * 4 + 2] = Math.round(on * Q); a[i * 4 + 3] = w; } g.setAttribute('aDec', new THREE.BufferAttribute(a, 4)); };

// toBack: from the geometry's own space into the frame of the back; on(i): how much of this corner belongs to the back
function throwBack(g, toBack, on) {
  if (g.attributes.aDec) return; _r.setFromMatrix4(toBack); const m = toBack.clone(), r = _r.clone();
  put(g, (p, n, i) => { const k = on ? on(i) : 1; p.applyMatrix4(m); n.applyMatrix3(r).normalize(); return [0.5 - p.x / BACK.size, 0.5 - (p.y - BACK.y) / BACK.size, k * ss(0.02, 0.3, -n.z), 0]; });
}
function throwSide(g, S) { if (!g.attributes.aDec) put(g, (p, n) => { const s = p.x > 0 ? 1 : -1; return [0.5 - (s * (p.z - S.z)) / S.size, 0.5 - (p.y - S.y) / S.size, ss(0.35, 0.6, s * n.x) * ss(S.x - 0.012, S.x + 0.012, s * p.x), 1]; }); }

const TORSO = ['spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'];
// back, bike: tiles of the atlas, or -1. Call it again after the armour has changed
export function wearTiles(pm, back = -1, bike = -1) {
  const r = pm.rider, D = riderModel(); for (const m of [r.suit.material, r.kitMesh.material, pm.mat]) m.userData.tile?.value.set(back, bike); pm.tiles = [back, bike];
  if (back >= 0) {
    r.back.updateMatrix(); const inv = _m.makeTranslation(r.J.spine_03.x, r.J.spine_03.y, r.J.spine_03.z).multiply(r.back.matrix).invert().clone(), ids = new Set(TORSO.map((b) => D.bi[b])), first = D.bones.length;
    const share = (g, extra) => { const I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array; return (i) => { let k = 0; for (let c = 0; c < 4; c++) { const b = I[i * 4 + c]; if (ids.has(b) || (b >= first && extra)) k += W[i * 4 + c] / 255; } return ss(0.35, 0.75, k); }; };
    for (const g of r.lods) throwBack(g, inv, share(g, false)); throwBack(r.kitMesh.geometry, inv, share(r.kitMesh.geometry, r.look?.wear?.some((w) => w[0] === 'cape')));
    for (const o of r.back.children) if (o.isMesh && o.geometry.attributes.aSurf && !o.geometry.attributes.aDec) { o.updateMatrix(); throwBack(o.geometry, o.matrix.clone(), null); }
  }
  if (bike >= 0 && pm.body) throwSide(pm.body.geometry, SIDE[pm.style] || SIDE.sport);
}

// what the twelve regulars and the strays have painted on their backs: always the same, like the rest of them
const MARK = { 'K. BLAZE': ['flame', 5], 'R. TORQUE': ['nut', 1], 'M. SLIDER': ['tread', 1], 'J. APEX': ['chevron', 3], 'D. NITRO': ['shell', 15], 'T. VULTURE': ['skull', 1], 'A. RAPTOR': ['claw', 4], 'S. COBRA': ['snake', 13], 'L. DUSTER': ['moon', 14], 'P. HAIRPIN': ['bones', 11], 'G. CHICANE': ['hand', 15], 'B. WOBBLE': ['heart', 1],
  'H. LANTERN': ['lantern', 3], 'C. MONSOON': ['drop', 8], 'E. BRAKE': ['rings', 1], 'U. TURN': ['eye', 15], 'F. MOULD': ['hand', 1], 'V. TENDON': ['eye', 8], 'A. BIT': ['chevron', 15] };

// a banner to hang on something: u, v across the cloth, from one tile whatever the material says
export function banner(g, tile, uv) { put(g, (p, n, i) => { const [u, v, on] = uv(p, i); return [u, v, on, 0]; }); const a = g.attributes.aDec.array; for (let i = 3; i < a.length; i += 4) a[i] = tile + 2; return g; }

export const inTeam = () => !!loadRpg().founded; // before that there is nobody to share a logo with
// Every picture one scene needs. who: 'me' or somebody who rides with you; team: the logo, once there is a team
export class Livery {
  // live: somebody is painting, so everybody keeps a tile of their own. Else equal pictures share one
  constructor({ px = 1024, team = inTeam(), paint = loadPaint(), live = false } = {}) { this.live = live; this.paint = paint; this.team = team; this.px = px; this.atlas = null; this.slots = {}; }
  get logo() { return this.team ? this.paint.logo : null; }
  sheet() { return (this.atlas ||= new Atlas(this.px).use()); }
  // one picture on one tile, and the same tile when it changes; -1 when there is nothing to see
  one(key, size, empty, fn) { if (empty) return -1; if (!this.live && key in this.slots) return this.slots[key]; const A = this.sheet(), t = (this.slots[key] ??= A.tile(size)); A.draw(t, fn); return t; }
  use() { this.atlas?.use(); }
  part(who, side, size) { const art = artOf(this.paint, who)[side]; return this.one(this.live ? `${who}/${side}` : JSON.stringify([art, size]), size, bare(art, this.logo), (g, n) => paintArt(g, n, art, this.logo)); }
  dress(pm, who = 'me', size = 1) { if (pm) wearTiles(pm, this.part(who, 'back', size), this.part(who, 'bike', size === 1 ? 0 : size)); return this; }
  // somebody who has come with paint of their own, from another computer
  guest(pm, key, paint, size = 1) { const L = paint.logo, put = (side, s) => { const art = artOf(paint, 'me')[side]; return this.one(`${key}/${side}`, s, bare(art, L), (g, n) => paintArt(g, n, art, L)); }; wearTiles(pm, put('back', size), put('bike', size === 1 ? 0 : size)); return this; }
  mark(pm, name) { const m = MARK[name]; if (m) wearTiles(pm, this.one(name, 0, false, (g, n) => stamp(g, n, [m[0], 0.5, 0.5, 0.86, 0, m[1], 0])), -1); return this; }
  flag() { return this.one('flag', 1, !this.logo, (g, n) => paintArt(g, n, { logo: 'big', items: [], ink: null }, this.logo, { worn: false })); }
  dispose() { this.atlas?.dispose(); this.atlas = null; this.slots = {}; }
}
