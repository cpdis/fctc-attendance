// The city at the bottom of the lake. Nobody knows who built it. They ran, by the look of it: laps, always the same way round, and at half past five their clock stopped.
// All of it is stone, set block by block when somebody first goes exploring: what the blocks look like is in `stone`, where they lie in `raise`. Its zero is the floor of the hole, see src/deep.js.
import * as THREE from 'three'
import {Rig, at as bone, geometry} from './people.js'
import {headstand} from './upside.js'
import {Walls, inside, lies, rim, site} from './deep.js'
import {random, trail} from './world.js'

const {sin, cos, PI, floor, max, min, hypot, abs, round, atan2, ceil} = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
/** What a surface is made of. */
const WALL = 0, DRUM = 1, SMOOTH = 2, ART = 3, CLAY = 4, ROCK = 5
/** Where the drawings lie on their sheet: left, top, wide, high, as parts of it. */
const ARTS = {lap: [0, 0, .5, .5], clock: [.5, 0, .5, .5], temple: [0, .5, 1, .125], bar: [0, .625, 1, .125], gate: [0, .75, 1, .125], plinth: [0, .875, 1, .125]}, ART_KEYS = Object.keys(ARTS)

/** Puts stones together into one shape, and keeps a list of what can be bumped into. */
class Mason {
  constructor(seed) { this.R = random(seed); this.p = []; this.n = []; this.t = []; this.k = []; this.i = []; this.solid = []; this.ledges = []; this.f = {x: 0, y: 0, z: 0, yaw: 0} }
  some(a, b) { return a + this.R() * (b - a) }
  /** Everything built inside `f` stands at x, z, turned by yaw. */
  at(x, z, yaw, f, y = 0) { const was = this.f; const [X, Y, Z] = this.put(x, y, z); this.f = {x: X, y: Y, z: Z, yaw: was.yaw + yaw}; f(); this.f = was }
  put(x, y, z) { const {f} = this, c = cos(f.yaw), s = sin(f.yaw); return [f.x + x * c + z * s, f.y + y, f.z - x * s + z * c] }
  bump(x, z, a, b, y0, y1, yaw = 0) { const [X, , Z] = this.put(x, 0, z), t = this.f.yaw + yaw; this.solid.push({x: X, z: Z, c: cos(t), s: sin(t), a, b, y0: y0 + this.f.y, y1: y1 + this.f.y}) }
  post(x, z, r, y0, y1) { const [X, , Z] = this.put(x, 0, z); this.solid.push({x: X, z: Z, r, y0: y0 + this.f.y, y1: y1 + this.f.y}) }
  quad(a, b, c, d, kind, seed, art) {
    const o = this.p.length / 3, u = V().subVectors(b, a), v = V().subVectors(d, a), n = V().subVectors(c, a).cross(V().subVectors(d, b)).normalize(), w = (u.length() + c.distanceTo(d)) / 2, h = (v.length() + c.distanceTo(b)) / 2
    for (const [q, s, t] of [[a, 0, 0], [b, w, 0], [c, w, h], [d, 0, h]]) { this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.t.push(s, t, w, h); this.k.push(kind, seed, art ?? 0) } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  /** Six sides round eight corners, which come in the order x, then y, then z. `skip` names sides nobody sees. */
  hexa(P, {kind = WALL, seed = this.R(), skip = ''} = {}) {
    const S = {'+x': [5, 1, 3, 7], '-x': [0, 4, 6, 2], '+y': [2, 6, 7, 3], '-y': [0, 1, 5, 4], '+z': [4, 5, 7, 6], '-z': [1, 0, 2, 3]}; for (const s in S) if (!skip.includes(s)) this.quad(...S[s].map(i => P[i]), kind, seed)
  }
  /** One block, w wide, h high and d deep with its middle at x, y, z. Lying stones are turned about their long side by `roll` and tipped by `tip`. */
  box(x, y, z, w, h, d, {yaw = 0, tip = 0, roll = 0, rough = .012, bump = false, ...o} = {}) {
    const E = new THREE.Euler(tip, yaw, roll, 'YXZ'), P = []; for (let i = 0; i < 8; i++) { const q = V((i & 1 ? .5 : -.5) * w + this.some(-rough, rough), (i & 2 ? .5 : -.5) * h + this.some(-rough, rough), (i & 4 ? .5 : -.5) * d + this.some(-rough, rough)).applyEuler(E), [a, b, c] = this.put(x + q.x, y + q.y, z + q.z); P.push(V(a, b, c)) }
    this.hexa(P, o); if (bump) this.bump(x, z, w / 2 * abs(cos(roll)) + h / 2 * abs(sin(roll)), d / 2 * abs(cos(tip)) + h / 2 * abs(sin(tip)), y - h / 2, y + h / 2, yaw)
  }
  /** Something round: rings [height, radius] from the bottom up. `m` lays it down, `jag` breaks its top off. */
  turned(x, y, z, rings, sides, {kind = DRUM, seed = this.R(), m = null, jag = 0, cap = true, wide = 0} = {}) {
    const o = this.p.length / 3, K = rings.length, R0 = max(...rings.map(r => r[1])), off = [...Array(sides + 1)].map((_, j) => jag * (.5 * sin(j / sides * 6.283 + seed * 9) + .3 * sin(j / sides * 12.57 + seed * 31) + .2 * (sin(j % sides * 91.7 + seed * 50))))
    const add = (q, n, t) => { if (m) { q.applyMatrix4(m); n.transformDirection(m) } const [a, b, c] = this.put(x + q.x, y + q.y, z + q.z), s = sin(this.f.yaw), e = cos(this.f.yaw); this.p.push(a, b, c); this.n.push(n.x * e + n.z * s, n.y, -n.x * s + n.z * e); this.t.push(...t); this.k.push(kind, seed, 0) }
    rings.forEach(([h, r], k) => { const lo = rings[max(0, k - 1)], hi = rings[min(K - 1, k + 1)], l = hypot(hi[0] - lo[0], hi[1] - lo[1]) || 1, up = -(hi[1] - lo[1]) / l, out = (hi[0] - lo[0]) / l; for (let j = 0; j <= sides; j++) { const a = j / sides * 2 * PI; add(V(sin(a) * r, h + (k === K - 1 ? off[j] : 0), cos(a) * r), V(sin(a) * out, up, cos(a) * out), [j / sides, h, wide || R0, 0]) } })
    for (let k = 0; k < K - 1; k++) for (let j = 0; j < sides; j++) { const a = o + k * (sides + 1) + j, b = a + sides + 1; this.i.push(a, a + 1, b + 1, a, b + 1, b) }
    if (cap) for (const [k, dir] of [[K - 1, 1], [0, -1]]) { const [h, r] = rings[k]; if (r < .02 || dir < 0 && !m) continue; const c = this.p.length / 3; add(V(0, h + (dir > 0 ? -jag * .25 : 0), 0), V(0, dir, 0), [0, 0, 0, 0]); this.k[this.k.length - 3] = kind === DRUM ? SMOOTH : kind; for (let j = 0; j <= sides; j++) { const a = j / sides * 2 * PI; add(V(sin(a) * r, h + (dir > 0 ? off[j] : 0), cos(a) * r), V(sin(a) * .1, dir, cos(a) * .1).normalize(), [0, 0, 0, 0]); this.k[this.k.length - 3] = kind === DRUM ? SMOOTH : kind; if (j) dir > 0 ? this.i.push(c, c + j, c + j + 1) : this.i.push(c, c + j + 1, c + j) } }
  }
  /** A column, whole or broken off. */
  column(x, z, r, h, {y = 0, broken = false, seed = this.R()} = {}) {
    this.box(x, y + .11, z, r * 2.9, .26, r * 2.9, {rough: .02}); const foot = y + .24, top = y + h, T = broken ? h - .24 : h - .24 - r * 1.3, shaft = [0, .25, .5, .75, 1].map(u => [.30 * r + u * (T - .30 * r), r * (1 - .15 * u ** 1.7)])
    this.turned(x, foot, z, [[0, r * 1.26], [.10 * r, r * 1.33], [.22 * r, r * 1.26], [.30 * r, r * 1.04]], 20, {kind: SMOOTH, cap: false}); this.turned(x, foot, z, shaft, 20, {seed, jag: broken ? .55 * r : 0, cap: broken})
    if (!broken) { const a = foot + T, q = r * .85; this.turned(x, a, z, [[0, q], [.10 * r, q * 1.05], [.20 * r, q * 1.02], [.42 * r, q * 1.22], [.70 * r, q * 1.56], [.80 * r, q * 1.58]], 20, {kind: SMOOTH, cap: false}); this.box(x, top - r * .24, z, r * 2.85, r * .50, r * 2.85) } this.post(x, z, r * 1.12, y, top)
  }
  /** What is left of a column that has come down: drums in a row on the floor, with gaps where they broke. */
  fallen(x, z, r, long, yaw, {y = null, parts = 3} = {}) {
    let u = 0; for (let k = 0; k < parts; k++) {
      const l = long / parts * this.some(.8, 1.02), t = yaw + this.some(-.07, .07), X = x + sin(yaw) * (u + l / 2), Z = z + cos(yaw) * (u + l / 2), q = r * (1 - .13 * (u + l / 2) / long), Y = (y ?? lies(...this.put(X, 0, Z).filter((_, i) => i !== 1))) + q * .72
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(PI / 2 + this.some(-.05, .05), t, 0, 'YXZ')).multiply(new THREE.Matrix4().makeRotationY(this.some(0, 6))).multiply(new THREE.Matrix4().makeTranslation(0, -l / 2, 0))
      this.turned(X, Y, Z, [[0, q], [l * .5, q * .985], [l, q * .97]], 20, {m, jag: r * .28}); this.bump(X, Z, q * .95, l / 2, Y - q, Y + q, t); u += l + this.some(.05, .5)
    }
  }
  /** A wall of real blocks along x, from `a` to `b`, as high as `top(u)` says at each place, with holes {a, b, low, high, arch}. */
  wall(a, b, top, thick, {holes = [], course = .5, long = 1.05, z = 0, y = 0} = {}) {
    const L = b - a, most = max(...[...Array(21)].map((_, i) => top(a + L * i / 20))), rows = ceil(most / course), seed = this.R() * 50
    const keep = (u, v) => u >= a && u <= b && v > 0 && v < top(u) + .30 * sin(u * 5.1 + seed) * sin(u * 1.7 + seed * 2) && !holes.some(h => { if (u < h.a || u > h.b || v < (h.low ?? 0)) return false; const m = (h.a + h.b) / 2, r = (h.b - h.a) / 2; return v < h.high - (h.arch ? r - Math.sqrt(max(0, r * r - (u - m) ** 2)) : 0) })
    for (let j = 0; j < rows; j++) { const v = (j + .5) * course; let u = a - (j % 2 ? long * .5 : 0); while (u < b - .05) { const w = long * this.some(.82, 1.18), p = max(a, u), q = min(b, u + w); u += w; if (q - p < .12) continue; const m = (p + q) / 2; if (!keep(m, v)) continue
      this.box(m, y + v, z + this.some(-.018, .018), q - p - .008, course - .008, thick + this.some(-.03, .02), {yaw: this.some(-.012, .012), rough: .010, skip: (v < course || keep(m, v - course) ? '-y' : '') + (keep(m, v + course) && keep(p + .1, v + course) && keep(q - .1, v + course) ? '+y' : '') + (keep(q + .3, v) ? '+x' : '') + (keep(p - .3, v) ? '-x' : '')}) } }
    for (let u = a + .4; u < b + .4; u += .8) { const m = min(u, b - .05), S = []; for (let j = 0; j < rows; j++) { const v = (j + .5) * course; if (!keep(m, v)) continue; const s = S.at(-1); if (s && s[1] > v - course) s[1] = v + course / 2; else S.push([v - course / 2, v + course / 2]) } for (const [p, q] of S) { this.bump(m, z, .42, thick / 2, y + p, y + q); if (q > .8 && this.R() < .22) { const [X, Y, Z] = this.put(m, y + q, z); this.ledges.push([X, Y, Z]) } } }
  }
  /** A ring of wedges over an opening. */
  arch(u, spring, r, deep, {ring = .55, n = 11, z = 0, miss = []} = {}) {
    for (let k = 0; k < n; k++) { if (miss.includes(k)) continue; const a = PI * (1 - k / n) - .008, b = PI * (1 - (k + 1) / n) + .008, key = k === n >> 1 ? .18 : 0, P = []; for (let i = 0; i < 8; i++) { const t = i & 1 ? b : a, q = i & 2 ? r + ring + key : r + this.some(-.02, .02), [X, Y, Z] = this.put(u + cos(t) * q, spring + sin(t) * q, z + (i & 4 ? .5 : -.5) * (deep + key)); P.push(V(X, Y, Z)) } this.hexa(P)
      const t = (a + b) / 2, q = r + ring / 2; this.bump(u + cos(t) * q, z, ring * .6, deep / 2, spring + sin(t) * q - ring * .55, spring + sin(t) * q + ring * .55) }
  }
  /** A drawing, cut or laid into stone: its middle, how wide and high, and which way it looks. */
  art(name, x, y, z, w, h, {yaw = 0, flat = false} = {}) { const E = new THREE.Euler(flat ? -PI / 2 : 0, yaw, 0, 'YXZ'), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = V(a * w / 2, b * h / 2, 0).applyEuler(E); return V(...this.put(x + p.x, y + p.y, z + p.z)) }); this.quad(...q, ART, this.R(), ART_KEYS.indexOf(name)) }
  /** The same on a round plate: `r` wide from its middle, laid by `on`, which says where a point across and up lies. */
  plate(name, r, on, {hole = 0, steps = 3, sides = 40} = {}) { const k = ART_KEYS.indexOf(name), seed = this.R(); for (let i = 0; i < sides; i++) for (let j = 0; j < steps; j++) { const P = [[j, i], [j + 1, i], [j + 1, i + 1], [j, i + 1]].map(([a, b]) => { const q = hole + (r - hole) * a / steps, t = b / sides * 2 * PI; return [sin(t) * q, cos(t) * q] }); this.quad(...P.map(([x, y]) => V(...this.put(...on(x, y)))), ART, seed, k); const e = this.t.length - 16; P.forEach(([x, y], n) => { this.t[e + n * 4] = x + r; this.t[e + n * 4 + 1] = y + r; this.t[e + n * 4 + 2] = this.t[e + n * 4 + 3] = 2 * r }) } }
  /** A lump of rock. */
  lump(x, y, z, r, flat = .75) {
    const o = this.p.length / 3, A = 12, B = 8, s = this.R() * 40, seed = this.R(), P = []; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = i % A / A * 2 * PI, b = PI * j / B, q = V(sin(a) * sin(b), cos(b), cos(a) * sin(b)), k = r * (1 + .24 * sin(q.x * 2.9 + s) * cos(q.z * 3.3 + s * 2) + .15 * sin(q.y * 5.1 + q.x * 4 + s * 3) + .07 * sin(q.z * 11 + s * 5)); P.push(q.multiplyScalar(k)); q.y *= flat }
    const N = P.map(() => V()); for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; for (const [e, f, g] of [[a, b, b + 1], [a, b + 1, a + 1]]) { const n = V().subVectors(P[f], P[e]).cross(V().subVectors(P[g], P[e])); for (const c of [e, f, g]) N[c].add(n) } }
    for (let j = 0; j <= B; j++) { N[j * (A + 1)].add(N[j * (A + 1) + A]); N[j * (A + 1) + A].copy(N[j * (A + 1)]) } P.forEach((q, i) => { const [a, b, c] = this.put(x + q.x, y + q.y, z + q.z), n = N[i].lengthSq() ? N[i].normalize() : V(0, q.y > 0 ? 1 : -1, 0); this.p.push(a, b, c); this.n.push(n.x, n.y, n.z); this.t.push(0, 0, 0, 0); this.k.push(ROCK, seed, 0) })
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = o + j * (A + 1) + i, b = a + A + 1; this.i.push(a, b, b + 1, a, b + 1, a + 1) } if (r > .5) this.post(x, z, r * .9, y - r * flat, y + r * flat * .9)
  }
  /** Leans everything that has been built since corner `from` over, about a point on the floor. */
  lean(from, x, z, a, b) { const m = new THREE.Matrix4().makeTranslation(x, 0, z).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(a, 0, b))).multiply(new THREE.Matrix4().makeTranslation(-x, 0, -z)), q = V(); for (let i = from * 3; i < this.p.length; i += 3) { q.fromArray(this.p, i).applyMatrix4(m).toArray(this.p, i); q.fromArray(this.n, i).transformDirection(m).toArray(this.n, i) } }
  get count() { return this.p.length / 3 }
  shape() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n.length / 3 * 4).map((_, i) => i % 4 < 3 ? round(this.n[(i >> 2) * 3 + i % 4] * 127) : 0), 4, true))
    g.setAttribute('st', f(this.t, 4)); g.setAttribute('kd', new THREE.BufferAttribute(new Uint8Array(this.k.length / 3 * 4).map((_, i) => i % 4 > 2 ? 0 : i % 4 === 1 ? this.k[(i >> 2) * 3 + 1] * 255 : this.k[(i >> 2) * 3 + i % 4]), 4)); g.setIndex(this.i); return g
  }
}

