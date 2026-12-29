// Stills of people on their machines, for the lobby: the bike they chose, in
// their colours and clothes, from the card they sent. One renderer takes all the
// pictures that are missing, one at a time, and goes away again.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createBikeMesh, applyGearVisuals } from '../game/bikeMesh.js';
import { RideBody } from '../game/ride.js';
import { shared } from '../game/materials.js';
import { SurfaceBakery } from '../game/surfaces.js';
import { cubes, fresh, wish, RACE } from '../game/voxel.js';
import { pictureUrl } from './grunge.js';

const W = 420, H = 300, shots = new Map(), STILL = { speed: 0, lean: 0, yaw: 0, want: 0, slip: 0, top: 60, throttle: 0, brake: 0, airborne: false, wheelie: 0, onRoad: true, look: 0 };
const keyOf = (c) => JSON.stringify([wish().voxel, c.bike.id, c.colors, c.look, c.up.armour, c.up.engine, c.gun, c.auto]);
export const pic = (c) => shots.get(keyOf(c)) || null;

function studio() {
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(W, H); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  const bakery = new SurfaceBakery(R, { size: 256 }), grime = bakery.get('grime', { relief: 0.03, metres: 3 }).map, S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(19.4, W / H, 0.1, 30), pm = new THREE.PMREMGenerator(R), env = pm.fromScene(new RoomEnvironment(), 0.03); pm.dispose();
  const sun = new THREE.DirectionalLight(0xffdcb0, 4.4), rim = new THREE.DirectionalLight(0xf0933a, 2.6); sun.position.set(3, 4, 2.5); rim.position.set(-3, 2, -3); S.add(new THREE.HemisphereLight(0xcfd6e0, 0x33302a, 0.7), sun, rim); S.environment = env.texture; S.environmentIntensity = 0.6; cam.position.set(0, 1.2, 5.6); cam.lookAt(0, 0.8, 0);
  return {
    take(c) {
      const m = createBikeMesh(c.colors, c.bike.style, 7, c.look, true), was = { g: shared.grime.value, w: shared.wet.value, d: shared.dust.value.clone(), a: shared.keepAlpha.value }; applyGearVisuals(m, { ...c.gun, armourLvl: c.up.armour, engineLvl: c.up.engine, upgrades: c.up, auto: c.auto }); cubes(m.rider, RACE, fresh()); S.add(m.group); m.group.updateMatrixWorld(true);
      const ride = new RideBody(m); for (let i = 0; i < 60; i++) ride.update(1 / 60, STILL); m.group.rotation.y = 0.95; m.group.updateMatrixWorld(true);
      shared.grime.value = grime; shared.keepAlpha.value = 1; shared.wet.value = 0; shared.dust.value.set(0x5c4f3e); R.render(S, cam); shared.grime.value = was.g; shared.keepAlpha.value = was.a; shared.wet.value = was.w; shared.dust.value.copy(was.d); // a race or the garage may use the same material meanwhile
      const g = R.getContext(), see = new Uint8Array(W * H * 4); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, see); const bare = g.isContextLost() || !see.some((x, i) => x && (i & 3) === 3);
      const url = bare ? null : pictureUrl(R.domElement, 'image/webp', 0.9), mats = new Set(); S.remove(m.group); m.group.traverse((o) => { o.geometry?.dispose(); o.skeleton?.dispose(); if (o.material) mats.add(o.material); }); mats.forEach((x) => { x.map?.dispose(); x.dispose?.(); }); if (bare) throw new Error('nothing on it'); return url;
    },
    close() { env.dispose(); bakery.dispose(); R.dispose(); R.forceContextLoss(); },
  };
}

// cards as readCard gives them; onShot after every new picture. -> a function that stops it
export function shootRides(cards, onShot) {
  const todo = [...new Map(cards.map((c) => [keyOf(c), c]))].filter(([k]) => !shots.has(k)); let s = null, timer = 0; const end = () => { clearTimeout(timer); s?.close(); s = null; };
  const next = () => { // a machine that is busy with something else gets three tries
    const q = todo.shift(); if (!q) { end(); return; } let wait = 60;
    try { s ||= studio(); shots.set(q[0], s.take(q[1])); onShot(); } catch (e) { q[2] = (q[2] || 0) + 1; if (q[2] < 3) { todo.push(q); wait = 1500; } else { console.warn('no picture of a rider', e); shots.set(q[0], null); } try { s?.close(); } catch { /* it was broken anyway */ } s = null; }
    timer = setTimeout(next, wait);
  };
  if (todo.length) timer = setTimeout(next, 120); return end;
}
