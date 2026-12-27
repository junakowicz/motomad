import * as THREE from 'three';
import { gunship, launcher, drone, rocketGeo, ironMat } from './hardware.js';
import { maskMotion } from './materials.js';
import { CONVOY } from './convoy.js';

// Attack helicopter: hunts the pack from the air at bike pace, strafing
// across the road and firing the same slow lead-aimed rockets as the
// roadside launcher towers (via LauncherBattery.fireRocket). Twelve pistol
// hits and it plummets, detonating on ground impact. Game owns targeting,
// firing and blast damage; this class owns the mesh, flight and hit points.
// It comes in visits of STAY seconds, when AirPatrol (hunter.js) calls it in.
const STAY = 15;

export class GunshipSquad {
  constructor(scene, track, count = 2) {
    this.scene = scene;
    this.track = track;
    this.list = [];
    for (let i = 0; i < count; i++) {
      const v = this.buildGunship(i);
      // both ships hold station AHEAD of the player, inside their own
      // 45-130 m firing band, lobbing rockets back at the oncoming pack
      v.leadBase = i === 0 ? 60 : 95;
      v.s = 0;
      v.lateral = 0;
      v.worldY = 60; // starts high, descends into the fight
      v.alt = 9 + i * 1.5;
      v.phase = i * 2.1;
      v.phaseAlt = i * 1.3;
      v.roll = 0;
      v.maxHp = 12;
      v.hp = 12;
      v.dead = false;
      v.falling = false;
      v.flying = true;
      v.vy = 0;
      v.deadT = 0;
      v.burnT = 0;
      v.gunCd = 5 + i * 2;
      v.justCrashed = false;
      v.target = null;
      this.list.push(v);
      scene.add(v.mesh);
    }
    this.resetAll();
  }

  buildGunship() { const v = gunship(); maskMotion(v.mesh); return v; }

  // follow: somebody else decides where it is (net/race.js); only its fall is ours
  update(dt, playerS, racing, pace = null) {
    const L = this.track.length;
    // player's along-track speed, for station-keeping feed-forward
    const playerV = pace ?? (this.prevPlayerS != null
      ? clamp((playerS - this.prevPlayerS) / dt, 0, 90) : 0);
    this.prevPlayerS = playerS;
    for (const v of this.list) {
      v.clock += dt;
      if (this.follow && !v.dead && !v.falling && !this.follow(v, dt)) continue;
      if (v.mode === 'wait') {
        if (!racing || (v.wait -= dt) > 0 || playerS > L - 500 || this.roof(playerS, playerS + 250)) continue;
        this.enter(v, playerS);
      }
      // rotors keep spinning until it hits the ground
      if (!v.dead || v.falling) {
        v.rotor.rotation.y += 42 * dt;
        v.tailRotor.rotation.x += 55 * dt;
      }

      if (v.falling) {
        // shot down: plummet, spinning, until it meets the road
        v.vy -= 22 * dt;
        v.worldY += v.vy * dt;
        v.s = Math.min(v.s + v.speed * dt, L - 10);
        v.speed *= 0.98;
        v.mesh.rotation.y += 7 * dt;
        v.mesh.rotation.z = Math.min(v.mesh.rotation.z + 1.6 * dt, 1.3);
        v.mesh.rotation.x = Math.min(v.mesh.rotation.x + 0.9 * dt, 0.7);
        const sm = this.track.interpAt(v.s);
        if (v.worldY <= sm.y + 0.4) {
          v.worldY = sm.y + 0.4;
          v.falling = false;
          v.flying = false;
          v.dead = true;
          v.justCrashed = true; // Game reads this to detonate + score
          v.deadT = 26;
          v.burnT = 9;
          for (const e of v.mats) e.m.color.setHex(0x141414);
        }
        const smp = this.track.interpAt(v.s);
        v.mesh.position.set(smp.x + smp.nx * v.lateral, v.worldY, smp.z + smp.nz * v.lateral);
        continue;
      }

      if (v.dead) {
        // burning wreck on the road
        v.deadT -= dt;
        if (v.deadT <= 0) {
          this.park(v);
          v.hp = v.maxHp;
          continue;
        }
        const sm = this.track.interpAt(v.s);
        v.mesh.position.set(sm.x + sm.nx * v.lateral, v.worldY, sm.z + sm.nz * v.lateral);
        continue;
      }

      if (this.follow) continue;
      // --- alive: hunt the player's track position at bike pace
      v.phase += dt * 0.7;
      v.phaseAlt += dt * 1.3;
      if (v.mode === 'on' && (v.clock > STAY || playerS > L - 260)) { v.mode = 'out'; v.outT = 0; v.target = null; }
      if (v.mode === 'out' && (v.outT += dt) > 5) { this.park(v); continue; } // keeps its damage
      // A->B stage: hold station ahead of the player at firing distance,
      // but never past the finish
      const away = v.mode === 'out' ? v.outT : 0;
      const targetS = Math.min(playerS + v.leadBase + away * 45, L - 90);
      const gap = targetS - v.s;
      // match the player's pace + close the gap: holds the lead distance
      // steady instead of orbiting it. Tops out around 260 km/h.
      v.speed = clamp(playerV + gap * 0.6, 4, away ? 100 : 72);
      v.s = Math.min(Math.max(v.s + v.speed * dt, 0), L - 12);

      // strafe across the road, banking into the slide
      const halfW = this.track.halfWidth;
      const targetLat = Math.sin(v.phase) * (halfW + 3);
      const prevLat = v.lateral;
      v.lateral += (targetLat - v.lateral) * Math.min(1, dt * 2);
      const latVel = (v.lateral - prevLat) / dt;
      v.roll += (clamp(-latVel * 0.05, -0.5, 0.5) - v.roll) * Math.min(1, dt * 4);

      // descend from the spawn height, then bob
      const sm = this.track.interpAt(v.s);
      const cruiseY = sm.y + v.alt + Math.sin(v.phaseAlt) * 1.2 + away * 13;
      v.worldY += (cruiseY - v.worldY) * Math.min(1, dt * 1.5);

      v.mesh.position.set(sm.x + sm.nx * v.lateral, v.worldY, sm.z + sm.nz * v.lateral);
      v.mesh.rotation.set(0.06, sm.angle, v.roll);
    }
  }

