import * as THREE from 'three';
import { GameAudio } from '../audio.js';
import { inWords } from './ladder.js';
import { voiceOf } from '../physique.js';
import { play } from '../../ui/uiSound.js';
import { Beast } from './cast.js';
import { IDLE } from './acts.js';
import { MELEE } from '../melee.js';
import { TINT, gunModel } from '../weapons.js';
import { Endings } from './endings.js';
import { at, dist, round, under } from './hex.js';
import { pushOf } from './impact.js';

// ---------------------------------------------------------------------------
// Plays out what the rules say happened. rules.js answers a move with a list of
// events; play(list) walks everybody through it, in order, and comes back when
// it is over. What is on the screen (life, armour, points, who is down) is kept
// in `shown` and changes at the moment you see it happen, not before.
//   tell(line, kind)   a line for the log
//   show()             something in `shown` has changed
// ---------------------------------------------------------------------------
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rr = (a, b) => a + Math.random() * (b - a), _d = V(), _p = V(), _q = V();
const LAMP = { kinetic: 0xffd890, incendiary: 0xff9a40, shock: 0x9ad8ff, corrosive: 0xc8e060, cryo: 0xc8e4ff };
const CRY = { coyote: 'yelp', rat: 'squeak', lizard: 'yelp', scorpion: 'crack' };
const WHERE = { man: { head: 0.92, body: 0.7, arm: 0.66, leg: 0.3 }, beast: { head: 0.75, body: 0.6, leg: 0.3 }, scorpion: { head: 0.5, body: 0.5, arm: 0.9, leg: 0.2 } };
const LIMB = { head: 'head', arm: 'lowerarm_r', leg: 'thigh_r' };
const proper = (n) => n.toLowerCase().replace(/(^|[ .])([a-z])/g, (m, a, b) => a + b.toUpperCase());
export const called = (a) => (!a.i ? 'you' : a.name.startsWith('THE ') ? inWords(a.name) : a.who || !a.foe ? proper(a.name) : `the ${a.name.toLowerCase()}`);
const Cap = (s) => s[0].toUpperCase() + s.slice(1), PART = { head: 'the head', arm: 'the arm', leg: 'the leg' };

// How each of the things people hit with is used. up, low: the movements (acts.js), for somebody who stands and for whatever is near the ground   tip: how far ahead of the hand it ends
// cut: it goes in, it does not bruise   choke: how far up they can take it when somebody is too close   on, whoosh, snd: what it sounds like (uiSound.js)   air: how long before it lands you hear it come
export const SWING = {
  iron: { up: ['over', 'side', 'back', 'poke'], low: ['over', 'over', 'poke'], tip: 0.43, verb: 'hit', whoosh: 'swish' }, knuckles: { up: ['punch', 'hook', 'upper', 'punch'], low: ['over', 'punch'], tip: 0.07, size: 0.8, verb: 'punch', rate: 1.08, whoosh: 'swish' }, knife: { up: ['poke', 'stab', 'under', 'side'], low: ['stab', 'over'], tip: 0.27, cut: true, verb: 'stab', rate: 1.05, whoosh: 'swish', snd: 'cut' },
  chain: { up: ['lash', 'side', 'lash', 'back'], low: ['lash', 'over'], tip: 0.62, verb: 'hit', whoosh: 'chain', air: 0.42, snd: 'links' }, machete: { up: ['over', 'side', 'back'], low: ['over'], tip: 0.5, cut: true, size: 1.4, verb: 'cut', whoosh: 'swish', snd: 'cut' }, spear: { up: ['thrust', 'spike', 'thrust'], low: ['spike'], tip: 1.16, choke: 0.75, cut: true, verb: 'stab', whoosh: 'swish', snd: 'cut' },
  sledge: { up: ['maul', 'swipe'], low: ['maul'], tip: 0.56, size: 1.4, verb: 'hit', whoosh: 'heavy', air: 0.2, snd: 'pound' }, prod: { up: ['poke', 'under', 'poke'], low: ['poke'], tip: 0.65, size: 0.8, verb: 'hit', on: 'arc', whoosh: 'swish', snd: 'zap' }, saw: { up: ['carve', 'rip'], low: ['carve'], tip: 0.5, cut: true, size: 0.9, verb: 'cut', on: 'saw', snd: 'grind' }, piston: { up: ['punch', 'upper', 'hook'], low: ['punch'], tip: 0.2, size: 1.25, verb: 'punch', rate: 0.9, whoosh: 'heavy', air: 0.14, snd: 'ram' },
};
const HAND = { over: 0.86, side: 0.68, back: 0.7, poke: 0.9, punch: 0.82, hook: 0.6, upper: 0.61, stab: 0.76, under: 0.77, lash: 0.83, thrust: 0.82, spike: 0.78, maul: 0.84, swipe: 0.71, carve: 0.69, rip: 0.66 }; // where the hand is when each of them lands, ahead of the hips
const spare = (W, name, l) => l - HAND[name] - W.tip + (W.cut ? 0.1 : -0.04); // what is missing to them. Less than nothing: too close for the length of it
export const nearOf = (W, name, l, low = 0) => Math.max(0, spare(W, name, l) + low), chokeOf = (W, name, l) => Math.min(W.choke || 0, Math.max(0, -spare(W, name, l)));

export class Stage {
  constructor(world, fight, { gun = 'pistol', gunLvl = 1, tell = () => {}, show = () => {} } = {}) {
    this.w = world; this.f = fight; this.tell = tell; this.show = show; this.gun = gun; this.gunLvl = gunLvl; this.audio = new GameAudio('volt'); this.audio.arm([gun, ...fight.all.filter((a) => a.gun && a.i).map((a) => a.gun.base), 'launcher']); world.sound = (k, v, p) => this.audio[k]?.(v, p); if (globalThis.navigator?.userActivation?.hasBeenActive) this.audio.ensure(); // while the card is up, so that every gun is there for the first shot, whoever fires it
    this.shown = fight.all.map((a) => ({ hp: a.hp, hpMax: a.hpMax, armor: a.armor, armorMax: a.armorMax, out: false, tags: [] })); this.marks = []; this.voices = fight.all.map((a, i) => (a.shape === 'man' ? { id: `pit${i}`, own: !i, ...voiceOf(world.cast[i].r.look?.build), at: () => ({ x: world.cast[i].x, y: 1.6, z: world.cast[i].z }) } : null));
    this.layer = document.createElement('div'); this.layer.className = 'bw-layer'; world.container.appendChild(this.layer); this.floats = []; this.tags = new Map(); this.o = { x: 0, y: 0 }; world.onFrame = (dt) => this.frame(dt); this.last = 0; this.busy = false; this.airT = Infinity; this.E = new Endings(world, this.audio);
  }
  dispose() { this.w.onFrame = null; this.layer.remove(); this.E.dispose(); this.audio.dispose(); }

