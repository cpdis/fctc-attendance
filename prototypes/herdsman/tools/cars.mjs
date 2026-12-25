// The bodies of the cars. Each is described the way a blueprint does it: the outline from the side, how wide it is at every height,
// and how its nose and tail curve when seen from above. From that come half a body as a clean net of points with true normals
// (data/cars.bin; the other half is its mirror image) and one picture with everything that lies in the skin of all of them: glass,
// black trim, lamps, gaps and wheel arches, drawn from the side, the front and the back (textures/cars.webp).
//   node tools/cars.mjs            both
//   node tools/cars.mjs --mesh     the bodies only
// x runs to the nose, y up and z to the right. Metres, with the ground at 0. No maker's names or badges.
import {writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
/** A smooth function through a few points that never overshoots them. */
function through(pts) {
  const n = pts.length, X = pts.map(p => p[0]), Y = pts.map(p => p[1]), d = X.slice(1).map((x, i) => (Y[i + 1] - Y[i]) / (x - X[i])), m = X.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]))
  return x => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, u = t * t * (3 - 2 * t); return Y[i] * (1 - u) + Y[i + 1] * u + h * (m[i] * t * (1 - t) ** 2 - m[i + 1] * t * t * (1 - t)) }
}
/** A smooth closed outline. A third number marks a corner that stays sharp. */
function outline(pts) {
  const out = [], n = pts.length, dist = (a, b) => Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])) + 1e-6
  for (let i = 0; i < n; i++) {
    const b = pts[i], c = pts[(i + 1) % n], a = b[2] ? [2 * b[0] - c[0], 2 * b[1] - c[1]] : pts[(i + n - 1) % n], d = c[2] ? [2 * c[0] - b[0], 2 * c[1] - b[1]] : pts[(i + 2) % n]
    const t0 = 0, t1 = dist(a, b), t2 = t1 + dist(b, c), t3 = t2 + dist(c, d), N = Math.max(2, Math.ceil(Math.hypot(b[0] - c[0], b[1] - c[1]) / .035))
    for (let k = 0; k < N; k++) { const t = t1 + (t2 - t1) * k / N, mix = (p, q, u, v) => [0, 1].map(j => (p[j] * (v - t) + q[j] * (t - u)) / (v - u)), A = mix(a, b, t0, t1), B = mix(b, c, t1, t2), C = mix(c, d, t2, t3), D = mix(A, B, t0, t2), E = mix(B, C, t1, t3); out.push(mix(D, E, t1, t2)) }
  }
  return out
}
/** How far a point is outside an outline. Less than nothing means inside. */
function outside(poly, x, y) {
  let d = 1e9, odd = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[j], [bx, by] = poly[i], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12), 0, 1), px = wx - ex * t, py = wy - ey * t; d = Math.min(d, px * px + py * py); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) odd = !odd }
  return odd ? -Math.sqrt(d) : Math.sqrt(d)
}
const both = (a, b, r) => { const h = Math.max(r - Math.abs(a - b), 0) / r; return Math.max(a, b) + h * h * r * .25 }

