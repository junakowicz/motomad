import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Mold, fin, loft, tube, turn, sheet, rbox } from './mold.js';
import { grunge } from './materials.js';
import { now as lvl } from './detail.js';
import { PLAIN, figure, shade, upright } from './physique.js';
import { bench, dress, Fly, flyBones, worn } from './wear.js';
import { behind } from './tied.js';
import { band, bevel, cutBody, fitted, shell, ss, tailor, tucked } from './fit.js';
import { openFolk } from './folkKit.js';
import { leathers, suitOf, workbench } from './suits.js';
import { webbing, webBlocks } from './fixings.js';
import { LIDS, lidOf, putLid } from './lids.js';
import { complexion, faceOf, openHeads, people } from './heads.js';

// ---------------------------------------------------------------------------
// The rider: a real body in cloth-draped leathers (tools/blender builds it),
// one skinned mesh, bound IN the riding position so elbows, hips and knees
// keep their shape where it matters. Hard kit — helmet, boots, armour cups,
// straps — is sculpted here and skinned along.
//
// Every bone is a direct child of rider.group and carries a rotation away from
// the bind pose, in bike space (x left, y up, z forward). No parent chains: the
// solver below places joints, the crash ragdoll places the same joints.
// ---------------------------------------------------------------------------

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
let T = null, D = null, folks = null; // decoded models: bones, joints, lods[geometry], textures. T: the people of the towns. D: the riders, other bodies on the same skin (heroes.js)

const at = (f) => `${import.meta.env.BASE_URL}models/${f}`, bin = (f) => fetch(at(f)).then((r) => { if (!r.ok) throw new Error(`${f} ${r.status}`); return r.arrayBuffer(); });
const tex = (f) => new THREE.TextureLoader().loadAsync(at(`${f}.webp`)).then((t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t; });
// whoever rides, and the skin everybody shares: all that a race and the menu wait for
export async function loadRider() {
  if (T) return T;
  const [buf, own, heads, mn, fn, mm, fm] = await Promise.all([...['rider', 'hero', 'heads'].map((f) => bin(`${f}.bin`)), ...['hero-m-n', 'hero-f-n', 'hero-m-m', 'hero-f-m'].map(tex)]); if (T) return T;
  const hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), o = 4 + hl;
  const J = {}; for (const k in h.joints) J[k] = V(...h.joints[k]);
  const glove = []; // which corners are the gloves': people off their bikes may show their hands
  const lods = h.lods.map((l) => {
    const g = new THREE.BufferGeometry(), q = new Int16Array(buf.slice(o + l.pos, o + l.pos + l.n * 8)), p = new Float32Array(l.n * 3);
    for (let i = 0; i < l.n; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = (q[i * 4 + k] / 32767) * 2;
    const nb = new Int8Array(buf.slice(o + l.nor, o + l.nor + l.n * 4)), nn = new Int8Array(l.n * 3); for (let i = 0; i < l.n; i++) for (let k = 0; k < 3; k++) nn[i * 3 + k] = nb[i * 4 + k]; glove.push(Uint8Array.from({ length: l.n }, (_, i) => +(nb[i * 4 + 3] > 60)));
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf.slice(o + l.uv, o + l.uv + l.n * 4)), 2, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf.slice(o + l.ji, o + l.ji + l.n * 4)), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf.slice(o + l.we, o + l.we + l.n * 4)), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf.slice(o + l.ix, o + l.ix + l.i * 2)), 1));
    return g;
  });
  openHeads(heads);
  // the head is its own bone here, after the exported ones
  T = { bones: [...h.bones, 'head'], J, lods, glove, bi: {} };
  T.bones.forEach((b, i) => { T.bi[b] = i; });
  D = heroes(own, T); D.nrm = { m: mn, f: fn }; D.mask = { m: mm, f: fm }; T.riders = D; return T;
}
// the people of the towns: the same skin as other people and as somebody standing, their faces, hands and clothes. main.jsx sends for them
// as soon as the game is up, and whatever is full of them waits (App.jsx, Towns)
export const townsHere = () => !!T?.folk;
export const loadTowns = () => (folks ||= Promise.all([loadRider(), bin('towns.bin'), bin('folk.bin'), tex('rider-n'), tex('rider-m')]).then(([, buf, folk, nrm, mask]) => {
  const hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), o = 4 + hl, more = {}, people = {}, up = {};
  if (h.lods.some((l, i) => l.n !== T.lods[i].attributes.position.count)) throw new Error('towns.bin and rider.bin are not of one build');
  for (const n of Object.keys(h.lods[0].more)) more[n] = h.lods.map((l) => { const [at, k] = l.more[n], q = new Int16Array(buf.slice(o + at, o + at + l.n * 6)), f = new Float32Array(l.n * 3); for (let i = 0; i < f.length; i++) f[i] = (q[i] / 32767) * k; return f; }); // what each adds to it, corner by corner
  for (const n in h.people) { people[n] = {}; for (const k in h.people[n]) people[n][k] = V(...h.people[n][k]); }
  for (const n of ['m', 'f']) up[n] = h.lods.map((l) => new Int8Array(buf.slice(o + l.up[n], o + l.up[n] + l.n * 4))); // how the standing ones are shaded
  return Object.assign(T, { more, people, up, nrm, mask, folk: openFolk(folk) });
}).catch((e) => { folks = null; throw e; }));
// the riders: where the corners of the same skin are on them. Everything else about it stays: what is next to what, its picture, whose bones
function heroes(buf, town) {
  const hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), o = 4 + hl, vec = (j) => Object.fromEntries(Object.entries(j).map(([k, v]) => [k, V(...v)]));
  const read = (at, n, k) => { const q = new Int16Array(buf.slice(o + at, o + at + n * 6)), f = new Float32Array(n * 3); for (let i = 0; i < f.length; i++) f[i] = (q[i] / 32767) * k; return f; };
  const lods = h.lods.map((l, i) => { const g = new THREE.BufferGeometry(), t = town.lods[i]; const F = l.fine, n0 = t.attributes.position.count; if ((F ? F[0] : l.n) !== n0) throw new Error('hero.bin and rider.bin are not of one build'); for (const k in t.attributes) if (k !== 'position' && k !== 'normal') g.setAttribute(k, t.attributes[k]); g.setIndex(t.index);
    if (F) { // the towns' mesh is thin over the chest: more corners there, and which triangles make way for them
      const m = l.n - n0, two = (A, B) => { const a = new A.constructor(A.length + B.length); a.set(A); a.set(B, A.length); return a; }, b = new Uint8Array(buf, o + F[2], m * 8), si = new Uint8Array(m * 4), sw = new Uint8Array(m * 4); for (let i = 0; i < m; i++) for (let c = 0; c < 4; c++) { si[i * 4 + c] = b[i * 8 + c]; sw[i * 4 + c] = b[i * 8 + 4 + c]; }
      g.setAttribute('uv', new THREE.BufferAttribute(two(t.attributes.uv.array, new Uint16Array(buf.slice(o + F[1], o + F[1] + m * 4))), 2, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(two(t.attributes.skinIndex.array, si), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(two(t.attributes.skinWeight.array, sw), 4, true));
      const gone = new Set(new Uint16Array(buf.slice(o + F[4], o + F[4] + F[3] * 2))), I = t.index.array, ix = []; for (let q = 0; q < I.length / 3; q++) if (!gone.has(q)) ix.push(I[q * 3], I[q * 3 + 1], I[q * 3 + 2]); g.setIndex(new THREE.BufferAttribute(two(Uint16Array.from(ix), new Uint16Array(buf.slice(o + F[6], o + F[6] + F[5] * 6))), 1));
    } g.setAttribute('position', new THREE.BufferAttribute(read(l.pos, l.n, 2), 3));
    const [n, a, w] = l.neck, at = new Uint16Array(buf.slice(o + a, o + a + n * 2)), b = new Uint8Array(buf, o + w, n * 8), si = g.attributes.skinIndex.array.slice(), sw = g.attributes.skinWeight.array.slice(); for (let k = 0; k < n; k++) for (let c = 0; c < 4; c++) { si[at[k] * 4 + c] = b[k * 8 + c]; sw[at[k] * 4 + c] = b[k * 8 + 4 + c]; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); // their collar is lower: what was the neck of a suit goes with other bones there
    return shade(g, t); });
  const J = vec(h.joints);
  return { town, turn: h.turn, bones: town.bones, bi: town.bi, glove: town.glove, J, rim: rim(lods[0], J.neck_01), lods, people: Object.fromEntries(Object.entries(h.people).map(([n, j]) => [n, vec(j)])), more: Object.fromEntries(Object.keys(h.lods[0].more).map((n) => [n, h.lods.map((l) => read(l.more[n][0], l.n, l.more[n][1]))])) };
}

// the corners at the edge of the neck, one after the other all the way round
function rim(g, at) {
  const P = g.attributes.position, I = g.index.array, same = new Map(), id = Int32Array.from({ length: P.count }, (_, i) => { const k = `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`; if (!same.has(k)) same.set(k, i); return same.get(k); }), E = new Map();
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = id[I[t + k]], b = id[I[t + ((k + 1) % 3)]], e = a < b ? `${a},${b}` : `${b},${a}`; E.set(e, (E.get(e) || 0) + 1); }
  const by = new Map(), p = V(); for (const [e, n] of E) { if (n !== 1) continue; const [a, b] = e.split(',').map(Number); if (p.fromBufferAttribute(P, a).distanceTo(at) > 0.15) continue; for (const [x, y] of [[a, b], [b, a]]) by.set(x, [...(by.get(x) || []), y]); }
  const o = [by.keys().next().value]; for (;;) { const n = by.get(o[o.length - 1]).find((x) => !o.includes(x)); if (n === undefined) break; o.push(n); }
  const c = o.reduce((a, i) => a.add(p.fromBufferAttribute(P, i)), V()).divideScalar(o.length), turn = (i) => { p.fromBufferAttribute(P, i).sub(c); return Math.atan2(p.x, p.z); }, q = V(); o.sort((a, b) => turn(a) - turn(b)); return o.filter((i, k) => !k || q.fromBufferAttribute(P, i).distanceTo(p.fromBufferAttribute(P, o[k - 1])) > 0.005);
}

// ---- materials ---------------------------------------------------------------
// L (suits.js, `look`): what a suit is made of. stuff: roughness, metal, how deep its
// seams are; mask: how much of the racing cut's stripes, panels and grey is left; patch: mended with what
// there was; skin, legs, shirt: the colours aTint asks for; weave: [threads a metre, how much of them is seen], for a suit of coarse cloth;
// grown: something has grown through the leather, and where the shirt would be (aTint) its threads have met and are felt
// Coarse cloth: threads over and under each other, no two of quite the same yarn, laid on the body from its nearest side, so that they are as
// wide everywhere. Where a thread gets narrower than the picture can hold, only the unevenness of the yarn is left of it, and then nothing.
// Worn (aTint.w: 1 new, less where somebody has rubbed against things) and along every seam and fold the tops of the threads are pale
const LOOM = (lean) => /* glsl */ `
  uniform vec2 uWeave; vec2 wG=vec2(0.0); float wNear=0.0,wH=0.0;
  float yarn(float a,float b){ return fract(sin(a*127.1+b*311.7)*43758.5453); }
  float slub(float id,float y){ float i=floor(y),f=y-i; f=f*f*(3.0-2.0*f); return mix(yarn(id,i),yarn(id,i+1.0),f); }
  float over(vec2 q,float fine,out float tone){ vec2 c=floor(q),f=q-c-0.5; float s=mod(c.x+c.y,2.0)*2.0-1.0; vec2 r=sqrt(max(vec2(0.0),1.0-4.7*f*f)); float a=(0.66+0.34*s*cos(3.1416*f.y))*r.x,b=(0.56-0.42*s*cos(3.1416*f.x))*r.y; bool up=a>b;
    tone=(up?0.62*yarn(c.x,3.0)+0.38*slub(c.x+7.0,q.y*0.16):0.62*yarn(c.y,9.0)+0.38*slub(c.y+91.0,q.x*0.16))-0.3; float ply=0.5+0.5*sin(6.2832*(up?q.y*2.0+f.x*1.7:q.x*2.0+f.y*1.7)); return max(a,b)*(1.0-fine*(1.0-ply)); } // fine: how much of the twist of the yarn is seen
  vec3 cloth(vec3 col,float bare,float rub){
    vec3 n=abs(vGN),p=vGW*uWeave.x,u=dFdx(p),v=dFdy(p); int k=n.x>n.y&&n.x>n.z?0:n.y>n.z?1:2; vec2 q=k==0?p.zy:k==1?p.xz:p.xy,qx=k==0?u.zy:k==1?u.xz:u.xy,qy=k==0?v.zy:k==1?v.xz:v.xy; vec2 w=abs(qx)+abs(qy); float wide=max(w.x,w.y); float amt=uWeave.y*(1.0-bare);
    wNear=amt*(1.0-smoothstep(0.42,0.95,wide)); float mid=amt*(1.0-smoothstep(1.6,3.4,wide)),t,t1; vec2 c=floor(q/3.0); float grain=yarn(c.x,21.0)*0.5+yarn(c.y,33.0)*0.5+0.35*(slub(c.x+5.0,q.y*0.11)+slub(c.y+55.0,q.x*0.11)-1.0);
    col*=1.0+mid*(grain-0.5)*0.75; wH=0.5; wG=vec2(0.0);
    if(wNear>0.01){ float fine=0.3*(1.0-smoothstep(0.08,0.24,wide)); wH=over(q,fine,t); ${lean ? '' : 'wG=vec2(over(q+vec2(0.06,0.0),fine,t1)-wH,over(q+vec2(0.0,0.06),fine,t1)-wH)/0.06; wG=vec2(dot(wG,qx),dot(wG,qy));'} col*=mix(1.0,(0.46+0.74*wH)*(0.72+0.86*t),wNear); }
    float k2=clamp(rub,0.0,1.0)*amt*(0.15+1.05*mix(0.5,wH,wNear))*(0.5+grain); return mix(col,vec3(0.29,0.275,0.2),clamp(k2,0.0,0.8)); }
  vec3 threads(vec3 n){ ${lean ? 'return n;' : ''} if(wNear<0.01) return n; vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),r1=cross(b,n),r2=cross(n,a); float d=dot(a,r1); vec2 h=wG*0.00065*wNear; return normalize(abs(d)*n-sign(d)*(h.x*r1+h.y*r2)); }`;
