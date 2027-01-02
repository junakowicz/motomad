import { POWER_RIDERS } from '../wildcards.js';
import { STATS } from '../rack.js';
import { gunAt, soldFrom } from '../weapons.js';
import { DIRS, at as spot, dice, dist, hex, qOf, rOf } from './hex.js';
import { lay } from './ground.js';
import { slight } from '../chance.js';
import { KINDS, foe, footGun } from './kinds.js';
import { blowOf } from '../melee.js';
import { goalOf, moodOf, odds, tiltOf } from './match.js';
import { PLAIN_CLOTH, ROUGHS, SIZE, callsOf } from './roughs.js';
import { leader } from './regularTalk.js';

// ---------------------------------------------------------------------------
// THE OTHER SIDE, made up to be as strong as people are in that area (home.js). plan.js has said in
// five words what it should look like; this turns them into people with a body, a
// suit, a lid, plates and a gun with a mark on it, into a piece of ground, and
// into where everybody stands on it.
//
// match.js says how the fight would go. They begin in what the poorest people on
// the road have, as many as you could just about take on, or fewer, and then
// they get better things, one at a time, until it is as close as it should be.
//
// Nobody out here has anything that you could not have yourself: their guns are
// the shop's guns with the same three marks, their suits and lids are on the rack
// with the same numbers, a plate is what it is for your own riders, and they aim
// as well as somebody with that many stars. Only animals and the one shut in iron
// come smaller and bigger, and that can be seen.
//
//   gather(who, side, seed)       -> { foes, guests, odds, how, arms }   for a fight that is written down
//   muster(plan, x, side, seed)   the same for one that is not
//   place(foes, G, how, r)        gives everybody a hex to start on
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), pick = (r, l) => l[Math.floor(r() * l.length)];
const IDEAL = { pistol: 6, smg: 5, scatter: 2, rail: 9, thumper: 7 }, FIRST = { scatter: 8, iron: 8, rail: 4, thumper: 4 }; // how far away they like to be with it, and who is quickest off the mark
const LIGHT = { suit: ['rags', 'jacket', 'robe'], lid: ['cap', 'wrap', 'open'] }, SUITS = ['rags', 'jacket', 'hide', 'scrap', 'combat'], LIDS = [['cap', 'wrap', 'open'], ['miner', 'riot', 'horn'], ['bucket', 'combat', 'plate']];
export const seats = (n) => (n > 2 ? 9 : 8); // on the ground at once, you and yours among them, when n of yours come along: every one of them has to be drawn

