import * as THREE from 'three';
import { Kit, S, COL, hex } from '../kit.js';
import { lam, grunge, shared } from '../materials.js';

// ---------------------------------------------------------------------------
// Pieces shared by Countdown Road and Model City: rockets and what is left of
// them, rounded white shells, rooms with the light on, and the few things
// that still move. Towns use the static ones too.
// ---------------------------------------------------------------------------
export const Q = Math.PI / 2, TAU = Math.PI * 2;
export const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const R = (r, a, b) => a + r() * (b - a), pick = (r, l) => l[Math.floor(r() * l.length)];
// old white paint, burnt metal, launch orange, soot
export const PAINT = hex(0xcfc4a4), PAINTD = hex(0xa89a78), ORANGE = hex(0xa84e1e), SOOT = hex(0x1a1714), BURNT = hex(0x54463c), FROST = hex(0xe4ecf0), RED = hex(0xff2414), TILEB = hex(0x26262a);
export const WHITE = hex(0xe9e8e2), SHADE = hex(0xc9cbcc), MINT = hex(0x7fd6bc), WARM = hex(0xffd9a0), SILVER = hex(0x9ea6ac), HEDGE = [1, 1, 1];

// ---- materials the kit does not have ----------------------------------------
function leaves() { // clipped box hedge, seen from riding distance
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#1d3014'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) { const k = i / 5200, x = r() * 512, y = r() * 512, a = r() * 6.3, l = 5 + r() * 6, h = 80 + r() * 30; g.fillStyle = `hsl(${h},${24 + r() * 14}%,${12 + k * 17 + r() * 10}%)`; for (const [ox, oy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { if (x + ox < -12 || x + ox > 524 || y + oy < -12 || y + oy > 524) continue; g.beginPath(); g.ellipse(x + ox, y + oy, l, l * 0.45, a, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function mown() { // stripes of a lawn that is cut every night
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 2; k++) { g.fillStyle = k ? '#4d7a38' : '#5c8c42'; g.fillRect(k * 128, 0, 128, 256); }
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(20,44,12,.20)' : 'rgba(176,214,120,.13)'; g.fillRect(r() * 256, r() * 256, 1.2, 2 + r() * 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// A room behind every pane: the ray from the eye goes on into a box of walls,
// so windows have depth as you ride past. colour carries (width, height, seed)
// of one pane, uv counts panes. Seeds of 2 and more are the bulb that flickers.
function rooms() {
  return new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: shared.time, uK: { value: 1 } },
    vertexShader: `attribute vec3 color; varying vec3 vC,vP,vN; varying vec2 vU;
      #include <common>
      #include <fog_pars_vertex>
      void main(){ vC=color; vU=uv; vec3 transformed=position; vec4 w=modelMatrix*vec4(transformed,1.0); vP=w.xyz; vN=mat3(modelMatrix)*normal; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vC,vP,vN; varying vec2 vU; uniform float uTime,uK;
      #include <common>
      #include <fog_pars_fragment>
      float hs(float n){ return fract(sin(n*91.345)*47453.5453); }
      float bx(vec2 p, vec2 c, vec2 b){ vec2 d=abs(p-c)-b; return step(max(d.x,d.y),0.0); }
      #include <clipping_planes_pars_fragment>
      void main(){
        #include <clipping_planes_fragment>
        vec2 cell=floor(vU), p=fract(vU); float id=hs(dot(cell,vec2(1.0,57.0))+floor(vC.z*64.0)*0.37+3.1);
        vec3 N=normalize(vN), T=normalize(cross(vec3(0.0,1.0,0.0),N)); T*=sign(dot(dFdx(vP),T)*dFdx(vU.x)+dot(dFdy(vP),T)*dFdy(vU.x)+1e-6);
        vec3 V=normalize(vP-cameraPosition), sz=vec3(vC.x*16.0,vC.y*16.0,4.4), d=vec3(dot(V,T),V.y,max(0.02,-dot(V,N)))/sz, o=vec3(p,0.0), iv=1.0/d;
        vec3 t3=max(-o*iv,(1.0-o)*iv); float t=min(min(t3.x,t3.y),t3.z); vec3 h=o+d*t;
        float on=step(0.24,id), a=hs(id*7.0+1.0), b=hs(id*13.0+2.0); vec3 lamp=mix(vec3(1.0,0.70,0.40),vec3(1.0,0.86,0.68),a); if(b>0.9) lamp=vec3(0.55,0.80,1.0);
        vec3 wall=mix(vec3(0.62,0.55,0.44),b<0.5?vec3(0.46,0.58,0.52):vec3(0.64,0.46,0.42),a*0.8), c=wall;
        if(h.y<0.01) c=vec3(0.30,0.20,0.13); else if(h.y>0.99) c=vec3(0.9); // floor, ceiling
        if(h.z>0.99){ vec2 q=h.xy; // the wall you look at: a picture, a door, a shelf of books without pages
          if(b<0.4) c=mix(c,mix(vec3(0.80,0.78,0.7),vec3(0.2,0.36,0.44),step(0.55,q.y)),bx(q,vec2(0.36,0.60),vec2(0.13,0.12))); else if(b<0.7) c=mix(c,vec3(0.86,0.85,0.8),bx(q,vec2(0.72,0.36),vec2(0.12,0.36)));
          else { float s=bx(q,vec2(0.5,0.55),vec2(0.34,0.22)); c=mix(c,vec3(0.24,0.14,0.08),s); c=mix(c,0.5+0.4*cos(vec3(0.0,2.0,4.0)+floor(q.x*42.0)*2.4),s*step(0.25,fract(q.y*7.0))*step(0.12,fract(q.x*42.0))*0.5); } }
        float l=0.34+0.85*exp(-3.0*length((h-vec3(0.5,0.98,0.5))*vec3(1.0,0.8,1.0))); l+=1.6*step(length((h.xz-0.5)*vec2(1.0,1.0)),0.09)*step(0.99,h.y);
        c*=l*lamp;
        vec3 m=o+d*(0.58/d.z); // what stands in the middle of the floor: table laid for two, sofa and lamp, or a plant
        if(0.58/d.z<t){ vec2 q=m.xy; float k=0.0; vec3 fc=vec3(0.05,0.04,0.035);
          if(a<0.4){ k=max(bx(q,vec2(0.5,0.27),vec2(0.24,0.018)),max(bx(q,vec2(0.5,0.12),vec2(0.02,0.14)),max(bx(q,vec2(0.2,0.22),vec2(0.018,0.24)),bx(q,vec2(0.8,0.22),vec2(0.018,0.24))))); float gl=max(bx(q,vec2(0.42,0.32),vec2(0.018,0.04)),bx(q,vec2(0.58,0.32),vec2(0.018,0.04))); fc=mix(fc,vec3(0.8,0.75,0.65),gl); k=max(k,gl); k=max(k,step(length((q-vec2(0.5,0.80))*vec2(1.0,1.6)),0.09)); if(q.y>0.7) fc=lamp*2.1; }
          else if(a<0.75){ k=max(bx(q,vec2(0.42,0.14),vec2(0.30,0.14)),bx(q,vec2(0.42,0.26),vec2(0.26,0.10))); fc=mix(vec3(0.16,0.24,0.25),vec3(0.32,0.13,0.09),step(0.5,b)); k=max(k,bx(q,vec2(0.87,0.28),vec2(0.008,0.28))); if(length((q-vec2(0.87,0.60))*vec2(1.0,0.9))<0.10){ k=1.0; fc=lamp*2.3; } }
          else { k=max(bx(q,vec2(0.3,0.09),vec2(0.07,0.09)),step(length((q-vec2(0.3,0.40))*vec2(1.3,1.0)),0.20+0.05*sin(atan(q.y-0.40,q.x-0.3)*9.0))); fc=q.y>0.18?vec3(0.07,0.14,0.05):vec3(0.5,0.48,0.44); }
          c=mix(c,fc*(0.5+0.5*lamp),k); }
        float blind=step(0.82,hs(id*5.0)); if(blind>0.5&&p.y>0.45){ c=lamp*0.55*(0.75+0.25*step(0.3,fract(p.y*22.0))); }
        float fl=vC.z>=2.0?step(0.45,fract(sin(floor(uTime*11.0))*4375.5))*step(0.3,fract(uTime*0.13)):1.0;
        vec3 dark=mix(vec3(0.020,0.026,0.036),wall*0.05,0.4); c=mix(dark,c*1.25*uK,on*fl);
        float fr=pow(1.0-abs(dot(V,N)),3.0); c=mix(c,fogColor*0.75,0.05+0.45*fr); // the evening in the glass
        vec2 e=min(p,1.0-p)*sz.xy; c*=mix(0.22,1.0,step(0.05,min(e.x,e.y))); // frame
        gl_FragColor=vec4(c,1.0);
        #include <fog_fragment>
      }` });
}

