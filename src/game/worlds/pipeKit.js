import * as THREE from 'three';
import { S, COL, hex } from '../kit.js';
import { shared, grunge, lam } from '../materials.js';
import { sheet } from './sporeKit.js';
import { Lay, rng, pick, R, clamp, lerp, tint, mix, ss, paint, steel, glow } from './ditchLib.js';
import { RAD, UP, SKIN, plan } from './pipeLand.js';

// ---------------------------------------------------------------------------
// The parts the main is made of: cast rings, flanges, bolts, shells, valves,
// wheels, gauges, ladders, tanks. And the light inside: under a roof the sun is
// switched off in the materials themselves and what comes in through hatches,
// doors and mouths is worked out once, corner by corner, while building.
// ---------------------------------------------------------------------------
export { S, COL, hex, sheet, Lay, rng, pick, R, clamp, lerp, tint, mix, ss, paint, glow, RAD, UP, SKIN, plan, THREE };
export const TAU = Math.PI * 2, D2 = Math.PI / 180, Q = Math.PI / 2;
export const HUES = { iron: hex(0x8f897d), cast: hex(0x7b766c), coat: hex(0xb3ab98), oil: hex(0x25231f), amber: hex(0xb0772f), milk: hex(0xbdb4a0), blue: hex(0x4b646e), red: hex(0x8e2f1f), warn: hex(0xc08f22), pale: hex(0xa8a494), concI: hex(0x89847a), resin: hex(0x2a2823) };
export const RST = { col: COL.rust, surf: S.rust }, STL = { col: hex(0x6b6a64), surf: S.steel }, CON = { col: COL.conc, surf: S.conc }, YEL = { col: HUES.warn, surf: S.paint }, GRT = { col: hex(0x4a4a47), surf: S.steel };
const h2 = (a, b = 0) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
export const noise = (x, y = 0) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); };

// ---- light under a roof ---------------------------------------------------------
export class Light {
  constructor({ base = 0.012, lamp = 0 } = {}) { this.src = []; this.base = base; this.lamp0 = lamp; }
  // an opening: where, which way it lets light in, how large, how bright
  day(p, d, A, e, reach = 130) { this.src.push([p[0], p[1], p[2], d[0], d[1], d[2], A, e, reach * reach, 0]); return this; }
  lamp(p, e, reach = 34) { this.src.push([p[0], p[1], p[2], 0, 0, 0, 1, e, reach * reach, 1]); return this; }
  at(x, y, z, nx, ny, nz) {
    let day = this.base, lamp = this.lamp0;
    for (const q of this.src) {
      const dx = q[0] - x, dy = q[1] - y, dz = q[2] - z, r2 = dx * dx + dy * dy + dz * dz; if (r2 > q[8]) continue;
      const r = Math.sqrt(r2) || 1, cn = Math.max(0, (dx * nx + dy * ny + dz * nz) / r), k = q[6] / (Math.PI * r2 + q[6]) * q[7] * (1 - r2 / q[8]);
      if (q[9]) { lamp += k * (cn * 0.92 + 0.08); continue; } const cd = -(dx * q[3] + dy * q[4] + dz * q[5]) / r; if (cd <= 0) continue; day += k * cd * (cn * 0.9 + 0.1);
    }
    return [day, lamp];
  }
}
// Nothing of the sun in here, but close to a mouth or a door (uMth: where, how far in)
export function dark(m, mth, amb = 0.3) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => {
    was.call(m, sh, r); sh.uniforms.uMth = mth;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uMth[12]; varying float vSunK;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n{ vec3 wp=(modelMatrix*vec4(transformed,1.0)).xyz; vSunK=0.0; for(int i=0;i<12;i++) vSunK=max(vSunK,1.0-smoothstep(uMth[i].w*0.25,uMth[i].w,distance(wp,uMth[i].xyz))); }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSunK;')
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=vSunK;'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n{ float ik=mix(${amb.toFixed(2)},1.0,vSunK); reflectedLight.indirectDiffuse*=ik; reflectedLight.indirectSpecular*=ik; }`)
      .replace('totalEmissiveRadiance+=vColor.rgb*vSurf.w;', 'totalEmissiveRadiance+=vSurf.w>2.5?vColor.rgb*vSurf.w:diffuseColor.rgb*(vec3(0.90,0.97,1.04)*vSurf.w+vec3(1.25,0.80,0.40)*vSurf.y);')
      .replace('metalnessFactor=vSurf.y;', 'metalnessFactor=0.12;');
  };
  m.customProgramCacheKey = () => 'dark|' + amb + key; return m;
}
const INSIDE = new Set(['kin', 'bore', 'stenIn', 'paintIn']);
// everything drawn by fn is inside: kit parts go to their own dark material, and the light is baked onto what was added
export function indoors(z, light, fn) {
  const K = z.k, own = K.buf, from = new Map(); for (const [k, b] of K.chunks) if (INSIDE.has(b.mat)) from.set(k, b.pos.n);
  if (!K._Buf) { const n = K.chunks.size, b = own.call(K, 'kit'); K._Buf = b.pos.constructor; if (K.chunks.size > n) K.chunks.delete(`${K.key}|kit`); }
  K.buf = function (mat) { if (mat !== 'kit') return own.call(this, mat); const k = `${this.key}|kin`; let b = this.chunks.get(k); if (!b) { const B = K._Buf; b = { mat: 'kin', pos: new B(), nor: new B(), col: new B(), uv: null, surf: new B() }; this.chunks.set(k, b); } return b; };
  try { fn(); } finally { delete K.buf; }
  for (const [k, b] of K.chunks) { if (!INSIDE.has(b.mat)) continue; const p = b.pos.a, n = b.nor.a, s = b.surf.a; for (let i = (from.get(k) || 0) / 3, e = b.pos.n / 3; i < e; i++) { const o = i * 3, w = i * 4 + 3, [day, lamp] = light.at(p[o], p[o + 1], p[o + 2], n[o], n[o + 1], n[o + 2]); if (s[w] < 2.5) s[w] = Math.min(2.4, day); s[w - 2] = lamp; } }
}
// the road and its paint under the same roofs: [u from, u to, light, how much sun is left]
export function shadeRoad(z, l, list) {
  const mesh = z.scene.children.filter((o) => o.isMesh && o.material.aoMap && o.material.normalMap && o.geometry.attributes.uv && o.layers.mask === 3), mats = new Set();
  for (const o of mesh) {
    const g = o.geometry, p = g.attributes.position, uv = g.attributes.uv, B = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const s = uv.getY(i) * 40, u = l.rev ? l.L - s : s; let k = 1, a = 0, b = 0; for (const [u0, u1, lt, sun = 0, soft = 26] of list) { if (u < u0 || u > u1) continue; const q = ss(u0, u0 + soft, u) * ss(u1, u1 - soft, u); [a, b] = lt.at(p.getX(i), p.getY(i), p.getZ(i), 0, 1, 0); k = lerp(1, sun, q); a *= q; b *= q; } B[i * 3] = k; B[i * 3 + 1] = a; B[i * 3 + 2] = b; }
    g.setAttribute('aBake', new THREE.BufferAttribute(B, 3)); mats.add(o.material);
  }
  for (const m of mats) {
    const was = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => {
      was.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBake; varying vec3 vBake;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vBake=aBake;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBake;').replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=vBake.x;'))
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float ik=mix(0.3,1.0,vBake.x); reflectedLight.indirectDiffuse*=ik; reflectedLight.indirectSpecular*=ik; }').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*(vec3(0.90,0.97,1.04)*vBake.y+vec3(1.25,0.80,0.40)*vBake.z);');
    }; const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => 'baked' + key; m.needsUpdate = true;
  }
}

