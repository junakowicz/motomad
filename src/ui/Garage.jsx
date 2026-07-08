import React, { useState } from 'react';
import { loadCareer, buyUpgrade, UPGRADES } from '../game/career.js';

// Spend race earnings on the machine, the leathers and the hardware.
export default function Garage({ onBack }) {
  const [career, setCareer] = useState(loadCareer());

  const buy = (key) => {
    const updated = buyUpgrade(key);
    if (updated) setCareer(updated);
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

      <button className="start-btn" onClick={onBack}>
        BACK
      </button>
    </div>
  );
}
