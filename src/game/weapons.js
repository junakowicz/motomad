import { clean, cleanFound, hasBlow, meleePrice } from './melee.js';
import { extras } from './career.js';
import { missing } from './parts.js';
import { AREA, areaOf } from './regions.js';

// ---------------------------------------------------------------------------
// The Tyrian layer, part 1: a front-weapon slot with buyable archetypes and
// power levels. Scrap buys the gun from a dealer (barter.js; FROM says in which towns), and
// more scrap pushes its power level.
// Stats per level: cd (s between shots), pellets/spread (cone), dmg (hit
// points chipped off vehicles), stun (multiplier on the base stun you
// inflict), and for the Thumper an explosive payload (boom scale + blast
// radius in metres).
// cost is what one shot takes out of the 35 in the charge, and it decides more than
// anything else what a gun is worth: only half a pistol shot comes back in a
// second. A dearer gun gets more out of the same charge, each in its own way: close
// by, in one shot, or in a crowd. The sandbox tab Numbers says how much more.
// ---------------------------------------------------------------------------

export const WEAPONS = {
  pistol: {
    name: 'SERVICE PISTOL', price: 0,
    blurb: 'The couriers’ standard gun. It fires three accurate shots a second.',
    levels: [
      { cd: 0.35, pellets: 1, spread: 0, dmg: 1, stun: 1, cost: 6 },
      { cd: 0.3, pellets: 1, spread: 0, dmg: 1.3, stun: 1.15, cost: 6.4 },
      { cd: 0.26, pellets: 1, spread: 0, dmg: 1.5, stun: 1.3, cost: 6.8 },
    ],
  },
  smg: {
    name: 'CHATTERBOX SMG', price: 520,
    blurb: 'A small submachine gun. It fires for as long as you hold the trigger. One round does little damage, but a steady burst stops a rider.',
    levels: [
      { cd: 0.12, pellets: 1, spread: 0.028, dmg: 0.4, stun: 0.35, cost: 2.2 },
      { cd: 0.1, pellets: 1, spread: 0.024, dmg: 0.5, stun: 0.4, cost: 2.1 },
      { cd: 0.085, pellets: 1, spread: 0.02, dmg: 0.6, stun: 0.45, cost: 2.05 },
    ],
  },
  scatter: {
    name: 'GATEBREAKER SCATTER', price: 680,
    blurb: 'A shotgun. Its pellets hit very hard beside a bike, but they soon spread out.',
    levels: [
      { cd: 0.85, pellets: 5, spread: 0.055, dmg: 0.5, stun: 0.55, range: 80, cost: 10.5 },
      { cd: 0.75, pellets: 6, spread: 0.052, dmg: 0.55, stun: 0.6, range: 90, cost: 10.5 },
      { cd: 0.68, pellets: 8, spread: 0.05, dmg: 0.6, stun: 0.65, range: 100, cost: 10.5 },
    ],
  },
  rail: {
    name: 'PROPHET RAIL', price: 1040,
    blurb: 'A Rust Prophet gun. It fires about once a second, and each shot is worth three from a pistol.',
    levels: [
      { cd: 1.15, pellets: 1, spread: 0, dmg: 3, stun: 1.9, cost: 16 },
      { cd: 1.0, pellets: 1, spread: 0, dmg: 4, stun: 2.1, cost: 16 },
      { cd: 0.85, pellets: 1, spread: 0, dmg: 5, stun: 2.4, cost: 15.5 },
    ],
  },
  thumper: {
    name: 'GUILD THUMPER', price: 1400,
    blurb: 'A slow grenade launcher. Its explosion hits everybody within about six metres.',
    levels: [
      { cd: 1.5, pellets: 1, spread: 0.012, dmg: 2, stun: 1.2, boom: 0.55, blast: 6, cost: 18.5 },
      { cd: 1.3, pellets: 1, spread: 0.01, dmg: 2.5, stun: 1.3, boom: 0.7, blast: 7, cost: 18.5 },
      { cd: 1.15, pellets: 1, spread: 0.008, dmg: 3, stun: 1.4, boom: 0.85, blast: 8, cost: 18 },
    ],
  },
};

// ---------------------------------------------------------------------------
// The Tyrian layer, part 2: elemental damage types and named unique weapons.
// Uniques are never sold: people pay you with them, and iron.js says who does and
// where. They live in the same arsenal.owned map as the factory guns, there can be
// several of one, and any dealer makes them better (`more`, two small steps).
// home: where the gun is from. The last five are each the end of one long story
// (tales/), which begins in `from`. `own`: it is built from its own model (ownGuns.js) on the frame of
// `base`. `special` is what it does that no other gun does, ownWay.js does it, and
// its numbers stand with the rest:
//   drill   through: this share of every hit goes past the armour and into them
//   twice   late: the slug only bangs when it lands. Everybody near brakes (brake: how long),
//           it sticks to the closest, and this much later it goes off
//   pair    second: seconds to the other barrel; then comes the long wait. both: how much harder it hits whoever the first one hit
//   notice  nth: the one that ends it, final: what that one does on top, and out: how long they are slow after it
//   lift    lift: metres a second straight up. Nobody steers or shoots in the air
//   killRefund   refund: what comes back into the charge for everybody it takes out
// burn, slow: seconds, where one of them does it for longer than the others of its kind
// ---------------------------------------------------------------------------

