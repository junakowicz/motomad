import * as THREE from 'three';
import { now as lvl } from './detail.js';

// ---------------------------------------------------------------------------
// Surface bakery — still asset-free, but the textures are now real PBR sets.
// Each surface is one GLSL function writing height / albedo / roughness /
// metalness / AO; the GPU renders it once per race into mipmapped targets:
//   map    sRGB albedo, height in alpha (for height-blended layering)
//   normal tangent-space normal derived from the height field
//   orm    AO / roughness / metalness, packed the way three.js reads them
// A 1024 px set costs a few ms on the GPU, where the old canvas loops managed
// 128 px in the same time.
// ---------------------------------------------------------------------------

const NOISE = /* glsl */ `
precision highp float;
precision highp int;
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3 h32(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
// value noise, tiling with period per
float vn(vec2 p, vec2 per){
  vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  vec2 a=mod(i,per), b=mod(i+1.,per);
  return mix(mix(h21(a),h21(vec2(b.x,a.y)),f.x),mix(h21(vec2(a.x,b.y)),h21(b),f.x),f.y);
}
float fbm(vec2 p, vec2 per, int oct){
  float s=0., a=.5, n=0.;
  for(int i=0;i<oct;i++){ s+=a*vn(p+float(i)*17.3*0.,per); n+=a; p*=2.; per*=2.; a*=.5; }
  return s/n;
}
float ridge(vec2 p, vec2 per, int oct){
  float s=0., a=.5, n=0.;
  for(int i=0;i<oct;i++){ s+=a*(1.-abs(vn(p,per)*2.-1.)); n+=a; p*=2.; per*=2.; a*=.5; }
  return s/n;
}
// worley: x=F1 y=F2-F1 (edge), z=cell id
vec3 wor(vec2 p, vec2 per){
  vec2 i=floor(p), f=fract(p); float d1=9., d2=9., id=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y), c=mod(i+g,per), o=h22(c); float d=length(g+o-f);
    if(d<d1){ d2=d1; d1=d; id=h21(c+7.7);} else if(d<d2) d2=d;
  }
  return vec3(d1,d2-d1,id);
}
float sat(float x){ return clamp(x,0.,1.); }
// loose stones: domes scattered on worley cells; returns height, sets id
float stones(vec2 p, vec2 per, float keep, float r, out float id){
  vec3 w=wor(p,per); id=w.z;
  float on=step(w.z,keep);
  return on*sqrt(sat(1.-pow(w.x/r,2.)));
}
struct S { float h; vec3 c; float r; float m; float ao; };
`;

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

