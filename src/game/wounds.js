import * as THREE from 'three';
import { shared } from './materials.js';
import { MOST, TYPES, clean, heal } from './scars.js';
import { Shreds } from './shreds.js';
import { forget, ready, strike, wipe } from './marks.js';
import { DIR, QUAD, RAW, four, half, linked, build, quads, slack, voxMat, wish } from './voxel.js';

// ---------------------------------------------------------------------------
// What a hit does to a body of cubes (voxel.js): they go where it landed, along the shot, and
// what is under them shows. Nothing here knows about life or armour: whoever calls says what
// happened, and what it looks like is worked out here. The inside is filled in at the first hit.
//
// In a scene, one Gore for everybody in it (harm.js has the one of a race):
//   const gore = new Gore(scene, { ground: (x, z) => y, eye: camera })   what flies off: shreds.js
//   gore.open(r)             while loading, for whoever is hit first: that hit costs nothing extra
//   gore.hit(r, { type, size, held, from, to, limb, alive, robot, vel, double })
//        type    one of TYPES: the five of weapons.js, an explosion, or a scrape from the road
//        size    1 for a pistol; 0.4 to 2.4
//        held    the armour took it: the plate is dented and chipped, and nobody bleeds
//        from,to in the world. Without `to` it lands somewhere likely, mostly the middle;
//                without `from` it comes from anywhere. limb: a bone, when that much is known
//        alive   false for the last hit. Whoever still has to ride keeps their bones
//        vel     how fast they are going, for what flies off. double: their far copy (lod.js)
//   gore.sever(r, joint, vel, double)   something comes off, near a wound if joint is left out
//   gore.update(dt)          every frame. At most two hits a frame are cut, the others wait
//   gore.clear(riders)       everybody whole again. gore.dispose()
//
// Wounds that last. A wound is ten small whole numbers, about 35 letters in a save:
//   [kind (+8 when the armour held), bone, x, y, z, way x, y, z, size, seed]
// and the same list gives the same wounds, on any body, at any cube size.
//   listOf(r)                the list, oldest first. A copy. At most 60
//   putOn(r, list)           puts them on, dry and cold. Bad entries are left out. How many fitted
//   heal(list, share)        a new list with that share (0 to 1) of it closed, the oldest first
//   clean(list)              the same list without what a damaged save made of it
//   mend(r)                  whole again; to show a healed list: mend(r); putOn(r, healed)
// In a race: game.harm.start(list) once the game is made and game.harm.list() at the end (harm.js).
// Nothing is stored here. With smooth bodies or wounds off nobody gets new ones, and a race gives
// back the list it was given.
// ---------------------------------------------------------------------------
export { TYPES, clean, heal }; // scars.js
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (a, b = 0) => { let h = Math.imul(a ^ 0x2545f491, 0x9e3779b1) ^ Math.imul(b + 77, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const TORSO = 0, HEAD = 1, CLOTH = 6, part = (n) => (/^(spine|pelvis|clavicle|neck)/.test(n) ? TORSO : n === 'head' ? HEAD : /^(upperarm|lowerarm|hand)/.test(n) ? (n.endsWith('l') ? 2 : 3) : /^(thigh|calf|foot)/.test(n) ? (n.endsWith('l') ? 4 : 5) : CLOTH);
const main = (a, b) => { let k = 0, w = -1; for (let i = 0; i < 32; i += 8) { const q = (b >>> i) & 255; if (q > w) { w = q; k = (a >>> i) & 255; } } return k; };

// colours as they are written down: square roots of light
const SKINLESS = [104, 22, 17], FLESH = [134, 31, 25], BONE = [206, 193, 164], GUTS = [122, 48, 54], BRAIN = [170, 124, 118], BLOOD = [98, 22, 17], OLD = [60, 25, 19], CHAR = [34, 29, 26], ASH = [150, 144, 134], GOO = [112, 118, 42], FROST = [184, 200, 208], FROZEN = [178, 126, 124], DIRT = [104, 88, 70], LINING = [44, 38, 33], METAL = [138, 134, 126], OIL = [20, 18, 17], STEEL = [92, 94, 96], BRASS = [150, 116, 58], WIRE = [126, 40, 30], DRY = [128, 114, 88]; // no blood: they are stuffed with old wool
const ICHOR = [72, 67, 30], INNARDS = [0, [66, 50, 34], [94, 88, 42], [58, 44, 30], [116, 109, 54], [116, 109, 54]]; // what a scorpion has instead
// bones, by their joints: how thick they are, metres
const BONES = [['pelvis', 'spine_01', 0.028], ['spine_01', 'spine_02', 0.026], ['spine_02', 'spine_03', 0.026], ['spine_03', 'neck_01', 0.025], ['neck_01', 'head', 0.022], ...['l', 'r'].flatMap((s) => [['spine_03', `upperarm_${s}`, 0.016], [`upperarm_${s}`, `lowerarm_${s}`, 0.02], [`lowerarm_${s}`, `hand_${s}`, 0.018], [`hand_${s}`, `knuckle_${s}`, 0.016], ['pelvis', `thigh_${s}`, 0.03], [`thigh_${s}`, `calf_${s}`, 0.026], [`calf_${s}`, `foot_${s}`, 0.022], [`foot_${s}`, `ball_${s}`, 0.018]])];

// ---- a body somebody has hurt -----------------------------------------------------------
// The first wound makes a working copy of the cubes and finds out what is flesh. S stays as it was: mending is putting it back
function open(v) {
  if (v.W) return v.W; const S = v.S, { G, nx, ny, nz, n } = S, cells = G.length, dy = nx, dz = nx * ny, many = Math.ceil(n * 1.5) + 512, more = (a) => { const b = new a.constructor(many * (a.length / n)); b.set(a); return b; };
  const W = (v.W = { cell: S.cell, x0: S.x0, y0: S.y0, z0: S.z0, nx, ny, nz, off: [1, -1, dy, -dy, dz, -dz], cs: [0, 1, dy, dy + 1, dz, dz + 1, dy + dz, dy + dz + 1], G: G.slice(), id: new Int32Array(cells), near: new Int32Array(cells), dep: new Uint8Array(cells), n, n0: n, room: many, at: more(new Int32Array(S.at)), si: more(S.si.subarray(0, n)), sw: more(S.sw.subarray(0, n)), nor: more(S.nor), col: more(S.col), surf: more(S.surf), dec: more(S.dec), airy: more(S.airy), raw: new Uint8Array(many), hot: new Uint8Array(many), kind: new Uint8Array(many), slot: new Int32Array(many * 6).fill(-1), F: new Int32Array(S.cap), nf: S.F.length, cap: S.cap, U: new Uint32Array(S.buf.array.buffer), buf: S.buf, flag: new Uint8Array(S.cap), dirty: [], run: [], hots: [], list: [], full: slack(S.F.length) - 60, cut: [] });
  W.pure = W.U.slice(0, (W.nf * 4 * RAW) / 4); W.F.set(S.F); for (let i = 0; i < W.nf; i++) W.slot[S.F[i]] = i;
  const X = v.r.frame, bones = v.r.skel.bones, B = W.dep, q = new Int32Array(cells); let h = 0, t = 0; W.reg = X ? X.reg : Uint8Array.from(bones, (b) => part(b.name)); // hair and capes hang on bones without a name. frame: an animal says itself what is where (brawl/pelt.js)
  W.only = -1; W.trunk = X ? X.trunk : TORSO; W.thick = X ? X.thick : 1; W.ichor = !!X?.ichor;
  for (let k = 0; k < n; k++) { const c = S.at[k]; W.id[c] = W.near[c] = k + 1; q[t++] = c; } while (h < t) { const c = q[h++], k = W.near[c]; for (let d = 0; d < 6; d++) { const p = c + W.off[d]; if (!G[p] && !W.near[p]) { W.near[p] = k; q[t++] = p; } } } // whose skin each bit of the inside moves with
  if (X) for (let c = 0; c < cells; c++) B[c] = G[c] === 2 ? 0 : 1; else {
  for (const e of S.skin) { const c = Math.abs(e); B[c] += e > 0 ? 255 : 1; } for (let r = 0; r < cells; r += nx) { let w = 0; for (let x = 0; x < nx; x++) { w = (w + B[r + x]) & 255; B[r + x] = w > 0 && w < 128 && G[r + x] !== 2 ? 1 : 0; } } }
  const J = (W.J = X ? {} : joints(v)), inv = 1 / S.cell, ox = S.x0 + 0.5, oy = S.y0 + 0.5, oz = S.z0 + 0.5, cellOf = (p) => V(p.x * inv - ox, p.y * inv - oy, p.z * inv - oz); W.cellOf = cellOf; const line = (a, b, r) => ({ a: cellOf(a), d: cellOf(b).sub(cellOf(a)), r: Math.max(r * inv, 0.66) }); W.seg = X ? X.seg.map((s) => line(...s)) : BONES.map(([a, b, r]) => line(J[a], J[b], r)); W.sk = X ? X.sk : [0.077, 0.12, 0.095]; W.skull = X ? X.skull && cellOf(X.skull) : cellOf(J.skull); W.rib = X ? X.rib && line(...X.rib) : line(J.spine_02, J.neck_01, 0); W.gut = X ? X.gut && line(...X.gut) : line(J.pelvis, J.spine_02, 0.12);
  const fill = (c, r, on) => { for (let z = Math.max(1, Math.ceil(c.z - r)); z <= Math.min(nz - 2, c.z + r); z++) for (let y = Math.max(1, Math.ceil(c.y - r)); y <= Math.min(ny - 2, c.y + r); y++) for (let x = Math.max(1, Math.ceil(c.x - r)); x <= Math.min(nx - 2, c.x + r); x++) { const i = x + y * dy + z * dz; if (G[i] !== 2 && on(x, y, z)) B[i] = 1; } };
  if (!X) fill(W.skull, 0.125 * inv, (x, y, z) => skullAt(W, x, y, z) < 1.12); for (const s of X ? [] : ['l', 'r']) for (const [a, b] of [['calf', 'foot'], ['foot', 'ball']]) { const A = cellOf(J[`${a}_${s}`]), D = cellOf(J[`${b}_${s}`]).sub(A), R = 0.042 * inv; fill(A.clone().addScaledVector(D, 0.5), D.length() / 2 + R, (x, y, z) => toSeg(A, D, x, y, z) < R); } // no suit goes down into a boot or up into a helmet
  h = t = 0; for (let c = 0; c < cells; c++) if (B[c]) { let d = 0; for (; d < 6; d++) if (!B[c + W.off[d]]) break; if (d < 6) q[t++] = c; else B[c] = 255; } while (h < t) { const c = q[h++], k = B[c]; for (let d = 0; d < 6; d++) { const p = c + W.off[d]; if (B[p] === 255) { B[p] = Math.min(254, k + 1); q[t++] = p; } } } // how deep under the skin
  return W;
}
const toSeg = (a, d, x, y, z) => { const ax = x - a.x, ay = y - a.y, az = z - a.z, t = clamp((ax * d.x + ay * d.y + az * d.z) / (d.x * d.x + d.y * d.y + d.z * d.z || 1), 0, 1); return Math.hypot(ax - d.x * t, ay - d.y * t, az - d.z * t); };
const skullAt = (W, x, y, z) => { if (!W.skull) return 9; const c = W.cell, K = W.sk, a = ((x - W.skull.x) * c) / K[0], b = ((y - W.skull.y) * c) / K[1], d = ((z - W.skull.z) * c) / K[2]; return Math.sqrt(a * a + b * b + d * d); };
// where the joints are in the pose the cubes were laid in
function joints(v) { const r = v.r, J = {}, bones = r.skel.bones; for (const n in r.J) J[n] = r.J[n].clone(); J.skull = r.head ? r.J.head.clone().add(r.head.position) : V(0, 1.432, 0.224); if (v.refs) { const of = (n) => bones.findIndex((b) => b.name === n), M = (n) => v.refs[of(n)]; for (const n in J) { const b = { ball_l: 'foot_l', ball_r: 'foot_r', knuckle_l: 'hand_l', knuckle_r: 'hand_r', headTop: 'head', skull: 'head' }[n] || n; if (of(b) >= 0) J[n].applyMatrix4(M(b)); } } return J; }

// ---- cubes come and go --------------------------------------------------------------------
const GOT = { c: [0, 0, 0], rough: 0.9, metal: 0, raw: 0, kind: 0 };
// what is inside at a cell: 0 what the gear is stuffed with, 1 under the skin, 2 flesh, 3 bone, 4 guts, 5 brain, 6 works, 7 a strut
function inside(W, c) {
  const z = (c / (W.nx * W.ny)) | 0, y = ((c - z * W.nx * W.ny) / W.nx) | 0, x = c % W.nx, d = W.dep[c]; if (!d) return 0; const deep = ((d - 0.5) * W.cell) / W.thick, hide = W.trunk !== TORSO; if (W.robot) { for (const s of W.seg) if (toSeg(s.a, s.d, x, y, z) < s.r) return 7; return d < 2 ? 0 : 6; }
  const k = skullAt(W, x, y, z); if (k < 1.12) return k > 0.98 ? 1 : k > 0.76 ? 3 : 5; for (const s of W.seg) if (toSeg(s.a, s.d, x, y, z) < s.r) return 3; if (d < 2) return hide ? 1 : 0; const g = W.reg[main(W.si[W.near[c] - 1], W.sw[W.near[c] - 1])] === W.trunk;
  if (g && W.rib && deep > 0.022 && deep < 0.055) { const { a, d: D } = W.rib, l = D.length(), t = ((x - a.x) * D.x + (y - a.y) * D.y + (z - a.z) * D.z) / l; if (t > 0 && t < l && ((t * W.cell) / (0.052 * W.thick)) % 1 < 0.45) return 3; } // ribs
  if (g && W.gut && deep > 0.05 && toSeg(W.gut.a, W.gut.d, x, y, z) < W.gut.r) return 4; return deep < 0.03 ? 1 : 2;
}
function stuff(W, c, kind, how) {
  const o = GOT, h = hash(c, 5), T = kind === 0 ? LINING : kind === 7 ? STEEL : kind === 6 ? (h < 0.5 ? STEEL : h < 0.72 ? OIL : h < 0.86 ? BRASS : WIRE) : how.dry ? DRY : W.ichor ? INNARDS[kind] : kind === 1 ? SKINLESS : kind === 2 ? FLESH : kind === 3 ? BONE : kind === 4 ? GUTS : BRAIN, l = 0.86 + 0.26 * hash(c, 9);
  for (let i = 0; i < 3; i++) o.c[i] = T[i] * l; o.metal = kind > 5 ? 0.7 : 0; o.rough = kind === 0 ? 0.95 : kind > 5 ? 0.5 : kind === 3 ? 0.62 : how.dry ? 0.9 : 0.42; o.raw = kind === 0 ? 0.6 : 1; o.kind = kind; return o;
}
const touch = (W, i, f) => { if (!W.flag[i]) W.dirty.push(i); W.flag[i] |= f; }; // 1 send, 2 paint, 4 write anew
function bigger(W, what) {
  if (what === 'n') { W.room = Math.ceil(W.room * 1.5); for (const k of ['at', 'si', 'sw', 'nor', 'col', 'surf', 'dec', 'airy', 'raw', 'hot', 'kind', 'slot']) { const m = k === 'nor' ? 3 : k === 'slot' ? 6 : 1, b = new W[k].constructor(W.room * m); if (k === 'slot') b.fill(-1); b.set(W[k]); W[k] = b; } return; }
  W.cap = Math.ceil(W.cap * 1.3); const F = new Int32Array(W.cap), f = new Uint8Array(W.cap), U = new Uint32Array(W.cap * RAW); F.set(W.F); f.set(W.flag); U.set(W.U); W.F = F; W.flag = f; W.U = U; W.fresh = true; // the buffer is too small: a new one goes to the graphics card
}
function put(W, f) { if (W.slot[f] >= 0) return; if (W.nf >= W.cap) bigger(W); const i = W.nf++; W.F[i] = f; W.slot[f] = i; touch(W, i, 4); }
function drop(W, f) { const i = W.slot[f]; if (i < 0) return; W.slot[f] = -1; const l = --W.nf; if (i === l) return; W.U.copyWithin(i * RAW, l * RAW, (l + 1) * RAW); W.F[i] = W.F[l]; W.slot[W.F[i]] = i; touch(W, i, 1 | (W.flag[l] & 6)); }
const around = { s: 0, x: 0, y: 0, z: 0 }, airs = (W, c) => { const G = W.G, dy = W.nx, dz = dy * W.ny, o = around; o.s = o.x = o.y = o.z = 0; for (let z = -1; z < 2; z++) for (let y = -1; y < 2; y++) { const q = c + y * dy + z * dz, a = +(G[q - 1] === 2), b = +(G[q] === 2), d = +(G[q + 1] === 2), f = a + b + d; o.s += f; o.x += d - a; o.y += f * y; o.z += f * z; } return o; };
function look(W, k, keep) { const o = airs(W, W.at[k]), l = Math.hypot(o.x, o.y, o.z) || 1, q = k * 3; let x = W.nor[q] * keep + (o.x / l) * (1 - keep), y = W.nor[q + 1] * keep + (o.y / l) * (1 - keep), z = W.nor[q + 2] * keep + (o.z / l) * (1 - keep); const m = Math.hypot(x, y, z) || 1; W.nor[q] = x / m; W.nor[q + 1] = y / m; W.nor[q + 2] = z / m; W.airy[k] = 1 - clamp((10 - o.s) / 9, 0, 1) * 0.5; }
function born(W, c, how) {
  if (W.n >= W.room) bigger(W, 'n'); const k = W.n++, m = W.near[c] - 1, o = stuff(W, c, how.held ? 0 : inside(W, c), how); W.at[k] = c; W.id[c] = k + 1; W.G[c] = 1; W.si[k] = W.si[m]; W.sw[k] = W.sw[m]; W.dec[k] = 0; W.nor[k * 3] = W.nor[k * 3 + 1] = W.nor[k * 3 + 2] = 0; look(W, k, 0);
  W.col[k] = four(o.c[0], o.c[1], o.c[2], 0); W.surf[k] = four(o.rough * 255, o.metal * 255, 0, 0); W.raw[k] = o.raw * 255; W.hot[k] = 0; W.kind[k] = o.kind; how.new?.push(k); return k;
}
// takes cells out: what was behind them is seen now
function take(W, gone, how) {
  const { G, id, off } = W; if (how.lost) { const every = Math.ceil(gone.length / 400); for (let i = 0; i < gone.length; i += every) { const c = gone[i], k = id[c] - 1; let q = k >= 0 ? W.col[k] : 0; if (k < 0) { const o = stuff(W, c, how.held ? 0 : inside(W, c), how); q = four(o.c[0], o.c[1], o.c[2], 0); } how.lost.push(c, q); } }
  for (const c of gone) G[c] = 2;
  for (const c of gone) { const k = id[c] - 1; if (k >= 0) for (let d = 0; d < 6; d++) drop(W, k * 6 + d); }
  for (const c of gone) for (let d = 0; d < 6; d++) { const q = c + off[d]; if (G[q] === 2) continue; let k = id[q] - 1; if (G[q] === 0) k = born(W, q, how); else if (k < W.n0 && !W.raw[k]) look(W, k, 0.6); put(W, k * 6 + (d ^ 1)); }
}
function paint(W, k, to, a, rough = -1, raw = -1) { if (a <= 0) return; if (a > 1) a = 1; const c = W.col[k]; W.col[k] = four((c & 255) + (to[0] - (c & 255)) * a, ((c >>> 8) & 255) + (to[1] - ((c >>> 8) & 255)) * a, ((c >>> 16) & 255) + (to[2] - ((c >>> 16) & 255)) * a, 0); const s = W.surf[k]; W.surf[k] = four(rough < 0 ? s & 255 : (s & 255) + (rough * 255 - (s & 255)) * a, ((s >>> 8) & 255) * (1 - a), ((s >>> 16) & 255) * (1 - a), (s >>> 24) * (1 - a)); if (raw >= 0) W.raw[k] = Math.max(W.raw[k], raw * 255 * a); if (W.dec[k] && a > 0.5) W.dec[k] = 0; again(W, k); }
const again = (W, k) => { for (let d = 0; d < 6; d++) { const i = W.slot[k * 6 + d]; if (i >= 0) touch(W, i, 2); } };

// ---- to the graphics card -------------------------------------------------------------------
function write(W, i, all) {
  const f = W.F[i], k = (f / 6) | 0, d = f - k * 6, D = DIR[d], c = W.at[k], U = W.U, q = k * 3; let a = W.nor[q], b = W.nor[q + 1], e = W.nor[q + 2], o = i * RAW; if (a * D[0] + b * D[1] + e * D[2] < -0.35) { a = -a; b = -b; e = -e; } a = a * 0.8 + D[0] * 0.24; b = b * 0.8 + D[1] * 0.24; e = e * 0.8 + D[2] * 0.24;
  const l = 127.5 / Math.sqrt(a * a + b * b + e * e), N = four(a * l + 127.5, b * l + 127.5, e * l + 127.5, W.raw[k]), C = W.col[k], ao = Math.sqrt(W.airy[k]), col = four((C & 255) * ao, ((C >>> 8) & 255) * ao, ((C >>> 16) & 255) * ao, W.hot[k]), dz = W.nx * W.ny, z = (c / dz) | 0, y = ((c - z * dz) / W.nx) | 0, x = c % W.nx, Q = QUAD[d];
  for (let j = 0; j < 4; j++, o += 7) { U[o + 1] = N; U[o + 2] = col; U[o + 5] = W.surf[k]; U[o + 6] = W.dec[k]; if (!all) continue; const h = Q[j], key = c + W.cs[h]; let w = k; for (let s = 0; s < 8; s++) { const m = W.id[key - W.cs[s]] - 1; if (m >= 0 && m < w) w = m; } if (w !== k && !linked(W, k, w)) w = k; U[o] = four(x + (h & 1), y + ((h >> 1) & 1), z + (h >> 2), h | (d << 3)); U[o + 3] = W.si[w]; U[o + 4] = W.sw[w]; }
}
function send(v, tell = true) { // tell: the far copies (lod.js) have to know as well
  const W = v.W, D = Int32Array.from(W.dirty).sort(); W.dirty.length = 0; if (tell) v.rev++; const g = v.geometry; let a = -1, b = -1; const R = []; for (const i of D) { const f = W.flag[i]; W.flag[i] = 0; if (i >= W.nf) continue; if (f & 6) write(W, i, f & 4); if (a >= 0 && i - b < 24) b = i; else { if (a >= 0) R.push([a, b]); a = b = i; } } if (a >= 0) R.push([a, b]);
  if (W.fresh) { W.fresh = false; const ib = (W.buf = new THREE.InterleavedBuffer(new Uint8Array(W.U.buffer), RAW)); for (const k in g.attributes) { const o = g.attributes[k]; g.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, o.itemSize, o.offset, o.normalized)); } g.setIndex(quads(W.cap)); }
  else if (R.length) { const B = W.buf; if (R.length > 40) { B.addUpdateRange(R[0][0] * 4 * RAW, (b - R[0][0] + 1) * 4 * RAW); } else for (const [p, q] of R) B.addUpdateRange(p * 4 * RAW, (q - p + 1) * 4 * RAW); B.needsUpdate = true; } g.setDrawRange(0, W.nf * 6);
}