export const DAMAGE_TYPES = {
  kinetic: { name: 'KINETIC', color: '#d8d8d8' },
  incendiary: { name: 'INCENDIARY', color: '#ff7a2f' },
  shock: { name: 'SHOCK', color: '#5fd7ff' },
  corrosive: { name: 'CORROSIVE', color: '#a8e63c' },
  cryo: { name: 'CRYO', color: '#b9c8ff' },
};

// one of them, and what is different about it at MK2 and at MK3
const steps = (one, two, three) => [one, { ...one, ...two }, { ...one, ...two, ...three }];
export const UNIQUES = {
  matchstick: {
    base: 'pistol', own: true, name: 'MATCHSTICK', damageType: 'incendiary', home: 'gorge',
    blurb: 'Faster and stronger than the standard pistol. Miners dip its bullets in a liquid they keep secret.',
    more: [420, 640], levels: steps({ cd: 0.26, pellets: 1, spread: 0, dmg: 1.6, stun: 1.17, cost: 6.9 },
      { cd: 0.25, dmg: 1.66, stun: 1.22, cost: 6.5, burn: 3.5 }, { cd: 0.24, dmg: 1.72, stun: 1.28, cost: 5.95, burn: 4 }),
  },
  whitenoise: {
    base: 'smg', own: true, name: 'WHITE NOISE', damageType: 'shock', home: 'neon',
    blurb: 'A submachine gun, faster than the CHATTERBOX. It is tuned to the hum of Neo-City.',
    more: [460, 700], levels: steps({ cd: 0.085, pellets: 1, spread: 0.016, dmg: 0.6, stun: 0.45, cost: 2.64 },
      { dmg: 0.615, stun: 0.48, cost: 2.58 }, { dmg: 0.64, stun: 0.52, cost: 2.52 }),
  },
  brinedog: {
    base: 'scatter', own: true, name: 'BRINE DOG', damageType: 'corrosive', home: 'brine',
    blurb: 'A shotgun loaded with pan salt. It has more pellets and reach than the GATEBREAKER.',
    more: [480, 720], levels: steps({ cd: 0.75, pellets: 8, spread: 0.062, dmg: 0.6, stun: 0.65, range: 110, cost: 11 },
      { dmg: 0.62, cost: 10.1 }, { dmg: 0.65, cost: 9.6 }),
  },
  thelull: {
    base: 'rail', own: true, name: 'THE LULL', damageType: 'cryo', home: 'highcliff',
    blurb: 'The quickest of the rail guns. It fires the cold wind from the cliffs of Highcliff.',
    more: [700, 1040], levels: steps({ cd: 0.81, pellets: 1, spread: 0, dmg: 5, stun: 2.04, cost: 17.5 },
      { dmg: 5.15, cost: 16.7, slow: 3 }, { dmg: 5.35, cost: 15.6, slow: 3.5 }),
  },
  hearthbreaker: {
    base: 'thumper', own: true, name: 'HEARTHBREAKER', damageType: 'incendiary', home: 'pinehollow',
    blurb: 'A launcher with the widest explosion of all. Pine Hollow banned it after one demonstration.',
    more: [860, 1280], levels: steps({ cd: 1.27, pellets: 1, spread: 0.008, dmg: 2.7, stun: 1.4, boom: 0.95, blast: 9, cost: 21 },
      { dmg: 2.78, cost: 20.2, burn: 3.5 }, { dmg: 2.88, cost: 19, burn: 4 }),
  },
  thetaxman: {
    base: 'pistol', own: true, name: 'THE TAXMAN', damageType: 'kinetic', home: 'kampong',
    special: 'killRefund',
    does: 'Every rider you take out with it gives you back some of your charge',
    blurb: 'A quick pistol that hits twice as hard as the standard one.',
    more: [420, 640], levels: steps({ cd: 0.29, pellets: 1, spread: 0, dmg: 2, stun: 1.43, cost: 6.9, refund: 8 },
      { refund: 8.6 }, { refund: 9.2 }),
  },
  peckingorder: {
    base: 'smg', own: true, name: 'PECKING ORDER', damageType: 'corrosive', home: 'gullport',
    blurb: 'A submachine gun that sprays acid in a fast stream. It comes from the only working pier in Gullport.',
    more: [460, 700], levels: steps({ cd: 0.085, pellets: 1, spread: 0.02, dmg: 0.54, stun: 0.45, cost: 2.76 },
      { dmg: 0.56, cost: 2.54 }, { dmg: 0.583, cost: 2.43 }),
  },
  thunderhead: {
    base: 'rail', own: true, name: 'THUNDERHEAD', damageType: 'shock', home: 'verde',
    blurb: 'A powerful rail gun, charged by the storms over Isla Verde.',
    more: [700, 1040], levels: steps({ cd: 0.98, pellets: 1, spread: 0, dmg: 5, stun: 2.4, cost: 17.5 },
      { cd: 0.95, dmg: 5.05, stun: 2.5, cost: 16.8 }, { cd: 0.92, dmg: 5.2, stun: 2.6, cost: 16 }),
  },
  openwide: {
    base: 'pistol', own: true, name: 'OPEN WIDE', damageType: 'kinetic', from: 'brine', special: 'drill',
    does: 'More than half of each hit goes through the armour and straight into the rider’s life',
    blurb: 'A dentist’s drill on a pistol grip, from the only dentist’s chair on the coast. It was made to go through teeth, the hardest thing a person has.',
    more: [420, 640], levels: steps({ cd: 0.27, pellets: 1, spread: 0, dmg: 1.55, stun: 1.3, cost: 6.8, through: 0.65 },
      { dmg: 1.6, cost: 6.4, through: 0.68 }, { dmg: 1.65, cost: 6, through: 0.71 }),
  },
  falsealarm: {
    base: 'thumper', own: true, name: 'FALSE ALARM', damageType: 'kinetic', from: 'gorge', special: 'twice',
    does: 'The first bang only makes riders brake. The slug then sticks to the nearest one and explodes a moment later',
    blurb: 'Built from the hand siren of the mine. The siren was tested every Friday for a year, and by the last Friday the miners no longer ran when they heard it.',
    more: [860, 1280], levels: steps({ cd: 1.25, pellets: 1, spread: 0.006, dmg: 3.3, stun: 1.5, boom: 0.95, blast: 8, cost: 19, late: 0.9, brake: 1.4 },
      { cost: 18.1, late: 0.75, brake: 1.6 }, { cost: 16.6, late: 0.6, brake: 1.8 }),
  },
  jointcustody: {
    base: 'scatter', own: true, name: 'JOINT CUSTODY', damageType: 'kinetic', from: 'tomorrow', special: 'pair',
    does: 'It fires one barrel and at once the other, and then you wait. The second shot hits harder if the first one hit the same rider',
    blurb: 'Two people owned this shotgun together and sawed it in half when they parted. The halves are strapped side by side again.',
    more: [480, 720], levels: steps({ cd: 1.3, pellets: 8, spread: 0.048, dmg: 0.56, stun: 0.65, range: 100, cost: 10, second: 0.18, both: 1.35 },
      { cost: 9.6, both: 1.45 }, { cost: 9.2, both: 1.55 }),
  },
  twoweeks: {
    base: 'smg', own: true, name: 'TWO WEEKS’ NOTICE', damageType: 'kinetic', from: 'bitomer', special: 'notice',
    does: 'It counts your hits on each rider, and about every fourteenth one does heavy damage and slows them down',
    blurb: 'A submachine gun with a time clock from Bitomer. It prints thirteen polite reminders and then a card for your last day.',
    more: [460, 700], levels: steps({ cd: 0.085, pellets: 1, spread: 0.012, dmg: 0.44, stun: 0.4, cost: 1.75, nth: 14, final: 60, out: 2.5 },
      { cost: 1.72, nth: 13 }, { dmg: 0.46, cost: 1.68, nth: 12 }),
  },
  pullup: {
    base: 'rail', own: true, name: 'PULL UP', damageType: 'kinetic', from: 'verde', special: 'lift',
    does: 'Throws the bike it hits into the air for about a second, where nobody can steer',
    blurb: 'A rail gun wired to the alarm of the airliner on Isla Verde. After the crash the plane kept saying “pull up” until the switch was found.',
    more: [700, 1040], levels: steps({ cd: 0.92, pellets: 1, spread: 0, dmg: 4.7, stun: 1.9, cost: 15.5, lift: 5.4 },
      { dmg: 4.8, cost: 14.8, lift: 5.8 }, { dmg: 4.9, cost: 13.8, lift: 6.2 }),
  },
};

