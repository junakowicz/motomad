import { BIKES, DONE, EDGE, getBike, sharpen, surfaceMods } from './bikes.js';
import { ON_BIKE, UPGRADES, applyUpgrades, loadCareer, ownedBikes, topOf, upgradesOn } from './career.js';

// ---------------------------------------------------------------------------
// How hard each part of the wasteland is, 1 to 6. It grows from Ember Flat and
// the west over the north-west and the middle to the east, and is at its worst
// in the far south. A road is as hard as the town you ride towards.
// Nothing keeps you out of anywhere: you can go too early, and you will lose.
//
//   - Out here the rivals ride what is sold around the town they live in, as fast as
//     such a bike really is. It is never less because you have less: who comes too early
//     loses. In the other kinds of race they have about what you have (packSpec in
//     bikes.js), because there is no map to be early or late on.
//   - That is how it stays until you own something better. Then the better half of them
//     come with a bike as good as your best one (outgrown, below), and the bikes you see
//     under them are all of those that are sold in the same area as yours. So you meet
//     the new ones area by area, and from then on they are everywhere. The other half
//     still have what belongs on this road. Guns and armour: roadguns.js.
//   - What you see under them is a bike that gets there with some work on its engine.
//   - ride: an ordinary job, or none. Bikes as they are sold, so somebody who has won
//     the roads of the area before can earn something here.
//     road: whoever wins it gets something for good (isHard). Everybody has been to
//     the mechanic for it.
//   - Your perks and the parts you have bolted on find their way to them as well
//     (keepup.js).
// ---------------------------------------------------------------------------
export const AREA = {
  ember: 1, brine: 1, gullport: 1,
  pinehollow: 2, highcliff: 2,
  verde: 3, gorge: 3, lastlight: 3,
  kampong: 4, neon: 4, oracle: 4, noon: 4,
  lowwater: 5, gantry: 5, mothercap: 5, tomorrow: 5,
  monomer: 6, marrow: 6, bitomer: 6,
};
export const areaOf = (town) => AREA[town] || 1;
export const AREAS = 6;

// town: [the machine on ordinary rides, the machine for a road, how much work it has had]
const FIELD = {
  ember: ['mx250', 'senior', 5], brine: ['mx250', 'bob', 2], gullport: ['senior', 'fat', 1],
  pinehollow: ['rat', 'board', 2], highcliff: ['bob', 'saint', 2],
  verde: ['board', 'saint', 4], gorge: ['saint', 'gp500', 2], lastlight: ['gp500', 'regent', 2],
  kampong: ['regent', 'akira', 3], neon: ['akira', 'volt', 3], oracle: ['volt', 'fever', 2], noon: ['volt', 'volt', 5],
  lowwater: ['volt', 'fever', 3], gantry: ['fever', 'fever', 4], mothercap: ['fever', 'fever', 4], tomorrow: ['milk', 'milk', 4],
  monomer: ['milk', 'tissue', 4], marrow: ['tissue', 'nature', 4], bitomer: ['nature', 'ten', 4],
};

// a race that wins or loses something for good: a road, a banner, a town of yours
export const isHard = (c) => !!(c?.claim || c?.defend || c?.team || c?.banner);

// what they ride towards this town -> { bike, lvl }
export function fieldAt(town, hard = false) { const [ride, road, lvl] = FIELD[town] || FIELD.ember; return hard ? { bike: getBike(road), lvl } : { bike: getBike(ride), lvl: 0 }; }
const done = (n) => Object.fromEntries(ON_BIKE.map((k) => [k, Math.min(n, topOf(k))]));
// def: the road, if it matters. They know where they are going: on dirt they have put on tyres for it, or the first bike, which is at home there, would win what it never should
const KNOBS = [0, 0.85, 0.5, 0.35, 0.35, 0.35, 0.35]; // by area, for a race for a road: how much of a dirt bike theirs is then at least. In the west half of the roads are dirt. On ordinary jobs half of that
export function rivalBike(town, hard = false, def = null) { const { bike, lvl } = fieldAt(town, hard), b = applyUpgrades(bike, done(lvl)); if (def?.surface === 'dirt') b.soil = Math.max(b.soil ?? 0, KNOBS[areaOf(town)] * (hard ? 1 : 0.5)); return b; }

