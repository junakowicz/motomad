// ---------------------------------------------------------------------------
// The RPG spine (Phase 1): persistent rider state — scrap, fuel, XP, perks,
// current settlement — plus the wasteland graph (settlements as nodes, the
// stages as the roads between them) and the contract generator
// that parameterizes existing race modes into quests.
// ---------------------------------------------------------------------------

import { AI_NAMES } from './Game.js';
import { GEAR } from './gear.js';
import { PARTS, partJobs } from './parts.js';
import { hotRoad } from './threat.js';
import { roadJob } from './keepers.js';
import { wares } from './wares.js';
import { TOWNSFOLK } from './townTalk.js';
import { GUESTS, afterLeg, flagCount, flagState, legKey } from './faction.js';
import { keepBest } from './best.js';
import { PACK } from './package.js';
import { SWEEP, afterSiege, defence, defended, swept } from './siege.js';
import { WISER, afterPower, echo, endPower, powerJobs, questJob, raid, settled } from './powers.js';
import { wildName } from './wildcards.js';
import { ATTEMPTS, atStake, attempt, bossPay } from './bosses.js';
import { payFor, relic, spent, won } from './iron.js';
import { comeOut } from './life.js';
import { rollRoad } from './brawl/road.js';
import { levelFromXp, sound, xpForLevel } from './skills.js';

const KEY = 'motomad-rpg';

// x, y: a position on the map sheet, in units of 1.5 and 1 (wastelandMap.js)
export const SETTLEMENTS = {
  lastlight: {
    name: 'LASTLIGHT', pop: 29, x: 42, y: 72,
    blurb: 'A lighthouse on white cliffs. No ships for decades. They light it anyway.',
  },
  oracle: {
    name: 'ORACLE', pop: 47, x: 61, y: 58,
    blurb: 'Monks in a dead data centre. Every dawn they ask the machine one question.',
  },
  ember: {
    name: 'EMBER FLAT', pop: 34, x: 44, y: 46,
    blurb: 'A crossroads town living off road tolls and burned coffee.',
  },
  brine: {
    name: 'BRINEWORKS', pop: 61, x: 18, y: 38,
    blurb: 'Salt evaporators and boat wrecks. Smells like rust and dinner.',
  },
  pinehollow: {
    name: 'PINE HOLLOW', pop: 27, x: 38, y: 14,
    blurb: 'Loggers under the big trees. They do not like helicopters.',
  },
  highcliff: {
    name: 'HIGHCLIFF', pop: 38, x: 8, y: 12,
    blurb: 'A village stacked up a sea hill. The climb kills more than the raiders.',
  },
  gullport: {
    name: 'GULLPORT', pop: 19, x: 10, y: 66,
    blurb: 'Three piers, one working. Gulls own the other two.',
  },
  verde: {
    name: 'ISLA VERDE', pop: 12, x: 26, y: 88,
    blurb: 'Jungle ruin. Twelve people, four hundred parrots, one runway.',
  },
  neon: {
    name: 'NEO-CITY', pop: 208, x: 78, y: 40,
    blurb: 'The old city still hums at night. Nobody asks what powers it.',
  },
  gorge: {
    name: 'GORGE CAMP', pop: 22, x: 68, y: 12,
    blurb: 'Miners squatting in the red rocks. Paid in dust, twice on Fridays.',
  },
  kampong: {
    name: 'KAMPONG', pop: 45, x: 88, y: 74,
    blurb: 'Stilt houses over brown water. Best fish and worst roads in the belt.',
  },
  // ---- the south and the east
  lowwater: {
    name: 'LOW WATER', pop: 71, x: 100, y: 103,
    blurb: 'A town in the bottom of a ship lock. Somebody still opens the gates on time, for no ships.',
  },
  mothercap: {
    name: 'MOTHERCAP', pop: 33, x: 74, y: 121,
    blurb: 'Houses under one enormous mushroom. Nobody here has raised their voice in years.',
  },
  noon: {
    name: 'NOON', pop: 54, x: 109, y: 31,
    blurb: 'A town in the only shade for forty miles. The mirrors make the light. Nobody has a clock.',
  },
  gantry: {
    name: 'GANTRY', pop: 88, x: 129, y: 71,
    blurb: 'Built around the foot of a cable that goes straight up. Some days it moves.',
  },
  tomorrow: {
    name: 'TOMORROW', pop: 6, x: 125, y: 117,
    blurb: 'A show town for a better life. The lawns are perfect. Six people live here, and they whisper.',
  },
  // ---- below Mothercap: the works of BITOMER, where bits were mixed with polymers
  monomer: {
    name: 'MONOMER', pop: 41, x: 53.5, y: 141,
    blurb: 'A plant that makes plastic beads, and has not been told to stop. It snows here all year. It is not snow.',
  },
  marrow: {
    name: 'MARROW', pop: 26, x: 84, y: 152,
    blurb: 'A town inside the ribs of something that was grown for a job. Nobody remembers the job. It is still warm.',
  },
  bitomer: {
    name: 'BITOMER', pop: 9, x: 62.5, y: 166,
    blurb: 'Head office. Everybody went home sixty years ago. The building kept working, and it has got rather good.',
  },
};