// ---- the kinds of harm ------------------------------------------------------------------------
const E = { c: 0, k: 0, x: 0, y: 0, z: 0, i: V() }; // where it went in: the cell, its cube, the way into the body
const same = (a, b) => a === b || a === CLOTH || b === CLOTH || a === TORSO || b === TORSO;
// every cube round a place, with how far away it is in metres. only: an animal's parts lie next to each other in the grid and have nothing to do with one another
function ball(W, at, R, fn) { const r = R / W.cell, { nx, ny, nz } = W, dz = nx * ny; for (let z = Math.max(1, Math.ceil(at.z - r)); z <= Math.min(nz - 2, at.z + r); z++) for (let y = Math.max(1, Math.ceil(at.y - r)); y <= Math.min(ny - 2, at.y + r); y++) for (let x = Math.max(1, Math.ceil(at.x - r)); x <= Math.min(nx - 2, at.x + r); x++) { const c = x + y * nx + z * dz, g = W.G[c]; if (g === 2 || (W.only >= 0 && mine(W, (g === 1 ? W.id[c] : W.near[c]) - 1) !== W.only)) continue; const a = x - at.x, b = y - at.y, e = z - at.z, d = a * a + b * b + e * e; if (d <= r * r) fn(c, Math.sqrt(d) * W.cell, g, a, b, e); } }
const mine = (W, k) => W.reg[main(W.si[k], W.sw[k])];
const spare = (W, c, how) => how.alive && W.G[c] !== 2 && (W.G[c] === 1 ? W.kind[W.id[c] - 1] === 3 || W.kind[W.id[c] - 1] === 7 : [3, 7].includes(inside(W, c))); // the living keep their bones
// a dent that follows the surface: r wide, deep in the middle
function dent(W, at, into, r, deep, how, rag = 0.5) { const gone = [], c = W.cell; ball(W, at, Math.max(r, deep) + c, (q, d, g, a, b, e) => { const w = a * into.x + b * into.y + e * into.z, p = Math.sqrt(Math.max(0, a * a + b * b + e * e - w * w)) * c, h = hash(q, how.seed) - 0.5; if (w * c > deep * (1 - (p / r) ** 2) + h * c * rag || p + h * c * rag > r) return; if (g === 1 && !same(mine(W, W.id[q] - 1), how.reg)) return; if (!spare(W, q, how)) gone.push(q); }); take(W, gone, how); return gone; }
// straight through, until the air on the other side or until it is spent. Returns where it came out, if it did
function bore(W, from, dir, r, far, how) {
  const gone = [], put1 = new Set(), rad = Math.ceil(r / W.cell), p = from.clone(), { nx, ny, nz } = W, dz = nx * ny; let out = null, n = 0; const steps = Math.ceil((far / W.cell) * 1.6); for (let i = 0; i < steps; i++) { p.addScaledVector(dir, 0.625); const x = Math.round(p.x), y = Math.round(p.y), z = Math.round(p.z); if (x < 1 || y < 1 || z < 1 || x > nx - 2 || y > ny - 2 || z > nz - 2) break; const c = x + y * nx + z * dz, g = W.G[c]; if (g === 2) { if (++n > 1) { out = out || p.clone(); break; } if (n === 1) out = p.clone(); continue; } if (n) { n = 0; out = null; } if (g === 1 && !same(mine(W, W.id[c] - 1), how.reg)) { out = p.clone(); break; }
    for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) for (let e = -rad; e <= rad; e++) { const q = c + e + b * nx + a * dz; if (W.G[q] === 2 || put1.has(q)) continue; const ex = x + e - p.x, ey = y + b - p.y, ez = z + a - p.z, w = ex * dir.x + ey * dir.y + ez * dir.z, d = Math.sqrt(Math.max(0, ex * ex + ey * ey + ez * ez - w * w)); if (q !== c && d * W.cell > r * (0.8 + 0.4 * hash(q, how.seed))) continue; if (W.G[q] === 1 && !same(mine(W, W.id[q] - 1), how.reg)) continue; if (spare(W, q, how)) continue; put1.add(q); gone.push(q); } }
  take(W, gone, how); return out;
}
// from cube to cube over the skin: which way next
function step26(W, k, way, wild, seed, been) { const c = W.at[k], dz = W.nx * W.ny; let best = -1, s = 0.12; for (let z = -1; z < 2; z++) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { if (!x && !y && !z) continue; const q = c + x + y * W.nx + z * dz; if (W.G[q] !== 1) continue; const m = W.id[q] - 1; if (been?.has(m) || !same(mine(W, m), mine(W, k)) || airs(W, q).s < 2) continue; const v = (x * way.x + y * way.y + z * way.z) / Math.hypot(x, y, z) + wild * (hash(q, seed) - 0.5); if (v > s) { s = v; best = m; } } return best; }
const DOWN = V(0, -1, -0.3).normalize();
function drip(W, k, len, what, how) { const run = { k, n: Math.max(1, Math.round(len / W.cell)), i: 0, what, seed: how.seed + k, been: new Set([k]), t: hash(k, 3) * 0.4, eat: what === GOO && !how.held, how }; if (how.fresh) W.run.push(run); else while (flow(W, run)); }
function flow(W, r) { if (r.i >= r.n) return false; const k = step26(W, r.k, DOWN, 0.5, r.seed + r.i, r.been); if (k < 0) return false; r.been.add(k); r.k = k; r.i++; paint(W, k, r.what, 0.92 - 0.4 * (r.i / r.n), r.what === GOO ? 0.4 : 0.45, 0.7); return true; }
function branch(W, k, way, n, seed, fn) { const been = new Set([k]), w = way.clone(); for (let i = 0; i < n; i++) { const m = step26(W, k, w, 1.5, seed + i * 13, been); if (m < 0) return k; been.add(m); fn(m, i / n, i); k = m; } return k; }
const heat = (W, k, blue) => { W.hot[k] = (blue ? 128 : 0) | Math.max(1, (Math.floor(shared.time.value * 2) - (hash(k, 21) * (blue ? 2 : 11)) | 0) & 127); W.hots.push(k); again(W, k); };
const lum = (c) => 0.3 * (c & 255) + 0.6 * ((c >>> 8) & 255) + 0.1 * ((c >>> 16) & 255);

