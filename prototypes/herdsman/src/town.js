// The real houses, offices, sheds and fences round the whole lake, out to 450 m from the trail. Past that src/far.js draws them. Outlines and heights
// come from the map, how they look from tools/looks.py, and the ground they stand on from the ground itself, all baked by tools/town.py. Everything is
// built once at the start and stays: walls and roofs in large pieces, and what is too small to see from afar in smaller ones that are left out there.
import * as THREE from 'three'
import {unzlibSync} from 'fflate'
import text from '../data/town.json'
import {bytes, clamp, lap, lerp, random, smooth} from './world.js'
import {HOUSES, OUT, U, material} from './light.js'
import {flatDepth} from './bridge.js'
import {Parked} from './parked.js'

const BASE = 448, SMALL = 192, NEAR = 280, CLOSE = 90 // metres across a piece of walls and roofs, and of small things; how far you see those, and the smallest
const SHADE = 125, SHADES = 96 // how far from the trail things still throw shadows on it, and metres across one piece of them
const columns = (b, n) => { const u = unzlibSync(bytes(b)), a = new Int16Array(u.buffer, u.byteOffset, u.byteLength / 2), l = a.length / n; return Array.from({length: n}, (_, i) => a.subarray(i * l, (i + 1) * l)) }
/** Two whole numbers hold four bytes: how far down a wall the light comes, for four heights of the sun. */
const lines = ([a, b]) => [a & 255, a >> 8 & 255, b & 255, b >> 8 & 255]
/** The map takes these for houses. They are roofs on posts over parked cars, in the yard behind the black fence near 4.1 km. */
const CARPORTS = [[-368.4, 1675.6], [-371.5, 1655.4], [-347, 1654.9], [-364.2, 1689.1]]
let read
function book() {
  if (read) return read
  const t = JSON.parse(text), H = columns(t.houses, 10), R = columns(t.rects, 5), lie = columns(t.drives, 1)[0], houses = []
  for (let i = 0, k = 0, q = 0; i < H[0].length; i++) {
    const [x, z, turn, base, down, s, e, n, l0, l1] = H.map(c => c[i]), rects = []; for (let j = 0; j < n; j++, k++) rects.push({b: [0, 1, 2, 3].map(c => R[c][k] / 20), up: R[4][k]})
    const drive = e >> 2 & 63, h = {x: x / 10, z: z / 10, turn: turn / 1000, base: base / 100, down: down / 100, roof: s & 15, wall: s >> 4 & 31, floors: (s >> 9 & 1) + 1, face: s >> 10 & 3, small: s >> 12 & 1, balcony: s >> 13 & 1, posts: s >> 14 & 1, brick: e & 1, solar: e >> 1 & 1, drive, line: lines([l0, l1]), rects, lie: null}
    if (drive) { const m = Math.ceil(drive / 2.5) + 1; h.lie = lie.subarray(q, q += m) } if (CARPORTS.some(([a, b]) => Math.hypot(a - h.x, b - h.z) < 2)) Object.assign(h, {open: true, z: h.z + 4, roof: 9, small: 1, drive: 0, lie: null, floors: 1, balcony: 0, posts: 0, solar: 0}); houses.push(h)
  }
  return read = {...t, houses, cars: columns(t.cars, 8)}
}
/** Garden trees and shrubs among the houses, for the forest to draw with its own: where they stand, how tall they are and which shape they have. */
export function gardens() { const [x, z, y, h] = columns(book().gardens, 4); return Array.from(x, (v, i) => ({x: v / 10, z: z[i] / 10, y: y[i] / 100, h: (h[i] & 255) / 10, kind: h[i] >> 8})) }

// What a surface is made of. The number travels with each corner.
const PLAIN = 0, WINDOW = 1, GLASS = 2, DOOR = 3, RIBS = 4, ROLLER = 5, TILE = 6, METAL = 7, BRICK = 8, BOARDS = 9, IRON = 10, PANEL = 11, DECK = 12, SCREEN = 13, SLATS = 14, WALL = 15, HEDGE = 16, FROND = 17, SOLAR = 18, PAVING = 19
const OF_BRICK = 32 // added to a window, a door or a plain wall that is set in face brick
/** Large pieces, in few buffers. Places are whole centimetres from the middle of the piece, and most other values are bytes. */
class Pile {
  constructor(x = 0, z = 0) { this.x = x; this.z = z; this.n = 0; this.i = [[], []]; this.tier = 0; this.room(1500) }
  room(n) { for (const [k, Kind, size] of FIELDS) { const a = new Kind(n * size); if (this[k]) a.set(this[k]); this[k] = a } this.most = n }
  /** Three or four corners going round, with where they are on the surface in metres. `o` says what is on it. */
  face(q, uv, {wall, trim = DARK, kind = PLAIN, bay = 3, floor = 2.7, hw = 0, hh = 0, cy = 0, eave = null, line, seed = 0}) {
    const m = q.length, o = this.n; if (o + m > this.most) this.room(this.most * 2)
    const [ax, ay, az] = q[0], ex = q[1][0] - ax, ey = q[1][1] - ay, ez = q[1][2] - az, fx = q[2][0] - ax, fy = q[2][1] - ay, fz = q[2][2] - az, nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx, l = 127 / (Math.hypot(nx, ny, nz) || 1)
    const w0 = code(wall[0]), w1 = code(wall[1]), w2 = code(wall[2]), t0 = code(trim[0]), t1 = code(trim[1]), t2 = code(trim[2]), {p, nn, w, t, a, b, c} = this
    for (let k = 0; k < m; k++) {
      const v = q[k], j = (o + k) * 4; p[j] = Math.round((v[0] - this.x) * 100); p[j + 1] = Math.round(v[1] * 100); p[j + 2] = Math.round((v[2] - this.z) * 100); nn[j] = nx * l; nn[j + 1] = ny * l; nn[j + 2] = nz * l
      w[j] = w0; w[j + 1] = w1; w[j + 2] = w2; w[j + 3] = eave ? clamp(eave[k] * 40, 0, 255) : 255; t[j] = t0; t[j + 1] = t1; t[j + 2] = t2; t[j + 3] = seed * 255; a[j] = uv[k][0] * 50; a[j + 1] = uv[k][1] * 50; a[j + 2] = bay * 50; a[j + 3] = floor * 50
      b[j] = clamp(hw * 25, 0, 255); b[j + 1] = clamp(hh * 25, 0, 255); b[j + 2] = clamp(cy * 25, 0, 255); b[j + 3] = kind; if (line) { c[j] = line[0]; c[j + 1] = line[1]; c[j + 2] = line[2]; c[j + 3] = line[3] }
    }
    const i = this.i[this.tier]; for (let k = 2; k < m; k++) i.push(o, o + k - 1, o + k); this.n += m
  }
  box(at, w, h, d, turn, o, skip = '') { // centre of the foot, sizes, and which way its width runs
    const c = Math.cos(turn), s = Math.sin(turn), P = (u, y, v) => [at[0] + u * c - v * s, at[1] + y, at[2] + u * s + v * c], W = w / 2, D = d / 2
    for (const [u0, v0, u1, v1, l] of [[W, -D, -W, -D, w], [-W, D, W, D, w], [W, D, W, -D, d], [-W, -D, -W, D, d]]) this.face([P(u0, 0, v0), P(u1, 0, v1), P(u1, h, v1), P(u0, h, v0)], [[0, 0], [l, 0], [l, h], [0, h]], o)
    if (skip !== 'top') this.face([P(-W, h, D), P(W, h, D), P(W, h, -D), P(-W, h, -D)], [[0, 0], [w, 0], [w, d], [0, d]], {...o, kind: o.kind === HEDGE ? HEDGE : PLAIN, hw: 0})
    if (skip === 'under') this.face([P(-W, 0, -D), P(W, 0, -D), P(W, 0, D), P(-W, 0, D)], [[0, 0], [w, 0], [w, d], [0, d]], {...o, kind: PLAIN, hw: 0})
  }
  /** Something round and upright: rings of [radius, height] from the ground up. */
  turned([x, y, z], rings, n, o) {
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) {
      const [r, h] = rings[k], [q, j] = rings[k + 1], a = i / n * 6.2832, b = (i + 1) / n * 6.2832, at = (r, a, h) => [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r], corners = [at(r, a, h), at(q, a, j), at(q, b, j), at(r, b, h)], uv = [[a * 2, h], [a * 2, j], [b * 2, j], [b * 2, h]]
      const live = [0, 1, 2, 3].filter(m => !(q < .01 && m === 2 || r < .01 && m === 3)); this.face(live.map(m => corners[m]), live.map(m => uv[m]), o)
    }
  }
  /** The first tier can be drawn without the second, which is only for close by. */
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n; for (const [k, , size, name, unit] of FIELDS) g.setAttribute(name, new THREE.BufferAttribute(this[k].slice(0, n * size), size, unit))
    const [a, b] = this.i, all = new (n > 65535 ? Uint32Array : Uint16Array)(a.length + b.length); all.set(a); all.set(b, a.length); g.setIndex(new THREE.BufferAttribute(all, 1)); g.userData.ends = [a.length, all.length]; g.computeBoundingSphere(); g.computeBoundingBox(); return g
  }
  mesh(mat) { const m = new THREE.Mesh(this.geometry(), mat); m.position.set(this.x, 0, this.z); m.scale.setScalar(.01); m.updateMatrixWorld(); m.matrixAutoUpdate = false; return m }
}
const FIELDS = [['p', Int16Array, 4, 'position', false], ['nn', Int8Array, 4, 'normal', true], ['w', Uint8Array, 4, 'wall', true], ['t', Uint8Array, 4, 'trim', true], ['a', Int16Array, 4, 'spot', false], ['b', Uint8Array, 4, 'gap', false], ['c', Uint8Array, 4, 'line', false]]
const DARK = [.02, .02, .025], code = v => v <= 0 ? 0 : v >= 1 ? 255 : Math.sqrt(v) * 255

