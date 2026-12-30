import { loadSettings } from './settings.js';

// ---------------------------------------------------------------------------
// DETAIL: how much of the picture this machine is asked to draw. The race is the
// same at every level: same road, same solids, same rivals, same dangers. What
// changes is how finely things are cut, how far small things are drawn, and what
// the light and the lens do.
//
// `now` holds the numbers of the level in force. Most of them are read afresh in
// every frame, so a step down in the middle of a race shows at once; the ones
// marked (load) are built into shaders and geometry and wait for the next race.
//
//   px      a rider's double may be this many pixels coarse (lod.js)
//   kit     faces of buildings and wrecks smaller than this many pixels are left out
//   grow    how far plants and litter are drawn, times what each of them asks for
//   thick   how many of the small ones are planted (load)
//   far     drawing distance and fog, times what the track asks for
//   land    metres from which the ground is drawn with a quarter of the triangles
//   soft    metres of ground in the depth pass that lets dust fade out softly; 0 skips the pass
//   sun     lines of the shadow map; 0 for no shadow map at all
//   reach   half the width of the ground it covers, m
//   packSun riders cast real shadows up to here, m; 0 gives them a round one
//   still   the shadow map is drawn anew only after so many metres; 0 is every frame
//   lens    2 everything, 1 without occlusion and with half the smoothing, 0 bloom and grade only, -1 the least bloom there is, -2 grade only
//   bake    size of the baked surface tiles (load)
//   sky     size of the painted sky (load)
//   paint   size of the sheet with everybody's paint on it (load)
//   bits    grains of dust in the air at the height of a storm
//   few     how much of smoke, sparks, embers and splinters is left, 1 all of it
//   lines   the most lines of picture AUTO resolution gives, at least when starting
//   floor   and the fewest it goes down to
//   lean    (load) for machines that run out of room: POTATO. Rivals exist only as their doubles (lod.js), what is
//           solid is painted with one look at the grime (materials.js), and nothing has a relief picture (surfaces.js).
//           It counts as rank 0, so whatever asks for a rank treats it like LOWEST
// ---------------------------------------------------------------------------
export const LEVELS = {
  high: { rank: 3, px: 0.9, kit: 0.8, grow: 1, thick: 1, far: 1, land: 1e9, soft: 260, sun: 4096, reach: 105, packSun: 75, still: 0, lens: 2, bake: 1024, sky: [4096, 2048], bits: 20000, lines: 0 },
  medium: { rank: 2, px: 1.4, kit: 1.7, grow: 0.8, thick: 1, far: 0.86, land: 210, soft: 110, sun: 2048, reach: 62, packSun: 40, still: 0, lens: 1, bake: 1024, sky: [4096, 2048], bits: 8000, lines: 0 },
  low: { rank: 1, px: 2.2, kit: 2.8, grow: 0.55, thick: 0.6, far: 0.68, land: 95, soft: 0, sun: 1024, reach: 62, packSun: 0, still: 10, lens: 0, bake: 512, sky: [4096, 2048], bits: 3000, lines: 720 },
  lowest: { rank: 0, px: 3.2, kit: 4.5, grow: 0.38, thick: 0.4, far: 0.5, land: 50, soft: 0, sun: 0, reach: 62, packSun: 0, still: 10, lens: -1, bake: 512, sky: [4096, 2048], bits: 1200, lines: 540 },
  potato: { rank: 0, px: 3.2, kit: 4.5, grow: 0.38, thick: 0.28, far: 0.5, land: 50, soft: 0, sun: 0, reach: 62, packSun: 0, still: 10, lens: -2, bake: 256, sky: [2048, 1024], paint: 256, bits: 400, few: 0.4, lines: 360, floor: 280, lean: true },
};
for (const k in LEVELS) LEVELS[k] = { paint: LEVELS[k].rank > 1 ? 1024 : 512, few: 1, floor: 400, lean: false, ...LEVELS[k] };
// how far the eye reaches on a road that asks for d metres. Never so short that a
// rival or a falling tower comes out of the haze too late to do something about it
export const sight = (d) => Math.max(Math.min(d, 420), d * now.far);
export const ORDER = ['high', 'medium', 'low', 'lowest', 'potato'];
// that many of n, at least one
export const fewer = (n) => (now.few < 1 ? Math.max(1, Math.round(n * now.few)) : n);
export const now = { id: 'high', ...LEVELS.high };
export function useLevel(id) { Object.assign(now, LEVELS[id], { id }); document.documentElement.toggleAttribute('data-lite', now.rank < 2); return now; } // the pages have costly layers too

