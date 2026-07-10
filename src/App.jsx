import React, { useState } from 'react';
import MainMenu from './ui/MainMenu.jsx';
import RaceScreen from './ui/RaceScreen.jsx';
import Garage from './ui/Garage.jsx';
import HubScreen from './ui/HubScreen.jsx';
import { RACE_POINTS } from './game/career.js';

const TOURNAMENT_TRACKS = ['riviera', 'valley', 'cliffs', 'neo', 'mojave'];

export default function App() {
  const [screen, setScreen] = useState('menu');
  const [bikeId, setBikeId] = useState('gp500');
  const [trackId, setTrackId] = useState('riviera');
  const [tourney, setTourney] = useState(null); // { raceIdx, standings: {name: pts} }
  const [champion, setChampion] = useState(null);
  const [raceMode, setRaceMode] = useState('race'); // 'race' | 'knockout' | 'package'

  const startSingle = () => {
    setTourney(null);
    setRaceMode('race');
    setScreen('race');
  };

  const startKnockout = () => {
    setTourney(null);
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

  if (screen === 'garage') {
    return <Garage onBack={() => setScreen('menu')} />;
  }

  if (screen === 'hub') {
    return <HubScreen onExit={() => setScreen('menu')} />;
  }

  if (screen === 'champion' && champion) {
    return (
      <div className="menu">
        <h1 className="logo">
          CHAMPION<span>SHIP</span>
        </h1>
        <div className="panel results" style={{ marginTop: 24 }}>
          <h2>{champion[0].name === 'YOU' ? 'YOU ARE THE CHAMPION!' : `${champion[0].name} TAKES THE TITLE`}</h2>
          <table>
            <tbody>
              {champion.map((r, i) => (
                <tr key={r.name} className={r.name === 'YOU' ? 'me' : ''}>
                  <td>{i + 1}</td>
                  <td>{r.name}</td>
                  <td>{r.pts} pts</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button onClick={() => { setChampion(null); setScreen('menu'); }}>BACK TO MENU</button>
        </div>
      </div>
    );
  }

  return screen === 'menu' ? (
    <MainMenu
      bikeId={bikeId}
      trackId={trackId}
      onBike={setBikeId}
      onTrack={setTrackId}
      onStart={startSingle}
      onTournament={startTournament}
      onKnockout={startKnockout}
      onPackage={startPackage}
      onGarage={() => setScreen('garage')}
      onHub={() => setScreen('hub')}
    />
  ) : (
    <RaceScreen
      key={`${bikeId}-${activeTrack}-${raceMode}-${tourney ? tourney.raceIdx : 'single'}`}
      bikeId={bikeId}
      trackId={activeTrack}
      mode={raceMode}
      tournament={tourney ? {
        raceIdx: tourney.raceIdx,
        total: TOURNAMENT_TRACKS.length,
        standings: tourney.standings,
        onResults: handleResults,
        onNext: nextRace,
      } : null}
      onExit={() => { setTourney(null); setScreen('menu'); }}
    />
  );
}
