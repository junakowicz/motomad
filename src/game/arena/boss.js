import * as THREE from 'three';
import { circle, box, turn } from './floor.js';

// ---------------------------------------------------------------------------
// What every machine in every arena is made of. A boss file extends Boss and
// fills in four things: how it is built, how it wakes, how it thinks (a
// generator: `yield 0.8` waits, `yield () => done` waits for something), and
// how it falls. Everything solid, everything you can shoot, everything that
// comes off and lies there goes through here, so guns, physics and the bench
// only ever have to know this file.
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _b = new THREE.Box3(), _m = new THREE.Matrix4();
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

// A place that hurts. Shut it is as hard as the rest; `open` it takes the round.
// It also looks like a rocket tower to the gun on the bike, which finds it by itself.
export class Weak {
  constructor(boss, obj, { x = 0, y = 0, z = 0, r = 1.5, life = Infinity, open = false, name = '', glow = null, onBreak = null, onHit = null } = {}) {
    Object.assign(this, { boss, obj, off: new THREE.Vector3(x, y, z), r, life, max: life, open, name, glow, onBreak, onHit, gone: false, heat: 0 }); this.pos = new THREE.Vector3(); this.headPos = this.pos; this.mesh = { position: this.pos };
  }
  get dead() { return this.gone || !this.open || !this.boss.alive; }
  get hp() { return 1e6; } get maxHp() { return 1e6; }
  // dmg in pistol rounds, already weighed by what the gun can do against armour. true when it counted
  hit(dmg, kind, point) {
    const B = this.boss; if (this.gone || !this.open || !B.alive) return false; const d = Math.min(dmg, this.life); this.life -= d; this.heat = 1; B.wound(d, this, kind, point); this.onHit?.(d, kind);
    if (this.life <= 1e-4 && !this.gone) { this.gone = true; this.open = false; B.fight.broke(this); this.onBreak?.(this); } return true;
  }
}

export class Boss {
  constructor(fight) {
    this.fight = fight; this.g = fight.g; this.floor = fight.floor; this.place = fight.place; this.def = fight.def; this.sound = fight.sound; this.make = fight.place.make; this.r = fight.place.r; this.disp = fight.place.disp;
    this.root = new THREE.Group(); this.g.scene.add(this.root); this.parts = []; this.weaks = []; this.loose = []; this.jobs = []; this.t = 0;
    this.lifeMax = this.life = this.def.life || 1; this.level = 0; this.alive = true; this.daze = 0; this._dazeCd = 0;
  }
  // ---- to fill in -------------------------------------------------------------------------------
  build() {} // models, solids, weak spots. Called once
  start() {} // back to the first second of the fight: called for every try, after build
  wake(k) { void k; } // the entrance: 0 asleep .. 1 ready
  *brain() {} // what it does, for as long as it lives
  update(dt) { void dt; } // how it moves, every frame, asleep or not
  hurt(level) { void level; } // 1 and 2: a third of its life is gone, and another
  *fall() { yield 2; } // how it ends
  heart() { return { x: this.root.position.x, y: 8, z: this.root.position.z }; } // the point the view leans towards

  // ---- time ----------------------------------------------------------------------------------------
  run(gen, tag = '') { const j = { gen, tag, wait: 0, until: null }; this.jobs.push(j); return j; }
  stop(tag) { this.jobs = this.jobs.filter((j) => (tag === undefined ? false : j.tag !== tag)); }
  tick(dt) {
    this.t += dt; if (this._dazeCd > 0) this._dazeCd -= dt; if (this.daze > 0) this.daze -= dt; const k = this.daze > 0 ? 0.55 : 1;
    for (const j of [...this.jobs]) { if (j.until) { if (!j.until()) continue; j.until = null; } else if ((j.wait -= dt * k) > 0) continue; let n = 0; while (n++ < 9) { const r = j.gen.next(); if (r.done) { this.jobs = this.jobs.filter((q) => q !== j); break; } if (typeof r.value === 'function') { if (!r.value()) { j.until = r.value; break; } } else { j.wait += r.value || 0; if (j.wait > 0) break; } } }
    this.update(dt); this._loose(dt); this.settle(dt);
  }

