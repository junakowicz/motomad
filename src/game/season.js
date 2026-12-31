// ---------------------------------------------------------------------------
// THE CHAMPIONSHIP: a season of races, in one of two formats.
//   full   every track there is, against the twelve regulars. Points for the
//          first ten home, and the most points win.
//   last   LAST ONE STANDING. Seventeen riders and sixteen races on sixteen of
//          the tracks, drawn anew each time. Exactly one rider goes home after
//          each race and is gone for good, until two are left to settle it.
//          (KNOCKOUT is something else: one race, the last cut every 15 s.)
//
// Rules only: no DOM, no Three. A season is saved as nothing but its roads and
// the order the riders came home in; everything else is worked out from that,
// so that a save can never disagree with itself:
//   { tracks: [id, ...], log: [{ r: [names, first to last], x: how many at the end were wrecked }, ...] }
// Both formats live side by side under one key. A race counts from the moment
// its results are in (settle); one that was left in the middle is ridden again.
// ---------------------------------------------------------------------------
import { TRACKS } from './tracks.js';
import { RIVALS } from './rivals.js';
import { WILDCARDS } from './wildcards.js';
import { RACE_POINTS } from './career.js';
import { gainXp } from './rpg.js'; // only ever used inside functions

const KEY = 'motomad-season';
export const ME = 'YOU'; // as in Game's results
export const FORMATS = {
  full: { name: 'FULL SEASON', line: 'One race on every road. The first ten riders get points, and whoever has the most at the end wins.', rule: 'The first ten riders get points.' },
  last: { name: 'LAST ONE STANDING', line: 'After every race the last rider is out for good. The last race is a duel between two riders.', rule: 'The last rider to finish is out for good. Whoever wrecks first counts as last.' },
};

// Experience when a season is over, on top of the score of every single race
// (career.js). By final place; `finished` for everybody else who rode a full
// season to its end. The two titles are worth the same, about ten wins.
export const PRIZE = { full: [1000, 600, 400], finished: 150, last: [1000, 400] };

// ---- the roads -------------------------------------------------------------
// The full season as a calendar: easy to begin with, road and dirt in turns,
// quiet roads among the ones that shoot at you, the same country never twice
// running, the first night in the seventh race, the south and the east from the
// middle on, and the climb to the temple last. A track that is missing here
// still gets a race, just before the final.
const CALENDAR = [
  'riviera', 'valley', 'saltpan', 'cliffs', 'mojave', 'isla', 'neo', 'dunecoast', 'canyon', 'mangrove', 'model',
  'corniche', 'canal', 'kampong', 'sporewood', 'mirrors', 'quarry', 'drip', 'seacliffs', 'spine', 'firebreak', 'draft', 'skin', 'launch', 'pipe', 'pulse', 'ascent',
];
// what kind of country it is. One that is not listed is like nothing else
const COUNTRY = {
  riviera: 'coast', cliffs: 'coast', corniche: 'coast', seacliffs: 'coast', dunecoast: 'coast', valley: 'forest', firebreak: 'forest', isla: 'jungle', kampong: 'jungle', mangrove: 'jungle',
  mojave: 'desert', saltpan: 'desert', canyon: 'desert', quarry: 'desert', neo: 'city', model: 'city', mirrors: 'works', launch: 'works', canal: 'works', sporewood: 'spores', ascent: 'temple', drip: 'plastic', spine: 'plastic', pulse: 'plastic', skin: 'coast', draft: 'draft', pipe: 'pipe',
};
const GENTLE = ['riviera', 'valley', 'cliffs', 'saltpan'], GRAND = ['ascent', 'launch', 'neo', 'seacliffs', 'corniche', 'pulse']; // to open with, to end on
const RACES = 16;

