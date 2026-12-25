// Places round the lake, in metres. +x is east, +z is south, y = 0 is the lake, and 0, 0 is the middle of the timber bridge. Everything here is
// plain numbers, so the page and the worker behind it share it. The ground comes in tiles of 64 m, which src/loader.js puts here and takes away.
import {unzlibSync} from 'fflate'

export const T = 64, SPAN = 4 // metres in a tile, tiles in a file: see tools/tiles.py
export const X0 = -2048, Z0 = -1280, COLS = 44, ROWS = 52
/** The page keeps the ground near you as a square of SIZE metres that rolls along with you. */
export const HALF = 256, SIZE = HALF * 2
/** Shadows and the baked maps of sunlight share one direction all round the lake, so that they always agree: compass bearing and height in degrees. */
export const SHADOWS = {az: 96, alt: 6.5}
export const DECK = .74 // height of the boards of the timber bridge above the lake
const PLANES = ['dist', 'crown', 'wet', 'pool', 'high', 'low', 'sky', 'sun0', 'sun1', 'sun2', 'lawn', 'bed', 'pave', 'cloth', 'long', 'shrub', 'sprout'], DEEP = -4, FINE = .002

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export function random(seed) {
  let a = seed >>> 0
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}
const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b)
}
/** A dice for one tile, the same on every visit. `salt` keeps one kind of thing from lining up with another. */
export const dice = (i, j, salt = 0) => random(Math.imul(i + 1, 73856093) ^ Math.imul(j + 1, 19349663) ^ Math.imul(salt + 1, 83492791))
export const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0))
const unpack = (b, Kind) => { const u = unzlibSync(bytes(b)); return new Kind(u.buffer, u.byteOffset, u.byteLength / Kind.BYTES_PER_ELEMENT) }

