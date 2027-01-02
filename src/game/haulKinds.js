import { tape } from './money.js';
import { SETTLEMENTS, roadsFrom } from './rpg.js';
import { TOWNSFOLK } from './townTalk.js';
import { GOODS, MARKET, localWorth } from './goods.js';
import { RIVALS } from './rivals.js';
import { PARTS } from './parts.js';
import { payMore } from './perks.js';
import { dice } from './brawl/hex.js';
import { isGone } from './powers.js';
import { trusts } from './quarry.js';
import { areaOf } from './regions.js';
import { isCabinet } from './cabinet.js';
import { CHANCES, haulOf } from './haul.js';
import { begin, course, hasThing, holds, shape } from './haulRun.js';
import { canRepeat, payFor, relic, swap } from './iron.js';
import { minutesOf, worthOf } from './haulTime.js';
import { AID, ILL, LOOSE, VIA, WANT, things } from './haulTalk.js';
import { COMPANY, FIGHTS, PAGES, PARCELS, ROUNDS, RUNNERS } from './haulCast.js';
import { ASK, END, FAIL, GOAL, KIND, NO, NOW, QUIT, SHORT, WENT, YES } from './haulWords.js';
import { TALES } from './tales/index.js';

// ---------------------------------------------------------------------------
// THE LONG HAULS THAT REPEAT, and which town has what today. Seven kinds; for each of them this file finds a way through towns that
// suit it, puts somebody in the road in about three gaps out of four, and writes the whole thing down in the very format of the ones that
// are told once (tales/index.js), so that haulRun.js plays them all alike. The same numbers always give the same haul.
//
//   parcel    the package run, road after road. Whoever has it, has it. If somebody else brings it in, you have to get it back
//   supplies  a big load of one plain good, from where it is made to where they want it. Paid by the piece
//   medic     the same for a healer, with a clock over all the roads
//   bag       they want something you have to have in your bag before you start
//   escort    somebody rides beside you, and their life goes along from road to road
//   hunt      somebody is one town ahead, and keeps what you did to them
//   round     a circuit and back home, and the places are added up
//
//   offers(s, town)                 what there is today: [{ key, kind, story, legs, ready, why }], one at least and five at most
//   make(kind, town, seed, o)       one of them, or null if there is no way that suits it. o: { legs, s, easy }
//   facts(story, s)                 what the board says about any haul: legs, fights, minutes, what it brings, the towns
// ---------------------------------------------------------------------------
export const KINDS = Object.keys(KIND), LONGEST = 5, MOST = 5, EVERY = 4; // EVERY: rides until a town has others
const Cap = (t) => t.toLowerCase().replace(/(^|[ .-])([a-z])/g, (m, a, b) => a + b.toUpperCase()), town = (id) => Cap(SETTLEMENTS[id].name), hash = (t) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const pick = (r, l) => l[Math.floor(r() * l.length)], mix = (r, l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; }, and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
const TITLED = /^(SISTER|JUDGE|CAPTAIN|OLD|DR\.|DOCTOR|THE|BROTHER) /, short = (name) => Cap(TITLED.test(name) || /^\w\. /.test(name) ? name : name.split(' ')[0]);
export const person = (t, role) => { const all = Object.entries(TOWNSFOLK[t] || {}), hit = all.find(([k]) => k === role) || all[0]; return hit ? hit[1] : null; };

// ---- ways through the map
const NEXT = Object.fromEntries(Object.keys(SETTLEMENTS).map((t) => [t, roadsFrom(t).map((r) => ({ track: r.trackId, to: r.dest }))]));
const memo = {};
// every way of n roads out of a town that goes through no town twice; home: and back to where it began
export function ways(from, n, home = false) {
  const k = `${from}${n}${home}`; if (memo[k]) return memo[k]; const out = [];
  const go = (at, way, seen) => { if (way.length === n) { if (!home || at === from) out.push(way); return; } for (const e of NEXT[at]) { const back = home && e.to === from && way.length === n - 1; if ((seen.includes(e.to) && !back) || way.some((w) => w.track === e.track)) continue; go(e.to, [...way, { track: e.track, from: at, to: e.to }], [...seen, e.to]); } };
  go(from, [], [from]); return (memo[k] = out);
}
const FOOD = ['cans', 'fish', 'caps', 'salt', 'water', 'coffee'];

