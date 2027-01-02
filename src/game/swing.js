import { blowOf } from './melee.js';

// ---------------------------------------------------------------------------
// HITTING SOMEBODY FROM THE SADDLE. What you begin a fight on foot with (melee.js)
// is on the bike as well, and one hand is enough to swing it at whoever rides
// beside you. This file has the rules and no pictures, so it runs without a browser:
//
//   - Nothing here has numbers of its own for a weapon. Damage, stun, type, armour
//     piercing and push are those of melee.js; a round of the plain pistol does 25
//     there and 25 here, so the two are on one scale. ROAD is what the speed adds.
//   - The more points a blow costs on foot, the longer it takes here: CYCLE seconds for
//     each of them, from one blow to the next. It lands at HIT of that, and what counts
//     is who is there then, not who was there when the arm went up.
//   - Whoever is in reach is hit with a chance, as on foot (swingOdds in chance.js). One draw for
//     each blow, made when the arm goes up, and compared with the chance when it lands.
//   - You have to be level with them. Too far ahead or behind and you only meet the
//     bike: sparks and a push, and nobody is hurt.
//   - It is the right hand, so it reaches further on the right.
//   - Rivals have the same weapons with the same numbers, on the scale on which their guns
//     hurt you (roadguns.js). They never ride up to you for it: it happens when you are
//     beside each other anyway. Whoever is stunned first does not finish the blow.
// The arm is in swingArm.js, and who hits whom in roadBlows.js.
// ---------------------------------------------------------------------------
export const ROAD = 1.25;
const TIP = { iron: 0.43, knuckles: 0.07, knife: 0.27, chain: 0.62, machete: 0.5, spear: 1.16, sledge: 0.56, prod: 0.65, saw: 0.5, piston: 0.2 }; // from the palm to where it hits, metres
const POKE = ['knife', 'spear', 'prod'], PUNCH = ['knuckles', 'piston'], CUTS = ['knife', 'machete', 'spear', 'saw'];
const SOUND = { iron: ['swish', null], knuckles: ['swish', null], knife: ['swish', 'cut'], chain: ['chain', 'links', 0.3], machete: ['swish', 'cut'], spear: ['swish', 'cut'], sledge: ['heavy', 'pound', 0.2], prod: ['swish', 'zap'], saw: ['saw', 'grind', 0.4], piston: ['heavy', 'ram', 0.16] }; // the air, the blow, and how long before it lands you hear it coming
export const TAKE = 0.16, PUT = 0.34; // off the bike, and back onto it
const CYCLE = 0.28, UP = 0.34, HIT = 0.47, SEEN = 0.3, GAP = 0.13; // SEEN: nothing lands sooner than that, or nobody could get out of the way
const NEAR = [1.25, 1.02]; // from the middle of one bike to the middle of the other with nothing in the hand: on the right, on the left
const LEVEL = 0.8, METAL = 1.35; // how far ahead or behind: the rider, and after that the bike
const PLAIN = 1.8, YOURS = 1.15; // seconds of stun of a pistol round in them, and in you

export function roadBlow(id, lvl = 1, level = 1) {
  const b = blowOf(id, lvl, level), C = CYCLE * b.ap, n = b.shots || 1, s = SOUND[b.id];
  return { id: b.id, lvl: b.lvl, name: b.name, type: b.type, kg: b.kg, shots: n, dmg: b.dmg.map((v) => v * ROAD), bore: b.bore || 0, wide: b.wide || 0, aim: b.aim || 0, stun: b.stun * 0.6, cuts: CUTS.includes(b.id),
    kick: (0.7 + b.kg / 110 + (b.push || 0) * 0.6) / Math.sqrt(n), // metres a second they are thrown aside with
    jolt: b.push ? 0.25 + 0.2 * b.push : 0, // takes the bars out of their hands for a moment, armour or not, like being rammed
    near: NEAR.map((v) => v + TIP[b.id]), level: LEVEL + (b.reach > 1 || b.wide ? 0.15 : 0), how: PUNCH.includes(b.id) ? 'punch' : POKE.includes(b.id) ? 'poke' : b.id === 'saw' ? 'push' : 'arc',
    heavy: Math.min(1, Math.max(0, (b.ap - 2) / 3)), cycle: C, up: Math.max(UP * C, SEEN - 0.09), hit: Math.max(HIT * C, SEEN), gap: GAP, air: s[0], snd: s[1], ahead: s[2] || 0.11 };
}

