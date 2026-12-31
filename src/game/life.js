// ---------------------------------------------------------------------------
// Life that lasts. In the wasteland the bar under the armour goes with you from
// one ride to the next: what a ride, a job or a boss leaves you with is what the
// next one starts with. Free races, the championship and online play start full
// and know nothing about it.
//
//   the save   rpg.life { at, cream, hold, set, wounds }
//                at      how much there is, a share of the most you can have, so
//                        that it still fits after you have changed your clothes
//                cream   rides the cream still has to grow in
//                hold    1: a bandage is on, and it has not had to close anything yet
//                set     1: there is filler on you that is still hard, for one ride
//                wounds  the ones that bled, oldest first (scars.js). They close as life comes back,
//                        in step with it: half of what is missing, half of them. Nobody whole has any
//              Read it through lifeOf(): old saves and broken ones come out right.
//
//                crew    the same for those who ride with you, { id: wounds }. Theirs close when you
//                        are healed, or at any healer (healers.js)
//                fit     how much life they have on foot, { id: share }, for whoever has not got all of
//                        it (brawl/mates.js). A ride with you gives some of it back, a healer all of it
//
// EVERY change of `at` goes through one of two functions, so whoever wants to
// know about it (wounds on the body, for one) has two places to ask:
//   take(s, share)   life lost
//   give(s, share)   life back
//
// A fight, on a bike or on foot, needs three things:
//   goIn(s)              what you start with -> { share, hold, set, wounds }
//   new Flesh(g, that)   the part that runs in the fight itself; g has hp, hpMax,
//                        armor and armorMax, and may have flash(text). reset()
//                        before it, tick(dt) in it, dmg = hit(dmg) for whatever got
//                        past the armour, out() when it is over
//   comeOut(s, out, { wrecked })   what is left goes into the save, and what comes
//                        back by itself is added -> { state, news }
// An attempt that does not count for anything (a boss that beat you) simply never
// calls comeOut: the next one starts with what this one started with.
//
// Whoever heals you for scrap, or for nothing: healers.js.
//
// There is no way to get stuck: nobody starts below LOW, whatever has happened,
// and every ride you finish gives a little back.
// ---------------------------------------------------------------------------
import { bled, heal as close } from './scars.js';

export const LOW = 0.4;    // what you are patched up to for nothing, and the least anybody starts with
export const BACK = 0.05;  // comes back by itself with every ride you finish
export const WEAK = 0.6;   // below this the screens say so
export const REST = 0.15;  // what your riders get back with every ride

// what the three things in your bag do. Their names and prices are in goods.js
export const CREAM = { each: 0.1, rides: 4 }, BANDAGE = { now: 0.3, bad: 0.1 }; // bad: a hit that takes this much of you, or whatever is left
export const CARE = ['cream', 'bandage', 'filler'];

const num = (v, a, b, or) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : or), round = (v) => { const r = Math.round(v * 1000) / 1000; return r > 0.995 ? 1 : r; };
const mates = (c, fn = bled) => Object.fromEntries(Object.entries(c && typeof c === 'object' ? c : {}).map(([k, v]) => [k, fn(v)]).filter(([, v]) => v.length));
const shares = (c, fn = (v) => v) => Object.fromEntries(Object.entries(c && typeof c === 'object' && !Array.isArray(c) ? c : {}).map(([k, v]) => [k, round(num(fn(num(v, 0, 1, 1)), LOW, 1, 1))]).filter(([, v]) => v < 1));
export function lifeOf(s) {
  const l = s?.life && typeof s.life === 'object' ? s.life : {};
  const at = num(l.at, LOW, 1, 1);
  return { at, cream: Math.round(num(l.cream, 0, CREAM.rides, 0)), hold: +(l.hold === 1), set: +(l.set === 1), wounds: at < 1 ? bled(l.wounds) : [], crew: mates(l.crew), fit: shares(l.fit) };
}
const put = (s, o) => ({ ...s, life: { ...lifeOf(s), ...o } });
export const percent = (v) => (v >= 1 ? 100 : Math.max(0, Math.min(99, Math.round(v * 100))));

// ---- the only two ways it changes
export const take = (s, share) => put(s, { at: round(Math.max(LOW, lifeOf(s).at - Math.max(0, num(share, 0, 1, 0)))) });
export function give(s, share) {
  const l = lifeOf(s), at = round(Math.min(1, l.at + Math.max(0, num(share, 0, 1, 0)))); return at > l.at ? put(s, { at, wounds: close(l.wounds, (at - l.at) / (1 - l.at)), crew: mates(l.crew, (v) => close(v, (at - l.at) / (1 - l.at))), fit: shares(l.fit, (v) => v + ((1 - v) * (at - l.at)) / (1 - l.at)) }) : put(s, {});
}

