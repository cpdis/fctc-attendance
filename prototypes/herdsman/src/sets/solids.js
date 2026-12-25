// What you cannot run through: walls, rails, posts, tables. Lines and rounds on the map, kept by squares of 8 m so that a look costs next to nothing.
const CELL = 8, key = (i, j) => (i + 4096) * 8192 + j + 4096
export class Solids {
  constructor() { this.cells = new Map(); this.count = 0 }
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
    const c = this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!c) return null; let ox = 0, oz = 0, most = 0
    for (let k = 0; k < c.length; k++) {
      const [ax, az, bx, bz, t] = c[k], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, f = l ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l)) : 0, px = x - ax - dx * f, pz = z - az - dz * f, d = Math.hypot(px, pz), over = t + r - d
      if (over > most) { most = over; ox = d > 1e-6 ? px / d * over : over; oz = d > 1e-6 ? pz / d * over : 0 }
    }
    return most > 0 ? [ox, oz] : null
  }
}
