import { payMore } from './perks.js';
import { ROADS, fuelCost, roadsFrom, saveRpg } from './rpg.js';

// ---------------------------------------------------------------------------
// The hunt: scrap for whoever clears the vermin out of a town. The game comes
// back after every leg you ride, so it is pocket money and not a wage. The one
// exception is a rider with neither the fuel nor the scrap to leave.
// It is also how a town comes to trust you: hit more than half of them once.
// Until then you can go out as often as you like, but only the first is paid.
// ---------------------------------------------------------------------------
export const QUARRY = {
  coyote: { one: 'COYOTE', many: 'COYOTES', pay: 2, n: 12, hint: 'Some of them will attack you. Shoot those first.' },
  duck: { one: 'DUCK', many: 'DUCKS', pay: 2, n: 12, hint: 'They fly past without stopping. Aim straight at them, not ahead of them.' },
  lizard: { one: 'LIZARD', many: 'LIZARDS', pay: 2, n: 12, hint: 'They run, stop and run again. Shoot when they stop.' },
  rat: { one: 'RAT', many: 'RATS', pay: 1, n: 20, hint: 'They are small and quick, and they come in groups.' },
  scorpion: { one: 'MUTANT SCORPION', many: 'MUTANT SCORPIONS', pay: 3, n: 8, hint: 'It takes two hits to kill one. Some of them attack you.' },
  eel: { one: 'EEL', many: 'EELS', pay: 2, n: 10, hint: 'They jump out of the water as they come. Some of them attack you.' },
};
const HOME = { ember: 'coyote', pinehollow: 'coyote', highcliff: 'lizard', gullport: 'eel', kampong: 'eel', verde: 'duck', lastlight: 'duck', brine: 'scorpion', gorge: 'lizard', oracle: 'rat', neon: 'rat',
  lowwater: 'eel', mothercap: 'rat', noon: 'scorpion', gantry: 'lizard', tomorrow: 'duck',
  monomer: 'duck', marrow: 'eel', bitomer: 'rat' };
export const quarryOf = (town) => HOME[town] || 'coyote';

export function stranded(s) { // even with every scrap turned into fuel
  const tank = Math.min(s.fuelMax, s.fuel + Math.floor(s.scrap / 5) * 10);
  return ROADS.length > 0 && tank < Math.min(...roadsFrom(s.location).map((r) => fuelCost(r, s)));
}
export const needOf = (kind) => Math.floor(QUARRY[kind].n / 2) + 1; // more than half
export const trusts = (s, town = s.location) => !!s.vouch?.[town];
export const paysHunt = (s) => s.hunted !== s.legsRidden || stranded(s);
export const canHunt = (s, town = s.location) => paysHunt(s) || !trusts(s, town);
export const toHit = (town) => { const k = quarryOf(town); return `hit ${needOf(k)} of ${QUARRY[k].n} ${QUARRY[k].many.toLowerCase()}`; };
// The other ways to the same thing. In STANDS somebody asks you to stand up for them on foot (brawl/stand.js), and where there is a pit
// (brawl/ladder.js), WINS fights won in it will do. The hunt counts everywhere all the same. howTrust: said in half a sentence, for notes
export const STANDS = ['gorge', 'pinehollow', 'highcliff', 'gullport', 'noon', 'kampong', 'marrow'], WINS = 2, RINGS = ['ember', 'neon', 'lowwater'];
export const howTrust = (town, at = 'there') => `${STANDS.includes(town) ? 'stand up for the town in a fight, or ' : RINGS.includes(town) ? `win ${WINS === 2 ? 'two' : WINS} fights in the pit, or ` : ''}go hunting ${at} and ${toHit(town)}`;
export const huntPay = (s, kind, hits) => Math.round(hits * QUARRY[kind].pay * payMore(s));
export function payHunt(s, kind, hits, town = s.location) {
  const n = { ...s, scrap: s.scrap + (paysHunt(s) ? huntPay(s, kind, hits) : 0), hunted: s.legsRidden };
  if (hits >= needOf(kind)) n.vouch = { ...s.vouch, [town]: 1 };
  saveRpg(n); return n;
}
