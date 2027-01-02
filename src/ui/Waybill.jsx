import React from 'react';
import { CHANCES } from '../game/haul.js';
import { SETTLEMENTS } from '../game/rpg.js';
import { getBike } from '../game/bikes.js';
import { applyUpgrades, upgradesOn } from '../game/career.js';
import { CLOSE, PLAIN, areaOf, behindThem, fieldAt, outgrown } from '../game/regions.js';
import { gunsOn } from '../game/missions.js';
import { FRAIL } from '../game/roadguns.js';
import './haul.css';
import { tape } from '../game/money.js';

// How a long haul looks wherever it turns up: a waybill, on brown paper, with the way printed on it and a stamp for every road that is done.

// three chances, as strokes somebody has painted, and crossed out
export const Marks = ({ left }) => <span className="hl-marks" role="img" aria-label={`${left} of ${CHANCES} chances left`} data-testid="haul-marks">{Array.from({ length: CHANCES }, (_, i) => <svg key={i} viewBox="0 0 24 30" className={i < left ? '' : 'gone'}><path className="m" d="M9 3l7 1-2 23-7-1z" />{i >= left && <path className="x" d="M1 23L22 7" />}</svg>)}</span>;
// what stands between two towns
const Swords = () => <svg viewBox="0 0 24 24" className="fi" role="img" aria-label="a fight"><path d="M4 3l12 12M20 3L8 15M5 14l5 5M19 14l-5 5M6 18l-3 3M18 18l3 3" /></svg>;
// the way from town to town: done, now, still to come. v: page() in haulRun.js
export function Strip({ v }) {
  const steps = []; let fights = 0; for (const c of v.way) { if (c.k === 'ride') { steps.push({ ...c, fights }); fights = 0; } else if (c.k === 'fight') fights++; }
  return (
    <ol className="hl-strip" data-testid="haul-strip">
      {v.n > 0 && <li className="done"><b>{v.n} {v.n === 1 ? 'ROAD' : 'ROADS'}</b><em>DONE</em></li>}
      <li className="here"><b>{SETTLEMENTS[v.here].name}</b></li>
      {steps.map((c, i) => <React.Fragment key={c.id}><li className={`road ${i ? '' : 'now'}`}>{c.fights > 0 && <Swords />}<small>{c.km.toFixed(1)} km</small></li><li className="town"><b>{SETTLEMENTS[c.to].name}</b></li></React.Fragment>)}
      {fights > 0 && <li className="road last"><Swords /></li>}
    </ol>
  );
}

// ---- a haul nobody has started yet: on the board, on the map and in the hand of whoever asks you. H: hauls.js, q: one of its offers
export const SIGNED = 'M4 3h13l3 3v15H4zM8 8h8M8 12h8M8 16h4M15 17.5l2 2 3.5-5'; // 24 x 24: a waybill, and somebody has signed it
export const Tag = ({ n = null }) => <span className="hl-tag">LONG HAUL{n ? `, ${n} ROADS` : ''}</span>;
const many = (n, one, more = `${one}S`) => <span><b>{n}</b> {n === 1 ? one : more}</span>;
// what it brings, in words: [what counts most, the rest]
export function brings(H, T, f) {
  const P = T.pay || {}, name = P.relic && H.thingName(P.relic), more = [name && (f.swap ? `${name}, WHICH YOU ALREADY HAVE, SO YOU GET ${tape(f.swap, true)} MORE` : f.again ? `ANOTHER ${name}` : name), P.part && H.thingName(`part:${P.part}`), P.trust && `THE TRUST OF ${SETTLEMENTS[P.trust].name}`, ...Object.entries(P.get || {}).map(([g, n]) => `${n} ${H.things(g, n).toUpperCase()}`)].filter(Boolean);
  return [f.each ? `${tape(f.each % 1 ? f.each.toFixed(1) : f.each, true)} FOR EACH OF ${f.load.n}${f.scrap ? `, AND ${f.scrap}` : ''}` : tape(f.scrap, true), `${f.xp} XP`, ...more];
}
// how strong the rivals on the way are, and if what you ride is a match for the strongest of them (regions.js)
function onTheWay(f, bike, s) {
  const to = f.way.filter((w) => w.k === 'ride').map((w) => w.to).sort((a, b) => areaOf(a) - areaOf(b) || fieldAt(a).bike.topSpeed - fieldAt(b).bike.topSpeed), last = to.at(-1), [a, b] = [areaOf(to[0]), areaOf(last)], mine = bike && getBike(bike), up = outgrown(last), late = mine ? behindThem(applyUpgrades(mine, upgradesOn(mine.id)), last, false, PLAIN, up) : 0, n = mine && s?.legsRidden != null ? gunsOn(last, s).hits : FRAIL, guns = n < FRAIL ? n : 0;
  return `It goes through ${a === b ? `area ${a}` : `areas ${a} to ${b}`}. The fastest rivals on the way have bikes as fast as ${up ? `your ${up.best.name}` : `a ${fieldAt(last).bike.name}`}.${late > 4 * CLOSE ? ` Your ${mine.name} is much slower than that.` : late > CLOSE ? ` Your ${mine.name} is a little slower than that.` : ''}${guns ? ` Their guns are too strong for your armour: you are out after ${Math.max(1, Math.round(guns))} hits.` : ''}`;
}
export function Bill({ H, q, s, f = H.facts(q.story, s), slim = false, bike = null }) {
  const T = q.story, bag = H.own(s, T), fights = f.way.filter((w) => w.k === 'fight').length, by = H.asker(T), get = brings(H, T, f);
  return (
    <div className={`hl-bill hl-offer ${slim ? 'slim' : ''}`} data-testid="haul-bill" data-haul={q.key}>
      <header><b>{T.name}</b><span>{q.kind ? H.KIND[q.kind].label : 'CAN BE DONE ONLY ONCE'}</span></header>
      <p className="hl-size">{many(f.legs[1], 'ROAD')}{many(fights, 'FIGHT')}<span>ABOUT <b>{f.minutes}</b> MIN</span></p>
      <Strip v={{ n: 0, here: T.town, way: f.way }} />
      <p className="hl-gets"><small>{q.kind === 'round' ? T.pay?.relic ? 'FOR FIRST PLACE. SECOND PLACE GETS TWO THIRDS OF THE TAPE, THE OTHERS NOTHING' : 'FOR FIRST PLACE. SECOND PLACE GETS TWO THIRDS OF IT, THE OTHERS NOTHING' : 'WHEN IT IS DONE, YOU GET'}</small>{get.map((t, i) => <b key={t} className={i > 1 ? 'extra' : ''}>{t}</b>)}</p>
      {bag && <p className={`hl-own ${bag.have < bag.need ? 'short' : ''}`} data-testid="haul-own"><i><s style={{ width: `${(100 * bag.have) / bag.need}%` }} /></i>You have {bag.have} of {bag.need} {H.things(bag.good, bag.need)}</p>}
      {!slim && <p className="hl-ask"><b>{by?.name}<small>{T.by.where || by?.role}</small></b>{H.say(T.ask, s)}</p>}
      <p className="hl-rule" data-testid="haul-area">{onTheWay(f, bike, s)}</p>
      <p className="hl-rule">You ride all of it without a stop at a town, the map or the garage. The fuel is paid for, and you have {f.chances === 2 ? 'two' : 'three'} chances.</p>
      {q.why && !bag && <p className="hl-why">{q.why}</p>}
    </div>
  );
}