// ---- into a fight, and out of it
export const goIn = (s) => { const l = lifeOf(s); return { share: l.at, hold: l.hold, set: l.set, wounds: l.wounds, crew: l.crew }; };
// out: what Flesh.out() says, null if it says nothing -> { state, news }
//        out.wounds: what is on the body now, the old ones included
//   news  { was, left, back, now, wrecked, patched, held, cream }   all shares; cream: rides it still has
export function comeOut(s, out, { wrecked = false } = {}) {
  const l = lifeOf(s), left = wrecked ? 0 : num(out?.left, 0, 1, l.at), own = left + (wrecked ? 0 : BACK + num(out?.grow, 0, 1, 0)), to = Math.min(1, Math.max(LOW, own) + (l.cream ? CREAM.each : 0));
  let q = left > l.at ? give(s, left - l.at) : take(s, l.at - left); q = give(q, to - lifeOf(q).at); q = put(q, { cream: Math.max(0, l.cream - 1), hold: out?.held ? 0 : l.hold, set: 0, crew: mates({ ...l.crew, ...out?.crew }), fit: shares(l.fit, (v) => v + REST), wounds: close(bled(out?.wounds || l.wounds), left < 1 ? (lifeOf(q).at - left) / (1 - left) : 1) }); const now = lifeOf(q).at;
  return { state: q, news: { was: l.at, left: round(left), back: round(Math.max(0, now - left)), now, wrecked, patched: own < LOW, held: !!out?.held, cream: lifeOf(q).cream } };
}

export const crewHurt = (s) => Object.keys({ ...lifeOf(s).crew, ...lifeOf(s).fit }).length > 0;
export const patchCrew = (s) => put(s, { crew: {}, fit: {} });
export const crewFit = (s, fit) => put(s, { fit: { ...lifeOf(s).fit, ...shares(fit) } }); // after a fight on foot

// ---- out of your own bag
export function cannot(s, id) { // why not, in a sentence, or null
  const l = lifeOf(s), n = s.bag?.[id] > 0; if (!CARE.includes(id) || !n) return 'You do not have one.';
  if (id === 'cream') return l.cream ? `The last one is still working, for ${l.cream} more ${l.cream === 1 ? 'ride' : 'rides'}.` : null;
  if (id === 'bandage') return l.hold ? 'You already wear one, and it has not been used yet.' : null;
  return l.at >= 1 ? 'You have lost no life.' : null;
}
export function use(s, id) { // -> new state, or null
  if (cannot(s, id)) return null; const bag = { ...s.bag }; bag[id] -= 1; if (!(bag[id] > 0)) delete bag[id]; const q = { ...s, bag };
  return id === 'cream' ? put(q, { cream: CREAM.rides }) : id === 'bandage' ? put(give(q, BANDAGE.now), { hold: 1 }) : put(give(q, 1), { set: 1 });
}

// ---------------------------------------------------------------------------
// While it is going on. Besides what you came in with, some suits give life or
// armour back on the road (STATS in rack.js), and those work in any race:
//   regen   life in a minute, once nobody has hit you for a while
//   shut    armour that comes back at once, the first time all of it is gone
//   grow    per cent of your life after a ride you finish
// Filler that is still hard stops the armour from coming back, by itself or not.
// ---------------------------------------------------------------------------
const CALM = 6, SHUTS = 1.2; // seconds without a hit before life comes back; seconds a suit needs to close
const LAST = 15; // life the beads leave you
export class Flesh {
  constructor(g, life = null, mods = {}) { this.g = g; this.life = life; this.regen = (mods.regen || 0) / 60; this.shut = life?.set ? 0 : mods.shut || 0; this.grow = life ? (mods.grow || 0) / 100 : 0; this.beads = !!mods.gear?.includes?.('beads'); this.pace = 1; this.reset(); }
  reset() { const { g, life } = this; g.hp = g.hpMax * (life ? num(life.share, LOW, 1, 1) : 1); this.hold = life?.hold ? 1 : 0; this.held = this.spared = false; this.last = this.beads ? 1 : 0; this.left = this.shut ? 1 : 0; this.open = 0; this.calm = CALM; this.say = null; }
  tick(dt) {
    const g = this.g; if (g.playerDowned || g.hp <= 0) return; if (this.say) { g.flash?.(this.say); this.say = null; } this.calm += dt; if (this.regen && this.calm > CALM) g.hp = Math.min(g.hpMax, g.hp + this.regen * this.pace * dt);
    if (this.left && g.armor < 1) { this.open += dt; if (this.open >= SHUTS) { this.left = 0; g.armor = Math.min(g.armorMax, g.armor + this.shut); g.flash?.('YOUR SUIT HAS CLOSED THE WOUND'); } } // once a race
  }
  hit(dmg) { // whatever got through the armour -> what it does to you
    this.calm = 0; const g = this.g; this.spared = false; if (!this.hold && this.last && dmg >= g.hp) { this.last = 0; this.spared = true; if (g.btMeter != null) g.btMeter = 1; this.say = 'STILL ALIVE. BULLET TIME IS READY'; return Math.max(0, g.hp - LAST); } // the string of beads: once a ride, and once in a fight on foot
    if (!this.hold || !(dmg >= g.hpMax * BANDAGE.bad || dmg >= g.hp)) return dmg;
    this.hold = 0; this.held = true; this.say = 'THE BANDAGE CLOSED IT'; return 0; // said a moment later: whatever hit you has its own word first
  }
  out() { const g = this.g; return this.life ? { left: g.hp / g.hpMax, held: this.held, on: this.hold, grow: this.grow, wounds: g.harm?.list(), crew: g.harm?.crew?.() } : null; }
}
