// ---------------------------------------------------------------------------
// The numbers of the game, laid side by side: every bike, gun, bike gun and piece
// of clothing as one row, what is written down about it and what that comes to when
// it is ridden or fired. Nothing is written down a second time here: the lists come
// from the files the game reads, the rest is measured with the game's own code
// (paper.js for the guns, physics.js and ai.js for the bikes).
//   rows(kind)                  who is in the table
//   specOf(row, mark, tries)    the numbers of one of them, with what was typed over
//   measure(row, mark, set, spec)   what it comes to. Kept, so asking twice costs nothing
//   COLUMNS[kind], OWN[kind](…) what is shown, and what can be typed over
//   standout(…)                 what catches the eye, as sentences
//   axesOf(…), seek(…)          the same numbers as the spokes of a spider, and which value it takes to get somewhere
// A change lives in `tries` ({ 'gun smg': { 'dmg@2': 0.45 } }) and nowhere else.
// ---------------------------------------------------------------------------
import { BARS, BIKES, LEVELS, bikeLevels } from '../game/bikes.js';
import * as SHOP from '../game/weapons.js';
import { ITEMS, SECTIONS, STATS, statLines } from '../game/rack.js';
import { GEAR, DEEDS, tuneBike } from '../game/gear.js';
import * as GARAGE from '../game/career.js';
import { PARTS, partsOf } from '../game/parts.js';
import { listPrice } from '../game/barter.js';
import { RELICS } from '../game/iron.js';
import { ROADS, SETTLEMENTS } from '../game/rpg.js';
import { Track } from '../game/track.js';
import { DIRT, TAR, bend, flatOut, stopping } from '../game/measure.js';
import { AIRider } from '../game/ai.js';
import { castOf, regulars } from '../game/crewRide.js';
import { WEARS } from './fitting.js';
import { HOUSE, bullets, empty, flood, minute, sameDice, single, strip, until } from './paper.js';
import { rivets } from '../game/money.js';

const { WEAPONS, UNIQUES, LOST, BIKE_GUNS, DAMAGE_TYPES, gunAt, upgradeCost } = SHOP, { ON_BIKE, MONEY, applyUpgrades, costsOn, topOf } = GARAGE;
// what can be bolted to a bike: how many levels there are, and what one level of all of it costs, everything below it too
export const FITTED = { most: Math.max(...ON_BIKE.map(topOf)), n: ON_BIKE.length, coin: MONEY, cost: (lvl, bike) => ON_BIKE.reduce((s, k) => s + costsOn(k, bike).slice(0, lvl).reduce((a, b) => a + b, 0), 0) };
const fitted = (bike, lvl) => applyUpgrades(bike, Object.fromEntries(ON_BIKE.map((k) => [k, Math.min(lvl, topOf(k))])));

export const KINDS = { bike: 'Bikes', gun: 'Guns in your hand', mount: 'Guns on the bike', wear: 'Clothes', gear: 'Bike gear' };
// both only add to what you and your bike have already, so most sums are the same for them
const adds = (kind) => kind === 'wear' || kind === 'gear';
const place = (t) => SETTLEMENTS[t]?.name || t, low = (t) => t.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

// ---- how far into the game: roads between where you start and where it is
const START = ROADS[0].a, FAR = (() => { const far = { [START]: 0 }, wave = [START]; while (wave.length) { const at = wave.shift(); for (const r of ROADS) for (const [a, b] of [[r.a, r.b], [r.b, r.a]]) if (a === at && far[b] === undefined) { far[b] = far[a] + 1; wave.push(b); } } return far; })();
export const roads = (town) => FAR[town] ?? null;
const nearest = (towns) => towns.map(roads).filter((n) => n != null).sort((a, b) => a - b)[0] ?? null;
const partWords = (p) => `${low(p.name)} in ${low(place(p.town))}: ${p.scrap ? rivets(p.scrap) : p.fuel ? `${p.fuel} fuel` : p.deed ? `${p.deed[1]} ${DEEDS[p.deed[0]]}${p.or ? `, or ${rivets(p.or)}` : ''}` : p.trust ? 'for a friend of the town' : p.job ? 'pay for a job' : 'lying there, ask about it'}`;
const built = (id) => { const l = partsOf(id).map((k) => PARTS[k]); return { parts: l.map(partWords), partScrap: l.reduce((n, p) => n + (p.scrap || 0), 0), partFar: Math.max(0, ...l.map((p) => roads(p.town) ?? 0)) }; };

// relics: who pays with one, and what a trader counts it as
const never = (key) => { const r = RELICS[key], l = r.in.map((t) => low(place(t))); return `Never sold: people in ${l.slice(0, -1).join(', ')} and ${l.at(-1)} pay with it, from about level ${r.fits}${r.tale ? ', and one long haul ends with it' : ''}. A trader counts it as ${rivets(listPrice(key))}`; };

// ---- who is in the tables ----------------------------------------------------------------------
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const BIKE_ROWS = BIKES.map((b) => ({ kind: 'bike', id: b.id, name: b.name, tint: hex(b.colors.body), marks: 1, coin: 'scrap', price: b.price, towns: b.town ? [b.town] : [], what: b.tagline, ...built(b.id) }));
const GUN_ROWS = [
  ...Object.entries(WEAPONS).map(([id, w]) => ({ id, name: w.name, group: 'Shop', marks: w.levels.length, coin: MONEY, price: w.price, towns: [], what: `From a dealer in any town, for ${MONEY}` })),
  ...Object.entries(UNIQUES).map(([id, w]) => ({ id, name: w.name, group: 'Relic', marks: w.levels.length, coin: 'scrap', price: null, more: w.more, worth: listPrice(`gun:${id}`), towns: RELICS[`gun:${id}`].in, does: w.does, what: `${w.does ? `${w.does}. ` : ''}${never(`gun:${id}`)}` })),
  ...Object.entries(LOST).map(([id, w]) => ({ id, name: w.name, group: 'Lost', marks: w.levels.length, coin: 'scrap', price: w.price, more: w.more, towns: [w.town], act: w.act, does: w.does, what: w.does, ...built(id) })),
].map((r) => ({ kind: 'gun', tint: DAMAGE_TYPES[(WEAPONS[r.id] ? null : UNIQUES[r.id] || LOST[r.id])?.damageType || 'kinetic'].color, parts: [], partScrap: 0, partFar: 0, ...r }));
const MOUNT_ROWS = Object.entries(BIKE_GUNS).map(([id, w]) => ({ kind: 'mount', id, name: w.name, group: w.what, tint: w.color, marks: w.cd.length, coin: 'scrap', price: w.price, more: w.more, towns: [w.town], does: w.does, what: w.does, ...built(id) }));
const SLOT = { ...Object.fromEntries(SECTIONS.map(([s, n]) => [s, n[0] + n.slice(1).toLowerCase()])), hair: 'Hair', scarf: 'Scarf' };
const added = (kind) => (r) => ({ kind, marks: 1, coin: 'scrap', parts: [], partScrap: 0, partFar: 0, ...r });
const WEAR_ROWS = WEARS.flatMap(([, l]) => l).map((q) => { const it = ITEMS.find((i) => i.id === q.id); return { id: q.id, name: q.name, group: SLOT[q.slot] || q.slot, slot: q.slot, price: it?.from ? null : it?.price || 0, towns: it?.from ? RELICS[`wear:${q.id}`].in : it?.towns || [], looks: !STATS[q.id], what: it?.from ? `${it.text} ${never(`wear:${q.id}`)}` : it?.text || q.what, tint: typeof q.tint === 'number' ? hex(q.tint) : q.tint || '#6b5a41' }; }).map(added('wear'));
const GEAR_ROWS = Object.entries(GEAR).map(([id, g]) => ({ id, name: g.name, price: g.price, towns: g.relic ? RELICS[`gear:${id}`].in : [g.town], looks: false, what: `${g.does}${g.relic ? `. ${never(`gear:${id}`)}` : g.deed ? `. Not sold before ${g.deed[1]} ${DEEDS[g.deed[0]]}` : ''}`, tint: '#8a8d90', plain: g.once ? g.does : null })).map(added('gear'));
const ROWS = { bike: BIKE_ROWS, gun: GUN_ROWS, mount: MOUNT_ROWS, wear: WEAR_ROWS, gear: GEAR_ROWS };
for (const k in ROWS) ROWS[k].forEach((r, i) => { r.key = `${k} ${r.id}`; r.at = i; r.far = r.towns.length ? Math.max(nearest(r.towns), r.partFar || 0) : 0; r.where = r.towns.map((t) => low(place(t))).join(', '); });
export const rows = (kind) => ROWS[kind];
export const marksOf = (kind) => Math.max(...ROWS[kind].map((r) => r.marks)), coinsOf = (kind) => [...new Set(ROWS[kind].filter((r) => r.price != null).map((r) => r.coin))];
export const rowOf = (key) => Object.values(ROWS).flat().find((r) => r.key === key);