// ---- AUTO -------------------------------------------------------------------
// What this machine is: asked once, by name. Only a first guess; what races on it
// teach counts for more.
const KEY = 'motomad-detail';
let chip = null;
function chipName() {
  if (chip !== null) return chip; chip = '';
  try { const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'), x = gl?.getExtension('WEBGL_debug_renderer_info'); chip = String((x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) || gl?.getParameter(gl.RENDERER) || ''); gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* no name, no guess */ }
  return chip;
}
export function guess(name = chipName(), cores = navigator.hardwareConcurrency || 4, touch = matchMedia('(pointer: coarse)').matches) {
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(name)) return 'potato'; // no graphics card at all
  if (touch) return /apple gpu|apple m\d|adreno.*[78]\d\d|mali-g7[1-9]\d|immortalis/i.test(name) ? 'medium' : 'low';
  if (/nvidia|geforce|rtx|gtx|quadro|radeon (rx|pro)|apple m\d|arc\(tm\) [ab]\d|arc a\d/i.test(name)) return cores > 4 ? 'high' : 'medium';
  if (/iris.*xe|radeon.*(6|7|8)\d\dm|arc/i.test(name)) return 'medium';
  if (/intel|hd graphics|uhd|iris|mali|adreno|powervr|radeon|vega/i.test(name)) return 'low';
  return cores > 6 ? 'high' : 'medium';
}
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const write = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* then it learns again */ } };
// A race that never came up: a note is left before one is built, and taken away as soon as there is a picture or
// somebody leaves in good order. One that still lies there on another day means that the page died under it
const PAGE = Math.random().toString(36).slice(2), tabId = () => { try { let t = sessionStorage.getItem('motomad-tab'); if (!t) sessionStorage.setItem('motomad-tab', (t = PAGE)); return t; } catch { return PAGE; } };
const mine = () => { const m = read(); if (m.chip !== chipName()) { for (const k in m) delete m[k]; m.chip = chipName(); } return m; };
export const loading = (level, auto) => { const m = mine(); delete m.fell; m.load = { level, auto, page: PAGE, tab: tabId(), at: Date.now() }; write(m); };
export const loaded = () => { const m = read(); if (m.load?.page === PAGE) { delete m.load; write(m); } };
export function failed(level, auto) { const m = mine(); delete m.load; if (auto) { m.bad ||= {}; m.bad[level] = (m.bad[level] || 0) + 1; m.level = 'potato'; m.good = 0; m.tried = false; } else m.fell = level; write(m); } // picked by hand: the dial is the player's, they are only told (fellOn)
const LONG = 25000, GONE = 90000; // this long and somebody gave up on it; this long and no other window can still be at it
globalThis.addEventListener?.('pagehide', () => { const l = read().load; if (l && l.page === PAGE && Date.now() - l.at < LONG) loaded(); });
function look() { const l = read().load; if (l && l.page !== PAGE && (l.tab === tabId() || Date.now() - l.at > GONE)) failed(l.level, l.auto); }
export const fellOn = () => { look(); return read().fell || null; };

// the level AUTO starts with; a town may have asked for less than the road does
export function autoLevel(town) { look(); const m = read(), known = m.chip === chipName(), l = known && ORDER.includes(m.level) ? m.level : guess(), t = town && known && m.town; return ORDER.includes(t) && ORDER.indexOf(t) > ORDER.indexOf(l) ? t : l; }
export const levelOf = (set = loadSettings(), town) => (set.detail && set.detail !== 'auto' ? set.detail : autoLevel(town));
export const learnTown = (level = null) => { const m = read(); if (m.chip !== chipName()) { for (const k in m) delete m[k]; m.chip = chipName(); } if (level) m.town = level; else { const i = ORDER.indexOf(m.town) - 1; if (i >= 0) m.town = ORDER[i]; } write(m); }; // no level: it went well, try a finer one next time

// somebody turned the dial back to AUTO: it may find out afresh
export const forget = () => { try { localStorage.removeItem(KEY); } catch { /* nothing to forget */ } };

// lines of picture AUTO resolution may start with on this machine; 0: as many as it likes
export const linesLearnt = () => { const m = read(); return m.chip === chipName() ? m.lines || 0 : 0; };

