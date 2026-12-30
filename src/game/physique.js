import * as THREE from 'three';
import { trained } from './heroes.js';
import { fitted } from './fit.js';

// ---------------------------------------------------------------------------
// Physique: everybody else. The model holds eight real bodies on one mesh, a man
// and a woman, each average, strong, heavy and thin (tools/blender). A build is a
// blend of those, then made taller or shorter. Whatever is worn moves with the skin
// under it, so belts, boots and armour always fit. Hands and feet keep their size,
// because bars and pegs do.
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// tall: all lengths. [w, d] = across, front to back. belly / bust in metres.
const B = (o) => ({ tall: 1, torso: 1, arm: 1, leg: 1, shoulder: 1, hip: 1, chest: [1, 1], waist: [1, 1], seat: [1, 1], arms: 1, legs: 1, neck: 1, head: 1, belly: 0, bust: 0, ...o });
const woman = (o) => B({ shoulder: 0.82, hip: 1.2, chest: [0.86, 0.9], waist: [0.61, 0.74], seat: [1.36, 1.28], arms: 0.76, legs: 1.06, neck: 0.76, head: 0.95, bust: 0.055, ...o });

// one per regular in rivals.js, in the same order: a body and how they dress it
//   suit (suits.js) and lid (lids.js), hump race fairing on the back, scarf / braid colours
export const LOOKS = [
  { build: B({ tall: 1.03, shoulder: 1.14, chest: [1.14, 1.08], arms: 1.18, waist: [0.94, 0.96] }), rider: 0x1e1e22, suit: 'jacket', lid: 'road', skin: 0x8a5f45, wear: [['crest', 0xb4481c], ['chain']] }, // BLAZE: athlete
  { build: B({ tall: 1.09, shoulder: 1.32, hip: 1.14, chest: [1.5, 1.42], waist: [1.56, 1.55], seat: [1.34, 1.3], arms: 1.7, legs: 1.42, neck: 1.45, belly: 0.06 }), rider: 0x4a2f1c, suit: 'power', lid: 'power', wear: [['spanner'], ['tools']] }, // TORQUE: a wall
  { build: woman({ tall: 1.02, arms: 0.84 }), rider: 0x7d6a48, lid: 'open', scarf: 0x7a4a2a, wear: [['dreads', 0x6b3a1e], ['tools']] }, // SLIDER: athletic woman
  { build: woman({ tall: 0.89, legs: 1 }), rider: 0x5b2f36, suit: 'combat', lid: 'combat', wear: [['tail', 0xc2baa8]] }, // APEX: small woman
  { build: B({ tall: 0.97, shoulder: 0.92, chest: [0.8, 0.8], waist: [0.76, 0.78], seat: [0.82, 0.86], arms: 0.7, legs: 0.74, neck: 0.82 }), rider: 0x5a1f1c, suit: 'hazard', lid: 'mask', wear: [['bottles', 0x2f5a78]] }, // NITRO: wiry
  { build: B({ tall: 1.16, shoulder: 0.96, chest: [0.76, 0.74], waist: [0.68, 0.72], seat: [0.78, 0.82], arms: 0.62, legs: 0.66, neck: 0.78 }), rider: 0x23211e, suit: 'hide', lid: 'bucket', wear: [['ruff', 0x17171a], ['cape', 0x3a2f28]] }, // VULTURE: long and thin
  { build: B({ tall: 0.98, shoulder: 1.34, chest: [1.42, 1.28], waist: [1.04, 1.06], arms: 1.7, legs: 1.16, neck: 1.5 }), rider: 0x3e4430, suit: 'rags', lid: 'horn', skin: 0x5a3a28, wear: [['spine'], ['spikes']] }, // RAPTOR: all shoulders
  { build: woman({ tall: 1.11, waist: [0.58, 0.7], seat: [1.24, 1.2], arms: 0.72, legs: 0.94 }), rider: 0x35534c, lid: 'road', suit: 'hide', braid: 0xa88a55, wear: [['hood', 0x3e4a34], ['chain']] }, // COBRA: tall, lean woman
  { build: B({ tall: 0.94, shoulder: 1.02, chest: [1.12, 1.16], waist: [1.36, 1.46], seat: [1.16, 1.12], arms: 1.02, legs: 1.02, belly: 0.09 }), rider: 0x77684a, suit: 'robe', lid: 'wrap', wear: [['rope']] }, // DUSTER: old belly
  { build: B({ tall: 0.85, shoulder: 0.9, chest: [0.88, 0.9], waist: [0.86, 0.88], arms: 0.86, legs: 0.88, neck: 0.9 }), rider: 0x4c5054, lid: 'road', hump: true, wear: [['topknot', 0x15110e], ['rope']] }, // HAIRPIN: jockey
  { build: woman({ tall: 0.98, shoulder: 0.98, hip: 1.32, chest: [1.12, 1.14], waist: [0.98, 1.06], seat: [1.54, 1.42], arms: 1.08, legs: 1.36, neck: 0.95, belly: 0.015, bust: 0.075 }), rider: 0x5a3a4a, suit: 'scrap', lid: 'miner', wear: [['plank']] }, // CHICANE: big woman
  { build: B({ tall: 0.92, shoulder: 1.18, hip: 1.22, chest: [1.5, 1.54], waist: [1.9, 1.9], seat: [1.62, 1.5], arms: 1.52, legs: 1.52, neck: 1.35, belly: 0.14 }), rider: 0x55402a, suit: 'jacket', lid: 'cap', skin: 0xa87a5c, wear: [['scarf', 0x7a2f22], ['pots']] }, // WOBBLE: round
];

// big bodies speak lower, small ones higher; no build is the standard man
export function voiceOf(b) { return { sex: b?.bust ? 'f' : 'm', pitch: b ? Math.min(1.1, Math.max(0.86, 1 + (1 - (b.tall ?? 1)) * 0.55 + (1 - (b.chest?.[0] ?? 1)) * 0.16)) : 1 }; }
for (const l of LOOKS) { l.hump ??= false; l.dark = 0.38; l.bare = !!l.build.bust; l.voice = voiceOf(l.build); } // paler panels than the player's: the outline has to read at speed

// a rider described the same way outside this file (faction.js): who is 'm' or 'w'
export function person({ who, build, ...o }) { const b = who === 'w' ? woman(build) : B(build); return { ...o, build: b, hump: !!o.hump, dark: 0.38, bare: !!b.bust, voice: voiceOf(b) }; }