const HARM = {
  kinetic(W, e, dir, s, how) {
    const at = V(e.x, e.y, e.z), h = how.seed; if (how.held) { dent(W, at, e.i, 0.028 * s, 0.016, how); ball(W, at, 0.085 * s, (c, d, g) => { if (g !== 1) return; const k = W.id[c] - 1; if (d < 0.05 * s && hash(c, h) < 0.75) { paint(W, k, METAL, 0.7, 0.45, 0.6); W.surf[k] = (W.surf[k] & 0xffff00ff) | (170 << 8); } else paint(W, k, CHAR, 0.55 * (1 - d / (0.085 * s)) * hash(c, h + 1), 0.8); }); return; }
    dent(W, at, e.i, 0.031 * s, 0.022, how); const out = bore(W, at, dir, 0.017 * s, 0.26 + 0.14 * s, how); blot(W, at, 0.085 * s, BLOOD, how); if (out) { dent(W, out, dir.clone().negate(), 0.045 * s, 0.03, how, 0.9); blot(W, out, 0.12 * s, BLOOD, how); spill(W, out, 3, 0.1, 0.3, BLOOD, how); how.out = out; } spill(W, at, 2 + (h % 3), 0.08, 0.26, BLOOD, how);
  },
  // burnt through in the middle, raw round that, char at the edge. A plate only blisters: scorched, with bare metal where the paint came off. No embers: a glow that dies down looks like a wound that closes
  incendiary(W, e, dir, s, how) {
    const at = V(e.x, e.y, e.z), h = how.seed, R = 0.185 * s, deep = (c, d) => ss(1, 0.35, d / R + (lump(W, c, h) - 0.5) * 0.7); if (!how.held) dent(W, at, e.i, 0.05 * s, 0.026, how, 0.9);
    const pits = []; ball(W, at, R * 0.7, (c, d, g) => { if (g === 1 && hash(c, h + 4) < (how.held ? 0.1 : 0.2) && same(mine(W, W.id[c] - 1), how.reg) && !spare(W, c, how) && airs(W, c).s > 5) pits.push(c); }); take(W, pits, how);
    const raw = how.oil ? STEEL : how.dry ? DRY : W.ichor ? INNARDS[2] : how.old ? OLD : SKINLESS, wet = how.oil ? OIL : how.dry ? LINING : W.ichor ? ICHOR : how.old ? OLD : BLOOD;
    ball(W, at, R, (c, d, g) => { if (g !== 1) return; const k = W.id[c] - 1; if (!same(mine(W, k), how.reg)) return; const a = deep(c, d), q = hash(c, h + 5); if (a <= 0) return;
      if (how.held) { if (a > 0.45 && q < 0.4) { paint(W, k, METAL, 0.75, 0.5, 0.6); W.surf[k] = (W.surf[k] & 0xffff00ff) | (150 << 8); } else paint(W, k, q > 0.8 ? [92, 58, 34] : CHAR, a, 0.95, 0.8 * a); }
      else if (a > 0.62 && q < 0.72) paint(W, k, q < 0.26 ? wet : raw, 0.92, 0.45, 0.9); else paint(W, k, CHAR, a * 1.15, 0.95, 0.9 * a);
      if (a > 0.3 && a < 0.62 && hash(c, h + 2) < 0.34 * a) paint(W, k, ASH, 0.35, 0.95); });
  },
  shock(W, e, dir, s, how) {
    const at = V(e.x, e.y, e.z), h = how.seed; dent(W, at, e.i, 0.026 * s, how.held ? 0.016 : 0.034, how); ball(W, at, 0.07 * s, (c, d, g) => { if (g === 1) paint(W, W.id[c] - 1, CHAR, 1.1 - d / (0.07 * s), 0.9, 0.8); });
    const u = V(0, 1, 0).cross(e.i); if (u.lengthSq() < 0.01) u.set(1, 0, 0); u.normalize(); const w = V().crossVectors(e.i, u), N = 6, len = Math.round((0.2 * s) / W.cell) + 2, k0 = nearest(W, at); if (k0 < 0) return; const line = (k, t) => { const pale = lum(W.col[k]) < 84; paint(W, k, pale ? ASH : CHAR, 0.85 - 0.3 * t, 0.9, 0.9); if (how.fresh && t < 0.8) heat(W, k, true); };
    for (let i = 0; i < N; i++) { const a = ((i + hash(i, h) * 0.8) / N) * 6.283, way = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)), mid = branch(W, k0, way, Math.round(len * (0.5 + 0.5 * hash(i, h + 1))), h * 7 + i, line); if (mid !== k0) branch(W, mid, way.applyAxisAngle(e.i, hash(i, h + 2) < 0.5 ? 0.8 : -0.8), Math.round(len * 0.45), h * 11 + i, (k, t) => line(k, 0.4 + t * 0.6)); }
  },
  corrosive(W, e, dir, s, how) {
    const at = V(e.x, e.y, e.z), h = how.seed, R = 0.13 * s; dent(W, at, e.i, 0.058 * s, how.held ? 0.018 : 0.034, how, 1.1); const pits = []; ball(W, at, R * 0.95, (c, d, g) => { if (g === 1 && d > 0.05 * s && hash(c, h + 4) < 0.16 && same(mine(W, W.id[c] - 1), how.reg) && !spare(W, c, how) && airs(W, c).s > 5) pits.push(c); }); take(W, pits, how);
    ball(W, at, R, (c, d, g) => { if (g !== 1) return; const k = W.id[c] - 1, n = lump(W, c, h), a = ss(1, 0.4, d / R + (n - 0.5) * 0.8); paint(W, k, [104, 84, 44], a * 0.5, 0.5, a * 0.5); if (hash(c, h + 1) < 0.62 * a) paint(W, k, GOO, 0.75, 0.32, 0.8); }); spill(W, at, 4 + (h % 3), 0.1, 0.3, GOO, how);
  },
  cryo(W, e, dir, s, how) {
    const at = V(e.x, e.y, e.z), h = how.seed, R = 0.17 * s; how.new = []; if (!how.held) dent(W, at, e.i, 0.036 * s, 0.03, how, 0.4); const u = V(0.3, 1, 0.2).cross(e.i).normalize(), w = V().crossVectors(e.i, u), k0 = nearest(W, at), crack = []; if (k0 >= 0) for (let i = 0; i < 4; i++) { const a = i * 1.57 + hash(i, h) * 1.1; branch(W, k0, u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)), Math.round((0.13 * s) / W.cell) + 1, h + i * 31, (k) => { const c = W.at[k]; if (!spare(W, c, how)) crack.push(c); }); } take(W, [...new Set(crack)], how);
    for (const k of how.new) paint(W, k, how.held ? CHAR : FROZEN, W.kind[k] ? 0.75 : 0.3, 0.4, 0.8); how.new = null; ball(W, at, R, (c, d, g) => { if (g !== 1) return; const k = W.id[c] - 1; if (!same(mine(W, k), how.reg) || k >= W.n0) return; const n = lump(W, c, h), a = ss(1, 0.3, d / R + (n - 0.5) * 0.8); paint(W, k, FROST, a * (0.55 + 0.5 * hash(c, h)), 0.4, 0.9 * a); });
  },
  explosion(W, e, dir, s, how) {
    const at = V(e.x, e.y, e.z), h = how.seed, R = 0.2 * s; if (how.held) { const pits = []; ball(W, at, 0.13 * s, (c, d, g) => { if (g === 1 && hash(c, h) < 0.3 && airs(W, c).s > 5) pits.push(c); }); take(W, pits, how); } else dent(W, at, e.i, 0.085 * s, 0.05 * s, how, 1.6);
    ball(W, at, R, (c, d, g) => { if (g !== 1) return; const k = W.id[c] - 1; if (!same(mine(W, k), how.reg)) return; const n = lump(W, c, h), a = ss(1, 0.25, d / R + (n - 0.5) * 0.8); paint(W, k, CHAR, a * (W.kind[k] ? 0.35 : 0.95), 0.9, 0.7 * a); if (!how.held && !how.dry && hash(c, h + 3) < 0.4 * a) paint(W, k, how.oil ? OIL : W.ichor ? ICHOR : how.old ? OLD : BLOOD, 0.7, 0.45, 0.8); }); if (!how.held) spill(W, at, 4, 0.08, 0.26, BLOOD, how);
  },
  scrape(W, e, dir, s, how) {
    const at = V(e.x, e.y, e.z), h = how.seed, R = 0.085 * s, gone = []; ball(W, at, R, (c, d, g) => { if (g === 1 && !W.kind[W.id[c] - 1] && lump(W, c, h) > 0.42 + 0.4 * (d / R) && airs(W, c).s > 5 && !spare(W, c, how)) gone.push(c); }); how.new = []; take(W, gone, how); for (const k of how.new) paint(W, k, how.held || how.dry || W.ichor ? DIRT : SKINLESS, 0.45, 0.7, 0.5); how.new = null; ball(W, at, R * 1.5, (c, d, g) => { if (g === 1) paint(W, W.id[c] - 1, DIRT, (1 - d / (R * 1.5)) * 0.8 * hash(c, h + 1), 0.95, 0.4); });
  },
};
const lump = (W, c, h) => { const dz = W.nx * W.ny, z = (c / dz) | 0, y = ((c - z * dz) / W.nx) | 0, x = c % W.nx, m = W.cell > 0.02 ? 2 : 3; return 0.6 * hash(((x / m) | 0) + ((y / m) | 0) * 91 + ((z / m) | 0) * 8191, h) + 0.4 * hash(c, h + 7); };
const blot = (W, at, R, what, how) => { if (how.dry) return; const T = how.oil ? OIL : W.ichor ? ICHOR : how.old ? OLD : what; ball(W, at, R, (c, d, g) => { if (g !== 1) return; const k = W.id[c] - 1, b = W.kind[k]; const a = (1 - d / R) * 1.5 - hash(c, how.seed + 6) * 0.75; if (a > 0) paint(W, k, T, b === 3 ? a * 0.4 : a, 0.42, 0.8 * a); }); };
const nearest = (W, at) => { let b = 1e9, k = -1; ball(W, at, W.cell * 3.2, (c, d, g) => { if (g === 1 && d < b && airs(W, c).s > 3) { b = d; k = W.id[c] - 1; } }); return k; };
function spill(W, at, n, a, b, what, how) { if (how.dry && what !== GOO) return; const T = what === GOO ? GOO : how.oil ? OIL : W.ichor ? ICHOR : how.old ? OLD : what, L = []; ball(W, at, 0.05 + W.cell, (c, d, g, x, y, z) => { if (g === 1 && airs(W, c).s > 5) L.push([y + hash(c, how.seed) * 2, W.id[c] - 1]); }); L.sort((p, q) => p[0] - q[0]); for (let i = 0; i < n && L.length; i++) { const k = L[Math.min(L.length - 1, i * 2)][1]; paint(W, k, T, 0.9, 0.42, 0.8); drip(W, k, a + (b - a) * hash(i, how.seed + 8), T, how); } }

