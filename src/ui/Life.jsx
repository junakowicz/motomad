import React, { useEffect, useRef, useState } from 'react';
import { CARE, CREAM, WEAK, cannot, lifeOf, percent, use } from '../game/life.js';
import { GOODS } from '../game/goods.js';
import { ails, buyOne, freeHere, heal, healPrice, healerOf, onShelf } from '../game/healers.js';
import { waitingFor } from '../game/surgery.js';
import { loadArsenal } from '../game/weapons.js';
import { loadCareer } from '../game/career.js';
import { loadStyle } from '../game/style.js';
import { cap } from '../game/missions.js';
import { play } from './uiSound.js';
import './life.css';
import { rivets } from '../game/money.js';

// ---------------------------------------------------------------------------
// Everything about life that you can see between races: the bar on the map, the
// line on the loading card, in the garage and on the results, and one small
// panel (R, on the map and in a town) with the healer and the three things.
// ---------------------------------------------------------------------------
const CROSS = 'M24 8h16v16h16v16H40v16H24V40H8V24h16z';
const rides = (n) => (n === 1 ? 'one more ride' : `${n} more rides`);

// how much there is, and as stripes what the cream still brings
export function LifeBar({ s }) {
  const { at, cream } = lifeOf(s), more = Math.min(1 - at, cream * CREAM.each);
  return <i className={`life-bar ${at < WEAK ? 'low' : ''}`}><i style={{ width: `${at * 100}%` }} />{more > 0 && <em style={{ left: `${at * 100}%`, width: `${more * 100}%` }} />}</i>;
}
// on the map: a gauge you can press
export function LifeGauge({ s, onOpen }) {
  const { at } = lifeOf(s);
  return <button className={`wl-gauge life ${at < WEAK ? 'low' : ''}`} onClick={onOpen} aria-label={`Life ${percent(at)}%. Heal`} data-testid="life"><span>LIFE</span><b>{percent(at)}<small>%</small></b><LifeBar s={s} /></button>;
}
// the garage and the town: small, and only a colour when it is low
export function LifeChip({ s, onOpen }) {
  const { at } = lifeOf(s), inside = <><span>LIFE</span><b>{percent(at)}<small>%</small></b><LifeBar s={s} /></>, cls = `life-chip ${at < WEAK ? 'low' : ''}`;
  return onOpen ? <button className={cls} onClick={onOpen} aria-label={`Life ${percent(at)}%. Heal`} data-testid="life">{inside}</button> : <div className={cls} data-testid="life">{inside}</div>;
}
// the loading card. life: what goes into the race (goIn in life.js)
export const LifeNote = ({ life }) => <p className={`with ${life.share < WEAK ? 'life-low' : ''}`} data-testid="life-note">Your life: {percent(life.share)}%.{life.hold > 0 && ' The bandage is still on.'}{life.set > 0 && ' The filler paste is still setting, so your armour does not mend.'}</p>;
// the results: what the ride took, and what came back. n: comeOut's news
export function LifeNews({ n }) {
  const [was, left, now] = [n.was, n.left, n.now].map(percent), lost = was - left, low = n.now < WEAK;
  return (
    <span className={`life-news ${low ? 'low' : ''}`} data-testid="life-news">
      {n.wrecked ? `You had no life left. You were treated free of charge and have ${now}% now.` : lost > 0 ? `The ride cost you ${lost}% of your life.${now > left ? ` ${now - left}% came back, so you have ${now}%.` : ` You have ${now}%.`}` : now > was ? `Your life rose from ${was}% to ${now}%.` : `You have ${now}% of your life.`}
      {n.held && ' The bandage closed a bad wound and is used up.'}{low && !n.wrecked && ' See a healer before your next ride.'}
    </span>
  );
}
export const healLabel = (s, town) => (freeHere(s, town) ? 'free, because the town is yours' : `${rivets(healPrice(s, town))} for a full treatment`);

