import * as THREE from 'three';
import { outline, RIDER } from './floor.js';
import { Hits } from './hits.js';
import { ArenaSound } from './sound.js';
import { weaponBase, UNIQUES } from '../weapons.js';

// ---------------------------------------------------------------------------
// One fight: the way in, the machine, what it does to the rider and what the
// rider does to it, the way out. Bosses talk to this and to nothing else.
//   tell(id, seconds)      say it out loud before you do it
//   harm(id, dmg, {...})   do it
//   quake, slam, line, breakCover, broke
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), TALL = 1.55;
const ENTER = 6.2, _v = new THREE.Vector3(), _h = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
// What a round is worth against forty metres of plate, for one that lands in the open. Light ones mostly spark off.
const BITE = { pistol: 0.42, smg: 0.72, scatter: 0.78, rail: 1.05, thumper: 1.35, push: 0.5, laser: 0.9, shock: 0.9, ice: 0.8, acid: 1.1, plasma: 1.1 };
const SKIN = 0.03; // and next to nothing where it is thick
// Riding round is not a fight. A minute without hurting the machine and the stands begin to throw: wide at first, a minute and a half later close and on both sides of you
const GUESS = [1, 0.5, 1.3, 0.75], PATIENCE = 60, THROW = { kind: 'junk', from: 'the stands', lines: ['The crowd is getting bored.', 'The crowd is throwing things at you.'] };

export class Fight {
  constructor(G, file, { crew = [], stake = null, tries = 0 } = {}) {
    this.g = G; this.floor = G.track; this.place = G.world; this.def = file.def; this.file = file; this.stake = stake; this.tries = tries; this.sound = new ArenaSound(G.audio);
    this.t = 0; this.phase = 'enter'; this.log = {}; this.grace = 0; this.note = null; this.hits = new Hits(this, G.scene, this.place.disp);
    this.boss = new file.Boss(this); this.boss.build(); this.crowd = { ...THROW, ...file.restless }; if (!this.hits.pool[this.crowd.kind]) this.hits.look(this.crowd.kind, this.place.make(junk)); this.place.watchers?.(crew); this.keep = this.floor.solids.filter((o) => !o.boss); this._ring = { a: 0 }; this.pull = this.zoom = 1; this.lean = this.tilt = 0;
    const P = G.player; P.crash = () => { const was = P.crashed; Object.getPrototypeOf(P).crash.call(P); if (!was) this.fellOff(); }; P.respawn = () => this.putBack(!P.crashed);
    this.hud = G.hud.arena = { phase: 'enter', name: this.def.name, intro: this.def.intro, hint: this.def.hint, life: 1, level: 0, edge: { on: false, x: 0, y: 0, a: 0, d: 0 }, note: '', noteT: 0, hot: 0, blunt: 0, open: false, t: 0 };
    this.reset();
  }
  get live() { return this.phase === 'fight'; }
  get targets() { return this.boss.weaks.filter((w) => !w.dead); } // everything that can be hurt now: { pos, r, hit(dmg, kind, point) }

