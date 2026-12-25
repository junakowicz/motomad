import { Object3D } from 'three';

// What has not moved needs no sums. three.js works out the place of every object
// again in every frame, and marks everything hanging on it as moved; in a race
// that is three thousand houses, bones and empty pools, twice. Here an object is
// asked first whether it has been touched since the last time, and what is hidden
// waits with all its parts until it is shown again.
const O = Object3D.prototype, sums = O.updateMatrix, add = O.add;
O.updateMatrix = function () {
  if (this.parent === null && !this.isScene) return sums.call(this); // a loose helper: somebody works with its matrix by hand
  const p = this.position, q = this.quaternion, s = this.scale, w = this._was;
  if (w !== undefined) {
    if (w[0] === p.x && w[1] === p.y && w[2] === p.z && w[3] === q.x && w[4] === q.y && w[5] === q.z && w[6] === q.w && w[7] === s.x && w[8] === s.y && w[9] === s.z) return;
  } else this._was = new Float64Array(10);
  const n = this._was; n[0] = p.x; n[1] = p.y; n[2] = p.z; n[3] = q.x; n[4] = q.y; n[5] = q.z; n[6] = q.w; n[7] = s.x; n[8] = s.y; n[9] = s.z; sums.call(this);
};
O.add = function (...list) { for (const o of list) if (o?.isObject3D) { o.matrixWorldNeedsUpdate = true; o._was = undefined; } return add.apply(this, list); }; // somebody else's child now

let pass = false; // the renderer's own walk through the scene; whoever else asks for a place gets it, hidden or not
O.updateMatrixWorld = function (force) {
  const top = this.isScene === true && !pass; if (top) pass = true;
  if (this.matrixAutoUpdate) this.updateMatrix();
  if (this.matrixWorldNeedsUpdate || force) { if (this.matrixWorldAutoUpdate === true) { if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); } this.matrixWorldNeedsUpdate = false; force = true; }
  if (pass && this.visible === false) { if (force) this._late = true; return; } // the parts have not heard about this move yet
  if (this._late === true) { this._late = false; force = true; }
  const C = this.children; for (let i = 0, l = C.length; i < l; i++) C[i].updateMatrixWorld(force);
  if (top) pass = false;
};
