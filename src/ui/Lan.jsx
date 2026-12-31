import Chatter, { Legend } from './Chatter.jsx';
import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link, hosted } from '../game/net/link.js';
import { Door, canHost, codeIn, dial, spell } from '../game/net/peer.js';
import { myCard, readCard } from '../game/net/card.js';
import { begin as newSeason, faces, makeRace, mayStart, settle, sound, soundSetup, standing, walkover, RIDERS } from '../game/net/shared.js';
import { asideName, bringBack, callMe, homePage, keepPlace, lastPlace, me, moveIn, native, openRider, payPrize, place, short, unload, visiting, wayForRider, wayHome, wayTo, PORT } from '../game/net/travel.js';
import { FORMATS } from '../game/season.js';
import { TRACKS } from '../game/tracks.js';
import { getBike } from '../game/bikes.js';
import { loadProfile } from '../game/profile.js';
import { loadSettings } from '../game/settings.js';
import { grunge } from './grunge.js';
import { plateFull } from './menuScene.js';
import { play, toggleMute } from './uiSound.js';
import { isTouchDevice } from './TouchControls.jsx';
import { Board, Choices, nth } from './Results.jsx';
import { LID, rowsOf } from './Season.jsx';
import { pic, shootRides } from './ridePic.js';
import { qr } from './qr.js';
import './menu.css';
import './race.css';
import './season.css';
import './lan.css';

// ---------------------------------------------------------------------------
// Racing together, on one network or over the internet: the way in, the lobby, and what comes after a
// race. The line itself is game/net/link.js, a room in this very page is
// game/net/peer.js, the rules are game/net/shared.js,
// and how a rider gets here and home again is game/net/travel.js.
// ---------------------------------------------------------------------------
const nameOf = (id) => TRACKS.find((t) => t.id === id)?.name || '', many = (n) => n.toLocaleString('en-US'), ord = (n) => nth(n).toLowerCase(), pts = (n) => `${n} point${n === 1 ? '' : 's'}`;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
export const lanCard = () => ({ ...myCard(), who: me().id }); // what the others hear about me; who finds me again on another day

// Keeps the line for as long as the lobby, the race and the results need it, and
// does what has to happen whatever is on the screen: the boss's call to race,
// writing the season down, prizes, and handing the lead to somebody who rides.
export function useRoom(onRace, code = null) {
  const how = useRef(code ? { code } : null); // where to sit: { host } in a room of this page, { code } in somebody else's, null at the computer that serves the page
  const [link, setLink] = useState(null), [crowd, setCrowd] = useState(0), [net, setNet] = useState(null), call = useRef(onRace), after = useRef(null); call.current = onRace;
  useEffect(() => {
    if (!link) { setCrowd(0); return; }
    const file = () => { const a = after.current, s = link.season; if (a && link.isBoss && (!s || (s.id === a.id && s.log.length < a.log.length))) link.send('season', { season: a }); };
    const paid = () => { const s = link.season, v = standing(s), f = v && faces(s, link.riders).find((q) => q.seat === link.id), p = f && v.people.find((q) => q.id === f.mark); if (p?.prize) payPrize(s.id, p.prize); };
    const lead = () => { // the boss's computer runs the race, so it has to be somebody who is in it: whoever sits at the host's computer, if possible
      if (!link.isBoss || link.race) return; const s = sound(link.season) ? link.season : null, v = standing(s), fs = faces(s, link.riders), can = !v || v.over ? fs : fs.filter((f) => f.state === 'in' || f.state === 'new'), home = (f) => link.rider(f.seat)?.home;
      if (!can.length || can.some((f) => f.seat === link.id && (home(f) || !can.some(home)))) return; link.send('boss', { to: (can.find(home) || can[0]).seat });
    };
    const look = () => { setCrowd(link.riders.length); file(); paid(); lead(); };
    const off = [link.on('room', look), link.on('season', look), link.on('you', look), link.on('race', ({ setup }) => {
      if (!soundSetup(setup) || !setup.grid.some((g) => g.human === link.id)) return;
      after.current = null; setNet({ link, setup, season: link.season, seat: link.id }); call.current(setup);
    })];
    // gone to another page: give the seat back at once, browsers keep the line open for a while
    const bye = () => link.close(true), again = (e) => { if (e.persisted) window.location.reload(); }; window.addEventListener('pagehide', bye); window.addEventListener('pageshow', again);
    look(); return () => { window.removeEventListener('pagehide', bye); window.removeEventListener('pageshow', again); off.forEach((f) => f()); link.close(); };
  }, [link]);
  return {
    link, net, crowd,
    aim: (h) => { how.current = h; },
    sit: () => { link?.close(); const h = how.current, card = lanCard(); if (h?.host) { const door = new Door(); setLink(new Link(card, () => door.near(), { door })); } else setLink(h?.code ? new Link(card, () => dial(h.code), { code: h.code }) : new Link(card)); }, leave: () => { setLink(null); setNet(null); after.current = null; },
    // the results are in: everybody works out the same season, the boss writes it down. -> that season
    done: (rows) => { const a = (after.current = settle(net.season, net.setup, rows)); if (link.isBoss) { if (a !== net.season) link.send('season', { season: a }); link.send('race', { setup: null }); } setNet({ ...net, after: a }); return a; },
    drop: () => { if (link?.isBoss && link.race) link.send('race', { setup: null }); setNet(null); }, // out in the middle: without the boss there is no race
  };
}

