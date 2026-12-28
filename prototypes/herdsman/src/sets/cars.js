// Cars: the white van at the corner of the shed, the ones that are parked and the two that go by. The bodies come from tools/cars.mjs
// as half a skin with true normals, and a picture (textures/cars.webp) says where in that skin there is glass, trim, a lamp or a gap, so
// a window or a wheel arch has a clean edge however near you stand. Wheels, mirrors, seats and the rest are put together here.
import * as THREE from 'three'
import bin from '../../data/cars.bin'
import {OUT, material} from '../light.js'
import {smooth} from '../world.js'
import {Kit, land} from './kit.js'

const BLACK = [.020, .020, .022], TRIM = [.034, .034, .037], RUBBER = [.022, .021, .021], ALLOY = [.36, .37, .39], CLOTH = [.075, .075, .080], PLATE = [.60, .60, .57]
// What a surface is made of. FRONT and BACK are the skin, which looks itself up in the picture: its lamps are clear or red.
const MATT = 0, FRONT = 1, BACK = 2, METAL = 3, GLOW = 4, MIRROR = 5, CABIN = 6, GLOSS = 7

let shapes = null
/** The five bodies: sizes, points and normals. */
export function bodies() {
  if (shapes) return shapes; const b = bin.slice(), n = new DataView(b.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), all = Object.values(head), total = all.reduce((s, h) => s + h.count, 0), p = new Int16Array(b.buffer, 4 + n, total * 3), q = new Int8Array(b.buffer, 4 + n + total * 6, total * 3)
  for (const h of all) { h.p = Float32Array.from(p.subarray(h.first * 3, (h.first + h.count) * 3), v => v * 1e-4); h.n = Float32Array.from(q.subarray(h.first * 3, (h.first + h.count) * 3), v => v / 127) } return shapes = head
}

/** Parts of cars, collected as in a Kit. What has glass in it is listed twice: once with the holes left open, once for the panes alone. */
export class Cars extends Kit {
  constructor() { super(); this.g = []; this.feet = [] }
  /** A round thing on an axle that points to the side `s`. Rows are [radius, how far out, tone, kind, round]; `round` runs the shading on into the next row. */
  wheelwork([x, y, z], s, rows, sides) {
    const seg = rows.slice(1).map((b, i) => { const a = rows[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l].map(v => -v) }) // [out from the axle, along it]
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i], b = rows[i + 1], blend = (j, k) => rows[j][4] && seg[k] ? seg[i].map((v, c) => v + seg[k][c]) : seg[i], na = blend(i, i - 1), nb = blend(i + 1, i + 1), o = this.p.length / 3
      for (let j = 0; j <= sides; j++) { const t = j / sides * 6.28319, c = Math.cos(t), q = Math.sin(t); for (const [r, n] of [[a, na], [b, nb]]) { const l = Math.hypot(...n) || 1; this.put([x + c * r[0], y + q * r[0], z + s * r[1]], [c * n[0] / l, q * n[0] / l, s * n[1] / l], a[2], 0, 0, a[3]) } }
      for (let j = 0; j < sides; j++) { const k = o + j * 2; this.i.push(k, k + 1, k + 3, k, k + 3, k + 2) }
    } return this
  }
  /** A smooth lump: a box with every edge rounded off. `p` above 2 squares it up. */
  lump(c, r, tone, kind, {p = 4, u = 10, v = 6, turn = 0} = {}) {
    const C = Math.cos(turn), S = Math.sin(turn), w = (a, e) => Math.sign(a) * Math.abs(a) ** e, o = this.p.length / 3
    for (let j = 0; j <= v; j++) for (let i = 0; i <= u; i++) { const a = i / u * 6.28319, e = (j / v - .5) * Math.PI, d = [w(Math.cos(e), 2 / p) * w(Math.cos(a), 2 / p), w(Math.sin(e), 2 / p), w(Math.cos(e), 2 / p) * w(Math.sin(a), 2 / p)], n = [w(Math.cos(e), 2 - 2 / p) * w(Math.cos(a), 2 - 2 / p) / r[0], w(Math.sin(e), 2 - 2 / p) / r[1], w(Math.cos(e), 2 - 2 / p) * w(Math.sin(a), 2 - 2 / p) / r[2]], l = Math.hypot(...n) || 1, x = d[0] * r[0], z = d[2] * r[2]; this.put([c[0] + x * C + z * S, c[1] + d[1] * r[1], c[2] - x * S + z * C], [(n[0] * C + n[2] * S) / l, n[1] / l, (-n[0] * S + n[2] * C) / l], tone, 0, 0, kind) }
    for (let j = 0; j < v; j++) for (let i = 0; i < u; i++) { const k = o + j * (u + 1) + i; this.i.push(k, k + 1, k + u + 2, k, k + u + 2, k + u + 1) } return this
  }
  meshes() {
    const geo = this.geometry(), pane = new THREE.BufferGeometry(); for (const k in geo.attributes) pane.setAttribute(k, geo.attributes[k]); pane.setIndex(this.g); const body = new THREE.Mesh(geo, paintwork()), glass = new THREE.Mesh(pane, windows()); glass.renderOrder = 3; glass.userData.soft = true; body.userData.cars = this.feet; // for tools/parked.mjs
    const out = [body, glass]
    if (this.feet.length) out.push(contact(this.feet)); return out
  }
}

