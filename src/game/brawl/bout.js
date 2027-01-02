import { Brawl, COST, THROW, KEEP } from './rules.js';
import { lay } from './ground.js';
import { foesOf } from './ladder.js';
import { BrawlWorld } from './world.js';
import { Stage, called } from './stage.js';
import { faces } from './faces.js';
import { Search } from './search.js';
import { at, disc, dist, round } from './hex.js';
import { play as click } from '../../ui/uiSound.js';

// ---------------------------------------------------------------------------
// One fight: the rules (rules.js), the picture (world.js, stage.js) and whoever
// is playing. Everything a player can do is a method in here, so mouse, keys,
// touch and a test all do the same things; BrawlScreen.jsx only draws the panel.
//   state      what the panel shows. onChange() when it has changed
//   mode       'act' walk or attack   'aim' choose where to hit   'powder', 'cans' throw it
//   onOver(how, bout)   'won', 'lost' or 'left', once, when it has been played out
//
// you is the rider this is about, me whoever is being moved: you, or one of yours.
//   orders     'all' you play everybody on your side   'me' they think for themselves. Remembered
//   turnTo(i)  one of yours first, whoever was at it goes on afterwards
//   handOver() whoever has the turn finishes it alone. Again while they do: the next one as well
//   look()     it is won, and you go through what the others had on them (search.js). looked() when you have
// ---------------------------------------------------------------------------
const FAST = 4.2, Cap = (s) => s[0].toUpperCase() + s.slice(1), ORDERS = 'motomad-orders', and = (L) => (L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0] || '');
export const remembered = () => { try { return localStorage.getItem(ORDERS) === 'me' ? 'me' : 'all'; } catch { return 'all'; } };
export class Bout {
  constructor(mount, { town, R, seed, hue, you, look, flesh, host = null, onChange = () => {}, onOver = () => {}, says = null, touch = false, open = null, side = null }) { // open: a fight by the road, { foes, mates: as mates.js has them, story }. side: who is in the pit tonight, the same without a story (pitSide.js)
    this.R = R; this.touch = touch; this.onChange = onChange; this.onOver = onOver; const ground = lay(seed, R.ground), foes = (open || side)?.foes || foesOf(R), mates = (open || side)?.mates || []; if (flesh) you.flesh = flesh; this.f = new Brawl({ seed, ground, you, mates: mates.map((m) => m.a), foes }); this.you = this.f.you; this.log = []; this.n = 0; this.says = says;
    this.world = new BrawlWorld(mount, { town, ground, hue, fight: this.f, you: look, mates, host, watchers: open ? 0 : 3, story: open?.story }); this.stage = new Stage(this.world, this.f, { gun: look.gun, gunLvl: look.gunLvl, tell: (t, k) => this.tell(t, k), show: () => this.changed() }); this.stage.led = (a) => this.orders === 'all' && !a.foe; this.stage.slid = () => this.slid();
    this.orders = remembered(); this.led = null; this.free = null; this.hands = {}; this.mode = 'act'; this.fist = !you.gun; this.hover = null; this.cursor = null; this.by = 'mouse'; this.mine = false; this.over = null; this.aimed = null; this.hurrying = false; this.said = {}; this.state = this.shot();
    this.input(mount);
  }
  meet() { const L = this.f.all.filter((a) => !a.foe); if (L.length > 1) { this.faces = faces(this.world, L.map((a) => a.i)); this.changed(); } } // what everybody on your side looks like today
  dispose() { this.off?.(); this.stage.dispose(); this.world.dispose(); }
  tell(t, k = '') { this.log.push({ n: ++this.n, t, k }); if (this.log.length > 40) this.log.shift(); this.changed(); }
  changed() { if (this.dirty) return; this.dirty = true; queueMicrotask(() => { this.dirty = false; this.state = this.shot(); this.onChange(this.state); }); }
  // whoever is being moved. While the others are at it: you, or the first of yours who is still standing
  get me() {
    if (this.mine) return this.f.who; const S = this.stage?.shown; if (!S) return this.you; const up = (a) => a && !a.foe && !S[a.i].out, on = this.f.all[this.stage.whose]; return (this.orders === 'all' && up(on) && on) || (S[0].out && this.f.all.find(up)) || this.you;
  }
  steers(a) { return !a.out && !a.foe && (!a.i || (this.orders === 'all' && this.free !== a.i)); }
  // yours, as the panel lists them. go: could be put first now   on: being moved
  crew() {
    if (!this.stage || !this.f.mates.length && !this.f.all.some((a) => a.i && !a.foe)) return []; const next = this.mine ? this.f.waiting : [];
    return this.f.all.filter((a) => !a.foe).map((a, k) => { const q = this.stage.shown[a.i], go = next.includes(a), on = this.stage.whose === a.i; return { i: a.i, id: a.id || 'you', k: k + 1, name: a.name, life: q.hp / q.hpMax, armor: q.armorMax ? q.armor / q.armorMax : 0, out: q.out && (a.out || 'down'), on, go, ap: this.mine && (on || go) ? (on || a.open ? a.ap : null) : null, face: this.faces?.[a.i] || null }; });
  }
  // everything the panel needs, as plain values
  shot() {
    const a = this.me, S = this.stage?.shown[a.i] || a, g = a.gun, who = this.stage?.whose, w = who != null ? this.f.all[who] : null;
    return { me: { i: a.i, name: a.name, face: this.faces?.[a.i] || null }, orders: this.orders, auto: this.free != null, too: !!this.next, mine: this.mine, over: this.over, mode: this.mode, fist: this.fist, dry: this.mine && this.dry, ap: this.mine ? a.ap : 0, apMax: a.apMax + (this.mine && a.seen === 1 ? a.ap1 || 0 : 0), cost: this.cost || 0, bagAp: this.f.bagCost(a), salve: Math.round(30 * (a.salve || 1)), hp: S.hp, hpMax: S.hpMax, armor: S.armor, armorMax: S.armorMax, gun: g ? { name: g.name, left: Math.round(g.left), pool: Math.round(g.pool), cost: g.cost, ap: this.f.price(a, false), shots: Math.floor(g.left / g.cost) } : null, iron: { name: a.fist.name, ap: this.f.price(a, true), reach: a.fist.reach || 1 }, guns: this.arms(a, 'guns', a.gun), blows: this.arms(a, 'blows', a.fist), bag: { ...a.bag }, bad: { ...a.bad }, turn: this.f.turns, whose: w ? (w.i ? w.name : 'YOU') : '', open: !!this.f.g.open, loose: !!this.world?.hand, crew: this.crew(), left: this.stage ? this.f.all.filter((x) => x.foe && !this.stage.shown[x.i].out).length : 0, log: this.log.slice(-6), aim: this.aimed != null && this.mode === 'aim' ? this.aims() : null, way: !!this.way, gate: this.f.g.gates.has(a.at), marks: this.stage?.marks.length || 0, inMark: this.markedAt(a.at), hurry: this.hurrying, line: this.line || null };
  }
  // what there is to change to, as the panel lists it. one: in the hand, or it would be after X
  arms(a, k, one) { return (a[k] || (one ? [one] : [])).map((g) => ({ id: g.id, name: g.name, lvl: g.lvl || 1, relic: !!g.relic, one: g === one, now: g === one && (k === 'blows') === this.fist, ap: this.f.price(a, k === 'blows', g), lo: Math.round(g.dmg[0] * (g.pellets || 1)), hi: Math.round(g.dmg[1] * (g.pellets || 1)), n: g.shots || 1, left: k === 'guns' ? Math.floor(Math.min(g.pool, one.left) / g.cost) : null, near: g.near, reach: g.reach || 1 })); }
  markedAt(h) { return (this.stage?.marks || []).some((m) => dist(m.at, h) <= m.r); }