// side: the outline along the middle, nose to the right, starting at the back under the bumper. wide: half the width by height, where 0 is
// the sill, 1 the foot of the windows and 2 the roof. sweep: how far the nose falls back toward the sides. narrow: the plan again, by length.
export const CARS = {
  van: {
    wheels: [1.36, -1.322], r: .317, arch: .368, tyre: .195, track: .79, belt: [[-2.2, 1.09], [-.2, 1.075], [.95, 1.05], [2.2, .96]], base: .24, roof: 1.82, stations: 46, rows: [9, 6], cols: 7, round: .20, crown: [.035, .10],
    side: [[-2.12, .27, 1], [-2.185, .34], [-2.20, .48], [-2.19, .62], [-2.17, .9], [-2.14, 1.3], [-2.095, 1.62], [-2.04, 1.735], [-1.92, 1.785], [-1.5, 1.815], [-.9, 1.825], [-.45, 1.805], [-.12, 1.745], [.2, 1.635], [.55, 1.455], [.9, 1.252], [1.165, 1.098, 1], [1.24, 1.085], [1.45, 1.050], [1.7, .998], [1.9, .938], [2.03, .882], [2.105, .818], [2.15, .74], [2.195, .64], [2.215, .52], [2.205, .40], [2.15, .28], [2.05, .23, 1], [1.0, .235], [-1.0, .235]],
    wide: [[0, .838], [.10, .866], [.35, .888], [.62, .893], [.88, .888], [1.0, .878], [1.05, .868], [1.4, .828], [1.8, .768], [2.05, .72], [2.3, .66]],
    sweep: [[0, 0], [.3, .015], [.5, .055], [.65, .115], [.76, .19], [.84, .27], [.90, .36]], fall: [[0, 0], [.5, .012], [.7, .035], [.82, .08], [.9, .13]], narrow: [[-2.2, .955], [-1.9, .985], [-1.2, 1], [1.2, 1], [1.6, .992], [1.9, .965], [2.2, .92]]
  },
  sedan: {
    wheels: [1.42, -1.36], r: .325, arch: .362, tyre: .205, track: .78, belt: [[-2.3, .985], [-1.4, .965], [0, .925], [1.1, .885], [2.3, .75]], base: .22, roof: 1.44, stations: 42, rows: [7, 5], cols: 6, round: .13, crown: [.045, .10],
    side: [[-2.20, .27, 1], [-2.27, .36], [-2.30, .52], [-2.285, .70], [-2.255, .88], [-2.215, .985], [-2.12, 1.025], [-1.9, 1.042], [-1.70, 1.052, 1], [-1.5, 1.155], [-1.2, 1.290], [-.9, 1.380], [-.55, 1.428], [-.15, 1.440], [.12, 1.418], [.36, 1.348], [.7, 1.182], [1.08, .965, 1], [1.25, .935], [1.6, .885], [1.95, .808], [2.17, .738], [2.285, .67], [2.34, .57], [2.35, .46], [2.32, .33], [2.22, .21, 1], [1.0, .20], [-1.0, .20]],
    wide: [[0, .815], [.12, .855], [.35, .888], [.6, .896], [.82, .892], [.95, .876], [1.0, .858], [1.04, .826], [1.35, .755], [1.7, .665], [1.95, .60], [2.3, .52]],
    sweep: [[0, 0], [.3, .02], [.5, .07], [.65, .15], [.76, .25], [.84, .36], [.90, .48]], fall: [[0, 0], [.4, .015], [.6, .05], [.74, .12], [.84, .22], [.9, .31]], narrow: [[-2.3, .93], [-1.9, .97], [-1.2, 1], [1.2, 1], [1.7, .985], [2.0, .96], [2.35, .92]]
  },
  hatch: {
    wheels: [1.33, -1.29], r: .316, arch: .352, tyre: .205, track: .775, belt: [[-2.0, 1.03], [-1.2, .985], [0, .935], [1.05, .895], [2.2, .78]], base: .22, roof: 1.47, stations: 40, rows: [7, 5], cols: 6, round: .13, crown: [.045, .10],
    side: [[-1.95, .27, 1], [-2.01, .36], [-2.03, .52], [-2.02, .70], [-1.985, .85], [-1.93, .98], [-1.80, 1.20], [-1.67, 1.355, 1], [-1.55, 1.392], [-1.2, 1.437], [-.7, 1.468], [-.25, 1.468], [.03, 1.44], [.28, 1.365], [.62, 1.195], [1.0, .985, 1], [1.18, .958], [1.5, .91], [1.82, .838], [2.02, .765], [2.13, .69], [2.19, .58], [2.20, .46], [2.17, .33], [2.08, .21, 1], [1.0, .20], [-1.0, .20]],
    wide: [[0, .81], [.12, .85], [.35, .884], [.6, .893], [.82, .888], [.95, .872], [1.0, .855], [1.04, .825], [1.35, .765], [1.7, .685], [1.95, .625], [2.3, .54]],
    sweep: [[0, 0], [.3, .02], [.5, .07], [.65, .15], [.76, .25], [.84, .36], [.90, .48]], fall: [[0, 0], [.4, .015], [.6, .05], [.74, .11], [.84, .19], [.9, .27]], narrow: [[-2.05, .93], [-1.7, .97], [-1.1, 1], [1.1, 1], [1.6, .985], [1.9, .96], [2.2, .92]]
  },
  wagon: {
    wheels: [1.37, -1.33], r: .352, arch: .398, tyre: .225, track: .795, belt: [[-2.3, 1.16], [-1.4, 1.115], [0, 1.075], [1.1, 1.045], [2.3, .95]], base: .28, roof: 1.68, stations: 42, rows: [7, 5], cols: 6, round: .15, crown: [.04, .10],
    side: [[-2.18, .36, 1], [-2.26, .46], [-2.285, .62], [-2.275, .82], [-2.235, 1.02], [-2.16, 1.20], [-2.03, 1.42], [-1.93, 1.545, 1], [-1.8, 1.60], [-1.4, 1.648], [-.8, 1.682], [-.3, 1.680], [.02, 1.650], [.28, 1.565], [.62, 1.385], [1.02, 1.152, 1], [1.2, 1.128], [1.55, 1.088], [1.88, 1.022], [2.07, .945], [2.17, .86], [2.235, .74], [2.255, .60], [2.23, .44], [2.13, .29, 1], [1.0, .28], [-1.0, .28]],
    wide: [[0, .845], [.12, .885], [.35, .918], [.6, .925], [.82, .920], [.95, .902], [1.0, .885], [1.04, .855], [1.35, .80], [1.7, .73], [1.95, .675], [2.3, .59]],
    sweep: [[0, 0], [.3, .02], [.5, .06], [.65, .13], [.76, .21], [.86, .33], [.93, .45]], fall: [[0, 0], [.4, .012], [.6, .04], [.74, .09], [.86, .18], [.93, .25]], narrow: [[-2.3, .94], [-1.9, .975], [-1.2, 1], [1.2, 1], [1.7, .985], [2.0, .96], [2.3, .925]]
  },
  ute: {
    wheels: [1.58, -1.57], r: .375, arch: .432, tyre: .245, track: .80, belt: [[-2.7, 1.13], [-1.2, 1.125], [0, 1.115], [1.1, 1.09], [2.6, 1.0]], base: .34, roof: 1.79, stations: 46, rows: [7, 5], cols: 6, round: .13, crown: [.035, .08],
    side: [[-2.66, .44, 1], [-2.72, .52], [-2.735, .66], [-2.70, .72], [-2.685, .90], [-2.67, 1.08], [-2.64, 1.135, 1], [-2.2, 1.14], [-1.24, 1.14, 1], [-1.16, 1.40], [-1.07, 1.675], [-.97, 1.735], [-.6, 1.775], [-.2, 1.782], [.10, 1.755], [.34, 1.675], [.66, 1.475], [1.04, 1.20, 1], [1.2, 1.178], [1.6, 1.145], [2.0, 1.092], [2.22, 1.03], [2.35, .94], [2.42, .82], [2.45, .68], [2.43, .50], [2.33, .36, 1], [1.0, .34], [-1.0, .34]],
    wide: [[0, .85], [.12, .888], [.35, .918], [.6, .925], [.85, .920], [.97, .908], [1.0, .895], [1.04, .868], [1.35, .815], [1.7, .745], [1.95, .69], [2.3, .60]],
    sweep: [[0, 0], [.3, .02], [.5, .06], [.65, .12], [.76, .19], [.86, .30], [.93, .42]], fall: [[0, 0], [.7, .008], [.86, .03], [.93, .06]], narrow: [[-2.75, .965], [-2.3, .985], [-1.5, 1], [1.2, 1], [1.8, .985], [2.15, .96], [2.5, .925]]
  }
}

