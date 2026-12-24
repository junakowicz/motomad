import React, { useEffect, useMemo, useRef, useState } from 'react';
import { HubWorld } from '../game/hub.js';
import { loadArsenal, weaponBase, BIKE_GUNS, bikeGunIn, bikeGunPrice, buyBikeGun, fitBikeGun, fittedBikeGun } from '../game/weapons.js';
import { loadCareer, grantBike } from '../game/career.js';
import { bikeIn, bikeStats } from '../game/bikes.js';
import { saveRpg } from '../game/rpg.js';
import { GEAR, DEEDS, deedLeft, gearPrice, buyGear, bikePrice } from '../game/gear.js';
import { folkOf } from '../game/townTalk.js';
import { variantThumb } from './thumbs.js';
import { grunge } from './grunge.js';
import { play } from './uiSound.js';
import './menu.css';
import './wasteland.css';

// What a person says next, worked out from who they are, what you have asked
// this visit, and what your save says you have done.
function scene(town, c, talk, s, mine, guns) {
  const { at, asked, line } = talk, leave = { label: '[Leave]', end: true }, back = { label: 'Something else.', to: 'root' };
  if (at === 'test') return { text: c.test.q, options: c.test.a.map(([label, say, ok]) => ({ label, say, vouch: !!ok, spend: 'test' })) };
  if (at === 'gear') {
    const g = GEAR[c.gear], left = deedLeft(c.gear, s), cost = gearPrice(c.gear, s), own = s.gear.includes(c.gear);
    if (own) return { text: c.sold, gear: c.gear, options: [back, leave] };
    if (left) return { text: c.held, gear: c.gear, options: [back, leave] };
    return { text: c.pitch, gear: c.gear, options: [{ label: s.scrap >= cost ? `Bolt it on. ${cost} scrap.` : `Bolt it on. ${cost} scrap, and you have ${s.scrap}.`, buy: c.gear, locked: s.scrap < cost }, back, leave], g };
  }
  const b = c.ride && bikeIn(town), got = b && mine.includes(b.id);
  if (at === 'ride') {
    const cost = bikePrice(b, s), short = s.scrap < cost;
    if (got) return { text: c.ride.sold, bike: b, options: [back, leave] };
    return { text: c.ride.pitch, bike: b, options: [{ label: short ? `I will take it. ${cost} scrap, and you have ${s.scrap}.` : `I will take it. ${cost} scrap.`, ride: b, locked: short }, back, leave] };
  }
  const gid = c.gun && bikeGunIn(town), gun = gid && BIKE_GUNS[gid], lvl = gid ? guns.mounts[gid] || 0 : 0;
  if (at === 'gun') {
    const cost = bikeGunPrice(gid, lvl, s), short = s.scrap < cost, say = lvl ? 'Make it faster.' : 'Bolt it to my bike.', options = [back, leave];
    if (cost != null) options.unshift({ label: short ? `${say} ${cost} scrap, and you have ${s.scrap}.` : `${say} ${cost} scrap.`, gun: gid, locked: short });
    if (lvl && guns.mount !== gid) options.unshift({ label: 'Put mine back on the bike.', fit: gid });
    return { text: !lvl ? c.gun.pitch : cost != null ? c.gun.better : c.gun.done, gun: gid, options };
  }
  const options = c.ask.filter((_, i) => !asked.includes(i)).map(([label, say]) => ({ label, say, spend: c.ask.findIndex((q) => q[0] === label) }));
  if (c.test && !s.vouch[town] && !asked.includes('test')) options.push({ label: 'Would you put in a word for me?', to: 'test' });
  if (c.gear) options.unshift({ label: s.gear.includes(c.gear) ? `About the ${GEAR[c.gear].name}.` : 'Got anything I will not find elsewhere?', to: 'gear' });
  if (gid) options.unshift({ label: lvl ? `About the ${gun.name}.` : c.gun.ask, to: 'gun' });
  if (b) options.unshift({ label: got ? `About the ${b.name}.` : c.ride.ask, to: 'ride' });
  return { text: line, options: [...options, leave] };
}

function GearPlate({ id, rpg }) {
  const g = GEAR[id], own = rpg.gear.includes(id), left = deedLeft(id, rpg), cost = gearPrice(id, rpg), deed = g.deed && DEEDS[g.deed[0]];
  return (
    <div className={`wl-gear ${own ? 'own' : ''}`}>
      <svg viewBox="0 0 64 64" aria-hidden="true"><path d={g.glyph} /></svg>
      <div><b>{g.name}</b><span>{g.does}</span></div>
      <em>{own ? 'FITTED' : left ? <>{g.deed[1] - left}<small>/{g.deed[1]} {deed}</small></> : <>{cost}<small> scrap{cost < g.price ? `, was ${g.price}` : ''}</small></>}</em>
    </div>
  );
}

