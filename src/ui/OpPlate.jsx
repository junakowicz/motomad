import React, { useEffect, useState } from 'react';
import { face, shoot } from './faces.js';
import { GOODS } from '../game/goods.js';
import { BAD } from '../game/ops.js';
import { MORTAR } from '../game/surgery.js';
import './op.css';

// Under what a healer says: who is on the table and what every part of it costs, before you say yes. And who has just got up again.
// op: opDeal() in surgery.js. up: { id, name, says }
export default function OpPlate({ op, up }) {
  const id = (op || up).id, name = (op || up).name.toUpperCase(), [, redraw] = useState(0);
  useEffect(() => { const t = setTimeout(() => { if (shoot([id])) redraw((n) => n + 1); }, 30); return () => clearTimeout(t); }, [id]);
  const pic = <i>{face(id) && <img src={face(id)} alt="" draggable={false} />}</i>;
  if (up) return <div className="wl-gear wl-rider own wl-op" data-testid="op-up">{pic}<div><b>{name}</b><span className="says">“{up.says}”</span></div><em>OPERATION<br />DONE</em></div>;
  const row = (label, cost, free) => <li><span>{label}</span><b>{cost ? <>{cost}<small> rivets</small></> : <small>{free}</small>}</b></li>;
  return (
    <div className="wl-gear wl-rider wl-op" data-testid="op-plate">{pic}
      <div><b>{name}</b><span className="tag">{BAD[op.kind].replace(/^./, (c) => c.toUpperCase())}. Cannot ride or fight before the operation.</span>
        <ul>{op.why === 'none' ? row(`One ${GOODS[MORTAR].name.toLowerCase()}`, 0, 'not in stock') : row(`One ${GOODS[MORTAR].name.toLowerCase()}`, op.mortar, 'from your bag')}{row('The healer’s work', op.work, 'free, because the town is yours')}</ul></div>
      <em>{op.why === 'none' ? null : op.cost ? <>{op.cost}<small> rivets</small></> : 'FREE'}</em>
    </div>
  );
}