// ---- where it lands ---------------------------------------------------------------------------
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _w = V(), _one = V(1, 1, 1), _q = new THREE.Quaternion(), LIMBS = [['pelvis', 'spine_02', 0.13, 3], ['spine_02', 'neck_01', 0.15, 6], ['head', null, 0.13, 1.4], ...['l', 'r'].flatMap((s) => [[`upperarm_${s}`, `lowerarm_${s}`, 0.06, 1.3], [`lowerarm_${s}`, `hand_${s}`, 0.05, 1], [`thigh_${s}`, `calf_${s}`, 0.085, 1.3], [`calf_${s}`, `foot_${s}`, 0.06, 0.9]])];
// A shot from `from` towards `to`, as it is in the pose they are in: which limb it meets, and the same line in the pose of the grid.
// Without `to` it goes for some part of them, mostly the middle; without `from` it comes from anywhere round them
export function aim(r, { from, to, seed = (Math.random() * 256) | 0, limb } = {}) {
  if (r.frame) return r.frame.aim(r, { from, to, seed, limb }, hash);
  const B = r.bones, g = r.group; g.updateWorldMatrix(true, false); _m.copy(g.matrixWorld).invert(); const A = from ? V(from.x, from.y, from.z).applyMatrix4(_m) : V(Math.sin(seed * 1.7) * 6, 1.6, Math.cos(seed * 1.7) * 6), T = to && V(to.x, to.y, to.z).applyMatrix4(_m), ends = (L) => [B[L[0]].position, L[1] ? B[L[1]].position : V().copy(r.head ? r.head.position : V(0, 0.06, 0.03)).applyQuaternion(B.head.quaternion).add(B.head.position)];
  let L = limb && LIMBS.find((q) => q[0] === limb), u = 0.2 + 0.6 * hash(seed, 1); const D = V();
  if (!L && T) { D.subVectors(T, A).normalize(); let best = 1e9; for (const q of LIMBS) { const [a, b] = ends(q); for (let i = 0; i < 5; i++) { const p = V().lerpVectors(a, b, (i + 0.5) / 5), w = V().subVectors(p, A), t = w.dot(D), d = w.addScaledVector(D, -t).length() - q[2]; const s = d < 0 ? t * 0.02 - 1 : d; if (s < best) { best = s; L = q; u = (i + 0.5) / 5; } } } }
  if (!L) { let w = hash(seed, 2) * LIMBS.reduce((a, q) => a + q[3], 0); L = LIMBS.find((q) => (w -= q[3]) <= 0) || LIMBS[1]; }
  const [a, b] = ends(L), P = V().lerpVectors(a, b, L[1] ? u : 0.9), off = (i) => (hash(seed, i) - 0.5) * L[2] * 0.9; P.x += off(3); P.y += off(4); P.z += off(5); D.subVectors(P, A).normalize(); const o = B[L[0]]; _q.copy(o.quaternion).invert(); return { bone: L[0], p: P.sub(o.position).applyQuaternion(_q), d: D.applyQuaternion(_q) };
}
// first cube of that part of the body along a line in cells
function enter(W, p, d, reg, far) { const x = p.clone(), { nx, ny, nz } = W, dz = nx * ny; for (let i = 0; i < far * 2; i++) { const a = Math.round(x.x), b = Math.round(x.y), c = Math.round(x.z); if (a > 0 && b > 0 && c > 0 && a < nx - 1 && b < ny - 1 && c < nz - 1) { const q = a + b * nx + c * dz; if (W.G[q] !== 2) { const k = W.near[q] - 1, m = W.G[q] === 1 ? W.id[q] - 1 : k; if (m >= 0 && mine(W, m) === reg) { E.c = q; E.k = m; E.x = a; E.y = b; E.z = c; const o = airs(W, q), l = Math.hypot(o.x, o.y, o.z); E.i.set(o.x, o.y, o.z).multiplyScalar(l ? -1 / l : 0); E.i.addScaledVector(d, l ? 0.35 : 1).normalize(); return true; } } } x.addScaledVector(d, 0.5); } return false; }

