import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { getBike } from '../game/bikes.js';
import { TRACKS } from '../game/tracks.js';
import { loadTimes } from '../game/best.js';
import { formatTime } from '../game/Game.js';
import { forgetTold, loadCareer, ownedBikes, toSpend } from '../game/career.js';
import { levelFromXp, toldText } from '../game/skills.js';
import { loadRpg } from '../game/rpg.js';
import { PointsTag } from './Points.jsx';
import { loadArsenal } from '../game/weapons.js';
import { riderName } from '../game/profile.js';
import { loadStyle } from '../game/style.js';
import { lessonOn, setLesson } from '../game/lessons.js';
import { loadSettings, saveSettings, LEVELS, SKILL_LEVELS, RES_STOPS, DETAIL_STOPS, BODY_STOPS, WOUND_STOPS } from '../game/settings.js';
import { VIEWS, loadView, saveView } from '../game/cameras.js';
import { autoLevel, fellOn, forget, levelOf, useLevel } from '../game/detail.js';
import { MenuScene, plateThumb } from './menuScene.js';
import { grunge } from './grunge.js';
import { play, toggleMute } from './uiSound.js';
import { isTouchDevice } from './TouchControls.jsx';
import { FORMATS, seasonOf } from '../game/season.js';
import { Formats, whereAt } from './Season.jsx';
import { nth } from './Results.jsx';
import './menu.css';
import Version from './Version.jsx';

const MODES = {
  race: { name: 'RACE', line: 'One race on one road against twelve armed riders. The first over the line wins.' },
  knockout: { name: 'KNOCKOUT', line: 'One race. Every fifteen seconds the rider in last place is out.' },
  package: { name: 'PACKAGE RUN', line: 'Bring the package over the line. If you come last with it, it does not count.' },
};
const HOME = [
  { id: 'world', name: 'WASTELAND', line: 'Travel, take contracts and build up a crew', test: 'start-world' },
  { id: 'race', name: 'RACE', line: 'Choose a road and race on it', test: 'menu-race' },
  { id: 'championship', name: 'CHAMPIONSHIP', line: 'A whole season of races, saved after each one', test: 'menu-championship' },
  { id: 'knockout', name: 'KNOCKOUT', line: 'One race. The last rider is out every fifteen seconds', test: 'menu-knockout' },
  { id: 'package', name: 'PACKAGE RUN', line: 'Bring the package over the line, but not in last place', test: 'menu-package' },
  { id: 'garage', name: 'GARAGE', line: 'Your bikes, guns, clothes, paint and saved games', test: 'open-garage' },
  { id: 'rider', name: 'RIDER', line: 'Your name, body and colours', test: 'open-rider' },
  { id: 'options', name: 'SETTINGS', line: 'Hazards, picture and controls', test: 'open-settings' },
];
const NEW_PLAYER = { id: 'new', name: 'NEW PLAYER', line: 'Start again as somebody else', test: 'new-player' };
const CAB_HOME = [...HOME.filter((h) => h.id !== 'rider' && h.id !== 'options'), NEW_PLAYER]; // players do not get the machine's settings
const DIALS = [['RIVAL SKILL', 'riding', 'How well the other riders ride, and how good their bikes are. Up to 4 their bikes are slower than yours, from 5 to 7 nearly as good, at 8 the same, at 9 and 10 faster. In the wasteland their bikes depend on the area', SKILL_LEVELS], ['FIGHTS ON FOOT', 'fights', 'How well your enemies aim and how strong they are. Your rider stays the same', SKILL_LEVELS], ['MISSILE FIRE RATE', 'missiles', 'How often rocket towers and gunships fire at you', LEVELS], ['RIVAL GUNFIRE', 'aggression', 'How often the other riders shoot at you', LEVELS], ['CAMERA', 'view', 'The view during a race. C changes it while you ride', VIEWS.map((v) => v.id)], ['RESOLUTION', 'res', 'A lower number runs faster but looks coarser', RES_STOPS], ['DETAIL', 'detail', 'A lower level draws less and helps slow computers', DETAIL_STOPS], ['WOUNDS', 'wounds', 'How much of a hit you see on a rider', WOUND_STOPS], ['BODIES', 'bodies', 'How people look in fights on foot', BODY_STOPS], ['FPS METER', 'fps', 'Shows the pictures per second in a corner', [false, true]], ['SHOOTING LESSON', 'lesson', 'Explains shooting during your next race', [false, true]], ['CABINET MODE', 'cabinet', 'For public machines: every player starts anew', [false, true]]];
const CONTROLS = [['W / ↑', 'Throttle'], ['S / ↓', 'Brake'], ['A D / ← →', 'Lean'], ['SPACE', 'Rear brake, for sliding'], ['RIGHT CLICK', 'Take the gun out or put it away'], ['MOUSE', 'Aim'], ['LEFT CLICK', 'Shoot, or hit with the gun away'], ['E', 'Hit the rider next to you'], ['SHIFT / WHEEL PRESS', 'Bullet time when it is full, or look back'], ['WHEEL / 1 – 5', 'Change gun'], ['C', 'Change view'], ['R', 'Put the bike back on the road'], ['M', 'Mute'], ['ESC', 'Pause']];

