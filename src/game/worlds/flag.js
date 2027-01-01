import * as THREE from 'three';
import { S, COL, hex, Kit } from '../kit.js';
import { shared } from '../materials.js';
import { mulberry } from '../districts.js';
import { FACTION } from '../faction.js';
import { POWERS, drawMark } from '../powers.js';
import * as M from './sporeKit.js';
import { drawCap } from './cap.js';

// ---------------------------------------------------------------------------
// OUR TOWNS. Win every road into a town and the flag of THE UNDERGROWTH goes
// up in the yard, and mettacaps come up wherever people sit.
//
//   raiseFlag(T, C, opts)   T: the TownBuilder of a HubWorld (hub.T), C: its
//     entry in TOWNS (hub.def). Called by HubWorld at the end of its people
//     when it is made with { flag: true }. Finds its own places: nothing it
//     puts down touches a person, a machine, the loose part, a walker's beat
//     or the way to any of them. opts: { at: [x, z], table: false, k: 0..1 how
//     far it has come up }. Returns what is kept in hub.flag, or null.
//   growFlag(hub)           on a live HubWorld without a flag: the mast goes
//     up, the cloth unrolls, the mushrooms push out of the ground. Takes about
//     3.4 s, runs by itself, returns a promise that resolves when it is done
//     (at once if the flag is already up). The caller writes rpg.flags.
//   flagTexture()           the cloth, a new CanvasTexture with alpha (hoist on
//     the left, 3 wide to 2 high). The caller disposes it.
//   drawCap, capIcon        the mark alone, in 2D: import them from ./cap.js.
// ---------------------------------------------------------------------------
export { drawCap, capIcon } from './cap.js';

const W = 3.0, H = 2.0, TOP = 7.1, TAU = Math.PI * 2, Q = Math.PI / 2, D7 = Math.SQRT1_2, TANP = 0.607; // TANP: how steeply the lens looks down
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, R = (r, a, b) => a + (b - a) * r();
const OWN = { mothercap: { table: false } }; // she has a table

