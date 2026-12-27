import React, { useEffect, useRef, useState } from 'react';
import { LIVES, PREY, jobOf } from '../game/keepers.js';

// Words over a job for a keeper: on foot (game/favour.js), or behind a sight (game/hunt.js).
export default function FavourView({ game, keeper, onDone }) {
  const [s, setS] = useState({ ...game.state }), root = useRef(null), sight = useRef(null), over = useRef(false), watch = keeper.job === 'watch', job = jobOf(keeper);
  const lose = () => { if (over.current) return; over.current = true; onDone(false, true); };
  useEffect(() => { // follow the game; only re-render when a word changes
    if (watch) game.begin(); let raf, last = '';
    const tick = () => {
      const st = game.state, k = JSON.stringify(st); if (k !== last) { last = k; setS({ ...st }); }
      if (watch) { if (st.phase === 'on' && st.bitten >= LIVES) game.finish(); if (sight.current) { sight.current.style.left = `${(game.aim.x + 1) * 50}%`; sight.current.style.top = `${(1 - game.aim.y) * 50}%`; } root.current?.style.setProperty('--hurt', game.hurt.toFixed(3)); }
      if (st.phase === 'done' && !over.current) { over.current = true; const won = watch ? st.bitten < LIVES : st.won; setTimeout(() => onDone(won, false), 1100); }
      raf = requestAnimationFrame(tick);
    }; tick(); return () => cancelAnimationFrame(raf);
  }, [game]);
  useEffect(() => {
    const d = (e) => { if (e.key === 'Escape') { e.preventDefault(); lose(); return; } if (!watch) return; if (['Enter', ' ', 'e', 'E'].includes(e.key)) { e.preventDefault(); if (!e.repeat) game.trigger = true; } else if (e.key.toLowerCase() === 'r') game.reload(); }, u = (e) => { if (watch && ['Enter', ' ', 'e', 'E'].includes(e.key)) game.trigger = false; };
    window.addEventListener('keydown', d); window.addEventListener('keyup', u); return () => { window.removeEventListener('keydown', d); window.removeEventListener('keyup', u); };
  }, [game]);
  const at = (e) => { const b = root.current.getBoundingClientRect(); game.point(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); };
  const hands = watch ? { onPointerMove: at, onPointerDown: (e) => { if (s.phase !== 'on') return; at(e); if (e.button === 2) game.reload(); else game.trigger = true; }, onPointerUp: () => { if (game.w.cd < 0.2) game.trigger = false; }, onContextMenu: (e) => e.preventDefault() } : {};
  const bites = LIVES - (s.bitten || 0), on = s.phase === 'on';
  return (
    <div className={`hunt-view favour ${watch ? s.phase : 'walk'}`} ref={root} {...hands} data-testid="favour">
      {watch && <i className="hunt-hurt" />}
      <div className="hunt-goal"><b>{job.title}</b>
        {watch ? <span><s>{s.left}</s> to come, <s>{Math.max(0, bites)}</s> {bites === 1 ? 'bite' : 'bites'} left</span>
          : <span>{keeper.job === 'round' ? <>{s.who === keeper.name ? 'Back to' : 'Next:'} <u>{s.who}</u></> : <><s>{s.have}</s> of {s.need}</>}, <em className={s.left <= 10 ? 'short' : ''}><s>{s.left}</s> seconds</em></span>}
      </div>
      {!watch && s.word && <p className="hunt-word calm" key={s.word}>{s.word}</p>}
      {watch && s.bitten > 0 && on && <p className="hunt-word" key={s.bitten}>BITTEN</p>}
      {watch && s.phase === 'done' && <p className="hunt-word calm">{bites > 0 ? `NO MORE ${PREY[keeper.prey]}` : 'TOO MANY BITES'}</p>}
      {!watch && s.arrow && <svg className="fav-arrow" viewBox="-20 -20 40 40" style={{ left: `${s.arrow.x}%`, top: `${s.arrow.y}%`, transform: `translate(-50%, -50%) rotate(${s.arrow.a}deg)` }} aria-hidden="true"><path d="M0-14 12 10 0 4-12 10z" /></svg>}
      {watch && on && <>
        <svg ref={sight} className={`hunt-sight ${s.hot ? 'hot' : ''}`} viewBox="-20 -20 40 40" aria-hidden="true"><circle r="1.3" /><path d="M0-15V-8M0 8V15M-15 0H-8M8 0H15" /></svg>
        <button className={`hunt-ammo ${s.reload ? 'dry' : ''}`} onPointerDown={(e) => { e.stopPropagation(); game.reload(); }} aria-label="Reload"><span>{Array.from({ length: s.clip }, (_, i) => <i key={i} className={i < s.ammo ? 'on' : ''} />)}</span><b>{s.reload ? 'RELOADING' : s.gun}</b></button>
      </>}
      {on && <button className="fav-quit" onPointerDown={(e) => e.stopPropagation()} onClick={lose} data-testid="favour-quit">GIVE UP <i>ESC</i></button>}
    </div>
  );
}
