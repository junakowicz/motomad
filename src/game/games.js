// ---------------------------------------------------------------------------
// Several games side by side in one browser. The one that is being played lives
// where it always did, so nothing else in the game knows about this. All others
// lie here, each whole, in a record of its own.
//
// To change games the page puts the present one away, lays out the other one and
// loads itself anew: that way nothing of one game stays in memory for the next.
// Nothing is taken away before its copy has been read back and found equal, and
// a change that was cut short is finished when the page opens again.
// ---------------------------------------------------------------------------
import { cleanName, forgetProfile } from './profile.js';
import { cleanPaint, forgetPaint } from './decals.js';
import { FREE, ownedBikes } from './career.js';
import { cleanSkills, levelFromXp, sound } from './skills.js';
import { lifeOf } from './life.js';
import { firstScrap } from './rpg.js';
import { isCabinet } from './cabinet.js';
import { visiting } from './net/travel.js';
import { DIFFICULTY, difficulty } from './settings.js';

// All that belongs to one game, how hard it is included. The other settings, the camera and the riding lesson belong to whoever sits here
export const PARTS = ['motomad-rider', 'motomad-style', 'motomad-career', 'motomad-career-pts', 'motomad-arsenal', 'motomad-rpg', 'motomad-tips', 'motomad-season', 'motomad-times', 'motomad-field', 'motomad-paint', 'motomad-tally', 'motomad-events', 'motomad-difficulty',
  'motomad-lan-me', 'motomad-lan-out', 'motomad-lan-season']; // who you are to your friends, and the season you host for them
const NOW = 'motomad-game', KEPT = /^motomad-game-([a-z0-9]{4,24})$/, keyOf = (id) => `${NOW}-${id}`;
export const MOST = 9;

const mark = () => Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('').padEnd(4, '0');
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const put = (k, v) => { localStorage.setItem(k, v); if (localStorage.getItem(k) !== v) throw new Error(`not kept: ${k}`); };
const live = () => Object.fromEntries(PARTS.map((k) => [k, localStorage.getItem(k)]).filter(([, v]) => v != null));
const lay = (save) => { for (const k of PARTS) if (save[k] == null) localStorage.removeItem(k); for (const k of PARTS) if (save[k] != null) put(k, save[k]); forgetProfile(); forgetPaint(); };
const kept = (id) => { const g = read(keyOf(id)); return plain(g?.save) ? g : null; };
const state = () => { const s = read(NOW); return typeof s?.on === 'string' ? s : { on: null }; };
export const playing = () => state().on; // the number of the game that is laid out; null as long as there has only ever been one

// ---- what one of them is about, for the list and for the picture ------------------
function about(id, save, at = null) {
  const part = (k) => { try { const v = JSON.parse(save[k]); return plain(v) ? v : {}; } catch { return {}; } }, w = part('motomad-rpg'), who = part('motomad-rider'), c = part('motomad-career');
  const career = { ...c, skills: cleanSkills(c.skills), bikes: [...new Set([...FREE, ...(Array.isArray(c.bikes) ? c.bikes : [])])], tuned: plain(c.tuned) ? c.tuned : {} }, own = ownedBikes(career), a = part('motomad-arsenal');
  return { id, at, name: cleanName(who.name).trim(), bike: own.some((b) => b.id === who.bike) ? who.bike : own[0].id, bikes: own.length, level: levelFromXp(sound(w.xp)), scrap: Number.isFinite(w.scrap) ? w.scrap : firstScrap, rides: w.legsRidden || 0,
    town: typeof w.location === 'string' ? w.location : null, flags: Object.values(plain(w.flags) ? w.flags : {}).filter(Boolean).length, crew: Array.isArray(w.crew) ? w.crew.length : 0,
    career, arsenal: { ...a, owned: { pistol: 1, ...(plain(a.owned) ? a.owned : {}) }, equipped: a.equipped || 'pistol', mounts: plain(a.mounts) ? a.mounts : {} }, style: part('motomad-style'), paint: cleanPaint(part('motomad-paint')), team: !!w.founded, hard: difficulty(part('motomad-difficulty')), wounds: lifeOf(w).wounds };
}
export const blank = () => about(null, {}); // somebody who begins today
// the one you play first, then the others, the last played one before the rest
export function games() {
  const on = state().on, rest = []; for (let i = 0; i < localStorage.length; i++) { const id = KEPT.exec(localStorage.key(i))?.[1]; if (!id || id === on) continue; const g = kept(id); if (g) rest.push(about(id, g.save, Number.isFinite(g.at) ? g.at : 0)); }
  return [about(on, live()), ...rest.sort((a, b) => b.at - a.at)];
}
export const lastGame = () => games()[1] || null;
// somebody else's page, or a public machine: the game there is not yours to put away
export const canChange = () => !isCabinet() && !visiting();