// What has grown through: the picture of threads (webbing, fixings.js) laid on from three sides, at two sizes. How many of them there are goes with how much
// has grown (much: aTint.z): first single long ones over the leather, then more, then so many that they are felt. There is no other felt than that
const HYPHAE = (lean) => /* glsl */ `
  uniform float uGrown; uniform sampler2D tWeb; float felt=0.0;
  vec4 laid(vec3 p,vec3 w){ return ${lean ? 'w.x>w.y&&w.x>w.z?texture2D(tWeb,p.zy):w.y>w.z?texture2D(tWeb,p.xz+0.37):texture2D(tWeb,p.xy+0.61)' : 'texture2D(tWeb,p.zy)*w.x+texture2D(tWeb,p.xz+0.37)*w.y+texture2D(tWeb,p.xy+0.61)*w.z'}; }
  vec3 grown(vec3 col,float bare,float much){
    vec3 w=pow(abs(vGN),vec3(5.0)); w/=w.x+w.y+w.z; vec4 A=laid(vGW*3.7,w),B=laid(vGW.zxy*6.1+0.2,w.zxy); float k=uGrown*(1.0-bare)*smoothstep(0.03,0.12,much),here=much+0.3*(B.w-0.45)+0.3*(A.w-0.4);
    float a=max(A.x*smoothstep(0.0,0.14,here),B.x*smoothstep(0.1,0.3,here)),b=max(A.y*smoothstep(0.16,0.4,here),B.y*smoothstep(0.26,0.5,here)),c=max(A.z,B.z)*smoothstep(0.34,0.7,here),web=max(a,max(b*0.92,c*0.8));
    felt=smoothstep(0.32,0.85,here)*k; wNear=k; wH=web; wG=vec2(dFdx(web),dFdy(web))*1.6;
    vec3 mat=mix(col,uShirt*vec3(0.4,0.37,0.33)*(0.75+0.75*c),smoothstep(0.16,0.8,here)); return mix(col,mix(mat,uShirt*(0.8+0.75*max(a,b*0.85))+vec3(0.012,0.01,0.004),max(a,max(b*0.92,c*(0.72-0.3*felt)))),k); }`;
const LEATHERS = { stuff: [0.46, 0, 1], mask: [1, 1, 1], patch: 0 };
// The hands are modelled round the thick rubber of a handlebar. Round something thin (swingArm.js) the right one closes: seen along the handle
// (x out of the palm, z to the knuckles) the fingers are bent round it the one way and the thumb the other
const FIST = `
#ifdef USE_SKINNING
uniform float uGrip,uHand; uniform vec3 uGripP; uniform vec4 uGripQ;
vec3 turnQ(vec4 q,vec3 v){ return v+2.0*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void fist(inout vec3 p,inout vec3 n){
  if(uGrip<0.001||dot(skinWeight,vec4(equal(skinIndex,vec4(uHand))))<0.6) return; vec4 back=vec4(-uGripQ.xyz,uGripQ.w); vec3 q=turnQ(back,p-uGripP),m=turnQ(back,n); if(q.x<=0.0) return;
  float a=0.0; if(q.z>0.003) a=min(q.x/0.022,2.5); else if(q.y>0.03) a=-min(q.x/0.03,2.0); if(a==0.0) return;
  float c=cos(a),s=sin(a); vec3 w=vec3(q.z*s,q.y,q.z*c),k=vec3(m.x*c+m.z*s,m.y,m.z*c-m.x*s); p=uGripP+turnQ(uGripQ,mix(q,w,uGrip)); n=turnQ(uGripQ,normalize(mix(m,k,uGrip)));
}
#endif
`;
function suitMat(base, acc, dark, L = LEATHERS, who = null) { // who: a rider's, 'm' or 'f'
  const m = grunge(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, normalMap: who ? D.nrm[who] : T.nrm }), { amt: 0.7, rust: 0, dust: 0.3, scale: 1.3, bump: 0.0008, local: 'bind', art: true, calm: who ? CHEST : null });
  const prev = m.onBeforeCompile, U = { tMask: { value: who ? D.mask[who] : T.mask }, uBase: { value: new THREE.Color(base) }, uAcc: { value: new THREE.Color(acc) }, uDark: { value: new THREE.Color(dark) }, uSkin: { value: new THREE.Color(L.skin ?? 0x7a5138) }, uLegs: { value: new THREE.Color(L.legs ?? base) }, uShirt: { value: new THREE.Color(L.shirt ?? base) }, uStuff: { value: V(...L.stuff) }, uMk: { value: V(...L.mask) }, uPatch: { value: L.patch || 0 }, uUp: { value: 0 }, uGrip: { value: 0 }, uHand: { value: D.bi.hand_r }, uGripP: { value: V() }, uGripQ: { value: new THREE.Quaternion() }, uWeave: { value: new THREE.Vector2(...(L.weave || [0, 0])) }, uGrown: { value: L.grown || 0 }, tWeb: { value: L.grown ? webbing() : T.mask } };
  m.onBeforeCompile = (sh) => {
    prev(sh); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint; varying vec4 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint=aTint;\n#ifdef USE_SKINNING\n{ vec3 nn=normal; fist(transformed,nn); }\n#endif')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef USE_SKINNING\n{ vec3 pp=position; fist(pp,objectNormal); }\n#endif').replace('void main() {', `${FIST}\nvoid main() {`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tMask; uniform vec3 uBase,uAcc,uDark,uSkin,uLegs,uShirt,uStuff,uMk; uniform float uPatch,uUp; varying vec4 vTint;
        vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
        vec3 mended(vec2 p){ vec2 c=floor(p),f=p-c; float a=9.0,b=9.0,id=0.0; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=h2(c+g),r=g+o-f; float d=max(abs(r.x),abs(r.y))*0.6+0.4*length(r); if(d<a){ b=a; a=d; id=o.x*0.7+o.y*0.3; } else if(d<b) b=d; } return vec3(id,b-a,a); }`)
      .replace('void main() {', `${LOOM(lvl.lean)}\n${HYPHAE(lvl.lean)}\nvoid main() {`).replace('triGrime();\n', `vec3 mk=texture2D(tMask,vNormalMapUv).rgb; vec4 nt=texture2D(normalMap,vNormalMapUv); nt.b=mix(max(nt.b,0.3),1.0,uUp*0.45); // folds are deepest in the crouch: standing, they are open
        mk*=uMk; diffuseColor.rgb=mix(mix(mix(uBase,uDark,mk.g),uAcc,mk.r),vec3(0.42,0.39,0.33),mk.b*0.75);
        float seam=0.0; diffuseColor.rgb=mix(diffuseColor.rgb,uShirt,vTint.z); diffuseColor.rgb=mix(diffuseColor.rgb,uLegs*(1.0-0.35*mk.g),vTint.y);
        if(uPatch>0.01){ vec3 q=mended(vNormalMapUv*vec2(17.0,15.0)); float k=uPatch*(1.0-vTint.x); seam=(1.0-smoothstep(0.03,0.09,q.y))*k; diffuseColor.rgb*=1.0+k*(q.x-0.5)*0.85; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.18,0.98,0.78),k*step(0.62,q.x)); diffuseColor.rgb*=1.0-0.55*seam; }
        diffuseColor.rgb=mix(diffuseColor.rgb,uSkin,smoothstep(0.35,0.65,vTint.x)); float bare=smoothstep(0.35,0.65,vTint.x); diffuseColor.rgb*=0.55+0.45*nt.b;
        if(uWeave.y>0.0) diffuseColor.rgb=cloth(diffuseColor.rgb,bare,(1.0-vTint.w)+0.42*smoothstep(0.25,0.75,length(nt.xy*2.0-1.0))+0.4*mk.b);
        if(uGrown>0.0) diffuseColor.rgb=grown(mix(mix(uBase,uDark,mk.g),uLegs,vTint.y)*(0.55+0.45*nt.b),bare,vTint.z); triGrime();\n`)
      .replace('roughnessFactor=clamp(', 'roughnessFactor=mix(mix(uStuff.x,max(uStuff.x,0.8),max(mk.g,max(vTint.y,vTint.z))),0.62,bare); roughnessFactor=mix(roughnessFactor,0.72,gDec); roughnessFactor=clamp(')
      .replace('#include <normal_fragment_maps>', `{ vec3 mn; mn.xy=(nt.xy*2.0-1.0)*1.15*uStuff.z*(1.0-0.75*bare)*(1.0-0.8*felt); mn.z=sqrt(max(0.05,1.0-dot(mn.xy,mn.xy))); normal=normalize(tbn*mn); if(uWeave.y+uGrown>0.0) normal=threads(normal); }`)
      .replace('#include <aomap_fragment>', '{ float ao=nt.b; reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*ao; reflectedLight.directDiffuse*=0.45+0.55*ao; }');
  };
  m.shadowSide = THREE.FrontSide; // the skin nearest the sun casts the shadow: from the far side a low sun would leak into the fold of the hip
  const key = lvl.lean ? 'suit-lean' : 'suit'; m.customProgramCacheKey = () => key; m.userData.paint = U; m.userData.who = who || 't';
  return m;
}
// the same leathers as plain colours, corner by corner: fn(vertex of lods[0], colour out)
const sheets = {}; // by whose they are
const sheetOf = (r) => { const who = r.suit.material.userData.who, M = who === 't' ? [T.mask, T.nrm] : [D.mask[who], D.nrm[who]], px = (im) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 256, 256); return g.getImageData(0, 0, 256, 256).data; }; return (sheets[who] ||= { m: px(M[0].image), n: px(M[1].image) }); };
export function suitPaint(r) {
  const paper = sheetOf(r), { uBase, uAcc, uDark, uSkin, uLegs, uShirt, uStuff, uMk } = r.suit.material.userData.paint, tint = r.lods[0].attributes.aTint, K = uMk.value, uv = r.lods[0].attributes.uv, base = uBase.value, acc = uAcc.value, dark = uDark.value, grey = new THREE.Color().setRGB(0.42, 0.39, 0.33);
  const f = (v, out) => { const x = Math.min(255, Math.max(0, Math.floor(uv.getX(v) * 256))), y = Math.min(255, Math.max(0, Math.floor((1 - uv.getY(v)) * 256))), o = (y * 256 + x) * 4; out.copy(base).lerp(dark, (K.y * paper.m[o + 1]) / 255).lerp(acc, (K.x * paper.m[o]) / 255).lerp(grey, ((K.z * paper.m[o + 2]) / 255) * 0.75); if (tint) out.lerp(uShirt.value, tint.getZ(v)).lerp(uLegs.value, tint.getY(v)).lerp(uSkin.value, tint.getX(v) > 0.5 ? 1 : 0); out.multiplyScalar(0.55 + 0.45 * paper.n[o + 2] / 255); };
  f.rough = Math.max(0.6, uStuff.value.x); return f;
}
const halve = (a, n) => { const m = n / 2, b = new Uint8Array(m * m * 4); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) for (let k = 0; k < 4; k++) { const o = (y * 2 * n + x * 2) * 4 + k; b[(y * m + x) * 4 + k] = (a[o] + a[o + 4] + a[o + n * 4] + a[o + n * 4 + 4] + 2) >> 2; } return b; };
// the same leathers at any point of them, with the mending: fn(u, v, bare, legs, shirt, [r, g, b] out) and how rough it is there
export function suitInk(r, cell = 0) { // cell: metres one look at it stands for, so that a stripe narrower than that is a tint and not a flicker
  const paper = sheetOf(r); paper.half ||= { m: halve(paper.m, 256), n: halve(paper.n, 256) }; paper.low ||= { m: halve(paper.half.m, 128), n: halve(paper.half.n, 128) }; const { m, n } = cell > 0.022 ? paper.low : cell > 0.011 ? paper.half : paper, N = Math.sqrt(m.length / 4), P = r.suit.material.userData.paint, c3 = (k) => [P[k].value.r, P[k].value.g, P[k].value.b], base = c3('uBase'), acc = c3('uAcc'), dark = c3('uDark'), skin = c3('uSkin'), legs = c3('uLegs'), shirt = c3('uShirt'), K = P.uMk.value, S = P.uStuff.value, patch = P.uPatch.value, weave = P.uWeave.value.y, web = P.uGrown.value ? webBlocks() : null, up = P.uUp.value * 0.45, grey = [0.42, 0.39, 0.33], half = Math.max(S.x, 0.8), h2 = (x, y) => { const a = Math.sin(x * 127.1 + y * 311.7) * 43758.5453, b = Math.sin(x * 269.5 + y * 183.3) * 43758.5453; q[0] = a - Math.floor(a); q[1] = b - Math.floor(b); }, q = [0, 0], st = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const f = (u, v, bare, leg, top, out) => {
    const x = Math.min(N - 1, Math.max(0, Math.floor(u * N))), y = Math.min(N - 1, Math.max(0, Math.floor((1 - v) * N))), o = (y * N + x) * 4, a = (K.x * m[o]) / 255, g = (K.y * m[o + 1]) / 255, b = ((K.z * m[o + 2]) / 255) * 0.75, d = Math.max(n[o + 2] / 255, 0.3), ao = d + (1 - d) * up, nude = st(0.35, 0.65, bare); let k = 0, seam = 0, id = 0;
    if (patch > 0.01) { const X = u * 17, Y = v * 15, cx = Math.floor(X), cy = Math.floor(Y); let e0 = 9, e1 = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { h2(cx + i, cy + j); const rx = Math.abs(i + q[0] - X + cx), ry = Math.abs(j + q[1] - Y + cy), e = Math.max(rx, ry) * 0.6 + 0.4 * Math.sqrt(rx * rx + ry * ry); if (e < e0) { e1 = e0; e0 = e; id = q[0] * 0.7 + q[1] * 0.3; } else if (e < e1) e1 = e; } k = patch * (1 - bare); seam = (1 - st(0.03, 0.09, e1 - e0)) * k; }
    const shade = (0.55 + 0.45 * ao) * (0.65 + 0.35 * ao); for (let i = 0; i < 3; i++) { let c = base[i] + (dark[i] - base[i]) * g; c += (acc[i] - c) * a; c += (grey[i] - c) * b; c += (shirt[i] - c) * top; c += (legs[i] * (1 - 0.35 * g) - c) * leg; if (k) { c *= 1 + k * (id - 0.5) * 0.85; if (id > 0.62) c *= 1 + k * (i === 0 ? 0.18 : i === 1 ? -0.02 : -0.22); c *= 1 - 0.55 * seam; } c += (skin[i] - c) * nude; out[i] = c * shade; }
    if (weave) { h2(Math.floor(u * 170), Math.floor(v * 170)); const k = 1 + weave * (1 - nude) * (q[0] - 0.5) * 0.34; out[0] *= k; out[1] *= k; out[2] *= k; } // coarse cloth: no two bits of it alike
    if (web) { const s = (web[(Math.floor(v * 210) & 127) * 128 + (Math.floor(u * 210) & 127)] / 255) * st(0.06, 0.3, top) * (1 - nude); for (let i = 0; i < 3; i++) { const c = out[i] * (1 - 0.32 * top); out[i] = c + (shirt[i] * 1.15 * shade - c) * s * 0.8; } } // threads, a cube wide
    const w = Math.max(g, leg, top); return (S.x + (half - S.x) * w) * (1 - nude) + 0.62 * nude;
  };
  f.metal = 0; return f;
}
const CHEST = [0, 1.065, 0.035, 0.14, 0.21]; // the front of it, as it lies in the crouch: plain leather or plate, whatever they wear
// web: the colour of what has grown through the suit (its shirt). A piece whose finish says it is rougher than there is (r 1.6) is of the same felt, and the threads run on over it
export const kitMat = (calm = null, web = null) => { const m = grunge(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { attr: true, local: 'bind', amt: 0.95, dust: 0.3, scale: 1.1, bump: 0.0012, art: true, calm }); if (web == null) return m;
  const prev = m.onBeforeCompile, key = `kit-web|${lvl.lean}|${calm}`; m.onBeforeCompile = (sh) => { prev(sh); Object.assign(sh.uniforms, { uShirt: { value: new THREE.Color(web) }, uGrown: { value: 1 }, tWeb: { value: webbing() }, uWeave: { value: new THREE.Vector2() } });
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform vec3 uShirt; ${LOOM(lvl.lean)}\n${HYPHAE(lvl.lean)}\nvoid main() {`).replace('triGrime();\n', 'if(vSurf.x>1.5) diffuseColor.rgb=grown(diffuseColor.rgb,0.42,0.85); triGrime();\n').replace('#include <lights_physical_fragment>', 'normal=threads(normal);\n#include <lights_physical_fragment>'); }; m.customProgramCacheKey = () => key; return m; };

