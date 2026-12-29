// The way home: a tunnel of old paperbarks, and the pony club's paddock.
import * as THREE from 'three'
import * as W from '../world.js'
import {barkMaterial, Batch, Stand, geometry} from '../forest.js'
import {above, meshes, prune, skeleton} from '../grow.js'
import {material, OUT} from '../light.js'
import {flatDepth} from '../bridge.js'
import {Solid, solidMaterial} from '../solid.js'
import {Rails, railMaterial} from './crafts.js'

// Metres past the pony club's gate: where the old trees close overhead, and where the ground between them never dries. "from()" is that gate, in metres round the lap.
const TUNNEL = [82, 172], WET = [104, 150], from = () => W.lap.stops.find(s => s.id === 'home').lap
const PINE = [.25, .215, .17], GREY = [.30, .285, .255], RAIL = [.185, .165, .14]

// Each old tree is a few stems from one foot, given as points: metres toward the trail, up, and along it, then the thickness at both ends.
// The first goes up before it leans, so its limbs close over the runners and nobody has to climb through.
const SHAPES = [
  [{line: [[0, -.35, 0], [-.22, .9, .1], [.02, 2.1, .3], [.85, 3.35, .25], [2.1, 4.35, -.1], [3.5, 5.1, -.35], [4.7, 5.9, -.2]], r: [.27, .085], kids: 5, from: .5}, {line: [[0, -.35, 0], [-.35, 1.2, -.25], [-.75, 2.8, -.55], [-.6, 4.7, -.5], [-.1, 6.6, -.9]], r: [.19, .08], kids: 3, from: .62}, {line: [[0, -.3, 0], [.1, 1.1, .5], [.3, 2.6, 1.2], [.9, 4.4, 1.9], [1.6, 6.3, 2.2]], r: [.15, .06], kids: 3, from: .6}],
  [{line: [[0, -.35, 0], [.16, .8, -.15], [-.05, 2.0, -.35], [.45, 3.4, -.3], [1.6, 4.7, .1], [3.0, 5.5, .5], [4.2, 5.7, .7]], r: [.30, .09], kids: 5, from: .52}, {line: [[0, -.35, 0], [-.3, 1.3, .35], [-.35, 3.0, .8], [.3, 5.0, 1.0], [1.0, 7.1, .7]], r: [.20, .08], kids: 4, from: .6}],
  [{line: [[0, -.35, 0], [-.3, 1.0, .05], [-.2, 2.3, -.1], [.6, 3.7, -.35], [1.9, 4.6, -.4], [3.2, 4.9, -.1], [4.6, 5.6, .3]], r: [.24, .08], kids: 5, from: .5}, {line: [[0, -.3, 0], [-.05, 1.2, -.45], [.35, 2.7, -1.1], [.6, 4.5, -1.5], [1.2, 6.2, -1.6]], r: [.16, .07], kids: 3, from: .62}, {line: [[0, -.3, 0], [-.4, 1.1, .4], [-1.0, 2.6, .8], [-1.2, 4.3, .9]], r: [.14, .06], kids: 2, from: .7}],
  [{line: [[0, -.35, 0], [.05, 1.1, .1], [.35, 2.5, 0], [.8, 4.1, -.2], [1.7, 5.7, -.1], [2.9, 6.8, .2]], r: [.31, .10], kids: 5, from: .55}, {line: [[.1, 1.7, 0], [-.5, 2.7, -.5], [-1.0, 4.1, -.8], [-.9, 5.9, -.9]], r: [.17, .07], kids: 3, from: .6}, {line: [[.6, 3.3, -.1], [1.7, 3.9, .9], [3.1, 4.3, 1.6], [4.3, 5.0, 1.8]], r: [.12, .05], kids: 3, from: .5, level: 1}]
]
// The great gum by the water where the lap leaves the trail, from Street View: a short thick trunk that parts into heavy limbs, two of them low and far out. Metres east, up and south
// of its foot, and then thickness, all drawn at five eighths of its size.
const GUM = {x: -844.3, z: -597.9, s: 1.6}, LIMBS = [
  {line: [[0, -.35, 0], [-.04, .5, 0], [0, 1.25, 0], [.14, 2.9, .1], [.35, 5, 0], [.2, 7.4, .2], [.5, 9.8, .1]], r: [.43, .06], kids: 4, from: .5},
  {line: [[.05, 1.3, 0], [.6, 2.6, -.15], [1.5, 4.5, -.3], [2.2, 6.8, -.6], [2.7, 8.6, -.9]], r: [.21, .06], kids: 3, from: .55, level: 1}, {line: [[.08, 1.15, .05], [1.0, 1.8, .3], [2.2, 2.45, .5], [3.8, 3.2, .6], [5.4, 3.8, .9], [6.7, 4.1, .8]], r: [.17, .05], kids: 4, from: .5, level: 1},
  {line: [[-.1, 1.4, 0], [-1.0, 2.5, .1], [-2.2, 3.9, .2], [-3.5, 5.6, -.1], [-4.6, 7.4, -.3]], r: [.23, .06], kids: 3, from: .55, level: 1}, {line: [[-1.0, 2.5, .1], [-2.6, 3.05, .4], [-4.4, 3.4, .6], [-6.0, 3.8, .7], [-7.1, 3.8, .9]], r: [.14, .045], kids: 3, from: .5, level: 1},
  {line: [[0, 1.6, .1], [.1, 2.6, 1.1], [0, 3.6, 2.6], [-.3, 4.6, 4.4], [-.2, 5.2, 5.9]], r: [.18, .05], kids: 3, from: .55, level: 1}, {line: [[0, 1.9, -.1], [-.3, 3.4, -1.2], [-.2, 4.9, -2.6], [.1, 6.0, -4.0], [0, 6.5, -5.2]], r: [.16, .05], kids: 3, from: .6, level: 1}
]
// The old gums round the car park, from Colin's film of 27 December and the view from above: two that the road down to it bends round, one behind the first bays, two in and behind the
// bed between the bays, and one by the water. Three more stand by the trail at the pony club, and four round its house. Their bark is rough and grey-brown all the way up. The same measure as the great gum: one that goes straight up, one that parts low.
const TALL = [
  {line: [[0, -.35, 0], [.03, 1.0, 0], [-.03, 2.15, .03], [.10, 3.75, .06], [.31, 5.6, 0], [.25, 7.5, .12], [.44, 9.2, .06]], r: [.25, .06], kids: 5, from: .5},
  {line: [[-.02, 1.95, .02], [-.62, 2.9, .2], [-1.4, 4.0, .3], [-2.0, 5.5, .2], [-2.3, 7.0, .3]], r: [.15, .05], kids: 4, from: .5, level: 1}, {line: [[.03, 2.7, 0], [.75, 3.55, -.3], [1.8, 4.55, -.55], [2.75, 5.7, -.7], [3.2, 6.9, -.55]], r: [.13, .045], kids: 4, from: .5, level: 1},
  {line: [[.07, 3.3, .06], [.2, 4.1, .9], [.12, 5.1, 1.9], [.25, 6.3, 2.6]], r: [.12, .045], kids: 4, from: .5, level: 1}, {line: [[.13, 4.0, 0], [.06, 4.9, -.95], [-.2, 5.9, -1.9], [-.12, 6.9, -2.5]], r: [.11, .04], kids: 4, from: .5, level: 1}
], FORKED = [
  {line: [[0, -.35, 0], [0, .6, 0], [.06, 1.3, 0], [.32, 2.6, -.08], [.55, 4.4, 0], [.62, 6.4, .12], [.85, 8.8, .06]], r: [.255, .055], kids: 5, from: .5}, {line: [[.02, 1.05, 0], [-.22, 1.9, .06], [-.58, 3.2, .2], [-.8, 5.0, .15], [-1.15, 7.2, .3]], r: [.20, .05], kids: 5, from: .5, level: 1},
  {line: [[.05, 1.35, 0], [.35, 2.2, .32], [.65, 3.6, .9], [.9, 5.2, 1.6], [1.1, 6.6, 2.0]], r: [.13, .045], kids: 4, from: .5, level: 1}, {line: [[.36, 2.9, -.08], [1.1, 3.8, -.5], [2.1, 4.9, -.9], [2.9, 6.1, -1.0]], r: [.11, .04], kids: 4, from: .5, level: 1}, {line: [[-.55, 3.1, .18], [-1.3, 3.9, -.3], [-2.2, 4.9, -.8], [-2.8, 6.0, -.9]], r: [.10, .04], kids: 4, from: .5, level: 1}
]
const GUMS = [[TALL, [-860.6, -627, 1.75, .3], [-871.6, -630.8, 1.62, 2.4], [-893.4, -619.6, 1.6, 4.1]], [FORKED, [-856.2, -629.6, 1.7, .2], [-900, -627.8, 1.5, 2.9], [-867.6, -598.9, 1.2, 1.7]], [FORKED, [-730.3, -529, 1.8, 2.2], [-729.6, -566.5, 1.7, .9], [-729, -574.8, 1.45, 4], [-715, -535.6, .95, 1.3], [-686.3, -512.4, 1.6, 5]], [TALL, [-712.8, -547.6, 1.15, 1.9], [-675.4, -530.9, 1.4, .6]]]
// Three by themselves near the pony club, metres past its gate and to the right of the trail: one on the grass by the water, peeled nearly white; an old one that leans back over the grass,
// where the trail bends round the car park; and one beside it with white limbs and pale leaves, grown out of two dead grey stumps. Points as for the great gum, at full size.
const LONE = [
  {at: [332, -4.6], seed: 77, size: .52, white: true, stems: [{line: [[0, -0.35, 0], [0.13, 1.3, -0.06], [0.15, 3, 0.17], [0.2, 5, -0.24], [-0.11, 7.2, -0.26]], r: [0.25, 0.08], kids: 5, from: 0.45}, {line: [[0, 1, 0], [-0.06, 2.2, -0.67], [-0.1, 3.9, -1.11], [0.03, 5.6, -1.17]], r: [0.15, 0.06], kids: 3, from: 0.5}, {line: [[0.09, 1.9, 0.04], [0.12, 3, 0.8], [0.09, 4.4, 1.43]], r: [0.11, 0.05], kids: 3, from: 0.5}]},
  {at: [351, 3], seed: 41, size: .5, stems: [{line: [[0, -0.35, 0], [0, 0.8, 0.28], [0.04, 1.7, 0.74], [0.12, 2.5, 1.1], [0.5, 3.7, 1.3], [0.9, 5.2, 1.2], [1.1, 6.9, 1.3]], r: [0.27, 0.07], kids: 5, from: 0.5}, {line: [[0.12, 2.4, 1.05], [1, 3.1, 1.5], [2.3, 3.6, 1.7], [3.7, 3.7, 1.6], [4.6, 3.3, 1.8]], r: [0.16, 0.05], kids: 4, from: 0.5}, {line: [[0.06, 2, 0.88], [-0.5, 3, 0.8], [-1.5, 4.2, 0.5], [-2.3, 5.6, 0.3]], r: [0.15, 0.05], kids: 4, from: 0.5}, {line: [[0.2, 3, 1.2], [0.1, 4.2, 2.2], [0.3, 5.4, 3.2]], r: [0.11, 0.045], kids: 3, from: 0.55}]},
  {at: [370, 2.7], seed: 58, size: .5, white: true, stems: [{line: [[0, -0.35, 0], [0.15, 1.1, 0.05], [0.05, 2, 0.2], [0.75, 2.9, 0.15], [1.05, 3.8, -0.1], [0.6, 4.6, -0.2], [1.2, 5.8, -0.3]], r: [0.19, 0.06], kids: 5, from: 0.5}, {line: [[-0.1, 0.4, 0], [-0.45, 1.7, -0.1], [-0.8, 3.1, 0.2], [-1.6, 4.4, 0.1], [-2, 5.9, 0.3]], r: [0.17, 0.055], kids: 5, from: 0.5}, {line: [[0.7, 2.9, 0.15], [1.7, 3.2, 0.5], [2.7, 3.9, 0.6]], r: [0.09, 0.04], kids: 4, from: 0.4}]}
]
/** The branches come from a grown tree, set on along each stem. */
function old(seed, stems, size = .46, kind = 0) {
  const sk = {kind, seed, wood: [], tips: [], dead: [], centre: [0, 0, 0], ...kind && {lobes: []}}, R = W.random(seed)
  stems.forEach((s, n) => {
    const c = new THREE.CatmullRomCurve3(s.line.map(p => new THREE.Vector3(...p))), N = Math.max(4, Math.round(c.getLength() / .34)), pts = Array.from({length: N + 1}, (_, i) => ({p: c.getPointAt(i / N).toArray(), d: c.getTangentAt(i / N).toArray(), r: W.lerp(...s.r, Math.pow(i / N, .75)) * W.lerp(1, .45, W.smooth(.72, 1, i / N)), r0: s.r[0]}))
    if (s.line[0][1] < 0) { pts[0].r *= 1.7; pts[1].r *= 1.4; pts[2].r *= 1.14 } sk.wood.push({pts, level: s.level ?? 0, seed: n * 2.3 + seed})
    for (let k = 0; k < s.kids; k++) {
      const at = pts[Math.round(W.lerp(s.from, 1, k / Math.max(1, s.kids - 1)) * N)], g = skeleton(kind, seed * 13 + n * 7 + k, {stems: 1}), f = size * (.85 + R() * .4), a = R() * 6.283, q = Math.cos(a), z = Math.sin(a), {kept, low, crown} = above(g), now = new Map(), [bx, , bz] = crown[0]?.p ?? [0, 0, 0], tr = p => [at.p[0] + ((p[0] - bx) * q + (p[2] - bz) * z) * f, at.p[1] + Math.max(-.2, p[1] - 3) * f, at.p[2] + (-(p[0] - bx) * z + (p[2] - bz) * q) * f], td = p => [p[0] * q + p[2] * z, p[1], -p[0] * z + p[2] * q]
      // The crown of that tree is set on where it starts, its own stem and all, and only what hangs on a branch that came along is kept.
      const held = (p, r) => p[1] > 3 && [...kept].some(w => w.pts.some(o => Math.hypot(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]) < r)), set = (o, thick) => ({p: tr(o.p), d: td(o.d), r: Math.min(o.r * f, at.r * thick), r0: o.r0 * f})
      if (crown.length > 1) sk.wood.push({pts: [{p: at.p, d: td(crown[0].d), r: Math.min(at.r * .85, crown[0].r * f * 1.3), r0: crown[0].r0 * f}, ...crown.slice(1).map(o => ({p: tr(o.p), d: td(o.d), r: Math.min(o.r * f, at.r * .8), r0: o.r0 * f}))], level: 1, seed: k})
      for (const {w, pts} of low) sk.wood.push({pts: [{p: at.p, d: td(pts[0].d), r: Math.min(pts[0].r * f, at.r * .75), r0: pts[0].r0 * f}, ...pts.map(o => set(o, .7))], level: 2, seed: k, stays: true})
      for (const w of kept) { const limb = {pts: w.pts.map(o => set(o, .7)), level: 2, seed: k, stays: w.level === 1}; now.set(w, limb); sk.wood.push(limb) }
      for (const t of g.tips) if (now.has(t.w)) sk.tips.push({p: tr(t.p), d: td(t.d), w: now.get(t.w)}); for (const t of g.dead) if (t.p[1] > 4 && R() < .4 && now.has(t.w)) sk.dead.push({p: tr(t.p), d: td(t.d), w: now.get(t.w)}); for (const l of g.lobes ?? []) if (held(l.p, 1.2)) sk.lobes.push({p: tr(l.p), r: l.r * .92})
    }
  })
  prune(sk, 1.15)
  for (const t of sk.tips) for (let i = 0; i < 3; i++) sk.centre[i] += t.p[i] / sk.tips.length
  return sk
}
/** Trees of one shape, standing where the list says. */
function batch(g, mat, home, list, share) {
  const b = new Batch(g, mat, list.length, share), box = new THREE.Box3(); for (const t of list) { b.push(t.x, t.y, t.z, t.rot, t.s, t.tint, t.stout ? 3 : 2); box.expandByPoint(new THREE.Vector3(t.x, t.y + 4, t.z)) }
  b.flush(); b.geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); b.geo.boundingSphere.radius += 9 * Math.max(1, ...list.map(t => t.s)); b.mesh.frustumCulled = true; home.add(b.mesh)
}
function veterans(tex, here, shade, forest) {
  const {height} = W, R = W.random(64), spots = SHAPES.map(() => []), mats = forest.materials, late = s => s > TUNNEL[1] + 20 ? 1 : 0
  const put = (s, off, k, scale, tint) => { const h = W.trail.heading(s + from()), [x, z] = beside(s, off), a = -Math.sign(off); spots[k].push({x, z, late: late(s), y: height(x, z) - .1, rot: Math.atan2(-Math.sin(h) * a, Math.cos(h) * a) + (R() - .5) * .4, s: scale, tint}) }
  let k = 0; for (let s = TUNNEL[0], side = -1; s < TUNNEL[1]; s += 3.6 + R() * 1.5, side = -side) put(s, side * (2.9 + R() * .9), k++ % SHAPES.length, 1.0 + R() * .24, .3 + R() * .6)
  // Past the car park three more stand between the trail and the lake.
  for (const [s, off] of [[463, -4.6], [476, -3.9], [489, -4.8]]) put(s, off, k++ % SHAPES.length, 1.1 + R() * .2, R())
  const stands = []; SHAPES.forEach((stems, i) => {
    const sk = old(31 + i, stems), m = meshes(sk, tex.atlas.userData.cut), leaf = geometry(m.leaf)
    // The tunnel and the three by the lake are drawn apart, so each is left out when you look the other way.
    for (const part of [0, 1]) { const list = spots[i].filter(t => t.late === part); if (list.length) stands.push(new Stand(m, mats.bark[0], mats.thin[0], mats.leaves, list, here)) }
    const make = (g, mat, home, share) => { for (const part of [0, 1]) { const list = spots[i].filter(t => t.late === part); if (list.length) batch(g, mat, home, list, share) } }
    make(geometry(m.far), mats.dw, shade); make(leaf, mats.dl, shade, .5)
    for (const t of spots[i]) { const c = Math.cos(t.rot), z = Math.sin(t.rot); forest.extra.push(...sk.wood.map(w => w.pts.map(({p, r}) => [(p[0] * c + p[2] * z) * t.s + t.x, p[1] * t.s + t.y, (-p[0] * z + p[2] * c) * t.s + t.z, r * t.s]))) }
  })
  const great = old(5, LIMBS, .62, 1), n = meshes(great, tex.atlas.userData.cut), only = [{...GUM, y: height(GUM.x, GUM.z) - .1, rot: 0, tint: .45}]; stands.push(new Stand(n, mats.bark[1], mats.thin[1], mats.leaves, only, here)); batch(geometry(n.far), mats.dw, shade, only); batch(geometry(n.leaf), mats.dl, shade, only, .5)
  forest.extra.push(...great.wood.map(w => w.pts.map(({p, r}) => [p[0] * GUM.s + GUM.x, p[1] * GUM.s + only[0].y, p[2] * GUM.s + GUM.z, r * GUM.s])))
  const rough = distant => barkMaterial(tex.gumbark, tex.bark_n, [3.7, 3.45, 3.15], .14, .05, distant), bark = [rough(false), rough(true)]
  for (const {at, stems, size, white, seed} of LONE) {
    const [x, z] = beside(...at), sk = old(seed, stems, size), m = meshes(sk, tex.atlas.userData.cut), leaf = geometry(m.leaf), pale = [1.75, 1.7, 1.6], one = [{x, y: height(x, z) - .1, z, rot: 0, s: 1, tint: .8}]
    stands.push(new Stand(m, ...white ? [barkMaterial(tex.paperbark, tex.bark_n, pale, .16), barkMaterial(tex.paperbark, tex.bark_n, pale, .16, .05, true)] : bark, mats.leaves, one, here)); for (const [g, mat] of [[geometry(m.far), mats.dw], [leaf, mats.dl]]) batch(g, mat, shade, one)
    if (seed !== 77) forest.extra.push(...sk.wood.map(w => w.pts.map(({p, r}) => [p[0] + x, p[1] + one[0].y, p[2] + z, r])))
  }
  GUMS.forEach(([limbs, ...at], i) => {
    const sk = old(91 + i, limbs, .66, 1); sk.wood.sort((a, b) => a.level - b.level); const m = meshes(sk, tex.atlas.userData.cut), list = at.map(([x, z, s, rot], k) => ({x, z, y: height(x, z) - .1, s, rot, stout: true, tint: .35 + k * .2})); stands.push(new Stand(m, ...bark, mats.leaves, list, here, .4)); batch(geometry(m.far), mats.dw, shade, list); batch(geometry(m.leaf), mats.dl, shade, list, .5)
    for (const t of list) { const c = Math.cos(t.rot), z = Math.sin(t.rot); forest.extra.push(...sk.wood.map(w => w.pts.map(({p, r}) => [(p[0] * c + p[2] * z) * t.s + t.x, p[1] * t.s + t.y, (-p[0] * z + p[2] * c) * t.s + t.z, r * t.s]))) }
  })
  return stands
}
/** A point beside the trail: metres along it, and metres to the right. */
const beside = (s, off) => { s += from(); const h = W.trail.heading(s), [x, z] = W.trail.at(s); return [x + Math.cos(h) * off, z + Math.sin(h) * off] }

