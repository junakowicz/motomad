import * as THREE from 'three';
import { RemoteRider, F } from './remote.js';
import { armsOf, gunOfCard, machineOfCard, readCard } from './card.js';
import { Field, yours } from '../keepup.js';
import { noBetter, packSpec, dial, sharpen } from '../bikes.js';
import { AIRider } from '../ai.js';
import { Ragdoll } from '../rider.js';
import { crown, restOn } from '../contact.js';
import { RIVALS } from '../rivals.js';
import { applyGearVisuals } from '../bikeMesh.js';
import { formatTime } from '../Game.js';

// ---------------------------------------------------------------------------
// One race on several computers. Everybody runs the whole of it, and for every
// thing in it there is one computer whose word counts:
//
//   - you, your bike and whatever happens to you: your own. Nobody else can
//     knock you off your line because of a slow network;
//   - the rivals, the trucks sent out, the aircraft, the towers' rockets, which
//     disasters there are, and the result: the host ("boss");
//   - what your gun hits: you. It goes to whoever looks after the target, who
//     takes the damage off and says what came of it.
//
// A blast goes off on every computer, and each takes the damage off those it
// looks after. All of it hangs on one clock (link.now()), so a truck is in the
// same place everywhere without a word being said about it.
//
// A rider's place in setup.grid is their number (nid) in every message.
// ---------------------------------------------------------------------------
const HZ = 20, AIR = 10;    // times a second: riders, aircraft
const WAIT = 120;           // s the host waits for the slowest computer, as long as it is on the line. The boss may stop waiting sooner
const AWAY = 8;             // s it waits for somebody whose line is gone: they may be back
const LEAD = 3.6;           // s from the last one being there to the green light: 3, 2, 1, and a moment for the word to get round
const LATE = 120;           // s everybody else has once the first person is home
const LOST = 10; // s without a word before somebody counts as gone. Who is still loading gets as long as the host would wait
const PVP = 0.6;            // of a gun's bite, when one person shoots another: it is a race
const CATCH = 3;            // s of race that are made up for after a pause; more than that is let go
const DOTS = ['#e6b450', '#4fa3cc', '#d0673f', '#93b85a'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
const num = (v, a, b) => clamp(Number.isFinite(+v) ? +v : 0, a, b), vec = (a) => new THREE.Vector3(+a[0] || 0, +a[1] || 0, +a[2] || 0), arr = (v) => [r2(v.x), r2(v.y), r2(v.z)];
const ACTS = ['idle', 'paint', 'lock', 'fire'];

export class NetRace {
  constructor(G, link, setup) {
    this.G = G; this.link = link; this.setup = setup; this.n = setup.n;
    this.own = false; // true while our own gun or our own bike is at work
    this.blame = null; // whose doing it is, while something another person did is carried out here
    this.go = null; this.over = false; this.final = false; this.owed = 0; this.ids = 0; this.offs = [];
    this.people = setup.grid.map((e, nid) => (e.human ? { nid, seat: e.human, name: e.name, card: readCard(e.card), here: false, seen: null, done: null } : null)).filter(Boolean);
    this.me = setup.grid.findIndex((e) => e.human === link.id); if (this.me < 0) throw new Error('not on this grid');
    this.order = setup.grid.map((_, k) => k).filter((k) => k !== this.me); this.slot = {}; this.order.forEach((k, i) => { this.slot[k] = i; });
    this.grid = this.order.map((k) => setup.grid[k]);
    // two by two, the front of the list first; whoever is left over stands in the middle at the back
    const n = setup.grid.length, gap = n > 13 ? 6 : 8, at = (k) => ({ s: 72 - Math.floor(k / 2) * gap, lat: k === n - 1 && k % 2 === 0 ? 0 : k % 2 ? 2.8 : -2.8 });
    this.starts = [...this.order, this.me].map(at);
    this.sky = {}; this.spills = {}; this.tags = []; this.hud = { loading: this.missing(), home: false, place: null, waiting: [], watch: null, lost: false, limit: null };
  }
  get boss() { return this.link.isBoss; }
  who(nid) { return this.people.find((p) => p.nid === nid) || null; }
  missing() { return this.who(this.me).here ? this.people.filter((p) => !p.here && !p.done).map((p) => p.name) : []; } // while we are loading ourselves nobody else is to blame
  // the same, without those who have not been on the line for a while
  awaited() { const t = this.link.now(); return this.people.filter((p) => { if (p.here || p.done) return false; if (this.link.rider(p.seat)) p.off = null; else p.off ??= t; return p.off === null || t - p.off < AWAY; }); }
  ai(nid) { return this.G.ais[this.slot[nid]]; }

  // ---- before the start: who is on the grid ------------------------------------
  castOf(e) {
    const p = this.people.find((q) => q.name === e.name && q.seat === e.human), c = p.card;
    return { side: 'foe', human: e.human, id: `human${e.human}`, i: null, friend: false, name: e.name, tag: null, stars: null, style: RIVALS[0].style, look: c.look, colors: c.colors, bike: { ...c.bike }, number: 5, dot: DOTS[(e.human - 1) % 4],
      tier: c.up.armour, rank: 0, engine: c.up.engine, armorMax: c.plate, hpMax: c.life, gun: c.gun.weaponId, gunLvl: c.gun.weaponLvl, power: 1, mount: c.auto, robot: false, card: c };
  }
  // what the rivals have bought by now: the middle of what the people here have
  field() {
    const all = this.people.map(({ card: c }) => yours(c.up, c.mods, armsOf(c))), mid = {}; for (const k in all[0]) mid[k] = all.reduce((a, y) => a + y[k], 0) / all.length;
    return (this._field = new Field(null, null, null, mid, null, dial(this.setup.riding).even));
  }
  // and their machine: measured against each person's own as it always is, and then the middle of that
  pack(def, wet) {
    const dirt = def.surface === 'dirt', { even, edge } = dial(this.setup.riding), all = this.people.map(({ card: c }) => { let b = sharpen(this._field.bike(packSpec(c.bike, def, even), dirt), edge); if (wet) b = { ...b, grip: b.grip * 0.84 * this._field.drive.wet }; const m = machineOfCard(c, { rain: wet, dirt }); return noBetter(b, { ...m, accel: m.accel / Math.min(1, c.mods.accel ?? 1) }, def, edge); });
    const o = { ...all[0] }; for (const k in o) if (typeof o[k] === 'number') o[k] = all.reduce((a, b) => a + b[k], 0) / all.length; return o;
  }
  rider(i, who, bike, at, style) {
    const G = this.G, dirt = G.trackDef.surface === 'dirt', probe = new AIRider(G.track, who.human ? machineOfCard(who.card, { rain: G.rain, dirt }) : bike, {});
    return new RemoteRider(G.track, this, { human: who.human || 0, startS: at.s, startLat: at.lat, vmax: probe.vmax, decel: probe.decel, armorMax: who.armorMax, hpMax: who.hpMax || 100, style });
  }

  // The world is built. That is not yet being there: the graphics card has not
  // seen any of it, and its first look can take longer than the countdown.
  // From here on we listen; ready() is what says "here".
  begin() {
    const G = this.G, L = this.link, on = (t, fn) => this.offs.push(L.on(t, (m) => { if (m.n === undefined || m.n === this.n) fn(m); }));
    this.t0 = L.now(); G.hud.net = this.hud;
    on('here', (m) => { const p = this.who(m.k); if (!p) return; p.here = true; p.seat = m.from; const a = this.ai(m.k); if (a) a.human = m.from; if (this.boss && this.goMsg) this.say('go', this.goMsg, m.from); else this.count(); });
    on('go', (m) => this.start(m)); on('st', (m) => this.hear(m)); on('do', (m) => this.done(m)); on('fire', (m) => this.fire(m)); on('gun', (m) => this.gun(m));
    on('down', (m) => this.down(m)); on('home', (m) => this.homeOf(m)); on('bye', (m) => this.left(m.k)); on('res', (m) => this.result(m.rows));
    on('mh', (m) => this.chip(m)); on('mk', (m) => this.wreck(m)); on('gn', (m) => { const v = G.birds.list[0]; if (v.mode !== 'wait' && !v.dead) G.birds.hitGunner(v, num(m.d, 0, 50), vec(m.v)); });
    on('rk', (m) => { G.launchers.fly(this.since(m), vec(m.v), m.to === this.me).id = m.id; }); on('mn', (m) => { const s = G.birds.fly(G, this.since(m), vec(m.v)); if (s) s.id = m.id; G.birds.list[0].kick = 1; });
    on('ic', (m) => { const r = G.launchers.rockets.find((q) => q.id === m.id); if (r) { G.interceptRocket(r, false); return; } const s = G.birds.shots.find((q) => q.id === m.id); if (s) { G.birds.kill(s); G.boomFx.spawn(s.pos, 0.25, true); } });
    on('nd', (m) => G.drones.drop(this.since(m), vec(m.v))); on('bb', (m) => { const b = G.barrels[m.i]; if (b) G.explodeBarrel(b, false, m.k); }); on('tk', (m) => this.truck(m));
    on('sp', (m) => this.piece(m)); on('air', (m) => this.air(m));
    this.offs.push(L.on('race', (m) => { if (!m.setup && m.lost) this.gone(); }), L.on('state', (s) => { if (s === 'lost') this.gone(); }), L.on('you', () => { if (!this.boss) this.hello(); }));
    this.beat = setInterval(() => this.hello(), 1000); this.hud.loading = this.missing();
    // a tab nobody is looking at gets no frames, but the others are still racing it
    this.pulse = setInterval(() => { if (document.hidden) G.frame(); }, 200);
    const T = G.tankers; T.onSend = (v) => { if (this.go !== null) this.say('tk', { i: T.list.indexOf(v), v: this.crate(v) }); };
    G.launchers.onFire = (r, t) => { r.id = ++this.ids; if (this.boss) this.say('rk', { at: r3(G.raceT), id: r.id, p: arr(r.pos), v: arr(r.vel), to: t.nid ?? -1 }); };
    G.birds.onFire = (s) => { if (s) { s.id = ++this.ids; if (this.boss) this.say('mn', { at: r3(G.raceT), id: s.id, p: arr(s.pos), v: arr(s.vel) }); } };
    G.drones.onDrop = (p, v) => { if (this.boss) this.say('nd', { at: r3(G.raceT), p: arr(p), v: arr(v) }); };
    if (!this.boss) { T.puppet = true; this.take(); }
    for (let i = 0; i < G.ais.length; i++) if (G.ais[i].human) this.tag(i);
  }
  say(t, m = {}, to) { this.link.send(t, { n: this.n, ...m }, to); }
  // something that flies was let go a moment ago, far away: this is where it is by now
  since(m) { return vec(m.p).addScaledVector(vec(m.v), num(this.G.raceT - m.at, 0, 0.4)); }
  hello() {
    this.hud.loading = this.go === null ? this.missing() : []; if (this.go !== null) { clearInterval(this.beat); return; }
    if (this.who(this.me).here) this.say('here', { k: this.me }); this.count();
  }
  // everything has been drawn once: from now on this computer keeps up. Say so, and keep saying it until the race starts
  ready() { const p = this.who(this.me); if (p.here || this.dead) return; p.here = true; this.hello(); }
  // the host: is that everybody? Or, now: whoever is not here yet comes in while the race is on
  count(now = false) {
    this.hud.loading = this.go === null ? this.missing() : [];
    if (this.boss && this.go === null && this.who(this.me).here && (now || !this.awaited().length || this.link.now() - this.t0 > WAIT)) {
      const G = this.G; this.goMsg = { at: this.link.now() + LEAD, pieces: G.pieces.list.map((p) => [p.kind, r2(p.s), p.side]), trucks: G.tankers.list.map((v) => this.crate(v)) }; this.say('go', this.goMsg); this.start(this.goMsg);
    }
  }
  start(m) {
    if (this.go !== null) return; const G = this.G; this.go = m.at; this.hud.loading = [];
    if (!this.boss) { G.pieces.lay(m.pieces); G.tankers.list.forEach((v, i) => { if (v.unit) { v.unit.mesh.visible = false; G.tankers.garage.push(v.unit); v.unit = null; } }); m.trucks.forEach((q, i) => G.tankers.lay(G.tankers.list[i], q)); }
  }
  crate(v) { return { n: v.unit.n, s: r2(v.s0), t: r3(v.t0), gen: v.gen || 0 }; }

  // ---- the clock --------------------------------------------------------------
  // How much of the race there is to run in this frame. The riders get all of it,
  // everything else a step it can digest.
  pace(dt) {
    if (this.go === null) { this.owed = 0; return dt; } const G = this.G; let want = Math.max(0, this.link.now() - this.go - G.raceT);
    if (want > CATCH) { G.raceT += want - CATCH; want = CATCH; } this.owed = want; return clamp(want, 0.001, 0.1);
  }
  move() { const G = this.G; if (this.owed > 0) for (const a of G.ais) if (a.remote && !a.fall && !a.gone) a.step(Math.min(this.owed, 0.5), G.raceT); }

  // ---- own and foreign doing ------------------------------------------------------
  // everything in fn is our gun, our bike: it may touch riders who live elsewhere
  mine(fn) { const was = this.own; this.own = true; try { return fn(); } finally { this.own = was; } }
  // and this is the blast that comes of it, which every computer sees to by itself
  quiet(fn) { const was = this.own; this.own = false; try { return fn(); } finally { this.own = was; } }
  // a hit on somebody who lives elsewhere: written down, and answered as far as we know
  hit(a, dmg, stun, type) {
    if (!this.own || a.eliminated || a.finishTime !== null && a.human) return 'armor';
    a.owe().hits.push([r2(dmg), r2(stun), type]); const k = (a.human ? PVP : 1) * (type === 'shock' ? 0.7 : type === 'cryo' ? 0.85 : 1); this.G.audio.say('hurt', a.voice); return a.takeHit(dmg * k, stun, type);
  }
  // somebody else's gun, on a rider we look after
  done(m) {
    if (m.k === this.me) { this.struck(m); return; } const G = this.G, a = this.ai(m.k); if (!a || a.remote || a.eliminated) return; const by = this.nidOf(m.from);
    this.blame = by; for (const [d, st, type] of (m.h || []).slice(0, 40)) if (!a.eliminated && G.aiHit(a, num(d, 0, 400), num(st, 0, 6), String(type)) !== 'armor') a.hitReactT = 0.9; this.blame = null; if (a.eliminated) return;
    a.by = by; a.mineT = G.raceT; if (m.v) a.speed = clamp(a.speed + num(m.v, -80, 30), 0, a.vmax * 1.1); if (m.hv) a.hitV = clamp(a.hitV + num(m.hv, -9, 9), -5.5, 5.5); if (m.r !== undefined) a.throttleRamp = Math.min(a.throttleRamp, num(m.r, 0, 1));
    if (m.sl) { a.slipT = Math.max(a.slipT || 0, num(m.sl, 0, 3)); a.slipSide = Math.sign(m.sd) || 1; } if (m.tu) a.turnT = num(m.tu, 0, 12); if (m.sw) a.slowT = Math.max(a.slowT || 0, num(m.sw, 0, 5)); if (m.bu) { a.burnT = Math.max(a.burnT || 0, num(m.bu, 0, 5)); a.burnDps = 8; } if (m.st) { a.stun(num(m.st, 0, 4)); a.struckT = G.raceT; }
  }
  // somebody else's gun, on you. All of the damage counts, but nobody is shaken
  // twice in a row, and a race is not lost to being held at walking pace
  struck(m) {
    const G = this.G, P = G.player; if (this.over || G.playerDowned || P.crashed || this.go === null) return; let dmg = 0, st = num(m.st, 0, 4); for (const [d, s, type] of (m.h || []).slice(0, 40)) { dmg += num(d, 0, 400) * (type === 'shock' ? 0.7 : type === 'cryo' ? 0.85 : type === 'corrosive' && G.armor >= 1 ? 1.4 : 1); st = Math.max(st, num(s, 0, 6) * (type === 'shock' ? 1.5 : 1)); }
    this.hurtBy = this.nidOf(m.from); this.hurtT = G.raceT; const fresh = G.playerImmunT <= 0, k = fresh && st > 0 ? Math.min(1.15, 0.6 * st) * G.armourScale * G.selfStunMul : 0;
    if (dmg > 0 || k > 0) { if (dmg > 0) { const w = this.ai(this.hurtBy); G.harm.mark(w ? { ...G.aiMeshes[w.slot].group.position, y: G.aiMeshes[w.slot].group.position.y + 1.2 } : null, null, m.h?.[0]?.[2]); G.damagePlayer(dmg * PVP, k); } else P.stun(k * 0.5); if (fresh && k > 0) G.playerImmunT = G.immunTime * 0.5; }
    if (dmg > 8) { G.shake = Math.max(G.shake, fresh ? 0.5 : 0.25); G.sparks.burst({ x: P.x, y: P.y + 0.9, z: P.z }, 14, 6); G.audio.thud(0.6); if (fresh && !G.playerDowned) G.flash(`${this.who(this.hurtBy)?.name || 'SOMEBODY'} SHOT YOU!`); }
    if (fresh && m.v < 0) P.speed = Math.max(P.speed * 0.85, P.speed + num(m.v, -80, 0)); if (m.hv) P.hitV = clamp(P.hitV + num(m.hv, -3, 3), -3, 3);
  }
  nidOf(seat) { return this.people.find((p) => p.seat === seat)?.nid ?? -1; }

  // ---- twenty times a second ----------------------------------------------------------
  speak() {
    const G = this.G, now = this.link.now(); if (this.go === null || this.dead) return;
    if (G.playerDowned && !this.told) { this.told = true; this.say('down', { k: this.me, by: G.raceT - (this.hurtT ?? -99) < 4 ? this.hurtBy : -1, fell: !!G.fall }); }
    if (now - (this.t1 || 0) >= 1 / HZ - 0.004) {
      this.t1 = now; const rows = [this.myRow()]; if (this.boss) for (const a of G.ais) if (!a.remote && !a.fall) rows.push(this.row(a)); this.say('st', { at: r3(G.raceT), r: rows });
      for (const a of G.ais) if (a.remote && a.due) { const d = a.due, o = { k: a.nid }; a.due = null; if (a.eliminated) continue; if (d.hits.length) o.h = d.hits; if (Math.abs(d.v) > 0.02) o.v = r2(d.v); if (Math.abs(d.h) > 0.02) o.hv = r2(d.h); for (const [k, v] of [['r', d.r], ['sl', d.sl], ['sd', d.sd], ['tu', d.tu], ['sw', d.sw], ['bu', d.bu], ['st', d.st]]) if (v !== undefined) o[k] = r2(v); this.say('do', o, a.human || this.link.boss); }
    }
    if (this.boss && now - (this.t2 || 0) >= 1 / AIR - 0.004) { this.t2 = now; this.watchSky(); }
    if (this.boss && !this.final && now - (this.t3 || 0) >= 1) { this.t3 = now; this.judge(); this.say('live', { order: this.rows().map((r) => ({ name: r.name, human: !!r.human, out: r.out })), left: r2(Math.max(0, G.track.finishS - Math.max(G.playerProgress, ...G.ais.map((a) => a.progress))) / 1000) }); } else if (this.boss) this.judge();
    this.tell();
  }
  myRow() {
    const G = this.G, P = G.player, a = G.track.interpAt(P.info.s).angle, go = wrap(P.heading - P.slip - a), v = P.crashed ? 0 : P.speed, f = (P.crashed ? F.crashed : 0) | (P.airborne ? F.air : 0) | (G.gunOut && !this.over ? F.aim : 0) | (P.stunTimer > 0 ? F.stun : 0) | (this.over && !G.playerDowned ? F.home : 0) | (G.playerImmunT > 0 ? F.immune : 0) | (G.input.state.brake > 0.3 ? F.brake : 0) | (G.playerDowned ? F.out : 0);
    let ax = 0, ay = 0; if (G.gunOut) { const { dir } = G.aimRay(); ax = Math.atan2(dir.x, dir.z); ay = Math.asin(clamp(dir.y, -1, 1)); }
    return [this.me, r2(P.info.s), r2(P.info.lateral), r2(v * Math.cos(go)), r2(v * Math.sin(go) + (P.crashed ? 0 : P.shove || 0)), r3(P.visLean), f, Math.ceil(G.hp), r2(G.armor), -1, r2(P.y), r2(P.vy), r3(wrap(G.playerMesh.rotation.y - a)), r3(P.wheelie), r3(ax), r3(ay)];
  }
  row(a) {
    const G = this.G, c = G.combat[a.slot]?.target, f = (a.airborne ? F.air : 0) | (a.aiming ? F.aim : 0) | (a.stunTimer > 0 ? F.stun : 0) | (a.finishTime !== null ? F.home : 0) | (a.burnT > 0 ? F.burn : 0) | (a.slowT > 0 ? F.slow : 0) | (a.onBrakes ? F.brake : 0) | (a.eliminated ? F.out : 0);
    const o = [a.nid, r2(a.s), r2(a.lateral), r2(a.speed), r2(a.latVel || 0), r3(a.lean), f, Math.ceil(a.hp), r2(a.armor), c ? (c.isPlayer ? this.me : c.ref.nid) : -1]; if (a.airborne) o.push(r2(a.y), r2(a.vy)); return o;
  }
  hear(m) {
    const p = this.people.find((q) => q.seat === m.from); if (p) p.seen = this.G.raceT;
    for (const r of m.r) { const a = this.ai(r[0]); if (!a?.remote || a.gone) continue; if (a.human) { const q = this.who(r[0]); q.seen = this.G.raceT; if (q.seat !== m.from) q.seat = a.human = m.from; } a.hear(r, m.at); if (a.outT !== undefined && !a.eliminated && this.G.raceT - a.outT > 1) { a.eliminated = true; a.outAt = a.outT; } }
  }

  // ---- the end of somebody -----------------------------------------------------------------
  // one of ours is out: called where it is decided
  out(a, fell = false) { if (!a.remote) this.say('down', { k: a.nid, by: this.G.raceT - (a.mineT ?? -99) < 4 ? a.by ?? this.me : -1, fell }); }
  credit(a) { return this.G.raceT - (a.mineT ?? -99) < 4 ? a.by ?? this.me : -1; }
  down(m) {
    const G = this.G, a = this.ai(m.k); if (!a?.remote || a.eliminated) return; a.by = m.by; a.mineT = m.by >= 0 ? G.raceT : -99; if (m.fell) G.rivalFell(a); else G.riderDown(a);
    if (m.by === this.me && G.weapon.special === 'killRefund') G.ammo = Math.min(G.ammoMax, G.ammo + G.weapon.refund);
  }
  // they closed the page, or the line to them has been dead for too long
  left(nid) {
    const G = this.G, p = this.who(nid), a = this.ai(nid); if (!p || !a || a.gone) return; a.gone = true; if (this.final) return; if (nid === this.nidOf(this.link.boss) && !this.boss) { this.gone(); return; }
    this.spills[a.slot]?.end(); delete this.spills[a.slot]; const riding = !p.done && !a.eliminated; if (!p.done) p.done = { time: null, at: G.raceT, s: a.progress, out: true };
    a.eliminated = true; a.outAt ??= G.raceT; G.aiMeshes[a.slot].group.visible = false; if (riding) G.flash(`${a.name} LEFT THE RACE`); if (this.boss) this.say('bye', { k: nid });
  }
  gone() { if (this.final || this.hud.lost) return; this.hud.lost = true; this.G.flash('THE HOST IS GONE'); }

  // ---- home --------------------------------------------------------------------------------------
  // over the line or out for good. The others are still riding, so the world goes on
  home() {
    if (this.over || this.go === null) return; const G = this.G, out = G.playerDowned; this.over = true; this.doneT = G.raceT; this.time = out ? null : G.raceT; G.gunOut = false;
    this.homeOf({ k: this.me, time: this.time, at: out ? G.outAt ?? G.raceT : null, s: r2(G.playerProgress) }); this.say('home', { k: this.me, ...this.who(this.me).done });
    if (!out) G.audio.beep(880, 0.4); this.judge(); this.tell();
  }
  homeOf(m) {
    const p = this.who(m.k); if (!p || p.done) return; p.done = { time: m.time ?? null, at: m.at ?? null, s: m.s, out: m.time == null }; const a = this.ai(m.k); if (!a) return;
    if (m.time != null) { a.finishTime = m.time; this.G.flash(`${a.name} HAS FINISHED`); }
  }
  first() { let t = null; for (const p of this.people) if (p.done?.time != null && (t === null || p.done.time < t)) t = p.done.time; return t; }
  // the host: is that everybody?
  judge() {
    const G = this.G; if (!this.boss || this.final || this.go === null) return;
    for (const p of this.people) if (p.nid !== this.me && !p.gone && (p.seen === null ? G.raceT > (this.link.rider(p.seat) ? WAIT : LOST) : G.raceT - p.seen > LOST)) { p.gone = true; this.left(p.nid); }
    const t = this.first(); if (!this.people.every((p) => p.done) && !(t !== null && G.raceT > t + LATE)) return;
    const rows = this.rows().map((r, i) => ({ pos: i + 1, name: r.name, side: 'foe', id: r.id, i: r.i, human: r.human, nid: r.nid, out: r.out, at: r.out ? r.at : null, time: r.out ? 'OUT' : r.time !== null ? formatTime(r.time) : '—' })); this.say('res', { rows }); this.result(rows);
  }
  // everybody, best first: the same rules as in a race alone (finishRace)
  rows() {
    const G = this.G, all = this.setup.grid.map((e, nid) => {
      const p = this.who(nid), a = this.ai(nid); if (p) { const d = p.done; return { nid, name: p.name, human: p.seat, i: null, id: `human${p.seat}`, progress: d?.s ?? (a ? a.progress : G.playerProgress), time: d?.time ?? null, out: !!d?.out || (a ? !!a.eliminated : G.playerDowned), at: d?.at ?? (a ? a.outAt : G.outAt) ?? null }; }
      return { nid, name: a.name, human: null, i: a.i, id: a.id, progress: a.progress, time: a.eliminated ? null : a.finishTime, out: a.eliminated, at: a.outAt ?? null };
    });
    return all.sort((a, b) => (a.time !== null && b.time !== null ? a.time - b.time : a.time !== null ? -1 : b.time !== null ? 1 : !!a.out - !!b.out || b.progress - a.progress));
  }
  result(rows) {
    if (this.final) return; const G = this.G, h = G.hud; this.final = this.over = true; this.hud.waiting = []; h.finished = true; h.mode = 'finished'; h.results = rows.map((r) => ({ ...r, isPlayer: r.nid === this.me }));
    G.gunOut = false; G.awardEarnings(rows.find((r) => r.nid === this.me).pos); G.audio.beep(880, 0.4);
  }
  // the little that is always worth knowing
  tell() {
    const G = this.G, h = this.hud, t = this.first(); h.home = this.over; h.waiting = this.over && !this.final ? this.people.filter((p) => !p.done).map((p) => p.name) : [];
    h.out = this.over && this.time == null; // and the place only once word of whoever was a wheel ahead has had time to come
    h.place = this.over && this.time != null && (this.final || G.raceT - this.time > 0.5) ? 1 + G.ais.filter((a) => a.finishTime !== null && a.finishTime < this.time && !(a.eliminated && !a.human)).length : null; h.limit = t !== null && !this.final ? Math.max(0, Math.ceil(t + LATE - G.raceT)) : null;
    if (!this.over && h.limit !== null) for (const q of [60, 30, 10]) if (h.limit === q && this.warned !== q) { this.warned = q; G.flash(`${q} SECONDS LEFT`); G.audio.beep(420, 0.15); }
  }

  // ---- guns ------------------------------------------------------------------------------------------
  // a rival has fired. h: 0 past them, 1 the bike, 2 the rider
  fired(a, target, end, h) { this.say('fire', { k: a.nid, to: target.isPlayer ? this.me : target.ref.nid, e: [arr(end)], h }); }
  // we have. boom: the slug goes off where it lands
  shot(w, ends) { this.say('fire', { k: this.me, e: ends.slice(0, 8).map(arr), w: w.base || w.id, b: w.boom || 0 }); }
  fire(m) {
    const G = this.G, i = this.slot[m.k], a = G.ais[i]; if (!a?.remote || a.eliminated || a.down) return; const pm = G.aiMeshes[i], you = m.to === this.me && m.h === 2, muzzle = new THREE.Vector3(); pm.group.updateWorldMatrix(true, true); pm.rider.muzzle.getWorldPosition(muzzle);
    const ends = (m.e || []).slice(0, 8).map(vec), dir = ends[0] ? ends[0].clone().sub(muzzle).normalize() : new THREE.Vector3(Math.sin(a.ax || 0), 0, Math.cos(a.ax || 0)); G.gunBlast(G.aiRides[i], muzzle, dir, a.speed); G.audio.gunshot(a.human ? (m.w === 'smg' ? 0.55 : 1) : 0.9, muzzle, m.w || a.cast?.gun || 'pistol', a.cast?.gunLvl || 1);
    for (const e of ends) { G.spawnTracer(muzzle, e); G.sparks.burst(e, m.h ? 14 : 5, m.h ? 6 : 4); }
    if (m.b && ends[0]) { G.boom(ends[0], num(m.b, 0, 1.5)); G.audio.explosion(ends[0], G.boomScale); }
    if (!a.human && m.h && ends[0]) { if (you) { if (Math.random() < 0.6) G.audio.say('laugh', a.voice, 0.35); G.harm.mark(muzzle); G.shotAt(ends[0]); } else if (m.to === this.me) G.audio.hitBike(ends[0]); }
  }
  // the gun in somebody's hand has changed
  gun(m) { const i = this.slot[m.k], a = this.G.ais[i]; if (!a?.human) return; const c = a.cast.card, pm = this.G.aiMeshes[i]; applyGearVisuals(pm, { ...gunOfCard(m.g), armourLvl: c.up.armour, engineLvl: c.up.engine, upgrades: c.up }); pm.double.follow(); }

  // ---- trucks, towers, aircraft --------------------------------------------------------------------------
  list(z) { const G = this.G; return { tanker: G.tankers, launcher: G.launchers, drone: G.drones, gunship: G.gunships, bird: G.birds, hunter: G.hunters }[z]?.list || []; }
  zone(zone, v) { return zone === 'gunship' ? (v.bird ? 'bird' : v.hunter ? 'hunter' : 'gunship') : zone; }
  // we have hit one: they all wear down together, and whoever lands the last one has done it
  chipped(zone, v, d, dead) { const z = this.zone(zone, v), i = this.list(z).indexOf(v); if (i >= 0) this.say(dead ? 'mk' : 'mh', { z, i, d: r2(d), g: v.gen || 0 }); }
  chip(m) { const v = this.list(m.z)[m.i]; if (!v || v.dead || v.falling || v.mode === 'wait' || (v.gen || 0) !== m.g) return; v.hp = Math.max(0.01, v.hp - num(m.d, 0, 99)); if (v.bird) this.G.birds.jolt(v); else if (v.hunter) this.G.hunters.jolt(v); }
  wreck(m) {
    const G = this.G, v = this.list(m.z)[m.i]; if (!v || v.dead || v.falling || v.mode === 'wait' || (v.gen || 0) !== m.g) return;
    if (m.z === 'tanker') G.explodeTanker(v, false); else if (m.z === 'launcher') G.destroyLauncher(v, false); else if (m.z === 'drone') G.downDrone(v, false); else G.downGunship(v, false);
  }
  truck(m) { const T = this.G.tankers, v = T.list[m.i]; if (v && m.v) T.lay(v, m.v); }

  // the host tells where the aircraft are; the rest see them fly there
  watchSky() {
    const G = this.G, o = []; for (const [k, Q] of [['g', G.gunships], ['b', G.birds], ['h', G.hunters]]) {
      const v = Q.list[0], on = v.mode !== 'wait' && !v.dead && !v.falling, p = v.mesh.position; if (!on) { if (v._told) { o.push([k, 'wait']); v._told--; } v._at = null; continue; } // said a few times: one of them may get lost
      const t = G.raceT, w = v._at, dt = w ? t - w.t : 0, vel = w && dt > 0.02 ? [(p.x - w.x) / dt, (p.y - w.y) / dt, (p.z - w.z) / dt] : [0, 0, 0]; v._told = 6; v._at = { t, x: p.x, y: p.y, z: p.z }; const r = v.mesh.rotation;
      o.push([k, v.mode, arr(p), vel.map(r2), [r3(r.x), r3(r.y), r3(r.z)], r2(v.hp), r2(v.s), r2(v.lateral), r2(v.speed), k === 'b' ? [v.door, r3(v.tilt), r3(v.mount.rotation.y), r3(v.gun.rotation.x)] : k === 'h' ? [ACTS.indexOf(v.act), v.foe === 'player' ? this.me : v.foe ? v.foe.nid : -1, r2(v.aim || 0)] : null]);
    }
    const d = G.drones.list.map((q) => r2(q.s)); if (o.length || d.length) this.say('air', { at: r3(G.raceT), o, d });
  }
  air(m) { if (m.at <= (this.airAt ?? -1)) return; this.airAt = m.at; for (const q of m.o || []) this.sky[q[0]] = { at: m.at, mode: q[1], p: q[2], v: q[3], r: q[4], hp: q[5], s: q[6], lat: q[7], speed: q[8], x: q[9] }; const D = this.G.drones; m.d?.forEach((s, i) => { const d = D.list[i]; if (d) { d.dv = d.qs === undefined ? 0 : (s - d.qs) / Math.max(0.05, m.at - d.qt); d.qs = s; d.qt = m.at; } }); }
  take() {
    const G = this.G; G.drones.follow = (d, dt) => { if (d.qs === undefined) return; const to = d.qs + (d.dv || 0) * clamp(G.raceT - d.qt, 0, 0.5); d.s += (to - d.s) * (Math.abs(to - d.s) > 60 ? 1 : 1 - Math.exp(-dt * 6)); };
    for (const [k, Q] of [['g', G.gunships], ['b', G.birds], ['h', G.hunters]]) Q.follow = (v, dt) => {
      const q = this.sky[k]; if (!q || q.mode === 'wait' || G.raceT - q.at > 2) { if (v.mode !== 'wait') (Q.park || Q._park).call(Q, v); return false; }
      const age = clamp(G.raceT - q.at, 0, 0.4), p = v.mesh.position, r = v.mesh.rotation, to = [q.p[0] + q.v[0] * age, q.p[1] + q.v[1] * age, q.p[2] + q.v[2] * age], fresh = v.mode === 'wait'; let e = 1 - Math.exp(-dt * 9);
      if (fresh) { if (k === 'b') { v.door = q.x[0]; Q._arm(v); v.mount.position.set(v.door * 0.92, v.mount.position.y || 0, -0.05); } v.hp = q.hp; v.t = 0; v.clock = 0; v.mesh.visible = true; e = 1; }
      v.mode = q.mode; v.vel = vec(q.v); p.x += q.v[0] * dt; p.y += q.v[1] * dt; p.z += q.v[2] * dt; p.set(p.x + (to[0] - p.x) * e, p.y + (to[1] - p.y) * e, p.z + (to[2] - p.z) * e); r.set(r.x + wrap(q.r[0] - r.x) * e, r.y + wrap(q.r[1] - r.y) * e, r.z + wrap(q.r[2] - r.z) * e);
      Object.assign(v, { s: q.s + q.speed * age, lateral: q.lat, speed: q.speed, worldY: p.y, pitch: r.x, roll: r.z });
      if (k === 'b') { v.tilt += (q.x[1] - v.tilt) * e; for (const n of v.nacelles) n.rotation.x = v.tilt; v.mount.rotation.y += (q.x[2] - v.mount.rotation.y) * e; v.gun.rotation.x += (q.x[3] - v.gun.rotation.x) * e; }
      if (k === 'h') { v.act = ACTS[q.x[0]] || 'idle'; v.foe = q.x[1] === this.me ? 'player' : this.ai(q.x[1]) || null; v.aim = fresh || !Number.isFinite(v.aim) ? q.x[2] : v.aim + (q.x[2] - v.aim) * (1 - Math.exp(-dt * 14)); }
      return true;
    };
  }

  // ---- whom the world minds ----------------------------------------------------------------------------------
  riding(nid = this.me) { if (nid === this.me) return !this.over && !this.G.playerDowned; const a = this.ai(nid); return !!a && !a.eliminated && !a.gone && a.finishTime === null; }
  // as the game looks at its player: whoever that number belongs to
  like(nid) { return nid === undefined || nid === null ? null : nid === this.me ? this.G.player : this.ai(nid)?.as || null; }
  // an aircraft has come for one of us, and stays with them
  lead(v) { if (v.esc === undefined || !this.riding(v.esc)) { const all = this.people.filter((p) => this.riding(p.nid)); v.esc = all.length ? all[Math.random() * all.length | 0].nid : v.esc ?? this.me; } return this.like(v.esc) || this.G.player; }
  sOf(nid) { return nid === this.me ? this.G.player.info.s : this.ai(nid).s; }
  front() { return Math.max(...this.people.map((p) => (this.riding(p.nid) ? this.sOf(p.nid) : 0))) || this.G.player.info.s; }
  next(s) { let d = Infinity; for (const p of this.people) if (this.riding(p.nid) && s > this.sOf(p.nid)) d = Math.min(d, s - this.sOf(p.nid)); return d; }
  unseen(s) { return this.people.every((p) => !this.riding(p.nid) || s > this.sOf(p.nid) + 280 || s < this.sOf(p.nid) - 60); }
  // everybody a tower may aim at
  targets(me) { const all = [{ ...me, valid: me.valid && !this.over, atPlayer: true, nid: this.me }]; for (const a of this.G.ais) if (a.human && !a.gone) { const p = a.pose(); all.push({ x: p.x, y: p.y, z: p.z, vx: Math.sin(p.heading) * a.speed, vz: Math.cos(p.heading) * a.speed, valid: !a.spared && !a.eliminated && a.stunTimer <= 0, atPlayer: false, nid: a.nid }); } return all; }
  hover(k) { const all = this.people.filter((p) => this.riding(p.nid)); return all.length ? this.sOf(all[k % all.length].nid) : this.G.player.info.s; }

  // the big ones start for whoever gets there first, and for everybody at once
  setOff(p) { p.by = this.me; this.say('sp', { k: this.me, kind: p.kind, s: r2(p.s) }); }
  piece(m) {
    const G = this.G, p = G.pieces.list.find((q) => q.kind === m.kind && Math.abs(q.s - m.s) < 1); if (!p || p.state !== 'wait') return; p.by = m.k; const h = G.hud, was = [h.message, h.small, h.messageT, h.round], d = p.s - G.player.info.s;
    G.pieces.start(p); if (d > 420 || d < -20) [h.message, h.small, h.messageT, h.round] = was; // too far off to be told which way to go
  }

  // ---- how the others look --------------------------------------------------------------------------------------
  // hands and guns: where a rider who lives elsewhere is pointing
  aim() {
    const G = this.G; for (let i = 0; i < G.ais.length; i++) {
      const a = G.ais[i], ride = G.aiRides[i]; if (!a.remote) continue; ride.wantGun = a.aiming && !a.down && !a.eliminated; if (!ride.wantGun) continue; const p = a.pose();
      if (a.human) { const c = Math.cos(a.ay) * 50; ride.aimPt.set(p.x + Math.sin(a.ax) * c, p.y + 1.2 + Math.sin(a.ay) * 50, p.z + Math.cos(a.ax) * c); }
      else if (a.aimAt === this.me) ride.aimPt.set(G.player.x, G.player.y + 0.8, G.player.z); else { const q = this.ai(a.aimAt)?.pose(); if (q) ride.aimPt.set(q.x, q.y + 0.8, q.z); }
    }
  }
  // somebody lies on the road: true while rider and machine go their own ways
  spill(i, dt) {
    const a = this.G.ais[i]; if (!a.human || a.fall || a.gone) return false; let q = this.spills[i]; if (a.down && !q) q = this.spills[i] = new Spill(this.G, i);
    if (!q) return false; if (!a.down) { q.end(); delete this.spills[i]; return false; } q.step(dt); if (q.w.gy !== undefined) this.G.contact.lying(this.G.aiMeshes[i].group, q.w, q.rd, q.y ?? q.w.gy); return true;
  }
  // a name over a person's head. Only over theirs: everybody else is known by the look
  tag(i) {
    const G = this.G, a = G.ais[i], c = document.createElement('canvas'); c.width = 256; c.height = 56; const g = c.getContext('2d'); g.font = '600 30px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = Math.min(200, g.measureText(a.name).width);
    g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = 'rgba(12,10,8,0.72)'; g.strokeText(a.name, 128, 24, 200); g.fillStyle = '#e6dcc4'; g.fillText(a.name, 128, 24, 200); g.fillStyle = a.cast.dot; g.fillRect(128 - w / 2, 45, w, 4);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; G.scene.add(s); this.tags.push({ i, s });
  }
  tagUp() {
    const G = this.G; for (const { i, s } of this.tags) {
      const a = G.ais[i], p = G.aiMeshes[i].group.position, d = p.distanceTo(G.camera.position), o = a.eliminated || a.gone || a.down ? 0 : clamp((d - 3) / 4, 0, 1) * clamp((260 - d) / 60, 0, 1) * 0.85;
      s.visible = o > 0.02; if (!s.visible) continue; s.material.opacity = o; const k = 0.9 + d * 0.055; s.position.set(p.x, p.y + 1.62 + k * 0.17, p.z); s.scale.set(k * 1.5, k * 1.5 * (56 / 256), 1);
    }
  }
  // home already: look over the shoulder of somebody who is not
  film(dt) {
    const G = this.G; this.at = null; if (!this.over || G.hud.finished || G.raceT - this.doneT < 4) { this.hud.watch = null; return false; }
    let a = this.seen; if (!a || !this.riding(a.nid)) { a = null; for (const p of this.people) if (p.nid !== this.me && this.riding(p.nid) && (!a || this.ai(p.nid).progress > a.progress)) a = this.ai(p.nid); }
    const cut = a !== this.seen; this.seen = a; this.hud.watch = a?.name || null; if (!a) return false; this.at = a.s;
    const lies = this.spills[a.slot]?.w, p = lies ? { ...a.pose(), x: lies.x, z: lies.z, heading: this.filmYaw ?? lies.dir } : a.pose(), sp = lies ? lies.v : a.speed, dir = lies ? lies.dir : p.heading, c = G.camera, h = (this.filmYaw = cut ? p.heading : this.filmYaw + wrap(p.heading - this.filmYaw) * (1 - Math.exp(-dt * 5))), x = p.x - Math.sin(h) * 7.4, z = p.z - Math.cos(h) * 7.4, y = p.y + 2.5, k = cut ? 1 : 1 - Math.exp(-dt * 8);
    if (!cut) { c.position.x += Math.sin(dir) * sp * dt * 0.9; c.position.z += Math.cos(dir) * sp * dt * 0.9; } c.position.set(c.position.x + (x - c.position.x) * k, c.position.y + (y - c.position.y) * k, c.position.z + (z - c.position.z) * k); c.lookAt(p.x + Math.sin(h) * 5, p.y + 1.1, p.z + Math.cos(h) * 5);
    if (Math.abs(c.fov - 66) > 0.2) { c.fov = 66; c.updateProjectionMatrix(); } if (cut) G.fx.cut(); return true;
  }

  dispose() { if (this.dead) return; if (!this.final) this.say('bye', { k: this.me }); this.dead = true; clearInterval(this.beat); clearInterval(this.pulse); for (const f of this.offs) f(); this.offs = []; }
}

// ---- somebody else's crash ------------------------------------------------------
// What startRagdoll and updateRagdoll in Game.js do for you, with less around it.
export class Spill {
  constructor(G, i) {
    const a = G.ais[i], pm = (this.pm = G.aiMeshes[i]), m = pm.group, r = pm.rider, v = clamp(a.crashV || 0, 4, 60), h = m.rotation.y, side = Math.sign(a.lean) || (Math.random() < 0.5 ? 1 : -1); this.G = G; this.i = i; this.t = 0; this.hint = null;
    this.w = { x: m.position.x, z: m.position.z, v: v * 0.78, dir: h, yaw: h, w: -side * (1.4 + Math.random() * 2), roll: -m.rotation.z, rv: side * 2.5, side, hint: null }; pm.double.show(0); pm.loose = true; m.updateWorldMatrix(true, true); this.w.rest = pm.rests?.[side] ?? restOn(m, r.group, side * -1.36); G.aiRides[i].wantGun = false; r.gunUp = 0; r.gunMount.visible = false;
    G.scene.attach(r.group); r.group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); const s = Math.sin(h), c = Math.cos(h);
    this.rd = new Ragdoll(r, new THREE.Vector3(s * v * 0.86, 2.2 + Math.min(2.6, v * 0.07), c * v * 0.86), new THREE.Vector3(c, 0, -s).multiplyScalar(2 + v * 0.09).add(new THREE.Vector3(Math.random() * 3 - 1.5, Math.random() * 4 - 2, side * -2))); G.audio.say('hurt', a.voice, 0.08);
  }
  step(dt) {
    const G = this.G, T = G.track, w = this.w, m = this.pm.group; if ((this.t += dt) > 9) return; this.pm.double.awake = true; let y = null, px = 0, pz = 0;
    this.rd.step(dt, (x, z) => { if (y !== null && Math.abs(x - px) < 0.6 && Math.abs(z - pz) < 0.6) return y; const q = T.nearest(x, z, this.hint); this.hint = q.index; px = x; pz = z; return (y = this.y = T.heightAt(q.s) - G.pieces.sag(x, z)); });
    G.harm.fall(this.pm.rider, this.rd.hit, this.pm.double); if (this.rd.hit > 3.5) { const p = this.rd.p.pelvis; G.dust.spawn({ x: p.x, y: p.y, z: p.z }, 0.8); } this.rd.hit = 0;
    w.v = Math.max(0, w.v - (G.trackDef.surface === 'dirt' ? 8.5 : 6.2) * dt); w.x += Math.sin(w.dir) * w.v * dt; w.z += Math.cos(w.dir) * w.v * dt; const q = T.nearest(w.x, w.z, w.hint), sm = q.sample, lim = ((q.lateral >= 0 ? sm.wallL : sm.wallR) ?? (sm.wallD || T.wallDist)) - 0.4; w.hint = q.index;
    if (Math.abs(q.lateral) > lim) { const over = q.lateral - Math.sign(q.lateral) * lim; w.x -= sm.nx * over; w.z -= sm.nz * over; const rel = wrap(w.dir - sm.angle); if (rel * q.lateral > 0) { w.dir = sm.angle - rel * 0.4; w.v *= 0.72; w.w *= -0.8; G.sparks.burst({ x: w.x, y: sm.y + 0.4, z: w.z }, 12, 5); } }
    w.yaw += w.w * dt; w.w *= Math.exp(-dt * (0.5 + 5 / (1 + w.v))); w.rv += w.side * Math.cos(w.roll) * 9 * dt + w.side * 6 * dt; w.roll += w.rv * dt; const flat = 1.36; if (Math.abs(w.roll) > flat) { w.roll = w.side * flat; w.rv *= -0.24; }
    const low = Math.abs(w.roll) / flat; w.gy = T.heightAt(q.s) + crown(T, clamp(q.lateral, -T.halfWidth, T.halfWidth)) - G.pieces.sag(w.x, w.z); m.position.set(w.x, w.gy + w.rest * Math.min(1, low), w.z); m.rotation.set(0, w.yaw, -w.roll); if (low > 0.9 && w.v > 3 && Math.random() < dt * (14 + w.v)) G.sparks.burst({ x: w.x, y: m.position.y - 0.12, z: w.z }, 5, 2 + w.v * 0.12);
  }
  end() { const g = this.pm.rider.group; this.pm.chassis.add(g); g.position.set(0, 0, 0); g.quaternion.identity(); g.scale.set(1, 1, 1); g.traverse((o) => { if (o.isMesh) o.frustumCulled = true; }); this.pm.loose = false; this.pm.double.awake = true; this.G.aiRides[this.i].reset(); }
}
