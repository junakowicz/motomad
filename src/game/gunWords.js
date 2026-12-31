import { BIKE_GUNS, gunAt } from './weapons.js';
import { blowGains } from './melee.js';

// ---------------------------------------------------------------------------
// The numbers of a gun, in words a rider has a use for. One table, so the garage,
// the dealer's shelf and the page of relics all say the same thing.
//   card(gun)         what stands on its card: [[name, value]], four at the most
//   gains(key, lvl)   what gets better with the next level: [{ name, was, is }]
// ---------------------------------------------------------------------------
const sec = (v) => `${+v.toFixed(2)} s`, share = (v) => `${Math.round(v * 100)} %`;
const damage = ['DAMAGE', (w) => (w.pellets > 1 ? `${w.dmg} × ${w.pellets}` : `${w.dmg}`)], rate = ['SHOTS A SECOND', (w) => (1 / w.cd).toFixed(w.cd > 0.5 ? 2 : 1)], charge = ['CHARGE A SHOT', (w) => `${w.cost}`];
// what only some of them have. The first of these that a gun has goes on its card
const OWN = [
  ['CHARGE BACK', (w) => w.refund], ['THROUGH THE ARMOUR', (w) => w.through && share(w.through)], ['SECOND BARREL', (w) => w.both && `× ${w.both}`], ['HITS UNTIL THE HEAVY ONE', (w) => w.nth], ['IN THE AIR FOR', (w) => w.lift && sec((2 * w.lift) / 9.81)],
  ['EXPLODES AGAIN AFTER', (w) => w.special === 'twice' && sec(w.late)], ['THEY BRAKE FOR', (w) => w.brake && sec(w.brake)], ['SECOND HIT AFTER', (w) => w.act === 'echo' && sec(w.late)], ['THROWS THEM', (w) => w.push && `${w.push} m a second`], ['THEY CHANGE SIDES FOR', (w) => w.act === 'turn' && sec(w.turn)], ['PULLS FOR', (w) => w.act === 'well' && sec(w.hold)], ['BURSTS AFTER', (w) => w.grow && sec(w.grow)], ['TIED FOR', (w) => w.link && sec(w.link)], ['SHARED DAMAGE', (w) => w.share && share(w.share)], ['HARDER WITH EACH HIT', (w) => w.learn && share(w.learn)],
  ['BURNS FOR', (w) => w.damageType === 'incendiary' && sec(w.burn || 3)], ['SLOW FOR', (w) => w.damageType === 'cryo' && !w.act && sec(w.slow || 2.5)], ['BLAST', (w) => w.blast && `${w.blast} m`], ['REACH', (w) => w.range && `${w.range} m`],
];
const say = (list, w) => list.map(([name, of]) => [name, of(w)]).filter(([, v]) => v).map(([name, v]) => [name, `${v}`]);
export const card = (w) => [...say([damage, rate, charge], w), ...say(OWN, w).slice(0, 1)];
export function gains(key, lvl) {
  const [kind, id] = key.split(':'); if (kind === 'auto') { const { cd } = BIKE_GUNS[id]; return cd[lvl] ? [{ name: 'A SHOT EVERY', was: sec(cd[lvl - 1]), is: sec(cd[lvl]) }] : []; }
  if (kind === 'melee') return blowGains(id, lvl);
  const all = [...OWN, damage, rate, charge], a = say(all, gunAt(id, lvl)), b = say(all, gunAt(id, lvl + 1)); return b.map(([name, is]) => ({ name, was: a.find((q) => q[0] === name)?.[1] ?? '', is })).filter((q) => q.was !== q.is);
}