// ---- surfaces -------------------------------------------------------------------
// two rings of cast segments, 12 m round the bore by 12 m along it: pans with ribs between them, bolts along every joint, and the scour of what ran through
function castPaint(g, W, H, r) {
  const M = W / 12; g.fillStyle = '#bdb9af'; g.fillRect(0, 0, W, H);
  const soft = (x, y, a, c, sx = 1, sy = 1) => { for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { const X = x + ox, Y = y + oy; if (X < -a * sx || X > W + a * sx || Y < -a * sy || Y > H + a * sy) continue; g.save(); g.translate(X, Y); g.scale(sx, sy); const q = g.createRadialGradient(0, 0, 0, 0, 0, a); q.addColorStop(0, c); q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(-a, -a, a * 2, a * 2); g.restore(); } };
  for (let ring = 0; ring < 2; ring++) for (let c = 0; c < 6; c++) for (let q = 0; q < 2; q++) { // the pans
    const x = c * 2 * M + 0.16 * M, y = ring * H / 2 + (0.42 + q * 2.66) * M, w = 1.68 * M, h = 2.5 * M, t = 0.13 * M; g.fillStyle = `rgba(${r() < 0.5 ? '40,36,30' : '235,228,212'},${0.05 + r() * 0.1})`; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(24,20,16,.55)'; g.fillRect(x, y, w, t); g.fillRect(x, y, t, h); g.fillStyle = 'rgba(255,250,236,.30)'; g.fillRect(x, y + h - t, w, t); g.fillRect(x + w - t, y, t, h); g.fillStyle = 'rgba(30,26,22,.16)'; g.fillRect(x + t, y + t, w - t * 2, h - t * 2);
  }
  for (let ring = 0; ring < 2; ring++) { // joints between segments, staggered from ring to ring, and their bolts
    for (const k of [0, 1]) { const x = (k * 6 + ring * 2) * M; g.fillStyle = 'rgba(12,10,8,.85)'; g.fillRect(x - 3, ring * H / 2, 6, H / 2); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const by = ring * H / 2 + (0.5 + i * 0.63) * M, bx = x + s * 0.085 * M * 1.6; g.fillStyle = 'rgba(15,12,10,.9)'; g.beginPath(); g.arc(bx + 2, by + 2, 8, 0, 7); g.fill(); g.fillStyle = r() < 0.12 ? '#1a1612' : '#cfc9ba'; g.beginPath(); g.arc(bx, by, 6, 0, 7); g.fill(); if (r() < 0.4) soft(bx, by, 26 + r() * 30, `rgba(120,58,22,${0.25 + r() * 0.3})`); } }
    g.fillStyle = 'rgba(10,8,6,.9)'; g.fillRect(0, ring * H / 2 - 4, W, 8);
  }
  for (let i = 0; i < 190; i++) { const dk = r() < 0.55; soft(r() * W, r() * H, 12 + r() * 60, dk ? `rgba(38,30,22,${0.08 + r() * 0.2})` : `rgba(206,170,120,${0.05 + r() * 0.12})`, 1, 1 + r() * 2.5); }
  for (let i = 0; i < 420; i++) { const x = r() * W, l = r() < 0.4 ? H : 60 + r() * 400, y = l === H ? 0 : r() * H; g.fillStyle = r() < 0.5 ? `rgba(250,240,220,${0.04 + r() * 0.13})` : `rgba(26,20,14,${0.05 + r() * 0.15})`; g.fillRect(x, y, 0.8 + r() * r() * 5, l); if (y + l > H) g.fillRect(x, y - H, 1, l); } // scour, along the flow
  for (let i = 0; i < 260; i++) { const a = 1 + r() * r() * 8; g.fillStyle = `rgba(${r() < 0.5 ? '96,48,20' : '20,16,12'},${0.3 + r() * 0.5})`; g.beginPath(); g.ellipse(r() * W, r() * H, a, a * (0.6 + r()), 0, 0, 7); g.fill(); }
}
function beadPaint(g, W, H, r) { // a square metre and a half of pellets
  g.fillStyle = '#8f8776'; g.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { const x = r() * W, y = r() * H, a = 5 + r() * 2.5, k = 0.78 + r() * 0.3, c = r() < 0.03 ? [190, 120, 50] : [232, 225, 206]; for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { const X = x + ox, Y = y + oy; if (X < -9 || X > W + 9 || Y < -9 || Y > H + 9) continue; g.fillStyle = 'rgba(60,52,40,.55)'; g.beginPath(); g.arc(X + 1.4, Y + 1.8, a, 0, 7); g.fill(); g.fillStyle = `rgb(${c.map((v) => v * k | 0)})`; g.beginPath(); g.arc(X, Y, a, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,250,.5)'; g.beginPath(); g.arc(X - a * 0.3, Y - a * 0.35, a * 0.3, 0, 7); g.fill(); } }
}
// clear once, amber now, and gone cloudy: the sun comes through it, and so do shadows (its normals point out, towards the light)
function amberMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tGrime = shared.grime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSurf; varying vec4 vSk; varying vec2 vMu;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vSk=aSurf; vMu=uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tGrime; varying vec4 vSk; varying vec2 vMu; float cl;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec4 a=texture2D(tGrime,vMu*0.043), b=texture2D(tGrime,vMu*vec2(0.11,0.012)+0.3), c=texture2D(tGrime,vMu*0.19+0.6); cl=clamp(smoothstep(0.28,0.85,a.a*0.55+b.a*0.35+a.r*0.3)+vSk.x,0.0,1.0);
        float face=abs(dot(normalize(vNormal),normalize(vViewPosition))); vec3 clear=vec3(0.44,0.165,0.026), milk=vec3(0.60,0.34,0.13); diffuseColor.rgb*=mix(clear,milk,cl)*(0.8+0.4*c.a); diffuseColor.rgb*=1.0-0.45*smoothstep(0.55,0.9,c.r)*c.a;
        diffuseColor.a=clamp(0.38+0.44*cl+0.30*(1.0-face)*(1.0-face)+vSk.y,0.0,0.97); }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);') // whichever side you look from
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vSk.w;');
  };
  m.customProgramCacheKey = () => 'amber'; return m;
}
export function ready(z) {
  const K = z.k; if (K.mats.bore) return; steel(z); K.mats.shell = K.mats.plate; z.mouths = { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -9e4, 0, 1)) }; z.nMouth = 0;
  const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), tex = (w, h, f, seed) => { const t = paint(w, h, f, { seed }); t.wrapT = THREE.RepeatWrapping; z.t.disposables.push(t); return t; };
  const cast = tex(1024, 1024, castPaint, 21); K.mats.bore = dark(grunge(std({ map: cast, bumpMap: cast, bumpScale: 1.6 }), { attr: true, amt: 0.75, dust: 0.25, bump: 0.02 }), z.mouths, 0.26); K.mats.kin = dark(grunge(std(), { attr: true, amt: 0.95, dust: 0.4, bump: 0.02 }), z.mouths, 0.26);
  const bead = tex(512, 512, beadPaint, 5); K.mats.pel = lam({ map: bead, bumpMap: bead, bumpScale: 1.2, vertexColors: true, roughness: 0.62 }, { amt: 0.35, rust: 0, dust: 0.12, bump: 0.01 });
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 2048; z.atlas = { cv, g: cv.getContext('2d'), x: 0, y: 0, slots: {}, r: rng(9) }; const at = new THREE.CanvasTexture(cv); at.colorSpace = THREE.SRGBColorSpace; at.anisotropy = 8; z.t.disposables.push(at); z.atlas.tex = at;
  const st = { map: at, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }; K.mats.sten = grunge(std(st), { attr: true, amt: 0.8, dust: 0.1, bump: 0.01 }); K.mats.stenIn = dark(grunge(std(st), { attr: true, amt: 0.8, dust: 0.1, bump: 0.01 }), z.mouths, 0.26);
  K.mats.paintIn = dark(grunge(std({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), { attr: true, amt: 1, dust: 0.3, bump: 0 }), z.mouths, 0.26); K.mats.amber = amberMat(); K.mats.ring = grunge(std({ map: cast, bumpMap: cast, bumpScale: 1.6 }), { attr: true, amt: 0.85, dust: 0.4, bump: 0.02 }); K.mats.cast = grunge(std(), { attr: true, amt: 0.95, dust: 0.62, bump: 0.02 });
}
export const mouth = (z, p, reach) => { z.mouths.value[z.nMouth++].set(p[0], p[1], p[2], reach); };

