// ---------------------------------------------------------------------------
// The paper range: the game's own guns, fired by the game's own code at riders
// who feel exactly what they feel in a race, without a picture or a sound. Nothing
// here says again what a hit does: Game.tryShoot, Game.aiHit, LostGuns, AutoGun and
// AIRider say it. What is left out is only what can be seen or heard, and the aim:
// here it is always dead on. Of the chance to hit (chance.js) only that is left which
// belongs to the gun: what is too far off for it, or for rounds that fly apart.
// With `arms` (weapon skills) and `calm` in the settings it is somebody's own chance.
//   until     seconds and shots to take a rider out      empty   what one full charge does
//   flood     damage a second                             single  one shot, and how long it stuns
//   minute    riders it takes out in a minute             bullets how many of theirs you can take
// `w` is a set of numbers as weapons.js keeps them, so a changed one can be tried.
// ---------------------------------------------------------------------------
import { sameDice } from '../game/cleanRide.js';
import * as THREE from 'three';
import { Game } from '../game/Game.js';
import { AIRider } from '../game/ai.js';
import { AutoGun } from '../game/autogun.js';
import { LostGuns } from '../game/lostGuns.js';
import { buildBikeGun } from '../game/bikeGuns.js';
import { BIKES } from '../game/bikes.js';
import { Flesh } from '../game/life.js';
import { shotOdds } from '../game/chance.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const DT = 1 / 60;
const PACE = 40, HAND = 1.35, CHEST = 1.0; // metres a second everybody rides at
// something that takes every question and every order, and does nothing: sparks, sounds, meshes
const nothing = new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'length' ? 0 : k === 'then' ? undefined : nothing),
  set: () => true, apply: () => nothing, construct: () => nothing, has: () => true,
});
const list = () => ({ list: [], shots: [], rockets: [], nades: [] });

// a straight road without an end
const road = {
  def: { surface: 'asphalt', bikeMods: { sport: { grip: 1, topSpeed: 1, accel: 1 }, cross: { grip: 1, topSpeed: 1, accel: 1 } }, offroad: {} }, halfWidth: 7, wallDist: 12, length: 1e7, finishS: 9e6, islands: [], mouths: [], samples: [],
  interpAt: (s) => ({ x: 0, y: 0, z: s, nx: 1, nz: 0, tx: 0, tz: 1, angle: 0, s, curv: 0, wallD: 12, wallL: 12, wallR: 12 }), sampleAt: (s) => road.interpAt(s),
  nearest: (x, z) => ({ index: 0, s: z, lateral: x, sample: road.interpAt(z) }), heightAt: () => 0, isInTunnel: () => false, isOnBridge: () => false, openAt: () => false,
};
export { sameDice };

