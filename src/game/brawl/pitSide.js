import { dice } from './hex.js';
import { made } from './gen.js';
import { KINDS, foe } from './kinds.js';
import { harden, sharpen } from './hard.js';
import { aims, foesOf } from './ladder.js';
import { stands } from './match.js';
import { callsOf } from './roughs.js';
import { matesOf } from './mates.js';
import { pitOf, seedOf } from './purse.js';
import { youOf } from './you.js';
import { goIn } from '../life.js';

// ---------------------------------------------------------------------------
// WHO IS WAITING IN THE PIT when you don't come alone. Alone it is the fight in
// ladder.js, always, whoever you are. For every rider you bring there is more on
// the other side: first more of the same people or animals, as long as there is
// room, and then they are stronger.
//
// How much more: match.js says how the fight would go for you alone, with what
// you have on and in your hands today. Then your riders are added to your side,
// and others to theirs, until it stands the same again. So a rung is as hard with
// riders as it is without, whoever they are and whatever you have lent them, and
// what makes a rung easier for you is what you have yourself, as ever. Riders
// who can't do much bring hardly anybody with them.
//
//   pitWith(s, town, ctx, { alone, trial })  -> { R, mates: as mates.js has them, foes, title }: tonight, as you stand there now. The host
//                                       and the fight both ask this, so what the host says is what is waiting. ctx: { bikeId, career, arsenal }
//   pitSide(R, { you, mates }, seed, ours)  -> the foes, as rules.js wants them. you, mates: the same, with the life they have
//                                       now. ours: who rides with you, whether they come or not. Nobody stands on both sides
//   R.more (ladder.js)
//     kin             more of these animals, or
//     cloth, arms     more people, who wear this and carry these, one after the other
//     most            so many of them at the very most, everybody together
//     many            what the fight is called when its name says how many there are
//     miss            what the sums miss about it, with one, two and three riders: higher makes it harder (.pit-run.mjs says how close it is)
// ---------------------------------------------------------------------------
// what somebody has on when they come along: [stars, plates, suit, lid, mark]. One line better at a time, and all of it can be seen
const GRADES = [[1, 0, 'rags', 'wrap', 1], [2, 0, 'rags', 'cap', 1], [2, 0, 'jacket', 'cap', 1], [2, 0, 'hide', 'open', 1], [3, 0, 'hide', 'miner', 1], [3, 1, 'hide', 'miner', 1], [3, 1, 'scrap', 'riot', 1], [3, 1, 'scrap', 'riot', 2], [4, 1, 'scrap', 'riot', 2], [4, 2, 'scrap', 'horn', 2], [4, 2, 'combat', 'bucket', 2], [5, 2, 'combat', 'combat', 2], [5, 3, 'combat', 'plate', 2], [5, 3, 'combat', 'plate', 3]];
const PLAIN = 5, FIRST = 3;            // the grade most of them have, and from which on they carry what they are here for. Before that it is a pistol, and the very first has a tyre iron
const SMALL = 0.55, NOTCH = 0.08, BIG = { beast: 3.4, man: 2 }, NEAR = 0.03; // the smallest animal that comes along, how much stronger one step makes somebody, and where that stops, next to those in ladder.js. NEAR: close enough
const TOUGH = 0.09;                     // what the sums miss about riders who are nearly as well covered as you are: with three of them it is six times as much as with one
const EARLY = 1.3, HOPE = -0.55;       // you come far too early, so alone you would stand no chance (HOPE, on the scale of match.js): then your riders are the fight, and count for more than the sums say
const SKINS = [0xc79a7c, 0xa97a5e, 0x7f573b, 0x6a452e, 0xb98a6c];

const bodyOf = (p) => {
  if (p.g != null) { const [stars, plate, suit, lid, mark] = GRADES[p.g]; return made({ rough: p.rough, skin: p.skin, cloth: p.cloth, suit, lid, plate, stars, mark, arm: p.g ? (p.g < FIRST ? 'pistol' : p.arm) : 'iron' }); }
  if (p.u === 1) return foe(p.k, p.o); const o = p.o || {}, b = !!KINDS[p.k].beast; return foe(p.k, { ...o, up: (o.up || 1) * p.u, hits: (o.hits || 1) * (0.5 + 0.5 * p.u), ...(b && { scale: (o.scale || KINDS[p.k].scale || 1) * Math.min(1.3, Math.cbrt(p.u)) }) });
};
const better = (p) => (p.g != null ? (p.g < GRADES.length - 1 ? { ...p, g: p.g + 1 } : null) : p.u < BIG[KINDS[p.k].beast ? 'beast' : 'man'] ? { ...p, u: +(p.u + NOTCH).toFixed(2) } : null);

