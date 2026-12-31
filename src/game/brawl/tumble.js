// ---------------------------------------------------------------------------
// Solid pieces that fall: a body on its joints, or what is left of one. Every
// piece has a weight, a size and the points it can touch the ground with, so it
// bumps, rolls over its own corners and ends up lying ON the ground. Joints hold
// two pieces together at one place and only bend as far as they should; taking a
// joint out is all it takes for something to come off. Numbers only, no pictures:
// it runs in node as well (.finish-run.mjs).
//
//   const t = new Tumble({ parts, joints, posts, inside })
//     part    { m, box: [x, y, z] half sizes, pts: [x, y, z, ...] corners, all in metres round its own
//               middle; p: [x, y, z], q: [x, y, z, w] where it is; bounce, grip }
//     joint   { a, b, pa, pb: the place in either of them, lo, hi: how far it turns (a rotation as three
//               numbers, in a's own axes), tone: how hard it holds the pose it had, per second }
//     posts   [x, z, radius, height] things in the way. inside(x, z): false where there is a wall
//   t.push(part, [vx, vy, vz], [wx, wy, wz])   t.kick(part, at, [x, y, z] metres a second it would give the whole piece)
//   t.cut(joint)    t.step(dt)    t.still: nothing moves any more, and then step() costs nothing
//   t.tilt = { part, x, z, rate }  what stands on its end goes over that way
//   t.awake = true  it may not come to rest yet, however still it is
//   t.hits          what came down since you last looked: { part, v, x, z }. Empty it yourself
// Solved the way of position based dynamics: many small steps, each put right where it went wrong.
// ---------------------------------------------------------------------------
const G = 9.81, H = 1 / 260, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const rot = (q, x, y, z, o) => { const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[0] = x + w * tx + (b * tz - c * ty); o[1] = y + w * ty + (c * tx - a * tz); o[2] = z + w * tz + (a * ty - b * tx); return o; };
export const back = (q, x, y, z, o) => { const [a, b, c, w] = q, tx = 2 * (c * y - b * z), ty = 2 * (a * z - c * x), tz = 2 * (b * x - a * y); o[0] = x + w * tx - (b * tz - c * ty); o[1] = y + w * ty - (c * tx - a * tz); o[2] = z + w * tz - (a * ty - b * tx); return o; };
const norm = (q) => { const l = 1 / (Math.hypot(q[0], q[1], q[2], q[3]) || 1); q[0] *= l; q[1] *= l; q[2] *= l; q[3] *= l; };
// q turned by a small way given in the world
const turn = (q, x, y, z) => { const [a, b, c, w] = q; q[0] += 0.5 * (x * w + y * c - z * b); q[1] += 0.5 * (y * w + z * a - x * c); q[2] += 0.5 * (z * w + x * b - y * a); q[3] -= 0.5 * (x * a + y * b + z * c); norm(q); };
export const between = (a, b, o) => { const [x, y, z, w] = a, [p, q, r, s] = b; o[0] = w * p - x * s - y * r + z * q; o[1] = w * q - y * s - z * p + x * r; o[2] = w * r - z * s - x * q + y * p; o[3] = w * s + x * p + y * q + z * r; return o; }; // from a to b, in a's axes
export const mul = (a, b, o = [0, 0, 0, 0]) => { const [x, y, z, w] = a, [p, q, r, s] = b; o[0] = w * p + x * s + y * r - z * q; o[1] = w * q + y * s + z * p - x * r; o[2] = w * r + z * s + x * q - y * p; o[3] = w * s - x * p - y * q - z * r; return o; };
export const asTurn = (q, o) => { const s = q[3] < 0 ? -1 : 1, l = Math.hypot(q[0], q[1], q[2]), k = l < 1e-6 ? 2 * s : (2 * Math.atan2(l, q[3] * s) * s) / l; o[0] = q[0] * k; o[1] = q[1] * k; o[2] = q[2] * k; return o; };
const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], D = [0, 0, 0], Q = [0, 0, 0, 0], R = [0, 0, 0], S = [0, 0, 0], P = [0, 0, 0], BACK = 1.5;

