import React, { useEffect, useState } from 'react';
import MainMenu from './ui/MainMenu.jsx';
import RaceScreen from './ui/RaceScreen.jsx';
import Garage from './ui/Garage.jsx';
import RiderSetup from './ui/RiderSetup.jsx';
import HubScreen from './ui/HubScreen.jsx';
import WorldMap from './ui/WorldMap.jsx';
import { Champion } from './ui/Results.jsx';
import { loadRpg, applyLegResult, perkMods, SETTLEMENTS } from './game/rpg.js';
import { loadProfile, saveProfile } from './game/profile.js';
import { StartScreen, IdleWatch } from './ui/Cabinet.jsx';
import { isCabinet, setCabinet, newPlayer } from './game/cabinet.js';
import { RACE_POINTS } from './game/career.js';

const TOURNAMENT_TRACKS = ['riviera', 'valley', 'cliffs', 'neo', 'mojave'];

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
      {cabinet && at !== 'start' && <IdleWatch key={`idle${run.n}`} onIdle={fresh} />}
    </>
  );
}

function Session({ cabinet, service, onScreen, onNewPlayer, onCabinet }) {
  const first = () => (loadProfile().name ? 'menu' : cabinet ? 'start' : 'setup'); // no name yet: first run
  const [screen, setScreen] = useState(() => (service ? 'menu' : first()));
  useEffect(() => { onScreen(screen); }, [screen, onScreen]);
  const [bikeId, setBike] = useState(() => loadProfile().bike);
  const setBikeId = (id) => { saveProfile({ bike: id }); setBike(id); };
  const [hunting, setHunting] = useState(false); // into town with the gun already out
  const [trackId, setTrackId] = useState('riviera');
  const [tourney, setTourney] = useState(null); // { raceIdx, standings: {name: pts} }
  const [champion, setChampion] = useState(null);
  const [raceMode, setRaceMode] = useState('race'); // 'race' | 'knockout' | 'package'
  // RPG layer: persistent rider + the leg currently being ridden
  const [rpg, setRpg] = useState(loadRpg);
  const [rpgLeg, setRpgLeg] = useState(null); // { road, contract }
  const [lastLeg, setLastLeg] = useState(null);

  const startSingle = () => {
    setTourney(null);
    setRpgLeg(null);
    setRaceMode('race');
    setScreen('race');
  };

  // wasteland travel: the leg IS the stage; delivery contracts ride package mode
  const startLeg = (road, contract) => {
    setTourney(null);
    // capture the origin now — rpg.location moves as soon as the leg is
    // applied, but the banners and remount key must stay stable
    setRpgLeg({ road, contract, from: rpg.location, seq: Date.now() });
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
    setTourney(null);
    setRpgLeg(null);
    setRaceMode('knockout');
    setScreen('race');
  };

  const startPackage = () => {
    setTourney(null);
    setRaceMode('package');
    setScreen('race');
  };

  const startTournament = () => {
    setTourney({ raceIdx: 0, standings: {} });
    setRaceMode('race');
    setScreen('race');
  };

  // called once per finished tournament race with the ordered results
  const handleResults = (results) => {
    setTourney((t) => {
      if (!t) return t;
      const standings = { ...t.standings };
      for (const r of results) {
        standings[r.name] = (standings[r.name] || 0) + (RACE_POINTS[r.pos - 1] || 0);
      }
      return { ...t, standings };
    });
  };

  const nextRace = () => {
    setTourney((t) => {
      const idx = t.raceIdx + 1;
      if (idx >= TOURNAMENT_TRACKS.length) {
        const list = Object.entries(t.standings)
          .sort((a, b) => b[1] - a[1])
          .map(([name, pts]) => ({ name, pts }));
        setChampion(list);
        setScreen('champion');
        return null;
      }
      return { ...t, raceIdx: idx };
    });
  };

  const activeTrack = tourney ? TOURNAMENT_TRACKS[tourney.raceIdx] : trackId;

  if (screen === 'start') return <StartScreen onStart={() => setScreen('setup')} />;

  if (screen === 'setup') {
    return <RiderSetup first={!loadProfile().name} bikeId={bikeId} onBike={setBikeId} onDone={() => setScreen('menu')} />;
  }

  if (screen === 'garage') {
    return <Garage bikeId={bikeId} onBack={() => setScreen('menu')} />;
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
        onVisit={(_, hunt) => { setHunting(!!hunt); setScreen('townvisit'); }}
        onExit={() => { setRpgLeg(null); setScreen('menu'); }}
      />
    );
  }

  if (screen === 'townvisit') {
    const s0 = SETTLEMENTS[rpg.location];
    return <HubScreen hunting={hunting} rpg={rpg} setRpg={setRpg} townId={rpg.location} bikeId={bikeId} onBike={setBikeId} name={s0.name} subtitle={s0.blurb} onExit={() => setScreen('world')} />;
  }

  if (screen === 'champion' && champion) {
    return <Champion table={champion} trackId={TOURNAMENT_TRACKS[TOURNAMENT_TRACKS.length - 1]} onDone={() => { setChampion(null); setScreen('menu'); }} />;
  }

  return screen === 'menu' ? (
    <MainMenu
      bikeId={bikeId}
      trackId={trackId}
      tournamentTracks={TOURNAMENT_TRACKS}
      onBike={setBikeId}
      onTrack={setTrackId}
      onStart={startSingle}
      onTournament={startTournament}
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
      key={`${bikeId}-${activeTrack}-${raceMode}-${tourney ? tourney.raceIdx : 'single'}-${rpgLeg ? rpgLeg.seq : 'arc'}`}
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
          pos: rpgLeg.contract.pos, needHits: rpgLeg.contract.needHits,
        }
        : null}
      onFinished={rpgLeg ? finishLeg : null}
      brief={rpgLeg?.contract || null}
      leg={rpgLeg ? { dest: SETTLEMENTS[rpgLeg.road.dest].name, summary: lastLeg?.seq === rpgLeg.seq ? lastLeg : null } : null}
      tournament={tourney ? {
        raceIdx: tourney.raceIdx,
        total: TOURNAMENT_TRACKS.length,
        standings: tourney.standings,
        onResults: handleResults,
        onNext: nextRace,
      } : null}
      onExit={() => { setTourney(null); setScreen(rpgLeg ? 'world' : 'menu'); setRpgLeg(null); }}
    />
  );
}