// ---- the cloth -------------------------------------------------------------------
export function flagTexture(power = null) { // power: one of the three in powers.js, in their own colour
  const w = 1024, h = 684, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), r = mulberry(77), P = POWERS[power], base = new THREE.Color(P ? P.color : FACTION.color), css = (k, a = 1) => { const q = base.clone().multiplyScalar(k); return `rgba(${Math.min(255, q.r ** (1 / 2.2) * 255) | 0},${Math.min(255, q.g ** (1 / 2.2) * 255) | 0},${Math.min(255, q.b ** (1 / 2.2) * 255) | 0},${a})`; };
  g.fillStyle = css(0.82); g.fillRect(0, 0, w, h);
  for (const [x, y, a, b, k] of [[0, 0, 0.34, 1, 0.98], [0.34, 0, 0.36, 0.62, 1.12], [0.34, 0.62, 0.36, 0.38, 1.0], [0.7, 0, 0.3, 1, 1.16]]) { g.fillStyle = css(k); g.fillRect(x * w, y * h, a * w, b * h); } // four old sheets, one flag
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, q = R(r, 40, 190), G = g.createRadialGradient(x, y, 0, x, y, q), dk = r() < 0.6; G.addColorStop(0, dk ? `rgba(70,40,14,${R(r, 0.05, 0.16)})` : `rgba(255,226,160,${R(r, 0.04, 0.12)})`); G.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = G; g.fillRect(x - q, y - q, q * 2, q * 2); }
  for (let i = 0; i < 9; i++) { const x = r() * w, y = r() * h * 0.5, l = R(r, 90, 330), G = g.createLinearGradient(0, y, 0, y + l); G.addColorStop(0, 'rgba(60,34,14,0)'); G.addColorStop(0.2, `rgba(60,34,14,${R(r, 0.08, 0.2)})`); G.addColorStop(1, 'rgba(60,34,14,0)'); g.fillStyle = G; g.fillRect(x, y, R(r, 6, 30), l); } // where it has rained on it
  // the mark, put on with a wide brush that was running dry
  const p = document.createElement('canvas'); p.width = w; p.height = h; const q = p.getContext('2d'); if (P) drawMark(q, power, w * 0.52, h * 0.5, h * 0.7, P.dark); else drawCap(q, w * 0.52, h * 0.5, h * 0.86, { color: `#${FACTION.dark.toString(16).padStart(6, '0')}`, detail: 2, wobble: 1, seed: 4 });
  q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 420; i++) { const x = r() * w, y = r() * h, l = R(r, 30, 170), a = R(r, -0.35, -0.05); q.strokeStyle = `rgba(0,0,0,${R(r, 0.08, 0.42)})`; q.lineWidth = R(r, 0.6, 2.4); q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + l * 0.5, y + l * a + R(r, -6, 6), x + l, y + l * a * 1.6); q.stroke(); }
  g.globalAlpha = 0.93; g.drawImage(p, 0, 0); g.globalAlpha = 1; for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(58,36,19,${R(r, 0.4, 0.8)})`; g.beginPath(); g.arc(w * 0.52 + R(r, -330, 330), h * 0.5 + R(r, -200, 290), R(r, 1.5, 6), 0, 7); g.fill(); }
  // weave, seams, two patches, the rope hem
  for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(40,24,10,${0.05 + 0.05 * r()})`; g.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(255,236,190,${0.02 + 0.045 * r()})`; g.fillRect(x, 0, 1, h); }
  const seam = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l; g.strokeStyle = 'rgba(50,30,12,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = 'rgba(240,214,160,.6)'; g.lineWidth = 2; for (let d = 6; d < l; d += 15) { const o = R(r, 3, 6); g.beginPath(); g.moveTo(x0 + ux * d - uy * o, y0 + uy * d + ux * o); g.lineTo(x0 + ux * (d + 5) + uy * o, y0 + uy * (d + 5) - ux * o); g.stroke(); } };
  seam(w * 0.34, 0, w * 0.34, h); seam(w * 0.7, 0, w * 0.7, h); seam(w * 0.34, h * 0.62, w * 0.7, h * 0.62);
  for (const [x, y, a, b, col] of [[0.82, 0.1, 0.09, 0.15, '#8a6a48'], [0.09, 0.7, 0.1, 0.13, '#a5713a']]) { g.fillStyle = col; g.fillRect(x * w, y * h, a * w, b * h); seam(x * w, y * h, (x + a) * w, y * h); seam((x + a) * w, y * h, (x + a) * w, (y + b) * h); seam((x + a) * w, (y + b) * h, x * w, (y + b) * h); seam(x * w, (y + b) * h, x * w, y * h); }
  g.fillStyle = '#7d6644'; g.fillRect(0, 0, 26, h); for (let y = 18; y < h; y += 72) { g.fillStyle = '#2a1c10'; g.beginPath(); g.arc(13, y, 7, 0, 7); g.fill(); }
  // frayed: bites out of the free edge and the foot, threads left hanging, a few holes
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; const edge = (t) => 26 + 26 * Math.sin(t * 9 + 1) * Math.sin(t * 23) + 15 * Math.sin(t * 61) + (t > 0.55 && t < 0.66 ? 95 * Math.sin((t - 0.55) / 0.11 * Math.PI) : 0) + (t > 0.84 ? 260 * (t - 0.84) : 0);
  g.beginPath(); g.moveTo(w, 0); for (let y = 0; y <= h; y += 4) g.lineTo(w - Math.max(3, edge(y / h)) - r() * 9, y); g.lineTo(w, h); g.fill(); g.beginPath(); g.moveTo(26, h); for (let x = 26; x <= w; x += 4) g.lineTo(x, h - Math.max(2, 9 + 9 * Math.sin(x * 0.021) * Math.sin(x * 0.007) + r() * 6)); g.lineTo(w, h); g.fill();
  for (const [x, y, a, b] of [[0.9, 0.44, 15, 24], [0.78, 0.86, 22, 12], [0.23, 0.13, 9, 13], [0.95, 0.24, 10, 18]]) { g.beginPath(); for (let i = 0; i < 14; i++) { const an = i / 14 * TAU, k = R(r, 0.7, 1.2); g.lineTo(x * w + Math.cos(an) * a * k, y * h + Math.sin(an) * b * k); } g.fill(); }
  g.globalCompositeOperation = 'destination-over'; for (let i = 0; i < 120; i++) { const t = r(), y = t * h, x = w - edge(t) - 4; g.strokeStyle = css(R(r, 0.5, 0.95)); g.lineWidth = R(r, 1, 2.6); g.beginPath(); g.moveTo(x - 6, y); g.quadraticCurveTo(x + 14, y + R(r, -4, 8), Math.min(w - 1, x + R(r, 14, 52)), y + R(r, -10, 26)); g.stroke(); }
  g.globalCompositeOperation = 'source-over'; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// heavy cloth: it hangs off the rope, fills when a gust comes and drops again.
// uU: how much of it is off the roll
const CLOTH = `uniform float uT, uU;
vec3 cloth(vec2 p){ float s=p.x, g=0.60+0.40*sin(uT*0.47)*sin(uT*0.21+1.7); float a=(0.05+0.27*s)*s*uU, ph=s*5.6-uT*2.7+p.y*0.9;
  vec3 q=vec3(${W.toFixed(2)}*s*(0.90+0.06*g),p.y*${H.toFixed(2)}-${W.toFixed(2)}*(0.06+0.20*(1.0-g))*s*s*uU-0.03*s*sin(ph),a*(sin(ph)+0.42*sin(ph*1.9+1.3+p.y*2.4)+0.16*sin(ph*4.3+p.y*5.0))*(0.45+0.55*g)+0.22*s*sin(uT*0.6)*uU);
  q.x-=0.05*(1.0-s)*pow(abs(sin(p.y*9.42)),2.0);
  if(uU<0.999){ float d=max(0.0,s-uU)*${W.toFixed(2)}, k=0.05+0.075*sqrt(max(0.0,1.0-uU)), th=d/k; vec3 e=vec3(${W.toFixed(2)}*min(s,uU)*0.93+k*sin(th),p.y*${H.toFixed(2)},k*(1.0-cos(th))+0.02); q=mix(q,e,s>uU?1.0:smoothstep(uU-0.3,uU,s)); }
  return q; }`;
function clothMat(tex, U, night) {
  const patch = (m) => { m.onBeforeCompile = (sh) => { sh.uniforms.uT = shared.time; sh.uniforms.uU = U.roll; sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${CLOTH}`).replace('#include <beginnormal_vertex>', 'vec3 cA=cloth(position.xy), cB=cloth(position.xy+vec2(0.02,0.0)), cC=cloth(position.xy+vec2(0.0,0.02)); vec3 objectNormal=normalize(cross(cB-cA,cC-cA));').replace('#include <begin_vertex>', 'vec3 transformed=cloth(position.xy);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #if NUM_DIR_LIGHTS > 0
        totalEmissiveRadiance+=diffuseColor.rgb*directionalLights[0].color*0.07*(0.4+max(0.0,-dot(normal,directionalLights[0].direction))); // sun through the weave
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.0,0.72,0.42)*${night ? '0.42' : '0.05'}; // the lamp under it, which is most of it by night
      #endif`); }; return m; };
  const m = patch(new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95 })), d = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5, side: THREE.DoubleSide })); m.customProgramCacheKey = () => `ourflag${night}`; d.customProgramCacheKey = () => 'ourflagD'; return [m, d];
}
// mushrooms that can be told to come up: one after another, outward from the mast
function sproutMat(U, depth) {
  const m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : M.mycoMat(), prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, x) => { prev?.call(m, sh, x); sh.uniforms.uUp = U.up; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWait; uniform float uUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n { float t=clamp((uUp-aWait)/0.24,0.0,1.0), b=1.0-pow(1.0-t,3.0), o=b+0.16*sin(b*3.14159)*(1.0-t); transformed*=vec3(mix(0.3,1.0,t)*step(0.001,t),o,mix(0.3,1.0,t)*step(0.001,t)); }'); };
  m.customProgramCacheKey = () => (depth ? 'sproutD' : 'sprout'); return m;
}

