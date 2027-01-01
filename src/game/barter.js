// ---------------------------------------------------------------------------
// Barter. Everybody in a settlement has an inventory and a purse, and takes
// anything you own for anything they own, as long as it adds up for them.
//
//   key      what a thing is called on the table:
//              scrap | fuel | good:cans | wear:suit:hide | gear:tolltank
//              gun:second (in the hand) | melee:spear (for fights on foot) | auto:laser (on the bike) | bike:rat | part:belt
//              up:auto:laser   the next level: any dealer, for anything that shoots, or whoever built it, for less if you are friends
//              held:bike:rat   something you traded in here before
//   row      { key, id, kind, sec, name, n, price, lvl, lock, why, gift, fuel }
//              n      how many there are    price  what one counts for, here and now
//              lock   why it cannot go on the table, in three words; why: in a sentence
//              fuel   litres they want for it instead of scrap
//              have   yours: how many you own, with your riders' ones. to: the level it
//                     will be once it is with the others you have
//   save     rpg.bag { good: n }, rpg.stalls { person: { t, scrap, d, hold } }
//              t      which delivery that was; a new one every few rides fills the
//                     shelf and the purse, and forgets scrap and d (what you changed)
//              hold   what you traded in: theirs until you want it back, key -> level,
//                     or a list of levels when they have several. A machine stands
//                     next to them in the town for as long (hub.js)
//
// What keeps it honest: nobody pays as much as they ask, not even two people in
// the same town; a purse is a purse, so a gun is swapped, not turned into a heap
// of scrap; parts are never for sale, or you could not finish a build. Only for a
// machine everybody finds the scrap: it pays what it is worth, whoever takes it.
// Whoever builds a machine builds one, so a sold one is not built a second time.
// More of the same only come out of the machine in Tomorrow (copy.js), which asks
// more than any of these people pay, so nothing here turns copies into money.
// ---------------------------------------------------------------------------
import { SETTLEMENTS } from './rpg.js';
import { TOWNSFOLK, folkOf } from './townTalk.js';
import { GOODS, MARKET, PLAIN, careIn, localWorth } from './goods.js';
import { GEAR, DEEDS, bikePrice, deedLeft, gearPrice } from './gear.js';
import { offers, getBike, BIKES } from './bikes.js';
import { bikeCount } from './career.js';
import { BIKE_GUNS, LOST, UNIQUES, WEAPONS, betterPrice, bikeGunIn, bikeGunPrice, factoryPrice, gunCount, handGun, isSpare, loadArsenal, lostGunIn, lostGunPrice, lvlOf, sells, sparesOf, upgradeCost, withSpares } from './weapons.js';
import { PARTS, missing, partDeal, partWith } from './parts.js';
import { SECTIONS, item, owns, putOn, stock, takeOff, wearPrice, worn } from './rack.js';
import { lentCount, lentTo, RECRUITS } from './faction.js';
import { howTrust } from './quarry.js';
import { perkRoom } from './perks.js';
import { MELEE, SOLD, blowsIn, hasBlow, meleePrice, meleeWorth, metalOf, used } from './melee.js';

export const BAG = 24; // pieces of plain goods that fit on a motorcycle
export const bagSize = (s) => (s?.gear || []).reduce((n, id) => n + (GEAR[id]?.room || 0), BAG + perkRoom(s)); // and what else you have to put them in
const RESALE = 0.4, BACK = 0.6; // of the list price: what they give for your things, and what they want to part with them again
const RIDES = 4; // between deliveries
const RELIC = { pistol: 420, smg: 480, scatter: 540, rail: 680, thumper: 760, gear: 440, suit: 780, helmet: 420, shoulders: 400 }; // nobody sells one, so somebody had to put a number on them
const ANOTHER = 0.1, BACK2 = 0.16; // and of a relic there is a second one of: the same two, whatever level it is. Relics are for using them, not for a living
const TRADE = { dealer: { kinds: 6, much: 1, purse: 120, pop: 1 }, maker: { kinds: 3, much: 0.7, purse: 70, pop: 0.5 }, elder: { kinds: 3, much: 0.6, purse: 40, pop: 0.35 }, rider: { kinds: 2, much: 0.6, purse: 25, pop: 0.15 }, healer: { kinds: 2, much: 0.5, purse: 40, pop: 0.3 } };

const hash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const dice = (seed) => { let s = seed >>> 0; const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; r(); r(); r(); return r; };
const slotOf = (town, id) => Object.keys(TOWNSFOLK[town] || {}).find((k) => TOWNSFOLK[town][k]?.id === id) || 'elder';

// ---- what there is of it -------------------------------------------------------------
const delivery = (s, id) => Math.floor(((s.legsRidden || 0) + (hash(id) % RIDES)) / RIDES);
export const nextDelivery = (s, id) => RIDES - (((s.legsRidden || 0) + (hash(id) % RIDES)) % RIDES); // rides until then

