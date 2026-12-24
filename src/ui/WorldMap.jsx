import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SETTLEMENTS, ROADS, roadsFrom, fuelCost, contractsAt,
  PERKS, perkOffer, levelFromXp, xpForLevel, saveRpg,
} from '../game/rpg.js';
import { TRACKS } from '../game/tracks.js';
import { GEAR, gearIn } from '../game/gear.js';
import { BIKE_GUNS, bikeGunIn, bikeGunPrice, loadArsenal } from '../game/weapons.js';
import { wares, wanted } from '../game/wares.js';
import { lyingIn } from '../game/parts.js';
import { PartsList } from './Parts.jsx';
import { plateThumb, plateFull } from './menuScene.js';
import { TOWNSFOLK } from '../game/townTalk.js';
import { grunge } from './grunge.js';
import { play, toggleMute } from './uiSound.js';
import { MW, MH, at, ROUTES, routePath, mapSheet } from './wastelandMap.js';
import { QUARRY, quarryOf, canHunt } from '../game/quarry.js';
import './menu.css';
import './wasteland.css';

const trackOf = (id) => TRACKS.find((t) => t.id === id);
const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(e); };
const Key = ({ k, children }) => <span className="mm-key"><b>{k}</b>{children}</span>;

// stencils for the perk plates, 64 x 64
const GLYPH = {
  tailgater: 'M8 46 32 24 56 46M8 60 32 38 56 60M32 4v12',
  deadeye: 'M32 4v18M32 42v18M4 32h18M42 32h18M52 32a20 20 0 1 1-40 0 20 20 0 1 1 40 0',
  ironhide: 'M32 5 55 13v17c0 15-10 24-23 30C19 54 9 45 9 30V13zM32 15v34M19 28h26',
  deadmans: 'M14 42C4 30 10 7 32 7s28 23 18 35v8H40v8M24 58v-8H14v-8M29 58h6M26 28a5 5 0 1 1-10 0 5 5 0 1 1 10 0M48 28a5 5 0 1 1-10 0 5 5 0 1 1 10 0M32 36v6',
  scraprat: 'M32 4v9M32 51v9M4 32h9M51 32h9M12 12l7 7M45 45l7 7M52 12l-7 7M19 45l-7 7M50 32a18 18 0 1 1-36 0 18 18 0 1 1 36 0M39 32a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
  coldfocus: 'M14 5h36M14 59h36M18 5c0 16 14 18 14 27S18 43 18 59M46 5c0 16-14 18-14 27s14 11 14 27M25 52h14',
  leadwrist: 'M8 10h34v20H8zM42 14l12-4v20l-12-4M25 30v30M19 60h12',
  wastelander: 'M32 4 40 32 32 60 24 32zM24 32h16M58 32a26 26 0 1 1-52 0 26 26 0 1 1 52 0',
};

// eased pointer position as --mx / --my, the way the main menu tilts
function useTilt() {
  const root = useRef(null);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf = 0, x = 0, y = 0, tx = 0, ty = 0;
    const tick = () => { x += (tx - x) * 0.09; y += (ty - y) * 0.09; root.current?.style.setProperty('--mx', x.toFixed(3)); root.current?.style.setProperty('--my', y.toFixed(3)); raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.003 ? requestAnimationFrame(tick) : 0; };
    const move = (e) => { if (e.pointerType === 'touch') return; tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener('pointermove', move); return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);
  return root;
}
function useKeys(handler) { // one listener, always the latest state
  const f = useRef(null); f.current = handler;
  useEffect(() => { const on = (e) => { if (!e.metaKey && !e.ctrlKey && !e.altKey) f.current(e); }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on); }, []);
}