// roads: every stage connects two settlements
export const ROADS = [
  { trackId: 'riviera', a: 'ember', b: 'brine', km: 6.6 },
  { trackId: 'valley', a: 'ember', b: 'pinehollow', km: 7.2 },
  { trackId: 'canyon', a: 'ember', b: 'gorge', km: 6.3 },
  { trackId: 'neo', a: 'ember', b: 'neon', km: 8.8 },
  { trackId: 'corniche', a: 'brine', b: 'highcliff', km: 6.4 },
  { trackId: 'cliffs', a: 'brine', b: 'gullport', km: 6.0 },
  { trackId: 'isla', a: 'gullport', b: 'verde', km: 7.3 },
  { trackId: 'mojave', a: 'gorge', b: 'neon', km: 5.7 },
  { trackId: 'kampong', a: 'neon', b: 'kampong', km: 5.1 },
  // the dirt web: five rough roads knitting the belt together
  { trackId: 'firebreak', a: 'pinehollow', b: 'highcliff', km: 5.5 },
  { trackId: 'saltpan', a: 'gullport', b: 'ember', km: 6.0 },
  { trackId: 'mangrove', a: 'verde', b: 'kampong', km: 7.1 },
  { trackId: 'quarry', a: 'gorge', b: 'kampong', km: 6.5 },
  { trackId: 'dunecoast', a: 'highcliff', b: 'gullport', km: 6.2 },
  // the ocean road, and the pilgrim road that climbs away from the end of it
  { trackId: 'seacliffs', a: 'gullport', b: 'lastlight', km: 6.0 },
  { trackId: 'ascent', a: 'lastlight', b: 'oracle', km: 6.1 },
  // out of the belt: east past the mirrors, south down the empty canal
  { trackId: 'mirrors', a: 'neon', b: 'noon', km: 6.6 },
  { trackId: 'launch', a: 'noon', b: 'gantry', km: 6.8 },
  { trackId: 'canal', a: 'kampong', b: 'lowwater', km: 6.4 },
  { trackId: 'sporewood', a: 'lowwater', b: 'mothercap', km: 6.0 },
  { trackId: 'model', a: 'lowwater', b: 'tomorrow', km: 6.2 },
  // and below the wood, where the plastic learned things
  { trackId: 'drip', a: 'mothercap', b: 'monomer', km: 6.1 },
  { trackId: 'spine', a: 'monomer', b: 'marrow', km: 6.4 },
  { trackId: 'pulse', a: 'marrow', b: 'bitomer', km: 6.6 },
  { trackId: 'skin', a: 'verde', b: 'monomer', km: 6.8 },
  { trackId: 'draft', a: 'tomorrow', b: 'marrow', km: 6.5 },
  { trackId: 'pipe', a: 'monomer', b: 'bitomer', km: 5.9 },
];

export function roadsFrom(loc) {
  // riding b -> a runs the stage reversed: same road, opposite direction
  return ROADS.filter((r) => r.a === loc || r.b === loc)
    .map((r) => ({ ...r, dest: r.a === loc ? r.b : r.a, reversed: r.a !== loc }));
}

export function fuelCost(road, state) {
  const mul = state.perks.includes('wastelander') ? 0.75 : 1;
  return Math.round(road.km * 2 * mul);
}

// --------------------------------------------------------------------- perks
export const PERKS = {
  tailgater: {
    name: 'TAILGATER', mods: { draft: 1.45 },
    desc: 'You live in other people’s wake. Slipstream pulls 45% harder.',
  },
  deadeye: {
    name: 'DEADEYE', mods: { gunCd: 0.78 },
    desc: 'The pistol comes up before you decide to draw it. Fire 22% faster.',
  },
  ironhide: {
    name: 'IRONHIDE', mods: { armour: 0.82 },
    desc: 'Scar tissue counts as armour out here. Hits rattle you 18% less.',
  },
  deadmans: {
    name: 'DEAD MAN’S THROTTLE', mods: { selfStun: 0.6 },
    desc: 'You have crashed enough to stop caring. Your stuns last 40% shorter.',
  },
  scraprat: {
    name: 'SCRAP RAT', mods: {},
    desc: 'You can smell solder through a wall. Earn 30% more scrap.',
  },
  coldfocus: {
    name: 'COLD FOCUS', mods: { focus: 1.35 },
    desc: 'The world slows down easier for you. 35% more bullet time.',
  },
  leadwrist: {
    name: 'LEAD WRIST', mods: { gunStun: 1.25 },
    desc: 'You hit like a dropped engine block. Your stuns last 25% longer.',
  },
  wastelander: {
    name: 'WASTELANDER', mods: {},
    desc: 'You know which ruts hold a straight line. Legs cost 25% less fuel.',
  },
};