  // called by Game on the 12th hit: begin the death plunge
  startFalling(v) {
    if (v.dead || v.falling) return;
    v.falling = true;
    v.vy = 1.5; // slight pop, then gravity takes over
    v.target = null;
  }

  roof(a, b) {
    for (let s = a; s <= b; s += 20) if (this.track.isInTunnel(s)) return true;
    return false;
  }

  // out of sight until its next visit
  park(v) {
    Object.assign(v, {
      mode: 'wait', wait: Infinity, dead: false, falling: false, flying: true, vy: 0, burnT: 0, deadT: 0,
      justCrashed: false, target: null, roll: 0, speed: 0,
    });
    v.mesh.visible = false;
    v.mesh.rotation.set(0, 0, 0);
    for (const e of v.mats) e.m.color.setHex(e.hex);
  }

  // drops in from above, well up the road
  enter(v, playerS) {
    v.mode = 'on';
    v.clock = 0;
    v.s = Math.min(playerS + 170, this.track.length - 200);
    v.lateral = 0;
    v.worldY = this.track.interpAt(v.s).y + 50;
    v.gunCd = 3;
    v.mesh.visible = true;
  }

  resetAll() {
    this.list.forEach((v, i) => {
      v.hp = v.maxHp;
      v.phase = i * 2.1;
      v.phaseAlt = i * 1.3;
      v.clock = 0;
      this.park(v);
    });
  }
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// The convoy: tankers, army trucks, scrap haulers and armour rolling the
// stage as moving hazards. Each kind is built once and takes turns on the
// road. Game owns the explosion effects and blast damage; this class owns
// movement, meshes and hit points.

export class TankerFleet {
  constructor(scene, track, count = 4) {
    this.scene = scene;
    this.track = track;
    this.list = [];
    for (let i = 0; i < count; i++) {
      this.list.push({ s: 0, lateral: i % 2 === 0 ? -2.7 : 2.7, dead: false, deadT: 0, burnT: 0 });
    }
    this.garage = CONVOY.map((k, n) => {
      const b = k.build(); b.mesh.visible = false; scene.add(b.mesh); return { k, n, ...b };
    });
    this.resetAll();
  }

