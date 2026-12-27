// ---------------------------------------------------------------------------
// Barter. Everybody in a settlement has an inventory and a purse, and takes
// anything you own for anything they own, as long as it adds up for them.
//
//   key      what a thing is called on the table:
//              scrap | fuel | good:cans | wear:suit:hide | gear:tolltank
//              gun:second (in the hand) | auto:laser (on the bike) | bike:rat | part:belt
//              up:auto:laser   the next level, from whoever built it
//              held:bike:rat   something you traded in here before
//   row      { key, id, kind, sec, name, n, price, lvl, lock, why, gift, fuel }
//              n      how many there are    price  what one counts for, here and now
//              lock   why it cannot go on the table, in three words; why: in a sentence
//              fuel   litres they want for it instead of scrap
//   save     rpg.bag { good: n }, rpg.stalls { person: { t, scrap, d, hold } }
//              t      which delivery that was; a new one every few rides fills the
//                     shelf and the purse, and forgets scrap and d (what you changed)
//              hold   what you traded in: theirs until you want it back. A machine
//                     stands next to them in the town for as long (hub.js)
//
// What keeps it honest: nobody pays as much as they ask, not even two people in
// the same town; a purse is a purse, so a gun is swapped, not turned into a heap
// of scrap; parts are never for sale, or you could not finish a build. Only for a
// machine everybody finds the scrap: it pays what it is worth, whoever takes it.
// There is one of each machine, so a sold one is not built a second time.
// ---------------------------------------------------------------------------
import { SETTLEMENTS } from './rpg.js';
import { TOWNSFOLK, folkOf } from './townTalk.js';
import { GOODS, MARKET, localWorth } from './goods.js';
import { GEAR, DEEDS, bikePrice, deedLeft, gearPrice } from './gear.js';
import { bikeIn, getBike, BIKES } from './bikes.js';
import { BIKE_GUNS, LOST, UNIQUES, WEAPONS, bikeGunIn, bikeGunPrice, lostGunIn, lostGunPrice } from './weapons.js';
import { PARTS, missing, partDeal, partWith } from './parts.js';
import { item, owns, putOn, stock, takeOff, wearPrice, worn } from './rack.js';
import { lentTo, RECRUITS } from './faction.js';
import { toHit } from './quarry.js';

export const BAG = 24; // pieces of plain goods that fit on a motorcycle
const RESALE = 0.4, BACK = 0.6; // of the list price: what they give for your things, and what they want to part with them again
const RIDES = 4; // between deliveries
const RELIC = { pistol: 420, smg: 480, scatter: 540, rail: 680, thumper: 760 }; // nobody sells one, so somebody had to put a number on them
const TRADE = { dealer: { kinds: 6, much: 1, purse: 120, pop: 1 }, maker: { kinds: 3, much: 0.7, purse: 70, pop: 0.5 }, elder: { kinds: 3, much: 0.6, purse: 40, pop: 0.35 }, rider: { kinds: 2, much: 0.6, purse: 25, pop: 0.15 } };

const hash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const dice = (seed) => { let s = seed >>> 0; const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; r(); r(); r(); return r; };
const slotOf = (town, id) => Object.keys(TOWNSFOLK[town] || {}).find((k) => TOWNSFOLK[town][k]?.id === id) || 'elder';

// ---- what there is of it -------------------------------------------------------------
const delivery = (s, id) => Math.floor(((s.legsRidden || 0) + (hash(id) % RIDES)) / RIDES);
export const nextDelivery = (s, id) => RIDES - (((s.legsRidden || 0) + (hash(id) % RIDES)) % RIDES); // rides until then