/** A runner turned to stone: which body and head, how they hold themselves (`pose` sets the skeleton), and how large. `left` cuts off all that is higher, as time does. Gives back how high they are. */
function figure(m, body, head, pose, x, y, z, yaw, size, left = 0) {
  const rig = new Rig(body, {}, head), g = geometry(body, head), {few} = g.userData, I = g.index.array, P = g.attributes.position.array, N = g.attributes.normal.array, B = g.attributes.bone.array, W = g.attributes.weight.array, T = g.attributes.tone.array
  pose(rig); rig.write(new THREE.Matrix4()); const M = rig.mats, now = new Map(), p = V(), n = V(), a = V(), o = m.count, made = []; let low = 1e9, high = -1e9
  const corner = v => { let k = now.get(v); if (k !== undefined) return k; const q = V(), s = V(); let all = 0; p.set(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]).multiplyScalar(1e-4); n.set(N[v * 4], N[v * 4 + 1], N[v * 4 + 2]); for (let i = 0; i < 4; i++) { const w = W[v * 4 + i]; if (!w) continue; const b = M[B[v * 4 + i]]; q.addScaledVector(a.copy(p).applyMatrix4(b), w); s.addScaledVector(a.copy(n).transformDirection(b), w); all += w } q.multiplyScalar(1 / all); low = min(low, q.y); high = max(high, q.y); now.set(v, k = made.length); made.push([q, s.normalize()]); return k }
  const cut = q => q.y > left + .05 * sin(q.x * 31) + .04 * cos(q.z * 27); for (let i = few.from; i < few.from + few.solid; i += 3) { if ([9, 10].includes(T[I[i] * 2])) continue; const c = [0, 1, 2].map(k => corner(I[i + k])); if (!left || !c.some(k => cut(made[k][0]))) m.i.push(...c.map(k => o + k)) }
  const mid = made.reduce((c, [q]) => c.add(q), V()).multiplyScalar(1 / made.length), seed = .2 + .6 * m.R(); m.at(x, z, yaw, () => { const c = cos(m.f.yaw), e = sin(m.f.yaw); for (const [q, n] of made) { m.p.push(...m.put((q.x - mid.x) * size, (q.y - low) * size + y, (q.z - mid.z) * size)); m.n.push(n.x * c + n.z * e, n.y, -n.x * e + n.z * c); m.t.push(0, 0, 0, 0); m.k.push(SMOOTH, seed, 0) } }); return ((left || high) - low) * size
}
/** One milk crate, cut from stone by somebody who had seen one. */
function crate(m, x, y, z, w, yaw) { m.at(x, z, yaw, () => { const h = w * .82, t = w * .085, seed = m.R(); m.box(0, y + t / 2, 0, w, t, w, {seed}); for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * (w - t) / 2, y + h / 2, b * (w - t) / 2, t * 1.3, h, t * 1.3, {seed, rough: .004}); for (const v of [.30, .62, .95]) for (const a of [-1, 1]) { m.box(0, y + h * v, a * (w - t) / 2, w, t, t, {seed, rough: .004}); m.box(a * (w - t) / 2, y + h * v, 0, t, t, w, {seed, rough: .004}) } m.bump(0, 0, w / 2, w / 2, y, y + h) }) }
const jar = (m, x, y, z, h, lie = null, yaw = 0) => { const R = [[0, .03], [.06, .07], [.25, .15], [.50, .20], [.70, .19], [.82, .10], [.86, .065], [.97, .065], [1, .09]].map(([a, r]) => [a * h, r * h]); m.turned(x, y, z, R, 14, {kind: CLAY, cap: false, m: lie === null ? null : new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(PI / 2 + lie, yaw, 0, 'YXZ'))}) }

