import { getBike } from './bikes.js';
import { applyUpgrades, upgradesOn } from './career.js';
import { tuneBike } from './gear.js';
import { ROADS, perkMods } from './rpg.js';

// ---------------------------------------------------------------------------
// How long a road takes, and what a long haul is worth. PAR was measured: every road both ways on the real physics, with nobody else on
// it, by somebody who rides carefully, once on the first bike (54 m/s) and once on the fastest (105). What is in between follows the top
// speed, and is right to within a few seconds on asphalt and ten on dirt. A clock is never tighter than that careful rider.
// ---------------------------------------------------------------------------
export const PAR = { riviera: [170, 125], valley: [177, 112], cliffs: [161, 111], isla: [192, 132], corniche: [185, 139], canyon: [169, 117], kampong: [137, 109], neo: [228, 145], mojave: [153, 136], firebreak: [145, 122], saltpan: [142, 115], mangrove: [187, 157], quarry: [172, 150], dunecoast: [154, 136], seacliffs: [159, 119], ascent: [175, 132], canal: [167, 142], mirrors: [192, 152], sporewood: [173, 153], launch: [187, 145], model: [177, 138], drip: [160, 136], spine: [191, 153], pulse: [176, 131], skin: [179, 151], draft: [181, 140], pipe: [158, 119] };
const LOW = 54, TOP = 105;
export function parOf(track, top = LOW) { const [a, b] = PAR[track] || [175, 135], c = (a - b) / (1 / LOW - 1 / TOP); return a + c * (1 / Math.max(40, top) - 1 / LOW); }
export const topOf = (bikeId, s) => tuneBike(applyUpgrades(getBike(bikeId), upgradesOn(bikeId)), perkMods(s.perks || [], s.gear || []), { rain: false, dirt: false }).topSpeed;
// how much more than that careful rider gets, with a dozen others in the way, and seconds for every road on top
export const ROOM = { fair: [1.08, 12], tight: [1.02, 6] }, MORE = 45;
export const clockFor = (tracks, bikeId, s, how = 'fair') => { const [f, more] = ROOM[how] || ROOM.fair, top = topOf(bikeId, s); return Math.round(tracks.reduce((a, t) => a + parOf(t, top) * f + more, 0) / 5) * 5; };

// minutes for a rider like most, with the loading and the pages: about two and a half for a road, one and a half for a fight
export const minutesOf = (tracks, fights) => tracks.reduce((a, t) => a + parOf(t, 60) * 0.95 / 60 + 0.45, 0) + fights * 1.7 + 0.4;

// ---- what it brings at the end. An ordinary ride brings somebody like most about 85 scrap and 350 xp in 3.2 minutes, and half of that is for the place, which every
// road here pays as well (tools/purse.js plays that through). A finished haul brings a little more scrap for the same time, and a good deal more xp: BETTER
export const RIDE = { min: 3.2, scrap: 85, xp: 350, place: 31, placeXp: 195, fight: 8, fightXp: 20 }, BETTER = { scrap: 1.28, xp: 1.55 };
export function worthOf(tracks, fights) {
  const m = minutesOf(tracks, fights) / RIDE.min, n = tracks.length, r = (v, k) => Math.max(k, Math.round(v / k) * k);
  return { scrap: r(m * RIDE.scrap * BETTER.scrap - n * RIDE.place - fights * RIDE.fight, 5), xp: r(m * RIDE.xp * BETTER.xp - n * RIDE.placeXp - fights * RIDE.fightXp, 10) };
}
export const ROAD = Object.fromEntries(ROADS.map((r) => [r.trackId, r]));