/** The skin. A car that is only ever seen from across a street (`far` 1) or from afar (2) has fewer sections and rows. */
function skin(K, h, paint, far, tray) {
  const {stations: N, section: P, corner: J, chart: c} = h, C = P - 1 - J, seen = new Map(), at = i => [h.p[i * 3], h.p[i * 3 + 1], h.p[i * 3 + 2]], nor = i => [h.n[i * 3], h.n[i * 3 + 1], h.n[i * 3 + 2]]
  const belt = h.belt - .10, quad = (a, b, d, e) => {
    const q = [a, b, d, e], n = [0, 0, 0], m = [0, 0, 0]; for (const i of q) { nor(i).forEach((v, k) => n[k] += v / 4); at(i).forEach((v, k) => m[k] += v / 4) } const [ax, ay, az] = n.map(Math.abs), back = m[0] < -.4, deck = tray !== undefined && m[0] < tray && ay > .85
    const view = deck ? 3 : az > ax * 1.4 && az > ay * (n[1] < 0 ? .04 : ax < .2 && m[1] > h.belt + .3 ? .25 : .55) ? 0 : back ? 2 : 1, kind = deck ? MATT : back ? BACK : FRONT, open = !deck && m[1] > belt && !(ay > .985)
    for (const s of [1, -1]) {
      const v = q.map(i => { const key = i * 16 + view * 2 + (s > 0) + (kind === BACK ? 8 : 0); let o = seen.get(key); if (o === undefined) { const p = at(i), f = nor(i), low = .42 + .58 * smooth(.08, .66, p[1]), y = c.y - p[1] * c.k, u = view === 0 ? c.side + (p[0] - c.x0) * c.k : (view === 1 ? c.front : c.back) + p[2] * c.k; o = K.put([p[0], p[1], p[2] * s], [f[0] * low, f[1] * low, f[2] * low * s], deck ? TRIM : paint, u, y, kind); seen.set(key, o) } return o })
      const list = s > 0 ? [v[0], v[1], v[2], v[0], v[2], v[3]] : [v[0], v[2], v[1], v[0], v[3], v[2]]; K.i.push(...list); if (open) K.g.push(...list)
    }
  }
  const pick = (n, k) => { const o = []; for (let i = 0; i < n - 1; i += k) o.push(i); o.push(n - 1); return o }, X = pick(N, far + 1), R = far > 1 ? [...pick(J + 1, 2), ...pick(P - J, 2).slice(1).map(v => v + J)] : pick(P, 1)
  for (let i = 1; i < X.length; i++) for (let j = 1; j < R.length; j++) { const a = X[i - 1] * P, b = X[i] * P; quad(a + R[j - 1], b + R[j - 1], b + R[j], a + R[j]) }
  // The two ends. Their edge is the last section: rows are the side's, columns those of the top.
  const rows = R.filter(j => j <= J), cols = R.filter(j => j >= J).map(j => j - J); let o = N * P
  for (const [r, w] of [[N - 1, 1], [0, -1]]) { const cell = (j, k) => k === 0 ? r * P + j : j === J ? r * P + J + k : o + j * C + k - 1; for (let j = 1; j < rows.length; j++) for (let k = 1; k < cols.length; k++) { const q = [cell(rows[j - 1], cols[k - 1]), cell(rows[j - 1], cols[k]), cell(rows[j], cols[k]), cell(rows[j], cols[k - 1])]; quad(...w > 0 ? q : q.reverse()) } o += J * C }
}
/** The point of the skin nearest to a height and a distance from the middle, at the nose or the tail. */
export function skinAt(h, y, z, way) { let best = 1e9, x = 0; for (let i = 0; i < h.count; i++) { if ((h.p[i * 3] > 0) !== (way > 0)) continue; const e = (h.p[i * 3 + 1] - y) ** 2 + (h.p[i * 3 + 2] - z) ** 2 - h.p[i * 3] * way * .004; if (e < best) { best = e; x = h.p[i * 3] } } return x }
const sideAt = (h, x, y) => { let best = 1e9, z = 0; for (let i = 0; i < h.stations * h.section; i++) { const e = (h.p[i * 3] - x) ** 2 + (h.p[i * 3 + 1] - y) ** 2; if (e < best) { best = e; z = h.p[i * 3 + 2] } } return z }

