// Upside down on the grass at the end of the lap: a headstand that is held, with the legs going all sorts of ways, and a handstand that never lasts.
// A figure folds in one plane, so every part of the trunk and the legs has a plain angle there: 0 is standing, 180 is on its head, and more than 0 is
// forward. The way up is a few of those postures one after another, and the way down is the same backwards.
import * as THREE from 'three'
import {at, elbow} from './people.js'
import {clamp, floor, lerp, noise, smooth, trail} from './world.js'
import {GRASS} from './lap.js'
import {space} from './hop.js'

const RAD = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1), Y = V(0, 1), Z = V(0, 0, 1), q1 = Q(), q2 = Q(), v1 = V(), v2 = V(), v3 = V()
const TRUNK = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'].map(b => at[b]), LEGS = [['Left', 1], ['Right', -1]].map(([s, m]) => ({m, up: at[s + 'UpLeg'], low: at[s + 'Leg'], foot: at[s + 'Foot'], toe: at[s + 'Toe']})), ARMS = [['Left', 1], ['Right', -1]].map(([s, m]) => ({m, collar: at[s + 'Shoulder'], up: at[s + 'Arm'], low: at[s + 'ForeArm'], hand: at[s + 'Hand']}))

/** Seconds, then the six parts of the trunk, then thigh, shin and foot of the left leg and of the right one. */
const HEAD = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [.9, 62, 80, 94, 106, 112, 120, -92, 40, 34, -88, 44, 38], // down on the heels, hands on the grass
  [1.9, 150, 160, 168, 175, 180, 181, 26, 34, 66, 30, 38, 70], // head down, hips up, on tiptoe
  [2.8, 187, 184, 182, 180, 180, 180, 96, 218, 236, 92, 212, 232], // knees in
  [3.9, 181, 180, 179, 179, 180, 180, 180, 180, 222, 180, 180, 222]
], HAND = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [.5, 14, 12, 8, 4, 0, -4, 22, 34, 40, -46, -6, -6], // a long step, arms up
  [1, 104, 112, 118, 124, 118, 112, 70, 82, 110, -34, 30, 14], // hands down, one leg already on its way
  [1.45, 158, 162, 166, 168, 160, 152, 148, 156, 196, 62, 118, 140],
  [1.95, 184, 182, 178, 175, 165, 158, 186, 190, 232, 170, 188, 230]
]
export const UP = HEAD.at(-1)[0], KICK = HAND.at(-1)[0]
/** One posture somewhere along the way: smooth through all of them, at rest at both ends. */
function along(track, t, out) {
  const n = track.length; let i = 0; while (i < n - 2 && track[i + 1][0] <= t) i++; const a = track[i], b = track[i + 1], h = b[0] - a[0], u = clamp((t - a[0]) / h), w = track[i - 1], y = track[i + 2], u2 = u * u, u3 = u2 * u
  for (let k = 1; k < a.length; k++) { const m0 = w ? (b[k] - w[k]) / (b[0] - w[0]) : 0, m1 = y ? (y[k] - a[k]) / (y[0] - a[0]) : 0; out[k - 1] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * m1 }
  return out
}
// What the legs do once they are up: left thigh and shin, right thigh and shin, how far each opens to the side, the shins against that, a turn of the hips, and pointed toes.
const SHAPES = [
  [180, 180, 180, 180, 0, 0, 0, 0, 1], [124, 128, 230, 224, 0, 0, 0, 0, 1], [230, 224, 124, 128, 0, 0, 0, 0, 1], [180, 180, 180, 180, 54, 54, 0, 0, 1], [172, 186, 172, 186, 52, 52, -96, 0, .4],
  [180, 180, 180, 180, 0, 0, 0, 0, 0], [118, 222, 188, 186, 0, 0, 0, 0, 1], [188, 186, 118, 222, 0, 0, 0, 0, 1], [138, 142, 220, 216, 0, 0, 0, 30, 1], [220, 216, 138, 142, 0, 0, 0, -30, 1], [104, 226, 100, 222, 6, 6, 0, 0, .6], [132, 134, 132, 134, 0, 0, 0, 0, 0]
], EACH = 4.4, legs = new Float32Array(9)
/** The legs `t` seconds after they went up. Every shape is held for a while, and in between they go over into the next one. */
function shape(t) { const i = Math.floor(t / EACH), n = SHAPES.length, a = SHAPES[i % n], b = SHAPES[(i + 1) % n], u = smooth(.52, 1, t / EACH - i), k = u * u * (3 - 2 * u); for (let j = 0; j < 9; j++) legs[j] = lerp(a[j], b[j], k); return legs }

