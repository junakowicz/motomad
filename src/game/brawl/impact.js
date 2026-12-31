// ---------------------------------------------------------------------------
// What a hit does to a body that stays up. A body is some weights on joints, held
// in its pose by muscles. A shot is a push at one place, and everything else
// follows from where that place is: in the shoulder it turns them round, in the
// head it throws the head back, low in the belly it takes the hips away from under
// the chest. The muscles go slack for a moment, and then they catch it.
// Numbers only, no pictures: it runs in node as well (.impact-run.mjs).
//
//   const g = new Give([{ m, c, at, up, dir, long, thin, w, z, most }, ...])
//        m kg, c: its middle, at: the joint it hangs on, up: number of what it hangs on (the first: -1)
//        dir, long, thin: which way it is long, how long, how thick (half), for how hard it is to turn
//        w: how fast the muscles bring it back (rad/s), z: how much that is braked (1: no swinging)
//        most: how far it can turn. hinge: the only way it turns (an elbow)
//   g.hit(i, p, [x, y, z])    a push in kg m/s, at p on number i
//   g.step(dt)                g.on: false once it is all over, and then it costs nothing
//   g.t                       how far the hips are off, in metres, from where the feet have them (balance.js)
//   g.jolt = [x, y, z]        what they stand on speeds up or stops, in m/s2: everything above it swings on
//   g.N[i].goal = [x, y, z]   the muscles do not hold this one straight, they hold it turned like that
//   g.turn(i, o)              how number i is turned against what it hangs on: x, y, z as one turning
// All places and ways in the axes of whoever it is. The pose may change from one
// hit to the next: fill in c, at, dir (and hinge) again and call g.weigh().
// ---------------------------------------------------------------------------
const H = 1 / 120, G = 9.81, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Give {
  constructor(nodes, { stand = [5.2, 9.5, 0.85] } = {}) { // stand: how fast they are back over their feet to the side, and up and down, and how much that is braked
    this.N = nodes; const n = (this.n = 3 + nodes.length * 3); this.q = new Float64Array(n); this.v = new Float64Array(n); this.f = new Float64Array(n); this.r = new Float64Array(n); this.M = new Float64Array(n * n); this.A = new Float64Array(n * n); this.stand = stand; this.jolt = [0, 0, 0]; this.on = false; this.acc = 0;
    nodes.forEach((b, i) => { b.i = i; b.chain = []; for (let k = i; k >= 0; k = nodes[k].up) b.chain.push(k); b.slack = 0; b.late = 0; b.goal = [0, 0, 0]; }); this.legs = []; // legs: [{ at, lost }], what does not hold them up at the moment
  }
  get t() { return this.q; }
  // how hard everything is to move from where it is now
  weigh() {
    const { N, n, M } = this; M.fill(0); this.kg = 0; const put = (a, b, v) => { M[a * n + b] += v; };
    for (const b of N) {
      const m = b.m, [dx, dy, dz] = b.dir || [0, 1, 0], d = [dx, dy, dz], across = m * ((b.long * b.long) / 12 + (b.thin * b.thin) / 4), along = (m * b.thin * b.thin) / 2, R = b.chain.map((j) => [b.c[0] - N[j].at[0], b.c[1] - N[j].at[1], b.c[2] - N[j].at[2]]); this.kg += m; for (let i = 0; i < 3; i++) put(i, i, m);
      b.chain.forEach((j, a) => {
        const J = 3 + j * 3, r = R[a]; // turning about j moves the middle by turn x r
        put(0, J + 1, m * r[2]); put(0, J + 2, -m * r[1]); put(1, J, -m * r[2]); put(1, J + 2, m * r[0]); put(2, J, m * r[1]); put(2, J + 1, -m * r[0]);
        b.chain.forEach((k, e) => { const K = 3 + k * 3, s = R[e], dot = r[0] * s[0] + r[1] * s[1] + r[2] * s[2]; for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) put(J + x, K + y, m * ((x === y ? dot : 0) - s[x] * r[y]) + (x === y ? across : 0) + (along - across) * d[x] * d[y]); });
      });
    }
    for (let a = 0; a < 3; a++) for (let b = 3; b < n; b++) M[b * n + a] = M[a * n + b]; return this;
  }
  // A x = r for a table that is the same both ways round. The answer is left in r
  solve(A, r) {
    const n = this.n; for (let j = 0; j < n; j++) { let s = A[j * n + j]; for (let k = 0; k < j; k++) s -= A[j * n + k] * A[j * n + k]; const d = (A[j * n + j] = Math.sqrt(Math.max(1e-9, s))); for (let i = j + 1; i < n; i++) { let q = A[i * n + j]; for (let k = 0; k < j; k++) q -= A[i * n + k] * A[j * n + k]; A[i * n + j] = q / d; } }
    for (let i = 0; i < n; i++) { let s = r[i]; for (let k = 0; k < i; k++) s -= A[i * n + k] * r[k]; r[i] = s / A[i * n + i]; } for (let i = n - 1; i >= 0; i--) { let s = r[i]; for (let k = i + 1; k < n; k++) s -= A[k * n + i] * r[k]; r[i] = s / A[i * n + i]; } return r;
  }
  hit(i, p, [x, y, z], slack = 1) {
    const { N, r, v } = this; r.fill(0); r[0] = x; r[1] = y; r[2] = z; for (const j of N[i].chain) { const a = p[0] - N[j].at[0], b = p[1] - N[j].at[1], c = p[2] - N[j].at[2], J = 3 + j * 3; r[J] = b * z - c * y; r[J + 1] = c * x - a * z; r[J + 2] = a * y - b * x; }
    this.A.set(this.M); for (const b of N) if (b.hinge) this.only(b, 3e3); this.solve(this.A, r); for (let k = 0; k < r.length; k++) v[k] += r[k];
    const l = Math.hypot(v[0], v[1], v[2]); if (l > 3.4) for (let k = 0; k < 3; k++) v[k] *= 3.4 / l; for (const b of N) { const J = 3 + b.i * 3, w = Math.hypot(v[J], v[J + 1], v[J + 2]), top = b.fast || 15; if (w > top) for (let k = 0; k < 3; k++) v[J + k] *= top / w; }
    for (const b of N) { const near = b.i === i ? 1 : b.up === i || N[i].up === b.i ? 0.7 : 0.35; b.slack = Math.max(b.slack, near * slack); b.late = 0.07; } this.on = true; // the muscles find out a little later
  }
  // an elbow. back: and if it is off that way all the same, because the arm was turned since, it goes back
  only(b, k, back = 0) { const n = this.n, J = 3 + b.i * 3, h = b.hinge, D = (this.M[J * n + J] + this.M[(J + 1) * n + J + 1] + this.M[(J + 2) * n + J + 2]) / 3; for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) { const e = D * k * ((x === y ? 1 : 0) - h[x] * h[y]); this.A[(J + x) * n + J + y] += e; if (back) this.r[J + x] -= e * back * this.q[J + y]; } }
  // a leg that does not carry them for a while. at: where it hangs on them, k: how much of it is gone, s: for how long
  lame(at, k, s) { this.legs.push({ at: [...at], k, s, t: 0 }); this.on = true; }

  step(dt) { if (!this.on) return; this.acc = Math.min(0.1, this.acc + dt); while (this.acc >= H && this.on) { this.acc -= H; this.tick(); } }
  tick() {
    const { N, n, M, A, q, v, f, r, stand, jolt } = this; f.fill(0); A.set(M); const all = this.kg;
    for (const L of this.legs) { L.t += H; const k = L.k * Math.min(1, L.t / 0.05) * Math.max(0, 1 - Math.max(0, L.t - L.s) / 0.25), F = -G * all * 0.5 * k, x = L.at[0] - N[0].at[0], z = L.at[2] - N[0].at[2]; f[1] += F; f[3] += -z * F; f[5] += x * F * 0.6; } if (this.legs.length) this.legs = this.legs.filter((L) => L.t < L.s + 0.25);
    if (jolt[0] || jolt[1] || jolt[2]) for (const b of N) { const x = -b.m * jolt[0], y = -b.m * jolt[1], z = -b.m * jolt[2]; f[0] += x; f[1] += y; f[2] += z; for (const j of b.chain) { const a = b.c[0] - N[j].at[0], e = b.c[1] - N[j].at[1], c = b.c[2] - N[j].at[2], J = 3 + j * 3; f[J] += e * z - c * y; f[J + 1] += c * x - a * z; f[J + 2] += a * y - e * x; } }
    for (let i = 0; i < 3; i++) { const w = i === 1 ? stand[1] : stand[0], K = all * w * w, C = 2 * all * w * stand[2], F = f[i] - K * q[i]; A[i * n + i] += H * C + H * H * K; r[i] = H * F; }
    for (const b of N) {
      const J = 3 + b.i * 3; if (b.late > 0) b.late -= H; else b.slack *= Math.exp(-H * 6.5); const w = b.w * (1 - 0.72 * b.slack), kk = w * w, cc = 2 * b.z * b.w * (1 - 0.45 * b.slack); // the further it is bent, the harder it is held: nothing turns further than it goes
      const far = Math.hypot(q[J], q[J + 1], q[J + 2]) / b.most, hard = 1 + Math.max(0, far - 0.55) ** 2 * 26; for (let x = 0; x < 3; x++) { let s = 0; for (let y = 0; y < 3; y++) { const D = M[(J + x) * n + J + y]; A[(J + x) * n + J + y] += D * (H * cc + H * H * kk * hard); s += D * (q[J + y] - b.goal[y]); } r[J + x] = H * (f[J + x] - kk * hard * s); } if (b.hinge) this.only(b, 60, 12);
    }
    for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < n; k++) s += M[i * n + k] * v[k]; r[i] += s; } this.solve(A, r); let much = 0, fast = 0; for (let i = 0; i < n; i++) { v[i] = r[i]; q[i] += H * r[i]; const k = i < 3 ? 1 : 0.35; much = Math.max(much, Math.abs(q[i]) * k); fast = Math.max(fast, Math.abs(r[i]) * k); }
    if (much < 0.0012 && fast < 0.01 && !this.legs.length && !jolt[0] && !jolt[2]) this.stop(); // with a goal it is never that little
  }
  stop() { this.on = false; this.q.fill(0); this.v.fill(0); this.legs = []; this.jolt.fill(0); this.acc = 0; for (const b of this.N) { b.slack = b.late = 0; b.goal.fill(0); } }
  // never quite as far as it goes, however hard it was
  turn(i, o) { const J = 3 + i * 3, q = this.q, l = Math.hypot(q[J], q[J + 1], q[J + 2]), m = this.N[i].most, k = l < 1e-6 ? 1 : (m * Math.tanh(l / m)) / l; o[0] = q[J] * k; o[1] = q[J + 1] * k; o[2] = q[J + 2] * k; return o; }
  // how fast the place p on number i goes at the moment
  speed(i, p, o = [0, 0, 0]) { const { N, v } = this; o[0] = v[0]; o[1] = v[1]; o[2] = v[2]; for (const j of N[i].chain) { const a = p[0] - N[j].at[0], b = p[1] - N[j].at[1], c = p[2] - N[j].at[2], J = 3 + j * 3; o[0] += v[J + 1] * c - v[J + 2] * b; o[1] += v[J + 2] * a - v[J] * c; o[2] += v[J] * b - v[J + 1] * a; } return o; }
}

// ---- how hard. In kg m/s, a good deal more than there is in a real bullet: seen from up here nobody would notice that. What counts is
// what is more than what. A bullet goes through a thin part and takes most of its push along
export const PUSH = { pistol: 84, smg: 42, scatter: 170, rail: 145, thumper: 185, boom: 200, iron: 112, sledge: 165, teeth: 54, claw: 98 };
export const TAKES = { head: 0.36, arm: 0.42, fore: 0.3, leg: 0.8, hips: 1, chest: 1 };
export const tune = { force: 1 }; // the sandbox turns this up and down
export function pushOf({ base = 'pistol', how = 'shot', beast = null, scale = 1, heavy = false, kg = 0, lvl = 1, crit = false, held = false } = {}) {
  const k = how === 'blast' ? PUSH.boom : how === 'swing' ? (beast ? (beast === 'scorpion' ? PUSH.claw : PUSH.teeth) * Math.min(2, scale) : kg || (heavy ? PUSH.sledge : PUSH.iron)) : PUSH[base] || PUSH.pistol; return k * (1 + 0.05 * (lvl - 1)) * (crit ? 1.2 : 1) * (held ? 0.8 : 1) * tune.force;
}