// ---------------------------------------------------------------- what is known of the whole lake from the start
/** The lap itself. `trail` is one point a metre from the warehouse door, `sides` the detours, `lap.stops` the named places on the way. */
export let lap, trail, sides = [], decks = [], BRIDGE = null, coarse
export function setLap(text) {
  const d = lap = JSON.parse(text), p = unpack(d.path, Int16Array), n = p.length / 2; d.centre = [0, 0]
  d.path = Array.from({length: n}, (_, i) => [p[i] / 16, p[i + n] / 16]); trail = track(d.path)
  sides = d.sides.map(s => ({...track(s.path), ...s, path: undefined})); BRIDGE = d.bridge
  decks = [{points: [[BRIDGE.x0, BRIDGE.z], [BRIDGE.x1, BRIDGE.z]], width: BRIDGE.width, y: DECK}, ...d.decks]
  coarse = {w: d.coarseSize[0], h: d.coarseSize[1], y: unpack(d.coarse, Int16Array), kind: unpack(d.kinds, Uint8Array)}; have = unpack(d.have, Uint8Array); return d
}
let have
/** Whether there is a tile with this number at all. */
export const exists = (i, j) => i >= 0 && j >= 0 && i < COLS && j < ROWS && !!have[j * COLS + i]
/** Every tree round the lake: where it stands, how high the ground is there, how tall it is and what kind. Sorted by tile, with `from` saying where each tile begins. */
export function trees() {
  const t = unpack(lap.trees, Int16Array), n = t.length / 5, list = Array.from({length: n}, (_, i) => ({x: t[i] / 16, z: t[i + n] / 16, y: t[i + n * 2] / 100, h: t[i + n * 3] / 100, kind: t[i + n * 4]})), from = new Int32Array(COLS * ROWS + 1)
  for (const q of list) from[tileOf(q.x, q.z) + 1]++; for (let i = 0; i < COLS * ROWS; i++) from[i + 1] += from[i]; return Object.assign(list, {from})
}
/** The number of the tile that holds a place. */
export const tileOf = (x, z) => clamp(Math.floor((z - Z0) / T), 0, ROWS - 1) * COLS + clamp(Math.floor((x - X0) / T), 0, COLS - 1)
/** Metres above the lake from the coarse map, which is always there. */
export function lay(x, z) {
  const {w, h, y} = coarse, u = clamp((x - X0) / 8 - .5, 0, w - 1.001), v = clamp((z - Z0) / 8 - .5, 0, h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * w + i
  return lerp(lerp(y[k], y[k + 1], a), lerp(y[k + w], y[k + w + 1], a), b) / 100
}
/** What the coarse map says: 0 land, 1 open water, 2 reeds. */
export const known = (x, z) => coarse.kind[clamp((z - Z0) / 8 | 0, 0, coarse.h - 1) * coarse.w + clamp((x - X0) / 8 | 0, 0, coarse.w - 1)]

// ---------------------------------------------------------------- the ground, tile by tile
/** Takes one file apart: a map from tile number to its tile. Every plane has one more row and column than the tile, so that places can be read up to the edge. */
export function region(ri, rj, text) {
  const [bits, body] = JSON.parse(text), raw = unzlibSync(bytes(body)), W = T * SPAN + 1, area = W * W, tiles = new Map(), P = {}
  PLANES.forEach((name, n) => {
    const a = P[name] = raw.subarray(n * area, (n + 1) * area)
    for (let j = 0, k = 0; j < W; j++) for (let i = 0; i < W; i++, k++) { const l = i ? a[k - 1] : 0, u = j ? a[k - W] : 0, c = i && j ? a[k - W - 1] : 0, e = l + u - c, lo = l < u ? l : u, hi = l < u ? u : l; a[k] += e < lo ? lo : e > hi ? hi : e }
  })
  for (let b = 0; b < SPAN; b++) for (let a = 0; a < SPAN; a++) if (bits >> b * SPAN + a & 1) {
    const i = ri * SPAN + a, j = rj * SPAN + b, t = {i, j, n: j * COLS + i, x: X0 + i * T, z: Z0 + j * T}, N = T + 1
    for (const name of PLANES) { const q = t[name] = new Uint8Array(N * N); for (let y = 0; y < N; y++) q.set(P[name].subarray((b * T + y) * W + a * T, (b * T + y) * W + a * T + N), y * N) }
    t.land = new Float32Array(N * N); for (let k = 0; k < N * N; k++) t.land[k] = (t.high[k] * 256 + t.low[k]) * FINE + DEEP
    embank(t); tiles.set(t.n, t)
  }
  return tiles
}
const store = new Array(COLS * ROWS)
export const put = t => { store[t.n] = t }, take = n => { store[n] = undefined }, tile = n => store[n]
const N = T + 1; let ct, ck, ca, cb // the last place looked up: its tile, its cell and how far between cells it lies
function find(x, z) {
  const u = x - X0 - .5, v = z - Z0 - .5; let i = Math.floor(u / T), j = Math.floor(v / T), t = i >= 0 && j >= 0 && i < COLS && j < ROWS ? store[j * COLS + i] : undefined
  if (!t) { i = Math.floor((x - X0) / T); j = Math.floor((z - Z0) / T); t = i >= 0 && j >= 0 && i < COLS && j < ROWS ? store[j * COLS + i] : undefined; if (!t) return false } // half a metre short of a tile that is not here
  const p = clamp(u - i * T, 0, T - .001), q = clamp(v - j * T, 0, T - .001), a = p | 0, b = q | 0; ct = t; ck = b * N + a; ca = p - a; cb = q - b; return true
}
const mix = a => { const k = ck, p = a[k], q = a[k + N]; return p + (a[k + 1] - p) * ca + (q + (a[k + N + 1] - q) * ca - p - (a[k + 1] - p) * ca) * cb }
export const height = (x, z) => find(x, z) ? mix(ct.land) : lay(x, z)
export const pathDistance = (x, z) => find(x, z) ? mix(ct.dist) * .05 : 12.75
export const canopy = (x, z) => find(x, z) ? mix(ct.crown) * .1 : 0
export const wet = (x, z) => find(x, z) ? mix(ct.wet) * .1 - 12.75 : known(x, z) === 1 ? -6 : 9
/** Mown grass from 0 to 1, metres into a reed bed (negative outside it), and metres to the nearest paving (negative on it). */
export const lawn = (x, z) => find(x, z) ? mix(ct.lawn) / 255 : 0
export const reeds = (x, z) => find(x, z) ? mix(ct.bed) / 8 - 16 : known(x, z) === 2 ? 8 : -16
export const paving = (x, z) => find(x, z) ? mix(ct.pave) / 32 - 4 : 4
/** What the paving is made of, and whether that is concrete or pavers. Otherwise it is asphalt. */
export const cloth = (x, z) => { const i = Math.floor((x - X0) / T), j = Math.floor((z - Z0) / T), t = i >= 0 && j >= 0 && i < COLS && j < ROWS ? store[j * COLS + i] : undefined; return t ? t.cloth[Math.floor(z - t.z) * N + Math.floor(x - t.x)] : 0 }
export const concrete = (x, z) => cloth(x, z) >= 96
/** Whether this is a bed of bark mulch: paved on the map, soft underfoot. */
export const mulch = (x, z) => paving(x, z) < 0 && cloth(x, z) >= 224
/** Where puddles gather, from 0 to 1. How much of that is under water is up to the weather: see `pool` in src/ground.js. */
export const hollow = (x, z) => find(x, z) ? mix(ct.pool) / 255 : 0
/** What the baker asks for, from 0 to 1 at each metre: long grass, low shrubs and leafy cover. */
export const grows = {
  long: (x, z) => find(x, z) ? mix(ct.long) / 255 : 0, shrub: (x, z) => find(x, z) ? mix(ct.shrub) / 255 : 0, cover: (x, z) => find(x, z) ? mix(ct.sprout) / 255 : 0
}
// Earth is banked up to a deck at both ends, so feet step from sand to timber on the level.
function embank(t) {
  for (const d of decks) if (!d.over) for (const [e, f] of [[0, 1], [d.points.length - 1, d.points.length - 2]].slice(0, d.bank === 'start' ? 1 : 2)) {
    const [ex, ez] = d.points[e]; if (ex < t.x - 15 || ez < t.z - 15 || ex > t.x + N + 15 || ez > t.z + N + 15) continue
    const l = Math.hypot(ex - d.points[f][0], ez - d.points[f][1]), ox = (ex - d.points[f][0]) / l, oz = (ez - d.points[f][1]) / l
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const x = t.x + a + .5, z = t.z + b + .5; if (Math.abs(x - ex) > 14 || Math.abs(z - ez) > 14) continue
      const k = b * N + a, p = t.dist[k] * .05, out = (x - ex) * ox + (z - ez) * oz; if (out < -.9) continue
      const s = smooth(11, 1, Math.hypot(x - ex, z - ez)) * smooth(4.2, 1.7, p); if (s > 0) { t.land[k] = Math.max(t.land[k], lerp(t.land[k], d.y - .05, s)); const v = Math.round((t.land[k] - DEEP) / FINE); t.high[k] = v >> 8; t.low[k] = v & 255 }
    }
  }
}