/** Plain shapes that throw the shadows: walls and roofs without anything on them. */
class Caster {
  constructor() { this.p = []; this.i = [] }
  poly(...q) { const o = this.p.length / 3; for (const v of q) this.p.push(v[0], v[1], v[2]); for (let k = 2; k < q.length; k++) this.i.push(o, o + k - 1, o + k) }
  prism(ring, lo, hi) { ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; this.poly([p[0], lo, p[1]], [q[0], lo, q[1]], [q[0], hi, q[1]], [p[0], hi, p[1]]) }) }
  roof(a, b, c, d, s, t, along) { if (along) { this.poly(b, a, s, t); this.poly(d, c, t, s); this.poly(a, d, s); this.poly(c, b, t) } else { this.poly(a, d, t, s); this.poly(c, b, s, t); this.poly(b, a, s); this.poly(d, c, t) } }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return new THREE.Mesh(g, mat) }
}

/** What stands in your way: outlines on the ground, each listed in every square of a grid that it touches. */
export class Outlines {
  constructor() { this.p = []; this.from = [0]; this.cells = new Map(); this.step = [0, 0] }
  add(ring) {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of ring) { this.p.push(x, z); x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z) } const n = this.from.length - 1; this.from.push(this.p.length)
    for (let j = Math.floor((z0 - 1) / 8); j <= (z1 + 1) / 8; j++) for (let i = Math.floor((x0 - 1) / 8); i <= (x1 + 1) / 8; i++) { const k = i + j * 4096, c = this.cells.get(k); if (c) c.push(n); else this.cells.set(k, [n]) }
  }
  /** A strip from one place to another, some metres thick. */
  strip([ax, az], [bx, bz], thick) { const l = Math.hypot(bx - ax, bz - az) || 1, u = (bx - ax) / l * thick / 2, v = (bz - az) / l * thick / 2; this.add([[ax - u - v, az - v + u], [bx + u - v, bz + v + u], [bx + u + v, bz + v - u], [ax - u + v, az - v - u]]) }
  done() { this.p = Float32Array.from(this.p) }
  /** Null, or the step [x, z] that takes somebody `r` metres round (at most 1) out of whatever is there. The answer is used again next time. */
  solid(x, z, r) {
    let X = x, Z = z, hit = false
    for (let go = 0; go < 4; go++) {
      const c = this.cells.get(Math.floor(X / 8) + Math.floor(Z / 8) * 4096); if (!c) break; let moved = false
      for (const n of c) {
        const p = this.p, a = this.from[n], b = this.from[n + 1]; let best = 1e9, bx = 0, bz = 0, within = false
        for (let i = a, j = b - 2; i < b; j = i, i += 2) {
          const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], t = clamp(((X - p[j]) * ex + (Z - p[j + 1]) * ez) / (ex * ex + ez * ez || 1)), qx = p[j] + ex * t, qz = p[j + 1] + ez * t, d = (X - qx) ** 2 + (Z - qz) ** 2
          if (d < best) { best = d; bx = qx; bz = qz } if (p[i + 1] > Z !== p[j + 1] > Z && X < (p[j] - p[i]) * (Z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) within = !within
        }
        const d = Math.sqrt(best); if (!within && d >= r) continue; const s = within ? -1 : 1, l = d || 1; X = bx + (X - bx) / l * s * (r + .002); Z = bz + (Z - bz) / l * s * (r + .002); moved = hit = true
      }
      if (!moved) break
    }
    if (!hit) return null; this.step[0] = X - x; this.step[1] = Z - z; return this.step
  }
}

