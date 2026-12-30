import * as THREE from 'three';
import { build, faces, lay, plug, voxMat } from '../voxel.js';
import { INK, blot, dent, harm, lump, opened, paint, send, take, hash, ink4 } from '../wounds.js';
import { Husk } from './husk.js';

// ---------------------------------------------------------------------------
// An animal out of the same small cubes as everybody else (voxel.js), with the
// same wounds (wounds.js). They are moulded parts on pivots (beasts.js), so there
// is no skin that bends: in the grid every part lies by itself, next to the others
// and not touching them, whole up to where it goes into the body. So nothing opens
// at a joint when it runs, and what comes off has an end. One mesh, one draw call.
//
//   beast.r = peltOf(beast, herd, cell)    r.vox is the body, as for a rider. The
//                    cubes are laid once for a kind and a size, and shared by the herd
//   new Hide(beast, {...})   the finishing hits: a Husk (husk.js) that is really opened
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const FUR = 0.74; // as castOf() has it: a shade darker than out on the road
// Where they are what they are, in the measures of the mould. skull: middle and half sizes; back: the spine; ribs: from, to along it; gut: from, to, how wide
const INSIDE = {
  coyote: { skull: [[0, 0.125, 0.12], [0.056, 0.056, 0.09]], neck: [[0, -0.02, -0.06], [0, 0.09, 0.06]], jaw: [[0, 0.13, 0.2], [0, 0.125, 0.37]], back: [[0, 0.61, -0.42], [0, 0.63, 0.36]], ribs: [[0, 0.55, -0.12], [0, 0.56, 0.34]], gut: [[0, 0.53, -0.36], [0, 0.53, -0.04], 0.07] },
  rat: { skull: [[0, 0.004, 0.045], [0.027, 0.028, 0.045]], jaw: [[0, 0, 0.08], [0, -0.003, 0.12]], back: [[0, 0.125, -0.15], [0, 0.1, 0.12]], ribs: [[0, 0.09, -0.02], [0, 0.082, 0.12]], gut: [[0, 0.085, -0.13], [0, 0.085, -0.03], 0.036] },
  lizard: { skull: [[0, 0.04, 0.16], [0.044, 0.034, 0.07]], neck: [[0, 0, -0.01], [0, 0.035, 0.1]], jaw: [[0, 0.036, 0.22], [0, 0.03, 0.33]], back: [[0, 0.175, -0.28], [0, 0.19, 0.25]], ribs: [[0, 0.145, -0.04], [0, 0.16, 0.22]], gut: [[0, 0.135, -0.22], [0, 0.14, -0.02], 0.055] },
  scorpion: { ichor: true, eyes: [0, 0.23, 0.2] }, // a shell, and what is in it
};
const LEG = /^([fb][lr]2?|[lr]\d)$/, STING = /^(s[ab]|[ab][34])$/;

