import React, { useEffect, useMemo, useRef, useState } from 'react';
import { HubWorld } from '../game/hub.js';
import { loadArsenal, weaponBase } from '../game/weapons.js';
import { loadCareer } from '../game/career.js';
import { saveRpg } from '../game/rpg.js';
import { GEAR, DEEDS, deedLeft, gearPrice, buyGear } from '../game/gear.js';
import { folkOf } from '../game/townTalk.js';
import { grunge } from './grunge.js';
import { play } from './uiSound.js';
import './menu.css';
import './wasteland.css';

// What a person says next, worked out from who they are, what you have asked
// this visit, and what your save says you have done.
function scene(town, c, talk, s) {
  const { at, asked, line } = talk, leave = { label: '[Leave]', end: true }, back = { label: 'Something else.', to: 'root' };
  if (at === 'test') return { text: c.test.q, options: c.test.a.map(([label, say, ok]) => ({ label, say, vouch: !!ok, spend: 'test' })) };
  if (at === 'gear') {
    const g = GEAR[c.gear], left = deedLeft(c.gear, s), cost = gearPrice(c.gear, s), own = s.gear.includes(c.gear);
    if (own) return { text: c.sold, gear: c.gear, options: [back, leave] };
    if (left) return { text: c.held, gear: c.gear, options: [back, leave] };
    return { text: c.pitch, gear: c.gear, options: [{ label: s.scrap >= cost ? `Bolt it on. ${cost} scrap.` : `Bolt it on. ${cost} scrap, and you have ${s.scrap}.`, buy: c.gear, locked: s.scrap < cost }, back, leave], g };
  }
  const options = c.ask.filter((_, i) => !asked.includes(i)).map(([label, say]) => ({ label, say, spend: c.ask.findIndex((q) => q[0] === label) }));
  if (c.test && !s.vouch[town] && !asked.includes('test')) options.push({ label: 'Would you put in a word for me?', to: 'test' });
  if (c.gear) options.unshift({ label: s.gear.includes(c.gear) ? `About the ${GEAR[c.gear].name}.` : 'Got anything I will not find elsewhere?', to: 'gear' });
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

export default function HubScreen({ rpg, setRpg, onExit, townId = 'ember', bikeId, name = 'EMBER FLAT', subtitle = 'A crossroads town living off road tolls and burned coffee.' }) {
  const mountRef = useRef(null);
  const hubRef = useRef(null);
  const [near, setNear] = useState(null);
  const [talk, setTalk] = useState(null); // { id, name, role, at, asked, line }

  useEffect(() => {
    let raf, hub = null;
    const start = () => { // after the loading card has had a frame to show
    const arsenal = loadArsenal();
    hub = new HubWorld(mountRef.current, townId, name, { bikeId, career: loadCareer(), weapon: weaponBase(arsenal.owned[arsenal.equipped] ? arsenal.equipped : 'pistol'), gear: rpg.gear });
    hub.onMeet = (id) => { if (hub.state.near?.id === id) openRef.current?.(); };
    hubRef.current = hub;
    window.__hub = hub;
    setReady(true);
    const poll = () => {
      setNear(hub.state.near);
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

  const [ready, setReady] = useState(false), openRef = useRef(null);
  const kit = useMemo(grunge, []);
  const [pick, setPick] = useState(0);
  const who = talk ? folkOf(townId, talk.id) : null, node = who ? scene(townId, who, talk, rpg) : null;
  const save = (s) => { saveRpg(s); setRpg(s); };

  const open = () => {
    const hub = hubRef.current, n = hub?.state.near;
    if (!n || hub.locked) return;
    play('pick'); hub.locked = true; setPick(0);
    const c = folkOf(townId, n.id); setTalk({ ...n, at: 'root', asked: [], line: rpg.met[n.id] ? c.again : c.hi });
    if (!rpg.met[n.id]) save({ ...rpg, met: { ...rpg.met, [n.id]: 1 } });
  };
  openRef.current = open;
  const close = () => { play('back'); hubRef.current.locked = false; setTalk(null); };
  const choose = (opt) => {
    if (!opt) return;
    if (opt.locked) { play('back'); return; }
    if (opt.end) { close(); return; }
    setPick(0);
    if (opt.buy) { const s = buyGear(rpg, opt.buy); if (!s) return; play('launch'); save(s); hubRef.current.gear(s.gear); return; }
    if (opt.vouch) { play('pick'); save({ ...rpg, vouch: { ...rpg.vouch, [townId]: 1 } }); } else play('move');
    if (opt.say) setTalk((t) => ({ ...t, at: 'root', asked: [...t.asked, opt.spend], line: opt.say }));
    else setTalk((t) => ({ ...t, at: opt.to }));
  };

  const keys = useRef(null); // one listener, always the latest state
  keys.current = (e) => {
    if (e.repeat || !hubRef.current) return;
    if (e.key === 'Escape') { if (talk) close(); else { play('back'); onExit(); } return; }
    if (!talk) { if (e.key.toLowerCase() === 'e' || (e.key === 'Enter' && !document.activeElement?.matches?.('button:focus-visible'))) open(); return; }
    const o = node.options, n = o.length;
    if (o[+e.key - 1]) choose(o[+e.key - 1]);
    else if (e.key === 'ArrowDown' || e.key === 's') { play('move'); setPick((pick + 1) % n); }
    else if (e.key === 'ArrowUp' || e.key === 'w') { play('move'); setPick((pick + n - 1) % n); }
    else if (e.key === 'Enter' && !document.activeElement?.matches?.('button:focus-visible')) { e.preventDefault(); choose(o[pick]); }
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  return (
    <div className={`mm wl town ${ready ? 'ready' : ''}`} style={kit.vars}>
      <div className="wl-view" ref={mountRef} />
      <div className="wl-grade" /><div className="mm-grain" />

      <header className="wl-sign">
        <button className="mm-back" onClick={(e) => { e.currentTarget.blur(); play('back'); onExit(); }} data-testid="town-exit"><i>‹</i> MAP</button>
        <h1 className="mm-title">{name}</h1><p>{subtitle}</p>
      </header>

      {!talk && near && <button className="wl-talk" onClick={(e) => { e.currentTarget.blur(); open(); }} data-testid="talk"><b>TALK TO {near.name}</b><span>{near.role}</span></button>}

      {talk && node && (
        <div className="wl-dlg">
          <div className="wl-who"><b>{talk.name}</b><span>{talk.role}</span></div>
          <p className="wl-says">{node.text}</p>
          {node.gear && <GearPlate id={node.gear} rpg={rpg} />}
          {node.options.map((o, i) => (
            <button key={o.label} className={`wl-opt ${o.locked ? 'locked' : ''} ${pick === i ? 'on' : ''}`} onPointerEnter={() => setPick(i)} onClick={(e) => { e.currentTarget.blur(); choose(o); }}><i>{i + 1}</i>{o.label}</button>
          ))}
        </div>
      )}

      <div className="mm-black" />{!ready && <div className="wl-load">RIDING INTO {name}</div>}
      {!talk && <footer className="mm-keys wl-keys"><span className="mm-key"><b>WASD</b>or click to walk</span><span className="mm-key"><b>E</b>Talk</span><span className="mm-key"><b>ESC</b>Map</span></footer>}
    </div>
  );
}