function world({ armour = 100, life = 100, dist = 12, riders = 1, charge = 1, recharge = 1, gunStun = 1, ammoRegen = HOUSE.back, mount = null, arms = null, calm = 0 }) {
  const G = Object.create(Game.prototype), at = { d: dist };
  const own = {
    net: null, crew: null, fight: null, field: null, paused: false, raceT: 5, gunOut: true, drawT: 0, dryT: 0, shootCd: 0, hud: { finished: false, hitT: 0 }, fat: 1, arms: arms || {}, calm, btActive: false, breachMul: 1, camKick: 0, shake: 0, dry: 0, outs: [], fired: 0,
    ammoMax: HOUSE.charge * charge, ammo: HOUSE.charge * charge, ammoRegen: ammoRegen * recharge, gunCdMul: 1, gunStun: HOUSE.stun * gunStun, statHits: 0, statBikeHits: 0, statIntercepts: 0, combat: [], barrels: [], barrelChain: [],
    tankers: list(), gunships: list(), birds: list(), hunters: list(), launchers: list(), drones: list(), track: road, trackDef: { surface: 'asphalt', night: false },
    player: { x: 0, y: 0, z: 100, heading: 0, speed: PACE, lean: 0, crashed: false, airborne: false, hitV: 0, info: { s: 100, lateral: 0, hint: 0 }, spec: { topSpeed: 60 } }, input: { state: { throttle: 0, brake: 0 } },
    fx: { exposure: 1, rippleAt() {}, ripples: nothing }, camera: new THREE.PerspectiveCamera(60, 1.6, 0.1, 500), eye: { ear: new THREE.Vector3(0, 2, 94) },
    playerMesh: new THREE.Group(), playerRider: { gun: null, muzzle: new THREE.Object3D() }, playerDowned: false, armor: 0, armorMax: 90, scene: { add() {}, remove() {} },
  };
  for (const k of ['sparks', 'harm', 'audio', 'dust', 'smoke', 'stamps', 'boomFx', 'impactFlash', 'casings', 'muzzleFx', 'playerRide']) own[k] = nothing;
  for (const k in own) Object.defineProperty(G, k, { value: own[k], writable: true, configurable: true }); // `over` and its like stay the game's own
  G.gunBlast = G.spawnTracer = G.flash = G.damagePlayer = G.cash = G.boom = () => {}; G.roadY = () => 0; G.riderDown = (a) => { a.eliminated = true; G.outs.push(G.raceT); }; // the blast you see; whom it hurts is counted where it goes off
  G.playerMesh.add(G.playerRider.muzzle); G.playerRider.muzzle.position.set(0.3, HAND, 0.4);
  G.ais = Array.from({ length: riders }, (_, i) => { const a = new AIRider(road, BIKES[0], { startS: 100 + dist + i * 4, startLat: i ? 2.4 : 0 }); Object.assign(a, { side: 'foe', id: i, d: i * 4, lat: i ? 2.4 : 0, speed: PACE, armorMax: armour, armor: armour, hpMax: life, hp: life, hurt: armour + life, cast: {} }); a.lateral = a.lat; return a; });
  G.foes = G.ais;
  const to = new THREE.Vector3();
  G.aimRay = () => { const a = G.ais.find((x) => !x.eliminated) || G.ais[0], p = a.pose(), origin = new THREE.Vector3(G.player.x, HAND, G.player.z); return { origin, dir: to.set(p.x, p.y + CHEST + 0.15, p.z).sub(origin).normalize().clone() }; };
  // the ball the game itself puts round a rider's body before it looks closer (Game.pickTarget)
  G.pickTarget = (o, dir, range, past = null) => { let best = null, bestT = 1e9; for (const a of G.ais) { if (a.eliminated || past?.has(a)) continue; const p = a.pose(); to.set(p.x - o.x, p.y + 1.15 - o.y, p.z - o.z); const t = to.dot(dir); if (t < 3 || t > range || t > bestT) continue; if (Math.sqrt(Math.max(0, to.lengthSq() - t * t)) < 0.65) { best = a; bestT = t; } } return { best, bestT, bestZone: best ? 'rider' : null }; };
  if (!arms) { // no luck in the tables: of a gun whose rounds hit one time in three, every third one does
    let due = 0.5; G.oddsOn = (T, w) => (Game.prototype.oddsOn.call(G, T, w) === null ? null : clamp(shotOdds({ base: w.base || w.id, spread: w.spread, dist: at.d }).list.reduce((n, [what, v]) => n + (what === 'FAR' ? v : 0), 100), 5, 100));
    G.comes = (o, dir, w, seen = null) => { const T = seen || G.pickTarget(o, dir, w.range || 160), c = G.oddsOn(T, w); if (c !== null) due += c / 100; const hit = c === null || due >= 0.9999; if (c !== null && hit) due -= 1; return { ...(hit ? T : { best: null, bestZone: null }), end: o.clone().addScaledVector(dir, T.best ? (hit ? T.bestT : T.bestT + (w.blast || 0) + 5) : w.range || 160) }; };
  }
  G.put = () => { for (const a of G.ais) if (!a.eliminated) { a.s = a.progress = G.player.info.s + at.d + a.d; a.lateral = a.lat; a.speed = PACE; a.latVel = a.hitV = 0; } };
  // everybody a step further, still where they were to each other
  G.tick = () => { G.raceT += DT; const P = G.player; P.info.s += PACE * DT; P.z = P.info.s; G.playerMesh.position.set(P.x, 0, P.z); G.playerMesh.updateMatrixWorld(true); G.camera.position.z = P.z - 6; G.eye.ear.z = P.z - 6; for (const a of G.ais) if (!a.eliminated) a.step(DT, G.raceT); G.put(); };
  G.put(); if (mount) G.playerPM = { autoGun: mount }; return G;
}

