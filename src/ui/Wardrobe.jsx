import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SECTIONS, STATS, dressed, inSlot, item, known, onNow, owns, putOn, statLines, takeOff, wearMods } from '../game/rack.js';
import { BODY } from '../game/physique.js';
import { TOWNSFOLK } from '../game/townTalk.js';
import { RECRUITS, dressRider, lineup } from '../game/faction.js';
import { castOf } from '../game/crewRide.js';
import { fits } from '../game/wear.js';
import { SUITS } from '../game/suits.js';
import { loadStyle, playerLook, saveStyle } from '../game/style.js';
import { cap } from './Parts.jsx';
import { play } from './uiSound.js';
import './wardrobe.css';
import { rivets } from '../game/money.js';

// The clothes page of the garage: what you have on, what it does for you, and what you could have.
const hexed = (n) => '#' + n.toString(16).padStart(6, '0');
const GLYPH = { suit: 'M22 6 8 14v14h8v30h32V28h8V14L42 6c-3 6-17 6-20 0zM32 14v44M16 40h32', helmet: 'M8 38a24 24 0 0 1 48 0v14H34l-4-8H8zM30 30h26v10H34z', lid: 'M10 50a22 22 0 0 1 44 0zM18 30l-4-20 12 14 6-20 6 20 12-14-4 20', face: 'M12 14h40v20L32 56 12 34zM18 24h10M36 24h10M26 42h12', shoulders: 'M4 40c0-14 8-22 18-22l4 8-6 14zM60 40c0-14-8-22-18-22l-4 8 6 14z', back: 'M14 10h36l6 46-10-6-7 6-7-6-7 6-7-6-10 6z', neck: 'M12 12c6 14 34 14 40 0v12c-6 14-34 14-40 0zM40 30l8 28H36l-4-24', belt: 'M4 24h56v12H4zM26 20h12v20H26zM10 36v16h10V36M44 36v12h10V36' };
export const WearGlyph = ({ slot }) => <svg viewBox="0 0 64 64" aria-hidden="true"><path d={GLYPH[slot]} /></svg>;
const sellers = (q) => q.towns.slice(0, 2).map((t) => `${cap(TOWNSFOLK[t].dealer.name)} in ${cap(t)}`).join(' or ');
// what nobody sells: your own hair and a rag round your neck. A colour, or nothing
const OWN = { hair: { name: 'BRAID', none: 'UNDER THE HELMET', on: 'A LONG BRAID', text: 'Your own hair in a long braid. It changes only how you look.' }, scarf: { name: 'SCARF', none: 'NONE', on: 'A LONG SCARF', text: 'A long piece of cloth against the dust. It changes only how you look.' } };

