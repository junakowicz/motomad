import * as THREE from 'three';
import { Tumble, corners, reachOf, rot, back } from './tumble.js';

// ---------------------------------------------------------------------------
// An animal that has had enough. They are moulded parts on pivots (beasts.js), so
// every pivot becomes a solid piece of its own (tumble.js), hanging from the next
// one until something is cut. The moulds are shared by the whole herd: whoever is
// painted gets a copy first.
//   const H = new Husk(beast, { posts, inside })
//     H.cut('head', ...)      comes off, and both sides show what is in there
//     H.mark(from, wide)      wet fur where it was hit
//     H.paint(from, speed, colour, share)  spreads over it from a place in the world
//     H.tone(k), H.push(v, w), H.step(dt, dt of what spreads), H.at, H.still
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), O = [0, 0, 0], E = [0, 0, 0];
const hash = (a, b = 0) => { let h = Math.imul(a ^ 0x2545f491, 0x9e3779b1) ^ Math.imul(b + 77, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
// how far it gives where it hangs: necks and tails a little, legs a lot
const GIVE = (n) => (n === 'head' ? [0.6, 0.7, 0.5] : /^(tail|[ab]\d|s[ab])/.test(n) ? [0.5, 0.5, 0.35] : /2$/.test(n) ? [1.1, 0.15, 0.15] : /^c/.test(n) ? [0.5, 0.6, 0.4] : [1.2, 0.35, 0.7]);
const sizes = new WeakMap(); // corners and box of a mould, once for the herd
function mould(g) { let s = sizes.get(g); if (s) return s; const P = g.attributes.position, b = new THREE.Box3().setFromBufferAttribute(P), c = b.getCenter(V()), h = b.getSize(V()).multiplyScalar(0.5), pts = corners((f) => { for (let i = 0; i < P.count; i++) f(P.getX(i) - c.x, P.getY(i) - c.y, P.getZ(i) - c.z); }); sizes.set(g, (s = { c, h, pts })); return s; }
export const prepareHusk = (c) => { for (const n in c.p) { const m = c.p[n].children.find((q) => q.isMesh); if (m) { mould(m.geometry); rims(m.geometry); } } };
// where a mould ends: open ones by their edges with nothing on the other side, closed ones by the flat fan over the end -> [{ at, r, shut, E: [corner, corner, ...] }]
const rings = new WeakMap(); function rims(g) {
  let R = rings.get(g); if (R) return R; const P = g.attributes.position, I = g.index, key = new Map(), of = new Int32Array(P.count), side = new Map(), up = [], root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) * 5e3)},${Math.round(P.getY(i) * 5e3)},${Math.round(P.getZ(i) * 5e3)}`; let n = key.get(k); if (n == null) { key.set(k, (n = i)); } of[i] = n; up[i] = i; }
  const n = I ? I.count : P.count, at = (i) => of[I ? I.getX(i) : i]; for (let t = 0; t < n; t += 3) for (let e = 0; e < 3; e++) { const a = at(t + e), b = at(t + ((e + 1) % 3)); if (a === b) continue; const k = a < b ? a * 65536 + b : b * 65536 + a, h = side.get(k); if (h) h.n++; else side.set(k, { a, b, n: 1 }); } const open = [...side.values()].filter((q) => q.n === 1); for (const { a, b } of open) up[root(a)] = root(b);
  const by = new Map(); for (const q of open) { const k = root(q.a); if (!by.has(k)) by.set(k, []); by.get(k).push(q.a, q.b); }
  const fans = new Map(), A = V(), B = V(), C = V(); if (I) for (let t = 0; t < n; t += 3) { const L = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; A.fromBufferAttribute(P, L[0]); B.fromBufferAttribute(P, L[1]).sub(A); C.fromBufferAttribute(P, L[2]).sub(A); B.cross(C).normalize(); for (let j = 0; j < 3; j++) { let f = fans.get(L[j]); if (!f) fans.set(L[j], (f = { n: B.clone(), E: [], flat: true })); if (f.n.dot(B) < 0.999) f.flat = false; f.E.push(L[(j + 1) % 3], L[(j + 2) % 3]); } }
  R = [...by.values(), ...[...fans.values()].filter((f) => f.flat).map((f) => Object.assign(f.E, { shut: true }))].filter((E) => E.length > 11).map((E) => { const c = V(), p = V(); for (const i of E) c.add(p.fromBufferAttribute(P, i)); c.divideScalar(E.length); let r = 0; for (const i of E) r += p.fromBufferAttribute(P, i).distanceTo(c); return { at: c, r: r / E.length, E, shut: !!E.shut }; }).filter((q) => q.r > 0.006); rings.set(g, R); return R;
}
// what is in there: skin, meat, and the bone in the middle, a little torn. kind: meat, ichor, dry
const CUT = { meat: [[0.035, 0.013, 0.009], [0.062, 0.01, 0.007], [0.034, 0.006, 0.005], [0.22, 0.17, 0.11]], ichor: [[0.045, 0.026, 0.012], [0.075, 0.066, 0.02], [0.03, 0.028, 0.01], [0.055, 0.05, 0.016]], dry: [[0.16, 0.13, 0.09], [0.27, 0.23, 0.16], [0.21, 0.17, 0.11], [0.3, 0.26, 0.19]], ice: [[0.24, 0.26, 0.28], [0.2, 0.13, 0.13], [0.15, 0.08, 0.08], [0.36, 0.35, 0.33]] };
const lids = new Map(); function lid(E, P, c, kind, key, mid, shut = false) {
  const k = `${key}${kind}`; if (lids.has(k)) return lids.get(k); const pos = [], col = [], a = V(), b = V(), C = CUT[kind], ax = V(), o = V(); let r = 0; for (let i = 0; i < E.length; i += 2) { a.fromBufferAttribute(P, E[i]).sub(c); b.fromBufferAttribute(P, E[i + 1]).sub(c); r += a.length(); o.crossVectors(a, b); if (ax.dot(o) < 0) o.negate(); ax.add(o); } r /= E.length / 2; ax.normalize(); if (ax.dot(o.subVectors(mid, c)) < 0 !== shut) ax.negate(); const deep = shut ? 0.04 : 0.16, up = shut ? 0.03 : 0; // into the piece, whatever way it was wound. A closed end has it on top
  const ring = (i, j) => { const h = hash(E[i], j * 7 + 3), f = [1, 0.72 + 0.12 * h, 0.4 + 0.08 * h, 0.17][j], q = V().fromBufferAttribute(P, E[i]).sub(c).multiplyScalar(f).addScaledVector(ax, r * (up + (shut ? [0, 0.04 + 0.1 * h, deep + 0.1 * h, 0.16 + 0.12 * h] : [0, 0.1 + 0.3 * h, deep + 0.34 * h, -0.12 - 0.2 * h])[j])); return { p: q.add(c), c: C[j].map((x) => x * (0.7 + 0.6 * hash(E[i], j + 11))) }; }, put = (...L) => { for (const q of L) { pos.push(q.p.x, q.p.y, q.p.z); col.push(...q.c); } };
  for (let i = 0; i < E.length; i += 2) { const A = [0, 1, 2, 3].map((j) => ring(i, j)), B = [0, 1, 2, 3].map((j) => ring(i + 1, j)); for (let j = 0; j < 3; j++) put(A[j], B[j], B[j + 1], A[j], B[j + 1], A[j + 1]); put(A[3], B[3], { p: c.clone().addScaledVector(ax, r * (shut ? 0.24 : -0.2)), c: C[3] }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); lids.set(k, g); return g;
}
const patch = (kind) => { const g = new THREE.CircleGeometry(1, 13), P = g.attributes.position, E = []; for (let i = 0; i < P.count; i++) { const k = i ? 0.78 + 0.34 * hash(i % 13, 5) : 0; P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, 0); } for (let i = 1; i <= 13; i++) E.push(i, (i % 13) + 1); return lid(E, P, V(0, 0, 0), kind, 'patch', V(0, 0, -1), true); };

export class Husk {
  constructor(c, { posts = [], inside = null, seed = 1, ends = null, kind = 'meat' } = {}) {
    this.c = c; this.seed = seed & 0xffff; this.ends = ends; this.kind = kind; this.own = new Map(); c.g.updateMatrixWorld(true); const names = Object.keys(c.p).filter((n) => c.p[n].children.some((q) => q.isMesh)), scene = c.g.parent, parts = [], joints = [], up = {}; for (const n of names) up[n] = names.find((q) => c.p[q] === c.p[n].parent) || null;
    let whole = 0; this.pieces = names.map((n) => { const o = c.p[n], m = mould(o.children.find((q) => q.isMesh).geometry), p = V(), q = new THREE.Quaternion(), s = V(); o.matrixWorld.decompose(p, q, s); const k = s.x, h = m.h.clone().multiplyScalar(k), mid = m.c.clone().multiplyScalar(k).applyQuaternion(q).add(p), kg = Math.max(0.02, 8 * h.x * h.y * h.z * 620); whole += kg; const part = { name: n, m: kg, box: [Math.max(0.02, h.x * 0.85), Math.max(0.02, h.y * 0.85), Math.max(0.02, h.z * 0.85)], pts: m.pts.map((x) => x * k), p: mid.toArray(), q: q.toArray(), bounce: 0.16, grip: 0.8 }; part.reach = reachOf(part.pts); parts.push(part); return { n, o, part, k, off: m.c.clone().multiplyScalar(-k), at: p }; });
    for (const p of parts) p.m = Math.max(p.m, whole * 0.035); for (const [i, n] of names.entries()) { const u = up[n]; if (!u) continue; const e = this.pieces[i].at, a = parts[names.indexOf(u)], b = parts[i], in_ = (p) => back(p.q, e.x - p.p[0], e.y - p.p[1], e.z - p.p[2], [0, 0, 0]), g = GIVE(n); joints.push({ name: n, a: names.indexOf(u), b: i, pa: in_(a), pb: in_(b), lo: g.map((x) => -x), hi: g, tone: 30 }); }
    for (const q of this.pieces) scene.attach(q.o); this.body = new Tumble({ parts, joints, posts, inside }); for (const j of joints) { j.lo = j.lo.map((v, i) => Math.min(v + (j.pose[i] || 0) * 0.5, j.pose[i])); j.hi = j.hi.map((v, i) => Math.max(v + (j.pose[i] || 0) * 0.5, j.pose[i])); } this.pose();
  }
  get at() { return this.body.parts[0].p; }
  get still() { return this.body.still; }
  has(n) { return this.body.joints.some((j) => j.name === n); }
  part(n) { return this.pieces.find((q) => q.n === n)?.part; }
  tone(k) { for (const j of this.body.joints) j.tone = k; this.body.wake(); }
  push(v, w) { for (const p of this.body.parts) this.body.push(p, v, w); }
  cut(...names) { for (const n of names) { const j = this.body.joints.find((q) => q.name === n); if (!j) continue; this.body.cut(j); if (this.ends) for (const [i, at] of [[j.a, j.pa], [j.b, j.pb]]) this.end(this.pieces[i], at, this.pieces[j.b]); } }
  mine(m) { let g = this.own.get(m); if (!g) { const was = m.geometry; g = was.clone(); g.userData = { was }; this.own.set(m, g); m.geometry = g; } return g; } // the moulds belong to the herd: a copy before anything is drawn on them
  // what you see where it came off: the end of the piece closed with what is in there, or a torn place on the side of whatever it hung from
  end(q, at, by) {
    const m = q.o.children.find((x) => x.isMesh && x.material !== this.ends), g = m.geometry, base = g.userData.was || g, s = 1 / q.k, p = V((at[0] - q.off.x) * s, (at[1] - q.off.y) * s, (at[2] - q.off.z) * s), B = [...by.part.box].sort((x, y) => x - y), hung = by.o.children.find((x) => x.isMesh && x.material !== this.ends).geometry, neck = rims(hung.userData.was || hung).sort((a, b) => a.at.length() - b.at.length())[0], size = Math.max(0.014, neck && neck.at.length() < 0.12 ? neck.r * 1.2 : B[1] * 1.08 * s), M0 = mould(base); let L = rims(base).map((r) => [r.at.distanceTo(p), r]).sort((a, b) => a[0] - b[0])[0], e = null; const wide = L && L[1].shut && q !== by && L[1].r > size * 1.7, on = wide && L[0] < L[1].r * 1.7 ? L[1] : null; if (wide) L = null;
    if (L && L[0] < Math.max(0.05, L[1].r * 1.7)) { e = new THREE.Mesh(lid(L[1].E, base.attributes.position, L[1].at, this.kind, `${base.uuid}${L[1].E[0]}`, M0.c, L[1].shut), this.ends); this.mark(q, L[1].at, L[1].r * 1.8); }
    else { const d = on ? V(0, 0, Math.sign(on.at.z - M0.c.z)) : V(p.x - M0.c.x, (p.y - M0.c.y) * 0.5, 0), r = size; if (d.lengthSq() < 1e-6) d.set(0, 1, 0); d.normalize(); const ray = new THREE.Raycaster(p.clone().addScaledVector(d, 0.6), d.clone().negate(), 0, 0.75), was = m.matrixWorld; m.matrixWorld = new THREE.Matrix4(); const hit = ray.intersectObject(m, false)[0]; m.matrixWorld = was; e = new THREE.Mesh(patch(this.kind), this.ends); const n = hit ? hit.face.normal.clone() : d; if (n.dot(d) < 0) n.negate(); e.position.copy(hit ? hit.point : p).addScaledVector(n, r * 0.02); e.quaternion.setFromUnitVectors(V(0, 0, 1), n); e.scale.set(r * 0.8, r, r * 0.8); this.mark(q, e.position, r * 2); }
    e.castShadow = false; e.receiveShadow = true; q.o.add(e);
  }
  // wet and dark around a place on one piece, in the size of the mould
  mark(q, at, R) { if (this.kind === 'dry' || this.kind === 'ice') return; const g = this.mine(q.o.children.find((x) => x.isMesh && x.material !== this.ends)), P = g.attributes.position, C = g.attributes.color, c = this.kind === 'ichor' ? [0.03, 0.028, 0.01] : [0.036, 0.007, 0.005]; for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i) - at.x, P.getY(i) - at.y, P.getZ(i) - at.z) / R + (hash(((P.getX(i) * 90) | 0) * 7 + ((P.getY(i) * 90) | 0) * 131 + ((P.getZ(i) * 90) | 0) * 17, this.seed) - 0.5) * 0.5, k = Math.min(0.92, Math.max(0, (1 - d) * 1.7)); if (k > 0) C.setXYZ(i, C.getX(i) + (c[0] - C.getX(i)) * k, C.getY(i) + (c[1] - C.getY(i)) * k, C.getZ(i) + (c[2] - C.getZ(i)) * k); } C.needsUpdate = true; }
  // the same from a place in the world, on whichever piece is nearest
  hit(from, R) { let best = null, d = 1e9; for (const q of this.pieces) { const p = q.part, l = Math.hypot(from.x - p.p[0], from.y - p.p[1], from.z - p.p[2]) - Math.max(...p.box) * 0.8; if (l < d) { d = l; best = q; } } if (!best) return; const p = best.part, a = back(p.q, from.x - p.p[0], from.y - p.p[1], from.z - p.p[2], [0, 0, 0]).map((x, i) => Math.max(-p.box[i], Math.min(p.box[i], x))), s = 1 / best.k; this.mark(best, V((a[0] - best.off.x) * s, (a[1] - best.off.y) * s, (a[2] - best.off.z) * s), R * s); }
  // nobody is looking out of there any more
  dim(k = 0.05) { for (const q of this.pieces) for (const m of q.o.children) { const F = m.isMesh && m.geometry.attributes.aSurf; if (!F) continue; let any = false; for (let i = 0; i < F.count && !any; i++) any = F.getW(i) > 0; if (!any) continue; const g = this.mine(m), f = g.attributes.aSurf, C = g.attributes.color; for (let i = 0; i < f.count; i++) if (f.getW(i) > 0) { f.setW(i, f.getW(i) * k); C.setXYZ(i, C.getX(i) * 0.35, C.getY(i) * 0.35, C.getZ(i) * 0.35); } f.needsUpdate = C.needsUpdate = true; } }
  // colour that spreads. from: a place in the world, share: how much of it. Each spot has its time, and then it stays
  paint(from, speed, colour, share = 1, rag = 0.22) {
    const c = new THREE.Color(colour), L = []; for (const q of this.pieces) for (const m of q.o.children) if (m.isMesh && m.material !== this.ends && m.geometry.attributes.color) { m.updateWorldMatrix(true, false); const g = this.mine(m); const P = g.attributes.position, C = g.attributes.color, t = new Float32Array(P.count), a = new Float32Array(P.count), p = V(); for (let i = 0; i < P.count; i++) { const k = ((P.getX(i) * 45) | 0) * 7 + ((P.getY(i) * 45) | 0) * 131 + ((P.getZ(i) * 45) | 0) * 1009; p.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); t[i] = (p.distanceTo(from) + hash(k, this.seed) * rag) / speed; a[i] = Math.min(1, share * (0.75 + 0.5 * hash(k, this.seed + 1))); } L.push({ C, t, a, was: 0 }); }
    this.runs = (this.runs || []).concat({ L, t: 0, c });
  }
  step(dt, on = dt) {
    if (!this.body.still) { this.body.step(dt); this.pose(); }
    if (this.runs) { for (const r of this.runs) { const a = r.t, b = (r.t += on); r.more = false; for (const { C, t, a: k } of r.L) { let any = false; for (let i = 0; i < t.length; i++) { if (t[i] >= b) r.more = true; else if (t[i] >= a) { any = true; const w = k[i]; C.setXYZ(i, C.getX(i) + (r.c.r - C.getX(i)) * w, C.getY(i) + (r.c.g - C.getY(i)) * w, C.getZ(i) + (r.c.b - C.getZ(i)) * w); } } if (any) C.needsUpdate = true; } } this.runs = this.runs.filter((r) => r.more); if (!this.runs.length) this.runs = null; }
  }
  pose() { for (const { o, part: p, off } of this.pieces) { rot(p.q, off.x, off.y, off.z, E); o.position.set(p.p[0] + E[0], p.p[1] + E[1] - (this.sunk || 0), p.p[2] + E[2]); o.quaternion.set(p.q[0], p.q[1], p.q[2], p.q[3]); } }
  dispose() { for (const g of this.own.values()) g.dispose(); for (const q of this.pieces) q.o.removeFromParent(); }
}
