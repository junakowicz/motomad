import * as THREE from 'three';
import { Mold, fin, turn, rbox } from './mold.js';
import { machineMat } from './bikeParts.js';
import { buildFolk, poseFolk } from './townsfolk.js';
import { THINGS } from './keepers.js';
import { play } from '../ui/uiSound.js';

// ---------------------------------------------------------------------------
// A job for a keeper, done on foot in the town itself: search, round or chase
// (keepers.js says which). HubWorld runs it, FavourView reads `state` and draws
// the words. How long you get is worked out from the real way round this town.
// ---------------------------------------------------------------------------
const WALK = 3.7, NEAR = 1.5, SEE = 9, R = Math.random, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const long = (from, path) => { let l = 0, [x, z] = from; for (const [a, b] of path || []) { l += Math.hypot(a - x, b - z); x = a; z = b; } return l; };

export class Favour {
  constructor(hub, k, keeper) {
    this.hub = hub; this.k = k; this.keeper = keeper; this.bin = []; this.t = 0; this.home = [hub.player.x, hub.player.z, hub.player.h];
    this.state = { phase: 'on', won: false, have: 0, need: 0, left: 0, who: null, word: null, arrow: null };
    this.others = hub.npcs.filter((n) => n !== keeper); this[k.job](); this.state.left = Math.ceil(this.time);
  }
  way(x, z, from) { const p = this.hub.route(x, z, from), e = p?.[p.length - 1]; return e && Math.hypot(e[0] - x, e[1] - z) < 0.8 ? p : null; }
  say(word) { this.state.word = word; this.wordT = 1.8; }

