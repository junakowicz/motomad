// Pictures of the people who ride with you, as you met them in their towns.
// One renderer makes a still of each, then goes away: nothing here stays live.
import { POWERS } from '../game/powers.js';
import * as THREE from 'three';
import { TOWNSFOLK } from '../game/townTalk.js';
import { RECRUITS } from '../game/faction.js';
import { buildFolk, poseFolk } from '../game/townsfolk.js';
import { cubes, close, fresh, wish } from '../game/voxel.js';

const W = 240, H = 300, shots = {}; let made = null;
const lookOf = (id) => Object.values(TOWNSFOLK[RECRUITS[id].town] || {}).find((p) => p?.id === id)?.look || POWERS[RECRUITS[id].power]?.lead.look || {};
export const face = (id) => shots[id] || null;
export function shoot(ids) { // -> true if there is something new to show
  if (made !== wish().voxel) { made = wish().voxel; for (const id in shots) delete shots[id]; } const todo = ids.filter((id) => !(id in shots)); if (!todo.length) return false; let R = null, paint = null;
  try {
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(W, H); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
    const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(23, W / H, 0.1, 20), sun = new THREE.DirectionalLight(0xffe2b8, 3.4), rim = new THREE.DirectionalLight(0xf0933a, 2.2); sun.position.set(1.6, 2.6, 2.4); rim.position.set(-2.4, 1.6, -1.8); S.add(new THREE.HemisphereLight(0xcfc4b0, 0x3a2a1c, 1.5), sun, rim); paint = fresh();
    for (const id of todo) {
      const f = buildFolk({ ...lookOf(id), lod: 0 }); poseFolk(f, { arms: 'hang', t: id.length, headY: -0.12 }); cubes(f, close(), paint); f.group.rotation.y = 0.36; S.add(f.group); f.group.updateMatrixWorld(true);
      const p = new THREE.Vector3(); f.bones.head.getWorldPosition(p); cam.position.set(0, p.y + 0.02, 2.2); cam.lookAt(0, p.y - 0.1, 0);
      R.render(S, cam); shots[id] = R.domElement.toDataURL('image/webp', 0.9); S.remove(f.group); f.dispose();
    }
  } catch (e) { console.warn('no portraits', e); for (const id of todo) shots[id] ??= null; }
  paint?.dispose(); R?.dispose(); R?.forceContextLoss(); return true;
}
