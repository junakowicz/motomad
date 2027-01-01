import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GANGS, ridesLeft } from '../game/siege.js';
import { POWERS } from '../game/powers.js';
import { formatTime } from '../game/Game.js';
import { riderName } from '../game/profile.js';
import { riderOf, machineOf } from '../game/wildcards.js';
import { ME, settle } from '../game/season.js';
import { verdict } from '../game/net/shared.js';
import { GoesHome, fateOf, rowsOf } from './Season.jsx';
import { loadRpg, SETTLEMENTS } from '../game/rpg.js';
import { RECRUITS, GUESTS, rankOf } from '../game/faction.js';
import { LifeNews } from './Life.jsx';
import { BOSSES } from '../game/bosses.js';
import { cap, missions } from '../game/missions.js';
import { bannerArt, capArt } from './cap.js';
import { PAY, toSpend } from '../game/career.js';
import { xpForLevel } from '../game/skills.js';
import { PointsTag, levelSays } from './Points.jsx';
import { loadSettings, saveSettings } from '../game/settings.js';
import { TALLY, perkAhead, roman } from '../game/tally.js';
import { grunge } from './grunge.js';
import { play } from './uiSound.js';
import './menu.css';
import './race.css';
import { rivets } from '../game/money.js';

// The menu's own list, for anywhere a race stops: arrows + Enter, mouse, thumbs.
// It ignores held keys and the first moment on screen, so a rider still leaning
// on the throttle does not press something by accident.
export function Choices({ items, onEsc }) {
  const [sel, setSel] = useState(0), born = useRef(performance.now()), keys = useRef(null);
  keys.current = (e) => {
    const d = { ArrowUp: -1, w: -1, W: -1, ArrowDown: 1, s: 1, S: 1 }[e.key];
    if (d) { e.preventDefault(); if (e.repeat) return; play('move'); setSel((sel + d + items.length) % items.length); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat && performance.now() - born.current > 500) { play('pick'); items[sel].go(); } }
    else if (e.key === 'Escape' && onEsc) onEsc();
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  return (
    <nav className="rr-list">
      {items.map((it, i) => (
        <button key={it.name} className={`mm-item ${sel === i ? 'on' : ''}`} style={{ '--i': i }} data-testid={it.test}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse' && sel !== i) { setSel(i); play('move'); } }} onFocus={() => setSel(i)}
          onClick={(e) => { e.currentTarget.blur(); play('pick'); it.go(); }}>
          <span className="mm-name">{it.name}</span>{it.line && <span className="mm-line">{it.line}</span>}
        </button>
      ))}
    </nav>
  );
}

// net: the others ride on, so nothing stops and nothing starts again
// stop: the one thing to do besides going on, in a long haul: { name, line, sure, go }. It can't be taken back, so it asks
export const Stop = ({ stop, onResume, extra = [] }) => { const [sure, ask] = useState(false); return <>{sure && <p className="hl-sure">If you give up now, the long haul has failed. You keep what you have earned on the roads so far.</p>}<Choices key={sure ? 1 : 0} onEsc={sure ? () => ask(false) : undefined} items={sure ? [{ name: 'NO, CONTINUE', go: () => ask(false), test: 'stop-no' }, { name: stop.sure, line: stop.line, go: stop.go, test: 'stop-yes' }] : [{ name: 'RESUME', go: onResume, test: 'resume' }, ...extra, { name: stop.name, line: stop.line, go: () => ask(true), test: 'stop' }]} /></>; };
export function Paused({ place, onResume, onRestart, onExit, exitName, season, net = null, stop = null }) {
  return (
    <div className={`mm rr rr-pause${net ? '' : ' rr-round'}`} style={grunge().vars} data-testid="paused">
      <div className="rr-left">
        <div className="mm-tag">{place}</div>
        <h2 className="mm-title">{!net ? 'PAUSED' : net.early ? 'WAITING FOR THE OTHERS' : 'STILL RACING'}</h2>
        {net && <p className="mm-sub">{net.early ? `The race starts when everybody has loaded it.${net.wait?.length ? ` Still loading: ${net.wait.join(', ')}.` : ''}` : net.home ? 'You have finished. The others are still riding.' : 'In a race with friends there is no pause. Your bike is still on the road.'}</p>}
        {stop ? <Stop stop={stop} onResume={onResume} /> : <Choices onEsc={net ? onResume : undefined} items={net ? [
          { name: net.early ? 'WAIT' : 'RESUME', go: onResume, test: 'resume' },
          ...(net.early && net.boss && net.wait?.length ? [{ name: 'START WITHOUT THEM', line: `${net.wait.join(', ')} can still join during the race`, go: net.onGo, test: 'start-now' }] : []),
          { name: 'LEAVE THE RACE', line: net.boss ? 'You opened the room, so this ends the race for everybody' : net.early ? 'The others ride on without you' : net.home ? 'Your place counts, and you are paid when the results are in' : 'It counts as a wreck', go: onExit, test: 'quit' },
        ] : [
          { name: 'RESUME', go: onResume, test: 'resume' },
          { name: 'RESTART', line: 'Start this race again', go: onRestart, test: 'restart' },
          { name: exitName, line: season ? 'The season is saved. This race starts again' : 'This ride will not count', go: onExit, test: 'quit' },
        ]} />}
      </div>
    </div>
  );
}