// multiplies applied inside Game from the owned perk set
export function perkMods(perks, gear = []) {
  const m = { draft: 1, gunCd: 1, armour: 1, selfStun: 1, focus: 1, gunStun: 1 };
  for (const id of perks) {
    const p = PERKS[id];
    if (!p) continue;
    for (const k in p.mods) m[k] *= p.mods[k];
  }
  // town parts: each touches its own key, or stacks on a perk's
  for (const id of gear) for (const [k, v] of Object.entries(GEAR[id]?.mods || {})) m[k] = (m[k] ?? 1) * v;
  m.gear = gear;
  return m;
}

// ------------------------------------------------------------------ levelling
export { xpForLevel, levelFromXp }; // skills.js has the numbers

// Experience from anywhere but the wasteland's own pages, which carry their own copy
// of the save: the score of a race, a season's prize, what was earned on somebody
// else's page. -> { xp, gain, was, level }
export function gainXp(n) {
  const s = loadRpg(), gain = Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0, was = levelFromXp(s.xp); if (!gain) return { xp: s.xp, gain, was, level: was };
  s.xp += gain; const level = levelFromXp(s.xp); s.pendingPerks += level - was; saveRpg(s); return { xp: s.xp, gain, was, level };
}

// deterministic 3-perk offer for a given level-up (unowned first)
export function perkOffer(level, owned) {
  const pool = Object.keys(PERKS).filter((id) => !owned.includes(id));
  const out = [];
  let seed = level * 2654435761 >>> 0;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  while (out.length < Math.min(3, pool.length)) {
    const pick = pool[Math.floor(rnd() * pool.length)];
    if (!out.includes(pick)) out.push(pick);
  }
  return out;
}

// ------------------------------------------------------------------ contracts
// PAYMENT IN IRON: somebody in this town has a relic and a job that is hard enough for
// it (iron.js says when, and which one). It hangs on the board for a few rides, so
// whoever fails can come back. A tougher goal, half the scrap, and the thing itself.
const HARD = ['delivery', 'assassin', 'kills', 'purge', 'drones', 'gunships', 'vertibirds', 'hunters', 'launchers'], PLACE = 5; // what they ask for, and where you have to finish when it is about shooting something down
function relicify(c, q) {
  const r = relic(q.key), top = `, and finish in the top ${PLACE}`;
  if (c.type === 'delivery') { c.needHits = 5; c.goal = 'Get the package there, but not in last place, and land 5 hits on riders'; }
  else if (c.type === 'gunships') { c.n = 2; c.top = PLACE; c.goal = `Down 2 gunships on the leg${top}`; c.title = c.title.replace('THE BIRD', 'BOTH BIRDS'); }
  else if (c.type === 'vertibirds') { c.n = 2; c.top = PLACE; c.goal = `Shoot down 2 vertibirds on the leg${top}`; c.title = c.title.replace('VERTIBIRD', 'TWO VERTIBIRDS'); }
  else if (c.type === 'hunters') { c.n = 2; c.top = PLACE; c.goal = `Shoot down 2 hunter drones on the leg${top}`; c.title = c.title.replace('HUNTER', 'TWO HUNTERS'); }
  else if (c.type === 'kills') { c.n = 3; c.title = c.title.replace(/^\S+ RIDERS?/, 'THREE RIDERS'); c.goal = 'Take out any 3 riders on the leg'; }
  else if (c.type === 'drones') { c.n = 6; c.goal = 'Shoot down 6 bomb drones on the leg'; }
  else if (c.type === 'launchers') { c.n = 3; c.top = PLACE; c.goal = `Destroy 3 launchers on the leg${top}`; }
  else if (c.type === 'assassin') { c.top = 3; c.goal = `Eliminate ${c.targetName} AND finish top 3`; c.title += ', AND PLACE'; }
  Object.assign(c, { relicId: q.key, relicName: r.name, relicColor: r.color, again: q.again, turn: q.turn, left: q.left, xp: Math.round(c.xp * 1.4) });
  c.desc += q.again ? ` They aren’t paying scrap this time. They’re paying with another ${r.name}, just like yours. One of your riders could use it.` : ` They aren’t paying scrap this time. They’re paying with ${r.name}. ${r.text}`;
  return c;
}
function ironJob(loc, state) {
  const q = payFor(state, loc, 'iron'); if (!q) return null;
  let seed = [...`${loc}${q.turn}`].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11); const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; rnd(); rnd();
  const roads = roadsFrom(loc), hot = hotRoad(roads, roads[Math.floor(rnd() * roads.length)], HARD[Math.floor(rnd() * HARD.length)], seed >>> 8), type = hot.type === 'milkrun' ? 'delivery' : hot.type;
  return relicify(type === 'purge' ? fieldJob('purge', hot.road, rnd, 5) : plainJob(type, hot.road, rnd, state), q);
}

