// ---------------------------------------------------------------------------
// Looking at riders: a plain studio with a contact sheet, and a road with
// friends and foes at set distances.
//   const L = await import('/tools/looks.js');
//   await L.sheet(L.rivals(), { view: 'back', cols: 6 })
//   await L.road('riviera', { crew: ['pip', 'birch'], dist: [12, 25, 45, 80] })
// ---------------------------------------------------------------------------
import * as THREE from '/node_modules/three/build/three.module.js';
import { RoomEnvironment } from '/node_modules/three/examples/jsm/environments/RoomEnvironment.js';
import { SurfaceBakery } from '/src/game/surfaces.js';
import { shared } from '/src/game/materials.js';
import { createBikeMesh, applyGearVisuals } from '/src/game/bikeMesh.js';
import { RideBody } from '/src/game/ride.js';
import { castOf, dressFriend, regulars } from '/src/game/crewRide.js';
import { loadRider } from '/src/game/rider.js';
import { Double } from '/src/game/lod.js';
import { WILDCARDS } from '/src/game/wildcards.js';
import * as F from '/src/game/faction.js';
import { useLevel } from '/src/game/detail.js';
import * as DC from '/src/game/decals.js';
import * as LV from '/src/game/livery.js';
import * as C from '/tools/crew.js';
import * as ST from '/src/game/suits.js';
import * as LD from '/src/game/lids.js';
import { BIKES } from '/src/game/bikes.js';
await loadRider();
export { C, THREE, F, DC, LV, ST, LD, BIKES };

const VIEW = { // where the camera stands, seen from the bike: [x, y, z], what it looks at, how wide
  back: [[0.5, 1.75, -4.6], [0, 0.82, 0], 24], chase: [[0, 2.5, -6.2], [0, 0.95, 0], 20], side: [[-5, 1.15, 0.1], [0, 0.72, 0], 27], other: [[5, 1.15, 0.1], [0, 0.72, 0], 27], front: [[-2.6, 1.5, 4.2], [0, 0.75, 0], 25],
  head: [[-1.1, 1.65, -1.5], [0, 1.22, 0.1], 26], headf: [[-1.15, 1.45, 1.7], [0, 1.2, 0.12], 26], torso: [[0.35, 2.0, -2.1], [0, 1.08, -0.05], 24], top: [[0, 5, -1.2], [0, 0.8, 0], 22],
};
export class Studio {
  constructor(w = 1280, h = 720, bg = 0x4a4844) {
    const host = (this.host = document.createElement('div')); host.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;z-index:99999;background:#000`; document.body.appendChild(host); this.w = w; this.h = h;
    const r = (this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })); r.setPixelRatio(1); r.setSize(w, h); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; host.appendChild(r.domElement); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const s = (this.s = new THREE.Scene()); s.background = new THREE.Color(bg); this.bak = new SurfaceBakery(r, { size: 512 }); shared.grime.value = this.bak.get('grime', { relief: 0.03, metres: 3 }).map; shared.keepAlpha.value = 1; shared.wet.value = 0; shared.dust.value.set(0x5c4f3e);
    const p = new THREE.PMREMGenerator(r); this.env = p.fromScene(new RoomEnvironment(), 0.03); p.dispose(); s.environment = this.env.texture; s.environmentIntensity = 0.6; s.add(new THREE.HemisphereLight(0xcfd6e0, 0x33302a, 0.5));
    const k = (this.key = new THREE.DirectionalLight(0xffe2bc, 3.8)); k.position.set(2.5, 5, -2.5); k.castShadow = true; k.shadow.mapSize.setScalar(1024); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.02; Object.assign(k.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 12 }); const rim = new THREE.DirectionalLight(0x9ab8ff, 1.4); rim.position.set(-3, 2, 3); s.add(k, rim);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0x55504a, roughness: 0.95 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; s.add(f); this.cam = new THREE.PerspectiveCamera(24, 1, 0.05, 60);
  }
  // one rider into one cell of the sheet
  shot(pm, view, [x, y, w, h], lod = 0) {
    const [at, to, fov] = Array.isArray(view) ? view : VIEW[view], c = this.cam; c.fov = fov; c.aspect = w / h; c.position.set(...at); c.lookAt(...to); c.updateProjectionMatrix(); this.s.add(pm.group); if (pm.double) { pm.double.show(lod); pm.double.awake = true; pm.double.sync(); }
    const r = this.r; r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.setScissorTest(true); r.render(this.s, c); this.s.remove(pm.group); if (pm.double) pm.double.mesh.visible = false;
  }
  close() { this.bak.dispose(); this.env.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.host.remove(); shared.grime.value = null; }
}
export const rivals = () => regulars().map(castOf);
export const wild = () => WILDCARDS.map((w) => castOf({ wild: w.id }));
export const crew = (ids = Object.keys(F.RECRUITS), kit = {}) => C.gridFor(ids.map((id) => ({ id, ...kit })), null).filter((e) => e.side === 'crew').map(castOf).slice(0, ids.length);
export const recruits = () => Object.keys(F.RECRUITS).map((id) => crew([id])[0]);
// how: speed, lean, gun. A rider as the race builds them, after a second of riding like that
export function make(who, { speed = 34, lean = 0, gun = false, still = false, dbl = false, scene = null, secs = 1.6, livery = null, as = null, size = 1 } = {}) {
  const pm = createBikeMesh(who.colors, who.bike.style, who.number + 2, who.look);
  applyGearVisuals(pm, { weaponId: who.gun || 'pistol', weaponLvl: who.gunLvl || 1, armourLvl: who.tier, engineLvl: who.engine, rank: who.rank, ...(who.mount && { auto: who.mount }) }); if (who.friend) dressFriend(pm, who, livery ? livery.flag() : -1); if (livery) { if (as || who.friend) livery.dress(pm, as || who.id, size); else livery.mark(pm, who.name); }
  const ride = (pm.ride = new RideBody(pm, { seed: who.number + 1, hang: who.style.hang })); ride.wantGun = gun; ride.aimPt.set(-3, 1.4, 14); pm.group.updateMatrixWorld(true);
  const v = still ? 0 : speed, i = { speed: v, lean, want: lean, yaw: lean ? 9.8 * Math.tan(lean) / Math.max(v, 5) : 0, top: 65, throttle: 0.6, onRoad: true, look: lean * 0.6 }; for (let k = 0; k < secs * 60; k++) { pm.group.rotation.z = -lean; ride.update(1 / 60, i); }
  if (dbl) pm.double = new Double(pm, { scene }); pm.group.updateMatrixWorld(true); return pm;
}
export const drop = (pm) => { pm.double?.dispose(); const m = new Set(); pm.group.traverse((o) => { o.geometry?.dispose(); if (o.material) m.add(o.material); }); pm.rider.dispose?.(); m.forEach((q) => q.dispose()); };
// names: list of casts; view: a name from VIEW, or several: one row for each
export async function sheet(list, { view = 'back', cols = 6, w = 1440, h = 900, how = {}, lod = 0, S = null } = {}) {
  const own = S || (window.STUDIO = new Studio(w, h)); if (how.livery === true) how = { ...how, livery: new LV.Livery({ team: true }) }; const views = [].concat(view), n = list.length * views.length, rows = Math.ceil(n / cols), cw = Math.floor(w / cols), ch = Math.floor(h / rows); let k = 0; const tags = document.createElement('div'); tags.className = 'tags'; own.host.appendChild(tags);
  for (const who of list) { const pm = make(who, { ...how, dbl: !!lod || how.dbl, scene: own.s }); for (const v of views) { const x = (k % cols) * cw, y = Math.floor(k / cols) * ch; own.shot(pm, v, [x, h - y - ch, cw, ch], lod); const t = document.createElement('b'); t.textContent = who.name; t.style.cssText = `position:absolute;left:${x + 6}px;top:${y + 4}px;font:12px sans-serif;color:#fff`; tags.appendChild(t); k++; } drop(pm); await new Promise((q) => setTimeout(q)); }
  return own;
}

