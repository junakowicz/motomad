import { GOODS } from '../goods.js';
import { TOWNSFOLK } from '../townTalk.js';
import { planOf } from './plan.js';

// ---------------------------------------------------------------------------
// FIGHTS THAT PEOPLE IN THE TOWNS HAVE FOR YOU: which town has how many, whose
// they are and what they give. This is the part that comes with the menu, and
// it has no sentences in it. There are two kinds:
//
//   JOBS   written down, and done once. What everybody says about one is in jobTalk.js
//   made   put together on the spot, and there is always another one. jobMake.js
//
//   HAS    how many a town has, always the same number, so that you know where to go. Whoever has one of JOBS that is
//          not done yet has that one, and other people have made ones until the number is right (openWork in jobMake.js)
//
//   the save   rpg.road.work { at, n, list, past, last, was, rest, told, kept }
//                at     legs ridden when the last MADE one was over: after that there is one more only once you have ridden
//                n      the number of the last made one: every one has a number of its own, and a career begins anywhere, so that two don't begin alike
//                list   { town: [{ by, n, k, p, m, get, at, told }] } the made ones that are waiting now: whose, its number, what it is
//                       about (KINDS), the five words of plan.js, how hard, what they give, when they turned up and when you heard
//                past   { town: [k] } what the last ones there were about, last: the last ones anywhere, was: { town: by } who had the last one there
//                rest   { id: legs ridden } one of JOBS that went wrong: that one waits until you have ridden, and nothing else does
//                told   { id: 1 } one of JOBS that you have been told about, for the list of missions
//                kept   [{ town, by, id, n }] what you have earned and had no room for. They keep it for you
//              rpg.road.done { id: 1 } is where the finished ones of JOBS are. The first ten are called what their town is called
//              Read it through roadOf() in road.js: old saves and broken ones come out right.
// ---------------------------------------------------------------------------
export const HAS = { neon: 5, lowwater: 5, ember: 4, gorge: 4, gullport: 4, noon: 4, brine: 3, highcliff: 3, kampong: 3, gantry: 3, pinehollow: 3, lastlight: 2, oracle: 2, mothercap: 2, marrow: 2, verde: 2, monomer: 2, bitomer: 1, tomorrow: 1 };