// p: { rough: which body, cloth, suit, lid, plate 0..3, stars 1..5, arm: a gun out of the shop or 'iron', blow: what those with an iron have instead of one (melee.js), mark, who: a rider with a name, own: somebody else with a name (regularTalk.js), who keeps what they wear and carry, beast: a kind out of kinds.js, up }
export const made = (p) => slight({ ...whole(p), sure: p.sharp ?? 1 }, p.from); // from: the area they belong to
function whole(p) {
  if (p.beast) { const up = p.up || 1, K = KINDS[p.beast]; return { ...foe(p.beast, { up, skill: Math.round(K.skill * (p.sharp ?? 1)), hits: 0.6 + 0.4 * up, ...(p.beast !== 'heavy' && { scale: p.scale || (K.scale || 1) * Math.cbrt(up) }), ...(p.name && { name: p.name }), ...(p.hide != null && { hide: p.hide }), ...(p.dog && { dog: 1 }) }), up }; }
  const g = footGun(gunAt(p.arm === 'iron' ? 'pistol' : p.arm, p.mark || 1)), S = STATS[`suit:${p.suit}`] || {}, L = STATS[`lid:${p.lid}`] || {}, big = p.who ? 0 : SIZE[p.rough] || 0, hp = 76 + 18 * big + (p.who ? 4 : 0) + (S.life || 0) + (L.life || 0), armor = Math.max(0, (p.who ? 45 : (S.plate || 0) + (L.plate || 0)) + 25 * (p.plate || 0)), lean = Math.round(((S.lean || 1) * (L.lean || 1) - 1) * 100);
  return { kind: 'rough', shape: 'man', mind: 'gang', ideal: IDEAL[p.arm] || 1, ap: 7, apMax: 7, quick: p.quick ?? FIRST[p.arm] ?? 6, skill: Math.round((52 + 3 * (p.stars || 1) + (p.aim || 0)) * (p.sharp ?? 1)), dodge: clamp(lean - 4 * big, -8, 8), hp, hpMax: hp, armor, armorMax: armor, limb: 24 + 6 * big, runs: p.who || p.stays ? 0 : 0.25, gun: g, ...(p.arm === 'iron' && { armed: false }), fist: blowOf((p.arm === 'iron' && p.blow) || 'iron'), name: p.name || 'SOMEBODY', plate: p.plate || 0, ...(p.own && { own: p.own }), ...(p.who ? { who: p.who, aims: 1 } : { rough: p.rough, suit: p.suit, lid: p.lid, cloth: p.cloth, skin: p.skin }) };
}
// one of the riders with a name, off the bike, with the gun and the plates they always have
export function known(id, o = {}) { const R = POWER_RIDERS.find((q) => q.id === id); return { who: id, name: R.name, arm: ['smg', 'scatter', 'rail', 'thumper'].includes(R.gun) ? R.gun : 'pistol', mark: 1, stars: R.stars, plate: 1, cloth: R.power, ...o }; }

