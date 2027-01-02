import { PER_ROUND, Swing, carries, harmOf, lands, meets, restFor, roadBlow, stunThem, stunYou, willing } from './swing.js';
import { SwingArm } from './swingArm.js';
import { blowLvl, chosen } from './melee.js';
import { loadArsenal } from './weapons.js';
import { levelFromXp, loadRpg } from './rpg.js';
import { HURTS } from './roadguns.js';
import { buildBlow } from './blowModels.js';
import { AIM, calmOf, inFives, swingOdds, learnt } from './chance.js';
import { loadCareer } from './career.js';
import { play } from '../ui/uiSound.js';

// ---------------------------------------------------------------------------
// Who hits whom on the road, one of these for each race. The rules and the numbers are in
// swing.js, the arm in swingArm.js. What a blow does goes the same way as a shot: aiHit,
// damagePlayer, the crew's own rules, the wounds.
//
//   press()       the player swings (left button with the gun away, E at any time). While the left button
//                 stays down, whoever comes level within reach is hit, again and again
//   update(dt)    everybody's arms, and the rivals who want to
//   away()        the hand is off the bar
// None of this in a race with other people on their own computers, and none against a boss.
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), HAND = 1.15; // how high a blow lands
const THEIRS = 50; // how well the others hit who have learned everything, times how much of it they have (sharp in chance.js) and how good they are in this area (roadguns.js)
const WARM = 8; // seconds before the first of them tries it

export class RoadBlows {
  constructor(G, mods = {}) {
    this.G = G; this.off = !!(G.net || G.arena); this.sw = new Swing(); this.stretch = mods.stretch || 0; this.more = mods.swing || 1; this.them = [];
    const a = loadArsenal(), id = chosen(a); this.b = roadBlow(id, blowLvl(a, id), levelFromXp(loadRpg().xp || 0)); this.area = G.local?.area || 1;
    const c = loadCareer().skills || {}; this.arm = c.melee || 0; this.calm = calmOf(c.focus || 0, mods.focus ?? 1); // what you have learned
    this.hurts = (G.local ? HURTS[this.area] : HURTS[0]) / PER_ROUND; if (this.off) return;
    this.deal(); buildBlow(this.b.id, G.playerPM.mat, this.b.lvl); for (const t of this.them) if (t.b) buildBlow(t.b.id, G.playerPM.mat, t.b.lvl); // all of it made before the race begins
  }
  // what each of the others has with them today. Your own riders always have the iron out of their tool roll
  deal() { this.them = this.G.ais.map((a) => ({ sw: new Swing(), b: a.remote || a.side === 'guest' ? null : a.friend ? roadBlow('iron') : carries(this.area), rest: 0, to: null })); this.wait(); }
  wait() { for (const t of this.them) { t.sw.stop(); t.rest = WARM + Math.random() * 14; t.to = null; } }
  reset() { this.sw.stop(); this.to = null; this.G.hud.blow = null; this.wait(); for (const a of this.G.ais) a.swinging = false; for (const r of [this.G.playerRide, ...(this.G.aiRides || [])]) if (r) { r.sw = null; r.arm?.hide(); } }
  get quiet() { return !!this.G.haul?.o.quiet; }
  away() { return this.sw.free; }
  play(name) { if (!name || this.G.audio.muted) return; try { play(name); } catch { /* a blow without a sound */ } }

  // ---- where they are. From: { x, z, h } -> { across (+ left), along (+ ahead) }
  me() { const P = this.G.player, h = P.heading - P.slip; return { x: P.x, y: P.y, z: P.z, h, v: P.speed }; }
  him(a) { const p = a.pose(); return { x: p.x, y: p.y, z: p.z, h: p.heading, v: a.speed }; }
  gap(f, t) { const dx = t.x - f.x, dz = t.z - f.z, s = Math.sin(f.h), c = Math.cos(f.h); return { across: dx * c - dz * s, along: dx * s + dz * c, dv: t.v * Math.cos(t.h - f.h) - f.v, up: Math.abs(t.y - f.y) }; }
  there(a) { return !a.eliminated && !a.down && !a.fall && !a.human && a.finishTime == null; }

  // ---- the chance to hit whoever is in reach, per cent: yours is the number on the screen
  odds(a) { const G = this.G; return inFives(swingOdds({ aim: AIM, arm: this.arm, calm: this.calm, weapon: this.b.aim, lean: Math.abs(G.player.visLean || 0), slow: !!G.btActive, down: a.stunTimer > 0 }).chance); }
  theirs(a, b, to) { return swingOdds({ aim: THEIRS * (a.friend ? learnt(AIM * (this.G.field?.you?.aim ?? 9)) : (this.G.local?.aim ?? 1) * (this.G.field?.aim ?? 1)), weapon: b.aim, lean: Math.abs(a.lean || 0), down: to.stunTimer > 0 }).chance; }

