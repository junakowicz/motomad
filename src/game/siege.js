// ---------------------------------------------------------------------------
// Whoever wants a town of ours. While the three of powers.js are still about, and
// you have a few flags up (FROM), they come for one now and then. After the last page
// (rpg.ended) smaller gangs do as well. One town at a time. You have HOLD rides. Come first on any road
// into that town, you or one of yours, and they are gone. If nobody does, the
// flag comes down and one road is theirs, until you win it back and plant again.
// Nobody attacks while a flag is down: there is never more than one thing burning.
//
// In the rpg save:
//   ended   you have read the last page (WorldMap.jsx)
//   siege   { town, gang, track, left }  who is where, by which road, rides left
//   calm    rides until the next one
//   fallen  { town: gang }  taken from us; planting again clears it
//   held    how many you have seen off
// ---------------------------------------------------------------------------
import { SETTLEMENTS, roadsFrom } from './rpg.js'; // each way round: only ever used inside functions
import { allOurs, flagCount, legKey, legsInto } from './faction.js';
import { POWERS, IDS, isGone } from './powers.js';

export const HOLD = 3, FIRST = 2, PAUSE = [4, 6], EARLY = [8, 11], FROM = 3; // rides you have, before the first one, and between them
export const TOP_RANK = 'KEEPER OF THE BELT';

// foes are places in rivals.js: who rides for them
export const GANGS = { // the three come first, with riders of their own (wildcards.js)
  get red() { return big('red'); }, get cut() { return big('cut'); }, get toll() { return big('toll'); },
  dust: { name: 'THE DUST CHOIR', foes: [2, 4, 5, 8, 11], say: 'They burn towns down, and before they start they sing together, very badly.' },
  chrome: { name: 'THE CHROME WIDOWS', foes: [0, 3, 5, 7, 9], say: 'They keep their bikes very clean, and they have an old quarrel with us. They say that mettacaps spoil the chrome.' },
  meter: { name: 'THE METER READERS', foes: [1, 3, 4, 6, 9], say: 'They want everything in the town counted again, and more of it for themselves this time.' },
};
function big(id) { const P = POWERS[id]; return { name: P.name, say: P.say, foes: [...P.riders, P.boss] }; }
export const gangsNow = (s) => [...IDS.filter((id) => !isGone(s, id)), ...(s.ended ? ['dust', 'chrome', 'meter'] : [])];
export const gangOf = (s) => GANGS[s.siege?.gang] || null;
export const ridesLeft = (n) => `${n === 1 ? 'one ride' : `${['', '', 'two', 'three', 'four'][n] || n} rides`} left`;

// after every ride, on applyLegResult's own copy of the save, once the winner is
// known. won: somebody of ours came first. Returns what the results page should say
export function afterSiege(s, road, won, all = false) { // all: none of them got home either
  if (s.siege) {
    const { town, gang, track, left } = s.siege, news = { town, gang };
    if (won && road.dest === town) { s.siege = null; s.held = (s.held || 0) + 1; s.calm = pause(s) * (all ? 2 : 1); return { ...news, what: 'held', all }; }
    if (left > 1) { s.siege = { ...s.siege, left: left - 1 }; return { ...news, what: 'waits', left: left - 1 }; }
    s.siege = null; s.calm = pause(s); s.flags = { ...s.flags }; delete s.flags[town]; s.won = { ...s.won }; delete s.won[legKey(track, town)];
    s.fallen = { ...s.fallen, [town]: gang }; return { ...news, what: 'fell' };
  }
  const gangs = gangsNow(s); if (s.ended ? !allOurs(s) : !s.founded || !gangs.length || flagCount(s) < FROM || Object.keys(s.fallen || {}).some((t) => !s.flags?.[t])) return null;
  s.calm = Math.max(0, (s.calm ?? (s.ended ? FIRST : EARLY[0])) - 1); if (s.calm) return null;
  const rnd = (n) => Math.floor(Math.random() * n); // kept in the save, so nothing changes by loading again
  const gang = gangs[rnd(gangs.length)], can = Object.keys(SETTLEMENTS).filter((t) => s.flags?.[t] && t !== s.location && t !== s.struck), home = POWERS[gang]?.towns || [], near = can.filter((t) => home.includes(t) || legsInto(t).some((l) => home.includes(l.from))); // close to home first
  const towns = near.length && rnd(4) ? near : can, town = towns[rnd(towns.length)], roads = legsInto(town);
  s.struck = town; s.siege = { town, gang, track: roads[rnd(roads.length)].trackId, left: HOLD };
  return { town, gang: s.siege.gang, what: 'comes', left: HOLD };
}
const pause = (s) => { const [a, b] = s.ended ? PAUSE : EARLY; return a + (s.legsRidden % (b - a + 1)); };

// the job on the board of every town next door
export function defence(s, loc) {
  const g = gangOf(s), road = g && roadsFrom(loc).find((r) => r.dest === s.siege.town); if (!road) return null; const to = SETTLEMENTS[road.dest].name;
  return { type: 'milkrun', pos: 1, defend: true, road, foes: [...g.foes], banner: POWERS[s.siege.gang] ? s.siege.gang : null, reward: 280, xp: 260, title: `DEFEND ${to}`,
    desc: `${g.name} are on the way to ${to}, five of them. ${g.say} You have ${ridesLeft(s.siege.left)} to stop them${s.siege.left === 1 ? '' : ', this one included'}. ${SWEEP_TEXT}`, goal: 'Come first, you or one of your crew' };
}
// Won, and not one of them got home: half as much again, and after an attack they need
// twice as long before anybody comes back. However each of them came to grief
export const SWEEP = 0.5, SWEEP_TEXT = 'If you also take out all of them during the race, it pays half as much again.';
export const swept = (c, results) => { if (!c?.defend && !c?.team) return false; const them = results.filter((r) => r.side === 'foe'); return them.length > 0 && them.every((r) => r.out) && defended(results); };
export const defended = (results) => { const f = results.find((r) => r.pos === 1 && !r.out); return !!f && (!!f.isPlayer || f.side === 'crew'); };