// ---- who carries what. first: at least one of them has it, rest: the others, most: how many may have the first in the end
const ARMS = { irons: { first: 'iron', rest: ['iron'], most: 0 }, pistols: { first: 'pistol', rest: ['pistol', 'iron'], most: 9 }, close: { first: 'scatter', rest: ['pistol', 'iron'], most: 3 }, spray: { first: 'smg', rest: ['pistol'], most: 3 }, long: { first: 'rail', rest: ['pistol'], most: 2 }, lob: { first: 'thumper', rest: ['pistol', 'iron'], most: 1 }, mixed: { first: 'smg', rest: ['scatter', 'pistol', 'iron'], most: 2 } };
const LESS = { mixed: 'pistols', long: 'pistols', lob: 'pistols', spray: 'pistols', close: 'irons', pistols: 'irons' }; // when even one of them like that would be too much for you
const SKINS = [0xc79a7c, 0xb98a6c, 0xa97a5e, 0x96694c, 0x7f573b, 0x6a452e, 0x523322];
// n people who have next to nothing. The same body only once, and called after what you would notice first
function poor(r, n, { arms, cloth, met = [] }) { // met: bodies you have seen already today, so somebody else comes first
  const A = ARMS[arms] || ARMS.pistols, body = ROUGHS.map((_, i) => i).sort(() => r() - 0.5).sort((a, b) => met.includes(a) - met.includes(b)), names = new Set();
  return Array.from({ length: n }, (_, i) => { const p = { rough: body[i % body.length], cloth, skin: pick(r, SKINS), suit: pick(r, LIGHT.suit), lid: pick(r, LIGHT.lid), plate: 0, stars: 1 + Math.floor(r() * 2), arm: i ? (arms === 'mixed' ? A.rest[(i - 1) % 3] : pick(r, A.rest)) : A.first, mark: 1 }; return p; }).map((p) => ({ ...p, blow: some(r()), names }));
}
// what they hit with, if that is all they have: most of them the iron every rider has. What costs more comes with better()
const CHEAP = [['iron', 0.42], ['knuckles', 0.54], ['knife', 0.72], ['chain', 0.88], ['machete', 1]], DEAR = ['machete', 'spear', 'sledge', 'spear', 'sledge', 'prod', 'saw', 'piston'], BLOWS = [['knife', 'chain', 'machete'], ['machete', 'spear', 'machete', 'sledge'], DEAR], some = (v) => CHEAP.find(([, m]) => v < m)?.[0] || 'iron';
function christen(list) { const had = new Set(list.map((p) => p.name).filter(Boolean)); return list.map(({ names, ...p }) => { void names; if (p.name || p.beast) return p; const all = callsOf(p), name = all.find((q) => !had.has(q)) || callsOf({ rough: p.rough, lid: null }).find((q) => !had.has(q)) || ['THE OTHER ONE', 'THE THIRD ONE', 'THE FOURTH ONE', 'THE LAST ONE', 'ONE MORE'].find((q) => !had.has(q)) || 'SOMEBODY'; had.add(name); return { ...p, name }; }); }
// one better thing for one of them, whatever there is still room for -> a new list, or null if they all have everything
// cap: the best there is where they live (home.js)
const FREE = { mark: 3, plate: 3, suit: 4, lid: 2, stars: 5, blow: 2, arms: null, big: ['smg', 'scatter'] };
function better(r, list, arms, cap = FREE) {
  const A = ARMS[arms] || ARMS.pistols, can = [], put = (i, o) => { const n = list.slice(); n[i] = { ...n[i], ...o }; return n; };
  list.forEach((p, i) => {
    if (p.beast) { if (p.up < (p.most || 1.9)) can.push([1.2, () => put(i, { up: p.up + 0.12 })]); return; } if (p.fixed) return;
    const tier = LIDS.findIndex((l) => l.includes(p.lid)), suit = SUITS.indexOf(p.suit);
    if (!p.who && p.stars < cap.stars) can.push([1.5, () => put(i, { stars: p.stars + 1 })]); if (p.plate < cap.plate) can.push([1.1, () => put(i, { plate: p.plate + 1 })]); if (!p.who && !p.own && suit < cap.suit) can.push([1.2, () => put(i, { suit: SUITS[Math.max(2, suit + 1)] })]); if (!p.who && !p.own && tier < cap.lid) can.push([1.1, () => put(i, { lid: pick(r, LIDS[tier + 1]) })]);
    if (p.arm !== 'iron' && p.mark < cap.mark) can.push([0.9, () => put(i, { mark: p.mark + 1 })]); if (p.own) return; if (p.arm === 'iron' && !BLOWS[cap.blow].includes(p.blow)) can.push([0.8, () => put(i, { blow: pick(r, BLOWS[cap.blow]) })]); if (p.arm === 'iron' && arms !== 'irons') can.push([1.2, () => put(i, { arm: 'pistol' })]); if (p.arm === 'pistol' && A.first !== 'pistol' && list.filter((q) => q.arm === A.first).length < A.most) can.push([0.8, () => put(i, { arm: A.first, mark: 1 })]);
  });
  if (!can.length) list.forEach((p, i) => { if (!p.beast && !p.fixed && !p.own && (p.arm === 'iron' || (p.arm === 'pistol' && cap.big.length))) can.push([1, () => put(i, { arm: p.arm === 'iron' ? 'pistol' : pick(r, cap.big), mark: 1 })]); }); // everything they could have, and still no match for you: then somebody brings a bigger gun
  let at = r() * can.reduce((a, [w]) => a + w, 0); for (const [w, f] of can) if ((at -= w) < 0) return f(); return can.length ? can.at(-1)[1]() : null;
}
// for somebody who has next to nothing left: they are worse off themselves
const worse = (list) => list.map((p) => (p.beast ? { ...p, up: Math.max(0.6, p.up * 0.86) } : p.fixed || p.who || p.own ? { ...p, plate: 0, mark: 1, stars: Math.max(1, p.stars - 1) } : { ...p, stars: 1, arm: p.arm === 'pistol' || p.arm === 'iron' ? 'iron' : 'pistol', blow: 'iron', mark: 1, suit: 'rags', lid: 'wrap' }));

