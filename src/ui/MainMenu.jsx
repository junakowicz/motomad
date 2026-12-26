import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { BIKES, getBike, bikeStats } from '../game/bikes.js';
import { TRACKS } from '../game/tracks.js';
import { loadCareer, ownedBikes } from '../game/career.js';
import { loadRpg, SETTLEMENTS } from '../game/rpg.js';
import { wares } from '../game/wares.js';
import { lentTo } from '../game/faction.js';
import { PartRows, cap } from './Parts.jsx';
import { loadArsenal } from '../game/weapons.js';
import { riderName } from '../game/profile.js';
import { loadStyle } from '../game/style.js';
import { loadSettings, saveSettings, LEVELS, SKILL_LEVELS, RES_STOPS, DETAIL_STOPS } from '../game/settings.js';
import { autoLevel, forget, levelOf, useLevel } from '../game/detail.js';
import { MenuScene, plateThumb } from './menuScene.js';
import { grunge } from './grunge.js';
import { play, toggleMute } from './uiSound.js';
import { isTouchDevice } from './TouchControls.jsx';
import { FORMATS, seasonOf } from '../game/season.js';
import { Formats, whereAt } from './Season.jsx';
import { nth } from './Results.jsx';
import './menu.css';

const MODES = {
  race: { name: 'RACE', line: 'One stage. Twelve armed riders. First across.' },
  knockout: { name: 'KNOCKOUT', line: 'One race. Every fifteen seconds, last place is cut. Do not be last.' },
  package: { name: 'PACKAGE RUN', line: 'Take the package. Keep the package. Get it over the line.' },
};
const HOME = [
  { id: 'world', name: 'WASTELAND', line: 'Contracts, settlements and a name worth killing for', test: 'start-world' },
  { id: 'race', name: 'RACE', line: 'Pick a stage and run it', test: 'menu-race' },
  { id: 'championship', name: 'CHAMPIONSHIP', line: 'A whole season, saved after every race', test: 'menu-championship' },
  { id: 'knockout', name: 'KNOCKOUT', line: 'One race. Last place is cut every fifteen seconds', test: 'menu-knockout' },
  { id: 'package', name: 'PACKAGE RUN', line: 'Carry it. Lose it. Take it back', test: 'menu-package' },
  { id: 'machine', name: 'MACHINE', line: 'Choose what you ride', test: 'menu-machine' },
  { id: 'garage', name: 'GARAGE', line: 'Upgrades, weapons and paint', test: 'open-garage' },
  { id: 'rider', name: 'RIDER', line: 'Your name, body and colours', test: 'open-rider' },
  { id: 'options', name: 'SETTINGS', line: 'Hazards, picture and controls', test: 'open-settings' },
];
const NEW_PLAYER = { id: 'new', name: 'NEW PLAYER', line: 'Hand over to somebody else', test: 'new-player' };
const CAB_HOME = [...HOME.filter((h) => h.id !== 'rider' && h.id !== 'options'), NEW_PLAYER]; // players do not get the machine's settings
const STATS = [['SPEED', 'speed'], ['ACCEL', 'accel'], ['GRIP', 'handling'], ['DIRT', 'offroad']];
const DIALS = [['RIVAL SKILL', 'riding', 'How well the other riders ride', SKILL_LEVELS], ['MISSILE FIRE RATE', 'missiles', 'How often towers and gunships launch', LEVELS], ['OPPONENT GUNFIRE', 'aggression', 'How readily other riders draw on you', LEVELS], ['RESOLUTION', 'res', 'Lower is faster, with bigger pixels', RES_STOPS], ['DETAIL', 'detail', 'Lower draws less, for slow machines', DETAIL_STOPS], ['FPS METER', 'fps', 'Frames a second, in the corner', [false, true]], ['CABINET MODE', 'cabinet', 'A new player each time', [false, true]]];
const CONTROLS = [['W / ↑', 'Throttle'], ['S / ↓', 'Brake'], ['A D / ← →', 'Lean'], ['SPACE', 'Rear brake, slide'], ['RIGHT CLICK', 'Draw or holster'], ['MOUSE', 'Aim'], ['LEFT CLICK', 'Shoot'], ['SHIFT / WHEEL PRESS', 'Bullet time when full, look back'], ['WHEEL / 1 – 5', 'Change weapon'], ['C', 'Change view'], ['R', 'Reset bike'], ['M', 'Mute'], ['ESC', 'Pause']];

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

