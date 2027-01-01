// ---------------------------------------------------------------------------
// The clothes rack: what to wear, who sells it, whose it is and who has it on.
// And what it is good for (STATS): a door on your chest stops a bullet and does
// not help in a corner. The twelve regulars wear theirs for the look of it:
// they stay exactly as good as they were.
//   ids: 'suit:hide', 'lid:bucket', 'cape' (suits.js, lids.js, wear.js)
//   yours: rpg `wear`, a list of ids. On you: style { suit, lid, wear: { slot: [id, colour] } }
//   on somebody who rides with you: crew entry `dress`, the same three, where
//   undefined is their own and null is nothing
// ---------------------------------------------------------------------------
import { SUITS } from './suits.js';
import { LIDS } from './lids.js';
import { WEAR, SLOTS, fits } from './wear.js';
import { SUM, addMods } from './mods.js';
import { areaOf } from './regions.js';

export const SECTIONS = [['suit', 'SUIT'], ['helmet', 'HELMET'], ...SLOTS];
const FREE = ['suit:race', 'lid:road', 'lid:cross'];
export function item(id) {
  const [a, b] = id.split(':'), d = b ? (a === 'suit' ? SUITS : LIDS)[b] : WEAR[a];
  return d && { id, key: b || a, slot: a === 'suit' ? 'suit' : a === 'lid' ? 'helmet' : d.slot, name: d.name, price: d.price || 0, towns: d.towns || [], from: d.from || null, /* a relic: the town its long haul begins in, and nobody sells it */ text: d.text, colours: d.colours || null };
}
export const ITEMS = [...Object.keys(SUITS).map((k) => `suit:${k}`), ...Object.keys(LIDS).map((k) => `lid:${k}`), ...Object.keys(WEAR)].map(item);
export const inSlot = (slot) => ITEMS.filter((q) => q.slot === slot);
export const stock = (town) => ITEMS.filter((q) => q.towns.includes(town)).sort((a, b) => SECTIONS.findIndex((s) => s[0] === a.slot) - SECTIONS.findIndex((s) => s[0] === b.slot) || b.price - a.price);
// the first area with a dealer for it, and who may give it away: people there, and those one area before, as with guns (weapons.js soldFrom)
export const wornFrom = (id) => Math.min(...(item(id)?.towns || []).map(areaOf), 9), wornIn = (town, id) => areaOf(town) >= wornFrom(id) - 1;
export const owns = (s, id) => FREE.includes(id) || (Array.isArray(s.wear) && s.wear.includes(id));
export const wearPrice = (q, town, s) => Math.round(q.price * (s.vouch?.[town] ? 0.75 : 1)); // the same deal a friend of the town gets on everything
export function buyWear(s, id, town) { // -> new state, or null
  const q = item(id), cost = q && wearPrice(q, town, s);
  return !q || owns(s, id) || !q.towns.includes(town) || s.scrap < cost ? null : { ...s, scrap: s.scrap - cost, wear: [...(s.wear || []), id] };
}

// st: a style, or somebody's `dress`
export const onNow = (st, slot) => (slot === 'suit' ? (st?.suit === undefined ? undefined : `suit:${st.suit || 'race'}`) : slot === 'helmet' ? (st?.lid ? `lid:${st.lid}` : undefined) : st?.wear?.[slot] === undefined ? undefined : st.wear[slot]?.[0] || null);
export function putOn(st, id, colour) {
  const q = item(id); if (!q) return st; if (q.slot === 'suit') return { ...st, suit: q.key === 'race' ? null : q.key }; if (q.slot === 'helmet') return { ...st, lid: q.key };
  return { ...st, wear: { ...st?.wear, [q.slot]: [q.key, colour ?? q.colours?.[0] ?? null] } };
}
export function takeOff(st, slot, own = false) { // own: back to what they came in, for the crew
  const n = { ...st }; if (slot === 'suit') { if (own) delete n.suit; else n.suit = null; } else if (slot === 'helmet') delete n.lid; else { n.wear = { ...n.wear }; if (own) delete n.wear[slot]; else n.wear[slot] = null; }
  return n;
}
// a save may name something this version does not have
export const known = (st) => (!st ? st : { ...st, suit: SUITS[st.suit] || st.suit === null ? st.suit : undefined, lid: LIDS[st.lid] ? st.lid : undefined, wear: st.wear && typeof st.wear === 'object' ? Object.fromEntries(Object.entries(st.wear).filter(([, v]) => !v || WEAR[v[0]])) : undefined });