function crate(town, id, t) { // what came with that delivery -> { goods, purse }
  const T = TRADE[slotOf(town, id)] || TRADE.rider, r = dice(hash(`${id}:${t}`)), M = MARKET[town], goods = {};
  const pool = PLAIN.filter((g) => !M.makes.includes(g) && (!M.wants.includes(g) || r() < 0.12)), draw = (l) => l.splice(Math.floor(r() * l.length), 1)[0];
  const kinds = T === TRADE.dealer ? [...M.makes] : [M.makes[Math.floor(r() * M.makes.length)]]; while (kinds.length < T.kinds && pool.length) kinds.push(draw(pool));
  for (const g of kinds) goods[g] = Math.max(1, Math.round((22 / GOODS[g].worth) * T.much * (M.makes.includes(g) ? 1.6 : 0.8) * (0.7 + r() * 0.7)));
  Object.assign(goods, careIn(slotOf(town, id), dice(hash(`care ${id}:${t}`)))); // and what heals you
  return { goods, purse: Math.round((T.purse + SETTLEMENTS[town].pop * T.pop) * (0.8 + r() * 0.4)) };
}
export function shelf(s, town, id) { // -> { t, goods: { id: n }, purse, hold: { key: lvl } } as it is right now
  const t = delivery(s, id), c = crate(town, id, t), q = s.stalls?.[id], now = q?.t === t ? q : null, goods = { ...c.goods };
  for (const [g, n] of Object.entries(now?.d || {})) if (GOODS[g]) goods[g] = Math.max(0, (goods[g] || 0) + n);
  return { t, goods, purse: Math.max(0, c.purse + (now?.scrap || 0)), hold: q?.hold || {} };
}
// everybody has a weakness, and pays a little more for it
export function likes(town, id) { const l = PLAIN.filter((g) => !MARKET[town].makes.includes(g)); return l[hash(`likes ${id}`) % l.length]; }
export const askFor = (g, town, s) => Math.ceil(localWorth(g, town) * 1.15 * (s.vouch?.[town] ? 0.92 : 1) - 1e-9);
export const payFor = (g, town, id) => Math.max(1, Math.floor(localWorth(g, town) * 0.85 * (likes(town, id) === g ? 1.15 : 1) + 1e-9));

export const bagged = (s) => Object.entries(s.bag || {}).filter(([g, n]) => GOODS[g] && n > 0);
// a spare gun rides in the same bags, unless one of your riders has it. What you shoot with yourself hangs on you and takes no room
export const BULK = { pistol: 2, smg: 3, scatter: 4, rail: 5, thumper: 6 };
export const places = (key) => BULK[key.replace(/^(held:)?spare:/, '')] || 1;
export const loose = (s, a = loadArsenal()) => Object.keys(a.spare || {}).map((x) => [x, sparesOf(x, a).length - lentCount(s, 'gun', `spare:${x}`)]).filter(([x, n]) => BULK[x] && n > 0); // [[id, how many of them are in your bags]]
export const ironRoom = (s, a) => loose(s, a).reduce((t, [x, n]) => t + n * BULK[x], 0);
export const bagCount = (s, a) => bagged(s).reduce((t, [, n]) => t + n, 0) + ironRoom(s, a);
// the levels of what somebody has on the shelf for one key, best first
const levelsOf = (v) => (Array.isArray(v) ? v : v ? [v] : []).map(lvlOf).sort((a, b) => b - a);
const onShelf = (l) => (l.length > 1 ? l : l[0]); // one of a thing is written down as it always was
const homeOf = (who) => { for (const [town, set] of Object.entries(TOWNSFOLK)) for (const p of Object.values(set)) if (p.id === who) return { who: p, town }; return null; };
// who has something of yours -> { who, town, lvl, n } or null
export function heldBy(s, key) {
  for (const [who, q] of Object.entries(s.stalls || {})) { const l = levelsOf(q?.hold?.[key]), h = l.length && homeOf(who); if (h) return { ...h, lvl: l[0], n: l.length }; }
  return null;
}

