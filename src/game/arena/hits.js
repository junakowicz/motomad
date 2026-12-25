import * as THREE from 'three';
import { shared } from '../materials.js';

// ---------------------------------------------------------------------------
// What a machine throws at you, and the mark on the floor that says so first.
//   lob    something heavy through the air; the mark closes until it lands
//   wave   a ring of dust running out over the floor: jump it, or have a wall between
//   lane   a strip: this is where the next thing goes along
// Every one of them is announced through fight.tell(), so the bench can prove
// that nothing ever arrived without its warning.
// ---------------------------------------------------------------------------
const MAX = 36, SEG = 44, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HEAD = `uniform float uT; varying vec2 vP; varying vec4 vK; varying float vW,vX; float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }`;

export class Marks {
  constructor(scene, disp) {
    this.list = []; const P = [], W = [], I = []; // a disc and a low curtain round it: from a saddle a flat ring is only a line
    P.push(0, 0, 0); W.push(0); for (let i = 0; i <= SEG; i++) { const a = i / SEG * 6.2832; P.push(Math.cos(a), 0, Math.sin(a)); W.push(0); } for (let i = 0; i < SEG; i++) I.push(0, i + 2, i + 1);
    const b = P.length / 3; for (let i = 0; i <= SEG; i++) { const a = i / SEG * 6.2832; for (const y of [0, 1]) { P.push(Math.cos(a), y, Math.sin(a)); W.push(1 + y); } } for (let i = 0; i < SEG; i++) { const k = b + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const ring = this._mesh(P, W, I, `vec3 q=vec3(aP.x+position.x*aP.w,aP.y+0.13+position.y*aC.w,aP.z+position.z*aP.w); vP=position.xz; vW=aW>1.5?1.:aW>.5?.001:0.;`,
      `float r=length(vP), a=atan(vP.y,vP.x), t=vK.x; if(r<vX&&vW<=0.) discard; if(vK.w>0.&&dot(vP,vec2(sin(vK.z),cos(vK.z)))<cos(vK.w)*r) discard; vec3 c=vC; float A=0.; vec3 add=vec3(0.);
       if(vW>0.){ float f=1.-vW; float s=n2(vec2(a*9.,uT*3.-vW*2.)); A=0.; add=c*f*f*(.25+.75*s)*(.25+.75*t)*vK.y*.75; }
       else if(vX>0.){ float u=(r-vX)/(1.-vX), e=min(u,1.-u); float line=smoothstep(.0,.012,e)*smoothstep(.05,.035,e); float st=fract(u*1.4+a*9.-uT*(.5+t)); float bar=smoothstep(.0,.08,st)*smoothstep(.42,.34,st)*smoothstep(.05,.1,e); A=(.3+.3*t)*vK.y*(.8+.2*bar); add=c*(line*1.1+bar*(.1+.32*t))*vK.y; }
       else { float grit=n2(vP*9.+3.); float edge=smoothstep(.93,.965,r)*smoothstep(1.,.985,r)*step(.18,n2(vec2(a*7.,1.))); float close=smoothstep(.055,.0,abs(r-(1.-t)))*(.4+.6*t); A=(.16+.34*t)*smoothstep(1.,.8,r)*(.75+.5*grit)*vK.y; add=c*(edge*.9+close*.8)*vK.y*(.55+.45*sin(uT*(8.+t*22.))*t); }
       gl_FragColor=vec4(add,clamp(A,0.,.8));`, disp); scene.add(ring.me); this.ring = ring;
    const strip = this._mesh([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1], [0, 0, 0, 0], [0, 2, 1, 0, 3, 2], 'float cy=cos(aC.w), sy=sin(aC.w); vec2 l=vec2(position.x*aP.w,position.z*aK.z); vec3 q=vec3(aP.x+l.x*cy+l.y*sy,aP.y+0.13,aP.z-l.x*sy+l.y*cy); vP=vec2(position.x*2.,position.z*aK.z); vW=0.;',
      `float x=abs(vP.x), t=vK.x; float ends=smoothstep(0.,3.,vP.y)*smoothstep(vK.z,vK.z-4.,vP.y); float edge=smoothstep(.9,.94,x)*smoothstep(1.,.985,x); float ch=fract((vP.y+x*2.2)/5.-uT*1.6*(.5+t)); float arrow=smoothstep(.0,.1,ch)*smoothstep(.34,.26,ch)*smoothstep(.95,.7,x);
       gl_FragColor=vec4(vC*(edge*.8+arrow*(.12+.35*t))*vK.y*ends,clamp((.12+.3*t)*(1.-x*x*.5)*vK.y*ends,0.,.7));`, disp); scene.add(strip.me); this.strip = strip;
  }
  _mesh(P, W, I, vert, frag, disp) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 1)); g.setIndex(I); const A = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }, aP = A('aP'), aK = A('aK'), aC = A('aC'), aX = A('aX'); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uT: shared.time },
      vertexShader: `attribute float aW; attribute vec4 aP,aK,aC,aX; varying vec3 vC; ${HEAD} void main(){ ${vert} vK=aK; vX=aX.x; vC=aC.rgb; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`, fragmentShader: `precision highp float; varying vec3 vC; ${HEAD} void main(){ ${frag} }` });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 2; disp.push(g, m); return { me, g, aP, aK, aC, aX };
  }
  // r radius; inner leaves the middle free; dir and arc make it a piece of a ring; T seconds until it means it. Returns the mark: move it, end it with .off = true
  ring_(x, z, r, T, { col = [1, 0.42, 0.1], y = 0, high = 1.1, fade = 0.35, dir = 0, arc = 0, inner = 0 } = {}) { const m = { inner, kind: 0, x, y, z, r, T, t: 0, col, high, fade, dir, arc, k: 1 }; this.list.push(m); return m; }
  lane(x, z, ry, len, w, T, { col = [1, 0.42, 0.1], y = 0, fade = 0.35 } = {}) { const m = { kind: 1, x, y, z, ry, len, w, T, t: 0, col, fade, k: 1 }; this.list.push(m); return m; }
  update(dt) {
    let a = 0, b = 0; for (let i = this.list.length - 1; i >= 0; i--) { const m = this.list[i]; m.t += dt; if (m.off) m.t = Math.max(m.t, m.T); if (m.t > m.T + m.fade) this.list.splice(i, 1); }
    for (const m of this.list) { const t = clamp(m.t / m.T, 0, 1), k = m.k * Math.min(1, m.t * 5) * (m.t > m.T ? 1 - (m.t - m.T) / m.fade : 1); if (m.kind === 0 && a < MAX) { const q = this.ring; q.aP.setXYZW(a, m.x, m.y, m.z, m.r); q.aK.setXYZW(a, t, k, m.dir, m.arc); q.aX.setX(a, m.inner / m.r); q.aC.setXYZW(a++, m.col[0], m.col[1], m.col[2], m.high); } else if (m.kind === 1 && b < MAX) { const q = this.strip; q.aP.setXYZW(b, m.x, m.y, m.z, m.w); q.aK.setXYZW(b, t, k, m.len, 0); q.aC.setXYZW(b++, m.col[0], m.col[1], m.col[2], m.ry); } }
    for (const [q, n] of [[this.ring, a], [this.strip, b]]) { q.g.instanceCount = n; q.me.visible = n > 0; if (n) q.aP.needsUpdate = q.aK.needsUpdate = q.aC.needsUpdate = q.aX.needsUpdate = true; }
  }
  clear() { this.list.length = 0; this.update(0); }
}