  // ---- solid ------------------------------------------------------------------------------------------
  // A piece of the body nobody passes through, riding on `obj`: {r} or {w,d}, at x,z in its frame, from y0 to y1 above its origin.
  // run: what it costs to be run over by it, press: whether it can come down on you (feet)
  solid(obj, { r = 0, w = 0, d = 0, x = 0, z = 0, y0 = 0, y1 = 4, run = 46, name = 'body', press = false, skin = true } = {}) {
    const o = r ? circle(0, 0, r, 0, 1) : box(0, 0, w, d); Object.assign(o, { obj, lx: x, lz: z, h0: y0, h1: y1, run, name, press, boss: this, skin, fresh: true, vy: 0, ya: 0 }); this.parts.push(o); this.floor.solids.push(o); return o;
  }
  drop(o) { o.on = false; } // no longer there
  settle(dt) { // put the solids and the weak spots where the model is now
    this.root.updateMatrixWorld(); for (const o of this.parts) { if (!o.obj) continue; const e = o.obj.matrixWorld.elements, y = e[13]; _p.set(o.lx, 0, o.lz).applyMatrix4(o.obj.matrixWorld); const ya = Math.atan2(e[8], e[10]);
      if (o.fresh || !(dt > 0)) { o.vx = o.vz = o.w = o.vy = 0; if (dt > 0) o.fresh = false; } else { const k = 1 / dt, f = 0.5; o.vx += ((_p.x - o.x) * k - o.vx) * f; o.vz += ((_p.z - o.z) * k - o.vz) * f; o.vy += ((y + o.h0 - o.y0) * k - o.vy) * f; o.w += (wrap(ya - o.ya) * k - o.w) * f; }
      o.x = _p.x; o.z = _p.z; o.ya = ya; if (!o.r) turn(o, ya); o.y0 = y + o.h0; o.y1 = y + o.h1; }
    for (const w of this.weaks) { w.pos.copy(w.off).applyMatrix4(w.obj.matrixWorld); w.heat = Math.max(0, w.heat - dt * 5); if (w.glow) w.glow(w.open && this.alive ? 1 : 0, w.heat); }
  }
  weak(obj, o) { const w = new Weak(this, obj, o); this.weaks.push(w); return w; }

  // ---- life ----------------------------------------------------------------------------------------------
  wound(d, weak, kind, point) {
    if (!this.alive) return; this.life = Math.max(0, this.life - d); this.fight.log.dealt += d; if (weak) this.fight.idle = Math.max(0, this.fight.idle - d * 30); /* sparks on the plate are not a fight, and one lucky round is not much of one */ void kind; void point;
    const l = this.life <= this.lifeMax / 3 ? 2 : this.life <= this.lifeMax * 2 / 3 ? 1 : 0; while (this.level < l) { this.level++; this.fight.stage(this.level); this.hurt(this.level); } if (this.life <= 1e-3) this.die();
  }
  die() { if (!this.alive || this.fight.phase === 'lost') return; // whoever goes down first has lost
    this.alive = false; this.life = 0; this.jobs.length = 0; for (const w of this.weaks) w.open = false; this.fight.fell(); }
  // What a strange gun does to forty metres of steel: shoved, pulled, parked, tied up, dusted with spores. A stumble, and not again for a while
  affect(kind, k = 1) { if (this._dazeCd > 0 || !this.alive) return false; this._dazeCd = 9; this.daze = clamp(0.5 + 0.5 * k, 0.3, 1.2); this.stagger?.(kind); return true; }

