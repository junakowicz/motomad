import React, { useState } from 'react';
import { loadCareer, buyUpgrade, UPGRADES } from '../game/career.js';
import { WEAPONS, loadArsenal, buyOrUpgrade, equipWeapon, upgradeCost } from '../game/weapons.js';

// Spend race earnings on the machine, the leathers and the hardware.
export default function Garage({ onBack }) {
  const [career, setCareer] = useState(loadCareer());
  const [arsenal, setArsenal] = useState(loadArsenal());

  const buy = (key) => {
    const updated = buyUpgrade(key);
    if (updated) setCareer(updated);
  };
  const buyWeapon = (id) => {
    const r = buyOrUpgrade(id);
    if (r) { setArsenal(r.arsenal); setCareer(r.career); }
  };
  const equip = (id) => {
    const a = equipWeapon(id);
    if (a) setArsenal({ ...a });
  };

  return (
    <div className="menu">
      <h1 className="logo">
        GA<span>RAGE</span>
      </h1>
      <div className="pts-badge">{career.points} PTS</div>

      <div className="menu-section">
        <div className="card-row">
          {Object.entries(UPGRADES).map(([key, def]) => {
            const lvl = career.upgrades[key] || 0;
            const maxed = lvl >= def.costs.length;
            const cost = maxed ? null : def.costs[lvl];
            const affordable = !maxed && career.points >= cost;
            return (
              <div key={key} className="card upgrade-card">
                <div className="card-title">{def.name}</div>
                <div className="card-sub">{def.desc}</div>
                <div className="pips">
                  {def.costs.map((_, i) => (
                    <span key={i} className={`pip ${i < lvl ? 'on' : ''}`} />
                  ))}
                </div>
                <button
                  className={`buy-btn ${affordable ? '' : 'disabled'}`}
                  disabled={!affordable}
                  onClick={() => buy(key)}
                  data-testid={`buy-${key}`}
                >
                  {maxed ? 'MAXED OUT' : `UPGRADE — ${cost} PTS`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="menu-section">
        <h2 style={{ color: '#ffd23c', letterSpacing: 3, margin: '18px 0 10px' }}>ARMORY</h2>
        <div className="card-row">
          {Object.entries(WEAPONS).map(([id, def]) => {
            const lvl = arsenal.owned[id] || 0;
            const owned = lvl > 0;
            const maxed = lvl >= def.levels.length;
            const cost = !owned ? def.price : maxed ? null : upgradeCost(id, lvl);
            const affordable = cost != null && career.points >= cost;
            const equipped = arsenal.equipped === id && owned;
            return (
              <div key={id} className="card upgrade-card"
                style={equipped ? { outline: '2px solid #ffd23c' } : undefined}>
                <div className="card-title">{def.name}</div>
                <div className="card-sub">{def.blurb}</div>
                <div className="pips">
                  {def.levels.map((_, i) => (
                    <span key={i} className={`pip ${i < lvl ? 'on' : ''}`} />
                  ))}
                </div>
                <button
                  className={`buy-btn ${affordable ? '' : 'disabled'}`}
                  disabled={!affordable}
                  onClick={() => buyWeapon(id)}
                  data-testid={`weapon-${id}`}
                >
                  {maxed ? 'MAXED OUT'
                    : owned ? `POWER UP — ${cost} PTS`
                      : `BUY — ${cost} PTS`}
                </button>
                {owned && !equipped && (
                  <button className="buy-btn" onClick={() => equip(id)}>EQUIP</button>
                )}
                {equipped && (
                  <div style={{ color: '#ffd23c', fontSize: 12, letterSpacing: 2, marginTop: 6 }}>
                    EQUIPPED
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <button className="start-btn" onClick={onBack}>
        BACK
      </button>
    </div>
  );
}