/** Builds it all. */
export function* raise() { // in small steps, for somebody may be running along the lake meanwhile
  const m = new Mason(1130), {some} = m, S = (a, b) => m.some(a, b), ground = (x, z) => lies(x, z)
  // The road in: worn slabs between two rows of columns, a gate over it, and the great stair up the wall of the hole.
  for (let k = 0; k < 30; k++) { const v = 28 + (k + .5) * 18.6 / 30, y = (v - 28) / 18.6 * 15.4; if (k % 11 !== 7) for (const [a, w] of k % 2 ? [[-1.6, 2.5], [.95, 2.5]] : [[-1.05, 3.6], [1.8, 2]]) m.box(a + S(-.05, .05), y - .22, v, w, .62, .98, {yaw: S(-.02, .02), rough: .03}) }
  const slab = (x, z, w, d, yaw = 0, y = .02) => { if (m.R() < .09) return; m.box(x, ground(...m.put(x, 0, z).filter((_, i) => i !== 1)) + y + S(-.05, .035) - .1, z, w - .03, .24, d - .03, {yaw, tip: S(-.02, .02), roll: S(-.02, .02), skip: '-y'}) }
  for (let z = 9.4; z < 27.6; z += .95) { let x = -2.7 + S(-.2, .2); while (x < 2.3) { const w = S(.75, 1.35); slab(x + w / 2, z, w, .95, S(-.015, .015)); x += w } }
  for (const [i, z] of [12.4, 15.7, 19, 22.3].entries()) for (const a of [-1, 1]) { const whole = a < 0 ? i !== 1 : i === 0 || i === 3; m.column(a * 4.1, z, .44, whole ? 5.6 : S(1.2, 2.8), {broken: !whole, y: ground(a * 4.1, z)}) }
  m.box(-4.1, 5.93, 20.65, .95, .62, 4.4, {bump: true}); m.box(-4.1, 6.42, 20.65, 1.2, .34, 4.7); m.fallen(-3.2, 16.4, .43, 4.4, 1.25, {parts: 3}); m.fallen(5.2, 19.3, .42, 4.0, .5, {parts: 2}); m.fallen(4.6, 15.2, .42, 2.6, 2.2, {parts: 2})
  m.at(0, 25.6, 0, () => { m.wall(-4.6, 4.6, u => u > 2.6 ? 6.1 - (u - 2.6) * 1.35 : u < -3.6 ? 7.2 : 7.6, 1.9, {holes: [{a: -1.75, b: 1.75, high: 5.0, arch: true}]}); m.arch(0, 3.25, 1.75, 2.15, {n: 13}); for (const a of [-1, 1]) m.box(a * 1.98, 3.1, 0, .62, .30, 2.2, {bump: true}); m.box(-.6, 6.35, 0, 7.4, .28, 2.25); m.art('gate', -.4, 5.95, .985, 5.0, .62); m.art('gate', -.4, 5.95, -.985, 5.0, .62, {yaw: PI}) })
  yield
  // The square, with the lap laid out in small stones, and somebody who has been on their head for a very long time.
  for (let r = 5.75; r < 9.3; r += .92) { const n = round(2 * PI * r / 1.1); for (let k = 0; k < n; k++) { const a = (k + (r * 7 % 1)) / n * 2 * PI; slab(sin(a) * r, cos(a) * r, 2 * PI * r / n, .92, a) } }
  m.plate('lap', 5.32, (x, z) => { const r = hypot(x, z), t = atan2(x, z); return [x, .075 + .022 * sin(r * 1.9 + t * 3) * sin(t * 5), z] }, {steps: 6})
  for (const [w, y, h] of [[4.0, .16, .34], [3.3, .48, .34]]) m.box(0, y, 0, w, h, w, {bump: true}); m.box(0, 1.52, 0, 2.7, 1.75, 2.7, {bump: true}); m.box(0, 2.5, 0, 3.1, .26, 3.1, {bump: true}); for (let k = 0; k < 4; k++) m.at(0, 0, k * PI / 2, () => m.art('plinth', 0, 1.62, 1.372, 2.3, .29)); { const h = figure(m, 'three', 'crop', r => headstand(r, 3.9, .3, 0), 0, 2.62, 0, .5, 4.1); m.post(0, 0, 1.7, 2.62, 2.62 + h * .6); m.post(0, 0, .8, 2.62 + h * .6, 2.62 + h) }
  // The bunch has been going round them ever since, the way everybody goes round. Not all of them have lasted.
  for (const [k, [body, head, a, r, t, left]] of [['one', 'crop', .55, 7.5, .08, 0], ['two', 'pony', .92, 8.3, .60, 0], ['three', 'grey', 1.62, 7.4, .33, 0], ['two', 'bun', 2.75, 8.2, .85, 1.36], ['one', 'mop', 3.62, 7.6, .45, 0], ['three', 'dark', 4.0, 8.4, .12, .92], ['one', 'crop', 5.1, 7.5, .70, 0], ['two', 'low', 5.45, 8.4, .22, 0]].entries()) { yield; const x = sin(a) * r, z = cos(a) * r, size = 1.32; m.box(x, .20, z, 1.0, .42, 1.7, {yaw: a + PI / 2, rough: .02}); const h = figure(m, body, head, q => q.pose({t, run: 1, walk: 0, time: k}), x, .40, z, a + PI / 2, size, left); m.post(x, z, .42, 0, .4 + h) }
  for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * PI + .26, r = 9.9; if ([0, 11, 5, 6].includes(k)) continue; m.box(sin(a) * r, .28 + ground(sin(a) * r, cos(a) * r), cos(a) * r, 2.1, .56, .62, {yaw: a, bump: true, tip: k === 8 ? .4 : 0}) }
  yield
  // The temple. Its roof has come down over the middle, and the light falls through on what they kept in there.
  m.at(0, -19, 0, () => {
    for (const [i, g] of [1.1, .55, 0].entries()) { const w = 12.6 + g * 1.5, d = 17.4 + g * 1.5; for (const a of [-1, 1]) { for (let u = -w / 2 + 1; u < w / 2; u += 2) m.box(u, .2 + i * .4, a * (d / 2 - .5), 2, .42, 1, {skip: '-y'}); for (let u = -d / 2 + 1.9; u < d / 2 - 1; u += 1.95) m.box(a * (w / 2 - .5), .2 + i * .4, u, 1, .42, 1.95, {skip: '-y'}) } } m.bump(0, 0, 7.1, 9.5, -1, .4); m.bump(0, 0, 6.7, 9.1, -1, .8); m.bump(0, 0, 6.3, 8.7, -1, 1.2)
    for (let x = -5.2; x < 5.6; x += 1.3) for (let z = -7.7; z < 8; z += 1.28) if (m.R() > .05) m.box(x, 1.1 + S(-.02, .02), z, 1.28, .2, 1.26, {skip: '-y', roll: S(-.01, .01)})
    const X = 5.5, Z = 7.9, H = 6.1, B = 1.2, r = .52; for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const x = -X + i * 2.2, broken = s < 0 && i > 3; m.column(x, s * Z, r, broken ? S(1.4, 3.6) : H, {y: B, broken}) } for (let i = 1; i < 7; i++) for (const s of [1, -1]) { const z = Z - i * 2.257, broken = s > 0 && (i === 4 || i === 5); m.column(s * X, z, r, broken ? S(1, 3.4) : H, {y: B, broken}) }
    // What lies across the columns: beams, the band with its upright grooves, and the ledge.
    const over = (x0, z0, x1, z1) => { const L = hypot(x1 - x0, z1 - z0), yaw = atan2(-(z1 - z0), x1 - x0), y = B + H; m.at((x0 + x1) / 2, (z0 + z1) / 2, yaw, () => { const n = max(1, round(L / 2.2)); for (let k = 0; k < n; k++) { const w = L / n, u = -L / 2 + (k + .5) * w; m.box(u, y + .31, 0, w - .02, .62, 1.06, {rough: .018}); m.box(u, y + .91, 0, w - .02, .56, .94, {rough: .012}) } for (let u = -L / 2 + .18; u <= L / 2; u += 1.1) for (const s of [-1, 1]) { if (m.R() < .08) continue; for (const e of [-.13, 0, .13]) m.box(u + e, y + .91, s * .50, .10, .54, .12, {rough: .004, skip: '-y+y'}) } m.box(0, y + 1.31, 0, L + .3, .24, 1.56, {rough: .02}); m.bump(0, 0, L / 2, .55, y, y + 1.4) }) }
    over(-X - .5, Z, X + .5, Z); over(-X, Z - .5, -X, -Z + .5); over(X, Z - .5, X, Z - 6.3); over(-X - .5, -Z, 1.4, -Z); m.art('temple', 0, B + H + .31, Z + .56, 5.0, .55)
    m.box(4.2, 1.55, -5.4, .9, .62, 2.3, {yaw: .7, roll: .35, bump: true}); m.box(6.9, .5, -3.2, .95, .6, 2.1, {yaw: 1.9, roll: .5, bump: true}); m.box(7.9, .4, -.4, .9, .6, 1.9, {yaw: .3, tip: .3, bump: true}); m.fallen(6.8, -1.9, .5, 3.2, 1.2, {parts: 2, y: .3}); m.fallen(-8.6, 6, .5, 5.2, .15, {parts: 3})
    // The gable toward the square, and what is left of the roof.
    const G = B + H + 1.43, W = X + .95, P = 2.1; for (const [z, d, k] of [[Z, .62, .86], [Z, .98, 1]]) { const tri = k < 1; if (tri) { const N = 8; for (let i = 0; i < N; i++) { const a = -W * k + i / N * 2 * W * k, b = -W * k + (i + 1) / N * 2 * W * k, h = u => max(.02, P * k * (1 - abs(u) / (W * k))), q = []; for (let c = 0; c < 8; c++) q.push(V(...m.put(c & 1 ? b : a, G + (c & 2 ? h(c & 1 ? b : a) : 0), z + (c & 4 ? .5 : -.5) * d))); m.hexa(q, {skip: '-y'}) } } else for (const s of [-1, 1]) { const l = hypot(W, P), t = atan2(P, W), n = 5; for (let i = 0; i < n; i++) { if (s > 0 && i === 3) continue; const u = (i + .5) / n; m.box(s * W * (1 - u), G + P * u + .10, z, l / n - .02, .30, d, {roll: -s * t}) } } } m.bump(0, Z, 3.4, .4, G, G + 1.1); m.bump(0, Z, 1.4, .4, G + 1, G + 2.1); m.box(0, G + P + .22, Z, 1.5, .34, 1.0); figure(m, 'one', 'crop', q => q.pose({t: .08, run: 1, walk: 0, time: 0}), 0, G + P + .38, Z, PI / 2, 1.15)
    const t = atan2(P, W), l = hypot(W, P), gone = (x, z) => hypot((x - .8) / 1.15, z - 1.0) < 3.3 || z < -4.2 && x > .4 || z < -6; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let k = 0; k < 11; k++) { const u = (i + .5) / 4, x = s * W * (1 - u), z = Z - .9 - k * 1.42; if (gone(x, z) || m.R() < .05) continue; m.box(x, G + P * u - .05 + S(-.02, .02), z, l / 4 - .03, .20, 1.40, {roll: -s * t + S(-.02, .02), yaw: S(-.015, .015)}); m.bump(x, z, W / 8, .7, G + P * u - .35, G + P * u + .3) }
    for (let k = 0; k < 9; k++) { const z = Z - 1.6 - k * 1.75; if (z < -5.6) break; m.box(-X / 2 + (k === 4 ? -.7 : 0), G - .16, z, X + .2 - (k === 4 ? 1.6 : 0), .36, .36, {rough: .02}); if (hypot(.8 - X / 2, z - 1) > 2.6) m.box(X / 2, G - .16, z, X + .2, .36, .36, {rough: .02}) }
    // The room in the middle, open to the front.
    m.at(0, 0, 0, () => { const C = 3.1, D = 4.6, high = u => 5.4 - 1.6 * max(0, sin(u * .7 + 1)); m.at(-C, 0, PI / 2, () => m.wall(-D, D, u => high(u) + .6, .62), B); m.at(C, 0, PI / 2, () => m.wall(-D, D, u => max(1.2, 5.2 - max(0, u + 1.6) * 1.1), .62), B); m.at(0, -D, 0, () => m.wall(-C, C, u => 5.2 - max(0, u) * .7, .62), B); m.at(0, D, 0, () => m.wall(-C, C, () => 5.2, .62, {holes: [{a: -1.15, b: 1.15, high: 4.2}]}), B); m.box(0, B + 4.42, D, 3.2, .44, .78, {bump: true}) })
    // On a table of stone, what they stood on to say what had to be said.
    m.box(0, B + .28, -.4, 3.6, .5, 2.4, {bump: true}); const T = B + .53, w = .82, h = w * .82; crate(m, -.86, T, -.42, w, .06); crate(m, 0, T, -.36, w, -.05); crate(m, .88, T, -.44, w, .10); crate(m, -.44, T + h, -.40, w, -.08); crate(m, .45, T + h, -.38, w, .04); crate(m, .02, T + 2 * h, -.40, w, .12); crate(m, 2.0, B, 1.5, w, .7); for (const [x, z, q] of [[-2.3, 2.6, 1], [-2.0, 3.2, .85], [2.3, -3.4, 1.05], [-2.4, -3.6, .95], [-1.7, -3.7, 1.1]]) jar(m, x, B, z, q)
    m.box(-1.6, B + .24, 2.2, 1.6, .2, 1.4, {yaw: .5, roll: .22}); m.box(1.5, B + .3, 2.9, 1.5, .2, 1.3, {yaw: 1.2, tip: .3}); m.box(.5, B + .2, 1.6, 1.0, .2, 1.4, {yaw: 2.1, roll: -.12})
  })
  yield
  // The tower with the clock. It has leaned a little ever since.
  { const from = m.count, solids = m.solid.length, X = -17.5, Z = -16; m.at(X, Z, .62, () => {
    const W = 2.1, H = 12.6; m.box(0, .3, 0, 5.4, .8, 5.4); m.box(0, .85, 0, 4.8, .5, 4.8); for (let k = 0; k < 4; k++) m.at(0, 0, k * PI / 2, () => m.at(0, W - .3, 0, () => { m.wall(-W, W - .6, u => k === 1 ? H - max(0, u + .4) * 1.5 : k === 2 ? H - 1.4 - max(0, .6 - u) * .8 : H, .6, {y: 1, course: .6, long: 1.2, holes: [{a: -1.05, b: .75, low: 8.7, high: 11.6, arch: true}, ...k === 0 ? [{a: -.85, b: .55, high: 2.7, arch: true}] : [{a: -.4, b: .1, low: 3.6, high: 4.9}]]}); m.arch(-.15, 11.7, .9, .72, {ring: .34, n: 9}) }))
    for (const y of [6.0, 9.3]) for (let k = 0; k < 4; k++) m.at(0, 0, k * PI / 2, () => m.box(0, y, W + .08, 4.6, .26, .36, {rough: .02})); for (const k of [0, 1, 3]) m.at(0, 0, k * PI / 2, () => { m.turned(0, 7.65, W, [[0, 1.5], [.10, 1.52], [.16, 1.44]], 32, {kind: SMOOTH, m: new THREE.Matrix4().makeRotationX(PI / 2)}); m.plate('clock', 1.40, (x, y) => [x, 7.65 + y, W + .17], {steps: 1, sides: 32}) })
  }); m.lean(from, X, Z, .035, -.055); for (let i = solids; i < m.solid.length; i++) { const w = m.solid[i], y = (w.y0 + w.y1) / 2; w.x += .055 * y; w.z += .035 * y } }
  yield
  // The theatre: seats in half circles round a floor.
  m.at(15.2, 4.5, -PI / 2, () => { for (let k = 0; k < 7; k++) { const r = 4.2 + k * 1.02, n = round(PI * r / 1.7); for (let i = 0; i < n; i++) { const a = PI * .5 + (i + .5) / n * PI; if (abs(a - PI) < .5 / r || k > 4 && a > 4.0 && m.R() < .75 || m.R() < .04) continue; const x = sin(a) * r, z = -cos(a) * r * -1, h = .42 * (k + 1), [gx, , gz] = m.put(x, 0, z), y = ground(gx, gz); m.box(x, y + h / 2 - .1, z, PI * r / n - .04, h + .2, 1.0, {yaw: a, rough: .02, bump: true, skip: '-y'}) } } m.wall(-5.4, 5.4, u => 2.2 + 1.7 * sin(u * .9 + 2) ** 2 * (u < 2 ? 1 : .35), .7, {z: 1.6, holes: [{a: -3.7, b: -2.5, high: 2.3}, {a: 2.5, b: 3.7, high: 2.3}, {a: -.8, b: .8, high: 2.8}]}); for (const x of [-4.6, -1.7, 1.7]) m.column(x, .6, .26, x < 0 ? 3.1 : 1.4, {broken: x > 0}) })
  yield
  // A bar on the corner of the square, as they had them in Pompeii: a counter with jars let into it. This one had everything on tap.
  const house = (x, z, yaw, w, d, h, holes, f) => m.at(x, z, yaw, () => { const y = -.3, top = (k, u) => max(.6, h * (.62 + .5 * sin(u * .8 + k * 1.9 + x)) + .3); for (let k = 0; k < 4; k++) { const L = k % 2 ? d : w, D = k % 2 ? w : d; m.at(0, 0, k * PI / 2, () => m.at(0, D / 2, 0, () => m.wall(-L / 2 - .25, L / 2 - .25, u => holes[k]?.tall ?? min(h, top(k, u)), .5, {y, holes: holes[k]?.map(q => ({...q, high: q.high + .3, low: q.low && q.low + .3})) ?? []}))) } f?.() })
  yield; house(-14.4, 4.4, PI / 2, 7.6, 5.2, 3.6, {0: Object.assign([{a: -3.0, b: .7, low: 1.0, high: 2.75}, {a: 1.3, b: 2.6, high: 2.75}], {tall: 3.95}), 1: [{a: -.6, b: .5, low: 1.3, high: 2.3}]}, () => { m.box(-1.1, .98, 2.75, 4.0, .16, .95, {bump: true}); m.box(-2.75, .98, 1.4, .95, .16, 2.4, {bump: true}); m.box(-2.75, .45, 1.4, .8, 1.0, 2.3); for (const x of [-2.3, -1.45, -.6, .25]) m.turned(x, 1.04, 2.62, [[0, .17], [.045, .24], [.05, .17], [-.35, .13]], 18, {kind: CLAY, cap: false}); m.box(-.15, 2.92, 2.62, 6.4, .5, .72, {rough: .014, bump: true}); m.art('bar', -.15, 2.92, 2.99, 4.2, .46); for (let k = 0; k < 9; k++) jar(m, -2.9 + k * .52 + S(-.05, .05), -.1, -1.9 + S(-.1, .1), S(.95, 1.15)); jar(m, 1.0, .15, -.3, 1.05, .05, 1.1); jar(m, -.3, .15, .5, 1, -.04, 2.6); crate(m, 2.0, 0, -1.2, .7, .3); crate(m, 1.9, .57, -1.15, .7, .1) })
  yield; house(-15.2, 14.6, .22, 6.4, 5.4, 3.4, {1: [{a: -.7, b: .6, high: 2.5}], 3: [{a: -.5, b: .6, low: 1.2, high: 2.2}]}, () => { jar(m, 1.4, 0, 1.2, 1.1); jar(m, 1.9, 0, .7, .95); m.box(-1.2, .3, -.6, 1.7, .5, .9, {bump: true}) })
  yield; house(-22.8, 5.0, -.15, 5.6, 6.8, 3.9, {1: [{a: -2.1, b: -.8, high: 2.6}, {a: .6, b: 1.6, low: 1.2, high: 2.4}], 0: [{a: -.6, b: .7, low: 1.2, high: 2.4}]}); house(-14.0, -6.6, .1, 5.2, 4.6, 3.0, {0: [{a: -.6, b: .7, high: 2.4}]}, () => jar(m, .8, 0, -.8, 1.1)); house(12.0, 18.5, -.5, 6.6, 5.0, 3.3, {3: [{a: -.6, b: .7, high: 2.4}], 2: [{a: -.6, b: .7, low: 1.2, high: 2.3}]}, () => { jar(m, 1.6, .2, .8, 1, .03, .4) })
  yield
  // What brought them their water, of all things.
  { const A = [27.5, -8.5], B = [11.5, -25.2], L = hypot(B[0] - A[0], B[1] - A[1]), yaw = atan2(-(B[1] - A[1]), B[0] - A[0]), n = 4, step = L / n; m.at((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, yaw, () => { for (let k = 0; k <= n; k++) { const u = -L / 2 + k * step, short = k === 3; m.wall(u - .8, u + .8, () => short ? 3.2 : 5.6, 1.7, {course: .56, long: 1.5}); if (!short) m.box(u, 5.62, 0, 1.95, .30, 2.0, {bump: true}) } for (const k of [0, 1]) { const u = -L / 2 + (k + .5) * step, r = step / 2 - .8; m.arch(u, 5.75, r, 1.6, {ring: .5, n: 11}); m.wall(u - step / 2, u + step / 2, () => 3.3, 1.5, {y: 5.75, holes: [{a: u - r - .45, b: u + r + .45, high: r + .42, arch: true}]}); m.box(u, 9.2, 0, step - .02, .34, 1.9, {bump: true}); for (const s of [-1, 1]) m.box(u, 9.6, s * .72, step - .02, .5, .3) } m.arch(-L / 2 + 2.5 * step, 5.75, step / 2 - .8, 1.6, {ring: .5, n: 11, miss: [3, 4, 5, 6, 7, 8, 9, 10]}); for (let k = 0; k < 9; k++) m.box(2.6 + S(-2.2, 2.2), .15, S(-2.4, 2.4), S(.8, 1.4), .5, S(.6, 1), {yaw: S(0, 3), tip: S(-.5, .5), roll: S(-.4, .4)}) }) }
  yield
  // A few that stood alone, and what has come down everywhere.
  for (const [x, z, h, whole] of [[9.4, 10.6, 4.4, 1], [-9.8, 9.9, 2.1, 0], [10.2, -8.2, 3.0, 0], [-9.6, -9.4, 4.4, 1], [22.5, 14.5, 2.4, 0], [-22, 13.8, 3.6, 0], [-6.6, 23.4, 1.6, 0], [7.3, 24.2, 3.1, 0]]) m.column(x, z, .38, h, {broken: !whole, y: ground(x, z)}); m.fallen(8.4, 12.6, .36, 3.6, 2.6, {parts: 2}); m.fallen(-24, 14, .36, 4.2, 2.0, {parts: 3})
  const clear = (x, z, r) => !(abs(x) < 3 + r && z > 8) && hypot(x, z) > 6 + r && !m.solid.some(w => w.y1 > .7 && Walls.off(w, x, z) < r); for (let k = 0, n = 0; k < 900 && n < 190; k++) { const a = m.R() * 2 * PI, r = 6 + 24 * Math.sqrt(m.R()), x = sin(a) * r, z = cos(a) * r, big = m.R(); if (!clear(x, z, .5)) continue; n++; const w = S(.25, .7) + (big > .8 ? .5 : 0); m.box(x, ground(x, z) + w * .12, z, w * S(1, 1.8), w * S(.5, .9), w, {yaw: S(0, 6), tip: S(-.5, .5), roll: S(-.5, .5), rough: .05, bump: w > .9}) }
  yield
  // Rock at the foot of the wall all round, and on the ledge halfway up.
  for (let k = 0; k < 64; k++) { const a = (k + m.R()) / 64 * 2 * PI, R = rim(a), ledge = k % 3 === 0, r = ledge ? R - 5.8 + S(-.5, .5) : R - 14.4 + S(-1.6, 1.4); if (cos(a) > .985) continue; const q = ledge ? S(.4, 1.1) : S(.6, 2.1); m.lump(sin(a) * r, (ledge ? 9.6 : 0) + q * .15, cos(a) * r, q, S(.55, .9)) }
  yield
  return m
}

