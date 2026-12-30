import { CARE, comeOut, crewFit, give, goIn, lifeOf } from '../life.js';
import { bagCount, BAG } from '../barter.js';
import { GOODS, PLAIN } from '../goods.js';
import { trusts } from '../quarry.js';
import { SETTLEMENTS, levelFromXp, saveRpg } from '../rpg.js';
import { dice } from './hex.js';
import { foe } from './kinds.js';
import { LAND, MEET, around, roadOf } from './road.js';
import { ROUGHS } from './roughs.js';
import { TALK } from './roadTalk.js';
import { STAND, pageOf } from './stand.js';
import { heap, packOf } from './spoils.js';
import { HURT, MOST } from './mates.js';
import { AHEAD } from './you.js';
import { RECRUITS } from '../faction.js';

// ---------------------------------------------------------------------------
// One meeting on the road, from the first word to the last: what is on offer,
// who you would be up against, and what all of it does to the save. road.js has
// put it there, roadTalk.js has the words, spoils.js the things on the ground.
//
// How hard it is depends on your level and on how many of you there are, never
// on the town: it is nobody's ladder. Nothing here can end a game. Losing costs
// what losing in the pit does, and they go through your pockets on top.
// ---------------------------------------------------------------------------
const Cap = (t) => t.toLowerCase().replace(/(^|[ -])([a-z])/g, (m, a, b) => a + b.toUpperCase());
export const nameOf = (town) => Cap(SETTLEMENTS[town]?.name || town);
// what they want for letting you by, by level, and the numbers a fight is made of
export const TOLL = (level) => 8 + 2 * Math.min(12, level), LOSS = 0.25, STRIP = 40; // losing: they take a quarter of your scrap, and never more than STRIP
export const UP = (level) => 0.78 + 0.062 * Math.min(14, level), HITS = (level) => 0.8 + 0.04 * Math.min(14, level);
export const BODIES = 8; // on the ground at once, you and yours among them
const XP = 25;

// ---- who you would be up against. x: around(), and { n: how many of you besides you, up, hits, r }
const some = (n, k, o = {}) => Array.from({ length: n }, () => [k, { ...o }]);
function people(x, n, cloth, first = null) { // nobody twice, and one of them runs at you
  const who = ROUGHS.map((_, i) => i).sort(() => x.r() - 0.5), all = [...(x.level >= 6 ? ['marksman'] : []), 'sprayer', 'shooter', 'rusher'].sort(() => x.r() - 0.5), guns = [first || 'rusher', x.level >= 3 ? 'sprayer' : 'shooter', ...all.filter((k) => k !== first)];
  return Array.from({ length: n }, (_, i) => [guns[i % guns.length], { rough: who[i], cloth, name: ROUGHS[who[i]].name }]);
}
// how many of them: b for you alone, and one more for every rider of yours. What there is no room for makes the others stronger
const many = (x, b, k = 1) => { const v = b + k * x.n, m = Math.max(1, Math.min(x.room, Math.round(v))); x.more = v / m; return m; };
const base = (x) => (x.level < 6 ? 2 : 3), gang = (cloth, first) => (x) => people(x, many(x, base(x)), cloth, first);
const SET = {
  chain: gang('toll'), pace: gang('red', 'sprayer'), logs: gang('cut', 'shooter'), strip: gang('dust'), cart: gang('dust', 'shooter'), cloth: gang('dust', 'shooter'), tree: gang('cut', 'rusher'), twitch: (x) => people(x, many(x, base(x) + 1), 'dust'),
  iron: (x) => [['heavy', { up: 0.82, name: 'THE ONE IN IRON' }], ...(x.n ? people(x, many(x, 0), 'dust', 'shooter') : [])], name: (x) => people(x, many(x, 2), 'ours'),
  pack: (x) => some(many(x, x.level < 5 ? 3 : 4), 'coyote'), rats: (x) => some(many(x, 5, 1), 'rat'), lizards: (x) => some(many(x, x.level < 5 ? 2 : 2.6), 'lizard'), scorpions: (x) => some(many(x, x.level < 9 ? 1.5 : 2), 'scorpion'),
  courier: (x) => [['old', { hide: 0 }], ...some(many(x, x.level < 5 ? 1 : 2), 'coyote')], bailiff: (x) => [['shooter', { who: 'bailiff', name: 'THE BAILIFF', up: 1.2, aims: 1 }], ...people(x, many(x, base(x) - 1), 'toll')],
  stand: (x) => gang(STAND[x.to].cloth, STAND[x.to].first)(x),
  carrier: (x) => [['scorpion', { scale: 2.5, up: 2.4, hits: 1.2, name: 'THE BIG ONE' }], ...(x.n ? some(many(x, 0, 0.7), 'scorpion') : [])],
};
const BEAST = { up: 1.15, hits: 1.3 }, PLAIN_PEOPLE = 0.6; // animals out here are hungrier than in the pit, and nobody by the road has as much plate on as the people in it
// what lies about where they fight: names out of ground.js. road: the road goes right through the middle of it
export const GROUNDS = {
  sand: { lows: ['wreck', 'rock', 'rocks', 'tyres', 'crate', 'barrels', 'rock'], talls: ['boulder', 'stack', 'boulder'] }, salt: { lows: ['rock', 'rocks', 'wreck', 'crate', 'barrels', 'rock'], talls: ['boulder', 'sheet'] },
  wood: { lows: ['log', 'stump', 'rock', 'log', 'crate', 'stump'], talls: ['trunk', 'trunk', 'boulder'] }, grass: { lows: ['rock', 'rocks', 'log', 'crate', 'wreck', 'stump'], talls: ['boulder', 'trunk'] },
  stone: { lows: ['rock', 'rocks', 'cart', 'rock', 'barrels', 'wreck'], talls: ['boulder', 'boulder', 'stack'] }, green: { lows: ['log', 'rock', 'stump', 'crate', 'barrels', 'wreck'], talls: ['trunk', 'trunk', 'boulder'] },
  ditch: { lows: ['block', 'tyres', 'crate', 'barrels', 'wreck', 'bags'], talls: ['stack', 'sheet', 'box'] }, city: { lows: ['wreck', 'block', 'tyres', 'bags', 'barrels', 'wreck'], talls: ['box', 'stack', 'sheet'] },
  yard: { lows: ['reel', 'crate', 'block', 'barrels', 'wreck', 'reel'], talls: ['box', 'stack', 'box'] }, bone: { lows: ['growth', 'rock', 'growth', 'crate', 'rocks'], talls: ['boulder', 'boulder'] },
};
const WITH = { pack: ['cart'], cart: ['cart'], logs: ['log', 'log'], strip: ['wreck'], tree: ['log', 'stump'], scorpions: ['crate'], chain: ['block', 'tyres'] }; // and what belongs to the story

