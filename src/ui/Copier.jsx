import React, { useEffect, useMemo, useRef, useState } from 'react';
import { COPIER, copies, inWords, makeCopy } from '../game/copy.js';
import { RECRUITS } from '../game/faction.js';
import { UNIQUES } from '../game/weapons.js';
import { both } from '../game/missions.js';
import { cap, gunKind, gunPic } from './Parts.jsx';
import { play } from './uiSound.js';
import './barter.css';
import './copier.css';

// The copy machine in Tomorrow (copy.js). What you point at stands in the machine
// itself (worlds/copier.js), so the panel leaves that part of the picture free: a
// list of what you own, what another one costs, and one button.
//   hub: the town. onMade({ rpg, career, arsenal, … }): paid and saved. onLend: the crew page
const BIKE = 'M25 44a11 11 0 1 1-22 0 11 11 0 1 1 22 0M61 44a11 11 0 1 1-22 0 11 11 0 1 1 22 0M14 44l10-18h18l8 18M24 26l10 18h16M42 26l-4-10h8M18 22h12';
const Pic = ({ r }) => (r.kind === 'bike' ? <svg viewBox="0 0 64 64" aria-hidden="true"><path d={BIKE} /></svg> : <img src={gunPic(r.kind === 'auto' ? `a:${r.id}` : gunKind(r.id), UNIQUES[r.id] ? 3 : r.lvl, 0.9)} alt="" draggable={false} />);
const SECS = { bike: 'MACHINES', gun: 'GUNS FOR THE HAND', auto: 'GUNS FOR THE BIKE' }, nameOf = (r) => `${r.name}${r.kind !== 'bike' && !UNIQUES[r.id] ? ` MK${r.lvl}` : ''}`, unit = (r) => (r.points ? 'PTS' : 'scrap');
// who has them now, in a sentence
function whose(r) {
  const riders = r.crew.map((id) => cap(RECRUITS[id].name)), spare = r.free ? (r.n === 1 ? 'Nobody is using it.' : r.free === r.n ? 'Nobody is using them.' : `${cap(inWords(r.free))} ${r.free > 1 ? 'are' : 'is'} spare.`) : '';
  return [`You have ${inWords(r.n)}.`, r.you && riders.length ? `You use one, ${both(riders)} ${riders.length > 1 ? 'have the others' : 'has another'}.` : r.you ? (r.n > 1 ? 'You use one.' : 'You use it.') : riders.length ? `${both(riders)} ${riders.length > 1 ? 'have one each' : r.n > 1 ? 'has one' : 'has it'}.` : '', spare].filter(Boolean).join(' ');
}