export class Hits {
  constructor(fight, scene, disp) { this.f = fight; this.scene = scene; this.air = []; this.waves = []; this.pool = {}; this.marks = new Marks(scene, disp); this._v = new THREE.Vector3(); }

  // register the look of a missile once: kind -> Object3D; copies are kept and reused
  look(kind, mesh) { this.pool[kind] = { mesh, free: [] }; }
  _take(kind) { const p = this.pool[kind]; if (!p) return null; const m = p.free.pop() || p.mesh.clone(); m.visible = true; this.scene.add(m); return m; }
  _give(kind, m) { m.visible = false; this.pool[kind].free.push(m); }

  // from: Vector3, to: {x,z}. Lands after T seconds and hits everything within r
  lob(id, from, to, { T = 1.6, r = 5, dmg = 40, arc = 14, kind = 'rock', boom = 0.6, spin = 5, smoke = 0, stay = null, col, done = null, throwUp = 3 } = {}) {
    const F = this.f, y = F.floor.base(to.x, to.z); const told = F.tell(id, T), mark = this.marks.ring_(to.x, to.z, r, T, { y, col });
    this.air.push({ id, told, kind, mesh: this._take(kind), a: from.clone(), b: this._v.set(to.x, y, to.z).clone(), T, t: 0, r, dmg, arc, boom, spin, smoke, stay, done, mark, throwUp, ax: Math.random() * 6 });
  }
  // a ring over the floor, or with arc (half of it, in radians, about the heading dir) a piece of one. Off the ground, or behind something solid, it does nothing to you
  wave(id, x, z, { v = 24, r0 = 3, r1 = 70, dmg = 34, high = 1.0, col = [0.9, 0.55, 0.25], thick = 1.7, throwUp = 4, dir = 0, arc = 0 } = {}) { this.waves.push({ id, told: this.f._told[id], x, z, v, r: r0, r1, dmg, high, hit: false, thick, throwUp, dir, arc, acc: 0, mark: this.marks.ring_(x, z, r0, 99, { col, high: 2.2, fade: 0.25, dir, arc }) }); }

