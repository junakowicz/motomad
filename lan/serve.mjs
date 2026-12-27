#!/usr/bin/env node
// Hosts MOTOMAD for everybody on the same Wi-Fi: `npm run lan`.
// Serves the built game (dist/) and the meeting point (relay.mjs). No packages.
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PATH, Relay, addresses } from './relay.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), dist = join(root, 'dist'), first = Number(process.env.PORT) || 5180;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.wasm': 'application/wasm' };
const size = (f) => { try { const s = statSync(f); return s.isFile() ? s.size : -1; } catch { return -1; } };

if (size(join(dist, 'index.html')) < 0) { console.error('\n  There is no built game yet. Run: npm run build\n'); process.exit(1); }
const relay = new Relay({ store: join(root, '.lan', 'season.json'), say: (t) => console.log(`  ${t}`) });

const server = createServer((req, res) => {
  let p; try { p = decodeURIComponent((req.url || '/').split(/[?#]/)[0]); } catch { res.writeHead(400).end(); return; }
  if (p === `${PATH}/who`) { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(relay.who())); return; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  let f = normalize(join(dist, p)); if (f !== dist && !f.startsWith(dist + sep)) { res.writeHead(403).end(); return; } // nothing but the game
  if (p.endsWith('/')) f = join(f, 'index.html'); let n = size(f); if (n < 0) { if (extname(p)) { res.writeHead(404).end(); return; } f = join(dist, 'index.html'); n = size(f); }
  const hashed = p.startsWith('/assets/');
  res.writeHead(200, { 'Content-Type': TYPE[extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': n, 'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  if (req.method === 'HEAD') res.end(); else createReadStream(f).on('error', () => res.destroy()).pipe(res);
});
relay.attach(server);

let port = first;
server.on('error', (e) => { if (e.code === 'EADDRINUSE' && port < first + 20) { port++; server.listen(port, '0.0.0.0'); } else { console.error(`\n  Cannot open port ${port}: ${e.message}\n`); process.exit(1); } });
server.on('listening', () => {
  const at = addresses();
  console.log(`\n  MOTOMAD is open for everybody on this Wi-Fi.\n\n  On this computer:   http://localhost:${port}`);
  for (const ip of at) console.log(`  Everybody else:     http://${ip}:${port}`); if (!at.length) console.log('  This computer is not on a network right now, so nobody else can join.');
  console.log('\n  Keep this window open while you play. Ctrl+C stops it.\n');
});
server.listen(port, '0.0.0.0');