// Every part in a place of its own: rows of boxes on a floor, and one floor on the other, in whichever way takes the least room
function plan(P, cell) {
  const gap = 3 * cell, all = 240 * cell, wx = Math.max(...P.map((p) => p.size.x + gap)), wz = Math.max(...P.map((p) => p.size.z + gap)), L = [...P].sort((a, b) => b.size.y - a.size.y || b.size.z - a.size.z); let best = null;
  for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
    const W = Math.max(wx, (all * (i + 1)) / 14), D = Math.max(wz, (all * (j + 1)) / 14), at = new Map(); let x = 0, y = 0, z = 0, row = 0, floor = 0, w = 0, d = 0;
    for (const p of L) { const a = p.size.x + gap, b = p.size.y + gap, c = p.size.z + gap; if (x && x + a > W + 1e-6) { z += row; x = row = 0; } if ((x || z) && z + c > D + 1e-6) { y += floor; x = z = row = floor = 0; } at.set(p, [x, y, z]); x += a; row = Math.max(row, c); floor = Math.max(floor, b); w = Math.max(w, x); d = Math.max(d, z + c); }
    const h = y + floor, most = Math.max(w, h, d), room = w * h * d * (most > all ? 100 * (most / all) : 1); if (!best || room < best.room) best = { room, at, most };
  } return best;
}
// All of them as one list of corners, as gather() in voxel.js makes it of a rider
function lined(herd, k, cell, extra) {
  const names = herd.spec.map((s) => s[0]), P = []; names.forEach((n, i) => { const g = herd.mesh[n]?.geometry; if (!g) return; const L = [{ g, M: null }, ...extra.filter((e) => e.n === n)], b = new THREE.Box3(); for (const q of L) { const c = new THREE.Box3().setFromBufferAttribute(q.g.attributes.position); if (q.M) c.applyMatrix4(q.M); b.union(c); } P.push({ n, i, L, lo: b.min.clone().multiplyScalar(k), size: b.getSize(V()).multiplyScalar(k) }); });
  let way = plan(P, cell); while (way.most > 240 * cell) { cell *= 1.06; way = plan(P, cell); } // the grid ends somewhere: the very large ones have cubes a little larger
  const off = names.map(() => V()); for (const p of P) { const [x, y, z] = way.at.get(p); off[p.i].set(x - p.lo.x, y - p.lo.y, z - p.lo.z); p.half = p.size.clone().multiplyScalar(0.5); p.mid = p.lo.clone().add(p.half); }
  let n = 0, m = 0; for (const p of P) for (const q of p.L) { q.shut = q.g.index ? plug(q.g) : []; n += q.g.attributes.position.count; m += q.g.index.count + q.shut.length; }
  const A = { r: {}, parts: [{}], suitT: 0, suitV: 0, n, m, head: null, P: new Float32Array(n * 3), N: new Float32Array(n * 3), J: new Uint8Array(n * 4 + 4), K: new Uint8Array(n * 4 + 4), I: new Uint32Array(m), C: new Float32Array(n * 3), S: new Float32Array(n * 4), D: new Float32Array(0) }, v = V(), R = new THREE.Matrix3(); let v0 = 0, t0 = 0;
  for (const p of P) for (const { g, M, shut, c, rough } of p.L) { const { position: gp, normal: gn, color: gc, aSurf: gs } = g.attributes, o = off[p.i]; if (M) R.getNormalMatrix(M);
    for (let i = 0; i < gp.count; i++) { const a = (v0 + i) * 3, b = (v0 + i) * 4; v.fromBufferAttribute(gp, i); if (M) v.applyMatrix4(M); A.P[a] = v.x * k + o.x; A.P[a + 1] = v.y * k + o.y; A.P[a + 2] = v.z * k + o.z; v.fromBufferAttribute(gn, i); if (M) v.applyMatrix3(R).normalize(); A.N[a] = v.x; A.N[a + 1] = v.y; A.N[a + 2] = v.z; A.J[b] = p.i; A.K[b] = 255; if (c) { A.C[a] = c.r; A.C[a + 1] = c.g; A.C[a + 2] = c.b; A.S[b] = rough; } else { A.C[a] = gc.getX(i) * FUR; A.C[a + 1] = gc.getY(i) * FUR; A.C[a + 2] = gc.getZ(i) * FUR; for (let j = 0; j < 4; j++) A.S[b + j] = gs.array[i * 4 + j]; } }
    if (!M && gc) soft(herd, p, v0, A.C); for (const L of [g.index.array, shut]) { for (let i = 0; i < L.length; i++) A.I[t0 + i] = L[i] + v0; t0 += L.length; } v0 += gp.count; }
  return { A, cell, P, off, names };
}
// Where a leg or a neck comes out of the body it still has the colour of what it comes out of
function soft(herd, p, v0, C) {
  const [, up, at] = herd.spec[p.i], from = up && herd.mesh[up]?.geometry, G = herd.mesh[p.n].geometry; if (!from || /^s[ab]$/.test(p.n)) return; const F = from.attributes, B = mean(G), R = B * 2.6, Q = G.attributes.position, near = B * 1.1;
  for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i), z = Q.getZ(i), d = Math.hypot(x, y, z) / R; if (d >= 1) continue; let n = 0, r = 0, g = 0, b = 0; for (let j = 0; j < F.position.count; j++) { const a = F.position.getX(j) - x - at[0], e = F.position.getY(j) - y - at[1], c = F.position.getZ(j) - z - at[2], q = a * a + e * e + c * c; if (q > near * near * 4 || F.aSurf.getW(j) > 0) continue; const w = 1 / (q + near * near * 0.05); n += w; r += w * F.color.getX(j); g += w * F.color.getY(j); b += w * F.color.getZ(j); }
    if (!n) continue; const k = Math.min(1, (1 - d) * 1.6) * 0.9, o = (v0 + i) * 3; C[o] += ((r / n) * FUR - C[o]) * k; C[o + 1] += ((g / n) * FUR - C[o + 1]) * k; C[o + 2] += ((b / n) * FUR - C[o + 2]) * k; }
}
// how much skin there is on one of them, in the measures of the mould. The large ones have larger cubes: nobody needs more than MANY to see what it is
const MANY = 52000, area = (herd) => (herd.skin ||= Object.values(herd.mesh).reduce((sum, { geometry: g }) => { const I = g.index.array, P = g.attributes.position, a = V(), b = V(), c = V(); for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(P, I[i]); b.fromBufferAttribute(P, I[i + 1]).sub(a); c.fromBufferAttribute(P, I[i + 2]).sub(a); sum += b.cross(c).length() / 2; } return sum; }, 0));
const mean = (g) => { g.boundingBox || g.computeBoundingBox(); const s = g.boundingBox.getSize(V()).toArray().sort((a, b) => a - b); return Math.sqrt(s[0] * s[1]) / 2; };
// No two hairs, and no two plates, are quite the same: a little lighter and darker from cube to cube, and in tufts along the back
function mottle(S, kind) {
  const m = kind === 'scorpion' ? 0.07 : kind === 'lizard' ? 0.13 : 0.17, dz = S.nx * S.ny; for (let i = 0; i < S.n; i++) { const c = S.at[i], z = (c / dz) | 0, y = ((c - z * dz) / S.nx) | 0, x = c % S.nx, f = 1 + m * (hash(c, 31) - 0.5) * 1.3 + m * (hash(((x + ((z / 3) | 0)) >> 1) + (y >> 1) * 401 + ((z / 5) | 0) * 90001, 32) - 0.5) * 1.6, q = S.col[i], a = q & 255, b = (q >>> 8) & 255, e = (q >>> 16) & 255, g = (a * 0.35 + b * 0.5 + e * 0.15) * 0.16; S.col[i] = ink4(...[a, b, e].map((v) => clamp((v * 0.84 + g) * f, 0, 255)), 0); }
}
function layout(herd, k, cell, extra) {
  const all = (herd.pelts ||= new Map()), key = `${k.toFixed(3)} ${cell} ${extra.length}`; let o = all.get(key); if (o) return o; const { A, cell: c, P, off, names } = lined(herd, k, Math.max(cell, Math.sqrt((area(herd) * k * k * 0.85) / MANY)), extra), S = lay(A, c); mottle(S, herd.kind); faces(S); const cubes = names.map(() => []); for (let i = 0; i < S.n; i++) cubes[S.si[i] & 255].push(S.at[i]);
  const X = INSIDE[herd.kind] || {}, no = Object.fromEntries(names.map((n, i) => [n, i])), to = (n, p) => V(...p).multiplyScalar(k).add(off[no[n]]), by = new Map(P.map((p) => [p.n, p])), girth = (p) => { const s = [p.half.x, p.half.y, p.half.z].sort((a, b) => a - b); return Math.sqrt(s[0] * s[1]); }, body = by.get('body'), seg = [], thick = clamp(Math.min(body.half.x, body.half.y) / 0.13, 0.4, 2.6);
  if (!X.ichor) { if (X.back) seg.push([to('body', X.back[0]), to('body', X.back[1]), 0.017 * thick]); for (const n of ['neck', 'jaw']) if (X[n]) seg.push([to('head', X[n][0]), to('head', X[n][1]), (n === 'neck' ? 0.017 : 0.012) * thick]);
    for (const p of P) { if (p.n === 'body' || p.n === 'head') continue; const kids = herd.spec.filter((s) => s[1] === p.n); let end = kids[0] && V(...kids[0][2]); if (!end) { const G = P.find((q) => q === p).L[0].g.attributes.position, q = V(); end = V(); for (let i = 0; i < G.count; i++) if (q.fromBufferAttribute(G, i).lengthSq() > end.lengthSq()) end.copy(q); end.multiplyScalar(0.86); } seg.push([off[p.i].clone(), end.multiplyScalar(k).add(off[p.i]), clamp(girth(p) * 0.36, 0.004, 0.03)]); } }
  const pair = (n, L, r) => [to(n, L[0]), to(n, L[1]), r * k];
  o = { S, cell: S.cell, frame: { aim: aimed, k, kind: herd.kind, S, cubes, no, off, by, girth, reg: Uint8Array.from(names, (_, i) => 10 + i), trunk: 10 + no.body, ichor: !!X.ichor, thick, seg, sk: X.skull ? X.skull[1].map((q) => q * k) : null, skull: X.skull ? to('head', X.skull[0]) : null, rib: X.ribs ? pair('body', X.ribs, 0) : null, gut: X.gut ? pair('body', X.gut, X.gut[2]) : null, eyes: X.eyes && V(...X.eyes).multiplyScalar(k), far: Math.max(...P.map((p) => p.size.length())) * 0.6 + 0.1 }, names, refs: off.map((q) => new THREE.Matrix4().setPosition(q)), inv: off.map((q) => new THREE.Matrix4().makeScale(1 / k, 1 / k, 1 / k).multiply(new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z))) };
  all.set(key, o); return o;
}