// by: whose it is, the place in the town (townTalk.js) or 'more' (MORE below)      hard: 'easy', 'even' or 'hard'
// prize: the first of these you have not got. wear:id, part:id, gun:id or good:id:n, some of them together with a +. Never something that
// is for sale in the same town, and never a relic: which of them pay with one, and with which, is in iron.js (FIGHTS, payFor), and what stands here
// is for somebody who isn’t offered one yet. .jobs-run.mjs looks after both
const J = (town, by, title, hard, ...prize) => ({ town, by, title, hard, prize });
export const JOBS = {
  ember: J('ember', 'maker', 'THE STILL', 'even', 'wear:bottles', 'wear:gas', 'good:bandage:2'),
  wages: J('ember', 'dealer', 'THE PAY BOX', 'hard', 'wear:lid:riot', 'wear:cape', 'good:bandage:2'),
  brine: J('brine', 'maker', 'THE SHIP’S BELL', 'even', 'wear:weld', 'wear:tyre', 'good:bandage:2'),
  patient: J('brine', 'healer', 'THE MAN ON THE TABLE', 'hard', 'wear:lid:combat', 'wear:lid:plate', 'good:filler:1'),
  pinehollow: J('pinehollow', 'maker', 'ELEVEN SAWS', 'even', 'part:belt', 'wear:tyre', 'good:bandage:2'),
  logs: J('pinehollow', 'healer', 'SIX YEARS OF LOGS', 'easy', 'wear:scarf+good:cream:3', 'good:cream:5'),
  lastlight: J('lastlight', 'dealer', 'OIL FOR THE LAMP', 'easy', 'wear:lid:open', 'wear:tools', 'good:bandage:2'),
  oracle: J('oracle', 'dealer', 'A PRICE FOR THE CLIMB', 'hard', 'wear:ruff', 'wear:lid:miner', 'good:bandage:2'),
  highcliff: J('highcliff', 'maker', 'THE BOTTOM OF THE WINCH', 'easy', 'wear:lid:bucket', 'wear:chain', 'good:bandage:1'),
  goats: J('highcliff', 'healer', 'NINETEEN GOATS', 'even', 'wear:lid:cap+good:bandage:1', 'good:bandage:2'),
  gullport: J('gullport', 'dealer', 'THE BOOK IN THE BOX', 'hard', 'wear:suit:hide', 'wear:coat', 'good:filler:1'),
  silk: J('gullport', 'healer', 'THREAD', 'even', 'wear:suit:robe', 'wear:cape', 'good:bandage:2'),
  verde: J('verde', 'maker', 'THE PARROTS', 'hard', 'gun:scatter', 'gun:smg', 'good:filler:1'),
  neon: J('neon', 'healer', 'THE AMBULANCE', 'hard', 'wear:hood', 'wear:plank', 'good:filler:1'),
  copper: J('neon', 'maker', 'THE CABLE UNDER THE ROAD', 'even', 'wear:spanner', 'wear:tools', 'good:bandage:2'),
  night: J('neon', 'more', 'THE WAY HOME', 'hard', 'gun:smg', 'gun:scatter', 'good:filler:1'),
  gorge: J('gorge', 'dealer', 'ONE BOX SHORT', 'hard', 'gun:thumper', 'gun:rail', 'good:filler:1'),
  air: J('gorge', 'healer', 'NINETEEN PEOPLE DOWN THERE', 'even', 'wear:gas', 'wear:lid:mask', 'good:bandage:2'),
  kampong: J('kampong', 'maker', 'THE RACING ENGINE', 'even', 'part:hubmotor', 'wear:hump', 'good:bandage:2'),
  boy: J('kampong', 'dealer', 'THE BOY FROM THE END HOUSE', 'even', 'wear:pelt', 'wear:nails', 'good:bandage:2'),
  lowwater: J('lowwater', 'dealer', 'SEED', 'hard', 'wear:suit:combat', 'wear:lid:combat', 'good:filler:1'),
  drain: J('lowwater', 'more', 'THE WAY TO SCHOOL', 'easy', 'wear:lid:miner', 'wear:lid:plate', 'good:bandage:2'),
  mothercap: J('mothercap', 'dealer', 'IT’S FREE', 'easy', 'wear:cape', 'wear:rope', 'good:bandage:2'),
  noon: J('noon', 'maker', 'THE MIRROR BY THE ROAD', 'even', 'wear:lid:plate', 'wear:weld', 'good:bandage:2'),
  tank: J('noon', 'dealer', 'THE WATER CART', 'even', 'wear:suit:jacket', 'wear:grille', 'good:bandage:2'),
  gantry: J('gantry', 'dealer', 'BIRTHDAY CARDS', 'even', 'wear:lid:mask', 'wear:gas', 'good:bandage:2'),
  fuel: J('gantry', 'maker', 'RED TANKS', 'hard', 'wear:suit:hazard', 'wear:lid:horn', 'good:filler:1'),
  tomorrow: J('tomorrow', 'elder', 'ON THE LAWN', 'easy', 'wear:coat', 'wear:scarf', 'good:bandage:2'),
  monomer: J('monomer', 'elder', 'NOT SALT', 'even', 'wear:tools+good:bandage:2', 'good:filler:1+good:bandage:1'),
  marrow: J('marrow', 'maker', 'THREE WEEKS OLD', 'hard', 'wear:spine', 'wear:plank', 'good:bandage:2'),
  bitomer: J('bitomer', 'elder', 'NO APPOINTMENT', 'hard', 'gun:rail', 'gun:thumper', 'good:filler:1'),
};
export const jobsOf = (town) => Object.keys(JOBS).filter((id) => JOBS[id].town === town);

// what the made ones can be about, and what they are called. Their words are in jobMake.js
export const KINDS = {
  taken: ['STOLEN GOODS', 'BRING IT BACK', 'IT’S OURS'], shut: ['NOBODY GETS THROUGH', 'THE CART THAT DIDN’T COME', 'THEY WON’T LET ANYBODY IN'], beasts: ['TOO CLOSE TO THE HOUSES', 'SOMETHING ON THE ROAD', 'NOBODY GOES OUT ALONE'],
  hiding: ['SOMEBODY IN THE BACK ROOM', 'THEY’RE ASKING FOR A NAME', 'A BED FOR THE NIGHT'], overdue: ['NOT BACK YET', 'SHOTS ON THE ROAD', 'STILL OUT THERE'], hounds: ['LOOSE AT NIGHT', 'OTHER PEOPLE’S ANIMALS', 'THE HUNTERS’ CAMP'],
  pump: ['THE LAST GOOD PUMP', 'BY THE BUCKET', 'WATER'], iron: ['SOMEBODY IN IRON', 'EVERY GUN', 'THE ONE IN THE ROAD'], wire: ['WIRE', 'HALF THE LIGHTS', 'DOWN FROM THE POLES'], graves: ['THE GRAVES', 'WHAT THEY DIG FOR', 'LET THEM LIE'],
  debt: ['PAID TWICE', 'THE THIRD TIME', 'AN OLD DEBT'], young: ['A BIKE AND A GUN', 'THEY’RE SIXTEEN', 'TONIGHT AT THE ROAD'], shots: ['UP THE ROAD', 'SOMEBODY’S SHOOTING', 'KEEP YOUR HEAD DOWN'], cable: ['A ROPE ACROSS THE ROAD', 'THREE THIS WEEK', 'IN THE DARK'],
  fire: ['BY TONIGHT', 'WHAT THEY’LL BURN', 'CANS OF FUEL'], barrels: ['BARRELS', 'IN THE GROUND', 'IT GETS INTO THE WELL'], market: ['MARKET DAY', 'NOBODY CAME', 'THE EMPTY SQUARE'], mule: ['THE MULE', 'FOUR LEGS', 'WHO PULLS THE CART'],
};

