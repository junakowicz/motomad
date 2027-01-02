// ---------------------------------------------------------------------------
// WHAT YOU HIT WITH, in the fights on foot and, the one you begin a fight with,
// on the rider next to you on the road (swing.js makes the road's numbers out of
// these). It is kept apart from the guns and never gets into the wheel you change
// guns with on a ride. Everybody who rides has a tyre iron. The others
// are sold by the dealers, each of them in a few towns, are made better by any
// dealer like a gun is, and lie where somebody who carried one has fallen.
//
//   ap     points for one blow      aim    per cent on top of how well you hit
//   dmg    from, to, for every hit  shots  hits in one blow
//   stun   how much of it goes to their head       type  what kind of damage
//   reach  hexes                    hands  2: the left one is on it as well
//   bore   how much of it goes past the armour     crit  per cent more for a bad one
//   floor  it often puts them on the ground        push  hexes they are thrown back
//   wide   whoever stands next to them gets this much of it, if you can reach them too
//   end    what a last blow with it does (finish.js)     kg  how hard they feel it, in kg m/s (impact.js)
//
//   save   arsenal.melee { id: level }, arsenal.blow: the one you begin a fight with, arsenal.found { id: 1 }: not bought but
//          taken from somebody who fought with it, so a dealer pays only for the metal until it has been made better
// ---------------------------------------------------------------------------
export const MELEE = {
  iron: { name: 'TYRE IRON', price: 0, ap: 3, aim: 14, dmg: [17, 25], stun: 0.9, end: 'iron', kg: 112, blurb: 'Every rider has one in the tool roll.', does: 'Everybody has one, and it costs nothing' },
  knuckles: { name: 'IRON KNUCKLES', price: 160, towns: ['ember', 'gullport', 'kampong', 'lowwater'], ap: 2, aim: 16, dmg: [10, 15], stun: 0.8, end: 'iron', kg: 84, blurb: 'Four rings cut out of a fork clamp, with cloth wrapped round where the palm goes.', does: 'A blow costs only 2 AP, so you can hit up to four times in a turn' },
  knife: { name: 'FILE KNIFE', price: 220, towns: ['ember', 'pinehollow', 'highcliff', 'verde'], ap: 3, aim: 12, dmg: [14, 21], stun: 0.5, bore: 0.4, crit: 12, end: 'hole', kg: 58, blurb: 'A long file that somebody has ground down to a blade, with a leather grip.', does: 'Two fifths of the damage goes past the armour, and it does double harm more often than anything else' },
  chain: { name: 'DRIVE CHAIN', price: 300, towns: ['brine', 'neon', 'noon', 'gantry'], ap: 4, aim: 6, dmg: [25, 35], stun: 0.9, wide: 0.7, end: 'iron', kg: 105, blurb: 'Half a metre of drive chain on a wooden handle, with a sprocket at the end.', does: 'It also hits everybody next to your target who is close enough to you' },
  machete: { name: 'MACHETE', price: 420, towns: ['pinehollow', 'kampong', 'verde', 'lastlight', 'mothercap'], ap: 4, aim: 8, dmg: [36, 50], stun: 0.8, end: 'halves', kg: 100, blurb: 'A blade as long as your arm, made from the leaf spring of a lorry.', does: 'It does a lot of damage for 4 AP' },
  spear: { name: 'PIPE SPEAR', price: 460, towns: ['brine', 'gullport', 'highcliff', 'marrow'], ap: 4, aim: 10, dmg: [29, 40], stun: 0.8, reach: 2, hands: 2, end: 'hole', kg: 118, blurb: 'A scaffolding pipe with a blade welded into one end. You need both hands for it.', does: 'It reaches two hexes, so you can hit before they can' },
  sledge: { name: 'SLEDGEHAMMER', price: 560, towns: ['gorge', 'noon', 'gantry', 'lowwater'], ap: 5, aim: 0, dmg: [54, 72], stun: 1.6, floor: true, push: 1, hands: 2, end: 'iron', kg: 165, blurb: 'Six kilos of steel on an ash handle. You need both hands for it.', does: 'It throws them back by one hex, and often knocks them down' },
  prod: { name: 'CATTLE PROD', price: 640, towns: ['gorge', 'neon', 'monomer', 'oracle'], ap: 3, aim: 12, dmg: [20, 28], stun: 1.8, type: 'shock', end: 'current', kg: 60, blurb: 'It was made for driving cattle. The battery came out of an electric bike.', does: 'The shock stuns them even through armour, so they have fewer AP in their next turn' },
  saw: { name: 'DISC SAW', price: 980, towns: ['lastlight', 'gantry', 'monomer', 'tomorrow'], ap: 5, aim: -4, dmg: [18, 26], shots: 3, stun: 0.4, bore: 0.25, hands: 2, end: 'halves', kg: 44, blurb: 'A petrol saw for cutting rails, with the guard taken off. You need both hands for it.', does: 'It hits three times in one go, and a quarter of the damage goes past the armour' },
  piston: { name: 'PISTON GLOVE', price: 1280, towns: ['oracle', 'tomorrow', 'marrow', 'bitomer'], ap: 4, aim: 6, dmg: [46, 64], stun: 1.5, push: 2, end: 'iron', kg: 190, blurb: 'A steel glove with a compressed air piston on the forearm. It was made for driving in rivets.', does: 'It throws them back by two hexes' },
};
export const BLOWS = Object.keys(MELEE), SOLD = BLOWS.filter((id) => MELEE[id].price), TOP = 3;
const MORE = [1, 1.2, 1.4], AIM = [0, 3, 6], lvlOf = (l) => Math.min(TOP, Math.max(1, Math.round(+l) || 1));

