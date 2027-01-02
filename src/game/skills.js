// ---------------------------------------------------------------------------
// Experience, levels, skill points, and the seven things a healer teaches: three
// about you (IDS), and one for each of four kinds of weapon (ARMS).
//
// Things cost scrap, skills cost points. There is one experience for everything
// you ride: the wasteland pays it with every leg, and in all other races the
// score is what you get. Every level gives a skill point, later two and then three. The points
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
export const TWO_FROM = 3, THREE_FROM = 47; // the first level that gives two, and three
export const pointsOf = (level) => (level < 2 ? 0 : 1 + (level >= TWO_FROM) + (level >= THREE_FROM)); // for reaching this one
export const pointsAt = (level) => Math.max(0, level - 1) + Math.max(0, level - TWO_FROM + 1) + Math.max(0, level - THREE_FROM + 1); // for all of them so far
export const PRICE = [1, 2, 4, 5, 6, 8, 10]; // of each level of a skill, the same for these three
export const ARM_PRICE = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3]; // and of a weapon skill. Ten levels, all of them worth the same. Everybody starts at 0
export const TOP = PRICE.length;
export const costTo = (lvl, of = PRICE) => of.slice(0, lvl).reduce((a, b) => a + b, 0); // from nothing

// ---- skills ----------------------------------------------------------------------
// There used to be three levels of each, and everything that reads them (Game.js,
// keepup.js, brawl/you.js) still counts in those: LIKE says how many of them a level
// is worth. The fifth does what the third did. The last two are a little more, not another game.
export const LIKE = [0, 0.5, 1, 2, 2.5, 3, 10 / 3, 11 / 3];
const WAS = [0, 2, 3, 5]; // a level from back then, in today's: never weaker than it was
export const SKILLS = {
  armour: { name: 'TOUGH', short: 'how much damage you can take', learn: 'Your armour takes more damage, and hits stun you for less time.' },
  gun: { name: 'QUICK HANDS', short: 'how fast you shoot', learn: 'The gun in your hand fires faster, and its hits stun riders for longer.' },
  focus: { name: 'FOCUS', short: 'how well you aim', learn: 'You hit more often with every weapon. Bullet time lasts longer, and it comes back sooner.' },
};
export const IDS = Object.keys(SKILLS);
// ---- weapon skills. They count in fights on foot (brawl/rules.js) and on the road (chance.js). A gun that does not simply
// hit hard (it burns, freezes, shocks or corrodes) is an energy gun, whatever it looks like; the others go by how long they are
export const ARMS = {
  short: { name: 'SHORT GUNS', covers: 'pistols and SMGs' },
  long: { name: 'LONG GUNS', covers: 'scatterguns, rail guns and launchers' },
  energy: { name: 'ENERGY GUNS', covers: 'guns that burn, freeze, shock or corrode' },
  melee: { name: 'MELEE', covers: 'tyre irons and all other melee weapons' },
};
export const ARM_IDS = Object.keys(ARMS), EVERY = [...IDS, ...ARM_IDS], HIT = 6, SORE = 1, EASE = 2; // one level: so many per cent more to hit, and for a hit that does extra damage. EASE: what a level of FOCUS adds to the chance to hit, with every weapon
export const armOf = (g) => ((g.type || g.damageType || 'kinetic') !== 'kinetic' ? 'energy' : ['pistol', 'smg'].includes(g.base || g.id) ? 'short' : 'long'); // which one a gun belongs to
export const nameOf = (k) => (SKILLS[k] || ARMS[k]).name;
const pricesOf = (k) => (ARMS[k] ? ARM_PRICE : PRICE);
export const mostOf = (k) => pricesOf(k).length; // how many levels there are of it
const lvlOf = (v, most = TOP) => (Number.isFinite(v) ? Math.min(most, Math.max(0, Math.floor(v))) : 0);
export const cleanSkills = (raw) => Object.fromEntries(EVERY.map((k) => [k, lvlOf(raw?.[k], mostOf(k))]));
export const worth = (skills) => Object.fromEntries(IDS.map((k) => [k, LIKE[lvlOf(skills?.[k])]])); // for everybody who counts in old levels
// what a level does, in numbers that can be checked on the road (Game.js, keepup.js)
const pct = (x) => Math.round((x - 1) * 100);
export const facts = (k, lvl) => ({ armour: (v) => [Math.round(90 + 30 * v), Math.round(18 * v)], gun: (v) => [pct(1 / 0.8 ** v), pct((1.8 + 0.25 * v) / 1.8)], focus: (v) => [pct(1 + 0.3 * v)] })[k](LIKE[lvl]);
export function does(k, lvl) {
  if (ARMS[k]) return lvl ? `You hit ${HIT * lvl}% more often with ${ARMS[k].covers}, on the road and on foot. In fights on foot ${SORE * lvl}% more of your hits do extra damage.` : `For ${ARMS[k].covers}, on the road and on foot.`;
  const [a, b] = facts(k, lvl); if (!lvl) return { armour: 'Armour 90. Hits stun you for the full time.', gun: 'The gun fires at its normal speed.', focus: 'Bullet time lasts for its normal length.' }[k];
  return { armour: `Armour ${a}. Hits stun you ${b}% less.`, gun: `Your gun fires ${a}% faster. Hits stun riders ${b}% longer.`, focus: `You hit ${EASE * lvl}% more often with every weapon. Bullet time lasts ${a}% longer.` }[k];
}
// and what one more would change
export function gain(k, lvl) {
  if (ARMS[k]) return `For ${ARMS[k].covers}. Chance to hit ${lvl ? `+${HIT * lvl}% → ` : ''}+${HIT * (lvl + 1)}%.`;
  const [a, b] = facts(k, lvl), [c, d] = facts(k, lvl + 1), to = (x, y) => (x ? `${x} → ${y}` : y);
  return { armour: `Armour ${a} → ${c}. Hits stun you ${to(b, d)}% less.`, gun: `Your gun fires ${to(a, c)}% faster. Hits stun riders ${to(b, d)}% longer.`, focus: `Chance to hit with every weapon ${lvl ? `+${EASE * lvl}% → ` : ''}+${EASE * (lvl + 1)}%. Bullet time lasts ${to(a, c)}% longer.` }[k];
}
export const spent = (skills) => EVERY.reduce((a, k) => a + costTo(lvlOf(skills?.[k], mostOf(k)), pricesOf(k)), 0);
// what is left to spend. credit: from the time before there were points (career.js)
export const freePoints = (c, xp) => Math.max(0, pointsAt(levelFromXp(sound(xp))) + (c.credit || 0) - spent(c.skills));
export const nextPrice = (c, k) => pricesOf(k)[c.skills[k] || 0] ?? null; // null: there is nothing more to learn
export const canLearn = (c, xp, of = EVERY) => { const n = freePoints(c, xp); return of.some((k) => nextPrice(c, k) !== null && nextPrice(c, k) <= n); };
export const inPoints = (n) => `${n} skill ${n === 1 ? 'point' : 'points'}`;
export const hasLearned = (c) => EVERY.some((k) => c.skills[k]); // from a healer
export const allLearned = (c, of = EVERY) => of.every((k) => c.skills[k] >= mostOf(k));

