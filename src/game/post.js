import * as THREE from 'three';

// ---------------------------------------------------------------------------
// PostFX — the camera. The world renders to a multisampled HDR target with
// depth, then:
//   ambient occlusion (half res, from depth)     contact between things
//   sun shafts (quarter res, radial)             light through ruins & smoke
//   bloom (6-level down/up pyramid)              real highlights, not a tint
//   resolve: motion blur by reprojection, blast ripples, lens dirt,
//            filmic tone curve, split-tone grade, sharpening, grain
// `quality` 0 (phones) drops AO/shafts/motion blur and half the MSAA.
// ---------------------------------------------------------------------------

const MAX_RIPPLES = 4;
const VERT = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

const AO_FRAG = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D tDepth; uniform vec2 uPx; uniform mat4 uIP; uniform vec4 uProj; uniform float uFar;
float rawd(vec2 u){ return texture2D(tDepth,u).x; }
vec3 vp(vec2 u){ vec4 p=uIP*vec4(vec3(u,rawd(u))*2.-1.,1.); return p.xyz/p.w; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){
  vec2 v0=(floor(vUv/uPx)+.5)*uPx; float d0=rawd(v0); if(d0>=1.){ gl_FragColor=vec4(1.,1.,0.,1.); return; }
  vec3 P=vp(v0); vec3 a=vp(v0+vec2(uPx.x,0.))-P, b=P-vp(v0-vec2(uPx.x,0.)), c=vp(v0+vec2(0.,uPx.y))-P, e=P-vp(v0-vec2(0.,uPx.y));
  vec3 dx=abs(a.z)<abs(b.z)?a:b, dy=abs(c.z)<abs(e.z)?c:e; vec3 N=normalize(cross(dx,dy));
  float z=-P.z; float ao=0., ao2=0.; float ph=ign(gl_FragCoord.xy)*6.2831853; 
  // two radii: tight contact shadows and broad cavity darkening
  for(int i=0;i<14;i++){ float fi=(float(i)+.5)/14.; float an=ph+float(i)*2.39996; bool big=mod(float(i),2.)>.5; float R=big?2.6:.55; float r=sqrt(fi)*R;
    vec2 o=vec2(cos(an),sin(an))*r*uProj.xy/z*.5; o=clamp(o,-.12,.12); vec2 su=(floor((v0+o)/uPx)+.5)*uPx; if(su.x<0.||su.x>1.||su.y<0.||su.y>1.) continue; vec3 S=vp(su)-P; float l=length(S); float h=dot(S,N)/max(l,1e-3)-.06-z*.0006; float f=clamp(1.-l*l/(R*R),0.,1.); ao+=max(h,0.)*f*(big?1.:1.15); }
  ao=clamp(1.-ao*.30,0.,1.); ao=mix(ao,1.,smoothstep(70.,190.,z));
  gl_FragColor=vec4(ao,ao,z/uFar,1.); }`;

const BLUR_FRAG = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D tAO; uniform vec2 uDir;
void main(){ vec4 c=texture2D(tAO,vUv); float s=c.r, w=1.; for(int i=-3;i<=3;i++){ if(i==0) continue; vec4 t=texture2D(tAO,vUv+uDir*float(i)); float k=exp(-abs(t.b-c.b)/(c.b*.03+.0004))*(1.-abs(float(i))*.2); s+=t.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,c.b,1.); }`;

const DOWN_FRAG = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D tS; uniform vec2 uPx; uniform float uFirst;
vec3 S(vec2 o){ vec3 c=clamp(texture2D(tS,vUv+o*uPx).rgb,0.,40.); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); float k=max(l-.95,0.); k=k/(k+1.2)+.012; c*=k; c/=1.+l*.08; } return c; }
void main(){ vec3 a=S(vec2(-2,2)),b=S(vec2(0,2)),c=S(vec2(2,2)),d=S(vec2(-2,0)),e=S(vec2(0)),f=S(vec2(2,0)),g=S(vec2(-2,-2)),h=S(vec2(0,-2)),i=S(vec2(2,-2)),j=S(vec2(-1,1)),k=S(vec2(1,1)),l=S(vec2(-1,-1)),m=S(vec2(1,-1));
  gl_FragColor=vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125,1.); }`;
const UP_FRAG = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D tS,tB; uniform vec2 uPx; uniform float uK;
void main(){ vec3 s=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.); s+=texture2D(tS,vUv+vec2(x,y)*uPx).rgb*w; } gl_FragColor=vec4(texture2D(tB,vUv).rgb+s/16.*uK,1.); }`;

