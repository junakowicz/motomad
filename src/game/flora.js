import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shared, grunge } from './materials.js';
import { bySize, lens } from './lod.js';
import { now as lvl } from './detail.js';

// ---------------------------------------------------------------------------
// Flora — trees are grown (tapered, branching trunks) and dressed in foliage
// cards whose normals are bent outward from the crown, so a few dozen quads
// shade like a volume. Everything is instanced per stretch of road, culled by
// frustum and by its own draw range.
// ---------------------------------------------------------------------------

const lcg = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

// canvas -> texture with colour bled under the transparent pixels, so mips
// don't drag black halos round every leaf
function cardTexture(w, h, draw, aniso) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true }); draw(g, w, h);
  const im = g.getImageData(0, 0, w, h), d = im.data;
  let r = 0, gg = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
  r /= n || 1; gg /= n || 1; b /= n || 1;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 24) { d[i] = r; d[i + 1] = gg; d[i + 2] = b; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), w, h, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true;
  // DataTexture ignores flipY in WebGL2 uploads of typed arrays on some paths: flip by hand
  t.flipY = false; const row = w * 4, a = t.image.data, tmp = new Uint8Array(row);
  for (let y = 0; y < h >> 1; y++) { const o = y * row, q = (h - 1 - y) * row; tmp.set(a.subarray(o, o + row)); a.copyWithin(o, q, q + row); a.set(tmp, q); }
  return t;
}

