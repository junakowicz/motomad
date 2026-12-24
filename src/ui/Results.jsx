import React, { useEffect, useRef, useState } from 'react';
import { formatTime } from '../game/Game.js';
import { riderName } from '../game/profile.js';
import { RIVALS } from '../game/rivals.js';
import { bikeOf } from '../game/bikes.js';
import { grunge } from './grunge.js';
import { play } from './uiSound.js';
import { plateFull } from './menuScene.js';
import './menu.css';
import './race.css';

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

export function Paused({ place, onResume, onRestart, onExit, exitName }) {
  return (
    <div className="mm rr rr-pause" style={grunge().vars}>
      <div className="rr-left">
        <div className="mm-tag">{place}</div>
        <h2 className="mm-title">PAUSED</h2>
        <Choices items={[
          { name: 'RESUME', go: onResume, test: 'resume' },
          { name: 'RESTART', line: 'Back to the start line', go: onRestart, test: 'restart' },
          { name: exitName, line: 'This run will not count', go: onExit, test: 'quit' },
        ]} />
      </div>
    </div>
  );
}

const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'TH' : ['TH', 'ST', 'ND', 'RD'][n % 10] || 'TH'}`;
const star = (n) => <em aria-label={`${n} of 5 stars`}>{'★'.repeat(n)}</em>;

function Board({ rows }) {
  return (
    <table className="rr-board"><tbody>
      {rows.map((r, i) => (
        <tr key={r.name} className={`${r.me ? 'me' : ''} ${r.out ? 'out' : ''}`} style={{ '--i': i }}>
          <td>{i + 1}</td>
          <td>{r.me ? riderName() : r.name}{r.rival && <small>{star(r.rival.stars)} {r.rival.tag}{bikeOf(r.name) && <i>{bikeOf(r.name).name}</i>}</small>}</td>
          <td>{r.value}</td>
        </tr>
      ))}
    </tbody></table>
  );
}
const rivalOf = (name) => RIVALS.find((v) => v.name === name);

const EARN = [
  ['Rider hits', 'hits', 15], ['Bike hits', 'bikeHits', 5], ['Trucks', 'tankers', 40], ['Armour wrecked', 'armour', 80], ['Door gunners', 'gunners', 50],
  ['Aircraft', 'gunships', 120], ['Launchers', 'launchers', 30], ['Barrels', 'barrels', 8], ['Riders downed', 'kills', 60], ['Rockets shot down', 'intercepts', 12], ['Drones downed', 'drones', 45],
];

export function Results({ hud, place, tournament, leg, onRestart, onExit }) {
  const me = hud.results.find((r) => r.isPlayer) || { pos: hud.results.length }, e = hud.earned, sum = leg?.summary;
  const items = tournament ? [
    { name: tournament.raceIdx + 1 >= tournament.total ? 'FINAL STANDINGS' : 'NEXT RACE', go: tournament.onNext, test: 'next-race' }, { name: 'MAIN MENU', line: 'Ends the tournament', go: onExit, test: 'results-exit' },
  ] : leg ? [{ name: 'BACK TO THE MAP', go: onExit, test: 'results-exit' }]
    : [{ name: 'RACE AGAIN', go: onRestart, test: 'race-again' }, { name: 'MAIN MENU', go: onExit, test: 'results-exit' }];
  return (
    <div className="mm rr" style={grunge().vars} data-testid="results">
      <div className="rr-left">
        <div className="mm-tag">{place}</div>
        <h2 className="mm-title">{me.out ? 'WRECKED' : me.pos === 1 ? 'VICTORY' : `${nth(me.pos)} PLACE`}</h2>
        {sum && (
          <div className={`rr-leg ${sum.contractOk === false ? 'bad' : ''}`}>
            <b>{sum.contractOk === true ? 'CONTRACT PAID' : sum.contractOk === false ? 'CONTRACT FAILED' : me.out ? `SOMEBODY HAULED YOU TO ${leg.dest}` : `YOU MADE IT TO ${leg.dest}`}</b>
            <span>+{sum.scrap} scrap, +{sum.xp} xp{sum.levelUp && '. Level up: pick a perk on the map'}{sum.relicWon && `. ${sum.relicWon} is yours`}</span>
          </div>
        )}
        {e && (
          <div className="rr-sheet rr-pay">
            <table><tbody>
              <tr style={{ '--i': 0 }}><td>Finishing purse</td><td /><td>{e.purse}</td></tr>
              {EARN.filter(([, k]) => e[k] > 0).map(([label, k, rate], i) => <tr key={k} style={{ '--i': i + 1 }}><td>{label}</td><td>{e[k]} × {rate}</td><td>{e[k] * rate}</td></tr>)}
            </tbody></table>
            <div className="rr-total"><b>+{e.total}</b><span>PTS<small>{e.balance.toLocaleString('en-US')} in the bank</small></span></div>
          </div>
        )}
        <Choices items={items} />
      </div>
      <div className="rr-right">
        <div className="rr-sheet">
          <Board rows={hud.results.map((r) => ({ name: r.name, me: r.isPlayer, out: r.out, value: r.time, rival: rivalOf(r.name) }))} />
          {hud.lapTimes.length > 1 && <p className="rr-laps">{hud.lapTimes.map((t, i) => <span key={i} className={hud.bestLap === t ? 'best' : ''}>LAP {i + 1} {formatTime(t)}</span>)}</p>}
        </div>
        {tournament && (
          <div className="rr-sheet">
            <h3>CHAMPIONSHIP, RACE {tournament.raceIdx + 1} OF {tournament.total}</h3>
            <Board rows={Object.entries(tournament.standings).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, pts]) => ({ name, me: name === 'YOU', value: pts }))} />
          </div>
        )}
      </div>
    </div>
  );
}

export function Champion({ table, trackId, onDone }) {
  const won = table[0].name === 'YOU', mine = table.findIndex((r) => r.name === 'YOU') + 1;
  return (
    <div className="mm rr rr-champ" style={grunge().vars}>
      <img className="rr-back" src={plateFull(trackId)} alt="" /><div className="mm-shade" /><div className="mm-grain" />
      <div className="rr-left">
        <div className="mm-tag">{won ? riderName() : 'CHAMPIONSHIP'}</div>
        <h2 className="mm-title">{won ? 'CHAMPION' : table[0].name}</h2>
        <p className="mm-sub">{won ? 'Five roads, twelve riders, one name on the plate.' : `Takes the title. You finished ${nth(mine).toLowerCase()} overall.`}</p>
        <Choices items={[{ name: 'MAIN MENU', go: onDone, test: 'champion-done' }]} onEsc={onDone} />
      </div>
      <div className="rr-right"><div className="rr-sheet"><Board rows={table.map((r) => ({ name: r.name, me: r.name === 'YOU', value: `${r.pts} pts`, rival: rivalOf(r.name) }))} /></div></div>
    </div>
  );
}
