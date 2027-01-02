import React, { useEffect, useRef, useState } from 'react';
import { getBike } from '../game/bikes.js';
import { applyUpgrades, bikeCount, loadCareer, ownedBikes, upgradesOn } from '../game/career.js';
import { overRoad } from '../game/cleanRide.js';
import { lentTo } from '../game/faction.js';
import { tuneBike } from '../game/gear.js';
import { addMods } from '../game/mods.js';
import { wearMods } from '../game/rack.js';
import { CLOSE } from '../game/regions.js';
import { loadRpg } from '../game/rpg.js';
import { loadStyle } from '../game/style.js';
import BikeBars from './BikeBars.jsx';
import { play } from './uiSound.js';
import './pickbike.css';

// The road in front of you and the bike for it, on the loading screen of a race: asphalt or dirt, how fast your bike
// gets on it, and the others you own. The numbers come from a ride over this very road by a careful rider: with the
// work done on the bike, your gear, perks and clothes (Game.js puts the same together), in dry weather.
// c, worn: given only by the sandbox (src/dev/Ride.jsx), for upgrades that nobody has bought and a rider without clothes
const tuned = (id, track, mods, c, worn = wearMods(loadStyle())) => tuneBike(applyUpgrades(getBike(id), upgradesOn(id, c)), addMods(mods || {}, worn), { rain: false, dirt: track.surface === 'dirt' });
export const rideHere = (id, track, mods, c, worn) => overRoad(tuned(id, track, mods, c, worn), track);
export const topHere = (...a) => Math.round(rideHere(...a).top);

export const RoadBadge = ({ track }) => <em className={`pb-road ${track.surface === 'dirt' ? 'dirt' : 'tar'}`} data-testid="road-badge"><i />{track.surface === 'dirt' ? 'DIRT' : 'ASPHALT'}</em>;

const word = (d) => (Math.abs(d) < CLOSE ? 'about as fast' : `about ${Math.round(Math.abs(d))} s ${d < 0 ? 'faster' : 'slower'}`);
// mods: what is not from the bike. crew: your riders are here too, so a bike you lent matters. Choosing another loads the race again
export default function PickBike({ bikeId, track, mods, crew = false, onPick, onClose }) {
  const [rows] = useState(() => { const c = loadCareer(), rpg = crew ? loadRpg() : null, ride = (id) => overRoad(tuned(id, track, mods), track), now = ride(bikeId).t;
    return ownedBikes(c).map((b) => { const { t, top } = ride(b.id); return { b, late: t - now, top: Math.round(top), worked: applyUpgrades(b, upgradesOn(b.id, c)), who: rpg && b.id !== bikeId ? lentTo(rpg, 'bike', b.id, bikeCount(b.id, c)) : null }; }).sort((x, y) => x.late - y.late); });
  const [at, setAt] = useState(() => rows.findIndex((r) => r.b.id === bikeId)), list = useRef(null), on = rows[at], act = useRef(null);
  const take = (r) => { if (r.b.id === bikeId) { play('back'); onClose(); } else { play('launch'); onPick(r.b.id); } }, move = (d) => { play('move'); setAt((n) => (n + d + rows.length) % rows.length); };
  act.current = (e) => { const k = e.code; e.stopImmediatePropagation(); if (k === 'ArrowUp' || k === 'KeyW') move(-1); else if (k === 'ArrowDown' || k === 'KeyS') move(1); else if (e.repeat) return; else if (k === 'Enter' || k === 'NumpadEnter' || k === 'Space') take(on); else if (k === 'Escape' || k === 'KeyC') { play('back'); onClose(); } else return; e.preventDefault(); };
  useEffect(() => { const f = (e) => act.current(e); window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, []);
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: 'nearest' }); }, [at]);
  return (
    <div className="pb-over" onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }} data-testid="pick-bike">
      <div className="mm-sheet pb-sheet" role="dialog" aria-label="Choose a bike">
        <h3>CHOOSE A BIKE <RoadBadge track={track} /></h3>
        <ul ref={list}>{rows.map((r, i) => (
          <li key={r.b.id}><button className={i === at ? 'on' : ''} data-testid={`pick-${r.b.id}`} onMouseEnter={() => setAt(i)} onClick={() => take(r)}>
            <b>{r.b.name}</b><small>{r.b.id === bikeId ? 'YOU RIDE IT' : word(r.late)}</small><span>{r.top} km/h</span>
          </button></li>))}</ul>
        <BikeBars bike={on.worked} big />
        <p>{on.who ? `You have lent it to ${on.who}, who rides their own bike if you take it. ` : ''}Speeds and times are for a clean ride on this road, with your upgrades and gear.</p>
        <div className="pb-acts"><button onClick={() => take(on)} data-testid="pick-take">{on.b.id === bikeId ? 'KEEP IT' : 'RIDE IT'}</button><button onClick={onClose} data-testid="pick-back">BACK</button></div>
      </div>
    </div>
  );
}
