// The shooting lesson: four things to do, asked one at a time in the first real
// race. Nothing stops for it. Each step watches the game and goes when it has
// been done, so somebody who knows how is through it without noticing.
const KEY = 'motomad-lesson', DONE = 'done';
const get = () => { try { return localStorage.getItem(KEY); } catch { return DONE; } };
const put = (v) => { try { localStorage.setItem(KEY, v); } catch { /* no save: asked again next time */ } };

export const lessonOn = () => get() !== DONE;
export const setLesson = (on) => put(on ? '0' : DONE);

export const SHOTS = 3;
const WAIT = 6, IGNORED = 45, PRAISE = 1.1, BYE = 5; // seconds: clear of the start first, then never nag
const wait = (g) => (g.btMeter < 1 && !g.btActive ? g.btMeter : null); // it only works from full, so show it filling

// say(g, touch) → [what to do, why]; done(g, seen) → true once it has been done
export const STEPS = [
  { id: 'draw', title: 'TAKE OUT YOUR GUN', say: (g, t) => [t ? 'Touch the right stick' : 'RIGHT CLICK', t ? 'Let go, and the gun goes away again.' : 'The same click puts it away again.'], done: (g) => g.gunOut },
  { id: 'shoot', title: 'SHOOT', say: (g, t) => [t ? 'Push the right stick further' : g.gunOut ? 'Aim with the mouse, LEFT CLICK' : 'RIGHT CLICK, then LEFT CLICK', 'Hit the rider, not the bike.'], done: (g, seen) => seen.shots >= SHOTS, count: (seen) => seen.shots },
  { id: 'slow', title: 'BULLET TIME', say: (g, t) => (wait(g) != null ? ['Wait for it to fill', 'It works only when the bar is full.'] : [t ? 'Hold FOCUS and the right stick' : g.gunOut ? 'Hold SHIFT or the mouse wheel' : 'Hold the mouse wheel down', 'Everything slows down, so you can aim.']), fill: wait, done: (g, seen) => seen.slow > 0.5 },
  { id: 'behind', title: 'SHOOT BEHIND YOU', say: (g, t) => (wait(g) != null ? ['Wait for it to fill', 'You need bullet time to look behind you.'] : g.btActive ? [t ? 'Push the right stick further' : 'Keep holding and LEFT CLICK', 'You are looking at the riders behind you.'] : [t ? 'Hold FOCUS and push the right stick' : 'Hold the mouse wheel and LEFT CLICK', 'It turns you round to the riders behind you.']), fill: wait, done: (g, seen) => seen.back > 0 },
];

export class Lesson {
  constructor() { this.i = Math.min(STEPS.length - 1, Math.max(0, parseInt(get(), 10) || 0)); this.fresh(); this.over = !lessonOn(); this.bye = 0; }
  fresh() { this.seen = { shots: 0, slow: 0, back: 0 }; this.idle = 0; this.good = 0; }
  skip() { put(DONE); this.over = true; }
  // looks at the game a few times a second and gives what to show, or null
  look(g, dt, touch) {
    if (this.over || g.paused || g.over || g.hud.finished || g.hud.mode !== 'race' || g.raceT < WAIT || g.player.crashed) { this.cd = g.shootCd; return null; }
    if (this.bye > 0) { if ((this.bye -= dt) <= 0) { this.over = true; return null; } return { id: 'bye', title: 'LESSON FINISHED', what: !g.gunOut ? 'Your gun is put away' : touch ? 'Let go of the right stick to ride' : 'RIGHT CLICK puts the gun away', why: 'With both hands on the bars you corner better.', at: STEPS.length }; }
    const s = STEPS[this.i], n = this.seen, shot = g.shootCd > (this.cd ?? 0) + 0.001; this.cd = g.shootCd; // it only ever goes up when a shot leaves
    if (shot) { n.shots++; if (g.btActive) n.back++; }
    if (g.btActive) n.slow += dt;
    const show = (good) => { const [what, why] = s.say(g, touch); return { id: s.id, title: s.title, what: good ? 'GOOD' : what, why: good ? '' : why, good, at: this.i, fill: good ? null : s.fill?.(g) ?? null, count: s.count ? Math.min(SHOTS, s.count(n)) : null }; };
    if (this.good > 0) {
      if ((this.good -= dt) > 0) return show(true);
      if (++this.i >= STEPS.length) { put(DONE); this.bye = BYE; return null; }
      put(`${this.i}`); this.fresh(); return null;
    }
    if (s.done(g, n)) { this.good = PRAISE; return show(true); }
    if (s.fill?.(g) == null) this.idle += dt; // waiting for the meter is not ignoring it
    if (this.idle > IGNORED) { this.over = true; return null; } // busy racing: the same step comes back next race
    return show(false);
  }
}