  // ---- how it goes
  async begin() { const W = this.world; this.stage.open(); if (W.camera.aspect < 0.8) W.along(W.cast[0], W.cast.filter((c) => c.a.foe)); this.stage.all(); W.framed(9, W.camera.aspect); W.focus.copy(W.want); W.paused = false; await this.world.wait(this.world.still ? 0.1 : 1.5); await this.pass(this.f.take()); }
  // play it out, let the others have their turns, and give it back
  async pass(list) {
    if (!list) return false; const f = this.f, was = this.led; this.mine = false; this.way = false; this.cost = 0; this.mode = 'act'; this.aimed = null; this.hint(); this.changed(); await this.stage.play(list); if (this.world.disposed) return true; this.fallen();
    while (!f.over && !this.steers(f.who)) { // whoever does it alone, all of them in one go. Once you are down, one at a time: you may want to give the orders again
      const all = [], one = this.you.out && f.who; this.stage.named(f.who.i); do { const a = f.who; all.push(...f.act()); if (f.who !== a) this.free = null; } while (!f.over && !this.steers(f.who) && (!one || f.who === one));
      this.world.rate = this.hurrying ? FAST : 1.15; await this.stage.play(all); if (this.world.disposed) return true; this.fallen(); if (this.next && !f.over && f.who.i && this.steers(f.who)) this.free = f.who.i; this.next = false;
    }
    this.world.rate = 1; if (f.over) return this.finish(); const a = f.who, turn = `${f.turns} ${a.i}`; this.led = a.i; this.fist = this.hands[a.i] || !a.gun || !a.armed; this.hurrying = false; this.mine = true; this.map = f.reach(); if (was !== a.i) this.world.haste = 0.7;
    if (this.cursor != null && (!f.g.all.has(this.cursor) || (was !== a.i && !f.on(this.cursor)?.foe))) this.cursor = null; this.armedHex = this.armedFoe = null; this.see(); if (turn !== this.turnOf) this.world.must = [this.world.cast[a.i]]; this.turnOf = turn; this.repoint(); this.changed(); this.teach();
    const done = () => (a.i ? f.idle(a) : a.ap < 1); if (done()) { await this.world.wait(0.25); if (this.mine && f.who === a && done()) this.end(); } return true; // a rider with nothing left to do does not wait for you
  }
  fallen() { if (!this.you.out || this.f.over || this.fell) return; this.fell = true; this.tell(`You are down. ${and(this.f.mates.map((m) => Cap(called(m))))} can still win the fight and carry you out.${this.orders === 'me' ? ' Set YOU CONTROL to EVERYBODY to play their turns.' : ''}`, 'warn'); }
  // the lens: you see everybody, and it leans towards whoever has the turn when it can be one of several
  see() { this.stage.all(); if (this.f.all.some((a) => a.i && !a.foe)) this.world.lean = this.world.cast[this.me.i]; if (this.world.wide) this.world.narrow(); }
  finish() { if (this.over) return true; this.over = this.f.over; this.mine = false; this.world.gridOn = 0; if (this.world.camera.aspect > 1.2) this.world.asideT = 0.2; this.stage.tags.forEach((_, k) => this.stage.untag(k)); if (this.over === 'won') for (const c of this.world.crowd) c.cheer(2); this.changed(); this.onOver(this.over, this); return true; }
  look() { return (this.search ||= new Search(this)); }
  looked() { this.search?.end(); this.search = null; }
  end() { if (!this.mine) return false; click('move'); return this.pass(this.f.end()); }
  // whose turn it is, when it can be one of several
  turnTo(i) { if (!this.mine || i === this.led) return false; const l = this.f.pick(i); if (!l) return false; click('move'); return this.pass(l); }
  handOver() { if (this.over || !this.f.mates.length) return false; if (!this.mine) { if (this.orders === 'all' && this.free != null) { this.next = !this.next; click('move'); this.changed(); } return false; } if (!this.led) return false; click('move'); this.free = this.led; return this.pass([]); }
  order(how = this.orders === 'all' ? 'me' : 'all') { if (this.over || how === this.orders) return; this.orders = how; this.next = false; try { localStorage.setItem(ORDERS, how); } catch { /* private window: until you close it */ } click('move'); this.changed(); if (how === 'me' && this.mine && this.led) this.pass([]); }
  hurry(on = true) { if (this.mine || this.over) return; this.hurrying = on; if (this.f.who.i || this.stage.whose) this.world.rate = on ? FAST : 1.15; this.changed(); }

