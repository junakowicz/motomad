import * as THREE from 'three';
import { now as lvl } from './detail.js';

// ---------------------------------------------------------------------------
// Sky — one expensive bake at load, then free. A fullscreen pass paints an
// HDR equirect: atmosphere, two lit cloud decks, storm shelves, smoke on the
// horizon, and layered silhouettes of what's left of the world (ridges, dead
// skylines, stacks, cranes). The same image then lights the scene through
// PMREM, so every wet road and rusty panel reflects the sky it sits under.
// ---------------------------------------------------------------------------

const VERT = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

const FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec3 uSun, uZen, uHor, uFog, uSunC, uCloudLit, uCloudDark, uGround;
uniform float uCover, uDense, uSeed, uNight, uRidge, uCity, uSmoke, uHaloP, uForEnv, uSea;
float h1(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
float fbm(vec2 p,int o){ float s=0.,a=.5,n=0.; mat2 m=mat2(.8,-.6,.6,.8); for(int i=0;i<o;i++){ s+=a*vn(p); n+=a; p=m*p*2.03+7.1; a*=.5; } return s/n; }
float deck(vec2 p){ vec2 w=vec2(fbm(p*.7+uSeed,4),fbm(p*.7+9.+uSeed,4)); float d=fbm(p+w*1.5,7); d=d*.8+.2*(1.-abs(fbm(p*2.6+w,4)*2.-1.)); return smoothstep(1.-uCover,1.-uCover+uDense,d); }
vec3 haze(vec3 d){ float s=max(dot(d,uSun),0.); return uFog+uSunC*(pow(s,uHaloP)*.55+pow(s,4.)*.10); }
void main(){
  float az=(vUv.x-.5)*6.2831853, el=(vUv.y-.5)*3.14159265; vec3 d=vec3(cos(el)*sin(az),sin(el),cos(el)*cos(az));
  // three.js equirect convention: u = atan(z,x)/2pi + .5
  d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));
  float y=max(d.y,0.); float s=max(dot(d,uSun),0.);
  vec3 col=mix(uHor,uZen,1.-exp(-y*3.4)); col+=uSunC*(pow(s,6.)*.10+pow(s,42.)*.32+pow(s,300.)*.8);
  if(uNight>.5){ vec2 sp=vec2(az*90.,el*90.); vec2 c=floor(sp); float r=h2(c); vec2 q=fract(sp)-.5; col+=step(.985,r)*smoothstep(.16,.02,length(q))*vec3(.7,.8,1.)*(.3+r)*smoothstep(.02,.3,d.y)*.8; }
  if(d.y>.005){
    // high thin deck, then the heavy one with fake volumetric lighting
    vec2 hp=d.xz/(d.y+.16)*.55; float ci=smoothstep(.42,.9,fbm(hp*vec2(1.2,3.2)+uSeed*2.,6))*.34; col=mix(col,uCloudLit*1.05+uSunC*pow(s,8.)*.25,ci*smoothstep(.0,.3,d.y));
    vec2 p=d.xz/(d.y+.09)*.72+uSeed; float a=deck(p);
    vec2 sd=normalize(uSun.xz+1e-4)*.09/(.35+uSun.y); float occ=0.; float w=1.; for(int i=1;i<=7;i++){ occ+=deck(p+sd*float(i)*(.6+.18*float(i)))*w; w*=.86; }
    float lit=exp(-occ*.62)*(.55+.6*pow(s,2.)); float under=1.-a*.5; 
    float edge=pow(1.-a,2.)*a*4.; vec3 cc=mix(uCloudDark*(.72+.4*under),uCloudLit,clamp(lit*1.35,0.,1.)); cc+=uSunC*edge*pow(s,5.)*.95+uSunC*lit*pow(s,14.)*.35;
    float tex=fbm(p*5.+3.,5); cc*=.84+.32*tex; float vis=a*smoothstep(.01,.13,d.y); col=mix(col,cc,vis*.97);
  }
  // haze band welds the sky to the fog the terrain dissolves into
  vec3 hz=haze(normalize(vec3(d.x,max(d.y,0.)*.4,d.z))); float hb=exp(-max(d.y,0.)*(9.+uRidge*2.)); col=mix(col,hz,clamp(hb*1.04,0.,1.));
  // smoke columns leaning off the horizon
  if(uSmoke>.0) for(int i=0;i<7;i++){ float fi=float(i)+uSeed; float a0=(h1(fi*3.1)-.5)*6.283; float da=mod(az-a0+3.14159,6.283185)-3.14159; float t=d.y/(.12+.30*h1(fi*5.3)); if(t<0.||t>1.) continue;
    float cx=.13*t*t+.03*(vn(vec2(t*7.,fi))-.5); float wd=.012+.10*t*t; float n=fbm(vec2(da*22.,d.y*34.-fi*3.),5); float m=smoothstep(1.,.15,abs(da-cx)/wd+(n-.5)*1.5)*(1.-t)*smoothstep(0.,.05,t+.03); col=mix(col,mix(uCloudDark*.30,hz,.25+.3*t),m*uSmoke*.86); }
  // the horizon: four ridgelines / skylines stepping into the haze
  for(int L=0;L<4;L++){ float fl=float(L); float k=1.-fl/4.; float ax=az*(3.+fl*1.6)+fl*13.+uSeed*5.; float ax2=vUv.x;
    // wrap-safe ridge: blend two copies across the seam
    float wr=smoothstep(.92,1.,vUv.x); float r1=fbm(vec2(vUv.x*(16.+fl*9.)+fl*31.+uSeed*9.,fl),7); float r2=fbm(vec2((vUv.x-1.)*(16.+fl*9.)+fl*31.+uSeed*9.,fl),7); float rg=mix(r1,r2,wr);
    float hgt=(pow(rg,1.7)*.27*k+.004)*uRidge; float cty=0.; float cm=smoothstep(.45,.62,mix(vn(vec2(vUv.x*7.+fl*3.+uSeed,3.)),vn(vec2((vUv.x-1.)*7.+fl*3.+uSeed,3.)),wr))*uCity;
    if(cm>0.&&L>0){ float n=floor(190.+fl*70.); float bx=vUv.x*n; float b=floor(bx), f=fract(bx); float r=h1(b+fl*77.+uSeed); float bh=pow(r,3.)*.105+.014*h1(b*3.+1.); float bite=(vn(vec2(vUv.x*n*7.,fl))-.45)*.016*step(.35,h1(b+5.)); bh=max(0.,bh+bite-step(.72,h1(b*7.+2.))*abs(f-.5)*.03); float gap=step(.12*h1(b+9.),min(f,1.-f)+.02); cty=bh*gap*cm;
      float mast=step(.965,r)*step(abs(f-.5),.05)*.05; cty=max(cty,(bh+mast)*cm*step(.965,r)*step(abs(f-.5),.05)); float win=step(.80,h2(floor(vec2(bx*5.,d.y*900.))+b))*step(d.y,hgt*.35+cty-.003)*step(hgt*.35,d.y); if(uNight>.5&&win>.5) col+=0.; }
    float top=hgt*(cm>0.?mix(1.,.35,cm):1.)+cty; float m=smoothstep(.0012,-.0012,d.y-top); vec3 rc=mix(uCloudDark*.28,hz,.50+.13*(3.-fl)*1.-.0*fl); rc=mix(rc,hz,clamp(.35+.18*(3.-fl),0.,.93)*0.+ (L==3?.62:(L==2?.74:(L==1?.84:.91)))); float mist=smoothstep(0.,max(top,.004),d.y); rc=mix(hz,rc,.35+.65*mist); col=mix(col,rc,m);
    if(uNight>.5&&cty>0.&&m>.5){ float win=step(.74,h2(floor(vec2(vUv.x*n4(),d.y*620.))+fl*9.)); col+=win*step(d.y,top-.002)*mix(vec3(1.,.6,.25),vec3(.35,.7,1.),h1(floor(vUv.x*300.)))*.35*(k); }
  }
  if(d.y<0.){ vec3 g=mix(haze(normalize(vec3(d.x,0.,d.z))),uGround,smoothstep(0.,-.22,d.y)); col=g; }
  if(uForEnv>.5) col=min(col,vec3(9.)); 
  gl_FragColor=vec4(max(col,0.),1.);
}`.replace('void main(){', 'float n4(){ return 1500.; }\nvoid main(){');

const DOME_VERT = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
const DOME_FRAG = /* glsl */ `
precision highp float; varying vec3 vD; uniform sampler2D tSky; uniform vec3 uSun,uSunC,uTint,uFogC; uniform float uDisc,uMix,uTime;
void main(){ vec3 d=normalize(vD); float u=atan(d.z,d.x)*.15915494+.5; float v=asin(clamp(d.y,-1.,1.))*.31830989+.5;
  vec3 c=textureLod(tSky,vec2(u,v),0.).rgb*uTint; float s=dot(d,uSun);
  float cl=1.-clamp(dot(c,vec3(.2))*0.,0.,1.); float disc=smoothstep(.99965,.99985,s)*14.+pow(max(s,0.),1800.)*3.2; c+=uSunC*disc*uDisc*cl*smoothstep(-.01,.03,d.y);
  c=mix(c,uFogC,uMix*exp(-max(d.y,0.)*3.2));
  gl_FragColor=vec4(c,1.); }`;

export class Sky {
  // look.sky: {zen,hor,fog,sun,lit,dark,ground, az,el, cover,dense, ridge,city,smoke, disc}
  constructor(renderer, look, { seed = 1, night = false } = {}) {
    const c = (x, k = 1) => new THREE.Color(x).multiplyScalar(k);
    const S = look.sky;
    const az = (S.az * Math.PI) / 180, el = (S.el * Math.PI) / 180;
    this.sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    this.fogColor = c(S.fog, S.fogK ?? 1);
    this.sunGlow = c(S.sun, S.glow ?? 1);
    const uniforms = {
      uSun: { value: this.sunDir }, uZen: { value: c(S.zen, S.skyK ?? 1) }, uHor: { value: c(S.hor, S.skyK ?? 1) },
      uFog: { value: this.fogColor }, uSunC: { value: this.sunGlow },
      uCloudLit: { value: c(S.lit, S.cloudK ?? 1) }, uCloudDark: { value: c(S.dark) }, uGround: { value: c(S.ground) },
      uCover: { value: S.cover }, uDense: { value: S.dense ?? 0.3 }, uSeed: { value: seed },
      uNight: { value: night ? 1 : 0 }, uRidge: { value: S.ridge ?? 0.6 }, uCity: { value: S.city ?? 0.5 },
      uSmoke: { value: S.smoke ?? 0 }, uHaloP: { value: S.haloP ?? 10 }, uForEnv: { value: 0 }, uSea: { value: 0 },
    };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, depthTest: false, depthWrite: false }));
    quad.frustumCulled = false;
    const sc = new THREE.Scene(); sc.add(quad);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mk = (w, h) => new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter });
    const prev = renderer.getRenderTarget();
    const [W, H] = lvl.sky; this.rt = mk(W, H); this.rt.scissorTest = true; // in strips: one piece this size keeps a slow card busy so long that the browser takes it for hung
    for (let i = 0; i < 8; i++) { this.rt.scissor.set(0, (i * H) / 8, W, H / 8); renderer.setRenderTarget(this.rt); renderer.render(sc, cam); renderer.getContext().flush(); }
    const small = mk(512, 256);
    uniforms.uForEnv.value = 1;
    renderer.setRenderTarget(small); renderer.render(sc, cam);
    renderer.setRenderTarget(prev);
    small.texture.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer);
    this.envRT = pm.fromEquirectangular(small.texture);
    this.env = this.envRT.texture;
    pm.dispose(); small.dispose(); quad.material.dispose(); quad.geometry.dispose();

    this.mat = new THREE.ShaderMaterial({
      vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        tSky: { value: this.rt.texture }, uSun: { value: this.sunDir }, uSunC: { value: c(S.sun, 6) },
        uTint: { value: new THREE.Color(1, 1, 1) }, uFogC: { value: new THREE.Color() },
        uDisc: { value: S.disc ?? 1 }, uMix: { value: 0 }, uTime: { value: 0 },
      } });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), this.mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
  }

  dispose() {
    this.rt.dispose(); this.envRT.dispose(); this.mat.dispose(); this.dome.geometry.dispose();
  }
}
