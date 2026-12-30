import { comeOut, crewFit, give, lifeOf } from '../life.js';
import { laidUp, opOf } from '../ops.js';
import { HURT } from './mates.js';

// ---------------------------------------------------------------------------
// What a fight on foot leaves of you and your riders: in the road, in a pit and
// in the middle of a long haul. By itself, so that the menu, which only has to
// know about the pits, doesn't load everything people say on the road (meet.js).
// ---------------------------------------------------------------------------
export const MEND = 0.5; // of what a fight that you won has cost you and yours: there is time to sit down and tie it up. Somebody may be there again after the next ride
export const XP = 12;
// what any fight in the open does to you and yours. Nobody who goes down is gone: they stay at home for a ride, or need an operation (ops.js says who)
export function bodies(s, { how, out = null, used = {}, mates = null }) {
  const bag = { ...s.bag }; for (const [id, k] of Object.entries(used)) { bag[id] = Math.max(0, (bag[id] || 0) - k); if (!bag[id]) delete bag[id]; }
  const q = used.bandage && out?.on !== 0 ? { ...s, bag, life: { ...lifeOf(s), hold: 1 } } : { ...s, bag }, fit = lifeOf(s).fit, spent = how === 'left' && out ? { ...out, left: Math.max(0, out.left - 0.05) } : out, body = comeOut(q, spent, { wrecked: how === 'lost' });
  if (how === 'won' && !(out && !(out.left > 0)) && lifeOf(body.state).at < lifeOf(s).at) { const back = (lifeOf(s).at - lifeOf(body.state).at) * MEND; body.state = give(body.state, back); body.news.back += back; body.news.now = lifeOf(body.state).at; }
  if (how === 'left') { body.news.left = Math.min(body.news.was, body.news.now); body.news.back = 0; } let n = { ...body.state, life: { ...body.state.life, fit } }, tale = []; // a fight is not a ride: nobody rests in one
  if (mates) { const was = (id) => fit[id] ?? 1; n = crewFit(n, how === 'won' ? Object.fromEntries(Object.entries(mates.fit).map(([id, v]) => [id, v > 0 && v < was(id) ? v + (was(id) - v) * MEND : v])) : mates.fit); n.crew = (n.crew || []).map((m) => { if (!(m.id in mates.fit)) return m; const down = mates.out.includes(m.id); tale.push({ id: m.id, down, fit: lifeOf(n).fit[m.id] ?? 1 }); return down ? { ...m, hurt: Math.max(m.hurt || 0, HURT) } : m; }); n = laidUp(n, mates.ends); tale = tale.map((t) => { const op = opOf(n.crew.find((m) => m.id === t.id)); return op ? { ...t, fit: 0, op } : t; }); }
  return { state: n, life: body.news, mates: tale };
}