// ---------------------------------------------------------------------------
// Lost machines: five hand guns out of the south and the east. Either so old
// that nobody knows what they were for, or so new that they never had time to
// break. Built once by one person each, from parts (parts.js), paid in scrap,
// and made faster by the same person, or by any dealer.
//   base   the factory frame it is drawn from until it has its own model
//   act    what it does that no other gun does; Game asks lostGuns.js
//     seek   the round turns after whoever you last had in the sight
//     shove  no hole, a push: riders in a wide cone are thrown sideways
//     echo   whoever it hits is hit a second time, a moment later
//     turn   spores: they stop shooting at you and start on each other
//     well   opens a small heavy place that drags riders in and slows them
//     grow   foam that sticks, swells while they ride, slows them, and bursts
//     link   ties two riders together: what one of them feels, both feel
//     learn  every hit on the same rider hits harder than the one before
// ---------------------------------------------------------------------------
export const LOST = {
  second: { base: 'pistol', act: 'seek', damageType: 'kinetic', name: 'SECOND OPINION', town: 'lowwater', price: 640, more: [420, 640], color: '#ffd27a',
    does: 'Its bullets turn in the air and follow the last rider you had in your sight', blurb: 'A pistol that corrects your aim but fires more slowly than the standard one. It was found in a shipping container marked STATIONERY.',
    levels: [{ cd: 0.42, pellets: 1, spread: 0, dmg: 1.05, stun: 1.0, cost: 7.4 }, { cd: 0.37, pellets: 1, spread: 0, dmg: 1.15, stun: 1.1, cost: 7.1 }, { cd: 0.32, pellets: 1, spread: 0, dmg: 1.25, stun: 1.2, cost: 6.8 }] },
  hush: { base: 'scatter', act: 'shove', damageType: 'kinetic', name: 'QUIET PLEASE', town: 'noon', price: 760, more: [480, 720], color: '#e8dcc0',
    does: 'Throws everybody close in front of you to the sides, but does little damage', blurb: 'A horn that kept the birds away from the mirrors in Noon. It was so loud that it hurt people as well, so they switched it off.',
    levels: [{ cd: 1.5, pellets: 1, spread: 0, dmg: 0.45, stun: 0.5, range: 42, push: 7, cost: 17 }, { cd: 1.3, pellets: 1, spread: 0, dmg: 0.5, stun: 0.55, range: 48, push: 8, cost: 16 }, { cd: 1.1, pellets: 1, spread: 0, dmg: 0.55, stun: 0.6, range: 54, push: 9, cost: 15 }] },
  gardener: { base: 'thumper', act: 'turn', damageType: 'corrosive', name: 'THE GARDENER', town: 'mothercap', price: 960, more: [600, 880], color: '#d9b06a',
    does: 'Riders who breathe its spores stop shooting at you for a few seconds and shoot at each other', blurb: 'This launcher throws puffballs the size of a fist from the wood around Mothercap. They burst into a cloud, so fire it into a group.',
    levels: [{ cd: 1.9, pellets: 1, spread: 0.01, dmg: 0.6, stun: 0.3, turn: 5, blast: 5, cost: 24 }, { cd: 1.65, pellets: 1, spread: 0.008, dmg: 0.7, stun: 0.3, turn: 6.5, blast: 5.5, cost: 22 }, { cd: 1.4, pellets: 1, spread: 0.006, dmg: 0.8, stun: 0.35, turn: 8, blast: 6, cost: 20 }] },
  yesterday: { base: 'rail', act: 'echo', damageType: 'cryo', name: 'YESTERDAY', town: 'tomorrow', price: 1120, more: [700, 1040], color: '#9fd8ff',
    does: 'Every shot hits the same rider twice, the second time about a second later', blurb: 'This rail gun was kept in a sealed box. The label says NOT FOR SALE UNTIL, followed by a year that has not come yet.',
    levels: [{ cd: 1.25, pellets: 1, spread: 0, dmg: 1.75, stun: 1.3, echo: 1, late: 1.3, cost: 15.5 }, { cd: 1.08, pellets: 1, spread: 0, dmg: 2.1, stun: 1.4, echo: 1, late: 1.2, cost: 15.5 }, { cd: 0.94, pellets: 1, spread: 0, dmg: 2.5, stun: 1.5, echo: 1, late: 1.1, cost: 15.5 }] },
  heavy: { base: 'thumper', act: 'well', damageType: 'kinetic', name: 'HEAVY THOUGHT', town: 'gantry', price: 1400, more: [860, 1280], color: '#b48cff',
    does: 'Pulls all riders near the place you hit into the middle for about a second and a half', blurb: 'The lift in Gantry used to pull against a small, very heavy stone, and a piece of it is in this launcher. One shot takes nearly all of your charge.',
    levels: [{ cd: 2.6, pellets: 1, spread: 0.006, dmg: 0.9, stun: 0.4, blast: 11, hold: 1.5, cost: 33 }, { cd: 2.25, pellets: 1, spread: 0.005, dmg: 1.1, stun: 0.45, blast: 12, hold: 1.7, cost: 31 }, { cd: 1.9, pellets: 1, spread: 0.004, dmg: 1.3, stun: 0.5, blast: 13, hold: 1.9, cost: 29 }] },
  // bits mixed with polymers: out of the works below Mothercap
  growth: { base: 'thumper', act: 'grow', damageType: 'corrosive', name: 'GROWTH SPURT', town: 'monomer', price: 1640, more: [1000, 1480], color: '#f0e2c0',
    does: 'Its foam sticks to a rider, swells up and slows them down, and then it bursts', blurb: 'The foam in this launcher was meant to insulate houses. One teaspoon fills a room, and on a bike it grows to the size of a mattress.',
    levels: [{ cd: 1.7, pellets: 1, spread: 0.004, dmg: 1.7, stun: 0.9, grow: 2.6, drag: 0.24, blast: 5, cost: 26 }, { cd: 1.48, pellets: 1, spread: 0.003, dmg: 2.0, stun: 1.0, grow: 2.3, drag: 0.28, blast: 5.5, cost: 24.5 }, { cd: 1.28, pellets: 1, spread: 0.002, dmg: 2.35, stun: 1.1, grow: 2.0, drag: 0.32, blast: 6, cost: 23 }] },
  nerve: { base: 'rail', act: 'link', damageType: 'shock', name: 'SHARED NERVE', town: 'marrow', price: 1900, more: [1160, 1720], color: '#ff9d8a',
    does: 'Ties two riders together for a few seconds. When you hit one of them, the other takes most of the damage too', blurb: 'Two metres of living nerve with a plug at each end. It was made so that a doctor could feel a patient’s pain, but no doctor wanted to use it.',
    levels: [{ cd: 0.95, pellets: 1, spread: 0, dmg: 1.35, stun: 1.0, link: 5, share: 0.7, reach: 26, cost: 19 }, { cd: 0.84, pellets: 1, spread: 0, dmg: 1.55, stun: 1.1, link: 6.5, share: 0.8, reach: 30, cost: 18 }, { cd: 0.74, pellets: 1, spread: 0, dmg: 1.75, stun: 1.2, link: 8, share: 0.9, reach: 34, cost: 17 }] },
  learner: { base: 'smg', act: 'learn', damageType: 'kinetic', name: 'FAST LEARNER', town: 'bitomer', price: 2200, more: [1340, 1980], color: '#bfe9ff',
    does: 'Each hit on the same rider does more damage than the last. If you change to another rider, it starts again', blurb: 'A submachine gun that studies the rider you shoot at. It is weak at first, and after ten hits it is at its strongest.',
    levels: [{ cd: 0.15, pellets: 1, spread: 0.009, dmg: 0.5, stun: 0.4, learn: 0.16, most: 2.6, keep: 2.2, cost: 3.9 }, { cd: 0.14, pellets: 1, spread: 0.007, dmg: 0.54, stun: 0.45, learn: 0.18, most: 2.9, keep: 2.5, cost: 3.7 }, { cd: 0.13, pellets: 1, spread: 0.005, dmg: 0.58, stun: 0.5, learn: 0.2, most: 3.2, keep: 2.8, cost: 3.5 }] },
};
export const lostGunIn = (town) => Object.keys(LOST).find((id) => LOST[id].town === town) || null;
// All guns of one kind are the same level, so the next level is paid for once for each of them (n, copy.js)
export const lostGunPrice = (id, lvl, rpg, n = lvl ? gunCount(`gun:${id}`) || 1 : 1) => { const g = LOST[id], full = lvl ? g.more[lvl - 1] : g.price; return full == null ? null : Math.round(full * (rpg?.vouch?.[g.town] ? 0.75 : 1)) * n; };
// paid in scrap -> { arsenal, rpg }, or null
export function buyLostGun(id, rpg) {
  const a = loadArsenal(), lvl = a.owned[id] || 0, cost = lostGunPrice(id, lvl, rpg);
  if (cost == null || rpg.scrap < cost || (!lvl && missing(id, rpg).length)) return null;
  a.owned[id] = lvl + 1; if (!lvl) a.equipped = id;
  saveArsenal(a); return { arsenal: a, rpg: { ...rpg, scrap: rpg.scrap - cost } };
}
// everything that goes in the hand, whatever shelf it came off
export const handGun = (id) => WEAPONS[id] || UNIQUES[id] || LOST[id] || null;

