import { ROADS, SETTLEMENTS } from './rpg.js';
import { TRACKS } from './tracks.js';
import { TOWNSFOLK } from './townTalk.js';
import { AREA, CLOSE, areaOf, fieldAt } from './regions.js';
import { FRAIL } from './roadguns.js';
import { TOWNS_ALL, allOurs, canFound, flagCount, flagState } from './faction.js';
import { IDS, heldBy, isGone, townsOf } from './powers.js';
import { arenaState } from './bosses.js';
import { both, cap, gunsOn, lateAt, nextFlag, spoken, suitHint } from './missions.js';
import { isDue, plotOf, told, waited } from './plot.js';
import { AREAS, FOES, HELPS, NEED, NOW, PRINTED, QUIET, START, TROUBLE, VEIL } from './plotTalk.js';

// ---------------------------------------------------------------------------
// The pages about the main story: which one comes next, and what is left to do.
//   page   { id, kind, from, role, title, text: [..], said: somebody says it, towns: [..] to mark on the small map }
// All of it is worked out from the save. Nothing is rolled, so a page does not change while it is being read.
// ---------------------------------------------------------------------------
const towns = Object.keys(SETTLEMENTS), T = TOWNS_ALL;
const hash = (t) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export const elderOf = (t) => TOWNSFOLK[t].elder;
const ours = (s, t) => !!s.flags?.[t];
// the roads whose mycelium has met: a flag at both ends
export const joined = (s) => ROADS.filter((r) => ours(s, r.a) && ours(s, r.b));
export const joinedTo = (s, t) => ROADS.filter((r) => r.a === t || r.b === t).map((r) => (r.a === t ? r.b : r.a)).filter((q) => ours(s, q));

// ---- the pages -----------------------------------------------------------------
const byElder = (kind, t, [title, text]) => ({ id: `${kind}:${t}`, kind, from: `${elderOf(t).name}, ${SETTLEMENTS[t].name}`, role: elderOf(t).role, title, text: [text], said: true, towns: [t] });
function byRoad(r) {
  const h = hash(r.trackId), [a, b] = h % 2 ? [r.a, r.b] : [r.b, r.a], [A, B] = [cap(a), cap(b)], road = TRACKS.find((t) => t.id === r.trackId).name;
  return { id: `road:${r.trackId}`, kind: 'road', from: `${SETTLEMENTS[a].name} AND ${SETTLEMENTS[b].name}`, title: `HELP CAME FROM ${SETTLEMENTS[b].name}`, towns: [a, b],
    text: [`${TROUBLE[(h >>> 3) % TROUBLE.length](A)} Nobody rode out to ask for help. In ${B} people noticed the same evening that something was wrong, because the mycelium under ${road} joins the two towns. In the morning they sent ${HELPS[b]}.`] };
}
const byVeil = (n) => ({ id: `veil:${n}`, kind: 'veil', from: 'MOTHER VEIL, MOTHERCAP', role: 'a letter', title: VEIL[n][0], text: [VEIL[n][1]], said: true, towns: [] });
const ended9 = (s) => !!s?.bosses?.bitomer; // VERSION NINE is beaten
const byQuiet = (n, s) => { const [t, title, text, since] = n === 'end' ? PRINTED : QUIET[n]; return { ...byElder('quiet', t, [title, (ended9(s) && since) || text]), id: `quiet:${n}` }; };
function byFoe(id, s) { const l = townsOf(s, id); return { id: `foe:${id}`, kind: 'foe', from: 'THE ASH BELT', title: FOES[id][0], text: [`${FOES[id][1]}${l.length ? ` Their banner flies over ${both(l.map(cap))}.` : ''}`], towns: l }; }
function byArea(n) {
  const l = towns.filter((t) => AREA[t] === n);
  return { id: `area:${n}`, kind: 'area', from: `AREA ${n}: ${l.map((t) => SETTLEMENTS[t].name).join(', ')}`, title: AREAS[n][0], text: [AREAS[n][1]], towns: l };
}
const first = () => ({ id: 'start', kind: 'start', from: START.from, title: START.title, text: START.text, towns: [] });
export function pageOf(id, s) {
  const [k, v] = id.split(':'); if (k === 'start') return first(); if (k === 'need' && NEED[v]) return byElder('need', v, NEED[v]); if (k === 'now' && NOW[v]) return byElder('now', v, NOW[v]);
  if (k === 'quiet' && (QUIET[v] || v === 'end')) return byQuiet(v, s); if (k === 'veil' && VEIL[v]) return byVeil(+v); if (k === 'area' && AREAS[v]) return byArea(+v); if (k === 'foe' && FOES[v]) return byFoe(v, s); const r = k === 'road' && ROADS.find((q) => q.trackId === v); return r ? byRoad(r) : null;
}
export const ALL = ['start', ...towns.flatMap((t) => [`need:${t}`, `now:${t}`]), ...ROADS.map((r) => `road:${r.trackId}`), ...Object.keys(VEIL).map((n) => `veil:${n}`), ...Object.keys(QUIET).map((n) => `quiet:${n}`), 'quiet:end', ...Object.keys(AREAS).map((n) => `area:${n}`), ...Object.keys(FOES).map((id) => `foe:${id}`)];