// ---- finding room -------------------------------------------------------------------
const inside = (c, x, z, pad) => { const dx = x - c.x, dz = z - c.z; return c.r ? dx * dx + dz * dz < (c.r + pad) ** 2 : Math.abs(dx * c.c - dz * c.s) < c.w + pad && Math.abs(dx * c.s + dz * c.c) < c.d + pad; };
const segD = (x, z, a, b) => { const ux = b[0] - a[0], uz = b[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1), 0, 1); return Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t); };
function survey(hub, C) { // who is where, and how one walks to them
  const P = hub.player, was = [P.x, P.z], B = hub.pm.group.position, goals = hub.npcs.map((n) => [n.x + Math.sin(n.face) * 1.3, n.z + Math.cos(n.face) * 1.3]); goals.push([B.x + 1, B.z + 0.4]); if (hub.loot) goals.push([hub.loot.x + 0.8, hub.loot.z + 0.8]); for (const { pm } of hub.sales) goals.push([pm.group.position.x + 0.8, pm.group.position.z + 0.8]);
  const ways = () => { hub.grid = null; [P.x, P.z] = C.spawn; hub.separate(P); const from = [P.x, P.z], out = goals.map((g) => [from, ...(hub.route(...g) || [])]); [P.x, P.z] = was; hub.grid = null; return out; }, ends = (w) => w.map((p, i) => { const e = p[p.length - 1]; return Math.hypot(e[0] - goals[i][0], e[1] - goals[i][1]) < 1.2; });
  const lines = ways(), ok0 = ends(lines), beats = hub.folk.filter((f) => f.path).map((f) => [[f.path[0], f.path[1]], [f.path[2], f.path[3]]]), stand = [...hub.folk.map((f) => [f.x, f.z]), [B.x, B.z], [P.x, P.z], C.spawn]; if (hub.loot) stand.push([hub.loot.x, hub.loot.z]); for (const { pm } of hub.sales) stand.push([pm.group.position.x, pm.group.position.z]);
  return {
    way: (x, z) => { let d = 9; for (const L of [...lines, ...beats]) for (let i = 1; i < L.length; i++) d = Math.min(d, segD(x, z, L[i - 1], L[i])); return d; },
    near: (x, z) => stand.reduce((m, p) => Math.min(m, Math.hypot(p[0] - x, p[1] - z)), 99), solid: (x, z, pad) => hub.colliders.some((c) => inside(c, x, z, pad)),
    still: () => ends(ways()).every((v, i) => v || !ok0[i]), // everybody can still be reached
  };
}