const WALL_H = 2.75, PITCH = .445
/** One house: walls cut into bays with a window or a door in each, and hipped roofs that meet in valleys. */
function house(pile, more, shade_, h, T, toward) {
  const X = h.x, Z = h.z, line = h.line, R = random(Math.round(h.x * 13 + h.z * 7919)), c = Math.cos(h.turn), s = Math.sin(h.turn), seed = R(), y0 = h.base, P = (u, y, v) => [X + u * c - v * s, y0 + y, Z + u * s + v * c]
  const shade = .88 + R() * .22, wall = T.walls[h.wall].map(v => v * shade), roof = T.roofs[h.roof].map(v => v * (.9 + shade * .1)), of = h.brick ? OF_BRICK : 0, letter = 'KGSWOTRBFP'[h.roof], flat = letter === 'F', frame = h.brick ? R() < .4 ? [.10, .07, .05] : [.42, .41, .38] : R() < .55 ? [.035, .035, .038] : [.50, .50, .48], pale = 'OTRB'.includes(letter) ? [.44, .40, .33] : [.50, .50, .49], metal = T.metal[h.roof], hut = letter === 'P', door = R() < .5 ? pale : roof.map(v => v * .8 + .05)
  const storeys = r => r.up ? 2 : 1, all = h.rects.map(r => ({...r, top: storeys(r) * WALL_H})), base = {wall, line, seed}; let garage = !h.small && h.face, way = null
  // Which side looks at the lake: that is where the balcony or the columns are.
  all.forEach((r, i) => {
    const [a, b, d, e] = r.b, edges = [[d, b, d, e, 1, 0], [d, e, a, e, 0, 1], [a, e, a, b, -1, 0], [a, b, d, b, 0, -1]]
    if (h.open) for (const v of [b + .2, e - .2]) { const n = Math.max(1, Math.round((d - a) / 5.4)); for (let k = 0; k <= n; k++) { const p = P(lerp(a + .2, d - .2, k / n), 0, v); more.box([p[0], y0 - h.down, p[2]], .12, r.top + h.down - .05, .12, h.turn, {...base, wall: [.30, .33, .27]}, 'top') } }
    else for (const [u0, v0, u1, v1, nu, nv] of edges) for (let f = 0; f < storeys(r); f++) {
      const L = Math.hypot(u1 - u0, v1 - v0), du = (u1 - u0) / L, dv = (v1 - v0) / L; let open = [[0, L]]
      all.forEach((q, j) => {
        if (j === i || storeys(q) <= f) return
        const [qa, qb, qd, qe] = q.b, inside = nu ? qa < u0 + nu * .03 && qd > u0 + nu * .03 : qb < v0 + nv * .03 && qe > v0 + nv * .03, twin = j < i && Math.abs(nu ? (nu > 0 ? qd : qa) - u0 : (nv > 0 ? qe : qb) - v0) < .04
        if (!inside && !twin) return
        const t0 = nu ? (dv > 0 ? qb - v0 : v0 - qe) : (du > 0 ? qa - u0 : u0 - qd), t1 = t0 + (nu ? qe - qb : qd - qa); open = open.flatMap(([x, y]) => [[x, Math.min(y, t0)], [Math.max(x, t1), y]].filter(([x, y]) => y - x > .3))
      })
      const front = {0: [1, 0], 1: [0, 1], 2: [-1, 0], 3: [0, -1]}[h.face], street = front[0] === nu && front[1] === nv
      for (const [t0, t1] of open) {
        const l = t1 - t0, cuts = []; let t = t0
        if (street && f === 0 && garage !== false && l > 6.4) { garage = false; way = [u0 + du * (t0 + 2.8), v0 + dv * (t0 + 2.8), nu, nv]; cuts.push([5.6, DOOR, 2.45, 1.1, 1.1, door]); if (l > 8.5) cuts.push([2.2, DOOR, .5, 1.05, 1.05, R() < .5 ? [.10, .05, .03] : frame]) }
        const rest = l - cuts.reduce((q, m) => q + m[0], 0), n = Math.max(rest > 1 ? 1 : 0, Math.round(rest / 3.3))
        for (let q = 0; q < n; q++) { const w = rest / n, z = R(); if (h.small || w < 1.4 || z < .13) cuts.push([w, PLAIN, 0, 0, 0, frame]); else if (f === 0 && !street && z > .72 && w > 2.6) cuts.push([w, WINDOW, 1.2, 1.05, 1.08, frame]); else cuts.push([w, WINDOW, Math.min(w * .36, .5 + R() * .65), f ? .55 : .62, 1.52, frame]) }
        if (!cuts.length) cuts.push([l, PLAIN, 0, 0, 0, frame]); else if (!n && rest > .01) cuts.push([rest, PLAIN, 0, 0, 0, frame])
        for (const [w, kind, hw, hh, cy, trim] of cuts) {
          const low = f ? 0 : -h.down, y1 = f * WALL_H, set = kind || WALL, A = [u0 + du * t, v0 + dv * t], B = [u0 + du * (t + w), v0 + dv * (t + w)], up = WALL_H + (flat && f === storeys(r) - 1 ? .45 : 0), bay = w, eave = f === storeys(r) - 1 && !flat ? [up - low, up - low, 0, 0] : [6, 6, 6, 6]
          pile.face([P(A[0], y1 + low, A[1]), P(B[0], y1 + low, B[1]), P(B[0], y1 + up, B[1]), P(A[0], y1 + up, A[1])].reverse(), [[0, y1 + low], [w, y1 + low], [w, y1 + up], [0, y1 + up]].reverse(), {...base, trim, kind: set + of, bay, floor: 12, hw, hh, cy: cy + y1, eave: eave.reverse(), seed: (seed + q01(A[0] + f * 3)) % 1})
          t += w
        }
      }
    }
    if (flat) { const y = r.top + .1; pile.face([P(a, y, b), P(a, y, e), P(d, y, e), P(d, y, b)], [[0, 0], [1, 0], [1, 1], [0, 1]], {...base, wall: roof}); return }
    const E = h.open ? .5 : hut ? 1.5 : h.small ? .25 : .5, W = d - a, D = e - b, along = W >= D, half = Math.min(W, D) / 2 + E, pitch = hut ? .24 : Math.min(PITCH, 3.9 / half), y = r.top - .02, top = y + half * pitch, m = Math.max(0, Math.abs(W - D) / 2), mu = (a + d) / 2, mv = (b + e) / 2, A = a - E, B = b - E, C = d + E, F = e + E, q0 = along ? [mu - m, mv] : [mu, mv - m], q1 = along ? [mu + m, mv] : [mu, mv + m], slope = half * Math.hypot(1, pitch), top_ = {...base, wall: roof, kind: metal ? METAL : TILE}
    const S0 = P(q0[0], top, q0[1]), S1 = P(q1[0], top, q1[1]), a0 = P(A, y, B), a1 = P(C, y, B), a2 = P(C, y, F), a3 = P(A, y, F), LU = C - A, LV = F - B
    if (along) { pile.face([a1, a0, S0, S1], [[LU, 0], [0, 0], [half, slope], [LU - half, slope]], top_); pile.face([a3, a2, S1, S0], [[0, 0], [LU, 0], [LU - half, slope], [half, slope]], top_); pile.face([a0, a3, S0], [[0, 0], [LV, 0], [half, slope]], top_); pile.face([a2, a1, S1], [[0, 0], [LV, 0], [half, slope]], top_) }
    else { pile.face([a0, a3, S1, S0], [[0, 0], [LV, 0], [LV - half, slope], [half, slope]], top_); pile.face([a2, a1, S0, S1], [[LV, 0], [0, 0], [half, slope], [LV - half, slope]], top_); pile.face([a1, a0, S0], [[0, 0], [LU, 0], [half, slope]], top_); pile.face([a3, a2, S1], [[0, 0], [LU, 0], [half, slope]], top_) }
    shade_?.roof(a0, a1, a2, a3, S0, S1, along)
    { // the gutter, and close by the boards under the eaves
      const g = -.19, G = {...base, wall: metal || 'KG'.includes(letter) ? roof.map(v => v * .7 + .05) : [.42, .39, .33]}
      for (const [m0, m1] of [[a1, a0], [a0, a3], [a3, a2], [a2, a1]]) more.face([[m0[0], m0[1] + g, m0[2]], [m1[0], m1[1] + g, m1[2]], m1, m0], [[0, 0], [1, 0], [1, .2], [0, .2]], G)
      // Solar panels lie on the slope that looks north, where the sun is at noon.
      if (h.solar && i < 2) {
        const slopes = along ? [[a0, a1, S0, S1], [a3, a2, S0, S1], [a0, a3, S0, S0], [a1, a2, S1, S1]] : [[a0, a3, S0, S1], [a1, a2, S0, S1], [a0, a1, S0, S0], [a3, a2, S1, S1]]
        const [m0, m1, top0, top1] = slopes.reduce((p, q) => q[0][2] + q[1][2] < p[0][2] + p[1][2] ? q : p)
        const foot_ = m0.map((v, k) => (v + m1[k]) / 2), head = top0.map((v, k) => (v + top1[k]) / 2), long = Math.hypot(...m1.map((v, k) => v - m0[k])), u = m1.map((v, k) => (v - m0[k]) / long), rise = Math.hypot(...head.map((v, k) => v - foot_[k])), w = head.map((v, k) => (v - foot_[k]) / rise), rows = rise > 4.6 ? 2 : 1, wide_ = Math.min(8, Math.floor(long * (top0 === top1 ? .3 : .5))) / 2, at = (a, b) => foot_.map((v, k) => v + u[k] * a + w[k] * b + (k === 1 ? .12 : 0)), b0 = rise * .22
        if (rise > 2.6) pile.face([at(-wide_, b0), at(wide_, b0), at(wide_, b0 + rows * 1.7), at(-wide_, b0 + rows * 1.7)].reverse(), [[0, 0], [wide_ * 2, 0], [wide_ * 2, rows * 1.7], [0, rows * 1.7]].reverse(), {...base, wall: [.016, .020, .034], kind: SOLAR})
      }
      more.tier = 1; more.face([P(A, y + g, B), P(C, y + g, B), P(C, y + g, F), P(A, y + g, F)], [[0, 0], [1, 0], [1, 1], [0, 1]], {...base, wall: [.40, .39, .36], eave: [.25, .25, .25, .25]}); more.tier = 0
    }
  })
  more.tier = 1
  if (!h.small) { // downpipes at the corners of the main part
    const [a, b, d, e] = all[0].b, tone = metal || 'KG'.includes(letter) ? roof.map(v => v * .7 + .05) : [.42, .39, .33]
    for (const [u, v] of [[a, b], [d, b], [d, e], [a, e]]) { const p = P(u + Math.sign(u - (a + d) / 2) * .05, 0, v + Math.sign(v - (b + e) / 2) * .05); more.box([p[0], y0 - h.down, p[2]], .08, all[0].top + h.down - .05, .08, h.turn, {...base, wall: tone.map(v => v * .8)}, 'top') }
  }
  more.tier = 0
  // The drive runs from the garage to the kerb, and a letterbox stands beside its end. Its ground is in the book: see `drives` in tools/town.py.
  if (way && h.drive && h.lie) {
    const [u, v, nu, nv] = way, tone = [[.27, .125, .085], [.24, .235, .225], [.38, .32, .235], [.30, .20, .14]][Math.floor(R() * 4)], n = h.lie.length - 1, at = (k, o) => { const t = k / n * h.drive, p = P(u + nu * t - nv * o, 0, v + nv * t + nu * o); return [p[0], y0 + h.lie[k] / 100 + .06, p[2]] }
    for (let k = 0; k < n; k++) { const t0 = k / n * h.drive, t1 = (k + 1) / n * h.drive, w0 = 2.7 + .5 * smooth(.5, 1, k / n), w1 = 2.7 + .5 * smooth(.5, 1, (k + 1) / n); more.face([at(k, -w0), at(k, w0), at(k + 1, w1), at(k + 1, -w1)], [[0, t0], [w0 * 2, t0], [w1 * 2, t1], [0, t1]], {...base, wall: tone, kind: PAVING}) }
    const p = at(n, (R() < .5 ? -1 : 1) * 3.7); more.tier = 1; more.box([p[0], p[1] - .35, p[2]], .34, 1.32, .3, h.turn, {...base, wall: h.brick ? wall : [.44, .42, .38], kind: h.brick ? BRICK : PLAIN}); more.tier = 0
  }
  if (h.balcony || h.posts) {
    const look = p => (p[2] * c - p[3] * s) * toward[0] + (p[2] * s + p[3] * c) * toward[1], r = all[0], [a, b, d, e] = r.b, side = [[d, (b + e) / 2, 1, 0, e - b], [a, (b + e) / 2, -1, 0, e - b], [(a + d) / 2, e, 0, 1, d - a], [(a + d) / 2, b, 0, -1, d - a]].sort((p, q) => look(q) - look(p))[0], [u, v, nu, nv, L] = side, deep = 1.8, wide = Math.min(L - 1, 11), turn = h.turn + (nu ? Math.PI / 2 : 0), C = P(u + nu * deep / 2, 0, v + nv * deep / 2), white = {...base, wall: [.60, .59, .56]}
    if (h.balcony) { pile.box([C[0], y0 + WALL_H - .2, C[2]], wide, .24, deep, turn, white, 'under'); const Q = P(u + nu * deep, 0, v + nv * deep); pile.box([Q[0], y0 + WALL_H + .04, Q[2]], wide, 1, .03, turn, {...base, wall: [.10, .13, .14], kind: IRON, bay: .5}, 'top'); pile.box([Q[0], y0 + WALL_H + 1.02, Q[2]], wide, .06, .06, turn, {...base, wall: [.10, .13, .14]}) } else pile.box([C[0], y0 + r.top - .3, C[2]], wide, .3, deep, turn, white, 'under')
    const n = Math.max(2, Math.round(wide / 3)); for (let i = 0; i <= n; i++) { const t = (i / n - .5) * (wide - .4), p = P(u + nu * (deep - .2) + (nu ? 0 : t), 0, v + nv * (deep - .2) + (nu ? t : 0)); pile.box([p[0], y0 - h.down, p[2]], .32, (h.balcony ? WALL_H : r.top) + h.down - .2, .32, turn, white, 'top') }
  }
}
const q01 = v => Math.abs(v * .37) % 1
/** Palms, pencil pines and clipped hedges, which no tree of the forest looks like. */
function plant(pile, [kind, X, Z, y, h, ...l]) {
  const line = lines(l), x = X, z = Z, R = random(Math.round(x * 11 + z * 7)), green = [.052, .070, .026]
  if (kind === 'pencil') { const w = h * .085, k = .9 + R() * .2; pile.turned([X, y, Z], [[w * .7, .1], [w, h * .12], [w * 1.05, h * .4], [w * .85, h * .7], [w * .45, h * .92], [0, h]].map(([r, q]) => [r * k, q]), 9, {wall: [.030, .042, .022], kind: HEDGE, line}); return }
  const fan = kind === 'fan', trunk = fan ? .2 : .15, lean = (R() - .5) * .05, crown = [X + lean * h, y + h * (fan ? .9 : .72), Z], up = crown[1] - y
  pile.turned([X, y - .2, Z], [[trunk * 1.25, 0], [trunk, .8], [trunk * .9, up + .2]], 6, {wall: [.17, .145, .115], kind: BOARDS, line})
  if (fan) pile.turned([crown[0], crown[1] - 2.6, Z], [[.2, .3], [.45, .8], [.55, 1.7], [.3, 2.6]], 7, {wall: [.105, .080, .050], kind: HEDGE, line}) // the skirt of dead leaves
  const n = fan ? 30 : 19, reach = fan ? 1.7 : h * .27
  for (let i = 0; i < n; i++) { // each frond bends over in four steps
    const a = i * 2.4 + R() * .5, lift = fan ? 1.35 - i / n * 2 : 1.35 - i / n * 1.55, tone = green.map(v => v * (.75 + .5 * R())), c = Math.cos(a), s = Math.sin(a), L = reach * (.85 + R() * .3), N = 4, at = []; let r = .05, q = 0, t = lift
    for (let k = 0; k <= N; k++) { at.push([r, q]); r += Math.cos(t) * L / N; q += Math.sin(t) * L / N; t -= (fan ? .35 : .55) * (k / N + .55) }
    const wide = k => (fan ? [.08, .35, .75, .6, .15] : [.10, .30, .36, .28, .05])[k] * (fan ? 1 : h * .085)
    for (let k = 0; k < N; k++) for (const side of [-1, 1]) {
      const [r0, q0] = at[k], [r1, q1] = at[k + 1], P = (r, q, w, sag) => [crown[0] + c * r - s * w * side, crown[1] + q - w * sag, Z + s * r + c * w * side], w0 = wide(k), w1 = wide(k + 1), sag = fan ? .15 : .9, d = k / N * L, e = (k + 1) / N * L
      pile.face([P(r0, q0, 0, 0), P(r1, q1, 0, 0), P(r1, q1, w1, sag), P(r0, q0, w0, sag)], [[d, 0], [e, 0], [e, w1], [d, w0]], {wall: tone, kind: FROND, bay: Math.max(.1, w0, w1), line})
    }
  }
}

