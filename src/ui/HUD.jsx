import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatTime } from '../game/Game.js';
import { Results, nth } from './Results.jsx';
import { grunge } from './grunge.js';
import { now as lvl } from '../game/detail.js';
import './race.css';

// Changing numbers: every digit gets the same slot, so nothing shuffles about
// when a narrow 1 comes or goes.
export const Num = ({ children }) => <span className="h-num" aria-label={String(children)}>{[...String(children)].map((c, i) => <s key={i} aria-hidden="true" className={/\d/.test(c) ? 'd' : ''}>{c}</s>)}</span>;

const gapText = (g) => `${g > 0 ? '+' : '−'}${Math.abs(g).toFixed(1)}`; // against your own best: late or ahead
const left = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// the rider next up the road / the one coming: name, how good, how far
const Rival = ({ at, mark, color, who }) => (at && who && at.gap < 400 ? (
  <div className={`rival-row ${who.human ? 'pal' : who.side === 'foe' ? '' : 'own'}`}>
    <i style={{ background: color }} />
    <b>{mark} {who.name}</b>
    <em>{who.human ? 'PLAYER' : who.side === 'foe' ? '★'.repeat(who.stars) : who.side === 'crew' ? 'YOURS' : 'YOUR CREW'}</em>
    <span><Num>{`${Math.round(at.gap)} m`}</Num></span>
    <small>{who.tag}</small>
  </div>
) : null);

// The HUD polls the game's mutable hud object once per animation frame.
// a gauge you can read at 200 km/h: notched fill, number only where it helps
export const Bar = ({ name, v, max, kind, low, color }) => {
  const f = Math.max(0, Math.min(1, (v ?? 0) / (max || 1)));
  return <div className={`h-bar ${kind} ${f < low ? 'low' : ''}`} style={color && { '--c': color }}><span>{name}</span><i><b style={{ transform: `scaleX(${f})` }} /></i></div>;
};
// Two small gauges side by side, each lit when it can be used: the gun in your
// hand and bullet time. Fixed places for the words, so nothing jumps about.
// Nobody slows time in a race with others.
export const Ready = ({ hud, keys }) => {
  const gun = hud.gunFrac ?? 1, bt = hud.btMeter ?? 1, full = bt >= 1, name = (hud.weaponName || '').replace(/ MK\d$/, '');
  return (
    <div className="h-gun">
      <div className="h-two">
        <div className={`h-bt h-shot ${gun >= 1 ? 'full' : 'wait'}`} data-testid="gun-ready"><span className={name.length > 15 ? 'long' : ''}>{name}</span><em>{gun >= 1 ? 'READY' : 'WAIT'}</em><i><u style={{ transform: `scaleX(${gun})` }} /></i></div>
        {!hud.net && <div className={`h-bt ${hud.bt ? 'run' : full ? 'full' : 'wait'} ${hud.btNo ? 'no' : ''}`} data-testid="bt-ready"><span>BULLET TIME</span><em>{hud.bt ? 'ON' : full ? 'READY' : <Num>{`${hud.btWait} s`}</Num>}</em><i><u style={{ transform: `scaleX(${bt})` }} /></i></div>}
      </div>
      {keys && hud.gunOut && <span className="keys">{hud.net ? 'SHIFT or wheel press looks back, ' : 'SHIFT or wheel press slows time, '}wheel or 1 to 5 swaps gun{hud.swings ? ', E hits the rider next to you' : ''}</span>}
    </div>
  );
};
const REVS = 22;
const HAND = 'M-10.9 13A17 17 0 0 1 -10.9 -13M10.9 -13A17 17 0 0 1 10.9 13'; // two brackets round a dot: nothing like the cross of the guns
const PAID = /SCORE\s\+\d/; // something went down, and it counts
const HURT = /^(ROCKET! TURN|GRENADE|BLAST|SHOT|CRASHED|ARMOR|RIDER DOWN|OVER THE EDGE|CONTRACT FAILED|HARD LANDING)/;
const JOB = { launchers: 'DESTROY ROCKET TOWERS', gunships: 'SHOOT DOWN AIRCRAFT', vertibirds: 'SHOOT DOWN VERTIBIRDS', hunters: 'SHOOT DOWN HUNTER DRONES', drones: 'SHOOT DOWN BOMB DRONES', hits: 'HIT RIVALS', kills: 'TAKE OUT RIVALS' };
const plain = (m) => m.replace(/\s*—\s*/g, ', ').replace(/ARMOR/g, 'ARMOUR').replace(/!$/, '');

