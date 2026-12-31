import { bagCount, bagSize } from '../barter.js';
import { payFor } from '../iron.js';
import { MOST } from '../copy.js';
import { GOODS } from '../goods.js';
import { PARTS } from '../parts.js';
import { item, owns } from '../rack.js';
import { saveRpg } from '../rpg.js';
import { gunCount, handGun, loadArsenal, saveArsenal } from '../weapons.js';
import { roadOf } from './road.js';
import { HAS, JOBS, KINDS, jobsOf, madeId, personAt } from './work.js';

// ---------------------------------------------------------------------------
// WORK THAT CAN ONLY BE DONE ON FOOT. In every town somebody has a problem that
// is standing in the road with a gun in its hand. They ask you, they tell you
// what they will give you for it, and what they give is a thing and not money.
// It goes through the same screen as a stand (stand.js): road.on is
// { id: 'job', to: town, job }, with your riders beside you.
//
// work.js says what there is and what of it is in the save. This file is what
// happens to it: who has what for you, going there, and being paid. The words
// are in jobTalk.js and jobMake.js, which come when a town opens (loadTalk).
//
//   One of JOBS is done once, for good. Lose it or run from it, and that one waits until you have ridden somewhere. Nothing else does.
//   A made one can be done one a ride, in all the towns together. Lose it, and it is over: somebody has another one the next time.
//   Going to look, and going back without a shot, costs nothing.
// ---------------------------------------------------------------------------
const legs = (s) => s.legsRidden || 0;

// ---- what they give you for it. A prize is a thing, or some of them together with a +
const split = (k) => { const i = k.indexOf(':'); return [k.slice(0, i), k.slice(i + 1)]; }, one = (k) => { const [kind, id] = split(k), m = kind === 'good' ? /^(\w+):(\d+)$/.exec(id) : null; return m ? { kind, id: m[1], n: +m[2] } : { kind, id, n: 1 }; };
const there = (t) => (t.kind === 'wear' ? !!item(t.id) : t.kind === 'part' ? Object.hasOwn(PARTS, t.id) : t.kind === 'gun' ? !!handGun(t.id) : t.kind === 'good' && Object.hasOwn(GOODS, t.id) && t.n > 0);
const got = (s, t, a) => (t.kind === 'wear' ? owns(s, t.id) : t.kind === 'part' ? !!s.parts?.[t.id] : t.kind === 'gun' ? gunCount(`gun:${t.id}`, a) >= MOST : false);
const ELSE = { easy: 'good:cans:2', even: 'good:bandage:1', hard: 'good:filler:1' }; // you have found one yourself in the meantime
export const prizeOf = (s, j, a = loadArsenal()) => { const l = [...j.prize, ELSE[j.hard]].map((k) => k.split('+').map(one)); return l.find((p) => p.every((t) => there(t) && !got(s, t, a))); };
// the hard ones of JOBS may pay with a relic, and iron.js says which one and for how long. rare: what payFor() says
export const rareOf = (s, id, a = loadArsenal()) => (JOBS[id] ? payFor(s, JOBS[id].town, 'fight', id, a) : null);
export const payOf = (s, id, a = loadArsenal(), rare = rareOf(s, id, a)) => (rare ? [{ ...one(rare.key), ...(rare.again && { again: true }) }] : prizeOf(s, JOBS[id], a));
export const prizeName = (t) => (t.again ? 'ANOTHER ' : '') + (t.kind === 'wear' ? item(t.id).name : t.kind === 'part' ? PARTS[t.id].name : t.kind === 'gun' ? handGun(t.id).name : `${t.n > 1 ? `${t.n} ` : ''}${GOODS[t.id].name}${t.n > 1 && t.id === 'bandage' ? 'S' : ''}`);
export const prizeNames = (list) => list.map(prizeName).join(' AND ');
export const room = (s) => Math.max(0, bagSize(s) - bagCount(s));
export const spill = (s, prize) => Math.max(0, prize.reduce((n, t) => n + (t.kind === 'good' ? t.n : 0), 0) - room(s)); // so much of it won't go into your bag

