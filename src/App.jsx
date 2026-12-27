import React, { useEffect, useState } from 'react';
import MainMenu from './ui/MainMenu.jsx';
import RaceScreen from './ui/RaceScreen.jsx';
import Garage from './ui/Garage.jsx';
import RiderSetup from './ui/RiderSetup.jsx';
import HubScreen from './ui/HubScreen.jsx';
import WorldMap from './ui/WorldMap.jsx';
import ArenaScreen from './ui/ArenaScreen.jsx';
import Fps from './ui/Fps.jsx';
import { SeasonEnd } from './ui/Season.jsx';
import { loadRpg, applyLegResult, perkMods, SETTLEMENTS } from './game/rpg.js';
import { loadProfile, saveProfile } from './game/profile.js';
import { StartScreen, IdleWatch } from './ui/Cabinet.jsx';
import { isCabinet, setCabinet, newPlayer } from './game/cabinet.js';
import { begin, nextRace } from './game/season.js';
import { loadCareer } from './game/career.js';
import { loadArsenal } from './game/weapons.js';
import { lineup } from './game/faction.js';

const TRIAL = import.meta.env.DEV && /^#arena=(\w+)/.exec(window.location.hash)?.[1]; // #arena=ember goes straight in, and saves nothing

// The machine around the game. A new `run` throws the whole session away, so
// nothing from one player reaches the next.
export default function App() {
  const [run, setRun] = useState({ n: 0, service: false }), [at, setAt] = useState(null), cabinet = isCabinet();
  const restart = (service = false) => setRun((r) => ({ n: r.n + 1, service }));
  useEffect(() => { // F2: the operator's way to settings
    const f = (e) => { if (e.key === 'F2' && !e.repeat && isCabinet()) { e.preventDefault(); restart(true); } };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, []);
  const fresh = () => { newPlayer(); restart(); };
  return (
    <>
      <Session key={run.n} cabinet={cabinet} service={run.service} onScreen={setAt} onNewPlayer={fresh} onCabinet={(on) => { setCabinet(on); restart(); }} />
      <Fps />
      {cabinet && at !== 'start' && <IdleWatch key={`idle${run.n}`} onIdle={fresh} />}
    </>
  );
}

function Session({ cabinet, service, onScreen, onNewPlayer, onCabinet }) {
  const first = () => (loadProfile().name ? 'menu' : cabinet ? 'start' : 'setup'); // no name yet: first run
  const [screen, setScreen] = useState(() => (service ? 'menu' : TRIAL ? 'arena' : first()));
  useEffect(() => { onScreen(screen); }, [screen, onScreen]);
  const [bikeId, setBike] = useState(() => loadProfile().bike);
  const setBikeId = (id) => { saveProfile({ bike: id }); setBike(id); };
  const [hunting, setHunting] = useState(false); // into town with the gun already out
  const [trackId, setTrackId] = useState('riviera');
  const [season, setSeason] = useState(null); // the race of a championship that is on: nextRace in season.js
  const [raceMode, setRaceMode] = useState('race'); // 'race' | 'knockout' | 'package'
  // RPG layer: persistent rider + the leg currently being ridden
  const [rpg, setRpg] = useState(loadRpg);
  const [rpgLeg, setRpgLeg] = useState(null); // { road, contract }
  const [lastLeg, setLastLeg] = useState(null);

  const startSingle = () => {
    setSeason(null);
    setRpgLeg(null);
    setRaceMode('race');
    setScreen('race');
  };

  // wasteland travel: the leg IS the stage; delivery contracts ride package mode
  const startLeg = (road, contract) => {
    setSeason(null);
    // capture the origin now — rpg.location moves as soon as the leg is
    // applied, but the banners and remount key must stay stable
    // who is on it is settled here too: your riders come as they are equipped now
    const grid = lineup(rpg, contract, { career: loadCareer(), arsenal: loadArsenal(), bikeId, trackId: road.trackId });
    setRpgLeg({ road, contract, grid, from: rpg.location, seq: Date.now() });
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
    return <RiderSetup first={!loadProfile().name} bikeId={bikeId} onBike={setBikeId} onDone={() => setScreen('menu')} />;
  }

  if (screen === 'garage') {
    return <Garage bikeId={bikeId} onBike={setBikeId} onWorld={() => setScreen('world')} onBack={() => setScreen('menu')} />;
  }

  if (screen === 'hub') {
    return <HubScreen rpg={rpg} setRpg={setRpg} bikeId={bikeId} onBike={setBikeId} onExit={() => setScreen('menu')} />;
  }

  if (screen === 'world') {
    return (
      <WorldMap
        rpg={rpg}
        setRpg={setRpg}
        lastLeg={lastLeg}
        onRide={startLeg}
        onArena={() => setScreen('arena')}
        onVisit={(_, hunt) => { setHunting(!!hunt); setScreen('townvisit'); }}
        onExit={() => { setRpgLeg(null); setScreen('menu'); }}
      />
    );
  }

  if (screen === 'arena') { // won, lost or left: back to the town it belongs to
    return <ArenaScreen town={TRIAL || rpg.location} trial={!!TRIAL} bikeId={bikeId} rpg={rpg} setRpg={setRpg} onDone={() => { setHunting(false); setScreen('townvisit'); }} />;
  }

  if (screen === 'townvisit') {
    const s0 = SETTLEMENTS[rpg.location];
    return <HubScreen hunting={hunting} rpg={rpg} setRpg={setRpg} townId={rpg.location} bikeId={bikeId} onBike={setBikeId} name={s0.name} subtitle={s0.blurb} onArena={() => setScreen('arena')} onExit={() => setScreen('world')} />;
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
      onKnockout={startKnockout}
      onPackage={startPackage}
      onGarage={() => setScreen('garage')}
      cabinet={cabinet}
      service={service}
      onServiceDone={() => setScreen(first())}
      onNewPlayer={onNewPlayer}
      onCabinet={onCabinet}
      onRider={() => setScreen('setup')}
      onHub={() => setScreen('hub')}
      onWorld={() => setScreen('world')}
    />
  ) : (
    <RaceScreen
      key={`${bikeId}-${activeTrack}-${raceMode}-${season ? season.kind + season.race : 'single'}-${rpgLeg ? rpgLeg.seq : 'arc'}`}
      bikeId={bikeId}
      trackId={rpgLeg ? rpgLeg.road.trackId : activeTrack}
      mode={raceMode}
      rpgMods={rpgLeg ? perkMods(rpg.perks, rpg.gear) : null}
      reverse={rpgLeg ? !!rpgLeg.road.reversed : false}
      banners={rpgLeg ? {
        start: SETTLEMENTS[rpgLeg.from].name,
        finish: SETTLEMENTS[rpgLeg.road.dest].name,
      } : null}
      hunt={rpgLeg?.contract?.type === 'assassin'
        ? {
          idx: rpgLeg.contract.targetIdx, name: rpgLeg.contract.targetName,
          needPos: rpgLeg.contract.relicId ? 3 : null,
        }
        : null}
      contract={rpgLeg?.contract
        ? {
          type: rpgLeg.contract.type, n: rpgLeg.contract.n,
          pos: rpgLeg.contract.pos, defend: !!rpgLeg.contract.defend, needHits: rpgLeg.contract.needHits,
        }
        : null}
      grid={rpgLeg?.grid || season?.grid || null}
      onFinished={rpgLeg ? finishLeg : null}
      brief={rpgLeg?.contract || null}
      leg={rpgLeg ? { dest: SETTLEMENTS[rpgLeg.road.dest].name, summary: lastLeg?.seq === rpgLeg.seq ? lastLeg : null } : null}
      season={season && { ...season, onNext: () => rideSeason(season.kind) }}
      onExit={() => { setSeason(null); setScreen(rpgLeg ? 'world' : 'menu'); setRpgLeg(null); }}
    />
  );
}