// one as it hits in a fight. level: yours as a rider (rpg.js), which puts a little on every blow, the same for each point it costs
export function blowOf(id, lvl = 1, level = 1) {
  const known = Object.hasOwn(MELEE, id), k = known ? id : 'iron', M = MELEE[k], l = k === 'iron' ? 1 : lvlOf(lvl), n = M.shots || 1, more = (Math.min(8, Math.max(0, level - 1)) * M.ap) / 3 / n;
  return { id: k, lvl: l, name: M.name, ap: M.ap, aim: M.aim + AIM[l - 1], dmg: M.dmg.map((v) => v * MORE[l - 1] + more), stun: M.stun, reach: M.reach || 1, type: M.type || 'kinetic', end: M.end, kg: M.kg, ...(M.hands ? { hands: M.hands } : {}), ...(n > 1 ? { shots: n } : {}), ...(M.bore ? { bore: M.bore } : {}), ...(M.crit ? { crit: M.crit } : {}), ...(M.floor ? { floor: true } : {}), ...(M.push ? { push: M.push } : {}), ...(M.wide ? { wide: M.wide } : {}) };
}

// ---- yours. a: the arsenal (weapons.js), which only ever keeps what clean() lets through
export function clean(m) { const o = {}; if (m && typeof m === 'object' && !Array.isArray(m)) for (const id of SOLD) if (+m[id] >= 1) o[id] = lvlOf(m[id]); return o; }
export const cleanFound = (f, m) => { const o = {}; if (f && typeof f === 'object') for (const id of SOLD) if (f[id] && m[id]) o[id] = 1; return o; };
export const used = (a, id) => !!a?.found?.[id] && a?.melee?.[id] === 1; // taken from somebody in a fight, and nobody has worked on it since
export const hasBlow = (a, id) => id === 'iron' || !!a?.melee?.[id];
export const blowLvl = (a, id) => (id === 'iron' ? 1 : a?.melee?.[id] || 0);
export const ownBlows = (a) => BLOWS.filter((id) => hasBlow(a, id));
export const chosen = (a) => (hasBlow(a, a?.blow) ? a.blow : 'iron'); // what you begin a fight with
export const blowsIn = (town) => SOLD.filter((id) => MELEE[id].towns.includes(town));

// ---- prices, the same way they go for a gun out of a factory. lvl: the one you have. null when there is nothing left to do to it
export const meleePrice = (id, lvl = 0) => (!MELEE[id]?.price || lvl >= TOP ? null : lvl ? Math.round(Math.max(150, MELEE[id].price) * (0.55 + 0.35 * lvl)) : MELEE[id].price);
const METAL = { iron: 2, knuckles: 1, knife: 1, chain: 2, machete: 2, spear: 2, sledge: 4, prod: 3, saw: 5, piston: 5 };
export const metalOf = (id) => METAL[id] || 0; // and what one is worth that somebody has fought with already, in scrap
export const meleeWorth = (id, lvl = 1) => { let v = MELEE[id]?.price || 0; for (let l = 1; l < lvl; l++) v += meleePrice(id, l); return v; };

// ---- in words
const R = Math.round, dmgOf = (b) => `${b.shots > 1 ? `${b.shots} × ` : ''}${R(b.dmg[0])} to ${R(b.dmg[1])}`;
export function blowCard(id, lvl) { // four lines at the most, as for a gun (gunWords.js)
  const b = blowOf(id, lvl), own = b.reach > 1 ? ['REACH', `${b.reach} hexes`] : b.push ? ['THROWS THEM BACK', b.push > 1 ? `${b.push} hexes` : '1 hex'] : b.bore ? ['PAST THE ARMOUR', `${R(b.bore * 100)} %`] : b.wide ? ['TO THOSE NEXT TO THEM', `${R(b.wide * 100)} %`] : b.type === 'shock' ? ['DAMAGE TYPE', 'shock'] : null;
  return [['DAMAGE', dmgOf(b)], ['ONE BLOW COSTS', `${b.ap} AP`], ['CHANCE TO HIT', b.aim ? `${b.aim < 0 ? '-' : '+'}${Math.abs(b.aim)} %` : 'as usual'], ...(own ? [own] : [])];
}
export function blowGains(id, lvl) { if (lvl >= TOP) return []; const a = blowCard(id, lvl), b = blowCard(id, lvl + 1); return b.map(([name, is], i) => ({ name, was: a[i][1], is })).filter((q) => q.was !== q.is); }
