import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { retire } from '../game/retire.js';
import { loadCareer, ownedBikes, bikeCount, applyUpgrades, upgradesOn, workOn, toSpend, topOf, ON_BIKE, UPGRADES } from '../game/career.js';
import { mechanicOf, workDoes } from '../game/mechanics.js';
import { healerOf } from '../game/healers.js';
import { TOWNSFOLK } from '../game/townTalk.js';
import { GEAR } from '../game/gear.js';
import { KEYS, mine, relic } from '../game/iron.js';
import { card } from '../game/gunWords.js';
import { BLOWS, MELEE, blowCard, blowLvl, blowsIn, chosen, meleePrice } from '../game/melee.js';
import { heldBy, leftWith } from '../game/barter.js';
import { ARMS, EVERY, does, freePoints, gain, inPoints, mostOf, nameOf, nextPrice } from '../game/skills.js';
import { WEAPONS, UNIQUES, betterPrice, gunAt, gunModel, loadArsenal, factoryPrice, equipWeapon, firstSold, gunCount, sells, soldFrom, sparesOf, lvlOf, BIKE_GUNS, LOST, fitBikeGun, fittedBikeGun, useBlow } from '../game/weapons.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SurfaceBakery } from '../game/surfaces.js';
import { shared, skin } from '../game/materials.js';
import { createBikeMesh, applyGearVisuals } from '../game/bikeMesh.js';
import { RideBody } from '../game/ride.js';
import { BIKES, getBike } from '../game/bikes.js';
import BikeBars from './BikeBars.jsx';
import { SWATCHES, loadStyle, saveStyle, styledColors, playerLook } from '../game/style.js';
import { BODY, plainly } from '../game/physique.js';
import { PERKS_ALL, PERKS_MOST, choices, levelIn, nextPerk, perksDue, perksOf, textOf, titleOf } from '../game/perks.js';
import { PERKS, SETTLEMENTS, loadRpg, saveRpg, levelFromXp } from '../game/rpg.js';
import { wares } from '../game/wares.js';
import { lentTo, takeBack } from '../game/faction.js';
import { STATS, statLines } from '../game/rack.js';
import { PartRows, cap, gunKind, gunPic } from './Parts.jsx';
import { Places, inOrder, rareNow, short, turnsUp } from './Relics.jsx';
import { useHauls } from './HaulDoor.jsx';
import { MOST, blank, canChange, deleteGame, full, games, newGame, playGame } from '../game/games.js';
import { fitPixels } from '../game/settings.js';
import { room, useLevel, levelOf } from '../game/detail.js';
import { loadPaint } from '../game/decals.js';
import { Livery, inTeam } from '../game/livery.js';
import Wardrobe from './Wardrobe.jsx';
import Paintbox from './Paintbox.jsx';
import { grunge } from './grunge.js';
import { Blocks } from './blocks.js';
import { cubes } from '../game/voxel.js';
import { mend, putOn } from '../game/wounds.js';
import { lifeOf } from '../game/life.js';
import { play } from './uiSound.js';
import { isTouchDevice } from './TouchControls.jsx';
import { LifeChip } from './Life.jsx';
import { Pips, PointsTag, Purse } from './Points.jsx';
import './menu.css';
import './garage.css';
import { tape } from '../game/money.js';