// ---- kit building --------------------------------------------------------------
// a limb's own frame: origin at the joint, -y down the bone, +z to the front
const M4 = (o, dn, front) => { const y = dn.clone().normalize().negate(), z = front.clone().addScaledVector(y, -front.dot(y)).normalize(), x = V().crossVectors(y, z); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(o); };
class Kit {
  constructor(fig = null, body = undefined, M = T) { this.list = []; this.fig = fig; this.body = body; this.D = M; } // fig: whose body it is for (physique.js); all but the straps is made on the standard one and moved. body: what they have on, the straps go round that

  // rigid on one bone, modelled in a local frame
  on(bone, F, build, own = false) { // own: F is on this rider's body already, and what is built there was cut to it
    const K = new Mold(); build(K); if (!K.parts.length) return;
    const g = mergeAll(K.parts); if (F) g.applyMatrix4(F);
    const n = g.attributes.position.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = D.bi[bone]; sw[i * 4] = 255; }
    if (own) g.userData = { ...g.userData, cut: true, limp: true }; this.push(g, si, sw); // limp: when they stand up it goes along with the leg, like cloth
  }

  // something over a shoulder, modelled round its joint for a body that reaches `r` from
  // it. Laid on the body that is there, `lift` off it, and moved by what lies under it
  cap(dome, F, r, build, lift = 0.002) {
    const K = new Mold(); build(K); if (!K.parts.length) return;
    const g = mergeAll(K.parts), P = g.attributes.position, N = g.attributes.normal, n = P.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), p = V(), out = { R: 0, w: new Float32Array(5), own: null };
    const sharp = () => { const c = new THREE.BufferGeometry(); c.setAttribute('position', P); c.setIndex(g.index); c.computeVertexNormals(); return c.attributes.normal; }, n0 = sharp().clone();
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(P, i); const l = p.length() || 1; dome(p.divideScalar(l), out); p.multiplyScalar(out.R + lift + Math.max(0, l - r)); P.setXYZ(i, p.x, p.y, p.z);
      const o = [0, 1, 2, 3, 4].sort((a, b) => out.w[b] - out.w[a]), sum = o.slice(0, 4).reduce((a, k) => a + out.w[k], 0) || 1; let left = 255; for (let c = 3; c >= 0; c--) { const w = c ? Math.round((out.w[o[c]] / sum) * 255) : left; si[i * 4 + c] = out.own[o[c]]; sw[i * 4 + c] = w; left -= w; }
    }
    const n1 = sharp(); for (let i = 0; i < n; i++) { p.set(N.getX(i) + n1.getX(i) - n0.getX(i), N.getY(i) + n1.getY(i) - n0.getY(i), N.getZ(i) + n1.getZ(i) - n0.getZ(i)).normalize(); N.setXYZ(i, p.x, p.y, p.z); }
    g.applyMatrix4(F); this.push(g, si, sw);
  }

  push(g, si, sw) { g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); this.list.push(g); }

  // a strap cut from the leathers' true cross-section, so it always fits:
  // slice the body with a plane, push the loop out, give it width
  strap(o, nrm, bones, w, t, f, gap = 0.002, own = false, see = bones) { // own: goes with these bones and no other, however the limb below it swings. see: of whose skin it is cut
    const f0 = this.fig, body = this.body || f0?.lods[0] || this.D.lods[0]; if (f0) { const m = f0.map[bones[0]], [b, sd] = bones[0].split('_'), next = this.D.town && LIMB[b] && `${LIMB[b]}_${sd}`; if (next) { const d = this.D.J[next].clone().sub(this.D.J[bones[0]]), k = o.clone().sub(this.D.J[bones[0]]).dot(d) / d.lengthSq(), l = d.length(); nrm = d.copy(f0.J[next]).sub(f0.J[bones[0]]); w *= Math.min(1.05, nrm.length() / l); o = f0.J[bones[0]].clone().addScaledVector(nrm, k); } else o = o.clone().sub(this.D.J[bones[0]]).applyMatrix4(m.A).add(m.j); } // a strap is pulled tight round whoever wears it, and on a limb it lies as far down as on the average man's, by the length of the limb
    if (this.D.town) return this.cinch(o, nrm.clone().normalize(), bones, see, w, t, f, gap, own, body, !!f0);
    const L = section(o, nrm.clone().normalize(), bones, null, body); if (!L) return null;
    let edge = null; // how far the body falls away under the lower and the upper rim
    if (own) {
      const ok = new Set(bones.map((b) => D.bi[b])), home = D.bi[bones[0]], n = nrm.clone().normalize(); L.si = L.si.map((r) => r.map((b) => (ok.has(b) ? b : home)));
      edge = [-1, 1].map((s) => { const m = L.c.clone().addScaledVector(n, s * w / 2), E = section(m, n, bones, m, body), k = L.R.length, d = L.R.map((R, i) => (E ? Math.max(-0.03, Math.min(0.006, E.R[i] - R)) : 0)); return d.map((_, i) => (d[(i + k - 2) % k] + d[(i + k - 1) % k] + d[i] * 2 + d[(i + 1) % k] + d[(i + 2) % k]) / 6); });
    }
    const N = L.pts.length, pos = [], idx = [], si = new Uint8Array(N * 16), sw = new Uint8Array(N * 16), ax = nrm.clone().normalize();
    for (let i = 0; i < N; i++) {
      const p = L.pts[i], out = L.out[i], q = [[-w / 2, gap - 0.004], [-w / 2 * 0.82, gap + t], [w / 2 * 0.82, gap + t], [w / 2, gap - 0.004]];
      q.forEach(([a, b0], k) => { const b = b0 + (edge ? edge[k >> 1][i] * (k % 3 ? 0.82 : 1) : 0); pos.push(p.x + ax.x * a + out.x * b, p.y + ax.y * a + out.y * b, p.z + ax.z * a + out.z * b); for (let c = 0; c < 4; c++) { si[(i * 4 + k) * 4 + c] = L.si[i][c]; sw[(i * 4 + k) * 4 + c] = L.sw[i][c]; } });
      for (let k = 0; k < 3; k++) { const a = i * 4 + k, b = ((i + 1) % N) * 4 + k; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const K = new Mold(); K.add(g, f); this.push(K.parts[0], si, sw); K.parts[0].userData.cut = !!f0; return L;
  }

  // a rider's: pulled tight over muscle. It is cut from the body at both its edges and in the middle, so it lies flat all across and nothing
  // comes through it, and its edges are edges: they share no corner with the face
  cinch(o, n, bones, see, w, t, f, gap, own, body, fitted) {
    const tie = { o: o.clone(), n: n.clone(), bones, see, w, t, gap, own, most: this.most || 0 }, lay = this.lay, q = cinched(tie, body); if (!q) return null; lay?.(q); const { L, pos, idx, high, si, sw } = q;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const K = new Mold(); K.add(g, f); this.push(K.parts[0], si, sw); L.anew = (S) => { S.done ||= new Map(); if (!S.done.has(tie)) { const z = cinched({ ...tie, o: S.go(bones[0], tie.o, 1), n: S.go(bones[0], tie.n, 0) }, S.body); if (z) lay?.(z, S.fit); S.done.set(tie, z); } return S.done.get(tie); }; L.home = bones[0]; K.parts[0].userData = { ...K.parts[0].userData, cut: fitted, high, again: L.anew }; return L;
  }
  // something small and hard on such a strap, on the side of the body that faces d (or at its point number d): it goes where the strap goes, and is found again on whoever stands up
  // (from: with a number, the side of the body it is counted from. A strap is a ring, and does not begin at the same spot on everybody)
  hang(L, d, g, f, h, from = null) {
    const at = (l, d) => { const v = d.clone().addScaledVector(l.n, -d.dot(l.n)).normalize(), p = V(); let k = 0, best = -9; l.pts.forEach((q, i) => { const c = p.subVectors(q, l.c).normalize().dot(v); if (c > best) { best = c; k = i; } }); return k; };
    const P0 = g.attributes.position.array.slice(), put = (l, k) => { const z = l.out[k], y = l.n.clone().addScaledVector(z, -l.n.dot(z)).normalize(), m = new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z).setPosition(l.pts[k].clone().addScaledVector(z, h)), a = new THREE.BufferAttribute(P0.slice(), 3); a.applyMatrix4(m); return [a.array, m]; };
    const n = P0.length / 3, all = (r) => { const o = new Uint8Array(n * 4); for (let i = 0; i < n * 4; i++) o[i] = r[i % 4]; return o; }, K = new Mold(), num = typeof d === 'number', round = (l) => l.at[l.pts.length - 1] + l.pts[0].distanceTo(l.pts[l.pts.length - 1]), way = (l, k, o) => { const R = round(l); return (((l.at[k] - l.at[at(l, o)]) / R) % 1 + 1) % 1; }, k0 = num ? d : at(L, d), far = num ? way(L, d, from) : 0; g.applyMatrix4(put(L, k0)[1]); K.add(g, f); this.push(K.parts[0], all(L.si[k0]), all(L.sw[k0])); K.parts[0].userData = { ...K.parts[0].userData, cut: true, again: (S) => { const q = L.anew(S); if (!q) return q; let k = 0; if (num) { const o = S.go(L.home, from, 0); let best = 9; q.L.pts.forEach((_, i) => { const e = Math.abs(way(q.L, i, o) - far), c = Math.min(e, 1 - e); if (c < best) { best = c; k = i; } }); } else k = at(q.L, S.go(L.home, d, 0)); return { pos: put(q.L, k)[0], si: all(q.L.si[k]), sw: all(q.L.sw[k]) }; } };
  }

  // what a suit ends in at the neck. It is laid on the edge of the very suit it belongs to, each corner of it with one of the suit's.
  // high(a): how far up it stands, a 0 the throat, PI the back; without: a rolled edge
  collar(f, high = null, { out = 0.004, t = 0.003, flare = 0.1 } = {}) {
    const R = this.D.rim, g0 = this.body, P = g0.attributes.position, J = this.fig?.J || this.D.J, up = V().subVectors(J.head, J.neck_01).normalize(), n = R.length, C = high ? 6 : 6, pos = [], idx = [], at = [], p = V(), c = V(); for (const i of R) c.add(p.fromBufferAttribute(P, i)); c.divideScalar(n);
    R.forEach((i) => { const q = V().fromBufferAttribute(P, i), d = q.clone().sub(c); d.addScaledVector(up, -d.dot(up)).normalize(); const h = high ? high(Math.acos(THREE.MathUtils.clamp(d.z / Math.hypot(d.z, d.x), -1, 1))) : 0; // across it: up the outside, over the edge, down the inside
      const ring = high ? [[-0.006, 0.0012], [0, out], [h, out + h * flare], [h, out + h * flare], [h, out + h * flare - t], [-0.004, -0.001]] : Array.from({ length: C }, (_, k) => { const a = (k / C) * Math.PI * 2; return [0.0004 + 0.0026 * Math.sin(a), 0.001 + 0.003 * Math.cos(a)]; }); // the neck is round and the edge has corners: it is thick enough to cover what comes between two of them
      for (const [y, x] of ring) { pos.push(q.x + up.x * y + d.x * x, q.y + up.y * y + d.y * x, q.z + up.z * y + d.z * x); at.push(i); } });
    for (let i = 0; i < n; i++) for (let k = 0; k < (high ? C - 1 : C); k++) { if (high && k === 2) continue; const a = i * C + k, b = ((i + 1) % n) * C + k, a1 = i * C + ((k + 1) % C), b1 = ((i + 1) % n) * C + ((k + 1) % C); idx.push(a, b, a1, b, b1, a1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); { const k = high ? 1 : 0, N = g.attributes.normal; p.fromBufferAttribute(P, R[0]).sub(c); if (N.getX(k) * p.x + N.getY(k) * p.y + N.getZ(k) * p.z < 0) { const x = g.index.array; for (let e = 0; e < x.length; e += 3) { const q = x[e]; x[e] = x[e + 1]; x[e + 1] = q; } g.computeVertexNormals(); } }
    const K = new Mold(); K.add(g, f); const SI = g0.attributes.skinIndex.array, SW = g0.attributes.skinWeight.array, si = new Uint8Array(at.length * 4), sw = new Uint8Array(at.length * 4); at.forEach((i, k) => { for (let e = 0; e < 4; e++) { si[k * 4 + e] = SI[i * 4 + e]; sw[k * 4 + e] = SW[i * 4 + e]; } });
    this.push(K.parts[0], si, sw); Object.assign(K.parts[0].userData, { cut: true, at });
  }

  // hair or cloth lying from the helmet down the back: neck at the top, chest at the end
  trail(pts, r, flat, f) {
    const K = new Mold(), c = tube(pts, r, 40, 8); if (flat < 1) { const P = c.attributes.position; for (let i = 0; i <= 40; i++) { let y = 0; for (let j = 0; j < 8; j++) y += P.getY(i * 9 + j) / 8; for (let j = 0; j <= 8; j++) P.setY(i * 9 + j, y + (P.getY(i * 9 + j) - y) * flat); } c.computeVertexNormals(); }
    K.add(c, f); const g = K.parts[0], n = g.attributes.position.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { const t = Math.min(1, Math.floor(i / 9) / 40 * 1.4), w = Math.round(t * 255); si[i * 4] = D.bi.neck_01; sw[i * 4] = 255 - w; si[i * 4 + 1] = D.bi.spine_03; sw[i * 4 + 1] = w; }
    this.push(g, si, sw);
  }

  mesh(mat, skel) {
    const g = mergeAll(this.list), done = []; let n = 0; for (const p of this.list) { const c = p.attributes.position.count; if (p.userData.cut) done.push([n, n + c]); n += c; } if (this.fig) this.fig.wear(g, -1, done);
    // for standing up (physique.js, upright): what is one stiff strap, how high it lies, what goes with one corner of the suit, and what is cut again on the body that stands there
    if (this.D.town) { g.userData.straps = []; let o = 0; for (const p of this.list) { const c = p.attributes.position.count; if (p.userData.cut && !p.userData.limp) g.userData.straps.push([o, o + c]); if (p.userData.cut && !p.userData.limp && !p.userData.grown) (g.userData.plates ||= []).push(o, o + c); if (p.userData.high) g.userData.over.set(p.userData.high, o); if (p.userData.again) (g.userData.again ||= []).push([o, p.userData.again]); if (p.userData.sits) (g.userData.sits ||= []).push([o, o + c, ...p.userData.sits]); if (p.userData.at) (g.userData.at ||= new Int32Array(n).fill(-1)).set(p.userData.at, o); o += c; } }
    const m = new THREE.SkinnedMesh(g, mat); m.castShadow = m.receiveShadow = true; m.bind(skel, new THREE.Matrix4()); return m;
  }
}
const mergeAll = (parts) => mergeGeometries(parts.map((p) => { if (!(p.index.array instanceof Uint32Array)) p.setIndex(new THREE.BufferAttribute(Uint32Array.from(p.index.array), 1)); return p; }));

// where the corners of a strap lie that is tied round `body`: again when its rider gets off (physique.js)
function cinched({ o, n, bones, see, w, t, gap, own, most }, body) {
  const M = hull(o, n, see, body); if (!M) return null; const N = /^(upperarm|lowerarm|hand|calf)/.test(bones[0]) ? 22 : /^thigh/.test(bones[0]) ? 26 : 40, L = along(M, n, N), at = (w > 0.03 && bones.length > 5 ? [-0.5, -0.17, 0.17, 0.5] : w > 0.036 ? [-0.5, 0, 0.5] : [-0.5, 0.5]).map((k) => k * w), ok = new Set(bones.map((b) => D.bi[b])), home = D.bi[bones[0]]; if (own) L.si = L.si.map((r) => r.map((b) => (ok.has(b) ? b : home)));
  const R = L.pts.map((p) => p.distanceTo(L.c)), mid = R.slice().sort((a, b) => a - b)[N >> 1], q3 = V(), far = R.map((r) => (most ? mid * most - r : 9)), E = at.map((a) => { const H = a ? hull(q3.copy(o).addScaledVector(n, a).clone(), n, see, body) : null; return L.pts.map((p, i) => Math.min(far[i], a ? (H ? Math.max(-0.03, Math.min(0.045, out(H, q3.copy(p).addScaledVector(n, a), L.out[i]))) : 0) : 0)); });
  const lie = L.pts.map((_, i) => 1 / Math.hypot(1, (E[E.length - 1][i] - E[0][i]) / w)), thin = L.pts.map((_, i) => (at.length > 3 ? (lie[(i + N - 1) % N] + lie[i] * 2 + lie[(i + 1) % N]) / 4 : 1)), skin = (i, a) => { let k = 0; while (k < at.length - 2 && a > at[k + 1]) k++; const f = (a - at[k]) / (at[k + 1] - at[k]); return E[k][i] * (1 - f) + E[k + 1][i] * f; }; // where it crosses a slope it keeps its width along the skin, not along the plane's normal
  const q = [[0, -w / 2, -0.003], [0, 0.0008 - w / 2, gap + t], ...at.map((a, i) => [i, a * (1 - 0.0016 / w), gap + t]), [at.length - 1, w / 2 - 0.0008, gap + t], [at.length - 1, w / 2, -0.003]], C = q.length, pos = [], idx = [], high = [], si = new Uint8Array(N * C * 4), sw = new Uint8Array(N * C * 4);
  for (let i = 0; i < N; i++) { const d = L.out[i], p = L.pts[i]; q.forEach(([e, a0, h], k) => { const a = a0 * thin[i], r = (thin[i] < 1 ? skin(i, a) : E[e][i]) + h; high.push(h); pos.push(p.x + n.x * a + d.x * r, p.y + n.y * a + d.y * r, p.z + n.z * a + d.z * r); for (let c = 0; c < 4; c++) { si[(i * C + k) * 4 + c] = L.si[i][c]; sw[(i * C + k) * 4 + c] = L.sw[i][c]; } }); for (let k = 0; k < C - 1; k++) { if (k === 1 || k === C - 3) continue; const a = i * C + k, b = ((i + 1) % N) * C + k; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  L.n = n; L.pts = L.pts.map((p, i) => p.clone().addScaledVector(L.out[i], (E[0][i] + E[at.length - 1][i]) / 2)); return { L, pos, idx, high, si, sw };
}
// the way of something pulled tight round the body at that height: over what stands out furthest and straight across the hollows between
function hull(o, n, bones, g) {
  const S = crossed(o, n, bones, g); if (S.length < 8) return null; const u = V(Math.abs(n.x) > 0.8 ? 0 : 1, Math.abs(n.x) > 0.8 ? 1 : 0, 0); u.addScaledVector(n, -u.dot(n)).normalize(); const w = V().crossVectors(n, u), r = V(), Q = S.map(({ q, i }) => { r.subVectors(q, o); return [r.dot(u), r.dot(w), i]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), half = (l) => { const h = []; for (const p of l) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; }; return { o, u, w, Q, H: [...half(Q), ...half(Q.slice().reverse())], g };
}
// how far such a line lies from p, looking along d
function out({ o, u, w, H }, p, d) {
  const x = V().subVectors(p, o), px = x.dot(u), py = x.dot(w), dx = d.dot(u), dy = d.dot(w); let best = 9; for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length], ex = b[0] - a[0], ey = b[1] - a[1], det = dx * ey - dy * ex; if (Math.abs(det) < 1e-12) continue; const ax = a[0] - px, ay = a[1] - py, s = (ax * dy - ay * dx) / det, t = (ax * ey - ay * ex) / det; if (s >= -1e-6 && s <= 1 + 1e-6 && Math.abs(t) < Math.abs(best)) best = t; } return best === 9 ? 0 : best;
}
// N points along it, closer together where it turns: where, which way is out, whose bones that goes with
function along({ o, u, w, Q, H, g }, n, N) {
  const m = H.length, D0 = 160, len = H.map((p, i) => Math.hypot(H[(i + 1) % m][0] - p[0], H[(i + 1) % m][1] - p[1])), all = len.reduce((a, b) => a + b, 0), P = []; let first = 0; H.forEach((p, i) => { if (p[0] - Math.abs(p[1]) * 0.01 > H[first][0]) first = i; }); let i = first, s = 0; for (let k = 0; k < D0; k++) { while (s + len[i] < (all * k) / D0 && P.length) { s += len[i]; i = (i + 1) % m; } const f = Math.min(1, ((all * k) / D0 - s) / (len[i] || 1)), a = H[i], b = H[(i + 1) % m]; P.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
  const O = P.map((_, k) => { let x = 0, y = 0; for (const [d, c] of [[2, 1], [4, 1], [6, 1]]) { const a = P[(k + D0 - d) % D0], b = P[(k + d) % D0], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; x += (c * (b[1] - a[1])) / l; y -= (c * (b[0] - a[0])) / l; } const l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  const M = [0]; for (let k = 0; k < D0; k++) { const a = O[k], b = O[(k + 1) % D0]; M.push(M[k] + 0.6 / D0 + (0.4 * Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]))) / (2 * Math.PI)); }
  const x = P.map((p) => p[0]), y = P.map((p) => p[1]), at = (a, b) => o.clone().addScaledVector(u, a).addScaledVector(w, b), L = { c: at((Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2), pts: [], out: [], si: [], sw: [], at: [] }, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array;
  for (let j = 0, k = 0; j < N; j++) { const v = (M[D0] * j) / N; while (M[k + 1] < v) k++; const f = (v - M[k]) / (M[k + 1] - M[k]), a = P[k], b = P[(k + 1) % D0], c = O[k], d = O[(k + 1) % D0], px = a[0] + (b[0] - a[0]) * f, py = a[1] + (b[1] - a[1]) * f; let near = 0, best = 9; for (const q of Q) { const l = (q[0] - px) ** 2 + (q[1] - py) ** 2; if (l < best) { best = l; near = q[2]; } }
    L.pts.push(at(px, py)); L.out.push(u.clone().multiplyScalar(c[0] + (d[0] - c[0]) * f).addScaledVector(w, c[1] + (d[1] - c[1]) * f).normalize()); L.at.push((all * (k + f)) / D0); L.si.push([0, 1, 2, 3].map((e) => SI[near * 4 + e])); L.sw.push([0, 1, 2, 3].map((e) => SW[near * 4 + e])); }
  return L;
}

function crossed(o, n, bones, g) { // every place where the plane at o cuts that body, and a corner next to it
  const P = g.attributes.position, I = g.index.array, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, ok = new Set(bones.map((b) => D.bi[b])), S = [], legs = [D.bi.thigh_l, D.bi.thigh_r], belt = legs.every((b) => ok.has(b));
  const dom = (i) => { let b = 0; for (let k = 1; k < 4; k++) if (SW.array[i * 4 + k] > SW.array[i * 4 + b]) b = k; return SI.array[i * 4 + b]; };
  const p = [V(), V(), V()];
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]]; if (!v.every((i) => { const b = dom(i); if (!ok.has(b)) return false; if (!belt || !legs.includes(b)) return true; let w = 0; for (let k = 0; k < 4; k++) if (legs.includes(SI.array[i * 4 + k])) w += SW.array[i * 4 + k]; return w < 178; })) continue; // a belt goes round the hips, not round the thighs that are drawn up in front of them
    v.forEach((i, k) => p[k].fromBufferAttribute(P, i)); const d = p.map((q) => q.clone().sub(o).dot(n));
    for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; if (d[k] * d[m] < 0) { const f = d[k] / (d[k] - d[m]); const q = p[k].clone().lerp(p[m], f), i = f < 0.5 ? v[k] : v[m]; S.push({ q, i }); } }
  }
  return S;
}
function section(o, n, bones, mid = null, g = D.lods[0]) { // mid: measure from here, to lay one cut over another
  const S = crossed(o, n, bones, g), c = V(), SI = g.attributes.skinIndex, SW = g.attributes.skinWeight; for (const { q } of S) c.add(q);
  if (S.length < 8) return null; if (mid) c.copy(mid); else c.divideScalar(S.length);
  const u = V(Math.abs(n.x) > 0.8 ? 0 : 1, Math.abs(n.x) > 0.8 ? 1 : 0, 0).addScaledVector(n, 0); u.addScaledVector(n, -u.dot(n)).normalize(); const w = V().crossVectors(n, u), N = 40, bin = new Array(N).fill(null);
  for (const s of S) { const r = s.q.clone().sub(c), a = Math.atan2(r.dot(w), r.dot(u)), k = ((Math.round((a / (2 * Math.PI)) * N) % N) + N) % N, R = r.length(); if (!bin[k] || R > bin[k].R) bin[k] = { R, i: s.i }; }
  for (let k = 0; k < N; k++) if (!bin[k]) { let a = 1; while (!bin[(k + a) % N] && !bin[(k - a + N) % N]) a++; bin[k] = { ...(bin[(k + a) % N] || bin[(k - a + N) % N]) }; }
  const out = { c, R: [], pts: [], out: [], si: [], sw: [] };
  for (let k = 0; k < N; k++) { // webbing spans hollows instead of sinking into them
    const R = Math.max(bin[k].R, (bin[(k + 1) % N].R + bin[(k + N - 1) % N].R) / 2, (bin[(k + 2) % N].R + bin[(k + N - 2) % N].R) / 2 * 0.99), a = (k / N) * 2 * Math.PI, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
    out.R.push(R); out.pts.push(c.clone().addScaledVector(d, R)); out.out.push(d); const i = bin[k].i; out.si.push([0, 1, 2, 3].map((x) => SI.array[i * 4 + x])); out.sw.push([0, 1, 2, 3].map((x) => SW.array[i * 4 + x]));
  }
  return out;
}