// somebody's own look with what you dressed them in over it
export function dressed(look, d) {
  d = known(d); if (!d) return look; const L = { ...look }; if (d.suit !== undefined) L.suit = d.suit; if (d.lid) L.lid = d.lid;
  if (d.wear) L.wear = [...(look.wear || []).filter(([id]) => d.wear[WEAR[id]?.slot] === undefined), ...Object.values(d.wear).filter(Boolean)]; return L;
}
// ---- what it is good for ------------------------------------------------------------
// The same names as town gear (gear.js) and perks. plate and life are added
// (a pistol round is 25, plain armour is 90), everything else is a factor.
// Five suits give something back (grown.js). regen: life a minute while nobody hits you;
// shut: armour that comes back once, when all of it is gone; grow: per cent of your life
// after a ride out in the wasteland; those are added too. wait: how long the armour waits
// before it starts to mend. What they do is in life.js.
// Your own leathers and the lid the bike came with are the zero of all of it.
export const STATS = {
  'suit:rags': { plate: 5, lean: 1.04 }, 'suit:jacket': { plate: 12 }, 'suit:robe': { plate: 5, dirt: 1.05, mend: 1.15 }, 'suit:hide': { plate: 20, lean: 0.98 }, 'suit:scrap': { plate: 32, lean: 0.95, accel: 0.98 },
  'suit:hazard': { plate: 5, life: 20, rain: 1.08 }, 'suit:combat': { plate: 36, lean: 0.97 }, 'suit:power': { plate: 55, life: 10, lean: 0.93, accel: 0.96 },
  'suit:mycelium': { plate: 8, grow: 10, mend: 1.08 }, 'suit:chitin': { plate: 48, mend: 0.5, lean: 0.97 }, 'suit:healing': { plate: 4, regen: 15 }, 'suit:polymer': { plate: 14, shut: 45, mend: 0.85 }, 'suit:bionic': { plate: 18, wait: 0.7, selfStun: 0.9, accel: 0.98 },
  'suit:oilskin': { plate: 16, life: 10, rain: 1.19, wait: 0.88 }, 'suit:lastlift': { plate: 26, life: 10, selfStun: 0.72, lean: 0.98 }, 'lid:eleven': { plate: 2, draft: 1.12, focus: 1.08 }, knuckle: { plate: 9, regen: 4 }, // four that nobody sells
  'lid:cap': { plate: -6, focus: 1.12 }, 'lid:wrap': { plate: -6, mend: 1.12 }, 'lid:open': { plate: -3, focus: 1.1 }, 'lid:bucket': { plate: 14, focus: 0.94 }, 'lid:miner': { plate: 8, dirt: 1.02 }, 'lid:riot': { plate: 9, selfStun: 0.94 },
  'lid:plate': { plate: 17, focus: 0.94 }, 'lid:combat': { plate: 14 }, 'lid:mask': { life: 12 }, 'lid:horn': { plate: 10, gunStun: 1.06 }, 'lid:power': { plate: 22, lean: 0.98 },
  crest: { draft: 1.05 }, nails: { plate: 3 }, saw: { plate: 6 }, dreads: { focus: 1.05 }, tail: { lean: 1.02 }, feathers: { draft: 1.03 }, topknot: { focus: 1.04 }, antlers: { plate: 4, gunStun: 1.03 }, lamp: { focus: 1.04 }, aerials: { skyfire: 0.93 }, hood: { plate: 7 },
  gas: { life: 6 }, weld: { plate: 6 }, grille: { plate: 4 },
  tyre: { plate: 8 }, spikes: { plate: 6, gunStun: 1.03 }, pelt: { life: 10 }, ruff: { focus: 1.06 }, plank: { plate: 11, lean: 0.98 },
  spanner: { breach: 1.08 }, bottles: { mend: 1.12 }, cape: { draft: 1.05 }, coat: { plate: 4, rain: 1.04 }, hump: { top: 1.01, draft: 1.03 }, humpalu: { top: 1.01, lean: 1.02 }, spine: { plate: 10 },
  chain: { plate: 5 }, rope: { brake: 1.02 }, scarf: { mend: 1.06 }, tools: { recharge: 1.04 }, pots: { plate: 3 },
};
export { addMods };
export const worn = (st) => { st = known(st) || {}; return [st.suit && `suit:${st.suit}`, st.lid && `lid:${st.lid}`, ...Object.values(st.wear || {}).map((v) => v?.[0])].filter((id) => id && item(id)); };
export const wearMods = (st) => worn(st).filter((id) => id.includes(':') || fits(st, id)).reduce((m, id) => addMods(m, STATS[id]), {}); // st: a style, or somebody's `dress`; no room for it, so it is not on you
const pc = (v) => `${Math.round(Math.abs(v - 1) * 100)}%`, SAY = {
  plate: (v) => `${v > 0 ? '+' : '−'}${Math.abs(v)} armour`, life: (v) => `${v > 0 ? '+' : '−'}${Math.abs(v)} life`,
  top: (v) => `${pc(v)} ${v > 1 ? 'more' : 'less'} top speed`, lean: (v) => `leans into corners ${pc(v)} ${v > 1 ? 'faster' : 'slower'}`, accel: (v) => `${pc(v)} ${v > 1 ? 'more' : 'less'} acceleration`, brake: (v) => `${pc(v)} stronger brakes`, focus: (v) => `${pc(v)} ${v > 1 ? 'more' : 'less'} bullet time`,
  regen: (v) => `${v} life a minute while nobody hits you`, shut: (v) => `${v} armour back once, when all of it is gone`, grow: (v) => `${v}% life back after a wasteland ride`,
  wait: (v) => `armour starts mending ${pc(v)} ${v < 1 ? 'sooner' : 'later'}`, mend: (v) => `armour mends ${pc(v)} ${v > 1 ? 'faster' : 'slower'}`, recharge: (v) => `guns recharge ${pc(v)} faster`, rain: (v) => `${pc(v)} more grip in the rain`, dirt: (v) => `${pc(v)} more grip on dirt`, draft: (v) => `${pc(v)} more slipstream`,
  skyfire: (v) => `${pc(v)} fewer rockets`, breach: (v) => `${pc(v)} more damage to machines`, selfStun: (v) => `stuns wear off ${pc(v)} sooner`, gunStun: (v) => `your hits stun ${pc(v)} longer`,
}, LESS = ['skyfire', 'selfStun', 'wait'];
// -> [{ text, bad }], armour first
export const statLines = (m) => Object.keys(SAY).filter((k) => m?.[k] != null && (SUM.includes(k) ? Math.round(m[k]) !== 0 : Math.round((m[k] - 1) * 100) !== 0)).map((k) => ({ text: SAY[k](m[k]), bad: SUM.includes(k) ? m[k] < 0 : LESS.includes(k) ? m[k] > 1 : m[k] < 1 }));