// ---- one of the herd --------------------------------------------------------------------
class Pelt {
  constructor(r, L, seen) {
    this.r = r; this.S = { ...L.S }; this.cell = L.cell; this.refs = L.refs; this.W = null; this.rev = 0; this.robot = false; this.tris = this.S.F.length * 2; this.geometry = build(this.S, this.S.F); this.skel = r.skel; const c = this.cell, m = (this.mesh = new THREE.SkinnedMesh(this.geometry, voxMat()));
    m.userData.vox = this; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.bind(this.skel, new THREE.Matrix4().makeScale(c, c, c).setPosition(this.S.x0 * c, this.S.y0 * c, this.S.z0 * c)); r.group.add(m); this.seen = seen; this.on = false; this.show(true);
  }
  show(on) { if (on === this.on) return; this.on = on; for (const o of this.seen) o.layers.mask = on ? 0 : 1; this.mesh.visible = on; }
  dispose() { this.show(false); this.mesh.removeFromParent(); this.geometry.dispose(); this.skel.dispose(); this.r.vox = null; }
}
export function peltOf(b, herd, cell) {
  const k = b.o.scale.x, seen = [], extra = []; for (const [n] of herd.spec) { const o = b.p[n]; o.name = n; let first = true; for (const q of o.children) { if (!q.isMesh) continue; seen.push(q); if (!first || q.geometry !== herd.mesh[n]?.geometry) { q.updateMatrix(); extra.push({ n, g: q.geometry, M: q.matrix.clone(), c: q.material.color, rough: q.material.roughness }); } first = false; } }
  const t = performance.now(), L = layout(herd, k, cell, extra), bones = L.names.map((n) => b.p[n]), r = { group: b.g, bones: b.p, frame: L.frame, J: Object.fromEntries(L.names.map((n) => [n, V()])), skel: new THREE.Skeleton(bones, L.inv) }; r.vox = new Pelt(r, L, seen); r.vox.ms = performance.now() - t; return r;
}
// where a shot meets them: mostly the body, or the part that was aimed at. The place and the way, as that part has them
const inv = new THREE.Matrix4();
function aimed(r, { from, to, seed, limb }, dice) {
  const X = r.frame, P = [...X.by.values()], some = (re) => { const L = P.filter((p) => re.test(p.n)); return L.length ? L[Math.floor(dice(seed, 1) * L.length)] : null; }; r.group.updateWorldMatrix(true, true); let p = limb === 'head' ? X.by.get('head') : /^(thigh|calf)/.test(limb || '') ? some(LEG) : limb ? some(STING) : null; const eyes = limb === 'head' && !p && X.eyes, { S, no, off } = X;
  if (!p) p = eyes || dice(seed, 2) < 0.74 ? X.by.get('body') : some(/./) || X.by.get('body'); let at = null, far = 1e9; // one of its cubes, and rather one near the middle: so a thin leg is hit as well
  for (let i = 0; i < (eyes ? 24 : 3); i++) { const c = X.cubes[no[p.n]][Math.floor(dice(seed, 3 + i) * X.cubes[no[p.n]].length)], z = (c / (S.nx * S.ny)) | 0, y = ((c - z * S.nx * S.ny) / S.nx) | 0, q = V((c % S.nx) + S.x0 + 0.5, y + S.y0 + 0.5, z + S.z0 + 0.5).multiplyScalar(S.cell).sub(off[no[p.n]]), d = q.distanceTo(eyes || p.mid); if (d < far) { far = d; at = q; } }
  inv.copy(r.bones[p.n].matrixWorld).invert(); const A = from ? V(from.x, from.y, from.z).applyMatrix4(inv).multiplyScalar(X.k) : V(Math.sin(seed * 1.7), 0.5, Math.cos(seed * 1.7)).multiplyScalar(5); return { bone: p.n, p: at, d: at.clone().sub(A).normalize() };
}