const now = new Float32Array(12)
/** Turns every part of a figure that stands to where the angles want it. `o`: how far each leg opens, the shins against that, a turn of the hips, a lean to the side. */
function fold(rig, a, {open = [0, 0], shins = 0, twist = 0, tip = 0} = {}) {
  const {q, idle} = rig; q1.setFromAxisAngle(Z, tip)
  TRUNK.forEach((b, i) => { q[b].setFromAxisAngle(X, a[i] * RAD); if (twist && i < 3) q[b].premultiply(q2.setFromAxisAngle(Y, twist * RAD * [1, .55, .2][i])); if (tip) q[b].premultiply(q1) })
  LEGS.forEach((l, i) => { const k = 6 + i * 3, wide = -l.m * open[i] * RAD; for (const [b, angle, side] of [[l.up, a[k], wide], [l.low, a[k + 1], wide - l.m * shins * RAD], [l.foot, a[k + 2], wide - l.m * shins * RAD]]) { q[b].copy(idle[b]).premultiply(q2.setFromAxisAngle(X, angle * RAD)); if (side) q[b].premultiply(q2.setFromAxisAngle(Z, side)); if (twist) q[b].premultiply(q2.setFromAxisAngle(Y, twist * RAD)); if (tip) q[b].premultiply(q1) } q[l.toe].copy(q[l.foot]) })
  for (const l of ARMS) for (const b of [l.collar, l.up, l.low, l.hand]) q[b].copy(q[at.Spine2]).multiply(idle[b]) // they hang as they do when you stand, until they are told otherwise
}
/** Lowest point of the crown and of the feet, if the hips were at their resting height. */
const crown = rig => { const h = at.Head; return v1.set(0, rig.height - rig.rest[h].y - .1, .01).applyQuaternion(rig.q[h]).y + rig.pos[h].y - .1 }, feet = rig => Math.min(rig.foot('Left'), rig.foot('Right'))
const point = (rig, b, to, w) => rig.q[b].slerp(q2.setFromUnitVectors(rig.dir[b], to), w)
/** Where the head or the shoulders come down, in front of where the feet stood: worked out once for each body, from the posture with both on the ground. */
function reachOf(rig, track, row, part, foot) { rig.pos[0].copy(rig.rest[0]); fold(rig, track[row].slice(1)); rig.place(); return part(rig) - rig.pos[foot].z + rig.rest[foot].z }
/** Shoulders go up to the ears when they have to carry something. */
function shrug(rig, k) { if (k <= 0) return; for (const l of ARMS) rig.q[l.collar].multiply(q1.setFromAxisAngle(Z, l.m * .52 * k)); rig.place() }
const settle = (rig, z, up) => { rig.sway = v3.set(0, 0, z); rig.up = up; return rig }

