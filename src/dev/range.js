import * as THREE from 'three';
import { Game } from '../game/Game.js';
import { applyGearVisuals } from '../game/bikeMesh.js';
import { AutoGun } from '../game/autogun.js';
import { useLevel } from '../game/detail.js';
import { loadTowns } from '../game/rider.js';
import { shared } from '../game/materials.js';
import { VIEWS } from '../game/cameras.js';
import { gunAt } from '../game/weapons.js';

// ---------------------------------------------------------------------------
// The sandbox's shooting range: the race itself, on a real road, with three rivals
// standing or riding ahead of you and any gun of the game in your hand. Flash, shot,
// hit, wounds, blast and sound are the ones of a race because it is the same code.
// Nobody shoots back, nothing hurts you, and nothing is written to your save.
//   const R = await openRange(el, { road, bikeId }); R.set({ ...START, gun: 'rail', lvl: 2 })
//   R.shot()        one at whoever is in the middle; R.hold(true) keeps firing
//   R.whole()       everybody back on the bike, in one piece. Nothing else closes a wound, as in a race
// A click in the picture fires at that spot. `close`: right drag goes round them, the wheel comes nearer.
// ---------------------------------------------------------------------------
const START = { gun: 'pistol', mount: false, lvl: 1, dist: 15, ride: false, close: true, plate: true, tough: false, slow: 1 };
const WHO = [4, 1, 9].map((i) => ({ side: 'foe', i })), SPOT = [[0, -0.9], [3.2, -2.5], [5.5, 2.9]]; // who stands there; metres further on, and to the side
const BACK = 4, CRUISE = 31, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// a stretch without bends, hills, tunnels, bridges or anything standing on it
function straight(T, len = 190) {
  let best = 300, least = 1e9; for (let s = 260; s < T.finishS - len - 200; s += 20) {
    let bad = 0, y = T.interpAt(s).y; for (let d = -30; d < len; d += 10) { const q = T.interpAt(s + d); bad += Math.abs(q.curv) * 900 + (d > -30 ? Math.abs(q.y - y) * 0.7 : 0) + (T.isInTunnel(s + d) || T.isOnBridge?.(s + d) ? 40 : 0); y = q.y; }
    for (const p of T.islands || []) if (p.b > s - 30 && p.a < s + len) bad += 40; if (bad < least) { least = bad; best = s; }
  }
  return best;
}

// The race remembers this and that by itself (what rivals have bought, which event you saw last). As long as
// the range is open this page cannot write to the save at all; the sandbox's own notes still go through.
const S = window.Storage.prototype, put = S.setItem, drop = S.removeItem, ours = (k) => String(k).startsWith('motomad-sandbox');
const lock = (on) => { S.setItem = on ? function (k, v) { if (ours(k)) put.call(this, k, v); } : put; S.removeItem = on ? function (k) { if (ours(k)) drop.call(this, k); } : drop; };

export async function openRange(el, o) { await loadTowns(); lock(true); try { return new Range(el, o); } catch (e) { lock(false); throw e; } }

export class Range extends Game {
  constructor(el, { road = 'riviera', bikeId }) {
    const keep = Object.values(shared).map((u) => [u, u.value?.clone && !u.value.isTexture ? u.value.clone() : u.value]); // the turntable next door shares these
    super(el, { bikeId, trackId: road, grid: WHO, rain: false }); this.keep = keep; this.o = { ...START }; this.home = straight(this.track);
    this.input.detach(); for (const k of ['_keydown', '_gesture']) window.removeEventListener(k === '_keydown' ? 'keydown' : 'pointerdown', this[k]); window.removeEventListener('keydown', this._gesture); // no keys here: they change guns and views, and remember them
    this.missileMul = this.aggroMul = 0; if (this.patrol) this.patrol.update = () => {}; this.pieces.update = () => {}; // no aircraft, no rockslides
    this.eye.v = VIEWS.find((v) => v.id === 'chase'); this.input.update = () => this.steer(); this.turn = { a: 2.35, up: 0.16, d: 4.6 };
    this.tankers.respawn = (v) => { this.tankers.dress(v); this.truck(v, this.tankers.list.indexOf(v)); };
    this.ears(el); this.ro = new ResizeObserver(() => this._resize()); this.ro.observe(el); this.real = performance.now(); this.again();
  }

  // ---- the mouse, over the picture only
  ears(el) {
    const at = (e) => { const b = el.getBoundingClientRect(); this.input.mouse.x = e.clientX - b.left; this.input.mouse.y = e.clientY - b.top; }; let drag = null;
    const on = { pointermove: (e) => { at(e); if (!drag) return; const T = this.turn; T.a -= (e.clientX - drag[0]) * 0.008; T.up = clamp(T.up + (e.clientY - drag[1]) * 0.006, -0.12, 1.45); drag = [e.clientX, e.clientY]; },
      pointerdown: (e) => { at(e); this.audio.ensure(); el.setPointerCapture?.(e.pointerId); if (e.button === 0) { this.auto = false; this.input.fireHeld = true; this.tryShoot(); } else if (e.button === 2) drag = [e.clientX, e.clientY]; },
      pointerup: (e) => { if (e.button === 0) this.input.fireHeld = false; if (e.button === 2) drag = null; }, pointercancel: () => { this.input.fireHeld = false; drag = null; }, contextmenu: (e) => e.preventDefault(),
      wheel: (e) => { e.preventDefault(); this.turn.d = clamp(this.turn.d * Math.exp(e.deltaY * 0.0012), 1.3, 14); } };
    for (const k in on) el.addEventListener(k, on[k], { passive: false }); this.deaf = () => { for (const k in on) el.removeEventListener(k, on[k]); };
  }

