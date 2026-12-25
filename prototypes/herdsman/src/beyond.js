// The real surroundings of the lake out to 9 km, baked by tools/beyond.py: land heights, colours, trees, buildings and poles. All in world metres.
import * as THREE from 'three'
import {unzlibSync} from 'fflate'
import text from '../data/beyond.json'
import {COLS, ROWS, T, X0, Z0, bytes, clamp, known as inside, lay, lerp, random, smooth} from './world.js'

export const B = JSON.parse(text), tones = {}
/** The middle of the lake. The blocks far things are drawn in lie round it: eight slices from north, clockwise, each in two lengths. tools/beyond.py sorts by them. */
export const MIDDLE = [-600, 450], SECTORS = 8, NEARER = 2300
export const block = (x, z) => { const dx = x - MIDDLE[0], dz = z - MIDDLE[1]; return Math.floor((Math.atan2(dx, -dz) / 6.283185307 + 1) % 1 * SECTORS) % SECTORS * 2 + (Math.hypot(dx, dz) > NEARER ? 1 : 0) }
let ground, kind
async function red(base64) { // one number for each dot of a picture
  const im = await createImageBitmap(new Blob([bytes(base64)], {type: 'image/png'}), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'}), c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(im, 0, 0)
  const p = g.getImageData(0, 0, im.width, im.height).data, out = new Uint8Array(p.length / 4); for (let i = 0; i < out.length; i++) out[i] = p[i * 4]; return out
}
/** What people have mown or laid round the lake, every 4 m: R lawn, G the lake path, B paving, each from nothing to all of the square. */
function laid() {
  const w = COLS * 16, h = ROWS * 16, a = unzlibSync(bytes(B.laid)), px = new Uint8Array(w * h * 4), t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat); for (let k = 0; k < w * h; k++) for (let n = 0; n < 3; n++) px[k * 4 + n] = a[n * w * h + k] * 17
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t
}
/** Unpacked once, before anything asks for a height out here. */
export const unfold = () => unfold.done ??= (async () => {
  const picture = async b => {
    const im = await createImageBitmap(new Blob([bytes(b)], {type: 'image/webp'}), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'}), t = new THREE.Texture(im)
    t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t
  }
  const [g, k, far, near] = await Promise.all([red(B.ground), red(B.kind), picture(B.far), picture(B.near)]); kind = k; Object.assign(tones, {far, near, laid: laid()}); ground = g
})()
const FLAT = 1950 // metres from the middle of the lake. Nothing nearer has dropped, so that what stands there meets the near ground, which knows nothing of the round earth
/** How far the round earth has dropped away at a place, seen through air that bends light a little. The same for everybody, wherever you stand. */
export const drop = (x, z) => Math.max(0, (x - MIDDLE[0]) ** 2 + (z - MIDDLE[1]) ** 2 - FLAT * FLAT) / 1.48e7
const N = 300, STEP = B.r * 2 / N, W = COLS * T, D = ROWS * T, EASE = 130
/** Metres past the edge of the lake's own coarse map, or less than nothing on it. */
export const outside = (x, z) => Math.max(X0 - x, x - X0 - W, Z0 - z, z - Z0 - D)
/** Metres above the lake for bare ground anywhere, before the earth's curve: take drop(x, z) off it. On the lake's own map it is what `lay` says. */
export function lie(x, z) {
  const out = outside(x, z); if (out <= 0) return lay(x, z)
  const u = clamp((x + B.r) / STEP - .5, 0, N - 1.001), v = clamp((z + B.r) / STEP - .5, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i, y = lerp(lerp(ground[k], ground[k + 1], a), lerp(ground[k + N], ground[k + N + 1], a), b) * B.high
  return out > EASE ? y : lerp(lay(x, z), y, smooth(0, EASE, out))
}
/** 0 land, 1 open water, 2 reeds, anywhere. */
export function known(x, z) { if (outside(x, z) < 0) return inside(x, z); const [x0, z0, nx, nz] = B.lake, i = Math.floor((x - x0) / 5), j = Math.floor((z - z0) / 5); return i < 0 || j < 0 || i >= nx || j >= nz ? 0 : Math.round(kind[j * nx + i] / 100) }
/** One list from the file, as columns. Places come first, in half metres. */
export function columns(name) {
  const [n, ...packed] = B[name], kinds = {trees: 'ssbbb', homes: 'ssuubbub', poles: 'ssb'}[name]
  return packed.map((b, c) => { const u = unzlibSync(bytes(b)), a = new {s: Int16Array, u: Uint16Array, b: Uint8Array}[kinds[c]](u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)); for (let i = 1; i < n; i++) a[i] += a[i - 1]; return a })
}

let sheet
/** Eight tree shapes for the distance, made once from many small clumps of leaf. Red and green hold which way each spot faces, blue how open it is. */
export function atlas() {
  if (sheet) return sheet
  const S = 160, px = new Uint8Array(S * 8 * S * 4), R = random(41)
  for (let k = 0; k < 8; k++) {
    const tall = k > 5, gum = k > 3 && !tall, limbs = [], balls = [], lat = Float32Array.from({length: 1024}, R), grain = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, at = (p, q) => lat[(p & 31) + (q & 31) * 32]; return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v) }
    // A few boughs give the outline, and each carries its own bunch of leaf clumps with sky between them.
    for (let i = 0, n = gum ? 6 : tall ? 6 : 8; i < n; i++) { const a = i / n * 6.283 + R() * .8, q = i < 2 ? .15 : .75 + R() * .3; limbs.push([Math.cos(a) * q * (tall ? .36 : gum ? .6 : .56), (gum ? .66 : tall ? .52 : .52) + Math.sin(a) * q * (gum ? .22 : tall ? .36 : .28), (gum ? .22 : tall ? .22 : .28) * (.8 + R() * .5)]) }
    for (const [x, y, r] of limbs) for (let i = 0; i < 26; i++) { const a = R() * 6.283, q = Math.sqrt(R()) * r, s = .055 + R() * .06; balls.push([x + Math.cos(a) * q * 1.15, Math.max(.05, y + Math.sin(a) * q * .8), s * 1.25, s * .85]) }
    if (gum) for (let i = 0; i < 9; i++) balls.push([.02 + Math.sin(i) * .012, .03 + i * .055, .035, .05])
    for (let i = 0; i < (gum ? 12 : 26); i++) balls.push([(R() - .5) * (gum ? .7 : 1.1), .03 + R() * R() * .22, .09, .06]) // undergrowth, so nothing floats
    // Fit each tree to its picture, or the edge would cut its top off flat.
    const high = .96 / Math.max(...balls.map(b => b[1] + b[3] * 1.35)), wide = Math.min(1, .95 / Math.max(...balls.map(b => Math.abs(b[0]) + b[2] * 1.35))); for (const b of balls) { b[0] *= wide; b[2] *= wide; b[1] *= high; b[3] *= high }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = (i + .5) / S * 2 - 1, y = 1 - (j + .5) / S, f = grain(i * .42 + k * 9, j * .42) * .6 + grain(i * .9, j * .9 + k * 7) * .4, rough = .72 + .62 * f; let top = -9, e = [0, 0], cover = 0
      for (const [bx, by, rx, ry] of balls) { const u = (x - bx) / rx, v = (y - by) / ry, d = u * u + v * v; if (d > 3) continue; const g = Math.sqrt(d) * rough; if (g < 1) { const h = Math.sqrt(1 - g * g) * .8 + by; if (h > top) { top = h; e = [u, v] } } cover = Math.max(cover, smooth(1.12, .84, g)) }
      const o = ((S - 1 - j) * S * 8 + k * S + i) * 4; cover *= smooth(1, .93, Math.abs(x)) * smooth(1, .97, y)
      px[o] = (clamp(e[0] * .55 + x * .8, -1, 1) * .5 + .5) * 255 * cover; px[o + 1] = (clamp(e[1] * .5 + (y - .4) * 1.1, -1, 1) * .5 + .5) * 255 * cover; px[o + 2] = clamp(.12 + y * .62 + (top - y) * .5 + (f - .5) * .5) * 255 * cover; px[o + 3] = cover * 255
    }
  }
  const t = sheet = new THREE.DataTexture(px, S * 8, S, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}