// ---- small fields: a handful of riders instead of twelve, and what you have to
// do about them. foes are indices in rivals.js; your crew rides along (not in a
// duel) and never counts as one of them.
const COUNT = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'], low = (t) => t.toLowerCase();
function fieldJob(type, road, rnd, n = 3 + Math.floor(rnd() * 3)) {
  const to = SETTLEMENTS[road.dest].name, all = AI_NAMES.map((_, i) => i), foes = [];
  const draw = (k, pool) => { for (let i = 0; i < k; i++) foes.push(...pool.splice(Math.floor(rnd() * pool.length), 1)); };
  if (type === 'duel') {
    draw(1, all.slice(0, 8)); const name = AI_NAMES[foes[0]];
    return { type, road, foes, targetName: name, reward: 110, xp: 150, title: `SETTLE IT WITH ${name}`,
      desc: `Nobody else on the road, and half of ${to} at the other end with money on it. No crew, no excuses. First one through the gate is right.`, goal: `Finish before ${name}` };
  }
  draw(type === 'purge' ? n : 5, all); foes.sort((a, b) => a - b);
  if (type === 'escort') {
    const guest = GUESTS[Math.floor(rnd() * GUESTS.length)];
    return { type, road, foes, guest, reward: 170, xp: 210, title: `BRING ${guest.name} TO ${to}`,
      desc: `Five riders have been paid to stop ${guest.name} from getting there. They will be shooting at somebody who cannot shoot back. Stay close, and do not hit the wrong bike.`, goal: `Keep ${guest.name} alive to the finish` };
  }
  return { type: 'purge', road, foes, n, reward: 60 + n * 32, xp: 90 + n * 34, title: `CLEAR THE ROAD TO ${to}`,
    desc: `${n === 5 ? 'Five' : n === 4 ? 'Four' : 'Three'} riders have been stopping everything that moves on this road. Stop them. All of them, before the gate. Yours do not count, so look before you shoot.`,
    goal: `Take out all ${low(COUNT[n])} before the finish. Never your own` };
}

// ---- what somebody in a town wants done on the road (keepers.js) ------------------
// The pay is a part that belongs to nobody, or the town's word for you. Once you
// have said yes (state.asked) it hangs on the board at both ends of its road, so
// whoever fails can try again on the way back. key: a part, or `word-<town>`.
export const errandDone = (key, s) => { const k = roadJob(key); return !k || (k.town ? !!s.vouch?.[k.town] : !!(s.parts?.[key] || s.favours?.[key])); };
export const errandEnds = (key) => { const k = roadJob(key), r = k && ROADS.find((q) => q.trackId === k.on); return r ? [r.a, r.b] : []; };
export function errand(key, state, at = state.location) {
  const k = roadJob(key), road = k && roadsFrom(at).find((r) => r.trackId === k.on); if (!road) return null;
  let seed = [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7 + state.legsRidden * 7919); const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; rnd();
  const to = SETTLEMENTS[road.dest].name, mark = AI_NAMES.indexOf(k.mark), by = k.town ? Object.values(TOWNSFOLK[k.town]).find((p) => p?.test).name : k.name; let c;
  if (k.job === 'gang') { c = fieldJob('purge', road, rnd, k.n); c.title = k.things ? `GET BACK THE ${k.things[1].toUpperCase()}` : `STOP ALL ${COUNT[k.n]}`; c.things = k.things || null; c.goal = `Take out all ${low(COUNT[k.n])} riders before the finish`; c.short = k.things ? `Get the ${k.things[1]} back from ${low(COUNT[k.n])} riders` : `Stop all ${low(COUNT[k.n])} riders`; }
  else if (k.job === 'guest') { const guest = GUESTS.find((g) => g.id === k.guest); c = { ...fieldJob('escort', road, rnd), guest, title: `BRING ${guest.name} TO ${to}`, goal: `Keep ${guest.name} alive to the finish`, short: `Get ${guest.name} through` }; }
  else if (k.job === 'duel') c = { ...fieldJob('duel', road, rnd), foes: [mark], targetName: k.mark, title: `BEAT ${k.mark} TO ${to}`, goal: `Finish before ${k.mark}`, short: `Beat ${k.mark}` };
  else if (k.job === 'thief') c = { type: 'assassin', road, targetIdx: mark, targetName: k.mark, top: k.top || null, reward: 150, xp: 180, title: `STOP ${k.mark}`, goal: `Take out ${k.mark} before they cross the line${k.top ? `, and finish in the top ${k.top}` : ''}`, short: `Stop ${k.mark}` };
  else c = { type: 'delivery', road, reward: 90, xp: 120, title: `${k.what} TO ${to}`, goal: PACK, short: `Get ${/^(THE|A) /.test(k.what) ? '' : 'the '}${low(k.what)} through` };
  return { ...c, key, by, desc: k.ask, reward: Math.round(c.reward * 0.4), ...(k.town ? { trust: k.town } : { partId: key, partName: PARTS[key].name }) };
}