// ---- the surface functions ------------------------------------------------
// uv is 0..1 over the tile. uW/uL are the metric size of the tile.
const SURF = {
  // compacted wasteland soil: pebbles, hairline drying cracks, footpath dust
  soil: /* glsl */ `
  S surf(vec2 uv){ S s; vec2 P=vec2(8.);
    float big=fbm(uv*4.,vec2(4.),5), mid=fbm(uv*16.+3.,vec2(16.),5), fine=fbm(uv*96.,vec2(96.),3);
    vec2 wp=uv*9.+vec2(fbm(uv*18.,vec2(18.),3),fbm(uv*18.+9.,vec2(18.),3))*.7;
    vec3 cr=wor(wp,vec2(9.));
    float crackZone=smoothstep(.5,.66,fbm(uv*3.+11.,vec2(3.),3));
    float crack=(1.-smoothstep(.0,.055,cr.y))*crackZone;
    float id1,id2,id3; float st=stones(uv*26.,vec2(26.),.42,.36,id1);
    float st2=stones(uv*64.+.3,vec2(64.),.5,.4,id2);
    float st3=stones(uv*11.+.7,vec2(11.),.13,.3,id3);
    float stone=max(max(st*.55,st2*.25),st3*1.);
    s.h=.34+big*.22+mid*.16+fine*.06-crack*.3;
    s.h=max(s.h,s.h*.75+stone*.5);
    vec3 a=mix(vec3(.42,.36,.29),vec3(.60,.53,.43),mid*.8+big*.4-.1);
    a=mix(a,vec3(.70,.63,.52),smoothstep(.55,.8,big)*.4);
    a*=.80+fine*.4; a*=1.-crack*.62;
    float sid=st3>.0?id3:(st>.0?id1:id2);
    vec3 sc=mix(vec3(.42,.40,.37),vec3(.62,.57,.50),fract(sid*17.))*(.7+.45*stone);
    a=mix(a,sc,smoothstep(.02,.2,stone)*.85);
    s.c=a; s.r=.96-stone*.16; s.m=0.; s.ao=1.-crack*.6-(1.-smoothstep(.0,.5,s.h))*.35; return s; }`,

  // matted dead grass over dirt: thousands of overlapping directional blades
  grass: /* glsl */ `
  S surf(vec2 uv){ S s;
    float big=fbm(uv*3.,vec2(3.),4), mid=fbm(uv*14.+2.,vec2(14.),4);
    float h=0.; vec3 col=vec3(.30,.25,.17)*(.7+.5*mid); float hue=0.;
    for(int L=0;L<7;L++){
      float fl=float(L); float N=20.+fl*5.;
      vec2 g=uv*N+vec2(fl*.37,fl*.71); vec2 i0=floor(g);
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
        vec2 c=i0+vec2(x,y); vec2 cm=mod(c,vec2(N)); vec3 r=h32(cm+fl*31.);
        vec2 q=g-c-r.xy; float a=r.z*6.283+(fbm(cm/N*4.,vec2(4.),2)-.5)*3.;
        float ca=cos(a), sa=sin(a); q=vec2(ca*q.x+sa*q.y,-sa*q.x+ca*q.y);
        q.y+=q.x*q.x*.35*(r.x-.5);
        float len=.75+.25*r.y, t=abs(q.x)/len; float w=.055*(1.-t*t);
        float b=smoothstep(w,w*.35,abs(q.y))*step(t,1.);
        float bh=(.30+fl*.085+r.y*.2)*(1.-t*.5);
        if(b>.3&&bh>h){ h=bh; hue=fract(r.x*7.+r.y);
          vec3 straw=mix(vec3(.58,.49,.30),vec3(.42,.40,.22),smoothstep(.3,.8,hue));
          straw=mix(straw,vec3(.33,.24,.15),step(.86,hue));
          col=straw*(.45+.75*bh)*(1.-.3*smoothstep(.5,1.,abs(q.y)/max(w,.001))); }
      } }
    s.h=.1+h*.8+mid*.1; s.c=col*(.8+big*.4); s.r=.93; s.m=0.; s.ao=.45+.55*smoothstep(.05,.7,h); return s; }`,

  // coarse gravel / broken masonry scree
  gravel: /* glsl */ `
  S surf(vec2 uv){ S s; float h=0.; float id=0.; float base=fbm(uv*20.,vec2(20.),4);
    vec2 w=vec2(fbm(uv*24.,vec2(24.),2),fbm(uv*24.+5.,vec2(24.),2))*.5;
    for(int L=0;L<3;L++){ float n=L==0?34.:(L==1?19.:9.); float am=L==0?.38:(L==1?.62:1.); float keep=L==0?.95:(L==1?.62:.3);
      vec3 c=wor(uv*n+w*(n/19.)+float(L)*.31,vec2(n)); float on=step(c.z,keep);
      float d=on*sat(c.y*2.4)*(.55+.45*fract(c.z*37.)); d=sqrt(d)*am; if(d>h){h=d;id=fract(c.z*91.3);} }
    float fine=fbm(uv*110.,vec2(110.),3);
    s.h=h*.82+fine*.1+base*.08;
    vec3 sc=mix(vec3(.36,.34,.32),vec3(.60,.56,.50),id); sc=mix(sc,vec3(.52,.33,.24),step(.86,id));
    s.c=mix(vec3(.38,.33,.27)*(.6+.6*base),sc*(.74+.4*fine),smoothstep(.12,.3,h));
    s.r=.92-h*.1; s.m=0.; s.ao=.35+.65*smoothstep(.05,.55,h); return s; }`,

  // fractured, layered cliff rock
  rock: /* glsl */ `
  S surf(vec2 uv){ S s;
    vec2 w=vec2(fbm(uv*5.,vec2(5.),4),fbm(uv*5.+7.,vec2(5.),4));
    float strat=fbm(vec2(uv.x*3.+w.x*1.2,uv.y*17.+w.y*2.5),vec2(3.,17.),5);
    vec3 c1=wor(uv*vec2(5.,7.)+w*1.3,vec2(5.,7.)), c2=wor(uv*vec2(15.,19.)+w*2.,vec2(15.,19.));
    float cr=1.-smoothstep(0.,.07,c1.y), cr2=1.-smoothstep(0.,.05,c2.y);
    float fine=fbm(uv*70.,vec2(70.),4);
    s.h=.3+strat*.42+c1.z*.2+c2.z*.09+fine*.1-cr*.3-cr2*.09;
    vec3 a=mix(vec3(.36,.33,.30),vec3(.62,.57,.51),strat); a*=.82+.3*c1.z; a*=.8+.42*fine; a*=1.-cr*.5-cr2*.2;
    a=mix(a,vec3(.50,.35,.24),smoothstep(.55,.75,fbm(uv*6.+3.,vec2(6.),4))*.45);
    s.c=a; s.r=.88; s.m=0.; s.ao=1.-cr*.6-cr2*.25; return s; }`,

  // wind-rippled sand / ash
  sand: /* glsl */ `
  S surf(vec2 uv){ S s; vec2 w=vec2(fbm(uv*4.,vec2(4.),4),fbm(uv*4.+5.,vec2(4.),4));
    float rp=sin((uv.y*13.+w.x*2.6+sin(uv.x*6.2832)*.25)*6.2832); rp=.5+.5*rp; rp=pow(rp,1.5);
    float big=fbm(uv*3.+1.,vec2(3.),4), fine=fbm(uv*128.,vec2(128.),2); float id; float st=stones(uv*40.,vec2(40.),.07,.3,id);
    s.h=.3+rp*.24*(.5+big)+big*.3+fine*.05+st*.25;
    s.c=mix(vec3(.60,.54,.44),vec3(.76,.70,.59),rp*.5+big*.5)*(.86+fine*.25); s.c=mix(s.c,vec3(.36,.33,.3),st*.8);
    s.r=.95; s.m=0.; s.ao=.8+.2*rp; return s; }`,

  // universal object grime, sampled triplanar over every prop in the world.
  // c.r broad staining, c.g fine pitting, c.b vertical run-off, h relief
  grime: /* glsl */ `
  S surf(vec2 uv){ S s;
    float a=fbm(uv*4.,vec2(4.),6), b=fbm(uv*11.+4.,vec2(11.),5);
    float st=smoothstep(.42,.78,a*.62+b*.38);
    float pit=smoothstep(.55,.85,fbm(uv*46.,vec2(46.),4));
    float x=uv.x*40.; float col=h11(floor(x)); float col2=vn(vec2(uv.x*58.,uv.y*2.),vec2(58.,2.));
    float run=smoothstep(.5,.95,col2)*(.4+.6*vn(vec2(uv.x*17.,uv.y*3.),vec2(17.,3.)));
    vec3 cr=wor(uv*7.+vec2(b,a)*1.4,vec2(7.)); float crack=(1.-smoothstep(0.,.03,cr.y))*smoothstep(.45,.6,fbm(uv*3.+2.,vec2(3.),3));
    float fine=fbm(uv*90.,vec2(90.),3);
    s.h=.5+a*.2+b*.12+fine*.16-pit*.22-crack*.4;
    s.c=vec3(st,pit*.8+crack*.2,run); s.r=.5+fine*.5; s.m=crack; s.ao=1.-crack*.7; return s; }`,

  // tarmac aggregate, tiled every ~1.4 m under the big road bake
  aggregate: /* glsl */ `
  S surf(vec2 uv){ S s; vec3 a=wor(uv*46.,vec2(46.)), b=wor(uv*92.+.5,vec2(92.));
    float d=sat(a.y*1.7)*(.4+.6*a.z), e=sat(b.y*1.6)*.55*b.z; float h=max(d,e);
    float f=fbm(uv*160.,vec2(160.),2); s.h=h*.85+f*.12;
    float br=.36+.36*h*(.5+fract(a.z*31.)); br=mix(br,.72,step(.93,a.z)*step(e,d)*.7);
    s.c=vec3(br)*vec3(1.,.985,.96)*(.85+.3*f); s.r=.94-.3*step(.75,a.z)*h; s.m=0.; s.ao=.55+.45*h; return s; }`,

  // corrugated sheet with peeling paint and rust-through
  corrugated: /* glsl */ `
  S surf(vec2 uv){ S s; float w=.5+.5*cos(uv.x*24.*6.2832);
    float a=fbm(uv*vec2(5.,4.),vec2(5.,4.),6), b=fbm(uv*vec2(40.,9.),vec2(40.,9.),4);
    float seam=smoothstep(.012,.0,abs(fract(uv.y*2.)-.5)); float lower=1.-abs(fract(uv.y*2.)-.5)*2.;
    float rust=smoothstep(.43,.62,a*.6+b*.3+lower*.12); float deep=smoothstep(.6,.76,a*.62+b*.38);
    vec3 paint=vec3(.60,.60,.57)*(.85+.25*b); vec3 ru=mix(vec3(.45,.22,.10),vec3(.24,.12,.07),b);
    s.c=mix(paint,ru,rust); s.c=mix(s.c,vec3(.10,.06,.045),deep*.7); s.c*=.75+.25*w; s.c*=1.-seam*.5;
    vec2 bp=fract(uv*vec2(12.,6.))-.5; float bolt=smoothstep(.09,.05,length(bp*vec2(1.,1.)));
    s.h=w*.72+b*.1-rust*.05+bolt*.1; s.r=mix(.52,.93,rust); s.m=mix(.35,.12,rust); s.ao=.6+.4*w; return s; }`,

  // brick showing through fallen render
  brick: /* glsl */ `
  S surf(vec2 uv){ S s; vec2 g=uv*vec2(8.,20.); float row=floor(g.y); g.x+=mod(row,2.)*.5; vec2 c=vec2(mod(floor(g.x),8.),row), f=fract(g);
    vec2 e=min(f,1.-f)*vec2(1./8.,1./20.)*60.; float br=smoothstep(.08,.35,min(e.x,e.y)+(.5-fbm(uv*50.,vec2(50.),3))*.25);
    float r=h21(c); float a=fbm(uv*3.+1.,vec2(3.),6), n=fbm(uv*60.,vec2(60.),4);
    vec3 bc=mix(vec3(.42,.20,.13),vec3(.30,.17,.13),r); bc=mix(bc,vec3(.52,.34,.22),step(.84,r)); bc*=.7+.6*n;
    vec3 col=mix(vec3(.42,.39,.35)*(.7+.5*n),bc,br); float h=br*.4*(.75+.35*r)+n*.1;
    float pl=smoothstep(.47,.50,a+(n-.5)*.07); vec3 pc=vec3(.58,.53,.45)*(.72+.45*fbm(uv*9.,vec2(9.),5));
    float lip=smoothstep(.45,.475,a+(n-.5)*.07)-pl; col=mix(col,pc,pl); h=mix(h,.62+n*.06,pl); col*=1.-lip*.45;
    s.c=col; s.h=h; s.r=.93; s.m=0.; s.ao=mix(.55+.45*br,1.,pl)-lip*.3; return s; }`,

  // weathered board cladding
  planks: /* glsl */ `
  S surf(vec2 uv){ S s; float n=10.; float i=floor(uv.x*n), f=fract(uv.x*n); float r=h11(i+3.); float r2=h11(i+9.);
    float seg=fract(uv.y*2.+r); float gap=smoothstep(0.,.05,min(f,1.-f)); float butt=smoothstep(0.,.006,min(seg,1.-seg));
    float gr=fbm(vec2(uv.x*120.,uv.y*6.+r*5.*0.),vec2(120.,6.),4); float kn=fbm(vec2(uv.x*30.,uv.y*4.),vec2(30.,4.),4);
    vec3 a=mix(vec3(.34,.29,.24),vec3(.52,.47,.41),gr)*(.62+.6*r); a=mix(a,vec3(.26,.16,.10),smoothstep(.55,.8,kn)*.6);
    float paint=smoothstep(.56,.6,fbm(uv*vec2(14.,5.),vec2(14.,5.),5)*.8+r2*.2); a=mix(a,vec3(.55,.56,.50)*(.8+.3*gr),paint*.8);
    float hole=gap*butt; s.c=a*(.15+.85*hole); s.h=hole*(.6+.25*gr+.12*r); s.r=.92; s.m=0.; s.ao=.3+.7*hole; return s; }`,

  // concrete apartment-block facade: 4 bays x 4 floors of blown-out windows
  facade: /* glsl */ `
  S surf(vec2 uv){ S s; vec2 g=uv*vec2(4.,4.); vec2 c=floor(g), f=fract(g); float r=h21(c+uSeed), r2=h21(c+uSeed+11.), r3=h21(c+uSeed+23.);
    float n=fbm(uv*40.,vec2(40.),5), a=fbm(uv*5.+uSeed,vec2(5.),6); float run=smoothstep(.45,.9,vn(vec2(uv.x*64.,uv.y*3.),vec2(64.,3.)));
    vec3 conc=mix(vec3(.40,.38,.35),vec3(.60,.57,.52),a)*(.78+.4*n);
    vec2 lo=vec2(.2,.24), hi=vec2(.8,.80); if(r3>.72) lo.y=.04;
    float ragged=(r>.78)?(fbm(uv*22.,vec2(22.),4)-.35)*.34:0.; vec2 q=max(lo-f,f-hi); float d=max(q.x,q.y)-ragged; float win=smoothstep(.004,-.004,d);
    float sill=smoothstep(.02,.0,abs(f.y-lo.y+.012))*step(lo.x-.05,f.x)*step(f.x,hi.x+.05); float slab=smoothstep(.055,.035,min(f.y,1.-f.y));
    float below=smoothstep(lo.y,lo.y-.24,f.y)*0.+step(f.y,lo.y)*step(lo.x,f.x)*step(f.x,hi.x)*run;
    conc*=1.-below*.55; conc*=1.-run*.22; float soot=(r2>.62)?smoothstep(.55,.0,abs(f.x-.5))*smoothstep(hi.y-.04,hi.y+.02,f.y)*smoothstep(1.35,hi.y,f.y):0.;
    conc=mix(conc,vec3(.05,.045,.04),soot*.8);
    vec3 cr=wor(uv*7.+a*2.,vec2(7.)); float crack=(1.-smoothstep(0.,.025,cr.y))*smoothstep(.5,.6,a); conc*=1.-crack*.6;
    float spall=smoothstep(.60,.63,fbm(uv*13.+3.,vec2(13.),4)); conc=mix(conc,vec3(.34,.27,.22)*(.7+.6*n),spall*.7);
    vec3 dark=vec3(.022,.021,.02)+vec3(.05,.045,.04)*smoothstep(.3,.9,f.y)*r; vec2 w=(f-lo)/(hi-lo);
    float frame=max(smoothstep(.03,.015,abs(w.x-.5)),smoothstep(.035,.02,min(min(w.x,1.-w.x),min(w.y,1.-w.y))))*step(r,.55)*step(.2,r);
    vec2 wg=(w-.5)*2.; float shard=step(.35+.75*h21(floor(vec2(atan(wg.y,wg.x)*2.4,0.))+c*3.),length(wg))*step(r2,.45); vec3 inside=mix(dark,vec3(.09,.11,.12),shard);
    if(r>.60&&r<.70){ float bd=fract(w.y*4.+(w.x-.5)*.3*(r2-.5)); inside=mix(vec3(.25,.19,.13)*(.6+.5*n),dark,step(.86,bd)); }
    inside=mix(inside,vec3(.30,.27,.23),frame);
    s.c=mix(conc,inside,win); s.h=mix(.62+slab*.2+n*.08-crack*.2-spall*.12+sill*.2,.05+frame*.25,win); s.r=mix(.92,mix(.9,.18,shard*(1.-frame)),win); s.m=0.; s.ao=mix(1.-crack*.4,.5,win); return s; }`,

  // brick industrial hall: piers and tall gridded windows, most panes gone
  factory: /* glsl */ `
  S surf(vec2 uv){ S s; vec2 g=uv*vec2(3.,1.); vec2 c=floor(g), f=fract(g); float n=fbm(uv*60.,vec2(60.),4), a=fbm(uv*4.+uSeed,vec2(4.),6);
    vec2 bg=uv*vec2(34.,64.); float row=floor(bg.y); bg.x+=mod(row,2.)*.5; vec2 bc=vec2(mod(floor(bg.x),34.),row), bf=fract(bg); vec2 be=min(bf,1.-bf)*vec2(1.9,1.); float br=smoothstep(.04,.20,min(be.x,be.y)); float r=h21(bc);
    vec3 bcC=mix(vec3(.40,.20,.13),vec3(.26,.15,.12),r); bcC=mix(bcC,vec3(.47,.30,.2),step(.88,r)); vec3 col=mix(vec3(.33,.30,.27),bcC*(.7+.6*n),br); float h=.62+br*.05;
    float run=smoothstep(.45,.95,vn(vec2(uv.x*70.,uv.y*2.),vec2(70.,2.))); col*=1.-run*.4; col=mix(col,vec3(.07,.06,.055),smoothstep(.55,.8,a)*.55);
    float pier=smoothstep(.09,.075,min(f.x,1.-f.x)); h+=pier*.18; float band=max(smoothstep(.93,.94,f.y),smoothstep(.10,.09,f.y)); h+=band*.14; col=mix(col,vec3(.42,.39,.35)*(.7+.5*n),band*.8);
    float arch=.80+.07*sqrt(max(0.,1.-pow((f.x-.5)/.34,2.))); vec2 lo=vec2(.17,.17), hi=vec2(.83,arch); vec2 q=max(lo-f,f-hi); float d=max(q.x,q.y); float win=smoothstep(.003,-.003,d); vec2 w=(f-lo)/(vec2(.83,.87)-lo);
    vec2 pg=w*vec2(6.,9.); vec2 pc=floor(pg), pf=fract(pg); float mun=max(smoothstep(.10,.06,min(pf.x,1.-pf.x)),smoothstep(.10,.06,min(pf.y,1.-pf.y))); float pr=h21(pc+c*13.+uSeed*3.); float big=vn(w*3.+c*5.+uSeed,vec2(512.)); float gone=step(.42,pr*.6+big*.55);
    float jag=step(.18+.5*pr,length(pf-.5)+(.2*h21(floor(pf*5.)+pc))); vec3 glass=mix(vec3(.10,.13,.13),vec3(.26,.27,.23),pr)*(.6+.6*n); vec3 hole=vec3(.016,.015,.014); vec3 ins=mix(glass,mix(hole,glass,jag*.7),gone); float fr=mun*step(big,.86); ins=mix(ins,mix(vec3(.20,.11,.07),vec3(.12,.13,.12),n),fr);
    s.c=mix(col,ins,win); s.h=mix(h,.18+fr*.2,win); s.r=mix(.93,mix(mix(.22,.9,gone),.85,fr),win); s.m=0.; s.ao=mix(.6+.4*br,.6,win); return s; }`,

  // curtain-wall skyscraper: grimy glass grid with whole panels punched out
  curtain: /* glsl */ `
  S surf(vec2 uv){ S s; vec2 g=uv*vec2(8.,8.); vec2 c=floor(g), f=fract(g); float n=fbm(uv*40.,vec2(40.),4), a=fbm(uv*5.+uSeed,vec2(5.),5), run=smoothstep(.4,.95,vn(vec2(uv.x*80.,uv.y*2.),vec2(80.,2.)));
    float mu=max(smoothstep(.07,.05,min(f.x,1.-f.x)),smoothstep(.06,.04,min(f.y,1.-f.y))); float sp=step(f.y,.30); float r=h21(c+uSeed), big=vn(uv*4.+uSeed,vec2(4.)); float gone=step(.62,r*.5+big*.62);
    vec3 glass=mix(vec3(.055,.075,.085),vec3(.10,.115,.115),r)*(.8+.4*n); vec3 span=vec3(.16,.17,.17)*(.8+.4*n); vec3 col=mix(glass,span,sp); col=mix(col,vec3(.40,.35,.28),smoothstep(.45,.8,a)*.35+run*.18);
    vec3 cr=wor(g*2.2+r*9.,vec2(512.)); float crk=(1.-smoothstep(0.,.03,cr.y))*step(.35,r)*step(r,.55); col=mix(col,vec3(.4),crk*.35);
    vec3 hole=mix(vec3(.018),vec3(.16,.14,.12),smoothstep(.10,.03,abs(f.y-.12))); col=mix(col,hole,gone); col=mix(col,vec3(.24,.22,.20)*(.7+.5*n),mu); 
    s.c=col; s.h=mix(.4,.1,gone)+mu*.35; s.r=mix(mix(.14+.5*smoothstep(.4,.8,a)+.2*run,.95,gone),.65,mu); s.m=mu*.3; s.ao=1.-gone*.4; return s; }`,
};

