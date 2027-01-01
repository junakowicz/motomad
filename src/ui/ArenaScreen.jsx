import React, { useEffect, useRef, useState } from 'react';
import { ArenaGame } from '../game/arena.js';
import { start } from '../game/start.js';
import { loadBoss } from '../game/arena/index.js';
import { arenaState, atStake, attempt, ATTEMPTS, BOSSES } from '../game/bosses.js';
import { applyBoss, applyBossLoss, perkMods, saveRpg, SETTLEMENTS } from '../game/rpg.js';
import { crewOf } from '../game/faction.js';
import { goIn, lifeOf, percent } from '../game/life.js';
import { cap } from '../game/missions.js';
import { TRACKS } from '../game/tracks.js';
import { Num, Ready, Bar } from './HUD.jsx';
import { Choices, Dark } from './Results.jsx';
import TouchControls, { isTouchDevice } from './TouchControls.jsx';
import { LoadTip } from './Tip.jsx';
import { LifeNews } from './Life.jsx';
import { levelSays } from './Points.jsx';
import { grunge } from './grunge.js';
import { comeBack, newer, renew } from './renew.js';
import './menu.css';
import './race.css';
import './arena.css';

const REVS = 22, HURT = /^(CRASHED|RIDER DOWN|SHOT|BLAST|THE BANDAGE|YOUR SUIT)/;

// ---------------------------------------------------------------------------
// The arena on screen: loading card, the machine's entrance, the fight, and
// what came of it. The save changes in exactly two places, won() and lost(),
// each at most once a fight; closing the page changes nothing.
//   town, rpg, setRpg   whose arena, and the save
//   onDone()            back to the town. trial: nothing is saved (tests)
// ---------------------------------------------------------------------------
export default function ArenaScreen(props) { const [n, setN] = useState(0); return <Bout key={n} {...props} again={() => setN(n + 1)} />; } // again: there was no picture (start.js)