// ---------------------------------------------------------------------------
// The second slot: a gun bolted to the bike that looks after itself. It turns
// to whatever is closest ahead and fires when its own cells are full, so it
// never drinks from the gun in your hand. Only ever sold in one settlement
// each; the levels, bought from the same person or from any dealer, shorten the
// wait and change nothing else. dmg is in rider hit points (a pistol round is 25), machine in
// the hit points of trucks, aircraft and towers.
// ---------------------------------------------------------------------------
export const BIKE_GUNS = {
  laser: { name: 'COAL EYE', what: 'Laser', town: 'ember', price: 360, more: [260, 420], cd: [5, 4, 3], dmg: 9, machine: 0.6, stun: 0.35, range: 80, color: '#ff5a34',
    does: 'A beam that hits at once and sets the rider ahead on fire', blurb: 'A laser made from the eye in a furnace door of the old steelworks. It fires more often than most.' },
  acid: { name: 'PICKLER', what: 'Acid', town: 'brine', price: 480, more: [320, 500], cd: [6, 4.8, 3.6], dmg: 12, machine: 0.8, stun: 0.3, range: 65, color: '#a8e63c',
    does: 'Its acid eats armour twice as fast as any other bike gun', blurb: 'A sprayer for the acid at the bottom of the salt pans in Brineworks.' },
  ice: { name: 'COLD STORAGE', what: 'Ice', town: 'gullport', price: 600, more: [400, 600], cd: [6, 4.8, 3.6], dmg: 10, machine: 0.5, stun: 0.3, range: 80, color: '#b9dcff',
    does: 'Its ice slows the rider ahead, and even more once their armour is gone', blurb: 'The freezer of a trawler, rebuilt so that it throws the ice it makes.' },
  shock: { name: 'BAD WEATHER', what: 'Lightning', town: 'verde', price: 760, more: [480, 720], cd: [7, 5.6, 4.2], dmg: 10, machine: 0.7, stun: 0.6, range: 60, color: '#5fd7ff',
    does: 'Its lightning jumps from the first rider to two more close beside them', blurb: 'The airliner on Isla Verde was struck by lightning for thirty years. This gun fires what it stored.' },
  plasma: { name: 'SMALL SUN', what: 'Plasma', town: 'gorge', price: 920, more: [580, 860], cd: [8, 6.4, 5], dmg: 30, machine: 1.5, stun: 0.8, range: 75, color: '#d58cff',
    does: 'Slow but strong. It also hurts riders close to the one it hits', blurb: 'A plasma cutter for rock from the mine in Gorge Camp, without its safety cage.' },
  // the south and the east
  bees: { name: 'TIN BEES', what: 'Bees', town: 'lowwater', price: 680, more: [440, 660], cd: [7, 5.6, 4.2], dmg: 5, n: 5, machine: 0.25, stun: 0.25, range: 75, color: '#ffc24a',
    does: 'Sends out five bees, which sting the nearest riders and fly back to you', blurb: 'A box of clockwork bees from the ship at Low Water. They were built to pollinate flowers when that was cheaper than real bees.' },
  mirror: { name: 'GOOD NEIGHBOUR', what: 'Mirror', town: 'noon', price: 800, more: [520, 780], cd: [5, 4, 3], dmg: 7, machine: 1.5, stun: 0.25, range: 70, color: '#fff2b8',
    does: 'Burns rockets, grenades and drones out of the air. When there are none, it dazzles the rider in front of you', blurb: 'One of the ten thousand mirrors in Noon. It broke away from the others and now follows people, because it wants to protect them.' },
  thread: { name: 'LONG HANDSHAKE', what: 'Thread', town: 'mothercap', price: 920, more: [600, 880], cd: [8, 6.4, 5], dmg: 4, hold: 2.2, machine: 0.3, stun: 0.2, range: 60, color: '#e8d2a0',
    does: 'A living thread takes hold of the rider ahead, slows them down and pulls you closer', blurb: 'The whole wood around Mothercap is one fungus, and this thread is one of its fingers. It lets go by itself after about two seconds.' },
  valet: { name: 'THE VALET', what: 'Signal', town: 'tomorrow', price: 1080, more: [680, 1020], cd: [9, 7.2, 5.6], dmg: 0, hold: 1.8, machine: 0.5, stun: 0, range: 65, color: '#7ff0d0',
    does: 'Makes the nearest bike ahead of you brake by itself. It does no damage', blurb: 'A box that sends the parking signal. Every machine built after a certain year still obeys it.' },
  above: { name: 'ASK ABOVE', what: 'Satellite', town: 'gantry', price: 1360, more: [840, 1240], cd: [11, 9, 7], dmg: 48, machine: 2.4, stun: 0.9, range: 95, blast: 5, color: '#cfe4ff',
    does: 'A satellite fires down at a rider ahead and hurts everybody near them. It cannot reach into tunnels', blurb: 'A radio to a satellite that was built to help people and has had nobody to talk to for sixty years. It is the strongest bike gun, and you wait longest for it.' },
  // bits mixed with polymers: out of the works below Mothercap
  spare: { name: 'SPARE ARM', what: 'Arm', town: 'monomer', price: 1600, more: [980, 1440], cd: [8, 6.4, 5], dmg: 36, machine: 1.6, stun: 0.9, range: 62, color: '#f2d9b8',
    does: 'Throws whatever it finds at the rider ahead. It also catches rockets and throws them back', blurb: 'An artificial arm, made for a miner who never came to collect it. It has practised with stones.' },
  cells: { name: 'WHITE CELLS', what: 'Cells', town: 'marrow', price: 1900, more: [1160, 1700], cd: [9, 7.2, 5.6], dmg: 14, bring: 0.8, machine: 0.6, stun: 0.25, range: 65, color: '#f4f0e6',
    does: 'They take armour off the rider ahead, bring it back and put most of it on you', blurb: 'The walls of Marrow send these cells out at night to collect metal for repairs. A few of them now live on your bike.' },
  cold: { name: 'COMMON COLD', what: 'Virus', town: 'bitomer', price: 2240, more: [1360, 2000], cd: [10, 8, 6.2], dmg: 5, sick: 4, spread: 7, jumps: 3, machine: 0.8, stun: 0.3, range: 80, color: '#9fe07a',
    does: 'The rider ahead catches a virus, shakes and slows down. It spreads to anybody who rides close to them', blurb: 'The oldest computer virus in the offices of Bitomer. Nobody removed it. It was passed on from one machine to the next.' },
};
export const bikeGunIn = (town) => Object.keys(BIKE_GUNS).find((id) => BIKE_GUNS[id].town === town) || null;
// what the next level costs from its seller (level 1 is the gun), null when there is none
export const bikeGunPrice = (id, lvl, rpg, n = lvl ? gunCount(`auto:${id}`) || 1 : 1) => { const g = BIKE_GUNS[id], full = lvl ? g.more[lvl - 1] : g.price; return full == null ? null : Math.round(full * (rpg?.vouch?.[g.town] ? 0.75 : 1)) * n; };
// paid in scrap -> { arsenal, rpg }, or null
export function buyBikeGun(id, rpg) {
  const a = loadArsenal(), lvl = a.mounts[id] || 0, cost = bikeGunPrice(id, lvl, rpg);
  if (cost == null || rpg.scrap < cost || (!lvl && missing(id, rpg).length)) return null; // the first one is built from parts you bring
  a.mounts[id] = lvl + 1; if (!lvl) a.mount = id; // a new one goes straight on
  saveArsenal(a); return { arsenal: a, rpg: { ...rpg, scrap: rpg.scrap - cost } };
}
// the one you begin a fight on foot with, remembered from then on
export function useBlow(id) { const a = loadArsenal(); if (!hasBlow(a, id) || a.blow === id) return null; a.blow = id; saveArsenal(a); return a; }
export function fitBikeGun(id) { const a = loadArsenal(); if (id && !a.mounts[id]) return null; a.mount = id || null; saveArsenal(a); return a; }
export const fittedBikeGun = (a = loadArsenal()) => (a.mounts?.[a.mount] && BIKE_GUNS[a.mount] ? { id: a.mount, lvl: Math.min(3, a.mounts[a.mount]) } : null);

