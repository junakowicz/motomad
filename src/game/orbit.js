// ---------------------------------------------------------------------------
// The pause. The race stands still and the camera leaves its place behind the
// bike and walks slowly round the rider. Going on, it is back where it was.
// Nothing moves meanwhile, so the room there is on every side is measured once:
// up to the walls, the trucks and whatever lies on the road, and over the others.
// Where it is tight the camera comes in and goes up, over the rider's shoulder;
// where somebody rides alongside, it looks over their head.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { vergeY } from './terrain.js';
import { touches } from './hitzone.js';

const TURN = 0.24, GLIDE = 1.5; // radians a second; seconds to get from the riding view into the circle
const WAYS = 72, STEP = 0.25, TIGHT = 0.35, KEEP = 2.5; // directions measured; never nearer than TIGHT across, nor than KEEP in all
const UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0), _t = new THREE.Quaternion(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _at = new THREE.Vector3();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, soft = (k) => k * k * (3 - 2 * k);

export class Orbit {
  constructor(game) { this.g = game; this.on = false; }

  start() {
    const G = this.g, c = G.camera; if (this.on || G.net || G.watch || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.on = true; this.t = 0; this.was = { p: c.position.clone(), q: c.quaternion.clone(), fov: c.fov, near: c.near, focus: G.eye.focus.clone() };
    const low = G.ragdoll ? G.ragdoll.p.pelvis : null, m = low || G.playerMesh.position; this.mid = new THREE.Vector3(m.x, m.y + (low ? 0.15 : 0.82), m.z);
    this.hint = G.player.hintIdx; this.foot = low ? this.ground(m.x, m.z) : m.y; this.R = c.aspect < 1 ? 6.4 : 4.5;
    const d = _v.copy(c.position).sub(this.mid); // out of the rider's own eyes there is no side to start from: behind them, then
    this.a = Math.hypot(d.x, d.z) > 1.6 ? Math.atan2(d.x, d.z) : G.player.heading + Math.PI; this.measure();
    this.cut = this.was.near > 1; this.r = this.room(this.a); this.h = this.height(this.a, this.r); // seen from above with the roof taken off, there is a roof to come through: no gliding then
    const head = G.playerRider.bones.head; head.scale.setScalar(G._headK ?? head.scale.x);
    const E = G.eye; for (const o of [E.pin, E.dots, E.bed]) if (o) o.visible = false; if (G.air) G.air.wisps.visible = true;
    c.near = 0.1; c.updateProjectionMatrix(); G.fx.cut();
  }

  end() {
    if (!this.on) return; this.on = false; const G = this.g, c = G.camera, w = this.was;
    c.position.copy(w.p); c.quaternion.copy(w.q); c.fov = w.fov; c.near = w.near; c.updateProjectionMatrix(); c.updateMatrixWorld(); G.eye.focus.copy(w.focus); G.fx.cut();
  }

  // the ground a camera would stand on
  ground(x, z) {
    const G = this.g, t = G.track, q = t.nearest(x, z, this.hint);
    return Math.abs(q.lateral) <= t.wallDist - 0.7 && !G.fall ? vergeY(t, q.s, q.lateral) : Math.max(G.below().ground(x, z), G.below().sea + 0.4);
  }

  // how far out it can go in each direction
  measure() {
    const G = this.g, t = G.track, { x, y, z } = this.mid, near = (o, d) => Math.hypot(o.x - x, o.z - z) < d;
    const trucks = [...G.tankers.list, ...G.gunships.list, ...G.birds.list, ...G.hunters.list, ...G.launchers.list].filter((v) => v.mesh?.visible && !v.flying && near(v.mesh.position, 24));
    const bikes = G.aiMeshes.filter((m) => m.group.visible && near(m.group.position, this.R + 2)).map(({ group: { position: p } }) => { const d = Math.hypot(p.x - x, p.z - z); return { a: Math.atan2(p.x - x, p.z - z), wide: d < 1.3 ? 1.6 : Math.asin(1.25 / d), rise: Math.min(2.2, Math.max(1 / Math.max(d - 0.5, 0.3), Math.abs(d - this.R) < 1.5 ? 1.55 / this.R : 0)) }; });
    const lying = G.pieces.list.filter((p) => p.state !== 'wait' && p.state !== 'gone' && p.solids).flatMap((p) => p.solids);
    const in0 = Math.abs(t.nearest(x, z, this.hint).lateral);
    const shut = (px, pz) => {
      if (!G.fall) {
        const q = t.nearest(px, pz, this.hint), l = Math.abs(q.lateral), w = Math.min(q.lateral > 0 ? q.sample.wallL : q.sample.wallR, t.wallDist) - 0.45; if (l > Math.max(w, in0)) return true;
        for (const p of t.islands || []) if (l < 0.85 && q.s > p.a - 0.4 && q.s < p.b + 0.4) return true;
      }
      if (G.fall && G.below().ground(px, pz) > y - 0.3) return true; // the face of the cliff
      for (const { a, b, r } of lying) { const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz, k = L ? clamp(((px - a.x) * dx + (pz - a.z) * dz) / L, 0, 1) : 0; if (Math.hypot(px - a.x - dx * k, pz - a.z - dz * k) < r + 0.4 && Math.abs(y + 0.7 - (a.y + (b.y - a.y) * k)) < r + 1.4) return true; }
      return trucks.some((v) => touches(v, px, this.foot, pz, 0) || touches(v, px, this.foot, pz, Math.PI / 2));
    };
    const far = Array.from({ length: WAYS }, (_, i) => { const a = (i / WAYS) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a); let r = TIGHT; while (r + STEP <= this.R + 0.01 && !shut(x + sx * (r + STEP), z + sz * (r + STEP))) r += STEP; return r; });
    const over = far.map((_, i) => bikes.reduce((o, b) => { const d = (i / WAYS) * Math.PI * 2 - b.a; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < b.wide ? Math.max(o, b.rise) : o; }, 0));
    // a corner is met a little before it is reached, and left a little after it
    const W = 7, wide = (l, f) => l.map((_, i) => { let r = l[i]; for (let k = -W; k <= W; k++) r = f(r, l[(i + k + WAYS) % WAYS]); return r; }), even = (l) => l.map((_, i) => { let r = 0; for (let k = -W; k <= W; k++) r += l[(i + k + WAYS) % WAYS]; return r / (2 * W + 1); });
    this.over = even(wide(over, Math.max)); this.far = even(wide(far, Math.min)); // metres out; and how steeply down it has to look
  }

  read(l, a) { const u = ((((a / (Math.PI * 2)) % 1) + 1) % 1) * WAYS, i = Math.floor(u) % WAYS; return mix(l[i], l[(i + 1) % WAYS], u - Math.floor(u)); }
  room(a) { return Math.min(this.read(this.far, a), this.R / Math.hypot(1, this.read(this.over, a))); }

  // over the middle: low enough to look at the bike, and never under the ground
  height(a, r) {
    const x = this.mid.x + Math.sin(a) * r, z = this.mid.z + Math.cos(a) * r, near = Math.sqrt(Math.max(0, KEEP * KEEP - r * r));
    return Math.max(0.55 + 0.35 * Math.sin(this.t * 0.21), near, r * this.read(this.over, a), this.ground(x, z) + 0.6 - this.mid.y);
  }

  frame(dt) {
    if (!this.on) return false; const G = this.g, c = G.camera, w = this.was; this.t += dt; this.a += TURN * dt * Math.min(1, this.t / GLIDE);
    const e = 1 - Math.exp(-dt * 2.6), k = this.cut ? 1 : soft(clamp(this.t / GLIDE, 0, 1)); this.r = mix(this.r, this.room(this.a), e); this.h = mix(this.h, this.height(this.a, this.r), e);
    _at.set(this.mid.x + Math.sin(this.a) * this.r, this.mid.y + this.h, this.mid.z + Math.cos(this.a) * this.r);
    // the menu covers the left of a wide screen, so the rider stands right of the middle. On a phone held upright it is below, and the rider above
    const fov = c.aspect < 1 ? 52 : 46, half = Math.tan((fov * Math.PI) / 360) * c.aspect, wide = c.aspect > 1.2;
    _q.setFromRotationMatrix(_m.lookAt(_at, this.mid, UP)); if (wide) _q.premultiply(_t.setFromAxisAngle(UP, Math.atan(0.3 * half))); else _q.multiply(_t.setFromAxisAngle(SIDE, -Math.atan(0.34 * Math.tan((fov * Math.PI) / 360))));
    c.position.lerpVectors(w.p, _at, k); c.quaternion.slerpQuaternions(w.q, _q, k); c.near = 0.1; c.fov = mix(w.fov, fov, k); c.updateProjectionMatrix(); c.updateMatrixWorld(); G.eye.focus.copy(c.position); return true;
  }
}