// The one job that wins a road for a flag. It hangs in the town the road starts from
// until you have come first on it yourself; no other ride counts (afterLeg in faction.js).
export function roadClaim(road, s) {
  if (s.flags?.[road.dest] || s.won?.[legKey(road.trackId, road.dest)]) return null; const to = SETTLEMENTS[road.dest].name, name = low(to).replace(/(^|[ -])[a-z]/g, (c) => c.toUpperCase());
  return { type: 'milkrun', pos: 1, claim: road.dest, road, reward: 60, xp: 90, title: `WIN THE ROAD TO ${to}`, goal: 'Come first yourself',
    desc: `Everybody races for this one. If you cross the line first, the road into ${name} is yours. Your crew rides with you, but they can’t win it for you.` };
}

// one road, one thing to do on it
function plainJob(type, road, rnd, state) {
  const destName = SETTLEMENTS[road.dest].name;
  if (type === 'delivery') {
    return {
      type, road, reward: 90, xp: 120,
      title: `RUN A CRATE TO ${destName}`,
      desc: 'Medicine, if anyone asks. Grab the package on the road and bring it through the gate. If you’re the last one through, it doesn’t count.',
      goal: PACK,
    };
  }
  if (type === 'gunships') {
    return {
      type, road, n: 1, reward: 120, xp: 150,
      title: `BRING DOWN THE BIRD OVER ${destName} ROAD`,
      desc: 'A gunship has been taxing the convoys with rockets. The Guild pays for wreckage.',
      goal: 'Down 1 gunship on the leg',
    };
  }
  if (type === 'vertibirds') {
    return {
      type, road, n: 1, reward: 130, xp: 160,
      title: `VERTIBIRD OVER ${destName} ROAD`,
      desc: 'It comes up low from behind with a gunner in the open door. Drop the gunner and it stops shooting. Drop the bird and you get paid.',
      goal: 'Shoot down 1 vertibird on the leg',
    };
  }
  if (type === 'hunters') {
    return {
      type, road, n: 1, reward: 125, xp: 155,
      title: `HUNTER OVER ${destName} ROAD`,
      desc: 'Four fans, one red beam and nobody inside to feel sorry for. When the beam stops moving, leave the line. Then shoot back.',
      goal: 'Shoot down 1 hunter drone on the leg',
    };
  }
  if (type === 'drones') {
    return {
      type, road, n: 4, reward: 110, xp: 140,
      title: `DRONES OVER ${destName} ROAD`,
      desc: 'Somebody is flying bombs over the pack, and sends up a new one for every one that falls. Bring down enough and they run out of patience.',
      goal: 'Shoot down 4 bomb drones on the leg',
    };
  }
  if (type === 'kills') {
    const n = 1 + Math.floor(rnd() * 3); // anybody will do, unlike the assassin's mark
    return {
      type, road, n, reward: [80, 140, 210][n - 1], xp: [110, 170, 250][n - 1],
      title: `${['ONE RIDER', 'TWO RIDERS', 'THREE RIDERS'][n - 1]} FEWER TO ${destName}`,
      desc: 'Too many bikes on this road, and the Guild does not care which ones go missing. Strip the armour, then finish the rider.' + (state.founded ? ' Whoever your crew takes out counts as well.' : ''),
      goal: `Take out any ${n === 1 ? 'rider' : `${n} riders`} on the leg`,
    };
  }
  if (type === 'launchers') {
    return {
      type, road, n: 2, reward: 100, xp: 130,
      title: `CLEAR THE BATTERIES ON ${destName} ROAD`,
      desc: 'Rocket towers went up overnight. Two pistol hits each and they stay down.',
      goal: 'Destroy 2 launchers on the leg',
    };
  }
  if (type === 'assassin') {
    const targetIdx = 1 + Math.floor(rnd() * 4); // one of the front-runners
    const targetName = AI_NAMES[targetIdx];
    return {
      type, road, targetIdx, targetName, reward: 150, xp: 180,
      title: `PUT ${targetName} IN THE DIRT`,
      desc: 'The Guild wants this rider gone before the next toll audit. How is your business — just make sure they never see the finish arch.',
      goal: `Eliminate ${targetName} before they cross the line`,
    };
  }
  return {
    type, road, pos: 5, reward: 55, xp: 80,
    title: `ESCORT SEAT TO ${destName}`,
    desc: 'A trader wants a fast wheel beside the convoy. Keep pace, get paid.',
    goal: 'Finish the leg top 5',
  };
}

