import { upgradesOn } from '../career.js';
import { addMods, wearMods } from '../rack.js';
import { levelFromXp, perkMods } from '../rpg.js';
import { loadStyle } from '../style.js';
import { getEquippedWeapon, gunAt } from '../weapons.js';
import { rider } from './kinds.js';

export const USE = ['bandage', 'filler', 'powder', 'cans']; // out of the bag, in a fight

// Who you are in a fight on foot: the gun in your hand, what you wear, what is on the bike, what is in the bag.
// trial: { gun: { id, mark }, plate, style } instead of what is in the save (the sandbox)
export function youOf(s, bikeId, trial = null) {
  const style = trial?.style || loadStyle(), w = trial?.gun ? gunAt(trial.gun.id, trial.gun.mark) : getEquippedWeapon(), plate = trial?.plate ?? (upgradesOn(bikeId).armour || 0);
  const mods = addMods(perkMods(s.perks, s.gear), wearMods(style)); return { w, style, plate, mods, mark: w.lvl || 1, you: rider(w, mods, { level: levelFromXp(s.xp), plate, bag: Object.fromEntries(USE.map((k) => [k, s.bag?.[k] || 0])) }) };
}
