import React, { useEffect, useRef } from 'react';

// one number that can be typed over. Enter or leaving it takes it, the arrows go up and down by its last digit
export function Num({ r, q, put }) {
  const el = useRef(null), take = (v) => put(r, q.field, v, q.was), done = () => { const v = parseFloat(el.current.value.replace(',', '.')); if (Number.isFinite(v)) take(v); else el.current.value = q.value; };
  useEffect(() => { if (el.current) el.current.value = q.value; }, [q.value]);
  return <span className={`sb-num ${q.tried ? 'is-tried' : ''}`}><input ref={el} type="text" inputMode="decimal" defaultValue={q.value} aria-label={`${r.name}: ${q.label}`} data-testid={`num-${r.id}-${q.field}`} onBlur={done} onKeyDown={(e) => { if (e.key === 'Enter') done(); if (e.key === 'Escape') { el.current.value = q.value; } const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); const n = (String(q.was).split('.')[1] || '').length, v = +((parseFloat(el.current.value) || 0) + d * 10 ** -n).toFixed(n + 1); el.current.value = v; take(v); } }} />
    {q.tried && <button title={`Back to ${q.was}`} aria-label={`${q.label} back to ${q.was}`} onClick={() => take(q.was)}>was {q.was}</button>}</span>;
}
