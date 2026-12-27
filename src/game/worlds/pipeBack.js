import * as P from './pipeKit.js';
import { AX } from './pipeLand.js';
import { rail, trestle } from './pipeWays.js';
import { top } from './pipeTop.js';
import { fall } from './pipeFall.js';
import { crane, twin } from './pipeCrane.js';
import { pump } from './pipePump.js';
const { S, COL, tint, HUES, Q, RAD, SKIN, clamp, lerp } = P;

// ---------------------------------------------------------------------------
// Over the dry lake, on the back of the trunk main. The pipe itself is in
// pipeTop.js; what stands along it, in the order it is met on the way to Bitomer:
// ---------------------------------------------------------------------------
export const BACK = {
  pdBack(z, Y) {
    const { l, U, pd } = Y, K = l.K, L = top(z, Y), b = L.b;
    // ---- the way down: one main leaves the trunk, runs on under the road and goes to ground in the far shore
    const m2 = l.m(b), y2 = L.axis(b) - 0.6, on = (d, y) => [m2.x + m2.fx * d, y2 + y, m2.z + m2.fz * d], L2 = P.mainline(z, [on(-2, 0), on(60, 0), on(150, -4), on(270, -16)], { turn: 24, cheeks: true, col: tint(HUES.coat, 0.7) });
    const foot = (x, zz) => { let best = null; for (let i = 1; i < L2.length; i++) { const A = L2[i - 1], B = L2[i], dx = B[0] - A[0], dz = B[2] - A[2], q = clamp(((x - A[0]) * dx + (zz - A[2]) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - A[0] - dx * q, zz - A[2] - dz * q); if (d < 12.6) { const y = lerp(A[1], B[1], q) + Math.sqrt((RAD + SKIN) ** 2 - d * d); if (best == null || y > best) best = y; } } return best; };
    rail(z, l, b + 1, U.am + 4); trestle(z, l, b + 8, U.am - 3, { foot });
    fall(z, L, pd.fall); crane(z, L); twin(z, L, pd.fall + 62, L.g0 - 34, -132); pump(z, L, pd.pump);
    void K; void S; void COL; void Q; void AX; void pd;
  },
};