function Bout({ town, bikeId, rpg, setRpg, onDone, trial = false, again: anew }) {
  const [dark, setDark] = useState(null);
  const mount = useRef(null), game = useRef(null), was = useRef(rpg), told = useRef(false), opened = useRef(false);
  const [ready, setReady] = useState(false), [up, setUp] = useState(false), [paused, setPaused] = useState(null), [end, setEnd] = useState(null), [round, setRound] = useState(0), [boss, setBoss] = useState(BOSSES[town]), [stuck, setStuck] = useState(0); // stuck: the machine did not arrive, and how often you have asked
  const home = SETTLEMENTS[town]?.name || cap(town), chance = atStake(rpg, town) && !end ? attempt(rpg, town) : 0, last = chance === ATTEMPTS, save = (state) => { if (trial) saveRpg(was.current); else setRpg(state); };

  useEffect(() => {
    let off = false, G = null, run = null; told.current = opened.current = false;
    const t = setTimeout(async () => { // the card first, then the long build
      const file = await loadBoss(town).catch(async (e) => { console.warn('the arena did not load', e); if (!off && !(await renew('arena')) && !off) setStuck(1); }); if (off || !file) return; const s = was.current, tries = s.tries?.[town] || 0;
      run = start(() => new ArenaGame(mount.current, { bikeId, file, rpgMods: perkMods(s.perks, s.gear), crew: crewOf(s), tries, stake: atStake(s, town), life: goIn(s) }), (what) => { if (told.current) return; told.current = true; if (G) G.paused = true; setDark(what); }); G = run.game; if (!G) return; game.current = window.__game = G; G.paused = true; setBoss(file.def); setReady(true); // life: every attempt starts with what you came in with
    }, 120);
    return () => { off = true; clearTimeout(t); run?.end(); if (!G) return; G.dispose(); game.current = null; if (window.__game === G) window.__game = null; };
  }, [town, bikeId]);

  // how it ended, once. A moment to see it, then the sheet
  const won = () => { if (told.current) return; told.current = true; const { state, summary } = applyBoss(was.current, game.current?.flesh.out()); save(state); setEnd({ won: true, ...summary }); };
  const lost = (left) => { if (told.current) return; told.current = true; const risk = atStake(was.current, town), { state, summary } = applyBossLoss(was.current); save(state); setEnd({ won: false, left, risk, ...summary }); };
  useEffect(() => { const iv = setInterval(() => { const F = game.current?.fight; if (!F || told.current) return; if (F.phase === 'won') won(); else if (F.phase === 'lost') lost(false); }, 200); return () => clearInterval(iv); });
  const again = () => { if (game.current.renderer.getContext().isContextLost()) { anew(); return; } was.current = rpg; const F = game.current.fight; F.tries = rpg.tries?.[town] || 0; told.current = false; setEnd(null); setRound((n) => n + 1); game.current.restart(); };

  const hold = (on) => { const G = game.current; if (!G) return; G.paused = !!on; setPaused(on); };
  const leave = () => { // from the pause. Before it has begun, and against one already beaten, it costs nothing
    const F = game.current?.fight; if (F?.phase === 'fall') { won(); hold(null); return; } if (F?.phase === 'fight' && atStake(was.current, town)) { if (paused === 'sure') { lost(true); setPaused(null); } else setPaused('sure'); return; } onDone();
  };
  const keys = useRef(null); keys.current = (e) => {
    const F = game.current?.fight; if (!F || !opened.current || end || dark || e.repeat) return;
    if (e.key === 'Escape') { if (F.phase !== 'won' && F.phase !== 'lost') hold(paused ? null : 'yes'); } else if (!paused && F.phase === 'enter') F.skip();
  };
  useEffect(() => { const f = (e) => keys.current(e), p = () => { if (!game.current?.paused) game.current?.fight.skip(); }; window.addEventListener('keydown', f); window.addEventListener('pointerdown', p); return () => { window.removeEventListener('keydown', f); window.removeEventListener('pointerdown', p); }; }, []);

  return (
    <div className={`race-screen arena-screen${isTouchDevice() ? ' touch' : ''}`} data-testid="arena-screen">
      <div className="canvas-mount" ref={mount} style={dark ? { visibility: 'hidden' } : undefined} />
      {ready && !end && !dark && !paused && <Hud key={round} game={game} chance={chance} />}
      {ready && up && !end && !dark && isTouchDevice() && <TouchControls gameRef={game} />}
      {stuck > 0 && (
        <div className="mm rr rr-pause" style={grunge().vars} data-testid="arena-stuck"><div className="rr-left">
          <div className="mm-tag">THE ARENA OF {home}</div><h2 className="mm-title">THE ARENA DID NOT LOAD</h2>
          <p className="a-line">{stuck > 1 ? 'It still does not load. Check your connection and try again in a moment.' : 'Check your connection.'} This does not cost you an attempt.</p>
          <Choices items={[{ name: 'TRY AGAIN', go: async () => { if ((await newer()) === null) setStuck((n) => n + 1); else comeBack('arena'); }, test: 'try-again' }, { name: 'LEAVE', line: `Back to ${cap(town)}`, go: onDone, test: 'quit' }]} />
        </div></div>
      )}
      {dark && <Dark what={dark} place={`THE ARENA OF ${home}`} note="This does not cost you an attempt." onExit={onDone} exitName="LEAVE" again={anew} />}
      {!stuck && !dark && <div className="mm arena-card" style={grunge().vars}><LoadTip at="arena" ready={ready} title={boss.name} image={`town-${town}`} go="START THE FIGHT" onOpen={() => { opened.current = true; setUp(true); if (game.current) { game.current.audio.ensure(); game.current.paused = false; } }} /></div>}
      {paused && !dark && (
        <div className="mm rr rr-pause" style={grunge().vars} data-testid="arena-pause"><div className="rr-left">
          <div className="mm-tag">THE ARENA OF {home}</div><h2 className="mm-title">{paused === 'sure' ? 'DO YOU WANT TO LEAVE?' : 'PAUSED'}</h2>
          {paused === 'sure' && <p className="a-line">{boss.name} then counts as the winner. {last ? `This is your last attempt. If you leave, you lose one of the roads into ${cap(town)}, and the arena closes until you have won it again.` : `This uses up attempt ${chance} of ${ATTEMPTS}. You do not lose a road yet.`}</p>}
          <Choices key={paused} items={paused === 'sure' ? [{ name: 'STAY', go: () => hold(null), test: 'stay' }, { name: 'LEAVE', line: last ? 'You lose a road' : 'You lose an attempt', go: leave, test: 'leave' }] : [{ name: 'RESUME', go: () => hold(null), test: 'resume' }, { name: 'LEAVE', line: `Back to ${cap(town)}`, go: leave, test: 'quit' }]} />
        </div></div>
      )}
      {end && <Sheet end={end} boss={boss} home={home} town={town} rpg={rpg} onAgain={again} onDone={onDone} />}
    </div>
  );
}