// The lock-up itself: one scene for the life of the page. Paint and parts swap
// the bike inside it, so nothing flashes black when you press a swatch.
export class Workshop {
  constructor(mount) {
    useLevel(levelOf()); this.room = room(); this.mount = mount; this.spin = 0.9; this.spinV = 0; this.idle = 0; this.gun = false; this.last = performance.now();
    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);
    const scene = (this.scene = new THREE.Scene());
    // the same baked grime and image light the race uses, so the bike in the
    // garage is the bike on the road
    const bakery = (this.bakery = new SurfaceBakery(renderer, { size: this.room.bake })), grime = bakery.get('grime', { relief: 0.03, metres: 3 });
    shared.grime.value = grime.map; shared.keepAlpha.value = 1; shared.wet.value = 0; shared.dust.value.set(0x5c4f3e);
    const pmrem = new THREE.PMREMGenerator(renderer); this.env = pmrem.fromScene(new RoomEnvironment(), 0.03); pmrem.dispose();
    scene.environment = this.env.texture; scene.environmentIntensity = 0.55;
    scene.background = new THREE.Color(0x0b0a09); scene.fog = new THREE.Fog(0x0b0a09, 6, 13);
    this.cam = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    scene.add(new THREE.HemisphereLight(0xcfd6e0, 0x33302a, 0.35));
    const key = new THREE.DirectionalLight(0xffdcb0, 4.2); key.position.set(3, 4, 2.5); key.castShadow = true; key.shadow.mapSize.setScalar(this.room.sun); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 12 });
    const rim = new THREE.DirectionalLight(0x8ab0ff, 2.6); rim.position.set(-3, 2, -3); scene.add(key, rim);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.5, 0.1, 72), new THREE.MeshStandardMaterial({ color: 0x2c2a28, roughness: 0.55, metalness: 0.6 })); disc.receiveShadow = true; disc.position.y = -0.05; scene.add(disc);
    const slab = (kind, w, h, rep) => {
      const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / rep, uv.getY(i) * h / rep);
      const m = new THREE.Mesh(geo, skin(bakery.get(kind, { relief: 0.03, metres: 3 }), { color: 0x6b645c })); m.receiveShadow = true; scene.add(m); return m;
    };
    const floor = slab('aggregate', 30, 16, 1.4); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.03; const wall = slab('brick', 30, 9, 4.6); wall.position.set(0, 4.2, -3.4);
    this.disc = disc; this.around = [floor, wall]; this.blocks = new Blocks(); this.secret = false;
    this._size = () => this.resize(); window.addEventListener('resize', this._size); this.resize();
    renderer.setAnimationLoop(() => this.frame());
  }
  resize() {
    const w = this.mount.clientWidth || innerWidth, h = this.mount.clientHeight || innerHeight, tall = w / h < 0.9, c = this.cam;
    fitPixels(this.renderer, h, Math.min(window.devicePixelRatio, 1.75, this.room.pr)); this.renderer.setSize(w, h); c.aspect = w / h;
    c.position.set(0, 1.35, tall ? 7.6 : 5.5); c.lookAt(0, tall ? 0.8 : 0.78, 0);
    if (tall) c.setViewOffset(w, h, 0, h * 0.29, w, h); else c.setViewOffset(w, h, -w * 0.255, 0, w, h); // the board owns the other half
  }
  drop() {
    if (!this.pm) return; const mats = new Set(); this.scene.remove(this.pm.group);
    this.pm.group.traverse((o) => { o.geometry?.dispose(); o.skeleton?.dispose(); if (o.material) mats.add(o.material); }); mats.forEach((m) => { m.map?.dispose(); m.dispose?.(); }); this.pm = null;
  }
  // as: somebody else, or yourself in something else: { look, colors, style, armour }
  //     as.game: the rider of another saved game, with their own pictures, wounds and guns
  setBike(bikeId, career, arsenal, style, secret = false, as = null) {
    this.drop(); this.secret = secret; this.guest = as?.game || null; const was = this.who; this.who = as?.who || 'me'; if (was !== this.who) this.livery?.dispose(); const b = getBike(bikeId), pm = (this.pm = createBikeMesh(as?.colors || styledColors(b.colors), as?.style || b.style, 7, as ? as.look : playerLook()));
    const id = arsenal.owned[arsenal.equipped] ? arsenal.equipped : 'pistol';
    const up = upgradesOn(b.id, career); this.gear = { weaponId: gunModel(id), weaponLvl: lvlOf(arsenal.owned[id]), armourLvl: up.armour, engineLvl: up.engine, upgrades: up, auto: fittedBikeGun(arsenal) }; if (as?.colors && !as.game) this.gear = { weaponId: 'pistol', weaponLvl: 1, armourLvl: as.armour, engineLvl: 1 };
    this.dress();
    this.scene.add(pm.group); pm.group.updateMatrixWorld(true); this.ride = new RideBody(pm); this.ride.aimPt.set(-1.2, 1.75, 6); this.ride.wantGun = this.gun;
    for (let i = 0; i < 90; i++) this.ride.update(1 / 60, STILL);
    pm.group.rotation.y = this.spin;
  }
  // the gun picked on the board, bought or not: { weaponId, weaponLvl } or { auto }, null for what is really carried
  tryOn(gear) { this.trial = gear; if (this.pm) this.dress(); }
  dress() {
    applyGearVisuals(this.pm, { ...this.gear, ...this.trial });
    const L = (this.livery ||= new Livery({ live: true })); L.paint = this.guest ? this.guest.paint : loadPaint(); L.team = this.guest ? this.guest.team : inTeam(); L.dress(this.pm, this.who, 2); this.cubes(); this.pm.group.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  }
  repaint(paint, team) { const L = this.livery; if (!L || !this.pm) return; L.paint = paint; L.team = team; L.dress(this.pm, this.who, 2); this.cubes(); } // while somebody paints
  cubes() { const r = this.pm.rider; cubes(r); mend(r); putOn(r, this.guest ? this.guest.wounds : this.who === 'me' ? this.wounds : this.crew?.[this.who]); } // and what the last rides left on you
  hurt(list, crew) { this.wounds = list; this.crew = crew; if (this.pm) this.cubes(); }
  showGame(g) { const b = getBike(g.bike); this.setBike(g.bike, g.career, g.arsenal, g.style, false, { look: playerLook(g.style), colors: styledColors(b.colors, g.style), game: g }); }
  near(k) { this.close = k; } // 0 the whole machine, 1 the rider, 2 the face
  face(a) { this.want = a; } // swing round to show one side; a drag takes over
  drag(dx) { this.want = null; this.spin += dx * 0.009; this.spinV = dx * 0.1; this.idle = 1.5; }
  frame() {
    const now = performance.now(); if (now - this.last < this.room.gap) return; const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; if (!this.pm) return;
    this.idle -= dt; this.spinV *= Math.exp(-3 * dt); this.spin += this.spinV * dt * (this.idle < 1.45 ? 1 : 0) + (this.idle < 0 && this.want == null ? 0.3 * dt : 0);
    if (this.want != null) this.spin += Math.atan2(Math.sin(this.want - this.spin), Math.cos(this.want - this.spin)) * (1 - Math.exp(-4 * dt));
    if (Math.abs((this.close || 0) - (this.closed || 0)) > 0.002 || this.closed > 1) { const c = this.cam, all = (this.closed = (this.closed || 0) + ((this.close || 0) - (this.closed || 0)) * (1 - Math.exp(-5 * dt))), k = Math.min(1, all), t = Math.max(0, all - 1), tall = c.aspect < 0.9; c.zoom = 1 + k * (tall ? 0.12 : 0.55) + t * (tall ? 2.2 : 2.6); c.position.y = 1.35 + k * 0.2; const at = new THREE.Vector3(0, (tall ? 0.8 : 0.78) + k * 0.2, 0); if (t) at.lerp(this.pm.rider.bones.head.getWorldPosition(new THREE.Vector3()), t); c.lookAt(at); c.updateProjectionMatrix(); }
    this.ride.wantGun = this.gun; const g = this.pm.group; g.rotation.y = 0; g.updateMatrixWorld(true); this.ride.update(dt, STILL); g.rotation.y = this.spin;
    this.livery?.use(); if (this.secret) this.veil(); else this.renderer.render(this.scene, this.cam);
  }
  // the room first, with nothing in it, not even a shadow; then the bike on its stand, in blocks
  veil() {
    const { renderer: r, scene: s, cam, pm } = this, bg = s.background; pm.group.visible = false; r.render(s, cam); pm.group.visible = true;
    s.background = null; for (const o of this.around) o.visible = false; r.autoClear = false; this.blocks.draw(r, s, cam, cam.aspect < 0.9 ? 74 : 54); r.autoClear = true;
    for (const o of this.around) o.visible = true; s.background = bg;
  }
  dispose() {
    this.renderer.setAnimationLoop(null); window.removeEventListener('resize', this._size); this.drop(); this.blocks.dispose(); this.bakery.dispose(); this.env.dispose(); this.livery?.dispose(); shared.grime.value = null;
    this.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    // dispose() alone never frees the context slot (r166)
    retire(this.renderer);
  }
}
const STILL = { speed: 0, lean: 0, yaw: 0, top: 65, onRoad: true, look: 0 };

