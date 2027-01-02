import { dice, disc, dist, line, round } from './hex.js';
import { eased } from '../chance.js';
import { EXTRA, PARTS, aimOf, knows, lineOf, luckOf, shareFor } from './kinds.js';
import { think } from './minds.js';
import { BANDAGE } from '../life.js';
import { ending } from './finish.js';

// ---------------------------------------------------------------------------
// A fight on foot, turn by turn. Nothing in here knows about pictures: it runs
// the same in the browser and in node (.brawl-run.mjs), and the same seed with
// the same moves always comes out the same.
//
//   const f = new Brawl({ seed, ground: lay(seed), you, foes });   you, foes: kinds.js
//   mates: whoever fights beside you (mates.js). Whoever plays can move them like
//   you, with the same rules, or let act() do it: they have a mind of their own as
//   well. All of you share one bag, yours. You have lost when nobody of yours is
//   standing; if you walk out yourself, all of you do
//   f.who            whose turn it is, f.over: null or 'won', 'lost', 'left'
//   f.waiting        those of yours who come right after. f.pick(i) puts one of them first,
//                    and whoever was at it goes on afterwards with what they had left
//   f.reach()        where they can walk to -> Map(hex -> { cost, from })
//   f.odds(a, t, o)  what a shot or a blow would do, before anything is spent
//   f.walk / f.hit / f.shootAt / f.charge / f.use / f.grab / f.draw / f.leave / f.end
//                    draw: something else out of a.guns or a.blows, for those who have more than one
//   f.price(a, fist) what a shot or a blow costs now, before aiming. Everybody asks here: odds(), the pages and the minds
//   f.act()          one thing somebody does by themselves, them or yours; end() is part of it
// Every one of them returns the list of what happened, in order, for whoever
// draws it. A thing that is not allowed returns null and changes nothing.
//
// Action points pay for everything. Those you keep make you harder to hit until
// your next turn. Armour goes first and then life, with the same numbers and the
// same kinds of damage as on the road (Game.damagePlayer, ai.takeHit).
// ---------------------------------------------------------------------------
export const KEEP = 4, KEEPS = 6;     // per cent harder to hit for every point left over, and how many of them count
export const COVER = 32, HALF = 16;   // behind something low; with it between the two of you at arm's length
export const COST = { aim: 1, charge: 2, bag: 3, grab: 2, up: 3, leave: 1, draw: 1 };
export const CHARGE = 18, TRICKLE = 6; // what letting the gun charge gives, and what comes by itself every turn
export const BURN = { dmg: 8, turns: 3 };
const LOW_ODDS = 5, TOP_ODDS = 95, ROUND = 6; // seconds a turn stands for, for what mends by itself
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), r5 = (v) => Math.round(v);

export class Brawl {
  constructor({ seed = 1, ground, you, mates = [], foes }) {
    this.rnd = dice(seed * 31 + 7); this.g = ground; this.tall = new Set(ground.tall); this.low = new Set(ground.low); this.fuel = new Set(ground.fuel); this.guns = new Map(); this.marks = []; this.over = null; this.turns = 0; this.log = [];
    this.all = [you, ...mates, ...foes].map((k, i) => ({ i, foe: i > mates.length, out: null, down: false, knock: 0, slow: 0, burn: 0, venom: 0, strain: {}, bad: {}, turned: 0, kept: 0, seen: 0, did: {}, armed: !!k.gun, ...k }));
    this.you = this.all[0]; if (this.you.flesh) this.you.flesh.g = this.you; this.you.at = ground.you; const taken = new Set([this.you.at]), set = this.all.filter((a) => a.at != null); for (const a of set) taken.add(a.at);
    const apart = (h, a) => { for (const x of this.all) if (x.at != null && x.foe !== a.foe && dist(x.at, h) < (x === this.you ? 8 : 6)) return false; return true; }; // the two sides never begin close to each other
    for (const a of this.all) { if (a.at == null) { const near = a.foe ? ground.pool : ground.beside, far = near.filter((h) => apart(h, a)), pool = far.some((h) => !taken.has(h)) ? far : near; const want = a.start ?? 0, free = pool.filter((h) => !taken.has(h) && ![...taken].some((x) => dist(x, h) < 2)); a.at = free[Math.min(free.length - 1, Math.floor(want * 5 + this.rnd() * 6))] ?? pool.find((h) => !taken.has(h)); } taken.add(a.at); if (a.gun) a.gun.left ??= a.gun.pool; if (!a.foe) a.bag = this.you.bag; }
    this.quickest = [...this.all].sort((a, b) => b.quick - a.quick || a.i - b.i).map((a) => a.i); this.order = [...this.quickest]; this.n = -1; this.next();
  }

