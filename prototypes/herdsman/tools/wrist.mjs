// Draws your own left arm with a running watch on it, seen from straight above, to data/wrist.webp:  node tools/wrist.mjs [dots per mm]
// A long sleeve with the cuff pulled over the hand, as you wear it at half past five, so it is anybody's arm. Two pictures under each other: what
// the open sky gives, and what a low sun adds from the right. src/watch.js puts them together for the hour. The screen of the watch stays black.
// It follows rays through a few simple shapes, in millimetres: x along the arm towards the hand, y towards twelve o'clock, z towards the eye.
import {spawnSync} from 'node:child_process'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
export const BOX = [-190, 78, -70, 44] // what the picture covers, in millimetres; the middle of the watch is at 0, 0
const DOTS = +(process.argv[2] ?? 5), [X0, X1, Y0, Y1] = BOX, W = Math.round((X1 - X0) * DOTS), H = Math.round((Y1 - Y0) * DOTS), GRID = 3
const {hypot, abs, max, min, sin, cos, sqrt, exp, floor, PI, atan2} = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s) }
const noise = (x, y) => { const i = floor(x), j = floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) }

/** Half the width of the arm, and half its thickness. */
const wide = x => x < 0 ? 28.5 + 13 * smooth(0, -170, x) : 28.5 + 9.5 * smooth(8, 62, x), thick = x => x < 0 ? 20 + 13 * smooth(0, -170, x) : 20 - 3 * smooth(8, 50, x)
/** Folds: gathered above the watch, where the sleeve is pushed up a little, and drawn tight over the back of the hand. */
const folds = (x, y) => {
  const up = smooth(-20, -28, x) * (.16 + .95 * exp(-(((x + 38) / 20) ** 2)) + .5 * exp(-(((x + 118) / 26) ** 2))), down = smooth(20, 27, x) * exp(-(((x - 28) / 10) ** 2)), bend = x + 9 * noise(y * .05 + 4, x * .02) + 11 * (noise(x * .03, y * .06) - .5) + .012 * y * y, some = smooth(.3, .75, noise(x * .055 + 7, y * .035 + 3))
  return up * (1.7 * some * sin(bend * .39) + .7 * (1 - some) * sin(bend * .7 + y * .12)) + down * .8 * sin(bend * .6) + 2.2 * (noise(x * .045 + 9, y * .06) - .5)
}
/** Towards the elbow the arm drops away from you. */
const drop = x => .0011 * min(0, x + 40) ** 2
const armAt = (x, y, z, plain) => { y += drop(x); const w = wide(x), h = thick(x), c = -h * .96, k = hypot(y / w, (z - c) / h); let d = (k - 1) * min(w, h) * .86; if (!plain && d < 6) d -= folds(x, y) * .62; return d }
const box = (x, y, z, a, b, c, r) => { const p = max(abs(x) - a + r, 0), q = max(abs(y) - b + r, 0), s = max(abs(z) - c + r, 0); return hypot(p, q, s) + min(max(abs(x) - a, abs(y) - b, abs(z) - c) + r, 0) - r }
const barrel = (r, z, R, z0, z1, round) => { const p = r - R + round, q = abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + round; return hypot(max(p, 0), max(q, 0)) + min(max(p, q), 0) - round }
const KNOBS = [[PI * .83, 0], [PI, 0], [PI * 1.17, 0], [PI * .17, 1], [-PI * .17, 0]], TOP = 14.2
const SLEEVE = 1, STRAP = 2, CASE = 3, RING = 4, GLASS = 5, KNOB = 6
let what = 0
/** How far it is to the nearest thing, and what that is. */
function far(x, y, z) {
  let d = armAt(x, y, z, false); what = SLEEVE; const r = hypot(x, y)
  if (abs(x) < 32 && r < 60) {
    const on = armAt(x, y, z, true), s = hypot(max(max(on - 2.9, -(on + .5)) + .9, 0), max(abs(x) - 11.2 + .9, 0)) - .9 + (abs(x) < 9 && abs(abs(x) - 6.5) < .5 ? .25 : 0); if (s < d) d = s, what = STRAP
    const lug = box(abs(x) - 0, abs(y) - 20.5, z - 4.6, 12.6, 6.2, 4.4, 2.6); if (lug < d) d = lug, what = CASE
    const body = barrel(r, z, 23.6, 1, 12.4, 2.2); if (body < d) d = body, what = CASE
    // The ring round the glass: flat on top, bevelled to both sides.
    const ring = max(barrel(r, z, 22.7 - .55 * max(0, z - 12.6), 11, TOP, .5), 19 + .5 * max(0, z - 13) - r); if (ring < d) d = ring, what = RING
    const glass = barrel(r, z, 19.4, 9, 13.6 + .25 * (1 - (r / 19) ** 2), .1); if (glass < d) d = glass, what = GLASS
    for (const [a, big] of KNOBS) { const c = cos(a), q = sin(a), u = x * c + y * q, v = -x * q + y * c, k = hypot(max(hypot(v, z - 7.2) - 2.5 + .6, 0), max(abs(u - 23.8) - 2.6 - big * .3 + .6, 0)) - .6; if (k < d) d = k, what = KNOB }
  }
  return d
}
const normal = (x, y, z) => { const e = .06, a = far(x + e, y, z) - far(x - e, y, z), b = far(x, y + e, z) - far(x, y - e, z), c = far(x, y, z + e) - far(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l] }
const unit = v => { const l = hypot(...v); return v.map(c => c / l) }, SUN = unit([.72, .42, .5]), HALF = unit([SUN[0], SUN[1], SUN[2] + 1])
const shadow = (x, y, z) => { let k = 1, t = .5; for (let i = 0; i < 34 && t < 46; i++) { const d = far(x + SUN[0] * t, y + SUN[1] * t, z + SUN[2] * t); if (d < .01) return 0; k = min(k, d * 5 / t); t += clamp(d, .3, 5) } return smooth(0, 1, k) }
const open = (x, y, z, n) => { let o = 0; for (const [h, w] of [[.6, .5], [1.6, .34], [4, .22], [9, .13]]) o += w * max(0, h - far(x + n[0] * h, y + n[1] * h, z + n[2] * h)) / h; return clamp(1 - 1.15 * o) }
/** What a mirror would show of the sky: bright low down in the east, less overhead, dark where your own head and shoulders are. */
const sky = (x, y, z) => mix(.55, 1.5, smooth(-.4, .9, x)) * smooth(-.35, .3, z) * mix(1, .42, smooth(.72, .97, z)) * mix(.75, 1.1, smooth(-.6, .5, y)) + .05