function crate(town, id, t) { // what came with that delivery -> { goods, purse }
  const T = TRADE[slotOf(town, id)] || TRADE.rider, r = dice(hash(`${id}:${t}`)), M = MARKET[town], goods = {};
  const pool = Object.keys(GOODS).filter((g) => !M.makes.includes(g) && (!M.wants.includes(g) || r() < 0.12)), draw = (l) => l.splice(Math.floor(r() * l.length), 1)[0];
  const kinds = T === TRADE.dealer ? [...M.makes] : [M.makes[Math.floor(r() * M.makes.length)]]; while (kinds.length < T.kinds && pool.length) kinds.push(draw(pool));
  for (const g of kinds) goods[g] = Math.max(1, Math.round((22 / GOODS[g].worth) * T.much * (M.makes.includes(g) ? 1.6 : 0.8) * (0.7 + r() * 0.7)));
  return { goods, purse: Math.round((T.purse + SETTLEMENTS[town].pop * T.pop) * (0.8 + r() * 0.4)) };
}
export function shelf(s, town, id) { // -> { t, goods: { id: n }, purse, hold: { key: lvl } } as it is right now
  const t = delivery(s, id), c = crate(town, id, t), q = s.stalls?.[id], now = q?.t === t ? q : null, goods = { ...c.goods };
  for (const [g, n] of Object.entries(now?.d || {})) if (GOODS[g]) goods[g] = Math.max(0, (goods[g] || 0) + n);
  return { t, goods, purse: Math.max(0, c.purse + (now?.scrap || 0)), hold: q?.hold || {} };
}
// everybody has a weakness, and pays a little more for it
export function likes(town, id) { const l = Object.keys(GOODS).filter((g) => !MARKET[town].makes.includes(g)); return l[hash(`likes ${id}`) % l.length]; }
export const askFor = (g, town, s) => Math.ceil(localWorth(g, town) * 1.15 * (s.vouch?.[town] ? 0.92 : 1) - 1e-9);
export const payFor = (g, town, id) => Math.max(1, Math.floor(localWorth(g, town) * 0.85 * (likes(town, id) === g ? 1.15 : 1) + 1e-9));

export const bagged = (s) => Object.entries(s.bag || {}).filter(([g, n]) => GOODS[g] && n > 0);
export const bagCount = (s) => bagged(s).reduce((a, [, n]) => a + n, 0);
// who has something of yours -> { who, town } or null
export function heldBy(s, key) {
  for (const [who, q] of Object.entries(s.stalls || {})) if (q?.hold?.[key]) for (const [town, set] of Object.entries(TOWNSFOLK)) for (const p of Object.values(set)) if (p.id === who) return { who: p, town, lvl: q.hold[key] };
  return null;
}

// everything you left on somebody's shelf -> [{ key, name, lvl, who, town, price }]
export function leftWith(s) {
  const out = []; for (const q of Object.values(s.stalls || {})) for (const key of Object.keys(q?.hold || {})) if (real(key) && !out.some((x) => x.key === key)) { const h = heldBy(s, key); if (h) out.push({ ...thing(key, h.lvl), ...h, price: backPrice(key, h.lvl, h.town, s) }); }
  return out;
}
// money that is only there for the machines on the table, on top of the purse
const tinFor = (give) => Object.entries(give || {}).reduce((a, [k, n]) => a + (n > 0 && k.startsWith('bike:') ? Math.floor(listPrice(k) * RESALE) : 0), 0);
// what you leave on when the one you came on is gone: the best of these that no rider of yours is on
export const homeOn = (s, bikes) => BIKES.filter((b) => bikes.includes(b.id) && !lentTo(s, 'bike', b.id)).at(-1)?.id || null;
// somebody rides off with you: what you had left with them stays in the town, with whoever runs the place
export function handOver(s, id) {
  const hold = s.stalls?.[id]?.hold; if (!hold || !Object.keys(hold).length) return s;
  const town = Object.keys(TOWNSFOLK).find((t) => Object.values(TOWNSFOLK[t]).some((p) => p?.id === id)), to = TOWNSFOLK[town]?.elder?.id; if (!to || to === id) return s;
  return { ...s, stalls: { ...s.stalls, [id]: { ...s.stalls[id], hold: {} }, [to]: { t: delivery(s, to), scrap: 0, d: {}, ...s.stalls[to], hold: { ...s.stalls[to]?.hold, ...hold } } } };
}
const backPrice = (key, lvl, town, s) => Math.ceil(listPrice(key, lvl) * BACK * (s.vouch?.[town] ? 0.75 : 1));

