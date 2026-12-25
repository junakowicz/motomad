import { BOSSES } from '../bosses.js';

// Every boss-<town>.js in this folder is found by its name. A file exports
//   arena   the place (see README.md)
//   Boss    the machine, a class that extends Boss
//   says    [a line at two thirds, a line at one third]     (optional)
//   nudge   the plainer hint after two losses in a row
//   restless  { kind, from, lines: [2] } what the crowd throws at people who only ride round, if not junk  (optional)
// A town without its file gets the understudy.
const FILES = import.meta.glob('./boss-*.js');
export const isBuilt = (town) => !!FILES[`./boss-${town}.js`];
export async function loadBoss(town) {
  const m = await (FILES[`./boss-${town}.js`] || FILES['./boss-any.js'])(), own = isBuilt(town), base = BOSSES[town] || BOSSES.ember;
  return { town, own, arena: m.arena, Boss: m.Boss, says: m.says, nudge: m.nudge, restless: m.restless, def: own ? base : { ...base, ...m.def } };
}