  // ---- you ---------------------------------------------------------------------------------------------
  near(room = 0) { // the closest rival there is a point in swinging at
    const G = this.G, me = this.me(); let best = null, d0 = 9; for (const a of G.ais) { if (a.friend || !this.there(a) || Math.abs(a.s - G.player.info.s) > 9) continue; const g = this.gap(me, this.him(a)); if (g.up > 1.4) continue; const w = meets(this.b, g.across, g.along, this.stretch + room), d = Math.abs(g.across) + Math.abs(g.along) * 0.7; if ((w || (room && Math.abs(g.along) < 3 && meets(this.b, g.across, 0, this.stretch + room))) && d < d0) { d0 = d; best = { a, g, w }; } } return best;
  }
  press() {
    const G = this.G, P = G.player; if (this.off || G.paused || G.over || G.raceT < 0 || G.hud.finished || P.crashed || P.stunTimer > 0.25) return false;
    if (this.quiet) { G.haul.say('NO WEAPONS IN THIS RACE'); return false; }
    const t = this.near(0.9), steer = G.input.state.steer, side = t ? Math.sign(t.g.across) || -1 : Math.abs(steer) > 0.15 ? Math.sign(steer) : G.input.mouse.x < window.innerWidth / 2 ? 1 : -1;
    const ok = this.sw.press(this.b, side); if (ok) this.to = t?.a || null; return ok;
  }

  // ---- every step --------------------------------------------------------------------------------------
  update(dt, racing) {
    const G = this.G, P = G.player, H = G.hud; if (this.off) return; const was = this.sw.free;
    if (P.crashed || G.playerDowned) this.sw.stop(); else if (P.stunTimer > 0.3) this.sw.cut();
    const k = this.sw.step(dt), ride = G.playerRide; if (this.sw.blows) this.play(this.sw.b.air); for (let i = 0; i < k; i++) this.land();
    if (this.sw.on && !ride.arm) ride.arm = new SwingArm(G.playerPM); ride.sw = this.sw.on ? this.sw : null; ride.swAt = this.to && this.sw.on ? this.gap(this.me(), this.him(this.to)) : null; if (was && !this.sw.free && G.gunOut) G.drawT = 0.35; // the gun comes back up
    const t = racing && !G.over && !P.crashed && !this.quiet ? this.near() : null; if (t?.w === 'rider' && G.input.hitHeld && !G.gunOut) this.press();
    if (this.sw.on && !this.sw.n) this.sw.past = !!t && Math.sign(t.g.across) === this.sw.side && this.sw.luck * 100 >= this.odds(t.a); H.swings = !this.quiet; H.blow = t ? { name: t.a.name, arm: this.b.name, side: t.g.across > 0 ? 'l' : 'r', full: t.w === 'rider', chance: this.odds(t.a), missed: G.raceT - (this.missAt ?? -9) < 0.7, armor: clamp(t.a.armor / t.a.armorMax, 0, 1), hp: clamp(t.a.hp / t.a.hpMax, 0, 1), hit: G.raceT - (this.hitAt ?? -9) < 0.35 } : null;
    G.ais.forEach((a, i) => this.rival(a, i, dt, racing));
  }
  rival(a, i, dt, racing) {
    const G = this.G, T = this.them[i], ride = G.aiRides[i]; if (!T?.b) return; const sw = T.sw;
    if (!this.there(a) || a.remote) { if (sw.on) { sw.stop(); ride.sw = null; ride.arm?.hide(); } a.swinging = false; return; } if (a.stunTimer > 0.3) sw.cut();
    const k = sw.step(dt); if (sw.blows && this.far(a) < 11) this.play(sw.b.air); for (let n = 0; n < k; n++) this.struck(a, i, T);
    if (sw.on && !ride.arm) ride.arm = new SwingArm(G.aiMeshes[i]); ride.sw = sw.on ? sw : null; ride.swAt = sw.on && T.to ? this.gap(this.him(a), T.to === G.player ? this.me() : this.him(T.to)) : null; if (sw.on && !sw.n && T.to) sw.past = sw.luck * 100 >= this.theirs(a, sw.b, T.to); a.swinging = sw.free;
    if (sw.on || (T.rest -= dt * G.aggroMul) > 0 || !racing || G.over || G.aggroMul <= 0 || this.quiet || a.stunTimer > 0 || a.airborne || a.aiming || G.combat[i].target) return;
    const t = this.reach(a, T.b, lands(T.b)); if (!t) return; T.rest = 1 + Math.random(); // thinks about it again in a moment
    if (Math.random() > (a.friend ? 0.6 : willing(a.style.push))) return;
    sw.begin(T.b, Math.sign(t.g.across) || -1); T.to = t.to; T.rest = restFor(a.friend ? 0 : a.style.push); if (this.far(a) < 30 && Math.random() < 0.5) G.audio.say('shout', a.voice, 0.05);
  }
  far(a) { const p = a.pose(), P = this.G.player; return Math.hypot(p.x - P.x, p.z - P.z); }
  // who is going to be there when it lands. They see how fast you go, and you can still brake
  reach(a, b, t, side = 0) {
    const G = this.G, me = this.him(a), P = G.player; let best = null, d0 = 9;
    const look = (to, at) => { const g = this.gap(me, at), l = g.along + g.dv * t, w = g.up < 1.4 && (!side || Math.sign(g.across) === side) && meets(b, g.across, l), d = Math.abs(g.across) + Math.abs(l); if (w && (side || w === 'rider') && d < d0) { d0 = d; best = { to, g, w }; } };
    if (!a.friend && !(a.turnT > 0) && !G.isHome && !P.crashed && !G.playerDowned && (side || (G.playerImmunT <= 0 && P.stunTimer <= 0)) && Math.abs(P.info.s - a.s) < 9 && (!G.crew || G.crew.fair(a, { ref: P, isPlayer: true }))) look(P, this.me());
    for (const o of G.ais) if (o !== a && Math.abs(o.s - a.s) < 9 && this.there(o) && !o.spared && !(o.friend && a.friend) && (side || o.stunTimer <= 0) && (!G.crew || G.crew.fair(a, { ref: o, isPlayer: false }))) look(o, this.him(o));
    return best;
  }

