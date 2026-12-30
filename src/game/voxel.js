import * as THREE from 'three';
import { grunge, maskMotion, shared } from './materials.js';
import { suitInk } from './rider.js';
import { loadSettings } from './settings.js';
import { now } from './detail.js';

// ---------------------------------------------------------------------------
// People as small cubes. The body is made out of whoever rider.js or townsfolk.js built: every
// surface they wear is filled with cubes of one size, and each cube keeps the bones, the colour
// and the direction to the light of the spot it came from. So it hangs on the same skeleton and
// every pose, lean, crash and fall works as it did. One mesh, one draw call, visible faces only.
//
//   cubes(r, cell)     whoever draws somebody calls this once they are dressed, and again after
//                      anything that may have changed their looks. It does nothing when nothing
//                      has, and nothing at all when the settings say smooth. Gives the body or null
//   close(), afar()    cube sizes for a rider who fills the picture and for one across a square
//   infight()          and for everybody in a fight on foot, the finest of the three
//   wish()             { voxel, wounds } as the settings have it
//   r.vox              the body, a VoxelBody. .show(false) puts the smooth one back for a while,
//                      .follow() after a piece of clothing was swapped for the same one,
//                      .mesh .cell .tris .ms (what it took to build), .dispose()
//
// r is what loadRider/createBikeMesh or buildFolk gives: { group, bones, suit, skel, J }. Riders,
// and people who sit, are cut into cubes in the riding crouch; people on their feet (r.afoot()
// called, or built standing) in the pose they are in at that moment, so pose them first.
// For an arena on foot: r.afoot(), poseFolk(r), then cubes(r, RACE), then move the bones as ever.
// In a race the double does all this (lod.js), near and far. What a hit does: wounds.js
// ---------------------------------------------------------------------------
export const FINE = 0.013, RACE = 0.0175, PACK = 0.026; // metres: arm's length, your own rider on the road, everybody else on it

// what the settings ask for, asked once and again when they change
let want = null, foot = 0; globalThis.addEventListener?.('motomad-settings', () => { want = null; });
// Cubes are for the fights on foot: everywhere else people are smooth, and what hits them is a picture on their clothes (marks.js)
export const onFoot = (on) => { foot += on ? 1 : -1; want = null; };
export const wish = () => (want ||= (({ bodies, wounds }) => ({ voxel: foot > 0 && bodies === 'voxel', wounds }))(loadSettings()));

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const RAW = 28; // bytes a corner takes: place, normal, colour, bones, shares, stuff, painted picture

// ---- where a body crosses the grid -------------------------------------------------
// One table of crossings for everybody, grown when somebody needs more
const X = { cap: 0, n: 0 }; const room = (n) => { if (n <= X.cap) return; const was = X.cap ? { ...X } : null; X.cap = Math.max(n, 1 << 15); X.next = new Int32Array(X.cap); X.at = new Float32Array(X.cap); X.tri = new Int32Array(X.cap); X.u = new Float32Array(X.cap); X.v = new Float32Array(X.cap); X.s = new Int8Array(X.cap); X.key = new Int32Array(X.cap); if (was) for (const k of ['next', 'at', 'tri', 'u', 'v', 's', 'key']) X[k].set(was[k]); };
let head = new Int32Array(0), own = new Int32Array(0), id = new Int32Array(0), stack = new Int32Array(1 << 16); // per cell: its first crossing, whose corner it is, which cube
const grown = (a, n) => (a.length >= n ? a : new Int32Array(Math.ceil(n * 1.2)));

