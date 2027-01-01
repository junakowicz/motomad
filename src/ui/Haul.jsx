import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import RaceScreen from './RaceScreen.jsx';
import HaulScreen from './HaulScreen.jsx';
import { HaulRide, choose, done, fight, fought, gather, mend, page, quit, ride, rode, searched, storyOf, townName, whoIs } from '../game/hauls.js';
import { matesAfter, matesOf } from '../game/brawl/mates.js';
import { youOf } from '../game/brawl/you.js';
import { SETTLEMENTS, loadRpg, perkMods, saveRpg } from '../game/rpg.js';
import { pileOf } from '../game/brawl/spoils.js';
import { goIn } from '../game/life.js';
import { loadCareer } from '../game/career.js';
import { loadArsenal } from '../game/weapons.js';
import { plateFull } from './menuScene.js';
import { play } from './uiSound.js';

// ---------------------------------------------------------------------------
// A long haul on the screen: the page, the road, the page, the fight, the page .. and
// nothing else until it is over (App.jsx sends you here and nowhere else while one is
// on). The save changes the moment a road or a fight is over, or something has been
// pressed on the page, so whoever closes the game comes back to the same page.
//   onDone()   back to the map      onOut()   to the menu: the job waits
//   trial      nothing is written down (the sandbox): { out: [{ name, go, test }], onSave(state), brawl: trial for BrawlScreen }
// The next road is only built when you press CONTINUE, and the last one goes at the same moment. The fight comes with its own file, as everywhere.
// ---------------------------------------------------------------------------
const fetchFight = () => import('./BrawlScreen.jsx'), BrawlScreen = lazy(fetchFight);

export default function Haul({ rpg, setRpg, bikeId: riding, onDone, onOut, trial = null }) {
  const [s, set] = useState(() => mend(trial ? rpg : loadRpg())), [at, setAt] = useState({ k: 'page' }), n = useRef(0), before = useRef(null), real = !trial, o = s.haul.on, bikeId = o?.bike || riding;
  const keep = (q) => { set(q); if (trial) { trial.onSave?.(q); return; } saveRpg(q); setRpg(q); };
  const ctx = () => ({ career: loadCareer(), arsenal: loadArsenal(), bikeId }), crew = useMemo(() => (o && !o.over ? matesOf(s, ctx()) : []), [s]);
  const side = useMemo(() => { const { you } = youOf(s, bikeId, trial?.brawl || null); you.hp = you.hpMax * goIn(s).share; return { you, mates: crew.map((m) => m.a) }; }, [s, crew]);
  const v = useMemo(() => (o ? page(s, side) : null), [s, side]);
  useEffect(() => { if (o && pileOf(s)) keep(gather(s, real)); }, []); // the page was closed while they were still lying there
  useEffect(() => { if (!o) { keep(s); onDone(s); } }, [!o]); if (!o) return null; // it is not there any more: a story that has gone with an update
  if (v.F || v.way.some((c) => c.k === 'fight')) fetchFight().catch(() => {});

  const pick = (key) => {
    if (key === 'ride') { play('launch'); setAt({ k: 'ride', leg: ride(s, ctx()), n: ++n.current }); return; }
    if (key === 'fight') { play('launch'); setAt({ k: 'fight', F: fight(s, side), crew, title: v.title, here: o.here, n: ++n.current }); return; }
    const q = choose(s, key, real); if (!q) { play('back'); return; } play(key === 'done' ? 'back' : 'pick'); if (key === 'done') { if (trial) trial.onSave?.(q); else { saveRpg(q); setRpg(q); } onDone(q); return; } keep(q);
  };
  const giveUp = () => { play('back'); keep(quit(s)); setAt({ k: 'page' }); }, screen = (over) => <HaulScreen key={`${o.at}-${o.n}-${o.m}-${o.left}-${!!o.over}`} v={v} s={s} over={over} onPick={pick} onOut={trial ? null : () => { play('back'); onOut(); }} trial={trial} />;
  const stop = { name: 'GIVE UP THE LONG HAUL', line: 'It counts as failed, and you are not paid for it', sure: 'YES, GIVE UP', go: giveUp };

  if (at.k === 'ride') {
    const { leg } = at, { road } = leg, over = (results, earned) => { keep(rode(s, leg, results, earned, real)); setAt((a) => ({ ...a, told: 1 })); };
    return <RaceScreen key={`haul${at.n}`} bikeId={bikeId} trackId={road.trackId} mode={leg.mode} rpgMods={perkMods(s.perks, s.gear)} life={goIn(s)} town={road.dest} reverse={!!road.reversed} banners={{ start: SETTLEMENTS[leg.from].name, finish: SETTLEMENTS[road.dest].name }}
      hunt={leg.hunt} contract={leg.game} grid={leg.grid} brief={leg.brief} best={leg.best} onFinished={over} haul={{ ride: { Ride: HaulRide, ...leg.haul }, rain: leg.rain, stop }} leg={{ dest: SETTLEMENTS[road.dest].name, summary: null, haul: 1, page: at.told ? screen(true) : null }} onExit={() => setAt({ k: 'page' })} />;
  }
  if (at.k === 'fight') {
    const { F } = at, over = (how, B) => { const q = fought(s, F, { how, out: B.you.flesh?.out?.() ?? null, used: B.you.used || {}, down: B.f.all.filter((a) => a.foe && a.out === 'down'), mates: matesAfter(B.f) }, real, true); before.current = { scrap: q.scrap }; keep(q); return { how }; };
    return <Suspense fallback={<div className="race-screen" />}><BrawlScreen key={`haul${at.n}`} town={at.here} bikeId={bikeId} rpg={s} setRpg={() => {}} trial={trial?.brawl || null} open={{ R: { name: at.title || v.name, ground: F.ground }, seed: F.seed, foes: F.foes, mates: [...at.crew, ...F.guests], story: F.story, place: `NEAR ${townName(at.here).toUpperCase()}`, stop, over, search: { s, keep, write: real ? saveRpg : null, done: (q) => keep(searched(before.current, q)) }, page: () => screen(true) }} /></Suspense>;
  }
  return <div className="race-screen road-screen haul-screen" data-testid="haul"><img className="rr-back" src={plateFull(`town-${o.here}`)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />{screen(false)}</div>;
}
export { done, storyOf, whoIs };
