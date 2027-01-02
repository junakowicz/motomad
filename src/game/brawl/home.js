import { NORM, sharpAfoot } from '../chance.js';
import { addMods } from '../mods.js';
import { perkMods } from '../perks.js';
import { FROM, gunAt } from '../weapons.js';
import { rider } from './kinds.js';
import { mate } from './mates.js';

// ---------------------------------------------------------------------------
// WHO IS AT HOME WHERE. The wasteland gets harder from area 1 to area 6
// (regions.js). People and animals in a fight are made to be a match for a rider
// who belongs in their area, and never for you: HOME says what such a rider has,
// and has learned (arms, and a perk or two).
// match.js then says how it really stands between them and you, and the page
// before the fight says it in words. So you can go anywhere, and two areas too
// early you lose; and where you began, people become easy and have little.
//
//   homeSide(area)   that rider, and the riders with them, as gen.js wants them: { you, mates }
//   CAP[area]        the best that somebody there can have: which guns (the words in
//                    gen.js, and FROM in weapons.js), their mark, plates, clothes, what they hit with,
//                    aim: how much better they hit for it, sharp: how much they have learned about aiming (chance.js)
//   RICH[area]       how much more they have on them than somebody in area 1
// ---------------------------------------------------------------------------
const HOME = {
  1: { gun: 'pistol', mark: 1, level: 1, plate: 0, wear: {}, bag: {}, crew: [] },
  2: { gun: 'smg', mark: 1, level: 5, plate: 1, arms: { short: 3 }, wear: { plate: 12 }, bag: { bandage: 1 }, crew: [] },
  3: { gun: 'scatter', mark: 2, level: 8, plate: 2, arms: { long: 5 }, wear: { plate: 34, lean: 0.95 }, bag: { bandage: 1 }, crew: [['pip', {}]] },
  4: { gun: 'scatter', mark: 3, level: 11, plate: 2, arms: { long: 6, focus: 2 }, wear: { plate: 46, lean: 0.95 }, perks: ['softspots'], bag: { bandage: 2 }, crew: [['pip', { plate: 1 }], ['birch', { gun: 'smg', plate: 1 }]] },
  5: { gun: 'rail', mark: 3, level: 15, plate: 3, arms: { long: 7, focus: 3 }, wear: { plate: 62, lean: 0.97 }, perks: ['softspots', 'longsight'], bag: { bandage: 2 }, crew: [['pip', { gun: 'smg', mark: 2, plate: 2 }], ['birch', { gun: 'rail', plate: 3 }]] },
  6: { gun: 'rail', mark: 3, level: 18, plate: 3, arms: { long: 8, short: 3, focus: 3 }, wear: { plate: 75, lean: 0.97, life: 15 }, perks: ['softspots', 'longsight', 'sidestep'], bag: { bandage: 2, filler: 1 }, crew: [['pip', { gun: 'smg', mark: 2, plate: 3 }], ['birch', { gun: 'rail', mark: 2, plate: 3 }], ['sluice', { gun: 'scatter', mark: 2, plate: 3 }]] },
};
export const homeSide = (area) => { const H = HOME[area] || HOME[1]; return { you: rider(gunAt(H.gun, H.mark), addMods(perkMods(H.perks || []), H.wear), { level: H.level, plate: H.plate, arms: H.arms, bag: H.bag }), mates: H.crew.map(([id, o]) => mate(id, { ...o, yours: NORM[H === HOME[area] ? area : 1] }).a) }; };

const WORDS = { irons: 1, pistols: 1, close: FROM.scatter, spray: FROM.smg, long: FROM.rail, lob: FROM.thumper, mixed: FROM.scatter };
export const CAP = Object.fromEntries([[1, 1, 1, 2, 1, 3, 0, 0], [2, 1, 1, 3, 1, 3, 1, 1], [3, 2, 2, 3, 2, 4, 2, 2], [4, 2, 2, 4, 2, 4, 2, 4], [5, 3, 3, 4, 2, 5, 2, 8], [6, 3, 3, 4, 2, 5, 2, 9]].map(([a, mark, plate, suit, lid, stars, blow, aim]) => [a, { area: a, aim, sharp: sharpAfoot(a), mark, plate, suit, lid, stars, blow, arms: Object.keys(WORDS).filter((w) => WORDS[w] <= a), big: ['smg', 'scatter'].filter((g) => FROM[g] <= a) }]));
export const RICH = { 1: 1, 2: 1.3, 3: 1.6, 4: 2, 5: 2.5, 6: 3 };
