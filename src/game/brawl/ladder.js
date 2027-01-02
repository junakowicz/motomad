import { sharpAfoot, slight } from '../chance.js';
import { foe } from './kinds.js';

// ---------------------------------------------------------------------------
// THE PIT: three towns have one, and somebody there who asks if you want to
// fight tonight. Four fights in each, one harder than the last. Win, and the
// next one is waiting; lose or walk out, and the same one is. One fight a town,
// and then not again until you have ridden a leg, as with the hunt (quarry.js).
//
//   the save   rpg.pit { rung: { town: how many you have won there }, last: { town: legs ridden when you last fought } }
//              Read it through pitOf(): old saves and broken ones come out right.
//
// Nobody has to come here to finish anything.
//   host   who asks      pay, xp   for a win. A leg pays 25 to 100 for as long a time
//   top    what the last one gives you, once: things from the bag
//   who    a rider of theirs you may know from the road (wildcards.js), and their name
//   up     life, armour and limbs; hits: what they do to you
//   more   what else is in there when you bring your riders: pitSide.js. Alone it is always what stands here
// ---------------------------------------------------------------------------
const some = (n, k, o) => Array.from({ length: n }, () => [k, o]);
export const PITS = {
  ember: { area: 1, host: 'moth', hue: 0x9c2f22, top: { bandage: 2 }, rungs: [
    { name: 'THREE COYOTES', pay: 18, xp: 20, ground: { low: 5, tall: 2 }, them: some(3, 'coyote'), more: { many: 'COYOTES', kin: 'coyote', most: 7, miss: [0.69, 0.41, 0.57] } },
    { name: 'THE OLD ONE', sharp: 0.64, pay: 26, xp: 25, ground: { low: 5, tall: 2 }, them: [['old'], ...some(2, 'coyote')], more: { kin: 'coyote', most: 7, miss: [0.06, -0.2, -0.13] } },
    { name: 'TWO OF THE REDLINE', sharp: 0.8, pay: 36, xp: 35, power: 'red', ground: { low: 8, tall: 2 }, them: [['shooter', { up: 1.1, hits: 1.15, who: 'fuse', name: 'FUSE' }], ['rusher', { up: 1.1, hits: 1.15, who: 'double', name: 'DOUBLE SHIFT' }]], more: { many: 'OF THE REDLINE', cloth: 'red', arms: ['smg', 'pistol', 'scatter'], most: 7, miss: [0.17, -0.18, 0.02] } },
    { name: 'THE DOORMAN', sharp: 1, pay: 50, xp: 50, ground: { low: 7, tall: 3 }, them: [['heavy', { up: 1.5, hits: 1.25, name: 'THE DOORMAN' }]], more: { cloth: 'rust', arms: ['pistol', 'scatter', 'pistol'], most: 6, miss: [0.43, 0.2, 0.4] } },
  ] },
  neon: { area: 4, host: 'zero', hue: 0x7a2aa0, top: { filler: 1 }, rungs: [
    { name: 'SIX PIT RATS', pay: 30, xp: 30, ground: { low: 5, tall: 2 }, them: some(6, 'rat', { up: 1.35, hits: 1.35 }), more: { many: 'PIT RATS', kin: 'rat', o: { up: 1.35, hits: 1.35 }, most: 8, miss: [0.14, -0.15, -0.34] } },
    { name: 'THE NIGHT SHIFT', pay: 42, xp: 40, power: 'red', ground: { low: 8, tall: 2 }, them: [['rusher', { up: 1.1, who: 'double', name: 'DOUBLE SHIFT' }], ['sprayer', { up: 1.1, who: 'blink', name: 'BLINK' }], ['shooter', { up: 1.1, who: 'twitch', name: 'TWITCH' }]], more: { cloth: 'red', arms: ['pistol', 'smg', 'scatter'], most: 7, miss: [-0.3, -0.38, 0.07] } },
    { name: 'TWO SCORPIONS', pay: 55, xp: 50, ground: { low: 5, tall: 2 }, them: some(2, 'scorpion', { up: 1.6, hits: 1.6 }), more: { many: 'SCORPIONS', kin: 'scorpion', o: { up: 1.6, hits: 1.6 }, most: 6, miss: [0.26, -0.02, 0.25] } },
    { name: 'THE LANDLORD', pay: 70, xp: 65, ground: { low: 7, tall: 3 }, them: [['heavy', { up: 1.3, hits: 1.25, name: 'THE LANDLORD' }], ...some(2, 'rat', { up: 1.5, hits: 1.4 })], more: { kin: 'rat', o: { up: 1.5, hits: 1.4 }, most: 7, miss: [0.45, 0.28, 0.5] } },
  ] },
  lowwater: { area: 5, host: 'ballast', hue: 0x3a6a70, top: { filler: 1, bandage: 2 }, rungs: [
    { name: 'THREE LIZARDS', pay: 45, xp: 45, ground: { low: 5, tall: 2 }, them: some(3, 'lizard', { up: 1.6, hits: 1.5 }), more: { many: 'LIZARDS', kin: 'lizard', o: { up: 1.6, hits: 1.5 }, most: 7, miss: [-0.04, -0.14, 0.45] } },
    { name: 'THE CLEARCUT', pay: 60, xp: 55, power: 'cut', ground: { low: 8, tall: 2 }, them: [['rusher', { up: 1.4, hits: 1.1, who: 'kindling', name: 'KINDLING' }], ['sprayer', { up: 1.4, hits: 1.1, who: 'clean', name: 'MR. CLEAN' }], ['shooter', { up: 1.4, hits: 1.1, aims: 1, who: 'stump', name: 'STUMP' }], ['marksman', { up: 1.4, hits: 1, aims: 1, who: 'ash', name: 'FOREMAN ASH' }]], more: { cloth: 'cut', arms: ['pistol', 'scatter', 'smg'], most: 7, miss: [0.27, 0.51, 0.9] } },
    { name: 'THREE SCORPIONS', pay: 75, xp: 70, ground: { low: 6, tall: 2 }, them: some(3, 'scorpion', { up: 1.4, hits: 1.1 }), more: { many: 'SCORPIONS', kin: 'scorpion', o: { up: 1.4, hits: 1.1 }, most: 7, miss: [0.28, 0.55, 1.12] } },
    { name: 'THE FLOODGATE', pay: 95, xp: 90, ground: { low: 7, tall: 3 }, them: [['heavy', { up: 1.8, hits: 1.4, name: 'THE FLOODGATE' }], ['marksman', { up: 1.3, who: 'salt', name: 'SALT' }]], more: { cloth: 'moss', arms: ['pistol', 'rail', 'scatter'], most: 7, miss: [0.05, -0.03, 0.1] } },
  ] },
};
for (const P of Object.values(PITS)) for (const R of P.rungs) Object.assign(R, { area: P.area, sharp: R.sharp || sharpAfoot(P.area) }); // sharp: some of them have learned more than most people there
export const aims = (f, R) => { f.sure = R.sharp ?? 1; f.skill = Math.round(f.skill * f.sure); return slight(f, R.area); }; // as well as people there have learned to
export const foesOf = (R) => R.them.map(([k, o]) => aims(foe(k, o), R));

// a name on a poster, in the middle of a sentence
const KNOWN = /\b(redline|clearcut|doorman|landlord|floodgate|bailiff)\b/g;
export const inWords = (n) => n.toLowerCase().replace(KNOWN, (m) => m[0].toUpperCase() + m.slice(1));
