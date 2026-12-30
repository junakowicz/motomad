import * as THREE from 'three';
import './still.js';
import { grunge, maskMotion } from './materials.js';
import { suitPaint } from './rider.js';
import { VoxelBody, PACK, RACE, slack, spill, wish } from './voxel.js';
import { far } from './wounds.js';
import { sheet } from './marks.js';
import { now as lvl } from './detail.js';

// ---------------------------------------------------------------------------
// Fewer triangles for things that are small on the screen.
//   thin()      any mesh with its corners gathered into cells of a given size
//   Double      a rider with machine, gun and armour as ONE mesh and one draw
//               call, in four sizes. It hangs on the same joints as the real
//               one, so it leans, steers, aims and falls exactly the same
//   bySize()    static geometry with its largest faces first: how far away it is
//               says how much of the list is worth sending
//   shadowGate  things may look different to the sun than to the eye
// A size is right when one cell covers less than a pixel: nobody can see it then.
// ---------------------------------------------------------------------------
const CELLS = [0.016, 0.034, 0.07, 0.14]; // metres; what is thinner than a cell melts away
const LEAN = [0.03, 0.06, 0.12]; // where the first of them is all there is, however close (POTATO)
const MIP = [0, 1, 2, 2]; // and how many times the cubes of a voxel body have doubled by then

// A soup of corners: p position, n normal, c colour, s surface, w wear, j joints,
// k weights, d painted pictures, g which piece a corner belongs to (pieces never grow together), i triangles
function soup(n, ni) { return { n: 0, p: new Float32Array(n * 3), N: new Float32Array(n * 3), c: new Float32Array(n * 3), s: new Float32Array(n * 4), w: new Float32Array(n * 3), d: new Float32Array(n * 4), j: new Uint8Array(n * 4), k: new Uint8Array(n * 4), g: new Uint8Array(n), i: new Uint32Array(ni), m: 0 }; }

