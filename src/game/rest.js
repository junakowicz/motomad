import * as THREE from 'three';
import { HIPS, poseRider } from './rider.js';

// ---------------------------------------------------------------------------
// The chest comes to rest ON the tank. The top of every machine is read once as
// a height map (2 cm cells, seen from above); then, for the body that sits on
// it, how far it can fold down before chest, belly or chin has sunk further
// than leathers give. Works for any build in any suit on any bike, so nobody
// has to be measured by hand when a tank changes shape.
// ---------------------------------------------------------------------------
const C = 0.02, X0 = -0.23, Z0 = -0.61, NX = 23, NZ = 58, GIVE = 0.03, CHIN = 0.008;
const tops = new Map(), a = new THREE.Vector3(), q = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

function topOf(style, mesh) {
  if (tops.has(style)) return tops.get(style);
  const H = new Float32Array(NX * NZ).fill(-1), g = mesh.geometry, P = g.attributes.position, I = g.index?.array, n = I ? I.length : P.count, V = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const put = (i, k, y) => { if (i >= 0 && k >= 0 && i < NX && k < NZ && y > H[k * NX + i]) H[k * NX + i] = y; };
  for (let t = 0; t < n; t += 3) {
    for (let c = 0; c < 3; c++) { const v = I ? I[t + c] : t + c; V[c * 3] = (P.getX(v) - X0) / C; V[c * 3 + 1] = P.getY(v); V[c * 3 + 2] = (P.getZ(v) - Z0) / C; }
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = V, x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz);
    if (x1 < 0 || z1 < 0 || x0 >= NX || z0 >= NZ || Math.max(ay, by, cy) < 0.4) continue;
    put(Math.floor(ax), Math.floor(az), ay); put(Math.floor(bx), Math.floor(bz), by); put(Math.floor(cx), Math.floor(cz), cy);
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-6) continue;
    for (let k = Math.max(0, Math.floor(z0)); k <= Math.min(NZ - 1, z1); k++) for (let i = Math.max(0, Math.floor(x0)); i <= Math.min(NX - 1, x1); i++) {
      const u = ((bz - cz) * (i + 0.5 - cx) + (cx - bx) * (k + 0.5 - cz)) / d, v = ((cz - az) * (i + 0.5 - cx) + (ax - cx) * (k + 0.5 - cz)) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) put(i, k, u * ay + v * by + (1 - u - v) * cy);
    }
  }
  tops.set(style, H); return H;
}

const over = (H, p) => { const i = Math.floor((p.x - X0) / C), k = Math.floor((p.z - Z0) / C); return i < 0 || k < 0 || i >= NX || k >= NZ ? -1 : H[k * NX + i] - p.y; }; // metres of machine above this point

