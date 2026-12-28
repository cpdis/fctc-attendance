// What grows on one tile, worked out in the worker. The page never looks at a single plant: it copies whole squares of them, as they are, to the
// graphics chip. So a plant is six numbers of two bytes here, and HERE (in src/turf.js) takes them apart again in the vertex programs:
//   0, 1  x and z within the 512 m that the maps repeat over, in 1/128 m      2  height above the lowest ground, in 2 mm
//   3     its own number from 0 to 1, which settles when it goes as you move off      4  the way it is turned x256 + its size in cm
//   5     its tone (dry, green, silver) x256 + how steep the ground is along it
import * as P from './place.js'
import {indoors} from './nook.js'

const {T, clamp, lerp, noise, smooth} = P, N = T + 1, Q = 4, K = T / Q, TURN = 256 / (Math.PI * 2)
/** How many squares each kind is sorted into along one side of a tile, and how many of it a tile can hold. src/plants.js says what they look like. */
export const KINDS = {lawn: [10, 26000], rough: [10, 30000], long: [10, 18000], tuft: [10, 8000], leaf: [10, 14000], stick: [8, 6000], cover: [10, 32000], reed: [8, 7000], shrub: [8, 3000], block: [4, 256], limb0: [2, 80], limb1: [2, 80], limb2: [2, 80], reedMirror: [4, 3000], shrubMirror: [4, 1500], reedShade: [1, 300], shrubShade: [1, 120], limb0Shade: [1, 16], limb1Shade: [1, 16], limb2Shade: [1, 16]}

class Bin {
  constructor([side, cap]) { this.side = side; this.cap = cap; this.a = new Uint16Array(cap * 6); this.key = new Uint16Array(cap); this.n = 0; this.box = new Float32Array(side * side * 6) }
  clear(t) { this.n = 0; this.x = t.x; this.z = t.z; const b = this.box; for (let i = 0; i < b.length; i += 6) { b[i] = b[i + 1] = b[i + 2] = 1e9; b[i + 3] = b[i + 4] = b[i + 5] = -1e9 } }
  put(x, y, z, turn, size, own, tone = 0, slope = 0) {
    if (this.n >= this.cap) return; const s = this.side, w = s / T, q = clamp((z - this.z) * w | 0, 0, s - 1) * s + clamp((x - this.x) * w | 0, 0, s - 1)
    this.raw(q, x, z, (y + 4) * 500, own * 65535, ((turn * TURN | 0) & 255) << 8 | clamp(size * 100, 0, 255), clamp(tone) * 255 << 8 | clamp(slope * 96 + 128, 0, 255), y, y)
  }
  raw(q, x, z, c, d, e, f, low, high) {
    const k = this.n++ * 6, a = this.a, b = this.box; q *= 6; a[k] = x * 128 & 65535; a[k + 1] = z * 128 & 65535; a[k + 2] = c; a[k + 3] = d; a[k + 4] = e; a[k + 5] = f; this.key[k / 6] = q / 6
    if (x < b[q]) b[q] = x; if (x > b[q + 3]) b[q + 3] = x; if (low < b[q + 1]) b[q + 1] = low; if (high > b[q + 4]) b[q + 4] = high; if (z < b[q + 2]) b[q + 2] = z; if (z > b[q + 5]) b[q + 5] = z
  }
}
/** The turn of a plant to go as you move off, from its own number. The page asks the same. */
export const rank = own => { const r = own * (7.77 / 65535); return r - Math.floor(r) }
const RANKS = 128; let count
/** Sorts a bin by square, and in each square by who stays longest, into the buffer that goes to the page. Gives back the plants and the squares: [first, how many, x, y, z, radius on the ground, radius]. */
function pack(bin, buffer, at) {
  const {n, side, a, key, box} = bin, all = side * side, c = count ??= new Uint32Array(100 * RANKS + 1), out = new Uint16Array(buffer, at, n * 6); c.fill(0)
  for (let i = 0; i < n; i++) c[key[i] * RANKS + (rank(a[i * 6 + 3]) * RANKS | 0) + 1]++; for (let i = 0; i < all * RANKS; i++) c[i + 1] += c[i]
  const list = []; for (let q = 0; q < all; q++) { const from = c[q * RANKS], m = (q === all - 1 ? n : c[(q + 1) * RANKS]) - from; if (!m) continue; const b = q * 6, dx = box[b + 3] - box[b], dy = box[b + 4] - box[b + 1], dz = box[b + 5] - box[b + 2]; list.push(from, m, box[b] + dx / 2, box[b + 1] + dy / 2, box[b + 2] + dz / 2, Math.hypot(dx, dz) / 2, Math.hypot(dx, dy, dz) / 2) }
  for (let i = 0; i < n; i++) { const o = c[key[i] * RANKS + (rank(a[i * 6 + 3]) * RANKS | 0)]++ * 6, k = i * 6; for (let j = 0; j < 6; j++) out[o + j] = a[k + j] }
  return {a: out, squares: Float32Array.from(list)}
}

