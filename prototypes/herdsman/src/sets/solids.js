// What you cannot run through: walls, rails, posts, tables. Lines and rounds on the map, kept by squares of 8 m so that a look costs next to nothing.
// For whole buildings and all that stands in them there is `fill`, which reads the shape itself: every dot of 20 cm where something is between
// the knee and the chin of a person standing there is taken.
import {floor, height, onDeck} from '../world.js'
import {LEAF, SPRAY} from './kit.js'
const CELL = 8, DOT = .2, N = CELL / DOT, KNEE = .42, CHIN = 1.5, key = (i, j) => (i + 4096) * 8192 + j + 4096
export class Solids {
  constructor() { this.cells = new Map(); this.dots = new Map(); this.count = 0 }
  dot(x, z) { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = key(i, j); let d = this.dots.get(k); if (!d) this.dots.set(k, d = new Uint8Array(N * N)); d[Math.min(N - 1, Math.floor((z - j * CELL) / DOT)) * N + Math.min(N - 1, Math.floor((x - i * CELL) / DOT))] = 1 }
  /** Everything in a mesh that has been given its place, but not its leaves. `level` is the floor, where that is one height throughout. */
  fill({attributes: {position: {array: P}, skin}, index}, level = null) {
    const I = index.array, K = skin?.array, ground = new Map(), poly = new Float64Array(18), line = (ax, az, bx, bz) => { const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(bz - az)) / (DOT * .8)) || 1; for (let i = 0; i <= n; i++) this.dot(ax + (bx - ax) * i / n, az + (bz - az) * i / n) }
    const base = (x, z) => { const k = Math.floor(x) * 65536 + Math.floor(z); let y = ground.get(k); if (y === undefined) { const X = Math.floor(x) + .5, Z = Math.floor(z) + .5, d = onDeck(X, Z, .9, .2); ground.set(k, y = d ? d.y ?? floor(X, Z) : height(X, Z)) } return y }
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; if (K) { const k = K[I[t] * 4 + 2]; if (k === LEAF || k === SPRAY) continue }
      const g = level ?? base(P[a], P[a + 2]), lo = g + KNEE, hi = g + CHIN, y0 = P[a + 1], y1 = P[b + 1], y2 = P[c + 1]; if (y0 < lo && y1 < lo && y2 < lo || y0 > hi && y1 > hi && y2 > hi) continue
      let n = 0; for (const [p, q] of [[a, b], [b, c], [c, a]]) { const p1 = P[p + 1], q1 = P[q + 1]; if (p1 >= lo && p1 <= hi) { poly[n++] = P[p]; poly[n++] = P[p + 2] } for (const h of p1 < q1 ? [lo, hi] : [hi, lo]) if ((p1 < h) !== (q1 < h)) { const f = (h - p1) / (q1 - p1); poly[n++] = P[p] + (P[q] - P[p]) * f; poly[n++] = P[p + 2] + (P[q + 2] - P[p + 2]) * f } }
      for (let i = 0; i < n; i += 2) line(poly[i], poly[i + 1], poly[(i + 2) % n], poly[(i + 3) % n])
    }
    return this
  }
  /** Nothing that was filled in stands within `half` metres of the middle of a way: a hoop that reaches over its edge, or the leaf of an open door. */
  clear(way, half = .55) {
    if (!this.dots.size) return this; const R = Math.ceil(half / DOT), here = (x, z) => this.dots.get(key(Math.floor(x / CELL), Math.floor(z / CELL)))
    for (let s = 0; s <= way.length; s += .3) {
      const [x, z] = way.at(s); if (!here(x - half, z - half) && !here(x + half, z - half) && !here(x - half, z + half) && !here(x + half, z + half)) continue
      const i0 = Math.floor(x / DOT), j0 = Math.floor(z / DOT); for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i++) if (Math.hypot((i + .5) * DOT - x, (j + .5) * DOT - z) < half) { const I = Math.floor(i / N), J = Math.floor(j / N), d = this.dots.get(key(I, J)); if (d) d[(j - J * N) * N + i - I * N] = 0 }
    }
    return this
  }
  put(x0, z0, x1, z1, one) { this.count++; for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = key(i, j); let c = this.cells.get(k); if (!c) this.cells.set(k, c = []); c.push(one) } return this }
  /** A wall or rail from a to b, `t` metres to either side of its middle line. Long ones are cut up, so that a slanting one is not in every square it passes by. */
  line([ax, az], [bx, bz], t = .1) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 12)); for (let k = 0; k < n; k++) { const x0 = ax + (bx - ax) * k / n, z0 = az + (bz - az) * k / n, x1 = ax + (bx - ax) * (k + 1) / n, z1 = az + (bz - az) * (k + 1) / n; this.put(Math.min(x0, x1) - t - 1, Math.min(z0, z1) - t - 1, Math.max(x0, x1) + t + 1, Math.max(z0, z1) + t + 1, [x0, z0, x1, z1, t]) } return this
  }
  /** A line through several points. */
  run(points, t) { for (let i = 1; i < points.length; i++) this.line(points[i - 1], points[i], t); return this }
  round(x, z, r) { return this.put(x - r - 1, z - r - 1, x + r + 1, z + r + 1, [x, z, x, z, r]) }
  /** The four sides of a block about (x, z), `w` by `d` metres, turned like rotation.y. */
  block(x, z, w, d, turn = 0, t = .05) { const c = Math.cos(turn), s = Math.sin(turn), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], q = [at(-w / 2, -d / 2), at(w / 2, -d / 2), at(w / 2, d / 2), at(-w / 2, d / 2)]; return this.run([...q, q[0]], t) }
  /** Whether somebody `r` metres round, up to a metre, is in the way of something at (x, z): null, or the way out as [x, z] metres to step. */
  hit(x, z, r = .3) {
    let most = 0, ox = 0, oz = 0; const c = this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)))
    if (c) for (let k = 0; k < c.length; k++) {
      const [ax, az, bx, bz, t] = c[k], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, f = l ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l)) : 0, px = x - ax - dx * f, pz = z - az - dz * f, d = Math.hypot(px, pz), over = t + r - d
      if (over > most) { most = over; ox = d > 1e-6 ? px / d * over : over; oz = d > 1e-6 ? pz / d * over : 0 }
    }
    // The dots push together, each by how deep you are in it, so that a slanting row of them feels like one smooth wall.
    let deep = 0, sx = 0, sz = 0; const reach = r + DOT / 2, i0 = Math.floor((x - reach) / DOT), i1 = Math.floor((x + reach) / DOT), j0 = Math.floor((z - reach) / DOT), j1 = Math.floor((z + reach) / DOT)
    if (this.dots.size) for (let J = Math.floor(j0 / N); J <= j1 / N; J++) for (let I = Math.floor(i0 / N); I <= i1 / N; I++) {
      const d = this.dots.get(key(I, J)), J0 = J * N, I0 = I * N; if (d) for (let j = Math.max(j0, J0); j <= Math.min(j1, J0 + N - 1); j++) for (let i = Math.max(i0, I0); i <= Math.min(i1, I0 + N - 1); i++) if (d[(j - J0) * N + i - I0]) {
      const px = x - (i + .5) * DOT, pz = z - (j + .5) * DOT, l = Math.hypot(px, pz) || 1e-3, over = reach - l; if (over <= 0) continue; if (over > deep) deep = over; sx += px / l * over; sz += pz / l * over
    } }
    if (deep > most) { const l = Math.hypot(sx, sz); most = deep; ox = l > 1e-4 ? sx / l * deep : deep; oz = l > 1e-4 ? sz / l * deep : 0 }
    return most > 0 ? [ox, oz] : null
  }
}