// what the fight says about itself, and the bike's own numbers in the race's own hand
function Hud({ game, chance }) {
  const [h, set] = useState(null);
  // the sight in every frame, the numbers thirty times a second, as on the road (HUD.jsx)
  useEffect(() => { let raf, last = 0, was = ''; const f = (now) => { const g = game.current; if (g) { const q = g.hud, sign = `${q.gunOut}|${q.message}|${q.arena.phase}|${q.arena.note}|${q.hitT > 0}`; if (q.gunOut) { const o = document.querySelector('.a-hud .h-aim'); if (o) { o.style.left = `${q.mouseX}px`; o.style.top = `${q.mouseY}px`; } } if (sign !== was || now - last > 31) { was = sign; last = now; set({ ...q, arena: { ...q.arena, edge: { ...q.arena.edge } } }); } } raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, [game]);
  const shown = useRef(1), dull = useRef(0); if (!h) return null; const a = h.arena, F = game.current?.fight, revs = Math.round((h.rpm || 0) * REVS), at = { left: h.mouseX, top: h.mouseY }, e = a.edge;
  shown.current += (a.life - shown.current) * (a.life < shown.current ? 0.0975 : 1); dull.current = a.blunt > 0 ? 1 : Math.max(0, dull.current - 0.14); const plain = F && F.tries >= 2 && F.file.nudge;
  return (
    <div className={`hud a-hud ${a.phase}`} style={grunge().vars} data-testid="arena-hud">
      {h.stunT > 0 && <div className="h-edge hurt" style={{ opacity: Math.min(1, h.stunT * 1.2) }} />}
      {h.bt && <div className="h-edge slow" />}
      {a.phase === 'enter' && a.t > 1.1 && (
        <div className="a-title" data-testid="arena-title"><h2>{a.name}</h2><b>{a.intro}</b><p className={plain ? 'plain' : ''}>{plain || a.hint}</p>{chance > 0 && <small>{chance === ATTEMPTS ? 'LAST ATTEMPT. IF YOU LOSE, YOU LOSE A ROAD AS WELL.' : `ATTEMPT ${chance} OF ${ATTEMPTS}`}</small>}</div>
      )}
      {(a.phase === 'fight' || a.phase === 'fall') && (
        <div className={`a-boss ${a.open ? 'open' : ''} ${a.hot > 0.3 ? 'hot' : ''} ${dull.current > 0.3 ? 'dull' : ''}`} data-testid="boss-bar">
          <b>{a.name}</b><i><s style={{ transform: `scaleX(${shown.current})` }} /><u style={{ transform: `scaleX(${a.life})` }} /></i>{a.note && <p key={a.note}>{a.note}</p>}
        </div>
      )}
      {e.on && <div className="a-where" style={{ left: `clamp(24px, ${50 + e.x * 47.5}%, calc(100% - 24px))`, '--y': e.y, opacity: Math.min(0.85, 0.4 + 24 / Math.max(24, e.d)) }}><svg viewBox="-10 -10 20 20" style={{ transform: `rotate(${(e.x < 0 ? 180 : 0) + (e.x < 0 ? -1 : 1) * e.y * 62}deg)` }}><path d="M-4-8 5 0-4 8" /></svg><span><Num>{`${e.d} m`}</Num></span></div>}
      <div className="h-dash">
        <div className="h-revs">{Array.from({ length: REVS }, (_, i) => <i key={i} className={i < revs ? (i >= REVS - 4 ? 'on red' : 'on') : ''} style={{ height: `${34 + (i / REVS) * 66}%` }} />)}</div>
        <div className="h-speed"><b><Num>{h.speedKmh}</Num></b><span>km/h</span><em><b>{h.gear}</b></em></div>
        <Bar name="LIFE" kind="life" v={h.hp} max={h.hpMax} low={0.35} />
        <Bar name="ARMOUR" kind={h.mendT > 0 ? 'arm mend' : 'arm'} v={h.armor} max={h.armorMax} low={0.01} />
        <Bar name="CHARGE" kind="chg" v={h.ammo} max={h.ammoMax} low={0.15} />
        {h.auto && <Bar name={h.auto.what} kind={`auto ${h.auto.frac >= 1 ? 'full' : ''}`} v={h.auto.frac} max={1} low={0} color={h.auto.color} />}
      </div>
      {h.gunOut && (
        <div className="h-aim" style={at}>
          <svg className={`h-sight ${h.onTarget ? 'on' : ''} ${h.hitT > 0 ? 'hit' : ''}`} viewBox="-26 -26 52 52">
            <circle className="rim" r="17" /><circle className={(h.shotFrac ?? 1) >= 1 ? 'ready' : h.chargeGated ? 'dry' : 'load'} r="17" strokeDasharray={`${(h.shotFrac ?? 1) * 106.8} 106.8`} transform="rotate(-90)" />
            {[0, 90, 180, 270].map((r) => <g key={r} transform={`rotate(${r})`}><path d="M0 -23.5V-11" /></g>)}<circle className="dot" r="1.9" />
          </svg>
        </div>
      )}
      {a.phase !== 'enter' && (
        <Ready hud={h} />
      )}
      {h.message && HURT.test(h.message) && a.phase === 'fight' && <div className="h-msg hurt" key={h.message}><span>{h.message.replace(/!$/, '')}</span></div>}
    </div>
  );
}

// the last page: it is down, or you are
function Sheet({ end, boss, home, town, rpg, onAgain, onDone }) {
  const [on, setOn] = useState(end.left); useEffect(() => { const t = setTimeout(() => setOn(true), end.won ? 900 : 1500); return () => clearTimeout(t); }, []); if (!on) return null;
  const road = end.road && (TRACKS.find((t) => t.id === end.road.trackId)?.name || cap(end.road.trackId)), back = { name: `BACK TO ${home.toUpperCase()}`, go: onDone, test: 'to-town' }, flag = !!rpg.founded && end.won && end.first && !rpg.flags?.[town] && arenaState(rpg, town).state === 'beaten';
  return (
    <div className={`mm rr a-end ${end.won ? 'won' : 'lost'}`} style={grunge().vars} data-testid={end.won ? 'arena-won' : 'arena-lost'}><div className="rr-left">
      <div className="mm-tag">{boss.name}</div><h2 className="mm-title">{end.won ? 'YOU WON' : end.left ? 'YOU LEFT' : 'YOU LOST'}</h2>
      <p className="a-line">{end.won ? boss.beaten : boss.lost}</p>
      {end.won && <div className="rr-sheet rr-pay"><table><tbody><tr><td>Rivets</td><td /><td>+{end.scrap}</td></tr><tr><td>Experience</td><td /><td>+{end.xp}</td></tr></tbody></table></div>}
      {end.won && end.levelUp && <p className="a-road good"><b>LEVEL {end.levelUp}</b>{levelSays()}</p>}
      {end.life && <LifeNews n={end.life} />}
      {flag && <p className="a-road good"><b>YOU CAN PLANT YOUR FLAG</b>You have beaten the boss of {cap(town)} , and nothing stands in the way of your flag.</p>}
      {road && <p className="a-road" data-testid="road-lost"><b>YOU HAVE LOST THE ROAD FROM {road.toUpperCase()}</b>Win it again, and the arena opens.</p>}
      {end.chances > 0 && <p className="a-road good" data-testid="chances"><b>{end.chances === 1 ? 'ONE ATTEMPT LEFT' : `${end.chances} ATTEMPTS LEFT`}</b>{end.chances === 1 ? 'If you lose that one too, you lose one of the roads.' : 'You have not lost a road.'}</p>}
      {!end.won && lifeOf(rpg).at < 1 && <p className="life-news" data-testid="life-kept">A fight in the arena does not take any of your life outside. You still have {percent(lifeOf(rpg).at)}%, as before.</p>}
      {!end.won && !end.risk && <p className="a-road good"><b>YOU HAVE LOST NOTHING</b>You have beaten this boss before, and that still counts.</p>}
      <Choices items={!end.won && (!end.risk || end.chances > 0) ? [{ name: end.risk ? 'TRY AGAIN' : 'FIGHT IT AGAIN', go: onAgain, test: 'again' }, back] : [back]} />
    </div></div>
  );
}
