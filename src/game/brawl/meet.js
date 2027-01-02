import { counted } from '../plot.js';
import { CARE, give, goIn, lifeOf } from '../life.js';
import { bagCount, BAG } from '../barter.js';
import { GOODS, PLAIN } from '../goods.js';
import { owedAt } from '../powers.js';
import { trusts } from '../quarry.js';
import { SETTLEMENTS, levelFromXp, saveRpg } from '../rpg.js';
import { gunAt } from '../weapons.js';
import { MOST as THERE, pageOf as bannerPage } from './banner.js';
import { MEND, XP, bodies } from './bodies.js';
import { WALLS, gather, groundOf, known, middle, muster, place, seats, sight } from './gen.js';
import { factLines, pageOfPlan } from './genTalk.js';
import { lay } from './ground.js';
import { dice } from './hex.js';
import { SAID, afterOf, pageOf as jobPage, pageOfMade } from './jobTalk.js';
import { endJob, jobAt } from './jobs.js';
import { rider } from './kinds.js';
import { goalOf, odds as oddsOf, wordFor } from './match.js';
import { areaOf } from '../regions.js';
import { harden, sharpen } from './hard.js';
import { richer, wiser } from '../perks.js';
import { CAP, RICH, homeSide } from './home.js';
import { planOf } from './plan.js';
import { ANYBODY, LAND, MEET, TOLL, around, roadOf } from './road.js';
import { TALK } from './roadTalk.js';
import { STAND, pageOf } from './stand.js';
import { JOBS } from './work.js';
import { leftBy, packOf, pileFrom } from './spoils.js';
import { MET, metOne } from './regulars.js';
import { calledOf } from './regularTalk.js';
import { MOST, guest } from './mates.js';
import { RECRUITS, flagState } from '../faction.js';
import { tape } from '../money.js';

// ---------------------------------------------------------------------------
// One meeting on the road, from the first word to the last: what is on offer,
// who you would be up against, and what all of it does to the save. road.js has
// put it there. The words are in roadTalk.js for the ones that happen once, in
// genTalk.js for the ones that are made up on the spot, and in stand.js, jobs.js
// and banner.js for the ones that belong to a town; spoils.js has the things on
// the ground.
//
// How hard it is depends on the town you ride towards, and never on you: home.js
// says who belongs there, gen.js makes the others a match for somebody like that,
// and match.js works out how it stands between them and you. Nothing here can end
// a game. Losing costs what losing in the pit does, and they go through your
// pockets on top.
// ---------------------------------------------------------------------------
const Cap = (t) => t.toLowerCase().replace(/(^|[ -])([a-z])/g, (m, a, b) => a + b.toUpperCase());
export const nameOf = (town) => Cap(SETTLEMENTS[town]?.name || town);
export const LOSS = 0.2, STRIP = 25; // losing: they take a fifth of your scrap, and never more than STRIP

