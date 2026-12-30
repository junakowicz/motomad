import { Brawl, COST, THROW, KEEP } from './rules.js';
import { lay } from './ground.js';
import { foesOf } from './ladder.js';
import { BrawlWorld } from './world.js';
import { Stage, called } from './stage.js';
import { at, disc, dist, round } from './hex.js';
import { play as click } from '../../ui/uiSound.js';

// ---------------------------------------------------------------------------
// One fight: the rules (rules.js), the picture (world.js, stage.js) and whoever
// is playing. Everything a player can do is a method in here, so mouse, keys,
// touch and a test all do the same things; BrawlScreen.jsx only draws the panel.
//   state      what the panel shows. onChange() when it has changed
//   mode       'act' walk or attack   'aim' choose where to hit   'powder', 'cans' throw it
//   onOver(how, bout)   'won', 'lost' or 'left', once, when it has been played out
// ---------------------------------------------------------------------------
const FAST = 4.2, Cap = (s) => s[0].toUpperCase() + s.slice(1);
export class Bout {
  constructor(mount, { town, R, seed, hue, you, look, flesh, host = null, onChange = () => {}, onOver = () => {}, says = null, touch = false, open = null }) { // open: a fight by the road, { foes, mates: as mates.js has them, story }
    this.R = R; this.touch = touch; this.onChange = onChange; this.onOver = onOver; const ground = lay(seed, R.ground), foes = open ? open.foes : foesOf(R), mates = open?.mates || []; if (flesh) you.flesh = flesh; this.f = new Brawl({ seed, ground, you, mates: mates.map((m) => m.a), foes }); this.you = this.f.you; this.log = []; this.n = 0; this.says = says;
    this.world = new BrawlWorld(mount, { town, ground, hue, fight: this.f, you: look, mates, host, watchers: open ? 0 : 3, story: open?.story }); this.stage = new Stage(this.world, this.f, { gun: look.gun, gunLvl: look.gunLvl, tell: (t, k) => this.tell(t, k), show: () => this.changed() });
    this.mode = 'act'; this.fist = !you.gun; this.hover = null; this.cursor = null; this.by = 'mouse'; this.mine = false; this.over = null; this.aimed = null; this.hurrying = false; this.said = {}; this.state = this.shot();
    this.input(mount);
  }
  dispose() { this.off?.(); this.stage.dispose(); this.world.dispose(); }
  tell(t, k = '') { this.log.push({ n: ++this.n, t, k }); if (this.log.length > 40) this.log.shift(); this.changed(); }
  changed() { if (this.dirty) return; this.dirty = true; queueMicrotask(() => { this.dirty = false; this.state = this.shot(); this.onChange(this.state); }); }
  // everything the panel needs, as plain values
  shot() {
    const a = this.you, S = this.stage?.shown[0] || a, g = a.gun, who = this.stage?.whose, w = who != null ? this.f.all[who] : null;
    return { mine: this.mine, over: this.over, mode: this.mode, fist: this.fist, ap: this.mine ? a.ap : 0, apMax: a.apMax, cost: this.cost || 0, hp: S.hp, hpMax: S.hpMax, armor: S.armor, armorMax: S.armorMax, gun: g ? { name: g.name, left: Math.round(g.left), pool: Math.round(g.pool), cost: g.cost, ap: g.ap, shots: Math.floor(g.left / g.cost) } : null, iron: { name: a.fist.name, ap: a.fist.ap }, bag: { ...a.bag }, bad: { ...a.bad }, turn: this.f.turns, whose: w ? (w.i ? w.name : 'YOU') : '', open: !!this.f.g.open, pals: this.stage ? this.f.all.filter((x) => x.i && !x.foe).map((x) => { const q = this.stage.shown[x.i]; return { id: x.id, name: x.name, life: q.hp / q.hpMax, armor: q.armorMax ? q.armor / q.armorMax : 0, out: q.out }; }) : [], left: this.stage ? this.f.all.filter((x) => x.foe && !this.stage.shown[x.i].out).length : 0, log: this.log.slice(-6), aim: this.aimed != null && this.mode === 'aim' ? this.aims() : null, way: !!this.way, gate: this.f.g.gates.has(a.at), marks: this.stage?.marks.length || 0, inMark: this.markedAt(a.at), hurry: this.hurrying, line: this.line || null };
  }
  markedAt(h) { return (this.stage?.marks || []).some((m) => dist(m.at, h) <= m.r); }