// quests are parameterized race modes on a specific road out of town
const WAGE = 0.5; // what a job pays of the sums above it: the one number to turn if everybody gets rich or nobody does
export function contractsAt(loc, state) {
  const roads = roadsFrom(loc);
  const out = [];
  let seed = (loc.charCodeAt(0) * 31 + state.legsRidden * 7 + 13) >>> 0;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const types = ['delivery', 'gunships', 'launchers', 'milkrun', 'assassin', 'vertibirds', 'hunters', 'drones', 'kills'];
  for (let i = 0; i < Math.min(2, roads.length); i++) {
    const road0 = roads[Math.floor(rnd() * roads.length)];
    const { road, type } = hotRoad(roads, road0, types[Math.floor(rnd() * types.length)], seed >>> 8); // nothing to shoot down on a quiet road
    out.push(plainJob(type, road, rnd, state));
    if (state.gear?.includes('guildpapers')) out[out.length - 1].reward = Math.round(out[out.length - 1].reward * 1.25);
  }
  // the same thing on the same road only once, and never next to the same job for a relic
  const iron = ironJob(loc, state), slots = new Map();
  for (const c of out) { const k = `${c.type}:${c.road.trackId}`; if (!slots.has(k) && !(iron && k === `${iron.type}:${iron.road.trackId}`)) slots.set(k, c); }
  // one job with a small field, always; what it is and where it goes changes with every ride
  let s2 = (seed ^ (loc.charCodeAt(loc.length - 1) * 7919 + state.legsRidden * 104729)) >>> 0;
  const r2 = () => { s2 = (s2 * 1664525 + 1013904223) >>> 0; return s2 / 4294967296; }; r2();
  const kinds = ['purge', 'duel', 'purge', 'escort'], jobs = [...slots.values(), fieldJob(kinds[(state.legsRidden + loc.length) % 4], roads[Math.floor(r2() * roads.length)], r2)];
  if (state.gear?.includes('guildpapers')) jobs[jobs.length - 1].reward = Math.round(jobs[jobs.length - 1].reward * 1.25);
  if (iron) jobs.unshift(iron);
  jobs.unshift(...roads.map((r) => roadClaim(r, state)).filter(Boolean)); // the roads still to win from here
  // and the jobs that pay with a part somebody has asked you for: they stay up until you have it
  const list = wares(state), known = (item) => list.some((w) => w.id === item && w.known && !w.own);
  for (const id of partJobs(loc, state, known)) {
    const c = fieldJob(PARTS[id].job, roads[Math.floor(r2() * roads.length)], r2);
    jobs.unshift({ ...c, partId: id, partName: PARTS[id].name, reward: Math.round(c.reward * 0.4), desc: `${c.desc} The pay is ${/^(A|AN|THE) /.test(PARTS[id].name) ? '' : 'the '}${low(PARTS[id].name)}.` });
  }
  for (const key of Object.keys(state.asked || {})) { const c = errandDone(key, state) ? null : errand(key, state, loc); if (c) jobs.unshift(c); }
  for (const c of powerJobs({ ...state, location: loc }, HELP)) jobs.unshift(c); // the three who are against us: what somebody asked, their banners, and a dare
  const alarm = defence(state, loc); if (alarm) jobs.unshift(alarm); // a town of ours next door is being attacked
  for (const j of jobs) j.reward = Math.round((j.reward * WAGE) / 5) * 5;
  return jobs;
}

const HELP = { nameOf: wildName, guestOf: (id) => GUESTS.find((g) => g.id === id) };
// the same jobs, straight from the talk
export const questHere = (state, id) => half(questJob(state, id, state.location, HELP));
export function raidHere(state) { const roads = roadsFrom(state.location); return half(raid(state, state.location, roads[state.legsRidden % roads.length])); }
const half = (c) => c && { ...c, reward: Math.round((c.reward * WAGE) / 5) * 5 };
// what becomes of one of the three -> new state, or null
export function settlePower(state, id, how) {
  const s = endPower(state, id, how); if (!s) return null; s.xp += WISER; s.pendingPerks += levelFromXp(s.xp) - levelFromXp(state.xp); return s;
}

// a machine lies on its side in the arena of the town you are in -> { state, summary }
// out: what the fight left of you (Flesh.out() in life.js). Losing one costs no life: the attempt is the price
export function applyBoss(state, out = null) {
  const { scrap, xp } = bossPay(state, state.location), first = !state.bosses?.[state.location], after = comeOut(state, out), s = { ...after.state, scrap: state.scrap + scrap, xp: state.xp + xp, bosses: { ...state.bosses, [state.location]: 1 }, tries: { ...state.tries, [state.location]: 0 }, fails: { ...state.fails, [state.location]: 0 } };
  const up = levelFromXp(s.xp) - levelFromXp(state.xp); s.pendingPerks += up; saveRpg(s); return { state: s, summary: { scrap, xp, first, life: after.news, levelUp: up > 0 ? levelFromXp(s.xp) : null } };
}