// ---- the player's own body, picked in the garage; the default is the modelled one
export const BODY = {
  sex: [['m', 'MAN'], ['f', 'WOMAN']],
  frame: [['skinny', 'SLIM'], ['lean', 'LEAN'], ['mid', 'ATHLETIC'], ['strong', 'STRONG'], ['heavy', 'HEAVY']],
  height: [['short', 'SHORT'], ['mid', 'AVERAGE'], ['tall', 'TALL']],
  skin: [[0xc79a7c], [0xb98a6c], [0xa97a5e], [0x96694c], [0x7f573b], [0x6a452e], [0x523322], [0x3b2418]],
  hair: [[null, 'TUCKED IN'], [0x15110e], [0x4a2a16], [0x54301c], [0xa88a55], [0x8a8780]],
  scarf: [[null, 'NONE'], [0x8c7f62], [0x3a2c22], [0x6e2a1e], [0x3e4430], [0x2f3b46]],
};
// what a row of BODY stands on while nothing has been picked
export const plainly = (id, st = {}) => (id === 'sex' ? 'm' : id === 'skin' ? (st.sex === 'f' ? 0xa97a5e : 0x96694c) : BODY[id][0][0] === null ? null : 'mid');
const FRAME = {
  skinny: { shoulder: 0.94, chest: [0.84, 0.82], waist: [0.76, 0.8], seat: [0.86, 0.88], arms: 0.74, legs: 0.78, neck: 0.85 },
  lean: { shoulder: 0.98, chest: [0.93, 0.92], waist: [0.88, 0.9], seat: [0.94, 0.95], arms: 0.88, legs: 0.9, neck: 0.93 },
  mid: {},
  strong: { shoulder: 1.17, chest: [1.22, 1.16], waist: [1.04, 1.05], seat: [1.06, 1.05], arms: 1.38, legs: 1.16, neck: 1.25 },
  heavy: { shoulder: 1.12, hip: 1.14, chest: [1.3, 1.32], waist: [1.5, 1.55], seat: [1.36, 1.28], arms: 1.32, legs: 1.3, neck: 1.25, belly: 0.09 },
};
const own = new Map();
export function bodyLook({ sex = 'm', frame = 'mid', height = 'mid', hair = null, scarf = null, wear = null, suit = null, lid = null, skin = null } = {}) {
  const key = `${sex}|${frame}|${height}`, plain = key === 'm|mid|mid', tone = BODY.skin.some(([c]) => c === skin) ? skin : null; const on = Object.values(wear || {}).filter(Boolean); if (plain && hair == null && scarf == null && !on.length && !suit && !lid && tone == null) return null;
  if (!plain && !own.has(key)) {
    const f = B(FRAME[frame] || {}), tall = { short: 0.9, tall: 1.1 }[height] || 1, w = woman({}), by = (a, b) => (Array.isArray(a) ? a.map((v, i) => v * b[i]) : a * b);
    const b = { ...f, tall }; if (sex === 'f') { for (const k of ['shoulder', 'hip', 'chest', 'waist', 'seat', 'arms', 'legs', 'neck', 'head']) b[k] = by(f[k], w[k]); b.tall *= 0.96; b.belly *= 0.6; b.bust = { skinny: 0.04, heavy: 0.075 }[frame] || 0.055; }
    own.set(key, b);
  }
  return { build: plain ? null : own.get(key), braid: hair, scarf, ...(suit && { suit }), ...(tone != null && { skin: tone }), ...(lid && { lid }), ...(on.length && { wear: on }) };
}

const NEXT = { pelvis: 'spine_01', spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'head', upperarm: 'lowerarm', lowerarm: 'hand', thigh: 'calf', calf: 'foot' };
const people = new Map(), heroes = new Map(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// The numbers of a build in terms of the people who were really modelled (tools/blender): how much of the
// strong, the heavy and the thin one there is in it. A woman's are read against the average woman's
const WOMAN = woman({});
export function flesh(b) {
  const w = !!b.bust, o = w ? WOMAN : B({}), arms = b.arms / o.arms, legs = b.legs / o.legs, waist = (b.waist[0] / o.waist[0] + b.waist[1] / o.waist[1]) / 2, chest = (b.chest[0] / o.chest[0] + b.chest[1] / o.chest[1]) / 2;
  const fat = clamp((waist - 1.06) / 0.46 + b.belly * 2.2, 0, 1.55), small = (arms + chest + legs) / 3; return { w, fat, mus: clamp((arms - 1) / 0.5 + (chest - 1) * 0.6, 0, 1.25) * (1 - 0.35 * Math.min(1, fat)), thin: fat ? 0 : clamp((1 - small) / 0.26, 0, 1.15) };
}

// Which corners of the body lie under a point near it, and how much each of them has to say. Only
// corners that go with the same bones count: in a crouch the belly lies on the thighs
const CELL = 0.036, key = (x, y, z) => (x + 64) | ((y + 64) << 7) | ((z + 64) << 14), at = (v) => Math.floor(v / CELL);
const maskOf = (SI, SW, i) => { let m = 0; for (let c = 0; c < 4; c++) if (SW[i * 4 + c] > 30) m |= 1 << SI[i * 4 + c]; return m; };
export class Under {
  constructor(g) {
    const P = (this.P = g.attributes.position.array), SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, n = P.length / 3; this.M = new Int32Array(n); this.grid = new Map();
    for (let i = 0; i < n; i++) { this.M[i] = maskOf(SI, SW, i); const k = key(at(P[i * 3]), at(P[i * 3 + 1]), at(P[i * 3 + 2])), l = this.grid.get(k); if (l) l.push(i); else this.grid.set(k, [i]); }
    this.i = new Int32Array(5); this.d = new Float64Array(5);
  }

  // adds to out[0..2] what `move` (three numbers a corner) says at this point
  read(x, y, z, mask, move, out) {
    const { P, M, i: I, d: D } = this, cx = at(x), cy = at(y), cz = at(z); let n = 0; D.fill(1e9);
    for (let r = 0; r < 7; r++) {
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) {
        if (Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) !== r) continue; const l = this.grid.get(key(cx + a, cy + b, cz + c)); if (!l) continue;
        for (const v of l) { if (!(M[v] & mask)) continue; const dx = P[v * 3] - x, dy = P[v * 3 + 1] - y, dz = P[v * 3 + 2] - z, q = dx * dx + dy * dy + dz * dz; if (q >= D[4]) continue; let k = 4; while (k && D[k - 1] > q) { D[k] = D[k - 1]; I[k] = I[k - 1]; k--; } D[k] = q; I[k] = v; n++; }
      }
      if (n >= 5 && D[4] < (r * CELL) ** 2) break;
    }
    if (!n) return false; let s = 0; const near = D[0] * 0.35 + 2e-5; for (let k = 0; k < 5 && D[k] < 1e8; k++) s += D[k] = 1 / (D[k] + near); for (let k = 0; k < 5 && k < n; k++) { const w = D[k] / s, v = I[k] * 3; out[0] += move[v] * w; out[1] += move[v + 1] * w; out[2] += move[v + 2] * w; }
    this.n = Math.min(n, 5); this.s = s; return true;
  }

  // after read(): how high over the body this is, and what a number a corner comes to here
  height(q, N) { const { P, i: I, d: D } = this; let h = 0; for (let k = 0; k < this.n; k++) { const v = I[k] * 3; h += (D[k] / this.s) * ((q.x - P[v]) * N[v] + (q.y - P[v + 1]) * N[v + 1] + (q.z - P[v + 2]) * N[v + 2]); } return h; }
  of(f) { let a = 0; for (let k = 0; k < this.n; k++) a += (this.d[k] / this.s) * f[this.i[k]]; return a; }

  // After read(): as high over the body as it was. q: where it was, p: where it is now, both among
  // the corners just found; N, P1, N1: how the body was shaded, where its corners went, how they are shaded
  // least: how far it may be let down to get there, 0 not at all
  float(q, p, N, P1, N1, least = 0) {
    const { P, i: I, d: D } = this; let h = 0, x = 0, y = 0, z = 0;
    for (let k = 0; k < this.n; k++) { const v = I[k] * 3, w = D[k] / this.s; h += w * ((q.x - P[v]) * N[v] + (q.y - P[v + 1]) * N[v + 1] + (q.z - P[v + 2]) * N[v + 2] - (p.x - P1[v]) * N1[v] - (p.y - P1[v + 1]) * N1[v + 1] - (p.z - P1[v + 2]) * N1[v + 2]); x += w * N1[v]; y += w * N1[v + 1]; z += w * N1[v + 2]; }
    const l = Math.hypot(x, y, z); if (l < 0.5) return; h = clamp(h, least, 0.02) / l; p.x += x * h; p.y += y * h; p.z += z * h; // where the normals disagree there is no outside
  }
}
// plain unit normals of a body mesh, whatever its attribute is kept in
const facing = (g) => { const N = g.attributes.normal, o = new Float32Array(N.count * 3); for (let i = 0; i < N.count; i++) { const x = N.getX(i), y = N.getY(i), z = N.getZ(i), l = Math.hypot(x, y, z) || 1; o[i * 3] = x / l; o[i * 3 + 1] = y / l; o[i * 3 + 2] = z / l; } return o; };
// A breastplate is beaten to one curve, whoever is under it: how much further out than the body itself
// something stiff goes, a number for each corner of the chest
function breastplate(D, move, N) {
  const g = D.lods[0], P = g.attributes.position.array, SI = g.attributes.skinIndex.array, n = P.length / 3, out = new Float32Array(n), chest = new Set([D.bi.spine_02, D.bi.spine_03]), F = V().subVectors(D.J.neck_01, D.J.spine_03).cross(V(-1, 0, 0)).normalize(); if (F.z < 0) F.negate();
  const on = [], m = [], near = (a, r, fn) => { for (let k = 0; k < on.length; k++) { const i = on[k] * 3, j = on[a] * 3, d = (P[i] - P[j]) ** 2 + (P[i + 1] - P[j + 1]) ** 2 + (P[i + 2] - P[j + 2]) ** 2; if (d < r * r) fn(k, 1 - d / (r * r)); } };
  for (let i = 0; i < n; i++) if (chest.has(SI[i * 4]) && N[i * 3] * F.x + N[i * 3 + 1] * F.y + N[i * 3 + 2] * F.z > 0.25) { on.push(i); m.push(move[i * 3] * F.x + move[i * 3 + 1] * F.y + move[i * 3 + 2] * F.z); }
  const top = on.map((_, a) => { let t = m[a]; near(a, 0.085, (k, w) => { t = Math.max(t, m[a] + (m[k] - m[a]) * Math.min(1, w * 1.6)); }); return t; });
  on.forEach((v, a) => { let s = 0, t = 0; near(a, 0.06, (k, w) => { s += w * w; t += w * w * top[k]; }); out[v] = Math.max(0, t / s - m[a]); }); return { out, F };
}
// shading follows whatever moved the corners
export function reshade(g, before) {
  const N = g.attributes.normal, n0 = before.attributes.normal, P = g.attributes.position, after = new THREE.BufferGeometry(), a = V(), b = V(); after.setAttribute('position', P); after.setIndex(g.index); after.computeVertexNormals(); const n1 = after.attributes.normal, nn = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(N, i).add(b.fromBufferAttribute(n1, i)).sub(b.fromBufferAttribute(n0, i)).normalize(); nn[i * 3] = a.x; nn[i * 3 + 1] = a.y; nn[i * 3 + 2] = a.z; }
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); after.dispose(); return g;
}
export const shades = (g) => { const c = new THREE.BufferGeometry(); c.setAttribute('position', g.attributes.position.clone()); c.setIndex(g.index); c.computeVertexNormals(); return c; };