// the road itself: uW across x uL along, painted in metres
const ROAD_COMMON = /* glsl */ `
  uniform float uW, uL, uSeed, uWet; uniform vec3 uRoadC, uDirtC;
  float lineX(float x, float c, float w){ return smoothstep(w,w*.6,abs(x-c)); }
`;
const ROADS = {
  asphalt: /* glsl */ `
  S surf(vec2 uv){ S s; vec2 p=uv*vec2(uW,uL); float hw=uW*.5; float ax=abs(p.x-hw); float edge=hw-ax; vec2 per=vec2(4096.,uL);
    float big=fbm(p*.25*vec2(1.,1.)+uSeed,vec2(4096.,uL*.25),5), mid=fbm(p*1.+uSeed,per,5), fine=fbm(p*8.,per*8.,4);
    // base binder, sun-bleached, with paving-lane tone differences
    float lane=step(hw,p.x); vec3 a=uRoadC*(.80+.42*big)*(.90+.2*fine)*(1.+.07*(lane-.5)); float r=.90; float h=.5+fine*.05+mid*.05;
    // polished wheel paths + dark oil spine per lane
    float lx=abs(ax-hw*.46); float wt=smoothstep(.55,.05,abs(lx-.95))*(.5+.6*mid); r-=wt*.16; a*=1.-wt*.13; h-=wt*.025;
    float oil=smoothstep(.55,.0,lx)*smoothstep(.35,.7,fbm(p*vec2(1.3,.25),vec2(4096.,uL*.25),4)); a*=1.-oil*.3; r-=oil*.1;
    // utility repair patches
    vec2 pg=p/vec2(uW*.25,uL/10.); vec2 pc=floor(pg); pc.y=mod(pc.y,10.); vec3 pr=h32(pc+uSeed); vec2 pf=fract(pg);
    vec2 pl=vec2(.05+.3*pr.x,.05+.4*pr.y), ph=vec2(.98-.2*pr.y,.95-.35*pr.x); vec2 pd=max(pl-pf,pf-ph)*vec2(uW*.25,uL/10.); float pdist=max(pd.x,pd.y)+(mid-.5)*.12;
    float patchM=smoothstep(.02,-.02,pdist)*step(pr.z,.34); float seam=smoothstep(.07,.03,abs(pdist))*step(pr.z,.34);
    a=mix(a,uRoadC*(pr.x>.5?.55:1.22)*(.9+.2*fine),patchM*.85); h+=patchM*.03;
    // cracking: alligator zones and long wandering fractures
    vec2 wv=vec2(fbm(p*1.7,per*1.7,3),fbm(p*1.7+5.,per*1.7,3));
    float zone=smoothstep(.57,.72,fbm(p*.5+vec2(9.,0.)+uSeed,vec2(4096.,uL*.5),4)+smoothstep(1.6,.2,edge)*.16)*(1.-patchM*.8);
    vec3 al=wor(p*5.+wv*1.1,per*5.); float alig=(1.-smoothstep(.02,.10,al.y))*zone*.6;
    vec3 al2=wor(p*.5*vec2(1.,1.)+wv*1.5,vec2(4096.,uL*.5)); float lng=(1.-smoothstep(.006,.028,al2.y+ (fine-.5)*.02));
    float tarZ=smoothstep(.62,.72,vn(p*.25+3.,vec2(4096.,uL*.25))); float tar=(1.-smoothstep(.016,.04,al2.y+(mid-.5)*.03))*tarZ*smoothstep(.36,.52,fbm(p*.9+21.,per*.9,3)); lng*=1.-tarZ;
    float crack=max(alig,lng*.9);
    a*=1.-crack*.42; h-=crack*.13; a=mix(a,vec3(.018),max(tar,seam*step(.4,pr.y))*.62); r=mix(r,.68,max(tar,seam*step(.4,pr.y))*.8); h+=tar*.05;
    // paint: long since anybody cared
    float wear=smoothstep(.42,.68,fbm(p*vec2(6.,3.),per*vec2(1.,3.),5)*.65+fbm(p*.4+2.,vec2(4096.,uL*.4),3)*.45);
    float dash=smoothstep(.0,.05,.40-abs(fract(p.y/(uL/4.))-.5)*1.); float paint=max(lineX(ax,hw-.42,.075),max(lineX(p.x,hw-.13,.06),lineX(p.x,hw+.13,.06)*dash)*step(.0,1.));
    paint*=1.-wear*.93; paint*=1.-crack; paint*=1.-patchM; vec3 pcOl=mix(vec3(.62,.60,.54),vec3(.62,.44,.13),step(ax,.5)); a=mix(a,pcOl*(.7+.4*mid),paint*.82); r=mix(r,.7,paint); h+=paint*.02;
    // potholes down to the gravel base
    vec2 hg=p/vec2(uW*.2,uL/13.); vec2 hc=floor(hg); hc.y=mod(hc.y,13.); vec3 hr=h32(hc+uSeed*3.+40.); vec2 hp=(fract(hg)-(.3+.4*hr.xy))*vec2(uW*.2,uL/13.);
    float hrad=(.16+.42*hr.y*hr.y)*step(hr.z,.2); float hd=length(hp*vec2(1.2,.85))+(fbm(p*3.5,per*vec2(1.,3.5)*1.,4)-.5)*.5; float hole=hrad>.0?smoothstep(hrad+.05,hrad-.05,hd):0.; float rim=hrad>.0?smoothstep(.16,.0,abs(hd-hrad-.03)):0.;
    float gid; float gs=stones(p*9.,per*9.,.9,.55,gid); a=mix(a,uDirtC*(.42+.35*gs*(.6+gid*.6)),hole); h=mix(h,.10+gs*.14,hole); r=mix(r,.95,hole); a*=1.-rim*.35*(1.-hole);
    // crumbled edges, blown sand, dirt washed in from the verge
    float rag=fbm(p*vec2(1.4,.9)+uSeed,per*vec2(1.,.9)*1.,5); float eat=smoothstep(.10,-.04,edge-(rag*rag*1.35-.10)); a=mix(a,uDirtC*(.62+.5*gs*gid),eat); h=mix(h,.22+gs*.16,eat); r=mix(r,.96,eat);
    float sand=smoothstep(.40,.86,(1.-smoothstep(.0,2.6,edge))*.62+fbm(p*vec2(.9,.5)+31.,per*vec2(1.,.5),5)*.62)+smoothstep(.62,.82,big)*.3; sand*=.7+.5*fine; sand=sat(sand);
    a=mix(a,uDirtC*(.86+.3*fine),sand*.74); r=mix(r,.96,sand*.8); h=mix(h,h+.06,sand);
    // skid scars
    float sk=0.; for(int i=0;i<4;i++){ float fi=float(i); vec3 q=h32(vec2(fi,uSeed+8.)); float y0=q.y*uL; float dy=mod(p.y-y0+uL,uL); float ln=6.+q.x*12.; float cx=hw+(q.z-.5)*uW*.75+sin(dy*.16+q.x*6.)*.7*(q.x-.4); sk+=lineX(p.x,cx,.085)*step(dy,ln)*smoothstep(0.,2.,dy)*smoothstep(ln,ln*.5,dy)*step(.35,fine+mid*.4);} a*=1.-sat(sk)*.5*(1.-sand);
    // rain: standing water fills the holes, cracks and wheel paths
    float pud=uWet*smoothstep(.56,.40,h-big*.16+.05-wt*.03); a*=1.-uWet*.42; r=mix(r,.36,uWet*.7); r=mix(r,.05,pud); h=mix(h,.40,pud);
    s.c=a; s.h=h; s.r=r; s.m=0.; s.ao=1.-crack*.5-hole*.35; return s; }`,

  dirt: /* glsl */ `
  S surf(vec2 uv){ S s; vec2 p=uv*vec2(uW,uL); float hw=uW*.5; float ax=abs(p.x-hw); float edge=hw-ax; vec2 per=vec2(4096.,uL);
    float big=fbm(p*.25+uSeed,vec2(4096.,uL*.25),5), mid=fbm(p+uSeed,per,5), fine=fbm(p*8.,per*8.,4);
    vec3 a=uDirtC*(.68+.5*mid)*(.84+.3*fine); a=mix(a,uDirtC*vec3(1.22,1.18,1.1),smoothstep(.5,.78,big)*.6); float r=.96, h=.5+mid*.16+fine*.07;
    // braided wheel ruts: each wanders on its own, tread blocks printed inside
    for(int i=0;i<5;i++){ float fi=float(i); float q=h11(fi+uSeed); float cx=hw+(fi-2.)*uW*.155+sin(p.y*6.2832/uL*(1.+floor(q*3.))+q*9.)*.75+(fbm(vec2(p.y*.25,fi*7.),vec2(uL*.25,4096.),3)-.5)*1.1;
      float d=abs(p.x-cx); float w=.20+.16*q; float rut=smoothstep(w,w*.35,d)*(.45+.7*fbm(vec2(p.y*.5,fi*3.+2.),vec2(uL*.5,4096.),3)); float berm=smoothstep(.13,.0,abs(d-w-.07));
      float tr=.5+.5*sin((p.y+abs(p.x-cx)*.9)*46.024); h-=rut*.3; h+=berm*.12; h+=rut*tr*.06; a*=1.-rut*.36; a*=1.+berm*.13; r-=rut*.07; }
    // embedded stones
    float i1,i2; float g1=stones(p*9.+mid*.6,per*9.,.10,.34,i1), g2=stones(p*4.+mid,per*4.,.045,.26,i2); float gs=max(g1,g2*1.6)*smoothstep(.35,.6,big+mid*.3); a=mix(a,uDirtC*mix(.55,1.05,fract(i1*13.+i2*7.))*(.7+.4*gs)*vec3(.95,.97,1.),smoothstep(.05,.3,gs)*.8); h+=gs*.16;
    // last scabs of the old tarmac, with a crumbled lip and ghost of a line
    float sc=fbm(p*vec2(.42,.30)+uSeed*2.+20.,vec2(4096.,uL*.30),5)+(fbm(p*3.,per*3.,4)-.5)*.16; sc-=smoothstep(1.5,.0,edge)*.2; float scab=smoothstep(.565,.585,sc); float lip=smoothstep(.04,.0,abs(sc-.572));
    vec2 wv=vec2(fbm(p*1.7,per*vec2(1.,1.7)*1.,3)); vec3 al=wor(p*2.+wv,per*2.); float crk=(1.-smoothstep(.02,.09,al.y)); vec3 tarc=uRoadC*(.75+.45*mid)*(.88+.24*fine);
    float ghost=lineX(p.x,hw,.07)*step(fract(p.y/(uL/4.)),.5)*smoothstep(.62,.4,fine+mid*.2); tarc=mix(tarc,vec3(.42,.38,.30),ghost*.6); tarc*=1.-crk*.7; tarc=mix(tarc,uDirtC*.95,smoothstep(.5,.72,fbm(p*1.6+8.,per*vec2(1.,1.6)*1.,4))*.7);
    a=mix(a,tarc,scab); h=mix(h,.80-crk*.25+fine*.04,scab); r=mix(r,.88,scab); a*=1.-lip*.5;
    // weeds colonising the crown and verges
    float weed=smoothstep(.52,.7,fbm(p*vec2(2.2,1.2)+4.,per*vec2(1.,1.2),4)*.7+smoothstep(.8,.0,abs(p.x-hw))*.2+smoothstep(1.4,.0,edge)*.3)*(1.-scab*.7); a=mix(a,vec3(.27,.25,.13)*(.5+.9*fine),weed*.62); h+=weed*fine*.16;
    float pud=uWet*smoothstep(.50,.38,h+(big-.5)*.2); a*=1.-uWet*.38; r=mix(r,.62,uWet*.7); r=mix(r,.05,pud); a=mix(a,a*.6,pud); h=mix(h,.36,pud);
    s.c=a; s.h=h; s.r=r; s.m=0.; s.ao=1.-crk*scab*.5-smoothstep(.45,.2,h)*.35; return s; }`,
};

