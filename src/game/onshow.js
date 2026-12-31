// ---------------------------------------------------------------------------
// What a thing looks like when you hold it up: the machine, the gun, the coat on
// your own back, the tin. Built by the game's own code, so what you see is what
// you ride away with. The turntable it stands on is ui/showcase.js.
//   key  bike:<id>      a machine as it is sold      bare:<id>  one still waiting for its parts
//        mine:<id>      yours, painted and with everything you bolted to it
//        gun:<id>:<lvl> for the hand                 auto:<id>:<lvl>  on your own bike
//        gear:<id>      on your own bike too         wear:<id>[+<id>]  on you; the last one is what it is about
//        good:<id>, part:<id>, scrap, fuel           things.js
//   you  { style, bikeId, gear } as far as the caller knows, the rest is read from the save
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { Mold, fin, rod, loft } from './mold.js';
import { createBikeMesh, applyGearVisuals, poseBike } from './bikeMesh.js';
import { buildBlock } from './loot.js';
import { buildGun, cycleGun } from './guns.js';
import { MELEE } from './melee.js';
import { showBlow } from './blowModels.js';
import { GEAR, fitTownGear } from './gear.js';
import { poseFolk } from './townsfolk.js';
import { BIKES, getBike } from './bikes.js';
import { upgradesOn } from './career.js';
import { BIKE_GUNS, LOST, UNIQUES, WEAPONS, fittedBikeGun, gunModel } from './weapons.js';
import { compare, item, known, putOn } from './rack.js';
import { loadStyle, playerLook, styledColors } from './style.js';
import { buildThing, hasThing } from './things.js';
import { FINE, cubes, wish } from './voxel.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TINT = { kinetic: 0xffc23a, incendiary: 0xff5a1a, shock: 0x38c8ff, corrosive: 0x9be02a, cryo: 0x9db4ff }; // Game.gunLook
// what somebody wears, by where it sits: the bone to look at (null: the floor under him), metres to go up from it, metres to show from top to bottom, and the side that shows it best
export const SHOT = { all: [null, 1.04, 2.5, 'corner'], suit: ['spine_01', -0.12, 2.05, 'corner'], helmet: ['head', 0.04, 0.68, 'corner'], lid: ['head', 0.1, 0.84, [1.1, 0.16]], face: ['head', 0, 0.55, [0.45, 0.06]], shoulders: ['neck_01', -0.04, 0.85, [2.45, 0.3]], back: ['spine_02', -0.05, 1.35, [2.75, 0.14]], neck: ['spine_03', 0.02, 0.95, [0.6, 0.12]], belt: ['pelvis', 0, 0.8, [2.7, 0.16]], 'own hair': ['spine_03', 0.06, 0.95, [2.6, 0.14]], 'own scarf': ['neck_01', 0, 0.8, [2.5, 0.14]] };

const at = (k) => { const key = String(k), i = key.indexOf(':'); return i < 0 ? [key, ''] : [key.slice(0, i), key.slice(i + 1)]; }, lvlOf = (id) => { const i = id.lastIndexOf(':'); return i < 0 ? [id, 1] : [id.slice(0, i), Math.min(3, Math.max(1, +id.slice(i + 1) || 1))]; };
const wears = (id) => id.split('+').filter((x) => item(x)), yours = (you) => ({ style: loadStyle(), gear: [], ...you, bikeId: getBike(you?.bikeId).id });
// is there anything to show for it
export function canShow(key) {
  if (!key || typeof key !== 'string') return false; const [kind, id] = at(key), g = lvlOf(id)[0], is = (o, k) => Object.hasOwn(o, k);
  return kind === 'bike' || kind === 'bare' || kind === 'mine' ? BIKES.some((b) => b.id === id) : kind === 'gun' ? is(WEAPONS, g) || is(UNIQUES, g) || is(LOST, g) : kind === 'auto' ? is(BIKE_GUNS, g) : kind === 'melee' ? is(MELEE, g) : kind === 'gear' ? is(GEAR, id) : kind === 'wear' ? wears(id).length > 0 : hasThing(kind, id);
}
// two pictures are the same as long as this is: what is yours changes how yours looks
export function signOf(key, you) { const kind = at(key)[0]; if (!['mine', 'wear', 'auto', 'gear'].includes(kind)) return key; const Y = yours(you); return `${key}|${JSON.stringify([Y.style, Y.bikeId, kind === 'wear' ? wish().voxel : Y.gear])}`; }