// What stands off the chest is stiff: it goes along as one piece, and its corners do not ride up with the arms.
// c: something worn; on: 2 for each corner of it that is stiff; go: how far each is to be moved, evened out here over every piece
function stiffen(c, on, go) {
  const A = c.attributes.position.array, I = c.index.array, n = A.length / 3, id = new Map(), w = new Uint32Array(n), E = [], s = new Float32Array(A.length), l = new Uint16Array(n); let any = 0;
  for (let i = 0; i < n; i++) { w[i] = i; if (on[i] < 2) continue; any = 1; const k = (Math.round(A[i * 3] * 8192) * 73856093) ^ (Math.round(A[i * 3 + 1] * 8192) * 19349663) ^ (Math.round(A[i * 3 + 2] * 8192) * 83492791), f = id.get(k); if (f === undefined) id.set(k, i); else w[i] = f; } if (!any) return;
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = w[I[t + k]], b = w[I[t + ((k + 1) % 3)]]; if (a !== b && on[a] > 1 && on[b] > 1) E.push(a, b); }
  for (let r = 0; r < 24; r++) { s.fill(0); l.fill(0); for (let e = 0; e < E.length; e += 2) { const a = E[e], b = E[e + 1]; l[a]++; l[b]++; for (let k = 0; k < 3; k++) { s[a * 3 + k] += go[b * 3 + k]; s[b * 3 + k] += go[a * 3 + k]; } } for (let i = 0; i < n; i++) if (l[i]) for (let k = 0; k < 3; k++) go[i * 3 + k] = go[i * 3 + k] * 0.4 + (s[i * 3 + k] / l[i]) * 0.6; }
  for (let i = 0; i < n; i++) if (w[i] !== i) for (let k = 0; k < 3; k++) go[i * 3 + k] = go[w[i] * 3 + k];
}
// Which corners of what is worn are a collar: they go along with the neck as one piece, whatever the shoulders do under it
const collar = (SI, SW, n, neck) => { const o = new Uint8Array(n); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) if (SI[i * 4 + k] === neck && SW[i * 4 + k] > 60) o[i] = 1; return o; };
const RIGID = /^(head|foot_[lr])$/; // no skin of its own there: goes where its joint goes
export const PLAIN = B({}); // the average man, as a build
const whose = new WeakMap(); // bodies made so far, by whose skin they are made of
export function figure(D, b) { // D: the people's model, or the riders' (rider.js, heroes.js): the same skin, laid on other bodies
  if (!whose.has(D)) whose.set(D, new Map()); const cache = whose.get(D), hero = !!D.town; if (cache.has(b)) return cache.get(b);
  const F = hero ? trained(flesh(b)) : flesh(b), sx = F.w ? 'f' : 'm', own = sx === 'f', parts = [F.w && ['f', 1], F.mus && [`${sx}_mus`, F.mus], F.fat && [`${sx}_fat`, F.fat], F.thin && [`${sx}_thin`, F.thin]].filter(Boolean).map(([n, k]) => [n, k, own && n !== 'f' ? 'f' : null]);
  // people of the strong, heavy and thin kind are kept as what they add to the average man: take their own average off again
  const move = D.lods.map((g, l) => { const o = new Float32Array(g.attributes.position.count * 3); for (const [n, k, less] of parts) { const a = D.more[n][l], c = less && D.more[less][l]; for (let i = 0; i < o.length; i++) o[i] += k * (c ? a[i] - c[i] : a[i]); } return o; });
  const O = {}; for (const j in D.J) { O[j] = D.J[j].clone(); for (const [n, k, less] of parts) O[j].addScaledVector(V().subVectors(D.people[n][j], less ? D.people[less][j] : D.J[j]), k); }
  if (hero && (F.mus || F.fat)) closed(D, move, O, own ? 'f' : null, 1.06 + 0.05 * F.mus + 0.07 * F.fat);
  // then how tall they are, and shoulders and hips a little wider or narrower than their kind's. A woman who rides
  // gets stronger without getting broader: her shoulders stay the average one's
  const base = F.w ? WOMAN : B({}), wide = clamp(1 + (b.shoulder / base.shoulder - 1) * 0.34, 0.95, F.w && hero ? 1 : 1.1), hips = clamp(1 + (b.hip / base.hip - 1) * 0.34, 0.96, 1.08);
  const J = {}, map = {}, T = b.tall * b.torso, LA = b.tall * b.arm, LL = b.tall * b.leg, X = V(1, 0, 0), g = 1 + (b.tall - 1) * 0.72, G = 1 + (b.tall - 1) * 0.45;
  const seg = (to, from, k, kx = k) => { const d = O[to].clone().sub(O[from]); J[to] = d.set(d.x * kx, d.y * k, d.z * k).add(J[from]); };
  J.pelvis = O.pelvis.clone(); seg('spine_01', 'pelvis', T); seg('spine_02', 'spine_01', T); seg('spine_03', 'spine_02', T); seg('neck_01', 'spine_03', T); seg('head', 'neck_01', (T + 1) / 2); seg('headTop', 'head', b.head);
  for (const s of ['_l', '_r']) {
    seg('clavicle' + s, 'spine_03', T, wide * g); seg('upperarm' + s, 'clavicle' + s, T, wide * g); seg('lowerarm' + s, 'upperarm' + s, LA); seg('hand' + s, 'lowerarm' + s, LA); seg('knuckle' + s, 'hand' + s, 1);
    seg('thigh' + s, 'pelvis', g, hips * g); seg('calf' + s, 'thigh' + s, LL); seg('foot' + s, 'calf' + s, LL); seg('ball' + s, 'foot' + s, 1);
  }
  const girth = { pelvis: [T, hips * g, g], spine_01: [T, g, g], spine_02: [T, g, g], spine_03: [T, wide * g, g], clavicle: [g, wide * g, g], neck_01: [T, G, G], upperarm: [LA, g, g], lowerarm: [LA, G, G], thigh: [LL, g, g], calf: [LL, G, G], head: [b.head, b.head, b.head] };
  D.bones.forEach((n) => {
    const m = n.match(/^(.*?)(_[lr])?$/), q = girth[m[1]] || [1, 1, 1], to = NEXT[m[1]] && O[NEXT[m[1]] + (m[2] || '')], u = to ? to.clone().sub(O[n]).normalize() : V(0, 1, 0);
    const x = X.clone().addScaledVector(u, -u.x).normalize(), z = V().crossVectors(x, u), S = new THREE.Matrix4().makeBasis(x, u, z), A = S.clone().multiply(new THREE.Matrix4().makeScale(q[1], q[0], q[2])).multiply(S.clone().transpose());
    map[n] = { A, o: O[n], j: J[n] };
  });
  const list = D.bones.map((n) => map[n]), skin = (D.under ||= new Under(D.lods[0])), shift = D.bones.map((n) => (RIGID.test(n) ? V().subVectors(O[n], D.J[n]) : null)), p = V(), d = V(), r = V(), o = [0, 0, 0];
  let mine = null, stiff = 0; const chest = (1 << D.bi.spine_02) | (1 << D.bi.spine_03); const q0 = V(), N0 = (D.faces0 ||= facing(D.lods[0])), plate = F.w ? breastplate(D, move[0], N0) : null; // stiff: how much of a plate the last one read was, by how far off the body it stands
  const add = (q, mask, rigid) => {
    o[0] = o[1] = o[2] = stiff = 0; if (rigid) return q.add(rigid);
    if (skin.read(q.x, q.y, q.z, mask, move[0], o) || skin.read(q.x, q.y, q.z, -1, move[0], o)) { const e = plate ? skin.of(plate.out) : 0; if (e > 1e-4) { stiff = clamp((skin.height(q, N0) - 0.007) / 0.009, 0, 1); q.addScaledVector(plate.F, e * stiff); } q.x += o[0]; q.y += o[1]; q.z += o[2]; }
    return q;
  };
  // move something skinned (bind pose) onto this body. lod: it is that body mesh itself, corner for corner.
  // done: runs of corners [from, to] that were cut on this body to begin with
  const wear = (c, lod = -1, done = []) => {
    const P = c.attributes.position, SI = c.attributes.skinIndex.array, SW = c.attributes.skinWeight.array, A = P.array, before = shades(c), M = lod >= 0 ? move[lod] : null;
    let go = null, on = null; const throat = hero && !M ? collar(SI, SW, P.count, D.bi.neck_01) : null; if (!M && (F.w || hero)) { // a breastplate made for a man, a collar made for a thin neck
      go = new Float32Array(A.length); on = new Uint8Array(P.count); let r = 0; for (let i = 0; i < P.count; i++) { if (done[r] && i >= done[r][0]) { i = done[r++][1] - 1; continue; } const m = maskOf(SI, SW, i); if ((!(m & chest) && !throat?.[i]) || (SW[i * 4] > 200 && shift[SI[i * 4]])) continue; p.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]); add(p, m, null); if (stiff > 0.12 || throat?.[i]) { on[i] = 2; go[i * 3] = p.x - A[i * 3]; go[i * 3 + 1] = p.y - A[i * 3 + 1]; go[i * 3 + 2] = p.z - A[i * 3 + 2]; } } stiffen(c, on, go);
    }
    const over = hero && !M ? (c.userData.over = new Float32Array(P.count)) : null; // how high over the skin each corner of the kit was made to lie
    let run = 0; for (let i = 0; i < P.count; i++) {
      if (done[run] && i >= done[run][0]) { i = done[run++][1] - 1; continue; }
      p.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]); if (M) { p.x += M[i * 3]; p.y += M[i * 3 + 1]; p.z += M[i * 3 + 2]; } else { add(p, maskOf(SI, SW, i), SW[i * 4] > 200 ? shift[SI[i * 4]] : null); if (on?.[i]) p.set(A[i * 3] + go[i * 3], A[i * 3 + 1] + go[i * 3 + 1], A[i * 3 + 2] + go[i * 3 + 2]); }
      d.set(0, 0, 0); let sum = 0; for (let k = 0; k < 4; k++) { const w = SW[i * 4 + k]; if (!w) continue; const m = list[SI[i * 4 + k]]; d.addScaledVector(r.subVectors(p, m.o).applyMatrix4(m.A).add(m.j), w); sum += w; } d.divideScalar(sum);
      if (!M && mine && !(SW[i * 4] > 200 && shift[SI[i * 4]])) over && (over[i] = Math.min(0.03, skin.height(q0.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]), N0))), throat?.[i] || skin.float(q0.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]), d, N0, mine.P, mine.N, stiff > 0 ? 0 : -0.008);
      A[i * 3] = d.x; A[i * 3 + 1] = d.y; A[i * 3 + 2] = d.z;
    }
    P.needsUpdate = true; if (hero && M) shade(c, D.lods[lod], F.w ? D : null); else reshade(c, before); before.dispose(); return c;
  };
  for (const n in map) map[n].put = (q) => add(q, 1 << D.bi[n], shift[D.bi[n]]).sub(map[n].o).applyMatrix4(map[n].A).add(map[n].j); // one point that goes with that bone
  // how much more they sit on than the average man, how far their belly keeps them off the tank and their back off a back rest
  // broad: how much of a back training has put on them. The seats were made for the average man of the towns: a rider is measured against him
  const T0 = D.town || D, R = T0.lods[0].attributes.position.array, here = D.lods[0].attributes.position.array, sits = hero ? move[0].map((v, i) => v + here[i] - R[i]) : move[0]; let low = 0, front = 0, rear = 0, broad = 0;
  { const SI = D.lods[0].attributes.skinIndex.array, SW = D.lods[0].attributes.skinWeight.array, NT = (T0.faces0 ||= facing(T0.lods[0])), pel = D.bi.pelvis, sp = D.bi.spine_01; let n1 = 0, n2 = 0, n3 = 0;
    for (let i = 0; i < R.length / 3; i++) { if ((SI[i * 4] === pel || SI[i * 4] === sp) && Math.abs(R[i * 3]) < 0.12 && NT[i * 3 + 2] < -0.45) { rear -= sits[i * 3 + 2] - (O.pelvis.z - T0.J.pelvis.z); n3++; } if (SI[i * 4] === pel && SW[i * 4] > 128 && Math.abs(R[i * 3]) < 0.1 && R[i * 3 + 1] < T0.J.thigh_l.y - 0.06) { low -= sits[i * 3 + 1] - (O.thigh_l.y - T0.J.thigh_l.y); n1++; } if (SI[i * 4] === sp && Math.abs(R[i * 3]) < 0.06 && R[i * 3 + 2] > T0.J.spine_01.z + 0.05) { front += sits[i * 3 + 2]; n2++; } } low /= n1 || 1; front /= n2 || 1; rear /= n3 || 1;
    if (hero) for (const part of [['spine_02', 'spine_03'], ['pelvis', 'spine_01']]) { let k = 0, m = 0; const on = new Set(part.map((b) => D.bi[b])); for (let i = 0; i < R.length / 3; i++) if (on.has(SI[i * 4]) && Math.abs(R[i * 3]) < 0.11 && NT[i * 3 + 2] < -0.3) { for (let c = 0; c < 3; c++) k += sits[i * 3 + c] * NT[i * 3 + c]; m++; } broad = Math.max(broad, k / (m || 1)); } }
  const fig = { J, map, wear, move, wide: wide * g * (F.w ? 0.86 : 1 + 0.1 * F.mus + 0.08 * F.fat), flesh: F, lods: D.lods.map((l, i) => wear(l.clone(), i)), lift: low, rear: Math.max(0, rear), broad, slide: Math.max(-0.05, (1 - b.tall) * 0.5 - Math.max(0, front) * 0.5) }; // a big belly wants room behind the tank
  mine = { P: fig.lods[0].attributes.position.array, N: facing(fig.lods[0]) }; if (hero && F.w) fig.front = bust(D, J, mine.P); cache.set(b, fig); return fig;
}

