// Tufts of grass and rushes set out by hand where a place needs them: on the dirt mound, and close to the boards of the boardwalk. What grows
// everywhere else is sown by src/sow.js. Each blade comes and goes with distance at its own moment, by growing, and is never drawn thinner than
// most of a pixel; as the blades that are left get wider others go, so that together they cover the same.
import * as THREE from 'three'
import {clamp, random, smooth} from '../world.js'
import {FINISH, U, material} from '../light.js'

const LEAN_ON = 1.25, MOST = 3.4
/** A tuft. Its blades come in the order they stay, so a tuft far away can be cut short. */
export function clump(blades, tall, spread, wide, seed, lean, steps = 3) {
  const R = random(seed), p = [], n = [], s = [], mid = [], rank = [], ix = []
  for (let i = 0; i < blades; i++) {
    const a = R() * 6.283, r = Math.sqrt(R()) * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, h = tall * (.45 + R() * .6), f = R() * 6.283, cx = Math.cos(f), cz = Math.sin(f), w = wide * (.6 + R() * .7), b = lean * (.3 + R()) * h, d = a + (R() - .5) * 1.5, o = p.length / 3
    for (let k = 0; k <= steps; k++) { const t = k / steps, bend = Math.pow(t, 1.8), m = [x + Math.cos(d) * b * bend, h * t * (1 - .12 * (b / h + .4) * 2 * t * t), z + Math.sin(d) * b * bend], q = w * (1 - Math.pow(t, 2.4)) + .0005; for (const e of [1, -1]) { p.push(m[0] + cx * q * e, m[1], m[2] + cz * q * e); n.push(cz * .55 + Math.cos(d) * .2, .75, -cx * .55 + Math.sin(d) * .2); s.push(t); mid.push(...m); rank.push(i / blades) } }
    for (let k = 0; k < steps; k++) { const c = o + k * 2; ix.push(c, c + 1, c + 3, c, c + 3, c + 2) }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', p, 3], ['normal', n, 3], ['tone', s, 1], ['mid', mid, 3], ['rank', rank, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, w)); g.setIndex(ix); g.userData = {blades, wide}; return g
}
const tone = c => `vec3(${c.map(v => v.toFixed(4)).join()})`
/** Dark at the foot, light above, and some tufts going to the colour of their tips. They begin to go `a` metres off and have gone at `b`. */
export function blades([dark, light, tip], wide, a, b) {
  const m = material({lit: true, side: THREE.DoubleSide,
    vertex: `in vec4 iA;in vec2 iB;in vec3 mid;in float tone,rank;out vec3 vP,vL,vG;out vec4 vH;out float vS,vT;
      void main(){float d=distance(iA.xz,cameraPosition.xz),fat=max(1.,d*pix*.8/${wide.toFixed(4)}),keep=min(1.,${LEAN_ON.toFixed(2)}/fat)*smoothstep(${b.toFixed(1)},${a.toFixed(1)},d+(iB.y-.5)*${((b - a) * .7).toFixed(1)});
        vec3 p=(mid+(position-mid)*min(fat,${MOST.toFixed(1)}))*iB.x;p.y*=(.75+.5*fract(iB.y*7.3))*smoothstep(rank,rank+.16,keep*1.16);
        float c=cos(iA.w),q=sin(iA.w),w=position.y*position.y*iB.x;vP=vec3(p.x*c+p.z*q,p.y,-p.x*q+p.z*c)+iA.xyz;vec3 vN=vec3(normal.x*c+normal.z*q,normal.y,-normal.x*q+normal.z*c);vP.xz+=vec2(sin(time*1.7+iA.x*.8+iA.z*.3),cos(time*1.3+iA.z*.7))*w*.16;vS=tone;vT=iB.y;
        vec3 n=normalize(vN),v=normalize(cameraPosition-vP),hv=normalize(v+sun);float t=min(tone,1.),ao=.35+.65*t,sv=skyShare(vP,n,ao,.85*t),s=sunlight1(vP);
        vL=lightOn(n,v,sv,ao,s,.85*t)+lamps(vP,n,.6)*ao;vG=sunCol*s*max(dot(n,sun),0.)*pow(max(dot(n,hv),0.),17.)*.04;vH=hazeAt(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragment: `in vec3 vP,vL,vG;in vec4 vH;in float vS,vT;void main(){if(vP.y<clipY)discard;vec3 col=mix(mix(${tone(dark)},mix(${tone(light)},${tone(tip)},vT*vT),smoothstep(0.,1.,vS))*vL+vG,vH.rgb,vH.a);${FINISH}}`})
  m.userData = {a, b}; return m
}
/** Tufts of one sort at `points`, [x, y, z, turn, size, a number from 0 to 1], in squares of ground that come and go by themselves. Call `update` when the eye has moved. */
export class Beds {
  constructor(geo, mat, points, scene, reach, tall, BED = 16) {
    this.reach = reach; this.list = []; this.cut = {...geo.userData, ...mat.userData, index: geo.index.count}; const sort = new Map()
    for (const p of points) { const k = Math.floor(p[0] / BED) * 65536 + Math.floor(p[2] / BED); const l = sort.get(k); l ? l.push(p) : sort.set(k, [p]) }
    for (const ps of sort.values()) {
      const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(ps.length * 4), b = new Float32Array(ps.length * 2), box = new THREE.Box3(), v = new THREE.Vector3(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setIndex(geo.index)
      ps.forEach((p, i) => { a[i * 4] = p[0]; a[i * 4 + 1] = p[1]; a[i * 4 + 2] = p[2]; a[i * 4 + 3] = p[3]; b[i * 2] = p[4]; b[i * 2 + 1] = p[5]; box.expandByPoint(v.set(p[0], p[1], p[2])) }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = ps.length
      box.expandByScalar(tall); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const mesh = new THREE.Mesh(g, mat); scene.add(mesh); this.list.push({mesh, box})
    }
  }
  update(x, z) {
    const c = this.cut; for (const o of this.list) {
      const {min, max} = o.box, dx = Math.max(min.x - x, 0, x - max.x), dz = Math.max(min.z - z, 0, z - max.z), d = Math.max(0, Math.hypot(dx, dz) - 1.2); o.mesh.visible = d < this.reach; if (!o.mesh.visible) continue
      // Blades whose turn has gone for every tuft in the bed are left off the end of the list. The picture is the same without them.
      const keep = Math.min(1, LEAN_ON / Math.max(1, d * U.pix.value * .76 / c.wide)) * smooth(c.b, c.a, d - .35 * (c.b - c.a)); o.mesh.geometry.setDrawRange(0, Math.ceil(clamp(keep * 1.17) * c.blades) * c.index / c.blades); if (keep <= 0) o.mesh.visible = false
    }
  }
}
