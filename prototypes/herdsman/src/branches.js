// Where branches hang over the trail and where posts, rails and logs stand beside it, and how somebody running gets past each one: a step
// to the side if there is room, a duck if not. The lap is long, so this is worked out piece by piece, a good way ahead of whoever comes along.
import * as THREE from 'three'
import {T, X0, Z0, COLS as WIDTH, ROWS as DEPTH, clamp, floor, lerp, offDeck, smooth, tile, tileOf, trail, wet} from './world.js'

const STEP = .5, SIDE = .05, WIDE = 1.15, COLS = Math.round(WIDE * 2 / SIDE) + 1
const HEAD = .15, BODY = .27, SHOULDER = .34, ROOM = .07, DEEPEST = .34 // half widths, the gap left over, and the lowest anybody goes
const CHUNK = 8, WOOD = 32, PIECE = 128, AHEAD = 48, MOST = 220, KEEP = 3 // rows taken at a time, rows whose branches are fetched at a time, rows settled at once, rows looked at beyond them, metres of way kept ready ahead, and rows before and after something in which they are clear of it already
const across = j => j * SIDE - WIDE, REACH = 5, CELL = 4, CW = WIDTH * T / CELL, CH = DEPTH * T / CELL
const now = () => performance.now()

export class Branches {
  /** `limbs(s0, s1)` gives lists of [x, y, z, radius] along each limb that is near a part of the trail, in world metres. */
  constructor(limbs) {
    this.limbs = limbs; const n = this.count = Math.ceil(trail.length / STEP); this.lines = []; this.talls = []; this.done = new Uint8Array(n); this.posts = new Map(); this.job = null; this.solids = []; this.kept = new Uint8Array(n * COLS) // for you: how many centimetres down each place across each row takes you, and 255 where there is no way under
    // Every row of the grid: where it is and which way is right.
    const g = this.grid = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const [x, z] = trail.at(i * STEP), h = trail.heading(i * STEP); g[i * 4] = x; g[i * 4 + 1] = z; g[i * 4 + 2] = Math.cos(h); g[i * 4 + 3] = Math.sin(h) }
    // Which row is nearest to each square of four metres beside the trail. Zero is nowhere near. Where the way out and the way home lie side by side, `twice` has the nearest row of the other one.
    const c = this.near = new Int32Array(CW * CH), d = new Float32Array(CW * CH).fill(1e9), more = this.twice = new Map(), apart = new Map(), other = (k, i, e) => { if (e < (apart.get(k) ?? 1e9)) { apart.set(k, e); more.set(k, i) } }; for (let i = 0; i < n; i += 2) { const a = (g[i * 4] - X0) / CELL, b = (g[i * 4 + 1] - Z0) / CELL; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const u = (a | 0) + p, v = (b | 0) + q, k = v * CW + u, e = (u + .5 - a) ** 2 + (v + .5 - b) ** 2; const pass = c[k] && i + 1 - c[k] > 60; if (e < d[k]) { if (pass) other(k, c[k], d[k]); d[k] = e; c[k] = i + 1 } else if (pass) other(k, i + 1, e) } }
  }
  wrap(i) { return (i % this.count + this.count) % this.count }
  /** The row a place belongs to and how far right of the trail it is, or nothing if nobody can touch it. */
  spot(x, z, again = false) {
    const q = ((z - Z0) / CELL | 0) * CW + ((x - X0) / CELL | 0), k = again ? this.twice.get(q) : this.near[q]; if (!k) return -1; const g = this.grid; let i = k - 1
    for (let t = 0; t < 4; t++) { const o = i * 4, along = (x - g[o]) * g[o + 3] - (z - g[o + 1]) * g[o + 2]; if (Math.abs(along) <= STEP * .55) break; i = this.wrap(i + Math.round(along / STEP)) }
    const o = i * 4, u = (x - g[o]) * g[o + 2] + (z - g[o + 1]) * g[o + 3]; this.u = u; return Math.abs(u) < WIDE + .6 && Math.abs((x - g[o]) * g[o + 3] - (z - g[o + 1]) * g[o + 2]) < .8 ? i : -1
  }
  /** Takes in what people put up: posts, rails, walls, parked cars. The edges of their triangles are kept, as points along the trail. What moves has a
   *  place of its own and is left out, and so is anything instanced, which is what grows. */
  learn(built) {
    const still = new THREE.Matrix4(), done = new Set(), dots = new Set(), key = p => Math.round(p[0] * 8) * 73856093 ^ Math.round(p[1] * 8) * 19349663 ^ Math.round(p[2] * 8) * 83492791, {near, posts} = this
    built.updateMatrixWorld(true); built.traverse(o => {
      const P = o.geometry?.attributes.position, I = o.geometry?.index?.array; if (!o.isMesh || !P || !I || o.isInstancedMesh || o.geometry.isInstancedBufferGeometry || o.geometry.attributes.bone || o.userData.soft || !o.matrixWorld.equals(still)) return
      const A = P.array, w = P.itemSize, n = P.count, close = new Uint8Array(n); let some = false; for (let i = 0, k = 0; i < n; i++, k += w) { const a = (A[k] - X0) / CELL, b = (A[k + 2] - Z0) / CELL; if (a > 0 && b > 0 && a < CW && b < CH && near[(b | 0) * CW + (a | 0)]) close[i] = some = 1 } if (!some) return
      const at = i => [A[i * w], A[i * w + 1], A[i * w + 2]]
      for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) {
        const m = I[i + k], q = I[i + (k + 1) % 3]; if (!close[m] && !close[q]) continue; const a = at(m), b = at(q), e = key(a) + key(b); if (done.has(e)) continue; done.add(e)
        const l = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .15)); if (l > 400) continue; for (const again of [false, true]) for (let t = 0; t < l; t++) { const f = t / l, i = this.spot(lerp(a[0], b[0], f), lerp(a[2], b[2], f), again); if (i >= 0) { let r = posts.get(i); if (!r) posts.set(i, r = []); const y = lerp(a[1], b[1], f), e = (i * 128 + Math.round((this.u + 2) * 30)) * 4096 + Math.round((y % 100 + 5) * 30); if (dots.has(e)) continue; dots.add(e); r.push(this.u, y, .03, .16) } }
      }
    })
  }
  /** One line past everything, for somebody who likes to run `lane` metres right of the middle and stands `tall`. It fills up as the pieces are done. */
  line(lane, tall) {
    let t = this.talls.findIndex(t => Math.abs(t - tall) < .012); if (t < 0) { t = this.talls.length; this.talls.push(tall) } const has = this.lines.find(l => l.lane === lane && l.t === t); if (has) return has
    const n = this.count, rows = PIECE + AHEAD + CHUNK, l = {lane, t, raw: new Float32Array(n).fill(lane), low: new Float32Array(n), U: new Float32Array(n).fill(lane), D: new Float32Array(n), from: new Int8Array(rows * COLS), cost: new Float64Array(COLS), next: new Float64Array(COLS)}
    const read = a => s => { let t = s / STEP % n; if (t < 0) t += n; const i = Math.min(t | 0, n - 1); return lerp(a[i], a[i + 1 < n ? i + 1 : 0], t - i) }; l.side = read(l.U); l.drop = read(l.D); this.lines.push(l); this.done.fill(0); this.job = null; return l
  }
  /** Puddles, as src/pools.js lays them. The first line asked for, yours, goes through every one of them. All the others go round where there is room. */
  puddles(list) {
    this.pools = new Map(); for (const p of list) for (let i = Math.floor((p.s - p.l) / STEP) - 4; i <= Math.ceil((p.s + p.l) / STEP) + 4; i++) this.pools.set(this.wrap(i), p); this.done.fill(0); this.job = null
  }
  /** How far you must come down at a place on or beside the trail, in metres: more than anybody can where there is no way under. The first line asked for is yours. */
  least(s, u) { return this.kept[this.wrap(Math.round(s / STEP)) * COLS + clamp(Math.round((u + WIDE) / SIDE), 0, COLS - 1)] / 100 }
  /** Whether the way round here is worked out. */
  ready(s) { return !!this.done[this.wrap(Math.round(s / STEP))] }
  /** Whether the ground is here, so that heights can be trusted. */
  known(i) { const o = i * 4; return !!tile(tileOf(this.grid[o], this.grid[o + 1])) }
  /** Goes on with the work for at most `most` milliseconds, from a little behind `s` to well ahead of it. */
  work(s, most = .4, ahead = MOST) {
    const end = now() + most
    do {
      if (!this.job) { // the first row ahead that is not done yet
        const first = Math.floor((s - 45) / STEP), last = Math.floor((s + ahead) / STEP); let i = first; while (i < last && this.done[this.wrap(i)]) i++; if (i >= last) return false; for (let k = 0; k <= PIECE + AHEAD; k += 44) if (!this.known(this.wrap(i + k))) return false // the ground there is still on its way
        const joins = this.done[this.wrap(i - 1)]; this.job = {from: i, row: 0, on: 0, rows: PIECE + AHEAD, bad: this.bads ??= [], joins, need: this.need ??= this.talls.map(() => []), walk: null}; if (this.need.length < this.talls.length) this.need = this.talls.map(() => []), this.job.need = this.need
        for (const l of this.lines) { if (joins) { l.cost.fill(1e12); l.cost[clamp(Math.round((l.raw[this.wrap(i - 1)] + WIDE) / SIDE), 0, COLS - 1)] = 0 } else l.cost.fill(0) }
      }
      if (this.job.on < this.job.rows) this.chunk(this.job); else if (this.settle(this.job)) this.job = null
    } while (now() < end); return true
  }
  /** Has everything round `s` worked out at once: for behind a black screen. */
  finish(s) { this.job = null; const t = now(); while (this.work(s, 20, 130) && now() - t < 900); }
  /** Sorts the branches of the next stretch into its rows, about a millisecond's worth at a time: there can be a thousand of them. */
  gather(J) {
    const first = J.from + J.row, rows = J.wood = this.rows ??= Array.from({length: WOOD}, () => []), mid = this.wrap(first + WOOD / 2) * 4, s0 = this.wrap(first) * STEP
    if (!J.list) { for (const r of rows) r.length = 0; J.list = this.limbs(s0 - .5, s0 + WOOD * STEP + .5); J.at = 0; if (J.list.length) return }
    const end = now() + .8; while (J.at < J.list.length) { this.sort(J.list[J.at++], first, mid, rows); if (!(J.at & 15) && now() > end) return }
    J.list = null; J.till = J.row + WOOD
  }
  /** One branch, into the rows it hangs over. */
  sort(l, first, mid, rows) {
    const {grid} = this; for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i]; if (Math.hypot((a[0] + b[0]) / 2 - grid[mid], (a[2] + b[2]) / 2 - grid[mid + 1]) > 13 || Math.min(a[1], b[1]) > floor(a[0], a[2]) + 2.4) continue; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .07)); if (n > 300) continue
      for (let k = 0; k < n; k++) { const f = k / n, x = lerp(a[0], b[0], f), z = lerp(a[2], b[2], f), i = this.spot(x, z); if (i < 0) continue; const q = this.wrap(i - first), y = lerp(a[1], b[1], f) - floor(x, z), r = lerp(a[3], b[3], f); if (q < WOOD && y - r < 2.05 && y > -.1) rows[q].push(this.u, y - r, r) }
    }
  }
  /** The next few rows: what is in the way there, and how each line gets that far. */
  chunk(J) {
    if (J.row >= (J.till ?? 0)) { this.gather(J); return } const {grid, talls} = this
    for (let k = 0; k < CHUNK; k++, J.row++) {
      const i = this.wrap(J.from + J.row), o = i * 4, x = grid[o], z = grid[o + 1], c = grid[o + 2], s = grid[o + 3], here = J.wood[J.row - J.till + WOOD], fixed = this.posts.get(i); if (fixed) { const y = floor(x, z); for (let q = 0; q < fixed.length; q += 4) { const h = fixed[q + 1] - y; if (h > fixed[q + 3] && h < 2.05) here.push(fixed[q], h, fixed[q + 2]) } }
      const bad = J.bad[J.row] ??= new Float32Array(COLS); for (let j = 0; j < COLS; j++) { const u = across(j), X = x + c * u, Z = z + s * u, off = offDeck(X, Z, .42); let b = off ? 300 + off * 200 : 0; if (j % 3 === 1) { const w = wet(X, Z); this.damp = w < .25 && !off && floor(X, Z) < .35 ? 200 + (.25 - w) * 90 : 0; for (const f of this.solids) if (f(X, Z, .24)) this.damp += 350 } bad[j] = b + (this.damp ?? 0) }
      for (let t = 0; t < talls.length; t++) { const row = J.need[t][J.row] ??= new Float32Array(COLS), tall = talls[t]; for (let j = 0; j < COLS; j++) row[j] = here.length ? this.drop(here, across(j), tall) : 0; if (!t) for (let j = 0; j < COLS; j++) this.kept[i * COLS + j] = row[j] === Infinity ? 255 : row[j] * 100 }
    }
    for (; J.on < J.row - KEEP && J.on < J.rows; J.on++) {
      const bad = J.bad[J.on], wide = this.wide ??= talls.map(() => new Float32Array(COLS)); while (wide.length < talls.length) wide.push(new Float32Array(COLS))
      for (let t = 0; t < talls.length; t++) { const w = wide[t], N = J.need[t]; w.set(N[J.on]); for (let k = -KEEP; k <= KEEP; k++) if (k && J.on + k >= 0) { const n = N[J.on + k]; for (let j = 0; j < COLS; j++) if (n[j] > w[j]) w[j] = n[j] } }
      for (const l of this.lines) {
        // Long, easy bends rather than side steps, for the trail may go by fast: they move over once a metre, five centimetres or more.
        const need = wide[l.t], {cost, next, from, lane} = l, reach = J.on & 1 ? 0 : REACH, pool = this.pools?.get(this.wrap(J.from + J.on)), mine = l === this.lines[0]
        for (let j = 0; j < COLS; j++) { const u = across(j), n = need[j], here = (pool ? mine ? (u - pool.u) ** 2 * 7 : (u - lane) ** 2 * .35 + 9 * clamp(1.6 - Math.abs(u - pool.u) / (pool.w + .1)) : (u - lane) ** 2 * .35) + (n === Infinity ? 400 : n * 9 + (n > 0 ? .5 : 0)) + bad[j]; let best = 1e13, q = 0; for (let k = -reach; k <= reach; k++) { const p = cost[j + k]; if (p === undefined) continue; const v = p + k * k * .11; if (v < best) { best = v; q = k } } next[j] = best + here; from[J.on * COLS + j] = q }
        l.cost = next; l.next = cost
      }
    }
  }
  /** How far somebody of this height must come down to pass at `u`. Infinity means there is no way under. */
  drop(row, u, tall) {
    let most = 0; for (let i = 0; i < row.length; i += 3) { const y = row[i + 1], d = Math.abs(row[i] - u) - row[i + 2] - ROOM, need = d < (y < 1.45 ? BODY : HEAD) ? tall + ROOM - y : d < SHOULDER ? tall * .835 + ROOM - y : 0; if (need > most) most = need }
    return most > DEEPEST ? Infinity : most
  }
  /** Walks back from the end of a piece along the cheapest way, and keeps all of it but the last bit, which the next piece does again knowing more.
   *  One line at a time; true once all of them are done. */
  settle(J) {
    const keep = PIECE, a = J.from, l = this.lines[J.line = (J.line ?? -1) + 1]
    if (l) {
      const {cost, from, raw, low, U, D} = l, need = J.need[l.t]; let j = 0; for (let k = 1; k < COLS; k++) if (cost[k] < cost[j]) j = k
      for (let r = J.rows - 1; r >= 0; r--) { raw[this.wrap(a + r)] = across(j); j += from[r * COLS + j] }
      const start = J.joins ? -8 : 0, reach = J.rows - 1, row = r => this.wrap(a + clamp(r, start * 2, reach)), col = u => clamp(Math.round((u + WIDE) / SIDE), 0, COLS - 1)
      for (let r = start; r < keep + 6; r++) { // eased, unless that would lead into something the way itself goes clear of
        let u = 0, t = 0; for (let k = -4; k <= 4; k++) { const g = 1 + Math.cos(k / 5 * Math.PI); u += raw[row(r + k)] * g; t += g } u /= t; const i = row(r); if (r >= 0) { if (need[r][col(u)] > need[r][col(raw[i])] + .05) u = raw[i]; const q = need[r][col(u)]; low[i] = q === Infinity ? DEEPEST : q } if (r < keep) U[i] = u
      }
      // A duck starts early and ends late, and both are eased, so nothing about it is sudden.
      const hold = r => { let m = 0; for (let k = -2; k <= 2; k++) m = Math.max(m, low[row(r + k)]); return m }; for (let r = start; r < keep; r++) { let d = 0, t = 0; for (let k = -2; k <= 2; k++) { const g = 1 + Math.cos(k / 3 * Math.PI); d += hold(r + k) * g; t += g } D[row(r)] = d / t }
      if (!J.joins) for (let r = 1; r < 30; r++) { const i = this.wrap(a - r); if (this.done[i]) break; U[i] = lerp(U[this.wrap(a)], l.lane, smooth(0, 30, r)) } // from where nobody has looked yet
    }
    if (J.line < this.lines.length - 1) return false; for (let r = 0; r < keep; r++) this.done[this.wrap(a + r)] = 1; return true
  }
}