// ---- what a thing is ------------------------------------------------------------------
const split = (key) => { const i = key.indexOf(':'); return i < 0 ? [key, ''] : [key.slice(0, i), key.slice(i + 1)]; };
export const SECS = [['money', null], ['part', 'PARTS'], ['bike', 'MACHINES'], ['gun', 'GUNS'], ['gear', 'FOR THE BIKE'], ['wear', 'CLOTHES'], ['good', 'GOODS'], ['keep', 'NOT FOR TRADE']];
const levels = (g, lvl) => g.price + g.more.slice(0, Math.max(0, lvl - 1)).reduce((a, b) => a + b, 0);
export function listPrice(key, lvl = 1) {
  const [kind, id] = split(key);
  if (kind === 'bike') return getBike(id).price; if (kind === 'gear') return GEAR[id].price; if (kind === 'wear') return item(id).price; if (kind === 'auto') return levels(BIKE_GUNS[id], lvl);
  if (kind === 'gun') return UNIQUES[id] ? RELIC[UNIQUES[id].base] : LOST[id] ? levels(LOST[id], lvl) : 0;
  return 0;
}
const real = (key) => { const [kind, id] = split(key); return kind === 'bike' ? BIKES.some((b) => b.id === id && b.price) : kind === 'gear' ? !!GEAR[id] : kind === 'wear' ? !!item(id)?.price : kind === 'auto' ? !!BIKE_GUNS[id] : kind === 'gun' ? !!(UNIQUES[id] || LOST[id]) : false; };
function thing(key, lvl = 1) {
  const [kind, id] = split(key.replace(/^up:/, '')), sec = kind === 'auto' ? 'gun' : kind;
  const name = kind === 'bike' ? getBike(id).name : kind === 'gear' ? GEAR[id].name : kind === 'wear' ? item(id).name : kind === 'part' ? PARTS[id].name : kind === 'good' ? GOODS[id].name : kind === 'auto' ? BIKE_GUNS[id].name : (UNIQUES[id] || LOST[id] || WEAPONS[id]).name;
  return { key, id, kind, sec, name, n: 1, lvl: kind === 'auto' || (kind === 'gun' && !UNIQUES[id]) ? lvl : 0 };
}
const owned = (key, s, ctx) => { const [kind, id] = split(key); return kind === 'bike' ? ctx.career.bikes.includes(id) : kind === 'gear' ? s.gear.includes(id) : kind === 'wear' ? owns(s, id) : kind === 'auto' ? !!ctx.arsenal.mounts[id] : kind === 'gun' ? !!ctx.arsenal.owned[id] : !!s.parts?.[id]; };

