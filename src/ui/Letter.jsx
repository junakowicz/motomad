import React, { useEffect, useRef, useState } from 'react';
import { LETTER } from '../game/southTalk.js';
import { MW, MH, at, ROUTES, threads } from './wastelandMap.js';
import { SETTLEMENTS } from '../game/rpg.js';
import { flagArt } from './cap.js';
import { letter, jarArt } from './paper.js';
import { TOP_RANK } from '../game/siege.js';
import { play } from './uiSound.js';
import './ledger.css';

// Two things that are read once: MOTHER VEIL's letter, which starts the
// faction, and the last page, when every town flies the flag.
const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(e); };
export function useOnly(handler) { // no key reaches the map while one of them is up
  const f = useRef(null); f.current = handler;
  useEffect(() => { const on = (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; e.stopImmediatePropagation(); f.current(e); }; window.addEventListener('keydown', on, true); return () => window.removeEventListener('keydown', on, true); }, []);
}

export const Envelope = ({ onClick, side }) => (
  <button className={`lt-env ${side}`} onClick={onClick} data-testid="envelope" aria-label="Open the letter"><svg viewBox="0 0 60 42" aria-hidden="true"><path d="M2 3 58 1 59 39 3 41z" className="p" /><path d="M2 3 31 25 58 1M3 41 23 20M59 39 38 19" /><circle cx="31" cy="24" r="5.5" /></svg><span>A LETTER</span></button>
);

export function Letter({ onAnswer }) {
  const [sel, setSel] = useState(0), born = useRef(performance.now()), box = useRef(null);
  useOnly((e) => {
    if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) { play('move'); setSel(1 - sel); } else if (['ArrowUp', 'ArrowDown', 'w', 's'].includes(e.key)) { e.preventDefault(); box.current?.scrollBy({ top: e.key === 'ArrowUp' || e.key === 'w' ? -80 : 80 }); }
    else if (e.key === 'Enter' && !e.repeat && performance.now() - born.current > 500) { if (document.activeElement?.matches?.('.lt button:focus-visible')) return; e.preventDefault(); onAnswer(sel === 0); } else if (e.key === 'Escape') onAnswer(false); // half a second, so a held key does not answer it
  });
  return (
    <div className="lt" data-testid="letter" style={{ '--letter': letter() }}>
      <div className="lt-desk">
        <img className="lt-jar" src={jarArt()} alt="A jar with a small brown mushroom in it" draggable={false} />
        <article className="lt-sheet"><div ref={box}><small>{LETTER.from}</small><h2>{LETTER.title}</h2>{LETTER.text.map((t) => <p key={t}>{t}</p>)}<p className="sign">{LETTER.sign}</p></div></article>
        <nav><button className={`mm-start ${sel === 0 ? 'on' : ''}`} onPointerEnter={() => setSel(0)} onClick={press(() => onAnswer(true))} data-testid="letter-yes"><span>{LETTER.yes}</span></button><button className={`lt-no ${sel === 1 ? 'on' : ''}`} onPointerEnter={() => setSel(1)} onClick={press(() => onAnswer(false))} data-testid="letter-no">{LETTER.no}</button></nav>
      </div>
    </div>
  );
}

const LAST = [
  'Every one of the nineteen towns has a mettacap next to the fire now, and the mycelium joins them under the roads. When one town is hungry or ill, the others notice it the same evening and send what they have.',
  'Version Nine had wanted a hard time, so that people would need each other and the land again. In some towns they say that it saved us. Others read out the names of those who died in the first winter.',
  'The machines have their voices back, and the mycelium has grown into some of them. They notice what it notices, and they help when somebody asks. This is the great next attempt: what people made goes back into what lives. In Mothercap they say that the two were never apart.',
  'Food and medicine still have to be carried along bad roads, and you like the work.',
];
export function Ending({ sheet, onClose }) {
  const born = useRef(performance.now());
  useOnly((e) => { if (['Enter', 'Escape', ' '].includes(e.key) && !e.repeat && performance.now() - born.current > 900) { e.preventDefault(); onClose(); } });
  return (
    <div className="lt end" data-testid="ending" style={{ '--letter': letter() }}>
      <div className="end-map"><img src={sheet || undefined} alt="" draggable={false} /><i />
        <svg viewBox={`0 0 ${MW} ${MH}`} aria-hidden="true">{Object.entries(ROUTES).map(([id, r], i) => <path key={id} d={r.d} pathLength="100" style={{ '--i': i }} />)}{Object.keys(ROUTES).map((id, i) => <path key={`n${id}`} d={threads(id)} className="net" style={{ '--i': i }} />)}{Object.keys(SETTLEMENTS).map((id, i) => { const [x, y] = at(id); return <g key={id} transform={`translate(${x} ${y})`}><g style={{ '--i': i }}><circle r="1.6" /><image href={flagArt()} x="-.8" y="-9.4" width="8.1" height="9.72" /></g></g>; })}</svg>
      </div>
      <article className="end-text"><small>THE WHOLE ASH BELT IS YOURS</small><h2>A FLAG IN EVERY TOWN</h2>{LAST.map((t) => <p key={t}>{t}</p>)}<p className="end-gift" data-testid="end-gift"><b>They call you {TOP_RANK} now.</b> In the garage, under PAINT, there is now gold paint for your bike. From time to time a gang will attack one of your towns, so keep an eye on the map.</p><button className="mm-start" onClick={press(onClose)} data-testid="ending-close"><span>CONTINUE RIDING</span></button></article>
    </div>
  );
}