// hand the extra skins to a kit once; safe to call from every zone
export function skins(K) {
  if (K.mats.white) return K;
  K.mats.white = grunge(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 }), { amt: 0.42, rust: 0, dust: 0.2, bump: 0.004, scale: 0.16 });
  K.mats.hedge = lam({ map: leaves(), vertexColors: true, roughness: 1 }, { amt: 0.25, rust: 0, dust: 0.05 });
  K.mats.lawn = lam({ map: mown(), vertexColors: true, roughness: 1 }, { amt: 0.12, rust: 0, dust: 0 });
  K.mats.room = rooms();
  Object.assign(K.tile, { white: 1, hedge: 2.4, lawn: 5, room: 1 }); return K;
}

// ---- rounded shells -----------------------------------------------------------
// A stack of rounded rectangles [{w,d,r,y,x,z}] skinned smooth. Everything
// clean and white in the model city is made of these.
export function ringOf({ w, d, r = 1, x = 0, z = 0 }, n = 4) {
  r = Math.min(r, w / 2, d / 2); const o = [], a = w / 2 - r, c = d / 2 - r;
  for (const [sx, sz, q] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const t = (q + i / n) * Q, u = Math.cos(t), v = Math.sin(t); o.push([x + sx * a + u * r, z + sz * c + v * r, u, v]); }
  return o;
}
export function loft(K, mat, rings, { col = WHITE, surf = S.paint, top = true, bottom = false, n = 4, topMat = null, topCol = null, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0 } = {}) {
  K.at(x, y, z, ry, () => {
    const b = K.buf(mat), t = K.tile[mat] || 1, P = rings.map((q) => ringOf(q, n)), m = P[0].length;
    for (let j = 0; j < rings.length - 1; j++) { let u = 0; const A = P[j], C = P[j + 1], y0 = rings[j].y, y1 = rings[j + 1].y;
      for (let k = 0; k < m; k++) { const k1 = (k + 1) % m, p = A[k], q = A[k1], e = C[k], f = C[k1], l = Math.max(Math.hypot(q[0] - p[0], q[1] - p[1]), Math.hypot(f[0] - e[0], f[1] - e[1])); if (l < 1e-4) continue;
        const sl = (i) => { const dr = (A[i][0] - C[i][0]) * A[i][2] + (A[i][1] - C[i][1]) * A[i][3]; return dr / (Math.abs(y1 - y0) + Math.abs(dr) + 1e-4) * 1.4; }, n0 = [p[2], sl(k), p[3]], n1 = [q[2], sl(k1), q[3]];
        const U = [[u / t, y0 / t], [(u + l) / t, y0 / t], [(u + l) / t, y1 / t], [u / t, y1 / t]]; u += l;
        const a0 = [p[0], y0, p[1]], a1 = [q[0], y0, q[1]], c1 = [f[0], y1, f[1]], c0 = [e[0], y1, e[1]];
        K.triN(b, [a0, c1, a1], [n0, n1, n1], col, surf, [U[0], U[2], U[1]]); K.triN(b, [a0, c0, c1], [n0, n0, n1], col, surf, [U[0], U[3], U[2]]); } }
    const cap = (ring, yy, up) => { const mt = topMat || mat, cb = K.buf(mt), tt = K.tile[mt] || 1, cc = up && topCol ? topCol : col, cx = ring.reduce((s, q) => s + q[0], 0) / m, cz = ring.reduce((s, q) => s + q[1], 0) / m, N = [0, up ? 1 : -1, 0];
      for (let k = 0; k < m; k++) { const p = ring[k], q = ring[(k + 1) % m]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-4) continue; const T = up ? [[cx, yy, cz], [q[0], yy, q[1]], [p[0], yy, p[1]]] : [[cx, yy, cz], [p[0], yy, p[1]], [q[0], yy, q[1]]]; K.triN(cb, T, [N, N, N], up ? cc : tint(col, 0.55), surf, T.map((v) => [v[0] / tt, v[2] / tt])); } };
    if (top) cap(P.at(-1), rings.at(-1).y, true); if (bottom) cap(P[0], rings[0].y, false);
  }, rx, rz);
}
// plain rounded slab
export const slab = (K, mat, w, d, r, y0, y1, o = {}) => loft(K, mat, [{ w, d, r, y: y0 }, { w, d, r, y: y1 }], { bottom: y0 > 0.3, ...o });
// one pane or a row of them on a flat wall, front to +z
export function pane(K, x, y, z, w, h, { ry = 0, n = 1, seed = 0.5, frame = true } = {}) {
  K.at(x, y, z, ry, () => { const b = K.buf('room'), c = [w / n / 16, h / 16, seed], N = [0, 0, 1], P = [[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0]], U = [[0.001, 0.001], [n - 0.001, 0.001], [n - 0.001, 0.999], [0.001, 0.999]];
    K.triN(b, [P[0], P[1], P[2]], [N, N, N], c, null, [U[0], U[1], U[2]]); K.triN(b, [P[0], P[2], P[3]], [N, N, N], c, null, [U[0], U[2], U[3]]);
    if (frame) for (const [fx, fy, fw, fh] of [[0, -0.09, w + 0.3, 0.12], [0, h - 0.02, w + 0.3, 0.12]]) K.box('kit', fw, fh, 0.2, { x: fx, y: fy, z: 0.03, col: SHADE, surf: S.paint, ao: 1 }); });
}
// a band of glass round a rounded plan: the whole floor of a tower at once
export function band(K, w, d, r, y0, y1, { cell = 3.6, seed = 0.5, n = 4, x = 0, z = 0 } = {}) {
  const P = ringOf({ w, d, r, x, z }, n), b = K.buf('room'), m = P.length; let L = 0; for (let k = 0; k < m; k++) L += Math.hypot(P[(k + 1) % m][0] - P[k][0], P[(k + 1) % m][1] - P[k][1]);
  const cells = Math.max(4, Math.round(L / cell)), c = [L / cells / 16, (y1 - y0) / 16, seed]; let u = 0;
  for (let k = 0; k < m; k++) { const p = P[k], q = P[(k + 1) % m], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-4) continue; const u0 = u / L * cells, u1 = (u + l) / L * cells; u += l; const n0 = [p[2], 0, p[3]], n1 = [q[2], 0, q[3]], A = [p[0], y0, p[1]], C = [q[0], y0, q[1]], D = [q[0], y1, q[1]], E = [p[0], y1, p[1]];
    K.triN(b, [A, D, C], [n0, n1, n1], c, null, [[u0, 0.001], [u1, 0.999], [u1, 0.001]]); K.triN(b, [A, E, D], [n0, n0, n1], c, null, [[u0, 0.001], [u0, 0.999], [u1, 0.999]]); }
}