// ---- their side -------------------------------------------------------------------------
// ctx: { arsenal, career, style, bikeId }, what you own, wear and came on
// give: what you have put on the table so far
export function theirs(s, town, id, ctx, give = null) {
  const c = folkOf(town, id), S = shelf(s, town, id), purse = S.purse + tinFor(give), out = [], add = (key, o, lvl) => out.push({ ...thing(key, lvl), ...o }), held = (key) => !!S.hold[key];
  if (purse > 0) out.push({ key: 'scrap', id: 'scrap', kind: 'scrap', sec: 'money', name: 'SCRAP', n: purse, price: 1, lvl: 0 });
  const needs = (what) => { const l = missing(what, s).length; return l ? { lock: `NEEDS ${l} PART${l > 1 ? 'S' : ''}`, why: 'It is built to order. Bring the parts first.' } : {}; };
  const pid = partWith(id);
  if (pid && !s.parts?.[pid]) {
    const d = partDeal(pid, s), p = PARTS[pid];
    if (d.cost) add(`part:${pid}`, { price: d.cost, why: d.left ? `Or ${d.left} more ${DEEDS[p.deed[0]]}, and it costs you nothing.` : '' });
    else if (d.fuel) add(`part:${pid}`, { price: 0, fuel: d.fuel, why: `Not for scrap. It is a swap: ${d.fuel} fuel out of your tank.` });
    else if (d.open) add(`part:${pid}`, { price: 0, gift: true, why: 'You earned it. Just take it.' });
    else add(`part:${pid}`, { price: 0, lock: p.trust ? 'FOR FRIENDS ONLY' : 'EARN IT', why: p.trust ? `Only for friends of the town. Go hunting here and ${toHit(town)}, and you are one.` : `First ${d.left} more ${DEEDS[p.deed[0]]}.` });
  }
  const b = c?.ride && bikeIn(town); if (b && !heldBy(s, `bike:${b.id}`) && !owned(`bike:${b.id}`, s, ctx)) add(`bike:${b.id}`, { price: bikePrice(b, s), ...needs(b.id) });
  const g = c?.gun && bikeGunIn(town), gl = g ? ctx.arsenal.mounts[g] || 0 : 0; if (g && !held(`auto:${g}`) && gl < 3) add(gl ? `up:auto:${g}` : `auto:${g}`, { price: bikeGunPrice(g, gl, s), ...(gl ? {} : needs(g)) }, gl + 1);
  const a = c?.arm && lostGunIn(town), al = a ? ctx.arsenal.owned[a] || 0 : 0; if (a && !held(`gun:${a}`) && al < 3) add(al ? `up:gun:${a}` : `gun:${a}`, { price: lostGunPrice(a, al, s), ...(al ? {} : needs(a)) }, al + 1);
  if (c?.gear && !held(`gear:${c.gear}`) && !s.gear.includes(c.gear)) { const left = deedLeft(c.gear, s), d = GEAR[c.gear].deed; add(`gear:${c.gear}`, { price: gearPrice(c.gear, s), ...(left ? { lock: `${d[1] - left}/${d[1]} ${DEEDS[d[0]].toUpperCase()}`, why: `They want to see ${d[1]} ${DEEDS[d[0]]} first. You have ${d[1] - left}.` } : {}) }); }
  if (TOWNSFOLK[town]?.dealer?.id === id) for (const q of stock(town)) if (!owns(s, q.id) && !held(`wear:${q.id}`)) add(`wear:${q.id}`, { price: wearPrice(q, town, s) });
  for (const [key, lvl] of Object.entries(S.hold)) if (real(key)) out.push({ ...thing(key, lvl), key: `held:${key}`, held: true, price: backPrice(key, lvl, town, s), ...(owned(key, s, ctx) ? { lock: 'YOU HAVE ONE', why: 'This one was yours. You have another one now.' } : { why: 'It was yours. They would like to keep it.' }) });
  for (const [k, n] of Object.entries(S.goods)) if (n > 0) add(`good:${k}`, { n, price: askFor(k, town, s) });
  return order(out);
}