// ---- the numbers themselves, and what was typed over them -------------------------------------------
// a field that has one value for each mark is kept as 'dmg@2'
const mark = (r, m) => Math.min(m, r.marks), slotOf = (r, k, m) => (r.marks > 1 && k !== 'price' && !k.startsWith('more') && (r.kind === 'gun' || k === 'cd') ? `${k}@${mark(r, m)}` : k);
// what it does off the road as well: fuel, room in your bags, better pay. The game keeps those next to `mods`, and what GUILD PAPERS do in rpg.js
const HAUL = ['tank', 'siphon', 'room'], PAPERS = 1.25;
const bolted = (id) => ({ ...GEAR[id].mods, ...Object.fromEntries(HAUL.filter((k) => GEAR[id][k]).map((k) => [k, GEAR[id][k]])), ...(id === 'guildpapers' && { pay: PAPERS }) });
const plainMods = (r) => (r.kind === 'gear' ? bolted(r.id) : STATS[r.id]) || {};
// numbers a thing doesn't have but could be given, and what it is like without them: a gun reaches 160 m, clothes add nothing
const COULD = { gun: { range: 160 }, wear: {} };
// what the game has written down: { field: value }, and with `tries` what is tried instead
export function specOf(r, m = 1, tries = {}) {
  const own = tries[r.key] || {}, put = (o) => { for (const k of new Set([...Object.keys(o), ...Object.keys(COULD[r.kind] || {})])) { const v = own[slotOf(r, k, m)]; if (v !== undefined) o[k] = v; } return o; };
  if (r.kind === 'bike') return put({ ...BIKES.find((b) => b.id === r.id) });
  if (r.kind === 'gun') return put({ ...gunAt(r.id, m), price: r.price });
  if (adds(r.kind)) return put({ price: r.price, ...plainMods(r) });
  const w = BIKE_GUNS[r.id]; return { ...put({ ...w, cd: undefined }), id: r.id, cd: w.cd.map((v, i) => own[`cd@${i + 1}`] ?? v) };
}
export const isTried = (tries, key) => Object.keys(tries[key] || {}).length > 0;
// what it costs: the first one, what the marks above it cost, and the parts it is built from
export function costOf(r, m = 1, tries = {}) {
  const own = tries[r.key] || {}, first = own.price ?? r.price; if (first == null) return { first: null, sum: null, next: null };
  const step = (n) => (r.kind === 'gun' && WEAPONS[r.id] ? (n <= r.marks ? Math.round((upgradeCost(r.id, n - 1) / Math.max(150, r.price)) * Math.max(150, first)) : null) : r.more?.[n - 2] == null ? null : own[`more@${n}`] ?? r.more[n - 2]);
  let sum = first + r.partScrap; for (let n = 2; n <= mark(r, m); n++) sum += step(n); return { first, sum, next: mark(r, m) < r.marks ? step(mark(r, m) + 1) : null };
}
// { field, label, value, was } for everything about it that can be typed over
const WORDS = {
  bike: { topSpeed: 'Top speed, metres a second', accel: 'Pull', brake: 'Brakes', grip: 'Grip', maxLean: 'Furthest lean', leanSpeed: 'Quickness into a bend', soil: 'Dirt bike, 0 to 1' },
  gun: { dmg: 'Damage (the first pistol is 1)', cd: 'Seconds between two shots', cost: `Charge for one shot, of ${HOUSE.charge}`, pellets: 'Pellets', spread: 'How far they fly apart', stun: 'Stun', range: 'Reach, metres', boom: 'Size of the bang you see', blast: 'Who else it reaches, metres', push: 'Push', turn: 'Seconds they are turned', echo: 'Second hit, times the first', late: 'Seconds until the second hit', hold: 'Seconds it holds', grow: 'Seconds until it bursts', drag: 'How heavy it is', link: 'Seconds they are tied', share: 'Share the other one feels', reach: 'Length of the nerve, metres', learn: 'More with every hit', most: 'Most it can learn, times', keep: 'Seconds it remembers', refund: 'Charge it gets back for a rider', burn: 'Seconds they burn, 3 without it', slow: 'Seconds they are slow, 2.5 without it', through: 'Share that goes past the armour', brake: 'Seconds they brake', second: 'Seconds to the other barrel', both: 'The second barrel, times', nth: 'Hits until the big one', final: 'What the big one does', out: 'Seconds they are slow after it', lift: 'How hard it throws them up' },
  mount: { cd: 'Seconds between two shots', dmg: 'Damage, a pistol round is 25', machine: 'Damage to trucks and aircraft', stun: 'Seconds of stun', range: 'Reach, metres', hold: 'Seconds it holds', blast: 'Who else it reaches, metres', bring: 'Share of the armour it brings you', sick: 'Seconds they are ill', spread: 'How far it jumps, metres', jumps: 'Riders it goes on to', n: 'How many at once' },
  wear: { plate: 'Armour', life: 'Life', top: 'Top speed, times', lean: 'Into corners, times', accel: 'Pull, times', brake: 'Brakes, times', focus: 'Bullet time, times', regen: 'Life a minute', shut: 'Armour back, once', grow: 'Life after a ride, per cent', wait: 'Wait before armour mends, times', mend: 'Armour mends, times', recharge: 'Guns recharge, times', charge: 'Charge, times', gunCd: 'Seconds between shots, times', rain: 'Grip in rain, times', dirt: 'Grip on dirt, times', draft: 'Slipstream, times', skyfire: 'Rockets at you, times', breach: 'Damage to machines, times', selfStun: 'Your own stuns, times', gunStun: 'Stuns you give, times', tank: 'More fuel in the tank', siphon: 'Fuel after every ride', room: 'More room in your bags', pay: 'Contracts pay, times' },
};
WORDS.gear = WORDS.wear; COULD.gear = COULD.wear; for (const k in WORDS.wear) COULD.wear[k] = /, times$/.test(WORDS.wear[k]) ? 1 : 0;
const tidy = (v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);
export function ownOf(r, m = 1, tries = {}) {
  const now = specOf(r, m, tries), was = specOf(r, m), own = tries[r.key] || {}, out = [], add = (k, label, v, w, field = slotOf(r, k, m)) => { if (typeof w === 'number') out.push({ k, field, label, value: tidy(v), was: tidy(w), tried: field in own }); };
  if (r.price != null) add('price', `Price, ${r.coin}`, own.price ?? r.price, r.price);
  (r.more || []).forEach((v, i) => add(`more${i + 2}`, `MK${i + 2} costs, rivets`, own[`more@${i + 2}`] ?? v, v, `more@${i + 2}`));
  for (const k in WORDS[r.kind]) { const at = (o) => (k === 'cd' && r.kind === 'mount' ? o.cd[mark(r, m) - 1] : o[k]), none = slotOf(r, k, m) in own ? COULD[r.kind]?.[k] : undefined; add(k, WORDS[r.kind][k], at(now), at(was) ?? none); } return out;
}
const wasOf = (r, field) => { const [k, m] = field.split('@'); return ownOf(r, +m || 1).find((q) => q.field === field)?.was ?? (slotOf(r, k, +m || 1) === field ? COULD[r.kind]?.[k] : undefined); };
// one change, or none again when it is back to what it was
export function change(tries, r, field, value, was) { const own = { ...tries[r.key] }, all = { ...tries }; if (value === was || value == null || !Number.isFinite(value)) delete own[field]; else own[field] = value; if (Object.keys(own).length) all[r.key] = own; else delete all[r.key]; return all; }
// as lines for whoever changes the game: balance gun smg MK2: dmg 0.5 -> 0.45
export function lines(tries) {
  return Object.entries(tries).flatMap(([key, own]) => { const r = rowOf(key); return r ? Object.entries(own).map(([field, v]) => { const [k, m] = field.split('@'), was = wasOf(r, field); return `balance ${key}${m && k !== 'more' ? ` MK${m}` : ''}: ${k === 'more' ? `price of MK${m}` : k} ${was} -> ${v}`; }) : []; });
}
export const sane = (tries) => Object.fromEntries(Object.entries(tries && typeof tries === 'object' ? tries : {}).map(([was, own]) => { const key = was.replace(/^wear gear:/, 'gear '); // gear was kept among the clothes once
  const r = rowOf(key); return [key, r ? Object.fromEntries(Object.entries(own || {}).filter(([f, v]) => Number.isFinite(v) && ![undefined, v].includes(wasOf(r, f)))) : {}]; }).filter(([, own]) => Object.keys(own).length));

