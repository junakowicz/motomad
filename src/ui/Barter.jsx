import { TAPE_ICON } from '../game/money.js';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SECS, askFor, bagCount, bagSize, even, likes, line, market, nextDelivery, payFor, rideHome, strike, theirs, weigh, yours } from '../game/barter.js';
import { GOODS } from '../game/goods.js';
import { GEAR } from '../game/gear.js';
import { PARTS, missing } from '../game/parts.js';
import { BIKE_GUNS, DAMAGE_TYPES, LOST, UNIQUES, handGun } from '../game/weapons.js';
import { gains } from '../game/gunWords.js';
import { MELEE, blowOf } from '../game/melee.js';
import { getBike } from '../game/bikes.js';
import BikeBars from './BikeBars.jsx';
import { SECTIONS, compare, item, worn } from '../game/rack.js';
import { wares } from '../game/wares.js';
import { both } from '../game/missions.js';
import { PartIcon, PartRows, cap, gunKind, gunPic } from './Parts.jsx';
import { WearGlyph } from './Wardrobe.jsx';
import Preview from './Preview.jsx';
import { play } from './uiSound.js';
import './barter.css';

// Two shelves with a table between them. Yours on the left, theirs on the right;
// what is on the table changes hands when both of you like it.
const ICON = {
  scrap: TAPE_ICON,
  fuel: 'M12 58V16h24l8 8v34zM20 16V8h12v8M20 28l16 20M36 28 20 48M44 28h8v18a4 4 0 0 1-8 0',
  bike: 'M25 44a11 11 0 1 1-22 0 11 11 0 1 1 22 0M61 44a11 11 0 1 1-22 0 11 11 0 1 1 22 0M14 44l10-18h18l8 18M24 26l10 18h16M42 26l-4-10h8M18 22h12',
};
const Glyph = ({ d }) => <svg viewBox="0 0 64 64" aria-hidden="true"><path d={d} /></svg>;
function Pic({ r }) {
  if (r.kind === 'good') return <Glyph d={GOODS[r.id].glyph} />; if (r.kind === 'part') return <PartIcon id={r.id} />; if (r.kind === 'gear') return <Glyph d={GEAR[r.id].glyph} />; if (r.kind === 'wear') return <WearGlyph slot={item(r.id).slot} />;
  if (r.kind === 'gun' || r.kind === 'auto') return <img src={gunPic(r.kind === 'auto' ? `a:${r.id}` : gunKind(r.id), Math.max(1, r.lvl), 0.9)} alt="" draggable={false} />;
  if (r.kind === 'melee') return <img src={gunPic(`m:${r.id}`, Math.max(1, r.lvl), 0.9)} alt="" draggable={false} />;
  return <Glyph d={ICON[r.kind]} />;
}
const first = (t) => t.replace(/^./, (c) => c.toUpperCase());
const priceOf = (r, side) => (r.lock ? r.lock : r.kind === 'scrap' || r.kind === 'fuel' ? '' : r.fuel ? `${r.fuel} FUEL` : r.gift ? 'A GIFT' : r.price || (side ? 'NOTHING' : ''));
const nameOf = (r) => `${r.name}${r.lvl > 1 || r.key.startsWith('up:') ? ` MK${r.lvl}` : ''}`;
const SLOW = matchMedia('(prefers-reduced-motion: reduce)').matches;
// what the turntable shows for a row (onshow.js). on: what else you are holding up to wear
function thingOf(r, theirs, rpg, on = []) {
  const lvl = Math.max(1, r.lvl); if (r.kind === 'scrap' || r.kind === 'fuel') return r.kind; if (['gun', 'auto', 'melee'].includes(r.kind)) return `${r.kind}:${r.id}:${lvl}`; if (r.kind === 'wear') return `wear:${[...on.filter((x) => x !== r.id), r.id].join('+')}`;
  return `${r.kind !== 'bike' ? r.kind : !theirs ? 'mine' : !r.held && missing(r.id, rpg).length ? 'bare' : 'bike'}:${r.id}`;
}