// ---- your side ----------------------------------------------------------------------------
export function yours(s, town, id, ctx) {
  const out = [], a = ctx.arsenal, add = (key, o = {}, lvl) => out.push({ ...thing(key, lvl), price: Math.floor(listPrice(key, lvl) * RESALE), ...o, ...(o.lock ? { sec: 'keep', price: 0 } : {}) });
  if (s.scrap > 0) out.push({ key: 'scrap', id: 'scrap', kind: 'scrap', sec: 'money', name: 'SCRAP', n: s.scrap, price: 1, lvl: 0 });
  const pid = partWith(id), want = pid && !s.parts?.[pid] ? partDeal(pid, s).fuel : 0; if (want && s.fuel > 0) out.push({ key: 'fuel', id: 'fuel', kind: 'fuel', sec: 'money', name: 'FUEL', n: s.fuel, price: 0, lvl: 0 });
  for (const [k, n] of bagged(s)) add(`good:${k}`, { n, price: payFor(k, town, id) });
  const lent = (slot, x) => { const n = lentTo(s, slot, x); return n ? { lock: `WITH ${n}`, why: 'You lent it out. Take it back in the ledger first.' } : null; };
  for (const x of ctx.career.bikes) { const b = BIKES.find((q) => q.id === x); if (b) add(`bike:${x}`, !b.price ? { lock: 'NOBODY WANTS IT', why: 'Everybody out here started on one of these.', under: x === ctx.bikeId } : x !== ctx.bikeId ? lent('bike', x) || {} : homeOn(s, ctx.career.bikes.filter((q) => q !== x)) ? { under: true } : { lock: 'YOU CAME ON IT', why: 'Your riders have all the others, and it is a long walk home.', under: true }); }
  for (const x of Object.keys(a.owned)) if (a.owned[x]) { if (UNIQUES[x] || LOST[x]) add(`gun:${x}`, lent('gun', x) || {}, a.owned[x]); else if (WEAPONS[x]) add(`gun:${x}`, { lock: 'GARAGE ISSUE', why: 'It came out of the garage, for points. Nobody in the wasteland pays for those.' }, a.owned[x]); }
  for (const x of Object.keys(a.mounts)) if (a.mounts[x] && BIKE_GUNS[x]) add(`auto:${x}`, lent('mount', x) || {}, Math.min(3, a.mounts[x]));
  for (const x of s.gear) if (GEAR[x]) add(`gear:${x}`);
  for (const x of s.wear || []) if (item(x)?.price) { const m = (s.crew || []).find((q) => worn(q.dress).includes(x)); add(`wear:${x}`, m && RECRUITS[m.id] ? { lock: `ON ${RECRUITS[m.id].name}`, why: 'One of your riders has it on. Change them in the garage first.' } : {}); }
  for (const x of Object.keys(PARTS)) if (s.parts?.[x] && !built(PARTS[x].for, s, ctx)) add(`part:${x}`, { lock: 'SOMEBODY NEEDS IT', why: 'It goes into something you want to have. You will be glad you kept it.' });
  return order(out);
}
const built = (what, s, ctx) => ctx.career.bikes.includes(what) || !!ctx.arsenal.mounts[what] || !!ctx.arsenal.owned[what] || !!heldBy(s, `bike:${what}`); // a machine you sold is built all the same
function order(rows) { const at = (r) => SECS.findIndex((q) => q[0] === r.sec); return rows.map((r, i) => [r, i]).sort((x, y) => at(x[0]) - at(y[0]) || (x[0].sec === 'good' ? y[0].price - x[0].price : 0) || x[1] - y[1]).map(([r]) => r); }

// ---- the table -----------------------------------------------------------------------------
// give, take: { key: n }. what: rows by key, both sides, as they are now
export function weigh(give, take, mine, their) {
  const sum = (t, rows) => Object.entries(t).reduce((a, [k, n]) => a + n * (rows.find((r) => r.key === k)?.price || 0), 0);
  return { give: sum(give, mine), take: sum(take, their), fuel: Object.keys(take).reduce((a, k) => a + (their.find((r) => r.key === k)?.fuel || 0), 0) };
}
// the scrap that makes both halves worth the same -> new { give, take }, and how much is missing if it does not reach
export function even(give, take, mine, their) {
  const g = { ...give }, t = { ...take }; delete g.scrap; delete t.scrap; const has = (rows, k = 'scrap') => rows.find((r) => r.key === k)?.n || 0;
  const w = weigh(g, t, mine, their), d = w.take - w.give; if (w.fuel) g.fuel = Math.min(w.fuel, has(mine, 'fuel')); else delete g.fuel; if (!g.fuel) delete g.fuel;
  if (d > 0 && has(mine)) g.scrap = Math.min(d, has(mine)); if (d < 0 && has(their)) t.scrap = Math.min(-d, has(their));
  return { give: g, take: t, short: Math.max(0, d - (g.scrap || 0)), over: Math.max(0, -d - (t.scrap || 0)) };
}

