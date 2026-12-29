import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeVariantModel } from '../game/bikeMesh.js';
import { wish } from '../game/voxel.js';

// One shared offscreen renderer turns variant models into <img> thumbnails.
// A dozen live WebGL contexts would trip browser context limits; snapshots
// cost one render each and cache forever (models are deterministic).
// showcase.js borrows it for things that turn: bench().

const W = 220, H = 150;
let renderer = null, scene = null, cam = null, mount = null;
const cache = new Map();

function ensure() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  // if the browser evicts our context (live-context cap, GPU reset), drop
  // the renderer so the next snapshot rebuilds on a fresh one instead of
  // rendering blanks forever
  const mine = renderer;
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    mine.dispose();
    if (renderer === mine) renderer = null;
  });
  scene = new THREE.Scene();
  // gun steel is black without something to reflect
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  pm.dispose();
  scene.add(new THREE.HemisphereLight(0xdde4ee, 0x2e2b26, 1.25));
  const key = new THREE.DirectionalLight(0xfff0da, 2.4);
  key.position.set(2.5, 3.5, 2.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8ab0ff, 0.6);
  rim.position.set(-2.5, 1.5, -2.5);
  scene.add(rim);
  cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 20);
  cam.position.set(0, 0.55, 2.2);
  cam.lookAt(0, 0.05, 0);
  mount = new THREE.Group();
  scene.add(mount);
}

// the renderer and the room it reflects, for a guest. It may be another one the next time: contexts get lost
export function bench() { ensure(); return { renderer, room: scene.environment }; }

// the snapshot lives on as a data URL; the model's GPU buffers need not
function disposeModel(model) {
  model.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material && !o.material.userData.kept) o.material.dispose();
  });
}

// dataURL for (kind, lvl); angle lets arrows nudge the pose so browsing
// feels alive even though thumbnails are stills
export function variantThumb(kind, lvl, angle = 0.6) {
  const k = `${kind}:${lvl}:${angle.toFixed(2)}:${wish().voxel}`;
  if (cache.has(k)) return cache.get(k);
  ensure();
  while (mount.children.length) mount.remove(mount.children[0]);
  const model = makeVariantModel(kind, lvl);
  const gun = kind === 'gun' || kind.startsWith('w:') || kind.startsWith('a:');
  model.rotation.y = gun ? (lvl - 2) * 0.12 : kind === 'armour' ? 2.55 + lvl * 0.12 : kind === 'focus' ? -0.55 : kind === 'tires' ? 0.62 : kind === 'brakes' ? 1.0 : angle; // guns come side-on already; plate reads from behind
  mount.add(model);
  if (gun) { // a pistol and a rail gun both fill the card
    model.updateMatrixWorld(true);
    const d = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    model.scale.multiplyScalar(Math.min(1.4 / d.x, 0.74 / d.y));
    model.position.y = 0.09;
  }
  const at = renderer.getSize(new THREE.Vector2()); if (at.x !== W || at.y !== H) renderer.setSize(W, H); renderer.setViewport(0, 0, W, H); // a guest may have had it wider
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL();
  mount.remove(model);
  disposeModel(model);
  // a dead context renders nothing and toDataURL yields a blank — show it
  // this paint, but don't cache it; the next call retries on a fresh renderer
  if (renderer.getContext().isContextLost()) {
    renderer.dispose();
    renderer = null;
    return url;
  }
  cache.set(k, url);
  return url;
}
