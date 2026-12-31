// ---------------------------------------------------------------------------
// Staying on your feet. Somebody who is pushed is a weight on two legs: it goes
// the way it was pushed, faster and faster, unless a foot gets under it. So for a
// tenth of a second nothing holds them, then they lean on whatever foot is down,
// and when that is not enough the other one goes where the weight will be by the
// time it lands. One step for a small push, two or three for a big one, and the
// last one is wide. Nobody is pulled back to where they stood: they stay where
// they have caught themselves until they walk home (struck.js).
// Numbers only, no pictures: it runs in node as well (.impact-run.mjs).
//
//   const b = new Balance({ hip })       hip: how high the middle of them is, in metres
//   b.start({ x, z, h, l: [x, z, yaw], r: [x, z, yaw] })   where the hips and the feet are, in the world. h: which way they look
//   b.push(vx, vz)                       faster by this much, in metres a second
//   b.sweep('l', vx, vz)                 that foot is knocked away from under them
//   b.step(dt, { x, z, h, most })        home, and how far from it they may end up
//   b.c, b.v      the hips        b.f.l, b.f.r  { x, z, yaw, lift, pitch, down }
//   b.late        how long it takes them until they do something about it, b.sink: how much lower they want to be
//   b.y           how far the knees have given, down is minus
//   b.lost        0..1 how much of their balance is gone, b.way: which way they are falling, in metres past the feet
//   b.steady      for how long they have been standing safely again      b.steps  how many it took
// ---------------------------------------------------------------------------
const H = 1 / 120, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SOLE = 0.06, LATE = 0.075, FALL = 0.74; // how far past the middle of a foot they can still lean on it; how long it takes until they notice; how fast they topple against a stiff pole of that height: knees and hips give
const foot = () => ({ x: 0, z: 0, yaw: 0, lift: 0, pitch: 0, down: true, t: 0, T: 0.24, sx: 0, sz: 0, sy: 0, tx: 0, tz: 0, high: 0, since: 9, hit: 0 });

export class Balance {
  constructor({ hip = 0.93 } = {}) { this.w = FALL * Math.sqrt(9.81 / hip); this.leg = hip; this.on = false; this.f = { l: foot(), r: foot() }; this.c = [0, 0]; this.v = [0, 0]; this.a = [0, 0]; this.p = [0, 0]; this.way = [0, 0]; this.y = this.vy = 0; this.lost = 0; this.steady = 0; this.steps = 0; this.last = ''; this.t = 9; this.acc = 0; this.down = []; this.sink = 0; this.late = LATE; }
  start({ x, z, h, l, r }) { for (const [f, q] of [[this.f.l, l], [this.f.r, r]]) Object.assign(f, foot(), { x: q[0], z: q[1], yaw: q[2] }); this.c[0] = x; this.c[1] = z; this.v[0] = this.v[1] = this.a[0] = this.a[1] = 0; this.p[0] = x; this.p[1] = z; this.h = h; this.y = this.vy = 0; this.lost = 0; this.way[0] = this.way[1] = 0; this.steady = 0; this.steps = 0; this.last = ''; this.t = 9; this.acc = 0; this.on = true; this.sink = 0; return this; }
  push(vx, vz) { this.v[0] += vx; this.v[1] += vz; const l = Math.hypot(...this.v); if (l > 3) { this.v[0] *= 3 / l; this.v[1] *= 3 / l; } this.t = Math.min(this.t, 0); if (this.steady > 0.05) this.steps = 0; this.steady = 0; }
  sweep(s, vx, vz) { const f = this.f[s]; const g = this.f[s === 'l' ? 'r' : 'l']; if (!f.down || !g.down) return; const C = Math.cos(this.h), n = Math.sin(this.h), sd = s === 'l' ? 1 : -1; let x = f.x + vx * 0.2, z = f.z + vz * 0.2; const miss = Math.max(0, 0.06 - ((x - g.x) * C - (z - g.z) * n) * sd); x += C * sd * miss; z -= n * sd * miss; /* not through the other one */ this.lifts(s, x, z, 0.26); f.swept = true; this.t = Math.min(this.t, 0); this.steady = 0; }
  stop() { this.on = false; this.v[0] = this.v[1] = 0; this.lost = 0; }
  lifts(s, x, z, T) { const f = this.f[s]; f.down = false; f.t = 0; f.T = T; f.sx = f.x; f.sz = f.z; f.sy = f.yaw; f.tx = x; f.tz = z; f.swept = false; f.high = 0.045 + Math.min(0.09, Math.hypot(x - f.x, z - f.z) * 0.14); this.last = s; this.steps++; }