// ---- bikes, ridden ---------------------------------------------------------------------------------
const stages = {}; // the measuring itself is in src/game/measure.js: the mechanic in the towns quotes the same numbers
export const COURSE = { tar: TAR.name, dirt: DIRT.name };
// one and the same careful rider over a real road, start to finish, nobody else about
export function lap(bike, def = TAR) { const T = (stages[def.id] ||= new Track(def)); return sameDice(() => { const a = new AIRider(T, bike, { skill: 0.93, startS: 0 }); let t = 0; while (a.progress < T.finishS && t < 900) { a.step(1 / 60, 9); t += 1 / 60; } return t; }); }
function rideAll(b) { const s = flatOut(b), d = flatOut(b, DIRT), c = bend(b, 120), e = bend(b, 80, DIRT), tar = lap(b), dirt = lap(b, DIRT); return { top: s.top, to100: s.to100, to200: s.to200, stop: stopping(b), bend: c.r, tip: c.tip, tar, dirtTop: d.top, dirtBend: e.r, dirt, both: tar + dirt }; }

// ---- what it comes to ---------------------------------------------------------------------------------
const REF = BIKES.find((b) => b.id === 'gp500'), kept = new Map(); let plainRef = null; // the bike clothes are tried on
export const REFERENCE = REF.name;
const work = {
  bike: (spec, r, m, set) => rideAll(fitted(spec, set.parts)),
  gun: (w, r, m, { dist }) => {
    const o = { dist }, full = empty(w, o, true), bare = empty(w, o, false), one = single(w, 1, o);
    return { hit: one.damage, stun: one.stun, rate: 1 / w.cd, plate: flood(w, 1, o, true), flesh: flood(w, 1, o, false), shots: full.shots, chargePlate: full.damage, chargeFlesh: bare.damage, emptyIn: full.s, again: w.cost / HOUSE.back, out0: until(w, 1, { ...o, armour: 0 }), out100: until(w, 1, o), minute: minute(w, 1, o), crowd: minute(w, 1, o, 3), reach: w.range || 160 };
  },
  mount: (w, r, m, { dist }) => { const o = { dist }, one = single(w, m, o); return { wait: w.cd[m - 1], hit: one.damage, stun: one.stun, plate: flood(w, m, o, true, 60), flesh: flood(w, m, o, false, 60), out0: until(w, m, { ...o, armour: 0 }), out100: until(w, m, o), minute: minute(w, m, o), crowd: minute(w, m, o, 3), machine: w.machine, reach: w.range }; },
  wear: (q) => { const { price, ...m } = q, bike = tuneBike(REF, m, { rain: false, dirt: false }); plainRef ||= { row: bullets({}), slow: bullets({}, 5), tar: lap(REF), dirt: lap(REF, DIRT), tip: bend(REF, 120).tip };
    return { plate: m.plate || 0, life: m.life || 0, row: bullets(m), slow: bullets(m, 5), rowMore: bullets(m) - plainRef.row, tar: lap(bike) - plainRef.tar, dirt: lap(tuneBike(REF, m, { rain: false, dirt: true }), DIRT) - plainRef.dirt, tip: bend(bike, 120).tip - plainRef.tip }; },
};
work.gear = work.wear;
const keyOf = (r, m, set, spec) => `${r.key}|${r.marks > 1 ? mark(r, m) : 1}|${r.kind === 'bike' ? set.parts : adds(r.kind) ? '' : set.dist}|${JSON.stringify(spec, (k, v) => (['price', 'more', 'blurb', 'colors', 'clue', 'glyph'].includes(k) ? undefined : v))}`;
const again = (k) => { const x = kept.get(k); if (x) { kept.delete(k); kept.set(k, x); } return x || null; }; // what was asked for last goes last
export const measured = (r, m, set, spec) => again(keyOf(r, m, set, spec));
export function measure(r, m, set, spec) { const k = keyOf(r, m, set, spec), x = again(k); if (x) return x; if (kept.size > 1500) kept.delete(kept.keys().next().value); kept.set(k, work[r.kind](spec, r, mark(r, m), set)); return kept.get(k); }

// ---- the owner's rule: full armour is one charge of the pistol, minus one shot ------------------------------
export function rule(tries = {}) {
  const r = rowOf('gun pistol'), who = [...new Set([100, ...regulars().map((e) => castOf(e).armorMax)])].sort((a, b) => a - b); // 100: a plain rider (ai.js); the twelve regulars wear less at the tail and more at the front
  return { who, marks: Array.from({ length: r.marks }, (_, i) => { const w = specOf(r, i + 1, tries), { shots } = empty(w, { dist: 15 }, true); return { mark: i + 1, shots, need: who.map((armour) => strip(w, armour)) }; }) };
}

