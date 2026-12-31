import React, { useEffect, useReducer, useRef, useState } from 'react';
import { CRIES, voiceOf } from '../game/net/voice.js';
import { readCard } from '../game/net/card.js';
import { grunge } from './grunge.js';
import { play } from './uiSound.js';
import { isTouchDevice } from './TouchControls.jsx';
import './chatter.css';

const STAY = 5000, OPEN = 5000, HINT = 12000, LINES = 4;
const WHY = { denied: 'The browser does not allow the microphone. Allow it next to the address, and then try again.', none: 'There is no microphone.', page: 'Voice works only on the website, not at this address.' };
const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable;

// The keys at the bottom left of a page, with whatever else belongs next to them
export const Legend = ({ keys = [], children }) => (
  <footer className="chat-legend" style={grunge().vars}>{keys.map(([k, does]) => <span key={k} className="mm-key nav"><b>{k}</b>{does}</span>)}{children}</footer>
);

// What riders in one room say to each other, in the lobby, on the road and after
// it. V held down talks, Q and a number says something ready. gameRef: on the
// road. keys: what else the page's legend says, so that it is all in one place
export default function Chatter({ link, gameRef = null, keys = [] }) {
  const voice = voiceOf(link), [, draw] = useReducer((n) => n + 1, 0), [lines, setLines] = useState([]), [open, setOpen] = useState(false), [road, setRoad] = useState(!!gameRef), [hint, setHint] = useState(true), [need, setNeed] = useState(0), isOpen = useRef(false), riding = useRef(road), n = useRef(0), touch = isTouchDevice();
  isOpen.current = open; riding.current = road;
  const name = (id) => { const r = link.rider(id); return (r && readCard(r.card)?.name) || 'SOMEBODY'; };
  const say = (i) => { if (voice.cry(i)) play('pick'); setOpen(false); };

  useEffect(() => { const t = setTimeout(() => setHint(false), HINT); return () => clearTimeout(t); }, []);
  useEffect(() => {
    const timers = new Set(), off = [link.on('room', draw), link.on('state', draw), voice.on((cry) => {
      if (cry) { const k = ++n.current; setLines((l) => [...l, { k, who: cry.from === link.id ? 'YOU' : name(cry.from), text: CRIES[cry.i], me: cry.from === link.id }].slice(-LINES)); if (cry.from !== link.id) play('move'); const t = setTimeout(() => { timers.delete(t); setLines((l) => l.filter((q) => q.k !== k)); }, STAY); timers.add(t); }
      gameRef?.current?.audio?.room?.hold(voice.talking.size > 0); draw();
    })];
    const eat = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const down = (e) => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase();
      if (isOpen.current && /^[1-9]$/.test(k)) { eat(e); if (!e.repeat && CRIES[k - 1]) say(k - 1); return; } // while the list is open the numbers are not guns
      if (isOpen.current && k === 'escape') { eat(e); setOpen(false); return; }
      if (e.repeat) return; if (k === 'q') setOpen((o) => !o); else if (k === 'v') { if (voice.mic) voice.talk(true); else if (riding.current) setNeed(Date.now()); else voice.open(); } // on the road the browser's question would cost you the race
    };
    const up = (e) => { if (e.key.toLowerCase() === 'v') voice.talk(false); }, stop = () => voice.talk(false);
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true); window.addEventListener('blur', stop); document.addEventListener('visibilitychange', stop);
    const iv = gameRef && setInterval(() => setRoad(!gameRef.current?.hud.finished), 400);
    return () => { off.forEach((f) => f()); timers.forEach(clearTimeout); clearInterval(iv); stop(); window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); window.removeEventListener('blur', stop); document.removeEventListener('visibilitychange', stop); };
  }, [link, voice, gameRef]);
  useEffect(() => { if (!open) return; const t = setTimeout(() => setOpen(false), OPEN); return () => clearTimeout(t); }, [open]);

  useEffect(() => { if (!need) return; const t = setTimeout(() => setNeed(0), 3500); return () => clearTimeout(t); }, [need]);

  if (link.state !== 'on' || link.riders.length < 2) return !touch && keys.length ? <Legend keys={keys} /> : null; // nobody to talk to
  const on = voice.state === 'on', loud = [...voice.talking].filter((id) => link.rider(id)), cut = on ? voice.cut.map(name) : [], hold = { onPointerDown: (e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); voice.talk(true); }, onPointerUp: () => voice.talk(false), onPointerCancel: () => voice.talk(false), onContextMenu: (e) => e.preventDefault() };
  const quiet = (f) => (e) => { e.currentTarget.blur(); f(); };
  const list = open && <div className="chat-say" data-testid="chat-say">{CRIES.map((c, i) => <button key={c} onClick={quiet(() => say(i))}><b>{i + 1}</b>{c}</button>)}</div>, no = WHY[voice.state];
  return (<>
    <div className={`chat ${road ? 'road' : 'page'} ${touch ? 'touch' : ''}`} style={grunge().vars} data-testid="chat" data-voice={voice.state}>
      <div className="chat-feed" role="log">
        {lines.map((l) => <p key={l.k} className={l.me ? 'me' : ''}><b>{l.who}</b> {l.text}</p>)}
        {loud.map((id) => <p key={`t${id}`} className="loud" data-testid="talker"><i /><b>{name(id)}</b> TALKING</p>)}
        {voice.speaking && <p className="loud me"><i /><b>YOU</b> TALKING</p>}
        {no && (road ? hint : touch) && <p className="no">{no}</p>}
        {cut.length > 0 && (!road || hint) && <p className="no">There is no direct connection to {cut.join(', ')}, so you cannot hear each other.</p>}
        {need > 0 && !on && <p className="how">Your voice is off. You can turn it on in the lobby.</p>}
      </div>
      {(road || touch) && list}
      {touch && <div className="chat-do">
        <button onClick={quiet(() => setOpen(!open))} data-testid="chat-open">SAY</button>
        {on ? <button className={voice.speaking ? 'hot' : ''} {...hold} data-testid="chat-talk">TALK</button> : !road && <button onClick={quiet(() => voice.open())} disabled={voice.state === 'asking'} data-testid="chat-voice">{voice.state === 'asking' ? 'ALLOW IT' : 'TURN ON VOICE'}</button>}
        {on && !road && <button onClick={quiet(() => voice.shut())} data-testid="chat-off">OFF</button>}
      </div>}
    </div>
    {!touch && (road
      ? <div className="chat-keys" data-testid="chat-keys"><span className="mm-key"><b>Q</b>Send a message</span>{on && <span className={`mm-key ${voice.speaking ? 'hot' : ''}`}><b>V</b>Hold to talk</span>}</div>
      : <Legend keys={keys}>
        <span className="chat-q">{list}<button className="mm-key" onClick={quiet(() => setOpen(!open))} data-testid="chat-open"><b>Q</b>Send a message</button></span>
        {on ? <><button className={`mm-key ${voice.speaking ? 'hot' : ''}`} {...hold} data-testid="chat-talk"><b>V</b>Hold to talk</button><button className="mm-key off" onClick={quiet(() => voice.shut())} data-testid="chat-off">Turn off voice</button></>
          : <button className="mm-key" onClick={quiet(() => voice.open())} disabled={voice.state === 'asking'} data-testid="chat-voice"><b>V</b>{voice.state === 'asking' ? 'Allow the microphone' : 'Turn on voice'}</button>}
        {no && <span className="no">{no}</span>}
      </Legend>)}
  </>);
}
