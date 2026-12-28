import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Physique: other people out of the one modelled body. Every bone gets a length
// and a girth; skin and kit go through the same map, so belts, boots and armour
// always fit whoever wears them. Hands and feet keep their size, because bars
// and pegs do.
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// tall: all lengths. [w, d] = across, front to back. belly / bust in metres.
const B = (o) => ({ tall: 1, torso: 1, arm: 1, leg: 1, shoulder: 1, hip: 1, chest: [1, 1], waist: [1, 1], seat: [1, 1], arms: 1, legs: 1, neck: 1, head: 1, belly: 0, bust: 0, ...o });
const woman = (o) => B({ shoulder: 0.82, hip: 1.2, chest: [0.86, 0.9], waist: [0.61, 0.74], seat: [1.36, 1.28], arms: 0.76, legs: 1.06, neck: 0.76, head: 0.93, bust: 0.055, ...o });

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
const cache = new Map();

export function figure(D, b) {
  if (cache.has(b)) return cache.get(b);
  const J = {}, map = {}, O = D.J, T = b.tall * b.torso, LA = b.tall * b.arm, LL = b.tall * b.leg, X = V(1, 0, 0), avg = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const seg = (to, from, k, kx = k) => { const d = O[to].clone().sub(O[from]); J[to] = d.set(d.x * kx, d.y * k, d.z * k).add(J[from]); };
  J.pelvis = O.pelvis.clone(); seg('spine_01', 'pelvis', T); seg('spine_02', 'spine_01', T); seg('spine_03', 'spine_02', T); seg('neck_01', 'spine_03', T); seg('head', 'neck_01', (T + 1) / 2); seg('headTop', 'head', b.head);
  for (const s of ['_l', '_r']) {
    seg('clavicle' + s, 'spine_03', T, b.shoulder); seg('upperarm' + s, 'clavicle' + s, T, b.shoulder); seg('lowerarm' + s, 'upperarm' + s, LA); seg('hand' + s, 'lowerarm' + s, LA); seg('knuckle' + s, 'hand' + s, 1);
    seg('thigh' + s, 'pelvis', 1, b.hip); seg('calf' + s, 'thigh' + s, LL); seg('foot' + s, 'calf' + s, LL); seg('ball' + s, 'foot' + s, 1);
  }
  const girth = { pelvis: [T, ...b.seat], spine_01: [T, ...b.waist], spine_02: [T, ...avg(b.waist, b.chest)], spine_03: [T, ...b.chest], clavicle: [1, b.shoulder, b.chest[1]], neck_01: [T, b.neck, b.neck], upperarm: [LA, b.arms, b.arms], lowerarm: [LA, (b.arms + 1) / 2, (b.arms + 1) / 2], thigh: [LL, b.legs, b.legs], calf: [LL, (b.legs + 1) / 2, (b.legs + 1) / 2], head: [b.head, b.head, b.head] };
  D.bones.forEach((n) => {
    const m = n.match(/^(.*?)(_[lr])?$/), g = girth[m[1]] || [1, 1, 1], to = NEXT[m[1]] && O[NEXT[m[1]] + (m[2] || '')], u = to ? to.clone().sub(O[n]).normalize() : V(0, 1, 0);
    const x = X.clone().addScaledVector(u, -u.x).normalize(), z = V().crossVectors(x, u), S = new THREE.Matrix4().makeBasis(x, u, z), A = S.clone().multiply(new THREE.Matrix4().makeScale(g[1], g[0], g[2])).multiply(S.clone().transpose());
    map[n] = { A, o: O[n], j: J[n], g };
  });
  const list = D.bones.map((n) => map[n]), up = O.neck_01.clone().sub(O.spine_03).normalize(), front = V().crossVectors(X, up).normalize(); // out of the chest
  if (front.y > 0) front.negate();
  const torso = new Set(['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01'].map((n) => D.bi[n]));
  const swell = [];
  if (b.belly) swell.push([O.spine_01.clone().lerp(O.spine_03, 0.45), 0.13, 0.12, b.belly]);
  if (b.bust) for (const s of [1, -1]) swell.push([O.spine_03.clone().addScaledVector(up, 0.17).setX(s * 0.072), 0.058, 0.062, b.bust]);
  const p = V(), q = V(), d = V(), n = V(), r = V();
  // move a skinned geometry (bind pose) onto this body; shading follows
  const wear = (g) => {
    const P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, before = g.clone(); before.computeVertexNormals(); const n0 = before.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i);
      if (swell.length) { let w = 0; for (let c = 0; c < 4; c++) if (torso.has(SI[i * 4 + c])) w += SW[i * 4 + c] / 255; const f = Math.max(0, n.dot(front) + 0.15); if (w > 0.05 && f > 0) for (const [c, rx, ry, k] of swell) { q.subVectors(p, c); const a = q.x / rx, h = q.dot(up) / ry; p.addScaledVector(front, k * w * Math.min(1, f * 1.6) * Math.exp(-(a * a + h * h))); } }
      d.set(0, 0, 0); let sum = 0;
      for (let c = 0; c < 4; c++) { const w = SW[i * 4 + c]; if (!w) continue; const m = list[SI[i * 4 + c]]; d.addScaledVector(r.subVectors(p, m.o).applyMatrix4(m.A).add(m.j), w); sum += w; }
      P.setXYZ(i, d.x / sum, d.y / sum, d.z / sum);
    }
    const nn = new Float32Array(P.count * 3), after = g.clone(); after.computeVertexNormals(); const n1 = after.attributes.normal;
    for (let i = 0; i < P.count; i++) { n.fromBufferAttribute(N, i).add(q.fromBufferAttribute(n1, i)).sub(q.fromBufferAttribute(n0, i)).normalize(); nn.set([n.x, n.y, n.z], i * 3); }
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); before.dispose(); after.dispose(); return g;
  };
  const fig = { J, map, wear, lods: D.lods.map((l) => wear(l.clone())), lift: (b.seat[1] - 1) * 0.07, slide: Math.max(-0.03, (1 - b.tall) * 0.5 - Math.max(0, b.waist[1] - 1.1) * 0.08) }; // a big belly wants room behind the tank
  cache.set(b, fig); return fig;
}
