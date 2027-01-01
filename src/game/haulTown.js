import { SETTLEMENTS } from './rpg.js';
import { TOWNSFOLK } from './townTalk.js';
import { haulOf } from './haul.js';
import { TALES } from './tales/index.js';
import { facts, offers } from './haulKinds.js';
import { holds, thingName } from './haulRun.js';
import { cap, wayTo } from './missions.js';
import { rivets } from './money.js';

// ---------------------------------------------------------------------------
// Long hauls in the towns and in the ledger: who asks you for one, what you say to bring it up, who is only standing there because of it, what
// people say once it is over, and the ones that are told once as something to do (missions.js).
// ---------------------------------------------------------------------------
export const asker = (T) => (typeof T.by === 'object' ? T.by : Object.values(TOWNSFOLK[T.town] || {}).find((p) => p?.id === T.by) || null);
const BRING = { parcel: 'Where’s that package going?', supplies: 'Who are all those goods for?', medic: 'Does somebody need help?', bag: 'Is somebody looking for goods?', escort: 'Does somebody need an escort?', hunt: 'Are you looking for a thief?', round: 'Is that a list for a race?' };
const standsFor = (T) => `haul-${T.id}`; // somebody who isn't one of the townsfolk
// what this person has for you: [{ ...offer, bring }]
export const asks = (s, town, id) => offers(s, town).filter((q) => (typeof q.story.by === 'object' ? standsFor(q.story) : q.story.by) === id).map((q) => ({ ...q, bring: q.story.bring || BRING[q.kind] || 'You wanted to ask me something?' }));
// people who don't live here, while they have something to ask you, and afterwards if there is something left for them to say. HubWorld puts them where there is room
export const strangers = (s, town) => [...new Set([...offers(s, town).map((q) => q.story), ...TALES.filter((T) => T.town === town && afterwards(s, standsFor(T)))])].filter((T) => typeof T.by === 'object').map(stranger);
const stranger = (T) => ({ ...T.by, id: standsFor(T), look: T.by.look || { suit: 0x4a4038, trim: 0xb08a52, cloth: 0x3a322a, head: 'cap' }, hi: T.by.hi || 'Are you the one with the bike?', again: T.by.again || 'Have you thought about it?', ask: T.by.ask || [] });
export const strangerOf = (id) => { const T = id?.startsWith?.('haul-') && TALES.find((q) => standsFor(q) === id); return T ? stranger(T) : null; };
// what they say from then on, when it is over. Whatever was last is what they talk about: `done` keeps the order
export function afterwards(s, id) {
  const h = haulOf(s), l = TALES.flatMap((T) => { const v = h.done[T.id] !== undefined && T.after && (T.after[h.done[T.id]] ?? T.after['*']); if (!v) return []; const me = T.by === id || standsFor(T) === id, t = typeof v === 'string' ? (me ? v : null) : v[id] ?? (me ? v[T.by.id] : null); return t ? [[Object.keys(h.done).indexOf(T.id), t]] : []; });
  return l.length ? l.sort((a, b) => b[0] - a[0])[0][1] : null;
}
// is somebody asking for this story now? For the list of relics in the garage
export const asked = (s, id) => { const T = TALES.find((q) => q.id === id), h = haulOf(s); return !!T && !T.example && h.done[id] === undefined && holds(T.when, s, null) && (h.again[id] || 0) <= (s.legsRidden || 0); };
// the ones that are told once and that somebody is asking for now, as rows for missions.js: whoever you have met, or who is only here for this
export const open = (s) => Object.keys(SETTLEMENTS).flatMap((t) => (TALES.some((T) => T.town === t) ? offers(s, t).filter((q) => !q.kind && (typeof q.story.by === 'object' ? s.location === t || (s.legsRidden || 0) > 2 : s.met?.[q.story.by])).map((q) => ({ ...q, town: t, km: wayTo(s.location, t).km })) : [])).sort((a, b) => a.km - b.km);
export function told(q, s) { const T = q.story, f = facts(T, s), W = cap(asker(T).name), brings = T.pay?.relic ? thingName(T.pay.relic) : null; return { id: `haul:${T.id}`, name: T.name, does: T.short, who: W, town: q.town, brings: brings && (f.swap ? `${rivets(f.swap)} instead of ${cap(brings)}, because you already have that` : `${f.again ? 'another ' : ''}${cap(brings)}`), legs: f.legs[1], fights: f.way.filter((w) => w.k === 'fight').length, ready: q.ready, why: q.why, where: T.by.where || '' }; }