const flat = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); t.needsUpdate = true; return t; }; // no relief at all, for whoever asks for one

export class SurfaceBakery {
  constructor(renderer, { size = 1024 } = {}) {
    this.r = renderer;
    this.size = size;
    this.aniso = Math.min([1, 2, 6, 16][lvl.rank], renderer.capabilities.getMaxAnisotropy()); // how often a slanted surface is looked up
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.targets = [];
    this.cache = {};
  }

  _rt(w, h, opts) {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, ...opts });
    this.targets.push(rt);
    return rt;
  }

  _draw(rt, frag, uniforms) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.quad.material = mat;
    const prev = this.r.getRenderTarget();
    this.r.setRenderTarget(rt);
    this.r.render(this.scene, this.cam);
    this.r.setRenderTarget(prev); this.r.getContext().flush(); // one at a time: a slow card is not to choke on all of them together
    mat.dispose();
  }

  _bake(body, common, uniforms, w, h, { relief = 1, metresW = 4, metresH = 4, clampU = false } = {}) {
    const mips = {
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter, anisotropy: this.aniso,
      ...(clampU ? { wrapS: THREE.ClampToEdgeWrapping } : {}),
    };
    const head = NOISE + common + 'varying vec2 vUv;\n' + body;
    const ht = this._rt(w, h, { type: THREE.HalfFloatType, ...(clampU ? { wrapS: THREE.ClampToEdgeWrapping } : {}) });
    this._draw(ht, head + 'void main(){ gl_FragColor=vec4(surf(vUv).h,0.,0.,1.); }', uniforms);
    const map = this._rt(w, h, { colorSpace: THREE.SRGBColorSpace, ...mips });
    this._draw(map, head + 'void main(){ S s=surf(vUv); gl_FragColor=vec4(clamp(s.c,0.,1.),clamp(s.h,0.,1.)); }', uniforms);
    const orm = this._rt(w, h, mips);
    this._draw(orm, head + 'void main(){ S s=surf(vUv); gl_FragColor=vec4(clamp(s.ao,0.,1.),clamp(s.r,.03,1.),s.m,1.); }', uniforms);
    if (lvl.lean) { ht.dispose(); this.targets.splice(this.targets.indexOf(ht), 1); return { map: map.texture, normal: (this.flat ||= flat()), orm: orm.texture }; }
    const nrm = this._rt(w, h, mips);
    // relief is the height range in metres; Sobel gives rounder edges than
    // a plain central difference
    this._draw(nrm, /* glsl */ `
      precision highp float; varying vec2 vUv; uniform sampler2D tH; uniform vec2 uPx; uniform vec2 uScale;
      float H(float x,float y){ return texture2D(tH,vUv+vec2(x,y)*uPx).r; }
      void main(){
        float dx=(H(1.,1.)+2.*H(1.,0.)+H(1.,-1.)-H(-1.,1.)-2.*H(-1.,0.)-H(-1.,-1.))/8.;
        float dy=(H(1.,1.)+2.*H(0.,1.)+H(-1.,1.)-H(1.,-1.)-2.*H(0.,-1.)-H(-1.,-1.))/8.;
        vec3 n=normalize(vec3(-dx*uScale.x,-dy*uScale.y,1.));
        gl_FragColor=vec4(n*.5+.5,1.); }`, {
      tH: { value: ht.texture }, uPx: { value: new THREE.Vector2(1 / w, 1 / h) },
      uScale: { value: new THREE.Vector2(relief * w / metresW, relief * h / metresH) },
    });
    ht.dispose();
    this.targets.splice(this.targets.indexOf(ht), 1);
    return { map: map.texture, normal: nrm.texture, orm: orm.texture };
  }

  // tileable set, cached by name+seed
  get(name, { size = this.size, relief = 0.06, metres = 4, seed = 0 } = {}) {
    const key = `${name}|${seed}|${size}`;
    if (this.cache[key]) return this.cache[key];
    const set = this._bake(SURF[name], 'uniform float uSeed;\n', { uSeed: { value: seed } },
      size, size, { relief, metresW: metres, metresH: metres });
    return (this.cache[key] = set);
  }

  road(kind, { width, length = 40, seed = 1, wet = 0, roadColor, dirtColor }) {
    const c = (x) => new THREE.Color(x);
    return this._bake(ROADS[kind], ROAD_COMMON, {
      uW: { value: width }, uL: { value: length }, uSeed: { value: seed }, uWet: { value: wet },
      uRoadC: { value: c(roadColor) }, uDirtC: { value: c(dirtColor) },
    }, this.size, this.size * 4, { relief: kind === 'dirt' ? 0.11 : 0.05, metresW: width, metresH: length, clampU: true });
  }

  dispose() {
    for (const t of this.targets) t.dispose();
    this.targets = [];
    this.cache = {}; this.flat?.dispose();
    this.quad.geometry.dispose();
  }
}