const TABS = [['bike', 'BIKE'], ['rider', 'RIDER'], ['paint', 'PAINT'], ['saved', 'SAVED GAMES']];
// the pages behind each of them, in the order the arrow keys walk through
const PAGES = {
  bike: [['machine', 'BIKES', 'the one you ride'], ['work', 'UPGRADES', 'engine, tyres, brakes'], ['mounts', 'BIKE GUNS', 'they fire by themselves']],
  rider: [['skills', 'SKILLS'], ['perks', 'PERKS'], ['guns', 'GUNS'], ['melee', 'MELEE'], ['relics', 'RELICS'], ['clothes', 'CLOTHES'], ['body', 'BODY']],
  paint: [['colours', 'COLOURS', 'body, trim, helmet and leathers'], ['draw', 'DECALS', 'pictures on your bike and back']],
  saved: [['games', 'YOUR GAMES', 'each has its own rider and progress']],
};
const ORDER = Object.values(PAGES).flat().map((q) => q[0]), tabOf = (page) => Object.keys(PAGES).find((t) => PAGES[t].some((q) => q[0] === page));
const HEAD = ['clothes', 'body', 'colours', 'draw']; // pages where the arrows change what you are on, so there is a row above the first where they turn the page
export const SLOTS = [['body', 'BODYWORK'], ['accent', 'TRIM'], ['helmet', 'HELMET'], ['rider', 'LEATHERS']];
export const FORM = [['sex', 'BODY'], ['frame', 'BUILD'], ['height', 'HEIGHT'], ['skin', 'SKIN'], ['hair', 'BRAID'], ['scarf', 'SCARF']];
export const FACING = 0.62; // how far they are turned when you want to see the face
const hexed = (n) => '#' + n.toString(16).padStart(6, '0');
const Key = ({ k, children }) => <span className="mm-key"><b>{k}</b>{children}</span>;

const WHAT = { incendiary: 'It sets riders on fire', shock: 'It shocks riders, even through armour', corrosive: 'Its acid destroys armour twice as fast', cryo: 'Its ice slows riders down', kinetic: 'When it takes out a rider, you get some charge back' };
// how long ago a game was played, in words
const lately = (at) => { if (!at) return ''; const day = (t) => new Date(t).setHours(0, 0, 0, 0), n = Math.round((day(Date.now()) - day(at)) / 864e5); return `You last played it ${n < 1 ? 'today' : n === 1 ? 'yesterday' : n < 7 ? `${n} days ago` : `on ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`}.`; };
const RELIC_LEVEL = 3; // nobody pays with one before that (iron.js)
// beside a machine you do not own
const tagOf = (w) => (!w.known ? 'NOT YOURS YET' : w.left ? `${w.parts.length - w.left} OF ${w.parts.length} PARTS` : tape(w.price, true));
const HANDS = [...Object.keys(WEAPONS), ...Object.keys(LOST)], CALLED = { maker: 'mechanic', dealer: 'dealer', healer: 'healer' };

