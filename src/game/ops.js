import { lifeOf } from './life.js';

// ---------------------------------------------------------------------------
// Who of your riders needs an operation, and what that means. Nobody of yours dies,
// but some don't get up by themselves either.
//
//   THE RULE   whoever goes down in a fight on foot in a way that takes a piece of
//              them off needs an operation. You have seen which ones those are: the
//              chest torn open, cut in two, blown to pieces, melted, burnt, frozen
//              and broken (brawl/finish.js has the names). A bullet hole, a blow, teeth or a
//              shock leaves everything where it was, so they are hurt as always and
//              stay at home for a ride.
//   THE SAVE   crew[].op = 'halves'   which of them it was. Nothing else, and
//              whatever else stands there counts as nothing.
//
// As long as it is there they don't ride and don't fight (ready() in faction.js),
// and nothing gives life back to them: no ride, no cream, no PATCH UP. What they
// had left goes out of rpg.life, so nothing there can close or grow. Only an
// operation takes it off: any healer, one biopolymer mortar each (surgery.js).
//
// Every fight on foot asks the same one function. bodies() in brawl/meet.js calls it
// for the road, a banner, a job, a long haul and the pits:
//   laidUp(s, matesAfter(f).ends) -> new state
// ---------------------------------------------------------------------------
export const BAD = { open: 'torn open', halves: 'cut in two', apart: 'blown to pieces', melted: 'half melted', burnt: 'burnt to the bone', frozen: 'frozen and broken' };
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);

export const needsOp = (kind) => has(BAD, kind);
export const opOf = (m) => (needsOp(m?.op) ? m.op : null); // of a crew entry
export const patients = (s) => (Array.isArray(s?.crew) ? s.crew : []).filter(opOf);

// ends: { id: how they went down }, for those of yours who did with a finishing hit
export function laidUp(s, ends) {
  const bad = (Array.isArray(s.crew) ? s.crew : []).filter((m) => ends && has(ends, m?.id) && needsOp(ends[m.id])).map((m) => m.id); if (!bad.length) return s;
  const l = lifeOf(s), without = (o) => Object.fromEntries(Object.entries(o).filter(([id]) => !bad.includes(id)));
  return { ...s, life: { ...l, fit: without(l.fit), crew: without(l.crew) }, crew: s.crew.map((m) => (bad.includes(m?.id) ? { ...m, op: opOf(m) || ends[m.id], hurt: 0 } : m)) };
}
export const onFeet = (s, id) => ({ ...s, crew: s.crew.map((m) => { if (m.id !== id) return m; const n = { ...m, hurt: 0 }; delete n.op; return n; }) }); // whole again, and ready at once

// in plain words, for the page after a fight and for the ledger. name: as you would say it
const big = (t) => t[0].toUpperCase() + t.slice(1);
export const opLine = (name, kind) => `${name} was ${BAD[kind]}, but is still alive. Any healer can do the operation.`;
export const opMood = (kind) => `${big(BAD[kind])}. Needs an operation: any healer can do it, with a biopolymer mortar.`;
