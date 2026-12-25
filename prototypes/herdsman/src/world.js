// Place data for one stretch at a time, in metres. +x is east, +z is south, y = 0 is the lake, and the middle of the square is 0, 0.
import * as THREE from 'three'
import centre from '../data/centre.json'
import door from '../data/door.json'
import home from '../data/home.json'
import drain from '../data/drain.json'
import hill from '../data/hill.json'
import woods from '../data/woods.json'

const FILES = {door, drain, hill, centre, woods, home}
export const NAMES = Object.keys(FILES), ORDER = ['door', 'drain', 'hill', 'centre', 'woods', 'home'].filter(n => FILES[n])
/** What has to be known about a stretch before it is loaded: where it is, how far round the lap it starts, and its signs. */
export const glance = name => { const d = JSON.parse(FILES[name]); return {start: d.start, end: d.end, lap: d.lap, signs: d.signs, centre: d.centre} }
export const HALF = 260, SIZE = HALF * 2
export const DECK = .74 // height of the boards of the timber bridge above the lake
/** These change when another stretch is loaded. */
export let data, START, END, BRIDGE, trail, side, seasonSun, decks = []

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

export async function pixels(base64) {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0))
  const image = await createImageBitmap(new Blob([bytes], {type: 'image/png'}), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'})
  const c = document.createElement('canvas'); c.width = image.width; c.height = image.height
  const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(image, 0, 0)
  return g.getImageData(0, 0, c.width, c.height).data
}
function texture(px, n = SIZE) {
  const t = new THREE.DataTexture(new Uint8Array(px.buffer ?? px), n, n, THREE.RGBAFormat)
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true
  return t
}

let place, land, kind, sown
export const maps = {}
/** Reads one stretch. Everything that was built from the last one must be gone or about to go. */
export async function load(name) {
  data = JSON.parse(FILES[name]); const m = data.maps, [low, high] = data.range ?? [-2, 4], [p, l, s, k, c, g, q] = await Promise.all([m.place, m.ground, m.sun, m.kind, m.cloth, m.sown, m.pools].map(v => v && pixels(v)))
  START = data.start; END = data.end; BRIDGE = data.bridge ?? null; trail = track(data.path); side = data.side ? {...track(data.side.path), ...data.side, path: undefined} : null; seasonSun = compass(...data.sun)
  decks = (BRIDGE ? [{points: [[BRIDGE.x0, BRIDGE.z], [BRIDGE.x1, BRIDGE.z]], width: BRIDGE.width, y: DECK}] : []).concat(data.decks ?? [])
  place = p; kind = k; sown = g; for (let i = 0; i < p.length; i += 4) p[i + 3] = q ? q[i] : 0 // where water stands after rain
  if (k) for (let i = 0; i < k.length; i += 4) k[i + 3] = c[i] // what the paving is made of
  land = new Float32Array(SIZE * SIZE)
  for (let i = 0; i < land.length; i++) land[i] = (l[i * 4] * 256 + l[i * 4 + 1]) / 65535 * (high - low) + low
  embank(); for (const t of Object.values(maps)) t.dispose()
  for (let i = 0; i < land.length; i++) s[i * 4 + 3] = clamp(land[i] / 16) * 255 // how high the ground is, for light that depends on height above it
  maps.place = texture(p); maps.land = texture(l); maps.sun = texture(s); maps.kind = k ? texture(k) : texture(new Uint8Array([0, 0, 255, 0]), 1)
}
const compass = (az, alt) => { const k = Math.PI / 180; return new THREE.Vector3(Math.sin(az * k) * Math.cos(alt * k), Math.sin(alt * k), -Math.cos(az * k) * Math.cos(alt * k)) }
function sample(read, x, z) {
  const u = clamp(x + HALF - .5, 0, SIZE - 1.001), v = clamp(z + HALF - .5, 0, SIZE - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * SIZE + i
  return lerp(lerp(read(k), read(k + 1), a), lerp(read(k + SIZE), read(k + SIZE + 1), a), b)
}
export const height = (x, z) => sample(k => land[k], x, z)
export const pathDistance = (x, z) => sample(k => place[k * 4] * .05, x, z)
export const canopy = (x, z) => sample(k => place[k * 4 + 1] * .1, x, z)
export const wet = (x, z) => sample(k => place[k * 4 + 2] * .1 - 12.75, x, z)

/** Mown grass from 0 to 1, metres into a reed bed (negative outside it), and metres to the nearest paving (negative on it). */
export const lawn = (x, z) => kind ? sample(k => kind[k * 4] / 255, x, z) : 0
export const reeds = (x, z) => kind ? sample(k => kind[k * 4 + 1] / 8 - 16, x, z) : -16
export const paving = (x, z) => kind ? sample(k => kind[k * 4 + 2] / 32 - 4, x, z) : 4

/** Whether the paving here is concrete or pavers. Otherwise it is asphalt. */
export const concrete = (x, z) => !!kind && kind[(clamp(Math.floor(z + HALF), 0, SIZE - 1) * SIZE + clamp(Math.floor(x + HALF), 0, SIZE - 1)) * 4 + 3] >= 96
/** Whether this is a bed of bark mulch: paved on the map, soft underfoot. */
export const mulch = (x, z) => !!kind && paving(x, z) < 0 && kind[(clamp(Math.floor(z + HALF), 0, SIZE - 1) * SIZE + clamp(Math.floor(x + HALF), 0, SIZE - 1)) * 4 + 3] >= 224

/** What the baker asks for, from 0 to 1 at each metre: long grass, low shrubs and leafy cover. */
const sow = (c, x, z) => sown ? sample(k => sown[k * 4 + c] / 255, x, z) : 0
export const grows = {
  long: (x, z) => sow(0, x, z),
  shrub: (x, z) => sow(1, x, z), cover: (x, z) => sow(2, x, z)
}

// Earth is banked up to a deck at both ends, so feet step from sand to timber on the level.
function embank() {
  for (const d of decks) if (!d.over) for (const [e, f] of [[0, 1], [d.points.length - 1, d.points.length - 2]].slice(0, d.bank === 'start' ? 1 : 2)) {
    const [ex, ez] = d.points[e], l = Math.hypot(ex - d.points[f][0], ez - d.points[f][1]), ox = (ex - d.points[f][0]) / l, oz = (ez - d.points[f][1]) / l
    for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) {
      const a = Math.round(ex + HALF) + i, b = Math.round(ez + HALF) + j; if (a < 0 || b < 0 || a >= SIZE || b >= SIZE) continue
      const x = a - HALF + .5, z = b - HALF + .5, k = b * SIZE + a, p = place[k * 4] * .05, out = (x - ex) * ox + (z - ez) * oz
      if (out < -.9) continue
      const t = smooth(11, 1, Math.hypot(x - ex, z - ez)) * smooth(4.2, 1.7, p); land[k] = Math.max(land[k], lerp(land[k], d.y - .05, t))
    }
  }
}

