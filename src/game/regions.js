import { BIKES, getBike, surfaceMods } from './bikes.js';
import { ON_BIKE, applyUpgrades, loadCareer, ownedBikes, topOf, upgradesOn } from './career.js';

// ---------------------------------------------------------------------------
// How hard each part of the wasteland is, 1 to 6. It grows from Ember Flat and
// the west over the north-west and the middle to the east, and is at its worst
// in the far south. A road is as hard as the town you ride towards.
// Nothing keeps you out of anywhere: you can go too early, and you will lose.
//
//   - Out here the rivals ride what is sold around the town they live in, and the bike you
//     see under them is the one they have: its own engine, tyres and brakes, with none to five
//     of the upgrades you can buy for it yourself. Nothing else makes it faster or slower.
//     It is never less because you have less: who comes too early loses. In the other kinds of race they have about what you have (packSpec in
//     bikes.js), because there is no map to be early or late on.
//   - That is how it stays until you own something better. Then the better half of them
//     come with a bike as good as your best one (outgrown, below), one of those that are
//     sold in the same area as yours. So you meet the new ones area by area, and from
//     then on they are everywhere. The other half still have what belongs on this road.
//     Guns and armour: roadguns.js.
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

// How strong they are on the way to a town: as strong as this bike. town: [on ordinary rides, in a race for a road, with how much work on it]
const FIELD = {
  ember: ['mx250', 'bob', 3], brine: ['mx250', 'bob', 3], gullport: ['senior', 'fat', 2],
  pinehollow: ['rat', 'board', 3], highcliff: ['bob', 'saint', 3],
  verde: ['board', 'saint', 5], gorge: ['saint', 'gp500', 3], lastlight: ['gp500', 'regent', 3],
  kampong: ['regent', 'akira', 4], neon: ['akira', 'volt', 4], oracle: ['volt', 'fever', 3], noon: ['volt', 'fever', 4],
  lowwater: ['volt', 'fever', 4], gantry: ['fever', 'fever', 5], mothercap: ['fever', 'fever', 5], tomorrow: ['milk', 'milk', 5],
  monomer: ['milk', 'tissue', 5], marrow: ['tissue', 'nature', 5], bitomer: ['nature', 'ten', 5],
};

// a race that wins or loses something for good: a road, a banner, a town of yours
export const isHard = (c) => !!(c?.claim || c?.defend || c?.team || c?.banner);

const done = (n) => Object.fromEntries(ON_BIKE.map((k) => [k, Math.min(n, topOf(k))])), on = (b, n) => applyUpgrades(b, done(n)), MOST = topOf('engine');
// The measure, and nobody rides it: what the ones who will be there are chosen by. On dirt it is a bike that is at home there,
// or the first bike, which is, would win what it never should. They come on real ones that are as quick as that (ridesAt).
const SOIL = [0, 0.85, 0.5, 0.35, 0.35, 0.35, 0.35]; // by area, for a race for a road. In the west half of the roads are dirt. On ordinary jobs half of that
export function rivalBike(town, hard = false, def = null) { const [ride, road, lvl] = FIELD[town] || FIELD.ember, b = on(getBike(hard ? road : ride), hard ? lvl : 0); if (def?.surface === 'dirt') b.soil = Math.max(b.soil ?? 0, SOIL[areaOf(town)] * (hard ? 1 : 0.5)); return b; }