// Look, choose, compare, wear, paint. Nothing is sold in here: whoever does the next step stands in a town,
// and every page says who. onTown(to) takes you there: to = { id, page, put }, or nobody in particular
export default function Garage({ onBack, onBike, onWorld, onTown = null, page = 'machine', back = 'MENU', bikeId = 'mx250', saves = false }) {
  const mount = useRef(null), shop = useRef(null), drag = useRef(null), listEl = useRef(null);
  const [career] = useState(loadCareer), [arsenal, setArsenal] = useState(loadArsenal), [style, setStyle] = useState(loadStyle), [failed, setFailed] = useState(false);
  const [at, setAt] = useState(page), [seen, setSeen] = useState({ bike: 'machine', rider: 'skills', paint: 'colours', saved: 'games' }), tab = tabOf(at), [may] = useState(() => saves && canChange()); // seen: the page a tab was left on
  const firstOf = (p) => Math.max(0, p === 'machine' ? BIKES.indexOf(getBike(bikeId)) : p === 'guns' ? HANDS.indexOf(arsenal.equipped) : p === 'mounts' ? Object.keys(BIKE_GUNS).indexOf(arsenal.mount) : p === 'melee' ? BLOWS.indexOf(chosen(arsenal)) : 0);
  const [sel, setSel] = useState(() => firstOf(page)), [tier, setTier] = useState(null);
  const wd = useRef(null), clothes = at === 'clothes', drawing = at === 'draw', sub = clothes || drawing; // two pages that look after themselves
  const kit = useMemo(grunge, []), touch = useMemo(isTouchDevice, []);

  useEffect(() => {
    let w = null; try { w = shop.current = new Workshop(mount.current); } catch (e) { console.warn('workshop unavailable', e); setFailed(true); }
    if (import.meta.env.DEV) window.__shop = w;
    return () => { w?.dispose(); shop.current = null; };
  }, []);

  const [rpg, setRpg] = useState(loadRpg), shelf = useMemo(() => wares(rpg), [rpg]), points = toSpend(rpg.xp, career), town = rpg.location;
  // who does the next step, in the town you stand in. The everyday work is the same for the same price in all of them
  const folk = useMemo(() => ({ maker: mechanicOf(town), dealer: TOWNSFOLK[town].dealer, healer: healerOf(town) }), [town]);
  const does4you = (role, what) => `${cap(folk[role].name)} in ${cap(town)} ${what}. The ${CALLED[role]} in any other town does it too.`;
  const shops = (id, cost) => (soldFrom(id) < 2 ? does4you('dealer', `sells it for ${tape(cost)}`) : `${sells(town, id) ? `${cap(folk.dealer.name)} in ${cap(town)} sells it for ${tape(cost)}.` : `It costs ${tape(cost)}, but nobody in ${cap(town)} sells it.`} You can buy it in ${firstSold(id).map((t) => cap(SETTLEMENTS[t].name)).join(', ')} and every more dangerous town.`);
  const seeThem = (role, to) => (onTown ? [{ label: `GO TO ${folk[role].name}`, test: `go-${role}`, go: () => { onTown({ id: folk[role].id, ...to }); return true; } }] : []);
  // with no spare left, a gun a rider of yours has comes back the moment you carry it, and stays with you until you lend it again
  const pieces = (slot, id) => gunCount(`${slot === 'mount' ? 'auto' : 'gun'}:${id}`, arsenal), many = (slot, id) => { const n = pieces(slot, id); return n > 1 ? ` You have ${n} of them.` : ''; }, spares = (id) => { const n = sparesOf(id, arsenal).length; return n ? ` You also have ${n === 1 ? 'a spare one' : `${n} spare ones`}${id === 'pistol' ? ' to sell' : ' to sell or to lend to your riders'}.` : ''; };
  const held = (slot, id, on) => { const n = !on && lentTo(rpg, slot, id, pieces(slot, id)); return n ? { note: `WITH ${n}`, say: ` ${cap(n)} is using it. If you take it back, ${cap(n)} has to do without it.`, take: 'TAKE IT BACK' } : { say: '' }; };
  // the next mark, for anything that shoots: every dealer, the full price, and whoever built it asks friends for less
  const better = (key, lvl) => { const n = lvl ? gunCount(key, arsenal) : 0, cost = n ? betterPrice(key, lvl, n) : null, from = (BIKE_GUNS[key.split(':')[1]] || LOST[key.split(':')[1]])?.town, less = cost != null && from && rpg.vouch?.[from] ? betterPrice(key, lvl, n, rpg) : cost; return cost == null ? '' : ` Any dealer can improve ${n > 1 ? `all ${n}` : 'it'} for ${tape(cost)}.${less < cost ? ` In ${cap(from)}, where it was built, it costs ${less}.` : ''}`; };
  const toBetter = (key, lvl) => (lvl && lvl < 3 ? seeThem('dealer', { put: `up:${key}` }) : []);
  const mineAgain = (slot, id) => { const s = takeBack(rpg, slot, id, arsenal); if (s !== rpg) { saveRpg(s); setRpg(s); } }, carry = (id) => { const a = equipWeapon(id); if (a) { mineAgain('gun', id); setArsenal({ ...a }); } return !!a; };
  const H = useHauls(), now = useMemo(() => (at === 'relics' ? rareNow(rpg, H, arsenal) : []), [at, rpg, H, arsenal]);
  // the games in this browser. What is asked before one is deleted stands where its story was
  const [doomed, setDoomed] = useState(null), [stuck, setStuck] = useState(false), [cut, setCut] = useState(0), saved = useMemo(() => (at === 'games' ? games() : []), [at, cut]);
  const change = (done) => { if (done) { play('launch'); window.location.reload(); } else { play('back'); setStuck(true); } };
  const rows = useMemo(() => {
    if (at === 'games') {
      const me = saved[0], NO = 'This browser has no room for another copy, so nothing was changed. Delete a game that you do not need, or remove large drawings under DECALS.', fresh = blank(), hard = ({ hard: h }) => `Rival skill ${h.riding}, fights on foot ${h.fights}, missile fire rate ${h.missiles || 'off'}, rival gunfire ${h.aggression || 'off'}.`;
      const nums = (g) => () => [['LEVEL', g.level], ['TAPE', g.scrap.toLocaleString('en-US')], ['RIDES', g.rides], ['BIKES', g.bikes], ['YOUR TOWNS', `${g.flags} OF ${Object.keys(SETTLEMENTS).length}`], ['CREW', g.crew]];
      return [...saved.map((g, i) => ({ id: g.id || 'now', name: g.name || 'NO NAME', tint: hexed(styledColors(getBike(g.bike).colors, g.style).body), note: i ? `LEVEL ${g.level}` : 'YOU PLAY IT', stats: nums(g), ...(i ? { game: g } : {}),
        text: !i ? `This is the game you are playing. It is saved by itself after everything you do. ${hard(g)}` : doomed === g.id ? <>Do you want to delete the game of <b>{g.name || 'NO NAME'}</b>, level {g.level}? Everything in it is lost, and <b>you cannot get it back</b>.</> : <>{stuck && <b>{NO} </b>}{cap(g.name || 'NO NAME')} rides the {getBike(g.bike).name}{g.town && SETTLEMENTS[g.town] ? ` and is in ${cap(g.town)}` : ''}. {lately(g.at)} {hard(g)} Your present game is kept when you change.</>,
        acts: !i ? [] : doomed === g.id ? [{ label: 'KEEP IT', test: 'keep-game', go: () => { setDoomed(null); return true; } }, { label: 'DELETE FOR GOOD', test: 'delete-yes', go: () => { deleteGame(g.id); setDoomed(null); setSel(0); setCut((n) => n + 1); return true; } }] : [{ label: 'PLAY THIS GAME', test: 'play-game', quiet: true, go: () => { change(playGame(g.id)); return true; } }, { label: 'DELETE', test: 'delete-game', go: () => { setDoomed(g.id); return true; } }] })),
      { id: 'new', name: 'NEW GAME', note: full() ? 'NO ROOM' : '', game: fresh, stats: nums(fresh), text: full() ? `You have ${MOST} games, and there is no room for more. Delete one that you do not need.` : <>{stuck && <b>{NO} </b>}Start from the beginning with a new rider. The game of <b>{me.name || 'NO NAME'}</b> stays here as it is now, and you can go on with it at any time. The difficulty starts at 5, and you can change it under SETTINGS.</>,
        acts: full() ? [] : [{ label: 'START A NEW GAME', test: 'new-game', quiet: true, go: () => { change(newGame()); return true; } }] }];
    }
    if (at === 'machine') { const mine = ownedBikes(career); return BIKES.map((b) => { // every machine there is; pick one of yours and you ride it
      const own = mine.includes(b), w = shelf.find((x) => x.id === b.id), n = bikeCount(b.id, career), who = own ? lentTo(rpg, 'bike', b.id, n) : null, on = b.id === bikeId, seller = own ? '' : cap(w.who.name), sold = w?.sold, hunt = !own && !sold && w.known && w.left > 0;
      return { id: b.id, bike: own ? applyUpgrades(b, upgradesOn(b.id, career)) : b, fit: own ? upgradesOn(b.id, career) : null, name: b.name, own, sold: !!sold, dim: !own, on, tint: hexed(b.colors.body), note: own ? (on ? 'YOU RIDE IT' : who ? `WITH ${who}` : n > 1 ? `${n} OF THEM` : 'YOURS') : sold ? 'SOLD' : tagOf(w), need: hunt ? b.id : null,
        text: own ? `${b.tagline}${n > 1 ? ` You have ${n} of these.` : ''}${who ? ` You have lent ${n > 1 ? 'one' : 'it'} to ${cap(who)}. When you ride ${n > 1 ? 'the last one' : 'it'} yourself, ${cap(who)} rides their own bike.` : ''}` : sold ? `${b.tagline} You sold it to ${cap(sold.who.name)} in ${cap(sold.town)}. You can buy it back for ${tape(leftWith(rpg).find((q) => q.key === `bike:${b.id}`)?.price)}.` : hunt ? `${seller} in ${cap(w.town)} builds it for ${tape(w.price)} if you bring these parts:`
          : `${b.tagline} ${!w.known ? `It is sold in one town only. ${b.rider} rides one. ${b.clue}` : !w.parts.length ? `${seller} in ${cap(w.town)} sells it, ready to ride.` : `You have every part. ${seller} in ${cap(w.town)} can build it now.`}`,
        acts: own ? [] : [{ label: sold || (w.known && !w.left) ? 'TO THE MAP' : 'TO THE MAP', test: 'go-look', go: () => { onWorld(); return true; } }] };
    }); }
    if (at === 'work') { const up = upgradesOn(bikeId, career), b = getBike(bikeId); return ON_BIKE.map((id) => {
      const { lvl, max, cost } = workOn(id, bikeId, career);
      return { id, name: UPGRADES[id].name, lvl, max, note: cost === null ? 'COMPLETE' : `${lvl} OF ${max}`, bike: applyUpgrades(b, up), then: cost === null ? null : applyUpgrades(b, { ...up, [id]: lvl + 1 }),
        text: cost === null ? `Every step is done. ${workDoes(id, bikeId, up)}` : <><b>The next step:</b> {workDoes(id, bikeId, up)} {does4you('maker', `does it for ${tape(cost)}`)}</>, acts: cost === null ? [] : seeThem('maker', { page: 'work' }) };
    }); }
    if (at === 'skills') return EVERY.map((id) => {
      const lvl = career.skills[id], cost = nextPrice(career, id);
      return { id, name: nameOf(id), lvl, max: mostOf(id), note: `${lvl} OF ${mostOf(id)}`, text: cost === null ? `${does(id, lvl)} You have learned all of it.` : <><b>The next level:</b> {gain(id, lvl)} {does4you('healer', `teaches it for ${inPoints(cost)}`)}</>, acts: cost === null ? [] : seeThem('healer', { page: ARMS[id] ? 'arms' : 'teach' }) };
    });
    if (at === 'perks') { const got = perksOf(rpg); return got.length ? got.map((id) => { const l = levelIn(rpg, id); return { id, name: titleOf(id, l), note: PERKS[id].foot ? 'ON FOOT' : '', text: l > 1 ? textOf(id, l) : <>{textOf(id, l)} <b>The second level:</b> {textOf(id, 2, true)}</>, acts: [] }; }) : [{ id: 'perks', dim: true, name: 'NO PERK YET', note: '', text: 'Every few levels you can choose one of three perks on the map of the wasteland.', acts: [] }]; }
    if (at === 'guns') return [...Object.entries(WEAPONS).map(([id, d]) => {
      const lvl = arsenal.owned[id] || 0, n = lvl ? pieces('gun', id) : 1, cost = factoryPrice(id, lvl, n), on = lvl > 0 && arsenal.equipped === id, h = held('gun', id, on);
      return { id, name: d.name, dim: !lvl, text: `${d.blurb}${many('gun', id)}${spares(id)}${h.say}${cost === null ? '' : lvl ? ` Any dealer can improve ${n > 1 ? `all ${n}` : 'it'} for ${tape(cost)}.` : ` ${shops(id, cost)}`}`, kind: `w:${id}`, lvl, max: d.levels.length, tiers: true, on, note: on ? 'CARRIED' : h.note || (lvl ? 'YOURS' : tape(cost, true)),
        tierNote: (v) => (v === lvl ? 'YOURS' : ''), stats: (v) => card(gunAt(id, v)), acts: [...(on ? [{ label: 'CARRIED', off: true }] : lvl ? [{ label: h.take || 'CARRY THIS GUN', test: `equip-${id}`, go: () => carry(id) }] : []), ...(cost === null || (!lvl && !sells(town, id)) ? [] : seeThem('dealer', { put: `${lvl ? 'up:' : ''}gun:${id}` }))] };
    }), ...Object.entries(LOST).map(([id, g]) => { // you aim, they do the rest; built and tuned in one town, like the ones on the bike
      const w = shelf.find((x) => x.id === id), lvl = arsenal.owned[id] || 0, on = lvl > 0 && arsenal.equipped === id, built = SETTLEMENTS[g.town].name, h = held('gun', id, on), who = cap(w.who.name), hunt = !lvl && w.known && w.left > 0;
      return { id, name: g.name, dim: !lvl, tint: g.color, text: `${hunt ? '' : `${g.blurb} `}${g.does}.${many('gun', id)}${lvl ? `${h.say}${better(`gun:${id}`, lvl)}` : !w.known ? ' It is built to order from parts that you have to find.' : hunt ? ` ${who} needs:` : ` You have every part. ${who} can build it now.`}`, need: hunt ? id : null, kind: gunKind(id), lvl, max: 3, tiers: true, on, note: on ? 'CARRIED' : h.note || (lvl ? 'YOURS' : built),
        tierNote: (v) => (v === lvl ? 'YOURS' : ''), stats: (v) => card(gunAt(id, v)),
        acts: hunt ? [] : [!lvl ? { label: `BUILT ONLY IN ${built}`, off: true } : on ? { label: 'CARRIED', off: true } : { label: h.take || 'CARRY THIS GUN', test: `equip-${id}`, go: () => carry(id) }, ...toBetter(`gun:${id}`, lvl)] };
    })];
    if (at === 'melee') return BLOWS.map((id) => {
      const M = MELEE[id], lvl = blowLvl(arsenal, id), on = chosen(arsenal) === id, gone = !lvl && heldBy(rpg, `melee:${id}`), here = blowsIn(town).includes(id), far = (M.towns || []).map(cap);
      return { id, name: M.name, dim: !lvl, kind: `m:${id}`, lvl, max: M.price ? 3 : 1, tiers: true, on, note: on ? 'IN YOUR HAND FIRST' : lvl ? 'YOURS' : gone ? 'SOLD' : tape(M.price, true), text: `${M.blurb} ${M.does}.${lvl ? better(`melee:${id}`, lvl) : gone ? ` You sold it to ${cap(gone.who.name)} in ${cap(gone.town)}, and you can buy it back there.` : ` It costs ${tape(meleePrice(id))} from the dealer in ${far.slice(0, -1).join(', ')} or ${far.at(-1)}.`}`,
        tierNote: (v) => (v === lvl ? 'YOURS' : ''), stats: (v) => blowCard(id, v), acts: [...(on ? [{ label: 'IN YOUR HAND FIRST', off: true }] : lvl ? [{ label: 'START WITH THIS ONE', test: `blow-${id}`, go: () => { const a = useBlow(id); if (a) setArsenal({ ...a }); return !!a; } }] : []), ...(!lvl && here && !gone ? seeThem('dealer', { put: `melee:${id}` }) : M.price ? toBetter(`melee:${id}`, lvl) : [])] };
    });
    if (at === 'mounts') return Object.entries(BIKE_GUNS).map(([id, g]) => { // looks after itself; built and tuned out there, only fitted here
      const w = shelf.find((x) => x.id === id), lvl = arsenal.mounts[id] || 0, on = lvl > 0 && arsenal.mount === id, built = SETTLEMENTS[g.town].name, h = held('mount', id, on);
      const put = (want) => { const a = fitBikeGun(want); if (a) { if (want) mineAgain('mount', want); setArsenal({ ...a }); } return !!a; };
      return { id, name: g.name, dim: !lvl, tint: g.color, text: `${!lvl && w.known && w.left ? '' : `${g.blurb} `}${g.does}.${many('mount', id)}${lvl ? `${h.say}${better(`auto:${id}`, lvl)}` : !w.known ? ' It is built to order from parts that you have to find.' : w.left ? ` ${cap(w.who.name)} needs:` : ` You have every part. ${cap(w.who.name)} can build it now.`}`, need: !lvl && w.known && w.left > 0 ? id : null, kind: `a:${id}`, lvl, max: 3, tiers: true, on, note: on ? 'FITTED' : h.note || (lvl ? 'YOURS' : built),
        tierNote: (v) => (v === lvl ? 'YOURS' : ''), stats: (v) => [['TYPE', g.what.toUpperCase()], ['TIME BETWEEN SHOTS', `${g.cd[v - 1]} s`], ['DAMAGE', g.dmg], ['REACH', `${g.range} m`]],
        acts: !lvl && w.known && w.left ? [] : [!lvl ? { label: `BUILT ONLY IN ${built}`, off: true } : on ? { label: 'TAKE IT OFF THE BIKE', test: `unmount-${id}`, go: () => put(null) } : { label: h.take || 'BOLT IT TO THE BIKE', test: `mount-${id}`, go: () => put(id) }, ...toBetter(`auto:${id}`, lvl)] };
    });
    if (at === 'relics') return inOrder(rpg, arsenal, now).map((key) => {
      const r = relic(key), own = mine(rpg, key, arsenal) > 0, gone = !own && heldBy(rpg, key), l = now.filter((q) => q.key === key), gun = r.kind === 'gun', id = gun ? r.id : key, u = gun && UNIQUES[r.id], lvl = own && gun ? lvlOf(arsenal.owned[r.id]) : 0, on = lvl > 0 && arsenal.equipped === r.id, h = gun ? held('gun', r.id, on) : { say: '' };
      const does = gun ? (u.does ? `${u.does}.` : `${WHAT[u.damageType]}.`) : r.kind === 'gear' ? `${r.does}.` : `${statLines(STATS[r.id]).map((q) => q.text).join(', ').replace(/^./, (c) => c.toUpperCase())}.`;
      const what = gun ? `It shoots much like a ${WEAPONS[u.base].name.toLowerCase()}.` : r.kind === 'gear' ? 'It is gear for the bike.' : 'It is a piece of clothing.';
      return { id, name: r.name, dim: !own, none: !own && !gone && !l.length, tint: own || gun ? r.color : '#4a4138', on, mine: own, kind: lvl ? gunKind(r.id) : null, lvl, ...(lvl && { max: 3, tiers: true, tierNote: (v) => (v === lvl ? 'YOURS' : ''), stats: (v) => card(gunAt(r.id, v)) }),
        note: own ? (on ? 'CARRIED' : h.note || (r.kind === 'gear' ? 'BOLTED ON' : 'YOURS')) : gone ? 'SOLD' : l.length ? short(l[0]) : 'NOT OFFERED NOW', places: own ? [] : l,
        text: own ? (gun ? `${r.text} ${does}${many('gun', r.id)}${h.say}${better(key, lvl)}${l.length ? ` There is another one in ${cap(l[0].town)}.` : ''}` : `${r.text} ${does} ${r.kind === 'gear' ? 'It is fitted to every bike you ride, and it works in the wasteland and in the arenas.' : 'You can put it on under CLOTHES.'}`)
          : gone ? `${r.text} You sold it to ${cap(gone.who.name)} in ${cap(gone.town)}, and you can buy it back there.` : `${what} ${does}${l.length ? ' You can earn it in:' : ` At the moment nobody offers it. From time to time it is the pay for hard work in ${turnsUp(key)}.`}`,
        acts: lvl ? [on ? { label: 'CARRIED', off: true } : { label: h.take || 'CARRY THIS GUN', test: `equip-${r.id}`, go: () => carry(r.id) }, ...toBetter(key, lvl)] : [] };
    });
    if (tab === 'rider') return FORM.filter(([id]) => id !== 'hair' && id !== 'scarf').map(([id, name]) => ({ id, name, opts: BODY[id], def: plainly(id, style) }));
    return [...(rpg.ended || style.finish ? [{ id: 'finish', name: 'FINISH', def: null, opts: [[null, 'PAINT'], ['gold', 'METTACAP GOLD']] }] : []), ...SLOTS.map(([id, name]) => ({ id, name, def: null, opts: [[null, 'AS IT CAME'], ...SWATCHES[id].map((h) => [h])] }))];
  }, [at, career, arsenal, bikeId, rpg, style.sex, now, saved, doomed, stuck]);
  const picks = HEAD.includes(at), inHand = at === 'guns' || at === 'relics';
  useEffect(() => { if (!shop.current) return; shop.current.gun = inHand; if (!sub) shop.current.face(at === 'mounts' ? -0.95 : null); }, [at]);
  const row = rows[Math.max(0, sel)] || rows[0], view = tier ?? Math.min(row.max || 1, Math.max(1, row.lvl || 1));

  // the machine page shows the one you look at; everywhere else, the one you ride
  const guest = at === 'games' && row.game ? row.game : null;
  const shown = at === 'machine' ? row.id : bikeId, secret = at === 'machine' && !row.own && !row.sold;
  useEffect(() => { const l = lifeOf(rpg); shop.current?.hurt(l.wounds, l.crew); }, [rpg]);
  useEffect(() => { if (sub) return; shop.current?.near(0); if (guest) shop.current?.showGame(guest); else shop.current?.setBike(shown, career, arsenal, style, secret); }, [shown, secret, career, arsenal, style, sub, guest]);
  const skinned = at === 'body' && sel >= 0 && row.id === 'skin'; useEffect(() => { if (!skinned) return; const w = shop.current; w?.near(2); w?.face(FACING); return () => { w?.near(0); w?.face(null); }; }, [skinned, style, career, arsenal]); // a tone is picked looking them in the face
  const build = (as) => shop.current?.setBike(bikeId, career, arsenal, style, false, as);

  // whatever is picked is on the bike or in the hand, at the level picked; a relic nobody has seen stays a secret
  const [slot, tried] = at === 'mounts' ? ['auto', row.id] : at === 'guns' || (at === 'relics' && row.kind) ? ['gun', row.id] : [null, null];
  useEffect(() => { shop.current?.tryOn(slot === 'auto' ? { auto: { id: tried, lvl: view } } : slot === 'gun' ? { weaponId: gunModel(tried), weaponLvl: view } : null); }, [at, slot, tried, view]);

  const open = (p, head = false) => { play('pick'); setAt(p); setSeen((q) => ({ ...q, [tabOf(p)]: p })); setSel(head && HEAD.includes(p) ? -1 : firstOf(p)); setTier(null); setStyle(loadStyle()); };
  const pages = may ? ORDER : ORDER.filter((p) => p !== 'games'), turnPage = (d) => open(pages[(pages.indexOf(at) + d + pages.length) % pages.length], true);
  const pick = (i) => { if (i === sel) return; play('move'); setSel(i); setTier(null); setDoomed(null); setStuck(false); if (at === 'machine' && rows[i].own) onBike(rows[i].id); };
  const act = (a) => { if (!a || a.off) { play('back'); return; } if (a.go() && !a.quiet) play('launch'); setTier(null); };
  const paint = (slot, hex) => { play('move'); const st = { ...loadStyle(), [slot]: hex }; saveStyle(st); setStyle(st); };
  const leave = () => { play('back'); onBack(); }, toTown = () => { play('launch'); onTown(); };

  const keys = useRef(null);
  keys.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; if (onTown && e.key.toLowerCase() === 't' && !e.repeat) { e.preventDefault(); toTown(); return; }
    const k = { ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', Enter: 'ok', ' ': 'ok', Escape: 'esc', Backspace: 'esc' }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!k || (k === 'ok' && document.activeElement?.matches?.('.mm button:focus-visible'))) return;
    e.preventDefault(); const side = k === 'l' ? -1 : 1; if (sub && wd.current?.(k)) return;
    if (k === 'esc') leave();
    else if (k === 'u' || k === 'd') { const lo = picks ? -1 : 0, n = rows.length - lo; pick(((sel - lo + (k === 'd' ? 1 : -1) + n) % n) + lo); }
    else if (k !== 'ok') { if (picks && sel >= 0) { const all = row.opts.map((o) => o[0]), i = Math.max(0, all.indexOf(style[row.id] ?? row.def)); paint(row.id, all[(i + side + all.length) % all.length]); } else turnPage(side); }
    else if (row.acts?.length && !e.repeat) act(row.acts[0]);
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  useEffect(() => { listEl.current?.querySelector('.gx-row.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [sel, at]);
  const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(); };
  const bolted = rpg.gear.filter((id) => GEAR[id]).map((id) => GEAR[id].name), n = bikeCount(bikeId, career);

  return (
    <div className="mm gx ready" style={kit.vars} data-testid="garage">
      <div className={`mm-scene ${failed ? 'none' : ''}`} ref={mount} onPointerDown={(e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current != null) { shop.current?.drag(e.clientX - drag.current); drag.current = e.clientX; } }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />
      <div className="mm-shade" /><div className="mm-grain" />
      <header className="gx-top">
        <button className="mm-back" onClick={press(leave)} data-testid="garage-back"><i>‹</i> {back}</button>
        <h2 className="mm-title">GARAGE</h2>
      </header>
      <div className="mm-pts" data-testid="points"><b>{rpg.scrap.toLocaleString('en-US')}</b><span>TAPE</span></div>{rpg.legsRidden > 0 && <LifeChip s={rpg} />}

      <div className={`gx-board at-${at} ${['machine', 'mounts', 'guns', 'melee'].includes(at) ? 'long' : ''} ${['mounts', 'guns', 'melee'].includes(at) ? 'lean' : ''}`}>
        <div className={`gx-tabs ${sel < 0 ? 'focus' : ''}`}>
          {TABS.filter(([id]) => may || id !== 'saved').map(([id, name]) => <button key={id} className={`mm-pick ${id} ${tab === id ? 'on' : ''}`} data-testid={`tab-${id}`} onClick={press(() => { if (id !== tab) open(seen[id]); })}>{name}{id === 'rider' && at !== 'skills' && <PointsTag n={points} title="A healer in a town can teach you" />}</button>)}
          {onTown && <button className="mm-pick town" data-testid="to-town" title={cap(town)} onClick={press(toTown)}>TO TOWN <i>›</i></button>}
        </div>

        <div className="gx-secs">{PAGES[tab].map(([id, name, how]) => <button key={id} className={at === id ? 'on' : ''} data-testid={`part-${id}`} onClick={press(() => { if (at !== id) open(id); })}><b>{name}</b>{how && <span>{how}</span>}</button>)}</div>
        {clothes ? <Wardrobe shop={shop} api={wd} rpg={rpg} onRpg={(s) => { saveRpg(s); setRpg(s); }} focus={sel} onFocus={setSel} build={build} />
        : drawing ? <Paintbox shop={shop} api={wd} rpg={rpg} focus={sel} onFocus={setSel} build={build} />
        : !picks ? (
          <>
            {at === 'work' && <div className="gx-how" data-testid="work-how"><p>These upgrades are on the <b>{getBike(bikeId).name}</b> and stay with it{n > 1 ? ', and copies of the bike do not have them' : ''}. To see another bike, choose it under YOUR BIKES.{bolted.length > 0 && ` This gear is fitted too, and works in the wasteland only: ${bolted.slice(0, 4).join(', ')}${bolted.length > 4 ? ` and ${bolted.length - 4} more` : ''}.`}</p></div>}
            {at === 'skills' && <Purse n={freePoints(career, rpg.xp)} level={levelFromXp(rpg.xp)} xp={rpg.xp} />}
            {at === 'perks' && <div className="gx-how" data-testid="perks-how"><p>You have chosen <b>{choices(rpg).length} of {PERKS_MOST}</b> times. There are {PERKS_ALL} perks, and each has two levels. They cost nothing and work only in the wasteland. {perksDue(rpg) ? 'You can choose one on the map now.' : nextPerk(rpg) ? `You can choose the next one on the map at level ${nextPerk(rpg)}.` : ''}</p></div>}
            {at === 'games' && <div className="gx-how" data-testid="games-how"><p>Every game keeps its own rider, bikes, guns, tape, crew, towns, skills, looks, best times, championship and difficulty. All other settings are the same for all of them. Your games are only in this browser on this device.</p></div>}
            {at === 'melee' && <div className="gx-how" data-testid="melee-how"><p>In a fight on foot you have all of these with you and can change between them. On the road you have only the one that is in your hand first. {touch ? 'The HIT button hits the rider next to you with it.' : 'The left mouse button hits the rider next to you with it while the gun is away, and E does the same at any time.'}</p></div>}
            {at === 'relics' && (
              <div className="gx-how" data-testid="relics-how">
                <p>No shop sells relics. People give them as pay for hard work, and what they offer changes every few rides. You have <b>{rows.filter((r) => r.mine).length} of {KEYS.length}</b>.{levelFromXp(rpg.xp) < RELIC_LEVEL && ` They are offered from level ${RELIC_LEVEL} on, and you are at level ${levelFromXp(rpg.xp)}.`}</p>
              </div>
            )}
            <div className="gx-list" ref={listEl} key={at}>
              {rows.map((r, i) => (
                <button key={r.id} className={`gx-row ${i === sel ? 'on' : ''} ${r.dim ? 'dim' : ''} ${r.none ? 'none' : ''} ${r.max && !r.tiers ? 'wide' : ''}`} data-testid={`row-${r.id}`} style={{ '--i': i % 5 }} onClick={press(() => pick(i))}>
                  {r.tint && <u style={{ background: r.tint }} />}<b>{r.name}</b>
                  {r.max && !r.dim && !String(r.note).startsWith('WITH ') && <i>{Array.from({ length: r.max }, (_, n) => <s key={n} className={n < r.lvl ? 'on' : ''} />)}</i>}
                  <span>{r.note}</span>
                </button>
              ))}
            </div>
            <div className="mm-sheet gx-item" key={`${at}${row.id}`}>
              <p>{row.text}</p>{row.places?.length > 0 && <Places list={row.places} />}
              {row.fit && <div className="gx-fit" data-testid="fitted">{ON_BIKE.map((id) => <span key={id}><b>{UPGRADES[id].name}</b><Pips lvl={row.fit[id]} of={topOf(id)} /></span>)}</div>}
              {row.need && <PartRows item={row.need} rpg={rpg} />}
              {row.bike && <BikeBars bike={row.bike} then={row.then} big />}
              {row.tiers && (
                <div className={`gx-tiers ${row.need || inHand || at === 'melee' ? 'low' : ''}`}>
                  {Array.from({ length: row.max }, (_, n) => n + 1).map((v) => (
                    <button key={v} className={`${v === view ? 'on' : ''} ${v > row.lvl ? 'locked' : ''}`} onClick={press(() => { play('move'); setTier(v); })}>
                      <img className={/^m:(iron|knife|machete|spear|sledge|prod)$/.test(row.kind) ? 'thin' : ''} src={gunPic(row.kind, v, 0.45 + v * 0.3)} alt="" draggable={false} /><b>MK{v}</b><span>{row.tierNote(v)}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="gx-foot">
                {row.stats && <dl>{row.stats(view).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
                {row.acts.length > 0 && <div className="gx-acts">{row.acts.map((a, i) => <button key={a.label} data-testid={a.test} className={`gx-act ${i === 0 && !a.off ? 'hot' : ''} ${a.off ? 'no' : ''}`} onClick={press(() => act(a))}>{a.label}</button>)}</div>}
              </div>
            </div>
          </>
        ) : (
          <div className="mm-sheet gx-paint" key={at}>
            {rows.map((r, i) => (
              <div key={r.id} className={i === sel ? 'on' : ''}>
                <b>{r.name}</b>
                <div>
                  {r.opts.map(([v, label]) => <button key={label || v} data-testid={label && `${r.id}-${v}`} aria-label={label ? undefined : `${r.name} ${hexed(v)}`} className={`${label ? 'stock' : ''} ${(style[r.id] ?? r.def) === v ? 'on' : ''}`} style={label ? undefined : { '--c': hexed(v) }} onClick={press(() => { setSel(i); paint(r.id, v); })}>{label}</button>)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {!touch && <footer className="mm-keys gx-keys"><Key k="←→">{picks && sel >= 0 ? (at === 'colours' ? 'Colour' : 'Change') : 'Page'}</Key><Key k="↑↓">Select</Key>{sub && <Key k="ENTER">{clothes ? 'Colour' : 'Put it on'}</Key>}{row.acts?.[0] && !row.acts[0].off && <Key k="ENTER">{at === 'machine' ? 'Show the way' : at === 'mounts' ? 'Fit or take off' : inHand && row.lvl !== 0 ? 'Carry' : at === 'melee' && row.lvl ? 'Choose' : at === 'games' ? (doomed ? 'Keep it' : row.id === 'new' ? 'Start' : 'Play') : 'Go there'}</Key>}{onTown && <Key k="T">To town</Key>}<Key k="DRAG">Turn</Key><Key k="ESC">Back</Key></footer>}
    </div>
  );
}
