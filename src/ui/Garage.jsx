import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { loadCareer, buyUpgrade, UPGRADES } from '../game/career.js';
import { WEAPONS, UNIQUES, DAMAGE_TYPES, gunModel, loadArsenal, buyOrUpgrade, equipWeapon, upgradeCost, BIKE_GUNS, LOST, fitBikeGun, fittedBikeGun } from '../game/weapons.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SurfaceBakery } from '../game/surfaces.js';
import { shared, skin } from '../game/materials.js';
import { createBikeMesh, applyGearVisuals } from '../game/bikeMesh.js';
import { RideBody } from '../game/ride.js';
import { getBike } from '../game/bikes.js';
import { SWATCHES, loadStyle, saveStyle, styledColors, playerLook } from '../game/style.js';
import { BODY } from '../game/physique.js';
import { SETTLEMENTS, loadRpg } from '../game/rpg.js';
import { wares } from '../game/wares.js';
import { lentTo } from '../game/faction.js';
import { PartRows, cap, gunKind, gunPic } from './Parts.jsx';
import { fitPixels } from '../game/settings.js';
import { room, useLevel, levelOf } from '../game/detail.js';
import { grunge } from './grunge.js';
import { play } from './uiSound.js';
import { isTouchDevice } from './TouchControls.jsx';
import './menu.css';
import './garage.css';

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
    const floor = slab('aggregate', 30, 16, 1.4); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.03; slab('brick', 30, 9, 4.6).position.set(0, 4.2, -3.4);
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
    this.pm.group.traverse((o) => { o.geometry?.dispose(); if (o.material) mats.add(o.material); }); mats.forEach((m) => m.dispose?.()); this.pm = null;
  }
  setBike(bikeId, career, arsenal, style) {
    this.drop(); const b = getBike(bikeId), pm = (this.pm = createBikeMesh(styledColors(b.colors), b.style, 7, playerLook()));
    const id = arsenal.owned[arsenal.equipped] ? arsenal.equipped : 'pistol';
    this.gear = { weaponId: gunModel(id), weaponLvl: arsenal.owned[id] || 1, armourLvl: career.upgrades.armour, engineLvl: career.upgrades.engine, upgrades: career.upgrades, auto: fittedBikeGun(arsenal) };
    this.dress();
    this.scene.add(pm.group); pm.group.updateMatrixWorld(true); this.ride = new RideBody(pm); this.ride.aimPt.set(-1.2, 1.75, 6); this.ride.wantGun = this.gun;
    for (let i = 0; i < 90; i++) this.ride.update(1 / 60, STILL);
    pm.group.rotation.y = this.spin;
  }
  // the gun picked on the board, bought or not: { weaponId, weaponLvl } or { auto }, null for what is really carried
  tryOn(gear) { this.trial = gear; if (this.pm) this.dress(); }
  dress() {
    applyGearVisuals(this.pm, { ...this.gear, ...this.trial });
    this.pm.group.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  }
  face(a) { this.want = a; } // swing round to show one side; a drag takes over
  drag(dx) { this.want = null; this.spin += dx * 0.009; this.spinV = dx * 0.1; this.idle = 1.5; }
  frame() {
    const now = performance.now(); if (now - this.last < this.room.gap) return; const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; if (!this.pm) return;
    this.idle -= dt; this.spinV *= Math.exp(-3 * dt); this.spin += this.spinV * dt * (this.idle < 1.45 ? 1 : 0) + (this.idle < 0 && this.want == null ? 0.3 * dt : 0);
    if (this.want != null) this.spin += Math.atan2(Math.sin(this.want - this.spin), Math.cos(this.want - this.spin)) * (1 - Math.exp(-4 * dt));
    this.ride.wantGun = this.gun; const g = this.pm.group; g.rotation.y = 0; g.updateMatrixWorld(true); this.ride.update(dt, STILL); g.rotation.y = this.spin;
    this.renderer.render(this.scene, this.cam);
  }
  dispose() {
    this.renderer.setAnimationLoop(null); window.removeEventListener('resize', this._size); this.drop(); this.bakery.dispose(); this.env.dispose(); shared.grime.value = null;
    this.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    // dispose() alone never frees the context slot (r166)
    this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove();
  }
}
const STILL = { speed: 0, lean: 0, yaw: 0, top: 65, onRoad: true, look: 0 };