  // open ground, never hidden behind a wall from the lens, and you can walk there
  spots(n, apart, from) {
    const H = this.hub, free = (x, z, p) => H.walkable(x, z) && H.clearAt(x, z, p), out = [];
    for (const gap of [apart, apart * 0.6, 2.5]) for (let i = 0; i < 900 && out.length < n; i++) {
      const x = (R() - 0.5) * 34, z = (R() - 0.5) * 34; if (!free(x, z, 0.6) || Math.hypot(x - from.x, z - from.z) < 5 || out.some((o) => Math.hypot(o.x - x, o.z - z) < gap)) continue;
      if (![0.8, 1.6, 2.4, 3.2].every((t) => H.clearAt(x + t * 0.707, z + t * 0.707, 0.1)) || !this.way(x, z)) continue; out.push({ x, z });
    }
    return out;
  }
  search() {
    const H = this.hub, P = H.player, at = this.spots(THINGS, 7, P), mat = machineMat(); this.bin.push(mat);
    this.things = at.map(({ x, z }, i) => { const m = parcel(mat, i); m.position.set(x, H.floor(x, z), z); m.rotation.y = R() * 6; H.scene.add(m); const pin = H.glint(); this.bin.push(m.geometry); return { x, z, y: H.floor(x, z), m, pin }; });
    let from = P, l = 0; const todo = [...this.things]; while (todo.length) { todo.sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z)); const q = todo.shift(); l += long([from.x, from.z], H.route(q.x, q.z, from)); from = q; }
    this.state.need = this.things.length; this.time = 18 + (l / WALK) * 1.9;
  }
  round() {
    const H = this.hub; let from = H.player, l = 0; this.stops = [...this.others].sort(() => R() - 0.5).slice(0, 3);
    for (const n of [...this.stops, this.keeper]) { l += long([from.x, from.z], H.route(n.x + Math.sin(n.face) * 1.2, n.z + Math.cos(n.face) * 1.2, from)); from = n; }
    this.state.need = this.stops.length; this.time = 6 + (l / WALK) * 1.15; this.next();
  }
  next() { this.goal = this.stops[this.state.have] || this.keeper; this.state.who = this.goal.name; }
  chase() {
    const H = this.hub, f = (this.thief = { ...buildFolk({ suit: 0x54301f, trim: 0xb0502a, cloth: 0x3c342c, head: 'hood', mask: 'scarf', pack: true, build: [0.95, 0.97], lod: H.q ? 0 : 2 }), phase: 0, h: 0, dash: 0, rest: 0 });
    const s = this.spots(1, 1, H.player)[0] || { x: this.keeper.x, z: this.keeper.z }; f.x = s.x; f.z = s.z; H.scene.add(f.group); this.state.need = 2; this.state.who = 'THE THIEF'; this.time = 45; this.goal = f; this.path = [];
    this.pin = new THREE.Sprite(H.bikePin.material); this.pin.scale.setScalar(0.5); this.pin.renderOrder = 9; H.scene.add(this.pin); this.flee();
  }
  flee() { // the corner that is far from you, and not past you
    const P = this.hub.player, f = this.thief; let best = null, bs = -1e9;
    for (let i = 0; i < 7; i++) { const x = (R() - 0.5) * 34, z = (R() - 0.5) * 34; if (!this.hub.walkable(x, z) || !this.hub.clearAt(x, z, 0.5)) continue; const d = Math.hypot(x - P.x, z - P.z), to = Math.hypot(x - f.x, z - f.z), dot = to > 0.1 ? ((x - f.x) * (P.x - f.x) + (z - f.z) * (P.z - f.z)) / to / (Math.hypot(P.x - f.x, P.z - f.z) || 1) : 0, s = Math.min(d, 16) - dot * 9 + (to < 5 ? -6 : 0); if (s > bs) { const p = this.way(x, z, f); if (p) { bs = s; best = p; } } }
    this.path = best || []; this.stale = 2.6;
  }

  update(dt) {
    const H = this.hub, s = this.state, P = H.player; this.t += dt; for (const n of H.npcs) if (n.pin) n.pin.visible = s.phase === 'on' && this.k.job === 'round' && n === this.goal; H.lootPin.visible = H.bikePin.visible = false;
    if (this.wordT > 0 && (this.wordT -= dt) <= 0) s.word = null; if (s.phase !== 'on') return;
    this.time -= dt; const left = Math.max(0, Math.ceil(this.time)); if (left !== s.left && left <= 5 && left > 0) play('move'); s.left = left;
    const near = (o, r) => Math.hypot(P.x - o.x, P.z - o.z) < r;
    if (this.things) for (const q of this.things) {
      if (q.got) continue; const d = Math.hypot(P.x - q.x, P.z - q.z); q.pin.visible = d < SEE; q.pin.position.set(q.x, q.y + 0.95, q.z); q.pin.scale.setScalar(0.3 + Math.max(0, Math.sin(this.t * 4 + q.x)) * 0.2);
      if (d < 1.1) { q.got = true; q.m.removeFromParent(); q.pin.visible = false; s.have++; play('pick'); this.say(s.have === s.need ? 'THAT IS ALL OF THEM' : `${s.need - s.have} MORE`); if (s.have === s.need) this.finish(true); }
    }
    if (this.stops && near(this.goal, 2.4)) { if (this.goal === this.keeper) this.finish(true); else { s.have++; play('pick'); this.say(`${this.goal.name} SAYS THANK YOU`); this.next(); } }
    if (this.thief) this.run(dt, near);
    if (this.time <= 0 && s.phase === 'on') this.finish(false);
    s.arrow = s.phase === 'on' && this.goal ? this.edge(this.goal) : null;
  }
  run(dt, near) {
    const f = this.thief, H = this.hub, P = H.player, s = this.state; f.dash -= dt; f.rest -= dt; this.stale -= dt; this.slip = (this.slip || 0) - dt;
    const d = Math.hypot(P.x - f.x, P.z - f.z); if (d < 2.6 && f.rest <= 0) { f.dash = 0.75; f.rest = 3.4; this.flee(); } if (!this.path.length || (this.stale <= 0 && d < 6)) this.flee();
    const v = f.dash > 0 ? 4.9 : d > 11 ? 2.3 : 3.15, q = this.path[0]; let went = 0; if (q) { const dx = q[0] - f.x, dz = q[1] - f.z, l = Math.hypot(dx, dz); if (l < 0.15) this.path.shift(); else { went = Math.min(l, v * dt); f.x += (dx / l) * went; f.z += (dz / l) * went; const want = Math.atan2(dx, dz); f.h += Math.atan2(Math.sin(want - f.h), Math.cos(want - f.h)) * (1 - Math.exp(-dt * 12)); } }
    f.phase += went / 1.7; f.y = H.floor(f.x, f.z); f.group.position.set(f.x, f.y, f.z); f.group.rotation.y = f.h; poseFolk(f, { phase: f.phase, go: went > 0 ? 1 : 0, stride: 0.42, run: 1, t: this.t });
    this.pin.visible = true; this.pin.position.set(f.x, f.y + 2.2 + Math.sin(this.t * 6) * 0.06, f.z);
    if (this.slip <= 0 && near(f, NEAR * 0.72)) { s.have++; if (s.have >= s.need) { play('pick'); this.say('GOT THEM'); this.finish(true); } else { play('bite'); this.say('THEY SLIPPED AWAY'); this.slip = 1.6; f.dash = 1.1; f.rest = 3; this.flee(); } }
  }
  edge(o) { // where it is, when it is off the screen: x and y in percent, and which way to point
    const v = (this._v ||= new THREE.Vector3()).set(o.x, this.hub.floor(o.x, o.z) + 1, o.z).project(this.hub.camera); if (Math.abs(v.x) < 0.9 && v.y < 0.72 && v.y > -0.86) return null;
    const k = Math.max(Math.abs(v.x) / 0.88, v.y > 0 ? v.y / 0.62 : -v.y / 0.8), asp = this.hub.camera.aspect; return { x: Math.round((v.x / k + 1) * 500) / 10, y: Math.round((1 - v.y / k) * 500) / 10, a: Math.round((Math.atan2(v.x * asp, v.y) * 180) / Math.PI) };
  }
  finish(won) { const s = this.state; if (s.phase !== 'on') return; s.phase = 'done'; s.won = won; s.arrow = null; if (!won) this.say('TOO LATE'); play(won ? 'launch' : 'back'); this.hub.locked = true; this.hub.goal = null; }

  dispose() { // and you are back in front of whoever asked
    const H = this.hub, P = H.player; for (const q of this.things || []) { q.m.removeFromParent(); q.pin.visible = false; q.pin.removeFromParent(); } if (this.thief) { this.thief.group.removeFromParent(); this.thief.dispose(); this.pin.removeFromParent(); } for (const d of this.bin) d.dispose();
    [P.x, P.z, P.h] = this.home; P.y = H.floor(P.x, P.z); for (const n of H.npcs) if (n.pin) n.pin.visible = true;
  }
}

