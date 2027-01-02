import { loadCareer, upgradesOn } from '../career.js';
import { addMods, wearMods } from '../rack.js';
import { levelFromXp, perkMods } from '../rpg.js';
import { loadStyle } from '../style.js';
import { withYou } from '../faction.js';
import { BLOWS, blowLvl, blowOf, chosen, ownBlows } from '../melee.js';
import { getEquippedWeapon, gunAt, loadArsenal, lvlOf } from '../weapons.js';
import { footBlow, footGun, rider } from './kinds.js';

const KIND = ['pistol', 'smg', 'scatter', 'rail', 'thumper'];
export const USE = ['bandage', 'filler', 'powder', 'cans']; // out of the bag, in a fight

// Who you are in a fight on foot: the gun in your hand, what you wear, what is on the bike, what is in the bag.
// guns, blows: everything else you have with you, to change to in the fight (rules.js draw). What is with one of your riders is with them.
// trial: { gun: { id, mark }, guns, blow: { id, mark }, plate, arms: the weapon skills, perks, style } instead of what is in the save (the sandbox)
export function youOf(s, bikeId, trial = null) {
  const style = trial?.style || loadStyle(), w = trial?.gun ? gunAt(trial.gun.id, trial.gun.mark) : getEquippedWeapon(), plate = trial?.plate ?? (upgradesOn(bikeId).armour || 0);
  const arms = trial?.arms || loadCareer().skills, mods = addMods(perkMods(s.perks, s.gear), wearMods(style)), level = levelFromXp(s.xp), you = rider(w, mods, { level, plate, arms, bag: Object.fromEntries(USE.map((k) => [k, s.bag?.[k] || 0])) });
  const a = loadArsenal(), rest = trial?.gun ? trial.guns || [] : withYou(s, a).map((id) => ({ id, mark: lvlOf(a.owned[id]) })), b = trial?.gun ? trial.blow : null; you.guns = [you.gun, ...rest.filter((q) => q.id !== w.id).map((q) => footGun(gunAt(q.id, q.mark), mods)).sort((p, q) => KIND.indexOf(p.base) - KIND.indexOf(q.base))];
  you.blows = trial?.gun ? BLOWS.map((id) => footBlow(blowOf(id, b?.mark || 1, level), mods)) : ownBlows(a).map((id) => footBlow(blowOf(id, blowLvl(a, id), level), mods)); you.fist = you.blows.find((q) => q.id === (trial?.gun ? b?.id || 'iron' : chosen(a))) || you.blows[0];
  return { w, style, plate, mods, mark: w.lvl || 1, you };
}