/** An outline drawn in by some metres, for upper floors and plant rooms that stand back from the edge. */
function inset(ring, by) {
  if (!by) return ring; const n = ring.length
  return ring.map((p, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], u = norm(p[0] - a[0], p[1] - a[1]), v = norm(b[0] - p[0], b[1] - p[1]), m = [-u[1] - v[1], u[0] + v[0]], k = by * 2 / Math.max(.6, m[0] * m[0] + m[1] * m[1]); return [p[0] + m[0] * k, p[1] + m[1] * k] })
}
const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l] }
/** An office or a shed: its outline drawn up in one or more parts, each with a front of its own. */
function block(pile, shade_, solid, [x, z, base, roof, flat, parts, down, ...l], T) {
  const X = x / 10, Z = z / 10, R = random(x * 31 + z), y0 = base / 100, line = lines(l), seed = R(); let ring = []; for (let i = 0; i < flat.length; i += 2) ring.push([X + flat[i] / 10, Z + flat[i + 1] / 10])
  let area = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1] }); if (area < 0) ring.reverse() // clockwise as seen from above, so that every wall faces out
  const last = parts.length - 1; solid(ring); shade_?.prism(ring, y0 - .3, y0 + Math.max(...parts.map(p => p[2])))
  parts.forEach(([back, lo, hi, kind, w, t, floor, bay, side, other], n) => {
    const wall = T.walls[w], trim = T.walls[t], tall = hi - lo, S = tall / Math.max(1, Math.round(tall / floor)), out = kind === 10, r = inset(ring, out ? 0 : back)
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < .2) return
      const nx = (q[1] - p[1]) / l, nz = (p[0] - q[0]) / l, faces = side !== undefined && Math.cos(Math.atan2(nx, -nz) - side * Math.PI / 180) > .8
      if (out) { if ((side === undefined || faces) && l > 2) pile.box([(p[0] + q[0]) / 2 + nx * back / 2, y0 + lo, (p[1] + q[1]) / 2 + nz * back / 2], l, tall, back, Math.atan2(q[1] - p[1], q[0] - p[0]), {wall, line}, 'under'); return } // an awning
      const front = faces && other !== undefined ? other : kind, B = l / Math.max(1, Math.round(l / bay)), foot_ = lo ? 0 : -down / 100, shed = front === 5, doors = shed && l > 11 && R() < .6, bays = Math.max(1, Math.round(l / (bay * 1.6)))
      const o = front === 0 ? {kind: PANEL, bay: B, floor: S} : shed ? doors ? {kind: ROLLER, bay: l / bays, floor: 60, hw: Math.min(2, l / bays * .3), hh: Math.min(2.1, tall * .32), cy: Math.min(2.1, tall * .32)} : {kind: RIBS, bay: 3, floor: 60} : {bay: B, floor: S, ...[null,
        {kind: GLASS, hw: B * .5 - .05, hh: S * .33, cy: S * .54}, {kind: GLASS, hw: B * .5 - .1, hh: S * .43, cy: S * .5}, {kind: GLASS, hw: B * .34, hh: S * .46, cy: S * .5}, {kind: GLASS, hw: B * .33, hh: S * .29, cy: S * .53}, null,
        {kind: DECK, hw: B * .5 - .22, hh: S * .29, cy: S * .56}, {kind: SCREEN, hw: B * .5 - .35, hh: S * .5 - .35, cy: S * .5}, {kind: SLATS}, {kind: GLASS, hw: B * .5 - .28, hh: S * .38, cy: S * .42}, null, {kind: DECK, hw: B * .5 - .3, hh: S * .5, cy: S * .5}, {kind: GLASS, hw: B * .5 - .04, hh: S * .212, cy: S * .55}, {kind: GLASS, hw: B * .5 - .04, hh: S * .46, cy: S * .5}, {kind: WINDOW, hw: Math.min(1.5, B * .3), hh: Math.min(.8, S * .27), cy: S * .5}][front]}
      pile.face([[p[0], y0 + lo + foot_, p[1]], [q[0], y0 + lo + foot_, q[1]], [q[0], y0 + hi, q[1]], [p[0], y0 + hi, p[1]]].reverse(), [[0, foot_], [l, foot_], [l, tall], [0, tall]].reverse(), {wall, trim, line, seed: (seed + i * .13) % 1, ...o, ...T.bricks.includes(w) ? {kind: (o.kind === PANEL ? WALL : o.kind) + OF_BRICK} : {}})
      if (shed || n === last) { const u = nx * .07, v = nz * .07, y = y0 + hi, cap = shed ? trim : wall.map(v => v * .72); pile.face([[p[0] + u, y - .32, p[1] + v], [q[0] + u, y - .32, q[1] + v], [q[0] + u, y + .06, q[1] + v], [p[0] + u, y + .06, p[1] + v]].reverse(), [[0, 0], [l, 0], [l, .4], [0, .4]].reverse(), {wall: cap, line, seed}) } // the metal capping
    }); if (out) return
    const deck = y0 + hi - (n === last && parts[n][3] !== 0 && r.length < 14 ? .45 : 0), shape = r.map(p => new THREE.Vector2(p[0], p[1]))
    for (const f of THREE.ShapeUtils.triangulateShape(shape, [])) { const v = f.map(k => [r[k][0], deck, r[k][1]]), up = (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]) - (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) > 0 ? v : v.reverse(); pile.face(up, up.map(p => [p[0] - X, p[2] - Z]), {wall: n < last ? wall : T.roofs[roof], kind: kind === 5 ? METAL : PLAIN, line}) }
  })
}