// ---- the gun in your hand ------------------------------------------------------------
export function hand(w, o) {
  const G = world(o); G.weapon = w; G.gunCd = w.cd * G.gunCdMul; G.lost = new LostGuns(G); const L = G.lost;
  L.ready = () => { L.kit = nothing; L.kits = { [w.act]: nothing }; L.warm = 0; return nothing; }; L.beam = L.streak = L.toss = () => {}; L.bits = null; if (w.act === 'grow') { L.bito.foam = nothing; L.bito.put = () => {}; L.bito.chunks = () => {}; } if (w.act === 'link') L.bito.strands = Array.from({ length: 4 }, () => ({ busy: false, draw() {}, free() { this.busy = false; } }));
  if (w.act === 'seek') { L.held = G.ais[0]; L.heldT = 1e9; L.kit = { rib: Array.from({ length: 5 }, () => ({ busy: false, draw() {}, free() { this.busy = false; } })), orb: [] }; L.kits = { seek: nothing }; L.ready = () => L.kit; }
  const shoot = G.tryShoot; G.tryShoot = function () { const was = this.ammo, ready = this.shootCd <= 0 && this.drawT <= 0; shoot.call(this); if (this.ammo < was) this.fired++; else if (ready && !this.dry) this.dry = this.raceT; };
  G.go = () => { G.shootCd = Math.max(0, G.shootCd - DT); G.ammo = Math.min(G.ammoMax, G.ammo + G.ammoRegen * DT); G.tryShoot(); G.tick(); L.update(DT, true); }; return G; // Game.frame does it in this order
}

// ---- the gun on the bike ---------------------------------------------------------------
const guns = {}; // built once each: what they are made of is not looked at here
function mounted(w, lvl, o) {
  const id = w.id, rig = guns[id]?.rig || buildBikeGun(id, 1, new THREE.MeshBasicMaterial(), null, true), G = world({ ...o, mount: rig }); G.playerMesh.add(rig.root); rig.root.position.set(-0.35, 0.8, 0.5);
  let A = guns[id]; if (!A) { const Q = AutoGun.prototype, pin = Q._pin; Q._pin = () => ({ visible: false }); try { A = guns[id] = new AutoGun(G, { id, lvl }); } finally { Q._pin = pin; } A._throw = A._bits = A._mark = () => {}; A._fire = A.fire; }
  A.G = G; A.lvl = lvl; A.w = w; A.cd = w.cd[lvl - 1] / (o.recharge ?? 1); A.reset(); A.charge = 1; A.fire = function (t) { G.fired++; this._fire(t); }; G.autoGun = A; G.go = () => { G.tick(); A.update(DT, true); }; return G;
}

// ---- what comes out of it ----------------------------------------------------------------
const MOST = 90, N = 1e7; // seconds: nobody waits longer than that. N: somebody who does not fall
const run = (w, lvl, o, fn) => sameDice(() => fn(w.cd.length ? mounted(w, lvl, o) : hand(w, o))); // a bike gun has one waiting time for every mark
const total = (G) => G.ais.reduce((n, a) => n + a.hurt - a.armor - a.hp, 0), deep = (o, plate) => ({ ...o, armour: plate ? N : 0, life: N });

