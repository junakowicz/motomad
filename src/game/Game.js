import * as THREE from 'three';
import { retire } from './retire.js';
import { Track } from './track.js';
import { BikePhysics } from './physics.js';
import { AIRider } from './ai.js';
import { barrelGeo, ironMat } from './hardware.js';
import { Harm } from './harm.js';
import { createBikeMesh, applyGearVisuals, markBounty } from './bikeMesh.js';
import { RideBody, Casings, MuzzleFX } from './ride.js';
import { Ragdoll, setRiderLod } from './rider.js';
import { Double, shadowGate, lens, doubleFor } from './lod.js';
import { Contact, crown, halfTyre, restOn, SQUASH } from './contact.js';
import { now as lvl, useLevel, levelOf, sight, learn, linesLearnt, Governor, giveUp } from './detail.js';
import { voiceOf } from './physique.js';
import { Input } from './input.js';
import { GameAudio } from './audio.js';
import { EDGE, getBike, noBetter, packSpec, dial, sharpen } from './bikes.js';
import { getTrack, reverseTrack } from './tracks.js';
import { getEquippedWeapon, handGun, WEAPONS, UNIQUES, weaponBase, gunModel, loadArsenal, equipWeapon, fittedBikeGun } from './weapons.js';
import { AutoGun } from './autogun.js';
import { Field, RivalGuns } from './keepup.js';
import { RoadGuns } from './roadguns.js';
import { RoadBlows } from './roadBlows.js';
import { frontRide, isHard, leaders, outgrown, rideFor, rivalBike, workOf } from './regions.js';
import { LostGuns, shelf } from './lostGuns.js';
import { styledColors, playerLook, loadStyle } from './style.js';
import { addMods, wearMods } from './rack.js';
import { TALLY, ahead, count, loadTally, roman, tallyMods } from './tally.js';
import { touches } from './hitzone.js';
import { landsOn, ready as outline } from './aimshape.js';
import { TankerFleet, GunshipSquad, LauncherBattery, DroneSwarm } from './vehicles.js';
import { VertibirdSquad } from './vertibird.js';
import { HunterSquad, AirPatrol } from './hunter.js';
import { TyreFX } from './skid.js';
import { groundOf } from './ground.js';
import { SetPieces } from './setpieces.js';
import { Eye } from './cameras.js';
import { Orbit } from './orbit.js';
import { fork, bump, slideOff, fallOff } from './portal.js';
import { threatOf } from './threat.js';
import { vergeY } from './terrain.js';
import { Tumble, Spray, ALONG, OUT } from './fall.js';
import { PostFX, RoadDust, ExplosionFX, Wreckage, AirStorm, BlastStorm, GroundStamps, softDotTexture, glowTexture,
  GroundDepth, SmokePlumes, EmberSwarmGPU, SparkGlints, StreakField } from './fx.js';
import { loadCareer, applyUpgrades, upgradesOn, racePayout, PAY } from './career.js';
import { tuneBike, fitTownGear } from './gear.js';
import { loadSettings, fitPixels, lowRes, MISSILE_MULT, AGGRO_MULT } from './settings.js';
import { dotScale } from './fx.js';
import { RIVALS, coach } from './rivals.js';
import { Livery } from './livery.js';
import { NetRace } from './net/race.js';
import { Pace, keepTime, timeOn } from './best.js';
import { over, places, settled, warn } from './package.js';
import { Watch } from './watch.js';
import { Flesh } from './life.js';
import { lentTo, withYou } from './faction.js';
import { gainXp, loadRpg } from './rpg.js';
import { SCORE_XP, armOf, nameOf } from './skills.js';
import { METAL, calmOf, inFives, shotOdds, theirOdds } from './chance.js';
import { CrewRide, castOf, dressFriend, gunOf, regulars, startGrid } from './crewRide.js';

const PHYS_DT = 1 / 120;
const OWN_WAY = new Set(['seek', 'shove', 'turn', 'well', 'grow']), NOBODY = { best: null, bestT: 0, bestZone: null }; // guns without a chance to hit (lostGuns.js, bitoActs.js)
export const AI_NAMES = RIVALS.map((r) => r.name);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const _tail = new THREE.Vector3();
const _mz = new THREE.Vector3(), _dir = new THREE.Vector3(), _rt = new THREE.Vector3(), _up = new THREE.Vector3(), _vel = new THREE.Vector3();