// ---- one wound ----------------------------------------------------------------------------------
// rec: [kind (+8: the plate held), bone, place x y z, way x y z, size, seed], all small whole numbers
const POW = 50, unit = (r) => (r.frame ? 60 : 200); // steps a metre has, for where it is: half a centimetre on a rider
// where a bone is, in metres of the world
const stands = (r, o, M) => (r.frame ? M.copy(o.matrixWorld).scale(_w.setScalar(1 / r.frame.k)) : M.compose(o.position, o.quaternion, _one).premultiply(r.group.matrixWorld));
function apply(v, rec, how) {
  const W = open(v), [t, b, x, y, z, dx, dy, dz, s, seed] = rec, bone = v.r.skel.bones[b]; if (!bone || !TYPES[t & 7]) return null; W.robot = v.robot; const J = v.r.J[bone.name], U = unit(v.r), P = V(x / U, y / U, z / U).add(J), D = V(dx, dy, dz).normalize(); if (v.refs) { P.applyMatrix4(v.refs[b]); D.transformDirection(v.refs[b]); }
  const reg = W.reg[b], p = W.cellOf(P).addScaledVector(D, -0.1 / W.cell); W.only = v.r.frame ? reg : -1; if (!enter(W, p, D, reg, 0.4 / W.cell)) return null; const set = wish().wounds; how = { alive: true, fresh: false, ...how, held: t >= 8, seed, reg, dry: set === 'dry', oil: v.robot }; HARM[TYPES[t & 7]](W, { ...E, i: E.i.clone() }, D, s / POW, how); W.list.push(rec); return how;
}
// The same on a smooth body: a picture on the clothes (marks.js), and nothing comes off
function stain(r, hit) {
  if (wish().wounds === 'off' || (r.marks?.list.length || 0) >= MOST) return null; if (hit.robot) r.robot = true; const seed = hit.seed ?? (Math.random() * 256) | 0, a = hit.aim || aim(r, { ...hit, seed }), i8 = (q) => clamp(Math.round(q), -127, 127), t = Math.max(0, TYPES.indexOf(hit.type || 'kinetic'));
  return strike(r, [t + (hit.held ? 8 : 0), r.skel.bones.findIndex((q) => q.name === a.bone), i8(a.p.x * 200), i8(a.p.y * 200), i8(a.p.z * 200), i8(a.d.x * 100), i8(a.d.y * 100), i8(a.d.z * 100), clamp(Math.round((hit.size ?? 1) * POW), 20, 120), seed], { fresh: true, dry: wish().wounds === 'dry' || r.robot });
}
// r: a rider. hit: { type, size 1, held: the plate took it, from, to: where in the world, limb: this bone and no other, alive, robot, seed }
// Gives back { rec, at, dir, bone } or null: nothing to see, smooth bodies, or wounds switched off
export function hurt(r, hit = {}) {
  if (!r.vox) return stain(r, hit);
  const v = r.vox; if (!v || !v.on || wish().wounds === 'off') return null; if (hit.robot) v.robot = true; const W = open(v); if (W.list.length >= MOST || W.nf > W.full) return null; /* there is not much left to hit */ const seed = hit.seed ?? (Math.random() * 256) | 0, a = hit.aim || aim(r, { ...hit, seed }), b = r.skel.bones.findIndex((q) => q.name === a.bone), J = r.J[a.bone], P = a.p.clone().add(J), D = a.d.clone(); if (v.refs) { P.applyMatrix4(v.refs[b]); D.transformDirection(v.refs[b]); }
  const far = r.frame?.far || 0.5, p = W.cellOf(P).addScaledVector(D, -far / W.cell); if (!enter(W, p, D, W.reg[b], (far * 2) / W.cell)) return null; const at = V(E.x + W.x0 + 0.5, E.y + W.y0 + 0.5, E.z + W.z0 + 0.5).multiplyScalar(W.cell); if (v.refs) at.applyMatrix4(_m.copy(v.refs[b]).invert()); at.sub(J); const i8 = (q) => clamp(Math.round(q), -127, 127), t = Math.max(0, TYPES.indexOf(hit.type || 'kinetic'));
  const U = unit(r), rec = [t + (hit.held ? 8 : 0), b, i8(at.x * U), i8(at.y * U), i8(at.z * U), i8(a.d.x * 100), i8(a.d.y * 100), i8(a.d.z * 100), clamp(Math.round((hit.size ?? 1) * POW), 20, 120), seed]; const how = apply(v, rec, { fresh: true, alive: hit.alive !== false, lost: hit.lost ? [] : null }); if (!how) return null; send(v);
  const o = r.bones[a.bone]; if (hit.lost) { // the cubes it took out, where they were in the world
    stands(r, o, _m).multiply(_m2.makeTranslation(-J.x, -J.y, -J.z)); if (v.refs) _m.multiply(_m2.copy(v.refs[b]).invert());
    const dz = W.nx * W.ny, L = how.lost; for (let i = 0; i < L.length; i += 2) { const c = L[i], z = (c / dz) | 0, y = ((c - z * dz) / W.nx) | 0, x = c % W.nx; _w.set(x + W.x0 + 0.5, y + W.y0 + 0.5, z + W.z0 + 0.5).multiplyScalar(W.cell).applyMatrix4(_m); hit.lost.push(_w.x, _w.y, _w.z, L[i + 1]); } }
  return { rec, bone: a.bone, held: how.held, type: TYPES[t], through: !!how.out, at: at.applyMatrix4(stands(r, o, _m)), dir: a.d.transformDirection(_m) };
}
// ---- wounds that last -------------------------------------------------------------------------------
export const listOf = (r) => (!r.vox ? (r.marks?.list || []).map((q) => q.slice()) : r.vox.W ? r.vox.W.list.map((q) => q.slice()) : []);
export function putOn(r, list, { old = true } = {}) { const v = r.vox; if (wish().wounds === 'off') return 0; const L = clean(list); let n = 0; if (!L.length) return 0; if (!v) { for (const q of L) n += strike(r, q, { dry: wish().wounds === 'dry' || r.robot }) ? 1 : 0; return n; } for (const q of L) n += apply(v, q, { old }) ? 1 : 0; send(v); return n; }
export function mend(r) { wipe(r); const v = r.vox, W = v?.W; if (!W) return; v.W = null; v.rev++; if (W.buf !== v.S.buf) { v.geometry.dispose(); const g = v.geometry; for (const k in g.attributes) { const o = g.attributes[k]; g.setAttribute(k, new THREE.InterleavedBufferAttribute(v.S.buf, o.itemSize, o.offset, o.normalized)); } g.setIndex(quads(v.S.cap)); } const U = new Uint32Array(v.S.buf.array.buffer); U.set(W.pure); v.S.buf.addUpdateRange(0, W.pure.length * 4); v.S.buf.needsUpdate = true; /* a range, so that a wound in the same frame does not send only itself */ v.geometry.setDrawRange(0, v.S.F.length * 6); }

