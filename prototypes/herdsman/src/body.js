// The body you run with: which line you take across the path, how it carries you there, how it lands, leans, ducks and comes to a stop, and what
// happens when you run well for a while. All of it is plain numbers without a page, so tools/feel.mjs can measure it. Metres, seconds and radians.
// Nothing here can stop you or cost you your pace: where a trunk, a post or the end of a board comes up, the way narrows in good time and takes you along.
import {Hop, space} from './hop.js'
import {clamp, floor, lerp, offDeck, onDeck, smooth, tile, tileOf, wet} from './place.js'

export const REACH = 1.9, LATE = .35 // how far from the middle you can go, onto the verge and no farther, and the seconds for which something still counts after its edge
/** What is underfoot: how deep a landing goes, how hard it is, how well it holds in a bend, and how fast it is when you go where you like. */
const FEEL = {road: [.88, .24, 1, 1], concrete: [.88, .26, 1, 1], deck: [1.12, .04, .9, 1], sand: [1, .12, .62, .97], grass: [1.22, 0, .7, .91], puddle: [1.15, .10, .5, .95]}
const PUSH = 4.2, SHIFT = 1.9 // the hardest you push off to the side, metres a second each second, and the fastest you move across
const TAU = Math.PI * 2, ease = (dt, k) => 1 - Math.exp(-dt * k)
/** A weight on a spring: `k` is how quick it is and `d` how soon it comes to rest (1: without a rebound). */
const spring = (q, to, dt, k, d) => { const n = Math.ceil(dt / .017); for (let i = 0; i < n; i++) { q.v += ((to - q.x) * k * k - 2 * d * k * q.v) * dt / n; q.x += q.v * dt / n } return q.x }

export class Body {
  /** `solids()` gives the parts of the world you can bump into, `branches` what hangs over the lap and the easy line past it. */
  constructor(solids, branches) { this.solids = solids; this.branches = branches; this.rows = new WeakMap(); this.ground = 'sand'; this.good = 0; this.puff = 0; this.phase = 0; this.breath = 0; this.hop = new Hop(); this.rest() }
  /** Standing still in the middle of things, after a jump to somewhere else. */
  rest(u = 0) { this.hop.rest(); this.nose = 0; this.u = u; this.uv = this.ua = 0; this.line = null; this.mine = 0; this.held = -99; this.lean = {x: 0, v: 0}; this.nod = {x: 0, v: 0}; this.sink = {x: 0, v: 0}; this.low = {x: 0, v: 0}; this.left = -REACH; this.right = REACH; this.turning = 0; this.good *= .5 }
  /** Your thumb or a key asks for a line, in metres right of the middle. */
  steer(to, t) { this.line = clamp(to, -REACH, REACH); this.held = t }

  /** How far there is room to the left and right in one row of a way, a metre long, and how close the nearest trunk or post stands on either side. Looked up once. */
  row(way, easy, i) {
    let R = this.rows.get(way); if (!R) this.rows.set(way, R = new Float32Array((Math.ceil(way.length) + 2) * 4).fill(NaN)); i = clamp(i, 0, R.length / 4 - 1); const o = i * 4; this.at = R; if (R[o] === R[o]) return o
    const [x, z] = way.at(i), h = way.heading(i), c = Math.cos(h), s = Math.sin(h), {branches: B, solids} = this, lap = easy !== null; if (!tile(tileOf(x, z)) || lap && !B.ready(i)) { this.at = NARROW; return 0 } // not here yet
    const mid = lap ? easy(i) : 0, y = floor(x, z), parts = solids(), hit = (X, Z, r) => parts.some(p => p.solid(X, Z, r))
    for (const side of [-1, 1]) {
      let u = mid, near = 9; for (;;) { const t = u + side * .1, X = x + c * t, Z = z + s * t; if (Math.abs(t) > REACH || offDeck(X, Z, .42) || wet(X, Z) < .1 && !onDeck(X, Z) || Math.abs(floor(X, Z) - y) > .4 || lap && Math.max(B.least(i, t), B.least(i + .5, t)) > .34 || hit(X, Z, .4)) break; u = t }
      for (let t = Math.abs(u - mid); t < 2.6 && near > 8; t += .25) if (hit(x + c * (mid + side * t), z + s * (mid + side * t), .15)) near = t
      R[o + (side > 0)] = u; R[o + 2 + (side > 0)] = near
    }
    return o
  }

