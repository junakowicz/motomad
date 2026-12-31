import React from 'react';
import { KEYS, RELICS, about, mine, nowAt, relic } from '../game/iron.js';
import { cap } from '../game/missions.js';
import { inWords } from '../game/copy.js';
import { doneAt } from '../game/brawl/jobs.js';

// Where every relic is to be had right now, in words. The map, the town and the garage all ask here.
// H: hauls.js once it is there. Without it nobody knows yet which stories are being asked for.
export const rareNow = (s, H, a) => nowAt(s, { a, tales: (id) => !!H?.asked(s, id), fights: (id) => !doneAt(s, id) });
const FOR = { iron: 'a contract on the board', haul: 'a long haul', fight: 'a fight on foot', tale: 'a long haul that you can do only once' };
const far = (n) => (n ? `${n === 1 ? 'one road' : `${inWords(n)} roads`} from here` : 'in this town');
const still = (n) => (n ? `, for ${n === 1 ? 'one more ride' : `${inWords(n)} more rides`}` : '');
export const where = (q) => <><b>{cap(q.town)}</b>, {far(q.roads)}: {FOR[q.kind]}{still(q.left)}</>;
export function Places({ list, most = 3 }) { return <ul className="gx-where" data-testid="relic-places">{list.slice(0, most).map((q) => <li key={`${q.town}${q.kind}${q.id || ''}`}>{where(q)}</li>)}</ul>; }
// for a town on the map: what somebody there pays with, the ones you haven't got first
export function rareIn(list, town) { const l = list.filter((q) => q.town === town && q.kind !== 'tale').sort((a, b) => a.again - b.again); return l.map((q) => `${q.again ? 'another ' : ''}${relic(q.key).name}`); }
// the page: what is closest and missing first, then what nobody has right now, then yours
export function inOrder(s, a, now) {
  const at = (k) => (mine(s, k, a) ? 200 : about(s, k, a) ? 190 : now.find((q) => q.key === k)?.roads ?? 100); return [...KEYS].map((k, i) => [k, at(k) + i / 100]).sort((x, y) => x[1] - y[1]).map(([k]) => k);
}
export const turnsUp = (key) => { const l = RELICS[key].in.map(cap); return `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`; };
export const short = (q) => (q.roads ? `${q.roads} ${q.roads === 1 ? 'ROAD' : 'ROADS'} AWAY` : 'IN THIS TOWN');
