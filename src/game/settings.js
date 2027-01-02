// Difficulty settings, persisted to localStorage. Each dial maps to a
// rate multiplier the game consumes: 0 disables the hazard entirely.

const KEY = 'motomad-settings', HARD = 'motomad-difficulty';

// 0 is OFF, 5 is the game as tuned, 10 is two and a half times that
export const LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
// how well the other riders ride: there is no OFF, somebody has to race you
export const SKILL_LEVELS = LEVELS.slice(1);
const NORMAL = 5;
const RATE = [0, 0.15, 0.3, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2.1, 2.5];

// how fast launcher towers, gunships and the door gunner cycle their rockets
export const MISSILE_MULT = RATE;
// how eagerly AI riders draw and shoot their pistols
export const AGGRO_MULT = RATE;

// lines of picture the 3D world is drawn at; AUTO is full sharpness, eased off
// only when the machine cannot keep up
export const RES_STOPS = ['auto', 720, 480, 360, 240];
export const lowRes = (res) => res !== 'auto' && res <= 480;

// people drawn as small cubes that can be shot away, or smooth as they were
export const BODY_STOPS = ['voxel', 'smooth'];
// what a hit does to a body of cubes: everything, everything but the blood, or nothing
export const WOUND_STOPS = ['full', 'dry', 'off'];

// how finely the world is cut and how far it is drawn; what each level means is
// in detail.js. AUTO finds out what the machine can do and remembers it
export const DETAIL_STOPS = ['auto', 'high', 'medium', 'low', 'lowest', 'potato'];

// Set how many real pixels a canvas `h` CSS pixels tall gets. `cap` is what AUTO
// would use. Low settings snap to whole screen pixels, so every block is the
// same size, and are scaled up without smoothing.
export function fitPixels(renderer, h, cap, res = loadSettings().res) {
  const dpr = window.devicePixelRatio || 1, low = lowRes(res);
  const pr = res === 'auto' ? cap : low ? dpr / Math.max(1, Math.round(h * dpr / res)) : res / h;
  renderer.domElement.style.imageRendering = low ? 'pixelated' : '';
  renderer.setPixelRatio(Math.min(cap, pr));
  return Math.min(cap, pr);
}

// saves from when the dials had four named stops
const NAMED = { off: 0, low: 3, normal: 5, high: 8 };
const level = (v) => {
  const n = NAMED[v] ?? v;
  return LEVELS.includes(n) ? n : NORMAL;
};

// How hard it is belongs to the game that is played, so it has a record of its own (games.js). All the
// rest belongs to the computer. In saves from before that, they stand among the settings
export const DIFFICULTY = ['riding', 'fights', 'missiles', 'aggression'];
export const difficulty = (d) => ({ riding: level(d?.riding) || NORMAL, fights: level(d?.fights) || NORMAL, missiles: level(d?.missiles), aggression: level(d?.aggression) }); // fights: what it does is in brawl/hard.js

export function loadSettings() {
  let s = {};
  try {
    s = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch { /* unreadable save: fall back to normal */ }
  let d = s; try { d = JSON.parse(localStorage.getItem(HARD)) || s; } catch { /* the same */ }
  return { ...s, ...difficulty(d),
    res: RES_STOPS.includes(s.res) ? s.res : 'auto', detail: DETAIL_STOPS.includes(s.detail) ? s.detail : 'auto', fps: s.fps === true,
    bodies: BODY_STOPS.includes(s.bodies) ? s.bodies : 'voxel', wounds: WOUND_STOPS.includes(s.wounds) ? s.wounds : 'full' };
}

export function saveSettings(s) {
  const { riding, fights, missiles, aggression, ...rest } = s;
  localStorage.setItem(HARD, JSON.stringify(difficulty(s))); localStorage.setItem(KEY, JSON.stringify(rest));
  globalThis.dispatchEvent?.(new Event('motomad-settings')); // the FPS meter is on every screen and hears it at once
}