// Shake on it. Changes nothing itself -> { ok, why, by } or { ok, rpg, arsenal, career, style, got, gone, ride }
//   why: empty | short (by) | fuel (by) | bag (by) | both | gone | locked | walk
//   ride: the machine you leave on
export function strike(s, town, id, give, take, ctx) {
  const mine = yours(s, town, id, ctx), their = theirs(s, town, id, ctx, give), no = (why, by = 0) => ({ ok: false, why, by });
  const clean = (t) => Object.entries(t).filter(([, n]) => n > 0), G = clean(give), T = clean(take); if (!G.length && !T.length) return no('empty');
  for (const [list, rows] of [[G, mine], [T, their]]) for (const [k, n] of list) { const r = rows.find((q) => q.key === k); if (!r || !Number.isInteger(n) || n > r.n) return no('gone'); if (r.lock) return no('locked'); }
  if (G.some(([k]) => take[`up:${k}`])) return no('both'); // to be made better and handed over at once
  const w = weigh(give, take, mine, their), fuel = give.fuel || 0; if (fuel < w.fuel) return no('fuel', w.fuel - fuel); if (w.give < w.take) return no('short', w.take - w.give);
  const goods = (l) => l.filter(([k]) => k.startsWith('good:')).reduce((a, [, n]) => a + n, 0), full = bagCount(s) - goods(G) + goods(T) - Math.max(BAG, bagCount(s)); if (full > 0) return no('bag', full);

  const S = shelf(s, town, id), old = s.stalls?.[id], stall = { t: S.t, scrap: old?.t === S.t ? old.scrap || 0 : 0, d: { ...(old?.t === S.t ? old.d : null) }, hold: { ...S.hold } };
  const n = { ...s, bag: { ...s.bag }, parts: { ...s.parts }, gear: [...s.gear], wear: [...(s.wear || [])], met: { ...s.met, [id]: 1 } }, a = { ...ctx.arsenal, owned: { ...ctx.arsenal.owned }, mounts: { ...ctx.arsenal.mounts } }, career = { ...ctx.career, bikes: [...ctx.career.bikes] };
  let style = { ...ctx.style }; const got = [], gone = [];
  for (const [k, q] of G) {
    const [kind, x] = split(k), row = mine.find((r) => r.key === k); gone.push({ ...row, n: q });
    if (kind === 'scrap') { n.scrap -= q; stall.scrap += q; } else if (kind === 'fuel') n.fuel -= w.fuel; // whatever else is on the table goes back in the tank
    else if (kind === 'good') { n.bag[x] -= q; if (n.bag[x] <= 0) delete n.bag[x]; stall.d[x] = (stall.d[x] || 0) + q; }
    else {
      stall.hold[k] = row.lvl || 1;
      if (kind === 'bike') { career.bikes = career.bikes.filter((b) => b !== x); if (n.crew?.some((m) => m.bike === x)) n.crew = n.crew.map((m) => (m.bike === x ? { ...m, bike: null } : m)); }
      else if (kind === 'gun') { delete a.owned[x]; if (a.equipped === x) a.equipped = 'pistol'; }
      else if (kind === 'auto') { delete a.mounts[x]; if (a.mount === x) a.mount = null; }
      else if (kind === 'gear') { n.gear = n.gear.filter((q2) => q2 !== x); n.fuelMax -= GEAR[x].tank || 0; n.fuel = Math.min(n.fuel, n.fuelMax); }
      else if (kind === 'wear') { n.wear = n.wear.filter((q2) => q2 !== x); if (worn(style).includes(x)) style = takeOff(style, item(x).slot); }
    }
  }
  for (const [k0, q] of T) {
    const row = their.find((r) => r.key === k0), held = k0.startsWith('held:'), k = k0.replace(/^(held|up):/, ''), [kind, x] = split(k); got.push({ ...row, n: q });
    if (kind === 'scrap') { n.scrap += q; stall.scrap -= Math.max(0, q - tinFor(give)); } else if (kind === 'good') { n.bag[x] = (n.bag[x] || 0) + q; stall.d[x] = (stall.d[x] || 0) - q; }
    else {
      if (held) delete stall.hold[k];
      if (kind === 'part') n.parts[x] = 1; else if (kind === 'bike') { if (!career.bikes.includes(x)) career.bikes.push(x); }
      else if (kind === 'gun') { const had = a.owned[x]; a.owned[x] = held ? row.lvl || 1 : (had || 0) + 1; if (!had) a.equipped = x; }
      else if (kind === 'auto') { const had = a.mounts[x]; a.mounts[x] = held ? row.lvl : (had || 0) + 1; if (!had) a.mount = x; }
      else if (kind === 'gear') { n.gear.push(x); n.fuelMax += GEAR[x].tank || 0; }
      else if (kind === 'wear') { n.wear.push(x); style = putOn(style, x); } // paid for, and you keep it on
    }
  }
  let ride = got.filter((q) => q.kind === 'bike').at(-1)?.id || ctx.bikeId; if (ride && !career.bikes.includes(ride)) ride = homeOn(n, career.bikes); if (ctx.bikeId && !ride) return no('walk');
  n.stalls = { ...s.stalls, [id]: stall };
  return { ok: true, rpg: n, arsenal: a, career, style, got, gone, ride };
}