// everything you left on somebody's shelf -> [{ key, name, lvl, n, who, town, price }], price for one
export function leftWith(s, ctx = null) {
  const out = []; for (const [who, q] of Object.entries(s.stalls || {})) { const h = homeOf(who); if (h) for (const [key, v] of Object.entries(q?.hold || {})) { const l = levelsOf(v); if (l.length && real(key)) out.push({ ...thing(key, l[0]), ...h, n: l.length, price: backPrice(key, l[0], h.town, s, ctx) + alike(key, l[0], ctx).extra }); } }
  return out;
}
// money that is only there for the machines on the table, on top of the purse
const tinFor = (give) => Object.entries(give || {}).reduce((a, [k, n]) => a + (n > 0 && k.startsWith('bike:') ? Math.floor(listPrice(k) * RESALE) * n : 0), 0);
// what you leave on when the one you came on is gone: the best of these that is not under a rider of yours. many: how many there are of each
export const homeOn = (s, bikes, many = {}) => BIKES.filter((b) => bikes.includes(b.id) && (many[b.id] ?? 1) > lentCount(s, 'bike', b.id)).at(-1)?.id || null;
export function rideHome(s, ctx, give = {}) { // with the one under you gone as well as what is on the table: another of the same, or the best of the rest
  const own = ctx.career.bikes, many = Object.fromEntries(own.map((id) => [id, bikeCount(id, ctx.career) - Math.max(give[`bike:${id}`] || 0, id === ctx.bikeId ? 1 : 0)]));
  return many[ctx.bikeId] > lentCount(s, 'bike', ctx.bikeId) ? ctx.bikeId : homeOn(s, own, many);
}
// somebody rides off with you: what you had left with them stays in the town, with whoever runs the place
export function handOver(s, id) {
  const hold = s.stalls?.[id]?.hold; if (!hold || !Object.keys(hold).length) return s;
  const town = Object.keys(TOWNSFOLK).find((t) => Object.values(TOWNSFOLK[t]).some((p) => p?.id === id)), to = TOWNSFOLK[town]?.elder?.id; if (!to || to === id) return s;
  const all = { ...s.stalls[to]?.hold }; for (const [k, v] of Object.entries(hold)) all[k] = all[k] && (several(k) || isSpare(k)) ? onShelf([...levelsOf(all[k]), ...levelsOf(v)]) : v;
  return { ...s, stalls: { ...s.stalls, [id]: { ...s.stalls[id], hold: {} }, [to]: { t: delivery(s, to), scrap: 0, d: {}, ...s.stalls[to], hold: all } } };
}
// a relic gun, and there is more than one of it: yours and what stands on the shelves
const another = (key, s, ctx) => { const [kind, id] = split(key); return kind === 'gun' && !!UNIQUES[id] && (ctx ? count(key, ctx) : 0) + (heldBy(s, key)?.n || 0) > 1; };
const sellPrice = (key, lvl, s, ctx) => Math.floor(another(key, s, ctx) ? listPrice(key) * ANOTHER : listPrice(key, lvl) * RESALE);
const backPrice = (key, lvl, town, s, ctx) => Math.ceil((another(key, s, ctx) ? listPrice(key) * BACK2 : listPrice(key, lvl) * BACK) * (s.vouch?.[town] ? 0.75 : 1));

// ---- what a thing is ------------------------------------------------------------------
const split = (key) => { const i = key.indexOf(':'); return i < 0 ? [key, ''] : [key.slice(0, i), key.slice(i + 1)]; };
export const SECS = [['money', null], ['part', 'PARTS'], ['bike', 'BIKES'], ['gun', 'GUNS'], ['melee', 'MELEE WEAPONS'], ['up', 'UPGRADES FOR YOUR WEAPONS'], ['gear', 'GEAR FOR THE BIKE'], ['wear', 'CLOTHES'], ['good', 'GOODS'], ['keep', 'NOT FOR TRADE']];
const several = (key) => ['bike', 'auto', 'gun'].includes(split(key)[0]); // there can be more than one of it
// a gun out of the factory that somebody has fought with already. Half of the people on the road carry one, so it is not worth much
const USED = 0.05, usedPrice = (id, lvl) => { let sum = Math.max(160, WEAPONS[id].price); for (let l = 1; l < lvl; l++) sum += upgradeCost(id, l); return Math.round(sum * USED); };
export const spareWorth = (id, lvl = 1) => Math.floor(usedPrice(id, lvl) * RESALE);
const levels = (g, lvl, one = g.price) => one + g.more.slice(0, Math.max(0, lvl - 1)).reduce((a, b) => a + b, 0);
export function listPrice(key, lvl = 1) {
  const [kind, id] = split(key); if (kind === 'spare') return usedPrice(id, lvl);
  if (kind === 'bike') return getBike(id).price; if (kind === 'gear') return GEAR[id].price || RELIC.gear; if (kind === 'wear') return item(id).price || (item(id).from ? RELIC[item(id).slot] : 0); if (kind === 'auto') return levels(BIKE_GUNS[id], lvl);
  if (kind === 'melee') return meleeWorth(id, lvl);
  if (kind === 'gun') return UNIQUES[id] ? levels(UNIQUES[id], lvl, RELIC[UNIQUES[id].base]) : LOST[id] ? levels(LOST[id], lvl) : 0;
  return 0;
}
const real = (key) => { const [kind, id] = split(key); return kind === 'spare' ? isSpare(key) : kind === 'bike' ? BIKES.some((b) => b.id === id && b.price) : kind === 'gear' ? !!GEAR[id] : kind === 'wear' ? !!(item(id)?.price || item(id)?.from) : kind === 'auto' ? !!BIKE_GUNS[id] : kind === 'gun' ? !!(UNIQUES[id] || LOST[id]) : kind === 'melee' ? SOLD.includes(id) : false; };
function thing(key, lvl = 1) {
  const [kind, id] = split(key.replace(/^up:/, '').replace(/^spare:/, 'gun:')), sec = key.startsWith('up:') ? 'up' : kind === 'auto' ? 'gun' : kind;
  const name = kind === 'bike' ? getBike(id).name : kind === 'gear' ? GEAR[id].name : kind === 'wear' ? item(id).name : kind === 'part' ? PARTS[id].name : kind === 'good' ? GOODS[id].name : kind === 'auto' ? BIKE_GUNS[id].name : kind === 'melee' ? MELEE[id].name : handGun(id).name;
  return { key, id, kind, sec, name, n: 1, lvl: ['auto', 'gun', 'melee'].includes(kind) ? lvl : 0 };
}
const owned = (key, s, ctx) => { const [kind, id] = split(key); return kind === 'bike' ? ctx.career.bikes.includes(id) : kind === 'gear' ? s.gear.includes(id) : kind === 'wear' ? owns(s, id) : kind === 'auto' ? !!ctx.arsenal.mounts[id] : kind === 'gun' ? !!ctx.arsenal.owned[id] : kind === 'melee' ? hasBlow(ctx.arsenal, id) : !!s.parts?.[id]; };
const count = (key, ctx) => (split(key)[0] === 'bike' ? bikeCount(split(key)[1], ctx.career) : gunCount(key, ctx.arsenal));
// All of a kind are one level. So whatever comes back to the others is brought up to
// them, or they to it, and the work is in the price -> { to: level, extra: scrap }
function alike(key, lvl, ctx) {
  const n = ctx && several(key) && !key.startsWith('bike:') ? count(key, ctx) : 0, [kind, id] = split(key), have = n ? (kind === 'auto' ? ctx.arsenal.mounts : ctx.arsenal.owned)[id] : lvl, to = Math.max(have, lvl);
  return { to, extra: n * (listPrice(key, to) - listPrice(key, have)) + listPrice(key, to) - listPrice(key, lvl) };
}