// gear visuals and slot keys care about the frame, not the name on it
export const TINT = { kinetic: 0xffc23a, incendiary: 0xff5a1a, shock: 0x38c8ff, corrosive: 0x9be02a, cryo: 0x9db4ff }; // the colour a relic glows in, by what it does
export const gunModel = (id) => (LOST[id] || UNIQUES[id]?.own ? id : weaponBase(id)); // what it looks like: every relic and every lost gun has a model of its own
export function weaponBase(id) {
  return UNIQUES[id]?.base || LOST[id]?.base || id;
}

export function upgradeCost(id, lvl) {
  // lvl is the CURRENT level (1-based); cost to reach lvl+1
  const base = Math.max(150, WEAPONS[id].price);
  return Math.round(base * (0.55 + 0.35 * lvl));
}

const KEY = 'motomad-arsenal';

// owned, mounts: id -> level, the same for every one of that kind. extra: 'gun:second' or
// 'auto:laser' -> how many more than one (career.js)
// spare: the guns out of the factory you took from people in fights, once you have one of your own. id -> the level of each, the best
// first. They are for your riders and for barter, and they have nothing to do with yours: what you pay to improve your own does not count
// them, and each of them gets better by itself. Everywhere else one of them is called 'spare:smg'
const DEFAULTS = { owned: { pistol: 1 }, equipped: 'pistol', mounts: {}, mount: null, extra: {}, spare: {}, melee: {}, found: {}, blow: null };
// Where there are guns out of the factory, by area (regions.js): from FROM on people on the road carry one, and dealers have it one area before that.
// The pistol is everywhere
export const FROM = { smg: 2, scatter: 3, rail: 4, thumper: 5 };
export const soldFrom = (id) => Math.max(1, (FROM[id] || 1) - 1), sells = (town, id) => areaOf(town) >= soldFrom(id), firstSold = (id) => Object.keys(AREA).filter((t) => AREA[t] === soldFrom(id)); // firstSold: the nearest towns that have it
export const isSpare = (id) => typeof id === 'string' && id.startsWith('spare:') && !!WEAPONS[id.slice(6)];
export const sparesOf = (id, a = loadArsenal()) => a.spare?.[id.replace(/^spare:/, '')] || [];
export const withSpares = (a, id, levels) => { const x = id.replace(/^spare:/, ''), spare = { ...a.spare, [x]: [...levels].sort((p, q) => q - p).slice(0, 99) }; if (!levels.length) delete spare[x]; return { ...a, spare }; };
const cleanSpares = (raw) => Object.fromEntries(Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).filter(([id, l]) => WEAPONS[id] && Array.isArray(l)).map(([id, l]) => [id, l.filter((n) => Number.isInteger(n) && n >= 1 && n <= 3).sort((p, q) => q - p).slice(0, 99)]).filter(([, l]) => l.length));
export const gunCount = (key, a = loadArsenal()) => { const [kind, id] = key.split(':'); return (kind === 'auto' ? a.mounts : kind === 'melee' ? a.melee : a.owned)?.[id] ? 1 + (a.extra?.[key] || 0) : 0; };
const canBeMany = (a) => (key) => { const [kind, id] = key.split(':'); return kind === 'auto' ? !!(BIKE_GUNS[id] && a.mounts[id]) : kind === 'gun' && !!((LOST[id] || UNIQUES[id] || WEAPONS[id]?.price) && a.owned[id]); };