  // ---- asking
  get who() { return this.all[this.order[this.n]]; }
  get foes() { return this.all.filter((a) => a.foe && !a.out); }
  get mates() { return this.all.filter((a) => a.i && !a.foe && !a.out); }
  get waiting() { const o = []; if (this.who.foe) return o; for (let k = this.n + 1; k < this.order.length; k++) { const a = this.all[this.order[k]]; if (a.out) continue; if (a.foe) break; o.push(a); } return o; }
  on(h) { return this.all.find((a) => a.at === h && !a.out); }
  solid(h) { return !this.g.all.has(h) || this.tall.has(h) || this.low.has(h); }
  against(a) { return this.all.filter((b) => !b.out && b !== a && (a.turned ? b.foe : b.foe !== a.foe)); } // whoever they are fighting: spores turn them on their own
  pace(a) { return (a.step || 1) * (a.slow || a.bad.leg ? 2 : 1); }
  kept(a) { return a === this.who ? 0 : Math.round(Math.min(KEEPS, a.kept) * KEEP * (a.guard || 1)); }
  price(a, fist = !a.armed, g = fist ? a.fist : a.gun) { const less = a.did[fist ? 'blow' : 'shot'] === a.seen ? 0 : (fist ? a.combo1 : a.trigger1) || 0; return Math.max(Math.min(2, g.ap), g.ap - less); } // less: for the first of their turn. did: the turn in which they did it the last time
  bagCost(a = this.who) { return Math.max(1, COST.bag - (a.pockets || 0)); }
  reach(a = this.who, ap = a.ap) {
    const p = this.pace(a), seen = new Map([[a.at, { cost: 0, from: null }]]), past = (seen.past = new Map()); let ring = [a.at]; // past: where one of your own stands. You get by, but you can’t stop there
    for (let c = p; c <= ap && ring.length; c += p) { const nx = []; for (const h of ring) for (const x of round(h)) if (!seen.has(x) && !past.has(x) && !this.solid(x)) { const b = this.on(x); if (b && (a.foe || b.foe)) continue; (b ? past : seen).set(x, { cost: c, from: h }); nx.push(x); } ring = nx; }
    return seen;
  }
  path(map, to) { const o = []; for (let h = to; h != null; h = (map.get(h) || map.past?.get(h))?.from) o.unshift(h); return o; }
  // how far it is on foot for everybody else, whatever it costs: Map(hex -> steps)
  field(to, a = null) { const seen = new Map([[to, 0]]); let ring = [to]; for (let c = 1; ring.length; c++) { const nx = []; for (const h of ring) for (const x of round(h)) if (!seen.has(x) && !this.solid(x)) { const b = this.on(x); if (b && b !== a && !(a && !a.foe && !b.foe)) continue; seen.set(x, c); nx.push(x); } ring = nx; } return seen; }
  // what is between two hexes: { see, cover, by: the hex that hides them, bodies }
  between(p, q, me = null) {
    let best = null; for (const s of [1, -1]) {
      const L = line(p, q, s); let see = true, cover = 0, by = null, bodies = 0;
      for (const h of L) { if (this.tall.has(h)) { see = false; break; } if (this.low.has(h)) { const n = dist(h, q), m = dist(h, p), c = n === 1 && m === 1 ? HALF : n === 1 ? COVER : m === 1 ? 0 : 8; if (c > cover) { cover = c; by = h; } } else { const b = this.on(h); if (b && b !== me) bodies++; } }
      const o = { see, cover, by, bodies, line: L }; if (!best || (o.see && !best.see) || (o.see === best.see && o.cover + o.bodies * 10 < best.cover + best.bodies * 10)) best = o;
    }
    return best;
  }
  parts(t) { return PARTS[t.shape]; }
  // from: ask what it would be from another hex. -> { ok, why, ap, chance, list: [[what, how much]] , lo, hi }
  // good: the same as if somebody who has learned everything stood there. The minds and the bot go by it, or whoever aims badly would never find a place worth shooting from
  odds(a, t, { part = 'body', fist = !a.armed, from = a.at } = {}) {
    const P = this.parts(t)[part] || this.parts(t).body, d = dist(from, t.at), g = fist ? a.fist : a.gun, ap = (g ? this.price(a, fist) : 9) + (part === 'body' ? 0 : COST.aim), list = [];
    if (!g) return { ok: false, why: 'YOU HAVE NO WEAPON', ap, chance: 0, list }; let c = aimOf(a, g, fist); const k0 = knows(a, g, fist), less = shareFor(a, c); list.push(['AIM', a.skill]); if (a.calm) list.push(['FOCUS', a.calm]); if (k0) list.push([lineOf(g, fist), k0]); const b = fist ? null : this.between(from, t.at, a);
    if (fist) { if (g.aim) list.push(['THIS WEAPON', g.aim]); if (d > (g.reach || 1)) return { ok: false, why: 'OUT OF REACH', ap, chance: 0, list }; if (d > 1) { const w = this.between(from, t.at, a); if (!w.see || w.bodies) return { ok: false, why: 'SOMETHING IS IN THE WAY', ap, chance: 0, list }; } } // a long one goes over what is low, and not past anybody
    else {
      if (!b.see) return { ok: false, why: 'NO CLEAR SHOT', ap, chance: 0, list }; const far = r5(Math.max(0, d - g.near) * g.drop), close = Math.max(0, (g.min || 0) - d) * 8, long = g.long && this.against(a).some((x) => dist(x.at, from) === 1) ? g.long : 0;
      if (far) list.push(['FAR', -far]); if (close) list.push(['TOO CLOSE', -close]); if (long) list.push(['ENEMY NEXT TO YOU', -long]); const cov = g.act === 'seek' ? 0 : b.cover; if (cov) list.push(['COVER', -cov]); if (b.bodies) list.push(['SOMEBODY IN THE WAY', -10 * b.bodies]);
    }
    if (a.cornered && a.hp < a.hpMax / 2) list.push(['BACK TO THE WALL', a.cornered]); if (a.bad.arm) list.push(['HURT ARM', -18]); if (fist && a.pack) { const n = this.all.filter((x) => x !== a && !x.out && x.foe === a.foe && dist(x.at, t.at) === 1).length; if (n) list.push(['SURROUNDED', n * 7]); }
    if (t.dodge && !t.down) list.push([t.dodge > 0 ? 'QUICK TARGET' : 'SLOW TARGET', -t.dodge]); if (t.down) list.push(['ON THE GROUND', 25]); const k = this.kept(t); if (k && !t.down) list.push(['TARGET ON GUARD', -k]);
    if (P.aim) { const n = r5(P.aim * (a.eye ?? 1)); if (n) list.push([P.name, -n]); }
    const out = eased(list, less).filter(([, v], i) => !i || v); c = out.reduce((n, [, v]) => n + v, 0);
    const [lo, hi] = g.dmg, m = P.dmg * (g.shots || 1) * (g.pellets || 1); return { ok: true, why: a.ap < ap ? 'NOT ENOUGH AP' : !fist && g.left < g.cost ? 'THE GUN HAS NO CHARGE' : null, ap, chance: clamp(r5(c), LOW_ODDS, TOP_ODDS), good: clamp(c, LOW_ODDS, TOP_ODDS) / Math.max(0.2, less), list: out, lo: r5(lo * m), hi: r5(hi * m), d, cover: b?.by ?? null };
  }
  can(a, o) { return !this.over && a === this.who && !a.out && a.ap >= o; }