/** The road over the shallows, from near where you went in to the edge: slabs, and what is left of the columns beside it. It is laid anew for each dive. */
export function road(x, z, bed) {
  const m = new Mason(77), S = (a, b) => m.some(a, b), dx = x - site.x, dz = z - site.z, L = hypot(dx, dz), [ax, az] = inside(x, z), yaw = atan2(ax, az), R = rim(yaw), end = L - 7, high = v => bed(site.x + dx / L * v, site.z + dz / L * v) + 20
  m.at(0, 0, yaw, () => {
    for (let v = R + .3; v < end; v += .95) { const y = high(v), thin = smoothish((end - v) / 16); let u = -1.7 + S(-.15, .15); while (u < 1.5) { const w = S(.7, 1.3); if (m.R() < .25 + .67 * thin) m.box(u + w / 2, y - .07 + S(-.05, .03), v, w - .03, .24, .92, {yaw: S(-.03, .03), tip: S(-.03, .03), roll: S(-.03, .03), skip: '-y'}); u += w } }
    let k = 0; for (let v = R + 1.6; v < end - 1; v += 5.2, k++) for (const a of [-1, 1]) { const y = high(v), h = k ? S(.5, 2.1) : 3.3; if (k && m.R() < .22) { m.fallen(a * 2.6, v, .30, S(1.4, 2.4), S(0, 6), {parts: 2, y}); continue } m.column(a * 2.7, v, .34, h, {broken: !!k, y}) }
    { const y = high(R + 1.6); m.box(0, y + 3.53, R + 1.6, 6.6, .46, .86, {bump: true}); m.box(0, y + 3.84, R + 1.6, 7.0, .2, 1.1) }
  }); return m
}
const smoothish = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t) }

