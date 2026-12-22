// The real surroundings of the lake out to 9 km, baked by tools/beyond.py and shared by every stretch: land heights, colours, trees, buildings and poles.
import * as THREE from 'three'
import text from '../data/beyond.json'
import {HALF, clamp, data, height, lerp, pixels, random, smooth} from './world.js'

export const B = JSON.parse(text), tones = {}
let ground, kind
const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0))
export const whole = b => b ? new Int16Array(bytes(b).buffer) : new Int16Array()
/** Unpacked once, before the first stretch is laid out. */
export async function unfold() {
  if (ground) return
  const red = p => Uint8Array.from({length: p.length / 4}, (_, i) => p[i * 4]), picture = async b => {
    const im = await createImageBitmap(new Blob([bytes(b)], {type: 'image/webp'}), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'}), t = new THREE.Texture(im)
    t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t
  }
  const [g, k, far, near] = await Promise.all([pixels(B.ground), pixels(B.kind), picture(B.far), picture(B.near)]); kind = red(k); Object.assign(tones, {far, near}); ground = red(g)
}
/** Where the middle of this stretch is, from the timber bridge. */
export const middle = () => data.centre ?? [0, 0]
/** The bit of a record that says it shows from this stretch. */
export const mine = () => 1 << B.order.indexOf(data.name ?? 'woods')
/** How far the round earth has dropped away, seen through air that bends light a little. */
export const drop = (x, z) => (x * x + z * z) / 1.48e7
const N = 300, STEP = B.r * 2 / N
/** Metres above the lake for bare ground anywhere, in the metres of this stretch. It meets the map of the stretch at its edges. */
export function lie(x, z) {
  const out = Math.max(Math.abs(x), Math.abs(z)); if (out < HALF - 1) return height(x, z)
  const [cx, cz] = middle(), u = clamp((x + cx + B.r) / STEP - .5, 0, N - 1.001), v = clamp((z + cz + B.r) / STEP - .5, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i, y = lerp(lerp(ground[k], ground[k + 1], a), lerp(ground[k + N], ground[k + N + 1], a), b) * B.high
  return out > HALF + 130 ? y : lerp(Math.max(.3, height(clamp(x, 1 - HALF, HALF - 1), clamp(z, 1 - HALF, HALF - 1))), y, smooth(HALF, HALF + 130, out))
}
/** What the finer map says: 0 land, 1 open water, 2 reeds. */
export function known(x, z) { const [cx, cz] = middle(), [x0, z0, nx, nz] = B.lake, i = Math.floor((x + cx - x0) / 5), j = Math.floor((z + cz - z0) / 5); return i < 0 || j < 0 || i >= nx || j >= nz ? 0 : Math.round(kind[j * nx + i] / 100) }
/** Goes through one list, handing over only what shows from this stretch. Places come first, and the last number carries the marks. */
export function records(name, size, each) { const raw = whole(B[name]), [cx, cz] = middle(), bit = mine(); for (let i = 0; i < raw.length; i += size) if (raw[i + size - 1] & bit) each(raw[i] * .3 - cx, raw[i + 1] * .3 - cz, ...raw.subarray(i + 2, i + size)) }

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