const talkOf = (on) => (on.id === 'stand' ? pageOf(on.to) : TALK[on.id]);
export const GUEST = { twitch: 'twitch' }; // somebody there who is on your side once it starts (mates.js)
// the fight itself, the same one however often it is asked for: { name, ground, them, foes }
// strong: what you have on, as a level (you.js); the others are never further than AHEAD of it
export function fightAt(on, x0, n, strong = 99) {
  const x = { ...x0, level: Math.max(1, Math.min(x0.level, Math.floor(strong + AHEAD))) };
  const r = dice(on.seed * 97 + 5), want = SET[on.id]; if (!want) return null; const lone = ['iron', 'courier', 'bailiff', 'carrier'].includes(on.id), q = { ...x, n, r, more: 1, room: BODIES - 1 - n - (GUEST[on.id] ? 1 : 0) - lone }, them = want(q), up = UP(x.level) * q.more, hits = HITS(x.level) * Math.sqrt(q.more), beasts = !!foe(them[0][0]).beast, S = GROUNDS[x.land] || GROUNDS.sand;
  const foes = them.map(([k, o], i) => { const b = beasts ? BEAST : { up: 1, hits: 1 }, f = foe(k, { ...o, up: up * b.up * (o.up || 1), hits: hits * b.hits * (o.hits || 1) }); if (f.mind === 'gang') f.armorMax = f.armor = Math.round(f.armor * PLAIN_PEOPLE); f.pack = packOf(f, on.seed * 131 + i * 17 + 3); return f; });
  return { name: talkOf(on).title, story: on.id === 'stand' ? STAND[on.to].story : on.id, guest: GUEST[on.id] || null, them, foes, ground: { gate: 1, open: { lows: [...(WITH[on.id === 'stand' ? STAND[on.to].story : on.id] || []), ...S.lows], talls: on.id === 'tree' ? ['trunk'] : S.talls }, tall: beasts ? 2 : 3, low: beasts ? 6 : 8, fuel: ['sand', 'city', 'yard', 'ditch'].includes(x.land) ? 1 : 0, close: 3 } };
}