export function raiseFlag(T, C, opts = {}) {
  const hub = T.w; if (hub.flag) return hub.flag; const o = { ...OWN[hub.townId], ...opts }, r = mulberry(4021 + Math.round(Math.abs(C.fire[0] * 31 + C.fire[1] * 17))), V = survey(hub, C), kids = [], grp = new THREE.Group(), cut = hub.cut || ((m) => m);
  const U = { roll: { value: o.k ?? 1 }, up: { value: o.k === 0 ? 0 : 2 } }, ray = new THREE.Raycaster(), hits = (a, d, far) => { ray.set(a, d); ray.near = 0; ray.far = far; return ray.intersectObjects(T.K.group.children, false); }, lens = new THREE.Vector3(1, 0.86, 1).normalize();
  const tilted = (x, z) => [(x - z) * D7, (x + z) * D7]; // across the picture, and towards the lens

  // ---- the mast: free ground near the fire, the cloth square to the lens, nobody behind it
  const folk = hub.npcs.map((n) => tilted(n.x, n.z)), sp = tilted(...C.spawn), fr = tilted(...C.fire), spots = [];
  const test = (x, z, side) => { const [a, b] = tilted(x, z), df = Math.hypot(x - C.fire[0], z - C.fire[1]); let hide = 0; for (const [n, m] of folk) { const u = (n - a) * side; if (u > -0.6 && u < W + 0.6 && b - m > (TOP - H - 1.8) / TANP - 1 && b - m < TOP / TANP) hide++; if (Math.abs(n - a) < 0.8 && b > m) hide += 0.4; } if (Math.abs(fr[0] - a) < 1.1 && b > fr[1]) hide += 0.4; return Math.abs(df - 5) * 0.5 + hide * 5 + Math.max(0, b - sp[1] + 1) * 0.35 + Math.max(0, sp[1] - b - 7.2) * 2 + Math.abs(a - fr[0]) * 0.12 + Math.max(0, Math.abs(a + side * W * 0.5 - sp[0]) - 8) * 0.5 + (df < 2.6 ? 4 : 0); };
  if (o.at) spots.push([0, ...o.at, o.side || 1]); else for (let x = -14; x <= 14; x += 0.6) for (let z = -14; z <= 14; z += 0.6) if (hub.walkable(x, z) && hub.onRoad(x, z, 0.5) <= 0 && !V.solid(x, z, 0.55) && V.way(x, z) > 0.95 && V.near(x, z) > 1.7) for (const side of [1, -1]) spots.push([test(x, z, side), x, z, side]);
  spots.sort((a, b) => a[0] - b[0]); let best = null, bs = 1e9; const v = new THREE.Vector3(), d = new THREE.Vector3(); let tries = 0, last = [];
  for (const s of spots) { if (last.some((l) => l[3] === s[3] && Math.hypot(l[1] - s[1], l[2] - s[2]) < 1.5)) continue; last.push(s); if (++tries > 7 || s[0] > bs) break; const [k, x, z, side] = s, y = hub.floor(x, z); let bad = 0; d.set(side * D7, 0, -side * D7); for (const e of [0.5, 0.9]) if (hits(v.set(x, y + TOP - H * e, z), d, W + 0.4).length) bad += 4; for (const u of [0.25, 0.8]) if (hits(v.set(x + side * D7 * W * u, y + TOP - H * 0.6, z - side * D7 * W * u), lens, 24).length) bad += 3; if (k + bad < bs) { bs = k + bad; best = s; } }
  if (!best) { console.warn('no room for the flag'); return null; }
  const [, mx, mz, side] = best, my = hub.floor(mx, mz), add = (me, o2 = {}) => { Object.assign(me, { castShadow: true, receiveShadow: true, ...o2 }); kids.push(me); return me; };

  const K = Object.assign(Object.create(Kit.prototype), { chunks: new Map(), key: 0, M: new THREE.Matrix4(), stack: [], verts: 0, tile: T.K.tile, mats: T.K.mats }), post = new THREE.Group();
  const pour = (into) => { for (const [, b] of K.chunks) { const g = new THREE.BufferGeometry(); for (const [n, k, i] of [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['uv', 'uv', 2], ['aSurf', 'surf', 4]]) if (b[k]) g.setAttribute(n, new THREE.BufferAttribute(b[k].done(), i)); hub.disp.push(g); into.add(add(new THREE.Mesh(g, T.K.mats[b.mat]))); } K.chunks.clear(); };
  const LOG = { col: hex(0x6d5740), surf: S.wood }, IRON = { col: COL.rust, surf: S.rust }, ROPE = hex(0x8d7a58);
  { const bend = (t) => [0.05 * Math.sin(t * 2.4), t * TOP, 0.04 * Math.sin(t * 3.1 + 1)]; let p = [0, -0.6, 0]; for (let i = 0; i <= 9; i++) { const q = bend((i + 0.6) / 9.6 * 1.045); K.beam(p, q, 0.2 - i * 0.0105, { ...LOG, col: M.mul(LOG.col, 0.92 + 0.16 * ((i * 7) % 3) / 2), round: 9 }); p = q; } K.lathe('kit', [[0.05, 0], [0.12, 0.05], [0.12, 0.1], [0.03, 0.2]], 9, { x: p[0], y: p[1], z: p[2], ...IRON }); // an old tent pole for a giant
    for (const y of [1.1, 1.3, 3.4, 4.9]) K.lathe('kit', [[0.115, 0], [0.13, 0.02], [0.13, 0.08], [0.11, 0.1]], 9, { y, ...(y > 3 ? IRON : { col: ROPE, surf: S.cloth }) }); for (const s of [-1, 1]) { K.beam([0, 3.5, 0], [s * 0.42, 3.72, 0.3], 0.045, IRON); K.lathe('kit', [[0.05, 0.05], [0.11, 0], [0.13, 0.13], [0.1, 0.24], [0.04, 0.28]], 8, { x: s * 0.42, y: 3.4, z: 0.3, col: hex(0xffb45c), surf: [0.6, 0, 0, 2.4] }); K.lathe('kit', [[0.17, 0], [0.03, 0.1]], 8, { x: s * 0.42, y: 3.66, z: 0.3, ...IRON }); } K.beam([-0.05, 1.5, 0.12], [0.34, 1.62, 0.12], 0.045, IRON); K.cable([0.12, TOP - 0.04, 0.08], [0.12, 1.45, 0.14], 0.0, 0.014, 4, ROPE); K.pipe([[0.12, 1.45, 0.14], [0.2, 1.2, 0.2], [0.1, 1.05, 0.22], [0.02, 1.25, 0.2], [0.12, 1.46, 0.15]], 0.016, 4, { col: ROPE, surf: S.cloth }); pour(post); }
  K.at(0, 0, 0, 0, () => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2; K.rock(R(r, 0.15, 0.23), r, { x: Math.cos(a) * 0.31, y: 0.05, z: Math.sin(a) * 0.31, col: M.mul(COL.concD, R(r, 0.8, 1.2)), detail: 1 }); } }); const foot = new THREE.Group(); pour(foot); foot.position.set(mx, my, mz); foot.rotation.y = 0.3; grp.add(foot);
  const tex = flagTexture(o.power), [cm, cd] = clothMat(tex, U, !!C.night), pg = new THREE.PlaneGeometry(1, 1, 40, 18).translate(0.5, -0.5, 0), fl = add(new THREE.Mesh(pg, cut(cm)), { customDepthMaterial: cd, frustumCulled: false }); fl.position.set(0.1 * side * D7, TOP - 0.06, -0.1 * side * D7); fl.rotation.y = Math.PI / 4 + (side < 0 ? Math.PI : 0) + 0.12 * side; hub.disp.push(tex, cm, cd, pg); post.add(fl); post.position.set(mx, my, mz); grp.add(post);
  hub.colliders.push({ x: mx, z: mz, r: 0.42 });

  // ---- something to sit at, if there is room by the fire
  let table = null; if (o.table !== false) { const L = 3.7, tb = []; for (let i = 0; i < 40; i++) for (let q = 2.7; q < 6.4; q += 0.45) for (const h of [0.08, -0.7, 0.85, 1.6]) { const a = i / 40 * TAU, x = C.fire[0] + Math.sin(a) * q, z = C.fire[1] + Math.cos(a) * q, c = Math.cos(h), n = Math.sin(h); let ok = true; for (let e = -1; e <= 1.01 && ok; e += 0.4) for (const w of [-0.95, 0, 0.95]) { const X = x + c * e * L * 0.55 + n * w, Z = z - n * e * L * 0.55 + c * w; if (!hub.walkable(X, Z) || hub.onRoad(X, Z, 0.2) > 0 || V.solid(X, Z, 0.3) || V.way(X, Z) < 0.5 || V.near(X, Z) < 1.05 || Math.hypot(X - mx, Z - mz) < 0.9) { ok = false; break; } } if (ok) tb.push([Math.abs(q - 3.2) + 0.5 * Math.max(0, tilted(x, z)[1] - fr[1]), x, z, h]); }
    tb.sort((a, b) => a[0] - b[0]); for (const [, x, z, h] of tb.slice(0, 6)) { const c = { x, z, w: L / 2 + 0.05, d: 1.0, c: Math.cos(h), s: Math.sin(h) }; hub.colliders.push(c); if (V.still()) { table = [x, z, h]; break; } hub.colliders.splice(hub.colliders.indexOf(c), 1); }
    if (table) { const [x, z, h] = table, PL = { col: hex(0x7d664a), surf: S.wood }, y = 0.75; K.at(0, 0, 0, 0, () => { for (let i = 0; i < 3; i++) K.box('kit', L + R(r, -0.25, 0.25), 0.07, 0.27, { y, z: -0.28 + i * 0.28, col: M.mul(PL.col, R(r, 0.82, 1.15)), surf: S.wood }); for (const s of [-1.3, 1.3]) { K.box('kit', 0.09, y, 0.1, { x: s, z: -0.24, ...LOG }); K.box('kit', 0.09, y, 0.1, { x: s, z: 0.24, ...LOG }); K.box('kit', 0.07, 0.08, 0.7, { x: s, y: y - 0.1, ...LOG }); }
        for (const s of [-1, 1]) { K.beam([-1.5, 0.4, s * 0.78], [1.5, 0.41, s * 0.78], 0.24, { ...LOG, round: 7 }); for (const e of [-1.1, 1.1]) K.box('kit', 0.16, 0.34, 0.24, { x: e, z: s * 0.78, ...LOG }); }
        for (let i = 0; i < 5; i++) for (const s of [-1, 1]) if (r() < 0.8) K.at(-1.4 + i * 0.7 + R(r, -0.08, 0.08), y + 0.07, s * 0.27, 0, () => { K.lathe('kit', [[0.06, 0], [0.12, 0.03], [0.14, 0.07], [0.11, 0.045]], 9, { col: r() < 0.5 ? hex(0x8a5a3c) : hex(0xb4a88e), surf: S.rock }); }); K.lathe('kit', [[0.2, 0], [0.24, 0.1], [0.22, 0.2], [0.02, 0.17]], 11, { x: -0.35, y: y + 0.07, col: hex(0x9a5a20), surf: [0.4, 0, 0, 0] }); K.lathe('kit', [[0.02, 0], [0.14, 0.03], [0.15, 0.09], [0.09, 0.16], [0.01, 0.17]], 9, { x: 0.45, y: y + 0.07, z: 0.05, col: hex(0x9c6a34), surf: S.wood }); for (const e of [-0.95, 1.05]) { K.lathe('kit', [[0.06, 0], [0.03, 0.04], [0.03, 0.16]], 7, { x: e, y: y + 0.07, col: hex(0xc4bba6) }); K.lathe('kit', [[0.024, 0], [0.004, 0.1]], 6, { x: e, y: y + 0.23, col: hex(0xffb45c), surf: [0.6, 0, 0, 3] }); } });
      const g = new THREE.Group(); pour(g); g.position.set(x, hub.floor(x, z), z); g.rotation.y = h; grp.add(g); table.g = g; } }

  if (o.power) { hub.scene.add(grp); hub.grid = null; hub.separate(hub.player); return (hub.banner = { group: grp, post, cloth: fl, U, at: [mx, mz], side }); } // nothing comes up under theirs

  // ---- mettacaps, in families
  const fam = [], room = (x, z, w = 0.55) => hub.walkable(x, z) && !V.solid(x, z, 0.02) && V.way(x, z) > w && V.near(x, z) > 0.75 && Math.hypot(x - mx, z - mz) > 0.35 && hub.onRoad(x, z, 0) <= 0, apart = (x, z, q) => fam.every((f) => Math.hypot(f[0] - x, f[1] - z) > q);
  const st = (s, x, z) => { const c = Math.cos(s[2] || 0), n = Math.sin(s[2] || 0); return [s[0] + x * c + z * n, s[1] - x * n + z * c]; };
  for (let i = 0, n = 0; i < 60 && n < 5; i++) { const a = r() * TAU, q = R(r, 1.5, 3.4), x = C.fire[0] + Math.sin(a) * q, z = C.fire[1] + Math.cos(a) * q; if (room(x, z) && apart(x, z, 1.5)) { fam.push([x, z, 1.0, n < 2 ? 1 : 0]); n++; } } // by the fire
  for (let i = 0; i < 3; i++) { const a = R(r, 0, TAU), x = mx + Math.sin(a) * 0.75, z = mz + Math.cos(a) * 0.75; if (room(x, z)) fam.push([x, z, 0.8, 0]); }
  for (const [x, z] of [[-3.7, 0.9], [3.8, 0.8], [1.9, 1.3], [-2.6, 1.7]]) { const p = st(C.stall, x, z); if (room(...p) && apart(...p, 1.2)) fam.push([...p, 1, 0]); } // by the stall
  if (table) for (const [x, z] of [[-2.3, 0.5], [2.35, -0.4], [2.2, 0.9]]) { const p = st(table, x, z); if (room(...p)) fam.push([...p, 0.9, 0]); }
  const walls = []; for (const c of hub.colliders) { const [a, b] = c.r ? [c.r, c.r] : [c.w, c.d]; if (Math.max(a, b) < 0.9 || Math.hypot(c.x, c.z) > 24) continue; const n = Math.max(3, Math.round((a + b) * 1.6)); for (let i = 0; i < n; i++) { const t = (i + r()) / n; let x, z; if (c.r) { const an = t * TAU; x = c.x + Math.sin(an) * (a + 0.16); z = c.z + Math.cos(an) * (a + 0.16); } else { const e = r() * 2 - 1, [u, w] = t < 0.5 ? [e * a, (r() < 0.5 ? -1 : 1) * (b + 0.16)] : [(r() < 0.5 ? -1 : 1) * (a + 0.16), e * b]; x = c.x + u * c.c + w * c.s; z = c.z - u * c.s + w * c.c; } const f = ((x - c.x) + (z - c.z)) / (Math.hypot(x - c.x, z - c.z) || 1); if (f > -0.2 && room(x, z, 0.5)) walls.push([r() * 3 + Math.hypot(x, z) * 0.12 - f, x, z]); } } // on the side the lens sees
  walls.sort((a, b) => a[0] - b[0]); let nw = 0; for (const [, x, z] of walls) if (nw < 15 && apart(x, z, 2.1)) { fam.push([x, z, 1.25, nw === 2 || nw === 6 ? 1 : 0]); nw++; }
  const caps = [], put = (x, y, z, s, glow) => caps.push([x, y, z, s, glow]);
  for (const [x, z, k, glow] of fam) { const n = 4 + Math.floor(r() * 5), big = r() < 0.42; for (let i = 0; i < n; i++) { const a = r() * TAU, q = i ? (0.1 + Math.sqrt(r()) * 0.55) * k : 0, X = x + Math.sin(a) * q, Z = z + Math.cos(a) * q; if (i && !room(X, Z, 0.42)) continue; put(X, hub.floor(X, Z) - 0.01, Z, (i === 0 ? (big ? R(r, 0.36, 0.56) : R(r, 0.2, 0.3)) : R(r, 0.08, 0.19)) * k, i === 0 && glow); } }
  const down = new THREE.Vector3(0, -1, 0); for (let i = 0; i < 6; i++) { const [x, z] = st(C.shop, R(r, -4, 0.2) + (i > 3 ? 3.4 : 0), i > 3 ? R(r, -4.1, -2.5) : R(r, -2.1, -0.2)), h = hits(v.set(x, 9, z), down, 8.5)[0]; if (!h || h.point.y < 2.2 || h.face.normal.y < 0.75) continue; for (let j = 0; j < 5; j++) { const a = r() * TAU, q = j ? R(r, 0.12, 0.42) : 0, n = h.face.normal, X = Math.sin(a) * q, Z = Math.cos(a) * q; put(h.point.x + X, h.point.y - (X * n.x + Z * n.z) / n.y - 0.03, h.point.z + Z, j ? R(r, 0.1, 0.2) : R(r, 0.26, 0.42), i === 1 && !j); } } // on the workshop roof
  { const sm = sproutMat(U), sd = sproutMat(U, true), dum = new THREE.Object3D(), tone = new THREE.Color(); cut(sm); hub.disp.push(sm, sd); const kinds = [[0, 2, 1.3, 0], [1, 2, 1.75, 0], [2, 1, 1.25, 0], [3, 1, 1.5, 1]].map(([i, lod, tall, glow]) => M.bake((k, q) => M.mettacap(k, q, { R: 1, H: tall, lod, glow, tilt: 0.1 }), mulberry(31 + i * 7)));
    kinds.forEach((g, i) => { const own = caps.filter(([, , , s, gl], j) => (gl ? 3 : s > 0.2 ? 2 : j % 2) === i); hub.disp.push(g); if (!own.length) return; const im = add(new THREE.InstancedMesh(g, sm, own.length), { customDepthMaterial: sd, frustumCulled: false }), wait = new Float32Array(own.length); own.forEach(([x, y, z, s], j) => { dum.position.set(x, y, z); dum.rotation.set(R(r, -0.12, 0.12), r() * TAU, R(r, -0.12, 0.12)); dum.scale.setScalar(s); dum.updateMatrix(); im.setMatrixAt(j, dum.matrix); im.setColorAt(j, tone.setRGB(1.5, 1.4, 1.25).multiplyScalar(R(r, 0.75, 1.15))); wait[j] = clamp(Math.hypot(x - mx, z - mz) / 20, 0, 0.62) + r() * 0.12; }); g.setAttribute('aWait', new THREE.InstancedBufferAttribute(wait, 1)); hub.disp.push(im); grp.add(im); }); }
  // the lit ones lay a little light on the ground around them; no real lamp
  const lit = caps.filter((c) => c[4]); if (lit.length) { const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uUp: U.up, uT: shared.time }, vertexShader: 'attribute float aS; varying vec2 vP; varying float vS; void main(){ vP=position.xz; vS=aS; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.0); }', fragmentShader: 'uniform float uUp,uT; varying vec2 vP; varying float vS; void main(){ float d=length(vP); gl_FragColor=vec4(vec3(1.0,0.52,0.17)*0.34*pow(max(0.0,1.0-d),2.0)*smoothstep(0.7,1.1,uUp)*(0.9+0.1*sin(uT*0.8+vS)),1.0); }', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), gg = new THREE.CircleGeometry(1, 20).rotateX(-Q), im = new THREE.InstancedMesh(gg, gm, lit.length), mm = new THREE.Matrix4(), aS = new Float32Array(lit.length); lit.forEach(([x, y, z, s], i) => { mm.makeScale(1.0 + s * 3, 1, 1.0 + s * 3).setPosition(x, y + 0.05, z); im.setMatrixAt(i, mm); aS[i] = i * 2.1; }); gg.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 1)); im.frustumCulled = false; im.renderOrder = 2; hub.disp.push(gm, gg, im); grp.add(im); }

  hub.scene.add(grp); hub.grid = null; hub.separate(hub.player); return (hub.flag = { group: grp, post, cloth: fl, table, U, at: [mx, mz], side, caps: caps.length });
}

