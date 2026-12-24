import React, { useEffect, useRef } from 'react';
import { SETTLEMENTS } from '../game/rpg.js';
import { DEEDS } from '../game/gear.js';
import { PARTS, partsOf, partDeal } from '../game/parts.js';
import { wares, folk } from '../game/wares.js';
import { play } from './uiSound.js';

// EMBER FLAT -> Ember Flat, for the middle of a sentence; town ids work too
export const cap = (t) => (SETTLEMENTS[t]?.name || t).toLowerCase().replace(/(^|[ -])\p{L}/gu, (c) => c.toUpperCase());
export const PartIcon = ({ id }) => <svg viewBox="0 0 64 64" aria-hidden="true"><path d={PARTS[id].glyph} /></svg>;

// where it is and what they will want for it
export const whereIs = (id) => { const p = PARTS[id]; return `${cap(p.town)}, ${p.who ? cap(folk(p.who).name) : 'lying about'}`; };
export function terms(id, rpg) {
  const p = PARTS[id], d = partDeal(id, rpg);
  if (d.own) return 'in your bag';
  if (p.seen) return 'free, if you find it';
  if (p.trust) return d.open ? 'a gift' : 'only for friends of the town';
  if (d.left) return `${d.left} more ${d.left === 1 ? DEEDS[p.deed[0]].replace(/s\b/, '') : DEEDS[p.deed[0]]}${d.cost ? `, or ${d.cost} scrap` : ''}`;
  return d.cost ? `${d.cost} scrap` : d.fuel ? `${d.fuel} fuel` : 'earned';
}

// the parts one machine or gun needs, ticked off
export function PartRows({ item, rpg, deal = false }) {
  return (
    <ul className="wl-need">
      {partsOf(item).map((id) => { const got = !!rpg.parts?.[id]; return <li key={id} className={got ? 'got' : ''}><PartIcon id={id} /><b>{PARTS[id].name}</b><small>{got ? 'in your bag' : whereIs(id)}{deal && !got && <u>{terms(id, rpg)}</u>}</small></li>; })}
    </ul>
  );
}

// everything you have been asked to find, over the map
export function PartsList({ rpg, onClose }) {
  const all = wares(rpg), open = all.filter((w) => w.known && !w.own).sort((a, b) => a.left - b.left || a.price - b.price), box = useRef(null);
  const loose = Object.keys(PARTS).filter((id) => rpg.parts?.[id] && !all.find((w) => w.id === PARTS[id].for).known);
  const dark = all.filter((w) => !w.known && !w.own), n = (k) => dark.filter((w) => w.kind === k).length, some = (c, word) => (c ? `${c} ${word}${c > 1 ? 's' : ''}` : '');
  useEffect(() => { // while it is up, no key reaches the map underneath
    const f = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return; e.stopImmediatePropagation();
      if (['Escape', 'Enter', 'Backspace'].includes(e.key) || e.key.toLowerCase() === 'p') { e.preventDefault(); if (!e.repeat) { play('back'); onClose(); } } else if (e.key === 'ArrowDown' || e.key === 's') box.current?.scrollBy({ top: 90 }); else if (e.key === 'ArrowUp' || e.key === 'w') box.current?.scrollBy({ top: -90 });
    };
    window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true);
  }, [onClose]);
  return (
    <div className="wl-list" onClick={(e) => { if (e.target === e.currentTarget) { play('back'); onClose(); } }} data-testid="parts-list">
      <div className="wl-list-in">
        <header><h2>PARTS LIST</h2><button className="mm-back" onClick={() => { play('back'); onClose(); }} data-testid="parts-close"><i>‹</i> MAP</button></header>
        <div className="wl-list-rows" ref={box}>
          {open.map((w) => (
            <section key={w.id} className={w.left ? '' : 'ready'} data-testid={`want-${w.id}`}>
              <div><b>{w.name}</b><small>{w.kind === 'bike' ? 'Bike' : 'Gun for the bike'} from {cap(w.who.name)}, {cap(w.town)}</small></div>
              <em>{w.price}<small> scrap</small></em>
              {w.parts.length ? <PartRows item={w.id} rpg={rpg} deal /> : <p>Ready made. No parts needed.</p>}
              {w.parts.length > 0 && !w.left && <p>You have everything. Go and get it built.</p>}
            </section>
          ))}
          {!open.length && <p className="wl-list-none">{dark.length ? 'Nobody has asked you for anything yet. The people who sell bikes and guns tell you what they need, so go into towns and talk.' : 'You own everything anybody out here can build.'}</p>}
        </div>
        {loose.length > 0 && <p className="wl-list-foot">In your bag, and nobody has asked for it yet: {loose.map((id) => PARTS[id].name).join(', ')}</p>}
        {dark.length > 0 && <p className="wl-list-foot">Still out there: {[some(n('bike'), 'bike'), some(n('gun'), 'gun')].filter(Boolean).join(' and ')} whose sellers you have not met.</p>}
      </div>
    </div>
  );
}