// ---- what you see them on ----------------------------------------------------------
// Bikes that are for sale in this area or the one before it, and that can go that fast.
const NEAR = 1.06; // a bike straight out of the shop may be this much faster than the field
export function ridesAt(town, hard = false) {
  const area = areaOf(town), v = rivalBike(town, hard).topSpeed, fits = (b, most) => b.topSpeed <= v * NEAR && b.topSpeed * DONE.topSpeed >= v * most;
  const l = BIKES.filter((b) => { const a = b.town ? areaOf(b.town) : 1; return a <= area && a >= area - 1 && fits(b, 0.99); }); return l.length ? l : [fieldAt(town, hard).bike];
}
// whoever owns one of those rides it. The others take one of the rest, always the same one on the way to the same town
export function rideFor(own, n, town, hard = false) {
  const l = ridesAt(town, hard); return l.includes(own) ? own : l[dice(n, town) % l.length];
}
const dice = (n, town) => { let h = n * 7 + 3; for (const c of town) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const work = (v, b) => Math.min(topOf('engine'), Math.max(0, Math.round((v / b.topSpeed - 1) / UPGRADES.engine.gives.topSpeed))); // the engine it takes to go that fast on this one
export const workOf = (b, town, hard = false) => work(rivalBike(town, hard).topSpeed, b);

// ---- when you have outgrown a road -----------------------------------------------------
// It goes by the best machine you own for this road, with all the work on it, and not by the one you ride:
// nobody makes them slower by coming on a worse one.
const soldAt = (b) => (b.town ? areaOf(b.town) : 1);
// all the bikes that are sold in the same area as this one. Where that is the only one, those of the area before as well, or half the field would be on the same bike
export const groupOf = (b) => { const a = soldAt(b), l = BIKES.filter((q) => soldAt(q) === a); return l.length > 1 ? l : BIKES.filter((q) => soldAt(q) === a || soldAt(q) === a - 1); };
export const bestOf = (def = PLAIN, c = loadCareer()) => ownedBikes(c).map((b) => applyUpgrades(b, upgradesOn(b.id, c))).reduce((a, b) => (!a || slower(b, a, def) < 0 ? b : a), null);
// null for as long as what belongs on this road is as fast as that. Otherwise { best, rides }: what the better half of them have.
// Two bikes of the same area can be 18 seconds apart. So a better one than yours is a little faster under them, as much as
// a good rider makes up (CLOSE), and a worse one has had enough work to keep up with you
export function outgrown(town, hard = false, def = PLAIN, c = loadCareer()) {
  const best = bestOf(def, c); if (!best || slower(best, rivalBike(town, hard, def), def) >= 0) return null;
  const ahead = (b) => Math.min(EDGE, Math.max(0, (1 + slower(b, best, def)) ** (-1 / 0.64) - 1)); // the 0.64 are the two powers in slower()
  return { best, rides: groupOf(best).map((b) => { const spec = sharpen(best, 1 + (hard ? EDGE : ahead(b))); return { bike: b, spec, engine: work(spec.topSpeed, b) }; }) };
}
// which of them those are, as places in the list: the better half, and everybody if there are only a few or if the job is about them. mark: the one you are after
export function leaders(cast, kind = null, mark = -1, dirt = false) {
  const foes = cast.map((c, k) => [c, k]).filter(([c]) => c?.side === 'foe'), pace = ([c]) => c.style.pace + (dirt ? c.style.dirt || 0 : 0);
  if (allLead(kind, foes.length)) return new Set(foes.map(([, k]) => k));
  return new Set([...foes.sort((a, b) => pace(a) - pace(b)).slice(0, Math.ceil(foes.length / 2)).map(([, k]) => k), ...(mark >= 0 ? [mark] : [])]);
}
export const allLead = (kind, n = 12) => n <= 5 || ['purge', 'duel', 'escort'].includes(kind);
// one of those: the bike they own if it is among them, or always the same one of the others
export const frontRide = (up, own, n, town) => up.rides.find((r) => r.bike.id === own?.id) || up.rides[dice(n, town) % up.rides.length];

// ---- what it is worth ----------------------------------------------------------------
const PAYS = [0, 1, 1.3, 1.7, 2.1, 2.6, 3];
// shoot: a job that somebody on any bike can do. It pays a third of what the others get on top, or the best way to earn would be to come last in the south
export const payIn = (town, shoot = false) => 1 + (PAYS[areaOf(town)] - 1) * (shoot ? 1 / 3 : 1);

// ---- how you would do --------------------------------------------------------------
// How much longer a road takes on bike b than on bike f: 0.15 is 15 % slower. What clean rides on four roads
// and thirteen bikes came to: top speed is worth about half of itself, pull an eighth, and the rest next to nothing
export function slower(b, f, def) { const m = surfaceMods(def, b), y = surfaceMods(def, f), part = (k) => (f[k] * y[k]) / (b[k] * m[k]); return part('topSpeed') ** 0.52 * part('accel') ** 0.12 - 1; }
// seconds a clean ride takes on the bike everybody starts with. Ridden and timed, both ways are about the same
const TAKES = { isla: 188, cliffs: 155, canyon: 162, saltpan: 145, dunecoast: 157, riviera: 170, valley: 179, neo: 225, corniche: 181, mojave: 150, kampong: 136, firebreak: 144, mangrove: 188, quarry: 171, seacliffs: 158, ascent: 170, mirrors: 187, launch: 185, canal: 164, sporewood: 165, model: 175, drip: 159, spine: 186, pulse: 181, skin: 179, draft: 182, pipe: 162 };
// how many seconds sooner (less than 0) or later than the field b is home on this road, if nobody makes a mistake
export function behindField(b, town, hard, def, f = rivalBike(town, hard, def)) { const s = BIKES[0], t = (TAKES[def.id] || 165) / (1 + slower(s, s, def)); return t * (1 + slower(b, s, def)) - t * (1 + slower(f, s, def)); }
// the same, against the fastest who will really be there. up: outgrown()
export const behindThem = (b, town, hard, def, up = outgrown(town, hard, def)) => behindField(b, town, hard, def, up ? up.best : undefined);
export const PLAIN = { id: '', bikeMods: { sport: { grip: 1, topSpeed: 1, accel: 1 }, cross: { grip: 1, topSpeed: 1, accel: 1 } } }; // no road in particular
export const CLOSE = 3; // seconds that a good rider makes up. Further behind than that, a bike is too slow
