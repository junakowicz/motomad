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
};
