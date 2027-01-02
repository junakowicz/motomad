import React, { useEffect, useRef, useState } from 'react';
import { Game, formatTime } from '../game/Game.js';
import { start } from '../game/start.js';
import HUD from './HUD.jsx';
import { Broken, Dark, Paused } from './Results.jsx';
import TouchControls, { isTouchDevice } from './TouchControls.jsx';
import { TRACKS } from '../game/tracks.js';
import { timeOn } from '../game/best.js';
import { plateFull } from './menuScene.js';
import { grunge } from './grunge.js';
import { the } from '../game/missions.js';
import Chatter from './Chatter.jsx';
import { LifeNote } from './Life.jsx';
import LessonCard from './Lesson.jsx';
import Tip, { onward, tipLeft, useTip } from './Tip.jsx';
import PickBike, { RoadBadge, topHere } from './PickBike.jsx';
import { getBike } from '../game/bikes.js';
import { ownedBikes } from '../game/career.js';
import './menu.css';
import { tape } from '../game/money.js';

const HOLD = 8000; // a contract stays up this long unless waved away
const CHOOSE = 5000; // and the road alone this long, for somebody who has another bike for it

const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

// building a stage takes a couple of seconds: show where you are going, and who comes along
// foot: what is below it all, any key to ride and the bike (Foot). over: the choice of another one
function LoadCard({ trackId, gone, brief, place, tip, crew, best, life = null, onTap, foot, over = null }) {
  const t = TRACKS.find((x) => x.id === trackId) || TRACKS[0];
  return (
    <div className={`mm mm-load ${gone ? 'gone' : ''}`} style={grunge().vars} aria-hidden={gone} onClick={gone ? undefined : onTap}>
      <img src={plateFull(t.id)} alt="" /><div className="mm-shade" />{brief && <Tip tip={tip} />}
      {brief ? (
        <div className="mm-load-text job" data-testid="briefing">
          <small>{brief.tag || 'YOUR CONTRACT'}, {place}<RoadBadge track={t} /></small><h2><span>{brief.goal}</span></h2><p>{brief.by && <b className="by">{brief.by} </b>}{brief.desc}</p>
          {!brief.haul && <p className="pay">Pays {brief.relicId ? `with ${brief.again ? 'another ' : ''}${brief.relicName}` : brief.partName ? `with ${the(brief.partName)}` : brief.trust ? 'with the trust of the town' : tape(brief.reward)}</p>}
          {crew.length > 0 && <Riding crew={crew} />}{best && <ToBeat t={best.t} />}{life && <LifeNote life={life} />}
          {foot}
        </div>
      ) : <div className="mm-load-text"><h2 className="mm-title">{t.name}</h2><p className="pb-lead"><RoadBadge track={t} /></p><Tip tip={tip} />{crew.length > 0 && <Riding crew={crew} />}{best && <ToBeat t={best.t} />}{life && <LifeNote life={life} />}{foot}</div>}{over}
    </div>
  );
}
// left: how long until it starts by itself, 0 when it waits for you. onChange: only for somebody who has another bike and may take it here
function Foot({ held, left, wait, bikeId, track, mods, trial, onChange }) {
  const [top] = useState(() => topHere(bikeId, track, mods, trial?.career, trial?.plain ? {} : undefined));
  return (
    <div className="pb-foot">
      <div className={`go tip-go ${held ? 'on' : ''}`} data-testid="load-line">{held ? onward('RIDE') : wait?.length ? `WAITING FOR ${list(wait).toUpperCase()}` : 'LOADING'}{left > 0 && <i style={{ animationDuration: `${left}ms` }} />}</div>
      <div className="pb-bike">{onChange && <button onClick={(e) => { e.stopPropagation(); e.currentTarget.blur(); onChange(); }} data-testid="change-bike">{!isTouchDevice() && <kbd>C</kbd>}CHANGE BIKE</button>}<span data-testid="your-bike"><b>{getBike(bikeId).name}</b>, up to {top} km/h on this road</span></div>
    </div>
  );
}

const ToBeat = ({ t }) => <p className="with" data-testid="to-beat">Your best time on this road: {formatTime(t)}</p>;
const Riding = ({ crew }) => <p className="with">{list(crew)} {crew.length > 1 ? 'ride' : 'rides'} with you, under your banner.</p>;