// draft(n, r): n of them at their poorest. least, most: how many it can be. many: as many as you can take on. -> { list, p }
export function raise(draft, { least = 1, most = 4, many = 0, goal, arms, side, guests = [], tilt = 0, cap, r }) {
  const how = (list) => odds(side.you, [...side.mates, ...guests], list.map(made), tilt), seed = Math.floor(r() * 1e6), of = (n, go = 0) => draft(n, dice(seed + 1 + go)); let top = 0; for (let n = least; n <= most; n++) if (how(of(n)) >= goal - 0.02) top = n; else break;
  if (!top) { let list = of(least), p = how(list); for (let i = 0; i < 4 && p < goal - 0.06; i++) { list = worse(list); p = how(list); } return { list, p, short: p < goal - 0.1 }; }
  let best = null, bp = 9; for (let go = 0; go < 6 && Math.abs(bp - goal) > 0.04; go++) { // one better thing at a time until it is close. If the last one was too much, they start again as somebody else
    const n = r() < 0.45 || many || go > 3 ? top : least + Math.floor(r() * (top - least + 1)); let list = of(n, go), p = how(list); if (!best || Math.abs(p - goal) < Math.abs(bp - goal)) { best = list; bp = p; }
    for (let i = 0; i < 120 && p > goal; i++) { let next = better(r, list, arms, cap); if (!next) { if (list.length >= most) break; next = [...list, { ...of(list.length + 1, go).at(-1) }]; } list = next; p = how(list); if (Math.abs(p - goal) < Math.abs(bp - goal)) { best = list; bp = p; } }
  }
  return { list: best, p: bp };
}

// ---- the ground. what lies about by what kind of country it is, and what the word in the plan makes of it
export const GROUNDS = {
  sand: { lows: ['wreck', 'rock', 'rocks', 'tyres', 'crate', 'barrels', 'rock'], talls: ['boulder', 'stack', 'boulder'] }, salt: { lows: ['rock', 'rocks', 'wreck', 'crate', 'barrels', 'rock'], talls: ['boulder', 'sheet'] },
  wood: { lows: ['log', 'stump', 'rock', 'log', 'crate', 'stump'], talls: ['trunk', 'trunk', 'boulder'] }, grass: { lows: ['rock', 'rocks', 'log', 'crate', 'wreck', 'stump'], talls: ['boulder', 'trunk'] },
  stone: { lows: ['rock', 'rocks', 'cart', 'rock', 'barrels', 'wreck'], talls: ['boulder', 'boulder', 'stack'] }, green: { lows: ['log', 'rock', 'stump', 'crate', 'barrels', 'wreck'], talls: ['trunk', 'trunk', 'boulder'] },
  ditch: { lows: ['block', 'tyres', 'crate', 'barrels', 'wreck', 'bags'], talls: ['stack', 'sheet', 'box'] }, city: { lows: ['wreck', 'block', 'tyres', 'bags', 'barrels', 'wreck'], talls: ['box', 'stack', 'sheet'] },
  yard: { lows: ['reel', 'crate', 'block', 'barrels', 'wreck', 'reel'], talls: ['box', 'stack', 'box'] }, bone: { lows: ['growth', 'rock', 'growth', 'crate', 'rocks'], talls: ['boulder', 'boulder'] },
};
// what the wall across the road is made of, what stands down the sides of a narrow bit, what you can't see past
export const WALLS = { sand: ['crate', 'boulder'], salt: ['rock', 'boulder'], wood: ['log', 'trunk'], grass: ['log', 'trunk'], stone: ['rock', 'boulder'], green: ['log', 'trunk'], ditch: ['tyres', 'stack'], city: ['tyres', 'stack'], yard: ['crate', 'stack'], bone: ['growth', 'boulder'] };
export function groundOf(word, land, { with: own = [], beasts = false, fuel = 0, mid = 0 } = {}) {
  const S = GROUNDS[land] || GROUNDS.sand, [bar, side] = WALLS[land] || WALLS.sand, o = { gate: 1, close: 3, mid, tall: 3, low: 8, fuel, open: { lows: [...own, ...S.lows], talls: S.talls } };
  if (word === 'open') return { ...o, tall: 0, low: 3 }; if (word === 'narrow') return { ...o, shape: 'narrow', tall: 0, low: 5, open: { ...o.open, talls: [side] } }; if (word === 'bar') return { ...o, shape: 'bar', tall: 1, low: 3, open: { lows: [bar], talls: S.talls } };
  if (word === 'wrecks') return { ...o, tall: 1, low: 7, fuel: Math.max(1, fuel), open: { lows: [...own, 'wreck', 'wreck', 'wreck', 'tyres', 'wreck', 'wreck'], talls: S.talls } }; if (word === 'drums') return { ...o, tall: 1, low: 5, fuel: 5, open: { lows: [...own, 'barrels', 'barrels', 'crate', 'barrels'], talls: S.talls } };
  if (word === 'thick') return { ...o, tall: 8, low: 4, open: { ...o.open, talls: [side, side, ...S.talls] } }; return beasts ? { ...o, tall: 2, low: 6 } : o;
}