  // ---- what you can do
  walk(h) { if (!this.mine) return false; const r = this.map.get(h); if (!r || !r.cost || r.cost > this.me.ap) return false; return this.pass(this.f.walk(h, this.map)); }
  // what would be used on them: always the one you have chosen. An empty gun is not swapped for the iron behind your back, the panel says what you can do about it
  means(t) { const fist = this.fist || !this.me.gun; return { ...this.f.odds(this.me, t, { fist }), fist }; }
  get dry() { const g = this.me.gun; return !this.fist && !!g && g.left < g.cost; }
  remedy(t) {
    const a = this.me, q = this.f.odds(a, t, { fist: true }), iron = a.fist.name.toLowerCase().replace(/^(?!the )/, 'the '), load = a.ap >= COST.charge, near = q.ok && !q.why; if (!load && !near) return 'It charges a little when you end your turn';
    return this.touch ? `Tap ${[load && 'CHARGE', near && `${a.gun.name} for ${iron}`].filter(Boolean).join(', or ')}` : `Press ${[load && 'R to charge it', near && `X for ${iron}`].filter(Boolean).join(' or ')}`;
  }
  hit(i, part = 'body') { const t = this.f.all[i]; if (!this.mine || !t || t.out || !t.foe) return false; const m = this.means(t), l = this.f.hit(t, { part, fist: m.fist }); if (!l) { this.no(m.why || this.f.odds(this.me, t, { part, fist: m.fist }).why); return false; } return this.pass(l); }
  shootAt(h) { if (!this.mine) return false; const o = this.f.oddsAt(h), l = this.f.shootAt(h); if (!l) { this.no(o.why); return false; } return this.pass(l); }
  charge() { if (!this.mine) return false; const g = this.me.gun, l = this.f.charge(); if (!l) { this.no(!g ? null : g.left >= g.pool ? 'THE GUN IS FULLY CHARGED' : 'NOT ENOUGH AP'); return false; } return this.pass(l); }
  use(id, h = null) { if (!this.mine) return false; const l = this.f.use(id, h); if (!l) { this.no(this.me.ap < this.f.bagCost() ? 'NOT ENOUGH AP' : h == null ? 'YOU DO NOT NEED IT NOW' : 'YOU CANNOT THROW IT THERE'); return false; } return this.pass(l); }
  // you: that is the end of it for everybody. One of yours: they are out of it with what they have left, and the rest go on
  leave() {
    if (!this.mine) return false; const a = this.me, who = a.i ? Cap(called(a)) : 'You', open = this.f.g.open, all = !a.i && this.f.mates.length; if (this.f.g.gates.has(a.at)) { const l = this.f.leave(); if (!l) { this.no('NOT ENOUGH AP'); return false; } return this.pass(l); }
    const [to, d] = [...this.f.g.gates].filter((h) => !this.f.on(h)).map((h) => [this.f.field(h, a), h]).map(([m, h]) => [[...this.map.keys()].reduce((q, x) => ((m.get(x) ?? 99) < (m.get(q) ?? 99) ? x : q), a.at), m.get(a.at) ?? 99, h]).sort((p, q) => p[1] - q[1])[0] || [null, 99];
    if (d > 90 || to === a.at) { this.tell(d > 90 ? `Somebody is in the way. ${who} cannot get to ${open ? 'the end of the road' : 'a gate'} from here.` : `${who} can only leave ${open ? 'at either end of the road' : 'through a gate'}, and ${a.i ? 'has' : 'you have'} no action points left to walk.`, 'warn'); return false; }
    if (this.way) return this.walk(to); this.way = true; this.tell(`${who} can only leave ${open ? 'at either end of the road. The nearest' : 'through a gate. The nearest'} is ${d} ${d === 1 ? 'step' : 'steps'} away. ${a.i ? 'The rest of you fight on. ' : all ? 'If you leave, your crew leaves with you. ' : ''}Press again to walk there.`, 'warn'); this.cursor = to; this.by = 'keys'; this.show(to); this.changed(); return false; // once shows the way, twice goes
  }
  swap(fist = !this.fist) { if (!this.me.gun || !this.me.armed) fist = true; if (this.fist === fist) return; const c = this.world.cast[this.me.i]; this.fist = this.hands[this.me.i] = fist; click('move'); if (this.mine) { c.upT = 0; c.change?.(() => { c.fists = fist; }); } this.repoint(); this.changed(); }
  // another of the guns you have with you, or another thing to hit with. What you hold already, on the other side of X, costs nothing
  draw(kind, id) {
    if (!this.mine) return false; const a = this.me, gun = kind === 'gun'; if ((gun ? a.gun : a.fist)?.id === id) { this.swap(!gun); return true; } const l = this.f.draw(kind, id); if (!l) { this.no(gun && !a.armed ? 'YOU HAVE NO GUN' : 'NOT ENOUGH AP'); return false; }
    this.hands[a.i] = this.fist = !gun; return this.pass(l);
  }
  no(why) { if (!why) return; click('back'); this.stage.over(this.me.i, why, 'arm'); }
  aim(on = this.mode !== 'aim') { if (!this.mine) return; this.mode = on ? 'aim' : 'act'; this.aimed = null; click('move'); if (on) { const t = this.target(); if (t != null) this.aimed = t; } this.repoint(); this.changed(); }
  target() { const at = this.me.at, i = this.hover?.i ?? (this.cursor != null ? this.f.on(this.cursor)?.i : null); if (i && this.f.all[i].foe) return i; const L = this.f.foes.filter((t) => this.means(t).ok).sort((a, b) => dist(a.at, at) - dist(b.at, at)); return L[0]?.i ?? null; }
  aims() { const t = this.f.all[this.aimed]; if (!t || t.out) return null; const fist = this.means(t).fist, P = this.f.parts(t); return { i: t.i, name: t.name, fist, parts: Object.keys(P).map((k) => { const o = this.f.odds(this.me, t, { part: k, fist }); return { k, name: P[k].name, tip: P[k].tip || 'Easiest', ...o }; }) }; }
  pick(mode) { if (!this.mine) return; this.mode = this.mode === mode ? 'act' : mode; this.aimed = null; click('move'); this.repoint(); this.changed(); }
  back() { if (this.mode !== 'act') { this.mode = 'act'; this.aimed = null; this.repoint(); this.changed(); return true; } return false; }

