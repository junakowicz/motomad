import * as THREE from 'three';
import { RIVALS } from './rivals.js';
import { LOOKS } from './physique.js';
import { levelOf } from './career.js';
import { bikeOf, getBike } from './bikes.js';
import { UNIQUES, weaponBase } from './weapons.js';
import { FACTION } from './faction.js';
import { wildCast } from './wildcards.js';
import { AutoGun } from './autogun.js';
import { Mold, fin, sheet, tube, turn } from './mold.js';
import { banner } from './livery.js';

// ---------------------------------------------------------------------------
// Who is on the road besides you, and which of them are yours. Game keeps one
// slot per rider and knows nothing about who sits in it; that comes from here:
//   castOf      a grid entry (lineup in faction.js) as a rider: look, bike, plate, gun
//   startGrid   where everybody stands before the lights
//   CrewRide    how friends think, the three field jobs (purge, duel, escort),
//               and the count of what you did to your own
// A race without a grid has no CrewRide at all and runs exactly as it always did.
// ---------------------------------------------------------------------------
export const regulars = () => RIVALS.map((_, i) => ({ side: 'foe', i }));
const AI_GUNS = ['pistol', 'smg', 'scatter', 'rail', 'thumper']; // weapon frames the pack carries: visible furniture on their gun arms
const ochre = () => `#${FACTION.color.toString(16)}`, FIELD = ['purge', 'duel', 'escort']; // a function: these files import each other in a ring
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// rides: out in the wasteland, (the bike they own, a number of theirs) -> { bike, engine }, what they come on around here (regions.js)
export function castOf(e, rides = null) {
  if (typeof rides !== 'function') rides = null; // .map(castOf) hands it a number
  if (e.wild) { const w = wildCast(e.wild); return rides && typeof e.wild === 'string' ? { ...w, ...rides(w.bike, w.number) } : w; } // the four who only ride in LAST ONE STANDING
  if (e.side === 'foe') { // one of the twelve: everything hangs on their number, whoever else turned up
    const { i } = e, R = RIVALS[i], look = LOOKS[i], own = bikeOf(R.name), { bike, engine } = rides ? rides(own, i) : { bike: own }, hue = (i * 0.31) % 1;
    const body = new THREE.Color().setHSL(hue, 0.46, 0.4), accent = new THREE.Color().setHSL((hue + 0.5) % 1, 0.35, i % 2 ? 0.82 : 0.22);
    const colors = { body: body.getHex(), accent: accent.getHex(), rider: look.rider, helmet: i % 3 === 0 ? 0xeeeeee : body.getHex() };
    if (bike.stock && bike === own) Object.assign(colors, bike.colors, { rider: look.rider }); // you should know it when you see it
    // the grid is ranked, so the front of it rides in heavier plate and better
    // hardware. The silhouette is honest: the armour you can see is the armour
    // you have to chew through.
    const tier = i < 2 ? 3 : i < 5 ? 2 : i < 9 ? 1 : 0;
    return { side: 'foe', id: i, i, friend: false, name: R.name, tag: R.tag, stars: R.stars, style: R.style, look, bike, colors, number: i,
      dot: `#${(bike.stock && bike === own ? new THREE.Color(bike.tag || bike.colors.body) : body).getHexString()}`, tier, rank: tier, armorMax: 70 + 30 * tier, engine: engine ?? levelOf('engine', i < 3 ? 3 : i < 7 ? 2 : i < 10 ? 1 : 0),
      gun: AI_GUNS[(i * 3 + 1) % AI_GUNS.length], gunLvl: 1, power: 1, mount: null, robot: false };
  }
  const k = e.kit, bike = getBike(k.bike), relic = !!UNIQUES[k.gun];
  // a lent machine looks like itself; their own wears their paint. Plate counts as yours does.
  return { side: e.side, id: e.id, i: null, friend: true, name: e.name, tag: e.tag, stars: e.stars, style: e.style, says: e.says, look: { ...e.look, band: 0xc4893a }, bike, number: 20 + e.name.length,
    colors: { ...(k.lent ? bike.colors : { body: e.paint[0], accent: e.paint[1] }), helmet: e.paint[0], rider: e.look.rider },
    dot: ochre(), tier: k.plate, rank: 0, armorMax: 90 + 30 * k.plate + (k.worn || 0), engine: levelOf('engine', 1), gun: k.gun, gunLvl: k.gunLvl || 1,
    power: k.gun && k.gun !== 'pistol' ? 1.15 + (relic ? 0.2 + 0.05 * ((k.gunLvl || 1) - 1) : 0.1 * ((k.gunLvl || 1) - 1)) : 1 + 0.1 * ((k.gunLvl || 1) - 1), mount: k.mount, robot: !!e.robot };
}