/** The colour of a point: [what the sky gives, what the sun adds], each as red, green and blue. */
function shade(x, y, z, id) {
  const n = normal(x, y, z); let glint = 1, base = [.05, .05, .055], gloss = 24, shine = .05, cloth = 0, mirror = .03
  if (id === SLEEVE) { // a dark blue knit with a flat seam along it
    const knit = .5 + .5 * sin((y + 1.2 * noise(x * .4, y * .4)) * 7.2), purl = .5 + .5 * sin(x * 5.4 + (floor(y * 1.146) % 2) * PI), k = .80 + .22 * knit * purl + .16 * (noise(x * 2.3, y * 2.3) - .5) + .12 * (noise(x * .2, y * .2) - .5); base = [.031 * k, .043 * k, .066 * k]; cloth = 1; shine = .012; gloss = 6; mirror = 0
    y += drop(x); const seam = abs(y - 17.5 - .7 * sin(x * .05)), stitch = smooth(1.15, .85, seam) * (.5 + .5 * sin(x * 4.2 + y * 3)); n[1] += smooth(2, 1.2, seam) * .22 * Math.sign(y - 17.5); if (seam < 1.4) base = base.map(c => c * mix(.72, 2.1, stitch)); const hem = abs(x - 71); if (hem < 1) base = base.map(c => c * 1.7)
  } else if (id === STRAP) { base = [.022, .023, .025]; shine = .10; gloss = 14; mirror = .02 }
  else if (id === CASE) { const g = .92 + .16 * hash(floor(x * 9), floor(y * 9)); base = [.036 * g, .038 * g, .041 * g]; shine = .16; gloss = 20; mirror = .05 }
  else if (id === RING) { // brushed steel, with a stroke for every five minutes and a longer one at the quarters
    const a = atan2(x, y), r = hypot(x, y), t = ((a / (PI / 6)) % 1 + 1.5) % 1 - .5, i = ((Math.round(a / (PI / 6)) % 12) + 12) % 12, q = i % 3 === 0, off = abs(t) * PI / 6 * r, cut = r > (q ? 19.7 : 20.2) && r < 21.9 && off < (q ? .5 : .3); const g = .9 + .2 * noise(r * 14, 3); base = [.155 * g, .160 * g, .168 * g]; shine = .42; gloss = 26; glint = .12 + abs(sin(a + .53)) ** 5 * 1.1; mirror = .10 + .30 * abs(sin(a - .4)) ** 3; if (cut) { base = [.80, .78, .72]; mirror = 0; shine = 0 }
  } else if (id === GLASS) { base = [.004, .0045, .005]; shine = .9; gloss = 260; mirror = .035 }
  else if (id === KNOB) { base = [.17, .172, .18]; shine = .5; gloss = 30; mirror = .30 }
  const l = hypot(...n); n[0] /= l; n[1] /= l; n[2] /= l; const o = open(x, y, z, n), R = [2 * n[2] * n[0], 2 * n[2] * n[1], 2 * n[2] * n[2] - 1], up = .55 + .45 * n[2] + .18 * n[0] + .1 * n[1], rim = cloth * .05 * (1 - max(0, n[2])) ** 2
  const m = mirror * sky(...R) * (.4 + .6 * o), sky3 = base.map((c, i) => c * up * o * 1.35 + m * [.96, 1, 1.06][i] + rim * o * [.8, .95, 1.2][i])
  const face = max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]), s = face > 0 ? shadow(x + n[0] * .25, y + n[1] * .25, z + n[2] * .25) : 0, hot = shine * max(0, n[0] * HALF[0] + n[1] * HALF[1] + n[2] * HALF[2]) ** gloss * (cloth ? 1 : 2.2) * glint
  return [sky3, base.map(c => (c * mix(face, sqrt(face), cloth * .4) * 2.6 + hot + rim * 1.6 * face) * s)]
}