// blood on its way down, embers going out. True while something still moves
export function tick(r, dt) {
  const v = r.vox, W = v?.W; if (!W) return false; let any = false, tell = false; if (W.run.length) { for (let i = W.run.length - 1; i >= 0; i--) { const q = W.run[i]; if ((q.t -= dt) > 0) continue; q.t = 0.05 + 0.02 * q.i; any = true; if (!flow(W, q)) { W.run.splice(i, 1); tell = !W.run.length; } } }
  if (W.hots.length) { W.cool = (W.cool || 0) + dt; if (W.cool > 11) { for (const k of W.hots) { W.hot[k] = 0; again(W, k); } W.hots.length = 0; W.cool = 0; any = tell = true; } } if (any) send(v, tell); return W.run.length + W.hots.length > 0;
}

// ---- a limb comes off -----------------------------------------------------------------------------------
// joint: 'lowerarm_l', 'hand_r', 'calf_l', 'foot_r' or 'head'. What hung on it comes back as a mesh of its own, with the matrix it had in the world; null when it is not there any more
const HANGS = { lowerarm: /^(lowerarm|hand)/, hand: /^hand/, calf: /^(calf|foot)/, foot: /^foot/, head: /^head$/ };
export function cut(r, joint) {
  const v = r.vox; if (!v || !v.on) return null; const W = open(v), bones = r.skel.bones, b = bones.findIndex((q) => q.name === joint), [n, s] = joint.split('_'), top = joint === 'head' && v.r.J.head, set = Uint8Array.from(bones, (q, i) => { if (q.name) return HANGS[n].test(q.name) && (!s || q.name.endsWith(`_${s}`)) ? 1 : 0; if (!top) return 0; const e = r.skel.boneInverses[i].elements; return Math.hypot(e[12] + top.x, e[13] + top.y, e[14] + top.z) < 0.24 ? 1 : 0; }); // hair goes with the head
  W.robot = v.robot; if (b < 0 || W.cut.some((q) => q === joint)) return null; send(v); const { G, near, id, U, nx, ny, off } = W, dz = nx * ny, gone = []; for (let c = 0; c < G.length; c++) if (G[c] !== 2 && near[c] && set[main(W.si[(G[c] === 1 ? id[c] : near[c]) - 1], W.sw[(G[c] === 1 ? id[c] : near[c]) - 1])]) gone.push(c); if (gone.length < 12) return null;
  const Q = [], mark = new Uint8Array(G.length), one = four(255, 0, 0, 0), how = { alive: false, seed: gone.length & 255, reg: W.reg[b], dry: wish().wounds === 'dry', oil: v.robot }; let x0 = 0, y0 = 0, z0 = 0; for (const c of gone) mark[c] = 1;
  const corner = (c, d, o, col, surf, raw) => { const z = (c / dz) | 0, y = ((c - z * dz) / nx) | 0, x = c % nx; for (const h of QUAD[d]) o.push(four(x + (h & 1), y + ((h >> 1) & 1), z + (h >> 2), h | (d << 3)), four(DIR[d][0] * 127 + 128, DIR[d][1] * 127 + 128, DIR[d][2] * 127 + 128, raw), col, 0, one, surf, 0); };
  for (const c of gone) { const z = (c / dz) | 0, y = ((c - z * dz) / nx) | 0; x0 += c % nx; y0 += y; z0 += z; const k = G[c] === 1 ? id[c] - 1 : -1; for (let d = 0; d < 6; d++) { const i = k >= 0 ? W.slot[k * 6 + d] : -1, q = c + off[d]; if (i >= 0) { for (let j = i * RAW; j < (i + 1) * RAW; j += 7) Q.push(U[j], U[j + 1], U[j + 2], 0, one, U[j + 5], U[j + 6]); } else if (G[q] !== 2 && !mark[q]) { const o = stuff(W, c, inside(W, c), how); corner(c, d, Q, four(o.c[0], o.c[1], o.c[2], 0), four(o.rough * 255, o.metal * 255, 0, 0), o.raw * 255); } } }
  const m = gone.length, C = V(x0 / m + W.x0 + 0.5, y0 / m + W.y0 + 0.5, z0 / m + W.z0 + 0.5).multiplyScalar(W.cell), g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(new Uint8Array(Uint32Array.from(Q).buffer), RAW); for (const k in v.geometry.attributes) { const o = v.geometry.attributes[k]; g.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, o.itemSize, o.offset, o.normalized)); } g.setIndex(quads(Q.length / 28)); g.setDrawRange(0, (Q.length / 28) * 6);
  const mesh = new THREE.SkinnedMesh(g, voxMat()), hold = new THREE.Bone(); mesh.bind(new THREE.Skeleton([hold], [new THREE.Matrix4().makeTranslation(-C.x, -C.y, -C.z)]), v.mesh.bindMatrix); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; bones[b].updateWorldMatrix(true, false); hold.matrixWorld.copy(bones[b].matrixWorld).multiply(v.skel.boneInverses[b]).multiply(_m.makeTranslation(C.x, C.y, C.z)); hold.matrixAutoUpdate = false;
  const edge = gone.find((c) => off.some((q) => G[c + q] !== 2 && !mark[c + q])); take(W, gone, how); W.cut.push(joint); if (edge !== undefined) { const z = (edge / dz) | 0, y = ((edge - z * dz) / nx) | 0; blot(W, V(edge % nx, y, z), 0.09, BLOOD, how); spill(W, V(edge % nx, y, z), 4, 0.1, 0.34, BLOOD, { ...how, fresh: true }); } send(v);
  return { mesh, hold, size: Math.cbrt(m) * W.cell * 0.5, at: V().setFromMatrixPosition(hold.matrixWorld), dispose() { mesh.removeFromParent(); g.dispose(); mesh.skeleton.dispose(); } };
}