// it won, or you left in the middle -> { state, summary: { road: { trackId, from } | null, tries, chances } }
// chances: attempts left before a road goes, 0 when one just went, null when there is nothing to lose.
// Which road goes is settled by the save, so trying again from an old page changes nothing.
export function applyBossLoss(state) {
  const town = state.location, tries = (state.tries?.[town] || 0) + 1, chances = atStake(state, town) ? ATTEMPTS - attempt(state, town) : null;
  const s = { ...state, tries: { ...state.tries, [town]: tries }, fails: { ...state.fails, [town]: chances ? ATTEMPTS - chances : 0 } }, legs = chances === 0 ? flagState(state, town).legs.filter((l) => l.won) : [];
  const road = legs[(state.legsRidden * 7 + tries * 3 + town.length) % (legs.length || 1)] || null;
  if (road) { s.won = { ...state.won }; delete s.won[legKey(road.trackId, town)]; }
  saveRpg(s); return { state: s, summary: { road: road && { trackId: road.trackId, from: road.from }, tries, chances } };
}

// did the finished leg satisfy the contract?
export function contractDone(contract, results, earned) {
  const me = results.find((r) => r.isPlayer);
  if (!me) return false;
  if (contract.defend || contract.team) return defended(results); // one of yours will do, whatever became of you
  if (me.out && (contract.type === 'milkrun' || contract.type === 'delivery' || contract.relicId)) return false; // a place counts for those who get there
  if (contract.type === 'delivery') {
    if (contract.needHits && (earned?.hits || 0) < contract.needHits) return false;
    return me.pos === 1 && me.cargo !== false; // first over the line without the package is no delivery (package.js)
  }
  if (contract.type === 'assassin') {
    const t = results.find((r) => r.name === contract.targetName);
    if (contract.top && (me.pos > contract.top || me.out)) return false; // relic jobs want style, and so do some people
    return !!(t && t.out); // gone before the line — however it happened
  }
  if (contract.relicId && contract.top && me.pos > contract.top) return false;
  if (contract.type === 'kills') return (earned?.kills || 0) + (earned?.crewKills || 0) >= contract.n; // your crew's count as well
  if (['gunships', 'launchers', 'vertibirds', 'hunters', 'drones'].includes(contract.type)) return (earned?.[contract.type] || 0) >= contract.n;
  if (contract.type === 'milkrun') return me.pos <= contract.pos;
  if (contract.type === 'duel') return me.pos === 1 && !me.out;
  if (contract.type === 'purge') return !me.out && results.filter((r) => r.side === 'foe').every((r) => r.out);
  if (contract.type === 'escort') { const g = results.find((r) => r.side === 'guest'); return !me.out && !!g && !g.out; }
  return false;
}

// ------------------------------------------------------------------ save file
const DEFAULTS = {
  scrap: 20, fuel: 34, fuelMax: 44,
  xp: 0, perks: [], pendingPerks: 0,
  location: 'ember', legsRidden: 0,
  gear: [], met: {}, vouch: {}, deeds: {}, parts: {}, favours: {}, asked: {}, wear: [], // the settlements' side of things
  bag: { cans: 3, coffee: 1 }, stalls: {}, // what you carry to trade with, and what you did to other people's shelves: barter.js
  founded: 0, crew: [], won: {}, flags: {}, sorry: {}, goal: null, // yours: faction.js
  best: {}, // your own time on every leg: best.js
  life: { at: 1, cream: 0, hold: 0, set: 0 }, // what is left of you, from one ride to the next: life.js
  ended: 0, siege: null, fallen: {}, held: 0, // after the last page: siege.js
  powers: {}, freed: {}, // the three who are against us: powers.js
  bosses: {}, tries: {}, fails: {}, // beaten in their arenas, lost in a row, and lost since a road last went: bosses.js
  pit: { rung: {}, last: {} }, // fights on foot: how many you have won in each town, and when the last one was: brawl/purse.js
  road: { on: null, last: null, seen: {} }, // who is waiting for you on the way in, and who has been: brawl/road.js
  iron: {}, // where you have been paid with a relic, and when: iron.js
  haul: { on: null, done: {}, again: {}, past: [], n: 0 }, // a job over several roads, while you are at it, and the ones you have done: haul.js
};

export function loadRpg() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const old = JSON.parse(raw), s = { ...DEFAULTS, ...old, xp: sound(old.xp), pendingPerks: Number.isInteger(old.pendingPerks) && old.pendingPerks > 0 ? old.pendingPerks : 0 }; if (!old.powers) s.freed = settled(s); return s.met?.patch && (s.met.reception || s.met.temp) && !s.met.hotfix ? { ...s, met: { ...s.met, hotfix: 1 } } : s; } // two people used to share one id
  } catch (e) { /* fresh rider */ }
  return { ...DEFAULTS };
}

export function saveRpg(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) { /* private mode etc. */ }
}