/** What is cut and laid into the stone, on one sheet. */
export function drawings() {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), H = N / 2; g.fillStyle = '#000'; g.fillRect(0, 0, N, N)
  { // the lap, as a mosaic
    g.save(); g.translate(H / 2, H / 2); const disc = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill() }; disc(300, '#8f8468'); disc(256, '#4a3d33'); disc(244, '#b9ad8d'); for (let k = 0; k < 48; k++) { const a = k / 48 * 2 * PI; g.fillStyle = k % 2 ? '#8c4a38' : '#3c4b50'; g.beginPath(); g.moveTo(sin(a - .06) * 240, cos(a - .06) * 240); g.lineTo(sin(a) * 214, cos(a) * 214); g.lineTo(sin(a + .06) * 240, cos(a + .06) * 240); g.fill() } disc(211, '#4a3d33'); disc(204, '#c2b797')
    const P = []; for (let s = 0; s < trail.length; s += 25) P.push(trail.at(s)); const X = P.map(p => p[0]), Z = P.map(p => p[1]), mx = (min(...X) + max(...X)) / 2, mz = (min(...Z) + max(...Z)) / 2, k = 172 / max(...P.map(p => hypot(p[0] - mx, p[1] - mz))); g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] - mx) * k, (p[1] - mz) * k)); g.closePath(); g.fillStyle = '#3f6e74'; g.fill(); g.lineJoin = 'round'; g.lineWidth = 17; g.strokeStyle = '#4a3d33'; g.stroke(); g.lineWidth = 10; g.strokeStyle = '#c9657a'; g.stroke(); g.restore()
  }
  { // the clock, stopped at half past five
    g.save(); g.translate(H * 1.5, H / 2); g.fillStyle = '#000'; g.fillRect(-H / 2, -H / 2, H, H); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 9; for (const r of [240, 168]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke() } g.font = '700 50px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    'XII I II III IIII V VI VII VIII IX X XI'.split(' ').forEach((t, i) => { g.save(); g.rotate(i / 12 * 2 * PI); g.fillText(t, 0, -203); g.restore() }); const hand = (a, l, w) => { g.save(); g.rotate(a); g.beginPath(); g.moveTo(-w, 28); g.lineTo(-w * .7, -l + 34); g.lineTo(-w * 1.9, -l + 34); g.lineTo(0, -l); g.lineTo(w * 1.9, -l + 34); g.lineTo(w * .7, -l + 34); g.lineTo(w, 28); g.fill(); g.restore() }; hand(5.5 / 12 * 2 * PI, 108, 9); hand(PI, 158, 7); g.beginPath(); g.arc(0, 0, 19, 0, 7); g.fill(); g.restore()
  }
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; const line = (k, t, size) => { g.font = `700 ${size}px Georgia, "Times New Roman", serif`; const gap = size * .16, W = [...t].reduce((s, ch) => s + g.measureText(ch).width + gap, -gap); let x = H - W / 2; g.textAlign = 'left'; for (const ch of t) { g.fillText(ch, x, H + 64 + k * 128); x += g.measureText(ch).width + gap } }
  line(0, 'F · C · T · C', 104); line(1, 'FILAMENTVM', 104); line(2, 'OCTO · MILIA', 104); line(3, 'DVO · MINVTA', 104); return c
}

