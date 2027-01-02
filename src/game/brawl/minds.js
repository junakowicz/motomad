import { dist, round } from './hex.js';

// ---------------------------------------------------------------------------
// How they fight. think() does one thing and says true, or says false when there
// is nothing left worth doing, and then their turn is over. Each kind is meant to
// be known by it:
//   pack   circles out of reach until it can come in together, bites, and jumps
//          back out when it is alone with you
//   sting  walks straight at you and never stops; poison first, claws after
//   gang   keeps something in front of it and the distance its gun likes; the one
//          with the scattergun runs at you; hurt badly enough, they go home
//   heavy  shows you where the next one lands, then walks. Up close he swings
//   mate   one of your own (mates.js), when nobody tells them what to do. Stays within reach of you
//          (or of whoever is still standing, once you are down), shoots whoever is
//          likeliest to fall and first of all whoever stands next to you, never
//          past one of ours, and keeps out of your line and off the orange ground.
//          Once you are down they grow bolder with every turn without a good shot, like the gang
// ---------------------------------------------------------------------------
const nearest = (f, a) => f.against(a).sort((x, y) => dist(x.at, a.at) - dist(y.at, a.at) || x.i - y.i)[0];
const go = (f, h, map) => (h != null && f.walk1(h, map) ? true : false);
const near = (h, t) => dist(h, t.at) === 1;
const strikes = (f, a, t) => a.ap >= f.price(a, true) && f.odds(a, t, { fist: true }).ok; // close enough for what they hit with

function flee(f, a) { // for the nearest way out
  if (f.g.gates.has(a.at)) return !!f.leave1(); const map = f.reach(a), out = [...f.g.gates].map((g) => [g, f.field(g, a)]); let best = null, m = 1e9;
  for (const [h, r] of map) if (r.cost) for (const [, d] of out) { const v = (d.get(h) ?? 99) * 10 - (nearest(f, a) ? Math.min(4, dist(h, nearest(f, a).at)) : 0); if (v < m) { m = v; best = h; } } const now = Math.min(...out.map(([, d]) => d.get(a.at) ?? 99)); return best != null && m < now * 10 - 4 ? go(f, best, map) : false;
}
const scared = (f, a) => a.runs && a.hp < a.hpMax * a.runs && !a.turned;

