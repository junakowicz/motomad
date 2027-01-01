// ---------------------------------------------------------------------------
// AN ORDINARY FIGHT ON THE ROAD, in five words. Nobody has written these down one
// by one: every time somebody stands in the road, who they are, how they stand,
// what lies about there, what they carry and what they want is put together anew.
// This file only picks the five words, and road.js puts them into the save:
//
//   'robbers:ring:drums:close:scrap'     who : how they stand : ground : what they carry : why
//
// gen.js makes people, places and weapons out of them, as strong as people are in that area, and
// genTalk.js the words. The last few are remembered (rpg.road.past), and the next
// one keeps away from them, so that two in a row never look like the same fight.
//
//   w(x)    how likely, given x: around() in road.js     how, ground, arms   what goes with them
//   why     what they might want; each one has its words in genTalk.js
//   kin     people or animals: not the same animals again too soon either
// ---------------------------------------------------------------------------
import { soldFrom } from '../weapons.js';
const near = (...lands) => (x) => lands.includes(x.land), beasts = (k, ...lands) => (x) => (x.prey === k ? 1.6 : lands.includes(x.land) ? 0.7 : 0);
const ANY = ['line', 'cover', 'ring', 'near', 'far', 'split', 'tail'], ALL = ['irons', 'pistols', 'close', 'spray', 'long', 'mixed'], LAID = ['open', 'strewn', 'narrow', 'wrecks', 'drums', 'bar', 'thick'];
export const WHO = {
  robbers: { w: () => 1.9, how: ANY, arms: ALL, ground: LAID, why: ['scrap', 'bag', 'bike'] },
  toll: { w: (x) => (x.power === 'toll' ? 5 : 0), how: ['line', 'cover', 'far', 'split', 'tail'], arms: ['pistols', 'close', 'long', 'mixed'], ground: ['open', 'strewn', 'narrow', 'bar', 'wrecks'], why: ['chain', 'shut', 'count'] },
  red: { w: (x) => (x.power === 'red' ? 5 : 0), how: ['line', 'ring', 'near', 'split', 'tail'], arms: ['spray', 'close', 'pistols', 'mixed', 'irons'], ground: LAID, why: ['bet', 'caps', 'bored'] },
  cut: { w: (x) => (x.power === 'cut' ? 5 : 0), how: ['line', 'cover', 'far', 'split', 'busy'], arms: ['pistols', 'irons', 'lob', 'close', 'mixed'], ground: ['open', 'strewn', 'bar', 'wrecks', 'drums'], why: ['logs', 'burn', 'hands'] },
  pickers: { w: () => 1.1, how: ['busy', 'cover', 'split', 'near'], arms: ['irons', 'pistols', 'mixed', 'close'], ground: ['open', 'strewn', 'wrecks', 'drums', 'narrow'], why: ['wreck', 'swap'] },
  deserters: { w: () => 0.9, how: ['line', 'cover', 'near', 'far', 'tail'], arms: ['spray', 'close', 'long', 'mixed'], ground: ['open', 'strewn', 'narrow', 'thick', 'bar'], why: ['hungry', 'quiet'] },
  guards: { w: () => 0.8, how: ['line', 'cover', 'far', 'split'], arms: ['long', 'pistols', 'close', 'mixed'], ground: ['open', 'strewn', 'bar', 'narrow', 'thick'], why: ['nervous', 'price'] },
  hunters: { w: () => 1.1, how: ['line', 'ring', 'split', 'tail', 'near'], arms: ['pistols', 'irons', 'close', 'long'], ground: ['open', 'strewn', 'thick', 'wrecks'], why: ['dogs', 'scent'] },
  posse: { w: (x) => (x.area >= 2 ? 1 : 0), how: ['line', 'far', 'split', 'tail', 'ring'], arms: ['pistols', 'long', 'spray', 'mixed'], ground: ['open', 'strewn', 'narrow', 'wrecks', 'thick'], why: ['face', 'debt'] },
  iron: { w: (x) => (x.area >= soldFrom('thumper') ? 1 : 0), how: ['line', 'near', 'far'], arms: ['pistols', 'close', 'long'], ground: ['open', 'strewn', 'narrow', 'wrecks', 'bar', 'thick'], why: ['guns', 'hired'] },
  thieves: { w: () => 0.9, how: ['busy', 'cover', 'line', 'far', 'split'], arms: ALL, ground: LAID, why: ['doctor', 'post'] },
  pump: { w: (x) => (near('sand', 'salt', 'stone', 'bone')(x) ? 1.1 : 0), how: ['line', 'cover', 'split', 'busy'], arms: ['irons', 'pistols', 'close', 'mixed'], ground: ['open', 'strewn', 'bar', 'drums'], why: ['water'] },
  feud: { w: (x) => (x.mates < 3 ? 1.2 : 0), how: ['line', 'cover', 'far', 'split'], arms: ['pistols', 'spray', 'long', 'mixed', 'close'], ground: ['strewn', 'wrecks', 'bar', 'thick', 'drums'], why: ['cart', 'rider'] },
  flag: { w: (x) => (x.whose === 'ours' ? 4 : 0), how: ['busy', 'line', 'cover', 'split'], arms: ['irons', 'pistols', 'close', 'mixed'], ground: ['open', 'strewn', 'bar', 'wrecks'], why: ['ladder', 'before'] },
  coyotes: { kin: 'beasts', w: beasts('coyote', 'sand', 'wood', 'grass'), how: ['ring', 'line', 'tail', 'split', 'busy'], arms: ['teeth'], ground: ['open', 'strewn', 'wrecks', 'thick', 'drums'], why: ['load', 'follow'] },
  rats: { kin: 'beasts', w: beasts('rat', 'city', 'ditch', 'yard'), how: ['line', 'ring', 'split', 'near'], arms: ['teeth'], ground: ['strewn', 'wrecks', 'narrow', 'drums', 'thick'], why: ['bus', 'smell'] },
  lizards: { kin: 'beasts', w: beasts('lizard', 'stone', 'green', 'yard'), how: ['busy', 'line', 'ring', 'split'], arms: ['teeth'], ground: ['open', 'strewn', 'narrow', 'thick'], why: ['warm', 'nest'] },
  scorpions: { kin: 'beasts', w: (x) => (x.area < 3 ? 0 : beasts('scorpion', 'salt', 'bone', 'stone')(x)), how: ['line', 'ring', 'split', 'far'], arms: ['teeth'], ground: ['open', 'strewn', 'wrecks', 'thick'], why: ['camp', 'sand'] },
};
export const PAST = 5; // so many of them stay in the save
const split = (p) => (typeof p === 'string' ? p.split(':') : []), good = ([who, how, ground, arms, why] = []) => Object.hasOwn(WHO, who || '') && WHO[who].how.includes(how) && WHO[who].ground.includes(ground) && WHO[who].arms.includes(arms) && WHO[who].why.includes(why);
export const planOf = (p) => { const [who, how, ground, arms, why] = split(p); return good([who, how, ground, arms, why]) ? { who, how, ground, arms, why } : null; };
export const pastOf = (v) => (Array.isArray(v) ? v.filter((p) => planOf(p)).slice(0, PAST) : []);
// how much alike two of them look, 0 to 4: who, how they stand, the ground, what they carry
export const alike = (a, b) => ['who', 'how', 'ground', 'arms'].reduce((n, k) => n + (a[k] === b[k]), 0);
// a lot of them are dealt, and the one that looks least like the last few is taken. x: around(), past: the newest first
const REACH = [[60, 12], [22, 5], [10, 2.5], [6, 1.2], [4, 0.6]]; // the same people again, and every other thing that is the same: how much it counts against one, by how long ago it was
export function plan(x, past, rnd, forced = {}) {
  const old = pastOf(past).map(planOf), who = Object.keys(WHO).map((k) => [k, WHO[k].w(x)]).filter(([, w]) => w > 0), sum = who.reduce((a, [, w]) => a + w, 0), pick = (l) => l[Math.floor(rnd() * l.length)]; let best = null, m = 1e9;
  for (let i = 0; i < 14; i++) {
    let at = rnd() * sum, k = who[0][0]; for (const [id, w] of who) { k = id; if ((at -= w) < 0) break; } if (forced.who && WHO[forced.who]) k = forced.who; const W = WHO[k], p = { who: k, how: pick(W.how), ground: pick(W.ground), arms: pick(W.arms), why: pick(W.why) }; for (const f of ['how', 'ground', 'arms', 'why']) if (W[f].includes(forced[f])) p[f] = forced[f];
    const v = old.reduce((n, q, j) => { const [same, thing] = REACH[j] || [2, 0.3]; return n + (q.who === p.who ? same + (q.why === p.why ? same * 0.5 : 0) : WHO[q.who].kin && WHO[p.who].kin ? same * 0.4 : 0) + (alike(p, q) - (q.who === p.who)) * thing; }, rnd()); if (v < m) { m = v; best = p; }
  }
  return `${best.who}:${best.how}:${best.ground}:${best.arms}:${best.why}`;
}