// every weapon of yours that can still get better -> [[key, level]]: in your hand, on your bike, with your riders, then the rest, the cheapest first. What you hit with comes last
function shooting(s, { arsenal: a }) {
  const at = (key) => { const [kind, x] = split(key); return kind === 'melee' ? (a.blow === x ? 4 : 5) : kind === 'gun' ? (a.equipped === x ? 0 : lentCount(s, 'gun', x) ? 2 : 3) : a.mount === x ? 1 : lentCount(s, 'mount', x) ? 2 : 3; };
  const all = [...Object.entries(a.owned).filter(([x]) => handGun(x)).map(([x, l]) => [`gun:${x}`, l]), ...Object.entries(a.mounts).filter(([x]) => BIKE_GUNS[x]).map(([x, l]) => [`auto:${x}`, l]), ...Object.entries(a.melee || {}).filter(([x]) => real(`melee:${x}`)).map(([x, l]) => [`melee:${x}`, l])];
  return all.filter(([, l]) => l > 0).map(([k, l]) => [k, lvlOf(l)]).filter(([, l]) => l < 3).sort((x, y) => at(x[0]) - at(y[0]) || betterPrice(...x) - betterPrice(...y));
}
// the spare guns your riders have: the best of each kind that can still get better -> [[id, level, whose]]
const spareWork = (s, a) => Object.keys(a.spare || {}).map((x) => { const l = sparesOf(x, a), out = lentCount(s, 'gun', `spare:${x}`), i = l.slice(0, out).findIndex((v) => v < 3); return i < 0 ? null : [x, l[i], lentTo(s, 'gun', `spare:${x}`, i + 1)]; }).filter(Boolean);
const capped = (name) => name.toLowerCase().replace(/(^|[ -])\p{L}/gu, (c) => c.toUpperCase());
const place = (town) => SETTLEMENTS[town].name.toLowerCase().replace(/(^|[ -])\p{L}/gu, (c) => c.toUpperCase());