// ---- the ones that are written down: who is there, how they stand, what lies about. gen.js makes them as strong as they should be
//   lead, kin, cloth, arms, how, least, most   gather() in gen.js      ground   a word out of plan.js      own   what lies there because of it
//   more   how much more often you should win than on the road (match.js)
//   miss   what the sums in match.js miss about it: without it you win 41 of 100 against the coyotes, 46 at the tree and 78 with Twitch, where it should be 65
const SPEC = {
  name: { cloth: 'ours', arms: 'pistols', how: 'line', most: 3, more: 0.08 },
  courier: { lead: [{ beast: 'old', hide: 0, up: 0.9, most: 2.6, scale: 1.22 }], kin: 'coyote', how: 'split', most: 5, miss: 0.14 },
  bailiff: { lead: [known('bailiff')], cloth: 'toll', arms: 'pistols', how: 'line' },
  twitch: { cloth: 'dust', arms: 'mixed', how: 'busy', least: 2, guest: 'twitch', miss: -0.09 },
  tree: { cloth: 'cut', arms: 'irons', how: 'line', least: 2, ground: 'thick', own: ['log', 'stump'], miss: 0.13 },
  carrier: { lead: [{ beast: 'scorpion', scale: 2.5, up: 1.7, most: 3.4, name: 'THE BIG ONE' }], kin: 'scorpion', how: 'line', most: 4 },
};
const specOf = (s, on, n) => { // n: how many of yours are there
  if (on.id === 'stand') { const S = STAND[on.to]; return { cloth: S.cloth, arms: S.arms, how: S.how, ground: S.ground, own: S.own, least: 2, more: 0.04 }; }
  if (on.id === 'job') { const S = SAID[on.job], W = S?.them; return S ? { least: n ? 3 : 2, mood: JOBS[on.job].hard, ...W, ...(W.also && n > 1 && { lead: [...W.lead, ...W.also.slice(0, n - 1)] }) } : null; }
  if (on.id === 'banner') { const B = bannerPage(s, on.to); return { lead: [known(B.rider)], cloth: B.id, arms: 'mixed', how: 'line', ground: 'strewn', least: 3 + Math.min(2, n), most: 7, many: 1, room: THERE, more: -0.03 }; }
  return SPEC[on.id] || null;
};
const pageFor = (s, on, F, x) => (on.id === ANYBODY ? F.page : on.id === 'stand' ? pageOf(on.to) : on.id === 'job' ? F?.page || jobPage(s, on.job) : on.id === 'banner' ? bannerPage(s, on.to) : TALK[on.id]);
// somebody of that level with a pistol and nothing else, for whoever does not say who is standing there
export const plainSide = (s) => ({ you: rider(gunAt('pistol', 1), {}, { level: levelFromXp(s.xp), bag: {} }), mates: [] });
// the fight itself, the same one however often it is asked for, whoever asks: { name, ground, foes, odds .. }. side: { you, mates } as rules.js wants
// them, with the life they have now. Only the odds depend on them, and how much room there is for others
export function fightAt(s, on, side = plainSide(s), o = {}) {
  const area = areaOf(on.to), home = homeSide(area), cap = CAP[area], came = side.mates.length, room = seats(came) - 1 - came, x = { ...around(s, on), mates: came }, fuel = ['sand', 'city', 'yard', 'ditch'].includes(x.land) ? 1 : 0, J = on.id === 'job' ? jobAt(s, on.to, on.job)?.made && jobAt(s, on.to, on.job) : null, P = on.id === ANYBODY ? planOf(on.plan) : J ? planOf(J.made.p) : null, W = P ? null : specOf(s, on, home.mates.length); if (!P && !W) return null;
  const helper = W?.guest ? guest(W.guest, cap.sharp) : null, G = P ? muster(P, x, home, on.seed, { cap, came, room, lead: on.lead, ...(J && { mood: J.hard }), ...o }) : gather({ ...W, cap, goal: goalOf(W.mood || 'even', home.you, home.mates) + (W.more || 0) + (W.miss || 0), guests: helper ? [helper] : [], room: W.room ? W.room - 1 - came : room }, home, on.seed);
  const foes = harden(sharpen(G.foes, area, side.you)), odds = Math.min(0.97, Math.max(0.02, oddsOf(side.you, [...side.mates, ...G.guests.map((g) => g.a)], foes, G.tilt) - (W?.miss || 0))), men = foes.filter((f) => !f.beast).length, beasts = foes.length - men, base = pageBase(s, x, side.mates.length), say = { ...base, n: foes.length, men, dogs: beasts, guests: G.guests.length, cloth: G.cloth, odds, lead: foes.some((f) => f.own) ? on.lead : null, met: roadOf(s).folk[on.lead] === MET }, walls = WALLS[x.land] || WALLS.sand, page = J ? pageOfMade(J, G.plan, say, walls) : P ? pageOfPlan(G.plan, say, walls) : null;
  const how = G.how, word = P ? G.plan.ground : W.ground || 'strewn', ground = groundOf(word, x.land, { with: page?.own || W?.own || [], beasts: !men, fuel, mid: middle(how) }); place(foes, lay(on.seed, ground), how, dice(on.seed + 9));
  foes.forEach((f, i) => { f.pack = packOf(f, on.seed * 131 + i * 17 + 3, { rich: RICH[area] * richer(s) }); }); const q = sight(foes);
  return { name: '', foes, guests: G.guests, ground, how, word, plan: G.plan || null, mood: G.mood || W?.mood || 'even', goal: G.goal, odds, page, men, beasts, facts: factLines(q), stands: wordFor(odds) };
}

