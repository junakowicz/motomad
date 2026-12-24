import React, { useEffect, useRef, useState } from 'react';
import { QUARRY, payHunt, huntPay } from '../game/quarry.js';
import { play } from './uiSound.js';

// Words and sights over the first-person hunt (game/hunt.js does the rest).
const HOLD = 8000; // the brief goes away by itself, so a cabinet never hangs
export default function HuntView({ hunt, rpg, setRpg, town, onDone }) {
  const [s, setS] = useState({ ...hunt.state }), sight = useRef(null), root = useRef(null), paid = useRef(false), [won, setWon] = useState(0), shown = useRef(0);
  const q = QUARRY[hunt.kind];

  useEffect(() => { // follow the game; only re-render when a word changes
    let raf, last = ''; const tick = () => {
      const st = hunt.state, k = JSON.stringify(st); if (k !== last) { last = k; setS({ ...st }); }
      if (sight.current) { sight.current.style.left = `${(hunt.aim.x + 1) * 50}%`; sight.current.style.top = `${(1 - hunt.aim.y) * 50}%`; }
      if (root.current) root.current.style.setProperty('--hurt', hunt.hurt.toFixed(3)); raf = requestAnimationFrame(tick);
    }; tick(); const t = setTimeout(() => hunt.begin(), HOLD); return () => { cancelAnimationFrame(raf); clearTimeout(t); };
  }, [hunt]);

  const pay = () => { if (paid.current) return; paid.current = true; shown.current = performance.now(); setWon(huntPay(rpg, hunt.kind, hunt.state.hits)); setRpg(payHunt(rpg, hunt.kind, hunt.state.hits)); play('launch'); };
  useEffect(() => { if (s.phase === 'done') pay(); }, [s.phase]);
  const left = useRef(false), leave = () => { if (left.current || performance.now() - shown.current < 500) return; left.current = true; play('back'); onDone(); }; // a last shot is not a yes

  const act = useRef(null);
  act.current = (e) => {
    const p = hunt.state.phase, k = e.key;
    if (k === 'Escape') { e.preventDefault(); if (p === 'done') leave(); else if (p === 'ready') { paid.current = true; left.current = true; play('back'); onDone(); } else hunt.finish(); return; }
    if (k === 'Enter' || k === ' ' || k.toLowerCase() === 'e') { e.preventDefault(); if (e.repeat) return; if (p === 'ready') { play('pick'); hunt.begin(); } else if (p === 'done') leave(); else hunt.trigger = true; } else if (k.toLowerCase() === 'r') hunt.reload();
  };
  useEffect(() => {
    const d = (e) => act.current(e), u = (e) => { if (['Enter', ' ', 'e', 'E'].includes(e.key)) hunt.trigger = false; };
    window.addEventListener('keydown', d); window.addEventListener('keyup', u); return () => { window.removeEventListener('keydown', d); window.removeEventListener('keyup', u); };
  }, [hunt]);

  const at = (e) => { const b = root.current.getBoundingClientRect(); hunt.point(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); };
  const down = (e) => { if (s.phase !== 'on') return; at(e); if (e.button === 2) hunt.reload(); else hunt.trigger = true; };
  return (
    <div className={`hunt-view ${s.phase}`} ref={root} onPointerMove={at} onPointerDown={down} onPointerUp={() => { if (hunt.w.cd < 0.2) hunt.trigger = false; }} onContextMenu={(e) => e.preventDefault()} data-testid="hunt">
      <i className="hunt-hurt" />
      {s.phase === 'on' && <>
        <div className="hunt-goal"><b>SHOOT THE {q.many}</b><span><s>{s.hits}</s> hit, <s>{s.left}</s> left</span></div>
        <svg ref={sight} className={`hunt-sight ${s.hot ? 'hot' : ''}`} viewBox="-20 -20 40 40" aria-hidden="true"><circle r="1.3" /><path d="M0-15V-8M0 8V15M-15 0H-8M8 0H15" /></svg>
        <button className={`hunt-ammo ${s.reload ? 'dry' : ''}`} onPointerDown={(e) => { e.stopPropagation(); hunt.reload(); }} aria-label="Reload"><span>{Array.from({ length: s.clip }, (_, i) => <i key={i} className={i < s.ammo ? 'on' : ''} />)}</span><b>{s.reload ? 'RELOADING' : s.gun}</b></button>
        {s.bitten > 0 && <p className="hunt-word" key={s.bitten}>BITTEN, ONE LESS TO SELL</p>}
      </>}
      {s.phase === 'ready' && (
        <div className="hunt-card" data-testid="hunt-brief">
          <h2>SHOOT THE {q.many}</h2><p>{q.n} of them are loose in {town}. Each one you hit pays {huntPay(rpg, hunt.kind, 1)} scrap.</p><p>{q.hint}</p>
          <button className="mm-start" onClick={() => { play('pick'); hunt.begin(); }} data-testid="hunt-go"><span>START</span></button>
          <small>Mouse or arrows to aim. Click or Enter to shoot. R to reload.</small>
        </div>
      )}
      {s.phase === 'done' && (
        <div className="hunt-card" data-testid="hunt-done">
          <h2>{s.hits} OF {q.n}</h2><p className="pay">+{won} SCRAP</p><p>{s.hits >= q.n ? 'Not one got away.' : s.hits ? `The ${q.many.toLowerCase()} will be back after your next ride.` : 'Nothing hit, nothing paid. They will be back after your next ride.'}</p>
          <button className="mm-start" onClick={leave} data-testid="hunt-leave"><span>BACK TO TOWN</span></button>
        </div>
      )}
    </div>
  );
}