// Two by two behind the line, best first. You stand right behind them with your
// own beside you, so a short field is a tight one. The last entry is you.
export function startGrid(grid, type) {
  const out = [], foes = [], crew = [], guests = []; grid.forEach((e, k) => (e.side === 'foe' ? foes : e.side === 'guest' ? guests : crew).push(k));
  if (type === 'duel' || (!type && grid.length === 1)) { // two riders start side by side
    foes.forEach((k, n) => { out[k] = { s: 72 - n * 8, lat: 2.1 }; }); out[grid.length] = { s: 72, lat: -2.1 }; return out; }
  foes.splice(Math.ceil(foes.length / 2), 0, ...guests); // whoever needs company rides in the thick of it
  const gap = type === 'purge' || foes.length > 12 ? 6 : 8, back = 72 - Math.ceil(foes.length / 2) * gap;
  foes.forEach((k, n) => { out[k] = { s: 72 - Math.floor(n / 2) * gap, lat: n % 2 === 0 ? -2.8 : 2.8 }; });
  crew.forEach((k, n) => { out[k] = n < 3 ? { s: back + (n < 2 ? 0.6 : 0.2), lat: [2.3, -2.3, 4.5][n] } : { s: back - 8 * (1 + Math.floor((n - 3) / 2)), lat: n % 2 ? -2.8 : 2.8 }; });
  out[grid.length] = { s: back, lat: 0 };
  return out;
}

// ---- telling them apart ------------------------------------------------------
// What people do who do not want to be run over by their own: a whip aerial off
// the tail with the team's colours on it, over everybody's head, and a small
// lamp at the tip for the dark. Ochre cloth round both arms goes with it (band
// in wear.js). flag: the tile with the logo on, from Livery, or -1.
const WHIP = { top: 2.1, x: 0.17, w: 0.35, t: 0.3 }; // how high the tip is, beside the seat, and the cloth
export function dressFriend(pm, cast, flag = -1, night = false, cloth2 = null) { // cloth2: somebody else's colours
  const K = new Mold(), t = pm.whip || pm.tailOffset, { top, w, t: tall } = WHIP, aside = pm.whip?.x ?? WHIP.x, h = top - t.y, cloth = fin(cloth2 ?? (night ? 0x8a5a1c : 0xc4862f), 0.95, 0, 0.3, night ? 0.03 : 0.22), bend = (y) => [0, y, -0.16 * (y / h) ** 2];
  K.add(tube([bend(0), bend(h * 0.35), bend(h * 0.7), bend(h)], 0.0085, 8, 5), fin(0x2a2622, 0.6, 0.4, 0.3)); K.add(turn([[0.02, 0], [0.026, 0.03], [0.014, 0.06]], 8).rotateZ(Math.PI / 2), fin(0x4a4642, 0.5, 0.7, 0.4));
  const g = sheet((u, v) => { const [, y, z] = bend(h - 0.05 - v * tall), x = (u - 0.5) * w; return [x, y - 0.03 * Math.abs(Math.sin(u * 9.4)) * v, z - 0.012 - 0.035 * Math.sin(u * 5.2 + v * 2.4) * (0.4 + v)]; }, 10, 8), y0 = h - 0.05; // facing whoever is behind them, on a crossbar
  K.add(g, cloth); K.add(tube([[-w / 2, h - 0.045, bend(h - 0.045)[2]], [w / 2, h - 0.045, bend(h - 0.045)[2]]], 0.006, 2, 5), fin(0x2a2622, 0.6, 0.4, 0.3));
  K.add(new THREE.SphereGeometry(0.034, 8, 6).translate(...bend(h + 0.03)), fin(cloth2 ?? 0xffb347, 0.4, 0, 0, night ? 1.1 : 2.2));
  const at = [0, 0]; for (const p of K.parts) { if (p === g) at[1] = at[0] + p.attributes.position.count; if (!at[1]) at[0] += p.attributes.position.count; }
  const rag = K.mesh(pm.mat); if (flag >= 0) banner(rag.geometry, flag, (p, i) => [0.5 - p.x / (tall * 0.94), (y0 - p.y) / tall, i >= at[0] && i < at[1] ? 1 : 0]);
  rag.position.set(aside * (cast.number % 2 ? 1 : -1), t.y - 0.02, t.z + 0.09); pm.chassis.add(rag); pm.rag = rag;
  if (cast.robot) moulded(pm);
}

