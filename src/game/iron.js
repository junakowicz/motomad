import { ROADS, SETTLEMENTS } from './rpg.js';
import { levelFromXp } from './skills.js';
import { GEAR } from './gear.js';
import { item } from './rack.js';
import { heldBy, listPrice } from './barter.js';
import { haulOf } from './haul.js';
import { SLOTS } from './faction.js';
import { DAMAGE_TYPES, UNIQUES, gunCount, loadArsenal, saveArsenal } from './weapons.js';

// ---------------------------------------------------------------------------
// RELICS, AND WHO PAYS WITH THEM. Nobody sells one: people give them away for
// work that is hard. Every relic turns up in about five towns, and in each of
// them for more than one kind of work:
//
//   iron    a job on the board, one road (rpg.js, contractsAt)
//   haul    a long haul that repeats, three roads at least (haulKinds.js)
//   fight   a job on foot that is done once (FIGHTS below, brawl/jobs.js)
//   tale    the story it comes out of, told once (tales/)
//
//   payFor(s, town, kind)   what that kind of work pays there now: { key, again, left }, or null when nobody there has any.
//                           The same answer for as long as it stands (TURN rides), unless you have got the thing somewhere else
//   nowAt(s)                all of it, everywhere, the closest first
//   won(s, key)             it is yours -> { state, name, n }, n: how many you have now. had: you have one and need no second
//
// What you have not got comes first, and of that what suits your level. Guns can come
// again: one more is for one of your riders (again: true). Whatever you wear or hang on
// the bike comes once, because one of it is enough for everybody who rides with you. Only a
// story can still end with one that you have, and then somebody buys it from you: swap().
//
//   the save   rpg.iron { 'gorge:haul': turn }   what you have already had there. Read it through spentAt()
// ---------------------------------------------------------------------------
export const RELICS = { // fits: the level from which it is something for you. in: where people have one, its own town first. tale: the story it comes out of
  'gear:postbag': { fits: 3, in: ['lowwater', 'ember', 'brine', 'kampong', 'lastlight'], tale: 'latepost' },
  'gun:matchstick': { fits: 4, in: ['gorge', 'ember', 'pinehollow', 'neon', 'brine'] },
  'gun:openwide': { fits: 4, in: ['brine', 'ember', 'highcliff', 'gullport', 'lowwater'], tale: 'dentist' },
  'wear:lid:eleven': { fits: 5, in: ['kampong', 'neon', 'brine', 'highcliff', 'monomer'], tale: 'rivercup' },
  'gun:whitenoise': { fits: 6, in: ['neon', 'gorge', 'kampong', 'noon', 'tomorrow'] },
  'wear:suit:oilskin': { fits: 6, in: ['ember', 'lastlight', 'gullport', 'verde', 'lowwater'], tale: 'nan' },
  'gun:peckingorder': { fits: 8, in: ['gullport', 'ember', 'lastlight', 'verde', 'oracle'] },
  'gear:icebox': { fits: 8, in: ['gullport', 'highcliff', 'gantry', 'mothercap', 'monomer'], tale: 'ice' },
  'gun:brinedog': { fits: 10, in: ['brine', 'gullport', 'pinehollow', 'highcliff', 'noon'] },
  'gear:beads': { fits: 10, in: ['oracle', 'lastlight', 'verde', 'tomorrow', 'marrow'], tale: 'monks' },
  'gun:twoweeks': { fits: 13, in: ['bitomer', 'neon', 'gantry', 'tomorrow', 'lowwater'], tale: 'lastday' },
  'gun:thelull': { fits: 14, in: ['highcliff', 'pinehollow', 'oracle', 'gantry', 'marrow'] },
  'gun:hearthbreaker': { fits: 16, in: ['pinehollow', 'ember', 'gorge', 'lastlight', 'mothercap'] },
  'gun:jointcustody': { fits: 18, in: ['tomorrow', 'gorge', 'kampong', 'lowwater', 'monomer'], tale: 'halves' },
  'wear:knuckle': { fits: 18, in: ['highcliff', 'pinehollow', 'oracle', 'marrow', 'bitomer'], tale: 'ropes' },
  'gun:thunderhead': { fits: 20, in: ['verde', 'kampong', 'mothercap', 'monomer', 'bitomer'] },
  'gun:pullup': { fits: 22, in: ['verde', 'oracle', 'lastlight', 'noon', 'gantry'], tale: 'reunion' },
  'wear:suit:lastlift': { fits: 24, in: ['gantry', 'noon', 'tomorrow', 'marrow', 'bitomer'], tale: 'lastlift' },
  'gun:falsealarm': { fits: 26, in: ['gorge', 'neon', 'noon', 'mothercap', 'marrow'], tale: 'cavein' },
  'gun:thetaxman': { fits: 28, in: ['kampong', 'gullport', 'gantry', 'lowwater', 'bitomer'] },
};
export const KEYS = Object.keys(RELICS), KINDS = ['iron', 'haul', 'fight', 'tale'];
// the jobs on foot that pay with one, by their name in brawl/jobs.js, and where they are
// All of them are hard ones. Everybody there has something else to do as well, and pays for that with something else
export const FIGHTS = { wages: 'ember', patient: 'brine', oracle: 'oracle', gullport: 'gullport', verde: 'verde', neon: 'neon', gorge: 'gorge', lowwater: 'lowwater', fuel: 'gantry', marrow: 'marrow' };
export const CHANCE = { iron: 0.17, haul: 0.12 };
const TURN = 8, SPARE = 0.2; // rides that an offer stands, how often there is one, and how many of them are a second one once you have riders to give it to
export const most = () => 1 + SLOTS.length; // one for you and one for every rider you can have, as in copy.js

