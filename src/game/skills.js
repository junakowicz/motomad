// ---------------------------------------------------------------------------
// Experience, levels, skill points, and the three things a healer teaches.
//
// Things cost scrap, skills cost points. There is one experience for everything
// you ride: the wasteland pays it with every leg, and in all other races the
// score is what you get. Every level gives a skill point, later two. The points
// go to the healers in the towns (healers.js), a level of a skill at a time.
//
// All the numbers of it are here and nowhere else. How long it takes, for three
// kinds of rider: node .skills-run.mjs
// ---------------------------------------------------------------------------

// all the experience it takes to be this level: 0, 150, 400, 750, 1200 ...
export const xpForLevel = (level) => 25 * (level - 1) * (level + 4);
export function levelFromXp(xp) { let lv = 1; while (xpForLevel(lv + 1) <= xp) lv++; return lv; }
export const sound = (xp) => (Number.isFinite(xp) && xp > 0 ? Math.min(xp, 1e8) : 0); // whatever stood in the save

// what one race outside the wasteland is worth: its score, one for one. The same
// ride through the wasteland gives two to four times as much (applyLegResult)
export const SCORE_XP = 1;

// ---- points ----------------------------------------------------------------------
export const TWO_FROM = 51; // the first level that gives two
export const pointsOf = (level) => (level < 2 ? 0 : level < TWO_FROM ? 1 : 2); // for reaching this one
export const pointsAt = (level) => Math.max(0, level - 1) + Math.max(0, level - TWO_FROM + 1); // for all of them so far
export const PRICE = [1, 2, 4, 5, 6, 8, 10]; // of each level of a skill, the same for all three
export const TOP = PRICE.length;
export const costTo = (lvl) => PRICE.slice(0, lvl).reduce((a, b) => a + b, 0); // from nothing

// ---- skills ----------------------------------------------------------------------
// There used to be three levels of each, and everything that reads them (Game.js,
// keepup.js, brawl/you.js) still counts in those: LIKE says how many of them a level
// is worth. The fifth does what the third did. The last two are a little more, not another game.
export const LIKE = [0, 0.5, 1, 2, 2.5, 3, 10 / 3, 11 / 3];
const WAS = [0, 2, 3, 5]; // a level from back then, in today's: never weaker than it was
export const SKILLS = {
  armour: { name: 'TOUGH', short: 'how much damage you can take', learn: 'Your armour takes more damage, and hits stun you for less time.' },
  gun: { name: 'QUICK HANDS', short: 'how fast you shoot', learn: 'The gun in your hand fires faster, and its hits stun riders for longer.' },
  focus: { name: 'FOCUS', short: 'how long bullet time lasts', learn: 'Bullet time lasts longer, and it comes back sooner.' },
};
export const IDS = Object.keys(SKILLS);
const lvlOf = (v) => (Number.isFinite(v) ? Math.min(TOP, Math.max(0, Math.floor(v))) : 0);
export const cleanSkills = (raw) => Object.fromEntries(IDS.map((k) => [k, lvlOf(raw?.[k])]));
export const worth = (skills) => Object.fromEntries(IDS.map((k) => [k, LIKE[lvlOf(skills?.[k])]])); // for everybody who counts in old levels
// what a level does, in numbers that can be checked on the road (Game.js, keepup.js)
const pct = (x) => Math.round((x - 1) * 100);
export const facts = (k, lvl) => ({ armour: (v) => [Math.round(90 + 30 * v), Math.round(18 * v)], gun: (v) => [pct(1 / 0.8 ** v), pct((1.8 + 0.25 * v) / 1.8)], focus: (v) => [pct(1 + 0.3 * v)] })[k](LIKE[lvl]);
export function does(k, lvl) {
  const [a, b] = facts(k, lvl); if (!lvl) return { armour: 'Armour 90. Hits stun you for the full time.', gun: 'The gun fires at its normal speed.', focus: 'Bullet time lasts for its normal length.' }[k];
  return { armour: `Armour ${a}. Hits stun you ${b}% less.`, gun: `Your gun fires ${a}% faster. Hits stun riders ${b}% longer.`, focus: `Bullet time lasts ${a}% longer.` }[k];
}
// and what one more would change
export function gain(k, lvl) {
  const [a, b] = facts(k, lvl), [c, d] = facts(k, lvl + 1), to = (x, y) => (x ? `${x} → ${y}` : y);
  return { armour: `Armour ${a} → ${c}. Hits stun you ${to(b, d)}% less.`, gun: `Your gun fires ${to(a, c)}% faster. Hits stun riders ${to(b, d)}% longer.`, focus: `Bullet time lasts ${to(a, c)}% longer.` }[k];
}
export const spent = (skills) => IDS.reduce((a, k) => a + costTo(lvlOf(skills?.[k])), 0);
// what is left to spend. credit: from the time before there were points (career.js)
export const freePoints = (c, xp) => Math.max(0, pointsAt(levelFromXp(sound(xp))) + (c.credit || 0) - spent(c.skills));
export const nextPrice = (c, k) => PRICE[c.skills[k]] ?? null; // null: there is nothing more to learn
export const canLearn = (c, xp) => { const n = freePoints(c, xp); return IDS.some((k) => nextPrice(c, k) !== null && nextPrice(c, k) <= n); };
export const inPoints = (n) => `${n} skill ${n === 1 ? 'point' : 'points'}`;
export const allLearned = (c) => IDS.every((k) => c.skills[k] >= TOP);

