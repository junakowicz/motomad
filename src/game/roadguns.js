import { areaOf } from './regions.js';
import { FROM, WEAPONS, lvlOf } from './weapons.js';

// ---------------------------------------------------------------------------
// Who shoots at you on a road of the wasteland, and with what. Like the bikes
// (regions.js) it depends on the town you ride towards: in area 1 they have old
// pistols, in area 6 the best there is, and it takes armour from around there to
// live through it. It is never less because you have less.
//
//   - It is more when you have more. Once your armour is good enough for a harder
//     area, they have the guns of that area on every road (standsIn). Once you have a
//     better gun, they wear armour for it (against). It goes crosswise on purpose: if a new gun
//     of yours brought theirs, it would kill you on every road there is for as long as you
//     had no armour for it.
//   - What a hit does is what that gun does: the same numbers as in your hand
//     (weapons.js), on the scale on which a plain pistol takes 14.
//   - Armour does two things. There is more to shoot through, and every hit gets
//     weaker: see past(). Without the second a gun of area 6 would only be four
//     times a pistol, and somebody who came too early would still get home.
//   - Who falls behind is not out of it. From area 2 on a few of the last riders
//     wait for you up the road and shoot over their shoulder. It is only a hand
//     coming off the throttle (ai.js hold), they stay in front of you, and they are
//     home before you: nobody gets a place for nothing.
//   - Fights on foot have the same areas with the same guns (brawl/home.js).
// Races that are not on the map, online ones and arenas know nothing of this.
// ---------------------------------------------------------------------------
const KINDS = ['pistol', 'smg', 'scatter', 'rail', 'thumper'];
//            area  1  2  3  4  5  6
export const MARK = [0, 1, 1, 2, 2, 3, 3];     // of their guns. brawl/home.js has the same ones
const SOLID = [1, 1, 1.1, 1.2, 1.3, 1.4, 1.5]; // plate and life against those of a plain rider
const MOUNTS = [0, 0, 0, 0, 1, 2, 3];          // the gun on the bikes of the two best
const WAIT = [0, 0, 2, 3, 3, 4, 4];            // how many wait for you
const BACK = [0, 18, 26, 34, 40, 46, 52];      // metres behind them that they still look for you
const AIM = [1, 1, 1.15, 1.3, 1.4, 1.4, 1.45]; // what their guns and the hard ground make of it. How often they hit you goes by the square of this, times what they have learned about aiming (sharp in chance.js, aiFire in Game.js)
const KEEN = [1, 1, 0.85, 0.75, 0.7, 0.65, 0.6]; // how long they wait between two shots
export const HURTS = [14, 14, 18, 21, 22, 18.5, 21];   // what a pistol would take there. In your hand it takes 25 from them, so nobody is better off than you
const GETS = 1.3, BASE = 14;

export const armsOf = (area) => { const l = KINDS.filter((g) => (FROM[g] || 1) <= area); return l.slice(area > 5 ? -2 : -3); };
const sum = (w) => w.dmg * (w.pellets > 1 ? w.pellets * 0.7 : 1) * (w.boom ? 1.6 : 1) * (w.cd < 0.2 ? 3 : 1); // most of the shot, the blast, three rounds of a burst
export const blow = (gun, lvl, area) => HURTS[area] * sum((WEAPONS[gun] || WEAPONS.pistol).levels[lvlOf(lvl) - 1]);
const REST = { pistol: 1, smg: 0.9, scatter: 1.1, rail: 1.25, thumper: 1.35 }; // how long they need for the next one

// armour: all of it (Game armorMax). A plain rider has 90
export const past = (raw, armour) => (raw * 100) / (100 + GETS * Math.max(0, armour - 90));
// and a hit that got deep into the armour keeps it from mending for longer, or nobody would ever lose more than they get back
export const bent = (d) => Math.min(6, Math.max(1, d / BASE));
// what one hit takes around there, and how many of them somebody can take
export const meanBlow = (area) => { const l = armsOf(area); return l.reduce((n, g) => n + blow(g, MARK[area], area), 0) / l.length; };
export const lasts = (area, armour, life = 100) => (armour + life) / past(meanBlow(area), armour);