const COUNT = ['NOBODY', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'];
export const titleOf = (R, n) => (R.more?.many && n !== R.them.length ? `${COUNT[n] || n} ${R.more.many}` : R.name);
export function pitWith(s, town, ctx, { alone = false, trial = null } = {}) { // trial: as you.js has it, and { seed, crew }
  const { R } = pitOf(s, town), mates = alone ? [] : trial ? trial.crew || [] : matesOf(s, ctx), { you } = youOf(s, ctx.bikeId, trial); you.hp = you.hpMax * goIn(s).share;
  const foes = harden(sharpen(pitSide(R, { you, mates: mates.map((m) => m.a) }, trial?.seed ?? seedOf(s, town), trial ? mates.map((m) => m.id) : (s.crew || []).map((c) => c.id)), R.area, you)); return { R, mates, foes, title: titleOf(R, foes.length) };
}
export function pitSide(R, { you, mates = [] }, seed = 1, ours = []) {
  const body = (p) => aims(bodyOf(p), R);
  const them = R.them.map(([k, o]) => ({ k, u: 1, o: o?.who && ours.includes(o.who) ? instead(o, R) : o })), M = R.more; if (!mates.length || !M) return them.map(body);
  const alone = stands(you, [], foesOf(R)), goal = alone - EARLY * Math.min(0.5, Math.max(0, HOPE - alone)) - (M.miss?.[Math.min(3, mates.length) - 1] || 0) - TOUGH * mates.reduce((n, m) => n + Math.min(1, Math.max(0, (m.armorMax / Math.max(1, you.armorMax) - 0.6) / 0.2)), 0) ** 1.6, how = (l) => stands(you, mates, l.map(body)), r = dice(seed * 31 + 5), mix = (l) => l.map((v) => [r(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]), rough = [...mix([0, 1, 2, 3, 7]), ...mix([4, 5, 6])]; // those you can tell apart by their build first: each has something else to be called by
  const one = (n, g) => (M.kin ? { k: M.kin, o: M.o, u: g, more: 1 } : { g, rough: rough[n % 8], skin: SKINS[Math.floor(rough[n % 8] * 1.7) % 5], cloth: M.cloth, arm: M.arms[n % M.arms.length], more: 1 }), sizes = M.kin ? [1, 0.85, 0.7, SMALL] : [PLAIN, 3, 1, 0];
  let list = them; for (let n = 0; list.length < M.most; n++) { const g = sizes.find((q) => how([...list, one(n, q)]) >= goal); if (g == null) break; list = [...list, one(n, g)]; if (g !== sizes[0]) break; } // as many as there is room for, and the last one may be a small one
  // no room for another one, or it would be too much: one of them at a time is a little stronger. Those who came along first, then everybody
  let v = how(list); for (let i = 0, stuck = 0; v > goal + NEAR && stuck < list.length; i++) { const some = list.filter((p) => p.more && better(p)), L = some.length ? some : list, p = L[i % L.length], b = better(p); if (!b) { stuck++; continue; } const next = list.map((q) => (q === p ? b : q)), w = how(next); if (goal - w > v - goal) { stuck++; continue; } list = next; v = w; stuck = 0; }
  return christen(list, body);
}
// who takes the place of somebody who rides with you now: just as good, and nobody you know
const instead = ({ who, name, ...o }, R) => { void who; void name; return { ...o, name: 'THE NEW ONE', rough: 5, cloth: R.power, suit: 'hazard', lid: 'miner' }; };
function christen(list, fn) { const had = new Set(); return list.map((p) => { const f = fn(p); if (f.name !== 'SOMEBODY') return f; const n = [...callsOf(f), ...callsOf({ rough: f.rough, lid: null }), 'THE OTHER ONE', 'THE THIRD ONE', 'THE FOURTH ONE', 'THE LAST ONE'].find((q) => !had.has(q)) || f.name; had.add(n); f.name = n; return f; }); }