  // ---- the course of it -----------------------------------------------------------------------
  reset() {
    const G = this.g, B = this.boss, R = this.floor.reach; this.t = this.enterT = 0; this.phase = 'enter'; this.grace = 0; this._skin = this._blunt = this._stuck = this._pin = 0; this._told = {}; this.idle = this.yaw = this._bang = 0; this.noise = 0.1; this._sulk = 0; this._throw = this._guess = 0; this._h0 = undefined; this.log = { tells: {}, harms: [], bad: [], dealt: 0, windows: 0, openT: 0, shots: 0, hits: 0, falls: 0, over: 0, dry: 0 };
    B.setLevelZero(); this.place.reset(); this.hits.clear(); B.start(); B.wake(0); B.update(0); B.settle(0); G.launchers.list = B.weaks;
    const g = this.place.gateAt, x = g.x + g.nx * 24, z = g.z + g.nz * 24; this.floor.open = true; this.place.setDoor(0); G.player.placeAt(this.floor.spot(x, z, g.ry), 0); G.player.speed = 11; G.raceT = 0; G.gunOut = false; G.snapCamera(); this.place.cheer = 0.25; this.shownLife = 1; void R;
    Object.assign(this.hud, { phase: 'enter', life: 1, level: 0, note: '', noteT: 0, t: 0, open: false });
  }
  skip() { if (this.phase === 'enter' && this.enterT > 0.7) this.enterT = ENTER; }
  begin() {
    const G = this.g, P = G.player, g = this.place.gateAt; this.phase = this.hud.phase = 'fight'; if ((P.x - g.x) * -g.nx + (P.z - g.z) * -g.nz < 8) { P.placeAt(this.floor.spot(g.x - g.nx * 17, g.z - g.nz * 17, g.ry), 0); P.speed = 8; G.snapCamera(); }
    this.floor.open = false; this._door = 1; this.boss.wake(1); this.boss.run(this.boss.brain(), 'brain'); this.place.cheer = 1; this.sound.at('roar', { x: 0, y: 8, z: 0 }, 0.8);
  }
  fell() { // it is over for the machine
    if (this.phase !== 'fight') return; this.phase = this.hud.phase = 'fall'; this.hits.clear(); this.log.over = this.t; const done = (this._done = { v: false }); const B = this.boss; B.run((function* () { yield* B.fall(); done.v = true; })(), 'fall'); this.place.cheer = 0.4; this.g.audio.explosion?.(_v.copy(B.root.position), 1.1, 'collapse');
  }
  dead() { if (this.phase === 'lost' || this.phase === 'won' || this.phase === 'fall') return; this.phase = this.hud.phase = 'lost'; this.log.over = this.t; this.boss.jobs.length = 0; this.boss.won?.(); this.hits.clear(); this.g.hud.finished = true; this.g.hud.mode = 'finished'; this.place.cheer = 1; this.sound.at('roar', { x: 0, y: 8, z: 0 }, 1); }
  stage(n) { this.hud.level = n; this.place.cheer = 1; this.sound.at('roar', { x: 0, y: 8, z: 0 }, 0.9); this.hits.clear(); this.log[`stage${n}`] = this.t; const s = this.file.says?.[n - 1]; if (s) this.line(s, 3.4); }
  line(text, t = 2.6) { this.hud.note = text; this.hud.noteT = t; }

  // The way in rides itself: straight through the gate, off the gas, and look up
  drive(inp) {
    if (this.phase !== 'enter') return inp; const P = this.g.player, g = this.place.gateAt, inn = (P.x - g.x) * -g.nx + (P.z - g.z) * -g.nz, want = inn < 6 ? 13 : inn < 20 ? 9 : 5, off = (P.x - g.x) * g.nz - (P.z - g.z) * g.nx;
    return Object.assign(inp, { throttle: clamp((want - P.speed) * 0.4, 0, 0.8), brake: clamp((P.speed - want) * 0.16, 0, 0.6), steer: clamp(wrap(g.ry + clamp(off * 0.05, -0.2, 0.2) - P.heading) * 2.4, -0.5, 0.5), rear: false, reset: false });
  }

  // Where the rider will be in T seconds if nothing changes, the bend they are on included. q < 1 throws short of it.
  // Somebody who goes round and round for ever is hit by this every time; somebody who does anything else is not
  ahead(T, q = 1, out = {}) {
    const P = this.g.player, a = P.heading - P.slip, w = clamp(this.yaw, -1.2, 1.2), d = P.speed * T * q, b = w * T * q; if (Math.abs(b) < 0.03) { out.x = P.x + Math.sin(a) * d; out.z = P.z + Math.cos(a) * d; } else { const R = d / b; out.x = P.x + R * (Math.cos(a) - Math.cos(a + b)); out.z = P.z + R * (Math.sin(a + b) - Math.sin(a)); }
    const e = this.floor.edge(out.x, out.z); if (e.d < 3) { out.x += e.nx * (3 - e.d); out.z += e.nz * (3 - e.d); } return out;
  }
  get bored() { return clamp((this.idle - 25) / 45, 0, 1); } // nobody has hurt it for a while: a boss uses this to press harder on those who only ride round