// A stretch of road: crew and foes side by side at each distance. rain: true makes it rain
export function road(track, { ids = ['pip', 'birch', 'sluice'], dist = [12, 25, 45], foes = [3, 6, 9], at = 0.12, w = 1280, h = 720, detail = 'high', rain = false, gun = true, speed = 38, frames = 30, lean = 0, bike = 'gp500' } = {}) {
  useLevel(detail); let seed = 3; if (rain) while (C.dice(seed)() >= 0.2) seed++;
  const grid = C.gridFor(ids, null), G = C.start(track, { seed, w, h, grid, bike, dry: !rain }); C.quiet(); for (let i = 0; i < 6; i++) C.step({}, true); G.raceT = 3; G.aggroMul = 0; const P = G.player, s0 = at * G.track.length, mine = G.ais.map((a, n) => (a.friend ? n : -1)).filter((n) => n >= 0), who = [...mine.map((n, i) => [n, dist[i % dist.length], -1.7]), ...foes.map((n, i) => [n, dist[i % dist.length] + 1, 1.7])];
  const put = () => { P.placeAt(s0, 0); P.speed = speed; for (let n = 0; n < G.ais.length; n++) { const a = G.ais[n], q = who.find((x) => x[0] === n); a.s = a.progress = q ? s0 + q[1] : s0 - 60 - n * 5; a.lateral = q ? q[2] : 0; a.speed = speed; a.latVel = 0; a.lean = lean; a.stunTimer = 0; } };
  put(); G.snapCamera(); if (gun && !G.gunOut) G.input.onRightClick(); for (let i = 0; i < frames; i++) { put(); C.step({ throttle: 0.5, steer: 0 }, i > frames - 4); } return G;
}

// flat pictures: everything there is to paint with
export function swatch(what = 'stencils', { cols = 12, px = 118 } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), L = what === 'stencils' ? DC.STENCILS : what === 'logos' ? DC.EMBLEMS.flatMap((e) => DC.GROUNDS.slice(0, cols === 5 ? 5 : 1).map((q) => [e, q])) : []; c.width = 1440; c.height = 900; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; g.fillStyle = '#5b5247'; g.fillRect(0, 0, 1440, 900);
  L.forEach((x, i) => { const t = document.createElement('canvas'), q = t.getContext('2d'); t.width = t.height = px; if (what === 'stencils') { DC.paintArt(q, px, { items: [[x.id, 0.5, 0.5, 0.9, 0, 1 + (i % 15 === 1 ? 2 : i % 15), 0]] }, null); } else DC.paintArt(q, px, { logo: 'big', items: [] }, { ...DC.LOGO0, emblem: x[0].id, ground: x[1][0] }); g.drawImage(t, (i % cols) * (px + 2), Math.floor(i / cols) * (px + 2)); });
  document.body.appendChild(c); window.STUDIO = { close: () => c.remove() };
}

// one rider in every suit, or under every lid
export function outfits(kind = 'suit', { on = 3, tier = 0, bike = 'gp500', other = {}, ids = null } = {}) {
  const who = rivals()[on]; return (ids || Object.keys(kind === 'suit' ? ST.SUITS : LD.LIDS)).map((id) => ({ ...who, name: id.toUpperCase(), tier, rank: 0, bike: BIKES.find((b) => b.id === bike) || who.bike, look: { ...who.look, wear: [], braid: null, scarf: null, suit: null, lid: 'road', ...other, [kind]: id === 'race' ? null : id } }));
}