// What a race taught. Too heavy: remembered at once. Good for two whole races in
// a row: the next one tries a step up, first more lines, then the level above; what
// turned out too heavy twice is never tried again. level null: that dial is the player's
export function learn(level, ok, lines = 0) {
  const m = read(); if (m.chip !== chipName()) { for (const k in m) delete m[k]; m.chip = chipName(); } m.bad ||= {}; const up = level && ORDER[ORDER.indexOf(level) - 1];
  if (!ok) { if (level && level !== m.level && up) m.bad[up] = (m.bad[up] || 0) + 1; if (lines && lines < (m.lines || 1e9)) { m.lines = lines; if (m.tried) m.bad.lines = (m.bad.lines || 0) + 1; } if (level) m.level = level; m.good = 0; m.tried = false; } else {
    m.level = level; m.good = (m.good || 0) + 1; if (m.good >= 2) { m.good = 0; m.tried = true; if (m.lines && (m.bad.lines || 0) < 2) { m.lines = Math.round(m.lines * 1.22); if (m.lines > 1080) delete m.lines; } else if (up && (m.bad[up] || 0) < 2 && ORDER.indexOf(up) >= ORDER.indexOf(guess()) - 1) m.level = up; }
  }
  write(m);
}

// ---- keeping up ----------------------------------------------------------------
// Watches how long frames really take and says when to give something up. It only
// ever goes down, so the picture never pumps back and forth within a race.
//   down(k)  is asked to make the picture cheaper, k 1, 2 or 4 steps; answers false
//            when there is nothing left to give
export class Governor {
  constructor(down) { this.down = down; this.t = new Float32Array(240); this.clear(); this.tries = 0; this.was = 0; this.dead = false; this.fell = false; }

  clear(wait = 0) { this.n = 0; this.sum = 0; this.wait = wait; }

  // ms since the last frame; idle: paused, loading, results on the screen
  frame(ms, idle) {
    if (this.dead) return; if (idle || document.hidden || ms > 1500) { this.clear(400); return; }
    if (this.wait > 0) { this.wait -= ms; return; } this.t[this.n++] = ms; this.sum += ms; if (this.sum < 1600 && this.n < 240) return;
    const a = this.t.slice(0, this.n).sort(), mid = a[a.length >> 1]; this.clear();
    if (mid < 20.5) { this.bad = 0; return; } if (mid < 40 && (this.bad = (this.bad || 0) + 1) < 2) return; this.bad = 0; // one bad stretch may be somebody else's fault
    // two steps down and not a bit faster: something else holds the frames back (a battery saver at 30, a slow screen)
    if (this.was && mid > this.was * 0.93) { if (++this.tries >= 3) { this.dead = true; return; } } else this.tries = 0;
    this.was = mid; if (!this.down(mid > 80 ? 4 : mid > 42 ? 2 : 1, mid)) this.dead = true; this.clear(900); // shaders and textures settle first
  }
}

// Something has to go: a step of detail, then a step of resolution, in turn.
//   o { renderer, h, auto, res }  what may be touched: auto the detail, res 'auto' the resolution
// Answers null when nothing is left, else { level: it changed, pr: the new pixel ratio }
export function giveUp(o, k) {
  const was = now.id, pr0 = o.renderer.getPixelRatio(); let pr = pr0, i = ORDER.indexOf(was), done = false;
  for (; k > 0; k--) {
    const d = o.auto && i < ORDER.length - 1, r = o.res === 'auto' && pr * 0.82 * o.h >= now.floor; if (!d && !r) break; done = true;
    if (d && (!r || (o.turn = !o.turn))) { useLevel(ORDER[++i]); if (o.res === 'auto' && now.lines) pr = Math.min(pr, now.lines / o.h); } else pr *= 0.82;
  }
  return done ? { level: now.id !== was, pr, less: pr < pr0 - 0.005 } : null;
}

// Towns and arenas move their sun with you: the shadow map is drawn in every frame,
// every second one, or less often still. n counts the frames
export function sunTurn(renderer, n) { const every = [4, 3, 2, 1][now.rank], m = renderer.shadowMap; m.autoUpdate = every === 1; if (every > 1 && n % every === 0) m.needsUpdate = true; }
export const sunLines = () => [1024, 1024, 2048, 4096][now.rank];

// ---- rooms --------------------------------------------------------------------
// The menu, the garage: one bike standing in the light. Sharpness, shadow and how
// often it is drawn. A picture that hardly moves can do with thirty a second.
export const room = () => ({ pr: [0.75, 1, 1.5, 2][now.rank], sun: [512, 1024, 2048, 2048][now.rank], bake: Math.min(now.rank > 1 ? 512 : 256, now.bake), gap: now.rank < 2 ? 28 : 0 });
