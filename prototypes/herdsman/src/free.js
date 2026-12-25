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

const BODY = .3, KNEE = -.4, MARGIN = 230, SOFT = 70, LAKE = 205, STEP = .3 // half a body, where the water gets too deep, how much ground there must be all round you, over how much of that you slow down, the same towards open water, and the longest stride taken without looking
const here = (x, z) => exists(Math.floor((x - X0) / T), Math.floor((z - Z0) / T))
/** Metres of map left in the direction where there is least, as far as that matters. Open water has no ground of its own, and needs none so soon. */
export function room(x, z) {
  let least = MARGIN + SOFT
  for (let a = 0; a < 16; a++) { const s = Math.sin(a * Math.PI / 8), c = Math.cos(a * Math.PI / 8); for (let r = 40; r < least; r += 20) if (!here(x + s * r, z - c * r) && !(r >= LAKE && known(x + s * r, z - c * r))) { least = r; break } }
  return least
}
export const deep = (x, z) => wet(x, z) < KNEE && !onDeck(x, z, -.12, .5)

export class Walker {
  /** `solids()` gives the parts of the world that something can be bumped into: solid(x, z, r) is null, or the step [x, z] that takes you out of it. */
  constructor(solids) { this.solids = solids; Object.assign(this, {x: 0, z: 0, y: 0, v: 0, a: 0, gone: 0, why: null, left: 1, lean: 0}) }
  /** Puts you down at the nearest place to stand. */
  place(x, z) { [this.x, this.z] = this.spot(x, z) ?? [x, z]; this.y = floor(this.x, this.z); this.v = this.a = 0; this.why = null; this.edge = room(this.x, this.z) }
  /** The nearest place, looking in wider and wider rings, where somebody can stand: on land, clear of everything, well inside the map. */
  spot(x, z) {
    const ok = (a, b) => !deep(a, b) && !this.push(a, b) && room(a, b) >= MARGIN; if (ok(x, z)) return [x, z]
    for (let r = .5; r < 700; r *= 1.18) for (let k = 0, n = Math.min(40, 8 + r | 0); k < n; k++) { const a = k / n * 6.2832, p = x + Math.sin(a) * r, q = z + Math.cos(a) * r; if (ok(p, q)) return [p, q] } return null
  }
  push(x, z, r = BODY) { for (const p of this.solids()) { const s = p.solid(x, z, r); if (s) return s } return null }
  /** Where a step ends once everything in the way has had its say, or null if there is no room there. */
  land(x, z) {
    for (let k = 0; k < 4; k++) { const s = this.push(x, z); if (!s) return deep(x, z) ? null : [x, z]; if (s === true) return null; const l = Math.hypot(s[0], s[1]); x += s[0] * (1 + .004 / Math.max(l, .004)); z += s[1] * (1 + .004 / Math.max(l, .004)) } return null
  }
  /** One frame: `want` is a speed, `dir` the bearing you go in. */
  step(dt, want, dir) {
    const out = this.edge < MARGIN + SOFT && room(this.x + Math.sin(dir) * 24, this.z - Math.cos(dir) * 24) < this.edge + 1 // towards the edge of the map the going gets slow
    if (out) want = Math.min(want, 1 + Math.max(0, this.edge - MARGIN - 4) * .22)
    const a = clamp((want - this.v) * 2.6, -9, 5); this.a += (a - this.a) * (1 - Math.exp(-dt * 9)); this.v = Math.max(0, this.v + this.a * dt); if (!want && this.v < .04) this.v = this.a = 0
    const far = this.v * dt, n = Math.max(1, Math.ceil(far / STEP)); let moved = 0; this.why = null
    if (this.v) for (let i = 0; i < n; i++) moved += this.stride(far / n, dir)
    // Run into something, and you are only as fast as you get along it.
    if (this.v && dt) { const got = moved / dt; if (got < this.v) { this.v = lerp(this.v, Math.max(got, Math.min(this.v, .6)), 1 - Math.exp(-dt * 10)); this.a = Math.min(0, this.a) } }
    this.gone += moved; this.edge = room(this.x, this.z); const y = floor(this.x, this.z); this.y += (y - this.y) * (1 - Math.exp(-dt * (7 + this.v * 1.6))); return moved
  }
  stride(d, dir) {
    const {x, z} = this, inside = deep(x, z) || this.push(x, z) // already standing in something, because it came along later: any way out will do
    for (const turn of [0, .3, .62, .95, 1.25, 1.48]) for (const side of turn ? [this.left, -this.left] : [1]) {
      const h = dir + turn * side, l = d * Math.max(.12, Math.cos(turn)), p = x + Math.sin(h) * l, q = z - Math.cos(h) * l, to = inside && !deep(p, q) ? [p, q] : this.land(p, q); if (!to) { this.why ??= 'water'; continue }
      const got = Math.hypot(to[0] - x, to[1] - z), on = (to[0] - x) * Math.sin(dir) - (to[1] - z) * Math.cos(dir); if (on < d * .02 && turn < 1.4) { this.why ??= 'wall'; continue } // pushed straight back
      if (room(to[0], to[1]) < Math.min(MARGIN, this.edge)) { this.why = 'edge'; continue }
      if (turn) this.left = side; this.x = to[0]; this.z = to[1]; return Math.min(got, d)
    }
    if (inside) { const s = this.spot(x, z); if (s) { const l = Math.hypot(s[0] - x, s[1] - z) || 1, k = Math.min(1, .06 / l); this.x += (s[0] - x) * k; this.z += (s[1] - z) * k; return Math.min(d, .06) } } return 0
  }
}
export {smooth, trail, lapNear}
