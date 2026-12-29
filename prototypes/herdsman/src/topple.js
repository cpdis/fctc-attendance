// Your own go at the headstand. `Topple` is the balancing alone: a stick that stands on its end, wobbles more the longer it is up there, and wants to
// fall to whichever side it leans. `Go` is all that your eyes see of it: down to the grass, over, up there, and down again.
import {clamp, lerp, smooth} from './place.js'

export const LOST = .60, STAY = 115 // the lean from which there is no way back, in radians, and how long the best of us stays up
export class Topple {
  /** `weight` is how much pulls at you: 1 on Earth, less on the moon. */
  constructor(R = Math.random, weight = 1) { this.R = R; this.weight = weight; this.time = 0; this.side = R() < .5 ? -1 : 1; this.lean = .05 * this.side; this.v = .10 * this.side; this.gust = 0; this.next = 0; this.k = 0 }
  /** A finger turns the picture by so many radians: some of it at once, and the rest as a push that goes on. */
  push(by) { this.lean += by * .35; this.v += by * 2.1 }
  /** One frame. `lean` is how far the picture hangs to the right. False once you are past saving. */
  step(dt, keys = 0) {
    this.time += dt; const t = this.time; if ((this.next -= dt) <= 0) { this.next = .5 + this.R() * 1.3; this.gust = (this.R() * 2 - 1) * (.4 + t * .055) }
    this.k += (this.gust - this.k) * (1 - Math.exp(-dt * 5)); this.v += (((2 + t * .075) * this.lean + this.k) * this.weight + keys * 2.6) * dt; this.v *= Math.exp(-dt * .5); this.lean += this.v * dt
    return Math.abs(this.lean) < LOST
  }
}

const COME = .95, TIP = 1.45, FALL = .5, LIE = .75, RISE = 1.25, LOW = .40, UP = .06, PI = Math.PI, ease = k => k * k * (3 - 2 * k)
export class Go {
  /** `at`: where on the grass, how high that is and which way you look once you are up: {x, y, z, yaw}. `still`: nothing moves but the level, for whoever asked for less motion. */
  constructor(at, {still = false, weight = 1, R} = {}) { this.at = at; this.still = still; this.t = 0; this.phase = still ? 'hold' : 'come'; this.hold = new Topple(R, weight); this.eye = {x: at.x, y: at.y + 1.64, z: at.z, yaw: at.yaw, pitch: 0, roll: 0}; this.see() }
  get up() { return this.phase === 'hold' }
  get done() { return this.phase === 'stand' }
  /** How long you were up there. */
  get seconds() { return this.hold.time }
  /** A finger went from one place to another, in dots from the middle of the picture: you have hold of the picture there and turn it. */
  turn(x, y, dx, dy, size) { if (!this.up) return; const r = Math.max(Math.hypot(x, y), size * .45); this.hold.push((x * dy - y * dx) / (r * r)) }
  /** Down before you fall. */
  quit() { if (this.phase === 'come' || this.phase === 'tip') { this.phase = 'stand'; this.t = 0 } else if (this.up) this.land() }
  land() { this.from = this.eye.roll; this.phase = this.still ? 'stand' : 'rise'; this.t = 0; this.see() }
  /** One frame. Says what has just happened: 'up', 'lost', 'down' on the grass, or 'stand' again. */
  step(dt, keys) {
    this.t += dt; const {phase, t} = this; let news = null, next = null
    if (phase === 'come' && t > COME) next = 'tip'; else if (phase === 'tip' && t > TIP) next = news = 'up'; else if (phase === 'hold' && !this.hold.step(dt, keys)) { if (this.still) { this.land(); return 'stand' } next = 'fall'; news = 'lost'; this.from = this.hold.lean }
    else if (phase === 'fall' && t > FALL) { next = 'lie'; news = 'down' } else if (phase === 'lie' && t > LIE) { this.land(); return null } else if (phase === 'rise' && t > RISE) next = news = 'stand'
    if (next) { this.phase = next === 'up' ? 'hold' : next; this.t = 0 } this.see(); return news
  }
  /** Where your eyes are now. On the way over you begin with your back to the lake, as anybody does, so that it is in front of you once you are up. */
  see() {
    const {at, eye: e, t, phase, hold} = this, sway = this.still ? 0 : Math.sin(hold.time * .9) * .02; let k
    if (phase === 'come') [e.yaw, e.pitch, e.roll, e.y] = [at.yaw + PI, -.55, 0, at.y + 1.64]
    else if (phase === 'tip') { k = ease(clamp(t / TIP)); [e.yaw, e.pitch, e.roll, e.y] = [at.yaw + PI, lerp(-.55, -PI - UP, k), .05 * hold.side * smooth(.7, 1, k), at.y + lerp(1.64, LOW, ease(clamp(t / TIP * 1.35)))] }
    else if (phase === 'hold') [e.yaw, e.pitch, e.roll, e.y] = [at.yaw, UP + sway, PI + (this.still ? 0 : hold.lean), at.y + LOW]
    else if (phase === 'fall') { k = (t / FALL) ** 1.7; const s = Math.sign(this.from); [e.yaw, e.pitch, e.roll, e.y] = [at.yaw, UP, PI + lerp(this.from, s * PI / 2, Math.min(1, k)), at.y + LOW - .16 * k] }
    else if (phase === 'lie') { const s = Math.sign(this.from), b = Math.exp(-t * 9) * Math.sin(t * 26); [e.yaw, e.pitch, e.roll, e.y] = [at.yaw, UP, PI + s * (PI / 2 - .10 * Math.abs(b)), at.y + LOW - .16 + .05 * Math.abs(b)] }
    else if (phase === 'rise') { k = ease(clamp(t / RISE)); [e.yaw, e.pitch, e.roll, e.y] = [at.yaw, UP - .30 * Math.sin(k * PI), lerp(this.from, this.from > PI ? 2 * PI : 0, ease(clamp(t / RISE * 1.25))), at.y + lerp(LOW - .16, 1.64, k)] }
    else [e.yaw, e.pitch, e.roll, e.y] = [at.yaw, 0, 0, at.y + 1.64]
  }
}
/** Seconds as somebody would say them. */
export const said = s => s < 100 ? `${Math.floor(s)} s` : s % 60 < 10 || s >= STAY && s < 130 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 60)} min ${Math.floor(s % 60)} s`
/** Everybody's time in a row, the shortest first: `others` is [name, seconds] of those who do it every week, and `me` among them has no name. */
export function board(seconds, others) {
  const usual = others.find(([n]) => !n)?.[1], rows = [['You', seconds], ...others.filter(([n]) => n)].sort((a, b) => a[1] - b[1]); return rows.map(([n, s]) => `${n} ${said(s)}${n === 'You' && usual ? `, usually ${said(usual)}` : ''}.`).join(' ')
}