/** The trail through the tunnel is black mud in the middle. No water stands on it. */
function mire(here) {
  const p = [], q = [], idx = [], N = 14, wide = 2.1, step = .3; let row = 0
  for (let s = WET[0] - 4; s <= WET[1] + 4; s += step, row++) { const edge = W.smooth(WET[0] - 4, WET[0] + 8, s) * W.smooth(WET[1] + 4, WET[1] - 8, s); for (let j = 0; j <= N; j++) { const u = (j / N * 2 - 1) * wide, [x, z] = beside(s, u); p.push(x, W.floor(x, z) + .022, z); q.push(u, s, edge) } if (row) for (let j = 0; j < N; j++) { const a = (row - 1) * (N + 1) + j, b = a + N + 1; idx.push(a, a + 1, b, a + 1, b + 1, b) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(idx)
  const m = new THREE.Mesh(g, material({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertex: 'in vec3 at;out vec3 vP,vQ;void main(){vP=position;vQ=at;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
    fragment: /* glsl */`in vec3 vP,vQ;void main(){vec2 p=vP.xz;float l=distance(vP,cameraPosition),near=smoothstep(18.,4.,l);
      vec4 A=texture(tNoise,p*.052),B=texture(tNoise,p*.021+.4),C=texture(tNoise,p*.31);float low=A.r*.5+B.g*.42+C.b*.10*mix(.5,1.,near),mid=1.-smoothstep(.5,2.05,abs(vQ.x+sin(vQ.y*.31)*.35));
      float k=low+mid*.36-.34+vQ.z*.10,mud=smoothstep(.34,.62,k)*vQ.z*smoothstep(2.05,1.35,abs(vQ.x));if(mud<.01)discard;
      vec3 v=normalize(cameraPosition-vP);float sv=skyVis(vP+vec3(0.,.4,0.)),s=sunlight(vP,vec3(0.,1.,0.));
      // Feet have left the mud lumpy, and it shines a little where it is damp.
      vec2 dent=vec2(texture(tNoise,p*.9).r-texture(tNoise,p*.9+vec2(.012,0.)).r,texture(tNoise,p*.9).g-texture(tNoise,p*.9+vec2(0.,.012)).g)*2.2*near;
      vec3 n=normalize(vec3(dent.x,1.,dent.y)),h=normalize(v+sun);vec3 earth=vec3(.095,.074,.053)*(.6+.8*C.r)*lightOn(n,v,sv,1.,s,0.);earth+=sunCol*s*pow(max(dot(n,h),0.),40.)*.10;
      vec3 col=earth;${OUT}outColor.a=mud*.85;}`
  })); m.renderOrder = 1; here.add(m)
}

/** Posts with one heavy rail near the top, gone grey: round the paddock as the map draws it, and between the car park and the pony club's house. */
const YARD = [[-715.6, -505], [-715.6, -570.5]], PADDOCK = [[-629, -524], [-632, -518], [-639, -503], [-716.5, -505], [-717.8, -503], [-718.6, -316.5]]
/** Its long side runs with the trail, a few steps to the right of it, and never on it. */
const paddock = () => [...PADDOCK, ...Array.from({length: 19}, (_, i) => beside(7384 - from() - i * 12, 4.9)), PADDOCK[0]]
function fences(rails, shadow) {
  const R = W.random(8)
  for (const line of [paddock(), YARD]) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 2.7)), top = []
    for (let k = 0; k <= n; k++) { const x = W.lerp(ax, bx, k / n), z = W.lerp(az, bz, k / n), y = W.height(x, z), h = 1.06 + (R() - .5) * .07, dx = (R() - .5) * .05, dz = (R() - .5) * .05, k0 = .8 + R() * .4, tone = RAIL.map(c => c * k0); top.push([x, y, z]); if (k || i === 1) for (const g of [rails, shadow]) g.piece([x, y - .3, z], [x + dx, y + h, z + dz], .14, .14, tone, {sides: g === rails ? 7 : 4}) }
    for (let k = 1; k <= n; k++) { const [a, b] = [top[k - 1], top[k]], sag = () => (R() - .5) * .05, nx = -(bz - az) / l * .085, nz = (bx - ax) / l * .085, from = [a[0] + nx, a[1] + .95 + sag(), a[2] + nz], to = [b[0] + nx, b[1] + .95 + sag(), b[2] + nz], k1 = .82 + R() * .36, tone = RAIL.map(c => c * k1); for (const g of [rails, shadow]) g.piece(from, to, .095, .12, tone, {cap: false, sides: 6}) }
  }
}
/** Short timber posts keep cars off the grass, from the pony club's gate to the car park by the lake. */
function bollards(rails, shadow) {
  const line = [[-727.5, -590.6], [-738, -592.6], [-756, -599.6], [-772, -605.4], [-795, -611.4], [-814, -617.4], [-831, -622]], R = W.random(12); let left = 0
  for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = left; for (; d < l; d += 1.7) { const x = W.lerp(a[0], b[0], d / l), z = W.lerp(a[1], b[1], d / l), y = W.height(x, z), k2 = .75 + R() * .45, t = PINE.map(c => c * k2); if (W.pathDistance(x, z) < 1.7) continue; for (const g of [rails, shadow]) g.piece([x, y - .2, z], [x + (R() - .5) * .05, y + .62 + R() * .05, z + (R() - .5) * .05], .15, .15, t, {sides: 8}) } left = d - l }
}
/** A park bench of slats on a steel frame. */
function bench(rails, shadow, x, z, turn) {
  const tone = [.20, .135, .085], c = Math.cos(turn), s = Math.sin(turn), y = W.height(x, z), at = (a, h, b) => [x + a * c - b * s, y + h, z + a * s + b * c]
  for (const g of [rails, shadow]) {
    for (const b of [-.17, -.05, .07, .19]) g.piece(at(-.9, .45, b), at(.9, .45, b), .10, .035, tone)
    for (const [h, b] of [[.62, -.25], [.76, -.29]]) g.piece(at(-.9, h, b), at(.9, h, b), .035, .10, tone)
    for (const a of [-.7, .7]) { g.piece(at(a, -.1, .16), at(a, .43, .14), .05, .05, [.06, .065, .07]); g.piece(at(a, -.1, -.20), at(a, .43, -.18), .05, .05, [.06, .065, .07]); g.piece(at(a, .40, -.20), at(a, .84, -.33), .05, .05, [.06, .065, .07]) }
  }
}