// ---- machines --------------------------------------------------------------------
const IRON = fin(0x4a4038, 0.6, 0.75, 0.6), HEEL = 0.13;
// a side stand, from under the frame down to the floor the machine leans to
function sideStand(pm) { const K = new Mold({ worn: true }), y = HEEL * 0.29 + 0.007; K.add(rod([0.08, 0.27, -0.03], [0.285, y + 0.004, -0.12], 0.0105, 10), IRON); K.add(rod([0.05, 0.275, -0.03], [0.12, 0.262, -0.03], 0.016, 10), IRON); K.add(loft([[-0.036, 0, 0, 0.012, 0.004, 0.7], [-0.024, 0, 0, 0.022, 0.0055, 0.7], [0.022, 0, 0, 0.022, 0.0055, 0.7], [0.036, 0, 0, 0.012, 0.004, 0.7]], { seg: 10, sub: 1 }).rotateZ(HEEL).translate(0.29, y - 0.001, -0.121), IRON); const m = K.mesh(pm.mat); pm.chassis.add(m); return m; }
// everything you have bolted to it, in your own paint
function own(id, Y, o = {}) {
  const b = getBike(id), up = upgradesOn(b.id), pm = createBikeMesh(styledColors(b.colors, Y.style), b.style, 7, playerLook(Y.style)); applyGearVisuals(pm, { armourLvl: up.armour, engineLvl: up.engine, upgrades: up, auto: fittedBikeGun(), ...o.kit }); fitTownGear(pm, o.gear || Y.gear); return pm;
}
function park(pm, lean = HEEL, steer = 0.4) { pm.rider.group.removeFromParent(); poseBike(pm, steer, 0, 0); pm.group.rotation.set(0, 0, -lean); return pm; }
function machine(kind, id, Y, L) {
  const b = getBike(id), root = new THREE.Group(), mine = kind === 'mine', pm = park(mine ? own(id, Y) : createBikeMesh(b.colors, b.style, 7)); root.add(pm.group); if (mine) L.dress(pm, 'me', 2);
  if (kind === 'bare') { // up on a block, front wheel on the ground beside it, the way the town shows it (hub.js showroom)
    const w = pm.wheels[0], wf = pm.rig.wf, k = buildBlock(pm.mat, pm.rig.rest || Math.max(0.12, pm.rig.rf - 0.06)); w.removeFromParent(); w.position.set(0.72, 0.09, wf + 0.1); w.rotation.set(0.05, 0.6, Math.PI / 2); k.position.set(0, 0, wf); k.rotation.y = 0.12; root.add(w, k);
  } sideStand(pm);
  return { root, pm, az: kind === 'bare' ? 0.95 : 0.8, el: 0.2, ground: true, riders: [pm.rider] };
}
// something bolted to your bike: the machine around it, and the lens close to the piece
function bolted(Y, L, kit, gear, pick, tall, el) {
  const pm = park(own(Y.bikeId, Y, { kit, gear }), 0.02, 0.12), root = new THREE.Group(); root.add(pm.group); sideStand(pm); L.dress(pm, 'me', 2); root.updateMatrixWorld(true);
  const o = pick(pm), box = new THREE.Box3().setFromObject(o), mid = box.getCenter(v3()), s = box.getSize(v3()).length(); const x = Math.abs(mid.x) < 0.04 ? 1 : Math.sign(mid.x);
  return { root, pm, mid, half: Math.max(tall, s * 0.62) / 2, reach: Math.max(tall, s * 0.62) * 0.62, az: x * (gear ? 2.2 : 0.95), el, swing: 0.95, ground: true, riders: [pm.rider], span: s };
}

// ---- guns ------------------------------------------------------------------------
// All of them come a little closer to one size, so a pistol stays the small one
function gun(id, lvl, mat) {
  const relic = UNIQUES[id], g = buildGun(gunModel(id), mat, lvl, relic ? TINT[relic.damageType] : null), root = new THREE.Group(); root.add(g.group); g.group.rotation.x = -0.05;
  const s = new THREE.Box3().setFromObject(root).getSize(v3()), k = Math.max(1, (0.4 / Math.hypot(s.x, s.z)) ** 0.55);
  return { root, az: 1.571 - 0.28, el: 0.1, quick: true, zoom: k, len: s.z, step: (dt) => cycleGun(g, dt) };
}

// something to hit with, side on as well
function blow(id, lvl, mat) {
  const b = showBlow(id, mat, lvl), root = new THREE.Group(); root.add(b.group); const s = new THREE.Box3().setFromObject(root).getSize(v3()), k = Math.max(1, (0.5 / Math.hypot(s.x, s.z)) ** 0.55);
  return { root, az: 1.571 - (b.fist ? 0.7 : 0.28), el: b.fist ? 0.3 : 0.1, quick: true, zoom: k, len: s.z, step: (dt) => b.step(dt) };
}

