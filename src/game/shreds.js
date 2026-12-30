import * as THREE from 'three';
import { shared } from './materials.js';
import { now, fewer } from './detail.js';

// ---------------------------------------------------------------------------
// The small cubes that fly off somebody who is hit (wounds.js). Hundreds at a time, so they
// are worked out on the graphics card: a cube is written down once, where it starts and how it
// leaves, and never touched again. One draw call, and none while nothing flies.
//   const s = new Shreds(scene, { ground: (x, z) => y, eye: camera, more: 1 })   more: that many times as many, for a fight on foot
//   s.burst({ at, dir, vel, type, size, held, lost, cols, cell })
//        at, dir   where the hit went in and which way it was going
//        vel       how fast they were riding: everything keeps that at first, and falls behind
//        lost      [x, y, z, colour, ...] in the world: the cubes the hit has taken out of them
//        cols      colours for the rest: blood, oil, dust
//   s.update(dt), s.clear(), s.dispose()
// eye: far away there are fewer, nobody can count them there.
// ---------------------------------------------------------------------------
const ROOM = [700, 1800, 4500, 9000], SHARE = [0.2, 0.4, 0.75, 1]; // by level of detail
//               how many, blood among them, thrown back, metres a second, glowing
const KINDS = {
  kinetic: [420, 0.3, 0.34, 4.4, 0], incendiary: [320, 0.1, 0.5, 3.2, 0.5], shock: [280, 0.08, 0.6, 4.2, 0.35], corrosive: [360, 0.45, 0.5, 2.6, 0],
  cryo: [460, 0.04, 0.45, 4, 0], explosion: [1100, 0.24, 0, 6, 0.16], scrape: [120, 0.12, 0.2, 2.2, 0], off: [700, 0.36, 0, 4, 0],
};
const SMALL = 0.4; // of the size of the cubes a body is built of: crumbs, not bricks
const DRAG = 1.6, G = 9.81, light = (q, i) => (((q >>> (i * 8)) & 255) / 255) ** 2, rnd = (a = 1) => (Math.random() * 2 - 1) * a;

function paint() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 }), uT = { value: 0 }, uNear = { value: 1 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uT; sh.uniforms.uNear = uNear; sh.uniforms.uKeepA = shared.keepAlpha;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 iA, iB, iC, iD; uniform float uT, uNear; flat varying vec4 vBit; flat varying float vRest;
      vec3 swing(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }`)
      .replace('#include <beginnormal_vertex>', `
      float age = uT - iA.w, land = iC.y, seed = iC.w, air = min(age, land), rest = max(age - land, 0.0), sun = 6.2832;
      vec3 axis = normalize(vec3(sin(seed * 91.0), 0.4 * cos(seed * 57.0), sin(seed * 37.0 + 1.0)) + 1e-3);
      float roll = sun * floor(1.0 + land * (2.0 + 4.0 * fract(seed * 13.0))) * (land > 0.0 ? air / land : 1.0) * (seed > 0.5 ? 1.0 : -1.0), yaw = sun * fract(seed * 7.0);
      vec3 objectNormal = swing(swing(normal, axis, roll), vec3(0.0, 1.0, 0.0), yaw);`)
      .replace('#include <begin_vertex>', `
      float gone = exp(-${DRAG.toFixed(2)} * air); vec3 mid = iA.xyz; mid.xz += iB.xz * (1.0 - gone) / ${DRAG.toFixed(2)}; mid.y += iB.y * air - ${(G / 2).toFixed(3)} * air * air;
      if (rest > 0.0) { float up = 0.26 * (${G} * land - iB.y), hop = 2.0 * up / ${G}; mid.y = iC.z + iC.x * 0.5 + (rest < hop ? up * rest - ${(G / 2).toFixed(3)} * rest * rest : 0.0); mid.xz += iB.xz * gone * 0.55 * (1.0 - exp(-5.0 * rest)) / 5.0; }
      float far = distance(mid, cameraPosition), big = iC.x * step(0.0, age) * clamp((iB.w - age) * 4.0, 0.0, 1.0) * smoothstep(0.35, 1.1, far) * clamp(far * uNear / 3.6, 1.0, 3.8); // none of them in your eye, and still something to see down the road
      vec3 transformed = swing(swing(position * vec3(1.0, 1.0, 1.0 + 0.9 * step(0.82, fract(seed * 29.0))) * big, axis, roll), vec3(0.0, 1.0, 0.0), yaw) + mid;
      float hot = clamp(1.0 - age / 1.1, 0.0, 1.0); vBit = vec4(iD.rgb, iD.w * hot * hot); vRest = step(0.001, rest);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nflat varying vec4 vBit; flat varying float vRest; uniform float uKeepA;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vBit.rgb;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vBit.w > 0.0 ? vec3(1.1, 0.26, 0.03) * vBit.w : vec3(0.1, 0.3, 0.8) * -vBit.w;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = max(uKeepA, vRest);'); // in the air they go along with the bike, on the road they stay behind: the lens blurs only the road (materials.js, maskMotion)
  };
  m.customProgramCacheKey = () => 'shreds'; return { m, uT, uNear };
}