function Row({ r, n, on, side, hot, worn: isOn, onPick, onSee }) {
  return (
    <button className={`bt-row ${on ? 'on' : ''} ${r.lock ? 'lock' : ''} ${r.held ? 'held' : ''} ${hot ? 'hot' : ''}`} data-testid={`bt-${side}-${r.key}`} data-on={on || undefined} onPointerEnter={(e) => { if (e.pointerType === 'mouse') onSee(); }} onClick={(e) => { if (e.detail) e.currentTarget.blur(); onPick(e); }}>
      <i><Pic r={r} /></i><b>{nameOf(r)}</b>{n > 1 && <u>×{n}</u>}{isOn && <u className="worn">{r.under ? 'YOU RIDE IT' : 'YOU WEAR IT'}</u>}<em>{(side === 'give' || side === 'take') && r.price > 1 && n > 1 ? r.price * n : priceOf(r, side === 'mine')}</em>
    </button>
  );
}

// something to wear, against what you have on in its place: what it is now, what it would be
const INSTEAD = { suit: 'your racing leathers', helmet: 'the helmet that came with the bike' }, named = (l) => both(l.map((q) => q.name));
export function Versus({ q, st, on, trying, why }) {
  const c = compare(st, q.id, on), there = c.cur ? <b>{c.cur.name}</b> : INSTEAD[q.slot];
  return (
    <>
      <p>{on ? (c.tight ? '' : 'You are wearing it. Without it:') : <>{trying ? 'You are trying it on' : 'If you wear it'}{there ? <> instead of {there}:</> : '. At the moment you wear nothing there:'}</>}</p>
      {c.rows.length > 0 && <ul className="bt-vs" data-testid="bt-vs">{c.rows.map((r) => <li key={r.k} className={r.good === null || (c.tight && r.is !== '0') ? 'same' : r.good ? 'good' : 'bad'}><small>{r.name}</small><span>{r.was}</span><i>▸</i><b>{r.is}</b></li>)}</ul>}
      {c.tight ? <p className="warn">{on ? 'You are wearing it, but there' : 'There'} is no room for it with the {c.tight} you have on, so it has no effect.</p> : c.lost.length > 0 && !on ? <p className="warn">There is no room for {named(c.lost)} if you wear it.</p> : c.back.length > 0 && <p>There is room for {named(c.back)} again.</p>}
      {c.rows.length < 5 && !c.tight && !(c.lost.length && !on) && <p className="small">{[why, q.text].filter(Boolean).join(' ')}</p>}
    </>
  );
}

// what the next level of a gun changes
const Better = ({ k, lvl }) => <ul className="bt-vs" data-testid="bt-better">{gains(k, lvl).slice(0, 5).map((q) => <li key={q.name} className={`good ${q.was.length + q.is.length > 16 ? 'all' : ''}`}><small>{q.name}</small><span>{q.was}</span><i>▸</i><b>{q.is}</b></li>)}</ul>;