// seats: where the body and its contact points live on each machine
// rest: the point on top of the footrest the sole lies on. sole: how far the toes point up, radians (0: flat). at: which
// part of the sole lies there, metres ahead of the ankle: 0.12 the ball, 0.03 the arch, -0.05 the heel. From these the
// ankle follows, so a boot is always on its rest and never hovers over it. foot, toe: the same said by hand
// aside: a tank too broad to lie the outside arm and thigh along. How far that knee and that elbow go out instead, and up; how much of the way across the hips go;
// lie: how much higher the chest stays then; wide: thick and short legs spread that much more round it; arms (worked out): how much thicker than others', so high he holds a gun over the bars; over: how high the shoulder has to be for that;
// boot: the pegs are low, so in a bend the inside boot goes that far in on its peg, its toes up, its outer edge up and its toes in, radians
// wall: 0..1, how firmly a high back rest holds the body: it neither slides about nor folds over the bars
const SEAT = {
  sport: { hip: V(0, 0.9, -0.33), pel: -0.08, chest: -0.08, rest: V(0.232, 0.369, -0.195), sole: -0.06, at: 0.1, grip: V(0.32, 0.962, 0.316), knee: V(0.36, 0.45, 1), elbow: V(0.62, -0.78, -0.2), crouch: 0.42, down: V(0.42, 0.09, -0.2), wrist: 0 },
  cross: { hip: V(0, 0.985, -0.27), pel: -0.2, chest: -0.26, rest: V(0.22, 0.393, -0.08), sole: -0.04, at: 0.07, grip: V(0.31, 1.058, 0.375), knee: V(0.34, 0.3, 1), elbow: V(0.72, -0.72, -0.2), crouch: 0.44, down: V(0.4, 0.09, -0.12), wrist: -0.1 },
  stroke: { hip: V(0, 0.79, -0.34), pel: -0.06, chest: -0.04, rest: V(0.2, 0.3155, -0.24), sole: -0.03, at: 0.1, grip: V(0.303, 0.901, 0.256), knee: V(0.33, 0.4, 1), elbow: V(0.72, -0.68, -0.18), crouch: 0.36, down: V(0.38, 0.09, -0.2), wrist: 0 },
  akira: { hip: V(0, 0.852, -0.375), pel: -0.08, chest: 0, rest: V(0.235, 0.288, -0.03), sole: 0, at: 0.06, grip: V(0.308, 0.928, 0.295), knee: V(0.34, 0.4, 1), elbow: V(0.7, -0.7, -0.2), crouch: 0.46, down: V(0.42, 0.09, -0.12), wrist: 0.02 },
  // customs.js. Feet forward and hands high on the cruisers, folded up on the racers
  rat: { hip: V(0, 0.8, -0.44), pel: -0.3, chest: -0.34, rest: V(0.255, 0.379, 0.334), sole: 0.5, at: 0.03, grip: V(0.375, 1.17, 0.23), sweep: 0.2, knee: V(0.46, 0.85, 0.6), elbow: V(0.3, -0.95, -0.1), crouch: -0.14, down: V(0.42, 0.09, -0.08), wrist: -0.42 }, // sits up and hangs on
  bob: { hip: V(0, 0.795, -0.36), pel: -0.12, chest: -0.1, rest: V(0.258, 0.345, 0.06), sole: 0.1, at: 0.05, grip: V(0.32, 0.937, 0.322), knee: V(0.42, 0.7, 0.8), elbow: V(0.6, -0.8, -0.2), crouch: 0.38, down: V(0.4, 0.09, -0.1), wrist: 0.02 },
  fat: { hip: V(0, 0.75, -0.38), pel: -0.16, chest: -0.16, rest: V(0.29, 0.288, 0.12), sole: 0.06, at: 0.03, grip: V(0.34, 0.955, 0.282), knee: V(0.5, 0.8, 0.7), elbow: V(0.66, -0.74, -0.2), crouch: 0.36, down: V(0.44, 0.09, -0.1), wrist: 0.05 },
  motard: { hip: V(0, 0.795, -0.355), pel: 0.04, chest: 0.06, rest: V(0.226, 0.3405, -0.402), sole: -0.14, at: 0.1, grip: V(0.25, 0.746, 0.4345), knee: V(0.42, 0.2, 1), elbow: V(0.5, -0.86, -0.12), crouch: 0.54, down: V(0.42, 0.09, -0.26), wrist: 0.05 },
  board: { hip: V(0, 0.945, -0.38), pel: 0.06, chest: 0.1, rest: V(0.2, 0.412, -0.17), sole: -0.14, at: 0.11, grip: V(0.295, 0.8, 0.345), knee: V(0.24, 0.25, 1), elbow: V(0.5, -0.86, -0.14), crouch: 0.5, down: V(0.38, 0.09, -0.24), wrist: 0.08 },
  saint: { hip: V(0, 0.83, -0.4), pel: 0.04, chest: 0.06, rest: V(0.205, 0.352, -0.2), sole: -0.14, at: 0.11, grip: V(0.285, 0.838, 0.375), knee: V(0.26, 0.3, 1), elbow: V(0.48, -0.87, -0.12), crouch: 0.52, down: V(0.38, 0.09, -0.26), wrist: 0.05 },
  regent: { hip: V(0, 0.8, -0.38), pel: 0.04, chest: 0.08, rest: V(0.25, 0.333, -0.195), sole: -0.1, at: 0.1, grip: V(0.27, 0.79, 0.385), knee: V(0.34, 0.32, 1), elbow: V(0.5, -0.86, -0.14), crouch: 0.54, down: V(0.42, 0.09, -0.22), wrist: 0.05 },
  fever: { hip: V(0, 0.61, -0.31), pel: -0.45, chest: -1.36, rest: V(0.27, 0.36, 0.566), sole: 0.65, at: 0.06, grip: V(0.27, 0.891, 0.142), knee: V(0.55, 1, 0.3), elbow: V(0.7, -0.7, -0.1), crouch: 0, down: V(0.42, 0.09, 0.1), wrist: 0.05, wall: 0.8 }, // hips and back against the wall, shoulders on the pad, legs out in front
  volt: { hip: V(0, 0.84, -0.4), pel: 0.04, chest: 0.06, rest: V(0.245, 0.332, -0.16), sole: -0.14, at: 0.1, grip: V(0.27, 0.876, 0.38), knee: V(0.34, 0.32, 1), elbow: V(0.48, -0.87, -0.12), crouch: 0.54, down: V(0.42, 0.09, -0.26), wrist: 0.03 },
  // bitoBikes.js
  milk: { hip: V(0, 0.862, -0.365), pel: 0.03, chest: 0.05, rest: V(0.232, 0.373, -0.2), sole: -0.14, at: 0.11, grip: V(0.283, 0.888, 0.397), knee: V(0.3, 0.3, 1), elbow: V(0.5, -0.86, -0.12), crouch: 0.47, down: V(0.4, 0.09, -0.24), wrist: 0.03 },
  tissue: { hip: V(0, 0.8, -0.39), pel: 0.05, chest: 0.11, rest: V(0.2, 0.351, -0.214), sole: -0.14, at: 0.11, grip: V(0.277, 0.79, 0.406), knee: V(0.28, 0.3, 1), elbow: V(0.48, -0.87, -0.12), crouch: 0.52, down: V(0.38, 0.09, -0.26), wrist: 0.05 },
  nature: { hip: V(0, 0.862, -0.375), pel: 0.02, chest: 0.05, rest: V(0.232, 0.375, -0.29), sole: -0.14, at: 0.11, grip: V(0.264, 0.884, 0.356), knee: V(0.3, 0.3, 1), elbow: V(0.5, -0.86, -0.12), crouch: 0.43, down: V(0.42, 0.09, -0.26), wrist: -0.22 },
  ten: { hip: V(0, 0.675, -0.410), pel: 0.05, chest: -0.06, rest: V(0.222, 0.285, -0.348), sole: -0.14, at: 0.10, grip: V(0.2695, 0.806, 0.3365), knee: V(0.38, 0.25, 1), elbow: V(0.56, -0.80, -0.20), crouch: 0.38, down: V(0.38, 0.09, -0.26), wrist: -0.20, aside: { knee: 0.26, elbow: 0.3, up: 0.35, slide: 0.7, lie: 0.1, wide: 1.2, over: 0.985, boot: [0.003, 0.15, 0.20, 0.15] } },
};
// the boot's outer edge from the ankle: x outward, y up, z to the toe
const EDGE = [[0.034, -0.095, -0.075], [0.034, -0.095, 0.02], [0.049, -0.096, 0.13], [0.034, -0.087, 0.205], [0.056, -0.062, 0.15], [0.049, -0.05, 0.13], [0.044, -0.028, -0.045]];
// where the ankle is, and how the boot is turned, when its sole lies on the footrest
function stand(seat, J) {
  if (!seat.rest) return seat; const toe = V().subVectors(J.ball_l, J.foot_l).normalize(), rx = Math.asin(toe.y) - (seat.sole || 0), xx = V(1, 0, 0).addScaledVector(toe, -toe.x).normalize();
  const under = V(0, -0.096, seat.at ?? 0.08).applyMatrix4(new THREE.Matrix4().makeBasis(xx, V().crossVectors(toe, xx), toe)), c = under.clone().applyQuaternion(E3(rx, 0, 0, new THREE.Quaternion()));
  return { ...seat, foot: seat.rest.clone().sub(c), toe: rx, under };
}
const LIMB = { upperarm: 'lowerarm', lowerarm: 'hand', thigh: 'calf', calf: 'foot' };
const tapes = new WeakMap(), measured = (D, J, g) => { if (!tapes.has(g)) tapes.set(g, fitted({ bones: D.bones, bi: D.bi, town: D.town, lods: [g], J, ref: null })); return tapes.get(g); }; // the measure of one body in one suit, taken once
export const NECK = 0.92; // how much of the neck shows. Riding low it goes down between the shoulders
const HOLD = V(0.255, 0.985, 0.41); // the bar inside the bind pose's fists