// ---- a save from before ---------------------------------------------------------------
// Races paid PTS then, and the garage sold these skills in three levels. Nobody loses
// anything and nobody starts with a purse: the levels become 2, 3 and 5, the level you
// have by then has already paid for them (and if it was not enough, the rest is on the
// house), and the PTS lying about are thanked for on a scale that flattens out:
// 100 bring 1 point, 1,500 bring 4, 17,400 bring 8, and there is no more than that.
const pile = (pts) => (Number.isFinite(pts) && pts > 0 ? pts : 0);
export const thanks = (pts) => (pile(pts) ? Math.max(1, Math.floor((9 * pts) / (pts + 1500))) : 0);
// ---- a save from when a weapon skill had seven levels (v: 3). Riders who were older than these skills had been given up to three levels
// of each for nothing (had). That gift is gone, and everybody begins at 0. What they have paid for themselves is still theirs:
// it buys as many of the new levels as it can, and what is left over is free again
const ARM_WAS = [1, 2, 2, 3, 3, 4, 5];
export function tenLevels({ skills, credit = 0 }, had = 0) {
  const gift = costTo(had, ARM_WAS), now = { ...skills }; let any = had > 0;
  for (const k of ARM_IDS) { const l = lvlOf(skills?.[k], ARM_WAS.length), paid = Math.max(0, costTo(l, ARM_WAS) - gift); let n = 0; while (n < ARM_PRICE.length && costTo(n + 1, ARM_PRICE) <= paid) n++; now[k] = n; any ||= l > 0; }
  return { skills: now, credit: Math.max(0, credit - ARM_IDS.length * gift), ...(any && { told: { arms: 1, had } }) };
}

export const MOST_CREDIT = thanks(1e9) + 3 * costTo(WAS[3]); // more than that never came out of it
export function convert(upgrades, pts, xp) {
  const old = Object.fromEntries(IDS.map((k) => { const v = upgrades?.[k]; return [k, Number.isFinite(v) ? Math.min(3, Math.max(0, Math.floor(v))) : 0]; })), skills = cleanSkills(Object.fromEntries(IDS.map((k) => [k, WAS[old[k]]])));
  const points = thanks(pts), credit = points + Math.max(0, spent(skills) - pointsAt(levelFromXp(sound(xp))));
  return { skills, credit, told: IDS.some((k) => old[k]) || points ? { pts: Math.round(pile(pts)), points, was: IDS.map((k) => old[k]), is: IDS.map((k) => skills[k]) } : null };
}
// and what they are told about it, once, on the first page they see (MainMenu.jsx)
export function toldText(t) {
  if (t.arms) return `Weapon skills now have ${ARM_PRICE.length} levels, and everybody starts at 0.${t.had > 0 ? ' The levels that you were given for nothing are gone.' : ''} You keep every skill point that you have earned.`;
  const NAMES = ['armour', 'pistol', 'focus'], n = (t.is || []).map((v, i) => v && [`${NAMES[i]} ${t.was[i]}`, `${SKILLS[IDS[i]].name} ${v}`]).filter(Boolean), list = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]);
  const a = t.pts ? `your ${t.pts.toLocaleString('en-US')} PTS are now ${t.points} skill ${t.points === 1 ? 'point' : 'points'}` : '', b = n.length ? `your ${list(n.map((q) => q[0]))} ${n.length > 1 ? 'skills are' : 'skill is'} now at level ${list(n.map((q) => q[1]))} of 7` : '';
  return `Races now give experience instead of PTS: ${[a, b].filter(Boolean).join(', and ')}.`;
}
