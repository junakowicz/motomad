// ---------------------------------------------------------------------------
// The arena floor, dressed up as a road. physics.js only ever asks its track a
// few things, always about the point the bike is at: so every answer here is a
// short straight road through that point, along the way the bike is going, or
// along the wall it is leaning on. No preferred direction, no verge, no end.
//
// A distance `s` is a ticket: it names the piece of road it came from, and a
// few metres further along it are still that piece. That keeps jumps, slopes
// and tyre marks working exactly as they do on a stage.
//
// Solids are what nobody passes through. In plan a circle or a turned box, in
// height from y0 to y1; `top(x,z)` makes one a ramp. Bosses move theirs.
// ---------------------------------------------------------------------------
const PIECE = 4000, SLOTS = 600, WD = 3, STEP_UP = 0.38, TALL = 1.55;
export const RIDER = 0.55; // half a bike and its elbows

// signed distance to a solid's outline (negative inside) and the way out of it
const _o = { d: 0, nx: 0, nz: 0 };
export function outline(o, x, z, out = _o) {
  const dx = x - o.x, dz = z - o.z;
  if (o.r) { const l = Math.hypot(dx, dz); out.d = l - o.r; if (l > 1e-6) { out.nx = dx / l; out.nz = dz / l; } else { out.nx = 1; out.nz = 0; } return out; }
  // box: local x along (c,-s), local z along (s,c), the same turn three.js gives rotation.y
  const u = dx * o.c - dz * o.s, v = dx * o.s + dz * o.c, a = Math.abs(u) - o.hx, b = Math.abs(v) - o.hz, su = u < 0 ? -1 : 1, sv = v < 0 ? -1 : 1; let nu, nv;
  if (a > 0 && b > 0) { const l = Math.hypot(a, b); out.d = l; nu = su * a / l; nv = sv * b / l; } else if (a > b) { out.d = a; nu = su; nv = 0; } else { out.d = b; nu = 0; nv = sv; }
  out.nx = nu * o.c + nv * o.s; out.nz = -nu * o.s + nv * o.c; return out;
}
export const circle = (x, z, r, y0 = 0, y1 = 9, more) => ({ x, z, r, y0, y1, vx: 0, vz: 0, w: 0, on: true, ...more });
export const box = (x, z, w, d, ry = 0, y0 = 0, y1 = 9, more) => ({ x, z, hx: w / 2, hz: d / 2, c: Math.cos(ry), s: Math.sin(ry), y0, y1, vx: 0, vz: 0, w: 0, on: true, ...more });
export const turn = (o, ry) => { o.c = Math.cos(ry); o.s = Math.sin(ry); };