// what this kind can do from here, for a way: true, or the goods that would suit it
const SUITS = {
  supplies: (from, way) => MARKET[from].makes.filter((g) => MARKET[way.at(-1).to].wants.includes(g)), bag: (from, way) => MARKET[way.at(-1).to].wants.filter((g) => g !== 'glass' || way.length < 4),
  medic: () => ['x'], parcel: () => ['x'], escort: () => ['x'], hunt: () => ['x'], round: () => ['x'],
};
// no road on the way more than one area harder than where they ask you, if there is such a way at all
function route(kind, from, n, r, least = 2) { for (const fits of [(w) => w.every((e) => areaOf(e.to) <= areaOf(from) + 1), () => true]) for (const len of [n, n - 1, n + 1, n - 2, n + 2, n - 3, n + 3].filter((k) => k >= least && k <= LONGEST)) { if (kind === 'round' && len < 3) continue; const all = ways(from, len, kind === 'round').filter((w) => fits(w) && SUITS[kind](from, w).length); if (all.length) return pick(r, all); } return null; }

// ---- a job
export function make(kind, from, seed, { legs = 3, s = null, easy = false, way = null, least = 2 } = {}) {
  const r = dice(seed * 7919 + hash(from + kind)); r(); way ||= route(kind, from, legs, r, least); if (!way) return null; const end = way.at(-1).to, n = way.length, B = { kind, from, end, way, n, r, s, easy, seed };
  return { ...BUILD(B, WORK[kind](B)) };
}
// what is different about each of them: who and what, and for every road what kind of race it is
const WORK = {
  supplies: ({ from, way, r, easy, n }) => { const g = easy ? 'plugs' : pick(r, SUITS.supplies(from, way)); return { good: g, of: 'load', role: easy ? 'rider' : 'dealer', road: (i) => pick(r, easy ? ['plain'] : ['plain', 'plain', 'plain', 'chased', i ? 'chased' : 'plain', 'late', 'rain']) }; },
  medic: ({ end, r }) => { const [what, ill] = pick(r, ILL[end]); return { ill, good: pick(r, AID[what]), of: 'medic', role: 'healer', road: () => pick(r, ['clock', 'clock', 'clock', 'rain']) }; },
  bag: ({ from, way, r }) => ({ good: pick(r, SUITS.bag(from, way)), of: 'load', role: 'maker', road: () => pick(r, ['plain', 'plain', 'chased', 'late']) }),
  parcel: ({ r }) => ({ parcel: pick(r, PARCELS), of: 'load', role: 'dealer', road: () => 'parcel' }),
  escort: ({ r, n }) => { const quiet = n > 3 ? 1 + Math.floor(r() * (n - 2)) : -1; return { who: pick(r, COMPANY), of: 'guest', role: 'elder', road: (i) => (i === quiet ? 'beside' : 'escort') }; },
  hunt: ({ r, n }) => ({ who: pick(r, RUNNERS), of: 'hunt', role: 'elder', road: (i) => (i < n - 1 ? 'chase' : 'mark') }),
  round: ({ r }) => { const a = mix(r, RIVALS.map((_, i) => i)).slice(0, 3); return { against: a, who: { name: RIVALS[a[0]].name }, of: 'round', role: 'maker', road: () => 'round' }; },
};
const WANTED = { any: ['load', 'medic', 'guest', 'hunt', 'round'], load: ['load', 'medic'], food: ['load', 'medic'], medic: ['medic'], guest: ['guest'], hunt: ['hunt'], round: ['round'] };
const RACE = { plain: {}, clock: {}, rain: { rain: true }, late: { as: 'race', top: 10 }, chased: { as: 'chased' }, parcel: { as: 'parcel' }, escort: { as: 'escort' }, beside: { as: 'escort' }, chase: { as: 'chase', by: 14 }, mark: { as: 'mark' }, round: { as: 'round' } };
const CLOTH = ['dust', 'sand', 'coal', 'rust', 'moss', 'bone', 'sky'], ARMS = [['irons', 'pistols'], ['pistols', 'irons', 'close'], ['pistols', 'mixed', 'close'], ['mixed', 'spray', 'long', 'pistols']], HOW = ['line', 'cover', 'near', 'split', 'ring', 'far'];