// ---- where they stand when it starts: always on the other half of the ground, GAP rows or more from you, whatever `how` says. How is only
// the shape they stand in over there. rules.js keeps your own riders APART from them as well
const NEED = { ring: 3, split: 2, tail: 2 }, GAP = 8; // so many of them it takes
export const middle = () => 0; // nobody begins in the middle of them any more
export function place(foes, G, how, r) {
  const me = G.you, [mx] = spot(me), bad = new Set([me]), free = [...G.all].filter((h) => !G.tall.has(h) && !G.low.has(h) && h !== me).map((h) => { const [x, z] = spot(h), d = dist(h, me); return { h, x, z, d }; });
  const sees = (h) => { const n = dist(h, me); for (const l of [...G.low]) if (dist(l, h) === 1 && dist(l, me) < n && dist(l, me) + 1 >= n - 0.5) return true; return false; }, turn = r() * 0.8 - 0.4, n = foes.length; // sees: something low between the two of you
  const across = free.filter((q) => (rOf(me) - rOf(q.h)) >= GAP), to = (q, x, z) => Math.abs(q.x - x) * 1.5 + Math.abs(q.z - z) * 1.7;
  const want = (i, q, p) => { const o = i - (n - 1) / 2, u = n > 1 ? o / ((n - 1) / 2) : 0;
    if (how === 'ring') return to(q, u * 8, -7 + Math.abs(u) * 5.5); if (how === 'near') return to(q, o * 2.8, -1.4); if (how === 'far') return Math.abs(q.z + 9.4) * 1.4 + Math.abs(q.x - o * 4.6) * 1.2;
    if (how === 'split') return to(q, (i % 2 ? 1 : -1) * (6.2 + (i >> 1) * 1.3), -3 - (i >> 1) * 1.6); if (how === 'tail') return i % 2 ? to(q, ((i >> 1) - (n - 2) / 4) * 3.4, -8.6) : to(q, ((i >> 1) - (n - 1) / 4) * 3.4, -2);
    if (how === 'busy') return Math.hypot(q.x - Math.cos(i * 2.1 + turn) * 1.9, q.z + 7.4 - Math.sin(i * 2.1 + turn) * 1.5) * 2; if (how === 'cover') return (sees(q.h) ? 0 : 14) + Math.abs(q.d - (p.ideal < 4 ? 8 : 10)) * 1.6 + Math.abs(q.x - mx - o * 3) * 0.9;
    return Math.abs(q.z + 5.6) * 2 + Math.abs(q.x - o * 2.6) * 1.6; };
  foes.forEach((p, i) => { let best = null, m = 1e9; for (const q of across) { if (bad.has(q.h)) continue; const v = want(i, q, p) + r() * 0.6 + ([...G.fuel].some((x) => dist(x, q.h) === 1) ? 4 : 0) + ([...bad].some((x) => x !== me && dist(x, q.h) < 2) ? 6 : 0); if (v < m) { m = v; best = q.h; } } if (best == null) return; p.at = best; bad.add(best); });
  return foes;
}