const split = (t) => { // "Forest stage — tunnel & viaduct — 7.1 km" -> line + km; the newer ones have commas
  const p = t.subtitle.replace(/, ([\d.]+ km)$/, ' — $1').split(' — '), km = p.length > 1 && /km$/.test(p[p.length - 1]) ? p.pop() : '';
  return { line: p.join(', '), km };
};

function RouteMap({ def }) {
  const { d, a, b } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(def.points.map((p) => new THREE.Vector3(p[0], 0, p[2])), false, 'centripetal'), s = curve.getSpacedPoints(160);
    const X = s.map((p) => p.x), Z = s.map((p) => p.z), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z);
    // long stages lie down: turn the map so it fills the plate
    const turn = z1 - z0 > x1 - x0, w = turn ? z1 - z0 : x1 - x0, h = turn ? x1 - x0 : z1 - z0, k = Math.min(184 / w, 74 / Math.max(h, 1));
    const P = s.map((p) => { const u = turn ? p.z - z0 : p.x - x0, v = turn ? x1 - p.x : p.z - z0; return [(200 - w * k) / 2 + u * k, (90 - h * k) / 2 + v * k]; });
    return { d: P.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(''), a: P[0], b: P[P.length - 1] };
  }, [def]);
  return (
    <svg className="mm-map" viewBox="0 0 200 90" aria-hidden="true">
      <path d={d} className="mm-map-bed" /><path d={d} className="mm-map-line" pathLength="1" key={def.id} />
      <circle cx={a[0]} cy={a[1]} r="3.4" className="mm-map-a" /><path d={`M${b[0] - 3.6},${b[1] - 3.6}l7.2,7.2m0,-7.2l-7.2,7.2`} className="mm-map-b" />
    </svg>
  );
}

// who made it; on a public cabinet the logo stays but must not open a browser
const MAKER = `url(${import.meta.env.BASE_URL}bitomer.png)`;
const Maker = ({ link }) => { const logo = <i style={{ WebkitMaskImage: MAKER, maskImage: MAKER }} />; return link ? <a className="mm-maker" href="https://bitomer.com" target="_blank" rel="noopener" aria-label="Bitomer, opens bitomer.com" data-testid="bitomer">{logo}</a> : <span className="mm-maker" role="img" aria-label="Bitomer">{logo}</span>; };

const Key = ({ k, children }) => <span className="mm-key"><b>{k}</b>{children}</span>;