function BUILD({ kind, from, end, way, n, r, s, easy, seed }, W) {
  const she = W.who?.who === 'w', tracks = way.map((w) => w.track), good = W.good, X = { start: town(from), end: town(end), END: SETTLEMENTS[end].name, START: SETTLEMENTS[from].name, who: W.who ? short(W.who.name) : '', whole: W.who ? Cap(W.who.name) : '', WHO: W.who ? short(W.who.name).toUpperCase() : '', them: she ? 'her' : 'him', they: she ? 'she' : 'he', they2: she ? 'She' : 'He', their: she ? 'her' : 'his', what: W.who?.what || W.parcel?.[0] || '', what2: (W.who?.what || '').replace(/^t/, 'T'), WHAT: (W.who?.what || W.parcel?.[0] || '').toUpperCase(), good: good ? things(good, 9) : W.of === 'load' ? 'package' : '', GOOD: good ? KIND.supplies.goods[good] : '', roads: ['', 'one road', 'two roads', 'three roads', 'four roads', 'five roads'][n], host: Cap(person(end, { medic: 'healer', supplies: 'dealer', bag: 'maker' }[kind] || 'elder').name), first: town(way[0].to), way: and(way.slice(0, -1).map((w) => town(w.to))), rivals: W.against ? and(W.against.map((i) => Cap(RIVALS[i].name))) : '' };
  const fill = (t, more) => (Array.isArray(t) ? t.map((q) => (Array.isArray(q) ? [q[0], fill(q[1], more)] : fill(q, more))) : t && t.replace(/\{(\w+)\}/g, (m, k) => more?.[k] ?? (X[k] || (k in X ? '' : m)))), told = new Map(), say = (l, more) => { const had = told.get(l) || told.set(l, []).get(l), left = l.filter((q) => !had.includes(q)), q = pick(r, left.length ? left : l); had.push(q); return fill(q, more); }; // not the same sentence twice in one job, if there is another
  // somebody in the road in three gaps out of four, and in a short one nearly always. Never the same people, and never the same page
  const gaps = n - 1, no = easy || (gaps < 3 && r() > 0.16) ? -1 : Math.floor(r() * gaps), suits = (q, t) => WANTED[q.of].includes(W.of) && (q.of !== 'food' || FOOD.includes(good)) && (q.id !== 'trade' || good !== 'cream') && (q.id !== 'trade' || good !== 'cream') && (q.id !== 'trade' || good !== 'cream') && (q.id !== 'trade' || good !== 'cream') && (q.id !== 'trade' || good !== 'cream') && (q.id !== 'trade' || good !== 'cream') && (q.id !== 'trade' || good !== 'cream') && (q.id !== 'trade' || good !== 'cream') && (q.id !== 'trade' || good !== 'cream') && (!q.there || q.there.split(' ').includes(t)) && (!q.if || !q.if.startsWith('!gone') || !s || !isGone(s, q.if.split(':')[1])) && (!q.she || she) && (!q.he || !she), had = new Set(), cloth = mix(r, CLOTH);
  const own = (l) => (l.length && r() < 0.62 ? l : null), some = (list, t) => { const fit = list.filter((q) => suits(q, t) && !had.has(q.id) && !had.has(q.title)), near = own(fit.filter((q) => q.of !== 'any')), q = pick(r, near || (fit.length ? fit : list.filter((k) => suits(k, t)))); had.add(q.id); had.add(q.title); return q; };
  const seen = {}, via = (t) => { const l = VIA[t], k = (seen[t] ??= Math.floor(r() * 3)); seen[t]++; return l[k % 3]; }, stages = {}, went = (t) => { const own = WENT[kind] || (good ? LOOSE : null); return `${via(t)}${own && r() < 0.45 ? ` ${say(own, { here: town(t) })}` : ''}`; };
  let fights = 0;
  const brawl = (id, q, i, to, more = {}) => {
    const t = i < 0 ? from : way[i].to, on = way[i + 1] ? town(way[i + 1].to) : X.end, here = town(t), Y = { here, on, HERE: SETTLEMENTS[t].name }, k = fights++, F = { ...q.fight }; if (!F.kin) { if (!q.id.startsWith('back') && (!F.cloth || (CLOTH.includes(F.cloth) && !cloth.includes(F.cloth)))) F.cloth = cloth[0] || pick(r, CLOTH); cloth.splice(cloth.indexOf(F.cloth) < 0 ? cloth.length : cloth.indexOf(F.cloth), 1); F.arms ||= pick(r, ARMS[Math.min(k, 3)]); } F.how ||= pick(r, HOW); if (easy) Object.assign(F, { hard: 'easy', arms: 'irons', least: 1, most: 2 });
    stages[id] = { fight: F, title: fill(q.title, { ...Y, who: X.WHO }), text: fill(q.text, Y), say: fill(q.say, Y), won: { to, text: fill(q.won, Y) }, lost: { to, text: say(KIND[kind].beaten, Y) }, ...(q.opt && { opts: [{ ...q.opt, to, label: fill(q.opt.label, Y), text: fill(q.opt.text, Y) }] }), ...more };
  };
  const why = new Set(), now = (what, i, Y) => { const l = NOW[what].filter((t) => i || t[0] !== '~'), t = pick(r, l.some((q) => !why.has(q)) ? l.filter((q) => !why.has(q)) : l); why.add(t); return fill(t, Y).replace('~', ''); }; // not twice in one job, while there is another
  const after = [], backs = []; way.forEach((w, i) => {
    const last = i === n - 1, to = last ? 'end' : `gap${i}`, what = W.road(i), x = { ...RACE[what] }, Y = { here: town(w.from), to: town(w.to), by: x.by }, foes = (k) => mix(r, RIVALS.map((_, j) => j)).slice(0, k), st = stages[`road${i}`] = { ride: w.track, ...x, goal: say(GOAL[what === 'plain' || what === 'rain' ? (good ? 'load' : 'plain') : what], Y), ...(NOW[what] && { text: now(what, i, Y) }) };
    if (what === 'chased') st.foes = foes(4 + (r() < 0.4)); if (what === 'escort') st.foes = foes(Math.min(5, 3 + i)); if (what === 'beside') { st.foes = foes(1); st.goal = say(GOAL.beside, Y); }
    st.won = { to, text: went(w.to) };
    if (kind === 'parcel') { const b = { id: 'back', title: say(KIND.parcel.back), text: say(KIND.parcel.has, { here: Y.to }), say: pick(r, ['That package is mine.', 'Give me the package.', 'Give it back, and don’t open it.']), fight: { most: 4, least: 2 }, won: 'You have the package back, and it is still in one piece.' }; st.lost = { to: `back${i}`, free: true, text: `Another rider has brought your package in and is now in ${Y.to} with it. You can still get it back, and this costs you no chance.` }; after.push(() => { const was = fights, by = [i - 1, i].map((k) => stages[`gap${k}`]?.fight?.cloth), spare = mix(r, CLOTH.filter((c) => !by.includes(c) && !backs.includes(c))); backs.push(spare[0]); b.fight.cloth = spare[0]; brawl(`back${i}`, b, i, to, { left: 'You got away, but they still have the package.', lost: { to: 'again', text: 'They laugh at you, and they still have the package.' }, opts: [{ label: 'Buy the package back.', scrap: -(25 + 5 * i), to, text: 'They count the money twice and give you the package back.' }] }); fights = was; }); }
    if (kind === 'hunt') { st.won = [{ if: '!mark', to: 'got', text: say(KIND.hunt.down, Y) }, { to: last ? 'got' : to, text: last ? say(KIND.hunt.down, Y) : say(KIND.hunt.near, Y) }]; st.lost = last ? { to: 'cornered', text: say(KIND.hunt.gone, Y) } : { to, text: say(KIND.hunt.far, Y) }; }
    if (kind === 'round') { st.lost = { to, text: 'All three rivals were in ahead of you, and that costs you a chance.' }; if (last) st.won.text = `That was ${X.START === SETTLEMENTS[w.to].name ? 'the last road, and you are back where you started' : 'the last road'}.`; }
    if (what === 'late') st.lost = { to, text: `The gate in ${Y.to} is shut, and you wait in front of it until somebody finds the key. That costs you a chance.` };
    if (last) { if (kind !== 'hunt' && kind !== 'round') delete st.won.text; return; }
    const t = w.to, next = `road${i + 1}`; if (i !== no) brawl(`gap${i}`, some(FIGHTS, t), i, next); else { const p = some(PAGES, t), Z = { here: town(t), on: town(way[i + 1].to) }; stages[`gap${i}`] = { title: fill(p.title, Z), text: fill(p.text, Z), opts: p.opts.map((o) => ({ ...o, to: next, label: fill(o.label, Z), text: fill(o.text, Z) })) }; }
  }); after.forEach((f) => f());
  // a round pays the winner more, because the second gets less and the others nothing
  const worth = worthOf(tracks, fights + ({ hunt: -0.2, parcel: n * 0.45 }[kind] || 0)), more = kind === 'round' ? 1.35 : 1, pay = { scrap: Math.round((worth.scrap * more) / 5) * 5, xp: Math.round((worth.xp * more) / 10) * 10 }; let load = null;
  if (kind === 'supplies' || kind === 'medic' || kind === 'bag') { const v = localWorth(good, end), of = easy ? 12 : kind === 'bag' ? Math.min(14, Math.max(8, Math.round(90 / v))) : Math.min(40, Math.max(12, 2 * Math.round(worth.scrap / v / 3.2))); load = { good, n: of, soft: ['glass', 'valves', 'water'].includes(good) ? 1.3 : 1 }; const total = worth.scrap + (kind === 'bag' ? v * of : 0); pay.each = Math.max(1, Math.round(total / (of * 0.94))); pay.scrap = 0; X.of = String(of); X.each = tape(pay.each); }
  if (n > 3 && r() < 0.3) { const k = r(), miss = Object.keys(PARTS).filter((p) => !s?.parts?.[p]); if (k < 0.4 && miss.length) pay.part = pick(r, miss); else if (k < 0.7 && !(s && trusts(s, end))) pay.trust = end; else pay.get = pick(r, [{ bandage: 2 }, { filler: 1 }, { cream: 3 }]); }
  if (kind === 'hunt') {
    const F = { cloth: cloth[0] || 'rust', arms: 'pistols', how: 'line', most: 4, lead: [{ name: W.who.name, suit: W.who.suit, lid: W.who.lid, arm: pick(r, ['pistol', 'smg', 'scatter']), stars: Math.min(5, W.who.stars + 1), plate: 2, skin: W.who.skin, rough: she ? 1 : 0 }] };
    stages.cornered = { fight: F, title: say(KIND.hunt.corner, { who: X.WHO }), text: say(KIND.hunt.wall), say: `Give me ${W.who.what}.`, won: { to: 'got', text: say(KIND.hunt.sits) }, left: `You got away. The bike still will not start, so ${W.who.name} is still here.`, lost: { to: 'again', text: say(KIND.hunt.laughs) } };
    stages.got = { title: `YOU HAVE CAUGHT ${X.WHO}`, text: fill(W.who.why), healer: false, opts: [{ label: `Take ${W.who.what} and let ${X.them} go.`, note: 'JOB DONE. MORE XP', to: 'free' }, { label: `Take ${W.who.what} and bring ${X.them} back as well.`, note: 'JOB DONE. MORE TAPE, LESS XP', to: 'both' }] };
    stages.free = { end: 'free', title: 'BACK HOME', text: say(END.free), pay: { ...pay, xp: Math.round((pay.xp * 1.1) / 10) * 10 } }; stages.both = { end: 'both', title: 'BACK HOME', text: say(END.both), pay: { ...pay, xp: Math.round((pay.xp * 0.8) / 10) * 10, scrap: Math.round((pay.scrap * 1.08) / 5) * 5 } };
  } else if (kind === 'round') {
    const L = stages[`road${n - 1}`], ends = [{ if: 'table<2', to: 'first' }, { if: 'table<3', to: 'second' }, { to: 'rest' }]; L.won = ends.map((e) => ({ ...e, text: L.won.text })); L.lost = ends.map((e) => ({ ...e, text: L.lost.text }));
    stages.first = { end: 'first', title: 'YOU WON THE ROUND', text: say(END.first) }; stages.second = { end: 'second', title: 'SECOND PLACE', text: say(END.second), pay: 0.67 }; stages.rest = { end: 'rest', title: 'NOT AMONG THE FIRST TWO', text: say(END.rest), good: false, pay: { scrap: 0, xp: Math.round(pay.xp * 0.03) * 10, part: null, trust: null, get: null } };
  } else stages.end = { end: 'done', title: say(KIND[kind].home), text: kind === 'escort' ? fill(W.who.done) : say(END[kind]) };
  const giver = Object.entries(TOWNSFOLK[from]).find(([k]) => k === W.role) || Object.entries(TOWNSFOLK[from]).find(([k]) => k === 'dealer'), want = good ? WANT[end]?.[good] : '', extra = { want, ill: W.ill || '', why: W.who?.why ? fill(W.who.why) : '', took: W.who?.took || '', parcel: W.parcel ? fill(W.parcel[1]) : '', story: '' }; let round = null; if (kind === 'round') round = pick(r, ROUNDS);
  const ask = round ? fill(round[1]) : easy ? say(ASK.easy, extra) : say(ASK[kind], extra), name = round ? fill(round[0], { start: X.START }) : fill(pick(r, KIND[kind].name), { good: X.GOOD, start: X.START, end: X.END, who: X.WHO, what: X.WHAT });
  return {
    id: `${kind}-${from}-${seed}`, kind, name, town: from, by: giver[1].id, short: say(SHORT[kind]), ask, yes: pick(r, YES), no: pick(r, NO), start: 'road0',
    with: { ...(load && { load }), ...(kind === 'bag' && { give: { [good]: load.n } }), ...(kind === 'medic' && { clock: 'fair' }), ...(kind === 'escort' && { guest: W.who.id }), ...(kind === 'hunt' && { mark: W.who.id }), ...(kind === 'round' && { against: W.against.map((i) => RIVALS[i].name) }) }, ...(kind === 'escort' || kind === 'hunt' ? { riders: { [W.who.id]: rider(W.who) } } : {}),
    pay, stages, failed: say(FAIL[kind]), quit: say(QUIT[kind]),
  };
}
const rider = ({ why, done: d, took, what, ...q }) => { void [why, d, took, what]; return q; };