// ---- the columns ------------------------------------------------------------------------------------------------
// good: 1 more is better, -1 less is better, 0 neither. judge: counts when two things are weighed against each other.
// `at` gets { r: the row, c: what it costs, x: what it comes to } and gives a number, or null when it never happens
const n0 = (v) => Math.round(v).toLocaleString('en-US'), n1 = (v) => v.toFixed(1), n2 = (v) => v.toFixed(2), sec = (v) => `${v < 9.95 ? v.toFixed(1) : Math.round(v)} s`, signed = (f, u = '') => (v) => (Math.abs(v) < 0.005 ? '0' : `${v > 0 ? '+' : '−'}${f(Math.abs(v))}${u}`), pct = (v) => (Math.abs(v - 1) < 0.0005 ? '0' : `${v > 1 ? '+' : '−'}${Math.round(Math.abs(v - 1) * 1000) / 10}%`);
const clock = (v) => `${Math.floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, '0')}`, coin = (v, q) => (v ? `${n0(v)}${q.r.coin === 'scrap' ? '' : ` ${q.r.coin}`}` : 'free');
const money = [
  { k: 'price', name: 'Price', what: `What the first one costs, in ${MONEY}`, good: -1, at: (q) => q.c.first, show: coin, none: 'not sold', edit: 'price' },
  { k: 'sum', name: 'All of it', what: 'The price, the parts you have to buy for it, and every mark up to the one you are looking at', good: -1, at: (q) => q.c.sum, show: coin, none: '–' },
];
const far = { k: 'far', name: 'How far', what: 'Roads from Ember, where you start, to where it is sold or the last part of it lies', good: -1, at: (q) => q.r.far, show: (v) => (v ? `${v} ${v > 1 ? 'roads' : 'road'}` : 'at once') };
const shots = (n) => `${n} ${n === 1 ? 'shot' : 'shots'}`;
const stunned = { k: 'stun', name: 'Stuns for', what: 'How long somebody without armour cannot steer after one shot', good: 1, judge: true, at: (q) => q.x.stun, show: sec }, reach = { k: 'reach', name: 'Reach', what: 'Metres. Further than this it does nothing', good: 1, at: (q) => q.x.reach, show: (v) => `${n0(v)} m` };
const fights = (seconds) => [
  { k: 'out100', name: 'Takes out, armour on', what: 'Seconds and shots until a rider with full armour (100) and full life (100) is out, starting with a full charge and hitting every time', good: -1, judge: true, at: (q) => q.x.out100?.s ?? null, show: (v, q) => `${sec(v)}, ${shots(q.x.out100.shots)}`, none: seconds },
  { k: 'out0', name: 'Armour gone', what: 'The same with no armour left: seconds and shots', good: -1, judge: true, at: (q) => q.x.out0?.s ?? null, show: (v, q) => `${sec(v)}, ${shots(q.x.out0.shots)}`, none: seconds },
  { k: 'minute', name: 'Out in a minute', what: 'Riders with full armour it takes out in a minute, one after the other. Half gone counts as half', good: 1, judge: true, at: (q) => q.x.minute, show: n1 },
  { k: 'crowd', name: 'Three together', what: 'The same with three riders close to each other all the time: a blast or a jump hits more than one', good: 1, judge: true, at: (q) => q.x.crowd, show: n1 },
  { k: 'plate', name: 'Damage a second, armour', what: 'As long as the charge lasts, on somebody’s armour', good: 1, judge: true, at: (q) => q.x.plate, show: n1 },
  { k: 'flesh', name: 'Damage a second, body', what: 'As long as the charge lasts, once the armour is gone', good: 1, judge: true, at: (q) => q.x.flesh, show: n1 },
];
const mod = (k, name, what, good = 1) => ({ k, name, what, good, judge: true, at: (q) => q.s[k] ?? null, show: pct, none: '' });
export const COLUMNS = {
  bike: [
    ...money, far,
    ...BARS.map(([name, k]) => ({ k: `bar-${k}`, name, what: `The ${name} bar as players see it in the garage and in the shops, 1 to ${LEVELS}, for the bike without upgrades`, good: 1, at: (q) => bikeLevels(q.s)[k], show: n0 })),
    { k: 'top', name: 'Top speed', what: 'Kilometres an hour on a flat, straight, dry road, flat out until it goes no faster', good: 1, judge: true, at: (q) => q.x.top, show: (v) => `${n0(v)}` },
    { k: 'to100', name: '0 to 100', what: 'Seconds to 100 km/h', good: -1, judge: true, at: (q) => q.x.to100, show: (v) => `${n2(v)} s`, none: 'never' },
    { k: 'to200', name: '0 to 200', what: 'Seconds to 200 km/h', good: -1, judge: true, at: (q) => q.x.to200, show: (v) => `${n1(v)} s`, none: 'never' },
    { k: 'stop', name: '100 to 0', what: 'Metres to stop from 100 km/h', good: -1, judge: true, at: (q) => q.x.stop, show: (v) => `${n1(v)} m` },
    { k: 'bend', name: 'Bend at 120', what: 'The tightest bend it holds at 120 km/h on asphalt: metres to the middle of it. Less is tighter', good: -1, judge: true, at: (q) => q.x.bend, show: (v) => `${n0(v)} m` },
    { k: 'tip', name: 'Leans in', what: 'Seconds from upright until it is well over', good: -1, judge: true, at: (q) => q.x.tip, show: (v) => `${n2(v)} s` },
    { k: 'tar', name: low(COURSE.tar), what: `The same careful rider over ${COURSE.tar}, alone: asphalt`, good: -1, judge: true, at: (q) => q.x.tar, show: clock },
    { k: 'dirt', name: low(COURSE.dirt), what: `The same careful rider over ${COURSE.dirt}, alone: dirt`, good: -1, judge: true, at: (q) => q.x.dirt, show: clock },
    { k: 'both', name: 'Both roads', what: 'The two roads one after the other. The one number that says how good a bike is', good: -1, at: (q) => q.x.both, show: clock },
    { k: 'dirtTop', name: 'Top speed, dirt', what: 'Kilometres an hour on a flat, straight dirt road', good: 1, judge: true, at: (q) => q.x.dirtTop, show: n0 },
    { k: 'dirtBend', name: 'Bend at 80, dirt', what: 'The tightest bend it holds at 80 km/h on dirt, in metres', good: -1, judge: true, at: (q) => q.x.dirtBend, show: (v) => `${n0(v)} m` },
  ],
  gun: [
    ...money, { k: 'next', name: 'Next mark', what: 'What the next mark costs', good: -1, at: (q) => q.c.next, show: coin, none: '–' }, far, ...fights('90 s and more'),
    { k: 'hit', name: 'One shot', what: 'Damage of one shot to somebody without armour, all pellets, everything that comes after it included', good: 1, at: (q) => q.x.hit, show: n0 },
    { k: 'rate', name: 'Shots a second', what: 'While the charge lasts', good: 1, at: (q) => q.x.rate, show: n1 },
    { k: 'shots', name: 'Shots in a charge', what: 'A full charge with nothing coming back while you fire', good: 1, at: (q) => q.x.shots, show: n0 },
    { k: 'chargePlate', name: 'A charge, armour', what: 'Damage of one full charge to somebody’s armour', good: 1, judge: true, at: (q) => q.x.chargePlate, show: n0 },
    { k: 'chargeFlesh', name: 'A charge, body', what: 'Damage of one full charge once the armour is gone', good: 1, judge: true, at: (q) => q.x.chargeFlesh, show: n0 },
    { k: 'emptyIn', name: 'Empty after', what: 'Seconds from the first to the last shot of a full charge', good: 0, at: (q) => q.x.emptyIn, show: sec },
    { k: 'again', name: 'One shot back in', what: `Seconds until an empty gun has the charge for one more shot. A full charge takes ${n1(HOUSE.charge / HOUSE.back)} s with every gun`, good: -1, at: (q) => q.x.again, show: sec },
    stunned, reach,
  ],
  mount: [
    ...money, { k: 'next', name: 'Next mark', what: 'What the next mark costs', good: -1, at: (q) => q.c.next, show: coin, none: '–' }, far,
    { k: 'wait', name: 'Fires every', what: 'It aims and fires by itself, this often', good: -1, at: (q) => q.x.wait, show: sec },
    { k: 'hit', name: 'One shot', what: 'Damage of one shot to somebody without armour, everything that comes after it included', good: 1, judge: true, at: (q) => q.x.hit, show: n0 },
    ...fights('90 s and more'),
    { k: 'machine', name: 'Trucks', what: 'Damage to trucks, aircraft and towers with one shot. A tanker has 3', good: 1, judge: true, at: (q) => q.x.machine, show: n1 }, stunned, { ...reach, judge: true },
  ],
  wear: [
    money[0], far, { k: 'slot', name: 'Worn as', what: 'What it is worn as', good: 0, at: (q) => q.r.group, show: (v) => v, text: true },
    { k: 'plate', name: 'Armour', what: `Added to your ${HOUSE.plate}`, good: 1, judge: true, at: (q) => q.s.plate ?? null, show: signed(n0), none: '' }, { k: 'life', name: 'Life', what: `Added to your ${HOUSE.life}`, good: 1, judge: true, at: (q) => q.s.life ?? null, show: signed(n0), none: '' },
    { k: 'slow', name: 'Bullets you can take', what: `How many of their bullets (${HOUSE.bullet} each) take you out, ${HOUSE.gap} seconds apart: faster than that the game does not let them hit you. Armour that mends quickly counts here. With nothing special on it is ${bullets({}, HOUSE.gap)}`, good: 1, at: (q) => q.x.slow, show: n0, none: '99 and more' },
    { k: 'row', name: 'All at once', what: `The same with no time in between, for armour and life alone. With nothing special on it is ${bullets({})}`, good: 1, at: (q) => q.x.row, show: n0 },
    { k: 'per', name: 'For 100 rivets', what: 'Armour and life together for every 100 rivets', good: 1, at: (q) => (q.c.first && (q.s.plate || 0) + (q.s.life || 0) > 0 ? (((q.s.plate || 0) + (q.s.life || 0)) / q.c.first) * 100 : null), show: n1, none: '' },
    mod('lean', 'Into corners', 'How much quicker the bike leans in with it on'), mod('top', 'Top speed', 'How much faster'), mod('accel', 'Pull', 'How much harder it pulls'), mod('brake', 'Brakes', 'How much harder it stops'), mod('dirt', 'Grip on dirt', 'On dirt roads'), mod('rain', 'Grip in rain', 'When it rains'),
    { k: 'tar', name: 'Asphalt road', what: `Seconds it costs (+) or saves (−) over ${COURSE.tar}, on the ${REFERENCE}`, good: -1, at: (q) => q.x.tar, show: signed(n1, ' s') }, { k: 'dirtTime', name: 'Dirt road', what: `Seconds it costs (+) or saves (−) over ${COURSE.dirt}, on the ${REFERENCE}`, good: -1, at: (q) => q.x.dirt, show: signed(n1, ' s') },
    { k: 'words', name: 'Everything it does', what: 'In words, as the shop says it', good: 0, text: true, at: (q) => said(q), show: (v) => v },
  ],
};
// what is bolted to the bike: what it does comes first, most of it isn’t about armour
COLUMNS.gear = [...COLUMNS.wear.filter((c) => ['price', 'far'].includes(c.k)), COLUMNS.wear.find((c) => c.k === 'words'), ...COLUMNS.wear.filter((c) => !['price', 'far', 'words', 'slot', 'row', 'per'].includes(c.k))].map((c) => ({ ...c }));
const said = (q) => { if (q.r.looks) return 'Looks only'; const { price, ...m } = q.s, l = statLines(m).map((s) => s.text), more = []; if (m.charge) more.push(`guns hold ${pct(m.charge).slice(1)} more`); if (m.gunCd) more.push(`every gun fires ${pct(m.gunCd).slice(1)} faster`); if (m.tank) more.push(`${m.tank} more fuel in the tank`); if (m.siphon) more.push(`${m.siphon} fuel after every ride`); if (m.room) more.push(`room for ${m.room} more in your bags`); if (m.pay) more.push(`contracts pay ${pct(m.pay).slice(1)} more`); return [...l, ...more].join(', ') || q.r.plain || 'Nothing'; };
// what the picture and the hints weigh a thing by
export const WORTH = { bike: 'both', gun: 'minute', mount: 'minute', wear: 'slow', gear: 'tar' };
// how far apart two of them are, reckoned from what is shown. Shots are left out, times are in seconds. '': too close to tell
const seen = (c, v) => { const n = c.show === pct ? 3 : (c.show(v, { r: { coin: 'scrap' }, x: { out0: {}, out100: {} } }).match(/\.(\d+)/)?.[1] || '').length; return Math.round(v * 10 ** n) / 10 ** n; };
for (const l of Object.values(COLUMNS)) for (const c of l) if (!c.text && c.k !== 'far') c.diff = (v, w) => { const d = seen(c, v) - seen(c, w), a = Math.abs(d); if (a < 1e-6) return ''; const t = c.k === 'out100' || c.k === 'out0' ? sec(a) : c.show === pct ? `${Math.round(a * 1000) / 10}%` : c.show === clock ? `${n1(a)} s` : c.show(a, { r: { coin: 'scrap' } }).replace(/^[+−]/, ''); return `${d > 0 ? '+' : '−'}${t}`; };
export const colOf = (kind, k) => COLUMNS[kind].find((c) => c.k === k);
// one row, everything about it. measureNow: false to take only what has been measured already
export function entry(r, m, set, tries = {}, measureNow = true) { const s = specOf(r, m, tries), x = measureNow ? measure(r, m, set, s) : measured(r, m, set, s); return { r, m: mark(r, m), s, c: costOf(r, m, tries), x, tried: isTried(tries, r.key) }; }
export const read = (col, q) => (q.x || !/q\.x\b/.test(col.at) ? col.at(q) : undefined); // undefined: not measured yet
export const print = (col, q) => { const v = read(col, q); return v === undefined ? '…' : v === null ? col.none ?? '–' : col.show(v, q); };

