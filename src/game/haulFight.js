import { gather, groundOf, known, middle, place, sight } from './brawl/gen.js';
import { factLines } from './brawl/genTalk.js';
import { lay } from './brawl/ground.js';
import { dice } from './brawl/hex.js';
import { guest } from './brawl/mates.js';
import { goalOf, wordFor } from './brawl/match.js';
import { LAND } from './brawl/road.js';
import { packOf } from './brawl/spoils.js';
import { PLAIN_CLOTH } from './brawl/roughs.js';

// ---------------------------------------------------------------------------
// Whoever stands in the road between two roads of a long haul. The people are made
// like those on an ordinary ride (brawl/gen.js), about as strong as you and yours are
// at that moment, and match.js says how strong that is. Two things are different: the
// first fight of a haul is easier than the last, and nobody turns up twice.
//
//   spec   { lead, kin, dogs, cloth, arms, how, ground, own, least, most, friend, scene, hard }: tales/index.js explains it
//   -> { foes, guests, ground, odds, stands, facts, men, beasts, story, bodies }
// ---------------------------------------------------------------------------
export const STEP = [0.12, 0.05, -0.01, -0.06, -0.09], HARDER = { easy: 0.1, even: 0, hard: -0.09 }; // more often than on the road you win the first one, the second .. (GOAL in match.js); what a story can do about it
const lead = (q) => (q.who ? { ...known(q.who), ...(q.plate != null && { plate: q.plate }) } : q.beast ? { up: 0.6, most: 2.2, ...q } : { rough: 0, cloth: 'dust', suit: 'jacket', lid: 'open', plate: 0, stars: 2, arm: 'pistol', mark: 1, skin: 0x96694c, stays: 1, ...q });

// k: which fight of the haul this is, from 0. met: bodies there have been already
export function fightOf(spec, { town, k = 0, side, seed, met = [] }) {
  const land = LAND[town] || 'sand', word = spec.ground || 'strewn', helper = spec.friend ? guest(spec.friend) : null, goal = goalOf('even', side.you, side.mates) + (STEP[Math.min(k, STEP.length - 1)]) + (HARDER[spec.hard] || 0);
  const G = gather({ lead: (spec.lead || []).map(lead), kin: spec.kin || null, dogs: spec.dogs ? 1 : 0, cloth: spec.cloth || PLAIN_CLOTH[seed % PLAIN_CLOTH.length], arms: spec.arms || 'pistols', how: spec.how || 'line', ground: word, least: spec.least || 1, most: spec.most || (spec.kin ? 7 : 6), goal, met, guests: helper ? [helper] : [] }, side, seed);
  const foes = G.foes, men = foes.filter((f) => !f.beast).length, ground = groundOf(word, land, { with: spec.own || [], beasts: !men, fuel: ['sand', 'city', 'yard', 'ditch'].includes(land) ? 1 : 0, mid: middle(G.how) });
  place(foes, lay(seed, ground), G.how, dice(seed + 9)); foes.forEach((f, i) => { f.pack = packOf(f, seed * 131 + i * 17 + 3); });
  return { seed, foes, guests: G.guests, ground, odds: G.odds, goal, stands: wordFor(G.odds), facts: factLines(sight(foes)), men, beasts: foes.length - men, story: spec.scene || null, bodies: [...new Set(foes.map((f) => f.rough).filter((r) => r != null))] };
}