// ---- the same thing for a relic: half the scrap, and only two chances. q: what iron.js says the town pays with
const RARE = KINDS.filter((k) => k !== 'bag'), half = (P) => ({ ...P, ...(P.scrap !== undefined && { scrap: 5 * Math.round(P.scrap / 10) }), ...(P.each && { each: Math.max(1, Math.round(P.each / 2)) }), ...(P.xp !== undefined && { xp: 10 * Math.round((P.xp * 1.2) / 10) }) });
function rare(from, q, s) {
  const seed = 1 + (hash(`${from}${q.turn}rare`) % 999983), r = dice(seed); r(); const l = s.legsRidden || 0, k = r(), most = isCabinet() || l < 12 ? 3 : l < 20 ? 4 : LONGEST, legs = Math.min(most, k < 0.45 ? 3 : k < 0.8 ? 4 : 5);
  for (const kind of mix(r, RARE)) {
    const T = make(kind, from, seed, { legs, s, least: 3 }); if (!T || (isCabinet() && shape(T).legs[1] > 3)) continue; const { name } = relic(q.key), { part, trust, get, ...P } = T.pay, pay = { ...half(P), relic: q.key }, stages = {}; void [part, trust, get];
    for (const [id, st] of Object.entries(T.stages)) stages[id] = st.end === undefined || st.pay === undefined ? st : { ...st, pay: typeof st.pay === 'number' ? { scrap: Math.round(pay.scrap * st.pay), xp: Math.round(pay.xp * st.pay), relic: null } : { ...half(st.pay), ...(st.good === false && { relic: null }) } }; // whoever isn't first gets no relic
    return { ...T, iron: q.turn, again: q.again, pay, stages, with: { ...T.with, chances: -1 }, ask: `${T.ask} This job pays half the tape, but also ${q.again ? 'another ' : ''}${name}, and you have two chances instead of three.` };
  }
  return null;
}