  // ---- what you asked for
  set(o) {
    const was = this.o, q = (this.o = { ...was, ...o }); if (!this.armed || q.gun !== was.gun || q.lvl !== was.lvl || q.mount !== was.mount || q.nums !== was.nums) this.arm();
    if (q.dist !== was.dist || q.ride !== was.ride) this.again(); else if (q.plate !== was.plate) this.ais.forEach((ai) => this.revive(ai)); if (q.close !== was.close) { this.snapCamera(); this.fx.cut(); }
  }
  arm() {
    const { gun, lvl, mount } = this.o; this.armed = true; this.input.fireHeld = this.queue = false; this.shootCd = 0; if (this.autoGun) { this.autoGun.reset(); for (const m of this.extra || []) { m.removeFromParent(); m.geometry?.dispose(); m.material?.dispose?.(); } this.autoGun = null; }
    const nums = this.o.nums; // numbers somebody is trying (numbers.js), in place of the game's
    if (!mount) { this.weapon = { ...gunAt(gun, lvl), ...nums }; this.gunCd = this.weapon.cd * this.gunCdMul; } this.lost.reset();
    applyGearVisuals(this.playerPM, { ...this.gunLook(), armourLvl: this.fitted.armour, engineLvl: this.fitted.engine, upgrades: this.fitted, auto: mount ? { id: gun, lvl } : null }); this.playerPM.double.follow();
    if (mount) { const old = new Set(this.scene.children); this.autoGun = new AutoGun(this, this.playerPM.autoGun, {}); if (nums) { this.autoGun.w = nums; this.autoGun.cd = nums.cd[Math.min(lvl, 3) - 1]; } this.extra = this.scene.children.filter((m) => !old.has(m)); } else this.audio.arm([this.weapon.id]);
  }
  shot() { this.audio.ensure(); if (this.autoGun) this.autoGun.charge = 1; else this.queue = true; }
  hold(on) { this.audio.ensure(); this.auto = on; this.input.fireHeld = on && !this.autoGun; this.keen = on; }
  loud(v) { this.volume = v; if (this.audio.master) this.audio.master.gain.value = 0.5 * v; }

  // ---- who stands where
  gridSlot(i) { const s = this.home ?? 300, k = SPOT[i]; return k ? { s: s + (this.o?.dist ?? 15) + k[0], lat: k[1] } : { s, lat: 1.3 }; }
  again() { const h = this.harm; h.clear = () => {}; try { this.initRace(); } finally { delete h.clear; } this.raceT = 3; this.lastBeep = 0; this.gunOut = true; this.playerRide.wantGun = true; this.ais.forEach((ai, i) => { ai.home = this.gridSlot(i); this.dressed(ai); }); this.tankers.list.forEach((v, i) => this.truck(v, i)); if (this.o.ride) { this.player.speed = CRUISE; for (const ai of this.ais) ai.speed = CRUISE; } this.ais.forEach((ai) => this.revive(ai)); this.snapCamera(); }
  truck(v, i) { if (this.o.ride) { v.s = this.player.info.s + 260 + i * 240; return; } v.speed = 0; v.s = i ? this.track.length - 70 - i * 40 : this.home + this.o.dist + 24; if (!i) v.lateral = 3.1; } // one stands behind them, to be blown up
  dressed(ai) { ai.armor = this.o.plate ? ai.armorMax : 0; ai.armorRegenDelay = 1e9; ai.hp = ai.hpMax; }
  whole() { this.ais.forEach((ai) => this.revive(ai)); this.harm.clear(); this.stamps?.reset(); }
  revive(ai) {
    const i = this.ais.indexOf(ai); // alive again, and as shot up as before
    ai.eliminated = false; ai.burnT = ai.burnDps = ai.slowT = ai.shockLock = ai.stunTimer = ai.turnT = ai.latVel = ai.hitReactT = 0; this.dressed(ai); if (this.o.ride) { ai.s = Math.max(ai.s, this.player.info.s + this.want(i)); ai.progress = ai.s; ai.speed = this.player.speed; } else this.stand(ai);
  }
  stand(ai) { ai.s = ai.progress = ai.home.s; ai.lateral = ai.home.lat; ai.speed = ai.latVel = ai.lean = ai.yawRate = 0; ai.throttleRamp = 0; }
  want(i) { return this.o.dist + SPOT[i][0]; }

