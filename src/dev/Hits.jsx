import React, { Suspense, useEffect, useRef, useState } from 'react';
import { mate } from '../game/brawl/mates.js';
import { at as spot, disc, dist } from '../game/brawl/hex.js';
import { tune } from '../game/brawl/impact.js';
import { BLOWS, MELEE } from '../game/melee.js';
import { Brawl, FOES, GROUND, stand } from './Finishes.jsx';
import './finishes.css';

// ---------------------------------------------------------------------------
// What a hit does to somebody who stays on their feet, or goes down the ordinary
// way: who, where, with what and from which side. Every press is a real shot
// through stage.js, and struck.js works out how the body takes it.
//   <HitRow go={} />     one line for the list in Pit.jsx
//   <Hits who={} ... />  the thing itself
// FORCE counts in the whole sandbox until you leave this page. In fights it is 1.
// ---------------------------------------------------------------------------
const WHO = [['foe', 'A stranger'], ['heavy', 'A heavy'], ['mate', 'One of your riders'], ['you', 'You'], ['coyote', 'Coyote'], ['scorpion', 'Scorpion']];
const WHERE = [['head', 'Head', 'head'], ['left', 'Left shoulder', 'body', [0.17, 0.81]], ['chest', 'Chest', 'body', [0, 0.75]], ['right', 'Right shoulder', 'body', [-0.17, 0.81]], ['belly', 'Belly', 'body', [0, 0.59]], ['arm', 'Arm', 'arm'], ['leg', 'Leg', 'leg']];
const WITH = [['pistol', 'Pistol'], ['smg', 'SMG burst'], ['scatter', 'Scatter gun'], ['rail', 'Rail gun'], ['boom', 'Blast'], ['shock', 'Shock']], BY_HAND = BLOWS.map((id) => [id, MELEE[id].name[0] + MELEE[id].name.slice(1).toLowerCase()]);
const FROM = [['front', 'In front', 0], ['left', 'Their left', -Math.PI / 2], ['right', 'Their right', Math.PI / 2], ['back', 'Behind', Math.PI]], FORCE = [0.5, 1, 1.5, 2, 3];
const Row = ({ name, children }) => <div className="sb-hitrow"><b>{name}</b>{children}</div>;

export function HitRow({ go }) {
  return <><h2>Ordinary hits</h2><ul><li className="sb-row" data-testid="hits"><span className="sb-name"><b>How a body takes a shot</b><small>Choose who, where, with what and from which side. Turn the force up or down and watch it slowly</small></span><span className="sb-play"><button className="big" onClick={() => go({ hits: 1 })}>LOOK</button></span></li></ul></>;
}

export function Hits({ who, bike, open, end }) {
  const [o, setO] = useState({ who: 'foe', where: 'chest', with: 'pistol', from: 'front', plate: false, down: false, slow: false, near: true, force: 1 }), [up, setUp] = useState(false), B = useRef(null), now = useRef({ n: 0, key: '' }), { rpg, ...own } = who, back = () => end(null, null), animal = o.who === 'coyote' || o.who === 'scorpion';
  const [road] = useState(() => ({ R: { name: 'ORDINARY HITS', ground: GROUND }, seed: 11, foes: [...FOES(), ...FOES.heavy()], mates: [mate('pip', { plate: 1 }), mate('birch', { gun: 'smg' })], story: 'chain', place: 'THE SANDBOX', over: () => null, page: () => null }));
  useEffect(() => () => { tune.force = 1; }, []);
  const go = async (q) => { const b = B.current; if (!b) return; tune.force = q.force; const mine = (now.current.n += 1); b.stage.E.skip(); for (let i = 0; i < 80 && b.stage.busy; i++) await new Promise((r) => setTimeout(r, 25)); if (now.current.n === mine && !b.world.disposed) await hit(b, q, now.current); };
  const set = (x) => { const q = { ...o, ...x }; if ((q.who === 'coyote' || q.who === 'scorpion') && !['head', 'chest', 'leg'].includes(q.where)) q.where = 'chest'; setO(q); go(q); };
  const start = (b) => { B.current = window.__hits = b; open(b); b.begin = async () => { const W = b.world; b.stage.all(); W.framed(9, W.camera.aspect); W.focus.copy(W.want); W.paused = false; setUp(true); go(o); }; const all = b.stage.watch.bind(b.stage); b.stage.watch = (...c) => (now.current.seen ? b.world.frame([now.current.seen]) : all(...c)); b.stage.at = (x, z) => b.stage.watch({ x, z }); b.play = (q) => go({ ...o, ...q }); }; // nobody has a turn here
  const pick = (k, L, off = () => false) => L.map(([id, name]) => <button key={id} className={o[k] === id ? 'on' : ''} aria-pressed={o[k] === id} disabled={off(id)} onClick={() => set({ [k]: id })} data-testid={`hit-${k}-${id}`}>{name}</button>), flip = (k, name) => <button className={o[k] ? 'on' : ''} aria-pressed={o[k]} onClick={() => set({ [k]: !o[k] })} data-testid={`hit-${k}`}>{name}</button>;
  return <div className="sb-fin"><Suspense fallback={<div className="race-screen" />}><Brawl town="highcliff" bikeId={bike} rpg={rpg} open={road} trial={{ ...own, out: { name: 'BACK TO THE SANDBOX', test: 'pit-out', go: back }, open: start }} /></Suspense>
    {up && <div className="sb-finbar sb-hitbar" data-testid="hit-bar">
      <Row name="WHO">{pick('who', WHO)}<button onClick={back} data-testid="hit-back">BACK TO THE SANDBOX</button></Row>
      <Row name="WHERE">{pick('where', animal ? WHERE.map((w) => (w[0] === 'chest' ? ['chest', 'Body'] : w)) : WHERE, (id) => o.with === 'boom' || (animal && !['head', 'chest', 'leg'].includes(id)))}</Row>
      <Row name="WITH">{pick('with', WITH)}</Row>
      <Row name="BY HAND">{pick('with', BY_HAND)}</Row>
      <Row name="FROM">{pick('from', FROM)}</Row>
      <Row name="FORCE">{FORCE.map((k) => <button key={k} className={o.force === k ? 'on' : ''} aria-pressed={o.force === k} onClick={() => set({ force: k })} data-testid={`hit-force-${k}`}>{`×${k}`}</button>)}<i />{flip('plate', 'Armour on')}{flip('down', 'It kills')}{flip('slow', 'Slowly')}{flip('near', 'Close up')}<button className="big" onClick={() => go(o)} data-testid="hit-again">AGAIN</button><button onClick={() => { now.current.key = ''; go(o); }} data-testid="hit-whole">Heal, then again</button></Row></div>}</div>;
}

