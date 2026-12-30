import React, { Suspense, lazy, useRef, useState } from 'react';
import { ENDS } from '../game/brawl/finish.js';
import { foe } from '../game/brawl/kinds.js';
import { mate } from '../game/brawl/mates.js';
import { loadTowns } from '../game/rider.js';
import { at as spot, disc, dist, line } from '../game/brawl/hex.js';
import './finishes.css';

// ---------------------------------------------------------------------------
// The finishing hits in the sandbox: a road, some people, and a button for each of
// them that can be pressed again and again. On a stranger, one of your riders, you
// or an animal. It is the real fight screen with nobody's turn in it, and every
// press is a real shot out of a real gun through stage.js, so what you see here is
// what happens in a fight. WOUNDS and BODIES in the settings count here as well.
//   <FinishRow go={} />     one line for the list in Pit.jsx
//   <Finishes who={} ... />  the thing itself. who: what you have on (Pit.jsx whoGoes)
// ---------------------------------------------------------------------------
export const Brawl = lazy(() => Promise.all([import('../ui/BrawlScreen.jsx'), loadTowns()]).then(([m]) => m));
const PLAY = [ // [what it is called, which one, whose hand: the gun, or what they bite or hit with, more]
  ['Hole, pistol', 'hole', 'pistol'], ['Hole, rail gun', 'hole', 'rail'], ['Chest torn open', 'open', 'scatter'], ['Hit after hit', 'riddled', 'smg'], ['Cut in two', 'halves', 'rail'], ['Torn apart', 'apart', 'boom'], ['Melted', 'melted', 'smg', 'corrosive'], ['Burnt', 'burnt', 'smg', 'incendiary'], ['Frozen and broken', 'frozen', 'pistol', 'cryo'], ['Burnt through by current', 'current', 'pistol', 'shock'], ['Struck down', 'iron', 'iron'], ['Pulled down by teeth', 'mauled', 'teeth'],
], WHO = [['foe', 'A stranger'], ['mate', 'One of your riders'], ['you', 'You'], ['beast', 'An animal']];
export const GROUND = { gate: 1, open: { lows: ['rock', 'crate', 'wreck', 'tyres'], talls: ['boulder', 'stack'] }, tall: 1, low: 4, fuel: 0, close: 3 };
export const FOES = () => ['shooter', 'marksman', 'rusher', 'sprayer', 'shooter', 'coyote', 'coyote', 'scorpion', 'lizard', 'rat'].map((k) => foe(k, {}));
FOES.heavy = () => [foe('heavy', {})];

export function FinishRow({ go }) {
  return <><h2>Finishing hits</h2><ul><li className="sb-row" data-testid="finishes"><span className="sb-name"><b>All of them, one press each</b><small>How somebody goes down when the last hit is a bad one. On a stranger, one of your riders, you or an animal, as often as you like</small></span><span className="sb-play"><button className="big" onClick={() => go({ finish: 1 })}>LOOK</button></span></li></ul></>;
}

export function Finishes({ who, bike, volume, open, end }) {
  const [on, setOn] = useState('foe'), [last, setLast] = useState(null), [up, setUp] = useState(false), B = useRef(null), turn = useRef(0), { rpg, ...own } = who, back = () => end(null, null);
  const [road] = useState(() => ({ R: { name: 'FINISHING HITS', ground: GROUND }, seed: 11, foes: FOES(), mates: [mate('pip', { plate: 1 }), mate('birch', { gun: 'smg' })], story: 'chain', place: 'THE SANDBOX', over: () => null, page: () => null }));
  const play = async (k) => { const b = B.current; if (!b) return; setLast(k); const mine = (turn.current += 1); b.stage.E.skip(); for (let i = 0; i < 80 && b.stage.busy; i++) await new Promise((r) => setTimeout(r, 30)); if (turn.current === mine && !b.world.disposed) shoot(b, PLAY[k], on, mine); };
  const start = (b) => { B.current = window.__finishes = b; open(b); b.begin = async () => { const W = b.world; b.stage.all(); W.framed(9, W.camera.aspect); W.focus.copy(W.want); W.paused = false; setUp(true); }; b.play = (k, w) => shoot(b, PLAY[k], w, (turn.current += 1)); }; // nobody has a turn here
  return <div className="sb-fin"><Suspense fallback={<div className="race-screen" />}><Brawl town="highcliff" bikeId={bike} rpg={rpg} open={road} trial={{ ...own, out: { name: 'BACK TO THE SANDBOX', test: 'pit-out', go: back }, open: start }} /></Suspense>
    {up && <div className="sb-finbar" data-testid="finish-bar"><div>{WHO.map(([id, name]) => <button key={id} className={on === id ? 'on' : ''} aria-pressed={on === id} onClick={() => setOn(id)} data-testid={`finish-${id}`}>{name}</button>)}<button onClick={back} data-testid="finish-back">BACK TO THE SANDBOX</button></div>
      <div>{PLAY.map(([name, k], i) => <button key={name} className={last === i ? 'on' : ''} title={ENDS[k].by} disabled={k === 'mauled' && on === 'beast'} onClick={() => play(i)} data-testid={`finish-play-${i}`}>{name}</button>)}</div></div>}</div>;
}