// ---- stencilled words and dials: one picture for all of them ----------------------
function slot(z, txt) {
  const A = z.atlas; if (A.slots[txt]) return A.slots[txt]; const g = A.g, H = 102, dial = txt.startsWith('@'); g.font = '900 86px Arial Narrow, Arial, sans-serif'; const w = dial ? H : Math.min(2040, Math.ceil(g.measureText(txt).width) + 14); if (A.x + w > 2046) { A.x = 0; A.y += 106; } if (A.y + 106 > 2048) console.warn('pipe: no room left for the words', txt); const x = A.x + 2, y = A.y + 2; A.x += w + 6;
  g.save(); g.beginPath(); g.rect(x, y, w, H); g.clip();
  if (dial) { const [, max, val] = txt.split('@'), c = H / 2; g.translate(x + c, y + c); g.fillStyle = '#e8e2d0'; g.beginPath(); g.arc(0, 0, c - 1, 0, 7); g.fill(); g.strokeStyle = '#1c1a17'; g.lineWidth = 3; for (let i = 0; i <= 20; i++) { const a = (-225 + i * 13.5) * D2, l = i % 5 ? 7 : 14; g.beginPath(); g.moveTo(Math.cos(a) * (c - 6), Math.sin(a) * (c - 6)); g.lineTo(Math.cos(a) * (c - 6 - l), Math.sin(a) * (c - 6 - l)); g.stroke(); } g.strokeStyle = '#a32a18'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, c - 9, -15 * D2, 45 * D2); g.stroke(); g.fillStyle = '#1c1a17'; g.textAlign = 'center'; g.font = '900 17px Arial'; g.fillText('BAR x' + max, 0, 34); const a = (-225 + 270 * +val) * D2; g.lineWidth = 5; g.strokeStyle = '#14110e'; g.beginPath(); g.moveTo(-Math.cos(a) * 12, -Math.sin(a) * 12); g.lineTo(Math.cos(a) * (c - 16), Math.sin(a) * (c - 16)); g.stroke(); g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); }
  else { g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(txt, x + 6, y + H / 2 + 5); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < w * 0.55; i++) { g.fillStyle = `rgba(0,0,0,${0.3 + A.r() * 0.7})`; g.beginPath(); g.ellipse(x + A.r() * w, y + A.r() * H, 0.6 + A.r() * A.r() * 7, 0.6 + A.r() * A.r() * 3, A.r() * 3, 0, 7); g.fill(); } }
  g.restore(); A.tex.needsUpdate = true; return (A.slots[txt] = { u0: x / 2048, u1: (x + w) / 2048, v1: 1 - y / 2048, v0: 1 - (y + H) / 2048, k: w / H });
}
// words of height h in the frame the kit draws in, facing +z, centred on x, standing on y; inn: under a roof
export function sten(z, txt, h, { x = 0, y = 0, z: zz = 0.02, ry = 0, rx = 0, rz = 0, col = HUES.milk, inn = false, max = 1e9 } = {}) {
  const no = /^(RING|CLEAR|SEG) (\d+)$/.exec(txt); if (no) return row(z, [no[1], '', ...no[2]], h, { x, y, z: zz, ry, rx, rz, col, inn }); // counted marks are put together out of single figures: there are too many of them for one picture
  const q = slot(z, txt), H = Math.min(h, max / q.k), w = H * q.k; z.k.at(x, y, zz, ry, () => sheet(z.k, 1, 1, (i, j) => [(i - 0.5) * w, j * H, 0], { mat: inn ? 'stenIn' : 'sten', col, surf: [0.8, 0, 0.1, 0], uv: (i, j) => [i ? q.u1 : q.u0, j ? q.v1 : q.v0], hard: true }), rx, rz); return w;
}