  // ---- doing
  // the ones without a 1 are for whoever plays; the minds use the others, and act() hands out the whole list
  walk(...a) { return this.walk1(...a) ? this.take() : null; } leave() { if (!this.leave1()) return null; if (!this.over) this.end1(); return this.take(); } pick(i) { return this.pick1(i) ? this.take() : null; } charge() { return this.charge1() ? this.take() : null; } grab() { return this.grab1() ? this.take() : null; } draw(...a) { return this.draw1(...a) ? this.take() : null; }
  end() { return this.end1() ? this.take() : null; } hit(...a) { return this.hit1(...a) ? this.take() : null; } shootAt(h) { return this.shootAt1(h) ? this.take() : null; } use(...a) { return this.use1(...a) ? this.take() : null; }
  say(t, o) { this.log.push({ t, ...o }); }
  take() { const l = this.log; this.log = []; return l; }
  walk1(to, map = this.reach()) {
    const a = this.who, r = map.get(to); if (this.over || !r || !r.cost || r.cost > a.ap) return null; const path = this.path(map, to); a.ap -= r.cost; a.at = to; a.steps = (a.steps || 0) + path.length - 1; this.say('walk', { i: a.i, path, ap: r.cost }); return true;
  }
  leave1() { const a = this.who; if (!this.g.gates.has(a.at) || !this.can(a, COST.leave)) return null; a.ap -= COST.leave; a.out = 'gone'; this.say('gone', { i: a.i, at: a.at }); if (a === this.you) this.over = 'left'; this.settle(); return true; }
  charge1() { const a = this.who, g = a.gun; if (!a.armed || !g || g.left >= g.pool || !this.can(a, COST.charge)) return null; a.ap -= COST.charge; g.left = Math.min(g.pool, g.left + CHARGE * (a.recharge || 1)); this.say('charge', { i: a.i }); return true; }
  grab1() { const a = this.who, h = [a.at, ...round(a.at)].find((x) => this.guns.get(x) === a.i); if (h == null || !this.can(a, COST.grab)) return null; a.ap -= COST.grab; this.guns.delete(h); a.armed = true; this.say('grab', { i: a.i, at: h }); return true; }
  // another gun in their hand, or something else to hit with. All the guns run on the one charge they carry, so a fresh one is not a full one
  draw1(kind, id) {
    const a = this.who, gun = kind === 'gun', was = gun ? a.gun : a.fist, x = (gun ? a.guns : a.blows)?.find((q) => q.id === id); if (!x || x === was || (gun && !a.armed) || !this.can(a, COST.draw)) return null; a.ap -= COST.draw;
    if (gun) { x.left = Math.min(x.pool, was.left); a.gun = x; a.studied = a.told = null; } else a.fist = x; this.say('draw', { i: a.i, kind, id }); return true;
  }
  end1() { if (this.over) return null; const a = this.who; a.open = false; a.kept = Math.max(0, a.ap); a.slow = 0; if (a.turned) a.turned--; this.say('end', { i: a.i, kept: a.kept }); this.next(); return true; }
  // the ice box: the first time the gun is empty, it is not
  cold(a) { const g = a.gun; if (!a.refill || g.left >= g.cost) return; a.refill = false; g.left = g.pool; this.say('cold', { i: a.i }); }
  pick1(i) { if (this.over || !this.waiting.some((a) => a.i === i)) return null; this.order.splice(this.order.indexOf(i), 1); this.order.splice(this.n, 0, i); if (!this.start(this.who)) { this.n--; this.next(); } return true; }