// The trail, one point per metre.
export function track(points) {
  const at = s => { const t = clamp(s, 0, points.length - 1.001), i = t | 0, f = t - i, a = points[i], b = points[i + 1]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)] }
  const heading = s => { const a = at(s - 2.5), b = at(s + 2.5); return Math.atan2(b[0] - a[0], -(b[1] - a[1])) } // clockwise from north
  return {at, heading, length: points.length - 1}
}
/** Where a point stands on a deck: metres off its middle line, and metres past its nearer end if it is beyond it. */
function on(d, x, z) {
  let best = {off: 1e9, past: 0}; const P = d.points
  for (let i = 1; i < P.length; i++) {
    const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), t = ((x - ax) * dx + (z - az) * dz) / l, past = i === 1 && t < 0 ? -t : i === P.length - 1 && t > l ? t - l : 0, c = past ? t : clamp(t, 0, l), off = Math.hypot(x - ax - dx / l * c, z - az - dz / l * c)
    if (off + past < best.off + best.past) best = {off, past}
  }
  return best
}
const near = (d, x, z) => { d.box ??= d.points.reduce((b, [p, q]) => [Math.min(b[0], p - 3), Math.min(b[1], q - 3), Math.max(b[2], p + 3), Math.max(b[3], q + 3)], [1e9, 1e9, -1e9, -1e9]); return x > d.box[0] && z > d.box[1] && x < d.box[2] && z < d.box[3] }
/** The deck underfoot, if any. `more` widens it, for keeping plants off. */
export const onDeck = (x, z, more = .15, end = 0) => decks.find(d => { if (!near(d, x, z)) return false; const {off, past} = on(d, x, z); return past <= end && off < d.width / 2 + more })
/** How far somebody is over the side of a deck, or closer to its edge than `keep` metres. 0 is safely on it, or nowhere near one. */
export const offDeck = (x, z, keep = 0) => { for (const d of decks) if (near(d, x, z)) { const {off, past} = on(d, x, z); if (past <= .6 && off < d.width / 2 + 1.2) return Math.max(0, off - d.width / 2 + keep) } return 0 }
/** The ground to stand on. A deck ends within half a body of its side, or there would be a ledge outside the railing to be caught on. */
export function floor(x, z) {
  let y = height(x, z); for (const d of decks) if (near(d, x, z)) { const {off, past} = on(d, x, z); if (off <= d.width / 2 + .28) y = lerp(y, d.y, smooth(.35, 0, past)) }
  return y
}

