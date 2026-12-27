// Which animal is pointed out to you, and for how long: one at a time, no new one while somebody talks, and only if there is time to get a finger to it.
// Once the circle is round something it stays there until that is behind you, gone or found. It knows nothing of the page, so the tests can run it by the thousand.
export const LEAD = 1.7, REST = 2.5, LONGEST = 14, STAY = 7, TIME = 4.5 // seconds you have at least when you go as you like, between one and the next, and before a circle gives up; on the lap, seconds the ground gives you, and at least
export const BRAKE = 2.8 // how hard the lap slows down for somebody, in metres a second each second
/** Metres that something is ahead of you, and to the side. */
export const from = (a, {x, z, way}) => { const s = Math.sin(way), c = Math.cos(way), dx = a.x - x, dz = a.z - z; return [dx * s - dz * c, dx * c + dz * s] }
export class Spotter {
  constructor() { this.wide = 1; this.near = []; this.clear() }
  clear() { this.now = null; this.since = 0; this.rest = 0 }
  /** From how far something is pointed out: the faster you go the sooner, up to twice what it takes to see it well, but never when it is only a dot. `wide`: further for somebody who has all morning. */
  reach(t, v) { return Math.min(t.most ?? 1e3, Math.max(t.range * this.wide, Math.min(v * STAY, t.range * 1.5), Math.min(v * 3.4, t.range * 2.2))) }
  /** Seconds until something is out of the corner of your eye. */
  left(t, env) { const [on, aside] = from(t.at(), env); return on < Math.abs(aside) * .4 && env.v > 1 ? 0 : env.v > 1 ? (on - Math.abs(aside) * .4) / env.v : 99 }
  /** Metres you still have, on the lap, before it is out of the corner of your eye. */
  ahead(t, env) { const [on, aside] = from(t.at(), env); return on - Math.abs(aside) * .4 }
  /** The same in seconds, if the ground slows down for it as gently as it does. */
  time(t, env) { if (!env.slow) return this.left(t, env); const d = this.ahead(t, env), v = Math.max(env.v, env.slow), stop = (v * v - env.slow ** 2) / 2 / BRAKE; return d < 0 ? 0 : d < stop ? (v - Math.sqrt(v * v - 2 * BRAKE * d)) / BRAKE : (v - env.slow) / BRAKE + (d - stop) / env.slow }
  /** How fast you may go so that whatever is pointed out now stays long enough to put a finger on it. */
  pace(env) { return this.now && this.since < STAY - .5 ? Math.max(env.slow, this.ahead(this.now, env) / (STAY - this.since)) : 1e3 }
  /** `env`: {x, y, z, way (where you are going), v, slow (on the lap: the speed it goes down to for something to see), quiet (nobody talks), known(t), plain(t) (nothing stands in between), lost(t) (something has come in between)}. Gives what is pointed out now, or null. */
  update(dt, env, targets) {
    this.rest -= dt; this.since += dt; const n = this.now, far = t => { const a = t.at(); return Math.hypot(a.x - env.x, a.y - env.y, a.z - env.z) }
    if (n) { if (n.live() && !env.known(n) && this.since < LONGEST && this.left(n, env) > 0 && far(n) < this.from + 9 && !env.lost?.(n)) return n; this.now = null; this.rest = REST }
    if (!env.quiet || this.rest > .5) return null
    // Whoever is next is looked at a little early, for the answer whether they show takes a moment.
    const {near} = this; near.length = 0
    for (const t of targets) { if (t.id === 'crates' || env.known(t) || !t.live() || t.after && !env.known({id: t.after}) || env.now - (t.told ?? -99) < 30) continue; const d = far(t); if (d < this.reach(t, env.v) * 1.35 && this.time(t, env) > (env.slow ? t.time ?? TIME : LEAD)) near.push([d, t]) }
    for (const [d, t] of near.sort((a, b) => a[0] - b[0])) if (env.plain(t) && this.rest <= 0 && d <= this.reach(t, env.v)) { this.now = t; this.since = 0; this.from = Math.max(d, this.reach(t, env.v)); t.told = env.now; return t }
    return null
  }
}