  // a blow or a shot at somebody. t: the one it is meant for
  hit1(t, { part = 'body', fist = !this.who.armed } = {}) {
    if (!this.who.foe && !t.foe) return null; const a = this.who, o = this.odds(a, t, { part, fist }); if (t.out || !o.ok || o.why || !this.can(a, o.ap)) return null; const g = fist ? a.fist : a.gun, P = this.parts(t)[part] || this.parts(t).body; a.ap -= o.ap; a.did[fist ? 'blow' : 'shot'] = a.seen;
    if (!fist) g.left -= g.cost; if (g.blast && !fist) { const d = dist(a.at, t.at), ok = this.rnd() * 100 < o.chance; let h = t.at; if (!ok) { const near = disc(t.at, d > 5 ? 2 : 1).filter((x) => x !== t.at && x !== a.at && this.g.all.has(x) && !this.tall.has(x)); h = near[Math.floor(this.rnd() * near.length)] ?? t.at; } this.say('lob', { i: a.i, at: h, to: t.i, ok, type: g.type }); if (ok && part !== 'body') this.strain(t, part, g.dmg[1] * P.dmg); this.boom(h, this.roll(g.dmg), g.blast, { by: a, type: g.type, stun: g.stun, g }); this.cold(a); this.settle(); return true; }
    if (!fist && g.act === 'shove') { this.shove(a, t, g, o); this.cold(a); this.settle(); return true; }
    const shots = [], n = g.shots || 1, w = { t: fist ? 'swing' : 'shot', i: a.i, to: t.i, part, gun: g.id, shots }; this.log.push(w);
    for (let i = 0; i < n; i++) {
      if (t.out && fist) break; const roll = this.rnd() * 100, luck = luckOf(a, g, fist, part !== 'body') + (P.crit || 0), s = { ok: roll < o.chance, crit: false };
      if (s.ok) {
        s.crit = this.rnd() * 100 < luck; let d = 0, k = 1; if (g.pellets) { k = 0; for (let j = 0; j < g.pellets; j++) if (this.rnd() < clamp(1.12 - Math.max(0, o.d - 1) * g.fall, 0.12, 1)) k++; k = Math.max(1, k); s.pellets = k; }
        for (let j = 0; j < k; j++) d += this.roll(g.dmg); if (g.act === 'learn') { a.studied = a.studied?.i === t.i ? { i: t.i, n: a.studied.n + 1 } : { i: t.i, n: 0 }; d *= Math.min(g.most, 1 + g.learn * a.studied.n); }
        if (g.both && i && shots[0].ok) d *= g.both; if (g.nth) { a.told = a.told?.i === t.i ? { i: t.i, n: a.told.n + 1 } : { i: t.i, n: 1 }; if (a.told.n >= g.nth) { a.told.n = 0; d += g.final; s.crit = true; s.last = true; } }
        d *= P.dmg * (s.crit ? EXTRA * (a.deep || 1) : 1); s.at = t.at; Object.assign(s, this.hurt(t, d, { by: a, type: g.type, stun: g.stun * (s.crit ? 1.5 : 1), part, crit: s.crit, venom: g.venom, floor: g.floor, push: g.push, bore: g.bore }));
        if (g.act === 'echo' && !t.out) t.echo = { dmg: d, by: a.i, type: g.type }; if (g.act === 'link') { const o2 = this.against(a).filter((x) => x !== t && !x.out && dist(x.at, t.at) <= 6).sort((x, y) => dist(x.at, t.at) - dist(y.at, t.at))[0]; if (o2) this.say('link', { from: t.i, to: o2.i, ...this.hurt(o2, d * g.share, { by: a, type: g.type, stun: g.stun }) }); }
      } else if (!fist) Object.assign(s, this.stray(a, t, g, roll < o.chance + (o.cover != null ? COVER : 0) ? o.cover : null)); // it went somewhere
      shots.push(s);
    }
    if (fist && g.wide) for (const x of this.against(a)) if (x !== t && dist(a.at, x.at) <= (g.reach || 1) && dist(x.at, shots[0].at ?? t.at) <= 1) { const q = this.odds(a, x, { fist }); (w.wide ||= []).push(this.rnd() * 100 < q.chance ? { i: x.i, ok: true, at: x.at, ...this.hurt(x, this.roll(g.dmg) * g.wide, { by: a, type: g.type, stun: g.stun * 0.7 }) } : { i: x.i, ok: false }); } // and whoever stands next to them
    if (g.kill && t.out && !fist) g.left = Math.min(g.pool, g.left + g.kill); if (!fist) this.cold(a); this.settle(); return true;
  }
  // at a thing rather than at somebody: a drum of fuel
  shootAt1(h) { const a = this.who, o = this.oddsAt(h); if (!o.ok || o.why || !this.can(a, o.ap)) return null; a.ap -= o.ap; a.did.shot = a.seen; const g = a.gun; g.left -= g.cost; const ok = this.rnd() * 100 < o.chance; this.say('shot', { i: a.i, to: null, thing: h, gun: g.id, shots: [ok ? { ok, at: h, thing: h } : { ok, ...this.stray(a, { at: h, i: -1 }, g, null) }] }); if (ok) this.blow(h, a); this.cold(a); this.settle(); return true; }
  oddsAt(h, a = this.who) { const g = a.gun; if (!a.armed || !g || !this.fuel.has(h)) return { ok: false, chance: 0, ap: 0, list: [] }; const d = dist(a.at, h), L = line(a.at, h), see = !L.some((x) => this.tall.has(x)), ap = this.price(a, false), eye = aimOf(a, g, false), less = shareFor(a, eye), c = eye + 12 - Math.max(0, d - g.near) * g.drop * less; return { ok: see, why: !see ? 'NO CLEAR SHOT' : a.ap < ap ? 'NOT ENOUGH AP' : g.left < g.cost ? 'THE GUN HAS NO CHARGE' : null, ap, chance: clamp(r5(c), LOW_ODDS, TOP_ODDS), good: clamp(c, LOW_ODDS, TOP_ODDS) / Math.max(0.2, less), list: [], d, lo: 0, hi: 0 }; }
  roll([lo, hi]) { return lo + this.rnd() * (hi - lo); }
  stray(a, t, g, cover) { // where a miss lands. Whoever stands in the way or behind may be unlucky, whichever side they are on, and so may whatever is hidden behind
    const into = (b, h) => ({ at: h, into: 'body', other: b.i, ...this.hurt(b, this.roll(g.dmg), { by: a, type: g.type, stun: g.stun }) });
    if (g.act !== 'seek') for (const h of this.between(a.at, t.at, a).line) { const b = this.on(h); if (b && b !== a && this.rnd() < 0.35) return into(b, h); }
    if (cover != null) { this.fuel.has(cover) && this.later(() => this.blow(cover, a)); return { at: cover, into: 'cover' }; }
    const d = dist(a.at, t.at), past = line(a.at, this.beyond(a.at, t.at, 4), this.rnd() < 0.5 ? 1 : -1).filter((h) => dist(a.at, h) > d && this.g.all.has(h)); let at = t.at;
    for (const h of past) { if (this.tall.has(h)) return { at: h, into: 'wall' }; const b = this.on(h); if (b && b !== a && this.rnd() < 0.3) return into(b, h); if (this.fuel.has(h) && this.rnd() < 0.35) { this.later(() => this.blow(h, a)); return { at: h, into: 'cover' }; } at = h; if (this.rnd() < 0.45) break; }
    return { at, into: 'dirt', off: [this.rnd() - 0.5, this.rnd() - 0.5] };
  }
  // those on the side of a who a miss could hit: in the way, or up to four hexes behind the one it is meant for
  risk(p, q, a) {
    const d = dist(p, q), end = this.beyond(p, q, 4), o = new Set(), own = (h) => { const b = this.on(h); if (b && b !== a && b.foe === a.foe) o.add(b.i); };
    if (a.gun?.act !== 'seek') this.between(p, q, a).line.forEach(own); for (const s of [1, -1]) for (const h of line(p, end, s)) { if (dist(p, h) <= d) continue; if (!this.g.all.has(h) || this.tall.has(h)) break; own(h); } return [...o];
  }
  beyond(p, q, n) { const L = Math.max(1, dist(p, q)), k = (L + n) / L, f = (h) => [(h % 64) - 32, Math.floor(h / 64) - 32], [a, b] = f(p), [c, d] = f(q); return (Math.round(b + (d - b) * k) + 32) * 64 + Math.round(a + (c - a) * k) + 32; }
  later(fn) { (this.queue ||= []).push(fn); }
  // what comes out of dmg: armour, then life -> { armor, hp, through, out, ... } for whoever draws it
  hurt(t, dmg, { by = null, type = 'kinetic', stun = 1, part = 'body', crit = false, venom = 0, floor = false, push = 0, soft = false, bore = 0 } = {}) {
    if (t.out) return { armor: 0, hp: 0 }; const was = [t.armor, t.hp], shock = type === 'shock'; let d = dmg * (shock ? 0.7 : type === 'cryo' ? 0.85 : 1) * (t.thick || 1) * (by?.beast && by.beast !== 'heavy' ? t.tame || 1 : 1), flesh = 0; t.touched = this.turns;
    const past = bore && t.armor >= 1 ? d * bore : 0; d -= past; /* this much never meets the plate */ if (t.armor >= 1) { const x = type === 'corrosive' ? d * 2 : d, spill = x - t.armor; t.armor = Math.max(0, t.armor - x); if (spill > 0) flesh = type === 'corrosive' ? spill * 0.25 : spill; } else flesh = type === 'corrosive' ? d * 0.5 : d; flesh += past;
    const through = flesh > 0; if (through && t.flesh) flesh = t.flesh.hit(flesh); else if (through && t.hold && (flesh >= t.hpMax * BANDAGE.bad || flesh >= t.hp)) flesh = t.hold = 0; const held = through && !flesh; t.hp = Math.max(0, t.hp - flesh); const o = { armor: r5(was[0] - t.armor), hp: r5(was[1] - t.hp), through: through && !held, held, type, part, hurt: t.i };
    if (t.flesh?.spared) { t.flesh.spared = false; o.spared = true; } if (was[0] >= 1 && t.armor < 1) o.bare = true; if (t.hp < 0.5) { t.hp = 0; t.out = 'down'; o.out = true; o.end = ending(this, t, { by, type, part, crit, flesh, left: was[1] }); this.say('out', { i: t.i, by: by?.i ?? null }); return o; }
    if (soft) return o; const mul = (by?.shake || 1) * (t.steady || 1); t.knock = Math.min(t.foe ? 5 : 3, t.knock + stun * mul * (shock ? 1.5 : 1) * (o.through || shock ? 1 : 0.35));
    if (type === 'incendiary' && o.through) t.burn = BURN.turns; if (type === 'cryo') t.slow = 1; if (venom && (o.through || t.armor < t.armorMax * 0.5)) t.venom = Math.max(t.venom, venom);
    if (part !== 'body') { const b = this.strain(t, part, dmg * (o.through ? 1 : 0.6)); if (b) o.bad = b; } if ((crit && (o.through || floor)) || (floor && this.rnd() < 0.35)) if (!t.heavy || floor === 2) { if (!t.down) o.floor = true; t.down = true; } if (push && by) { const p = this.push(t, by.at, push); if (p) o.path = p; }
    return o;
  }
  strain(t, part, d) { // a leg or an arm that has had enough
    const P = this.parts(t)[part], k = P?.does; if (!k || t.bad[k] || t.out) return null; t.strain[k] = (t.strain[k] || 0) + d; if (t.strain[k] < t.limb) return null; t.strain[k] = 0; if (k === 'daze') { t.knock = Math.min(5, t.knock + 3); return 'daze'; }
    t.bad[k] = 1; if (k === 'arm' && t.armed && t.gun && t.foe) { t.armed = false; this.guns.set(t.at, t.i); } return k;
  }
  push(t, from, n) { const d = this.away(from, t.at), path = [t.at]; for (let i = 0; i < n; i++) { const h = path[path.length - 1] + d; if (this.solid(h) || this.on(h)) break; path.push(h); } if (path.length < 2) return null; t.at = path[path.length - 1]; return path; }
  away(p, q) { let best = 0, m = -1e9; for (const h of round(q)) { const v = dist(p, h) * 10 - Math.abs(dist(this.beyond(p, q, 3), h)); if (v > m) { m = v; best = h - q; } } return best; }
  shove(a, t, g, o) { const hits = this.against(a).filter((x) => dist(a.at, x.at) <= 6 && (x === t || dist(x.at, t.at) <= 2)); this.say('wave', { i: a.i, to: t.i, hits: hits.map((x) => ({ i: x.i, ...this.hurt(x, this.roll(g.dmg), { by: a, type: g.type, stun: g.stun, push: 3, floor: 2 }) })) }); return o; }
  // whatever goes off: centre, how much, how far
  boom(h, dmg, r, { by = null, type = 'explosion', stun = 1.2, g = null } = {}) {
    const hits = []; if (g?.act === 'well') for (const x of this.all.filter((y) => !y.out && y !== by && dist(y.at, h) <= 3 && y.at !== h).sort((p, q) => dist(p.at, h) - dist(q.at, h))) { const path = [x.at]; for (let i = 0; i < 2; i++) { const n = round(path[path.length - 1]).filter((y) => !this.solid(y) && !this.on(y) && dist(y, h) < dist(path[path.length - 1], h))[0]; if (n == null) break; path.push(n); } if (path.length > 1) { x.at = path[path.length - 1]; hits.push({ i: x.i, armor: 0, hp: 0, path }); } }
    for (const t of this.all) { if (t.out) continue; const d = dist(t.at, h); if (g?.scare && d <= g.scare && t.foe !== by?.foe) t.knock = Math.min(5, t.knock + 1); if (d > r) continue; if (g?.act === 'turn' && t !== by && t.foe) t.turned = 2; hits.push({ i: t.i, d, ...this.hurt(t, dmg * [1, 0.6, 0.35, 0.2][d], { by, type: type === 'explosion' ? 'kinetic' : type, stun: stun * (d ? 0.6 : 1), floor: d === 0 && dmg > 45 }) }); if (g?.act === 'grow' && !t.out) { t.slow = 1; t.echo = { dmg: dmg * 0.5, by: by?.i, type }; } }
    this.say('boom', { at: h, r, type, hits, big: dmg > 45 }); for (const x of disc(h, r)) if (x !== h && this.fuel.has(x)) this.later(() => this.blow(x, by)); if (this.fuel.has(h)) this.later(() => this.blow(h, by));
  }
  blow(h, by) { if (!this.fuel.has(h)) return; this.fuel.delete(h); this.low.delete(h); this.say('fuel', { at: h }); this.boom(h, 62, 2, { by, type: 'explosion', stun: 1.6 }); }
  settle() { while (this.queue?.length) this.queue.shift()(); if (this.over) return; if (this.you.out === 'gone') this.over = 'left'; else if (this.you.out && !this.mates.length) this.over = 'lost'; else if (!this.foes.length) this.over = 'won'; if (this.over) this.say('over', { how: this.over }); }

