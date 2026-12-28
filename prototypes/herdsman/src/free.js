// Going where you like: on or off the path, at any pace from a walk to a fast ride. This keeps you on the ground, out of the lake, out of walls and
// fences, and inside the map. It knows nothing of the page, so tools/play.mjs can send somebody walking for miles.
import {T, X0, Z0, clamp, exists, floor, known, lerp, onDeck, smooth, trail, lapNear, wet} from './place.js'

export const SLOW = 1.4, TOP = 20 // metres a second: a stroll, and as fast as the ground can be laid out ahead of you
const RANGE = Math.log(TOP / SLOW)
/** The lever: a place on it from 0 to 1, and the speed that goes with it. Each finger's width makes you faster by the same share. */
export const speedAt = u => SLOW * Math.exp(RANGE * clamp(u)), leverAt = v => clamp(Math.log(Math.max(v, SLOW) / SLOW) / RANGE)
export const GAITS = [['Walk', 1.75, 2.3], ['Jog', 2.7, 3.05], ['Run', 3.6, 4.7], ['Sprint', 5.9, 7], ['Ride', 12, 99]]
export const gait = v => GAITS.find(g => v < g[2])[0]
/** A real pace while there is one: minutes a kilometre on foot, kilometres an hour once no legs could do it. */
export const paceOf = v => { if (v >= 7) return Math.round(v * 3.6) + ' km/h'; const t = Math.round(1000 / v / 5) * 5; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} /km` }

const BODY = .3, KNEE = -.4, MARGIN = 230, SOFT = 70, CLIMB = .4, LAKE = 205, STEP = .3, FRAME = .05, LONG = .25 // half a body, where the water gets too deep, how much ground there must be all round you, over how much of that you slow down, the highest step you take up or down, the same towards open water, and the longest stride taken without looking, and how long a frame may last: the steps it is taken in, and the most that counts
/** Metres of map left in the direction where there is least, as far as that matters. Open water has no ground of its own, and needs none so soon. */
const rooms = new Map() // asked for the middle of a square of 4 m, and remembered: the map does not change
export function room(x, z) {
  const i = Math.floor(x / 4), j = Math.floor(z / 4), k = (i + 4096) * 8192 + j + 4096, was = rooms.get(k); if (was !== undefined) return was; const least = room_(i * 4 + 2, j * 4 + 2); if (rooms.size > 2e5) rooms.clear(); rooms.set(k, least); return least
}
function room_(x, z) {
  if (!(Math.abs(x) + Math.abs(z) < 1e5)) return 0 // so far off that whole tiles no longer count
  let least = MARGIN + SOFT; const I = Math.floor((x - X0) / T), J = Math.floor((z - Z0) / T), n = Math.ceil(least / T)
  for (let j = J - n; j <= J + n; j++) for (let i = I - n; i <= I + n; i++) if (!exists(i, j)) { // the nearest place on a tile that is not there
    const a = X0 + i * T, b = Z0 + j * T, p = clamp(x, a, a + T), q = clamp(z, b, b + T), d = Math.hypot(p - x, q - z); if (d < least) least = Math.min(least, known(clamp(p, a + 4, a + T - 4), clamp(q, b + 4, b + T - 4)) ? d + MARGIN - LAKE : d)
  } return least
}
/** Too far out, or too far down: in a few places the bank falls away within a step of the edge. */
export const deep = (x, z) => (wet(x, z) < KNEE || floor(x, z) < -.48) && !onDeck(x, z, -.12, .5)

export class Walker {
  /** `solids()` gives the parts of the world that something can be bumped into: solid(x, z, r) is null, or the step [x, z] that takes you out of it. */
  constructor(solids) { this.solids = solids; Object.assign(this, {x: 0, z: 0, y: 0, v: 0, a: 0, gone: 0, why: null, left: 1, lean: 0}) }
  /** Puts you down at the nearest place to stand. */
  place(x, z) { [this.x, this.z] = this.spot(x, z); this.y = floor(this.x, this.z); this.v = this.a = 0; this.why = null; this.edge = room(this.x, this.z) }
  /** The nearest place, looking in wider and wider rings, where somebody can stand: on land, clear of everything, well inside the map, and not shut in between trunks. There always is
   *  one: far outside it is where the lap comes nearest, and no place at all, such as a tap on a map without a size, is where you are. */
  spot(x, z) { // whether it is on the map at all comes first: walls cannot be asked about a place a googol metres off
    if (!Number.isFinite(x + z)) ({x, z} = this); const ok = (a, b) => room(a, b) >= MARGIN && !deep(a, b) && !this.push(a, b) && this.open(a, b); if (ok(x, z)) return [x, z]
    for (let r = .5; r < 700; r *= 1.18) for (let k = 0, n = Math.min(40, 8 + r | 0); k < n; k++) { const a = k / n * 6.2832, p = x + Math.sin(a) * r, q = z + Math.cos(a) * r; if (ok(p, q)) return [p, q] }
    const [a, b] = trail.at(lapNear(x, z)); return Math.hypot(a - x, b - z) > 1 ? this.spot(a, b) : [a, b]
  }
  /** Whether there is a way from here to somewhere 24 m off, so out of any yard, found by feeling about in strides of 45 cm, outward first. */
  open(x, z) {
    const seen = new Set([0]), free = (a, b) => room(a, b) >= MARGIN && !deep(a, b) && !this.push(a, b), next = [[0, 0]]
    while (next.length) {
      let k = next.length - 1; for (let i = Math.max(0, k - 12); i < k; i++) if (Math.hypot(...next[i]) > Math.hypot(...next[k])) k = i
      const [i, j] = next.splice(k, 1)[0], a = x + i * .45, b = z + j * .45, y = floor(a, b); if (Math.hypot(i, j) > 53) return true
      for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const p = i + u, q = j + v, n = p * 256 + q; if (seen.has(n)) continue; const c = a + u * .45, d = b + v * .45; if (!free(c, d) || !free(a + u * .225, b + v * .225) || Math.abs(floor(c, d) - y) > CLIMB) continue; seen.add(n); next.push([p, q]) }
    } return false
  }
  push(x, z, r = BODY) { for (const p of this.solids()) { const s = p.solid(x, z, r); if (s) return s } return null }
  /** Where a step ends once everything in the way has had its say, or null if there is no room there. */
  land(x, z) {
    for (let k = 0; k < 4; k++) { const s = this.push(x, z); if (!s) return deep(x, z) ? null : [x, z]; if (s === true) return null; const l = Math.hypot(s[0], s[1]); x += s[0] * (1 + .004 / Math.max(l, .004)); z += s[1] * (1 + .004 / Math.max(l, .004)) } return null
  }
  /** One frame: `want` is a speed, `dir` the bearing you go in. A long frame goes in short ones, and what is longer still is forgotten: nobody is carried off while a phone hangs. */
  step(dt, want, dir) { const n = Math.ceil(Math.min(dt, LONG) / FRAME) || 1; let moved = 0; for (let i = 0; i < n; i++) moved += this.tick(Math.min(dt, LONG) / n, want, dir); return moved }
  tick(dt, want, dir) {
    const out = this.edge < MARGIN + SOFT && room(this.x + Math.sin(dir) * 24, this.z - Math.cos(dir) * 24) < this.edge + 1 // towards the edge of the map the going gets slow
    if (out) want = Math.min(want, 1 + Math.max(0, this.edge - MARGIN - 4) * .22)
    const a = clamp((want - this.v) * 2.6, -9, 5); this.a += (a - this.a) * (1 - Math.exp(-dt * 9)); if (this.a > 0 && this.v >= want) this.a = 0; this.v = Math.max(0, this.v + this.a * dt); if (!want && this.v < .04) this.v = this.a = 0
    // Up a bank like the front of the mound you scramble, and down it you slide: so many metres up or down in a second, whatever the pace.
    const bank = this.v ? floor(this.x + Math.sin(dir), this.z - Math.cos(dir)) - floor(this.x, this.z) : 0, steep = Math.abs(bank), hold = steep > .6 ? lerp(1, Math.min(1, (bank > 0 ? 2.2 : 4.5) / (this.v * steep)), smooth(.6, 1.1, steep)) : 1
    const far = this.v * hold * dt, n = Math.max(1, Math.ceil(far / STEP)); let moved = 0; this.why = null
    if (this.v) for (let i = 0; i < n; i++) moved += this.stride(far / n, dir)
    // Run into something, and you are only as fast as you get along it. A hair's breadth is rounding, not a wall.
    if (this.v && dt) { const got = moved / dt; if (got < this.v * .999) { this.v = lerp(this.v, Math.max(got, Math.min(this.v, .6)), 1 - Math.exp(-dt * 10)); this.a = Math.min(0, this.a) } }
    this.gone += moved; this.edge = room(this.x, this.z); const y = floor(this.x, this.z); this.y = clamp(this.y + (y - this.y) * (1 - Math.exp(-dt * (7 + this.v * 1.6))), y - .2, y + .3); return moved
  }
  /** Whether a gap that a stride would hop through is too narrow to walk through. What lets you in at a run must let you out at a walk. */
  shut(x, z, [p, q]) { for (const t of [.5, .25, .75]) if (this.push(x + (p - x) * t, z + (q - z) * t, BODY - .004)) return true; return false }
  /** One stride, and never a longer one than asked: it ends where there is room for a body, at most STEP from where there was room too, and with something near, a quarter of that, so nothing can lie between. */
  stride(d, dir) {
    const {x, z} = this, y = floor(x, z), tight = d > .08 && !!this.push(x, z, BODY + d + .01)
    for (const turn of [0, .3, .62, .95, 1.25, 1.48]) for (const side of turn ? [this.left, -this.left] : [1]) {
      const h = dir + turn * side, l = d * Math.max(.12, Math.cos(turn)), to = this.land(x + Math.sin(h) * l, z - Math.cos(h) * l); if (!to) { this.why ??= 'water'; continue }
      let got = Math.hypot(to[0] - x, to[1] - z); if (got > d) { to[0] = x + (to[0] - x) * d / got; to[1] = z + (to[1] - z) * d / got; got = d; if (deep(...to) || this.push(...to)) { this.why ??= 'wall'; continue } } // pushed farther than you went
      if (tight && this.shut(x, z, to)) { this.why ??= 'wall'; continue }
      const on = (to[0] - x) * Math.sin(dir) - (to[1] - z) * Math.cos(dir); if (on < d * .02 && turn < 1.4) { this.why ??= 'wall'; continue } // pushed straight back
      if (Math.abs(floor(to[0], to[1]) - y) > CLIMB) { this.why ??= 'wall'; continue } // the side of a boardwalk, from above or below: there is a kerb
      if (room(to[0], to[1]) < Math.min(MARGIN, this.edge)) { this.why = 'edge'; continue }
      if (turn) this.left = side; this.x = to[0]; this.z = to[1]; return got
    }
    if (!deep(x, z) && !this.push(x, z)) return d > .05 ? this.stride(d / 4, dir) : 0 // small steps get into corners, and out of them
    const s = this.spot(x, z), l = Math.hypot(s[0] - x, s[1] - z) || 1, k = Math.min(1, d / l); this.x += (s[0] - x) * k; this.z += (s[1] - z) * k; return Math.min(d, l) // something came along later, and you stand in it
  }
}
export {smooth, trail, lapNear}