// ---- what is in front of you. n: how many of yours got off with you
export const viewOf = (s, on, n = 0) => { const x = around(s, on), toll = TOLL(x.level), r = roadOf(s); return { ...x, town: nameOf(on.to), home: nameOf(on.from), mates: n, toll: Math.min(toll, s.scrap), owe: toll + 6, pass: r.pass }; };
const bagOf = (s, id) => s.bag?.[id] || 0;
export function meeting(s, n = 0, on = roadOf(s).on, strong = 99) {
  if (!on) return null; const T = talkOf(on), x = viewOf(s, on, n), F = fightAt(on, x, n, strong); x.foes = F ? F.foes.length : 0;
  const opts = T.opts.map((o, i) => {
    if (o.if && !o.if(x)) return null; const pay = o.pay === 1 ? x.toll : o.pay === 'owe' ? x.owe : o.pay || 0, fuel = o.fuel ? Math.min(o.fuel, Math.floor(s.fuel)) : 0;
    const short = (o.pay && o.pay !== 1 && s.scrap < pay) || (o.need && s.fuel < o.fuel) || Object.entries(o.give || {}).some(([g, k]) => bagOf(s, g) < k);
    const cost = o.fight ? `FIGHT ${F.foes.length === 1 ? 'IT OUT' : `ALL ${F.foes.length}`}` : o.pay ? (pay ? `${pay} SCRAP` : 'YOU HAVE NOTHING THEY WANT') : o.fuel ? (fuel ? `${fuel} FUEL` : 'THE TANK IS EMPTY, SO YOU PUSH') : o.give ? Object.entries(o.give).map(([g, k]) => `${k} ${GOODS[g].name}${bagOf(s, g) < k ? `, YOU HAVE ${bagOf(s, g) || 'NONE'}` : ''}`).join(', ') : '';
    return { i, label: o.label, cost: o.fight ? cost.replace('FIGHT IT OUT', 'FIGHT') : cost, fight: !!o.fight, locked: !!short, pay, fuel };
  }).filter(Boolean);
  return { on, x, stand: on.id === 'stand' ? on.to : null, title: T.title, text: T.text(x), opts, F, once: !!MEET[on.id].once };
}

// ---- what comes of it
const line = (v, x) => (typeof v === 'function' ? v(x) : v || '');
export function things(list, seed) { const r = dice(seed * 53 + 11); return (list || []).flatMap(([k, n]) => (k === 'good' ? Array.from({ length: n }, () => ({ k: `good:${PLAIN[Math.floor(r() * PLAIN.length)]}`, n: 1 })) : [{ k, n }])); }
function gain(s, xp) { const q = { ...s, xp: s.xp + xp }, up = levelFromXp(q.xp) - levelFromXp(s.xp); if (up > 0) q.pendingPerks = (q.pendingPerks || 0) + up; return { q, level: up > 0 ? levelFromXp(q.xp) : null }; }
function effects(s, fx, on) { // -> { state, level, xp, life, trust, pass }
  const { q, level } = gain(s, fx?.xp || 0), out = { xp: fx?.xp || 0, level, life: 0, trust: null, pass: 0 }; let n = q;
  if (fx?.life) { const was = lifeOf(n).at; n = give(n, fx.life); out.life = lifeOf(n).at - was; } if (fx?.trust) { if (!trusts(n, on.to)) { n = { ...n, vouch: { ...n.vouch, [on.to]: 1 } }; out.trust = on.to; } } if (fx?.pass) { n = { ...n, road: { ...roadOf(n), pass: 1 } }; out.pass = 1; } return { state: n, ...out };
}
const close = (s, on, list) => { const pile = heap(list); return { ...s, road: { ...roadOf(s), on: null, pile: pile.length ? { from: on.id, things: pile } : null } }; };