function Detail({ r, theirs: other, rpg, town, id, ctx, home }) {
  if (!r) return <div className="bt-what none"><p>Point at a thing to see what it is and what it does.</p></div>;
  let text = '', small = null, extra = null; const tags = [], why = r.kind === 'wear' && !r.lock ? '' : r.why;
  if (r.kind === 'scrap') text = other ? 'This is the tape they have with them. When it is used up, take the rest of the price in goods. Only for a bike do they always have enough.' : 'Bitomer Universal Connection Tape, in pieces of ten centimetres. It was made for machines and robots, and in the right place it mends itself. Nobody can make any more of it, so it is the money here. Everybody accepts it.';
  else if (r.kind === 'fuel') text = 'This comes straight out of your tank. Keep enough for the next ride.';
  else if (r.kind === 'good') {
    const m = market(r.id, rpg), far = m.dear.filter((t) => t !== town).map(cap), near = m.cheap.filter((t) => t !== town).map(cap); text = GOODS[r.id].text;
    small = `${other ? `Here you would only get ${payFor(r.id, town, id)} for it.` : `Here one costs ${askFor(r.id, town, rpg)}.`} ${m.dear.includes(town) ? 'There is never enough of it in this town.' : m.cheap.includes(town) ? 'There is too much of it in this town.' : ''} ${far.length ? `It sells for more in ${both(far)}.` : other && !m.dear.includes(town) && !GOODS[r.id].care ? 'Some towns pay more for it.' : ''} ${near.length ? `It is cheap in ${both(near)}.` : ''}`;
  } else if (r.kind === 'wear') { const q = item(r.id); extra = <><h5>{SECTIONS.find((s) => s[0] === q.slot)[1]}</h5><Versus q={q} st={ctx.style} on={!other && worn(ctx.style).includes(r.id)} trying={other && !r.lock} why={r.lock ? '' : r.why} /></>; }
  else if (r.kind === 'gear') { text = `${GEAR[r.id].text ? `${GEAR[r.id].text} ` : ''}${GEAR[r.id].does}.`; if (GEAR[r.id].relic) tags.push({ text: 'a relic, not sold in shops' }); small = 'It works on the roads of the wasteland and in the arenas.'; }
  else if (r.kind === 'part') { const w = wares(rpg, ctx.career.bikes, ctx.arsenal.mounts, ctx.arsenal.owned).find((x) => x.id === PARTS[r.id].for); text = w.known ? `For ${w.name}. ${cap(w.who.name)} in ${cap(w.town)} is waiting for it.` : 'A builder in one of the towns will need it.'; }
  else if (r.kind === 'bike') { const need = other && !r.held && missing(r.id, rpg).length; text = getBike(r.id).tagline; if (!other && !r.lock) { small = text; text = `It stays in this town${r.under && home ? `, and you ride on with the ${getBike(home).name}` : ''}. You can buy it back.`; } extra = need ? <PartRows item={r.id} rpg={rpg} /> : <BikeBars bike={getBike(r.id)} />; }
  else if (r.kind === 'auto') { const g = BIKE_GUNS[r.id], need = other && !r.held && !r.key.startsWith('up:') && missing(r.id, rpg).length; text = `${g.does}.`; if (need) extra = <PartRows item={r.id} rpg={rpg} />; else if (r.sec === 'up') { text = ''; extra = <Better k={`auto:${r.id}`} lvl={r.lvl - 1} />; } else tags.push({ text: `fires every ${g.cd[r.lvl - 1]} s` }, { text: 'aims by itself' }); }
  else if (r.kind === 'melee') { const b = blowOf(r.id, r.lvl); if (r.sec === 'up') extra = <Better k={`melee:${r.id}`} lvl={r.lvl - 1} />; else { text = `${MELEE[r.id].does}.`; tags.push({ text: 'for fights on foot' }, { text: `${b.shots ? `${b.shots} × ` : ''}${Math.round(b.dmg[0])} to ${Math.round(b.dmg[1])} damage` }, { text: `${b.ap} AP` }); small = MELEE[r.id].blurb; } }
  else { const u = UNIQUES[r.id], g = LOST[r.id], need = other && g && !r.held && !r.key.startsWith('up:') && missing(r.id, rpg).length; if (r.sec === 'up') extra = <Better k={`gun:${r.id}`} lvl={r.lvl - 1} />; else text = u ? `${u.blurb}${u.does ? ` ${u.does}.` : ''}` : g ? `${g.does}.` : handGun(r.id).blurb; if (need) extra = <PartRows item={r.id} rpg={rpg} />; else if (u && r.sec !== 'up') tags.push({ text: 'a relic, not sold in shops' }, { text: DAMAGE_TYPES[u.damageType].name.toLowerCase() }); else if (r.sec !== 'up') tags.push({ text: `fires every ${handGun(r.id).levels[r.lvl - 1].cd} s` }); }
  return (
    <div className={`bt-what ${r.lock ? 'lock' : ''} ${r.kind === 'wear' ? 'vs' : ''}`} data-testid="bt-what">
      <i><Pic r={r} /></i><b>{nameOf(r)}</b>{extra}{text && <p>{text}</p>}{tags.length > 0 && <div className="bt-tags">{tags.map((t) => <span key={t.text} className={t.bad ? 'bad' : ''}>{t.text}</span>)}</div>}
      {(why || small) && <p className="small">{[why, small].filter(Boolean).join(' ')}</p>}
    </div>
  );
}