const BARS = [['SPEED', 'speed'], ['ACCEL', 'accel'], ['GRIP', 'handling'], ['DIRT', 'offroad']];
function BikePlate({ bike, rpg, own }) {
  const cost = bikePrice(bike, rpg), st = bikeStats(bike);
  return (
    <div className={`wl-gear wl-bike ${own ? 'own' : ''}`} data-testid="bike-plate">
      <div><b>{bike.name}</b><span>{bike.tagline}</span></div>
      <ul>{BARS.map(([label, k]) => <li key={k}><small>{label}</small><i><u style={{ transform: `scaleX(${st[k]})` }} /></i></li>)}</ul>
      <em>{own ? 'YOURS' : <>{cost}<small> scrap{cost < bike.price ? `, was ${bike.price}` : ''}</small></>}</em>
    </div>
  );
}

// the picture, what it does, and the only thing a level changes: the wait
function GunPlate({ id, rpg, guns }) {
  const g = BIKE_GUNS[id], lvl = guns.mounts[id] || 0, cost = bikeGunPrice(id, lvl, rpg), full = lvl ? g.more[lvl - 1] : g.price;
  return (
    <div className={`wl-gear wl-gun ${lvl ? 'own' : ''}`} style={{ '--c': g.color }} data-testid="gun-plate">
      <img src={variantThumb(`a:${id}`, Math.min(3, lvl + 1), 0.9)} alt="" draggable={false} />
      <div><b>{g.name}</b><span>{g.does}. Aims and fires by itself.</span>
        <ul>{g.cd.map((t, i) => <li key={t} className={i + 1 === lvl ? 'on' : i === lvl ? 'next' : ''}><small>MK{i + 1}</small>every {t} s</li>)}</ul></div>
      <em>{cost == null ? 'MK3' : <>{cost}<small> scrap{cost < full ? `, was ${full}` : ''}</small></>}</em>
    </div>
  );
}