// two more people, in the two towns that have the most to ask of you. As in townTalk.js; they stand where there is room, and they sell nothing
export const MORE = {
  neon: { id: 'work-broth', name: 'BROTH', role: 'cooks all night', look: { build: [1.02, 1.1], coat: true, suit: 0x5a3a34, trim: 0xc8b48a, cloth: 0xb8a888, head: 'bare', mask: 'none', skin: 0x9a6c4c, apron: true, grey: true },
    hi: 'Sit down, there’s soup. I’m Broth. I cook for the people who work at night, and for anybody else who’s awake.', again: 'You again. The soup’s hot.',
    ask: [['What’s in the soup?', 'Noodles, salt, and whatever came in that day. If somebody won’t tell me what it is, I don’t buy it.'], ['Who works at night here?', 'The ones who clean the trams. They haven’t run for thirty-one years, but if nobody looked after them the rats would have the whole depot. Vesper pays for it.']] },
  lowwater: { id: 'work-chalk', name: 'MISS CHALK', role: 'schoolteacher', look: { build: [0.96, 0.98], coat: true, suit: 0x3c4a5a, trim: 0xa89a7a, cloth: 0x6a6458, head: 'hood', mask: 'none', skin: 0x8a5f42 },
    hi: 'Good morning. I’m Chalk. The school’s in that container there, because it’s the only one with a window.', again: 'Hello again. They’re all writing, so we can talk.',
    ask: [['How many children are there?', 'Fourteen. When I started there were five, and I knew all their birthdays.'], ['What do you teach them?', 'Reading, sums, and how to swim. The canal’s dry, but Sill says it won’t stay dry for ever.']] },
};
export const SLOTS = ['elder', 'maker', 'dealer', 'healer', 'more']; // riders can be hired, so nobody waits for them
export const personAt = (town, by) => (by === 'more' ? MORE[town] : TOWNSFOLK[town]?.[by]) || null;
export const moreHere = (town) => (MORE[town] ? [MORE[town]] : []); // for the town itself (hub.js), next to whoever else is only there because of something
export const moreOf = (id) => Object.values(MORE).find((p) => p.id === id) || null;

// ---- out of the save, whatever is in there. p is only looked at by name: planOf says whether it is one
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), arr = (v) => (Array.isArray(v) ? v : []), num = (v, or = null) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : or), nums = (v) => Object.fromEntries(Object.entries(obj(v)).filter(([, n]) => num(n) != null));
const kinds = (v, most) => arr(v).filter((k) => Object.hasOwn(KINDS, k)).slice(0, most);
export const PRIZE = /^(wear|part|gun|good):[\w:]+(\+(wear|part|gun|good):[\w:]+)*$/;
export function workOf(v, done = {}) {
  const w = obj(v), list = {}; for (const [town, l] of Object.entries(obj(w.list))) {
    if (!Object.hasOwn(HAS, town)) continue; const busy = new Set(jobsOf(town).filter((id) => !done[id]).map((id) => JOBS[id].by)), most = HAS[town] - busy.size, ok = [];
    for (const q of arr(l)) if (ok.length < most && q && SLOTS.includes(q.by) && personAt(town, q.by) && !busy.has(q.by) && num(q.n) && Object.hasOwn(KINDS, q.k) && planOf(q.p) && ['easy', 'even', 'hard'].includes(q.m) && PRIZE.test(q.get)) { busy.add(q.by); ok.push({ by: q.by, n: num(q.n), k: q.k, p: q.p, m: q.m, get: q.get, at: num(q.at, 0), told: num(q.told) }); }
    if (ok.length) list[town] = ok;
  }
  return { at: num(w.at), n: num(w.n, 0), list, past: Object.fromEntries(Object.entries(obj(w.past)).filter(([t]) => Object.hasOwn(HAS, t)).map(([t, l]) => [t, kinds(l, 3)])), last: kinds(w.last, 12), was: Object.fromEntries(Object.entries(obj(w.was)).filter(([t, b]) => Object.hasOwn(HAS, t) && SLOTS.includes(b))), rest: nums(w.rest), told: nums(w.told), kept: arr(w.kept).filter((q) => q && Object.hasOwn(HAS, q.town) && SLOTS.includes(q.by) && personAt(q.town, q.by) && Object.hasOwn(GOODS, q.id) && num(q.n)).map((q) => ({ town: q.town, by: q.by, id: q.id, n: num(q.n) })) };
}
// is there such a job in that town? id: one of JOBS, or made:7
export const madeId = (q) => `made:${q.n}`;
export const isJob = (work, done, town, id) => (Object.hasOwn(JOBS, id) ? JOBS[id].town === town && !done[id] : !!(work.list[town] || []).some((q) => madeId(q) === id));