// ---- what is in front of you. n: how many of yours got off with you
const pageBase = (s, x, n) => { const toll = TOLL(x.area), r = roadOf(s); return { ...x, town: nameOf(x.to), home: nameOf(x.from), mates: n, toll: Math.min(toll, s.scrap), owe: toll + 6, pass: r.pass, share: lifeOf(s).at }; };
export const viewOf = (s, on, n = 0) => pageBase(s, around(s, on), n);
const bagOf = (s, id) => s.bag?.[id] || 0;
export function meeting(s, side = plainSide(s), on = roadOf(s).on, o = {}) {
  if (!on) return null; const x = viewOf(s, on, side.mates.length), F = fightAt(s, on, side, o), T = pageFor(s, on, F, x); if (!T) return null; Object.assign(x, { foes: F ? F.foes.length : 0, men: F?.men || 0, odds: F?.odds ?? 1 }); if (F) { F.name = T.title; F.story = T.story || on.id; }
  const opts = T.opts.map((o, i) => {
    if (o.if && !o.if(x)) return null; const pay = o.pay === 1 ? x.toll : o.pay === 'owe' ? x.owe : o.pay || 0, fuel = o.fuel ? Math.min(o.fuel, Math.floor(s.fuel)) : 0;
    const short = (o.pay && o.pay !== 1 && s.scrap < pay) || (o.need && s.fuel < o.fuel) || Object.entries(o.give || {}).some(([g, k]) => bagOf(s, g) < k);
    const cost = o.fight ? `FIGHT ${F.foes.length === 1 ? 'IT OUT' : `ALL ${F.foes.length}`}` : o.pay ? (pay ? tape(pay, true) : 'YOU HAVE NO TAPE, SO IT IS FREE') : o.fuel ? (fuel ? `${fuel} FUEL` : 'THE TANK IS EMPTY, SO YOU PUSH') : o.give ? Object.entries(o.give).map(([g, k]) => `${k} ${GOODS[g].name}${bagOf(s, g) < k ? `, YOU HAVE ${bagOf(s, g) || 'NONE'}` : ''}`).join(', ') : '';
    return { i, label: o.label, cost: o.fight ? cost.replace('FIGHT IT OUT', 'FIGHT') : cost, fight: !!o.fight, locked: !!short, pay, fuel };
  }).filter(Boolean);
  return { on, x, T, stand: ['stand', 'job'].includes(on.id) ? on.to : null, job: on.id === 'job' ? jobAt(s, on.to, on.job) : null, banner: on.id === 'banner' ? on.to : null, title: T.title, text: line(T.text, x), opts, F, fair: F && opts.some((q) => q.fight) ? { facts: F.facts, stands: F.stands, odds: F.odds } : null, once: !!MEET[on.id].once };
}

// ---- what comes of it
const line = (v, x) => (typeof v === 'function' ? v(x) : v || '');
export function things(list, seed) { const r = dice(seed * 53 + 11); return (list || []).flatMap(([k, n]) => (k === 'good' ? Array.from({ length: n }, () => ({ k: `good:${PLAIN[Math.floor(r() * PLAIN.length)]}`, n: 1 })) : [{ k, n }])); }
function gain(s, n) { const xp = wiser(s, n), q = { ...s, xp: s.xp + xp }, up = levelFromXp(q.xp) - levelFromXp(s.xp); return { q, level: up > 0 ? levelFromXp(q.xp) : null, xp }; }
function effects(s, fx, on) { // -> { state, level, xp, life, trust, pass }
  const { q, level, xp } = gain(s, fx?.xp || 0), out = { xp, level, life: 0, trust: null, pass: 0 }; let n = q;
  if (fx?.life) { const was = lifeOf(n).at; n = give(n, fx.life); out.life = lifeOf(n).at - was; } if (fx?.trust) { if (!trusts(n, on.to)) { n = { ...n, vouch: { ...n.vouch, [on.to]: 1 } }; out.trust = on.to; } } if (fx?.pass) { n = { ...n, road: { ...roadOf(n), pass: 1 } }; out.pass = 1; } return { state: n, ...out };
}
const close = (s, on, list, who = null, fell = false) => ({ ...s, road: { ...roadOf(s), on: null, pile: pileFrom(on.id, list, who), ...(on.lead && { folk: metOne(roadOf(s).folk, on.lead, fell) }) } });

