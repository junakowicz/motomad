// ---------------------------------------------------------------------------
// A championship for several people on one network. The same two formats as
// alone (season.js), with these differences:
//   - People take the places of the slowest regulars, and start at the back,
//     the best placed of them last.
//   - Whoever is not there does not ride. In a full season the next regular
//     rides instead and a day off brings no points; in LAST ONE STANDING
//     nobody is sent home for a day off.
//   - Somebody new can sit down between races: in a full season any time, with
//     no points so far; in LAST ONE STANDING only before the first race.
//
// Rules only: no DOM, no Three. A season is nothing but its roads, its people
// and the order everybody came home in. The boss's game changes it, the relay
// keeps it on the host computer (lan/relay.mjs):
//   { v, id, kind, tracks: [id, ...], people: [{ id, name }, ...],
//     log: [{ r: [names, first to last], x: how many at the end were wrecked, w: 1 if nobody had to ride }, ...] }
// people[].id is the rider's own mark (who in the card, travel.js) and finds
// them again on another day; the name is theirs in this season only.
// ---------------------------------------------------------------------------
import { TRACKS } from '../tracks.js';
import { RIVALS } from '../rivals.js';
import { WILDCARDS, LOCALS, POWER_RIDERS } from '../wildcards.js';
import { RACE_POINTS } from '../career.js';
import { NAME_MAX, cleanName } from '../profile.js';
import { FORMATS, ME, PRIZE, calendar, draw, fieldOf, inOrder } from '../season.js';

export const RIDERS = { full: 13, last: 17 };
const MOST = 24; // people in one season: seats change hands, but there is an end to it
const roadOf = (id) => TRACKS.find((t) => t.id === id), REGULARS = { full: fieldOf('full').filter((n) => n !== ME), last: fieldOf('last').filter((n) => n !== ME) };
const TAKEN = new Set([ME, 'RIDER', ...[...RIVALS, ...WILDCARDS, ...LOCALS, ...POWER_RIDERS].map((r) => r.name)]); // nobody can be called what somebody on the road is called already
const markOf = (card) => String(card?.who ?? '').replace(/[^a-z0-9]/gi, '').slice(0, 24) || `n${cleanName(card?.name).replace(/[^\p{L}\p{N}]/gu, '')}`;
const seatOf = (name) => { const i = RIVALS.findIndex((r) => r.name === name); return i >= 0 ? { side: 'foe', i } : { side: 'foe', wild: WILDCARDS.find((w) => w.name === name).id }; }; // a regular's place on the grid

// a name nobody else has: ANNA, ANNA 2, ANNA 3
function unique(raw, used) {
  const base = cleanName(raw).trim() || 'RIDER'; if (!used.has(base) && !TAKEN.has(base)) return base;
  for (let n = 2; ; n++) { const t = ` ${n}`, name = `${base.slice(0, NAME_MAX - t.length).trim()}${t}`; if (!used.has(name) && !TAKEN.has(name)) return name; }
}

// ---- a season --------------------------------------------------------------
// who is still in it, in LAST ONE STANDING: the regulars best first, then the people
const startField = (s) => [...REGULARS.last.slice(0, RIDERS.last - s.people.length), ...s.people.map((p) => p.name)];

// It comes from a file, or over the line: believed only when every race in it
// could have happened
export function sound(s) {
  if (!s || s.v !== 1 || typeof s.id !== 'string' || !s.id || s.id.length > 40 || !FORMATS[s.kind] || !Array.isArray(s.tracks) || !Array.isArray(s.people) || !Array.isArray(s.log)) return false;
  if (!s.tracks.length || s.tracks.some((id) => !roadOf(id)) || new Set(s.tracks).size !== s.tracks.length || s.log.length > s.tracks.length || (s.kind === 'last' && s.tracks.length !== RIDERS.last - 1)) return false;
  const names = s.people.map((p) => p?.name), ids = s.people.map((p) => p?.id);
  if (names.length > (s.kind === 'last' ? RIDERS.last - 1 : MOST) || ids.some((i) => typeof i !== 'string' || !i || i.length > 40) || new Set(ids).size !== ids.length || new Set(names).size !== names.length || names.some((n) => typeof n !== 'string' || !n || cleanName(n) !== n || TAKEN.has(n))) return false;
  let left = s.kind === 'last' ? startField(s) : null;
  for (const e of s.log) {
    if (!Array.isArray(e?.r) || new Set(e.r).size !== e.r.length || !Number.isInteger(e.x) || e.x < 0 || e.x > e.r.length) return false;
    if (s.kind === 'full') {
      const h = e.r.filter((n) => names.includes(n)).length, there = new Set(REGULARS.full.slice(0, RIDERS.full - h));
      if (e.r.length !== RIDERS.full || !e.r.every((n) => names.includes(n) || there.has(n))) return false;
    } else {
      if (e.r.length < 2 || !e.r.every((n) => left.includes(n)) || (!e.w && left.some((n) => !names.includes(n) && !e.r.includes(n)))) return false; // only people can stay away
      left = left.filter((n) => n !== e.r[e.r.length - 1]);
    }
  }
  return true;
}

