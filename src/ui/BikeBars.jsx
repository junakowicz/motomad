import React from 'react';
import { BARS, LEVELS, bikeLevels, getBike } from '../game/bikes.js';
import './bars.css';

// what a machine is good at, the same five bars wherever one is shown. What it is sold with is amber, and what the work on
// its engine, tyres and brakes has added is blue, with a small number of its own. `big` is the garage's;
// `then` is the same machine after some more work, and what it would gain is drawn paler
export default function BikeBars({ bike, big = false, then = null }) {
  const l = bikeLevels(bike), m = then ? bikeLevels(then) : l, s = bikeLevels(getBike(bike.id));
  return (
    <ul className={`bars ${big ? 'big' : ''}`} style={{ '--of': LEVELS }} data-testid="bike-bars">
      {BARS.map(([name, k]) => { const own = Math.min(s[k], l[k]), more = l[k] - own; return <li key={k} aria-label={`${name} ${l[k]} of ${LEVELS}${more ? `, ${more} of it from upgrades` : ''}`}><small>{name}</small><i style={{ '--s': own, '--n': l[k], '--m': Math.max(l[k], m[k]) }} /><b>{more > 0 && <em>+{more}</em>}{l[k]}</b></li>; })}
    </ul>
  );
}