// ---- the other side, all of it. side: { you, mates } as rules.js wants them: whoever they should be a match for, which is not you but a
// rider who is at home there (home.js). cap: the best that people there have; what is written down for one fight only may be better
//   lead   whoever has to be there, as made() wants them      dogs   half of the rest are tame coyotes
//   kin    the rest are animals of this kind, and not people  cloth, arms   what the people wear and what they carry
//   goal   how often you should win (match.js)                guests   who is on your side besides your riders: friends()
const armsIn = (w, cap) => { while (cap?.arms && !cap.arms.includes(w) && LESS[w]) w = LESS[w]; return w; }; // what they would like to carry, and what there is where they live. keep: the story says what it is, so it is that
const STEPS = ['thumper', 'rail', 'scatter', 'smg', 'pistol'], armAt = (p, area) => ({ ...p, arm: STEPS.slice(STEPS.indexOf(p.arm)).find((g) => soldFrom(g) <= area) }); // somebody with a name has their own gun, or the best one that is sold where you meet them
export function gather({ lead = [], kin = null, dogs = 0, cloth = 'dust', arms = 'pistols', how = 'line', ground = null, least = 1, most = 6, goal = 0.65, many = 0, guests = [], room = null, met = [], cap = undefined, keep = 0 }, side, seed) {
  const r = dice(seed * 131 + 7), top = Math.max(1, Math.min(most, (room ?? seats(side.mates.length) - 1 - side.mates.length) - guests.length)), base = { side, guests: guests.map((g) => g.a), many, goal, cap, r };
  const known = (l) => (cap ? l.map((p) => ({ ...p, sharp: cap.sharp, from: cap.area })) : l); // as much as people there have learned about aiming
  const draft = (w) => (n, d) => {
    const L = known(lead.slice(0, n)), m = n - L.length, d2 = dogs && n > 1 ? Math.min(m, Math.ceil((n - 1) / 2)) : 0; if (m < 1) return L;
    return known([...L, ...(kin ? Array.from({ length: m }, () => ({ beast: kin, up: 0.8, most: { rat: 4.6, coyote: 3.8, lizard: 3.2 }[kin] || 2.8 })) : [...poor(d, m - d2, { arms: w, cloth, met }).map((p) => ({ ...p, aim: cap?.aim || 0 })), ...Array.from({ length: d2 }, () => ({ beast: 'coyote', up: 0.8, most: 2.4, dog: 1, name: 'THE COYOTE' }))])]);
  };
  if (cap) lead = lead.map((p) => (STEPS.includes(p.arm) ? armAt(p, cap.area) : p)).map((p) => (p.beast ? p : { ...p, aim: cap.aim })); if (!keep) arms = armsIn(arms, cap); let w = arms, h = how, out = null; const go = (low) => { let q = null, k = arms; out = null; for (let i = 0; i < 4; i++) { q = raise(draft(k), { ...base, least: Math.min(top, Math.max(low, lead.length, dogs ? 2 : 1)), most: top, arms: k, tilt: tiltOf({ how: h, ground, arms: kin ? 'teeth' : k }) }); if (!out || q.p > out.p) { out = q; w = k; } if (!q.short || !LESS[k]) break; k = LESS[k]; } };
  go(Math.max(least, NEED[h] || 1)); if (out.short && NEED[h]) { h = 'line'; go(least); } // too poor for that many
  let k = 0; const list = christen(out.list).map((p) => (p.dog ? { ...p, name: ['THE COYOTE', 'THE OTHER COYOTE', 'THE THIRD COYOTE'][k++] || 'ONE MORE COYOTE' } : p)), foes = list.map(made); if (h === 'busy') for (const f of foes) f.quick = Math.min(f.quick, 5); // they have their backs to you, and you and yours begin
  return { foes, guests, odds: out.p, tilt: tiltOf({ how: h, ground, arms: kin ? 'teeth' : w }), goal, arms: w, how: h, cloth };
}
// the same out of the five words in the plan. x: around() in road.js
const HARDER = 0.1; // somebody with a name does not stand there with the weakest people around
const LAWLESS = ['toll', 'red', 'cut'], KIN = { coyotes: 'coyote', rats: 'rat', lizards: 'lizard', scorpions: 'scorpion' };
export function muster(plan, x, side, seed, { room = undefined, mood = null, goal = null, cap = undefined, came = side.mates.length, lead = null } = {}) { // came: how many of yours are really there, and need room
  const r = dice(seed * 37 + 11), m = mood || moodOf(dice(seed * 17 + 3)()), W = plan.who, kin = KIN[W] || null, cloth = LAWLESS.includes(W) ? W : W === 'deserters' ? pick(r, LAWLESS) : W === 'feud' && x.power ? x.power : pick(r, PLAIN_CLOTH);
  const G = gather({ lead: W === 'iron' ? [{ beast: 'heavy', name: 'THE ONE IN IRON', up: 0.55, most: 1.9 }] : kin || !lead ? [] : [leader(lead, LAWLESS.includes(W) || W === 'deserters' ? cloth : null)], kin, dogs: W === 'hunters', cloth, arms: plan.arms, how: plan.how, ground: plan.ground, most: kin ? 7 : 6, goal: goal ?? goalOf(m, side.you, side.mates) - (lead && !kin && x.area > 1 ? HARDER : 0), guests: W === 'feud' ? friends(r, came, cap?.sharp) : [], cap, ...(room && { room }) }, side, seed);
  return { ...G, mood: m, plan: { ...plan, how: G.how, arms: G.arms } };
}
// people who are already in it when you get there, and glad to see you. As mates.js hands your own riders over
export function friends(r, taken, sharp = 1) {
  const n = taken >= 2 ? 1 : 1 + Math.floor(r() * 2), cloth = pick(r, PLAIN_CLOTH), list = christen(poor(r, n, { arms: 'pistols', cloth }).map((p) => ({ ...p, arm: 'pistol', stars: 2, plate: 1, sharp })));
  return list.map((p, i) => ({ id: `guest${i}`, name: p.name, plate: 0, wounds: [], gun: p.arm, mark: 1, guest: 1, a: { ...made(p), kind: 'mate', id: `guest${i}`, guest: 1, mind: 'mate', quick: 5, runs: undefined, limb: 45, bag: {} } }));
}

// ---- what can be seen of them from where you are, in numbers a page can print
export function sight(foes) {
  const men = foes.filter((f) => !f.beast && f.mind !== 'heavy'), big = foes.filter((f) => f.mind === 'heavy'), pets = foes.filter((f) => f.beast), arms = new Map(); for (const f of men) { const k = f.armed === false ? f.fist.id : `${f.gun.base}${f.gun.lvl > 1 ? `:${f.gun.lvl}` : ''}`; arms.set(k, (arms.get(k) || 0) + 1); }
  const plate = men.length ? men.reduce((a, f) => a + f.armorMax, 0) / men.length : 0, size = pets.length ? pets.reduce((a, f) => a + (f.up || 1), 0) / pets.length : 1; return { men: men.length, heavy: big.length, beasts: pets.length, kind: pets[0]?.kind || null, dogs: pets.some((f) => f.dog), arms: [...arms], plate, size };
}
export { DIRS, hex, qOf, rOf, lay };