// How many flags it takes until a page about the Quiet may come: one more for each, from 2 on. The last flags go up quickly
// one after another, so the last page has to be due well before them. The numbers in QUIET are only names, older saves know them.
const LATE = 12;
export const quietAt = (n) => 2 + Object.keys(QUIET).indexOf(String(n));

// what is true at the moment, the most fitting first
function fits(s) {
  const here = s.location, aim = s.founded ? aimOf(s) : null, near = ROADS.filter((r) => r.a === here || r.b === here).map((r) => (r.a === here ? r.b : r.a)), order = [...new Set([here, aim, ...near, ...towns].filter(Boolean))];
  const open = order.filter((t) => !ours(s, t)).map((t) => `need:${t}`), now = order.filter((t) => ours(s, t)).map((t) => `now:${t}`), net = joined(s).sort((a, b) => +(b.a === here || b.b === here) - +(a.a === here || a.b === here)).map((r) => `road:${r.trackId}`);
  const foes = s.founded ? IDS.filter((id) => !isGone(s, id)).map((id) => `foe:${id}`) : [], l = [[open[0]], net, now, open.slice(1, 3), foes, open.slice(3)].flat().filter(Boolean);
  return s.founded ? l : l.filter((id) => areaOf(id.split(':')[1]) <= Math.max(2, areaOf(here))); // nobody has told a new rider about the far south
}
// something has just happened that is worth a page of its own: -> [id, the ones it makes out of date]
function news(s) {
  const { seen } = plotOf(s), n = flagCount(s), a = areaOf(s.location);
  if (!s.founded && !(s.legsRidden > 0) && !seen.includes('start')) return ['start', []]; if (waited(s) < 1) return null;
  if (ended9(s) && !seen.includes('quiet:end')) return ['quiet:end', []];
  const at = Object.keys(VEIL).map(Number).filter((k) => k <= n), v = at.at(-1); if (v && !s.ended && !seen.includes(`veil:${v}`)) return [`veil:${v}`, at.slice(0, -1).map((k) => `veil:${k}`)];
  return a > 1 && waited(s) > 1 && !seen.includes(`area:${a}`) ? [`area:${a}`, []] : null;
}
// -> the page that the map should show now, or null
export function nextPage(s) {
  const n = news(s); if (n) return { ...pageOf(n[0], s), also: n[1] }; if (!isDue(s)) return null;
  const { seen } = plotOf(s), last = seen.at(-1)?.split(':')[0], why = Object.keys(QUIET).find((n) => !seen.includes(`quiet:${n}`)); // why the Quiet happened: the next piece as soon as there are flags enough, at most every third page, so that the towns and the next flag are not forgotten. Every second one near the end, or fast players would miss the last of them
  if (why && s.founded && quietAt(why) <= flagCount(s) && !seen.slice(flagCount(s) < LATE ? -2 : -1).some((id) => id.startsWith('quiet:'))) return { ...pageOf(`quiet:${why}`, s), also: [] };
  // everything once. What a town suffers and what has become better take turns, whatever letter came in between, and so do the sorts within each. Then again from the one you read longest ago
  const l = fits(s), fresh = l.filter((id) => !seen.includes(id)), sort = (q) => q.split(':')[0], good = (q) => ['now', 'road'].includes(sort(q)), plain = seen.filter((q) => good(q) || ['need', 'foe'].includes(sort(q)));
  const turn = !!plain.length && !good(plain.at(-1)), side = fresh.filter((q) => good(q) === turn), before = plain.filter((q) => good(q) === turn).at(-1);
  const id = side.find((q) => !before || sort(q) !== sort(before)) || side[0] || fresh.find((q) => sort(q) !== last) || fresh[0] || [...l].sort((a, b) => seen.indexOf(a) - seen.indexOf(b))[0]; return id ? { ...pageOf(id, s), also: [] } : null;
}
export const read = (s, page) => told(s, page.id, page.also || []);