// MODEL SEVEN: the suit is not a suit. White, seamed at the joints, one small light.
function moulded(pm) {
  const r = pm.rider, m = r.suit.material, U = m.userData.paint; U.uBase.value.set(0xc9d0d0); U.uAcc.value.set(0xe4e8e6); U.uDark.value.set(0x9aa4a6);
  const key = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => `seven|${key ? key() : ''}`; m.roughness = 0.3; m.needsUpdate = true;
  const c = r.kitMesh?.geometry.attributes.color; if (c) { // straps, plates and helmet come in the same colour as the rest of her
    const g = (r.kitMesh.geometry = r.kitMesh.geometry.clone()), a = g.attributes.color, q = new THREE.Color();
    for (let i = 0; i < a.count; i++) { q.fromBufferAttribute(a, i); const l = 0.3 * q.r + 0.6 * q.g + 0.1 * q.b; if (l > 0.02) q.lerp(new THREE.Color(0xd4dada), 0.8); a.setXYZ(i, q.r, q.g, q.b); }
    a.needsUpdate = true;
  }
  const lamp = fin(0x7ff0d0, 0.4, 0, 0, 1), seam = fin(0x22282a, 0.6);
  if (r.back) { const K = new Mold(); K.add(sheet((u, v) => [(u - 0.5) * 0.02, 0.235 - v * 0.035, -0.128], 2, 2), lamp); r.back.add(K.mesh(pm.mat)); }
  for (const [b, to, R] of [['lowerarm_l', 'hand_l', 0.047], ['lowerarm_r', 'hand_r', 0.047], ['calf_l', 'foot_l', 0.066], ['calf_r', 'foot_r', 0.066]]) { // a dark ring where the next piece begins
    if (!r.J[to] || !r.bones[b]) continue; const d = r.J[to].clone().sub(r.J[b]), K = new Mold(), g = turn([[R, -0.012], [R * 1.05, 0], [R, 0.012]], 18);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize())); g.translate(...d.multiplyScalar(0.12).toArray()); K.add(g, seam); r.bones[b].add(K.mesh(pm.mat));
  }
}

// ---- what they say -------------------------------------------------------------
// Two lines each, at most once a race. A road is mostly quiet.
const SAYS = {
  pip: ['I can ride! I’m still learning to brake!', 'Did you see me in that bend?'], birch: ['There’s nothing in the sky above us. I’m still checking.', 'There’s so much sky out here.'], magpie: ['They left their bags open, so I took a few things.', 'You dropped a glove. I’ve got it.'],
  flicker: ['I’m still awake.', 'Is it still Tuesday?'], oar: ['Sit up straight, or your back will hurt later.', 'There’s soup when we get there.'], sluice: ['It’s a fine day.', 'The road is open.'],
  ten: ['Six, five, four. Sorry, it’s a habit.', 'My countdown always used to stop at two.'], seven: ['The road bends the other way now. My map is old.', 'I was told that this is dangerous.'],
  quick: ['Breathe in, and out. Good.', 'I slept five hours! Five!'], ash: ['Mind the flowers.', 'That tree’s an oak. It’ll be here long after us.'], tally: ['Go past me. I don’t charge a toll any more.', 'I counted nine of them. It’s an old habit.'],
  loam: ['The seeds are still dry. Thank you.', 'Is it always like this?'], thimble: ['Please don’t drop the box.', 'You’re bleeding. I’ll look at it later.'], post: ['Somebody has to sign for this when we arrive.', 'Usually it’s only dogs that go for a postman.'], gutter: ['Is this as fast as you go?', 'I’ve buried faster riders than these.'],
};

