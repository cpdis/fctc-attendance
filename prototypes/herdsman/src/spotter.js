// Which animal is pointed out to you, and for how long: one at a time, no new one while somebody talks, and only if there is time to get a finger to it.
// Once the circle is round something it stays there until that is behind you, gone or found. It knows nothing of the page, so the tests can run it by the thousand.
export const LEAD = 1.7, REST = 2.5, LONGEST = 14 // seconds you have at least, between one and the next, and before a circle gives up
/** Metres that something is ahead of you, and to the side. */
export const from = (a, {x, z, way}) => { const s = Math.sin(way), c = Math.cos(way), dx = a.x - x, dz = a.z - z; return [dx * s - dz * c, dx * c + dz * s] }
export class Spotter {
  constructor() { this.wide = 1; this.clear() }
  clear() { this.now = null; this.since = 0; this.rest = 0 }
  /** From how far something is pointed out: the faster you go the sooner, up to twice what it takes to see it well. `wide`: further for somebody who has all morning. */
  reach(t, v) { return Math.max(t.range * this.wide, Math.min(v * 3.4, t.range * 2.2)) }
  /** Seconds until something is out of the corner of your eye. */
  left(t, env) { const [on, aside] = from(t.at(), env); return on < Math.abs(aside) * .4 && env.v > 1 ? 0 : env.v > 1 ? (on - Math.abs(aside) * .4) / env.v : 99 }
  /** `env`: {x, y, z, way (where you are going), v, quiet (nobody talks), known(t), plain(t) (nothing stands in between)}. Gives what is pointed out now, or null. */
  update(dt, env, targets) {
    this.rest -= dt; this.since += dt; const n = this.now, far = t => { const a = t.at(); return Math.hypot(a.x - env.x, a.y - env.y, a.z - env.z) }
    if (n) { if (n.live() && !env.known(n) && this.since < LONGEST && this.left(n, env) > 0 && far(n) < this.from + 9) return n; this.now = null; this.rest = REST }
    if (!env.quiet || this.rest > 0) return null
    let best = null, least = 1e9
    for (const t of targets) { if (t.id === 'crates' || env.known(t) || !t.live()) continue; const d = far(t); if (d > this.reach(t, env.v) || d >= least || env.now - (t.told ?? -99) < 30 || this.left(t, env) < LEAD || !env.plain(t)) continue; least = d; best = t }
    if (best) { this.now = best; this.since = 0; this.from = Math.max(least, this.reach(best, env.v)); best.told = env.now }
    return best
  }
}