// a choice that is not a fight -> { state, summary: { how: 'talk', text, paid, fuel, gave, find: n, xp, life, trust, pass, level } }, or null if you can't
export function choose(s, i, n = 0, keep = saveRpg) {
  const on = roadOf(s).on, M = meeting(s, n); if (!M) return null; const o = M.opts.find((q) => q.i === i), O = talkOf(on).opts[i]; if (!o || o.fight || o.locked) return null;
  const bag = { ...s.bag }; for (const [g, k] of Object.entries(O.give || {})) { bag[g] -= k; if (!(bag[g] > 0)) delete bag[g]; } let q = { ...s, bag, scrap: s.scrap - o.pay, fuel: Math.max(0, s.fuel - (O.fuel ? o.fuel : 0)) };
  const e = effects(q, O.fx, on), find = things(O.find, on.seed); q = close(e.state, on, find); keep(q); return { state: q, summary: { how: 'talk', stand: M.stand, title: M.title, text: line(O.then, M.x), paid: o.pay, fuel: o.fuel, gave: O.give || null, find: find.length, xp: e.xp, life: e.life, trust: e.trust, pass: e.pass, level: e.level } };
}
// who gets you to town when you can't: whoever of yours is still standing
const carried = (m) => { const up = Object.keys(m?.fit || {}).filter((id) => !m.out.includes(id) && RECRUITS[id]); return up.length > 1 ? 'Your riders' : up.length ? RECRUITS[up[0]].name.toLowerCase().replace(/(^|[ -])([a-z])/g, (q, a, b) => a + b.toUpperCase()) : ''; };
// a fight that is over. how: 'won', 'lost' or 'left'. out: Flesh.out(), used: what came out of the bag, down: the ones who are still lying there,
// mates: matesAfter() -> { state, summary }
export function settleFight(s, { how, out = null, used = {}, down = [], mates = null }, n = 0, keep = saveRpg) {
  const on = roadOf(s).on, M = meeting(s, n); if (!M) return null; const T = talkOf(on), won = how === 'won', S = M.stand, r = bodies(s, { how, out, used, mates }); let q = r.state;
  const e = effects(q, won ? { ...T.fx, xp: XP + 2 * down.length + (T.fx?.xp || 0) } : null, on); q = e.state; const lost = how === 'lost' && !S ? Math.min(STRIP, Math.floor(q.scrap * LOSS)) : 0, fuel = how === 'left' && !S ? Math.min(4, Math.floor(q.fuel)) : 0;
  const list = won ? [...down.flatMap((f) => f.pack || []), ...things(T.find, on.seed)] : []; q = close({ ...q, scrap: q.scrap - lost, fuel: q.fuel - fuel }, on, list); if (S) q = { ...q, road: { ...q.road, stood: { ...q.road.stood, [S]: q.legsRidden || 0 } } }; keep(q);
  return { state: q, summary: { how, title: M.title, stand: S, text: won ? `${out && !(out.left > 0) && carried(mates) ? `You went down, and ${carried(mates).replace('Your', 'your')} finished it without you. ` : ''}${line(T.won, M.x)}` : S ? (how === 'lost' ? `You come round in ${M.x.town}. ${carried(mates) ? `${carried(mates)} carried you in.` : 'Somebody has carried you in.'}` : 'You get out of there and go back.') : how === 'lost' ? `They went through your pockets and left you by the road. ${carried(mates) ? `${carried(mates)} got you to ${M.x.town}.` : `Somebody from ${M.x.town} came by with a cart.`}` : 'You get back to the bike and go round, a long way round.', lost, fuel, find: list.length, xp: e.xp, trust: e.trust, pass: e.pass, level: e.level, life: r.life, mates: r.mates } };
}
// what any fight in the open does to you and yours. Nobody who goes down is gone: they stay at home for a ride
export function bodies(s, { how, out = null, used = {}, mates = null }) {
  const bag = { ...s.bag }; for (const [id, k] of Object.entries(used)) { bag[id] = Math.max(0, (bag[id] || 0) - k); if (!bag[id]) delete bag[id]; }
  const q = used.bandage && out?.on !== 0 ? { ...s, bag, life: { ...lifeOf(s), hold: 1 } } : { ...s, bag }, fit = lifeOf(s).fit, spent = how === 'left' && out ? { ...out, left: Math.max(0, out.left - 0.05) } : out, body = comeOut(q, spent, { wrecked: how === 'lost' });
  if (how === 'left') { body.news.left = Math.min(body.news.was, body.news.now); body.news.back = 0; } let n = { ...body.state, life: { ...body.state.life, fit } }, tale = []; // a fight is not a ride: nobody rests in one
  if (mates) { n = crewFit(n, mates.fit); n.crew = (n.crew || []).map((m) => { if (!(m.id in mates.fit)) return m; const down = mates.out.includes(m.id); tale.push({ id: m.id, down, fit: lifeOf(n).fit[m.id] ?? 1 }); return down ? { ...m, hurt: Math.max(m.hurt || 0, HURT) } : m; }); }
  return { state: n, life: body.news, mates: tale };
}
export const into = goIn; export { CARE, MOST, LAND, BAG, bagCount };
