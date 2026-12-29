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
  const mods = addMods(perkMods(s.perks, s.gear), wearMods(style)); return { w, style, plate, mods, mark: w.unique ? 3 : w.lvl || 1, you: rider(w, mods, { level: levelFromXp(s.xp), plate, bag: Object.fromEntries(USE.map((k) => [k, s.bag?.[k] || 0])) }) };
}
// The same as a level: what somebody of that level usually has on. Money comes slowly and levels do not, so there are riders who are
// far on and still in the shirt they began in. Whoever waits in the road is never more than AHEAD of that, whatever your level says
export const AHEAD = 3, strength = ({ you, mark = 1 }) => 1 + (you.armorMax - 90) / 20 + 2 * (mark - 1);