function body(c) {
  const poly = outline(c.side), belt = through(c.belt), wide = through(c.wide), sweep = through(c.sweep), fall = through(c.fall), narrow = through(c.narrow), tail = Math.min(...poly.map(p => p[0])), nose = Math.max(...poly.map(p => p[0]))
  // The nose is swept back in full, the screen less and the middle of the car not at all; the tail the same in its own measure.
  const fore = x => ease(-.35, 1.15, x), aft = x => ease(tail + 1.5, tail + .3, x), along = (x, z) => { let s = x; const a = sweep(z), b = fall(z); for (let i = 0; i < 6; i++) s = x + a * fore(s) - b * aft(s); return s }, place = (s, z) => s - sweep(z) * fore(s) + fall(z) * aft(s)
  const half = (x, y) => { const b = belt(x), t = y < b ? (y - c.base) / (b - c.base) : 1 + (y - b) / (c.roof - b); let w = wide(t) * narrow(x); for (const a of c.wheels) { const q = Math.hypot(x - a, y - c.r - .01); if (y > .1) w += .013 * Math.exp(-(((q - c.arch - .012) / .045) ** 2)) * (q > c.arch - .02 ? 1 : 0) } const l = b - .30 * (b - c.base); return w + .006 * Math.exp(-(((y - l) / .05) ** 2)) * ease(nose - .5, nose - 1.1, x) * ease(tail + .2, tail + .7, x) }
  const f = (x, y, z) => { const s = along(x, z), crown = s > .9 ? lerp(c.crown[0], c.crown[1], ease(.9, 1.3, s)) : c.crown[0]; return both(outside(poly, s, y + crown * z * z * ease(c.base + .2, c.base + .55, y)), z - half(x, y), c.round * lerp(1, .72, ease(c.roof - .3, c.roof, y)) * ease(c.base - .2, c.base + .25, y) + .01) }
  const normal = (x, y, z) => { const h = .004, n = [f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), z < .002 ? 0 : f(x, y, z + h) - f(x, y, z - h)], l = Math.hypot(...n) || 1; return n.map(v => v / l) }
  const span = x => { let lo = 9, hi = -9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[j], [bx, by] = poly[i]; if (ax > x !== bx > x) { const y = ay + (by - ay) * (x - ax) / (bx - ax); lo = Math.min(lo, y); hi = Math.max(hi, y) } } return [lo, hi] }
  /** Goes out from inside the body along a line until the skin. `at(t)` is a point on the line. */
  const cast = (at, far) => { let a = 0, b = far; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; f(...at(m)) < 0 ? a = m : b = m } return at((a + b) / 2) }
  // More sections where the outline bends and round the wheels.
  const s0 = tail + .085, s1 = nose - .115, M = 600, w = [], top = Array.from({length: M + 1}, (_, i) => span(lerp(s0, s1, i / M))[1]); for (let i = 0; i <= M; i++) { const a = Math.max(1, Math.min(M - 1, i)), h = (s1 - s0) / M, bend = Math.abs(Math.atan((top[a + 1] - top[a]) / h) - Math.atan((top[a] - top[a - 1]) / h)) / h, x = lerp(s0, s1, i / M); w.push(1 + Math.min(14, bend * 1.0) + 1.0 * Math.exp(-(((x - s0) / .12) ** 2)) + 1.6 * Math.exp(-(((x - s1) / .16) ** 2))) }
  const soft = w.map((_, i) => { let s = 0, n = 0; for (let k = -12; k <= 12; k++) { const v = w[i + k]; if (v !== undefined) { s += v * (13 - Math.abs(k)); n += 13 - Math.abs(k) } } return s / n }), sum = [0]; for (let i = 1; i <= M; i++) sum.push(sum[i - 1] + (soft[i] + soft[i - 1]) / 2)
  const N = c.stations, X = Array.from({length: N}, (_, k) => { const g = sum[M] * k / (N - 1); let i = 1; while (i < M && sum[i] < g) i++; return lerp(s0, s1, (i - 1 + (g - sum[i - 1]) / (sum[i] - sum[i - 1])) / M) })
  const [lowRows, highRows] = c.rows, FAN = 5, K = c.cols, pts = [], put = p => { const n = normal(...p); pts.push([p, n]) }
  const section = s => {
    const [lo, hi] = span(s), rho = Math.min(.15, (hi - lo) * .3), y1 = hi - rho - .02, b = Math.min(belt(s) - .012, y1 - .05), out = [], push = at => out.push(cast(at, 1.3))
    for (let j = 0; j < lowRows; j++) { const t = j / (lowRows - 1), y = lerp(lo + .004, b, t ** .9); push(d => [place(s, d), y, d]) }
    for (let j = 1; j <= highRows; j++) { const y = lerp(b, y1, (j / highRows) ** 1.15); push(d => [place(s, d), y, d]) }
    const zc = Math.max(.2, out.at(-1)[2] - rho * .9); for (let j = 1; j <= FAN; j++) { const a = j / (FAN + 1) * Math.PI / 2; push(d => { const z = zc + Math.cos(a) * d; return [place(s, z), y1 + Math.sin(a) * d, z] }) }
    for (let k = 0; k < K; k++) { const z = zc * (1 - k / (K - 1)); push(d => [place(s, z), y1 + d, z]) } return out
  }
  const all = X.map(section); for (const r of all) for (const p of r) put(p)
  // Nose and tail close the ends: rows go on from the rows of the side, columns from those of the top.
  const J = lowRows + highRows + 2, P = lowRows + highRows + FAN + K, C = P - 1 - J
  for (const [r, way] of [[all.at(-1), 1], [all[0], -1]]) for (let j = 0; j < J; j++) for (let k = 1; k <= C; k++) { // k counts from the side to the middle
    const T = r[J + k], q = r[j], v = (q[1] - r[0][1]) / (r[J][1] - r[0][1]), y = r[0][1] + (T[1] - r[0][1]) * v, z = T[2] * q[2] / r[J][2]; put(cast(d => [way > 0 ? nose - .9 + d : tail + .9 - d, y, z], 1.3))
  }
  return {pts, meta: {stations: N, side: lowRows + highRows, section: P, corner: J, tail: +tail.toFixed(3), nose: +nose.toFixed(3), half: +Math.max(...pts.map(p => p[0][2])).toFixed(3), top: +Math.max(...pts.map(p => p[0][1])).toFixed(3)}}
}