// ---------------------------------------------------------------- ponies
const COATS = {chestnut: [[.150, .066, .034], [.20, .095, .048], [.05, .04, .035]], grey: [[.50, .49, .47], [.62, .61, .58], [.10, .10, .10]], bay: [[.15, .072, .038], [.022, .018, .018], [.03, .028, .028]]}
function ponyBody(S, [coat, , hoof], sock) {
  S.loft([[0, 1.02, -.67, .05, .08], [0, 1.0, -.61, .18, .21], [0, .965, -.43, .255, .272], [0, .905, -.15, .275, .285], [0, .90, .10, .262, .272], [0, .95, .34, .222, .285], [0, .99, .50, .165, .23], [0, 1.02, .60, .07, .12]], 20, coat)
  for (const s of [-1, 1]) {
    S.loft([[s * .12, .90, .40, .07, .15], [s * .135, .66, .42, .062, .085], [s * .125, .44, .415, .044, .052], [s * .12, .39, .41, .036, .044], [s * .118, .20, .41, .029, .034], [s * .118, .115, .415, .038, .043], [s * .118, .07, .435, .037, .040, sock]], 10, coat)
    S.loft([[s * .13, .98, -.44, .09, .20], [s * .145, .74, -.43, .088, .15], [s * .135, .57, -.49, .056, .082], [s * .125, .44, -.575, .040, .058], [s * .122, .39, -.57, .034, .044], [s * .12, .21, -.55, .030, .036], [s * .12, .115, -.545, .039, .043], [s * .12, .07, -.52, .038, .040, sock]], 10, coat)
    for (const z of [.445, -.51]) S.loft([[s * .118, .075, z - .005, .040, .043], [s * .118, 0, z + .02, .054, .060]], 10, hoof)
  }
}
function ponyHead(S, [coat, mane], blaze, down) { // drawn from the foot of the neck, which is its hinge
  const n = down ? [[0, -.02, -.10, .15, .22], [0, -.05, .14, .115, .165], [0, -.20, .33, .085, .13], [0, -.36, .45, .068, .105]] : [[0, -.02, -.10, .15, .22], [0, .15, .12, .115, .18], [0, .37, .27, .082, .135], [0, .55, .36, .066, .105]], P = n.at(-1)
  S.loft(n, 14, coat); const along = down ? [0, -.98, .20] : [0, -.62, .78], up = down ? [0, .2, .98] : [0, .78, .62], h = (t, r) => [0, P[1] + along[1] * t - up[1] * r, P[2] + along[2] * t - up[2] * r]
  S.loft([[...h(-.05, -.02), .055, .06], [...h(.06, .015), .082, .098], [...h(.17, .02), .078, .092], [...h(.30, .012), .058, .068], [...h(.41, .008), .053, .058], [...h(.475, .012), .044, .046, [.10, .085, .08]], [...h(.50, .015), .018, .02, [.10, .085, .08]]], 14, coat)
  if (blaze) S.loft([[...h(.05, -.079), .018, .008], [...h(.17, -.071), .026, .008], [...h(.32, -.055), .022, .007], [...h(.43, -.048), .014, .006]], 8, [.66, .63, .58])
  for (const s of [-1, 1]) { const e = h(-.02, -.05); S.loft([[s * .045, e[1], e[2], .022, .014], [s * .056, e[1] + up[1] * .07 - along[1] * .03, e[2] + up[2] * .07 - along[2] * .03, .024, .012], [s * .056, e[1] + up[1] * .13 - along[1] * .05, e[2] + up[2] * .13 - along[2] * .05, .004, .004]], 7, coat); S.ball(s * .074, ...h(.115, -.03).slice(1), .012, .017, .017, [.012, .010, .010], 5, 8) }
  // The mane lies along the crest and falls to one side.
  const crest = n.map(([, y, z, , t]) => [y, z, t]); for (let i = 0; i < 26; i++) { const f = i / 25 * (crest.length - 1.001), a = Math.floor(f), t = f - a, [y, z, r] = [0, 1, 2].map(j => W.lerp(crest[a][j], crest[a + 1][j], t)), d = down ? [0, .93, .36] : [0, .62, -.78]; S.loft([[0, y + d[1] * r * .97, z + d[2] * r * .97, .016, .026], [.055, y + d[1] * r * .9, z + d[2] * r * .9, .016, .028], [.10, y + d[1] * r * .3 - .02, z + d[2] * r * .3, .010, .024], [.112, y + d[1] * r * .3 - .11, z + d[2] * r * .3, .003, .008]], 6, mane.map(c => c * (.8 + .4 * (i * .618 % 1)))) }
}
class Pony {
  constructor(here, shade, mirror, mat, [x, z], turn, coat, {down = false, blaze = false, size = 1, seed = 0} = {}) {
    const C = COATS[coat], flat = flatDepth(), y = W.height(x, z), body = new Solid(), head = new Solid(), tail = new Solid(); ponyBody(body, C, coat === 'chestnut' ? [.6, .57, .52] : C[0]); ponyHead(head, C, blaze, down)
    tail.loft([[0, 0, 0, .030, .030], [0, -.10, -.07, .042, .035], [0, -.34, -.10, .060, .045], [0, -.60, -.085, .052, .040], [0, -.76, -.07, .012, .012]], 10, C[1])
    this.root = new THREE.Group(); this.root.position.set(x, y, z); this.root.rotation.y = turn; this.root.scale.setScalar(size); this.head = new THREE.Group(); this.head.position.set(0, 1.08, .47); this.tail = new THREE.Group(); this.tail.position.set(0, 1.12, -.655); this.root.add(this.head, this.tail)
    for (const [g, S] of [[this.root, body], [this.head, head], [this.tail, tail]]) { const geo = S.geometry(), m = new THREE.Mesh(geo, mat); m.layers.enable(mirror); g.add(m) } here.add(this.root)
    this.root.updateMatrixWorld(true); this.root.traverse(o => { if (o.isMesh) { const s = new THREE.Mesh(o.geometry, flat); s.matrixAutoUpdate = false; s.matrix.copy(o.matrixWorld); shade.add(s) } })
    Object.assign(this, {down, seed, face: turn, yaw: 0, at: new THREE.Vector3(x, y + 1.05 * size, z)})
  }
  update(t, dt, eye) {
    const q = t * .35 + this.seed * 9, w = W.noise(q, this.seed); this.tail.rotation.set(-.05 + Math.max(0, w - .5) * .3, 0, Math.sin(t * 2.6 + this.seed) * W.smooth(.45, .8, w) * .55)
    if (this.down) { this.head.rotation.set(Math.sin(t * 1.7 + this.seed) * .025 + W.smooth(.7, .85, W.noise(q * .4, 5 + this.seed)) * -.35, (W.noise(t * .16, this.seed) - .5) * .5, 0); return }
    // The one at the fence watches you go by.
    const a = Math.atan2(eye.x - this.at.x, eye.z - this.at.z) - this.face, near = W.smooth(34, 14, Math.hypot(eye.x - this.at.x, eye.z - this.at.z)), want = W.clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.15, 1.15) * near; this.yaw = W.lerp(this.yaw, want, 1 - Math.exp(-dt * 1.6)); this.head.rotation.set(Math.sin(t * .9) * .02 - .03, this.yaw, 0, 'YXZ')
  }
}

