// ---------------------------------------------------------------------------
// The copy machine in Tomorrow: Bitomer grown around a parts printer. You put in
// a machine or a gun of your own and it makes another one, so that your riders can
// be on the same thing as you (faction.js, share). It asks what the first one cost
// altogether, up to the level it has now, and 3 % on top; friends of the town pay
// the same, and no parts are needed. Whatever came out of the garage for points is
// copied for points.
//
// How many there are is kept next to what you own: career.extra and arsenal.extra
// (career.js, weapons.js). All guns of a kind are one level, so a better one costs
// the next level once for each. A copied machine is as it came out of the factory:
// the engine, tyres and brakes you paid for are bolted to yours.
//
// It never earns anything: nobody pays more than 40 % for a thing (barter.js).
// ---------------------------------------------------------------------------
import { bikeCount, loadCareer, saveCareer } from './career.js';
import { BIKES, getBike } from './bikes.js';
import { BIKE_GUNS, LOST, UNIQUES, WEAPONS, gunCount, handGun, loadArsenal, saveArsenal, upgradeCost } from './weapons.js';
import { listPrice } from './barter.js';
import { SLOTS, share } from './faction.js';

export const COPIER = { id: 'copier', town: 'tomorrow', name: 'COPY MACHINE', role: 'makes another one of what you have' };
export const MOST = 1 + SLOTS.length; // one for you and one for every rider you can have
const NUMBER = ['none', 'one', 'two', 'three', 'four', 'five', 'six'];
export const inWords = (n) => NUMBER[n] || String(n);

const split = (key) => key.split(':');
const paid = (id, lvl) => { let sum = WEAPONS[id].price; for (let l = 1; l < lvl; l++) sum += upgradeCost(id, l); return sum; }; // what a gun from the garage cost so far, in points
export const inPoints = (key) => { const [kind, id] = split(key); return kind === 'gun' && !!WEAPONS[id]; };
export function copyPrice(key, lvl = 1) { const [kind, id] = split(key); return Math.ceil(((kind === 'gun' && WEAPONS[id] ? paid(id, lvl) : listPrice(key, lvl)) * 103) / 100); }

// why it hands a thing back, or null
function refuses(key, n) {
  const [kind, id] = split(key);
  if (kind === 'gun' && UNIQUES[id]) return { lock: 'ONE OF A KIND', why: 'Somebody made this by hand, once, and never wrote down how. The machine cannot read it and gives it back.' };
  if (kind === 'bike' && !getBike(id).price) return { lock: 'HAS NO PRICE', why: 'Everybody starts on one of these, so nobody ever put a price on it. No price, no copy.' };
  if (kind === 'gun' && !WEAPONS[id]?.price && !LOST[id]) return { lock: 'HAS NO PRICE', why: 'Everybody carries one of these already, your riders too.' };
  if (n >= MOST) return { lock: `YOU HAVE ${inWords(n).toUpperCase()}`, why: `That is one for you and one for each of the ${inWords(SLOTS.length)} riders you can have. Nobody is left to use another.` };
  return null;
}

// everything of yours that could go in, as rows:
//   { key, kind: bike | gun | auto, id, name, lvl, n, cost, points, lock, why, you, crew, short, free }
// what you use yourself comes first, then the dearest; what it refuses comes last
export function copies(rpg, ctx) {
  const { career, arsenal: a } = ctx, rows = [], add = (kind, id, name, lvl) => {
    const key = `${kind}:${id}`, use = share(rpg, kind === 'auto' ? 'mount' : kind, id, ctx), no = refuses(key, use.n), top = kind === 'bike' ? 1 : lvl;
    rows.push({ key, kind, id, name, lvl, ...use, cost: no && !(use.n >= MOST) ? 0 : copyPrice(key, top), points: inPoints(key), ...no });
  };
  for (const b of BIKES) if (career.bikes.includes(b.id)) add('bike', b.id, b.name, 0);
  for (const id of Object.keys(a.owned)) if (a.owned[id] && handGun(id)) add('gun', id, handGun(id).name, UNIQUES[id] ? 0 : Math.min(3, a.owned[id]));
  for (const id of Object.keys(a.mounts)) if (a.mounts[id] && BIKE_GUNS[id]) add('auto', id, BIKE_GUNS[id].name, Math.min(3, a.mounts[id]));
  const kinds = ['bike', 'gun', 'auto']; return rows.sort((x, y) => kinds.indexOf(x.kind) - kinds.indexOf(y.kind) || !!x.lock - !!y.lock || y.you - x.you || y.points - x.points || y.cost - x.cost);
}

// one more of it, paid for and saved -> { rpg, career, arsenal, key, n, cost }, or null
export function makeCopy(key, rpg) {
  const career = loadCareer(), arsenal = loadArsenal(), [kind, id] = split(key), n = kind === 'bike' ? bikeCount(id, career) : gunCount(key, arsenal);
  if (!n || (kind === 'gun' && !handGun(id)) || (kind === 'auto' && !BIKE_GUNS[id]) || refuses(key, n)) return null;
  const cost = copyPrice(key, kind === 'bike' ? 1 : Math.min(3, (kind === 'auto' ? arsenal.mounts : arsenal.owned)[id])), points = inPoints(key); if (!(cost > 0) || (points ? career.points : rpg.scrap) < cost) return null;
  if (points) career.points -= cost; if (kind === 'bike') career.extra = { ...career.extra, [id]: n }; else arsenal.extra = { ...arsenal.extra, [key]: n }; // n there were, so n on top of the first
  saveCareer(career); saveArsenal(arsenal);
  return { rpg: points ? rpg : { ...rpg, scrap: rpg.scrap - cost }, career, arsenal, key, n: n + 1, cost };
}