  // roll the next kind out of the garage into this slot, or a certain one
  dress(v, n = null) {
    if (v.unit) { v.unit.mesh.visible = false; this.garage.push(v.unit); }
    const u = v.unit = this.garage.splice(n === null ? 0 : Math.max(0, this.garage.findIndex((q) => q.n === n)), 1)[0];
    v.mesh = u.mesh; v.mats = u.mats; v.kind = u.k; v.name = u.k.name;
    v.hp = u.k.hp; v.speed = u.k.v; v.dead = false; v.burnT = 0;
    v.mesh.visible = true; v.mesh.rotation.z = 0;
    for (const e of v.mats) e.m.color.setHex(e.hex);
  }

  // clock: several computers show the same convoy, so where a truck is hangs on
  // the time alone, and only one of them (not `puppet`) sends new ones out
  update(dt, playerS, clock = null) {
    this.clock = clock;
    for (const v of this.list) {
      if (v.dead) {
        v.deadT -= dt;
        if (v.deadT <= 0) this.respawn(v, playerS);
      } else {
        v.s = clock === null ? v.s + v.speed * dt : v.s0 + v.speed * (clock - v.t0);
        if (v.s > this.track.length - 60) this.respawn(v, playerS);
      }
      const sm = this.track.interpAt(v.s);
      v.mesh.position.set(sm.x + sm.nx * v.lateral, sm.y, sm.z + sm.nz * v.lateral);
      v.mesh.rotation.y = sm.angle;
    }
  }

  // charred wreck; Game handles the pyrotechnics
  wreck(v) {
    v.dead = true;
    v.deadT = 25;
    v.burnT = 7;
    v.speed = 0;
    v.mesh.rotation.z = 0.12;
    for (const e of v.mats) e.m.color.setHex(0x181818);
  }

  // the very truck another computer has sent out
  lay(v, { n, s, t, gen = 0 }) {
    this.dress(v, n); Object.assign(v, { s, s0: s, t0: t, gen }); if (v.lane !== undefined) v.lateral = v.lane;
  }
  respawn(v, playerS) {
    if (this.puppet) { v.s = Math.min(v.s, this.track.length - 60); return; }
    const L = this.track.length;
    v.s = Math.min(playerS + 350 + Math.random() * 400, L - 150);
    if (v.s < playerS + 60) v.s = Math.min(playerS + 120, L - 100);
    this.dress(v); v.s0 = v.s; v.t0 = this.clock ?? 0; v.gen = (v.gen || 0) + 1; this.onSend?.(v);
  }

