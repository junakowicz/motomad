import * as THREE from 'three';

// ---------------------------------------------------------------------------
// What a shot at somebody on a bike lands on: the rider, or the machine. A round
// that meets metal costs nobody any life, it only makes sparks, so the two have to be
// told apart by what you see and not by a ball drawn round the pair of them.
//
//   the rider    a rod round every bone, wherever the limbs are at this moment
//   the machine  its outline from the side, in cells, and how far each cell reaches
//                to the left and to the right. Taken once from the bike as it was built
//   beside both  whoever is nearer
// ---------------------------------------------------------------------------
const C = 0.05, Z0 = -1.6, NZ = 64, NY = 34, MAX = 1.7, NONE = 9; // metres in a cell; from the road up, from behind the tail to before the front wheel
const RODS = [['pelvis', 'spine_02', 0.18], ['spine_02', 'neck_01', 0.19], ['neck_01', 'head', 0.13], ['clavicle_l', 'upperarm_l', 0.1], ['clavicle_r', 'upperarm_r', 0.1], ['upperarm_l', 'lowerarm_l', 0.085], ['upperarm_r', 'lowerarm_r', 0.085], ['lowerarm_l', 'hand_l', 0.07], ['lowerarm_r', 'hand_r', 0.07],
  ['thigh_l', 'calf_l', 0.115], ['thigh_r', 'calf_r', 0.115], ['calf_l', 'foot_l', 0.085], ['calf_r', 'foot_r', 0.085]];
const ENDS = [['head', [0, 0.1, 0.02], [0, 0.1, 0.02], 0.16], ['foot_l', [0, -0.045, -0.04], [0, -0.06, 0.15], 0.07], ['foot_r', [0, -0.045, -0.04], [0, -0.06, 0.15], 0.07]]; // what goes on past the last joint: skull, boots
const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _h = new THREE.Vector3(), _k = new THREE.Vector3(), shapes = new WeakMap();

// lo, hi: the machine; LO, HI: the same with `near` metres of air round it
function shapeOf(pm) {
  let S = shapes.get(pm); if (S) return S;
  const n = NZ * NY, lo = new Float32Array(n).fill(NONE), hi = new Float32Array(n).fill(-NONE); pm.group.updateMatrixWorld(true); _n.copy(pm.chassis.matrixWorld).invert();
  const put = (x, y, z) => { const j = Math.floor(y / C), i = Math.floor((z - Z0) / C); if (i < 0 || j < 0 || i >= NZ || j >= NY) return; const k = j * NZ + i; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; };
  const walk = (o) => {
    if (o === pm.rider.group || o.userData.double) return; const g = o.isMesh && !o.material.transparent && o.geometry, P = g?.attributes?.position;
    if (P) { // written out on plain numbers: this runs for every bike while loading
      const e = _m.multiplyMatrices(_n, o.matrixWorld).elements, A = P.array, w = P.itemSize, I = g.index?.array, N = I ? I.length : P.count; let ax, ay, az, bx, by, bz, cx, cy, cz;
      for (let t = 0; t + 2 < N; t += 3) {
        let q = (I ? I[t] : t) * w, x = A[q], y = A[q + 1], z = A[q + 2]; ax = e[0] * x + e[4] * y + e[8] * z + e[12]; ay = e[1] * x + e[5] * y + e[9] * z + e[13]; az = e[2] * x + e[6] * y + e[10] * z + e[14];
        q = (I ? I[t + 1] : t + 1) * w; x = A[q]; y = A[q + 1]; z = A[q + 2]; bx = e[0] * x + e[4] * y + e[8] * z + e[12]; by = e[1] * x + e[5] * y + e[9] * z + e[13]; bz = e[2] * x + e[6] * y + e[10] * z + e[14];
        q = (I ? I[t + 2] : t + 2) * w; x = A[q]; y = A[q + 1]; z = A[q + 2]; cx = e[0] * x + e[4] * y + e[8] * z + e[12]; cy = e[1] * x + e[5] * y + e[9] * z + e[13]; cz = e[2] * x + e[6] * y + e[10] * z + e[14];
        const m = Math.max(Math.abs(ax - bx), Math.abs(ay - by), Math.abs(az - bz), Math.abs(bx - cx), Math.abs(by - cy), Math.abs(bz - cz), Math.abs(cx - ax), Math.abs(cy - ay), Math.abs(cz - az)); put(ax, ay, az); if (m < C * 0.7) continue;
        const n = Math.min(40, Math.ceil(m / (C * 0.7))); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, s = 1 - u - v; put(ax * s + bx * u + cx * v, ay * s + by * u + cy * v, az * s + bz * u + cz * v); }
      } }
    for (const c of o.children) walk(c);
  };
  walk(pm.chassis); shapes.set(pm, (S = { lo, hi })); return S;
}

