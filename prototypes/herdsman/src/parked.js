// Parked cars on the drives, in the car parks and along the streets round the lake. Where each one stands is baked and checked by tools/town.py. They are
// all copies of a few: the ones by you are the full cars of src/sets/cars.js, farther off simpler ones, and from a hundred metres or so a plain body with
// glass and wheels. One gives way to the next speck by speck.
import * as THREE from 'three'
import {Cars, bodies, car, dressCars} from './sets/cars.js'
import {material} from './light.js'

const PAINT = [[.56, .56, .55], [.56, .56, .55], [.27, .28, .29], [.07, .075, .08], [.14, .15, .16], [.33, .33, .32], [.05, .09, .17], [.22, .03, .025]]
const KINDS = ['wagon', 'hatch', 'sedan', 'ute'], NEAR = 32, MID = 125, FAR = 620, BAND = 8, MOST = [20, 90, 700] // metres, and how many of one kind can be sent
const OWN = 9 // stands for the paint of the car itself, where a corner gets its colour
/** A shape that is sent many times, each with a place, a way it looks and a colour. */
function copies(geo, most, index = geo.index) {
  const g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(index); g.instanceCount = 0
  const add = (k, a, n, unit) => { const b = new THREE.InstancedBufferAttribute(a, n, unit); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return a }
  g.userData.fill = {place: add('place', new Float32Array(most * 4), 4), coat: add('coat', new Float32Array(most * 3), 3), line: add('line', new Uint8Array(most * 4), 4)}; return g
}
/** The same surface as on the full cars, for copies that show between two distances. */
function dressed(m, lo, hi) {
  return new THREE.RawShaderMaterial({glslVersion: THREE.GLSL3, side: m.side, alphaToCoverage: m.alphaToCoverage, transparent: m.transparent, depthWrite: m.depthWrite, blending: m.blending, blendSrc: m.blendSrc, blendDst: m.blendDst, uniforms: {...m.uniforms, reach: {value: new THREE.Vector2(lo, hi)}},
    vertexShader: m.vertexShader.replace('void main(){', 'in vec4 place;in vec3 coat;uniform vec2 reach;flat out vec2 vNear;void main(){').replace(/vP=\(modelMatrix\*vec4\(position,1\.\)\)\.xyz;vN=mat3\(modelMatrix\)\*normal;/, `float c_=cos(place.w),s_=sin(place.w);vP=vec3(position.x*c_-position.z*s_,position.y,position.x*s_+position.z*c_)+place.xyz;vN=vec3(normal.x*c_-normal.z*s_,normal.y,normal.x*s_+normal.z*c_);float d_=distance(place.xz,cameraPosition.xz);vNear=clamp((vec2(d_)-reach)/${BAND}.+vec2(1.),0.,1.);`).replace('vC=tone;', 'vC=tone.x>8.?coat:tone;'),
    fragmentShader: m.fragmentShader.replace('void main(){', 'flat in vec2 vNear;void main(){float q_=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(q_>=vNear.x||q_<vNear.y)discard;')})
}
/** From afar: a body, the glass above it and four dark wheels. */
function plain(Pile) {
  const p = new Pile(), one = [1, 1, 1], half = [.85, .85, .85], o = {wall: one}, glass = {wall: half, trim: [.02, .024, .028], kind: 2, bay: 1.4, floor: .7, hw: .66, hh: .27, cy: .32}
  const hull = [[-2.2, .30], [2.2, .30], [2.24, .72], [1.25, 1], [-1.95, 1.06], [-2.25, .82]], cab = [[-1.95, 1.03], [1.2, 1], [.35, 1.55], [-1.6, 1.58]]
  for (const [ring, W, w, skin] of [[hull, .9, .9, o], [cab, .86, .68, glass]]) {
    const edge = k => ring === cab && k > 1 ? w : W
    for (const side of [-1, 1]) { const q = ring.map(([u, h], k) => [u, h, side * edge(k)]); if (side < 0) q.reverse(); const uv = ring.map(([u, h]) => [u + 3.5, h - 1]); p.face(q, side < 0 ? uv.reverse() : uv, skin) }
    ring.forEach(([u, h], k) => { const j = (k + 1) % ring.length, [a, b] = ring[j]; if (!k) return; p.face([[u, h, -edge(k)], [u, h, edge(k)], [a, b, edge(j)], [a, b, -edge(j)]].reverse(), [[0, 0], [1.4, 0], [1.4, .62], [0, .62]], ring === cab && k !== 2 ? glass : o) })
  }
  for (const u of [-1.4, 1.35]) for (const side of [-1, 1]) { const q = Array.from({length: 6}, (_, k) => [u + Math.cos(k * 1.0472) * .36, .34 + Math.sin(k * 1.0472) * .36, side * .91]); p.face(side < 0 ? q.reverse() : q, q.map(() => [0, 9]), {wall: [.010, .010, .011]}) }
  return p.geometry()
}
const patch = () => material({transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8,
  vertex: 'in vec4 place;out vec2 vQ;out float vA;void main(){float c=cos(place.w),s=sin(place.w);vQ=position.xz;vec3 p=vec3(vQ.x*c-vQ.y*s,.03,vQ.x*s+vQ.y*c)+place.xyz;vA=smoothstep(110.,85.,distance(p,cameraPosition));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
  fragment: 'in vec2 vQ;in float vA;void main(){if(reflecting>.5)discard;vec2 d=abs(vQ)-vec2(2.24,.9)+vec2(.34,.30);float e=length(max(d,0.))+min(max(d.x,d.y),0.),k=1.-smoothstep(-.12,.62,e);k*=k*(3.-2.*k)*vA;outColor=vec4(vec3(1.-.74*k)*mix(vec3(1.),vec3(1.,1.02,1.06),k),1.);}'}) // the dark under a car