export function thin(A, cell) {
  const { n, p, N, c, s, w, j, k, g, i: I } = A, inv = 1 / cell, of = new Uint32Array(n); let q = 0, bits = 1; while (bits < n * 2) bits *= 2; const full = bits - 1, slot = new Int32Array(bits).fill(-1), ka = new Int32Array(n), kb = new Int32Array(n);
  for (let v = 0; v < n; v++) { // an open table instead of a Map: ten times as fast, and this runs for every rider while loading
    const a = ((Math.round(p[v * 3] * inv) & 2047) << 11) | (Math.round(p[v * 3 + 1] * inv) & 2047), b = ((Math.round(p[v * 3 + 2] * inv) & 2047) << 8) | g[v]; let h = (Math.imul(a, 73856093) ^ Math.imul(b, 83492791)); h = (h ^ (h >>> 15)) & full;
    while (slot[h] >= 0 && (ka[slot[h]] !== a || kb[slot[h]] !== b)) h = (h + 1) & full; let e = slot[h]; if (e < 0) { e = slot[h] = q++; ka[e] = a; kb[e] = b; } of[v] = e;
  }
  // where a cell's corner goes: the point nearest to all the planes that meet in it
  const M = new Float64Array(q * 4), Q = new Float64Array(q * 9);
  for (let v = 0; v < n; v++) { const e = of[v] * 4; M[e] += p[v * 3]; M[e + 1] += p[v * 3 + 1]; M[e + 2] += p[v * 3 + 2]; M[e + 3]++; }
  for (let e = 0; e < q; e++) { const t = 1 / M[e * 4 + 3]; M[e * 4] *= t; M[e * 4 + 1] *= t; M[e * 4 + 2] *= t; }
  const out = new Uint32Array(A.m); let m = 0, room = 1; while (room < A.m) room *= 2; const last = room - 1, seen = new Int32Array(room).fill(-1); // where in `out` a triangle of these three cells stands
  for (let t = 0; t < A.m; t += 3) {
    const a = I[t], b = I[t + 1], d = I[t + 2], ea = of[a], eb = of[b], ed = of[d], ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
    const ux = p[b * 3] - ax, uy = p[b * 3 + 1] - ay, uz = p[b * 3 + 2] - az, vx = p[d * 3] - ax, vy = p[d * 3 + 1] - ay, vz = p[d * 3 + 2] - az;
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.sqrt(x * x + y * y + z * z); if (l > 1e-12) { x /= l; y /= l; z /= l;
      for (let h = 0; h < 3; h++) { const e = h === 0 ? ea : h === 1 ? eb : ed; if ((h === 1 && e === ea) || (h === 2 && (e === ea || e === eb))) continue; const o = e * 9, r = x * (M[e * 4] - ax) + y * (M[e * 4 + 1] - ay) + z * (M[e * 4 + 2] - az); // plane seen from the middle of the cell
        Q[o] += l * x * x; Q[o + 1] += l * x * y; Q[o + 2] += l * x * z; Q[o + 3] += l * y * y; Q[o + 4] += l * y * z; Q[o + 5] += l * z * z; Q[o + 6] -= l * r * x; Q[o + 7] -= l * r * y; Q[o + 8] -= l * r * z; } }
    if (ea === eb || eb === ed || ea === ed) continue;
    let i0 = a, i1 = b, i2 = d, e0 = ea, e1 = eb, e2 = ed; if (!(ea < eb && ea < ed)) { if (eb < ed) { i0 = b; i1 = d; i2 = a; e0 = eb; e1 = ed; e2 = ea; } else { i0 = d; i1 = a; i2 = b; e0 = ed; e1 = ea; e2 = eb; } }
    let h = Math.imul(e0, 73856093) ^ Math.imul(e1, 19349663) ^ Math.imul(e2, 83492791); h = (h ^ (h >>> 15)) & last; let old = false;
    while (seen[h] >= 0) { const o = seen[h]; if (of[out[o]] === e0 && of[out[o + 1]] === e1 && of[out[o + 2]] === e2) { old = true; break; } h = (h + 1) & last; } if (old) continue; seen[h] = m; // a hundred bolts in one cell are one bolt
    out[m] = i0; out[m + 1] = i1; out[m + 2] = i2; m += 3;
  }
  for (let e = 0; e < q; e++) {
    const o = e * 9, tr = (Q[o] + Q[o + 3] + Q[o + 5]) * 0.08 + 1e-12, a = Q[o] + tr, b = Q[o + 1], d = Q[o + 2], f = Q[o + 3] + tr, h = Q[o + 4], r = Q[o + 5] + tr, X = Q[o + 6], Y = Q[o + 7], Z = Q[o + 8];
    const A0 = f * r - h * h, B0 = d * h - b * r, C0 = b * h - d * f, det = a * A0 + b * B0 + d * C0; if (Math.abs(det) < 1e-30) continue;
    const x = (A0 * X + B0 * Y + C0 * Z) / det, y = (B0 * X + (a * r - d * d) * Y + (b * d - a * h) * Z) / det, z = (C0 * X + (b * d - a * h) * Y + (a * f - b * b) * Z) / det;
    if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < cell * 0.6) { M[e * 4] += x; M[e * 4 + 1] += y; M[e * 4 + 2] += z; }
  }
  // one new corner for each side a cell is seen from, so flat stays flat and edges stay hard
  const face = new Int32Array(q * 6).fill(-1), to = new Int32Array(n).fill(-1), B = soup(Math.min(n, q * 6), m), cnt = new Float32Array(Math.min(n, q * 6)); let u = 0;
  for (let t = 0; t < m; t++) { const v = out[t]; let r = to[v];
    if (r < 0) { const x = N[v * 3], y = N[v * 3 + 1], z = N[v * 3 + 2], ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), f = of[v] * 6 + (ax > ay && ax > az ? (x > 0 ? 0 : 1) : ay > az ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5); r = face[f];
      if (r < 0) { r = face[f] = u++; const e = of[v] * 4; B.p[r * 3] = M[e]; B.p[r * 3 + 1] = M[e + 1]; B.p[r * 3 + 2] = M[e + 2]; B.g[r] = g[v]; for (let h = 0; h < 4; h++) { B.j[r * 4 + h] = j[v * 4 + h]; B.k[r * 4 + h] = k[v * 4 + h]; } B.d[r * 4 + 3] = A.d[v * 4 + 3]; }
      to[v] = r; const W = 1 + 14 * Math.min(1, s[v * 4 + 3]); /* a lamp outshines what it is screwed to */ cnt[r] += W; for (let h = 0; h < 3; h++) { B.N[r * 3 + h] += N[v * 3 + h]; B.c[r * 3 + h] += W * c[v * 3 + h]; B.w[r * 3 + h] += W * w[v * 3 + h]; B.d[r * 4 + h] += W * A.d[v * 4 + h]; } for (let h = 0; h < 4; h++) B.s[r * 4 + h] += W * s[v * 4 + h]; }
    B.i[t] = r; }
  for (let r = 0; r < u; r++) { const t = 1 / cnt[r], l = 1 / (Math.hypot(B.N[r * 3], B.N[r * 3 + 1], B.N[r * 3 + 2]) || 1); for (let h = 0; h < 3; h++) { B.N[r * 3 + h] *= l; B.c[r * 3 + h] *= t; B.w[r * 3 + h] *= t; B.d[r * 4 + h] *= t; } for (let h = 0; h < 4; h++) B.s[r * 4 + h] *= t; }
  B.n = u; B.m = m; return B;
}

