// ---------------------------------------------------------------------------
// The room of a shared race. It knows who is there, passes on what they say to
// each other, tells everybody the same time and holds the championship. It
// knows nothing about racing: whoever has been here longest (the one at the
// hosting computer, if somebody rides there) is the boss, and their game
// decides what the others see. It runs in Node (relay.mjs) or in the page of
// whoever hosts (src/game/net/peer.js), so nothing in here belongs to either.
//
// A wire is anything with send(text) and close(code) that calls onText(text)
// and onEnd(). Messages are JSON, { t: what, ... }. From a rider:
//   hi     { key, card }     sits down; key finds the same seat again
//   card   { card }          changed something about themselves
//   ready  { on }
//   ping   { a }          -> pong { a, b }     b is the time here, in seconds
//   season { season }        boss only: kept, and told to everybody
//   race   { setup }         boss only: it begins. null: it is over
//   boss   { to }            boss only: somebody else decides from now on
// Everything else goes to all the others, or to one of them with `to`, with
// `from` written on it. To a rider: you, room, season, race, pong, full, gone.
// ---------------------------------------------------------------------------
export const SEATS = 4;
// said many times a second, and old news as soon as there is newer: a wire that
// can may lose these rather than hold up the rest. send(text, quick)
export const QUICK = new Set(['st', 'air', 'ping', 'pong']);
const clock = () => performance.now() / 1000;

export class Room {
  constructor({ season = null, keep = () => {}, say = () => {} } = {}) { this.season = season; this.keep = keep; this.say = say; this.seats = new Map(); this.boss = null; this.race = null; }
  at() { return []; } // the addresses others can come to, where there are any

  // home: this rider sits at the computer the room is on
  enter(wire, home = false) {
    const rider = { id: 0, key: '', card: null, ready: false, wire, home, since: clock() };
    wire.onText = (t) => { let m; try { m = JSON.parse(t); } catch { return; } if (m && typeof m === 'object' && typeof m.t === 'string') this.hear(rider, m); };
    wire.onEnd = () => this.left(rider); return rider;
  }

  tell(r, m) { r.wire.send(JSON.stringify(m), QUICK.has(m.t)); }
  all(m, but = null) { const t = JSON.stringify(m), quick = QUICK.has(m.t); for (const r of [...this.seats.values()]) if (r !== but) r.wire.send(t, quick); }
  view() { return { t: 'room', boss: this.boss, racing: !!this.race, riders: [...this.seats.values()].sort((a, b) => a.id - b.id).map((r) => ({ id: r.id, card: r.card, ready: r.ready, home: r.home })) }; }
  lead() { // who decides: whoever has it keeps it, unless somebody sits down at this very computer
    const all = [...this.seats.values()].sort((a, b) => a.since - b.since), now = this.seats.get(this.boss);
    if (!now) this.boss = (all.find((r) => r.home) || all[0])?.id ?? null; else if (!now.home && !this.race) { const h = all.find((r) => r.home); if (h) this.boss = h.id; }
  }

  hear(r, m) {
    if (m.t === 'ping') { this.tell(r, { t: 'pong', a: m.a, b: clock() }); return; }
    if (m.t === 'hi') {
      if (r.id) return; const key = String(m.key || '').slice(0, 64);
      for (const o of [...this.seats.values()]) if (key && o.key === key) o.wire.close(4001); // the same browser again: a reload
      if (this.seats.size >= SEATS) { this.tell(r, { t: 'full' }); r.wire.close(4000); return; }
      let id = 1; while (this.seats.has(id)) id++;
      r.id = id; r.key = key; r.card = m.card ?? null; this.seats.set(id, r); this.lead();
      this.tell(r, { t: 'you', id, now: clock(), at: this.at(), season: this.season, race: this.race }); this.all(this.view()); this.say(`+ ${r.card?.name || 'somebody'}`); return;
    }
    if (!r.id) return;
    if (m.t === 'card') { r.card = m.card ?? null; this.all(this.view()); return; }
    if (m.t === 'ready') { r.ready = !!m.on; this.all(this.view()); return; }
    if (m.t === 'season') { if (r.id !== this.boss) return; this.season = m.season ?? null; this.keep(this.season); this.all({ t: 'season', season: this.season }); return; }
    if (m.t === 'race') { if (r.id !== this.boss) return; this.race = m.setup ?? null; for (const o of this.seats.values()) o.ready = false; this.all({ t: 'race', setup: this.race }); this.all(this.view()); return; }
    if (m.t === 'boss') { if (r.id !== this.boss || this.race || !this.seats.has(m.to)) return; this.boss = m.to; this.all(this.view()); return; }
    const to = m.to; delete m.to; m.from = r.id; if (to === undefined) this.all(m, r); else { const o = this.seats.get(to); if (o) this.tell(o, m); }
  }

  left(r) {
    if (!r.id || this.seats.get(r.id) !== r) return; this.seats.delete(r.id); const was = this.boss;
    if (was === r.id) { this.boss = null; if (this.race) { this.race = null; this.all({ t: 'race', setup: null, lost: true }); } } // nobody left to decide what happens
    this.lead(); this.all({ t: 'gone', id: r.id }); this.all(this.view()); this.say(`- ${r.card?.name || 'somebody'}`);
  }
  stop(code = 1001) { for (const r of [...this.seats.values()]) r.wire.close(code); }
}