  // ---- words in the air: numbers that go up, and whatever bout.js pins on somebody
  float(x, y, z, text, cls = '') { const el = document.createElement('b'); el.className = `bw-float ${cls}`; el.textContent = text; this.layer.appendChild(el); const near = this.floats.filter((q) => Math.hypot(q.x - x, q.z - z) < 0.6 && q.t < 0.5).length; this.floats.push({ el, x, y: y + near * 0.42, z, t: 0 }); }
  over(i, text, cls) { const c = this.w.cast[i]; this.float(c.x, c.tall + (!this.f.all[i].foe && this.f.all.some((a) => a.i && !a.foe) ? 0.75 : 0.25), c.z, text, cls); } // above the names of yours
  tag(key, cls = '') { let t = this.tags.get(key); if (!t) { t = { el: document.createElement('div'), x: 0, y: 0, z: 0 }; this.layer.appendChild(t.el); this.tags.set(key, t); } if (t.cls !== cls) { t.cls = cls; t.el.className = `bw-tag ${cls}`; } return t; }
  untag(key) { const t = this.tags.get(key); if (t) { t.el.remove(); this.tags.delete(key); } }
  frame(dt) {
    const w = this.w, o = this.o, sp = Math.max(1, w.rate * 0.6); this.E.frame(dt); for (const q of this.floats) { q.t += dt * sp; w.spot(q.x, q.y + q.t * 0.55, q.z, o); q.el.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px) translate(-50%,-100%)`; q.el.style.opacity = q.t < 1 ? 1 : Math.max(0, 1 - (q.t - 1) / 0.45); if (q.t > 1.5) q.el.remove(); } this.floats = this.floats.filter((q) => q.t <= 1.5); this.idle(dt);
    for (const t of this.tags.values()) { if (t.on) { t.x = t.on.x; t.z = t.on.z; t.y = t.on.tall + 0.2; } w.spot(t.x, t.y, t.z, o); if (t.on) { const W = w.container.clientWidth; o.x = Math.min(W - 26, Math.max(26, o.x)); o.y = Math.max(34, o.y); } t.px = o.x; t.py = o.y; t.el.style.transform = `translate(${o.x.toFixed(1)}px,${(o.y - (t.up || 0)).toFixed(1)}px) translate(-50%,-100%)`; } this.onTags?.(); // up: moved out of the way of another one (search.js)
    if (!!w.hand !== !!this.loose) { this.loose = !!w.hand; this.show(); } this.slid?.();
    if ((this.airT -= dt) < 0) { this.airT = 0.3; this.audio.setWind?.(0.3); } // a little wind over the wall, so that nothing is ever dead quiet
    const C = w.camera, F = w.focus; this.audio.updateListener(_p.copy(C.position).sub(F).normalize().multiplyScalar(5).add(F), C.getWorldDirection(_q));
  }
  // whoever is watching has something to say about it
  yell(k = 0.6) { const q = this.w.crowd[Math.floor(Math.random() * this.w.crowd.length)]; if (!q || Math.random() > k) return; q.voice ||= { id: `watch${q.x}`, ...voiceOf(Math.random() < 0.5 ? null : { bust: 1 }), at: () => ({ x: q.x, y: 1.6, z: q.z }) }; this.audio.say('shout', q.voice, 0.35); }
  gesture() { this.audio.ensure(); }
  open() { this.gesture(); this.airT = 0; } // the card is gone. The press on it was meant for the card, so this is what switches the sound on, before anybody has moved

  // ---- people who wait do not stand like posts. One of them at a time, and never somebody who is busy, down or hurt just now
  idle(dt) {
    if (this.w.still || this.w.paused || (this.idleT = (this.idleT ?? 2.5) - dt) > 0) return; this.idleT = rr(1.6, 4.2); const L = this.f.all.filter((a) => { const c = this.w.cast[a.i]; return !(c instanceof Beast) && !a.out && !c.lying && !c.away && !c.busy && !c.S.on && c.flat < 0.01 && !c.flatT && !c.goT && c.low < 0.1 && a.i !== this.acting && (a.i || !this.busy); }); if (!L.length) return;
    const a = L[Math.floor(Math.random() * L.length)], c = this.w.cast[a.i], s = this.shown[a.i], bold = a.foe ? (a.mind === 'heavy' ? 0.85 : 0.6) : 0.25; if (a.i === 0 && Math.random() < 0.5) return; if (s.hp < s.hpMax * 0.35 && Math.random() < 0.6) { c.A.start('wipe'); return; } const set = Math.random() < bold ? IDLE.bold : IDLE.calm, n = set[Math.floor(Math.random() * set.length)]; if (n === c.lastAct) return; c.lastAct = n; c.A.start(n, { rate: rr(0.85, 1.1), k: rr(0.85, 1.1), over: 0.2 });
  }
  // somebody goes down, and the ones who see it do not just stand there
  seen(i) {
    const D = this.w.cast[i], d = this.f.all[i]; for (const a of this.f.all) { const c = this.w.cast[a.i]; if (a.i === i || c instanceof Beast || a.out || c.lying || c.away || c.busy || c.goT || c.flatT || c.S?.B.on || Math.random() < 0.35) continue; const ours = a.foe === d.foe; if (ours && !a.i) continue; const name = ours ? (Math.random() < 0.65 ? 'no' : 'rage') : a.i === this.acting ? null : Math.random() < 0.5 ? 'pump' : null; if (!name) continue; this.w.wait(rr(0.15, 0.55)).then(() => { if (c.lying || c.busy || c.S.B.on || c.goT || c.upT) return; if (ours && !c.S.on) c.face(D.x, D.z); c.A.start(name, { rate: rr(0.85, 1.1) }); }); }
  }
  // how far they can be thrown that way before they are in somebody, or in a wall
  room(i, dx, dz) { const c = this.w.cast[i], f = this.f, free = (h) => f.g.all.has(h) && !f.g.tall.has(h) && !f.g.low.has(h) && !f.all.some((a) => a.i !== i && !a.out && a.at === h); return free(under(c.x + dx * 1.35, c.z + dz * 1.35)) ? 0.95 : 0.42; }

  // ---- the lens goes where it happens, and you are always in it. On the turn of one of yours it is them (bout.js), and once you are down whoever still stands
  get lead() { const up = (a) => a && !a.foe && !this.w.cast[a.i].lying && !this.w.cast[a.i].away, A = this.f.all, on = A[this.whose]; return this.w.cast[((up(on) && this.led?.(on)) ? on : A.find(up) || A[0]).i]; }
  at(x, z) { this.w.frame([this.lead, { x, z }], [{ x, z }]); }
  watch(...cs) { this.w.frame([this.lead, ...cs], cs.filter(Boolean)); }
  all() { this.w.frame(this.f.all.filter((a) => !a.out).map((a) => this.w.cast[a.i]), null); }

  // ---- the list
  async play(list) {
    if (!list?.length) return; this.busy = true; this.list = list; const tail = this.f.all.map(() => Promise.resolve()); let hits = Promise.resolve();
    for (let n = 0; n < list.length; n++) {
      if (this.w.disposed) return; const e = list[n], fn = this[`on_${e.t}`]; if (!fn) continue; this.n = n; if (e.t === 'end' && e.i) { tail[e.i] = tail[e.i].then(() => this.on_end(e)); continue; } if (e.t === 'turn' && e.i) { const p = this.on_turn(e); if (p && !(this.w.cast[e.i] instanceof Beast)) await p; continue; } const who = [e.i, e.to, ...(e.hits || []).map((h) => h.i), ...(e.shots || []).map((s) => s.other), ...(e.wide || []).map((s) => s.i)].filter((i) => i != null && i >= 0);
      await Promise.all(who.map((i) => tail[i])); if (e.t !== 'walk') await hits; const p = fn.call(this, e) || Promise.resolve(); for (const i of who) tail[i] = p;
      if (e.t === 'walk' && e.i) { if (this.w.cast[e.i] instanceof Beast) await this.w.wait(0.22); else await p; } else { hits = p; await p; }
    }
    await Promise.all(tail); for (const a of this.f.all) { const c = this.w.cast[a.i]; if (a.out === 'down' && !c.lying) this.down(a.i, _d.set(0, 0, 1)); if (!a.out && !c.lying) { const [x, z] = at(a.at); if (Math.hypot(c.x - x, c.z - z) > 0.05) { c.x = x; c.z = z; } } } // whatever was drawn, this is where they are
    this.sync(); this.busy = false;
  }
  sync() { this.f.all.forEach((a, i) => { const s = this.shown[i]; s.hp = Math.round(a.hp); s.armor = Math.round(a.armor); s.out = !!a.out; }); this.show(); }
  ends(from = this.n) { return this.list.slice(from).find((e) => e.t === 'over')?.how; }

  // the name over whoever of yours is at it by themselves
  named(i) { const a = this.f.all[i]; this.untag('who'); if (a.foe || a.out || this.w.cast[i].lying || !this.f.all.some((x) => x.i && !x.foe)) return; const t = this.tag('who', 'pal now'); t.on = this.w.cast[i]; t.el.innerHTML = `<em>${a.name}</em>`; }
  on_turn(e) { this.whose = this.acting = e.i; const c = this.w.cast[e.i]; this.show(); this.named(e.i); if (c.away || c.lying) return null; if (e.i === 0 || (!this.f.all[e.i].foe && this.led?.(this.f.all[e.i]))) return null; this.watch(c); return this.w.wait(0.12); }
  async on_walk(e) {
    const c = this.w.cast[e.i], a = this.f.all[e.i]; c.upT = 0; c.lowT = 0; c.A?.stop(); await c.ready?.(); const pts = e.path.slice(1).map(at), [x, z] = pts[pts.length - 1]; if (c === this.lead) this.at(x, z); if (c instanceof Beast && Math.hypot(x - c.x, z - c.z) > 3) this.w.puff(c.x, 0, c.z, 4, 1.4);
    await c.walk(pts, c instanceof Beast ? c.B.v * (c.limp ? 0.6 : 0.95) : (e.i ? 4.3 : 4.1) * (c.limp ? 0.6 : 1) * (a.mind === 'heavy' ? 0.52 : 1)); if (!(c instanceof Beast)) this.crouch(e.i);
  }
  // behind something low people make themselves small
  crouch(i) { const a = this.f.all[i], c = this.w.cast[i]; if (c instanceof Beast || c.lying) return; const [hx, hz] = [c.x, c.z], foe = this.f.all.filter((b) => b.foe !== a.foe && !this.w.cast[b.i].lying && !this.w.cast[b.i].away); let low = 0; for (const h of round(a.at)) if (this.f.low.has(h)) { const [x, z] = at(h); for (const b of foe) { const t = this.w.cast[b.i], dx = t.x - hx, dz = t.z - hz, l = Math.hypot(dx, dz); if (l > 2 && ((x - hx) * dx + (z - hz) * dz) / (l * 1.5) > 0.75) low = 1; } } c.lowT = low && a.mind !== 'heavy' ? 1 : 0; }

  // ---- shots
  // a shot at the body is one shoulder, the other, the chest or the belly, and that decides how they take it (struck.js). spot: exactly there, [to their left, how high] (the sandbox)
  spotOn(i, part, o = V(), spot = null) { const c = this.w.cast[i], a = this.f.all[i], low = c.low > 0.5 ? 0.78 : 1, k = (WHERE[a.shape]?.[part] ?? 0.65) * low, wide = !a.beast && (part || 'body') === 'body', l = spot ? spot[0] : wide ? rr(-0.16, 0.16) : 0; const S = c.S, ox = S?.off?.x || 0, oz = S?.off?.z || 0; return o.set(c.x + ox + Math.cos(c.h) * l + rr(-0.07, 0.07) * (spot ? 0 : 1), c.flat > 0.5 ? 0.25 : spot ? c.tall * spot[1] * low : c.tall * (a.beast ? k * 0.8 : k + (wide ? rr(-0.09, 0.09) : 0)), c.z + oz - Math.sin(c.h) * l + rr(-0.07, 0.07) * (spot ? 0 : 1)); }
  async on_shot(e) {
    const A = this.w.cast[e.i], a = this.f.all[e.i], T = e.to != null ? this.w.cast[e.to] : null, th = e.thing != null ? at(e.thing) : null, to = T ? this.spotOn(e.to, e.part, V(), e.shots[0]?.spot) : V(th[0], 0.5, th[1]), g = a.gun; A.lowT = 0; A.now?.(); A.fists = false; this.watch(A, T || { x: th[0], z: th[1] }); A.A?.stop(); await A.ready?.(); if (T) this.spotOn(e.to, e.part, to, e.shots[0]?.spot);
    if (T && e.shots[0]?.out && this.ends() === 'won') { this.w.closeT = 1; } A.look(to.x, to.y, to.z); A.upT = 1; await A.turned(to.x, to.z); await this.w.wait(A.up > 0.8 ? 0.05 : 0.2); const from = V(), sum = new Map(), id = e.i ? g.base : this.gun, many = e.shots.length > 1;
    let mine = false; const again = (p) => { A.barrel(from); this.w.flash.fire(from, _q.subVectors(p, from).normalize(), 0.9, g.type === 'shock' || g.type === 'cryo', A.muzzle); A.fired(); this.audio.gunshot(e.i ? 0.7 : 0.85, from, id, a.foe ? 1 : e.i ? g.lvl || 1 : this.gunLvl); this.w.trace(from, p, LAMP[g.type]); }; // an ending keeps an automatic firing (endings.js)
    for (const [k, s] of e.shots.entries()) {
      if (mine && s.ok) continue; const end = V(); let other = null; if (s.ok && T) this.spotOn(e.to, e.part, end, s.spot); else if (s.ok) end.copy(to); else if (s.into === 'body') { this.spotOn(s.other, 'body', end); other = s.other; } else { const [x, z] = at(s.at), past = _d.copy(to).sub(A.at).setY(0).normalize(); if (s.into === 'dirt') end.set(x + (s.off?.[0] || 0) * 1.1, 0.02, z + (s.off?.[1] || 0) * 1.1); else end.set(x - past.x * 0.55, s.into === 'wall' ? rr(0.9, 1.7) : rr(0.35, 0.8), z - past.z * 0.55); if (T && s.into === 'dirt' && Math.hypot(end.x - T.x, end.z - T.z) < 0.5) { end.x += past.z * 0.7; end.z -= past.x * 0.7; } }
      A.barrel(from); _d.subVectors(end, from).normalize(); this.w.flash.fire(from, _d, g.pellets ? 1.5 : g.base === 'rail' ? 1.3 : 0.9, g.type === 'shock' || g.type === 'cryo', A.muzzle); A.fired(); this.audio.gunshot(e.i ? 0.8 : 0.95, from, id, a.foe ? 1 : e.i ? g.lvl || 1 : this.gunLvl); if (g.base === 'thumper') play('launch');
      if (g.blast == null && g.base !== 'thumper') { this.w.trace(from, end, LAMP[g.type], g.base === 'rail' ? 1.8 : 1); if (g.pellets) for (let p = 0; p < 4; p++) this.w.trace(from, _q.set(end.x + rr(-0.5, 0.5), Math.max(0.05, end.y + rr(-0.5, 0.5)), end.z + rr(-0.5, 0.5)), LAMP[g.type], 0.7); } else { this.w.trace(from, end, 0xffb060, 1.6); }
      if (s.ok && T) this.hurt(e.to, s, { from: from.clone(), to: end.clone(), size: g.pellets ? 1.5 : g.base === 'rail' ? 1.6 : many ? 0.75 : 1, sum, quiet: many, again: many ? again : null, by: a }); else if (other != null) this.hurt(other, s, { from: from.clone(), to: end.clone(), sum, quiet: many, by: a }); else if (!s.ok || th) this.lands(end, s.into || 'cover', g);
      mine ||= many && !!T?.show; if (many && k < e.shots.length - 1) await this.w.wait(0.085);
    }
    if (many) this.total(sum); this.words(e, a, T && this.f.all[e.to]); if (T && !e.shots.some((s) => s.ok)) { this.over(e.to, 'MISS', 'miss'); this.near(e.to, A.x, A.z); } await this.E.rest(this.w.closeT ? 1.5 : 0.42); if (e.i) A.upT = 0; if (e.i && !A.lying) this.crouch(e.i);
  }
  // that was close: they get their head down, or out of the way
  near(i, x, z) { const c = this.w.cast[i]; if (c instanceof Beast || c.lying || c.flatT || c.busy || c.S.B.on || c.low > 0.5) return; const dx = c.x - x, dz = c.z - z, l = Math.hypot(dx, dz) || 1, s = Math.random() < 0.5 ? 1 : -1, v = rr(0.35, 0.8) * s; c.S.room = Math.min(this.room(i, (dz / l) * s, (-dx / l) * s), 0.5); if (Math.random() < 0.55) c.dodge((dz / l) * v, (-dx / l) * v, 'duck'); else c.A.start(Math.random() < 0.6 ? 'duck' : 'wince', { rate: rr(0.85, 1.15) }); }
  // where a miss goes
  lands(p, into, g) { if (into === 'dirt') { this.w.puff(p.x, 0, p.z, g.base === 'rail' ? 16 : 9, 2.2); this.audio.thud?.(0.25); } else { this.w.sparks.burst(p, 8, 5); this.w.puff(p.x, p.y - 0.4, p.z, 5, 1.6); this.audio.hit('clank', 0.35); } }

  // ---- blows
  async on_swing(e) {
    const A = this.w.cast[e.i], T = this.w.cast[e.to], a = this.f.all[e.i], s = e.shots[0], man = !(A instanceof Beast), arm = man ? A.tool.id : null, M = man && MELEE[arm], W = man && SWING[arm]; this.watch(A, T); if (e.shots.some((q) => q.out) && this.ends() === 'won') this.w.closeT = 1; if (man) { A.A.stop(); await A.ready(); } await A.turned(T.x, T.z); if (T && !T.lying && !T.flatT) T.face(A.x, A.z);
    const from = V(A.x, 1.2, A.z), dx = T.x - A.x, dz = T.z - A.z, l = Math.hypot(dx, dz) || 1, any = e.shots.some((q) => q.ok), blow = (i, q, part, o = {}) => this.hurt(i, q, { from, to: this.spotOn(i, part, V(), q.spot), size: a.beast ? 0.7 : W.size || 1.15, blunt: man && !W.cut, how: 'swing', by: a, kg: M?.kg, ...o }), miss = (i) => { const c = this.w.cast[i]; this.over(i, 'MISS', 'miss'); if (c instanceof Beast) { c.reachX = (dz / l) * 0.35; c.reachZ = (-dx / l) * 0.35; } }, land = () => {
      if (s.ok) blow(e.to, s, e.part); else { miss(e.to); if (man) this.audio.thud(0.15); } if (s.ok && W?.snd) play(W.snd); if (man && A.tool.ram) A.tool.out = 1; for (const q of e.wide || []) { if (q.ok) blow(q.i, q, 'body', { size: 0.8 }); else miss(q.i); }
      if (a.beast && s.ok) play(a.beast === 'scorpion' ? 'crack' : 'bite'); this.words(e, a, this.f.all[e.to]);
    }, away = () => { if (any || T instanceof Beast || T.lying || T.flatT) return; const q = Math.random() < 0.5 ? 1 : -1, side = rr(0.5, 0.95) * q, k = rr(0.3, 0.75); T.S.room = Math.min(0.6, this.room(e.to, dx / l, dz / l)); T.dodge((dx / l) * k + (dz / l) * side, (dz / l) * k - (dx / l) * side, Math.random() < 0.3 ? 'duck' : 'lean'); }; // they see it coming, and that is why it misses
    if (!man) { if (Math.random() < 0.5 && a.beast !== 'rat') play(a.beast === 'scorpion' ? 'crack' : 'snarl'); this.w.wait(0.16).then(away); if (a.beast === 'scorpion' && e.shots[0].type && a.sting && e.gun == null && this.f.all[e.to].venom) await A.sting(T.x, T.z, land); else await A.spring(T.x, T.z, land); await this.E.rest(this.w.closeT ? 1.2 : 0.06); return; }
    A.now(); const was = A.fists, heavy = a.mind === 'heavy', low = T instanceof Beast || T.flat > 0.5, set = low ? W.low : W.up, pick = set.filter((n) => n !== A.lastBlow), name = (pick.length ? pick : set)[Math.floor(Math.random() * (pick.length || set.length))], near = nearOf(W, name, l, low ? 0.08 : 0); A.lastBlow = name; A.fists = true; A.upT = 0; A.choke = chokeOf(W, name, l); if (W.on) { A.work = 1; play(W.on); }
    const s0 = A.strike(name, T.x, T.z, near, heavy ? 1 : rr(0.98, 1.12) * (W.rate || 1)), more = e.shots.length > 1; this.w.wait(s0 - 0.16).then(away); this.w.wait(s0 - (W.air || 0.1)).then(() => { if (W.whoosh) play(W.whoosh); }); await this.w.wait(s0);
    if (!more) { land(); await this.w.wait(s0 * 0.8); } else { // it stays in them, and does it again
      const sum = new Map(); for (const [k, q] of e.shots.entries()) { if (q.ok) { blow(e.to, q, e.part, { sum, quiet: true }); if (W.snd) play(W.snd); } else if (!any && !k) miss(e.to); if (k < e.shots.length - 1) await this.w.wait(0.14); } this.total(sum); this.words(e, a, this.f.all[e.to]); await this.w.wait(s0 * 0.55); }
    A.work = 0; A.choke = 0; A.fists = was; await this.E.rest(this.w.closeT ? 1.2 : 0.08);
  }

  // ---- what it does to them. sum: added up and said at the end of a burst
  hurt(i, s, { from = null, to = null, size = 1, sum = null, quiet = false, blunt = false, again = null, how = 'shot', by = null, kg = 0 } = {}) {
    const c = this.w.cast[i], a = this.f.all[i], S = this.shown[i]; S.hp = Math.max(0, S.hp - (s.hp || 0)); S.armor = Math.max(0, S.armor - (s.armor || 0)); if (from) _d.set(c.x - from.x, 0, c.z - from.z).normalize(); else _d.set(0, 0, 1); const dir = _d.clone(), any = (s.hp || 0) + (s.armor || 0) > 0;
    if (any) { const p = to || V(c.x, c.tall * 0.6, c.z), held = !s.hp, g = by?.gun, body = !s.part || s.part === 'body', push = pushOf({ how, base: g?.base, lvl: by && !by.i ? this.gunLvl : g?.lvl || 1, beast: by?.beast, scale: by?.scale, heavy: by?.mind === 'heavy', crit: s.crit, held, kg }), spot = c.lying || c.away ? null : ((c.S && !(c instanceof Beast) && ((c.S.room = this.room(i, dir.x, dir.z)), (c.worn = 1 - S.hp / Math.max(1, S.hpMax)), c.busy && !a.out && s.hp > 0 && c.A.stop(0.1))), c.struck({ from: from ? from.clone().setY(1.3) : null, to: body ? p : undefined, limb: LIMB[s.part], push, type: s.type, held, blast: how === 'blast' ? dir : null }));
      if (a.beast && !c.r) { this.w.puff(p.x, p.y - 0.4, p.z, 5, 1.5); if (held) this.w.sparks.burst(p, 6, 4); } else { this.w.gore.hit(c.r, { type: s.type || 'kinetic', size: size * (blunt ? 0.8 : 1), held, from: from ? from.clone().setY(1.3) : null, to: s.part && s.part !== 'body' ? undefined : p, limb: LIMB[s.part], alive: !s.out, vel: V(), ...(spot || {}) }); if (held) this.w.sparks.burst(p, 7, 4.5); }
      if (held && !blunt) this.audio.hitBike(p); else this.audio.hitRider(p); if (blunt) this.audio.thud(0.7); if (s.hp > 0 && !s.out) this.cry(i, 'hurt'); if (i === 0) this.w.jolt(s.hp ? 0.16 : 0.07); }
    if (sum) { const q = sum.get(i) || { hp: 0, armor: 0 }; q.hp += s.hp || 0; q.armor += s.armor || 0; q.crit ||= s.crit; sum.set(i, q); } if (!quiet) this.total(new Map([[i, s]]));
    if (s.held) this.over(i, i ? 'THE BANDAGE CLOSED IT' : 'YOUR SUIT STOPPED IT', 'good'); if (s.spared) this.over(i, 'STILL STANDING', 'good'); if (s.bare && !s.out) this.over(i, 'NO ARMOUR LEFT', 'warn');
    if (s.bad === 'leg') { c.limp = 1; this.over(i, 'LEG WOUNDED', 'warn'); } else if (s.bad === 'arm') { if (a.beast) this.over(i, 'STING BROKEN', 'warn'); else if (a.foe) { c.drop?.(); this.gunDown(i); this.over(i, 'DROPPED THE GUN', 'warn'); } else this.over(i, 'ARM WOUNDED', 'warn'); } else if (s.bad === 'daze') this.over(i, 'DAZED', 'warn');
    if (s.out) this.down(i, dir, 1, s.end, { from, to, again }); else { if (s.floor && !a.beast) { c.knock(dir.clone(), how === 'blast' ? 1.25 : 1); this.over(i, 'KNOCKED DOWN', 'warn'); } if (s.path) { const [x, z] = at(s.path[s.path.length - 1]); c.slide(x, z); } } this.show();
  }
  total(sum) { for (const [i, s] of sum) { if (s.hp > 0.4) this.over(i, `${Math.max(1, Math.round(s.hp))}`, `hp${s.crit ? ' crit' : ''}`); if (s.armor > 0.4) this.over(i, `${Math.max(1, Math.round(s.armor))}`, 'arm'); } }
  cry(i, kind) { const a = this.f.all[i]; if (a.beast) play(CRY[a.beast]); else if (this.voices[i]) this.audio.say(kind, this.voices[i]); }
  // end: a finishing hit (finish.js), or the ordinary fall
  down(i, dir, k = 1, end = null, hit = {}) {
    const c = this.w.cast[i]; if (c.lying) return; this.cry(i, 'die'); const own = this.E.show(c, end, { ...hit, dir }); if (!own) c.fall(dir.clone(), k); this.shown[i].out = true; this.shown[i].hp = 0; this.seen(i); if (this.f.all[i].foe) { for (const q of this.w.crowd) q.cheer(1); this.yell(this.ends() ? 1 : 0.6); } else if (!i) for (const f of this.f.foes) if (this.voices[f.i]) { this.audio.say('laugh', this.voices[f.i], 0.9); break; } if (this.ends()) { const w = this.w; w.frame([own ? { get x() { return c.x + Math.sin(w.yawT) * 1.15; }, get z() { return c.z + Math.cos(w.yawT) * 1.15; } } : c]); w.closeT = 1; /* a finishing hit is looked at in the middle of the picture, not with room to walk above it */ if (!own) this.w.slow(0.32, 1.5); }
  }
  gunDown(i) { const c = this.w.cast[i]; if (!c.gun || c.dropped) return; const [x, z] = at(this.f.all[i].at), g = c.gun.group.clone(); g.visible = true; g.traverse((o) => { o.visible = true; }); g.position.set(x + 0.35, 0.05, z + 0.25); g.rotation.set(0, rr(0, 6), Math.PI / 2); this.w.scene.add(g); c.dropped = g; }

  // ---- things that go off
  async on_lob(e) {
    const A = this.w.cast[e.i], a = this.f.all[e.i], [x, z] = at(e.at); if (e.big) { this.at(x, z); await this.w.wait(0.25); play('launch'); await this.w.lob(V(x + 1.6, 15, z + 1.2), V(x, 0.2, z), { high: 0, s: 0.42 }); this.marks = this.marks.filter((m) => m.i !== e.i); this.show(); return; }
    A.lowT = 0; A.now?.(); A.fists = false; this.watch(A, { x, z }); A.A?.stop(); await A.ready?.(); A.look(x, 2.2, z); A.upT = 1; await A.turned(x, z); await this.w.wait(A.up > 0.8 ? 0.05 : 0.2); const from = A.barrel(V()); this.w.flash.fire(from, _d.set(x, 1.5, z).sub(from).normalize(), 1.2, false, A.muzzle); A.fired(); this.audio.gunshot(0.95, from, e.i ? 'thumper' : this.gun, e.i ? 1 : this.gunLvl); await this.w.lob(from, V(x, 0.3, z), { high: 1.2, s: 0.28 + dist(a.at, e.at) * 0.03 });
  }
  async on_boom(e) {
    const [x, z] = at(e.at); this.at(x, z); this.w.bang(x, z, e.big); this.audio.explosion({ x, y: 0.6, z }, e.big ? 0.7 : 0.4, 'ground'); const sum = new Map(); if (e.hits.some((h) => h.out) && this.ends()) this.w.closeT = 1;
    for (const h of e.hits) this.hurt(h.i, { ...h, type: h.type === 'kinetic' ? 'explosion' : h.type }, { from: V(x, 0.3, z), size: 1.5, sum, how: 'blast' }); if (e.hits.length) this.tell(`${e.hits.map((h) => Cap(called(this.f.all[h.i])) + (h.hp || h.armor ? ` ${h.i ? 'takes' : 'take'} ${Math.round((h.hp || 0) + (h.armor || 0))}` : ' slides in')).join('. ')}.`, 'hit'); await this.E.rest(0.7);
  }
  on_fuel(e) { this.w.burn(e.at); this.tell('The fuel drums explode.', 'hit'); return null; }
  async on_mark(e) {
    const c = this.w.cast[e.i], [x, z] = at(e.at); this.watch(c, { x, z }); c.look(c.x + (x - c.x) * 0.25, 9, c.z + (z - c.z) * 0.25); c.upT = 1; await c.turned(x, z); await this.w.wait(0.35); const from = c.barrel(V()); this.w.flash.fire(from, _d.set(0, 1, 0), 1.4, false, c.muzzle); c.fired(); this.audio.gunshot(0.9, from, 'thumper', 2); play('launch'); this.w.lob(from, V(from.x + (x - from.x) * 0.2, 15, from.z + (z - from.z) * 0.2), { high: 0, s: 0.5 });
    this.marks.push(e); this.show(); this.tell(`${Cap(called(this.f.all[e.i]))} fires a grenade high into the air. It will land on the orange ground.`, 'warn'); await this.w.wait(0.75); c.upT = 0;
  }
  async on_wave(e) { const A = this.w.cast[e.i], T = this.w.cast[e.to]; A.look(T.x, 1.1, T.z); A.upT = 1; await A.turned(T.x, T.z); await this.w.wait(0.2); const from = A.barrel(V()); this.w.flash.fire(from, _d.set(T.x, 1, T.z).sub(from).normalize(), 1.8, true, A.muzzle); A.fired(); this.audio.gunshot(1, from, this.gun, this.gunLvl); for (let i = 1; i < 5; i++) this.w.puff(A.x + ((T.x - A.x) * i) / 4, 0, A.z + ((T.z - A.z) * i) / 4, 6, 3); for (const h of e.hits) this.hurt(h.i, h, { from, size: 0.9 }); await this.E.rest(0.6); }
  on_link(e) { const a = this.w.cast[e.from], b = this.w.cast[e.to]; this.w.trace(V(a.x, a.tall * 0.6, a.z), V(b.x, b.tall * 0.6, b.z), 0x9ad8ff, 1.6); this.hurt(e.to, e, { from: V(a.x, 1, a.z), size: 0.7 }); return this.E.rest(0.25); }

  // ---- the rest
  async on_gone(e) { const c = this.w.cast[e.i], a = this.f.all[e.i], [x, z] = at(e.at), l = Math.hypot(x, z) || 1; this.tell(a.foe ? `${Cap(called(a))} gives up and runs away.` : a.i ? `${Cap(called(a))} ${this.f.g.open ? 'gets away and waits at the bikes' : 'leaves and waits for you at the gate'}.` : 'You leave the pit.', a.foe ? 'good' : ''); c.upT = 0; c.lowT = 0; await c.walk([[x + (x / l) * 3.4, z + (z / l) * 3.4]], c instanceof Beast ? 4.5 : 3.4); c.away = true; c.g.visible = false; this.shown[e.i].out = true; this.show(); }
  async on_cold(e) { play('reload'); this.w.cast[e.i].A?.start('fill'); this.over(e.i, 'THE ICE BOX: GUN CHARGED', 'good'); this.tell('Your gun had no charge left, and THE ICE BOX has filled it. It does this once in each fight.'); this.show(); await this.w.wait(0.45); }
  async on_charge(e) { const c = this.w.cast[e.i]; c.upT = 0; c.A?.start('fill', { rate: 1.1 }); play('reload'); this.tell(e.i ? `${Cap(called(this.f.all[e.i]))} charges the gun.` : 'You charge the gun.'); this.show(); await this.w.wait(e.i ? 0.45 : 0.3); }
  // another gun, or something else to hit with
  async on_draw(e) {
    const c = this.w.cast[e.i], a = this.f.all[e.i], gun = e.kind === 'gun', x = (gun ? a.guns : a.blows).find((q) => q.id === e.id); c.upT = 0; await c.ready?.(); if (gun) this.audio.arm([gunModel(x.id)]); c.change(() => { if (gun) { c.carry(x.id, x.lvl || 1, x.relic ? TINT[x.type] : null); if (!e.i) { this.gun = gunModel(x.id); this.gunLvl = x.lvl || 1; } } else c.hold(x.id, x.lvl); c.fists = !gun; play(gun ? 'reload' : 'draw'); });
    this.tell(`${e.i ? `${Cap(called(a))} takes` : 'You take'} out ${/^THE /.test(x.name) ? '' : !e.i ? 'the ' : /^[AEIOU]/.test(x.name) ? 'an ' : 'a '}${x.name}.`); this.show(); await this.w.wait(0.52);
  }
  async on_grab(e) { const c = this.w.cast[e.i]; await c.ready?.(); c.A?.start('grab'); await this.w.wait(0.45); c.dropped?.removeFromParent(); c.dropped = null; c.take?.(); this.tell(`${Cap(called(this.f.all[e.i]))} picks the gun up again.`, 'warn'); await this.w.wait(0.25); }
  on_end(e) { const c = this.w.cast[e.i]; c.upT = 0; this.crouch(e.i); if (e.kept > 0 && (e.i === 0 || this.led?.(this.f.all[e.i]))) this.over(e.i, `${e.kept} AP KEPT`, 'arm'); return null; }
  async on_eat(e) { const c = this.w.cast[e.i]; c.head = 0.7; this.tell(`${Cap(called(this.f.all[e.i]))} stops to eat the food.`, 'good'); await this.w.wait(0.7); c.head = 0; }
  async on_heal(e) { const c = this.w.cast[e.i], S = this.shown[e.i], a = this.f.all[e.i], who = Cap(called(a)); c.upT = 0; await c.ready?.(); c.A?.start('wrap', { rate: 1.25 }); await this.w.wait(0.6); S.hp = Math.min(S.hpMax, S.hp + e.hp); c.limp = 0; c.worn = 1 - S.hp / Math.max(1, S.hpMax); if (e.hp) this.over(e.i, `+${e.hp}`, 'good'); this.tell(e.id === 'filler' ? `The filler paste closes all wounds and gives back ${e.hp} life.` : `${who} ${e.i ? 'puts' : 'put'} on a bandage. It gives back ${e.hp} life.`, 'good'); this.show(); await this.w.wait(0.45); this.crouch(e.i); }
  async on_throw(e) { const c = this.w.cast[e.i], [x, z] = at(e.at); c.upT = 0; c.A.stop(); await c.ready(); await c.turned(x, z); const was = c.fists, iron = c.iron; c.fists = true; if (iron) iron.scale.setScalar(0.001); c.A.start('throw'); await this.w.wait(0.5); await this.w.lob(V(c.x, 1.7, c.z), V(x, 0.15, z), { high: 1.8, s: 0.55 }); c.fists = was; if (iron) iron.scale.setScalar(1); if (e.id === 'cans') { this.audio.hit('clank', 0.4); this.w.puff(x, 0, z, 4, 1.2); this.tell(e.eat.length ? `The tins land on the ground, and ${e.eat.length > 1 ? 'two of the animals turn' : 'one of the animals turns'} to the food.` : 'The tins land on the ground, but no animal goes to them.', e.eat.length ? 'good' : ''); await this.w.wait(0.3); } }
  on_late(e) { this.hurt(e.i, e, { size: 0.9 }); return this.E.rest(0.35); }
  on_burn(e) { this.hurt(e.i, { ...e, type: 'incendiary' }, { size: 0.6 }); this.tell(`${Cap(called(this.f.all[e.i]))} ${e.i ? 'is' : 'are'} on fire.`, e.i ? '' : 'warn'); return this.w.wait(0.25); }
  on_venom(e) { const S = this.shown[e.i]; S.hp = Math.max(1, S.hp - e.hp); this.over(e.i, `${e.hp}`, 'venom'); if (e.i === 0) this.tell('The poison does more damage.', 'warn'); this.w.cast[e.i].blow(_d.set(0, 0, 1), 0.5); this.show(); return this.w.wait(0.2); }
  async on_up(e) { const c = this.w.cast[e.i]; if (c.rise) await c.rise(); else await this.w.wait(0.35); }
  on_mend(e) { const S = this.shown[e.i]; S.hp = Math.min(S.hpMax, S.hp + e.hp); S.armor = Math.min(S.armorMax, S.armor + e.armor); this.show(); return null; }
  on_shaken(e) { this.over(e.i, `STUNNED  ${e.ap} AP LESS`, 'warn'); return null; }
  // whoever is still standing lets them know, or needs a moment
  on_over(e) { const won = this.ends(0) === 'won'; for (const a of this.f.all) { const c = this.w.cast[a.i]; if (c instanceof Beast || a.out || c.lying || c.away || c.flatT || (!a.foe) !== won) continue; c.upT = 0; const s = this.shown[a.i], tired = s.hp < s.hpMax * 0.35; this.w.wait(rr(0.1, 0.5)).then(() => { if (!c.lying && !c.S.B.on) c.A.start(tired ? 'spent' : ['high', 'both', 'pump', 'high'][Math.floor(Math.random() * 4)], { rate: rr(0.9, 1.1), over: 0.2 }); }); } const you = this.w.cast[0]; if (won && !you.lying && !this.f.you.out && !this.w.still) { this.w.closeT = 0.85; this.w.frame([you]); you.face(this.w.camera.position.x, this.w.camera.position.z); } return this.w.wait(won ? 1.6 : 1.1); }

  // one line about it, dry
  words(e, a, t) {
    const you = !a.i, A = Cap(called(a)), T = t ? called(t) : '', hits = e.shots.filter((s) => s.ok), hp = Math.round(hits.reduce((n, s) => n + (s.hp || 0), 0)), ar = Math.round(hits.reduce((n, s) => n + (s.armor || 0), 0)), out = e.shots.some((s) => s.out && s.ok), crit = hits.some((s) => s.crit), S = you ? '' : 's';
    if (!t) { this.tell(hits.length ? 'The shot hits the fuel drums.' : 'The shot misses the fuel drums.', hits.length ? 'hit' : 'miss'); return; } const blow = e.t === 'swing', word = blow ? (a.beast ? (a.beast === 'scorpion' ? 'get' : 'bite') : SWING[this.w.cast[a.i].tool.id].verb) : 'hit', verb = word === 'punch' && !you ? 'punche' : word, bit = PART[e.part] && t.shape === 'man' ? ` in ${PART[e.part]}` : PART[e.part] ? ` in ${e.part === 'arm' ? 'the sting' : PART[e.part]}` : '';
    const o = e.shots.find((s) => s.into === 'body'), b = o && this.f.all[o.other]; if (!hits.length && b) { this.tell(`${A} miss${you ? '' : 'es'} ${T} and hit${S} ${called(b)}.${o.out ? ` ${Cap(called(b))} ${b.i ? 'goes' : 'go'} down.` : ''}`, b.foe ? 'hit' : 'warn'); return; }
    if (!hits.length) { const c = e.shots.find((s) => s.into === 'cover'); this.tell(c ? `${A} miss${you ? '' : 'es'}. The shot hits what ${T} ${t.i ? 'is' : 'are'} hiding behind.` : `${A} miss${you ? '' : 'es'} ${T}.`, 'miss'); return; }
    const n = e.shots.length > 1 ? (blow ? (hits.length > 1 ? ` ${hits.length === 2 ? 'twice' : `${hits.length} times`}` : '') : ` with ${hits.length} of ${e.shots.length} rounds`) : '', side = (e.wide || []).filter((q) => q.ok), also = side.length ? ` ${you ? 'You' : 'The same blow'} also hit${you ? '' : 's'} ${side.map((q) => called(this.f.all[q.i])).join(' and ')}.` : ''; this.tell(`${crit ? 'This one did a lot of damage. ' : ''}${A} ${verb}${S} ${T}${bit}${n}${hp ? ` for ${hp} life` : ''}${ar ? (hp ? `, and ${t.i ? 'the' : 'your'} armour takes ${ar}` : `. ${t.i ? 'The' : 'Your'} armour takes ${ar}`) : ''}.${out ? ` ${Cap(T)} ${t.i ? 'goes' : 'go'} down.` : ''}${also}`, t.foe ? 'hit' : 'warn');
  }
}
