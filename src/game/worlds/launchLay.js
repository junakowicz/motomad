import * as THREE from 'three';
import { S, COL, every, shared, GLOWY } from './launchKit.js';

// ---------------------------------------------------------------------------
// Laying things out along a road that is ridden both ways. T is the Dresser
// (districts.js). Places are given as seen on the way from the first town, so
// the same thing stands on the same ground whichever way you come.
// ---------------------------------------------------------------------------
export const fwd = (T) => (T.t.def.zones[0].from < 0.5 ? 1 : -1);
export const at = (T, D, f) => (fwd(T) > 0 ? D.a + (D.b - D.a) * f : D.b - (D.b - D.a) * f); // place in the zone, 0..1
export const m2f = (D, m) => m / (D.b - D.a);

// frame over the road: x back towards where the road began, z to its left
export function frame(T, s, fn) { const m = T.sm(s), K = T.k; K.stretch(s); T.s0 = s; K.at(m.x, m.y, m.z, Math.atan2(m.nx, m.nz) + (fwd(T) > 0 ? 0 : Math.PI), () => fn(K, T.r, m)); }
// the same point as a world position: x back, z left, y above the road
export function spotAt(T, s, x, z) { const m = T.sm(s), q = fwd(T); return [m.x + (m.nx * z - m.tx * x) * q, m.y, m.z + (m.nz * z - m.tz * x) * q]; }

// something beside the road; side is left/right of the way out
export const lot = (T, s, side, dd, w, d, fn, o = {}) => T.put(s, side * fwd(T), dd, w, d, fn, { force: true, ...o });
// highest ground under a lot: what lies flat on a slope has to start there
export function crest(T, s, side, dd, w, d) { let y = -1e9; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 3; j++) { const m = T.sm(s), q = side * fwd(T), l = T.t.wallDist + dd + d * j / 3, a = (i / 4 - 0.5) * w; y = Math.max(y, T.g.height(m.x + m.nx * q * l + m.tx * a, m.z + m.nz * q * l + m.tz * a)); } return y; }
export function claim(T, s, side, dd, rad) { const [x, z] = T.pt(s, side * fwd(T), dd); T.solid.push([x, z, rad]); T.solid0.push([x, z, rad]); }

// a ribbon along the road. fa, fb: (s, m) => [lateral (left +), height over the
// world]; out: which way its face looks, [lateral, up]
export function rib(T, s0, s1, fa, fb, { out = [0, 1], step = 8, mat = 'kit', col = COL.conc, surf = S.conc, two = false, lo = 1, hi = 1, skip = null } = {}) {
  const K = T.k, q = fwd(T), P = (s, f) => { const m = T.sm(s), [l, y] = f(s, m); return [m.x + m.nx * l * q, y, m.z + m.nz * l * q]; }, t = K.tile[mat] || 1, n = Math.max(1, Math.round((s1 - s0) / step));
  for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n; if (skip && skip((a + b) / 2)) continue; const m = T.sm(a), A = P(a, fa), B = P(b, fa), C = P(b, fb), E = P(a, fb);
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [E[0] - A[0], E[1] - A[1], E[2] - A[2]], N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = N[0] * m.nx * q * out[0] + N[1] * out[1] + N[2] * m.nz * q * out[0];
    const w = Math.hypot(...v), U = [[a / t, 0], [b / t, 0], [b / t, w / t], [a / t, w / t]]; K.stretch(a); if (dot >= 0 || two) K.quad(mat, A, B, C, E, col, surf, U, lo, hi); if (dot < 0 || two) K.quad(mat, B, A, E, C, col, surf, [U[1], U[0], U[3], U[2]], lo, hi); }
}
// a wall or beam of rectangular section along the road, from ribbons
export function bar(T, s0, s1, lat, y, w, h, o = {}) { // lat, y: number or (s, m) =>; y is the underside over the world
  const L = typeof lat === 'function' ? lat : () => lat, Y = typeof y === 'function' ? y : (s, m) => m.y + y, H = typeof h === 'function' ? h : () => h, p = (dl, up) => (s, m) => [L(s, m) + dl * w / 2, Y(s, m) + (up ? H(s, m) : 0)];
  rib(T, s0, s1, p(1, 0), p(1, 1), { ...o, out: [1, 0] }); rib(T, s0, s1, p(-1, 0), p(-1, 1), { ...o, out: [-1, 0] }); rib(T, s0, s1, p(-1, 1), p(1, 1), { ...o, out: [0, 1], ...(o.cap || {}) }); if (o.under) rib(T, s0, s1, p(-1, 0), p(1, 0), { ...o, out: [0, -1], lo: 0.6, hi: 0.6 });
}

