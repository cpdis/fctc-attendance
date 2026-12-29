// The bodies: skinned meshes from tools/people.py, posed from a captured walk and run.
import * as THREE from 'three'
import {unzlibSync} from 'fflate'
import bin from '../data/people.bin'
import few from '../data/fewer.bin'
import {clamp, lerp, smooth} from './world.js'

const headLength = new DataView(bin.buffer, bin.byteOffset).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(bin.subarray(4, 4 + headLength)))
/** Unfolds the file. Every array is kept as differences, part by part, because that packs to less than half the size (`put` in tools/people.py). */
const buf = (() => {
  const z = unzlibSync(bin.subarray(4 + headLength)), out = new ArrayBuffer(meta.size); let i = 0
  for (const [at, type, n, k, c, step, mode] of meta.blobs) {
    const A = new [Int8Array, Uint8Array, Int16Array, Uint16Array][type](out, at, n * k * c), all = n * k, wide = A.BYTES_PER_ELEMENT
    for (let x = 0; x < c; x++, i += all * wide) for (let r = 0, s = i; r < k; r++) for (let j = 0; j < n; j++, s++) A[(j * k + r) * c + x] = wide === 2 ? z[s] | z[s + all] << 8 : z[s]
    if (mode === 1) { const row = k * c; for (let e = c; e < A.length; e++) if (k === 1 || e % row >= c) A[e] += A[e - c] }
    if (mode === 2) { let newest = 0; for (let e = 0; e < A.length; e++) { const back = A[e]; A[e] = newest - back; if (!back) newest++ } }
    if (step > 1) for (let e = 0; e < A.length; e++) A[e] *= step
  }
  return out
})()
/** For each body and head the corners that are enough from a few metres off, from tools/thin.mjs. */
const fewer = (() => { const n = new DataView(few.buffer, few.byteOffset).getUint32(0, true), sizes = JSON.parse(new TextDecoder().decode(few.subarray(4, 4 + n))), z = unzlibSync(few.subarray(4 + n)), all = new Uint16Array(z.length / 2), out = {}; for (let i = 0, v = 0; i < all.length; i++) all[i] = v = v + (z[i] | z[i + all.length] << 8) & 65535; let o = 0; for (const k in sizes) out[k] = all.subarray(o, o += sizes[k]); return out })()
export const BONES = meta.bones, NB = BONES.length + 1 // the last one is a ponytail
const at = Object.fromEntries(BONES.map((b, i) => [b, i])), Q = () => new THREE.Quaternion(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const PARENT = {LeftUpLeg: 'Hips', LeftLeg: 'LeftUpLeg', LeftFoot: 'LeftLeg', LeftToe: 'LeftFoot', RightUpLeg: 'Hips', RightLeg: 'RightUpLeg', RightFoot: 'RightLeg', RightToe: 'RightFoot', Spine: 'Hips', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck', LeftShoulder: 'Spine2', LeftArm: 'LeftShoulder', LeftForeArm: 'LeftArm', LeftHand: 'LeftForeArm', RightShoulder: 'Spine2', RightArm: 'RightShoulder', RightForeArm: 'RightArm', RightHand: 'RightForeArm'}
const ORDER = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToe', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToe'].map(b => at[b])
const parent = BONES.map(b => at[PARENT[b]] ?? -1)
const NEXT = {LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightArm: 'RightForeArm', RightForeArm: 'RightHand'}

/** Where a body has its head, and its left wrist with the way from there to the elbow. */
export const marks = name => { const j = meta.people[name].joints, h = V(...j[at.LeftHand]), s = j[at.LeftArm]; return {arm: new THREE.Vector2(s[0], s[1]), head: V(...j[at.Head]), wrist: h, along: V(...j[at.LeftForeArm]).sub(h).normalize()} }
const FIELDS = {position: [Int16Array, 3], normal: [Int8Array, 4, true], uv: [Uint16Array, 2, true], bone: [Uint8Array, 4], weight: [Uint8Array, 4, true], tone: [Uint8Array, 2], open: [Int8Array, 4, true], blink: [Int8Array, 4, true], grin: [Int8Array, 4, true], jaw: [Int8Array, 4, true], way: [Int8Array, 4, true]}
/** Hair is stored as lines with a width. Here each line becomes a ribbon that faces out from the head. */
function ribbons(S, tie) {
  const {count: n, rows: k, mat} = S, P = new Int16Array(buf, S.position, n * k * 3), M = new Int8Array(buf, S.normal, n * k * 4), W = new Int8Array(buf, S.open, n * k * 4), A = new Uint8Array(buf, S.ao, n * k), C = new Uint8Array(buf, S.card, n * 5), v = n * k * 2, out = {verts: v, index: new Uint32Array(n * (k - 1) * 6)}
  for (const [f, [T, size]] of Object.entries(FIELDS)) out[f] = new T(v * size)
  const p = V(), t = V(), m = V(), s = V(), put = (a, o, q, w = 0) => { a[o] = Math.round(q.x * 127); a[o + 1] = Math.round(q.y * 127); a[o + 2] = Math.round(q.z * 127); a[o + 3] = w }
  for (let c = 0; c < n; c++) {
    const [half, column, roll, tone, tail] = C.subarray(c * 5, c * 5 + 5), at3 = r => { const i = (c * k + Math.min(k - 1, Math.max(0, r))) * 3; return V(P[i], P[i + 1], P[i + 2]) }
    for (let r = 0; r < k; r++) {
      const i = c * k + r, f = r / (k - 1); p.copy(at3(r)); t.copy(at3(r + 1)).sub(at3(r - 1)).normalize(); m.set(M[i * 4], M[i * 4 + 1], M[i * 4 + 2]).normalize(); s.crossVectors(t, m).normalize().applyAxisAngle(t, (roll - 128) / 60)
      for (const side of [0, 1]) {
        const o = (i * 2 + side), w = (side ? 1 : -1) * half * (1 - .25 * f * f); out.position.set([p.x + s.x * w, p.y + s.y * w, p.z + s.z * w], o * 3); put(out.normal, o * 4, m); put(out.way, o * 4, t, tone >> 1); out.open.set(W.subarray(i * 4, i * 4 + 4), o * 4)
        out.uv.set([(column + (side ? .97 : .03)) / 8 * 65535, (.01 + .98 * f) * 65535], o * 2); out.tone.set([mat, A[i]], o * 2)
        const hang = tail && tie ? Math.round(255 * smooth(-.01, .10, tie[1] - p.y / 1e4)) : 0; out.bone.set([at.Head, NB - 1, 0, 0], o * 4); out.weight.set([255 - hang, hang, 0, 0], o * 4)
      }
      if (r < k - 1) { const a = i * 2, q = (c * (k - 1) + r) * 6; out.index.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], q) }
    }
  }
  return out
}
const made = new Map()
/** A body with a head on it. Hair comes last, in no order, so that part of it can be left out from afar; whiskers after that. */
export function geometry(body, head) {
  const key = body + ' ' + head; if (made.has(key)) return made.get(key)
  const B = meta.people[body], H = meta.heads[head], read = m => { const o = {verts: m.verts, index: new Uint16Array(buf, m.indices, m.index)}; for (const [f, [T, size]] of Object.entries(FIELDS)) { const a = f in LOOK0 ? m[f]?.[0] : m[f]; o[f] = a === undefined ? new T(m.verts * size) : new T(buf, a, m.verts * size) } return o }
  const set = [read(B), read(H), ...H.strips.map(s => ribbons(s, H.tie))], shift = (meta.people[H.body].joints[at.Head][1] - B.joints[at.Head][1]) * 1e4, n = set.reduce((s, q) => s + q.verts, 0), g = new THREE.BufferGeometry()
  for (const [f, [T, size, norm]] of Object.entries(FIELDS)) { const a = new T(n * size); let o = 0; for (const q of set) { a.set(q[f], o); o += q[f].length } g.setAttribute(f, new THREE.BufferAttribute(a, size, norm)) }
  if (shift) { const P = g.attributes.position.array; for (let i = B.verts; i < n; i++) P[i * 3 + 1] -= shift }
  // The list of corners holds the figure twice: whole, with its hair and then its whiskers, and as it is from a few metres off, where every lock has half the bends.
  const curls = H.strips[0], K = curls.rows, bends = Array.from({length: K}, (_, r) => r).filter(r => r % 2 === 0 || r === K - 1), lock = (bends.length - 1) * 6, thin = new Uint32Array(curls.count * lock); for (let c = 0, o = 0; c < curls.count; c++) for (let k = 1; k < bends.length; k++) { const a = (c * K + bends[k - 1]) * 2, b = (c * K + bends[k]) * 2; for (const v of [a, a + 1, b, b, a + 1, b + 1]) thin[o++] = v }
  const lists = [...set.map(q => q.index), fewer[body], fewer[head], thin], from = set.map((_, i) => set.slice(0, i).reduce((s, q) => s + q.verts, 0)); from.push(0, set[0].verts, from[2])
  const I = new (n > 65535 ? Uint32Array : Uint16Array)(lists.reduce((s, q) => s + q.length, 0)), ends = []; let o = 0; lists.forEach((q, k) => { for (let i = 0; i < q.length; i++) I[o + i] = q[i] + from[k]; o += q.length; ends.push(o) }); const last = set.length - 1
  g.setIndex(new THREE.BufferAttribute(I, 1)); const P = g.attributes.position.array, T = g.attributes.tone.array, hem = k => { let y = 1e9; for (let i = 0; i < set[0].verts; i++) if (T[i * 2] === k) y = Math.min(y, P[i * 3 + 1]); return y / 1e4 }; g.userData = {hem: [hem(1), hem(3)], body: ends[0], solid: ends[1], hair: ends[2], all: ends[last], card: (K - 1) * 6, few: {from: ends[last], solid: ends[last + 2] - ends[last], locks: curls.count, lock}}; made.set(key, g); return g
}
export const SHEET = meta.sheet
const LOOK0 = {blink: 1, grin: 1, jaw: 1, way: 1}
/** Where on the shared picture each kind of surface finds its paint, and how far the lids, the mouth and the jaw can go. */
export const paint = head => { const H = meta.heads[head], S = meta.sheet, skin = S['skin ' + H.skin], kit = S.kit, hair = S.strands; return {tile: [skin, kit, kit, kit, S.shoes, hair, skin, S['face ' + head], [0, 0, 1, 1], S[H.her ? 'lash her' : 'lash him'], S['brow ' + H.brow], skin, S.teeth, hair].map(r => new THREE.Vector4(...r)), steps: new THREE.Vector3(H.blink[1], H.grin[1], H.jaw[1])} }

