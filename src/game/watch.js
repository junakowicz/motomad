// ---------------------------------------------------------------------------
// The package run, once you are over the line without the package: the camera goes
// back up the road and looks over the shoulder of whoever has it. While it lies on
// the road, that is the next rider who can still pick it up.
// `at` is where on the road there is something to see. Game asks here the same two
// things it asks of a race with others (film and at in net/race.js).
// ---------------------------------------------------------------------------
const WAIT = 2; // s to roll out first
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Watch {
  constructor(G) { this.G = G; this.reset(); }
  reset() { this.who = null; this.at = null; this.yaw = 0; }

  next() {
    const G = this.G, { holder, s } = G.pkg; if (holder !== null) return holder === 'player' ? null : G.ais[holder];
    let a = null; for (const o of G.ais) if (!o.friend && !o.eliminated && o.finishTime === null && o.s < s + 4 && (!a || o.s > a.s)) a = o;
    return a;
  }

  film(dt) { // -> true while the camera is out there
    const G = this.G; if (G.homeT === null || G.raceT - G.homeT < WAIT) return false;
    const a = G.hud.finished ? this.who : this.next() || this.who; if (!a) return false; // once it is over it stays with the last one
    const cut = a !== this.who, p = a.pose(), h = (this.yaw = cut ? p.heading : this.yaw + wrap(p.heading - this.yaw) * (1 - Math.exp(-dt * 5))), c = G.camera, sin = Math.sin(h), cos = Math.cos(h), k = cut ? 1 : 1 - Math.exp(-dt * 8); this.who = a; this.at = a.s;
    if (!cut) { c.position.x += Math.sin(p.heading) * a.speed * dt * 0.9; c.position.z += Math.cos(p.heading) * a.speed * dt * 0.9; } // most of the way with them, the rest behind them
    c.position.x += (p.x - sin * 7.4 - c.position.x) * k; c.position.y += (p.y + 2.5 - c.position.y) * k; c.position.z += (p.z - cos * 7.4 - c.position.z) * k;
    c.lookAt(p.x + sin * 5, p.y + 1.1, p.z + cos * 5); if (Math.abs(c.fov - 66) > 0.2) { c.fov = 66; c.updateProjectionMatrix(); }
    if (cut) G.fx.cut(); return true;
  }
}
