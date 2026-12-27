import React, { useEffect, useState } from 'react';
import { Lesson, STEPS, SHOTS } from '../game/lessons.js';

const EVERY = 50;
// one small card at the edge of the road: what to press, why, and how far along
export default function LessonCard({ gameRef, touch }) {
  const [now, setNow] = useState(null), [lesson] = useState(() => new Lesson());
  useEffect(() => {
    if (lesson.over) return;
    let was = '', last = performance.now();
    const iv = setInterval(() => {
      const g = gameRef.current, t = performance.now(), dt = Math.min(0.2, (t - last) / 1000); last = t; if (!g) return;
      const n = lesson.look(g, dt, touch), sign = JSON.stringify(n && { ...n, fill: n.fill == null ? null : Math.round(n.fill * 40) });
      if (sign !== was) { was = sign; setNow(n); }
      if (lesson.over) clearInterval(iv);
    }, EVERY);
    const key = (e) => { if (e.key.toLowerCase() === 'x' && !e.repeat && was && was !== 'null') { lesson.skip(); setNow(null); } };
    window.addEventListener('keydown', key);
    return () => { clearInterval(iv); window.removeEventListener('keydown', key); };
  }, [gameRef, lesson, touch]);
  if (!now) return null;
  return (
    <div className={`h-lesson ${now.good ? 'good' : ''}`} data-testid="lesson" data-step={now.id} role="status">
      <small>{STEPS.map((s, i) => <i key={s.id} className={i < now.at || (i === now.at && now.good) ? 'on' : i === now.at ? 'now' : ''} />)}</small>
      <b>{now.title}</b>
      <span>{now.what}{now.count != null && !now.good && ` ${now.count}/${SHOTS}`}</span>
      {now.fill != null && <u><s style={{ transform: `scaleX(${now.fill})` }} /></u>}
      {now.why && <em>{now.why}</em>}
      {now.id !== 'bye' && (touch ? <button onPointerDown={() => { lesson.skip(); setNow(null); }}>SKIP</button> : <em className="skip">X skips the lesson</em>)}
    </div>
  );
}
