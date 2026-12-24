// ---------------------------------------------------------------------------
// Going over the edge. Beside most of a cliff road nothing stands between the
// verge and the drop. openEdges() finds those stretches once the land and what
// is built on it exist, and takes the unseen wall away there; Tumble is a
// machine in the air after that.
// ---------------------------------------------------------------------------

import * as THREE from 'three';
import { SmokePlumes } from './fx.js';

const G = 9.81, R = (a, b) => a + Math.random() * (b - a);
export const ALONG = 24, OUT = 6.5; // m/s: the most speed kept along the road, the least away from it
const LIP = 12, DEEP = 12; // the drop starts within LIP metres of the verge and goes down at least DEEP

// Leaving the road here, at a fair pace, does the ground keep falling away? A
// headland or the hill over a tunnel may be standing in the way.
function clear(track, land, m, s, side, lip) {
  const vx = m.tx * ALONG + m.nx * side * OUT, vz = m.tz * ALONG + m.nz * side * OUT, d = (track.wallDist + lip) * side;
  for (let t = 0.7; t < 2.9; t += 0.3) if (land.height(m.x + m.nx * d + vx * t, m.z + m.nz * d + vz * t) > m.y - Math.min(9, 6.5 * t)) return false;
  for (let a = 0; a < 90; a += 8) if (track.isInTunnel(s + a) || track.isOnBridge(s + a)) return false;
  return true;
}

export function openEdges(track) {
  const { N, ds, samples: S, wallDist: wd, world } = track, land = world.land, hard = world.dress.hard, solid = world.dress.solid0;
  track.edges = []; track.over = [new Uint8Array(N), new Uint8Array(N)]; // over: a low wall with the drop behind it
  if (track.def.surface === 'dirt' && !land.seaSide && !track.def.dropSide) return;
  for (const [k, side] of [[0, 1], [1, -1]]) {
    const field = side > 0 ? 'wallL' : 'wallR', lips = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const s = i * ds, m = S[i];
      if (s < 40 || s > track.finishS - 12 || track.isInTunnel(s) || track.isOnBridge(s) || m[field] < wd - 0.4 || hard[k][i] === 1) continue;
      let lip = 0, deep = 0, shut = false;
      for (let dd = 1; dd <= 26 && !shut; dd++) {
        const d = (wd + dd) * side, x = m.x + m.nx * d, z = m.z + m.nz * d, h = m.y - land.height(x, z);
        if (!lip) { if (h > 4) lip = dd; else if (dd > LIP) break; for (const o of solid) if (Math.abs(x - o[0]) < o[2] + 1 && Math.hypot(x - o[0], z - o[1]) < o[2] + 1) { shut = true; break; } }
        deep = Math.max(deep, h);
      }
      if (!lip || shut || deep < DEEP || !clear(track, land, m, s, side, lip)) continue;
      if (hard[k][i]) track.over[k][i] = 1; else lips[i] = lip;
    }
    for (let i = 0, a = -1; i <= N; i++) {
      if (i < N && lips[i]) { if (a < 0) a = i; continue; }
      if (a >= 0 && (i - a) * ds >= 36) {
        const b = i - 1; let far = 0; for (let j = a; j <= b; j++) far = Math.max(far, lips[j]);
        // the way out widens over a few metres at either end, so nobody riding
        // along the turf meets the next stretch of wall edge-on
        for (let j = a; j <= b; j++) S[j][field] = wd + (far + 6) * Math.min(1, ((j - a) * ds) / 16, ((b - j) * ds) / 16);
        track.edges.push({ a, b, side, lip: lips.slice(a, b + 1) });
      }
      a = -1;
    }
  }
}

// a bike with nobody on it, falling, bouncing off what it meets, or going under
export class Tumble {
  constructor(p, v, turn, side = 1) {
    this.x = p.x; this.y = p.y; this.z = p.z; this.v = { x: v.x, y: v.y, z: v.z };
    this.pitch = turn.x; this.yaw = turn.y; this.roll = turn.z;
    this.wp = R(0.7, 1.9); this.wy = R(-0.9, 0.9); this.wr = side * R(0.8, 2.2);
    this.t = 0; this.wet = false; this.still = false; this.hit = null; // {at, k, sea}: read and cleared by the owner
  }

  step(dt, W) {
    if (this.still) return; this.t += dt; const v = this.v;
    if (this.wet) { const k = Math.exp(-dt * 2.6); v.x *= k; v.z *= k; v.y += (-1.7 - v.y) * (1 - k); this.wp *= k; this.wy *= k; this.wr *= k; } else v.y -= G * dt;
    this.x += v.x * dt; this.y += v.y * dt; this.z += v.z * dt; this.pitch += this.wp * dt; this.yaw += this.wy * dt; this.roll += this.wr * dt;
    if (!this.wet && this.y < W.sea) { this.wet = true; this.hit = { sea: true, k: Math.min(1, -v.y / 26) }; }
    if (this.wet && this.y < W.sea - 5) { this.still = true; return; }
    const g = W.ground(this.x, this.z) + 0.35; if (this.y >= g) return;
    const e = 0.7, nx = W.ground(this.x - e, this.z) - W.ground(this.x + e, this.z), nz = W.ground(this.x, this.z - e) - W.ground(this.x, this.z + e), l = Math.hypot(nx, 2 * e, nz), n = [nx / l, 2 * e / l, nz / l];
    this.y = g; const vn = v.x * n[0] + v.y * n[1] + v.z * n[2]; if (vn >= 0) return;
    if (vn < -2.5) { this.hit = { sea: false, k: Math.min(1, -vn / 22) }; this.wp = R(-1, 1) * (1.5 - vn * 0.22); this.wr = R(-1, 1) * (1.5 - vn * 0.22); this.wy = R(-1, 1) * 2; }
    const rub = vn < -2.5 ? 0.72 : Math.exp(-dt * 3.2), b = vn * 1.28;
    v.x = (v.x - b * n[0]) * rub; v.y = v.y - b * n[1]; v.z = (v.z - b * n[2]) * rub;
    if (vn > -2.5) { this.wp *= 0.9; this.wr *= 0.9; this.wy *= 0.96; if (Math.hypot(v.x, v.y, v.z) < 0.6) this.still = true; }
  }
}

// white water thrown up where something heavy went in
export class Spray {
  constructor(scene, gdepth, camera, sunDir, night) {
    const c = new THREE.Color(night ? 0x4a5560 : 0xe9efee);
    this.p = new SmokePlumes(scene, gdepth, camera, { count: 110, size: 1, opacity: 0.62, dustLit: c, dustDark: c.clone().multiplyScalar(0.62), sunDir, softDist: 0.5, gravity: 11 });
    this.live = 0;
  }
  burst(x, y, z, k = 1) {
    this.live = 3; const p = this.p;
    for (let i = 0; i < 34; i++) { const a = Math.random() * 6.283, u = Math.random(), o = (1 - u) * 3.4 * k; p._emit(x + Math.cos(a) * 0.5, y + 0.2, z + Math.sin(a) * 0.5, Math.cos(a) * o, (4 + 9 * u) * (0.55 + 0.45 * k), Math.sin(a) * o, R(1, 1.7), R(0.6, 1.5) * (0.6 + 0.5 * k), 1, 0); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; p._emit(x + Math.cos(a), y + 0.25, z + Math.sin(a), Math.cos(a) * 3.6 * k, 0.2, Math.sin(a) * 3.6 * k, R(1.4, 2.2), R(1.1, 1.9), 1, 2); }
  }
  update(dt, camera) { if (this.live > 0) { this.live -= dt; this.p.update(dt, camera); } }
}