// ---- what a town has today -----------------------------------------------------
const known = (s) => haulOf(s);
const lengths = (s, r) => { const l = s.legsRidden || 0, k = r(), most = isCabinet() ? 3 : l < 5 ? 2 : l < 12 ? 3 : l < 20 ? 4 : LONGEST; return Math.min(most, k < 0.3 ? 2 : k < 0.65 ? 3 : k < 0.87 ? 4 : 5); };
export function offers(s, at = s.location) {
  const h = known(s), out = [], cab = isCabinet(), turn = Math.floor(((s.legsRidden || 0) + (hash(at) % EVERY)) / EVERY);
  for (const T of TALES) if (T.town === at && !T.example && !h.done[T.id] && holds(T.when, s, null)) { const g = shape(T), wait = (h.again[T.id] || 0) - (s.legsRidden || 0); if (cab && g.legs[1] > 3) continue; if (wait <= 0) out.push({ key: T.id, kind: null, story: T }); }
  const r = dice(hash(`${at}${turn}`)); r(); const room = Math.max(out.length ? 0 : 1, MOST - out.length), n = Math.min(room, 1 + Math.floor(r() * 3)), kinds = mix(r, KINDS);
  if (at === 'ember' && !h.n && !h.past.includes('first')) { const T = make('supplies', 'ember', 1, { easy: true, s, way: [{ track: 'riviera', from: 'ember', to: 'brine' }, { track: 'cliffs', from: 'brine', to: 'gullport' }] }); out.unshift({ key: 'first', kind: 'supplies', story: { ...T, id: 'first' } }); }
  let left = n - (out[0]?.key === 'first' ? 1 : 0);
  for (let j = 0; j < 40 && left > 0; j++) { const kind = kinds[j % kinds.length], seed = 1 + (hash(`${at}${turn}${kind}${j}`) % 999983), key = `${kind}-${at}-${seed}`, legs = lengths(s, r); if (h.past.includes(key)) continue; if (j < kinds.length && out.some((q) => q.kind === kind)) continue; const T = make(kind, at, seed, { legs, s }); if (!T || (cab && shape(T).legs[1] > 3)) continue; out.push({ key: T.id, kind, story: T }); left--; }
  const q = payFor(s, at, 'haul'), T = q && rare(at, q, s); if (T && !h.past.includes(T.id)) out.splice(out.filter((o) => !o.kind).length, 0, { key: T.id, kind: T.kind, story: T }); // it stands there for longer than the others
  return out.slice(0, MOST).map((o) => ({ ...o, ...can(s, o.story) }));
}
// could you start it right now? -> { ready, why }
export function can(s, T) {
  if (s.siege) return { ready: false, why: `${town(s.siege.town)} is under attack. You have to defend it first.` }; const need = Object.entries(T.with?.give || {}).find(([g, n]) => (s.bag?.[g] || 0) < n);
  return need ? { ready: false, why: `You need ${need[1]} ${things(need[0], need[1])} in your bag, and you have ${s.bag?.[need[0]] || 'none'}.` } : { ready: true, why: '' };
}
export const own = (s, T) => Object.entries(T.with?.give || {}).map(([g, n]) => ({ good: g, name: GOODS[g].name, need: n, have: Math.min(n, s.bag?.[g] || 0) }))[0] || null; // what you have to bring
// for the board, the map and the missions
export function facts(T, s) {
  const g = shape(T), P = T.pay || {}, had = P.relic && !canRepeat(P.relic) && hasThing(s, P.relic), m = payMore(s), L = T.with?.load, way = course(begin({ ...s, bag: { ...s.bag, ...T.with?.give } }, T, { real: false, seed: 1 })), km = way.filter((w) => w.k === 'ride');
  return { ...g, way, km: km.reduce((a, w) => a + w.km, 0), towns: [T.town, ...km.map((w) => w.to)], minutes: Math.round(minutesOf(km.map((w) => w.track), way.filter((w) => w.k === 'fight').length)), scrap: Math.round((P.scrap || 0) * m), xp: P.xp || 0, each: P.each ? P.each * m : 0, load: L || null, chances: CHANCES + (T.with?.chances || 0), relic: P.relic || null, again: !!P.relic && hasThing(s, P.relic), swap: had ? swap(P.relic) : 0 }; // swap: they give you one that you have
}
