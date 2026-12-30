import { GUESTS } from './faction.js';
import { person } from './physique.js';
import { RIVALS } from './rivals.js';
import { POWER_RIDERS, WILDCARDS, LOCALS } from './wildcards.js';

// ---------------------------------------------------------------------------
// People in a long haul who are nowhere else in the game: whoever rides beside you,
// and whoever rides against you. A story writes them down as plain data:
//   { id, name, tag, who: 'w' | 'm', build: { tall .. }, rider: colour of the clothes, suit, lid, skin, braid, scarf, wear,
//     bike, paint: [body, trim], stars, says: [two lines on the road], gun, plate, pace }
// build, rider, suit, lid and the rest are what person() in physique.js takes. suit and lid: rack.js has the list.
// ---------------------------------------------------------------------------
const RIDES = GUESTS[0].style; // as everybody rides who needs company
const looks = ({ who = 'm', build = {}, rider = 0x5a5040, suit = 'jacket', lid = 'open', skin, braid, scarf, loose, wear }) => person({ who, build, rider, suit, lid, ...(skin != null && { skin }), ...(braid != null && { braid }), ...(scarf != null && { scarf }), ...(loose && { loose }), ...(wear && { wear }) });

// beside you: one of GUESTS in faction.js by id, or somebody made up. As lineup() wants them
export function companion(q) {
  if (!q) return null; if (typeof q === 'string') return GUESTS.find((g) => g.id === q) || null; const paint = q.paint || [0x6a5a3c, 0xd9a441];
  return { id: q.id || 'guest', name: q.name, tag: q.tag || '', stars: q.stars || 1, bike: q.bike || 'mx250', paint, look: looks(q), style: { ...RIDES, ...(q.pace && { pace: q.pace }) }, kit: { bike: q.bike || 'mx250', lent: false, gun: null, gunLvl: 0, mount: null, plate: q.plate ?? 1 }, ...(q.says && { says: q.says }) };
}
export const WHO = { ...Object.fromEntries(RIVALS.map((r, i) => [r.name, i])) };
const NAMED = [...WILDCARDS, ...LOCALS, ...POWER_RIDERS];
// against you: a regular by name or number, anybody out of wildcards.js by id, somebody out of the story's own `riders`, or one of GUESTS who is racing
// you for once -> { name, entry }: what lineup() puts on the grid, and what the results call them. null: there is nobody like that
export function rival(q, riders = {}) {
  const i = typeof q === 'number' ? q : WHO[q]; if (RIVALS[i]) return { name: RIVALS[i].name, entry: i, stars: RIVALS[i].stars }; const wild = NAMED.find((w) => w.id === q); if (wild) return { name: wild.name, entry: q, stars: wild.stars };
  const own = riders?.[q], g = own ? companion({ ...own, id: q }) : GUESTS.find((p) => p.id === q); if (!g) return null;
  return { name: g.name, stars: g.stars, entry: { id: g.id, name: g.name, tag: g.tag, stars: g.stars, style: own?.pace ? { ...g.style, pace: own.pace } : { ...g.style, pace: 1.09, weave: 0.8 }, look: g.look, bike: g.bike, plate: own?.plate ?? 1, gun: own?.gun || 'pistol', paint: [g.paint[0], g.paint[1], g.paint[0]] } };
}