  // ---- how it goes
  async begin() { const W = this.world; if (W.camera.aspect < 0.8) W.along(W.cast[0], W.cast.filter((c) => c.a.foe)); this.stage.all(); W.framed(9, W.camera.aspect); W.focus.copy(W.want); W.paused = false; await this.world.wait(this.world.still ? 0.1 : 1.5); await this.pass(this.f.take()); }
  // play it out, let the others have their turns, and give it back
  async pass(list) {
    if (!list) return false; this.mine = false; this.way = false; this.cost = 0; this.mode = 'act'; this.aimed = null; this.hint(); this.changed(); await this.stage.play(list); if (this.world.disposed) return true;
    while (!this.f.over && this.f.who.i) { const all = []; while (!this.f.over && this.f.who.i) { const l = this.f.act(); if (!l) break; all.push(...l); } this.world.rate = this.hurrying ? FAST : 1.15; await this.stage.play(all); if (this.world.disposed) return true; } this.world.rate = 1;
    if (this.f.over) return this.finish(); this.hurrying = false; this.mine = true; this.map = this.f.reach(); if (this.cursor != null && !this.f.g.all.has(this.cursor)) this.cursor = null; this.stage.all(); this.repoint(); this.changed(); this.teach();
    if (this.you.ap < 1) { await this.world.wait(0.25); if (this.mine && this.you.ap < 1) this.end(); } return true;
  }
  finish() { if (this.over) return true; this.over = this.f.over; this.mine = false; this.world.gridOn = 0; if (this.world.camera.aspect > 1.2) this.world.asideT = 0.2; this.stage.tags.forEach((_, k) => this.stage.untag(k)); if (this.over === 'won') for (const c of this.world.crowd) c.cheer(2); this.changed(); this.onOver(this.over, this); return true; }
  end() { if (!this.mine) return false; click('move'); return this.pass(this.f.end()); }
  hurry(on = true) { if (this.mine || this.over) return; this.hurrying = on; if (this.f.who.i || this.stage.whose) this.world.rate = on ? FAST : 1.15; this.changed(); }

