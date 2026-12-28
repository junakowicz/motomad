import * as THREE from 'three';

// ---------------------------------------------------------------------------
// What a surface is made of, seen from a metre away: the grain of a casting, the
// rings a lathe leaves, the pores of moulded rubber, a weave. One stack of small
// tiles (slope x, slope y, roughness, hollows), worked out once, looked up only by
// what is near. A corner says which of them it is (aWear.z, see CLS and mold.js);
// colour is not touched: all of this is in how the light comes back.
// ---------------------------------------------------------------------------
// aWear.z = 1 + n on machines that carry the layered paint of materials.js, -n on those that do not
export const CLS = { NONE: 0, CAST: 1, TURNED: 2, BRUSHED: 3, BLAST: 4, PAINT: 5, RUBBER: 6, LEATHER: 7, POLY: 8, RESIN: 9, WEAVE: 10, CLOTH: 11, IRON: 12, WALL: 13, MILK: 14, CELLS: 15, TREAD: 16, TILE: 17, BONE: 18, SINEW: 19, GLASS: 20 };

// what an ordinary finish (mold.js: fin) is, from how rough and how metal it is. `turned`: it came off a lathe
export function classOf(f, turned = false) {
  if (f.k !== undefined) return f.k; if (f.e > 0.3) return 0; if (f.p) return CLS.PAINT;
  if (f.m >= 0.6) return f.rust > 0.85 ? CLS.IRON : turned && f.r < 0.62 ? CLS.TURNED : f.r <= 0.46 ? CLS.BLAST : f.rust >= 0.5 ? CLS.BRUSHED : CLS.CAST;
  if (f.m >= 0.3) return f.r < 0.3 ? 0 : CLS.IRON; const c = typeof f.c === 'number' ? f.c : 0x808080, L = ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;
  if (f.r < 0.22) return 0; if (f.r >= 0.9) return L < 42 ? CLS.RUBBER : CLS.CLOTH; if (f.r >= 0.76) return L < 90 ? CLS.LEATHER : CLS.CLOTH; return f.r < 0.4 ? CLS.RESIN : CLS.POLY;
}

