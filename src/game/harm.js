import { Gore, clean, listOf, putOn } from './wounds.js';

// ---------------------------------------------------------------------------
// Wounds in a race: turns what the race knows about a hit into a place on a body.
// Most of the callers of aiHit and damagePlayer only know that somebody was hit. Those
// that know the line of the shot say so just before (mark), and every blast goes through
// Game.boom, so the rest can be worked out: who shot, from where, or which bang it was.
// Nothing here changes what a hit does. It is all looks, and each computer has its own.
//   new Harm(game, list)  wounds the player brings along (life.js keeps them), there again at every restart
//   start(list)  the same, later
//   crew         the same for the ones who ride with you: { id: list }. Everybody else is whole again at the next start
//   list()       what the player has now, those included, the oldest first
// ---------------------------------------------------------------------------
const up = (p, h) => ({ x: p.x, y: p.y + h, z: p.z });
export class Harm {
  constructor(G, old, crew) { this.mates = crew || {}; this.G = G; this.old = old || []; this.line = null; this.bang = null; this.falls = 0; this.gore = new Gore(G.scene, { eye: G.camera, ground: (x, z) => (Math.abs(x - this._x) < 1.5 && Math.abs(z - this._z) < 1.5 ? this._y : ((this._x = x), (this._z = z), (this._y = G.roadY(x, z, (this._at ||= {})) + 0.02))) }); }
  // the next hit in this frame comes along this line. to: left out when nobody knows
  mark(from, to = null, type = null) { if (from || type) this.line = { from, to, type, t: this.G.raceT }; }
  boom(p) { this.bang = { x: p.x, y: p.y, z: p.z, t: this.G.raceT }; }
  _hit(r, group, pose, speed, heading, dmg, type, held, dbl, robot, by, dead) {
    const G = this.G, L = this.line?.t === G.raceT ? this.line : null, B = this.bang?.t === G.raceT && Math.hypot(this.bang.x - pose.x, this.bang.z - pose.z) < 9 ? this.bang : null; this.line = null;
    const s = group.position, move = (p) => p && { x: p.x + s.x - pose.x, y: p.y + s.y - pose.y, z: p.z + s.z - pose.z }; // the picture of them is a frame behind
    if (L?.type) type = L.type; if (!L && B && type === 'kinetic') type = 'explosion'; const from = L ? L.from : B || by;
    this.gore.hit(r, { type, held, from: move(from), to: move(L?.to), size: Math.min(1.7, 0.55 + dmg / 55), vel: { x: Math.sin(heading) * speed, y: 0, z: Math.cos(heading) * speed }, double: dbl, robot, alive: !dead });
  }
  // somebody else was hit. r: what aiHit gives back
  ai(ai, r, type, dmg, by, ours) {
    const G = this.G, i = G.ais.indexOf(ai), pm = G.aiMeshes[i]; if (!pm) return; const p = ai.pose(), src = by ? up(G.aiMeshes[G.ais.indexOf(by)]?.group.position || p, 1.2) : ours ? up(G.player, 1.2) : null;
    this._hit(pm.rider, pm.group, p, ai.speed, p.heading, dmg, type, r === 'armor', pm.double, !!ai.cast?.robot, src, r === 'dead');
  }
  me(dmg, held) { const G = this.G, P = G.player, r = G.playerRider; this._hit(r, r.group.parent === G.scene ? r.group : G.playerMesh, r.group.parent === G.scene ? r.group.position : P, P.crashed ? 0 : P.speed, P.heading, dmg, 'kinetic', held, G.playerPM.double, false, null, G.playerDowned); }
  // out of the race for good
  down(ai) { const G = this.G, pm = G.aiMeshes[G.ais.indexOf(ai)]; if (!pm?.rider.vox) return; const p = ai.pose(), v = { x: Math.sin(p.heading) * ai.speed, y: 0, z: Math.cos(p.heading) * ai.speed }; this.gore.sever(pm.rider, null, v, pm.double); }
  // onto the road, k metres a second. The first few leave a mark
  fall(r, k, dbl) { if (this.falls >= 4 || k < 4) return; this.falls++; const L = ['upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'pelvis']; this.gore.hit(r, { type: 'scrape', held: r === this.G.playerRider && this.G.armor >= 1, limb: L[(Math.random() * L.length) | 0], size: Math.min(1.6, 0.7 + k / 18), double: dbl }); }
  start(list) { this.old = Array.isArray(list) ? list : []; this.clear(); }
  list() { const L = listOf(this.G.playerRider); return L.length ? L : clean(this.old); } // smooth, or wounds off: what was brought along is not lost
  clear() { const G = this.G; this.falls = 0; this.line = this.bang = null; this.gore.clear([G.playerRider, ...(G.aiMeshes || []).map((m) => m.rider)]); this.gore.open(G.playerRider); if (this.old?.length) putOn(G.playerRider, this.old); G.ais?.forEach((a, i) => { const L = a.side === 'crew' && this.mates[a.id]; if (L && G.aiMeshes[i]) putOn(G.aiMeshes[i].rider, L); }); }
  // what your crew has now, those they came with included -> { id: list }
  crew() { const G = this.G, o = {}; G.ais.forEach((a, i) => { if (a.side !== 'crew' || !G.aiMeshes[i]) return; const L = listOf(G.aiMeshes[i].rider); o[a.id] = L.length ? L : clean(this.mates[a.id]); }); return o; }
  update(dt) { this.gore.update(dt); }
  dispose() { this.gore.dispose(); }
}