  resetAll() {
    for (const v of this.list) if (v.unit) { v.unit.mesh.visible = false; this.garage.push(v.unit); v.unit = null; }
    for (let i = this.garage.length - 1; i > 0; i--) { // a different convoy every race
      const j = Math.floor(Math.random() * (i + 1));
      [this.garage[i], this.garage[j]] = [this.garage[j], this.garage[i]];
    }
    for (let i = 0; i < this.list.length; i++) {
      this.list[i].s = this.list[i].s0 = ((i + 0.6) / this.list.length) * this.track.length; this.list[i].t0 = -3.7; this.list[i].gen = 0;
      this.dress(this.list[i]);
    }
  }
}

// Static rocket emplacements dug in by the roadside, just past the barriers.
// Each one tracks the player, lead-aims and fires a SLOW rocket — no homing,
// so a decisive turn after the launch warning makes it sail past. Two pistol
// hits kill an emplacement for the rest of the stage (they never respawn —
// an A->B road you only ride once). Game owns launch warnings, smoke trails
// and blast damage; this class owns meshes, aiming, cooldowns and rocket
// kinematics.
const ROCKET_SPEED = 31.5; // m/s (~113 km/h): slow enough to outride and outturn
const ROCKET_LIFE = 12;    // enough for a full-range (~300 m) flight
const ROCKET_TURN = 0.85;  // rad/s of homing: a ~37 m turning circle — lazy

export class LauncherBattery {
  constructor(scene, track, max = Infinity) { // max: quiet roads have few or none (threat.js)
    this.scene = scene;
    this.track = track;
    this.list = [];
    this.rockets = [];
    this.events = []; // {type:'launch'|'burst', x,y,z} drained by Game each frame
    this.rocketGeo = null;

    // one emplacement every ~750 m, alternating sides, never inside a
    // tunnel or on a bridge (nudge downstream until clear)
    const L = track.length;
    let idx = 0;
    const gap = max < 99 ? (L - 1070) / max : 750;
    for (let s0 = 620 + (max < 99 ? gap / 2 : 0); s0 < L - 450; s0 += gap) {
      let s = s0 + (((idx * 7919) % 13) / 13 - 0.5) * 160;
      let tries = 0;
      while ((track.isInTunnel(s) || track.isOnBridge(s)) && tries++ < 8) s += 70;
      if (track.isInTunnel(s) || track.isOnBridge(s)) continue;
      const side = idx % 2 === 0 ? 1 : -1;
      const sm = track.interpAt(s);
      const lat = ((sm.wallD || track.wallDist) + 3.4) * side;
      const v = this.buildLauncher(idx);
      v.s = s;
      v.side = side;
      v.lateral = lat; // shared hazard loop reads this (far outside the road)
      v.mesh.position.set(sm.x + sm.nx * lat, sm.y - 0.12, sm.z + sm.nz * lat);
      // face the road so the tubes read as a threat even before they turn
      v.mesh.rotation.y = sm.angle + (Math.PI / 2) * side;
      v.baseYaw = v.mesh.rotation.y;
      v.headPos = new THREE.Vector3(
        v.mesh.position.x, v.mesh.position.y + 5.0, v.mesh.position.z);
      v.maxHp = 2;
      v.hp = 2;
      v.dead = false;
      v.burnT = 0;
      v.cd = 1.5 + (idx % 3) * 1.1; // stagger the first volley
      v.burstLeft = 0;
      this.list.push(v);
      scene.add(v.mesh);
      idx++;
    }
  }

  buildLauncher() { return launcher(); }

  // target: {x, y, z, vx, vz, valid} — the player (tower aiming/lead), or a list
  // of them when several people ride: every tower minds the one closest to it.
  // riders: [{x, y, z}] — every live bike; rockets lazily home on the
  // nearest one and their proximity fuse checks all of them.
  update(dt, targets, firing, riders = [], rateMul = 1) {
    this.clock = (this.clock || 0) + dt;
    for (const v of this.list) {
      if (v.dead) continue;
      let target = targets;
      if (Array.isArray(targets)) { target = targets[0]; let d = Infinity; for (const t of targets) { const q = (t.x - v.headPos.x) ** 2 + (t.z - v.headPos.z) ** 2 + (t.valid ? 0 : 1e6); if (q < d) { d = q; target = t; } } }
      // beacon blink: visible-from-afar warning light
      v.beacon.scale.setScalar(Math.sin(this.clock * 5 + v.s) > 0 ? 1.4 : 0.6);
      // cooldowns always run — a tower must be READY when a 280 km/h bike
      // blows through its 150 m firing window. rateMul is the difficulty
      // dial: 0 freezes the towers entirely.
      v.cd -= dt * rateMul;
      const hp = v.headPos;
      const dx = target.x - hp.x, dz = target.z - hp.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 500) continue; // start pre-aiming well before the band

      // slew the head onto the player (world yaw -> local head yaw)
      const wantYaw = Math.atan2(dx, dz) - v.baseYaw;
      let dyaw = wantYaw - v.head.rotation.y;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      v.head.rotation.y += clamp(dyaw, -2.2 * dt, 2.2 * dt);
      // pitch the tubes at the target height
      const wantPitch = clamp(Math.atan2(hp.y - (target.y + 0.8), dist), -0.5, 0.35);
      v.head.rotation.x += (wantPitch - v.head.rotation.x) * Math.min(1, dt * 3);

      const aimed = Math.abs(dyaw) < 0.25;
      // long-range only: rockets need >= ~2.2 s of flight so there is always
      // time to see the warning and swerve; inside 100 m they hold fire.
      // Fire pattern: bursts of 3 rockets 0.3 s apart, then a 3 s pause.
      if (firing && target.valid && aimed && v.cd <= 0 && dist > 100 && dist < 250) {
        if (v.burstLeft <= 0) v.burstLeft = 3;
        this.launch(v, target);
        v.burstLeft--;
        v.cd = v.burstLeft > 0 ? 0.3 : 3.0;
      }
    }