  update(dt) {
    const F = this.f, G = F.g, P = G.player;
    for (let i = this.air.length - 1; i >= 0; i--) {
      const s = this.air[i]; if (!s) break; /* that last one ended the fight, and with it the list */ const u = Math.min(1, (s.t += dt) / s.T), m = s.mesh; if (m) { m.position.lerpVectors(s.a, s.b, u); m.position.y += 4 * s.arc * u * (1 - u); m.rotation.set(s.ax + s.t * s.spin, s.t * s.spin * 0.6, 0); if (s.smoke && Math.random() < dt * 40 * s.smoke) G.smoke.spawn(m.position, 0.6 * s.smoke); }
      if (u < 1) continue; this.air.splice(i, 1); const p = s.b; if (m) this._give(s.kind, m);
      if (s.boom > 0) { G.boom({ x: p.x, y: p.y + 0.8, z: p.z }, s.boom); G.audio.explosion(p, s.boom, 'ground'); } else F.slam(p.x, p.z, -s.boom || 0.5);
      F.quake(p.x, p.z, 0.35 + Math.abs(s.boom) * 0.5); const d = Math.hypot(P.x - p.x, P.z - p.z); if (d < s.r && P.y - p.y < 3) F.harm(s.id, s.dmg * (d < s.r * 0.6 ? 1 : 0.55), { throwUp: d < s.r * 0.6 ? s.throwUp : 0, from: p, stun: 0.9, told: s.told });
      F.breakCover(p.x, p.z, s.r * 0.8, s.dmg); s.done?.(p);
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]; if (!w) break; const k = 1 - w.r / w.r1; w.r += w.v * dt; w.mark.r = w.r; w.mark.k = 0.35 + 0.65 * k; w.mark.t = 60; w.acc += dt * w.r * (w.arc ? w.arc * 0.42 : 1.3); while (w.acc > 1) { w.acc--; const a = w.arc ? Math.PI / 2 - w.dir + (Math.random() - 0.5) * 2 * w.arc : Math.random() * 6.283, x = w.x + Math.cos(a) * w.r, z = w.z + Math.sin(a) * w.r; if (F.floor.edge(x, z).d > 0) G.smoke._emit(x, 0.2, z, Math.cos(a) * w.v * 0.35, 0.8 + Math.random() * 1.6, Math.sin(a) * w.v * 0.35, 0.8 + Math.random() * 0.6, 1.1 + Math.random() * 1.2, 1, 2); }
      const d = Math.hypot(P.x - w.x, P.z - w.z); if (!w.hit && Math.abs(d - w.r) < w.thick && (!w.arc || Math.cos(Math.atan2(P.x - w.x, P.z - w.z) - w.dir) > Math.cos(w.arc))) { if (P.y - F.floor.height(P.x, P.z, P.y) > w.high * 0.7) w.hit = true; else if (d > 3 && F.behind(w.x, w.z)) w.hit = true; else { w.hit = true; F.harm(w.id, w.dmg * (0.6 + 0.4 * k), { throwUp: k > 0.35 ? w.throwUp : 0, from: w, stun: 0.9, told: w.told }); } }
      if (w.r > w.r1) { w.mark.off = true; this.waves.splice(i, 1); }
    }
    this.marks.update(dt);
  }
  clear() { for (const s of this.air) if (s.mesh) this._give(s.kind, s.mesh); this.air.length = this.waves.length = 0; this.marks.clear(); }
}