let ways // a point every 3 m along everything a runner follows, and which way it goes there
const off = new Float32Array(K * K), along = new Float32Array(K * K), bins = {}, most = {}
const TOP = ['lawn', 'long', 'shrub', 'sprout', 'crown'] // planes whose highest value in a cell of 4 m tells whether to look there at all

// The place looked at last, in the planes of the tile itself. It never asks another tile, which might or might not be there.
let t, k_, a_, b_, inside
function at(x, z) { let u = x - t.x - .5, v = z - t.z - .5; inside = u >= 0 && v >= 0; if (u < 0) u = 0; else if (u > T - .001) u = T - .001; if (v < 0) v = 0; else if (v > T - .001) v = T - .001; const i = u | 0, j = v | 0; k_ = j * N + i; a_ = u - i; b_ = v - j }
const read = a => { const p = a[k_], q = a[k_ + N], h = p + (a[k_ + 1] - p) * a_; return h + (q + (a[k_ + N + 1] - q) * a_ - h) * b_ }
/** How steep the ground is there along a card that is turned by `a`. */
const slope = a => { const l = t.land, p = l[k_], q = l[k_ + 1], r = l[k_ + N], s = l[k_ + N + 1]; return Math.cos(a) * lerp(q - p, s - r, b_) - Math.sin(a) * lerp(r - p, s - q, a_) }

