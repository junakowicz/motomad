// Where each stage poses for its menu plate (tools/plates.js):
//   at   fraction of the lap
//   sun  how much of the sun reaches the bike there (it may stand in shade)
//   air  what drifts through the picture
export const SHOTS = {
  riviera: { at: 0.18, sun: 0.6, air: 'dust' }, valley: { at: 0.66, sun: 0.6, air: 'ash' },
  cliffs: { at: 0.75, sun: 0.15, air: 'dust' }, isla: { at: 0.42, sun: 0.8, air: 'dust' },
  corniche: { at: 0.58, sun: 0.12, air: 'dust' }, canyon: { at: 0.25, sun: 1, air: 'sand' },
  kampong: { at: 0.42, sun: 0.3, air: 'rain' }, neo: { at: 0.42, sun: 1, air: 'rain' },
  mojave: { at: 0.9, sun: 1, air: 'sand' }, firebreak: { at: 0.08, sun: 1, air: 'embers' },
  saltpan: { at: 0.25, sun: 1, air: 'sand' }, mangrove: { at: 0.08, sun: 0.25, air: 'dust' },
  seacliffs: { at: 0.105, sun: 1, air: 'dust' }, ascent: { at: 0.945, sun: 0.7, air: 'dust' },
  quarry: { at: 0.42, sun: 0.4, air: 'embers' }, dunecoast: { at: 0.9, sun: 1, air: 'sand' },
  launch: { at: 0.6, sun: 1, air: 'dust' }, model: { at: 0.44, sun: 0.3, air: 'dust' },
  sporewood: { at: 0.79, sun: 0.8, air: 'dust', look: [1, 2, 6] },
  canal: { at: 0.2253, sun: 0.8, air: 'dust' }, mirrors: { at: 0.553, lat: 2, yaw: -0.17, sun: 1, air: 'sand' },
  drip: { at: 0.335, sun: 0.5, air: 'dust' }, spine: { at: 0.45, sun: 0.5, air: 'dust', look: [1, 1.8, 6] },
  pulse: { at: 0.88, sun: 0.6, air: 'dust' }, skin: { at: 0.355, yaw: 0.2, sun: 1, air: 'dust' },
  draft: { at: 0.283, sun: 1, air: 'dust', look: [1, 1.7, 6] }, pipe: { at: 0.735, sun: 0.7, air: 'dust' },
};
