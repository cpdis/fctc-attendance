// Water thrown up where a foot lands in a puddle, and on the moon the dust of a dry path: yours and everybody else's.
import * as THREE from 'three'
import {OUT, material} from './light.js'
import {floor} from './world.js'
import {MOON, space} from './hop.js'

const MOST = 320
export class Splash {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, q.attributes[k]); g.setIndex(q.index); g.instanceCount = 0
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.at); this.drops = []
    this.mesh = new THREE.Mesh(g, material({transparent: true, depthWrite: false, vertex: 'in vec4 iA;out vec3 vP;out vec2 vUv;flat out float vD;void main(){vD=step(iA.w,0.);vUv=uv*2.-1.;vec4 p=viewMatrix*vec4(iA.xyz,1.);p.xy+=position.xy*vec2(1.,1.5-.5*vD)*max(abs(iA.w),-p.z*pix*1.2);vP=iA.xyz;gl_Position=projectionMatrix*p;}', fragment: `in vec3 vP;in vec2 vUv;flat in float vD;void main(){float r=length(vUv);if(r>1.)discard;vec3 col=mix(horizon,zenith,.35)*(.55+.6*smoothstep(-.3,.8,vUv.y));if(vD>.5)col=vec3(.66,.56,.43)*(horizon*.8+zenith*.5+sunCol*.10);${OUT}outColor.a=smoothstep(1.,.55,r)*mix(.62,.8,vD);}`})); this.mesh.frustumCulled = false; scene.add(this.mesh)
  }
  /** A foot comes down at a place, somebody going `yaw` at `v` metres a second. Your own (`mine`) goes along with you and higher, because your feet are below the picture. */
  hit(x, z, yaw, v, mine = false) {
    const on = v * (mine ? 1 : .6) + (mine ? 1.2 : 0), up = mine ? 1.7 : .8
    const y = floor(x, z) + .01; for (let i = 0; i < 18 && this.drops.length < MOST; i++) { const a = yaw + (Math.random() - .5) * 3.6, out = (.5 + Math.random() * 1.1) * Math.min(1.5, .5 + v * .18); this.drops.push({x: x + Math.sin(a) * .06, y, z: z - Math.cos(a) * .06, vx: Math.sin(a) * out + Math.sin(yaw) * on, vy: up + Math.random() * 1.7, vz: -Math.cos(a) * out - Math.cos(yaw) * on, y0: y, size: .014 + Math.random() ** 2 * .05}) }
  }
  /** Dust from a dry path, that nothing holds up and nothing blows away: every grain goes its own low arc. */
  dust(x, z, yaw, v, mine = false) {
    const on = mine ? v + .35 : v * .5, y = floor(x, z) + .01; for (let i = 0; i < 24 && this.drops.length < MOST; i++) { const a = yaw + (Math.random() - .5) * 4.6, out = .25 + Math.random() * .7; this.drops.push({x: x + Math.sin(a) * .08, y, z: z - Math.cos(a) * .08, vx: Math.sin(a) * out + Math.sin(yaw) * on, vy: .4 + Math.random() * (mine ? 1.3 : 1), vz: -Math.cos(a) * out - Math.cos(yaw) * on, y0: y, size: -.007 - Math.random() ** 2 * .018}) }
  }
  step(dt) {
    const {drops, at, mesh} = this; if (!drops.length && !mesh.geometry.instanceCount) return; let n = 0
    for (const d of drops) { d.vy -= (space.on ? MOON : 9.8) * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y > d.y0) { at.array.set([d.x, d.y, d.z, d.size], n * 4); drops[n++] = d } } drops.length = mesh.geometry.instanceCount = n; at.needsUpdate = true
  }
}