// one rider taken out: seconds and shots, null if it takes longer than anybody waits
export const until = (w, lvl, o) => run(w, lvl, o, (G) => { const t0 = G.raceT; while (!G.outs.length && G.raceT - t0 < MOST) G.go(); return G.outs.length ? { s: G.outs[0] - t0, shots: G.fired } : null; });
// how many shots until somebody's armour is gone
export const strip = (w, armour) => run(w, 1, { dist: 15, armour, ammoRegen: 1e6 }, (G) => { const t0 = G.raceT; while (G.ais[0].armor >= 1 && G.raceT - t0 < MOST) G.go(); return G.fired; });
// damage a second for as long as the charge would last: here it always does
export const flood = (w, lvl, o, plate, secs = 20) => run(w, lvl, { ...deep(o, plate), ammoRegen: 1e6 }, (G) => { const t0 = G.raceT; while (G.raceT - t0 < secs) G.go(); return total(G) / secs; });
// everything one full charge does with nothing coming back: the trigger is held until it clicks, and what is in the air may land
export const empty = (w, o, plate) => run(w, 1, { ...deep(o, plate), ammoRegen: 0 }, (G) => { const t0 = G.raceT; while (!G.dry && G.raceT - t0 < MOST) G.go(); const shots = G.fired; G.tryShoot = () => {}; for (let t = 0; t < 5; t += DT) G.go(); return { shots, s: (shots - 1) * G.gunCd, damage: total(G) }; });
// one shot at somebody without armour: what it takes, and how long they do not know where they are going
export const single = (w, lvl, o) => run(w, lvl, deep(o, false), (G) => { let stun = 0; const t0 = G.raceT; while (!G.fired && G.raceT - t0 < MOST) G.go(); G.tryShoot = () => {}; if (G.autoGun) G.autoGun.cd = 1e9; for (let t = 0; t < 5; t += DT) { stun = Math.max(stun, G.ais[0].stunTimer); G.go(); } return { damage: total(G), stun }; });
// a minute with a finger on it, one rider after the other in full armour (or three side by side): how many of them it takes out.
// Somebody half gone counts as half
export const minute = (w, lvl, o, riders = 1) => run(w, lvl, { ...o, riders }, (G) => {
  const full = (o.armour ?? 100) + 100, t0 = G.raceT; let n = 0; G.riderDown = (a) => { n++; a.hp = a.hpMax; a.armor = a.armorMax; a.stunTimer = a.burnT = a.slowT = a.shockLock = a.armorRegenDelay = 0; };
  while (G.raceT - t0 < 60) G.go(); return n + G.ais.reduce((k, a) => k + (full - a.armor - a.hp) / full, 0);
});

// ---- the other way round: you, and how many of their bullets you can take ------------------------
// gap: seconds between two of them. HOUSE: what stands in the middle of Game.js and has no name there;
// .numbers-run.mjs looks whether it still says the same
export const HOUSE = { charge: 35, back: 3.15, stun: 1.8, plate: 90, life: 100, bullet: 14, mend: 3, wait: 4.5, gap: 5 };
export function bullets(mods, gap = 0, most = 99) {
  const G = Object.create(Game.prototype), max = HOUSE.plate + (mods.plate || 0), own = { net: null, player: { stun() {}, crash() {} }, audio: nothing, harm: nothing, hud: { finished: false }, flash() {}, finishRace() {}, raceT: 1, playerDowned: false, armorMax: max, armor: max, hpMax: HOUSE.life + (mods.life || 0), mendWait: HOUSE.wait * (mods.wait ?? 1), mendMul: mods.mend ?? 1, armorRegenDelay: 0 };
  for (const k in own) Object.defineProperty(G, k, { value: own[k], writable: true, configurable: true }); G.flesh = new Flesh(G, null, mods); let n = 0;
  while (!G.playerDowned && n < most) { G.damagePlayer(HOUSE.bullet, 1); n++; for (let t = 0; t < gap; t += DT) { if (G.armorRegenDelay > 0) G.armorRegenDelay -= DT; else G.armor = Math.min(G.armorMax, G.armor + HOUSE.mend * G.mendMul * DT); G.flesh.tick(DT); } } return G.playerDowned ? n : null;
}