const N = 256, LAYERS = 15;
function make() {
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), F = () => new Float32Array(N * N), out = new Uint8Array(N * N * 4 * LAYERS);
  // noise that meets itself at the edges: fx, fy how many lumps across the tile
  const noise = (fx, fy = fx) => { const g = Float32Array.from({ length: fx * fy }, rnd), o = F(), X = new Int32Array(N), X1 = new Int32Array(N), T = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i / N) * fx, a = Math.floor(x), t = x - a; X[i] = a; X1[i] = (a + 1) % fx; T[i] = t * t * (3 - 2 * t); }
    for (let j = 0; j < N; j++) { const y = (j / N) * fy, b = Math.floor(y), u = y - b, v = u * u * (3 - 2 * u), r0 = b * fx, r1 = ((b + 1) % fy) * fx; for (let i = 0; i < N; i++) { const p = g[r0 + X[i]], q = g[r0 + X1[i]], c = g[r1 + X[i]], d = g[r1 + X1[i]], t = T[i], e = p + (q - p) * t; o[j * N + i] = e + (c + (d - c) * t - e) * v; } } return o; };
  // cells: how far to the nearest and the second nearest seed
  const cells = (f, jit = 0.9) => { const px = Float32Array.from({ length: f * f }, () => 0.5 + (rnd() - 0.5) * jit), py = Float32Array.from({ length: f * f }, () => 0.5 + (rnd() - 0.5) * jit), a = F(), b = F(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i / N) * f, y = (j / N) * f, cx = Math.floor(x), cy = Math.floor(y); let m = 9, n = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = ((cy + q + f) % f) * f + ((cx + p + f) % f), dx = cx + p + px[k] - x, dy = cy + q + py[k] - y, d = dx * dx + dy * dy; if (d < m) { n = m; m = d; } else if (d < n) n = d; } a[j * N + i] = Math.sqrt(m); b[j * N + i] = Math.sqrt(n); } return [a, b]; };
  const map = (fn) => { const o = F(); for (let k = 0; k < o.length; k++) o[k] = fn(k); return o; }, st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // scratches: straight hairlines that leave the tile on one side and come back on the other
  const hair = (n, len, dir = null, w = 1) => { const o = F(); for (let i = 0; i < n; i++) { let x = rnd() * N, y = rnd() * N; const a = dir === null ? rnd() * 6.283 : dir + (rnd() - 0.5) * 0.12, l = len * (0.3 + rnd()), bend = (rnd() - 0.5) * 0.004, d = 0.35 + rnd() * 0.65; let q = a; for (let t = 0; t < l; t++) { x += Math.cos(q); y += Math.sin(q); q += bend; const e = d * Math.sin((t / l) * 3.1416), k = ((Math.floor(y) % N) + N) % N * N + ((Math.floor(x) % N) + N) % N; o[k] = Math.max(o[k], e); if (w > 1) { const h = ((Math.floor(y + 1) % N) + N) % N * N + ((Math.floor(x) % N) + N) % N; o[h] = Math.max(o[h], e * 0.6); } } } return o; };
  // h: height, r: roughness -1..1, k: how steep
  const lay = (L, h, r, k, hollow = 1) => { const b = L * N * N * 4; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i, x0 = h[j * N + ((i + N - 1) % N)], x1 = h[j * N + ((i + 1) % N)], y0 = h[((j + N - 1) % N) * N + i], y1 = h[((j + 1) % N) * N + i], y2 = h[((j + 3) % N) * N + i], x2 = h[j * N + ((i + 3) % N)], y3 = h[((j + N - 3) % N) * N + i], x3 = h[j * N + ((i + N - 3) % N)], o = b + q * 4;
      out[o] = Math.max(0, Math.min(255, 127.5 + (x1 - x0) * k * 127)); out[o + 1] = Math.max(0, Math.min(255, 127.5 + (y1 - y0) * k * 127)); out[o + 2] = Math.max(0, Math.min(255, 127.5 + r[q] * 127)); out[o + 3] = Math.max(0, Math.min(255, 255 * (1 - Math.max(0, (x2 + y2 + x3 + y3) / 4 - h[q]) * hollow))); } };

  const n4 = noise(4), n8 = noise(8), n16 = noise(16), n32 = noise(32), n64 = noise(64), n128 = noise(128), [g1] = cells(56), [h1] = cells(19), [h2] = cells(34), scr = hair(70, 130), scr2 = hair(26, 200, null, 2);
  // 1 sand-cast aluminium: rounded grains, the odd blowhole, smoother where hands have been
  { const pit = map((k) => st(0.17, 0.09, h1[k]) * st(0.5, 0.6, n8[k])), h = map((k) => (1 - g1[k]) * 0.55 + n128[k] * 0.35 + n16[k] * 0.4 - pit[k] * 0.9); lay(0, h, map((k) => (n8[k] - 0.5) * 0.5 + (0.45 - h[k] * 0.5) * 0.5 + pit[k] * 0.4 - scr[k] * 0.25), 0.62, 1.1); }
  // 2 off the lathe or the mill: fine rings, one tool mark deeper than the rest here and there. v runs across them
  { const a = noise(1, 128), b = noise(2, 64), c = noise(3, 16), w = noise(5, 24); lay(1, map((k) => a[k] * 0.55 + b[k] * 0.45 + c[k] * 0.35 - scr2[k] * 0.4), map((k) => (a[k] - 0.5) * 0.5 + (w[k] - 0.5) * 0.7 + (n8[k] - 0.5) * 0.35), 0.62, 0.6); }
  // 3 drawn steel: long streaks
  { const a = noise(5, 128), b = noise(3, 64), c = noise(9, 32), d = hair(150, 150, 0); lay(2, map((k) => a[k] * 0.5 + b[k] * 0.35 + n32[k] * 0.2 - d[k] * 0.35 - scr[k] * 0.5), map((k) => (b[k] - 0.5) * 0.55 + (c[k] - 0.5) * 0.4 + (n8[k] - 0.5) * 0.6 - scr[k] * 0.4), 0.42, 0.5); }
  // 4 blasted, then plated or anodised: dull and even, bright where a spanner slipped
  lay(3, map((k) => n128[k] * 0.55 + n64[k] * 0.3 - scr[k] * 0.55 - scr2[k] * 0.7), map((k) => (n16[k] - 0.5) * 0.45 + (n4[k] - 0.5) * 0.4 - scr[k] * 0.7 - scr2[k] * 0.5), 0.34, 0.5);
  // 5 paint: orange peel, polishing hairlines
  lay(4, map((k) => n32[k] * 0.55 + n16[k] * 0.5 + n64[k] * 0.2 - scr[k] * 0.35), map((k) => (n8[k] - 0.5) * 0.45 + scr[k] * 0.55 + scr2[k] * 0.6), 0.22, 0.3);
  // 6 moulded rubber: fine stipple, dust in it, and the first cracks
  { const cr = map((k) => 1 - st(0.02, 0.09, Math.abs(n8[k] * 0.6 + n32[k] * 0.4 - 0.5))), on = map((k) => cr[k] * st(0.45, 0.7, n4[k])); lay(5, map((k) => n64[k] * 0.45 + n128[k] * 0.45 - on[k] * 0.7), map((k) => (n8[k] - 0.5) * 0.4 + (n64[k] - 0.5) * 0.25), 0.55, 0.8); }
  // 7 vinyl and leather: soft pads with creases between, pores
  { const [a, b] = cells(26, 0.95), [c, d] = cells(52, 0.95), cre = map((k) => 1 - st(0, 0.24, b[k] - a[k])), fi = map((k) => 1 - st(0, 0.2, d[k] - c[k])), pore = map((k) => st(0.16, 0.08, h2[k])); lay(6, map((k) => -cre[k] * 0.9 - fi[k] * 0.35 - pore[k] * 0.5 + n16[k] * 0.4), map((k) => cre[k] * 0.35 + (n8[k] - 0.5) * 0.4 - (1 - cre[k]) * 0.12), 0.40, 0.8); }
  // 8 filled polymer out of a steel mould: satin, long flow lines, specks of filler coming up
  { const f = map((k) => { const y = (k >> 8) / N, x = (k & 255) / N; return 0.5 + 0.5 * Math.sin((y * 9 + n4[k] * 1.6 + n8[k] * 0.5) * 6.283 + Math.sin(x * 6.283) * 0.8); }), sp = map((k) => st(0.83, 0.92, n64[k])); lay(7, map((k) => f[k] * 0.35 + n32[k] * 0.28 + n128[k] * 0.22 + sp[k] * 0.35 - scr[k] * 0.45), map((k) => (f[k] - 0.5) * 0.45 + (n8[k] - 0.5) * 0.45 + scr[k] * 0.4 - sp[k] * 0.3), 0.34, 0.5); }
  // 9 cast resin, rubbed down: nearly nothing
  lay(8, map((k) => n16[k] * 0.4 + n8[k] * 0.5 - scr[k] * 0.45 - scr2[k] * 0.4), map((k) => (n8[k] - 0.5) * 0.3 + scr[k] * 0.7 + scr2[k] * 0.6), 0.2, 0.3);
  // 10 a braided sleeve, two over two; 4 x 8 crossings to the tile, laid out by its own u and v
  { const h = F(), r = F(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = (i / N) * 8, v = (j / N) * 8, p = u + v, q = u - v + 64, a = Math.floor(p), b = Math.floor(q), fp = p - a, fq = q - b, over = ((a + b) >> 1) & 1, x = over ? fp : fq, al = over ? fq : fp, ply = 0.5 + 0.5 * Math.cos(((x * 4) % 1) * 6.283 + 3.1416); h[j * N + i] = Math.sqrt(Math.max(0, 1 - (2 * x - 1) ** 2)) * 0.75 + ply * 0.25 + 0.35 * Math.sin(al * 3.1416); r[j * N + i] = 0.25 - ply * 0.3 + (n8[j * N + i] - 0.5) * 0.5; } lay(9, h, r, 0.42, 0.8); }
  // 11 canvas, tape, rope
  { const h = F(), r = F(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = (i / N) * 32, v = (j / N) * 32, a = Math.floor(u), b = Math.floor(v), o = (a + b) & 1, x = u - a, y = v - b, k = j * N + i; h[k] = (o ? Math.sin(x * 3.1416) * (0.6 + 0.4 * Math.sin(y * 3.1416)) : Math.sin(y * 3.1416) * (0.6 + 0.4 * Math.sin(x * 3.1416))) * (0.7 + 0.6 * n32[k]); r[k] = (n8[k] - 0.5) * 0.3; } lay(10, h, r, 0.55, 0.9); }
  // 12 old iron: scale and pits
  { const pit = map((k) => Math.max(st(0.34, 0.12, h2[k]) * st(0.45, 0.6, n8[k]), st(0.3, 0.1, h1[k]) * st(0.5, 0.65, n16[k]))); lay(11, map((k) => n64[k] * 0.4 + n16[k] * 0.5 - pit[k] * 0.9 - scr2[k] * 0.4), map((k) => pit[k] * 0.5 + (n8[k] - 0.5) * 0.6 - scr[k] * 0.4), 0.6, 1); }
  // 13 what a mould leaves on the wall of a tyre. Four rows of one long line of letters
  { const c = document.createElement('canvas'); c.width = N * 4; c.height = 64; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N * 4, 64); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = 'bold 46px "Arial Narrow", Impact, sans-serif'; g.fillText('BITOMER', 14, 33); const w = g.measureText('BITOMER').width; g.font = 'bold 27px "Arial Narrow", Arial, sans-serif'; g.fillText('SUPERGRIP  IV', w + 40, 22); g.font = '17px Arial, sans-serif'; g.fillText('TUBELESS   REINFORCED POLYMER CORD', w + 42, 47); g.font = 'bold 34px "Arial Narrow", Arial, sans-serif'; g.fillText('120/70 - 17  58W', w + 400, 33); g.font = '15px Arial, sans-serif'; g.fillText('MADE BELOW MOTHERCAP', w + 640, 22); g.fillText('ROTATION >>>>>', w + 640, 45);
    const d = g.getImageData(0, 0, N * 4, 64).data, t = F(); for (let j = 0; j < 64; j++) for (let i = 0; i < N * 4; i++) t[(Math.floor(i / N) * 64 + j) * N + (i % N)] = d[(j * N * 4 + i) * 4] / 255; lay(12, map((k) => t[k] * 1.1 + n128[k] * 0.12), map((k) => -t[k] * 0.35 + (n8[k] - 0.5) * 0.3), 0.55, 0.7); }
  // 14 small cells under a skin: rounded squares, each a hair higher or lower
  { const h = F(), r = F(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = (i / N) * 8, v = (j / N) * 8, a = Math.floor(u), b = Math.floor(v), x = Math.abs(u - a - 0.5), y = Math.abs(v - b - 0.5), d = Math.hypot(Math.max(0, x - 0.28), Math.max(0, y - 0.28)), k = j * N + i, id = Math.abs(Math.sin(a * 12.99 + b * 78.2) * 43758.5) % 1; h[k] = (1 - st(0.10, 0.17, d)) * (0.75 + 0.35 * id) + n128[k] * 0.08; r[k] = (id - 0.5) * 0.3 + st(0.1, 0.17, d) * 0.5; } lay(13, h, r, 0.5, 0.8); }
  // 15 road tread, once across the tyre and two pitches along it: sweeping main grooves, sipes at the shoulder, a slick crown
  { const h = F(), r = F(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N, m = Math.abs(y - 0.5) * 2, side = y < 0.5 ? 0 : 0.5, k = j * N + i; let g = 0;
      const groove = (p, w) => { const q = Math.abs(p - Math.round(p)); g = Math.max(g, 1 - st(w, w * 1.5, q)); }; if (m > 0.12 && m < 0.9) groove(x * 2 + side * 2 - m * 0.75, 0.045 + 0.02 * m); if (m > 0.45 && m < 0.82) groove(x * 2 + side * 2 + 0.5 - m * 0.45, 0.03); if (m > 0.7 && m < 0.99) groove(x * 8 + m, 0.05); h[k] = -g * 1.6 + n128[k] * 0.12 + n32[k] * 0.1; r[k] = g * 0.5 - 0.35 * st(0.5, 0.1, m) + (n8[k] - 0.5) * 0.3; } lay(14, h, r, 0.55, 0.62); }
  const t = new THREE.DataArrayTexture(out, N, N, LAYERS); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const held = { value: null };