// Halls and tubes the road runs through. Everything that asks a track whether
// there is a roof overhead (helicopters, disasters, tunnel echo, the light)
// asks its list of tunnels, so they join it once the world is built and the
// concrete tubes of real tunnels are drawn. dim: how dark it gets, 1 = tunnel.
export function roof(T, a, b, dim = 1) {
  if (!T.roofs) { T.roofs = []; let done = false; every(T, (time, s) => { const t = T.t, L = t.length; if (!done) { done = true; t.def = { ...t.def, tunnels: [...(t.def.tunnels || []), ...T.roofs.map((r) => ({ from: r.a / L, to: r.b / L }))] }; } const w = t.world; if (w && w.dim > 0) for (const r of T.roofs) if (s > r.a - 30 && s < r.b + 30) w.dim = Math.min(w.dim, r.dim); }); }
  T.roofs.push({ a: Math.min(a, b), b: Math.max(a, b), dim });
}

// Stretches where no barrier is wanted because the scenery brings its own edge,
// and a floor from the road to the walls. Both work on this one Dresser only.
export function bare(T, a, b) {
  if (!T.bareAt) { T.bareAt = []; const old = T.barrier; T.barrier = function (k, s0, s1, side, si, r) { let s = s0; for (const [p, q] of [...T.bareAt, [s1, s1]]) { if (q < s || p > s1 && p !== s1) continue; if (p - s > 6) old.call(this, k, s, Math.min(p, s1), side, si, r); s = Math.max(s, q); if (s >= s1) break; } }; }
  T.bareAt.push([Math.min(a, b), Math.max(a, b)]); T.bareAt.sort((p, q) => p[0] - q[0]);
}
export function floor(T, a, b, half, col, o = {}) { const hw = T.t.halfWidth; for (const q of [1, -1]) rib(T, Math.min(a, b), Math.max(a, b), (s, m) => [q * (hw + 0.1), m.y - 0.02], (s, m) => [q * half, m.y + 0.02], { step: 9, col, surf: S.conc, ...o }); }
// twigs against a low sun turn into black blobs: straw stands in for them
export function noTwigs(T) { if (T.f.plain) return; const add = T.f.add; T.f.plain = true; T.f.add = function (type, ...a) { add.call(this, type === 'bushD' ? 'grassB' : type, ...a); }; }

// ---- soft lights ------------------------------------------------------------------
// round glows that always face the eye; p: [x, y, z, size, r, g, b, blink]
export function glows(T, list, { blend = 1 } = {}) {
  if (!list.length) return; const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((p) => p.slice(0, 4))), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((p) => [p[4], p[5], p[6], p[7] || 0])), 4)); g.instanceCount = list.length;
  const m = new THREE.ShaderMaterial({ ...GLOWY, uniforms: { uTime: shared.time, uK: { value: blend } },
    vertexShader: `attribute vec4 aP,aC; varying vec2 vU; varying vec3 vC; uniform float uTime; void main(){ vU=uv-0.5; vec4 v=viewMatrix*vec4(aP.xyz,1.0); float d=length(v.xyz); float bl=aC.w>0.0?smoothstep(0.35,0.5,abs(fract(uTime*aC.w+aP.x*0.07)-0.5)):1.0; vC=aC.rgb*bl*exp(-d*0.0016)*smoothstep(1.0,6.0,d); v.xy+=position.xy*max(aP.w,d*0.006); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; uniform float uK; void main(){ float r=length(vU)*2.0; float a=exp(-r*r*7.0)*0.55+exp(-r*r*70.0)*0.9; a*=smoothstep(1.0,0.7,r); gl_FragColor=vec4(vC*a*uK,0.0); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 4; T.scene.add(me); T.t.disposables.push(g, m); return me;
}
// cold vapour that rolls off something: soft sprites that sink and thin out
export function vapour(T, list, { up = -5, col = [0.92, 0.95, 1.0], wide = 7, a = 0.34 } = {}) { // list: [x, y, z]
  const N = 7, q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), P = []; for (const p of list) for (let i = 0; i < N; i++) P.push(p[0], p[1], p[2], i / N + p[0] * 0.013); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.instanceCount = P.length / 4;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uTime: shared.time, uC: { value: new THREE.Vector3(...col) }, uV: { value: new THREE.Vector3(up, wide, a) } },
    vertexShader: `attribute vec4 aP; varying vec2 vU; varying float vA,vS; uniform float uTime; uniform vec3 uV; void main(){ float t=fract(aP.w+uTime*0.09); vU=uv; vS=aP.w*17.0; vec3 c=aP.xyz+vec3(t*t*7.0+sin(aP.w*40.0)*1.5*t,uV.x*t,t*3.0+cos(aP.w*40.0)*1.5*t); vec4 v=viewMatrix*vec4(c,1.0); float d=length(v.xyz); vA=smoothstep(0.0,0.12,t)*(1.0-t)*exp(-d*0.0018)*smoothstep(4.0,14.0,d); v.xy+=position.xy*uV.y*(0.35+t*1.1); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec2 vU; varying float vA,vS; uniform vec3 uC,uV; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p=vU-0.5; float r=length(p)*2.0, f=n(vU*4.0+vS)*0.6+n(vU*9.0-vS)*0.4; float a=smoothstep(1.0,0.15,r+(f-0.5)*0.9)*vA*uV.z; if(a<0.004) discard; gl_FragColor=vec4(uC*a*(0.75+0.4*vU.y),a); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 3; T.scene.add(me); T.t.disposables.push(g, m, q);
}
