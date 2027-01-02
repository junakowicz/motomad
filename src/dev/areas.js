import { BIKES, getBike } from '../game/bikes.js';
import { applyUpgrades } from '../game/career.js';
import { AREA, AREAS, areaOf, behindField, payIn, ridesAt } from '../game/regions.js';
import { MARK, armsOf, lasts, meanBlow, past, waitIn } from '../game/roadguns.js';
import { ROADS, SETTLEMENTS } from '../game/rpg.js';
import { TRACKS } from '../game/tracks.js';
import { ITEMS, STATS } from '../game/rack.js';
import { WEAPONS, BIKE_GUNS, soldFrom } from '../game/weapons.js';
import { homeSide } from '../game/brawl/home.js';

// What the tab Areas shows. Nothing is written down here: all of it comes from the same places the game takes it from,
// so when a price, a bike or a town changes, the page does too.
const all = (n) => ({ engine: n, tires: n, brakes: n }), fit = (id, n) => applyUpgrades(getBike(id), all(n));
export const townsOf = (a) => Object.keys(AREA).filter((t) => AREA[t] === a);
const into = (t) => ROADS.filter((r) => r.a === t || r.b === t).map((r) => TRACKS.find((d) => d.id === r.trackId)); // the roads that end there
const plateOf = (q) => Math.max(0, STATS[q.id]?.plate || 0), firstIn = (q) => Math.min(...q.towns.map(areaOf));
export const kitOf = (a) => { const { armorMax, hpMax } = homeSide(a).you; return { armour: armorMax, life: hpMax }; }; // what somebody who belongs there has on, the same as in the fights on foot

// the first bike, by price, that keeps up on this road, with as little work on it as possible
function winner(t, d) { for (const b of BIKES) for (let l = 0; l <= 5; l++) if (behindField(fit(b.id, l), t, true, d) <= 2) return { b, l }; return null; }
export function road(t) { // one town: every road into it
  return into(t).map((d) => ({ d, late: behindField(fit('bob', 0), t, true, d), win: winner(t, d) }));
}
const span = (l) => [Math.min(...l), Math.max(...l)];
export function area(a) {
  const towns = townsOf(a), roads = towns.flatMap(road), wins = roads.map((r) => r.win).filter(Boolean), by = [...new Set(wins.map((w) => w.b))].sort((x, y) => BIKES.indexOf(x) - BIKES.indexOf(y)), fresh = ITEMS.filter((q) => q.towns.length && firstIn(q) === a);
  const sold = ITEMS.filter((q) => q.towns.length && firstIn(q) <= a), best = (slot) => Math.max(0, ...sold.filter((q) => q.slot === slot).map(plateOf));
  return {
    a, towns: towns.map((t) => SETTLEMENTS[t].name), ids: towns, rides: [...new Set(towns.flatMap((t) => ridesAt(t, true).map((r) => r.bike)))].sort((x, y) => BIKES.indexOf(x) - BIKES.indexOf(y)), late: span(roads.map((r) => Math.round(r.late))), win: [...new Set([by[0], by.at(-1)])], work: span(wins.map((w) => w.l)),
    guns: armsOf(a).map((g) => WEAPONS[g].name), mark: MARK[a], blow: Math.round(meanBlow(a)), wait: waitIn(a), pay: payIn(towns[0]),
    plate: best('suit') + best('helmet'), // the strongest suit and helmet for sale up to here
    fresh: { bikes: BIKES.filter((b) => b.town && areaOf(b.town) === a), guns: Object.keys(WEAPONS).filter((g) => WEAPONS[g].price && soldFrom(g) === a).map((g) => WEAPONS[g]), mounts: Object.values(BIKE_GUNS).filter((g) => g.town && areaOf(g.town) === a), wear: fresh.filter((q) => q.slot === 'suit' || q.slot === 'helmet'), more: fresh.length - fresh.filter((q) => q.slot === 'suit' || q.slot === 'helmet').length, plateOf },
  };
}
export const everyArea = () => Array.from({ length: AREAS }, (_, i) => area(i + 1));
export const stands = (a, kit) => ({ hit: Math.round(past(meanBlow(a), kit.armour)), n: lasts(a, kit.armour, kit.life) });
