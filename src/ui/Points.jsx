import React from 'react';
import { EVERY, allLearned, freePoints, gain, inPoints, mostOf, nameOf, nextPrice, pointsAt, xpForLevel } from '../game/skills.js';
import { loadCareer, toSpend } from '../game/career.js';
import { loadRpg } from '../game/rpg.js';
import { perksDue } from '../game/perks.js';
import './points.css';

// ---------------------------------------------------------------------------
// Skill points, wherever you can see them: the tag that says there are some to
// spend, and a skill as a row, with what the next level changes.
// ---------------------------------------------------------------------------

// A stamped tag, only there when there is something you could learn with them
// (toSpend in career.js). It says how many; whoever puts it somewhere says where to go.
export function PointsTag({ n, onClick, title, className = '' }) {
  if (!n) return null;
  const inside = <><b>{n}</b><span>{n === 1 ? 'POINT' : 'POINTS'}</span></>, all = { className: `pt-tag ${className}`, title, 'data-testid': 'points-tag' };
  return onClick ? <button {...all} onClick={onClick} aria-label={`${inPoints(n)}. ${title || ''}`}>{inside}</button> : <span {...all}>{inside}</span>;
}

export const Pips = ({ lvl, of }) => <i className="pt-pips" aria-label={`${lvl} of ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < lvl ? 'on' : ''} />)}</i>;

// what a level brings: "a skill point", or two of them, from one level to another
export const brings = (was, now) => { const n = pointsAt(now) - pointsAt(was); return n > 0 ? inPoints(n) : ''; };

// on the healer's page: how many there are, and when the next one comes
export function Purse({ n, level, xp }) {
  const next = xpForLevel(level + 1) - Math.floor(xp);
  return <p className="pt-purse" data-testid="skill-points"><b>{n}</b><span>skill {n === 1 ? 'point' : 'points'} to spend</span><small>Level {level + 1} brings {brings(level, level + 1).replace(/^1 /, 'another ').replace(/^2 /, 'two ').replace(/^3 /, 'three ')}, in {next.toLocaleString('en-US')} XP.</small></p>;
}

// the inside of an answer that teaches you something
export function SkillLine({ s: { id, lvl, cost, dear } }) {
  return (
    <span className={`pt-skill ${dear ? 'dear' : ''} ${cost === null ? 'full' : ''}`} data-testid={`learn-${id}`}>
      <b>{nameOf(id)}</b><Pips lvl={lvl} of={mostOf(id)} /><em>{cost === null ? 'LEARNED' : <>{cost}<small> {cost === 1 ? 'point' : 'points'}</small></>}</em>
      <u>{cost === null ? 'You have learned everything.' : gain(id, lvl)}</u>
    </span>
  );
}

// the same for a job on the bike: five steps of it, and what one more changes
export function WorkLine({ name, w: { key, lvl, max, cost, dear, does } }) {
  return (
    <span className={`pt-skill ${dear ? 'dear' : ''} ${cost === null ? 'full' : ''}`} data-testid={`work-${key}`}>
      <b>{name}</b><Pips lvl={lvl} of={max} /><em>{cost === null ? 'COMPLETE' : <>{cost}<small> tape</small></>}</em>
      <u>{does}</u>
    </span>
  );
}

// You went up a level, on whatever page it happened: what that is good for, and who to see about it
export function levelSays() {
  const s = loadRpg(), c = loadCareer(), n = freePoints(c, s.xp), out = [];
  if (toSpend(s.xp, c)) out.push(`You have ${n === 1 ? 'a skill point' : inPoints(n)}. You can use ${n === 1 ? 'it' : 'them'} to learn a skill from any healer.`);
  else if (n && !allLearned(c)) out.push(`You have ${inPoints(n)}, and the next level costs ${Math.min(...EVERY.map((k) => nextPrice(c, k) ?? 99))}.`);
  if (s.legsRidden > 0 && perksDue(s) > 0) out.push('You can choose a perk on the map.');
  return out.join(' ');
}