const leaf = (g, x, y, l, a, v, hue) => {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${Math.min(255, v * (1 + hue * 0.45)) | 0},${v | 0},${(v * 0.62) | 0})`;
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, -l * 0.34, l, 0); g.quadraticCurveTo(l * 0.45, l * 0.34, 0, 0); g.fill();
  g.strokeStyle = `rgba(0,0,0,.22)`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.9, 0); g.stroke(); g.restore();
};
const DRAW = {
  leaves(g, w, h) { const r = lcg(77); g.strokeStyle = '#4b3b2a'; for (let i = 0; i < 14; i++) { g.lineWidth = 1.5 + r() * 3; g.beginPath(); g.moveTo(w / 2, h * 0.55); const a = r() * 6.28; g.quadraticCurveTo(w / 2 + Math.cos(a) * 80, h / 2 + Math.sin(a) * 50, w / 2 + Math.cos(a) * w * 0.4, h / 2 + Math.sin(a) * h * 0.38); g.stroke(); }
    for (let L = 0; L < 3; L++) for (let i = 0; i < 330; i++) { const a = r() * 6.28, q = Math.pow(r(), 0.55) * 0.46 * (0.75 + 0.25 * Math.sin(a * 5 + 1)); const x = w / 2 + Math.cos(a) * q * w, y = h / 2 + Math.sin(a) * q * h; leaf(g, x, y, 13 + r() * 17, r() * 6.28, 62 + L * 46 + r() * 55 - (y / h) * 30, r() < 0.14 ? 1.3 : r() * 0.5 - 0.15); } },
  spray(g, w, h) { const r = lcg(31); const needle = (x, y, a, l, v) => { g.strokeStyle = `rgb(${v * 0.95 | 0},${v | 0},${v * 0.66 | 0})`; g.lineWidth = 1.5 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); };
    const twig = (x, y, a, l, d) => { g.strokeStyle = '#4a3826'; g.lineWidth = d ? 2 : 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); const n = l / 2.2 | 0; for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.cos(a) * l * t, py = y + Math.sin(a) * l * t; if (d) for (const s of [-1, 1]) needle(px, py, a + s * (0.7 + r() * 0.5), 9 + r() * 13, 70 + r() * 105); else if (i % 7 === 3) for (const s of [-1, 1]) twig(px, py, a + s * (0.75 + r() * 0.25), (1 - t * 0.78) * h * 0.42 * (0.7 + r() * 0.4), 1); } }; twig(4, h / 2, 0, w * 0.95, 0); },
  grass(g, w, h) { const r = lcg(9); for (let i = 0; i < 135; i++) { const x = w * (0.08 + 0.84 * r()), l = h * (0.35 + 0.62 * r() * (1 - Math.abs(x / w - 0.5))), b = (r() - 0.5) * w * 0.42, v = 95 + r() * 125, k = 2.2 + r() * 3.6; g.fillStyle = `rgb(${v | 0},${v * (0.86 + r() * 0.12) | 0},${v * 0.6 | 0})`; g.beginPath(); g.moveTo(x - k, h); g.quadraticCurveTo(x - k * 0.6 + b * 0.25, h - l * 0.6, x + b, h - l); g.quadraticCurveTo(x + k * 0.8 + b * 0.25, h - l * 0.55, x + k, h); g.fill(); if (r() < 0.16) { g.fillStyle = `rgb(${v | 0},${v * 0.8 | 0},${v * 0.5 | 0})`; for (let q = 0; q < 7; q++) g.fillRect(x + b * (1 - q * 0.02) + (r() - 0.5) * 6, h - l + q * 5, 3.4, 5); } } },
  twigs(g, w, h) { const r = lcg(5); const br = (x, y, a, l, t) => { if (l < 7) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l, v = 62 + r() * 70; g.strokeStyle = `rgb(${v | 0},${v * 0.84 | 0},${v * 0.66 | 0})`; g.lineWidth = t; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); const n = 2 + (r() < 0.5 ? 1 : 0); for (let i = 0; i < n; i++) br(x2, y2, a + (r() - 0.5) * 1.35, l * (0.62 + r() * 0.26), Math.max(1.1, t * 0.68)); }; for (let i = 0; i < 9; i++) br(w * (0.38 + r() * 0.24), h, -Math.PI / 2 + (r() - 0.5) * 1.9, h * 0.2, 6); },
  ivy(g, w, h) { const r = lcg(21); g.strokeStyle = '#3f3324'; for (let i = 0; i < 26; i++) { const x = r() * w; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 90, h * 0.3, x + (r() - 0.5) * 120, h * 0.6, x + (r() - 0.5) * 90, h * (0.5 + r() * 0.5)); g.stroke(); }
    for (let i = 0; i < 1900; i++) { const x = r() * w, lim = 0.42 + 0.3 * Math.sin(x * 0.021) + 0.18 * Math.sin(x * 0.067 + 2) + 0.1 * r(), y = Math.pow(r(), 1.25) * h * Math.min(1, Math.max(0.2, lim + 0.12)); const e = Math.min(x, w - x) / w; if (e < 0.08 && r() > e * 9) continue; leaf(g, x, y, 9 + r() * 14, 1.2 + r() * 1.6, 58 + (i / 1900) * 80 + r() * 62, r() < 0.1 ? 1.4 : r() * 0.4 - 0.12); } },
  frond(g, w, h) { const r = lcg(3); for (let i = 0; i < 150; i++) { const t = i / 150, x = 6 + t * (w - 16), l = h * 0.48 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)) * (0.8 + r() * 0.3); if (r() < 0.07) continue; for (const s of [-1, 1]) { const v = 78 + r() * 95; g.strokeStyle = `rgb(${v * 1.0 | 0},${v | 0},${v * 0.55 | 0})`; g.lineWidth = 2.6 + r() * 1.7; g.beginPath(); g.moveTo(x, h / 2); g.quadraticCurveTo(x + l * 0.35, h / 2 + s * l * 0.5, x + l * 0.75, h / 2 + s * l); g.stroke(); } } g.strokeStyle = '#7b6a42'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w - 8, h / 2); g.stroke(); },
};

function foliageMat(map, { color = 0xffffff, sway = 0.12, sun, cut = 0.42, flat = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, color, side: THREE.DoubleSide, alphaTest: cut, roughness: 0.82, metalness: 0, vertexColors: true });
  m.alphaToCoverage = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.time; sh.uniforms.uSunV = { value: sun.dir }; sh.uniforms.uSunC = { value: sun.color }; sh.uniforms.uWetK = shared.wet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vFW;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 o=vec3(0.0);
        #ifdef USE_INSTANCING
          o=vec3(instanceMatrix[3]);
        #endif
          float k=${sway.toFixed(3)}*smoothstep(0.0,1.0,position.y*0.35); transformed.x+=sin(uTime*1.7+o.x*0.31+position.y*0.5+position.z)*k; transformed.z+=cos(uTime*1.3+o.z*0.27+position.x*0.7)*k*0.7; }`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        vFW=-(viewMatrix*vec4(0.0)).xyz; vFW=transpose(mat3(viewMatrix))*normalize(-mvPosition.xyz);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunV, uSunC; uniform float uWetK; varying vec3 vFW;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,0.45,uWetK); diffuseColor.rgb*=1.0-0.3*uWetK;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular*=0.06+0.2*uWetK;')
      .replace('#include <opaque_fragment>', `
        { float b=pow(max(dot(normalize(vFW),-uSunV),0.0),3.0); outgoingLight+=diffuseColor.rgb*uSunC*(0.04+0.2*b)*${flat ? '0.7' : '1.0'}; }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `fol|${sway}|${flat}`;
  return m;
}

// ---- geometry ---------------------------------------------------------------
class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  v(p, n, u, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u[0], u[1]); this.c.push(c, c, c); }
  // card centred at p spanned by half-vectors a,b with a shared bent normal
  card(p, a, b, n, c = 1, u = [0, 0, 1, 1]) {
    const P = (s, t) => new THREE.Vector3().copy(p).addScaledVector(a, s).addScaledVector(b, t), q = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], U = [[u[0], u[1]], [u[2], u[1]], [u[2], u[3]], [u[0], u[3]]];
    for (const i of [0, 1, 2, 0, 2, 3]) this.v(q[i], n, U[i], c * (i > 1 ? 1 : 0.72));
  }
  limb(a, b, r0, r1, seg, c = 1) {
    const d = new THREE.Vector3().subVectors(b, a).normalize(), x = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const u = new THREE.Vector3().crossVectors(d, x).normalize(), w = new THREE.Vector3().crossVectors(d, u);
    const ring = (o, r, k) => { const t = (k / seg) * 6.2832; const n = new THREE.Vector3().addScaledVector(u, Math.cos(t)).addScaledVector(w, Math.sin(t)); return [new THREE.Vector3().copy(o).addScaledVector(n, r), n]; };
    for (let k = 0; k < seg; k++) { const [A, na] = ring(a, r0, k), [B, nb] = ring(a, r0, k + 1), [D, nd] = ring(b, r1, k + 1), [E, ne] = ring(b, r1, k); for (const [P, N] of [[A, na], [B, nb], [D, nd], [A, na], [D, nd], [E, ne]]) this.v(P, N, [0, 0], c); }
  }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function growTree(seed, { h = 10, r0 = 0.28, depth = 4, spread = 0.75, leaves = 0, leafSize = 1.6, up = 0.25, trunk = 0.4, crown = 0.55 }) {
  const r = lcg(seed), W = new Geo(), L = new Geo(), tips = [];
  const grow = (p, d, l, rad, k) => {
    const n = k === 0 ? 4 : 2; let q = p.clone(), dir = d.clone(), rr = rad;
    for (let i = 0; i < n; i++) { const e = q.clone().addScaledVector(dir, l / n), r2 = rr * (k === 0 ? 0.9 : 0.8); W.limb(q, e, rr, r2, k === 0 ? 8 : k === 1 ? 6 : 4, 0.8 + r() * 0.3); q = e; rr = r2; dir.x += (r() - 0.5) * 0.28; dir.z += (r() - 0.5) * 0.28; dir.y += up * 0.12; dir.normalize(); if (k === 0 && i > 1 && r() < 0.8) kid(q, dir, l, rr, k); if (k >= 1) tips.push([q.clone(), k]); }
    if (k < depth) { const c = 2 + (r() < 0.55 ? 1 : 0); for (let i = 0; i < c; i++) kid(q, dir, l, rr, k); }
  };
  const kid = (q, dir, l, rr, k) => { const a = r() * 6.28, s = spread * (0.6 + r() * 0.7), n = dir.clone().add(V(Math.cos(a) * s, up * r(), Math.sin(a) * s)).normalize(); grow(q, n, l * (k === 0 ? crown : 0.7) * (0.75 + r() * 0.45), rr * (0.55 + r() * 0.15), k + 1); };
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + r(); W.limb(V(0, r0 * 1.8, 0), V(Math.cos(a) * r0 * 3.4, -0.5, Math.sin(a) * r0 * 3.4), r0 * 0.75, r0 * 0.25, 5, 0.75); }
  grow(V(0, -0.3, 0), V((r() - 0.5) * 0.16, 1, (r() - 0.5) * 0.16).normalize(), h * trunk, r0, 0);
  if (leaves) {
    const c = tips.reduce((a, t) => a.add(t[0]), V(0, 0, 0)).multiplyScalar(1 / tips.length), T = tips.filter((t) => t[1] >= 2); 
    for (let i = 0; i < leaves; i++) { const p = T[Math.floor(r() * T.length)][0].clone().add(V((r() - 0.5), (r() - 0.5) * 0.7, (r() - 0.5)).multiplyScalar(leafSize * 0.9)); const n = p.clone().sub(c).normalize().add(V(0, 0.45, 0)).normalize(), s = leafSize * (0.7 + r() * 0.6); const a = V(r() - 0.5, (r() - 0.5) * 0.7, r() - 0.5).normalize(), b = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(a).normalize(); const occl = Math.min(1, 0.45 + 0.5 * (p.distanceTo(c) / (h * 0.34))); L.card(p, a.multiplyScalar(s), b.multiplyScalar(s), n, occl * (0.85 + r() * 0.3)); }
  }
  return { wood: W.done(), leaf: leaves ? L.done() : null };
}

function growConifer(seed, { h = 26, r0 = 0.42, tiers = 17, bare = 0.24, rad = 4.2, thin = 0 }) {
  const r = lcg(seed), W = new Geo(), L = new Geo(); let q = V(0, -0.5, 0); const N = 6; for (let i = 0; i < N; i++) { const e = V((r() - 0.5) * 0.24 * i, h * (i + 1) / N, (r() - 0.5) * 0.24 * i); W.limb(q, e, r0 * (1 - i / N) + 0.04, r0 * (1 - (i + 1) / N) + 0.035, 8 - (i >> 1), 0.8 + r() * 0.3); q = e; }
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); W.limb(V(0, 0.8, 0), V(Math.cos(a) * r0 * 2.6, -0.5, Math.sin(a) * r0 * 2.6), r0 * 0.7, r0 * 0.25, 5, 0.7); }
  for (let i = 0; i < 7; i++) { const a = r() * 6.28, y = h * (0.07 + r() * bare); W.limb(V(0, y, 0), V(Math.cos(a) * (0.7 + r() * 1.3), y - 0.15 + r() * 0.3, Math.sin(a) * (0.7 + r() * 1.3)), 0.06, 0.02, 3, 0.8); }
  for (let t = 0; t < tiers; t++) { const f = t / (tiers - 1), y = h * (bare + (0.985 - bare) * f), R = rad * Math.pow(1 - f, 0.8) * (0.8 + r() * 0.35) + 0.35, n = f > 0.8 ? 4 : 6; for (let k = 0; k < n; k++) { if (r() < thin) continue; const a = (k / n) * 6.28 + t * 1.1 + r() * 0.5, dr = -0.22 - 0.42 * (1 - f) + r() * 0.16, d = V(Math.cos(a), dr, Math.sin(a)).normalize(), s = V(-Math.sin(a), (r() - 0.5) * 0.5, Math.cos(a)).normalize(), p = V(0, y, 0).addScaledVector(d, R * 0.5), up = V(d.x * 0.55, 0.85, d.z * 0.55).normalize(); L.card(p, d.clone().multiplyScalar(R * 0.52), s.multiplyScalar(R * 0.36), up, (0.55 + 0.5 * f) * (0.8 + r() * 0.35)); } }
  return { wood: W.done(), leaf: L.done() };
}

function growPalm(seed, h = 8) {
  const r = lcg(seed), W = new Geo(), L = new Geo(), lx = (r() - 0.5) * 3, lz = (r() - 0.5) * 3; let q = V(0, -0.4, 0); for (let i = 0; i < 7; i++) { const t = (i + 1) / 7, e = V(lx * t * t, h * t, lz * t * t); W.limb(q, e, 0.2 - 0.09 * (i / 7), 0.19 - 0.09 * t, 7, i % 2 ? 0.8 : 1.05); q = e; }
  for (let k = 0; k < 15; k++) { const a = k * 2.4 + r() * 0.3, dead = k > 10, el = dead ? -1.0 - r() * 0.4 : 0.75 - (k / 11) * 0.95, l = 2.9 + r() * 0.8; let p = q.clone(), e0 = el; const s = V(-Math.sin(a), 0, Math.cos(a)); for (let i = 0; i < 4; i++) { const d = V(Math.cos(a) * Math.cos(e0), Math.sin(e0), Math.sin(a) * Math.cos(e0)), c = p.clone().addScaledVector(d, l / 8), n = V(d.x * 0.3, 0.9, d.z * 0.3).normalize(); L.card(c, d.clone().multiplyScalar(l / 8 * 1.02), s.clone().multiplyScalar(0.62), n, dead ? 0.55 : 0.95 - i * 0.05, [i / 4, 0, (i + 1) / 4, 1]); p.addScaledVector(d, l / 4); e0 -= dead ? 0.12 : 0.34; } }
  return { wood: W.done(), leaf: L.done() };
}

const crossCards = (n, w, h, seed, lean = 0.2) => { const r = lcg(seed), G = new Geo(); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI + r() * 0.5, l = (r() - 0.5) * lean; G.card(V((r() - 0.5) * w * 0.35, h / 2 - 0.05, (r() - 0.5) * w * 0.35), V(Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2), V(-Math.sin(a) * l, h / 2, Math.cos(a) * l), V((r() - 0.5) * 0.4, 1, (r() - 0.5) * 0.4).normalize(), 0.9 + r() * 0.2); } return G.done(); };
const blob = (n, rad, h, size, seed) => { const r = lcg(seed), G = new Geo(); for (let i = 0; i < n; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * rad, y = h * (0.25 + 0.75 * r()) * (1 - (q / rad) * 0.5), p = V(Math.cos(a) * q, y, Math.sin(a) * q), x = V(r() - 0.5, (r() - 0.5) * 0.6, r() - 0.5).normalize(), b = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(x).normalize(), s = size * (0.7 + r() * 0.6); G.card(p, x.multiplyScalar(s), b.multiplyScalar(s), V(p.x * 0.6, h * 0.7, p.z * 0.6).normalize(), 0.5 + 0.55 * (y / h)); } return G.done(); };

function growCactus(seed) { const r = lcg(seed), G = new Geo(), h = 4 + r() * 3; const col = (a, b, c, d) => { G.limb(a, b, c, d, 9, 0.9 + r() * 0.2); }; col(V(0, -0.3, 0), V(0, h, 0), 0.34, 0.3); col(V(0, h, 0), V(0, h + 0.28, 0), 0.3, 0.06); for (let i = 0; i < 3; i++) { if (r() < 0.25) continue; const a = r() * 6.28, y = h * (0.35 + r() * 0.25), o = 0.95, e = V(Math.cos(a) * o, y + 0.25, Math.sin(a) * o); col(V(0, y, 0), e, 0.2, 0.22); const t = e.clone().add(V(0, 1 + r() * 1.6, 0)); col(e, t, 0.22, 0.19); col(t, t.clone().add(V(0, 0.18, 0)), 0.19, 0.04); } return G.done(); }

// what grows low and thick, and has nothing in it to run into
const SMALL = /^(grass|reeds|fern|ivy)/;
// one tree as five geometries over the same corners: all its limbs, then only those thicker than so many metres
const LIMB = [0, 0.18, 0.3, 0.45, 0.7];
function twigs(geo) { bySize(geo); return LIMB.map((min) => { if (!min) return geo; const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.setDrawRange(0, Math.max(3, geo.userData.cut(min))); return g; }); }
const limbs = (size) => { let l = 0; while (l < LIMB.length - 1 && size > LIMB[l + 1]) l++; return l; };

// A picture that is painted once and only looked at from then on: what the painting itself needed, its smooth
// edges and its depth, is nine times as large as the picture and would lie on the card for the whole race
function dry(renderer, rt) {
  const gl = renderer.getContext(), q = renderer.properties.get(rt); for (const b of q.__webglColorRenderbuffer || []) gl.deleteRenderbuffer(b); q.__webglColorRenderbuffer = undefined;
  for (const k of ['__webglDepthRenderbuffer', '__webglDepthbuffer']) if (q[k]) { gl.deleteRenderbuffer(q[k]); q[k] = undefined; }
}

export class Flora {
  constructor(renderer, look, sun, { density = 1 } = {}) {
    const an = Math.min(8, renderer.capabilities.getMaxAnisotropy()), F = look.flora;
    this.density = density; this.look = look; this.cells = new Map(); this.disp = []; this.meshes = [];
    const T = {}; const tex = (k, w = 512, h = 512) => (T[k] ||= (() => { const t = cardTexture(w, h, DRAW[k], an); this.disp.push(t); return t; })());
    const S = { dir: sun.dir, color: sun.color };
    const c = (x, k = 1) => new THREE.Color(x).multiplyScalar(k);
    const bark = grunge(new THREE.MeshStandardMaterial({ color: c(0x6a5a48), vertexColors: true, roughness: 0.95 }), { amt: 0.9, rust: 0, dust: 0.25, scale: 0.8, bump: 0.03 });
    const barkC = grunge(new THREE.MeshStandardMaterial({ color: c(0x241d18), vertexColors: true, roughness: 0.95 }), { amt: 0.6, rust: 0, dust: 0.1, scale: 0.8, bump: 0.03 });
    const cact = grunge(new THREE.MeshStandardMaterial({ color: c(0x5d6b45), vertexColors: true, roughness: 0.85 }), { amt: 0.5, rust: 0, dust: 0.4, scale: 1.2, bump: 0.02 });
    const gt = c(F.grassTint, 1.7), lt = c(F.leafTint, 2.1);
    const M = {
      grass: foliageMat(tex('grass'), { color: gt, sway: 0.09, sun: S, cut: 0.36 }), leaves: foliageMat(tex('leaves'), { color: lt, sway: 0.1, sun: S }), spray: foliageMat(tex('spray'), { color: c(F.leafTint, 1.9), sway: 0.07, sun: S, cut: 0.34 }),
      twigs: foliageMat(tex('twigs'), { color: c(0xa08a6c, 1.2), sway: 0.05, sun: S, cut: 0.3 }), ivy: foliageMat(tex('ivy'), { color: c(F.leafTint, 2.0), sway: 0.02, sun: S }), frond: foliageMat(tex('frond', 512, 256), { color: c(F.kind === 'palm' ? 0x8c8a4c : F.leafTint, 1.6), sway: 0.12, sun: S, cut: 0.34 }),
    };
    this.M = M; this.disp.push(...Object.values(M), bark, barkC, cact);
    const t = (g, o = {}) => ({ parts: [{ geo: g.wood, mat: o.bark || bark, cast: true }, ...(g.leaf ? [{ geo: g.leaf, mat: o.leaf || M.leaves, cast: true, tint: true }] : [])], range: o.range || 420 });
    const card = (geo, mat, range, cast = false) => ({ parts: [{ geo, mat, cast, tint: true }], range });
    this.types = {
      grassA: card(crossCards(3, 1.15, 0.85, 1), M.grass, 105), grassB: card(crossCards(4, 1.5, 1.35, 2), M.grass, 125), grassC: card(crossCards(3, 0.8, 0.45, 3), M.grass, 70), reeds: card(crossCards(4, 1.3, 2.3, 4, 0.1), M.grass, 190),
      bushL: card(blob(13, 1.2, 1.5, 0.75, 5), M.leaves, 210, true), bushD: card(crossCards(4, 2.1, 1.5, 6), M.twigs, 170, true), fern: card((() => { const G = new Geo(); for (let k = 0; k < 9; k++) { const a = k * 0.7, d = V(Math.cos(a) * 0.8, 0.45, Math.sin(a) * 0.8); G.card(d.clone().multiplyScalar(0.8), d.clone().multiplyScalar(0.8), V(-Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36), V(d.x * 0.4, 0.9, d.z * 0.4).normalize(), 0.9); } return G.done(); })(), M.frond, 120),
      deadA: t(growTree(11, { h: 11, depth: 4 })), deadB: t(growTree(23, { h: 14, r0: 0.4, depth: 4, spread: 0.95 })), charA: t(growTree(31, { h: 13, r0: 0.34, depth: 3, spread: 0.7 }), { bark: barkC }), charB: t(growConifer(33, { h: 21, tiers: 0 }), { bark: barkC }),
      treeA: t(growTree(41, { h: 11, r0: 0.3, depth: 3, leaves: 62, leafSize: 1.45 })), treeB: t(growTree(47, { h: 8, r0: 0.2, depth: 3, spread: 0.95, leaves: 46, leafSize: 1.25 })), jungleA: t(growTree(53, { h: 25, r0: 0.62, trunk: 0.52, crown: 0.42, depth: 3, spread: 0.95, leaves: 92, leafSize: 2.7 }), { range: 520 }), jungleB: t(growTree(59, { h: 18, r0: 0.4, trunk: 0.5, crown: 0.46, depth: 3, leaves: 74, leafSize: 2.2 }), { range: 480 }),
      pineA: t(growConifer(61, { h: 27 }), { leaf: M.spray, range: 520 }), pineB: t(growConifer(67, { h: 34, r0: 0.6, rad: 5.0, bare: 0.34, tiers: 19 }), { leaf: M.spray, range: 560 }), pineC: t(growConifer(71, { h: 19, rad: 3.4, bare: 0.12, tiers: 15 }), { leaf: M.spray, range: 460 }), pineD: t(growConifer(73, { h: 25, thin: 0.62, rad: 3.6 }), { leaf: M.spray, range: 460 }),
      palmA: t(growPalm(81, 8), { leaf: M.frond }), palmB: t(growPalm(87, 10.5), { leaf: M.frond }), cactus: { parts: [{ geo: growCactus(91), mat: cact, cast: true }], range: 330 }, cactusB: { parts: [{ geo: growCactus(97), mat: cact, cast: true }], range: 330 },
      ivy: { parts: [{ geo: (() => { const G = new Geo(); G.card(V(0, 0, 0), V(0.5, 0, 0), V(0, 0.5, 0), V(0, 0.45, 0.9).normalize(), 1); const g = G.done(); g.attributes.color.array.fill(1); return g; })(), mat: M.ivy, cast: false, tint: true }], range: 330 },
    };
    for (const k in this.types) for (const p of this.types[k].parts) { if (!p.tint && p.geo.attributes.position.count > 200) p.fine = twigs(p.geo); this.disp.push(p.geo, ...(p.fine || [])); }
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color();
    this.count = 0;
    void mergeGeometries;
  }

  addMatrix(type, s, m, tint = 1, hue = 0) {
    const ck = Math.floor(s / (type[0] === 'g' ? 60 : 100)), k = `${type}|${ck}`; let c = this.cells.get(k);
    if (!c) { c = { type, m: [], c: [] }; this.cells.set(k, c); }
    for (let i = 0; i < 16; i++) c.m.push(m.elements[i]);
    c.c.push(tint * (1 + hue * 0.55), tint * (1 - Math.abs(hue) * 0.05), tint * (1 - hue * 0.45)); this.count++;
  }

  add(type, s, x, y, z, { ry = 0, sc = 1, sy = 1, tilt = 0, tint = 1, hue = 0 } = {}) {
    this._e.set(tilt, ry, tilt * 0.6); this._q.setFromEuler(this._e); this._p.set(x, y, z); this._s.set(sc, sc * sy, sc);
    this.addMatrix(type, s, this._m.compose(this._p, this._q, this._s), tint, hue);
  }

  build(scene) {
    const g = new THREE.Group(), col = new THREE.Color();
    for (const [, c] of this.cells) {
      const T = this.types[c.type], n = c.m.length / 16;
      for (const p of T.parts) {
        const im = new THREE.InstancedMesh(p.geo, p.mat, n); im.instanceMatrix.array.set(c.m); if (p.tint) for (let i = 0; i < n; i++) im.setColorAt(i, col.setRGB(c.c[i * 3], c.c[i * 3 + 1], c.c[i * 3 + 2]));
        im.castShadow = p.cast; im.receiveShadow = true; im.computeBoundingSphere(); im.userData.range = T.range; im.userData.n = n; im.userData.small = SMALL.test(c.type); im.userData.fine = p.fine || null; im.matrixAutoUpdate = false; g.add(im); this.meshes.push(im);
      }
    }
    this.cells.clear(); scene.add(g);
  }

  // photograph a wrapping rank of trees, flat-lit, onto a transparent strip
  wall(renderer, kinds) {
    const w = 84, h = 36, small = lvl.lean ? 2 : 1, rt = new THREE.WebGLRenderTarget(2048 / small, 878 / small, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 / small, wrapS: THREE.RepeatWrapping, anisotropy: 8, colorSpace: THREE.SRGBColorSpace });
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, w, h, 0, 0, 200), made = []; cam.position.z = 100;
    sc.add(new THREE.HemisphereLight(0xffffff, 0x60584c, 2.6)); const col = new THREE.Color();
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 5; i++) r();
    const put = (T, x, z, k, ry, sh) => { this._e.set(0, ry, 0); this._m.compose(this._p.set(x, -0.3, z), this._q.setFromEuler(this._e), this._s.set(k, k, k)); for (const p of T.parts) { const im = new THREE.InstancedMesh(p.geo, p.mat, 1); im.setMatrixAt(0, this._m); im.setColorAt(0, col.setScalar(p.tint ? sh : 1)); im.frustumCulled = false; sc.add(im); made.push(im); } };
    for (let i = 0; i < 34; i++) { const u = (i + r() * 0.8) / 34 * w, T = this.types[kinds[Math.floor(r() * kinds.length)]], k = 0.75 + r() * 0.4, ry = r() * 6, sh = 0.55 + r() * 0.5, z = -r() * 40; for (const q of [-w, 0, w]) if (u + q > -14 && u + q < w + 14) put(T, u + q, z, k, ry, sh); }
    for (let i = 0; i < 46; i++) { const u = r() * w, k = 1.6 + r() * 1.8, z = 2 + r() * 8, sh = 0.4 + r() * 0.4; for (const q of [-w, 0, w]) if (u + q > -6 && u + q < w + 6) put(this.types[kinds[0][0] === 'c' ? 'bushD' : 'bushL'], u + q, z, k, r() * 6, sh); }
    const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setClearColor(0x2a2a1c, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
    made.forEach((m) => m.dispose()); dry(renderer, rt); const t = rt.texture; const d0 = t.dispose.bind(t); t.dispose = () => { d0(); rt.dispose(); };
    return { texture: t, w, h };
  }

  // small plants end sooner and stand thinner at a low detail. Nothing you can
  // ride into is ever left out: trees, cactuses and bushes only lose their twigs
  update(cam) {
    const px = lvl.kit / lens.k; for (const m of this.meshes) { const b = m.boundingSphere, u = m.userData, d = b.center.distanceTo(cam) - b.radius; if (!(m.visible = d < u.range * (u.small ? lvl.grow : Math.max(lvl.grow, 0.62)))) continue; if (u.small) m.count = Math.ceil(u.n * lvl.thick); if (u.fine) m.geometry = u.fine[limbs(Math.max(d, 1) * px)]; }
  }
  dispose() { for (const d of this.disp) d.dispose(); for (const m of this.meshes) m.dispose(); }
}
