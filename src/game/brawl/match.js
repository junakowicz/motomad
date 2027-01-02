import { EXTRA, aimOf, luckOf, shareFor } from './kinds.js';

// ---------------------------------------------------------------------------
// WHO IS STRONGER. Before a fight on the road is made up, somebody has to know
// what you and your riders are worth as you stand there now: the guns in your
// hands with their marks and charge, what kind of damage they do, the armour you
// have on, the life that is left in you, perks, clothes and bandages. All of it
// is read off the same fighters that go into rules.js, so nothing is counted
// that is not there, and nobody has anything that does not show.
//
//   odds(you, mates, foes, tilt)   the chance that you win it, 0 to 1. you, mates,
//                                  foes: as rules.js wants them
//   goalOf(mood, you, mates)       what that chance should be this time
//   wordFor(p)                     the same in words, for the page before the fight
//
// How: who takes how much off whom in a turn, and then both sides go at each
// other on paper, the weakest falling first, until one is gone. What counts is
// how much of YOU that costs, because it is over when you go down. TUNE turns
// it into a chance. Its numbers come out of thousands of played fights:
// .odds-run.mjs plays them again, says how far off they are, and finds better ones.
// ---------------------------------------------------------------------------
// what a fight on the road should be like: how often a careful player wins. easy and hard are so on purpose, and the page says which it is
export const GOAL = { easy: 0.82, even: 0.65, hard: 0.5 }, MOODS = [0.16, 0.3]; // the first 16 of 100 are easy, the next 14 hard
export const BETTER = 0.07;   // somebody with the best there is wins this much more often than somebody with nothing. The rest of what they have goes into who they meet

export const TUNE = {
  sure: 2.01, even: -0.2,               // how steep the way from losing to winning is, and where the middle of it lies
  crew: 1.03, tough: 0.89, faced: 0.49,  // your riders: what they do, how long they last, how much of the shooting is meant for each of them, next to you
  aim: -0.02,                             // how much more a good eye is worth than it says
  covered: 13.1, waste: 0.19,           // per cent that something in between takes off a shot; part of a hit that goes into somebody already down
  rich: 1.4, much: 0.63,                  // everything good at once is worth less than the sum of it, from about the middle of worth() on
  frail: 0.068,                           // how much worse it is for you if you come hurt
  crowd: 0.14, heal: 1.8, plate: 1.73, worn: 1.03,                                                                                            // what every one of them more than three is worth on top; bandages; armour next to life, and what you and yours have on next to that
  far: { pistol: 5, smg: 4.17, scatter: 3.91, rail: 7.5, thumper: 5.5 },                                                                       // how far away they mostly shoot from
  late: { scatter: 0.16, iron: 0.9, rat: 2.03, coyote: 2.55, lizard: 3.18, heavy: 0.77 },                                                      // turns until they are there
  fear: { pistol: 0.98, smg: 1.18, scatter: 1.27, rail: 0.88, thumper: 1.14, iron: 0.64, rat: 0.63, coyote: 0.73, lizard: 1.57, scorpion: 0.6, heavy: 0.69 }, // what the sums miss about each of them, in their hands
  hand: { pistol: 1.38, smg: 0.78, scatter: 0.76, rail: 0.83, thumper: 0.72 },                                                                 // and in yours
  lent: { pistol: 1.03, smg: 1.35, scatter: 1.23, rail: 1.07, thumper: 1 },                                                                    // and in the hands of your riders, on top of that
  rushed: { pistol: 0.99, smg: 1.02, scatter: 1.24, rail: 0.84, thumper: 0.83 },                                                               // the same against those who come at you with their hands or teeth
  arm: 0.5, wide: 0.37, off: 1.71, reach: 1.28,                                                                                                 // what you hit with, next to a gun; and what is worth something on top of the blow itself: those next to them, off their feet, two hexes
  blow: { knuckles: 1.22, knife: 1.04, chain: 0.65, machete: 0.84, spear: 0.98, sledge: 1.04, prod: 0.75, saw: 1.13, piston: 0.7 },                                                                                                                                    // the same for each thing people hit you with (melee.js)
  type: { incendiary: 0.54, corrosive: 0.99, cryo: 1, shock: 1 },                                                                              // the same for what kind of damage it does
  how: { cover: 0.098, busy: 0.013, line: 0.11, split: 0.15, ring: 0.074, tail: 0.16, near: 0.13, far: 0.17 },                               // and about how they stand, and the ground: more is better for you
  short: { cover: -0.13, busy: 0.18, line: 0.065, split: -0.028, ring: 0.036, tail: -0.086, near: -0.072, far: 0.2 }, long: { cover: -0.56, busy: -0.072, line: -0.19, split: -0.16, ring: -0.062, tail: 0.018, near: -0.33, far: -0.76 }, // on top of how, for those who have to come close (irons, scatterguns, teeth), and for those with a rail gun
  count: { 1: 0.87, 2: 0.24, 3: -0.074, 4: 0.076, 5: 0.21, 6: 0.15 }, with: { 0: -0.19, 1: -0.13, 2: 0.11, 3: 0.16 },                      // and about how many of them there are, and how many come with you
  ground: { narrow: 0.086, thick: 0.074, strewn: 0.021, drums: -0.054, wrecks: 0.16, open: 0.048, bar: 0.046 },
};

