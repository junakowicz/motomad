import React from 'react';
import { BARS, LEVELS, bikeLevels } from '../game/bikes.js';
import './bars.css';

// what a machine is good at, the same four bars wherever one is shown. `big` is the garage's;
// `then` is the same machine after some work, and what it would gain is drawn paler
export default function BikeBars({ bike, big = false, then = null }) {
  const l = bikeLevels(bike), m = then ? bikeLevels(then) : l;
  return (
    <ul className={`bars ${big ? 'big' : ''}`} style={{ '--of': LEVELS }} data-testid="bike-bars">
      {BARS.map(([name, k]) => <li key={k} aria-label={`${name} ${l[k]} of ${LEVELS}`}><small>{name}</small><i style={{ '--n': l[k], '--m': Math.max(l[k], m[k]) }} /><b>{l[k]}</b></li>)}
    </ul>
  );
}
