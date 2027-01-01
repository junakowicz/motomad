import React from 'react';
import { DEEDS } from '../game/gear.js';
import { PARTS, partsOf, partDeal } from '../game/parts.js';
import { gunModel } from '../game/weapons.js';
import { cap } from '../game/missions.js';
import { folk } from '../game/wares.js';
import { KEEPERS, roadJob } from '../game/keepers.js';
import { variantThumb } from './thumbs.js';
import { rivets } from '../game/money.js';

export { cap };
export const PartIcon = ({ id }) => <svg viewBox="0 0 64 64" aria-hidden="true"><path d={PARTS[id].glyph} /></svg>;
export const gunKind = (id) => `w:${gunModel(id)}`; // which model variantThumb should draw for a gun in the hand

// a gun without a model yet gets a stencil instead of taking the screen down with it
const STENCIL = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -8 48 40" fill="none" stroke="#a8763c" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"><path d="M3 9h11v5H3zM14 10.5h7M14 12.5h7M8 14v6M4 20h8M6 9V6h5v3"/></svg>')}`, dead = new Set();
export function gunPic(kind, lvl, angle = 0.9) { if (dead.has(kind)) return STENCIL; try { return variantThumb(kind, lvl, angle); } catch (e) { console.warn('no picture of', kind, e.message); dead.add(kind); return STENCIL; } }

// where it is and what they will want for it
export const whereIs = (id) => { const p = PARTS[id]; return `${cap(p.town)}, ${p.who ? cap(folk(p.who).name) : p.job ? 'for a contract on the board' : `${cap(KEEPERS[id]?.name || 'somebody')} guards it`}`; };
export function terms(id, rpg) {
  const p = PARTS[id], d = partDeal(id, rpg);
  if (d.own) return 'in your bag';
  if (p.seen) return d.open ? 'free to take' : roadJob(id) ? 'for a contract on the road' : 'for some work in the town';
  if (p.job) return 'the pay for a contract';
  if (p.trust) return d.open ? 'a gift' : 'only if the town trusts you';
  if (d.left) return `${d.left} more ${d.left === 1 ? DEEDS[p.deed[0]].replace(/s\b/, '') : DEEDS[p.deed[0]]}${d.cost ? `, or ${rivets(d.cost)}` : ''}`;
  return d.cost ? rivets(d.cost) : d.fuel ? `${d.fuel} fuel` : 'earned';
}

// the parts one machine or gun needs, ticked off
export function PartRows({ item, rpg, deal = false }) {
  return (
    <ul className="wl-need">
      {partsOf(item).map((id) => { const got = !!rpg.parts?.[id]; return <li key={id} className={got ? 'got' : ''}><PartIcon id={id} /><b>{PARTS[id].name}</b><small>{got ? 'in your bag' : whereIs(id)}{deal && !got && <u>{terms(id, rpg)}</u>}</small></li>; })}
    </ul>
  );
}
