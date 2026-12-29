// The timber bridge, measured from the club's photographs: about 23 m long and 2.7 m between the rails.
import * as THREE from 'three'
import {BRIDGE, DECK, height, random, lerp} from './world.js'
import {material, OUT} from './light.js'
import {above, skeleton, meshes} from './grow.js'
import {Batch, geometry} from './forest.js'
import {places} from './sets/places.js'

class Timber {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; this.R = random(8) }
  /** A sawn length from a to b, with the given width, thickness and up direction. Faces that look toward `room` are indoors, and darker. */
  beam(a, b, w, t, up = [0, 1, 0], tone = 1, room = null) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), z = B.clone().sub(A), l = z.length(); z.normalize()
    const y = new THREE.Vector3(...up).addScaledVector(z, -z.dot(new THREE.Vector3(...up))).normalize(), x = y.clone().cross(z), k = Math.floor(this.R() * 8), v0 = this.R(), all = tone * (.82 + this.R() * .34)
    const face = (n, u, wide, off) => { const sh = room && n.x * room[0] + n.y * room[1] + n.z * room[2] > .5 ? all * .42 : all; const o = this.p.length / 3, q = u.clone().multiplyScalar(wide / 2), c = n.clone().multiplyScalar(off); for (const [e, s, uu, vv] of [[A, -1, .07, 0], [A, 1, .93, 0], [B, 1, .93, l], [B, -1, .07, l]]) { const r = e.clone().add(c).addScaledVector(q, s); this.p.push(r.x, r.y, r.z); this.n.push(n.x, n.y, n.z); this.uv.push((k + .5 + uu) / 9, v0 + vv / 2.1); this.c.push(sh) } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3) }
    face(y, x, w, t / 2); face(y.clone().negate(), x, w, t / 2); face(x, y, t, w / 2); face(x.clone().negate(), y, t, w / 2)
    for (const [e, s] of [[A, -1], [B, 1]]) { const o = this.p.length / 3, n = z.clone().multiplyScalar(s); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const r = e.clone().addScaledVector(x, i * w / 2).addScaledVector(y, j * t / 2); this.p.push(r.x, r.y, r.z); this.n.push(n.x, n.y, n.z); this.uv.push((k + .5 + (i * .4 + .5)) / 9, v0 + j * t / 4); this.c.push(all * .7) } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  }
  post(x, z, y0, y1, r, tone = 1) {
    const N = 12, o = this.p.length / 3
    for (const y of [y0, y1 - .012, y1]) for (let i = 0; i <= N; i++) { const a = i / N * 6.283, q = y === y1 ? r * .9 : r; this.p.push(x + Math.cos(a) * q, y, z + Math.sin(a) * q); this.n.push(Math.cos(a), y === y1 ? 1 : 0, Math.sin(a)); this.uv.push(.066 + Math.abs(i / N * 2 - 1) * .09, y / 2.1); this.c.push(tone) }
    for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) { const a = o + k * (N + 1) + i; this.i.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1) }
    const c = this.p.length / 3; this.p.push(x, y1, z); this.n.push(0, 1, 0); this.uv.push(.2, .5); this.c.push(tone * 1.1); for (let i = 0; i < N; i++) this.i.push(c, o + 2 * (N + 1) + i, o + 2 * (N + 1) + i + 1)
  }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.uv, 2], ['shade', this.c, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i); return g }
}
export const timberMaterial = (tex, tint = [1, 1, 1]) => material({
  uniforms: {map: {value: tex.plank}, nmap: {value: tex.plank_n}, tint: {value: new THREE.Vector3(...tint)}}, side: THREE.DoubleSide,
  vertex: 'in float shade;out vec3 vP,vN;out vec2 vUv;out float vS;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;vUv=uv;vS=shade;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
  fragment: `in vec3 vP,vN;in vec2 vUv;in float vS;uniform sampler2D map,nmap;uniform vec3 tint;
  void main(){vec3 a=texture(map,vUv).rgb;a=a*a;a=mix(vec3(.17,.135,.105),a,.62)*tint*vec3(1.75,1.95,2.1)*vS;float ed=fract(vUv.x*9.-.5);a*=mix(.35,1.,smoothstep(.07,.15,ed)*smoothstep(.93,.85,ed));float g=mix(vnoise(vec2(vUv.x*190.,vUv.y*5.)),.5,smoothstep(5.,14.,length(vP-cameraPosition))),k=vnoise(vP.xz*2.3+vP.y);a*=.70+.6*g;a=mix(a,a*vec3(.72,.80,.62),smoothstep(.55,.9,k)*.5);
    vec3 n=normalize(vN),q=texture(nmap,vUv).xyz*2.-1.;vec3 t=normalize(cross(n,vec3(.13,.31,.94)));n=normalize(n+(t*q.x+cross(n,t)*q.y)*.6+(g-.5)*.12*t);
    vec3 col=shade(a,n,vP,1.,0.,.16);${OUT}}`
})
const flatDepth = () => new THREE.RawShaderMaterial({glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'precision highp float;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;in vec3 position;void main(){gl_Position=projectionMatrix*(viewMatrix*(modelMatrix*vec4(position,1.)));}', fragmentShader: 'precision highp float;out vec4 o;void main(){o=vec4(1.);}'})
export {Timber, flatDepth}

