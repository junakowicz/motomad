import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { networkInterfaces } from 'node:os';
import { SEATS, Room } from './room.mjs';
import { answer, meeting, shelf } from './meet.mjs';
import { ways } from './ways.mjs';

// ---------------------------------------------------------------------------
// The room of a shared race (room.mjs) on a computer of its own, for browsers
// that come over the local network. It keeps the championship on disk.
// Needs nothing but Node, so the game and this folder can be carried anywhere.
// ---------------------------------------------------------------------------
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11', BIG = 4 * 1024 * 1024, SILENT = 15000;
export const PATH = '/lan';
const here = (a = '') => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';

// the addresses others can reach this computer at, the likeliest first
export function addresses() {
  const out = [];
  for (const [name, list] of Object.entries(networkInterfaces())) for (const n of list || []) if (n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.')) out.push({ name, ip: n.address });
  const rank = ({ name, ip }) => (/^(utun|tun|tap|bridge|vmnet|docker|veth|vEthernet)/i.test(name) ? 10 : 0) + (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 5);
  return out.sort((a, b) => rank(a) - rank(b)).map((n) => n.ip);
}

// ---- one line to one browser (RFC 6455, only what browsers use) -------------
class Wire {
  constructor(sock, head) {
    this.sock = sock; this.buf = head?.length ? head : Buffer.alloc(0); this.parts = []; this.size = 0; this.open = true; this.heard = Date.now();
    this.onText = () => {}; this.onEnd = () => {};
    sock.setNoDelay(true); sock.setTimeout(0);
    sock.on('data', (d) => { this.heard = Date.now(); this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d; this.read(); });
    sock.on('close', () => this.end()); sock.on('error', () => this.end());
  }
  read() {
    while (this.open && this.buf.length >= 2) {
      const b = this.buf, fin = b[0] & 128, op = b[0] & 15, masked = b[1] & 128; let len = b[1] & 127, at = 2;
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); at = 4; } else if (len === 127) { if (b.length < 10) return; const n = b.readBigUInt64BE(2); if (n > BigInt(BIG)) return this.close(1009); len = Number(n); at = 10; }
      if (!masked) return this.close(1002); if (len > BIG) return this.close(1009); // browsers always mask
      if (b.length < at + 4 + len) return;
      const m = b.subarray(at, at + 4), d = Buffer.from(b.subarray(at + 4, at + 4 + len)); for (let i = 0; i < len; i++) d[i] ^= m[i & 3];
      this.buf = b.subarray(at + 4 + len);
      if (op === 8) return this.close(1000);
      if (op === 9) { this.frame(10, d); continue; } if (op === 10) continue;
      if (op === 1 || op === 0) { this.parts.push(d); this.size += len; if (this.size > BIG) return this.close(1009); if (fin) { const t = Buffer.concat(this.parts).toString('utf8'); this.parts = []; this.size = 0; this.onText(t); } } else return this.close(1003);
    }
  }
  frame(op, d) {
    if (!this.open || this.sock.destroyed) return; const n = d.length, h = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : Buffer.alloc(10); if (n >= 65536) { h[0] = 128 | op; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); }
    this.sock.write(Buffer.concat([h, d]));
  }
  send(text) { this.frame(1, Buffer.from(text)); }
  close(code = 1000) { if (!this.open) return; this.frame(8, Buffer.from([code >> 8, code & 255])); this.sock.end(); this.end(); }
  end() { if (!this.open) return; this.open = false; this.onEnd(); this.sock.destroy(); }
}

// ---- the room, for browsers that come over the network ------------------------
export class Relay extends Room {
  // store: a file for the championship, or null to forget it when this stops
  constructor({ store = null, say = () => {} } = {}) {
    let season = null; if (store) try { season = JSON.parse(readFileSync(store, 'utf8')).season ?? null; } catch { /* none yet */ }
    super({ season, say, keep: (s) => { if (!store) return; try { mkdirSync(dirname(store), { recursive: true }); writeFileSync(store, JSON.stringify({ season: s })); } catch (e) { say(`! the championship could not be saved: ${e.message}`); } } });
    this.watch = setInterval(() => { for (const r of this.seats.values()) if (Date.now() - r.wire.heard > SILENT) r.wire.close(1001); else r.wire.frame(9, Buffer.alloc(0)); }, 4000); this.watch.unref?.();
  }
  attach(server) { this.server = server; server.on('upgrade', (req, sock, head) => { if ((req.url || '').split('?')[0] === PATH) this.answer(req, sock, head); }); return this; }

  answer(req, sock, head) {
    const key = req.headers['sec-websocket-key'], origin = req.headers.origin;
    // only the game this very computer serves may talk to it, not any page that happens to be open
    let same = !origin; try { same ||= new URL(origin).host === req.headers.host; } catch { /* no */ }
    if (!key || !same || /websocket/i.test(req.headers.upgrade || '') === false) { sock.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return; }
    sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(key + GUID).digest('base64')}\r\n\r\n`);
    const wire = new Wire(sock, head); this.enter(wire, here(sock.remoteAddress)); wire.read();
  }

  // a server that only listens to its own computer cannot be reached by anybody else, whatever its addresses are
  get shut() { return here(this.server?.address()?.address); }
  at() { return this.shut ? [] : addresses(); }
  who() { return { motomad: 1, riders: this.seats.size, seats: SEATS, racing: !!this.race, at: this.at(), shut: this.shut }; }
  stop() { clearInterval(this.watch); super.stop(); }
}

// the same thing inside Vite's own server, so that `npm run dev` can be raced in as well
export default function lan({ store = null } = {}) {
  const put = (s) => {
    if (!s.httpServer) return; const relay = new Relay({ store }).attach(s.httpServer);
    s.middlewares.use(`${PATH}/who`, (req, res) => { res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(relay.who())); });
    const meet = meeting(shelf(), ways()); s.middlewares.use('/api/meet', (req, res) => { answer(meet, req, res); }); // what api/meet.js is on the website
  };
  return { name: 'motomad-lan', configureServer: put, configurePreviewServer: put };
}