function PerkPick({ level, owned, onPick }) {
  const root = useTilt(), kit = useMemo(grunge, []), offer = perkOffer(level + owned.length, owned), [sel, setSel] = useState(0);
  const pick = (id) => { play('launch'); setSel(0); onPick(id); };
  useKeys((e) => {
    const d = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }[e.key];
    if (d) { play('move'); setSel((sel + d + offer.length) % offer.length); } else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && !document.activeElement?.matches?.('button:focus-visible') && offer[sel]) { e.preventDefault(); pick(offer[sel]); }
  });
  return (
    <div className="mm wl wl-perks" ref={root} style={kit.vars}>
      <div className="wl-back" style={{ backgroundImage: `url(${plateThumb('mojave')})` }} /><div className="wl-shade" />
      <div className="wl-perk-stage">
        <div className="mm-tag">LEVEL {level}</div>
        <h2 className="mm-title">CHOOSE A PERK</h2>
        <div className="wl-cards">
          {offer.map((id, i) => (
            <button key={id} className={`wl-card ${sel === i ? 'on' : ''}`} style={{ '--i': i }} onPointerEnter={() => { if (sel !== i) { setSel(i); play('move'); } }} onFocus={() => setSel(i)} onClick={press(() => pick(id))} data-testid={`perk-${id}`}>
              <svg viewBox="0 0 64 64" aria-hidden="true"><path d={GLYPH[id]} /></svg>
              <b>{PERKS[id].name}</b><span>{PERKS[id].desc}</span>
            </button>
          ))}
        </div>
      </div>
      <footer className="mm-keys wl-keys"><Key k="←→">Choose</Key><Key k="ENTER">Take it</Key></footer>
    </div>
  );
}

