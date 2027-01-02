import { counted } from '../plot.js';
import { comeOut, goIn, lifeOf } from '../life.js';
import { levelFromXp, saveRpg } from '../rpg.js';
import { PITS } from './ladder.js';
import { WINS, trusts } from '../quarry.js';
import { bodies } from './bodies.js';
import { payMore, richer, wiser } from '../perks.js';
import { roadOf } from './road.js';
import { leftBy, packOf, pileFrom } from './spoils.js';

// What a fight in the pit does to your save: ladder.js says what is in it
export const SHARE = 0.1; // for every rider who goes in with you a win pays you a tenth more scrap
const whole = (v, most) => (Number.isFinite(v) ? Math.min(most, Math.max(0, Math.floor(v))) : 0), obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export function pitOf(s, town) { // -> null, or { rung: won so far, i: the one that is on, R, ready, again: you have won them all, pay }
  const P = PITS[town]; if (!P) return null; const p = obj(s?.pit), n = P.rungs.length, rung = whole(obj(p.rung)[town], n), again = rung >= n, i = again ? 1 + (whole(s.legsRidden, 1e9) % (n - 1)) : rung, R = P.rungs[i], last = obj(p.last)[town];
  return { rung, n, i, R, again, ready: !(Number.isFinite(last) && last === s.legsRidden), pay: payFor(s, R, again), top: !again && i === n - 1 ? P.top : null };
}
const payFor = (s, R, again) => Math.round(R.pay * (again ? 0.6 : 1) * payMore(s));
export const payWith = (p, n) => Math.round(p.pay * (1 + SHARE * n)); // p: pitOf(). n: how many of yours
export const seedOf = (s, town) => { const p = pitOf(s, town); let h = 7; for (const c of town) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h + p.i * 977 + whole(s.legsRidden, 1e6) * 101) % 1000003; }; // the same pit until you have been somewhere
export const into = goIn;
// how: 'won', 'lost' or 'left'. out: what Flesh.out() says. used: what came out of the bag. mates: what matesAfter() in mates.js says, if any
// of yours went in with you. down: the ones who are still lying there: what they had is yours (spoils.js). keep: where it is written down -> { state, summary }
export function settle(s, town, { how, out = null, used = {}, mates = null, down = [] }, keep = saveRpg) {
  const p = pitOf(s, town), won = how === 'won', bag = { ...s.bag }; for (const [id, n] of Object.entries(used)) { bag[id] = Math.max(0, (bag[id] || 0) - n); if (!bag[id]) delete bag[id]; }
  const l = lifeOf(s), q = used.bandage && !(mates && out?.on === 0) ? { ...s, life: { ...l, hold: 1 } } : s, spent = how === 'left' && out ? { ...out, left: Math.max(0, out.left - 0.05) } : out; // walking out is not a ride: what comes back by itself after one does not come back
  const body = comeOut(q, spent, { wrecked: how === 'lost' }); if (how === 'left') { body.news.left = Math.min(body.news.was, body.news.now); body.news.back = 0; } // and is not spoken of either
  // yours: whatever the road does to them (bodies() in meet.js, the one place for it). You yourself are treated as if you had been in here alone
  let tale = []; if (mates) { const r = bodies(s, { how, out, used, mates }), { at, cream, hold, set, wounds } = body.state.life; tale = r.mates; body.state = { ...r.state, life: { ...r.state.life, at, cream, hold, set, wounds } }; }
  const pay = won ? payWith(p, mates ? Object.keys(mates.fit).length : 0) : 0, xp = won ? wiser(s, p.R.xp * (p.again ? 0.5 : 1)) : 0, top = won ? p.top : null, old = obj(s.pit);
  if (top) for (const [id, n] of Object.entries(top)) bag[id] = (bag[id] || 0) + n;
  const known = won && p.rung + (p.again ? 0 : 1) >= WINS && !trusts(s, town); // they have all seen you win twice, so the town trusts you: quarry.js
  const n = { ...body.state, bag, ...(known ? { vouch: { ...s.vouch, [town]: 1 } } : null), scrap: s.scrap + pay, xp: s.xp + xp, pit: { rung: { ...obj(old.rung), [town]: won && !p.again ? p.rung + 1 : p.rung }, last: { ...obj(old.last), [town]: s.legsRidden } } }, up = levelFromXp(n.xp) - levelFromXp(s.xp);
  if (won && down.length) { const seed = seedOf(s, town), L = leftBy(down, (a) => packOf(a, seed * 131 + a.i * 17 + 3, { rich: richer(s) })); n.road = { ...roadOf(n), pile: pileFrom('pit', L.things, L.who) }; } if (how !== 'left') n.plot = counted(n).plot; keep(n); return { state: n, summary: { how, pay, xp, top, trust: known, last: won && !p.again && p.rung + 1 === p.n, life: body.news, mates: tale, levelUp: up > 0 ? levelFromXp(n.xp) : null } };
}