// The trail, one point per metre.
function track(points) {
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
export function floor(x, z) {
  let y = height(x, z); for (const d of decks) if (near(d, x, z)) { const {off, past} = on(d, x, z); if (off <= d.width / 2 + .35) y = lerp(y, d.y, smooth(.35, 0, past)) }
  return y
}

// What grows on the ground, at half-metre spacing. R grass, G wet mud, B shade at the foot of trunks, A path wear.
export const COVER = SIZE * 2
let cover
export function grass(x, z) {
  const i = clamp((x + HALF) * 2 | 0, 0, COVER - 1), j = clamp((z + HALF) * 2 | 0, 0, COVER - 1)
  return cover[(j * COVER + i) * 4] / 255
}
export const tall = (x, z) => cover[(clamp((z + HALF) * 2 | 0, 0, COVER - 1) * COVER + clamp((x + HALF) * 2 | 0, 0, COVER - 1)) * 4 + 3] / 255
export function buildCover(trees) {
  cover = new Uint8Array(COVER * COVER * 4)
  for (let j = 0; j < COVER; j++) for (let i = 0; i < COVER; i++) {
    const x = i / 2 - HALF + .25, z = j / 2 - HALF + .25, p = pathDistance(x, z), w = wet(x, z), t = canopy(x, z), k = (j * COVER + i) * 4
    const n = noise(x * .11, z * .11) * .6 + noise(x * .43 + 7, z * .43) * .4, bare = kind ? (1 - lawn(x, z)) * (1 - smooth(-.5, .5, reeds(x, z))) * smooth(-.2, .5, paving(x, z)) : 1
    // Grass hugs the trail edge and the damp ground near water. Under dense paperbarks there is only litter.
    const edge = smooth(1.35, 2.1, p) * smooth(6.5, 2.6, p) * smooth(.36, .56, n + (BRIDGE ? x < -6 ? .2 : 0 : data.green ?? 0))
    const damp = smooth(.1, .8, w) * smooth(7, 2.2, w) * smooth(.25, .45, n) * smooth(1.2, 1.9, p)
    const open = smooth(4, 1.5, t) * lerp(smooth(.3, .5, n), 1, data.rough ?? 0) * smooth(1.3, 2, p), long = grows.long(x, z) * smooth(1.2, 1.7, p) * smooth(-.4, .1, w), sprout = grows.cover(x, z)
    cover[k] = 255 * clamp(Math.max(edge, damp, open, long, sprout)) * bare
    cover[k + 1] = 255 * smooth(1.2, -.2, w)
    cover[k + 3] = 255 * long * bare
  }
  for (const t of trees) {
    const r = .55 + t.h * .045, i0 = (t.x + HALF) * 2, j0 = (t.z + HALF) * 2, m = Math.ceil(r * 4)
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
      const a = Math.round(i0) + i, b = Math.round(j0) + j
      if (a < 0 || b < 0 || a >= COVER || b >= COVER) continue
      const d = Math.hypot(a - i0, b - j0) / 2, k = (b * COVER + a) * 4 + 2
      cover[k] = Math.max(cover[k], 235 * Math.exp(-d * d / (r * r)))
    }
  }
  maps.cover?.dispose(); maps.cover = texture(cover, COVER)
}
export function trees() {
  const raw = new Int16Array(Uint8Array.from(atob(data.trees), c => c.charCodeAt(0)).buffer), out = []
  for (let i = 0; i < raw.length; i += 4) out.push({x: raw[i] / 50, z: raw[i + 1] / 50, h: raw[i + 2] / 100, kind: raw[i + 3]})
  return out
}
