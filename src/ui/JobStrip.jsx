import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { SETTLEMENTS, fuelCost } from '../game/rpg.js';
import { ridesLeft } from '../game/siege.js';
import { the } from '../game/missions.js';
import { relic } from '../game/iron.js';
import { tape } from '../game/money.js';
import { SIGN } from './signs.js';
import { SIGNED } from './Waybill.jsx';
import { PartIcon, cap } from './Parts.jsx';
import './strip.css';

// ---------------------------------------------------------------------------
// The work on the map page, as one row of cards: long hauls, contracts, roads
// and fast travel. The row slides sideways, and the card it stops on is the
// chosen one, so sliding along it shows what every job is about.
// Every card has a place of its own along the way: the first is chosen at the
// left end, the last at the right end, and nothing has to be empty in between.
// ---------------------------------------------------------------------------
const KINDS = { haul: ['LONG HAULS', 'LONG HAUL'], job: ['CONTRACTS', 'CONTRACT'], road: ['ROADS', 'ROAD, NO CONTRACT'], fast: ['FAST TRAVEL', 'YOUR TOWN'] };
export const kindOf = (j) => (j.haul ? 'haul' : j.c ? 'job' : j.road ? 'road' : 'fast');
const nextClaim = (goal, j) => !!j.c?.claim && !!goal?.here && goal.step.ride?.trackId === j.road.trackId && goal.step.ride.dest === j.to && !goal.step.ride.raid; // the contract the pinned flag, or the suggested one, is waiting for
const fightsOn = (f) => { const n = f.way.filter((w) => w.k === 'fight').length; return n ? `${n} ${n > 1 ? 'fights' : 'fight'} on foot` : 'no fights'; };
const STILL = 150, NOTCH = 50, CALM = 90; // ms without a move until the row has stopped; how much wheel is one card; ms between two cards on the wheel