// whoever asked you, and what they say when you are back
const after = (M, how, kept) => (M.job ? { id: M.job.who.id, line: afterOf(M.job, how, kept) } : null);
// a choice that is not a fight. M: meeting(), what is on the page -> { state, summary: { how: 'talk', text, paid, fuel, gave, find: n, xp, life, trust, pass, level } }, or null if you can't
export function choose(s, i, M = meeting(s), keep = saveRpg) {
  const on = roadOf(s).on; if (!M || !on || on.id !== M.on.id) return null; const o = M.opts.find((q) => q.i === i), O = M.T.opts[i]; if (!o || o.fight || o.locked) return null;
  const bag = { ...s.bag }; for (const [g, k] of Object.entries(O.give || {})) { bag[g] -= k; if (!(bag[g] > 0)) delete bag[g]; } let q = { ...s, bag, scrap: s.scrap - o.pay, fuel: Math.max(0, s.fuel - (O.fuel ? o.fuel : 0)) };
  const e = effects(q, O.fx, on), find = things(O.find, on.seed); q = close(e.state, on, find); keep(q); return { state: q, summary: { how: 'talk', stand: M.stand, after: after(M, 'talk'), banner: M.banner, title: M.title, text: line(O.then, M.x), paid: o.pay, fuel: o.fuel, gave: O.give || null, find: find.length, xp: e.xp, life: e.life, trust: e.trust, pass: e.pass, level: e.level } };
}
// who gets you to town when you can't: whoever of yours is still standing
const carried = (m) => { const up = Object.keys(m?.fit || {}).filter((id) => !m.out.includes(id) && RECRUITS[id]); return up.length > 1 ? 'Your riders' : up.length ? RECRUITS[up[0]].name.toLowerCase().replace(/(^|[ -])([a-z])/g, (q, a, b) => a + b.toUpperCase()) : ''; };
// a fight that is over. how: 'won', 'lost' or 'left'. out: Flesh.out(), used: what came out of the bag, down: the ones who are still lying there,
// mates: matesAfter() -> { state, summary }
export function settleFight(s, { how, out = null, used = {}, down = [], mates = null }, M = meeting(s), keep = saveRpg) {
  const on = roadOf(s).on; if (!M || !on || on.id !== M.on.id) return null; const T = M.T, won = how === 'won', S = M.stand, home = S || M.banner, wild = !!M.F && !M.F.men, r = bodies(s, { how, out, used, mates }); let q = r.state;
  const e = effects(q, won ? { ...T.fx, xp: M.job?.made ? XP / 2 + down.length : XP + 2 * down.length + (T.fx?.xp || 0) } : null, on); q = e.state; const lost = how === 'lost' && !home ? Math.min(STRIP, Math.floor(q.scrap * LOSS)) : 0, fuel = how === 'left' && !home ? Math.min(4, Math.floor(q.fuel)) : 0;
  // what somebody gives you, or what was in the car, lies on nobody: it is on the last page
  const fell = !!on.lead && down.some((a) => a.own === on.lead), made = !!M.job?.made, L = won && !(made && wild) ? leftBy(down, undefined, made ? ['gun', 'melee', 'junk', 'wear'] : null) : { who: null, things: [] }, list = won && !made ? [...L.things, ...things(T.find, on.seed)] : L.things; q = close({ ...q, scrap: q.scrap - lost, fuel: q.fuel - fuel }, on, list, L.who, fell); if (on.id === 'stand') q = { ...q, road: { ...q.road, stood: { ...q.road.stood, [S]: q.legsRidden || 0 } } }; let prize = null, kept = []; if (M.job) ({ state: q, prize, kept } = endJob(q, S, M.job.id, how, keep === saveRpg));
  if (M.banner) { const o = owedAt(q, M.banner), owed = { ...q.owed }; delete owed[M.banner]; if (won) q = { ...q, owed, freed: { ...q.freed, [M.banner]: 1 } }; else if (o) q = { ...q, owed: { ...owed, [M.banner]: { seed: o.seed, at: q.legsRidden || 0, life: lifeOf(q).at } } }; } if (how !== 'left') q = counted(q); keep(q);
  const got = carried(mates), text = won ? `${out && !(out.left > 0) && got ? `You were knocked out, and ${got.replace('Your', 'your')} finished the fight without you. ` : ''}${line(T.won, M.x)}${M.job?.made && !wild ? ' Their tape and goods go back to the owners, but you can keep the weapons.' : ''}${M.F?.foes.some((f) => f.own) ? (fell ? ` You will not see ${calledOf(on.lead)} again.` : ` ${calledOf(on.lead)} got away.`) : ''}` : M.banner ? `${how === 'lost' ? `You wake up in ${M.x.town}. ${got ? `${got} carried you into town.` : 'Somebody has carried you into town.'} ` : ''}${line(T[how], M.x)}` : S ? (how === 'lost' ? `You wake up in ${M.x.town}. ${got ? `${got} carried you into town.` : 'Somebody has carried you into town.'}` : 'You get away from there and go back to town.') : how === 'lost' ? `${wild ? 'They lost interest in you and left you lying by the road.' : 'They searched your pockets and left you lying by the road.'} ${got ? `${got} brought you to ${M.x.town}.` : `Somebody from ${M.x.town} came by with a cart and took you along.`}` : 'You get back to the bike and take a long way round.';
  return { state: q, summary: { how, title: M.title, stand: S, after: after(M, how, kept), banner: M.banner, freed: won && M.banner ? M.banner : null, roads: won && M.banner ? roadsLeft(q, M.banner) : null, prize, kept, text, lost, wild, fuel, find: list.length, xp: e.xp, trust: e.trust, pass: e.pass, level: e.level, life: r.life, mates: r.mates } };
}
// what is still between you and your own flag there
const roadsLeft = (s, town) => { const { won, need, boss } = flagState(s, town), n = need - won; return n > 0 ? `You still have to win on ${n === 1 ? 'one road' : `${n} roads`} into town before your flag can go up.` : boss ? 'Your flag can go up here now.' : 'Now you have to beat whoever is waiting in the arena, and then your flag can go up.'; };
export const into = goIn; export { CARE, MOST, LAND, TOLL, BAG, bagCount, MEND, XP, bodies };