function smoothLine(points, r0, r1, step = .32) {
  const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), n = Math.max(4, Math.round(c.getLength() / step))
  return Array.from({length: n + 1}, (_, i) => { const t = i / n, p = c.getPointAt(t), d = c.getTangentAt(t); return {p: p.toArray(), d: d.toArray(), r: lerp(r0, r1, Math.pow(t, .8)), r0} })
}
/** A part: the bridge, and the few trees round it that were placed by hand. */
export async function bridge(stage) { const live = places(stage); await live.build('bridge', 420, dress); return live }
async function dress({tex, here: scene, shade: shadowScene, forest, walls, step}) {
  const T = new Timber(), {x0, x1, z, width: w} = BRIDGE, L = x0 - x1, R = random(3)
  for (let x = x0 - .1, k = 0; x > x1 + .02; x -= .192, k++) { const y = DECK - .022 + (R() - .5) * .007, o = (R() - .5) * .02; T.beam([x, y, z - w / 2 - .16 + o], [x, y + (R() - .5) * .006, z + w / 2 + .16 + o], .182, .044) }
  T.beam([x0 + .02, DECK - .03, z - w / 2 - .2], [x0 + .02, DECK - .03, z + w / 2 + .2], .2, .1, [0, 1, 0], .85)
  const bays = 10, at = i => x0 - .12 - (L - .24) * i / bays
  for (const s of [-1, 1]) {
    const e = z + s * (w / 2 + .05)
    for (let i = 0; i <= bays; i++) for (const o of i === 0 ? [0, -.62] : i === bays ? [0, .62] : [0]) T.beam([at(i) + o, -.3, e], [at(i) + o, DECK + .99, e], .1, .1, [1, 0, 0], .62)
    for (let i = 0; i < bays; i += 2) { const a = at(i) + (i ? 0 : .2), b = at(Math.min(bays, i + 2)) - (i + 2 >= bays ? .2 : 0); T.beam([a, DECK + 1.015, e - s * .01], [b, DECK + 1.015, e - s * .01], .16, .05, [0, 1, 0], 1.12); T.beam([a, DECK + .56, e - s * .07], [b, DECK + .56, e - s * .07], .045, .1, [0, 1, 0], 1); T.beam([a, DECK + .1, e - s * .07], [b, DECK + .1, e - s * .07], .045, .1, [0, 1, 0], .95) }
    for (const k of [.35, 1.05]) T.beam([x0, DECK - .15, z + s * k], [x1, DECK - .15, z + s * k], .1, .22, [0, 1, 0], .4)
  }
  const wood = new THREE.Mesh(T.geometry(), timberMaterial(tex)); scene.add(wood); shadowScene.add(new THREE.Mesh(wood.geometry, flatDepth()))
  // A treated-pine bollard stops cars at the southern end.
  const B = new Timber(); B.post(x0 + 1.55, z - .28, height(x0 + 1.55, z) - .3, height(x0 + 1.55, z) + 1.06, .078, 1.5)
  const post = new THREE.Mesh(B.geometry(), timberMaterial(tex, [.60, .58, .50])); scene.add(post); shadowScene.add(new THREE.Mesh(post.geometry, flatDepth()))

  // Low timber edging holds the earth back where the trail widens out from the deck.
  const E = new Timber(); for (const s of [-1, 1]) { const a = [x0 + .1, z + s * 1.62], b = [x0 + 4.4, z + s * 2.75]; E.beam([a[0], height(...a) + .03, a[1]], [b[0], height(...b) + .03, b[1]], .07, .16, [0, 1, 0], .8) }
  scene.add(new THREE.Mesh(E.geometry(), timberMaterial(tex)))

  for (const s of [-1, 1]) walls.line([x0 + .7, z + s * (w / 2 + .05)], [x1 - .7, z + s * (w / 2 + .05)], .05).line([x0 + .1, z + s * 1.62], [x0 + 4.4, z + s * 2.75], .04); walls.round(x0 + 1.55, z - .28, .08)
  if (!forest) return; await step()

  // The trees that frame the deck, placed from the same photographs.
  const hero = (kind, seed, stems, extra = {}) => {
    const sk = {kind, seed, wood: [], tips: [], dead: [], centre: [0, 0, 0]}, q = random(seed)
    stems.forEach((s, n) => {
      const pts = smoothLine(s.line, s.r[0], s.r[1]); if (s.root) { pts[0].r *= 1.35; pts[1].r *= 1.12 } sk.wood.push({pts, level: s.level ?? 0, seed: n * 2.3 + seed})
      for (let k = 0; k < (s.kids ?? 0); k++) { // borrow branching from a grown tree
        const d = pts[Math.round(lerp(s.from ?? .45, 1, k / Math.max(1, s.kids - 1)) * (pts.length - 1))], g = skeleton(kind, seed * 13 + n * 7 + k), f = (s.size ?? .42) * (.8 + q() * .4), a = q() * 6.283, c = Math.cos(a), z = Math.sin(a), {kept, low, crown} = above(g), now = new Map(), tr = p => [d.p[0] + (p[0] * c + p[2] * z) * f, d.p[1] + Math.max(-.3, p[1] - 3) * f, d.p[2] + (-p[0] * z + p[2] * c) * f], td = p => [p[0] * c + p[2] * z, p[1], -p[0] * z + p[2] * c]
        const set = o => ({p: tr(o.p), d: td(o.d), r: Math.min(o.r * f, d.r * .7), r0: o.r0 * f}); for (const pts of [...crown.length > 1 ? [crown] : [], ...low.map(l => l.pts)]) sk.wood.push({pts: [{...set(pts[0]), p: d.p}, ...pts.map(set)], level: 2, seed: k, stays: true})
        for (const w of kept) { const from = w.level === 1; const list = w.pts.map(o => ({p: tr(o.p), d: td(o.d), r: Math.min(o.r * f, d.r * .7), r0: o.r0 * f})); if (from) list.unshift({p: d.p, d: list[0].d, r: Math.min(d.r * .7, list[0].r * 1.2), r0: list[0].r0}); const limb = {pts: list, level: 2, seed: k, stays: from}; now.set(w, limb); sk.wood.push(limb) }
        for (const t of g.tips) if (now.has(t.w)) sk.tips.push({p: tr(t.p), d: td(t.d), w: now.get(t.w)})
      }
    })
    for (const t of sk.tips) for (let i = 0; i < 3; i++) sk.centre[i] += t.p[i] / sk.tips.length
    forest.extra.push(...sk.wood.map(w => w.pts.map(({p, r}) => [...p, r])))
    const m = meshes(sk, tex.atlas.userData.cut), wm = geometry(m.near), lm = geometry(m.leaf), mats = forest.materials, bark = extra.bark ?? mats.bark[kind]
    const o = [new Batch(wm, bark, 1), new Batch(lm, mats.leaves, 1), new Batch(wm, mats.dw, 1), new Batch(lm, mats.dl, 1)]
    for (const b of o) { b.push(0, 0, 0, 0, 1, extra.tint ?? .5, 1); b.flush() } scene.add(o[0].mesh, o[1].mesh); shadowScene.add(o[2].mesh, o[3].mesh)
  }
  const G = (x, z) => height(x, z) - .15
  // Left of the approach: a dark, rough trunk leaning north across the entrance.
  hero(1, 3, [{root: 1, r: [.25, .13], kids: 4, from: .8, size: .62, line: [[15.6, G(15.6, 6.1), 6.1], [15.45, 2.3, 5.45], [15.15, 4.5, 4.5], [14.7, 7, 3.4], [14.3, 9.6, 2.6]]}], {tint: .15})
  // Behind it: a pale limb that arches over the deck.
  hero(1, 5, [{root: 1, r: [.21, .12], kids: 3, from: .8, size: .6, line: [[11, G(11, 7.6), 7.6], [11, 1.9, 6.9], [10.6, 3.6, 5.7], [9.7, 6, 4.2], [9, 8.8, 3.2]]}, {r: [.12, .02], kids: 3, from: .55, size: .45, level: 0, line: [[10.75, 3.2, 6], [10.5, 4.1, 4.4], [10.7, 4.75, 2.2], [11.1, 5.35, -.4], [11.4, 6.2, -2.6]]}], {bark: forest.pale, tint: .8})
  // Right: two paperbark stems leaning in from the far bank of the creek.
  hero(0, 7, [{root: 1, r: [.19, .10], kids: 3, from: .6, size: .5, line: [[10.9, G(10.9, .1), .1], [10.7, 1.8, .55], [10.3, 3.8, 1.2], [10.2, 6, 1.3], [10.5, 8.2, .9]]}, {root: 1, r: [.13, .07], kids: 2, from: .65, size: .46, line: [[9.9, G(9.9, -.7), -.7], [9.5, 1.6, -.5], [8.8, 3.2, .3], [7.9, 5, .5], [7.4, 7.2, 0]]}], {tint: .7})
  // Past the deck: a heavy trunk leaning south over the turn.
  hero(1, 9, [{root: 1, r: [.26, .13], kids: 4, from: .55, size: .6, line: [[-7.6, G(-7.6, .7), .7], [-7.7, 1.8, 1.7], [-8, 3.9, 3.1], [-8.6, 6.5, 4.2], [-9, 9.2, 4.8]]}], {tint: .3})
}
