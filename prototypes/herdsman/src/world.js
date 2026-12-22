// Place data for the stretch, in metres. +x is east, +z is south, y = 0 is the lake.
import data from '../data/stretch.json'
import * as THREE from 'three'

export {data}
export const HALF = data.half, SIZE = HALF * 2
export const DECK = .74 // height of the boards above the lake
export const START = data.start, END = data.end, BRIDGE = data.bridge, BRIDGE_S = data.bridgeAt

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

async function pixels(base64) {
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

let place, land
export const maps = {}
export async function load() {
  const [p, l, s] = await Promise.all([data.maps.place, data.maps.ground, data.maps.sun].map(pixels))
  place = p
  land = new Float32Array(SIZE * SIZE)
  for (let i = 0; i < land.length; i++) land[i] = (l[i * 4] * 256 + l[i * 4 + 1]) / 65535 * 6 - 2
  embank()
  maps.place = texture(p); maps.land = texture(l); maps.sun = texture(s)
}
function sample(read, x, z) {
  const u = clamp(x + HALF - .5, 0, SIZE - 1.001), v = clamp(z + HALF - .5, 0, SIZE - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * SIZE + i
  return lerp(lerp(read(k), read(k + 1), a), lerp(read(k + SIZE), read(k + SIZE + 1), a), b)
}
export const height = (x, z) => sample(k => land[k], x, z)
export const pathDistance = (x, z) => sample(k => place[k * 4] * .05, x, z)
export const canopy = (x, z) => sample(k => place[k * 4 + 1] * .1, x, z)
export const wet = (x, z) => sample(k => place[k * 4 + 2] * .1 - 12.75, x, z)

// Earth is banked up to the deck at both ends, so feet step from sand to timber on the level.
function embank() {
  for (const [ex, ez, side] of [[BRIDGE.x0, BRIDGE.z, 1], [BRIDGE.x1, BRIDGE.z, -1]]) for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) {
    const a = Math.round(ex + HALF) + i, b = Math.round(ez + HALF) + j, x = a - HALF + .5, z = b - HALF + .5, k = b * SIZE + a, p = place[k * 4] * .05, out = (x - ex) * side
    if (out < -.9) continue
    const t = smooth(11, 1, Math.hypot(x - ex, z - ez)) * smooth(4.2, 1.7, p); land[k] = Math.max(land[k], lerp(land[k], DECK - .05, t))
  }
}

// The trail, one point per metre.
function track(points) {
  const at = s => { const t = clamp(s, 0, points.length - 1.001), i = t | 0, f = t - i, a = points[i], b = points[i + 1]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)] }
  const heading = s => { const a = at(s - 2.5), b = at(s + 2.5); return Math.atan2(b[0] - a[0], -(b[1] - a[1])) } // clockwise from north
  return {at, heading, length: points.length - 1}
}
export const trail = track(data.path), hide = track(data.hide)
export const onDeck = (x, z) => x < BRIDGE.x0 && x > BRIDGE.x1 && Math.abs(z - BRIDGE.z) < BRIDGE.width / 2 + .15
export function floor(x, z) {
  if (Math.abs(z - BRIDGE.z) > 1.7) return height(x, z)
  const e = .35, a = smooth(BRIDGE.x0 + e, BRIDGE.x0, x) * smooth(BRIDGE.x1 - e, BRIDGE.x1, x)
  return lerp(height(x, z), DECK, a)
}

// What grows on the ground, at half-metre spacing. R grass, G wet mud, B shade at the foot of trunks, A path wear.
export const COVER = SIZE * 2
let cover
export function grass(x, z) {
  const i = clamp((x + HALF) * 2 | 0, 0, COVER - 1), j = clamp((z + HALF) * 2 | 0, 0, COVER - 1)
  return cover[(j * COVER + i) * 4] / 255
}
export function buildCover(trees) {
  cover = new Uint8Array(COVER * COVER * 4)
  for (let j = 0; j < COVER; j++) for (let i = 0; i < COVER; i++) {
    const x = i / 2 - HALF + .25, z = j / 2 - HALF + .25, p = pathDistance(x, z), w = wet(x, z), t = canopy(x, z), k = (j * COVER + i) * 4
    const n = noise(x * .11, z * .11) * .6 + noise(x * .43 + 7, z * .43) * .4
    // Grass hugs the trail edge and the damp ground near water. Under dense paperbarks there is only litter.
    const edge = smooth(1.35, 2.1, p) * smooth(6.5, 2.6, p) * smooth(.36, .56, n + (x < -6 ? .2 : 0))
    const damp = smooth(.1, .8, w) * smooth(7, 2.2, w) * smooth(.25, .45, n) * smooth(1.2, 1.9, p)
    const open = smooth(4, 1.5, t) * smooth(.3, .5, n) * smooth(1.3, 2, p)
    cover[k] = 255 * clamp(Math.max(edge, damp, open))
    cover[k + 1] = 255 * smooth(1.2, -.2, w)
    cover[k + 3] = 255 * noise(x * .7 + 31, z * .7)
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
  maps.cover = texture(cover, COVER)
}
export function trees() {
  const raw = new Int16Array(Uint8Array.from(atob(data.trees), c => c.charCodeAt(0)).buffer), out = []
  for (let i = 0; i < raw.length; i += 4) out.push({x: raw[i] / 50, z: raw[i + 1] / 50, h: raw[i + 2] / 100, kind: raw[i + 3]})
  return out
}
export const seasonSun = (() => { const [az, alt] = data.sun.map(v => v * Math.PI / 180); return new THREE.Vector3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)) })()
