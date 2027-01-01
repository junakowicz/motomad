import { GOODS, PLAIN } from '../goods.js';
import { BULK, bagSize, bagCount, bagged, loose, spareWorth } from '../barter.js';
import { item, owns } from '../rack.js';
import { LOST, WEAPONS, gunCount, handGun, loadArsenal, saveArsenal, sparesOf, withSpares } from '../weapons.js';
import { MOST } from '../copy.js';
import { MELEE, hasBlow, metalOf } from '../melee.js';
import { KINDS } from './kinds.js';
import { ROUGHS } from './roughs.js';
import { roadOf } from './road.js';
import { dice } from './hex.js';
import { rivets } from '../money.js';

// ---------------------------------------------------------------------------
// WHAT THE FALLEN LEAVE. Everybody who fights you has a pack: what they fought
// with, always, a little scrap, a thing or two to trade with, and what they wear
// if there is no hole in it. Whoever is still lying there when it is over leaves
// it; whoever got away took it along. Animals leave a hide.
//
//   a thing   { k, n }   scrap      so many
//                        good:id    goods.js. These take up room in your bag
//                        gun:id     a gun that still works, as most of them do. The first of a kind is yours, the next ones are
//                                   spare (weapons.js): for your riders, or for barter. They take up room in your bag too
//                        melee:id   what they hit with (melee.js). The first one is yours to fight with, another one is metal
//                        wear:id    a suit or a lid without a hole in it (rack.js)
//                        junk:base  a gun that broke in the fight, or a tyre iron, for its metal: scrap
//                        hide:kind  scrap as well
//             of         whose it was: their place in the fight (rules.js all). Left out: it was lying there
//
// A pile is what lies there now, and it is in the save (rpg.road.pile) until you
// have gone through it, so closing the page loses nothing and gives nothing twice.
//   { from: where, who: { place in the fight: [name, a line about them] }, things }
// Everything below takes it as one pile, or as what one of them has: of.
// ---------------------------------------------------------------------------
export const FIND = { gun: 0.9, suit: 0.012, lid: 0.03, bandage: 0.06, powder: 0.03, mortar: 0.012 }; // how likely it is that somebody has one that is any good: nine guns in ten, and not much else
const JUNK = { iron: 2, pistol: 2, smg: 2, scatter: 3, rail: 4, thumper: 5 }, HIDE = { rat: 1, coyote: 2, lizard: 3, scorpion: 4 }, MANY = [0.62, 0.95]; // no goods, one, or two of them
const pick = (r, l) => l[Math.floor(r() * l.length)];

