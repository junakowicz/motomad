import { Object3D, BufferGeometry, BufferAttribute } from 'three';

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

// Which way a surface faces, the same sum as three.js does, straight on the numbers
// instead of through nine vectors a triangle: some hundred shapes a rider, at loading.
const G = BufferGeometry.prototype, faces = G.computeVertexNormals, plain = (a) => a.isBufferAttribute === true && a.array instanceof Float32Array && a.itemSize === 3;
G.computeVertexNormals = function () {
  const P = this.attributes.position; let N = this.attributes.normal; if (!P || !plain(P) || (N && !plain(N))) return faces.call(this);
  if (N) N.array.fill(0); else this.setAttribute('normal', (N = new BufferAttribute(new Float32Array(P.count * 3), 3)));
  const p = P.array, n = N.array, I = this.index?.array, l = I ? I.length : P.count;
  for (let i = 0; i < l; i += 3) {
    const a = (I ? I[i] : i) * 3, b = (I ? I[i + 1] : i + 1) * 3, c = (I ? I[i + 2] : i + 2) * 3, bx = p[b], by = p[b + 1], bz = p[b + 2], ux = p[c] - bx, uy = p[c + 1] - by, uz = p[c + 2] - bz, vx = p[a] - bx, vy = p[a + 1] - by, vz = p[a + 2] - bz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  for (let i = 0; i < n.length; i += 3) { const k = 1 / (Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1); n[i] *= k; n[i + 1] *= k; n[i + 2] *= k; }
  N.needsUpdate = true;
};

// Moving a shape: the same sums as three.js, straight on the numbers. A race moves
// some ten thousand small shapes into place while it loads.
const A = BufferAttribute.prototype, move = A.applyMatrix4, turn = A.applyNormalMatrix, bare = (a) => a.array instanceof Float32Array && a.itemSize === 3 && !a.normalized;
A.applyMatrix4 = function (m) {
  if (!bare(this)) return move.call(this, m); const p = this.array, e = m.elements;
  for (let i = 0, l = this.count * 3; i < l; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]); p[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; p[i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; p[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w; }
  return this;
};
A.applyNormalMatrix = function (m) {
  if (!bare(this)) return turn.call(this, m); const p = this.array, e = m.elements;
  for (let i = 0, l = this.count * 3; i < l; i += 3) { const a = p[i], b = p[i + 1], c = p[i + 2], x = e[0] * a + e[3] * b + e[6] * c, y = e[1] * a + e[4] * b + e[7] * c, z = e[2] * a + e[5] * b + e[8] * c, k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); p[i] = x * k; p[i + 1] = y * k; p[i + 2] = z * k; }
  return this;
};