const row = (z, bits, h, { x, y, z: zz, ry, rx, rz, col, inn }) => { const gap = h * 0.2, w = bits.map((b) => (b ? slot(z, b).k * h * 0.92 : gap)), all = w.reduce((a, b) => a + b, 0); z.k.at(x, y, zz, ry, () => { let p = -all / 2; bits.forEach((b, i) => { if (b) sten(z, b, h, { x: p + w[i] / 2, z: 0, col, inn }); p += w[i]; }); }, rx, rz); return all; };

// ---- laying things along the road ---------------------------------------------------
const cuts = (l, u0, N, du) => { const out = []; let j0 = 0; const key = (j) => Math.floor(l.S(u0 + (j + 0.5) * du) / 110); for (let j = 1; j <= N; j++) if (j === N || key(j) !== key(j0)) { out.push([j0, j]); j0 = j; } return out; };
// a skin along the road: prof(u) -> n + 1 points [left, up, forward], from left to right over the top; it faces out, or in with flip
export function along(l, u0, u1, { step = 3, n, prof, mat = 'bore', col = HUES.iron, surf = [0.85, 0, 0.3, 0], uv = null, flip = false, skip = null, hard = false }) {
  const K = l.K, N = Math.max(1, Math.round((u1 - u0) / step)), du = (u1 - u0) / N;
  for (const [j0, j1] of cuts(l, u0, N, du)) {
    K.stretch(l.S(u0 + (j0 + 0.5) * du)); const F = []; for (let j = j0; j <= j1; j++) { const u = u0 + j * du; F.push([l.m(u), u, prof(u)]); }
    sheet(K, n, j1 - j0, (i, j) => { const [m, , p] = F[j], q = p[i], f = q[2] || 0; return [m.x + m.lx * q[0] + m.fx * f, m.y + q[1], m.z + m.lz * q[0] + m.fz * f]; }, { mat, flip, hard, surf, skip: skip && ((i, j) => skip(i, j0 + j, F[j][1])), col: typeof col === 'function' ? (i, j) => col(i, F[j][1], F[j][2][i]) : col, uv: uv ? (i, j) => uv(i, F[j][1], F[j][2][i]) : (i, j) => [i * 0.2, F[j][1] / 12] });
  }
}
// a moulding with flat faces: prof(u) -> points from left to right over the top
export function moulding(l, u0, u1, prof, { step = 6, mat = 'kit', col = COL.conc, surf = S.conc, close = false, ao = 1, cap = false } = {}) {
  const K = l.K, N = Math.max(1, Math.round((u1 - u0) / step)), du = (u1 - u0) / N, P = (u) => { const m = l.m(u); return prof(u).map((q) => [m.x + m.lx * q[0], m.y + q[1], m.z + m.lz * q[0]]); }; let a = P(u0), t = K.tile[mat] || 1;
  for (let j = 0; j < N; j++) { const u = u0 + j * du, b = P(u + du), n = a.length; K.stretch(l.S(u + du / 2)); let w = 0; const c = typeof col === 'function' ? col(j, u) : col; for (let i = 0; i < (close ? n : n - 1); i++) { const k = (i + 1) % n, d = Math.hypot(a[k][0] - a[i][0], a[k][1] - a[i][1], a[k][2] - a[i][2]); K.quad(mat, a[i], a[k], b[k], b[i], c, surf, [[w / t, u / t], [(w + d) / t, u / t], [(w + d) / t, (u + du) / t], [w / t, (u + du) / t]], ao, ao); w += d; }
    if (cap && a.length === 4) { if (!j) K.quad(mat, a[3], a[2], a[1], a[0], c, surf); if (j === N - 1) K.quad(mat, b[0], b[1], b[2], b[3], c, surf); } a = b; }
}
// a member that follows the road, in straight lengths
export function run(l, u0, u1, lat, up, t, { step = 6, round = 0, t2 = t, ...o } = {}) { const K = l.K, N = Math.max(1, Math.round((u1 - u0) / step)), f = (v, u) => (typeof v === 'function' ? v(u) : v), P = (u) => l.at(u, f(lat, u), f(up, u)); let a = P(u0); for (let j = 1; j <= N; j++) { const u = u0 + (u1 - u0) * j / N, b = P(u); K.stretch(l.S(u - (u1 - u0) / N / 2)); K.beam(a, b, t, { round, t2, ...o }); a = b; } }
// draw at a point of the bore's wall: z looks to the axis, y goes up the wall, x along it. a: degrees from the bottom, + to the left
export function onWall(l, u, a, r, fn) {
  const K = l.K, m = l.m(u), s = Math.sin(a * D2), c = Math.cos(a * D2), g = a < 0 ? -1 : 1; K.stretch(l.S(u)); const L = [m.lx, 0, m.lz], z = [-s * L[0], c, -s * L[2]], y = [g * c * L[0], g * s, g * c * L[2]], x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]], o = [m.x + L[0] * s * r, m.y + UP - c * r, m.z + L[2] * s * r];
  K.stack.push(K.M.clone()); K.M.set(x[0], y[0], z[0], o[0], x[1], y[1], z[1], o[1], x[2], y[2], z[2], o[2], 0, 0, 0, 1); fn(K); K.M.copy(K.stack.pop());
}
export const arc = (a, r = RAD) => [r * Math.sin(a * D2), UP - r * Math.cos(a * D2)];
// a flange inside the bore: a raised ring you see the edge of
export function flange(l, u, { a0 = 50, a1 = 310, n = 32, r0 = RAD + 0.05, r1 = RAD - 0.34, w = 0.24, mat = 'bore', col = HUES.cast, surf = [0.8, 0, 0.45, 0], skip = null } = {}) {
  const K = l.K, m = l.m(u); K.stretch(l.S(u)); const rows = [[-w, r0], [-w, r1], [w, r1], [w, r0]], out = r1 > r0;
  sheet(K, n, 3, (i, j) => { const a = (a0 + (a1 - a0) * i / n) * D2, [f, r] = rows[j], s = Math.sin(a) * r, y = UP - Math.cos(a) * r; return [m.x + m.lx * s + m.fx * f, m.y + y, m.z + m.lz * s + m.fz * f]; }, { mat, col: typeof col === 'function' ? (i) => col(i) : col, surf, hard: true, flip: !out, skip: skip && ((i) => skip(i)), uv: (i, j) => [i * 0.15, j * 0.02] });
}
// bolt heads round a flange's face, a: degrees, looking along the road
export function boltsOn(l, u, list, r, { s = 0.13, d = 0.12, both = true, w = 0.24, ...o } = {}) { const K = l.K, m = l.m(u); K.stretch(l.S(u)); K.at(m.x, m.y, m.z, Math.atan2(m.fx, m.fz), () => { for (const a of list) { const x = Math.sin(a * D2) * r, y = UP - Math.cos(a * D2) * r; for (const q of both ? [1, -1] : [1]) K.box('kit', s, s, d, { x, y: y - s / 2, z: q * (w + d / 2), rz: a * 0.02, col: HUES.cast, surf: S.rust, ao: 1, ...o }); } }); }

