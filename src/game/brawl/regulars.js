import { AREA } from '../regions.js';

// ---------------------------------------------------------------------------
// PEOPLE WITH A NAME. Every part of the wasteland has a few of its own who stop
// riders on its roads, and each of them has one gun that is theirs. It is never a
// better one than people in that part carry, so nobody has to leave theirs at
// home. Somebody like that stands there with a few others, now and then, until you
// have left them lying there. If one of them gets away, you will meet them again.
//
//   id: [area, who]   who: what kind of people they can be with, out of WHO in plan.js
//   the save          rpg.road.folk { id: MET | GONE }, and rpg.road.on.lead while one of them stands there
//
// What they look like, what they carry and who they are is in regularTalk.js.
// ---------------------------------------------------------------------------
export const REGULARS = {
  candle: [1, ['robbers', 'thieves']], boyle: [1, ['hunters', 'robbers']], ferris: [1, ['pump', 'pickers', 'guards']],
  keel: [2, ['thieves', 'posse', 'robbers']], barrow: [2, ['pickers', 'robbers']], falk: [2, ['guards', 'thieves', 'pump']],
  marsh: [3, ['guards', 'hunters']], holger: [3, ['robbers', 'pickers']], anselm: [3, ['thieves', 'pump', 'robbers']],
  volk: [4, ['thieves', 'robbers']], amos: [4, ['posse', 'guards']], desh: [4, ['robbers', 'pickers']], lund: [4, ['guards', 'pump', 'posse']],
  coyle: [5, ['robbers', 'guards']], haas: [5, ['pickers', 'thieves']], brandt: [5, ['hunters', 'posse']], fenn: [5, ['thieves', 'robbers']],
  novak: [6, ['robbers', 'posse']], knox: [6, ['pickers', 'hunters']], weiss: [6, ['guards', 'posse', 'robbers']],
};
export const MET = 1, GONE = 2, NAMED = 0.3; // NAMED: of the fights that nobody has written down, so many have one of them in it, as long as there is one left there
export const isRegular = (id) => typeof id === 'string' && Object.hasOwn(REGULARS, id);
export const folkOf = (v) => Object.fromEntries(Object.entries(v && typeof v === 'object' && !Array.isArray(v) ? v : {}).filter(([id, n]) => isRegular(id) && (n === MET || n === GONE)));
// who could stand there. can: the kinds of people who are on that road at all -> [[id, kinds, weight]]: first the ones you have not met
export const leadsIn = (town, folk, can) => Object.entries(REGULARS).filter(([id, [area]]) => area === (AREA[town] || 1) && folk[id] !== GONE).map(([id, [, who]]) => [id, who.filter((k) => can.includes(k)), folk[id] ? 1 : 2]).filter(([, who]) => who.length);
// somebody has been met, and may have been left lying there
export const metOne = (folk, id, fell) => (isRegular(id) ? { ...folk, [id]: fell || folk[id] === GONE ? GONE : MET } : folk);