const roadOf = (id) => TRACKS.find((t) => t.id === id);
export const alike = (a, b) => !!COUNTRY[a] && COUNTRY[a] === COUNTRY[b];
export function calendar() {
  const known = CALENDAR.filter(roadOf), extra = TRACKS.map((t) => t.id).filter((id) => !CALENDAR.includes(id));
  return [...known.slice(0, -1), ...extra, ...known.slice(-1)];
}
// Sixteen roads for LAST ONE STANDING: an easy one first, a grand one last, no
// two alike in a row and never three of the same surface. `first` are the ones
// that were left out last time: they are in for certain, so nothing stays away
// for two seasons running.
export function draw(first = [], rnd = Math.random) {
  const all = TRACKS.map((t) => t.id), pick = (a) => a[Math.floor(rnd() * a.length)], due = first.filter(roadOf);
  const mix = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const clash = (list, id) => { const n = list.length, a = list[n - 1], b = list[n - 2]; return alike(a, id) || (b && roadOf(a).surface === roadOf(b).surface && roadOf(a).surface === roadOf(id).surface); };
  let best = null;
  for (let go = 0; go < 400; go++) {
    const open = pick(GENTLE.filter(roadOf)), end = pick(GRAND.filter((id) => roadOf(id) && id !== open)), rest = all.filter((id) => id !== open && id !== end);
    const must = due.filter((id) => rest.includes(id)), pool = mix([...must, ...mix(rest.filter((id) => !must.includes(id)))].slice(0, RACES - 2)), out = [open];
    while (pool.length) { const k = pool.findIndex((id) => !clash(out, id)); if (k < 0) break; out.push(...pool.splice(k, 1)); }
    best ||= [open, ...out.slice(1), ...pool, end];
    if (!pool.length && !clash(out, end)) return [...out, end];
  }
  return best;
}

// ---- the riders ------------------------------------------------------------
// Grid order, best first; you start behind them all.
const FIELD = ['K. BLAZE', 'R. TORQUE', 'M. SLIDER', 'J. APEX', 'D. NITRO', 'T. VULTURE', 'H. LANTERN', 'A. RAPTOR', 'S. COBRA', 'C. MONSOON', 'L. DUSTER', 'P. HAIRPIN', 'E. BRAKE', 'G. CHICANE', 'U. TURN', 'B. WOBBLE'];
export const fieldOf = (kind) => [...(kind === 'last' ? FIELD : RIVALS.map((r) => r.name)), ME];
const seat = (name) => { const i = RIVALS.findIndex((r) => r.name === name); return i >= 0 ? { side: 'foe', i } : { side: 'foe', wild: WILDCARDS.find((w) => w.name === name).id }; }; // a place on the grid, for Game

// ---- the save --------------------------------------------------------------
let lost = null; // only when the browser will not store anything: good until the page closes
const read = () => { if (lost) return lost; try { const d = JSON.parse(localStorage.getItem(KEY)); return d && typeof d === 'object' ? d : {}; } catch { return {}; } };
const write = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); lost = null; } catch { lost = d; } };
// a save is only believed when every race in it could have happened
function sound(kind, s) {
  if (!Array.isArray(s?.tracks) || !Array.isArray(s.log) || !s.tracks.length || (kind === 'last' && s.tracks.length !== RACES)) return false;
  if (s.tracks.some((id) => !roadOf(id)) || new Set(s.tracks).size !== s.tracks.length || s.log.length > s.tracks.length) return false;
  let left = fieldOf(kind);
  for (const e of s.log) {
    if (!left.includes(ME) || !Array.isArray(e?.r) || e.r.length !== left.length || !left.every((n) => e.r.includes(n)) || !(e.x >= 0 && e.x <= e.r.length)) return false;
    if (kind === 'last') left = left.filter((n) => n !== e.r[e.r.length - 1]);
  }
  return true;
}
const saved = (kind) => { const s = read()[kind]; return sound(kind, s) ? s : null; };

export function begin(kind) { // a new season; the old one of the same format is gone
  const d = read(), was = saved(kind), missed = kind === 'last' ? (was ? TRACKS.map((t) => t.id).filter((id) => !was.tracks.includes(id)) : Array.isArray(d.missed) ? d.missed : []) : null;
  write({ ...d, [kind]: { tracks: kind === 'last' ? draw(missed) : calendar(), log: [] } }); return seasonOf(kind);
}
export function reset(kind) {
  const d = { ...read() }, was = saved(kind); delete d[kind];
  if (kind === 'last' && was) d.missed = TRACKS.map((t) => t.id).filter((id) => !was.tracks.includes(id));
  write(d);
}