    // rockets: lazy homing toward the nearest bike, proximity fuse on any
    // bike, contact fuse on the ground
    const UP = new THREE.Vector3(0, 1, 0);
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= dt;

      // nearest live bike to this rocket
      let nb = null, nd2 = Infinity;
      for (const b of riders) {
        const dx = b.x - r.pos.x, dy = (b.y + 0.8) - r.pos.y, dz = b.z - r.pos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < nd2) { nd2 = d2; nb = b; }
      }

      // LAZY tracking: gently bend toward the nearest bike, but only while
      // it is still in front of the rocket — once overflown it never loops
      // back. Tracking also cuts out inside 12 m: the terminal stretch is
      // pure ballistics, so a late juke beats it and it can't micro-correct
      // onto a swerving bike at the end
      if (nb && nd2 < 110 * 110 && nd2 > 12 * 12) {
        const want = new THREE.Vector3(
          nb.x - r.pos.x, (nb.y + 0.8) - r.pos.y, nb.z - r.pos.z);
        if (want.dot(r.vel) > 0) {
          want.normalize();
          const dir = r.vel.clone().normalize();
          const angle = dir.angleTo(want);
          const maxTurn = ROCKET_TURN * dt;
          if (angle > 1e-4) {
            dir.lerp(want, Math.min(1, maxTurn / angle)).normalize();
            r.vel.copy(dir).multiplyScalar(ROCKET_SPEED);
            r.mesh.quaternion.setFromUnitVectors(UP, dir);
          }
        }
      }

