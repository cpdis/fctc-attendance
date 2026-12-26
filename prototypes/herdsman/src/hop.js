// Running where things weigh a sixth of what they do here, as on the moon: a push, two seconds or more in the air, a soft landing on the other foot. All of it is
// plain numbers without a page. Metres and seconds. tests/hop.test.mjs holds it to the law of falling, and to staying under the branches.
import {clamp, lerp, smooth} from './place.js'

export const MOON = 1.62
/** Whether everybody runs like that just now. */
export const space = {on: false}
/** Seconds in the air at `v` metres a second, with nothing overhead. */
const flight = v => .7 + 1.4 * smooth(.4, 3.4, v) + .9 * smooth(5, 22, v), ground = v => lerp(.34, .2, smooth(3, 20, v))
const LEAST = .3, SOFT = 24 // m/s², how quickly the ground you feel changes its speed

export class Hop {
  /** `own`: how long somebody likes to stay up, against the usual. */
  constructor(own = 1) { this.own = own; this.n = 0; this.rest() }
  rest() { this.y = this.was = this.g = null; this.gv = this.vy = this.h = this.t = this.rise = this.in = this.out = this.k = 0; this.air = false; this.T = 1; this.c = LEAST; this.still = true }
  /** The longest time in the air, up to `T`, that keeps a head clear of whatever hangs over the way: `room(t)` is how far there is room where you are in t seconds, and you may be faster by then, or slower. */
  clear(T, room, from) { for (; T > LEAST; T -= .1) { let ok = true; for (let t = .1; t < T && ok; t += .1) { const h = MOON * t * (T - t) / 2; ok = h <= room(from + t) && h <= room((from + t) * .8) && h <= room((from + t) * 1.25) } if (ok) return T } return LEAST }
  /** One frame at `v` metres a second with the ground at `y`. Gives 1 when a foot comes down. `h` is how high you are over the ground, or how deep in the knees. */
  step(dt, v, y, room) {
    if (this.y === null || Math.abs(y - this.was) > 3) { this.rest(); this.y = this.was = this.g = y } if (!(dt > 0)) return 0
    // Legs take up an edge: the ground you feel, `g`, goes up and down as the real one does, but where that breaks off or climbs all at once it needs a moment.
    const climb = (y - this.was) / dt, rate = climb > 9 ? 0 : Math.max(climb, -9), deep = y - this.g, more = rate + Math.sign(deep) * Math.min(Math.abs(deep) * 12, Math.sqrt(Math.abs(deep) * SOFT)) - this.gv, most = (more > 0 ? Math.max(SOFT, more * more / Math.max(1.1 - deep * 2, .2)) : SOFT) * dt
    this.rise = lerp(this.rise, clamp(rate, -6, 6), 1 - Math.exp(-dt * 9)); this.gv += clamp(more, -most, most); this.g = Math.max(this.g + this.gv * dt, y - .5); this.was = y; this.t += dt; let fell = 0; const real = y; y = this.g
    if (this.air) {
      const g = this.h > Math.min(room(.15), room(.4), room(.7)) ? MOON * 3 : MOON; this.y += this.vy * dt - g * dt * dt / 2; this.vy -= g * dt; this.k = clamp(this.t / this.T)
      if (this.y <= y && this.vy < this.gv) { const fast = this.gv - this.vy; fell = 1; this.n++; this.land(v, fast, room); this.t = clamp((y - this.y) / Math.max(fast, .2), 0, dt) }
    } else if (this.still) { this.k = 0; this.y = y; if (v > .5) { this.still = false; this.land(v, 0, room) } }
    if (!this.air && !this.still) {
      const u = clamp(this.t / this.c), w = 1 - u, up = this.out && Math.max(this.out + clamp(this.rise * lerp(1, .6, smooth(.3, 1.2, this.T)), -.4, 2), this.rise + .2), off = this.out && up - this.rise; // up a slope you push harder, down one you let the ground fall away
      this.k = u; this.y = y + this.c * (-this.in * u * w * w - off * u * u * w) // it leaves the ground as fast as it is going to fly, and comes down as fast as it fell
      if (u >= 1) { if (this.out && v > .3) { const t = this.t -= this.c; this.air = true; this.vy = up + Math.min(this.gv - this.rise, 1.2); this.y = y + off * t; this.vy -= MOON * t } else { this.still = true; this.y = y } }
    }
    this.h = this.y - real; return fell
  }
  land(v, fast, room) { this.air = false; this.t = 0; this.in = Math.min(fast, 7); this.c = ground(v) * (1 + .12 * Math.max(0, fast - 2)); this.T = v > .5 ? this.clear(flight(v) * this.own, room, this.c) : 0; this.out = MOON * this.T / 2 }
}