// ---- hardware, each at the origin it stands or hangs on --------------------------------
// a handwheel, flat in x/y with its spindle along z
export function wheel(K, rad, { n = 32, sp = 6, t = rad * 0.075, col = HUES.red, surf = S.paint, dish = rad * 0.22 } = {}) {
  let p = null; for (let i = 0; i <= n; i++) { const a = i / n * TAU, q = [Math.cos(a) * rad, Math.sin(a) * rad, 0]; if (p) K.beam(p, q, t * 2, { round: 8, col, surf }); p = q; }
  for (let i = 0; i < sp; i++) { const a = (i + 0.25) / sp * TAU, c = Math.cos(a), s = Math.sin(a); K.beam([c * rad * 0.13, s * rad * 0.13, -dish], [c * rad * 0.97, s * rad * 0.97, 0], t * 1.7, { t2: t * 1.1, col, surf }); }
  K.lathe('kit', [[rad * 0.17, 0], [rad * 0.17, rad * 0.13], [rad * 0.12, rad * 0.16]], 16, { z: -dish - rad * 0.07, rx: Q, col, surf }); K.cyl('kit', rad * 0.055, rad * 0.055, rad * 0.5, 10, { z: -dish - rad * 0.4, rx: Q, ...STL }); K.lathe('kit', [[rad * 0.085, 0], [rad * 0.085, rad * 0.06]], 6, { z: -dish + rad * 0.09, rx: Q, ...RST });
}
export function gauge(z, rad, max, val, o = {}) { const K = z.k; K.at(o.x || 0, o.y || 0, o.z || 0, o.ry || 0, () => { K.lathe('kit', [[rad * 1.12, 0], [rad * 1.12, rad * 0.3], [rad * 1.0, rad * 0.32]], 20, { rx: Q, z: -rad * 0.32, ...STL }); K.cyl('kit', rad * 0.12, rad * 0.12, rad, 8, { y: -rad * 1.9, z: -rad * 0.2, ...RST }); sten(z, `@${max}@${val}`, rad * 2, { y: -rad, z: 0.03, col: [0.9, 0.88, 0.82], inn: o.inn }); }); }
export function ladder(K, h, { w = 0.5, cage = 0, col = HUES.warn } = {}) { const o = { col, surf: S.paint }; for (const s of [-1, 1]) K.beam([s * w / 2, 0, 0], [s * w / 2, h, 0], 0.07, o); for (let y = 0.3; y < h; y += 0.32) K.beam([-w / 2, y, 0], [w / 2, y, 0], 0.04, o); if (cage) for (let y = cage; y < h; y += 1.1) { let p = null; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI, q = [Math.cos(a) * 0.42, y, Math.sin(a) * 0.7]; if (p) K.beam(p, q, 0.05, o); p = q; } } }
// a lamp behind a grille; on: how much it still gives
export function bulkhead(K, on = 1) { K.box('kit', 0.34, 0.5, 0.16, { z: 0.08, col: HUES.cast, surf: S.rust, ao: 1 }); K.box('kit', 0.22, 0.36, 0.12, { y: 0.07, z: 0.18, col: on ? hex(0xffc885) : hex(0x3a362e), surf: on ? [0.5, 0, 0, 9 * on] : S.glass, ao: 1 }); for (const x of [-0.1, 0, 0.1]) K.beam([x, 0.03, 0.26], [x, 0.47, 0.26], 0.025, STL); }
// handrail on stanchions: along x
export function railing(K, len, { h = 1.1, step = 2, col = HUES.warn } = {}) { const o = { col, surf: S.paint }, n = Math.max(1, Math.round(len / step)); for (let i = 0; i <= n; i++) K.beam([-len / 2 + len * i / n, 0, 0], [-len / 2 + len * i / n, h, 0], 0.07, o); for (const y of [h, h * 0.55]) K.beam([-len / 2, y, 0], [len / 2, y, 0], 0.06, o); }
// Pipe through points, in straight lengths with mitred corners, flanges where lengths meet
export function line(K, pts, r, { n = 14, col = COL.rust, surf = S.rust, fl = 6, mat = 'kit', ends = true } = {}) {
  const V = pts.map((p) => new THREE.Vector3(...p)), dir = (i) => V[i + 1].clone().sub(V[i]).normalize(), rings = V.map((v, i) => { const a = dir(Math.max(0, i - 1)), b = dir(Math.min(V.length - 2, i)), t = a.clone().add(b).normalize(), ref = Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), x = ref.clone().cross(t).normalize(), y = t.clone().cross(x), k = 1 / Math.max(0.5, a.dot(t)); return Array.from({ length: n + 1 }, (_, j) => { const q = j / n * TAU, c = Math.cos(q) * r, s = Math.sin(q) * r * (Math.abs(t.y) > 0.9 ? 1 : k); return { p: [v.x + x.x * c + y.x * s, v.y + x.y * c + y.y * s, v.z + x.z * c + y.z * s], n: [(x.x * c + y.x * s) / r, (x.y * c + y.y * s) / r, (x.z * c + y.z * s) / r] }; }); });
  const b = K.buf(mat), T = K.tile[mat] || 1; let w = 0; for (let i = 1; i < V.length; i++) { const A = rings[i - 1], B = rings[i], L = V[i].distanceTo(V[i - 1]); for (let j = 0; j < n; j++) { const U = [[j / n * TAU * r / T, w / T], [(j + 1) / n * TAU * r / T, w / T], [(j + 1) / n * TAU * r / T, (w + L) / T], [j / n * TAU * r / T, (w + L) / T]]; K.triN(b, [A[j].p, A[j + 1].p, B[j + 1].p], [A[j].n, A[j + 1].n, B[j + 1].n], col, surf, [U[0], U[1], U[2]]); K.triN(b, [A[j].p, B[j + 1].p, B[j].p], [A[j].n, B[j + 1].n, B[j].n], col, surf, [U[0], U[2], U[3]]); } w += L;
    if (fl) { const d = dir(i - 1), m = Math.floor(L / fl); for (let q = ends ? 0 : 1; q <= (ends ? m : m - 1); q++) { const c = V[i - 1].clone().addScaledVector(d, m ? q * L / m : 0), h = Math.min(0.3, r * 0.3); K.beam([c.x - d.x * h / 2, c.y - d.y * h / 2, c.z - d.z * h / 2], [c.x + d.x * h / 2, c.y + d.y * h / 2, c.z + d.z * h / 2], r * 2.5, { round: n, col: tint(col, 0.8), surf }); } } }
}
// a gate valve on a line that runs along x at height 0: body, yoke, wheel
export function gate(K, r, { col = HUES.blue, wh = HUES.red, up = true } = {}) { K.lathe('kit', [[r * 1.7, 0], [r * 1.7, r * 0.3], [r * 1.25, r * 0.4], [r * 1.25, r * 1.8], [r * 1.7, r * 1.9], [r * 1.7, r * 2.2]], 14, { x: -r * 1.1, rz: -Q, col, surf: S.paint }); K.lathe('kit', [[r * 1.15, 0], [r * 1.1, r * 1.6], [r * 1.5, r * 1.65], [r * 1.5, r * 1.95], [r * 0.7, r * 2.1], [r * 0.4, r * 2.8]], 12, { col, surf: S.paint }); K.cyl('kit', r * 0.14, r * 0.14, r * 2.2, 8, { y: r * 2.6, ...STL }); if (up) K.at(0, r * 3.9, 0, 0, () => wheel(K, r * 1.3, { n: 18, sp: 4, col: wh }), -Q); }