  // out of the bag. id: bandage, filler, powder, cans; at: the hex it is thrown at
  use1(id, at = null) {
    const a = this.who; const cost = this.bagCost(a); if (!this.can(a, cost) || !(a.bag?.[id] > 0)) return null;
    if (id === 'bandage' || id === 'filler') { if (a.hp >= a.hpMax && !(a.bad.arm || a.bad.leg)) return null; const was = a.hp; a.hp = Math.min(a.hpMax, a.hp + a.hpMax * (id === 'filler' ? 1 : 0.3 * (a.salve || 1))); if (id === 'bandage') { if (a.flesh) a.flesh.hold = 1; else if (a.i) a.hold = 1; } else a.set = 1; a.bad = {}; a.strain = {}; a.venom = a.burn = 0; this.say('heal', { i: a.i, id, hp: r5(a.hp - was) }); }
    else if (at == null || dist(a.at, at) > THROW || !this.g.all.has(at) || this.tall.has(at)) return null;
    else if (id === 'powder') { this.say('throw', { i: a.i, id, at }); this.boom(at, 58 * (a.blast || 1), 2, { by: a, type: 'explosion', stun: 1.5 }); }
    else if (id === 'cans') { const eat = this.foes.filter((x) => x.eats && !x.fed && dist(x.at, at) <= 7).sort((x, y) => dist(x.at, at) - dist(y.at, at)).slice(0, 2); if (this.solid(at)) return null; for (const x of eat) x.bait = at; this.say('throw', { i: a.i, id, at, eat: eat.map((x) => x.i) }); }
    else return null;
    a.ap -= cost; a.bag[id]--; const u = (this.you.used ||= {}); u[id] = (u[id] || 0) + 1; this.settle(); return true;
  }
  // a big one that lands at the start of their next turn, on hexes everybody can see now
  mark(h) { const a = this.who, r = a.lob.blast; a.marked = h; this.marks = this.marks.filter((m) => m.i !== a.i); this.marks.push({ i: a.i, at: h, r }); a.ap -= a.lob.ap; this.say('mark', { i: a.i, at: h, r }); return true; }
  drop() { const a = this.who, h = a.marked, g = a.lob; a.marked = null; this.marks = this.marks.filter((m) => m.i !== a.i); if (h == null) return; this.say('lob', { i: a.i, at: h, to: null, ok: true, type: g.type, big: true }); this.boom(h, this.roll(g.dmg), g.blast, { by: a, type: g.type, stun: g.stun }); this.settle(); }