const linesOf = (a) => a.cast?.says || SAYS[a.id] || []; // somebody made up brings their own

// With you this close (metres) nobody gets a clean shot at the guest. Take a
// fall or ride off and it is about twenty seconds until they are really alone.
const COVER = 60;

export class CrewRide {
  constructor(G, contract) {
    this.G = G; this.contract = contract; this.kind = FIELD.includes(contract?.type) ? contract.type : null;
    this.friends = G.ais.filter((a) => a.friend); this.guest = this.friends.find((a) => a.side === 'guest') || null; this.foes = G.foes; this.friendly = {};
    if (this.kind === 'purge' || this.kind === 'duel') { G.ensureHuntMarker(); this.pins = this.foes.map((a) => { const s = G.huntMarker.clone(); s.visible = false; s.userData.a = a; G.scene.add(s); return s; }); } // the same pin a mark wears
    this.guns = this.friends.filter((a) => a.cast.mount && G.aiMeshes[a.slot].autoGun).map((a) => lentGun(G, this, a)).filter(Boolean);
    // how far from the one they are after each of them likes to be
    let f = 0, c = 0; const near = this.kind === 'escort' ? [[15, -14, 28, -24, 40], [8, -10, 20]] : [[20, 32, 44, 26, 56], [12, -8, 26]];
    for (const a of G.ais) if (a !== this.guest) a.berth = a.friend ? near[1][c++ % 3] : near[0][f++ % 5];
  }

  reset() {
    const G = this.G; this.friendly = {}; this.over = false; this.talkT = 9 + Math.random() * 9; this.said = new Set(); this.pv = this.lone = 0; G.hud.note = null; G.hud.onFriend = null;
    for (const a of G.ais) { a.hold = null; a.grudge = null; a.struckT = a.hitAt = -99; }
    for (const g of this.guns) g.reset();
    const foe = this.kind === 'duel' ? this.foes[0] : null;
    G.hud.job = this.kind ? { kind: this.kind, done: false, failed: false, why: '', n: this.foes.length, left: this.foes.length, name: foe?.name || this.guest?.name || '', gap: 0, life: 1, marks: this.pins ? this.foes.map((a) => a.slot) : [], things: this.contract.things || null } : null; // things: what each of them has got
  }

  update(dt, racing) {
    const G = this.G; this._signs();
    for (const g of this.guns) g.run(dt, racing && G.raceT > 2 && G.aggroMul > 0);
    const n = G.hud.note; if (n && (n.t -= dt) <= 0) G.hud.note = null;
    if (!racing || dt <= 0) return;
    this._job(dt); this._pace(dt);
    if ((this.talkT -= dt) < 0) this._talk();
  }

  say(text, t = 2.6) { this.G.hud.note = { text, t }; } // the quiet line; `flash` stays for things that can kill you

  _talk() {
    const G = this.G, P = G.player; this.talkT = 6; if (G.hud.note || G.hud.message) return;
    const can = this.friends.filter((a) => !a.eliminated && a.stunTimer <= 0 && Math.abs(a.s - P.info.s) < 90 && linesOf(a).some((l) => !this.said.has(l))); if (!can.length) return;
    const a = can[Math.floor(Math.random() * can.length)], l = linesOf(a).filter((x) => !this.said.has(x)), line = l[Math.floor(Math.random() * l.length)];
    this.said.add(line); this.say(`${a.name}: ${line}`, 3.4); this.talkT = 40 + Math.random() * 35;
  }

  // ---- marks in the world ---------------------------------------------------------
  _signs() {
    const G = this.G, cam = G.camera.position;
    for (const a of this.friends) { // a whip leans back in the wind, swings after the bike and stands a little taller the farther off it is
      const pm = G.aiMeshes[a.slot], rag = pm.rag; if (!rag || a.eliminated) continue; const g = pm.group.position, d = Math.hypot(g.x - cam.x, g.y - cam.y, g.z - cam.z), v = clamp(a.speed / 60, 0, 1), t = G.raceT * 9 + a.slot * 2;
      rag.rotation.set(-0.08 - v * 0.3 + 0.035 * Math.sin(t) * (0.3 + v), 0.12 * Math.sin(t * 0.6), 0.05 * Math.sin(t * 0.77 + 1)); rag.scale.setScalar(1 + clamp((d - 18) / 90, 0, 1) * 0.75);
    }
    for (const s of this.pins || []) {
      const a = s.userData.a, p = a.pose(), d = Math.abs(a.s - G.player.info.s), m = Math.min(4.5, 1.3 + d * 0.012);
      s.visible = !a.eliminated && a.finishTime === null; s.position.set(p.x, p.y + 2.5 + Math.sin(G.raceT * 3 + a.slot) * 0.18, p.z); s.scale.set(m, m, 1);
    }
  }