const PIECE = 3000; // faces of a hurt rider's copy brought up to date in one frame
// V: a rider of cubes (voxel.js) goes on the end, with room for the insides of a wound
function pack(A, art, V = null) {
  const v0 = A.n, i0 = A.m; if (V) { const f = slack(V.F.length), B = soup(v0 + f * 4, i0 + f * 6); for (const k of ['p', 'N', 'c', 's', 'w', 'd', 'j', 'k']) B[k].set(A[k].subarray(0, (A[k].length / A.g.length) * v0)); B.i.set(A.i.subarray(0, i0)); for (let q = 0, o = i0, v = v0; q < f; q++, v += 4) { B.i[o++] = v; B.i[o++] = v + 1; B.i[o++] = v + 2; B.i[o++] = v; B.i[o++] = v + 2; B.i[o++] = v + 3; } B.n = v0 + f * 4; B.m = i0 + f * 6; A = B; }
  const g = new THREE.BufferGeometry(), n = A.n, nn = new Int8Array(n * 4), cc = new Uint16Array(n * 4), ss = new Float32Array(n * 4), ww = new Uint8Array(n * 4);
  for (let v = 0; v < n; v++) { for (let h = 0; h < 3; h++) { nn[v * 4 + h] = Math.round(A.N[v * 3 + h] * 127); cc[v * 4 + h] = Math.min(65535, Math.round(A.c[v * 3 + h] * 65535)); ww[v * 4 + h] = Math.round(Math.max(0, Math.min(1, A.w[v * 3 + h])) * 255); } }
  ss.set(A.s.subarray(0, n * 4));
  g.setAttribute('position', new THREE.BufferAttribute(A.p.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(cc, 4, true)); g.setAttribute('aSurf', new THREE.BufferAttribute(ss, 4)); g.setAttribute('aWear', new THREE.BufferAttribute(ww, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(A.j.slice(0, n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(A.k.slice(0, n * 4), 4, true));
  if (art) { const dd = new Int16Array(n * 4); for (let v = 0; v < n; v++) { for (let h = 0; h < 3; h++) dd[v * 4 + h] = Math.max(-32767, Math.min(32767, Math.round(A.d[v * 4 + h] * 8192))); dd[v * 4 + 3] = A.d[v * 4 + 3]; } g.setAttribute('aDec', new THREE.BufferAttribute(dd, 4)); }
  g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(A.i.subarray(0, A.m)) : A.i.slice(0, A.m), 1)); if (V) { spill(V, g, v0); g.userData.body = { v0, i0, most: (A.n - v0) / 4, rev: 0 }; g.setDrawRange(0, i0 + V.F.length * 6); } return g;
}

// all doubles share one skin: machine, leathers and kit in the paint they really wear
let mat = null;
export function doubleMat() {
  if (mat) return mat; mat = grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { attr: true, local: 'bind', amt: 0.95, dust: 0.3, scale: 1.1, bump: 0.0012, worn: true, art: true });
  maskMotion({ traverse: (f) => f({ material: mat }) }); mat.userData.kept = true; return mat;
}

const _m = new THREE.Matrix4(), _i = new THREE.Matrix4(), ZERO = new Float32Array(16), rgb = new THREE.Color();
const HOLLOW = new THREE.BufferGeometry(), UNSEEN = new THREE.MeshBasicMaterial({ visible: false }); HOLLOW.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); HOLLOW.setDrawRange(0, 0); HOLLOW.boundingSphere = new THREE.Sphere();
// The outside of a rider, clothes, kit and plates, taken from the double: corners as they were before anybody bent
// them, and which bone each belongs to. The machine and the gun are in there too and are left out
function rideSkin(r, g, own, first, bones) {
  const P = g.attributes.position, O = g.attributes.normal, J = g.attributes.skinIndex, W = g.attributes.skinWeight, I = g.index, n = P.count, S = { p: new Float32Array(n * 3), n: new Float32Array(n * 3), j: new Uint8Array(n * 4), w: new Uint8Array(n * 4), own: new Uint8Array(n), i: null }, ok = new Uint8Array(n);
  const hung = own.map((o) => { const M = new THREE.Matrix4(); for (let q = o; q; q = q.parent) { if (q === r.gunMount) return null; const b = bones.indexOf(q); if (b >= 0) return { b, M: new THREE.Matrix4().copy(r.skel.boneInverses[b]).invert().multiply(M), N: new THREE.Matrix3() }; q.updateMatrix(); M.premultiply(q.matrix); } return null; }); for (const h of hung) h?.N.getNormalMatrix(h.M);
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let v = 0; v < n; v++) { const a = J.array[v * 4]; p.fromBufferAttribute(P, v); q.fromBufferAttribute(O, v); // a rider has fewer joints than `first`; what hangs on a later one moves with it as a whole
    if (a >= first) { const h = hung[a - first]; if (!h) continue; p.applyMatrix4(h.M); q.applyMatrix3(h.N).normalize(); S.own[v] = S.j[v * 4] = h.b; S.w[v * 4] = 255; } else { let best = -1; for (let k = 0; k < 4; k++) { const w = W.array[v * 4 + k]; S.j[v * 4 + k] = J.array[v * 4 + k]; S.w[v * 4 + k] = w; if (w > best) { best = w; S.own[v] = J.array[v * 4 + k]; } } }
    ok[v] = 1; p.toArray(S.p, v * 3); q.toArray(S.n, v * 3); }
  const out = new Uint32Array(I.count); let m = 0; for (let t = 0; t < I.count; t += 3) { const a = I.array[t], b = I.array[t + 1], c = I.array[t + 2]; if (ok[a] && ok[b] && ok[c]) { out[m++] = a; out[m++] = b; out[m++] = c; } } S.i = out.slice(0, m); return S;
}
const under = (o, top) => { for (let p = o; p; p = p.parent) if (p === top) return true; return false; };
export class Double {
  // gun: false leaves the gun out, for a rider who changes it on the road
  constructor(pm, { gun = true, scene = pm.group.parent } = {}) {
    this.pm = pm; this.level = 0; this.awake = true; const r = pm.rider, vox = (this.vox = wish().voxel ? r.vox || new VoxelBody(r, pm.light ? PACK : RACE, 31000) : null), cubes = new Set(vox ? [...vox.seen, vox.mesh] : []), own = [], tags = [], joints = [...r.skel.bones], inv = r.skel.boneInverses.map((m) => m.clone()); this.whole = true;
    pm.group.updateMatrixWorld(true);
    pm.group.traverse((o) => { if (o === r.suit || o === r.kitMesh || cubes.has(o) || o.userData.double || !(o.isMesh || o.isSprite || o.isPoints || o.isLine)) return; const m = o.material; if (!gun && under(o, r.gunMount)) { this.whole = false; return; }
      if (o.isMesh && !m.transparent && o.geometry.attributes.aSurf) own.push(o); else if (o.isMesh && m.isMeshStandardMaterial && (!m.transparent || m.userData.tag) && m.map) tags.push(o); else if (under(o, pm.chassis)) this.whole = false; });
    this.own = own; this.tags = tags; this.real = vox ? [vox.mesh, vox.mesh, ...own] : [r.suit, r.kitMesh, ...own]; const keys = own.map((o) => Object.keys(o.parent.userData).find((k) => o.parent.userData[k] === o)); this.hosts = own.map((o, i) => keys[i] && [o.parent, keys[i]]);
    let n = 0, m = 0; const count = (g) => { n += g.attributes.position.count; m += g.index ? g.index.count : g.attributes.position.count; };
    for (const o of [...(vox ? [] : [r.suit, r.kitMesh]), ...own, ...tags]) count(o === r.suit ? r.lods[0] : o.userData.far || o.geometry);
    let art = false, A = soup(n, m); const pour = (g, piece, joint, paint, skin) => { const E = g.attributes.aDec, T = skin?.userData.tile?.value; const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, S = g.attributes.aSurf, W = g.attributes.aWear, J = g.attributes.skinIndex, K = g.attributes.skinWeight, v0 = A.n;
      for (let v = 0; v < P.count; v++) { const a = v0 + v; A.p[a * 3] = P.getX(v); A.p[a * 3 + 1] = P.getY(v); A.p[a * 3 + 2] = P.getZ(v); A.N[a * 3] = N.getX(v); A.N[a * 3 + 1] = N.getY(v); A.N[a * 3 + 2] = N.getZ(v); A.g[a] = piece;
        if (paint) paint(v, a); else { A.c[a * 3] = C.getX(v); A.c[a * 3 + 1] = C.getY(v); A.c[a * 3 + 2] = C.getZ(v); A.s[a * 4] = S.getX(v); A.s[a * 4 + 1] = S.getY(v); A.s[a * 4 + 2] = S.getZ(v); A.s[a * 4 + 3] = S.getW(v); }
        if (E && T) { const q = E.array[v * 4 + 3], t = q >= 2 ? q - 2 : q ? T.y : T.x; if (t >= 0) { art = true; for (let h = 0; h < 3; h++) A.d[a * 4 + h] = E.array[v * 4 + h] / 8192; A.d[a * 4 + 3] = t + 2; } }
        if (W) { A.w[a * 3] = W.getX(v); A.w[a * 3 + 1] = W.getY(v); A.w[a * 3 + 2] = W.getZ(v); }
        if (J) for (let h = 0; h < 4; h++) { A.j[a * 4 + h] = J.array[v * 4 + h]; A.k[a * 4 + h] = K.array[v * 4 + h]; } else { A.j[a * 4] = joint; A.k[a * 4] = 255; } }
      if (g.index) for (let t = 0; t < g.index.count; t++) A.i[A.m++] = v0 + g.index.array[t]; else for (let t = 0; t < P.count; t++) A.i[A.m++] = v0 + t; A.n += P.count; };
    if (!vox) { const suit = suitPaint(r); pour(r.lods[0], 0, 0, (v, a) => { suit(v, rgb); A.c[a * 3] = rgb.r; A.c[a * 3 + 1] = rgb.g; A.c[a * 3 + 2] = rgb.b; A.s[a * 4] = suit.rough; }, r.suit.material); pour(r.kitMesh.geometry, 1, 0, null, r.kitMesh.material); } else art = vox.art;
    this.first = joints.length; own.forEach((o, i) => { joints.push(o); inv.push(new THREE.Matrix4()); pour(o.geometry, 2 + i, joints.length - 1, null, o.material); });
    // a number plate is a grey rectangle by the time its number cannot be read. far: what is left of a mesh by then, without the glass in it
    tags.forEach((o, i) => { joints.push(o); inv.push(new THREE.Matrix4()); pour(o.userData.far || o.geometry, 2 + own.length + i, joints.length - 1, (v, a) => { A.c[a * 3] = A.c[a * 3 + 1] = A.c[a * 3 + 2] = 0.3; A.s[a * 4] = 0.7; }); });
    this.cells = lvl.lean ? LEAN : CELLS; this.lods = []; let B = A; A = null; /* `bones` below would keep it for the whole race */ for (let i = 0; i < this.cells.length; i++) { B = thin(B, this.cells[i]); this.lods.push(pack(B, art, vox?.size(MIP[i]))); } B = null;
    const skel = (this.skel = new THREE.Skeleton(joints, inv)), nb = r.skel.bones.length, armed = joints.map((o) => under(o, r.gunMount)); this.joints = joints;
    skel.update = () => {}; // `sync` does it, and only when there is a new pose
    this.bones = () => { const out = skel.boneMatrices; _i.copy(pm.group.matrixWorld).invert(); for (let i = 0; i < joints.length; i++) { if (!joints[i] || (armed[i] && !r.gunMount.visible)) out.set(ZERO, i * 16); else { _m.multiplyMatrices(_i, joints[i].matrixWorld); if (i < nb) _m.multiply(inv[i]); _m.toArray(out, i * 16); } } if (skel.boneTexture !== null) skel.boneTexture.needsUpdate = true; };
    const mesh = (this.mesh = new THREE.SkinnedMesh(this.lods[0], doubleMat())); mesh.userData.double = true; mesh.bindMode = THREE.DetachedBindMode; mesh.bind(skel, new THREE.Matrix4()); mesh.matrixAutoUpdate = false; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 2.2); mesh.castShadow = true; mesh.receiveShadow = true; mesh.visible = false; scene.add(mesh); // beside the bike, not on it: the bones are measured from the bike, so between two poses one matrix moves the lot
    for (const o of this.real) o.castShadow = false; for (const o of tags) o.castShadow = false; // to the sun a rider is always the double
    this.casts = true; this.dark = 1;
  }

  // From here on there is no real thing any more, only this. What it was poured from is let go before it ever gets to the
  // graphics card: a dozen riders are ninety megabytes there, and as many again in main memory. The empty meshes stay, for they are
  // the joints this one hangs on
  only() {
    const r = this.pm.rider; if (this.vox) return; this.alone = true; this.show(1); const own = this.own, bones = r.skel.bones, B = this.lods[0], first = this.first;
    r.surface = () => rideSkin(r, B, own, first, bones); // where a shot leaves its mark now (marks.js)
    for (const o of this.real) { o.geometry = HOLLOW; o.material = UNSEEN; } r.lods = r.lods.map(() => HOLLOW);
  }

  // the coarsest one that will do at that distance, for that many pixels
  pick(dist, px) { return doubleFor(dist, px, this.level, this.cells); }

  // 0 the real thing, 1 to 4 thinner and thinner
  show(l) {
    if (this.alone) l = Math.max(1, l); if (l === this.level) return; const was = this.level > 0, on = l > 0; this.level = l; if (this.pm.rider.marks) this.pm.rider.marks.mesh.layers.mask = on ? 0 : 1;
    if (on !== was) { for (const o of this.real) o.layers.mask = on ? 0 : 1; this.mesh.visible = on; }
    for (const o of this.tags) o.layers.mask = l > 1 ? 0 : 1; this.pm.chassis.visible = l < 2 || !this.whole; if (on) this.mesh.geometry = this.lods[l - 1];
  }

  // once a frame, when everybody is where they are going to be. `awake`: there is a new pose
  // too. loose: the rider is not on the bike
  sync(loose = false) {
    const g = this.pm.group, m = this.mesh; if (!this.level && !this.casts) { this.awake = true; m.visible = false; return; }
    if (this.awake) { g.updateMatrixWorld(); if (loose) this.pm.rider.group.updateMatrixWorld(); this.bones(); this.awake = false; } else { g.updateMatrix(); g.matrixWorld.copy(g.matrix); }
    m.matrix.copy(g.matrixWorld); m.matrixWorldNeedsUpdate = true; m.visible = this.level > 0 && g.visible; if (this.pm.rider.marks) this.stained(this.pm.rider.marks);
  }

  // the marks on a smooth rider (marks.js), hung on these joints: however far away, they are still there
  stained(M) { let s = this.stain; if (!s) { s = this.stain = sheet(M.geometry); s.bindMode = THREE.DetachedBindMode; s.bind(this.skel, new THREE.Matrix4()); this.mesh.add(s); M.mesh.layers.mask = this.level ? 0 : 1; } s.geometry = M.geometry; s.visible = M.ni > 0; }

  // the rider has been hurt (wounds.js), and one of these does not show it yet: the one in use first. True when there was something to do, 'more' when it is half done: the larger cubes this frame, the copy with the next calls, a piece at a time
  torn(all = false) {
    const v = this.vox; if (!v) return false; const at = all ? [0, 1, 2, 3] : this.level ? [this.level - 1, ...(v.W?.cut.length ? [this.dark] : [])] : v.W?.cut.length ? [this.dark] : [];
    let did = false; for (const i of at) { const g = this.lods[i], b = g.userData.body; if (b.rev === v.rev) continue; if (!all && v.W && MIP[i] && !(v.torn?.rev === v.rev && v.torn.L.length > MIP[i])) { far(v, MIP[i]); return 'more'; } const { S, U, n } = far(v, MIP[i]), m = Math.min(n, b.most), p = all ? 0 : b.at || 0, q = all ? m : Math.min(m, p + PIECE), w = b.v0 + p * 4; if (!p) b.to = v.rev; if (q > p) { spill(S, g, b.v0, U, q, p); for (const k in g.attributes) { const a = g.attributes[k]; a.addUpdateRange(w * a.itemSize, (q - p) * 4 * a.itemSize); a.needsUpdate = true; } } did = true; if (q < m) { b.at = q; return 'more'; } b.at = 0; b.rev = b.to; g.setDrawRange(0, b.i0 + m * 6); if (!all) return true; } return did;
  }

  // parts that were taken off and bolted on again: hold on to the new ones
  follow() {
    const n = this.first; this.hosts.forEach((h, i) => { if (!h) return; const o = h[0].userData[h[1]] || null; if (o === this.joints[n + i]) return; this.joints[n + i] = o; if (!o) return; this.real[2 + i] = this.own[i] = o; o.castShadow = false; o.layers.mask = this.level ? 0 : 1; }); this.vox?.follow();
  }

  // what the sun sees: called round the shadow pass by the gate
  shade(on) { const m = this.mesh; if (on) { this._v = m.visible; this._g = m.geometry; m.visible = m.castShadow = this.casts && this.pm.group.visible; m.geometry = this.lods[this.dark]; } else { m.visible = this._v; m.geometry = this._g; } }

  dispose() { this.show(0); this.mesh.removeFromParent(); for (const g of this.lods) g.dispose(); this.skel.dispose(); this.mesh.material.dispose(); } // the paint is shared by all races: without this it would hold on to every renderer it was ever seen by
}