// How a thing compares with what is on in its place: what you gain and lose by changing.
// drop: the other way round, what is gone when you take it off.
// -> { cur: what is there now, or null, lost: [others there is no room for with it on], back: [others that count again],
//      tight: 'helmet' or 'suit', whatever leaves no room for it, so it does nothing
//      rows: [{ k, name, was, is, good }] } was and is ready to print; good: true, false, or null for no change
const NAMES = { plate: 'armour', life: 'life', top: 'top speed', lean: 'leaning speed', accel: 'acceleration', brake: 'brakes', focus: 'bullet time', regen: 'life a minute', shut: 'armour back, once', grow: 'life after a ride', wait: 'mending delay', mend: 'armour mending', recharge: 'gun recharge', rain: 'rain grip', dirt: 'dirt grip', draft: 'slipstream', skyfire: 'rockets at you', breach: 'damage to machines', selfStun: 'time stunned', gunStun: 'stun of your hits' };
const counts = (st) => worn(st).filter((id) => id.includes(':') || fits(st, id)), sumOf = (ids) => ids.reduce((m, id) => addMods(m, STATS[id]), {});
const show = (k, v) => { const n = SUM.includes(k) ? Math.round(v || 0) : Math.round(((v ?? 1) - 1) * 100); return [n, n ? `${n > 0 ? '+' : '−'}${Math.abs(n)}${SUM.includes(k) && k !== 'grow' ? '' : '%'}` : '0']; };
export function compare(st, id, drop = false) {
  st = known(st) || {}; const q = item(id), at = onNow(st, q.slot), had = counts(st), has = counts(drop ? takeOff(st, q.slot, true) : putOn(st, id));
  const tight = (drop ? had : has).includes(id) ? null : ['lid', 'face'].includes(q.slot) ? 'helmet' : 'suit', off = had.filter((x) => !has.includes(x)), on = has.filter((x) => !had.includes(x));
  const a = sumOf(off), b = sumOf(tight && !drop ? [id] : on); // no room for it: at least say what it would do
  const rows = Object.keys(NAMES).filter((k) => a[k] != null || b[k] != null).map((k) => { const [m, was] = show(k, a[k]), [n, is] = show(k, b[k]); return { k, name: NAMES[k], was, is, good: m === n ? null : LESS.includes(k) ? n < m : n > m }; }).filter((r) => r.was !== '0' || r.is !== '0');
  return { cur: at && at !== 'suit:race' ? item(at) : null, lost: off.filter((x) => x !== at && x !== id).map(item), back: on.filter((x) => x !== id).map(item), tight, rows };
}