// A belly does not hold its owner upright: it spreads on the tank. Whatever
// would be inside the machine, anywhere between sitting up and lying down, is
// pushed out to its surface, on a copy of the skin that belongs to this rider
// on this bike.
const SOFT = { pelvis: 0.8, spine_01: 1, spine_02: 1, spine_03: 0.8 }, SITS = [[-0.1, 1], [-0.02, 0.7], [-0.08, 0.45], [-0.02, 0.1], [0.04, -0.3], [-0.08, 0.8, 1], [-0.08, 0.8, -1], [-0.1, 0.2]]; // hips back, share of the crouch, off to one side
function flatten(r, H) {
  const B = r.skel.bones, soft = B.map((b) => SOFT[b.name] || 0), M = B.map(() => new THREE.Matrix4()), m = new THREE.Matrix4(), spine = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01'].map((n) => r.bones[n].position);
  const core = (z) => { for (let i = 1; i < 5; i++) if (z < spine[i].z) { const l = spine[i - 1], h = spine[i]; return l.y + (h.y - l.y) * Math.max(0, (z - l.z) / Math.max(1e-3, h.z - l.z)); } return spine[4].y; };
  const skins = r.lods.map((g) => { // only the front of the trunk can be in the way
    const P = g.attributes.position, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, list = [];
    for (let i = 0; i < P.count; i++) { let w = 0, sum = 0; for (let c = 0; c < 4; c++) { w += SW[i * 4 + c] * soft[SI[i * 4 + c]]; sum += SW[i * 4 + c]; } if (w > 0.15 * sum) list.push([i, sum, Math.min(1, (w / sum) * 1.3)]); }
    return { g, SI, SW, list, out: new Float32Array(P.array) };
  });
  const wall = r.seat.wall; // sitting back in a chair, the belly meets the console in front, so it gives way backwards
  for (const [z, k, c = 0] of wall ? [[0, 0]] : SITS) {
    const cp = r.seat.crouch * k; poseRider(r, { race: 1, hp: 0.17, z, cp, pp: cp * HIPS, x: 0.15 * c, pr: -0.09 * c, py: 0.17 * c, cr: -0.21 * c, cy: 0.15 * c }); B.forEach((b, i) => soft[i] || /thigh|clav|neck|upper/.test(b.name) ? M[i].compose(b.position, b.quaternion, one).multiply(r.skel.boneInverses[i]) : 0);
    for (const { SI, SW, list, out } of skins) for (const [i, sum, w] of list) {
      const e = m.elements.fill(0); for (let c = 0; c < 4; c++) { const s = SW[i * 4 + c] / sum; if (s) { const f = M[SI[i * 4 + c]].elements; for (let j = 0; j < 16; j++) e[j] += f[j] * s; } }
      q.fromArray(out, i * 3).applyMatrix4(m); const d = over(H, q) - GIVE * 0.5; if (d <= 0) continue;
      if (wall) q.z -= Math.min(d, Math.max(0, q.z - spine[1].z - 0.08)) * w; else q.y += Math.min(d, Math.max(0, core(q.z) - q.y - 0.03)) * w; q.applyMatrix4(m.invert()).toArray(out, i * 3);
    }
  }
  return skins.map(({ g, out }) => { const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, k === 'position' ? new THREE.BufferAttribute(out, 3) : g.attributes[k]); n.setIndex(g.index); n.boundingSphere = g.boundingSphere; n.userData.own = true; return n; });
}

// What swings from a belt (a pan, a kettle: tied.js) hangs beside the saddle where there is room, and lies on it where there isn't.
// => c.sole: how high the middle of each has to stay for that, for hips back, where they sit and forward. Get up, and it hangs down again
export function shelve(r, style, body) {
  const things = r.fly?.L.filter((l) => l.c.size) || []; if (!things.length) return; const H = topOf(style, body), out = new THREE.Vector3(), d = new THREE.Vector3(), z = new THREE.Vector3(), x = new THREE.Vector3(), cp = r.seat.crouch;
  for (const l of things) l.c.sole = []; for (const at of r.seat.wall ? [0] : [-0.14, -0.07, 0, 0.06]) { poseRider(r, { race: 1, hp: 0.17, z: at, cp, pp: cp * HIPS });
    for (const l of things) {
      const c = l.c, B = r.bones[c.bone], [mid, wide, low, high] = c.size, from = Math.asin(Math.min(1, c.clear)); a.copy(l.off).applyQuaternion(B.quaternion).add(B.position); out.copy(c.out).applyQuaternion(B.quaternion).setY(0).normalize(); let best = Infinity, sole = -9;
      for (let e = from; e < 2; e += 0.04) { d.copy(out).multiplyScalar(Math.sin(e)).setY(-Math.cos(e)); z.copy(out).multiplyScalar(Math.cos(e)).setY(Math.sin(e)); x.crossVectors(d, z); let m = -1;
        for (let i = 0; i < 25; i++) for (const h of [low, high]) { const u = (i * Math.PI) / 6, k = i < 12 ? wide : i < 24 ? wide * 0.5 : 0; q.copy(a).addScaledVector(d, mid + Math.sin(u) * k).addScaledVector(x, Math.cos(u) * k).addScaledVector(z, h); const f = over(H, q); if (f + q.y < a.y + 0.1) m = Math.max(m, f); } // what stands higher than that is a back rest, and nothing lies on one
        if (m < best - 0.003) { best = m; sole = e > from ? a.y - Math.cos(e) * mid + 0.003 : -9; } if (m <= 0.002) break; }
      c.sole.push([a.z, sole]);
    } }
  poseRider(r, {});
}

const TORSO = /^(spine_0[123]|clavicle_[lr])$/, CHINS = [[0, -0.112, 0.13], [0.062, -0.1, 0.09], [-0.062, -0.1, 0.09], [0, -0.02, 0.17]];
const ZS = [-0.12, -0.03, 0.06], YS = [-0.03, 0.1];

