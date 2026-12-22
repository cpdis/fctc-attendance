// The bodies: skinned meshes from tools/people.py, posed from a captured walk and run.
import * as THREE from 'three'
import bin from '../data/people.bin'
import {clamp, lerp, smooth} from './world.js'

const buf = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), headLength = new DataView(buf).getUint32(0, true)
const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, headLength))), O = 4 + headLength
export const BONES = meta.bones, NB = BONES.length
const at = Object.fromEntries(BONES.map((b, i) => [b, i])), Q = () => new THREE.Quaternion(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const PARENT = {LeftUpLeg: 'Hips', LeftLeg: 'LeftUpLeg', LeftFoot: 'LeftLeg', LeftToe: 'LeftFoot', RightUpLeg: 'Hips', RightLeg: 'RightUpLeg', RightFoot: 'RightLeg', RightToe: 'RightFoot', Spine: 'Hips', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck', LeftShoulder: 'Spine2', LeftArm: 'LeftShoulder', LeftForeArm: 'LeftArm', LeftHand: 'LeftForeArm', RightShoulder: 'Spine2', RightArm: 'RightShoulder', RightForeArm: 'RightArm', RightHand: 'RightForeArm'}
const ORDER = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToe', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToe'].map(b => at[b])
const parent = BONES.map(b => at[PARENT[b]] ?? -1)
const NEXT = {LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightArm: 'RightForeArm', RightForeArm: 'RightHand'}

export function geometry(name) {
  const p = meta.people[name], n = p.verts, g = new THREE.BufferGeometry(), a = (k, T, size, norm) => g.setAttribute(k[0], new THREE.BufferAttribute(new T(buf, O + p[k[1]], n * size), size, norm))
  a(['position', 'position'], Int16Array, 3); a(['normal', 'normal'], Int8Array, 4, true); a(['uv', 'uv'], Uint16Array, 2, true); a(['bone', 'bone'], Uint8Array, 4); a(['weight', 'weight'], Uint8Array, 4, true); a(['tone', 'tone'], Uint8Array, 2)
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, O + p.indices, p.index), 1)); return g
}
/** One figure's skeleton. Rotations are whole-body turns from the resting pose, so they can be mixed freely. */
export class Rig {
  constructor(name) {
    const p = meta.people[name]; this.height = p.height; this.rest = p.joints.map(j => V(...j)); this.leg = this.rest[at.LeftUpLeg].y - this.rest[at.LeftFoot].y
    this.dir = BONES.map(b => { const to = NEXT[b] ? this.rest[at[NEXT[b]]] : p.tips[b] ? V(...p.tips[b]) : null; return to ? to.clone().sub(this.rest[at[b]]).normalize() : null })
    this.tip = {LeftToe: V(...p.tips.LeftToe), RightToe: V(...p.tips.RightToe)}
    this.clips = Object.fromEntries(Object.entries(meta.clips).map(([k, c]) => [k, this.fit(c)]))
    this.mats = BONES.map(() => new THREE.Matrix4()); this.idle = this.stand()
  }
  fit(c) {
    const rot = new Int16Array(buf, O + c.rot, c.frames * 20 * 4), n = c.frames - 1, frames = Array.from({length: n}, () => BONES.map(Q))
    const fix = BONES.map((b, i) => { const q = Q(), d = c.dir[b], bias = c.bias[b]; if (d && this.dir[i]) q.setFromUnitVectors(this.dir[i], V(...d).normalize()); if (bias) q.premultiply(Q().set(...bias).normalize()); return q })
    for (let f = 0; f < n; f++) for (let i = 0; i < 20; i++) { const k = (f * 20 + i) * 4; frames[f][i].set(rot[k], rot[k + 1], rot[k + 2], rot[k + 3]).normalize().multiply(fix[i]) }
    for (const f of frames) { f[at.LeftToe].copy(f[at.LeftFoot]); f[at.RightToe].copy(f[at.RightFoot]) }
    const mean = BONES.map((b, i) => { const s = [0, 0, 0, 0], o = frames[0][i]; for (const f of frames) { const q = f[i], k = q.dot(o) < 0 ? -1 : 1; s[0] += q.x * k; s[1] += q.y * k; s[2] += q.z * k; s[3] += q.w * k } return Q().set(...s).normalize() })
    const hips = Array.from(new Int16Array(buf, O + c.hips, c.frames * 3), v => v / 1e4), o = {frames, n, mean, hips, duration: c.duration, stride: c.travel[2] * c.duration * this.leg / .86, mid: 0, ground: 0}
    // Mid-stance on the left foot is the start of every stride, so walking and running keep step with each other.
    this.q ??= BONES.map(Q); this.pos ??= BONES.map(() => V()); const lift = [], ahead = []
    for (let f = 0; f < n; f++) { frames[f].forEach((q, i) => this.q[i].copy(q)); this.pos[0].copy(this.rest[0]); this.place(); const L = this.foot('Left'), R = this.foot('Right'); lift.push(Math.min(L, R) + this.rest[0].y * (hips[f * 3 + 1] - 1)); ahead.push([this.pos[at.LeftFoot].z - this.pos[0].z, L <= R]) }
    for (let f = 0; f < n; f++) if (ahead[f][1] && ahead[f][0] >= -.05 && ahead[(f + 1) % n][0] < -.05) o.mid = f / n
    o.ground = [...lift].sort((a, b) => a - b)[Math.round(n * .12)]; return o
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
  /** t is the place in the stride, 0 to 1; run and walk are weights, 0 to 1; reach shortens the stride. */
  pose({t, run, walk, reach = 1, time, look = 0, lean = 0}) {
    const {q, pos, rest, clips} = this, still = clamp(1 - run - walk), tmp = pose.a, out = pose.b; let total = 0
    for (let i = 0; i < NB; i++) q[i].copy(this.idle[i])
    const mix = (c, w) => {
      if (w <= .001) return; total += w; const x = ((t + c.mid) % 1 + 1) % 1 * c.n, a = Math.floor(x) % c.n, b = (a + 1) % c.n, f = x - Math.floor(x), k = w / (total + still)
      for (let i = 0; i < NB; i++) { tmp.copy(c.frames[a][i]).slerp(c.frames[b][i], f); if (reach < 1) out.copy(c.mean[i]).slerp(tmp, reach), tmp.copy(out); q[i].slerp(tmp, k) }
      const g = j => lerp(c.hips[a * 3 + j], c.hips[b * 3 + j], f); sway.x = lerp(sway.x, g(0) * reach, k); sway.z = lerp(sway.z, g(2) * reach, k); up = lerp(up, rest[0].y * (g(1) - 1) - c.ground, k)
    }
    let up = 0; const sway = v2.set(0, 0, 0); mix(clips.walk, walk); mix(clips.run, run)
    if (still > .01) { const s = Math.sin(time * 1.5), w = Math.sin(time * .37); tmp.setFromAxisAngle(X, s * .012 * still); for (const b of UPPER) q[b].premultiply(tmp); tmp.setFromAxisAngle(Z, w * .02 * still); for (const b of UPPER) q[b].premultiply(tmp) }
    if (lean) { tmp.setFromAxisAngle(X, lean); for (const b of UPPER) q[b].premultiply(tmp) }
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
  flat(q) { return pose.c.set(0, q.y, 0, q.w).normalize() }
  place() { const {q, pos, rest} = this; for (const i of ORDER) { const p = parent[i]; if (p >= 0) pos[i].copy(rest[i]).sub(rest[p]).applyQuaternion(q[p]).add(pos[p]) } }
  /** Writes the skin matrices for a body standing at `root`. */
  write(root) {
    this.place(); const {q, pos, rest, mats} = this
    for (let i = 0; i < NB; i++) { v.copy(rest[i]).applyQuaternion(q[i]).negate().add(pos[i]); v.x += this.sway.x; v.z += this.sway.z; v.y += this.up; mats[i].makeRotationFromQuaternion(q[i]).setPosition(v).premultiply(root) }
  }
}
const pose = {a: Q(), b: Q(), c: Q()}, v = V(), v2 = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1)
const UPPER = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'].map(b => at[b])
export const hipsOf = k => new Int16Array(buf, O + meta.clips[k].hips, meta.clips[k].frames * 3)
export {at, meta}