      const px = r.pos.x, py = r.pos.y, pz = r.pos.z;
      r.pos.addScaledVector(r.vel, dt);
      r.mesh.position.copy(r.pos);
      // tight proximity fuse, swept over this frame's flight segment so a
      // head-on closing speed can't step across the tiny fuse sphere
      let near = false;
      if (nb) {
        const sx = r.pos.x - px, sy = r.pos.y - py, sz = r.pos.z - pz;
        const wx = nb.x - px, wy = (nb.y + 0.8) - py, wz = nb.z - pz;
        const segLen2 = sx * sx + sy * sy + sz * sz;
        const tt = segLen2 > 0 ? clamp((wx * sx + wy * sy + wz * sz) / segLen2, 0, 1) : 0;
        const cx = wx - sx * tt, cy = wy - sy * tt, cz = wz - sz * tt;
        near = cx * cx + cy * cy + cz * cz < 1.1 * 1.1;
      }
      const q = this.track.nearest(r.pos.x, r.pos.z, r.hint);
      r.hint = q.index;
      const groundY = Math.abs(q.lateral) < this.track.halfWidth + 30
        ? q.sample.y : q.sample.y - 2;
      if (near || r.life <= 0 || r.pos.y <= groundY + 0.35) {
        this.events.push({ type: 'burst', x: r.pos.x, y: Math.max(r.pos.y, groundY + 0.4), z: r.pos.z });
        this.scene.remove(r.mesh);
        this.rockets.splice(i, 1);
      }
    }
  }

  launch(v, target) {
    v.mesh.updateWorldMatrix(true, true);
    const muzzle = new THREE.Vector3();
    v.muzzles[v.nextTube].getWorldPosition(muzzle);
    v.nextTube = (v.nextTube + 1) % v.muzzles.length;
    this.fireRocket(muzzle, target);
  }

  // shared by the towers AND the gunships — one rocket model everywhere.
  // target: {x, y, z, vx, vz, atPlayer?}; atPlayer=false suppresses the
  // player-facing warning flash in Game.
  fireRocket(muzzle, target) {
    // lead-aim: solve |P + V t| = c t for the intercept time, then fly
    // STRAIGHT there — the whole point is that changing course after the
    // launch makes the rocket miss
    const px = target.x - muzzle.x, py = (target.y + 0.8) - muzzle.y, pz = target.z - muzzle.z;
    const a = target.vx * target.vx + target.vz * target.vz - ROCKET_SPEED * ROCKET_SPEED;
    const b = 2 * (px * target.vx + pz * target.vz);
    const c = px * px + py * py + pz * pz;
    let t = 1.2;
    const disc = b * b - 4 * a * c;
    if (Math.abs(a) > 1e-4 && disc > 0) {
      const rt = Math.sqrt(disc);
      const t1 = (-b - rt) / (2 * a), t2 = (-b + rt) / (2 * a);
      t = Math.min(t1 > 0.05 ? t1 : Infinity, t2 > 0.05 ? t2 : Infinity);
      if (!isFinite(t)) t = 1.2;
      t = clamp(t, 0.3, 10); // slow rockets at long range need long leads
    }
    const aim = new THREE.Vector3(
      px + target.vx * t, py, pz + target.vz * t).normalize();
    this.onFire?.(this.fly(muzzle, aim.multiplyScalar(ROCKET_SPEED), target.atPlayer !== false), target);
  }

  // one rocket on its way
  fly(muzzle, vel, atPlayer) {
    if (!this.rocketGeo) {
      this.rocketGeo = rocketGeo();
      this.flameMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(9, 3.6, 0.8), transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
    }
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(this.rocketGeo.geometry, this.rocketGeo.material));
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 5), this.flameMat);
    flame.position.y = -0.08;
    grp.add(flame);
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vel.clone().normalize());
    grp.position.copy(muzzle);
    this.scene.add(grp);
    const r = { mesh: grp, pos: muzzle.clone(), vel, life: ROCKET_LIFE, hint: null };
    this.rockets.push(r);
    this.events.push({ type: 'launch', x: muzzle.x, y: muzzle.y, z: muzzle.z, atPlayer });
    return r;
  }

  // second pistol hit: dead for the rest of the stage
  wreck(v) {
    v.dead = true;
    v.burnT = 8;
    v.beacon.scale.setScalar(0.6); // warning light dies with it
    v.head.rotation.x = 0.55; // tubes knocked skyward
    v.head.rotation.z = 0.3;
    for (const e of v.mats) e.m.color.setHex(0x181818);
  }

  clearRockets() {
    for (const r of this.rockets) this.scene.remove(r.mesh);
    this.rockets.length = 0;
    this.events.length = 0;
  }

  resetAll() {
    this.clearRockets();
    for (let i = 0; i < this.list.length; i++) {
      const v = this.list[i];
      v.hp = v.maxHp;
      v.dead = false;
      v.burnT = 0;
      v.cd = 1.5 + (i % 3) * 1.1;
      v.burstLeft = 0;
      v.head.rotation.set(0, 0, 0);
      for (const e of v.mats) e.m.color.setHex(e.hex);
    }
  }
}

// ---------------------------------------------------------------------------
// DroneSwarm — quad-rotor bomb drones that shadow the rider pack from ~13 m
// up and roll grenades onto whoever is underneath. Slow drift, audible rotor
// position, and a blinking belly light telegraph the next drop; grenades
// fall ballistically so speed changes dodge them. Three pistol rounds each.
// ---------------------------------------------------------------------------