  // ---- whose turn it is
  next() {
    for (let go = 0; go < 60 && !this.over; go++) {
      this.n++; if (this.n >= this.order.length) { this.n = 0; this.order = [...this.quickest]; } if (this.n === 0) this.turns++; if (!this.who.out && this.start(this.who)) return;
    }
  }
  // their turn begins, or goes on -> false if there is nobody left to have it
  start(a) {
    this.marks = this.marks.filter((m) => !this.all[m.i].out); this.say('turn', { i: a.i, turn: this.turns }); if (a.open) return true;
    if (a.echo) { const e = a.echo; a.echo = null; this.say('late', { i: a.i, ...this.hurt(a, e.dmg, { by: this.all[e.by], type: e.type, stun: 0.6 }) }); }
    if (a.burn && !a.out) { a.burn--; this.say('burn', { i: a.i, ...this.hurt(a, Math.min(BURN.dmg, a.hp - 1), { soft: true }) }); } if (a.venom && !a.out) { a.venom--; const n = Math.min(5, a.hp - 1); if (n > 0) { a.hp -= n; this.say('venom', { i: a.i, hp: r5(n) }); } }
    this.settle(); if (a.out || this.over) return false;
    const lost = Math.min(a.foe ? 4 : 3, Math.round(a.knock)); a.ap = Math.max(a.foe ? 1 : 3, a.apMax + (a.seen ? 0 : a.ap1 || 0) - lost); a.knock = 0; a.kept = 0; a.seen++; if (a.gun) a.gun.left = Math.min(a.gun.pool, a.gun.left + TRICKLE * (a.recharge || 1));
    if (a.down) { a.down = false; a.ap = Math.max(1, a.ap - COST.up); this.say('up', { i: a.i }); }
    if (a.flesh) { const was = [a.hp, a.armor]; a.flesh.tick(ROUND); if (!a.set && a.mend && this.turns - (a.touched ?? -9) > 1) a.armor = Math.min(a.armorMax, a.armor + a.mend); const hp = r5(a.hp - was[0]), armor = r5(a.armor - was[1]); if (hp || armor) this.say('mend', { i: a.i, hp, armor }); }
    if (lost) this.say('shaken', { i: a.i, ap: lost }); if (a.marked != null) this.drop(); if (this.over || a.out) return false; this.slowed = a.slow; a.open = true; return true;
  }
  // nothing they could still do with what they have left: no step, no blow, no shot, nothing to charge and nothing in the bag that helps
  idle(a = this.who) {
    if (a.ap < 1) return true; if (this.reach(a).size > 1 || this.g.gates.has(a.at)) return false; if (this.foes.some((t) => [false, true].some((fist) => { const o = this.odds(a, t, { fist: fist || !a.armed }); return o.ok && !o.why; })) || [...this.fuel].some((h) => { const o = this.oddsAt(h, a); return o.ok && !o.why; })) return false;
    return !(a.armed && a.gun && a.gun.left < a.gun.pool && a.ap >= COST.charge) && !(a.ap >= this.bagCost(a) && ((a.bag?.powder || a.bag?.cans) || ((a.bag?.bandage || a.bag?.filler) && (a.hp < a.hpMax || a.bad.arm || a.bad.leg))));
  }
  // one thing somebody does without being told: one of them, or one of yours
  act() { const a = this.who; if (this.over || (a === this.you && !a.out)) return null; if ((a.out || !think(this, a)) && !this.over) this.end1(); return this.take(); }
}
export const THROW = 8;
