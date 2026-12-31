import { at, dist, round, under } from './hex.js';
import { play as click } from '../../ui/uiSound.js';

// ---------------------------------------------------------------------------
// GOING THROUGH THEIR POCKETS, the part of it that happens on the ground. The
// fight is won, the picture stays, and whoever is still lying there has a name
// over them and how much there is to be had (Search.jsx has the list). Point at
// one of them, or at the name, and press; the one of you who is still standing
// goes there.
//
//   new Search(bout)          the lens comes back from the last blow
//   show(list, on)            list: [{ i, name, n: things left }], on: the one you are going through, or null
//   onPick(i)                 somebody has been pressed
//   go(i)                     walk over to them and bend down
//   end()                     no names, and the last page gets its place
// ---------------------------------------------------------------------------
const LOW = 0.35, WIDE = 0.85; // how high they lie, and how far round them a press still means them, in metres
export class Search {
  constructor(bout) {
    this.B = bout; this.w = bout.world; this.stage = bout.stage; this.list = []; this.on = null; this.over = null; this.onPick = () => {}; this.p = { x: 0, y: 0 }; this.q = { x: 0, y: 0 };
    const a = bout.f.all.find((x) => !x.foe && !x.out); this.me = a ? this.w.cast[a.i] : null; this.hex = a?.at ?? null; // you, or the first of yours who can still walk
    this.w.closeT = 0; this.w.asideT = 0; this.w.hand = null; this.w.zoomT = 1; this.w.lean = null; this.w.haste = 0.9; this.w.lift = 0.05; this.stage.onTags = () => this.spread();
  }
  body(i) { return this.w.cast[i]; }
  show(list, on = null) {
    const S = this.stage, was = this.on; this.list = list; this.on = on;
    for (const b of list) {
      const c = this.body(b.i), hot = b.i === on || b.i === this.over, t = S.tag(`body${b.i}`, `body${hot ? ' on' : on == null ? '' : ' off'}${b.n ? '' : ' no'}`), html = `<em>${b.name}</em><b>${b.n ? `${b.n} ${b.n === 1 ? 'THING' : 'THINGS'}` : 'NOTHING LEFT'}</b>`;
      t.on ||= { get x() { return c.x; }, get z() { return c.z; }, tall: LOW + 0.3 }; if (t.html !== html) { t.html = html; t.el.innerHTML = html; t.w = 0; }
      if (!t.hand) { t.hand = true; t.el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.light(b.i); }); t.el.addEventListener('pointerleave', () => this.light(null)); t.el.addEventListener('click', () => this.press(b.i)); }
    }
    if (was !== on || !this.w.points || !this.framed) { this.framed = true; const L = (on == null ? list.map((b) => this.body(b.i)) : [this.body(on)]).concat(this.me ? [this.me] : []); this.w.frame(L.length ? L : [this.w.cast[0]], null); this.w.hand = null; this.w.zoomT = on == null ? 1 : 0.7; }
    this.mark();
  }
  // two of them can lie on top of each other, and their names must not: the one further back goes up
  spread() {
    const L = this.list.map((b) => this.stage.tags.get(`body${b.i}`)).filter((t) => t && t.px != null).sort((a, b) => b.py - a.py), put = [];
    for (const t of L) { if (!t.w) { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; if (!t.w) { t.up = 0; continue; } } let y = t.py; for (let k = 0; k < put.length; k++) { const q = put[k]; if (Math.abs(q.x - t.px) < (q.w + t.w) / 2 + 3 && y > q.y - q.h - 3 && y - t.h - 3 < q.y) { y = q.y - q.h - 3; k = -1; } } y = Math.max(t.h + 2, y); put.push({ x: t.px, y, w: t.w, h: t.h }); const up = t.py - y; t.up = t.up == null ? up : t.up + (up - t.up) * 0.25; }
  }
  // chalk round them, a brighter one round the one you mean
  mark() { const w = this.w, h = (b) => { const c = this.body(b.i); return under(c.x, c.z); }, lit = this.list.find((b) => b.i === (this.over ?? this.on)); w.gridOn = 0.8; w.chalk({ foes: this.list.filter((b) => b.n && b !== lit).map(h), mine: lit ? h(lit) : null }); }
  light(i) { if (this.over === i) return; this.over = i; this.show(this.list, this.on); }
  // who is there, on the page: whoever lies nearest to the pointer
  under(cx, cy, wide = 0) {
    const w = this.w, box = w.renderer.domElement.getBoundingClientRect(), x = cx - box.left, y = cy - box.top; let best = null, bd = 1;
    for (const b of this.list) { const c = this.body(b.i); w.spot(c.x, LOW, c.z, this.p); w.spot(c.x, LOW + WIDE + wide, c.z, this.q); const r = Math.max(26, Math.abs(this.p.y - this.q.y) * 1.25), d = Math.hypot(x - this.p.x, y - this.p.y) / r; if (d < bd) { bd = d; best = b.i; } } return best;
  }
  point(x, y, wide = 0) { const i = this.under(x, y, wide); this.light(i); return { h: null, i }; }
  press(i) { if (i != null) { click('pick'); this.onPick(i); } }

  // ---- over to them. Pressed again on the way: there next
  go(i) { this.to = i; if (this.busy || !this.me) return; this.busy = true; (async () => { while (this.to != null && !this.w.disposed) { const n = this.to; this.to = null; await this.near(n); } this.busy = false; })(); }
  async near(i) {
    const c = this.me, t = this.body(i); if (c.lying || c.away || !c.A) return; const path = this.way(under(t.x, t.z)); c.upT = 0; c.lowT = 0; c.A.stop(); await c.ready?.(); if (this.w.disposed) return;
    if (path.length > 1) { await c.walk(path.slice(1).map(at), c.limp ? 2.4 : 3.6); this.hex = path[path.length - 1]; } if (this.w.disposed || this.to != null) return; await c.turned(t.x, t.z); if (this.on === i) { c.A.start('grab', { rate: 0.8 }); await this.w.wait(0.7); }
  }
  // the shortest way to a place beside them, round whatever stands about and whoever else is lying there
  way(goal) {
    const f = this.B.f, from = this.hex, shut = new Set(this.list.map((b) => { const c = this.body(b.i); return under(c.x, c.z); })); for (const a of f.all) if (!a.out && a.at !== from) shut.add(a.at); if (dist(from, goal) <= 1) return [from];
    const seen = new Map([[from, null]]); let ring = [from], end = null; while (ring.length && end == null) { const nx = []; for (const h of ring) for (const x of round(h)) if (!seen.has(x) && !f.solid(x) && !shut.has(x)) { seen.set(x, h); nx.push(x); if (end == null && dist(x, goal) <= 1) end = x; } ring = nx; }
    if (end == null) end = [...seen.keys()].reduce((q, x) => (dist(x, goal) < dist(q, goal) ? x : q), from); const o = []; for (let h = end; h != null; h = seen.get(h)) o.unshift(h); return o;
  }
  end() { this.to = null; for (const b of this.list) this.stage.untag(`body${b.i}`); this.list = []; const w = this.w; this.stage.onTags = null; w.gridOn = 0; w.chalk({}); w.lift = 0; w.zoomT = 1; if (w.camera.aspect > 1.2) w.asideT = 0.2; }
}