export class Tumble {
  constructor({ parts, joints = [], posts = [], inside = null, soft = 0 }) {
    this.parts = parts; this.joints = joints; this.posts = posts; this.inside = inside; this.still = false; this.t = 0; this.quiet = 0; this.awake = false; this.rest = this.age = 0; this.hits = []; this.fall = 1; this.thick = soft; // fall: how much of the ground's pull there is. thick: as if everything went through mud
    for (const p of parts) { const [x, y, z] = p.box, m = p.m; p.im = 1 / m; p.ii = [3 / (m * (y * y + z * z)), 3 / (m * (x * x + z * z)), 3 / (m * (x * x + y * y))]; const L = [x, y, z], g = L.indexOf(Math.max(x, y, z)), o = L.filter((_, i) => i !== g); p.long = L[g] > 1.7 * Math.max(...o) ? g : null; p.r = Math.max(0.03, [x, y, z].sort((a, b) => a - b)[1] * 0.8); p.v = [0, 0, 0]; p.w = [0, 0, 0]; p.p0 = [...p.p]; p.q0 = [...p.q]; p.bounce ??= 0.18; p.grip ??= 0.75; p.on = 0; p.air = 9; p.group = 0; }
    for (const j of joints) { j.pose = between(parts[j.a].q, parts[j.b].q, [0, 0, 0, 0]); j.pose = asTurn(j.pose, [0, 0, 0]); j.tone ??= 0; } this.group();
  }
  group() { const P = this.parts; P.forEach((p, i) => { p.group = i; }); let more = true; while (more) { more = false; for (const j of this.joints) { const a = P[j.a], b = P[j.b], g = Math.min(a.group, b.group); if (a.group !== g || b.group !== g) { a.group = b.group = g; more = true; } } } }
  cut(j) { const i = typeof j === 'number' ? j : this.joints.indexOf(j); if (i < 0) return; this.joints.splice(i, 1); this.group(); this.wake(); }
  wake() { this.still = false; this.quiet = this.rest = this.age = 0; }
  push(p, v, w) { for (let i = 0; i < 3; i++) { p.v[i] += v[i]; if (w) p.w[i] += w[i]; } this.wake(); }
  // at a place in the world
  kick(p, at, d) { const [x, y, z] = [at[0] - p.p[0], at[1] - p.p[1], at[2] - p.p[2]]; for (let i = 0; i < 3; i++) p.v[i] += d[i]; this.spin(p, (y * d[2] - z * d[1]) * p.m, (z * d[0] - x * d[2]) * p.m, (x * d[1] - y * d[0]) * p.m, C); p.w[0] += C[0]; p.w[1] += C[1]; p.w[2] += C[2]; this.wake(); }
  // a turning push x, y, z in the world -> how much it turns this one
  spin(p, x, y, z, o) { back(p.q, x, y, z, o); return rot(p.q, o[0] * p.ii[0], o[1] * p.ii[1], o[2] * p.ii[2], o); }
  // how easily p moves along n at an arm r
  ease(p, r, n) { const x = r[1] * n[2] - r[2] * n[1], y = r[2] * n[0] - r[0] * n[2], z = r[0] * n[1] - r[1] * n[0]; back(p.q, x, y, z, C); return p.im + C[0] * C[0] * p.ii[0] + C[1] * C[1] * p.ii[1] + C[2] * C[2] * p.ii[2]; }
  shift(p, r, n, l) { p.p[0] += n[0] * l * p.im; p.p[1] += n[1] * l * p.im; p.p[2] += n[2] * l * p.im; this.spin(p, (r[1] * n[2] - r[2] * n[1]) * l, (r[2] * n[0] - r[0] * n[2]) * l, (r[0] * n[1] - r[1] * n[0]) * l, C); turn(p.q, C[0], C[1], C[2]); }