// a race with others that ended before anybody could win it
export function Broken({ place, title, children, onExit, items }) {
  return <div className="mm rr rr-pause" style={grunge().vars} data-testid="net-over"><div className="rr-left"><div className="mm-tag">{place}</div><h2 className="mm-title">{title}</h2><p className="mm-sub">{children}</p><Choices items={items || [{ name: 'BACK TO THE LOBBY', go: onExit, test: 'net-back' }]} /></div></div>;
}

// no picture, or no race at all: see start.js. note: what it costs you, which is nothing. again: start over
export function Dark({ what, place, note, onExit, exitName, again }) {
  const { level, auto, late, asleep } = what, least = level === 'potato', full = 'Your graphics card has probably run out of memory.';
  const why = asleep ? 'The computer needed the graphics card for another window.' : least ? `${full} Close other tabs and programs, or set RESOLUTION to 240 in the settings.` : auto ? `${full} From now on the game draws less, because DETAIL AUTO starts at POTATO.` : `${full} You have set DETAIL to ${level.toUpperCase()}.`;
  const items = [{ name: 'START AGAIN', line: asleep || least ? undefined : auto ? 'With less detail' : 'Sets DETAIL to POTATO', go: () => { if (!asleep && !least && !auto) saveSettings({ ...loadSettings(), detail: 'potato' }); again(); }, test: 'dark-again' }];
  if (!asleep && !least && !auto) items.push({ name: 'TRY AGAIN UNCHANGED', line: `DETAIL stays on ${level.toUpperCase()}`, go: again, test: 'dark-same' });
  return <Broken place={place} title={late ? 'THE PICTURE WAS LOST' : 'THE RACE DID NOT LOAD'} onExit={onExit} items={again ? [...items, { name: exitName, go: onExit, test: 'quit' }] : undefined}>{why} {note}</Broken>;
}