// the main from outside, between two world points: plated shell, ring flanges, a stripe worn off its shoulder
export function trunk(z, A, B, { rad = RAD + SKIN, n = 30, ring = 12, col = HUES.coat, a0 = 0, a1 = TAU, inner = false, ends = true, bolts = false } = {}) {
  const K = z.k, dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], L = Math.hypot(dx, dy, dz), ry = Math.atan2(dx, dz), rx = -Math.asin(dy / L); K.at(A[0], A[1], A[2], ry, () => {
    const m = Math.max(1, Math.round(L / 8)); sheet(K, n, m, (i, j) => { const a = a0 + (a1 - a0) * i / n; return [Math.cos(a) * rad, Math.sin(a) * rad, j / m * L]; }, { mat: 'shell', col: (i) => tint(col, 0.62 + 0.4 * clamp(0.5 + Math.sin(a0 + (a1 - a0) * i / n) * 0.8)), uv: (i, j) => [(a0 + (a1 - a0) * i / n) * rad / 24, j / m * L / 24], flip: false });
    if (inner) sheet(K, n, m, (i, j) => { const a = a0 + (a1 - a0) * i / n; return [Math.cos(a) * (rad - SKIN), Math.sin(a) * (rad - SKIN), j / m * L]; }, { mat: 'shell', col: tint(HUES.cast, 0.75), uv: (i, j) => [i * 0.12, j / m * L / 24], flip: true });
    const nr = Math.max(1, Math.round(L / ring)); for (let k = ends ? 0 : 1; k <= (ends ? nr : nr - 1); k++) { const zz = k * L / nr, w = 0.34, r1 = rad + 0.42, rows = [[-w, rad], [-w, r1], [w, r1], [w, rad]]; sheet(K, n, 3, (i, j) => { const a = a0 + (a1 - a0) * i / n, [f, r] = rows[j]; return [Math.cos(a) * r, Math.sin(a) * r, zz + f]; }, { mat: 'shell', col: tint(col, 0.55), hard: true, uv: (i, j) => [i * 0.1, j * 0.02] }); if (bolts) for (let q = 0; q < n * 2; q++) { const a = a0 + (a1 - a0) * (q + 0.5) / (n * 2); if (Math.sin(a) < -0.55) continue; K.box('kit', 0.24, 0.24, 1.0, { x: Math.cos(a) * (rad + 0.22), y: Math.sin(a) * (rad + 0.22) - 0.12, z: zz, ...RST, ao: 1 }); } }
  }, rx);
}
// a concrete saddle under it: the axis is at the origin, y down to the ground g
export function saddle(K, g, { rad = RAD + SKIN, w = 3.2, half = 11.5, col = COL.conc } = {}) { const top = -rad * Math.cos(half / rad) - 0.1, n = 10, P = Array.from({ length: n + 1 }, (_, i) => { const x = -half + 2 * half * i / n; return [x, -Math.sqrt(Math.max(1, (rad + 0.12) ** 2 - x * x))]; }); void top; for (const q of [1, -1]) for (let i = 0; i < n; i++) { const [a, b] = [P[i], P[i + 1]], F = [[a[0], g, q * w / 2], [b[0], g, q * w / 2], [b[0], b[1], q * w / 2], [a[0], a[1], q * w / 2]]; if (q > 0) K.quad('kit', ...F, col, S.conc, null, 0.6, 1); else K.quad('kit', F[1], F[0], F[3], F[2], col, S.conc, null, 0.6, 1); }
  for (const q of [1, -1]) { const x = q * half, y = P[0][1], F = [[x, g, q * w / 2], [x, g, -q * w / 2], [x, y, -q * w / 2], [x, y, q * w / 2]]; K.quad('kit', ...F, col, S.conc, null, 0.6, 1); K.box('kit', 0.9, 0.5, w + 0.3, { x: q * (half - 0.45), y: y - 0.3, col: tint(col, 0.8) }); } K.box('kit', half * 2 + 3, 1.2, w + 2.4, { y: g - 0.8, col: tint(col, 0.85) }); }