// ---- clothes ---------------------------------------------------------------------
// You, on your feet, in what you have on and this over it
function person(ids, Y, L, skin) {
  let st = known(Y.style) || {}, note = ''; const last = ids.at(-1), q = item(last);
  for (const id of ids) st = putOn(st, id, st.wear?.[item(id).slot]?.[0] === id ? st.wear[item(id).slot][1] : undefined); // what is on already keeps its colour
  const tight = compare(Y.style, last).tight; if (tight === 'helmet') { st = { ...st, lid: undefined }; note = 'without the helmet you have on'; } else if (tight === 'suit') { st = { ...st, suit: null }; note = 'without the suit you have on'; } // there is no room for it. See at least what it is
  const b = getBike(Y.bikeId), pm = createBikeMesh(styledColors(b.colors, st), 'sport', 7, playerLook(st), true), r = pm.rider, root = new THREE.Group(); applyGearVisuals(pm, { armourLvl: upgradesOn(b.id).armour }); L.dress(pm, 'me', 2);
  r.group.removeFromParent(); r.gunMount.visible = false; root.add(r.group); r.afoot(); poseFolk(r); r.fly?.afoot(r); root.updateMatrixWorld(true); cubes(r, tallOf(q.slot) < 1 ? 0.01 : FINE, skin); // in cubes like everybody, a little finer for what fills the picture
  const [bone, up, tall, side] = SHOT[q.slot] || SHOT.all, mid = bone ? r.skel.bones.find((x) => x.name === bone).getWorldPosition(v3()) : v3(); mid.y += up; const [az, el] = side === 'corner' ? [0.62, 0.1] : side; let t = 0;
  return { root, junk: pm.group, mid, half: tall / 2, reach: tall * 0.36, az, el, swing: ['suit', 'helmet'].includes(q.slot) ? 0 : 1.05, ground: true, note, riders: [r], step: (dt) => { t += dt; poseFolk(r, { t }); if (r.fly) { r.fly.step(r, dt, 0); r.fly.place(r); } } };
}

const tallOf = (slot) => (SHOT[slot] || SHOT.all)[2];
// -> { root, mid, half, reach: metres up and sideways to keep in the picture, az, el: where to look from, step(dt), drop() } or null
// mat: the machine's own paint and steel for everything that has none of its own, glass and bright: clear and silvered; skin: for people in cubes; livery: your pictures
export function build(key, you, { mat, glass, bright, skin, livery }) {
  if (!canShow(key)) return null; const [kind, id] = at(key), Y = yours(you); let m;
  if (kind === 'bike' || kind === 'bare' || kind === 'mine') m = machine(kind, id, Y, livery);
  else if (kind === 'gun') m = gun(...lvlOf(id), mat);
  else if (kind === 'melee') m = blow(...lvlOf(id), mat);
  else if (kind === 'auto') { const [g, lvl] = lvlOf(id); m = bolted(Y, livery, { auto: { id: g, lvl } }, null, (pm) => pm.autoGun.head, 0.5, 0.3); }
  else if (kind === 'gear') m = bolted(Y, livery, {}, [id], (pm) => pm.chassis.userData.townGear || pm.group, 0.66, 0.24);
  else if (kind === 'wear') m = person(wears(id), Y, livery, skin);
  else { const o = buildThing(kind, id, { mat, glass, bright }), root = new THREE.Group(); root.add(o.root); m = { az: 0.5, el: 0.3, ground: true, ...o, root }; }
  const box = new THREE.Box3(), s = v3(); m.root.updateMatrixWorld(true); m.root.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.clear; o.receiveShadow = true; o.frustumCulled = false; if (!m.mid) box.expandByObject(o); } });
  if (!m.mid) { box.getSize(s); m.mid = box.getCenter(v3()); m.half = (s.y / 2) * (m.zoom || 1); m.reach = (Math.hypot(s.x, s.z) / 2) * (m.zoom || 1); m.foot = [s.x, s.z]; m.floor = box.min.y; } m.floor ??= 0;
  m.drop = () => { const mats = new Set(); for (const g of [m.root, m.junk]) g?.traverse((o) => { o.geometry?.dispose(); o.skeleton?.dispose(); if (o.material && ![mat, glass, bright, skin].includes(o.material)) mats.add(o.material); }); for (const r of m.riders || []) { r.group.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material !== skin) mats.add(o.material); }); r.dispose(); } mats.forEach((x) => { x.map?.dispose(); x.dispose?.(); }); };
  return m;
}
