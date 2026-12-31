import { GOODS, PLAIN } from '../goods.js';
import { bagSize, bagCount, bagged } from '../barter.js';
import { item, owns } from '../rack.js';
import { LOST, WEAPONS, gunCount, handGun, loadArsenal, saveArsenal } from '../weapons.js';
import { MOST } from '../copy.js';
import { MELEE, hasBlow, meleeWorth } from '../melee.js';
import { KINDS } from './kinds.js';
import { ROUGHS } from './roughs.js';
import { roadOf } from './road.js';
import { dice } from './hex.js';

// ---------------------------------------------------------------------------
// WHAT THE FALLEN LEAVE. Everybody who fights you on the road has a pack, made
// up before the fight: the gun in their hand, what they wear, a little scrap and
// a thing or two to trade with. Whoever is still lying there when it is over
// leaves it; whoever got away took it along. Animals leave a hide.
//
//   a thing   { k, n }   scrap      so many
//                        good:id    goods.js. These take up room in your bag
//                        gun:id     a gun that still works. A real find
//                        melee:id   what they hit with, when it is still good (melee.js)
//                        wear:id    a suit or a lid without a hole in it (rack.js)
//                        junk:base  a gun that does not work any more, for its metal: scrap
//                        hide:kind  scrap as well
//
// A pile is what lies there now, and it is in the save (rpg.road.pile) until you
// have gone through it, so closing the page loses nothing and gives nothing twice.
// ---------------------------------------------------------------------------
export const FIND = { gun: { smg: 0.04, scatter: 0.04, rail: 0.025, thumper: 0.025 }, suit: 0.007, lid: 0.016, bandage: 0.06, powder: 0.03, mortar: 0.012, melee: 20 }; // how likely it is that somebody has one that is any good. melee: so much divided by its price
const JUNK = { pistol: 2, smg: 2, scatter: 3, rail: 4, thumper: 5 }, HIDE = { rat: 1, coyote: 2, lizard: 3, scorpion: 4 }, MANY = [0.62, 0.95]; // no goods, one, or two of them
const pick = (r, l) => l[Math.floor(r() * l.length)];

// what this one has on them. rich: more or less than people usually do
export function packOf(a, seed, { rich = 1 } = {}) {
  const r = dice(seed), o = []; if (a.beast) return a.hide === 0 ? [] : [{ k: `hide:${a.beast}`, n: Math.max(1, Math.round(HIDE[a.beast] * (a.scale > 2 ? 3 : 1))) }];
  o.push({ k: 'scrap', n: Math.round((1 + r() * 2) * rich) }); const b = a.gun?.base, g = b && r() < (FIND.gun[b] || 0); if (b && a.armed === false) o[0].n += JUNK[b]; else if (b) o.push(g ? { k: `gun:${b}`, n: 1 } : { k: `junk:${b}`, n: JUNK[b] }); // no gun on them: a little more scrap instead
  const m = r(), n = m < MANY[0] ? 0 : m < MANY[1] ? 1 : 2; for (let i = 0; i < n; i++) o.push({ k: `good:${pick(r, PLAIN)}`, n: 1 }); if (r() < FIND.bandage) o.push({ k: 'good:bandage', n: 1 }); if (r() < FIND.powder) o.push({ k: 'good:powder', n: 1 });
  if (a.rough != null) { const R = a.suit || a.lid ? a : ROUGHS[a.rough % ROUGHS.length]; if (r() < FIND.suit && item(`suit:${R.suit}`)) o.push({ k: `wear:suit:${R.suit}`, n: 1 }); if (r() < FIND.lid && item(`lid:${R.lid}`)) o.push({ k: `wear:lid:${R.lid}`, n: 1 }); }
  if (r() < FIND.mortar) o.push({ k: 'good:mortar', n: 1 }); const m2 = a.armed === false && MELEE[a.fist?.id]; if (m2?.price && r() < FIND.melee / m2.price) o.push({ k: `melee:${a.fist.id}`, n: 1 }); return o; // new ones at the end, so that nothing before them changes
}
const split = (k) => { const i = k.indexOf(':'); return i < 0 ? [k, ''] : [k.slice(0, i), k.slice(i + 1)]; };
const real = (t) => { if (!t || typeof t.k !== 'string' || !Number.isFinite(t.n) || t.n < 1) return false; const [kind, id] = split(t.k); return kind === 'scrap' ? !id : kind === 'good' ? Object.hasOwn(GOODS, id) : kind === 'gun' ? !!(WEAPONS[id] || LOST[id]) : kind === 'melee' ? !!MELEE[id]?.price : kind === 'wear' ? !!item(id) : kind === 'junk' ? Object.hasOwn(JUNK, id) : kind === 'hide' ? Object.hasOwn(HIDE, id) : false; };
// the same things together, the good ones first
const ORDER = ['gun', 'melee', 'wear', 'good', 'junk', 'hide', 'scrap'];
export function heap(things) { const m = new Map(); for (const t of things) if (real(t)) m.set(t.k, (m.get(t.k) || 0) + Math.min(999, Math.floor(t.n))); return [...m].map(([k, n]) => ({ k, n })).sort((a, b) => ORDER.indexOf(split(a.k)[0]) - ORDER.indexOf(split(b.k)[0]) || (split(a.k)[0] === 'good' ? GOODS[split(b.k)[1]].worth - GOODS[split(a.k)[1]].worth : 0)); }