// A big back rises beside the neck, and the edge of a suit would stand off the neck there like a bucket. It is drawn in until it is
// at most `most` times as wide as on the average one of them, and the shoulder comes along with it, less and less
function closed(D, move, O, kind, most) {
  const up = V().subVectors(O.head, O.neck_01).normalize(), on = V(1, 0, 0).cross(up).normalize(), out = V(), q = V(), N = 48, F = 0.11; let R = 0, t = 0;
  const seen = (P, M, i, nk) => { q.set(P[i * 3] + (M ? M[i * 3] : 0), P[i * 3 + 1] + (M ? M[i * 3 + 1] : 0), P[i * 3 + 2] + (M ? M[i * 3 + 2] : 0)); out.subVectors(q, nk); t = out.dot(up); out.addScaledVector(up, -t); R = out.length() || 1e-6; out.divideScalar(R); return Math.atan2(out.x, out.dot(on)); };
  const hoop = (M, nk) => { let s = 0; const L = Array.from(D.rim, (i) => { const a = seen(D.lods[0].attributes.position.array, M, i, nk); s += t; return [a, R]; }).sort((a, b) => a[0] - b[0]), n = L.length; return { t: s / n, r: Float32Array.from({ length: N }, (_, i) => { const a = -Math.PI + ((i + 0.5) / N) * 2 * Math.PI; let k = L.findIndex((e) => e[0] >= a); if (k < 0) k = n; const A = L[(k + n - 1) % n], B = L[k % n], T = 2 * Math.PI, w = (((B[0] - A[0]) % T) + T) % T || 1; return A[1] + (B[1] - A[1]) * Math.min(1, ((((a - A[0]) % T) + T) % T) / w); }) }; };
  const at = (T, a) => { const x = ((a + Math.PI) / (2 * Math.PI)) * N - 0.5 + N, i = Math.floor(x), f = x - i; return T[i % N] * (1 - f) + T[(i + 1) % N] * f; }, own = hoop(move[0], O.neck_01), plain = hoop(kind && D.more[kind][0], kind ? D.people[kind].neck_01 : D.J.neck_01), off = own.r.map((r, i) => Math.max(0, r - plain.r[i] * most));
  move.forEach((M, l) => { const P = D.lods[l].attributes.position.array; for (let i = 0; i < P.length / 3; i++) { const a = seen(P, M, i, O.neck_01); if (R > 0.26 || t < own.t - F) continue; let k = clamp(1 - Math.hypot(Math.max(0, R - at(own.r, a)), t - own.t) / F, 0, 1); k = at(off, a) * k * k * (3 - 2 * k); if (k > 1e-5) for (let c = 0; c < 3; c++) M[i * 3 + c] -= out.getComponent(c) * k; } });
}