const MINDS = {
  pack(f, a) {
    if (a.bait != null) { if (dist(a.at, a.bait) <= 1) { a.bait = null; a.fed = 1; f.say('eat', { i: a.i }); a.ap = 0; return false; } const map = f.reach(a), h = [...map.keys()].filter((x) => map.get(x).cost).sort((x, y) => dist(x, a.bait) - dist(y, a.bait) || map.get(x).cost - map.get(y).cost)[0]; if (h == null || dist(h, a.bait) >= dist(a.at, a.bait)) { a.bait = null; return true; } return go(f, h, map); }
    if (scared(f, a)) return flee(f, a); const t = nearest(f, a); if (!t) return false; const mates = f.all.filter((x) => x !== a && !x.out && x.foe === a.foe && x.pack), at = (n) => mates.filter((x) => dist(x.at, t.at) <= n).length, map = f.reach(a), bite = f.price(a, true);
    if (near(a.at, t)) {
      if (a.ap >= bite) return !!f.hit1(t, { fist: true, part: 'body' }); if (at(1) < 1 && !a.lead && a.ap >= f.pace(a)) { const back = [...map].filter(([h, r]) => r.cost && dist(h, t.at) > dist(a.at, t.at)).sort((x, y) => dist(y[0], t.at) - dist(x[0], t.at) || x[0] - y[0])[0]; if (back) return go(f, back[0], map); } return false;
    }
    // is it time? when enough of them are close, or there are too few left to wait for, or he has let them wait long enough
    const now = a.lead || mates.length < 2 || at(5) >= Math.ceil(mates.length * 0.5) || a.seen > 2; const spots = [...map].filter(([h, r]) => near(h, t) && r.cost + bite <= a.ap);
    if (now && spots.length) { const side = (h) => mates.filter((x) => near(x.at, t)).reduce((n, x) => n + dist(h, x.at), 0); spots.sort((x, y) => side(y[0]) - side(x[0]) || x[1].cost - y[1].cost); return go(f, spots[0][0], map); }
    if (a.moved === a.seen) return false; a.moved = a.seen; const want = now ? 1 : 4 + (a.i % 2), fd = f.field(t.at, a); let best = a.at, m = 1e9;
    for (const [h, r] of map) { const d = now ? fd.get(h) ?? 99 : dist(h, t.at), apart = Math.min(4, ...mates.map((x) => dist(h, x.at))), v = Math.abs(d - want) * 10 - (now ? 0 : apart * 4) + r.cost * 0.1 - (now ? 0 : f.between(t.at, h).see ? 0 : 6); if (v < m) { m = v; best = h; } } return best !== a.at && go(f, best, map);
  },
  sting(f, a) {
    const t = nearest(f, a); if (!t) return false; const map = f.reach(a); if (near(a.at, t)) { const s = !a.bad.arm && !t.venom && a.ap >= a.sting.ap; if (s) { const c = a.fist; a.fist = a.sting; const o = f.hit1(t, { fist: true }); a.fist = c; return !!o; } return a.ap >= f.price(a, true) ? !!f.hit1(t, { fist: true }) : false; }
    const fd = f.field(t.at, a), spot = [...map].filter(([, r]) => r.cost).sort((x, y) => (fd.get(x[0]) ?? 99) - (fd.get(y[0]) ?? 99) || x[1].cost - y[1].cost)[0]; return spot && (fd.get(spot[0]) ?? 99) < (fd.get(a.at) ?? 99) ? go(f, spot[0], map) : false;
  },
  gang(f, a) {
    if (scared(f, a)) return flee(f, a); const t = nearest(f, a); if (!t) return false;
    if (!a.armed) { if (a.ap >= 2 && f.grab1()) return true; const mine = [...f.guns].find(([, i]) => i === a.i)?.[0]; if (strikes(f, a, t)) return !!f.hit1(t, { fist: true }); const map = f.reach(a), to = mine != null && dist(a.at, mine) < 6 ? mine : t.at, h = [...map].filter(([, r]) => r.cost).sort((x, y) => dist(x[0], to) - dist(y[0], to) || x[1].cost - y[1].cost)[0]; return h && dist(h[0], to) < dist(a.at, to) ? go(f, h[0], map) : false; }
    const g = a.gun, map = f.reach(a), shoot = g.left >= g.cost, wait = Math.max(0, a.seen - 1 - (a.shotAt ?? 0)), ideal = Math.max(2, a.ideal - wait * 2), rush = a.ideal < 4, dare = Math.max(0.15, 1 - wait * 0.35); // wait: turns without a shot. They do not sit behind a tyre for ever
    const fd = f.field(t.at, a); // where to stand: what I would hit from there, less what I would get there
    const value = (h, cost) => { const o = f.odds(a, t, { from: h }), d = dist(h, t.at), b = f.between(t.at, h), safe = !b.see ? 26 : b.cover, hit = o.ok && shoot && a.ap - cost >= o.ap ? o.chance : 0; return hit * (rush ? 1.1 : 0.9) + safe * (rush ? 0.25 : 0.85) * dare - Math.abs(d - ideal) * (hit ? 2 : 4) - (wait && !hit ? (fd.get(h) ?? 40) * 3 : 0) - cost * 0.6 - ([...f.fuel].some((x) => dist(x, h) === 1) ? 12 : 0) - (f.all.some((x) => x !== a && !x.out && x.foe === a.foe && dist(x.at, h) === 1) ? 5 : 0); };
    if (a.moved !== a.seen) { a.moved = a.seen; let best = a.at, m = value(a.at, 0) + 3; for (const [h, r] of map) if (r.cost) { const v = value(h, r.cost) - (rush && fd.get(h) > 4 ? fd.get(h) * 2 : 0); if (v > m) { m = v; best = h; } } if (best !== a.at) return go(f, best, map); }
    const o = f.odds(a, t); if (o.ok && !o.why && o.chance >= (wait > 2 ? 5 : 14)) { let part = 'body'; a.shotAt = a.seen; if (a.aims) for (const p of ['head', 'leg', 'arm']) { const q = f.odds(a, t, { part: p }); if (!q.why && q.chance >= (p === 'head' ? 52 : 66) && f.rnd() < 0.45) { part = p; break; } } return !!f.hit1(t, { part }); }
    if (!shoot && strikes(f, a, t)) return !!f.hit1(t, { fist: true }); if (g.left < g.pool - 12 && a.ap >= 2 && f.charge1()) return true;
    if (a.hid !== a.seen && !wait && a.ap >= f.pace(a)) { a.hid = a.seen; const now = f.between(t.at, a.at), s0 = now.see ? now.cover : 40; let best = null, m = s0 + 8; for (const [h, r] of map) if (r.cost) { const b = f.between(t.at, h), v = (b.see ? b.cover : 34) - r.cost; if (v > m && Math.abs(dist(h, t.at) - a.ideal) < 5) { m = v; best = h; } } if (best != null) return go(f, best, map); } // what is left gets them behind something
    return false;
  },
  heavy(f, a) {
    const t = nearest(f, a); if (!t) return false; const d = dist(a.at, t.at), sees = f.between(a.at, t.at).see; if (!a.armed && [...f.guns.values()].includes(a.i) && a.ap >= 2 && f.grab1()) return true;
    if (d === 1 && a.ap >= f.price(a, true)) return !!f.hit1(t, { fist: true });
    if (a.armed && a.marked == null && sees && d > a.lob.blast && d <= 12 && a.ap >= a.lob.ap && a.fired !== a.seen) { a.fired = a.seen; return f.mark(t.at); }
    if (a.armed && sees && d > 1) { const o = f.odds(a, t); if (!o.why && o.chance >= 32) return !!f.hit1(t); } if (a.armed && a.gun.left < a.gun.cost && a.ap >= 2 && f.charge1()) return true;
    if (a.moved === a.seen) return false; a.moved = a.seen; const map = f.reach(a), fd = f.field(t.at, a), keep = a.marked != null ? a.lob.blast + 1 : 0, spot = [...map].filter(([h, r]) => r.cost && (!keep || dist(h, a.marked) >= keep)).sort((x, y) => (fd.get(x[0]) ?? 99) - (fd.get(y[0]) ?? 99) || x[1].cost - y[1].cost)[0];
    return spot && (fd.get(spot[0]) ?? 99) < (fd.get(a.at) ?? 99) ? go(f, spot[0], map) : false;
  },
  mate(f, a) {
    const foes = f.against(a), you = f.you.out ? f.mates.find((x) => x !== a) || a : f.you, g = a.gun; if (!foes.length) return false; const ours = [you, ...f.mates].filter((x) => x !== a && !x.out), map = f.reach(a), weak = a.hp < a.hpMax * 0.35, since = Math.max(0, a.seen - 1 - (a.shotAt ?? 0)), far = 5 + since * 2, wait = f.you.out ? since : 0, dare = Math.max(0.1, 1 - wait * 0.35); // far: how far from you. With nobody to shoot at they go and look
    const clear = (t, from) => { const d = dist(from, t.at); if (g.blast && (d <= g.blast + 1 || ours.some((x) => dist(x.at, t.at) <= g.blast + (d > 5 ? 2 : 1)))) return false; return !f.risk(from, t.at, a).length; };
    const best = (from, ap) => { let o = null; for (const t of foes) for (const fist of a.armed ? [false, true] : [true]) { if (!fist && (g.left < g.cost || !clear(t, from))) continue; const q = f.odds(a, t, { fist, from }); if (!q.ok || (q.why && q.why !== 'NOT ENOUGH AP') || q.ap > ap) continue; const left = t.hp + t.armor, dmg = (q.lo + q.hi) / 2, v = ((q.chance / 100) * Math.min(dmg, left * 1.1)) / q.ap + (dmg * 0.9 > left ? (q.chance / 100) * 5 : 0) + (dist(t.at, you.at) === 1 ? 1.5 : 0) - (t.turned ? 9 : 0); if (q.chance >= (wait > 2 ? 5 : 12) && (!o || v > o.v)) o = { v, t, fist, q }; } return o; };
    const hot = (h) => f.marks.reduce((n, m) => n + (dist(h, m.at) <= m.r ? 60 - dist(h, m.at) * 15 : 0), 0) + ([...f.fuel].some((x) => dist(x, h) <= 1) ? 14 : 0), lane = new Set(foes.flatMap((t) => f.between(you.at, t.at, you).line));
    const fd = wait > 1 ? f.field(nearest(f, a).at, a) : null; const spot = (h, cost, shoot) => { const o = shoot ? best(h, a.ap - cost) : null; let v = (o ? Math.max(0, o.v) * 6 : 0) - hot(h) - cost * 0.8 - Math.max(0, dist(h, you.at) - far) * 3 - (dist(h, you.at) === 1 ? 3 : 0) - (lane.has(h) ? 8 : 0) - (f.g.gates.has(h) ? 6 : 0) - (ours.some((x) => dist(x.at, h) === 1) ? 2 : 0); for (const t of foes) { const d = dist(h, t.at); if (t.gun && !t.heavy) { const b = f.between(t.at, h); v += ((!b.see ? 22 : b.cover * 0.7) / Math.sqrt(foes.length)) * (weak ? 2 : 1) * dare; } else v += Math.min(4, d) * (t.heavy ? 4 : 0.6) - (t.heavy && d === 1 ? 24 : 0); } return v - (wait > 1 && !o ? (fd.get(h) ?? 40) * 3 : 0); };
    const to = (shoot) => { let h0 = null, m = spot(a.at, 0, shoot) + (shoot ? 3 : 2); for (const [h, r] of map) if (r.cost) { const v = spot(h, r.cost, shoot); if (v > m) { m = v; h0 = h; } } return h0; };
    if (a.moved !== a.seen) { a.moved = a.seen; const h = to(true); if (h != null) return go(f, h, map); }
    const o = best(a.at, a.ap); if (o && (!wait || o.q.chance >= 12)) a.shotAt = a.seen; if (o && f.hit1(o.t, { fist: o.fist })) return true; if (a.armed && g.left < Math.max(g.cost, g.pool - 14) && a.ap >= 2 && f.charge1()) return true;
    if (a.hid !== a.seen) { a.hid = a.seen; if (!foes.some((t) => clear(t, a.at) && f.odds(a, t).ok)) { const t = nearest(f, a), fd = f.field(t.at, a), h = [...map].filter(([x, r]) => r.cost && !hot(x) && dist(x, you.at) <= far + 2).sort((x, y) => (fd.get(x[0]) ?? 99) - (fd.get(y[0]) ?? 99) || x[1].cost - y[1].cost)[0]; if (h && a.ap > 2 && (fd.get(h[0]) ?? 99) < (fd.get(a.at) ?? 99)) return go(f, h[0], map); } const h = to(false); if (h != null) return go(f, h, map); }
    return false;
  },
};
export const think = (f, a) => (a.ap < 1 ? false : MINDS[a.mind](f, a));
export { round };