// something small tied up in cloth, a tin, or a box: what it is, the words say
function parcel(mat, i) {
  const K = new Mold({ worn: true }), c = [0xa8763c, 0x7a8a70, 0xb09a78, 0x8a4a34, 0x5f7480][i % 5], cloth = fin(c, 0.92), dark = fin(0x2a2420, 0.8);
  if (i % 3 === 0) { K.add(new THREE.SphereGeometry(0.21, 16, 12).scale(1, 0.75, 1).translate(0, 0.15, 0), cloth); K.add(turn([[0.03, 0.29], [0.075, 0.38], [0.05, 0.39], [0.02, 0.3]], 12, 'y'), cloth); K.add(turn([[0.045, 0.29], [0.05, 0.305], [0.045, 0.32]], 12, 'y'), dark); }
  else if (i % 3 === 1) { K.add(turn([[0.001, 0.34], [0.15, 0.34], [0.16, 0.33], [0.16, 0.01], [0.001, 0]], 22, 'y'), fin(c, 0.45, 0.6, 0.5)); K.add(turn([[0.162, 0.22], [0.165, 0.2], [0.162, 0.18]], 22, 'y'), dark); }
  else { K.add(rbox(0.38, 0.2, 0.28, 0.02, 0, 0.1, 0), cloth); K.add(rbox(0.05, 0.206, 0.288, 0.006, 0, 0.1, 0), dark); K.add(rbox(0.388, 0.206, 0.04, 0.006, 0, 0.1, 0), dark); }
  const m = K.mesh(mat); m.castShadow = m.receiveShadow = true; return m;
}
