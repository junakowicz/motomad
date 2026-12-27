import { Room } from '../../../lan/room.mjs';

// ---------------------------------------------------------------------------
// Hosting from the page itself. The room (lan/room.mjs) lives in the browser of
// whoever hosts, and the others talk to it directly: over the network they share,
// or over the internet. The website only introduces them: a number of six
// digits, a hello and an answer (lan/meet.mjs). One more server is asked, and
// only for one thing: how this computer looks from outside (STUN). Where two
// networks allow no direct way at all there is none; nothing of the race ever
// goes through somebody else's computer.
//
// Two channels: one that delivers everything in order, and a quick one for what
// is out of date at once anyway (QUICK in lan/room.mjs). On a long line a lost
// packet would otherwise hold up every rider behind it.
//
// A Line looks like a WebSocket to link.js and like a wire to the room.
// ---------------------------------------------------------------------------
export const ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] };
const PIECE = 16000, BIG = 4 * 1024 * 1024, GRACE = 4000, CALL = 25000, FULL = 48000, KEY = 'motomad-lan-door', SEASON = 'motomad-lan-season';
export const NOBODY = 4004, OFFLINE = 4005, BLOCKED = 4006, SHUT = 4007, MANY = 4008; // why a line ended, beyond what the room itself says
export const canHost = () => typeof RTCPeerConnection === 'function';
export const isCode = (t) => /^[1-9]\d{5}$/.test(t);
// '482 913', '482-913' -> '482913', or null
export const codeIn = (t) => { const c = String(t ?? '').replace(/[\s-]/g, ''); return isCode(c) ? c : null; };
export const spell = (c) => `${c.slice(0, 3)} ${c.slice(3)}`;