/** What limestone is like close up: which way it faces (r, g), how light it is (b) and how high (a). Grains, soft hollows, and the small holes that water leaves. */
export function* grain(N = 512) {
  const H = new Float32Array(N * N), L = new Float32Array(N * N), R = random(8), px = new Uint8Array(N * N * 4), dent = (x, y, r, deep) => { for (let j = floor(y - r); j <= y + r; j++) for (let i = floor(x - r); i <= x + r; i++) { const d = ((i - x) ** 2 + (j - y) ** 2) / (r * r); if (d < 1) H[(j & N - 1) * N + (i & N - 1)] -= deep * (1 - d) ** 1.5 } }
  for (const [p, w, l] of [[4, .30, .34], [9, .24, .26], [21, .16, .18], [47, .10, .12], [103, .055, .08], [211, .030, .06]]) {
    const G = Array.from({length: p * p}, () => { const a = R() * 2 * PI; return [cos(a), sin(a)] }), f = t => t * t * t * (t * (t * 6 - 15) + 10); for (let j = 0; j < N; j++) { if (j % 48 === 47) yield; const v = j / N * p, y = v | 0, b = v - y, t = f(b), y1 = (y + 1) % p; for (let i = 0; i < N; i++) { const u = i / N * p, x = u | 0, a = u - x, s = f(a), x1 = (x + 1) % p, A = G[y * p + x], B = G[y * p + x1], C = G[y1 * p + x], D = G[y1 * p + x1], e = A[0] * a + A[1] * b, g = B[0] * (a - 1) + B[1] * b, c = C[0] * a + C[1] * (b - 1), d = D[0] * (a - 1) + D[1] * (b - 1), n = (e + (g - e) * s) * (1 - t) + (c + (d - c) * s) * t; H[j * N + i] += n * w; L[j * N + i] += n * l } }
  }
  yield; for (let k = 0; k < 420; k++) dent(R() * N, R() * N, 2 + R() ** 3 * 11, .04 + R() * .13); for (let k = 0; k < 9; k++) { let x = R() * N, y = R() * N, a = R() * 6.28; for (let i = 0; i < 90; i++) { dent(x, y, 1.6 + R() * 1.6, .07); a += (R() - .5) * .7; x += cos(a) * 1.6; y += sin(a) * 1.6 } }
  for (let j = 0, k = 0; j < N; j++) for (let i = (j % 96 ? 0 : (yield, 0)); i < N; i++, k += 4) { const e = H[j * N + i], x = (H[j * N + (i + 1 & N - 1)] - H[j * N + (i - 1 & N - 1)]) * 11, y = (H[(j + 1 & N - 1) * N + i] - H[(j - 1 & N - 1) * N + i]) * 11, l = hypot(x, y, 1); px[k] = 127.5 - 127 * x / l; px[k + 1] = 127.5 - 127 * y / l; px[k + 2] = max(0, min(255, 255 * (.52 + L[j * N + i] * .9 + min(0, e + .05) * 1.1))); px[k + 3] = max(0, min(255, 255 * (.6 + e))) }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t
}

