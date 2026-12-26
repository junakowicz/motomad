import * as THREE from 'three';

// a machine that is not yours yet: drawn a few dozen rows high, so you get its
// size and its colours and have to guess the rest
export class Blocks {
  constructor() {
    this.pix = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tM: { value: this.pix.texture } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D tM; void main(){ vec4 s=texture2D(tM,vUv); if(s.a<.004) discard; gl_FragColor=vec4(s.rgb/s.a,s.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb*=s.a; }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); q.frustumCulled = false; this.wall = new THREE.Scene(); this.wall.add(q); this.quad = q;
  }
  // over what is already on the screen; the scene must have no background of its own
  draw(r, scene, cam, rows) {
    const h = Math.round(rows), w = Math.max(4, Math.round(h * cam.aspect)); if (this.pix.height !== h || this.pix.width !== w) this.pix.setSize(w, h);
    r.setClearAlpha(0); r.setRenderTarget(this.pix); r.clear(); r.render(scene, cam); r.setRenderTarget(null); r.setClearAlpha(1); r.render(this.wall, cam);
  }
  dispose() { this.pix.dispose(); this.mat.dispose(); this.quad.geometry.dispose(); }
}
