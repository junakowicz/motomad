// Who is riding: the name on the results board and the machine they start on.
// No name saved yet means this is a first run, and the game opens on setup.
import { BIKES } from './bikes.js';

const KEY = 'motomad-rider';
export const NAME_MAX = 12;
export const cleanName = (s) => String(s ?? '').toUpperCase().replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/ {2,}/g, ' ').replace(/^ /, '').slice(0, NAME_MAX);

let mem = null; // also what private mode falls back on
export function loadProfile() {
  if (mem) return mem;
  let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* first run */ }
  return (mem = { name: cleanName(raw?.name).trim(), bike: BIKES.some((b) => b.id === raw?.bike) ? raw.bike : 'gp500' });
}
export function saveProfile(patch) {
  mem = { ...loadProfile(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* private mode */ }
  return mem;
}
export const forgetProfile = () => { mem = null; }; // read the save again next time
// the race itself always calls the player 'YOU'; screens show this instead
export const riderName = () => loadProfile().name || 'YOU';