/** How the stone looks. Its zero is that of the city. WATER is the light down there, and BELOW what the water does to it, see src/dive.js. */
export const stone = (WATER, BELOW) => ({
  vertex: `in vec4 st;in vec4 kd;out vec3 vP,vN,vL,vM;out vec4 vT;flat out vec3 vK;void main(){vL=position;vM=normal;vT=st;vK=vec3(kd.x,kd.y/255.,kd.z);vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragment: /* glsl */`in vec3 vP,vN,vL,vM;in vec4 vT;flat in vec3 vK;uniform mat4 modelMatrix;uniform sampler2D arts,grain;uniform vec4 artAt[${ART_KEYS.length}];${WATER}
  float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  vec3 raised(vec3 n,float h){vec3 x=dFdx(vP),y=dFdy(vP),r=cross(y,n),s=cross(n,x);float d=dot(x,r);return normalize(abs(d)*n-sign(d)*(dFdx(h)*r+dFdy(h)*s));}
  void main(){
    float kind=vK.x,seed=vK.y,l=distance(cameraPosition,vP),fine=ss(16.,3.,l);vec3 n=normalize(vN),M=normalize(vM),m=abs(M);
    // The grain is laid on from whichever of three sides looks at the face most squarely.
    vec3 U=m.y>max(m.x,m.z)||m.x<=m.z?vec3(1.,0.,0.):vec3(0.,0.,1.),W=m.y>max(m.x,m.z)?vec3(0.,0.,1.):vec3(0.,1.,0.);vec2 q=vec2(dot(vL,U),dot(vL,W)),o=vec2(seed*7.3,seed*3.1);
    vec4 g1=texture(grain,q*.58+o),g2=texture(grain,q.yx*vec2(1.,-1.)*.135+o.yx),g3=texture(grain,q*2.7+o);float a=texture(tNoise,q*.041+.3).a,c=g1.b,b=g2.b,fleck=g3.b;
    vec2 dn=(g1.xy-.5)*1.5+(g2.yx-.5)*vec2(-1.,1.)*1.1+(g3.xy-.5)*.7*ss(5.,1.,l);
    float h=0.,gap=0.,tone=seed;vec3 col;
    if(kind<.5||kind>2.5&&kind<3.5){
      // Blocks have worn edges. A large face is many blocks.
      vec2 p=vT.xy,s=vT.zw;if(kind<.5&&(s.x>2.6||s.y>1.3)&&s.y>.45){float hi=s.y/max(1.,floor(s.y/.55+.5)),row=floor(p.y/hi),w=s.x/max(1.,floor(s.x/1.15+.5)),u=p.x+w*.5*mod(row,2.)+s.x;float cell=floor(u/w);p=vec2(u-cell*w,p.y-row*hi);s=vec2(w,hi);tone=hash2(vec2(cell,row)+seed*17.);}
      vec2 e=min(p,s-p);float edge=min(e.x,e.y)+(b-.5)*.075+(c-.5)*.030;h-=.034*(1.-ss(-.01,.055,edge));gap=1.-ss(-.012,.016+l*pix*.8,edge);if(kind>1.)gap=0.;
    }else if(kind<1.5){
      // Twenty grooves up the shaft, and a joint wherever one drum stands on the next.
      float f=abs(fract(vT.x*20.)-.5)*2.,v=vT.y/1.35,j=abs(fract(v)-.5)*2.;tone=hash2(vec2(floor(v),seed*31.));float near_=ss(26.,9.,l),worn=ss(.62,.40,b);h+=.050*vT.z*sqrt(f)*2.*near_*(1.-.7*worn);gap=ss(1.-(.022+l*pix*1.2)/1.35,1.,j)*.8;h-=gap*.02;gap=max(gap,(1.-f)*.40*mix(.6,1.,near_)*(1.-.6*worn));
    }
    float light=clamp(.5+(c-.5)*.9+(b-.5)*.75+(fleck-.5)*.35*ss(6.,1.5,l),0.,1.);vec3 lime=mix(vec3(.215,.180,.122),vec3(.50,.455,.345),light)*(.76+.36*tone);
    if(kind>1.5&&kind<2.5){lime=mix(vec3(.330,.305,.240),vec3(.560,.535,.450),light);dn*=.5;}if(kind>3.5&&kind<4.5)lime=mix(vec3(.24,.100,.050),vec3(.42,.205,.115),light)*(.75+.5*seed);if(kind>4.5){lime=mix(vec3(.150,.124,.082),vec3(.390,.345,.250),light);dn*=1.5;}
    col=mix(lime,lime*vec3(1.16,.92,.66),ss(.52,.66,a)*.5);
    if(kind>2.5&&kind<3.5){
      vec4 r=artAt[int(vK.z+.5)];vec2 u=vT.xy/vT.zw;
      if(vK.z<.5){ // small stones, each of one colour
        float w=.075;vec2 g=vT.xy/w,i=floor(g),f=min(fract(g),1.-fract(g));vec3 t=texture(arts,r.xy+(i+.5)*w/vT.zw*r.zw).rgb;t*=t;float k=hash2(i),lost=ss(.60,.64,b+.07*k);float seam=ss(.02,.12+l*pix*8.,min(f.x,f.y))*fine+1.-fine;
        col=mix(vec3(.17,.15,.11),t*(.72+.62*k),(1.-lost)*(.35+.65*seam));h+=.010*seam*(1.-lost)*fine;dn*=.35;
      }else{u.y=1.-u.y;float art=texture(arts,r.xy+u*r.zw).r;h-=.045*art;col*=1.-.62*art;}
    }
    // Years of water: dark runs down the walls, green where the light falls, silt on whatever is level.
    float up=ss(.35,.92,n.y),run_=texture(tNoise,vec2((q.x+q.y*.04)*.42,q.y*.030)+o*.1).a+(b-.5)*.10;col*=1.-.42*ss(.44,.68,run_)*(1.-up);col*=1.-.52*gap;
    float low=ss(2.6,0.,vL.y),green=ss(.42,.78,a*.62+b*.24+c*.10+.13*up+.09*low+.07*gap-.05*ss(6.,14.,vL.y));vec3 moss=mix(vec3(.036,.052,.014),vec3(.140,.165,.050),c);col=mix(col,moss,green*(kind>1.5&&kind<2.5?.50:.70));
    float silt=up*ss(.36,.60,b*.55+c*.15+a*.30)*.80*(kind>2.5&&kind<3.5?.40:1.);col=mix(col,mix(vec3(.150,.128,.082),vec3(.250,.218,.150),c),silt);dn*=1.-.7*silt;
    n=normalize(mix(n,raised(n,h),ss(20.,5.,l)));n=normalize(n+mat3(modelMatrix)*(U*dn.x+W*dn.y)*ss(34.,6.,l));col*=mix(1.,.55+.45*ss(-.02,.7,vL.y),1.-up);col*=mix(.62,1.,ss(-2.5,-8.,vP.y));
    col=lightUnder(col,n,vP,.05);${BELOW}}`
}), artAt = () => ART_KEYS.map(k => new THREE.Vector4(...ARTS[k]))
