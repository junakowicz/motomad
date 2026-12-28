import * as THREE from 'three';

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
  frame: [['skinny', 'SKINNY'], ['lean', 'LEAN'], ['mid', 'AVERAGE'], ['strong', 'STRONG'], ['heavy', 'HEAVY']],
  height: [['short', 'SHORT'], ['mid', 'AVERAGE'], ['tall', 'TALL']],
  hair: [[null, 'TUCKED IN'], [0x15110e], [0x4a2a16], [0x54301c], [0xa88a55], [0x8a8780]],
  scarf: [[null, 'NONE'], [0x8c7f62], [0x3a2c22], [0x6e2a1e], [0x3e4430], [0x2f3b46]],
};
const FRAME = {
  skinny: { shoulder: 0.94, chest: [0.84, 0.82], waist: [0.76, 0.8], seat: [0.86, 0.88], arms: 0.74, legs: 0.78, neck: 0.85 },
  lean: { shoulder: 0.98, chest: [0.93, 0.92], waist: [0.88, 0.9], seat: [0.94, 0.95], arms: 0.88, legs: 0.9, neck: 0.93 },
  mid: {},
  strong: { shoulder: 1.17, chest: [1.22, 1.16], waist: [1.04, 1.05], seat: [1.06, 1.05], arms: 1.38, legs: 1.16, neck: 1.25 },
  heavy: { shoulder: 1.12, hip: 1.14, chest: [1.3, 1.32], waist: [1.5, 1.55], seat: [1.36, 1.28], arms: 1.32, legs: 1.3, neck: 1.25, belly: 0.09 },
};
const own = new Map();
export function bodyLook({ sex = 'm', frame = 'mid', height = 'mid', hair = null, scarf = null, wear = null, suit = null, lid = null, skin = null } = {}) {
  const key = `${sex}|${frame}|${height}`, plain = key === 'm|mid|mid'; const on = Object.values(wear || {}).filter(Boolean); if (plain && hair == null && scarf == null && !on.length && !suit && !lid) return null;
  if (!plain && !own.has(key)) {
    const f = B(FRAME[frame] || {}), tall = { short: 0.9, tall: 1.1 }[height] || 1, w = woman({}), by = (a, b) => (Array.isArray(a) ? a.map((v, i) => v * b[i]) : a * b);
    const b = { ...f, tall }; if (sex === 'f') { for (const k of ['shoulder', 'hip', 'chest', 'waist', 'seat', 'arms', 'legs', 'neck', 'head']) b[k] = by(f[k], w[k]); b.tall *= 0.96; b.belly *= 0.6; b.bust = { skinny: 0.04, heavy: 0.075 }[frame] || 0.055; }
    own.set(key, b);
  }
  return { build: plain ? null : own.get(key), braid: hair, scarf, ...(suit && { suit, skin }), ...(lid && { lid }), ...(on.length && { wear: on }) };
}