const out = Buffer.alloc(W * H * 2 * 4), code = v => Math.round(255 * clamp(v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)), t0 = Date.now()
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const sum = [0, 0, 0, 0, 0, 0]; let hits = 0
  for (let k = 0; k < GRID * GRID; k++) {
    const x = X0 + (i + (k % GRID + .5) / GRID) / DOTS, y = Y1 - (j + ((k / GRID | 0) + .5) / GRID) / DOTS; let z = 20, d = 1, id = 0; if (abs(y) > wide(x) + 4 && abs(y + drop(x)) > wide(x) + 4) continue
    for (let s = 0; s < 70 && z > -24; s++) { d = far(x, y, z); id = what; if (d < .012) break; z -= d * .8 } if (d >= .06) continue
    const [a, b] = shade(x, y, z, id); hits++; for (let c = 0; c < 3; c++) { sum[c] += a[c]; sum[c + 3] += min(1.4, b[c]) }
  }
  if (!hits) continue; for (const [row, from] of [[j, 0], [j + H, 3]]) { const q = (row * W + i) * 4; for (let c = 0; c < 3; c++) out[q + c] = code(sum[from + c] / hits); out[q + 3] = Math.round(255 * hits / GRID / GRID) }
}
const file = join(dirname(fileURLToPath(import.meta.url)), '../data/wrist.webp'), r = spawnSync('python3', ['-I', '-c', `import sys;from PIL import Image;Image.frombytes('RGBA',(${W},${H * 2}),sys.stdin.buffer.read()).save(sys.argv[1],quality=82,method=6)`, file], {input: out, maxBuffer: 1e9}); if (r.status) throw new Error(r.stderr.toString())
console.log(`${W} x ${H}, twice, in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