// ---- green things that are never late for a haircut -----------------------------
export const hedge = (K, w, h, d, o = {}) => K.box('hedge', w, h, d, { col: HEDGE, capCol: hex(0x35502a), ao: 0.55, uo: (o.x || 0) * 0.3, ...o });
export function topiary(K, kind, h = 3) { // ball, cone, spiral of balls
  const st = { col: hex(0x4a3826), surf: S.wood }, L = (prof, y = 0) => K.lathe('hedge', prof, 12, { y, col: HEDGE, cap: false }), ball = (q, y) => L([[0.05, -q], [q * 0.6, -q * 0.8], [q * 0.95, -q * 0.3], [q * 0.95, q * 0.3], [q * 0.6, q * 0.8], [0.03, q]], y);
  if (kind === 0) { K.cyl('kit', 0.09, 0.07, h * 0.6, 6, st); ball(h * 0.27, h * 0.72); } else if (kind === 1) L([[h * 0.24, 0.15], [h * 0.25, 0.3], [h * 0.13, h * 0.62], [0.03, h]]); else { K.cyl('kit', 0.08, 0.05, h * 0.95, 6, st); ball(h * 0.2, h * 0.24); ball(h * 0.15, h * 0.56); ball(h * 0.1, h * 0.84); }
  K.cyl('white', 0.5, 0.56, 0.34, 12, { y: -0.1, col: WHITE });
}
export function streetTree(K, h = 7) { // a trunk and one clipped cloud
  K.cyl('kit', 0.15, 0.1, h * 0.5, 7, { y: -0.2, col: hex(0x564632), surf: S.wood }); for (const a of [0, 2.1, 4.2]) K.beam([0, h * 0.38, 0], [Math.cos(a) * 0.9, h * 0.6, Math.sin(a) * 0.9], 0.08, { col: hex(0x564632), surf: S.wood });
  K.lathe('hedge', [[0.05, h * 0.45], [h * 0.14, h * 0.47], [h * 0.22, h * 0.53], [h * 0.265, h * 0.63], [h * 0.27, h * 0.74], [h * 0.23, h * 0.86], [h * 0.14, h * 0.96], [0.03, h]], 14, { col: HEDGE, cap: false });
}