export function loadArsenal() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const a = JSON.parse(raw);
      const q = { ...DEFAULTS, ...a, owned: { ...DEFAULTS.owned, ...(a.owned || {}) }, mounts: { ...(a.mounts || {}) } };
      const melee = clean(a.melee); return { ...q, melee, found: cleanFound(a.found, melee), blow: typeof a.blow === 'string' ? a.blow : null, extra: extras(a.extra, canBeMany(q)), spare: cleanSpares(a.spare) };
    }
  } catch { /* fresh rider */ }
  return { ...DEFAULTS, owned: { ...DEFAULTS.owned }, mounts: {}, extra: {}, spare: {}, melee: {}, found: {} };
}

export function saveArsenal(a) {
  try {
    localStorage.setItem(KEY, JSON.stringify(a));
  } catch { /* private mode */ }
}

// what the next level of a factory gun costs in scrap (level 1 is the gun), null when there
// is none. The same in every town and for everybody: friends pay the factory's price too
export const factoryPrice = (id, lvl, n = lvl ? gunCount(`gun:${id}`) || 1 : 1) => (!WEAPONS[id] || lvl >= WEAPONS[id].levels.length ? null : lvl ? upgradeCost(id, lvl) * n : WEAPONS[id].price || null);
// The next level of anything that shoots, in your hand or on the bike: 'gun:rail', 'auto:laser'. Every dealer does all of them, for
// the full price; with rpg it is what whoever built it asks, who does it for less for friends. null when there is none
export function betterPrice(key, lvl, n = 1, rpg = null) {
  const [kind, id] = key.split(':'); if (!(lvl >= 1) || lvl >= 3) return null;
  if (kind === 'melee') return meleePrice(id, lvl); return kind === 'auto' ? (BIKE_GUNS[id] ? bikeGunPrice(id, lvl, rpg, n) : null) : WEAPONS[id] ? factoryPrice(id, lvl, n) : LOST[id] ? lostGunPrice(id, lvl, rpg, n) : UNIQUES[id] ? UNIQUES[id].more[lvl - 1] * n : null;
}
// paid in scrap -> { arsenal, rpg }, or null
export function buyGun(id, rpg) {
  const a = loadArsenal(), lvl = a.owned[id] || 0, cost = factoryPrice(id, lvl); if (cost == null || !(rpg.scrap >= cost)) return null;
  a.owned[id] = lvl + 1; if (!lvl) a.equipped = id; // buying a gun holsters it ready
  saveArsenal(a); return { arsenal: a, rpg: { ...rpg, scrap: rpg.scrap - cost }, cost };
}