const TURN = { suit: 2.55, helmet: 0.75, lid: 2.2, face: 0.6, shoulders: 2.3, back: 2.75, neck: 2.5, belt: 2.7, hair: 2.6, scarf: 2.5 }; // the side that shows it
// api.current(k): u, d, l, r or ok from the garage's keys; false when it is not for this page
export default function Wardrobe({ shop, rpg, onRpg, api, focus, onFocus, build }) {
  const crew = useMemo(() => (rpg.founded ? (rpg.crew || []).filter((m) => RECRUITS[m.id] && !RECRUITS[m.id].robot) : []), [rpg]);
  const [who, setWho] = useState(0), [trial, setTrial] = useState(null), [, redraw] = useState(0), box = useRef(null);
  const man = who ? crew[who - 1] : null, st = known(man ? man.dress || {} : loadStyle()), rows = [...(crew.length ? [['who', 'RIDER']] : []), ...SECTIONS, ...(man ? [] : Object.keys(OWN).map((k) => [k, OWN[k].name]))];
  const row = rows[Math.min(rows.length - 1, Math.max(0, focus))], slot = row[0];
  const base = man ? RECRUITS[man.id].look : null, listOf = (s) => [...(s === 'suit' && !man ? [] : s === 'helmet' && !man ? [null] : man ? ['own', null] : [null]), ...inSlot(s).map((q) => q.id)].filter((id) => !(man && id === null && (s === 'suit' || s === 'helmet')));
  const mineOf = (s) => loadStyle()[s] ?? null, tint = (s, c) => { play('move'); setTrial(null); saveStyle({ ...loadStyle(), [s]: c }); redraw((n) => n + 1); };
  const now = (s) => { if (OWN[s]) return null; const v = onNow(st, s); if (v !== undefined) return v; return man ? 'own' : s === 'suit' ? 'suit:race' : null; };
  const seen = (s) => (trial?.slot === s ? trial.id : now(s)), q = slot !== 'who' && seen(slot) && seen(slot) !== 'own' ? item(seen(slot)) : null, mine = !q || owns(rpg, q.id);
  const over = (s, id, colour) => (id === 'own' ? takeOff(st, s, true) : id == null ? takeOff(st, s, false) : putOn(st, id, colour));
  const want = trial ? over(trial.slot, trial.id) : st, look = man ? dressed(base, want) : playerLook(want);
  const tight = (s, id) => { const g = item(id); return !!g && !['suit', 'helmet'].includes(s) && !fits({ suit: look?.suit, lid: look?.lid, wear: [[g.key]] }, g.key); }; // no room for it with what else is on

  const key = JSON.stringify([who, want, !man && [mineOf('hair'), mineOf('scarf')]]);
  useEffect(() => { if (!shop.current) return; const cast = man && castOf({ side: 'crew', ...RECRUITS[man.id], id: man.id, look, kit: { bike: RECRUITS[man.id].bike, lent: false, gun: 'pistol', gunLvl: 1, mount: null, plate: man.plate || 0 } }); build(man ? { who: man.id, look: cast.look, colors: cast.colors, style: cast.bike.style, armour: cast.tier } : { look }); }, [key]);
  useEffect(() => { shop.current?.near(1); shop.current?.face(TURN[slot] ?? 0.9); }, [slot, who]);
  useEffect(() => { box.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, [focus]);

  const keep = (next) => { if (man) onRpg(dressRider(rpg, man.id, next)); else { saveStyle({ ...loadStyle(), suit: next.suit ?? null, lid: next.lid ?? null, wear: next.wear || {} }); redraw((n) => n + 1); } };
  const choose = (s, id, colour) => { play('move'); if (id && id !== 'own' && !owns(rpg, id)) { setTrial({ slot: s, id }); return; } setTrial(null); keep(over(s, id, colour)); };
  const step = (s, d) => {
    if (s === 'who') { play('move'); setTrial(null); setWho((who + d + crew.length + 1) % (crew.length + 1)); return; }
    if (OWN[s]) { const l = BODY[s].map((o) => o[0]), i = l.indexOf(mineOf(s)); tint(s, l[((i < 0 ? 0 : i) + d + l.length) % l.length]); return; }
    const all = listOf(s), i = all.indexOf(seen(s)); choose(s, all[((i < 0 ? 0 : i) + d + all.length) % all.length]);
  };
  const dye = () => { if (OWN[slot]) { step(slot, 1); return; } const c = q?.colours, at = c && mine ? c.indexOf(st.wear?.[slot]?.[1] ?? c[0]) : -1; if (at >= 0) choose(slot, q.id, c[(at + 1) % c.length]); else play('back'); };
  api.current = (k) => {
    if (k === 'esc') return false; if (k === 'u' || k === 'd') { const n = rows.length + 1, i = ((Math.min(rows.length - 1, focus) + 1 + (k === 'd' ? 1 : -1) + n) % n) - 1; play('move'); setTrial(null); onFocus(i); return true; }
    if (focus < 0) return false; if (k === 'l' || k === 'r') { step(slot, k === 'l' ? -1 : 1); return true; } if (k === 'ok') { dye(); return true; } return false;
  };
  const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(); };
  const pc = (m) => (man ? { plate: m?.plate } : m), does = q ? statLines(pc(STATS[q.id])) : [], total = statLines(pc(wearMods(want))); // a crew member rides as well as they ride: only the armour is yours to give
  const tell = (s) => { if (s === 'who') return { name: man ? RECRUITS[man.id].name : 'ME', note: '' }; if (OWN[s]) { const c = mineOf(s); return { name: c == null ? OWN[s].none : OWN[s].on, note: '', off: c == null }; } const id = seen(s); if (id === 'own') return { name: 'THEIR OWN CLOTHES', note: '' }; if (!id) return { name: s === 'helmet' ? 'THE ONE THAT CAME WITH THE BIKE' : 'NOTHING', note: '', off: true }; const g = item(id); return { name: g.name, note: !owns(rpg, id) ? g.from ? 'NOT SOLD' : rivets(g.price, true) : tight(s, id) ? 'NO ROOM' : '', not: !owns(rpg, id) }; };
  return (
    <div className="wd" ref={box} data-testid="wardrobe">
      <div className="wd-rows">{rows.map(([s, name], i) => { const t = tell(s), g = seen(s) && seen(s) !== 'own' && s !== 'who' ? item(seen(s)) : null; return (
        <div key={s} className={`wd-row ${i === focus ? 'on' : ''} ${t.not ? 'not' : ''} ${t.off ? 'off' : ''}`} onPointerDown={() => { if (i !== focus) { setTrial(null); onFocus(i); } }}>
          <b>{name}</b>
          <button aria-label={`${name}: the one before`} data-testid={`wd-${s}-prev`} onClick={press(() => { onFocus(i); step(s, -1); })}>‹</button>
          <span className={t.name.length > 13 ? 'long' : ''} data-testid={`wd-${s}`}>{t.name}{t.note && <em>{t.note}</em>}</span>
          <button aria-label={`${name}: the next one`} data-testid={`wd-${s}-next`} onClick={press(() => { onFocus(i); step(s, 1); })}>›</button>
          <i>{g?.colours?.length > 1 && owns(rpg, g.id) && g.colours.map((c) => <button key={c} aria-label={`${g.name} ${hexed(c)}`} className={(st.wear?.[s]?.[1] ?? g.colours[0]) === c ? 'on' : ''} style={{ '--c': hexed(c) }} onClick={press(() => { onFocus(i); choose(s, g.id, c); })} />)}{OWN[s] && BODY[s].filter(([c]) => c != null).map(([c]) => <button key={c} aria-label={`${name} ${hexed(c)}`} className={mineOf(s) === c ? 'on' : ''} style={{ '--c': hexed(c) }} onClick={press(() => { onFocus(i); tint(s, mineOf(s) === c ? null : c); })} />)}</i>
        </div>); })}</div>
      <footer className="wd-foot"><p className="wd-text" data-testid="wd-text">{slot === 'who' ? 'Your crew can wear everything you own, and you buy each thing only once. On your crew, only the armour of the clothes has an effect.' : OWN[slot] ? OWN[slot].text : !q ? man && seen(slot) === 'own' ? `${cap(RECRUITS[man.id].name)} was wearing this when you met.` : slot === 'helmet' ? 'A road helmet or a dirt helmet, whichever belongs to the bike.' : 'You wear nothing here yet. Choose something to try it on.' : mine ? `${q.text}${tight(slot, q.id) ? ` There is no room for it with ${q.slot === 'lid' || q.slot === 'face' ? 'that helmet' : `the ${SUITS[look.suit]?.name.toLowerCase() || 'suit'}`} on.` : ''}` : <>{q.text} <b>You are trying it on. It is not yours yet.</b> {q.from ? `No shop sells it. It is the pay for a long haul that begins in ${cap(q.from)}.` : `${sellers(q)} sells it for ${rivets(q.price)}.`}</>}{does.length > 0 && !tight(slot, q?.id) && <span className="wd-does" data-testid="wd-does">{does.map((l) => <u key={l.text} className={l.bad ? 'bad' : ''}>{l.text}</u>)}</span>}</p>
      <p className="wd-sum" data-testid="wd-sum"><b>{trial ? 'WHAT IT CHANGES' : 'EVERYTHING YOU WEAR'}</b>{total.length ? total.map((l) => <u key={l.text} className={l.bad ? 'bad' : ''}>{l.text}</u>) : <u className="nil">it changes only how you look</u>}</p></footer>
    </div>
  );
}