// ---- where a thing is worth carrying: only towns where you have talked to somebody -----------------
export function market(g, s) {
  const seen = Object.keys(MARKET).filter((t) => Object.values(TOWNSFOLK[t]).some((p) => s.met?.[p.id]));
  return { cheap: seen.filter((t) => MARKET[t].makes.includes(g)), dear: seen.filter((t) => MARKET[t].wants.includes(g)) };
}

// ---- what they say -----------------------------------------------------------------------------
const pick = (l, seed) => l[hash(seed) % l.length];
const LINES = {
  hello: ['Look with your eyes first. Then with your purse.', 'Everything here is for something. Nothing here is for nothing.', 'Put it on the table and we will see.', 'I take most things. I have regretted most things.', 'Fair is fair. I decide what fair is.', 'Take your time. It is not for sale, the rest is.', 'If it is broken, I will notice. If mine is broken, so will you.', 'Go on. Surprise me.', 'My mother traded here, and her mother. Neither of them gave change.', 'What I have is what you see. What I want is what you hide.'],
  deal: ['Done. No take-backs, only trade-backs.', 'Pleasure. Mostly mine.', 'Good. We both think we won.', 'Deal. Do not look at me like that.', 'That will do. That will do nicely.', 'Shake on it. Other hand, that one is oily.', 'Sold. It will miss you, or you will miss it.'],
  gift: ['For me? People will talk.', 'You want nothing for it? Now I am worried.', 'I will remember this. I will not write it down, but I will remember it.'],
  take: ['Yours. Look after it better than I did.', 'Go on, take it. You earned it.'],
  fuelswap: ['There. My tank, your problem.', 'Smells like a fair swap.'],
  empty: ['You have put nothing on the table. I have a lot of that already.', 'We are trading air now?'],
  short: ['No. That does not add up for me.', 'My arithmetic is slow, but it always gets there. No.', 'You are close. Close is what I tell my creditors.', 'I would have to explain that to somebody. No.', 'Put a little more down and I will stop frowning.'],
  far: ['Is this a joke? I like jokes. This one is not for sale either.', 'That would not buy the dust off it.', 'No. And I will be telling people about this.'],
  fuel: ['I do not want your scrap for that. I want what is in your tank.'],
  bag: ['And where will you put it? Your bags are full.'],
  both: ['Do you want it better, or do you want it gone? Pick one.'],
  walk: ['And then you walk home? I could not watch that. Keep one.', 'All of them? No. I am not carrying you back.'],
  sold: ['It can stand right here. You know where to find it.', 'I will look after it. I will not wash it, but I will look after it.', 'Leave it there. If you miss it, come back with scrap.', 'It stays where you can see it. That way we both know who has it.'],
  over: ['You are giving me too much, and I have no more scrap for change. Take something else off the shelf.'],
  gone: ['That is not there any more.'], locked: ['Not that one.'],
};
export const line = (kind, seed = '') => pick(LINES[kind] || LINES.hello, `${kind}${seed}`);
