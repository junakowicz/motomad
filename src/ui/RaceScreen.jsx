import React, { useEffect, useRef, useState } from 'react';
import { Game } from '../game/Game.js';
import HUD from './HUD.jsx';
import { Paused } from './Results.jsx';
import TouchControls, { isTouchDevice } from './TouchControls.jsx';
import { TRACKS } from '../game/tracks.js';
import { plateFull } from './menuScene.js';
import { grunge } from './grunge.js';
import Tip, { onward, tipLeft, useTip } from './Tip.jsx';
import './menu.css';

const HOLD = 8000; // a contract stays up this long unless waved away

const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

// building a stage takes a couple of seconds: show where you are going, and who comes along
function LoadCard({ trackId, gone, brief, place, held, tip, crew }) {
  const t = TRACKS.find((x) => x.id === trackId) || TRACKS[0];
  return (
    <div className={`mm mm-load ${gone ? 'gone' : ''}`} style={grunge().vars} aria-hidden={gone}>
      <img src={plateFull(t.id)} alt="" /><div className="mm-shade" />{brief && <Tip tip={tip} />}
      {brief ? (
        <div className="mm-load-text job" data-testid="briefing">
          <small>YOUR CONTRACT, {place}</small><h2><span>{brief.goal}</span></h2><p>{brief.desc}</p>
          <p className="pay">Pays {brief.relicId ? brief.relicName : `${brief.reward} scrap`}</p>
          {crew.length > 0 && <Riding crew={crew} />}
          <div className={`go ${held ? 'on' : ''}`}>{held ? onward('RIDE') : 'LOADING'}<i style={{ animationDuration: `${HOLD}ms` }} /></div>
        </div>
      ) : <div className="mm-load-text"><h2 className="mm-title">{t.name}</h2><Tip tip={tip} />{crew.length > 0 && <Riding crew={crew} />}<div className={`go tip-go ${held ? 'on' : ''}`}>{held ? onward('RIDE') : 'LOADING'}</div></div>}
    </div>
  );
}

const Riding = ({ crew }) => <p className="with">{list(crew)} {crew.length > 1 ? 'ride' : 'rides'} with you, under your banner.</p>;

export default function RaceScreen({ bikeId, trackId, mode = 'race', season = null, rpgMods, reverse = false, banners = null, hunt = null, contract = null, grid = null, brief = null, onFinished, leg = null, onExit }) {
  const mountRef = useRef(null);
  const gameRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const tip = useTip(onFinished ? 'wild' : 'road', { track: trackId, mode, season: season?.kind }); // read before the build, which can change nothing it depends on
  const [card, setCard] = useState(true), [held, setHeld] = useState(false), heldRef = useRef(false);

  // RPG legs: report the final standings + earnings exactly once
  const rpgReportedRef = useRef(false);
  useEffect(() => {
    if (!onFinished) return;
    const iv = setInterval(() => {
      const g = gameRef.current;
      if (g && g.hud.finished && g.hud.results && !rpgReportedRef.current) {
        rpgReportedRef.current = true;
        onFinished(g.hud.results, g.hud.earned);
      }
    }, 400);
    return () => clearInterval(iv);
  }, [onFinished]);

  useEffect(() => {
    let game = null, cardTimer = 0, drop = () => {};
    // let the loading card reach the screen before the long build blocks it
    const buildTimer = setTimeout(() => {
      game = new Game(mountRef.current, { bikeId, trackId, mode, rpgMods, reverse, banners, hunt, contract, grid });
      gameRef.current = game;
      window.__game = game; // debugging handle
      setReady(true);
      const lift = () => { setHeld(false); cardTimer = setTimeout(() => setCard(false), 900); };
      const stay = brief ? HOLD : tipLeft(tip); if (!stay) { lift(); return; }
      // the job, or a rule you have not seen yet, stays up and the race waits until it has been read
      game.paused = true; heldRef.current = true; setHeld(true);
      const go = (e) => {
        if (e?.repeat || (e && performance.now() < wake)) return;
        if (e?.key === 'Escape') e.stopImmediatePropagation();
        drop(); heldRef.current = false; game.paused = false; lift();
      }, wake = performance.now() + 350, timer = setTimeout(go, stay);
      drop = () => { clearTimeout(timer); window.removeEventListener('keydown', go, true); window.removeEventListener('pointerdown', go, true); };
      window.addEventListener('keydown', go, true); window.addEventListener('pointerdown', go, true);
    }, 120);
    return () => {
      clearTimeout(buildTimer); clearTimeout(cardTimer); drop();
      if (!game) return;
      game.dispose();
      gameRef.current = null;
      if (window.__game === game) window.__game = null;
    };
  }, [bikeId, trackId]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !heldRef.current && gameRef.current && !gameRef.current.hud.finished) {
        setPaused((p) => {
          gameRef.current.paused = !p;
          return !p;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const place = banners ? `${banners.start} TO ${banners.finish}` : TRACKS.find((t) => t.id === trackId)?.name;
  const resume = () => {
    gameRef.current.paused = false;
    setPaused(false);
  };
  const restart = () => {
    gameRef.current.restart();
    setPaused(false);
  };

  return (
    <div className={`race-screen${isTouchDevice() ? ' touch' : ''}`}>
      <div className="canvas-mount" ref={mountRef} />
      {ready && <HUD gameRef={gameRef} onRestart={restart} onExit={onExit} season={season} leg={leg} place={place} />}
      {ready && !held && isTouchDevice() && <TouchControls gameRef={gameRef} />}
      {card && <LoadCard trackId={trackId} gone={ready && !held} brief={brief} place={place} held={held} tip={tip} crew={(grid || []).filter((r) => r.side === 'crew').map((r) => r.name)} />}
      {paused && <Paused place={place} onResume={resume} onRestart={restart} onExit={onExit} exitName={leg ? 'BACK TO THE MAP' : 'MAIN MENU'} season={season} />}
    </div>
  );
}