export function equipWeapon(id) {
  const a = loadArsenal();
  if (!a.owned[id]) return null;
  a.equipped = id;
  saveArsenal(a);
  return a;
}

// resolved stats for the equipped weapon (what Game consumes)
export function getEquippedWeapon() {
  const a = loadArsenal();
  const id = a.owned[a.equipped] && handGun(a.equipped) ? a.equipped : 'pistol';
  return gunAt(id, a.owned[id] || 1);
}

// a level as it stands in a save, whatever has happened to it
export const lvlOf = (l) => Math.min(3, Math.max(1, Math.round(+l) || 1));
// any of them, at any mark
export function gunAt(id, mark = 1) {
  const u = UNIQUES[id], lvl = lvlOf(mark);
  if (u) {
    return {
      id, lvl, unique: true, base: u.base, name: u.name,
      damageType: u.damageType, special: u.special || null, ...u.levels[lvl - 1],
    };
  }
  const g = LOST[id];
  if (g) { return { id, lvl, lost: true, base: g.base, act: g.act, name: g.name, damageType: g.damageType, special: null, color: g.color, ...g.levels[lvl - 1] }; }
  return {
    id, lvl, base: id, name: WEAPONS[id].name, damageType: 'kinetic',
    special: null, ...WEAPONS[id].levels[lvl - 1],
  };
}