const hash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0; return (h ^ (h >>> 15)) >>> 0; }, roll = (t) => hash(t) / 4294967296;
const cut = (key) => { const i = key.indexOf(':'); return [key.slice(0, i), key.slice(i + 1)]; };
const rides = (s) => (Number.isFinite(s.legsRidden) ? Math.max(0, s.legsRidden) : 0);

// ---- one of them
export function relic(key) { // -> { key, kind, id, name, color, text, does } or null
  const [kind, id] = cut(key || ''); if (!Object.hasOwn(RELICS, key || '')) return null; if (kind === 'gun') { const u = UNIQUES[id]; return { key, kind, id, name: u.name, color: DAMAGE_TYPES[u.damageType].color, text: u.blurb, does: u.does || '' }; }
  const q = kind === 'gear' ? GEAR[id] : item(id); return { key, kind, id, name: q.name, color: '#e0bd7c', text: q.text, does: q.does || '' };
}
// how somebody says it who has one to give away: a pistol called MATCHSTICK, or another MATCHSTICK
const SAYS = { pistol: 'a pistol', smg: 'a submachine gun', scatter: 'a scattergun', rail: 'a rail gun', thumper: 'a launcher', suit: 'a suit', helmet: 'a helmet', shoulders: 'a shoulder guard' };
export function called(key, again = false) { const q = relic(key), what = q && (q.kind === 'gun' ? UNIQUES[q.id].base : q.kind === 'wear' ? item(q.id).slot : null); return !q ? '' : again ? `another ${q.name}` : `${SAYS[what] || 'something'} called ${q.name}`; }
export const canRepeat = (key) => cut(key)[0] === 'gun';
export function mine(s, key, a = loadArsenal()) { const [kind, id] = cut(key); return kind === 'gun' ? gunCount(key, a) : +(kind === 'gear' ? !!s.gear?.includes?.(id) : Array.isArray(s.wear) && s.wear.includes(id)); }
// how many there are, with what you have left on somebody’s shelf
export const about = (s, key, a = loadArsenal()) => mine(s, key, a) + (heldBy(s, key)?.n || 0);
export const lacking = (s, a = loadArsenal()) => KEYS.filter((k) => !about(s, k, a));

// ---- what a piece of work pays
const phase = (town, kind) => hash(`${town} ${kind}`) % TURN;
export const turnOf = (s, town, kind) => Math.floor((rides(s) + phase(town, kind)) / TURN);
const left = (s, town, kind) => TURN - ((rides(s) + phase(town, kind)) % TURN);
const spentAt = (s, town, kind) => { const v = s.iron && typeof s.iron === 'object' ? s.iron[`${town}:${kind}`] : null; return Number.isFinite(v) ? v : null; };
export const seasoned = (s) => levelFromXp(s.xp) >= 3 && rides(s) > 0; // a level can come from anywhere, a ride out here only from out here