/** Gives back `what`, which the page finds as `tile.sown` ({a, squares} for each kind there is), and `send`, the buffers in it, which move to the page without being copied. Nothing here may depend on what else has been loaded. */
export function sow(tile) {
  if (!ways) { const w = []; for (const way of [P.trail, ...P.sides]) for (let s = 0; s <= way.length; s += 3) w.push(...way.at(s), way.heading(s)); ways = Float32Array.from(w) }
  t = tile; for (const k in KINDS) (bins[k] ??= new Bin(KINDS[k])).clear(t)
  const {x: tx, z: tz, land, cover, dist, crown, wet, lawn, bed, pave, cloth, long, shrub, sprout} = t, B = bins
  const height = (x, z) => inside ? read(land) : P.height(x, z), path = () => read(dist) * .05, water = () => read(wet) * .1 - 12.75, paved = () => read(pave) / 32 - 4
  const grass = (x, z) => cover[(((z - tz) * 2 | 0) * T * 2 + ((x - tx) * 2 | 0)) * 4] / 255, mulch = (x, z) => { const c = cloth[(z - tz | 0) * N + (x - tx | 0)]; return c === P.STREWN ? paved() > 0 : c >= 224 && paved() < 0 }
  // What is said of this part of the lap: a number at each corner of the tile, and in between by how near they are.
  const said = P.lap.nature?.[0] ?? {}, own = (key, usual) => { if (said[key] == null) return () => usual; const [p, q, r, s] = [[0, 0], [T, 0], [0, T], [T, T]].map(([a, b]) => P.natural(key, tx + a, tz + b)); return p === q && p === r && p === s ? () => p : (x, z) => lerp(lerp(p, q, (x - tx) / T), lerp(r, s, (x - tx) / T), (z - tz) / T) }
  const turf = own('turf', 1), gold = own('gold', 0), edge = own('edge', 0), bare = own('bare', 0), limbs = own('limbs', .2)
  const deck = P.decks.filter(d => d.points.some(([x, z]) => x > tx - 40 && z > tz - 40 && x < tx + T + 40 && z < tz + T + 40)).length > 0, onDeck = (x, z, more) => deck && !!P.onDeck(x, z, more), hide = P.sides.some(s => { if (s.kind !== 'hide') return false; const [x, z] = s.at(s.length); return x > tx - 9 && z > tz - 9 && x < tx + T + 9 && z < tz + T + 9 })

  // How far each cell of ground is from the way round the lake, and which way that runs there.
  off.fill(1e9); for (let p = 0; p < ways.length; p += 3) {
    const x = ways[p] - tx, z = ways[p + 1] - tz; if (x < -112 || z < -112 || x > T + 112 || z > T + 112) continue
    for (let j = 0, k = 0; j < K; j++) { const dz = (j + .5) * Q - z; for (let i = 0; i < K; i++, k++) { const dx = (i + .5) * Q - x, d = dx * dx + dz * dz; if (d < off[k]) { off[k] = d; along[k] = ways[p + 2] } } }
  }
  if (off[0] === 1e9) along.fill(P.trail.heading(P.lapNear(tx + T / 2, tz + T / 2))); for (let k = 0; k < K * K; k++) off[k] = Math.min(999, Math.sqrt(off[k]))
  // The most there is of everything in each cell, so that most cells need no second look.
  for (const name of TOP) { const m = most[name] ??= new Uint8Array(K * K), a = t[name]; for (let j = 0, k = 0; j < K; j++) for (let i = 0; i < K; i++, k++) { let v = 0; for (let q = Math.max(0, j * Q - 1); q <= j * Q + Q; q++) for (let p = Math.max(0, i * Q - 1); p <= i * Q + Q; p++) if (a[q * N + p] > v) v = a[q * N + p]; m[k] = v } }
  { const m = most.grass ??= new Uint8Array(K * K); for (let j = 0, k = 0; j < K; j++) for (let i = 0; i < K; i++, k++) { let v = 0; for (let q = j * 8; q < j * 8 + 8; q++) for (let p = i * 8, o = (q * T * 2 + p) * 4; p < i * 8 + 8; p++, o += 4) if (cover[o] > v) v = cover[o]; m[k] = v } }

  const facing = (R, k) => R() < lerp(.2, .8, smooth(12, 40, off[k])) ? R() * 6.283 : -along[k] + (R() - .5) * 1.7 + (R() < .5 ? 0 : Math.PI) // cards mostly face along the way, as a runner looks
  // Water within some metres, for what the lake mirrors. Past the edge of the tile only the coarse map is asked.
  const lake = (x, z) => { if (x < tx || z < tz || x >= tx + T || z >= tz + T) return P.known(x, z) === 1; at(x, z); return water() < -.3 && read(bed) / 8 - 16 < .5 }, shore = (x, z, r) => lake(x + r, z) || lake(x - r, z) || lake(x, z + r) || lake(x, z - r)
  const reed = (x, y, z, turn, size, own) => { // call it last: it looks at other places
    if (hide && indoors(x, z) || onDeck(x, z, .35)) return; const tone = noise(x * .045 + 11, z * .045) * .7 + noise(x * .19, z * .19) * .3, r = rank(own * 65535 | 0), k = ((z - tz) / Q | 0) * K + ((x - tx) / Q | 0) // patches of green among the dead stems
    y = Math.max(-.3, y) - .05; B.reed.put(x, y, z, turn, size, own, tone); if (r < .12 && off[k] < 14) B.reedShade.put(x, y, z, turn, size, own, tone); if (r < .5 && shore(x, z, 5)) B.reedMirror.put(x, y, z, turn, size, own, tone)
  }
  const bush = (x, z, turn, size, own, tone) => { const y = height(x, z) - .04, k = ((z - tz) / Q | 0) * K + ((x - tx) / Q | 0); B.shrub.put(x, y, z, turn, size, own, tone); if (off[k] < 14 && rank(own * 65535 | 0) < .4) B.shrubShade.put(x, y, z, turn, size, own, tone); if (rank(own * 65535 | 0) < .8 && shore(x, z, 4)) B.shrubMirror.put(x, y, z, turn, size, own, tone) }

  const limb = (sort, x, y, z, turn, size, own) => { B['limb' + sort].put(x, y, z, turn, size, own); if (off[((z - tz) / Q | 0) * K + ((x - tx) / Q | 0)] < 14) B[`limb${sort}Shade`].put(x, y, z, turn, size, own) }
  const D = Array.from({length: 11}, (_, n) => P.dice(t.i, t.j, 200 + n)), [r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10] = D
  for (let j = 0, k = 0; j < K; j++) for (let i = 0; i < K; i++, k++) {
    const x0 = tx + i * Q, z0 = tz + j * Q, d = off[k], A = Q * Q; at(x0 + 2, z0 + 2)
    // It is as full by any path as it is along the lap, and a little thinner where nobody goes much.
    const p0 = path(), close = Math.max(smooth(15, 9, d), smooth(10, 6, p0)), w0 = water(), b0 = read(bed) / 8 - 16, crown0 = most.crown[k] * .1, lawns = most.lawn[k] >= 127, sheet = cloth[(j * Q + 2) * N + i * Q + 2] >= 224 || cloth[j * Q * N + i * Q] >= 224 || cloth[(j * Q + 4) * N + i * Q + 4] >= 224 || cloth[j * Q * N + i * Q + 4] >= 224 || cloth[(j * Q + 4) * N + i * Q] >= 224
    if (lawns) for (let n = A * lerp(4.4, 7, close) + r0() | 0; n > 0; n--) {
      const x = x0 + r0() * Q, z = z0 + r0() * Q, own = r0(), a = facing(r0, k), size = (.62 + r0() * .5) * lerp(1.14, 1, close); at(x, z)
      if (read(lawn) < 127.5 || paved() < .05 || path() < 1.12 + r0() * .35 || water() < .05 || onDeck(x, z)) continue; B.lawn.put(x, height(x, z) - .012 - size * .03, z, a, size, own, 0, slope(a))
    }
    if (most.grass[k] > 76) for (let n = A * lerp(6.2, 10, close) + r1() | 0; n > 0; n--) {
      const x = x0 + r1() * Q, z = z0 + r1() * Q, own = r1(), a = facing(r1, k), g = r1(), e = r1(), h = r1(); if (grass(x, z) < .30 + g * .45) continue
      at(x, z); const p = path(); if (read(lawn) > 127.5 || read(long) > 158 || p < 1.05 + e * .5 || paved() < .02 || water() < .05 || onDeck(x, z)) continue
      const y = height(x, z), open = turf(x, z), tuft = noise(x * .8, z * .8); if (y > 1.5 && bare(x, z) > .5) continue // the mound has dry grass of its own
      // Where many feet pass it stays short. In the woods it stands in clumps with litter between.
      if (open < 1 && h > lerp(smooth(.25, .6, tuft), 1, open)) continue; const size = (.32 + .75 * tuft) * lerp(.55, 1, smooth(1.2, 3, p)) * lerp(1.05, .85, open) * lerp(1.12, 1, close); B.rough.put(x, y - .012 - size * .03, z, a, size, own, 0, slope(a))
    }
    if (most.long[k] > 61) for (let n = A * lerp(2.6, d < 10 ? 5 : 3.8, close) + r2() | 0; n > 0; n--) {
      const x = x0 + r2() * Q, z = z0 + r2() * Q, own = r2(), a = facing(r2, k), g = r2(), e = r2(), h = r2(); at(x, z); const l = read(long) / 255; if (l < .24 + g * .4 || path() < 1.40 || onDeck(x, z, .2)) continue
      const dry = clamp(gold(x, z) * (.35 + noise(x * .06 + 3, z * .06)) * smooth(0, 2.5, water()) + (e - .5) * .3 + .08), size = (.30 + .70 * l) * (.70 + .55 * noise(x * .3, z * .3)) * lerp(1.15, 1, close), y = height(x, z)
      B.long.put(x, y - .012 - size * .03, z, a, size, own, dry, slope(a)); if (h < .5) B.tuft.put(x, y - .03, z, h * 12.566, size, own, dry)
    }
    const full = smooth(7.5, 4, p0); if (most.sprout[k] > 63) for (let n = A * lerp(4.5, 9, full) + r3() | 0; n > 0; n--) {
      const x = x0 + r3() * Q, z = z0 + r3() * Q, own = r3(), a = r3() * 6.283, g = r3(), size = (.8 + r3() * .8) * lerp(1.2, 1, full); at(x, z); if (read(sprout) / 255 < .25 + g * .6 || path() < 1.35 || water() < .1 || onDeck(x, z)) continue
      B.cover.put(x, height(x, z) - .01, z, a, size, noise(x * .2, z * .2) * .6 + own * .4)
    }
    // Gum leaves and strips of bark, thickest along the way, and under any tree.
    { const u = p0 / 9, by = 5.4 * (u < .5 ? .75 - u * u : u < 1.5 ? .5 * (1.5 - u) ** 2 : 0), open = turf(x0 + 2, z0 + 2), shed = lerp(1, smooth(1, 4, crown0) + .04, open)
      if (w0 > -2 && shed * by > .02 || crown0 > 1) for (let n = A * Math.max(by, 1.8) * shed + r4() | 0; n > 0; n--) {
        const x = x0 + r4() * Q, z = z0 + r4() * Q, own = r4(), a = r4() * 6.283, size = .7 + r4() * .8, g = r4(); at(x, z); if (g > noise(x * .7, z * .7) * (path() < 1 ? .5 : 1.2) || water() <= .1) continue
        const on = onDeck(x, z); B.leaf.put(x, on ? P.floor(x, z) + .012 : height(x, z) + .006, z, a, size, own)
      } }
    if (sheet) { // a mulched bed is all bark, dead leaves and dropped sticks, thickest in drifts
      for (let n = A * lerp(10, 26, close) + r5() | 0; n > 0; n--) { const x = x0 + r5() * Q, z = z0 + r5() * Q, own = r5(), a = r5() * 6.283, size = .5 + r5() * 1.1, g = r5(); at(x, z); if (g < .35 + noise(x * .7, z * .7) && mulch(x, z)) B.leaf.put(x, height(x, z) + .004 + r5() * .012, z, a, size, own * .8) }
      for (let n = A * lerp(3, 5.5, close) + r6() | 0; n > 0; n--) { const x = x0 + r6() * Q, z = z0 + r6() * Q, own = r6(), a = r6() * 6.283, s = r6(), g = r6(); at(x, z); if (g < .25 + noise(x * .5 + 7, z * .5) && mulch(x, z)) B.stick.put(x, height(x, z) + .006, z, a, .35 + s * s * 1.5, own) }
      for (let n = A * .03 + r6() | 0; n > 0; n--) { const x = x0 + r6() * Q, z = z0 + r6() * Q, own = r6(), a = r6() * 6.283, size = .28 + r6() * .3; at(x, z); if (mulch(x, z)) limb(r6() * 3 | 0, x, height(x, z) - .01, z, a, size, own) }
    }
    if (crown0 > 3) for (let n = A * .035 * limbs(x0 + 2, z0 + 2) + r7() | 0; n > 0; n--) {
      const x = x0 + r7() * Q, z = z0 + r7() * Q, own = r7(), a = r7() * 6.283, size = .6 + r7() * .9, sort = r7() * 3 | 0; at(x, z); if (read(crown) < 30 || path() < 2.6 || water() < -.2 || read(lawn) > 102 || paved() < .3 || onDeck(x, z, 2)) continue; limb(sort, x, Math.max(0, height(x, z)) - .01, z, a, size, own)
    }
    // Reeds stand singly along any wet edge, and thick where the map has beds: first a wall of them, then only enough to break the top of the solid bed behind.
    const lush = edge(x0 + 2, z0 + 2); if (lush > 0 && w0 < 6 && w0 > -9) for (let n = A * .226 * lush + r8() | 0; n > 0; n--) {
      const x = x0 + r8() * Q, z = z0 + r8() * Q, own = r8(), a = r8() * 6.283, size = .75 + r8() * .6, g = r8(); at(x, z); const w = water(); if (w > 1.3 || w < -1.7 - 2.5 * noise(x * .08, z * .08) || path() < 2.4 || read(crown) > 50 && g < .86 || paved() < .3 || noise(x * .09 + 4, z * .09) < .33) continue; reed(x, height(x, z), z, a, size, own)
    }
    if (b0 > -3) { const f = Math.min(d, p0 < 12 ? p0 * 2 : 99); for (let n = A * (b0 < 6 ? f < 28 ? 2.6 : lerp(1.0, .30, smooth(28, 110, f)) : b0 < 26 ? lerp(.24, .09, smooth(20, 110, f)) : .04) + r9() | 0; n > 0; n--) {
      const x = x0 + r9() * Q, z = z0 + r9() * Q, own = r9(), a = r9() * 6.283, g = r9(); at(x, z); const e = read(bed) / 8 - 16; if (e > .1 && path() > 2) reed(x, height(x, z), z, a, (.80 + g * .36) * smooth(-1, 2.2, e) * lerp(1, 1.18, smooth(28, 110, f)) + .05, own)
    } }
    if (most.shrub[k] > 0) for (const thick of [false, true]) for (let n = A * .55 + r10() | 0; n > 0; n--) { // thick bush closes over the ground
      const x = x0 + r10() * Q, z = z0 + r10() * Q, own = r10(), a = r10() * 6.283, size = thick ? .55 + r10() * .6 : .7 + r10() * .75, g = r10(), e = r10(); at(x, z); const s = read(shrub) / 255
      if (thick ? s < .6 : g > s) continue; if (path() < (thick ? 1.75 : 1.9) || water() < 0 || onDeck(x, z, 1)) continue; bush(x, z, a, size, own, noise(x * .12 + 40, z * .12) > .52 ? .75 + e * .25 : e * .2)
    }
    // The inside of the reed beds is a solid block, a little lower than the reeds in front of it and those that stick out of its top. A cell of it is one square with four heights.
    if (b0 > -4) { let top = -99; const h = [0, 0, 0, 0]; for (let c = 0; c < 4; c++) { const x = x0 + (c & 1) * Q, z = z0 + (c >> 1) * Q; at(x + .5, z + .5); const e = read(bed) / 8 - 16; if (e > top) top = e; h[c] = lerp(-.3, 1.12 + (.6 + noise(x * .21, z * .21) * .9) * .42, smooth(1.4, 5, e)) }
      if (top >= 1.4) { const v = h.map(y => Math.round((y + .4) * 110)); B.block.raw((j >> 2) * 4 + (i >> 2), x0, z0, v[0] << 8 | v[1], v[2] << 8 | v[3], 0, 0, Math.min(...h), Math.max(...h)) } }
  }
  // Leaves gather along the edges of the timber bridge.
  const S = P.BRIDGE; if (S && S.x0 > tx && S.x1 < tx + T && S.z + 3 > tz && S.z - 3 < tz + T) { const R = P.dice(0, 0, 77); for (let i = 0; i < 900; i++) { const x = lerp(S.x1, S.x0, R()), e = R() ** 2.2, z = S.z + (R() < .55 ? 1 : -1) * (S.width / 2 - .06 - e * 1.2), a = R() * 6.283, size = .7 + R() * .7, own = R(); if (x >= tx && x < tx + T && z >= tz && z < tz + T) B.leaf.put(x, P.DECK + .012, z, a, size, own) } }

  let bytes = 0; for (const k in KINDS) bytes += bins[k].n * 12; const buffer = new ArrayBuffer(bytes), what = {}, send = [buffer]; let from = 0
  for (const k in KINDS) { const b = bins[k]; if (!b.n) continue; what[k] = pack(b, buffer, from); from += b.n * 12; send.push(what[k].squares.buffer) }
  return {what, send}
}
