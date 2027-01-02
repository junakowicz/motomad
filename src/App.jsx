import React, { Suspense, lazy, useEffect, useState } from 'react';
import MainMenu from './ui/MainMenu.jsx';
import RaceScreen from './ui/RaceScreen.jsx';
import Garage from './ui/Garage.jsx';
import RiderSetup from './ui/RiderSetup.jsx';
import HubScreen from './ui/HubScreen.jsx';
import WorldMap from './ui/WorldMap.jsx';
import ArenaScreen from './ui/ArenaScreen.jsx';
import Fps from './ui/Fps.jsx';
import { SeasonEnd } from './ui/Season.jsx';
import Lan, { Arrival, SharedTable, useRoom } from './ui/Lan.jsx';
import { loadRpg, saveRpg, applyLegResult, perkMods, SETTLEMENTS } from './game/rpg.js';
import { goIn } from './game/life.js';
import { loadTowns, townsHere } from './game/rider.js';
import { loadProfile, saveProfile } from './game/profile.js';
import { StartScreen, IdleWatch } from './ui/Cabinet.jsx';
import { isCabinet, setCabinet, newPlayer } from './game/cabinet.js';
import { arenaState } from './game/bosses.js';
import { BACK } from './ui/renew.js';
import { begin, nextRace } from './game/season.js';
import { loadCareer } from './game/career.js';
import { equipWeapon, loadArsenal } from './game/weapons.js';
import { lineup, notYours } from './game/faction.js';
import { bestOn } from './game/best.js';
import { pending } from './game/brawl/road.js';
import { RoadScreen } from './ui/RoadDoor.jsx'; // whoever stands in the road
import { hauling, haulsHere } from './game/haul.js';
import { Haul } from './ui/HaulDoor.jsx'; // a job over several roads
import { hosted } from './game/net/link.js';
import { count, forgetMe, place, takeHash } from './game/net/travel.js';
import { canChange, lastGame, playGame, settle, watch } from './game/games.js';

// whatever is full of townspeople waits for them (rider.js). As a rule they are here long before you are
function Towns({ children }) {
  const [here, set] = useState(townsHere);
  useEffect(() => { if (here) return; let off = false, t = 0; const go = () => loadTowns().then(() => !off && set(true), (e) => { console.error('the people of the towns failed to load', e); if (!off) t = setTimeout(go, 1500); }); go(); return () => { off = true; clearTimeout(t); }; }, []);
  return here ? children : <div className="race-screen" />;
}
const BrawlScreen = lazy(() => import('./ui/BrawlScreen.jsx')); // the pit is a file of its own: nobody waits for it who never goes in (HubScreen fetches it before it sends you)

const TRIAL = import.meta.env.DEV && /^#arena=(\w+)/.exec(window.location.hash)?.[1]; // #arena=ember goes straight in, and saves nothing
const PIT = import.meta.env.DEV && /^#brawl=(\w+)(?:\.(\d))?(?:\.(\d+))?/.exec(window.location.hash); // #brawl=ember.2 is the third fight of that pit, and saves nothing either

settle(); // a change of games that was cut short, before anything is read
const CAME = takeHash(), CALL = CAME?.what === 'join' ? CAME.text : null; // a rider from another page, or their pay: out of the address bar before anything else happens
const NEAR = !!place(window.location.host, 80); // only a page on this very network can be one that hosts races

