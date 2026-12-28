import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Parts that give. A bike is one mesh for what is bolted to the frame, one for
// what turns with the bars and one for what slides with the front wheel. The
// rocker of an old fork, its links and springs and every cable belong to two of
// them at once: their corners are moved a little when the fork works or the bars
// turn. No mesh of their own, no extra draw call. Any builder may use it.
//   rise   goes up with the wheel, as far as its weight says (0 stays, 1 all the way)
//   turn   turns with the bars, by its weight
//   swing  a lever on a pin: `pin` and `eye` are [y, z], and `to(c)` says where the
//          eye is once the wheel has come up by c metres
// ---------------------------------------------------------------------------

// give(R, 'S', (K) => K.add(...), { kind: 'rise' }, (v, x, y, z) => weight). `key`: which mesh the parts are made in
export function give(R, key, build, how, w = null) {
  const K = R[key], i = K.parts.length; build(K); const W = [];
  for (const g of K.parts.slice(i)) { const P = g.attributes.position; for (let v = 0; v < P.count; v++) W.push(w ? w(v, P.getX(v), P.getY(v), P.getZ(v)) : 1); }
  R.give.push({ key, i, n: K.parts.length - i, w: Float32Array.from(W), ...how });
}

// before the meshes are cast: where in them the parts will lie. Then, with the meshes, the function that bends them
export function limber(R) {
  const L = R.give.map((e) => { let from = 0; R[e.key].parts.forEach((g, i) => { if (i < e.i) from += g.attributes.position.count; }); return { ...e, from: from * 3, len: e.w.length * 3, was: 0 }; });
  return !L.length ? null : (mesh, { pivot, axis, slide }) => {
    for (const e of L) { e.mesh = mesh[e.key]; e.P = e.mesh.geometry.attributes.position; e.at = e.P.array.slice(e.from, e.from + e.len); e.how = HOW[e.kind](e, pivot, axis, slide); }
    const dirty = new Set();
    return (angle, c) => { // c: metres along the fork
      for (const e of L) {
        const m = e.kind === 'turn' ? angle : c; if (Math.abs(m - e.was) < (e.kind === 'turn' ? 0.0015 : 0.0002) || !e.mesh.layers.mask) continue; // nobody is looking at it
        e.was = m; e.how(m, e.P.array, e.from); dirty.add(e.P);
      }
      for (const P of dirty) { P.clearUpdateRanges(); for (const e of L) if (e.P === P) P.addUpdateRange(e.from, e.len); P.needsUpdate = true; } dirty.clear();
    };
  };
}

const HOW = {
  rise: ({ at, w, len }, pivot, axis, u) => (c, A, o) => { for (let i = 0, v = 0; i < len; i += 3, v++) { const k = c * w[v]; A[o + i] = at[i] + u.x * k; A[o + i + 1] = at[i + 1] + u.y * k; A[o + i + 2] = at[i + 2] + u.z * k; } },
  turn: ({ at, w, len }, p, axis) => { const x = axis.x, y = axis.y, z = axis.z; return (a, A, o) => { // Rodrigues, each corner by its own share of the angle
    for (let i = 0, v = 0; i < len; i += 3, v++) { const q = a * w[v], s = Math.sin(q), k = Math.cos(q), X = at[i] - p.x, Y = at[i + 1] - p.y, Z = at[i + 2] - p.z, d = (X * x + Y * y + Z * z) * (1 - k);
      A[o + i] = p.x + X * k + (y * Z - z * Y) * s + x * d; A[o + i + 1] = p.y + Y * k + (z * X - x * Z) * s + y * d; A[o + i + 2] = p.z + Z * k + (x * Y - y * X) * s + z * d; } }; },
  swing: ({ at, len, pin, eye, to }) => { const l = Math.hypot(eye[0] - pin[0], eye[1] - pin[1]), uy = (eye[0] - pin[0]) / l, uz = (eye[1] - pin[1]) / l; return (c, A, o) => { // turned about the pin, and as much longer as the round path differs from the straight one
    const e = to(c), m = Math.hypot(e[0] - pin[0], e[1] - pin[1]), vy = (e[0] - pin[0]) / m, vz = (e[1] - pin[1]) / m;
    for (let i = 0; i < len; i += 3) { const Y = at[i + 1] - pin[0], Z = at[i + 2] - pin[1]; let a = Y * uy + Z * uz; const b = Z * uy - Y * uz; a += Math.min(1, Math.max(0, a / l)) * (m - l); A[o + i] = at[i]; A[o + i + 1] = pin[0] + a * vy - b * vz; A[o + i + 2] = pin[1] + a * vz + b * vy; } }; },
};