const b4 = new Uint8Array(4), u4 = new Uint32Array(b4.buffer); export const four = (a, b, c, d) => { b4[0] = a; b4[1] = b; b4[2] = c; b4[3] = d; return u4[0]; };
const byte = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0), root = (v) => byte(Math.sqrt(Math.max(0, v))), sign = (v) => clamp(Math.round(v * 127.5 + 127.5), 0, 255);
const h1 = (i) => { let h = Math.imul(i ^ 0x5bd1e995, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

// The body's skin is open where a glove, a boot or a head covers it. Here the holes are closed, or air would get in
const plugs = new WeakMap();
export function plug(g) {
  const I = g.index.array; let out = plugs.get(I); if (out) return out; const P = g.attributes.position.array, n = P.length / 3, m = new Map(), w = new Int32Array(n), E = new Map(); out = [];
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`; if (!m.has(k)) m.set(k, i); w[i] = m.get(k); }
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = w[I[t + k]], b = w[I[t + ((k + 1) % 3)]]; if (a === b) continue; if (!E.delete(b * n + a)) E.set(a * n + b, 1); }
  const next = new Map(), done = new Set(); for (const e of E.keys()) next.set(Math.floor(e / n), e % n); for (const s of next.keys()) { const L = []; for (let a = s; a !== undefined && !done.has(a); a = next.get(a)) { done.add(a); L.push(a); } for (let i = 1; i + 1 < L.length; i++) out.push(L[0], L[i + 1], L[i]); }
  plugs.set(I, out); return out;
}

// ---- what somebody is made of ------------------------------------------------------
// Everything solid they wear, corner by corner, in the pose the cubes are laid in: the
// riding crouch for riders, upright for people on foot. Also says what stays as it is
export function gather(r, cell) {
  const suit = r.suit, group = r.group, bones = r.skel.bones, inv = r.skel.boneInverses, parts = [], seen = [], stay = [], first = r.lods ? r.lods[0] : suit.geometry;
  const walk = (o, bone, M) => { for (const c of o.children) { if (c === r.gunMount || c.userData.vox) continue; const b = c.isBone ? bones.indexOf(c) : bone; let L = null; if (!c.isBone && bone >= 0) { c.updateMatrix(); L = M ? M.clone().multiply(c.matrix) : c.matrix.clone(); }
    if (c.isMesh && c !== suit && c.visible) { const g = c.geometry, m = c.material; if (g.attributes.aSurf && !m.transparent) { if (c.isSkinnedMesh) parts.push({ o: c, g, bone: -1 }); else if (bone >= 0) parts.push({ o: c, g, bone, M: L }); seen.push(c); } else stay.push(c); }
    walk(c, b, L); } };
  parts.push({ o: suit, g: first, bone: -1, suit: true }); seen.push(suit); walk(group, -1, null);
  let n = 0, m = 0; const shut = plug(first); for (const p of parts) { p.v0 = n; p.t0 = m / 3; n += p.g.attributes.position.count; m += p.g.index ? p.g.index.count : p.g.attributes.position.count; if (p.suit) m += shut.length; }
  const A = { r, parts, seen, stay, n, m, P: new Float32Array(n * 3), N: new Float32Array(n * 3), J: new Uint8Array(n * 4 + 4), K: new Uint8Array(n * 4 + 4), I: new Uint32Array(m), C: new Float32Array(n * 3), S: new Float32Array(n * 4), D: new Float32Array(n * 4), suitT: (first.index.count + shut.length) / 3, suitV: parts[0].g.attributes.position.count };
  const p = V(), q = V(), R = new THREE.Matrix3(), stand = r.standing || r.upright, B = stand ? bones.map((b, i) => { if (b.matrixAutoUpdate) b.updateMatrix(); return b.matrix.clone().multiply(inv[i]); }) : null, e = B && B.map((x) => x.elements);
  A.ref = stand ? bones.map((b) => b.matrix.clone().invert()) : null; A.refs = B;
  A.I.set(shut, first.index.count);
  for (const t of parts) { const g = t.g, { position: gp, normal: gn, color: gc, aSurf: gs, aDec: gd, skinIndex: gi, skinWeight: gw } = g.attributes, c0 = gp.count, tile = t.o.material.userData.tile?.value, fast = gn.array instanceof Float32Array && !gn.isInterleavedBufferAttribute, un = gn.normalized && gn.array instanceof Int8Array ? 1 / 127 : 1;
    if (t.bone >= 0) { const M = t.M.clone().premultiply(stand ? bones[t.bone].matrix : new THREE.Matrix4().copy(inv[t.bone]).invert()); R.getNormalMatrix(M); const flip = M.determinant() < 0; t.flip = flip;
      for (let i = 0; i < c0; i++) { const a = (t.v0 + i) * 3; p.fromBufferAttribute(gp, i).applyMatrix4(M); q.fromBufferAttribute(gn, i).applyMatrix3(R).normalize(); A.P[a] = p.x; A.P[a + 1] = p.y; A.P[a + 2] = p.z; A.N[a] = q.x; A.N[a + 1] = q.y; A.N[a + 2] = q.z; const k = (t.v0 + i) * 4; A.J[k] = t.bone; A.K[k] = 255; }
    } else { A.J.set(gi.array.subarray(0, c0 * 4), t.v0 * 4); A.K.set(gw.array.subarray(0, c0 * 4), t.v0 * 4);
      if (!stand) { A.P.set(gp.array.subarray(0, c0 * 3), t.v0 * 3); if (fast) A.N.set(gn.array.subarray(0, c0 * 3), t.v0 * 3); else for (let i = 0; i < c0; i++) { const a = (t.v0 + i) * 3, k = i * gn.itemSize; A.N[a] = gn.array[k] * un; A.N[a + 1] = gn.array[k + 1] * un; A.N[a + 2] = gn.array[k + 2] * un; } }
      else for (let i = 0; i < c0; i++) { const a = (t.v0 + i) * 3, k = i * gn.itemSize, x = gp.array[i * 3], y = gp.array[i * 3 + 1], z = gp.array[i * 3 + 2], nx = gn.array[k] * un, ny = gn.array[k + 1] * un, nz = gn.array[k + 2] * un; let X0 = 0, Y0 = 0, Z0 = 0, X1 = 0, Y1 = 0, Z1 = 0;
        for (let c = 0; c < 4; c++) { const w = gw.array[i * 4 + c] / 255; if (!w) continue; const E = e[gi.array[i * 4 + c]]; X0 += w * (E[0] * x + E[4] * y + E[8] * z + E[12]); Y0 += w * (E[1] * x + E[5] * y + E[9] * z + E[13]); Z0 += w * (E[2] * x + E[6] * y + E[10] * z + E[14]); X1 += w * (E[0] * nx + E[4] * ny + E[8] * nz); Y1 += w * (E[1] * nx + E[5] * ny + E[9] * nz); Z1 += w * (E[2] * nx + E[6] * ny + E[10] * nz); }
        const l = 1 / (Math.sqrt(X1 * X1 + Y1 * Y1 + Z1 * Z1) || 1); A.P[a] = X0; A.P[a + 1] = Y0; A.P[a + 2] = Z0; A.N[a] = X1 * l; A.N[a + 1] = Y1 * l; A.N[a + 2] = Z1 * l; } }
    if (!t.suit) { if (gc.array instanceof Float32Array && gc.itemSize === 3) A.C.set(gc.array.subarray(0, c0 * 3), t.v0 * 3); else for (let i = 0; i < c0; i++) { const a = (t.v0 + i) * 3; A.C[a] = gc.getX(i); A.C[a + 1] = gc.getY(i); A.C[a + 2] = gc.getZ(i); } A.S.set(gs.array.subarray(0, c0 * 4), t.v0 * 4); }
    else { t.uv = g.attributes.uv; t.tint = g.attributes.aTint; t.ink = suitInk(r, cell); }
    if (gd && tile) for (let i = 0; i < c0; i++) { const k = i * 4, a = (t.v0 + i) * 4, w = gd.array[k + 3], T = w >= 2 ? w - 2 : w ? tile.y : tile.x; if (T >= 0) { A.D[a] = gd.array[k] / 8192; A.D[a + 1] = gd.array[k + 1] / 8192; A.D[a + 2] = gd.array[k + 2] / 8192; A.D[a + 3] = T + 2; A.art = true; } }
    if (g.index) { const G = g.index.array, Z = t.suit ? null : gs; for (let i = 0; i < G.length; i += 3) { const a = t.t0 * 3 + i; if (Z) { const r = Z.getX(G[i]); if (r > 1.1 && r < 1.4) { A.I[a] = A.I[a + 1] = A.I[a + 2] = t.v0 + G[i]; continue; } } // threads (r 1.2, grown.js) are far finer than a cube: the suit under them has them in its colours
      A.I[a] = t.v0 + G[i]; A.I[a + 1] = t.v0 + G[i + (t.flip ? 2 : 1)]; A.I[a + 2] = t.v0 + G[i + (t.flip ? 1 : 2)]; } } else for (let i = 0; i < c0; i++) A.I[t.t0 * 3 + i] = t.v0 + i;
  }
  { const b = r.bones.head, i = bones.indexOf(b), M = stand ? b.matrix : new THREE.Matrix4().copy(inv[i]).invert(), hd = r.head || r.skull, k = hd ? (r.head ? 0.7 : 0.88) : 1 /* a rider has a face of their own round it */, c = hd ? hd.position.clone() : V(0, 1.432, 0.224).add(V().setFromMatrixPosition(inv[i])); c.applyMatrix4(M); A.head = { x: c.x, y: c.y, z: c.z, r: (hd ? [0.134, 0.152, 0.166] : [0.07, 0.115, 0.085]).map((q, i) => q * k * (hd ? (i && hd.scale[i > 1 ? 'z' : 'y']) || hd.scale.x : 1)), v: A.n }; A.J[A.n * 4] = i; A.K[A.n * 4] = 255; }
  return A;
}

// ---- the cubes themselves ------------------------------------------------------------
// G: 0 inside, 1 a cube with a skin of its own, 2 air. at: which cell a cube is in
export function lay(A, cell) {
  const { P, N, I, J, K } = A; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  cell = Math.max(cell, Math.max(x1 - x0, y1 - y0, z1 - z0) / 244); const inv = 1 / cell; // a place is written down in a byte: somebody very tall gets cubes a little larger
  x0 = Math.floor(x0 * inv) - 2; y0 = Math.floor(y0 * inv) - 2; z0 = Math.floor(z0 * inv) - 2; const nx = Math.min(250, Math.ceil(x1 * inv) + 3 - x0), ny = Math.min(250, Math.ceil(y1 * inv) + 3 - y0), nz = Math.min(250, Math.ceil(z1 * inv) + 3 - z0), dy = nx, dz = nx * ny, cells = dz * nz, G = new Uint8Array(cells);
  const Q = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { Q[i] = P[i] * inv - x0 - 0.5; Q[i + 1] = P[i + 1] * inv - y0 - 0.5; Q[i + 2] = P[i + 2] * inv - z0 - 0.5; } // the middle of cell i is at i
  if (head.length < cells) { head = grown(head, cells); head.fill(-1); own = grown(own, cells); id = grown(id, cells); } room(1 << 15);
  const T = I.length / 3, step = [1, dy, dz], dim = [nx, ny, nz], at = []; let nv = 0, cap = 4096;
  const skin = [], S = { cell, x0, y0, z0, nx, ny, nz, G, step, skin }; // skin: where a row of cells goes into the body and where it comes out, all that is needed to tell flesh from luggage
  let W = new Float32Array(cap), Cc = new Float32Array(cap * 3), Nn = new Float32Array(cap * 3), Ss = new Float32Array(cap * 4), Dd = new Float32Array(cap * 5), top = new Int32Array(cap), best = new Float32Array(cap), sub = new Int32Array(cap);
  const cube = (c) => { if (G[c]) return id[c]; G[c] = 1; const k = nv++; id[c] = k; at.push(c); if (nv > cap) { cap *= 2; const g = (a) => { const b = new a.constructor((a.length * cap) / (cap / 2)); b.set(a); return b; }; W = g(W); Cc = g(Cc); Nn = g(Nn); Ss = g(Ss); Dd = g(Dd); top = g(top); best = g(best); sub = g(sub); } top[k] = sub[k] = -1; return k; };
  const suit = A.parts[0], glow = A.r.glow || 0, uv = suit.uv, tint = suit.tint, ink = suit.ink, rgb = [0, 0, 0], unit = uv?.normalized ? 1 / 65535 : 1, tn = tint ? (tint.normalized ? 1 / 255 : 1) : 0, ts = tint?.itemSize;
  // crossing c is what is seen of the body in cell `to`
  const show = (c, to, share) => { const t = X.tri[c], u = X.u[c], v = X.v[c], w = 1 - u - v, a = I[t * 3], b = I[t * 3 + 1], d = I[t * 3 + 2], k = cube(to), near = w >= u && w >= v ? a : u >= v ? b : d, o = k * 3, q = k * 4, h = k * 5;
    W[k] += share; if (share > best[k]) { best[k] = share; top[k] = near; } for (let i = 0; i < 3; i++) Nn[o + i] += share * (w * N[a * 3 + i] + u * N[b * 3 + i] + v * N[d * 3 + i]);
    if (t < A.suitT) { const U = (w * uv.array[a * 2] + u * uv.array[b * 2] + v * uv.array[d * 2]) * unit, Z = (w * uv.array[a * 2 + 1] + u * uv.array[b * 2 + 1] + v * uv.array[d * 2 + 1]) * unit, m = (j) => (tn ? tn * (w * tint.array[a * ts + j] + u * tint.array[b * ts + j] + v * tint.array[d * ts + j]) : 0);
      Ss[q + 3] += share * glow; Ss[q] += share * ink(U, Z, m(0), m(1), m(2), rgb); Ss[q + 1] += share * ink.metal; Cc[o] += share * rgb[0]; Cc[o + 1] += share * rgb[1]; Cc[o + 2] += share * rgb[2];
    } else { for (let i = 0; i < 3; i++) Cc[o + i] += share * (w * A.C[a * 3 + i] + u * A.C[b * 3 + i] + v * A.C[d * 3 + i]); for (let i = 0; i < 4; i++) Ss[q + i] += share * (w * A.S[a * 4 + i] + u * A.S[b * 4 + i] + v * A.S[d * 4 + i]); }
    if (A.art && A.D[a * 4 + 3]) { const s = w * A.D[a * 4 + 2] + u * A.D[b * 4 + 2] + v * A.D[d * 4 + 2]; if (s > 0.02) { Dd[h] += share * (w * A.D[a * 4] + u * A.D[b * 4] + v * A.D[d * 4]); Dd[h + 1] += share * (w * A.D[a * 4 + 1] + u * A.D[b * 4 + 1] + v * A.D[d * 4 + 1]); Dd[h + 2] += share * s; Dd[h + 3] = A.D[a * 4 + 3]; Dd[h + 4] += share; } }
    return k; };
  for (let ax = 0; ax < 3; ax++) { const bx = (ax + 1) % 3, cx = (ax + 2) % 3, sa = step[ax], sb = step[bx], sc = step[cx]; X.n = 0;
    for (let t = 0; t < T; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, d = I[t * 3 + 2] * 3, b0 = Q[a + bx], b1 = Q[b + bx], b2 = Q[d + bx]; let lo = b0 < b1 ? b0 : b1, hi = b0 < b1 ? b1 : b0; if (b2 < lo) lo = b2; else if (b2 > hi) hi = b2; const B0 = Math.ceil(lo), B1 = Math.floor(hi); if (B0 > B1) continue;
      const c0 = Q[a + cx], c1 = Q[b + cx], c2 = Q[d + cx]; lo = c0 < c1 ? c0 : c1; hi = c0 < c1 ? c1 : c0; if (c2 < lo) lo = c2; else if (c2 > hi) hi = c2; const C0 = Math.ceil(lo), C1 = Math.floor(hi); if (C0 > C1) continue;
      const area = (b1 - b0) * (c2 - c0) - (b2 - b0) * (c1 - c0); if (area > -1e-9 && area < 1e-9) continue; const k = 1 / area, a0 = Q[a + ax], a1 = Q[b + ax], a2 = Q[d + ax], s = area > 0 ? 1 : -1;
      for (let cc = C0; cc <= C1; cc++) for (let bb = B0; bb <= B1; bb++) { const u = ((bb - b0) * (c2 - c0) - (b2 - b0) * (cc - c0)) * k; if (u < -1e-6) continue; const v = ((b1 - b0) * (cc - c0) - (bb - b0) * (c1 - c0)) * k; if (v < -1e-6 || u + v > 1.000001) continue;
        const x = a0 + (a1 - a0) * u + (a2 - a0) * v, f = Math.floor(x), key = f * sa + bb * sb + cc * sc, n = X.n++; if (n >= X.cap) room(X.cap * 2); X.at[n] = x - f; X.tri[n] = t; X.u[n] = u; X.v[n] = v; X.s[n] = s; X.key[n] = key; X.next[n] = head[key]; head[key] = n; if (ax === 0 && t < A.suitT) skin.push(s > 0 ? key + 1 : -key - 1); } }
    // Between the middles of two cells: count who comes in and who goes out, and the last one out is what is seen
    for (let n = 0; n < X.n; n++) { const key = X.key[n]; let c = head[key]; if (c < 0) continue; head[key] = -1; let net = 0, out = -1, inn = -1, s0 = -1, one = X.next[c] < 0;
      for (; c >= 0; c = X.next[c]) { net += X.s[c]; if (X.s[c] > 0) { if (out < 0 || X.at[c] > X.at[out]) out = c; } else if (inn < 0 || X.at[c] < X.at[inn]) inn = c; if (X.tri[c] < A.suitT) s0 = c; }
      const w = (q) => { const t = X.tri[q], a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, d = I[t * 3 + 2] * 3, ux = Q[b] - Q[a], uy = Q[b + 1] - Q[a + 1], uz = Q[b + 2] - Q[a + 2], vx = Q[d] - Q[a], vy = Q[d + 1] - Q[a + 1], vz = Q[d + 2] - Q[a + 2], e0 = uy * vz - uz * vy, e1 = uz * vx - ux * vz, e2 = ux * vy - uy * vx; return 0.02 + Math.abs(ax === 0 ? e0 : ax === 1 ? e1 : e2) / (Math.sqrt(e0 * e0 + e1 * e1 + e2 * e2) || 1); };
      let k = -1; if (net > 0) k = show(out, key, w(out)); else if (net < 0) k = show(inn, key + sa, w(inn)); else if (out >= 0 && inn >= 0) { if (X.at[out] <= X.at[inn]) { k = show(out, key, w(out)); show(inn, key + sa, w(inn)); } else { const mid = (X.at[out] + X.at[inn]) / 2; k = show(out, mid < 0.5 ? key : key + sa, w(out)); } }
      if (!one && s0 >= 0 && k >= 0 && sub[k] < 0) { const t = X.tri[s0], u = X.u[s0], v = X.v[s0], q = 1 - u - v; sub[k] = I[t * 3 + (q >= u && q >= v ? 0 : u >= v ? 1 : 2)]; } } }
  // a head fills its helmet: what can be seen of it from below is dark
  const E = A.head, full = []; if (E) { const [ex, ey, ez] = [E.x * inv - x0 - 0.5, E.y * inv - y0 - 0.5, E.z * inv - z0 - 0.5], [rx, ry, rz] = E.r.map((q) => q * inv); for (let z = Math.ceil(ez - rz); z <= ez + rz; z++) for (let y = Math.ceil(ey - ry); y <= ey + ry; y++) for (let x = Math.ceil(ex - rx); x <= ex + rx; x++) { const a = (x - ex) / rx, b = (y - ey) / ry, d = (z - ez) / rz, c = x + y * dy + z * dz; if (a * a + b * b + d * d < 1 && !G[c]) { G[c] = 4; full.push(c, a, b, d); } } }
  flood(S); for (let i = 0; i < full.length; i += 4) G[full[i]] = 0;
  for (let i = 0; i < full.length; i += 4) { const c = full[i]; if (G[c + 1] !== 2 && G[c - 1] !== 2 && G[c + dy] !== 2 && G[c - dy] !== 2 && G[c + dz] !== 2 && G[c - dz] !== 2) continue; const k = cube(c); W[k] = 1; top[k] = E.v; Nn.set([full[i + 1], full[i + 2], full[i + 3]], k * 3); Cc.set([0.012, 0.01, 0.009], k * 3); Ss[k * 4] = 0.95; }
  // what each cube is like, written down small
  Object.assign(S, { at, n: nv });
  const Jw = new Uint32Array(J.buffer), Kw = new Uint32Array(K.buffer), si = (S.si = new Uint32Array(nv + 256)), sw = (S.sw = new Uint32Array(nv + 256)), nor = (S.nor = new Float32Array(nv * 3)), col = (S.col = new Uint32Array(nv)), surf = (S.surf = new Uint32Array(nv)), dec = (S.dec = new Uint32Array(nv)), airy = (S.airy = new Float32Array(nv));
  for (let k = 0; k < nv; k++) { { // which way the open air is tells a skin that was wound inside out, and how deep in a crease this is
      const c = at[k]; let s = 0, gx = 0, gy = 0, gz = 0; for (let z = -1; z < 2; z++) for (let y = -1; y < 2; y++) { const o = c + y * dy + z * dz, a = G[o - 1] === 2 ? 1 : 0, b = G[o] === 2 ? 1 : 0, d = G[o + 1] === 2 ? 1 : 0, f = a + b + d; s += f; gx += d - a; gy += f * y; gz += f * z; } airy[k] = 1 - clamp((10 - s) / 9, 0, 1) * 0.42; const o = k * 3; if (Nn[o] * gx + Nn[o + 1] * gy + Nn[o + 2] * gz < 0 && gx * gx + gy * gy + gz * gz > 8) { Nn[o] = -Nn[o]; Nn[o + 1] = -Nn[o + 1]; Nn[o + 2] = -Nn[o + 2]; } }
    const w = 1 / W[k], o = k * 3, q = k * 4, h = k * 5, l = 1 / (Math.hypot(Nn[o], Nn[o + 1], Nn[o + 2]) || 1), v = top[k]; si[k] = Jw[v]; sw[k] = Kw[v]; nor[o] = Nn[o] * l; nor[o + 1] = Nn[o + 1] * l; nor[o + 2] = Nn[o + 2] * l;
    const g = w * (0.94 + 0.12 * h1(at[k])); col[k] = four(root(Cc[o] * g), root(Cc[o + 1] * g), root(Cc[o + 2] * g), 0); surf[k] = four(byte(0.3 + 0.7 * Ss[q] * w), byte(0.8 * Ss[q + 1] * w), byte(Ss[q + 2] * w), root((Ss[q + 3] * w) / 8));
    if (Dd[h + 4] > 0) { const z = 1 / Dd[h + 4], a = Dd[h] * z, b = Dd[h + 1] * z; if (a > 0 && a < 1 && b > 0 && b < 1) dec[k] = four(byte(a), byte(b), byte(Math.min(1, Dd[h + 2] * z)), Math.min(255, Dd[h + 3])); } }
  return S;
}
// air comes in from the corner and fills everything it can reach, row by row
function flood(S) {
  const { G, nx, ny, nz } = S, dy = nx, dz = nx * ny; let n = 0; for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) { const r = y * dy + z * dz; if (!z || !y || z === nz - 1 || y === ny - 1) for (let x = 0; x < nx; x++) G[r + x] = 3; else { G[r] = 3; G[r + nx - 1] = 3; } } // a wall round it all
  const put = (c) => { if (n >= stack.length) { const s = new Int32Array(stack.length * 2); s.set(stack); stack = s; } stack[n++] = c; }; put(1 + dy + dz);
  while (n) { let c = stack[--n]; if (G[c]) continue; while (!G[c - 1]) c--; let a = false, b = false, d = false, e = false; for (; !G[c]; c++) { G[c] = 2; if (!G[c + dy]) { if (!a) { put(c + dy); a = true; } } else a = false; if (!G[c - dy]) { if (!b) { put(c - dy); b = true; } } else b = false; if (!G[c + dz]) { if (!d) { put(c + dz); d = true; } } else d = false; if (!G[c - dz]) { if (!e) { put(c - dz); e = true; } } else e = false; } }
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) { const r = y * dy + z * dz; if (!z || !y || z === nz - 1 || y === ny - 1) for (let x = 0; x < nx; x++) G[r + x] = 2; else { G[r] = 2; G[r + nx - 1] = 2; } }
}

// Two cubes hold together when they hang on the same bones for more than half. An arm that only lies against a chest does not
const share = (a, b, c, d) => { let s = 0; for (let i = 0; i < 32; i += 8) { const w = (b >>> i) & 255; if (!w) continue; const j = (a >>> i) & 255; for (let k = 0; k < 32; k += 8) if (((c >>> k) & 255) === j) { const q = (d >>> k) & 255; s += w < q ? w : q; } } return s; };
export const linked = (S, a, b) => (S.si[a] === S.si[b] && S.sw[a] === S.sw[b]) || share(S.si[a], S.sw[a], S.si[b], S.sw[b]) > 76;

export const DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// the four corners of each side, counter-clockwise seen from outside: x + 2y + 4z
export const QUAD = [[1, 3, 7, 5], [0, 4, 6, 2], [2, 6, 7, 3], [0, 1, 5, 4], [4, 5, 7, 6], [0, 2, 3, 1]];

export function faces(S) {
  const { G, at, n, step } = S, off = [step[0], -step[0], step[1], -step[1], step[2], -step[2]], F = new Int32Array(n * 6); let f = 0, caps = 0;
  for (let k = 0; k < n; k++) { const c = at[k]; for (let d = 0; d < 6; d++) { const q = c + off[d], g = G[q]; if (g === 2) F[f++] = k * 6 + d; else if (g === 1 && !linked(S, k, id[q])) { F[f++] = k * 6 + d; caps++; } } }
  S.caps = caps; return (S.F = F.slice(0, f));
}
// how many squares there is place for: a wound shows more than it takes
export const slack = (n) => Math.ceil(n * 1.2) + 128;
export function build(S, F = faces(S)) {
  const n = F.length, cap = slack(n), buf = new ArrayBuffer(cap * 4 * RAW), U = new Uint32Array(buf), { at, nx, ny, nz } = S, dy = nx, dz = nx * ny, cs = [0, 1, dy, dy + 1, dz, dz + 1, dy + dz, dy + dz + 1]; S.cap = cap;
  own.fill(0, 0, dz * nz); for (let k = 0; k < S.n; k++) { const c = at[k]; for (let h = 0; h < 8; h++) if (!own[c + cs[h]]) own[c + cs[h]] = k + 1; } // a corner belongs to the first cube that touches it: no cracks between neighbours, however they bend
  let o = 0; for (let i = 0; i < n; i++) { const k = (F[i] / 6) | 0, d = F[i] - k * 6, c = at[k], z = (c / dz) | 0, y = ((c - z * dz) / dy) | 0, x = c - z * dz - y * dy, D = DIR[d], Qd = QUAD[d]; let a = S.nor[k * 3], b = S.nor[k * 3 + 1], e = S.nor[k * 3 + 2]; if (a * D[0] + b * D[1] + e * D[2] < -0.35) { a = -a; b = -b; e = -e; }
    a = a * 0.8 + D[0] * 0.24; b = b * 0.8 + D[1] * 0.24; e = e * 0.8 + D[2] * 0.24; const l = 1 / Math.sqrt(a * a + b * b + e * e), N = four(sign(a * l), sign(b * l), sign(e * l), 0), C = S.col[k], ao = S.airy[k], q = Math.sqrt(ao), col = four((C & 255) * q, ((C >>> 8) & 255) * q, ((C >>> 16) & 255) * q, 0);
    for (let j = 0; j < 4; j++) { const h = Qd[j], key = c + cs[h]; let w = own[key] - 1; if (w !== k && !linked(S, k, w)) w = k; U[o] = four(x + (h & 1), y + ((h >> 1) & 1), z + (h >> 2), h | (d << 3)); U[o + 1] = N; U[o + 2] = col; U[o + 3] = S.si[w]; U[o + 4] = S.sw[w]; U[o + 5] = S.surf[k]; U[o + 6] = S.dec[k]; o += 7; } }
  const g = new THREE.BufferGeometry(), ib = (S.buf = new THREE.InterleavedBuffer(new Uint8Array(buf), RAW)), A = (name, size, at0, unit = true) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(ib, size, at0, unit));
  A('position', 3, 0, false); A('aCode', 1, 3, false); A('normal', 3, 4); A('aRaw', 1, 7); A('color', 3, 8); A('aHot', 1, 11); A('skinIndex', 4, 12, false); A('skinWeight', 4, 16); A('aSurf', 4, 20); A('aDec', 4, 24); g.setIndex(quads(cap)); g.setDrawRange(0, n * 6); return g;
}
// every body is a list of squares, and one list of corners does for all of them
let Q16 = null, Q32 = null; export const quads = (n) => { const big = n * 4 > 65535, q = big ? Q32 : Q16; if (q && q.count >= n * 6) return q; const m = big ? Math.ceil((n * 1.3) / 4096) * 4096 : 16383, a = big ? new Uint32Array(m * 6) : new Uint16Array(m * 6); for (let i = 0; i < m; i++) { const v = i * 4, o = i * 6; a[o] = v; a[o + 1] = v + 1; a[o + 2] = v + 2; a[o + 3] = v; a[o + 4] = v + 2; a[o + 5] = v + 3; } const b = new THREE.BufferAttribute(a, 1); if (big) Q32 = b; else Q16 = b; return b; };

// ---- how a cube looks ----------------------------------------------------------------
// The game's own grime, dust, rain and painted pictures, looked up once in the middle of each cube
let mat = null;
// One paint for everybody in a place. A renderer that is thrown away after a picture brings its own (fresh), or this one would hold on to it for ever
export const voxMat = () => { if (!mat) { mat = fresh(); mat.userData.kept = true; } return mat; };
export function fresh() {
  const mat = grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { attr: true, local: 'bind', amt: 0.95, dust: 0.3, scale: 1.1, bump: 0, art: true });
  const was = mat.onBeforeCompile, flat = (s) => s.replace(/varying vec3 vGW; ?varying vec3 vGN;/, 'flat varying vec3 vGW; flat varying vec3 vGN;').replace('centroid varying vec4 vSurf;', 'flat varying vec4 vSurf;').replace('centroid varying vec4 vDec;', 'flat varying vec4 vDec;');
  mat.onBeforeCompile = (sh) => { was(sh); sh.uniforms.uT = shared.time;
    sh.vertexShader = flat(sh.vertexShader).replace('#include <common>', '#include <common>\nattribute float aCode,aRaw,aHot; uniform float uT; flat varying vec2 vRaw;').replace('#include <beginnormal_vertex>', 'vec3 unitN=normalize(normal*2.0-1.0), objectNormal=unitN;').replace('#include <color_vertex>', '#include <color_vertex>\n vColor*=vColor; { float hb=floor(aHot*255.0+0.5), blue=step(127.5,hb), age=mod(uT*2.0-mod(hb,128.0),128.0)*0.5, life=blue>0.5?1.6:9.0; float heat=hb<0.5?0.0:clamp(1.0-age/life,0.0,1.0); vRaw=vec2(aRaw,blue>0.5?-heat:heat); }')
      .replace('vGW=position; vGN=normal;', '{ float h=mod(aCode,8.0); vec3 c=vec3(mod(h,2.0),mod(floor(h*0.5),2.0),floor(h*0.25)); vGW=(bindMatrix*vec4(position-c+0.5,1.0)).xyz; vGN=unitN; }').replace('vSurf=aSurf;', 'vSurf=vec4(aSurf.xyz,aSurf.w*aSurf.w*8.0);').replace(/vDec=vec4\(aDec[^;]*;/, 'vDec=vec4(aDec.xyz,aDec.w*255.0-2.0);');
    sh.fragmentShader = flat(sh.fragmentShader).replace('#include <common>', '#include <common>\nflat varying vec2 vRaw;').replace(/texture2D\(tGrime,((?:[^()]|\([^()]*\))*)\)/g, 'textureLod(tGrime,$1,gLod)').replace('void triGrime(){', 'void triGrime(){ float gLod=log2(float(textureSize(tGrime,0).x)*0.018);').replace('dx=dFdx(q)*0.94, dy=dFdy(q)*0.94;', 'dx=vec2(0.05,0.0), dy=vec2(0.0,0.05);').replace('triGrime();\n', 'triGrime(); gG=mix(gG,vec4(0.0,0.0,0.0,0.5),vRaw.x); gUp*=1.0-vRaw.x;\n').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vRaw.y>0.0?vec3(0.42,0.08*vRaw.y,0.008)*vRaw.y*vRaw.y:vec3(0.07,0.2,0.5)*vRaw.y*vRaw.y;').replace('#include <opaque_fragment>', 'if(!gl_FrontFacing) outgoingLight*=0.06; // where two limbs part one looks into the body: a dark fold\n#include <opaque_fragment>').replace(/\{ float bk=[^;]*; normal=gBump\([^;]*; +\}/, ''); };
  mat.customProgramCacheKey = () => 'voxel'; maskMotion({ traverse: (f) => f({ material: mat }) }); return mat;
}

// ---- further away -------------------------------------------------------------------
// The same body in cubes twice as big: a cell is there when enough of its eight were
export function half(S) {
  const { G, nx, ny, nz, at, n, x0, y0, z0 } = S, ox = x0 & 1, oy = y0 & 1, oz = z0 & 1, mx = ((nx + ox + 1) >> 1) + 2, my = ((ny + oy + 1) >> 1) + 2, mz = ((nz + oz + 1) >> 1) + 2, H = new Uint8Array(mx * my * mz), of = (x, y, z) => ((x + ox) >> 1) + 1 + (((y + oy) >> 1) + 1) * mx + (((z + oz) >> 1) + 1) * mx * my;
  for (let z = 0, c = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, c++) if (G[c] !== 2) H[of(x, y, z)]++;
  const no = new Map(), A = [], sum = []; for (let k = 0; k < n; k++) { const c = at[k]; if (G[c] !== 1) continue; const z = (c / (nx * ny)) | 0, y = ((c - z * nx * ny) / nx) | 0, x = c - z * nx * ny - y * nx, q = of(x, y, z); if (H[q] < 3) continue; let j = no.get(q); if (j === undefined) { no.set(q, (j = A.length)); A.push(k); sum.push([q, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); } const s = sum[j], C = S.col[k], F = S.surf[k]; s[1]++; for (let i = 0; i < 3; i++) { s[2 + i] += ((C >>> (i * 8)) & 255) ** 2; s[5 + i] += S.nor[k * 3 + i]; } for (let i = 0; i < 4; i++) s[8 + i] += (F >>> (i * 8)) & 255; s[12] += S.airy[k]; if (S.dec[k]) s[13] = S.dec[k]; }
  const m = A.length, B = { cell: S.cell * 2, x0: ((x0 - ox) >> 1) - 1, y0: ((y0 - oy) >> 1) - 1, z0: ((z0 - oz) >> 1) - 1, nx: mx, ny: my, nz: mz, G: H, step: [1, mx, mx * my], at: sum.map((s) => s[0]), n: m, si: Uint32Array.from(A, (k) => S.si[k]), sw: Uint32Array.from(A, (k) => S.sw[k]), nor: new Float32Array(m * 3), col: new Uint32Array(m), surf: new Uint32Array(m), dec: Uint32Array.from(sum, (s) => s[13]), airy: Float32Array.from(sum, (s) => s[12] / s[1]) };
  for (let c = 0; c < H.length; c++) H[c] = H[c] >= 3 ? 0 : 2; sum.forEach((s, j) => { const w = 1 / s[1], l = 1 / (Math.hypot(s[5], s[6], s[7]) || 1); H[s[0]] = 1; B.nor[j * 3] = s[5] * l; B.nor[j * 3 + 1] = s[6] * l; B.nor[j * 3 + 2] = s[7] * l; B.col[j] = four(Math.sqrt(s[2] * w), Math.sqrt(s[3] * w), Math.sqrt(s[4] * w), 0); B.surf[j] = four(s[8] * w, s[9] * w, s[10] * w, s[11] * w); });
  if (id.length < H.length) id = grown(id, H.length); if (own.length < H.length) own = grown(own, H.length); for (let j = 0; j < m; j++) id[B.at[j]] = j; return B;
}

// Cubes on the end of somebody's double (lod.js), in the form that is in. v0: the first corner that is theirs. from, n: these faces only
export function spill(S, g, v0, U = new Uint32Array(S.buf.array.buffer), n = S.F.length, from = 0) {
  const A = g.attributes, P = A.position.array, N = A.normal.array, C = A.color.array, F = A.aSurf.array, J = new Uint32Array(A.skinIndex.array.buffer), K = new Uint32Array(A.skinWeight.array.buffer), D = A.aDec?.array, c = S.cell, x0 = S.x0, y0 = S.y0, z0 = S.z0;
  for (let i = from * 4, v = v0 + i, o = i * 7; i < n * 4; i++, v++, o += 7) { const p = U[o], q = U[o + 1], t = U[o + 2] >>> 24, k = t && t < 128 ? 0x0a40a0 : U[o + 2], f = U[o + 5], d = U[o + 6], r = k & 255, h = (k >>> 8) & 255, b = (k >>> 16) & 255, e = t && t < 128 ? 70 : f >>> 24; // an ember glows from afar as well
    P[v * 3] = (x0 + (p & 255)) * c; P[v * 3 + 1] = (y0 + ((p >>> 8) & 255)) * c; P[v * 3 + 2] = (z0 + ((p >>> 16) & 255)) * c; N[v * 4] = (q & 255) - 128; N[v * 4 + 1] = ((q >>> 8) & 255) - 128; N[v * 4 + 2] = ((q >>> 16) & 255) - 128; C[v * 4] = r * r; C[v * 4 + 1] = h * h; C[v * 4 + 2] = b * b;
    F[v * 4] = (f & 255) / 255; F[v * 4 + 1] = ((f >>> 8) & 255) / 255; F[v * 4 + 2] = ((f >>> 16) & 255) / 255; F[v * 4 + 3] = (e * e * 8) / 65025; J[v] = U[o + 3]; K[v] = U[o + 4]; if (D) { D[v * 4] = ((d & 255) * 8192) / 255; D[v * 4 + 1] = (((d >>> 8) & 255) * 8192) / 255; D[v * 4 + 2] = (((d >>> 16) & 255) * 8192) / 255; D[v * 4 + 3] = d >>> 24; } }
}

// ---- whoever wants somebody in cubes calls this -----------------------------------------
// close: for a rider who fills the picture. Slow machines get larger cubes
export const close = () => (now.rank > 1 ? FINE : RACE), afar = () => (now.rank > 1 ? PACK : 0.034);
// In a fight on foot nobody rides anywhere, so everybody there can have many more of them than on a road
export const infight = () => [0.021, 0.0135, 0.0095, 0.008][now.rank];
const looks = (r, cell) => { const L = [cell], P = r.suit.material.userData.paint; for (const k in P) { const v = P[k].value; L.push(v?.isColor ? v.getHex() : v?.toArray ? v.toArray().map((q) => +q.toFixed(3)) : v?.isTexture ? 0 : v); } const walk = (o) => { for (const c of o.children) if (c !== r.gunMount && !c.userData.vox) { if (c.isMesh && c.geometry.attributes.aSurf) L.push(c.geometry.attributes.position.count, c.material.userData.tile?.value.toArray()); walk(c); } }; walk(r.group); return JSON.stringify(L); };
// Again after anything that may have changed how they look: it does nothing when it has not. In a race the double does it (lod.js)
export function cubes(r, cell = close(), paint = null) { if (!wish().voxel) { r.vox?.dispose(); return null; } const s = looks(r, cell); if (r.vox?.looks === s) { r.vox.follow(); return r.vox; } r.vox?.dispose(); const v = new VoxelBody(r, cell); if (paint) v.mesh.material = paint; v.looks = s; return v; }

// ---- a rider in cubes ----------------------------------------------------------------
export class VoxelBody {
  constructor(r, cell = FINE, most = 1e9) { // most: triangles. A long cape has two sides, and then the cubes grow a little
    this.r = r; const t = performance.now(), A = gather(r, cell); this.seen = A.seen; this.stay = A.stay; this.refs = A.refs; /* the bind pose to the pose of the grid, bone by bone; null: the same */ this.art = !!A.art; this.W = null; this.rev = 0; let S = lay(A, cell); faces(S); if (S.F.length * 2 > most) { S = lay(A, Math.min(PACK, cell * Math.sqrt((S.F.length * 2.06) / most))); faces(S); } this.S = S; this.cell = S.cell; this.geometry = build(S, S.F); this.ms = performance.now() - t; this.tris = S.F.length * 2;
    const c = S.cell, M = new THREE.Matrix4().makeScale(c, c, c).setPosition(S.x0 * c, S.y0 * c, S.z0 * c); this.skel = A.ref ? new THREE.Skeleton(r.skel.bones, A.ref) : r.skel;
    const m = (this.mesh = new THREE.SkinnedMesh(this.geometry, voxMat())); m.userData.vox = this; m.castShadow = m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 1.6); m.bind(this.skel, M); r.group.add(m); r.vox = this; this.on = false; this.show(true);
  }
  // the body for a double, three sizes of it; 0 the cubes it is drawn with up close
  size(l) { const Z = (this.sizes ||= [this.S]); while (Z.length <= l) { const B = half(Z[Z.length - 1]); build(B); Z.push(B); } return Z[l]; }
  // something was taken off them and put on again, and looks the same: the cubes stand for the new one as well. If it does not look the same, build a new body
  follow() { const r = this.r, dress = (o) => { for (const c of o.children) { if (c === r.gunMount || c.userData.vox) continue; if (c.isMesh && c.geometry.attributes.aSurf && !c.material.transparent && !this.seen.includes(c)) { this.seen.push(c); if (this.on) c.layers.mask = 0; } dress(c); } }; dress(r.group); this.seen = this.seen.filter((o) => o === r.suit || o.parent); }
  show(on) { if (on === this.on) return; this.on = on; for (const o of this.seen) o.layers.mask = on ? 0 : 1; this.mesh.visible = on; }
  dispose() { this.show(false); this.mesh.removeFromParent(); this.geometry.dispose(); if (this.skel !== this.r.skel) this.skel.dispose(); this.r.vox = null; }
}