// Half of somebody taken away, to see what is in there. share: where the cut goes, 0 their right side, 1 their left
export function slice(r, share = 0.5) { const v = r.vox; if (!v) return; const W = open(v), at = W.nx * share, gone = []; W.robot = v.robot; for (let c = 0; c < W.G.length; c++) if (W.G[c] !== 2 && c % W.nx > at) gone.push(c); take(W, gone, { alive: false, seed: 7, dry: wish().wounds === 'dry' }); send(v); }

// ---- what somebody's double shows of it (lod.js) ----------------------------------------------------------------
// l: how many times the cubes have doubled. Gives back what spill() in voxel.js takes
export function far(v, l) { const W = v.W; if (!W) { const S = v.size(l); return { S, U: new Uint32Array(S.buf.array.buffer), n: S.F.length }; } if (!l) return { S: v.S, U: W.U, n: W.nf }; const Z = v.torn?.rev === v.rev ? v.torn : (v.torn = { rev: v.rev, L: [W] }); while (Z.L.length <= l) { const B = half(Z.L[Z.L.length - 1]); build(B); Z.L.push(B); } const S = Z.L[l]; return { S, U: new Uint32Array(S.buf.array.buffer), n: S.F.length }; }

// ---- for whoever takes somebody apart (brawl/torn.js) ----------------------------------------------------------------------
// The same tools, for harm that is not written down: nobody carries it home. p, d: where and which way, in cells of the grid
export function harm(v, p, d, kind, size, how) { const W = open(v); W.robot = v.robot; if (!enter(W, p, d, how.reg, how.far ?? 1 / W.cell)) return null; const at = V(E.x, E.y, E.z); HARM[kind](W, { ...E, i: E.i.clone() }, d, size, how); return at; }
export { open as opened, inside, stuff, take, put as bare, born, paint, send, ball, dent, blot, spill, branch, nearest, airs, touch, hash, lump, main, four as ink4 };
export const INK = { SKINLESS, FLESH, BONE, GUTS, BLOOD, ICHOR, OLD, CHAR, ASH, GOO, FROST, FROZEN, DRY, LINING, METAL, DIRT }, REG = { TORSO, HEAD, CLOTH };

