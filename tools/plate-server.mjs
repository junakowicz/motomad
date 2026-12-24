// Receives captures from tools/plates.js and tools/towns.js and writes them to public/plates.
//   node tools/plate-server.mjs      (local only; stop it when you are done)
import http from 'node:http';
import { writeFileSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';

const out = join(import.meta.dirname, '..', 'public', 'plates');
mkdirSync(out, { recursive: true });
http.createServer((req, res) => {
  if (/^http:\/\/localhost:517\d$/.test(req.headers.origin || '')) res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
  if (req.method !== 'POST') { res.end(); return; }
  const name = basename(decodeURIComponent(req.url));
  if (!/^[a-z0-9_-]+\.(webp|png|json)$/.test(name)) { res.statusCode = 400; res.end('bad name'); return; }
  const parts = [];
  req.on('data', (c) => parts.push(c));
  req.on('end', () => { const b = Buffer.concat(parts); writeFileSync(join(out, name), b); res.end(String(b.length)); });
}).listen(5199, '127.0.0.1', () => console.log('plates ->', out));