const SHAFT_FRAG = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D tDepth,tC; uniform vec2 uSun; uniform float uOn; uniform float uAspect;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ vec3 s=vec3(0.); if(uOn>.001){ vec2 d=(uSun-vUv); float L=length(d*vec2(uAspect,1.)); float j=ign(gl_FragCoord.xy); float w=1.,t=0.;
    for(int i=0;i<28;i++){ vec2 u=vUv+d*((float(i)+j)/28.); vec2 q=(u-uSun)*vec2(uAspect,1.); float sky=step(.99999,texture2D(tDepth,u).x)*step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.); vec3 c=min(texture2D(tC,u).rgb,vec3(5.)); s+=c*sky*exp(-dot(q,q)*4.5)*w; t+=w; w*=.965; } s/=t; }
  gl_FragColor=vec4(s*uOn,1.); }`;

// eye adaptation: log-average of a sparse grid, chased over time in a 1x1
// target so shade, tunnels and open salt all settle at a readable level
const METER_FRAG = /* glsl */ `
precision highp float; uniform sampler2D tC,tPrev; uniform float uRate;
void main(){ float s=0.,w=0.; for(int y=0;y<10;y++) for(int x=0;x<12;x++){ vec2 u=(vec2(x,y)+.5)/vec2(12.,10.); vec2 q=u-vec2(.5,.45); float k=exp(-dot(q,q)*3.); float l=dot(min(texture2D(tC,u).rgb,vec3(3.)),vec3(.2126,.7152,.0722)); s+=log(max(l,.0015))*k; w+=k; }
  float a=exp(s/w), p=texture2D(tPrev,vec2(.5)).r; gl_FragColor=vec4(uRate>=1.||p<=0.?a:mix(p,a,uRate)); }`;

// wet ground mirrors the scene: march the reflected ray through the depth
// buffer wherever the surface is flat, broken up by puddle noise in world space
const SSR_FRAG = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D tDepth,tC; uniform mat4 uP,uIP,uCW; uniform float uWet,uFar,uTime; uniform vec2 uPx;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
vec3 vp(vec2 u){ vec4 p=uIP*vec4(vec3(u,texture2D(tDepth,u).x)*2.-1.,1.); return p.xyz/p.w; }
vec2 scr(vec3 q){ vec4 s=uP*vec4(q,1.); return s.xy/s.w*.5+.5; }
void main(){ gl_FragColor=vec4(0.);
  // this picture is half as fine as the depth: start from the middle of a depth texel, never from between two
  vec2 v0=(floor(vUv/uPx)+.5)*uPx; float d0=texture2D(tDepth,v0).x; if(d0>=1.||texture2D(tC,v0).a<.5) return;
  vec3 P=vp(v0), a=vp(v0+vec2(uPx.x,0.))-P, b=P-vp(v0-vec2(uPx.x,0.)), c=vp(v0+vec2(0.,uPx.y))-P, e=P-vp(v0-vec2(0.,uPx.y));
  vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e)); vec3 Nw=normalize(mat3(uCW)*N); float flat_=smoothstep(.90,.985,Nw.y); if(flat_<=0.) return;
  float far=-P.z; vec3 W=(uCW*vec4(P,1.)).xyz; float pn=vn(W.xz*.16)*.5+vn(W.xz*.43+7.)*.32+vn(W.xz*1.3)*.18; float pud=smoothstep(.62-.24*uWet,.74-.20*uWet,pn); float film=.34*uWet; float m=max(pud,film)*flat_;
  // film scatters, puddles don't: wobble the mirror by how rough the spot is.
  // All of it lies on the road and slides past with it. Detail finer than a
  // pixel far away would only shimmer, so it fades out with distance.
  float nr=1./(1.+far*far*.0012); vec2 wob=(vec2(vn(W.xz*9.),vn(W.xz*9.+31.))-.5)*(1.-pud)*.075*nr+(vec2(vn(W.xz*2.6+vec2(3.,uTime*.9)),vn(W.xz*2.6+vec2(17.-uTime*.8,17.)))-.5)*.016*sqrt(nr);
  // the road's own slope, not a level floor: on a climb a level mirror throws
  // the ray into the road ahead, which then reflects itself in stripes. Measured
  // over a few pixels, so that one facet more or less does not show.
  vec2 h=uPx*5.; vec3 a5=vp(v0+vec2(h.x,0.)), b5=vp(v0-vec2(h.x,0.)), c5=vp(v0+vec2(0.,h.y)), e5=vp(v0-vec2(0.,h.y)); vec3 G=mat3(uCW)*normalize(cross(a5-b5,c5-e5)); G=mix(Nw,G,smoothstep(.985,.999,dot(G,Nw))); G/=max(G.y,.5);
  vec3 up=normalize(transpose(mat3(uCW))*normalize(vec3(G.x+wob.x,1.,G.z+wob.y)));
  vec3 Gv=transpose(mat3(uCW))*normalize(G); vec3 V=normalize(P), R=reflect(V,up); float fr=.05+.95*pow(1.-max(dot(-V,up),0.),4.0);
  // March in even steps across the SCREEN, then close in on the surface by
  // halving. Steps in metres grow so long that whole bands of road share one
  // hit, and those bands stay where they are on the screen while you ride.
  float L=min(uFar,far*6.+60.); if(R.z>0.) L=min(L,(-.2-P.z)/R.z*.98); vec4 s0=uP*vec4(P,1.), s1=uP*vec4(P+R*L,1.); vec2 u0=s0.xy/s0.w*.5+.5, du=s1.xy/s1.w*.5+.5-u0;
  float k=1.; if(du.x>0.) k=min(k,(1.-u0.x)/du.x); else if(du.x<0.) k=min(k,-u0.x/du.x); if(du.y>0.) k=min(k,(1.-u0.y)/du.y); else if(du.y<0.) k=min(k,-u0.y/du.y);
  float i0=1./s0.w, i1=1./s1.w, lo=0., hi=0., w=0.; vec2 hu=u0+du*k; float j=ign(gl_FragCoord.xy);
  for(int i=0;i<30;i++){ float t=(float(i)+.35+j*.65)/30.*k; float rz=-1./mix(i0,i1,t), pz=-1./mix(i0,i1,lo), gap; vec3 Q=vp(u0+du*t); gap=Q.z-rz; float rise=dot(Q-P,Gv);
    if(rise>.06+length(Q-P)*.03&&gap>.02+far*.002&&gap<abs(rz-pz)*1.5+.8+far*.02){ hi=t; w=1.; break; } lo=t; }
  if(w>0.){ for(int i=0;i<6;i++){ float t=(lo+hi)*.5; if(vp(u0+du*t).z+1./mix(i0,i1,t)>0.) hi=t; else lo=t; } hu=u0+du*hi; float g=vp(hu).z+1./mix(i0,i1,hi); w=1.-smoothstep(.4+far*.02,1.2+far*.05,g); }
  else w=step(.99999,texture2D(tDepth,hu).x)*.9;
  // what is off the picture cannot be mirrored: let it go gently, not in a line
  vec2 ed=smoothstep(vec2(0.),vec2(.12,.05),hu)*smoothstep(vec2(0.),vec2(.12,.24),1.-hu); w*=ed.x*ed.y;
  gl_FragColor=vec4(min(texture2D(tC,hu).rgb,vec3(9.)),clamp(w*m*fr*1.15,0.,.92)); }`;