// how small a thing may be before nobody misses it: pixels a metre covers at 1 m
export const lens = { k: 600, set(camera, px) { this.k = px / (2 * Math.tan((camera.fov * Math.PI) / 360)); } };
// which double: the coarsest one whose cells stay under `px` pixels. Going back up
// takes a little more than going down, or a rider at the edge would flicker
export function doubleFor(dist, px, was = 0, cells = CELLS) { const per = lens.k / Math.max(dist, 0.5); let l = 0; for (let i = 0; i < cells.length; i++) if (cells[i] * per < px * (was > i ? 1.12 : 1)) l = i + 1; return l; }

// ---- static geometry --------------------------------------------------------
// Six loose corners per rectangle become four shared ones, and the faces are
// sorted from the largest to the smallest. `cut(size)` gives how many indices
// are left once everything under that size (metres, root of the area) is dropped.
// made out here on purpose: a function keeps everything alive that was in reach where it was written, and in there that is every loose corner of the scenery
const cutter = (ends) => (min) => (min >= 8 ? ends[0] : ends[Math.min(STEPS, Math.floor(-4 * Math.log2(Math.max(min, 1e-3) / 8)) + 1)]);
const STEPS = 33, big = (i) => 8 * 2 ** (-i / 4); // sizes from 8 m down to 3 cm, a quarter octave apart
export function bySize(g) {
  const names = Object.keys(g.attributes), at = names.map((k) => g.attributes[k]), p = g.attributes.position.array, n = p.length / 3, T = n / 3;
  const same = (a, b) => { a *= 3; b *= 3; if (p[a] !== p[b] || p[a + 1] !== p[b + 1] || p[a + 2] !== p[b + 2]) return false; a /= 3; b /= 3; for (const A of at) { const s = A.itemSize, r = A.array; for (let i = 0; i < s; i++) if (r[a * s + i] !== r[b * s + i]) return false; } return true; };
  const area = (t) => { const a = t * 9, ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2], vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; return Math.sqrt(x * x + y * y + z * z); };
  const use = new Uint32Array(n), keep = new Uint32Array(n), bin = new Uint8Array(T), two = new Uint8Array(T), fill = new Uint32Array(STEPS + 1); let u = 0;
  for (let t = 0; t < T; t++) { // a rectangle is two triangles in a row that share two corners, nearly always the same two
    const a = t * 3, b = a + 3; use[a] = u; use[a + 1] = u + 1; use[a + 2] = u + 2; keep[u] = a; keep[u + 1] = a + 1; keep[u + 2] = a + 2; u += 3; let q = area(t);
    if (t + 1 < T) { let h0 = -1, h1 = -1, h2 = -1, hits = 0; if (same(b, a) && same(b + 1, a + 2)) { h0 = 0; h1 = 2; hits = 2; } else for (let i = 0; i < 3; i++) { let h = -1; for (let k = 0; k < 3; k++) if (same(b + i, a + k)) { h = k; hits++; break; } if (i === 0) h0 = h; else if (i === 1) h1 = h; else h2 = h; }
      if (hits >= 2) { use[b] = h0 >= 0 ? use[a + h0] : ((keep[u] = b), u++); use[b + 1] = h1 >= 0 ? use[a + h1] : ((keep[u] = b + 1), u++); use[b + 2] = h2 >= 0 ? use[a + h2] : ((keep[u] = b + 2), u++); two[t] = 1; q += area(t + 1); } }
    const z = Math.sqrt(q), i = z >= 8 ? 0 : Math.min(STEPS, Math.ceil(-4 * Math.log2(z / 8) - 1e-6)); bin[t] = i; fill[i] += two[t] ? 6 : 3; if (two[t]) { bin[t + 1] = i; t++; }
  }
  const ends = new Uint32Array(STEPS + 1); for (let i = 0, k = 0; i <= STEPS; i++) { const c = fill[i]; fill[i] = k; k += c; ends[i] = k; }
  const idx = u < 65536 ? new Uint16Array(n) : new Uint32Array(n); for (let t = 0; t < T; t++) { let k = fill[bin[t]]; idx[k] = use[t * 3]; idx[k + 1] = use[t * 3 + 1]; idx[k + 2] = use[t * 3 + 2]; fill[bin[t]] = k + 3; }
  names.forEach((q, j) => { const A = at[j], s = A.itemSize, r = A.array, unit = q === 'normal', o = unit ? new Int8Array(u * 4) : new Float32Array(u * s); // a flat wall needs no float to say where it faces
    for (let v = 0; v < u; v++) { const f = keep[v] * s; if (unit) { o[v * 4] = Math.round(r[f] * 127); o[v * 4 + 1] = Math.round(r[f + 1] * 127); o[v * 4 + 2] = Math.round(r[f + 2] * 127); } else for (let i = 0; i < s; i++) o[v * s + i] = r[f + i]; }
    g.setAttribute(q, new THREE.BufferAttribute(o, unit ? 4 : s, unit)); });
  g.setIndex(new THREE.BufferAttribute(idx, 1)); if (lvl.lean) snug(g); g.userData.cut = cutter(ends); return g;
}