const some = (n) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => v.toString(36).padStart(7, '0')).join(''), number = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)), nap = (ms) => new Promise((r) => setTimeout(r, ms));
async function ask(m, ms = 8000) { const r = await fetch('/api/meet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m), cache: 'no-store', signal: AbortSignal.timeout(ms) }); if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) throw new Error(`meet ${r.status}`); return r.json(); }
// the hello is sent in one go, so everything that belongs in it has to be known first
const whole = (pc) => (pc.iceGatheringState === 'complete' ? Promise.resolve() : new Promise((r) => { const t = setTimeout(r, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); }));

class Line {
  constructor() {
    this.pc = new RTCPeerConnection(ICE); this.readyState = 0; this.got = ''; this.ch = this.fast = null;
    this.onopen = this.onmessage = this.onclose = null; this.onText = this.onEnd = () => {};
    this.pc.onconnectionstatechange = () => { // a short silence mends itself; what does not is dialled again
      const s = this.pc.connectionState; clearTimeout(this.wait); if (s === 'failed') this.end(this.readyState ? 1006 : BLOCKED); else if (s === 'disconnected' && this.readyState === 1) this.wait = setTimeout(() => this.end(1006), GRACE);
    };
  }
  take(ch) {
    this.ch = ch; const on = () => { if (this.readyState) return; this.readyState = 1; this.onopen?.(); };
    ch.onopen = on; ch.onmessage = (e) => this.piece(e.data); ch.onclose = () => this.end(1006); if (ch.readyState === 'open') on(); return this;
  }
  quick(ch) { this.fast = ch; ch.onmessage = (e) => { if (this.readyState !== 1 || typeof e.data !== 'string') return; this.onmessage?.({ data: e.data }); this.onText(e.data); }; return this; }
  // '.' the end of a message, '+' there is more of it, '!' goodbye, and why
  piece(d) { if (typeof d !== 'string' || this.readyState !== 1) return; if (d[0] === '!') { this.end(+d.slice(1) || 1000); return; } this.got += d.slice(1); if (this.got.length > BIG) { this.close(1009); return; } if (d[0] === '.') { const t = this.got; this.got = ''; this.onmessage?.({ data: t }); this.onText(t); } }
  send(t, quick = false) {
    if (this.readyState !== 1) return;
    if (quick && this.fast?.readyState === 'open' && t.length < PIECE) { if (this.fast.bufferedAmount < FULL) try { this.fast.send(t); } catch { /* the next one */ } return; } // a line that is full gets less news, not older news
    try { for (let i = 0; ;) { let e = Math.min(t.length, i + PIECE); if (e < t.length && (t.charCodeAt(e - 1) & 0xfc00) === 0xd800) e--; this.ch.send((e < t.length ? '+' : '.') + t.slice(i, e)); if (e >= t.length) break; i = e; } } catch { this.end(1011); } // never cut a letter in half: it would not arrive
  }
  close(code = 1000) { if (this.readyState === 1) try { this.ch.send(`!${code}`); } catch { /* gone already */ } this.end(code); }
  end(code) { if (this.readyState === 3) return; const said = this.readyState === 1; this.readyState = 3; clearTimeout(this.wait); this.pc.onconnectionstatechange = null; if (said) setTimeout(() => this.pc.close(), 250); else this.pc.close(); this.onclose?.({ code }); this.onEnd(); } // a moment for the goodbye to leave
}

// ---- somebody who knows the number --------------------------------------------
export function dial(code) {
  const line = new Line(), pc = line.pc, who = some(3), till = performance.now() + CALL;
  (async () => {
    line.take(pc.createDataChannel('room')).quick(pc.createDataChannel('quick', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(await pc.createOffer()); await whole(pc); const sdp = pc.localDescription.sdp;
    for (let none = 0, dead = 0; ;) {
      if (line.readyState) return; if (performance.now() > till) { line.end(NOBODY); return; } let a = null; try { a = await ask({ do: 'knock', code, who, sdp }); dead = 0; } catch { if (++dead > 2) { line.end(OFFLINE); return; } }
      if (a?.sdp) { await pc.setRemoteDescription({ type: 'answer', sdp: a.sdp }); setTimeout(() => { if (!line.readyState) line.end(BLOCKED); }, 15000); return; }
      if (a?.many) { line.end(MANY); return; }
      if (a?.none && ++none > 3) { line.end(NOBODY); return; } await nap(900);
    }
  })().catch(() => line.end(BLOCKED));
  return line;
}

// ---- the one who hosts -----------------------------------------------------------
export class Door {
  constructor() {
    let was = null; try { was = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* first time */ } const again = isCode(was?.code) && /^[a-z0-9]{8,40}$/.test(was?.key); // after a reload the others find the same number
    this.code = again ? was.code : number(); this.key = again ? was.key : some(3); this.state = 'opening'; this.seen = new Set(); this.lines = new Set(); this.ear = () => {}; this.dead = false; this.since = performance.now();
    let season = null; try { season = JSON.parse(localStorage.getItem(SEASON))?.season ?? null; } catch { /* none yet */ }
    this.room = new Room({ season, keep: (s) => { try { localStorage.setItem(SEASON, JSON.stringify({ season: s })); } catch { /* it lives as long as this page */ } } }); this.note(); this.open();
  }
  note() { try { sessionStorage.setItem(KEY, JSON.stringify({ code: this.code, key: this.key })); } catch { /* then not */ } }
  say(s) { if (this.state !== s) { this.state = s; this.ear(); } }

  // the rider who sits here: the same messages, and no network in between
  near() {
    const w = { readyState: 0, onopen: null, onmessage: null, onclose: null }, far = { onText() {}, onEnd() {}, send: (t) => queueMicrotask(() => w.readyState === 1 && w.onmessage?.({ data: t })), close: (code = 1000) => end(code) };
    const end = (code) => { if (w.readyState === 3) return; w.readyState = 3; far.onEnd(); queueMicrotask(() => w.onclose?.({ code })); }; w.send = (t) => queueMicrotask(() => w.readyState === 1 && far.onText(t)); w.close = () => end(1000);
    setTimeout(() => { if (w.readyState || this.dead) return; w.readyState = 1; this.room.enter(far, true); w.onopen?.(); }, 0); return w;
  }

  async open() {
    while (!this.dead) {
      let pause = 4000;
      try {
        const a = await ask({ do: 'host', code: this.code, key: this.key }); if (this.dead) return;
        if (a.taken) { this.code = number(); this.key = some(3); this.note(); this.state = 'opening'; this.ear(); continue; }
        this.say('open'); for (const k of a.knocks || []) if (!this.seen.has(k.who)) { this.seen.add(k.who); this.meet(k); }
        if (!this.room.race && this.room.seats.size < 4 && performance.now() - this.since < 9e5) pause = 1500; // somebody is probably on the way
      } catch { if (!this.lines.size || this.state === 'opening') this.say('offline'); }
      await nap(pause);
    }
  }
  async meet({ who, sdp }) {
    if (this.lines.size >= 8) return; const line = new Line(), pc = line.pc; this.lines.add(line); this.room.enter(line); const left = line.onEnd; line.onEnd = () => { this.lines.delete(line); left(); }; setTimeout(() => { if (!line.readyState) line.end(BLOCKED); }, 20000);
    try {
      pc.ondatachannel = ({ channel: c }) => { if (c.label === 'quick') { if (!line.fast) line.quick(c); } else if (!line.ch) line.take(c); }; await pc.setRemoteDescription({ type: 'offer', sdp }); await pc.setLocalDescription(await pc.createAnswer()); await whole(pc);
      while (!line.readyState) { try { await ask({ do: 'answer', code: this.code, key: this.key, who, sdp: pc.localDescription.sdp }); } catch { /* once more */ } await nap(2000); } // said again until the line is there: what is left at the door can get lost
    } catch { line.end(BLOCKED); }
  }
  // going: true when the page itself goes away, perhaps only for a reload. Then the number is kept
  shut(going = false) {
    if (this.dead) return; this.dead = true; for (const l of [...this.lines]) l.close(going ? 1001 : SHUT); this.room.stop(); if (going) return;
    try { sessionStorage.removeItem(KEY); fetch('/api/meet', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ do: 'shut', code: this.code, key: this.key }) }).catch(() => {}); } catch { /* it runs out by itself */ }
  }
}