// apply a finished leg: travel, fuel, scrap/xp rewards, level-ups.
// Returns { state, summary } — summary feeds the map's "last ride" readout.
// haul: it was one road of several (haulRun.js). Then fuel is on whoever sends you, the world waits, and the save is written down over there
export function applyLegResult(state, { road, contract }, results, earned, { haul = 0 } = {}) {
  const me = results.find((r) => r.isPlayer);
  const pos = me ? me.pos : 13, wrecked = !!me?.out, body = comeOut(state, earned?.life, { wrecked }); // what the ride left of you
  const s = { ...body.state, perks: [...state.perks] };
  if (!wrecked) s.location = road.dest; // killed on the way: you wake up where you set out
  s.legsRidden += 1;
  if (!haul) s.fuel = Math.max(0, s.fuel - fuelCost(road, s));
  for (const id of s.gear) s.fuel = Math.min(s.fuelMax, s.fuel + (GEAR[id]?.siphon || 0));

  const scrapMul = s.perks.includes('scraprat') ? 1.3 : 1;
  // a little for turning up, more for every place, and most for the first three; no place without a finish. Hits are for the score
  let scrap = Math.round((10 + (wrecked ? 0 : Math.max(0, 14 - pos) * 2 + ([0, 20, 10, 5][pos] || 0))
    + (earned?.gunships || 0) * 8 + (earned?.launchers || 0) * 2) * scrapMul);
  let xp = 40 + (wrecked ? 0 : Math.max(0, 14 - pos) * 12)
    + (earned?.gunships || 0) * 60 + (earned?.launchers || 0) * 25;

  let contractOk = null;
  let relicWon = null, partWon = null, trustWon = null;
  if (contract) {
    contractOk = contractDone(contract, results, earned);
    if (contractOk) {
      if (contract.relicId) {
        // payment in iron: the thing changes hands, scrap is a courtesy
        const w = won(spent(s, state.location, 'iron', contract.turn), contract.relicId, { hand: true }); Object.assign(s, w.state);
        relicWon = w.n > 1 ? `Another ${w.name}` : w.name;
        scrap += Math.round(contract.reward * 0.5 * scrapMul);
      } else {
        scrap += Math.round(contract.reward * scrapMul);
        if (contract.partId) { s.parts = { ...s.parts, [contract.partId]: 1 }; partWon = contract.partName; }
        if (contract.trust) { s.vouch = { ...s.vouch, [contract.trust]: 1 }; trustWon = SETTLEMENTS[contract.trust].name; }
      }
      xp += contract.xp;
    }
  }
  const sweep = swept(contract, results) ? { scrap: Math.round(contract.reward * SWEEP * scrapMul), xp: Math.round(contract.xp * SWEEP) } : null; if (sweep) { scrap += sweep.scrap; xp += sweep.xp; }
  if (!wrecked) scrap += 3 * flagCount(s); // what our towns put aside for every ride you finish
  s.scrap += scrap;
  const d = (s.deeds = { ...s.deeds }), did = (k, n) => { if (n) d[k] = (d[k] || 0) + n; };
  did('legs', +!wrecked); did('hits', earned?.hits); did('gunships', earned?.gunships); did('launchers', earned?.launchers); did('kills', earned?.kills);
  did('wins', +(pos === 1 && !wrecked)); did('top3', +(pos <= 3 && !wrecked)); did('contracts', +!!contractOk);
  const before = levelFromXp(s.xp);
  s.xp += xp;
  const after = levelFromXp(s.xp);
  if (after > before) s.pendingPerks += after - before;
  const told = contract?.key ? { who: contract.by, text: roadJob(contract.key)[contractOk ? 'won' : 'lost'] } : null; // whoever wanted it done has heard
  const news = afterLeg(s, { road, contract }, results, earned); // the crew, and whose road it is now
  if (!haul) {
    news.power = afterPower(s, contract, !!contractOk, { wrecked, from: state.location });
    news.echo = echo(s);
    news.siege = afterSiege(s, road, !!news.first, !!sweep && !!contract.defend);
  }
  const time = keepBest(s, road, wrecked ? null : earned?.ride); s.best = time.best;
  if (!haul) rollRoad(s, { from: state.location, to: road.dest, track: road.trackId, contract, wrecked, news: { ...news, won: !!news.won } }); // and who is standing in the road before you get there

  if (!haul) saveRpg(s);
  return {
    state: s,
    summary: {
      pos, scrap, xp, life: body.news, best: time.news, contractOk, defend: !!contract?.defend, sweep, relicWon, partWon, trustWon, told, news,
      dest: SETTLEMENTS[road.dest].name, levelUp: after > before,
      from: state.location, both: !!s.won?.[`${road.trackId}>${state.location}`], // a road is won once for each end
      back: wrecked ? SETTLEMENTS[s.location].name : null, // never got there
    },
  };
}
