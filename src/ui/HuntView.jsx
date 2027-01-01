import React, { useEffect, useRef, useState } from 'react';
import { QUARRY, needOf, payHunt, paysHunt, huntPay, trusts } from '../game/quarry.js';
import { PARTS } from '../game/parts.js';
import { RECRUITS } from '../game/faction.js';
import { cap, tester, the } from '../game/missions.js';
import { folk } from '../game/wares.js';
import { play } from './uiSound.js';
import { rivets } from '../game/money.js';

// What changes in a town on the day it starts to trust you.
const gains = (town, s) => ['Everything in this town is now a quarter cheaper for you.',
  ...Object.entries(PARTS).filter(([id, p]) => p.trust && p.town === town && !s.parts?.[id]).map(([, p]) => `${cap(folk(p.who).name)} will now give you ${the(p.name)}.`),
  ...Object.entries(RECRUITS).filter(([id, r]) => s.founded && r.joins.trust && r.town === town && !s.crew?.some((m) => m.id === id)).map(([, r]) => `${cap(r.name)} is now ready to join your crew.`)];

// Words and sights over the first-person hunt (game/hunt.js does the rest).
const TOUCH = () => !!window.matchMedia?.('(pointer: coarse)').matches;
const HOLD = 8000; // the brief goes away by itself, so a cabinet never hangs
export default function HuntView({ hunt, rpg, setRpg, town, townId, onAgain, onDone }) {
  const [s, setS] = useState({ ...hunt.state }), sight = useRef(null), root = useRef(null), paid = useRef(false), [end, setEnd] = useState(null), [sel, setSel] = useState(0), shown = useRef(0);
  const q = QUARRY[hunt.kind], need = needOf(hunt.kind), each = huntPay(rpg, hunt.kind, 1);
  const [{ trial, pays, who }] = useState(() => ({ trial: !trusts(rpg, townId), pays: paysHunt(rpg), who: tester(townId) })); // trial: their trust is what this one is about

  useEffect(() => { // follow the game; only re-render when a word changes
    let raf, last = ''; const tick = () => {
      const st = hunt.state, k = JSON.stringify(st); if (k !== last) { last = k; setS({ ...st }); }
      if (sight.current) { sight.current.style.left = `${(hunt.aim.x + 1) * 50}%`; sight.current.style.top = `${(1 - hunt.aim.y) * 50}%`; }
      if (root.current) root.current.style.setProperty('--hurt', hunt.hurt.toFixed(3)); raf = requestAnimationFrame(tick);
    }; tick(); const t = setTimeout(() => hunt.begin(), HOLD); return () => { cancelAnimationFrame(raf); clearTimeout(t); };
  }, [hunt]);

  const pay = () => { // what came of it, once
    if (paid.current) return; paid.current = true; shown.current = performance.now(); const hits = hunt.state.hits, n = payHunt(rpg, hunt.kind, hits, townId), won = trial && hits >= need;
    setEnd({ scrap: n.scrap - rpg.scrap, won, lost: trial && !won, gains: won ? gains(townId, rpg) : [] }); setRpg(n); play(won || !trial ? 'launch' : 'back');
  };
  useEffect(() => { if (s.phase === 'done') pay(); }, [s.phase]);
  const left = useRef(false), go = (fn, sound) => { if (left.current || performance.now() - shown.current < 500) return; left.current = true; play(sound); fn(); }; // a last shot is not a yes
  const leave = () => go(onDone, 'back'), retry = () => go(onAgain, 'pick');

  const act = useRef(null);
  act.current = (e) => {
    const p = hunt.state.phase, k = e.key;
    if (k === 'Escape') { e.preventDefault(); if (p === 'done') leave(); else if (p === 'ready') { paid.current = true; left.current = true; play('back'); onDone(); } else hunt.finish(); return; }
    if (p === 'done' && end?.lost && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'w', 's'].includes(k)) { e.preventDefault(); if (!e.repeat) { play('move'); setSel(1 - sel); } return; }
    if (k === 'Enter' || k === ' ' || k.toLowerCase() === 'e') { e.preventDefault(); if (e.repeat) return; if (p === 'ready') { play('pick'); hunt.begin(); } else if (p === 'done') { if (end?.lost && sel === 0) retry(); else leave(); } else hunt.trigger = true; } else if (k.toLowerCase() === 'r') hunt.reload();
  };
  useEffect(() => {
    const d = (e) => act.current(e), u = (e) => { if (['Enter', ' ', 'e', 'E'].includes(e.key)) hunt.trigger = false; };
    window.addEventListener('keydown', d); window.addEventListener('keyup', u); return () => { window.removeEventListener('keydown', d); window.removeEventListener('keyup', u); };
  }, [hunt]);

  const at = (e) => { const b = root.current.getBoundingClientRect(); hunt.point(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); };
  const down = (e) => { if (s.phase !== 'on') return; at(e); if (e.button === 2) hunt.reload(); else hunt.trigger = true; };
  const made = s.hits >= need;
  return (
    <div className={`hunt-view ${s.phase}`} ref={root} onPointerMove={at} onPointerDown={down} onPointerUp={() => { if (hunt.w.cd < 0.2) hunt.trigger = false; }} onContextMenu={(e) => e.preventDefault()} data-testid="hunt">
      <i className="hunt-hurt" />
      {s.phase === 'on' && <>
        <div className="hunt-goal"><b>SHOOT THE {q.many}</b><span><s>{s.hits}</s> hit, <s>{s.left}</s> left</span>
          {trial && <div className={`hunt-tally ${made ? 'made' : ''}`} data-testid="hunt-tally"><p>{Array.from({ length: q.n }, (_, i) => <i key={i} className={`${i < s.hits ? 'on' : ''} ${i === need - 1 ? 'need' : ''}`} />)}</p><em>{made ? 'You have earned the town’s trust' : `${need - s.hits} more to earn the town’s trust`}</em></div>}
        </div>
        <svg ref={sight} className={`hunt-sight ${s.hot ? 'hot' : ''}`} viewBox="-20 -20 40 40" aria-hidden="true"><circle r="1.3" /><path d="M0-15V-8M0 8V15M-15 0H-8M8 0H15" /></svg>
        <button className={`hunt-ammo ${s.reload ? 'dry' : ''}`} onPointerDown={(e) => { e.stopPropagation(); hunt.reload(); }} aria-label="Reload"><span>{Array.from({ length: s.clip }, (_, i) => <i key={i} className={i < s.ammo ? 'on' : ''} />)}</span><b>{s.reload ? 'RELOADING' : s.gun}</b></button>
        {s.bitten > 0 && <p className="hunt-word" key={s.bitten}>{pays ? 'BITTEN, ONE LESS TO SELL' : 'BITTEN, ONE LESS'}</p>}
      </>}
      {s.phase === 'ready' && (
        <div className="hunt-card" data-testid="hunt-brief">
          <h2>SHOOT THE {q.many}</h2>
          {trial ? <><p>{q.n} of them are running around near {town}. Hit {need} or more, and the town trusts you.</p><p>{pays ? `Each one also pays ${rivets(each)}.` : 'This hunt pays no rivets, because you have already been paid since your last ride.'} {q.hint}</p></>
            : <><p>{q.n} of them are running around near {town}. Each one that you hit pays {rivets(each)}.</p><p>{q.hint}</p></>}
          <button className="mm-start" onClick={() => { play('pick'); hunt.begin(); }} data-testid="hunt-go"><span>START THE HUNT</span></button>
          <small>{TOUCH() ? 'Tap an animal to shoot at it. Tap the gun’s name to reload.' : 'Mouse or arrows to aim. Click or Enter to shoot. R to reload.'}</small>
        </div>
      )}
      {s.phase === 'done' && end && (
        <div className={`hunt-card ${end.won ? 'won' : ''}`} data-testid="hunt-done">
          <h2>{end.won ? `${town} TRUSTS YOU` : `${s.hits} OF ${q.n}`}</h2>
          {end.won && <p className="pay">{s.hits} OF {q.n}{end.scrap > 0 ? `, +${rivets(end.scrap, true)}` : ''}</p>}
          {!end.won && (pays || !trial) && <p className="pay">+{rivets(end.scrap, true)}</p>}
          {trial && who && <p className="says">“{end.won ? who.test.won : who.test.lost}” <b>{who.name}</b></p>}
          {end.won ? end.gains.map((g) => <p className="gain" key={g}>{g}</p>)
            : end.lost ? <p>{need - s.hits} more, and the town would trust you.{pays && end.scrap > 0 ? ' If you try again now, it pays no rivets.' : ''}</p>
              : <p>{s.hits >= q.n ? 'You hit every one of them.' : s.hits ? `The ${q.many.toLowerCase()} return after your next ride.` : 'You hit none of them. They return after your next ride.'}</p>}
          <div className="hunt-acts">
            {end.lost && <button className={`mm-start ${sel ? 'dim' : ''}`} onPointerEnter={() => setSel(0)} onClick={retry} data-testid="hunt-again"><span>TRY AGAIN</span></button>}
            <button className={`mm-start ${end.lost && !sel ? 'dim' : ''}`} onPointerEnter={() => setSel(1)} onClick={leave} data-testid="hunt-leave"><span>BACK TO TOWN</span></button>
          </div>
        </div>
      )}
    </div>
  );
}