const NEXT = { pelvis: 'spine_01', spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'head', upperarm: 'lowerarm', lowerarm: 'hand', thigh: 'calf', calf: 'foot' };
const cache = new Map(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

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

const RIGID = /^(head|foot_[lr])$/; // no skin of its own there: goes where its joint goes
export function figure(D, b) {
  if (cache.has(b)) return cache.get(b);
  const F = flesh(b), sx = F.w ? 'f' : 'm', mix = [F.w && ['f', 1], F.mus && [`${sx}_mus`, F.mus], F.fat && [`${sx}_fat`, F.fat], F.thin && [`${sx}_thin`, F.thin]].filter(Boolean), own = sx === 'f';
  // people of the strong, heavy and thin kind are kept as what they add to the average man: take their own average off again
  const parts = mix.map(([n, k]) => [n, k, own && n !== 'f' ? 'f' : null]), move = D.lods.map((g, l) => { const o = new Float32Array(g.attributes.position.count * 3); for (const [n, k, less] of parts) { const a = D.more[n][l], c = less && D.more[less][l]; for (let i = 0; i < o.length; i++) o[i] += k * (c ? a[i] - c[i] : a[i]); } return o; });
  const O = {}; for (const j in D.J) { O[j] = D.J[j].clone(); for (const [n, k, less] of parts) O[j].addScaledVector(V().subVectors(D.people[n][j], less ? D.people[less][j] : D.J[j]), k); }
  // then how tall they are, and shoulders and hips a little wider or narrower than their kind's
  const base = F.w ? WOMAN : B({}), wide = clamp(1 + (b.shoulder / base.shoulder - 1) * 0.34, 0.95, 1.1), hips = clamp(1 + (b.hip / base.hip - 1) * 0.34, 0.96, 1.08);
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
  let mine = null, stiff = 0; const q0 = V(), N0 = (D.faces0 ||= facing(D.lods[0])), plate = F.w ? breastplate(D, move[0], N0) : null; // stiff: how much of a plate the last one read was, by how far off the body it stands
  const add = (q, mask, rigid) => {
    o[0] = o[1] = o[2] = stiff = 0; if (rigid) return q.add(rigid);
    if (skin.read(q.x, q.y, q.z, mask, move[0], o) || skin.read(q.x, q.y, q.z, -1, move[0], o)) { const e = plate ? skin.of(plate.out) : 0; if (e > 1e-4) { stiff = clamp((skin.height(q, N0) - 0.007) / 0.009, 0, 1); q.addScaledVector(plate.F, e * stiff); } q.x += o[0]; q.y += o[1]; q.z += o[2]; }
    return q;
  };
  // move something skinned (bind pose) onto this body. lod: it is that body mesh itself, corner for corner.
  // done: runs of corners [from, to] that were cut on this body to begin with
  const wear = (c, lod = -1, done = []) => {
    const P = c.attributes.position, SI = c.attributes.skinIndex.array, SW = c.attributes.skinWeight.array, A = P.array, before = shades(c), M = lod >= 0 ? move[lod] : null;
    let run = 0; for (let i = 0; i < P.count; i++) {
      if (done[run] && i >= done[run][0]) { i = done[run++][1] - 1; continue; }
      p.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]); if (M) { p.x += M[i * 3]; p.y += M[i * 3 + 1]; p.z += M[i * 3 + 2]; } else add(p, maskOf(SI, SW, i), SW[i * 4] > 200 ? shift[SI[i * 4]] : null);
      d.set(0, 0, 0); let sum = 0; for (let k = 0; k < 4; k++) { const w = SW[i * 4 + k]; if (!w) continue; const m = list[SI[i * 4 + k]]; d.addScaledVector(r.subVectors(p, m.o).applyMatrix4(m.A).add(m.j), w); sum += w; } d.divideScalar(sum);
      if (!M && mine && !(SW[i * 4] > 200 && shift[SI[i * 4]])) skin.float(q0.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]), d, N0, mine.P, mine.N, stiff > 0 ? 0 : -0.008);
      A[i * 3] = d.x; A[i * 3 + 1] = d.y; A[i * 3 + 2] = d.z;
    }
    P.needsUpdate = true; reshade(c, before); before.dispose(); return c;
  };
  for (const n in map) map[n].put = (q) => add(q, 1 << D.bi[n], shift[D.bi[n]]).sub(map[n].o).applyMatrix4(map[n].A).add(map[n].j); // one point that goes with that bone
  // how much more they sit on than the average man, how far their belly keeps them off the tank and their back off a back rest
  let low = 0, front = 0, rear = 0; { const R = D.lods[0].attributes.position.array, SI = D.lods[0].attributes.skinIndex.array, SW = D.lods[0].attributes.skinWeight.array, pel = D.bi.pelvis, sp = D.bi.spine_01; let n1 = 0, n2 = 0, n3 = 0; for (let i = 0; i < R.length / 3; i++) { if ((SI[i * 4] === pel || SI[i * 4] === sp) && Math.abs(R[i * 3]) < 0.12 && N0[i * 3 + 2] < -0.45) { rear -= move[0][i * 3 + 2] - (O.pelvis.z - D.J.pelvis.z); n3++; } if (SI[i * 4] === pel && SW[i * 4] > 128 && Math.abs(R[i * 3]) < 0.1 && R[i * 3 + 1] < D.J.thigh_l.y - 0.06) { low -= move[0][i * 3 + 1] - (O.thigh_l.y - D.J.thigh_l.y); n1++; } if (SI[i * 4] === sp && Math.abs(R[i * 3]) < 0.06 && R[i * 3 + 2] > D.J.spine_01.z + 0.05) { front += move[0][i * 3 + 2]; n2++; } } low /= n1 || 1; front /= n2 || 1; rear /= n3 || 1; }
  const fig = { J, map, wear, move, wide: wide * g * (F.w ? 0.86 : 1 + 0.1 * F.mus + 0.08 * F.fat), flesh: F, lods: D.lods.map((l, i) => wear(l.clone(), i)), lift: low, rear: Math.max(0, rear), slide: Math.max(-0.05, (1 - b.tall) * 0.5 - Math.max(0, front) * 0.5) }; // a big belly wants room behind the tank
  mine = { P: fig.lods[0].attributes.position.array, N: facing(fig.lods[0]) }; cache.set(b, fig); return fig;
}