// ---- what catches the eye ------------------------------------------------------------------------------------------
// Everything as it is bought (no upgrades, first mark), guns at 15 m, bike guns at 25 m. Each finder looks for one kind of
// thing in every table and gives sentences with a weight; the ten heaviest are shown, no more than two of a kind.
export const SET = { bike: { parts: 0 }, gun: { dist: 15 }, mount: { dist: 25 }, wear: {}, gear: {} };
export const everything = () => Object.keys(ROWS).flatMap((k) => ROWS[k]);
const MODS = { plate: 0, life: 0, regen: 0, shut: 0, grow: 0, tank: 0, siphon: 0, room: 0, wait: -1, selfStun: -1, gunCd: -1, skyfire: -1 }; // what a thing without it has: nothing (0) or times 1; -1: times 1, and less is better
const list = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`), cost = (q) => (q.c.sum ? coin(q.c.sum, q) + (q.r.coin === 'scrap' ? ' rivets' : '') : 'free'), some = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || `${n}`;
// a against b, in everything that counts: { up, down }, how many it is clearly better and worse in, and the columns
function weigh(a, b) {
  const up = [], down = []; let far = 0;
  if (adds(a.r.kind)) for (const k of new Set([...Object.keys(a.s), ...Object.keys(b.s)])) { if (k === 'price') continue; const z = MODS[k] === 0 ? 0 : 1, sign = MODS[k] === -1 ? -1 : 1, d = ((a.s[k] ?? z) - (b.s[k] ?? z)) * sign; if (Math.abs(d) > 1e-6) (d > 0 ? up : down).push(k); far += Math.abs(d) * (z ? 100 : 1); }
  else for (const c of COLUMNS[a.r.kind]) { if (!c.judge) continue; const x = c.at(a), y = c.at(b); if (x === y) continue; const d = x === null ? -1 : y === null ? 1 : ((x - y) / (Math.max(Math.abs(x), Math.abs(y)) || 1)) * c.good; far = Math.max(far, Math.abs(d)); if (Math.abs(d) > 0.012) (d > 0 ? up : down).push(c.name.toLowerCase()); }
  return { up, down, far };
}
const c0 = (kind) => colOf(kind, WORTH[kind]), val = (q) => c0(q.r.kind).at(q), better = (a, b) => (val(a) - val(b)) * c0(a.r.kind).good, shown = (q) => c0(q.r.kind).show(val(q), q), named = (q) => `${q.r.name} (${cost(q)})`;
const FIND = {
  // something that costs less and is as good or better in everything
  beaten: (T, tries) => T.flatMap((q) => { if (q.r.looks || q.r.plain || !q.c.sum || q.trick) return [];
    const by = T.filter((b) => b !== q && b.c.sum != null && b.r.coin === q.r.coin && b.r.group === q.r.group && b.c.sum <= q.c.sum * 0.97 && !b.r.looks).map((b) => ({ b, w: weigh(q, b) })).filter(({ w }) => !w.up.length && w.down.length).sort((a, z) => a.b.c.sum - z.b.c.sum)[0]; if (!by) return [];
    const { b, w } = by, off = q.c.sum - b.c.sum, base = `${q.r.name} costs ${cost(q)}, ${b.r.name} ${b.c.sum ? cost(b) : 'is free'}.`;
    if (q.r.kind === 'gun') { const [n, m] = [q, b].map((z) => entry(z.r, 1, { dist: 6 }, tries)); if (weigh(n, m).up.length) return [{ about: [q, b], title: `${q.r.name} is only worth something close by`, why: `${base} At 6 m they are about even (${shown(n)} riders a minute against ${shown(m)}), at 15 m it is ${shown(q)} against ${shown(b)}, further away it gets worse.`, weight: 8 }]; }
    return [{ about: [q, b], title: `${q.r.name} has nothing that ${b.r.name} doesn’t`, why: `${base} The dearer one is better in nothing and worse in ${adds(q.r.kind) ? list(w.down.map((k) => WORDS.wear[k].toLowerCase().replace(/, .*/, ''))) : w.down.length > 3 ? `${some(w.down.length)} of the columns that count` : list(w.down)}.`, weight: 3 + (off / q.c.sum) * 3 + (adds(q.r.kind) ? Math.min(1, off / 150) : 2) }]; }),
  // one that costs little or nothing and still does more than what costs more. One shelf at a time
  cheap: (T, tries) => { if (adds(T[0].r.kind)) return []; return Object.values(T.reduce((o, q) => { if (q.c.sum != null && !q.trick) (o[q.r.kind === 'gun' ? q.r.group : ''] ||= []).push(q); return o; }, {})).flatMap((g) => {
    const best = g.map((q) => ({ q, dear: g.filter((z) => z.c.sum > q.c.sum) })).map((o) => ({ ...o, under: o.dear.filter((z) => better(o.q, z) > 0 && Math.abs(val(z) / val(o.q) - 1) > 0.012) })).sort((a, z) => z.under.length - a.under.length)[0]; if (!best || best.under.length < 3 || best.under.length < best.dear.length * 0.75) return [];
    const { q, dear, under } = best, top = q.r.marks > 1 && !q.c.sum ? [q, ...under].map((z) => entry(z.r, z.r.marks, SET[q.r.kind], tries)) : null, still = top && top.slice(1).every((z) => better(top[0], z) > 0) ? ` It stays ahead at MK${q.r.marks}, all marks of it together for ${cost(top[0])}: ${shown(top[0])}.` : '';
    return [{ about: [q, ...under.slice(0, 2)], title: `${q.r.name} does more than ${under.length === dear.length ? 'everything' : `${some(under.length)} of ${some(dear.length)} guns`} that cost${under.length === dear.length ? 's' : ''} more`, why: `${q.c.sum ? `For ${cost(q)}` : 'It is free, and'} it takes out ${shown(q)} riders in full armour a minute. ${under.sort((a, z) => z.c.sum - a.c.sum).slice(0, 4).map((z) => `${named(z)}: ${shown(z)}`).join(', ')}.${still}`, weight: 8.6 + (q.c.sum ? 0 : 1) }]; }); },
  // far ahead of everybody
  ahead: (T) => { const kind = T[0].r.kind; if (kind === 'bike') return [];
    if (adds(kind)) { const c = colOf(kind, 'slow'), v = (q) => c.at(q), l = T.filter((q) => v(q) != null).sort((a, z) => v(z) - v(a)), plain = bullets({}, HOUSE.gap), out = l.filter((q) => v(q) - plain > 12), rest = l.find((q) => !out.includes(q)), say = (q) => c.show(v(q), q); return out.length && out.length < 4 ? [{ about: [...out, rest].slice(0, 3), title: `${list(out.map((q) => q.r.name))} protect${out.length > 1 ? '' : 's'} far better than any other ${kind === 'gear' ? 'bike gear' : 'clothes'}`, why: `Armour starts mending before the next bullet can come: with ${list(out.map((q) => `${named(q)}`))} you can take ${list(out.map(say))} of them, ${HOUSE.gap} s apart. ${named(rest)} is next with ${say(rest)}, and without anything it is ${plain}.`, weight: 8.4 }] : []; }
    const l = T.filter((q) => !q.trick && val(q) != null).sort((a, z) => better(z, a));
    const [a, b] = l; return val(a) > val(b) * 1.25 ? [{ about: [a, b], title: `${a.r.name} is far ahead of every other gun`, why: `It takes out ${shown(a)} riders in full armour a minute, the next best is ${b.r.name} with ${shown(b)}.${a.r.price == null ? ' It is never sold: one contract pays with it.' : ''}`, weight: 7.6 }] : []; },
  // dearer and slower on the whole, but not in everything
  worse: (T) => (T[0].r.kind !== 'bike' ? [] : T.flatMap((q) => { if (!q.c.sum) return []; const b = T.filter((z) => z.c.sum <= q.c.sum * 0.97 && better(z, q) > 0 && Math.abs(val(q) / val(z) - 1) > 0.008).sort((a, z) => better(z, a))[0], w = b && weigh(q, b); return w?.up.length ? [{ about: [q, b], title: `${q.r.name} costs more than ${b.r.name} and is slower`, why: `${cost(q)} against ${cost(b)}: it needs ${shown(q)} for the two roads together, the cheaper one ${shown(b)}. It is ahead only in: ${w.up.slice(0, 4).join(', ')}.`, weight: 7.2 + Math.min(1, q.c.sum / b.c.sum - 1) }] : []; })),
  // practically the same thing at two prices
  twins: (T) => { const out = [], used = new Set(), wear = adds(T[0].r.kind), ok = (q) => !used.has(q) && !q.r.looks && !q.r.plain && q.c.sum && !q.trick; T.forEach((a, i) => { if (!ok(a)) return; const same = [a]; for (const b of T.slice(i + 1)) { const l = same[same.length - 1]; if (!ok(b) || b.r.coin !== a.r.coin || (wear && a.r.slot !== b.r.slot)) continue; const w = weigh(l, b); if (wear ? w.far < 0.01 : w.far < 0.08 && Math.abs(val(l) / val(b) - 1) < 0.006) same.push(b); }
    if (same.length < 2) return; same.forEach((q) => used.add(q)); out.push({ about: same.slice(0, 3), title: `${list(same.map((q) => q.r.name))} are practically the same`, why: wear ? `Both do one thing, ${said(a)}, and cost ${list(same.map(cost))}.` : `They cost ${list(same.map(cost))} and ${a.r.kind === 'bike' ? `need ${list(same.map(shown))} for the two roads together` : `take out ${list(same.map(shown))} riders a minute`}: hardly anybody will feel that.`, weight: wear ? 4.6 : 6.4 }); }); return out; },
  // the step that gives most, and the long stretch after it that gives little
  steps: (T) => { if (T[0].r.kind !== 'bike') return []; const l = [...T].sort((a, z) => a.c.sum - z.c.sum), last = l[l.length - 1]; let best = null; for (let i = 1; i < l.length - 2; i++) { const a = l[i - 1], b = l[i], gain = better(b, a), pay = b.c.sum - a.c.sum, rest = better(last, b), left = last.c.sum - b.c.sum; if (gain > 4 && pay > 0 && rest > 0) { const k = gain / pay / (rest / left); if (!best || k > best.k) best = { a, b, gain, pay, rest, left, k }; } } if (!best || best.k < 2) return [];
    return [{ about: [best.a, best.b, last], title: `After ${best.b.r.name} money buys very little speed`, why: `The step from ${best.a.r.name} up to it costs ${rivets(n0(best.pay))} and saves ${n1(best.gain)} s over the two roads together. The next ${rivets(n0(best.left))}, all the way up to ${last.r.name}, save ${n1(best.rest)} s.`, weight: 7.4 }]; },
  // guns you buy for what they do to somebody, not for the damage: half of what a cheaper plain one does, or less
  tricks: (T) => { const l = T.filter((q) => q.trick && q.c.sum && T.some((z) => !z.trick && z.c.sum && z.c.sum < q.c.sum && val(z) > val(q) * 2)); return l.length < 2 ? [] : [{ about: [...l].sort((a, z) => z.c.sum - a.c.sum).slice(0, 3), title: `${some(l.length)[0].toUpperCase()}${some(l.length).slice(1)} ${T[0].r.kind === 'gun' ? 'guns' : 'bike guns'} hardly hurt anybody`, why: `${l.map((q) => `${named(q)}: ${shown(q)}`).join(', ')} riders a minute. You pay for their trick, and what that is worth isn’t in these numbers. Try them in the shooting range before you change one.`, weight: 5.6 }]; },
  // a lot of money for a little more of the same
  dear: (T) => { if (T[0].r.kind !== 'wear') return []; const c = colOf('wear', 'row'), l = T.filter((q) => q.r.slot === 'suit' && q.c.sum).sort((a, z) => z.c.sum - a.c.sum), top = l.shift(), b = l.sort((a, z) => c.at(z) - c.at(a) || a.c.sum - z.c.sum)[0]; if (!top || !b || top.c.sum < b.c.sum * 1.5 || c.at(top) > c.at(b) * 1.3) return []; return [{ about: [top, b], title: `${top.r.name} costs ${n1(top.c.sum / b.c.sum)} times as much as ${b.r.name}`, why: `It takes ${c.at(top)} bullets, one right after the other, instead of ${c.at(b)}. And it is heavy: ${n1(top.x.tar)} s slower on the asphalt road, the cheaper one ${n1(Math.max(0, b.x.tar))} s.`, weight: 5 }]; },
};
// what they have beside damage. The numbers do not say what that is worth, so these are not weighed against plain guns
const OWNWAY = ['push', 'turn', 'hold', 'grow', 'drag', 'link', 'bring', 'sick'], tricky = (q) => q.r.group !== 'Shop' && q.r.group !== 'Relic' && (q.r.kind === 'gun' || q.r.kind === 'mount') && OWNWAY.some((k) => q.s[k]);
export function candidates(tries = {}) { const T = Object.fromEntries(Object.keys(ROWS).map((k) => [k, ROWS[k].map((r) => { const q = entry(r, 1, SET[k], tries); q.trick = tricky(q); return q; })])); return Object.entries(FIND).flatMap(([kind, f]) => Object.values(T).flatMap((t) => f(t, tries)).map((h) => ({ ...h, kind, about: h.about.map((q) => q.r.key) }))).sort((a, b) => b.weight - a.weight); }
export function standout(tries = {}, most = 10) { const n = {}, seen = new Set(), out = []; for (const h of candidates(tries)) { if (out.length >= most) break; if ((n[h.kind] || 0) >= 2 || seen.has(h.about[0])) continue; n[h.kind] = (n[h.kind] || 0) + 1; seen.add(h.about[0]); out.push(h); } return out; }

// ---- the numbers themselves as columns, and what a kind of damage does -----------------------------------------------
export const rawColumns = (kind) => { const all = ROWS[kind].map((r) => ownOf(r, 1)), keys = [...(all.some((l) => l.some((q) => q.k === 'price')) ? ['price'] : []), ...Array.from({ length: marksOf(kind) - 1 }, (_, i) => `more${i + 2}`), ...Object.keys(WORDS[kind])].filter((k) => all.some((l) => l.some((q) => q.k === k)));
  return keys.map((k) => { const label = all.flat().find((q) => q.k === k).label; return { k: `raw ${k}`, name: k === 'price' ? 'Price' : label.split(',')[0].replace(/ \(.*/, ''), what: `${k === 'price' ? 'What the first one costs' : label}. In the game’s files it is called ${/^more/.test(k) ? 'more' : k}`, good: 0, raw: k }; }); };
export const rawOf = (r, m, tries, k) => ownOf(r, m, tries).find((q) => q.k === k) || null;
export const DOES = { // what Game.aiHit does with each of them, in words
  kinetic: 'Plain bullets: all the damage at once, nothing after it', incendiary: 'Fire: once the armour is gone they burn for a while after every hit, but never all the way down', shock: 'Shock: less damage and longer stuns, and it makes them swerve even through armour',
  corrosive: 'Acid: twice the damage on armour, half of it on the body', cryo: 'Ice: a little less damage, and once the armour is gone they ride slower for a while',
};
export const typeOf = (r) => (r.kind === 'gun' ? gunAt(r.id, 1).damageType : null);
export const stepsOf = (r, tries) => Array.from({ length: r.marks }, (_, i) => (i ? costOf(r, i, tries).next : costOf(r, 1, tries).first));
export const moneyOf = (r, v) => (v == null ? '–' : v ? `${n0(v)} ${r.coin}` : 'free');
// the best thing of every kind for that much scrap, parts included
export const shopping = (max, tries = {}) => [['bike', 'Bike', () => true], ['gun', 'Gun', (r) => r.coin === 'scrap'], ['mount', 'Gun on the bike', () => true], ['wear', 'Suit', (r) => r.slot === 'suit'], ['wear', 'Helmet', (r) => r.slot === 'helmet'], ['gear', 'Bike gear, to be quicker', () => true], ['gear', 'Bike gear, to stay alive', () => true, 'slow']].map(([kind, name, ok, k = WORTH[kind]]) => {
  const c = colOf(kind, k), better = (a, b) => (c.at(a) - c.at(b)) * c.good, shown = (q) => c.show(c.at(q), q);
  const l = ROWS[kind].filter((r) => ok(r) && !r.looks).map((r) => entry(r, 1, SET[kind], tries)).filter((q) => q.c.sum != null && q.c.sum <= max).sort((a, b) => better(b, a) || a.c.sum - b.c.sum); return { name, kind, n: l.length, best: l[0] || null, say: l[0] ? `${cost(l[0])}, ${kind === 'bike' ? `${shown(l[0])} for the two roads` : k === 'slow' ? `${said(l[0])}. You can take ${shown(l[0])} bullets` : kind === 'gear' ? `${said(l[0])}. ${shown(l[0])} on the asphalt road` : `${shown(l[0])} riders a minute`}` : 'nothing yet' };
});
export const scoreIn = (col, q, range) => { const v = read(col, q); if (v == null || typeof v !== 'number' || !range) return null; if (!col.good || ['price', 'sum', 'next', 'far'].includes(col.k)) return range.max ? Math.abs(v) / range.max : 0; const k = (v - range.min) / (range.max - range.min || 1); return col.good > 0 ? k : 1 - k; };

// ---- spiders ---------------------------------------------------------------------------------------------------------
// Every number of one thing on its own spoke. Further out is better, so what is better small (a price, a wait) runs the other way.
// The ring at BEST is the best there is in the game, the one at WORST the worst; there is room beyond both.
// Clothes and bike parts only add to what you have, so there the inner ring is nothing at all: outside it gives, inside it takes.
export const WORST = 0.2, BEST = 0.88, NONE = 0.4;
const LESS = { bike: ['price'], gun: ['price', 'more2', 'more3', 'cd', 'cost', 'spread', 'late', 'second', 'nth', 'grow'], mount: ['price', 'more2', 'more3', 'cd'], wear: ['price', 'wait', 'selfStun', 'gunCd', 'skyfire'] };
LESS.gear = LESS.wear;
const SHORT = {
  bike: { topSpeed: 'Top speed', accel: 'Pull', brake: 'Brakes', grip: 'Grip', maxLean: 'Furthest lean', leanSpeed: 'Into a bend', soil: 'Dirt' },
  gun: { dmg: 'Damage', cd: 'Between shots', cost: 'Charge a shot', pellets: 'Pellets', spread: 'Flies apart', stun: 'Stun', range: 'Reach', boom: 'Bang', blast: 'Blast', push: 'Push', turn: 'Turned for', echo: 'Second hit', late: 'It comes after', hold: 'Holds for', grow: 'Bursts after', drag: 'Weight', link: 'Tied for', share: 'Shared', reach: 'Nerve', learn: 'Learns', most: 'At most', keep: 'Remembers', refund: 'Charge back', burn: 'Burns for', slow: 'Slow for', through: 'Past armour', brake: 'Brakes for', second: 'Other barrel', both: 'Its damage', nth: 'Big one after', final: 'Big one', out: 'Slow after it', lift: 'Throws up' },
  mount: { cd: 'Between shots', dmg: 'Damage', machine: 'Trucks', stun: 'Stun', range: 'Reach', hold: 'Holds for', blast: 'Blast', bring: 'Armour back', sick: 'Ill for', spread: 'Jumps as far as', jumps: 'Jumps', n: 'How many' },
  wear: { plate: 'Armour', life: 'Life', top: 'Top speed', lean: 'Into corners', accel: 'Pull', brake: 'Brakes', focus: 'Bullet time', regen: 'Life a minute', shut: 'Armour, once', grow: 'Life after rides', wait: 'Mending waits', mend: 'Armour mends', recharge: 'Guns recharge', charge: 'Charge', gunCd: 'Between shots', rain: 'Grip in rain', dirt: 'Grip on dirt', draft: 'Slipstream', skyfire: 'Rockets at you', breach: 'Hits on trucks', selfStun: 'Your stuns', gunStun: 'Stuns you give', tank: 'Fuel tank', siphon: 'Fuel after rides', room: 'Bag space', pay: 'Contracts pay' },
};
SHORT.gear = SHORT.wear;
const WHOLE = ['price', 'more2', 'more3', 'pellets', 'nth', 'jumps', 'n'], nice = (v) => { const p = 10 ** Math.floor(Math.log10(v || 1)); return [1, 2, 5, 10].map((k) => k * p).find((k) => k >= v * 0.999); };
const unit = (kind, k) => (k === 'price' || k.startsWith('more') ? (v) => (v ? n0(v) : 'free') : adds(kind) ? (COULD.wear[k] ? pct : signed((v) => `${+v.toFixed(1)}`)) : ((u) => (v) => `${+(+v).toPrecision(3)}${u}`)(/^Seconds|^Quick/.test(WORDS[kind][k]) && k !== 'leanSpeed' ? ' s' : /metres a second/.test(WORDS[kind][k]) ? ' m/s' : /metres/.test(WORDS[kind][k]) ? ' m' : ''));
const peers = (r) => ROWS[r.kind].filter((q) => !q.looks && (r.kind !== 'wear' || q.slot === r.slot)), spokes = new Map();
// where a value lies on its spoke, and the other way round
const scaled = (vals, less) => {
  let lo = Math.min(...vals), hi = Math.max(...vals); if (hi - lo < 1e-9) { const v = hi; [lo, hi] = v ? [0, v * 1.6] : [0, 1]; } const log = lo > 0 && hi / lo >= 6, f = log ? Math.log : (v) => v, g = log ? Math.exp : (v) => v, a = f(lo), b = f(hi), span = BEST - WORST;
  return { lo, hi, log, pos: (v) => { const t = log && v <= 0 ? -1 : (f(v) - a) / (b - a); return Math.max(0.03, Math.min(1, WORST + span * (less ? 1 - t : t))); }, val: (p) => { const t = (p - WORST) / span; return g(a + (less ? 1 - t : t) * (b - a)); }, step: (v) => nice(log ? Math.abs(v) * 0.012 : (hi - lo) / 130) };
};
const around = (vals, less, none) => {
  const s = less ? -1 : 1, up = Math.max(0, ...vals.map((v) => (v - none) * s)), low = Math.max(0, ...vals.map((v) => (none - v) * s)), most = up || low || (none ? 0.2 : 20), least = low || most;
  return { lo: Math.min(none, ...vals), hi: Math.max(none, ...vals), log: false, pos: (v) => { const d = (v - none) * s; return Math.max(0.03, Math.min(1, NONE + (d > 0 ? (d / most) * (BEST - NONE) : (d / least) * (NONE - 0.12)))); }, val: (p) => none + s * (p > NONE ? ((p - NONE) / (BEST - NONE)) * most : ((p - NONE) / (NONE - 0.12)) * least), step: () => nice((up + low || most) / 130) };
};
const middle = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
function spoke(r, k, m) {
  const id = `${r.kind} ${r.kind === 'wear' ? r.slot : ''} ${k} ${m}`; if (spokes.has(id)) return spokes.get(id);
  const none = COULD[r.kind]?.[k], read = (l) => l.map((q) => rawOf(q, m, {}, k)?.was ?? none).filter((v) => typeof v === 'number'), vals = read(peers(r)), all = adds(r.kind) && Math.max(...vals) - Math.min(...vals) < 1e-9 ? read([...ROWS.wear, ...ROWS.gear].filter((q) => !q.looks)) : vals, less = LESS[r.kind].includes(k), S = adds(r.kind) && k !== 'price' ? around(all, less, none) : scaled(all, less);
  const o = { k, name: SHORT[r.kind][k] || (k === 'price' ? 'Price' : `MK${k.slice(4)} costs`), label: k === 'price' ? `Price, ${r.coin}` : k.startsWith('more') ? `MK${k.slice(4)} costs, rivets` : WORDS[r.kind][k], less, ...S, show: unit(r.kind, k), mid: middle(vals), of: peers(r).length, core: vals.length >= peers(r).length };
  { const l = peers(r).map((q) => [q.name, rawOf(q, m, {}, k)?.was ?? none]).filter(([, v]) => typeof v === 'number'), at = (v) => l.filter((q) => q[1] === v).map((q) => q[0]), top = Math.max(...vals), low = Math.min(...vals); o.best = [less ? low : top, at(less ? low : top)]; o.last = [less ? top : low, at(less ? top : low)]; }
  o.snap = (v) => { let x = Math.max(COULD[r.kind]?.[k] === 1 || (S.lo > 0 && !['price', 'more2', 'more3'].includes(k)) ? 1e-3 : adds(r.kind) && k === 'plate' ? -100 : 0, v); const st = WHOLE.includes(k) ? (k === 'price' || k.startsWith('more') ? (x < 200 ? 5 : 10) : 1) : o.step(x); x = Math.round(x / st) * st; return tidy(k === 'pellets' || k === 'nth' ? Math.max(1, x) : x); };
  spokes.set(id, o); return o;
}
const BASE = { wear: ['price', 'plate', 'life', 'lean', 'top', 'accel', 'brake'] };
BASE.gear = BASE.wear;
// the spokes of one thing: what it has, and for clothes what others worn in the same place have. all: whatever any piece of clothing has
export function axesOf(r, m = 1, tries = {}, all = false) {
  const own = ownOf(r, m, tries), have = new Set([...own.map((q) => q.k), ...(BASE[r.kind] || []), ...(r.kind === 'gun' ? ['range'] : []), ...(adds(r.kind) ? Object.keys(WORDS.wear).filter((k) => all || peers(r).some((q) => rawOf(q, 1, {}, k))) : [])]); if (r.price == null) have.delete('price');
  return ['price', 'more2', 'more3', ...Object.keys(WORDS[r.kind])].filter((k) => have.has(k)).map((k) => { const q = own.find((o) => o.k === k), none = COULD[r.kind]?.[k], field = q?.field || slotOf(r, k, m), was = q?.was ?? none, value = q?.value ?? none; return { ...spoke(r, k, m), field, was, value, tried: value !== was, lent: !q || (q.tried && specOf(r, m)[k] === undefined) }; });
}
// what somebody else has on the same spoke, or null
export const onSpoke = (r, m, tries, k) => (k === 'price' && r.price == null ? null : rawOf(r, m, tries, k)?.value ?? COULD[r.kind]?.[k] ?? null);
// what it comes to, on spokes: the columns a number can be better or worse in, without money and without what the first spider shows already
export const playOf = (kind) => COLUMNS[kind].filter((c) => !c.text && c.good && !['price', 'sum', 'next', 'far'].includes(c.k) && !c.k.startsWith('bar-') && c.show !== pct && !(adds(kind) && ['plate', 'life'].includes(c.k)));

// ---- which number to turn to get somewhere ------------------------------------------------------------------------------
const LEVER = {
  bike: { top: 'topSpeed', dirtTop: 'topSpeed', to100: 'accel', to200: 'accel', stop: 'brake', bend: 'grip', dirtBend: 'grip', tip: 'leanSpeed', tar: 'topSpeed', dirt: 'topSpeed', both: 'topSpeed' },
  gun: { out100: 'dmg', out0: 'dmg', minute: 'dmg', crowd: 'dmg', plate: 'dmg', flesh: 'dmg', hit: 'dmg', chargePlate: 'dmg', chargeFlesh: 'dmg', rate: 'cd', shots: 'cost', again: 'cost', stun: 'stun', reach: 'range' },
  mount: { out100: 'dmg', out0: 'dmg', minute: 'dmg', crowd: 'dmg', plate: 'dmg', flesh: 'dmg', hit: 'dmg', wait: 'cd', machine: 'machine', stun: 'stun', reach: 'range' },
  wear: { plate: 'plate', life: 'life', slow: 'plate', row: 'plate', per: 'plate', tar: 'lean', dirtTime: 'dirt' },
};
LEVER.gear = LEVER.wear;
export const leverOf = (r, m, c, tries = {}) => { const k = LEVER[r.kind][c.k] || (c.show === pct ? c.k : null), a = k && axesOf(r, m, tries, true).find((q) => q.k === k); return a && a.value !== undefined ? a : null; };
const far1 = (c, v, to) => (v === to ? 0 : !Number.isFinite(v) || !Number.isFinite(to) ? Infinity : Math.abs(v - to)), readAs = (c, q) => c.at(q) ?? Infinity; // never happens: endlessly long
// tries one value after the other and comes closer. Hands out the best so far each time, so that whoever asks can take a breath in between
export function* seek(r, m, set, tries, c, target, turns = 11) {
  const a = leverOf(r, m, c, tries); if (!a) return; const wide = a.log ? [a.lo / 5, a.hi * 5] : [Math.min(0, a.lo, a.lo - (a.hi - a.lo)), a.hi + (a.hi - a.lo) * 2], at = (v) => { const x = a.snap(v); return [x, readAs(c, entry(r, m, set, change(tries, r, a.field, x, a.was)))]; };
  let best = [a.value, readAs(c, entry(r, m, set, tries))]; const take = (t) => { if (far1(c, t[1], target) < far1(c, best[1], target) || (!Number.isFinite(best[1]) && Number.isFinite(t[1]) && Number.isFinite(target))) best = t; return t; }, L = take(at(wide[0])); yield best; const H = take(at(wide[1])); yield best; const up = H[1] > L[1];
  let [lo, hi] = wide; for (let i = 0; i < turns; i++) { const mid = a.log ? Math.sqrt(lo * hi) : (lo + hi) / 2, t = take(at(mid)); yield best; if (far1(c, t[1], target) === 0) break; if (t[1] < target === up) lo = mid; else hi = mid; }
}
// what the first one has to cost for all of it to come to that
export function priceFor(r, m, tries, sum) { const at = (p) => costOf(r, m, change(tries, r, 'price', p, r.price)).sum, a = spoke(r, 'price', 1); let lo = 0, hi = Math.max(50, sum * 1.2); if (at(0) >= sum) return 0; for (let i = 0; i < 24; i++) { const p = (lo + hi) / 2; if (at(p) < sum) lo = p; else hi = p; } return a.snap((lo + hi) / 2); }