  // ---- pointing. what: a hex, somebody, or nothing; then the chalk and the words follow
  repoint() { const h = this.by === 'keys' ? this.cursor : null; if (h != null) this.show(h); else if (this.last) this.point(...this.last); else this.hint(); }
  // the picture went on under a pointer that keeps still (Q, E, C, somebody walking out of it): it points at something else now. A little of that does not count
  slid() { const W = this.world, s = this.from, f = W.focus; if (!s || !this.last || !this.mine || this.finger || this.held || this.by !== 'mouse') return; if (Math.hypot(f.x - s[0], f.z - s[1]) > 1 || Math.abs(W.yaw - s[2]) > 0.15 || Math.abs((W.zoom * W.fit) / s[3] - 1) > 0.2) this.point(...this.last); }
  point(x, y, wide = 0) { const W = this.world; this.last = [x, y, wide]; this.by = 'mouse'; if (this.search) return (this.hover = this.search.point(x, y, wide)); this.from = [W.focus.x, W.focus.z, W.yaw, W.zoom * W.fit]; const p = this.world.pick(x, y, wide), a = p.i && this.f.all[p.i]; if (a && !a.foe) { if (this.mine && this.f.waiting.includes(a)) p.h = a.at; p.i = null; } this.sure = p.sure; // one of yours who could be next: press them. Any other of yours is not in the way of the ground behind them
    this.show(p.h, p.i || null); return p; }
  show(h, i = null) { if (i == null && h != null) { const b = this.f.on(h); if (b?.foe) i = b.i; } this.hover = { h, i }; this.hint(); }
  hint() {
    const S = this.stage, W = this.world, f = this.f, me = this.me; W.gridOn = this.mine ? 1 : S.marks.length ? 0.8 : 0; const marks = S.marks.flatMap((m) => disc(m.at, m.r)); this.cost = 0; this.line = null; S.untag('hex'); if (this.mine) S.untag('who');
    if (!this.mine) { for (const a of f.all) S.untag(a.i); W.chalk({ marks }); this.changed(); return; }
    const { h, i } = this.hover || {}, thr = this.mode === 'powder' || this.mode === 'cans', hexTag = (h2, html, cls) => { const t = S.tag('hex', cls), [x, z] = at(h2); t.on = null; t.x = x; t.z = z; t.y = 0.25; if (t.html !== html) { t.html = html; t.el.innerHTML = html; } }; let path = null, would = null, theirs = null;
    const crew = f.all.some((a) => a.i && !a.foe), ours = []; // ours: what the thing pointed at would mean for yours, by who it is
    for (const a of f.all) { if (!a.foe) continue; if (a.out) { S.untag(a.i); continue; } const m = this.means(a), on = a.i === i && !thr, s = S.shown[a.i], t = S.tag(a.i, `${on ? 'on' : ''} ${m.ok && !m.why ? '' : 'no'}`); t.on = W.cast[a.i]; const life = `<i class="bw-life"><s style="width:${Math.round((s.hp / s.hpMax) * 100)}%"></s>${s.armorMax ? `<u style="width:${Math.round((s.armor / s.armorMax) * 100)}%"></u>` : ''}</i>`, word = thr ? '' : on ? (m.ok ? `<b>${m.chance}%</b><em>${m.why || `${m.ap} AP`}</em>` : `<em>${m.why}</em>`) : m.ok ? `<b>${m.chance}%</b>` : ''; const html = word + life; if (t.html !== html) { t.html = html; t.el.innerHTML = html; }
      if (on) { theirs = a.at; if (m.ok && this.dry) this.line = { why: 'THE GUN HAS NO CHARGE', tip: this.remedy(a), list: [] }; else if (m.ok) { this.cost = m.ap; this.line = { name: Cap(called(a)), list: m.list, lo: m.lo, hi: m.hi, chance: m.chance, fist: m.fist }; if (!m.fist) { if (!me.gun.blast) for (const i of f.risk(me.at, a.at, me)) ours[i] = 'way'; if (me.gun.blast) { would = disc(a.at, me.gun.blast); this.blast(would, ours); } } } else this.line = { name: Cap(called(a)), why: m.why, list: [] }; } }
    if (thr) { const ok = h != null && dist(h, me.at) <= THROW && !f.tall.has(h) && (this.mode === 'powder' || !f.solid(h)); if (ok) { would = disc(h, this.mode === 'powder' ? 2 : 0); hexTag(h, `<em>${f.bagCost(me)} AP</em>`, 'hex'); this.cost = f.bagCost(me); if (this.mode === 'powder') this.blast(would, ours); } else if (h != null) hexTag(h, '<em>TOO FAR</em>', 'hex no'); this.names(crew, ours); W.chalk({ marks, would, mine: me.at, crew }); this.changed(); return; }
    if (i == null && h != null && h !== me.at) { const r = this.map.get(h); if (f.fuel.has(h)) { const o = f.oddsAt(h); if (o.ok && !this.fist) { would = disc(h, 2); this.cost = o.ap; hexTag(h, `<b>${o.chance}%</b><em>${o.why || `${o.ap} AP  FUEL`}</em>`, `hex on${o.why ? ' no' : ''}`); this.line = { name: 'FUEL', list: [], blast: 1, chance: o.chance }; this.blast(would, ours); } } else if (r?.cost) { path = f.path(this.map, h); this.cost = r.cost; hexTag(h, `<em>${r.cost} AP${this.markedAt(h) ? '  THE NEXT SHOT LANDS HERE' : ''}</em>`, `hex${this.markedAt(h) ? ' hot' : ''}`); } }
    this.names(crew, ours); W.chalk({ reach: this.map, path, marks, would, mine: me.at, crew, theirs, foes: f.foes.map((a) => a.at) }); this.changed();
  }
  blast(hexes, ours) { for (const h of hexes) { const b = this.f.on(h); if (b && !b.foe) ours[b.i] = 'hit'; } }
  // over the heads of yours: the one you are moving, and the others with what the thing you point at would mean for them
  names(crew, ours) {
    const f = this.f, S = this.stage, say = (k) => f.all.filter((a) => ours[a.i] === k).map(called); const way = say('way'), hit = say('hit'); if (hit.length || way.length) this.line = { ...(this.line || { name: 'BLASTING POWDER', list: [], blast: 1 }), way: and(way), one: way.length === 1 && way[0] !== 'you', hit: and(hit) };
    if (!crew) return; for (const a of f.all) { if (a.foe) continue; if (a.out) { S.untag(a.i); continue; } const on = a === this.me, s = S.shown[a.i], k = ours[a.i], t = S.tag(a.i, `pal${on ? ' now' : ''}${k ? ` ${k}` : ''}`), html = `${k ? `<b>${k === 'hit' ? 'WILL BE HURT' : 'A MISS CAN HIT'}</b>` : ''}<em>${a.name}</em><i class="bw-life"><s style="width:${Math.round((s.hp / s.hpMax) * 100)}%"></s><u style="width:${Math.round((s.armor / Math.max(1, s.armorMax)) * 100)}%"></u></i>`; t.on = this.world.cast[a.i]; if (t.html !== html) { t.html = html; t.el.innerHTML = html; } }
  }
  // the press that does it
  press(h, i, touch = false) {
    if (this.search) { this.search.press(i); return; } if (this.over) return; if (!this.mine) { this.hurry(true); return; } if (this.mode === 'powder' || this.mode === 'cans') { if (h != null) this.use(this.mode, h); return; }
    if (i) { if (this.mode === 'aim') { this.aimed = i; click('move'); this.changed(); return; } if (touch && !this.sure && this.armedFoe !== i) { this.armedFoe = i; click('move'); return; } this.armedFoe = null; this.hit(i); return; } if (this.mode === 'aim') { this.back(); return; } if (h == null || h === this.me.at) return; const own = this.f.on(h); if (own && !own.foe) { this.turnTo(own.i); return; } const again = !touch || this.armedHex === h; this.armedHex = h; if (!again) { click('move'); return; }
    if (this.f.fuel.has(h) && !this.fist) this.shootAt(h); else if (!this.walk(h)) { if (!this.f.solid(h) && !this.map.has(h) && !this.f.on(h)) this.no('TOO FAR'); } this.armedHex = null;
  }

