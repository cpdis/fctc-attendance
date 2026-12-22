// Lamps before sunrise. Street lamps stand still, so their light is worked out once into a map of the ground, and any number of them
// costs two looks at that map. Head torches move, so there are four at most, worked out as they go.
import * as THREE from 'three'
import {HALF, clamp, data, height, smooth} from './world.js'
import {TORCHES, U, material} from './light.js'

const N = 512, WAY = new THREE.Vector3(0, -.3, -1).normalize()
/**
 * `list` holds {at: [x, y, z], col: [r, g, b], reach}: where the light is in the stretch, how bright the ground straight below it
 * gets (.3 is about twice the sky at 5:33), and how many metres away it has faded out. `size` is the width of the lit part in metres.
 */
export class Lamps {
  constructor(list, scene) {
    this.list = list; this.on = smooth(.9, -.2, data.sun[1]); this.alight = 0
    const c = new Float32Array(N * N * 3), way = new Float32Array(N * N * 4), cell = HALF * 2 / N
    for (const {at: [x, y, z], col, reach = 22} of list) {
      const i0 = Math.floor((x - reach + HALF) / cell), j0 = Math.floor((z - reach + HALF) / cell), n = Math.ceil(reach * 2 / cell) + 1, tall = Math.max(1, y - height(clamp(x, -HALF, HALF), clamp(z, -HALF, HALF)))
      for (let j = Math.max(0, j0); j < Math.min(N, j0 + n); j++) for (let i = Math.max(0, i0); i < Math.min(N, i0 + n); i++) {
        const X = (i + .5) * cell - HALF, Z = (j + .5) * cell - HALF, dx = x - X, dz = z - Z, r2 = dx * dx + dz * dz, e = Math.pow(tall * tall / (r2 + tall * tall), 1.15) * smooth(reach, reach * .5, Math.sqrt(r2)), k = j * N + i, l = Math.hypot(dx, dz, tall), w = e * (col[0] + col[1] + col[2]); if (w <= 0) continue
        for (let q = 0; q < 3; q++) c[k * 3 + q] += col[q] * e; way[k * 4] += dx / l * w; way[k * 4 + 1] += tall / l * w; way[k * 4 + 2] += dz / l * w; way[k * 4 + 3] = Math.max(way[k * 4 + 3], y) // how high the lamp hangs: nothing above it is lit
      }
    }
    let most = 1e-4; for (const v of c) most = Math.max(most, v)
    const a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4)
    for (let k = 0; k < N * N; k++) { const l = Math.hypot(way[k * 4], way[k * 4 + 1], way[k * 4 + 2]) || 1; for (let q = 0; q < 3; q++) { a[k * 4 + q] = Math.sqrt(c[k * 3 + q] / most) * 255; b[k * 4 + q] = (way[k * 4 + q] / l * .5 + .5) * 255 } a[k * 4 + 3] = 255; b[k * 4 + 3] = clamp(way[k * 4 + 3] / 24, 0, 1) * 255 }
    const sheet = px => { const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
    this.sheets = list.length ? [sheet(a), sheet(b)] : []; U.lampOn.value = list.length ? most * this.on : 0; U.tLamp.value = this.sheets[0] ?? null; U.tLampTo.value = this.sheets[1] ?? null; U.torchOn.value = 0
    // The lamps themselves: a bright middle and a soft ring of light in the damp air. Never smaller than a pixel or so, so they do not blink.
    const g = new THREE.InstancedBufferGeometry(), all = list.length + TORCHES; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(all * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(all * 3), 3); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b)
    list.forEach(({at, col, size = .24}, i) => { const m = Math.max(...col) || 1; this.a.setXYZW(i + TORCHES, ...at, size); this.b.setXYZ(i + TORCHES, ...col.map(v => v / m)) }); g.instanceCount = this.on > 0 ? all : 0
    const m = this.glow = new THREE.Mesh(g, material({transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertex: `in vec4 iA;in vec3 iB;out vec2 vQ;out vec3 vC;out float vK;void main(){vec4 p=viewMatrix*vec4(iA.xyz,1.);float d=-p.z,core=max(iA.w*.5,d*pix*.9),ring=core*7.;vK=iA.w*.5/core;vQ=position.xy*7.;vC=iB*min(1.,vK*1.6);p.xy+=position.xy*ring;p.z+=min(.4,d*.1);gl_Position=iA.w>0.?projectionMatrix*p:vec4(2.,2.,2.,1.);}`,
      fragment: `in vec2 vQ;in vec3 vC;in float vK;void main(){float r=length(vQ);if(r>7.)discard;float k=smoothstep(1.15,.75,r)*1.4+.20*pow(max(0.,1.-r/7.),3.);outColor=vec4(vC*k,0.);}`}))
    m.frustumCulled = false; m.renderOrder = 20; m.visible = g.instanceCount > 0; scene.add(m)
  }
  /** Head torches, up to four, nearest first: {at: Vector3, way: Vector3}. Call it every frame, before the picture is drawn. */
  torches(list) {
    const n = this.on > 0 ? Math.min(TORCHES, list.length) : 0; U.torchOn.value = n; U.torchPower.value = .22 * this.on; if (!n && !this.alight) return; this.alight = n
    for (let i = 0; i < TORCHES; i++) { const t = list[i]; if (i < n) { U.torch.value[i].copy(t.at); U.torchWay.value[i].copy(t.way ?? WAY).normalize(); this.a.setXYZW(i, t.at.x, t.at.y, t.at.z, .05); this.b.setXYZ(i, 1, .97, .9) } else this.a.setW(i, 0) }
    this.a.needsUpdate = this.b.needsUpdate = true
  }
  dispose() { for (const t of this.sheets) t.dispose(); U.lampOn.value = U.torchOn.value = 0 }
}
