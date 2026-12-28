import * as THREE from 'three';
import { rng } from './scrap.js';
import { numberMat, oneDecal } from './bikeParts.js';

// ---------------------------------------------------------------------------
// Glass you can see through, on a bike, for no draw of its own: the number and the glass share one picture and one draw.
// 512 x 256, the number top left, the glass beside it (u from 0.25 to 1, v from 0 at its foot to 1). The number is painted
// on, all or nothing. The glass lets through what is behind it, less where it is dirty or the sky is in it. Alpha in the
// frame is left alone: it tells the blur what moves with the camera.
// ---------------------------------------------------------------------------
export function plateAndGlass(number, { tint = 'rgba(96,112,98,0.15)', dark = false, chip = [0.7, 0.42], film: dust = 1 } = {}) {
  const src = numberMat(number, dark), cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d'), r = rng(number + 77), W = 384, H = 256; g.drawImage(src.map.image, 0, 0); src.map.dispose(); src.dispose();
  g.save(); g.beginPath(); g.rect(128, 0, W, H); g.clip(); g.translate(128, 0); g.fillStyle = tint; g.fillRect(0, 0, W, H);
  const film = document.createElement('canvas'); film.width = W; film.height = H; const f = film.getContext('2d'); f.fillStyle = 'rgba(112,99,78,0.12)'; f.fillRect(0, 0, W, H); // road film, thickest along the foot, wiped with a sleeve
  { const G = f.createLinearGradient(0, H, 0, H * 0.35); G.addColorStop(0, 'rgba(94,81,61,0.62)'); G.addColorStop(0.35, 'rgba(94,81,61,0.24)'); G.addColorStop(1, 'rgba(94,81,61,0)'); f.fillStyle = G; f.fillRect(0, 0, W, H); }
  for (const [x, a] of [[0, 0.5], [W, 0.5]]) { const G = f.createLinearGradient(x, 0, x ? W - 90 : 90, 0); G.addColorStop(0, `rgba(94,81,61,${a})`); G.addColorStop(1, 'rgba(94,81,61,0)'); f.fillStyle = G; f.fillRect(0, 0, W, H); }
  f.globalCompositeOperation = 'destination-out'; f.lineCap = 'round'; for (let i = 0; i < 6; i++) { f.strokeStyle = `rgba(0,0,0,${0.25 + r() * 0.3})`; f.lineWidth = 16 + r() * 20; f.beginPath(); f.arc(W * (0.46 + r() * 0.08), H * 1.15, 90 + i * 27, 3.95 + r() * 0.3, 5.45 + r() * 0.25); f.stroke(); }
  f.globalCompositeOperation = 'source-over'; for (let i = 0; i < 120; i++) { f.fillStyle = `rgba(${84 + r() * 40 | 0},${74 + r() * 30 | 0},54,${0.2 + r() * 0.45})`; f.beginPath(); f.arc(r() * W, H - r() * r() * H, 0.5 + r() * r() * 3, 0, 7); f.fill(); }
  g.globalAlpha = dust; g.drawImage(film, 0, 0); g.globalAlpha = 1; g.lineCap = 'round';
  for (let i = 0; i < 30; i++) { const x = r() * W, y = r() * H, a = r() * 3.1, l = 8 + r() * 40; g.strokeStyle = `rgba(196,200,188,${0.08 + r() * 0.18})`; g.lineWidth = 0.6 + r() * 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  if (chip) { const x0 = W * (number % 2 ? chip[0] : 1 - chip[0]), y0 = H * chip[1]; g.strokeStyle = 'rgba(206,214,204,0.6)'; for (let i = 0; i < 5; i++) { let x = x0, y = y0, a = i * 1.26 + r(); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 2 + (i % 3); q++) { a += (r() - 0.5) * 0.6; x += Math.cos(a) * 11; y += Math.sin(a) * 11; g.lineTo(x, y); } g.stroke(); } g.fillStyle = 'rgba(214,220,210,0.7)'; g.beginPath(); g.arc(x0, y0, 2.6, 0, 7); g.fill(); } // it took a stone once
  g.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, color: 0xb4aea2, roughness: 0.9, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  m.userData.tag = true; m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n bool pane=vMapUv.x>0.25; if(!pane) { if(diffuseColor.a<0.5) discard; diffuseColor.a=1.0; }')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if(pane) roughnessFactor=mix(0.06,0.7,smoothstep(0.25,0.75,diffuseColor.a));')
    .replace('#include <opaque_fragment>', 'if(pane) { vec3 sky=totalSpecular/(1.0+2.2*dot(totalSpecular,vec3(0.3,0.5,0.2))); float a=diffuseColor.a, k=min(1.0,a+dot(sky,vec3(0.3,0.5,0.2))); outgoingLight=(totalDiffuse*a+sky)/max(k,0.01); diffuseColor.a=k; }\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'plate and pane';
  return m;
}

// put the glass and the numbers of a bike into their one draw. The glass (geometry with u, v from 0 to 1) has to be the first thing with this material
export function glaze(grp, mat, glass, numbers) {
  const u = glass.attributes.uv, first = grp.children.length; for (let i = 0; i < u.count; i++) u.setX(i, 0.25 + 0.75 * (0.004 + u.getX(i) * 0.992)); grp.add(new THREE.Mesh(glass, mat)); numbers();
  for (const o of grp.children.slice(first + 1)) if (o.material === mat) { const q = o.geometry.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * 0.25, 0.5 + q.getY(i) * 0.5); }
  const n = glass.attributes.position.count, m = glass.index.count; oneDecal(grp, mat);
  const D = grp.children.find((q) => q.material === mat), G = D.geometry, far = (D.userData.far = new THREE.BufferGeometry()); // seen from far off there is no glass
  for (const k of ['position', 'normal', 'uv']) { const q = G.attributes[k]; far.setAttribute(k, new THREE.BufferAttribute(q.array.slice(n * q.itemSize), q.itemSize)); } far.setIndex(Array.from(G.index.array.slice(m), (q) => q - n));
}
