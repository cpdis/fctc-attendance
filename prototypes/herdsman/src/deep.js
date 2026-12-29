// The hole in the lake. Nobody has ever sounded Herdsman Lake, so nobody can say it is not there: a few minutes' swim from wherever you go in, the bottom drops away
// from four and a half metres to twenty, and somebody used to live down there. This says where it is and how deep, and what stands in the way of a swimmer. It knows nothing
// of the page and paints nothing: src/city.js builds what stands in it.
import {smooth, wet} from './place.js'

const {sin, cos, hypot, atan2, min, max, abs, floor, round, PI} = Math
export const FLOOR = -20, RIM = 46, REACH = 58 // how deep it is, how far the edge is from the middle, and from where on the lake knows nothing of it
/** Where the middle is, and which way the city faces (its own +z looks at the shore you came from). `n` counts the times it has been moved, `walls` is what stands there. */
export const site = {on: false, x: 0, z: 0, s: 0, c: 1, n: 0, walls: null}
export const rim = a => RIM + 1.5 * sin(3 * a + 1) + .9 * sin(5 * a + 4) + .5 * sin(11 * a + 2)
export const inside = (x, z) => { const a = x - site.x, b = z - site.z; return [a * site.c - b * site.s, a * site.s + b * site.c] }, outside = (x, z) => [site.x + x * site.c + z * site.s, site.z - x * site.s + z * site.c]
/** Silt that has drifted up against things: where, how wide and how high. */
const DRIFT = [[-9, 12, 3.4, .75], [10.5, -6, 3.2, .7], [-22, -7, 5, .9], [21, 17, 5, .8], [8, 21, 3.5, .7], [-7.4, -12.5, 2.4, .55], [16, -20, 3.6, .8], [-14, 21, 4, .9], [24, -3, 3, .6]]
/** The ground of the city above its own zero, which is FLOOR. */
export function lies(x, z) { let y = .07 * sin(x * .43 + 1) * cos(z * .37); for (const [a, b, r, h] of DRIFT) { const d = hypot(x - a, z - b) / r; if (d < 1) y += h * (1 - d * d) ** 2 } return y }
/** The bottom with the hole in it, where the lake without one would lie at `b`. */
export function hole(x, z, b) {
  if (!site.on) return b; const dx = x - site.x, dz = z - site.z; if (abs(dx) > REACH || abs(dz) > REACH) return b; const r = hypot(dx, dz); if (r > 50) return b
  const [u, v] = inside(x, z), R = rim(atan2(u, v)), one = smooth(R, R - 4.6, r), two = smooth(R - 6.8, R - 13.4, r); let y = b + (-10.4 + .5 * sin(u * .5) - b) * one; y += (FLOOR + lies(u, v) - y) * two
  if (r > 26) y += sin(u * 1.13 + v * .7) * sin(v * 1.31 - u * .42) * 2.4 * (one * (1 - one) + two * (1 - two))
  if (v > 20 && abs(u) < 5.2) { const down = FLOOR + (b - FLOOR) * min(1, max(0, (v - 28) / 18.6)); y += (down - y) * smooth(5.2, 3.5, abs(u)) } // the stair that leads down from the road
  return y
}
/** Looks for room for it near somebody who has gone in at x, z and looks along `dir`. It stays where it is as long as they are anywhere near. */
export function settle(x, z, dir, shut = () => false) {
  if (site.on && hypot(site.x - x, site.z - z) < 140) return false
  const open = (a, b) => { for (let r = 0; r <= 50; r += 7) { const n = max(1, round(r)); for (let k = 0; k < n; k++) { const t = k / n * 2 * PI, X = a + sin(t) * r, Z = b + cos(t) * r; if (wet(X, Z) > (r > 45 ? -3 : -5.4) || shut(X, Z)) return false } } return true }
  for (const d of [64, 72, 82, 94, 108, 122]) for (const off of [0, .25, -.25, .5, -.5, .8, -.8, 1.1, -1.1, 1.5, -1.5, 1.9, -1.9, 2.4, -2.4, 3.1]) { const a = x + sin(dir + off) * d, b = z - cos(dir + off) * d; if (open(a, b)) { Object.assign(site, {on: true, x: a, z: b, s: (x - a) / d, c: (z - b) / d}); site.n++; return true } }
  const was = site.on; site.on = false; if (was) site.n++; return was
}
/** How much of the hole there is about somebody: 0 out on the shallows, 1 from the edge inward. */
export const near = (x, z) => { if (!site.on) return 0; const r = hypot(x - site.x, z - site.z); if (r > 62) return 0; const [u, v] = inside(x, z), R = rim(atan2(u, v)); return smooth(R + 10, R - 2, r) }