// under the name of a machine you do not own
const tagOf = (w) => (!w.known ? 'OUT THERE' : w.left ? `${w.parts.length - w.left} OF ${w.parts.length} PARTS` : `${w.price} SCRAP`);
const Key = ({ k, children }) => <span className="mm-key"><b>{k}</b>{children}</span>;

export default function MainMenu({ cabinet = false, service = false, onServiceDone, onNewPlayer, onCabinet, bikeId, trackId, onBike, onTrack, onStart, onSeason, onKnockout, onPackage, onGarage, onRider, onWorld }) {
  const root = useRef(null), mount = useRef(null), scene = useRef(null), reel = useRef(null), picks = useRef(null), drag = useRef(null);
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
  const [settings, setSettings] = useState(loadSettings);
  const [save, setSave] = useState(() => ({ career: loadCareer(), arsenal: loadArsenal(), style: loadStyle() }));
  const kit = useMemo(grunge, []), touch = useMemo(isTouchDevice, []);
  const [format, setFormat] = useState(null), title = mode === 'championship', season = useMemo(() => (title && view === 'deploy' ? seasonOf(format) : null), [title, view, format]);
  const shown = season ? season.tracks[leg] : trackId, what = season ? { name: FORMATS[format].name, line: FORMATS[format].rule } : MODES[mode];
  const track = TRACKS.find((t) => t.id === shown) || TRACKS[0];
  // the machine page shows every machine there is; everywhere else, the one you ride
  const [peek, setPeek] = useState(bikeId), rpg = useMemo(loadRpg, []), shop = useMemo(() => wares(rpg).filter((w) => w.kind === 'bike'), [rpg]), mine = useMemo(() => ownedBikes(save.career), [save]);
  const bike = getBike(view === 'machine' ? peek : bikeId), own = mine.includes(bike), sale = shop.find((w) => w.id === bike.id), lent = own ? lentTo(rpg, 'bike', bike.id) : null;
  useEffect(() => { setPeek(bikeId); }, [bikeId, view]);
  const look = (id) => { play('move'); setPeek(id); if (mine.some((b) => b.id === id)) onBike(id); };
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
  useEffect(() => { picks.current?.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }, [bike.id, view]);
  useEffect(() => { scene.current?.setTrack(shown); }, [shown]);
  useEffect(() => { scene.current?.setView(view); }, [view]);
  useEffect(() => { reel.current?.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }, [shown, view]);

  const go = useCallback((v) => { play(v === 'home' ? 'back' : 'pick'); setView(v); setRow(0); if (v === 'home' && service) onServiceDone(); }, [service, onServiceDone]);
  const choose = (id) => {
    if (launch) return;
    if (id === 'new') { if (!sure) { play('pick'); setSure(true); } else { play('launch'); onNewPlayer(); } return; }
    const door = { world: onWorld, garage: onGarage, rider: onRider }[id];
    if (door) { play('pick'); setLaunch('door'); setTimeout(door, 260); }
    else if (id === 'machine' || id === 'options') go(id);
    else { setMode(id); setFormat(null); go(id === 'championship' ? 'season' : 'deploy'); }
  };
  const start = () => {
    if (launch) return;
    if (season) setLeg(season.race);
    play('launch'); setLaunch('race'); scene.current?.launch();
    setTimeout({ race: onStart, knockout: onKnockout, package: onPackage, championship: () => onSeason(format) }[mode], 950);
  };
  const step = (d) => {
    if (view === 'machine') { look(BIKES[(BIKES.indexOf(bike) + d + BIKES.length) % BIKES.length].id); return; }
    play('move');
    if (season) setLeg((l) => (l + d + season.total) % season.total);
    else onTrack(TRACKS[(TRACKS.indexOf(track) + d + TRACKS.length) % TRACKS.length].id);
  };
  const dials = { ...settings, cabinet };
  const dial = (key, lv) => { if (key === 'cabinet') { if (lv !== cabinet) { play('launch'); onCabinet(lv); } return; } play('move'); const n = { ...settings, [key]: lv }; setSettings(n); saveSettings(n); if (key === 'res') scene.current?.resize(); if (key === 'detail') { if (lv === 'auto') forget(); useLevel(levelOf(n)); scene.current?.setDetail?.(); } };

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
    else if (k === 'ok') { if (view === 'deploy') start(); else if (view === 'machine' && !own) choose('world'); else go('home'); }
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
        <div className="mm-pts" data-testid="points"><b>{save.career.points.toLocaleString('en-US')}</b><span>PTS</span></div>

        {view === 'home' && (
          <nav className="mm-list" key="home">
            {home.map((h, i) => (
              <button key={h.id} className={`mm-item ${sel === i ? 'on' : ''}`} style={{ '--i': i }} data-testid={h.test}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse' && sel !== i) { setSel(i); play('move'); } }} onFocus={() => setSel(i)} onClick={press(() => { setSel(i); choose(h.id); })}>
                <span className="mm-name">{h.name}</span><span className="mm-line">{h.id === 'new' && sure ? `This ends ${riderName()}'s game. Press again` : h.line}</span>
              </button>
            ))}
          </nav>
        )}
        {view === 'home' && (
          <div className="mm-now" key="now">
            <div><span>RIDER</span><b>{riderName()}</b></div><div><span>MACHINE</span><b>{bike.name}</b></div><div><span>STAGE</span><b>{track.name}</b></div>
          </div>
        )}

        {view === 'home' && <Maker link={!cabinet} />}

        {view === 'season' && <Formats first={format} onGo={(k) => { setFormat(k); setLeg(seasonOf(k).race); go('deploy'); }} onBack={() => go('home')} />}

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
                  <img src={plateThumb(t.id)} alt="" draggable={false} loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /><span>{season && <i>{i + 1}</i>}{t.name}</span>{season && i <= season.race && <em>{i < season.race ? nth(season.mine[i]) : 'NEXT'}</em>}
                </button>
              ))}
            </div>
            <div className="mm-launch">
              <div className="mm-ride">
                <button aria-label="previous machine" disabled={mine.length < 2} onClick={press(() => swap(-1))}><i className="mm-arrow l" /></button>
                <span><small>MACHINE</small>{bike.name}</span>
                <button aria-label="next machine" disabled={mine.length < 2} onClick={press(() => swap(1))}><i className="mm-arrow" /></button>
              </div>
              <button className="mm-start" onClick={press(start)} data-testid={`start-${mode}`}><span>{season ? `START RACE ${season.race + 1}` : 'START'}</span></button>
            </div>
          </div>
        )}

        {view === 'machine' && (
          <section className="mm-brief" key="machine">
            {back}
            <h2 className="mm-title" key={bike.id}>{bike.name}</h2>
            {!(sale?.known && sale.left > 0) && <p className="mm-sub">{bike.tagline}</p>}
            {lent && <p className="mm-lent" data-testid="lent-bike">You lent this one to {cap(lent)}. While you ride it, {cap(lent)} rides their own.</p>}
            <div className="mm-sheet mm-stats">
              {STATS.map(([label, k]) => (
                <div key={k} className="mm-stat"><span>{label}</span><div>{Array.from({ length: 12 }, (_, i) => <i key={i} className={i < Math.round(bikeStats(bike)[k] * 12) ? 'on' : ''} style={{ '--i': i }} />)}</div></div>
              ))}
            </div>
            {own ? <button className="mm-item on mm-solo" onClick={press(() => choose('garage'))}><span className="mm-name">GARAGE</span><span className="mm-line">Upgrades, weapons and paint</span></button>
              : (
                <>
                  <div className={`mm-rare ${sale.known && sale.left > 0 ? 'hunt' : ''}`} data-testid="rare-bike">
                    <b>{sale.known ? `${SETTLEMENTS[sale.town].name}, ${sale.price} SCRAP` : 'SOLD IN ONE TOWN ONLY'}</b>
                    <p>{!sale.known ? `${bike.rider} rides one. ${bike.clue}` : !sale.parts.length ? `${cap(sale.who.name)} has it ready made.` : sale.left ? `${cap(sale.who.name)} will build it when you bring:` : `You have every part. ${cap(sale.who.name)} is waiting.`}</p>
                    {sale.known && sale.left > 0 && <PartRows item={bike.id} rpg={rpg} />}
                  </div>
                  <button className="mm-item on mm-solo" onClick={press(() => choose('world'))} data-testid="go-look"><span className="mm-name">WASTELAND</span><span className="mm-line">{sale.known && !sale.left ? 'Go and get it' : 'Go and look for it'}</span></button>
                </>
              )}
          </section>
        )}
        {view === 'machine' && (
          <div className="mm-picks" key="picks" ref={picks}>
            {BIKES.map((b) => (
              <button key={b.id} className={`mm-pick ${b === bike ? 'on' : ''} ${mine.includes(b) ? '' : 'locked'}`} onClick={press(() => look(b.id))} data-testid={`bike-${b.id}`} style={{ '--c': `#${b.colors.body.toString(16).padStart(6, '0')}` }}><b>{b.name}</b><small>{mine.includes(b) ? (b.id === bikeId ? 'RIDING' : lentTo(rpg, 'bike', b.id) ? `WITH ${lentTo(rpg, 'bike', b.id)}` : 'YOURS') : tagOf(shop.find((w) => w.id === b.id))}</small></button>
            ))}
          </div>
        )}

        {view === 'options' && (
          <section className="mm-brief mm-options" key="options">
            {back}
            <h2 className="mm-title">SETTINGS</h2>
            <div className="mm-sheet">
              {DIALS.map(([label, key, note, stops], r) => (
                <div key={key} className={`mm-dial ${stops.length === 2 ? 'half' : ''} ${row === r ? 'on' : ''}`} onPointerEnter={() => setRow(r)}>
                  <div><b>{label}</b><small>{key === 'detail' && dials.detail === 'auto' ? `AUTO found out: ${autoLevel().toUpperCase()}` : note}</small></div>
                  <div className={`mm-notches ${stops.length === 5 ? 'wide' : ''}`}>{stops.map((lv) => <button key={lv} className={dials[key] === lv ? 'on' : ''} aria-pressed={dials[key] === lv} onClick={press(() => dial(key, lv))} data-testid={`dial-${label.replace(/\s/g, '')}-${lv}`}>{lv === 'auto' ? 'AUTO' : lv === true ? 'ON' : String(lv || 'off').toUpperCase()}</button>)}</div>
                </div>
              ))}
              <p className="mm-note">For riders and hazards, 5 is normal and 10 is the hardest. OFF removes the hazard. Changes apply from the next race.</p>
              <p className="mm-note">{cabinet ? 'Cabinet mode is on. Players cannot see this page: F2 opens it. OFF brings your own save back.' : 'Cabinet mode resets after a minute untouched and sets your own save aside. F2 then opens this page.'}</p>
            </div>
            <div className="mm-sheet mm-controls">
              {touch ? <p className="mm-note">Left stick: throttle, brake and lean. Right stick: draw and aim, push further to fire. FOCUS slows time. GUN changes weapon.</p>
                : CONTROLS.map(([k, t]) => <div key={k}><b>{k}</b><span>{t}</span></div>)}
              <p className="mm-note">Hit the rider, not the bike: it wrecks their steering. Riding one-handed limits your lean.</p>
            </div>
          </section>
        )}

        {!touch && (
          <footer className="mm-keys">
            {view === 'home' && <><Key k="↑↓">Select</Key><Key k="ENTER">Open</Key></>}
            {view === 'season' && <><Key k="←→">Format</Key><Key k="↑↓">Continue or reset</Key><Key k="ENTER">Choose</Key><Key k="ESC">Back</Key></>}
            {view === 'deploy' && <><Key k="←→">Stage</Key><Key k="ENTER">Start</Key><Key k="ESC">Back</Key></>}
            {view === 'machine' && <><Key k="←→">Machine</Key>{!own && <Key k="ENTER">Go and look</Key>}<Key k="DRAG">Turn</Key><Key k="ESC">Back</Key></>}
            {view === 'options' && <><Key k="↑↓">Row</Key><Key k="←→">Change</Key><Key k="ESC">Back</Key></>}
          </footer>
        )}
      </div>
      <div className="mm-black" />
    </div>
  );
}
