// Lamps before sunrise. Street lamps stand still, so their light is worked out once into a map of the ground, and any number of them
// costs two looks at that map. The map covers one square, the street where the lap starts and ends (U.lampBox). A lamp anywhere else on the lake is only a glow.
import * as THREE from 'three'
import {clamp, height, smooth} from './world.js'
import {U, material, sunAt} from './light.js'

const N = 512, MOST = 288 // cells across the map, and metres it may cover, so that a cell stays near half a metre
/**
 * A part. `stage.lamps` holds {at: [x, y, z], col: [r, g, b], reach, size, glow}: where the light is, how bright the ground straight below it gets
 * (.3 is about twice the sky at 5:33), how many metres away it has faded out, and the width of the lit part. `glow: true` keeps it out of the map.
 */
export class Lamps {
  constructor(stage) {
    const list = stage.lamps, start = list.filter(l => !l.glow), {scene} = stage
    const mid = [0, 2].map(k => (Math.min(...start.map(l => l.at[k] - (l.reach ?? 22))) + Math.max(...start.map(l => l.at[k] + (l.reach ?? 22)))) / 2), wide = Math.min(MOST, Math.max(...[0, 2].map((k, i) => 2 * Math.max(...start.map(l => Math.abs(l.at[k] - mid[i]) + (l.reach ?? 22))))))
    const [X0, Z0] = mid.map(v => v - wide / 2), cell = wide / N, c = new Float32Array(N * N * 3), way = new Float32Array(N * N * 4); if (start.length) U.lampBox.value.set(X0, Z0, wide, wide)
    for (const {at: [x, y, z], col, reach = 22} of start) {
      const i0 = Math.floor((x - reach - X0) / cell), j0 = Math.floor((z - reach - Z0) / cell), n = Math.ceil(reach * 2 / cell) + 1, tall = Math.max(1, y - height(x, z))
      for (let j = Math.max(0, j0); j < Math.min(N, j0 + n); j++) for (let i = Math.max(0, i0); i < Math.min(N, i0 + n); i++) {
        const dx = x - X0 - (i + .5) * cell, dz = z - Z0 - (j + .5) * cell, r2 = dx * dx + dz * dz; if (r2 >= reach * reach) continue
        const e = Math.pow(tall * tall / (r2 + tall * tall), 1.15) * smooth(reach, reach * .5, Math.sqrt(r2)), k = j * N + i, l = Math.sqrt(r2 + tall * tall), w = e * (col[0] + col[1] + col[2])
        for (let q = 0; q < 3; q++) c[k * 3 + q] += col[q] * e; way[k * 4] += dx / l * w; way[k * 4 + 1] += tall / l * w; way[k * 4 + 2] += dz / l * w; way[k * 4 + 3] = Math.max(way[k * 4 + 3], y) // how high the lamp hangs: nothing above it is lit
      }
    }
    let most = 1e-4; for (const v of c) most = Math.max(most, v)
    const a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4)
    for (let k = 0; k < N * N; k++) { if (!way[k * 4 + 3]) { b[k * 4] = b[k * 4 + 2] = 128; b[k * 4 + 1] = a[k * 4 + 3] = 255; continue } const l = Math.hypot(way[k * 4], way[k * 4 + 1], way[k * 4 + 2]) || 1; for (let q = 0; q < 3; q++) { a[k * 4 + q] = Math.sqrt(c[k * 3 + q] / most) * 255; b[k * 4 + q] = (way[k * 4 + q] / l * .5 + .5) * 255 } a[k * 4 + 3] = 255; b[k * 4 + 3] = clamp(way[k * 4 + 3] / 24, 0, 1) * 255 }
    const sheet = px => { const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
    this.most = most; U.tLamp.value = sheet(a); U.tLampTo.value = sheet(b); U.lampOn.value = 0; for (const t of [U.tLamp, U.tLampTo]) stage.renderer.initTexture(t.value)
    // The lamps themselves: a bright middle and a soft ring of light in the damp air. Never smaller than a pixel or so, so they do not blink.
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(({at, size = .24}) => [...at, size])), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(({col}) => { const m = Math.max(...col) || 1; return col.map(v => v / m) })), 3)); g.instanceCount = list.length
    this.power = {value: 1}; const m = this.glow = new THREE.Mesh(g, material({uniforms: {power: this.power}, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertex: `in vec4 iA;in vec3 iB;out vec2 vQ;out vec3 vC;out float vK;void main(){vec4 p=viewMatrix*vec4(iA.xyz,1.);float d=-p.z,core=max(iA.w*.5,d*pix*.9),ring=core*7.;vK=iA.w*.5/core;vQ=position.xy*7.;vC=iB*min(1.,vK*1.6);p.xy+=position.xy*ring;p.z+=min(.4,d*.1);gl_Position=iA.w>0.?projectionMatrix*p:vec4(2.,2.,2.,1.);}`,
      fragment: `in vec2 vQ;in vec3 vC;in float vK;uniform float power;void main(){float r=length(vQ);if(r>7.)discard;float k=smoothstep(1.15,.75,r)*1.4+.20*pow(max(0.,1.-r/7.),3.);outColor=vec4(vC*k*power,0.);}`}))
    m.frustumCulled = false; m.renderOrder = 20; m.visible = false; scene.add(m); this.update()
  }
  /** The lamps go out as the sun comes up. */
  update() { const on = smooth(.9, -.2, sunAt.alt); U.lampOn.value = this.most * on; this.power.value = on; this.glow.visible = on > .004 }
}