// where the skin is cut open for its picture two corners share a place: one shade for both, or the cut shows as a line down the back
// where a woman's chest is furthest out on her left, which way that is and which way is up: marks keep off it (marks.js)
function bust(D, J, P) {
  const up = V().subVectors(J.neck_01, J.spine_03).normalize(), n = V(1, 0, 0).cross(up).normalize(), SI = D.lods[0].attributes.skinIndex.array, p = V(), q = V(); let far = -1; for (let i = 0; i < P.length / 3; i++) if (SI[i * 4] === D.bi.spine_03 || SI[i * 4] === D.bi.spine_02) { q.fromArray(P, i * 3); const d = V().subVectors(q, J.spine_03).dot(n); if (q.x > 0.03 && q.x < 0.12 && d > far) { far = d; p.copy(q); } }
  return { p, n, up };
}

const welds = new WeakMap();
export function shade(g, home, her = null) { g.deleteAttribute('normal'); g.computeVertexNormals(); weld(g, home); if (her) even(g, home, her); return g; }
// A woman's chest is one smooth curve, but the game's mesh has corners there that light would find: which way it faces is averaged
// over what lies next to it. D: whose bones they are. The seams of the picture stay shut, and its edge fades into the rest
const curves = new WeakMap();
function even(g, home, D) {
  let L = curves.get(home); if (!L) { const P = home.attributes.position, SI = home.attributes.skinIndex.array, SW = home.attributes.skinWeight.array, n = P.count, W = welds.get(home) || [], id = Int32Array.from({ length: n }, (_, i) => i), next = Array.from({ length: n }, () => new Set()), I = home.index.array, N0 = facing(home), w = new Float32Array(n);
    for (const l of W) for (const i of l) id[i] = l[0]; for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = id[I[t + k]], b = id[I[t + ((k + 1) % 3)]]; if (a !== b) { next[a].add(b); next[b].add(a); } }
    const F = V().subVectors(D.J.neck_01, D.J.spine_03).cross(V(-1, 0, 0)).normalize(); if (F.z < 0) F.negate(); const on = new Set([D.bi.spine_01, D.bi.spine_02, D.bi.spine_03]);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 4; k++) if (on.has(SI[i * 4 + k])) s += SW[i * 4 + k]; const f = N0[i * 3] * F.x + N0[i * 3 + 1] * F.y + N0[i * 3 + 2] * F.z; w[i] = clamp((s / 255 - 0.35) / 0.4, 0, 1) * clamp((f + 0.15) / 0.4, 0, 1); }
    const list = []; for (let i = 0; i < n; i++) if (id[i] === i && w[i] > 0.02 && next[i].size) list.push([i, w[i], [...next[i]]]); L = { list, W: W.filter((l) => w[l[0]] > 0.02) }; curves.set(home, L); }
  const N = g.attributes.normal.array, M = new Float32Array(L.list.length * 3);
  for (let go = 0; go < 9; go++) { L.list.forEach(([i, w, near], a) => { let x = 0, y = 0, z = 0; for (const j of near) { x += N[j * 3]; y += N[j * 3 + 1]; z += N[j * 3 + 2]; } const s = 1 / (Math.hypot(x, y, z) || 1); x = N[i * 3] + (x * s - N[i * 3]) * w * 0.6; y = N[i * 3 + 1] + (y * s - N[i * 3 + 1]) * w * 0.6; z = N[i * 3 + 2] + (z * s - N[i * 3 + 2]) * w * 0.6; const l = 1 / (Math.hypot(x, y, z) || 1); M[a * 3] = x * l; M[a * 3 + 1] = y * l; M[a * 3 + 2] = z * l; });
    L.list.forEach(([i], a) => { N[i * 3] = M[a * 3]; N[i * 3 + 1] = M[a * 3 + 1]; N[i * 3 + 2] = M[a * 3 + 2]; }); for (const l of L.W) for (const i of l) { N[i * 3] = N[l[0] * 3]; N[i * 3 + 1] = N[l[0] * 3 + 1]; N[i * 3 + 2] = N[l[0] * 3 + 2]; } }
}
function weld(g, home) {
  let W = welds.get(home); if (!W) { const P = home.attributes.position, at = new Map(); W = []; for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`; if (at.has(k)) at.get(k).push(i); else at.set(k, [i]); } for (const l of at.values()) if (l.length > 1) W.push(l); welds.set(home, W); }
  const N = g.attributes.normal.array; for (const l of W) { let x = 0, y = 0, z = 0; for (const i of l) { x += N[i * 3]; y += N[i * 3 + 1]; z += N[i * 3 + 2]; } const s = 1 / (Math.hypot(x, y, z) || 1); for (const i of l) { N[i * 3] = x * s; N[i * 3 + 1] = y * s; N[i * 3 + 2] = z * s; } }
}

// The shade of a body that stands: its corners are kept as they lie in the crouch, but which way it faces is worked out on the
// figure stood up, and turned back. In the crouch a thigh that has been filled for standing lies inside the belly
const ORDER = [['spine_01', 'pelvis'], ['spine_02', 'spine_01'], ['spine_03', 'spine_02'], ['neck_01', 'spine_03'], ...['_l', '_r'].flatMap((s) => [['clavicle', 'spine_03', 1], ['upperarm', 'clavicle'], ['lowerarm', 'upperarm'], ['hand', 'lowerarm'], ['thigh', 'pelvis', 1], ['calf', 'thigh'], ['foot', 'calf']].map(([a, b, mid]) => [a + s, mid ? b : b + s]))];
function frames(D, J, F) { // where each bone takes what goes with it, from the crouch to standing: nine numbers of a turn and three of a move
  const R = D.turn[F?.w ? 'f' : 'm'], at = { pelvis: J.pelvis }, turn = (r, v) => V(r[0] * v.x + r[1] * v.y + r[2] * v.z, r[3] * v.x + r[4] * v.y + r[5] * v.z, r[6] * v.x + r[7] * v.y + r[8] * v.z); for (const [n, from] of ORDER) at[n] = turn(R[from], V().subVectors(J[n], J[from])).add(at[from]);
  return D.bones.map((b) => { const n = R[b] ? b : 'neck_01', o = turn(R[n], J[n]); return [...R[n], at[n].x - o.x, at[n].y - o.y, at[n].z - o.z]; });
}
const blend = (T, SI, SW, i, m) => { m.fill(0); let s = 0; for (let k = 0; k < 4; k++) { const w = SW[i * 4 + k], t = T[SI[i * 4 + k]]; if (!w || !t) continue; s += w; for (let e = 0; e < 12; e++) m[e] += t[e] * w; } if (!s) { m[0] = m[4] = m[8] = 1; return; } for (let e = 0; e < 12; e++) m[e] /= s; };
const back = (m, x, y, z) => { const [A, B, C, E, G, H, I, K, L] = m, u = (G * L - H * K) * x + (C * K - B * L) * y + (B * H - C * G) * z, v = (H * I - E * L) * x + (A * L - C * I) * y + (C * E - A * H) * z, w = (E * K - G * I) * x + (B * I - A * K) * y + (A * G - B * E) * z, d = A * (G * L - H * K) - B * (E * L - H * I) + C * (E * K - G * I); return [u, v, w, d]; }; // undone, times d
function posed(T, g) { const P = g.attributes.position.array, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, Q = new Float32Array(P.length), m = new Float32Array(12); for (let i = 0; i < P.length / 3; i++) { blend(T, SI, SW, i, m); for (let e = 0; e < 3; e++) Q[i * 3 + e] = m[e * 3] * P[i * 3] + m[e * 3 + 1] * P[i * 3 + 1] + m[e * 3 + 2] * P[i * 3 + 2] + m[9 + e]; } const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.BufferAttribute(Q, 3)); c.setIndex(g.index); return c; }
function stood(D, J, F, g, home = null) {
  const T = frames(D, J, F), c = posed(T, g), SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, m = new Float32Array(12); c.computeVertexNormals(); if (home) { weld(c, home); if (F?.w) even(c, home, D); } const N = c.attributes.normal.array;
  for (let i = 0; i < N.length / 3; i++) { blend(T, SI, SW, i, m); const [u, v, w] = back(m, N[i * 3], N[i * 3 + 1], N[i * 3 + 2]), l = Math.hypot(u, v, w) || 1; N[i * 3] = u / l; N[i * 3 + 1] = v / l; N[i * 3 + 2] = w / l; }
  g.setAttribute('normal', c.attributes.normal); return g;
}
// what is tied round somebody or cut to them is tied and cut again once they stand, on the body that stands there. go(bone, v, 1): where v on that bone is now, 0: how it is turned
function afresh(D, J, F, P1, g0) {
  const T = frames(D, J, F), g = new THREE.BufferGeometry(); for (const a of ['skinIndex', 'skinWeight']) g.setAttribute(a, g0.attributes[a]); g.setAttribute('position', new THREE.BufferAttribute(P1, 3)); g.setIndex(g0.index); const body = posed(T, g); for (const a of ['skinIndex', 'skinWeight']) body.setAttribute(a, g0.attributes[a]);
  const go = (b, v, w) => { const t = T[D.bi[b]]; return V(t[0] * v.x + t[1] * v.y + t[2] * v.z + t[9] * w, t[3] * v.x + t[4] * v.y + t[5] * v.z + t[10] * w, t[6] * v.x + t[7] * v.y + t[8] * v.z + t[11] * w); }; let fit = null;
  return { T, body, go, get fit() { return (fit ||= fitted({ bones: D.bones, bi: D.bi, town: D.town, lods: [body], J: Object.fromEntries(D.bones.map((b) => [b, go(b, J[b], 1)])), ref: (b, v) => go(b, v, 0) })); } };
}
function anew(S, c, list) {
  const T = S.T, A = c.attributes.position.array, SI = c.attributes.skinIndex.array, SW = c.attributes.skinWeight.array, m = new Float32Array(12); for (const [a, make] of list) { const q = make(S); if (!q) continue;
    SI.set(q.si, a * 4); SW.set(q.sw, a * 4); for (let i = 0; i < q.pos.length / 3; i++) { blend(T, SI, SW, a + i, m); const [u, v, w, d] = back(m, q.pos[i * 3] - m[9], q.pos[i * 3 + 1] - m[10], q.pos[i * 3 + 2] - m[11]); A[(a + i) * 3] = u / d; A[(a + i) * 3 + 1] = v / d; A[(a + i) * 3 + 2] = w / d; } }
}
// What is carried on the back or hangs from the hips is stiff: it lies on one spot of the body, and lies there again, as straight to it
// as before, on whoever stands up. list: [first corner, one past the last, bone, what it hangs from: 'neck', a point, the middle of it, or a function that knows (tied.js)]. Gives how each was moved, for the bones of a cape
function resat(S, D, J, kit, c, g0, list, her) {
  const was = fitted({ bones: D.bones, bi: D.bi, town: D.town, lods: [g0], J, ref: null }), K = kit.attributes.position, N0 = kit.attributes.normal, P = c.attributes.position, N = c.attributes.normal, w = {}, p = V(), o = V(), moved = new Map(), spot = (F, s) => F.spot('taut', s, 90, 0, w).p.clone().setX(0);
  const at = (F, s) => { const y = spot(F, s + 0.07).sub(spot(F, s - 0.07)).normalize(), x = V(1, 0, 0); return new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)).setPosition(spot(F, s)); };
  const nape = (go, at) => { const o = go('spine_03'), n = go('neck_01'), y = n.clone().sub(o).setX(0), l = y.length(), x = V(1, 0, 0); y.normalize(); return new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)).setPosition(o.addScaledVector(y, at(l)).setX(0)); }; // riding, the neck bends away in front of what is laid round it; standing, that lies round the root of the neck: higher up on her, whose shoulders are level and do not climb to it as his do
  const neck = nape((b) => S.go(b, J[b], 1), (l) => l + (her ? 0.02 : -0.022)), was0 = nape((b) => J[b].clone(), () => 0.238).invert();
  for (const [a, b, bone, hang] of list) {
    const by = typeof hang === 'function'; if (hang === 'neck' || by) ; else if (hang) o.copy(hang); else { o.set(0, 0, 0); for (let i = a; i < b; i++) o.add(p.fromBufferAttribute(K, i)); o.divideScalar(b - a); } o.x = 0; let s = 0.5, best = 9; for (let q = 0.08; q <= 1.17; q += 0.02) { const l = spot(was, q).distanceTo(o); if (l < best) { best = l; s = q; } }
    const t = S.T[D.bi[bone]], M = new THREE.Matrix4().set(t[0], t[1], t[2], t[9], t[3], t[4], t[5], t[10], t[6], t[7], t[8], t[11], 0, 0, 0, 1).invert().multiply(by ? hang(S) : hang === 'neck' ? neck : at(S.fit, s)); if (!by) M.multiply(hang === 'neck' ? was0 : at(was, s).invert()); moved.set(a, M);
    for (let i = a; i < b; i++) { p.fromBufferAttribute(K, i).applyMatrix4(M).toArray(P.array, i * 3); p.fromBufferAttribute(N0, i).transformDirection(M).toArray(N.array, i * 3); }
  }
  return moved;
}
// ---- off the bike ---------------------------------------------------------------------------
// The body is modelled in a riding crouch. Stood up by its bones alone it would keep the crouch's
// creases, so it was modelled standing as well, and this is the difference: hips open, belly long, knees and elbows filled
export function upright(D, build, body, kit = null, only = false) { // only: the kit, somebody has the body already
  const F = build ? flesh(build) : null, M = D.more[F?.w ? 'stand_f' : 'stand_m'], k = build ? build.tall : 1, own = !!D.town, J = own ? figure(D, build || PLAIN).J : null, out = only ? null : body.map((g, l) => { const c = g.clone(), A = c.attributes.position.array, m = M[l]; if (own) { for (let i = 0; i < A.length; i++) A[i] += m[i] * k; stood(D, J, F, c, D.lods[l]); c.userData.own = true; c.boundingSphere = g.boundingSphere; return c; } const u = D.up[F?.w ? 'f' : 'm'][l], N0 = D.lods[l].attributes.normal, N = g.attributes.normal, nn = new Float32Array(A.length); for (let i = 0; i < A.length; i++) A[i] += m[i] * k;
    for (let i = 0; i < N.count; i++) { let x = N.getX(i), y = N.getY(i), z = N.getZ(i); if (u[i * 4] || u[i * 4 + 1] || u[i * 4 + 2]) { x += u[i * 4] / 127 - N0.getX(i); y += u[i * 4 + 1] / 127 - N0.getY(i); z += u[i * 4 + 2] / 127 - N0.getZ(i); } const s = Math.hypot(x, y, z) || 1; nn[i * 3] = x / s; nn[i * 3 + 1] = y / s; nn[i * 3 + 2] = z / s; }
    c.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); c.userData.own = true; c.boundingSphere = g.boundingSphere; return c; });
  if (!kit) return { body: out }; const g0 = body[0], P0 = g0.attributes.position.array, P1 = new Float32Array(P0.length), N0 = facing(g0), N1 = new Float32Array(P0.length), q = V(), p = V(); if (own) { const m = M[0], c = new THREE.BufferGeometry(); for (let i = 0; i < P0.length; i++) P1[i] = P0[i] + m[i] * k; for (const a of ['skinIndex', 'skinWeight']) c.setAttribute(a, g0.attributes[a]); c.setAttribute('position', new THREE.BufferAttribute(P1, 3)); c.setIndex(g0.index); stood(D, J, F, c, D.lods[0]); N1.set(facing(c)); c.dispose(); } else { const m = M[0], u = D.up[F?.w ? 'f' : 'm'][0], S = facing(D.lods[0]); for (let i = 0; i < P0.length; i++) { P1[i] = P0[i] + m[i] * k; N1[i] = N0[i]; } for (let i = 0; i < P0.length / 3; i++) if (u[i * 4] || u[i * 4 + 1] || u[i * 4 + 2]) { let l = 0; for (let c = 0; c < 3; c++) { N1[i * 3 + c] += u[i * 4 + c] / 127 - S[i * 3 + c]; l += N1[i * 3 + c] ** 2; } l = Math.sqrt(l) || 1; for (let c = 0; c < 3; c++) N1[i * 3 + c] /= l; } }
  const under = body === D.lods ? (D.under ||= new Under(body[0])) : new Under(body[0]), c = kit.clone(), before = shades(kit), A = c.attributes.position.array, SI = c.attributes.skinIndex.array, SW = c.attributes.skinWeight.array, o = [0, 0, 0], many = D.bones.length, chest = (1 << D.bi.spine_02) | (1 << D.bi.spine_03);
  const n = A.length / 3, throat = kit.userData.over ? collar(SI, SW, n, D.bi.neck_01) : null, go = new Float32Array(A.length), on = new Uint8Array(n), maskAt = (i) => { let m = 0; for (let q = 0; q < 4; q++) if (SW[i * 4 + q] > 30 && SI[i * 4 + q] < many) m |= 1 << SI[i * 4 + q]; return m; };
  for (let i = 0; i < n; i++) { if (SW[i * 4] > 200 && RIGID.test(D.bones[SI[i * 4]] || 'head')) continue; const m = maskAt(i); if (!m) continue; o[0] = o[1] = o[2] = 0; if (!under.read(A[i * 3], A[i * 3 + 1], A[i * 3 + 2], m, M[0], o)) continue; go.set(o, i * 3); on[i] = 1 + (throat?.[i] || (m & chest && under.height(q.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]), N0) > 0.009)); }
  if (own) for (const [a, b] of kit.userData.straps || []) for (let i = a; i < b; i++) if (on[i]) on[i] = 2; // a belt goes along as one piece
  const with1 = own && kit.userData.at; if (with1) for (let i = 0; i < n; i++) { const v = with1[i] * 3; if (v < 0) continue; on[i] = 0; for (let e = 0; e < 3; e++) A[i * 3 + e] += M[0][v + e] * k; }
  stiffen(c, on, go);
  for (let i = 0; i < n; i++) { if (!on[i]) continue; o[0] = o[1] = o[2] = 0; under.read(A[i * 3], A[i * 3 + 1], A[i * 3 + 2], maskAt(i), M[0], o); q.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]); p.set(q.x + go[i * 3] * k, q.y + go[i * 3 + 1] * k, q.z + go[i * 3 + 2] * k); if (!throat?.[i]) under.float(q, p, N0, P1, N1); A[i * 3] = p.x; A[i * 3 + 1] = p.y; A[i * 3 + 2] = p.z; }
  const over = kit.userData.over; if (over) { // strong thighs swell out of the fold of the hip when they stand up: what was made to lie on top stays on top, all of it
    const now = new Under({ attributes: { position: { array: P1 }, skinIndex: g0.attributes.skinIndex, skinWeight: g0.attributes.skinWeight } }), I = kit.index.array, up = Int32Array.from({ length: n }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, whole = new Map(), N = kit.attributes.normal, legs = (i) => { let w = 0; for (let e = 0; e < 4; e++) if (SI[i * 4 + e] === D.bi.thigh_l || SI[i * 4 + e] === D.bi.thigh_r) w += SW[i * 4 + e]; return w > 80; };
    for (let i = 0; i < I.length; i += 3) { const a = root(I[i]); up[root(I[i + 1])] = a; up[root(I[i + 2])] = a; } for (let i = 0; i < n; i++) if (on[i]) { const a = root(i), l = whole.get(a); if (l) l.push(over[i]); else whole.set(a, [over[i]]); }
    const flat = new Uint8Array(n); if (own) for (const [a, b] of kit.userData.straps || []) flat.fill(1, a, b);
    for (const [a, l] of whole) whole.set(a, l.sort((x, y) => x - y)[l.length >> 1]); // how high most of that piece lies
    for (let go = 0; go < 3; go++) for (let i = 0; i < n; i++) { if (!on[i] || (!own && !legs(i))) continue; const least = flat[i] ? over[i] : Math.max(over[i], whole.get(root(i))); if (least < (own ? 0.0012 : 0.004)) continue; o[0] = o[1] = o[2] = 0; if (!now.read(A[i * 3], A[i * 3 + 1], A[i * 3 + 2], maskAt(i), N1, o)) continue; const l = Math.hypot(o[0], o[1], o[2]), h = least - now.height(q.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]), N1); if (l > 0.3 && h > 0 && N.getX(i) * o[0] + N.getY(i) * o[1] + N.getZ(i) * o[2] > -0.3) for (let e = 0; e < 3; e++) A[i * 3 + e] += (o[e] / l) * Math.min(h, 0.05); }
  }
  const { again, sits } = kit.userData, S = own && (again || sits) ? afresh(D, J, F, P1, g0) : null; if (S && again) anew(S, c, again);
  if (own) { const N = kit.attributes.normal, a = V(), b = V(), nn = new Float32Array(N.count * 3); stood(D, J, F, c); const M1 = c.attributes.normal; for (let i = 0; i < N.count; i++) { a.fromBufferAttribute(N, i).add(b.fromBufferAttribute(M1, i)).sub(b.fromBufferAttribute(before.attributes.normal, i)).normalize().toArray(nn, i * 3); } c.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); } else reshade(c, before);
  const moved = S && sits ? resat(S, D, J, kit, c, g0, sits, !!F?.w) : null; before.dispose(); c.boundingSphere = kit.boundingSphere; return { body: out, kit: c, moved };
}
