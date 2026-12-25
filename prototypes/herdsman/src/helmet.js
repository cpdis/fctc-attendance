// The space helmet: a glass bowl that locks onto a soft collar, cut for each body and each head of hair.
import * as THREE from 'three'
import {material, OUT} from './light.js'
import {at, geometry} from './people.js'

const RIM = .108, TILT = .21, ROUND = 40, HEM = .009 // metres; the rim leans forward, lower under the chin than behind the neck
/** How high the body reaches straight above (x, z), looked for from `top` down. */
function under(g, x, z, top) {
  const P = g.attributes.position.array, I = g.index.array; let best = -9
  for (let i = 0; i < g.userData.body; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, X = P[c] / 1e4, Z = P[c + 2] / 1e4, ax = P[a] / 1e4 - X, az = P[a + 2] / 1e4 - Z, bx = P[b] / 1e4 - X, bz = P[b + 2] / 1e4 - Z, D = ax * bz - bx * az; if (Math.abs(D) < 1e-9) continue
    const u = ((x - X) * bz - bx * (z - Z)) / D, v = (ax * (z - Z) - (x - X) * az) / D; if (u < 0 || v < 0 || u + v > 1) continue
    const y = (u * P[a + 1] + v * P[b + 1] + (1 - u - v) * P[c + 1]) / 1e4; if (y < top && y > best) best = y
  }
  return best
}
const made = new Map()
/** The bowl and the collar for one body with one head, where they sit on it at rest, and the middle of the bowl. */
function cut(rig, body, head) {
  const key = body + ' ' + head; if (made.has(key)) return made.get(key)
  const g = geometry(body, head), P = g.attributes.position.array, B = g.attributes.bone.array, W = g.attributes.weight.array, skull = rig.rest[at.Head], neck = rig.rest[at.Neck], mid = skull.clone().add(new THREE.Vector3(0, .052, .018))
  let R = 0; for (let i = 0; i < W.length / 4; i++) if (B[i * 4] === at.Head && W[i * 4] > 200) R = Math.max(R, Math.hypot(P[i * 3] / 1e4 - mid.x, P[i * 3 + 1] / 1e4 - mid.y, P[i * 3 + 2] / 1e4 - mid.z)); R = Math.min(.198, Math.max(.168, R + .013))
  const deep = Math.sqrt(R * R - RIM * RIM), glass = new THREE.SphereGeometry(R, 32, 22, 0, Math.PI * 2, 0, Math.PI - Math.asin(RIM / R)).rotateX(TILT).translate(mid.x, mid.y, mid.z), rim = (a, r, h) => new THREE.Vector3(Math.sin(a) * r, h - deep, Math.cos(a) * r).applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT).add(mid)
  // Where the hem lies: close in at the throat and the nape, further out on the shoulders, and evened out all the way round.
  const foot = Array.from({length: ROUND}, (_, i) => { const a = i / ROUND * Math.PI * 2, r = .076 + .052 * Math.sin(a) ** 2, x = Math.sin(a) * r, z = neck.z + .020 + Math.cos(a) * r; return new THREE.Vector3(x, Math.max(neck.y - .105, under(g, x, z, neck.y + .02)), z) })
  for (let k = 0; k < 3; k++) { const y = foot.map((_, i) => (foot[(i + ROUND - 1) % ROUND].y + 2 * foot[i].y + foot[(i + 1) % ROUND].y) / 4); foot.forEach((f, i) => { f.y = Math.max(y[i], f.y - .004) }) }
  // The rows from the inside of the metal rim over it, down the cloth and round the hem into the shirt. The third number is what it is made of.
  const rows = [], out = new THREE.Vector3(), row = (kind, at) => rows.push([kind, at])
  for (let k = 0; k <= 8; k++) { const t = k / 8 * Math.PI * 1.35 - .35; row(0, i => rim(i / ROUND * Math.PI * 2, RIM + .003 - Math.cos(t) * .011, Math.sin(t) * .010 + .001)) }
  for (let k = 0; k <= 7; k++) { const t = k / 7; row(1, i => { const a = i / ROUND * Math.PI * 2, top = rim(a, RIM + .002, -.007), f = foot[i]; out.set(Math.sin(a), .15, Math.cos(a)); return top.lerp(f, t).addScaledVector(out, .012 * Math.sin(Math.PI * t) + .0035 * Math.abs(Math.sin(Math.PI * 3 * t))) }) }
  for (let k = 0; k <= 6; k++) { const t = k / 6 * Math.PI * 1.15 - .25; row(2, i => { const a = i / ROUND * Math.PI * 2; return foot[i].clone().add(out.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(-Math.cos(t + .3) * HEM * .2 + Math.sin(t) * HEM)).add(new THREE.Vector3(0, Math.cos(t) * HEM + .002, 0)) }) }
  const pos = [], kind = [], index = []
  rows.forEach(([k, at], j) => { for (let i = 0; i < ROUND; i++) { const p = at(i); pos.push(p.x, p.y, p.z); kind.push(k); if (j && rows[j - 1][0] === k) { const a = (j - 1) * ROUND + i, b = (j - 1) * ROUND + (i + 1) % ROUND; index.push(a, a + ROUND, b, b, a + ROUND, b + ROUND) } } })
  const collar = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1)); collar.setIndex(index); collar.computeVertexNormals()
  const o = {glass, collar, mid}; made.set(key, o); return o
}
const VERTEX = 'out vec3 vP,vN;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}'
// It mirrors the sky at its edge and lets you see who is in it.
const pane = () => material({transparent: true, depthWrite: false, vertex: VERTEX,
  fragment: `in vec3 vP,vN;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float f=pow(1.-clamp(dot(n,v),0.,1.),2.2);vec3 r=reflect(-v,n);float s=pow(max(dot(r,sun),0.),700.)*sunlight(vP,n);
  vec3 col=skyBase(normalize(vec3(r.x,abs(r.y)+.03,r.z)))+sunCol*s*2.;float a=clamp(.06+.85*f+s*3.,0.,.95);${OUT}outColor.a=a;}`})