// the same body stays where it is as long as only the hit changes, so hits add up
async function hit(b, q, now) {
  const { world: W, stage: S, f } = b, all = f.all, near = !!MELEE[q.with], boom = q.with === 'boom', base = q.with === 'shock' ? 'pistol' : q.with, key = [q.who, q.from, base].join(), bar = document.querySelector('.sb-finbar')?.offsetHeight || 0;
  const t = { foe: all.find((a) => a.foe && !a.beast && a.mind !== 'heavy'), heavy: all.find((a) => a.foe && a.mind === 'heavy'), mate: all.find((a) => a.i && !a.foe), you: all[0], coyote: all.find((a) => a.beast === 'coyote'), scorpion: all.find((a) => a.beast === 'scorpion') }[q.who], T = W.cast[t.i], by = all.find((a) => a !== t && !a.beast && a.i && (near || boom ? a.foe && a.mind !== 'heavy' : a.gun?.base === base)) || all.find((a) => a !== t && a.foe && !a.beast && a.mind !== 'heavy');
  if (now.key !== key || T.lying || T.show) {
    now.key = key; for (const a of all) { if (W.cast[a.i].show || W.cast[a.i].lying || a === t) W.cast.again(a.i); W.cast[a.i].g.visible = true; if (W.cast[a.i].r) W.cast[a.i].r.group.visible = true; } S.E.clear(); const p = stand(b, t, by, near, 0), c = W.cast[t.i], s = W.cast[by.i]; now.home = p.home; now.near = boom ? disc(p.home, 1).filter((h) => h !== p.home && p.free(h)).sort((x, y) => dist(x, p.from) - dist(y, p.from))[0] ?? p.from : null;
    const [bx, bz] = now.near != null ? spot(now.near) : [s.x, s.z]; c.h = c.hT = Math.atan2(bx - c.x, bz - c.z) + FROM.find((x) => x[0] === q.from)[2]; W.yawT = Math.atan2(bx - c.x, bz - c.z) + 1.15; await new Promise((r) => setTimeout(r, 140)); if (W.disposed) return;
  }
  now.seen = q.near ? W.cast[t.i] : null; W.closeT = q.near ? 1 : 0; const wide = q.near ? (t.beast === 'scorpion' ? 1.15 : 0.7) : 1; if (now.was !== wide) W.zoomT = wide; now.was = wide; W.lift = Math.min(0.42, (bar / W.container.clientHeight) * (q.near ? 1.15 : 0.5)); // your own zoom stays until you look at something of another size
  all.forEach((a, i) => Object.assign(S.shown[i], { hp: a.hpMax, armor: q.plate ? 30 : 0, out: false })); const [, , part, at] = WHERE.find((w) => w[0] === q.where), n = q.with === 'smg' ? 4 : MELEE[q.with]?.shots || 1, one = (k) => ({ ok: true, hp: q.plate ? 0 : Math.round(t.hpMax * (n > 1 ? 0.06 : 0.2)), armor: q.plate ? 12 : 0, out: q.down && k === n - 1, type: q.with === 'shock' ? 'shock' : MELEE[q.with]?.type || 'kinetic', part, ...(at && !t.beast ? { spot: n > 1 ? [at[0] + (Math.random() - 0.5) * 0.14, at[1] + (Math.random() - 0.5) * 0.12] : at } : {}) }), c = W.cast[t.i], gun = by.gun;
  const e = boom ? { t: 'boom', at: now.near, r: 1, type: 'explosion', hits: [{ i: t.i, ...one(0), part: 'body' }] } : near ? { t: 'swing', i: by.i, to: t.i, part, shots: Array.from({ length: n }, (_, k) => one(k)) } : { t: 'shot', i: by.i, to: t.i, part, gun: by.gun?.id, shots: Array.from({ length: n }, (_, k) => one(k)) };
  if (near) W.cast[by.i].hold(q.with, 1);
  if (gun && q.with === 'shock') by.gun = { ...gun, type: 'shock' }; c.face = () => {}; if (q.slow) W.slow(0.22, 5); else W.slowT = 0; try { await S.play([e]); } finally { by.gun = gun; delete c.face; } // they do not turn round first here
}