// ---- their side -------------------------------------------------------------------------
// ctx: { arsenal, career, style, bikeId }, what you own, wear and came on
// give: what you have put on the table so far
export function theirs(s, town, id, ctx, give = null) {
  const c = folkOf(town, id), S = shelf(s, town, id), purse = S.purse + tinFor(give), out = [], add = (key, o, lvl) => out.push({ ...thing(key, lvl), ...o }), held = (key) => !!S.hold[key];
  if (purse > 0) out.push({ key: 'scrap', id: 'scrap', kind: 'scrap', sec: 'money', name: 'RIVETS', n: purse, price: 1, lvl: 0 });
  const needs = (what) => { const l = missing(what, s).length; return l ? { lock: `NEEDS ${l} PART${l > 1 ? 'S' : ''}`, why: 'It is built to order, so you have to bring the parts first.' } : {}; };
  const pid = partWith(id);
  if (pid && !s.parts?.[pid]) {
    const d = partDeal(pid, s), p = PARTS[pid];
    if (d.cost) add(`part:${pid}`, { price: d.cost, why: d.left ? `It costs you nothing after ${d.left} more ${DEEDS[p.deed[0]]}.` : '' });
    else if (d.fuel) add(`part:${pid}`, { price: 0, fuel: d.fuel, why: `They do not want rivets for it. They want ${d.fuel} fuel out of your tank.` });
    else if (d.open) add(`part:${pid}`, { price: 0, gift: true, why: 'You have earned it, so it costs you nothing.' });
    else add(`part:${pid}`, { price: 0, lock: p.trust ? 'THEY DO NOT TRUST YOU' : 'EARN IT FIRST', why: p.trust ? `The town has to trust you first. To earn its trust, ${howTrust(town, 'here')}.` : `You still need ${d.left} more ${DEEDS[p.deed[0]]}.` });
  }
  for (const [b] of offers(c, town)) if (!heldBy(s, `bike:${b.id}`) && !owned(`bike:${b.id}`, s, ctx)) add(`bike:${b.id}`, { price: bikePrice(b, s), ...needs(b.id) });
  const deals = TOWNSFOLK[town]?.dealer?.id === id, g = c?.gun && bikeGunIn(town), a = c?.arm && lostGunIn(town), builds = [g && `auto:${g}`, a && `gun:${a}`];
  if (g && !ctx.arsenal.mounts[g] && !held(`auto:${g}`)) add(`auto:${g}`, { price: bikeGunPrice(g, 0, s), ...needs(g) }, 1);
  if (a && !ctx.arsenal.owned[a] && !held(`gun:${a}`)) add(`gun:${a}`, { price: lostGunPrice(a, 0, s), ...needs(a) }, 1);
  for (const [key, lvl] of shooting(s, ctx)) { // whoever built it makes it better, and so does every dealer, whatever it is
    const n = count(key, ctx), own = builds.includes(key), price = own || deals ? betterPrice(key, lvl, n, own ? s : null) : null; if (price == null) continue;
    const from = !own && (BIKE_GUNS[split(key)[1]] || LOST[split(key)[1]])?.town, less = from && s.vouch?.[from] ? betterPrice(key, lvl, n, s) : price;
    add(`up:${key}`, { price, why: [n > 1 ? `You have ${n} of them. All ${n} get better, and this price covers all of them.` : '', less < price ? `In ${place(from)}, where it was built, it costs ${less}, because the town trusts you.` : ''].filter(Boolean).join(' ') }, lvl + 1);
  }
  if (deals) for (const [x, lvl, who] of spareWork(s, ctx.arsenal)) add(`up:spare:${x}`, { name: `${who}’S ${handGun(x).name}`, price: betterPrice(`gun:${x}`, lvl, 1), why: `This is the spare one that ${capped(who)} uses. Yours stays as it is.` }, lvl + 1);
  if (c?.gear && !held(`gear:${c.gear}`) && !s.gear.includes(c.gear)) { const left = deedLeft(c.gear, s), d = GEAR[c.gear].deed; add(`gear:${c.gear}`, { price: gearPrice(c.gear, s), ...(left ? { lock: `${d[1] - left}/${d[1]} ${DEEDS[d[0]].toUpperCase()}`, why: `They only sell it after ${d[1]} ${DEEDS[d[0]]}. You have ${d[1] - left}.` } : {}) }); }
  if (deals) for (const x of Object.keys(WEAPONS)) if (!ctx.arsenal.owned[x] && sells(town, x)) add(`gun:${x}`, { price: factoryPrice(x, 0) }, 1); // the five that come out of a factory: the same price wherever they are sold, for friends too
  if (deals) for (const x of blowsIn(town)) if (!hasBlow(ctx.arsenal, x) && !held(`melee:${x}`)) add(`melee:${x}`, { price: Math.round(meleePrice(x) * (s.vouch?.[town] ? 0.75 : 1)) }, 1);
  if (deals) for (const q of stock(town)) if (!owns(s, q.id) && !held(`wear:${q.id}`)) add(`wear:${q.id}`, { price: wearPrice(q, town, s) });
  for (const [key, v] of Object.entries(S.hold)) {
    const l = levelsOf(v), lvl = l[0]; if (!l.length || !real(key)) continue; const have = owned(key, s, ctx), row = { ...thing(key, lvl), key: `held:${key}`, held: true, price: backPrice(key, lvl, town, s, ctx) };
    if (isSpare(key)) { const same = l.filter((x) => x === lvl).length, rest = l.length - same; out.push({ ...row, n: same, why: [same > 1 ? 'You sold them to these people, and you can buy them back.' : 'You sold it to them, and you can buy it back.', rest ? `They have ${rest} more of them, MK${l.at(-1)}.` : ''].filter(Boolean).join(' ') }); continue; }
    if (!several(key)) { out.push({ ...row, ...(have ? { lock: 'YOU HAVE ONE', why: 'This one used to be yours. You have another one now.' } : { why: 'You sold it to them, and you can buy it back.' }) }); continue; }
    const same = l.filter((x) => x === lvl).length, { to, extra } = alike(key, lvl, ctx), up = extra && to === lvl, rest = l.length - same; // the best ones first, and one at a time while they make yours better
    out.push({ ...row, n: up ? 1 : same, to, price: row.price + extra, why: [!have ? (same > 1 ? 'You sold them to these people, and you can buy them back.' : 'You sold it to them, and you can buy it back.') : up ? 'This one has a higher level than yours. All of a kind share one level, so the price also improves yours.' : extra ? `Yours are MK${to} by now, so the price includes improving this one to the same level.` : 'You sold it to them, and you still have another one like it.', rest ? `They have ${rest} more of them, MK${l.at(-1)}.` : ''].filter(Boolean).join(' ') });
  }
  for (const [k, n] of Object.entries(S.goods)) if (n > 0) add(`good:${k}`, { n, price: askFor(k, town, s) });
  return order(out);
}