const FINAL_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tC, tDepth, tAO, tBloom, tShaft, tEye, tSSR; uniform vec2 uKey; uniform float uWetR;
uniform float uFinish, uTime, uAspect, uExp, uNight, uMB, uQ, uSh, uSpeed, uBloomK, uSat, uCon, uRain;
uniform vec2 uPx; uniform mat4 uReproj; uniform vec3 uLift, uGain, uShadow, uShaftC;
uniform vec4 uRipples[${MAX_RIPPLES}];
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
// Hill/ACES fit: rich shoulder, honest blacks
vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=A*c; vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081; return clamp(B*(a/b),0.,1.); }
void main(){
  vec2 uv=vUv;
  for(int i=0;i<${MAX_RIPPLES};i++){ vec4 r=uRipples[i]; if(r.w<=.001) continue; vec2 d=vUv-r.xy; d.x*=uAspect; float L=length(d); float ring=exp(-pow((L-r.z*.55)*22.,2.)); uv+=normalize(d+1e-5)*ring*(1.-r.z)*r.w*.022/uAspect; }
  vec4 c0=texture2D(tC,uv); vec3 col=c0.rgb;
  // motion blur: reproject this pixel into last frame's camera
  if(uMB>.001){ float z=texture2D(tDepth,uv).x; vec4 q=uReproj*vec4(vec3(uv,z)*2.-1.,1.); vec2 v=(uv-(q.xy/q.w*.5+.5))*uMB; float l=length(v*vec2(uAspect,1.)); v*=min(1.,.024/max(l,1e-5)); float own=c0.a;
    if(own>.02&&l>.0008){ vec3 s=col; float w=1.; float j=ign(gl_FragCoord.xy+fract(uTime)*61.)-.5; for(int i=0;i<9;i++){ vec2 u=uv+v*((float(i)+j)/8.-.5); vec4 t=texture2D(tC,u); float k=step(.6,t.a); s+=min(t.rgb,vec3(12.))*k; w+=k; } col=mix(col,s/w,clamp(own*1.2,0.,1.)); } }
  // unsharp: counters MSAA/blur softness on the subject
  vec3 bl=(texture2D(tC,uv+vec2(uPx.x,0.)).rgb+texture2D(tC,uv-vec2(uPx.x,0.)).rgb+texture2D(tC,uv+vec2(0.,uPx.y)).rgb+texture2D(tC,uv-vec2(0.,uPx.y)).rgb)*.25; col+=clamp((c0.rgb-bl)*.45,-.12*col-.01,.12*col+.01);
  if(uQ>.5) col*=mix(vec3(1.),mix(vec3(texture2D(tAO,uv).r),vec3(1.),.0)*vec3(1.,.99,.97)+.02,.92);
  if(uWetR>.001){ vec4 rf=texture2D(tSSR,uv)*.4+(texture2D(tSSR,uv+vec2(0.,uPx.y*3.))+texture2D(tSSR,uv-vec2(0.,uPx.y*3.))+texture2D(tSSR,uv+vec2(uPx.x*2.,0.))+texture2D(tSSR,uv-vec2(uPx.x*2.,0.)))*.15; col=mix(col,rf.rgb,rf.a*step(.5,c0.a)); }
  vec3 bloom=texture2D(tBloom,uv).rgb; float dirt=.55+1.6*smoothstep(.45,.95,vn(vUv*vec2(uAspect,1.)*7.)*.5+vn(vUv*vec2(uAspect,1.)*23.)*.35+vn(vUv*61.)*.2); col+=bloom*uBloomK*mix(1.,dirt,.45);
  if(uSh>.5) { vec3 sh=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) sh+=texture2D(tShaft,uv+vec2(x,y)*uPx*4.).rgb; col+=sh/9.*uShaftC; }
  float eye=clamp(1.0*pow(uKey.x/max(texture2D(tEye,vec2(.5)).r,.001),uKey.y),.62,3.4); col*=uExp*eye; vec2 vd=(vUv-.5)*vec2(1.05,1.); float vg=dot(vd,vd); col*=1.-vg*.62*uFinish; 
  col=aces(col*1.12);
  // grade: split tone, contrast around mid grey, saturation
  float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(col*uShadow,col,smoothstep(0.,.42,l)); col=col*uGain+uLift*(1.-l); 
  col=pow(max(col,0.),vec3(1.)); vec3 g=sqrt(max(col,0.)); g=(g-.45)*uCon+.45; col=max(g,0.); col*=col; l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,uSat*(1.+.0*l));
  float gr=hash(gl_FragCoord.xy+fract(uTime*7.13)*431.)-.5; float gr2=hash(floor(gl_FragCoord.xy*.5)+fract(uTime*5.7)*173.)-.5; col+=(gr*.6+gr2*.4)*(.040-.022*l)*sqrt(max(l,.004)+.03)*uFinish;
  gl_FragColor=vec4(max(col,0.),1.);
  #include <colorspace_fragment>
}`;

// the short way to the same picture: ripples, bloom, exposure and grade, and none
// of the rest. Eight texture reads instead of sixty.
const PLAIN_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tC, tBloom, tEye; uniform vec2 uKey; uniform float uFinish, uTime, uAspect, uExp, uBloomK, uSat, uCon; uniform vec3 uLift, uGain, uShadow; uniform vec4 uRipples[${MAX_RIPPLES}];
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=A*c; vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081; return clamp(B*(a/b),0.,1.); }
void main(){
  vec2 uv=vUv; for(int i=0;i<${MAX_RIPPLES};i++){ vec4 r=uRipples[i]; if(r.w<=.001) continue; vec2 d=vUv-r.xy; d.x*=uAspect; float L=length(d); float ring=exp(-pow((L-r.z*.55)*22.,2.)); uv+=normalize(d+1e-5)*ring*(1.-r.z)*r.w*.022/uAspect; }
  vec3 col=texture2D(tC,uv).rgb*.96; if(uBloomK>.001) col+=texture2D(tBloom,uv).rgb*uBloomK*.93;
  float eye=clamp(pow(uKey.x/max(texture2D(tEye,vec2(.5)).r,.001),uKey.y),.62,3.4); col*=uExp*eye; vec2 vd=(vUv-.5)*vec2(1.05,1.); col*=1.-dot(vd,vd)*.62*uFinish; vec3 raw=col*1.12; col=aces(raw);
  if(uBloomK<=.001){ float m=max(raw.r,max(raw.g,raw.b)); vec3 h=raw/max(m,1e-4); col=mix(col,h*min(m*.5,1.),smoothstep(1.,3.,m)*smoothstep(.70,.90,1.-min(h.r,min(h.g,h.b)))*.9); } // a lamp that bright comes out white, and with no bloom around it nobody would know its colour
  float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(col*uShadow,col,smoothstep(0.,.42,l)); col=col*uGain+uLift*(1.-l); vec3 g=sqrt(max(col,0.)); g=(g-.45)*uCon+.45; col=max(g,0.); col*=col; l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,uSat);
  col+=(hash(gl_FragCoord.xy+fract(uTime*7.13)*431.)-.5)*(.030-.016*l)*sqrt(max(l,.004)+.03)*uFinish; gl_FragColor=vec4(max(col,0.),1.);
  #include <colorspace_fragment>
}`;