export default function HUD({ gameRef, onRestart, onExit, season, place, leg, net = null, out, touch = false }) {
  const [hud, setHud] = useState(null);
  const [mini, setMini] = useState(null), root = useRef(null);

  // The sight follows the hand in every frame. The numbers are read by a person:
  // thirty times a second will do, twenty on a machine that has better things to do
  useEffect(() => {
    let raf, last = 0, was = '';
    const tick = (now) => {
      const g = gameRef.current;
      if (g) {
        const h = g.hud, sign = `${h.mode}|${h.message}|${h.small}|${h.countdown}|${h.gunOut}|${h.finished}|${h.note?.text}|${h.hitT > 0}|${h.mendT > 0}|${h.btNo}|${h.blow ? h.blow.side + h.blow.full + h.blow.hit + h.blow.missed : ''}`;
        if ((h.gunOut || h.blow) && root.current) for (const o of root.current.querySelectorAll('.h-aim, .h-chip')) { o.style.left = `${h.mouseX}px`; o.style.top = `${h.mouseY}px`; }
        if (sign !== was || now - last > (lvl.rank < 2 ? 48 : 31)) {
          was = sign; last = now;
          setHud({ ...h, lapTimes: [...h.lapTimes] });
          setMini({ path: g.miniPath, player: g.miniTransform(h.mini.player), ais: h.mini.ais.map(g.miniTransform) });
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [gameRef]);
  const road = useMemo(() => mini?.path.map(([x, z], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${z.toFixed(1)}`).join(' '), [mini?.path]);

  if (!hud) return null;

  // everything the job wants from you, most urgent wording first
  const jobs = [], home = hud.net?.home && !hud.finished ? hud.net : null, run = hud.package?.home && !hud.finished ? hud.package : null; // home: over the line or out, while others still ride. run: the same in the package run
  if (hud.mode === 'race') {
    const p = hud.package, o = hud.objective, h = hud.hunt, k = hud.knockout, f = hud.job;
    if (p) jobs.push(p.last === 3 ? ['ALL OTHERS HAVE FINISHED', 'THE PACKAGE WILL NOT COUNT', 1] : p.carrier === null ? [p.distM < -3 ? 'PACKAGE BEHIND YOU' : 'PACKAGE AHEAD', `${Math.abs(p.distM)} m`, 1]
      : p.carrier === 'YOU' ? [['YOU HAVE THE PACKAGE', 'BRING IT OVER THE LINE'], ['YOU HAVE THE PACKAGE', 'DO NOT COME LAST WITH IT'], ['YOU ARE LAST', 'PASS A RIDER OR IT WILL NOT COUNT', 1]][p.last]
        : [`${p.carrier} HAS THE PACKAGE`, p.last === 2 ? 'IN LAST PLACE, IT WILL NOT COUNT' : `STUN THEM, ${Math.abs(p.distM)} m ${p.distM >= 0 ? 'AHEAD' : 'BEHIND'}`, p.last !== 2]);
    if (o) {
      const won = o.done && !(o.kind === 'hits' && p?.carrier !== 'YOU') && !(o.top && hud.position > o.top);
      jobs.push(o.kind === 'milkrun' ? [o.label, `NOW P${o.have}`, !won]
        : o.kind === 'hits' && o.done ? ['ENOUGH HITS', 'NOW BRING THE PACKAGE IN', !won]
          : o.done && o.top ? ['ALL TARGETS ARE OUT', won ? `STAY IN THE TOP ${o.top}` : `FINISH IN THE TOP ${o.top}, NOW P${hud.position}`, !won]
            : [o.done ? 'CONTRACT DONE' : JOB[o.kind] || o.label, `${o.done ? o.need : o.have} / ${o.need}`, !won]);
    }
    if (h) {
      const held = !h.needPos || hud.position <= h.needPos;
      jobs.push(h.down ? [`${h.name} IS OUT`, !h.needPos ? 'CONTRACT DONE' : held ? `STAY IN THE TOP ${h.needPos}` : `FINISH IN THE TOP ${h.needPos}, NOW P${hud.position}`, !held]
        : h.failed ? ['CONTRACT FAILED', `${h.name} FINISHED`, 1]
          : [`TAKE OUT ${h.name}`, h.dist != null ? `${Math.abs(h.dist)} m ${h.dist >= 0 ? 'AHEAD' : 'BEHIND'}` : '', 1]);
    }
    if (o?.foesLeft != null) jobs.push(o.foesLeft ? ['TAKE THEM ALL OUT FOR MORE PAY', `${o.foesLeft} LEFT`] : ['ALL OF THEM ARE OUT', 'NOW COME FIRST']);
    if (hud.net?.limit != null && !home && !hud.finished) jobs.push(['THE WINNER IS IN', `${left(hud.net.limit)} LEFT TO FINISH`, hud.net.limit <= 30]);
    if ((season || net?.setup)?.kind === 'last' && !home && hud.time > 15 && hud.position === hud.racers) jobs.push(['YOU ARE LAST', 'THE LAST RIDER IS OUT', 1]); // once somebody is wrecked, nobody can be
    if (f) {
      const where = (m) => `${Math.abs(m)} m ${m >= 0 ? 'AHEAD' : 'BEHIND'}`;
      jobs.push(f.failed ? ['CONTRACT FAILED', f.why, 1]
        : f.kind === 'chased' ? ['THEY ARE HUNTING YOU', 'REACH THE FINISH']
        : f.kind === 'purge' ? (f.done ? [f.things ? `ALL THE ${f.things[1].toUpperCase()}` : 'THE ROAD IS CLEAR', 'CONTRACT DONE'] : [f.things ? `GET BACK THE ${f.things[1].toUpperCase()}` : 'TAKE THEM ALL OUT', `${f.things ? `${f.n - f.left} / ${f.n}` : `${f.left} LEFT`}${Math.abs(f.gap) > 80 ? `, ${where(f.gap)}` : ''}`, 1])
          : f.kind === 'duel' ? (f.done ? [`${f.name} IS OUT`, 'NOW REACH THE FINISH'] : [`FINISH BEFORE ${f.name}`, where(f.gap), f.gap > 0])
            : f.done ? [`${f.name} HAS FINISHED`, 'NOW REACH THE FINISH'] : [`KEEP ${f.name} ALIVE`, where(f.gap), f.life < 0.4, f.life]);
    }
    if (hud.haul && !hud.finished) { // a road out of a long haul: who you must not lose, what is strapped to the bike, and the clock
      const H = hud.haul, c = H.chase, L = H.load;
      if (c) jobs.push(c.out ? [`${c.name} IS OUT`, 'NOW REACH THE FINISH'] : c.home ? [`${c.name} HAS FINISHED`, c.done > 0 ? `${c.done} s LEFT TO CATCH UP` : 'THEY GOT AWAY', 1] : [`STAY CLOSE TO ${c.name}`, `${Math.abs(c.gap)} m ${c.gap >= 0 ? 'AHEAD' : 'BEHIND'}`, c.gap > 250]);
      if (H.among) jobs.push([`AGAINST ${['', 'ONE RIDER', 'TWO RIDERS', 'THREE RIDERS', 'FOUR RIDERS'][H.among.of - 1] || `${H.among.of - 1} RIDERS`}`, H.among.at === H.among.of ? 'LAST' : ['FIRST', 'SECOND', 'THIRD', 'FOURTH'][H.among.at - 1], H.among.at === H.among.of]);
      if (H.clock != null) jobs.push([H.late ? 'TOO LATE ONCE BEFORE' : 'TIME LEFT', left(Math.ceil(H.clock)), H.clock < 30]);
      if (L) jobs.push([L.name.toUpperCase(), `${L.n} OF ${L.of}`, hud.time - L.at < 2.5 || L.n < L.of * 0.6]);
    }
    if (k) jobs.push([`${k.remaining} RIDERS LEFT`, `LAST PLACE OUT IN ${k.nextIn} s`, k.nextIn <= 5]);
  }
  const own = hud.targetInfo && hud.targetInfo.side !== 'foe', marks = hud.job?.marks || [], mark = !own && hud.targetInfo && (hud.targetInfo.name === hud.hunt?.name || marks.length > 0), at = { left: hud.mouseX, top: hud.mouseY };
  const prey = hud.gunshipInfo ? [hud.gunshipInfo.name || 'GUNSHIP', hud.gunshipInfo] : hud.launcherInfo ? ['ROCKET TOWER', hud.launcherInfo] : null;
  const pkgAt = hud.package && hud.mini.pkg && gameRef.current ? gameRef.current.miniTransform(hud.mini.pkg) : null;
  const done = Math.min(1, Math.max(0, 1 - (hud.remainKm ?? 0) / (hud.totalKm || 1))), revs = Math.round((hud.rpm || 0) * REVS);

  if (hud.finished && hud.results && leg?.haul) return leg.page; // a long haul has its own page, and it comes when the ride has been counted (Haul.jsx)
  if (hud.finished && hud.results) return <Results hud={hud} place={place} season={season} leg={leg} net={net} out={out} onRestart={onRestart} onExit={onExit} />;

  return (
    <div className="hud" style={grunge().vars} ref={root}>
      {hud.stunT > 0 && <div className="h-edge hurt" style={{ opacity: Math.min(1, hud.stunT * 1.2) }} />}
      {hud.bt && <div className="h-edge slow" />}

      <div className="h-pos">
        <div className="h-place"><b>{hud.position}</b><span>/{hud.racers}</span></div>
        <div className="h-road"><i><b style={{ width: `${done * 100}%` }} /></i><span><Num>{`${hud.haul ? `${hud.haul.tag}, ` : ''}${(hud.remainKm ?? 0).toFixed(1)} km to go`}</Num></span></div>
        {hud.mode === 'race' && !run && (
          <div className="hud-rivals">
            <Rival at={hud.rivalUp} mark="▲" color={hud.aiColors?.[hud.rivalUp?.i]} who={hud.field?.[hud.rivalUp?.i]} />
            <Rival at={hud.rivalDown} mark="▼" color={hud.aiColors?.[hud.rivalDown?.i]} who={hud.field?.[hud.rivalDown?.i]} />
          </div>
        )}
      </div>

      <div className="h-clock"><b><Num>{formatTime(hud.mode === 'countdown' ? 0 : hud.time)}</Num></b>{hud.best === null && <span className="h-best" data-testid="pace"><small>NO BEST TIME YET</small></span>}{hud.best > 0 && <span className="h-best" data-testid="pace"><small>BEST</small><Num>{formatTime(hud.best)}</Num><em className={hud.gap > 0 ? 'late' : ''}>{hud.gap != null && hud.mode === 'race' && <Num>{gapText(hud.gap)}</Num>}</em></span>}</div>

      {!home && !run && <div className="h-dash">
        <div className={`h-tow ${(hud.draft ?? 0) > 0.4 ? 'on' : ''}`}>SLIPSTREAM</div>
        <div className="h-revs">{Array.from({ length: REVS }, (_, i) => <i key={i} className={i < revs ? (i >= REVS - 4 ? 'on red' : 'on') : ''} style={{ height: `${34 + (i / REVS) * 66}%` }} />)}</div>
        <div className="h-speed"><b><Num>{hud.speedKmh}</Num></b><span>km/h</span><em><b>{hud.gear}</b></em></div>
        <Bar name="LIFE" kind="life" v={hud.hp} max={hud.hpMax} low={0.35} />
        <Bar name="ARMOUR" kind={hud.mendT > 0 ? 'arm mend' : 'arm'} v={hud.armor} max={hud.armorMax} low={0.01} />
        <Bar name="CHARGE" kind="chg" v={hud.ammo} max={hud.ammoMax} low={0.15} />
        {hud.auto && <Bar name={hud.auto.what} kind={`auto ${hud.auto.frac >= 1 ? 'full' : ''}`} v={hud.auto.frac} max={1} low={0} color={hud.auto.color} />}
      </div>}

      {mini && (
        <div className="h-map">
          <svg viewBox="-5 -5 110 110">
            <path className="bed" d={road} />
            <path className="road" d={road} />
            {mini.ais.map(([x, z], i) => (hud.field?.[i]?.side === 'foe' ? <circle key={i} cx={x} cy={z} r="2.3" fill={hud.aiColors?.[i] || '#8f8470'} stroke={marks.includes(i) ? '#ff5434' : '#0c0805'} strokeWidth={marks.includes(i) ? 1.5 : 0.7} /> : null))}
            {mini.ais.map(([x, z], i) => (hud.field?.[i] && hud.field[i].side !== 'foe' ? <path key={i} className="cap" d={`M${x - 3.1},${z + 1.2}a3.1,3.6 0 0 1 6.2,0z`} fill={hud.aiColors?.[i]} stroke="#f6ecd2" strokeWidth=".8" /> : null))}
            {hud.hunt && !hud.hunt.down && !hud.hunt.failed && mini.ais[hud.hunt.idx] && (
              <circle cx={mini.ais[hud.hunt.idx][0]} cy={mini.ais[hud.hunt.idx][1]} r="4" fill="none" stroke="#ff5434" strokeWidth="1.5"><animate attributeName="r" values="3;6;3" dur="1.2s" repeatCount="indefinite" /></circle>
            )}
            {pkgAt && <rect x={pkgAt[0] - 2.8} y={pkgAt[1] - 2.8} width="5.6" height="5.6" fill="#eadfc8" stroke="#0c0805" strokeWidth=".9" transform={`rotate(45 ${pkgAt[0]} ${pkgAt[1]})`} />}
            <circle cx={mini.player[0]} cy={mini.player[1]} r="4" fill="#f0a32a" stroke="#0c0805" strokeWidth="1.2" />
          </svg>
        </div>
      )}

      {jobs.length > 0 && !home && !run && <div className="h-jobs">{jobs.map(([a, b, hot, bar], i) => <div key={i} className={`h-job ${hot ? 'hot' : ''}`}><b>{a}</b>{b && <span><Num>{b}</Num></span>}{bar != null && <i><u style={{ transform: `scaleX(${bar})` }} /></i>}</div>)}</div>}

      {hud.blow && !home && !run && ( // somebody close enough to hit, on that side of you
        <div className={`h-blow ${hud.blow.side} ${hud.blow.full ? '' : 'far'} ${hud.blow.hit ? 'hit' : ''}`} data-testid="blow">
          <b>{hud.blow.name}{(hud.blow.missed || touch || hud.gunOut) && <small>{hud.blow.missed ? 'MISSED' : `${hud.blow.chance}%`}</small>}</b>
          <i className="arm"><u style={{ transform: `scaleX(${hud.blow.armor})` }} /></i>
          <i className="life"><u style={{ transform: `scaleX(${hud.blow.hp})` }} /></i>
          <span>{touch ? 'HIT' : hud.gunOut ? 'E' : 'LEFT CLICK'}: {hud.blow.arm}</span>
        </div>
      )}

      {hud.blow && !hud.gunOut && !touch && !home && !run && ( // the gun is away and somebody is in reach: the crosshair says so, and which way the blow goes
        <div className="h-aim" style={at} data-testid="hand-sight">
          <svg className={`h-hand ${hud.blow.full ? 'on' : ''} ${hud.blow.hit ? 'hit' : ''}`} viewBox="-26 -26 52 52"><path className="rim" d={HAND} /><path d={HAND} /><path className="way" d="M-21.5 -5L-28 0L-21.5 5Z" transform={hud.blow.side === 'l' ? undefined : 'scale(-1 1)'} /><circle r="2.4" /></svg>
          <em>{hud.blow.chance}%</em>
        </div>
      )}

      {hud.gunOut && (
        <>
          <div className="h-aim" style={at}>
            <svg className={`h-sight ${hud.onFriend ? 'own' : hud.onTarget ? 'on' : ''} ${hud.hitT > 0 ? 'hit' : ''}`} viewBox="-26 -26 52 52">
              <circle className="rim" r="17" />
              <circle className={(hud.shotFrac ?? 1) >= 1 ? 'ready' : hud.chargeGated ? 'dry' : 'load'} r="17" strokeDasharray={`${(hud.shotFrac ?? 1) * 106.8} 106.8`} transform="rotate(-90)" />
              {[0, 90, 180, 270].map((a) => <g key={a} transform={`rotate(${a})`}><path d="M0 -23.5V-11" /></g>)}
              {hud.onFriend ? <path className="no" d="M-12 -12L12 12" /> : <circle className="dot" r="1.9" />}
            </svg>
          </div>
          {hud.targetInfo && (
            <div className={`h-chip ${own ? 'own' : mark ? 'mark' : ''}`} style={at}>
              <b>{hud.targetInfo.name}{own && `, ${hud.targetInfo.side === 'crew' ? 'YOURS' : 'YOUR CREW'}`}</b>
              {hud.targetInfo.rides && <small>{hud.targetInfo.rides}</small>}
              <i className="arm"><u style={{ transform: `scaleX(${hud.targetInfo.armor / hud.targetInfo.armorMax})` }} /></i>
              <i className="life"><u style={{ transform: `scaleX(${hud.targetInfo.hp / hud.targetInfo.hpMax})` }} /></i>
              {hud.targetInfo.chance != null && <em data-testid="hit-chance">{hud.targetInfo.chance}%</em>}
            </div>
          )}
          {prey && <div className="h-chip" style={at}><b>{prey[0]}</b><i className="chg"><u style={{ transform: `scaleX(${prey[1].hp / prey[1].max})` }} /></i></div>}
        </>
      )}
      {home ? <div className="h-home" data-testid="net-home"><b>{home.out ? 'YOU ARE OUT' : home.place ? `FINISHED, ${nth(home.place)}` : 'FINISHED'}</b>{home.waiting?.length > 0 && <span>STILL RIDING: {home.waiting.join(', ')}{home.limit != null && `, ${left(home.limit)} LEFT`}</span>}{home.watch && <small>You are watching {home.watch}</small>}</div>
        : run ? <div className="h-home" data-testid="run-home"><b>HOME, {nth(run.home.place)}</b><span>{run.carrier ? <>{run.carrier} HAS THE PACKAGE, <Num>{run.home.left}</Num> m TO GO</> : 'THE PACKAGE IS STILL ON THE ROAD'}</span><small>{!run.carrier ? 'Any rider can still pick it up.' : run.last ? 'They are last, so it will not count.' : 'They are not last, so it counts.'}</small></div> : <Ready hud={hud} keys />}
      {hud.bt && !(hud.net && hud.btTop) && <div className="h-rear">{hud.btTop ? 'BULLET TIME' : 'REAR VIEW'}{!hud.net && <i><u style={{ transform: `scaleX(${hud.btMeter})` }} /></i>}</div>}

      {hud.note && hud.mode === 'race' && <div className="h-note" key={hud.note.text}><span>{hud.note.text}</span></div>}
      {hud.mode === 'countdown' && <div className="h-big count" key={hud.countdown}>{hud.countdown}</div>}
      {hud.mode === 'race' && hud.time < 1 && <div className="h-big go">GO</div>}
      {hud.message && hud.mode !== 'finished' && !(hud.mode === 'race' && hud.time < 1) && (
        <div className={`h-msg ${HURT.test(hud.message) ? 'hurt' : PAID.test(hud.message) ? 'cash' : ''}`} key={hud.message + (hud.small || '')}><span>{plain(hud.message)}</span>{hud.small && PAID.test(hud.message) && <small className={hud.round ? 'round' : ''} data-testid="tally">{hud.small}</small>}</div>
      )}
    </div>
  );
}