// where somebody is, seen from the one who swings: across (+ left) and along (+ ahead), metres -> 'rider', 'bike' or null
export function meets(b, across, along, stretch = 0) {
  const a = Math.abs(across), l = Math.abs(along); if (!(a <= b.near[across > 0 ? 1 : 0] + stretch)) return null;
  return l <= b.level ? 'rider' : l <= METAL + b.level - LEVEL ? 'bike' : null;
}
export const harmOf = (b, rnd = Math.random) => b.dmg[0] + (b.dmg[1] - b.dmg[0]) * rnd(); // one hit of it
export const stunThem = (b) => PLAIN * b.stun, stunYou = (b) => YOURS * b.stun;
export const PER_ROUND = 25; // what a plain pistol does to them. What it does to you, divided by this, is how much of a blow you feel

// ---- who of them has something, and what. The same steps as on foot (CAP in brawl/home.js); a race that is not on the map is like area 1
//           how many of them   their mark   what
const ARMS = [null, [0.5, 1, ['iron', 'iron', 'iron', 'knuckles']], [0.6, 1, ['iron', 'knuckles', 'knife', 'chain']], [0.7, 2, ['iron', 'knife', 'chain', 'machete']], [0.75, 2, ['chain', 'machete', 'spear', 'prod']], [0.85, 3, ['machete', 'spear', 'sledge', 'prod', 'saw']], [0.9, 3, ['machete', 'spear', 'sledge', 'prod', 'saw', 'piston']]];
export function carries(area = 1, rnd = Math.random) { const [n, lvl, L] = ARMS[area] || ARMS[1]; return rnd() < n ? roadBlow(L[Math.floor(rnd() * L.length) % L.length], lvl) : null; }
// push: how they ride (rivals.js), -1 keeps away from everybody, 1 leans on them
export const willing = (push = 0) => Math.min(1, Math.max(0.25, 0.75 + 0.35 * push));
export const restFor = (push = 0, rnd = Math.random) => (5 + 3 * rnd()) * (1 - 0.35 * Math.max(-1, Math.min(1, push)));

// ---------------------------------------------------------------------------
// One arm: off the bike, up, down on them, through, and the next one or back onto the bike.
//   t     since this blow began      took   how long it took to get hold of it: nothing when it was in the hand
//   side  + left                     n      how many of its hits have landed
// ---------------------------------------------------------------------------
export class Swing {
  constructor() { this.stop(); }
  stop() { this.b = null; this.side = this.was = 1; this.t = 0; this.took = TAKE; this.n = 0; this.next = null; this.met = 0; this.cutAt = null; this.air = false; this.again = false; this.luck = 0; this.past = this.touch = false; }
  get on() { return this.b !== null; }
  // the hand is not on the bar
  get free() { return this.b !== null && this.t < this.end + PUT * 0.8; }
  get last() { return this.took + this.b.hit + (this.b.shots - 1) * this.b.gap; }
  get end() { return this.cutAt ?? this.took + this.b.cycle + (this.b.shots - 1) * this.b.gap; }
  // luck: 0 to 1, this blow finds them when it is under the chance. past: it is going to miss, and the arm goes over them (swingArm.js)
  // touch: it has met something, and the arm comes straight back instead of being carried on
  begin(b, side, again = false) { this.luck = Math.random(); this.past = this.touch = false; this.was = again ? this.side : side; this.b = b; this.side = side; this.t = 0; this.took = again ? 0 : TAKE; this.n = 0; this.next = null; this.met = 0; this.cutAt = null; this.air = false; this.again = again; }
  // -> true when that counts as a blow: at once, or as soon as this one is over
  press(b, side) {
    if (!this.on) { this.begin(b, side); return true; }
    if (this.cutAt != null) return false; if (this.t >= this.end) { if (this.t < this.end + PUT * 0.45) { this.begin(b, side, true); return true; } return false; }
    if (this.t >= this.last - 0.05) { this.next = { b, side }; return true; } return false;
  }
  // stunned: whatever has not landed yet does not, and the thing goes back
  cut() { if (this.on && this.cutAt == null && this.t < this.end) { this.cutAt = this.t; this.next = null; } }
  // -> how many hits land in this step
  step(dt) {
    if (!this.on || !(dt > 0)) return 0; const h = Math.min(dt, this.met); this.met -= h; this.t += dt - h * 0.75; // it meets something, and is slower for a moment
    if (this.cutAt != null) { if (this.t >= this.cutAt + PUT) this.stop(); return 0; }
    let k = 0; while (this.n < this.b.shots && this.t >= this.took + this.b.hit + this.n * this.b.gap) { this.n++; k++; }
    if (this.t >= this.end && this.next) { const q = this.next; this.begin(q.b, q.side, true); } else if (this.t >= this.end + PUT) this.stop(); return k;
  }
  // just now the moment to hear it coming
  get blows() { if (!this.on || this.air || this.cutAt != null || this.t < this.took + this.b.hit - this.b.ahead) return false; return (this.air = true); }
}
export const lands = (b, again = false) => (again ? 0 : TAKE) + b.hit; // from the click to the blow