  // ---- what you can do
  walk(h) { if (!this.mine) return false; const r = this.map.get(h); if (!r || !r.cost || r.cost > this.you.ap) return false; return this.pass(this.f.walk(h, this.map)); }
  // what would be used on them: the one you have chosen, or the iron when the gun is empty and they are close enough
  means(t) { const o = this.f.odds(this.you, t, { fist: this.fist }); if (this.fist || !this.you.gun) return { ...o, fist: true }; if (o.why === 'THE GUN IS EMPTY' && dist(this.you.at, t.at) === 1) { const q = this.f.odds(this.you, t, { fist: true }); if (!q.why) return { ...q, fist: true }; } return { ...o, fist: false }; }
  hit(i, part = 'body') { const t = this.f.all[i]; if (!this.mine || !t || t.out) return false; const m = this.means(t), l = this.f.hit(t, { part, fist: m.fist }); if (!l) { this.no(m.why || this.f.odds(this.you, t, { part, fist: m.fist }).why); return false; } return this.pass(l); }
  shootAt(h) { if (!this.mine) return false; const o = this.f.oddsAt(h), l = this.f.shootAt(h); if (!l) { this.no(o.why); return false; } return this.pass(l); }
  charge() { if (!this.mine) return false; const g = this.you.gun, l = this.f.charge(); if (!l) { this.no(!g ? null : g.left >= g.pool ? 'THE GUN IS FULL' : 'NOT ENOUGH AP'); return false; } return this.pass(l); }
  use(id, h = null) { if (!this.mine) return false; const l = this.f.use(id, h); if (!l) { this.no(this.you.ap < COST.bag ? 'NOT ENOUGH AP' : h == null ? 'YOU DON’T NEED IT NOW' : 'NOT THERE'); return false; } return this.pass(l); }
  leave() { if (!this.mine) return false; if (this.f.g.gates.has(this.you.at)) { const l = this.f.leave(); if (!l) { this.no('NOT ENOUGH AP'); return false; } return this.pass(l); } const [to, d] = [...this.f.g.gates].filter((h) => !this.f.on(h)).map((h) => [this.f.field(h, this.you), h]).map(([m, h]) => [[...this.map.keys()].reduce((q, x) => ((m.get(x) ?? 99) < (m.get(q) ?? 99) ? x : q), this.you.at), m.get(this.you.at) ?? 99, h]).sort((a, b) => a[1] - b[1])[0] || [null, 99];
    if (d > 90 || to === this.you.at) { this.tell(d > 90 ? `They’re in the way. You can’t get to ${this.f.g.open ? 'the road' : 'a gate'} from here.` : `You can only leave ${this.f.g.open ? 'at either end of the road' : 'through a gate'}, and you’ve no points left to walk.`, 'warn'); return false; }
    if (this.way) return this.walk(to); this.way = true; this.tell(`You can only leave ${this.f.g.open ? 'at either end of the road. The nearest' : 'through a gate. The nearest'} is ${d} ${d === 1 ? 'step' : 'steps'} away. Press again to walk there.`, 'warn'); this.cursor = to; this.by = 'keys'; this.show(to); this.changed(); return false; // once shows the way, twice goes
  }
  swap(fist = !this.fist) { if (!this.you.gun || !this.you.armed) fist = true; if (this.fist === fist) return; this.fist = fist; click('move'); this.repoint(); this.changed(); }
  no(why) { if (!why) return; click('back'); this.stage.over(0, why, 'arm'); }
  aim(on = this.mode !== 'aim') { if (!this.mine) return; this.mode = on ? 'aim' : 'act'; this.aimed = null; click('move'); if (on) { const t = this.target(); if (t != null) this.aimed = t; } this.repoint(); this.changed(); }
  target() { const i = this.hover?.i ?? (this.cursor != null ? this.f.on(this.cursor)?.i : null); if (i) return i; const L = this.f.foes.filter((t) => this.means(t).ok).sort((a, b) => dist(a.at, this.you.at) - dist(b.at, this.you.at)); return L[0]?.i ?? null; }
  aims() { const t = this.f.all[this.aimed]; if (!t || t.out) return null; const fist = this.means(t).fist, P = this.f.parts(t); return { i: t.i, name: t.name, fist, parts: Object.keys(P).map((k) => { const o = this.f.odds(this.you, t, { part: k, fist }); return { k, name: P[k].name, tip: P[k].tip || 'Easiest', ...o }; }) }; }
  pick(mode) { if (!this.mine) return; this.mode = this.mode === mode ? 'act' : mode; this.aimed = null; click('move'); this.repoint(); this.changed(); }
  back() { if (this.mode !== 'act') { this.mode = 'act'; this.aimed = null; this.repoint(); this.changed(); return true; } return false; }