function wheel(K, h, x, s, style, far) {
  const R = h.r, w = h.tyre / 2, z = s * (h.track - w + .035), n = [32, 18, 12][far], c = [x, R, z], rim = R * (style === 'steel' ? .625 : .665), T = RUBBER, M = MATT, well = [.014, .014, .015]
  K.wheelwork(c, s, far ? [[R - .015, -w, T, M], [R, 0, T, M, 1], [R - .02, w, T, M, 1], [rim, w - .01, T, M]] : [[R - .022, -w, T, M], [R - .003, -w * .82, T, M, 1], [R, 0, T, M, 1], [R - .004, w * .80, T, M, 1], [R - .018, w * .97, T, M, 1], [(R + rim) / 2 + .012, w + .006, T, M, 1], [rim + .010, w - .008, T, M, 1], [rim, w - .018, T, M]], n)
  if (far > 1) return void K.wheelwork(c, s, [[rim, w - .01, ALLOY.map(v => v * .45), METAL], [.0, w * .45, ALLOY.map(v => v * .22), METAL]], n)
  if (style === 'steel') { // pressed steel: a pale rim and dish with a ring of round holes, and a black cap
    const G = [.26, .255, .245], D = [.060, .057, .054], B = [.10, .097, .093]
    K.wheelwork(c, s, [[rim, w - .018, B, METAL, 1], [rim - .004, w - .010, B, METAL, 1], [rim - .012, w - .016, B, METAL, 1], [rim - .016, w - .052, D, METAL, 1], [rim - .022, w - .056, B, METAL, 1], [rim - .030, w - .052, G, METAL, 1], [rim - .064, w - .038, G, METAL, 1]], n); K.wheelwork(c, s, [[rim - .064, w - .038, G, METAL, 1], [rim - .090, w - .030, G, METAL, 1], [.080, w - .040, G, METAL, 1], [.070, w - .046, B, METAL, 1], [.056, w - .046, B, METAL], [.054, w - .022, BLACK, GLOSS], [.044, w - .012, BLACK, GLOSS, 1], [.001, w - .010, BLACK, GLOSS]], 16)
    const zz = z + s * (w - .0435); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28319 + .1, cx = x + Math.cos(a) * (rim - .048), cy = R + Math.sin(a) * (rim - .048); K.face(Array.from({length: 8}, (_, i) => [cx + Math.cos(i * .7854) * .0165, cy + Math.sin(i * .7854) * .0165, zz + s * .003 + s * (Math.cos(i * .7854 - a) * -.0068)]), [.008, .008, .008], MATT) }
    for (let k = 0; k < 5; k++) { const a = k * 1.25664 + .4; K.wheelwork([x + Math.cos(a) * .061, R + Math.sin(a) * .061, z], s, [[.013, w - .052, BLACK, GLOSS], [.012, w - .024, BLACK, GLOSS], [.001, w - .022, BLACK, GLOSS]], 6) }
  } else { // alloy: spokes over a dark well with the disc of the brake in it
    K.wheelwork(c, s, far ? [[rim, w - .010, ALLOY, METAL], [rim - .014, w - .012, ALLOY, METAL], [rim - .020, w - .09, well, MATT], [.074, w - .10, well, MATT]] : [[rim, w - .018, ALLOY, METAL, 1], [rim - .003, w - .008, ALLOY, METAL, 1], [rim - .014, w - .012, ALLOY, METAL, 1], [rim - .020, w - .060, well, MATT], [rim - .022, w - .10, well, MATT]], n); K.wheelwork(c, s, far ? [[.074, w - .034, ALLOY, METAL], [.001, w - .020, BLACK, GLOSS]] : [[rim - .022, w - .10, well, MATT], [.13, w - .11, [.10, .095, .09], METAL], [.075, w - .10, well, MATT], [.074, w - .034, ALLOY, METAL], [.050, w - .026, ALLOY, METAL], [.030, w - .022, [.05, .05, .052], GLOSS], [.001, w - .020, BLACK, GLOSS]], far ? 8 : 16)
    const count = style === 'ten' ? 10 : 5, tw = style === 'ten' ? [.012, .015] : style === 'wide' ? [.026, .040] : [.012, .014], arms = style === 'split' ? [-.17, .17] : [0]
    for (let k = 0; k < count; k++) for (const e of arms) { const a = k / count * 6.28319 + .31, p = (r, o, d) => { const g = a + e * Math.min(1, (r - .05) / .10); return [x + Math.cos(g) * r - Math.sin(g) * o, R + Math.sin(g) * r + Math.cos(g) * o, z + s * (w - d)] }, at = [[.060, tw[0], .026], [.125, tw[0] * 1.05, .018], [rim - .012, tw[1], .012]]
      for (let i = 0; i < 2; i++) { const [r0, o0, d0] = at[i], [r1, o1, d1] = at[i + 1]; K.face([p(r0, -o0 * .62, d0), p(r1, -o1 * .62, d1), p(r1, o1 * .62, d1), p(r0, o0 * .62, d0)], ALLOY, METAL); if (!far) for (const g of [-1, 1]) K.face([p(r0, g * o0 * .62, d0), p(r1, g * o1 * .62, d1), p(r1, g * o1, d1 + .035), p(r0, g * o0, d0 + .030)], ALLOY.map(v => v * .6), METAL) } }
  }
}
const STYLE = {van: 'steel', sedan: 'split', hatch: 'ten', wagon: 'wide', ute: 'split'}, TRAY = {ute: -1.20}
const STEER = {van: .21}
/** Turns whatever was added since `o` about an upright line through `c`: front wheels are seldom left straight. */
function turned(K, o, c, a) { const C = Math.cos(a), S = Math.sin(a), cx = K.o[0] + c[0] * K.cos + c[2] * K.sin, cz = K.o[2] - c[0] * K.sin + c[2] * K.cos; for (const [q, x0, z0] of [[K.p, cx, cz], [K.n, 0, 0]]) for (let i = o; i < q.length; i += 3) { const x = q[i] - x0, z = q[i + 2] - z0; q[i] = x0 + x * C + z * S; q[i + 2] = z0 - x * S + z * C } }
/** Where the mirrors, the handles, the wheel, the seats and the plates are. */
const FIT = {
  van: {mirror: [.735, 1.170, .125, .102, .108], arm: 1.050, handles: [[-.055, .878]], black: true, dash: [.72, 1.045], seat: [-.02, .42, 1.12], bulk: -.42, plate: [.585, .70], lamp: [.848, .665, .98, .80]},
  sedan: {mirror: [.70, 1.035, .085, .060, .100], arm: .985, handles: [[-.04, .835], [-.98, .845]], dash: [.62, .905], seat: [-.12, .26, .94], bench: [-1.0, .28, .90], plate: [.50, .765], lamp: [.725, .66, .855, .70]},
  hatch: {mirror: [.66, 1.055, .085, .062, .100], arm: 1.0, handles: [[-.09, .850], [-1.01, .865]], dash: [.58, .925], seat: [-.14, .28, .97], bench: [-.98, .30, .95], plate: [.585, .755], lamp: [.755, .66, .92, .72]},
  wagon: {mirror: [.70, 1.225, .095, .072, .108], arm: 1.165, handles: [[-.08, 1.0], [-1.01, 1.01]], dash: [.62, 1.085], seat: [-.12, .44, 1.13], bench: [-1.0, .46, 1.11], plate: [.62, .875], lamp: [.92, .66, 1.05, .76]},
  ute: {mirror: [.76, 1.275, .095, .080, .110], arm: 1.205, handles: [[.02, 1.035], [-.92, 1.035]], black: true, dash: [.68, 1.13], seat: [-.02, .52, 1.18], bench: [-.78, .52, 1.17], plate: [.66, .61], lamp: [.99, .68, .95, .84]}
}
/** One car in metres, nose along +x. `far` is 0 for one you can touch, 1 for one across the street, 2 for the distance. Gives back where its lamps are. */
export function car(K, kind, paint, {on = false, far = 0} = {}) {
  const h = bodies()[kind], f = FIT[kind], inner = [.010, .010, .011], black = f.black ? TRIM : paint
  skin(K, h, paint, far, TRAY[kind]); for (const x of h.wheels) for (const s of [1, -1]) { const o = K.p.length; wheel(K, h, x, s, STYLE[kind], far); if (x > 0 && STEER[kind]) turned(K, o, [x, h.r, s * h.track], -STEER[kind]) }
  // Dark wells behind the arches, and a floor, so that nothing shows through from below.
  const a = h.arch + .016, y0 = h.r + .012, wide = h.half - .035; for (const x of h.wheels) for (const s of [1, -1]) { const q = Array.from({length: far ? 6 : 13}, (_, i, l = far ? 5 : 12) => { const t = -.18 + i / l * (Math.PI + .36); return [x + Math.cos(t) * a, y0 + Math.sin(t) * a] }); K.sheet(q.map(([u, v]) => [[u, v, s * Math.min(wide, sideAt(h, u, Math.max(v, .36)) - .03)], [u, v, s * .48]]), () => [inner, MATT]); K.face(q.map(([u, v]) => [u, v, s * .48]), inner, MATT) }
  const [w0, w1] = h.wheels, base = h.base + .03, plank = (x0, x1, y, z0, z1) => K.face([[x0, y, -z0], [x1, y, -z1], [x1, y, z1], [x0, y, z0]], inner, MATT); plank(w1 + a - .03, w0 - a + .03, base, wide * .91, wide * .91); plank(w0 + a - .03, h.nose - .32, base + .02, wide * .92, wide * .60); plank(h.tail + .26, w1 - a + .03, base + .02, wide * .66, wide * .93); for (const x of h.wheels) plank(x - a, x + a, base + .02, .48, .48)
  const out = (y, e) => [-.055, 0, .055].reduce((b, d) => { const x = skinAt(h, y + d, 0, e); return x * e > b * e ? x : b }, 0), front = out(f.plate[0], 1), rear = out(f.plate[1], -1); for (const [x, y, e] of [[front, f.plate[0], 1], [rear, f.plate[1], -1]]) if (far < 2) K.box(Math.min(x - e * .02, x + e * .006), y - .062, -.187, Math.max(x - e * .02, x + e * .006), y + .062, .187, PLATE, MATT); else K.face([[x + e * .012, y - .06, -.187], [x + e * .012, y - .06, .187], [x + e * .012, y + .06, .187], [x + e * .012, y + .06, -.187]], PLATE, MATT)
  // Inside: a dashboard, seats with head rests, and the wheel on the right.
  const [dx, dy] = f.dash, [sx, sy, sh] = f.seat, seat = (x, z, w, y, top, n) => { K.box(x - .24, y, z - w, x + .27, y + .15, z + w, CLOTH, CABIN); K.sheet([[x - .20, y + .10], [x - .30, y + .42], [x - .40, top]].map(([u, v], i) => [-1, -.8, .8, 1].map((e, j) => [u + (j % 3 ? .10 : .02), v, z + e * w * (1 - i * .08)])), () => [CLOTH, CABIN]); K.sheet([[x - .26, y + .10], [x - .36, y + .42], [x - .44, top]].map(([u, v], i) => [-1, 1].map(e => [u, v, z + e * w * (1 - i * .08)])), () => [CLOTH, CABIN]); for (const g of n) far ? K.box(x - .45, top, z + g - .11, x - .35, top + .17, z + g + .11, CLOTH, CABIN) : K.lump([x - .40, top + .085, z + g], [.05, .085, .125], CLOTH, CABIN, {u: 8, v: 4}) }
  if (far < 2) {
    K.box(dx - .10, dy - .22, -wide * .84, dx + .16, dy - .02, wide * .84, [.055, .055, .058], CABIN); K.face([[dx + .16, dy - .02, -wide * .84], [dx + .34, dy - .06, -wide * .70], [dx + .34, dy - .06, wide * .70], [dx + .16, dy - .02, wide * .84]], [.055, .055, .058], CABIN); if (!far) K.lump([dx - .02, dy - .01, .36], [.12, .05, .17], [.05, .05, .053], CABIN, {u: 8, v: 4}); for (const z of [-.37, .37]) seat(sx, z, .245, sy, sh, [0]); if (f.bench) seat(f.bench[0], 0, .62, f.bench[1], f.bench[2], [-.36, .36])
    if (!far) K.tube(Array.from({length: 19}, (_, i) => { const t = i / 18 * 6.28319; return [dx - .20 + Math.sin(t) * .075, dy - .02 + Math.sin(t) * .165, .37 + Math.cos(t) * .18] }), .014, [.03, .03, .032], {sides: 5, kind: CABIN, caps: false}); K.face([[dx - .22, dy - .06, .20], [dx - .22, dy - .06, .54], [dx - .185, dy + .02, .54], [dx - .185, dy + .02, .20]], [.03, .03, .032], CABIN)
    K.lump([dx - .30 + .22, dy + .43, 0], [.02, .035, .11], [.03, .03, .032], CABIN, {u: far ? 4 : 8, v: 2 + 2 * !far})
  }
  K.face([[h.tail + .3, base + .12, -.7], [h.nose - .7, base + .12, -.7], [h.nose - .7, base + .12, .7], [h.tail + .3, base + .12, .7]], [.03, .03, .032], CABIN); if (f.bulk) K.face([[.80, base + .1], [.80, 1.05], [.70, 1.50], [.56, 1.64], [-.56, 1.64], [-.70, 1.50], [-.80, 1.05], [-.80, base + .1]].map(([z, y]) => [f.bulk, y, z]), [.09, .09, .095], CABIN)
  // Mirrors, handles, and what only the van has: mud flaps, and hinges on the back doors.
  const [mx, my, ml, mh, mw] = f.mirror; for (const s of [1, -1]) {
    const z = sideAt(h, mx, f.arm) , c = [mx, my, s * (z + .055 + mw * .62)]; if (far > 1) K.box(mx - ml * .6, my - mh * .8, Math.min(s * z, c[2] + s * mw * .7), mx + ml * .6, my + mh * .8, Math.max(s * z, c[2] + s * mw * .7), f.black ? TRIM : paint, f.black ? GLOSS : MATT)
    else { K.lump(c, [ml * .62, mh, mw], black, f.black ? GLOSS : METAL + 5, {p: 3.6, u: far ? 8 : 14, v: far ? 4 : 8, turn: s * .10}); K.face(Array.from({length: far ? 6 : 16}, (_, i, a = (i + .5) / (far ? 6 : 16) * 6.28319) => [Math.cos(a), Math.sin(a)].map(v => Math.sign(v) * Math.abs(v) ** .42 * .98)).map(([u, v]) => [mx - ml * .62 - .017 - u * s * mw * .10 + v * mh * .10, my + v * mh * .80, c[2] + u * mw * .80]), [.5, .5, .5], MIRROR); K.box(mx - ml * .30, f.arm - .025, Math.min(s * (z - .06), c[2]), mx + ml * .32, f.arm + .030, Math.max(s * (z - .06), c[2]), BLACK, GLOSS) }
    if (far < 2) for (const [x, y] of f.handles) { const d = sideAt(h, x, y); if (far) K.box(x - .095, y - .013, s * d + (s < 0 ? -.034 : 0), x + .095, y + .013, s * d + (s < 0 ? 0 : .034), f.black ? BLACK : paint, f.black ? GLOSS : METAL + 5); else K.lump([x, y, s * (d + .018)], [.098, .0145, .017], f.black ? BLACK : paint, f.black ? GLOSS : METAL + 5, {p: 5, u: 8, v: 4}) }
    if (kind === 'van' && !far) { K.sheet([[.985, .125, .75, .875], [.990, .30, .75, .885], [1.000, .42, .77, .885], [1.030, .52, .80, .885]].map(([x, y, a, b]) => [[x, y, s * a], [x, y, s * b]]), () => [[.014, .014, .014], MATT]); K.box(w1 - h.arch + .02, .14, Math.min(s * .665, s * .865), w1 - h.arch + .04, .42, Math.max(s * .665, s * .865), TRIM, MATT) }
  }
  const [ly, lz, by, bz] = f.lamp, lamps = {front: [skinAt(h, ly, lz, 1), ly, lz], back: [skinAt(h, by, bz, -1), by, bz], nose: h.nose, tail: h.tail}
  if (on) for (const s of [1, -1]) { const [x, y, z] = lamps.front, [u, v, w] = lamps.back, ring = (x, y, z, r, q, e, t) => K.face(Array.from({length: 13}, (_, i) => [x + e * .012, y + Math.sin(i * .4833) * q, s * z + Math.cos(i * .4833) * r]), t, GLOW); ring(x, y, z, .062, .042, 1, [9, 8.6, 7.6]); ring(u, v, w, .07, .035, -1, [1.3, .02, .012]) }
  return lamps
}
/** A parked car: `deg` turns it like rotation.y, `paint` is its colour and `up` how high its floor lies above the land. */
export function park(K, x, z, deg, kind, paint, far = 0, up = 0) {
  const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), first = K.p.length, high = (u, v) => land(x + u * c + v * s, z - u * s + v * c), h = bodies()[kind]
  // Whoever parks on a slope leans with it: the ground under the four wheels says how much.
  const [a, b, d, e] = [high(1.35, -.75), high(1.35, .75), high(-1.35, -.75), high(-1.35, .75)], along = (a + b - d - e) / 5.4, over = (b + e - a - d) / 3, lean = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-along * c - over * s, 1, along * s - over * c).normalize()), y = (a + b + d + e) / 4 + up, q = new THREE.Vector3()
  K.at(x, z, t, y); car(K, kind, paint, {far}); for (let i = first; i < K.p.length; i += 3) { q.set(K.p[i] - x, K.p[i + 1] - y, K.p[i + 2] - z).applyQuaternion(lean); K.p[i] = q.x + x; K.p[i + 1] = q.y + y; K.p[i + 2] = q.z + z; q.fromArray(K.n, i).applyQuaternion(lean).toArray(K.n, i) }
  K.feet.push({x, z, t, up, a: h.tail, b: h.nose, w: h.half})
}