// ---- your side ----------------------------------------------------------------------------
export function yours(s, town, id, ctx) {
  const out = [], a = ctx.arsenal, add = (key, o = {}, lvl) => out.push({ ...thing(key, lvl), price: sellPrice(key, lvl, s, ctx), ...o, ...(o.lock ? { sec: 'keep', price: 0 } : {}) });
  if (s.scrap > 0) out.push({ key: 'scrap', id: 'scrap', kind: 'scrap', sec: 'money', name: 'RIVETS', n: s.scrap, price: 1, lvl: 0 });
  const pid = partWith(id), want = pid && !s.parts?.[pid] ? partDeal(pid, s).fuel : 0; if (want && s.fuel > 0) out.push({ key: 'fuel', id: 'fuel', kind: 'fuel', sec: 'money', name: 'FUEL', n: s.fuel, price: 0, lvl: 0 });
  for (const [k, n] of bagged(s)) add(`good:${k}`, { n, price: payFor(k, town, id) });
  // you sell the ones that are not out with your riders; the one you use yourself goes last
  const some = (slot, key, x, on) => { const have = count(key, ctx), out2 = lentCount(s, slot, x), n = Math.max(slot === 'bike' && on ? 1 : 0, have - out2), who = lentTo(s, slot, x); return n ? { n, have, ...(out2 && have > 1 ? { why: `You have ${have}, and ${out2 === 1 ? `${who.toLowerCase().replace(/(^|[ -])\p{L}/gu, (c) => c.toUpperCase())} is using one` : `your riders are using ${out2}`}.` } : {}) } : { have, lock: out2 > 1 ? 'WITH YOUR RIDERS' : `WITH ${who}`, why: 'You have lent it to one of your riders. Take it back in the ledger first.' }; };
  const few = (key, o) => (!o.lock && another(key, s, ctx) ? { ...o, why: [o.why, 'You have several of these, so nobody pays much for one. One of your riders could use it.'].filter(Boolean).join(' ') } : o);
  for (const x of ctx.career.bikes) {
    const b = BIKES.find((q) => q.id === x), key = `bike:${x}`, under = x === ctx.bikeId; if (!b) continue; if (!b.price) { add(key, { lock: 'NOBODY BUYS IT', why: 'Every rider starts on a bike like this, so nobody pays for one.', under }); continue; }
    const o = { ...some('bike', key, x, under), under }; if (under && !rideHome(s, ctx, { [key]: o.n })) { if (o.n > 1) o.n--; else Object.assign(o, { lock: 'YOU RIDE THIS ONE', why: 'Your riders are using all the others, so you need this one to get home.' }); } add(key, o);
  }
  for (const x of Object.keys(a.owned)) if (a.owned[x]) { if (UNIQUES[x] || LOST[x]) add(`gun:${x}`, few(`gun:${x}`, some('gun', `gun:${x}`, x)), lvlOf(a.owned[x])); else if (WEAPONS[x]) add(`gun:${x}`, { have: count(`gun:${x}`, ctx), lock: 'YOU NEED IT', why: 'This is your own gun, the one that gets better when you pay for it. You can sell the spare ones that you take from people after a fight.' }, lvlOf(a.owned[x])); }
  for (const x of Object.keys(a.spare || {})) { // the plainest go first, and never one that a rider has
    const l = sparesOf(x, a), out2 = lentCount(s, 'gun', `spare:${x}`), left = l.slice(out2), lvl = left.at(-1), who = out2 === 1 ? `${capped(lentTo(s, 'gun', `spare:${x}`))} is using another one.` : `Your riders are using ${out2} more.`; if (left.length) add(`spare:${x}`, { n: left.filter((v) => v === lvl).length, have: l.length, why: ['You took it from somebody in a fight. Many people on the road carry one, so nobody pays much for it.', `It takes ${BULK[x]} places in your bags.`, out2 ? who : x === 'pistol' ? '' : 'You could also lend it to one of your riders.'].filter(Boolean).join(' ') }, lvl);
  }
  for (const x of Object.keys(a.mounts)) if (a.mounts[x] && BIKE_GUNS[x]) add(`auto:${x}`, some('mount', `auto:${x}`, x), lvlOf(a.mounts[x]));
  for (const x of SOLD) if (hasBlow(a, x)) add(`melee:${x}`, used(a, x) ? { price: metalOf(x), why: 'You took it from somebody in a fight, so a dealer only pays for the metal. After an upgrade it is worth more.' } : {}, lvlOf(a.melee[x]));
  for (const x of s.gear) if (GEAR[x]) add(`gear:${x}`);
  for (const x of s.wear || []) if (item(x)?.price || item(x)?.from) { const m = (s.crew || []).find((q) => worn(q.dress).includes(x)); add(`wear:${x}`, m && RECRUITS[m.id] ? { lock: `ON ${RECRUITS[m.id].name}`, why: 'One of your riders is wearing it. Change their clothes in the garage first.' } : {}); }
  for (const x of Object.keys(PARTS)) if (s.parts?.[x] && !built(PARTS[x].for, s, ctx)) add(`part:${x}`, { lock: 'YOU WILL NEED IT', why: 'This part belongs to something that a builder can make for you, so keep it until then.' });
  return order(out);
}
const built = (what, s, ctx) => ctx.career.bikes.includes(what) || !!ctx.arsenal.mounts[what] || !!ctx.arsenal.owned[what] || !!heldBy(s, `bike:${what}`); // a machine you sold is built all the same
const hangs = (id) => SECTIONS.findIndex((q) => q[0] === item(id)?.slot); // helmets with helmets
function order(rows) { const at = (r) => SECS.findIndex((q) => q[0] === r.sec); return rows.map((r, i) => [r, i]).sort((x, y) => at(x[0]) - at(y[0]) || (x[0].sec === 'good' ? y[0].price - x[0].price : x[0].kind === 'wear' ? hangs(x[0].id) - hangs(y[0].id) : 0) || x[1] - y[1]).map(([r]) => r); }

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
  if (G.some(([k]) => !isSpare(k) && take[`up:${k}`]) || T.some(([k]) => k.startsWith('up:') && take[k.replace('up:', 'held:')])) return no('both'); // to be made better and handed over at once
  const w = weigh(give, take, mine, their), fuel = give.fuel || 0; if (fuel < w.fuel) return no('fuel', w.fuel - fuel); if (w.give < w.take) return no('short', w.take - w.give);
  const goods = (l) => l.filter(([k]) => /^(good|spare|held:spare):/.test(k)).reduce((a, [k, n]) => a + n * places(k), 0), now = bagCount(s, ctx.arsenal), full = now - goods(G) + goods(T) - Math.max(bagSize(s), now); if (full > 0) return no('bag', full);

  const S = shelf(s, town, id), old = s.stalls?.[id], stall = { t: S.t, scrap: old?.t === S.t ? old.scrap || 0 : 0, d: { ...(old?.t === S.t ? old.d : null) }, hold: { ...S.hold } };
  const n = { ...s, bag: { ...s.bag }, parts: { ...s.parts }, gear: [...s.gear], wear: [...(s.wear || [])], met: { ...s.met, [id]: 1 } }, a = { ...ctx.arsenal, owned: { ...ctx.arsenal.owned }, mounts: { ...ctx.arsenal.mounts }, melee: { ...ctx.arsenal.melee }, extra: { ...ctx.arsenal.extra }, spare: { ...ctx.arsenal.spare } }, career = { ...ctx.career, bikes: [...ctx.career.bikes], extra: { ...ctx.career.extra } };
  // n of a kind that can be several change hands. Of what you lent, only as much stays lent as there is
  const set = (key, now) => { const [kind, x] = split(key), more = kind === 'bike' ? career.extra : a.extra, id2 = kind === 'bike' ? x : key, slot = kind === 'auto' ? 'mount' : kind; if (now > 1) more[id2] = now - 1; else delete more[id2]; let free = Math.max(0, now); n.crew = n.crew?.map((m) => (m[slot] === x && free-- <= 0 ? { ...m, [slot]: null } : m)); return now - lentCount(n, slot, x); };
  let style = { ...ctx.style }; const got = [], gone = [];
  for (const [k, q] of G) {
    const [kind, x] = split(k), row = mine.find((r) => r.key === k); gone.push({ ...row, n: q });
    if (kind === 'scrap') { n.scrap -= q; stall.scrap += q; } else if (kind === 'fuel') n.fuel -= w.fuel; // whatever else is on the table goes back in the tank
    else if (kind === 'good') { n.bag[x] -= q; if (n.bag[x] <= 0) delete n.bag[x]; stall.d[x] = (stall.d[x] || 0) + q; }
    else if (kind === 'spare') { const l = [...sparesOf(k, a)]; l.splice(l.lastIndexOf(row.lvl) - q + 1, q); a.spare = withSpares(a, k, l).spare; stall.hold[k] = onShelf([...levelsOf(stall.hold[k]), ...Array(q).fill(row.lvl)].sort((p, r) => r - p)); }
    else {
      const now = several(k) ? row.have - q : 0; stall.hold[k] = several(k) ? onShelf([...levelsOf(stall.hold[k]), ...Array(q).fill(row.lvl || 1)]) : row.lvl || 1;
      if (kind === 'bike') { if (!now) career.bikes = career.bikes.filter((b) => b !== x); set(k, now); }
      else if (kind === 'gun') { if (!now) delete a.owned[x]; if (set(k, now) < 1 && a.equipped === x) a.equipped = 'pistol'; }
      else if (kind === 'auto') { if (!now) delete a.mounts[x]; if (set(k, now) < 1 && a.mount === x) a.mount = null; }
      else if (kind === 'melee') { delete a.melee[x]; a.found = { ...a.found }; delete a.found[x]; if (a.blow === x) a.blow = null; }
      else if (kind === 'gear') { n.gear = n.gear.filter((q2) => q2 !== x); n.fuelMax -= GEAR[x].tank || 0; n.fuel = Math.min(n.fuel, n.fuelMax); }
      else if (kind === 'wear') { n.wear = n.wear.filter((q2) => q2 !== x); if (worn(style).includes(x)) style = takeOff(style, item(x).slot); }
    }
  }
  for (const [k0, q] of T) {
    const row = their.find((r) => r.key === k0), held = k0.startsWith('held:'), k = k0.replace(/^(held|up):/, ''), [kind, x] = split(k); got.push({ ...row, n: q });
    if (kind === 'scrap') { n.scrap += q; stall.scrap -= Math.max(0, q - tinFor(give)); } else if (kind === 'good') { n.bag[x] = (n.bag[x] || 0) + q; stall.d[x] = (stall.d[x] || 0) - q; }
    else if (kind === 'spare') {
      const l = [...sparesOf(k, a)]; if (held) { const rest = levelsOf(stall.hold[k]).slice(q); if (rest.length) stall.hold[k] = onShelf(rest); else delete stall.hold[k]; l.push(...Array(q).fill(row.lvl)); } else l[l.indexOf(row.lvl - 1)] = row.lvl; a.spare = withSpares(a, k, l).spare;
    } else {
      if (held) { const l = levelsOf(stall.hold[k]).slice(several(k) ? q : 1); if (l.length && several(k)) stall.hold[k] = onShelf(l); else delete stall.hold[k]; }
      const had = kind === 'bike' ? bikeCount(x, career) : gunCount(k, a); if (held && several(k)) set(k, had + q);
      if (kind === 'part') n.parts[x] = 1; else if (kind === 'bike') { if (!had) career.bikes.push(x); }
      else if (kind === 'gun') { a.owned[x] = held ? row.to || row.lvl || 1 : (a.owned[x] || 0) + 1; if (!had) a.equipped = x; }
      else if (kind === 'auto') { a.mounts[x] = held ? row.to : (a.mounts[x] || 0) + 1; if (!had) a.mount = x; }
      else if (kind === 'melee') { const had2 = a.melee[x]; if (!had2) { a.found = { ...a.found }; delete a.found[x]; } a.melee[x] = held ? row.lvl || 1 : (had2 || 0) + 1; if (!had2) a.blow = x; }
      else if (kind === 'gear') { n.gear.push(x); n.fuelMax += GEAR[x].tank || 0; }
      else if (kind === 'wear') { n.wear.push(x); style = putOn(style, x); } // paid for, and you keep it on
    }
  }
  const own = ctx.career.bikes, ride = got.filter((q) => q.kind === 'bike').at(-1)?.id || (ctx.bikeId && (give[`bike:${ctx.bikeId}`] > 0 || !own.includes(ctx.bikeId)) ? rideHome(s, ctx, give) : ctx.bikeId); if (ctx.bikeId && !ride) return no('walk');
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
  hello: ['Have a look, and tell me if you want something.', 'Put what you want to trade on the table and we’ll see.', 'Hello. Buying or selling?', 'Take your time, I’m not going anywhere.', 'I’ll take most things if they still work.', 'Let’s see what you’ve brought.', 'If you don’t see it here, I haven’t got it.', 'I’m glad you came. It’s been a slow day.'],
  deal: ['Deal.', 'Good, that’s fair.', 'Done. Nice doing business with you.', 'All right, it’s yours.', 'That’s fine with me.', 'Let’s shake on it.', 'Sold. Look after it.'],
  gift: ['For me? Thank you!', 'You don’t want anything for it? That’s kind of you.', 'Thanks. I won’t forget that.'],
  take: ['It’s yours. Look after it.', 'Go on, take it. You’ve earned it.'],
  fuelswap: ['Thanks. I was nearly out.', 'Good, that’s a fair swap.'],
  empty: ['You haven’t put anything on the table.', 'What are you offering?'],
  short: ['No, that’s not enough.', 'You’re close, but I need a bit more.', 'I’d lose money on that. Add something.', 'Sorry, I can’t do it for that.', 'Put a little more down and we’ve got a deal.'],
  far: ['You can’t be serious. That’s nowhere near enough.', 'No. It’s worth a lot more than that.', 'Please make me a real offer.'],
  fuel: ['I don’t want rivets for that one. I need fuel.'],
  bag: ['You can’t carry all that. Your bags are full.'],
  both: ['Do you want to upgrade it or trade it? You can’t do both at once.'],
  walk: ['That’s your only bike. How would you get home? Keep one.', 'If you give me all of them, you’ll be stuck here.'],
  sold: ['I’ll keep it here. You can buy it back if you change your mind.', 'Thanks. I’ll take good care of it.', 'I’ll put it over there. If you miss it, come back with rivets.', 'It’ll be right here if you want to see it.'],
  over: ['That’s too much, and I’ve got no rivets left for change. Take something else as well.'],
  gone: ['Sorry, that’s gone.'],
  locked: ['I can’t sell you that one yet.'],
};
export const line = (kind, seed = '') => pick(LINES[kind] || LINES.hello, `${kind}${seed}`);
