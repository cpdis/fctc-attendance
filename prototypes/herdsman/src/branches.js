// Where branches hang over the trail, and how somebody running gets past each one: a step to the side if there is room, a duck if not.
import {clamp, floor, lerp, onDeck, trail} from './world.js'

const STEP = .5, SIDE = .05, WIDE = 1.15, COLS = Math.round(WIDE * 2 / SIDE) + 1
const HEAD = .15, SHOULDER = .34, ROOM = .07, DEEPEST = .34 // half widths, the gap left over, and the lowest anybody goes
const across = j => j * SIDE - WIDE

export class Branches {
  /** limbs: lists of [x, y, z, radius] along each limb, in world metres. */
  constructor(limbs) {
    // Everything solid within reach of a runner, sorted into the rows of a grid laid along the trail.
    this.count = Math.ceil(trail.length / STEP) + 1; this.rows = Array.from({length: this.count}, () => []); const cells = new Map(), key = (x, z) => Math.floor(x / 4) * 4096 + Math.floor(z / 4)
    for (let s = 0; s <= trail.length; s += 1) { const [x, z] = trail.at(s); for (const a of [-4, 0, 4]) for (const b of [-4, 0, 4]) { const k = key(x + a, z + b); if (!cells.has(k)) cells.set(k, []); if (!cells.get(k).includes(s)) cells.get(k).push(s) } }
    for (const l of limbs) for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i]; if (!cells.has(key(a[0], a[2])) && !cells.has(key(b[0], b[2]))) continue
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .07))
      for (let k = 0; k < n; k++) {
        const t = k / n, x = lerp(a[0], b[0], t), z = lerp(a[2], b[2], t), near = cells.get(key(x, z)); if (!near) continue
        let s = near[0], d = 1e9; for (const c of near) { const [p, q] = trail.at(c), e = (p - x) ** 2 + (q - z) ** 2; if (e < d) d = e, s = c } if (d > 4) continue
        const [px, pz] = trail.at(s), h = trail.heading(s), along = (x - px) * Math.sin(h) - (z - pz) * Math.cos(h), u = (x - px) * Math.cos(h) + (z - pz) * Math.sin(h), r = lerp(a[3], b[3], t), y = lerp(a[1], b[1], t) - floor(x, z)
        if (Math.abs(along) > .8 || Math.abs(u) > WIDE + .6 || y - r > 2.05 || y < -.1) continue
        const row = Math.round((s + along) / STEP); if (this.rows[row]) this.rows[row].push([u, y - r, r])
      }
    }
  }
  /** How far somebody of this height must come down to pass at `u`. Infinity means there is no way under. */
  drop(row, u, tall) {
    let most = 0; for (const [v, y, r] of this.rows[row] ?? []) { const d = Math.abs(v - u) - r - ROOM; const need = d < HEAD ? tall + ROOM - y : d < SHOULDER ? tall * .835 + ROOM - y : 0; if (need > most) most = need }
    return most > DEEPEST ? Infinity : most
  }
  /** The easiest line past everything for somebody who likes to run `lane` metres right of the middle. */
  line(lane, tall) {
    const ROWS = this.count, cost = Array.from({length: ROWS}, () => new Float64Array(COLS).fill(1e12)), from = Array.from({length: ROWS}, () => new Int16Array(COLS)), need = []
    for (let i = 0; i < ROWS; i++) {
      const [x, z] = trail.at(i * STEP), deck = onDeck(x, z, .15, 1), edge = deck && deck.width / 2 - .42; need.push(Float32Array.from({length: COLS}, (_, j) => this.drop(i, across(j), tall)))
      for (let j = 0; j < COLS; j++) {
        const u = across(j), here = (u - lane) ** 2 * .6 + (need[i][j] === Infinity ? 400 : need[i][j] * 9 + (need[i][j] > 0 ? .5 : 0)) + (deck && Math.abs(u) > edge ? 400 : 0)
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