export class Floor {
  // shape: { hx, hz, r } a rounded rectangle seen from above. A circle has hx = hz = 0.
  constructor(def, shape) {
    this.def = def; this.shape = { hx: 0, hz: 0, r: 100, ...shape }; this.reach = this.shape.r + Math.max(this.shape.hx, this.shape.hz);
    this.halfWidth = 1e5; this.wallDist = 2e5; this.length = 1e8; this.finishS = 1e9; this.N = 0; this.ds = 1;
    this.solids = []; this.ramps = []; this.mouths = []; this.islands = []; this.disposables = []; this.rider = null; this.open = false; // open: the gate is up and the wall is not there yet
    this.slots = Array.from({ length: SLOTS }, () => ({ x: 0, z: 0, y: 0, tx: 0, tz: 1, wall: 0, touch: null })); this.n = 0;
    this.samples = Array.from({ length: SLOTS }, () => ({ x: 0, y: 0, z: 0, nx: 1, nz: 0, tx: 0, tz: 1, angle: 0, s: 0, curv: 0, wallD: WD, wallL: WD, wallR: WD }));
    this._out = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, nx: 1, nz: 0, tx: 0, tz: 1, angle: 0, s: 0, curv: 0, wallD: WD, wallL: WD, wallR: WD })); this._i = 0;
    this._near = { index: 0, sample: null, lateral: 0, s: 0 }; this._w = { d: 0, nx: 0, nz: 0 }; this.hit = null;
  }

  // ---- the outer wall ---------------------------------------------------------------
  edge(x, z, out = this._w) { // room left to the wall, and the way back inside
    const S = this.shape, ax = Math.abs(x) - S.hx, az = Math.abs(z) - S.hz, sx = x < 0 ? -1 : 1, sz = z < 0 ? -1 : 1;
    if (ax > 0 && az > 0) { const l = Math.hypot(ax, az); out.d = S.r - l; out.nx = -sx * ax / l; out.nz = -sz * az / l; }
    else if (ax > az) { out.d = S.r - ax; out.nx = -sx; out.nz = 0; } else { out.d = S.r - az; out.nx = 0; out.nz = -sz; }
    if (S.hx === 0 && S.hz === 0) { const l = Math.hypot(x, z); out.d = S.r - l; if (l > 1e-6) { out.nx = -x / l; out.nz = -z / l; } }
    return out;
  }
  get round() { const S = this.shape; return 4 * (S.hx + S.hz) + Math.PI * 2 * S.r; }
  // a point `u` metres round the wall, starting in the middle of the gate side (-z), `inn` metres inside
  rim(u, inn = 0) {
    const S = this.shape, L = this.round, r = S.r, q = Math.PI / 2 * r; u = ((u % L) + L) % L; let x, z, nx, nz; const R = r - inn;
    const arc = (cx, cz, a) => { nx = Math.sin(a); nz = -Math.cos(a); x = cx + nx * R; z = cz + nz * R; };
    if (u < S.hx) { x = u; z = -S.hz - R; nx = 0; nz = -1; } else if ((u -= S.hx) < q) arc(S.hx, -S.hz, u / r);
    else if ((u -= q) < 2 * S.hz) { x = S.hx + R; z = -S.hz + u; nx = 1; nz = 0; } else if ((u -= 2 * S.hz) < q) arc(S.hx, S.hz, Math.PI / 2 + u / r);
    else if ((u -= q) < 2 * S.hx) { x = S.hx - u; z = S.hz + R; nx = 0; nz = 1; } else if ((u -= 2 * S.hx) < q) arc(-S.hx, S.hz, Math.PI + u / r);
    else if ((u -= q) < 2 * S.hz) { x = -S.hx - R; z = S.hz - u; nx = -1; nz = 0; } else if ((u -= 2 * S.hz) < q) arc(-S.hx, -S.hz, Math.PI * 1.5 + u / r);
    else { x = -S.hx + (u - q); z = -S.hz - R; nx = 0; nz = -1; }
    return { x, z, nx, nz, ry: Math.atan2(-nx, -nz) }; // n points out of the arena; ry turns +z inwards
  }
  shrink(by) { this.shape.r = Math.max(20, this.shape.r - by); } // the floor gets smaller

  // ---- height --------------------------------------------------------------------------
  base(x, z) { return 0.07 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.093); } // settled slabs
  height(x, z, y = 1e9) { let h = this.base(x, z); for (const o of this.ramps) { if (!o.on) continue; if (outline(o, x, z).d < 0) { const t = o.top(x, z); if (t > h && y > t - STEP_UP) h = t; } } return h; }
  heightAt(s) { const k = Math.floor(s / PIECE) - 1, q = this.slots[k < 0 || k >= SLOTS ? 0 : k], u = s - (k + 1.5) * PIECE; return this.height(q.x + q.tx * u, q.z + q.tz * u, q.y + Math.abs(u) * 0.6); } // a ramp may climb on ahead of the wheel

  // ---- the road through a point ----------------------------------------------------------
  slot(x, z, y, tx, tz, wall) { // wall: 0 none, +1 it is on the left, -1 on the right
    const k = this.n; this.n = (this.n + 1) % SLOTS; const q = this.slots[k], m = this.samples[k]; q.x = x; q.z = z; q.y = y; q.tx = tx; q.tz = tz; q.wall = wall;
    m.x = x; m.z = z; m.y = this.height(x, z, y); m.tx = tx; m.tz = tz; m.nx = tz; m.nz = -tx; m.angle = Math.atan2(tx, tz); m.s = (k + 1.5) * PIECE; return k;
  }
  spot(x, z, heading, y = 1e9) { return this.samples[this.slot(x, z, y, Math.sin(heading), Math.cos(heading), 0)].s; }

  nearest(x, z) {
    const P = this.rider, mine = P && Math.abs(P.x - x) < 3 && Math.abs(P.z - z) < 3, y = mine ? P.y : this.base(x, z), go = mine ? P.heading - (P.slip || 0) : 0, R = this._near;
    let deep = 0, nx = 0, nz = 0, who = null; const w = this._w;
    if (!this.open) { this.edge(x, z, w); if (RIDER + 0.25 - w.d > deep) { deep = RIDER + 0.25 - w.d; nx = w.nx; nz = w.nz; who = 'wall'; } }
    for (const o of this.solids) {
      if (!o.on || o.y0 > y + TALL || o.y1 < y + 0.12) continue; if (o.top && o.top(x, z) < y + STEP_UP) continue;
      outline(o, x, z, w); if (RIDER - w.d > deep) { deep = RIDER - w.d; nx = w.nx; nz = w.nz; who = o; }
    }
    if (mine) this.hit = who; // who is being leaned on, for the fight to ask
    let tx = Math.sin(go), tz = Math.cos(go), side = 0;
    if (deep > 0) { const k = nz * tx - nx * tz; tx = k < 0 ? -nz : nz; tz = k < 0 ? nx : -nx; if (Math.abs(k) < 1e-6) { tx = nz; tz = -nx; } side = tz * -nx + -tx * -nz > 0 ? 1 : -1; } // along the wall, on the side the nose already points to
    const k = this.slot(x, z, y, tx, tz, side); R.index = k; R.sample = this.samples[k]; R.lateral = side ? side * (WD + deep) : 0; R.s = R.sample.s; return R;
  }
  interpAt(s) {
    const k = Math.floor(s / PIECE) - 1, i = k < 0 || k >= SLOTS ? 0 : k, q = this.slots[i], m = this.samples[i], u = k === i ? s - (k + 1.5) * PIECE : 0, o = this._out[this._i = (this._i + 1) % 8];
    o.x = q.x + q.tx * u; o.z = q.z + q.tz * u; o.y = this.height(o.x, o.z, q.y); o.tx = q.tx; o.tz = q.tz; o.nx = m.nx; o.nz = m.nz; o.angle = m.angle; o.s = s; return o;
  }
  sampleAt(s) { return this.interpAt(s); }
  // the way a thrown thing glances off: along whatever is close
  glance(x, z, y, go) {
    const w = this._w; let best = 2.4, nx = 0, nz = 0; if (!this.open) { this.edge(x, z, w); if (w.d < best) { best = w.d; nx = w.nx; nz = w.nz; } }
    for (const o of this.solids) { if (!o.on || o.y0 > y + TALL || o.y1 < y + 0.12) continue; outline(o, x, z, w); if (w.d < best) { best = w.d; nx = w.nx; nz = w.nz; } }
    let tx = Math.sin(go), tz = Math.cos(go); if (nx || nz) { const k = nz * tx - nx * tz; tx = k < 0 ? -nz : nz; tz = k < 0 ? nx : -nx; } return this.samples[this.slot(x, z, y, tx, tz, 0)].s;
  }
  // push a loose thing (a rider's elbow, a wheel) out of what is solid
  clear(p, r, y) {
    const w = this._w; if (!this.open) { this.edge(p.x, p.z, w); if (w.d < r) { p.x += w.nx * (r - w.d); p.z += w.nz * (r - w.d); } }
    for (const o of this.solids) { if (!o.on || o.y0 > y + 0.3 || o.y1 < y - 0.1 || o.top) continue; outline(o, p.x, p.z, w); if (w.d < r) { const k = Math.min(r - w.d, 0.6); p.x += w.nx * k; p.z += w.nz * k; } }
  }
  // room round a point: distance to the closest solid or the wall
  room(x, z, skip = null) { const w = this._w; let d = this.edge(x, z, w).d; for (const o of this.solids) if (o.on && o !== skip && o.y0 < 2) d = Math.min(d, outline(o, x, z, w).d); return d; }

  // first solid a line meets: distance, or null. Rays go through nothing either
  ray(ox, oy, oz, dx, dy, dz, far, want = null) {
    let best = far, who = null, bn = null;
    for (const o of this.solids) {
      if (!o.on || o.ghost || (want && !want(o))) continue; const px = ox - o.x, pz = oz - o.z; let t0 = 0, t1 = best;
      const slab = (p, d, a, b) => { if (Math.abs(d) < 1e-7) return p >= a && p <= b; let q = (a - p) / d, e = (b - p) / d; if (q > e) { const t = q; q = e; e = t; } t0 = Math.max(t0, q); t1 = Math.min(t1, e); return t0 <= t1; };
      if (!slab(oy, dy, o.y0, o.y1)) continue;
      if (o.r) { const a = dx * dx + dz * dz, b = px * dx + pz * dz, c = px * px + pz * pz - o.r * o.r; if (a < 1e-8) { if (c > 0) continue; } else { const q = b * b - a * c; if (q < 0) continue; const e = Math.sqrt(q); t0 = Math.max(t0, (-b - e) / a); t1 = Math.min(t1, (-b + e) / a); if (t0 > t1) continue; } }
      else { const u = px * o.c - pz * o.s, v = px * o.s + pz * o.c, du = dx * o.c - dz * o.s, dv = dx * o.s + dz * o.c; if (!slab(u, du, -o.hx, o.hx) || !slab(v, dv, -o.hz, o.hz)) continue; }
      if (t0 > 0.05 && t0 < best) { best = t0; who = o; bn = t0; }
    }
    return who ? { t: bn, o: who } : null;
  }

  // ---- everything else a stage is asked and an arena answers with no -------------------------
  isInTunnel() { return false; } tunnelAt() { return 0; } isOnBridge() { return false; } isInVillage() { return false; } zoneAt() { return 'arena'; }
  setLightDim() {}
  build(scene, renderer, opts) { this.world = this.make(scene, renderer, opts); }
  dispose() { for (const d of this.disposables) d.dispose?.(); this.disposables.length = 0; this.world?.dispose(); }
}