// The machine around the game. A new `run` throws the whole session away, so
// nothing from one player reaches the next.
export default function App() {
  const [run, setRun] = useState({ n: 0, service: false, to: CALL ? 'lan' : BACK, call: CALL }), [at, setAt] = useState(null), cabinet = isCabinet();
  const [came, setCame] = useState(CALL ? null : CAME), [host, setHost] = useState(NEAR ? undefined : null); // host: what hosted() says, undefined until it has
  const restart = (service = false, to = null) => setRun((r) => ({ n: r.n + 1, service, to }));
  useEffect(() => { // F2: the operator's way to settings
    const f = (e) => { if (e.key === 'F2' && !e.repeat && isCabinet()) { e.preventDefault(); restart(true); } };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, []);
  useEffect(() => { if (NEAR) hosted().then(setHost); }, []);
  useEffect(() => watch(() => window.location.reload()), []); // another window plays another game now
  useEffect(() => { // a visitor's pay is counted as it comes in; and an address opened on top of this page starts it anew
    const iv = setInterval(count, 1000), f = () => { if (/^#(rider|home|lan|join)=/.test(window.location.hash)) window.location.reload(); };
    window.addEventListener('hashchange', f); return () => { clearInterval(iv); window.removeEventListener('hashchange', f); };
  }, []);
  const fresh = () => { forgetMe(); newPlayer(); restart(); };
  if (host === undefined) return null;
  if (came) return <><Arrival came={came} onDone={(to) => { setCame(null); restart(false, to || 'home'); }} /><Fps /></>;
  return (
    <>
      <Session key={run.n} cabinet={cabinet} service={run.service} to={run.to} call={run.call} host={host} onScreen={setAt} onNewPlayer={fresh} onChanged={() => restart(false, 'lan')} onCabinet={(on) => { if (setCabinet(on)) forgetMe(); restart(false, 'home'); }} />
      <Fps />
      {cabinet && at !== 'start' && at !== 'together' && <IdleWatch key={`idle${run.n}`} limit={at === 'lan' ? 600 : undefined} onIdle={fresh} />}
    </>
  );
}

function Session({ cabinet, service, to, call, host, onScreen, onNewPlayer, onChanged, onCabinet }) {
  const open = !!host && !host.shut; // people come to this address to ride together
  const again = (to === 'arena' || to === 'townvisit') && !!loadProfile().name; // this page had to be loaded anew, and you stood there
  const first = () => (again ? (to === 'arena' && arenaState(loadRpg(), loadRpg().location).state !== 'shut' ? 'arena' : 'townvisit') : to === 'lan' || (open && !cabinet && to !== 'home') ? 'lan' : loadProfile().name ? 'menu' : cabinet ? 'start' : 'setup'); // no name yet: first run
  const [solo, setSolo] = useState(false); // into the pit without your riders
  const [screen, setScreen] = useState(() => (service ? 'menu' : TRIAL ? 'arena' : PIT ? 'brawl' : first()));
  // the line to the others lives here, so that it survives the lobby, the race and the garage in between
  const room = useRoom(() => setScreen('lanrace'), call), [calling, setCalling] = useState(!!call), // calling: came with the number of a room
     together = screen === 'lanrace' || (!!room.link && room.crowd > 1);
  useEffect(() => { onScreen(together ? 'together' : screen); }, [screen, together, onScreen]);
  const [bikeId, setBike] = useState(() => loadProfile().bike);
  const setBikeId = (id) => { saveProfile({ bike: id }); setBike(id); };
  const [fromMap, setFromMap] = useState(false), [page, setPage] = useState('machine'); // the garage was opened on the wasteland map ('world') or in a town ('townvisit'), and goes back there; the page it opens on
  const [hunting, setHunting] = useState(false); // into town with the gun already out
  const [stopped, setStopped] = useState(false); // somebody is in the road between the results and the town
  const [met, setMet] = useState(null); // who you are back in front of, out of the pit: { town, id, how, top }
  const [trackId, setTrackId] = useState('riviera');
  const [season, setSeason] = useState(null); // the race of a championship that is on: nextRace in season.js
  const [raceMode, setRaceMode] = useState('race'); // 'race' | 'knockout' | 'package'
  // RPG layer: persistent rider + the leg currently being ridden
  const [rpg, setRpg] = useState(() => { const s = loadRpg(); if (notYours(s, loadArsenal())) equipWeapon('pistol'); return s; }); // a gun you lent stays with who has it
  const [rpgLeg, setRpgLeg] = useState(null); // { road, contract }
  const [lastLeg, setLastLeg] = useState(null);

  const startSingle = () => {
    setSeason(null);
    setRpgLeg(null);
    setRaceMode('race');
    setScreen('race');
  };

  // wasteland travel: the leg IS the stage; delivery contracts ride package mode
  const startHaul = (T) => { const s = haulsHere().begin(rpg, T, { bike: bikeId, here: rpg.location }); setRpgLeg(null); setLastLeg(null); setHunting(false); setMet(null); saveRpg(s); setRpg(s); }; // and from here on Haul.jsx has the screen
  const gridOf = (road, contract, bike) => lineup(rpg, contract, { career: loadCareer(), arsenal: loadArsenal(), bikeId: bike, trackId: road.trackId });
  // another bike for the race that is loading. The job stays, and so does everybody on the road, but one of your riders may have to give the bike back
  const swapBike = (id) => { setBikeId(id); setRpgLeg((l) => l && { ...l, grid: gridOf(l.road, l.contract, id) }); };
  const startLeg = (road, contract) => {
    setSeason(null);
    // capture the origin now — rpg.location moves as soon as the leg is
    // applied, but the banners and remount key must stay stable
    // who is on it is settled here too: your riders come as they are equipped now
    const grid = gridOf(road, contract, bikeId);
    setRpgLeg({ road, contract, grid, best: bestOn(rpg, road), from: rpg.location, seq: Date.now() });
    setRaceMode(contract && contract.type === 'delivery' ? 'package' : 'race');
    setScreen('race');
  };

  const finishLeg = (results, earned) => {
    if (!rpgLeg) return;
    const { state, summary } = applyLegResult(rpg, rpgLeg, results, earned);
    setRpg(state);
    setLastLeg({ ...summary, seq: rpgLeg.seq });
  };

  const startKnockout = () => {
    setSeason(null);
    setRpgLeg(null);
    setRaceMode('knockout');
    setScreen('race');
  };

  const startPackage = () => {
    setSeason(null);
    setRaceMode('package');
    setScreen('race');
  };

  // the championship keeps its own save; what comes next is always read from there
  const rideSeason = (kind) => {
    const next = nextRace(kind);
    setRpgLeg(null); setRaceMode('race'); setSeason(next || { kind });
    setScreen(next ? 'race' : 'champion');
  };

  const activeTrack = season ? season.trackId : trackId;

  if (screen === 'start') return <StartScreen onStart={() => setScreen('setup')} />;

  if (screen === 'setup') {
    const old = !loadProfile().name && canChange() && lastGame(); // a new game may be called off as long as it has no rider
    return <RiderSetup first={!loadProfile().name} onCancel={old ? () => { if (playGame(old.id)) window.location.reload(); } : null} bikeId={bikeId} onBike={setBikeId} onDone={() => setScreen(room.link || open || calling ? 'lan' : 'menu')} />;
  }

  // in the middle of a long haul there is no map, no town and no garage, only the haul. The menu and the races from it are always open
  if (['world', 'townvisit', 'garage', 'hub', 'arena', 'brawl'].includes(screen) && !TRIAL && !PIT && hauling(rpg)) return <Towns><Suspense fallback={<div className="race-screen" />}><Haul rpg={rpg} setRpg={setRpg} bikeId={bikeId} onOut={() => setScreen('menu')} onDone={() => { setRpgLeg(null); setLastLeg(null); setStopped(false); setHunting(false); setMet(null); setScreen('world'); }} /></Suspense></Towns>;

  if (screen === 'garage') {
    return <Garage saves={!room.link} back={{ world: 'MAP', townvisit: 'TOWN' }[fromMap]} bikeId={bikeId} onBike={setBikeId} onWorld={() => { room.leave(); setRpg(loadRpg()); setFromMap(false); setScreen('world'); }} onBack={() => { setRpg(loadRpg()); setFromMap(false); setScreen(fromMap || (room.link ? 'lan' : 'menu')); }}
      page={page} onTown={room.link ? null : (to) => { const s = loadRpg(); setRpg(s); setFromMap(false); setHunting(false); setMet(to ? { town: s.location, sent: true, ...to } : null); setScreen('townvisit'); }} />; // into the town you last stood in, without a ride; somebody with no save yet stands in the first one
  }

  if (screen === 'lan') {
    return (
      <Lan link={room.link} host={host} straight={open || calling || (to === 'lan' && !call)} called={calling} onAim={room.aim} onSit={room.sit} onGarage={() => { setPage('machine'); setScreen('garage'); }}
        onRider={(who) => (who === 'changed' ? onChanged() : setScreen('setup'))} onBack={(way) => { room.leave(); setCalling(false); if (!way) setScreen(loadProfile().name ? 'menu' : 'setup'); }} />
    );
  }

  if (screen === 'lanrace' && room.net) {
    const { setup } = room.net, out = () => { room.drop(); setScreen('lan'); };
    return <RaceScreen key={`lan${setup.seed}`} bikeId={bikeId} trackId={setup.trackId} net={{ ...room.net, onFinished: room.done, onNext: () => setScreen(room.net.after && room.net.after !== room.net.season ? 'lantable' : 'lan') }} onExit={out} />;
  }

  if (screen === 'lantable' && room.net) return <SharedTable season={room.net.after} link={room.link} onDone={() => setScreen('lan')} />;

  if (screen === 'hub') {
    return <Towns><HubScreen rpg={rpg} setRpg={setRpg} bikeId={bikeId} onBike={setBikeId} onExit={() => setScreen('menu')} /></Towns>;
  }

  if ((screen === 'world' || screen === 'townvisit') && (stopped || pending(rpg))) return <Towns><Suspense fallback={<div className="race-screen" />}><RoadScreen rpg={rpg} setRpg={setRpg} bikeId={bikeId} onStart={() => setStopped(true)} onDone={(m) => { setStopped(false); if (m?.stand) { setHunting(false); setMet({ town: m.stand, how: m.how, stand: 1, after: m.after }); setScreen('townvisit'); } else if (m?.banner) { setHunting(false); setScreen('townvisit'); } }} /></Suspense></Towns>;

  if (screen === 'world') {
    return (
      <WorldMap
        bikeId={bikeId}
        rpg={rpg}
        setRpg={setRpg}
        lastLeg={lastLeg}
        onRide={startLeg}
        onHaul={startHaul}
        onArena={() => setScreen('arena')}
        onGarage={() => { setFromMap('world'); setPage('machine'); setScreen('garage'); }}
        onVisit={(_, hunt) => { setHunting(!!hunt); setScreen('townvisit'); }}
        onExit={() => { setRpgLeg(null); setScreen('menu'); }}
      />
    );
  }

  if (screen === 'brawl') { // the pit: won, lost or left, back in front of whoever sent you
    return <Towns><Suspense fallback={<div className="race-screen" />}><BrawlScreen town={PIT ? PIT[1] : rpg.location} alone={solo} trial={PIT && { rung: +(PIT[2] || 0), seed: PIT[3] ? +PIT[3] : undefined }} bikeId={bikeId} rpg={rpg} setRpg={setRpg} onDone={(m) => { setHunting(false); setMet(m); setScreen('townvisit'); }} /></Suspense></Towns>;
  }

  if (screen === 'arena') { // won, lost or left: back to the town it belongs to
    return <Towns><ArenaScreen town={TRIAL || rpg.location} trial={!!TRIAL} bikeId={bikeId} rpg={rpg} setRpg={setRpg} onDone={() => { setHunting(false); setScreen('townvisit'); }} /></Towns>;
  }

  if (screen === 'townvisit') {
    const s0 = SETTLEMENTS[rpg.location];
    return <Towns><HubScreen hunting={hunting} rpg={rpg} setRpg={setRpg} townId={rpg.location} bikeId={bikeId} onBike={setBikeId} name={s0.name} subtitle={s0.blurb} onRide={startLeg} onHaul={startHaul} onArena={() => setScreen('arena')} onGarage={() => { setHunting(false); setMet(null); setFromMap('townvisit'); setPage('machine'); setScreen('garage'); }} onBrawl={(alone) => { setSolo(alone); setScreen('brawl'); }} met={met} onMet={() => setMet(null)} onExit={() => setScreen('world')} /></Towns>;
  }

  if (screen === 'champion') {
    return <SeasonEnd kind={season.kind} onAgain={() => { begin(season.kind); rideSeason(season.kind); }} onDone={() => { setSeason(null); setScreen('menu'); }} />;
  }

  return screen === 'menu' ? (
    <MainMenu
      bikeId={bikeId}
      trackId={trackId}
      onBike={setBikeId}
      onTrack={setTrackId}
      onStart={startSingle}
      onSeason={rideSeason}
      onLan={() => setScreen('lan')}
      onKnockout={startKnockout}
      onPackage={startPackage}
      onGarage={(to) => { setPage(to === 'rider' ? 'skills' : 'machine'); setScreen('garage'); }}
      cabinet={cabinet}
      service={service}
      onServiceDone={() => setScreen(first())}
      onNewPlayer={onNewPlayer}
      onCabinet={onCabinet}
      onRider={() => setScreen('setup')}
      onHub={() => { setRpg(loadRpg()); setScreen('hub'); }}
      onWorld={() => { setRpg(loadRpg()); setScreen('world'); }} // other races give experience too, and it is all one
    />
  ) : (
    <RaceScreen
      onBike={swapBike}
      key={`${activeTrack}-${raceMode}-${season ? season.kind + season.race : 'single'}-${rpgLeg ? rpgLeg.seq : 'arc'}`}
      bikeId={bikeId}
      trackId={rpgLeg ? rpgLeg.road.trackId : activeTrack}
      mode={raceMode}
      rpgMods={rpgLeg ? perkMods(rpg.perks, rpg.gear) : null}
      life={rpgLeg ? goIn(rpg) : null}
      town={rpgLeg ? rpgLeg.road.dest : null}
      reverse={rpgLeg ? !!rpgLeg.road.reversed : false}
      banners={rpgLeg ? {
        start: SETTLEMENTS[rpgLeg.from].name,
        finish: SETTLEMENTS[rpgLeg.road.dest].name,
      } : null}
      hunt={rpgLeg?.contract?.type === 'assassin'
        ? {
          idx: rpgLeg.contract.targetIdx, name: rpgLeg.contract.targetName,
          needPos: rpgLeg.contract.top || null,
        }
        : null}
      contract={rpgLeg?.contract
        ? {
          type: rpgLeg.contract.type, n: rpgLeg.contract.n,
          pos: rpgLeg.contract.pos, defend: !!(rpgLeg.contract.defend || rpgLeg.contract.team), claim: !!rpgLeg.contract.claim, needHits: rpgLeg.contract.needHits, top: rpgLeg.contract.top || 0, things: rpgLeg.contract.things,
        }
        : null}
      grid={rpgLeg?.grid || season?.grid || null}
      onFinished={rpgLeg ? finishLeg : null}
      brief={rpgLeg?.contract || null}
      best={rpgLeg ? rpgLeg.best : undefined}
      leg={rpgLeg ? { dest: SETTLEMENTS[rpgLeg.road.dest].name, summary: lastLeg?.seq === rpgLeg.seq ? lastLeg : null, onTown: () => { setSeason(null); setRpgLeg(null); setHunting(false); setScreen('townvisit'); } } : null}
      season={season && { ...season, onNext: () => rideSeason(season.kind) }}
      onExit={() => { setSeason(null); setScreen(rpgLeg ? 'world' : 'menu'); setRpgLeg(null); }}
    />
  );
}