// ---- the pile in front of you
export const pileOf = (s) => { const p = roadOf(s).pile; return p ? { from: typeof p.from === 'string' ? p.from : '', things: heap(p.things) } : null; };
const put = (s, things, o = {}) => ({ ...s, road: { ...roadOf(s), pile: things ? { from: pileOf(s)?.from || '', things } : null }, ...o });
export const room = (s) => Math.max(0, bagSize(s) - bagCount(s));
// what somebody would give you for it in scrap, for the checks and for the screen. A gun from the garage is worth nothing there: nobody trades them
const BACK = 0.4, GOOD = 0.85;
export function worth(t) { const [kind, id] = split(t.k); return kind === 'scrap' || kind === 'junk' || kind === 'hide' ? t.n : kind === 'good' ? Math.floor(GOODS[id].worth * GOOD) * t.n : kind === 'wear' ? Math.floor(item(id).price * BACK) : kind === 'gun' && LOST[id] ? Math.floor(LOST[id].price * BACK) : kind === 'melee' ? Math.floor(meleeWorth(id) * BACK) : 0; }
// what the screen says about one: { kind, id, name, note, n, metal: scrap it turns into, can: how many of it you can take now, why }
export function tell(t, s, a = loadArsenal()) {
  const [kind, id] = split(t.k), had = kind === 'gun' ? gunCount(t.k, a) : 0, metal = kind === 'scrap' || kind === 'junk' || kind === 'hide' ? t.n : 0;
  const name = kind === 'scrap' ? 'SCRAP' : kind === 'good' ? GOODS[id].name : kind === 'gun' ? handGun(id)?.name || id.toUpperCase() : kind === 'melee' ? MELEE[id].name : kind === 'wear' ? item(id).name : kind === 'junk' ? `${(handGun(id)?.name || id).toUpperCase()}, BROKEN` : `${(KINDS[id]?.name || id).toUpperCase()}${t.n > HIDE[id] ? ' HIDES' : ' HIDE'}`;
  const own = (kind === 'wear' && owns(s, id)) || (kind === 'melee' && hasBlow(a, id)), full = kind === 'gun' && had >= MOST, can = kind === 'good' ? Math.min(t.n, room(s)) : own || full ? 0 : t.n;
  const note = kind === 'good' ? GOODS[id].text : kind === 'gun' ? (had ? `It still works. You would have ${had + 1} of them then, so you could lend one.` : 'It still works.') : kind === 'melee' ? `${MELEE[id].does}. For fights on foot.` : kind === 'wear' ? 'It is not damaged.' : kind === 'junk' ? 'It is only worth its metal.' : kind === 'hide' ? 'You can sell it for scrap.' : '';
  return { ...t, kind, id, name, note, metal, can, why: can ? null : own ? 'You already have one.' : full ? 'You already have enough.' : 'Your bag is full.' };
}
// take n of what is at place i, or everything there is room for. keep: writes the save down; without one nothing is written anywhere. Guns go to where your guns are kept -> { state, took: [{ k, n }] }
export function takeOne(s, i, n = 1e9, keep = null) {
  const P = pileOf(s), t = P?.things[i]; if (!t) return { state: s, took: [] }; const [kind, id] = split(t.k), many = Math.min(n, tell(t, s).can); if (!(many > 0)) return { state: s, took: [] };
  const things = P.things.map((q, j) => (j === i ? { ...q, n: q.n - many } : q)).filter((q) => q.n > 0); let q = s;
  if (kind === 'scrap' || kind === 'junk' || kind === 'hide') q = { ...s, scrap: s.scrap + many }; else if (kind === 'good') q = { ...s, bag: { ...s.bag, [id]: (s.bag?.[id] || 0) + many } }; else if (kind === 'wear') q = { ...s, wear: [...(Array.isArray(s.wear) ? s.wear : []), id] };
  else if (kind === 'melee') { const a = loadArsenal(); a.melee = { ...a.melee, [id]: 1 }; if (keep) saveArsenal(a); }
  else { const a = loadArsenal(), had = gunCount(t.k, a); if (had) a.extra = { ...a.extra, [t.k]: had }; else a.owned = { ...a.owned, [id]: 1 }; if (keep) saveArsenal(a); }
  const state = put(q, things); keep?.(state); return { state, took: [{ k: t.k, n: many }] };
}
export function takeAll(s, keep = null) { let q = s; const took = []; for (let i = 0; i < (pileOf(q)?.things.length || 0);) { const r = takeOne(q, i, 1e9, keep); if (r.took.length) { took.push(...r.took); const n = pileOf(q).things.length; q = r.state; if (pileOf(q).things.length === n) i++; } else i++; } return { state: q, took }; }
// out of your bag and on to the ground, for something better
export function leaveOne(s, id, n = 1, keep = null) { const have = bagged(s).find(([g]) => g === id)?.[1] || 0, m = Math.min(n, have); if (!m || !pileOf(s)) return s; const bag = { ...s.bag, [id]: have - m }; if (!bag[id]) delete bag[id]; const q = put(s, heap([...pileOf(s).things, { k: `good:${id}`, n: m }]), { bag }); keep?.(q); return q; }
export const goOn = (s, keep = null) => { const q = put(s, null); keep?.(q); return q; }; // the rest stays where it is