export const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'TH' : ['TH', 'ST', 'ND', 'RD'][n % 10] || 'TH'}`;
const star = (n) => <em aria-label={`${n} of 5 stars`}>{'★'.repeat(n)}</em>;

export function Board({ rows }) {
  return (
    <table className="rr-board"><tbody>
      {rows.map((r, i) => (
        <tr key={r.name} className={`${r.me ? 'me' : ''} ${r.pal ? 'pal' : ''} ${r.side ? 'ours' : ''} ${r.out ? 'out' : ''} ${r.gone ? 'gone' : ''}`} style={{ '--i': i }}>
          <td>{r.n ?? i + 1}</td>
          <td><s>{r.as || (r.me ? riderName() : r.name)}</s>{r.pack && <b className="rr-pack" data-testid="had-package">PACKAGE</b>}{r.side && <b>{r.side === 'guest' ? 'GUEST' : 'YOUR CREW'}</b>}{r.gang && <u className="rr-gang" data-testid="gang">{POWERS[r.gang] && <img src={bannerArt(r.gang)} alt="" />}{GANGS[r.gang].name}</u>}{r.rival && <small>{star(r.rival.stars)} {!r.gang && !r.pack && r.rival.tag}{!r.side && !r.bare && machineOf(r.name) && <i>{machineOf(r.name).name}</i>}</small>}</td>
          <td>{r.value}</td>
        </tr>
      ))}
    </tbody></table>
  );
}
const idOf = (name) => Object.keys(SETTLEMENTS).find((id) => SETTLEMENTS[id].name === name);
// whose riders they are: the three have their own, the smaller gangs only ride when they come for a town
const gangOfRow = (r, sum) => (r.side !== 'foe' ? null : riderOf(r.name)?.power || (sum?.defend && sum.news?.siege?.gang) || null);
const friendOf = (r) => (r.side === 'crew' ? RECRUITS[r.id] : r.side === 'guest' ? GUESTS.find((g) => g.id === r.id) : null);

// what became of the package, and what that means for the places (package.js)
function packLine({ how, mine, who, place, own }) {
  const line = 'So the first rider over the line wins.';
  if (how === 'in') return !mine ? `${who} brought the package over the line and wins the run.` : place > 1 ? `You finished ${nth(place).toLowerCase()}, but you brought the package over the line, so you win the run.` : 'You came first and brought the package over the line.';
  if (how === 'last') return `${!mine ? `${who} came last with the package` : own ? 'Only your own crew finished behind you' : 'You came last with the package'}, so it does not count. ${line}`;
  return how === 'none' ? `Nobody brought the package over the line. ${line}` : mine ? 'You were wrecked while you had the package.' : null;
}

// what all this scrap is for: the thing you pinned, or the cheapest one that only needs paying
function saving() {
  const s = loadRpg(), list = missions(s).filter((m) => m.price), m = list.find((q) => q.id === s.goal) || list.filter((q) => q.next?.key === 'buy').sort((a, b) => a.price - b.price)[0]; if (!m) return null;
  if (m.next?.key !== 'buy') return ['', `${m.name}.`, `Next: ${m.next.text}`];
  return s.scrap >= m.price ? ['big', `YOU HAVE ENOUGH RIVETS FOR ${m.name}`, `${m.who} in ${cap(m.town)} sells it for ${rivets(m.price)}.`] : ['', `You are saving for ${m.name}.`, `${s.scrap} of ${rivets(m.price)}.`];
}

// what the ride changed for the crew and for the town, one plain line each
function News({ sum, dest }) {
  const n = sum.news, town = cap(dest), art = useMemo(() => capArt('#d9a441', '#3a2413'), []), up = useMemo(() => { if (!sum.levelUp) return null; const x = loadRpg().xp, top = loadRpg().ended, a = rankOf(x - sum.xp, top), b = rankOf(x, top); return { ...b, fresh: a.name !== b.name }; }, [sum]);
  const crew = n?.crew || [], lines = [], gone = new Set(n?.quit), founded = useMemo(() => !!loadRpg().founded, []);
  const sg = n?.siege, gang = sg && GANGS[sg.gang].name, held = sg?.what === 'held';
  const pw = n?.power, them = pw && POWERS[pw.id].name;
  if (pw?.what === 'raid') lines.push(pw.ok ? ['big', `YOU MAY FIGHT FOR THE BANNER IN ${SETTLEMENTS[pw.town].name}`, pw.now ? 'The people who guard the banner will not take it down for you. You have to fight them on foot, and you do it now.' : 'The people who guard the banner will not take it down for you. You were in no state to fight, so go there when you are ready.'] : ['bad', `The banner is still flying over ${cap(pw.town)}.`, 'You can win the race for it another time. The contract is on the board.']);
  if (pw?.what === 'dare') lines.push(pw.ok ? ['big', `YOU BEAT ${them}`, 'They have paid you what was agreed.'] : ['bad', `${them} beat your crew.`, pw.stake ? `It cost you ${rivets(pw.stake)}.` : '']);
  if (pw?.what === 'quest' && pw.ok) lines.push(pw.fork ? ['big', 'YOU HAVE TO DECIDE SOMETHING', `${cap(pw.who)} in ${cap(POWERS[pw.id].from.town)} wants to talk to you before your next ride.`] : ['big', pw.next ? 'ONE LAST DECISION' : `${them} ARE BEATEN`, pw.next ? `The next contract is ${cap(pw.next)}. You find it in the ledger.` : `${cap(pw.who)} is waiting in ${cap(POWERS[pw.id].from.town)}. You have to decide what happens to their leader.`]);
  if (n?.echo) lines.push(['big', `NEWS OF ${POWERS[n.echo.id].lead.name}`, `${n.echo.text}${n.echo.scrap ? ` ${rivets(n.echo.scrap > 0 ? `+${n.echo.scrap}` : n.echo.scrap)}.` : ''}`]);
  if (sum.sweep) lines.push(['big', 'YOU TOOK ALL OF THEM OUT', `You get ${rivets(sum.sweep.scrap)} and ${sum.sweep.xp} experience more for it.${sg?.all ? ' They will not come back soon.' : ''}`]);
  if (held) lines.push(['big', `${SETTLEMENTS[sg.town].name} IS SAFE`, `${n.first === 'you' ? 'You' : cap(n.first)} came first, and ${gang} gave up the attack.`]);
  if (sg?.what === 'fell') lines.push(['big bad', `YOU HAVE LOST ${SETTLEMENTS[sg.town].name}`, `${gang} took down your flag and hold one road. Win that road again, and then plant the flag.`]);
  if (sg?.what === 'comes') lines.push(['big bad', `${gang} ARE GOING TO ATTACK`, `They want ${cap(sg.town)}. You have ${ridesLeft(sg.left).replace(' left', '')} to come first on any road into it.`]);
  if (sg?.what === 'waits') lines.push(['bad', `${cap(sg.town)} still needs your help.`, `${ridesLeft(sg.left).replace(/^./, (c) => c.toUpperCase())} before ${gang} take it.`]);
  if (n?.plant) lines.push(['big', 'YOU CAN PLANT YOUR FLAG', `You have done everything ${town} asks for. ${sum.back ? 'Ride there' : 'Go into the town'} and plant your flag.`]);
  else if (n?.won && n.arena) lines.push(['big', 'YOU HAVE WON EVERY ROAD. THE ARENA IS OPEN.', `The boss in ${town} is ${BOSSES[idOf(dest)]?.name || 'a very large machine'}.`]);
  else if (n?.won && !held) lines.push(['', `You have won the road into ${town}.`, founded && n.legsLeft ? `${n.legsLeft === 1 ? 'One more road' : `${n.legsLeft} more roads`} to win for this town.` : '']);
  if (n?.first && !n.won && !held && n.open) lines.push(n.first === 'you' ? ['', 'You came first.', `To win the road into ${town} you also need the contract for it.`] : ['', `${cap(n.first)} came first.`, `To win the road into ${town}, you have to come first yourself.`]);
  if (n?.won && sum.from && !sum.both) lines.push(['', `It is won for ${town} only.`, `To win it for ${cap(sum.from)} as well, take the contract for the way back.`]);
  if (n?.arena && !n.won && !sum.back) lines.push(['', `The boss in ${town} is still waiting for you.`, '']);
  if (sum.partWon) lines.push(['', `${sum.partWon} is in your bag.`, '']);
  const goal = useMemo(saving, [sum]); if (goal) lines.push(goal);
  if (up) lines.push(['up', `LEVEL ${up.level}${up.fresh ? `. YOUR RANK IS NOW ${up.name}` : ''}`, levelSays()]);
  if (!lines.length && !crew.length) return null;
  return (
    <div className="rr-sheet rr-news" data-testid="news">
      {lines.map(([k, a, b]) => <p key={a} className={k}><b>{a}</b> {k === 'up' ? <><PointsTag n={toSpend()} /><u>{b}</u></> : b}</p>)}
      {crew.map((c) => (
        <p key={c.id} className={gone.has(c.name) || c.out || c.hits ? 'bad' : ''}><b>{c.name}</b> {gone.has(c.name) ? `has left your crew. You can apologise in ${cap(RECRUITS[c.id].town)}.`
          : c.by ? `was wrecked by you and cannot ride for ${c.hurt} rides.` : c.out ? `crashed and cannot ride for ${c.hurt} rides.` : c.hits ? 'was hit by you and is angry about it.' : `finished ${nth(c.pos).toLowerCase()}.`}
          {!gone.has(c.name) && <span aria-label={`trust ${c.trust} of 3`}>{[1, 2, 3].map((i) => <img key={i} src={art} alt="" className={i <= c.trust ? '' : 'off'} />)}{c.trust > (c.was ?? c.trust) ? 'trusts you more' : c.trust < (c.was ?? c.trust) ? 'trusts you less' : ''}</span>}</p>
      ))}
    </div>
  );
}

// your own time against your own best on this road
function BestLine({ t, old, fresh }) {
  const by = old && `${Math.abs(t - old).toFixed(2)} s`;
  return fresh && old ? <span className="won" data-testid="best">NEW BEST: {formatTime(t)}, {by} faster</span>
    : <span data-testid="best">{!old ? `This was your first time on this road: ${formatTime(t)}. The next time you can try to beat it.` : t === old ? `You matched your best time: ${formatTime(t)}` : `Your time was ${formatTime(t)}. Your best is ${formatTime(old)}, which is ${by} faster.`}</span>;
}

// outside the wasteland the score is experience, and here is where it goes
function Gained({ xp: { gain, was, level, xp } }) {
  const [tag] = useState(toSpend), [says] = useState(levelSays), up = level > was;
  return <>
    <div className="rr-total" data-testid="xp-gain"><b>+{gain}</b><span>XP<small>{(xpForLevel(level + 1) - Math.floor(xp)).toLocaleString('en-US')} to level {level + 1}</small></span></div>
    {up && <p className="rr-up" data-testid="level-up"><b>LEVEL {level}</b><PointsTag n={tag} /><u>{says}</u></p>}
  </>;
}

const EARN = [ // what each pays is in career.js
  ['Hits on riders', 'hits'], ['Hits on bikes', 'bikeHits'], ['Trucks', 'tankers'], ['Armour destroyed', 'armour'], ['Door gunners', 'gunners'],
  ['Aircraft', 'gunships'], ['Rocket towers', 'launchers'], ['Fuel drums', 'barrels'], ['Riders taken out', 'kills'], ['Rockets shot down', 'intercepts'], ['Drones shot down', 'drones'],
].map(([label, k]) => [label, k, PAY[k]]);

// net: a race with others, { season, setup, seat, onNext } as it was at the start; the boss writes the season down (Lan.jsx)
export function Results({ hud, place, season, leg, net = null, onRestart, onExit }) {
  const [v] = useState(() => (season ? settle(season, hud.results) : net ? verdict(net.season, net.setup, hud.results, net.seat) : null)); // counts from here on, whatever happens to the page
  const pals = new Set((net?.setup.grid || []).filter((g) => g.human).map((g) => g.name));
  const rows = v ? v.rows : hud.results, me = rows.find((r) => r.isPlayer) || { pos: rows.length }, e = hud.earned, sum = leg?.summary;
  const items = net ? [{ name: !v ? 'TO THE LOBBY' : v.over ? 'FINAL STANDINGS' : 'THE STANDINGS', line: v && !v.over ? `Next: ${v.next}` : null, go: net.onNext, test: 'net-next' }] : season ? [
    v && (v.over ? { name: 'FINAL STANDINGS', go: season.onNext, test: 'next-race' } : { name: 'NEXT RACE', line: v.kind === 'last' ? `${v.next}, ${v.left === 2 ? 'a duel' : `${v.left} riders`}` : `Race ${v.race + 1} of ${v.total}, ${v.next}`, go: season.onNext, test: 'next-race' }),
    { name: 'MENU', line: v && !v.over ? 'Your season is saved' : null, go: onExit, test: 'results-exit' },
  ].filter(Boolean) : leg ? [sum && leg.onTown && { name: sum.news?.power?.now ? 'FIGHT FOR THE BANNER' : `ENTER ${(sum.back || leg.dest).toUpperCase()}`, go: leg.onTown, test: 'enter-town' }, { name: sum ? 'TO THE MAP' : 'BACK TO THE MAP', go: onExit, test: 'results-exit' }].filter(Boolean)
    : [{ name: 'RACE AGAIN', go: onRestart, test: 'race-again' }, { name: 'MAIN MENU', go: onExit, test: 'results-exit' }];
  return (
    <div className={`mm rr ${v ? `sn-res ${v.kind}` : ''}`} style={grunge().vars} data-testid="results">
      <div className="rr-left">
        <div className="mm-tag">{place}</div>
        <h2 className="mm-title">{me.out ? 'WRECKED' : me.pos === 1 ? 'YOU WON' : `${nth(me.pos)} PLACE`}</h2>
        {v?.home && <GoesHome v={v} mine={net ? v.me : undefined} />}
        {v?.kind === 'full' && <p className="mm-sub" data-testid="season-points">{v.got ? `${v.got} point${v.got > 1 ? 's' : ''} for you` : 'No points'}, {v.pts} in all. That is {nth(v.place).toLowerCase()} in the championship.</p>}
        {hud.run && packLine(hud.run) && <p className="mm-sub" data-testid="package-end">{packLine(hud.run)}</p>}
        {hud.mark && <div className="rr-leg"><BestLine {...hud.mark} /></div>}
        {sum && (
          <div className={`rr-leg ${sum.contractOk === false ? 'bad' : ''}`}>
            <b>{sum.contractOk === true ? 'CONTRACT PAID' : sum.contractOk === false ? 'CONTRACT FAILED' : me.out ? `YOU DID NOT REACH ${leg.dest}` : `YOU HAVE REACHED ${leg.dest}`}</b>
            {sum.back && <span data-testid="woke">You were wrecked, and somebody brought you back to {cap(sum.back)}.</span>}
            <span>+{rivets(sum.scrap)}, +{sum.xp} XP{sum.relicWon && `. You get ${sum.relicWon}`}</span>
            {sum.life && <LifeNews n={sum.life} />}
            {sum.best && <BestLine {...sum.best} />}
            {sum.trustWon && <span className="won" data-testid="trust-won">{cap(sum.trustWon)} trusts you</span>}
            {sum.news?.power?.text && <span className="told" data-testid="told-power"><b>{sum.news.power.who}</b> {sum.news.power.text}</span>}
            {sum.told && <span className="told" data-testid="told"><b>{sum.told.who}</b> {sum.told.text}{!sum.contractOk && ' '}{!sum.contractOk && <i>The contract is still on the board.</i>}</span>}
          </div>
        )}
        {e && (
          <div className="rr-sheet rr-pay">
            <table><tbody>
              <tr style={{ '--i': 0 }}><td>Your place</td><td /><td>{e.purse}</td></tr>
              {EARN.filter(([, k]) => e[k] > 0).map(([label, k, rate], i) => <tr key={k} style={{ '--i': i + 1 }}><td>{label}{TALLY[k] && <small>{e.tally[k]} in all{perkAhead(k, e.tally[k]) > 0 && `, a bonus at ${perkAhead(k, e.tally[k])}`}</small>}</td><td>{e[k]} × {rate}</td><td>{e[k] * rate}</td></tr>)}
            </tbody></table>
            {e.perks.map((p) => <p className="rr-won" key={p.k} data-testid="perk-won"><b>{p.name} {roman(p.lvl)}</b> {p.text}, from now on</p>)}
            {e.xp ? <Gained xp={e.xp} /> : <div className="rr-total"><b>{e.total}</b><span>SCORE</span></div>}
          </div>
        )}
        <Choices items={items} />
      </div>
      <div className="rr-right">
        <div className="rr-sheet">
          <Board rows={rows.map((r) => ({ name: r.name, as: net && r.name, pal: pals.has(r.name), me: r.isPlayer, out: r.out, pack: r.cargo, gone: v?.home?.name === (r.isPlayer && !net ? ME : r.name), bare: !!v?.home, value: (v?.home && fateOf(v, r, !net)) || r.time, gang: gangOfRow(r, sum), side: r.side === 'crew' || r.side === 'guest' ? r.side : null, rival: friendOf(r) || (r.side === 'crew' || pals.has(r.name) ? null : riderOf(r.name)) }))} />
          {hud.lapTimes.length > 1 && <p className="rr-laps">{hud.lapTimes.map((t, i) => <span key={i} className={hud.bestLap === t ? 'best' : ''}>LAP {i + 1} {formatTime(t)}</span>)}</p>}
        </div>
        {sum && <News sum={sum} dest={leg.dest} />}
        {v?.kind === 'full' && (
          <div className="rr-sheet">
            <h3>CHAMPIONSHIP AFTER {v.race} OF {v.total}</h3>
            <Board rows={net ? rowsOf(v, v.me, 5) : v.table.filter((r, i) => i < (v.place > 5 ? 4 : 5) || r.name === ME).map((r) => ({ n: r.place, name: r.name, me: r.name === ME, value: r.pts }))} />
          </div>
        )}
      </div>
    </div>
  );
}