// How somebody runs, in degrees unless noted. The captured runner is stiff through the trunk, plants the feet wide and carries
// the arms out to the side, so these set the trunk, the arms and the width of the track. The timing of every part stays as captured.
export const STYLE = {lean: 7, tilt: 7, hips: 6, chest: 14, dip: 4, gaze: 3, elbow: 0, arms: 1.12, tuck: 7, cross: 18, track: .03}
const TRUNK = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'], RAD = Math.PI / 180
const SWAP = BONES.map(b => at[b.replace(/^Left|^Right/, s => s === 'Left' ? 'Right' : 'Left')])
/** One figure's skeleton. Rotations are whole-body turns from the resting pose, so they can be mixed freely. */
export class Rig {
  constructor(name, style = {}, head = null) {
    this.style = {...STYLE, ...style}; const p = meta.people[name]; this.height = p.height; this.rest = p.joints.map(j => V(...j)); this.leg = this.rest[at.LeftUpLeg].y - this.rest[at.LeftFoot].y
    this.dir = BONES.map(b => { const to = NEXT[b] ? this.rest[at[NEXT[b]]] : p.tips[b] ? V(...p.tips[b]) : null; return to ? to.clone().sub(this.rest[at[b]]).normalize() : null })
    this.tip = {LeftToe: V(...p.tips.LeftToe), RightToe: V(...p.tips.RightToe)}
    this.clips = Object.fromEntries(Object.entries(meta.clips).map(([k, c]) => [k, this.fit(c, k)]))
    this.mats = Array.from({length: NB}, () => new THREE.Matrix4()); const tie = meta.heads[head]?.tie; this.tail = tie && V(...tie); this.idle = this.stand()
    // How far the top of the head comes down for each step of a crouch, averaged over a stride.
    const top = bend => { let t = 0; for (let i = 0; i < 8; i++) { this.pose({t: i / 8, run: 1, walk: 0, time: 0, bend}); t += this.top() / 8 } return t }, tall = this.tall = top(0); this.bends = Array.from({length: 9}, (_, i) => tall - top(i / 8))
  }
  fit(c, k) {
    const rot = new Int16Array(buf, c.rot, c.frames * 20 * 4), n = c.frames - 1, hips = Array.from(new Int16Array(buf, c.hips, c.frames * 3), v => v / 1e4); let frames = Array.from({length: n}, () => BONES.map(Q))
    const fix = BONES.map((b, i) => { const q = Q(), d = c.dir[b], bias = c.bias[b]; if (d && this.dir[i]) q.setFromUnitVectors(this.dir[i], V(...d).normalize()); if (bias) q.premultiply(Q().set(...bias).normalize()); return q })
    for (let f = 0; f < n; f++) for (let i = 0; i < 20; i++) { const k = (f * 20 + i) * 4; frames[f][i].set(rot[k], rot[k + 1], rot[k + 2], rot[k + 3]).normalize().multiply(fix[i]) }
    frames = this.even(frames, hips, n); this.loosen(frames, k === 'run' ? 1 : .45)
    for (const f of frames) { f[at.LeftToe].copy(f[at.LeftFoot]); f[at.RightToe].copy(f[at.RightFoot]) }
    const mean = BONES.map((_, i) => { const s = [0, 0, 0, 0], o = frames[0][i]; for (const f of frames) { const q = f[i], k = q.dot(o) < 0 ? -1 : 1; s[0] += q.x * k; s[1] += q.y * k; s[2] += q.z * k; s[3] += q.w * k } return Q().set(...s).normalize() })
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
  pose({t, run, walk, reach = 1, time, look = 0, lean = 0, bend = 0, tip = 0, lope = 0, ahead = true}) {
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
    // On the moon the arms float up and out while the ground falls away, and the legs reach further.
    if (lope) { const by = (b, axis, a) => { tmp.setFromAxisAngle(axis, a * lope); q[at[b]].premultiply(tmp) }
      for (const [s, m] of [['Left', 1], ['Right', -1]]) {
        const lead = (s === 'Left') === ahead, arm = lead ? .35 : -.45 // the arm on the other side goes forward with the leg
        by(s + 'UpLeg', X, lead ? -.62 : .30); by(s + 'Leg', X, lead ? .02 : .50); by(s + 'Foot', X, lead ? -.10 : .45)
        for (const [b, out, on] of [['Arm', .80, arm], ['ForeArm', .95, arm + .35], ['Hand', .95, arm + .35]]) { by(s + b, X, on); by(s + b, Z, m * out) }
      } }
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
      const A = at[s + 'Arm'], F = at[s + 'ForeArm'], H = at[s + 'Hand'], from = this.pos[A], a = this.rest[A].distanceTo(this.rest[F]), b = this.rest[F].distanceTo(this.rest[H]), d = V(m * apart, this.height * .70, .30).applyQuaternion(this.flat(this.q[at.Hips])).sub(from)
      const [up, fore] = elbow(d, a, b, V(m * .5, -1, -.35).applyQuaternion(this.flat(this.q[at.Hips])), .99)
      this.q[A].slerp(Q().setFromUnitVectors(this.dir[A], up), k); tmp1.setFromUnitVectors(this.dir[F], fore); this.q[F].slerp(tmp1, k); this.q[H].slerp(tmp1, k)
    }
  }
  /** The left wrist up in front of the chest and the eyes down to the watch on it, `k` of the way. */
  check(k) {
    this.place(); const {q, pos, rest} = this, A = at.LeftArm, F = at.LeftForeArm, H = at.LeftHand, turn = this.flat(q[at.Hips]).clone(), hand = V(-.02, this.height * .715, .27).applyQuaternion(turn), a = rest[A].distanceTo(rest[F]), b = rest[F].distanceTo(rest[H])
    const [up, fore] = elbow(hand.clone().sub(pos[A]), a, b, V(1, -.55, .15).applyQuaternion(turn), .99); q[A].slerp(Q().setFromUnitVectors(this.dir[A], up), k)
    tmp1.setFromUnitVectors(this.dir[F], fore).premultiply(Q().setFromAxisAngle(fore, -1.1)); q[F].slerp(tmp1, k); q[H].slerp(tmp1, k)
    v.copy(hand).sub(pos[at.Head]); const down = Math.atan2(-v.y, Math.hypot(v.x, v.z)); tmp1.setFromEuler(E0.set(down * .30, 0, 0, 'YXZ')).premultiply(turn); q[at.Neck].slerp(tmp1, k * .8); tmp1.setFromEuler(E0.set(down * .72, Math.atan2(v.x, v.z) * .6, 0, 'YXZ')).premultiply(turn); q[at.Head].slerp(tmp1, k)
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
/** The ways an upper arm of a metres and a forearm of b point when the wrist reaches from the shoulder over `d`. The elbow points along `out`, and the arm is stretched to `most` of its length at most. */
export function elbow(d, a, b, out, most) {
  const l = clamp(d.length(), .12, (a + b) * most), c = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1); d.normalize(); out.addScaledVector(d, -out.dot(d)).normalize()
  const up = d.clone().multiplyScalar(c).addScaledVector(out, Math.sqrt(1 - c * c)); return [up, d.multiplyScalar(l).addScaledVector(up, -a).normalize()]
}
const UPPER = ORDER.slice(1, 14), LEGS = new Set([ORDER[0], ...ORDER.slice(14)]) // from the spine to the hands, and the hips with all below
const BEND = Object.entries({Hips: .20, Spine: .48, Spine1: .78, Spine2: 1.02, Neck: .96, Head: .62, Shoulder: .94, Arm: .56, ForeArm: .56, Hand: .56, UpLeg: -.52, Leg: .42}).flatMap(([b, a]) => (at[b] === undefined ? ['Left' + b, 'Right' + b] : [b]).map(n => [at[n], a]))
export {at, meta}
/** Whether somebody's words are on the screen right now. */
export const voice = {on: false}
const HERE = V(), WAY = V(), BACK = Q()
/** What a face does: it blinks, its eyes find whoever is near, it smiles, it breathes hard on the run, and its mouth moves when it talks. */
export class Face {
  constructor(seed = 0) { this.seed = seed; this.t = Math.abs(seed * 7.7) % 3; this.shut = 1; this.x = this.y = this.smile = this.gape = 0; this.dart = [0, 0]; this.hop = 0 }
  /** `eye` is what they look at. `glad` is how much they smile, `puff` how hard they breathe in time with `beat`, and `talk` is 1 while they speak. */
  show(mesh, rig, dt, eye, {glad = 0, puff = 0, beat = 0, talk = 0} = {}) {
    const u = mesh.material.uniforms, ease = q => 1 - Math.exp(-dt * q), R = () => { this.seed = (this.seed * 16.31 + 1.37) % 97.1; return Math.abs(this.seed % 1) }
    this.t -= dt; this.shut += dt / .17; if (this.t < 0) { this.shut = 0; this.t = R() < .18 ? .28 : 1.8 + R() * 4.2 }
    if ((this.hop -= dt) < 0) { this.hop = .5 + R() * 2.2; this.dart = [(R() - .5) * .10, (R() - .5) * .06] }
    // Which way the eyes have to turn in a head that is already turned.
    let x = 0, y = 0; if (eye) { const m = rig.mats[at.Head]; HERE.copy(rig.rest[at.Head]).add(v3.set(0, .035, .07)).applyMatrix4(m); WAY.copy(eye).sub(HERE).normalize(); BACK.setFromRotationMatrix(m).invert(); WAY.applyQuaternion(BACK); if (WAY.z > .35) { x = clamp(WAY.x, -.46, .46); y = clamp(WAY.y, -.30, .26) } }
    this.x = lerp(this.x, x + this.dart[0], ease(16)); this.y = lerp(this.y, y + this.dart[1], ease(16)); this.smile = lerp(this.smile, glad, ease(2.5)); const say = talk ? Math.max(0, Math.sin(this.t * 17) * .5 + Math.sin(this.t * 29 + 1) * .4 + .22) * (.55 + .45 * Math.sin(this.t * 4.1)) : 0; this.gape = lerp(this.gape, Math.max(say * .75, puff * (.20 + .14 * Math.sin(beat * Math.PI * 2 / 1.5))), ease(talk ? 26 : 9))
    const lids = this.shut < 1 ? Math.sin(Math.min(1, this.shut) * Math.PI) ** .7 : 0; u.mood.value.set(Math.max(lids, clamp(-this.y * .5, 0, .2)), this.smile, this.gape); u.gaze.value.set(this.x, this.y)
  }
}