  // the nearest place to (x, z) that the feet can push against
  hold(x, z, o, m = SOLE) {
    const { l, r } = this.f; let ax, az, bx, bz; if (l.down && r.down) { ax = l.x; az = l.z; bx = r.x; bz = r.z; } else { const f = l.down ? l : r; ax = bx = f.x; az = bz = f.z; }
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, u = L > 1e-6 ? clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1) : 0; o[0] = ax + dx * u; o[1] = az + dz * u; const ex = x - o[0], ez = z - o[1], e = Math.hypot(ex, ez), k = e > m ? m / e : 1; o[0] += ex * k; o[1] += ez * k; return Math.max(0, e - m); // -> how far it is out of reach
  }
  // where a foot would have to go, and what that costs
  aims(s, qx, qz, T) {
    const f = this.f[s], g = this.f[s === 'l' ? 'r' : 'l'], sd = s === 'l' ? 1 : -1, w = this.w, E = Math.exp(w * T), px = g.x + clamp(qx - g.x, -SOLE, SOLE), pz = g.z + clamp(qz - g.z, -SOLE, SOLE); let x = px + (qx - px) * E, z = pz + (qz - pz) * E; const c = Math.cos(this.h), n = Math.sin(this.h);
    const vx = x - g.x, vz = z - g.z, v = Math.hypot(vx, vz) || 1; x += (vx / v) * 0.1; z += (vz / v) * 0.1; // a bit further than that, or it would not stop them
    let lat = ((x - g.x) * c - (z - g.z) * n) * sd; const want = 0.17, miss = Math.max(0, want - lat); x += c * sd * miss; z += -n * sd * miss; // never across the other leg
    const far = Math.hypot(x - g.x, z - g.z), most = this.leg * 0.82; if (far > most) { x = g.x + ((x - g.x) * most) / far; z = g.z + ((z - g.z) * most) / far; }
    { const dx = x - this.hx, dz = z - this.hz, d = Math.hypot(dx, dz), R = this.most + 0.24; if (d > R) { x = this.hx + (dx * R) / d; z = this.hz + (dz * R) / d; } } lat = ((x - g.x) * c - (z - g.z) * n) * sd; if (lat < 0.14) { x += c * sd * (0.14 - lat); z -= n * sd * (0.14 - lat); } return { x, z, cost: Math.hypot(x - f.x, z - f.z) + Math.min(1, miss) * 1.2 + (this.last === s && this.steady < 0.3 ? 9 : 0) }; // one after the other
  }

  step(dt, { x, z, h, most = 0.62 }) { if (!this.on) return; this.hx = x; this.hz = z; this.h = h; this.most = most; this.acc = Math.min(0.1, this.acc + dt); while (this.acc >= H) { this.acc -= H; this.tick(); } }
  tick() {
    const { c, v, a, p, w, f } = this, L = f.l, R = f.r; this.t += H; const qx = c[0] + v[0] / w, qz = c[1] + v[1] / w, mx = (L.x + R.x) / 2, mz = (L.z + R.z) / 2, up = !L.down ? 'l' : !R.down ? 'r' : ''; // q: where they would have to put a foot down right now
    const o = this.o ||= [0, 0], out = this.hold(qx, qz, o, SOLE * 0.8); this.way[0] = qx - o[0]; this.way[1] = qz - o[1];
    if (this.t > this.late) { this.hold(qx + 1.1 * (qx - mx), qz + 1.1 * (qz - mz), p); } // before that they have not noticed yet
    a[0] = w * w * (c[0] - p[0]); a[1] = w * w * (c[1] - p[1]); const dx = c[0] - this.hx, dz = c[1] - this.hz, d = Math.hypot(dx, dz), over = d + Math.max(0, (v[0] * dx + v[1] * dz) / (d || 1)) / w - this.most; if (over > 0 && d > 0.01) { const k = Math.min(16, over * 46); a[0] -= (dx / d) * k; a[1] -= (dz / d) * k; } // no further than there is room: they brace harder
    v[0] += a[0] * H; v[1] += a[1] * H; c[0] += v[0] * H; c[1] += v[1] * H; const fast = Math.hypot(v[0], v[1]);

    if (!up && this.t > this.late && out > 0.03) { // that is not going to hold
      const T = clamp(0.24 - out * 0.16, 0.16, 0.24), A = this.aims('l', qx, qz, T), B = this.aims('r', qx, qz, T), s = A.cost < B.cost ? 'l' : 'r', q = s === 'l' ? A : B; if (Math.hypot(q.x - f[s].x, q.z - f[s].z) > 0.06) this.lifts(s, q.x, q.z, T);
      else { const far = (e) => Math.hypot(c[0] - f[e].x, c[1] - f[e].z), e = far('l') > far('r') ? 'l' : 'r', w = e === 'l' ? 0.12 : -0.12; this.lifts(e, c[0] + Math.cos(this.h) * w, c[1] - Math.sin(this.h) * w, T); f[e].swept = true; } // no room left that way: a foot goes right under them
    }
    for (const s of ['l', 'r']) {
      const F = f[s]; F.since += H; if (F.down) { F.pitch *= Math.exp(-H * 20); F.lift = 0; F.hit *= Math.exp(-H * 12); continue; }
      F.t += H; const u = Math.min(1, F.t / F.T); if (u < 0.55 && !F.swept) { const q = this.aims(s, qx, qz, Math.max(0.02, F.T - F.t)); const k = 1 - Math.exp(-H * 22); F.tx += (q.x - F.tx) * k; F.tz += (q.z - F.tz) * k; }
      const e = ss(0, 1, u) * 0.6 + u * 0.4; { const dx = F.sx + (F.tx - F.sx) * e - F.x, dz = F.sz + (F.tz - F.sz) * e - F.z, d = Math.hypot(dx, dz), k = d > 8 * H ? (8 * H) / d : 1; F.x += dx * k; F.z += dz * k; } // no leg is faster than that
      F.lift = Math.sin(Math.PI * Math.min(1, u)) * F.high; const go = (F.tx - F.sx) * Math.sin(this.h) + (F.tz - F.sz) * Math.cos(this.h); F.pitch = go > 0.05 ? -0.35 * Math.sin(Math.PI * Math.min(1, u * 1.6)) * (u < 0.625 ? 1 : 0) + 0.3 * ss(0.5, 1, u) : -0.5 * ss(0.1, 0.9, u); // backwards it comes down on its toes, forwards on its heel
      const to = this.h + (s === 'l' ? 1 : -1) * 0.3; let t = (to - F.sy) % (Math.PI * 2); if (t > Math.PI) t -= Math.PI * 2; if (t < -Math.PI) t += Math.PI * 2; F.yaw = F.sy + t * e;
      if (u >= 1) { F.down = true; F.lift = 0; F.since = 0; F.hit = fast; this.vy -= 0.35 + Math.min(1.1, fast * 0.55); v[0] *= 0.7; v[1] *= 0.7; this.down.push(s); } // the knees take it
    }
    const bent = -(0.03 * this.lost + 0.05 * Math.min(1, fast / 1.1) + this.sink); this.vy += (150 * (bent - this.y) - 19 * this.vy) * H; this.y += this.vy * H; if (this.y < -0.6) { this.y = -0.6; this.vy = 0; }
    const lost = clamp((out + fast * 0.12) / 0.3, 0, 1); this.lost += (lost - this.lost) * (1 - Math.exp(-H * (lost > this.lost ? 16 : 6))); if (!up && out <= 0.03 && fast < 0.16 && this.t > this.late) this.steady += H; else this.steady = 0;
  }
}