// A new one. people: whoever sits in the room now, [{ id: seat, card }]; they
// are in it even if they miss the first race. was: the season before, so that
// the roads LAST ONE STANDING left out come first this time.
export function begin(kind, people = [], was = null, rnd = Math.random) {
  const missed = kind === 'last' && was?.kind === 'last' && sound(was) ? TRACKS.map((t) => t.id).filter((id) => !was.tracks.includes(id)) : [];
  const id = Array.from({ length: 4 }, () => Math.floor(rnd() * 36 ** 4).toString(36).padStart(4, '0')).join(''), s = { v: 1, id, kind, tracks: kind === 'last' ? draw(missed, rnd) : calendar(), people: [], log: [] };
  return { ...s, people: faces(s, people).map((f) => ({ id: f.mark, name: f.name })) };
}

// Who is who: everybody in the room as this season knows them, in the same
// order. state: 'in' rides, 'new' rides and has never been here, 'out' went home
// for good, 'late' has to wait for the next season. Without a season all are new.
// maybe: somebody of that name is in it and not here today; only the rider can say
// whether that is them (a new browser forgets the mark).
export function faces(s, riders) {
  const people = s?.people || [], claimed = new Set(), used = new Set(people.map((p) => p.name)), marks = new Set(people.map((p) => p.id)), closed = s?.kind === 'last' && s.log.length > 0, still = s?.kind === 'last' ? new Set(left(s)) : null;
  const found = riders.map((r) => { const m = markOf(r.card), p = ['', '+2', '+3', '+4'].map((t) => people.find((q) => q.id === m + t)).find((q) => q && !claimed.has(q)); if (p) claimed.add(p); return p; }); // the same rider on two computers is two riders
  return riders.map((r, i) => {
    const p = found[i]; if (p) return { seat: r.id, card: r.card, name: p.name, mark: p.id, state: still && !still.has(p.name) ? 'out' : 'in', maybe: null };
    const raw = cleanName(r.card?.name).trim(), maybe = people.find((q) => !claimed.has(q) && (q.name === raw || q.name.replace(/ \d$/, '') === raw)) || null, name = unique(raw, used), m = markOf(r.card); used.add(name);
    let mark = m; for (let n = 2; marks.has(mark); n++) mark = `${m}+${n}`; marks.add(mark);
    return { seat: r.id, card: r.card, name, mark, state: closed ? 'late' : 'new', maybe };
  });
}
const left = (s) => { let f = startField(s); for (const e of s.log) f = f.filter((n) => n !== e.r[e.r.length - 1]); return f; };

