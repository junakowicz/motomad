import * as THREE from 'three';
import { foe } from './southAuto.js';

// ---------------------------------------------------------------------------
// What the relics out of the long stories do that no other gun does (`special` in
// weapons.js, with their numbers). Everything else about them is an ordinary shot:
// Game asks here only what comes of it, on race time, so bullet time counts.
//   drill   part of the hit goes past the armour       twice   a bang that is a lie, and then one that isn't
//   pair    one barrel and then the other              notice  counts, and the fourteenth ends it
//   lift    off the road
// And what the ice box does (gear.js): once a ride, an empty gun is a full one.
// Riders who live on somebody else's computer get plain hits, and a push for the lift.
// ---------------------------------------------------------------------------
const KEEP = 4; // seconds the time clock remembers somebody it has not hit again
const _p = new THREE.Vector3();
const near = (a, p) => { const q = a.pose(); return Math.hypot(q.x - p.x, q.z - p.z); };
const about = (a) => foe(a) && !a.eliminated && a.finishTime == null; // still there to be frightened

export class OwnWay {
  constructor(G) { this.G = G; this.reset(); }
  reset() { this.barrel = 0; this.at = -9; this.got = new Set(); this.stuck = []; this.who = null; this.n = 0; this.left = 0; this.cold = !!this.G.townGear?.includes('icebox'); }

  // the trigger was pulled: seconds until it may be pulled again
  wait(w) {
    const G = this.G; if (w.special !== 'pair') return G.gunCd;
    if (this.barrel !== 1 || G.raceT - this.at > G.gunCd) { this.barrel = 1; this.at = G.raceT; this.got.clear(); return w.second * G.gunCdMul; } // left too long, it is loaded again
    this.barrel = 2; return G.gunCd;
  }
  // how hard this one hits whoever is in front of it, a rider or a truck
  dmg(o, w) {
    if (w.special === 'pair') { if (this.barrel === 1) this.got.add(o); else if (this.got.has(o)) return w.dmg * w.both; }
    if (w.special === 'notice') { if (o !== this.who) { this.who = o; this.n = 0; } this.left = KEEP; if (++this.n >= w.nth) { this.n = 0; this.last = o; return w.dmg + w.final / 25; } this.last = null; }
    return w.dmg;
  }
  // a rider is hit -> what aiHit says about it
  hit(a, w, stun, end) {
    const G = this.G, all = this.dmg(a, w) * 25, type = w.damageType;
    if (w.special === 'drill' && !a.remote && a.armor >= 1) {
      const first = G.aiHit(a, all * (1 - w.through), stun * 0.4, type); if (first === 'dead' || a.eliminated) return first;
      const plate = a.armor; a.armor = 0; const r = G.aiHit(a, all * w.through, stun * 0.4, type); if (r !== 'dead') a.armor = plate; return r; // the plate is still there, with a hole in it
    }
    if (w.special === 'notice' && this.last === a) { const r = G.aiHit(a, all, G.gunStun * 1.3, type); a.slowT = Math.max(a.slowT || 0, w.out); this.part('twoweeks', 'l', end); G.shake = Math.max(G.shake, 0.4); G.sparks.burst(end, 26, 9); return r; }
    const r = G.aiHit(a, all, stun, type); if (w.special === 'lift' && r !== 'dead') this.lift(a, w, end); return r;
  }
  // burning or cold for longer than after any other gun (burn, slow in weapons.js)
  stay(a, w) { if (a.remote || a.eliminated) return; if (w.burn && a.burnT > 0) a.burnT = Math.max(a.burnT, w.burn); if (w.slow && a.slowT > 0) a.slowT = Math.max(a.slowT, w.slow); }
  // it hit the machine under him: that is enough for this one
  metal(a, w, end) { if (w.special === 'lift') this.lift(a, w, end); else if (w.special === 'notice' || w.special === 'pair') this.dmg(a, w); }
  lift(a, w, end) {
    const G = this.G, side = Math.random() < 0.5 ? -1 : 1; this.part('pullup', 'l', end); if (a.remote) { a.hitV += side * 3.5; return; }
    if (!a.airborne) { a.airborne = true; a.vy = w.lift; a.y += 0.02; } a.hitV += side * 1.2; a.stun((2 * w.lift) / 9.81); a.speed *= 0.9;
    a.throttleRamp = Math.min(a.throttleRamp ?? 1, 0.2); G.dust?.burst?.({ x: end.x, y: end.y - 0.8, z: end.z }, 8, 3);
  }
  // FALSE ALARM lands. true: that was the lie, and the rest is up to us
  lie(best, zone, end, w) {
    if (w.special !== 'twice' || (best && zone !== 'rider' && zone !== 'bike')) return false; const G = this.G; let who = best && foe(best) ? best : null, d = w.blast;
    for (const a of G.ais) if (about(a)) { const q = near(a, end); if (!who && q < d && best !== a) { d = q; this.close = a; } if (q < w.blast * 1.6) { a.slowT = Math.max(a.slowT || 0, w.brake); a.hitReactT = Math.max(a.hitReactT || 0, 0.7); a.throttleRamp = Math.min(a.throttleRamp ?? 1, 0.1); } }
    this.stuck.push({ w, a: who || this.close || null, p: end.clone(), t: w.late, tick: 0 }); this.close = null;
    this.part('falsealarm', 'b', end); G.sparks.burst(end, 18, 7); G.shake = Math.max(G.shake, 0.22); if (best) G.hud.hitT = 0.25; return true;
  }
  // a sound of its own, from where it happens
  part(id, k, p) { this.G.audio.guns?.part?.(id, k, p); }

  // the first time there is not enough left for a shot
  dry() {
    const G = this.G; if (!this.cold || G.ammo >= G.weapon.cost || G.playerDowned) return; this.cold = false; G.ammo = G.ammoMax; G.dryT = 0; G.flash('THE ICE BOX: YOUR GUN IS FULL AGAIN'); G.audio.reload?.(); G.audio.beep(420, 0.05);
  }
  update(dt) {
    const G = this.G; if (this.left > 0 && (this.left -= dt) <= 0) { this.n = 0; this.who = null; } if (this.who?.eliminated || this.who?.dead) { this.who = null; this.n = 0; }
    const g = G.playerRider.gun; if (g?.count !== undefined) g.count = this.n; // the lamps on the time clock
    if (this.stuck.length) this.stuck = this.stuck.filter((s) => {
      const a = s.a; if (a && !a.fall && !a.eliminated) { const q = a.pose(); s.p.set(q.x, q.y + 0.8, q.z); } s.t -= dt; s.tick -= dt; if (s.t > 0) { if (s.tick <= 0) { s.tick = 0.12; G.sparks.burst(s.p, 3, 3); } return true; }
      const stun = G.gunStun * s.w.stun; if (a && about(a)) { G.harm.mark(_p.copy(s.p).setY(s.p.y + 0.3), s.p); if (G.aiHit(a, s.w.dmg * 25, stun, s.w.damageType) !== 'armor') { G.statHits++; a.speed *= 0.7; } else { G.statBikeHits++; a.speed *= 0.9; } a.hitReactT = 0.9; G.hud.hitT = 0.4; }
      G.detonate(s.p, s.w, stun); return false;
    });
  }
}