// The overworld: towns on a painted map, the stages as the roads between
// them. Travel IS the race stage.
export default function WorldMap({ rpg, setRpg, lastLeg, onRide, onVisit, onExit }) {
  const contracts = useMemo(() => contractsAt(rpg.location, rpg), [rpg.location, rpg.legsRidden]);
  const roads = useMemo(() => roadsFrom(rpg.location), [rpg.location]);
  const jobs = useMemo(() => [...contracts.map((c) => ({ road: c.road, c })), ...roads.map((road) => ({ road, c: null }))], [contracts, roads]);
  const canRide = (road) => rpg.fuel >= fuelCost(road, rpg);
  const [sel, setSel] = useState(() => Math.max(0, jobs.findIndex((j) => canRide(j.road))));
  const [sheet, setSheet] = useState(null), [out, setOut] = useState(false), [listed, setListed] = useState(false);
  const root = useTilt(), list = useRef(null), kit = useMemo(grunge, []);
  useEffect(() => { const t = setTimeout(() => setSheet(mapSheet()), 40); return () => clearTimeout(t); }, []); // let the frame land before painting
  useEffect(() => { const L = list.current, r = L?.querySelector('.on'); if (r) L.scrollTop = Math.min(r.offsetTop - 30, Math.max(L.scrollTop, r.offsetTop + r.offsetHeight - L.clientHeight + 8)); }, [sel]);

  const loc = SETTLEMENTS[rpg.location], job = jobs[sel] || jobs[0], { road, c } = job, dest = SETTLEMENTS[road.dest], track = trackOf(road.trackId);
  const level = levelFromXp(rpg.xp), floor = xpForLevel(level), xp = (rpg.xp - floor) / (xpForLevel(level + 1) - floor), ok = canRide(road), cost = fuelCost(road, rpg);
  const save = (patch) => { const s = { ...rpg, ...patch }; saveRpg(s); setRpg(s); };
  const canFuel = rpg.scrap >= 5 && rpg.fuel < rpg.fuelMax;
  const refuel = () => { if (!canFuel) return; play('pick'); save({ scrap: rpg.scrap - 5, fuel: Math.min(rpg.fuelMax, rpg.fuel + 10) }); };
  const prey = QUARRY[quarryOf(rpg.location)], game = canHunt(rpg), shoot = () => { if (game) leave(() => onVisit(rpg.location, true), 'pick', 240); };
  const choose = (i) => { if (i !== sel) { play('move'); setSel(i); } };
  const leave = (fn, sound, ms) => { if (out) return; play(sound); setOut(true); setTimeout(fn, ms); };
  const ride = () => { if (ok) leave(() => onRide(road, c), 'launch', 420); else play('back'); };
  const exit = () => leave(onExit, 'back', 240), town = () => leave(() => onVisit(rpg.location), 'pick', 240);
  const pickTown = useCallback((id) => { const i = jobs.findIndex((j) => j.road.dest === id && j.c), k = i >= 0 ? i : jobs.findIndex((j) => j.road.dest === id); if (k >= 0) { play('move'); setSel(k); } }, [jobs]);
  const pending = rpg.pendingPerks > 0 && Object.keys(PERKS).some((id) => !rpg.perks.includes(id));

  useKeys((e) => {
    if (out || pending || listed) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowDown', 's', 'ArrowRight'].includes(k)) { e.preventDefault(); choose((sel + 1) % jobs.length); } else if (['ArrowUp', 'w', 'ArrowLeft'].includes(k)) { e.preventDefault(); choose((sel + jobs.length - 1) % jobs.length); } else if (k === 'Enter' && !e.repeat) { if (document.activeElement?.matches?.('button:focus-visible')) return; e.preventDefault(); ride(); } else if (k === 'Escape') exit(); else if (e.repeat) return; else if (k === 'f') refuel(); else if (k === 't') town(); else if (k === 'h') shoot(); else if (k === 'p') { play('pick'); setListed(true); } else if (k === 'm') toggleMute();
  });

  if (pending) return <PerkPick level={level} owned={rpg.perks} onPick={(id) => save({ perks: [...rpg.perks, id], pendingPerks: rpg.pendingPerks - 1 })} />;

  const strangers = Object.values(TOWNSFOLK[rpg.location] || {}).filter((p) => p?.id && !rpg.met?.[p.id]).length, upgrades = gearIn(rpg.location).filter((id) => !rpg.gear.includes(id)).length;
  // a machine or a gun is a rumour until you have stood in front of whoever sells it
  const shop = wares(rpg), hunt = wanted(shop), sale = (t) => shop.filter((w) => w.town === t && !w.own), partsIn = (t) => hunt.filter((p) => p.town === t), names = (l) => l.map((p) => p.name).join(' and ');
  const mounts = loadArsenal().mounts, tuneIn = (t) => { const id = bikeGunIn(t), lvl = id ? mounts[id] || 0 : 0; return lvl && lvl < 3 ? `${BIKE_GUNS[id].name} MK${lvl + 1}, ${bikeGunPrice(id, lvl, rpg)} scrap` : null; };
  const ready = (w) => w.known && !w.left, offer = (w) => (w.left ? `${w.name}, ${w.parts.length - w.left} of ${w.parts.length} parts found` : `${w.name}, ${w.price} scrap`);
  const why = (() => {
    const t = rpg.location, got = sale(t).filter(ready), bike = sale(t).find((w) => w.kind === 'bike' && !w.known), gun = sale(t).find((w) => w.kind === 'gun' && !w.known), litter = lyingIn(t);
    if (partsIn(t).length) return `You need the ${names(partsIn(t))}`;
    if (got.length) return got[0].parts.length ? `${got[0].name}: you have every part` : offer(got[0]);
    if (bike) return 'There is a machine standing outside';
    if (gun) return 'Somebody here builds guns that aim themselves';
    if (strangers) return `${strangers} ${strangers > 1 ? 'people' : 'person'} you have not met`;
    if (litter && !rpg.parts[litter]) return 'Something is lying about in there';
    return upgrades ? `${upgrades} ${upgrades > 1 ? 'upgrades' : 'upgrade'} sold only here` : 'See who is talking';
  })();
  const here = at(rpg.location), path = routePath(road.trackId, road.reversed);
  return (
    <div className={`mm wl ${sheet ? 'ready' : ''} ${out ? 'out' : ''}`} ref={root} style={kit.vars}>
      <div className="wl-back" key={track.id} style={{ backgroundImage: `url(${plateThumb(track.id)})` }} /><div className="wl-shade" /><div className="mm-grain" />

      <header className="wl-head">
        <button className="mm-back" onClick={press(exit)} data-testid="world-exit"><i>‹</i> MENU</button>
        <div className="wl-town"><h1 className="mm-title" key={rpg.location}>{loc.name}</h1><p><b>THE ASH BELT, POPULATION {loc.pop}</b>{loc.blurb}</p></div>
      </header>

      <div className="wl-table">
        <div className="wl-sheet">
          {sheet && <img src={sheet} alt="" draggable={false} />}
          <svg viewBox={`0 0 ${MW} ${MH}`} role="group" aria-label="Map of the Ash Belt">
            {ROADS.map((r) => { const near = r.a === rpg.location || r.b === rpg.location; return <g key={r.trackId} className={`wl-road ${near ? 'near' : ''} ${trackOf(r.trackId).surface === 'dirt' ? 'dirt' : ''}`}><path d={ROUTES[r.trackId].d} className="bed" /><path d={ROUTES[r.trackId].d} className="top" /></g>; })}
            <g key={`${path}`} className="wl-route"><path d={path} className="glow" /><path d={path} className="line" pathLength="100" /></g>
            {Object.entries(SETTLEMENTS).map(([id, s]) => {
              const [x, y] = at(id), isHere = id === rpg.location, reach = roads.some((r) => r.dest === id), aim = id === road.dest, work2 = contracts.filter((q) => q.road.dest === id);
              return (
                <g key={id} transform={`translate(${x} ${y})`} className={`wl-node ${isHere ? 'here' : reach ? 'reach' : 'far'} ${aim ? 'aim' : ''}`} onClick={() => (isHere ? town() : reach && pickTown(id))} data-testid={`town-${id}`}>
                  <circle r="5" className="hit" /><circle r="1.9" className="ring" /><circle r=".95" className="dot" />
                  <text y="-3.7">{s.name}</text>
                  {partsIn(id).length > 0 && <g transform="translate(-3.6 -.3)" className="wl-nut" data-testid={`nut-${id}`}><title>{names(partsIn(id))}</title><path d="M-.95-1.65H.95L1.9 0 .95 1.65H-.95L-1.9 0z" /><circle r=".75" /></g>}
                  {work2.length > 0 && <g transform="translate(3.3 -.4)" className={`wl-job ${work2.some((q) => q.relicId) ? 'relic' : ''}`}><path d="M0-1.9 1.9 0 0 1.9-1.9 0z" /><path d="M0-1V.25M0 .85v.1" className="bang" /></g>}
                </g>
              );
            })}
            <g transform={`translate(${here[0]} ${here[1]})`} className="wl-pin"><circle r="2.6" /><circle r="2.6" className="two" /></g>
            <g transform={`translate(${here[0]} ${here[1]})`} className="wl-enter" onClick={town} data-testid="enter-arrow"><g><path d="M0 3.1 2 5.7H8.6V9.9H-8.6V5.7H-2z" /><text y="8.9">ENTER TOWN</text></g></g>
            <path d="M0-1.5 1.15 1.2 0 .55-1.15 1.2z" transform="rotate(90)" className="wl-rider-shape" style={{ offsetPath: `path("${path}")` }} />
          </svg>
          {lastLeg && (
            <div className={`wl-last ${lastLeg.contractOk === false ? 'bad' : ''}`} data-testid="last-leg">
              <b>P{lastLeg.pos} INTO {lastLeg.dest}</b>
              <span>+{lastLeg.scrap} scrap, +{lastLeg.xp} xp{lastLeg.contractOk === true && '. Contract paid.'}{lastLeg.contractOk === false && '. Contract failed.'}{lastLeg.relicWon && ` ${lastLeg.relicWon} is yours.`}</span>
            </div>
          )}
        </div>
      </div>

      <div className="wl-dock">
        <div className="wl-gauge"><span>LEVEL</span><b>{level}</b><i className="wl-bar"><i style={{ width: `${Math.round(xp * 100)}%` }} /></i></div>
        <div className="wl-gauge"><span>SCRAP</span><b data-testid="scrap">{rpg.scrap}</b></div>
        <div className={`wl-gauge fuel ${ok ? '' : 'low'}`}><span>FUEL</span><b>{rpg.fuel}<small>/{rpg.fuelMax}</small></b><i className="wl-bar"><i style={{ width: `${(100 * rpg.fuel) / rpg.fuelMax}%` }} /><em style={{ left: `${(100 * Math.max(0, rpg.fuel - cost)) / rpg.fuelMax}%`, width: `${(100 * Math.min(cost, rpg.fuel)) / rpg.fuelMax}%` }} /></i></div>
        <div className="wl-serv">
          <button onClick={press(refuel)} disabled={!canFuel} data-testid="refuel"><b>REFUEL</b><span>+10 fuel, 5 scrap</span></button>
          <button onClick={press(shoot)} disabled={!game} data-testid="hunt"><b>HUNT {prey.many.replace('MUTANT ', '')}</b><span>{game ? `${prey.pay} scrap each` : 'back after your next ride'}</span></button>
          <button className="list" onClick={press(() => { play('pick'); setListed(true); })} data-testid="parts-open"><b>PARTS LIST</b><span>{hunt.length ? `${hunt.length} to find` : shop.some((w) => ready(w) && !w.own) ? 'ready to build' : 'ask in the towns'}</span></button>
        </div>
      </div>

      <aside className="wl-board">
        <div className="wl-rows" ref={list}>
          {jobs.map((j, i) => (
            <React.Fragment key={i}>
              {(i === 0 || i === contracts.length) && <h3>{j.c ? 'CONTRACTS' : 'OPEN ROADS'}</h3>}
              <button className={`wl-row ${i === sel ? 'on' : ''} ${j.c?.relicId ? 'relic' : ''} ${canRide(j.road) ? '' : 'dry'}`} onClick={press(() => choose(i))} data-testid={j.c ? `contract-${i}` : `road-${j.road.dest}`}>
                <b>{j.c ? j.c.title : SETTLEMENTS[j.road.dest].name}{!j.c && partsIn(j.road.dest).length > 0 && <small>{partsIn(j.road.dest).length > 1 ? `${partsIn(j.road.dest).length} parts to find` : `for the ${partsIn(j.road.dest)[0].name}`}</small>}</b>
                <span>{!canRide(j.road) ? `NEEDS ${fuelCost(j.road, rpg)} FUEL` : j.c ? (j.c.relicId ? 'IRON' : `${j.c.reward} SCRAP`) : `${fuelCost(j.road, rpg)} FUEL`}</span>
              </button>
            </React.Fragment>
          ))}
        </div>
        <section className="wl-brief" key={sel}>
          <div className="wl-photo"><img src={plateFull(track.id)} alt="" draggable={false} style={{ background: `center/cover url(${plateThumb(track.id)})` }} /><div><small>{road.reversed ? 'RETURN LEG, REVERSED' : track.surface === 'dirt' ? 'DIRT' : 'ASPHALT'}{track.night ? ', NIGHT' : ''}</small><b>{track.name}</b></div></div>
          <div className="wl-text">
            {c ? <><p className="wl-goal">{c.goal}</p><p>{c.desc}</p></> : <><p className="wl-goal">Ride to {dest.name}</p><p>{dest.blurb}</p></>}
            {partsIn(road.dest).length > 0 && <p className="wl-goods hunt">You need from {dest.name}: {names(partsIn(road.dest))}</p>}
            {(sale(road.dest).some((w) => w.known) || tuneIn(road.dest)) && <p className="wl-goods">Built in {dest.name}: {[...sale(road.dest).filter((w) => w.known).map(offer), tuneIn(road.dest)].filter(Boolean).join('. ')}</p>}
            {gearIn(road.dest).some((id) => !rpg.gear.includes(id)) && <p className="wl-goods">Only in {dest.name}: {gearIn(road.dest).filter((id) => !rpg.gear.includes(id)).map((id) => GEAR[id].name).join(', ')}</p>}
          </div>
          <dl>
            <div><dt>DISTANCE</dt><dd>{road.km.toFixed(1)} KM</dd></div><div className={ok ? '' : 'low'}><dt>FUEL</dt><dd>{cost}</dd></div>
            <div><dt>PAYS</dt>{c?.relicId ? <dd style={{ color: c.relicColor }}>{c.relicName}<small> +{Math.round(c.reward * 0.5)}</small></dd> : <dd>{c ? `${c.reward} SCRAP` : 'BY PLACE'}</dd>}</div>
          </dl>
        </section>
        <button className="wl-gate" onClick={press(town)} data-testid="enter-town" style={{ '--town': `url(${import.meta.env.BASE_URL}plates/town-${rpg.location}.webp)` }}>
          <span><b>ENTER {loc.name}</b><small>{why}</small></span><i aria-hidden="true" /><i aria-hidden="true" />
        </button>
        <button className="mm-start wl-ride" disabled={!ok} onClick={press(ride)} data-testid="ride-out"><span>{ok ? 'RIDE OUT' : 'NOT ENOUGH FUEL'}</span></button>
      </aside>

      {rpg.perks.length > 0 && <div className="wl-owned">{rpg.perks.map((id) => PERKS[id] && <span key={id} title={`${PERKS[id].name}: ${PERKS[id].desc}`}><svg viewBox="0 0 64 64"><path d={GLYPH[id]} /></svg></span>)}</div>}
      {rpg.gear.length > 0 && <div className="wl-owned gear">{rpg.gear.map((id) => GEAR[id] && <span key={id} title={`${GEAR[id].name}: ${GEAR[id].does}`}><svg viewBox="0 0 64 64"><path d={GEAR[id].glyph} /></svg></span>)}</div>}
      <footer className="mm-keys wl-keys"><Key k="↑↓">Select</Key><Key k="ENTER">Ride</Key><Key k="F">Refuel</Key><Key k="T">Enter town</Key><Key k="H">Hunt</Key><Key k="P">Parts list</Key><Key k="ESC">Menu</Key></footer>
      {listed && <PartsList rpg={rpg} onClose={() => setListed(false)} />}
      <div className="mm-black" />
    </div>
  );
}