export class DroneSwarm {
  constructor(scene, track, n = 2) {
    this.scene = scene;
    this.track = track;
    this.list = [];
    this.nades = [];
    this.events = [];
    const iron = ironMat(1.5);
    for (let i = 0; i < n; i++) {
      const { grp, rotors } = drone(iron); grp.scale.setScalar(1.35);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5),
        new THREE.MeshBasicMaterial({ color: 0xff2820 }));
      eye.position.y = -0.24;
      grp.add(eye);
      scene.add(grp);
      this.list.push({
        mesh: grp, rotors, eye,
        s: 40 + i * 55, lateral: (i % 2 ? 2.5 : -2.5), alt: 12.5 + i * 1.5,
        hp: 3, maxHp: 3, dead: false,
        dropCd: 4 + Math.random() * 3, phase: Math.random() * 9,
      });
    }
    this.nadeGeo = new THREE.SphereGeometry(0.13, 7, 6);
    this.nadeMat = new THREE.MeshStandardMaterial({ color: 0x35452c, roughness: 0.6, metalness: 0.4 });
  }

  // one grenade on its way down
  drop(p, vel) {
    const mesh = new THREE.Mesh(this.nadeGeo, this.nadeMat);
    mesh.position.copy(p);
    this.scene.add(mesh);
    this.nades.push({ mesh, pos: mesh.position, vel: vel.clone(), hint: 0 });
    this.events.push({ type: 'drop', x: p.x, y: p.y, z: p.z });
  }

  reset() {
    for (let i = 0; i < this.list.length; i++) {
      const d = this.list[i];
      d.dead = false;
      d.hp = d.maxHp;
      d.mesh.visible = true;
      d.high = 0;
      d.s = 40 + i * 55;
      d.dropCd = 4 + Math.random() * 3;
    }
    for (const nd of this.nades) this.scene.remove(nd.mesh);
    this.nades.length = 0;
    this.events.length = 0;
  }

  update(dt, riders, playerS, active, rateMul = 1) {
    const t = performance.now() / 1000;
    for (const d of this.list) {
      if (d.dead) { // on a drone contract somebody keeps sending up replacements
        if (!this.relief || (d.backT -= dt) > 0) continue;
        d.dead = false; d.hp = d.maxHp; d.mesh.visible = true; d.high = 26; d.s = playerS + 70 + this.list.indexOf(d) * 45; d.dropCd = 5 + Math.random() * 3;
      }
      d.high = Math.max(0, (d.high || 0) - dt * 11);
      d.phase += dt;
      // shadow the pack: hold a slot ahead of the player, weave gently
      const k = this.list.indexOf(d), wantS = (typeof playerS === 'function' ? playerS(k) : playerS) + 25 + k * 45;
      if (this.follow) this.follow(d, dt); else d.s += clamp(wantS - d.s, -14 * dt, 20 * dt);
      d.lateral = Math.sin(d.phase * 0.45) * 3.2;
      const sm = this.track.interpAt(d.s);
      const bob = Math.sin(d.phase * 1.7) * 0.4;
      d.mesh.position.set(
        sm.x + sm.nx * d.lateral,
        sm.y + d.alt + d.high + bob,
        sm.z + sm.nz * d.lateral);
      d.mesh.rotation.y = sm.angle;
      d.mesh.rotation.z = Math.sin(d.phase * 0.9) * 0.08;
      for (const r of d.rotors) r.rotation.y += dt * 40;
      // belly light blinks faster as the drop comes due
      d.eye.material.color.setHex(
        Math.sin(t * (d.dropCd < 1.2 ? 22 : 6)) > 0 ? 0xff2820 : 0x551008);

      d.dropCd -= dt * rateMul; if (this.follow) continue;
      if (d.dropCd <= 0 && active) {
        // only bomb when somebody is actually underneath-ish
        let below = false;
        for (const b of riders) {
          const dx = b.x - d.mesh.position.x, dz = b.z - d.mesh.position.z;
          if (dx * dx + dz * dz < 30 * 30) { below = true; break; }
        }
        d.dropCd = 3.6 + Math.random() * 2.6;
        if (below) {
          const p = d.mesh.position.clone(), vel = new THREE.Vector3((Math.random() - 0.5) * 1.5, -1.5, (Math.random() - 0.5) * 1.5); p.y -= 0.3;
          this.drop(p, vel); this.onDrop?.(p, vel);
        }
      }
    }

    // grenades: pure ballistics — a burst on the deck or against a bike
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const nd = this.nades[i];
      nd.vel.y -= 9.81 * dt;
      nd.pos.addScaledVector(nd.vel, dt);
      nd.mesh.rotation.x += dt * 7;
      let hit = false;
      for (const b of riders) {
        const dx = b.x - nd.pos.x, dy = (b.y + 0.8) - nd.pos.y, dz = b.z - nd.pos.z;
        if (dx * dx + dy * dy + dz * dz < 1.4 * 1.4) { hit = true; break; }
      }
      const q = this.track.nearest(nd.pos.x, nd.pos.z, nd.hint);
      nd.hint = q.index;
      if (hit || nd.pos.y <= q.sample.y + 0.25) {
        this.events.push({
          type: 'boom',
          x: nd.pos.x, y: Math.max(nd.pos.y, q.sample.y + 0.3), z: nd.pos.z,
        });
        this.scene.remove(nd.mesh);
        this.nades.splice(i, 1);
      }
    }
  }
}