// The same shape in little more than half the room, for a machine that is short of it: which way a corner faces in
// bytes, colour and surface in sixteen bits instead of thirty-two. Nobody can tell
const bits16 = new Set(['color', 'aSurf', 'aMix']);
export function snug(g) {
  for (const k in g.attributes) { const a = g.attributes[k], s = a.itemSize, o = a.array, n = a.count; if (!(o instanceof Float32Array)) continue;
    if (k === 'normal') { const b = new Int8Array(n * 4); for (let v = 0; v < n; v++) for (let i = 0; i < 3; i++) b[v * 4 + i] = Math.round(o[v * 3 + i] * 127); g.setAttribute(k, new THREE.BufferAttribute(b, 4, true)); continue; } if (!bits16.has(k)) continue;
    let one = true; for (let i = 0; i < o.length && one; i++) one = o[i] >= 0 && o[i] <= 1; const b = new Uint16Array(n * 4).fill(one ? 65535 : 15360), H = THREE.DataUtils.toHalfFloat; for (let v = 0; v < n; v++) for (let i = 0; i < s; i++) { const x = o[v * s + i]; b[v * 4 + i] = one ? Math.round(x * 65535) : H(x); } // 15360 is a half's 1
    g.setAttribute(k, one ? new THREE.BufferAttribute(b, 4, true) : new THREE.Float16BufferAttribute(b, 4)); }
  return g;
}