export class PostFX {
  constructor(renderer, width, height, { night = false, grade = {}, exposure = 1, sunDir = null, sunColor = null, quality = 2, wet = 0, lens = quality > 0 ? 2 : 0 } = {}) {
    this.renderer = renderer;
    this.quality = quality; this.lens = lens; this.wet = wet; // lens: see detail.js
    this.sunDir = sunDir;
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    const M = (frag, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
    const U = (v) => ({ value: v });
    this.ao = M(AO_FRAG, { tDepth: U(null), uPx: U(new THREE.Vector2()), uIP: U(new THREE.Matrix4()), uProj: U(new THREE.Vector4()), uFar: U(1000) });
    this.blur = M(BLUR_FRAG, { tAO: U(null), uDir: U(new THREE.Vector2()) });
    this.down = M(DOWN_FRAG, { tS: U(null), uPx: U(new THREE.Vector2()), uFirst: U(0) });
    this.up = M(UP_FRAG, { tS: U(null), tB: U(null), uPx: U(new THREE.Vector2()), uK: U(1) });
    this.shaft = M(SHAFT_FRAG, { tDepth: U(null), tC: U(null), uSun: U(new THREE.Vector2()), uOn: U(0), uAspect: U(1) });
    const v3 = (a, d) => new THREE.Vector3(...(a || d));
    this.uniforms = {
      tC: U(null), tDepth: U(null), tAO: U(null), tBloom: U(null), tShaft: U(null), tEye: U(null), tSSR: U(null), uWetR: U(wet), uKey: U(new THREE.Vector2(night ? 0.075 : 0.215, night ? 0.5 : 0.75)),
      uFinish: U(1), // vignette + grain; 0 for menu plates, which get their own
      uTime: U(0), uAspect: U(1), uExp: U(exposure), uNight: U(night ? 1 : 0), uMB: U(0), uQ: U(lens > 1 ? 1 : 0), uSh: U(lens > 0 ? 1 : 0), uSpeed: U(0),
      uBloomK: U(night ? 0.95 : 0.55), uSat: U((grade.sat ?? 1) * (night ? 1 : 1.16)), uCon: U((grade.con ?? 1.05) * (night ? 1.02 : 1.13)), uRain: U(0),
      uPx: U(new THREE.Vector2()), uReproj: U(new THREE.Matrix4()),
      uLift: U(v3(grade.lift, [0, 0, 0])), uGain: U(v3(grade.gain, [1, 1, 1])), uShadow: U(v3(grade.shadow, [1, 1, 1])),
      uShaftC: U(sunColor ? new THREE.Vector3(sunColor.r, sunColor.g, sunColor.b).multiplyScalar(night ? 0.1 : 0.34) : new THREE.Vector3()),
      uRipples: U(Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, 1, 0))),
    };
    this.ssr = M(SSR_FRAG, { uTime: this.uniforms.uTime, tDepth: U(null), tC: U(null), uP: U(new THREE.Matrix4()), uIP: U(new THREE.Matrix4()), uCW: U(new THREE.Matrix4()), uWet: U(wet), uFar: U(400), uPx: U(new THREE.Vector2()) });
    this.uniforms.uWetR.value = lens > 0 ? wet : 0;
    this.meter = M(METER_FRAG, { tC: U(null), tPrev: U(null), uRate: U(1) });
    this.final = M(FINAL_FRAG, this.uniforms); this.plain = M(PLAIN_FRAG, this.uniforms); // only the one in use is ever compiled
    this.ripples = this.uniforms.uRipples.value;
    this.rippleIdx = 0;
    this.exposure = exposure; this.bloomK = this.uniforms.uBloomK.value;
    this._v = new THREE.Vector3();
    this._vp = new THREE.Matrix4(); this._prev = new THREE.Matrix4(); this._hasPrev = false;
    this.resize(width, height);
  }

  // another lens in the middle of a race
  setLens(l) { if (l === this.lens) return; const U = this.uniforms; this.lens = l; U.uQ.value = l > 1 ? 1 : 0; U.uSh.value = l > 0 ? 1 : 0; U.uWetR.value = l > 0 ? this.wet : 0; this.resize(this.W, this.H); }

  _freeRTs() { for (const r of this.rts || []) r.dispose(); this.rts = []; }

  resize(width, height) {
    this.W = width; this.H = height; this._freeRTs();
    const pr = this.renderer.getPixelRatio();
    const w = Math.max(2, Math.floor(width * pr)), h = Math.max(2, Math.floor(height * pr));
    const mk = (a, b, o = {}) => {
      const r = new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
      this.rts.push(r); return r;
    };
    this.rt = mk(w, h, { samples: this.lens > 1 ? 4 : this.lens > 0 ? 2 : 0, depthBuffer: true });
    this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const full = this.lens > 1; this.aoA = mk(full ? w / 2 : 1, full ? h / 2 : 1); this.aoB = mk(full ? w / 2 : 1, full ? h / 2 : 1);
    this.shRT = mk(this.lens > 0 ? w / 4 : 1, this.lens > 0 ? h / 4 : 1); this.ssrRT = this.uniforms.uWetR.value > 0 ? mk(w / 2, h / 2) : null;
    this.eye = [mk(1, 1), mk(1, 1)]; this._eyeFresh = true;
    this.pyr = [];
    const k = this.lens > 0 ? 2 : this.lens === 0 ? 4 : 8, deep = [0, 2, 3, 5, 6][this.lens + 2]; /* -2, no bloom at all */ let a = w / k, b = h / k;
    for (let i = 0; i < deep && Math.min(a, b) > 4; i++) { this.pyr.push([mk(a, b), mk(a, b)]); a /= 2; b /= 2; }
    this.w = w; this.h = h;
    this.uniforms.uAspect.value = width / Math.max(1, height);
    this.uniforms.uPx.value.set(1 / w, 1 / h);
    this._hasPrev = false;
  }

  rippleAt(worldPos, camera, strength = 1) {
    this._v.set(worldPos.x, worldPos.y, worldPos.z).project(camera);
    if (this._v.z > 1 || this._v.z < -1) return;
    const r = this.ripples[this.rippleIdx];
    this.rippleIdx = (this.rippleIdx + 1) % MAX_RIPPLES;
    r.set((this._v.x + 1) / 2, (this._v.y + 1) / 2, 0, strength);
  }

  _pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  // every shader of the place at once, while the loading card is up: built on first sight, each one stops the race
  warm(scene, camera) { this.renderer.setRenderTarget(this.rt); this.renderer.compile(scene, camera); this.renderer.setRenderTarget(null); }

  cut() { this._hasPrev = false; this._eyeFresh = true; } // camera teleported: no smear this frame

  // see: how long the eye has had to get used to the light. In the pause that goes on while everything else stands still
  render(scene, camera, dt, see = dt) {
    const R = this.renderer, U = this.uniforms;
    U.uTime.value += dt || 0.016;
    for (const r of this.ripples) if (r.w > 0.001) { r.z += dt * 1.6; if (r.z >= 1) r.set(0, 0, 1, 0); }
    const auto = R.autoClear;
    R.setRenderTarget(this.rt);
    R.render(scene, camera);
    R.autoClear = false;
    const D = this.rt.depthTexture, C = this.rt.texture;
    if (this.lens > 1) {
      const a = this.ao.uniforms;
      a.tDepth.value = D; a.uPx.value.set(1 / this.w, 1 / this.h); a.uIP.value.copy(camera.projectionMatrixInverse);
      const e = camera.projectionMatrix.elements; a.uProj.value.set(e[0], e[5], 0, 0); a.uFar.value = camera.far;
      this._pass(this.ao, this.aoA);
      this.blur.uniforms.tAO.value = this.aoA.texture; this.blur.uniforms.uDir.value.set(2 / this.w, 0); this._pass(this.blur, this.aoB);
      this.blur.uniforms.tAO.value = this.aoB.texture; this.blur.uniforms.uDir.value.set(0, 2 / this.h); this._pass(this.blur, this.aoA);
    }
    if (this.lens > 0) {
      if (this.sunDir) {
        this._v.copy(camera.position).addScaledVector(this.sunDir, 100).project(camera);
        const s = this.shaft.uniforms, on = this._v.z < 1 && Math.abs(this._v.x) < 1.9 && Math.abs(this._v.y) < 1.9;
        const edge = on ? Math.max(0, Math.min(1, (1.9 - Math.max(Math.abs(this._v.x), Math.abs(this._v.y))) / 0.8)) : 0;
        s.tDepth.value = D; s.tC.value = C; s.uOn.value = edge; s.uAspect.value = U.uAspect.value;
        s.uSun.value.set((this._v.x + 1) / 2, (this._v.y + 1) / 2);
        this._pass(this.shaft, this.shRT);
      }
    }
    if (this.ssrRT) {
      const s = this.ssr.uniforms; s.tDepth.value = D; s.tC.value = C; s.uP.value.copy(camera.projectionMatrix); s.uIP.value.copy(camera.projectionMatrixInverse); s.uCW.value.copy(camera.matrixWorld); s.uPx.value.set(1 / this.w, 1 / this.h);
      this._pass(this.ssr, this.ssrRT); U.tSSR.value = this.ssrRT.texture;
    }
    let src = this.rt;
    this.pyr.forEach(([dn], i) => {
      const u = this.down.uniforms; u.tS.value = src.texture; u.uPx.value.set(1 / src.width, 1 / src.height); u.uFirst.value = i ? 0 : 1;
      this._pass(this.down, dn); src = dn;
    });
    let up = this.pyr.length ? this.pyr[this.pyr.length - 1][0] : null;
    for (let i = this.pyr.length - 2; i >= 0; i--) {
      const u = this.up.uniforms; u.tS.value = up.texture; u.tB.value = this.pyr[i][0].texture; u.uPx.value.set(1 / up.width, 1 / up.height); u.uK.value = 0.85;
      this._pass(this.up, this.pyr[i][1]); up = this.pyr[i][1];
    }
    { const u = this.meter.uniforms; u.tC.value = C; u.tPrev.value = this.eye[0].texture; u.uRate.value = this._eyeFresh ? 1 : 1 - Math.exp(-see * 1.9); this._pass(this.meter, this.eye[1]); this.eye.reverse(); this._eyeFresh = false; U.tEye.value = this.eye[0].texture; }
    // reprojection for motion blur
    this._vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (this._hasPrev && this.lens > 0 && dt > 0) {
      U.uReproj.value.copy(this._vp).invert().premultiply(this._prev);
      U.uMB.value = Math.min(1.1, 0.0046 / Math.max(dt, 0.004)); // ~ a 100° shutter at 60 fps, frame-rate independent
    } else U.uMB.value = 0;
    this._prev.copy(this._vp); this._hasPrev = true;
    U.tC.value = C; U.tDepth.value = D; U.tAO.value = this.aoA.texture; U.tBloom.value = up ? up.texture : null; U.uBloomK.value = up ? this.bloomK : 0; U.tShaft.value = this.shRT.texture;
    U.uExp.value = this.exposure;
    this._pass(this.lens > 0 ? this.final : this.plain, null);
    R.autoClear = auto;
  }

  dispose() {
    this._freeRTs();
    for (const m of [this.ao, this.blur, this.down, this.up, this.shaft, this.ssr, this.meter, this.final, this.plain]) m.dispose();
    this.quad.geometry.dispose();
  }
}
