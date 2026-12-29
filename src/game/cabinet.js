// Cabinet mode: the machine is public, so every player starts from nothing and
// a game left alone goes back to the start screen. The owner's own save is set
// aside while it is on and put back when it is switched off.
import { forgetProfile } from './profile.js';
import { forgetPaint } from './decals.js';

const KEY = 'motomad-cabinet', OWNER = 'motomad-owner';
const PLAYER = ['motomad-rider', 'motomad-style', 'motomad-career', 'motomad-arsenal', 'motomad-rpg', 'motomad-tips', 'motomad-lesson', 'motomad-season', 'motomad-times', 'motomad-view', 'motomad-field', 'motomad-paint', 'motomad-tally']; // settings belong to the machine, not the player

export const IDLE_S = 60, WARN_S = 15; // hands off this long, then a countdown
export const HELD_S = 180; // a key held down is a rider on the throttle, or something leaning on the panel

export const isCabinet = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

const wipe = () => { PLAYER.forEach((k) => localStorage.removeItem(k)); forgetProfile(); forgetPaint(); };
// only ever clears a player's save on a cabinet
export function newPlayer() { if (isCabinet()) wipe(); }

export function setCabinet(on) {
  if (on === isCabinet()) return on;
  try {
    if (on) {
      if (localStorage.getItem(OWNER) == null) {
        const save = JSON.stringify(Object.fromEntries(PLAYER.map((k) => [k, localStorage.getItem(k)])));
        localStorage.setItem(OWNER, save); if (localStorage.getItem(OWNER) !== save) return false; // not safely stored: touch nothing
      }
      localStorage.setItem(KEY, '1'); wipe();
    } else {
      const save = JSON.parse(localStorage.getItem(OWNER) || '{}');
      wipe(); for (const k of PLAYER) if (save[k] != null) localStorage.setItem(k, save[k]);
      localStorage.removeItem(KEY); localStorage.removeItem(OWNER); forgetProfile();
    }
  } catch (e) { console.warn('cabinet mode unchanged', e); }
  return isCabinet();
}
