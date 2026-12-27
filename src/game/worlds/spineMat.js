import * as THREE from 'three';
import { polyMat } from './bitoKit.js';

// ---------------------------------------------------------------------------
// The stuff of the long back, seen close. It is the 'poly' of bitoKit.js with
// what sixty years did to it, and with five more things it can be:
//   BONE   (kind 4, as before) cast, filled, chalky. Bleached where it faces the
//          sky, long cracks along the grain, pores, dirt that ran down, and along
//          the edges chips that show the dark core. Here aSurf.z is not wetness
//          but how near an edge is, 1 on the crease
//   CUT    a clean break: honeycomb, one cell to one unit of uv; aSurf.z 1 is the skin round it
//   HIDE   stretched and dried: fibres along v, light through the thin places
//          (aSurf.y: how much light stands behind it)
//   HOSE   ribbed, a rib every eighth of a metre along v
//   STEEL  painted once, bare and rusty along the edges (aSurf.z)
//   STAMP  one letter of the stencil, uv from glyph()
// ---------------------------------------------------------------------------
export const CUT = 6, HIDE = 7, HOSE = 8, STEEL = 9, STAMP = 10;

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:-/\'!?+^#', W = 8, H = 6, PX = 96;
let stamps = null; // drawn once, kept
function stencil() {
  if (stamps) return stamps; const c = document.createElement('canvas'); c.width = W * PX; c.height = H * PX; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${PX * 0.96}px "Arial Narrow", Impact, "Helvetica Neue", sans-serif`;
  [...ABC].forEach((ch, i) => { const X = (i % W + 0.5) * PX, Y = (Math.floor(i / W) + 0.5) * PX; x.save(); x.beginPath(); x.rect(X - PX / 2 + 3, Y - PX / 2 + 3, PX - 6, PX - 6); x.clip(); x.translate(X, Y + PX * 0.04);
    if (ch === '^') { x.beginPath(); x.moveTo(0, -36); x.lineTo(28, -2); x.lineTo(10, -2); x.lineTo(10, 32); x.lineTo(-10, 32); x.lineTo(-10, -2); x.lineTo(-28, -2); x.fill(); } // this side up
    else if (ch === '#') { x.lineWidth = 9; x.strokeStyle = '#fff'; x.beginPath(); x.arc(0, 0, 28, 0, 7); x.moveTo(-38, 0); x.lineTo(38, 0); x.moveTo(0, -38); x.lineTo(0, 38); x.stroke(); } // lift here
    else { const w = x.measureText(ch).width; x.scale(Math.min(1, PX * 0.74 / w), 1); x.fillText(ch, 0, 0); x.setTransform(1, 0, 0, 1, X, Y); if ('ABDOPQR04689'.includes(ch)) x.clearRect(-4, -PX / 2, 8, PX); } // the bridges that hold the middle of the letter in the tin
    x.restore(); });
  stamps = new THREE.CanvasTexture(c); stamps.anisotropy = 8; stamps.flipY = true; return stamps;
}
export const glyph = (ch, u, v) => { const i = Math.max(0, ABC.indexOf(ch)); return [(i % W + 0.16 + 0.68 * u) / W, 1 - (Math.floor(i / W) + 1 - (0.06 + 0.88 * v)) / H]; };

const DOWN = /* glsl */`
  if(K>3.5&&K<4.5){ // bone
    float sky=smoothstep(-0.45,0.85,gn.y), dn=clamp(vd/40.0,0.0,1.0), ez=max(vSk.z,0.0); vec4 g=texture2D(tGrime,vMu*vec2(0.30,0.13)+b.rg*0.07), s=texture2D(tGrime,vMu*vec2(1.25,0.42)+0.31);
    vec4 r1=texture2D(tGrime,vGW.zy*vec2(0.46,0.19)), r3=texture2D(tGrime,vGW.xy*vec2(0.46,0.19)+0.43); float run=smoothstep(0.34,0.72,r1.b*w.x+r3.b*w.z);
    col=diffuseColor.rgb; float gr=dot(col,vec3(0.33)); col=mix(mix(col,vec3(gr),0.42)*vec3(0.80,0.755,0.675),mix(col,vec3(gr)*vec3(1.12,1.08,0.98),0.72)*1.10,sky); // bleached above, tea below
    col*=0.80+0.20*g.a+0.24*s.a*(1.0-dn*0.5); col=mix(col,col*vec3(0.80,0.66,0.47),smoothstep(0.30,0.85,b.r*0.75+a.r*0.35)*0.60); // it has gone brown in clouds
    float pore=smoothstep(0.50,0.80,c.g*0.75+c.a*0.30)*smoothstep(0.36,0.66,b.a*0.6+a.a*0.5)*nearK, crack=smoothstep(0.40,0.31,g.a)*(0.45+0.55*nearK), hair=smoothstep(0.37,0.28,s.a)*nearK*(1.0-dn*0.7);
    col*=1.0-0.34*pore; col=mix(col,vec3(0.060,0.047,0.035),max(crack*0.78,hair*0.55));
    float stain=clamp(run*vSk.w*1.9*smoothstep(0.25,0.7,a.a*0.5+b.a*0.6),0.0,1.0)*(1.0-0.75*max(gn.y,0.0)); col=mix(col,vec3(0.082,0.066,0.050)*(0.7+0.5*a.a),stain*0.70);
    float nz=g.a*0.75+a.a*0.25+(s.a-0.5)*0.35*(1.0-dn), chip=smoothstep(0.0,0.14+0.25*dn,ez*0.95-0.34-abs(nz-0.60)*2.2)*smoothstep(0.44,0.62,b.a*0.7+b.r*0.35+a.r*0.2);
    float lip=smoothstep(0.0,0.5,chip)*(1.0-smoothstep(0.5,1.0,chip)); col=mix(col,vec3(0.105,0.084,0.064)*(0.6+0.8*c.a),chip*0.88); col=mix(col,vec3(0.60,0.56,0.47),lip*0.35*(1.0-dn)); col*=1.0+0.16*ez*(1.0-chip); // rubbed pale along the edge
    float so=0.0; for(int i=0;i<SOOTS;i++){ vec3 q=vGW-uSoot[i].xyz; q.y=q.y>0.0?q.y*0.36:q.y*1.6; so=max(so,1.0-smoothstep(0.15,1.0,length(q)/max(uSoot[i].w,0.001)+0.35*(a.a-0.5))); } col=mix(col,vec3(0.018,0.016,0.015),so*0.86);
    pH=g.a*0.35+s.a*0.16+c.a*0.10-pore*0.22-crack*0.9-hair*0.4-chip*0.55; pThin=0.07*(1.0-chip)*(1.0-so); pGloss=0.90-0.25*chip; dirt*=0.35; }
  else if(K>5.5&&K<6.5){ // honeycomb where it broke clean
    vec2 q=vMu; const vec2 hs=vec2(1.0,1.7320508); vec4 hc=floor(vec4(q,q-vec2(0.5,1.0))/hs.xyxy)+0.5, hh=vec4(q-hc.xy*hs,q-(hc.zw+0.5)*hs); vec4 hx=dot(hh.xy,hh.xy)<dot(hh.zw,hh.zw)?vec4(hh.xy,hc.xy):vec4(hh.zw,hc.zw+9.5);
    vec2 ap=abs(hx.xy); float e=0.5-max(dot(ap,hs*0.5),ap.x), fw=length(vec2(fwidth(q.x),fwidth(q.y))), far=clamp(fw*1.6-0.35,0.0,1.0), n=ph1(hx.zw+3.7), rim=smoothstep(0.35,0.62,vSk.z+0.35*(c.a-0.5));
    float wall=1.0-smoothstep(0.075,0.075+fw,e), deep=0.10+0.32*smoothstep(-0.45,0.5,hx.y+hx.x*0.5)*(1.0-smoothstep(0.0,0.5,e)), full=step(0.80,n); wall=mix(wall,0.36,far);
    vec3 pale=diffuseColor.rgb*(0.78+0.4*a.a); col=mix(mix(vec3(0.030,0.024,0.019),pale*0.45,deep),pale*0.52*(0.7+0.6*c.a),full*0.85); col=mix(col,pale*(1.0-0.25*c.g),max(wall,rim)); pH=max(wall,rim)*1.2+full*0.6*(1.0-wall); pThin=0.05; pGloss=0.92; dirt*=0.4; }
  else if(K>6.5&&K<7.5){ // dried hide: short fibres, all one way but none of them straight, creased where it was folded
    float ez=clamp(vSk.z,0.0,1.0); vec4 l=texture2D(tGrime,vMu*vec2(0.10,0.075)+0.6), f=texture2D(tGrime,vMu*vec2(0.95,0.22)+l.ra*0.22), h=texture2D(tGrime,vMu*vec2(3.1,0.62)+l.ga*0.3+0.37); float q=f.a*0.45+h.a*0.35+l.a*0.20, vein=smoothstep(0.40,0.31,f.a)*smoothstep(0.35,0.6,l.a), wr=smoothstep(0.42,0.30,l.a), blot=smoothstep(0.25,0.85,l.r*0.8+b.r*0.35);
    float st=smoothstep(0.30,0.72,f.a), fb=texture2D(tGrime,vMu*vec2(4.6,0.13)+l.ra*0.12).a; fb=mix(smoothstep(0.30,0.70,fb),0.5,clamp(vd/70.0,0.0,1.0)); col=diffuseColor.rgb*(0.22+0.52*q+0.36*st+0.36*fb); col=mix(col,col*vec3(0.55,0.40,0.27),blot*0.85); col*=1.0-0.40*vein-0.35*wr-0.25*smoothstep(0.5,0.8,c.g)*nearK; col=mix(col,col*0.50,ez);
    pLit=vSk.y*0.36*(0.10+0.90*st)*(0.45+0.75*fb)*smoothstep(0.34,0.66,q)*(1.0-0.8*vein)*(1.0-0.75*blot)*(1.0-0.6*wr)*(1.0-ez); pH=q*0.6+fb*0.45-vein*0.5-wr*0.5; pThin=0.40*(1.0-ez); pGloss=0.66+0.2*(1.0-q); }
  else if(K>7.5&&K<8.5){ // hose
    float x=vMu.y*8.0, fw=fwidth(x), far=clamp(fw*1.4-0.3,0.0,1.0), rb=0.5+0.5*cos(6.2832*x), gv=mix(smoothstep(0.55,0.05,rb),0.30,far); vec4 t=texture2D(tGrime,vMu*vec2(1.9,1.1));
    col=diffuseColor.rgb*(0.62+0.5*t.a+0.2*a.a)*(1.0-0.32*gv); col=mix(col,vec3(0.17,0.145,0.11)*(0.7+0.5*a.a),gv*0.25+0.40*smoothstep(0.3,0.95,gn.y)*smoothstep(0.25,0.7,a.r+0.3*b.a)); // dust lies in the grooves and on top
    col=mix(col,vec3(0.035,0.030,0.026),smoothstep(0.40,0.28,t.a)*nearK*0.7); pH=mix(rb,0.5,far)*0.42+t.a*0.2; pThin=0.0; pGloss=0.74; dirt*=0.5; }
  else if(K>8.5&&K<9.5){ // steel
    float ru=smoothstep(0.34,0.62,a.r*0.55+b.r*0.35+0.55*vSk.z*c.a+0.35*vSk.w), bare=smoothstep(0.55,0.85,vSk.z*0.9+c.a*0.35-0.25)*(1.0-ru*0.6); vec3 rust=mix(vec3(0.20,0.085,0.040),vec3(0.085,0.045,0.028),c.a);
    col=diffuseColor.rgb*(0.75+0.35*a.a); col=mix(col,rust,ru*0.85); col=mix(col,vec3(0.36,0.34,0.31),bare); pMetal=mix(0.25,0.85,bare)*(1.0-ru*0.7); pThin=0.0; pGloss=mix(0.55,0.88,ru)-0.18*bare; pH=c.a*0.35-ru*0.25; }
  else if(K>9.5){ // one letter, sprayed through tin, half gone
    float t=texture2D(tStamp,vMu).a, wear=smoothstep(0.16,0.34,a.a*0.6+c.a*0.6-0.16*b.r-0.10); if(t*wear<0.42) discard; col=diffuseColor.rgb*(0.75+0.4*c.a); pH=0.2; pThin=0.0; pGloss=0.85; dirt*=0.7; }
`;

export function castMat(soot = []) { // soot: [x, y, z, radius] where something burns next to bone
  const m = polyMat(), prev = m.onBeforeCompile, S = soot.map((q) => new THREE.Vector4(...q)), n = S.length;
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r); sh.uniforms.tStamp = { value: stencil() }; if (n) sh.uniforms.uSoot = { value: S };
    const cut = (a, b) => { if (sh.fragmentShader.search(a instanceof RegExp ? a : a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) < 0) throw new Error(`spineMat: bitoKit.js has changed at ${String(a).slice(0, 40)}`); sh.fragmentShader = sh.fragmentShader.replace(a, b); };
    cut('float pH, pThin, pGloss, pLit;', 'float pH, pThin, pGloss, pLit, pMetal; uniform sampler2D tStamp;' + (n ? ` uniform vec4 uSoot[${n}];` : ''));
    cut(/else if\(K<4\.5\)\{ vec4 g[^}]*\}/, 'else if(K<4.5){}'); // mine comes further down
    cut('pThin=0.0; pLit=0.0;', 'pThin=0.0; pLit=0.0; pMetal=0.0;');
    cut('col*=1.0-0.62*dirt;', `${n ? DOWN.replace('SOOTS', n) : DOWN.replace(/ {4}float so=0\.0;[^\n]*\n/, '').replace('*(1.0-so)', '')} col*=1.0-0.62*dirt;`);
    cut('min(pGloss,0.14),vSk.z)', 'min(pGloss,0.14),(K>5.5||(K>3.5&&K<4.5))?0.0:vSk.z)');
    cut('else totalEmissiveRadiance+=vColor.rgb*vSk.y*', 'else if(K>6.5&&K<7.5) totalEmissiveRadiance+=vec3(1.0,0.47,0.19)*pLit; else totalEmissiveRadiance+=vColor.rgb*vSk.y*');
    cut('#include <metalnessmap_fragment>', 'float metalnessFactor=pMetal;');
  };
  m.customProgramCacheKey = () => `poly|cast${n}`; return m;
}
// once per Kit, before the first sheet, in place of ready()
export const cast = (K, soot) => { K.mats.poly ||= castMat(soot); return K; };
