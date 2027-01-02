import { loadProfile, cleanName } from '../profile.js';
import { ON_BIKE, applyUpgrades, loadCareer, topOf, upgradesOn } from '../career.js';
import { getBike } from '../bikes.js';
import { tuneBike } from '../gear.js';
import { loadStyle, playerLook, styledColors } from '../style.js';
import { known, addMods, wearMods } from '../rack.js';
import { tallyMods } from '../tally.js';
import { ARM_IDS, IDS, LIKE, TOP, mostOf } from '../skills.js';
import { artOf, cleanPaint, loadPaint } from '../decals.js';
import { loadRpg } from '../rpg.js';
import { BIKE_GUNS, fittedBikeGun, getEquippedWeapon, gunModel, LOST, UNIQUES, WEAPONS } from '../weapons.js';

// ---------------------------------------------------------------------------
// What the others need to know about a rider to draw them and to race them
// fairly: the name, the machine and what has been done to it, clothes, paint
// and guns. It comes from another computer, so whatever is read out of a card
// goes through the same checks as a save: nothing in it is taken on trust.
// ---------------------------------------------------------------------------
const PLAIN = { draft: 1, gunCd: 1, armour: 1, selfStun: 1, focus: 1, gunStun: 1 };
const num = (v, a, b, d) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d);
const TINT = { kinetic: 0xffc23a, incendiary: 0xff5a1a, shock: 0x38c8ff, corrosive: 0x9be02a, cryo: 0x9db4ff };

// A card counts what a mechanic has done in the three steps there used to be, halves and all.
// So one from a page that still has three is read right here, and ours is not worth double over there
const STEPS = 3, asCard = (up) => ({ ...up, ...Object.fromEntries(ON_BIKE.map((k) => [k, (up[k] * STEPS) / topOf(k)])) });
export function myCard() {
  const p = loadProfile(), up = asCard(upgradesOn(getBike(p.bike).id)), st = loadStyle(), paint = loadPaint(), w = getEquippedWeapon();
  return { v: 1, name: p.name || 'RIDER', bike: p.bike, up, mods: addMods(addMods(PLAIN, wearMods(st)), tallyMods()), style: st, paint: { v: 1, logo: loadRpg().founded ? paint.logo : null, who: { me: artOf(paint, 'me') } }, gun: { id: w.id, lvl: w.lvl || 1 }, auto: fittedBikeGun(), arms: Object.fromEntries(ARM_IDS.map((k) => [k, loadCareer().skills?.[k] || 0])) };
}

const real = (g) => (WEAPONS[g?.id] || UNIQUES[g?.id] || LOST[g?.id] ? { id: g.id, lvl: Math.round(num(g.lvl, 1, 3, 1)) } : { id: 'pistol', lvl: 1 });
// the gun as it is drawn in somebody's hand, and what they own as far as anybody can see
export const gunOfCard = (g) => { const { id, lvl } = real(g); return { weaponId: gunModel(id), weaponLvl: lvl, tint: TINT[UNIQUES[id]?.damageType] ?? null }; };
export const armsOf = (c) => ({ owned: { [c.arm.id]: c.arm.lvl }, mounts: c.auto ? { [c.auto.id]: c.auto.lvl } : {} });

// a card as it may be used
export function readCard(c) {
  const up = {}, mods = { ...PLAIN }; for (const k of ON_BIKE) up[k] = Math.round((num(c?.up?.[k], 0, STEPS, 0) * topOf(k)) / STEPS); for (const k of IDS) up[k] = num(c?.up?.[k], 0, LIKE[TOP], 0); // what they have learned comes in halves and thirds (skills.js)
  up.skills = Object.fromEntries(ARM_IDS.map((k) => [k, Math.round(num(c?.arms?.[k], 0, mostOf(k), 0))])); // how well they shoot, for the rivals (keepup.js)
  for (const [k, v] of Object.entries(c?.mods || {})) if (/^[a-zA-Z]{2,12}$/.test(k) && Number.isFinite(v)) mods[k] = k === 'plate' || k === 'life' ? num(v, -60, 400, 0) : num(v, 0.4, 2.5, 1);
  const bike = getBike(c?.bike), st = known(c?.style && typeof c.style === 'object' ? c.style : {}) || {}, auto = BIKE_GUNS[c?.auto?.id] ? { id: c.auto.id, lvl: Math.round(num(c.auto.lvl, 1, 3, 1)) } : null;
  return { name: cleanName(c?.name).trim() || 'RIDER', bike, up, mods, look: playerLook(st), colors: styledColors(bike.colors, st), paint: { ...cleanPaint(c?.paint), ...(!c?.paint?.logo && { logo: null }) }, auto,
    arm: real(c?.gun), gun: gunOfCard(c?.gun), plate: 90 + 30 * up.armour + (mods.plate || 0), life: 100 + (mods.life || 0) };
}

// the machine they really have under them, on this road and in this weather
export const machineOfCard = (card, { rain, dirt }) => { const b = tuneBike(applyUpgrades(card.bike, card.up), card.mods, { rain, dirt }); return rain ? { ...b, grip: b.grip * 0.84 } : b; };