  // ---- it lands ----------------------------------------------------------------------------------------
  spot(t, side, w) { const s = Math.sin(t.h), c = Math.cos(t.h), x = side * (w === 'rider' ? 0.2 : 0.3), y = w === 'rider' ? HAND + (Math.random() - 0.35) * 0.35 : 0.55; return { x: t.x - c * x, y: t.y + y, z: t.z + s * x }; } // on the side it comes from. side: + they are on our left
  from(f, side) { const s = Math.sin(f.h), c = Math.cos(f.h); return { x: f.x + c * side * 0.5, y: f.y + 1.45, z: f.z - s * side * 0.5 }; }
  land() { // yours
    const G = this.G, sw = this.sw, b = sw.b, me = this.me(), hit = [];
    for (const a of G.ais) { if (a.friend || !this.there(a) || Math.abs(a.s - G.player.info.s) > 9) continue; const t = this.him(a), g = this.gap(me, t), w = g.up < 1.4 && Math.sign(g.across) === sw.side && meets(b, g.across, g.along, this.stretch); if (w) hit.push({ a, t, w, d: Math.abs(g.across) + Math.abs(g.along) + (w === 'rider' ? 0 : 5) }); }
    hit.sort((p, q) => p.d - q.d); if (!hit.length) return; if (sw.luck * 100 >= this.odds(hit[0].a)) { if (sw.n < 2) { if (b.air !== 'swish') this.play('swish'); this.missAt = G.raceT; } sw.past = true; return; } sw.past = false; sw.met = 0.07; sw.touch = true; this.to = hit[0].a; this.hitAt = G.raceT;
    hit.slice(0, b.wide ? 3 : 1).forEach((h, n) => (!n || Math.random() * 100 < this.odds(h.a)) && this.on(h.a, h.t, h.w, b, sw.side, me, n ? b.wide : 1));
    const P = G.player, back = b.kick * 0.22; P.hitV = clamp(P.hitV - sw.side * back, -3.6, 3.6); G.playerRide.impact(-sw.side, 0.1 + 0.15 * b.heavy); G.shake = Math.max(G.shake, 0.12 + 0.18 * b.heavy + 0.05 * b.kick);
  }
  // a rival is hit. by: one of the others, or nobody for you
  on(a, t, w, b, side, from, part = 1, by = null) {
    const G = this.G, i = G.ais.indexOf(a), end = this.spot(t, side, w), near = !by || this.far(a) < 14;
    a.hitV = clamp(a.hitV + side * b.kick * (w === 'rider' ? 1 : 0.6) * part, -5.5, 5.5); G.aiRides[i].impact(side, clamp(b.kick / 4, 0.15, 0.9) * part); if (!by) { a.mineT = G.raceT; }
    if (w !== 'rider') { G.sparks.burst(end, 14, 6); G.audio.hitBike(end); if (!by) G.statBikeHits++; return; }
    const stun = stunThem(b) * part, all = harmOf(b) * part * (by ? a.tough * (G.crew?.punch(by, a) ?? 1) : this.more), hit = (d, s) => { G.harm.mark(this.from(from, side), end, b.type === 'kinetic' && !b.cuts ? 'scrape' : null); return by ? G.aiHit(a, d, s, b.type, by.turnT > 0, by) : G.aiHit(a, d, s, b.type); }; if (by) G.crew?.shotBy(by, a);
    let r = hit(all * (1 - b.bore), stun); if (b.bore && r === 'armor' && !a.eliminated) { const plate = a.armor; a.armor = 0; const q = hit(all * b.bore, stun * 0.4); if (q !== 'dead') a.armor = plate; r = q === 'dead' ? q : 'hit'; } // some of it finds the gap between two plates
    if (b.jolt && !a.eliminated && a.stunTimer < b.jolt) a.stun(b.jolt * part);
    a.speed *= r === 'armor' ? 0.97 : 0.88; a.hitReactT = Math.max(a.hitReactT || 0, r === 'armor' ? 0.45 : 0.9); G.sparks.burst(end, r === 'armor' ? 12 : 6, 5);
    if (near) this.play(b.snd); if (r === 'armor' || a.cast?.robot) G.audio.hitBike(end); else G.audio.hitRider(end, true); if (!by) { G.hud.hitT = r === 'armor' ? 0.25 : 0.4; if (r === 'armor') G.statBikeHits++; else G.statHits++; }
  }
  struck(a, i, T) { // one of theirs
    const G = this.G, sw = T.sw, b = sw.b, t = this.reach(a, b, 0, sw.side); if (!t) return; if (sw.luck * 100 >= this.theirs(a, b, t.to)) { if (sw.n < 2 && b.air !== 'swish' && this.far(a) < 11) this.play('swish'); sw.past = true; return; } sw.past = false; sw.met = 0.07; sw.touch = true; G.aiRides[i].impact(-sw.side, 0.1 + 0.15 * b.heavy); a.hitV = clamp(a.hitV - sw.side * b.kick * 0.22, -5.5, 5.5); T.to = t.to;
    if (t.to !== G.player) return this.on(t.to, this.him(t.to), t.w, b, sw.side, this.him(a), 1, a); this.you(a, b, t.w, sw.side);
  }
  // and this time it is you
  you(a, b, w, side) {
    const G = this.G, P = G.player, me = this.me(), end = this.spot(me, side, w), again = G.playerImmunT > 0; P.hitV = clamp(P.hitV + side * b.kick * (w === 'rider' ? 1 : 0.6), -3.6, 3.6); G.playerRide.impact(side, clamp(b.kick / 4, 0.15, 0.9)); G.shake = Math.max(G.shake, 0.25 + 0.08 * b.kick); G.camRoll = (G.camRoll || 0) + side * 0.015 * b.kick;
    if (w !== 'rider') { G.sparks.burst(end, 14, 6); G.audio.hitBike(end); return; }
    const shock = b.type === 'shock', guard = G.armourScale * G.selfStunMul, stun = again ? 0 : stunYou(b) * guard * (shock ? 1.5 : 1), raw = harmOf(b) * this.hurts * (shock ? 0.7 : 1) * (G.local ? 1 : G.field?.punch ?? 1), take = (d, s) => { G.harm.mark(this.from(this.him(a), side), end, !shock && !b.cuts ? 'scrape' : null); return G.local ? G.local.take(d, s) : G.damagePlayer(d, s); };
    let held = take(raw * (1 - b.bore), stun); if (b.bore && held && !G.playerDowned) { const plate = G.armor, wait = G.armorRegenDelay; G.armor = 0; take(raw * b.bore, 0); G.armor = plate; G.armorRegenDelay = wait; held = false; }
    if (!again && !G.playerDowned) { if (b.jolt) P.stun(b.jolt * guard); if (shock && held) P.stun(stun * 0.5); } this.cost = (this.cost || 0) + raw; this.got = (this.got || 0) + 1;
    if (b.shots < 2 || this.them[G.ais.indexOf(a)].sw.n >= b.shots) G.playerImmunT = Math.max(G.playerImmunT, G.immunTime); // as after a shot: no second one while you still reel
    G.sparks.burst(end, held ? 14 : 6, 5); this.play(b.snd); if (held) G.audio.hitBike(end); else G.audio.hitRider(end, true); G.flash(`${a.name} HIT YOU!`); if (Math.random() < 0.5) G.audio.say('laugh', a.voice, 0.35);
  }
}
