// ---------------------------------------------------------------------------
// The best line through a road: of all the ways from start to finish between its
// two edges, the one that bends least. Wide before a bend, to the inside in the
// middle of it, wide again on the way out. A bend ridden like that is a rounder
// bend, and a rounder bend can be ridden faster. Whoever rides well on their own
// finds it by themselves; the rivals have to be told where it is (ai.js).
//
// It is worked out once per road, and lands on the samples of the track:
//   sm.lo   where it lies, metres from the middle (+ = left, as everywhere)
//   sm.ld   how fast it gets across: metres to the left for every metre of road
//   sm.lk   how much it bends there (the sign of sm.curv)
// ---------------------------------------------------------------------------
const EDGE = 1.5;             // as near to the edge as a rival rides (ai.js)
const PIER = 2.7;             // and as near to a pillar between two lanes (portal.js)
const STEPS = [16, 8, 4, 2, 1], ROUNDS = 90, SMOOTH = 30; // coarse first: a long bend is found in a few rounds, and the fine ones only smooth it
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function bestLine(t) {
  if (t.lined === (t.islands || 0)) return t; t.lined = t.islands || 0;
  const S = t.samples, N = S.length, hw = Math.max(0, t.halfWidth - EDGE), o = new Float64Array(N);
  for (const D of STEPS) {
    const at = []; for (let i = 0; i < N; i += D) at.push(i); const n = at.length, q = at.map((i) => o[i]), lo = new Float64Array(n).fill(-hw), hi = new Float64Array(n).fill(hw);
    for (const w of t.islands || []) for (let j = 0; j < n; j++) { const s = S[at[j]].s; if (s > w.a - 14 && s < w.b + 5) { const mid = o[Math.min(N - 1, Math.round((w.a + w.b) / 2 / t.ds))]; if (mid < 0) hi[j] = -PIER; else lo[j] = PIER; q[j] = clamp(q[j], lo[j], hi[j]); } }
    const x = new Float64Array(n), z = new Float64Array(n), put = (j) => { const p = S[at[j]]; x[j] = p.x + p.nx * q[j]; z[j] = p.z + p.nz * q[j]; }; for (let j = 0; j < n; j++) put(j);
    for (let r = 0; r < ROUNDS; r++) for (let j = 1; j < n - 1; j++) { // where this point has to lie for the three bends it is part of to be smallest
      const p = S[at[j]], a2 = j > 1, b2 = j < n - 2; let g = -2 * ((x[j - 1] + x[j + 1] - 2 * p.x) * p.nx + (z[j - 1] + z[j + 1] - 2 * p.z) * p.nz), w = 4;
      if (a2) { g += (x[j - 2] - 2 * x[j - 1] + p.x) * p.nx + (z[j - 2] - 2 * z[j - 1] + p.z) * p.nz; w++; }
      if (b2) { g += (x[j + 2] - 2 * x[j + 1] + p.x) * p.nx + (z[j + 2] - 2 * z[j + 1] + p.z) * p.nz; w++; }
      q[j] = clamp(-g / w, lo[j], hi[j]); put(j);
    }
    for (let j = 0; j < n; j++) { const a = at[j], b = at[j + 1] ?? N; for (let i = a; i < b; i++) o[i] = j + 1 < n ? q[j] + (q[j + 1] - q[j]) * ((i - a) / D) : q[j]; }
  }
  for (let r = 0; r < SMOOTH; r++) { let was = o[0]; for (let i = 1; i < N - 1; i++) { const v = (was + 2 * o[i] + o[i + 1]) / 4; was = o[i]; o[i] = v; } } // no corners in it where one round of looking ended and the next began
  const k = new Float64Array(N), P = (i) => [S[i].x + S[i].nx * o[i], S[i].z + S[i].nz * o[i]];
  for (let i = 1; i < N - 1; i++) { const [ax, az] = P(i - 1), [bx, bz] = P(i), [cx, cz] = P(i + 1), ux = bx - ax, uz = bz - az, vx = cx - bx, vz = cz - bz, l = Math.hypot(ux, uz), m = Math.hypot(vx, vz); k[i] = (ux * vz - uz * vx) / (l * m) / ((l + m) / 2); }
  const b = new Float64Array(N); for (let i = 0; i < N; i++) { let a = 0; for (let j = -1; j <= 1; j++) a += k[clamp(i + j, 1, N - 2)]; S[i].lo = o[i]; b[i] = a / 3; S[i].ld = (o[clamp(i + 2, 0, N - 1)] - o[clamp(i - 2, 0, N - 1)]) / (4 * t.ds); }
  for (let i = 0; i < N; i++) { let p = b[i]; for (const j of [i - 2, i - 1, i + 1, i + 2]) { const q = b[clamp(j, 0, N - 1)]; if (Math.abs(q) > Math.abs(p)) p = q; } S[i].lk = p; } // the sharpest of what is around it: they look at the road every eight metres, and must not miss it
  return t;
}
