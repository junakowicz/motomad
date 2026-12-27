// ---------------------------------------------------------------------------
// One rider's line to the others. The other end is a room
// (lan/room.mjs): on a computer that runs lan/serve.mjs, or in the page of
// whoever hosts (peer.js). Says who is there, passes messages, and knows the time everybody
// shares: now() reads the same on every computer to within a few milliseconds.
// Loses the line now and then, and gets it back by itself.
// ---------------------------------------------------------------------------
import { QUICK } from '../../../lan/room.mjs';
const KEY = 'motomad-lan-key', EVERY = 1000, TRIES = 12;
const WHY = { 4001: 'twice', 4004: 'nobody', 4005: 'offline', 4006: 'blocked', 4007: 'shut', 4008: 'many' }; // what a line that ends can say about it
// one seat per tab, and the same one after a reload
function seatKey() { try { let k = sessionStorage.getItem(KEY); if (!k) { k = Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join(''); sessionStorage.setItem(KEY, k); } return k; } catch { return String(Math.random()); } }

// is there anybody to talk to at this address? -> { riders, seats, racing, at } or null
export async function hosted(ms = 1500) {
  try { const r = await fetch('/lan/who', { signal: AbortSignal.timeout(ms), cache: 'no-store' }); if (!r.ok) return null; const w = await r.json(); return w?.motomad ? w : null; } catch { return null; }
}

export class Link {
  // to: an address, or a function that makes the line. door: the room itself, when it is in this very page
  constructor(card, to = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/lan`, { door = null, code = null } = {}) {
    this.to = to; this.door = door; this.dialled = code; this.why = null; this.card = card; this.id = 0; this.boss = 0; this.riders = []; this.season = null; this.race = null; this.at = []; this.state = 'calling'; // 'calling' | 'on' | 'full' | 'lost'
    this.ears = new Map(); this.key = seatKey(); this.off = 0; this.rtts = []; this.rtt = 0; this.fails = 0; this.dead = false; if (door) door.ear = () => this.tell('door', door); this.open();
  }
  // ---- listening: on(type, fn) -> a function that stops it. 'any' hears everything
  on(t, fn) { if (!this.ears.has(t)) this.ears.set(t, new Set()); this.ears.get(t).add(fn); return () => this.ears.get(t)?.delete(fn); }
  tell(t, m) { for (const f of [...(this.ears.get(t) || [])]) f(m); }

  open() {
    if (this.dead) return; const w = (this.ws = typeof this.to === 'function' ? this.to() : new WebSocket(this.to));
    w.onopen = () => { this.raw({ t: 'hi', key: this.key, card: this.card }); this.beat(); };
    w.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } this.hear(m); };
    w.onclose = (e) => {
      if (this.ws !== w) return; clearTimeout(this.tick); if (this.dead || this.state === 'full') return;
      if (this.dialled && this.race) { if (e.code === 1001 || e.code === 4007) this.raceOff(); else this.miss ||= setTimeout(() => this.raceOff(), 15000); } // the race ran in the host's page
      this.why = WHY[e.code] || this.why; const over = e.code === 4001 || e.code === 4007 || (!this.id && this.dialled); // nobody ever answered that number: say so at once
      this.say(over || ++this.fails > TRIES ? 'lost' : 'calling'); if (this.state === 'calling') this.again = setTimeout(() => this.open(), Math.min(3000, 250 * this.fails));
    };
  }
  raceOff() { if (!this.race) return; this.race = null; this.tell('race', { t: 'race', setup: null, lost: true }); }
  say(s) { if (this.state !== s) { this.state = s; this.tell('state', s); } }
  raw(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m), QUICK.has(m.t)); }
  send(t, m = {}, to) { this.raw(to === undefined ? { t, ...m } : { t, ...m, to }); }

  hear(m) {
    if (m.t === 'pong') { this.time(m); return; }
    if (m.t === 'you') { clearTimeout(this.miss); this.miss = 0; Object.assign(this, { id: m.id, at: m.at || [], season: m.season, race: m.race, fails: 0, why: null }); if (!this.rtts.length) this.off = m.now - this.here(); this.say('on'); }
    else if (m.t === 'room') { this.boss = m.boss; this.riders = m.riders; } else if (m.t === 'season') this.season = m.season; else if (m.t === 'race') this.race = m.setup; else if (m.t === 'full') this.say('full');
    this.tell(m.t, m); this.tell('any', m);
  }

  // ---- the time -----------------------------------------------------------------
  // The quickest answers are the most honest ones. Small corrections are eased in,
  // so nobody's race ever jumps.
  here() { return performance.now() / 1000; }
  now() { return this.here() + this.off; }
  beat() { clearTimeout(this.tick); this.raw({ t: 'ping', a: this.here() }); this.tick = setTimeout(() => this.beat(), this.rtts.length < 6 ? 120 : EVERY); }
  time({ a, b }) {
    const z = this.here(), rtt = z - a; this.rtts.push({ rtt, off: b - (a + z) / 2 }); if (this.rtts.length > 12) this.rtts.shift();
    const best = this.rtts.reduce((p, q) => (q.rtt < p.rtt ? q : p)), d = best.off - this.off; this.rtt = best.rtt; this.off += Math.abs(d) > 0.1 || this.rtts.length < 6 ? d : d * 0.25;
  }

  get code() { return this.door?.code || this.dialled; } // the number others can come in with, if there is one
  get hosting() { return !!this.door; }
  get isBoss() { return this.id > 0 && this.id === this.boss; }
  rider(id) { return this.riders.find((r) => r.id === id) || null; }
  setCard(card) { this.card = card; this.send('card', { card }); }
  close(going = false) { this.dead = true; this.tell('end'); clearTimeout(this.tick); clearTimeout(this.again); clearTimeout(this.miss); this.ws?.close(); this.door?.shut(going); this.ears.clear(); }
}