// ---- changing ------------------------------------------------------------------------
const started = (save) => !!save['motomad-rpg'] || !!about(null, save).name; // a game that was called off before it had a name is not kept
// -> true, or false: then nothing has changed
function change(id, save) {
  const was = live(), s = state(), on = s.on || mark(), keep = started(was);
  try {
    if (keep) put(keyOf(on), JSON.stringify({ v: 1, at: Date.now(), save: was }));
    put(NOW, JSON.stringify({ on, to: id })); lay(save); put(NOW, JSON.stringify({ on: id })); localStorage.removeItem(keyOf(id)); return true;
  } catch (e) {
    console.warn('the game was not changed', e);
    try { lay(was); if (s.on) put(NOW, JSON.stringify({ on: s.on })); else localStorage.removeItem(NOW); if (keep) localStorage.removeItem(keyOf(on)); } catch { /* the copy stays where it is */ }
    return false;
  }
}
export function playGame(id) { if (!canChange() || id === state().on) return false; const g = kept(id); return !!g && change(id, g.save); }
export const full = () => games().length >= MOST;
export function newGame() { return canChange() && !full() && change(mark(), {}); }
// for good. Never the one that is being played
export function deleteGame(id) { if (!KEPT.test(keyOf(id)) || id === state().on) return false; localStorage.removeItem(keyOf(id)); return true; }

// a change that was cut short: the page went away in the middle of it. The copies are whole, so it is done again
export function settle() { finish(); try { handOut(); } catch (e) { console.warn('the difficulty stays with the settings', e); } }
function finish() { const s = state(); if (!s.to || s.to === s.on) return; try { const g = kept(s.to); if (!g && !kept(s.on)) { put(NOW, JSON.stringify({ on: s.on })); return; } lay(g ? g.save : {}); put(NOW, JSON.stringify({ on: s.to })); if (g) localStorage.removeItem(keyOf(s.to)); } catch (e) { console.warn('the change of games is not finished', e); } }
// from when all games had one difficulty: each one there is by now keeps it, and only then it goes from the settings
function handOut() {
  const s = read('motomad-settings'); if (!plain(s) || !DIFFICULTY.some((k) => k in s)) return; const d = JSON.stringify(difficulty(s)), ids = Array.from({ length: localStorage.length }, (_, i) => KEPT.exec(localStorage.key(i))?.[1]).filter(Boolean);
  for (const id of ids) { const g = kept(id); if (g && g.save['motomad-difficulty'] == null) put(keyOf(id), JSON.stringify({ ...g, save: { ...g.save, 'motomad-difficulty': d } })); }
  if (localStorage.getItem('motomad-difficulty') == null) put('motomad-difficulty', d); for (const k of DIFFICULTY) delete s[k]; put('motomad-settings', JSON.stringify(s));
}
// another window has changed the game: this one would write the old one over it
export function watch(gone) { const on = state().on, f = (e) => { if (e.key === NOW && state().on !== on && !state().to) gone(); }; window.addEventListener('storage', f); return () => window.removeEventListener('storage', f); }
