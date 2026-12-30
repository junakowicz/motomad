import * as THREE from 'three';
import { lens } from '../lod.js';

// ---------------------------------------------------------------------------
// A small picture of each of yours, taken where they stand and in what they
// wear today, for the strip that says whose turn it is. One frame each, small,
// while the card is still up. If it does not work out there is only the name.
// ---------------------------------------------------------------------------
const N = 112, K = 2; // K: points across for every one in the picture
export function faces(w, who) { // w: world.js, who: numbers in its cast -> { number: a picture }
  const out = {}, R = w.renderer, M = N * K, was = { t: R.getRenderTarget(), c: R.getClearColor(new THREE.Color()), a: R.getClearAlpha(), s: R.shadowMap.autoUpdate, n: R.shadowMap.needsUpdate, f: w.fill.position.clone(), g: w.grid.visible, d: w.sky.dome.visible }; let rt = null;
  try {
    rt = new THREE.WebGLRenderTarget(M, M, { type: THREE.HalfFloatType }); const cam = new THREE.PerspectiveCamera(14.5, 1, 0.1, 4), raw = new Uint16Array(M * M * 4), px = new Float32Array(N * N * 4), h = new THREE.Vector3(), cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d'), un = THREE.DataUtils.fromHalfFloat;
    R.setClearColor(new THREE.Color(0, 512, 0), 1); R.shadowMap.autoUpdate = R.shadowMap.needsUpdate = false; w.grid.visible = w.sky.dome.visible = false; // what nobody has drawn on stays at 512: the materials keep other things in the alpha
    for (const i of who) {
      const c = w.cast[i]; c.step(1 / 60); c.g.updateMatrixWorld(true); c.r.bones.head.getWorldPosition(h); const a = c.h + 0.42, d = 1.9; // a little from the side, and nothing nearer or farther than they are
      cam.position.set(h.x + Math.sin(a) * d, h.y + 0.12, h.z + Math.cos(a) * d); cam.near = d - 0.75; cam.far = d + 0.6; cam.updateProjectionMatrix(); cam.lookAt(h.x, h.y + 0.01, h.z); cam.updateMatrixWorld(); w.fill.position.set(Math.sin(a - 0.5) * 14, 6, Math.cos(a - 0.5) * 14); lens.set(cam, 900);
      R.setRenderTarget(rt); R.clear(); R.render(w.scene, cam); R.readRenderTargetPixels(rt, 0, 0, M, M, raw); let sum = 0, n = 0; px.fill(0);
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const p = (y * M + x) * 4, g = un(raw[p + 1]); if (g > 400) continue; const q = ((y / K | 0) * N + (x / K | 0)) * 4, r = un(raw[p]), b = un(raw[p + 2]); px[q] += r; px[q + 1] += g; px[q + 2] += b; px[q + 3]++; sum += Math.log(0.002 + r * 0.3 + g * 0.59 + b * 0.11); n++; }
      if (n < M * M * 0.08) continue; const ex = 0.16 / Math.exp(sum / n), im = cx.createImageData(N, N); // as bright by night as by day
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = (y * N + x) * 4, q = ((N - 1 - y) * N + x) * 4, m = px[p + 3]; if (!m) continue; for (let k = 0; k < 3; k++) { const v = Math.max(0, px[p + k] / m) * ex; im.data[q + k] = 255 * Math.pow(Math.min(1, (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14)), 1 / 2.2); } im.data[q + 3] = (255 * m) / (K * K); }
      cx.putImageData(im, 0, 0); out[i] = cv.toDataURL('image/webp', 0.9);
    }
  } catch (e) { console.warn('no faces', e); }
  rt?.dispose(); R.setRenderTarget(was.t); R.setClearColor(was.c, was.a); R.shadowMap.autoUpdate = was.s; R.shadowMap.needsUpdate = was.n; w.fill.position.copy(was.f); w.grid.visible = was.g; w.sky.dome.visible = was.d; return out;
}