// the underside of the helmet as it is, from the middle of the head: the lowest point of every 3 cm
function lowest(r) {
  const i0 = r.skel.bones.indexOf(r.bones.head), g = r.kitMesh.geometry, P = g.attributes.position, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, L = new Map();
  for (let i = 0; i < P.count; i++) { let w = 0, sum = 0; for (let c = 0; c < 4; c++) { sum += SW[i * 4 + c]; if (SI[i * 4 + c] === i0) w += SW[i * 4 + c]; } if (w < 0.9 * sum) continue; a.fromBufferAttribute(P, i).applyMatrix4(r.skel.boneInverses[i0]); const k = Math.round(a.x / 0.03) * 100 + Math.round(a.z / 0.03), q = L.get(k); if (!q || a.y < q.y) L.set(k, a.clone()); }
  return [...L.values()];
}

// -> (z, y) => the furthest chest pitch S.cp for hips moved that much
export function lieOn(r, style, body) {
  const H = topOf(style, body), J = r.J; if ((r.look?.build?.waist?.[1] || 1) > 1.12) r.lods = flatten(r, H);
  if (r.seat.wall) { r.suit.geometry = r.lods[r.lod]; poseRider(r, {}); return null; }
  const g = r.lods[r.lods.length - 1], P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, B = r.skel.bones, inv = r.skel.boneInverses;
  const front = new THREE.Vector3().crossVectors(a.set(1, 0, 0), q.subVectors(J.neck_01, J.spine_03)).normalize(); if (front.y > 0) front.negate();
  const pick = []; for (let i = 0; i < P.count; i++) { let k = 0; for (let c = 1; c < 4; c++) if (SW[i * 4 + c] > SW[i * 4 + k]) k = c; if (TORSO.test(B[SI[i * 4 + k]].name) && a.fromBufferAttribute(N, i).dot(front) > 0.15) pick.push(i); }
  const used = new Set(); for (const i of pick) for (let c = 0; c < 4; c++) if (SW[i * 4 + c]) used.add(SI[i * 4 + c]);
  const M = B.map(() => new THREE.Matrix4()), S = { race: 1, hp: 0.17 };
  const sunk = (p, give) => over(H, p) - give;
  const deep = (z, y, cp) => {
    S.z = z; S.y = y; S.cp = cp; S.pp = cp * HIPS; poseRider(r, S); let m = -1;
    for (const b of used) M[b].compose(B[b].position, B[b].quaternion, one).multiply(inv[b]);
    for (const i of pick) { q.set(0, 0, 0); let w = 0; for (let c = 0; c < 4; c++) { const k = SW[i * 4 + c]; if (k) { q.addScaledVector(a.fromBufferAttribute(P, i).applyMatrix4(M[SI[i * 4 + c]]), k); w += k; } } m = Math.max(m, sunk(q.divideScalar(w), GIVE)); }
    const h = r.bones.head; if (chins) for (const c of chins) m = Math.max(m, sunk(a.copy(c).applyQuaternion(h.quaternion).add(h.position), CHIN)); else for (const c of CHINS) m = Math.max(m, sunk(a.set(...c).multiply(r.head.scale).add(r.head.position).applyQuaternion(h.quaternion).add(h.position), CHIN));
    return m;
  };
  const chins = r.seat.aside ? lowest(r) : null; // what this one wears on the head
  const T = YS.map((y) => ZS.map((z) => { let lo = -0.45, hi = 1.3; if (deep(z, y, hi) <= 0) return hi; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (deep(z, y, m) > 0) hi = m; else lo = m; } return lo; }));
  r.suit.geometry = r.lods[r.lod]; poseRider(r, {});
  const on = (L, z) => { const u = Math.max(0, Math.min(1.999, (z - ZS[0]) / (ZS[1] - ZS[0]))), i = Math.floor(u); return L[i] + (L[i + 1] - L[i]) * (u - i); };
  const f = (z, y) => { const p = on(T[0], z), k = on(T[1], z), u = Math.max(0, (y - YS[0]) / (YS[1] - YS[0])); return p + (k - p) * u; };
  f.table = T; f.deep = deep; return f;
}