export class Game {
  constructor(container, { bikeId, trackId, mode = 'race', rpgMods = null, reverse = false, banners = null, hunt = null, contract = null, quality = null, grid = null, arena = null, net = null, best, timed = null, life = null, rain = null, haul = null, town = null, trial = null }) {
    Game.making = this; this.container = container; // see start.js
    this.mode = mode; // 'race' | 'knockout' | 'package'
    this.arena = arena; // a boss fight (arena.js): its own floor in place of a road, and nobody else on it
    this.net = net ? new NetRace(this, net.link, net.setup) : null; // several people, each on their own computer
    const wild = town && !net && !arena, hard = wild && isHard(contract); // town: where this road goes, out in the wasteland. What they ride there goes by the town, and by the best you own once that is better (regions.js)
    // what a mechanic did to the machine, and what a healer taught the rider
    this.career = trial?.career || loadCareer(); // trial: a ride from the sandbox, with upgrades nobody has bought (src/dev/Ride.jsx)
    const diff = net ? { ...loadSettings(), missiles: net.setup.missiles, aggression: net.setup.aggression, riding: net.setup.riding } : loadSettings(); // the host's rules for everybody
    this.missileMul = MISSILE_MULT[diff.missiles] ?? 1;
    this.aggroMul = AGGRO_MULT[diff.aggression] ?? 1;
    this.dial = dial(diff.riding); this.rivalLevel = this.dial.rung; // RIVAL SKILL, as it counts
    const up = this.fitted = upgradesOn(getBike(bikeId).id, this.career); // engine, tyres and brakes belong to this one machine
    // weather roll: 1 in 5 stages runs in the rain — wet sheen on asphalt,
    // dimmed light, less grip for everyone, and a curtain of streaks. Rolled
    // before anything reads it, the player's grip included
    this.rain = arena ? !!arena.def.wet : net ? !!net.setup.rain : rain ?? Math.random() < 0.2; // rain: given only by the shooting range (src/dev)
    this.bikeDef = applyUpgrades(getBike(bikeId), up);
    if (this.rain) this.bikeDef = { ...this.bikeDef, grip: this.bikeDef.grip * 0.84 };
    // RPG perks stack multiplicatively on top of all that
    const bought = addMods(rpgMods || { draft: 1, gunCd: 1, armour: 1, selfStun: 1, focus: 1, gunStun: 1 }, trial?.plain ? {} : wearMods(loadStyle())); // and so does whatever you have on, in every kind of race
    const pmod = addMods(bought, trial?.plain ? {} : tallyMods()); // and what you have shot down so far
    // one-off parts from the settlements ride along in the same bundle
    this.townGear = pmod.gear || [];
    this.bikeDef = tuneBike(this.bikeDef, pmod, { rain: this.rain, dirt: getTrack(trackId).surface === 'dirt' });
    if (!net) this.missileMul *= pmod.skyfire ?? 1; // the sky is everybody's
    this.breachMul = pmod.breach ?? 1; // extra bite against machines
    this.mendMul = life?.set ? 0 : pmod.mend ?? 1; this.mendWait = 4.5 * (pmod.wait ?? 1); // hard filler: it does not mend at all
    // Tyrian layer: the equipped front weapon sets fire rate / pellets /
    // damage; quick hands and perks still multiply on top
    this.weapon = getEquippedWeapon(); this.bag = withYou(loadRpg(), loadArsenal()); // the guns you set off with: what your riders have is not here
    this.gunCdMul = Math.pow(0.8, up.gun) * pmod.gunCd;
    this.gunCd = this.weapon.cd * this.gunCdMul;
    // Tyrian generator: shots draw from a charge pool that trickles back
    this.ammoMax = 35 * (pmod.charge ?? 1);
    this.ammo = this.ammoMax;
    this.ammoRegen = 3.15 * (pmod.recharge ?? 1);
    this.dryT = 0;
    // Tyrian shield: armour soaks weapon hits until it's beaten flat, then
    // slowly rebuilds once nobody has hit you for a few seconds
    this.armorMax = 90 + 30 * up.armour + (pmod.plate || 0);
    this.armor = this.armorMax;
    this.armorRegenDelay = 0;
    // life under the plate: hits past armour drain it; at zero the stage
    // is over for you
    this.hpMax = 100 + (pmod.life || 0);
    this.flesh = new Flesh(this, life, pmod); // life: what is left of you, out in the wasteland (life.js); null: full, like everybody
    this.playerDowned = false;
    this.gunStun = (1.8 + 0.25 * up.gun) * pmod.gunStun;
    this.armourScale = (1 - 0.18 * up.armour) * pmod.armour;
    this.immunTime = 5 + up.armour;
    this.focusMul = (1 + 0.3 * up.focus) * pmod.focus;
    this.arms = this.career.skills; this.calm = calmOf(this.arms.focus, pmod.focus); // what counts for the chance to hit (chance.js)
    this.draftMul = pmod.draft;
    this.selfStunMul = pmod.selfStun;
    this.trackDef = arena ? arena.def : reverse ? reverseTrack(getTrack(trackId)) : getTrack(trackId);
    if (this.rain) this.trackDef = { ...this.trackDef, wet: true };
    // who is riding (lineup in faction.js): the twelve regulars unless a wasteland
    // leg says otherwise. A slot is a place in this list, never a rider's number.
    this.grid = this.net?.grid || grid || (arena ? [] : regulars());
    // you own something better than what belongs on this road: then the better half of them do too. fast: place in the list -> what they ride
    const grown = wild ? outgrown(town, hard, this.trackDef, this.career) : null, plain = grown && this.grid.map((e) => castOf(e)), lead = grown && leaders(plain, contract?.type, hunt ? plain.findIndex((c) => c.side === 'foe' && (c.i === hunt.idx || c.name === hunt.name)) : -1, this.trackDef.surface === 'dirt'), fast = new Map();
    this.cast = this.grid.map((e, k) => { if (e.human) return this.net.castOf(e); if (lead?.has(k)) { const r = frontRide(grown, plain[k].bike, plain[k].number, town); fast.set(k, r.spec); return castOf(e, () => ({ bike: r.bike, engine: r.engine })); } return castOf(e, wild ? (own, n) => { const bike = rideFor(own, n, town, hard); return { bike, engine: workOf(bike, town, hard) }; } : null); });
    this.field = arena ? null : this.net ? this.net.field() : new Field({ ...up, ...(wild && { engine: 0, tires: 0, brakes: 0 }), skills: this.career.skills }, bought, contract?.type, null, wild ? 'wild' : this.bikeDef.id, this.dial.even, (this.local = wild ? new RoadGuns(town, contract?.type, { armour: this.armorMax, life: this.hpMax }) : null)); // what they have bought since you started (keepup.js)
    { let n = 0; if (this.field) this.cast = this.cast.map((c) => (c.human ? c : this.field.dress(c, c.friend ? 0 : n++))); }
    this.starts = this.net?.starts || startGrid(this.grid, contract?.type); this.leg = !!grid;
    // assassination contract: { idx, name } or null; from here on idx is the slot the mark sits in
    this.huntOpts = hunt && { ...hunt, idx: this.cast.findIndex((c) => c.side === 'foe' && (c.i === hunt.idx || c.name === hunt.name)) };
    this.contractOpts = contract; // counter/position objectives for the HUD
    // wasteland legs: the arches carry the place names you ride between
    if (banners) this.trackDef = { ...this.trackDef, banners };

    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    // phones and tablets get the light build: fewer plants, smaller maps
    const handheld = window.matchMedia?.('(pointer: coarse)').matches;
    // so does a low resolution, where the finest detail would never show
    useLevel(levelOf(diff)); this.autoDetail = diff.detail === 'auto';
    this.quality = quality ?? (handheld || lvl.rank < 2 ? 0 : lvl.rank < 3 || lowRes(diff.res) ? 1 : 2);
    this.res = diff.res; this.autoPr = Math.min(window.devicePixelRatio, handheld ? 1.25 : 1.5);
    const most = Math.min(lvl.lines || 1e9, (this.autoDetail && linesLearnt()) || 1e9) / (container.clientHeight || 1); this.gov = new Governor((k) => this.stepDown(k));
    dotScale.value = fitPixels(this.renderer, container.clientHeight || 1, this.res === 'auto' ? Math.min(this.autoPr, most) : this.autoPr, this.res) / this.autoPr;
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(this.renderer.domElement); this.renderer.domElement.addEventListener('webglcontextlost', (this._dark = () => this.onDark?.()));

    this.scene = new THREE.Scene();
    // far plane hugs the fog: everything past full fog saturation is culled,
    // so only a ~1 km bubble of the stage is ever processed
    this.camera = new THREE.PerspectiveCamera(
      64, container.clientWidth / container.clientHeight, 0.1,
      sight(this.trackDef.fogDist) * 1.04);
    this.eye = new Eye(this); // which of the views is on (cameras.js)
    this.orbit = new Orbit(this); // and the one of the pause

    this.track = arena ? arena.floor : new Track(this.trackDef);
    this.track.build(this.scene, this.renderer, { quality: this.quality, sparse: handheld });
    const world = (this.world = this.track.world);

    // post pass: HDR bloom, AO, shafts, motion blur, grade, blast ripples
    this.fx = new PostFX(this.renderer, container.clientWidth, container.clientHeight, {
      night: !!this.trackDef.night, grade: world.look.grade, exposure: world.exposure,
      sunDir: world.sky.sunDir, sunColor: world.sky.sunGlow, quality: this.quality, lens: lvl.lens, wet: world.wetness });
    // half-res ground depth prepass: particles sample it to fade out where
    // they meet the road/terrain (soft particles) instead of slicing it
    this.gdepth = new GroundDepth(this.renderer, container.clientWidth, container.clientHeight);
    // 16k GPU-simulated ember motes swirling on curl noise, layered on blasts
    this.swarm = lvl.few < 1 ? null : new EmberSwarmGPU(this.renderer, this.scene);
    this.boomFx = new ExplosionFX(this.scene, this.gdepth, this.camera, {
      quality: this.quality, night: !!this.trackDef.night, sunDir: world.sky.sunDir, sunColor: world.look.sun, sunK: world.look.sunK * 0.34,
      sky: this.scene.fog.color, skyK: 1.1 });
    this.wreckage = new Wreckage(this.scene);
    this.air = new AirStorm(this.scene, this.camera, { quality: this.quality, air: this.scene.fog.color, rain: !!this.rain });
    this.cookoffs = []; // secondary blasts still to come: { t, p, scale }
    // the war-zone layer: ember storms, dirt fountains, shrapnel streaks,
    // and a heavy black smoke system for blasts and burning wrecks
    this.storm = new BlastStorm(this.scene);
    this.smoke = null; // created after DustParticles is in scope below
    // permanent charred scorch marks left on the ground by every blast
    this.stamps = new GroundStamps(this.scene);

    // Every lamp is up by now, so what the world is painted with can go to the graphics
    // card already: it gets that ready while the riders are still being built.
    if (!arena) this.fx.warm(this.scene, this.camera);

    // player
    this.player = new BikePhysics(this.bikeDef, this.track);
    const pm = createBikeMesh(styledColors(this.bikeDef.colors), this.bikeDef.style, 7, playerLook());
    this.playerPM = pm;
    // wear what you bought: weapon furniture, armour plate, engine hardware
    fitTownGear(pm, this.townGear);
    applyGearVisuals(pm, {
      ...this.gunLook(), armourLvl: up.armour, engineLvl: up.engine, upgrades: up, auto: fittedBikeGun() });
    this.livery = new Livery({ px: this.quality ? 1024 : Math.min(512, lvl.paint) }).dress(pm, 'me', 2);
    this.playerRide = new RideBody(pm, { dirt: this.trackDef.surface === 'dirt' });
    this.casings = new Casings(this.scene);
    this.muzzleFx = new MuzzleFX(this.scene);
    this.aiRides = [];
    this.playerMesh = pm.group;
    this.playerWheels = pm.wheels;
    this.playerRider = pm.rider;
    this.myVoice = { id: 'me', own: true, ...voiceOf(pm.rider.look?.build), at: () => { const g = this.ragdoll ? this.ragdoll.p.pelvis : this.playerMesh.position; return { x: g.x, y: g.y + (this.ragdoll ? 0 : 1.2), z: g.z }; } };
    this.playerTailOff = pm.tailOffset;
    this.scene.add(this.playerMesh);
    this.sunSees = shadowGate(this.renderer); if (world.kit?.heap) this.sunSees.add(world.kit.heap); if (world.shade) this.sunSees.add(world); this.contact = new Contact(this.scene, this.cast.length + 3, { wet: world.wetness > 0 }); this.playerShadow = this.contact.mesh; pm.rig.tw = halfTyre(pm.wheels[1]);
    pm.double = new Double(pm, { gun: false, scene: this.scene }); this.sunSees.add(pm.double);

    // AI pack: one and the same machine for everybody, measured against the
    // player's own (packSpec). Only the paint and the bodywork differ, and the
    // rider: the twelve regulars of rivals.js, each paced off a simulated run.
    this.ais = [];
    this.aiMeshes = [];
    this.aiMatLists = [];
    this.aiColors = [];
    const dirt = this.trackDef.surface === 'dirt';
    let packBike = wild ? sharpen(rivalBike(town, hard, this.trackDef), hard ? 1 + EDGE : 1) : packSpec(getBike(bikeId), this.trackDef, this.dial.even); if (this.net) packBike = this.net.pack(this.trackDef, false); else if (this.field) packBike = sharpen(this.field.bike(packBike, dirt), this.dial.edge);
    const wet = (b) => ({ ...b, grip: b.grip * 0.84 * (this.field?.drive.wet ?? 1) }), tuned = (b) => sharpen(this.field.bike(b, dirt), this.dial.edge), slowFor = fast.size && fast.size < this.cast.length ? this.calibrateSkills(packBike) : null; // everybody is as good on what they have as they were
    const skillFor = arena || (this.net && !this.net.boss) ? () => 0.9 : this.calibrateSkills(fast.size ? tuned(grown.best) : packBike);
    for (const [k, b] of fast) fast.set(k, this.rain ? wet(tuned(b)) : tuned(b));
    if (this.net) packBike = this.net.pack(this.trackDef, this.rain);
    else if (this.rain) packBike = wet(packBike);
    const mine = { ...this.bikeDef, accel: this.bikeDef.accel / Math.min(1, pmod.accel ?? 1) }; // heavy clothes slow you down, not them
    if (this.field && !this.net && !wild) packBike = noBetter(packBike, mine, this.trackDef, this.dial.edge);
    const crewBike = wild ? mine : packBike; // whoever rides with you keeps up with you
    // what they turn up on: every regular has a machine of their own, and
    // nobody else on the grid has one like it
    for (let i = 0; i < this.cast.length; i++) {
      const who = this.cast[i];
      const style = coach(who.style, this.rivalLevel);
      const skill = clamp((fast.size && !fast.has(i) && slowFor || skillFor)(style.pace + (dirt ? style.dirt : 0) + (this.rain ? style.wet : 0)), this.rivalLevel < 5 ? 0.6 : 0.64, this.rivalLevel > 5 ? 0.97 : 0.95);
      const slot = this.gridSlot(i);
      const ai = this.net && (who.human || !this.net.boss) ? this.net.rider(i, who, packBike, slot, style) : new AIRider(this.track, who.friend ? crewBike : fast.get(i) || packBike, { skill, style, startS: slot.s, startLat: slot.lat * 0.4 });
      if (this.net) ai.nid = this.net.order[i];
      Object.assign(ai, { cast: who, slot: i, side: who.side, id: who.id, i: who.i, friend: who.friend, name: who.name, bikeName: who.bike.name, machine: who.bike.style });
      ai.voice = { id: i, ...(who.look?.voice || voiceOf(who.look?.build)), ...(who.robot && { sex: 'none' }), out: () => ai.eliminated, at: () => { const g = this.aiMeshes[i].group.position; return { x: g.x, y: g.y + 1.2, z: g.z }; } }; // a machine has nothing to scream with
      ai.lateral = slot.lat;
      this.ais.push(ai);

      this.aiColors.push(who.dot);
      const mesh = createBikeMesh(who.colors, who.bike.style, who.number + 2, who.look, true);
      ai.armorMax = who.armorMax; ai.tough = who.friend || who.human ? 1 : this.field?.tough ?? 1; // foes: 70 at the tail, 160 for the leaders, more once you carry more
      ai.armor = ai.armorMax;
      applyGearVisuals(mesh, {
        ...(who.friend && who.gun ? this.gunLook.call({ weapon: gunOf(who) }) : { weaponId: who.gun || 'pistol', weaponLvl: who.gunLvl || 1 }),
        armourLvl: who.tier,
        engineLvl: who.engine,
        rank: who.rank, // amber chevrons: count them, that's their plate
        ...(who.mount && { auto: who.mount }), ...(who.human && { ...who.card.gun, upgrades: who.card.up }),
      });
      if (who.friend) dressFriend(mesh, who, this.livery.flag(), !!this.trackDef.night); else if (who.side2) dressFriend(mesh, who, -1, !!this.trackDef.night, who.colors.body); if (who.human) this.livery.guest(mesh, who.id, who.card.paint, 1); else if (who.side === 'crew') this.livery.dress(mesh, who.id, 1); else this.livery.mark(mesh, who.name);
      if (this.huntOpts?.idx === i || (!who.friend && (contract?.type === 'purge' || contract?.type === 'duel'))) markBounty(mesh);
      this.aiMeshes.push(mesh);
      this.aiRides.push(new RideBody(mesh, { dirt: this.trackDef.surface === 'dirt', seed: who.number + 1, hang: style.hang }));
      this.scene.add(mesh.group);
      const mats = [];
      mesh.group.traverse((o) => {
        const m = o.material;
        if (m && m.emissive && !mats.includes(m)) mats.push(m);
      });
      this.aiMatLists.push(mats);
      mesh.rig.tw = halfTyre(mesh.wheels[1]); mesh.double = new Double(mesh, { gun: !who.human, scene: this.scene }); outline(mesh); if (lvl.lean) { if (who.human) { mesh.group.updateMatrixWorld(true); mesh.rests = { 1: restOn(mesh.group, mesh.rider.group, -1.36), [-1]: restOn(mesh.group, mesh.rider.group, 1.36) }; } mesh.double.only(); } // rests: how high it lies on either side, while there is still something to measure // people change guns on the road
      this.sunSees.add(mesh.double);
      const p = ai.pose();
      mesh.group.position.set(p.x, p.y, p.z);
      mesh.group.rotation.y = p.heading;
    }

    this.dust = new RoadDust(this.scene, this.gdepth, this.camera, {
      color: new THREE.Color(world.look.road.dirt).lerp(new THREE.Color(world.look.ground.soil), 0.5)
        .multiplyScalar(this.trackDef.night ? 0.12 : this.rain ? 0.5 : 1.05), sunDir: world.sky.sunDir.clone(), glow: this.boomFx.glow });
    // rubber, tyre smoke and the slip reading the sound follows (skid.js)
    this.skids = new TyreFX(this.scene, this.gdepth, this.camera, {
      track: this.track, dirt: this.trackDef.surface === 'dirt', wet: !!this.trackDef.wet, damp: world.wetness, night: !!this.trackDef.night,
      dust: this.dust, sunDir: world.sky.sunDir.clone(), glow: this.boomFx.glow, quality: this.quality, ground: groundOf(this.trackDef) });
    // blast smoke: lit, noise-eroded billows (see SmokePlumes in fx.js)
    const nightSmoke = !!this.trackDef.night;
    this.smoke = new SmokePlumes(this.scene, this.gdepth, this.camera, {
      size: 3.2, opacity: 0.52, count: 640, glow: this.boomFx.glow, burstLife: 1.9, gravity: -1.1,
      dark: 0x0c0b0a, lit: nightSmoke ? 0x2a2c36 : 0x8d8478,
      dustLit: nightSmoke ? 0x33343c : 0x9c8c72,
      dustDark: nightSmoke ? 0x16171c : 0x4b4238,
      sunDir: world.sky.sunDir.clone(),
    });

    // hazards: fuel tankers that go up after three hits, and attack
    // helicopters that hunt the pack from the air (twelve hits to down one)
    if (arena) arena.empty(this); else {
    this.tankers = new TankerFleet(this.scene, this.track, 4);
    this.gunships = new GunshipSquad(this.scene, this.track, 1);
    // a tiltrotor with a door gunner: closer, weaker, busier
    this.birds = new VertibirdSquad(this.scene, this.track);
    // four ducted fans and a laser sight; the patrol sends one of the three at a time
    this.hunters = new HunterSquad(this.scene, this.track);
    const threat = threatOf(trackId, this.contractOpts); // quiet roads: no towers, nothing in the air
    this.patrol = new AirPatrol([this.birds, this.gunships, this.hunters], threat.quiet);
    // static roadside rocket emplacements: slow lead-aimed rockets you dodge
    // by turning; two pistol hits kill one for the rest of the stage
    this.launchers = new LauncherBattery(this.scene, this.track, threat.towers);
    // bomb drones shadowing the pack from above
    this.drones = new DroneSwarm(this.scene, this.track, threat.drones);
    // the big ones: a chimney, a gas sphere, an airliner, a piece of the sky
    this.pieces = new SetPieces(this);
    }

    // Tyrian ground targets: explosive barrels along the shoulders — shoot
    // them (or clip one) and they go up, chaining to their neighbours
    this.barrels = [];
    this.barrelChain = [];
    {
      let bseed = 11;
      for (const ch of this.trackDef.id) bseed = (bseed * 31 + ch.charCodeAt(0)) >>> 0;
      const brng = () => {
        bseed = (bseed * 1664525 + 1013904223) >>> 0;
        return bseed / 4294967296;
      };
      const drum = barrelGeo(), drumMat = ironMat(0.9);
      const n = arena ? 0 : Math.round(this.track.length / 240);
      for (let k = 0; k < n * 3 && this.barrels.length < n; k++) {
        const s0 = brng() * this.track.length;
        if (this.track.isOnBridge(s0) || this.track.isInTunnel(s0)
          || this.track.isInVillage(s0)) continue;
        const sm = this.track.interpAt(s0);
        const side = brng() > 0.5 ? 1 : -1;
        const dd = this.track.halfWidth + 0.9 + brng() * 4.5;
        const mesh = new THREE.Mesh(drum, drumMat); mesh.castShadow = mesh.receiveShadow = true;
        const x = sm.x + sm.nx * dd * side, z = sm.z + sm.nz * dd * side;
        mesh.position.set(x, sm.y + 0.48, z);
        mesh.rotation.y = brng() * Math.PI;
        this.scene.add(mesh);
        this.barrels.push({ mesh, x, y: sm.y, z, alive: true });
      }
    }

    // CAPTURE THE PACKAGE: a glowing crate 500 m up the road. First touch
    // grabs it; a stunned carrier can be robbed of it; a wrecked one loses it
    // on the road; bring it over the line, and not in last place, to win (package.js).
    if (this.mode === 'package') {
      const grp = new THREE.Group();
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.26, 0.3),
        new THREE.MeshStandardMaterial({ color: 0xc98a20, emissive: 0xff8a10, emissiveIntensity: 0.12, roughness: 0.6, metalness: 0.3 }));
      grp.add(crate);
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.315, 0.06, 0.315),
        new THREE.MeshStandardMaterial({ color: 0xe8d890, emissive: 0xffd860, emissiveIntensity: 0.18, roughness: 0.6 }));
      grp.add(band);
      // sky beam so the package reads from hundreds of metres out
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.9, 60, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffcc44, transparent: true, opacity: 0.16,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        }));
      beam.position.y = 30;
      grp.add(beam);
      this.pkgMesh = grp;
      this.pkgBeam = beam;
      this.scene.add(grp);
    }

    // taillight streaks — long and bright at night, subtle by day
    const nightTrack = !!this.trackDef.night;
    this.trailLife = nightTrack ? 0.85 : 0.22;
    this.trailBoost = nightTrack ? 1.5 : 0.16;
    this.trailClock = 0;
    const glow = (b) => [Math.min(1.1, this.trailLife * (b?.trail || 1)), b?.trail ? 70 : 26]; // one machine leaves far more of it behind
    this.trails = new LightTrails(this.scene, [[0xff2a1a, ...glow(this.bikeDef)], ...this.ais.map((ai, i) => [0xff2418, ...glow(this.cast[i].bike)])]);
    [this.playerTrail, ...this.aiTrails] = this.trails.all;
    // impact sparks: white-hot velocity-stretched glints (fx.SparkGlints)
    this.sparks = new SparkGlints(this.scene, 560);

    if (this.rain) {
      // the rain itself: a recycled box of streaks riding along with the
      // camera — each drop is a thin StreakField sliver falling at 26 m/s
      this.rainField = new StreakField(this.scene, 650, { additive: false, opacity: 0.38 });
      this.rainDrops = new Float32Array(650 * 3);
      for (let i = 0; i < 650; i++) {
        this.rainDrops[i * 3] = (Math.random() - 0.5) * 70;
        this.rainDrops[i * 3 + 1] = Math.random() * 26;
        this.rainDrops[i * 3 + 2] = (Math.random() - 0.5) * 70;
      }
      this.rainFlashPending = true;
    }

    // gunfire effects: muzzle flash + impact flash spheres
    const flashMat = () => new THREE.MeshBasicMaterial({
      color: 0xffeeaa, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.impactFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(2.4, 1.3, 0.55).multiplyScalar(clamp(1 / (this.fx?.exposure || 1), 0.4, 1)), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.impactFlash.visible = false;
    this.scene.add(this.impactFlash);
    this.impactT = 0;
    this.shake = 0;

    // hit-flash timers (material lists are collected in the AI build loop)
    this.aiFlash = this.ais.map(() => 0);
    // AI combat state: everyone is armed and wants to win
    this.combat = this.ais.map((_, i) => ({
      cd: 6 + i * 0.8 + Math.random() * 3, aimT: 0, hideT: 0, target: null,
    }));
    this.playerImmunT = 0;
    this.blows = new RoadBlows(this, pmod); // what they hit each other with from the saddle

    this.input = new Input();
    this.input.attach();
    this.input.mouse.x = container.clientWidth / 2;
    this.input.mouse.y = container.clientHeight / 2;
    this.gunOut = false;
    this.shootCd = 0;
    this.tracers = [];
    this.drawT = 0;   // arm-reach animation / not-ready-yet window
    this.btMeter = 1; // bullet-time resource
    this.btActive = false;
    this.input.onRightClick = () => {
      if (this.paused || this.over) return;
      this.gunOut = !this.gunOut; this._btDrew = false; // your own hand on it: it stays as you left it
      if (this.gunOut) this.drawT = 0.35; // reaching for the holster
      this.audio.ensure();
      this.audio.beep(this.gunOut ? 700 : 500, 0.06);
    };
    this.input.onLeftClick = () => (this.gunOut ? this.tryShoot() : this.blows.press()); // the gun is put away: whatever else you have
    // bullet time needs the gun: draw it for the ride, and put it away after
    this.input.onMiddleClick = () => {
      if (this.gunOut || this.paused || this.raceT < 0 || this.over || this.player.crashed) return;
      if (this.btMeter < 1) return this.btDeny();
      this.input.onRightClick(); this._btDrew = true;
    };
    this.input.onWheel = (dir) => this.wheelGun(dir);
    this.audio = new GameAudio(this.bikeDef.style);
    this.audio.arm([this.weapon.id, ...this.cast.map((c) => (c.human ? weaponBase(c.gun) : c.gun) || 'pistol'), ...(this.launchers?.list?.length ? ['launcher'] : []), ...(!arena && !this.patrol?.calm ? ['hunter'] : [])]); // what will be fired today, yours first
    this._gesture = () => this.audio.ensure();
    window.addEventListener('keydown', this._gesture);
    window.addEventListener('pointerdown', this._gesture);
    this._keydown = (e) => {
      if (e.key === 'm' || e.key === 'M') this.audio.muted = !this.audio.muted;
      if ((e.key === 'c' || e.key === 'C') && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) this.nextView();
      if ((e.key === 'e' || e.key === 'E') && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) this.blows.press();
      // 1-5 swap between the guns you have with you mid-ride (Tyrian style). Each key cycles
      // its frame: relics first (some frames carry two), factory gun last.
      const wi = parseInt(e.key, 10);
      if (wi >= 1 && wi <= 5) {
        const baseId = Object.keys(WEAPONS)[wi - 1];
        const a = loadArsenal();
        const candidates = shelf(baseId).filter((u) => a.owned[u] && this.bag.includes(u)), out = !candidates.length && shelf(baseId).find((u) => a.owned[u]);
        const id = candidates.length
          ? candidates[(candidates.indexOf(this.weapon.id) + 1) % candidates.length]
          : null;
        if (id) this.takeGun(id); else if (out && !this.paused && !this.hud.finished) { this.hud.message = `${lentTo(loadRpg(), 'gun', out)} IS USING YOUR ${handGun(out).name}`; this.hud.messageT = 1.6; }
      }
    };
    window.addEventListener('keydown', this._keydown);

    this._resize = () => {
      const w = container.clientWidth, h = container.clientHeight;
      if (!w || !h) return;
      if (this.res !== 'auto') fitPixels(this.renderer, h, this.autoPr, this.res);
      dotScale.value = this.renderer.getPixelRatio() / this.autoPr;
      this.renderer.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.fx.resize(w, h);
      this.gdepth.resize(w, h);
    };
    window.addEventListener('resize', this._resize);

    this.paused = false;
    this.hud = {
      mode: 'countdown', countdown: 3, speedKmh: 0, gear: 1, rpm: 0,
      distKm: 0, remainKm: 0, totalKm: this.track.finishS / 1000,
      position: 1, racers: this.ais.length + 1,
      time: 0, lastLap: null, bestLap: null,
      message: '', messageT: 0, finished: false, results: null,
      lapTimes: [], airborne: false, wheelie: 0,
      gunOut: false, hitT: 0, mouseX: 0, mouseY: 0,
      weaponName: `${this.weapon.name} MK${this.weapon.lvl}`,
      mini: { player: [0, 0], ais: this.ais.map(() => [0, 0]) },
      aiColors: this.aiColors,
      field: this.cast.map(({ side, name, tag, stars, human }) => ({ side, name, tag, stars, human: human || null })), // by slot, for whoever has to name them
    };
    // minimap path, normalized to a 100x100 box (computed once for React)
    this.miniPath = this.computeMiniPath();

    this.foes = this.ais.filter((a) => !a.friend); // everybody a gun may pick for itself
    if (this.playerPM.autoGun) this.autoGun = new AutoGun(this, this.playerPM.autoGun, pmod); // the one that aims itself
    this.lost = new LostGuns(this); // and the five nobody makes any more
    this.crew = this.foes.length < this.ais.length || ['purge', 'duel', 'escort'].includes(contract?.type) ? new CrewRide(this, contract) : null;
    if (this.field?.mount > 0 || (this.net && this.cast.some((c) => c.mount))) this.rivalGuns = new RivalGuns(this, this.field.punch);
    this.timed = timed; this.pace = timed || best !== undefined ? new Pace(this.track.finishS, best) : null; // you against your own time (best.js): a leg of the map brings it along, a race has it under the name of its track
    this.local?.begin(this); this.harm = new Harm(this, life?.wounds, life?.crew); // where the hits show (wounds.js)
    this.haul = haul ? new haul.Ride(this, haul) : null; // one road of several: what you carry, and the clock (haulRide.js, which comes with it)
    this.initRace(); this.net?.begin(); this.fx.warm(this.scene, this.camera);

    this._acc = 0;
    this._last = performance.now();
    if (this.net) this.settle(); else this.renderer.setAnimationLoop(() => this.frame());
  }

  // Offline stage simulation: run the rider model alone over the stage at a
  // few levels of cornering commitment, to know the ideal A->B time on the
  // pack's machine and which commitment gives a wanted pace on this very road.
  calibrateSkills(bike) {
    const simLap = (skill) => {
      const a = new AIRider(this.track, bike, { skill, startS: 0 });
      a.progress = 0;
      a.speed = 15;
      const dt = 1 / 60;
      let t = 0;
      while (a.progress < this.track.finishS && t < 600) {
        a.step(dt, 0);
        t += dt;
      }
      return t;
    };
    const at = [1, 0.9, 0.8, 0.7, 0.6].map((k) => ({ k, t: simLap(k) })), ideal = (this.idealLap = at[0].t);
    return (ratio) => {
      const want = ideal * ratio;
      for (let n = 1; n < at.length; n++) {
        const a = at[n - 1], b = at[n];
        if (want <= b.t) return a.k + (b.k - a.k) * clamp((want - a.t) / Math.max(1e-3, b.t - a.t), 0, 1);
      }
      return at[at.length - 1].k;
    };
  }

  // where slot i stands before the lights (startGrid in crewRide.js); one past
  // the last rider is the player, at the very back of the foes
  gridSlot(i) { return this.starts[i]; }

  initRace() {
    const pSlot = this.gridSlot(this.grid.length); // back of the grid
    this.player.placeAt(pSlot.s, pSlot.lat);
    this.playerProgress = pSlot.s; if (this.timed) { this.pace.face(timeOn(this.timed)); this.hud.mark = null; } this.pace?.reset();
    this.prevS = this.player.info.s;
    this.raceT = -3.7; // countdown
    this.lastBeep = 4;
    this._lastGear = 1;
    this.revs = 0; this._revCut = 0;
    this.gunOut = false;
    this.playerRide?.reset(); this.autoGun?.reset(); this.rivalGuns?.reset(); this.lost.reset(); this.blows?.reset();
    this.shootCd = 0;
    this.hud.hitT = this.hud.mendT = 0;
    this.shake = 0;
    this.playerImmunT = 0;
    this.cookoffs.length = 0;
    this.air.clear();
    this.drawT = 0;
    this.btMeter = 1;
    this.btActive = false;
    this.statHits = 0;
    this.statBarrels = 0;
    this.ammo = this.ammoMax;
    this.armor = this.armorMax;
    this.armorRegenDelay = 0;
    this.flesh.reset();
    this.hud.hunt = this.huntOpts
      ? { ...this.huntOpts, down: false, failed: false } : null;
    // live objective readout for counter contracts (towers, birds, escort)
    const c = this.contractOpts;
    this.hud.objective = null;
    if (c) {
      if (c.type === 'launchers') {
        this.hud.objective = { kind: 'launchers', need: c.n, have: 0, label: 'DESTROY ROCKET TOWERS' };
      } else if (c.type === 'gunships') {
        this.hud.objective = { kind: 'gunships', need: c.n, have: 0, label: 'SHOOT DOWN GUNSHIPS' };
      } else if (c.type === 'vertibirds' || c.type === 'hunters' || c.type === 'drones' || c.type === 'kills') {
        this.hud.objective = { kind: c.type, need: c.n, have: 0, label: 'SHOOT THEM DOWN' };
      } else if (c.type === 'milkrun') {
        this.hud.objective = { kind: 'milkrun', need: c.pos, have: 99, label: c.claim ? 'WIN THE ROAD' : c.defend ? 'COME FIRST, YOU OR YOUR CREW' : `FINISH IN THE TOP ${c.pos}`, sweep: !!c.defend };
      } else if (c.type === 'delivery' && c.needHits) {
        // relic deliveries want the crate first AND blood on the road
        this.hud.objective = { kind: 'hits', need: c.needHits, have: 0, label: 'HIT RIVALS' };
      }
      if (this.hud.objective && c.top) this.hud.objective.top = c.top; // and a place as well
    }
    this.playerDowned = false; this.harm.clear();
    this.homeT = null; // package run: the clock when you came over the line
    this.fall = null; // over a cliff (playerFell)
    this.statKills = 0; this.statCrewKills = 0; // the second: by your crew. It fills a contract and adds nothing to the score
    this.statIntercepts = 0;
    this.statDrones = 0; this.perksWon = [];
    this.statBirds = 0;
    this.statHunters = 0;
    if (this.drones) { this.drones.relief = c?.type === 'drones'; this.drones.reset(); }
    for (const ai of this.ais || []) {
      ai.armor = ai.armorMax;
      ai.hp = ai.hpMax;
      ai.armorRegenDelay = 0;
      // nobody restarts still on fire / iced over from the previous race
      ai.burnT = 0;
      ai.burnDps = 0;
      ai.shockLock = 0;
      ai.slowT = 0;
    }
    if (this.barrels) {
      this.barrelChain.length = 0;
      for (const b of this.barrels) { b.alive = true; b.mesh.visible = true; }
    }
    this.statBikeHits = 0;
    this.statTankers = 0;
    this.statGunships = 0;
    this.statLaunchers = 0;
    this.hud.earned = null;
    this.hud.gunshipInfo = null;
    this.hud.launcherInfo = null;
    this.statGunners = 0;
    this.statArmour = 0;
    if (this.patrol) { // a contract on one kind of aircraft makes sure that kind turns up
      const squad = c && { vertibirds: this.birds, hunters: this.hunters, gunships: this.gunships }[c.type];
      this.patrol.want = squad ? { squad, done: () => !!this.hud.objective?.done } : null;
      this.patrol.resetAll();
    }
    if (this.launchers) this.launchers.resetAll();
    if (this.stamps) this.stamps.reset(); // wipe last race's scorch marks
    if (this.skids) this.skids.reset();
    if (this.mode === 'package') {
      this.pkg = { holder: null, s: 500, lateral: 0 }; // holder: 'player' | ai index
      this.hud.package = { carrier: null, last: 0, distM: 500, home: null }; this.hud.run = null;
      const sm = this.track.interpAt(500);
      this.pkgMesh.position.set(sm.x, sm.y + 1.0, sm.z);
      this.pkgMesh.visible = true; (this.watch ||= new Watch(this)).reset();
    }
    // knockout: last place eliminated every 15 s (first cut 20 s after GO)
    this.elimT = 20;
    this.elimOrder = [];
    for (const ai of this.ais || []) { ai.eliminated = ai.fell = false; ai.fall = null; ai.mineT = ai.crewT = -99; }
    for (const m of this.aiMeshes || []) { m.group.visible = true; m.rider.group.position.set(0, 0, 0); m.rider.group.rotation.set(0, 0, 0); }
    this.hud.knockout = this.mode === 'knockout'
      ? { nextIn: 20, remaining: this.ais.length + 1 }
      : null;
    if (this.tankers) this.tankers.resetAll();
    if (this.pieces) this.pieces.reset();
    if (this.playerTrail) {
      this.playerTrail.clear();
      for (const tr of this.aiTrails) tr.clear(); this.trails.send();
    }
    for (const ai of this.ais || []) { ai.stunTimer = 0; ai.aiming = false; ai.hitV = 0; ai.bumpT = undefined; ai.newRace(); }
    if (this.combat) {
      for (let i = 0; i < this.combat.length; i++) {
        this.combat[i] = { cd: 6 + i * 0.8 + Math.random() * 3, aimT: 0, hideT: 0, target: null };
        this.aiRides[i].reset();
      }
    }
    if (this.aiMatLists) {
      this.aiFlash = this.aiFlash.map(() => 0);
      for (const mats of this.aiMatLists) for (const m of mats) m.emissive.setRGB(0, 0, 0);
    }
    this.prevReset = false;
    this.hud.finished = false;
    this.hud.results = null;
    this.hud.lapTimes = [];
    this.hud.lastLap = null;
    this.hud.bestLap = null;
    this.hud.mode = 'countdown';
    this.hud.message = '';
    for (let i = 0; i < this.ais.length; i++) {
      const ai = this.ais[i];
      const slot = this.gridSlot(i);
      ai.s = slot.s;
      ai.progress = ai.s;
      ai.speed = 0;
      ai.airborne = false;
      ai.prevGy = null;
      ai.vy = 0;
      ai.lateral = slot.lat;
      ai.finishTime = null;
    }
    this.crew?.reset(); this.local?.reset(); this.haul?.start();
    this.snapCamera();
  }

  // A race with others starts for everybody at once, so nobody may say they are there
  // while their graphics card is still busy: its first look at a stage can take longer
  // than the countdown. Wait for it without holding up the page, draw a few whole
  // frames (in a window behind others too), and only then be there.
  async settle() {
    const R = this.renderer, gl = R.getContext(), t0 = performance.now(), nap = (ms) => new Promise((r) => setTimeout(r, ms)), late = () => performance.now() - t0 > 60000;
    while (!this.net.dead && !late() && R.info.programs.some((p) => !p.isReady())) await nap(30);
    this.settling = true;
    for (let i = 0; i < 4 && !this.net.dead; i++) {
      this.frame(); if (document.hidden) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); continue; } // back there a nap takes a whole second, and nobody minds if the page stands still
      const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      do await nap(8); while (f && !this.net.dead && !late() && gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED); if (f) gl.deleteSync(f);
    }
    this.settling = false; if (this.net.dead) return;
    this._last = performance.now(); R.setAnimationLoop(() => this.frame()); this.net.ready();
  }

  // your own pause: everything stands still and the camera goes round you (orbit.js)
  hold(on) { this.paused = on; if (on) this.orbit.start(); else this.orbit.end(); }

  restart() {
    this.orbit.end(); this.initRace();
    this.paused = false;
  }

  // Hold the frame rate, not the picture: when a machine cannot keep up, give up
  // detail and resolution in turn until it can. One-way within a race, so the
  // picture never pumps back and forth; the next race starts where this one got to.
  // What the player picked by hand is left alone.
  governResolution(ms) {
    if (this.net && (document.hidden || ms > 180)) return; // nobody was looking
    const racing = !this.paused && this.raceT > 0.5 && !this.hud.finished; this.gov.frame(ms, !racing);
    if (this.hud.finished && !this._learnt && this.raceT > 40) { this._learnt = true; if (this.autoDetail && !this.gov.fell) learn(lvl.id, true); }
  }

  stepDown(k) {
    const o = (this._up ||= { renderer: this.renderer, auto: this.autoDetail, res: this.res }); o.h = this.container.clientHeight || 1; const got = giveUp(o, k); if (!got) return false; this.gov.fell = true;
    if (got.level) this.setDetail(); if (got.less) { this.renderer.setPixelRatio(got.pr); this._resize(); }
    learn(this.autoDetail ? lvl.id : null, false, this.res === 'auto' ? Math.round(got.pr * o.h) : 0); return true;
  }

  // the parts of the picture that do not look at the detail setting by themselves in every frame
  setDetail() { this.world.setSun?.(); this.fx.setLens(lvl.lens); }

  // your own race is run, whether or not everybody else's is
  get over() { return this.hud.finished || this.isHome; }
  // over the line, while others still ride: with others on their own computers, or in the package run
  get isHome() { return !!this.net?.over || this.homeT != null; }
  // what your own gun and bike do to others (net/race.js)
  mine(fn) { return this.net ? this.net.mine(fn) : fn(); }
  // whom an aircraft has come for
  guide(v) { return this.net ? this.net.lead(v) : this.player; }

  frame() {
    const now = performance.now();
    let dt = Math.min((now - this._last) / 1000, 0.05);
    this.governResolution(now - this._last);
    this._last = now;
    if (this.paused) {
      this.audio.setEngine(0, 0, 1, 0);
      this.audio.setTyres(null);
      if (this.orbit.frame(dt)) this.round(dt); else this.fx.render(this.scene, this.camera, 0);
      return;
    }

    const rawInput = this.input.update(dt);
    rawInput.oneHanded = this.gunOut || this.blows.away(); // pistol drawn, or something to hit with = one hand on the bars
    this.shootCd = Math.max(0, this.shootCd - dt);
    this.drawT = Math.max(0, this.drawT - dt);
    const racing = this.raceT >= 0 && !this.hud.finished;

    // bullet time: hold SHIFT with the pistol out — the world slows and the
    // camera swings round so you can shoot at whoever's chasing you
    // It starts on a full meter and a fresh press only, then runs until the
    // button is let go or the meter is dry: a button held on an almost empty
    // meter would flip the view back and forth many times a second.
    // In a race with others time is everybody's: the view turns round just the
    // same, but nothing slows down, so nothing runs out either.
    const btHeld = this.input.has('Shift') || this.input.midHeld || this.input.touch.focus;
    const btCan = racing && this.gunOut && !this.player.crashed && !this.over, slows = !this.net;
    this._btNo = Math.max(0, (this._btNo || 0) - dt);
    if (!btHeld) this._btSpent = false;
    if (this.btActive) {
      if (!btHeld || !btCan || this.btMeter <= 0) { this.btActive = false; this._btSpent = btHeld; }
    } else if (btHeld && btCan && !this._btSpent) {
      if (this.btMeter >= 1) this.btActive = true;
      else { this._btSpent = true; this.btDeny(); }
    }
    if (this._btDrew && !this.btActive && this.gunOut) this.input.onRightClick(); // it only came out for this
    if (this.btActive && slows) this.btMeter = Math.max(0, this.btMeter - dt / (2.5 * this.focusMul));
    else if (this.btMeter < 1) {
      this.btMeter = Math.min(1, this.btMeter + (dt / 9) * this.focusMul);
      if (this.btMeter >= 1 && racing) this.audio.beep(620, 0.05); // ready again
    }
    const simDt = this.net ? this.net.pace(dt) : dt * (this.btActive ? 0.35 : 1);
    this.trailClock += simDt;
    // pre-race: no inputs at all; post-race: gentle brake (< 0.5 so the
    // reverse-crawl logic never kicks in)
    const inp = racing && !this.over
      ? rawInput
      : { throttle: 0, brake: this.over ? 0.45 : 0, steer: 0, rear: false, reset: false };

    // reset key (edge-triggered)
    if (rawInput.reset && !this.prevReset && racing && !this.over && !this.playerDowned) this.player.respawn();
    this.player.guard = this.over; // nobody rolls off a cliff behind the results
    this.prevReset = rawInput.reset;

    // slipstream: tucked in close behind a bike ahead (same lane-ish),
    // strength rises as the gap closes — feeds physics, audio and HUD
    let draft = 0;
    if (racing && !this.player.crashed) {
      const pS = this.player.info.s, pLat = this.player.info.lateral;
      for (const ai of this.ais) {
        if (ai.eliminated) continue;
        const ds = ai.s - pS;
        if (ds > 2 && ds < 16 && Math.abs(ai.lateral - pLat) < 1.5) {
          draft = Math.max(draft, 1 - (ds - 2) / 14);
        }
      }
    }
    draft = Math.min(1, draft * this.draftMul);
    this.player.draft = draft;
    // the rivals get the same tow, off each other and off the player
    const pi = this.player.info;
    for (const ai of this.ais) {
      let tow = 0;
      const near = ai.near; near.ahead = near.behind = near.side = near.truck = null;
      if (racing && !ai.eliminated) {
        const tuck = (s, lat, ally = false, v = 0, you = false) => {
          const ds = s - ai.s, far = Math.abs(ds);
          if (far < 45) {
            if (far <= 3.5) { if (Math.abs(lat - ai.lateral) < 4) near.side = { ds, lat, ally }; }
            else if (ds > 0) { if (!near.ahead || ds < near.ahead.ds) near.ahead = { ds, lat, ally, v }; }
            else if (!near.behind || far < near.behind.ds) near.behind = { ds: far, lat, ally, you };
          }
          if (ds > 2 && ds < 16 && Math.abs(lat - ai.lateral) < 1.5) tow = Math.max(tow, 1 - (ds - 2) / 14);
        };
        for (const o of this.ais) if (o !== ai && !o.eliminated) tuck(o.s, o.lateral, ai.friend && o.friend, o.speed, !!o.human);
        if (!this.player.crashed) tuck(pi.s, pi.lateral, ai.friend, this.player.speed, true);
        for (const v of this.tankers.list) {
          const ds = v.s - ai.s;
          if (ds > -6 && ds < 110 && v.mesh && v.mesh.visible && (!near.truck || ds < near.truck.ds)) near.truck = { ds, lat: v.lateral, v: v.speed };
        }
        const wreck = this.pieces.block(ai);
        if (wreck && (!near.truck || wreck.ds < near.truck.ds + 20)) near.truck = wreck;
        const pier = fork(this.track, ai, this.tankers.list); if (pier) near.truck = pier; // the middle of a tunnel's mouth
      }
      ai.draft = Math.min(1, tow * (this.field?.drive.tow ?? 1));
    }
    this.hud.draft = draft;

    if (this.net) this._acc = this.net.owed; else this._acc += simDt;
    let steps = 0; const most = this.net ? 400 : 10;
    while (this._acc >= PHYS_DT && steps < most) {
      this.raceT += PHYS_DT;
      this.player.step(inp, PHYS_DT);
      this.touchWall(this.player.info.wall, PHYS_DT);
      if (this.player.fell && !this.playerDowned) this.playerFell();
      if (this.raceT >= 0) {
        for (const ai of this.ais) {
          if (ai.fall) this.stepFall(ai.fall, PHYS_DT);
          else if (ai.remote) continue; // where they are is said by somebody else
          else if (ai.eliminated) { this.pullOver(ai); bump(this.track, ai, PHYS_DT); }
          else { ai.step(PHYS_DT, this.raceT); if (ai.fell) this.rivalFell(ai); else bump(this.track, ai, PHYS_DT); }
        }
      }
      this.trackProgress();
      this._acc -= PHYS_DT;
      steps++;
    }
    this.net?.move();

    // incendiary victims trail embers while the burn ticks
    for (const ai of this.ais) {
      if (ai.eliminated || !(ai.burnT > 0)) continue;
      if (Math.random() < simDt * 9) {
        const p = ai.pose();
        this.sparks.burst(new THREE.Vector3(p.x, p.y + 0.7, p.z), 4, 3.5);
      }
    }

    // knockout clock
    if (racing && this.mode === 'knockout' && this.raceT > 0) {
      this.elimT -= simDt;
      if (this.elimT <= 0 && !this.hud.finished) {
        this.doElimination();
        this.elimT = 15;
      }
    }

    // barrel chain fuses + riding into one
    for (let i = this.barrelChain.length - 1; i >= 0; i--) {
      const q = this.barrelChain[i];
      q.t -= simDt;
      if (q.t <= 0) { this.barrelChain.splice(i, 1); this.explodeBarrel(q.b, q.mine, q.by); }
    }
    if (racing && !this.player.crashed) {
      for (const b of this.barrels) {
        if (b.alive && Math.abs(this.player.x - b.x) < 1.4
          && Math.abs(this.player.z - b.z) < 1.4) {
          this.explodeBarrel(b);
          if (this.armor >= 1) {
            this.damagePlayer(45, 1.4);
            this.player.speed *= 0.5;
          } else {
            this.player.crash();
          }
          break;
        }
      }
    }
    if (this.input.fireHeld && this.gunOut) this.tryShoot(); this.net?.aim();
    // generator + shield regeneration
    this.ammo = Math.min(this.ammoMax, this.ammo + this.ammoRegen * simDt);
    this.dryT = Math.max(0, this.dryT - dt);
    if (this.playerDowned) this.armorRegenDelay = 1; // nothing mends on the dead
    if (this.armorRegenDelay > 0) this.armorRegenDelay -= simDt;
    else this.armor = Math.min(this.armorMax, this.armor + 3 * this.mendMul * simDt);
    this.flesh.tick(simDt);
    this.hud.ammo = this.ammo;
    this.hud.ammoMax = this.ammoMax;
    // reticle readiness ring: how close the NEXT shot is, and which gate
    // is holding it (generator charge vs weapon cycle)
    {
      const ammoFrac = Math.min(1, this.ammo / this.weapon.cost);
      const cdFrac = this.gunCd > 0 ? 1 - Math.max(0, this.shootCd) / this.gunCd : 1;
      this.hud.shotFrac = Math.min(ammoFrac, cdFrac);
      this.hud.chargeGated = ammoFrac < 1 && ammoFrac <= cdFrac;
      this.hud.gunFrac = this.gunCd >= 0.6 ? this.hud.shotFrac : ammoFrac; // for the bar: the blink between two quick shots is not worth telling
    }
    this.hud.armor = this.armor;
    this.hud.armorMax = this.armorMax;
    this.hud.hp = this.hp;
    this.hud.hpMax = this.hpMax;
    {
      const h = this.hud.hunt;
      if (h && !h.down && !h.failed && this.ais[h.idx]?.finishTime != null) {
        h.failed = true;
        this.flash('CONTRACT FAILED, THE TARGET HAS FINISHED');
        this.audio.beep(180, 0.4);
      }
      const o = this.hud.objective;
      if (o) {
        const wasDone = o.done;
        if (o.kind === 'launchers') o.have = this.statLaunchers;
        else if (o.kind === 'gunships') o.have = this.statGunships;
        else if (o.kind === 'vertibirds') o.have = this.statBirds;
        else if (o.kind === 'hunters') o.have = this.statHunters;
        else if (o.kind === 'drones') o.have = this.statDrones;
        else if (o.kind === 'kills') o.have = this.statKills + this.statCrewKills;
        else if (o.kind === 'hits') o.have = this.statHits;
        else if (o.kind === 'milkrun') { // a bonus for whoever wins it with none of them left
          o.have = this.hud.position; if (o.sweep) { let n = 0; for (const a of this.ais) if (a.side === 'foe' && !a.eliminated) n = a.finishTime === null ? n + 1 : NaN; if (n === 0 && o.foesLeft) { this.flash('ALL OF THEM ARE OUT, NOW COME FIRST'); this.audio.beep(980, 0.3); } o.foesLeft = Number.isNaN(n) ? null : n; }
        }
        o.done = o.kind === 'milkrun' ? o.have <= o.need : o.have >= o.need;
        if (o.done && o.kind === 'drones') this.drones.relief = false;
        if (o.done && !wasDone && o.kind !== 'milkrun') {
          // 'hits' is only half a relic delivery: the package still has to get there
          this.flash(o.kind === 'hits' ? 'ENOUGH HITS, NOW BRING THE PACKAGE IN' : o.top ? `DONE, NOW FINISH IN THE TOP ${o.top}` : 'CONTRACT DONE');
          this.audio.beep(980, 0.3);
        }
      }
      // the mark rides with a price over their head: a bobbing red pin,
      // visible through the pack, plus a live gap readout for the banner
      if (h) {
        const t = this.ais[h.idx];
        if (!h.down && !h.failed && t && !t.eliminated) {
          this.ensureHuntMarker();
          const p = t.pose();
          this.huntMarker.visible = true;
          this.huntMarker.position.set(
            p.x, p.y + 2.5 + Math.sin(this.raceT * 3) * 0.18, p.z);
          h.dist = Math.round(t.s - this.player.info.s);
          // grow with distance so the mark stays readable across the field
          const mScale = Math.min(4.5, 1.3 + Math.abs(h.dist) * 0.012);
          this.huntMarker.scale.set(mScale, mScale, 1);
        } else if (this.huntMarker) {
          this.huntMarker.visible = false;
        }
      }
    }
    // crosshair intel: who am I pointing at, and what's left of them
    this.hud.targetInfo = null; this.hud.onTarget = null; this.hud.onFriend = false;
    if (this.gunOut) {
      const { origin, dir } = this.aimRay(), aim = this.pickTarget(origin, dir, this.weapon.range || 160);
      this.hud.onTarget = aim.bestZone; this.hud.onFriend = !!aim.best?.friend;
      let bt = 220, tgt = null;
      const tv = new THREE.Vector3();
      for (const ai of this.ais) {
        if (ai.eliminated) continue;
        const p = ai.pose();
        tv.set(p.x - origin.x, p.y + 0.8 - origin.y, p.z - origin.z);
        const t = tv.dot(dir);
        if (t < 3 || t > bt) continue;
        const closest = Math.sqrt(Math.max(0, tv.lengthSq() - t * t));
        if (closest < 1.8) { bt = t; tgt = ai; }
      }
      if (aim.best?.friend || aim.bestZone === 'rider') tgt = aim.best; // the sight and the name must not disagree about this one
      if (tgt) {
        this.hud.targetInfo = {
          name: tgt.name || 'RIDER',
          armor: tgt.armor, armorMax: tgt.armorMax,
          hp: tgt.hp, hpMax: tgt.hpMax, rides: tgt.bikeName || null, side: tgt.side, chance: tgt.friend ? null : this.oddsOn(aim, this.weapon),
        };
      }
    }
    this.updateTankers(simDt, racing);
    this.mine(() => this.autoGun?.update(simDt, racing && !this.isHome && !this.haul?.o.quiet)); this.rivalGuns?.update(simDt, racing); this.mine(() => this.lost.update(simDt, racing));
    this.crew?.update(simDt, racing); if (racing) this.local?.update(simDt); this.haul?.tick(simDt, racing);
    if (this.mode === 'package') this.updatePackage(simDt, racing);
    this.pushApart(simDt);
    this.updateVisuals(simDt);
    if (racing && this.raceT > 2) this.updateCombat(simDt);
    this.blows.update(simDt, racing);
    this.net?.speak(); if (this.net && document.hidden && !this.settling) return; // nobody is looking, but the race goes on
    const seenS = (this.net || this.watch)?.at ?? this.player.info.s, wsm = this.track.sampleAt(seenS);
    this.world.headlight(this.player.x, this.player.y, this.player.z, this.player.heading);
    this.world.update(this.camera.position, wsm, simDt, seenS);
    this.updateRevs(simDt);
    this.updateHud(dt);
    this.updateAudio();
    this.boomFx.update(simDt);
    this.storm.update(simDt); // bullet time slows the ember storm too
    if (this.rainField) {
      const rc = (this._rainCol ||= this.scene.fog.color.clone().multiplyScalar(1.5));
      if (this.rainFlashPending && racing) {
        this.rainFlashPending = false;
        this.flash('RAIN, THE ROAD IS SLIPPERY');
      }
      const { x: cx, y: cy, z: cz } = this.eye.focus;
      const wind = 3.5;
      for (let i = 0; i < 650; i++) {
        let dy = this.rainDrops[i * 3 + 1] - 26 * dt;
        let dx = this.rainDrops[i * 3] + wind * dt;
        if (dy < -6) { dy += 30; dx = (Math.random() - 0.5) * 70; }
        if (dx > 35) dx -= 70;
        this.rainDrops[i * 3] = dx;
        this.rainDrops[i * 3 + 1] = dy;
        const dz = this.rainDrops[i * 3 + 2];
        const x = cx + dx, y = cy + dy, z = cz + dz;
        this.rainField.set(i, x - 0.14, y + 1.3, z, x, y, z, rc.r, rc.g, rc.b, 0.016);
      }
      this.rainField.commit();
    }
    this.swarm?.update(simDt);
    this.updateCookoffs(simDt);
    this.wreckage.update(simDt, this.smoke, this.storm);
    this.air.update(simDt, this.player.y);
    this.smoke.update(simDt, this.camera);
    this.draw(dt);
  }

  // the same moment from another side: who is near enough for the real thing is a new question then
  round(dt) {
    const c = this.camera.position; for (const { group, double } of this.aiMeshes) if (group.visible) double.show(double.pick(group.position.distanceTo(c), lvl.px));
    { const D = this.playerPM.double; D.show(this.ragdoll ? 0 : Math.min(1, doubleFor(this.playerMesh.position.distanceTo(c), lvl.px, D.level))); }
    this.smoke.update(0, this.camera); this.dust.update(0); this.draw(0, dt);
  }

  draw(dt, see = dt) {
    this.view();
    this.livery.use(); this.gdepth.render(this.scene, this.camera, !lvl.soft); // fresh ground depth for soft particles
    this.scene.matrixWorldAutoUpdate = !lvl.soft; // after that pass nothing has moved
    this.fx.render(this.scene, this.camera, dt, see);
    this.scene.matrixWorldAutoUpdate = true;
  }

  // what of the world is worth sending, from where the camera ended up
  view() {
    lens.set(this.camera, this.renderer.domElement.height); for (const m of this.aiMeshes) m.double.sync(!!m.loose); this.playerPM.double.dark = lvl.rank > 2 ? 1 : 2; this.playerPM.double.awake = true; this.playerPM.double.sync(!!this.ragdoll);
    this.world.view?.(this.camera, this.eye.focus);
  }

  // every explosion on the ground goes through here: the burning volume and its
  // light (blast.js), the ripple on the lens, wreckage, embers, rolling dust.
  // Big ones cook off again as whatever was left inside goes up.
  boom(p, scale = 1, secondary = false) {
    const q = this.track.nearest(p.x, p.z, this.player.info.hint);
    const groundY = q.sample ? q.sample.y : p.y - 1;
    this.boomScale = scale;
    this.boomFx.spawn(p, scale, false, groundY, secondary);
    this.fx.rippleAt(p, this.camera, Math.min(1.4, scale));
    this.storm.blast(p, scale * (secondary ? 0.6 : 1));
    this.swarm?.blast(p, scale);
    if (secondary) return;
    this.harm.boom(p); this.air.hit(p, scale);
    this.wreckage.blast(p, groundY, scale);
    // burn a permanent scorch into the ground beneath the blast
    this.stamps.stamp(p.x, groundY, p.z, (2.4 + scale * 2.6) * (0.85 + Math.random() * 0.3));
    // the pressure wave strips the road: a fast low skirt of dust, then a slow one
    const at = { x: p.x, y: groundY + 0.2, z: p.z };
    this.smoke.haze(at, Math.round(14 * scale), scale, 2.6);
    this.smoke.haze(at, Math.round(7 * scale), scale);
    if (scale >= 1.05) {
      const n = scale > 1.4 ? 3 : 1;
      for (let i = 0, t = 0; i < n; i++) {
        t += 0.2 + Math.random() * 0.38;
        const a = Math.random() * 6.283, r = (1 + Math.random() * 2) * scale;
        this.cookoffs.push({ t, scale: scale * (0.36 + Math.random() * 0.2), p: { x: p.x + Math.cos(a) * r, y: groundY + 0.9 + Math.random() * 1.6 * scale, z: p.z + Math.sin(a) * r } });
      }
    }
  }

  updateCookoffs(dt) {
    for (let i = this.cookoffs.length - 1; i >= 0; i--) {
      const c = this.cookoffs[i];
      if ((c.t -= dt) > 0) continue;
      this.cookoffs.splice(i, 1);
      this.boom(c.p, c.scale, true);
      this.audio.explosion(c.p, c.scale, 'cookoff');
      const d = Math.hypot(this.player.x - c.p.x, this.player.z - c.p.z);
      this.shake = Math.max(this.shake, clamp(0.5 - d / 80, 0, 0.45));
    }
  }

  // Whoever carried it is wrecked or went over the edge. It is torn loose and
  // comes down on the road ahead, in the lane that is open, for anybody to take.
  loosePackage(pkg) {
    const a = this.ais[pkg.holder], t = this.track, s = Math.min(a.s + clamp(pkg.v * 1.5, 12, 75), t.finishS - 12);
    const room = Math.min(t.halfWidth, t.interpAt(s).wallD || t.halfWidth) - 2;
    pkg.fly = { t: 0, s: a.s, lat: a.lateral, up: a.pose().y + 1.0 - t.heightAt(a.s) };
    pkg.holder = null; pkg.s = s;
    pkg.lateral = this.pieces.lane(s) ?? clamp(a.lateral * 0.5, -room, room);
    this.flash(`${a.name} LOST THE PACKAGE${this.isHome ? '' : ', PICK IT UP!'}`);
    this.audio.beep(760, 0.2);
  }

  // everybody the way package.js wants them, you first and then slot by slot
  runners() {
    const all = (this.pkg.all ||= [{ own: false }, ...this.ais.map((a) => ({ own: !!a.friend }))]), me = all[0];
    me.s = this.playerProgress; me.home = this.homeT; me.out = this.playerDowned && this.homeT === null;
    for (let i = 0; i < this.ais.length; i++) { const a = this.ais[i], r = all[i + 1]; r.s = a.progress; r.home = a.finishTime; r.out = !!a.eliminated && a.finishTime === null; }
    return all;
  }
  has(all) { const h = this.pkg.holder; return h === null ? null : all[h === 'player' ? 0 : h + 1]; }

  // Over the line in the package run. With the package that settles it, one way
  // or the other. Without it you are home, and see what becomes of it.
  getHome() {
    if (this.homeT !== null || this.playerDowned || this.hud.finished) return;
    this.homeT = this.raceT; this.gunOut = false;
    const all = this.runners(); if (settled(all, this.has(all), all[0], this.pkg.s)) this.finishRace(); else this.audio.beep(880, 0.4);
  }

  // capture-the-package: free crate waits (and bobs); first touch grabs it;
  // a stunned or crashed carrier can be robbed, a wrecked one loses it.
  // Whoever is over the line has no more to do with it
  updatePackage(dt, racing) {
    const pkg = this.pkg;
    if (!pkg || this.hud.finished) return;
    this.pkgClock = (this.pkgClock || 0) + dt;
    if (pkg.holder !== null && pkg.holder !== 'player') {
      const a = this.ais[pkg.holder];
      if (a.eliminated && a.finishTime === null) this.loosePackage(pkg);
      else pkg.v = Math.max(a.speed, (pkg.v || 0) - 12 * dt); // their pace before the blast stopped them
    }
    const all = this.runners(), end = this.track.finishS;
    if (!this.playerDowned && settled(all, this.has(all), all[0], this.pkg.s)) { this.finishRace(); return; } // over a cliff: let them fall first
    const carrierPose = () => pkg.holder === 'player'
      ? { x: this.player.x, y: this.player.y, z: this.player.z, s: this.player.info.s }
      : (() => { const a = this.ais[pkg.holder]; const p = a.pose(); return { x: p.x, y: p.y, z: p.z, s: a.s }; })();

    if (pkg.holder === null) {
      // idle crate: bob, spin, beam pulsing
      const open = this.pieces.lane(pkg.s); // something big came down here: out from under it
      if (open !== null) pkg.lateral += clamp(open - pkg.lateral, -6 * dt, 6 * dt);
      let s = pkg.s, lat = pkg.lateral, up = 1.0 + Math.sin(this.pkgClock * 2.2) * 0.25;
      const f = pkg.fly;
      if (f) { // thrown: an arc, a knock on the road, one bounce
        f.t += dt; const k = Math.min(1, f.t / 1.1), b = (f.t - 1.1) / 0.5;
        s = f.s + (s - f.s) * k; lat = f.lat + (lat - f.lat) * k;
        up = k < 1 ? f.up + (0.4 - f.up) * k + 9.6 * k * (1 - k) : 0.4 + (up - 0.4) * Math.min(1, b) + 0.8 * Math.max(0, Math.sin(Math.PI * Math.min(1, b)));
        if (k === 1 && !f.down) {
          f.down = true; const q = this.track.interpAt(s), at = { x: q.x + q.nx * lat, y: q.y + 0.2, z: q.z + q.nz * lat };
          this.sparks.burst(at, 18, 6); this.audio.hit('bike', 0.5 * clamp(1 - Math.hypot(at.x - this.player.x, at.z - this.player.z) / 150, 0, 1));
        }
        this.pkgMesh.rotation.y += dt * (k < 1 ? 9 : 3); if (b >= 1) pkg.fly = null;
      }
      const sm = this.track.interpAt(s);
      const x = sm.x + sm.nx * lat, z = sm.z + sm.nz * lat;
      this.pkgMesh.position.set(x, sm.y + up, z);
      this.pkgMesh.rotation.set(0, this.pkgMesh.rotation.y + dt * 1.2, 0); this.pkgBeam.visible = true; this.pkgBeam.quaternion.identity(); this.pkgBeam.position.set(0, 30, 0);
      this.pkgBeam.material.opacity = 0.12 + 0.07 * Math.sin(this.pkgClock * 3);
      if (!racing) return;
      // pickups: player first (ties go to the human), then AIs
      const P = this.player;
      if (!P.crashed && P.stunTimer <= 0 && !this.isHome &&
          Math.hypot(P.x - x, P.z - z) < 2.6) {
        pkg.holder = 'player'; pkg.fly = null;
        this.flash('YOU HAVE THE PACKAGE, BRING IT IN');
        this.audio.beep(980, 0.2);
      } else {
        for (let i = 0; i < this.ais.length; i++) {
          const a = this.ais[i];
          if (a.eliminated || a.stunTimer > 0 || a.friend || a.finishTime !== null) continue; // yours leave the crate to you
          const pp = a.pose();
          if (Math.hypot(pp.x - x, pp.z - z) < 2.6) {
            pkg.holder = i; pkg.v = 0; pkg.fly = null;
            this.flash(`${this.ais[i].name} HAS THE PACKAGE!`);
            this.audio.beep(620, 0.15);
            break;
          }
        }
      }
    } else {
      // carried: strapped to the tail, leaning with the bike; the beam marks a
      // rival who has it, but never stands in your own view, nor over whoever you are watching
      const cp = carrierPose(), bike = pkg.holder === 'player' ? this.playerMesh : this.aiMeshes[pkg.holder].group;
      this.pkgMesh.quaternion.copy(bike.quaternion);
      this.pkgMesh.position.set(0, 1.0, -0.72).applyQuaternion(bike.quaternion); this.pkgMesh.position.x += cp.x; this.pkgMesh.position.y += cp.y; this.pkgMesh.position.z += cp.z;
      this.pkgBeam.visible = pkg.holder !== 'player' && !this.watch.who;
      this.pkgBeam.quaternion.copy(bike.quaternion).invert(); // the crate leans, the beam stands
      this.pkgBeam.position.set(0, 30, 0).applyQuaternion(this.pkgBeam.quaternion);
      this.pkgBeam.material.opacity = 0.14;
      // a stunned (or downed) carrier KEEPS the package — but it's loose in
      // their hands: any rider close enough can snatch it away
      const vulnerable = pkg.holder === 'player'
        ? (this.player.crashed || this.player.stunTimer > 0)
        : (this.ais[pkg.holder].stunTimer > 0);
      if (vulnerable) {
        const SNATCH = 3.2;
        let thief = null;
        if (pkg.holder !== 'player' && !this.isHome && !this.player.crashed && this.player.stunTimer <= 0 &&
            Math.hypot(this.player.x - cp.x, this.player.z - cp.z) < SNATCH) {
          thief = 'player';
        } else {
          for (let i = 0; i < this.ais.length; i++) {
            if (i === pkg.holder) continue;
            const a = this.ais[i];
            if (a.eliminated || a.stunTimer > 0 || a.friend || a.finishTime !== null) continue;
            const pp = a.pose();
            if (Math.hypot(pp.x - cp.x, pp.z - cp.z) < SNATCH) { thief = i; break; }
          }
        }
        if (thief !== null) {
          pkg.holder = thief; pkg.v = 0;
          if (thief === 'player') {
            this.flash('YOU TOOK THE PACKAGE, BRING IT IN');
            this.audio.beep(980, 0.2);
          } else {
            this.flash(`${this.ais[thief].name} TOOK THE PACKAGE FROM YOU!`);
            this.audio.beep(420, 0.2);
          }
        }
      }
    }
    // HUD: who has it / how far ahead it lies
    const carrier = pkg.holder === null ? null
      : pkg.holder === 'player' ? 'YOU' : this.ais[pkg.holder].name;
    const refS = pkg.holder === null ? pkg.s : carrierPose().s, who = this.has(all), last = who ? warn(all, who, end) : warn(all, all[0], end) === 3 ? 3 : 0;
    for (let i = 0; i < this.ais.length; i++) this.ais[i].late = i === pkg.holder && last > 0; // a rival who has it and is last knows what that is worth
    this.hud.package = {
      carrier,
      last, // what being last means for it right now: warn in package.js
      distM: Math.round(refS - this.player.info.s), // below zero: it is behind you
      home: this.homeT === null ? null : { place: over(all, all[0]), left: Math.max(0, Math.round(end - refS)) }, // you are over the line, and it still has to come
    };
  }

  // what the results say about a rider: name, whose they are and their number in
  // rivals.js. On a leg and in the package run, whoever got through the gate has got
  // through, whatever happens to them after it: a contract on them has failed by then.
  rowOf(ai) { return { name: ai.name, isPlayer: false, side: ai.side, id: ai.id, i: ai.i, out: ai.eliminated && !((this.leg || this.pkg) && ai.finishTime !== null) }; }

  trackProgress() {
    // down but not stopped: rider or machine, whichever slides over the line first, takes them over it
    const w = this.wreck, s = w && !this.fall && !this.playerDowned && w.s >= this.track.finishS ? w.s : this.player.info.s;
    // A->B stage: standings run on the furthest point reached down the road
    this.playerProgress = Math.max(this.playerProgress, s); if (this.raceT > 0 && this.homeT === null) this.pace?.at(this.playerProgress, this.raceT);
    this.prevS = s;
    if (s >= this.track.finishS) { if (this.mode === 'package') this.getHome(); else this.finishRace(); }
  }

  // eliminated riders coast to the barrier and park (the foot-down pose
  // comes free from the low-speed animation)
  pullOver(ai) {
    ai.speed = Math.max(0, ai.speed - 10 * PHYS_DT);
    const sm = this.track.interpAt(ai.s);
    const lim = ((sm.wallD || this.track.wallDist) - 1.6) * (ai.lateral >= 0 ? 1 : -1);
    // steer for the shoulder: sideways only as fast as the bike still rolls
    const vl = clamp((lim - ai.lateral) * 0.8, -1, 1) * Math.min(3, ai.speed * 0.22);
    ai.latVel += clamp(vl - (ai.latVel || 0), -5 * PHYS_DT, 5 * PHYS_DT);
    ai.lateral += ai.latVel * PHYS_DT;
    const dp = ai.speed * PHYS_DT;
    ai.s = Math.min(ai.s + dp, this.track.length - 4);
    ai.progress += dp;
    ai.lean *= 0.97;
    if (ai.speed < 0.3) ai.latVel *= 0.95; // don't freeze a stale heading offset
    ai.yawRate = 0;
    ai.airborne = false; // parked riders sit on the ground
    ai.stunTimer = 0;
    ai.aiming = false;
  }

  doElimination() {
    const actives = this.ais.filter((a) => !a.eliminated);
    let lastAi = null, lastP = this.playerProgress;
    for (const ai of actives) {
      if (ai.progress < lastP) { lastP = ai.progress; lastAi = ai; }
    }
    if (lastAi) {
      lastAi.eliminated = true;
      this.elimOrder.push(lastAi);
      this.flash(`${lastAi.name} OUT!`);
      this.audio.beep(300, 0.25);
      if (this.ais.every((a) => a.eliminated)) this.knockoutOver(true);
    } else {
      this.knockoutOver(false); // the player was last
    }
  }

  knockoutOver(won) {
    if (this.hud.finished) return;
    this.hud.finished = true;
    this.hud.mode = 'finished';
    const actives = this.ais
      .filter((a) => !a.eliminated)
      .sort((a, b) => b.progress - a.progress);
    const entries = won
      ? [{ name: 'YOU', isPlayer: true }]
      : [...actives.map((a) => this.rowOf(a)),
         { name: 'YOU', isPlayer: true }];
    for (const ai of [...this.elimOrder].reverse()) {
      entries.push(this.rowOf(ai));
    }
    this.hud.results = entries.map((e, i) => ({
      pos: i + 1, name: e.name, side: e.side, id: e.id, i: e.i, out: !!e.out, isPlayer: !!e.isPlayer, time: '—',
    }));
    this.awardEarnings(won ? 1 : actives.length + 1);
    this.audio.beep(won ? 880 : 300, 0.4);
  }

  awardEarnings(pos) {
    this.field?.raceDone();
    const n = { hits: this.statHits, bikeHits: this.statBikeHits, tankers: this.statTankers, armour: this.statArmour, gunners: this.statGunners, gunships: this.statGunships, launchers: this.statLaunchers, barrels: this.statBarrels, kills: this.statKills, intercepts: this.statIntercepts, drones: this.statDrones };
    const earned = Object.keys(PAY).reduce((a, k) => a + PAY[k] * n[k], racePayout(pos));
    const xp = this.leg ? null : gainXp(earned * SCORE_XP); // the score. The wasteland counts experience in its own way, once you are back on the map (applyLegResult)
    this.hud.earned = {
      total: earned,
      purse: racePayout(pos),
      hits: this.statHits,
      bikeHits: this.statBikeHits,
      tankers: this.statTankers,
      armour: this.statArmour,
      gunners: this.statGunners,
      gunships: this.statGunships,
      launchers: this.statLaunchers,
      barrels: this.statBarrels,
      kills: this.statKills,
      crewKills: this.statCrewKills,
      intercepts: this.statIntercepts,
      drones: this.statDrones,
      vertibirds: this.statBirds,
      hunters: this.statHunters,
      friendly: this.crew?.friendly || {}, // what you did to your own: id -> { hits, wrecked }
      life: this.flesh.out(), haul: this.haul?.out(), // what is left of you, for whoever keeps it. haul: and of what you carry
      xp, // { xp, gain, was, level }, or null on a leg
      tally: loadTally(), perks: this.perksWon,
    };
  }

  finishRace() {
    if (this.hud.finished) return; if (this.net) { this.net.home(); return; } // the others are still riding
    this.hud.finished = true;
    this.hud.mode = 'finished';
    // a dead rider has not finished: they rank behind everyone still riding
    const out = this.playerDowned && this.homeT === null, playerTime = out ? null : this.pkg ? this.homeT : this.raceT; // the package run can be over while you are still on the road
    const mine = { name: 'YOU', isPlayer: true, progress: this.playerProgress, time: playerTime, out, at: this.outAt };
    const theirs = this.ais.map((ai) => { const row = this.rowOf(ai); return { ...row, progress: ai.progress, time: row.out ? null : ai.finishTime, at: ai.outAt }; });
    let entries = [mine, ...theirs];
    entries.sort((a, b) => {
      if (a.time !== null && b.time !== null) return a.time - b.time;
      if (a.time !== null) return -1;
      if (b.time !== null) return 1;
      return !!a.out - !!b.out || b.progress - a.progress;
    });
    // the package run: whoever brought it in comes first, and if nobody did, it goes by the line (package.js)
    let run = null;
    if (this.pkg) {
      const all = this.runners(), end = settled(all, this.has(all), all[0], this.pkg.s) || { how: 'none', by: null }, row = [mine, ...theirs], by = all.indexOf(end.by);
      entries = places(all, end).map((r) => row[all.indexOf(r)]); if (end.how === 'in') row[by].cargo = true;
      run = this.hud.run = { how: end.how, mine: by === 0, who: by > 0 ? this.ais[by - 1].name : null, place: end.how === 'in' ? over(all, end.by) : null, own: by === 0 && all.some((r) => r.own && !r.out && (r.home === null || r.home > this.homeT)) }; // own: somebody of yours came in behind you
    }
    this.hud.results = entries.map((e, i) => ({
      pos: i + 1, name: e.name, side: e.side, id: e.id, i: e.i, isPlayer: e.isPlayer, out: !!e.out, at: e.out ? e.at : null, // when they were wrecked: a season sends the first one home
      time: e.out ? 'OUT' : e.time !== null ? formatTime(e.time) : '—', ...(run && { cargo: !!e.cargo }), // cargo: brought the package in, and it counted
    }));
    // the score: the place, and everything on the way
    const me = this.hud.results.find((r) => r.isPlayer);
    this.awardEarnings(me.pos); if (this.pace && playerTime !== null) { this.hud.earned.ride = this.pace.done(playerTime, this.bikeDef.id); if (this.timed) this.hud.mark = keepTime(this.timed, this.hud.earned.ride); } // of a leg, rpg.js keeps it if it is the best
    this.audio.beep(run?.how === 'in' && !run.mine ? 300 : 880, 0.4);
  }

  // red skull pin floating over the assassination target — a sprite, so it
  // always faces the camera; depthTest off so the mark reads through the pack
  ensureHuntMarker() {
    if (this.huntMarker) return;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 96;
    const g = cv.getContext('2d');
    g.fillStyle = '#d42a1e';
    g.beginPath(); g.arc(48, 36, 26, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(48, 90); g.lineTo(32, 56); g.lineTo(64, 56);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(20,0,0,0.5)';
    g.lineWidth = 4;
    g.beginPath(); g.arc(48, 36, 26, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fff';
    g.font = 'bold 36px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('\u2620', 48, 38);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex, transparent: true, depthTest: false });
    this.huntMarker = new THREE.Sprite(mat);
    this.huntMarker.scale.set(1.5, 1.5, 1);
    this.huntMarker.renderOrder = 40;
    this.huntMarker.visible = false;
    this.scene.add(this.huntMarker);
  }

  // ray from the camera through the mouse — matches the on-screen reticle
  aimRay() {
    const w = this.container.clientWidth || 1, h = this.container.clientHeight || 1;
    const v = new THREE.Vector3(
      (this.input.mouse.x / w) * 2 - 1,
      -(this.input.mouse.y / h) * 2 + 1,
      0.5);
    v.unproject(this.camera);
    const dir = v.sub(this.camera.position).normalize();
    return this.eye.above ? this.eye.aim(this.camera.position, dir) : { origin: this.camera.position, dir };
  }

  // every weapon hit on the player lands here: armour soaks it into a
  // brief wobble; with the plate beaten flat you take the full stun
  damagePlayer(dmg, stunDur) {
    if (this.isHome) return true; // nobody can take that away again
    this.armorRegenDelay = this.mendWait / this.mendMul;
    if (this.armor >= 1) {
      const spill = dmg - this.armor; // overflow once the plate cracks
      this.armor = Math.max(0, this.armor - dmg);
      if (spill <= 0) {
        this.player.stun(stunDur * 0.35);
        if (stunDur > 0) this.audio.say('hurt', this.myVoice); // the plate held, the punch still lands
        if (this.armor <= 0) this.flash('ARMOUR GONE!');
        this.harm.me(dmg, true); return true; // fully absorbed
      }
      this.flash('ARMOUR GONE!');
      this._hurt(spill, stunDur * 0.7);
      return false;
    }
    this._hurt(dmg, stunDur);
    return false;
  }

  _hurt(dmg, stunDur) {
    dmg = this.flesh.hit(dmg);
    this.hp = Math.max(0, this.hp - dmg); this.harm.me(dmg, false);
    this.player.stun(stunDur);
    if (this.hp > 0 && stunDur > 0) this.audio.say('hurt', this.myVoice); // grazes pass in silence
    if (this.hp <= 0 && !this.playerDowned && !this.hud.finished) {
      this.playerDowned = true; this.outAt = this.raceT;
      this.flash('RIDER OUT!');
      this.audio.say('die', this.myVoice);
      this.player.crash();
      this.audio.beep(160, 0.5);
      this.finishRace();
    }
  }

  // AI damage funnel: routes through their plate, and a drained life bar
  // takes them out of the stage for good. Elemental types trade raw damage
  // for one clean mechanic each; everything non-player-fired stays kinetic.
  // `ours`: false when a rocket, a grenade, an aircraft or another rider did it.
  // `by`: the rider who did it, if it was one of yours
  aiHit(ai, dmg, stunDur, type = 'kinetic', ours = true, by = null) {
    if (ai.remote) { const r = this.net.hit(ai, dmg, stunDur, type); this.harm.ai(ai, r, type, dmg, by, ours); return r; } // for their own computer to say
    if (type === 'shock') { dmg *= 0.7; stunDur *= 1.5; }
    else if (type === 'cryo') dmg *= 0.85;
    if (ours) { ai.mineT = this.raceT; if (this.net) ai.by = this.net.blame ?? this.net.me; } // our doing, whatever comes of it
    if (by?.side === 'crew') { ai.crewT = this.raceT; ai.crewBy = by.name; }
    if (ours && this.crew) { const k = this.crew.yours(ai); dmg *= k; stunDur *= k; } else if (this.crew && ai === this.crew.guest) dmg *= this.crew.stray(); // whatever comes down the road was meant for you
    if (ours && !ai.friend) stunDur *= this.field?.stun ?? 1; // they have been through this before: keepup.js
    const r = ai.takeHit(dmg, stunDur, type); this.harm.ai(ai, r, type, dmg, by, ours);
    if (!ai.eliminated && r !== 'dead') this.audio.say('hurt', ai.voice); // plate takes the bullet, not the punch
    if (r !== 'armor') {
      if (type === 'incendiary') {
        ai.burnT = Math.max(ai.burnT || 0, 3.0); // refresh, never stack
        ai.burnDps = 8;
      } else if (type === 'cryo') {
        ai.slowT = Math.max(ai.slowT || 0, 2.5);
      }
    } else if (type === 'shock' && (ai.shockLock || 0) <= 0) {
      // shock alone staggers through an intact plate — at half strength,
      // rate-limited so an SMG stream can't chain-stunlock a rider
      ai.stun(stunDur * 0.5);
      ai.shockLock = 0.8;
    }
    if (r === 'dead' && !ai.eliminated) { if (ours && ai.friend) this.crew.wrecked(ai); this.riderDown(ai); }
    return r;
  }

  // asked for bullet time before the meter was full
  btDeny() { this._btNo = 0.45; this.audio.beep(170, 0.09); }

  // swap to an owned gun mid-ride
  takeGun(id) {
    equipWeapon(id);
    this.weapon = getEquippedWeapon(); this.audio.arm([this.weapon.id]);
    this.gunCd = this.weapon.cd * this.gunCdMul;
    this.hud.weaponName = `${this.weapon.name} MK${this.weapon.lvl}`;
    applyGearVisuals(this.playerPM, {
      ...this.gunLook(),
      armourLvl: this.fitted.armour,
      engineLvl: this.fitted.engine, upgrades: this.fitted,
    });
    this.playerPM.double.follow(); this.net?.say('gun', { k: this.net.me, g: { id: this.weapon.id, lvl: this.weapon.lvl || 1 } });
    this.hud.message = this.hud.weaponName;
    this.hud.messageT = 1.2;
    this.audio.beep(760, 0.05);
  }

  // the next way of looking at the ride
  nextView() {
    if (this.paused || this.hud.finished) return;
    this.hud.message = `${this.eye.next().name} VIEW`; this.hud.messageT = 1.2;
    this.audio.beep(880, 0.04);
  }

  // wheel: through every gun you have with you in key order, relics before their factory gun
  wheelGun(dir) {
    if (this.paused || this.hud.finished) return false;
    if (!dir) return true;
    const own = loadArsenal().owned, all = Object.keys(WEAPONS).flatMap(shelf).filter((id) => own[id] && this.bag.includes(id));
    if (all.length > 1) this.takeGun(all[(all.indexOf(this.weapon.id) + dir + all.length) % all.length]);
    return true;
  }

  riderDown(ai) {
    ai.eliminated = true; ai.outAt = this.raceT;
    this.audio.say('die', ai.voice);
    const p = ai.pose();
    if (!ai.human) { this.boom({ x: p.x, y: p.y + 0.5, z: p.z }, 0.7); this.audio.explosion(p, this.boomScale); } this.harm.down(ai);
    if (ai.friend) { this.crew.out(ai); return; }
    const mine = this.didIt(ai), crew = !mine && this.raceT - (ai.crewT ?? -99) < 4; // ours, or finished off right after we hit them
    const other = this.net && !mine ? this.net.who(this.net.credit(ai))?.name : null; this.net?.out(ai);
    this.flash(crew || other ? `${other || ai.crewBy} TOOK ${ai.name} OUT!` : `${ai.name || 'RIDER'} IS OUT!`);
    if (mine) this.statKills++; else if (crew) this.statCrewKills++;
    this.markGone(ai);
  }

  // was it us? With several people the last one to hit them has done it
  didIt(ai) { return this.net ? this.net.credit(ai) === this.net.me : this.raceT - (ai.mineT ?? -99) < 4; }

  // a contract on somebody is filled the moment they are out of the race
  markGone(ai) {
    const h = this.hud.hunt;
    if (h && !h.down && !h.failed && ai === this.ais[h.idx]) {
      h.down = true;
      // relic assassin jobs also demand a top-3 finish — don't call it
      // filled while the placement clause is still open
      this.flash(h.needPos ? `TARGET OUT, NOW FINISH IN THE TOP ${h.needPos}` : 'CONTRACT DONE');
      this.audio.beep(980, 0.3);
    }
  }

  // ---- over the edge ---------------------------------------------------------
  below() { const L = this.track.world.land; return (this._below ||= { ground: (x, z) => L.height(x, z), sea: L.sea ?? -Infinity }); }

  // a push outwards on top of the speed they left with, so they clear the lip
  leap(x, z, s, lateral, dir, speed, vy) {
    const sm = this.track.interpAt(s), side = Math.sign(lateral) || 1, vx = Math.sin(dir) * speed, vz = Math.cos(dir) * speed;
    const along = clamp(vx * sm.tx + vz * sm.tz, -ALONG, ALONG), out = clamp((vx * sm.nx + vz * sm.nz) * side, OUT, 16) * side;
    return { x: sm.tx * along + sm.nx * out, y: Math.max(vy, 0) + 0.6, z: sm.tz * along + sm.nz * out, side };
  }

  // No plate helps against forty metres of air. The race ends when they are
  // down, not when they leave the road: the fall is the thing to see.
  playerFell() {
    const P = this.player;
    this.playerDowned = true; this.outAt = this.raceT; this.hp = this.armor = 0;
    this.fall = { t: 0, end: 0, top: P.y, v: this.leap(P.x, P.z, P.info.s, P.info.lateral, P.heading - P.slip, P.speed * (P.vault ? 0.7 : 1), P.vault || (P.airborne ? P.vy : 0)), px: null };
    if (P.vault) { this.audio.hit('wall', 1); this.sparks.burst({ x: P.x, y: P.y + 0.4, z: P.z }, 24, 8); }
    P.crashed = true; P.crashTimer = Infinity; P.crashSpeed = P.speed; P.speed = 0;
    this.flash('YOU FELL OFF THE CLIFF!');
    this.audio.say('die', this.myVoice, 0.12);
  }

  // The same edge is there for them. Only a rider who has lost control ever
  // gets that far out.
  rivalFell(ai) {
    const p = ai.pose(), dir = p.heading, v = this.leap(p.x, p.z, ai.s, ai.lateral, dir, ai.speed, 0), mine = this.didIt(ai); this.net?.out(ai, true);
    ai.fall = new Tumble(p, v, { x: 0, y: dir, z: -p.lean }, v.side);
    ai.eliminated = true; ai.outAt = this.raceT; ai.stunTimer = 0; ai.aiming = ai.airborne = false;
    this.audio.say('die', ai.voice);
    if (ai.friend) { this.crew.out(ai, 'fell'); return; }
    if (mine) this.statKills++; else if (this.raceT - (ai.crewT ?? -99) < 4) this.statCrewKills++;
    if (mine || Math.hypot(p.x - this.player.x, p.z - this.player.z) < 160) this.flash(`${ai.name || 'RIDER'} FELL OFF THE CLIFF!`);
    this.markGone(ai);
  }

  stepFall(f, dt) {
    f.step(dt, this.below());
    if (!f.hit) return;
    const { sea, k } = f.hit, near = clamp(1 - Math.hypot(f.x - this.eye.ear.x, f.y - this.eye.ear.y, f.z - this.eye.ear.z) / 150, 0, 1); f.hit = null;
    if (sea) this.splash(f.x, f.z, 0.6 + 0.6 * k, near);
    else if (near > 0) { this.audio.hit(k > 0.35 ? 'fall' : 'bike', near * (0.3 + 0.7 * k)); this.sparks.burst(f, Math.round(26 * k), 7); this.dust.burst({ x: f.x, y: f.y + 0.3, z: f.z }, 20 * k, 6); }
  }

  splash(x, z, k, near) {
    if (near <= 0) return;
    (this.spray ||= new Spray(this.scene, this.gdepth, this.camera, this.track.world.sky.sunDir.clone(), this.trackDef.night)).burst(x, this.below().sea, z, k);
    this.audio.hit('splash', near * k);
  }

  tryShoot() {
    if (this.net && !this.net.own) return this.mine(() => this.tryShoot());
    if (!this.gunOut || this.drawT > 0 || this.shootCd > 0 || this.paused || this.blows?.away() ||
        this.over || this.raceT < 0 || this.player.crashed) return;
    if (this.haul?.o.quiet) { this.haul.say('NO GUNS IN THIS RACE'); return; }
    const w = this.weapon;
    if (this.ammo < w.cost) {
      // dry click: the generator hasn't caught up yet
      if (this.dryT <= 0) {
        this.audio.beep(170, 0.04);
        this.dryT = 0.18;
      }
      return;
    }
    this.ammo -= w.cost;
    this.shootCd = w.special ? this.lost.own.wait(w) : this.gunCd;
    if (w.act) { this.net?.shot(w, []); return this.lost.shoot(w); } // not a gun in any way the rest of this knows about
    this.audio.gunshot((w.base || w.id) === 'smg' ? 0.55 : 1, null, w.id, w.lvl || 1);
    const { origin, dir } = this.aimRay();
    this.playerMesh.updateWorldMatrix(true, true);
    const muzzle = new THREE.Vector3();
    this.playerRider.muzzle.getWorldPosition(muzzle);

    // muzzle flash + a spit of sparks out of the barrel + recoil kick
    this.gunBlast(this.playerRide, muzzle, dir, this.player.speed);
    this.sparks.spray(muzzle, dir, w.pellets > 2 ? 9 : 5, 11, 0.35);
    this.shake = Math.max(this.shake, { pistol: 0.16, smg: 0.1, scatter: 0.42, rail: 0.4, thumper: 0.45 }[w.base || w.id] ?? 0.2);
    this.camKick = (this.camKick || 0) + 0.02 * (this.playerRider.gun?.kick.body || 0.3);

    // each pellet is its own ray inside the weapon's cone. With a rider in the sight the chance takes the place of the cone: each pellet has its own, and those that hit do it within a hand of where you point
    const ends = this.net ? (this._ends = []) : null, seen = this.pickTarget(origin, dir, w.range || 160), odds = (seen.odds = this.oddsOn(seen, w)), wide = odds === null ? w.spread : Math.min(w.spread, 0.18 / seen.bestT);
    for (let pk = 0; pk < w.pellets; pk++) {
      const d2 = dir.clone();
      if (wide) {
        d2.x += (Math.random() - 0.5) * 2 * wide;
        d2.y += (Math.random() - 0.5) * 2 * wide;
        d2.z += (Math.random() - 0.5) * 2 * wide;
        d2.normalize();
      }
      this.firePellet(origin, d2, muzzle, w, odds === null ? undefined : this.comes(origin, d2, w, seen));
    }
    if (ends) { this._ends = null; this.net.shot(w, ends); }
  }

  // the chance that a round of this gun hits the rider in the sight, per cent. The sight shows it and the shot rolls it.
  // null: nobody on a bike, or a gun that goes its own way: what it throws looks for somebody itself, sticks, or works all round where it lands
  oddsOn({ best, bestZone }, w) {
    if (bestZone !== 'rider' || OWN_WAY.has(w.act)) return null; const P = this.player, p = best.pose(), dx = p.x - P.x, dz = p.z - P.z, k = armOf(w);
    return inFives(shotOdds({ arm: this.arms[k], skill: nameOf(k), calm: this.calm, base: w.base || w.id, spread: w.spread, dist: Math.hypot(dx, p.y - P.y, dz),
      lean: P.visLean, back: dx * Math.sin(P.heading) + dz * Math.cos(P.heading) < 0, slow: this.btActive && !this.net, down: best.stunTimer > 0 }).chance); // with others on the road nothing slows down
  }

  // What a round down this line comes to: pickTarget, and then the chance. Whoever it misses it strikes on the bike under them, or it goes past
  // and may find what is behind them. Never one of yours, no sight could have warned you, and never the same one after all.
  // seen: what pickTarget has said already, with the chance that stood at the sight when the trigger was pulled: all pellets of a shot have the same
  comes(origin, dir, w, seen = null) {
    const range = w.range || 160; let T = seen && !seen.best?.eliminated ? seen : this.pickTarget(origin, dir, range), d = dir, past = null, at = null;
    for (let odds; (odds = T.odds ?? this.oddsOn(T, w)) !== null && Math.random() * 100 >= odds;) {
      const ai = T.best, p = ai.pose(), x = p.x - origin.x, z = p.z - origin.z, far = Math.hypot(x, z) || 1;
      if (!w.boom && Math.random() < METAL) return { best: ai, bestZone: 'bike', end: new THREE.Vector3(p.x - (x / far) * 0.45, p.y + 0.35 + Math.random() * 0.4, p.z - (z / far) * 0.45) }; // on the side it came from
      const gap = w.boom ? w.blast + 3 + Math.random() * 4 : 5 + Math.random() ** 2 * 30 + far * 0.15, side = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.8), k = (far + gap) / far; // onto the road beside and behind them. What bursts does it where it can't reach them
      at = new THREE.Vector3(origin.x + (x - (z / far) * side) * k, 0, origin.z + (z + (x / far) * side) * k); at.y = this.roadY(at.x, at.z, { hint: this.player.info.hint });
      (past ||= new Set(this.ais.filter((a) => a.friend))).add(ai); d = at.clone().sub(origin); const long = d.length(); d.divideScalar(long); T = w.boom ? NOBODY : this.pickTarget(origin, d, long, past);
    }
    return { best: T.best, bestZone: T.bestZone, end: T.best ? origin.clone().addScaledVector(d, T.bestT) : at || origin.clone().addScaledVector(d, range) };
  }

  // what a round down this line would hit: the gun and the sight both ask here. past: who it has gone past already
  pickTarget(origin, dir, RANGE, past = null) {
    const LAUNCHER_RANGE = 320; // towers are engageable before they can fire
    // hit zones: opponent RIDER (stun), opponent MACHINE (sparks), a
    // TANKER/GUNSHIP/LAUNCHER (chip its hit points), or a BARREL (boom)
    let best = null, bestT = LAUNCHER_RANGE, bestZone = null;
    const hitSphere = (px, py, pz, r, maxT = RANGE) => {
      const to = new THREE.Vector3(px - origin.x, py - origin.y, pz - origin.z);
      const t = to.dot(dir);
      if (t < 3 || t > maxT) return null;
      const closest = Math.sqrt(Math.max(0, to.lengthSq() - t * t));
      return closest < r * (this.fat || 1) ? t : null;
    };
    for (let i = 0; i < this.ais.length; i++) {
      const ai = this.ais[i]; if (ai.eliminated || past?.has(ai)) continue; // no shooting parked riders
      // a ball round the pair of them says who is worth a closer look, and the
      // outline of the two (aimshape.js) says whether that is flesh or metal
      const p = ai.pose();
      const tRider = hitSphere(p.x, p.y + 1.15, p.z, 0.65);
      if (tRider === null && hitSphere(p.x, p.y + 0.6, p.z, 1.6) === null) continue;
      const at = landsOn(this.aiMeshes[i], p, origin, dir, tRider, this.fat || 1);
      if (at && at.t > 3 && at.t < Math.min(bestT, RANGE)) {
        best = ai;
        bestT = at.t;
        bestZone = at.zone;
      }
    }
    for (const v of this.tankers.list) {
      if (v.dead) continue;
      const t = hitSphere(v.mesh.position.x, v.mesh.position.y + 1.6, v.mesh.position.z, 2.6);
      if (t !== null && t < bestT) {
        best = v;
        bestT = t;
        bestZone = 'tanker';
      }
    }
    for (const v of [...this.gunships.list, ...this.birds.list, ...this.hunters.list]) {
      if (v.dead || v.falling || v.mode === 'wait') continue;
      const t = hitSphere(v.mesh.position.x, v.mesh.position.y, v.mesh.position.z, v.bird ? 2.9 : v.hunter ? 1.9 : 3.2);
      if (t !== null && t < bestT) {
        best = v;
        bestT = t;
        bestZone = 'gunship';
      }
      // the man in the door is hit before the ship behind him
      if (v.bird && !v.gunnerOut) {
        const q = this.birds.gunnerPos(v), tg = hitSphere(q.x, q.y, q.z, 0.85);
        if (tg !== null && (tg < bestT || best === v)) { best = v; bestT = tg; bestZone = 'gunner'; }
      }
    }
    for (const r of this.birds.shots) {
      if (r.life > 1.95) continue; // still in the gunner's lap: let the shot through to him
      const t = hitSphere(r.pos.x, r.pos.y, r.pos.z, 0.6);
      if (t !== null && t < bestT) { best = r; bestT = t; bestZone = 'mini'; }
    }
    for (const v of this.launchers.list) {
      if (v.dead) continue;
      // generous sphere + extended range: a tower is a big, fair target
      const t = hitSphere(v.headPos.x, v.headPos.y, v.headPos.z, 3.0, LAUNCHER_RANGE);
      if (t !== null && t < bestT) {
        best = v;
        bestT = t;
        bestZone = 'launcher';
      }
    }
    for (const b of this.barrels) {
      if (!b.alive) continue;
      const t = hitSphere(b.x, b.y + 0.5, b.z, 0.85);
      if (t !== null && t < bestT) {
        best = b;
        bestT = t;
        bestZone = 'barrel';
      }
    }
    for (const d of this.drones.list) {
      if (d.dead) continue;
      const t = hitSphere(d.mesh.position.x, d.mesh.position.y, d.mesh.position.z, 1.2, 220);
      if (t !== null && t < bestT) {
        best = d;
        bestT = t;
        bestZone = 'drone';
      }
    }
    for (const d of this.drones.list) {
      if (d.dead) continue;
      const t = hitSphere(d.mesh.position.x, d.mesh.position.y, d.mesh.position.z, 1.2, 220);
      if (t !== null && t < bestT) {
        best = d;
        bestT = t;
        bestZone = 'drone';
      }
    }
    for (const r of this.launchers.rockets) {
      // point defence: a generous sphere — hitting a rocket should feel
      // like sharp shooting, not pixel hunting
      const t = hitSphere(r.pos.x, r.pos.y, r.pos.z, 1.5, 260);
      if (t !== null && t < bestT) {
        best = r;
        bestT = t;
        bestZone = 'rocket';
      }
    }
    return { best, bestT, bestZone };
  }

  // damage to a truck, an aircraft, a tower or a drone; false if it is none of
  // those. `mine` is the gun in the rider's hand: only that one moves the sight.
  hitMachine(zone, best, dmg, end, mine = true) {
    const air = zone === 'gunship', name = { tanker: 16, gunship: 18, launcher: 16, drone: 14 }[zone]; if (!name) return false;
    if (air) { if (best.bird) this.birds.jolt(best); else if (best.hunter) this.hunters.jolt(best); }
    best.hp -= dmg * this.breachMul; if (this.net?.own) this.net.chipped(zone, best, dmg * this.breachMul, best.hp <= 0);
    this.sparks.burst(end, name, air ? 8 : 7);
    if (mine) this.hud.hitT = 0.25;
    const hp = Math.max(0, Math.ceil(best.hp));
    if (air) this.hud.gunshipInfo = { name: best.name, hp, max: best.maxHp, t: 1.4 };
    else if (zone === 'launcher') this.hud.launcherInfo = { hp, max: best.maxHp, t: 1.4 };
    else if (zone === 'tanker' && best.kind.hp > 3) this.hud.gunshipInfo = { name: best.name, hp, max: best.kind.hp, t: 1.4 };
    this.audio.hitBike(end);
    if (best.hp <= 0) { if (air) this.downGunship(best, true); else if (zone === 'launcher') this.destroyLauncher(best); else if (zone === 'tanker') this.explodeTanker(best, true); else this.downDrone(best); }
    return true;
  }

  // T: what comes of it, when that has been settled already. Gives it back
  firePellet(origin, dir, muzzle, w, T = this.comes(origin, dir, w)) {
    const { best, bestZone, end } = T;
    if (!w.act) this.spawnTracer(muzzle, end); this._ends?.push(end.clone());
    if (w.special && this.lost.own.lie(best, bestZone, end, w)) return T; // it says bang, and means it later

    const stun = this.gunStun * w.stun; if (bestZone === 'rider') this.harm.mark(origin, end);
    if (best?.friend) this.crew.shot(best, bestZone, end, w, stun);
    else if (best) {
      this.impactFlash.position.copy(end);
      this.impactFlash.scale.setScalar(0.8 + Math.random() * 0.6);
      this.impactFlash.visible = true;
      this.impactT = 0.12;
      if (bestZone === 'rider') {
        // 25 armour damage per point of weapon dmg: pistol MK1 strips a
        // full plate in 4 rounds, the 5th puts them down
        const verdict = w.special ? this.lost.own.hit(best, w, stun, end) : this.aiHit(best, w.dmg * 25, stun, w.damageType);
        if (verdict === 'dead' && w.special === 'killRefund') {
          this.ammo = Math.min(this.ammoMax, this.ammo + w.refund); // the Taxman collects
        }
        if (verdict !== 'armor') {
          if (w.burn || w.slow) this.lost.own.stay(best, w);
          best.speed *= 0.7; // the hit itself costs them pace
          best.hitReactT = 0.9; // body flinch instead of a red flash
          this.sparks.burst(end, 24, 7);
          this.hud.hitT = 0.4;
          this.shake = Math.max(this.shake, 0.4);
          this.audio.hitRider(end, true);
          this.statHits++;
        } else {
          // clang: the plate ate it — flinch, no stun, small pace nick
          best.speed *= 0.96;
          best.hitReactT = 0.45;
          this.sparks.burst(end, 16, 6);
          this.hud.hitT = 0.25;
          this.audio.hitBike(end);
          this.statBikeHits++;
        }
      } else if (bestZone === 'gunner') {
        this.sparks.burst(end, 14, 5);
        this.hud.hitT = 0.4;
        this.audio.hitRider(end);
        this.net?.say('gn', { d: w.dmg, v: [dir.x, dir.y, dir.z] });
        if (this.birds.hitGunner(best, w.dmg, dir)) {
          this.statGunners++;
          this.cash('GUNNER HIT', 'gunners', this.statGunners);
          this.audio.beep(760, 0.12);
        }
      } else if (bestZone === 'mini') {
        this.birds.kill(best); this.net?.say('ic', { id: best.id });
        this.boomFx.spawn(best.pos, 0.25, true);
        this.sparks.burst(best.pos, 14, 8);
        this.audio.explosion(best.pos, 0.28, 'air');
        this.hud.hitT = 0.25;
      } else if (bestZone === 'barrel') {
        this.explodeBarrel(best);
        this.hud.hitT = 0.3;
      } else if (bestZone === 'rocket') {
        this.interceptRocket(best);
        this.hud.hitT = 0.35;
      } else if (this.hitMachine(bestZone, best, w.special ? this.lost.own.dmg(best, w) : w.dmg, end)) {
        // trucks, aircraft, towers and drones look after themselves
      } else {
        // machine hit: metal sparks and a clank, rider keeps control
        this.sparks.burst(end, 14, 6);
        this.hud.hitT = 0.2;
        this.audio.hitBike(end);
        this.statBikeHits++; if (w.special) this.lost.own.metal(best, w, end);
      }
    } else {
      this.sparks.burst(end, 6, 4); // dirt kick where the shot lands
    }

    if (w.boom) this.detonate(end, w, stun);
    return T;
  }

  // the Thumper's slug detonates wherever it lands
  detonate(end, w, stun) {
    this.boom({ x: end.x, y: end.y, z: end.z }, w.boom);
    this.audio.explosion(end, this.boomScale);
    for (const ai of this.ais) {
      if (ai.eliminated) continue;
      const p = ai.pose();
      if (Math.hypot(p.x - end.x, p.z - end.z) < w.blast) {
        if (this.aiHit(ai, w.dmg * 20, stun * 0.8, w.damageType) !== 'armor') { if (!ai.friend) this.statHits++; if (w.burn || w.slow) this.lost.own.stay(ai, w); }
        ai.hitReactT = 0.9;
      }
    }
    for (const b of this.barrels) {
      if (b.alive && Math.hypot(b.x - end.x, b.z - end.z) < w.blast + 2) {
        this.barrelChain.push({ b, t: 0.1 + Math.random() * 0.1 });
      }
    }
    const pd = Math.hypot(this.player.x - end.x, this.player.z - end.z);
    if (pd < w.blast * 0.8) this.damagePlayer(12, 0.9 * this.selfStunMul); // own shrapnel
  }

  // mine: false when somebody else, on another computer, has brought it down
  downDrone(d, mine = true) {
    d.dead = true;
    d.backT = 3.5;
    d.mesh.visible = false;
    const p = d.mesh.position;
    this.airBurst({ x: p.x, y: p.y, z: p.z }); if (!mine) return;
    this.statDrones++;
    this.cash('DRONE SHOT DOWN', 'drones', this.statDrones);
  }

  // point defence: the rocket dies in the air — a flak burst, not a
  // ground strike. No ring, no scorch, no mushroom: a bright core, a
  // sphere of slivers, and a dark puff that hangs where it died.
  interceptRocket(r, mine = true) {
    const idx = this.launchers.rockets.indexOf(r);
    if (idx === -1) return;
    this.launchers.rockets.splice(idx, 1);
    this.launchers.scene.remove(r.mesh);
    const p = { x: r.pos.x, y: r.pos.y, z: r.pos.z };
    this.airBurst(p); if (!mine) return; this.net?.say('ic', { id: r.id });
    this.statIntercepts++;
    this.flash('ROCKET SHOT DOWN!');
  }

  airBurst(p) {
    this.boomFx.spawn(p, 0.75, true); // fireball only, no ground ring
    this.fx.rippleAt(p, this.camera, 0.7);
    this.swarm?.blast(p, 0.9);
    this.air.hit(p, 0.5);
    this.sparks.burst(p, 44, 13);
    // radial ember slivers in a full sphere — flak, not fountain
    for (let k = 0; k < 42; k++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const v = 9 + Math.random() * 22;
      this.storm.ember(p.x, p.y, p.z,
        Math.sin(ph) * Math.cos(th) * v, Math.cos(ph) * v, Math.sin(ph) * Math.sin(th) * v,
        0.5 + Math.random() * 0.4);
    }
    // one dark puff that hangs and shreds where the rocket died
    for (let k = 0; k < 7; k++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      this.smoke._emit(
        p.x, p.y, p.z,
        Math.sin(ph) * Math.cos(th) * 2.2, Math.cos(ph) * 2.2 + 0.4,
        Math.sin(ph) * Math.sin(th) * 2.2,
        1.3 + Math.random() * 0.7,
        2.0 + Math.random() * 1.2,
        0, 0);
    }
    this.impactFlash.position.set(p.x, p.y, p.z);
    this.impactFlash.scale.setScalar(2.0);
    this.impactFlash.visible = true;
    this.impactT = 0.2;
    this.audio.explosion(p, 0.75, 'air');
    this.shake = Math.max(this.shake, 0.3);
  }

  // an explosive barrel goes up: blast, stun anyone beside it, and light
  // the fuse on every neighbour — Tyrian ground-target chains
  explodeBarrel(b, mine = true, by = null) { // mine: ours set it off; only your own riders ever ask. by: or another person
    if (!b.alive) return; const N = this.net; if (N?.own) return N.quiet(() => this.explodeBarrel(b, mine, by));
    if (N && mine) N.say('bb', { k: N.me, i: this.barrels.indexOf(b) }); const was = N?.blame; if (N && by !== null) N.blame = by;
    b.alive = false;
    b.mesh.visible = false;
    const p = { x: b.x, y: b.y + 0.5, z: b.z };
    this.boom(p, 0.9);
    this.audio.explosion(p, this.boomScale);
    if (!N || mine) this.statBarrels++;
    for (const ai of this.ais) {
      if (ai.eliminated) continue;
      const q = ai.pose();
      if (Math.hypot(q.x - b.x, q.z - b.z) < 7) {
        this.aiHit(ai, 35, this.gunStun, 'kinetic', N ? mine || by !== null : mine || !ai.friend);
        ai.hitReactT = 0.9;
      }
    }
    const pd = Math.hypot(this.player.x - b.x, this.player.z - b.z);
    if (pd < 5) this.damagePlayer(28, 1.1 * this.selfStunMul);
    for (const o of this.barrels) {
      if (o.alive && o !== b && Math.hypot(o.x - b.x, o.z - b.z) < 8) {
        this.barrelChain.push({ b: o, t: 0.12 + Math.random() * 0.12, mine, by });
      }
    }
    if (N) N.blame = was;
  }

  spawnTracer(a, b) {
    let tr = this.tracers.find((t) => t.t <= 0);
    if (!tr) {
      if (this.tracers.length >= 14) return; // scatter fires 8 pellets
      const geo = new THREE.CylinderGeometry(0.02, 0.02, 1, 5, 1, true);
      geo.translate(0, 0.5, 0); // base at origin, extends +Y
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd890, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      tr = { mesh: new THREE.Mesh(geo, mat), t: 0 };
      tr.mesh.frustumCulled = false;
      this.scene.add(tr.mesh);
      this.tracers.push(tr);
    }
    const d = new THREE.Vector3().subVectors(b, a);
    const len = d.length();
    tr.mesh.position.copy(a);
    tr.mesh.scale.set(1, len, 1);
    tr.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    tr.mesh.visible = true;
    tr.mesh.material.opacity = 0.55;
    tr.t = 0.055;
    // a couple of tiny glints shed along the first stretch of the ray
    const dn = d; // normalized above
    for (let k = 0; k < 3; k++) {
      const at = 1.2 + Math.random() * Math.min(9, len * 0.4);
      this.sparks._emit(
        a.x + dn.x * at, a.y + dn.y * at, a.z + dn.z * at,
        (Math.random() - 0.5) * 1.6, (Math.random() - 0.2) * 1.4, (Math.random() - 0.5) * 1.6,
        0.1 + Math.random() * 0.14);
    }
  }

  updateTankers(dt, racing) {
    const N = this.net;
    this.pieces.update(dt, racing);
    if (N) { if (N.go !== null) this.tankers.update(dt, N.front(), this.raceT); } else this.tankers.update(dt, this.player.info.s);
    if (!N || N.boss) this.patrol.update(dt, racing);
    { const T = this.guide(this.gunships.list[0]); this.gunships.update(dt, T.info.s, racing, N ? T.speed : null); }
    this.updateGunships(dt, racing);
    this.birds.update(dt, this, racing);
    this.hunters.update(dt, this, racing);
    this.updateLaunchers(dt, racing);
    for (const v of [...this.tankers.list, ...this.gunships.list, ...this.birds.list, ...this.hunters.list, ...this.launchers.list]) {
      // a gunship that just hit the ground detonates
      if (v.justCrashed) {
        v.justCrashed = false;
        this.blastGunship(v);
      }
      // burning wrecks: black smoke column + rising embers
      if (v.burnT > 0) {
        v.burnT -= dt;
        if (Math.random() < dt * 14) {
          this.smoke.spawn({
            x: v.mesh.position.x, y: v.mesh.position.y + 2.6, z: v.mesh.position.z,
          }, 2);
        }
        if (Math.random() < dt * 20) {
          this.storm.ember(
            v.mesh.position.x + (Math.random() - 0.5) * 2,
            v.mesh.position.y + 1.5,
            v.mesh.position.z + (Math.random() - 0.5) * 2,
            (Math.random() - 0.5) * 3, 2.5 + Math.random() * 3.5, (Math.random() - 0.5) * 3,
            1.1);
        }
      }
      if (!racing) continue;
      // ground-level obstacles only: airborne gunships aren't rammable, but
      // their burning wrecks on the road are
      const grounded = v.flying !== true;
      if (!grounded) { v.shape = null; continue; }
      const P = this.player;
      if (!P.crashed && touches(v, P.x, P.y, P.z, P.heading)) P.crash();
      // AI: swerve around it, or scrub off hard if they clip it
      for (const ai of this.ais) {
        const ds = v.s - ai.s; if (ai.remote) continue;
        if (!v.unit && ds > 0 && ds < 28 && Math.abs(v.lateral - ai.lateral) < 3) { // (trucks are steered round, see ai.js)
          ai.lateral += (ai.lateral > v.lateral ? 1 : -1) * 9 * dt;
        }
        if (Math.abs(ds) > 9 || ai.stunTimer > 0) continue;
        const q = ai.pose();
        if (touches(v, q.x, q.y, q.z, q.heading)) {
          ai.stun(0.9);
          ai.speed *= 0.5;
        }
      }
    }
  }

  // gunships: acquire the nearest rider below, track with the chin turret
  // and fire the same slow lead-aimed rockets as the roadside towers —
  // physical, visible, and dodged the same way (turn after the warning).
  updateGunships(dt, racing) {
    for (const v of this.gunships.list) {
      if (v.dead || v.falling || v.mode !== 'on') continue;
      // targets: player + active AI within 130 m horizontally (it's overhead,
      // so vertical distance is ignored)
      let best = null, bestD = 130;
      const vp = v.mesh.position;
      if (!this.player.crashed && this.playerImmunT <= 0 && this.player.stunTimer <= 0 && !this.isHome) {
        const d = Math.hypot(this.player.x - vp.x, this.player.z - vp.z);
        if (d < bestD) { best = { isPlayer: true }; bestD = d; }
      }
      for (const ai of this.ais) {
        if (ai.eliminated || ai.stunTimer > 0 || ai.spared) continue;
        const p = ai.pose();
        const d = Math.hypot(p.x - vp.x, p.z - vp.z);
        if (d < bestD) { best = { ai }; bestD = d; }
      }
      v.target = best;
      if (!best) continue;
      const tp = best.isPlayer
        ? { x: this.player.x, y: this.player.y + 0.9, z: this.player.z }
        : (() => { const p = best.ai.pose(); return { x: p.x, y: p.y + 0.9, z: p.z }; })();
      // yaw the chin gun toward the target (relative to the fuselage)
      const want = Math.atan2(tp.x - vp.x, tp.z - vp.z) - v.mesh.rotation.y;
      let dy = want - v.turret.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      v.turret.rotation.y += clamp(dy, -3 * dt, 3 * dt);

      if (racing && this.raceT > 2 && (!this.net || this.net.boss)) {
        v.gunCd -= dt * this.missileMul;
        // minimum firing distance, same idea as the towers: a rocket needs
        // >= ~1.4 s of flight or it's an unavoidable point-blank hit. The
        // turret keeps tracking inside 45 m, it just holds fire.
        if (v.gunCd <= 0 && bestD > 45 && this.missileMul > 0) {
          // same slow, straight, lead-aimed rockets as the roadside towers —
          // physical and dodgeable, fired from the chin turret
          v.gunCd = 3.5 + Math.random() * 1.5;
          v.mesh.updateWorldMatrix(true, true);
          const muzzle = new THREE.Vector3();
          v.muzzle.getWorldPosition(muzzle);
          let tgt;
          if (best.isPlayer) {
            const P = this.player;
            tgt = {
              x: P.x, y: P.y, z: P.z,
              vx: Math.sin(P.heading) * P.speed,
              vz: Math.cos(P.heading) * P.speed,
              atPlayer: true, nid: this.net?.me,
            };
          } else {
            const p = best.ai.pose();
            tgt = {
              x: p.x, y: p.y, z: p.z,
              vx: Math.sin(p.heading) * best.ai.speed,
              vz: Math.cos(p.heading) * best.ai.speed,
              atPlayer: false, nid: best.ai.nid,
            };
          }
          this.launchers.fireRocket(muzzle, tgt);
        }
      }
    }
  }

  // roadside rocket emplacements: feed them the player's position and
  // velocity for lead-aiming, then turn their events into warnings/blasts
  updateLaunchers(dt, racing) {
    const P = this.player;
    const target = {
      x: P.x, y: P.y, z: P.z,
      vx: Math.sin(P.heading) * P.speed,
      vz: Math.cos(P.heading) * P.speed,
      valid: !P.crashed && P.stunTimer <= 0,
    };
    // every live bike, for the rockets' lazy homing + proximity fuses
    const riders = [];
    if (!P.crashed) riders.push({ x: P.x, y: P.y, z: P.z });
    for (const ai of this.ais) {
      if (ai.eliminated) continue;
      const p = ai.pose();
      riders.push({ x: p.x, y: p.y, z: p.z });
    }
    const N = this.net, told = N && !N.boss; // only the host lets anything fly
    this.launchers.update(dt, N ? N.targets(target) : target,
      racing && !told && this.raceT > 2 && !this.hud.finished && this.missileMul > 0,
      riders, this.missileMul);
    this.drones.update(dt, riders, N ? (k) => N.hover(k) : this.player.info.s,
      racing && !told && this.raceT > 2 && !this.hud.finished && this.missileMul > 0,
      this.missileMul);
    for (const ev of this.drones.events) {
      if (ev.type === 'drop') {
        this.audio.beep(340, 0.1); // the release click overhead
      } else {
        this.nadeBlast(ev);
      }
    }
    this.drones.events.length = 0;
    this.audio.updateRockets(this.launchers.rockets);

    // smoke trail + shed embers behind every rocket in flight
    for (const r of this.launchers.rockets) {
      if (Math.random() < dt * 26) {
        this.dust.spawn({
          x: r.pos.x - r.vel.x * 0.02,
          y: r.pos.y - r.vel.y * 0.02,
          z: r.pos.z - r.vel.z * 0.02,
        }, 1);
      }
      if (Math.random() < dt * 34) {
        this.storm.ember(
          r.pos.x - r.vel.x * 0.03, r.pos.y - r.vel.y * 0.03, r.pos.z - r.vel.z * 0.03,
          (Math.random() - 0.5) * 2, 0.5 + Math.random(), (Math.random() - 0.5) * 2, 0.45);
      }
    }

    for (const ev of this.launchers.events) {
      if (ev.type === 'launch') {
        if (ev.atPlayer) {
          this.flash('ROCKET AHEAD OF YOU!');
          this.audio.beep(190, 0.22);
        }
        this.audio.gunshot(0.7, new THREE.Vector3(ev.x, ev.y, ev.z), 'launcher');
      } else {
        this.rocketBlast(ev);
      }
    }
    this.launchers.events.length = 0;
  }

  // a dropped grenade going off: smaller than a rocket, still a bad day
  nadeBlast(p) {
    if (this.net?.own) return this.net.quiet(() => this.nadeBlast(p));
    this.boom(p, 0.55);
    this.audio.explosion(p, this.boomScale);
    this.sparks.burst(p, 30, 10);
    const P = this.player;
    const pd = Math.hypot(P.x - p.x, P.y + 0.8 - p.y, P.z - p.z);
    if (!P.crashed) {
      if (pd < 1.7) {
        if (this.armor >= 1) {
          this.damagePlayer(45, 1.3);
          P.speed *= 0.55;
          this.flash('GRENADE!');
        } else {
          P.crash();
        }
      } else if (pd < 3.6) {
        this.damagePlayer(18, 0.9);
        P.speed *= 0.75;
      }
    }
    this.shake = Math.max(this.shake, clamp(1.4 - pd / 10, 0.2, 0.9));
    for (const ai of this.ais) {
      const q = ai.pose();
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < 1.7) { if (this.aiHit(ai, 45, 1.6, 'kinetic', false) !== 'armor') ai.speed *= 0.5; }
      else if (d < 3.6) this.aiHit(ai, 18, 0.9, 'kinetic', false);
    }
    for (const b of this.barrels) {
      if (b.alive && Math.hypot(b.x - p.x, b.z - p.z) < 6) {
        this.barrelChain.push({ b, t: 0.12 + Math.random() * 0.1, mine: false });
      }
    }
  }

  rocketBlast(p) {
    if (this.net?.own) return this.net.quiet(() => this.rocketBlast(p));
    this.impactFlash.position.set(p.x, p.y, p.z);
    this.impactFlash.scale.setScalar(2.6);
    this.impactFlash.visible = true;
    this.impactT = 0.28;
    this.sparks.burst(p, 50, 13);
    this.dust.burst({ x: p.x, y: p.y + 1, z: p.z }, 26, 7);
    this.boom(p, 0.8);
    this.audio.explosion(p, this.boomScale);
    // tight blast: a near-miss you steered away from stays a miss
    const P = this.player;
    const pd = Math.hypot(P.x - p.x, P.y + 0.8 - p.y, P.z - p.z);
    if (!P.crashed) {
      if (pd < 1.4) {
        // with armour on your back a direct rocket is survivable — once
        if (this.armor >= 1) {
          this.damagePlayer(70, 1.6 * this.armourScale);
          P.speed *= 0.45;
          this.flash('YOUR ARMOUR STOPPED A ROCKET!');
        } else {
          P.crash();
        }
      } else if (pd < 3.0) {
        this.damagePlayer(30, 1.2 * this.armourScale);
        P.speed *= 0.6;
        this.flash('HIT BY A BLAST!');
      }
    }
    this.shake = Math.max(this.shake, clamp(1.8 - pd / 12, 0.3, 1.2));
    // a rocket that lands in the pack is everyone's problem
    for (const ai of this.ais) {
      const pose = ai.pose();
      const d = Math.hypot(pose.x - p.x, pose.z - p.z);
      if (d < 1.4) { if (this.aiHit(ai, 60, 2.0, 'kinetic', false) !== 'armor') ai.speed *= 0.35; else ai.speed *= 0.75; }
      else if (d < 3.0) { if (this.aiHit(ai, 30, 1.1, 'kinetic', false) !== 'armor') ai.speed *= 0.65; else ai.speed *= 0.85; }
    }
  }

  // second pistol hit: the emplacement cooks off and stays dead all stage
  destroyLauncher(v, mine = true) {
    this.launchers.wreck(v);
    const p = v.headPos;
    this.impactFlash.position.copy(p);
    this.impactFlash.scale.setScalar(3.4);
    this.impactFlash.visible = true;
    this.impactT = 0.32;
    this.sparks.burst({ x: p.x, y: p.y, z: p.z }, 60, 14);
    this.dust.burst({ x: p.x, y: p.y + 1.5, z: p.z }, 30, 7);
    this.boom({ x: p.x, y: p.y - 1.5, z: p.z }, 1.1);
    this.audio.explosion(p, this.boomScale);
    this.shake = Math.max(this.shake, mine ? 0.5 : 0.1); if (!mine) return;
    this.statLaunchers++;
    this.hud.launcherInfo = null;
    this.cash('ROCKET TOWER DESTROYED', 'launchers', this.statLaunchers);
  }

  // 12th hit lands: send it into the death plunge (blast comes on impact)
  downGunship(v, byPlayer) {
    (v.bird ? this.birds : v.hunter ? this.hunters : this.gunships).startFalling(v);
    v.downedByPlayer = byPlayer;
    this.audio.beep(180, 0.5);
    this.flash(`${v.bird || v.hunter ? v.name : 'GUNSHIP'} DOWN!`);
  }

  // ground impact: the actual explosion, blast damage and bounty
  blastGunship(v) {
    if (this.net?.own) return this.net.quiet(() => this.blastGunship(v));
    const p = v.mesh.position;
    this.impactFlash.position.set(p.x, p.y + 1.2, p.z);
    this.impactFlash.scale.setScalar(5.5);
    this.impactFlash.visible = true;
    this.impactT = 0.4;
    this.sparks.burst({ x: p.x, y: p.y + 1.2, z: p.z }, 110, 19);
    this.dust.burst({ x: p.x, y: p.y + 2, z: p.z }, 70, 10);
    this.boom({ x: p.x, y: p.y + 1.2, z: p.z }, v.bird ? 1.4 : v.hunter ? 0.8 : 2.0);
    const reach = v.bird ? 0.7 : v.hunter ? 0.35 : 1; // lighter ship, smaller funeral
    this.audio.explosion(p, this.boomScale);
    this.audio.thud();
    const P = this.player;
    const pd = Math.hypot(P.x - p.x, P.z - p.z);
    if (!P.crashed) {
      if (pd < 8 * reach) P.crash();
      else if (pd < 18 * reach) {
        P.stun(1.3 * this.armourScale); this.audio.say('hurt', this.myVoice, 0.12);
        P.speed *= 0.55;
        this.flash('HIT BY A BLAST!');
      }
    }
    this.shake = Math.max(this.shake, clamp(2.4 - pd / 18, 0.5, 1.6));
    for (const ai of this.ais) {
      const pose = ai.pose();
      const d = Math.hypot(pose.x - p.x, pose.z - p.z);
      if (d < 8 * reach) { ai.stun(2.8); this.audio.say('hurt', ai.voice, 0.15); ai.speed = 4; }
      else if (d < 18 * reach) { ai.stun(1.6); this.audio.say('hurt', ai.voice, 0.15); ai.speed *= 0.5; }
    }
    if (v.downedByPlayer) {
      this.statGunships++;
      if (v.bird) this.statBirds++; else if (v.hunter) this.statHunters++;
      this.cash(`${v.bird || v.hunter ? v.name : 'GUNSHIP'} DESTROYED`, 'gunships', this.statGunships);
    }
  }

  explodeTanker(v, byPlayer) {
    if (this.net?.own) return this.net.quiet(() => this.explodeTanker(v, byPlayer));
    const p = v.mesh.position;
    this.tankers.wreck(v);
    this.impactFlash.position.set(p.x, p.y + 2, p.z);
    this.impactFlash.scale.setScalar(3.2);
    this.impactFlash.visible = true;
    this.impactT = 0.3;
    this.sparks.burst({ x: p.x, y: p.y + 2, z: p.z }, 70, 15);
    this.dust.burst({ x: p.x, y: p.y + 3, z: p.z }, 40, 8);
    this.boom({ x: p.x, y: p.y + 1.5, z: p.z }, v.kind.blast);
    const reach = v.kind.blast / 1.5; // a cistern throws further than a lorry
    this.audio.explosion(p, this.boomScale);
    // blast radius: crash up close, stun further out — riders AND player
    const P = this.player;
    const pd = Math.hypot(P.x - p.x, P.z - p.z);
    if (!P.crashed) {
      if (pd < 6 * reach) P.crash();
      else if (pd < 14 * reach) {
        P.stun(1.3 * this.armourScale); this.audio.say('hurt', this.myVoice, 0.12);
        P.speed *= 0.55;
        this.flash('HIT BY A BLAST!');
      }
    }
    this.shake = Math.max(this.shake, clamp(2 - pd / 20, 0.4, 1.3));
    for (const ai of this.ais) {
      const pose = ai.pose();
      const d = Math.hypot(pose.x - p.x, pose.z - p.z);
      if (byPlayer && ai.friend && !ai.eliminated && d < 14 * reach) this.crew.struck(ai);
      if (d < 6 * reach) { ai.stun(2.6); this.audio.say('hurt', ai.voice, 0.15); ai.speed = 4; }
      else if (d < 14 * reach) { ai.stun(1.5); this.audio.say('hurt', ai.voice, 0.15); ai.speed *= 0.5; }
    }
    if (byPlayer) {
      if (v.kind.armour) this.cash(`${v.name} DESTROYED`, 'armour', ++this.statArmour); else this.cash(`${v.name} DESTROYED`, 'tankers', ++this.statTankers);
    }
  }

  // Every AI wants the position ahead — clean if they're faster, dirty if
  // there's a pistol handy. Each rider periodically picks the nearest rival
  // ahead (player included), visibly aims for half a second, then fires with
  // distance-based accuracy.
  updateCombat(dt) {
    this.playerImmunT = Math.max(0, this.playerImmunT - dt);
    const racers = this.ais
      .map((a, i) => ({ progress: a.progress, ref: a, isPlayer: false, idx: i }))
      .filter((r) => !r.ref.eliminated);
    if (!this.isHome) racers.push({ progress: this.playerProgress, ref: this.player, isPlayer: true, idx: -1 });

    for (let i = 0; i < this.ais.length; i++) {
      const ai = this.ais[i];
      if (ai.eliminated || ai.remote) continue; // the host's rivals, or people
      const c = this.combat[i];
      const ride = this.aiRides[i];
      if (this.aggroMul <= 0) { // pacifist setting: guns stay holstered
        c.target = null;
        ai.aiming = false;
        ride.wantGun = false;
        continue;
      }
      c.cd -= dt * this.aggroMul;
      if (c.hideT > 0) {
        c.hideT -= dt;
        if (c.hideT <= 0 && !c.target) {
          ride.wantGun = false;
        }
      }
      if (ai.stunTimer > 0) {
        c.target = null;
        ai.aiming = false;
        ride.wantGun = false;
        c.cd = Math.max(c.cd, 1.5);
        continue;
      }
      if (ai.swinging) c.cd = Math.max(c.cd, 0.8); // the hand is busy (roadBlows.js)
      if (!c.target && c.cd <= 0) {
        let best = null, bestDp = 60;
        // package mode: the carrier is the priority target for everyone —
        // one stun and it can be snatched
        if (this.mode === 'package' && this.pkg && this.pkg.holder !== null &&
            this.pkg.holder !== i) {
          const carr = this.pkg.holder === 'player'
            ? racers.find((r) => r.isPlayer)
            : racers.find((r) => r.ref === this.ais[this.pkg.holder]);
          if (carr && Math.abs(carr.progress - ai.progress) < 65 && (!this.crew || this.crew.fair(ai, carr))) best = carr;
        }
        if (ai.turnT > 0) { if (!(best = this.lost.grudge(ai, racers))) continue; } // spores: anybody but the player
        else if (!best && this.local && !ai.late && (best = this.local.pick(ai, racers))); // over the shoulder, at you
        else if (!best && this.crew && !ai.late) best = this.crew.pick(ai, racers);
        else if (!best) for (const r of racers) {
          if (r.ref === ai) continue;
          if (r.isPlayer && (this.playerImmunT > 0 || this.player.crashed || this.player.stunTimer > 0)) continue;
          if (!r.isPlayer && (r.ref.stunTimer > 0 || r.ref.spared)) continue;
          if (ai.late && r.ref.finishTime != null) continue; // past the line there is nobody left to pass
          const dp = r.progress - ai.progress;
          if (dp > 3 && dp < bestDp) { best = r; bestDp = dp; }
        }
        if (best) {
          c.target = best;
          c.aimT = 0.7; // draw + raise + settle before the shot
          ai.aiming = true;
          ride.wantGun = true;
        }
      }
      if (c.target) {
        const tp = c.target.isPlayer
          ? { x: this.player.x, y: this.player.y + 0.8, z: this.player.z }
          : (() => { const p = c.target.ref.pose(); return { x: p.x, y: p.y + 0.8, z: p.z }; })();
        const mp = this.aiMeshes[i].group.position;
        const dist = Math.hypot(tp.x - mp.x, tp.y - mp.y, tp.z - mp.z);
        if (dist > 80 || (c.target.isPlayer ? this.playerImmunT > 0 || this.isHome : c.target.ref.spared)) {
          c.target = null;
          ai.aiming = false;
          c.hideT = 0.3;
          continue;
        }
        ride.aimPt.set(tp.x, tp.y, tp.z); // RideBody draws, raises and tracks
        c.aimT -= dt;
        if (c.aimT <= 0) this.aiFire(i, c, tp, dist);
      }
    }
  }

  aiFire(i, c, tp, dist) {
    const mesh = this.aiMeshes[i];
    mesh.group.updateWorldMatrix(true, true);
    const muzzle = new THREE.Vector3();
    mesh.rider.muzzle.getWorldPosition(muzzle);
    this.gunBlast(this.aiRides[i], muzzle, _dir.set(tp.x, tp.y, tp.z).sub(muzzle).normalize(), this.ais[i].speed);
    // the same kind of chance as yours (chance.js). In the hard parts of the wasteland they shoot better, elsewhere they learn from you (keepup.js)
    const me = this.ais[i], at = c.target.isPlayer && !me.friend, riderHit = Math.random() * 100 < theirOdds({ good: at ? (this.local?.aim ?? 1) ** 2 * (this.field?.aim ?? 1) : 1, guns: me.friend ? undefined : this.local?.arms,
      base: weaponBase(me.cast.gun || 'pistol'), dist, lean: me.lean, down: (c.target.isPlayer ? this.player : c.target.ref).stunTimer > 0 });
    const hit = riderHit || Math.random() < METAL; // some of the others land on the machine: sparks only
    const end = new THREE.Vector3(tp.x, tp.y, tp.z);
    if (riderHit) end.y += 0.3; // chest high
    else if (hit) { end.y -= 0.1 + Math.random() * 0.4; end.addScaledVector(_dir.subVectors(end, muzzle).normalize(), -0.45); } // on the metal, on the side it came from
    else {
      end.x += (Math.random() - 0.5) * 6;
      end.y += Math.random() * 1.5;
      end.z += (Math.random() - 0.5) * 6;
    }
    this.spawnTracer(muzzle, end);
    // positional: the panner gives AI gunfire stereo direction + distance
    this.audio.gunshot(0.9, muzzle, this.ais[i].cast.gun || 'pistol', this.ais[i].cast.gunLvl || 1);
    { const you = c.target.isPlayer, q = Math.random(); // they enjoy it, most of all when it is you
      if (hit && you && q < 0.6) this.audio.say('laugh', this.ais[i].voice, 0.35); else if (q < (you ? 0.7 : 0.4)) this.audio.say(q < 0.12 ? 'laugh' : 'shout', this.ais[i].voice, 0.05); }
    this.net?.fired(this.ais[i], c.target, end, riderHit ? 2 : hit ? 1 : 0); if (riderHit) this.harm.mark(muzzle);
    if (hit) {
      this.impactFlash.position.copy(end);
      this.impactFlash.scale.setScalar(0.8 + Math.random() * 0.6);
      this.impactFlash.visible = true;
      this.impactT = 0.12;
      if (!riderHit) {
        this.sparks.burst(end, 12, 6);
        if (c.target.isPlayer) this.audio.hitBike(end);
      } else if (c.target.isPlayer) this.shotAt(end, this.ais[i]);
      else {
        const k = this.crew ? this.crew.punch(this.ais[i], c.target.ref) : 1; this.crew?.shotBy(this.ais[i], c.target.ref);
        if (this.aiHit(c.target.ref, 25 * k * c.target.ref.tough /* they all shoot harder, so they last as long against each other as ever */, 1.2, 'kinetic', this.ais[i].turnT > 0, this.ais[i]) !== 'armor') { // whoever turned them gets the credit
          c.target.ref.speed *= 0.8;
          if (c.target.ref.cast.robot) this.audio.hitBike(end); else this.audio.hitRider(end, true);
        } else {
          this.audio.hitBike(end);
        }
        this.sparks.burst(end, 16, 6);
        c.target.ref.hitReactT = 0.9;
      }
    } else {
      this.sparks.burst(end, 5, 4);
    }
    const ai = this.ais[i];
    ai.aiming = false;
    c.target = null;
    c.cd = (3 + Math.random() * 3.5) * (this.crew ? this.crew.rest(ai) : 1) * (!ai.friend && ai.cast.mount ? 1.6 : 1) /* the other gun does part of it */ * (ai.friend ? 1 : (this.field?.rest ?? 1) * (this.local?.rest(ai) ?? 1));
    c.hideT = 0.35;
  }

  // a rival's bullet has found you
  shotAt(end, by = null) {
    if (this.isHome || (this.net && (this.player.crashed || this.playerImmunT > 0))) return; // it was on its way when you went down
    const stun = 1.15 * this.armourScale * this.selfStunMul; if (this.local && by) this.local.hit(by, stun); else this.damagePlayer(14 * (this.field?.punch ?? 1), stun);
    this.playerImmunT = this.immunTime; // no chain-stuns
    this.sparks.burst(end, 16, 6);
    this.shake = Math.max(this.shake, 0.55);
    this.flash('YOU ARE HIT!');
    this.audio.thud();
  }

  pushApart(dt) {
    this.player.shoveWant = 0;
    for (const ai of this.ais) ai.shoveWant = 0;
    // Player against AI bikes. Seen from the other bike: how far across, how
    // far along, and how fast the gap is closing. That speed decides whether it
    // is a brush of elbows or a ram. Same road level only — riders on a flyover
    // don't shoulder riders passing underneath.
    const P = this.player, N = this.net;
    if (!P.crashed && !N?.over) for (let i = 0; i < this.ais.length; i++) {
      const ai = this.ais[i];
      if (ai.eliminated || ai.down || Math.abs(ai.s - P.info.s) > 12) continue; if (N) N.own = !ai.human; // another person feels it on their own computer
      const p = ai.pose();
      if (Math.abs(P.y - p.y) > 1.6) continue;
      const dx = P.x - p.x, dz = P.z - p.z, sh = Math.sin(p.heading), ch = Math.cos(p.heading);
      const across = dx * ch - dz * sh, along = dx * sh + dz * ch, aa = Math.abs(across), al = Math.abs(along);
      if (aa > 1.3 || al > 2.4) continue;
      const side = Math.sign(across) || 1; // + : we are on their left
      // leaning on each other: they give way, we feel weight on the bars
      const press = clamp((1.0 - aa) / 0.4, 0, 1) * clamp((2.2 - al) / 0.5, 0, 1);
      P.shoveWant = clamp(P.shoveWant + side * 1.5 * press, -1.8, 1.8);
      ai.shoveWant -= side * 3.2 * press;
      if (aa > 0.78 || al > 2.0) continue;
      const go = P.heading - P.slip, dv = P.speed * Math.cos(go - p.heading) - ai.speed; // + : we are faster
      const shut = -(P.speed * Math.sin(go - p.heading) + P.shove * Math.cos(P.heading - p.heading)) * side; // sideways closing speed
      const tail = al > 1.25 && aa < 0.6 && dv * -along > 0; // nose into tail, either way round
      const at = { x: (P.x + p.x) / 2, y: p.y + 0.6, z: (P.z + p.z) / 2 };
      if (this.raceT >= (ai.bumpT ?? 1e9) && this.raceT < ai.bumpT + 0.5) { // still locked together: metal drags on metal
        const drag = clamp(dv, -6, 6) * dt; P.speed -= drag * 0.8; ai.speed += drag * 0.8;
        if (shut > 0.5) { const dh = side * Math.min(0.9 * dt * 8, 1) * clamp(shut / Math.max(P.speed, 6), 0, 0.3); P.heading += dh; P.snapYaw = clamp(P.snapYaw - dh, -0.5, 0.5); } // no riding through each other
        if (Math.abs(dv) > 1.5 && P.speed > 8 && Math.random() < dt * 40) this.sparks.spray(at, { x: -sh * 0.8, y: 0.25, z: -ch * 0.8 }, 3, 9, 0.4);
        continue;
      }
      ai.bumpT = ai.mineT = this.raceT; if (N) ai.by = N.me;
      const k = clamp(tail ? Math.abs(dv) / 15 : Math.max(shut / 5, Math.abs(dv) / 45), 0.08, 1), fore = tail ? Math.sign(dv) : 0;
      if (tail) { // momentum changes hands
        const x = clamp(dv, -24, 24); P.speed = Math.max(0, P.speed - x * (x > 0 ? 0.48 : 0.25)); ai.speed = Math.max(0, ai.speed + x * (x > 0 ? 0.32 : 0.45));
      } else { // they stop our sideways rush: the nose is turned back along the road
        const dh = side * clamp((0.75 * Math.max(0, shut)) / Math.max(P.speed, 6), 0, 0.3); P.heading += dh; P.snapYaw = clamp(P.snapYaw - dh, -0.5, 0.5);
        P.speed *= 1 - 0.05 * k; ai.speed *= 1 - 0.08 * k;
      }
      // Thrown apart. We are knocked off line but keep the bars, whatever the
      // speed; a hard enough hit takes theirs out of their hands for a moment.
      P.hitV = clamp(P.hitV + side * (0.7 + (tail ? 2.6 : 2) * k), -3.6, 3.6);
      ai.hitV = clamp(ai.hitV - side * (1.4 + 4 * k), -5.5, 5.5);
      if (k > 0.5 && ai.stunTimer <= 0) { ai.stun(0.25 + 0.7 * k); ai.struckT = this.raceT; }
      if (k > 0.35) this.audio.say('hurt', ai.voice, 0.04);
      if (k > 0.45) this.audio.say('hurt', this.myVoice, 0.1);
      this.playerRide.impact(side, k, -fore); this.aiRides[i].impact(-side, Math.min(1, k * 1.25), fore);
      this.audio.clash(k);
      this.shake = Math.max(this.shake, 0.16 + 0.5 * k); this.camKick = (this.camKick || 0) - fore * 0.05 * k; this.camRoll = (this.camRoll || 0) + side * 0.07 * k;
      this.sparks.burst(at, Math.round(6 + 34 * k), 4 + 6 * k); if (k > 0.35) this.sparks.spray(at, { x: -sh, y: 0.3, z: -ch }, Math.round(20 * k), 12, 0.5);
    }
    if (N) N.own = false;
    // and between AI riders — with 12 on the same racing line they'd stack
    for (let i = 0; i < this.ais.length; i++) {
      for (let j = i + 1; j < this.ais.length; j++) {
        const a = this.ais[i], b = this.ais[j];
        const ds = a.s - b.s;
        const dl = a.lateral - b.lateral;
        if (Math.abs(ds) < 4.5 && Math.abs(dl) < 1.9) {
          const dir = dl >= 0 ? 1 : -1, press = clamp((1.9 - Math.abs(dl)) / 0.8, 0, 1) * clamp((4.5 - Math.abs(ds)) / 1.5, 0, 1);
          a.shoveWant += dir * 2 * press; // steered, so they lean away from each other
          b.shoveWant -= dir * 2 * press;
        }
      }
    }
  }

  updateVisuals(dt) {
    this._tick = (this._tick || 0) + 1;
    const P = this.player;
    const m = this.playerMesh;
    // crash: rider and machine part company and both keep their momentum
    if (P.crashed && this.fall && !this.ragdoll) this.startRagdoll();
    else if (P.crashed && !this.ragdoll) { this.audio.hit('fall', clamp((P.crashSpeed || 0) / 34, 0.45, 1)); this.startRagdoll(); this.audio.say('hurt', this.myVoice, 0.08); }
    else if (!P.crashed && this.ragdoll) this.endRagdoll();
    const spin = ((P.crashed ? (this.fall ? Math.max(0, 24 - this.fall.t * 5) : this.wreck.v * 0.6) : P.speed) / 0.32) * dt;
    this.playerWheels[0].rotation.x += spin * (this.input.state.brake > 0.95 && P.info.onRoad && !P.airborne ? 0.92 : 1);
    this.playerWheels[1].rotation.x += spin * (1 - (this.skids.bikes[0]?.lock || 0) * 0.97); // rear brake: the wheel stops, the bike does not
    if (this.ragdoll) this.updateRagdoll(dt);
    else this.placePlayer(dt);

    // taillight streak (flares under braking)
    if (!P.crashed && Math.abs(P.speed) > 8) {
      m.updateMatrixWorld();
      _tail.copy(this.playerTailOff).applyMatrix4(m.matrixWorld);
      const braking = this.input.state.brake > 0.3;
      this.playerTrail.push(_tail.x, _tail.y, _tail.z, this.trailClock,
        this.trailBoost * (0.5 + 0.5 * clamp(Math.abs(P.speed) / P.spec.topSpeed, 0, 1)) *
        (braking ? 1.7 : 1));
    }
    this.playerTrail.update(this.trailClock);

    for (const tr of this.tracers) {
      if (tr.t > 0) {
        tr.t -= dt;
        tr.mesh.material.opacity = Math.max(0, tr.t / 0.09);
        if (tr.t <= 0) tr.mesh.visible = false;
      }
    }
    this.casings.update(dt); this.harm.update(dt);
    if (this.impactT > 0) {
      this.impactT -= dt;
      this.impactFlash.material.opacity = clamp(this.impactT / 0.12, 0, 1);
      this.impactFlash.scale.multiplyScalar(1 + dt * 7); // bloom outward
      if (this.impactT <= 0) this.impactFlash.visible = false;
    }
    this.sparks.update(dt);

    this.camera.getWorldDirection(this._look ||= new THREE.Vector3());
    const C = this.contact, glow = this.trackDef.night ? 0.026 : 0.006, sun = this.world.sun; C.begin(clamp(sun.intensity / 6, 0, 1) * (sun.castShadow ? 1 : 0.4)); // what everybody takes from the light on the road under them (contact.js)
    if (this.ragdoll && !this.fall) { const p = this.ragdoll.p.pelvis; C.lying(m, this.wreck, this.ragdoll, this.roadY(p.x, p.z, this.ragdoll)); }
    else if (!this.fall) C.bike(this.track, m, this.playerPM.rig, P.info.s, P.info.lateral, P.info.onRoad, { lamp: this.input.state.brake > 0.3 ? glow * 2.6 : glow });
    for (let i = 0; i < this.ais.length; i++) {
      if (this.net?.spill(i, dt)) { this.aiTrails[i].update(this.trailClock); continue; }
      const p = this.ais[i].pose();
      const g = this.aiMeshes[i].group;
      const ai = this.ais[i], ride = this.aiRides[i];
      g.position.set(p.x, p.y + crown(this.track, ai.lateral) - SQUASH, p.z);
      g.rotation.y = p.heading;
      g.rotation.x = this.roadPitch(ai.s, ai.airborne ? -Math.atan2(ai.vy, Math.max(ai.speed, 8)) * 0.6 : null, ride, dt) - (ai.human && !ai.airborne ? ai.wheelie : 0);
      g.rotation.z = -p.lean - ride.rock.x - ride.staticTilt;
      if (ai.fall) { // turning over in the air, the rider coming away from the seat
        const f = ai.fall, rg = this.aiMeshes[i].rider.group, u = Math.min(f.t, 2.6);
        g.position.set(f.x, f.y, f.z); g.rotation.set(f.pitch, f.yaw, f.roll); g.visible = !(f.wet && f.still);
        rg.position.set(0, 0.9 * u, -1.3 * u); rg.rotation.x = -0.9 * u;
      }
      const ws = (this.ais[i].speed / 0.32) * dt;
      this.aiMeshes[i].wheels[0].rotation.x += ws;
      this.aiMeshes[i].wheels[1].rotation.x += ws;
      if (this.ais[i].speed > 8) {
        g.updateMatrix(); _tail.set(0, 0.92, -0.88).applyMatrix4(g.matrix); // it lies in the scene itself
        this.aiTrails[i].push(_tail.x, _tail.y, _tail.z, this.trailClock,
          this.trailBoost * (0.4 + 0.6 * clamp(this.ais[i].speed / this.ais[i].vmax, 0, 1)));
      }
      this.aiTrails[i].update(this.trailClock);
      const hr = ai.hitReactT || 0;
      if (hr > (ride.hr || 0) + 0.05) ride.struck(hr > 0.6 ? 1 : 0.5); // fresh hit
      ride.hr = ai.hitReactT = Math.max(0, hr - dt);
      if (ai.airborne) ride.fell = ai.vy; else if (ride.fell !== undefined) { ride.land(-ride.fell); ride.fell = undefined; }
      // how much of them there is to see: the real thing up close, thinner and
      // thinner doubles further off, posed less often as they shrink (lod.js)
      const mesh = this.aiMeshes[i], D = mesh.double, _d = _tail.copy(g.position).sub(this.camera.position), cd = _d.length(), behind = _d.dot(this._look) < -6;
      const l = D.pick(cd, lvl.px); D.show(l); D.mesh.frustumCulled = !ai.fall; D.casts = cd < lvl.packSun; D.dark = lvl.rank > 2 ? 1 : 2; if (!l) setRiderLod(mesh.rider, cd > 26 ? 1 : 0);
      ride.skip = (ride.skip || 0) + dt; const every = behind ? 4 : l < 3 ? 1 : l < 4 ? 2 : 3;
      if (every === 1 || (this._tick + i) % every === 0 || ai.aiming || ride.sw) {
        ride.update(Math.min(ride.skip, 0.1), {
          speed: ai.speed, lean: p.lean + ride.rock.x, yaw: ai.yawRate || 0, slip: 0, top: ai.vmax, pitch: g.rotation.x,
          throttle: ai.throttleRamp, airborne: ai.airborne, heave: ai.springs && !ai.airborne ? ai.springs.y - ai.y : 0, onRoad: true, oneHand: ai.aiming || ai.swinging, stun: ai.stunTimer > 0,
          want: this.leanAhead(ai.s, ai.speed), look: this.lookAhead(ai.s, ai.speed) });
        ride.skip = 0; D.awake = true;
      }
      if (!behind && cd < C.far && g.visible && !ai.fall) C.bike(this.track, g, mesh.rig, ai.s, ai.lateral, true, { lamp: glow });
    }
    C.end(); this.trails.send();
    { const D = this.playerPM.double, l = this.ragdoll ? 0 : Math.min(1, doubleFor(m.position.distanceTo(this.camera.position), lvl.px, D.level)); D.show(l); D.mesh.frustumCulled = !this.ragdoll; }

    this.muzzleFx.update(dt); // after every gun has moved

    this.updateTyres(dt);

    // dust: sliding, offroad, or dirt surface at speed
    const info = P.info;
    const dusty = !P.crashed && !P.airborne &&
      (!info.onRoad || (this.trackDef.surface === 'dirt' && Math.abs(P.speed) > 18));
    if (dusty && Math.abs(P.speed) > 4) {
      const back = { x: P.x - Math.sin(P.heading) * 0.8, y: P.y + 0.15, z: P.z - Math.cos(P.heading) * 0.8 };
      this.dust.spawn(back, Math.max(info.sliding, info.onRoad ? 0.3 : 0.7));
    }
    this.dust.update(dt);
    this.spray?.update(dt, this.camera);

    // dip the lights while the player is inside a tunnel
    const inTunnel = this.track.isInTunnel((this.net || this.watch)?.at ?? P.info.s) ? 1 : 0;
    if (this._tunnelDim === undefined) this._tunnelDim = 0;
    this._tunnelDim += (inTunnel - this._tunnelDim) * Math.min(1, dt * 5);
    this.track.setLightDim(this._tunnelDim);

    if (!(this.net || this.watch)?.film(dt)) this.updateCamera(dt); this.net?.tagUp(); this.eye.settle(!this.btActive || this.eye.now.id === 'top');
  }

  // first touch of a barrier is a blow, staying on it a scrape
  touchWall(v, dt) {
    if (v >= 0) { if (!(this._wallT > 0)) this.audio.hit('wall', clamp(v / 10, 0.12, 1)); this._wallT = 0.14; } else this._wallT = Math.max(0, (this._wallT || 0) - dt);
  }

  // Read every bike's tyres. Rivals ride on rails, so their braking is read
  // off how fast they are really slowing down.
  updateTyres(dt) {
    const P = this.player, T = this.skids, inp = this.input.state; if (!(dt > 0)) return;
    if (P.crashed) T.lift(0);
    else T.bike(0, this.playerMesh, this.playerPM.rig, { v: P.speed, brake: inp.brake, rear: inp.rear, slide: P.stunTimer > 0 ? Math.max(P.info.sliding, 0.2) : P.info.sliding, slip: P.slip * (this._keep ?? 0.3), throttle: inp.throttle,
      wide: clamp((P.speed * P.speed * Math.abs(this.track.interpAt(P.info.s).curv)) / (9.81 * P.spec.grip) - 0.75, 0, 0.5) * 2,
      lean: P.visLean, wheelie: P.wheelie, air: P.airborne, onRoad: P.info.onRoad, s: P.info.s, lateral: P.info.lateral, kind: this.bikeDef.style }, dt);
    for (let i = 0; i < this.ais.length; i++) {
      const ai = this.ais[i], g = this.aiMeshes[i].group, was = ai._tv ?? ai.speed, a = (was - ai.speed) / dt; ai._tv = ai.speed;
      if (!g.visible || ai.eliminated || g.position.distanceToSquared(this.camera.position) > 140 * 140) { T.lift(i + 1); if (T.bikes[i + 1]) T.bikes[i + 1].live = false; continue; }
      const wide = ai.slipT > 0 && ai.speed > 12 ? 0.24 * Math.min(1, Math.abs(ai.lean) * 2.5) : 0;
      T.bike(i + 1, g, this.aiMeshes[i].rig, { v: ai.speed, brake: clamp(a / (ai.decel * 1.25), 0, 1), rear: false, slide: Math.max(wide, ai.stunTimer > 0 ? 0.2 : 0), slip: 0, throttle: a < -3 ? 1 : 0,
        lean: ai.lean, wheelie: 0, air: ai.airborne, onRoad: true, s: ai.s, lateral: ai.lateral, kind: ai.machine }, dt).live = true;
    }
    T.update(dt);
  }

  groundYAt(P) {
    return this.track.samples[P.hintIdx ?? 0].y;
  }

  // Rider body language — the Moto Racer touch. Asphalt: hang off the inside
  // of the corner and tuck on the straights. Dirt: stay upright while the
  // bike leans (leg out toward the apex) and stand on the pegs over
  // whoops and jumps.
  // what the player's hand holds: the frame, its mark and a relic's colour
  gunLook() {
    const w = this.weapon, id = gunModel(w.id), relic = UNIQUES[w.id];
    return { weaponId: id, weaponLvl: w.lvl || 1, tint: relic ? { kinetic: 0xffc23a, incendiary: 0xff5a1a, shock: 0x38c8ff, corrosive: 0x9be02a, cryo: 0x9db4ff }[relic.damageType] : null };
  }

  // flame, brass and the kick itself; shared by the player and the pack
  gunBlast(ride, muzzle, dir, speed) {
    const gun = ride.pm.rider.gun; if (!gun) return;
    const g = ride.pm.group, h = g.rotation.y, k = gun.kick;
    this.muzzleFx.fire(muzzle, dir, k.flash, k.blue, ride.pm.rider.muzzle);
    _vel.set(Math.sin(h) * speed, 0, Math.cos(h) * speed);
    if (k.shell) {
      gun.group.updateWorldMatrix(true, false);
      gun.group.localToWorld(_mz.set(...gun.eject)); const e = gun.group.matrixWorld.elements;
      this.casings.eject(_mz, _rt.set(-e[0], -e[1], -e[2]), _up.set(e[4], e[5], e[6]), _vel, k.shell === 'hull', g.position.y);
    }
    if (k.smoke || k.shell === 'hull') this.dust.spawn({ x: muzzle.x, y: muzzle.y - 0.1, z: muzzle.z }, 0.5);
    ride.fire();
  }

  // the wheels follow the hill; in the air the nose follows the arc
  roadPitch(s, air, ride, dt) {
    const a = this.track.heightAt(Math.max(0, s - 0.8)), b = this.track.heightAt(s + 0.8);
    const want = air ?? -Math.atan2(b - a, 1.6);
    ride.rp = (ride.rp ?? want) + (want - (ride.rp ?? want)) * (1 - Math.exp(-dt * (air === null ? 16 : 5)));
    return ride.rp;
  }

  // riders read the road: where to look, and the lean the next bend will want
  lookAhead(s, v) { return clamp(-(this.track.interpAt(s + 8 + v * 0.35).curv * 0.6 + this.track.interpAt(s + 14 + v * 0.8).curv * 0.4) * 26, -0.7, 0.7); }

  leanAhead(s, v) { return clamp(Math.atan2(-v * v * this.track.interpAt(s + v * 0.32).curv, 9.81), -0.85, 0.85); }

  // Draw the player's bike. The physics owns the path; this owns how a bike
  // looks travelling it: nose along the path, a slide pivoting about the front
  // tyre with the tail stepping out, swerves banked and steered.
  placePlayer(dt) {
    const P = this.player, m = this.playerMesh, ride = this.playerRide, inp = this.input.state;
    const loose = this.trackDef.surface === 'dirt' || !P.info.onRoad;
    const keep = inp.rear ? 0.95 : loose ? 0.8 : 0.3; // tyres on tarmac drift by a hair, not by degrees
    this._keep = (this._keep ?? keep) + (keep - (this._keep ?? keep)) * Math.min(1, dt * 5);
    const travel = P.heading - P.slip + Math.atan2(P.shove, Math.max(P.speed, 7)) + P.snapYaw, slip = P.slip * this._keep, nose = travel + slip;
    const fz = this.playerPM.rig.wf, ox = fz * (Math.sin(travel) - Math.sin(nose)), oz = fz * (Math.cos(travel) - Math.cos(nose));
    // the road is a little higher in the middle, the verge lies a hand's breadth under it: settle onto them (drawing only)
    const low = P.airborne ? 0 : (P.info.onRoad ? crown(this.track, P.info.lateral) : clamp(vergeY(this.track, P.info.s, P.info.lateral) - P.y, -0.4, 0.15)) - SQUASH;
    this._sink = (this._sink || 0) + (low - (this._sink || 0)) * (1 - Math.exp(-dt * 11));
    // a wheelie turns about the rear tyre's contact, not the middle of the bike
    m.position.set(P.x + ox, P.y + this._sink + (this._buzz || 0) + (P.airborne ? 0 : -this.playerPM.rig.wr * Math.sin(P.wheelie)), P.z + oz);
    // tyres run out of shoulder: ease the drawn lean into a limit, lower on dirt
    const l0 = P.visLean + P.shoveLean + ride.rock.x, knee = loose ? 0.58 : 0.86, a = Math.abs(l0);
    const lean = a < knee ? l0 : Math.sign(l0) * (knee + 0.24 * Math.tanh((a - knee) / 0.24));
    m.rotation.y = nose;
    m.rotation.x = this.roadPitch(P.info.s, P.airborne ? P.pitch : null, ride, dt) + (P.airborne ? 0 : -P.wheelie);
    m.rotation.z = -lean - ride.staticTilt;
    m.updateMatrixWorld();
    const hits = this.blows.away(), show = this.gunOut && !hits; ride.wantGun = show;
    if (show) { const { origin, dir } = this.aimRay(); ride.aimPt.copy(origin).addScaledVector(dir, 50); }
    if (P.info.landed > 1.2 && P.info.landed !== this._landed) ride.land(P.info.landed); this._landed = P.info.landed;
    if (P.stunTimer > (this._stun || 0) + 0.15) ride.struck(clamp(P.stunTimer, 0.35, 1)); this._stun = P.stunTimer;
    const cap = P.spec.maxLean * clamp(Math.abs(P.speed) / 14, 0.25, 1);
    ride.update(dt, {
      speed: P.speed, lean, yaw: P.yawRate, slip, top: P.spec.topSpeed, pitch: m.rotation.x, wheelie: P.wheelie,
      throttle: inp.throttle, brake: Math.max(inp.brake, inp.rear ? 0.4 : 0), steer: inp.steer, airborne: P.airborne, heave: P.springs && !P.airborne ? P.springs.y - P.y : 0, onRoad: P.info.onRoad,
      oneHand: this.gunOut || hits, stun: P.stunTimer > 0, want: this.leanAhead(P.info.s, P.speed), look: lean * 0.25 + this.lookAhead(P.info.s, P.speed) * 0.7 });
  }

  // --- the crash. The rider becomes fifteen linked masses thrown at the speed
  // of impact; the bike goes down on its side and slides until friction wins.
  startRagdoll() {
    const r = this.playerRider, P = this.player, m = this.playerMesh, H = P.halt || 0, v0 = clamp(P.crashSpeed || 0, 4, 60) * (H ? 0.24 : 1); P.halt = 0; // H: straight into concrete, and the way off it
    const sm0 = this.track.interpAt(P.info.s), dir = P.heading - P.slip, rel = Math.atan2(Math.sin(dir - sm0.angle), Math.cos(dir - sm0.angle));
    const go = sm0.angle + (H ? (Math.cos(rel) < 0 ? Math.PI - H * 0.9 : H * 0.9) : rel * -0.35); // glance back off whatever stopped us
    const side = Math.sign(P.visLean || rel || Math.random() - 0.5) || 1, F = this.fall;
    this.wreck = { x: m.position.x, y: P.y, z: m.position.z, v: v0 * 0.78, dir: go, yaw: m.rotation.y, w: -side * (1.4 + Math.random() * 2), roll: -m.rotation.z, rv: side * 2.5, side, hint: P.hintIdx, pitch: m.rotation.x, hop: 1.4, y0: 0, t: 0 };
    if (F) F.bike = new Tumble(m.position, F.v, m.rotation, -F.v.side);
    m.updateWorldMatrix(true, true); // don't detach off a stale matrix
    this.wreck.rest = restOn(m, r.group, this.wreck.side * -1.36);
    this.playerRide.wantGun = false; r.gunUp = 0; r.gunMount.visible = false; this.blows.sw.stop(); this.playerRide.arm?.hide();
    this.scene.attach(r.group); // keep world transform, leave the bike
    r.group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    const vel = new THREE.Vector3(Math.sin(go) * v0 * 0.86, 2.2 + Math.min(2.6, v0 * 0.07) + (P.toss || 0), Math.cos(go) * v0 * 0.86); P.toss = 0; // some things throw you
    const spin = new THREE.Vector3(Math.cos(go), 0, -Math.sin(go)).multiplyScalar(2 + v0 * 0.09).add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4, side * -2));
    if (F) { vel.set(F.v.x * 0.96, F.v.y + 1.5, F.v.z * 0.96); spin.multiplyScalar(0.55); } // they leave the seat in the air
    this.ragdoll = new Ragdoll(r, vel, spin);
  }

  roadY(x, z, o) { const q = this.track.nearest(x, z, o.hint); o.hint = q.index; return this.track.heightAt(q.s) - this.pieces.sag(x, z); }

  // Rider and machine in the air, each on its own way down.
  updateFall(dt) {
    const F = this.fall, rd = this.ragdoll, W = this.below(), b = F.bike, m = this.playerMesh, p = rd.p.pelvis; F.t += dt;
    // the ground costs a lot to ask for: only once it is close
    const g0 = W.ground(p.x, p.z), near = p.y - g0 < 4, bed = Math.max(g0, W.sea - 2.4); let cx = 1e9, cz = 0, cy = 0;
    rd.step(dt, (x, z) => { if (!near) return bed - 50; if (Math.abs(x - cx) > 0.4 || Math.abs(z - cz) > 0.4) { cx = x; cz = z; cy = Math.max(W.ground(x, z), W.sea - 2.4); } return cy; });
    this.harm.fall(this.playerRider, rd.hit, this.playerPM.double); if (rd.hit > 3.5) { const k = clamp(rd.hit / 24, 0.2, 1); if (p.y > W.sea) { this.dust.spawn(p, 1); this.audio.thud(k); } if (k > 0.45) F.end ||= F.t + 1.2; }
    rd.hit = 0;
    if (p.y < W.sea) { // the water takes the speed out of them
      if (!F.wet) { F.wet = true; F.end ||= F.t + 1.3; this.splash(p.x, p.z, 1, 1); }
      const k = 1 - Math.exp(-dt * 7); for (const n in rd.p) if (rd.p[n].y < W.sea) rd.o[n].lerp(rd.p[n], k);
    }
    this.stepFall(b, dt); m.position.set(b.x, b.y, b.z); m.rotation.set(b.pitch, b.yaw, b.roll); m.visible = !(b.wet && b.still);
    if (this.trackDef.clouds != null && p.y < F.top - this.trackDef.clouds) F.end ||= F.t + 0.8; // lost in the cloud
    if (F.t > (F.end || 5.5)) this.finishRace();
  }

  updateRagdoll(dt) {
    if (this.fall) return this.updateFall(dt);
    const w = this.wreck, m = this.playerMesh, rd = this.ragdoll; w.t += dt;
    rd.hint ??= w.hint; rd.step(dt, (x, z) => (this._rgY && Math.abs(x - this._rgX) < 0.6 && Math.abs(z - this._rgZ) < 0.6 ? this._rgY : (this._rgX = x, this._rgZ = z, this._rgY = this.roadY(x, z, rd))));
    this._rgY = 0; fallOff(this.track, rd, rd.hint);
    this.harm.fall(this.playerRider, rd.hit, this.playerPM.double); if (rd.hit > 3.5) { const p = rd.p.pelvis; this.dust.spawn({ x: p.x, y: p.y, z: p.z }, 0.8); this.audio.thud(clamp(rd.hit / 14, 0.15, 0.9)); } rd.hit = 0;
    // machine
    w.v = Math.max(0, w.v - (this.trackDef.surface === 'dirt' ? 8.5 : 6.2) * dt); w.x += Math.sin(w.dir) * w.v * dt; w.z += Math.cos(w.dir) * w.v * dt;
    const q = this.track.nearest(w.x, w.z, w.hint); w.hint = q.index; const sm = q.sample, lim = ((q.lateral >= 0 ? sm.wallL : sm.wallR) ?? (sm.wallD || this.track.wallDist)) - 0.4;
    if (Math.abs(q.lateral) > lim) { const over = q.lateral - Math.sign(q.lateral) * lim; w.x -= sm.nx * over; w.z -= sm.nz * over; const rel = Math.atan2(Math.sin(w.dir - sm.angle), Math.cos(w.dir - sm.angle)); if (rel * q.lateral > 0) { w.dir = sm.angle - rel * 0.4; w.v *= 0.72; w.w *= -0.8; this.sparks.burst({ x: w.x, y: q.sample.y + 0.4, z: w.z }, 14, 6); } }
    w.s = Math.max(q.s, this.track.nearest(rd.p.pelvis.x, rd.p.pelvis.z, rd.hint).s); // how far they got (trackProgress)
    if (w.s > this.track.finishS + 8) { const k = Math.exp(-dt * 1.5); w.v *= k; for (const n in rd.p) rd.o[n].lerp(rd.p[n], 1 - k); } // the road ends not far past the line: they come to rest on it
    if (slideOff(this.track, w, q)) this.sparks.burst({ x: w.x, y: q.sample.y + 0.4, z: w.z }, 14, 6);
    w.yaw += w.w * dt; w.w *= Math.exp(-dt * (0.5 + 5 / (1 + w.v)));
    // falls on its side, bounces off the bar end once
    w.rv += w.side * Math.cos(w.roll) * 9 * dt + w.side * 6 * dt; w.roll += w.rv * dt; const flat = 1.36; if (Math.abs(w.roll) > flat) { w.roll = w.side * flat; if (Math.abs(w.rv) > 2) this.sparks.burst({ x: w.x, y: q.sample.y + 0.2, z: w.z }, 18, 5); w.rv *= -0.24; }
    w.pitch *= Math.exp(-dt * 4); const down = Math.abs(w.roll) / flat;
    const hole = this.pieces.sag(w.x, w.z); w.sink = (w.sink || 0) + clamp(hole - (w.sink || 0), -9 * dt, (3 + 9 * w.t) * dt); // drops, does not jump
    w.gy = this.track.heightAt(q.s) + crown(this.track, clamp(q.lateral, -this.track.halfWidth, this.track.halfWidth)) - w.sink; m.position.set(w.x, w.gy + w.rest * Math.min(1, down), w.z); m.rotation.set(w.pitch, w.yaw, -w.roll);
    if (down > 0.9 && w.v > 3 && Math.random() < dt * (14 + w.v)) { const a = w.yaw, e = (Math.random() - 0.4) * 1.2; this.sparks.burst({ x: w.x + Math.sin(a) * e, y: m.position.y - 0.12, z: w.z + Math.cos(a) * e }, 5, 2 + w.v * 0.12); }
    if (down > 0.9 && w.v > 4) this.dust.spawn({ x: w.x, y: m.position.y, z: w.z }, 0.35);
  }

  endRagdoll() {
    const g = this.playerRider.group;
    this.playerPM.chassis.add(g); // re-seat on the bike
    g.position.set(0, 0, 0); g.quaternion.identity(); g.scale.set(1, 1, 1);
    g.traverse((o) => { if (o.isMesh) o.frustumCulled = true; });
    this.ragdoll = null; this.wreck = null; this.playerMesh.visible = true; this.playerRide.reset(); this.playerMesh.rotation.set(0, this.player.heading, 0);
    this.snapCamera();
  }

  snapCamera() {
    const P = this.player;
    const v = this.eye.now, far = v.id === 'chase' || !v.d, d = far ? 8 : v.d[0];
    this.camera.position.set(
      P.x - Math.sin(P.heading) * d, P.y + (far ? 3.4 : v.h[0]), P.z - Math.cos(P.heading) * d);
    this.camera.lookAt(P.x, P.y + 1.2, P.z);
    this.fx.cut(); this.eye.cut(); this.camYaw = undefined;
  }

  updateCamera(dt) {
    const P = this.player, E = this.eye, top = E.now.id === 'top' && !this.fall, was = this._bolted; this._bolted = false;
    // you do not see your own helmet from inside it
    const head = this.playerRider.bones.head; this._headK ??= head.scale.x; head.scale.setScalar(E.now.inside && !this.btActive && !this.ragdoll ? 0.001 : this._headK);
    if (this.camera.near !== 0.1 && (E.now.d || (!top && (this.btActive || this.ragdoll)))) { this.camera.near = 0.1; this.camera.updateProjectionMatrix(); } // only the bolted views cut anything away

    // bullet time: camera whips round to the front, facing back down the road
    if (this.btActive && !top) {
      const tx = P.x + Math.sin(P.heading) * 6.0;
      const tz = P.z + Math.cos(P.heading) * 6.0;
      const ty = P.y + 2.3;
      const k = 1 - Math.exp(-dt * 26); // dt is slowed — snap around fast
      this.camera.position.x += (tx - this.camera.position.x) * k;
      this.camera.position.z += (tz - this.camera.position.z) * k;
      this.camera.position.y += (ty - this.camera.position.y) * k;
      this.camera.lookAt(P.x - Math.sin(P.heading) * 8, P.y + 1.0, P.z - Math.cos(P.heading) * 8);
      if (Math.abs(this.camera.fov - 58) > 0.2) {
        this.camera.fov = 58;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    if (this.ragdoll && this.fall) { // out over the drop, sinking after them but never as fast
      const F = this.fall, p = this.ragdoll.p.pelvis, c = this.camera.position, ca = Math.atan2(F.v.x, F.v.z), k = 1 - Math.exp(-dt * 3.2);
      if (F.px != null) { c.x += (p.x - F.px) * 0.94; c.z += (p.z - F.pz) * 0.94; } F.px = p.x; F.pz = p.z;
      c.x += (p.x - Math.sin(ca) * 4.4 - c.x) * k; c.z += (p.z - Math.cos(ca) * 4.4 - c.z) * k;
      c.y += (Math.max(F.top + 1.9 - (F.top - p.y) * 0.78, p.y + 2) - c.y) * k * 1.5; c.y = Math.max(c.y, this.below().ground(c.x, c.z) + 1.5, this.below().sea + 2.5);
      this._crashLook = (this._crashLook ?? new THREE.Vector3(p.x, p.y, p.z)).lerp(p, 1 - Math.exp(-dt * 12)); this.camera.lookAt(this._crashLook);
      return;
    }
    if (this.ragdoll && !top) { // stay with the rider, drop low, let the bike slide on
      const p = this.ragdoll.p.pelvis, w = this.wreck, k = 1 - Math.exp(-dt * 5), ca = w.dir, c = this.camera.position;
      c.x += Math.sin(ca) * w.v * dt * 0.9; c.z += Math.cos(ca) * w.v * dt * 0.9;
      c.x += (p.x - Math.sin(ca) * 5.4 - c.x) * k; c.z += (p.z - Math.cos(ca) * 5.4 - c.z) * k; c.y += (p.y + 1.7 - c.y) * k;
      this._crashLook = (this._crashLook ?? new THREE.Vector3(p.x, p.y, p.z)).lerp(p, 1 - Math.exp(-dt * 9)); this.camera.lookAt(this._crashLook);
      return;
    }
    this._crashLook = null;
    if (E.frame(dt)) { if (!was) this.fx.cut(); this._bolted = true; return; }
    const V = E.rig(dt); E.fresh = false;

    // low and close, pulling back and widening with speed — this is where
    // most of the sensation of speed comes from
    const frac = clamp(Math.abs(P.speed) / this.player.spec.topSpeed, 0, 1);
    const dist = V.d[0] + V.d[1] * frac;
    const height = V.h[0] + V.h[1] * frac;
    // carry the camera along with the bike first, then ease the remainder:
    // plain easing trails v/k metres behind, which at 200 km/h left the rider
    // a speck in the distance. A little of that lag is kept on purpose.
    const carry = P.speed * dt * (V.carry ?? 0.86);
    if (Math.abs(P.speed) > 1) {
      this.camera.position.x += Math.sin(P.heading - P.slip) * carry;
      this.camera.position.z += Math.cos(P.heading - P.slip) * carry;
    }
    // The camera follows the bike round, it is not bolted to it: you see the
    // bike roll and turn in first, then the view swings after it.
    const travel = P.heading - P.slip, turn = Math.atan2(Math.sin(travel - (this.camYaw ?? travel)), Math.cos(travel - (this.camYaw ?? travel)));
    this.camYaw = Math.abs(turn) > 1 ? travel : (this.camYaw ?? travel) + turn * (1 - Math.exp(-dt * 6.5));
    const cy = this.camYaw;
    const sx = -Math.cos(cy) * (V.side || 0), sz = Math.sin(cy) * (V.side || 0); // over the right shoulder
    const tx = P.x - Math.sin(cy) * dist + sx;
    const tz = P.z - Math.cos(cy) * dist + sz;
    const ty = P.y + height;
    const k = 1 - Math.exp(-dt * 6);
    this.camera.position.x += (tx - this.camera.position.x) * k;
    this.camera.position.z += (tz - this.camera.position.z) * k;
    this.camera.position.y += (ty - this.camera.position.y) * (1 - Math.exp(-dt * 4));
    this.camera.lookAt(
      P.x + Math.sin(cy) * V.ahead + sx,
      P.y + V.up + P.vy * 0.05,
      P.z + Math.cos(cy) * V.ahead + sz);
    this.camRoll = (this.camRoll || 0) + (P.visLean * V.roll - (this.camRoll || 0)) * (1 - Math.exp(-dt * 7));
    this.camera.rotation.z += this.camRoll; // subtle roll with the bike
    this.camKick = (this.camKick || 0) * Math.exp(-dt * 11); this.camera.rotation.x += this.camKick; // each shot lifts the picture
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.2);
      this.camera.rotation.z += (Math.random() - 0.5) * this.shake * 0.12;
      this.camera.rotation.x += (Math.random() - 0.5) * this.shake * 0.05;
    }
    // continuous vibration: creeps in past ~70% of top speed (the bars are
    // ALIVE up there) and rumbles hard off-road — pure sense-of-speed
    const vib = Math.max(0, frac - 0.68) * 0.9 +
      (!P.info.onRoad && Math.abs(P.speed) > 8 && !P.airborne ? 0.22 : 0);
    if (vib > 0 && !P.crashed) {
      this.camera.rotation.z += (Math.random() - 0.5) * vib * 0.02;
      this.camera.rotation.x += (Math.random() - 0.5) * vib * 0.012;
      this.camera.position.y += (Math.random() - 0.5) * vib * 0.05;
    }
    // FOV: widens with speed, plus a kick under hard acceleration (the
    // world stretches when the bike lunges) that eases back at cruise
    this._prevSpd = this._prevSpd ?? P.speed;
    const accel = (P.speed - this._prevSpd) / Math.max(dt, 0.001);
    this._prevSpd = P.speed;
    this._accelSm = (this._accelSm ?? 0) + (accel - (this._accelSm ?? 0)) * Math.min(1, dt * 2.5);
    const fov = V.fov[0] + V.fov[1] * frac + clamp(this._accelSm * 0.5, -3, 6);
    if (Math.abs(fov - this.camera.fov) > 0.2) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  updateHud(dt) {
    const h = this.hud;
    const P = this.player;
    if (this.raceT < 0) {
      h.mode = 'countdown';
      const c = Math.ceil(-this.raceT);
      h.countdown = c;
      if (c < this.lastBeep && c > 0) { this.audio.beep(440); this.lastBeep = c; }
    } else if (!h.finished) {
      if (h.mode === 'countdown') { this.audio.beep(880, 0.3); }
      h.mode = 'race';
      h.time = this.net?.over ? this.net.time ?? this.net.doneT : this.homeT ?? this.raceT;
    }
    h.speedKmh = Math.round(Math.abs(P.speed) * 3.6);
    h.gear = P.electric && !this.bikeDef.fluid ? 'E' : P.info.gear;
    h.rpm = this.revs;
    h.distKm = Math.min(this.playerProgress, this.track.finishS) / 1000;
    h.remainKm = Math.max(0, this.track.finishS - this.playerProgress) / 1000;
    if (this.pace) { h.best = this.pace.best?.t ?? null; h.gap = this.pace.gap; }
    h.airborne = P.airborne;
    h.wheelie = P.wheelie;

    let pos = 1;
    let remaining = 1;
    let up = null, down = null; // who is next up the road, and who is coming
    for (let i = 0; i < this.ais.length; i++) {
      const ai = this.ais[i];
      if (ai.eliminated) continue;
      remaining++;
      const gap = ai.progress - this.playerProgress;
      if (gap > 0) { pos++; if (!up || gap < up.gap) up = { i, gap }; }
      else if (!down || -gap < down.gap) down = { i, gap: -gap };
    }
    h.position = h.package?.home?.place ?? pos; // home: as you came over the line, whoever has rolled further since
    h.rivalUp = up; h.rivalDown = down;
    if (h.knockout) {
      h.knockout.nextIn = Math.max(0, Math.ceil(this.elimT));
      h.knockout.remaining = remaining;
      h.racers = remaining;
    }

    if (P.info.crashedNow) this.flash('YOU CRASHED!');
    else if (P.info.landed > 7) { this.flash('HARD LANDING'); this.audio.thud(0.8); this.audio.say('hurt', this.myVoice, 0.05); }
    if (h.messageT > 0) {
      h.messageT -= dt;
      if (h.messageT <= 0) h.message = '';
    }
    h.gunOut = this.gunOut;
    h.mouseX = this.input.mouse.x;
    h.mouseY = this.input.mouse.y;
    if (h.hitT > 0) h.hitT -= dt; if (h.mendT > 0) h.mendT -= dt;
    if (h.gunshipInfo && h.gunshipInfo.t > 0) {
      h.gunshipInfo.t -= dt;
      if (h.gunshipInfo.t <= 0) h.gunshipInfo = null;
    }
    if (h.launcherInfo && h.launcherInfo.t > 0) {
      h.launcherInfo.t -= dt;
      if (h.launcherInfo.t <= 0) h.launcherInfo = null;
    }
    h.stunT = this.player.stunTimer;
    h.bt = this.btActive; h.btTop = this.eye.now.id === 'top'; // from above nothing turns round
    h.btMeter = this.btMeter;
    h.btNo = this._btNo > 0; // pressed before it was ready
    h.btWait = Math.ceil((1 - this.btMeter) * 9 / this.focusMul);

    h.mini.player[0] = P.x; h.mini.player[1] = P.z;
    if (this.mode === 'package' && this.pkg) {
      h.mini.pkg = [this.pkgMesh.position.x, this.pkgMesh.position.z];
    }
    for (let i = 0; i < this.ais.length; i++) {
      const p = this.ais[i].pose();
      h.mini.ais[i][0] = p.x; h.mini.ais[i][1] = p.z;
    }
  }

  flash(msg) {
    this.hud.message = msg; this.hud.small = ''; this.hud.round = false;
    this.hud.messageT = 2.2;
  }

  // what went down, what it adds to the score, how many of its kind that makes in this
  // race, and under it how many there have ever been. Round numbers pay (tally.js)
  cash(what, k, n) {
    if (this.hud.finished) return; const T = TALLY[k], c = count(k), next = ahead(k, c.n);
    this.flash(`${what} · SCORE\u00a0+${PAY[k]} · ${n}\u00a0${n === 1 ? T.one : T.many}`);
    this.hud.small = `${c.n} IN ALL, ${c.perk ? `BONUS: ${c.perk.name} ${roman(c.perk.lvl)}, ${c.perk.text.toUpperCase()}` : c.boost ? 'ARMOUR, GUN AND BULLET TIME FULL' : `${next.perk ? 'BONUS' : 'REFILL'} AT ${next.at}`}`;
    this.hud.round = c.boost; if (!c.boost) return;
    if (c.perk) { this.perksWon = [...this.perksWon.filter((p) => p.k !== k), c.perk]; this.gain(T.mod(c.perk.lvl - 1), T.mod(c.perk.lvl)); }
    if (!this.playerDowned) { this.armor = this.armorMax; this.ammo = this.ammoMax; this.btMeter = 1; }
    this.hud.messageT = c.perk ? 4.5 : 3.5; this.audio.beep(980, 0.3);
  }
  // a perk goes up in the middle of a race, and counts from there
  gain(was, is) {
    if (is.plate) this.armorMax += is.plate - was.plate; if (is.breach) this.breachMul *= is.breach / was.breach; if (is.focus) { this.focusMul *= is.focus / was.focus; this.calm = calmOf(this.arms.focus, this.focusMul / (1 + 0.3 * this.fitted.focus)); }
    if (is.skyfire && !this.net) this.missileMul *= is.skyfire / was.skyfire; if (is.recharge) this.ammoRegen *= is.recharge / was.recharge; if (is.gunStun) this.gunStun *= is.gunStun / was.gunStun;
  }

  // What the engine is turning. On the grid the clutch is in, so it spins up
  // free, bounces off the limiter and drops back when you let go. After GO the
  // clutch slips for a moment before the road decides.
  updateRevs(dt) {
    const P = this.player, gas = this.input.state.throttle, was = this.revs; if (!(dt > 0)) return;
    if (P.electric) { this._revCut = 0; this._buzz = 0; this.revs += ((this.raceT < 0 ? gas * 0.16 : P.info.rpm) - this.revs) * (1 - Math.exp(-dt * 7)); return; } // nothing to rev: it only leans on the brake and hums
    if (this.raceT < 0) {
      this._revCut = Math.max(0, this._revCut - dt);
      const on = this._revCut > 0 ? 0 : gas;
      this.revs = clamp(on > this.revs ? Math.min(on, this.revs + 3.4 * on * (1 - 0.35 * this.revs) * dt) : this.revs - (this._revCut > 0 ? 3.2 : 0.5 + 1.3 * this.revs) * dt, 0.05, 1);
      if (this.revs > 0.96) { this._revCut = 0.055; this.audio.shiftCut(); }
    } else if (this.raceT < 1.5 && !P.crashed) {
      this._revCut = 0;
      const slip = gas > 0.5 ? 0.62 * (1 - this.raceT / 1.5) : 0;
      this.revs += (Math.max(P.info.rpm, slip) - this.revs) * (1 - Math.exp(-dt * (5 + 12 * this.raceT)));
    } else this.revs = P.info.rpm;
    // standing still, a blip twists the bike in its frame and the bars buzz
    const still = clamp(1 - Math.abs(P.speed) / 8, 0, 1);
    if (still > 0 && !P.crashed) this.playerRide.rock.v += clamp((this.revs - was) / dt, -3, 3) * 0.9 * still * dt;
    this._buzz = still * this.revs * (Math.random() - 0.5) * 0.004;
  }

  updateAudio() {
    const P = this.player;
    // quickshifter blip on upshifts under power
    if (P.info.gear > this._lastGear && this.input.state.throttle > 0.5 && !P.crashed) {
      this.audio.shiftCut();
    }
    this._lastGear = P.info.gear;
    this.audio.setEngine(this.revs, this._revCut > 0 ? 0 : this.input.state.throttle, P.info.gear,
      Math.min(1, Math.abs(P.speed) / 75));
    this.audio.setTunnel(this.track.tunnelAt(P.info.s));
    this.track.hum?.(this.audio, P.info.s); // a place with a sound of its own
    this.audio.setWind(Math.min(1, Math.abs(P.speed) / 78), this.player.draft || 0);

    // spatial: listener rides the camera; every AI bike is a positional drone
    this.audio.updateListener(this.eye.ear, this.eye.fwd);
    this.audio.ensureAIEngines(this.ais.length);
    for (let i = 0; i < this.ais.length; i++) {
      const p = this.ais[i].pose();
      const d = Math.hypot(p.x - this.player.x, p.z - this.player.z);
      this.audio.setAIEngine(
        i, p.x, p.y, p.z,
        clamp(this.ais[i].speed / this.ais[i].vmax, 0, 1),
        d < 180, this.ais[i].machine);
    }
    this.audio.setTyres(this.skids, this.eye.ear);
    // metal on the road after a fall, or on a barrier we are leaning along
    const w = this.wreck, down = P.crashed && w ? clamp(Math.abs(w.roll) / 1.2, 0, 1) * clamp(w.v / 26, 0, 1) : 0;
    const rub = !P.crashed && this._wallT > 0 ? 0.6 * clamp((Math.abs(P.speed) - 2) / 28, 0, 1) : 0;
    this.audio.setScrape(Math.max(down, rub));
  }

  computeMiniPath() {
    const pts = [];
    const step = Math.max(3, Math.round(this.track.N / 360));
    for (let i = 0; i < this.track.N; i += step) {
      pts.push([this.track.samples[i].x, this.track.samples[i].z]);
    }
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of pts) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
    const span = Math.max(maxX - minX, maxZ - minZ);
    const scale = 92 / span;
    const ox = (100 - (maxX - minX) * scale) / 2 - minX * scale;
    const oz = (100 - (maxZ - minZ) * scale) / 2 - minZ * scale;
    this.miniTransform = ([x, z]) => [x * scale + ox, z * scale + oz];
    return pts.map(this.miniTransform);
  }

  dispose() {
    if (Game.making === this) Game.making = null; this.renderer.setAnimationLoop(null); this.net?.dispose();
    this.input.detach();
    this.lost.dispose();
    this.audio.dispose();
    window.removeEventListener('resize', this._resize);
    window.removeEventListener('keydown', this._keydown);
    window.removeEventListener('keydown', this._gesture);
    window.removeEventListener('pointerdown', this._gesture);
    this.track.dispose();
    this.harm.dispose(); for (const m of [this.playerPM, ...this.aiMeshes]) m.double.dispose(); this.livery.dispose();
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); }
      }
    });
    this.renderer.domElement.removeEventListener('webglcontextlost', this._dark); retire(this.renderer);
  }
}