/** A headstand on the forearms. `k` goes from 0, standing, to UP, and `t` is how long the legs have been up. */
export function headstand(rig, k, t, time) {
  const a = along(HEAD, k, now), held = smooth(UP - .9, UP, k), {pos} = rig; rig.crownAt ??= reachOf(rig, HEAD, 2, r => r.pos[at.Head].z, at.LeftFoot); const s = shape(t), sway = (noise(time * .55, 4) - .5) * 5 * held, open = [s[4] * held, s[5] * held]
  if (held) { const mean = (s[0] + s[2]) / 2 - 180, back = -mean * .10; for (const [i, w] of [[0, 1], [1, .8], [2, .5], [3, .2]]) a[i] += (back + sway * .5) * w * held; for (const [i, j] of [[6, 0], [7, 1], [9, 2], [10, 3]]) a[i] = lerp(a[i], s[j] + sway + (noise(time * .9 + j * 7, 9) - .5) * 4, held); a[8] = lerp(a[8], s[1] + 4 + 38 * s[8], held); a[11] = lerp(a[11], s[3] + 4 + 38 * s[8], held) }
  fold(rig, a, {open, shins: s[6] * held, twist: s[7] * held, tip: (noise(time * .4, 12) - .5) * .07 * held}); pos[0].copy(rig.rest[0]); rig.place()
  // The feet stay where they were until the head is down, and from then on the head stays.
  const w = smooth(1.45, 1.9, k), z = lerp(rig.rest[at.LeftFoot].z - pos[at.LeftFoot].z, rig.crownAt - pos[at.Head].z, w), up = -Math.min(feet(rig), crown(rig)), down = smooth(.30, 1.15, k); settle(rig, z, up); shrug(rig, smooth(1, 1.9, k))
  // Elbows on the grass before the face, hands behind the head.
  if (down) for (const l of ARMS) {
    const S = pos[l.up], a1 = rig.rest[l.up].distanceTo(rig.rest[l.low]), ground = -up, head = rig.crownAt - z; v2.set(l.m * .20, ground + .035, head - .11).sub(S).normalize(); point(rig, l.up, v2, down); v2.multiplyScalar(a1).add(S)
    v1.set(l.m * .035, ground + .045, head + .115).sub(v2).normalize(); point(rig, l.low, v1, down); point(rig, l.hand, v1, down)
  }
  return rig
}
/** A handstand. `k` goes from 0 to KICK, and `t` is how long they have been up there, wobbling. */
export function handstand(rig, k, t, time) {
  const a = along(HAND, k, now), held = smooth(KICK - .3, KICK, k), {pos, rest} = rig; if (rig.palmAt === undefined) rig.palmAt = reachOf(rig, HAND, 2, r => r.pos[at.LeftArm].z, at.RightFoot) + .10
  const w1 = Math.sin(t * 5.1) * 13 + Math.sin(t * 8.3 + 1) * 7, w2 = Math.sin(t * 4.3 + 2) * 15 + Math.sin(t * 7.1) * 8; if (held) { a[0] += Math.sin(t * 6) * 4 * held; a[6] += w1 * held; a[7] += w1 * 1.7 * held; a[9] += w2 * held; a[10] += w2 * 1.8 * held }
  fold(rig, a, {open: [8 * held + 5 * held * Math.sin(t * 5), 10 * held], tip: Math.sin(t * 3.7) * .05 * held}); pos[0].copy(rest[0]); rig.place(); shrug(rig, smooth(.6, 1.1, k))
  const arm = rest[at.LeftArm].distanceTo(rest[at.LeftForeArm]) + rest[at.LeftForeArm].distanceTo(rest[at.LeftHand]), w = smooth(.78, 1.12, k), sh = (pos[at.LeftArm].y + pos[at.RightArm].y) / 2, mid = (pos[at.LeftArm].z + pos[at.RightArm].z) / 2, z = lerp(rest[at.RightFoot].z - pos[at.RightFoot].z, rig.palmAt - mid + .02, w), off = rig.palmAt - z - mid
  const up = lerp(-feet(rig), .075 + Math.sqrt(Math.max(.05, (arm * .985) ** 2 - off * off)) - sh, w); settle(rig, z, Math.max(up, -feet(rig))); const high = smooth(0, .4, k) * (1 - smooth(.45, .9, k)), down = smooth(.45, .95, k)
  for (const l of ARMS) {
    const S = pos[l.up], a1 = rest[l.up].distanceTo(rest[l.low]), b1 = rest[l.low].distanceTo(rest[l.hand]); v2.set(l.m * .22, lerp(S.y + .45, -rig.up + .075, down), lerp(S.z + .28, rig.palmAt - z, down)).sub(S)
    const [u, f] = elbow(v2, a1, b1, v1.set(l.m, 0, -.6), .99), much = Math.max(high, down); point(rig, l.up, u, much); point(rig, l.low, f, much); point(rig, l.hand, v1.set(l.m * .1, lerp(.8, -.25, down), 1).normalize(), much)
  }
  return rig
}

// ---------------------------------------------------------------- who does it, and when
const COMES = 200, SHORT = 54, PAST = 9, STAYS = 115, BACK = 8 // metres before the place where they get going, how far you still have to go when they are there, how far past it you are when they may leave, seconds on the head, and metres along the trail in which they are back on it from between the posts
const ASIDE = 3.8 // metres right of the middle, where they get past the trees at 7852 and 7858
export const EDGE = 1.1 // metres right of the middle, where they run past the others
const turned = a => Math.atan2(Math.sin(a), Math.cos(a))
/** One of the bunch, and what they do on the grass. On the lap they run ahead to it, stay as long as you are about, and catch up with you again. While you go
 *  where you like they are there whenever you come by. It is always the one figure, so nobody is ever in two places. */
