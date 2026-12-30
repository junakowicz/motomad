// ---------------------------------------------------------------------------
// Starting a race on a machine that may not manage it. Too little room on the
// graphics card shows in three ways: the build throws, the card drops the whole
// picture, or parts of it stay black. All three end up in the same place here.
//   const run = start(() => new Game(…), (what) => …)   run.game: null when it was not built
// what { level, auto, late }: what it was drawn with, whether AUTO had chosen that,
// and whether the race was already on. AUTO starts at POTATO from then on (failed in
// detail.js). run.end() when the screen goes away.
// ---------------------------------------------------------------------------
import { Game } from './Game.js';
import { failed, levelOf, loaded, loading } from './detail.js';
import { loadSettings } from './settings.js';

const SEEN = 4; // pictures until it counts as loaded

export function start(make, onFail) {
  const auto = loadSettings().detail === 'auto', level = levelOf(); let game = null, raf = 0, n = 0, over = false;
  const fail = (late) => { if (over) return; over = true; cancelAnimationFrame(raf); if (game) { game.onDark = null; } failed(level, auto); onFail({ level, auto, late }); };
  loading(level, auto); Game.making = null;
  try { game = make(); } catch (e) { console.error('the race could not be built', e); scrap(Game.making); Game.making = null; setTimeout(() => fail(false)); return { game: null, end() { over = true; loaded(); } }; }
  Game.making = null; game.onDark = () => { if (document.hidden) { over = true; loaded(); onFail({ level, auto, late: n > SEEN, asleep: true }); } else fail(n > SEEN); }; // while nobody was looking it is the computer's doing: a lid that was shut, another card
  const look = () => { if (over) return; if (++n < SEEN) { raf = requestAnimationFrame(look); return; } const gl = game.renderer.getContext(); let e, none = false; for (let i = 0; i < 9 && (e = gl.getError()); i++) none ||= e === gl.OUT_OF_MEMORY; if (none && level !== 'potato') fail(false); else { n++; loaded(); } };
  raf = requestAnimationFrame(look);
  return { game, end() { over = true; cancelAnimationFrame(raf); game.onDark = null; loaded(); } };
}

// a race that got stuck half way: it cannot say itself what there is to clear up
function scrap(g) {
  if (!g) return; try { g.dispose(); return; } catch { /* as far as it goes */ }
  for (const f of [() => g.renderer?.setAnimationLoop(null), () => g.audio?.dispose(), () => g.input?.detach(), () => g.net?.dispose(), () => g.renderer?.dispose(), () => g.renderer?.forceContextLoss(), () => g.renderer?.domElement.remove()]) try { f(); } catch { /* the next one */ }
}