  // ---- the job ----------------------------------------------------------------------
  fail(why) { const j = this.G.hud.job; j.failed = this.over = true; j.why = why; this.G.flash(`CONTRACT FAILED, ${why}`); this.G.audio.beep(180, 0.4); }
  fill(msg) { this.G.hud.job.done = this.over = true; this.G.flash(msg); this.G.audio.beep(980, 0.3); }
  _job(dt) {
    const G = this.G, j = G.hud.job, s = G.player.info.s; if (!j) return;
    if (this.kind === 'escort') {
      const g = this.guest, near = !G.player.crashed && Math.abs(g.s - s) < COVER; this.lone = clamp(this.lone + dt * (near ? -0.25 : 0.05), 0, 1); j.gap = Math.round(g.s - s); j.life = (g.armor + g.hp) / (g.armorMax + g.hpMax);
      if (g.finishTime !== null) { if (!j.done && !j.failed) this.fill(`${g.name} IS SAFE, NOW FINISH TOO`); } else if (g.eliminated && !j.failed) { j.life = 0; this.fail(`${g.name} IS OUT`); }
      return;
    }
    let left = 0, near = null, through = null; for (const a of this.foes) { if (a.eliminated) continue; left++; if (a.finishTime !== null) through = a; const d = a.s - s; if (near === null || Math.abs(d) < Math.abs(near)) near = d; }
    j.left = left; j.gap = near === null ? 0 : Math.round(near); if (j.done || j.failed) return;
    if (through) this.fail(this.kind === 'duel' ? `${through.name} FINISHED FIRST` : `${through.name} REACHED THE FINISH`);
    else if (!left) this.fill(this.kind === 'duel' ? `${j.name} IS OUT, NOW FINISH` : 'CONTRACT DONE');
  }

  // Being hunted, or hunting, is not racing: they ride where the fight is. It is
  // only ever a hand coming off the throttle (ai.js hold), never more speed than
  // the bike has, so whoever falls behind has to catch up like anybody else.
  _pace(dt) {
    if (this.kind !== 'purge' && this.kind !== 'escort') return;
    const G = this.G, end = G.track.finishS, prey = this.kind === 'purge' ? null : this.guest, over = this.over || G.hud.job.done || (prey && prey.eliminated), s = prey ? prey.s : G.player.info.s, v = prey ? prey.speed : G.player.speed;
    this.pv += (Math.max(v, 0) - this.pv) * Math.min(1, dt * 1.4); // nobody reads your throttle to the metre
    let turn = 0; const late = s > end * 0.55; // the hunted drop back two at a time; the rest wait up the road for their turn
    for (const a of G.ais) {
      a.hold = null; if (over || a === prey || a.eliminated) continue;
      const wait = !prey && !a.friend && turn++ > 1 && !late ? 60 + 40 * (turn - 2) : 0;
      const left = end - a.s, gap = a.s - s, want = a.berth + wait + 11 * Math.sin(G.raceT * 0.21 + a.slot * 1.9);
      if (gap <= want || left < 0) continue;
      if (a.friend ? left < 500 : left < 240 && gap < 105) continue; // your own ride for the line; the others break for it once you are close
      a.hold = Math.max(gap > 240 ? 9 : 15, this.pv + (want - gap) * 0.22);
      if (left < 240) a.hold = Math.min(a.hold, Math.max(0, (left - 80 - a.berth) * 0.35)); // and if you are not, they stop short of it and wait for you
    }
  }

