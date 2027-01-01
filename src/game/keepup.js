import { ON_BIKE, UPGRADES, applyUpgrades, topOf } from './career.js';
import { EDGE, ROAD_BIKE, getBike, surfaceMods } from './bikes.js';
import { tuneBike } from './gear.js';
import { BIKE_GUNS, handGun, loadArsenal, lvlOf } from './weapons.js';
import { mountedGun } from './crewRide.js';
import { PERKS_MOST } from './perks.js';

// ---------------------------------------------------------------------------
// The others go shopping too. Whatever you own beyond the basics, the riders
// against you have a part of it: a better engine, heavier plate, guns that hit
// harder, and on the two best of them a gun on the bike, once you have one.
//
//   - The machine is the same for all of them, and it is never more than yours,
//     unless RIVAL SKILL is at 9 or 10 (dial in bikes.js), or the race is for a road (roadReady).
//     Nothing here looks at where anybody is in the race.
//   - They are a few rides behind. What you buy is all yours on the first ride
//     after it; then the field closes in, and stops short of you.
//   - With nothing bought, everything here is 1 and the race is the first one.
//   - Everything that makes a bike quicker counts: engine, tyres and brakes out of
//     the garage, parts out of the towns, and the perks. Tread for the rain and
//     forks for the dirt help them where they help you, and whoever has learned
//     to sit in a slipstream has shown them how.
//   - They learn while you do. The more perks you have chosen, whichever they are, the
//     closer they get to everything your machine can do (and with all of them, all the
//     way), the sooner they are themselves again after a hit of yours, and the less they
//     wait between two shots (WISE).
//   - Whoever has to be brought through safely (escort) owns nothing, so the ones
//     after them wear what they always wore.
//
//   - What makes a bike quicker is kept for each of your machines: a new one starts
//     bare, they come down with you, and what you bolt on to it is news again.
//
// `Field` is made once per race. What the field has got to so far is kept in
// the browser, as ratios to a rider who owns nothing.
// ---------------------------------------------------------------------------
const KEY = 'motomad-field';
const PACE = 0.45; // of what is missing, after every race you finish
const RIDE = 0.85, HIDE = 0.4, PUNCH = 0.7; // how much of your lead they make up in the end: on the road nearly all of it, or a bike with everything on it wins on its own
const WISE = { stun: 0.2, rest: 0.2 }; // with all your perks: a fifth less of both. LEAD WRIST makes up for the first, no more
const TOUGH = 1.5; // and never more plate and life than this many times the plain rider
const DRIVE = ['topSpeed', 'accel', 'brake', 'grip', 'leanSpeed'], KNACK = ['tow', 'dirt', 'wet'], ALL = [...DRIVE, ...KNACK, 'fire', 'body', 'mount', 'craft'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// what one full charge does to a rider, against the pistol you began with (1).
// Not every pellet lands; a slug that bursts hits twice.
const bite = (w) => (6 * w.dmg * (w.pellets > 1 ? w.pellets * 0.7 : 1) * (w.boom ? 1.6 : 1) * more(w)) / w.cost;
// a relic at MK2 gets better at what only it does, and that is more than its damage says. 1 at MK1
const more = (w) => (w.refund ? 1 + (w.refund - 8) * 0.06 : 1) * (w.nth ? 14 / w.nth : 1) * (w.both ? (1 + w.both) / 2.35 : 1) * (w.through ? 0.35 + w.through : 1) * (w.burn ? 1 + (w.burn - 3) * 0.04 : 1);
const stats = (id, lvl) => handGun(id)?.levels[lvlOf(lvl) - 1];

export function yours(up, mods = {}, a = loadArsenal()) {
  const one = Object.fromEntries(DRIVE.map((k) => [k, 1])), bike = tuneBike(applyUpgrades(one, up), mods, { rain: false, dirt: false });
  // the best you own, not the one in your hand: you can change it at any moment
  const gun = Math.max(1, ...Object.entries(a.owned).filter(([, l]) => l).map(([id, l]) => { const w = stats(id, l); return w ? bite(w) : 0; }));
  const mount = Math.max(0, ...Object.entries(a.mounts || {}).filter(([id]) => BIKE_GUNS[id]).map(([, l]) => Math.min(3, l)));
  return {
    ...Object.fromEntries(DRIVE.map((k) => [k, bike[k]])), tow: mods.draft ?? 1, dirt: mods.dirt ?? 1, wet: mods.rain ?? 1,
    fire: gun * (((mods.charge ?? 1) + (mods.recharge ?? 1)) / 2) * (1 + 0.4 * (1 / (mods.gunCd ?? 1) - 1)) * (1 + 0.08 * up.gun) + (mount && 0.1 + 0.08 * mount),
    body: (190 + 30 * up.armour + (mods.plate || 0) + (mods.life || 0)) / 190, mount: 1 + mount, craft: 1 + Math.min(1, (mods.perks || 0) / PERKS_MOST),
  };
}

// ---- a race for a road ------------------------------------------------------
// On the contract that wins a road (claim: roadClaim in rpg.js) nobody comes on less than ROAD_BIKE with
// everything a mechanic can do to it, and one step of RIVAL SKILL on top (EDGE), whatever you ride. At RIVAL
// SKILL 5 a clean ride on the bike you begin with is some 20 seconds too slow, with all its upgrades still two
// or three, and VIPERA SENIOR with all of them is just fast enough. With more under you than that they follow
// you as they always do. Every other ride, and your own crew, keep to the rule that nobody has more than you.
export const DONE_UP = Object.fromEntries(ON_BIKE.map((k) => [k, topOf(k)]));
const roadBike = () => applyUpgrades(getBike(ROAD_BIKE), DONE_UP);
export function roadReady(b, def, wet = false, edge = 1) {
  const f = roadBike(), e = edge * (1 + EDGE), m = surfaceMods(def, b), y = surfaceMods(def, f), o = { ...b }; if (wet) f.grip *= 0.84;
  for (const k of ['topSpeed', 'accel', 'grip']) o[k] = Math.max(b[k], (e * f[k] * y[k]) / m[k]);
  o.brake = Math.max(b.brake, e * f.brake); for (const k of ['maxLean', 'leanSpeed']) o[k] = Math.max(b[k], f[k]); return o;
}
// How much longer a road takes on this bike than on that one: 0.15 is 15 % slower. What clean rides on four roads
// and thirteen bikes came to: top speed is worth about half of itself, pull an eighth, and the rest next to nothing
export function behindRoad(b, def) {
  const f = roadBike(), m = surfaceMods(def, b), y = surfaceMods(def, f), part = (k) => (f[k] * y[k]) / (b[k] * m[k]);
  return part('topSpeed') ** 0.52 * part('accel') ** 0.12 - 1;
}

const load = () => { try { const f = JSON.parse(localStorage.getItem(KEY)); return f && ALL.every((k) => f[k] === undefined || f[k] >= 1) ? f : null; } catch { return null; } };
const save = (f) => { try { localStorage.setItem(KEY, JSON.stringify(f)); } catch { /* they start over next time */ } };

export class Field {
  // among: several people ride, and this is what they have between them (net/race.js)
  constructor(up, mods, kind = null, among = null, bikeId = null, even = 0) {
    this.id = bikeId;
    this.kind = kind; this.shared = !!among; this.you = among || yours(up, mods); this.has = among || load();
    if (!among && bikeId && this.has?.on) { // it has been counted per machine before; one they have not seen yet had nothing on it
      const seen = this.has.on[bikeId] || yours({ ...up, engine: 0, tires: 0, brakes: 0 }, mods); this.has = { ...this.has, ...Object.fromEntries(DRIVE.map((k) => [k, Math.max(1, +seen[k] || 1)])) };
    }
    if (!this.has || ALL.some((k) => !this.has[k])) this.keep((this.has = { ...Object.fromEntries(ALL.map((k) => [k, Math.max(1, this.you[k])])), ...this.has })); // somebody who has been riding for a while: so have they
    const at = (k) => Math.max(1, Math.min(this.has[k], this.you[k])); // lent it away, or left it in the wasteland: they do not have it either
    const mix = (a, b) => a + (b - a) * even, now = (k) => mix(at(k), Math.max(1, this.you[k])), wise = Math.min(1, now('craft') - 1), ride = mix(RIDE + (1 - RIDE) * wise, 1); // RIVAL SKILL 8 and up: all of it, and at once
    this.stun = kind === 'escort' ? 1 : 1 - WISE.stun * wise;
    this.drive = Object.fromEntries([...DRIVE, ...KNACK].map((k) => [k, 1 + ride * (now(k) - 1)]));
    this.tough = kind === 'escort' ? 1 : Math.min(TOUGH, 1 + HIDE * (at('fire') - 1));
    this.punch = 1 + PUNCH * (at('body') - 1);
    this.rest = kind === 'escort' ? 1 : Math.max(1 - WISE.rest * wise, this.punch / at('body')); // never more lead in all than your plate and life make up for
    this.mount = kind === 'escort' ? 0 : Math.round(at('mount')) - 1;
    const plate = (this.tough - 1) / (TOUGH - 1); // what you can see of it
    this.look = { plate: Math.round(2 * plate), engine: Math.round((this.drive.topSpeed - 1) / UPGRADES.engine.gives.topSpeed), gun: clamp(1 + Math.round(plate + (this.punch - 1) / 0.5), 1, 3) };
  }

  keep(f) { if (this.id) f.on = { ...f.on, [this.id]: Object.fromEntries(DRIVE.map((k) => [k, f[k]])) }; save(f); }

  bike(b, dirt) { const o = { ...b }; for (const k of DRIVE) o[k] = b[k] * this.drive[k]; if (dirt) o.grip *= this.drive.dirt; return o; }

  // one of theirs, dressed for this race
  dress(who, n) {
    if (who.friend) return who;
    const L = this.look, best = n < 2 && this.mount > 0;
    return { ...who, armorMax: Math.round(((who.armorMax + 100) * this.tough - 100) / 5) * 5, tier: Math.min(3, who.tier + L.plate), engine: Math.min(topOf('engine'), who.engine + L.engine), gunLvl: L.gun,
      mount: best ? { id: ['laser', 'ice', 'shock', 'acid', 'plasma'][who.number % 5], lvl: this.mount } : null };
  }

  // a race is over, and there are shops everywhere
  raceDone() { if (this.shared) return; const f = this.has; for (const k of ALL) { const d = this.you[k] - f[k]; if (d > 0) f[k] = d < 0.02 ? this.you[k] : f[k] + d * PACE; } this.keep(f); }
}

// ---- the guns on their bikes -------------------------------------------------
// The machine you know from your own bike (autogun.js), looking for the closest
// rider ahead of THEM. It counts as being shot: once it has hit you, nobody
// touches you for as long as after a bullet, so there are not more hits in a
// race than before, only other ones. It reads the road like yours does: whoever
// is in front of you cannot use it on you.
export class RivalGuns {
  constructor(G, punch) {
    const kind = G.crew?.kind, you = this.you = target(G), all = (a) => (kind ? G.ais.filter((o) => o.friend) : G.ais.filter((o) => o !== a)); // hired together, they leave each other alone
    this.guns = G.foes.filter((a) => a.cast.mount && G.aiMeshes[a.slot].autoGun).map((a) => mountedGun(G, a, [you, ...all(a)], (o, dmg, stun, type) => {
      if (a.human) return 'armor'; // their own computer says what their gun has hit (net/race.js)
      if (o !== you) { const r = G.aiHit(o, dmg * 0.65 * o.tough, stun, type, false); G.crew?.shotBy(a, o); return r; }
      you.hitT = G.raceT; const held = G.damagePlayer(Math.min(20, dmg) * punch, stun * G.armourScale * G.selfStunMul); G.playerImmunT = G.immunTime; G.shake = Math.max(G.shake, 0.4); G.flash('SHOT!'); return held ? 'armor' : 'hit';
    })).filter(Boolean);
    this.G = G;
  }
  reset() { this.you.hitT = -99; for (const g of this.guns) g.reset(); }
  update(dt, racing) { const G = this.G; for (const g of this.guns) g.run(dt, racing && G.raceT > 7 && G.aggroMul > 0); } // the first bends belong to the bikes
}

// you, as somebody a gun can look at
function target(G) {
  const P = G.player, fair = () => !P.crashed && P.stunTimer <= 0 && G.playerImmunT <= 0;
  return { hitT: -99, hitReactT: 0, burnT: 0, slowT: 0, spareT: 0, stunTimer: 0,
    get s() { return P.info.s; }, get y() { return P.y; }, get lateral() { return P.info.lateral; }, get finishTime() { return G.over ? 0 : null; },
    get speed() { return P.speed; }, set speed(v) { P.speed = Math.max(v, P.speed * 0.93); }, // felt, not stopped
    get eliminated() { return G.playerDowned || !!G.fall || (!fair() && G.raceT - this.hitT > 0.6); }, // a beam stays on what it has just hit
    pose: () => ({ x: P.x, y: P.y, z: P.z, heading: P.heading }) };
}