// ---- how it stands -----------------------------------------------------------
const pts = (e, name) => { const k = e.r.indexOf(name); return k >= 0 && k < e.r.length - e.x ? RACE_POINTS[k] || 0 : 0; };
// Everything a screen wants to know, or null when it is no season at all.
//   race    from 0, the next one to ride; road: its track, null when it is over
//   table   [{ place, name, human, pts, rides, race, wrecked }] in order. place is null for somebody
//           still riding in LAST ONE STANDING; race: the one they went home after
//   people  [{ id, name, place, pts, rides, out, prize, mine: [place in every race, 0 if not there] }]
//           prize: what the season pays them, once their place is certain
export function standing(s) {
  if (!sound(s)) return null;
  const race = s.log.length, total = s.tracks.length, human = new Set(s.people.map((p) => p.name)), base = { id: s.id, kind: s.kind, race, total, tracks: s.tracks }, mine = (n) => s.log.map((e) => (e.w ? 0 : e.r.indexOf(n) + 1));
  if (s.kind === 'full') { // level on points: more wins, then more second places, and so on; then whoever did better last time out
    const all = [...REGULARS.full.map((name, i) => ({ name, i })), ...s.people.map((p, i) => ({ name: p.name, i: 20 + i }))].map((q) => ({ ...q, human: human.has(q.name), pts: 0, rides: 0, at: Array(RIDERS.full).fill(0), late: 99 }));
    for (const e of s.log) for (const q of all) { const k = e.r.indexOf(q.name); if (k < 0) { q.late = 99; continue; } q.pts += pts(e, q.name); q.rides++; q.at[k]++; q.late = k; }
    const table = all.filter((q) => q.human || (race ? q.rides : q.i < RIDERS.full - s.people.length)).sort((a, b) => { if (b.pts !== a.pts) return b.pts - a.pts; for (let k = 0; k < RIDERS.full; k++) if (b.at[k] !== a.at[k]) return b.at[k] - a.at[k]; return a.late - b.late || a.i - b.i; })
      .map((q, i) => ({ place: i + 1, name: q.name, human: q.human, pts: q.pts, rides: q.rides }));
    const over = race === total, prize = (q) => (!over ? 0 : PRIZE.full[q.place - 1] || (q.rides * 2 >= total ? PRIZE.finished : 0)); // turning up for the last race is not a season
    return { ...base, road: over ? null : s.tracks[race], over, champion: over ? table[0].name : null, left: table.length, table, people: s.people.map((p) => { const q = table.find((t) => t.name === p.name); return { id: p.id, name: p.name, place: race ? q.place : null, pts: q.pts, rides: q.rides, out: false, prize: prize(q), mine: mine(p.name) }; }) };
  }
  const gone = s.log.map((e, i) => ({ name: e.r[e.r.length - 1], race: i, place: RIDERS.last - i, wrecked: e.x > 0, stayed: !!e.w })), field = left(s), won = field.length === 1, over = won || !field.some((n) => human.has(n));
  const last = s.log[race - 1], form = (n) => (last ? last.r.indexOf(n) : -1), still = [...field].sort((a, b) => (form(a) < 0 ? 99 : form(a)) - (form(b) < 0 ? 99 : form(b))); // in the order they last came home
  const table = [...still.map((name) => ({ name, human: human.has(name), place: won ? 1 : null })), ...gone.slice().reverse().map((g) => ({ ...g, human: human.has(g.name) }))];
  return { ...base, road: over ? null : s.tracks[race], over, champion: won ? field[0] : null, left: field.length, field, gone, table, people: s.people.map((p) => { const q = table.find((t) => t.name === p.name); return { id: p.id, name: p.name, place: q.place, pts: 0, rides: mine(p.name).filter(Boolean).length, out: q.race != null, prize: PRIZE.last[q.place - 1] || 0, mine: mine(p.name) }; }) };
}

// ---- a race --------------------------------------------------------------------
// Can these riders start the next one? { ok }, or why not: 'over', 'nobody' (none
// of them is still in it) or 'alone' (nobody here to race against, only people
// who stayed at home: they are in `away`).
export function mayStart(s, riders) {
  const v = standing(s); if (!v || v.over) return { ok: false, why: 'over', away: [] };
  const here = faces(s, riders).filter((f) => f.state === 'in' || f.state === 'new'); if (!here.length) return { ok: false, why: 'nobody', away: [] };
  const names = new Set(here.map((f) => f.name)), away = s.people.map((p) => p.name).filter((n) => !names.has(n) && (s.kind === 'full' || v.field.includes(n)));
  return s.kind === 'last' && v.race && v.left - away.length < 2 ? { ok: false, why: 'alone', away } : { ok: true, away };
}