// ---- what there is in a town: one for every person who has one -> [{ id, town, by, who, title, hard, prize, made, told, ready }]. made: what is in the save about it
const written = (s, r, id, a) => { const j = JOBS[id], who = personAt(j.town, j.by), rare = rareOf(s, id, a); return { id, town: j.town, by: j.by, who, title: j.title, hard: j.hard, prize: payOf(s, id, a, rare), rare, made: null, told: !!r.work.told[id] || (id === j.town && !!s.met?.[who.id]), ready: r.work.rest[id] !== legs(s) }; };
const madeUp = (s, r, town, q, a) => ({ id: madeId(q), town, by: q.by, who: personAt(town, q.by), title: KINDS[q.k][q.n % KINDS[q.k].length], hard: q.m, prize: prizeOf(s, { prize: [q.get], hard: q.m }, a), made: q, told: q.told != null, ready: r.work.at !== legs(s) });
export function jobsIn(s, town, a = loadArsenal()) { const r = roadOf(s); return [...jobsOf(town).filter((id) => !r.done[id]).map((id) => written(s, r, id, a)), ...(r.work.list[town] || []).map((q) => madeUp(s, r, town, q, a))]; }
export const jobWith = (s, town, person) => jobsIn(s, town).find((j) => j.who.id === person) || null;
export const jobAt = (s, town, id) => jobsIn(s, town).find((j) => j.id === id) || null;
export const doneAt = (s, id) => !!roadOf(s).done[id];
export const known = (s) => Object.keys(HAS).flatMap((t) => jobsIn(s, t).filter((j) => j.told)); // the ones you have been told about, for missions.js
// how many people in a town have a fight for you, also in one you have never been to: right now, or (later) once you have ridden there. And how the map says it
export const openIn = (s, town, later = false) => { const r = roadOf(s), once = jobsOf(town).filter((id) => !r.done[id]), n = HAS[town] || 0; return later ? n : once.filter((id) => r.work.rest[id] !== legs(s)).length + (r.work.at === legs(s) ? 0 : n - once.length); };
export const countLine = (n, where = 'there') => (n ? `${['', 'One person', 'Two people', 'Three people', 'Four people', 'Five people'][n]} ${where} ${n === 1 ? 'has' : 'have'} a fight job for you` : '');
const change = (s, o) => { const r = roadOf(s); return { ...s, road: { ...r, work: { ...r.work, ...o } } }; };
// you have heard what it is about
export function hear(s, j) {
  if (!j || (j.made ? j.made.told != null : roadOf(s).work.told[j.id])) return s; const W = roadOf(s).work;
  return j.made ? change(s, { list: { ...W.list, [j.town]: W.list[j.town].map((q) => (q.n === j.made.n ? { ...q, told: legs(s) } : q)) } }) : change(s, { told: { ...W.told, [j.id]: 1 } });
}

// ---- there, and back again
const hash = (t) => { let h = 23; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export function goJob(s, town, id, keep = saveRpg) {
  const j = jobAt(s, town, id); if (!j?.ready) return s; const q = hear(s, j), n = { ...q, road: { ...roadOf(q), on: { id: 'job', job: id, seed: j.made ? j.made.n : 1 + ((hash(id) + legs(s) * 709) % 999983), from: town, to: town, track: null } } }; keep(n); return n;
}
// how: 'won', 'lost' or 'left'. The thing changes hands, once, and what does not fit into your bag stays with whoever asked. real: guns live in a
// drawer of their own, which only a real game opens -> { state, prize, kept: [{ id, n }] }
export function endJob(s, town, id, how, real = true) {
  const j = jobAt(s, town, id); if (!j) return { state: s, prize: null, kept: [] }; const r = roadOf(s), W = r.work, l = legs(s);
  if (how !== 'won') return { state: j.made ? change(s, { at: l, ...(how === 'lost' && gone(W, town, j)) }) : change(s, { rest: { ...W.rest, [id]: l } }), prize: null, kept: [] };
  let q = j.made ? change(s, { at: l, ...gone(W, town, j) }) : { ...s, road: { ...r, done: { ...r.done, [id]: 1 } } }; const kept = [];
  for (const t of j.prize) {
    if (t.kind === 'wear') q = { ...q, wear: [...(Array.isArray(q.wear) ? q.wear : []), t.id] }; else if (t.kind === 'part') q = { ...q, parts: { ...q.parts, [t.id]: 1 } };
    else if (t.kind === 'good') { const n = Math.min(t.n, room(q)); if (n) q = { ...q, bag: { ...q.bag, [t.id]: (q.bag?.[t.id] || 0) + n } }; if (n < t.n) kept.push({ id: t.id, n: t.n - n }); }
    else if (real) { const a = loadArsenal(), k = `gun:${t.id}`, n = gunCount(k, a); if (n) a.extra = { ...a.extra, [k]: n }; else a.owned = { ...a.owned, [t.id]: 1 }; saveArsenal(a); }
  }
  if (kept.length) q = change(q, { kept: [...roadOf(q).work.kept, ...kept.map((k) => ({ town, by: j.by, ...k }))] }); return { state: q, prize: j.prize, kept };
}
const gone = (W, town, j) => ({ list: { ...W.list, [town]: W.list[town].filter((q) => q.n !== j.made.n) }, past: { ...W.past, [town]: [j.made.k, ...(W.past[town] || [])].slice(0, 3) }, was: { ...W.was, [town]: j.by } });

// ---- what somebody is keeping for you
export const keptBy = (s, town, person) => roadOf(s).work.kept.filter((q) => q.town === town && personAt(town, q.by).id === person);
export function collect(s, town, person) { // as much of it as there is room for -> { state, took: [{ kind, id, n }] }
  let q = s; const took = [], left = []; for (const k of roadOf(s).work.kept) { const n = k.town === town && personAt(town, k.by).id === person ? Math.min(k.n, room(q)) : 0; if (n) { q = { ...q, bag: { ...q.bag, [k.id]: (q.bag?.[k.id] || 0) + n } }; took.push({ kind: 'good', id: k.id, n }); } if (n < k.n) left.push({ ...k, n: k.n - n }); }
  return { state: took.length ? change(q, { kept: left }) : s, took };
}

// ---- the words, once a town is open
let door = null, here = null;
export const talkHere = () => here;
export const loadTalk = () => (door ||= import('./jobTalk.js').then((m) => (here = m), (e) => { door = null; throw e; }));
