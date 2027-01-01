import { SETTLEMENTS, applyLegResult, contractDone, levelFromXp, roadsFrom } from './rpg.js';
import { CHANCES, haulOf } from './haul.js';
import { TALES } from './tales/index.js';
import { companion, rival } from './haulFolk.js';
import { THINGS, things } from './haulTalk.js';
import { LEAST } from './haulRide.js';
import { fightOf } from './haulFight.js';
import { RIVALS } from './rivals.js';
import { RECRUITS, lineup, ready } from './faction.js';
import { bestOn } from './best.js';
import { MORE, clockFor } from './haulTime.js';
import { isGone } from './powers.js';
import { trusts } from './quarry.js';
import { CARE, cannot, crewHurt, give, lifeOf, patchCrew, percent, take, use } from './life.js';
import { healPrice, healerOf } from './healers.js';
import { GOODS } from './goods.js';
import { GEAR } from './gear.js';
import { PARTS } from './parts.js';
import { item } from './rack.js';
import { gunAt, gunCount, handGun, loadArsenal, saveArsenal } from './weapons.js';
import { relic, spent, swap, won } from './iron.js';
import { XP, bodies } from './brawl/bodies.js';
import { opLine, opOf } from './ops.js';
import { goOn, leftBy, pileFrom, takeAll, tell } from './brawl/spoils.js';
import { bagCount, bagSize } from './barter.js';
import { roadOf } from './brawl/road.js';
import { rivets } from './money.js';