// look (optional, see physique.js): another body, helmet, scarf, braid
export function buildRider(colors, M, style, look = null) {
  if (!D) throw new Error('loadRider() has not finished');
  const J = D.J, seat = stand(SEAT[style] || SEAT.sport, J), group = new THREE.Group(), bones = {};
  const cut = suitOf(look), body = look?.build || PLAIN, sx = body.bust ? 'f' : 'm', fig = figure(D, body), Jf = fig.J, lods = cut ? cutBody(D, fig, look.suit, cut) : fig.lods; if (seat.aside) seat.knee = seat.knee.clone().setX(seat.knee.x + Math.min(0.42, seat.aside.wide * (Math.max(0, body.legs - 1) + Math.max(0, 1 - body.tall)))), seat.aside = { ...seat.aside, arms: Math.min(0.7, Math.max(0, body.arms - 1)) }; const mine = measured(D, Jf, lods[0]); // a suit's parts are cut on this very body (mine), what else they carry is sculpted on the standard one, then worn
  for (const b of D.bones) { const o = new THREE.Bone(); o.position.copy(Jf[b]); o.name = b; bones[b] = o; group.add(o); }
  const loose = Array.from({ length: flyBones(look) }, () => { const o = new THREE.Bone(); group.add(o); return o; }); // hair, capes, coat tails (wear.js)
  const inv = D.bones.map((b) => new THREE.Matrix4().makeTranslation(-Jf[b].x, -Jf[b].y, -Jf[b].z)), skel = new THREE.Skeleton([...D.bones.map((b) => bones[b]), ...loose], [...inv, ...loose.map(() => new THREE.Matrix4())]);
  const sphere = new THREE.Sphere(V(0, 0.9, 0), 1.5), Lk = cut ? { ...cut.look(colors), skin: complexion(look, body.bust ? 'f' : 'm').skin } : LEATHERS, suitC = Lk.base ?? mix(colors.rider, 0x4a3f34, 0.35), acc = Lk.acc ?? mix(colors.body, 0x3a3228, 0.34), dk = Lk.dark ?? mix(colors.rider, 0x0a0a0b, look?.dark ?? 0.72);
  const suit = new THREE.SkinnedMesh(lods[0], suitMat(suitC, acc, dk, Lk, sx)); suit.castShadow = suit.receiveShadow = true; suit.bind(skel, new THREE.Matrix4());

  const edge = {}, limbs = {};
  const strapF = fin(0x4a3420, 0.72), buckle = fin(0x8c8574, 0.4, 0.8, 0.3), plate = fin(0x24262a, 0.42, 0.1, 0.05), dark = fin(dk, 0.62), boot = cut ? fin(cut.boot, cut.heavy ? 0.5 : 0.72, cut.heavy ? 0.6 : 0, 0.2) : fin(0x17171a, 0.5, 0.05, 0.05), stripe = cut ? fin(cut.trim, 0.7, 0, 0.15) : fin(mix(colors.body, 0x2a2420, 0.25), 0.45, 0, 0.15), scuff = fin(0x6e6a62, 0.5, 0.3, 0.25);
  const K = new Kit(fig, lods[0], D), kit = kitMat(CHEST, Lk.grown ? Lk.shirt : null), stout = fig.flesh.fat + fig.flesh.mus * 0.3;
  // their own head, and a lid that is made for it. seen: where in the kit that head is
  const face = faceOf(body), HF = new THREE.Matrix4().makeTranslation(J.head.x, J.head.y, J.head.z).multiply(face.frame), lid = lidOf(look, style), own = people(D, fig, look, !LIDS[lid].ears), seen = K.list.length; K.push(own.g, own.si, own.sw);
  K.on('head', HF, (H) => putLid(H, lid, face, colors, M, look?.scarf ?? undefined));
  K.collar(cut?.neck ? cut.neck(Lk) : fin(cut ? mix(Lk.dark ?? 0x141416, 0x0c0b0a, 0.5) : 0x141416, 0.85), cut?.stands);
  // torso: spine protector over the hump, chest strap, belt
  const up = J.neck_01.clone().sub(J.spine_03).normalize(), FB = M4(J.spine_03.clone(), up.clone().negate(), V(0, -1, 0.6)); // y along the spine, z out of the chest
  const probe = (y, zs) => { const F1 = FB.clone().invert(), P = D.lods[0].attributes.position, q = V(); let z = 0; for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i).applyMatrix4(F1); if (Math.abs(q.x) < 0.045 && Math.abs(q.y - y) < 0.025 && Math.abs(q.z) < 0.3) z = zs > 0 ? Math.max(z, q.z) : Math.min(z, q.z); } return z; };
  const round = cut ? cutBody(D, null, look.suit, cut)[0].attributes.position.array : undefined, armF = (s) => FB.clone().setPosition(J[s > 0 ? 'upperarm_l' : 'upperarm_r']), cap = (kit2, s, fn, r, lift) => kit2.cap(tailor(D).dome(s, armF(s), round), armF(s), r, fn, lift);
  const TB = ['spine_03', 'spine_02', 'spine_01', 'pelvis', 'clavicle_l', 'clavicle_r', 'neck_01'];
  if (!cut) K.strap(J.spine_01.clone().addScaledVector(V(0, 0.8, 0.5).normalize(), 0.012), V(0, 0.86, 0.5), ['pelvis', 'spine_01', 'spine_02'], 0.046, 0.0042, strapF, 0.0012, true, ['pelvis', 'spine_01', 'spine_02', 'thigh_l', 'thigh_r']);
  if (!cut) { // over the right shoulder, between the neck and the pad, and down to the left ribs
    const top = J.clavicle_r.clone().lerp(J.upperarm_r, 0.5), low = J.spine_01.clone().addScaledVector(up, 0.075).setX(0.135), n = V().crossVectors(top.clone().sub(low), V().setFromMatrixColumn(FB, 2)).normalize(); if (n.dot(up) < 0) n.negate();
    const bd = K.strap(low, n, TB, 0.034, 0.004, strapF, 0.0012, true), front = V().setFromMatrixColumn(FB, 2); for (let i = 0, was = -1, k = 0; bd && i < bd.pts.length; i++) if (bd.out[i].dot(front) > 0.6 && bd.at[i] - was > 0.027) { was = bd.at[i]; K.hang(bd, i, bevel(0.02, 0.046, 0.013, 0.004), k++ % 2 ? strapF : buckle, 0.0105, front); }
  }

  for (const [sd, s] of [['l', 1], ['r', -1]]) {
    const j = (n) => J[`${n}_${sd}`], b = (n) => `${n}_${sd}`, dir = (a, c) => j(c).clone().sub(j(a));
    const elbowOut = V(0.75 * s, -0.6, -0.1), kneeF = V(0.25 * s, 0.25, 1);
    // shoulder cup, elbow slider, forearm guard
    const FU = M4(j('upperarm'), dir('upperarm', 'lowerarm'), V(0.4 * s, 0.7, -0.2)).scale(V(0.85, 0.95, 0.82)), FL = M4(j('lowerarm'), dir('lowerarm', 'hand'), elbowOut).scale(V(0.86, 1, 0.84));
    // gauntlet: flared cuff, velcro, knuckle armour
    const LA = ['lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r'].filter((q) => q.endsWith(sd)), wd = dir('lowerarm', 'hand');
    K.most = 1.16; K.strap(j('lowerarm').clone().addScaledVector(wd, 0.81), wd, LA, wd.length() * 0.2, 0.0035, dark, 0.001); if (body.bust) K.most = 1.34; K.strap(j('lowerarm').clone().addScaledVector(wd, body.bust ? 0.95 : 0.96), wd, LA, wd.length() * 0.14, 0.005, stripe, body.bust ? 0.0034 : 0.0015); K.most = 0; // no thumb in the loop
    const fw = J[`knuckle_${sd}`].clone().sub(j('hand')).normalize(), palm = Math.min(1.04, Jf[`knuckle_${sd}`].distanceTo(Jf[b('hand')]) / J[`knuckle_${sd}`].distanceTo(j('hand'))), FH = M4(J[`knuckle_${sd}`].clone(), fw.clone().negate(), V(0, 1, 0.25)).scale(V(palm, palm, palm));
    K.on(b('hand'), FH, (A) => { A.add(bevel(0.086, 0.034, 0.016, 0.006, 0, -0.004, 0.017), plate); for (let i = 0; i < 4; i++) A.add(bevel(0.017, 0.02, 0.012, 0.005, -0.031 + i * 0.0207, 0.022, 0.012, -0.5), scuff); });
    // knee: cup over the front, slider outside, ground flat, then the boot
    const FT = M4(j('thigh'), dir('thigh', 'calf'), kneeF), cd = dir('calf', 'foot'), FC = M4(j('calf'), cd, kneeF), L = cd.length();
    limbs[b('upperarm')] = M4(j('upperarm'), dir('upperarm', 'lowerarm'), V(0.4 * s, 0.7, -0.2)); limbs[b('thigh')] = FT;
    // how thick this leg is against the average man's: that wide are its boots
    const girth = (F, Q) => { let r = 0; for (let i = 0; i < 12; i++) r += F.spot(b('calf'), 0.8, i * 30).distanceTo(Q[b('calf')].clone().lerp(Q[b('foot')], 0.8)); return r; }, slim = Math.min(1.06, Math.max(0.78, girth(mine, Jf) / girth(tailor(D), J))), cf = Jf[b('foot')].clone().sub(Jf[b('calf')]), FL2 = M4(Jf[b('calf')], cf, kneeF), Lf = cf.length();
    K.on(b('calf'), FL2, (A) => {
      // the boot: at its top it is cut to the calf that is in it, from there it runs down to the ankle. Nobody's leg goes on inside it
      const B = FL2.clone().invert(), low = 0.45, at = (y, a, h) => { const q = Math.min(1, Math.max(0, (y - 0.42) / 0.46)), k = ss(0.44, 0.66, y), n = 1 - 0.07 * ss(0.84, 1, y), e = V(Math.cos(a) * s * ((0.063 - q * 0.0175) * slim * n + h), -Lf * y, -0.014 + q * 0.014 + Math.sin(a) * ((0.069 - q * 0.013) * (0.4 + 0.6 * slim) * n + h)); if (k >= 1 && y > 0.8) return e; const deg = (a * 180) / Math.PI, p = mine.spot(b('calf'), Math.min(low, y), deg, h + 0.0035).applyMatrix4(B); p.y -= Lf * Math.max(0, y - low); p.lerp(e, k); if (y > low) { const c = mine.spot(b('calf'), y, deg, h + 0.003).applyMatrix4(B), o = Math.hypot(c.x, c.z) / (Math.hypot(p.x, p.z) || 1), w = 1 + Math.max(0, o - 1) * (1 - ss(0.62, 0.78, y)); p.x *= w; p.z *= w; } return p; };
      const round = (y0, y1, h, rows, rim) => band((u, v, k) => at(y0 + (y1 - y0) * v, u * Math.PI * 2, k), h, 16, rows, rim), piece = (y0, y1, a0, a1, t, f, o) => { const [x, y] = shell((u, v, h) => ({ p: at(y0 + (y1 - y0) * v, s < 0 ? a1 + (a0 - a1) * u : a0 + (a1 - a0) * u, h), si: [0, 0, 0, 0], sw: [255, 0, 0, 0] }), t, o); A.add(x.g, f); A.add(y.g, fin(0x0b0a09, 0.95)); };
      A.add(round(0.42, 1.0, (u, v) => 0.0025 * (1 - v) ** 8, 6, 0.006), boot); piece(0.455, 0.86, 0.9, Math.PI - 0.9, 0.0042, stripe, { cols: 6, rows: 5, cut: [0.35, 0.5], long: 0.2, ridge: 0.0028 });
      for (const y of [0.53, 0.66, 0.78]) { A.add(round(y, y + 0.045, () => 0.0032, 1, 0.004), strapF); piece(y - 0.006, y + 0.051, -0.13, 0.13, 0.003, buckle, { cols: 1, rows: 2, cut: 0, lie: 0.0032 }); }
      A.add(turn([[0.0125, 0], [0.0125, 0.004], [0.001, 0.0055]].map(([a, q]) => [a, q * s]), 14).translate(s * 0.0435 * slim, -Lf * 0.9, 0), M.steel);
    }, true);
    const FF = M4(j('foot'), V(0, -1, -0.12), J[`ball_${sd}`].clone().sub(j('foot')).setY(-0.0));
    const toe = V().subVectors(J[`ball_${sd}`], j('foot')).normalize(), F2 = new THREE.Matrix4(), xx = V(1, 0, 0).addScaledVector(toe, -toe.x).normalize(); F2.makeBasis(xx, V().crossVectors(toe, xx), toe).setPosition(j('foot')); const sole = Math.min(1.05, Math.max(0.82, Jf[`ball_${sd}`].distanceTo(Jf[b('foot')]) / J[`ball_${sd}`].distanceTo(j('foot')))), flat = 0.3 + 0.7 * sole; limbs[b('foot')] = F2.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.096 * (flat - 1), 0)).scale(V(Math.min(0.35 + 0.65 * slim, 0.3 + 0.7 * sole), flat, sole)); // as long as this foot, and the sole stays where it stands
    edge[sd] = EDGE.map(([x, y, z]) => V(x * s, y, z).applyMatrix4(limbs[b('foot')]).sub(j('foot')));
    K.on(b('foot'), limbs[b('foot')], (A) => {
      A.add(loft([[-0.066, 0, -0.036, 0.026, 0.036, 0.85], [-0.048, 0, -0.034, 0.0355, 0.044, 0.86], [0.0, 0, -0.012, 0.04, 0.062, 0.9], [0.045, 0, -0.024, 0.041, 0.056, 0.86], [0.09, 0, -0.04, 0.0445, 0.042, 0.82], [0.14, 0, -0.049, 0.0465, 0.0335, 0.8], [0.18, 0, -0.054, 0.042, 0.028, 0.8], [0.205, 0, -0.059, 0.029, 0.019, 0.85]], { seg: 16, sub: 2 }), boot);
      A.add(loft([[-0.07, 0, -0.083, 0.031, 0.012, 0.6], [0.02, 0, -0.084, 0.035, 0.01, 0.6], [0.13, 0, -0.084, 0.0475, 0.01, 0.6], [0.2, 0, -0.078, 0.032, 0.008, 0.7]], { seg: 12, sub: 2 }), M.rubber);
      A.add(bevel(0.02, 0.022, 0.07, 0.007, s * 0.044, -0.05, 0.15, 0, -s * 0.12), scuff); A.add(loft([[-0.0685, 0, -0.048, 0.027, 0.026, 0.8], [-0.052, 0, -0.045, 0.0375, 0.034, 0.8], [-0.03, 0, -0.047, 0.0425, 0.032, 0.8]], { seg: 14, sub: 1 }), plate);
    });
    void FF;
    if (s === -1) { // holster on the gun side
      const TL = ['thigh_r', 'pelvis']; K.strap(j('thigh').clone().addScaledVector(dir('thigh', 'calf'), 0.42), dir('thigh', 'calf'), TL, 0.03, 0.0028, strapF, 0.0006); K.strap(j('thigh').clone().addScaledVector(dir('thigh', 'calf'), 0.6), dir('thigh', 'calf'), TL, 0.026, 0.0028, strapF, 0.0006);
      const out = cut?.hip || 0; K.on('thigh_r', FT, (A) => { A.add(bevel(0.03, 0.17, 0.082, 0.01, -0.108 - out, -0.2, 0.0), strapF); A.add(bevel(0.012, 0.14, 0.06, 0.005, -0.126 - out, -0.2, 0.0), fin(0x33240f, 0.7)); });
    } else K.strap(j('thigh').clone().addScaledVector(dir('thigh', 'calf'), 0.5), dir('thigh', 'calf'), ['thigh_l', 'pelvis'], 0.028, 0.0028, strapF, 0.0006);
  }
  if (look?.scarf != null) { // rag round the neck, one end loose down the back
    const rag = fin(mix(look.scarf, 0x3a3024, 0.2), 0.97), d = J.head.clone().sub(J.neck_01), F = M4(J.neck_01.clone(), d.clone().negate(), V(0, -0.5, 1));
    K.on('neck_01', F, (T) => { for (let i = 0; i < 3; i++) T.add(loft([[-0.012 + i * 0.022, 0, 0, 0.09 - i * 0.006, 0.095 - i * 0.006, 1], [0.002 + i * 0.022, 0, 0.003, 0.104 - i * 0.007, 0.108 - i * 0.006, 1], [0.018 + i * 0.022, 0, 0, 0.088 - i * 0.006, 0.092 - i * 0.006, 1]], { axis: 'y', seg: 20, sub: 2 }).rotateZ((i - 1) * 0.09), rag); }); K.list[K.list.length - 1].userData.over = true; // wound over their hair
    K.trail([[-0.05, 1.352, 0.04], [-0.075, 1.36, -0.01], [-0.085, 1.325, -0.075], [-0.095, 1.262, -0.135]], (t) => 0.02 + t * 0.012, 0.4, rag);
  }
  let fly = null; const hump = !cut && !worn(look).length && (look?.hump ?? style === 'sport');
  const tools = { kit: K, D, J, section, colors, fit: mine, limbs, her: !!body.bust, cap: (...a) => cap(K, ...a), frames: { head: HF, back: FB, neck: M4(J.neck_01.clone(), J.neck_01.clone().sub(J.head), V(0, -0.5, 1)), hips: M4(J.pelvis.clone(), V(0, -0.86, -0.5), V(0, -0.5, 0.86)) } }, starts = [], hung = dress(look, tools);
  { const c = workbench(bench(tools), { kit: K, D, fit: mine, limbs, her: !!body.bust }), has = (...ids) => worn(look).some(([id]) => ids.includes(id));
    if (cut) cut.build(c, colors); else leathers(c, colors, { hump, bare: !has('tyre', 'spikes') }); hung.push(...c.chains); }
  K.list.reduce((n, g) => { starts.push(n); return n + g.attributes.position.count; }, 0);
  const kitMesh = K.mesh(kit, skel); group.add(suit, kitMesh);
  if (hung.length) { const off = V().setFromMatrixColumn(FB, 2).negate().normalize(), small = V(1, 0, 0).cross(J.spine_02.clone().sub(J.pelvis)).normalize(); if (small.dot(off) < 0) small.negate(); fly = new Fly(hung, loose, J, fig?.map, off, small); fly.bind(kitMesh.geometry, D.bones.length, starts); fly.L.forEach((l, i) => { skel.boneInverses[D.bones.length + i * 2].makeTranslation(-l.at.x, -l.at.y, -l.at.z); skel.boneInverses[D.bones.length + i * 2 + 1].makeTranslation(-l.mid.x, -l.mid.y, -l.mid.z); }); }
  for (const m of [suit, kitMesh]) m.boundingSphere = sphere;
  const under = look?.braid != null ? { ...behind(kitMesh.geometry, [starts[seen], starts[seen] + own.g.attributes.position.count], D, Jf, K.list.flatMap((g, i) => (g.userData.over ? [[starts[i], starts[i] + g.attributes.position.count]] : []))), up: () => { const A = own.g.attributes.position.array.length, o = { position: { array: new Float32Array(A) }, normal: { array: new Float32Array(A) } }; own.stand({ attributes: o }, 0); return o.position.array; } } : null; // what their hair comes out from under and lies on (tied.js)

  // the torso frame armour and chevrons bolt to: back plate surface at z = -0.118
  const back = new THREE.Object3D(); { const z = (probe(0.13, -1) + probe(0.2, -1)) / 2; const F = FB.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.13, z + 0.118)); F.premultiply(new THREE.Matrix4().makeTranslation(-J.spine_03.x, -J.spine_03.y, -J.spine_03.z)); F.decompose(back.position, back.quaternion, back.scale); fig.map.spine_03.put(back.position.add(J.spine_03)).sub(Jf.spine_03); back.scale.set(fig.wide, body.tall * (body.bust ? 0.86 : 1), fig.wide); if (body.bust) back.position.addScaledVector(up, 0.02); // plate stops short of the waist
      bones.spine_03.add(back); }
  const head = new THREE.Group(); face.frame.decompose(head.position, head.quaternion, head.scale); head.position.multiplyScalar(body.head); head.scale.multiplyScalar(body.head); bones.head.add(head);
  // the weapon hangs in the right fist: +z down the barrel, +y sights
  const gunMount = new THREE.Group(), f0 = J.knuckle_r.clone().sub(J.hand_r).normalize(), hx = V(1, 0, 0.12); // index side of the right hand
  gunMount.quaternion.setFromRotationMatrix(frame(f0, hx)); gunMount.position.set(-HOLD.x, HOLD.y, HOLD.z).sub(J.hand_r); gunMount.visible = false; bones.hand_r.add(gunMount);
  const muzzle = new THREE.Object3D(); gunMount.add(muzzle);
  const bind = {}; for (const [sd, s] of [['l', 1], ['r', -1]]) {
    bind['a' + sd] = limbBind(Jf[`upperarm_${sd}`], Jf[`lowerarm_${sd}`], Jf[`hand_${sd}`]); bind['g' + sd] = limbBind(Jf[`thigh_${sd}`], Jf[`calf_${sd}`], Jf[`foot_${sd}`]); void s;
  }
  // what stays as it is when the leather is tucked in under the plates: the root of the neck, where the skin begins, and the chest, where nothing came through
  const chest = (g) => { const y = Jf.neck_01.clone().sub(Jf.spine_03).setX(0).normalize(), T = new Set(['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'].map((b) => D.bi[b])), SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array; return (i, a, b, c) => { let k = 0, neck = 0; for (let e = 0; e < 4; e++) { if (SW[i * 4 + e] > SW[i * 4 + k]) k = e; if (SI[i * 4 + e] === D.bi.neck_01) neck += SW[i * 4 + e]; } return neck > 20 || (T.has(SI[i * 4 + k]) && c * y.y - b * y.z > -0.15); }; };
  const rider = {
    feet: body.bust ? 0.079 : 0, // she stands as she was modelled, her feet closer together than other people's (poseFolk)
    group, bones, skel, suit, kitMesh, back, head, gunMount, muzzle, gun: null, style, seat, bind, edge, J: Jf, lods, front: fig.front || null, look, lod: 0, mats: [suit.material, kit],
    gunUp: 0, aim: V(0, 0, 1), pts: null, fly,
    // what is bought later than the suit and cut to the same body: build(c, how), c as in a suit's own build (suits.js)
    over(build) { const k = new Kit(fig, lods[0], D), c = workbench(bench({ ...tools, kit: k, cap: (...a) => cap(k, ...a) }), { kit: k, D, fit: mine, limbs, her: !!body.bust }); build(c, { hump, kit: k, fit: mine, under }); if (!k.list.length) return null; const o = k.mesh(kit, skel); if (under) o.userData.sat = o.geometry; if (this.standing) o.geometry = upright(D, look?.build, lods, o.geometry).kit; o.boundingSphere = sphere; return o; },
    // off the bike and on their feet: the body as it is standing, with everything worn on it (physique.js)
    afoot() {
      if (this.standing) return; this.standing = true; if (this.plain) { for (const g of this.lods) g.dispose(); this.lods = this.plain; this.plain = null; } const up = upright(D, look?.build, this.lods, kitMesh.geometry); for (const g of this.lods) if (g.userData.own) g.dispose(); kitMesh.geometry.dispose();
      group.traverse((o) => { if (o.isSkinnedMesh && o !== suit && o !== kitMesh && o.skeleton === skel) o.geometry = upright(D, look?.build, this.lods, o.geometry).kit; });
      if (up.moved) fly?.moved(up.moved, starts, skel, D.bones.length); own.stand(up.kit, starts[seen]); this.lods = up.body; suit.geometry = up.body[this.lod]; kitMesh.geometry = up.kit; suit.material.userData.paint.uUp.value = 1; this.tuck();
    },
    // the leather under the plates goes down a little (fit.js). plain: the body as it was, which is what everything is measured on. Last of all, when it is settled how they sit or stand
    tuck() { if (this.plain || !kitMesh.geometry.userData.plates) return; this.plain = this.lods; this.lods = this.plain.map((g) => tucked(g, kitMesh.geometry, chest(g))); suit.geometry = this.lods[this.lod]; },
    dispose() { for (const g of [...this.lods, ...(this.plain || [])]) if (g.userData.own) g.dispose(); kitMesh.geometry.dispose(); kit.dispose(); suit.material.dispose(); skel.dispose(); },
  };
  if (look?.build || seat.wall) settle(rider, seat, fig); else if (fly) poseRider(rider, {});
  return rider;
}
// same machine, other body: lean until the elbows are as bent as everyone else's
function settle(r, seat, { lift, slide, rear, broad }) {
  const at = seat.hip.clone(); at.y += lift; at.z += seat.wall ? Math.max(slide, 0) + rear + 0.04 : slide; // short riders sit up against the tank; a round back keeps off the back rest
  if (seat.wall) at.z = Math.max(at.z, seat.foot.z - Math.sqrt(Math.max(0, (0.965 * (r.bind.gl.L1 + r.bind.gl.L2)) ** 2 - (seat.foot.x - r.J.thigh_l.x) ** 2 - (seat.foot.y - at.y) ** 2))); // or, lying back, as far forward as it takes to reach the pedals
  if (seat.wall) at.z += broad; // a broad back wants room, and the shoulders come forward with it
  const J = D.J, B = r.bones, own = r.J, arm = r.bind.al.L1 + r.bind.al.L2, arm0 = J.upperarm_l.distanceTo(J.lowerarm_l) + J.lowerarm_l.distanceTo(J.hand_l);
  r.J = J; poseRider(r, {}); const W = V(seat.grip.x, seat.grip.y, seat.grip.z).sub(V(HOLD.x, HOLD.y, HOLD.z).sub(J.hand_l)), want = (B.upperarm_l.position.distanceTo(W) - (seat.wall ? broad : 0)) / arm0; r.J = own;
  let best = 0, e = 1e9; for (let c = -0.4; c <= 0.401; c += 0.02) { r.seat = { ...seat, chest: seat.chest + c, hip: at }; poseRider(r, {}); const q = Math.abs(B.upperarm_l.position.distanceTo(W) / arm - want) + Math.abs(c) * 0.02; if (q < e) { e = q; best = c; } }
  r.seat = { ...seat, chest: seat.chest + best, hip: at }; poseRider(r, {});
}
export function setRiderLod(r, l) { if (r.lod !== l) { r.lod = l; r.suit.geometry = r.lods[l]; } }