export function growFlag(hub) {
  if (hub.flag || hub.disposed) return Promise.resolve(); const f = raiseFlag(hub.T, hub.def, { k: 0 }); if (!f) return Promise.resolve();
  let ax = null, far = -1; const [x, z] = f.at, who = [[hub.player.x, hub.player.z], hub.def.fire, ...hub.folk.map((p) => [p.x, p.z])]; // it comes up from lying flat, where nobody has to duck
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, u = Math.sin(a), v = Math.cos(a), m = Math.min(3, ...who.map((p) => segD(...p, [x, z], [x + u * TOP, z + v * TOP]))) + 0.4 * Math.abs(u - v) * D7; if (m > far) { far = m; ax = new THREE.Vector3(v, 0, -u); } }
  const T0 = performance.now(), g = f.table?.g, gy = g?.position.y;
  return new Promise((done) => { const step = () => { if (hub.disposed) return done(); const t = (performance.now() - T0) / 1000, a = clamp(t / 1.15, 0, 1), up = a < 1 ? a * a * (2.2 - 1.2 * a) : 1, rock = a < 1 ? 0 : 0.055 * Math.exp(-(t - 1.15) * 4.2) * Math.cos((t - 1.15) * 13); // heaved up, then it settles in its hole
    f.post.quaternion.setFromAxisAngle(ax, (1 - up) * 1.5 + rock); f.post.position.y = hub.floor(...f.at) - (1 - ss(0, 0.5, t)) * 0.3; f.U.roll.value = 0.02 + 0.98 * ss(1.05, 2.35, t); f.U.up.value = Math.max(0, (t - 1.1) / 2.3) * 1.05; if (g) { const k = ss(0.7, 1.5, t); g.position.y = gy - (1 - k) * 1.1; g.visible = k > 0.001; }
    if (t < 3.6) requestAnimationFrame(step); else { f.post.quaternion.identity(); f.U.roll.value = 1; f.U.up.value = 2; done(); } }; step(); });
}