// ---------------------------------------------------------------- where on the lap a place belongs
// How the land lies is given along the lap, so every place needs to know which part of the lap it is nearest to.
let closest
const COARSE = 16, NW = COLS * T / COARSE, NH = ROWS * T / COARSE
function nearest() {
  closest = new Float32Array(NW * NH); const p = lap.path
  for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) { const x = X0 + (i + .5) * COARSE, z = Z0 + (j + .5) * COARSE; let s = 0, d = 1e12; for (let k = 0; k < p.length; k += 16) { const e = (p[k][0] - x) ** 2 + (p[k][1] - z) ** 2; if (e < d) d = e, s = k } closest[j * NW + i] = s }
}
/** Metres round the lap at the point of the trail nearest to a place. */
export function lapNear(x, z) { if (!closest) nearest(); return closest[clamp((z - Z0) / COARSE | 0, 0, NH - 1) * NW + clamp((x - X0) / COARSE | 0, 0, NW - 1)] }
/** How the country is at some distance round the lap: see `nature` in tools/world.py. Between two marks it changes little by little. */
export function nature(s) {
  const n = lap.nature; if (!n?.length) return {}; let i = n.findIndex(m => m.s > s); if (i < 1) return i ? n.at(-1) : n[0]
  const a = n[i - 1], b = n[i], t = (s - a.s) / (b.s - a.s), o = {}; for (const k in a) o[k] = typeof a[k] === 'number' ? lerp(a[k], b[k] ?? a[k], t) : t < .5 ? a[k] : b[k]; return o
}
/** One of nature's numbers at a place, without steps between the parts of the lap. */
export function natural(key, x, z) {
  if (!closest) nearest(); const list = natural[key] ??= Float32Array.from({length: Math.ceil(lap.path.length / 16) + 1}, (_, i) => nature(i * 16)[key] ?? 0)
  const u = clamp((x - X0) / COARSE - .5, 0, NW - 1.001), v = clamp((z - Z0) / COARSE - .5, 0, NH - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NW + i, at = n => list[closest[n] / 16 | 0]
  return lerp(lerp(at(k), at(k + 1), a), lerp(at(k + NW), at(k + NW + 1), a), b)
}

// ---------------------------------------------------------------- what grows on the ground
export const COVER = T * 2 // half-metre cells in a tile
/** R grass, G wet mud, B shade at the foot of trunks, A long grass. Made once for each tile, with the trees that stand near it. */
export function buildCover(t, list) {
  const c = t.cover = new Uint8Array(COVER * COVER * 4), {from} = list, stand = []
  for (let j = Math.max(0, t.j - 1); j <= Math.min(ROWS - 1, t.j + 1); j++) for (let i = Math.max(0, t.i - 1); i <= Math.min(COLS - 1, t.i + 1); i++) for (let k = from[j * COLS + i]; k < from[j * COLS + i + 1]; k++) stand.push(list[k])
  const corner = key => { const [p, q, r, s] = [[0, 0], [T, 0], [0, T], [T, T]].map(([a, b]) => natural(key, t.x + a, t.z + b)); return (a, b) => lerp(lerp(p, q, a), lerp(r, s, a), b) }, greens = corner('green'), roughs = corner('rough')
  for (let j = 0; j < COVER; j++) for (let i = 0; i < COVER; i++) {
    const x = t.x + i / 2 + .25, z = t.z + j / 2 + .25, p = pathDistance(x, z), w = wet(x, z), u = canopy(x, z), k = (j * COVER + i) * 4, green = greens(i / COVER, j / COVER), rough = roughs(i / COVER, j / COVER)
    const n = noise(x * .11, z * .11) * .6 + noise(x * .43 + 7, z * .43) * .4, bare = (1 - lawn(x, z)) * (1 - smooth(-.5, .5, reeds(x, z))) * smooth(-.2, .5, paving(x, z))
    // Grass hugs the trail edge and the damp ground near water. Under dense paperbarks there is only litter.
    const edge = smooth(1.35, 2.1, p) * smooth(6.5, 2.6, p) * smooth(.36, .56, n + green)
    const damp = smooth(.1, .8, w) * smooth(7, 2.2, w) * smooth(.25, .45, n) * smooth(1.2, 1.9, p)
    const open = smooth(4, 1.5, u) * lerp(smooth(.3, .5, n), 1, rough) * smooth(1.3, 2, p), long = grows.long(x, z) * smooth(1.2, 1.7, p) * smooth(-.4, .1, w), sprout = grows.cover(x, z)
    c[k] = 255 * clamp(Math.max(edge, damp, open, long, sprout)) * bare
    c[k + 1] = 255 * smooth(1.2, -.2, w)
    c[k + 3] = 255 * long * bare
  }
  for (const q of stand) {
    const r = .55 + q.h * .045, i0 = (q.x - t.x) * 2, j0 = (q.z - t.z) * 2, m = Math.ceil(r * 4); if (i0 < -m - 1 || j0 < -m - 1 || i0 > COVER + m + 1 || j0 > COVER + m + 1) continue
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
      const a = Math.round(i0) + i, b = Math.round(j0) + j; if (a < 0 || b < 0 || a >= COVER || b >= COVER) continue
      const d = Math.hypot(a - i0, b - j0) / 2, k = (b * COVER + a) * 4 + 2; c[k] = Math.max(c[k], 235 * Math.exp(-d * d / (r * r)))
    }
  }
}
const under = (x, z, c) => { const i = Math.floor((x - X0) / T), j = Math.floor((z - Z0) / T), t = i >= 0 && j >= 0 && i < COLS && j < ROWS ? store[j * COLS + i] : undefined; return t?.cover ? t.cover[(Math.floor((z - t.z) * 2) * COVER + Math.floor((x - t.x) * 2)) * 4 + c] / 255 : 0 }
export const grass = (x, z) => under(x, z, 0), tall = (x, z) => under(x, z, 3)
