import { N, ROWS, WALKS } from './gaitData.js';

// ---------------------------------------------------------------------------
// How people get about on foot. The movement itself is real: averaged steps of
// people who walked and jogged through a studio (gaitData.js, tools/gait). This
// file plays them at the speed somebody goes, and looks after what a recording
// cannot know:
//   the feet    a foot that is down stays where it is in the world until it is
//               lifted, whatever the body above it does
//   the ends    setting off, coming to a stop with a closing step, turning on
//               the spot in small steps
//   standing    the weight goes from one leg to the other every now and then
// It works out numbers only; poseFolk (townsfolk.js) puts bones to them. All in
// the person's own space: +z ahead, +x their left, the origin on the ground.
// ---------------------------------------------------------------------------
const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, one = (u) => u - Math.floor(u), near = (d) => { d %= TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
const ROW = Object.fromEntries(ROWS.map((r, i) => [r, i])), ways = {}, ARM = ['ux', 'uy', 'uz', 'ex', 'ey', 'ez'];
const way = (n) => (ways[n] ||= (() => { const w = WALKS[n], b = atob(w.d), T = new Float32Array(ROWS.length * N); for (let i = 0; i < T.length; i++) { let v = b.charCodeAt(i * 2) | (b.charCodeAt(i * 2 + 1) << 8); if (v > 32767) v -= 65536; T[i] = (v / 32767) * w.k[(i / N) | 0]; } const rest = ARM.map((k) => { let m = 0; for (let j = 0; j < N; j++) m += T[ROW[k] * N + j]; return m / N; }); return { v: w.v, s: w.s, duty: w.duty, T, rest }; })());
// one row at u (0..1, round and round), smooth between the moments
const at = (w, k, u) => { const g = one(u) * N, i = g | 0, e = g - i, o = ROW[k] * N, T = w.T, A = T[o + ((i + N - 1) % N)], B = T[o + i], C = T[o + ((i + 1) % N)], D = T[o + ((i + 2) % N)]; return B + 0.5 * e * (C - A + e * (2 * A - 5 * B + 4 * C - D + e * (3 * (B - C) + D - A))); };

// ---- the boot: how high the ankle is over it, its back edge, and where it rolls over in front
export const BOOT = { h: 0.09, heel: -0.065, toe: 0.18 };
const edge = (th) => (th > 0 ? BOOT.heel : BOOT.toe); // th > 0: toes up
export const tall = (th) => BOOT.h * Math.cos(th) - edge(th) * Math.sin(th); // where the ankle is over the ground when the boot is tipped
export const roll = (th) => edge(th) * (1 - Math.cos(th)) - BOOT.h * Math.sin(th);

// ---- who walks how
export const STYLES = {
  easy: { way: 'easy', pace: 1.3 }, firm: { way: 'firm', pace: 1.5 }, level: { way: 'level', pace: 1.2 }, light: { way: 'light', pace: 1.15 },
  calm: { way: 'calm', pace: 0.95 }, loose: { way: 'loose', pace: 1.05, wide: 0.015 }, slow: { way: 'slow', pace: 0.78 },
};
// seed: a whole number of their own. her, heavy, strong, old, load: what else is known about them
export function styleOf({ seed = 0, her = false, heavy = false, strong = false, old = false, load = false } = {}) {
  const r = (k) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }, pick = (l) => l[Math.floor(r(1) * l.length)];
  const n = old ? 'slow' : heavy ? pick(['loose', 'slow', 'loose']) : her ? pick(['light', 'light', 'calm', 'easy']) : strong ? pick(['firm', 'loose']) : pick(['easy', 'level', 'level', 'firm', 'calm', 'loose']), S = STYLES[n];
  return { ...S, pace: S.pace * (0.92 + r(2) * 0.16), step: 0.96 + r(3) * 0.08, arms: (old ? 0.5 : 0.62) + r(4) * 0.33, lop: (r(5) - 0.5) * 0.3, lean: (old ? 0.13 : 0) + (load ? 0.06 : 0) + r(6) * 0.03, wide: (S.wide || 0) + (heavy ? 0.02 : 0), out: 0.1 + r(7) * 0.09, side: r(8) < 0.5 ? 1 : -1, calm: 0.75 + r(9) * 0.6, seed };
}