// ---------------------------------------------------------------- the kookaburra
function kookaburra() {
  const CREAM = [.62, .57, .47], BROWN = [.115, .075, .045], DARK = [.06, .042, .03], BLUE = [.10, .27, .42], body = new Solid(), head = new Solid()
  body.loft([[0, .02, -.03, .018, .018], [0, .06, -.022, .052, .050], [0, .125, 0, .066, .062], [0, .19, .012, .058, .055], [0, .235, .016, .042, .042]], 14, CREAM)
  for (const s of [-1, 1]) { body.loft([[s * .040, .205, -.012, .018, .030], [s * .060, .150, -.028, .022, .046], [s * .054, .085, -.058, .018, .036], [s * .030, .025, -.095, .008, .016]], 10, BROWN); body.loft([[s * .074, .160, .000, .007, .018], [s * .076, .135, -.012, .008, .020], [s * .070, .110, -.028, .004, .010]], 8, BLUE); body.loft([[s * .02, .03, .005, .007, .007], [s * .022, -.008, .012, .006, .006]], 6, DARK) }
  for (let i = 0; i < 4; i++) body.loft([[0, .045 - i * .034, -.062 - i * .020, .026 + i * .002, .008], [0, .011 - i * .034, -.082 - i * .020, .028 + i * .002, .007]], 8, i % 2 ? DARK : [.26, .13, .07])
  head.loft([[0, -.028, -.020, .036, .036], [0, .012, -.004, .056, .058], [0, .046, .002, .058, .062], [0, .078, -.004, .040, .046], [0, .092, -.008, .016, .02]], 14, CREAM); head.ball(0, .084, -.010, .030, .012, .040, BROWN)
  for (const s of [-1, 1]) { head.loft([[s * .044, .044, .046, .008, .010], [s * .058, .046, .018, .008, .015], [s * .054, .040, -.030, .008, .018], [s * .030, .034, -.058, .006, .012]], 8, BROWN); head.ball(s * .046, .054, .040, .009, .010, .010, [.01, .01, .01], 5, 8) }
  head.loft([[0, .038, .045, .026, .012], [0, .034, .085, .018, .010], [0, .031, .128, .004, .003]], 10, [.045, .04, .038]); head.loft([[0, .022, .044, .024, .010], [0, .021, .085, .016, .007], [0, .026, .124, .003, .002]], 10, [.42, .33, .22]); return [body.geometry(), head.geometry()]
}