  // ---- who shoots at whom -------------------------------------------------------------
  fair(ai, r) { // r: { ref, isPlayer }
    if (ai.side === 'guest' || (!r.isPlayer && r.ref.finishTime !== null)) return false; // past the line they are home
    if (ai.friend) return !r.isPlayer && !r.ref.friend;
    return !(this.kind === 'purge' || this.kind === 'escort') || r.isPlayer || r.ref.friend; // these riders were hired together
  }
  pick(ai, racers) {
    const G = this.G, brawl = (this.kind === 'purge' || this.kind === 'escort') && !this.over, me = racers.find((r) => r.ref === ai), g = ai.grudge && ai.grudge.until > G.raceT ? ai.grudge.ref : null; let best = null, bd = 60, last = null;
    const vip = brawl && !ai.friend ? this.guest || G.player : null, fancy = vip && Math.random() < 0.5; // half their eyes are on the one they came for
    const can = (r) => r.ref !== ai && this.fair(ai, r) && (r.isPlayer ? G.playerImmunT <= 0 && !G.player.crashed && G.player.stunTimer <= 0 : r.ref.stunTimer <= 0);
    for (const r of racers) {
      if (!can(r)) continue; const dp = r.progress - me.progress, d = Math.abs(dp), back = brawl ? 50 : r.ref === g ? 38 : -3; // over the shoulder only in a fight, or at whoever just shot them
      if (d < 3 || dp < -back || d > 60) continue;
      if (r.ref === g && Math.random() < 0.7) return r;
      if (r.ref === vip) { if (fancy) return r; last = r; continue; } // and the other half on whoever is in the way
      if (d < bd) { bd = d; best = r; }
    }
    return best || last;
  }
  punch(ai, to) { return (ai.friend ? ai.cast.power * (this.kind === 'purge' ? 0.55 : 1) : 1) /* they help; the job is yours */ * (to === this.guest && this.guest ? this.toll() : 1); }
  // What one hit on the guest is worth. Luck alone would finish one guest in the
  // first minute and never touch the next, so a hit counts for more on somebody
  // who is doing well and for less on somebody who is not: left alone they get
  // past the middle and not much further, with you beside them they limp in.
  toll() {
    const G = this.G, g = this.guest, L = this.lone, p = clamp(g.s / G.track.finishS, 0, 1), life = (g.armor + g.hp) / (g.armorMax + g.hpMax);
    const off = life - ((1 - 0.65 * p) * (1 - L) + Math.max(0, 1 - p / 0.72) * L); return (1 / this.stray()) * (120 / Math.max(60, G.idealLap * 1.16)) * (0.62 + 1.38 * L) * clamp(1 + 3 * off, 0.2 + 0.1 * L, 3 + 2 * L);
  }
  // Rockets, bombs and rubble were meant for you: the guest takes half of that,
  // and less than a fifth while you ride beside them. Game applies it to all that
  // is not yours, so a round aimed at the guest (toll) takes it out again.
  stray() { return 0.18 + 0.32 * this.lone; }
  rest(ai) { return ai.friend ? (ai.cast.mount ? 1.6 : 1) : this.kind === 'purge' && !this.over ? 0.65 : 1; }
  shotBy(ai, to) { if (to.friend !== ai.friend) to.grudge = { ref: ai, until: this.G.raceT + 8 }; }

  // ---- your own ------------------------------------------------------------------------
  // your damage on its way to somebody: how much of it counts
  yours(a) {
    if (a.friend) { this.struck(a); return 0.6; }
    if (this.kind === 'purge' || this.kind === 'escort') a.grudge = { ref: this.G.player, until: this.G.raceT + 8 };
    return 1;
  }
  // a round of yours in one of yours. A burst is one mistake, not eight.
  struck(a) {
    const G = this.G, t = G.raceT; a.struckT = t; if (t - a.hitAt < 0.5) return; a.hitAt = t;
    if (a.side === 'crew') (this.friendly[a.id] ||= { hits: 0, wrecked: false }).hits++;
    if (!a.eliminated) { this.say(`CAREFUL, THAT WAS ${a.name}`); G.audio.say('shout', a.voice, 0.15); }
  }
  wrecked(a) { if (a.side === 'crew') (this.friendly[a.id] ||= { hits: 1, wrecked: false }).wrecked = true; }
  shot(a, zone, end, w, stun) { // from the gun in your hand: felt and heard, and it pays nothing
    const G = this.G; let r = 'armor';
    if (zone === 'rider') { r = G.aiHit(a, w.dmg * 25, stun, w.damageType); a.speed *= r === 'armor' ? 0.96 : 0.8; a.hitReactT = r === 'armor' ? 0.45 : 0.9; } else this.struck(a);
    G.sparks.burst(end, 12, 5); if (r === 'armor' || a.cast.robot) G.audio.hitBike(end); else G.audio.hitRider(end, true);
  }
  out(a, how) { // knocked out: no fireworks on the screen, one line
    const mine = this.G.raceT - a.struckT < 4; if (how === 'fell' && mine) this.wrecked(a);
    this.say(a.side === 'crew' && this.friendly[a.id]?.wrecked ? `YOU TOOK ${a.name} OUT` : how === 'fell' ? `${a.name} WENT OVER THE EDGE` : `${a.name} IS OUT`, 3.6);
  }
}

