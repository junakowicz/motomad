import { Game } from './Game.js';
import { Floor } from './arena/floor.js';
import { Place } from './arena/place.js';
import { Fight } from './arena/fight.js';
import { getTrack } from './tracks.js';
import { TOWNS } from './towns.js';

// ---------------------------------------------------------------------------
// The arena: the race class with a round floor in place of the road and nobody
// else on it. Bike, rider, guns, tyres, sound, bullet time and touch are the
// ones of the road because they are the same code. What is different is here:
// no lap, no traffic, and a Fight (arena/fight.js) that runs the machine.
// ---------------------------------------------------------------------------
const MEND = 0.4; // armour takes its time in here: every hit is one you will miss later
const NONE = () => ({ list: [], shots: [], rockets: [], nades: [], update() {}, reset() {}, resetAll() {}, jolt() {} });
function empty(G) { // what a race has and an arena has not
  G.tankers = NONE(); G.gunships = NONE(); G.birds = NONE(); G.hunters = NONE(); G.launchers = NONE(); G.drones = NONE(); G.patrol = null;
  G.pieces = { sag: () => 0, block: () => null, reset() {}, update() {} };
}

export class ArenaGame extends Game {
  // file: what loadBoss(town) gave. crew: who watches. tries: losses in a row
  constructor(container, { bikeId, file, rpgMods = null, quality = null, crew = [], tries = 0, stake = null, life = null }) {
    const sp = file.arena, C = TOWNS[sp.town || file.town] || TOWNS.ember, base = sp.floor === 'dirt' ? 'mojave' : 'riviera', road = getTrack(base);
    const def = { id: `arena-${file.town}`, name: file.def.name, fogDist: sp.fogDist ?? 620, surface: road.surface, offroad: road.offroad, bikeMods: road.bikeMods, night: !!(sp.night ?? C.night), wet: (sp.wet ?? C.wet ?? 0) > 0.5 };
    const floor = new Floor(def, sp.shape || { r: 98 }); let place = null; floor.make = (scene, renderer, o) => (place = new Place(scene, renderer, o, sp, floor, file.town, file.def));
    super(container, { bikeId, trackId: base, rpgMods, quality, life, arena: { def, floor, empty } });
    this.mendMul *= MEND; this.flesh.pace = MEND; floor.rider = this.player; this.place = place; if (sp.dust) { const u = this.smoke.mat.uniforms; u.uDustLit.value.set(sp.dust[0]); u.uDustDark.value.set(sp.dust[1]); } const read = this.input.update.bind(this.input); this.input.update = (dt) => (this.fight ? this.fight.drive(read(dt)) : read(dt));
    this.fight = new Fight(this, file, { crew, tries, stake });
    this._hide = () => this.fight.sound.hush(document.hidden || this._paused); document.addEventListener('visibilitychange', this._hide);
  }
  get paused() { return this._paused; }
  set paused(v) { this._paused = v; this.fight?.sound.hush(v || document.hidden); }

  gridSlot() { return { s: this.track.spot(0, 0, 0), lat: 0 }; }
  initRace() { super.initRace(); this.fight?.reset(); }
  trackProgress() { this.playerProgress = 0; }
  finishRace() { this.fight?.dead(); }
  computeMiniPath() { this.miniTransform = (p) => p; return []; }
  updateTankers(dt) { this.fight.tick(dt); }
  updateCombat() {}
  pushApart() { this.player.shoveWant = 0; this.fight.touch(); }

  // ---- shooting: everything goes through Fight.pick and Fight.hit
  tryShoot() { if (this.fight.phase !== 'fight') return; const cd = this.shootCd; super.tryShoot(); if (this.shootCd > cd) this.fight.fired(0.55); }
  pickTarget(origin, dir, range) { return this.fight.pick(origin, dir, range); }
  hitMachine(zone, o, dmg, end, mine = true) { return this.fight.hit(zone, o, dmg, end, mine); }
  firePellet(origin, dir, muzzle, w, T) { const r = w.boom ? this.pickTarget(origin, dir, w.range || 160) : null, was = super.firePellet(origin, dir, muzzle, w, T); if (r) this.fight.splash(origin.clone().addScaledVector(dir, r.best ? r.bestT : w.range || 160), w.blast * 0.6, w.dmg * 0.4, r.best); return was; }

  // ---- thrown off: the body glances off what is there, not off a road
  startRagdoll() {
    const P = this.player, F = this.fight, k = F?.kick; P.info.s = this.track.glance(P.x, P.z, P.y, P.heading - P.slip); super.startRagdoll();
    if (k && this.ragdoll) { F.kick = null; const h = 1 / 120; for (const n in this.ragdoll.o) { this.ragdoll.o[n].x -= k.x * h; this.ragdoll.o[n].z -= k.z * h; } const w = this.wreck, x = Math.sin(w.dir) * w.v + k.x * 0.8, z = Math.cos(w.dir) * w.v + k.z * 0.8; w.dir = Math.atan2(x, z); w.v = Math.min(40, Math.hypot(x, z)); }
  }
  updateRagdoll(dt) { super.updateRagdoll(dt); const p = this.ragdoll?.p; if (p) for (const n in p) this.track.clear(p[n], 0.18, p[n].y); }

  updateCamera(dt) { super.updateCamera(dt); this.fight?.view(dt); }
  updateHud(dt) { super.updateHud(dt); if (this.hud.message === 'HARD LANDING') this.hud.message = ''; this.fight.marker(); }
  updateAudio() { super.updateAudio(); this.fight.sound.update(); }
  dispose() { document.removeEventListener('visibilitychange', this._hide); this.fight?.dispose(); super.dispose(); }
}