  step(dt) {
    if (this.still || dt <= 0) return; const n = Math.max(1, Math.ceil(dt / H)), h = dt / n; for (let i = 0; i < n && !this.still; i++) this.tick(h, i === 0);
  }
  tick(h, wide) {
    const { parts, joints } = this; this.toned = joints.some((j) => j.tone > 1.5); this.t += h; this.age += h; const mud = this.thick + Math.max(0, this.rest - 0.8) * 5 + (this.awake ? 0 : Math.max(0, this.age - 2.6) * 3), slow = Math.exp(-h * (0.05 + mud)), calm = Math.exp(-h * (0.5 + mud * 2)); // rest: how long nothing has moved much. What still leans then comes to a stop and does not tremble
    const E = this.power(this.E0 ||= new Float64Array(parts.length)); for (let i = 0; i < E.length; i++) E[i] += this.age < 3.2 ? 0.2 : 0;
    for (const p of parts) {
      for (let i = 0; i < 3; i++) { p.p0[i] = p.p[i]; p.q0[i] = p.q[i]; } p.q0[3] = p.q[3]; p.v[1] -= G * this.fall * h; for (let i = 0; i < 3; i++) { p.v[i] *= slow; p.w[i] = clamp(p.w[i] * calm, -40, 40); p.p[i] += p.v[i] * h; } p.vy = p.v[1]; p.wx = p.w[0]; p.wz = p.w[2]; turn(p.q, p.w[0] * h, p.w[1] * h, p.w[2] * h);
    }
    if (this.tilt) this.tips(h); for (let k = 0; k < 2; k++) for (const j of joints) this.hold(j, h);
    if (wide) this.apart(); this.way();
    for (const p of parts) { this.land(p); if (p.long != null && this.age > 0.8 && this.age < 3.2) this.topple(p); }
    for (const p of parts) { for (let i = 0; i < 3; i++) p.v[i] = (p.p[i] - p.p0[i]) / h; between(p.q0, p.q, Q); const s = (Q[3] < 0 ? -2 : 2) / h; rot(p.q0, Q[0] * s, Q[1] * s, Q[2] * s, p.w); }
    // what it does when it has touched: the way up is its own bounce, not what pushing it out of the ground gave it
    let most = 0; for (const p of parts) {
      if (p.on) { const r = p.touch, down = p.vy + p.wz * r[0] - p.wx * r[2], v = p.v[1] + p.w[2] * r[0] - p.w[0] * r[2], want = down < -0.7 ? -p.bounce * down : 0; if (v > want) { const w = this.ease(p, r, UP), l = (want - v) / w; p.v[1] += l * p.im; this.spin(p, -r[2] * l, 0, r[0] * l, C); for (let i = 0; i < 3; i++) p.w[i] += C[i]; }
        if (p.air > 0.09 && down < -0.9) this.hits.push({ part: p, v: -down, x: p.p[0] + r[0], z: p.p[2] + r[2] }); p.air = 0; const f = Math.exp(-h * (p.on > 2 ? 9 : 3)); p.w[0] *= f; p.w[1] *= f; p.w[2] *= f; } else p.air += h;
      most = Math.max(most, Math.hypot(...p.v) + Math.hypot(...p.w) * 0.12);
    }
    this.tame(E);
    for (const j of joints) if (j.tone >= 0) { const a = parts[j.a], b = parts[j.b], f = 1 - Math.exp(-h * (4 + Math.min(30, j.tone))); for (let i = 0; i < 3; i++) { const d = b.w[i] - a.w[i], q = d * f, wa = a.ii[1], wb = b.ii[1], s = wa + wb; a.w[i] += (q * wa) / s; b.w[i] -= (q * wb) / s; } } // flesh gives, it does not swing for ever
    this.rest = most > 1.4 ? 0 : most > 0.6 ? Math.max(0, this.rest - h * 0.5) : this.rest + h;
    // it lies still when nothing has gone anywhere for a while: joints that lean on each other always tremble a little
    if (!this.was) this.was = parts.map(() => [0, 0, 0, 0, 0, 0, 0]); const lax = 1 + Math.max(0, this.age - 2.4) * 2; let moved = most > 0.9; for (let i = 0; i < parts.length && !moved; i++) { const p = parts[i], o = this.was[i]; moved = Math.abs(p.p[0] - o[0]) + Math.abs(p.p[1] - o[1]) + Math.abs(p.p[2] - o[2]) > 0.012 * lax || 1 - Math.abs(p.q[0] * o[3] + p.q[1] * o[4] + p.q[2] * o[5] + p.q[3] * o[6]) > 0.0004 * lax * lax; }
    if (moved || !this.quiet) { parts.forEach((p, i) => { const o = this.was[i]; for (let k = 0; k < 3; k++) o[k] = p.p[k]; for (let k = 0; k < 4; k++) o[3 + k] = p.q[k]; }); this.quiet = 1e-6; } else this.quiet += h;
    if ((this.quiet > 0.3 && parts.some((p) => p.on) && !this.awake) || this.t > 12) { this.still = true; for (const p of parts) { p.v.fill(0); p.w.fill(0); } }
  }
  // nobody gets up again by themselves. Holding joints together and pushing things out of the ground hands out speed for
  // nothing now and then, so what hangs together never leaves a step with more in it than it came in with
  power(o, only = false) { o.fill(0); const g = only ? 0 : G * this.fall; for (const p of this.parts) { back(p.q, p.w[0], p.w[1], p.w[2], C); o[p.group] += p.m * (0.5 * (p.v[0] * p.v[0] + p.v[1] * p.v[1] + p.v[2] * p.v[2]) + g * p.p[1]) + 0.5 * ((C[0] * C[0]) / p.ii[0] + (C[1] * C[1]) / p.ii[1] + (C[2] * C[2]) / p.ii[2]); } return o; }
  tame(E) { const n = this.power(this.E1 ||= new Float64Array(E.length)); let k = null; for (let i = 0; i < E.length; i++) if (n[i] > E[i] + 1e-4) { k ||= this.power(this.E2 ||= new Float64Array(E.length), true); } if (!k) return; const parts = this.parts; for (const p of parts) { const over = n[p.group] - E[p.group]; if (over <= 1e-4 || !this.joints.some((j) => parts[j.a].group === p.group)) continue; const s = Math.sqrt(Math.max(0, 1 - over / Math.max(1e-9, k[p.group]))); for (let i = 0; i < 3; i++) { p.v[i] *= s; p.w[i] *= s; } } }
  hold(j, h, place = false) { // place: only that they hang together
    const a = this.parts[j.a], b = this.parts[j.b]; rot(a.q, j.pa[0], j.pa[1], j.pa[2], A); rot(b.q, j.pb[0], j.pb[1], j.pb[2], B); const x = b.p[0] + B[0] - a.p[0] - A[0], y = b.p[1] + B[1] - a.p[1] - A[1], z = b.p[2] + B[2] - a.p[2] - A[2], l = Math.sqrt(x * x + y * y + z * z);
    if (l > 1e-6) { D[0] = x / l; D[1] = y / l; D[2] = z / l; const k = l / (this.ease(a, A, D) + this.ease(b, B, D)); this.shift(a, A, D, k); this.shift(b, B, D, -k); }
    if (place) return; asTurn(between(a.q, b.q, Q), R); let was = null; const f = j.tone > 0 ? 1 - Math.exp(-h * j.tone) : 0; let any = 0; for (let i = 0; i < 3; i++) { const q = clamp(R[i], j.lo[i], j.hi[i]), w = q + (j.pose[i] - q) * f; P[i] = (w - R[i]) * (w === q ? 0.35 : 1); if (q !== R[i]) { if (!was) { was = S; asTurn(between(a.q0, b.q0, Q), was); } const v = Math.abs(q - R[i]), more = Math.max(0, v - Math.abs(clamp(was[i], j.lo[i], j.hi[i]) - was[i])); P[i] = Math.sign(q - R[i]) * Math.min(v, more + BACK * h); } any += P[i] * P[i]; } if (any < 1e-12) return; // bent too far: it stops there at once, and comes back slowly. Coming back at once is what used to throw them into the air
    any = Math.sqrt(any); rot(a.q, P[0] / any, P[1] / any, P[2] / any, D); const ea = back(a.q, D[0], D[1], D[2], C) && C[0] * C[0] * a.ii[0] + C[1] * C[1] * a.ii[1] + C[2] * C[2] * a.ii[2], eb = back(b.q, D[0], D[1], D[2], C) && C[0] * C[0] * b.ii[0] + C[1] * C[1] * b.ii[1] + C[2] * C[2] * b.ii[2], k = any / (ea + eb), dx = D[0], dy = D[1], dz = D[2];
    this.spin(a, -dx * k, -dy * k, -dz * k, C); turn(a.q, C[0], C[1], C[2]); this.spin(b, dx * k, dy * k, dz * k, C); turn(b.q, C[0], C[1], C[2]);
  }
  // corners under the ground come up, and drag
  land(p) {
    p.on = 0; const T = (p.touch ||= [0, 0, 0]); T[0] = T[1] = T[2] = 0; if (p.p[1] > p.reach) return; const L = p.pts; for (let i = 0; i < L.length; i += 3) {
      rot(p.q, L[i], L[i + 1], L[i + 2], A); const y = p.p[1] + A[1]; if (y >= 0) { if (y < 0.004) { p.on++; T[0] += A[0]; T[1] += A[1]; T[2] += A[2]; } continue; } p.on++; T[0] += A[0]; T[1] += A[1]; T[2] += A[2]; const l = -y / this.ease(p, A, UP); this.shift(p, A, UP, l);
      rot(p.q, L[i], L[i + 1], L[i + 2], A); rot(p.q0, L[i], L[i + 1], L[i + 2], B); const x = p.p[0] + A[0] - p.p0[0] - B[0], z = p.p[2] + A[2] - p.p0[2] - B[2], s = Math.sqrt(x * x + z * z); if (s < 1e-7) continue; D[0] = -x / s; D[1] = 0; D[2] = -z / s; this.shift(p, A, D, Math.min(s / this.ease(p, A, D), l * p.grip)); }
    if (p.on) { T[0] /= p.on; T[1] /= p.on; T[2] /= p.on; }
  }
  // a leg that has come off does not stay standing on its boot, and nothing else stays on its end either
  topple(p) { if (this.toned) return; rot(p.q, p.long === 0 ? 1 : 0, p.long === 1 ? 1 : 0, p.long === 2 ? 1 : 0, A); const u = Math.abs(A[1]); if (u < 0.45) return; const s = Math.sign(A[1]); let x = A[0] * s, z = A[2] * s, l = Math.hypot(x, z); if (l < 0.02) { x = 1; z = 0.4; l = 1.077; } const k = 0.0004 * u; turn(p.q, (z / l) * k, 0, (-x / l) * k); this.E0[p.group] += 0.03; }
  // t.tilt = { part, x, z, rate }: that one stands on its end, and everything that hangs on it goes over that way, round the corner it stands on, until its own
  // weight does the rest. Lifting it over the corner costs something, so tame() is told
  tips(h) { const { part: c, x, z, rate = 3 } = this.tilt; if (rot(c.q, 0, 1, 0, A)[1] < 0.4) { this.tilt = null; return; } let low = 9, at = 0; for (let i = 0; i < c.pts.length; i += 3) { rot(c.q, c.pts[i], c.pts[i + 1], c.pts[i + 2], A); const s = A[0] * x + A[2] * z; if (A[1] < low - 0.004 || (A[1] < low + 0.004 && s > at)) { low = Math.min(low, A[1]); at = s; } } if (c.p[1] + low > 0.03) return; const k = Math.max(0, rate - (c.w[0] * z - c.w[2] * x)) * h, px = c.p[0] + x * at, py = c.p[1] + low, pz = c.p[2] + z * at; for (const p of this.parts) if (p.group === c.group) { const s = (p.p[0] - px) * x + (p.p[2] - pz) * z, y = p.p[1] - py; p.p[0] += x * y * k; p.p[1] -= s * k; p.p[2] += z * y * k; turn(p.q, z * k, 0, -x * k); } this.E0[c.group] += 1.5; }
  // pieces that do not hang together do not lie inside one another either
  apart() { const L = this.parts; for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i], b = L[k]; if (a.group === b.group || (this.tilt && (a.group === this.tilt.part.group || b.group === this.tilt.part.group))) continue; const x = b.p[0] - a.p[0], y = b.p[1] - a.p[1], z = b.p[2] - a.p[2], r = (a.r + b.r) * 0.85, d = x * x + y * y + z * z; if (d >= r * r || d < 1e-8) continue; const l = Math.sqrt(d), c = (Math.min(0.012, (r - l) * 0.35) / l) / (a.im + b.im); a.p[0] -= x * c * a.im; a.p[1] -= y * c * a.im * 0.3; a.p[2] -= z * c * a.im; b.p[0] += x * c * b.im; b.p[1] += y * c * b.im * 0.3; b.p[2] += z * c * b.im; } }
  way() { for (const p of this.parts) { for (const [x, z, r, high] of this.posts) { if (p.p[1] - p.r > high) continue; const dx = p.p[0] - x, dz = p.p[2] - z, d = Math.hypot(dx, dz), m = r + p.r * 0.8; if (d < m && d > 1e-4) { const c = Math.min(0.006, m - d) / d; p.p[0] += dx * c; p.p[2] += dz * c; } } if (this.inside && !this.inside(p.p[0], p.p[2])) { p.p[0] = p.p0[0]; p.p[2] = p.p0[2]; } } }
}
const UP = [0, 1, 0];