// ---- what they ride ----------------------------------------------------------------
// Bikes that are for sale in this area or the one before it, and for a dirt road any older one that is good at it. Each has just as
// much work on it as makes it as quick there as the measure. -> [{ bike, lvl, spec, off }], off: how much slower that is (less than 0: quicker)
const SAME = 0.013, JOB = 0.007, MORE = 0.04; // a second and a half on a road of two minutes; on an ordinary job the good riders are never more than one quicker, or somebody new could not do any; what the worse half may be quicker, on a bike that is fast as it is sold
const fits = (b, rod, def) => { let best = null; for (let n = 0; n <= MOST; n++) { const spec = on(b, n), off = slower(spec, rod, def); if (!best || Math.abs(off) < Math.abs(best.off)) best = { bike: b, lvl: n, spec, off }; } return best; };
const known = new Map();
export function ridesAt(town, hard = false, def = PLAIN) {
  const key = `${town} ${hard} ${def.id}`; if (known.has(key)) return known.get(key);
  const area = areaOf(town), rod = rivalBike(town, hard, def), dirt = def.surface === 'dirt', all = BIKES.filter((b) => soldAt(b) <= area && (dirt || soldAt(b) >= area - 1)).map((b) => fits(b, rod, def));
  let l = all.filter((r) => r.off <= SAME && r.off >= -MORE); if (!l.some((r) => r.off >= -SAME)) l = [...l, all.reduce((a, r) => (Math.abs(r.off) < Math.abs(a.off) ? r : a))]; l = [...new Set(l)];
  known.set(key, l); return l;
}
const even = (l, hard) => { const q = l.filter((r) => r.off >= -(hard ? SAME : JOB)); return q.length ? q : [l.reduce((a, r) => (Math.abs(r.off) < Math.abs(a.off) ? r : a))]; };
// the quickest of those the good riders have: what you have to beat there
export const fieldAt = (town, hard = false, def = PLAIN) => even(ridesAt(town, hard, def), hard).reduce((a, r) => (r.off < a.off ? r : a));
// Whoever owns one of those rides it. The others take one of the rest, always the same one on the way to the same town.
// back: one of the worse riders, who may have bought more bike than they can ride
export function rideFor(own, n, town, hard = false, def = PLAIN, back = false) {
  const all = ridesAt(town, hard, def), l = back ? all : even(all, hard); return l.find((r) => r.bike === own) || l[dice(n, town) % l.length];
}
// somebody who comes on this very bike, whatever belongs there: with as much work on it as brings it closest
export const workedOn = (b, town, hard = false, def = PLAIN) => fits(b, rivalBike(town, hard, def), def);
const dice = (n, town) => { let h = n * 7 + 3; for (const c of town) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

// ---- when you have outgrown a road -----------------------------------------------------
// It goes by the best machine you own for this road, with all the work on it, and not by the one you ride:
// nobody makes them slower by coming on a worse one.
const soldAt = (b) => (b.town ? areaOf(b.town) : 1);
// all the bikes that are sold in the same area as this one. Where that is the only one, those of the area before as well, or half the field would be on the same bike
export const groupOf = (b) => { const a = soldAt(b), l = BIKES.filter((q) => soldAt(q) === a); return l.length > 1 ? l : BIKES.filter((q) => soldAt(q) === a || soldAt(q) === a - 1); };
export const bestOf = (def = PLAIN, c = loadCareer()) => ownedBikes(c).map((b) => applyUpgrades(b, upgradesOn(b.id, c))).reduce((a, b) => (!a || slower(b, a, def) < 0 ? b : a), null);
// null for as long as what belongs on this road is as fast as that. Otherwise { best, rides }: what the better half of them have, all of it real:
// any of those bikes, with just enough work on it to be as quick as your best one, and in a race for a road a second or two quicker if it can be.
//   - One that is not as quick with everything on it comes as good as it gets, and the best of them do not ride it (back).
//   - One that leaves yours behind as it comes out of the shop (FAR) stays away until yours has had more work.
const LITTLE = 0.002, FAR = 0.04;
export function outgrown(town, hard = false, def = PLAIN, c = loadCareer()) {
  const best = bestOf(def, c); if (!best || slower(best, fieldAt(town, hard, def).spec, def) >= 0) return null;
  const want = hard ? -0.012 : LITTLE, rides = groupOf(best).map((b) => { let r = null; for (let n = 0; n <= MOST; n++) { const spec = on(b, n), off = slower(spec, best, def); r = { bike: b, lvl: n, spec, off, back: off > LITTLE }; if (off <= want) break; } return r; });
  return { best, rides: rides.filter((r) => r.off >= -FAR) };
}
// the ones against you, as places in the list, the best rider first
export const ranked = (cast, dirt = false) => { const pace = (c) => c.style.pace + (dirt ? c.style.dirt || 0 : 0); return cast.map((c, k) => [c, k]).filter(([c]) => c?.side === 'foe').sort((a, b) => pace(a[0]) - pace(b[0])).map(([, k]) => k); };
// which of them have that, in the same order: the better half, and everybody if there are only a few or if the job is about them. mark: the one you are after
export function leaders(cast, kind = null, mark = -1, dirt = false) {
  const all = ranked(cast, dirt);
  return new Set([...(mark >= 0 ? [mark] : []), ...(allLead(kind, all.length) ? all : all.slice(0, Math.ceil(all.length / 2)))]);
}
export const allLead = (kind, n = 12) => n <= 5 || ['purge', 'duel', 'escort'].includes(kind);
// one of those: the bike they own if it is among them, or always the same one of the others. rank: 0 is the best of them. The first half have one that is as quick as yours
export function frontRide(up, own, n, town, rank = 0, of = 1) { const l = up.rides.filter((r) => !r.back || rank >= of / 2); return l.find((r) => r.bike.id === own?.id) || l[dice(n, town) % l.length]; }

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
export function behindField(b, town, hard, def, f = fieldAt(town, hard, def).spec) { const s = BIKES[0], t = (TAKES[def.id] || 165) / (1 + slower(s, s, def)); return t * (1 + slower(b, s, def)) - t * (1 + slower(f, s, def)); }
// the same, against the fastest who will really be there. up: outgrown()
export const behindThem = (b, town, hard, def, up = outgrown(town, hard, def)) => behindField(b, town, hard, def, up ? up.best : undefined);
export const PLAIN = { id: '', bikeMods: { sport: { grip: 1, topSpeed: 1, accel: 1 }, cross: { grip: 1, topSpeed: 1, accel: 1 } } }; // no road in particular
export const CLOSE = 3; // seconds that a good rider makes up. Further behind than that, a bike is too slow