/** How far right of the middle of the trail you get to a place on the grass: along the edge, round two trees, and straight on where the way home bends off to the right. */
export const over = (s, edge, out, end) => lerp(lerp(edge, ASIDE, smooth(7838, 7849, s) * smooth(7873, 7861, s)), out, smooth(end - 26, end - 1, s))
/** The same on the way home: between two posts, `gap`, and over the road to the others. */
export const back = (s, edge, {at, out, gap: [g, u]}) => s < g ? lerp(out, u, smooth(at, g - .3, s)) : lerp(u, edge, smooth(g + .3, g + BACK, s))
export class Act {
  constructor(r, spot) {
    const {how, at: s, out, turn} = spot; Object.assign(this, {r, how, head: how === 'head', s, out, spot, home: false, mid: V(), state: 'off', u: 0, k: 0, t: 0, rest: 0, up: true, go: 0}); const h = trail.heading(s), [x, z] = trail.at(s); this.x = x + Math.cos(h) * out; this.z = z + Math.sin(h) * out; this.face = Math.PI - h - turn
  }
  get on() { return this.state === 'on' }
  /** Whether there is anything to see: up on the head, or in the middle of trying. */
  get shows() { return this.on && this.r.mesh.visible && (!this.head || this.k > 1) }
  /** Their way there and back: along the edge of the trail and straight on over the grass to the spot, and from there between the nearest two posts to the road. */
  set way(edge) {
    const {r, s: end, out} = this, way = s => this.state !== 'back' ? over(s, edge.side(s), out, end) : this.home ? back(s, edge.side(s), this.spot) : edge.side(s)
    this.line = {side: s => lerp(r.way.side(s), way(s), smooth(0, 1, this.u)), drop: s => Math.max(r.way.drop(s) * clamp(2 - 2 * this.u), edge.drop(s) * clamp(2 * this.u))}
  }
  /** Where to look: halfway up whoever is on their head there. */
  get middle() { const x = this.x + Math.sin(this.face) * .64, z = this.z + Math.cos(this.face) * .64; return this.mid.set(x, floor(x, z) + .95, z) }
  /** Somebody else is having a go beside them: up, and up for a good while. */
  join() { if (!this.on) return; this.up = true; this.going = false; this.t = Math.min(this.t, 4); this.rest = Math.min(this.rest, 0) }
  leave(state) { this.state = state; this.r.line = state === 'off' ? null : this.line; if (state === 'off') this.u = 0 }
  /** In the middle of it, as if they had been at it for a while. */
  steady() { this.leave('on'); this.k = this.head ? UP : 0; this.t = this.head ? 3 + Math.random() * 20 : 0; this.rest = 1; this.up = true; this.going = false; this.r.yaw = this.face; this.r.up = null }
  /** Straight after a jump along the lap. Gives how far along the trail they are, or nothing if they are with the others. */
  place(me) { const far = this.s - me; if (far > COMES || far < -PAST) { this.leave('off'); return } if (far < SHORT + 6) { this.steady(); return this.s } this.leave('go'); this.u = 1; return me + this.keep(me) }
  /** Metres ahead of you on the way there. */
  keep(me) { return lerp(this.r.gap, SHORT + 2, clamp((me - this.s + COMES) / (COMES - SHORT))) }
  /** Works out what comes next. `me` is how far round you are, or null when you go where you like. Gives a new place along the trail when they turn up again. */
  think(dt, me, eye) {
    const {r, state} = this, seen = r.mesh.visible
    if (me === null) { const d = Math.hypot(this.x - eye.x, this.z - eye.z); if (state === 'off') { if (d < 120 && !seen) this.steady() } else if (state === 'on') { if (d > 150 && !seen) this.leave('off') } else if ((this.u -= dt * .5) <= 0) this.leave('off'); return }
    if (state === 'off') { if (me > this.s - COMES && me < this.s - SHORT) { this.leave('go'); this.u = 0 } return }
    if (state === 'go') { this.u = Math.min(1, this.u + dt * .8); return }
    if (state === 'back') { this.u = clamp(this.u + (this.ahead > 3 ? -dt : dt) * .7); if (this.ahead > r.gap * .75 && !this.u) this.leave('off'); return }
    if (me < this.s + PAST) { this.going = false; return }
    if (!seen) { this.home = false; this.u = 1; this.leave('back'); r.yaw = r.up = r.at = r.duck = null; return Math.max(this.s, me - (this.head ? 8 : 13)) } // behind you, and coming
    if (me > this.s + 40) { this.going = true; if (this.k <= 0) { this.home = true; this.u = 1; this.leave('back'); r.at = r.duck = null; return this.s } }
  }
  /** How fast they run: there ahead of you, and home until they are back in their place. */
  want(me, speed, s) {
    if (this.state === 'go') { const left = this.s - s; if (left < .1) { this.leave('on'); this.k = this.t = 0; this.rest = this.head ? .8 : 1.6; this.up = true; this.going = false; return 0 } return Math.min(Math.max(2.8, speed + (this.keep(me) - (s - me)) * .5), Math.sqrt(5 * left) + .1) }
    this.ahead = s - me; if (this.home && s < this.spot.gap[0] + BACK) return 1.8; return Math.max(speed, 2.6) + 3.4 * smooth(this.r.gap + 1, this.r.gap - 5, this.ahead)
  }
  /** What they do on the grass, for one picture. `pal` is the other one, whom they look at in between. */
  play(dt, eye, seen, pal) {
    const {r, head} = this, top = head ? UP : KICK; r.time += dt; r.v = r.legs = r.clap = 0; r.x = this.x; r.z = this.z
    if ((this.rest -= dt) <= 0 && !(this.going && this.k <= 0)) {
      this.k = clamp(this.k + dt * (this.up ? head ? 1 : 1.12 : head ? -1.25 : -1.2), 0, top); if (this.up && this.k >= top) { this.t += dt; if (this.going || this.t > (head ? STAYS : this.last ?? 1.9)) this.up = false } // a couple of minutes for one, a couple of seconds for the other
      else if (!this.up && !this.k) { this.up = true; this.t = 0; this.rest = head ? 14 : 2.4 + Math.random() * 3.4; this.last = 1.5 + Math.random() * 1 }
    }
    if (!seen) return; eye ??= this.middle
    const to = this.k > 0 ? this.face : this.face + turned((pal ? Math.atan2(pal.x - this.x, pal.z - this.z) : Math.atan2(eye.x - this.x, eye.z - this.z)) - this.face) * smooth(.9, 2, this.rest), ease = q => 1 - Math.exp(-dt * q); r.yaw = r.yaw === null ? to : r.yaw + turned(to - r.yaw) * ease(this.k > 0 ? 9 : 3.4)
    const {rig} = r, look = clamp(turned(Math.atan2(eye.x - this.x, eye.z - this.z) - r.yaw), -.8, .8); r.look = lerp(r.look, this.k > 0 ? 0 : look, ease(4)); rig.pose({t: 0, run: 0, walk: 0, time: r.time, look: r.look})
    if (this.k > .001) (head ? headstand : handstand)(rig, this.k, this.t, r.time)
    // The ground under the feet at first, then under the head or the hands.
    const on = (head ? rig.crownAt : rig.palmAt) ?? .8, w = smooth(.9, 1.7, this.k), sx = Math.sin(r.yaw), sz = Math.cos(r.yaw), y = lerp(floor(this.x, this.z), floor(this.x + sx * on, this.z + sz * on), w); r.up = y
    rig.write(r.root.makeRotationY(r.yaw).setPosition(this.x, y + (space.on ? .2 * w : 0), this.z)); r.face.show(r.mesh, rig, dt, eye, {glad: .25 + .3 * w}); r.suit(eye)
  }
}
/** Where each of them has their place, both left of the way home once it has turned: the one who stays up by the posts, and the other a few steps nearer the lake. `gap` is the middle between the two posts
 *  that each goes through on the way home, as metres along the trail and metres right of it. */
export const PLACES = [{how: 'head', at: GRASS, out: -6.4, turn: -.07, gap: [7912.45, -6.28]}, {how: 'hand', at: GRASS - 2, out: -9.2, turn: .6, gap: [7912.4, -7.78]}]
/** Your own place beside the one on their head, for whoever wants a go: a step back towards the posts, looking over both of them and the lake. */
export const BESIDE = (() => { const {at: s, out} = PLACES[0], h = trail.heading(s), [x, z] = trail.at(s); return {x: x + Math.cos(h) * out - .9, z: z + Math.sin(h) * out - 2.1, yaw: 3} })()