// ---- what is left to do ----------------------------------------------------------
// the town to go for: the one you have pinned, or else the one that is closest to being yours
export const aimOf = (s) => { const t = /^flag:/.test(s.goal || '') ? s.goal.slice(5) : null; return t && SETTLEMENTS[t] && !ours(s, t) ? t : nextFlag(s); };
// -> { head, flags, roads, town, list: [{ ok, name, text }], pays }
export function standing(s) {
  const flags = flagCount(s), roads = joined(s).length, base = { flags, all: T(), roads, town: null, list: [], pays: '' };
  if (!s.founded) return { ...base, title: 'FOR NOW', head: 'You have a bike, and every town has work for somebody who rides.', pays: canFound(s) ? 'A letter is waiting for you on the map.' : 'Carry what the towns need, win races and get to know the people. The rivets buy a better bike and better armour, and you will need both on the roads further out.' }; // the flags are Mother Veil's idea, and her letter tells it
  const head = allOurs(s) ? `All ${T()} towns are joined. Keep it that way.` : flags ? `${flags} of ${T()} towns have your flag.${roads ? ` Mycelium grows along ${roads === 1 ? 'one road' : `${roads} of the roads`} between them.` : ' No two of them are joined yet.'}` : `None of the ${T()} towns has your flag yet.`;
  const town = allOurs(s) ? null : aimOf(s); if (!town) return { ...base, head };
  const f = flagState(s, town), N = cap(town), late = Math.round(lateAt(town)), slow = lateAt(town) > CLOSE, g = gunsOn(town, s), frail = g.hits < FRAIL, { bike, lvl } = fieldAt(town, true), foe = heldBy(s, town), pit = arenaState(s, town);
  const list = f.roads ? [{ ok: true, name: 'Roads', text: 'All won.' }] : [
    { ok: false, name: 'Roads', text: `${f.won} of ${f.need} won.` },
    { ok: !slow, name: 'Bike', text: slow ? `About ${late} seconds too slow. Rivals there ride as fast as a ${bike.name} with ${lvl} engine upgrade${lvl === 1 ? '' : 's'}.` : 'Fast enough for the roads there.' },
    { ok: !frail, name: 'Armour', text: frail ? `Too weak. You would be out after about ${Math.max(1, Math.round(g.hits))} hits. ${suitHint(s)}`.trim() : 'Strong enough for the guns there.' }];
  if (foe) list.push({ ok: false, name: 'Banner', text: `${spoken(foe).replace('the', 'The')} hold the town. Win the banner race and the fight for it.` });
  list.push({ ok: f.boss, name: 'Arena', text: f.boss ? 'The boss is beaten.' : pit.state === 'open' ? `${pit.boss.name} is waiting for you.` : 'It opens when all the roads are won.' });
  const lack = [!f.roads && slow && 'a faster bike', !f.roads && frail && 'better armour'].filter(Boolean);
  return { ...base, head, town, name: N, ready: f.ready, list, pays: f.ready ? `You can plant your flag in ${N} now.` : lack.length ? `You need ${both(lack)} for ${N}. Contracts, long hauls and fights on foot pay for ${lack.length > 1 ? 'them' : 'it'}.` : f.roads ? `Win the fight in ${N}, and the flag can go up.` : `You are well enough equipped for ${N}. Win the roads that lead there.` };
}
// one line for the card after planting
export function joinLine(s, t) { const l = joinedTo(s, t).map(cap); return l.length ? `The mycelium has grown along the road and joins it to ${both(l)}. From now on these towns notice when one of the others needs help.` : 'No town beside it has a mettacap yet. When one of them does, the mycelium joins the two along the road.'; }
