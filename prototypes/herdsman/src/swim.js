// Somebody who walks on into the lake swims. This is how deep the water is, how they move in it, and where everything that lives down there is going.
// It knows nothing of the page and paints nothing: src/dive.js does that. The fish, the snakes and the turtle are the ones of Perth's fresh waters.
// The crocodile and the shark are not from round here.
import {bumps, hole, near as within, roofs} from './deep.js'
import {clamp, lerp, random, smooth, wet} from './place.js'

const {sin, cos, hypot, exp, atan2, abs, max, min, PI} = Math, FULL = 4.6, turn = (a, b) => { const d = b - a; return d - 2 * PI * Math.round(d / 2 / PI) }
/** How high the bottom is above the surface of the lake: a little at the edge, and minus four or five metres a few strides out. Except where src/deep.js has other plans. */
export const bed = (x, z) => { const d = -wet(x, z); return d < -.7 ? .3 : hole(x, z, lerp(.3, -FULL + (sin(x * .21 + 1.3) * cos(z * .17) + .5 * sin(x * .53 + z * .41)) * .45 * smooth(2, 6, d), smooth(-.7, 6, d))) }

const LOW = .5, AIR = .19, SWIMS = -1.2 // how near the eye gets to the bottom, how far out of the water it is when you come up, and the bottom where you can no longer stand
/** Swimming is slower than running, and a long way slower than a bicycle, but the lever means the same. */
export const strokes = want => want ? .85 * (want / 1.4) ** .45 : 0
/** What a swimmer's watch says: minutes for a hundred metres. */
export const per100 = v => { const t = Math.round(100 / v / 5) * 5; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} /100 m` }

export class Swimmer {
  constructor(solids = () => []) { this.solids = solids; this.on = false; this.x = this.z = this.v = this.time = this.shore = 0; this.y = -.8; this.up = false; this.left = 1 }
  /** Where a header from the edge would end if you jumped this way: a few metres out, where it is deep. Null where there is only a drain or a pool, for nobody swims in those. */
  reach(x, z, dir) {
    for (const off of [0, .4, -.4, .9, -.9]) { const a = sin(dir + off), b = -cos(dir + off); if (wet(x + a * 9, z + b * 9) > -5 || wet(x + a * 13, z + b * 13) > -5) continue; for (let d = 1.5; d < 9; d += .5) if (bed(x + a * d, z + b * d) < -2.2 && !this.push(x + a * d, z + b * d)) return [x + a * d, z + b * d, dir + off] }
    return null
  }
  push(x, z) { for (const p of this.solids()) if (p.solid(x, z, .3)) return true; return false }
  dive(x, z) { this.on = true; this.x = x; this.z = z; this.y = max(-1.25, bed(x, z) + LOW); this.v = 1.6; this.up = false; this.time = this.shore = 0 }
  /** One frame. You go where you look, so up and down as well. Near the surface you are either under it or have your head out, never halfway. */
  step(dt, want, dir, tilt) {
    this.time += dt; const go = strokes(want), {x, y, z} = this; this.v = lerp(this.v, go, 1 - exp(-dt * (go > this.v ? 1.7 : 1.0))); if (!go && this.v < .02) this.v = 0
    const flat = this.up ? 1 : cos(tilt), d = this.v * flat * dt; let moved = 0, blocked = d > 0
    for (const off of d ? [0, .35, .7, 1.05, 1.4] : []) { for (const side of off ? [this.left, -this.left] : [1]) { const h = dir + off * side, l = d * max(.1, cos(off)), a = x + sin(h) * l, b = z - cos(h) * l; const low = bed(a, b); if (low > SWIMS || low + LOW / 2 > y + dt * 4 || this.push(a, b) || bumps(a, y, b) && !bumps(x, y, z)) continue; if (off) this.left = side; this.x = a; this.z = b; moved = l; break } if (moved) { blocked = off > .6; break } }
    if (this.up) { if (go && tilt < -.24) this.up = false; else this.y = lerp(this.y, AIR + sin(this.time * 1.7) * .02, 1 - exp(-dt * 5)) }
    if (!this.up) { this.y += this.v * sin(tilt) * dt; if (this.y > -.34) { if (tilt > .06 && this.time > .8) this.up = true; else this.y = lerp(this.y, -.38, 1 - exp(-dt * 6)) } this.y = max(this.y, bed(this.x, this.z) + LOW); if (d && !moved) this.y += dt * 1.1; if (bumps(this.x, this.y, this.z) && !bumps(this.x, y, this.z)) this.y = y } // up along a wall that you swim against, but not through a roof
    this.y = max(clamp(this.y, y - dt * 4, y + dt * 4), bed(this.x, this.z) + LOW / 2) // up a steep bank as well
    this.shore = go && (blocked || bed(this.x + sin(dir) * 1.5, this.z - cos(dir) * 1.5) > SWIMS) ? this.shore + dt : max(0, this.shore - dt); return moved
  }
}

/** What an animal takes for the ground: the bottom, or the roof of whatever stands there. */
const land = (x, z) => max(bed(x, z), roofs(x, z))
/** The bottom each of them wants below it at the least. */
const SHOAL = {shark: -2, crocodile: -1.1, turtle: -.8, cobbler: -.9, nightfish: -.6, snake: -.35}
/** Something that swims by itself: it heads for a place and can only turn so fast. */
class Animal {
  constructor(o) { Object.assign(this, {x: 0, y: -1, z: 0, h: 0, p: 0, r: 0, v: 0, beat: 0, gape: 0, size: 1, on: true}, o) }
  to(dt, x, y, z, v, quick) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z, l = hypot(dx, dz), by = clamp(turn(this.h, atan2(dx, -dz)), -1.6, 1.6) * quick; this.v = lerp(this.v, v, 1 - exp(-dt * 1.6)); this.r = lerp(this.r, clamp(by * .35, -.5, .5), 1 - exp(-dt * 2)); this.h += by * dt
    this.p = lerp(this.p, clamp(atan2(dy, max(l, 1.5)), -.6, .6), 1 - exp(-dt * quick * 1.4)); const c = cos(this.p) * this.v * dt, X = this.x + sin(this.h) * c, Z = this.z - cos(this.h) * c, b = land(X, Z); if (b > SHOAL[this.kind] && b > land(this.x, this.z)) this.h += dt * 1.4; else { this.x = X; this.z = Z } // too shallow, so round it goes
    this.y += sin(this.p) * this.v * dt; this.beat += dt * (1 + this.v * 2 / this.long); return hypot(l, dy)
  }
  /** How far somebody is from the middle line of its body, and which way: [metres, x, y, z]. */
  off(me) { const S = sin(this.h), C = -cos(this.h), t = clamp((me.x - this.x) * S + (me.z - this.z) * C, -this.long / 2, this.long / 2), x = this.x + S * t - me.x, y = this.y - me.y, z = this.z + C * t - me.z, d = hypot(x, y, z); return d > .01 ? [d, x / d, y / d, z / d] : [0, C, 0, -S] }
  /** It gives way, and never goes through anybody. */
  clear(dt, me, r, low) {
    let [d, x, y, z] = this.off(me); if (d > r) return; const k = min(r - d, dt * 9), flat = hypot(x, z)
    if (y < 0 && this.y + y * k < land(this.x, this.z) + low) { y = 0; [x, z] = flat > .1 ? [x / flat, z / flat] : [-cos(this.h), -sin(this.h)] } // the bottom is there already, so all of the way it gives is to the side
    this.y += y * k; for (const less of [0, .9]) for (const a of [0, .9, -.9, 1.5, -1.5]) { const c = cos(a) * k, q = sin(a) * k, X = this.x + x * c - z * q, Z = this.z + z * c + x * q; if (land(X, Z) < SHOAL[this.kind] + less) { this.x = X; this.z = Z; return } }
  } // with the shallows behind it, it slips off to one side, or over them if they are there too
  /** Not into the bottom, and not out of the water. */
  keep(low, high) { const b = land(this.x, this.z) + low; if (this.y > -high) this.y = -high; if (this.y < b) this.y = min(b, -high) }
}
const near = (a, x, y, z) => hypot(a.x - x, a.y - y, a.z - z)
/** Everybody who lives under water, always round whoever is swimming: what is left behind turns up again ahead, out of sight. */
export class Life {
  constructor(R = random(41)) {
    this.R = R; this.time = this.clear = 0; this.met = new Set(); const some = (n, f) => Array.from({length: n}, (_, i) => f(i))
    /** Fish that keep together: `list` are their places in the shoal. */
    this.shoals = [['minnow', 30, .95, .10], ['minnow', 24, .8, .09], ['perch', 13, .65, .068], ['perch', 11, .6, .062]].map(([kind, n, wide, size]) => ({kind, x: 0, y: -1, z: 0, h: 0, v: .3, scare: 0, wide, aim: 0, list: some(n, () => { const a = R() * 6.28, r = Math.sqrt(R()) * wide; return {a: cos(a) * r, b: (R() - .5) * wide * .7, c: sin(a) * r * 1.3, s: R() * 50, size: size * (.8 + R() * .5), x: 0, y: 0, z: 0, h: 0, p: 0, r: 0, beat: R() * 9, gape: 0} })}))
    this.cobblers = some(2, i => new Animal({kind: 'cobbler', long: .5, size: i ? .42 : .52, rest: 0})); this.nights = some(4, () => new Animal({kind: 'nightfish', long: .14, size: .12 + R() * .04}))
    this.snakes = some(2, i => new Animal({kind: 'snake', long: 1.1, size: i ? .95 : 1.15})); this.turtles = [new Animal({kind: 'turtle', long: .4, size: 1})]
    this.croc = new Animal({kind: 'crocodile', long: 4.6, size: 1.022, state: 'lies', rest: 0}); this.shark = new Animal({kind: 'shark', long: 6, state: 'far', way: 1}); this.solo = [...this.cobblers, ...this.nights, ...this.snakes, ...this.turtles, this.croc, this.shark]
  }
  /** Somewhere in deep enough water, `d` metres off, as near to this bearing as can be. */
  spot(x, z, dir, d, deep, lie) { for (let k = 0; k < 16; k++) { const a = dir + (k + 1 >> 1) * (k & 1 ? .4 : -.4), X = x + sin(a) * d, Z = z - cos(a) * d; if (land(X, Z) < deep && !(lie && roofs(X, Z) > bed(X, Z) + .2) && land(x + sin(a) * d * .5, z - cos(a) * d * .5) < deep * .6) return [X, Z, a] } return null }
  /** A swimmer has gone in at `me`, looking `dir`. */
  begin(me, dir) {
    const {R} = this; this.time = 0; this.shoals.forEach((s, i) => this.send(s, me, dir + [-.35, .9, .3, -1][i], [4.5, 9, 3.4, 7][i])); for (const a of [...this.cobblers, ...this.nights, ...this.snakes, ...this.turtles]) this.lay(a, me, dir + (R() - .5) * 2.4, a.kind === 'nightfish' ? 2.5 + R() * 6 : a.kind === 'snake' ? 9 : 5 + R() * 6)
    const c = this.croc, at = this.spot(me.x, me.z, dir + .7, 15, -2.6, true); c.state = 'lies'; c.rest = 26; c.on = !!at; if (at) { [c.x, c.z] = at; c.h = at[2] + 2; c.y = land(c.x, c.z) + .3; c.v = c.p = 0 }
    const s = this.shark; s.on = false; s.wait = 9; s.next = 42; s.way = R() < .5 ? 1 : -1 // for a while there are only small fish
  }
  /** A bearing for something that turns up. In murky water it does so ahead, out of sight. Where the water is clear nothing is out of sight ahead, so it comes from behind. */
  unseen(me, off, dim = off) { return me.h + (this.clear > .15 ? PI + (off || this.R() - .5) : dim) }
  send(s, me, dir, d) { const at = this.spot(me.x, me.z, dir, d, s.kind === 'perch' ? -1.1 : -1.6); if (!at) { s.off = true; return } s.off = false; [s.x, s.z] = at; s.h = dir + PI * (.3 + this.R() * 1.4); s.y = clamp(me.y + (this.R() - .5) * .8, land(s.x, s.z) + .7, -.5); s.aim = this.time + 3; for (const f of s.list) f.fresh = true }
  lay(a, me, dir, d) { const at = this.spot(me.x, me.z, dir, d, a.kind === 'nightfish' ? -1 : -1.7); a.on = !!at; if (!at) return; [a.x, a.z] = at; const b = land(a.x, a.z); a.h = dir + PI * (.5 + this.R()); a.p = a.v = 0; a.y = {cobbler: b + .16, nightfish: b + .12, snake: -.03, turtle: clamp(me.y, b + .4, -.5)}[a.kind]; this.aim(a, me) }
  /** Somewhere else to go, past the swimmer rather than away. */
  aim(a, me) { const h = a.h + (this.R() - .5) * 1.8, d = 3 + this.R() * 5, k = .35; a.tx = lerp(a.x + sin(h) * d, me.x, k); a.tz = lerp(a.z - cos(h) * d, me.z, k); a.until = this.time + 4 + this.R() * 5; a.deep = this.R() }
  /** One frame. `me` is {x, y, z, h, v, up}. Gives back what just happened, if anything: 'rush' when the shark goes past. */
  step(dt, me) {
    const t = this.time += dt, {R} = this; let told = null; this.clear = within(me.x, me.z)
    for (const s of this.shoals) {
      const away = hypot(s.x - me.x, s.z - me.z); if (s.off ? t > s.aim + 2 : away > 17 + 9 * this.clear) { s.aim = t; this.send(s, me, this.unseen(me, (R() - .5) * 1.5), 14.5); if (s.off) continue } if (s.off) continue
      const d = near(s, me.x, me.y, me.z), flee = smooth(s.wide + 1.1, s.wide * .4, d); s.scare = max(flee, s.scare - dt * .55); if (t > s.aim) { s.aim = t + 2.5 + R() * 4; s.go = away > 7 ? atan2(me.x - s.x, s.z - me.z) + (R() - .5) * 1.2 : s.h + (R() - .5) * 2.6; s.gy = R() }
      let go = s.go ?? s.h; if (flee > .1) go = atan2(s.x - me.x, me.z - s.z); if (land(s.x + sin(s.h) * 2.2, s.z - cos(s.h) * 2.2) > -1.5) go = s.go = s.h + 2.4
      s.h += clamp(turn(s.h, go), -1, 1) * dt * (.9 + s.scare * 5); s.v = lerp(s.v, .26 + s.scare * 2.1, 1 - exp(-dt * 4)); s.x += sin(s.h) * s.v * dt; s.z -= cos(s.h) * s.v * dt; const b = land(s.x, s.z); s.y = lerp(s.y, lerp(max(b + .55, me.y - 3), min(-.45, max(b + .8, me.y + 3)), s.kind === 'perch' ? (s.gy ?? .3) * .5 : .25 + (s.gy ?? .5) * .7), 1 - exp(-dt * .25))
      const S = sin(s.h), C = cos(s.h); for (const f of s.list) {
        const loose = 1 + s.scare * .9, w = t * .55 + f.s, a = (f.a + sin(w) * .22) * loose, c = (f.c + sin(w * .83 + 2) * .30) * loose, b_ = (f.b + sin(w * 1.21 + 4) * .10) * loose, X = s.x + C * a + S * c, Z = s.z + S * a - C * c, Y = clamp(s.y + b_, land(X, Z) + .06, -.10)
        if (f.fresh) { f.fresh = false; f.x = X; f.y = Y; f.z = Z; f.h = s.h } const k = 1 - exp(-dt * 3.2), vx = (X - f.x) * k, vy = (Y - f.y) * k, vz = (Z - f.z) * k; f.x += vx; f.y += vy; f.z += vz; const v = dt ? hypot(vx, vz) / dt : 0; if (v > .05) f.h += turn(f.h, atan2(vx, -vz)) * (1 - exp(-dt * 7)); f.p = clamp(dt ? vy / dt / max(v, .15) : 0, -.5, .5); f.beat += dt * (7 + v * 26)
      }
    }
    for (const a of this.cobblers) if (this.about(a, me, 15)) { if (t > a.until || near(a, a.tx, a.y, a.tz) < .4) this.aim(a, me); const calm = a.deep < .35; a.to(dt, a.tx, land(a.x + sin(a.h) * .5, a.z - cos(a.h) * .5) + .15, a.tz, near(a, me.x, me.y, me.z) < 1.1 ? 1.3 : calm ? .05 : .34, 1.1); a.keep(.12, .4) }
    for (const a of this.nights) if (this.about(a, me, 14)) { const d = near(a, me.x, me.y, me.z); if (d < .9) a.dart = .5; a.dart = max(0, (a.dart ?? 0) - dt); if (a.dart) a.to(dt, a.x * 2 - me.x, a.y + .1, a.z * 2 - me.z, 1.4, 5); else a.v *= exp(-dt * 4); a.beat += dt * 1.5; a.keep(.10, .3) }
    for (const a of this.snakes) if (this.about(a, me, 17)) { if (t > a.until || near(a, a.tx, a.y, a.tz) < .7) this.aim(a, me); const under = a === this.snakes[1] && a.deep > .55; a.to(dt, a.tx, under ? max(-1.5, land(a.x, a.z) + .4) : -.02, a.tz, .75, 1.3); a.beat += dt * 3; a.keep(.2, .02) }
    for (const a of this.turtles) if (this.about(a, me, 16)) { if (t > a.until || near(a, a.tx, a.y, a.tz) < .6) this.aim(a, me); a.to(dt, a.tx, a.deep > .7 ? -.12 : lerp(max(land(a.x, a.z) + .35, me.y - 2.5), min(-.5, max(land(a.x, a.z) + .5, me.y + 2.5)), a.deep), a.tz, near(a, me.x, me.y, me.z) < 1.3 ? 1 : .38, .9); a.beat += dt * 2; a.keep(.25, .12) }
    this.lurk(dt, me); return this.hunt(dt, me) ?? told
  }
  /** Brings somebody who was left behind round to the front again. */
  about(a, me, far) { if (a.on && hypot(a.x - me.x, a.z - me.z) < far + 9 * this.clear) return true; if (this.time > (a.again ?? 0)) { a.again = this.time + 1.5; this.lay(a, me, this.unseen(me, (this.R() - .5) * 1.6), far - 2) } return a.on }
  /** The crocodile lies on the bottom until somebody comes close or it has waited long enough. Then it swims past and lies down again farther on. */
  lurk(dt, me) {
    const c = this.croc, d = near(c, me.x, me.y, me.z); if (!c.on || d > 34) { const at = this.spot(me.x, me.z, this.unseen(me, this.R() - .5), 17, -2.6, true); if (at) { c.on = true; [c.x, c.z] = at; c.h = at[2] + PI * .8; c.y = land(c.x, c.z) + .3; c.state = 'lies'; c.rest = 14; c.v = c.p = 0 } else c.on = false; return }
    if (c.state === 'lies') { c.v *= exp(-dt * 2); c.beat += dt * .25; c.p = lerp(c.p, 0, 1 - exp(-dt * 2)); c.r = lerp(c.r, 0, 1 - exp(-dt * 2)); c.y = lerp(c.y, land(c.x, c.z) + .30, 1 - exp(-dt * 1.5)); if ((c.rest -= dt) < 0 || d < 4.5) { c.state = 'goes'; c.until = this.time + 16; const side = this.R() < .5 ? 1 : -1, h = atan2(me.x - c.x, c.z - me.z); c.tx = me.x + cos(h) * 3 * side + sin(h) * 11; c.tz = me.z + sin(h) * 3 * side - cos(h) * 11 } }
    else { const b = land(c.x + sin(c.h) * 3, c.z - cos(c.h) * 3), left = c.to(dt, c.tx, clamp(me.y, b + .8, -.5), c.tz, 1.5, .8); if (b > -1.8) { const at = this.spot(c.x, c.z, c.h + 1.5, 9, -2.8, true); if (at) [c.tx, c.tz] = at } if (left < 2 || this.time > c.until) { c.state = 'lies'; c.rest = 18 + this.R() * 20 } c.keep(.34, .45) }
    c.clear(dt, me, .95, .28); c.keep(.28, .45)
    c.gape = c.state === 'lies' ? .06 : smooth(5, 2.5, d) * .36
  }
  /** The shark goes round at the edge of what you can see, a little nearer each time, and every so often comes straight at you, and past. */
  hunt(dt, me) {
    const s = this.shark; if (!s.on || hypot(s.x - me.x, s.z - me.z) > 40 + 15 * this.clear) { s.on = false; if (this.time < s.wait) return null; s.wait = this.time + 2; const at = this.spot(me.x, me.z, this.unseen(me, 0, 1 + this.R() * 4), 26 + 10 * this.clear, -3) ?? this.spot(me.x, me.z, me.h + 3, 20, -3); if (at) { s.on = true; [s.x, s.z] = at; s.y = -2.4; s.h = at[2] + PI / 2 * s.way; s.p = s.r = s.gape = 0; s.v = 1.5; s.state = 'far' } return null }
    const d = near(s, me.x, me.y, me.z), ahead = land(s.x + sin(s.h) * 5, s.z - cos(s.h) * 5); let told = null
    if (s.state === 'far') {
      const a = atan2(s.x - me.x, me.z - s.z) + s.way * .55, r = lerp(20, 9.5, smooth(12, 60, this.time)), at = this.spot(me.x, me.z, a, r, -2.7); if (ahead > -2.3 && !s.turned) { s.way *= -1; s.turned = true } else if (ahead < -3) s.turned = false
      const [x, z] = at ?? [me.x, me.z]; s.to(dt, x, me.up ? -.95 : clamp(me.y - .3, land(s.x, s.z) + 1.1, -1.4), z, 1.9, .75); s.gape = lerp(s.gape, .06, 1 - exp(-dt * 2))
      if (this.time > s.next && d < 17 && land(me.x, me.z) < -2.6) { s.state = 'comes'; s.side = this.R() < .5 ? 1 : -1; s.until = this.time + 14 }
    } else if (s.state === 'comes') { // at you, and a man's length to one side at the last moment
      const h = atan2(me.x - s.x, s.z - me.z), off = 1.45 * s.side, facing = abs(turn(s.h, h)); s.to(dt, me.x + cos(h) * off + sin(h) * 2, me.up ? -1.35 : clamp(me.y + .15, land(me.x, me.z) + 1, -1.05), me.z + sin(h) * off - cos(h) * 2, facing < .7 ? 4.6 : 2, d < 4 ? .5 : 1.5); s.gape = lerp(s.gape, smooth(7.5, 3.4, d) * smooth(1.2, .5, facing) * .8, 1 - exp(-dt * 7))
      if (d < 3.1 && facing > .9 || this.time > s.until || d > 3.1 && land(me.x, me.z) > -2) { // or you have got into the shallows, where there is no room to go past you
        if (d < 4) told = 'rush'; s.state = 'goes'; s.until = this.time + 3.2; s.tx = s.x + sin(s.h) * 14; s.tz = s.z - cos(s.h) * 14 }
    } else { s.to(dt, s.tx, -2.2, s.tz, 3.6, .8); s.gape = lerp(s.gape, .05, 1 - exp(-dt * 3)); if (this.time > s.until || ahead > -2.2) { s.state = 'far'; s.next = this.time + 34 + this.R() * 26; } }
    s.clear(dt, me, 1.35, .75); s.keep(.75, me.up || s.state === 'comes' ? .9 : 1.15); return told
  }
}