  // after every step of the road
  trackProgress() {
    const P = this.player; this.playerProgress = P.info.s; if (!this.home) return;
    if (this.o.ride) { if (P.info.s > this.track.finishS - 260) return this.again(); this.ais.forEach((ai, i) => { ai.hold = clamp(P.speed + (this.want(i) - (ai.s - P.info.s)) * 0.7, 4, 70); }); } else { P.speed = 0; for (const ai of this.ais) this.stand(ai); }
    for (const ai of this.ais) { if (this.o.tough && !ai.eliminated) ai.hp = ai.hpMax; if (ai.eliminated ? this.raceT - ai.outAt > BACK : ai.s < P.info.s - 30) this.revive(ai); } // the second: dropped behind, so up ahead again
  }
  steer() { // you, on the way: down the road at an even speed
    const P = this.player, I = this.input.state, T = this.track; if (!this.o.ride) return Object.assign(I, { throttle: 0, brake: 0.3, steer: 0, rear: false, reset: false });
    const v = Math.max(P.speed, 5), a = T.interpAt(P.info.s + 6 + v * 0.55), err = wrap(Math.atan2(a.x + a.nx * 1.5 - P.x, a.z + a.nz * 1.5 - P.z) - P.heading); let most = CRUISE; for (let d = 0; d < 110; d += 8) most = Math.min(most, Math.sqrt((P.spec.grip * 7.4) / Math.max(1e-4, Math.abs(T.interpAt(P.info.s + d).curv)) + 9 * d));
    return Object.assign(I, { throttle: v < most ? 1 : 0, brake: v > most + 2 ? 0.8 : 0, steer: clamp(err * 4.2, -1, 1), rear: false, reset: false });
  }

  // ---- nothing here costs anything, and nothing is remembered
  damagePlayer() { return true; } finishRace() {} takeGun() {} wheelGun() { return false; } nextView() {} governResolution() {}
  cash(what) { this.flash(what); }
  aiHit(ai, ...a) { if (this.o.tough) ai.hp = 1e6; const r = super.aiHit(ai, ...a); if (this.o.tough) ai.hp = ai.hpMax; ai.armorRegenDelay = 1e9; return r; } // the plate does not knit together here either

  // ---- looking and aiming. Every round hits here: this is where you look at what a gun does, not at your luck
  oddsOn(T, w) { return super.oddsOn(T, w) === null ? null : 100; }
  updateCamera(dt) {
    if (!this.o?.close) { super.updateCamera(dt); return; }
    const g = this.aiMeshes[0].group, T = this.turn, c = this.camera, a = g.rotation.y + T.a, y = g.position.y + 0.95, h = Math.cos(T.up) * T.d; this.playerRider.bones.head.scale.setScalar(this._headK ?? 1); // the bolted views take it off
    c.position.set(g.position.x + Math.sin(a) * h, Math.max(g.position.y + 0.12, y + Math.sin(T.up) * T.d), g.position.z + Math.cos(a) * h); c.lookAt(g.position.x, y, g.position.z); if (c.fov !== 44 || c.near !== 0.1) { c.fov = 44; c.near = 0.1; c.updateProjectionMatrix(); } this.eye.fresh = false; this.eye.focus.copy(g.position); this.shake = 0;
  }
  aimRay() {
    const g = this.aiMeshes[0].group.position; if (!this.auto && !this.o.close) return super.aimRay(); const P = this.player, from = new THREE.Vector3(P.x, P.y + 1.35, P.z), to = new THREE.Vector3(g.x, g.y + 1.12, g.z);
    if (!this.auto) { const { origin, dir } = super.aimRay(), n = to.clone().sub(origin), k = n.dot(n) / Math.max(1e-3, dir.dot(n)); if (k > 0) to.copy(origin).addScaledVector(dir, k); } // the spot under the cursor, on the plane they stand in
    return { origin: from, dir: to.sub(from).normalize() };
  }

  // ---- time: 1, or slower to look at it
  frame() {
    if (!this.home) return; const now = performance.now(), dt = Math.min(0.05, (now - this.real) / 1000); this.real = now; this._last = now - dt * 1000 * this.o.slow; this.ammo = this.ammoMax; this.drawT = 0; this.btMeter = 1; if (this.volume != null && this.audio.master && this.audio.master.gain.value !== 0.5 * this.volume) this.loud(this.volume);
    if (this.keen && this.autoGun) this.autoGun.charge = 1; if (this.queue && this.shootCd <= 0) { this.queue = false; const was = this.auto; this.auto = true; this.tryShoot(); this.auto = was; } super.frame();
  }
  get target() { const a = this.ais[0]; return { name: a.name, armor: a.armor / a.armorMax, hp: a.eliminated ? 0 : a.hp / a.hpMax, out: a.eliminated, said: this.hud.messageT > 0 ? this.hud.message : '' }; }
  dispose() { lock(false); this.ro.disconnect(); this.deaf(); super.dispose(); this.renderer.forceContextLoss(); for (const [u, v] of this.keep) u.value = v; useLevel('high'); }
}

// a change to this file must not leave an open page running the old range
if (import.meta.hot) import.meta.hot.accept(() => location.reload());
