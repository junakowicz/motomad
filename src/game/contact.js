import * as THREE from 'three';
import { vergeY } from './terrain.js';

// ---------------------------------------------------------------------------
// What ties a bike to the ground it stands on. A machine keeps the light of the
// sky off the road below it: nearly all of it where a tyre touches, less under
// the engine, a little for a good metre to either side. The sun's shadow is a
// different thing and is not there half the time (woods, clouds, tunnels), and
// without this one a bike looks pasted onto the picture. One draw call for
// everybody, worked out per pixel in metres, at every level of detail.
// ---------------------------------------------------------------------------

// the road is drawn a little higher in the middle than at its edges, and a loaded tyre is not round where it stands
export const crown = (T, lateral) => { const u = lateral / T.halfWidth; return T.halfWidth > 1e3 ? 0 : 0.02 - 0.05 * u * u; };
export const SQUASH = 0.008;
export const groundAt = (T, s, lateral, onRoad = true) => (onRoad ? T.heightAt(s) + crown(T, lateral) : vergeY(T, s, lateral));

const VERT = /* glsl */ `
  attribute vec4 iRig, iBody; varying vec2 vP; varying vec4 vRig, vBody; varying float vD;
  void main(){ vP=position.xz; vRig=iRig; vBody=iBody; vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.0); vD=-mv.z; gl_Position=projectionMatrix*mv; }`;
// vRig: front and rear axle along the bike, how far each tyre is off the ground; vBody: sideways reach of the lean, how much stands there, half a tyre (minus: none), lamp
const FRAG = /* glsl */ `
  precision highp float; uniform float uK, uT, uFar; varying vec2 vP; varying vec4 vRig, vBody; varying float vD;
  float tyre(float z, float up){ const float R=0.32; float a=vP.y-z, gap=up+R-sqrt(max(R*R-a*a,0.0)), d=max(abs(vP.x)-vBody.z,0.0), w=0.035+gap*0.9; return abs(a)<R ? exp(-gap/0.075-d*d/(w*w)) : 0.0; }
  void main(){
    float up=max(0.0,min(vRig.z,vRig.w)), mid=0.5*(vRig.x+vRig.y), len=0.5*(vRig.x-vRig.y)+0.12;
    vec2 q=max(abs(vec2(vP.x-vBody.x,vP.y-mid))-vec2(0.13+abs(vBody.x)*0.8,len),0.0); float d=length(q), h=(vBody.z<0.0?0.34:0.78)+up*0.7;
    float body=vBody.y*pow(1.0-d/sqrt(d*d+h*h),1.1)/(1.0+up*1.3);
    vec2 e=abs(vP)/vec2(1.5,2.0); body*=smoothstep(1.0,0.6,e.x)*smoothstep(1.0,0.72,e.y);
    float t=vBody.z<0.0?0.0:max(tyre(vRig.x,vRig.z),tyre(vRig.y,vRig.w)), a=1.0-(1.0-uT*t)*(1.0-body*uK)*(1.0-smoothstep(uFar*0.6,uFar,vD));
    float b=vP.y-vRig.y+0.5; vec3 lamp=vec3(1.0,0.05,0.02)*vBody.w*exp(-b*b*5.0-vP.x*vP.x*7.0)*smoothstep(1.0,0.7,e.y); // the tail light on the tar behind it
    gl_FragColor=vec4(lamp*(1.0-a),a);
  }`;

// half the width of the rubber: the widest a wheel is out where the tread is
export function halfTyre(wheel) { let w = 0; wheel.traverse((o) => { const P = o.isMesh && o.geometry.attributes.position; if (P) for (let i = 0; i < P.count; i += 3) if (Math.hypot(P.getY(i), P.getZ(i)) > 0.28) w = Math.max(w, Math.abs(P.getX(i))); }); return Math.min(0.16, w || 0.06); }