export default function Copier({ hub, rpg, ctx, onMade, onLend, onClose }) {
  const rows = useMemo(() => copies(rpg, ctx), [rpg, ctx]), [key, setKey] = useState(() => rows.find((r) => !r.lock)?.key || rows[0]?.key), [busy, setBusy] = useState(false), [made, setMade] = useState(null), box = useRef(null);
  const at = Math.max(0, rows.findIndex((r) => r.key === key)), row = rows[at], purse = row?.points ? ctx.career.points : rpg.scrap, short = row && !row.lock ? Math.max(0, row.cost - purse) : 0, off = !row || !!row.lock || short > 0;

  // the machine has the rest of the picture: beside the panel, or above it on a phone held up
  useEffect(() => {
    const frame = () => { const b = box.current, W = window.innerWidth, H = window.innerHeight; if (b) hub.copier.look(b.offsetWidth > W * 0.8 ? [0.02, 0.02, 0.98, Math.max(0.2, b.offsetTop / H - 0.05)] : [0.01, H > 520 ? 0.17 : 0.03, b.offsetLeft / W - 0.01, 0.99], W / H); }; // 520: a town this tall still shows its name in the corner
    frame(); window.addEventListener('resize', frame); return () => { window.removeEventListener('resize', frame); hub.copier.close(); };
  }, [hub]);
  useEffect(() => { if (busy) return; const t = setTimeout(() => hub.copier.show(row), 90); return () => clearTimeout(t); }, [key, busy]);
  useEffect(() => { box.current?.querySelector('[data-on]')?.scrollIntoView({ block: 'nearest' }); }, [key]);

  const see = (k) => { if (k === key) return; play('move'); setKey(k); setMade(null); }, step = (d) => { const r = rows[at + d]; if (r) see(r.key); };
  const copy = () => {
    if (busy) return; const r = off ? null : makeCopy(key, rpg); if (!r) { play('back'); return; }
    play('launch'); setBusy(true); setMade(null); hub.copier.run(row, () => { play('pick'); setBusy(false); setMade(key); }); onMade(r);
  };
  const keys = useRef(null);
  keys.current = (e) => {
    const k = { ArrowUp: 'u', w: 'u', ArrowLeft: 'u', a: 'u', ArrowDown: 'd', s: 'd', ArrowRight: 'd', d: 'd', Enter: 'ok', ' ': 'ok', l: 'lend', Escape: 'esc', Backspace: 'esc' }[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k || e.metaKey || e.ctrlKey || e.altKey) return;
    if (k === 'ok' && document.activeElement?.matches?.('.cp button:focus-visible')) return; e.preventDefault(); if (k === 'u' || k === 'd') step(k === 'u' ? -1 : 1); else if (e.repeat) return; else if (k === 'ok') copy(); else if (k === 'lend' && rpg.crew.length) onLend(); else if (k === 'esc') onClose();
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(); };

  let sec = null; const said = busy ? 'READING.' : made ? `DONE. NOW YOU HAVE ${inWords(row.n).toUpperCase()}.` : row?.lock ? 'NO.' : 'READY.'; // it has very little to say
  return (
    <div className="cp" ref={box} data-testid="copier">
      <div className="bt-who"><b>{COPIER.name}</b><span>{COPIER.role}</span></div>
      <p className={`cp-said ${busy ? 'busy' : made ? 'done' : ''}`} key={said} data-testid="cp-said" aria-live="polite">{said}</p>
      <div className="cp-list">
        {rows.map((r) => { const head = r.kind !== sec && (sec = r.kind), on = r.key === key; return (
          <React.Fragment key={r.key}>{head && <h4>{SECS[r.kind]}</h4>}
            <button className={`bt-row ${on ? 'on' : ''} ${r.lock ? 'lock' : ''}`} data-testid={`cp-${r.key}`} data-on={on || undefined} disabled={busy} onClick={press(() => see(r.key))}><i><Pic r={r} /></i><b>{nameOf(r)}</b>{r.n > 1 ? <u>×{r.n}</u> : <u />}<em>{r.lock || <>{r.cost}<small> {unit(r)}</small></>}</em></button>
          </React.Fragment>); })}
      </div>
      {row && <div className={`cp-what ${row.lock ? 'lock' : ''}`} data-testid="cp-what"><b>{nameOf(row)}</b><p data-testid="cp-whose">{whose(row)}</p>
        <p className="small">{row.lock ? row.why : row.kind === 'bike' ? 'The copy is as it came from the factory. Engine, tyres and brakes that you paid for stay on yours.' : `${row.lvl > 1 ? `The copy is MK${row.lvl}, the same as yours. ` : ''}Making them better later costs the price once for each one.`}</p></div>}
      <div className="cp-acts">
        <button className={`go ${off || busy ? 'off' : ''}`} onClick={press(copy)} aria-disabled={off || busy} data-testid="cp-copy"><b>{busy ? 'MAKING IT' : 'MAKE A COPY'}</b><span>{!row || row.lock ? 'not of this one' : short ? `${row.cost} ${unit(row)}, and you have ${purse}` : `${row.cost} of your ${purse} ${unit(row)}`}</span></button>
        {rpg.crew.length > 0 && <button className={made ? 'hot' : ''} onClick={press(onLend)} data-testid="cp-lend">LEND TO THE CREW</button>}
        <button onClick={press(onClose)} data-testid="cp-leave">LEAVE</button>
      </div>
      <footer className="bt-keys"><span><b>↑↓</b>Look</span><span><b>ENTER</b>Make a copy</span>{rpg.crew.length > 0 && <span><b>L</b>Lend</span>}<span><b>ESC</b>Leave</span></footer>
    </div>
  );
}