// ---- and when it is over ---------------------------------------------------------------------
const ICE = [122, 88, 90], byte = (v) => Math.round(255 * Math.sqrt(clamp(v, 0, 1)));
export const prepareHide = (r) => { if (r.vox) opened(r.vox); };
export class Hide extends Husk {
  constructor(c, o) { super(c, { ...o, ends: true }); this.v = c.r.vox; this.X = c.r.frame; this.W = opened(this.v); this.shed = o.shed; this.how = { alive: false, seed: this.seed & 255, dry: this.kind === 'dry' }; this.due = []; this.gaps = new Map(); }
  // a place on one piece, in metres of its own, as a cell
  cell(n, p) { return this.W.cellOf(p.clone().add(this.X.off[this.X.no[n]])); }
  on(n) { const reg = 10 + this.X.no[n]; this.W.only = reg; return { ...this.how, reg, new: [], lost: [] }; }
  // it comes off there. Of what it hung from a piece is torn out, and of what came off the end that was in there: so you see into both
  end(q, at, by) {
    const { W, X } = this, L = X.by.get(by.n), girth = Math.max(X.girth(L), W.cell * 1.6), way = L.mid.clone().normalize(), p = V(at[0] - q.off.x, at[1] - q.off.y, at[2] - q.off.z), c = this.cell(q.n, p), how = this.on(q.n); this.dirty = true;
    if (q !== by) { // out to the skin, from the joint inside
      let far = 0; const s = c.clone(), air = () => { const x = Math.round(s.x), y = Math.round(s.y), z = Math.round(s.z); return x < 1 || y < 1 || z < 1 || x > W.nx - 2 || y > W.ny - 2 || z > W.nz - 2 || W.G[x + y * W.nx + z * W.nx * W.ny] === 2; }; while (!air() && far < 400) { s.addScaledVector(way, 0.5); far++; } s.addScaledVector(way, -0.5); this.gaps.set(by.n, far * 0.5 * W.cell); dent(W, s, way.clone().negate(), girth * 1.25, girth, how, 1); this.raw(how, s, girth * 2.3); this.fly(q, how); return;
    }
    const b = X.by.get(q.n), o = X.off[b.i], lo = this.W.cellOf(b.lo.clone().add(o)), hi = this.W.cellOf(b.lo.clone().add(b.size).add(o)), long = Math.abs(b.mid.dot(way)) * 2, h = clamp((this.gaps.get(q.n) || 0) + girth * 0.35, W.cell * 1.4, long * 0.4) / W.cell, gone = [], dz = W.nx * W.ny;
    for (let z = Math.max(1, Math.floor(lo.z)); z <= Math.min(W.nz - 2, Math.ceil(hi.z)); z++) for (let y = Math.max(1, Math.floor(lo.y)); y <= Math.min(W.ny - 2, Math.ceil(hi.y)); y++) for (let x = Math.max(1, Math.floor(lo.x)); x <= Math.min(W.nx - 2, Math.ceil(hi.x)); x++) { const i = x + y * W.nx + z * dz; if (W.G[i] !== 2 && (x - c.x) * way.x + (y - c.y) * way.y + (z - c.z) * way.z < h + (lump(W, i, this.seed) - 0.5) * 2.4) gone.push(i); }
    take(W, gone, how); this.raw(how, c.clone().addScaledVector(way, h), girth * 1.9); this.fly(q, how);
  }
  // what was inside until now: wet, or frozen through. And blood round it
  raw(how, c, R) { const { W } = this; for (const k of how.new) { W.airy[k] = 0.66 - 0.2 * hash(k, 3); if (this.kind === 'ice') paint(W, k, ICE, 0.62, 0.5, 0.8); } if (this.kind !== 'ice') blot(W, c, R, INK.BLOOD, how); }
  fly(q, how) { if (!this.shed || !how.lost.length) return; const p = q.part, o = this.X.off[this.X.no[q.n]], { W } = this, dz = W.nx * W.ny, m = new THREE.Matrix4().compose(V(...p.p), new THREE.Quaternion(...p.q), V(1, 1, 1)), L = [], w = V(); for (let i = 0; i < how.lost.length; i += 2) { const c = how.lost[i], z = (c / dz) | 0, y = ((c - z * dz) / W.nx) | 0; w.set((c % W.nx) + W.x0 + 0.5, y + W.y0 + 0.5, z + W.z0 + 0.5).multiplyScalar(W.cell).sub(o).add(q.off).applyMatrix4(m); L.push(w.x, w.y, w.z, how.lost[i + 1]); } this.shed(L); }
  // the measures of the mould, as husk.js has them
  mark(q, at, R) { if (this.kind === 'ice') return; const how = this.on(q.n); blot(this.W, this.cell(q.n, V(at.x, at.y, at.z).multiplyScalar(this.X.k)), R * this.X.k, INK.BLOOD, how); this.dirty = true; }
  // a hole of another kind in the body, from where it was hit. kind: one of TYPES
  crater(d, kind = 'explosion', size = 1) { const q = this.pieces.find((x) => x.n === 'body'), b = this.X.by.get('body'), way = d.clone().applyQuaternion(new THREE.Quaternion(...q.part.q).invert()).normalize(), how = this.on('body'), p = this.cell('body', b.mid).addScaledVector(way, -this.X.far / this.W.cell); harm(this.v, p, way, kind, size, { ...how, fresh: true, far: (this.X.far * 2) / this.W.cell }); this.dirty = true; this.fly(q, how); }
  dim() { const { W } = this; for (let k = 0; k < W.n; k++) if (W.surf[k] >>> 24 > 12) paint(W, k, [26, 20, 16], 0.86, 0.5); this.dirty = true; } // nobody is looking out of there any more
  // colour that spreads, cube by cube: each has its moment, and then it stays
  paint(from, speed, colour, share = 1, rag = 0.22) {
    const { W, X } = this, C = [byte(colour.r), byte(colour.g), byte(colour.b)], dz = W.nx * W.ny, by = [], w = V(), t = [], L = []; for (const q of this.pieces) { const p = q.part, o = X.off[X.no[q.n]]; by[X.no[q.n]] = new THREE.Matrix4().compose(V(...p.p), new THREE.Quaternion(...p.q), V(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(q.off.x - o.x, q.off.y - o.y, q.off.z - o.z)); }
    for (let k = 0; k < W.n; k++) { const c = W.at[k]; if (W.G[c] !== 1 || W.id[c] !== k + 1) continue; const M = by[W.si[k] & 255]; if (!M) continue; const z = (c / dz) | 0, y = ((c - z * dz) / W.nx) | 0; w.set((c % W.nx) + W.x0 + 0.5, y + W.y0 + 0.5, z + W.z0 + 0.5).multiplyScalar(W.cell).applyMatrix4(M); t[k] = (w.distanceTo(from) + lump(W, c, this.seed) * rag) / speed; L.push(k); } L.sort((a, b) => t[a] - t[b]); this.due.push({ L, t, C, share, i: 0, now: 0 });
  }
  step(dt, on = dt) {
    this.runs = null; super.step(dt, on); const { W } = this; for (const d of this.due) { d.now += on; const was = d.i; while (d.i < d.L.length && d.t[d.L[d.i]] <= d.now) { const k = d.L[d.i++], c = W.at[k]; if (W.G[c] === 1 && W.id[c] === k + 1) paint(W, k, d.C, Math.min(1, d.share * (0.72 + 0.5 * hash(c, this.seed + 1))), 0.8, 0.6); } if (d.i > was) this.dirty = true; } if (this.due.length) this.due = this.due.filter((d) => d.i < d.L.length); this.runs = this.due.length ? this.due.length : null;
    if (this.dirty) { this.dirty = false; send(this.v); }
  }
}