// t on open ground, by with a clear view of them (near: right beside them), the others out of the way
export function stand({ world: W, f }, t, by, near, n) {
  const all = f.all;
  const free = (h) => f.g.all.has(h) && !f.g.tall.has(h) && !f.g.low.has(h), home = [...f.g.all].filter((h) => free(h) && disc(h, 2).every(free)).sort((p, q) => Math.hypot(...spot(p)) - Math.hypot(...spot(q)))[(n * 3) % 5] ?? [...f.g.all].find(free), round = disc(home, near ? 1 : 6).filter((h) => h !== home && free(h) && dist(h, home) >= (near ? 1 : 4)), sees = round.filter((h) => !line(home, h).some((x) => f.g.tall.has(x) || f.g.low.has(x))), way = sees.length ? sees : round, from = way[(n * 7) % way.length];
  const put = (a, h) => { const c = W.cast[a.i], [x, z] = spot(h); a.at = h; c.x = x; c.z = z; }; for (const a of all) if (a !== t && a !== by && (dist(a.at, home) < 5 || dist(a.at, from) < 2)) { const h = [...f.g.all].filter((q) => free(q) && dist(q, home) > 4 && dist(q, from) > 1 && !all.some((x) => x.at === q)).sort((p, q) => dist(p, a.at) - dist(q, a.at))[0]; if (h != null) put(a, h); } put(t, home); put(by, from);
  return { home, from, free };
}

// everybody whole again, two of them on open ground, and one of them does it
async function shoot(b, [, k, with_, type = 'kinetic'], on, n) {
  const { world: W, stage: S, f } = b, all = f.all, E = S.E; for (const a of all) if (W.cast[a.i].show || W.cast[a.i].lying) W.cast.again(a.i); E.clear(); W.closeT = 0; W.lift = Math.min(0.2, ((document.querySelector('.sb-finbar')?.offsetHeight || 0) / W.container.clientHeight) * 0.5); all.forEach((a, i) => { Object.assign(S.shown[i], { hp: a.hpMax, armor: 0, out: false }); W.cast[i].g.visible = true; if (W.cast[i].r) W.cast[i].r.group.visible = true; });
  const list = { foe: all.filter((a) => a.foe && !a.beast), mate: all.filter((a) => a.i && !a.foe), you: [all[0]], beast: all.filter((a) => a.beast) }[on], t = list[n % list.length], teeth = with_ === 'teeth', has = (a) => a !== t && (teeth ? a.beast === 'coyote' : with_ === 'iron' || with_ === 'boom' ? a.i && a.foe && !a.beast : a.gun?.base === with_ && (a.foe || a.i)), by = all.find(has) || all.find((a) => a !== t && a.foe && !a.beast);
  const near = with_ === 'iron' || teeth, { home, from, free } = stand(b, t, by, near, n);
  const seed = Math.floor(Math.random() * 65536), gun = by.gun, one = { ok: true, hp: Math.round(t.hpMax * 0.8), armor: 0, out: true, crit: true, type, part: 'body', end: { k, last: true, seed, ...(near || with_ === 'boom' ? {} : { base: with_ }) } }; if (gun && type !== 'kinetic') by.gun = { ...gun, type }; W.cast[t.i].h = W.cast[t.i].hT = Math.atan2(W.cast[by.i].x - W.cast[t.i].x, W.cast[by.i].z - W.cast[t.i].z) + (n % 3 - 1) * 0.5;
  const e = with_ === 'boom' ? { t: 'boom', at: disc(home, 1).filter((h) => h !== home && free(h))[n % 4] ?? from, r: 1, type, hits: [{ i: t.i, ...one }] } : near ? { t: 'swing', i: by.i, to: t.i, part: 'body', shots: [one] } : { t: 'shot', i: by.i, to: t.i, part: 'body', gun: by.gun.id, shots: with_ === 'smg' ? [{ ...one, hp: 4, out: false, end: undefined }, one, { ...one, out: false, end: undefined }] : [one] };
  await new Promise((r) => setTimeout(r, 120)); if (W.disposed) return; // they have to be there before it goes off
  try { await S.play([e, { t: 'over', how: 'won' }]); } finally { by.gun = gun; } // as if it had been the last one
}