// What can go wrong in a race with others, or null while nothing has. Everybody
// has their own line to the host, and the boss's computer runs the race.
function useTrouble(net, gameRef) {
  const [bad, setBad] = useState(null);
  useEffect(() => {
    if (!net) return; let timer = 0; const over = () => !!gameRef.current?.hud.finished, say = (what) => { if (!over()) setBad((b) => b || what); }, { link } = net;
    const off = [
      link.on('race', (m) => { if (m.setup) return; if (m.lost) say('boss'); else timer = setTimeout(() => say(link.season?.log?.length > net.setup.n ? 'me' : 'off'), 2500); }), // the end of a race and its results come at the same moment
      link.on('you', () => { if (link.race?.n !== net.setup.n) say('me'); }), // the line was gone for a moment. While the race is on, it goes on for me too
      link.on('state', (s) => { if (s === 'lost' || s === 'full') say('line'); }),
    ], look = setInterval(() => { if (gameRef.current?.hud.net?.lost) say('boss'); }, 500);
    return () => { off.forEach((f) => f()); clearTimeout(timer); clearInterval(look); };
  }, [net?.link, net?.setup]);
  return bad;
}
const TROUBLE = { boss: ['THE HOST IS GONE', 'The race was run on the host’s computer, so it cannot go on. It does not count, and the standings stay as they were.'], off: ['THE RACE WAS ENDED', 'The host left the race. It does not count, and the standings stay as they were.'], me: ['YOU LOST THE CONNECTION', 'Your connection to the host was broken for a moment, and the race has gone on without you.'], line: ['NO CONNECTION TO THE HOST', 'Ask the host whether the game is still open there, and check your own connection.'] };

// net: a race with others over the network, { link, setup, season, seat, onFinished(rows), onNext }
// town: where the road goes, out in the wasteland: that is how strong the rivals are (regions.js)
// haul: a road out of a long one, { ride: for Game, rain, stop: how to give up } (Haul.jsx). There is no riding it again from the pause then
// trial: a ride from the sandbox, { career: the upgrades and skills to ride with, plain: nothing else counts either, rain, out: what the way back is called } (src/dev/Ride.jsx)
// again: when there was no picture, everything from the start, the card included
// onBike: another bike was chosen on the card, and everything is built again for that one. The weather stays as it was, or it could be chosen too
export default function RaceScreen(props) { const [n, setN] = useState(0), [rain] = useState(() => Math.random() < 0.2); return <Ride key={`${n}-${props.bikeId}`} {...props} rain={(props.haul || props.trial)?.rain ?? rain} again={() => setN(n + 1)} />; }