const VERTEX = /* glsl */`in vec3 tone;in vec4 skin;out vec3 vP,vN,vC;out vec2 vU;flat out float vK;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;vC=tone;vU=skin.xy;vK=skin.z;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`
/** What paint and glass show again: the sky down to a dark, uneven line of roofs and trees, and the asphalt below it. */
const AROUND = /* glsl */`in vec3 vP,vN,vC;in vec2 vU;flat in float vK;uniform sampler2D tSkin;
  vec3 around(vec3 r){float az=atan(r.z,r.x)*2.3+.4,id=floor(az),t=az-id,b=step(.42,vnoise(vec2(id*1.73,4.5)))*step(.06,t)*step(t,.93),h=.045+.08*vnoise(vec2(az*1.3,3.))+b*(.07+.16*vnoise(vec2(id*2.41,8.))+.05*(t-.5));vec3 sky=skyBase(normalize(vec3(r.x,max(r.y,.015),r.z))),far=mix(horizon*.17,bounce*2.6,.45)*(.7+b*(.9+.5*vnoise(vec2(id*3.1,2.)))),road=horizon*.075+zenith*.05;
    return mix(mix(road,far,smoothstep(-.10,.0,r.y)),sky,smoothstep(h-.012,h+.012,r.y));}`
let paints = null, panes = null
const paintwork = () => paints ??= material({
  side: THREE.DoubleSide, alphaToCoverage: true, uniforms: {tSkin: {value: null}}, vertex: VERTEX,
  fragment: AROUND + /* glsl */`
  void main(){
    vec3 X=dFdx(vP),Y=dFdy(vP),g=normalize(cross(X,Y)),v=normalize(cameraPosition-vP);if(dot(g,v)<0.)g=-g;float len=length(vN),ao=clamp(len,.3,1.);vec3 n=vN/max(len,1e-4);
    float k=vK,cover=1.,coat=0.,shine=0.;vec3 a=vC,col;bool skinned=k>.5&&k<2.5;
    if(skinned){
      vec3 s=texture(tSkin,vU).rgb;float hole=clamp((s.b-.10)/max(fwidth(s.b),.05)+.5,0.,1.);if(s.r+s.g<.5)cover=hole;
      float w=max(fwidth(s.r)+fwidth(s.g),.05)*.6,lens=clamp((min(s.r,s.g)-.72)/w+.5,0.,1.),pane=clamp((s.r-s.g-.2)/w,0.,1.)*(1.-lens),trim=clamp((max(s.r,s.g)-.5)/w+.5,0.,1.)*(1.-pane)*(1.-lens);cover*=1.-pane;if(cover<.06)discard;
      bool in_=(dot(cross(X,Y),v)<0.)!=(dot(cross(X,Y),n)<0.);
      if(dot(n,v)<-.25&&in_){outColor=vec4(film(hazed(vec3(.05,.05,.053)*skyShare(vP,vec3(0.,1.,0.),.45,0.)*(horizon*.35+zenith*.2),vP)),cover);return;}
      float grain=texture(tNoise,vP.xz*.9+vP.y*.7).r,dirt=(1.-smoothstep(.44,.90,ao))*(.35+.5*grain);
      a=mix(a*s.b,vec3(.24,.20,.15)*s.b,dirt*.42);a=mix(a,vec3(.036,.036,.039)*mix(.25,1.,s.b)*(.8+.4*grain),trim);
      shine=lens*s.b;a=mix(a,k<1.5?vec3(.03):vec3(.24,.010,.008)*mix(.4,1.,s.b),lens);
      coat=mix(1.,.16,trim)*mix(.35,1.,s.b);coat=mix(coat,1.3,lens);ao*=mix(1.,.8,trim);}
    else if(k>3.5&&k<4.5){outColor=vec4(film(hazed(a,vP)),1.);return;}
    else if(k>2.5&&k<3.5)coat=-1.;else if(k>4.5&&k<5.5)coat=-2.;else if(k>6.5&&k<7.5)coat=.7;else if(k>7.5)coat=1.;
    if(dot(n,g)<0.)n=-n;float nv=max(dot(n,v),0.),open=skyShare(vP,n,ao,0.);vec3 r=reflect(-v,n);r.y=max(r.y,-.6);
    if(k>5.5&&k<6.5)col=a*(horizon*.30+zenith*.18+lamps(vP,vec3(0.,1.,0.),.6)*.25)*skyShare(vP,vec3(0.,1.,0.),1.,0.)*(.45+.55*max(n.y,0.)); // what light there is inside comes through the panes
    else if(coat<-1.5)col=around(r)*.72;
    else if(coat<-.5)col=a*(shade(vec3(.55),n,vP,ao,0.,.4)+around(r)*.85*open);
    else{float f=.045+.955*pow(max(1.-nv,0.),5.);col=shade(a,n,vP,ao,0.,.25*min(coat,1.))+around(r)*f*coat*(.25+.75*open)*smoothstep(.0,.12,len);
      col+=lamps(vP,normalize(mix(n,r,.75)),0.)*.05*coat;
      if(shine>0.){vec3 q=refract(-v,n,.7);q=reflect(q,normalize(n+.22*vec3(sin(vU.x*5200.),.6,cos(vU.x*5200.))));q.y=abs(q.y);col+=around(q)*(k<1.5?vec3(.95)*shine*shine:vec3(.34,.02,.015)*shine);}} // the reflector behind the clear cover
    ${OUT}outColor.a=cover;}`
})
const windows = () => panes ??= material({
  side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: {tSkin: {value: null}}, vertex: VERTEX,
  fragment: AROUND + /* glsl */`
  void main(){vec3 s=texture(tSkin,vU).rgb;float pane=clamp((s.r-s.g-.2)/(max(fwidth(s.r)+fwidth(s.g),.05)*.6)+1.,0.,1.);if(pane<.02)discard;
    vec3 v=normalize(cameraPosition-vP),n=normalize(vN);float side=dot(n,v);if(side<0.)n=-n;float nv=abs(side),f=side<0.?.04:(vK<1.5&&abs(n.y)>.42?.15:.24)+.76*pow(max(1.-nv,0.),3.);vec3 r=reflect(-v,n);
    vec3 col=around(r)*f*(.35+.65*skyVis(vP+vec3(0.,1.,0.)));float tint=side<0.?.25:vK<1.5&&abs(n.y)>.42?.45:.70;vec4 h=hazeAt(vP);col=mix(col,h.rgb,h.a*.6);
    outColor=vec4(film(col)*pane,min(1.,tint+f*.8)*pane);}`
})
/** Gives the cars their picture. Called once. */
export function dressCars(tex) { for (const m of [paintwork(), windows()]) m.uniforms.tSkin.value = tex.cars }

