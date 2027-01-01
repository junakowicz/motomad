import React, { useMemo, useRef } from 'react';
import { MW, MH, at, threads } from './wastelandMap.js';
import { SETTLEMENTS } from '../game/rpg.js';
import { joined, standing } from '../game/plotBeats.js';
import { flagArt } from './cap.js';
import { letter } from './paper.js';
import { useOnly } from './Letter.jsx';
import { play } from './uiSound.js';
import './ledger.css';

// A page about the main story: what people in the towns live through, how far
// the mycelium has grown, and what the next flag still takes. The map shows it
// every few rides and fights (plotBeats.js says when, and which).
const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(e); };

// the belt with everything that is ours on it. marks: the towns the page is about
export function Net({ rpg, sheet, marks = [], aim }) {
  const net = useMemo(() => joined(rpg), [rpg.flags]);
  return (
    <div className="pl-map" aria-hidden="true"><img src={sheet || undefined} alt="" draggable={false} />
      <svg viewBox={`0 0 ${MW} ${MH}`}>
        {net.map((r, i) => <path key={r.trackId} d={threads(r.trackId)} className="pl-net" style={{ '--i': i }} />)}
        {Object.keys(SETTLEMENTS).map((id) => { const [x, y] = at(id), ours = !!rpg.flags?.[id]; return <g key={id} transform={`translate(${x} ${y})`} className={`${ours ? 'ours' : ''} ${marks.includes(id) ? 'mark' : ''} ${aim === id ? 'aim' : ''}`}>{(marks.includes(id) || aim === id) && <circle r="4.6" className="ring" />}<circle r="1.7" className="dot" />{ours && <image href={flagArt()} x="-.8" y="-9.4" width="8.1" height="9.72" />}</g>; })}
      </svg>
    </div>
  );
}

const OK = 'M3 9.5 7.2 14 15 4.5', NO = 'M4.5 4.5 13.5 13.5M13.5 4.5 4.5 13.5';
export function Plot({ page, rpg, sheet, onClose, onPin }) {
  const born = useRef(performance.now()), st = useMemo(() => standing(rpg), [rpg]), pinned = st.town && rpg.goal === `flag:${st.town}`;
  useOnly((e) => { if (!['Enter', 'Escape', ' '].includes(e.key) || e.repeat || performance.now() - born.current < 500) return; if (e.key !== 'Escape' && document.activeElement?.matches?.('.pl button:focus-visible')) return; e.preventDefault(); onClose(); });
  return (
    <div className="lt pl" data-testid="plot" data-page={page.id} style={{ '--letter': letter() }} role="dialog" aria-modal="true" aria-label={page.title}>
      <div className="lt-desk">
        <figure><Net rpg={rpg} sheet={sheet} marks={page.towns} aim={st.town} />{rpg.founded > 0 && <figcaption data-testid="plot-net"><b>{st.flags}</b> of {st.all} towns <i /> <b>{st.roads}</b> {st.roads === 1 ? 'road' : 'roads'} joined</figcaption>}</figure>
        <article className="lt-sheet"><div>
          <small>{page.from}{page.role ? `, ${page.role}` : ''}</small><h2>{page.title}</h2>
          {page.text.map((t, i) => <p key={t}>{page.said ? `${i ? '' : '“'}${t}${i === page.text.length - 1 ? '”' : ''}` : t}</p>)}
          <section data-testid="plot-goal"><h3>{st.town ? `YOUR GOAL: A FLAG IN ${SETTLEMENTS[st.town].name}` : st.title || 'YOUR GOAL'}</h3><p>{st.head}</p>
            {st.list.length > 0 && <ul>{st.list.map((q) => <li key={q.name} className={q.ok ? 'ok' : ''}><svg viewBox="0 0 18 18" aria-label={q.ok ? 'done' : 'missing'}><path d={q.ok ? OK : NO} /></svg><b>{q.name}</b><span>{q.text}</span></li>)}</ul>}
            {st.pays && <p className="pays">{st.pays}</p>}</section>
        </div></article>
        <nav><button className="mm-start on" onClick={press(onClose)} data-testid="plot-close"><span>CONTINUE</span></button>{st.town && !pinned && <button className="lt-no" onClick={press(() => { play('pick'); onPin(st.town); })} data-testid="plot-pin">PIN {SETTLEMENTS[st.town].name} TO THE MAP</button>}</nav>
      </div>
    </div>
  );
}