  // ---- things that come off ----------------------------------------------------------------------------------
  // Let go of a piece: it flies, lands with its weight, and stays there as something solid
  shed(obj, { vx = 0, vz = 0, up = 3, spin = [0, 0, 0], rest = null, low = 0.6, solid = true, smoke = 0, weight = 1, after = null } = {}) {
    this.g.scene.attach(obj); const l = { obj, v: new THREE.Vector3(vx, up, vz), w: spin, rest, low, solid, smoke, weight, t: 0, hits: 0, after }; this.loose.push(l); for (const o of this.parts) if (o.obj === obj || isUnder(o.obj, obj)) o.on = false; return l;
  }
  _loose(dt) {
    const F = this.fight, G = this.g; for (const l of this.loose) {
      const o = l.obj; if (l.smoke > 0) { l.smoke -= dt * 0.03; if (Math.random() < dt * 7) G.smoke.column?.({ x: o.position.x, y: o.position.y + 1, z: o.position.z }, 1, 0.8 * Math.min(1, l.smoke)); } if (l.done) continue; l.t += dt; l.v.y -= 15 * dt; o.position.addScaledVector(l.v, dt);
      if (l.hits) { const k = 1 - Math.exp(-dt * 7), R = l.rest || { x: 0, z: 0 }; o.rotation.x += wrap(R.x - o.rotation.x) * k; o.rotation.z += wrap(R.z - o.rotation.z) * k; } else { o.rotation.x += l.w[0] * dt; o.rotation.y += l.w[1] * dt; o.rotation.z += l.w[2] * dt; }
      const g = this.floor.base(o.position.x, o.position.z) + l.low, e = this.floor.edge(o.position.x, o.position.z); if (e.d < 3) { o.position.x += e.nx * (3 - e.d); o.position.z += e.nz * (3 - e.d); l.v.x *= 0.5; l.v.z *= 0.5; }
      if (o.position.y < g) { const hit = -l.v.y; o.position.y = g; l.v.y = hit > 3 ? hit * 0.16 : 0; const f = l.hits ? Math.exp(-dt * 3) : 0.6; l.v.x *= f; l.v.z *= f; if (hit > 2.5) { F.slam(o.position.x, o.position.z, clamp(0.25 * l.weight * hit / 6, 0.2, 1.4)); } l.hits++; }
      if (l.hits && Math.hypot(l.v.x, l.v.z) < 0.5 && Math.abs(l.v.y) < 0.5 && l.t > 0.9) { l.done = true; if (l.solid) this.wreckSolid(o); l.after?.(o); }
    }
  }
  wreckSolid(obj, more) { const o = footprint(obj); if (!o) return null; Object.assign(o, { boss: null, name: 'wreck', loose: true, ...more }); this.floor.solids.push(o); F_room(this, o); return o; }
  setLevelZero() { for (const l of this.loose) l.obj.removeFromParent(); this.loose.length = 0; this.floor.solids = this.floor.solids.filter((o) => !o.loose); this.place.solids = this.floor.solids; for (const o of this.parts) { o.on = true; o.fresh = true; } this.jobs.length = 0; this.life = this.lifeMax; this.level = 0; this.alive = true; this.t = 0; this.daze = this._dazeCd = 0; for (const w of this.weaks) { w.life = w.max; w.gone = false; w.open = false; w.heat = 0; } }
}
const isUnder = (o, top) => { for (let p = o; p; p = p.parent) if (p === top) return true; return false; };
function F_room(B, o) { B.fight.freeRider(o); }

// the outline on the floor of a thing at rest, turned the way it lies
export function footprint(obj, pad = -0.15) {
  obj.updateWorldMatrix(true, true); _b.makeEmpty(); const inv = _m.copy(obj.matrixWorld).invert(), q = new THREE.Box3(), M = new THREE.Matrix4(); obj.traverse((c) => { if (!c.isMesh || !c.visible) return; if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); q.copy(c.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(inv, c.matrixWorld)); _b.union(q); }); if (_b.isEmpty()) return null;
  const e = obj.matrixWorld.elements, s = [_b.max.x - _b.min.x, _b.max.y - _b.min.y, _b.max.z - _b.min.z]; let best = 0, ry = 0; for (let a = 0; a < 3; a++) { const x = e[a * 4], z = e[a * 4 + 2], l = Math.hypot(x, z) * s[a]; if (l > best) { best = l; ry = Math.atan2(x, z); } }
  const c = Math.cos(ry), n = Math.sin(ry); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { _q.set(i & 1 ? _b.max.x : _b.min.x, i & 2 ? _b.max.y : _b.min.y, i & 4 ? _b.max.z : _b.min.z).applyMatrix4(obj.matrixWorld); const u = _q.x * c - _q.z * n, v = _q.x * n + _q.z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); y1 = Math.max(y1, _q.y); }
  const u = (u0 + u1) / 2, v = (v0 + v1) / 2; return box(u * c + v * n, -u * n + v * c, Math.max(0.4, u1 - u0 + pad * 2), Math.max(0.4, v1 - v0 + pad * 2), ry, -1, y1 - 0.1);
}