// The setup of LAN.md, or null when there is nothing to start. riders: whoever
// rides today, [{ id: seat, card }]; settings: the boss's own.
export function makeRace(s, riders, settings, rnd = Math.random) {
  if (!mayStart(s, riders).ok) return null; const v = standing(s), n = v.race;
  const here = faces(s, riders).filter((f) => f.state === 'in' || f.state === 'new').map((f) => ({ ...f, luck: rnd() })), fresh = here.filter((f) => f.state === 'new').length;
  const foes = s.kind === 'full' ? REGULARS.full.slice(0, RIDERS.full - here.length) : n ? REGULARS.last.filter((r) => v.field.includes(r)) : REGULARS.last.slice(0, RIDERS.last - s.people.length - fresh);
  const at = (f) => { const k = v.table.findIndex((q) => q.name === f.name); return !n || k < 0 ? 99 : k; }; // the best placed of them last; before anybody has a place, luck
  return { n, kind: s.kind, trackId: s.tracks[n], rain: rnd() < 0.2, seed: 1 + Math.floor(rnd() * (2 ** 31 - 2)), missiles: settings.missiles, aggression: settings.aggression, riding: settings.riding,
    grid: [...foes.map(seatOf), ...here.sort((a, b) => at(b) - at(a) || a.luck - b.luck).map((f) => ({ human: f.seat, name: f.name, card: f.card }))] };
}
const nameOf = (g) => (g.human ? g.name : g.wild ? WILDCARDS.find((w) => w.id === g.wild)?.name : RIVALS[g.i]?.name);

// what the boss sent, before anybody rides it
export function soundSetup(q) {
  if (!q || !Number.isInteger(q.n) || q.n < 0 || !FORMATS[q.kind] || !roadOf(q.trackId) || !(Number.isInteger(q.seed) && q.seed > 0 && q.seed < 2 ** 31) || !Array.isArray(q.grid) || q.grid.length < 2 || q.grid.length > RIDERS.last) return false;
  if (q.grid.some((g) => (g?.human ? !(Number.isInteger(g.human) && typeof g.name === 'string' && g.name && cleanName(g.name) === g.name) : !nameOf(g || {})))) return false;
  const names = q.grid.map(nameOf); return new Set(names).size === names.length;
}

// The results are in: a new season with this race in it, and with whoever rode
// it for the first time. The same one when the race does not belong to it, so
// it may be asked twice. rows as in game.hud.results.
export function settle(s, setup, rows) {
  if (!sound(s) || !soundSetup(setup) || setup.kind !== s.kind || setup.n !== s.log.length || setup.trackId !== s.tracks[setup.n]) return s;
  const who = (r) => (setup.grid[r.nid] ? nameOf(setup.grid[r.nid]) : r.name), all = setup.grid.map(nameOf), seen = new Set(), list = [];
  for (const r of rows) { const name = who(r); if (all.includes(name) && !seen.has(name)) { seen.add(name); list.push({ name, out: !!r.out, at: r.at }); } }
  for (const name of all) if (!seen.has(name)) list.push({ name, out: true, at: 0 }); // nobody is left out of a result
  const order = s.kind === 'last' ? inOrder(list) : [...list.filter((r) => !r.out), ...list.filter((r) => r.out)];
  const people = [...s.people]; for (const f of faces(s, setup.grid.filter((g) => g.human).map((g) => ({ id: g.human, card: g.card })))) if (f.state === 'new') people.push({ id: f.mark, name: setup.grid.find((g) => g.human === f.seat).name });
  const next = { ...s, people, log: [...s.log, { r: order.map((r) => r.name), x: list.filter((r) => r.out).length }] };
  return sound(next) ? next : s;
}

// Nobody here to race against, and the others stayed at home for good: they go
// home without a race, whoever did worst last time first.
export function walkover(s, riders) {
  const q = mayStart(s, riders); if (q.ok || q.why !== 'alone') return s; const v = standing(s), stay = v.field.find((n) => !q.away.includes(n)); if (!stay) return s;
  const next = { ...s, log: [...s.log, ...v.table.map((t) => t.name).filter((n) => q.away.includes(n)).reverse().map((n) => ({ r: [stay, n], x: 0, w: 1 }))] };
  return sound(next) ? next : s;
}

// What one race meant for one person: standing() afterwards, and who went home,
// what they got, where they are. before: the season as it was at the start.
export function verdict(before, setup, rows, seat) {
  const after = settle(before, setup, rows), v = after === before ? null : standing(after), name = setup.grid.find((g) => g.human === seat)?.name || null; if (!v) return null;
  const e = after.log[setup.n], byName = new Map(rows.map((r) => [setup.grid[r.nid] ? nameOf(setup.grid[r.nid]) : r.name, r])), me = v.people.find((p) => p.name === name) || null;
  return { ...v, after, me: name, rows: e.r.map((n, i) => ({ ...(byName.get(n) || { out: true }), name: n, pos: i + 1 })), home: v.kind === 'last' ? v.gone[setup.n] : null, got: pts(e, name), place: me?.place ?? null, pts: me?.pts ?? 0, next: v.road ? roadOf(v.road).name : null };
}
