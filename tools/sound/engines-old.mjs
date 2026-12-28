export default {
  sport: { cc: 1000, cr: 13, square: 1.5, rpm: [1350, 13800], at: [1350, 2100, 3200, 4600, 6300, 8300, 10700, 13800], fires: [0, 270, 450, 540], uneven: [1.04, 0.9, 1.08, 0.95], cam: [128, 394, 330, 606], exA: 0.36, inA: 0.42, inD: 48, inL: 0.2, c: 570, steep: 1, snap: 1.3, jitter: 0.009,
    pipes: [[0, 0.37], [1, 0.47], [2, 0.42], [3, 0.33]].map(([k, l]) => ({ of: [k], to: 0, shape: [[0, 36], [l, 38]] })), outs: [{ shape: [[0, 54], [0.45, 56], [0.46, 70], [0.8, 70], [0.81, 52], [0.88, 52]], pack: 6500, back: 0.88 }],
    idle: { cov: 0.14 }, pull: { cov: 0.12 }, over: { cov: 0.5, miss: 0.5, pop: 0.02 }, box: [210, 1.4, 9, 2600], mech: { gear: [36, 3200, 0.8] }, mix: { suck: -5, jet: -11, mech: -24, knock: -20 }, hard: 4000, eq: [['lowshelf', 280, 0.7, -8.8], ['peak', 1300, 0.7, 8.4], ['highshelf', 2500, 0.7, 0.6]], top: 13000, spit: 2600, bang: 0.0006,
    how: { heavy: 0.07, shift: 0.075, pops: 1.5, hunt: 0.012, swap: 0.25 } },
};