// ---- solver --------------------------------------------------------------------
const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4();
// rotation matrix: z along d, y toward p
function frame(d, p) { const z = d.clone().normalize(), y = p.clone().addScaledVector(z, -p.dot(z)).normalize(); return new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z); }
function frameQ(d, p, out) { _z.copy(d).normalize(); _y.copy(p).addScaledVector(_z, -p.dot(_z)); if (_y.lengthSq() < 1e-8) _y.set(0, 1, 0.01).addScaledVector(_z, -_z.y); _y.normalize(); _x.crossVectors(_y, _z); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
function limbBind(a, k, e) { // bones' bind frames, bend direction as the reference
  const u = k.clone().sub(a), l = e.clone().sub(k), c = e.clone().sub(a).normalize(), bend = u.clone().addScaledVector(c, -u.dot(c)).normalize();
  return { L1: u.length(), L2: l.length(), u: frameQ(u, bend, new THREE.Quaternion()).invert(), l: frameQ(l, bend, new THREE.Quaternion()).invert(), bend };
}
const _d = V(), _c = V(), _b = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _k = V(), _e = V(), _t = V();
// two bones from joint A reaching for E, bending toward `pole`
function limb(rider, up, lo, B, A, E, pole, outK, outE) {
  _d.subVectors(E, A); const dist = clamp(_d.length(), 0.12, B.L1 + B.L2 - 0.004); _d.normalize(); outE.copy(A).addScaledVector(_d, dist);
  const ca = clamp((B.L1 * B.L1 + dist * dist - B.L2 * B.L2) / (2 * B.L1 * dist), -1, 1), a = Math.acos(ca);
  _b.copy(pole).addScaledVector(_d, -pole.dot(_d)); if (_b.lengthSq() < 1e-6) _b.set(0, 0, 1); _b.normalize();
  outK.copy(A).addScaledVector(_d, ca * B.L1).addScaledVector(_b, Math.sin(a) * B.L1);
  const U = rider.bones[up], L = rider.bones[lo]; U.position.copy(A); L.position.copy(outK);
  U.quaternion.copy(frameQ(_c.subVectors(outK, A), _b, _q)).multiply(B.u); L.quaternion.copy(frameQ(_c.subVectors(outE, outK), _b, _q)).multiply(B.l);
}
// share the wrist's twist with the forearm so the sleeve never candy-wraps
function shareTwist(L, H, axis, k) {
  _q.copy(H).multiply(_q2.copy(L).invert()); const p = _q.x * axis.x + _q.y * axis.y + _q.z * axis.z, n = Math.hypot(p, _q.w); if (n < 1e-5) return;
  let a = 2 * Math.atan2(p, _q.w); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; L.premultiply(_q.setFromAxisAngle(axis, clamp(a, -2, 2) * k));
}
const eul = new THREE.Euler(0, 0, 0, 'YXZ'), E3 = (x, y, z, q) => q.setFromEuler(eul.set(x, y, z, 'YXZ'));
const qP = new THREE.Quaternion(), qC = new THREE.Quaternion(), qs = new THREE.Quaternion(), qh = new THREE.Quaternion(), off = V(), hip = V(), pole = V(), foot = V(), wr = V(), sh = V(), tmp = V();

// A neck bends back as the ribs go over, so the head stays above the shoulders
// instead of hanging out in front of them: it keeps a fifth of the lean, a third
// when they lie on the tank. Lying back, the chin comes forward a little.
export const HIPS = 0.7; // how much of a bow the hips do; the back does the rest
export function neckUp(J, neck, ribs) {
  tmp.subVectors(J.neck_01, J.spine_03).applyQuaternion(ribs); const a = Math.atan2(tmp.z, tmp.y), want = 0.03 + (a > 0 ? 0.2 + 0.11 * a : -0.25) * a;
  tmp.subVectors(J.head, J.neck_01).applyQuaternion(neck); neck.premultiply(E3(want - Math.atan2(tmp.z, Math.max(tmp.y, 0.01)), 0, 0, qs));
}

// S (all optional, 0 = seated at rest):
//   x,y,z pelvis shift; pp,pr,py pelvis pitch/roll/yaw; cp,cr,cy chest; hp,hr,hy head
//   kneeL/R 0..1 out; out{L,R} 0..1 MX leg out; down 0..1 left foot planted
//   steer quaternion + pivot of the bars; twist: throttle wrist; shrug
//   gun 0..1 raised, aim (bike-space dir), kick {z,p,r}, roll: bike's lean
export function poseRider(r, S) {
  const J = r.J, B = r.bones, st = r.seat, side = [['l', 1], ['r', -1]];
  E3(st.pel + (S.pp || 0), S.py || 0, S.pr || 0, qP); E3(st.chest + (S.cp || 0), S.cy || 0, S.cr || 0, qC);
  // pelvis: hips stay where the seat says
  off.set(0, J.thigh_l.y, J.thigh_l.z).sub(J.pelvis).applyQuaternion(qP); hip.copy(st.hip); hip.x += S.x || 0; hip.y += S.y || 0; hip.z += S.z || 0;
  B.pelvis.quaternion.copy(qP); B.pelvis.position.copy(hip).sub(off);
  let prev = 'pelvis'; for (const [b, k] of [['spine_01', 0.22], ['spine_02', 0.55], ['spine_03', 1], ['neck_01', 1]]) {
    B[b].position.subVectors(J[b], J[prev]).applyQuaternion(B[prev].quaternion).add(B[prev].position);
    if (b === 'neck_01') { E3(S.hp || 0, S.hy || 0, S.hr || 0, qh); B[b].quaternion.slerpQuaternions(qC, qh, 0.5); neckUp(J, B[b].quaternion, qC); } else B[b].quaternion.slerpQuaternions(qP, qC, k);
    prev = b;
  }
  B.head.position.subVectors(J.head, J.neck_01).multiplyScalar(NECK - 0.22 * (S.race || 0)).applyQuaternion(B.neck_01.quaternion).add(B.neck_01.position); B.head.quaternion.copy(qh);

  const roll = S.roll || 0, cr = Math.cos(roll), sr = Math.sin(roll), base = S.floor ?? 0, high = (p) => p.y * cr - p.x * sr - base; // height over the road, leaned
  for (const [sd, s] of side) {
    // ---- legs
    hip.subVectors(J[`thigh_${sd}`], J.pelvis).applyQuaternion(qP).add(B.pelvis.position);
    const away = st.aside && s * (S.x || 0) < 0 ? Math.min(1, -s * S.x / 0.12) : 0, out = (s > 0 ? S.outL : S.outR) || 0, kn = (s > 0 ? S.kneeL : S.kneeR) || 0, dn = s > 0 ? S.down || 0 : 0, G = r.bind['g' + sd];
    foot.set(st.foot.x * s, st.foot.y, st.foot.z); if (kn) foot.x += s * 0.012 * kn;
    if (out > 0.005) foot.lerp(tmp.set(0.44 * s, 0.4, 0.42), out);
    if (dn > 0.005) { tmp.set(st.down.x * s, st.down.y, st.down.z); foot.lerp(tmp, dn); foot.y += Math.sin(dn * Math.PI) * 0.06; }
    // boots sit on the pegs, toes tucked; level out when the leg comes off
    E3(st.toe * (1 - Math.max(out, dn)) + (S.toe || 0) - (out * 0.62 + dn * 0.6) + kn * 0.12, s * (kn * 0.08 + out * 0.25), -roll * dn, qs);
    if (kn && st.aside) { const [inn, up, tip, turn] = st.aside.boot; E3(st.toe + (S.toe || 0) - kn * up, -s * kn * turn, s * kn * tip, qs); tmp.copy(st.under); tmp.x *= s; tmp.applyQuaternion(qs); foot.set(s * (st.rest.x - inn * kn), st.rest.y + 0.044 * Math.sin(kn * tip), st.rest.z).sub(tmp); }
    // the inside boot is drawn clear of the road the short way: up, and in against the bike
    let lift = 0; for (let pass = 0; pass < 2; pass++) {
      let low = 0; for (const e of r.edge[sd]) low = Math.min(low, high(tmp.copy(e).applyQuaternion(qs)) + base);
      lift = 0.006 * (1 - dn) - low - high(foot); if (pass || lift <= 0) break; // planted, the sole rests on the road
      qs.premultiply(E3(-0.42 * Math.min(1, lift / 0.09) * (1 - dn), 0, 0, _q)); // the ankle gives first, toes up
    }
    if (lift > 0) { const inn = Math.min(0.035, lift * Math.max(0, sr * s)) * (1 - dn); foot.x -= s * inn; foot.y += (lift - inn * Math.max(0, sr * s)) / Math.max(0.35, cr); }
    let k = kn; for (let i = 0; i < 5; i++) {
      pole.copy(st.knee); if (away) pole.x += st.aside.knee * away; pole.x *= s; pole.lerp(tmp.set(1.25 * s, -0.12, 0.5), k); if (dn) pole.lerp(tmp.set(0.4 * s, 0.3, 1), dn);
      limb(r, `thigh_${sd}`, `calf_${sd}`, G, hip, foot, pole, _k, _e); if (high(_k) > 0.078 * Math.max(1, r.look?.build?.legs || 1) || k < 0.05) break; k *= 0.62;
    }
    if (dn > 0.005) { const gap = _e.distanceTo(foot); if (gap > 0.004) qs.multiply(E3(Math.asin(Math.min(0.92, gap / 0.125)) * dn, 0, 0, _q)); } // short legs stop on tiptoe
    B[`foot_${sd}`].position.copy(_e); B[`foot_${sd}`].quaternion.copy(qs);
    // ---- arms: collarbones float a little, fists stay on the bar
    const cl = B[`clavicle_${sd}`], A = r.bind['a' + sd], gun = s < 0 ? r.gunUp : 0;
    cl.position.subVectors(J[`clavicle_${sd}`], J.spine_03).applyQuaternion(qC).add(B.spine_03.position);
    cl.quaternion.copy(qC).multiply(E3(0, s * ((S.shrug || 0) - 0.19 * (S.race || 0) + (gun ? gun * -0.12 : 0)), s * ((S.hunch || 0) + 0.1 * (S.race || 0)), _q));
    sh.subVectors(J[`upperarm_${sd}`], J[`clavicle_${sd}`]).applyQuaternion(cl.quaternion).add(cl.position);
    E3(st.wrist + (s < 0 ? -(S.twist || 0) : 0), s * (st.sweep || 0), 0, qh); if (S.steerQ) qh.premultiply(S.steerQ);
    wr.set(st.grip.x * s, st.grip.y, st.grip.z); if (S.steerQ) wr.sub(S.pivot).applyQuaternion(S.steerQ).add(S.pivot);
    wr.sub(tmp.set(HOLD.x * s, HOLD.y, HOLD.z).sub(D.J[`hand_${sd}`]).applyQuaternion(qh));
    pole.copy(st.elbow); pole.x *= s;
    if (S.elbow) { const o = Math.abs(S.elbow); if (s === Math.sign(S.x || 0)) pole.x += s * 0.3 * o; else if (st.aside) pole.add(tmp.set(s * st.aside.elbow, st.aside.up, 0).multiplyScalar(o)); else pole.x -= s * 0.55 * o; } // inside elbow toward the road, outside one lies along the tank
    if (gun > 0.001) {
      const g = r.gun, kick = S.kick || ZERO, a = r.aim, hold = g?.hold || HOLD_PISTOL;
      // the pistol comes up out of the thigh holster in an arc, then settles on the line
      const ease = gun * gun * (3 - 2 * gun);
      tmp.copy(a); _t.set(0, 1, 0); _x.crossVectors(_t, tmp).normalize(); _t.crossVectors(tmp, _x);
      tmp.applyAxisAngle(_x, -(kick.p || 0) + (1 - ease) * 1.15); _t.applyAxisAngle(_x, -(kick.p || 0) + (1 - ease) * 1.15); _t.applyAxisAngle(tmp, (kick.r || 0) + hold.cant);
      frameQ(tmp, _t, _q2); _q2.multiply(_q.copy(r.gunMount.quaternion).invert()); // hand delta that puts the barrel on the line
      // the arm is stretched out in one line from shoulder to target; a shot
      // drives it back through the elbow and lifts it from the shoulder
      off.copy(a).applyAxisAngle(_x, -(kick.p || 0) * 0.45).multiplyScalar(A.L1 + A.L2 - 0.005 - Math.max(0, kick.z || 0) * 1.5).add(sh);
      off.lerp(foot.set(-0.3, 0.86, -0.12), (1 - ease) * 0.9);
      wr.lerp(off, ease); qh.slerp(_q2, Math.min(1, ease * 1.6)); pole.lerp(foot.set(-0.7, -0.75, -0.15), ease);
    }
    const blow = s < 0 && r.blow?.w > 0.001 ? r.blow : null;
    if (blow) { // something to hit with in the same hand (swingArm.js): hand and elbow where the blow has them
      wr.lerp(off.copy(blow.o).multiplyScalar(A.L1 + A.L2 - 0.005).add(sh), blow.w); pole.lerp(blow.e, blow.w); limb(r, `upperarm_${sd}`, `lowerarm_${sd}`, A, sh, wr, pole, _k, _e);
      _t.subVectors(_k, _e).normalize(); _t.y += 0.3; frameQ(blow.d, _t, _q2); _q2.multiply(E3(blow.tilt, 0, 0, _q)).multiply(_q.copy(r.gunMount.quaternion).invert()); qh.slerp(_q2, Math.min(1, blow.w * 1.4)); // the knuckles go on from the forearm as far as the handle lets them
    }
    limb(r, `upperarm_${sd}`, `lowerarm_${sd}`, A, sh, wr, pole, _k, _e);
    const H = B[`hand_${sd}`]; H.position.copy(_e); H.quaternion.copy(qh); shareTwist(B[`lowerarm_${sd}`].quaternion, qh, tmp.subVectors(_e, _k).normalize(), 0.55);
  }
  r.fly?.place(r);
}
const ZERO = { z: 0, p: 0, r: 0 }, HOLD_PISTOL = { reach: 0.5, drop: -0.02, in: 0.05, cant: 0 };

// ---- crash: the same joints as loose masses ---------------------------------------
const RN = ['pelvis', 'neck_01', 'head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'];
const RL = [['pelvis', 'neck_01'], ['neck_01', 'head'], ['pelvis', 'thigh_l'], ['pelvis', 'thigh_r'], ['thigh_l', 'thigh_r'], ['neck_01', 'upperarm_l'], ['neck_01', 'upperarm_r'], ['upperarm_l', 'upperarm_r'], ['upperarm_l', 'thigh_l'], ['upperarm_r', 'thigh_r'], ['upperarm_l', 'thigh_r'], ['upperarm_r', 'thigh_l'], ['neck_01', 'thigh_l'], ['neck_01', 'thigh_r'],
  ['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r'], ['thigh_l', 'calf_l'], ['calf_l', 'foot_l'], ['thigh_r', 'calf_r'], ['calf_r', 'foot_r']];
const RAD = { pelvis: 0.13, neck_01: 0.12, head: 0.15, upperarm_l: 0.09, upperarm_r: 0.09, thigh_l: 0.1, thigh_r: 0.1 };
const LIMITS = [['head', 'upperarm_l', 0.2], ['head', 'upperarm_r', 0.2], ['head', 'pelvis', 0.5], ['hand_l', 'upperarm_l', 0.2], ['hand_r', 'upperarm_r', 0.2], ['foot_l', 'thigh_l', 0.3], ['foot_r', 'thigh_r', 0.3], ['calf_l', 'upperarm_l', 0.24], ['calf_r', 'upperarm_r', 0.24], ['calf_l', 'calf_r', 0.13], ['foot_l', 'foot_r', 0.15]];
export class Ragdoll {
  // rider.group must already be in world space; velocities in m/s, spin in rad/s
  constructor(r, vel, spin) {
    this.r = r; r.group.updateMatrixWorld(true); this.p = {}; this.o = {}; this.rest = false; this.hit = 0;
    const c = r.bones.pelvis.getWorldPosition(V()), dt = 1 / 120;
    for (const n of RN) { const p = r.bones[n].getWorldPosition(V()), v = p.clone().sub(c).cross(spin).negate().add(vel); this.p[n] = p; this.o[n] = p.clone().addScaledVector(v, -dt); }
    this.links = RL.map(([a, b]) => [a, b, r.J[a].distanceTo(r.J[b])]); // bones keep their length, spine included
    r.group.position.set(0, 0, 0); r.group.quaternion.identity(); r.group.scale.set(1, 1, 1); this.acc = 0; this.front = V(0, 0, 1);
  }

  step(dt, ground) { this.acc = Math.min(this.acc + dt, 0.06); while (this.acc >= 1 / 120) { this.acc -= 1 / 120; this.tick(1 / 120, ground); } this.r.fly?.step(this.r, dt, 5); this.pose(); }

  tick(h, ground) {
    const P = this.p, O = this.o;
    for (const n of RN) {
      const p = P[n], o = O[n], R = RAD[n] || 0.055; _t.subVectors(p, o).multiplyScalar(0.9992); o.copy(p); p.add(_t); p.y -= 9.81 * h * h;
      const g = ground(p.x, p.z) + R;
      if (p.y < g) { const vy = p.y - o.y; this.hit = Math.max(this.hit, -vy / h); p.y = g; o.y = p.y + vy * 0.22; const f = n === 'head' ? 0.95 : 0.962; o.x = p.x - (p.x - o.x) * f; o.z = p.z - (p.z - o.z) * f; } // leather on tarmac
    }
    for (let k = 0; k < 6; k++) {
      for (const [a, b, L] of this.links) { _d.subVectors(P[b], P[a]); const l = _d.length() || 1e-6, c = ((l - L) / l) * 0.5; P[a].addScaledVector(_d, c); P[b].addScaledVector(_d, -c); }
      for (const [a, b, L] of LIMITS) { _d.subVectors(P[b], P[a]); const l = _d.length() || 1e-6; if (l < L) { const c = ((l - L) / l) * 0.4; P[a].addScaledVector(_d, c); P[b].addScaledVector(_d, -c); } }
    }
  }

  pose() { // joints -> bones
    const P = this.p, B = this.r.bones, J = this.r.J;
    const body = (up, down, L, R, bu, bl, q) => { _t.subVectors(up, down); _c.subVectors(L, R); frameQ(_t, _c, q); return q.multiply(frameQ(bu, bl, _q2).invert()); };
    const mid = _k.addVectors(P.thigh_l, P.thigh_r).multiplyScalar(0.5).clone(), m0 = V().addVectors(J.thigh_l, J.thigh_r).multiplyScalar(0.5), X = V(1, 0, 0);
    body(P.neck_01, mid, P.thigh_l, P.thigh_r, V().subVectors(J.neck_01, m0), X, qP); body(P.neck_01, mid, P.upperarm_l, P.upperarm_r, V().subVectors(J.neck_01, m0), X, qC);
    B.pelvis.quaternion.copy(qP); B.pelvis.position.subVectors(J.pelvis, m0).applyQuaternion(qP).add(mid);
    let prev = 'pelvis'; for (const [b, k] of [['spine_01', 0.3], ['spine_02', 0.6], ['spine_03', 1], ['neck_01', 1]]) { B[b].position.subVectors(J[b], J[prev]).applyQuaternion(B[prev].quaternion).add(B[prev].position); B[b].quaternion.slerpQuaternions(qP, qC, k); prev = b; }
    _t.subVectors(P.head, P.neck_01); body(P.head, P.neck_01, P.upperarm_l, P.upperarm_r, V().subVectors(J.head, J.neck_01), X, qh); B.head.quaternion.slerpQuaternions(qC, qh, 0.5); B.head.position.subVectors(J.head, J.neck_01).applyQuaternion(B.neck_01.quaternion).add(B.neck_01.position);
    this.front.set(0, 0, 1).applyQuaternion(qC);
    for (const [sd, s] of [['l', 1], ['r', -1]]) {
      const cl = B[`clavicle_${sd}`]; cl.position.subVectors(J[`clavicle_${sd}`], J.spine_03).applyQuaternion(qC).add(B.spine_03.position); cl.quaternion.copy(qC); void s;
      for (const [u, l, e, b, sg] of [['upperarm', 'lowerarm', 'hand', 'a', -1], ['thigh', 'calf', 'foot', 'g', 1]]) {
        const A = P[`${u}_${sd}`], K = P[`${l}_${sd}`], E = P[`${e}_${sd}`]; _d.subVectors(E, A).normalize(); _b.subVectors(K, A); _b.addScaledVector(_d, -_b.dot(_d)); pole.copy(this.front).multiplyScalar(sg).addScaledVector(_d, -sg * this.front.dot(_d)).normalize(); if (_b.length() < 0.05 || _b.dot(pole) < -0.02) _b.copy(pole); // knees and elbows fold the right way
        limb(this.r, `${u}_${sd}`, `${l}_${sd}`, this.r.bind[b + sd], A.clone(), E.clone(), _b.clone(), _k, _e); const H = B[`${e}_${sd}`]; H.position.copy(_e); H.quaternion.copy(B[`${l}_${sd}`].quaternion);
      }
    }
    this.r.fly?.place(this.r);
  }
}

// for people on foot (townsfolk.js)
export { limb, suitMat, Kit as SkinKit, M4 };
export const riderModel = () => T;