const WAY = { drill: 0.74, pair: 0.88, notice: 1.45, lift: 1.1, twice: 1.2 }; // what a relic with a way of its own (kinds.js) is worth on top of its numbers
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), bare = (a) => a.armed === false || !a.gun;
export const sort = (a) => (a.mind === 'heavy' ? 'heavy' : a.beast ? a.beast : bare(a) ? 'iron' : a.gun.base);
// how much of t is gone after one turn of a. Exported for the checks. Whoever has more than one gun with them uses the best one
export function swing(a, t, T = TUNE) {
  if (bare(a)) return with1(a, null, a.fist, t, T); let m = 0; for (const g of a.guns || [a.gun]) m = Math.max(m, with1(a, g, a.fist, t, T)); if (a.blows) for (const f of a.blows) m = Math.max(m, T.arm * with1(a, null, f, t, T)); return m;
}
function with1(a, g, f, t, T) {
  const turn = a.apMax - 1, eye = aimOf(a, g || f, !g); let dmg, c, n, past = 0, type = 'kinetic'; // trigger1, combo1: the first one of every turn costs so much less (price in rules.js)
  if (a.lob && g) { const l = a.lob; dmg = ((l.dmg[0] + l.dmg[1]) / 2) * 0.35 + (g.dmg[0] + g.dmg[1]) / 2; c = 100; n = 1; } // the one that is marked on the ground can be walked away from
  else if (!g) { dmg = ((f.dmg[0] + f.dmg[1]) / 2) * (f.shots || 1) * (f.wide ? 1 + f.wide * T.wide : 1) * (f.push || f.floor ? T.off : 1) * (f.reach > 1 ? T.reach : 1) + (a.sting ? 5 : 0); type = f.type; past = f.bore || 0; c = eye + Math.max(0, f.aim || 0) - (Math.max(0, -(f.aim || 0)) + (t.dodge || 0)) * shareFor(a, eye) + (a.beast && a.beast !== 'scorpion' ? 5 : 0); n = Math.max(1, Math.floor((turn + (f.ap > 2 ? a.combo1 || 0 : 0)) / f.ap)); }
  else {
    const d = T.far[g.base] || 5, per = Math.max(1, Math.floor((turn + (g.ap > 2 ? a.trigger1 || 0 : 0)) / g.ap)), back = a.recharge || 1, spare = a.apMax - per * g.ap >= 2 ? 18 : 6;
    c = eye - (Math.max(0, d - g.near) * g.drop + (g.act === 'seek' ? 0 : T.covered) + (t.dodge || 0)) * shareFor(a, eye); type = g.type; n = Math.min(per, (g.pool / 6 + (6 + spare) * back) / g.cost);
    dmg = ((g.dmg[0] + g.dmg[1]) / 2) * (g.shots || 1) * (g.pellets || 1) * (g.pellets ? clamp(1.12 - (d - 1) * g.fall, 0.12, 1) : 1) * (g.blast ? 1.25 : 1) * (g.act === 'learn' ? 1.15 : g.act === 'echo' ? 1.8 : g.act === 'link' ? 1.3 : g.act === 'shove' || g.act === 'turn' || g.act === 'well' ? 1.6 : 1) * (WAY[g.way] || 1);
  }
  const ours = a.foe === false || a.kind === 'you' || a.kind === 'mate', plate = t.armor * T.plate * (ours ? 1 : T.worn) * (1 - past); if (ours && g) c *= 1 + (T.aim * (Math.min(eye, 90) - 74)) / 74; if (a.cornered) c += a.cornered * 0.3; const own = luckOf(a, g || f, !g) - 6 - (g ? 0 : 4) - ((g || f).crit || 0), more = 1 + (own / 100) * (EXTRA * (a.deep || 1) - 1) + (a.deep ? 0.06 * EXTRA * (a.deep - 1) : 0), less = (t.thick || 1) * (a.beast && a.beast !== 'heavy' ? t.tame || 1 : 1); /* what was learned on top of what everybody has */ const need = type === 'corrosive' ? plate / 2 + t.hp / 0.55 : (plate + t.hp) / (type === 'shock' ? 0.75 : type === 'cryo' ? 0.9 : 1) - (type === 'incendiary' ? 14 : 0);
  return ((clamp(c, 5, 95) / 100) * n * (ours ? (T.hand[g?.base] || 1) * (a.kind === 'mate' ? T.lent[g?.base] || 1 : 1) * (T.type[type] || 1) * (g && bare(t) ? T.rushed[g.base] || 1 : 1) : (T.fear[g || a.beast || a.mind === 'heavy' ? sort(a) : 'iron'] || 1) * (g || a.beast ? 1 : T.blow[f.id] || 1))) / Math.max(1, need / (dmg * 1.04 * more * less) + T.waste);
}
// both sides on paper -> how it stands: above nothing when they are gone before you are. The later, the closer
export function stands(you, mates, foes, T = TUNE) {
  const late = (a) => T.late[sort(a)] || 0, us = [you, ...mates].map((a, i) => ({ a, left: 1, k: i ? T.crew : 1, me: !i, late: late(a) * 0.6 })), them = foes.map((a) => ({ a, left: 1, late: late(a) })).sort((x, y) => x.a.hp + x.a.armor - y.a.hp - y.a.armor); let took = 0, t = 0;
  const rate = new Map(), of = (x, y) => { let m = rate.get(x); if (!m) rate.set(x, (m = new Map())); let v = m.get(y); if (v == null) m.set(y, (v = swing(x, y, T))); return v; }, crowd = 1 + T.crowd * Math.max(0, foes.length - 3);
  while (them.length && t < 60) {
    t += 0.5; for (const u of us) if (u.me || u.left > 0) { let w = clamp(t - u.late, 0, 0.5) * u.k; while (them.length && w > 0) { const v = of(u.a, them[0].a), can = v * w; if (can >= them[0].left) { w -= them[0].left / v; them.shift(); } else { them[0].left -= can; w = 0; } } }
    const pals = us.filter((u) => !u.me && u.left > 0), mine = 1 / (1 + pals.length * T.faced); for (const o of them) { const w = clamp(t - o.late, 0, 0.5) * crowd; if (!w) continue; took += of(o.a, you) * w * mine; for (const p of pals) p.left -= (of(o.a, p.a) * w * (1 - mine)) / pals.length / T.tough; }
  }
  const all = you.hp + you.armor, heal = T.heal * Math.min(0.6, ((you.bag?.bandage || 0) * 0.3 * (you.salve || 1) + (you.bag?.filler || 0) * 0.7) * 0.8 * (you.hpMax / all)) + (0.4 * t * (you.mend || 0)) / all / 3; return -Math.log(Math.max(0.02, took / (1 + heal))) - T.frail * (1 - you.hp / you.hpMax) + (T.count[Math.min(6, foes.length)] || 0) + (T.with[Math.min(3, mates.length)] || 0);
}
const REACH = { irons: 'short', close: 'short', teeth: 'short', long: 'long' };
export const tiltOf = (p, T = TUNE) => (p ? (T.how[p.how] || 0) + (T.ground[p.ground] || 0) + (T[REACH[p.arms]]?.[p.how] || 0) : 0);
export const odds = (you, mates, foes, tilt = 0, T = TUNE) => 1 / (1 + Math.exp(-T.sure * (stands(you, mates, foes, T) - T.even + tilt - T.rich * Math.max(0, worth(you, mates) - T.much))));
// how good what you have on you is, 0 for somebody who has just begun to 1 for the best there is
const DUMMY = { hp: 76, armor: 30, dodge: 0 };
const worth = (you, mates = []) => { const one = (a) => ((a.hpMax + a.armorMax) / 100) * Math.max(0.2, swing(a, DUMMY)), v = one(you) + mates.reduce((n, m) => n + one(m) * 0.25, 0); return Math.log(v / 0.42) / Math.log(7); }; // perks and town gear on top of the best guns: more than 1
export const gradeOf = (you, mates) => clamp(worth(you, mates), 0, 1);
export const goalOf = (mood, you, mates = []) => (GOAL[mood] ?? GOAL.even) + BETTER * (gradeOf(you, mates) - 0.5);
export const moodOf = (roll) => (roll < MOODS[0] ? 'easy' : roll < MOODS[1] ? 'hard' : 'even');
const WORDS = [[0.88, 'YOU’RE MUCH STRONGER'], [0.74, 'YOU’RE STRONGER'], [0.565, 'EVEN'], [0.42, 'THEY’RE STRONGER'], [0, 'THEY’RE MUCH STRONGER']];
export const wordFor = (p) => WORDS.find(([q]) => p >= q)[1];
