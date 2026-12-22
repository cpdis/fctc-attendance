// Where branches hang over the trail and where posts, rails and logs stand beside it, and how somebody running gets past each one: a step
// to the side if there is room, a duck if not.
import * as THREE from 'three'
import {clamp, floor, lerp, offDeck, trail} from './world.js'

const STEP = .5, SIDE = .05, WIDE = 1.15, COLS = Math.round(WIDE * 2 / SIDE) + 1
const HEAD = .15, BODY = .27, SHOULDER = .34, ROOM = .07, DEEPEST = .34 // half widths, the gap left over, and the lowest anybody goes
const across = j => j * SIDE - WIDE

export class Branches {
  /** limbs: lists of [x, y, z, radius] along each limb, in world metres. `built` holds the meshes of whatever people put up. */
  constructor(limbs, built) {
    // Everything solid within reach of a runner, sorted into the rows of a grid laid along the trail.
    this.count = Math.ceil(trail.length / STEP) + 1; this.rows = Array.from({length: this.count}, () => []); const cells = this.cells = new Map(), key = (x, z) => Math.floor(x / 4) * 4096 + Math.floor(z / 4)
    for (let s = 0; s <= trail.length; s += 1) { const [x, z] = trail.at(s); for (const a of [-4, 0, 4]) for (const b of [-4, 0, 4]) { const k = key(x + a, z + b); if (!cells.has(k)) cells.set(k, []); if (!cells.get(k).includes(s)) cells.get(k).push(s) } }
    const add = (x, y, z, r, low) => {
      const near = cells.get(key(x, z)); if (!near) return
      let s = near[0], d = 1e9; for (const c of near) { const [p, q] = trail.at(c), e = (p - x) ** 2 + (q - z) ** 2; if (e < d) d = e, s = c } if (d > 4) return
      const [px, pz] = trail.at(s), h = trail.heading(s), along = (x - px) * Math.sin(h) - (z - pz) * Math.cos(h), u = (x - px) * Math.cos(h) + (z - pz) * Math.sin(h); y -= floor(x, z)
      if (Math.abs(along) > .8 || Math.abs(u) > WIDE + .6 || y - r > 2.05 || y < low) return
      const row = Math.round((s + along) / STEP); if (this.rows[row]) this.rows[row].push([u, y - r, r])
    }
    const line = (a, b, r, s, low, step) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step)); for (let k = 0; k < n; k++) { const t = k / n; add(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(r, s, t), low) } }
    for (const l of limbs) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; if (cells.has(key(a[0], a[2])) || cells.has(key(b[0], b[2]))) line(a, b, a[3], b[3], -.1, .07) }
    // Posts, rails, walls and parked cars: the edges of their triangles. What moves has a place of its own and is left out, and so is
    // anything instanced, which is what grows.
    const still = new THREE.Matrix4(), done = new Set(), spot = p => Math.round(p[0] * 8) * 73856093 ^ Math.round(p[1] * 8) * 19349663 ^ Math.round(p[2] * 8) * 83492791
    built?.updateMatrixWorld(true); built?.traverse(o => {
      const P = o.geometry?.attributes.position, I = o.geometry?.index?.array; if (!o.isMesh || !P || !I || o.isInstancedMesh || o.geometry.isInstancedBufferGeometry || o.userData.soft || !o.matrixWorld.equals(still)) return
      const A = P.array, w = P.itemSize, at = i => [A[i * w], A[i * w + 1], A[i * w + 2]], close = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) if (cells.has(key(A[i * w], A[i * w + 2]))) close[i] = 1
      for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const m = I[i + k], n = I[i + (k + 1) % 3]; if (!close[m] && !close[n]) continue; const a = at(m), b = at(n), e = spot(a) + spot(b); if (done.has(e)) continue; done.add(e); line(a, b, .02, .02, .16, .15) }
    })
  }
  /** How far somebody of this height must come down to pass at `u`. Infinity means there is no way under. */
  drop(row, u, tall) {
    let most = 0; for (const [v, y, r] of this.rows[row] ?? []) { const d = Math.abs(v - u) - r - ROOM; const need = d < (y < 1.45 ? BODY : HEAD) ? tall + ROOM - y : d < SHOULDER ? tall * .835 + ROOM - y : 0; if (need > most) most = need }
    return most > DEEPEST ? Infinity : most
  }
  /** The easiest line past everything for somebody who likes to run `lane` metres right of the middle. */
  line(lane, tall) {
    const ROWS = this.count, cost = Array.from({length: ROWS}, () => new Float64Array(COLS).fill(1e12)), from = Array.from({length: ROWS}, () => new Int16Array(COLS)), need = []
    for (let i = 0; i < ROWS; i++) {
      const [x, z] = trail.at(i * STEP), h = trail.heading(i * STEP), off = Float32Array.from({length: COLS}, (_, j) => offDeck(x + Math.cos(h) * across(j), z + Math.sin(h) * across(j), .42)); need.push(Float32Array.from({length: COLS}, (_, j) => this.drop(i, across(j), tall)))
      for (let j = 0; j < COLS; j++) {
        const u = across(j), here = (u - lane) ** 2 * .6 + (need[i][j] === Infinity ? 400 : need[i][j] * 9 + (need[i][j] > 0 ? .5 : 0)) + (off[j] ? 300 + off[j] * 200 : 0)
        if (!i) { cost[i][j] = here; continue }
        for (let k = -3; k <= 3; k++) { const p = cost[i - 1][j + k]; if (p === undefined) continue; const c = p + here + k * k * .09; if (c < cost[i][j]) cost[i][j] = c, from[i][j] = j + k }
      }
    }
    const u = new Float32Array(ROWS), d = new Float32Array(ROWS); let j = 0; for (let k = 1; k < COLS; k++) if (cost[ROWS - 1][k] < cost[ROWS - 1][j]) j = k
    for (let i = ROWS - 1; i >= 0; i--) { u[i] = across(j); const n = need[i][j]; d[i] = n === Infinity ? DEEPEST : n; j = from[i][j] }
    // A duck starts early and ends late, and both are eased, so nothing about it is sudden.
    const ease = (a, w) => a.map((_, i) => { let s = 0, t = 0; for (let k = -w; k <= w; k++) { const v = a[clamp(i + k, 0, ROWS - 1)], g = 1 + Math.cos(k / (w + 1) * Math.PI); s += v * g; t += g } return s / t })
    const hold = d.map((_, i) => Math.max(...[-2, -1, 0, 1, 2].map(k => d[clamp(i + k, 0, ROWS - 1)]))), U = ease(u, 2), D = ease(hold, 2), read = a => s => { const t = clamp(s / STEP, 0, ROWS - 1.001), i = t | 0; return lerp(a[i], a[i + 1], t - i) }
    return {side: read(U), drop: read(D)}
  }
}