  // ---- once a frame, on race time -----------------------------------------------------------------
  tick(dt) {
    const G = this.g, P = G.player, H = this.hud, B = this.boss; this.t += dt; H.t = this.t; if (this.phase === 'fight') this.idle += dt; if (dt > 0) { this.yaw += (wrap(P.heading - (this._h0 ?? P.heading)) / dt - this.yaw) * Math.min(1, dt * 2.2); this._h0 = P.heading; } if (this.grace > 0) this.grace -= dt; if (H.noteT > 0 && (H.noteT -= dt) <= 0) H.note = '';
    if (this.phase === 'enter') { const u = (this.enterT += dt); this.place.setDoor(clamp((u - 0.15) / 1.3, 0, 1)); if (u > 0.2 && !this._creak) { this._creak = true; this.sound.at('groan', this.place.gateAt, 0.7, 1.3); } B.wake(clamp((u - 1.7) / 3.6, 0, 1)); if (u >= ENTER) { this._creak = false; this.begin(); } }
    if (this._door > 0) { this._door = Math.max(0, this._door - dt * (0.4 + (1 - this._door) * 5)); this.place.setDoor(this._door); if (!this._door) { const g = this.place.gateAt; this.slam(g.x, g.z, 0.35, 0.5); } }
    if (dt > 0) this._listen(dt); B.tick(dt); this.hits.update(dt); if (this.live) { this._strange(); this._stands(dt); } this._crush(); this.g.track.solids = this.floor.solids;
    if (this.phase === 'fall' && this._done.v && !this._end) { this._end = true; this._wait = 1.3; } if (this._end && (this._wait -= dt) <= 0) { this._end = false; this.phase = H.phase = 'won'; G.hud.finished = true; G.hud.mode = 'finished'; }
    this.shownLife += (B.life / B.lifeMax - this.shownLife) * Math.min(1, dt * 9); H.life = B.alive ? Math.max(this.shownLife, 0.004) : 0; const open = B.weaks.some((w) => !w.dead); if (open) { this.log.openT += dt; if (!H.open) this.log.windows++; } H.open = open; H.hot = Math.max(0, H.hot - dt * 3); H.blunt = Math.max(0, H.blunt - dt * 2.5);
    this.sound.crowd(this.place._cheer); if (this.live) this._jam(dt);
  }

  // The people who came to see something. It is no part of the machine, so every town has it. They do not dare to throw at the machine itself: close to it you are left alone, for a good while, and always while a weak spot is open
  _stands(dt) {
    const P = this.g.player, F = this.floor, C = this.crowd, k = clamp((this.idle - PATIENCE) / 90, 0, 1); this.log.dry = Math.max(this.log.dry, this.idle); if (this.idle < 20) this._sulk = 0;
    if (this._sulk < 1 && this.idle > PATIENCE - 12) { this._sulk = 1; this.line(C.lines[0], 3); this.sound.at('roar', this._over(P.x, P.z), 0.6); } if (!k) return; if (this.idle > PATIENCE + 6) this.place.cheer = Math.max(this.place.cheer, 0.35 + 0.4 * k);
    if (P.crashed || this.grace > 0 || (this._throw -= dt) > 0) return; const shy = 11 - 8 * k; if (this.hud.open || this.boss.parts.some((o) => o.on && o.y0 < 7 && outline(o, P.x, P.z).d < shy)) { this._throw = 0.5; return; }
    if (this._sulk < 2) { this._sulk = 2; this.line(C.lines[1], 3.4); } this._throw = 4.2 - 3.3 * k; this.g.armorRegenDelay = Math.max(this.g.armorRegenDelay, 3 * k + 2); /* nothing mends under fire */ const n = 1 + Math.round(6 * k), T = 1.6, c = this.ahead(T, k > 0.3 ? GUESS[(this._guess = (this._guess + 1) % 4)] : 1, {}), a0 = Math.random() * 6.28; c.x += (Math.random() - 0.5) * 13 * (1 - k); c.z += (Math.random() - 0.5) * 13 * (1 - k); // not everybody goes on as they were
    for (let i = 0; i < n; i++) { // one, then more round it, up to a floor of it twenty metres across
      const a = a0 + i * 1.047 * (n < 5 ? 2 : 1), to = { x: c.x + (i ? Math.sin(a) * 7 : 0), z: c.z + (i ? Math.cos(a) * 7 : 0) }, e = F.edge(to.x, to.z); if (e.d < 2.5) { to.x += e.nx * (2.5 - e.d); to.z += e.nz * (2.5 - e.d); }
      this.hits.lob(C.from, this._over(to.x, to.z), to, { T: T + (i ? 0.05 + 0.04 * i : 0), r: 4.4, dmg: 30, arc: 6, kind: C.kind, boom: i ? -0.25 : -0.45, spin: 6, throwUp: 2.6 });
    } this.sound.at('rev', this._over(P.x, P.z), 0.35, 1.4);
  }
  _over(x, z) { const e = this.floor.edge(x, z); return _h.set(x - e.nx * (e.d + 6), 8.5, z - e.nz * (e.d + 6)); }