const LEGS = [['l', 1, 0], ['r', -1, 0.5]];
export class Gait {
  constructor(style = {}) {
    this.st = { way: 'easy', pace: 1.3, step: 1, arms: 1, lop: 0, lean: 0, wide: 0, out: 0.13, side: 1, calm: 1, seed: 0, ...style }; this.u = 0; this.go = 0; this.v = 0; this.jog = 0; this.t = this.st.seed % 17; this.on = false; this.first = true; this.bank = this.push = 0;
    this.side = this.sideT = this.st.side; this.sideV = 0; this.hold = 2 + (this.st.seed % 7); this.gaze = { y: 0, p: 0, yT: 0, pT: 0, t: 1 };
    this.f = { l: this.foot(), r: this.foot() }; this.hip = [0, 1, 0]; this.pel = [0, 0, 0]; this.chest = [0, 0, 0]; this.head = [0, 0, 0]; this.a = { l: [0, -1, 0, 0, -1, 0], r: [0, -1, 0, 0, -1, 0] };
  }
  // F: the point of the ground under the ankle when the foot is flat, in the world. off*: how far it is from what the recording says
  foot() { return { x: 0, z: 0, yaw: 0, down: true, ox: 0, oz: 0, oy: 0, ol: 0, op: 0, step: -1, sx: 0, sz: 0, sy: 0, sl: 0, sp: 0, lift: 0, pitch: 0, gy: 0, out: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 } }; }

  // carried along by something, a blow for example: the feet go with them, nobody walks
  shift(dx, dz) { if (this.first) return; this.px += dx; this.pz += dz; for (const [b] of LEGS) { const f = this.f[b]; f.x += dx; f.z += dz; f.sx += dx; f.sz += dz; } }

  // at: { x, z, h, y } where they are now. leg: length of a leg, ankle to hip. k: how much bigger than their own space they are drawn.
  // feet: half the distance between the feet when they stand. ground(x, z): how high it is there, if it is not flat
  // stand: [left, right] = [x, z, turned out], for somebody who wants their feet somewhere else than people have them (brawl/stance.js)
  // reel: pushed about, not going anywhere. The feet take quick steps to stay under them
  // plant: { l, r } = { x, z, yaw, lift, pitch }, for as long as somebody else says where the feet are (brawl/balance.js)
  move(dt, { x, z, h, y = 0, leg, k = 1, feet = 0.115, ground = null, stand = null, reel = false, plant = null }) {
    const S = this.st, F = this.f, L = leg * k; if (this.first) { this.px = x; this.pz = z; this.ph = h; } dt = clamp(dt, 1e-4, 0.05); this.t += dt;
    const dx = x - this.px, dz = z - this.pz, went = plant ? 0 : Math.hypot(dx, dz), jump = went > 1.2; this.px = x; this.pz = z; const now = jump ? 0 : went / dt, v0 = this.v; this.v += (now - this.v) * (1 - Math.exp(-dt * 16)); const v = this.v, spin = near(h - this.ph) / dt; this.ph = h;
    if (went > 1e-5 && !jump) this.dir = near(Math.atan2(dx, dz) - h); const way0 = this.dir || 0, c = Math.cos(h), s = Math.sin(h);
    this.push += (clamp((v - v0) / dt, -9, 9) * 0.016 - this.push) * (1 - Math.exp(-dt * 7)); this.bank += (clamp((spin * v) / 9.81, -0.5, 0.5) * 0.45 - this.bank) * (1 - Math.exp(-dt * 7));

    // ---- how fast, how long a step
    const W = way(S.way), J = way('jog'), fr = v / Math.sqrt(9.81 * L), jog = (this.jog = ss(0.66, 0.9, fr)), sw = clamp(W.s * Math.sqrt(fr / W.v), 0.35, 2.1) * S.step, sj = J.s * (fr / J.v) ** 0.55, stride = mix(sw, sj, jog) * L, duty = mix(W.duty, J.duty, jog), amp = clamp(sw / S.step / W.s, 0.4, 1.12), was = this.on;
    this.on = !reel && !plant && v > (was ? 0.1 : 0.16); this.go += ((this.on ? 1 : 0) - this.go) * (1 - Math.exp(-dt * (this.on ? 9 : 6))); if (this.go < 0.002 && !this.on) this.go = 0;
    const wl = (px, pz) => [((px - x) * c - (pz - z) * s) / k, ((px - x) * s + (pz - z) * c) / k], lw = (a, b) => [x + (a * c + b * s) * k, z + (-a * s + b * c) * k];
    const homeX = Math.min(feet, 0.125) + S.wide * 0.6, home = (sd) => stand?.[sd > 0 ? 0 : 1] || [sd * homeX, -0.02 + (sd * S.side > 0 ? 0.035 : -0.03)], out = (sd) => sd * S.out + (stand?.[sd > 0 ? 0 : 1][2] || 0);
    if (this.first || jump) { for (const [b, sd] of LEGS) { const f = F[b]; [f.x, f.z] = lw(...home(sd)); f.yaw = h + out(sd); f.down = true; f.step = -1; f.lift = f.pitch = f.ox = f.oz = f.oy = f.ol = f.op = f.gy = 0; } this.first = false; }
    if (this.on && !was) { // which foot goes first: one that is up already, or else the one that is behind
      const [, lz] = wl(F.l.x, F.l.z), [, rz] = wl(F.r.x, F.r.z), left = F.l.step >= 0 ? true : F.r.step >= 0 ? false : Math.abs(lz - rz) > 0.03 ? lz < rz : S.side < 0; this.u = one(W.duty + 0.13 + (left ? 0 : 0.5)); for (const [b, , o] of LEGS) { const f = F[b]; f.step = -1; f.down = one(this.u + o) < duty; f.fresh = true; }
    }
    if (this.on) this.u = one(this.u + (v * dt) / stride);

    // ---- feet
    const fd = clamp(way0, -1.9, 1.9), fs = Math.sin(fd), fc = Math.cos(fd); let busy = false; const air = [F.l, F.r].some((f) => f.lift > 0.012 || Math.abs(f.pitch) > 0.12); for (const b of ['l', 'r']) if (F[b].step >= 0 && F[b].step < 0.7) busy = true;
    for (const [b, sd, o] of LEGS) {
      const f = F[b], P = plant?.[b];
      if (P) { f.x = P.x; f.z = P.z; f.yaw = P.yaw; f.lift = P.lift; f.pitch = P.pitch; f.down = P.down; f.step = -1; f.ox = f.oz = f.oy = f.ol = f.op = 0; } else if (this.on) {
        const u = one(this.u + o), fz = mix(at(W, 'fz', u), at(J, 'fz', u), jog) * stride / k, fx = sd * (mix(at(W, 'fx', u) * leg + S.wide, at(J, 'fx', u) * leg * 0.7 + 0.015, jog)), lift = mix(at(W, 'lift', u) * mix(0.5, 1, amp), at(J, 'lift', u), jog) * leg, pitch = mix(at(W, 'pitch', u) * amp, at(J, 'pitch', u), jog), [ax, az] = lw(fx + fz * fs, fz * fc), yaw = h + clamp(way0, -0.6, 0.6) * 0.5 + sd * (S.out * 0.55), down = u < duty;
        if (f.fresh) { f.ox = f.x - ax; f.oz = f.z - az; f.oy = near(f.yaw - yaw); f.ol = f.lift - lift; f.op = f.pitch - pitch; f.fresh = false; }
        if (down) { // it stands where it came down
          if (!f.down) { f.x = ax + f.ox; f.z = az + f.oz; f.yaw = yaw + f.oy; } f.ox = f.x - ax; f.oz = f.z - az; const far = Math.hypot(f.ox, f.oz), most = 0.3 * L; if (far > most) { const q = Math.max(most, far - dt * (0.7 + v * 0.35)) / far; f.ox *= q; f.oz *= q; f.x = ax + f.ox; f.z = az + f.oz; } f.oy = near(f.yaw - yaw); if (Math.abs(f.oy) > 0.75) { f.oy = Math.sign(f.oy) * 0.75; f.yaw = yaw + f.oy; } const q = Math.exp(-dt * 22); f.ol *= q; f.op *= q;
        } else { const left = Math.max(dt, ((1 - u) * stride) / Math.max(v, 0.3)), q = Math.max(0, 1 - (2.1 * dt) / left); f.ox *= q; f.oz *= q; f.oy *= q; f.ol *= q; f.op *= q; f.x = ax + f.ox; f.z = az + f.oz; f.yaw = yaw + f.oy; }
        f.down = down; f.lift = Math.max(0, lift + f.ol); f.pitch = pitch + f.op; f.step = -1;
      } else {
        const [hx, hz] = lw(...home(sd)), yaw = h + out(sd), up = f.lift > 0.012 || Math.abs(f.pitch) > 0.12, off = Math.hypot(hx - f.x, hz - f.z) / k + Math.abs(near(yaw - f.yaw)) * 0.14;
        if (f.step < 0 && (up || (!busy && !air && off > (this.go > 0.05 ? 0.06 : 0.1)))) { f.step = 0; f.sx = f.x; f.sz = f.z; f.sy = f.yaw; f.sl = f.lift; f.sp = f.pitch; f.long = clamp(0.3 + off * 0.35, 0.3, 0.5) * (reel ? 0.62 : 1); busy = true; }
        if (f.step >= 0) { f.step = Math.min(1, f.step + dt / f.long); const e = ss(0, 0.94, f.step), hop = Math.sin(Math.PI * Math.min(1, f.step / 0.94)), far = Math.hypot(hx - f.sx, hz - f.sz); f.x = mix(f.sx, hx, e); f.z = mix(f.sz, hz, e); f.yaw = f.sy + near(yaw - f.sy) * e; f.lift = f.sl * (1 - e) + hop * (0.022 + Math.min(0.05, far * 0.12)); f.pitch = f.sp * (1 - e) - hop * 0.16 * (1 - f.step) ; if (f.step >= 1) { f.step = -1; f.lift = f.pitch = 0; } }
        f.down = f.step < 0; f.ox = f.oz = f.oy = f.ol = f.op = 0;
      }
      const gy = ground ? clamp((ground(f.x, f.z) - y) / k, -0.3, 0.3) : 0; f.gy += (gy - f.gy) * (1 - Math.exp(-dt * 18)); const [lx, lz] = wl(f.x, f.z), r0 = roll(f.pitch), ya = near(f.yaw - h), O = f.out; O.x = lx + Math.sin(ya) * r0; O.z = lz + Math.cos(ya) * r0; O.y = tall(f.pitch) + f.lift + f.gy; O.yaw = ya; O.pitch = f.pitch;
    }

    // ---- standing: on one leg more than on the other, and then on the other one
    const still = 1 - this.go; if (still > 0.5) { this.hold -= dt; if (this.hold <= 0) { this.hold = (4 + 7 * one(this.t * 0.737 + S.seed * 0.31)) * S.calm; this.sideT = this.sideT > 0.2 ? -(0.55 + 0.45 * one(this.t * 1.31)) : this.sideT < -0.2 ? (one(this.t * 0.51) < 0.3 ? 0.05 : 1) * (0.55 + 0.45 * one(this.t * 1.77)) : S.side * 0.9; } }
    this.sideV += ((this.sideT - this.side) * 9 - this.sideV * 5.6) * dt; this.side += this.sideV * dt; const sd = this.side + Math.sin(this.t * 0.83) * 0.05, br = Math.sin(this.t * 1.55);
    const fl = F.l.out, fr_ = F.r.out, midX = (fl.x + fr_.x) / 2, midZ = (fl.z + fr_.z) / 2, half = Math.abs(fl.x - fr_.x) / 2, g = this.go, u = this.u;
    const row = (n, a = amp) => mix(at(W, n, u) * a, at(J, n, u), jog) * g;
    this.hip[0] = row('hx') * leg + still * (midX + sd * half * 0.62); this.hip[1] = BOOT.h + leg * mix(0.99, mix(at(W, 'hy', u) + (1 - amp) * 0.03, at(J, 'hy', u) - 0.012, jog), g); this.hip[2] = row('hz') * leg + still * (midZ + Math.sin(this.t * 0.61) * 0.006);
    const P = this.pel, C = this.chest, H = this.head; P[0] = row('py') - still * sd * 0.05; P[1] = row('pp') + this.push * 0.4 + jog * g * 0.05; P[2] = row('pr') + still * sd * 0.075 - this.bank * 0.5;
    C[0] = row('cy') + still * sd * 0.04; C[1] = row('cp') + S.lean + g * mix(0.025, 0.13, jog) + this.push + still * br * 0.011; C[2] = row('cr') - still * sd * 0.045 - this.bank;
    const G = this.gaze; G.t -= dt; if (G.t <= 0) { const r = one(this.t * 3.17 + S.seed * 0.7); G.t = 1.2 + 4.5 * one(this.t * 1.93); G.yT = r < 0.35 ? 0 : (one(this.t * 5.3) - 0.5) * mix(1.3, 0.5, g); G.pT = (one(this.t * 2.7) - 0.6) * 0.16; } const e = 1 - Math.exp(-dt * 6); G.y += (G.yT - G.y) * e; G.p += (G.pT - G.p) * e;
    H[0] = row('ny') * 0.6; H[1] = row('np') * 0.6 + S.lean * 0.35 + jog * g * 0.03; H[2] = row('nr') * 0.6 - still * sd * 0.02 - this.bank * 0.35;
    // ---- arms: which way the upper one and the lower one point
    for (const [b, sg, o] of LEGS) { const A = this.a[b], U = u + o, swing = S.arms * (1 + sg * S.lop) * amp; for (let i = 0; i < 6; i++) { const wv = W.rest[i] + (at(W, ARM[i], U) - W.rest[i]) * swing, jv = at(J, ARM[i], U), q = mix(wv, jv, jog); A[i] = i % 3 === 0 ? sg * q : q; } }
    return this;
  }
}