// -------------------------------------------------------------- light trails

// Akira streak: a ribbon of recent taillight positions, additive-blended,
// fading by age via vertex COLOR (darker = more transparent under additive
// blending, so no shader needed). Runs on game-time, so bullet time leaves
// the streaks hanging in the air. Everybody's streak lies in one mesh.
class LightTrails {
  constructor(scene, list) { // [colour, life, points] for each
    const n = list.reduce((a, l) => a + l[2], 0), geo = (this.geo = new THREE.BufferGeometry()), idx = [];
    this.pos = new Float32Array(n * 6); this.col = new Float32Array(n * 6);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.all = []; let at = 0; for (const [color, life, max] of list) { for (let i = 0; i < max - 1; i++) { const a = (at + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } this.all.push(new LightTrail(this, at, color, life, max)); at += max; }
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  // after the last of them has moved
  send() { let on = false; for (const t of this.all) if (t.n > 1) { on = true; break; } this.mesh.visible = on; if (on) this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true; }
}
class LightTrail {
  constructor(home, at, color, life, max) { this.home = home; this.o = at * 6; this.life = life; this.max = max; this.color = new THREE.Color(color); this.p = new Float32Array(max * 5); this.i = 0; this.n = 0; this.drawn = 0; }

  clear() { this.n = 0; this.update(0); }

  push(x, y, z, t, intensity) { const p = this.p, o = this.i * 5; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = t; p[o + 4] = intensity; this.i = (this.i + 1) % this.max; if (this.n < this.max) this.n++; }

  update(now) {
    const { p, max, color: C } = this, P = this.home.pos, Q = this.home.col; while (this.n && now - p[((this.i - this.n + max) % max) * 5 + 3] > this.life) this.n--;
    const n = this.n < 2 ? 0 : this.n; if (!n && !this.drawn) return; let o = this.o;
    for (let k = 0; k < n; k++, o += 6) {
      const q = ((this.i - n + k + max) % max) * 5, fade = Math.pow(Math.max(0, 1 - (now - p[q + 3]) / this.life), 1.6) * p[q + 4];
      P[o] = P[o + 3] = p[q]; P[o + 1] = p[q + 1] + 0.02; P[o + 4] = p[q + 1] - 0.02; P[o + 2] = P[o + 5] = p[q + 2];
      Q[o] = Q[o + 3] = C.r * fade; Q[o + 1] = Q[o + 4] = C.g * fade; Q[o + 2] = Q[o + 5] = C.b * fade;
    }
    for (let k = n; k < Math.max(this.drawn, n + 1) && k < max; k++, o += 6) for (let h = 0; h < 6; h++) { P[o + h] = n ? P[this.o + (n - 1) * 6 + h] : 0; Q[o + h] = 0; } // the rest folds up into its last point
    this.drawn = n;
  }
}

// -------------------------------------------------------------- dust

class DustParticles {
  constructor(scene, color, opts = {}) {
    this.count = opts.count || 180;
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.count * 3);
    this.vel = new Float32Array(this.count * 3);
    this.life = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) this.pos[i * 3 + 1] = -999;
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mat = new THREE.PointsMaterial({
      color, size: opts.size || 0.55, transparent: true,
      opacity: opts.opacity || 0.55, depthWrite: false,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      map: opts.map || softDotTexture(), // soft puffs unless told otherwise
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.next = 0;
    this.burstLife = opts.burstLife || 0.45; // ± ~35%
    this.gravity = opts.gravity ?? 2.5;      // negative = buoyant (smoke)
    this.burstScale = opts.burstScale || 1;  // quantity multiplier for burst()
  }

  // radial explosion (bullet impacts): particles fly out in a sphere
  burst(at, n, speed) {
    n = Math.round(n * this.burstScale);
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.count;
      this.pos[i * 3] = at.x;
      this.pos[i * 3 + 1] = at.y;
      this.pos[i * 3 + 2] = at.z;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const v = speed * (0.4 + Math.random() * 0.6);
      this.vel[i * 3] = Math.sin(ph) * Math.cos(th) * v;
      this.vel[i * 3 + 1] = Math.abs(Math.cos(ph)) * v;
      this.vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * v;
      this.life[i] = this.burstLife * (0.65 + Math.random() * 0.7);
    }
  }

  spawn(at, intensity) {
    const n = Math.ceil(intensity * 3);
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.count;
      this.pos[i * 3] = at.x + (Math.random() - 0.5) * 0.5;
      this.pos[i * 3 + 1] = at.y;
      this.pos[i * 3 + 2] = at.z + (Math.random() - 0.5) * 0.5;
      this.vel[i * 3] = (Math.random() - 0.5) * 2.5;
      this.vel[i * 3 + 1] = 1.2 + Math.random() * 2;
      this.vel[i * 3 + 2] = (Math.random() - 0.5) * 2.5;
      this.life[i] = 0.7 + Math.random() * 0.5;
    }
  }

  update(dt) {
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.vel[i * 3 + 1] -= this.gravity * dt;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

export function formatTime(t) {
  if (t == null) return '—';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}'${s.toFixed(2).padStart(5, '0')}"`;
}