  // ---- what it does to you -----------------------------------------------------------------------------
  tell(id, T = 0.8) { const a = { t: this.t, T }; this._told[id] = a; (this.log.tells[id] ||= []).push(a); return a; }
  // throwUp: off the bike, that hard. push: [x, z] metres a second the blow gives. contact: ridden into, needs no warning
  harm(id, dmg, { throwUp = 0, from = null, push = null, stun = 0.7, told = this._told[id], contact = false } = {}) {
    const G = this.g, P = G.player; if (!this.live || this.grace > 0 || G.playerDowned) return false; if (P.crashed) return false;
    const lead = told ? this.t - told.t : 0; this.log.harms.push({ id, t: +this.t.toFixed(2), dmg: Math.round(dmg), lead: +lead.toFixed(2), contact }); if (!contact && lead < 0.7) this.log.bad.push(id); this.place.cheer = Math.max(this.place.cheer, 0.6);
    const off = throwUp > 0; if (off) { let x = 0, z = 0; if (push) [x, z] = push; else if (from) { const dx = P.x - from.x, dz = P.z - from.z, l = Math.hypot(dx, dz) || 1, v = 3 + throwUp; x = dx / l * v; z = dz / l * v; } this.kick = { x, z }; P.toss = throwUp; }
    G.harm.mark(from && { x: from.x, y: from.y ?? 1, z: from.z }, null, contact ? 'scrape' : null); this._own = true; G.damagePlayer(dmg, off ? 0 : stun); if (off && !P.crashed) P.crash(); this._own = false; G.shake = Math.max(G.shake, 0.5 + dmg * 0.01); if (!off) G.playerRide.struck?.(1); return true;
  }
  // off the bike, however it came about
  fellOff() {
    const G = this.g; this.log.falls++; if (this._own || !this.live || this.grace > 0) return; const o = this.floor.hit, B = this.boss, mine = o && o.boss === B; const dmg = mine ? 30 : 9;
    this.log.harms.push({ id: mine ? 'rode into it' : 'wall', t: +this.t.toFixed(2), dmg, lead: 0, contact: true }); this._own = true; G.damagePlayer(dmg, 0); this._own = false;
  }
  // up again: near the wall, far from it, not in its way, with a moment to get going
  putBack(free = false) {
    const G = this.g, P = G.player, F = this.floor, B = this.boss, L = F.round, w = { d: 0 }; let best = -1e9, s = null, head = 0; const was = P.heading; P.crashed = false; P.crashTimer = 0;
    const score = (x, z) => { let d = 60; for (const o of B.parts) if (o.on && o.y0 < 6) d = Math.min(d, outline(o, x, z, w).d); const room = F.room(x, z); return room < 1.6 ? -1e6 : Math.min(d, 45) * 1 - Math.hypot(P.x - x, P.z - z) * (free ? 3 : 0.35); };
    if (free) for (let r = 0; r < 12; r += 1.5) for (let a = 0; a < 6.28; a += 0.5) { const x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, k = score(x, z); if (k > best) { best = k; s = [x, z]; head = was; } }
    else for (let i = 0; i < 40; i++) { const p = F.rim(i / 40 * L, 8.5), k = score(p.x, p.z); if (k > best) { best = k; s = [p.x, p.z]; head = p.ry + (Math.cos(p.ry + Math.PI / 2 - was) > 0 ? 1 : -1) * Math.PI / 2; } }
    P.placeAt(F.spot(s[0], s[1], head), 0); this.grace = free ? 0.6 : 2.2; this._stuck = this._pin = 0; P.stunTimer = 0;
  }
  // under a foot, in front of a track, between it and the wall: seen from the rider, who is always the softer one
  touch() {
    const G = this.g, P = G.player, F = this.floor, B = this.boss, w = (this._w ||= { d: 0, nx: 0, nz: 0 }); if (P.crashed || (!this.live && this.phase !== 'fall')) return; const go = P.heading - P.slip, vx = Math.sin(go) * P.speed, vz = Math.cos(go) * P.speed; this._press = 0;
    for (const o of B.parts) {
      if (!o.on || o.y1 < P.y + 0.12) continue; outline(o, P.x, P.z, w); if (w.d > RIDER + 0.3) continue; const down = o.vy < -1.2 && w.d < 0.2; if (o.y0 > P.y + TALL + (down ? 0.5 : 0)) continue; if (o.y0 > P.y + TALL && !down) continue;
      const on = (o.vx + o.w * (P.z - o.z)) * w.nx + (o.vz - o.w * (P.x - o.x)) * w.nz, into = -(vx * w.nx + vz * w.nz); if (on > 0.4) this._press = Math.max(this._press, on);
      if (down) { this.harm(o.name, o.run * 1.25, { throwUp: 3.5, push: [w.nx * 7, w.nz * 7], contact: !(this.t - this._told[o.name]?.t >= 0.7) }); return; } // an ordinary step may land while another foot is being announced
      if (on > 3.4) { const k = 0.55 + 0.45 * clamp(on / 13, 0, 1); if (this.harm(o.name, o.run * k, { throwUp: 1.6 + on * 0.18, push: [w.nx * on * 1.15, w.nz * on * 1.15], contact: true })) { this.sound.at('slam', { x: P.x, y: 1, z: P.z }, 0.4 + 0.4 * k); G.sparks.burst({ x: P.x, y: P.y + 0.7, z: P.z }, 26, 8); } return; }
      if (on + into > 11 && into < 11.2 && P.y < F.base(P.x, P.z) + 1.4) { this.harm(o.name, 30, { throwUp: 1.2, push: [w.nx * 4, w.nz * 4], contact: true }); return; }
    }
  }
  _jam(dt) { // wedged: shoved against the wall, or unable to move at all
    const P = this.g.player, F = this.floor; if (P.crashed) { this._pin = this._stuck = 0; return; } const tight = F.room(P.x, P.z) < 0.75; this._pin = tight && this._press > 0.3 && F.edge(P.x, P.z).d < 2 ? this._pin + dt : Math.max(0, this._pin - dt); if (this._pin > 0.5) { this._pin = 0; this.harm('pinned', 36, { throwUp: 2, contact: true }); return; }
    const went = Math.hypot(P.x - (this._jx ?? P.x), P.z - (this._jz ?? P.z)); this._jx = P.x; this._jz = P.z; // how far, not how fast: a wheel can spin against a lump of scrap for ever
    this._stuck = tight && went < 1.2 * dt && this.g.input.state.throttle > 0.4 ? this._stuck + dt : 0; if (this._stuck > 2.4) this.putBack(true);
  }
  freeRider(o) { const P = this.g.player; if (outline(o, P.x, P.z).d < RIDER && P.y < o.y1 && !P.crashed) this.putBack(true); } // something came to rest on top of us
  behind(x, z) { const P = this.g.player, dx = P.x - x, dz = P.z - z, l = Math.hypot(dx, dz); return !!this.floor.ray(x, 1.1, z, dx / l, 0, dz / l, l - 0.6, (o) => !o.boss && !o.top && o.y1 > 1.7); }