// ---- a bike gun you lent ---------------------------------------------------------
// The same machine as yours (autogun.js), given a small world of its own: they
// are the player in it, and only the others are there. It waits twice as long
// as yours and hits for two thirds, and what it
// brings down counts for a contract, not for your points.
const lentGun = (G, crew, a) => mountedGun(G, a, crew.foes, (o, dmg, stun, type) => { const r = G.aiHit(o, dmg * 0.65 * o.tough, stun, type, false, a); crew.shotBy(a, o); return r; });
// the same for anybody: who it may look at, and what a hit does to them
export function mountedGun(G, a, targets, hit) {
  const pm = G.aiMeshes[a.slot], none = { list: [], events: [] }, at = new THREE.Vector3(); let out = null;
  // what is in the air is real for them as well: a mirror beside you looks after both of you
  const rockets = { list: [], scene: G.launchers.scene, get rockets() { return G.launchers.rockets; } }, shots = { list: [], get shots() { return G.birds.shots; }, kill: (o) => G.birds.kill(o) }, nades = { list: [], get nades() { return G.drones.nades; } };
  const me = { get x() { return pm.group.position.x; }, get y() { return pm.group.position.y; }, get z() { return pm.group.position.z; }, get heading() { return pm.group.rotation.y; }, slip: 0, get speed() { return a.speed; }, set speed(v) { a.speed = v; }, info: { get s() { return a.s; }, get lateral() { return a.lateral; } }, get crashed() { return a.eliminated || a.stunTimer > 0; }, stunTimer: 0, stun() {}, airborne: false, spec: { topSpeed: 0 } /* nothing tows them along */ };
  const audio = Object.create(G.audio, { // from where they are, not from under your seat
    master: { get() { if (!out) { out = G.audio.makePanner(0, 0, 0); out.connect(G.audio.master); } return out; } }, autos: { value: null, writable: true },
    bikeGun: { value(id, hit, near) { if (!G.audio.ready || !G.audio.ctx) return; at.copy(pm.group.position); G.audio.setPannerPos((void this.master, out), at.x, at.y + 1, at.z, true); G.audio.bikeGun.call(this, id, hit, near); } } });
  const world = Object.create(G, Object.fromEntries(Object.entries({
    player: me, playerMesh: pm.group, playerPM: pm, playerRide: G.aiRides[a.slot], hud: {}, ais: targets, foes: targets, audio, statHits: 0, statBikeHits: 0, breachMul: 1,
    tankers: none, gunships: none, birds: shots, hunters: none, launchers: rockets, drones: nades, barrels: [], playerDowned: false,
    aiHit: hit, damagePlayer: () => {}, flash: () => {},
  }).map(([k, value]) => [k, { value, writable: true }])));
  let gun; try { gun = new AutoGun(world, { id: a.cast.mount.id, lvl: a.cast.mount.lvl }); } catch (e) { console.warn(`${a.name}: the ${a.cast.mount.id} stays quiet`, e); return null; }
  gun.cd *= 2; if (gun._mark) gun._mark = () => {}; // the corners round a target are for your eyes only
  return { gun, reset: () => gun.reset(), run: (dt, live) => gun.update(dt, live && !a.eliminated && a.finishTime === null) };
}
export const gunOf = (cast) => ({ id: cast.gun, lvl: cast.gunLvl, damageType: UNIQUES[cast.gun]?.damageType, base: weaponBase(cast.gun) }); // shaped like `weapon`, for gunLook