// the corners that matter out of many, and how far out they are: L is x, y, z, ... round the middle of the piece
const WAYS = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) WAYS.push([x, y, z]);
export function corners(each, half = 0) { // each(fn(x, y, z)) goes over all of them. half: they are cubes, and this is half of one
  const far = new Float64Array(26).fill(-1e9), at = new Float64Array(78); each((x, y, z) => { for (let i = 0; i < 26; i++) { const w = WAYS[i], d = x * w[0] + y * w[1] + z * w[2]; if (d > far[i]) { far[i] = d; at[i * 3] = x; at[i * 3 + 1] = y; at[i * 3 + 2] = z; } } });
  const o = [], seen = new Set(); for (let i = 0; i < 26; i++) { if (far[i] < -1e8) continue; for (let a = 0; a < 3; a++) at[i * 3 + a] += Math.sign(WAYS[i][a]) * half; const k = `${Math.round(at[i * 3] * 200)},${Math.round(at[i * 3 + 1] * 200)},${Math.round(at[i * 3 + 2] * 200)}`; if (seen.has(k)) continue; seen.add(k); o.push(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]); } return o;
}
export const reachOf = (pts) => { let m = 0; for (let i = 0; i < pts.length; i += 3) m = Math.max(m, Math.hypot(pts[i], pts[i + 1], pts[i + 2])); return m + 0.01; };