export default function MainMenu({ cabinet = false, service = false, onServiceDone, onNewPlayer, onCabinet, bikeId, trackId, onBike, onTrack, onStart, onSeason, onLan, onKnockout, onPackage, onGarage, onRider, onWorld }) {
  const root = useRef(null), mount = useRef(null), scene = useRef(null), reel = useRef(null), drag = useRef(null);
  const [view, setView] = useState(service ? 'options' : 'home');
  const home = cabinet ? CAB_HOME : HOME, [sure, setSure] = useState(false);
  const [mode, setMode] = useState('race');
  const [sel, setSel] = useState(0);
  useEffect(() => { if (home[sel]?.id !== 'new' || view !== 'home') setSure(false); }, [sel, view, home]);
  const [leg, setLeg] = useState(0);
  const [row, setRow] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [launch, setLaunch] = useState(false);
  const [settings, setSettings] = useState(loadSettings), [cam, setCam] = useState(loadView), [lesson, teach] = useState(lessonOn);
  const [save, setSave] = useState(() => ({ career: loadCareer(), arsenal: loadArsenal(), style: loadStyle() }));
  const [me] = useState(() => { const { xp } = loadRpg(); return { level: levelFromXp(xp), points: toSpend(xp) }; }), [told, setTold] = useState(() => (save.career.told ? toldText(save.career.told) : null)); // told: a save from when races paid PTS, once
  useEffect(() => { if (told) forgetTold(); }, []);
  const kit = useMemo(grunge, []), touch = useMemo(isTouchDevice, []);
  const [format, setFormat] = useState(null), title = mode === 'championship', season = useMemo(() => (title && view === 'deploy' ? seasonOf(format) : null), [title, view, format]);
  const shown = season ? season.tracks[leg] : trackId, what = season ? { name: FORMATS[format].name, line: FORMATS[format].rule } : MODES[mode];
  const track = TRACKS.find((t) => t.id === shown) || TRACKS[0], times = useMemo(loadTimes, []), clocked = mode !== 'knockout'; // your own best on each of them
  const mine = useMemo(() => ownedBikes(save.career), [save]), bike = getBike(bikeId);
  const swap = (d) => { play('move'); if (mine.length > 1) onBike(mine[(mine.indexOf(getBike(bikeId)) + d + mine.length) % mine.length].id); };

  useEffect(() => {
    const el = root.current; let s = null;
    try {
      s = scene.current = new MenuScene(mount.current, {
        light: touch, calm: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
        onReady: () => setReady(true),
        onFrame: (x, y) => { const a = x.toFixed(3), b = y.toFixed(3); if (el._mx !== a) el.style.setProperty('--mx', (el._mx = a)); if (el._my !== b) el.style.setProperty('--my', (el._my = b)); },
      });
    } catch (e) { console.warn('menu scene unavailable', e); setFailed(true); setReady(true); } // no WebGL: the plate alone
    if (import.meta.env.DEV) window.__menu = s;
    return () => { s?.dispose(); scene.current = null; if (window.__menu === s) window.__menu = null; };
  }, [touch]);
  useEffect(() => { scene.current?.setBike(bike.id, save); }, [bike.id, save]);
  useEffect(() => { scene.current?.setTrack(shown); }, [shown]);
  useEffect(() => { scene.current?.setView(view); }, [view]);
  useEffect(() => { reel.current?.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }, [shown, view]);

  const go = useCallback((v) => { play(v === 'home' ? 'back' : 'pick'); setView(v); setRow(0); if (v === 'home' && service) onServiceDone(); }, [service, onServiceDone]);
  const choose = (id) => {
    if (launch) return;
    if (id === 'new') { if (!sure) { play('pick'); setSure(true); } else { play('launch'); onNewPlayer(); } return; }
    const door = { world: onWorld, garage: onGarage, rider: onRider, 'rider-page': () => onGarage('rider') }[id];
    if (door) { play('pick'); setLaunch('door'); setTimeout(door, 260); }
    else if (id === 'options') go(id);
    else { setMode(id); setFormat(null); go(id === 'championship' ? 'season' : 'deploy'); }
  };
  const start = () => {
    if (launch) return;
    if (season) setLeg(season.race);
    play('launch'); setLaunch('race'); scene.current?.launch();
    setTimeout({ race: onStart, knockout: onKnockout, package: onPackage, championship: () => onSeason(format) }[mode], 950);
  };
  const step = (d) => {
    play('move');
    if (season) setLeg((l) => (l + d + season.total) % season.total);
    else onTrack(TRACKS[(TRACKS.indexOf(track) + d + TRACKS.length) % TRACKS.length].id);
  };
  const dials = { ...settings, cabinet, view: cam, lesson };
  const dial = (key, lv) => { if (key === 'cabinet') { if (lv !== cabinet) { play('launch'); onCabinet(lv); } return; } play('move'); if (key === 'lesson') { setLesson(lv); teach(lv); return; } if (key === 'view') { saveView(lv); setCam(lv); return; } const n = { ...settings, [key]: lv }; setSettings(n); saveSettings(n); if (key === 'res') scene.current?.resize(); if (key === 'bodies') scene.current?.bodies(); if (key === 'detail') { if (lv === 'auto') forget(); useLevel(levelOf(n)); scene.current?.setDetail?.(); } };

  // one listener for the life of the page, always seeing the latest state
  const keys = useRef(null);
  keys.current = (e) => {
    if (launch || view === 'season' || e.metaKey || e.ctrlKey || e.altKey) return; // Season.jsx has its own
    const k = { ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', Enter: 'ok', ' ': 'ok', Escape: 'esc', Backspace: 'esc', m: 'mute' }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!k || (e.repeat && (k === 'ok' || k === 'esc'))) return; // a key still held from the last screen
    if (k === 'ok' && document.activeElement?.matches?.('.mm button:focus-visible, .mm a:focus-visible')) return; // Tab users press what they focused
    e.preventDefault();
    if (k === 'mute') toggleMute();
    else if (k === 'esc') { if (view !== 'home') go(up); }
    else if (view === 'home') { if (k === 'ok') choose(home[sel].id); else if (k === 'u' || k === 'd') { play('move'); setSel((sel + (k === 'd' ? 1 : -1) + home.length) % home.length); } }
    else if (view === 'options') {
      if (k === 'u' || k === 'd') { play('move'); setRow((row + (k === 'd' ? 1 : DIALS.length - 1)) % DIALS.length); }
      else if (k === 'l' || k === 'r') { const [, key, , stops] = DIALS[row], i = stops.indexOf(dials[key]) + (k === 'r' ? 1 : -1); if (i in stops) dial(key, stops[i]); }
      else go('home');
    } else if (k === 'l' || k === 'r') step(k === 'r' ? 1 : -1);
    else if (k === 'ok') { if (view === 'deploy') start(); else go('home'); }
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  const info = split(track), up = season ? 'season' : 'home';
  const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(e); };
  const back = <button className="mm-back" onClick={press(() => go(up))} data-testid={view === 'options' ? 'close-settings' : 'menu-back'}><i>‹</i> BACK</button>;

  return (
    <div className={`mm view-${view} ${ready ? 'ready' : ''} ${launch ? `go-${launch}` : ''} ${touch ? 'touch' : ''}`} ref={root} style={kit.vars}>
      <div className="mm-scene" ref={mount} style={failed ? { background: `center/cover url(${plateThumb(shown)})` } : undefined}
        onPointerDown={(e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current != null) { scene.current?.drag(e.clientX - drag.current); drag.current = e.clientX; } }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />
      <div className="mm-shade" /><div className="mm-grain" />

      <div className="mm-stage">
        <header className="mm-logo" aria-label="MOTOMAD"><img src={kit.logo.back} alt="" draggable={false} /><img src={kit.logo.face} alt="" draggable={false} className="face" /></header>
        <div className="mm-pts" data-testid="level"><span>LEVEL</span><b>{me.level}</b></div>
        {view === 'home' && <PointsTag n={me.points} className="mm-tagged" onClick={press(() => choose('rider-page'))} title="See what your rider can learn" />}
        {view === 'home' && told && <button className="mm-told" onClick={press(() => { play('back'); setTold(null); })} data-testid="told-pts">{told}<b>CONTINUE</b></button>}

        {view === 'home' && (
          <nav className="mm-list" key="home">
            {home.map((h, i) => (
              <button key={h.id} className={`mm-item ${sel === i ? 'on' : ''}`} style={{ '--i': i }} data-testid={h.test}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse' && sel !== i) { setSel(i); play('move'); } }} onFocus={() => setSel(i)} onClick={press(() => { setSel(i); choose(h.id); })}>
                <span className="mm-name">{h.name}</span><span className="mm-line">{h.id === 'new' && sure ? `This ends the game of ${riderName()}. Press again to confirm` : h.line}</span>
              </button>
            ))}
          </nav>
        )}
        {view === 'home' && (
          <div className="mm-now" key="now">
            <div><span>RIDER</span><b>{riderName()}</b></div><div><span>BIKE</span><b>{bike.name}</b></div><div><span>ROAD</span><b>{track.name}</b></div>
          </div>
        )}

        {view === 'home' && <Maker link={!cabinet} />}
        {view === 'home' && <Version />}

        {view === 'season' && <Formats first={format} onGo={(k) => { setFormat(k); setLeg(seasonOf(k).race); go('deploy'); }} onLan={onLan} onBack={() => go('home')} />}

        {view === 'deploy' && (
          <section className="mm-brief" key="deploy">
            {back}
            <div className="mm-tag">{what.name}</div>
            <h2 className="mm-title" key={track.id}>{track.name}</h2>
            <p className="mm-sub">{info.line}</p>
            <div className="mm-sheet">
              <RouteMap def={track} />
              <dl>
                <div><dt>LENGTH</dt><dd>{info.km || '—'}</dd></div><div><dt>SURFACE</dt><dd>{track.surface.toUpperCase()}</dd></div>
                <div><dt>{season ? 'RACE' : 'LIGHT'}</dt><dd>{season ? `${leg + 1} OF ${season.total}` : track.night ? 'NIGHT' : 'DAY'}</dd></div>
                {clocked && <div data-testid="your-best"><dt>YOUR BEST TIME</dt><dd className={times[track.id] ? 'owntime' : 'notime'}>{times[track.id] ? formatTime(times[track.id].t) : 'NONE YET'}</dd></div>}
              </dl>
            </div>
            <p className="mm-rule">{season && <b data-testid="where">{whereAt(format, season)}.</b>} {what.line}</p>
          </section>
        )}
        {view === 'deploy' && (
          <div className="mm-dock" key="dock">
            <div className="mm-reel" ref={reel}>
              {(season ? season.tracks.map((id) => TRACKS.find((t) => t.id === id)) : TRACKS).map((t, i) => (
                <button key={t.id} className={`mm-shot ${t.id === shown ? 'on' : ''} ${season && i < season.race ? 'past' : ''}`} data-testid={`track-${t.id}`} onClick={press(() => { play('move'); if (season) setLeg(i); else onTrack(t.id); })}>
                  <img src={plateThumb(t.id)} alt="" draggable={false} loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /><span>{season && <i>{i + 1}</i>}{t.name}</span>{season && i <= season.race && <em>{i < season.race ? nth(season.mine[i]) : 'NEXT'}</em>}{!season && clocked && times[t.id] && <em className="owntime">{formatTime(times[t.id].t)}</em>}
                </button>
              ))}
            </div>
            <div className="mm-launch">
              <div className="mm-ride">
                <button aria-label="the bike before" disabled={mine.length < 2} onClick={press(() => swap(-1))}><i className="mm-arrow l" /></button>
                <span><small>BIKE</small>{bike.name}</span>
                <button aria-label="the next bike" disabled={mine.length < 2} onClick={press(() => swap(1))}><i className="mm-arrow" /></button>
              </div>
              <button className="mm-start" onClick={press(start)} data-testid={`start-${mode}`}><span>{season ? `START RACE ${season.race + 1}` : 'START'}</span></button>
            </div>
          </div>
        )}

        {view === 'options' && (
          <section className="mm-brief mm-options" key="options">
            {back}
            <h2 className="mm-title">SETTINGS</h2>
            <div className="mm-sheet">
              {DIALS.map(([label, key, note, stops], r) => (
                <div key={key} className={`mm-dial ${stops.length === 2 ? 'half' : ''} ${row === r ? 'on' : ''}`} onPointerEnter={() => setRow(r)}>
                  <div><b>{label}</b><small>{key === 'detail' && dials.detail === 'auto' ? `AUTO has chosen ${autoLevel().toUpperCase()}` : key === 'detail' && fellOn() === dials.detail ? 'The last race did not load. Choose AUTO or POTATO' : key === 'view' && touch ? 'The view during a race' : note}</small></div>
                  <div className={`mm-notches ${stops.length === 5 || key === 'detail' || key === 'wounds' || key === 'bodies' ? 'wide' : key === 'view' ? 'wide views' : ''}`}>{stops.map((lv) => <button key={lv} className={dials[key] === lv ? 'on' : ''} aria-pressed={dials[key] === lv} onClick={press(() => dial(key, lv))} data-testid={`dial-${label.replace(/\s/g, '')}-${lv}`}>{key === 'view' ? VIEWS.find((v) => v.id === lv).name : lv === 'auto' ? 'AUTO' : lv === true ? 'ON' : lv === 'dry' ? 'NO BLOOD' : String(lv || 'off').toUpperCase()}</button>)}</div>
                </div>
              ))}
              <p className="mm-note">For riders and dangers, 5 is normal and 10 is the hardest. OFF removes the danger. {!cabinet && 'Every saved game keeps its own numbers for these four. '}Changes apply from the next race on.</p>
              <p className="mm-note">{cabinet ? 'Cabinet mode is on. Players cannot see this page, but F2 opens it. OFF brings your own game back.' : 'In cabinet mode the game starts anew after a minute without input. Your own game is kept safe meanwhile, and F2 opens this page.'}</p>
            </div>
            <div className="mm-sheet mm-controls">
              {touch ? <p className="mm-note">Left stick: throttle, brake and lean. Right stick: take the gun out and aim, push it further to fire. BULLET TIME slows time. GUN changes the gun, and HIT hits the rider next to you.</p>
                : CONTROLS.map(([k, t]) => <div key={k}><b>{k}</b><span>{t}</span></div>)}
              <p className="mm-note">Aim at the rider and not at the bike. While you hold the gun, you cannot lean as far.</p>
            </div>
          </section>
        )}

        {!touch && (
          <footer className="mm-keys">
            {view === 'home' && <><Key k="↑↓">Select</Key><Key k="ENTER">Open</Key></>}
            {view === 'season' && <><Key k="←→">Format</Key><Key k="↑↓">Continue, reset, with friends</Key><Key k="ENTER">Choose</Key><Key k="ESC">Back</Key></>}
            {view === 'deploy' && <><Key k="←→">Road</Key><Key k="ENTER">Start</Key><Key k="ESC">Back</Key></>}
            {view === 'options' && <><Key k="↑↓">Row</Key><Key k="←→">Change</Key><Key k="ESC">Back</Key></>}
          </footer>
        )}
      </div>
      <div className="mm-black" />
    </div>
  );
}