// fewer than FRAIL: hardly anybody gets to the end. Fewer than SAFE: often knocked out. The armour of an area stands at least SAFE there, that of two areas before it less than FRAIL
export const FRAIL = 8, SAFE = 11.1;

// the hardest area whose guns this armour stands, and what they wear against a gun that does `fire` times what a plain pistol does (keepup.js)
export const standsIn = (armour, life = 100) => { let a = 1; for (let k = 2; k < SOLID.length; k++) if (lasts(k, armour, life) >= SAFE) a = k; return a; };
export const against = (fire) => Math.min(SOLID.at(-1), 1 + (fire - 1) / 3);

export class RoadGuns {
  // you: { armour, life }, all you have when nothing has happened to you yet
  constructor(town, kind = null, you = null) {
    const home = areaOf(town); this.area = you ? Math.max(home, standsIn(you.armour, you.life)) : home; this.kind = kind; this.arms = armsOf(this.area); this.mark = MARK[this.area]; this.solid = kind === 'escort' ? 1 : SOLID[home]; this.mount = kind === 'escort' ? 0 : MOUNTS[this.area];
    this.back = BACK[this.area]; this.list = []; this.pv = 0; this.told = false;
  }

  gunOf(who) { return this.arms.includes(who.gun) ? who.gun : this.arms[who.number % this.arms.length]; }

  // the race is set up: the last of the field are the ones who wait. In a fight for hire they all do that already (crewRide.js)
  begin(G) {
    this.G = G; const foes = G.ais.filter((a) => !a.friend && a.slot !== G.huntOpts?.idx);
    const n = ['purge', 'duel', 'escort'].includes(this.kind) || G.mode !== 'race' ? 0 : Math.min(WAIT[this.area], Math.floor(foes.length / 2)); this.list = n ? foes.slice(-n) : [];
  }
  reset() { this.pv = 0; this.told = false; for (const a of this.list) a.hold = null; }

  update(dt) {
    const G = this.G, P = G.player, end = G.track.finishS, s = P.info.s, on = G.aggroMul > 0 && !G.playerDowned && !G.isHome; this.pv += (Math.max(P.speed, 0) - this.pv) * Math.min(1, dt * 1.4);
    this.list.forEach((a, i) => {
      a.hold = null; if (!on || G.raceT < 12 || a.eliminated || a.finishTime !== null) return;
      const gap = a.s - s, want = 14 + i * 9 + 7 * Math.sin(G.raceT * 0.23 + a.slot * 1.9); if (gap <= want || end - a.s < 420) return; // you are past them, or it is time to go home
      a.hold = Math.max(gap > 200 ? 9 : 15, this.pv + (want - gap) * 0.22);
      if (!this.told && gap > 45) { this.told = true; G.flash(this.list.length > 1 ? 'SOME OF THEM ARE WAITING FOR YOU' : 'ONE OF THEM IS WAITING FOR YOU'); }
    });
  }

  // you, if this one would rather shoot at you than at whoever is in front of them
  pick(ai, racers) {
    if (ai.friend || this.kind === 'purge' || this.kind === 'escort') return null; const G = this.G, you = racers.find((r) => r.isPlayer); if (!you || G.playerImmunT > 0 || G.player.crashed || G.player.stunTimer > 0) return null;
    const d = you.progress - ai.progress; if (Math.abs(d) < 3) return null; return this.list.includes(ai) ? (Math.abs(d) < 60 ? you : null) : d < 0 && d > -this.back && Math.random() < 0.5 ? you : null;
  }
  get aim() { return AIM[this.area]; }
  rest(ai) { return (REST[ai.cast.gun] || 1) * KEEN[this.area]; }
  // a round that has found you. -> true if the armour held
  hit(ai, stun) { return this.take(blow(ai.cast.gun, ai.cast.gunLvl, this.area), stun); }
  bolt(dmg, stun) { return this.take(Math.min(20, dmg) * (1 + 0.5 * this.mount), stun); } // the gun on their bike
  take(raw, stun) { const G = this.G, d = past(raw, G.armorMax), held = G.damagePlayer(d, stun); G.armorRegenDelay *= bent(d); return held; }
}
export const boltsIn = (area) => MOUNTS[area] || 0;
export const waitIn = (area) => WAIT[area] || 0;