// ---- pages that say one thing -------------------------------------------------
function Say({ tag, title, children, items, onEsc, back = 'neo', test, right = null }) {
  return (
    <div className="mm rr rr-champ sn-end ln-say" style={grunge().vars} data-testid={test}>
      <img className="rr-back" src={plateFull(back)} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /><div className="mm-shade" /><div className="mm-grain" />
      <div className="rr-left"><div className="mm-tag">{tag}</div><h2 className="mm-title">{title}</h2><div className="ln-text">{children}</div><Choices items={items} onEsc={onEsc} /></div>
      {right}
    </div>
  );
}

// Somebody, or their pay, came with the address (takeHash in travel.js). Outside
// the session, because it changes who is playing. onDone('lan' | null)
export function Arrival({ came, onDone }) {
  const [is, setIs] = useState({ at: 'wait' }), [busy, setBusy] = useState(false), once = useRef(false);
  const enter = (p) => { const r = moveIn(p, came.from); if (r) { if (r.back) setIs({ at: 'owed', n: r.back, name: p.name }); else onDone('lan'); } else setIs({ at: 'room' }); };
  useEffect(() => {
    if (once.current) return; once.current = true;
    (async () => {
      if (came.what === 'home') { const g = await unload(came.text); setIs({ at: 'home', g }); return; }
      if (came.what === 'lan') { setIs({ at: 'ask', to: place(came.text, 0) }); return; }
      const [h, p] = await Promise.all([hosted(4000), openRider(came.text)]); if (!h) setIs({ at: 'nohost' }); else if (!p) setIs({ at: 'broken' }); else if (native() && me().id !== p.me.id) setIs({ at: 'who', p, here: native() }); else enter(p);
    })();
  }, []);
  const on = (line) => [{ name: 'CONTINUE', line, go: () => onDone(null), test: 'go-on' }];
  if (is.at === 'wait') return <Say tag="ON THE WAY" title="JUST ARRIVING" items={[]} test="arriving" />;
  if (is.at === 'home') return !is.g ? <Say tag="PAY" title="THIS IS NOT YOUR PAY" items={on()} test="pay-none"><p>This pay belongs to a rider who did not leave from this page. Nothing was added.</p></Say>
    : <Say tag="WELCOME BACK" title={is.g.added ? `+${many(is.g.added)} XP` : 'NOTHING NEW'} items={on()} test="pay-home"><p data-testid="pay-line">{is.g.added ? `${is.g.name || loadProfile().name} earned this in the championship with friends and is now level ${is.g.level}.` : `You have this pay already. You are level ${is.g.level}.`}</p></Say>;
  if (is.at === 'nohost') return <Say tag="NO RACE HERE" title="NOBODY IS HOSTING" items={on()} test="no-host"><p>This page does not host races, so your rider could not be copied to it. The one at home is unchanged.</p></Say>;
  if (is.at === 'broken') return <Say tag="NO RACE YET" title="THE COPY FAILED" items={on('Go back to your own page and try again')} test="broken"><p>Your rider could not be copied. The one at home is unchanged.</p></Say>;
  if (is.at === 'room') return <Say tag="NO RACE YET" title="NO SPACE LEFT" items={on()} test="no-room"><p>This browser has no space for another rider, so nothing was changed.</p></Say>;
  if (is.at === 'owed') return <Say tag={is.name} title={`+${many(is.n)} XP`} items={[{ name: 'TO THE OTHERS', go: () => onDone('lan'), test: 'go-on' }]} test="owed"><p>You earned this here last time and did not take it home. You have it again.</p></Say>;
  if (is.at === 'who') return (
    <Say tag="TWO RIDERS, ONE PAGE" title="WHO IS RIDING?" test="who-rides" items={[{ name: is.p.name, line: `Has just arrived. ${getBike(is.p.bike).name}, level ${is.p.level}`, go: () => enter(is.p), test: 'ride-new' }, { name: is.here, line: 'Was here before', go: () => onDone('lan'), test: 'ride-old' }]}>
      <p>If {is.p.name} rides, {is.here} is kept safely and can come back at any time.</p>
    </Say>
  );
  const name = loadProfile().name, away = () => onDone(null); // came.what is 'lan': somebody over there wants to ride as the rider who lives here
  if (!is.to) return <Say tag="WITH FRIENDS" title="NOT ON YOUR WI-FI" items={on()} test="bad-place"><p>Your rider can only be copied to a computer on the same network, and this address is on another one.</p></Say>;
  if (!name) return <Say tag="WITH FRIENDS" title="THERE IS NO RIDER HERE" test="no-rider" items={[{ name: 'MAKE A RIDER', line: 'Then CHAMPIONSHIP, WITH FRIENDS, JOIN', go: () => { keepPlace(is.to); onDone(null); }, test: 'make-rider' }, { name: 'GO BACK', line: 'And start there with a new rider', go: () => { location.href = `http://${is.to}/`; }, test: 'go-back' }]}><p>This browser has no rider on this page. If you play on another page or in another browser, open the address there: {is.to}</p></Say>;
  return (
    <Say tag="WITH FRIENDS" title={`TAKE ${name} WITH YOU?`} test="ask-go" onEsc={away} items={[{ name: busy ? 'ON THE WAY' : 'COPY MY RIDER', line: `To ${is.to}`, go: async () => { if (busy) return; setBusy(true); keepPlace(is.to); location.href = await wayTo(is.to); }, test: 'go-there' }, { name: 'STAY HERE', go: away, test: 'stay-here' }]}>
      <p>A copy goes to {is.to}, a computer on your own network, with your bikes, guns, clothes and skills. Nothing changes here, and what you earn there you can take home.</p>
    </Say>
  );
}

