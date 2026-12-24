// The bodies: skinned meshes from tools/people.py, posed from a captured walk and run.
import * as THREE from 'three'
import bin from '../data/people.bin'
import {clamp, lerp, smooth} from './world.js'

const buf = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), headLength = new DataView(buf).getUint32(0, true)
const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, headLength))), O = 4 + headLength
export const BONES = meta.bones, NB = BONES.length + 1 // the last one is a ponytail
const TAIL = {two: [0, 1.60, -.055]}
const at = Object.fromEntries(BONES.map((b, i) => [b, i])), Q = () => new THREE.Quaternion(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const PARENT = {LeftUpLeg: 'Hips', LeftLeg: 'LeftUpLeg', LeftFoot: 'LeftLeg', LeftToe: 'LeftFoot', RightUpLeg: 'Hips', RightLeg: 'RightUpLeg', RightFoot: 'RightLeg', RightToe: 'RightFoot', Spine: 'Hips', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck', LeftShoulder: 'Spine2', LeftArm: 'LeftShoulder', LeftForeArm: 'LeftArm', LeftHand: 'LeftForeArm', RightShoulder: 'Spine2', RightArm: 'RightShoulder', RightForeArm: 'RightArm', RightHand: 'RightForeArm'}
const ORDER = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToe', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToe'].map(b => at[b])
const parent = BONES.map(b => at[PARENT[b]] ?? -1)
const NEXT = {LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightArm: 'RightForeArm', RightForeArm: 'RightHand'}

/** Where a body has its head, and its left wrist with the way from there to the elbow. */
export const marks = name => { const j = meta.people[name].joints, h = V(...j[at.LeftHand]), s = j[at.LeftArm]; return {arm: new THREE.Vector2(s[0], s[1]), head: V(...j[at.Head]), wrist: h, along: V(...j[at.LeftForeArm]).sub(h).normalize()} }
/** One body with the hair of another, moved and sized to sit on its head. Brows stay its own. */
function mane(g, name, from) {
  const h = geometry(from), a = marks(name).head, b = marks(from).head, k = meta.people[name].height / meta.people[from].height, n = g.attributes.position.count, own = q => { const T = q.attributes.tone.array, U = q.attributes.uv.array; return i => T[i * 2] === 5 && U[i * 2] / 65535 >= .4 }
  const out = new THREE.BufferGeometry(), part = (q, keep) => { const I = q.index.array, f = own(q), r = []; for (let i = 0; i < I.length; i += 3) if (f(I[i]) === keep) r.push(I[i], I[i + 1], I[i + 2]); return r }
  for (const key of Object.keys(g.attributes)) { const p = g.attributes[key], q = h.attributes[key], arr = new p.array.constructor(p.array.length + q.array.length); arr.set(p.array); arr.set(q.array, p.array.length); out.setAttribute(key, new THREE.BufferAttribute(arr, p.itemSize, p.normalized)) }
  const P = out.attributes.position.array; for (let i = n; i < P.length / 3; i++) for (const [j, c] of ['x', 'y', 'z'].entries()) P[i * 3 + j] = ((P[i * 3 + j] / 1e4 - b[c]) * k + a[c]) * 1e4
  out.setIndex([...part(g, false), ...part(h, true).map(i => i + n)]); return out
}
export function geometry(name, hair) {
  if (hair && hair !== name) return mane(geometry(name), name, hair)
  const p = meta.people[name], n = p.verts, g = new THREE.BufferGeometry(), a = (k, T, size, norm) => g.setAttribute(k[0], new THREE.BufferAttribute(new T(buf, O + p[k[1]], n * size), size, norm))
  a(['position', 'position'], Int16Array, 3); a(['normal', 'normal'], Int8Array, 4, true); a(['uv', 'uv'], Uint16Array, 2, true); a(['bone', 'bone'], Uint8Array, 4); a(['weight', 'weight'], Uint8Array, 4, true); a(['tone', 'tone'], Uint8Array, 2)
  if (TAIL[name]) { // hair behind the band hangs from it
    const P = g.attributes.position.array, T = g.attributes.tone.array, B = g.attributes.bone.array, W = g.attributes.weight.array, [, y, z] = TAIL[name]
    for (let i = 0; i < n; i++) if (T[i * 2] === 5 && P[i * 3 + 2] / 1e4 < z + .01) { const k = Math.round(255 * smooth(-.01, .10, y - P[i * 3 + 1] / 1e4)); B.set([at.Head, NB - 1, 0, 0], i * 4); W.set([255 - k, k, 0, 0], i * 4) }
  }
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, O + p.indices, p.index), 1)); return g
}
// How somebody runs, in degrees unless noted. The captured runner is stiff through the trunk, plants the feet wide and carries
// the arms out to the side, so these set the trunk, the arms and the width of the track. The timing of every part stays as captured.
export const STYLE = {lean: 7, tilt: 7, hips: 6, chest: 14, dip: 4, gaze: 3, elbow: 0, arms: 1.12, tuck: 7, cross: 18, track: .03}
const TRUNK = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'], RAD = Math.PI / 180
const SWAP = BONES.map(b => at[b.replace(/^Left|^Right/, s => s === 'Left' ? 'Right' : 'Left')])
/** One figure's skeleton. Rotations are whole-body turns from the resting pose, so they can be mixed freely. */
export class Rig {
  constructor(name, style = {}) {
    this.style = {...STYLE, ...style}; const p = meta.people[name]; this.height = p.height; this.rest = p.joints.map(j => V(...j)); this.leg = this.rest[at.LeftUpLeg].y - this.rest[at.LeftFoot].y
    this.dir = BONES.map(b => { const to = NEXT[b] ? this.rest[at[NEXT[b]]] : p.tips[b] ? V(...p.tips[b]) : null; return to ? to.clone().sub(this.rest[at[b]]).normalize() : null })
    this.tip = {LeftToe: V(...p.tips.LeftToe), RightToe: V(...p.tips.RightToe)}
    this.clips = Object.fromEntries(Object.entries(meta.clips).map(([k, c]) => [k, this.fit(c, k)]))
    this.mats = Array.from({length: NB}, () => new THREE.Matrix4()); this.tail = TAIL[name] && V(...TAIL[name]); this.idle = this.stand()
    // How far the top of the head comes down for each step of a crouch, averaged over a stride.
    const top = bend => { let t = 0; for (let i = 0; i < 8; i++) { this.pose({t: i / 8, run: 1, walk: 0, time: 0, bend}); t += this.top() / 8 } return t }, tall = this.tall = top(0); this.bends = Array.from({length: 9}, (_, i) => tall - top(i / 8))
  }
  fit(c, k) {
    const rot = new Int16Array(buf, O + c.rot, c.frames * 20 * 4), n = c.frames - 1, hips = Array.from(new Int16Array(buf, O + c.hips, c.frames * 3), v => v / 1e4); let frames = Array.from({length: n}, () => BONES.map(Q))
    const fix = BONES.map((b, i) => { const q = Q(), d = c.dir[b], bias = c.bias[b]; if (d && this.dir[i]) q.setFromUnitVectors(this.dir[i], V(...d).normalize()); if (bias) q.premultiply(Q().set(...bias).normalize()); return q })
    for (let f = 0; f < n; f++) for (let i = 0; i < 20; i++) { const k = (f * 20 + i) * 4; frames[f][i].set(rot[k], rot[k + 1], rot[k + 2], rot[k + 3]).normalize().multiply(fix[i]) }
    frames = this.even(frames, hips, n); this.loosen(frames, k === 'run' ? 1 : .45)
    for (const f of frames) { f[at.LeftToe].copy(f[at.LeftFoot]); f[at.RightToe].copy(f[at.RightFoot]) }
    const mean = BONES.map((b, i) => { const s = [0, 0, 0, 0], o = frames[0][i]; for (const f of frames) { const q = f[i], k = q.dot(o) < 0 ? -1 : 1; s[0] += q.x * k; s[1] += q.y * k; s[2] += q.z * k; s[3] += q.w * k } return Q().set(...s).normalize() })
    const o = {frames, n, mean, hips, duration: c.duration, stride: c.travel[2] * c.duration * this.leg / .86, mid: 0, ground: 0}
    // Mid-stance on the left foot is the start of every stride, so walking and running keep step with each other.
    this.q ??= BONES.map(Q); this.pos ??= BONES.map(() => V()); const lift = [], ahead = []
    for (let f = 0; f < n; f++) { frames[f].forEach((q, i) => this.q[i].copy(q)); this.pos[0].copy(this.rest[0]); this.place(); const L = this.foot('Left'), R = this.foot('Right'); lift.push(Math.min(L, R) + this.rest[0].y * (hips[f * 3 + 1] - 1)); ahead.push([this.pos[at.LeftFoot].z - this.pos[0].z, L <= R]) }
    for (let f = 0; f < n; f++) if (ahead[f][1] && ahead[f][0] >= -.05 && ahead[(f + 1) % n][0] < -.05) o.mid = f / n
    o.ground = [...lift].sort((a, b) => a - b)[Math.round(n * .12)]; return o
  }
  /** The left stride is averaged with the right one, mirrored and half a stride later, so nobody limps. */
  even(frames, hips, n) {
    const h = hips.slice(), get = (f, i, out) => { const x = (f + n / 2) % n, a = Math.floor(x), b = (a + 1) % n; out.copy(frames[a][i]).slerp(frames[b][i], x - a); return out.set(out.x, -out.y, -out.z, out.w) }
    for (let f = 0; f <= n; f++) { const x = (f + n / 2) % n, a = Math.floor(x), b = a + 1, g = j => lerp(h[a * 3 + j], h[b * 3 + j], x - a); hips[f * 3] = (h[f * 3] - g(0)) / 2; for (const j of [1, 2]) hips[f * 3 + j] = (h[f * 3 + j] + g(j)) / 2 }
    return frames.map((q, f) => q.map((a, i) => a.clone().slerp(get(f, SWAP[i], Q()), .5)))
  }
  loosen(frames, much) {
    const {style: o} = this, E = new THREE.Euler(), n = frames.length, turnOf = (f, b) => { E.setFromQuaternion(frames[f][at[b]], 'YXZ'); return [E.x, E.y, E.z] }
    const read = Object.fromEntries(TRUNK.map(b => { const a = frames.map((_, f) => turnOf(f, b)), mean = [0, 1, 2].map(j => a.reduce((s, v) => s + v[j], 0) / n); return [b, {a: a.map(v => v.map((x, j) => x - mean[j])), mean, wide: [0, 1, 2].map(j => (Math.max(...a.map(v => v[j])) - Math.min(...a.map(v => v[j]))) / 2)}] }))
    const wave = (b, j, size) => { const {a, wide} = read[b], g = lerp(1, size * RAD / Math.max(wide[j], .01), much); return f => a[f][j] * g }, hip = wave('Hips', 1, o.hips), chest = wave('Spine2', 1, o.chest), dip = wave('Hips', 2, o.dip), roll = wave('Spine2', 2, o.dip * .5)
    const plan = {Hips: [o.tilt, 1, 0], Spine: [lerp(o.tilt, o.lean, .4), .68, .35], Spine1: [lerp(o.tilt, o.lean, .8), .3, .72], Spine2: [o.lean, 0, 1], Neck: [lerp(o.lean, o.gaze, .5), 0, .4], Head: [o.gaze, 0, .08]}
    const old = Q(), was = Q(), d = V(), ax = V()
    for (let f = 0; f < n; f++) {
      const q = frames[f]; old.copy(q[at.Spine2])
      for (const b of TRUNK) { const [x, h, c] = plan[b], {a, mean} = read[b]; q[at[b]].setFromEuler(E.set(lerp(mean[0], x * RAD, much) + a[f][0] * .8, hip(f) * h + chest(f) * c, dip(f) * h + roll(f) * c, 'YXZ')) }
      const carried = was.copy(q[at.Spine2]).multiply(old.invert()), fore = V(0, 0, 1).applyQuaternion(q[at.Spine2]), side = V(1, 0, 0).applyQuaternion(q[at.Spine2])
      for (const [s, k] of [['Left', 1], ['Right', -1]]) {
        const all = ['Shoulder', 'Arm', 'ForeArm', 'Hand'].map(b => q[at[s + b]]), spin = (axis, a, list) => { tmp1.setFromAxisAngle(axis, a); for (const x of list) x.premultiply(tmp1) }
        for (const x of all) x.premultiply(carried)
        spin(fore, -k * o.tuck * RAD * much, all.slice(1)); d.copy(this.dir[at[s + 'Arm']]).applyQuaternion(all[1]); const back = Math.atan2(d.dot(fore), -d.dot(V(0, 1, 0).applyQuaternion(q[at.Spine2]))), rest = -.32
        spin(side, -(back - rest) * (o.arms - 1) * much, all.slice(1)); d.copy(this.dir[at[s + 'Arm']]).applyQuaternion(all[1])
        spin(d, k * o.cross * .5 * RAD * much, all.slice(1)); spin(d, k * o.cross * .5 * RAD * much, all.slice(2)); if (o.elbow) { ax.crossVectors(d, V().copy(this.dir[at[s + 'ForeArm']]).applyQuaternion(all[2])).normalize(); spin(ax, o.elbow * RAD * much, all.slice(2)) }
      }
    }
    // Feet land close to one line. Each leg swings in from the hip by the same amount all the way round.
    this.q ??= BONES.map(Q); this.pos ??= BONES.map(() => V()); let wide = 0, count = 0
    for (let f = 0; f < n; f++) { frames[f].forEach((q, i) => this.q[i].copy(q)); this.pos[0].copy(this.rest[0]); this.place(); if (this.pos[at.LeftFoot].y < this.pos[at.RightFoot].y && Math.abs(this.pos[at.LeftFoot].z - this.pos[0].z) < .2) { wide += this.pos[at.LeftFoot].x; count++ } }
    const inward = Math.asin(clamp((wide / count - lerp(.07, o.track, much)) / this.leg, 0, .2)); this.inward = inward
    for (const q of frames) for (const [s, k] of [['Left', 1], ['Right', -1]]) { tmp1.setFromAxisAngle(Z, -k * inward); for (const [b, w] of [['UpLeg', 1], ['Leg', 1], ['Foot', .4]]) { if (w < 1) tmp1.setFromAxisAngle(Z, -k * inward * w); q[at[s + b]].premultiply(tmp1) } }
  }
  // How high the lowest part of a shoe is, if the hips were at their resting height.
  foot(s) { const {pos, rest, q} = this, T = at[s + 'Toe'], f = at[s + 'Foot'], tip = this.tip[s + 'Toe']; return Math.min(pos[T].y - rest[T].y * .9, pos[f].y - rest[f].y, v.copy(tip).sub(rest[T]).applyQuaternion(q[T]).y + pos[T].y - tip.y) }
  stand() { // weight on both feet, arms loose
    const q = BONES.map(Q), aim = (b, x, y, z) => q[at[b]].setFromUnitVectors(this.dir[at[b]], V(x, y, z).normalize())
    for (const [s, k] of [['Left', 1], ['Right', -1]]) {
      aim(s + 'Arm', k * .20, -1, -.03); aim(s + 'ForeArm', k * .06, -1, .24); for (const [b, a] of [['Arm', .5], ['ForeArm', 1.25]]) q[at[s + b]].multiply(Q().setFromAxisAngle(this.dir[at[s + b]], k * a)); q[at[s + 'Hand']].copy(q[at[s + 'ForeArm']]); q[at[s + 'Shoulder']].setFromAxisAngle(Z, -k * .10)
      aim(s + 'UpLeg', k * .05, -1, .02); aim(s + 'Leg', k * .035, -1, -.05)
    }
    return q
  }
  top() { const h = at.Head; return v.set(0, this.height - this.rest[h].y - .1, .02).applyQuaternion(this.q[h]).y + this.pos[h].y + this.up + .1 }
  /** How much of a full crouch brings the head down by `drop` metres. */
  crouch(drop) { const b = this.bends; if (drop <= 0) return 0; for (let i = 1; i < b.length; i++) if (b[i] >= drop) return (i - 1 + (drop - b[i - 1]) / (b[i] - b[i - 1])) / 8; return 1 }
  /** t is the place in the stride, 0 to 1; run and walk are weights, 0 to 1; reach shortens the stride. */
  pose({t, run, walk, reach = 1, time, look = 0, lean = 0, bend = 0, tip = 0}) {
    const {q, pos, rest, clips} = this, still = clamp(1 - run - walk), tmp = pose.a, out = pose.b; let total = 0; this.go = Math.max(run, walk * .4); this.beat = t
    for (let i = 0; i < BONES.length; i++) q[i].copy(this.idle[i])
    const mix = (c, w) => {
      if (w <= .001) return; total += w; const x = ((t + c.mid) % 1 + 1) % 1 * c.n, a = Math.floor(x) % c.n, b = (a + 1) % c.n, f = x - Math.floor(x), k = w / (total + still)
      for (let i = 0; i < BONES.length; i++) { tmp.copy(c.frames[a][i]).slerp(c.frames[b][i], f); const k1 = LEGS.has(i) ? reach : lerp(1, reach, .4); if (k1 < 1) out.copy(c.mean[i]).slerp(tmp, k1), tmp.copy(out); q[i].slerp(tmp, k) }
      const g = j => lerp(c.hips[a * 3 + j], c.hips[b * 3 + j], f); sway.x = lerp(sway.x, g(0) * reach, k); sway.z = lerp(sway.z, g(2) * reach, k); up = lerp(up, rest[0].y * (g(1) - 1) - c.ground, k)
    }
    let up = 0; const sway = v2.set(0, 0, 0); mix(clips.walk, walk); mix(clips.run, run)
    if (still > .01) { const s = Math.sin(time * 1.5), w = Math.sin(time * .37); tmp.setFromAxisAngle(X, s * .012 * still); for (const b of UPPER) q[b].premultiply(tmp); tmp.setFromAxisAngle(Z, w * .02 * still); for (const b of UPPER) q[b].premultiply(tmp) }
    if (lean) { tmp.setFromAxisAngle(X, lean); for (const b of UPPER) q[b].premultiply(tmp) }
    // Ducking: knees soften, the back rounds from the waist up, and the eyes stay on the trail.
    if (bend) for (const [b, a] of BEND) { tmp.setFromAxisAngle(X, a * bend); q[b].premultiply(tmp) }
    if (tip) { tmp.setFromAxisAngle(Z, tip); for (const b of UPPER) q[b].premultiply(tmp) }
    if (look) { tmp.setFromAxisAngle(Y, look * .35); q[at.Neck].premultiply(tmp); tmp.setFromAxisAngle(Y, look); q[at.Head].premultiply(tmp) }
    // Toes stay on the ground as the heel lifts.
    for (const s of ['Left', 'Right']) { const f = at[s + 'Foot'], T = at[s + 'Toe'], d = v.copy(this.dir[T]).applyQuaternion(q[f]), pitch = Math.atan2(-d.y, Math.hypot(d.x, d.z)); q[T].copy(q[f]); this[s] = pitch }
    pos[0].copy(rest[0]); this.place()
    for (const s of ['Left', 'Right']) this[s + 'Low'] = this.foot(s)
    const low = Math.min(this.LeftLow, this.RightLow), gap = low + up
    for (const s of ['Left', 'Right']) { const p = this[s]; if (p > .12) { const near = clamp(1 - (this[s + 'Low'] - low) / .05), T = at[s + 'Toe'], ax = v.copy(X).applyQuaternion(this.flat(q[at[s + 'Foot']])); tmp.setFromAxisAngle(ax, -Math.min(.75, p - .05) * near); q[T].premultiply(tmp) } }
    // Planted feet touch the ground exactly. In the air the body follows the captured rise and fall.
    this.up = still > .98 ? -low : up - gap * (gap < 0 ? 1 : 1 - smooth(.012, .05, gap)); this.sway = sway; return this
  }
  /** Hands together in front of the chest, `k` of the way, at `t` claps. */
  clap(t, k) {
    const apart = .035 + .10 * (.5 + .5 * Math.cos(t * Math.PI * 2)); this.place()
    for (const [s, m] of [['Left', 1], ['Right', -1]]) {
      const A = at[s + 'Arm'], F = at[s + 'ForeArm'], H = at[s + 'Hand'], from = this.pos[A], a = this.rest[A].distanceTo(this.rest[F]), b = this.rest[F].distanceTo(this.rest[H]), d = V(m * apart, this.height * .70, .30).applyQuaternion(this.flat(this.q[at.Hips])).sub(from), l = clamp(d.length(), .12, (a + b) * .99); d.normalize()
      const c = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1), out = V(m * .5, -1, -.35).applyQuaternion(this.flat(this.q[at.Hips])); out.addScaledVector(d, -out.dot(d)).normalize(); const up = d.clone().multiplyScalar(c).addScaledVector(out, Math.sqrt(1 - c * c)), fore = d.multiplyScalar(l).addScaledVector(up, -a).normalize()
      this.q[A].slerp(Q().setFromUnitVectors(this.dir[A], up), k); tmp1.setFromUnitVectors(this.dir[F], fore); this.q[F].slerp(tmp1, k); this.q[H].slerp(tmp1, k)
    }
  }
  flat(q) { return pose.c.set(0, q.y, 0, q.w).normalize() }
  place() { const {q, pos, rest} = this; for (const i of ORDER) { const p = parent[i]; if (p >= 0) pos[i].copy(rest[i]).sub(rest[p]).applyQuaternion(q[p]).add(pos[p]) } }
  /** Writes the skin matrices for a body standing at `root`. */
  write(root) {
    this.place(); const {q, pos, rest, mats} = this
    for (let i = 0; i < BONES.length; i++) { v.copy(rest[i]).applyQuaternion(q[i]).negate().add(pos[i]); v.x += this.sway.x; v.z += this.sway.z; v.y += this.up; mats[i].makeRotationFromQuaternion(q[i]).setPosition(v).premultiply(root) }
    if (this.tail) { // it swings from side to side once a stride and lifts twice, and always hangs down more than the head does
      const h = at.Head, a = this.beat * Math.PI * 2, k = this.go; tmp1.copy(q[h]).slerp(pose.c.set(0, q[h].y, 0, q[h].w).normalize(), .55); pose.a.setFromEuler(E0.set(k * (.20 + .20 * Math.sin(a * 2 + 2.2)), 0, k * .34 * Math.sin(a + .7), 'XYZ')); tmp1.multiply(pose.a)
      v.copy(this.tail).sub(rest[h]).applyQuaternion(q[h]).add(pos[h]); v.x += this.sway.x; v.y += this.up; v.z += this.sway.z; mats[NB - 1].makeRotationFromQuaternion(tmp1).setPosition(v3.copy(this.tail).applyQuaternion(tmp1).negate().add(v)).premultiply(root)
    }
  }
}
const E0 = new THREE.Euler(), pose = {a: Q(), b: Q(), c: Q()}, tmp1 = Q(), v = V(), v2 = V(), v3 = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1)
const UPPER = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'].map(b => at[b])
const LEGS = new Set(['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToe', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToe'].map(b => at[b]))
const BEND = Object.entries({Hips: .20, Spine: .48, Spine1: .78, Spine2: 1.02, Neck: .96, Head: .62, Shoulder: .94, Arm: .56, ForeArm: .56, Hand: .56, UpLeg: -.52, Leg: .42}).flatMap(([b, a]) => (at[b] === undefined ? ['Left' + b, 'Right' + b] : [b]).map(n => [at[n], a]))
export const hipsOf = k => new Int16Array(buf, O + meta.clips[k].hips, meta.clips[k].frames * 3)
export {at, meta}
