// ---------------------------------------------------------------------------
// A small QR code, for the address of a race on this network: bytes only,
// versions 1 to 6 (up to 134 letters), correction level M while it fits the
// same size, L otherwise. qr(text) -> { n, dark(x, y), path } where path is
// ready for an SVG n by n units large. Leave a quiet edge of 4 units round it.
// ---------------------------------------------------------------------------
const WORDS = [26, 44, 70, 100, 134, 172], FIX = { L: { bits: 1, ec: [7, 10, 15, 20, 26, 18], blocks: [1, 1, 1, 1, 1, 2] }, M: { bits: 0, ec: [10, 16, 26, 18, 24, 16], blocks: [1, 1, 1, 2, 2, 4] } };
const room = (v, l) => WORDS[v - 1] - FIX[l].ec[v - 1] * FIX[l].blocks[v - 1]; // code words left for the text

// arithmetic in GF(256) and the correction words of one block
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
function correction(data, k) {
  let g = [1]; for (let i = 0; i < k; i++) { const h = Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; h[j + 1] ^= mul(c, EXP[i]); }); g = h; }
  const r = [...data, ...Array(k).fill(0)]; for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) for (let j = 0; j <= k; j++) r[i + j] ^= mul(g[j], f); }
  return r.slice(data.length);
}
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2]; // turned over where this is 0

function words(bytes, v, l) {
  const bits = [], put = (n, k) => { for (let i = k - 1; i >= 0; i--) bits.push((n >> i) & 1); }, size = room(v, l) * 8;
  put(4, 4); put(bytes.length, 8); for (const b of bytes) put(b, 8); put(0, Math.min(4, size - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; data.length < size / 8; i++) data.push(i % 2 ? 17 : 236);
  const { ec, blocks } = FIX[l], n = blocks[v - 1], each = data.length / n, D = Array.from({ length: n }, (_, i) => data.slice(i * each, (i + 1) * each)), E = D.map((d) => correction(d, ec[v - 1])), out = [];
  for (let i = 0; i < each; i++) for (const d of D) out.push(d[i]); for (let i = 0; i < ec[v - 1]; i++) for (const e of E) out.push(e[i]); return out;
}

// how hard this one would be to read: the four rules of the standard
function penalty(m) {
  const n = m.length; let p = 0, dark = 0;
  for (const at of [(i, j) => m[i][j], (i, j) => m[j][i]]) for (let i = 0; i < n; i++) {
    let run = 1; for (let j = 1; j <= n; j++) if (j < n && at(i, j) === at(i, j - 1)) run++; else { if (run > 4) p += run - 2; run = 1; }
    for (let j = 0; j + 11 <= n; j++) { const s = Array.from({ length: 11 }, (_, k) => at(i, j + k)).join(''); if (s === '10111010000' || s === '00001011101') p += 40; }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += m[y][x]; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3; }
  return p + Math.floor(Math.abs((dark * 20) / (n * n) - 10)) * 10;
}

export function qr(text) {
  const bytes = new TextEncoder().encode(text), v = WORDS.findIndex((_, i) => bytes.length + 2 <= room(i + 1, 'L')) + 1; if (!v) throw new Error('too long for this QR code');
  const l = bytes.length + 2 <= room(v, 'M') ? 'M' : 'L', n = 17 + 4 * v, base = Array.from({ length: n }, () => Array(n).fill(0)), fixed = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { base[y][x] = on ? 1 : 0; fixed[y][x] = true; } };
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const r = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, r !== 2 && r < 4); } // the three corners
  for (let i = 8; i < n - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  if (v > 1) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(n - 7 + x, n - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  const stamp = (m, mask) => { // which level and mask, twice
    const d = (FIX[l].bits << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537); const f = ((d << 10) | r) ^ 0x5412, b = (i) => (f >> i) & 1;
    for (let i = 0; i < 6; i++) m[i][8] = b(i); m[7][8] = b(6); m[8][8] = b(7); m[8][7] = b(8); for (let i = 9; i < 15; i++) m[8][14 - i] = b(i);
    for (let i = 0; i < 8; i++) m[8][n - 1 - i] = b(i); for (let i = 8; i < 15; i++) m[n - 15 + i][8] = b(i); m[n - 8][8] = 1;
  };
  for (let i = 0; i < 9; i++) { fixed[8][i] = fixed[i][8] = true; if (i < 8) fixed[8][n - 1 - i] = fixed[n - 1 - i][8] = true; }
  const out = words(bytes, v, l); let k = 0; // two columns at a time, up and down, from the right
  for (let right = n - 1; right > 0; right -= 2) { if (right === 6) right = 5; const up = ((right + 1) & 2) === 0; for (let i = 0; i < n; i++) for (const x of [right, right - 1]) { const y = up ? n - 1 - i : i; if (!fixed[y][x]) { base[y][x] = k < out.length * 8 ? (out[k >> 3] >> (7 - (k & 7))) & 1 : 0; k++; } } }
  let best = null, low = Infinity; MASKS.forEach((f, mask) => { const m = base.map((r, y) => r.map((c, x) => (!fixed[y][x] && f(x, y) === 0 ? c ^ 1 : c))); stamp(m, mask); const p = penalty(m); if (p < low) { low = p; best = m; } });
  let path = ''; best.forEach((r, y) => { for (let x = 0; x < n; x++) if (r[x]) { let w = 1; while (r[x + w]) w++; path += `M${x} ${y}h${w}v1h${-w}z`; x += w; } });
  return { n, v, level: l, dark: (x, y) => !!best[y]?.[x], path };
}
