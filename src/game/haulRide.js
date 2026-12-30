import { things } from './haulTalk.js';

// ---------------------------------------------------------------------------
// What a long haul adds to a race. Game makes one of these if it was given a `haul`
// (haulRun.js says what is in it) and asks it at three places: start() when everybody
// is on the line, tick() every frame, out() when it is over. Without one, a race is
// exactly what it always was, and none of this is even loaded.
//
//   load    { good, n, of, soft, legs }  strapped to the bike. A fall shakes some of it off, and so does a hard hit.
//           soft: how easily, 1 as a rule. Nobody else can take it
//   clock   { left, more }  seconds, one clock for the whole job. It runs while you race and at no other time. Every time it
//           is out that costs a chance, and there are `more` seconds
//   table   the names of everybody who is counted besides you: the HUD says where you are among them
//   guest   how much life they set off with, 0 to 1      mark   { name, life, chase }: somebody you are after. chase: it is
//           enough to be right behind them when they get there
//   quiet   nobody shoots, and that means you as well      chased  everybody else on the road was sent after you, and all you have to do is get there
// ---------------------------------------------------------------------------
// of the load, for a fall and for a hard hit, shared out over the roads of the job, or five of them could never be done; how much damage at once is a hard hit; seconds until the next one counts
export const FALL = 0.08, HIT = 0.04, HARD = 24, WAIT = 1.4;
export const LEAST = 0.3; // nobody sets off with less life than this, or the first round would end it

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hurt = (a, share) => { const all = a.armorMax + a.hpMax, now = clamp(share, LEAST, 1) * all; a.hp = Math.min(a.hpMax, now); a.armor = now - a.hp; }; // the plate goes first, as always
export const shareOf = (a) => (a.eliminated && a.finishTime === null ? 0 : clamp((a.armor + a.hp) / (a.armorMax + a.hpMax), 0, 1));

// chased: they are after you, and nobody asks you to stop them, so CrewRide has nothing to count
export class HaulRide {
  constructor(G, o) { this.G = G; this.o = o; if (o.quiet) G.aggroMul = G.missileMul = 0; }
  start() {
    const G = this.G, o = this.o, g = this.guest; if (o.chased && G.crew) { G.hud.job = { ...G.hud.job, kind: 'chased' }; G.crew._job = () => {}; }
    this.n = o.load?.n ?? 0; this.owed = 0.5; this.left = o.clock?.left ?? null; this.late = 0; this.falls = 0; this.hits = 0; this.wait = 0; this.down = false; this.was = null; this.ticked = 99;
    if (g && o.guest != null) hurt(g, o.guest); this.mark = o.mark ? G.ais.find((a) => a.name === o.mark.name) || null : null; if (this.mark && o.mark.life != null) hurt(this.mark, o.mark.life);
    G.hud.haul = { tag: o.tag, load: o.load ? { name: things(o.load.good, 9), n: this.n, of: o.load.of, at: -9 } : null, clock: this.left, chase: this.mark && o.mark.chase ? { name: this.mark.name, gap: 0, by: o.mark.chase, done: 0 } : null, among: null }; this.few = o.table ? G.ais.filter((a) => o.table.includes(a.name)) : null;
  }
  get guest() { return this.G.crew?.guest || null; }
  say(text) { const G = this.G; G.hud.note = { text, t: 2.6 }; }
  lose(part, why) {
    const L = this.o.load; if (!L || !(this.n > 0)) return; this.owed += (L.of * part * (L.soft ?? 1)) / (L.legs || 2); const k = Math.min(this.n, Math.floor(this.owed)); if (k < 1) return; this.owed -= k; this.n -= k; const h = this.G.hud.haul.load; h.n = this.n; h.at = this.G.raceT;
    this.say(`${k} ${things(L.good, k)} ${why}`.toUpperCase()); this.G.audio.beep(240, 0.12);
  }
  tick(dt, racing) {
    const G = this.G, H = G.hud.haul, P = G.player; if (!H) return; if (!G.crew && G.hud.note && (G.hud.note.t -= dt) <= 0) G.hud.note = null;
    if (!racing || dt <= 0 || G.over || G.raceT < 0) return; this.wait -= dt;
    const down = !!P.crashed; if (down && !this.down) { this.falls++; this.lose(FALL, 'fell off'); this.wait = WAIT; } this.down = down;
    const all = G.armor + G.hp; if (this.was != null && this.was - all >= HARD && !down && this.wait <= 0) { this.hits++; this.lose(HIT, 'shaken loose'); this.wait = WAIT; } this.was = all;
    if (this.left != null) {
      this.left -= dt; if (this.left <= 0) { this.late++; this.left = this.o.clock.more; G.flash(this.late >= (this.o.clock.chances ?? 3) ? 'TOO LATE' : `OUT OF TIME, ${this.o.clock.more} MORE SECONDS`); G.audio.beep(180, 0.4); }
      H.clock = this.left; H.late = this.late; const s = Math.ceil(this.left); if (s <= 10 && s !== this.ticked) { this.ticked = s; G.audio.beep(660, 0.06); }
    }
    if (H.chase) this._chase(H.chase);
    if (this.few) H.among = { at: 1 + this.few.filter((a) => !(a.eliminated && a.finishTime === null) && a.progress > G.playerProgress).length, of: this.few.length + 1 };
  }
  _chase(c) {
    const G = this.G, a = this.mark, home = a.finishTime !== null; c.gap = Math.round(a.s - G.player.info.s); c.out = a.eliminated && !home; if (home) c.done = Math.max(0, Math.ceil(c.by - (G.raceT - a.finishTime))); c.home = home;
    G.ensureHuntMarker(); const m = G.huntMarker, p = a.pose(), k = Math.min(4.5, 1.3 + Math.abs(c.gap) * 0.012); m.visible = !a.eliminated && !home; m.position.set(p.x, p.y + 2.5 + Math.sin(G.raceT * 3) * 0.18, p.z); m.scale.set(k, k, 1);
  }
  // for whoever writes it down: rode() in haulRun.js
  out() {
    const G = this.G, a = this.mark, g = this.guest;
    return { load: this.o.load ? this.n : null, clock: this.left == null ? null : Math.max(0, this.left), late: this.late, falls: this.falls, hits: this.hits, rain: !!G.rain, guest: g ? { life: shareOf(g), out: g.eliminated && g.finishTime === null } : null,
      mark: a ? { life: shareOf(a), out: a.eliminated && a.finishTime === null, by: a.finishTime === null ? -1 : G.raceT - a.finishTime } : null };
  }
}