// ---- off the bike ---------------------------------------------------------------------------
// The body is modelled in a riding crouch. Stood up by its bones alone it would keep the crouch's
// creases, so it was modelled standing as well, and this is the difference: hips open, belly long, knees and elbows filled
export function upright(D, build, body, kit = null, only = false) { // only: the kit, somebody has the body already
  const F = build ? flesh(build) : null, M = D.more[F?.w ? 'stand_f' : 'stand_m'], k = build ? build.tall : 1, out = only ? null : body.map((g, l) => { const c = g.clone(), A = c.attributes.position.array, m = M[l], u = D.up[F?.w ? 'f' : 'm'][l], N0 = D.lods[l].attributes.normal, N = g.attributes.normal, nn = new Float32Array(A.length); for (let i = 0; i < A.length; i++) A[i] += m[i] * k;
    for (let i = 0; i < N.count; i++) { let x = N.getX(i), y = N.getY(i), z = N.getZ(i); if (u[i * 4] || u[i * 4 + 1] || u[i * 4 + 2]) { x += u[i * 4] / 127 - N0.getX(i); y += u[i * 4 + 1] / 127 - N0.getY(i); z += u[i * 4 + 2] / 127 - N0.getZ(i); } const s = Math.hypot(x, y, z) || 1; nn[i * 3] = x / s; nn[i * 3 + 1] = y / s; nn[i * 3 + 2] = z / s; }
    c.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); c.userData.own = true; c.boundingSphere = g.boundingSphere; return c; });
  if (!kit) return { body: out }; const g0 = body[0], P0 = g0.attributes.position.array, P1 = new Float32Array(P0.length), N0 = facing(g0), N1 = new Float32Array(P0.length), q = V(), p = V(); { const m = M[0], u = D.up[F?.w ? 'f' : 'm'][0], S = facing(D.lods[0]); for (let i = 0; i < P0.length; i++) { P1[i] = P0[i] + m[i] * k; N1[i] = N0[i]; } for (let i = 0; i < P0.length / 3; i++) if (u[i * 4] || u[i * 4 + 1] || u[i * 4 + 2]) { let l = 0; for (let c = 0; c < 3; c++) { N1[i * 3 + c] += u[i * 4 + c] / 127 - S[i * 3 + c]; l += N1[i * 3 + c] ** 2; } l = Math.sqrt(l) || 1; for (let c = 0; c < 3; c++) N1[i * 3 + c] /= l; } }
  const under = body === D.lods ? (D.under ||= new Under(body[0])) : new Under(body[0]), c = kit.clone(), before = shades(kit), A = c.attributes.position.array, SI = c.attributes.skinIndex.array, SW = c.attributes.skinWeight.array, o = [0, 0, 0], many = D.bones.length;
  for (let i = 0; i < A.length / 3; i++) { if (SW[i * 4] > 200 && RIGID.test(D.bones[SI[i * 4]] || 'head')) continue; let m = 0; for (let q = 0; q < 4; q++) if (SW[i * 4 + q] > 30 && SI[i * 4 + q] < many) m |= 1 << SI[i * 4 + q]; if (!m) continue; o[0] = o[1] = o[2] = 0; if (under.read(A[i * 3], A[i * 3 + 1], A[i * 3 + 2], m, M[0], o)) { q.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]); p.set(q.x + o[0] * k, q.y + o[1] * k, q.z + o[2] * k); under.float(q, p, N0, P1, N1); A[i * 3] = p.x; A[i * 3 + 1] = p.y; A[i * 3 + 2] = p.z; } }
  reshade(c, before); before.dispose(); c.boundingSphere = kit.boundingSphere; return { body: out, kit: c };
}