/** For what darkens the ground that it lies on. */
export const DARK = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8}
let dark = null
/** The dark patch under every car: little of the sky reaches the ground there. */
function contact(feet) {
  const p = [], q = [], b = [], ix = []; for (const f of feet) { const c = Math.cos(f.t), s = Math.sin(f.t), o = p.length / 3, L = (f.b - f.a) / 2, m = (f.a + f.b) / 2, A = L + .55, B = f.w + .5; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 8; i++) { const u = (i / 4 - 1) * A, v = (j / 2 - 1) * B, x = f.x + (u + m) * c + v * s, z = f.z - (u + m) * s + v * c; p.push(f.loose ? (u + m) * 1 : x, (f.loose ? 0 : land(x, z) + f.up) + .022, f.loose ? v : z); q.push(u, v); b.push(L, f.w) } for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { const k = o + j * 9 + i; ix.push(k, k + 10, k + 1, k, k + 9, k + 10) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map(() => 0), 3)); g.setAttribute('spot', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('half_', new THREE.Float32BufferAttribute(b, 2)); g.setIndex(ix)
  dark ??= material({...DARK, vertex: 'in vec2 spot,half_;out vec2 vQ,vB;out vec3 vP;void main(){vQ=spot;vB=half_;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}', fragment: 'in vec2 vQ,vB;in vec3 vP;void main(){if(reflecting>.5)discard;vec2 d=abs(vQ)-vB+vec2(.34,.30);float e=length(max(d,0.))+min(max(d.x,d.y),0.),k=1.-smoothstep(-.12,.62,e);k*=k*(3.-2.*k);outColor=vec4(vec3(1.-.74*k)*mix(vec3(1.),vec3(1.,1.02,1.06),k),1.);}'})
  const m = new THREE.Mesh(g, dark); m.renderOrder = 3; m.userData.soft = true; return m
}
/** A car that moves: its own small group, with the patch below it. */
export function moving(kind, paint) { const K = new Cars().loose(), lamps = car(K, kind, paint, {on: true, far: 1}), h = bodies()[kind]; K.feet.push({x: 0, z: 0, t: 0, a: h.tail, b: h.nose, w: h.half, loose: true}); return {parts: K.meshes(), lamps} }