// ---- how it stands ---------------------------------------------------------
const pts = (e, name) => { const k = e.r.indexOf(name); return k < e.r.length - e.x ? RACE_POINTS[k] || 0 : 0; }; // wrecked is not home
function points(s) { // level on points: whoever has more wins, then more second places, and so on; then the last race
  const n = fieldOf('full').map((name) => ({ name, pts: 0, at: Array(13).fill(0), late: 0 }));
  for (const e of s.log) for (const q of n) { const k = e.r.indexOf(q.name); q.pts += pts(e, q.name); q.at[k]++; q.late = k; }
  return n.sort((a, b) => { if (b.pts !== a.pts) return b.pts - a.pts; for (let k = 0; k < 13; k++) if (b.at[k] !== a.at[k]) return b.at[k] - a.at[k]; return a.late - b.late; });
}
// Everything a screen wants to know. race counts from 0 and is the next one to ride.
export function seasonOf(kind, s = saved(kind)) {
  if (!s) return null;
  const race = s.log.length, total = s.tracks.length, mine = s.log.map((e) => e.r.indexOf(ME) + 1), base = { kind, race, total, tracks: s.tracks, mine };
  if (kind === 'full') {
    const table = points(s).map((q, i) => ({ place: i + 1, name: q.name, pts: q.pts })), me = table.find((q) => q.name === ME);
    return { ...base, table, left: table.length, place: race ? me.place : null, pts: me.pts, over: race === total, champion: race === total ? table[0].name : null, prize: race === total ? PRIZE.full[me.place - 1] || PRIZE.finished : 0 };
  }
  const gone = s.log.map((e, i) => ({ name: e.r[e.r.length - 1], race: i, place: e.r.length, wrecked: e.x > 0 })), field = fieldOf(kind).filter((n) => !gone.some((g) => g.name === n));
  const last = s.log[race - 1], still = last ? last.r.slice(0, -1) : field, out = !field.includes(ME), won = field.length === 1;
  const table = [...still.map((name) => ({ name, place: won ? 1 : null })), ...gone.slice().reverse()]; // a place is certain once you have gone home
  const place = out ? gone.find((q) => q.name === ME).place : won ? 1 : null;
  return { ...base, table, gone, field, left: field.length, place, over: out || won, champion: won ? field[0] : null, prize: PRIZE.last[place - 1] || 0 };
}

// ---- a race ----------------------------------------------------------------
// What the next one is, or null when there is none for you.
export function nextRace(kind) {
  const v = seasonOf(kind); if (!v || v.over) return null;
  return { kind, race: v.race, total: v.total, trackId: v.tracks[v.race], grid: kind === 'last' ? v.field.filter((n) => n !== ME).map(seat) : null };
}
// Whoever was wrecked first is last. `at` is when they were wrecked.
export const inOrder = (rows) => { const out = rows.filter((r) => r.out), t = (r) => r.at ?? 0; return [...rows.filter((r) => !r.out), ...out.sort((a, b) => t(b) - t(a))]; };

// The results are in: write them down at once and say what they mean. Asking
// again about the same race changes nothing, so a page may call it as it likes.
export function settle(ride, results) {
  const { kind, race } = ride, rows = kind === 'last' ? inOrder(results) : results, entry = { r: rows.map((r) => (r.isPlayer ? ME : r.name)), x: rows.filter((r) => r.out).length };
  let s = saved(kind);
  if (s && s.log.length === race) {
    const next = { ...s, log: [...s.log, entry] };
    if (sound(kind, next)) { s = next; write({ ...read(), [kind]: s }); const { prize } = seasonOf(kind, s); if (prize) gainXp(prize); }
  }
  if (!s || s.log.length <= race) return null; // the save went away during the race: then it was just a race
  const now = { ...s, log: s.log.slice(0, race + 1) }, v = seasonOf(kind, now);
  return { ...v, rows, home: kind === 'last' ? v.gone[race] : null, got: pts(now.log[race], ME), next: v.over ? null : roadOf(v.tracks[race + 1])?.name || null };
}