function Ride({ bikeId, trackId, mode = 'race', season = null, rpgMods, life = null, reverse = false, banners = null, hunt = null, contract = null, grid = null, brief = null, best, onFinished, leg = null, net = null, haul = null, town = null, rain, trial = null, onBike = null, onExit, again }) {
  const [dark, setDark] = useState(null);
  const mountRef = useRef(null), timed = !onFinished && !net && mode !== 'knockout' ? trackId : null, [mine] = useState(() => (timed ? timeOn(timed) : best)); // your own time to beat; where the last one is taken out there is none, it ends before the line
  const gameRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const tip = useTip(onFinished ? 'wild' : 'road', { track: trackId, mode, season: season?.kind || net?.setup.kind, net: !!net }); // read before the build, which can change nothing it depends on
  const [card, setCard] = useState(true), [held, setHeld] = useState(false), heldRef = useRef(false), [wait, setWait] = useState(null), [left, setLeft] = useState(0), [pick, setPick] = useState(false), choice = useRef({}), [canPick] = useState(() => !!onBike && !net && ownedBikes().length > 1), [going, setGoing] = useState(!net), bad = useTrouble(net, gameRef);

  // RPG legs: report the final standings + earnings exactly once
  const rpgReportedRef = useRef(false);
  const tell = useRef(null); tell.current = onFinished || net?.onFinished;
  useEffect(() => {
    if (!tell.current) return;
    const iv = setInterval(() => {
      const g = gameRef.current;
      if (g && g.hud.finished && g.hud.results && !rpgReportedRef.current) {
        rpgReportedRef.current = true;
        tell.current(g.hud.results, g.hud.earned);
      }
    }, 400);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    let game = null, run = null, cardTimer = 0, asked = 0, drop = () => {};
    // let the loading card reach the screen before the long build blocks it
    const buildTimer = setTimeout(() => {
      const lost = (what) => { drop(); clearInterval(asked); if (gameRef.current) { if (gameRef.current.hud.finished) return; if (!net) gameRef.current.paused = true; } setDark(what); };
      run = start(() => new Game(mountRef.current, { bikeId, trackId, mode, rpgMods, life, reverse, banners, hunt, contract, grid, best, timed, town, ...(haul && { haul: haul.ride }), ...(trial && { trial }), ...(!net && { rain }), ...(net && { net: { link: net.link, setup: net.setup } }) }), lost); game = run.game; if (!game) return;
      gameRef.current = game;
      window.__game = game; // debugging handle
      setReady(true);
      const lift = () => { setHeld(false); cardTimer = setTimeout(() => setCard(false), 900); };
      if (net) { // everybody starts at the same moment, so the card stays until everybody is there and nobody waits for a reader
        asked = setInterval(() => { if (game.net?.go != null) { clearInterval(asked); setGoing(true); lift(); } else setWait((w) => { const n = game.hud.net?.loading || null; return `${w}` === `${n}` ? w : n; }); }, 100); return;
      }
      const stay = brief ? HOLD : Math.max(tipLeft(tip), canPick ? CHOOSE : 0); if (!stay) { lift(); return; }
      // the job, a rule you have not seen yet, or the choice of a bike stays up, and the race waits until you have read it
      game.paused = true; heldRef.current = true; setHeld(true); let wake = 0, timer = 0;
      const go = (e) => {
        if (e?.repeat || (e && performance.now() < wake) || e?.target?.closest?.('.pb-bike button')) return;
        if (e?.code === 'KeyC' && canPick) { e.stopImmediatePropagation(); choose(); return; }
        if (e?.key === 'Escape') e.stopImmediatePropagation();
        drop(); heldRef.current = false; game.paused = false; lift();
      }, stand = (ms) => { wake = performance.now() + 350; timer = ms ? setTimeout(go, ms) : 0; setLeft(ms); window.addEventListener('keydown', go, true); window.addEventListener('pointerdown', go, true); };
      drop = () => { clearTimeout(timer); window.removeEventListener('keydown', go, true); window.removeEventListener('pointerdown', go, true); };
      const choose = () => { drop(); setLeft(0); setPick(true); }; choice.current = { on: true, choose, close: () => { setPick(false); stand(0); } }; // whoever has looked at the bikes starts by hand
      if (choice.current.early) choose(); else stand(stay);
    }, 120);
    return () => {
      choice.current = {}; clearTimeout(buildTimer); clearTimeout(cardTimer); clearInterval(asked); drop();
      run?.end(); if (!game) return;
      game.dispose();
      gameRef.current = null;
      if (window.__game === game) window.__game = null;
    };
  }, [bikeId, trackId]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !heldRef.current && gameRef.current && !gameRef.current.hud.finished && !gameRef.current.renderer.getContext().isContextLost()) {
        if (net) { setPaused(true); return; } // the overlay closes itself; the race goes on
        setPaused((p) => {
          gameRef.current.hold(!p);
          return !p;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const road = TRACKS.find((t) => t.id === trackId) || TRACKS[0], place = banners ? `${banners.start} TO ${banners.finish}` : road.name;
  const resume = () => {
    if (!net) gameRef.current.hold(false);
    setPaused(false);
  };
  const restart = () => {
    if (gameRef.current.renderer.getContext().isContextLost()) { again(); return; } // nothing to draw on any more
    gameRef.current.restart(); if (trial) rpgReportedRef.current = false;
    setPaused(false);
  };

  return (
    <div className={`race-screen${isTouchDevice() ? ' touch' : ''}`}>
      <div className="canvas-mount" ref={mountRef} style={dark ? { visibility: 'hidden' } : undefined} />
      {ready && !dark && <HUD gameRef={gameRef} touch={isTouchDevice()} onRestart={restart} onExit={onExit} season={season} leg={leg} net={net} place={place} out={trial?.out} />}
      {ready && !net && !dark && mode === 'race' && <div className="hud" style={{ ...grunge().vars, zIndex: 12 }}><LessonCard gameRef={gameRef} touch={isTouchDevice()} /></div>}
      {ready && !held && going && !dark && isTouchDevice() && <TouchControls gameRef={gameRef} />}
      {net && <Chatter link={net.link} gameRef={gameRef} />}
      {card && !dark && <LoadCard trackId={trackId} gone={ready && !held && going} brief={brief} place={place} tip={tip} crew={(grid || []).filter((r) => r.side === 'crew').map((r) => r.name)} best={mine} life={life} onTap={net ? () => setPaused(true) : undefined}
        foot={<Foot held={held} left={held ? left : 0} wait={wait} bikeId={bikeId} track={road} mods={rpgMods} trial={trial} onChange={canPick && (!ready || held) ? () => (choice.current.on ? choice.current.choose() : (choice.current.early = true)) : null} />}
        over={pick && <PickBike bikeId={bikeId} track={road} mods={rpgMods} crew={!!leg} onPick={onBike} onClose={() => choice.current.close()} />} />}
      {dark ? <Dark what={dark} place={place} note={net ? 'The others ride on without you.' : dark.late ? 'This ride does not count.' : ''} onExit={onExit} exitName={haul ? 'BACK' : leg ? 'BACK TO THE MAP' : trial?.out || 'MAIN MENU'} again={net ? null : again} /> : bad ? <Broken place={place} title={TROUBLE[bad][0]} onExit={onExit}>{TROUBLE[bad][1]}</Broken> : net ? paused && !gameRef.current?.hud.finished && <Paused place={place} onResume={resume} onExit={onExit} net={{ boss: net.link.isBoss, home: !!gameRef.current?.hud.net?.home, early: !going, wait, onGo: () => { gameRef.current?.net?.count(true); setPaused(false); } }} />
        : paused && <Paused place={place} onResume={resume} onRestart={restart} onExit={onExit} exitName={leg ? 'BACK TO THE MAP' : trial?.out || 'MAIN MENU'} season={season} stop={haul?.stop} />}
    </div>
  );
}