// ---------------------------------------------------------------------------
// HOW A LONG HAUL GOES, from the first page to the last. A story, told once
// (tales/) or put together for today (haulKinds.js), is a handful of stages: a road,
// a fight, a page with something to decide, an end. This file knows where you are in
// it, what a stage does to the save, and what the one screen in between has to say.
// Nothing in here draws anything, and nothing in here writes the save down: every
// function takes one and gives back another, and ui/Haul.jsx keeps it. (`real` is
// false in the sandbox: then the drawer with your guns stays shut as well.)
//
//   rpg.haul.on   { id, script, seed, from, here, at, n, m, left, tries, flags, guest, load, clock, mark, table, faces, said, got, over, bike, run, paid }
//     id       the story. script: the whole of it, for the ones that repeat: they are made once, and an update
//              can't change one you are in the middle of
//     here     the town you are in     at   the stage you are looking at     run  you are on the road, or in the fight, of that stage: a page that was
//              closed there opens at the stage again, and nothing is lost by it
//     n, m     roads done, fights done     left  chances     tries  how often this stage went wrong     last  the place you came in on the last road
//     guest    { who, life }           load  { good, n, of, soft, least }       mark  { who, life }
//     clock    { left, more, was }     table { name: points }      faces  bodies you have fought today
//     said     what the last thing you did came to: { how, title, text, lines: [[kind, text]], life }
//     over     null until there is nothing more to do: { how: 'done' | 'failed' | 'quit', end, title, text, good, got: [[kind, text]] }
//
//   begin(s, story)       off you go                    page(s, side)    what the screen shows, with everything you can press
//   choose(s, key)        you pressed something that is not a road and not a fight
//   ride(s, ctx)          what RaceScreen needs for the road that comes next      rode(s, leg, results, earned)   how it went
//   fight(s, side)        what BrawlScreen needs                                  fought(s, F, end)               how that went
//   quit(s)               it fails                      done(s)          back to the map
// ---------------------------------------------------------------------------
const Cap = (t) => t.toLowerCase().replace(/(^|[ .-])([a-z])/g, (m, a, b) => a + b.toUpperCase()), list = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const townName = (id) => Cap(SETTLEMENTS[id]?.name || id || '');
const ONE = ['no', 'one', 'two', 'three'], and = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
export const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'TH' : ['TH', 'ST', 'ND', 'RD'][n % 10] || 'TH'}`;

export const storyOf = (on) => on?.script || TALES.find((t) => t.id === on?.id) || null;
export const stageOf = (s) => { const on = s.haul?.on; return (on && storyOf(on)?.stages[on.at]) || null; };
const on = (s) => s.haul.on, put = (s, o) => ({ ...s, haul: { ...s.haul, on: { ...s.haul.on, ...o } } });
const WAGE = (s) => (s.perks?.includes('scraprat') ? 1.3 : 1);

// ---- what a story may ask about. Several words, and all of them have to hold; a ! in front turns one round
const NUMBERS = {
  legs: (s) => s.legsRidden || 0, level: (s) => levelFromXp(s.xp), scrap: (s) => s.scrap, life: (s) => percent(lifeOf(s).at), crew: (s) => (s.founded ? ready(s).length : 0), hauls: (s) => haulOf(s).n,
  load: (s, o) => (o?.load ? (100 * o.load.n) / o.load.of : 0), guest: (s, o) => (o?.guest ? 100 * o.guest.life : 0), mark: (s, o) => (o?.mark ? 100 * o.mark.life : 0), chances: (s, o) => o?.left ?? CHANCES, place: (s, o) => o?.last ?? 99, table: (s, o) => placeIn(o?.table), clock: (s, o) => o?.clock?.left ?? 0, rides: (s, o) => o?.n ?? 0,
};
const WORDS = {
  guest: (s, o) => !!o?.guest, load: (s, o) => !!o?.load && o.load.n > 0, mark: (s, o) => !!o?.mark && o.mark.life > 0, founded: (s) => !!s.founded, crew: (s) => NUMBERS.crew(s) > 0, rain: (s, o) => !!o?.rain, healed: (s) => lifeOf(s).at >= 1,
};
const ABOUT = { gone: (s, a) => isGone(s, a), beat: (s, a) => !!s.bosses?.[a], ours: (s, a) => !!s.flags?.[a], trust: (s, a) => trusts(s, a), met: (s, a) => !!s.met?.[a], part: (s, a) => !!s.parts?.[a], done: (s, a) => { const [id, end] = a.split('='), d = haulOf(s).done[id]; return end ? d === end : !!d; } };
export function holds(cond, s, o = s.haul?.on) {
  return String(cond || '').trim().split(/\s+/).filter(Boolean).every((w) => {
    const no = w[0] === '!', q = no ? w.slice(1) : w, m = /^(\w+)([<>])(-?\d+)$/.exec(q), k = q.indexOf(':');
    const v = m ? NUMBERS[m[1]] && (m[2] === '<' ? NUMBERS[m[1]](s, o) < +m[3] : NUMBERS[m[1]](s, o) > +m[3]) : k > 0 ? ABOUT[q.slice(0, k)]?.(s, q.slice(k + 1)) : WORDS[q] ? WORDS[q](s, o) : !!o?.flags?.includes(q);
    return !!v !== no;
  });
}
// is there such a word at all? For the check. Anything else is taken for a flag
export const knows = (w) => { const q = w.replace(/^!/, ''), m = /^(\w+)[<>]-?\d+$/.exec(q), k = q.indexOf(':'); return m ? !!NUMBERS[m[1]] : k > 0 ? !!ABOUT[q.slice(0, k)] : WORDS[q] ? true : null; };

// ---- the words. A text is a string, or a list of [condition, string] of which the first that fits is taken; a bare string always fits
const pickText = (v, s) => (Array.isArray(v) ? list(v).map((q) => (Array.isArray(q) ? (holds(q[0], s) ? q[1] : null) : q)).find((q) => q != null) ?? '' : v || '');
export const whoIs = (s) => { const w = on(s)?.guest?.who, own = w && storyOf(on(s))?.riders?.[w]; return companion(own ? { ...own, id: w } : w); };
export const markOf = (s) => { const o = on(s); return o?.mark ? rival(o.mark.who, storyOf(o)?.riders) : null; };
export function say(v, s, x = {}) {
  const o = s.haul?.on, L = o?.load, t = pickText(v, s); if (!t.includes('{')) return t;
  const W = { here: () => townName(o?.here), to: () => townName(x.to || nextTown(s)), from: () => townName(x.from || o?.from), n: () => (L ? L.n : x.n), of: () => L?.of, good: () => things(L?.good, L?.n), guest: () => Cap(whoIs(s)?.name || ''), mark: () => Cap(markOf(s)?.name || ''), left: () => ONE[o?.left] || `${o?.left}`, place: () => nth(o?.last || 1).toLowerCase() };
  return t.replace(/\{(\w+)\}/g, (m, k) => { const w = x[k] ?? W[k]?.(); return w == null || w === '' ? m : w; });
}
const nextTown = (s) => { const st = stageOf(s), o = on(s); return st?.ride ? roadTo(o.here, st.ride)?.dest : null; };
export const roadTo = (here, track) => roadsFrom(here).find((r) => r.trackId === track) || null;

// ---- how one goes on. An outcome is the name of the next stage, or { to, text, .. }, or a list of those of which the first whose `if` holds is taken
export function outcome(v, s) { const o = list(v).map((q) => (typeof q === 'string' ? { to: q } : q)).find((q) => holds(q.if, s)); return o || {}; }

const ORDER = (t) => Object.entries(t || {}).sort((a, b) => b[1] - a[1] || (a[0] === 'YOU' ? -1 : b[0] === 'YOU' ? 1 : 0));
export const tableOf = (s) => ORDER(on(s)?.table).map(([name, pts]) => ({ name, pts, me: name === 'YOU' }));
function placeIn(t) { const l = ORDER(t); return t ? l.findIndex(([n]) => n === 'YOU') + 1 : 1; }

const inBag = (s, g) => s.bag?.[g] || 0;
const out = (bag, g, n) => { const b = { ...bag, [g]: Math.max(0, (bag[g] || 0) - n) }; if (!b[g]) delete b[g]; return b; };
function learn(s, xp, lines) { const q = { ...s, xp: s.xp + xp }, up = levelFromXp(q.xp) - levelFromXp(s.xp); if (up > 0) lines?.push(['good', `You are level ${levelFromXp(q.xp)} now.`]); return q; }
const both = (s, scrap, xp) => put({ ...s, scrap: s.scrap + scrap }, { got: { scrap: on(s).got.scrap + scrap, xp: on(s).got.xp + xp } });

// something that changes hands: 'good:oil', 'part:belt', 'gun:brinedog', 'gear:tolltank', 'wear:cape' (or just 'cape') -> { state, name, had }. Of a relic gun there can be several: iron.js
const cut = (k) => { const i = k.indexOf(':'); return i < 0 ? ['wear', k] : [k.slice(0, i), k.slice(i + 1)]; };
export function thingName(key) { const [k, id] = cut(key); return (k === 'gun' ? handGun(id)?.name : k === 'gear' ? GEAR[id]?.name : k === 'part' ? PARTS[id]?.name : k === 'good' ? GOODS[id]?.name : item(id)?.name) || null; }
export function hasThing(s, key, a = loadArsenal()) { const [k, id] = cut(key); return k === 'gun' ? gunCount(`gun:${id}`, a) > 0 : k === 'gear' ? (s.gear || []).includes(id) : k === 'part' ? !!s.parts?.[id] : k === 'good' ? false : (Array.isArray(s.wear) ? s.wear : []).includes(id); }
export function handOver(s, key, real = true, n = 1) {
  const [k, id] = cut(key), name = thingName(key); if (!name) return { state: s, name: null }; if (relic(key)) return won(s, key, { real });
  if (k === 'good') return { state: { ...s, bag: { ...s.bag, [id]: inBag(s, id) + n } }, name }; if (hasThing(s, key)) return { state: s, name, had: 1 };
  if (k === 'gun') { if (real) { const a = loadArsenal(); a.owned = { ...a.owned, [id]: 1 }; saveArsenal(a); } return { state: s, name }; }
  if (k === 'gear') return { state: { ...s, gear: [...(s.gear || []), id], fuelMax: s.fuelMax + (GEAR[id].tank || 0) }, name }; if (k === 'part') return { state: { ...s, parts: { ...s.parts, [id]: 1 } }, name };
  return { state: { ...s, wear: [...(Array.isArray(s.wear) ? s.wear : []), id] }, name };
}

// what an outcome does besides leading on -> new state. lines: what the page should say about it
function effects(s, e, lines, real) {
  let q = s; const o = () => on(q);
  if (e.set || e.drop) { const gone = new Set(list(e.drop)); q = put(q, { flags: [...new Set([...o().flags.filter((f) => !gone.has(f)), ...list(e.set)])] }); }
  if (e.guest !== undefined) { q = put(q, { guest: e.guest ? { who: e.guest, life: 1 } : null }); }
  if (e.guestLife && o().guest) { const life = clamp(o().guest.life + e.guestLife / 100, LEAST, 1); q = put(q, { guest: { ...o().guest, life } }); }
  if (e.load !== undefined) q = put(q, { load: e.load ? { good: e.load.good, n: e.load.n, of: e.load.n, soft: e.load.soft ?? 1, least: e.load.least ?? 0.5 } : null });
  if (e.soft && o().load) q = put(q, { load: { ...o().load, soft: e.soft } });
  if (e.loadBy && o().load) { const L = o().load, n = Math.max(0, L.n + e.loadBy); lines.push([e.loadBy < 0 ? 'bad' : 'good', `${Math.abs(n - L.n)} ${things(L.good, Math.abs(n - L.n))} ${e.loadBy < 0 ? 'gone' : 'more'}.`]); q = put(q, { load: { ...L, n, of: Math.max(L.of, n) } }); }
  if (e.mark !== undefined) q = put(q, { mark: e.mark ? { who: e.mark, life: 1 } : null }); if (e.markLife && o().mark) q = put(q, { mark: { ...o().mark, life: clamp(o().mark.life + e.markLife / 100, 0, 1) } });
  if (e.clock !== undefined) { const left = typeof e.clock === 'string' ? clockFor(course(q).filter((c) => c.k === 'ride').map((c) => c.track), o().bike, q, e.clock) : e.clock; q = put(q, { clock: left ? { left, more: MORE, was: left } : null }); } if (e.clockBy && o().clock) q = put(q, { clock: { ...o().clock, left: Math.max(20, o().clock.left + e.clockBy) } });
  if (e.against) q = put(q, { table: { YOU: 0, ...Object.fromEntries(e.against.map((w) => [rival(w, storyOf(o())?.riders)?.name, 0])) } });
  if (e.life) { const was = lifeOf(q).at; q = e.life > 0 ? give(q, e.life / 100) : take(q, -e.life / 100); const d = percent(lifeOf(q).at) - percent(was); if (d) lines.push([d > 0 ? 'good' : 'bad', `Your life went ${d > 0 ? 'up' : 'down'} by ${Math.abs(d)}%.`]); }
  if (e.scrap) { const n = Math.max(-q.scrap, e.scrap); q = both(q, n, 0); if (n) lines.push([n > 0 ? 'good' : '', n > 0 ? `+${rivets(n)}.` : `You paid ${rivets(-n)}.`]); }
  for (const [g, n] of Object.entries(e.give || {})) { const k = Math.min(n, inBag(q, g)); q = { ...q, bag: out(q.bag || {}, g, k) }; if (k) lines.push(['', `${k} ${things(g, k)} taken out of your bag.`]); }
  for (const [g, n] of Object.entries(e.get || {})) { const k = Math.min(n, Math.max(0, bagSize(q) - bagCount(q))); q = { ...q, bag: { ...q.bag, [g]: inBag(q, g) + k } }; lines.push([k ? 'good' : '', k ? `${k} ${things(g, k)} put into your bag.` : `There were ${n} ${things(g, n)} for you, but your bag is full.`]); }
  if (e.thing) { const r = handOver(q, e.thing, real); if (r.name && !r.had) { q = r.state; lines.push(['good', `You get ${r.name}.`]); } }
  if (e.trust && !trusts(q, e.trust)) { q = { ...q, vouch: { ...q.vouch, [e.trust]: 1 } }; lines.push(['good', `${townName(e.trust)} trusts you now. Everything there costs you a quarter less.`]); }
  if (e.xp) { q = learn(both(q, 0, e.xp), e.xp, lines); lines.push(['good', `+${e.xp} XP.`]); }
  if (e.chances) q = put(q, { left: clamp(o().left + e.chances, 1, CHANCES) });
  return q;
}

// ---- off you go. o: { bike, seed, real }
export function begin(s, story, { bike = null, seed = 1 + Math.floor(Math.random() * 999998), real = true, here = story.town } = {}) {
  const h = haulOf(s), lines = [], w = story.with || {}, start = { id: story.id, ...(story.kind && { script: story, kind: story.kind }), seed, from: here, here, at: story.start, n: 0, m: 0, left: CHANCES, tries: 0, flags: [], guest: null, load: null, clock: null, mark: null, table: null, faces: [], said: null, got: { scrap: 0, xp: 0 }, over: null, bike, last: null, run: 0 };
  let q = { ...s, haul: { ...h, on: start } }; q = effects(q, w, lines, real); return put(q, { said: lines.length ? { how: 'start', title: '', text: '', lines } : null });
}

// on to whatever comes next. o: an outcome; said: what the page says happened
function follow(s, o, said, real) {
  let q = effects(s, o, said.lines, real); if (o.text) said.text = say(o.text, q); const to = o.to === 'again' || !o.to ? on(q).at : o.to; q = put(q, { at: to, tries: o.to === 'again' ? on(q).tries + 1 : 0, said, run: 0 });
  const L = on(q).load; if (L && L.n < L.of * L.least && stageOf(q)?.end === undefined) return fail(q, said, `${L.n ? `Only ${L.n} of ${L.of} ${things(L.good, L.of)} are left` : `You have lost all the ${things(L.good, 9)}`}. That is too little, and nobody pays for it.`);
  return stageOf(q)?.end !== undefined ? close(q, said, real) : q;
}
// a chance is gone -> new state. The last one takes the job with it
const spend = (s) => put(s, { left: Math.max(0, on(s).left - 1) });
function fail(s, said, why = '', how = 'failed') {
  const st = storyOf(on(s)), h = haulOf(s); let q = put(s, { said, run: 0, over: { how, end: null, good: false, title: how === 'quit' ? 'YOU GAVE UP' : on(s).left > 0 ? 'THE LONG HAUL HAS FAILED' : 'YOU HAVE NO CHANCES LEFT', text: `${why ? `${why} ` : ''}${say(how === 'quit' ? st?.quit || st?.failed : st?.failed, s)}`.trim(), got: [] } });
  if (st && !st.kind) q = { ...q, haul: { ...q.haul, again: { ...h.again, [st.id]: (q.legsRidden || 0) + (st.again ?? 5) } } }; return q;
}
export const quit = (s) => fail(s, { how: 'quit', title: '', text: '', lines: [] }, '', 'quit');

// what it brings in the end, for the board as well: { scrap, xp, each, relic, part, trust, get }. st: the end it came to
export function payOf(story, s, st = null) { const P = { ...story.pay, ...(st && typeof st.pay === 'object' ? st.pay : {}) }, f = st && typeof st.pay === 'number' ? st.pay : 1, m = WAGE(s); return { ...P, scrap: Math.round((P.scrap || 0) * f * m), xp: Math.round((P.xp || 0) * f), each: P.each ? P.each * f * m : 0 }; }
function close(s, said, real) {
  const st = stageOf(s), T = storyOf(on(s)), h = haulOf(s), P = payOf(T, s, st), got = [], L = on(s).load; let q = s;
  const scrap = P.scrap + Math.round(P.each * (L?.n || 0)); if (scrap) got.push(['good', `+${rivets(scrap)}${P.each && L ? ` for ${L.n} ${things(L.good, L.n)}` : ''}.`]); q = both({ ...q, deeds: { ...q.deeds, contracts: (q.deeds?.contracts || 0) + 1 } }, scrap, P.xp);
  if (P.relic) { const r = handOver(q, P.relic, real), n = r.had ? swap(P.relic) : 0; if (n) { q = both(q, n, 0); got.push(['good', `You already have ${r.name}, so you get ${rivets(n)} instead.`]); } else if (r.name) { q = r.state; got.push(['big', r.n > 1 ? `ANOTHER ${r.name}` : r.name, P.relic]); } } if (P.part) { const r = handOver(q, `part:${P.part}`, real); if (r.name) { q = r.state; got.push(['good', `You get ${r.name}, a part for building a bike or a gun.`]); } }
  if (P.trust && !trusts(q, P.trust)) { q = { ...q, vouch: { ...q.vouch, [P.trust]: 1 } }; got.push(['good', `${townName(P.trust)} trusts you now. Everything there costs you a quarter less.`]); } for (const [g, n] of Object.entries(P.get || {})) { q = { ...q, bag: { ...q.bag, [g]: inBag(q, g) + n } }; got.push(['good', `${n} ${things(g, n)} put into your bag.`]); }
  if (P.xp) { got.splice(scrap ? 1 : 0, 0, ['good', `+${P.xp} XP.`]); q = learn(q, P.xp, got); }
  q = put(q, { over: { how: 'done', end: st.end, good: st.good !== false, title: st.title || 'DONE', text: say(st.text, q), got } });
  return { ...q, haul: { ...q.haul, n: h.n + 1, ...(T.kind ? {} : { done: { ...h.done, [T.id]: st.end } }) } };
}
// over and read. One that was put together for today doesn't come back, but the very first one does until it has been done
export function done(s0) { const o = haulOf(s0).on, s = Number.isFinite(o?.script?.iron) ? spent(s0, o.script.town, 'haul', o.script.iron) : s0, h = haulOf(s), keep = !o?.kind || (o.id === 'first' && o.over?.how !== 'done') || h.past.includes(o.id); return { ...s, haul: { ...h, on: null, past: keep ? h.past : [...h.past.filter((k) => k === 'first'), ...h.past.filter((k) => k !== 'first').slice(-30), o.id] } }; }
// a save out of an older game, in the middle of a story that has been changed since: it was nobody's fault, so it can be asked for again
export function mend(s) { const h = haulOf(s), o = h.on; if (!o) return { ...s, haul: h }; const q = { ...s, haul: h }; return SETTLEMENTS[o.here] && (o.over || stageOf(q)) && storyOf(o) ? q : { ...q, haul: { ...h, on: null } }; }

// ---- a road ----------------------------------------------------------------------
const AS = { race: 'milkrun', parcel: 'delivery', escort: 'escort', duel: 'duel', purge: 'purge', mark: 'assassin', chased: 'purge', down: null }; // as what Game knows it
// the field: whoever has to be in it, and regulars for the rest, never more than an ordinary road has
function field(s, must, seed) {
  const n = Math.max(6, 12 - (s.founded ? ready(s).length : 0)), rest = RIVALS.map((_, i) => i).filter((i) => !must.includes(i)); let r = (seed * 2654435761 + 11) >>> 0; const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
  while (rest.length + must.length > n && rest.length) rest.splice(Math.floor(rnd() * rest.length), 1); const all = [...rest]; must.forEach((q, k) => all.splice(Math.min(all.length, typeof q === 'number' ? q : 1 + k * 2), 0, q)); return all; // in about the order they always start in
}
export function ride(s, ctx) {
  const o = on(s), st = stageOf(s), T = storyOf(o), road = roadTo(o.here, st.ride), R = T.riders || {}, as = st.as || 'race', all = (l) => list(l).map((q) => rival(q, R)?.entry).filter((q) => q != null), foe = st.foe != null ? rival(st.foe, R) : null, mark = ['chase', 'mark'].includes(as) || o.mark ? markOf(s) : null;
  const named = o.table ? Object.keys(o.table).filter((n) => n !== 'YOU').map((n) => rivalByName(n, R)) : [], guest = as === 'escort' ? whoIs(s) : null; let foes = null;
  if (as === 'duel') foes = [foe.entry]; else if (st.foes) foes = all(st.foes); else if (named.length || foe || (mark && as !== 'escort')) foes = field(s, [...new Set([...named, foe?.entry, mark?.entry].filter((q) => q != null))], o.seed + o.n);
  const type = as === 'down' ? st.what : AS[as] || null, top = st.top || (as === 'race' ? 14 : null), contract = { type: (as === 'race' && !st.top) || as === 'chase' || as === 'round' ? null : type, pos: top, n: st.n, foes, guest, wild: list(st.wild), targetIdx: as === 'mark' && typeof mark.entry === 'number' ? mark.entry : undefined, targetName: as === 'mark' ? mark.name : undefined, top: as === 'mark' ? st.top : undefined };
  const grid = lineup(s, { ...contract, type: contract.type || 'milkrun' }, { ...ctx, trackId: road.trackId }), L = o.load, legs = course(s).filter((c) => c.k === 'ride').length + o.n;
  return {
    road, contract, grid, from: o.here, best: bestOn(s, road), mode: as === 'parcel' ? 'package' : 'race', rain: st.rain ?? null, seq: `${o.id}-${o.seed}-${o.at}-${o.n}-${o.tries}-${o.left}`,
    game: contract.type ? { type: contract.type, n: contract.n, pos: contract.pos, foes: 1 } : null, hunt: as === 'mark' ? { idx: contract.targetIdx, name: mark.name, needPos: st.top || null } : null,
    haul: { tag: `ROAD ${o.n + 1} OF ${legs}`, quiet: st.guns === false, load: L ? { good: L.good, n: L.n, of: L.of, soft: L.soft, legs } : null, clock: o.clock ? { left: o.clock.left, more: o.clock.more, chances: o.left } : null, guest: guest ? o.guest.life : null, mark: mark ? { name: mark.name, life: o.mark?.life ?? 1, chase: as === 'chase' ? st.by || 12 : 0 } : null, chased: as === 'chased', table: o.table ? Object.keys(o.table).filter((n) => n !== 'YOU') : null },
    brief: { haul: 1, tag: `LONG HAUL, ROAD ${o.n + 1} OF ${legs}`, goal: say(st.goal, s) || `Get to ${townName(road.dest)}.`, by: Cap(T.name), desc: say(st.brief, s), pays: '' },
  };
}
const rivalByName = (name, R) => { const own = Object.keys(R).find((k) => R[k].name === name); return rival(own ?? name, R)?.entry ?? NAMED(name); };
const NAMED = (name) => ['lantern', 'monsoon', 'brake', 'turn', 'molar', 'mould', 'tendon', 'bit', 'twitch', 'fuse', 'double', 'blink', 'quick', 'stump', 'kindling', 'salt', 'clean', 'ash', 'change', 'twice', 'bailiff', 'receipt', 'tally'].find((id) => rival(id)?.name === name);

// did it do what it had to?
const DROP = 0.2; // of the load, for a wreck and for a lost fight
function did(st, s, leg, results, earned) {
  const me = results.find((r) => r.isPlayer), as = st.as || 'race', x = earned?.haul || {}; if (!me || me.out) return false;
  if (as === 'round') return results.some((p) => s.haul.on.table?.[p.name] !== undefined && !p.isPlayer && p.pos > me.pos); // not the last of them
  if (as === 'race') return !st.top || me.pos <= st.top; if (as === 'chase') return !!x.mark && (x.mark.out || x.mark.by <= (st.by || 12)); if (as === 'chased') return true;
  return contractDone(leg.contract, results, earned);
}
export function rode(s, leg, results, earned, real = true) {
  const o = on(s), st = stageOf(s), me = results.find((r) => r.isPlayer), x = earned?.haul || {}, wreck = !me || !!me.out, ok = !wreck && did(st, s, leg, results, earned), as = st.as || 'race', lines = [];
  const r = applyLegResult(s, { road: leg.road, contract: { ...leg.contract, reward: 0, xp: 0 } }, results, earned, { haul: 1 }), sum = r.summary; let q = { ...r.state, haul: s.haul };
  if (sum.scrap) lines.push(['good', `+${rivets(sum.scrap)}, +${sum.xp} XP.`]); else lines.push(['good', `+${sum.xp} XP.`]); if (sum.levelUp) lines.push(['good', `You are level ${levelFromXp(q.xp)} now.`]); if (sum.best?.fresh && sum.best.old) lines.push(['good', 'This is your best time on this road.']);
  q = put(q, { got: { scrap: o.got.scrap + sum.scrap, xp: o.got.xp + sum.xp }, last: me?.pos ?? 99, rain: x.rain ? 1 : 0 });
  if (o.load && x.load != null) { const n = Math.max(0, x.load - (wreck ? Math.round(o.load.of * DROP) : 0)), gone = o.load.n - n; if (gone > 0) lines.push(['bad', `You lost ${gone} ${things(o.load.good, gone)} on the road. ${n} left.`]); q = put(q, { load: { ...o.load, n } }); }
  if (o.guest && x.guest) { const life = x.guest.out ? 0 : Math.max(LEAST, x.guest.life); q = put(q, { guest: { ...o.guest, life } }); }
  if (o.mark && x.mark) q = put(q, { mark: { ...o.mark, life: x.mark.out ? 0 : Math.min(o.mark.life, Math.max(0.05, x.mark.life)) } });
  if (o.table && !wreck) { const rows = results.filter((p) => p.isPlayer || o.table[p.name] !== undefined), t = { ...o.table }; rows.forEach((p, k) => { if (!p.out) t[p.isPlayer ? 'YOU' : p.name] += rows.length - k; }); q = put(q, { table: t }); }
  if (o.clock && x.clock != null) { if (x.late) { q = put(q, { left: Math.max(0, o.left - x.late) }); lines.push(['bad', `You ran out of time${x.late > 1 ? ` ${x.late} times, and it cost you ${x.late} chances` : ', and it cost you a chance'}.`]); } q = put(q, { clock: { ...o.clock, left: wreck ? Math.max(20, o.clock.was - 15) : Math.max(1, x.clock) } }); }
  for (const c of sum.news?.crew || []) if (c.out) lines.push(['bad', `${Cap(c.name)} is hurt and cannot ride on the next road.`]); for (const n of sum.news?.quit || []) lines.push(['bad', `${Cap(n)} has left your crew.`]);
  const g = whoIs(s), lost = o.guest && x.guest?.out, title = wreck ? 'YOU WERE WRECKED' : lost ? `${g.name} WAS WRECKED` : ok && as === 'chase' && x.mark.out ? `YOU STOPPED ${markOf(s).name}` : ok && as === 'parcel' ? 'YOU BROUGHT THE PACKAGE IN' : !ok && as === 'parcel' ? 'SOMEBODY ELSE HAS THE PACKAGE' : `YOU CAME IN ${nth(me.pos)}`;
  const said = { how: wreck ? 'wreck' : ok ? 'won' : 'lost', title, text: '', lines, life: sum.life, road: leg.road.trackId };
  if (ok) q = put(q, { n: o.n + 1, here: leg.road.dest, tries: 0 }); if (!wreck && on(q).clock) q = put(q, { clock: { ...on(q).clock, was: on(q).clock.left } });
  if (ok && on(q).left > 0) return follow(q, outcome(st.won, q), said, real); if (!ok && (wreck || !outcome(st.lost, q).free)) q = spend(q); if (on(q).left <= 0) return fail(back(q, o), said);
  // it went wrong, and there is another chance. Somebody who was wrecked rides the same road again; otherwise the story says how it goes on
  let v = wreck ? (st.wreck ? outcome(st.wreck, q) : { to: 'again' }) : st.lost ? outcome(st.lost, q) : { to: 'again' }; if (lost && !wreck && !st.lost) { v = { to: 'again' }; q = put(q, { guest: { ...o.guest, life: 0.55 } }); said.text = `${Cap(g.name)} has been patched up. It cost you a chance, and you both ride the same road again.`; } else if (lost && wreck) q = put(q, { guest: { ...o.guest, life: 0.55 } });
  if (o.mark && on(q).mark && on(q).mark.life <= 0 && v.to === 'again') q = put(q, { mark: { ...o.mark, life: 0.3 } }); if (v.to === 'again' && !said.text) said.text = say(v.text || st.again, q) || (wreck ? `You wake up in ${townName(o.here)}. The wreck cost you a chance, and you ride the same road again.` : `The road does not count, and it cost you a chance. You go back to ${townName(o.here)} and ride it again.`);
  if (v.to === 'again') q = back(q, o); else if (!wreck) q = put(q, { n: o.n + 1, here: leg.road.dest }); return follow(q, v, said, real);
}
const back = (s, o) => put({ ...s, location: o.here }, { here: o.here });

// ---- a fight -------------------------------------------------------------------------
export function fight(s, side) { const o = on(s), st = stageOf(s); let h = 0; for (const c of o.at) h = (h * 31 + c.charCodeAt(0)) >>> 0; return fightOf(st.fight, { town: o.here, k: o.m, side, seed: 1 + ((o.seed * 7 + (h % 9973) * 13) % 999983), met: o.faces || [] }); }
// you got away: it costs a chance, but nobody takes anything from you. It goes on where a lost fight does, unless the stage says otherwise (left)
function gotAway(st, s) {
  const own = typeof st.left === 'string' ? { text: st.left } : st.left || {}, { text: _, load, loadBy, clockBy, ...v } = outcome(st.lost || st.won, s);
  return { ...v, text: 'You got back to your bike and rode off before they could take anything from you.', ...own };
}
// how: 'won', 'lost' or 'left'. out: Flesh.out(), used: what came out of the bag, down: the ones who are still lying there, mates: matesAfter()
// look: the things stay where they are, and you go through them yourself (searched())
export function fought(s, F, { how, out: left = null, used = {}, down = [], mates = null }, real = true, look = false) {
  const o = on(s), st = stageOf(s), won = how === 'won', r = bodies(s, { how, out: left, used, mates }), lines = [], xp = won ? XP + 2 * down.length : 0; let q = { ...r.state, haul: s.haul };
  if (won) {
    q = learn(both(q, 0, xp), xp, lines); lines.unshift(['good', `+${xp} XP.`]); const L = leftBy(down); q = { ...q, road: { ...roadOf(q), on: null, pile: pileFrom('haul', L.things, look ? L.who : null) } }; const had = q.scrap, all = look ? { state: q, took: [] } : takeAll(q, real ? () => {} : null), took = all.took; q = look ? q : goOn(all.state);
    const n = q.scrap - had; q = both({ ...q, scrap: had }, n, 0); const better = took.filter((t) => !['scrap', 'junk', 'hide'].includes(t.k.split(':')[0])).map((t) => { const w = tell({ k: t.k, n: t.n }, q); const name = w.kind === 'good' ? things(w.id, t.n) : Cap(w.name); return t.n > 1 ? `${t.n} ${name}` : w.kind === 'good' ? `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}` : name; });
    if (n || better.length) lines.push(['good', `You took ${and([...(n ? [rivets(n)] : []), ...better])} from them.`]);
  } else if (how !== 'left' && o.load) { const gone = Math.min(o.load.n, Math.round(o.load.of * DROP)); if (gone) { q = put(q, { load: { ...o.load, n: o.load.n - gone } }); lines.push(['bad', `They took ${gone} ${things(o.load.good, gone)}. ${o.load.n - gone} left.`]); } }
  for (const m of r.mates) if (m.down || m.fit < 0.995) lines.push([m.down ? 'bad' : '', m.op ? opLine(Cap(RECRUITS[m.id].name), m.op) : m.down ? `${Cap(RECRUITS[m.id].name)} is hurt and cannot ride on the next road.` : `${Cap(RECRUITS[m.id].name)} has ${percent(m.fit)}% life left.`]);
  q = put(q, { m: o.m + 1, faces: [...new Set([...(o.faces || []), ...F.bodies])].slice(-7) }); const said = { how: won ? 'won' : 'lost', title: won ? 'YOU WON THE FIGHT' : how === 'left' ? 'YOU GOT AWAY' : 'YOU LOST THE FIGHT', text: '', lines, life: r.life };
  if (won) return follow(q, outcome(st.won, q), said, real); q = spend(q); if (on(q).left <= 0) return fail(q, said);
  if (how === 'left') return follow(q, gotAway(st, q), said, real);
  const v = outcome(st.lost || st.won, q); if (!st.lost) said.text = 'They let you go. It cost you a chance.'; return follow(q, st.lost ? v : { ...v, text: undefined }, said, real);
}

// what you took from them counts as earned on this job. was: before you went through their things. The page may have been closed over it: then
// all of it is taken for you, as if you had
export const searched = (was, s) => { const n = s.scrap - was.scrap, q = goOn(s); return n > 0 && q.haul?.on ? both({ ...q, scrap: was.scrap }, n, 0) : q; };
export const gather = (s, real = true) => (roadOf(s).pile ? searched(s, takeAll(s, real ? () => {} : null).state) : s);

// ---- the page ------------------------------------------------------------------------
// the way from here if all goes well, for the map and the strip on the page: [{ k: 'ride' | 'fight' | 'page' | 'end', at, track, from, to, km }]
export function course(s0) {
  let s = { ...s0, haul: haulOf(s0) }; const list = [], seen = new Set();
  for (let i = 0; i < 40; i++) {
    const o = on(s), st = stageOf(s); if (!st || seen.has(o.at)) break; seen.add(o.at); if (st.end !== undefined) { list.push({ k: 'end', at: o.here, id: o.at }); break; } let v;
    if (st.ride) { const r = roadTo(o.here, st.ride); if (!r) break; list.push({ k: 'ride', id: o.at, at: o.here, track: r.trackId, from: o.here, to: r.dest, km: r.km, reversed: r.reversed, as: st.as || 'race' }); s = put(s, { here: r.dest, n: o.n + 1, last: 1 }); v = outcome(st.won, s); }
    else if (st.fight) { list.push({ k: 'fight', id: o.at, at: o.here }); s = put(s, { m: o.m + 1 }); v = outcome(st.won, s); }
    else { list.push({ k: 'page', id: o.at, at: o.here }); v = (st.opts || []).find((q) => holds(q.if, s) && q.to !== 'quit') || {}; }
    if (!v.to || v.to === 'again') break; s = put(effects(s, { ...v, thing: undefined, trust: undefined }, [], false), { at: v.to });
  }
  return list;
}
// every way through it: [[min, max] roads, [min, max] fights], and all the roads there are in it. Conditions are not looked at
export function shape(T) {
  const roads = new Set(), legs = [99, 0], fights = [99, 0], seen = {}; const next = (v) => list(v).map((q) => (typeof q === 'string' ? q : q.to)).filter((q) => q && q !== 'again');
  const go = (id, n, m, path) => { const st = T.stages[id]; if (!st || path.includes(id)) return; const k = `${id}|${n}|${m}`; if (seen[k]) return; seen[k] = 1; const p = [...path, id]; if (st.end !== undefined) { legs[0] = Math.min(legs[0], n); legs[1] = Math.max(legs[1], n); fights[0] = Math.min(fights[0], m); fights[1] = Math.max(fights[1], m); return; } if (st.ride) roads.add(st.ride); for (const q of new Set([...next(st.won), ...next(st.lost), ...next(st.wreck), ...(st.opts || []).flatMap((x) => next(x))])) go(q, n + (st.ride ? 1 : 0), m + (st.fight ? 1 : 0), p); };
  go(T.start, 0, 0, []); return { legs, fights, roads: [...roads] };
}

// what could be done on this page: a stable key, a label, a line under it, and why not
function needs(o, s) { const pay = o.scrap < 0 ? -o.scrap : 0; if (pay > s.scrap) return `YOU HAVE ONLY ${rivets(s.scrap, true)}`; for (const [g, n] of Object.entries(o.give || {})) if (inBag(s, g) < n) return `YOU HAVE ${inBag(s, g) || 'NONE'}`; return ''; }
const costs = (o) => [o.scrap < 0 ? rivets(-o.scrap, true) : '', ...Object.entries(o.give || {}).map(([g, n]) => `${n} ${things(g, n).toUpperCase()}`)].filter(Boolean).join(', ');
export function guestPrice(s) { const g = on(s).guest; return g && g.life < 1 ? Math.max(1, Math.round((1 - g.life) * 20)) : 0; }
function helpers(s) { // a healer, if there is one where you are, and whatever is in your own bag
  const o = on(s), st = stageOf(s), l = lifeOf(s), out = []; if (!st || o.over || st.end !== undefined) return out; const hurt = l.at < 1 || crewHurt(s) || (o.guest && o.guest.life < 1);
  if (hurt && st.healer !== false && (o.n > 0 || st.healer)) { const c = healerOf(o.here), cost = st.healer === 'free' ? 0 : healPrice(s, o.here) + guestPrice(s), who = l.at < 1 ? 'SEE THE HEALER' : 'SEND THEM TO THE HEALER'; out.push({ key: 'heal', kind: 'help', label: who, line: `${c.name}, ${cost ? rivets(cost, true) : 'FREE OF CHARGE'}${s.scrap < cost ? `. YOU HAVE ONLY ${s.scrap}` : ''}`, locked: s.scrap < cost, cost }); }
  for (const id of CARE) if (inBag(s, id) && !cannot(s, id) && (id !== 'cream' || l.at < 1)) out.push({ key: `use:${id}`, kind: 'help', label: `USE ${id === 'filler' ? 'FILLER PASTE' : id === 'cream' ? 'CREAM' : 'A BANDAGE'}`, line: `${id === 'bandage' && l.at >= 1 ? 'IT CLOSES THE NEXT BAD HIT' : 'FROM YOUR BAG'}, YOU HAVE ${inBag(s, id)}` }); return out;
}
export function people(s) { // how everybody is: [{ name, v: 0..1, kind }]
  const o = on(s), l = lifeOf(s), rows = [{ name: 'YOU', v: l.at, kind: 'me' }]; if (o.guest) rows.push({ name: whoIs(s)?.name || '', v: o.guest.life, kind: 'guest' }); for (const m of s.founded ? s.crew || [] : []) if (!m.rest) rows.push({ name: RECRUITS[m.id]?.name || m.id, v: m.hurt || opOf(m) ? 0 : l.fit[m.id] ?? 1, kind: 'crew', out: !!(m.hurt || opOf(m)), op: !!opOf(m) });
  if (o.mark && o.mark.life > 0 && o.mark.life < 1) rows.push({ name: markOf(s)?.name || '', v: o.mark.life, kind: 'mark' }); return rows;
}
// side: { you, mates } as rules.js wants them, for a page with a fight on it
export function page(s, side = null) {
  const o = on(s), T = storyOf(o), st = stageOf(s), way = course({ ...s, haul: { ...s.haul, on: { ...o } } }), legs = o.n + way.filter((c) => c.k === 'ride').length, base = { name: T.name, tag: '', n: o.n, legs, left: o.left, said: o.said, people: people(s), load: o.load, clock: o.clock?.left ?? null, table: o.table ? tableOf(s) : null, here: o.here, way, got: o.got };
  if (o.over) return { ...base, kind: 'over', over: o.over, tag: `LONG HAUL, ${o.over.how === 'done' ? 'DONE' : 'FAILED'}`, opts: [{ key: 'done', label: 'TO THE MAP' }] };
  const opts = [], own = (q, i) => { if (!holds(q.if, s)) return; const no = needs(q, s), c = costs(q); opts.push({ key: `opt:${i}`, kind: 'say', under: !!q.note, label: say(q.label, s), line: [q.note, c, no].filter(Boolean).join('. '), locked: !!no }); }; let F = null;
  if (st.ride) { const r = roadTo(o.here, st.ride); opts.push({ key: 'ride', kind: 'go', label: say(st.yes, s) || 'CONTINUE', line: `${SETTLEMENTS[o.here].name} TO ${SETTLEMENTS[r.dest].name}, ${r.km.toFixed(1)} KM` }); }
  if (st.fight) { F = side ? fight(s, side) : null; opts.push({ key: 'fight', kind: 'fight', label: say(st.say, s) || 'FIGHT', line: F ? `${F.foes.length === 1 ? 'ONE AGAINST YOU' : `${F.foes.length} AGAINST YOU`}. ${F.stands}` : '' }); }
  (st.opts || []).forEach(own); opts.push(...helpers(s)); const ride = way.find((c) => c.k === 'ride');
  return { ...base, kind: st.ride ? 'ride' : st.fight ? 'fight' : 'page', title: say(st.title, s), text: say(st.text, s, { foes: F?.foes.length, men: F?.men }), goal: st.ride ? say(st.goal, s) : '', next: st.ride ? ride : null, tag: `LONG HAUL, ROAD ${Math.min(legs, o.n + 1)} OF ${legs}`, F, opts: [...opts, { key: 'quit', kind: 'quit', label: 'GIVE UP THE LONG HAUL', line: 'THE LONG HAUL FAILS, AND YOU ARE NOT PAID FOR IT' }] };
}
// something on the page that is not a road and not a fight -> new state, or null if it can't be done
export function choose(s, key, real = true) {
  const o = on(s), st = stageOf(s); if (key === 'done') return o.over ? done(s) : null; if (o.over || !st) return null; if (key === 'quit') return quit(s);
  if (key === 'heal') { const h = helpers(s).find((q) => q.key === 'heal'); if (!h || h.locked) return null; let q = { ...patchCrew(give(s, 1)), scrap: s.scrap - h.cost }; if (o.guest) q = put(q, { guest: { ...o.guest, life: 1 } }); return put(q, { got: { ...o.got, scrap: o.got.scrap - h.cost } }); }
  if (key.startsWith('use:')) return helpers(s).some((q) => q.key === key) ? use(s, key.slice(4)) : null;
  const v = key.startsWith('opt:') && st.opts?.[+key.slice(4)]; if (!v || !holds(v.if, s) || needs(v, s)) return null;
  return follow(s, v, { how: 'said', title: '', text: '', lines: [] }, real);
}
export { THINGS, things, gunAt, give };