function useSlide(n, sel, onSel) {
  const box = useRef(null), st = useRef({ aim: null, hand: false, held: false, moved: false, drag: null, timer: 0, wheel: 0, last: 0, n: 0 }).current, now = useRef(null); now.current = { n, sel, onSel };
  const api = useMemo(() => {
    const room = () => (box.current ? box.current.scrollWidth - box.current.clientWidth : 0);
    const rest = () => { clearTimeout(st.timer); st.timer = setTimeout(() => { if (st.held) return; if (st.aim != null) st.aim = null; else go(now.current.sel, true); }, STILL); };
    const go = (i, smooth) => { // aim: the row is moving by itself, and what it passes is not chosen
      const L = box.current, x = now.current.n > 1 ? (room() * i) / (now.current.n - 1) : 0; if (!L || Math.abs(L.scrollLeft - x) < 1.5) { st.aim = null; return; }
      st.aim = x; L.scrollTo({ left: x, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' }); rest();
    };
    const pick = (i) => { const k = Math.max(0, Math.min(now.current.n - 1, i)); if (k !== now.current.sel) { st.hand = true; now.current.onSel(k); } };
    const hold = () => { st.held = true; st.aim = null; }, drop = () => { st.held = false; st.drag = null; rest(); };
    return { go, rest, hands: {
      onScroll: () => { rest(); const m = room(); if (st.aim == null && m > 2) pick(Math.round((box.current.scrollLeft / m) * (now.current.n - 1))); },
      onTouchStart: hold, onTouchEnd: drop, onTouchCancel: drop, // a finger slides it by itself, a mouse has to be helped
      onPointerDown: (e) => { st.moved = false; if (e.pointerType !== 'mouse' || e.button) return; st.drag = [e.clientX, box.current.scrollLeft]; },
      onPointerMove: (e) => { if (!st.drag) return; const d = e.clientX - st.drag[0]; if (!st.moved && Math.abs(d) < 6) return; if (!st.moved) { st.moved = true; hold(); box.current.setPointerCapture?.(e.pointerId); } box.current.scrollLeft = st.drag[1] - d; },
      onPointerUp: () => { if (st.drag) drop(); }, onPointerCancel: () => { if (st.drag) drop(); },
      onClickCapture: (e) => { if (st.moved) { e.stopPropagation(); e.preventDefault(); st.moved = false; } },
    }, wheel: (e) => { // one notch, one card. On an upright phone the wheel belongs to the page
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { st.aim = null; return; } if (matchMedia('(max-aspect-ratio: 9/10)').matches) return;
      e.preventDefault(); st.wheel = Math.sign(st.wheel) === Math.sign(e.deltaY) ? st.wheel + e.deltaY * (e.deltaMode ? 30 : 1) : e.deltaY * (e.deltaMode ? 30 : 1); if (Math.abs(st.wheel) < NOTCH || e.timeStamp - st.last < CALM) return;
      const k = Math.max(0, Math.min(now.current.n - 1, now.current.sel + Math.sign(st.wheel))); st.wheel = 0; st.last = e.timeStamp; if (k !== now.current.sel) now.current.onSel(k);
    } };
  }, []);
  useLayoutEffect(() => { const same = st.n === n; st.n = n; if (st.hand) { st.hand = false; return; } api.go(sel, same); }, [sel, n]);
  useEffect(() => {
    const L = box.current, o = new ResizeObserver(() => api.go(now.current.sel, false)); o.observe(L); L.addEventListener('wheel', api.wheel, { passive: false });
    return () => { o.disconnect(); L.removeEventListener('wheel', api.wheel); clearTimeout(st.timer); };
  }, []);
  return [box, api.hands];
}

const long = (t) => (t.length > 28 ? 'long' : undefined); // a long title is set a little smaller, so that two lines are enough
const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(e); };
const Arrow = ({ back, onClick }) => <button className={`wl-slide ${back ? 'back' : ''}`} onClick={press(onClick)} aria-label={back ? 'The one before' : 'The next one'} data-testid={back ? 'strip-back' : 'strip-next'}><svg viewBox="0 0 12 24" aria-hidden="true"><path d={back ? 'M9 4 3 12l6 8' : 'M3 4l6 8-6 8'} /></svg></button>;

export default function JobStrip({ jobs, sel, onSel, rpg, goal, towards, partsIn, canRide }) {
  const n = jobs.length, [box, hands] = useSlide(n, sel, onSel), at = kindOf(jobs[sel] || jobs[0]);
  const groups = Object.keys(KINDS).map((k) => ({ k, from: jobs.findIndex((j) => kindOf(j) === k), n: jobs.filter((j) => kindOf(j) === k).length })).filter((g) => g.n);
  const sign = (c) => (c.partId ? <PartIcon id={c.partId} /> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d={c.defend ? SIGN.escort : c.team ? SIGN.team : SIGN[c.type]} /></svg>);
  const haul = (j, i) => (
    <button key={i} className={`wl-row haul ${i === sel ? 'on' : ''} ${j.haul.kind ? '' : 'once'} ${j.haul.ready ? '' : 'dry'}`} onClick={press(() => onSel(i))} aria-pressed={i === sel} data-testid={`haul-${i}`} data-haul={j.haul.key}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SIGNED} /></svg><em>{KINDS.haul[1]}</em><span>{j.f.relic && !j.f.swap ? 'A RELIC' : j.f.each ? tape(Math.round(j.f.each * j.f.load.n), true) : tape(j.f.scrap, true)}</span>
      <b className={long(j.haul.story.name)}>{j.haul.story.name}</b><p><small>{j.f.legs[1]} roads without a stop, {fightsOn(j.f)}</small>{j.f.relic && !j.f.swap && <small className="rare">Pays with {j.f.again ? 'another ' : ''}{relic(j.f.relic)?.name}</small>}</p>
    </button>);
  const row = (j, i) => {
    const { c, road } = j, parts = c ? [] : partsIn(j.to), aim = !c && !jobs.some((q) => q.to === j.to && nextClaim(goal, q)) && (goal?.fast ? j.to === goal.fast : road && road.trackId === towards);
    return (
      <button key={i} className={`wl-row ${i === sel ? 'on' : ''} ${c ? '' : 'plain'} ${c?.relicId ? 'relic' : ''} ${c?.partId || c?.trust ? 'part' : ''} ${c?.defend ? 'defend' : ''} ${c?.claim ? 'claim' : ''} ${c?.power || c?.banner ? 'power' : ''} ${canRide(road) ? '' : 'dry'}`} onClick={press(() => onSel(i))} aria-pressed={i === sel} data-testid={c ? `contract-${i}` : `road-${j.to}`}>
        {c && sign(c)}<em>{KINDS[kindOf(j)][1]}</em>
        <span>{!road ? 'FAST TRAVEL' : !canRide(road) ? `COSTS ${fuelCost(road, rpg)} FUEL` : c ? (c.partId ? 'A PART' : c.trust ? 'TRUST' : c.relicId ? 'A RELIC' : tape(c.reward, true)) : `${fuelCost(road, rpg)} FUEL`}</span>
        <b className={c && long(c.title)}>{c ? c.title : SETTLEMENTS[j.to].name}</b>
        <p>
          {c?.relicId && <small>Pays with {c.again ? 'another ' : ''}{c.relicName}</small>}{c?.partId && <small>Pays with {the(c.partName)}</small>}{c?.trust && <small>{cap(SETTLEMENTS[c.trust].name)} will trust you</small>}
          {c?.defend && <small>{ridesLeft(rpg.siege.left).replace(/^./, (x) => x.toUpperCase())}</small>}{c?.power && <small>For {cap(c.by)}</small>}{nextClaim(goal, j) && <small>Leads to your pinned goal</small>}{c?.stake > 0 && <small className="stake">If you lose, you pay {tape(c.stake)}</small>}
          {aim && <i title="leads to your pinned goal">{goal.town === j.to ? 'YOUR GOAL' : 'TOWARDS YOUR GOAL'}</i>}{parts.length > 0 && <small>{parts.length > 1 ? `${parts.length} parts to find` : `For ${the(parts[0].name)}`}</small>}
        </p>
      </button>);
  };
  return (
    <section className="wl-strip" aria-label="Long hauls, contracts and roads" data-testid="strip">
      <nav className="wl-kinds">{groups.map((g) => <button key={g.k} className={g.k === at ? 'on' : ''} onClick={press(() => onSel(g.from))} data-testid={`strip-${g.k}`}><b>{KINDS[g.k][0]}</b><span>{g.n}</span></button>)}</nav>
      <Arrow back onClick={() => onSel((sel + n - 1) % n)} />
      <div className="wl-rows" ref={box} {...hands}>{jobs.map((j, i) => (j.haul ? haul(j, i) : row(j, i)))}</div>
      <Arrow onClick={() => onSel((sel + 1) % n)} />
    </section>
  );
}