export const tiles = () => { held.value ??= make(); return held; };

// how each of them is laid: tiles to the metre, slope, how much it varies the roughness, how dark its hollows are
const HOW = [[0, 0, 0, 0], [9, 0.62, 0.30, 0.55], [11, 0.45, 0.26, 0.25], [8, 0.40, 0.30, 0.25], [10, 0.34, 0.26, 0.2], [7, 0.20, 0.20, 0.1], [9, 0.60, 0.20, 0.5], [7, 0.75, 0.26, 0.6], [7, 0.42, 0.26, 0.3], [8, 0.16, 0.16, 0.05], [1, 1.0, 0.24, 0.75], [9, 0.8, 0.12, 0.6], [8, 0.8, 0.3, 0.7], [1, 1.1, 0.2, 0.35], [8, 0.10, 0.16, 0.05], [7.5, 0.5, 0.2, 0.5], [1, 1.2, 0.25, 0.85], [9, 0.14, 0.14, 0.05], [6, 0.34, 0.24, 0.35], [1, 0.9, 0.22, 0.6], [5, 0.035, 0.1, 0]];
const f1 = (v) => v.toFixed(3);
// fD: how the surface leans, in the space of the thing itself; fR, fA: rougher, hollower
export const FINE = /* glsl */ `
  uniform mediump sampler2DArray tFine; uniform mat3 normalMatrix; vec3 fD; float fR, fA, fNear;
  const vec4 fHow[21]=vec4[21](${HOW.map((v) => `vec4(${v.map(f1).join(',')})`).join(',')});
  void fine(){
    fD=vec3(0.0); fR=0.0; fA=1.0; vec3 px=dFdx(vGW), py=dFdy(vGW); vec4 wx=vec4(dFdx(vWear.xy),dFdy(vWear.xy)); fNear=clamp((15.0-length(vViewPosition))*0.14,0.0,1.0);
    int k=int((vWear.z>0.5?vWear.z-1.0:-vWear.z)+0.5); if(fNear<=0.0||k<1||k>20) return;
    vec4 H=fHow[k]; float s=H.x, L=float(k==14||k==17||k==20?8:k==15?13:k==16?14:k==18?7:k==19?2:k-1); vec3 n=normalize(vGN);
    if(k==10||k==13||k==16||k==19||(k==2&&vWear.y!=0.0)){ // laid out along the part itself: x round it, y along it
      vec2 u=k==2?vec2((abs(n.x)>0.7?vGW.z:vGW.x)*s,vWear.y*s):vWear.xy; vec4 d=k==2?vec4(0.0,wx.y*s,0.0,wx.w*s):wx; if(k==13){ float a=fract(u.x)*4.0; u=vec2(a,(floor(a)+clamp(u.y,0.02,0.98))*0.25); d*=vec4(4.0,0.25,4.0,0.25); if(abs(d.x)+abs(d.z)>1.0) d=vec4(0.0); }
      vec4 t=textureGrad(tFine,vec3(u,L),d.xy,d.zw); vec2 g=(t.xy-0.5)*2.0; vec3 q1=cross(py,n), q2=cross(n,px); float det=dot(px,q1); vec3 gu=q1*wx.x+q2*wx.z, gv=q1*wx.y+q2*wx.w; // which way u and v run on the surface
      if(abs(det)>1e-14) { gu*=sign(det); gv*=sign(det); } gu/=max(length(gu),1e-9); gv/=max(length(gv),1e-9); fD=-((k==2?vec3(0.0):gu*g.x)+gv*g.y)*H.y*fNear; fR=(t.z-0.5)*2.0*H.z*fNear; fA=1.0-(1.0-t.w)*H.w*fNear; return; }
    vec3 w=pow(abs(n),vec3(6.0)); w/=w.x+w.y+w.z; vec4 m=vec4(0.0,0.0,0.0,0.0); vec3 D=vec3(0.0);
    if(w.x>0.04){ vec4 t=textureGrad(tFine,vec3(vGW.zy*s,L),px.zy*s,py.zy*s); D-=vec3(0.0,t.y-0.5,t.x-0.5)*w.x; m+=t*w.x; }
    if(w.y>0.04){ vec4 t=textureGrad(tFine,vec3(vGW.zx*s,L),px.zx*s,py.zx*s); D-=vec3(t.y-0.5,0.0,t.x-0.5)*w.y; m+=t*w.y; }
    if(w.z>0.04){ vec4 t=textureGrad(tFine,vec3(vGW.yx*s,L),px.yx*s,py.yx*s); D-=vec3(t.y-0.5,t.x-0.5,0.0)*w.z; m+=t*w.z; }
    float all=dot(step(vec3(0.04),w),w); m/=all; fD=D*2.0*H.y*fNear/all; fR=(m.z-0.5)*2.0*H.z*fNear; fA=1.0-(1.0-m.w)*H.w*fNear;
  }
`;