export class Parked {
  constructor(stage, [x, z, turn, y, kind, paint, l0, l1], cast, solid, {Pile, surface, lines}) {
    this.list = Array.from(x, (v, i) => ({x: v / 10, z: z[i] / 10, turn: turn[i] / 1000, y: y[i] / 100 + .01, kind: kind[i], coat: PAINT[paint[i]], line: lines([l0[i], l1[i]])})); this.sent = []; const add = (geo, mat, rows, soft) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; if (soft) { m.renderOrder = 3; m.userData.soft = true } else m.layers.enable(stage.mirror); m.visible = false; stage.scene.add(m); return m }
    dressCars(stage.tex); const own = [OWN, OWN, OWN]
    this.levels = [[0, NEAR, 1], [NEAR, MID, 2]].map(([lo, hi, far], n) => KINDS.map(name => {
      const K = new Cars(); K.loose(); car(K, name, own, {far}); const [body, glass] = K.meshes(), g = copies(body.geometry, MOST[n]), h = copies(body.geometry, MOST[n], glass.geometry.index); for (const k of ['place', 'coat', 'line']) h.setAttribute(k, g.attributes[k]); h.userData = g.userData
      const skins = this.skins ??= new Map(), skin = m => { const k = m.uuid + n; return skins.get(k) ?? skins.set(k, dressed(m, lo, hi)).get(k) }; return {geos: [g, h], meshes: [add(g, skin(body.material)), add(h, skin(glass.material), 0, true)], n: 0, most: MOST[n]}
    }))
    const mat = surface({defines: {CARS: 1}}); mat.uniforms.reach = {value: new THREE.Vector2(MID, FAR)}; const g = copies(plain(Pile), MOST[2]), u = {place: new Float32Array(300 * 4)}; this.plain = {geos: [g], meshes: [add(g, mat)], n: 0, most: MOST[2]}; this.plain.meshes[0].scale.setScalar(.01)
    const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-2.8, 0, -1.4, 2.8, 0, -1.4, 2.8, 0, 1.4, -2.8, 0, 1.4], 3)); quad.setAttribute('normal', new THREE.Float32BufferAttribute(12, 3)); quad.setIndex([0, 2, 1, 0, 3, 2]); const s = copies(quad, 200); this.under = {geos: [s], meshes: [add(s, patch(), 0, true)], n: 0, most: 200}
    this.all = [...this.levels.flat(), this.plain, this.under]; this.feet = this.list.map(c => { const h = bodies()[KINDS[c.kind]]; return {x: c.x, z: c.z, t: -c.turn, a: h.tail, b: h.nose, w: h.half, y: c.y} })
    this.list.forEach((c, i) => { const f = this.feet[i], C = Math.cos(c.turn), S = Math.sin(c.turn), ring = [[f.a, -f.w], [f.b, -f.w], [f.b, f.w], [f.a, f.w]].map(([u, v]) => [c.x + u * C - v * S, c.z + u * S + v * C]); solid.add(ring); cast(c.x, c.z)?.prism(ring, c.y + .3, c.y + 1.1) })
    this.under.meshes[0].userData.cars = this.feet // for tools/parked.mjs
  }
  /** Which cars to send: those in view, by how far off they are. */
  lists(camera) {
    const {x, z} = camera.position, e = camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, fx = -e[8] / l, fz = -e[10] / l, half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect), steep = Math.abs(e[9]) > .6, cos = steep ? -1 : Math.cos(Math.min(3, half + .12)); for (const s of this.all) s.n = 0
    const send = (s, c) => { if (s.n >= s.most) return; const {place, coat, line} = s.geos[0].userData.fill, n = s.n++; place[n * 4] = c.x; place[n * 4 + 1] = c.y; place[n * 4 + 2] = c.z; place[n * 4 + 3] = c.turn; coat.set(c.coat, n * 3); line.set(c.line, n * 4) }
    for (const c of this.list) {
      const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz); if (d > FAR || d > 6 && dx * fx + dz * fz < d * cos) continue
      if (d < NEAR + 1) send(this.levels[0][c.kind], c); if (d > NEAR - BAND - 1 && d < MID + 1) send(this.levels[1][c.kind], c); if (d > MID - BAND - 1) send(this.plain, c); if (d < 112) send(this.under, c)
    }
    for (const s of this.all) { for (const m of s.meshes) m.visible = s.n > 0; for (const g of s.geos) g.instanceCount = s.n; if (s.n) for (const k of ['place', 'coat', 'line']) { const b = s.geos[0].attributes[k]; b.clearUpdateRanges(); b.addUpdateRange(0, s.n * b.itemSize); b.needsUpdate = true } }
  }
}