// a storage tank: courses of plate, a wind girder, a stair that climbs round it, a roof, and its number
export function tank(z, rad, h, txt, { col = HUES.coat, face = 0, stair = 1, open = false, band = null } = {}) {
  const K = z.k, n = Math.max(28, Math.round(rad * 1.6)), prof = [[rad, 0], [rad, h]]; K.lathe('plate', prof, n, { col, cap: false }); K.lathe('kit', [[rad + 1.2, -0.6], [rad + 1.2, 0.35], [rad + 0.02, 0.4]], n, { ...CON, cap: false });
  for (const y of [h * 0.34, h * 0.67]) K.lathe('kit', [[rad, y], [rad + 0.16, y], [rad + 0.16, y + 0.16], [rad, y + 0.16]], n, { col: tint(col, 0.7), surf: S.rust, cap: false }); K.lathe('kit', [[rad, h - 1.3], [rad + 0.9, h - 1.25], [rad + 0.9, h - 1.1], [rad, h - 1.05]], n, { ...RST, cap: false });
  if (band) K.lathe('plate', [[rad + 0.03, h * 0.72], [rad + 0.03, h * 0.72 + 1.6]], n, { col: band, cap: false });
  if (open) K.lathe('kit', [[rad - 0.1, h - 3.4], [0.1, h - 3.0]], n, { ...RST, cap: false }); else K.lathe('plate', [[rad + 0.2, h], [rad * 0.55, h + rad * 0.11], [0.1, h + rad * 0.17]], n, { col: tint(col, 0.85), cap: false });
  let p = null; const m = 34, a0 = face - 0.5 * stair, A = 1.9 * stair; for (let i = 0; i <= m; i++) { const t = i / m, a = a0 - A * t, c = Math.cos(a), s = Math.sin(a), q = [c * (rad + 0.65), t * h, s * (rad + 0.65)]; if (p) { K.beam(p, q, 0.95, { t2: 0.12, ...GRT }); if (i % 2) { K.beam([c * (rad + 1.1), t * h, s * (rad + 1.1)], [c * (rad + 1.1), t * h + 1.1, s * (rad + 1.1)], 0.06, YEL); } } p = q; }
  for (const y of [1.1]) { let b = null; for (let i = 0; i <= m; i += 2) { const t = i / m, a = a0 - A * t, q = [Math.cos(a) * (rad + 1.1), t * h + y, Math.sin(a) * (rad + 1.1)]; if (b) K.beam(b, q, 0.07, YEL); b = q; } } { let b = null; for (let i = 0; i <= n; i++) { const a = i / n * TAU, q = [Math.cos(a) * rad, h + 1.05, Math.sin(a) * rad]; if (b) { K.beam(b, q, 0.06, YEL); if (i % 2) K.beam([q[0], h, q[2]], q, 0.05, YEL); } b = q; } }
  for (const [da, y, r] of [[0.16, 1.5, 0.75], [-0.14, 1.2, 0.5]]) K.at(Math.cos(face + da) * rad, y, Math.sin(face + da) * rad, -(face + da) + Q, () => { K.cyl('kit', r, r, 2.0, 14, { rx: Q, ...RST }); K.cyl('kit', r * 1.5, r * 1.5, 0.3, 14, { rx: Q, z: 1.8, ...STL }); });
  if (txt) { const H = Math.min(h * 0.3, rad * 0.42), q = slot(z, txt), W = H * q.k, k = 8, y = h * 0.38, av = W / rad; sheet(K, k, 1, (i, j) => { const a = face + av * (0.5 - i / k); return [Math.cos(a) * (rad + 0.05), y + j * H, Math.sin(a) * (rad + 0.05)]; }, { mat: 'sten', col: tint(HUES.oil, 1.4), surf: [0.8, 0, 0.1, 0], uv: (i, j) => [lerp(q.u0, q.u1, i / k), j ? q.v1 : q.v0] }); }
}