const TABS = [['parts', 'UPGRADES'], ['guns', 'GUNS'], ['relics', 'RELICS'], ['paint', 'PAINT'], ['rider', 'RIDER']];
export const SLOTS = [['body', 'BODYWORK'], ['accent', 'TRIM'], ['helmet', 'HELMET'], ['rider', 'LEATHERS']];
export const FORM = [['sex', 'BODY'], ['frame', 'BUILD'], ['height', 'HEIGHT'], ['hair', 'BRAID'], ['scarf', 'SCARF']];
const hexed = (n) => '#' + n.toString(16).padStart(6, '0');
const gunStats = (s) => [['DAMAGE', s.pellets > 1 ? `${s.dmg} × ${s.pellets}` : s.dmg], ['SHOTS A SECOND', (1 / s.cd).toFixed(1)], ['CHARGE A SHOT', s.cost], ...(s.boom ? [['BLAST', `${s.blast} m`]] : [])];
const Key = ({ k, children }) => <span className="mm-key"><b>{k}</b>{children}</span>;

// Spend race earnings on the machine, the leathers and the hardware.
export default function Garage({ onBack, bikeId = 'mx250' }) {
  const mount = useRef(null), shop = useRef(null), drag = useRef(null), listEl = useRef(null);
  const [career, setCareer] = useState(loadCareer), [arsenal, setArsenal] = useState(loadArsenal), [style, setStyle] = useState(loadStyle);
  const [tab, setTab] = useState('parts'), [sel, setSel] = useState(0), [tier, setTier] = useState(null), [failed, setFailed] = useState(false);
  const kit = useMemo(grunge, []), touch = useMemo(isTouchDevice, []);

  useEffect(() => {
    let w = null; try { w = shop.current = new Workshop(mount.current); } catch (e) { console.warn('workshop unavailable', e); setFailed(true); }
    if (import.meta.env.DEV) window.__shop = w;
    return () => { w?.dispose(); shop.current = null; };
  }, []);
  useEffect(() => { shop.current?.setBike(bikeId, career, arsenal, style); }, [bikeId, career, arsenal, style]);

  const rpg = useMemo(loadRpg, []), shelf = useMemo(() => wares(rpg), [rpg]);
  // one of each: a gun with a rider of yours comes back the moment you carry it, and goes back to them when you put it down
  const held = (slot, id, on) => { const n = !on && lentTo(rpg, slot, id); return n ? { note: `WITH ${n}`, say: ` ${cap(n)} has it now. Take it and ${cap(n)} rides without it.`, take: 'TAKE IT BACK' } : { say: '' }; };
  const rows = useMemo(() => {
    if (tab === 'parts') return Object.entries(UPGRADES).map(([id, d]) => {
      const lvl = career.upgrades[id] || 0, max = d.costs.length, cost = lvl < max ? d.costs[lvl] : null;
      return { id, name: d.name, text: d.desc.replace(/^./, (c) => c.toUpperCase()) + '.', kind: id, lvl, max, note: cost == null ? 'MAX' : cost, tierNote: (v) => (v > lvl ? `${d.costs[v - 1]} PTS` : v === lvl ? 'FITTED' : 'OWNED'),
        acts: [cost == null ? { label: 'FULLY UPGRADED', off: true } : { label: `UPGRADE, ${cost} PTS`, cost, test: `buy-${id}`, go: () => { const c = buyUpgrade(id); if (c) setCareer(c); return !!c; } }] };
    });
    if (tab === 'guns') return [...Object.entries(WEAPONS).map(([id, d]) => {
      const lvl = arsenal.owned[id] || 0, max = d.levels.length, cost = !lvl ? d.price : lvl < max ? upgradeCost(id, lvl) : null, on = lvl > 0 && arsenal.equipped === id;
      const buy = cost == null ? { label: 'FULLY UPGRADED', off: true } : { label: `${lvl ? 'POWER UP' : 'BUY'}, ${cost} PTS`, cost, test: `weapon-${id}`, go: () => { const r = buyOrUpgrade(id); if (r) { setArsenal(r.arsenal); setCareer(r.career); } return !!r; } };
      const h = held('gun', id, on), take = { label: h.take || 'CARRY THIS GUN', go: () => { const a = equipWeapon(id); if (a) setArsenal({ ...a }); return !!a; }, test: `equip-${id}` };
      return { id, sec: 'hand', name: d.name, text: d.blurb + h.say, kind: `w:${id}`, lvl, max, on, note: on ? 'CARRIED' : h.note ? h.note : cost == null ? 'MAX' : cost, stats: (v) => gunStats(d.levels[v - 1]), tierNote: (v) => (v > lvl ? 'LOCKED' : v === lvl ? 'OWNED' : ''), acts: lvl && !on ? [take, buy] : [buy] };
    }), ...Object.entries(LOST).map(([id, g]) => { // you aim, they do the rest; built and tuned in one town, like the ones on the bike
      const w = shelf.find((x) => x.id === id), lvl = arsenal.owned[id] || 0, on = lvl > 0 && arsenal.equipped === id, town = SETTLEMENTS[g.town].name, h = held('gun', id, on), who = cap(w.who.name), hunt = !lvl && w.known && w.left > 0;
      return { id, sec: 'lost', name: g.name, dim: !lvl, tint: g.color, text: `${hunt ? '' : `${g.blurb} `}${g.does}.${lvl ? h.say || (lvl < 3 ? ` They can make it better in ${town}.` : '') : !w.known ? ' It is built to order, from parts you have to find.' : hunt ? ` ${who} needs:` : ` You have every part. ${who} is waiting.`}`, need: hunt ? id : null, kind: gunKind(id), lvl, max: 3, on, note: on ? 'CARRIED' : h.note || (lvl ? 'OWNED' : town),
        tierNote: (v) => (v === lvl ? 'YOURS' : ''), stats: (v) => gunStats(g.levels[v - 1]),
        acts: hunt ? [] : [!lvl ? { label: `BUILT ONLY IN ${town}`, off: true } : on ? { label: 'CARRIED', off: true } : { label: h.take || 'CARRY THIS GUN', test: `equip-${id}`, go: () => { const a = equipWeapon(id); if (a) setArsenal({ ...a }); return !!a; } }] };
    }), ...Object.entries(BIKE_GUNS).map(([id, g]) => { // looks after itself; built and tuned out there, only fitted here
      const w = shelf.find((x) => x.id === id), lvl = arsenal.mounts[id] || 0, on = lvl > 0 && arsenal.mount === id, town = SETTLEMENTS[g.town].name, h = held('mount', id, on);
      const put = (want) => { const a = fitBikeGun(want); if (a) setArsenal({ ...a }); return !!a; };
      return { id, sec: 'bike', name: g.name, dim: !lvl, tint: g.color, text: `${!lvl && w.known && w.left ? '' : `${g.blurb} `}${g.does}.${lvl ? h.say || (lvl < 3 ? ` They can make it faster in ${town}.` : '') : !w.known ? ' It is built to order, from parts you have to find.' : w.left ? ` ${cap(w.who.name)} needs:` : ` You have every part. ${cap(w.who.name)} is waiting.`}`, need: !lvl && w.known && w.left > 0 ? id : null, kind: `a:${id}`, lvl, max: 3, on, note: on ? 'FITTED' : h.note || (lvl ? 'OWNED' : town),
        tierNote: (v) => (v === lvl ? 'YOURS' : ''), stats: (v) => [['TYPE', g.what.toUpperCase()], ['A SHOT EVERY', `${g.cd[v - 1]} s`], ['DAMAGE', g.dmg], ['REACH', `${g.range} m`]],
        acts: !lvl && w.known && w.left ? [] : [!lvl ? { label: `BUILT ONLY IN ${town}`, off: true } : on ? { label: 'TAKE IT OFF', test: `unmount-${id}`, go: () => put(null) } : { label: h.take ? 'TAKE IT BACK AND FIT IT' : 'FIT TO THE BIKE', test: `mount-${id}`, go: () => put(id) }] };
    })];
    if (tab === 'relics') return Object.entries(UNIQUES).map(([id, u]) => {
      const own = !!arsenal.owned[id], on = own && arsenal.equipped === id, h = held('gun', id, on), dt = DAMAGE_TYPES[u.damageType], base = WEAPONS[u.base].name.toLowerCase();
      return { id, name: own ? u.name : 'UNKNOWN', dim: !own, tint: dt.color, note: on ? 'CARRIED' : (own && h.note) || dt.name, on, one: own ? `w:${u.base}` : null, stats: own ? () => gunStats(u.stats) : null,
        text: own ? u.blurb + h.say : `A ${base} that never came off a line. They talk about it in ${SETTLEMENTS[u.home].name}. Never sold: seasoned riders are paid with it, on contracts that end there.`,
        acts: own ? [on ? { label: 'CARRIED', off: true } : { label: h.take || 'CARRY THIS GUN', test: `equip-${id}`, go: () => { const a = equipWeapon(id); if (a) setArsenal({ ...a }); return !!a; } }] : [] };
    });
    if (tab === 'rider') return FORM.map(([id, name]) => ({ id, name, opts: BODY[id], def: id === 'sex' ? 'm' : BODY[id][0][0] === null ? null : 'mid' }));
    return SLOTS.map(([id, name]) => ({ id, name, def: null, opts: [[null, 'STOCK'], ...SWATCHES[id].map((h) => [h])] }));
  }, [tab, career, arsenal]);
  const onBike = tab === 'guns' && rows[sel]?.sec === 'bike';
  useEffect(() => { if (!shop.current) return; shop.current.gun = tab === 'relics' || (tab === 'guns' && !onBike); shop.current.face(onBike ? -0.95 : null); }, [tab, onBike]);
  const picks = tab === 'paint' || tab === 'rider';
  const row = rows[Math.max(0, sel)] || rows[0], view = tier ?? Math.min(row.max || 1, Math.max(1, row.lvl || 1));

  // whatever is picked is on the bike or in the hand, at the level picked; a relic nobody has seen stays a secret
  const [slot, tried] = tab === 'guns' ? [row.sec === 'bike' ? 'auto' : 'gun', row.id] : tab === 'relics' && row.one ? ['gun', row.id] : [null, null];
  useEffect(() => { shop.current?.tryOn(slot === 'auto' ? { auto: { id: tried, lvl: view } } : slot === 'gun' ? { weaponId: gunModel(tried), weaponLvl: tab === 'relics' ? 3 : view } : null); }, [tab, slot, tried, view]);

  const goTab = (d) => { play('pick'); setTab(TABS[(TABS.findIndex((t) => t[0] === tab) + d + TABS.length) % TABS.length][0]); setSel((s) => (s < 0 ? -1 : 0)); setTier(null); };
  const pick = (i) => { if (i === sel) return; play('move'); setSel(i); setTier(null); };
  const act = (a) => { if (!a || a.off || (a.cost != null && career.points < a.cost)) { play('back'); return; } if (a.go()) play('launch'); setTier(null); };
  const paint = (slot, hex) => { play('move'); const st = { ...style, [slot]: hex }; saveStyle(st); setStyle(st); };
  const leave = () => { play('back'); onBack(); };

  const keys = useRef(null);
  keys.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = { ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', Enter: 'ok', ' ': 'ok', Escape: 'esc', Backspace: 'esc' }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!k || (k === 'ok' && document.activeElement?.matches?.('.mm button:focus-visible'))) return;
    e.preventDefault(); const side = k === 'l' ? -1 : 1;
    if (k === 'esc') leave();
    else if (k === 'u' || k === 'd') { const lo = picks ? -1 : 0, n = rows.length - lo; pick(((sel - lo + (k === 'd' ? 1 : -1) + n) % n) + lo); }
    else if (k !== 'ok') { if (picks && sel >= 0) { const all = row.opts.map((o) => o[0]), i = Math.max(0, all.indexOf(style[row.id] ?? row.def)); paint(row.id, all[(i + side + all.length) % all.length]); } else goTab(side); }
    else if (row.acts && !e.repeat) act(row.acts[0]);
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  useEffect(() => { listEl.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [sel, tab]);
  const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(); };

  return (
    <div className="mm gx ready" style={kit.vars}>
      <div className={`mm-scene ${failed ? 'none' : ''}`} ref={mount} onPointerDown={(e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current != null) { shop.current?.drag(e.clientX - drag.current); drag.current = e.clientX; } }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />
      <div className="mm-shade" /><div className="mm-grain" />
      <header className="gx-top">
        <button className="mm-back" onClick={press(leave)} data-testid="garage-back"><i>‹</i> MENU</button>
        <h2 className="mm-title">GARAGE</h2>
      </header>
      <div className="mm-pts" data-testid="points"><b>{career.points.toLocaleString('en-US')}</b><span>PTS</span></div>

      <div className={`gx-board ${tab === 'guns' && row.sec === 'bike' ? 'long' : ''}`}>
        <div className={`gx-tabs ${sel < 0 ? 'focus' : ''}`}>
          {TABS.map(([id, name]) => <button key={id} className={`mm-pick ${tab === id ? 'on' : ''}`} data-testid={`tab-${id}`} onClick={press(() => { if (id !== tab) { play('pick'); setTab(id); setSel(0); setTier(null); } })}>{name}</button>)}
        </div>

        {!picks ? (
          <>
            {row.sec && (
              <div className="gx-secs">
                {[['hand', 'IN YOUR HAND', 'you aim'], ['lost', 'LOST AND FOUND', 'you aim, roughly'], ['bike', 'ON THE BIKE', 'aims by itself']].map(([id, name, how]) => <button key={id} className={row.sec === id ? 'on' : ''} data-testid={`sec-${id}`} onClick={press(() => { if (row.sec !== id) pick(rows.findIndex((r) => r.sec === id)); })}><b>{name}</b><span>{how}</span></button>)}
              </div>
            )}
            <div className="gx-list" ref={listEl} key={`${tab}${row.sec || ''}`}>
              {rows.map((r, i) => r.sec === row.sec && (
                <button key={r.id} className={`gx-row ${i === sel ? 'on' : ''} ${r.dim ? 'dim' : ''}`} style={{ '--i': i % 5 }} onClick={press(() => pick(i))}>
                  {r.tint && <u style={{ background: r.tint }} />}<b>{r.name}</b>
                  {r.max && !r.dim && !String(r.note).startsWith('WITH ') && <i>{Array.from({ length: r.max }, (_, n) => <s key={n} className={n < r.lvl ? 'on' : ''} />)}</i>}
                  <span className={typeof r.note === 'number' && career.points < r.note ? 'poor' : ''}>{typeof r.note === 'number' ? r.note || 'FREE' : r.note}</span>
                </button>
              ))}
            </div>
            <div className="mm-sheet gx-item" key={`${tab}${row.id}`}>
              <p>{row.text}</p>
              {row.need && <PartRows item={row.need} rpg={rpg} />}
              {row.max && (
                <div className={`gx-tiers ${row.need || row.sec === 'lost' ? 'low' : ''}`}>
                  {Array.from({ length: row.max }, (_, n) => n + 1).map((v) => (
                    <button key={v} className={`${v === view ? 'on' : ''} ${v > row.lvl ? 'locked' : ''}`} onClick={press(() => { play('move'); setTier(v); })}>
                      <img src={gunPic(row.kind, v, 0.45 + v * 0.3)} alt="" draggable={false} /><b>MK{v}</b><span>{row.tierNote(v)}</span>
                    </button>
                  ))}
                </div>
              )}
              {row.one && <img className="gx-one" src={gunPic(row.one, 3, 1.15)} alt="" draggable={false} />}
              {row.stats && <dl>{row.stats(view).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
              {row.acts.length > 0 && <div className="gx-acts">{row.acts.map((a, i) => <button key={a.label} data-testid={a.test} className={`gx-act ${i === 0 && !a.off ? 'hot' : ''} ${a.off || (a.cost != null && career.points < a.cost) ? 'no' : ''}`} onClick={press(() => act(a))}>{a.label}{a.cost != null && career.points < a.cost && <small>{a.cost - career.points} short</small>}</button>)}</div>}
            </div>
          </>
        ) : (
          <div className="mm-sheet gx-paint" key={tab}>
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
      {!touch && <footer className="mm-keys gx-keys"><Key k="←→">{picks && sel >= 0 ? (tab === 'paint' ? 'Colour' : 'Change') : 'Section'}</Key><Key k="↑↓">Select</Key>{!picks && <Key k="ENTER">{tab === 'relics' ? 'Carry' : row.sec === 'bike' ? 'Fit or take off' : 'Buy or carry'}</Key>}<Key k="DRAG">Turn</Key><Key k="ESC">Menu</Key></footer>}
    </div>
  );
}
