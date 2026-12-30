import * as THREE from 'three';
import { Herd, poseBeast, BODY } from './beasts.js';
import { QUARRY } from './quarry.js';
import { grunge } from './materials.js';
import { buildGun, cycleGun, fireGun } from './guns.js';
import { getEquippedWeapon, gunModel } from './weapons.js';
import { play } from '../ui/uiSound.js';

// ---------------------------------------------------------------------------
// The hunt: first person, feet planted, the town in front of you. Animals break
// from behind whatever stands there, cross the open and go to ground again.
// HubWorld hands over its camera; HubScreen reads `state` and draws the words.
// ---------------------------------------------------------------------------
const EYE = 1.55, FOV = 58, CLIP = { pistol: 8, smg: 24, scatter: 5, rail: 5, thumper: 4 }, RELOAD = 0.95, R = Math.random;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (k, dt) => 1 - Math.exp(-dt * k);
const turnTo = (a, b, k) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return a + d * k; };

export class Hunt {
  constructor(hub, kind, { mean = 0, n = 0 } = {}) { // mean: every one of them comes for you. n: how many
    this.hub = hub; this.kind = kind; this.all = mean; this.B = BODY[kind]; this.q = n ? { ...QUARRY[kind], n } : QUARRY[kind]; this.mat = grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { attr: true, local: true, amt: 0.6, dust: 0.04, scale: 1.1, bump: 0.0012, worn: true }); this.herd = new Herd(kind, this.mat); this.live = []; this.bits = [];
    const w = (this.w = getEquippedWeapon()); this.cd = Math.min(0.6, w.cd); this.clip = CLIP[w.base] || 8;
    this.state = { phase: 'ready', left: this.q.n, hits: 0, out: 0, ammo: this.clip, clip: this.clip, reload: false, bitten: 0, hot: false, gun: w.name };
    this.aim = new THREE.Vector2(0, -0.1); this.mouse = false; this.trigger = false; this.cool = 0; this.wait = 0.5; this.kick = 0; this.sway = new THREE.Vector2(); this.t = 0; this.spent = 0; this.ray = new THREE.Raycaster(); this.hurt = 0;
    this.suns = hub.scene.children.filter((o) => o.isDirectionalLight).map((l) => [l, l.intensity]); if (!hub.def.night) for (const [l, i] of this.suns) l.intensity = i * 0.68; // the ground glares at eye level
    const C = hub.camera; this.old = { fov: C.fov, near: C.near }; C.fov = FOV; C.near = 0.06; this.lens();
    this.hold = new THREE.Group(); this.gun = buildGun(gunModel(w.id), hub.pm.mat, w.lvl || 1); this.gun.group.rotation.y = Math.PI; this.gun.group.traverse((o) => { o.castShadow = false; o.frustumCulled = false; }); this.hold.add(this.gun.group); C.add(this.hold); hub.scene.add(C);
    this.flash = new THREE.Sprite(this.puffMat(0xffc060, true)); this.flash.visible = false; this.hold.add(this.flash); this.flash.position.set(this.gun.muzzle[0], this.gun.muzzle[1], -this.gun.muzzle[2] - 0.05);
    this.glow = new THREE.PointLight(0xffa040, 0, 9, 1.6); hub.scene.add(this.glow);
    this.dustMat = this.puffMat(0xb09a78); this.featherMat = this.puffMat(0xd8d2c4);
    this.hid = [hub.player.g, hub.bikePin, hub.lootPin, ...hub.folk.map((f) => f.group), ...hub.npcs.map((n) => n.pin)]; // nobody stands about in the line of fire
    this.walls = hub.scene.children.flatMap((o) => { const l = []; o.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && m.geometry.index !== undefined && m !== hub.sky.dome && !this.within(m, hub.player.g) && !hub.folk.some((f) => this.within(m, f.group)) && !this.within(m, C)) l.push(m); }); return l; });
    this.stand();
  }
  within(o, g) { for (let p = o; p; p = p.parent) if (p === g) return true; return false; }
  lens() { const C = this.hub.camera; C.fov = C.aspect < 1 ? 74 : FOV; C.updateProjectionMatrix(); }

  puffMat(c, add = false) {
    if (!this.tex) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), G = g.createRadialGradient(32, 32, 2, 32, 32, 31); G.addColorStop(0, 'rgba(255,255,255,.95)'); G.addColorStop(0.45, 'rgba(255,255,255,.5)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(0, 0, 64, 64); this.tex = new THREE.CanvasTexture(cv); }
    const m = new THREE.SpriteMaterial({ map: this.tex, color: c, transparent: true, depthWrite: false, depthTest: !add, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }); (this.mats ||= []).push(m); return m;
  }

  // ---- where to stand ------------------------------------------------------------
  free(x, z, pad = 0.3) { const H = this.hub; return H.walkable(x, z) && !H.colliders.some((c) => { const dx = x - c.x, dz = z - c.z; return c.r ? dx * dx + dz * dz < (c.r + pad) ** 2 : Math.abs(dx * c.c - dz * c.s) < c.w + pad && Math.abs(dx * c.s + dz * c.c) < c.d + pad; }); }
  clear(ax, az, bx, bz, pad) { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 0.45); for (let i = 0; i <= n; i++) if (!this.free(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, pad)) return false; return true; }
  sees(x, y, z) { const o = this._eye.set(this.x, this.y, this.z), d = this._dir.set(x - o.x, y - o.y, z - o.z), far = d.length() - 0.6; this.ray.set(o, d.normalize()); this.ray.near = 0; this.ray.far = far; const hit = this.ray.intersectObjects(this.walls, false).length; this.ray.far = Infinity; return !hit; }
  stand() { // flat ground says nothing about a net or a sign at eye level: look first, and try another yard if something is in the way
    this._eye = new THREE.Vector3(); this._dir = new THREE.Vector3(); let best = null;
    const up = this.kind === 'duck', sky = (i) => { const a = this.yaw + (i / 13 - 0.5) * 1.6 * this.half; return this.sees(this.x + Math.sin(a) * 12, this.y + 2, this.z + Math.cos(a) * 12); }; // ducks: it is the air that has to be free
    for (let i = 0; i < 3; i++) { // every look goes through a whole town of triangles, so eight of them, and a few more only when one was blocked
      this.spot(); this.lanes(); const shut = new Set(); let n = 0;
      for (const p of this.paths) { if (n >= (shut.size ? 14 : 8)) break; const [, m] = p, free = up ? sky((n * 5) % 14) : this.sees(m[0], this.hub.floor(m[0], m[1]) + Math.max(0.3, this.B.y), m[1]); n++; if (!free) shut.add(p); }
      const k = 1 - shut.size / n, open = this.paths.filter((p) => up || !shut.has(p));
      if (!best || k > best.k) best = { k, x: this.x, y: this.y, z: this.z, yaw: this.yaw, half: this.half, paths: open.length >= 5 ? open : this.paths }; if (k > 0.7) break;
    }
    this.view = best.k; for (const q of ['x', 'y', 'z', 'yaw', 'half', 'paths']) this[q] = best[q];
  }
  spot() { // the yard with the most open ground in view, looking at the town's good side
    let best = null, bs = -1e9; const S = this.hub.player, green = []; for (const im of this.hub.flora.meshes) { const m = im.instanceMatrix.array; for (let i = 0; i < m.length; i += 16) if (Math.abs(m[i + 12]) < 24 && Math.abs(m[i + 14]) < 24) green.push([m[i + 12], m[i + 14]]); }
    for (let i = 0; i < 70; i++) {
      const x = i ? clamp(S.x + (R() - 0.5) * 22, -17, 17) : S.x, z = i ? clamp(S.z + (R() - 0.5) * 22, -17, 17) : S.z; if (!this.free(x, z, 0.9)) continue;
      for (const o of [-0.5, 0, 0.5]) { const yaw = -Math.PI * 0.75 + o; let s = -Math.hypot(x, z) * 0.35, near = 0; for (const [gx, gz] of green) { const dx = gx - x, dz = gz - z, d = Math.hypot(dx, dz); if (d < 1.6 || (d < 5 && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d > 0.75)) near++; } s -= Math.min(26, near * 1.2);
        for (let a = -3; a <= 3; a++) for (let d = 1.5; d < 17; d += 1.5) { const h = yaw + a * 0.17, px = x + Math.sin(h) * d, pz = z + Math.cos(h) * d; if (this.free(px, pz, 0.1)) s += d < 4 ? 1.5 : 1; else if (d < 6) { s -= 4; break; } else { s += 0.5; break; } }
        if (s > bs) { bs = s; best = [x, z, yaw]; } }
    }
    const [x, z, yaw] = best || [S.x, S.z, -Math.PI * 0.75]; this.x = x; this.z = z; this.yaw = yaw; this.y = this.hub.floor(x, z) + EYE;
  }
  lanes() { // open ground you can see, and the hidden ground each patch can be reached from
    const seen = [], dark = []; const half = Math.atan(Math.tan((FOV * Math.PI) / 360) * Math.min(this.hub.camera.aspect, 1.9));
    for (let x = -20; x <= 20; x += 0.8) for (let z = -20; z <= 20; z += 0.8) {
      const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz); if (d < 5.5 || d > 21 || !this.free(x, z, 0.35)) continue;
      let a = Math.atan2(dx, dz) - this.yaw; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); const los = this.clear(this.x, this.z, x, z, 0.02);
      if (a < half * 0.82 && los && d > 5 && d < (this.kind === 'rat' ? 10.5 : 16)) seen.push([x, z]); else if ((a > half + 0.12 && a < half + 0.8) || (a < half && !los)) dark.push([x, z]);
    }
    this.paths = []; const any = (l) => l[Math.floor(R() * l.length)];
    for (let i = 0; i < 1500 && this.paths.length < 40 && seen.length && dark.length; i++) { const a = any(dark), m = any(seen), b = any(dark); if (Math.hypot(a[0] - m[0], a[1] - m[1]) > 12 || Math.hypot(b[0] - m[0], b[1] - m[1]) > 12 || Math.hypot(a[0] - b[0], a[1] - b[1]) < 3) continue; if (this.clear(...a, ...m, 0.25) && this.clear(...m, ...b, 0.25)) this.paths.push([a, m, b]); }
    while (this.paths.length < 6) { const s = this.paths.length % 2 ? 1 : -1, r = (k, d) => [this.x + Math.sin(this.yaw + k) * d, this.z + Math.cos(this.yaw + k) * d]; this.paths.push([r(s * (half + 0.2), 9), r(s * 0.1, 7 + R() * 3), r(-s * (half + 0.2), 9)]); }
    this.half = half;
  }

  // ---- input -----------------------------------------------------------------------
  point(nx, ny) { this.aim.set(clamp(nx, -1, 1), clamp(ny, -1, 1)); }
  begin() { if (this.state.phase === 'ready') { this.state.phase = 'on'; this.wait = 0.7; } }
  reload() { const s = this.state; if (s.phase === 'on' && !s.reload && s.ammo < s.clip) { s.reload = true; this.rt = RELOAD; play('reload'); } }
  finish() { if (this.state.phase === 'on' || this.state.phase === 'ready') this.state.phase = 'done'; }

  // ---- animals ----------------------------------------------------------------------
  spawn() {
    const o = this.herd.make(), a = { ...o, t: R() * 9, phase: R(), run: 1, dead: 0, leg: 0, pause: 0, v: 0 }; this.spent++;
    if (this.kind === 'duck') {
      const s = R() < 0.5 ? 1 : -1, d = 9 + R() * 8, at = (k, dd, y) => new THREE.Vector3(this.x + Math.sin(this.yaw + k) * dd, y, this.z + Math.cos(this.yaw + k) * dd), base = this.y - EYE;
      if (R() < 0.45) { const [m] = [this.paths[Math.floor(R() * this.paths.length)][1]]; a.a = new THREE.Vector3(m[0], base + 0.2, m[1]); a.b = at(s * (this.half + 0.35), d + 5, base + 7 + R() * 3); a.up = true; } // flushed off the ground
      else { a.a = at(s * (this.half + 0.25), d, base + 2.6 + R() * 3); a.b = at(-s * (this.half + 0.3), d + R() * 5 - 2, base + 3.4 + R() * 3.6); }
      a.pos = a.a.clone(); a.dir = a.b.clone().sub(a.a); a.len = a.dir.length(); a.dir.normalize(); a.hp = 1; a.speed = this.B.v + R() * 1.4 + this.spent * 0.05;
      if (a.up) this.puff(a.pos, 5, this.featherMat, 0.25);
    } else {
      const p = this.paths[Math.floor(R() * this.paths.length)]; a.path = R() < 0.5 ? p : [...p].reverse(); a.pos = new THREE.Vector3(a.path[0][0], 0, a.path[0][1]); a.leg = 1; a.speed = this.B.v * (1 + R() * 0.22) + this.spent * 0.08; a.hp = this.B.hp; a.h = Math.atan2(a.path[1][0] - a.pos.x, a.path[1][1] - a.pos.z);
      a.mean = !!this.all || this.B.mean > 0 && this.spent > 2 && this.spent % this.B.mean === 0;
    }
    this.hub.scene.add(a.group); this.live.push(a); this.step(a, 0);
  }
  step(a, dt) {
    a.t += dt; const H = this.hub, g = a.group;
    if (a.dead) {
      a.dead += dt; const f = a.floor;
      if (a.pos.y > f || a.vel.y > 0) { a.vel.y -= 13 * dt; a.pos.addScaledVector(a.vel, dt); if (a.pos.y <= f) { a.pos.y = f; if (!a.landed) { a.landed = true; this.puff(a.pos, 4, this.dustMat, 0.4); } a.vel.multiplyScalar(0.3); a.vel.y = 0; } } else { a.pos.x += a.vel.x * dt; a.pos.z += a.vel.z * dt; a.vel.multiplyScalar(Math.exp(-dt * 6)); }
      const k = 1 - Math.exp(-a.dead * 9); g.rotation.z = a.side * (this.kind === 'duck' ? (a.landed ? 2.8 : a.dead * 9) : this.B.roll * k); if (this.kind === 'duck' && !a.landed) g.rotation.x = 0.9;
      g.position.copy(a.pos); if (this.kind !== 'duck') g.position.y += this.B.lift * k; else g.position.y += 0.1; if (a.dead > 2.2) g.position.y -= (a.dead - 2.2) * 0.7;
      a.run *= Math.exp(-dt * 7); poseBeast(this.kind, a.p, { phase: a.phase, run: a.run, t: 0, glide: 0.7 }); return a.dead < 3.2;
    }
    if (this.kind === 'duck') {
      a.phase += dt * (a.up && a.v < 3 ? 6.5 : 4.6); a.v += a.speed * dt; a.pos.copy(a.a).addScaledVector(a.dir, a.v); a.pos.y += Math.sin(a.t * 2.2) * 0.22; g.position.copy(a.pos); g.rotation.set(-Math.asin(clamp(a.dir.y, -1, 1)) * 0.8, Math.atan2(a.dir.x, a.dir.z), Math.sin(a.t * 1.7) * 0.18); poseBeast('duck', a.p, { phase: a.phase, t: a.t }); return a.v < a.len;
    }
    let tx, tz; const P = a.pos; if (a.charge) { tx = this.x; tz = this.z; } else [tx, tz] = a.path[a.leg]; const dx = tx - P.x, dz = tz - P.z, l = Math.hypot(dx, dz);
    if (a.pause > 0) { a.pause -= dt; if (a.pause <= 0 && a.mean && this.clear(P.x, P.z, this.x, this.z, 0.02)) { a.charge = true; play('snarl'); } } else if (a.charge && l < 1.35) { this.bite(); a.charge = false; a.mean = false; a.leg = 2; a.speed = 6.5; } else if (l < 0.25) { if (a.leg === 2) return false; a.leg = 2; a.pause = this.B.stop + R() * 0.8; }
    const go = a.pause > 0 ? 0 : 1; a.run += (go - a.run) * ease(go ? 9 : 14, dt); const s = Math.min(l, a.speed * a.run * (a.charge ? 1.15 : 1) * (a.stun > 0 ? 0.15 : 1) * dt); if (l > 1e-3) { P.x += (dx / l) * s; P.z += (dz / l) * s; if (go) a.h = turnTo(a.h, Math.atan2(dx, dz), ease(10, dt)); else if (a.mean) a.h = turnTo(a.h, Math.atan2(this.x - P.x, this.z - P.z), ease(8, dt)); }
    a.phase += s / this.B.gait; a.stun = (a.stun || 0) - dt; a.hop = 0; if (this.B.hop) { const u = (a.t * 0.75) % 1; a.hop = u < 0.5 ? Math.sin(u * 2 * Math.PI) * this.B.hop * a.run : 0; a.nose = u < 0.5 ? -Math.cos(u * 2 * Math.PI) * 0.75 * a.run : 0; } P.y = H.floor(P.x, P.z) + a.hop; g.position.copy(P); g.rotation.set(a.nose || 0, a.h, 0); poseBeast(this.kind, a.p, { phase: a.phase, run: a.run, t: a.t });
    if (go && this.kind === 'coyote' && R() < dt * 5) this.puff(P, 1, this.dustMat, 0.25); return true;
  }
  bite() { this.hurt = 1; this.kick += 0.2; this.state.bitten++; this.state.hits = Math.max(0, this.state.hits - 1); play('bite'); }

  // ---- shooting ----------------------------------------------------------------------
  middle(a, v) { return v.set(a.pos.x, a.pos.y + this.B.y, a.pos.z); }
  under(slack = 1) { // the animal under the sight that no wall is in front of
    const ray = this.ray, m = (this._m ||= new THREE.Vector3()); ray.setFromCamera(this.aim, this.hub.camera); let hit = null, bd = 1e9; const wide = 1 + ((this.w.pellets || 1) - 1) * 0.09;
    for (const a of this.live) { if (a.dead) continue; this.middle(a, m); const d = m.distanceTo(ray.ray.origin), off = ray.ray.distanceToPoint(m), r = (this.B.r + d * 0.012) * wide * slack; if (off < r && off / r + d * 0.01 < bd && ray.ray.direction.dot(this._v.copy(m).sub(ray.ray.origin)) > 0) { bd = off / r + d * 0.01; hit = a; } }
    return hit;
  }
  wall(far) { this.ray.near = 0.5; this.ray.far = far; const h = this.ray.intersectObjects(this.walls, false); this.ray.far = Infinity; this.ray.near = 0; return h[0] || null; }
  fire() {
    const s = this.state; if (s.phase !== 'on' || s.reload || this.cool > 0) return; if (!s.ammo) { this.reload(); return; }
    s.ammo--; this.cool = this.cd; this.kick = 1; fireGun(this.gun); this.flash.visible = true; this.flash.material.rotation = R() * 6; this.flash.scale.setScalar(0.16 + R() * 0.1); this.glow.intensity = 26; play(this.w.base === 'smg' ? 'rattle' : 'shot');
    const a = this.under(); let at = null;
    if (a) { const m = this.middle(a, new THREE.Vector3()), d = m.distanceTo(this.ray.ray.origin), w = this.wall(d - 0.6); if (w) at = w.point; else { this.wound(a); at = m; } } else at = this.wall(60)?.point;
    if (at && !(a && a.dead)) this.puff(at, 3, this.dustMat, 0.3);
    if (at && this.w.boom) { this.puff(at, 9, this.dustMat, 0.9); const m = new THREE.Vector3(); for (const b of this.live) if (!b.dead && this.middle(b, m).distanceTo(at) < 2.4) { b.hp = 1; this.wound(b); } }
    if (!s.ammo) this.reload();
  }
  wound(a) { // shells crack before they give
    if (--a.hp > 0) { a.stun = 0.35; this.puff(this.middle(a, new THREE.Vector3()), 4, this.dustMat, 0.2); play('crack'); return; }
    this.kill(a);
  }
  kill(a) {
    a.dead = 0.001; a.side = R() < 0.5 ? 1 : -1; const D = this.ray.ray.direction, v = this.kind === 'duck' ? a.dir.clone().multiplyScalar(a.speed * 0.6) : new THREE.Vector3(Math.sin(a.h), 0, Math.cos(a.h)).multiplyScalar(a.speed * a.run * 0.6); v.addScaledVector(D, 2); v.y = this.kind === 'duck' ? 0.5 : 1.6; a.vel = v;
    a.floor = this.kind === 'duck' ? Math.max(-1.2, this.hub.floor(a.pos.x, a.pos.z)) : a.pos.y - (a.hop || 0); this.puff(this.middle(a, new THREE.Vector3()), this.kind === 'duck' ? 8 : 4, this.kind === 'duck' ? this.featherMat : this.dustMat, 0.3); this.state.hits++; play(this.B.cry);
  }
  puff(p, n, mat, k) { for (let i = 0; i < n && this.bits.length < 70; i++) { const m = mat.clone(), s = new THREE.Sprite(m); s.position.copy(p); s.scale.setScalar(k * 0.4); this.hub.scene.add(s); this.bits.push({ s, m, k, t: 0, l: 0.5 + R() * 0.5, v: new THREE.Vector3((R() - 0.5) * 2.2, 0.4 + R() * 1.5, (R() - 0.5) * 2.2).multiplyScalar(k * 2.2) }); } }

  // ---- every frame, after the town has moved and before it is drawn ------------------
  update(dt, C) {
    const s = this.state, H = this.hub, keys = H.keys; this.t += dt; this._v ||= new THREE.Vector3(); for (const o of this.hid) o.visible = false;
    if (s.phase !== 'done') { const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), ky = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0); this.push = kx || ky ? Math.min(1, (this.push || 0.3) + dt * 2.4) : 0; if (this.push) this.point(this.aim.x + (kx * dt * 1.25 * this.push) / Math.max(1, C.aspect * 0.7), this.aim.y + ky * dt * 1.25 * this.push); }
    this.sway.lerp(this.aim, ease(7, dt)); this.kick *= Math.exp(-dt * 11); this.hurt *= Math.exp(-dt * 2.2);
    const yaw = this.yaw - this.sway.x * 0.13, pitch = 0.02 + this.sway.y * 0.07 + this.kick * 0.008 + Math.sin(this.t * 1.3) * 0.002; // a turn of the head, never of the feet
    C.position.set(this.x, this.y + Math.sin(this.t * 1.7) * 0.006, this.z); C.rotation.order = 'YXZ'; C.rotation.set(pitch, yaw + Math.PI, Math.sin(this.t * 41) * this.hurt * 0.03); C.updateMatrixWorld();
    for (const l of H.fireLights) l.intensity *= 0.4; H.sky.dome.position.copy(C.position); H.U.hero.value.set(0, 1e4, 0); H.focus.set(this.x + Math.sin(this.yaw) * 11, 1, this.z + Math.cos(this.yaw) * 11); H.dust.material.uniforms.uP.value.set(H.focus.x, 0, H.focus.z); H.flora.update(C.position);

    // the gun follows the sight, dips to reload
    this.cool -= dt; if (s.reload) { this.rt -= dt; if (this.rt <= 0) { s.reload = false; s.ammo = s.clip; } }
    const dip = s.reload ? Math.sin(clamp(1 - this.rt / RELOAD, 0, 1) * Math.PI) : s.phase === 'on' ? 0 : 0.45, nar = Math.min(1, C.aspect), long = this.w.base === 'pistol' ? 0 : 0.06; this.dip = (this.dip ?? 1) + (dip - (this.dip ?? 1)) * ease(12, dt);
    this.hold.position.set(0.125 * nar + this.aim.x * 0.05, -0.205 - this.dip * 0.16 + this.aim.y * 0.03, -0.4 - long + this.kick * 0.045); this.hold.rotation.set(this.aim.y * 0.3 + this.kick * 0.2 - this.dip * 0.7, -this.aim.x * 0.45 * nar + 0.06, 0); cycleGun(this.gun, dt); this.flash.visible = this.flash.visible && this.gun.t < 0.045; this.glow.intensity *= Math.exp(-dt * 30); this.glow.position.copy(C.position).addScaledVector(this._v.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 1.1);

    if (s.phase === 'on') { const auto = this.w.cd < 0.2; if (this.trigger) { this.fire(); if (!auto) this.trigger = false; } this.wait -= dt; const up = this.live.filter((a) => !a.dead).length; if (this.spent < this.q.n && this.wait <= 0 && up < (this.kind === 'rat' ? 5 : 3)) { const n = this.kind === 'rat' ? Math.min(3, this.q.n - this.spent) : 1; for (let i = 0; i < n; i++) this.spawn(); this.wait = (n > 1 ? 1.3 : 0.55) + R(); } }
    this.live = this.live.filter((a) => { const keep = this.step(a, dt); if (!keep) a.group.removeFromParent(); return keep; });
    this.bits = this.bits.filter((b) => { b.t += dt; const k = b.t / b.l; if (k >= 1) { b.s.removeFromParent(); b.m.dispose(); return false; } b.v.multiplyScalar(Math.exp(-dt * 3)); b.s.position.addScaledVector(b.v, dt); b.s.scale.setScalar(b.k * (0.4 + k)); b.m.opacity = (1 - k) * 0.6; return true; });
    s.left = this.q.n - this.spent + this.live.filter((a) => !a.dead).length; s.hot = !!this.under(); if (s.phase === 'on' && this.spent >= this.q.n && !this.live.length) s.phase = 'done';
  }

  dispose() {
    const H = this.hub, C = H.camera; for (const a of this.live) a.group.removeFromParent(); for (const b of this.bits) { b.s.removeFromParent(); b.m.dispose(); } C.remove(this.hold); H.scene.remove(C); this.gun.group.traverse((o) => o.geometry?.dispose()); this.glow.removeFromParent(); this.herd.dispose(); this.mat.dispose(); for (const m of this.mats) m.dispose(); this.tex.dispose();
    for (const [l, i] of this.suns) l.intensity = i; C.fov = this.old.fov; C.near = this.old.near; C.rotation.order = 'XYZ'; C.updateProjectionMatrix(); for (const o of this.hid) o.visible = true; H.lootPin.visible = false; H.focus.set(H.player.x, 1, H.player.z);
  }
}