const names = Object.keys(CARS), made = names.map(n => body(CARS[n]))
// Where each car lies on the picture, in texels: the side, then the front and the back, half of each.
const SIZE = 2048, sheet = {}; { let y = 4; names.forEach((n, i) => { const m = made[i].meta, k = n === 'van' ? 3.15e-3 : 4.7e-3, h = Math.ceil((m.top + .03) / k), side = Math.ceil((m.nose - m.tail + .06) / k), half = Math.ceil((m.half + .04) / k); sheet[n] = {k, y, h, side: [4, side], front: [side + 12, half], back: [side + half + 20, half], x0: m.tail - .03}; y += h + 8; if (y > SIZE) throw new Error('the picture is full: ' + y) }) }
const head = {}, pos = [], nor = []; let first = 0
names.forEach((n, i) => { const c = CARS[n], {pts, meta} = made[i], u = v => +(v / SIZE).toFixed(6), s = sheet[n]; head[n] = {...meta, first, count: pts.length, wheels: c.wheels, r: c.r, arch: c.arch, tyre: c.tyre, track: c.track, belt: through(c.belt)(0), base: c.base, chart: {k: u(1 / s.k), y: u(s.y + s.h), side: u(s.side[0]), x0: s.x0, front: u(s.front[0]), back: u(s.back[0])}}; first += pts.length; for (const [p, q] of pts) { pos.push(...p.map(v => Math.round(v * 1e4))); nor.push(...q.map(v => Math.round(v * 127))) } })
let text = JSON.stringify(head); while (text.length % 4) text += ' '
const size = Buffer.alloc(4); size.writeUInt32LE(text.length); writeFileSync(join(root, 'data/cars.bin'), Buffer.concat([size, Buffer.from(text), Buffer.from(Int16Array.from(pos).buffer), Buffer.from(Int8Array.from(nor).buffer)]))
console.log('data/cars.bin', first, 'points', names.map((n, i) => `${n} ${made[i].pts.length} ${(made[i].meta.nose - made[i].meta.tail).toFixed(2)}x${(made[i].meta.half * 2).toFixed(2)}x${made[i].meta.top}`).join(', '))

if (!process.argv.includes('--mesh')) {
  const {chromium} = createRequire(import.meta.url)('playwright'), {draw} = await import('./cars-skin.js'), b = await chromium.launch(), p = await b.newPage()
  const url = await p.evaluate(([code, sheet, cars, made, size]) => { const c = Object.assign(document.createElement('canvas'), {width: size, height: size}), g = c.getContext('2d'); g.fillStyle = '#0000ff'; g.fillRect(0, 0, size, size); const draw = (0, eval)('(' + code + ')'); for (const n in sheet) draw(g, n, sheet[n], cars[n], made[n]); return c.toDataURL('image/webp', 1) }, [draw.toString(), sheet, CARS, Object.fromEntries(names.map((n, i) => [n, made[i].meta])), SIZE])
  await b.close(); const px = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(join(root, 'textures/cars.webp'), px); console.log('textures/cars.webp', (px.length / 1024).toFixed(0), 'KB')
}