const suit = () => material({vertex: 'in float kind;flat out int vK;' + VERTEX.replace('{', '{vK=int(kind+.5);'),
  fragment: `flat in int vK;in vec3 vP,vN;void main(){vec3 n=normalize(vN),col=vK==0?shade(vec3(.50,.51,.52),n,vP,1.,0.,.45):vK==1?shade(vec3(.64,.63,.60),n,vP,.9,0.,.06):shade(vec3(.62,.10,.18),n,vP,.9,0.,.08);${OUT}}`})
const mid = new THREE.Vector3(), held = new THREE.Vector3()
let glassy, cloth
export class Helmet {
  constructor(rig, body, head, parent) {
    const o = cut(rig, body, head); this.rig = rig; this.mid = o.mid; this.glass = new THREE.Mesh(o.glass, glassy ??= pane()); this.collar = new THREE.Mesh(o.collar, cloth ??= suit()); this.glass.renderOrder = 7; this.glass.name = 'bowl'; this.collar.name = 'collar'
    for (const m of [this.glass, this.collar]) { m.matrixAutoUpdate = false; m.frustumCulled = false; parent.add(m) }
  }
  set visible(on) { this.glass.visible = this.collar.visible = on }
  /** It is locked to the shoulders, so the head turns inside it, and it gives a little when they duck. */
  sit() {
    const {mats} = this.rig, chest = mats[at.Spine2]; held.copy(this.mid).applyMatrix4(chest); mid.copy(this.mid).applyMatrix4(mats[at.Head]).sub(held).multiplyScalar(.5)
    for (const m of [this.glass, this.collar]) { m.matrix.makeTranslation(mid).multiply(chest); m.matrixWorldNeedsUpdate = true }
  }
}