export default async function dress({here, shade, tex, forest, mirror, walls, step}) {
  const rails = new Rails(), shadow = new Rails(), solid = solidMaterial(.14); const stands = forest ? veterans(tex, here, shade, forest) : []; await step(); mire(here); fences(rails, shadow); bollards(rails, shadow); bench(rails, shadow, -751, -309, Math.PI); await step()
  const ponies = [new Pony(here, shade, mirror, solid, [-716.4, -412], -Math.PI / 2 - .25, 'chestnut', {blaze: true, seed: .3}), new Pony(here, shade, mirror, solid, [-706.5, -424], .7, 'grey', {down: true, seed: .6, size: 1.06}), new Pony(here, shade, mirror, solid, [-684, -389], 2.4, 'bay', {down: true, seed: .9, size: .97})]
  const [kb, kh] = kookaburra(), bird = new THREE.Group(), head = new THREE.Mesh(kh, solid), [bx, bz] = [-717.95, -479.5]; head.position.set(0, .262, .02); bird.add(new THREE.Mesh(kb, solid), head); bird.position.set(bx, W.height(bx, bz) + 1.25, bz); bird.rotation.y = -Math.PI / 2 - .5; bird.scale.setScalar(1.12); here.add(bird); rails.piece([bx, W.height(bx, bz), bz], [bx, W.height(bx, bz) + 1.25, bz], .13, .13, RAIL, {sides: 7})
  here.add(new THREE.Mesh(rails.geometry(), railMaterial())); const flat = shadow.geometry(), pos = flat.attributes.position.array, off = flat.attributes.off.array; for (let i = 0; i < pos.length; i++) pos[i] += off[i]; shade.add(new THREE.Mesh(flat, flatDepth())); walls.fill(flat); for (const p of ponies) walls.round(p.at.x, p.at.z, .6)
  return {
    targets: [
      {id: 'pony', name: 'A pony at the fence', at: () => ponies[0].at, range: 22, live: () => true},
      {id: 'kookaburra', name: 'Kookaburra', at: () => bird.position, range: 16, live: () => true}
    ],
    update(t, dt, eye) {
      for (const s of stands) s.look(eye); for (const p of ponies) p.update(t, dt, eye); const q = Math.round(W.noise(t * .45, 11) * 5) / 5 - .5; head.rotation.y = W.lerp(head.rotation.y, q * 2.2, 1 - Math.exp(-dt * 14)); head.rotation.z = W.lerp(head.rotation.z, (W.noise(t * .3, 4) - .5) * .5, 1 - Math.exp(-dt * 6))
    }
  }
}