// Whatever is built once and never changes need not lie in main memory as well once the graphics card has it
function gone() { this.array = null; }
export const onCard = (g) => { for (const k in g.attributes) g.attributes[k].onUpload(gone); g.index?.onUpload(gone); return g; };

// Static scenery that sends less the further off it stands. `view` is asked once
// a frame, `shade` round the shadow pass.
export class Heap {
  constructor() { this.L = []; this.texel = 0.05; }
  add(mesh) { const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingSphere) g.computeBoundingSphere(); this.L.push({ m: mesh, g, b: g.boundingBox, cut: g.userData.cut, n: 0, s: 0 }); mesh.matrixAutoUpdate = false; }
  view(cam, px) {
    const x = cam.position.x, y = cam.position.y, z = cam.position.z, per = px / lens.k;
    for (const h of this.L) { const b = h.b, dx = Math.max(b.min.x - x, 0, x - b.max.x), dy = Math.max(b.min.y - y, 0, y - b.max.y), dz = Math.max(b.min.z - z, 0, z - b.max.z), d = Math.sqrt(dx * dx + dy * dy + dz * dz), n = d > cam.far ? h.n : h.cut(d * per); h.m.visible = n > 0 && d < cam.far; if (n !== h.n) h.g.setDrawRange(0, (h.n = n)); }
  }
  shade(on) { for (const h of this.L) { if (on) { h.v = h.m.visible; h.m.visible = true; h.g.drawRange.count = h.cut(this.texel); } else { h.m.visible = h.v; h.g.drawRange.count = h.n; } } }
}

// ---- the sun's own view -------------------------------------------------------
export function shadowGate(renderer) {
  const sm = renderer.shadowMap, draw = sm.render, L = new Set();
  sm.render = function (lights, scene, camera) { if (!sm.enabled || !lights.length || (sm.autoUpdate === false && !sm.needsUpdate)) return draw.call(sm, lights, scene, camera); for (const h of L) h.shade(true); draw.call(sm, lights, scene, camera); for (const h of L) h.shade(false); };
  // three.js never quite forgets a renderer; it must not remember a whole race with it
  const end = renderer.dispose; renderer.dispose = function () { L.clear(); sm.render = draw; end.call(renderer); };
  return L;
}