const COLS = ['mine', 'give', 'take', 'their'], PHONE = '(max-aspect-ratio: 9/10), (max-height: 520px)'; // where the turntable is small, and a tap makes it big
export default function Barter({ person, town, rpg, ctx, put = null, onStrike, onLook, onTalk, onClose }) {
  const [T, setT] = useState({ give: {}, take: {} }), id = person.id, mine = useMemo(() => yours(rpg, town, id, ctx), [rpg, town, id, ctx]), their = useMemo(() => theirs(rpg, town, id, ctx, T.give), [rpg, town, id, ctx, T.give]);
  const [at, setAt] = useState(() => ({ col: 'their', i: their[0]?.kind === 'scrap' && their.length > 1 ? 1 : 0 })), [many, setMany] = useState(null), [said, setSaid] = useState(() => ({ text: line('hello', id), n: 0 })), [half, setHalf] = useState('their'), [done, setDone] = useState(0);
  const box = useRef(null), like = likes(town, id), dress = worn(ctx.style), say = (kind, extra = '') => setSaid((q) => ({ text: line(kind, `${id}${q.n}`) + extra, n: q.n + 1, kind }));

  // what is where, right now
  const left = (rows, t) => rows.map((r) => [r, r.n - (t[r.key] || 0)]).filter(([, n]) => n > 0), laid = (rows, t) => rows.filter((r) => t[r.key]).map((r) => [r, t[r.key]]);
  const L = { mine: left(mine, T.give), give: laid(mine, T.give), take: laid(their, T.take), their: left(their, T.take) }, w = weigh(T.give, T.take, mine, their), gap = w.take - w.give, any = L.give.length + L.take.length > 0;
  const cell = at.col !== 'btn' ? L[at.col]?.[Math.min(at.i, L[at.col].length - 1)] : null, row = cell?.[0] || null, foreign = at.col === 'their' || at.col === 'take', home = L.take.filter(([r]) => r.kind === 'bike').at(-1)?.[0].id || rideHome(rpg, ctx, T.give);

  // whatever you look at stands on the turntable, and stays there while you go for the buttons. Clothes are on you there;
  // only a machine that cannot draw it tries them on out in the street
  const last = useRef(null), turn = useRef(null), [big, setBig] = useState(false), [blind, setBlind] = useState(false), held = L.take.map(([r]) => r).filter((r) => r.kind === 'wear').map((r) => r.id);
  if (row) last.current = { key: thingOf(row, foreign, rpg, foreign ? held : []), row }; const seen = last.current, you = useMemo(() => ({ style: ctx.style, bikeId: ctx.bikeId, gear: rpg.gear }), [ctx, rpg.gear]);
  const key = blind ? [...held, ...(foreign && row?.kind === 'wear' && !row.lock ? [row.id] : [])].join() : '';
  useEffect(() => { const t = setTimeout(() => onLook(key ? key.split(',') : []), SLOW ? 0 : 160); return () => clearTimeout(t); }, [key]);
  useEffect(() => { box.current?.querySelector('[data-on]')?.scrollIntoView({ block: 'nearest' }); }, [at.col, at.i]);
  useEffect(() => { const k = put && their.find((r) => r.key === put && !r.lock); if (!k) return; const e = even({}, { [put]: 1 }, mine, their); setT({ give: e.give, take: e.take }); setAt({ col: 'take', i: 0 }); if (e.short) say('short'); }, []);

  const shift = (col, r, n) => { // n of them, over the edge of the table or back
    const side = col === 'mine' || col === 'give' ? 'give' : 'take', add = col === 'mine' || col === 'their' ? n : -n;
    setT((q) => { const t = { ...q[side] }; t[r.key] = (t[r.key] || 0) + add; if (t[r.key] <= 0) delete t[r.key]; const o = { ...q, [side]: t };
      if (side === 'give' && r.kind === 'bike' && add < 0 && o.take.scrap) { const tin = theirs(rpg, town, id, ctx, t).find((x) => x.key === 'scrap')?.n || 0; if (o.take.scrap > tin) { o.take = { ...o.take, scrap: tin }; if (!tin) delete o.take.scrap; } } // the money for it goes back as well
      if (r.fuel) { const g = { ...q.give }, f = Math.min(r.fuel, mine.find((x) => x.key === 'fuel')?.n || 0); if (add > 0 && f) g.fuel = f; else delete g.fuel; o.give = g; } return o; }); // a swap names its own price
    play(add > 0 ? 'pick' : 'move');
  };
  const act = (col, r, n) => {
    if (r.lock) { play('back'); say('locked'); return; }
    if (n === 1) { shift(col, r, 1); return; }
    const want = r.kind === 'scrap' ? (col === 'mine' ? gap : col === 'their' ? -gap : 0) : 1; play('move'); setMany({ col, r, max: n, n: Math.min(n, Math.max(1, want)) });
  };
  const count = (d) => setMany((m) => m && { ...m, n: Math.min(m.max, Math.max(1, m.n + d)) }), sure = () => { shift(many.col, many.r, many.n); setMany(null); };
  const level = () => { const e = even(T.give, T.take, mine, their); play('pick'); setT({ give: e.give, take: e.take }); if (e.short) say('short', ` ${e.short} more.`); else if (e.over) say('over'); };
  const offer = () => {
    const r = strike(rpg, town, id, T.give, T.take, ctx);
    if (!r.ok) { play('back'); say(r.why === 'short' && r.by > w.take * 0.5 ? 'far' : r.why, r.why === 'short' ? ` ${r.by} short.` : r.why === 'bag' ? ` You need ${r.by} more ${r.by > 1 ? 'places' : 'place'}.` : ''); return; }
    setT({ give: {}, take: {} }); setDone((d) => d + 1); setAt((q) => ({ ...q, i: 0, col: q.col === 'btn' ? 'their' : q.col })); say(w.fuel ? 'fuelswap' : L.give.some(([r]) => r.kind === 'bike') ? 'sold' : !w.take && !L.take.length ? 'gift' : !w.give ? 'take' : 'deal'); onStrike(r);
  };
  const BTN = [['even', 'BALANCE', level, !any], ['offer', 'OFFER', offer, !any], ['talk', 'TALK', onTalk, false], ['leave', 'LEAVE', onClose, false]];

  const keys = useRef(null);
  keys.current = (e) => {
    const k = { ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', Enter: 'ok', Escape: 'esc', Backspace: 'esc', ' ': 'offer', e: 'even', t: 'talk', z: 'z', x: 'x' }[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k || e.metaKey || e.ctrlKey || e.altKey) return;
    if ((k === 'ok' || k === 'offer') && document.activeElement?.matches?.('.bt button:focus-visible, .bt input')) return; e.preventDefault();
    if (k === 'z' || k === 'x') { turn.current?.(k === 'z' ? 1 : -1); return; }
    if (many) { if (k === 'l' || k === 'r') count(k === 'l' ? -1 : 1); else if (k === 'u' || k === 'd') count(k === 'u' ? 10 : -10); else if (!e.repeat && k === 'ok') sure(); else if (k === 'esc') { play('back'); setMany(null); } return; }
    if (k === 'esc') { if (!e.repeat) onClose(); return; } if (k === 'talk') { if (!e.repeat) onTalk(); return; } if (k === 'even') { if (!e.repeat && any) level(); return; } if (k === 'offer') { if (!e.repeat) offer(); return; }
    if (at.col === 'btn') {
      if (k === 'l' || k === 'r') { play('move'); setAt({ col: 'btn', i: (at.i + (k === 'r' ? 1 : BTN.length - 1)) % BTN.length }); } else if (k === 'u') { play('move'); const c = at.i < 2 ? 'give' : 'take'; setAt({ col: L[c].length ? c : at.i < 2 ? 'mine' : 'their', i: 999 }); }
      else if (k === 'ok' && !e.repeat) { const b = BTN[at.i]; if (b[3]) play('back'); else b[2](); } return;
    }
    const rows = L[at.col], i = Math.min(at.i, Math.max(0, rows.length - 1));
    if (k === 'd') { play('move'); if (i + 1 < rows.length) setAt({ ...at, i: i + 1 }); else setAt({ col: 'btn', i: 1 }); } else if (k === 'u') { if (i > 0) { play('move'); setAt({ ...at, i: i - 1 }); } }
    else if (k === 'l' || k === 'r') { let c = COLS.indexOf(at.col); do c += k === 'r' ? 1 : -1; while (COLS[c] && !L[COLS[c]].length); if (COLS[c]) { play('move'); setAt({ col: COLS[c], i: COLS[c] === 'give' || COLS[c] === 'take' ? 0 : Math.min(i, L[COLS[c]].length - 1) }); if (c === 0 || c === 3) setHalf(COLS[c]); } }
    else if (k === 'ok' && !e.repeat && rows[i]) act(at.col, rows[i][0], rows[i][1]);
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  // a finger looks first and moves with the second tap; a mouse has already looked
  const cells = (col) => L[col].map(([r, n], i) => { const on = at.col === col && row === r; return <Row key={r.key} r={r} n={n} on={on} side={col} hot={col === 'mine' && r.key === `good:${like}`} worn={(col === 'mine' || col === 'give') && (r.under || (r.kind === 'wear' && dress.includes(r.id)))} onSee={() => { if (!many && !on) setAt({ col, i }); }} onPick={(e) => { const mouse = e.nativeEvent?.pointerType !== 'touch'; if (on || mouse) { setAt({ col, i }); act(col, r, n); } else { play('move'); setAt({ col, i }); } }} />; });
  const shelfOf = (col) => { const out = [], all = cells(col); let sec = null; L[col].forEach(([r], i) => { if (r.sec !== sec) { sec = r.sec; const name = SECS.find((q) => q[0] === sec)?.[1]; if (name) out.push(<h4 key={sec}>{name}</h4>); } out.push(all[i]); }); return out; };
  const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(); }, days = nextDelivery(rpg, id), full = bagCount(rpg, ctx.arsenal);
  return (
    <div className="bt" ref={box} data-testid="barter">
      <div className="bt-who"><b>{person.name}</b><span>{person.role}</span></div>
      <p className={`bt-said ${said.kind || ''}`} key={said.n} data-testid="bt-said">{said.text}</p>
      <div className="bt-halves"><button className={half === 'mine' ? 'on' : ''} onClick={press(() => { play('move'); setHalf('mine'); setAt({ col: 'mine', i: 0 }); })} data-testid="bt-half-mine">YOUR GOODS</button><button className={half === 'their' ? 'on' : ''} onClick={press(() => { play('move'); setHalf('their'); setAt({ col: 'their', i: 0 }); })} data-testid="bt-half-their">THEIR GOODS</button></div>
      <section className={`bt-shelf mine ${half === 'mine' ? 'show' : ''}`}><header><b>YOUR GOODS</b><span className={full >= bagSize(rpg) ? 'full' : ''}>{full} of {bagSize(rpg)} in the bags</span></header><div>{shelfOf('mine')}</div></section>
      <section className="bt-mid">
        {seen && <Preview className={`bt-show taps ${big ? 'big' : ''} ${row?.kind === 'wear' ? 'vs' : ''}`} thing={seen.key} you={you} name={nameOf(seen.row)} turn={turn} onNone={setBlind} onTap={() => { if (!matchMedia(PHONE).matches) return; play('move'); setBig((b) => !b); }}><Pic r={seen.row} /></Preview>}
        <div className="bt-table" key={done}>
          <div><header><b>YOU GIVE</b><em data-testid="bt-give">{w.give}</em></header><div>{L.give.length ? cells('give') : <p>Nothing so far.</p>}</div></div>
          <div><header><b>YOU GET</b><em data-testid="bt-take">{w.take}</em></header><div>{L.take.length ? cells('take') : <p>Nothing so far.</p>}</div></div>
          <strong className={!any ? '' : gap > 0 ? 'bad' : 'good'} data-testid="bt-gap">{!any ? 'NOTHING OFFERED SO FAR' : w.fuel > (T.give.fuel || 0) ? `${w.fuel - (T.give.fuel || 0)} FUEL MISSING` : gap > 0 ? `${gap} SHORT` : gap < 0 ? `YOU GIVE ${-gap} TOO MUCH` : 'THE TRADE IS FAIR'}</strong>
        </div>
        <Detail r={row} theirs={foreign} rpg={rpg} town={town} id={id} ctx={ctx} home={home} />
        <div className="bt-acts">{BTN.map(([k, label, fn, off], i) => <button key={k} className={`${k} ${off ? 'off' : ''} ${at.col === 'btn' && at.i === i ? 'on' : ''}`} onClick={press(() => { if (off) play('back'); else fn(); })} data-testid={`bt-${k}`}>{label}</button>)}</div>
      </section>
      <section className={`bt-shelf their ${half === 'their' ? 'show' : ''}`}><header><b>THEIR GOODS</b><span>new goods in {days} {days === 1 ? 'ride' : 'rides'}</span></header><div>{shelfOf('their')}</div><footer>Pays more for {GOODS[like].name.toLowerCase()}.</footer></section>
      {many && (
        <div className="bt-many" data-testid="bt-many" onPointerDown={(e) => { if (e.target === e.currentTarget) setMany(null); }}>
          <div><h3>HOW MANY?</h3><p>{first(many.r.name.toLowerCase())}{many.r.kind === 'good' && many.r.price ? `, ${many.r.price} each` : ''}</p>
            <div className="n"><button onClick={press(() => count(-1))} aria-label="One less">−</button><b data-testid="bt-n">{many.n}</b><button onClick={press(() => count(1))} aria-label="One more">+</button></div>
            <input type="range" min="1" max={many.max} value={many.n} aria-label="How much" onChange={(e) => setMany({ ...many, n: +e.target.value })} />
            <div className="ok"><button onClick={press(() => setMany({ ...many, n: many.max }))} data-testid="bt-all">ALL {many.max}</button><button className="go" onClick={press(sure)} data-testid="bt-sure">{many.col === 'mine' || many.col === 'their' ? 'OFFER IT' : 'TAKE IT BACK'}</button></div></div>
        </div>
      )}
      <footer className="bt-keys"><span><b>↑↓←→</b>Look</span><span><b>ENTER</b>Move it</span><span><b>E</b>Balance</span><span><b>SPACE</b>Offer</span><span><b>T</b>Talk</span><span><b>Z X</b>Turn it</span><span><b>ESC</b>Leave</span></footer>
    </div>
  );
}