export function cypress(K, h = 8) { K.cyl('kit', 0.14, 0.12, 0.8, 6, { y: -0.3, col: hex(0x4a3826), surf: S.wood }); K.lathe('hedge', [[0.1, 0.4], [h * 0.1, 0.6], [h * 0.125, h * 0.2], [h * 0.115, h * 0.45], [h * 0.07, h * 0.78], [0.03, h]], 11, { col: HEDGE, cap: false }); }

// ---- rockets --------------------------------------------------------------------
// Body along +y from 0 to L. hoops of old paint, a chequer near the top, seams.
export function stage(K, r, { L = 40, rad = 5, seg = 26, inner = false, bite = null, corr = 0.16, col = PAINT, dirty = 1, dome = true, band: bnd = ORANGE } = {}) {
  const y1 = L * corr, y2 = L * (corr + 0.34), y3 = L * (corr + 0.42), o = (c, s = S.paint) => ({ col: c, surf: s, inner, bite, cap: false }), P = (a, b, c, s, k = 1) => { const n = Math.max(1, Math.round((b - a) / 7)), pr = []; for (let i = 0; i <= n; i++) pr.push([rad * k, a + (b - a) * i / n]); K.lathe('kit', pr, seg, o(c, s)); };
  P(0, y1, TILEB, S.paint); for (let i = 0; i < seg; i++) { const a = (i + 0.5) / seg * TAU; if (bite && bite(((i + 0.5) / seg) % 1, 0.1, i, 0)) continue; K.box('kit', 0.24, y1 - 0.5, 0.22, { x: Math.cos(a) * rad * 1.01, y: 0.25, z: Math.sin(a) * rad * 1.01, ry: -a, col: tint(PAINTD, 0.7), surf: S.rust, ao: 1 }); }
  P(y1, y2, col); P(y2, y3, bnd); P(y3, L * 0.93, tint(col, 0.94)); P(L * 0.93, L, SOOT);
  for (const y of [0.02, y1, y2, y3, L * 0.93, L - 0.3]) K.lathe('kit', [[rad * 1.0, y - 0.22], [rad * 1.03, y - 0.14], [rad * 1.03, y + 0.14], [rad * 1.0, y + 0.22]], seg, { col: tint(PAINTD, 0.8), surf: S.rust, bite, cap: false });
  for (const a of [0.4, 2.7]) K.box('kit', 0.9, L * 0.86, 0.5, { x: Math.cos(a) * rad * 1.03, y: L * 0.05, z: Math.sin(a) * rad * 1.03, ry: -a + Q, col: tint(col, 0.8), surf: S.paint, ao: 1 });
  if (dome) K.lathe('kit', [[rad, L], [rad * 0.86, L + rad * 0.3], [rad * 0.5, L + rad * 0.5], [0.1, L + rad * 0.56]], seg, { col: hex(0x7d7f7c), surf: S.steel, cap: false }); void dirty;
}
// engine bell, throat down at 0, mouth up at h; seen from inside too
export function bell(K, r, { rad = 4, h = 8, seg = 26, bite = null, hot = true } = {}) {
  const f = (t) => rad * (0.24 + 0.76 * Math.pow(t, 0.62)), pr = []; for (let i = 0; i <= 7; i++) pr.push([f(i / 7), h * i / 7]);
  K.lathe('kit', pr, seg, { col: hot ? hex(0x5c4a3e) : hex(0x6f6a62), surf: [0.5, 0.65, 0.55, 0], inner: true, bite, cap: false });
  for (let i = 1; i <= 7; i++) { const y = h * i / 7 - 0.12, q = f(i / 7) * 1.012; K.lathe('kit', [[q, y - 0.16], [q + 0.16, y], [q, y + 0.16]], seg, { col: hex(0x4b3d33), surf: S.rust, bite, cap: false }); }
  K.lathe('kit', [[0.05, -h * 0.34], [rad * 0.3, -h * 0.3], [rad * 0.34, -h * 0.14], [rad * 0.2, -h * 0.03], [f(0), 0]], 16, { col: hex(0x655e56), surf: S.rust, cap: false });
  for (const a of [0.5, 2.4, 4.4]) K.pipe([[Math.cos(a) * rad * 0.28, -h * 0.2, Math.sin(a) * rad * 0.28], [Math.cos(a) * rad * 0.62, h * 0.05, Math.sin(a) * rad * 0.62], [Math.cos(a) * f(0.45) * 1.06, h * 0.42, Math.sin(a) * f(0.45) * 1.06]], rad * 0.05, 7);
}
// steel lattice tower
export function lattice(K, r, { h = 40, w = 6, d = w, step = 5, t = 0.32, col = ORANGE, x = 0, y = 0, z = 0, decks = 0, miss = 0.06, taper = 1 } = {}) {
  const o = { col, surf: S.rust }, n = Math.round(h / step), P = (sx, sz, k) => { const q = 1 + (taper - 1) * k / n; return [x + sx * w / 2 * q, y + k * step, z + sz * d / 2 * q]; }, C = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let k = 0; k < n; k++) for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4]; K.beam(P(...a, k), P(...a, k + 1), t, o); if (r() > miss) K.beam(P(...a, k + 1), P(...b, k + 1), t * 0.7, o); if (r() > miss * 2) K.beam(P(...(k % 2 ? a : b), k), P(...(k % 2 ? b : a), k + 1), t * 0.5, o); }
  if (decks) for (let k = decks; k <= n; k += decks) K.box('kit', w + 1.2, 0.22, d + 1.2, { x, y: y + k * step, z, col: COL.steel, surf: S.rust, ao: 1 });
}
// a whole rocket standing on its nozzles at y 0
export function rocket(K, r, { h = 78, rad = 5, frost = 0.6, seg = 26 } = {}) {
  const e = rad * 0.9; for (const [x, z] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) K.at(x * rad * 0.62, e * 1.1, z * rad * 0.62, 0, () => bell(K, r, { rad: rad * 0.27, h: e * 1.1, seg: 14 }), Math.PI);
  const y0 = e * 1.3, L1 = h * 0.46, L2 = h * 0.24; K.lathe('kit', [[rad * 0.95, y0 - 0.6], [rad, y0]], seg, { col: SOOT, inner: true, cap: false }); K.lathe('kit', [[0.05, y0 - 0.5], [rad * 0.95, y0 - 0.6]], seg, { col: SOOT, cap: false });
  K.at(0, y0, 0, 0, () => stage(K, r, { L: L1, rad, seg, dome: false })); if (frost) K.lathe('kit', [[rad * 1.012, y0 + L1 * 0.24], [rad * 1.02, y0 + L1 * 0.3], [rad * 1.02, y0 + L1 * 0.46], [rad * 1.012, y0 + L1 * 0.52]], seg, { col: FROST, surf: [0.75, 0, 0, 0], cap: false, bite: (a, t, k) => (k * 7 % 11) / 11 > frost + 0.35 });
  const r2 = rad * 0.72, y1 = y0 + L1; K.lathe('kit', [[rad, y1], [r2, y1 + rad * 0.9]], seg, { col: tint(PAINT, 0.9), surf: S.paint, cap: false }); K.at(0, y1 + rad * 0.9, 0, 0.6, () => stage(K, r, { L: L2, rad: r2, seg, corr: 0.1, dome: false, band: TILEB }));
  const y2 = y1 + rad * 0.9 + L2, r3 = r2 * 0.8; K.lathe('kit', [[r2, y2], [r3, y2 + 2.4], [r3, y2 + h * 0.07], [r3 * 0.94, y2 + h * 0.09], [r3 * 0.4, y2 + h * 0.15], [r3 * 0.34, y2 + h * 0.16]], seg, { col: PAINT, surf: S.paint, cap: false }); K.lathe('kit', [[0.42, y2 + h * 0.16], [0.36, y2 + h * 0.21], [0.05, y2 + h * 0.225]], 8, { col: hex(0xb03c24), surf: S.paint, cap: false }); for (let k = 0; k < 8; k++) { const a = k * TAU / 8; K.beam([Math.cos(a) * r3 * 0.4, y2 + h * 0.148, Math.sin(a) * r3 * 0.4], [Math.cos(a) * 0.4, y2 + h * 0.185, Math.sin(a) * 0.4], 0.1, { col: hex(0xb03c24), surf: S.paint }); }
  for (const a of [Q / 2, Q * 1.5, Q * 2.5, Q * 3.5]) K.at(Math.cos(a) * rad, y0, Math.sin(a) * rad, -a, () => K.hull([[-0.2, -1.5], [0.2, -1.5], [0.2, 8], [-0.2, 8]], 3.4, 0.2, { col: TILEB, surf: S.paint }));
  return y2 + h * 0.225;
}
// where the crew sat: blunt cone, heat shield down
export function capsule(K, r, { rad = 2.4, h = 3.2, door = true, burnt = true, col = PAINT } = {}) {
  K.lathe('kit', [[0.05, -rad * 0.18], [rad * 0.6, -rad * 0.13], [rad * 0.96, 0], [rad, h * 0.08]], 22, { col: burnt ? hex(0x2e231c) : TILEB, surf: S.rust, cap: false }); K.lathe('kit', [[rad, h * 0.08], [rad * 0.99, h * 0.14], [rad * 0.42, h * 0.86], [rad * 0.34, h]], 22, { col, surf: S.paint }); K.lathe('kit', [[rad * 0.34, h], [rad * 0.3, h * 1.12], [0.05, h * 1.12]], 14, { col: COL.steel, surf: S.rust, cap: false });
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.4, q = 0.58, w = rad * (0.99 - 0.57 * (q - 0.14) / 0.72); K.at(Math.cos(a) * w, h * q, Math.sin(a) * w, -a + Q, () => { if (i === 0 && door) { K.box('kit', rad * 0.42, h * 0.42, 0.12, { y: -h * 0.24, col: SOOT, ao: 1 }); K.box('kit', rad * 0.42, h * 0.42, 0.1, { x: rad * 0.42, y: -h * 0.24, z: 0.22, ry: -1.0, col: tint(col, 0.85), surf: S.paint, ao: 1 }); } else K.box('kit', rad * 0.24, h * 0.14, 0.12, { y: 0, col: COL.glass, surf: S.glass, ao: 1 }); }, -0.5); }
}