// The panel. Every row is one press; save(state) writes it down.
export function Patch({ s, save, onClose, town = s.location }) {
  const { at, cream, hold, set } = lifeOf(s), h = healerOf(town), cost = healPrice(s, town), full = !ails(s), short = s.scrap < cost, born = useRef(performance.now());
  const rows = [
    h && { id: 'healer', glyph: CROSS, name: h.name, text: full ? (waitingFor(s).length ? `${waitingFor(s)[0].name} needs an operation. Go into ${cap(town)} and talk to the healer.` : 'You have lost no life, so there is nothing to heal.') : at >= 1 ? 'You have lost no life, but your crew has. Healing them is free.' : freeHere(s, town) ? `Gives you back all of your life. It is free, because ${cap(town)} has your flag.` : `Gives you back all of your life at once, here in ${cap(town)}.`, act: full ? 'FULL' : cost ? rivets(cost, true) : 'FREE', no: full || short, why: !full && short ? `You have ${rivets(s.scrap)}.` : null, go: () => heal(s, town) },
    ...CARE.map((id) => { const g = GOODS[id], n = s.bag?.[id] || 0, row = { id, glyph: g.glyph, name: g.name, n, text: g.text }; if (n) { const no = cannot(s, id); return { ...row, act: 'USE', no: !!no, why: no, go: () => use(s, id) }; }
      const q = onShelf(s, id, town); return { ...row, act: q.n ? `BUY, ${rivets(q.cost, true)}` : 'NONE', no: !!q.why, why: q.why, buy: 1, go: () => buyOne(s, id, { arsenal: loadArsenal(), career: loadCareer(), style: loadStyle() }, town) }; }), // none in the bag: from the healer here, one press
  ].filter(Boolean);
  const first = Math.max(0, rows.findIndex((r) => !r.no)), [sel, setSel] = useState(first), keys = useRef(null);
  const go = (i) => { const r = rows[i]; if (!r || r.no) { play('back'); return; } const n = r.go(); if (!n) return; play(r.buy ? 'pick' : 'launch'); save(n); };
  keys.current = (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (e.repeat && !k.startsWith('Arrow')) return; if (performance.now() - born.current < 120) return;
    if (['ArrowDown', 's', 'ArrowRight'].includes(k)) { e.preventDefault(); play('move'); setSel((sel + 1) % rows.length); } else if (['ArrowUp', 'w', 'ArrowLeft'].includes(k)) { e.preventDefault(); play('move'); setSel((sel + rows.length - 1) % rows.length); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); go(sel); } else if (k === 'Escape' || k === 'Backspace' || k === 'r') { play('back'); onClose(); } else if (rows[+k - 1]) { setSel(+k - 1); go(+k - 1); }
  };
  useEffect(() => { const f = (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; e.stopImmediatePropagation(); keys.current(e); }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, []);
  const on = [cream > 0 && `The cream works for ${rides(cream)}.`, hold > 0 && 'The bandage is on, and it will close the next bad wound.', set > 0 && 'The filler paste sets during your next ride. Until then your armour does not mend.'].filter(Boolean);
  return (
    <div className="life-pane" onClick={(e) => { if (e.target === e.currentTarget) { play('back'); onClose(); } }} data-testid="patch">
      <section>
        <header className={at < WEAK ? 'low' : ''}><h2>LIFE {percent(at)}%</h2><LifeBar s={s} /><p>{on.length ? on.join(' ') : full ? 'You have all of your life.' : 'You start the next ride with this much life. A little comes back with every ride you finish.'}</p></header>
        {rows.map((r, i) => (
          <button key={r.id} className={`life-row ${sel === i ? 'on' : ''} ${r.no ? 'no' : ''} ${r.n === 0 ? 'none' : ''}`} aria-disabled={r.no} onPointerEnter={() => setSel(i)} onClick={(e) => { if (e.detail) e.currentTarget.blur(); setSel(i); go(i); }} data-testid={`use-${r.id}`}>
            <svg viewBox="0 0 64 64" aria-hidden="true"><path d={r.glyph} /></svg><span><b>{r.name}{r.n > 1 && <small>×{r.n}</small>}</b>{r.text}{r.why && <i> {r.why}</i>}</span><em>{r.act}</em>
          </button>
        ))}
        <footer><small>Every healer sells these three medicines.</small><button onClick={() => { play('back'); onClose(); }} data-testid="patch-close">CLOSE</button></footer>
      </section>
    </div>
  );
}