  // ---- pointing. what: a hex, somebody, or nothing; then the chalk and the words follow
  repoint() { const h = this.by === 'keys' ? this.cursor : null; if (h != null) this.show(h); else if (this.last) this.point(...this.last); else this.hint(); }
  point(x, y, wide = 0) { this.last = [x, y, wide]; this.by = 'mouse'; const p = this.world.pick(x, y, wide), a = p.i && this.f.all[p.i]; if (a && !a.foe) { p.h = a.at; p.i = null; } this.sure = p.sure; // one of yours is not something to press on
    this.show(p.h, p.i || null); return p; }
  show(h, i = null) { if (i == null && h != null) { const b = this.f.on(h); if (b?.foe) i = b.i; } this.hover = { h, i }; this.hint(); }
  hint() {
    const S = this.stage, W = this.world, f = this.f, me = this.you; W.gridOn = this.mine ? 1 : S.marks.length ? 0.8 : 0; const marks = S.marks.flatMap((m) => disc(m.at, m.r)); this.cost = 0; this.line = null; S.untag('hex');
    if (!this.mine) { for (const a of f.all) S.untag(a.i); W.chalk({ marks }); this.changed(); return; }
    const { h, i } = this.hover || {}, thr = this.mode === 'powder' || this.mode === 'cans', hexTag = (h2, html, cls) => { const t = S.tag('hex', cls), [x, z] = at(h2); t.on = null; t.x = x; t.z = z; t.y = 0.25; if (t.html !== html) { t.html = html; t.el.innerHTML = html; } }; let path = null, would = null, theirs = null;
    for (const a of f.all) { if (!a.i || a.foe) continue; if (a.out) { S.untag(a.i); continue; } const s = S.shown[a.i], t = S.tag(a.i, 'pal'), html = `<em>${a.name}</em><i class="bw-life"><s style="width:${Math.round((s.hp / s.hpMax) * 100)}%"></s><u style="width:${Math.round((s.armor / s.armorMax) * 100)}%"></u></i>`; t.on = W.cast[a.i]; if (t.html !== html) { t.html = html; t.el.innerHTML = html; } }
    for (const a of f.all) { if (!a.foe) continue; if (a.out) { S.untag(a.i); continue; } const m = this.means(a), on = a.i === i && !thr, s = S.shown[a.i], t = S.tag(a.i, `${on ? 'on' : ''} ${m.ok && !m.why ? '' : 'no'}`); t.on = W.cast[a.i]; const life = `<i class="bw-life"><s style="width:${Math.round((s.hp / s.hpMax) * 100)}%"></s>${s.armorMax ? `<u style="width:${Math.round((s.armor / s.armorMax) * 100)}%"></u>` : ''}</i>`, word = thr ? '' : on ? (m.ok ? `<b>${m.chance}%</b><em>${m.why || `${m.ap} AP`}</em>` : `<em>${m.why}</em>`) : m.ok ? `<b>${m.chance}%</b>` : ''; const html = word + life; if (t.html !== html) { t.html = html; t.el.innerHTML = html; }
      if (on) { theirs = a.at; if (m.ok) { this.cost = m.ap; this.line = { name: Cap(called(a)), list: m.list, lo: m.lo, hi: m.hi, chance: m.chance, fist: m.fist }; } else this.line = { name: Cap(called(a)), why: m.why, list: [] }; } }
    if (thr) { const ok = h != null && dist(h, me.at) <= THROW && !f.tall.has(h) && (this.mode === 'powder' || !f.solid(h)); if (ok) { would = disc(h, this.mode === 'powder' ? 2 : 0); hexTag(h, `<em>${COST.bag} AP</em>`, 'hex'); this.cost = COST.bag; } else if (h != null) hexTag(h, '<em>TOO FAR</em>', 'hex no'); W.chalk({ marks, would, mine: me.at }); this.changed(); return; }
    if (i == null && h != null && h !== me.at) { const r = this.map.get(h); if (f.fuel.has(h)) { const o = f.oddsAt(h); if (o.ok && !this.fist) { would = disc(h, 2); this.cost = o.ap; hexTag(h, `<b>${o.chance}%</b><em>${o.why || `${o.ap} AP  FUEL`}</em>`, `hex on${o.why ? ' no' : ''}`); this.line = { name: 'FUEL', list: [], blast: 1, chance: o.chance }; } } else if (r?.cost) { path = f.path(this.map, h); this.cost = r.cost; hexTag(h, `<em>${r.cost} AP${this.markedAt(h) ? '  THE NEXT ONE LANDS HERE' : ''}</em>`, `hex${this.markedAt(h) ? ' hot' : ''}`); } }
    W.chalk({ reach: this.map, path, marks, would, mine: me.at, theirs, foes: f.foes.map((a) => a.at) }); this.changed();
  }
  // the press that does it
  press(h, i, touch = false) {
    if (this.over) return; if (!this.mine) { this.hurry(true); return; } if (this.mode === 'powder' || this.mode === 'cans') { if (h != null) this.use(this.mode, h); return; }
    if (i) { if (this.mode === 'aim') { this.aimed = i; click('move'); this.changed(); return; } if (touch && !this.sure && this.armedFoe !== i) { this.armedFoe = i; click('move'); return; } this.armedFoe = null; this.hit(i); return; } if (this.mode === 'aim') { this.back(); return; } if (h == null || h === this.you.at) return; const again = !touch || this.armedHex === h; this.armedHex = h; if (!again) { click('move'); return; }
    if (this.f.fuel.has(h) && !this.fist) this.shootAt(h); else if (!this.walk(h)) { if (!this.f.solid(h) && !this.map.has(h) && !this.f.on(h)) this.no('TOO FAR'); } this.armedHex = null;
  }