// ---- boards ------------------------------------------------------------------------
const SEG7 = { 0: 'abcdef', 1: 'bc', 2: 'abged', 5: 'afgcd', 9: 'abcdfg', '-': 'g' };
export function digits(g, txt, x, y, h, col, dim = 'rgba(70,14,8,.55)') { // seven-segment, the dead bars faintly visible
  const w = h * 0.52, t = h * 0.12; g.save(); g.translate(x, y); g.transform(1, 0, -0.08, 1, 0, 0);
  for (const ch of txt) { if (ch === ':') { g.fillStyle = col; g.fillRect(t * 0.6, h * 0.28, t, t); g.fillRect(t * 0.6, h * 0.64, t, t); g.translate(t * 2.6, 0); continue; } if (ch === ' ') { g.translate(w * 0.6, 0); continue; } if (ch === 'T') { g.fillStyle = col; g.fillRect(0, 0, w, t); g.fillRect(w / 2 - t / 2, t * 1.25, t, h - t * 1.25); g.translate(w + t * 1.5, 0); continue; } const on = SEG7[ch] || '', B = { a: [t, 0, w - 2 * t, t], b: [w - t, t, t, h / 2 - t * 1.4], c: [w - t, h / 2 + t * 0.4, t, h / 2 - t * 1.4], d: [t, h - t, w - 2 * t, t], e: [0, h / 2 + t * 0.4, t, h / 2 - t * 1.4], f: [0, t, t, h / 2 - t * 1.4], g: [t, h / 2 - t / 2, w - 2 * t, t] }; for (const k in B) { g.fillStyle = on.includes(k) ? col : dim; g.fillRect(...B[k]); } g.translate(w + t * 1.5, 0); }
  g.restore();
}
// smiling people from the brochure. seed picks who
export function smile(g, x, y, s, k) {
  const skin = ['#e2b48c', '#c98f66', '#eac6a4', '#8e5f42'][k % 4], hair = ['#4a2a18', '#1c1614', '#b98a3c', '#2a1a12', '#7c3a1e'][k % 5], shirt = ['#c0533c', '#3f7d74', '#d9a441', '#4c6c9c'][(k >> 1) % 4], long = k % 2; g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = hair; if (long) { g.beginPath(); g.ellipse(0, -4, 60, 74, 0, 0, 7); g.fill(); g.fillRect(-60, 0, 120, 66); } g.fillStyle = shirt; g.beginPath(); g.ellipse(0, 128, 96, 56, 0, Math.PI, 0); g.fill(); g.fillRect(-96, 126, 192, 60); g.fillStyle = skin; g.fillRect(-17, 50, 34, 34); g.beginPath(); g.ellipse(0, 0, 46, 60, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(200,70,50,.22)'; for (const q of [-28, 28]) { g.beginPath(); g.arc(q, 14, 11, 0, 7); g.fill(); }
  g.fillStyle = hair; g.beginPath(); g.ellipse(0, -36, 49, 32, 0, Math.PI, 0); g.fill(); g.beginPath(); g.ellipse(k % 3 ? -14 : 14, -36, 42, 19, 0, 0, 7); g.fill();
  for (const q of [-18, 18]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(q, -5, 9.5, 7, 0, 0, 7); g.fill(); g.fillStyle = '#20303a'; g.beginPath(); g.arc(q, -5, 4.6, 0, 7); g.fill(); g.strokeStyle = hair; g.lineWidth = 4; g.beginPath(); g.arc(q, -8, 13, -2.4, -0.75); g.stroke(); }
  g.fillStyle = '#7c241c'; g.beginPath(); g.moveTo(-27, 20); g.quadraticCurveTo(0, 30, 27, 20); g.quadraticCurveTo(18, 47, 0, 47); g.quadraticCurveTo(-18, 47, -27, 20); g.fill(); g.fillStyle = '#fffdf6'; g.beginPath(); g.moveTo(-24, 22); g.quadraticCurveTo(0, 31, 24, 22); g.quadraticCurveTo(14, 38, 0, 38); g.quadraticCurveTo(-14, 38, -24, 22); g.fill(); g.restore();
}
export function ad(g, w, h, [big, small], k) { // the city's own posters: sunrise, a face, a promise
  const P = [['#f2dcb4', '#e0956a', '#2c4a52'], ['#cfe6dc', '#5aa894', '#22403c'], ['#f4e6c8', '#d9a441', '#4a2c1c'], ['#d8e2ee', '#6c8cb8', '#1c2c48']][k % 4]; g.fillStyle = P[0]; g.fillRect(0, 0, w, h); g.fillStyle = P[1]; for (let i = 0; i < 12; i++) { const a = Math.PI + i * Math.PI / 11.5; g.beginPath(); g.moveTo(w * 0.24, h); g.arc(w * 0.24, h, w, a, a + 0.13); g.fill(); }
  g.fillStyle = P[1]; g.fillRect(0, h * 0.93, w, h * 0.07); const s = h / 215; smile(g, w * 0.17, h * 0.48, s, k); smile(g, w * 0.36, h * 0.53, s * 0.9, k + 3);
  g.fillStyle = P[2]; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const L = big.split('|'); let fs = h * (L.length > 1 ? 0.27 : 0.34); g.font = `900 ${fs}px Arial Black, Arial`; const mx = Math.max(...L.map((t) => g.measureText(t).width)); fs *= Math.min(1, w * 0.46 / mx); g.font = `900 ${fs}px Arial Black, Arial`; L.forEach((t, i) => g.fillText(t, w * 0.51, h * (L.length > 1 ? 0.36 : 0.5) + i * fs * 1.05)); g.font = `italic ${h * 0.095}px Georgia`; g.fillText(small, w * 0.51, h * 0.82, w * 0.46);
}

// ---- things that move ------------------------------------------------------------------
// geometry of one movable thing, drawn with the kit into a buffer of its own;
// grime is bound to the shape, so it does not swim when the thing moves
export function solo(D, fn) {
  const K = Object.assign(Object.create(Kit.prototype), { track: D.t, chunks: new Map(), key: 0, M: new THREE.Matrix4(), stack: [], verts: 0, tile: D.k.tile, mats: D.k.mats }); fn(K);
  const b = K.buf('kit'), g = new THREE.BufferGeometry(); for (const [n, k, s] of [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['aSurf', 'surf', 4]]) g.setAttribute(n, new THREE.BufferAttribute(b[k].done(), s)); D.t.disposables.push(g); return g;
}
export function movable(D) { return (D.moveMat ||= (() => { const m = grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { attr: true, amt: 0.6, dust: 0.3, bump: 0.01, local: 'bind' }); D.t.disposables.push(m); return m; })()); }
export function herd(D, geo, n, { cast = true } = {}) { const m = new THREE.InstancedMesh(geo, movable(D), n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; D.scene.add(m); D.t.disposables.push(m); return m; }
// f(time, s of the rider, camera, dt) once a frame; world.js calls them
export const every = (D, f) => (D.movers ||= []).push(f);
// lights are added over the picture but leave its alpha alone: that is the motion-blur mask
export const GLOWY = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export { S, COL, hex, shared };