/** What can be bumped into: upright boxes {x, z, c, s, a, b, y0, y1} (half as wide as `a`, half as deep as `b`) and pillars {x, z, r, y0, y1}, in the city's own metres. */
export class Walls {
  constructor(list) {
    this.cells = new Map(); this.list = list; const S = this.S = 4
    for (const w of list) { const r = w.r ?? hypot(w.a, w.b); for (let i = floor((w.x - r - 1) / S); i <= floor((w.x + r + 1) / S); i++) for (let j = floor((w.z - r - 1) / S); j <= floor((w.z + r + 1) / S); j++) { const k = i * 1000 + j; this.cells.has(k) || this.cells.set(k, []); this.cells.get(k).push(w) } }
    // Over the roofs, for whoever swims by itself: the height of what stands there, falling off steeply all round, so that a shark rises in good time.
    const N = this.N = 64, T = this.T = new Float32Array((N + 1) ** 2).fill(-9), to = v => max(0, min(N, floor(v) + N / 2))
    for (const w of list) { const r = (w.r ?? hypot(w.a, w.b)) + 6; for (let j = to(w.z - r); j <= to(w.z + r + 1); j++) for (let i = to(w.x - r); i <= to(w.x + r + 1); i++) { const d = Walls.off(w, i - N / 2, j - N / 2), k = j * (N + 1) + i; if (d < 6) T[k] = max(T[k], w.y1 - max(0, d - .7) * 2.2) } }
  }
  static off(w, x, z) { const dx = x - w.x, dz = z - w.z; if (w.r) return max(0, hypot(dx, dz) - w.r); const u = abs(dx * w.c - dz * w.s) - w.a, v = abs(dx * w.s + dz * w.c) - w.b; return hypot(max(0, u), max(0, v)) }
  /** Whether a ball of radius r at this place touches anything. */
  hit(x, y, z, r) { const c = this.cells.get(floor(x / this.S) * 1000 + floor(z / this.S)); if (c) for (const w of c) if (y > w.y0 - r && y < w.y1 + r && Walls.off(w, x, z) < r) return true; return false }
  top(x, z) { const {N, T} = this, u = x + N / 2, v = z + N / 2; if (!(u >= 0 && v >= 0 && u < N && v < N)) return -9; const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * (N + 1) + i; return (T[k] * (1 - a) + T[k + 1] * a) * (1 - b) + (T[k + N + 1] * (1 - a) + T[k + N + 2] * a) * b }
}
/** Whether somebody of this size at this place in the lake is in a wall down there. */
export const bumps = (x, y, z, r = .34) => { if (!site.on || !site.walls || y > FLOOR + 17 && !site.road) return false; const [u, v] = inside(x, z); return abs(u) < 40 && abs(v) < 40 && site.walls.hit(u, y - FLOOR, v, r) || !!site.road?.hit(u, y - FLOOR, v, r) }
/** The top of what stands there, in the lake's own height. */
export const roofs = (x, z) => { if (!site.on || !site.walls) return -99; const [u, v] = inside(x, z); return abs(u) < 32 && abs(v) < 32 ? FLOOR + site.walls.top(u, v) : -99 }