  // ---- hands
  input(mount) {
    const el = this.world.renderer.domElement, P = new Map(), T = this; el.style.touchAction = 'none'; let pinch = 0, from = null, moved = false, was = null, mid = null; // left or middle button: move the view   right one: turn it   one finger turns, two move and zoom
    const lit = (e) => { const [x, y] = this.last || [-99, 0]; return this.by === 'mouse' && this.hover && Math.hypot(x - e.clientX, y - e.clientY) < (e.pointerType === 'touch' ? 18 : 3) ? this.hover : this.point(e.clientX, e.clientY, e.pointerType === 'touch' ? 0.28 : 0); }; // what is lit is what a press means, even if the picture has slid a little under the pointer
    const down = (e) => { this.stage.gesture(); P.set(e.pointerId, [e.clientX, e.clientY]); moved = false; this.finger = e.pointerType === 'touch'; from = [e.clientX, e.clientY, e.button]; was = [e.clientX, e.clientY]; if (P.size === 2) { const [a, b] = [...P.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; moved = true; this.last = null; } if (e.pointerType === 'touch' && P.size === 1 && !(this.mode === 'act' && this.armedHex != null && lit(e) === this.hover)) this.point(e.clientX, e.clientY, 0.28); };
    const move = (e) => { const had = P.has(e.pointerId); if (had) P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (pinch) this.zoom(pinch / Math.max(20, d)); pinch = d; if (mid) this.world.grab(...mid, ...m); mid = m; return; }
      if (had && from) { const now = [e.clientX, e.clientY]; if (!moved) { if (Math.hypot(now[0] - from[0], now[1] - from[1]) <= (from[2] === 1 ? 3 : 14)) return; moved = this.held = true; if (this.finger) this.last = null; if (this.finger || from[2] === 2) was = now; } if (this.finger || from[2] === 2) this.world.yawT -= (now[0] - was[0]) * 0.006; else { this.world.grab(...was, ...now); el.style.cursor = 'grabbing'; } was = now; return; } if (e.pointerType !== 'touch') { const p = this.point(e.clientX, e.clientY); el.style.cursor = this.search ? (p.i != null ? 'pointer' : '') : this.mine && (p.i || (p.h != null && (this.map?.get(p.h)?.cost || this.f.waiting.some((a) => a.at === p.h)))) ? 'pointer' : ''; } };
    const up = (e) => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); if (P.size) { moved = true; was = [...P.values()][0]; mid = null; return; } this.held = false; if (moved && !this.finger) { el.style.cursor = ''; this.point(e.clientX, e.clientY); } if (!moved && from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 14) { if (from[2] === 2 && this.search) { /* only turns the view */ } else if (from[2] === 2) { const p = lit(e); if (this.mode !== 'act') this.back(); else if (p.i) { this.mode = 'aim'; this.aimed = p.i; click('move'); this.changed(); } } else if (from[2] === 0) { const touch = e.pointerType === 'touch', p = lit(e); this.press(p.h, p.i, touch); } } if (!this.mine && !this.over && this.hurrying && e.pointerType) this.hurry(false); from = null; };
    const menu = (e) => e.preventDefault(), wheel = (e) => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.08 : 0.93); }, gone = (e) => { P.delete(e.pointerId); from = null; this.held = false; }, mid1 = (e) => { if (e.button === 1) e.preventDefault(); }; // mid1: no scrolling mode of the browser on the middle button
    const key = (e) => { if (this.world.paused || this.over || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('[data-stops-keys]')) return; this.stage.gesture(); if (T.key(e.key, e.repeat)) { e.preventDefault(); e.stopPropagation(); } }, keyup = (e) => { if (e.key === ' ' || e.key === 'Enter') this.hurry(false); };
    el.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', gone); el.addEventListener('mousedown', mid1); el.addEventListener('contextmenu', menu); el.addEventListener('wheel', wheel, { passive: false }); window.addEventListener('keydown', key); window.addEventListener('keyup', keyup); void mount;
    this.off = () => { el.removeEventListener('pointerdown', down); el.removeEventListener('mousedown', mid1); el.removeEventListener('contextmenu', menu); el.removeEventListener('wheel', wheel); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', gone); window.removeEventListener('keydown', key); window.removeEventListener('keyup', keyup); };
  }
  zoom(k) { this.world.zoomT = Math.min(1.5, Math.max(0.55, this.world.zoomT * k)); }
  turn(d) { this.world.yawT += (d * Math.PI) / 3; }
  home() { if (!this.over && this.world.home()) click('move'); return true; }
  // true when the key was for us
  key(k, repeat = false) {
    const K = k.length === 1 ? k.toLowerCase() : k, dir = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, 1], s: [0, -1], a: [-1, 0], d: [1, 0] }[K]; if (K === 'q' || K === 'e') { if (!repeat) this.turn(K === 'q' ? -1 : 1); return true; } if (K === '+' || K === '=') { this.zoom(0.9); return true; } if (K === '-') { this.zoom(1.1); return true; }
    if (K === 'c') return repeat || this.home(); if (K === 'o' && !repeat && this.f.all.some((a) => a.i && !a.foe)) { this.order(); return true; } if (K === 't' && !repeat) { this.handOver(); return true; }
    if (!this.mine) { if (K === ' ' || K === 'Enter') { this.hurry(true); return true; } return !!dir || K === 'Tab'; }
    if (dir) { this.step(...dir); return true; } if (repeat) return K === ' ' || K === 'Enter' || K === 'Tab';
    if (this.mode === 'aim' && this.aimed != null && /^[1-4]$/.test(K)) { const p = this.aims()?.parts[+K - 1]; if (p) this.hit(this.aimed, p.k); return true; }
    if (/^[1-4]$/.test(K) && this.mode === 'act') { const a = this.f.all[+K - 1]; if (a && !a.foe) this.turnTo(a.i); return true; }
    if (K === ' ') { this.end(); return true; } if (K === 'Enter') { const { h, i } = this.hover || {}; if (this.mode === 'aim' && this.aimed != null) { this.hit(this.aimed, 'body'); return true; } this.press(h ?? null, i ?? null); return true; }
    if (K === 'Tab') { const me = this.me.at, L = this.f.foes.sort((a, b) => dist(a.at, me) - dist(b.at, me)); if (!L.length) return true; const n = L.findIndex((t) => t.i === (this.aimed ?? this.hover?.i)), t = L[(n + 1) % L.length]; this.by = 'keys'; this.cursor = t.at; this.eye(t.at); if (this.mode === 'aim') this.aimed = t.i; click('move'); this.show(t.at); return true; }
    if (K === 'f') { this.aim(); return true; } if (K === 'r') { this.charge(); return true; } if (K === 'x') { this.swap(); return true; } if (K === 'l') { this.leave(); return true; } if (K === 'h') { this.use('bandage'); return true; } if (K === 'Escape') return this.back(); return false;
  }
  eye(h) { const [x, z] = at(h); this.world.must = [{ x, z }]; } // a view moved by hand goes along with the cursor
  // the cursor, one hex the way the arrow points on the screen
  step(rx, ry) {
    const h = this.by === 'keys' && this.cursor != null ? this.cursor : this.me.at, y = this.world.yawT, [x0, z0] = at(h), dx = rx * Math.cos(y) - ry * Math.sin(y), dz = -rx * Math.sin(y) - ry * Math.cos(y); let best = null, m = 0.3; for (const n of round(h)) { if (!this.f.g.all.has(n)) continue; const [x, z] = at(n), v = ((x - x0) * dx + (z - z0) * dz) / 1.5 + (n === this.was ? -0.08 : 0); if (v > m) { m = v; best = n; } } if (best == null) return; this.was = h; this.by = 'keys'; this.cursor = best; this.eye(best); click('move'); this.show(best);
  }

  // a line at the right moment, once each, and only the first times you are in here (BrawlScreen keeps the list)
  teach() { const s = this.says; if (!s) return; const f = this.f, a = this.me, say = (k, t) => { if (!this.said[k] && s(k)) { this.said[k] = 1; this.tell(t, 'tip'); return true; } return false; }; if (this.stage.marks.length && this.markedAt(a.at) && say('mark', 'The orange ground shows where the next shot will land. Walk off it before you end your turn.')) return; if (a.i && say('crew', `It is the turn of ${called(a)}, and you play it like your own. ${this.touch ? 'LET THEM DECIDE' : 'T'} leaves this turn to ${called(a)}. YOU CONTROL does that for your whole crew.`)) return; if (f.turns === 1 && say('go', `${this.touch ? 'Tap an enemy to attack. To walk, tap the ground twice' : 'Click the ground to walk there, or an enemy to attack'}. Everything you do costs action points (AP).`)) return; if (f.turns === 2 && say('keep', `Each action point that you do not use makes you up to ${KEEP}% harder to hit until your next turn.`)) return; if (f.turns > 2 && say('look', this.touch ? 'Drag with one finger to turn the view, and with two fingers to move it.' : 'Drag with the left mouse button to move the view, and with the right one to turn it. C shows everybody again.')) return; if (a.gun && a.gun.left < a.gun.cost && say('dry', 'The gun has no charge. It charges a little by itself every turn, and more if you spend 2 AP on it.')) return; if (f.fuel.size && f.turns > 2) say('fuel', 'The red drums explode when somebody shoots at them.'); }
}