export class Shreds {
  constructor(scene, { ground = () => 0, eye = null, more = 1 } = {}) {
    this.ground = ground; this.eye = eye; this.more = more; this.room = fewer(ROOM[now.rank]) * more; this.k = 0; this.end = -1; this.data = new Float32Array(this.room * 16);
    const g = (this.g = new THREE.InstancedBufferGeometry()), box = new THREE.BoxGeometry(1, 1, 1); g.index = box.index; g.setAttribute('position', box.attributes.position); g.setAttribute('normal', box.attributes.normal);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, 16, 1); this.buf.setUsage(THREE.DynamicDrawUsage); ['iA', 'iB', 'iC', 'iD'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); g.instanceCount = 1;
    const { m, uT, uNear } = paint(); this.uT = uT; this.near = uNear; this.data[3] = 1e9; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; scene.add(this.mesh); this.shy = 3; // there for the first few pictures, with one that never starts, so that it is all built while loading
  }
  burst({ at, dir, vel = null, type = 'kinetic', size = 1, held = false, lost = [], cols = [], cell = 0.0175 }) {
    this.shy = 0;
    this.near.value = Math.min(1, Math.tan(((this.eye?.fov || 60) * Math.PI) / 360) / 0.55); // a long lens brings them closer
    const [many, wet, back, speed, hot] = KINDS[type] || KINDS.kinetic, E = this.eye?.position, far = E ? Math.hypot(E.x - at.x, E.y - at.y, E.z - at.z) * this.near.value : 0, n = Math.min(this.room >> 1, Math.round(many * this.more * Math.pow(size, 1.15) * (held ? 0.55 : 1) * SHARE[now.rank] * Math.min(1, Math.max(0.12, 1.25 - far / 55)))); if (!n) return;
    const T = this.uT.value, D = this.data, vx = (vel?.x || 0) * 0.95, vy = (vel?.y || 0) * 0.95, vz = (vel?.z || 0) * 0.95, L = lost.length / 4, g0 = this.ground(at.x, at.z), t0 = 0.75, dx = (vx * (1 - Math.exp(-DRAG * t0))) / DRAG, dz = (vz * (1 - Math.exp(-DRAG * t0))) / DRAG, run = dx * dx + dz * dz, rise = run > 1 ? this.ground(at.x + dx, at.z + dz) - g0 : 0; // the road may go up or down while they fly
    let deep = 0; for (let i = 0; i < L; i++) deep = Math.max(deep, (lost[i * 4] - at.x) * dir.x + (lost[i * 4 + 1] - at.y) * dir.y + (lost[i * 4 + 2] - at.z) * dir.z); const from = this.k; let end = 0;
    let left = 0, X = 0, Y = 0, Z = 0, Q = 0, wetOne = false, A = 0, U = 0, C = 0; // some come off in clumps that fall apart on the way
    for (let i = 0; i < n; i++) {
      const o = this.k * 16; this.k = (this.k + 1) % this.room; let x, y, z, a, b, c, q, blood = false; const one = left > 0;
      if (one) { left--; x = X + SMALL * cell * Math.round(rnd(1.4)); y = Y + SMALL * cell * Math.round(rnd(1.4)); z = Z + SMALL * cell * Math.round(rnd(1.4)); a = A + rnd(0.28); b = U + rnd(0.28); c = C + rnd(0.28); blood = wetOne && Math.random() < 0.5; q = blood ? cols[(Math.random() * cols.length) | 0] : L && Math.random() < 0.5 ? lost[((Math.random() * L) | 0) * 4 + 3] : Q; }
      else {
        const j = L ? ((Math.random() * L) | 0) * 4 : -1; x = j < 0 ? at.x + rnd(0.05) : lost[j]; y = j < 0 ? at.y + rnd(0.05) : lost[j + 1]; z = j < 0 ? at.z + rnd(0.05) : lost[j + 2]; blood = cols.length > 0 && (j < 0 || Math.random() < wet); q = blood ? cols[(Math.random() * cols.length) | 0] : j < 0 ? 0x26241f : lost[j + 3];
        // what sat near the way out leaves with the shot, what sat near the way in comes back at whoever fired. A blast throws everything outwards
        const s = speed * (0.22 + Math.pow(Math.random(), 2.4) * 1.9) * (held ? 0.8 : 1); if (type === 'explosion' || type === 'off') { a = rnd(); b = 0.1 + Math.random() * 0.95; c = rnd(); const l = s / (Math.hypot(a, b, c) || 1); a = a * l + dir.x * s * 0.35; b = b * l + 0.5 + Math.random() * 1.6; c = c * l + dir.z * s * 0.35; }
        else { const u = deep > 0.08 && !held ? ((x - at.x) * dir.x + (y - at.y) * dir.y + (z - at.z) * dir.z) / deep : 0, w = u > 0.45 || (u > 0.2 && Math.random() > back) || (held && Math.random() < 0.2) ? 1 : -0.62, wide = 0.36 + (w < 0 ? 0.34 : 0); a = dir.x * s * w + rnd(s * wide); b = dir.y * s * w * 0.6 + rnd(s * wide) * 0.7 + 0.4 + Math.random() * 2; c = dir.z * s * w + rnd(s * wide); }
        if (Math.random() < 0.14) { left = 2 + ((Math.random() * 7) | 0); X = x; Y = y; Z = z; A = a; U = b; C = c; Q = q; wetOne = blood; }
      }
      const e = SMALL * Math.min(0.02, Math.max(cell, 0.0165)) * (one || Math.random() < 0.55 ? 0.88 + Math.random() * 0.12 : 0.35 + Math.random() * 0.45), fx = a + vx, fy = b + vy, fz = c + vz; let gy = g0; for (let k = 0; k < 2; k++) { const h = y - gy - e / 2, t = h <= 0 ? 0 : (fy + Math.sqrt(Math.max(0, fy * fy + 2 * G * h))) / G; D[o + 9] = t; if (!rise) break; const r = (1 - Math.exp(-DRAG * t)) / DRAG; gy = g0 + (rise * (fx * r * dx + fz * r * dz)) / run; }
      const life = D[o + 9] + (this.more > 1 ? 8 + Math.random() * 10 : 1 + Math.random() * 2.2), /* on a road they are left behind, in a fight on foot they lie there for a turn or two */
        m = blood ? 0.5 : 0.85; end = Math.max(end, life);
      D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = T; D[o + 4] = fx; D[o + 5] = fy; D[o + 6] = fz; D[o + 7] = life; D[o + 8] = e; D[o + 10] = gy; D[o + 11] = Math.random(); D[o + 12] = light(q, 0) * m; D[o + 13] = light(q, 1) * m; D[o + 14] = light(q, 2) * m; D[o + 15] = !blood && Math.random() < hot ? (type === 'shock' ? -1 : 1) : 0;
    }
    this.end = Math.max(this.end, T + end); const B = this.buf, g = this.g; if (from + n > this.room) { B.addUpdateRange(from * 16, (this.room - from) * 16); B.addUpdateRange(0, this.k * 16); this.round = true; } else B.addUpdateRange(from * 16, n * 16); B.needsUpdate = true; g.instanceCount = this.round ? this.room : this.k; this.mesh.visible = true;
  }
  get flying() { return this.mesh.visible && this.end >= 0; }
  update(dt) { if (this.shy > 0) { if (!--this.shy && this.end < 0) this.mesh.visible = false; return; } if (!this.mesh.visible) return; this.uT.value += dt; if (this.uT.value > this.end) this.clear(); }
  clear() { this.round = false; this.k = this.uT.value = 0; this.end = -1; this.mesh.visible = this.shy > 0; if (this.shy > 0) { this.data[3] = 1e9; this.g.instanceCount = 1; } }
  dispose() { this.mesh.removeFromParent(); this.g.dispose(); this.mesh.material.dispose(); }
}