// one in every town, always the dealer
export const RACK = {
  ember: 'Couriers left these clothes here and never came back for them. They’re still good.',
  brine: 'All of this was washed ashore, and I dried it. The salt keeps the moths away.',
  pinehollow: 'Loggers bring me their old clothes. The antlers and the pelts come out of this wood.',
  lastlight: 'People forget their clothes in the lamp room. Only one man ever came back for his, and he got them.',
  oracle: 'The monks kept the clothes of the old workers. Some of those workers were machines.',
  highcliff: 'It’s cold up here, so everything I sell is warm, or at least thick.',
  gullport: 'All of this was smuggled in by ship. That’s my trade, or it used to be.',
  verde: 'My patients left these here. I’ve washed them and patched the holes.',
  neon: 'People here like to dress up, so I’ve always got a good choice.',
  gorge: 'These are old mine stores. They stopped falling rocks, so they’ll stop the wind.',
  kampong: 'My cousins sewed everything on this rack. My uncle only drinks.',
  lowwater: 'The label on the crate says: item forty, clothing, dry. It took a week to read.',
  mothercap: 'Every piece here has been worn by somebody else. I’ve aired them all.',
  noon: 'Cover your skin, or the sun will burn you. The mirrors make it worse.',
  gantry: 'This was made for the flights. None of them left, so it’s all new.',
  tomorrow: 'These are samples for visitors. Nobody has ever told me to stop offering them.',
  monomer: 'These are seconds, clothes with small faults. One sleeve may be a bit longer.',
  marrow: 'The walls brought these in at night. They’re clean, but I don’t know who wore them.',
  bitomer: 'This is sixty years of lost property from the offices. Some people even left their trousers.',
};