// ---- the way in -----------------------------------------------------------------
const PAD = [...'1234567890', '.', ':', 'DEL'];
const LOCAL = !!place(location.host, 80); // this page comes from a computer on the network, not from the website
// Open a room in this page, or go to somebody else's. A stick, keys, a mouse and
// thumbs all reach everything. The third way needs no internet at all.
function Way({ host, onLobby, onBack }) {
  const [at, setAt] = useState(() => (isTouchDevice() || !canHost() ? 'join' : 'host')), [text, setText] = useState(''), [plain, setPlain] = useState(false), [cell, setCell] = useState(null), [no, setNo] = useState(false), [busy, setBusy] = useState(false), born = useRef(performance.now()), keys = useRef(null), here = useRef(null);
  const name = loadProfile().name, ways = ['host', 'join', 'plain'], aim = (k) => { if (k !== at) { play('move'); setAt(k); } setCell(null); };
  const open = () => { if (!canHost()) { play('back'); return; } play('launch'); onLobby({ host: true }); }, join = () => { const c = codeIn(text); if (c && canHost()) { play('launch'); onLobby({ code: c }); } else go(place(text)); };
  const go = async (to) => { if (busy) return; if (!to) { play('back'); setNo(true); setCell(0); return; } play('launch'); setBusy(true); keepPlace(to); location.href = name && to !== location.host ? await wayTo(to) : `http://${to}/`; setTimeout(() => setBusy(false), 4000); };
  const type = (c) => { play('move'); setNo(false); setAt('join'); setText((t) => (c === 'DEL' ? t.slice(0, -1) : `${t}${c}`.slice(0, 40))); };
  const ok = () => { if (at === 'host') open(); else if (at === 'plain') { play('pick'); setPlain(true); } else if (cell != null) type(PAD[cell]); else join(); };
  keys.current = (e) => {
    if (plain || e.metaKey || e.ctrlKey || e.altKey) return; const n = PAD.length, arrow = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' }[e.key];
    if (!arrow && !['Enter', 'Escape', 'Backspace', ' '].includes(e.key) && e.key.length > 1) return; if (e.key === 'Enter' && document.activeElement?.matches?.('.mm button:focus-visible')) return;
    e.preventDefault(); if (performance.now() - born.current < 200) return;
    if (e.key === 'Escape') { if (!e.repeat) { play('back'); onBack(); } } else if (e.key === 'Enter' || (e.key === ' ' && at !== 'join')) { if (!e.repeat) { ok(); } }
    else if (e.key === 'Backspace') { if (at === 'join' && text) { type('DEL'); setCell(null); } else if (!e.repeat) { play('back'); onBack(); } }
    else if (!arrow) { if (/[a-z0-9.:,-]/i.test(e.key)) { type(e.key.toLowerCase()); setCell(null); } } // whoever types wants ENTER to mean go
    else if (at === 'join' && cell != null) { play('move'); if (arrow === 'd') setCell(null); else if (arrow === 'u') { if (cell > 6) setCell(cell - 7); else aim('host'); } else setCell((cell + (arrow === 'r' ? 1 : n - 1)) % n); }
    else if (at === 'join' && arrow === 'u') { play('move'); setCell(4); }
    else { const i = ways.indexOf(at) + (arrow === 'l' || arrow === 'u' ? -1 : 1); if (ways[i]) aim(ways[i]); }
  };
  useEffect(() => {
    const f = (e) => keys.current(e), p = (e) => { const t = (e.clipboardData?.getData('text') || '').trim(); if (t) { setAt('join'); setNo(false); setText(codeIn(t) || place(t) || t.slice(0, 40)); } }; window.addEventListener('keydown', f); window.addEventListener('paste', p); return () => { window.removeEventListener('keydown', f); window.removeEventListener('paste', p); };
  }, []);
  const press = (fn) => (e) => { e.stopPropagation(); if (e.detail) e.currentTarget.blur(); fn(); }, plate = (k) => ({ className: `sn-plate ${k === 'join' ? 'last' : ''} ${at === k ? 'on' : ''}`, onPointerEnter: (e) => { if (e.pointerType === 'mouse' && at !== k) aim(k); }, onClick: () => aim(k) });
  if (plain) { const last = lastPlace(); return (
    <Say tag="WITH FRIENDS" title="NO INTERNET?" test="lan-plain" onEsc={() => setPlain(false)} items={[{ name: 'TO THE LOBBY', line: `Opens localhost:${PORT}`, go: () => go(`localhost:${PORT}`), test: 'host-go' }, last && last !== `localhost:${PORT}` && { name: 'BACK TO WHERE YOU WERE', line: last, go: () => go(last), test: 'last-go' }, host && { name: 'ONLY THIS COMPUTER', line: 'Several windows on this computer, one rider in each', go: () => onLobby(null), test: 'way-stay' }, { name: 'BACK', go: () => setPlain(false), test: 'plain-back' }].filter(Boolean)}>
      <p>One computer can also host with the folder of the game itself. Then nobody needs the internet, only the same Wi-Fi.</p>
      <p>On a Mac, double-click <b>Host on Wi-Fi.command</b> in that folder. On other computers, type <b>npm run lan</b> in a terminal there. A window opens and shows an address. Leave it open and go to the lobby. The others type that address under JOIN.</p>
    </Say>
  ); }
  return (
    <div className="mm ready view-season ln-page" style={grunge().vars} data-testid="lan-way" ref={here}>
      <img className="rr-back" src={plateFull('riviera')} alt="" /><div className="mm-shade" /><div className="mm-grain" />
      <div className="mm-stage"><section className="sn ln-way">
        <header><button className="mm-back" onClick={press(() => { play('back'); onBack(); })} data-testid="lan-back"><i>‹</i> BACK</button><h2 className="mm-title">WITH FRIENDS</h2><p>Two to four players ride one championship, each on their own screen, in one room or in different towns. One of you hosts, and the others join.</p></header>
        <div className={`sn-two ${isTouchDevice() ? 'thumbs' : ''}`}>
          <article {...plate('host')} data-testid="way-host">
            <img src={plateFull('quarry')} alt="" draggable={false} />
            <div className="sn-in"><h3>HOST</h3>
              <p>You get a number, and the others type it in.</p>
              <p>The race runs on your page, so keep it open. The best host is the player with the fastest computer and the best connection.</p>
              <nav><button className={`sn-go ${at === 'host' ? 'on' : ''}`} onClick={press(() => { setAt('host'); open(); })} data-testid="room-go"><span>OPEN A ROOM</span></button></nav>
              <small>{canHost() ? `${name || 'Your rider'} takes part with all bikes and guns.` : 'This browser cannot open a room.'}</small></div>
          </article>
          <article {...plate('join')} data-testid="way-join">
            <img src={plateFull('corniche')} alt="" draggable={false} />
            <div className="sn-in"><h3>JOIN</h3>
              <p>Type the number from the host’s screen, or point your phone at the code there.</p>
              <div className={`ln-type ${no ? 'no' : ''}`} data-testid="join-text" aria-live="polite">{text ? <span>{/^\d{4,6}$/.test(text) ? spell(text) : text}</span> : <em>482 913</em>}<i /></div>
              <div className="ln-pad">{PAD.map((c, i) => <button key={c} className={`${at === 'join' && cell === i ? 'on' : ''}`} aria-label={c === 'DEL' ? 'delete' : c} onClick={press(() => type(c))} data-testid={`pad-${c}`}>{c}</button>)}</div>
              <nav><button className={`sn-go ${at === 'join' && cell == null ? 'on' : ''}`} onClick={press(() => { setAt('join'); join(); })} data-testid="join-go"><span>{busy && at === 'join' ? 'ON THE WAY' : 'JOIN'}</span></button></nav>
              <small className={no ? 'no' : ''}>{no ? 'This is not a room number. A room number has six digits, for example 482 913.' : `An address like 192.168.1.5:${PORT} works here as well.`}</small></div>
          </article>
        </div>
        <button className={`ln-stay ${at === 'plain' ? 'on' : ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') aim('plain'); }} onClick={press(() => { play('pick'); setPlain(true); })} data-testid="way-plain"><b>NO INTERNET?</b><span>A room needs the internet for a moment, so that you can find each other. There is also a way without it, on one Wi-Fi.</span></button>
      </section>
        {!isTouchDevice() && <footer className="mm-keys"><span className="mm-key"><b>←→</b>Host or join</span><span className="mm-key"><b>0–9</b>Type the number</span><span className="mm-key"><b>ENTER</b>Go</span><span className="mm-key"><b>ESC</b>Back</span></footer>}
      </div>
    </div>
  );
}

// ---- the lobby ---------------------------------------------------------------------
function Code({ text }) { const q = useMemo(() => { try { return qr(text); } catch { return null; } }, [text]); return q && <svg className="ln-qr" viewBox={`-3 -3 ${q.n + 6} ${q.n + 6}`} role="img" aria-label={`Code for ${text}`} shapeRendering="crispEdges" data-testid="qr"><rect x="-3" y="-3" width={q.n + 6} height={q.n + 6} fill="#efe6d2" /><path d={q.path} fill="#140b05" /></svg>; }

// a notch for every road, a helmet for every rider; the people among them are amber
function Marks({ v }) {
  if (v.kind === 'full') return <div className="sn-marks races" aria-hidden="true">{v.tracks.map((id, i) => <i key={id} className={i > v.race ? '' : i === v.race ? 'now' : 'done'} />)}</div>;
  const mates = v.people.filter((p) => !p.out).length; return <div className="sn-marks" aria-hidden="true">{Array.from({ length: RIDERS.last }, (_, i) => <svg key={i} viewBox="0 0 24 24" className={i < mates ? 'me' : i < v.left ? '' : 'gone'}><path d={LID} fillRule="evenodd" /></svg>)}</div>;
}
const whereIn = (v) => (v.over ? 'The season is over' : `Race ${v.race + 1} of ${v.total}`);

function Seat({ f, r, c, me: mine, boss, v, riding, i, none }) {
  if (!r) return <div className="ln-seat free" style={{ '--i': i }}><span>{none}</span></div>;
  const p = v?.people.find((q) => q.id === f.mark), src = pic(c), mark = riding ? 'RIDING' : f.state === 'out' ? 'OUT' : f.state === 'late' ? 'NEXT SEASON' : boss ? 'HOST' : r.ready ? 'READY' : 'NOT READY';
  return (
    <div className={`ln-seat ${mine ? 'me' : ''} ${mark === 'READY' || mark === 'RIDING' ? 'ok' : ''}`} style={{ '--i': i }} data-testid={`seat-${r.id}`}>
      {src && <img src={src} alt="" draggable={false} />}
      <em className={mark === 'HOST' ? 'boss' : mark === 'READY' || mark === 'RIDING' ? 'yes' : ''}>{mark}</em>
      <div><b>{f.name}</b><span>{c.bike.name}</span>{p && v.race > 0 && <small>{v.kind === 'full' ? `${ord(p.place)}, ${pts(p.pts)}` : p.out ? `${ord(p.place)} of ${RIDERS.last}` : v.over ? 'the last one left' : 'still in the season'}</small>}</div>
    </div>
  );
}

function Lobby({ link, host, onSit, onGarage, onRider, onLeave, onWay }) {
  const [, draw] = useReducer((n) => n + 1, 0), [live, setLive] = useState(null), [mode, setMode] = useState(null), [stranger, setStranger] = useState(false), trip = visiting(), aside = asideName();
  useEffect(() => {
    if (!link) { onSit(); return; } const card = lanCard(); if (JSON.stringify(card) !== JSON.stringify(link.card)) link.setCard(card); // back from the garage in something else
    const off = [link.on('state', draw), link.on('door', draw), link.on('you', draw), link.on('room', draw), link.on('season', draw), link.on('race', () => { setLive(null); setMode(null); draw(); }), link.on('live', (m) => { if (Array.isArray(m.order) && link.race && m.n === link.race.n) setLive(m); })]; draw(); return () => off.forEach((f) => f());
  }, [link]);
  const riders = link?.riders || [], season = sound(link?.season) ? link.season : null, v = useMemo(() => standing(season), [season]), fs = faces(season, riders), cards = useMemo(() => new Map(riders.map((r) => [r.id, readCard(r.card)])), [JSON.stringify(riders.map((r) => [r.id, r.card]))]);
  useEffect(() => shootRides([...cards.values()], draw), [cards]);

  const state = link?.state || 'calling', isBoss = !!link?.isBoss, mine = fs.find((f) => f.seat === link?.id), my = riders.find((r) => r.id === link?.id), bossFace = fs.find((f) => f.seat === link?.boss), racing = link?.race && soundSetup(link.race) ? link.race : null, out = new Set((racing?.grid || []).filter((g) => g.human).map((g) => g.human));
  const can = fs.filter((f) => f.state === 'in' || f.state === 'new'), going = riders.filter((r) => r.ready || r.id === link?.id), slow = can.filter((f) => f.seat !== link?.id && !riders.find((r) => r.id === f.seat)?.ready).map((f) => f.name), may = season ? mayStart(season, going) : null, on = v && !v.over;
  const start = () => { const setup = makeRace(season, going, loadSettings()); if (setup?.grid.some((g) => g.human === link.id)) { play('launch'); link.send('race', { setup }); } setMode(null); };
  const open = (kind) => { play('launch'); link.send('season', { season: newSeason(kind, riders, season) }); setMode(null); };
  const leave = () => { play('back'); onLeave(); };
  const maybe = !stranger && mine && (mine.state === 'new' || mine.state === 'late') && mine.maybe;

  // ---- what you can do, one thing under the other
  let items, say, ask = null; const rest = [{ name: 'GARAGE', line: 'Bike, guns, clothes', go: () => { link.send('ready', { on: false }); onGarage(); }, test: 'lan-garage' }, { name: 'RIDER', line: trip ? `${loadProfile().name}, visiting` : 'Who rides on this page', go: () => setMode('rider'), test: 'lan-rider' }], end = { name: 'LEAVE', line: trip?.earned >= 1 ? `With ${many(Math.round(trip.earned))} experience to take home` : null, go: () => setMode('leave'), test: 'lan-leave' };
  if (state === 'full') { say = `There are ${link.riders.length || 4} riders in this room already, and there is no more space. Somebody has to leave first.`; items = [{ name: 'TRY AGAIN', go: onSit, test: 'lan-again' }, { name: 'BACK', go: leave, test: 'lan-leave' }]; }
  else if (state === 'lost') { say = LOST[link.why]?.(link.code) || 'The connection to the host is lost. Ask whether the game is still open there, and whether you are both on the same Wi-Fi.'; items = [...(link.why === 'nobody' ? [{ name: 'ANOTHER NUMBER', go: () => { play('back'); onWay(); }, test: 'lan-number' }] : []), { name: 'TRY AGAIN', go: onSit, test: 'lan-again' }, { name: 'BACK', go: leave, test: 'lan-leave' }]; }
  else if (state !== 'on' || !my) { say = riders.length ? 'The connection is lost. Trying again.' : link?.hosting ? 'Opening the room.' : link?.code ? `Connecting to ${spell(link.code)}.` : 'Connecting to the host.'; items = [{ name: 'BACK', go: leave, test: 'lan-leave' }]; }
  else if (maybe) { const p = v.people.find((q) => q.id === maybe.id); ask = 'you'; say = `A rider called ${maybe.name} is already in this season${!v.race || !p ? '' : p.out ? ' and is out' : v.kind === 'full' ? `, ${ord(p.place)} with ${pts(p.pts)}` : ' and still in it'}. Is that you?`; items = [{ name: 'YES, THAT IS ME', go: () => { callMe(maybe.id); link.setCard(lanCard()); }, test: 'maybe-yes' }, { name: 'NO, I AM SOMEBODY ELSE', go: () => setStranger(true), test: 'maybe-no' }]; }
  else if (mode === 'leave') {
    say = link.hosting ? `${riders.length > 1 ? 'You are the host. If you leave, the room closes for everybody. ' : ''}The season is saved in this browser, so you can continue it on another day.` : isBoss && riders.length > 1 ? 'If you leave, somebody else decides when to start. The season is saved on the host’s computer.' : 'The season is saved on the host’s computer, and you can come back to it at any time.';
    items = [trip && { name: 'TAKE THE PAY HOME', line: trip.earned >= 1 ? `With ${many(Math.round(trip.earned))} experience, to ${short(trip.from || homePage())}` : `To ${short(trip.from || homePage())}`, go: async () => { location.href = await wayHome(); }, test: 'go-home' }, { name: 'MENU', line: 'Of this page', go: leave, test: 'leave-menu' }, { name: 'STAY', go: () => setMode(null), test: 'leave-no' }].filter(Boolean);
  } else if (mode === 'rider') {
    say = trip ? `${loadProfile().name} is a copy of your rider at ${short(trip.from || homePage())}. You can take home what you earn here. What you buy here stays here.` : `${loadProfile().name} is saved on this page, in this browser.`;
    items = [!trip && LOCAL && { name: 'COPY MY RIDER TO THIS PAGE', line: short(homePage()), go: () => { location.href = wayForRider(); }, test: 'bring-rider' }, { name: 'NAME AND BODY', go: () => { link.send('ready', { on: false }); onRider(); }, test: 'lan-setup' }, aside && { name: `BACK TO ${aside}`, line: trip?.earned >= 1 ? 'Your pay is kept here until you come back' : `${loadProfile().name} leaves this page`, go: () => { if (bringBack()) onRider('changed'); }, test: 'bring-back' }, { name: 'BACK', go: () => setMode(null), test: 'rider-back' }].filter(Boolean);
  } else if (racing) { say = mine && out.has(mine.seat) ? 'You are out of this race. The others are still riding.' : `The others are riding.${mine?.state === 'out' ? '' : mine?.state === 'late' ? ' You can take part in the next season.' : ' You can take part in the next race.'}`; items = [...rest, end]; }
  else if (isBoss && (mode?.kind)) { ask = 'throw'; say = `Do you want to delete the old season? It is at race ${v.race + 1} of ${v.total}, and you cannot get it back.`; items = [{ name: 'KEEP IT', go: () => setMode(null), test: 'throw-no' }, { name: 'DELETE IT', line: `And start ${FORMATS[mode.kind].name}`, go: () => open(mode.kind), test: 'throw-yes' }]; }
  else if (isBoss && (mode === 'pick' || !on)) { const pick = (kind) => () => (on && v.race ? setMode({ kind }) : open(kind)); say = v?.over && mode !== 'pick' ? 'This season is over. What kind of season should the next one be?' : 'You are the host. What kind of season should it be?'; items = [{ name: FORMATS.full.name, line: `${TRACKS.length} races, points`, go: pick('full'), test: 'new-full' }, { name: FORMATS.last.name, line: '16 races, and one rider is out after each', go: pick('last'), test: 'new-last' }, ...(on ? [{ name: 'KEEP THIS ONE', go: () => setMode(null), test: 'pick-back' }] : [...rest, end])]; }
  else if (isBoss && mode === 'slow') { ask = 'slow'; say = `${list(slow)} ${slow.length > 1 ? 'are' : 'is'} not ready yet.`; items = [{ name: 'WAIT', go: () => setMode(null), test: 'slow-wait' }, ...(may.ok ? [{ name: 'START ANYWAY', line: `${list(slow)} will not be in this race`, go: start, test: 'slow-go' }] : [])]; }
  else if (isBoss && mode === 'alone') { ask = 'alone'; say = `The only ${may.away.length > 1 ? 'riders' : 'rider'} left to race against ${may.away.length > 1 ? 'are' : 'is'} ${list(may.away)}, and not here today. Wait for another day, or decide the season now.`; items = [{ name: 'WAIT', go: () => setMode(null), test: 'alone-wait' }, { name: 'DECIDE IT NOW', line: `${list(may.away)} ${may.away.length > 1 ? 'go' : 'goes'} home`, go: () => { play('launch'); link.send('season', { season: walkover(season, going) }); setMode(null); }, test: 'alone-go' }]; }
  else if (isBoss && may.why === 'nobody') { say = `${mine?.state === 'out' ? 'You are out' : 'This season started without you'}, and nobody who is still in it is here.`; items = [{ name: 'NEW SEASON', line: 'Start from the beginning', go: () => setMode('pick'), test: 'lan-new' }, ...rest, end]; }
  else if (isBoss) {
    const go = () => { if (slow.length) setMode('slow'); else if (may.why === 'alone') setMode('alone'); else start(); };
    say = may.why === 'alone' && !slow.length ? `${list(may.away)} ${may.away.length > 1 ? 'are' : 'is'} not here, and there is nobody else left to race against.` : slow.length ? `Waiting for ${list(slow)}.` : riders.length > 1 ? 'Everybody is ready. Start when you like.' : 'Nobody else is here yet. If you start now, you ride against the computer.'; items = [{ name: `START RACE ${v.race + 1}`, line: nameOf(v.road), go, test: 'lan-start' }, ...rest, { name: 'NEW SEASON', line: 'Start from the beginning', go: () => setMode('pick'), test: 'lan-new' }, end];
  } else {
    const rides = mine?.state === 'in' || mine?.state === 'new', b = bossFace?.name || 'The host'; say = !on ? `${b} is choosing the kind of season.` : !rides ? (mine?.state === 'out' ? 'You are out of this season. You can watch the others from here.' : 'This season has started without you. You can watch it, and take part in the next one.') : my.ready ? `You are ready. ${b} starts the race.` : `${b} starts the race when everybody is ready.`;
    items = [...(rides && on ? [{ name: my.ready ? 'NOT READY' : 'READY', line: my.ready ? 'Wait for me' : null, go: () => link.send('ready', { on: !my.ready }), test: 'lan-ready' }] : []), ...rest, end];
  }
  const legend = [['↑↓', 'Select'], ['ENTER', 'Choose'], ['ESC', mode ? 'Back' : 'Leave']], back = () => (mode ? setMode(null) : state === 'on' && my ? setMode('leave') : leave()), url = link?.at?.[0] && `http://${link.at[0]}${location.port ? `:${location.port}` : ''}`, order = live?.order?.filter((r) => typeof r?.name === 'string').slice(0, RIDERS.last) || null, scene = racing ? racing.trackId : v?.road || (v?.over ? v.tracks[v.race - 1] : 'neo') || v?.tracks.at(-1);
  return (
    <div className="mm ready ln-page ln-lobby" style={grunge().vars} data-testid="lobby" data-state={state}>
      <img className="rr-back" key={scene} src={plateFull(scene)} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /><div className="mm-shade" /><div className="mm-grain" />
      <div className="ln-all">
        <header><h2 className="mm-title">WITH FRIENDS</h2><p className={ask || state !== 'on' ? 'ask' : ''} data-testid="lan-say" role="status">{whole(say)}</p></header>
        <div className="ln-seats">{[1, 2, 3, 4].map((n, i) => { const r = state !== 'lost' && riders.find((q) => q.id === n); return <Seat key={n} i={i} r={r} f={r && fs.find((f) => f.seat === n)} c={r && cards.get(n)} me={n === link?.id} boss={n === link?.boss} v={v} riding={!!racing && out.has(n)} none={state === 'full' ? 'TAKEN' : state === 'on' ? 'FREE' : ''} />; })}</div>
        <aside className="mm-sheet ln-door" data-testid="lan-door">
          {link?.code ? (state === 'lost' || state === 'full' ? <div><small>THE NUMBER</small><b className="ln-code">{spell(link.code)}</b></div> : <RoomNumber link={link} />) : url ? <><Code text={url} /><div><small>THE OTHERS OPEN</small><b data-testid="lan-address">{short(url)}</b><span>in a browser on the same Wi-Fi, or point a phone at the code.</span></div></>
            : host?.shut ? <div><small>ONLY THIS COMPUTER</small><span>Nobody else can open this page. To ride with others, host a room or join one.</span><button className="ln-link" onClick={(e) => { e.currentTarget.blur(); play('pick'); onWay(); }} data-testid="door-way">HOST OR JOIN</button></div>
              : <div><small>NO NETWORK</small><span>This computer is not connected to a network, so nobody can find it.</span></div>}
        </aside>
        <section className="ln-road">
          <img src={plateFull(scene)} alt="" draggable={false} />
          <div>{v ? <><small>{FORMATS[v.kind].name}</small><h3>{v.over ? (v.champion ? `${v.champion} WINS` : 'NOBODY IS LEFT') : nameOf(racing?.trackId || v.road)}</h3><Marks v={v} /><p><b>{whereIn(v)}</b> <span>{v.kind === 'last' && !v.over ? (v.left === 2 ? 'Two riders are left.' : `${v.left} riders left.`) : v.over ? '' : FORMATS.full.rule}</span></p></> : <><small>NO SEASON YET</small><h3>ONE SEASON FOR ALL OF YOU</h3><p>Players take the places of the slowest computer riders and start at the back. The season is saved on the host’s computer, so you can continue it on another day.</p></>}</div>
        </section>
        <section className="mm-sheet rr ln-table">
          {racing ? <><h3>{nameOf(racing.trackId)}{Number.isFinite(live?.left) && <em>{Math.max(0, live.left).toFixed(1)} km to go</em>}</h3>{order ? <Board rows={order.map((r, i) => ({ n: i + 1, name: r.name, as: r.name, pal: !!r.human, me: r.name === mine?.name, out: !!r.out, value: r.out ? 'OUT' : '' })).filter((r, i) => i < 6 || r.pal)} /> : <p>The race is running. The first results will be here in a moment.</p>}</>
            : v?.race ? <><h3>{v.kind === 'full' ? `POINTS AFTER ${v.race} OF ${v.total}` : 'WHO IS STILL IN THE SEASON'}</h3><Board rows={rowsOf(v, mine?.name, 8)} /></>
              : <><h3>HOW IT WORKS</h3><p>{v ? FORMATS[v.kind].line : 'The host chooses the kind of season and starts every race.'}</p><p>Every race gives you experience as usual, and there is a prize at the end of the season.</p><p>If you miss a race, the season goes on. {v?.kind === 'last' ? 'You are not out because of that.' : v ? 'You only get no points for it.' : 'You can come back at any time.'}</p></>}
        </section>
        <Choices key={`${state}${typeof mode === 'object' ? mode?.kind : mode}${!!maybe}${!!racing}${isBoss}`} items={items} onEsc={() => { play('back'); back(); }} />
      </div>
      {link ? <Chatter link={link} keys={legend} /> : !isTouchDevice() && <Legend keys={legend} />}
    </div>
  );
}

// 'Wi-Fi' stays on one line
const whole = (t) => (typeof t === 'string' ? t.split('Wi-Fi').flatMap((s, i) => (i ? [<span key={i} className="ln-one">Wi-Fi</span>, s] : [s])) : t);
// why there is no line, when the line knows
const LOST = {
  nobody: (c) => `Nobody answers at ${spell(c)}. Check the number, and ask whether the host’s page is still open.`,
  offline: () => 'This page cannot reach the website at the moment, and it needs the website to find the host.',
  blocked: () => 'The host is there, but your two networks do not allow a direct connection. This is often so with mobile data, in offices and on guest Wi-Fi. Try another network, or the same Wi-Fi. On a Mac, also allow your browser in System Settings, Privacy & Security, Local Network.',
  many: () => 'There were too many wrong numbers. Wait ten minutes, and then try again.',
  shut: () => 'The host has closed the room. The season is saved there, and you can continue it on another day.',
};
// the number of a room, for whoever is still missing
function RoomNumber({ link }) {
  const [, tick] = useReducer((n) => n + 1, 0); useEffect(() => { const iv = setInterval(tick, 2000); return () => clearInterval(iv); }, []);
  const s = link.door?.state || 'open', ms = !link.hosting && link.state === 'on' ? Math.round(link.rtt * 1000) : null, here = /^(localhost|127\.)/.test(location.hostname);
  if (s === 'opening') return <div><small>THE NUMBER</small><span>It will be here in a moment.</span></div>;
  if (s === 'offline') return <div data-testid="door-offline"><small>NO NUMBER YET</small><span>This page cannot reach the website, so nobody can find you. It keeps trying. To play without the internet, host with the folder of the game.</span></div>;
  return <>{!here && <Code text={`${location.origin}/#join=${link.code}`} />}<div><small>THE OTHERS TYPE IT</small><b className="ln-code" data-testid="lan-code">{spell(link.code)}</b><span>{here ? 'in another window on this computer, under WITH FRIENDS.' : `at ${location.host}, under WITH FRIENDS, or point a phone at the code.`}{link.hosting && ' Keep this page open.'}{ms !== null && ` Your connection to the host takes ${ms}\u00a0ms${ms > 180 ? ', which is slow' : ''}.`}</span></div></>;
}

// Everything that is not the race itself. host: what hosted() said, null on a
// page that hosts nothing. straight: this visitor came to ride, not to look.
export default function Lan({ link, host, straight = false, called = false, onAim, onSit, onGarage, onRider, onBack }) {
  const [way, setWay] = useState(!link && !called && (!host || (host.shut && !straight)));
  useEffect(() => { const f = (e) => { if (e.key.toLowerCase?.() === 'm' && !e.metaKey && !e.ctrlKey) toggleMute(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  if (way) return <Way host={host} onLobby={(h) => { onAim(h); setWay(false); }} onBack={onBack} />;
  if (!loadProfile().name) return (
    <Say tag="WITH FRIENDS" title="WHO IS RIDING?" test="lan-who" onEsc={onBack} items={[...(LOCAL ? [{ name: 'COPY MY RIDER TO THIS PAGE', line: short(homePage()), go: () => { location.href = wayForRider(); }, test: 'bring-rider' }] : []), { name: 'NEW RIDER', line: 'Starts with the first bike', go: () => onRider(), test: 'new-rider' }]}>
      {!LOCAL ? <p>{called ? 'Your friends are waiting for you. ' : ''}There is no rider in this browser yet. If you play in another one, open the page there.</p> : <p>If you have played before, you can copy your rider to this page, with bikes, guns, clothes and skills. The one at home stays as it is.</p>}
    </Say>
  );
  return <Lobby link={link} host={host} onSit={onSit} onGarage={onGarage} onRider={onRider} onLeave={onBack} onWay={() => { onBack('way'); setWay(true); }} />;
}

// After the results: the season as it stands now, and at its end who won it.
export function SharedTable({ season, link, onDone }) {
  const v = useMemo(() => standing(season), [season]), f = v && faces(season, link?.riders || []).find((q) => q.seat === link?.id), p = v?.people.find((q) => q.id === f?.mark); useEffect(() => { if (!v) onDone(); }, []); if (!v) return null;
  const won = v.over && p && v.champion === p.name, left = v.people.filter((q) => !q.out);
  const title = v.over ? (won ? 'CHAMPION' : v.champion || 'NOBODY IS LEFT') : v.kind === 'full' ? `${v.race} OF ${v.total}` : `${v.left} LEFT`;
  const say = v.over ? (won ? 'You have won the championship.' : v.champion ? `${v.people.some((q) => q.name === v.champion) ? 'They win the championship' : 'They win the championship against all of you'}.${p?.place ? ` You came ${ord(p.place)}.` : ''}` : 'All of you are out. The computer riders finish the season without you.')
    : v.kind === 'full' ? `${v.table[0].name} leads with ${pts(v.table[0].pts)}.${p?.rides && v.table[0].name !== p.name ? ` You are ${ord(p.place)}.` : ''} Next: ${nameOf(v.road)}.` : `${left.length ? `${list(left.map((q) => q.name))} ${left.length > 1 ? 'are' : 'is'} still in it.` : ''} Next: ${nameOf(v.road)}.`;
  return (
    <div className="mm rr rr-champ sn-end ln-after" style={grunge().vars} data-testid="shared-table">
      {link && <Chatter link={link} />}
      <img className="rr-back" src={plateFull(v.tracks[Math.max(0, v.race - 1)])} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /><div className="mm-shade" /><div className="mm-grain" />
      <div className="rr-left"><div className="mm-tag">{FORMATS[v.kind].name}</div><h2 className="mm-title">{title}</h2><p className="mm-sub">{say}</p>
        {p?.prize > 0 && <p className="sn-prize" data-testid="prize"><b>+{many(p.prize)}</b> XP {won ? 'for the title' : `for ${ord(p.place)} place`}</p>}
        <Choices items={[{ name: 'TO THE LOBBY', line: v.over ? null : 'The next race starts there', go: onDone, test: 'to-lobby' }]} onEsc={onDone} /></div>
      <div className="rr-right"><div className="rr-sheet"><h3>{v.kind === 'last' ? 'WHO IS STILL IN, AND WHEN THE OTHERS WENT OUT' : 'POINTS'}</h3><Board rows={rowsOf(v, p?.name)} /></div></div>
    </div>
  );
}