export default function HubScreen({ rpg, setRpg, onExit, onBike, townId = 'ember', bikeId, name = 'EMBER FLAT', subtitle = 'A crossroads town living off road tolls and burned coffee.' }) {
  const mountRef = useRef(null);
  const hubRef = useRef(null);
  const [near, setNear] = useState(null), [bike, setBike] = useState(false), [out, setOut] = useState(false);
  const [talk, setTalk] = useState(null); // { id, name, role, at, asked, line }

  useEffect(() => {
    let raf, hub = null;
    const start = () => { // after the loading card has had a frame to show
    const arsenal = loadArsenal();
    hub = new HubWorld(mountRef.current, townId, name, { bikeId, career: loadCareer(), weapon: weaponBase(arsenal.owned[arsenal.equipped] ? arsenal.equipped : 'pistol'), gear: rpg.gear, auto: fittedBikeGun(arsenal), owned: loadCareer().bikes });
    hub.onMeet = (id) => { if (id === 'bike') leaveRef.current?.(); else if (hub.state.near?.id === id) openRef.current?.(); };
    hubRef.current = hub;
    window.__hub = hub;
    setReady(true);
    const poll = () => {
      setNear(hub.state.near); setBike(hub.state.bike);
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    };
    const wait = setTimeout(start, 60);
    return () => {
      clearTimeout(wait); cancelAnimationFrame(raf);
      hub?.dispose(); hubRef.current = null;
      if (window.__hub === hub) window.__hub = null;
    };
  }, [townId]);

  const [ready, setReady] = useState(false), openRef = useRef(null), leaveRef = useRef(null);
  const kit = useMemo(grunge, []);
  const [pick, setPick] = useState(0), [mine, setMine] = useState(() => loadCareer().bikes), [guns, setGuns] = useState(loadArsenal);
  const who = talk ? folkOf(townId, talk.id) : null, node = who ? scene(townId, who, talk, rpg, mine, guns) : null;
  const save = (s) => { saveRpg(s); setRpg(s); };

  const open = () => {
    const hub = hubRef.current, n = hub?.state.near;
    if (!n || hub.locked) return;
    play('pick'); hub.locked = true; setPick(0);
    const c = folkOf(townId, n.id); setTalk({ ...n, at: 'root', asked: [], line: rpg.met[n.id] ? c.again : c.hi });
    if (!rpg.met[n.id]) save({ ...rpg, met: { ...rpg.met, [n.id]: 1 } });
  };
  const ride = () => { if (out || !hubRef.current || hubRef.current.locked) return; play('launch'); hubRef.current.locked = true; setOut(true); setTimeout(onExit, 420); }; // on the bike and back to the map
  openRef.current = open; leaveRef.current = ride;
  const close = () => { play('back'); hubRef.current.locked = false; setTalk(null); };
  const choose = (opt) => {
    if (!opt) return;
    if (opt.locked) { play('back'); return; }
    if (opt.end) { close(); return; }
    setPick(0);
    if (opt.buy) { const s = buyGear(rpg, opt.buy); if (!s) return; play('launch'); save(s); hubRef.current.gear(s.gear); return; }
    if (opt.gun || opt.fit) { // on the bike while you watch
      let a; if (opt.fit) a = fitBikeGun(opt.fit); else { const r = buyBikeGun(opt.gun, rpg); if (!r) return; a = r.arsenal; save(r.rpg); }
      play('launch'); setGuns(a); hubRef.current.auto(fittedBikeGun(a)); return;
    }
    if (opt.ride) { // paid in scrap, and it is the one you leave on
      const cost = bikePrice(opt.ride, rpg); if (rpg.scrap < cost || mine.includes(opt.ride.id)) return;
      play('launch'); setMine(grantBike(opt.ride.id).bikes); save({ ...rpg, scrap: rpg.scrap - cost }); onBike?.(opt.ride.id); hubRef.current.ride(opt.ride.id); return;
    }
    if (opt.vouch) { play('pick'); save({ ...rpg, vouch: { ...rpg.vouch, [townId]: 1 } }); } else play('move');
    if (opt.say) setTalk((t) => ({ ...t, at: 'root', asked: [...t.asked, opt.spend], line: opt.say }));
    else setTalk((t) => ({ ...t, at: opt.to }));
  };

  const keys = useRef(null); // one listener, always the latest state
  keys.current = (e) => {
    if (e.repeat || !hubRef.current || out) return;
    if (e.key === 'Escape') { if (talk) close(); else { play('back'); onExit(); } return; }
    if (!talk) { if (e.key.toLowerCase() === 'e' || (e.key === 'Enter' && !document.activeElement?.matches?.('button:focus-visible'))) { if (near) open(); else if (bike) ride(); } return; }
    const o = node.options, n = o.length;
    if (o[+e.key - 1]) choose(o[+e.key - 1]);
    else if (e.key === 'ArrowDown' || e.key === 's') { play('move'); setPick((pick + 1) % n); }
    else if (e.key === 'ArrowUp' || e.key === 'w') { play('move'); setPick((pick + n - 1) % n); }
    else if (e.key === 'Enter' && !document.activeElement?.matches?.('button:focus-visible')) { e.preventDefault(); choose(o[pick]); }
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  return (
    <div className={`mm wl town ${ready ? 'ready' : ''} ${out ? 'out' : ''}`} style={kit.vars}>
      <div className="wl-view" ref={mountRef} />
      <div className="wl-grade" /><div className="mm-grain" />

      <header className="wl-sign">
        <button className="mm-back" onClick={(e) => { e.currentTarget.blur(); play('back'); onExit(); }} data-testid="town-exit"><i>‹</i> MAP</button>
        <h1 className="mm-title">{name}</h1><p>{subtitle}</p>
      </header>

      {!talk && near && <button className="wl-talk" onClick={(e) => { e.currentTarget.blur(); open(); }} data-testid="talk"><b>TALK TO {near.name}</b><span>{near.role}</span></button>}

      {!talk && !near && bike && !out && <button className="wl-talk" onClick={(e) => { e.currentTarget.blur(); ride(); }} data-testid="mount"><b>GET ON THE BIKE</b><span>back to the map</span></button>}

      {talk && node && (
        <div className="wl-dlg">
          <div className="wl-who"><b>{talk.name}</b><span>{talk.role}</span></div>
          <p className="wl-says">{node.text}</p>
          {node.gear && <GearPlate id={node.gear} rpg={rpg} />}
          {node.gun && <GunPlate id={node.gun} rpg={rpg} guns={guns} />}
          {node.bike && <BikePlate bike={node.bike} rpg={rpg} own={mine.includes(node.bike.id)} />}
          {node.options.map((o, i) => (
            <button key={o.label} className={`wl-opt ${o.locked ? 'locked' : ''} ${pick === i ? 'on' : ''}`} onPointerEnter={() => setPick(i)} onClick={(e) => { e.currentTarget.blur(); choose(o); }}><i>{i + 1}</i>{o.label}</button>
          ))}
        </div>
      )}

      <div className="mm-black" />{!ready && <div className="wl-load">RIDING INTO {name}</div>}
      {!talk && <footer className="mm-keys wl-keys"><span className="mm-key"><b>WASD</b>or click to walk</span><span className="mm-key"><b>E</b>Talk, or get on your bike</span><span className="mm-key"><b>ESC</b>Map</span></footer>}
    </div>
  );
}