// Thickness, colour, what it is made of, metres between posts, how thick those are, and their colour. The last number is how far they stand up.
const FENCE = {brick: [.24, 'red', BRICK, 3.1, .46, 'red', .18], render: [.2, 'cream', PLAIN, 0], low: [.24, 'white', PLAIN, 3, .5, 'white', .18], redbrick: [.24, 'clinker', BRICK, 2.4, .42, 'clinker', .2], tanbrick: [.24, 'tan', BRICK, 3, .5, 'stone', .2], limestone: [.3, 'stone', PLAIN, 0],
  pillars: [.05, 'paling', BOARDS, 2.6, .5, 'stone', .18], paling: [.05, 'paling', BOARDS, 2.4, .1, 'paling', .02], pine: [.05, 'pine', BOARDS, 2.4, .1, 'pine', .02], mesh: [.02, 'grey', IRON, 3, .06, 'grey', .02], pickets: [.03, 'sage', IRON, 2.4, .07, 'sage', .04], rails: [.05, 'timber', IRON, 2.6, .13, 'timber', .05], hedge: [.8, 'hedge', HEDGE, 0]}
/** Walls and fences follow the ground in lengths of a few metres, with a pillar or a post between. */
function fence(piles, cast, solid, [kind, high, flat, feet, ...l], T) {
  const [thick, tone, made, every, post, stone, proud] = FENCE[kind], line = lines(l), wall = T.walls[T.names.indexOf(tone)], pier = T.walls[T.names.indexOf(stone ?? tone)]
  for (let i = 0; i + 3 < flat.length; i += 2) {
    const a = [flat[i], flat[i + 1]], b = [flat[i + 2], flat[i + 3]], y0 = feet[i / 2], y1 = feet[i / 2 + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (every || 5))), turn = Math.atan2(b[1] - a[1], b[0] - a[0]), pile = piles(...a); solid.strip(a, b, thick)
    for (let k = 0; k < n; k++) {
      const m = [lerp(a[0], b[0], (k + .5) / n), lerp(a[1], b[1], (k + .5) / n)], y = lerp(y0, y1, (k + .5) / n), p = [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)], q = [lerp(a[0], b[0], (k + 1) / n), lerp(a[1], b[1], (k + 1) / n)]
      pile.box([m[0], y - .4, m[1]], L / n + .02, high + .4, thick, turn, {wall, kind: made, bay: kind === 'mesh' ? .07 : .13, line}); if (made !== IRON) cast(...m)?.poly([p[0], y - .2, p[1]], [q[0], y - .2, q[1]], [q[0], y + high, q[1]], [p[0], y + high, p[1]])
      if (every) pile.box([p[0], lerp(y0, y1, k / n) - .4, p[1]], post, high + .4 + proud, post, turn, {wall: pier, kind: made === BRICK && pier === wall ? BRICK : PLAIN, line})
    }
  }
}
/** What stands at the kerb: a bus stop, a post box, or a cabinet for the telephone or the lights. `az` is which way the street is. */
function kerb(pile, [kind, x, z, y, az]) {
  const turn = az * Math.PI / 180, steel = {wall: [.34, .35, .36]}
  if (kind === 'bus_stop') { pile.box([x, y - .2, z], .07, 3.1, .07, turn, steel); pile.box([x, y + 2.25, z], .05, .62, .46, turn, {wall: [.045, .20, .10]}, 'under'); pile.box([x, y + 1.25, z], .06, .55, .32, turn, {wall: [.46, .47, .46]}, 'under') }
  else if (kind === 'post_box') { pile.box([x, y - .2, z], .46, 1.35, .42, turn, {wall: [.40, .022, .020]}); pile.box([x, y + 1.15, z], .52, .08, .48, turn, {wall: [.32, .02, .018]}, 'under') }
  else { pile.box([x, y - .2, z], 1.05, 1.42, .42, turn, {wall: [.12, .165, .125]}); pile.box([x, y - .2, z], 1.15, .3, .52, turn, {wall: [.30, .29, .27]}) }
}