// which one. The highest number wins, so nothing else changes when one of them drops out of the list
const draw = (list, seed) => list.reduce((b, k) => { const v = hash(`${seed} ${k}`); return !b || v > b[1] ? [k, v] : b; }, null)?.[0] || null;
function pick(s, town, kind, seed, a, only) {
  const lvl = levelFromXp(s.xp), all = lacking(s, a).filter(only), here = (k) => RELICS[k].in.includes(town), fit = all.filter((k) => RELICS[k].fits <= lvl), more = KEYS.filter((k) => canRepeat(k) && only(k) && about(s, k, a) && about(s, k, a) < most());
  if (more.length && (!all.length || (s.founded && kind !== 'fight' && roll(`${seed} more`) < SPARE))) { const near = more.filter(here); return { key: draw(near.length ? near : more, seed), again: true }; }
  const near = fit.filter(here), key = draw(near.length ? near : fit, seed) || all.sort((x, y) => RELICS[x].fits - RELICS[y].fits)[0]; return key ? { key, again: false } : null;
}
// kind: 'iron' | 'haul', or 'fight' with the job’s name
export function payFor(s, town, kind, id = '', a = loadArsenal()) {
  if (!seasoned(s) || !SETTLEMENTS[town]) return null;
  if (kind === 'fight') return FIGHTS[id] === town ? pick(s, town, kind, `${town} ${id}`, a, (k) => !k.startsWith('gear:')) : null; // done once, so it stands until then
  const t = turnOf(s, town, kind), seed = `${town} ${kind} ${t}`, n = lacking(s, a).length; if (spentAt(s, town, kind) === t || !(roll(seed) < CHANCE[kind] * (n ? 1 : 0.5))) return null;
  const q = pick(s, town, kind, seed, a, () => true); return q && { ...q, turn: t, left: left(s, town, kind) };
}
export const spent = (s, town, kind, turn) => ({ ...s, iron: { ...(s.iron && typeof s.iron === 'object' && !Array.isArray(s.iron) ? s.iron : {}), [`${town}:${kind}`]: turn } });

// ---- where they are now
export function roadsTo(from) { const far = { [from]: 0 }, line = [from]; while (line.length) { const at = line.shift(); for (const r of ROADS) for (const [x, y] of [[r.a, r.b], [r.b, r.a]]) if (x === at && far[y] === undefined) { far[y] = far[at] + 1; line.push(y); } } return far; }
// fights: is that job still to be done? tales: does somebody still ask for that story? What nobody can say yet counts as yes
export function nowAt(s, { a = loadArsenal(), fights = () => true, tales = () => true } = {}) {
  const far = roadsTo(s.location), out = [], h = haulOf(s), add = (key, town, kind, more = {}) => out.push({ key, town, kind, roads: far[town] ?? 99, left: null, again: about(s, key, a) > 0, ...more });
  for (const town of Object.keys(SETTLEMENTS)) for (const kind of ['iron', 'haul']) { const q = payFor(s, town, kind, '', a); if (q) add(q.key, town, kind, { left: q.left }); }
  for (const id of Object.keys(FIGHTS)) { const q = fights(id) && payFor(s, FIGHTS[id], 'fight', id, a); if (q) add(q.key, FIGHTS[id], 'fight', { id }); }
  for (const key of KEYS) { const T = RELICS[key].tale; if (T && !h.done[T] && (canRepeat(key) || !about(s, key, a)) && tales(T)) add(key, RELICS[key].in[0], 'tale', { id: T }); }
  return out.sort((x, y) => x.roads - y.roads || KINDS.indexOf(x.kind) - KINDS.indexOf(y.kind));
}

export const swap = (key) => 5 * Math.round((listPrice(key) * 0.25) / 5); // scrap for one you have no use for

// ---- it is yours. A gun goes to the others of its kind and is as good as they are; the first one goes into your hand
export function won(s, key, { real = true, hand = false } = {}) {
  const q = relic(key), a = loadArsenal(), n = q ? mine(s, key, a) : 0; if (!q) return { state: s, name: null, n: 0 };
  if (q.kind === 'gun') { if (n >= most()) return { state: s, name: q.name, n, had: 1 }; if (real) { if (n) a.extra = { ...a.extra, [key]: n }; else { a.owned = { ...a.owned, [q.id]: 1 }; if (hand) a.equipped = q.id; } saveArsenal(a); } return { state: s, name: q.name, n: n + 1 }; }
  if (n) return { state: s, name: q.name, n, had: 1 };
  return { state: q.kind === 'gear' ? { ...s, gear: [...(s.gear || []), q.id], fuelMax: s.fuelMax + (GEAR[q.id].tank || 0) } : { ...s, wear: [...(Array.isArray(s.wear) ? s.wear : []), q.id] }, name: q.name, n: 1 };
}