// ---- a save from before ---------------------------------------------------------------
// Races paid PTS then, and the garage sold these skills in three levels. Nobody loses
// anything and nobody starts with a purse: the levels become 2, 3 and 5, the level you
// have by then has already paid for them (and if it was not enough, the rest is on the
// house), and the PTS lying about are thanked for on a scale that flattens out:
// 100 bring 1 point, 1,500 bring 4, 17,400 bring 8, and there is no more than that.
const pile = (pts) => (Number.isFinite(pts) && pts > 0 ? pts : 0);
export const thanks = (pts) => (pile(pts) ? Math.max(1, Math.floor((9 * pts) / (pts + 1500))) : 0);
export const MOST_CREDIT = thanks(1e9) + 3 * costTo(WAS[3]); // more than that never came out of it
export function convert(upgrades, pts, xp) {
  const old = Object.fromEntries(IDS.map((k) => { const v = upgrades?.[k]; return [k, Number.isFinite(v) ? Math.min(3, Math.max(0, Math.floor(v))) : 0]; })), skills = Object.fromEntries(IDS.map((k) => [k, WAS[old[k]]]));
  const points = thanks(pts), credit = points + Math.max(0, spent(skills) - pointsAt(levelFromXp(sound(xp))));
  return { skills, credit, told: IDS.some((k) => old[k]) || points ? { pts: Math.round(pile(pts)), points, was: IDS.map((k) => old[k]), is: IDS.map((k) => skills[k]) } : null };
}
// and what they are told about it, once, on the first page they see (MainMenu.jsx)
export function toldText(t) {
  const NAMES = ['armour', 'pistol', 'focus'], n = (t.is || []).map((v, i) => v && [`${NAMES[i]} ${t.was[i]}`, `${SKILLS[IDS[i]].name} ${v}`]).filter(Boolean), list = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]);
  const a = t.pts ? `your ${t.pts.toLocaleString('en-US')} PTS are now ${t.points} skill ${t.points === 1 ? 'point' : 'points'}` : '', b = n.length ? `your ${list(n.map((q) => q[0]))} ${n.length > 1 ? 'skills are' : 'skill is'} now at level ${list(n.map((q) => q[1]))} of 7` : '';
  return `Races now give experience instead of PTS: ${[a, b].filter(Boolean).join(', and ')}.`;
}
