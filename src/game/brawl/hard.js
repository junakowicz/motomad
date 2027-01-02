import { loadSettings } from '../settings.js';
import { sharpAfoot } from '../chance.js';
import { ARM_IDS, HIT } from '../skills.js';

// ---------------------------------------------------------------------------
// FIGHT DIFFICULTY, out of the settings: 1 to 10, and 5 is the fight as it was made.
// Who stands there and what they carry stays the same. What changes is
//   aim    per cent they hit more or less often
//   hits   how much every hit of theirs does
//   body   how much life and armour they have, and how much an arm or a leg takes
// Your own numbers never change. It is put on them after the fight has been made up
// (gen.js measures them against a rider of that area) and before anybody says how it
// stands, so the page before a fight already counts it.
// ---------------------------------------------------------------------------
export const STEP = [null,
  { aim: -12, hits: 0.5, body: 0.65 }, { aim: -8, hits: 0.65, body: 0.76 }, { aim: -5, hits: 0.79, body: 0.86 }, { aim: -2, hits: 0.9, body: 0.94 }, { aim: 0, hits: 1, body: 1 },
  { aim: 1, hits: 1.06, body: 1.05 }, { aim: 3, hits: 1.12, body: 1.1 }, { aim: 5, hits: 1.2, body: 1.17 }, { aim: 7, hits: 1.3, body: 1.25 }, { aim: 10, hits: 1.43, body: 1.36 }];
const more = (g, k) => g && { ...g, dmg: g.dmg.map((v) => v * k) };
// What you have learned about aiming, with the kind of weapon you know best. Whoever you meet was made up against a rider of that area; if you
// hit better than that, they do too, by half (sharp in chance.js). It is never less than people there have learned
export const eyeOf = (you) => you.skill + (you.calm || 0) + HIT * Math.max(0, ...ARM_IDS.map((k) => you.arms?.[k] || 0));
export function sharpen(foes, area, you) { const k = sharpAfoot(area, eyeOf(you)) / sharpAfoot(area); if (k > 1) for (const f of foes) { f.skill = Math.round(f.skill * k); f.sure = Math.min(1, (f.sure ?? 1) * k); } return foes; }
export const levelNow = () => loadSettings().fights;
export function harden(foes, level = levelNow()) {
  const H = STEP[level] || STEP[5]; if (H === STEP[5]) return foes;
  for (const f of foes) { f.skill = Math.round(f.skill * (1 + H.aim / 60)); for (const k of ['gun', 'fist', 'sting', 'lob']) if (f[k]) f[k] = more(f[k], H.hits); f.hp = Math.round(f.hp * H.body); f.hpMax = Math.round(f.hpMax * H.body); f.armor = Math.round(f.armor * H.body); f.armorMax = Math.round(f.armorMax * H.body); f.limb *= H.body; }
  return foes;
}