  // ---- hands
  input(mount) {
    const el = this.world.renderer.domElement, P = new Map(), T = this; el.style.touchAction = 'none'; let pinch = 0, from = null, moved = false;
    const lit = (e) => { const [x, y] = this.last || [-99, 0]; return this.by === 'mouse' && this.hover && Math.hypot(x - e.clientX, y - e.clientY) < (e.pointerType === 'touch' ? 18 : 3) ? this.hover : this.point(e.clientX, e.clientY, e.pointerType === 'touch' ? 0.28 : 0); }; // what is lit is what a press means, even if the picture has slid a little under the pointer
    const down = (e) => { this.stage.gesture(); P.set(e.pointerId, [e.clientX, e.clientY]); moved = false; from = [e.clientX, e.clientY, this.world.yawT, e.button]; if (P.size === 2) { const [a, b] = [...P.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = true; } if (e.pointerType === 'touch' && P.size === 1 && !(this.mode === 'act' && this.armedHex != null && lit(e) === this.hover)) this.point(e.clientX, e.clientY, 0.28); };
    const move = (e) => { const had = P.has(e.pointerId); if (had) P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom(pinch / Math.max(20, d)); pinch = d; return; }
      if (had && from && (from[3] === 2 || e.pointerType === 'touch' || from[3] === 1)) { const dx = e.clientX - from[0]; if (Math.abs(dx) > 14 || moved) { moved = true; this.world.yawT = from[2] - (dx - Math.sign(dx) * 14) * 0.006; } return; } if (e.pointerType !== 'touch') { const p = this.point(e.clientX, e.clientY); el.style.cursor = this.mine && (p.i || (p.h != null && this.map?.get(p.h)?.cost)) ? 'pointer' : ''; } };
    const up = (e) => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); if (P.size) { moved = true; return; } if (!moved && from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 14) { if (from[3] === 2) { const p = lit(e); if (this.mode !== 'act') this.back(); else if (p.i) { this.mode = 'aim'; this.aimed = p.i; click('move'); this.changed(); } } else if (from[3] === 0) { const touch = e.pointerType === 'touch', p = lit(e); this.press(p.h, p.i, touch); } } if (!this.mine && !this.over && this.hurrying && e.pointerType) this.hurry(false); from = null; };
    const menu = (e) => e.preventDefault(), wheel = (e) => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.08 : 0.93); }, gone = (e) => { P.delete(e.pointerId); from = null; };
    const key = (e) => { if (this.world.paused || this.over || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('[data-stops-keys]')) return; this.stage.gesture(); if (T.key(e.key, e.repeat)) { e.preventDefault(); e.stopPropagation(); } }, keyup = (e) => { if (e.key === ' ' || e.key === 'Enter') this.hurry(false); };
    el.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', gone); el.addEventListener('contextmenu', menu); el.addEventListener('wheel', wheel, { passive: false }); window.addEventListener('keydown', key); window.addEventListener('keyup', keyup); void mount;
    this.off = () => { el.removeEventListener('pointerdown', down); el.removeEventListener('contextmenu', menu); el.removeEventListener('wheel', wheel); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', gone); window.removeEventListener('keydown', key); window.removeEventListener('keyup', keyup); };
  }
  zoom(k) { this.world.zoomT = Math.min(1.5, Math.max(0.55, this.world.zoomT * k)); }
  turn(d) { this.world.yawT += (d * Math.PI) / 3; }
  // true when the key was for us
  key(k, repeat = false) {
    const K = k.length === 1 ? k.toLowerCase() : k, dir = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, 1], s: [0, -1], a: [-1, 0], d: [1, 0] }[K]; if (K === 'q' || K === 'e') { if (!repeat) this.turn(K === 'q' ? -1 : 1); return true; } if (K === '+' || K === '=') { this.zoom(0.9); return true; } if (K === '-') { this.zoom(1.1); return true; }
    if (!this.mine) { if (K === ' ' || K === 'Enter') { this.hurry(true); return true; } return !!dir || K === 'Tab'; }
    if (dir) { this.step(...dir); return true; } if (repeat) return K === ' ' || K === 'Enter' || K === 'Tab';
    if (this.mode === 'aim' && this.aimed != null && /^[1-4]$/.test(K)) { const p = this.aims()?.parts[+K - 1]; if (p) this.hit(this.aimed, p.k); return true; }
    if (K === ' ') { this.end(); return true; } if (K === 'Enter') { const { h, i } = this.hover || {}; if (this.mode === 'aim' && this.aimed != null) { this.hit(this.aimed, 'body'); return true; } this.press(h ?? null, i ?? null); return true; }
    if (K === 'Tab') { const L = this.f.foes.sort((a, b) => dist(a.at, this.you.at) - dist(b.at, this.you.at)); if (!L.length) return true; const n = L.findIndex((t) => t.i === (this.aimed ?? this.hover?.i)), t = L[(n + 1) % L.length]; this.by = 'keys'; this.cursor = t.at; if (this.mode === 'aim') this.aimed = t.i; click('move'); this.show(t.at); return true; }
    if (K === 'f') { this.aim(); return true; } if (K === 'r') { this.charge(); return true; } if (K === 'x') { this.swap(); return true; } if (K === 'l') { this.leave(); return true; } if (K === 'h') { this.use('bandage'); return true; } if (K === 'Escape') return this.back(); return false;
  }
  // the cursor, one hex the way the arrow points on the screen
  step(rx, ry) {
    const h = this.by === 'keys' && this.cursor != null ? this.cursor : this.you.at, y = this.world.yawT, [x0, z0] = at(h), dx = rx * Math.cos(y) - ry * Math.sin(y), dz = -rx * Math.sin(y) - ry * Math.cos(y); let best = null, m = 0.3; for (const n of round(h)) { if (!this.f.g.all.has(n)) continue; const [x, z] = at(n), v = ((x - x0) * dx + (z - z0) * dz) / 1.5 + (n === this.was ? -0.08 : 0); if (v > m) { m = v; best = n; } } if (best == null) return; this.was = h; this.by = 'keys'; this.cursor = best; click('move'); this.show(best);
  }

  // a line at the right moment, once each, and only the first times you are in here (BrawlScreen keeps the list)
  teach() { const s = this.says; if (!s) return; const f = this.f, a = this.you, say = (k, t) => { if (!this.said[k] && s(k)) { this.said[k] = 1; this.tell(t, 'tip'); return true; } return false; }; if (this.stage.marks.length && this.markedAt(a.at) && say('mark', 'The orange ground is where the next one lands. Walk off it before you end the turn.')) return; if (f.turns === 1 && say('go', `${this.touch ? 'Tap an enemy to attack. Tap the ground twice to walk' : 'Press the ground to walk and an enemy to attack'}. Everything costs action points (AP).`)) return; if (f.turns === 2 && say('keep', `Points you don’t spend make you harder to hit, ${KEEP}% for each.`)) return; if (a.gun && a.gun.left < a.gun.cost && say('dry', 'The gun is empty. It charges a little by itself every turn, and more if you spend 2 AP on it.')) return; if (f.fuel.size && f.turns > 2) say('fuel', 'The red drums blow up when you shoot them.'); }
}
