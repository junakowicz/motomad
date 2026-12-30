import React, { useEffect, useRef, useState } from 'react';
import { LifeNews } from './Life.jsx';
import { Strip, Marks } from './Waybill.jsx';
import { formatTime } from '../game/Game.js';
import { things } from '../game/haulTalk.js';
import { percent } from '../game/life.js';
import { play } from './uiSound.js';
import { grunge } from './grunge.js';
import './menu.css';
import './race.css';
import './arena.css';
import './wasteland.css';
import './road.css';
import './haul.css';

// ---------------------------------------------------------------------------
// The one screen between two roads: what just happened, how everybody is, what comes
// next, and what you can do about it. v: page() in haulRun.js. over: it lies on top of
// the race or the fight that has just ended. Keys: up, down and Enter, or a number.
// QUIT asks once more, because it can't be taken back.
// ---------------------------------------------------------------------------
export default function HaulScreen({ v, s, over = false, onPick, onOut = null, trial = null }) {
  const { said, over: end } = v, [sure, setSure] = useState(false), title = end ? end.title : said?.title || v.title || v.name;
  const items = end ? [...(trial?.out ? [] : v.opts), ...(trial?.out || [])] : sure ? [{ key: 'stay', label: 'NO, GO ON', line: '' }, { key: 'quit', kind: 'quit', label: 'YES, GIVE UP', line: 'THE JOB FAILS, AND YOU GET NOTHING MORE FOR IT' }] : [...v.opts, ...(trial?.out || [])];
  const press = (o) => { if (o.go) { o.go(); return; } if (o.locked) { play('back'); return; } if (o.key === 'stay') { play('back'); setSure(false); return; } if (o.key === 'quit' && !sure) { play('move'); setSure(true); return; } onPick(o.key); };
  const now = !end && (v.text || v.goal || (said?.title && v.title));
  return (
    <div className={`mm rr road haul ${over ? 'over' : ''}`} style={grunge().vars} data-stops-keys="1" data-testid={end ? `haul-${end.how}` : `haul-${v.kind}`} data-left={v.left}>
      <div className="rr-left">
        <div className="hl-top"><div className="mm-tag">{v.tag}</div><Marks left={v.left} /></div>
        <h2 className={`mm-title ${end ? (end.good ? '' : 'bad') : said && ['lost', 'wreck'].includes(said.how) ? 'bad' : ''}`}>{title}</h2>
        {said?.text && !sure && <p className="a-line" data-testid="haul-said">{said.text}</p>}{end && <p className="a-line" data-testid="haul-end">{end.text}</p>}
        {!sure && (said?.lines.length > 0 || end?.got.length > 0) && <ul className="road-facts" data-testid="haul-facts">{[...(said?.lines || []), ...(end?.got || [])].map(([k, t], i) => <li key={i} className={k}>{t}</li>)}</ul>}
        {!sure && !end && said?.life?.was !== undefined && <LifeNews n={said.life} />}
        {now && !sure && <section className="hl-now" data-testid="haul-now">{said?.title && v.title && <h3>{v.title}</h3>}{v.text && <p>{v.text}</p>}{v.goal && <p className="goal">{v.goal}</p>}{v.F && <p className="odds"><b>{v.F.stands}.</b> {v.F.facts.join(' ')}</p>}</section>}
        {sure && <p className="a-line">If you give up now, the job has failed. You keep what the roads have brought you so far, and nothing else.</p>}
        <Opts key={`${sure}-${items.length}`} items={items} onPick={press} onEsc={end ? null : sure ? () => setSure(false) : onOut} />
        {!end && !sure && onOut && <button className="hl-later" onClick={onOut} data-testid="haul-menu">TO THE MENU. The job waits, and goes on from this page. <kbd>Esc</kbd></button>}
      </div>
      <div className="rr-right"><div className="hl-bill">
        <header><b>{v.name}</b><span>{v.n} OF {v.legs} DONE</span></header>
        <Strip v={v} />
        <ul className="hl-who" data-testid="haul-who">{v.people.map((p) => <li key={p.kind + p.name} className={`${p.kind} ${p.v < 0.45 ? 'low' : ''}`}><b>{p.name}</b><i><s style={{ width: `${percent(p.v)}%` }} /></i><span>{p.op ? 'OUT' : p.out ? 'HURT' : `${percent(p.v)}%`}</span></li>)}
          {v.load && <li className={`load ${v.load.n < v.load.of * 0.65 ? 'low' : ''}`} data-testid="haul-load"><b>{things(v.load.good, 9).toUpperCase()}</b><i><s style={{ width: `${(100 * v.load.n) / v.load.of}%` }} /><u style={{ left: `${v.load.least * 100}%` }} /></i><span>{v.load.n} of {v.load.of}</span></li>}
          {v.clock != null && <li className={`clock ${v.clock < 45 ? 'low' : ''}`} data-testid="haul-clock"><b>TIME LEFT</b><i /><span>{formatTime(v.clock).replace(/\.\d+$/, '')}</span></li>}</ul>
        {v.table && <table className="hl-table"><tbody>{v.table.map((r, i) => <tr key={r.name} className={r.me ? 'me' : ''}><td>{i + 1}</td><td>{r.name}</td><td>{r.pts}</td></tr>)}</tbody></table>}
      </div></div>
    </div>
  );
}

// the first moment does not count, you may still be leaning on the throttle
export function Opts({ items, onPick, onEsc = null }) {
  const [sel, setSel] = useState(0), born = useRef(performance.now()), keys = useRef(null), box = useRef(null), hit = (o) => { if (o && performance.now() - born.current > 500) onPick(o); };
  keys.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const d = { ArrowUp: -1, w: -1, W: -1, ArrowDown: 1, s: 1, S: 1 }[e.key];
    if (d) { e.preventDefault(); if (e.repeat) return; play('move'); setSel((sel + d + items.length) % items.length); } else if (e.repeat) return; else if (e.key === 'Escape') onEsc?.(); else if (e.key === 'Enter') { e.preventDefault(); hit(items[sel]); } else if (items[+e.key - 1]) { setSel(+e.key - 1); hit(items[+e.key - 1]); }
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  useEffect(() => { box.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, [sel]);
  return <nav className="rr-list road-list" ref={box}>{items.map((o, i) => (
    <button key={o.key || o.name} className={`mm-item${o.under ? ' under' : ''} ${sel === i ? 'on' : ''} ${o.locked ? 'locked' : ''} ${o.kind || ''}`} aria-disabled={o.locked || undefined} style={{ '--i': i }} data-testid={o.test || `haul-do-${o.key}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse' && sel !== i) { setSel(i); play('move'); } }} onFocus={() => setSel(i)} onClick={(e) => { e.currentTarget.blur(); onPick(o); }}>
      <span className="mm-name">{o.label || o.name}</span>{o.line && <span className="mm-line">{o.line}</span>}
    </button>))}</nav>;
}
