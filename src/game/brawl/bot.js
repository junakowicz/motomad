import { dist } from './hex.js';

// ---------------------------------------------------------------------------
// Somebody who fights for you, for the checks and for working out the numbers
// (.brawl-run.mjs, .road-run.mjs). It plays the way a careful person would:
// shoots what is likeliest to fall, does not stand in a marked place, puts
// something between itself and a gun, its back to a wall when there are
// animals, and looks after itself in time. careless: it stands still and shoots
// at the nearest.
//   whole(f)                   a fight to its end, all of yours played by it, as with ORDERS: ALL
//   whole(f, { led: false })   only you, your riders by themselves, as with ONLY ME (or env ORDERS=me)
//                              Told what to do, all of you go for whoever is hurt already
//   slip                       how often it makes do with the second best on a rider's turn: nobody
//                              looks after four people as carefully as after one. Your own has none
// It draws nothing from the dice of the fight, so the same seed is the same fight.
// ---------------------------------------------------------------------------
export const SLIP = 0.15, TEAM = 1.5; // TEAM: what somebody who is nearly down is worth, next to somebody who is fresh
export function play(f, careless = false, slip = SLIP, led = true) { // one thing, by whoever of yours has the turn -> what happened
  if (f.over || f.who.foe) return null; const a = f.who, off = a.i > 0 && ((((f.turns * 73 + a.i * 151 + a.at * 31 + a.ap * 57) * 2654435761) >>> 0) / 4294967296) < slip, ours = [f.you, ...f.mates].filter((x) => x !== a && !x.out), foes = f.foes, crew = led && !careless && ours.length > 0, beasts = foes.filter((x) => x.fist && !x.gun).length, map = f.reach(a), g = a.gun;
  const best = (from = a.at, ap = a.ap, not = null) => { let o = null; for (const t of foes) for (const part of careless ? ['body'] : ['body', 'head', 'leg', 'arm']) for (const fist of [false, true]) { if (part !== 'body' && !f.parts(t)[part]) continue; const q = f.odds(a, t, { part, fist, from }); if (!q.ok || (q.why && q.why !== 'NOT ENOUGH AP') || q.ap > ap) continue; if (fist && part !== 'body') continue; if (not && t === not.t && part === not.part && fist === not.fist) continue; const dmg = ((q.lo + q.hi) / 2) * (part === 'head' ? 1.2 : part === 'body' ? 1 : t.bad[f.parts(t)[part].does] ? 0 : t.heavy && part === 'leg' ? 1.5 : 0.9), left = t.hp + t.armor, v = ((q.chance / 100) * Math.min(dmg, left * 1.1)) / q.ap + (dmg * 0.9 > left ? (q.chance / 100) * 6 : 0) - (g?.blast && !fist && (q.d <= g.blast || ours.some((x) => dist(x.at, t.at) <= g.blast)) ? 30 : 0) + (careless ? -q.d : 0) + (crew ? TEAM * (1 - left / (t.hpMax + (t.armorMax || 0))) - (!fist && f.risk(from, t.at, a).length ? 1.2 : 0) : 0); if (!o || v > o.v) o = { v, t, part, fist, q }; } return o; };
  const nearer = () => { const t = [...foes].sort((x, y) => dist(x.at, a.at) - dist(y.at, a.at))[0], fd = f.field(t.at, a), h = [...map].filter(([, r]) => r.cost).sort((x, y) => (fd.get(x[0]) ?? 99) - (fd.get(y[0]) ?? 99) || x[1].cost - y[1].cost)[0]; return h && (fd.get(h[0]) ?? 99) < (fd.get(a.at) ?? 99) ? f.walk(h[0], map) : null; };
  // another gun, or something else to hit with, when it is clearly worth the point. Once a turn
  const other = () => { if (a.drew === a.seen || a.ap < 3 || !((a.guns?.length || 0) > 1 || (a.blows?.length || 0) > 1)) return null; a.drew = a.seen; const gun0 = a.gun, fist0 = a.fist, near = [a.at, ...[...map].filter(([, r]) => r.cost && r.cost <= a.ap - 4).map(([h]) => h)].filter((h) => foes.some((t) => dist(h, t.at) <= 2)); let m = (best()?.v || 0) * 1.2 + 0.4, to = null;
    if (a.armed) for (const x of a.guns || []) if (x !== gun0) { const was = x.left; x.left = Math.min(x.pool, gun0.left); a.gun = x; const v = best(a.at, a.ap - 1)?.v || 0; x.left = was; if (v > m) { m = v; to = ['gun', x.id]; } } a.gun = gun0;
    if (near.length) for (const x of a.blows || []) if (x !== fist0) { a.fist = x; for (const h of near.slice(0, 5)) { const o = best(h, a.ap - 1 - (map.get(h)?.cost || 0)), v = o?.fist ? o.v : 0; if (v > m) { m = v; to = ['blow', x.id]; } } } a.fist = fist0; return to && f.draw(...to); };
  if (!careless) {
    { const r = other(); if (r) return r; }
    if (a.hp < a.hpMax * 0.55 && a.ap >= f.bagCost(a)) for (const id of ['bandage', 'filler']) if (a.bag[id] > 0) { const r = f.use(id); if (r) return r; }
    if (!a.armed && f.guns.size) { const r = f.grab(); if (r) return r; } if (a.seen <= 3 && beasts > 2 && a.bag.cans > 0 && a.ap >= f.bagCost(a)) { const t = foes.filter((x) => x.eats && !x.fed && x.bait == null)[0]; if (t && !f.solid(t.at)) { const h = [t.at].find((x) => dist(x, a.at) <= 8); if (h != null) { const r = f.use('cans', h); if (r) return r; } } }
    if (a.bag.powder > 0 && a.ap >= f.bagCost(a)) { let to = null, m = 1; for (const t of foes) { const n = foes.filter((x) => dist(x.at, t.at) <= 1).length; if (n > m && !ours.some((x) => dist(x.at, t.at) <= 2) && dist(a.at, t.at) <= 8 && dist(a.at, t.at) > 2 && f.between(a.at, t.at).see) { m = n; to = t.at; } } if (to != null) { const r = f.use('powder', to); if (r) return r; } }
    for (const h of f.fuel) { const n = foes.filter((t) => dist(t.at, h) <= 1).length; if (n && dist(a.at, h) > 2 && !ours.some((x) => dist(x.at, h) <= 2)) { const o = f.oddsAt(h); if (o.ok && !o.why && o.chance > 60) { const r = f.shootAt(h); if (r) return r; } } }
    const danger = (h) => f.marks.reduce((n, m) => n + (dist(h, m.at) <= m.r ? 60 - dist(h, m.at) * 15 : 0), 0) + ([...f.fuel].some((x) => dist(x, h) <= 1) ? (beasts ? 0 : 15) : 0);
    const spot = (h, cost, shoot) => { const o = shoot ? best(h, a.ap - cost) : null; let v = (o ? o.v * 6 : 0) - danger(h) - cost * 0.8; for (const t of foes) { const d = dist(h, t.at), b = f.between(t.at, h); if (t.gun && !t.heavy) v += (!b.see ? 22 : b.cover * 0.7) / Math.sqrt(foes.length); else if (t.heavy) v += Math.min(4, d) * 5 - (d === 1 ? 30 : 0); else v += Math.min(4, d) * (d === 1 ? 0 : 0.5); } if (beasts > 1) v += Math.min(4, [0, 1, 2, 3, 4, 5].filter((k) => f.solid(h + [1, 64, 63, -1, -64, -63][k])).length) * 5; return v; };
    if (a.moved !== a.seen) { a.moved = a.seen; let to = a.at, m = spot(a.at, 0, true) + (off ? 12 : 3); for (const [h, r] of map) if (r.cost) { const v = spot(h, r.cost, true); if (v > m) { m = v; to = h; } } if (to !== a.at) { const r = f.walk(to, map); if (r) return r; } }
    let o = best(); if (off && o) { const q = best(a.at, a.ap, o); if (q && q.v > 0 && q.v > o.v * 0.3) o = q; } if (a.seen > 9 && a.ap === a.apMax && (!o || o.q.chance < 30)) { const r = nearer(); if (r) return r; } if (o) { const r = f.hit(o.t, o); if (r) return r; } if (a.armed && a.gun.left < Math.max(g.cost, g.pool - 14) && a.ap >= 2) { const r = f.charge(); if (r) return r; }
    if (danger(a.at)) { let to = a.at, m = spot(a.at, 0, false); for (const [h, r] of map) if (r.cost) { const v = spot(h, r.cost, false); if (v > m) { m = v; to = h; } } if (to !== a.at) { const r = f.walk(to, map); if (r) return r; } }
    if (!best(a.at, 99) && a.ap > 2) { const r = nearer(); if (r) return r; }
  } else { const o = best(); if (o) { const r = f.hit(o.t, o); if (r) return r; } if (a.gun.left < g.cost) { const r = f.charge(); if (r) return r; } }
  return f.end();
}
export function whole(f, { careless = false, most = 60, led = globalThis.process?.env.ORDERS !== 'me', slip = +(globalThis.process?.env.SLIP ?? SLIP) } = {}) { let acts = 0; while (!f.over && f.turns <= most && acts++ < 6000) { const a = f.who; if (!a.out && (a === f.you || (led && !a.foe))) play(f, careless, slip, led); else f.act(); } return { how: f.over || 'long', turns: f.turns, hp: f.you.hp / f.you.hpMax, armor: f.you.armor / Math.max(1, f.you.armorMax), acts, fell: f.you.out === 'down', used: f.you.used || {}, mates: f.all.filter((x) => x.i && !x.foe).map((x) => ({ id: x.id, out: x.out, hp: x.hp / x.hpMax })) }; }