// a crash barrier of old line pipe on posts, exactly where the wheels stop: every rail the track has, drawn where it is
export function guards(z, l) {
  const K = l.K, t = z.t, S0 = t.samples; for (const [a, b, sd] of t.rails) { const at = (i, up) => { const m = S0[i], w = (sd > 0 ? m.wallL : m.wallR) + 0.42; return [m.x + m.nx * w * sd, m.y + up, m.z + m.nz * w * sd]; }; let k = 0;
    for (let i = a; i < b; i += 2, k++) { const j = Math.min(b, i + 2), c = k % 6 < 3 ? HUES.milk : hex(0x7c2a1a); K.stretch(S0[i].s); for (const [y, r] of [[0.42, 0.3], [0.86, 0.3]]) K.beam(at(i, y), at(j, y), r, { round: 8, col: c, surf: S.paint }); const p = at(i, -0.5), m = S0[i]; K.beam(p, at(i, 1.02), 0.2, RST); K.beam([p[0] + m.nx * sd * 0.9, p[1] + 0.2, p[2] + m.nz * sd * 0.9], at(i, 0.8), 0.12, RST); if (k % 6 === 0) { const q = at(i, 1.02), g = i / 1; void g; K.at(q[0], q[1], q[2], m.angle, () => K.box('kit', 0.16, 0.12, 0.08, { col: hex(0xd07a18), surf: [0.3, 0, 0, 1.6], ao: 1 })); } } }
}
// the main over a list of corners: straight lengths, and at each corner an elbow made of three mitred pieces
export function mainline(z, pts, { turn = 34, saddles = 24, key = null, ground = null, gap = null, cheeks = false, ...o } = {}) {
  const V = pts.map((p) => new THREE.Vector3(...p)), out = [V[0]]; for (let i = 1; i < V.length - 1; i++) { const a = V[i - 1].clone().sub(V[i]), b = V[i + 1].clone().sub(V[i]), t = Math.min(turn, a.length() * 0.45, b.length() * 0.45); a.setLength(t); b.setLength(t); const P0 = V[i].clone().add(a), P1 = V[i].clone().add(b); for (let k = 0; k <= 3; k++) { const f = k / 3; out.push(P0.clone().multiplyScalar((1 - f) ** 2).addScaledVector(V[i], 2 * f * (1 - f)).addScaledVector(P1, f * f)); } } out.push(V[V.length - 1]);
  for (let i = 1; i < out.length; i++) { const A = out[i - 1], B = out[i], L = A.distanceTo(B), n = Math.max(1, Math.ceil(L / 96)); for (let k = 0; k < n; k++) { const a = A.clone().lerp(B, k / n), b = A.clone().lerp(B, (k + 1) / n), mid = a.clone().add(b).multiplyScalar(0.5), q = z.g.query(mid.x, mid.z); z.k.stretch(key ?? z.t.samples[q.i].s); trunk(z, a.toArray(), b.toArray(), { ring: Math.min(12, L / n), ...o }); }
    if (saddles && L > saddles) { const m = Math.floor(L / saddles), dx = B.x - A.x, dz = B.z - A.z; for (let k = 0; k < m; k++) { const c = A.clone().lerp(B, (k + 0.5) / m), g = (ground ? ground(c.x, c.z) : z.g.height(c.x, c.z)) - c.y; if (gap && gap(c)) continue; const q = z.g.query(c.x, c.z); z.k.stretch(z.t.samples[q.i].s); if (g < -RAD - SKIN + 5) z.k.at(c.x, c.y, c.z, Math.atan2(dx, dz), () => saddle(z.k, g - 0.5)); else if (cheeks && g < 2) z.k.at(c.x, c.y, c.z, Math.atan2(dx, dz), () => { const x = Math.sqrt(Math.max(1, (RAD + SKIN) ** 2 - g * g)); for (const e of [1, -1]) z.k.box('kit', 4.2, 4.6, 3.4, { x: e * (x + 1.4), y: g - 1, col: tint(COL.conc, 0.85), taper: 0.8 }); }); z.solid.push([c.x, c.z, 16]); z.solid0.push([c.x, c.z, 16]); } } }
  for (let i = 1; i < out.length - 1; i++) { const a = out[i].clone().sub(out[i - 1]).normalize(), b = out[i + 1].clone().sub(out[i]).normalize(), th = a.angleTo(b); if (th < 0.012) continue; const R0 = o.rad || RAD + SKIN, w = R0 * Math.sin(th / 2) + 0.5, d = a.add(b).normalize(), q = z.g.query(out[i].x, out[i].z); z.k.stretch(key ?? z.t.samples[q.i].s); z.k.at(out[i].x, out[i].y, out[i].z, Math.atan2(d.x, d.z), () => z.k.lathe('kit', [[R0 - 0.4, -w], [R0 + 0.4, -w], [R0 + 0.4, w], [R0 - 0.4, w]], 30, { rx: Q, col: tint(o.col || HUES.coat, 0.62), surf: S.rust, cap: false }), -Math.asin(d.y)); } // a sleeve over every mitre
  return out.map((v) => v.toArray());
}