// what this one has on them. rich: more or less than people usually do. Somebody with a name (own) looks after their gun
export function packOf(a, seed, { rich = 1 } = {}) {
  const r = dice(seed), o = []; if (a.beast) return a.hide === 0 ? [] : [{ k: `hide:${a.beast}`, n: Math.max(1, Math.round(HIDE[a.beast] * (a.scale > 2 ? 3 : 1))) }];
  o.push({ k: 'scrap', n: Math.round((1 + r() * 2) * rich) }); const b = a.gun?.base, g = b && (r() < FIND.gun || !!a.own); if (a.armed === false) o.push(MELEE[a.fist?.id]?.price ? { k: `melee:${a.fist.id}`, n: 1 } : { k: 'junk:iron', n: JUNK.iron }); else if (b) o.push(g ? { k: `gun:${b}`, n: 1 } : { k: `junk:${b}`, n: JUNK[b] });
  const m = r(), n = m < MANY[0] ? 0 : m < MANY[1] ? 1 : 2; for (let i = 0; i < n; i++) o.push({ k: `good:${pick(r, PLAIN)}`, n: 1 }); if (r() < FIND.bandage) o.push({ k: 'good:bandage', n: 1 }); if (r() < FIND.powder) o.push({ k: 'good:powder', n: 1 });
  if (a.rough != null) { const R = a.suit || a.lid ? a : ROUGHS[a.rough % ROUGHS.length]; if (r() < FIND.suit && item(`suit:${R.suit}`)) o.push({ k: `wear:suit:${R.suit}`, n: 1 }); if (r() < FIND.lid && item(`lid:${R.lid}`)) o.push({ k: `wear:lid:${R.lid}`, n: 1 }); }
  if (r() < FIND.mortar) o.push({ k: 'good:mortar', n: 1 }); return o; // new ones at the end, so that nothing before them changes
}
// one line about somebody who is lying there: what they fought with, and why there is nothing to be done with the rest
const named = (a) => (/^THE /.test(a.name || '') ? Cap(a.name.toLowerCase()) : a.beast ? `The ${a.name.toLowerCase()}` : proper(a.name || 'somebody')), Cap = (t) => t[0].toUpperCase() + t.slice(1), proper = (t) => t.toLowerCase().replace(/(^|[ -])([a-z])/g, (m, x, y) => x + y.toUpperCase());
export function lineOf(a, pack) {
  if (a.beast) return pack.length ? 'Only the hide is worth anything.' : 'There is nothing here that anybody would pay for.';
  const who = named(a), b = a.gun?.base, t = pack.find((q) => /^(gun|junk|melee):/.test(q.k)), id = t && split(t.k)[1], what = t && (split(t.k)[0] === 'melee' ? MELEE[id].name : id === 'iron' ? 'TYRE IRON' : handGun(b)?.name || b).toLowerCase().replace(/\bsmg\b/, 'SMG'), an = what && (/^[aeiou]/.test(what) ? 'an ' : /s$/.test(what) ? '' : 'a ');
  return [what && `${who} fought with ${an}${what}.`, t?.k.startsWith('junk:') && id !== 'iron' && 'It is broken.', a.rough != null && !pack.some((q) => q.k.startsWith('wear:')) && 'The clothes are torn.'].filter(Boolean).join(' ');
}
// everything the ones in the list have on them, and what is to be said about them. some: only these kinds of things
export function leftBy(down, packs = (a) => a.pack, some = null) {
  const things = [], who = {}; for (const a of down) { const all = packs(a), pack = Array.isArray(all) ? all.filter((t) => t && (!some || some.includes(split(t.k)[0]))) : []; if (a.i == null) { things.push(...pack); continue; } who[a.i] = [a.name || 'SOMEBODY', lineOf(a, pack)]; things.push(...pack.map((t) => ({ ...t, of: a.i }))); } return { who, things };
}
const split = (k) => { const i = k.indexOf(':'); return i < 0 ? [k, ''] : [k.slice(0, i), k.slice(i + 1)]; };
const real = (t) => { if (!t || typeof t.k !== 'string' || !Number.isFinite(t.n) || t.n < 1) return false; const [kind, id] = split(t.k); return kind === 'scrap' ? !id : kind === 'good' ? Object.hasOwn(GOODS, id) : kind === 'gun' ? !!(WEAPONS[id] || LOST[id]) : kind === 'melee' ? !!MELEE[id]?.price : kind === 'wear' ? !!item(id) : kind === 'junk' ? Object.hasOwn(JUNK, id) : kind === 'hide' ? Object.hasOwn(HIDE, id) : false; };
// the same things together, the good ones first
const ORDER = ['gun', 'melee', 'wear', 'good', 'junk', 'hide', 'scrap'];
export function heap(things) { const m = new Map(); for (const t of things) if (real(t)) m.set(t.k, (m.get(t.k) || 0) + Math.min(999, Math.floor(t.n))); return [...m].map(([k, n]) => ({ k, n })).sort((a, b) => ORDER.indexOf(split(a.k)[0]) - ORDER.indexOf(split(b.k)[0]) || (split(a.k)[0] === 'good' ? GOODS[split(b.k)[1]].worth - GOODS[split(a.k)[1]].worth : 0)); }

// the same, but everybody keeps their own
const whose = (t) => (Number.isInteger(t?.of) ? t.of : null);
const apart = (things) => { const by = new Map(); for (const t of things) if (real(t)) { const w = whose(t); by.set(w, [...(by.get(w) || []), t]); } return [...by].flatMap(([w, l]) => heap(l).map((t) => (w == null ? t : { ...t, of: w }))); };