// along the ray, in the bike's own space: metres to the first cell that is filled. air: that much round it counts too
function machine(S, o, d, from, to, air) {
  const r = Math.round(air / C); for (let t = from; t < to; t += C * 0.7) { const x = o.x + d.x * t, j = Math.floor((o.y + d.y * t) / C), i = Math.floor((o.z + d.z * t - Z0) / C); if (i < -r || j < -r || i >= NZ + r || j >= NY + r) continue;
    if (!r) { const k = j * NZ + i; if (x > S.lo[k] - 0.02 && x < S.hi[k] + 0.02) return t; continue; }
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const I = i + a, J = j + b; if (a * a + b * b > r * r || I < 0 || J < 0 || I >= NZ || J >= NY) continue; const k = J * NZ + I; if (x > S.lo[k] - air && x < S.hi[k] + air) return t; } }
  return null;
}
// a line past a rod: how far apart, and how far along the line that is
function past(o, d, a, b) { // d has length 1
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, wx = o.x - a.x, wy = o.y - a.y, wz = o.z - a.z, uu = ux * ux + uy * uy + uz * uz || 1e-9, ud = ux * d.x + uy * d.y + uz * d.z, uw = ux * wx + uy * wy + uz * wz, dw = d.x * wx + d.y * wy + d.z * wz, den = uu - ud * ud;
  const s = Math.max(0, Math.min(1, den > 1e-9 ? (uw - ud * dw) / den : 0)), t = s * ud - dw; return [Math.hypot(wx + d.x * t - ux * s, wy + d.y * t - uy * s, wz + d.z * t - uz * s), t];
}

export const ready = (pm) => { shapeOf(pm); };

// the middle of the chest, where the rider is now
export const chest = (pm, at, out) => { pm.rider.group.updateWorldMatrix(true, false); out.copy(pm.rider.bones.spine_03.position).applyMatrix4(pm.rider.group.matrixWorld); out.x += at.x - pm.group.position.x; out.y += at.y - pm.group.position.y; out.z += at.z - pm.group.position.z; return out; };

// at: where the rider is now (the picture of them is a frame behind). fat: 1, or more when everything is small.
// ball: metres to the rider by the old and generous measure, null when it went wide of that as well.
// Gives { zone: 'rider' | 'bike', t } or null
export function landsOn(pm, at, origin, dir, ball, fat = 1) {
  const g = pm.group, R = pm.rider, B = R.bones; pm.chassis.updateWorldMatrix(true, false); R.group.updateWorldMatrix(false, false);
  _o.set(origin.x + g.position.x - at.x, origin.y + g.position.y - at.y, origin.z + g.position.z - at.z); const mid = _a.set(g.position.x, g.position.y + 0.8, g.position.z).sub(_o).dot(dir);
  _m.copy(R.group.matrixWorld).invert(); const o = _b.copy(_o).applyMatrix4(_m), d = _d.copy(dir).transformDirection(_m); let body = null, gap = 9, gt = 0;
  const rod = (p, q, r) => { const [w, t] = past(o, d, p, q); if (t < 0) return; if (w < r) { const f = t - Math.sqrt(r * r - w * w); if (body === null || f < body) body = f; } if (w - r < gap) { gap = w - r; gt = t; } };
  for (const [p, q, r] of RODS) rod(B[p].position, B[q].position, r); for (const [p, u, v, r] of ENDS) rod(_h.set(...u).applyQuaternion(B[p].quaternion).add(B[p].position), _k.set(...v).applyQuaternion(B[p].quaternion).add(B[p].position), r);
  _n.copy(pm.chassis.matrixWorld).invert(); o.copy(_o).applyMatrix4(_n); d.copy(dir).transformDirection(_n); const S = shapeOf(pm), from = Math.max(0, mid - MAX), to = mid + MAX, metal = machine(S, o, d, from, to, 0);
  if (body !== null && (metal === null || body < metal + 0.07)) return { zone: 'rider', t: body }; if (metal !== null) return { zone: 'bike', t: metal };
  const near = machine(S, o, d, from, to, Math.min(0.3, 0.15 * fat)); if (near !== null && !(gap < (ball !== null ? 0.2 : 0.05) * fat)) return { zone: 'bike', t: near }; // past them, but only just
  if (ball !== null) return { zone: 'rider', t: gap < 0.5 ? gt : ball }; return near !== null ? { zone: 'rider', t: gt } : null;
}