// ---- everybody who can be hurt in one place --------------------------------------------------------------------------
// One per scene. Hits are noted at once and cut a few a frame; what flies off is one draw call and none when nothing does
const LIMBS_OFF = 5, _v = V(), ink = (...T) => T.map((q) => four(...q, 0));
export class Gore {
  constructor(scene, { ground = () => 0, eye = null, more = 1 } = {}) {
    this.scene = scene; this.ground = ground; this.wait = []; this.live = new Set(); this.far = new Map(); this.off = []; this.bits = new Shreds(scene, { ground, eye, more });
  }
  // get somebody ready, while loading: the first hit costs no more than the next
  open(r) { if (wish().wounds === 'off') return; if (!r.vox) { ready(r, wish().wounds === 'dry'); return; } open(r.vox); for (let i = 0; !this.tried && i < 12; i++) hurt(r, { type: TYPES[i % 6], held: i > 5, seed: i * 21 }); this.tried = true; mend(r); open(r.vox); } // tried out once, unseen: the browser knows the way by then
  // hit: as for hurt(), and vel: how fast they are going, double: their far copy (lod.js), dead: it was the last one
  hit(r, hit) { if (wish().wounds === 'off') return; let n = 0; for (const q of this.wait) if (q.r === r) n++; if (n > 2) return; const seed = hit.seed ?? (Math.random() * 256) | 0; this.wait.push({ r, hit: { ...hit, seed, aim: hit.aim || aim(r, { ...hit, seed }), vel: hit.vel ? V().copy(hit.vel) : V() } }); if (hit.double) this.far.set(r, hit.double); }
  // off with something, if there is anything to take. joint: which; left out: whatever the hits were nearest to
  sever(r, joint, vel, double) {
    if (wish().wounds !== 'full' || !r.vox) return null; const W = open(r.vox); if (!joint) { const near = W.list.map((q) => r.skel.bones[q[1]].name).reverse().find((q) => HANGS[q.split('_')[0]]), any = ['lowerarm_l', 'lowerarm_r', 'hand_l', 'calf_l', 'calf_r', 'head']; joint = near && Math.random() < 0.6 ? near : any[(Math.random() * any.length) | 0]; }
    const c = cut(r, joint); if (!c) return null; if (double) this.far.set(r, double); this.live.add(r); if (this.off.length >= LIMBS_OFF) this.off.shift().dispose(); c.v = V().copy(vel || V()).multiplyScalar(0.92).add(V((Math.random() - 0.5) * 4, 2.2 + Math.random() * 2, (Math.random() - 0.5) * 4)); c.q = new THREE.Quaternion().setFromRotationMatrix(c.hold.matrixWorld); c.w = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(18); c.t = 0; this.off.push(c); this.scene.add(c.mesh); this.shed(c.at, V(0, 1, 0), vel, 'off', [], { robot: r.vox.robot, cell: r.vox.S.cell }); return c;
  }
  // lost: what it took out of them (hurt). The rest is blood, or whatever they have in its place
  shed(at, dir, vel, type, lost, { held = false, robot = false, ichor = false, size = 1, cell } = {}) {
    const dry = wish().wounds === 'dry', cols = type === 'corrosive' ? ink(GOO) : type === 'scrape' ? ink(DIRT, CHAR) : held ? ink(METAL, CHAR) : robot ? ink(OIL, STEEL, BRASS, WIRE) : dry ? ink(DRY, LINING) : type === 'cryo' ? ink(FROST, FROZEN) : ichor ? ink(ICHOR, ICHOR, INNARDS[2], INNARDS[1]) : type === 'off' ? ink(BLOOD, BLOOD, FLESH, SKINLESS, BONE) : ink(BLOOD, BLOOD, FLESH);
    this.bits.burst({ at, dir, vel, type, lost, held, size, cell, cols });
  }
  update(dt) {
    const busy = this.wait.length; for (let n = 0; n < 2 && this.wait.length; n++) { const { r, hit } = this.wait.shift(); if (!r.vox) { stain(r, hit); continue; } const first = !r.vox.W; hit.lost = []; const h = hurt(r, hit); if (h) { this.live.add(r); this.shed(h.at, h.dir, hit.vel, h.type, hit.lost, { held: h.held, robot: !!hit.robot, ichor: !!r.frame?.ichor, size: hit.size ?? 1, cell: r.vox.S.cell }); } if (first) break; }
    for (const r of this.live) if (!r.vox || !tick(r, dt)) this.live.delete(r);
    if (!busy) for (const [r, d] of this.far) { if ((d.tornT = (d.tornT || 0) - dt) > 0) continue; const did = d.torn(); if (did) { if (did !== 'more') d.tornT = 0.25; break; } } // one far copy a frame, and none of them all the time
    for (const c of this.off) { if (c.t < 0) continue; c.t += dt; c.v.y -= 9.81 * dt; c.at.addScaledVector(c.v, dt); const g = this.ground(c.at.x, c.at.z) + c.size * 0.6; if (c.at.y < g) { c.at.y = g; if (c.v.y < 0) c.v.y *= -0.32; const f = Math.exp(-dt * 9); c.v.x *= f; c.v.z *= f; c.w.multiplyScalar(Math.exp(-dt * 7)); if (c.t > 1 && c.v.lengthSq() < 0.05) c.t = -1; } const a = c.w.length() * dt; if (a > 1e-4) c.q.premultiply(_q.setFromAxisAngle(_v.copy(c.w).normalize(), a)); c.hold.matrixWorld.compose(c.at, c.q, _one); }
    this.bits.update(dt);
  }
  // a new race: everybody whole again. riders: whoever may have been hurt
  clear(riders = []) { this.wait.length = 0; this.live.clear(); for (const r of riders) if (r?.vox?.W || r?.marks) mend(r); for (const [, d] of this.far) d.torn(true); this.far.clear(); for (const c of this.off) c.dispose(); this.off.length = 0; this.bits.clear(); }
  dispose() { this.clear(); this.bits.dispose(); forget(); }
}