  // ---- the ground, and what stands on it ------------------------------------------------------------------
  quake(x, z, k) { const P = this.g.player; this.g.shake = Math.max(this.g.shake, k * clamp(1.15 - Math.hypot(P.x - x, P.z - z) / 95, 0, 1)); }
  // something heavy came down here. k: 0.2 a crate .. 1.5 the whole machine
  // billows of dust rolling outwards, for something very big coming down
  cloud(x, z, r = 8, n = 14, size = 8, up = 2.4) { const S = this.g.smoke, y = this.floor.base(x, z); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = r * Math.sqrt(Math.random()), v = 2 + Math.random() * 6; S._emit(x + Math.sin(a) * d, y + 0.4 + Math.random() * 1.6, z + Math.cos(a) * d, Math.sin(a) * v, up * (0.4 + Math.random()), Math.cos(a) * v, 1.8 + Math.random() * 2, size * (0.6 + Math.random() * 0.8), 1, 2); } }
  slam(x, z, k = 0.6, sound = 1) { const G = this.g, y = this.floor.base(x, z); G.smoke.haze({ x, y: y + 0.1, z }, Math.round(5 + 11 * k), 0.5 + k * 1.1, 0.6 + k * 0.9); if (k > 0.3) G.dust.burst({ x, y: y + 0.4, z }, Math.round(12 * k), 5 + 5 * k); this.quake(x, z, k * 0.9); if (sound) this.sound.at(k > 0.5 ? 'slam' : 'step', { x, y, z }, k * sound); }
  breakCover(x, z, r, dmg = 1e9) { for (const o of this.place.covers) if (o.on && outline(o, x, z).d < r) this.hitCover(o, dmg); }
  hitCover(o, dmg) { if (o.struck) { o.struck(o, dmg); return; } if ((o.hp -= dmg) > 0) return; o.on = false; o.mesh.visible = false; o.heap.visible = true; this.g.wreckage.blast({ x: o.x, y: 1, z: o.z }, this.floor.base(o.x, o.z), 0.6); this.slam(o.x, o.z, 0.45); }
  _crush() { // whatever it rolls over is gone
    const B = this.boss; if (B.tame) return; for (const c of this.place.covers) if (c.on) for (const o of B.parts) if (o.on && o.y0 < 2.4 && Math.abs(o.x - c.x) + Math.abs(o.z - c.z) < 40) { const r = c.r || Math.max(c.hx, c.hz) * 0.8; if (outline(o, c.x, c.z).d < r) { this.hitCover(c, 1e9); break; } }
  }

  // ---- what you do to it --------------------------------------------------------------------------------------
  bite(w) { const id = w.base || w.id || w, own = w.bite ?? BITE[id] ?? 0.85; const relic = w.unique || UNIQUES[w.id]; return own * (1 + (relic ? 0.07 : 0.14) * ((w.lvl || 1) - 1)) * (relic ? 1.12 : 1); }
  pick(origin, dir, far) { // what a round down this line meets first
    const F = this.floor, B = this.boss; let best = null, bestT = far, zone = null; const s = F.ray(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, far); if (s) { best = s.o; bestT = s.t; zone = s.o.boss ? 'skin' : s.o.cover ? 'cover' : 'stone'; }
    if (dir.y < -0.002) { const t = (F.base(0, 0) - origin.y) / dir.y; if (t > 3 && t < bestT) { best = null; bestT = t; zone = null; } }
    let near = 1e9; for (const w of B.weaks) { if (w.gone) continue; _v.subVectors(w.pos, origin); const t = _v.dot(dir); if (t < 2 || t > far + 40) continue; const c = Math.sqrt(Math.max(0, _v.lengthSq() - t * t)), r = w.r + t * 0.006; if (c > r || t - w.r - (w.deep ?? 1) > bestT || t > near) continue; near = t; best = w; zone = w.dead ? 'skin' : 'launcher'; } // to every gun an open weak spot is a rocket tower
    if (zone === 'launcher' || near < bestT) bestT = near; return { best, bestT, bestZone: zone };
  }
  hit(zone, o, dmg, end, mine) {
    const G = this.g, B = this.boss, gun = mine ? G.weapon : G.autoGun?.def || { id: G.autoGun?.id || 'laser' }, k = this.bite(gun) * G.breachMul; if (zone === 'launcher') zone = 'weak'; if (!mine) this.fired(0.12); if (mine) { this.log.shots++; if (gun.act && zone !== 'stone' && zone !== 'cover') B.affect(gun.act, 0.7); }
    if (zone === 'weak') { const d = dmg * k, ok = o.hit(d, gun.damageType || gun.id, end); if (!ok) zone = 'skin'; else { const weak = d < 0.55; if (mine) { this.log.hits++; G.hud.hitT = weak ? 0.14 : 0.32; } this.hud.hot = 1; this.sound.at('bite', end, clamp(0.25 + d * 0.5, 0.25, 1)); if (weak) this.sound.at('dull', end, 0.7); G.sparks.burst(end, Math.round(7 + 16 * Math.min(1.4, d)), 5 + 4 * Math.min(1.4, d)); if (d > 0.7) G.smoke.haze(end, 2, 0.4, 0.5);
      if (mine && (gun.base || gun.id) === 'pistol') { this._blunt++; if (this._blunt === 9 || this._blunt === 60) this.line('The pistol does very little damage.', 2.6); } return true; } }
    if (zone === 'skin') { if (mine) { this.hud.blunt = 1; if (++this._skin % 11 === 0 && !this.hud.note) this.line('Shots there do almost nothing.', 2); } if (B.alive && this.live) B.wound(dmg * k * SKIN, null, gun.id, end); this.sound.at('dull', end, 0.8); _v.copy(end).sub(G.camera.position).normalize(); _v.set(-_v.x * 0.5 + (Math.random() - 0.5), 0.7 + Math.random() * 0.5, -_v.z * 0.5 + (Math.random() - 0.5)); G.sparks.spray(end, _v, 4, 9, 0.3); return true; }
    if (zone === 'cover') { this.hitCover(o, dmg * k); this.sound.at('dull', end, 0.9); G.sparks.burst(end, 5, 5); G.dust.spawn(end, 0.5); return true; }
    if (zone === 'stone') { this.sound.at('dull', end, 0.6); G.sparks.burst(end, 5, 5); G.dust.spawn(end, 0.4); return true; } return false;
  }
  // How loud the rider is, 0 (rolling, off the gas) to about 1.5 (shooting at full throttle). fired() is every round
  fired(k) { this._bang = Math.min(1.4, (this._bang || 0) + k); }
  _listen(dt) {
    const G = this.g, P = G.player, I = G.input.state, v = Math.abs(P.speed); this._bang = Math.max(0, (this._bang || 0) - dt * 1.5); if (P.crashed) { this.noise += (0.1 - this.noise) * Math.min(1, dt * 3); return; }
    const n = 0.1 + 0.62 * clamp(I.throttle, 0, 1) * (0.5 + 0.5 * Math.min(1, v / 26)) + (v > 8 && I.brake > 0.6 ? 0.2 : 0) + (v > 8 && Math.abs(P.slip) > 0.2 ? 0.2 : 0); this.noise += (n + this._bang - this.noise) * Math.min(1, dt * (n + this._bang > this.noise ? 10 : 2.6));
  }
  _strange() { // clouds and heavy places left by the lost guns: they worry it once, and never more than that
    const L = this.g.lost, B = this.boss; if (!L) return; for (const list of [L.clouds, L.wells]) for (const c of list) { if (c.met || (c.t || 0) < 0.12) continue; const R = c.w.blast; if (!B.parts.some((o) => o.on && outline(o, c.p.x, c.p.z).d < R * 0.7)) continue; c.met = true; B.affect(c.w.act, 1); let b = null, bd = R + 2; for (const w of B.weaks) if (!w.dead) { const d = Math.hypot(w.pos.x - c.p.x, w.pos.z - c.p.z); if (d < bd) { bd = d; b = w; } } if (b) b.hit(c.w.dmg * this.bite(c.w), 'blast', b.pos); else B.wound(c.w.dmg * this.bite(c.w) * SKIN * 3, null); }
  }
  splash(p, r, dmg, not) { for (const w of this.boss.weaks) if (w !== not && !w.dead && w.pos.distanceTo(p) < r + w.r) w.hit(dmg * this.bite(this.g.weapon) * this.g.breachMul, 'blast', w.pos); for (const o of this.place.covers) if (o.on && outline(o, p.x, p.z).d < r) this.hitCover(o, dmg); }
  broke(w) { const G = this.g; if (w.pos.y > 4) { G.boomFx.spawn(w.pos, 0.5, true); G.fx.rippleAt(w.pos, G.camera, 0.4); G.sparks.burst(w.pos, 30, 11); } else G.boom(w.pos, 0.5); G.audio.explosion(w.pos, 0.55, 'air'); this.sound.at('snap', w.pos, 1); this.quake(w.pos.x, w.pos.z, 0.6); this.place.cheer = 1; }

  // ---- where to look ----------------------------------------------------------------------------------------------
  view(dt) { // the chase camera leans a little towards it, and never ends up in it or in the wall
    const G = this.g, c = G.camera, P = G.player, H = _h.copy(this.boss.heart()), dx = H.x - c.position.x, dz = H.z - c.position.z, d = Math.hypot(dx, dz), a = wrap(Math.atan2(dx, dz) - (G.camYaw ?? P.heading)), fall = this.phase === 'fall' || this.phase === 'won', show = this.phase === 'enter' || fall; G.eye.show(show && !G.ragdoll);
    if (!G.eye.now.d) return; // eyes, road and top look where they look
    if (!G.ragdoll && !G.btActive) {
      const near = clamp(1.4 - d / 130, 0.35, 1), want = show ? clamp(a, fall ? -2.7 : -0.7, fall ? 2.7 : 0.7) * (fall ? 0.96 : 0.9) : (Math.abs(P.speed) < 1.5 ? 0.5 : 1) * 0.21 * Math.sin(a) * near, up = Math.max(0, Math.atan2(H.y - c.position.y, Math.max(d, 8))), tw = Math.abs(a) < 1.5 ? Math.min(up * (show ? 0.62 : 0.3), show ? 0.34 : 0.13) * Math.cos(a) : 0, k = 1 - Math.exp(-dt * (fall ? 1.6 : 2.2));
      this.lean += (want - this.lean) * k; this.tilt += (tw - this.tilt) * k; c.rotateOnWorldAxis(Y, this.lean); c.rotateX(this.tilt);
    }
    const zoom = show ? this._zoom(d) : 1; if (Math.abs((this.zoom += (zoom - this.zoom) * Math.min(1, dt * 1.7)) - 1) > 0.004) { c.fov *= this.zoom; c.updateProjectionMatrix(); }
    const ox = P.x, oy = P.y + 1.35, oz = P.z, q = c.position; if (G.ragdoll) return; _v.set(q.x - ox, q.y - oy, q.z - oz); const l = _v.length(); _v.multiplyScalar(1 / l); let t = l; const s = this.floor.ray(ox, oy, oz, _v.x, _v.y, _v.z, l + 0.5, (o) => !o.top); if (s) t = Math.max(1.5, s.t - 0.5);
    if (!this.floor.open) for (let i = 0; i < 6 && this.floor.edge(ox + _v.x * t, oz + _v.z * t).d < 0.55 && t > 1.6; i++) t = Math.max(1.5, t - 0.7); const f = t / l; this.pull = f < this.pull ? f : this.pull + (f - this.pull) * Math.min(1, dt * 2.5); if (this.pull < 0.995) q.set(ox + _v.x * l * this.pull, oy + _v.y * l * this.pull + (1 - this.pull) * 0.5, oz + _v.z * l * this.pull);
  }
  _zoom(d) { return this.phase === 'enter' ? (this.enterT > 1.5 && this.enterT < ENTER - 1.3 ? clamp(55 / d, 0.42, 1) : 1) : clamp(42 / d, 0.42, 1); } // a long look at it while there is time: when it wakes, and when it goes
  marker() { // where it is when you cannot see it
    const G = this.g, c = G.camera, e = this.hud.edge, H = _h.copy(this.boss.heart()); H.y = Math.min(H.y, 9); c.updateMatrixWorld(); _v.copy(H).applyMatrix4(c.matrixWorldInverse); const z = -_v.z, tan = Math.tan(c.fov * Math.PI / 360), x = _v.x / (Math.abs(z) * tan * c.aspect + 1e-3), y = _v.y / (Math.abs(z) * tan + 1e-3), G0 = this.def.size * 0.35, wide = z > 0 ? G0 / (z * tan * c.aspect) : 0;
    e.on = this.live && (z < 1 || Math.abs(x) > 1 + wide * 0.4); e.d = Math.round(Math.hypot(H.x - G.player.x, H.z - G.player.z)); if (!e.on) return; const a = Math.atan2(_v.x, z); void y; e.a = a; e.x = Math.sign(a) * Math.min(1, Math.abs(Math.sin(a)) * 1.02 + (Math.abs(a) > 1.57 ? 0 : 0.0)); e.y = Math.abs(a) > 1.2 ? clamp((Math.abs(a) - 1.2) / 1.9, 0, 1) : 0;
  }
  dispose() { this.sound.dispose(); this.boss.dispose?.(); }
}
// what a crowd has to hand: half an engine, a stool, a length of pipe
const junk = (K) => { K.box('kit', 1.5, 1.1, 1.0, { y: -0.55, col: [0.2, 0.19, 0.18] }); for (const x of [-0.45, 0, 0.45]) K.cyl('kit', 0.2, 0.2, 0.6, 8, { x, y: 0.4, col: [0.34, 0.32, 0.29] }); K.beam([-1.3, 0.1, 0.3], [1.2, 0.5, -0.5], 0.09, { col: [0.36, 0.2, 0.12] }); K.beam([-0.4, -0.6, -0.8], [0.5, 0.5, 1.1], 0.07, { col: [0.3, 0.26, 0.22] }); };