// ---- the pile in front of you
export const pileFrom = (from, things, who = null) => { const L = apart(things); return L.length ? { from, ...(who && Object.keys(who).length ? { who } : null), things: L } : null; }; // -> what goes into the save, or null when nobody left anything
export const THEIRS = 'theirs'; // of: what anybody had on them, and not what was lying there
const isOf = (t, of) => of === undefined || (of === THEIRS ? whose(t) != null : whose(t) === of), mineOf = (p, of) => p.things.filter((t) => isOf(t, of));
export const pileOf = (s, of) => { const p = roadOf(s).pile; return p ? { from: typeof p.from === 'string' ? p.from : '', things: heap(mineOf(p, of)) } : null; };
// everybody who is lying there -> [{ i, name, line, things }], those who have nothing (left) as well
export const lying = (s) => { const p = roadOf(s).pile, W = p?.who && typeof p.who === 'object' ? p.who : {}; return Object.entries(W).filter(([i, w]) => /^\d+$/.test(i) && Array.isArray(w)).map(([i, w]) => ({ i: +i, name: `${w[0]}`, line: `${w[1] || ''}`, things: heap(mineOf(p, +i)) })); };
const put = (s, things, o = {}) => ({ ...s, road: { ...roadOf(s), pile: things ? { ...roadOf(s).pile, things } : null }, ...o });
const less = (s, k, n, of) => { let left = n; return apart(roadOf(s).pile.things).map((t) => { if (t.k !== k || !isOf(t, of) || !left) return t; const m = Math.min(left, t.n); left -= m; return { ...t, n: t.n - m }; }).filter((t) => t.n > 0); };
export const room = (s, a) => Math.max(0, bagSize(s) - bagCount(s, a));
// what somebody would give you for it in scrap, for the checks and for the screen. A gun out of the factory brings little, and what somebody has hit people with only its metal
const BACK = 0.4, GOOD = 0.85;
export function worth(t) { const [kind, id] = split(t.k); return kind === 'scrap' || kind === 'junk' || kind === 'hide' ? t.n : kind === 'good' ? Math.floor(GOODS[id].worth * GOOD) * t.n : kind === 'wear' ? Math.floor(item(id).price * BACK) : kind === 'gun' && WEAPONS[id] ? spareWorth(id) * t.n : kind === 'gun' && LOST[id] ? Math.floor(LOST[id].price * BACK) : kind === 'melee' ? metalOf(id) * t.n : 0; }
// what the screen says about one: { kind, id, name, note, n, metal: scrap it turns into, can: how many of it you can take now, why }
export function tell(t, s, a = loadArsenal()) {
  const [kind, id] = split(t.k), had = kind === 'gun' ? gunCount(t.k, a) : 0, second = kind === 'melee' && hasBlow(a, id), metal = kind === 'scrap' || kind === 'junk' || kind === 'hide' ? t.n : second ? metalOf(id) * t.n : 0;
  const name = kind === 'scrap' ? 'RIVETS' : kind === 'good' ? GOODS[id].name : kind === 'gun' ? handGun(id)?.name || id.toUpperCase() : kind === 'melee' ? MELEE[id].name : kind === 'wear' ? item(id).name : kind === 'junk' ? id === 'iron' ? 'TYRE IRON' : `${(handGun(id)?.name || id).toUpperCase()}, BROKEN` : `${(KINDS[id]?.name || id).toUpperCase()}${t.n > HIDE[id] ? ' HIDES' : ' HIDE'}`;
  const own = kind === 'wear' && owns(s, id), made = kind === 'gun' && !!WEAPONS[id], full = kind === 'gun' && !made && had >= MOST, big = made ? BULK[id] : 0, can = kind === 'good' ? Math.min(t.n, room(s, a)) : made ? Math.min(t.n, (had ? 0 : 1) + Math.floor(room(s, a) / big)) : own || full ? 0 : t.n; // the first of a kind is the one you shoot with, and takes no room
  const note = kind === 'good' ? GOODS[id].text : kind === 'gun' ? (made && had ? id === 'pistol' ? `It still works. Everybody has one, so you can only sell it, for about ${rivets(spareWorth(id))}. It takes ${big} places in your bag.` : `It still works. You have one of your own, so you can lend this one to a rider or sell it for about ${rivets(spareWorth(id))}. Until then it takes ${big} places in your bag.` : had ? `It still works. You would have ${had + 1} of them then, so you could lend one.` : 'It still works.') : kind === 'melee' ? second ? 'You already have one, so this one is only worth its metal.' : `${MELEE[id].does}. For fights on foot.` : kind === 'wear' ? 'It is not damaged.' : kind === 'junk' ? id === 'iron' ? 'You have one yourself, so it is only worth its metal.' : 'It does not work any more and is only worth its metal.' : kind === 'hide' ? 'You can sell it for rivets.' : '';
  return { ...t, kind, id, name, note, metal, can, why: can ? null : own ? 'You already have one.' : full ? 'You already have enough.' : big && room(s, a) ? `It needs ${big} free places.` : 'Your bag is full.' };
}
// take n of what is at place i, or everything there is room for. keep: writes the save down; without one nothing is written anywhere. Guns go to where your guns are kept -> { state, took: [{ k, n }] }
// of: only what this one has
export function takeOne(s, i, n = 1e9, keep = null, of = undefined) {
  const P = pileOf(s, of), t = P?.things[i]; if (!t) return { state: s, took: [] }; const [kind, id] = split(t.k), many = Math.min(n, tell(t, s).can); if (!(many > 0)) return { state: s, took: [] };
  const things = less(s, t.k, many, of); let q = s;
  if (kind === 'scrap' || kind === 'junk' || kind === 'hide') q = { ...s, scrap: s.scrap + many }; else if (kind === 'good') q = { ...s, bag: { ...s.bag, [id]: (s.bag?.[id] || 0) + many } }; else if (kind === 'wear') q = { ...s, wear: [...(Array.isArray(s.wear) ? s.wear : []), id] };
  else if (kind === 'melee') { const a = loadArsenal(), first = !hasBlow(a, id); if (first) { a.melee = { ...a.melee, [id]: 1 }; a.found = { ...a.found, [id]: 1 }; if (keep) saveArsenal(a); } const spare = (many - first) * metalOf(id); if (spare) q = { ...s, scrap: s.scrap + spare }; } // one to fight with, and the others for their metal
  else if (WEAPONS[id]) { let a = loadArsenal(); const first = a.owned[id] ? 0 : 1; if (first) a.owned = { ...a.owned, [id]: 1 }; if (many > first) a = withSpares(a, id, [...sparesOf(id, a), ...Array(many - first).fill(1)]); if (keep) saveArsenal(a); }
  else { const a = loadArsenal(), had = gunCount(t.k, a); if (had) a.extra = { ...a.extra, [t.k]: had }; else a.owned = { ...a.owned, [id]: 1 }; if (keep) saveArsenal(a); }
  const state = put(q, things); keep?.(state); return { state, took: [{ k: t.k, n: many }] };
}
// everything there is room for: first what takes none, then what is worth the most for the room it takes
const perPlace = (t) => { const [kind, id] = split(t.k); return kind === 'good' ? worth({ k: t.k, n: 1 }) : kind === 'gun' && BULK[id] && loadArsenal().owned[id] ? spareWorth(id) / BULK[id] : Infinity; };
export function takeAll(s, keep = null, of = undefined) { let q = s; const took = []; for (const k of (pileOf(q, of)?.things || []).map((t) => [t.k, perPlace(t)]).sort((a, b) => (a[1] === b[1] ? 0 : b[1] - a[1])).map(([k]) => k)) { const r = takeOne(q, pileOf(q, of)?.things.findIndex((t) => t.k === k) ?? -1, 1e9, keep, of); took.push(...r.took); q = r.state; } return { state: q, took }; }
// what you have in your bag -> [{ k, kind, id, name, note, n, can }], as tell() says it. A spare gun that you have paid to make better stays with you
export const inBag = (s, a = loadArsenal()) => [...loose(s, a).map(([id, n]) => { const can = Math.min(n, sparesOf(id, a).filter((l) => l < 2).length); return { k: `spare:${id}`, kind: 'gun', id, name: handGun(id).name, n, can, room: n * BULK[id], note: `${n > 1 ? `They take ${n * BULK[id]}` : `It takes ${BULK[id]}`} places in your bag.`, why: can ? null : 'You have paid to make it better, so you do not leave it here.' }; }), ...bagged(s).map(([id, n]) => ({ k: `good:${id}`, kind: 'good', id, name: GOODS[id].name, note: GOODS[id].text, n, can: n, room: n }))];
// out of your bag and on to the ground, for something better. k: a key of inBag
export function leaveOne(s, k, n = 1, keep = null, of = undefined) {
  const t = inBag(s).find((q) => q.k === k), m = Math.min(n, t?.can || 0); const gun = t?.kind === 'gun', bag = { ...s.bag }; if (!m || !pileOf(s) || (gun && !keep)) return s; // the sandbox leaves your guns alone
  if (gun) { const a = loadArsenal(), l = sparesOf(t.id, a); saveArsenal(withSpares(a, t.id, l.slice(0, l.length - m))); } else if (!(bag[t.id] -= m)) delete bag[t.id]; // the plainest lie at the end
  const q = put(s, apart([...roadOf(s).pile.things, { k: gun ? `gun:${t.id}` : k, n: m, ...(of == null ? null : { of }) }]), { bag }); keep?.(q); return q;
}
export const searched = (s, keep = null) => { const L = roadOf(s).pile ? apart(roadOf(s).pile.things).filter((t) => whose(t) == null) : [], q = { ...s, road: { ...roadOf(s), pile: L.length ? pileFrom(roadOf(s).pile.from, L) : null } }; keep?.(q); return q; }; // you have been through what they had on them. What lay on nobody is still there
export const goOn = (s, keep = null) => { const q = put(s, null); keep?.(q); return q; }; // the rest stays where it is