// How high a machine lies: rolled over by that much it rests on the bar end and the peg, not on its middle. Only the odd lever goes under
export function restOn(group, skip, roll) {
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3(), bins = new Uint32Array(120), c = Math.cos(roll), s = Math.sin(roll); let n = 0;
  const walk = (o) => { if (o === skip || !o.visible) return; const P = o.isMesh && !o.isSkinnedMesh && !o.material.transparent && o.geometry.attributes.position; if (P) { M.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < P.count; i += 7) { v.fromBufferAttribute(P, i).applyMatrix4(M); bins[Math.max(0, Math.min(119, Math.floor((v.y * c + v.x * s) * 100) + 100))]++; n++; } } o.children.forEach(walk); };
  walk(group); let k = 0, i = 0; for (; i < 119 && k + bins[i] < n * 0.004; i++) k += bins[i]; return Math.max(0.06, Math.min(0.45, 1 - i / 100));
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
export class Contact {
  // wet: the road mirrors, and needs its alpha for that
  constructor(scene, n, { wet = false, far = 110 } = {}) {
    const g = new THREE.PlaneGeometry(3, 4).rotateX(-Math.PI / 2); this.rig = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.body = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute('iRig', this.rig); g.setAttribute('iBody', this.body); this.rig.setUsage(THREE.DynamicDrawUsage); this.body.setUsage(THREE.DynamicDrawUsage);
    // The road rushes by and is blurred, its shade goes along with the bike and is not: alpha tells the lens which is which (materials.js, maskMotion)
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uK: { value: 0.86 }, uT: { value: 0.9 }, uFar: { value: far } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: wet ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor });
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false; this.max = n; this.n = 0; this.far = far; scene.add(this.mesh);
  }
  // sun: how much of the light comes straight from the sun just now, 0..1. A bike only keeps the sky's light off the
  // road; where the sun gets there anyway it stays bright, and where it does not there is the sun's own shadow already
  begin(sun = 0) { this.n = 0; const U = this.mesh.material.uniforms; U.uK.value = 0.86 - 0.5 * sun; U.uT.value = 0.9 - 0.22 * sun; }
  // on the ground at x, y, z with its slopes; the rest as above
  put(x, y, z, yaw, pitch, roll, wf, wr, upF, upR, side, much, tyre, lamp) {
    if (this.n >= this.max) return; const i = this.n++;
    this.mesh.setMatrixAt(i, _m.compose(_p.set(x, y + 0.012, z), _q.setFromEuler(_e.set(pitch, yaw, roll)), _one)); this.rig.setXYZW(i, wf, wr, upF, upR); this.body.setXYZW(i, side, much, tyre, lamp);
  }
  // a bike where it has just been put for this frame. g: its group, already in place
  bike(T, g, rig, s, lateral, onRoad, { lamp = 0, along = 0 } = {}) {
    const wf = rig.wf, wr = rig.wr, c = Math.cos(along), yf = groundAt(T, s + wf * c, lateral, onRoad), yr = groundAt(T, s + wr * c, lateral, onRoad), k = Math.sin(g.rotation.x), off = (z, y) => Math.max(0, g.position.y - k * z + SQUASH - y);
    const slope = Math.atan2(yf - yr, wf - wr), y0 = yr - (wr * (yf - yr)) / (wf - wr), roll = !onRoad || T.halfWidth > 1e3 ? 0 : (0.1 * lateral) / (T.halfWidth * T.halfWidth);
    this.put(g.position.x, y0, g.position.z, g.rotation.y, -slope, -roll * c, wf, wr, off(wf, yf), off(wr, yr), -Math.sin(g.rotation.z) * 0.42, 0.92, rig.tw || 0.06, lamp);
  }
  // a machine on its side, somebody lying there: side is how far off x and z the middle of it lies
  heap(x, y, z, yaw, long, up, much = 0.85, side = 0) { this.put(x, y, z, yaw, 0, 0, long, -long, up, up, side, much, -1, 0); }
  // after a crash: the machine on its side (w: where it slides, gy the road there, rest from restOn) and the rider some way off
  lying(m, w, rd, y) {
    const p = rd.p.pelvis, h = rd.p.head; this.heap(w.x, w.gy ?? y, w.z, m.rotation.y, 0.7, Math.max(0, m.position.y - (w.gy ?? y) - w.rest), 0.85, -Math.sin(m.rotation.z) * 0.46);
    this.heap(p.x, y, p.z, Math.atan2(h.x - p.x, h.z - p.z), 0.55, Math.max(0, p.y - y - 0.16), 0.7);
  }
  end() { this.mesh.visible = (this.mesh.count = this.n) > 0; if (this.n) this.mesh.instanceMatrix.needsUpdate = this.rig.needsUpdate = this.body.needsUpdate = true; }
}
