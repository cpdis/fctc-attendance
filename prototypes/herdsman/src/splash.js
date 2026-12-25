// Water thrown up where a foot lands in a puddle: yours and everybody else's.
import * as THREE from 'three'
import {OUT, material} from './light.js'
import {floor} from './world.js'

const MOST = 180, FALL = 9.8
export class Splash {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, q.attributes[k]); g.setIndex(q.index); g.instanceCount = 0
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.at); this.drops = []
    this.mesh = new THREE.Mesh(g, material({transparent: true, depthWrite: false, vertex: 'in vec4 iA;out vec3 vP;out vec2 vUv;void main(){vUv=uv*2.-1.;vec4 p=viewMatrix*vec4(iA.xyz,1.);p.xy+=position.xy*vec2(1.,1.5)*max(iA.w,-p.z*pix*1.2);vP=iA.xyz;gl_Position=projectionMatrix*p;}', fragment: `in vec3 vP;in vec2 vUv;void main(){float r=length(vUv);if(r>1.)discard;vec3 col=mix(horizon,zenith,.35)*(.55+.6*smoothstep(-.3,.8,vUv.y));${OUT}outColor.a=smoothstep(1.,.55,r)*.62;}`})); this.mesh.frustumCulled = false; scene.add(this.mesh)
  }
  /** A foot comes down at a place, somebody going `yaw` at `v` metres a second. */
  hit(x, z, yaw, v) {
    const y = floor(x, z) + .01; for (let i = 0; i < 14 && this.drops.length < MOST; i++) { const a = yaw + (Math.random() - .5) * 3.6, out = (.5 + Math.random() * 1.1) * Math.min(1.5, .5 + v * .18); this.drops.push({x: x + Math.sin(a) * .06, y, z: z - Math.cos(a) * .06, vx: Math.sin(a) * out + Math.sin(yaw) * v * .6, vy: .8 + Math.random() * 1.7, vz: -Math.cos(a) * out - Math.cos(yaw) * v * .6, y0: y, size: .010 + Math.random() * .022}) }
  }
  step(dt) {
    const {drops, at, mesh} = this; if (!drops.length && !mesh.geometry.instanceCount) return; let n = 0
    for (const d of drops) { d.vy -= FALL * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y > d.y0) { at.array.set([d.x, d.y, d.z, d.size], n * 4); drops[n++] = d } } drops.length = mesh.geometry.instanceCount = n; at.needsUpdate = true
  }
}