  /**
   * One frame on a way, `s` metres along it at `v`, gaining or losing `a`. `easy` is the line everybody takes past branches and posts, or null where nothing hangs
   * over the way, and `dir` is -1 on the way back. Without a thumb you simply take the easy line.
   */
  run(dt, t, s, v, a, way, easy, dir = 1) {
    // How much room there is, now and in the next second or so: you give way as early as it takes to do it without a jolt, and are clear of it a fifth of a second before.
    let L = -REACH, R = REACH; const fast = Math.max(v, 1.5), far = Math.ceil(1.5 + v * 1.7), i0 = Math.round(s)
    for (let d = 0; d <= far; d++) { const o = this.row(way, easy, i0 + d * dir), r = this.at, give = Math.max(0, d - .8 - v * .22) * 1.15 / fast, l = dir > 0 ? r[o] : -r[o + 1], q = dir > 0 ? r[o + 1] : -r[o]; if (l - give > L) L = l - give; if (q + give < R) R = q + give }
    if (L > R) L = R = (L + R) / 2; this.left = L; this.right = R
    let k = way.heading(s + 7) - way.heading(s - 7); k = (k - Math.round(k / TAU) * TAU) / 14 * dir; this.bend = k; const pull = v * v * k, [, , hold] = FEEL[this.ground]
    // A line you chose stays yours for a good while, and then you drift back to where everybody runs.
    const own = this.line !== null && t - this.held < 14; this.mine += (own - this.mine) * ease(dt, own ? 9 : .5); if (this.mine < .01) this.line = null
    // In a bend taken fast, loose ground lets you run a little wide. Lean against it and you hold your line.
    const wide = clamp(pull * .034 * (1.5 - hold), -.42, .42) * (t - this.held < .4 ? .35 : 1), to = clamp(lerp(easy?.(s + v * .12) ?? 0, this.line ?? 0, this.mine) - wide, L, R)
    const most = Math.min(SHIFT, .15 + v * .5), want = clamp((to - this.u) * 3.4, -most, most), push = clamp((want - this.uv) * (6 + 5 * hold), -PUSH, PUSH); this.ua += (push - this.ua) * ease(dt, 24); this.uv += this.ua * dt; this.u += this.uv * dt
    if (this.u < L - .02 || this.u > R + .02) { const e = ease(dt, 10); this.u = lerp(this.u, clamp(this.u, L, R), e) }
    // Under a branch you are down before you get there and up again once it is behind you, also when you are on your way across: then it is the one where you will be that counts.
    let low = 0; if (easy) for (let d = -.7; d <= .8 + v * .26; d += .5) for (const on of [0, .5, 1]) { const n = this.branches.least(s + d, this.u + this.uv * on * Math.min(.5, Math.max(0, d) / fast)); if (n <= .34) low = Math.max(low, n) } this.ducks = low > .05; spring(this.low, low * smooth(.05, .8, v), dt, 13, 1)
    this.weigh(dt, v, a, pull, this.ua); this.settle(dt, t, v, Math.abs(this.ua))
  }
  /** Weight: you lean into a bend and into a step to the side, go down a little as you push off or pull up, and come back with a small rebound. */
  weigh(dt, v, a, pull, aside) {
    spring(this.lean, clamp(pull * .0024 + aside * .0055, -.042, .042), dt, 5, .9); spring(this.nod, -clamp(Math.abs(a) * .0022, 0, .021), dt, 8, .62); spring(this.sink, clamp(Math.abs(a) * .0055, 0, .05), dt, 8, .62); this.turning = lerp(this.turning, Math.atan2(this.uv, Math.max(v, 3)) * .32, ease(dt, 6))
  }
  /** Running well adds up by itself, more so when the line is your own. It is never shown, only felt, and it fades when you break off. */
  settle(dt, t, v, aside) {
    const own = t - this.held < 45, top = own ? 1 : .6, clean = smooth(2, 3.4, v) * (1 - .8 * smooth(1.4, 3.6, aside)); this.good = clean > .02 && this.good < top ? Math.min(top, this.good + dt * clean / (own ? 20 : 36)) : Math.max(v > 2 ? top : 0, this.good - dt / (v > 2 ? 30 : 6))
  }
  /** The feet on the moon: one long bound after the other, over ground at `y`, with `room(t)` metres free above your head where you are in t seconds. Gives 1 when a foot comes down. */
  bound(dt, v, y, room) { const h = this.hop, fell = h.step(dt, v, y, room), all = h.c + h.T; this.phase = h.n + (h.air ? h.c + h.k * h.T : h.k * h.c) / all; this.cadence = 1 / all; this.nose = lerp(this.nose, h.air ? clamp(h.vy * .030, -.06, .06) : 0, ease(dt, 4)); return fell }
  /** The feet: 165 to 180 steps a minute, however fast the ground goes by, and slower than that only at a walk. Gives the steps that fell: 0 or 1. */
  feet(dt, v) { const c = v < 1 ? v * 1.9 : lerp(1.9 + (v - 1) * .45, 2.76 + .2 * smooth(3, 7, v) - .16 * smooth(11, 22, v), smooth(1.2, 2.4, v)), was = Math.floor(this.phase); this.cadence = c; this.phase += dt * c; return Math.floor(this.phase) - was }
  /** Where the eyes are in this step, from what they would be standing still: up, to the side, and how the head tilts, nods and turns. `much` is 0 for those who asked for less motion. */
  eyes(v, much) {
    if (space.on) { const {h, air} = this.hop, m = much || .35, side = Math.sin(this.phase * Math.PI) * smooth(.4, 2, v); return {y: h * m - this.low.x, u: side * .05 * much, roll: much * (side * .014 - this.lean.x), pitch: this.nose * much, yaw: this.turning * much} }
    const [dip, snap] = FEEL[this.ground], m = much * smooth(.2, 2.4, v) * (1 - .5 * smooth(7, 18, v)) * (1 - .22 * this.good), f = this.phase * TAU, side = Math.sin(this.phase * Math.PI)
    return {y: m * dip * -.024 * (Math.sin(f) + snap * Math.sin(f * 2)) - this.sink.x * much - this.low.x, u: side * .018 * m, roll: much * -this.lean.x + side * .0035 * m, pitch: this.nod.x * much - .0022 * m * Math.sin(f - .6), yaw: this.turning * much}
  }
  /** Breathing in and out with the steps: two and two when it is hard, three and three once you have settled. Gives 1 for in, -1 for out, or 0. */
  air(fell, dt, v) {
    this.puff += ((v > 1.6 ? 1 - .8 * this.good : 0) - this.puff) * ease(dt, v > 1.6 ? .5 : .28)
    if (v > 1.6) { if (!fell) return 0; this.count = (this.count ?? 0) + 1; if (!space.on && this.count < (this.good > .5 ? 3 : 2)) return 0 } else { this.wait = (this.wait ?? 0) + dt; if (this.wait < 1.15) return 0 }
    this.count = this.wait = 0; this.breath = this.breath > 0 ? -1 : 1; return this.puff > .06 ? this.breath : 0
  }
  /** Coming down from a height, at so many metres a second. */
  land(speed) { this.sink.v += Math.min(1.1, speed * .28); this.nod.v -= Math.min(.35, speed * .07) }
}
const NARROW = [-.45, .45, 9, 9]
/** How much of your pace a kind of ground and a slope leave you when you go where you like: `rise` is metres up for each metre on. */
export const going = (kind, rise) => FEEL[kind][3] * clamp(1 - rise * (rise > 0 ? 1.15 : .55), .76, 1.14)