const lit = {value: .02}, rise = {value: new THREE.Vector4(1, 0, 0, 0)}
const surface = more => material({
  side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: `in vec4 wall,trim,spot,gap;out vec3 vP;flat out vec3 vN,vW,vT;out vec2 vU;out float vE;flat out vec4 vG;flat out vec3 vS;flat out float vLine;out float vThere;uniform vec4 rise;uniform vec2 reach;
#ifdef CARS
  in vec4 place;in vec3 coat;
#endif
  in vec4 line;
  void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=normal;vW=wall.rgb*wall.rgb;vT=trim.rgb*trim.rgb;
#ifdef CARS
    float c=cos(place.w),s=sin(place.w);vP=vec3(vP.x*c-vP.z*s,vP.y,vP.x*s+vP.z*c)+place.xyz;vN=vec3(vN.x*c-vN.z*s,vN.y,vN.x*s+vN.z*c);vW=wall.r>.99?coat:wall.r>.9?coat*.5:vW;
#endif
    vLine=dot(line,rise)*.25-4.;float far=distance(vP.xz,cameraPosition.xz);vThere=clamp((reach.y-far)/(reach.y*.15),0.,1.)*(1.-clamp((reach.x-far)/12.,0.,1.));vE=wall.a*6.375;vU=spot.xy*.02;vG=vec4(gap.xyz*.04,gap.w);vS=vec3(spot.zw*.02,trim.a);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragment: /* glsl */`in vec3 vP;flat in vec3 vN,vW,vT;in vec2 vU;in float vE;flat in vec4 vG;flat in vec3 vS;flat in float vLine;in float vThere;uniform float lit;
  // How much of a pixel is covered by stripes that come once per unit and are w wide. It stays right however small they get, so a far wall of windows is one calm tone.
  float stripes(float t,float w,float f){vec2 e=vec2(t-f*.5,t+f*.5),i=floor(e)*w+clamp(fract(e)-.5+w*.5,0.,w);return clamp((i.y-i.x)/f,0.,1.);}
  float speck(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
  void main(){if(speck()>=vThere)discard;
    vec3 n=normalize(vN),to=cameraPosition-vP,v=normalize(to);if(dot(n,v)<0.)n=-n;float K=vG.w,seed=vS.z,line=vLine,of=step(31.5,K);K-=of*32.;
    vec2 P=max(vS.xy,.02),f=max(fwidth(vU),1e-4);vec3 a=vW;float gloss=.04,calm=.45,ao=mix(.52,1.,smoothstep(0.,1.15,vE)),alpha=1.,glass=0.,small=max(f.x/P.x,f.y/P.y);vec2 cell=vec2(0.);
    if(of>.5||K>7.5&&K<8.5){ // face brick, each one a little different, in pale mortar
      float j=max(stripes(vU.y/.086,.14,f.y/.086),stripes(vU.x/.24+floor(vU.y/.086)*.5,.05,f.x/.24)*smoothstep(.06,.02,f.y)),row=floor(vU.y/.086),one=hash1(vec2(floor(vU.x/.24+row*.5)*1.37+seed*9.,row*2.71)),far=smoothstep(.012,.045,f.y);
      a=mix(a*(.80+.40*mix(one,.5,far))*(.88+.24*texture(tNoise,vU*vec2(.31,.9)).b),vec3(.33,.30,.25),j*.5);
    }
    if(K>.5&&K<6.||K>14.5&&K<15.5||of>.5){ // rain draws faint streaks under the eaves, and the foot of a wall is splashed with soil
      a*=1.-.13*smoothstep(.45,.8,texture(tNoise,vec2((vP.x+vP.z)*.11,vP.y*.012+seed)).r)-.05*texture(tNoise,vP.xz*.03+vP.y*.05).a;
      a*=mix(vec3(.60,.53,.45),vec3(1.),smoothstep(-.12,.42,vU.y+.12*texture(tNoise,vP.xz*.17).r));
    }
    if(K<.5)a*=.94+.12*texture(tNoise,(vP.xz+vP.y*.7)*.043).a;
    else if(K<3.5||K>4.5&&K<5.5||K>11.5&&K<13.5){ // an opening in each bay
      vec2 t=vec2(vU.x/P.x,(vU.y-vG.z)/P.y+.5),w=2.*vG.xy/P,q=f/P;cell=floor(t)+seed*57.;float rim=K<1.5?.065:K<2.5?.04:.03;
      float hole=stripes(t.x,w.x,q.x)*stripes(t.y,w.y,q.y),in_=stripes(t.x,max(w.x-2.*rim/P.x,0.),q.x)*stripes(t.y,max(w.y-2.*rim/P.y,0.),q.y);
      if(K>4.5&&K<6.)a*=1.-.16*stripes(vU.x/.2,.4,f.x/.2);
      if(K<2.5){
        float half_=vG.x*2.,m=ceil(half_/(K<1.5?1.05:9.)),x=(fract(t.x)-.5)*P.x+vG.x,bar=m>1.5?stripes(x/(half_/m)+.5,.05*m/half_,f.x*m/half_):0.;glass=in_*(1.-bar);
        vec3 edge=K<1.5?vT:a*.45;a=mix(a,edge,hole-glass);
        // A window sits back in the wall, so its head and one side are in shade.
        float up=((fract(t.y)-.5)*P.y+vG.y)/(2.*vG.y);ao*=1.-.45*in_*smoothstep(.80,1.,up)*(K<1.5?1.:.3);
        // Under each window there is a sill that catches the light.
        if(K<1.5){float sill=stripes(t.x,w.x+.16/P.x,q.x)*stripes(t.y+(vG.y+.05)/P.y,.09/P.y,q.y);a=mix(a,a*1.18,sill);}
      }else if(K<6.){vec3 d=vT*(1.-.22*stripes(vU.y/(K<3.5?.52:.11),.10,f.y/(K<3.5?.52:.11)));a=mix(a,d,in_);a*=1.-.5*(hole-in_);gloss=mix(gloss,.12,in_);}
      else if(K<12.5){float up=clamp(((fract(t.y)-.5)*P.y+vG.y)/(2.*vG.y),0.,1.);a=mix(a,vT*mix(.45,1.25,stripes(vU.y/.24,.5,f.y/.24))*mix(1.,.45,up*up),hole);} // blades across an open deck, darker under its ceiling
      else{float h=mix(hash1(floor(vU/vec2(1.45,2.1))+cell),.5,smoothstep(.3,1.,max(f.x/1.45,f.y/2.1)));a=mix(a,vT*(.86+.2*h),in_);a*=1.-.35*(hole-in_)-.22*in_*max(stripes(vU.x/1.45,.045,f.x/1.45),stripes(vU.y/2.1,.03,f.y/2.1));}
    }else if(K<4.5)a*=(1.-.16*stripes(vU.x/.2,.4,f.x/.2))*(.95+.1*texture(tNoise,vU*.02).a);
    else if(K<6.5){float r=stripes(vU.y/.33,.16,f.y/.33),c=stripes(vU.x/.30+floor(vU.y/.33)*.5,.10,f.x/.30)*smoothstep(.25,.08,f.y);a*=(1.-.42*r)*(1.-.18*c)*(.78+.44*texture(tNoise,vU*.09+seed).a)*(.94+.12*texture(tNoise,vU*.9).b);gloss=.08;} // tiles in courses, some darker than others
    else if(K<7.5){a*=(1.-.26*stripes(vU.x/.76,.11,f.x/.76))*(.88+.24*texture(tNoise,vU*vec2(.05,.02)+seed).a);gloss=.12;calm=.72;}
    else if(K<8.5);
    else if(K<9.5)a*=(1.-.55*stripes(vU.x/.11,.12,f.x/.11))*(.75+.5*texture(tNoise,vec2(floor(vU.x/.11)*.13,vU.y*.05+seed)).r);
    else if(K<10.5)alpha=max(stripes(vU.x/P.x,.18,f.x/P.x),stripes(vU.y/.9,.06,f.y/.9)*.9);
    else if(K<11.5)a*=1.-.35*max(stripes(vU.x/P.x,.03/P.x,f.x/P.x),stripes(vU.y/P.y,.03/P.y,f.y/P.y));
    else if(K<14.5){ // glass behind silver strips that lean a little and never line up
      float lean=.045*sin(vU.x*.9),one=stripes((vU.x+vU.y*(.05+lean*.3))/1.9,.27,f.x/1.9),two=stripes((vU.x-vU.y*.06)/3.1+.3,.17,f.x/3.1),slab=stripes(vU.y/P.y,.10,f.y/P.y);
      float strip=max(one,two);a=mix(a*.35,vW,strip);a=mix(a,vW*.7,slab*(1.-strip));glass=(1.-strip)*(1.-slab);cell=floor(vU/vec2(1.9,P.y))+seed*57.;small=f.x/1.9;
    }
    else if(K<15.5);
    else if(K<16.5){ // clipped leaves
      vec4 g=texture(tNoise,vU*.55+vP.xz*.21),h=texture(tNoise,vU*1.9+vP.zx*.7);float t=mix(.5,g.r*.55+h.b*.45,smoothstep(.30,.04,f.y));t=mix(.5,t,1.6);a*=.25+1.5*t;a.g*=.86+.28*g.a;ao*=.5+.9*t;n=normalize(n+vec3(g.b-.5,h.r-.35,g.r-.5)*1.1);calm=.35;
    }else if(K<17.5){ // one half of a frond: leaflets, slanting outward
      float s=stripes((vU.x-vU.y*.5)/.09,.62,f.x/.09);alpha=mix(max(s,smoothstep(.2,.0,vU.y/P.x)),.8,smoothstep(.02,.06,f.x))*smoothstep(1.,.78,vU.y/P.x*(.8+.35*texture(tNoise,vec2(vU.x*1.7,seed)).r));calm=.15;a*=1.15-.4*vU.y/P.x;gloss=.1;
    }else if(K<18.5){a=mix(a,vec3(.17),max(stripes(vU.x,.035,f.x),stripes(vU.y/1.7,.02,f.y/1.7)));gloss=.5;calm=.3;}
    else{float r=floor(vU.y/.11);a*=(.80+.4*mix(hash1(vec2(floor(vU.x/.22+r*.5),r)),.5,smoothstep(.03,.12,f.y)))*(1.-.3*max(stripes(vU.y/.11,.09,f.y/.11),stripes(vU.x/.22+r*.5,.05,f.x/.22)*smoothstep(.1,.03,f.y)))*(.8+.4*texture(tNoise,vP.xz*.09).a);}
    if(alpha<.06)discard;
    // Light is looked up a step in front of the wall, because the maps see the building itself as shade.
    vec3 p=vP+n*1.4;float out_=beyond(p),sv=pow(skyVis(p),.72)*ao*(out_<1.?mix(openSide(p,n),1.,out_):1.),s=sunlight(p,n)*smoothstep(line-1.,line+2.5,vP.y);vec3 L=lightOn(n,v,sv,ao,s,0.);
    // The eye takes the blue of the morning sky for granted, so a pale wall or roof still looks pale and not blue.
    L=mix(L,vec3(dot(L,vec3(.3,.59,.11))),calm);vec3 col=a*L;
    if(gloss>.05){vec3 h=normalize(v+sun);col+=sunCol*s*max(dot(n,sun),0.)*gloss*pow(max(dot(n,h),0.),24.)*.2+skyBase(reflect(-v,n))*pow(clamp(1.-dot(n,v),0.,1.),5.)*gloss*sv*.6;}
    if(glass>.002){
      float h1=mix(hash1(cell+.5),.5,smoothstep(.3,.8,small)),h2=mix(hash1(cell*1.7+9.),.5,smoothstep(.3,.8,small)),office=step(1.5,K);
      vec3 r=reflect(-v,normalize(n+vec3(h1-.5,(h2-.5)*.6,.5-h1)*.10));r.y=abs(r.y);float fr=mix(.07,.20,office)+.80*pow(clamp(1.-dot(n,v),0.,1.),5.);
      // The panes give back the sky, and lower down the dark trees across the road. Blinds are drawn behind some.
      vec3 g=skyBase(r)*mix(vec3(.30),vec3(1.),smoothstep(.015,.16,r.y))*fr*mix(vec3(1.),vT*3.2+.35,office)*max(sv,.35)+mix(vec3(.012,.014,.016),vT*.35,office)*(horizon+zenith)*.5+vec3(.30,.28,.24)*step(.72,h2)*(1.-office)*sv*horizon*.35;
      g+=sunCol*smoothstep(.9982,.9998,dot(r,sun))*s*1.6;g+=vec3(1.,.60,.27)*(.16+.30*h2)*step(1.-lit*mix(1.,.5,office),h1)/max(exposure,.6);
      col=mix(col,g,glass);
    }
    ${OUT}outColor.a=alpha;}`,
  uniforms: {lit, rise, reach: {value: new THREE.Vector2(-99, 1e5)}}, ...more
})
/** Poles and lamp arms: ribbons that face the eye. One thinner than a pixel is drawn a pixel wide and fades instead. */
const pole = () => material({
  side: THREE.DoubleSide, alphaToCoverage: true, vertex: 'in vec3 far,tone;in float rad,side;out vec3 vP,vN,vC;out float vA;void main(){float d=distance(position,cameraPosition),w=max(rad,d*pix*.6);vec3 t=normalize(far-position),v=normalize(cameraPosition-position),b=normalize(cross(t,v));vP=position+b*side*w;vN=normalize(v+b*side*1.2);vC=tone;vA=rad/w;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
  fragment: `in vec3 vP,vN,vC;in float vA;void main(){if(vA<.05)discard;vec3 n=normalize(vN),col=vC*lightOn(n,normalize(cameraPosition-vP),pow(skyVis(vP),.72),1.,sunlight(vP,n),0.);${OUT}outColor.a=clamp(vA*1.1,0.,1.);}`
})
function poles(sticks) {
  const p = [], q = [], r = [], s = [], c = [], idx = []; for (const [a, b, ra, rb, col] of sticks) { const o = p.length / 3, end = b.map((v, i) => v * 2 - a[i]); p.push(...a, ...a, ...b, ...b); q.push(...b, ...b, ...end, ...end); r.push(ra, ra, rb, rb); s.push(-1, 1, -1, 1); for (let k = 0; k < 4; k++) c.push(...col); idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3) }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', p, 3], ['normal', p, 3], ['uv', new Float32Array(s.length * 2), 2], ['far', q, 3], ['tone', c, 3], ['rad', r, 1], ['side', s, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(idx); return new THREE.Mesh(g, pole())
}

/** Everything people built within 450 m of the trail, all round the lake. */
export async function town(stage) {
  const {scene, shade, mirror, step} = stage, T = book(), base = new Map(), small = new Map(), casts = new Map(), out = new Outlines(), path = lap.path, dark = flatDepth()
  const at = (map, size, make) => (x, z) => { const i = Math.floor(x / size), j = Math.floor(z / size), k = i + j * 4096; return map.get(k) ?? map.set(k, make((i + .5) * size, (j + .5) * size)).get(k) }
  const pile = at(base, BASE, (x, z) => new Pile(x, z)), more = at(small, SMALL, (x, z) => new Pile(x, z)), caster = at(casts, SHADES, () => new Caster())
  const way = (x, z) => { let d = 1e9, w = 0; for (let i = 0; i < path.length; i += 9) { const e = (path[i][0] - x) ** 2 + (path[i][1] - z) ** 2; if (e < d) { d = e; w = i } } return [Math.sqrt(d), path[w]] }, cast = (x, z) => way(x, z)[0] < SHADE ? caster(x, z) : null
  let t = performance.now(); const rest = async () => { if (performance.now() - t > 24) { await step(); t = performance.now() } }
  for (const h of T.houses) {
    const [d, p] = way(h.x, h.z), c = Math.cos(h.turn), s = Math.sin(h.turn), dark_ = d < SHADE + 12 ? caster(h.x, h.z) : null; house(pile(h.x, h.z), more(h.x, h.z), dark_, h, T, [(p[0] - h.x) / d, (p[1] - h.z) / d])
    for (const r of h.rects) { const [a, b, e, f] = r.b, ring = [[a, b], [e, b], [e, f], [a, f]].map(([u, v]) => [h.x + u * c - v * s, h.z + u * s + v * c]); out.add(ring); dark_?.prism(ring, h.base - .3, h.base + (r.up ? 2 : 1) * WALL_H) } await rest()
  }
  for (const b of T.blocks) { const x = b[0] / 10, z = b[1] / 10; block(pile(x, z), way(x, z)[0] < SHADE + 25 ? caster(x, z) : null, r => out.add(r), b, T); await rest() }
  for (const f of T.fences) { fence(pile, cast, out, f, T); await rest() }
  for (const p of T.plants) plant(pile(p[1], p[2]), p); for (const k of T.kerbs) kerb(more(k[1], k[2]), k)
  const parked = new Parked(stage, T.cars, cast, out, {Pile, surface, lines}), all = [], near = [], solid = surface(), fine = surface(); fine.uniforms.reach = {value: new THREE.Vector2(-99, NEAR)}; await rest()
  for (const p of base.values()) { const m = p.mesh(solid); m.name = 'houses'; m.renderOrder = HOUSES; m.layers.enable(mirror); scene.add(m); all.push(m); await rest() }
  for (const p of small.values()) { const m = p.mesh(fine); m.name = 'house trim'; m.renderOrder = HOUSES; const b = m.geometry.boundingBox; m.userData.box = [b.min.x * .01 + p.x, b.min.z * .01 + p.z, b.max.x * .01 + p.x, b.max.z * .01 + p.z]; m.visible = false; scene.add(m); near.push(m); await rest() }
  for (const c of casts.values()) if (c.i.length) { shade.add(c.mesh(dark)); await rest() } out.done()
  const sticks = [], steel = [.36, .37, .38]
  for (const [x, z, y, az] of T.lights) { const a = az * Math.PI / 180, dx = Math.sin(a), dz = -Math.cos(a); sticks.push([[x, y - .2, z], [x, y + 7.8, z], .085, .05, steel], [[x, y + 7.75, z], [x + dx * 1.9, y + 8.15, z + dz * 1.9], .04, .035, steel], [[x + dx * 1.8, y + 8.12, z + dz * 1.8], [x + dx * 2.4, y + 8.16, z + dz * 2.4], .09, .07, steel]) }
  if (sticks.length) { const m = poles(sticks); m.layers.enable(mirror); scene.add(m) }
  stage.forest?.add?.(gardens())
  // The survey sees a crown and the map a car, now and then in the same place. The car stays.
  stage.forest?.clear?.(t => parked.feet.some(c => { const u = t.x - c.x, v = t.z - c.z; if (u * u + v * v > 9) return false; const C = Math.cos(c.t), S = Math.sin(c.t), a = u * C - v * S; return a > c.a - .4 && a < c.b + .4 && Math.abs(u * S + v * C) < c.w + .4 }))
  const S = T.suns
  return {
    parked, pieces: all, near, walls: out, solid: (x, z, r) => out.solid(x, z, r),
    update() {
      const alt = Math.asin(U.sun.value.y) * 57.29578, w = rise.value; lit.value = lerp(.09, .012, smooth(-1.5, 2.5, alt)) // a few kitchens are lit before sunrise, and fewer as the light comes up
      w.set(0, 0, 0, 0); let i = 0; while (i < 2 && alt > S[i + 1]) i++; const f = clamp((alt - S[i]) / (S[i + 1] - S[i])); w.setComponent(i, 1 - f); w.setComponent(i + 1, f)
    },
    lists(camera) {
      const {x, z} = camera.position; for (const m of near) { const b = m.userData.box, d = Math.hypot(Math.max(b[0] - x, x - b[2], 0), Math.max(b[1] - z, z - b[3], 0)); m.visible = d < NEAR; m.geometry.setDrawRange(0, m.geometry.userData.ends[+(d < CLOSE)]) }
      parked.lists(camera)
    }
  }
}
