// Rabbit ears, for the bunch of whoever has found all twelve eggs: a band over the hair and two ears on it, cut for each head.
import * as THREE from 'three'
import {Solid, solidMaterial} from './solid.js'
import {at, geometry} from './people.js'

export const ears = {on: false}
const FUR = [.66, .62, .57], PINK = [.62, .25, .28], BAND = [.05, .045, .05], ROUND = 15, SPAN = 1.42 // how far the band comes down on either side
const made = new Map()
/** How far head and hair reach from the middle of the skull, looked for in a slice from ear to ear. */
function cut(rig, body, head) {
  const key = body + ' ' + head; if (made.has(key)) return made.get(key)
  const g = geometry(body, head), P = g.attributes.position.array, B = g.attributes.bone.array, W = g.attributes.weight.array, skull = rig.rest[at.Head], mid = skull.clone().add(new THREE.Vector3(0, .075, .012)), far = new Float32Array(ROUND).fill(.085)
  for (let i = 0; i < W.length / 4; i++) { if (B[i * 4] !== at.Head || W[i * 4] < 200) continue; const x = P[i * 3] / 1e4 - mid.x, y = P[i * 3 + 1] / 1e4 - mid.y, z = P[i * 3 + 2] / 1e4 - mid.z; if (Math.abs(z) > .028) continue; const a = Math.atan2(x, y), k = Math.round((a / SPAN + 1) / 2 * (ROUND - 1)); if (Math.abs(a) < SPAN + .1 && k >= 0 && k < ROUND) far[k] = Math.max(far[k], Math.min(.17, Math.hypot(x, y))) }
  for (let n = 0; n < 2; n++) { const was = far.slice(); for (let k = 0; k < ROUND; k++) far[k] = Math.max(was[k] - .004, (was[Math.max(0, k - 1)] + 2 * was[k] + was[Math.min(ROUND - 1, k + 1)]) / 4) }
  const S = new Solid(), on = (a, up = 0) => { const q = (a / SPAN + 1) / 2 * (ROUND - 1), k = Math.min(ROUND - 2, Math.floor(q)), r = far[k] + (far[k + 1] - far[k]) * (q - k) + up; return [mid.x + Math.sin(a) * r, mid.y + Math.cos(a) * r, mid.z] }
  S.loft(Array.from({length: 25}, (_, i) => [...on((i / 12 - 1) * SPAN, .002), .0035, .008]), 6, BAND, {side: [0, 0, 1]})
  // One stands up. The other has given up halfway.
  for (const s of [-1, 1]) {
    const root = on(s * .40), lean = .20 * s, bent = s < 0 ? 0 : 1, along = Array.from({length: 11}, (_, i) => { const t = i / 10, over = bent * Math.max(0, t - .55) * 3.4; return [root[0] + Math.sin(lean) * t * .185 + s * Math.sin(over) * .035, root[1] - .006 + Math.cos(lean) * (Math.min(t, bent ? .62 : 1) * .185 - bent * Math.max(0, t - .68) * .15), root[2] - .012 * t + bent * Math.max(0, t - .55) * .10] }), wide = t => .012 + .021 * Math.sin(Math.min(1, t * 1.12) * Math.PI) ** .7
    S.loft(along.map((p, i) => [...p, i === 10 ? .003 : wide(i / 10), i === 10 ? .002 : .0075]), 12, FUR); S.loft(along.slice(1, 10).map((p, i) => [p[0], p[1], p[2] + .0045, wide((i + 1) / 10) * .62, .0045]), 10, PINK)
  }
  const o = {shape: S.geometry(), mid}; made.set(key, o); return o
}
let fur = null, last = 0; const turn = new THREE.Matrix4(), to = new THREE.Matrix4()
export class Ears {
  /** One pair at a time, so that nobody sees them being cut. */
  static next(...of) { const now = performance.now(); if (now - last < 60) return null; last = now; return new Ears(...of) }
  constructor(rig, body, head, parent) { const {shape, mid} = cut(rig, body, head); this.rig = rig; this.mid = mid; this.nod = 0; this.mesh = new THREE.Mesh(shape, fur ??= solidMaterial(.1)); this.mesh.name = 'ears'; this.mesh.matrixAutoUpdate = this.mesh.frustumCulled = false; parent.add(this.mesh) }
  set visible(on) { this.mesh.visible = on }
  /** On the head, with a little give at every step. */
  sit(phase, v) { const {x, y, z} = this.mid, a = Math.min(1, v / 3) * .055 * Math.cos(phase * Math.PI * 4); to.makeTranslation(x, y, z).multiply(turn.makeRotationX(a)).multiply(turn.makeTranslation(-x, -y, -z)); this.mesh.matrix.multiplyMatrices(this.rig.mats[at.Head], to); this.mesh.matrixWorldNeedsUpdate = true }
}
