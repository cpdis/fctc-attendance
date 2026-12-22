// The real houses, offices, sheds and fences round the lake. Outlines and heights come from the map, and how they look from
// tools/looks.py. Each stretch gets the ones that show from it, built once as a few large meshes.
import * as THREE from 'three'
import text from '../data/town.json'
import {HALF, clamp, data, height, lerp, random, smooth, trail} from './world.js'
import {OUT, material} from './light.js'

const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0)), whole = b => new Int16Array(bytes(b).buffer)
let read
function book() {
  if (read) return read
  const t = JSON.parse(text), raw = whole(t.houses), houses = []
  for (let i = 0; i < raw.length;) {
    const [x, z, turn, base, s, n] = raw.subarray(i, i += 6), rects = []
    for (let k = 0; k < n; k++, i += 5) rects.push({b: [0, 1, 2, 3].map(j => raw[i + j] / 20), up: raw[i + 4]})
    houses.push({x: x / 10, z: z / 10, turn: turn / 1000, base: base / 10, roof: s & 15, wall: s >> 4 & 31, floors: (s >> 9 & 1) + 1, face: s >> 10 & 3, small: s >> 12 & 1, balcony: s >> 13 & 1, posts: s >> 14 & 1, rects})
  }
  t.lie.h = bytes(t.lie.h); return read = {...t, houses}
}
/** How high dry ground is above the lake, past the edge of the maps. It climbs gently away from the water. */
export function level(x, z) {
  const {lie: l} = book(), [cx, cz] = data.centre ?? [0, 0], u = clamp((x + cx - l.x) / l.step, 0, l.nx - 1.001), v = clamp((z + cz - l.z) / l.step, 0, l.h.length / l.nx - 1.001), i = u | 0, j = v | 0, k = j * l.nx + i, a = u - i, b = v - j
  return lerp(.7, lerp(lerp(l.h[k], l.h[k + 1], a), lerp(l.h[k + l.nx], l.h[k + l.nx + 1], a), b) / 10, smooth(HALF, HALF + 90, Math.max(Math.abs(x), Math.abs(z))))
}
let dry = level
const foot = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < HALF - 1 ? height(x, z) : dry(x, z)

// What a surface is made of. The number travels with each corner.
const PLAIN = 0, WINDOW = 1, GLASS = 2, DOOR = 3, RIBS = 4, ROLLER = 5, TILE = 6, METAL = 7, BRICK = 8, BOARDS = 9, IRON = 10, PANEL = 11
/** Large pieces, in few buffers. Most values are bytes, because the hill alone looks out over nine hundred houses. */
class Pile {
  constructor() { this.p = []; this.n = []; this.w = []; this.t = []; this.a = []; this.b = []; this.c = []; this.i = [] }
  /** Four corners going round, with where they are on the surface in metres. `o` says what is on it. */
  face(q, uv, {wall, trim = [.02, .02, .025], kind = PLAIN, bay = 3, floor = 2.7, hw = 0, hh = 0, cy = 0, eave = null, line = 0, seed = 0}) {
    const o = this.p.length / 3, e = q[1].map((v, i) => v - q[0][i]), f = q[2].map((v, i) => v - q[0][i]), m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...m) || 1, code = v => clamp(Math.sqrt(v), 0, 1) * 255
    q.forEach((v, k) => {
      this.p.push(...v); this.n.push(...m.map(x => x / l * 127), 0); this.w.push(...wall.map(code), clamp(eave ? eave[k] * 40 : 255, 0, 255)); this.t.push(...trim.map(code), seed * 255)
      this.a.push(uv[k][0] * 50, uv[k][1] * 50, bay * 50, floor * 50); this.b.push(clamp(hw * 25, 0, 255), clamp(hh * 25, 0, 255), clamp(cy * 25, 0, 255), kind); this.c.push(line)
    })
    for (let k = 2; k < q.length; k++) this.i.push(o, o + k - 1, o + k)
  }
  box(at, w, h, d, turn, o, skip = '') { // centre of the foot, sizes, and which way its width runs
    const c = Math.cos(turn), s = Math.sin(turn), P = (u, y, v) => [at[0] + u * c - v * s, at[1] + y, at[2] + u * s + v * c], W = w / 2, D = d / 2
    for (const [u0, v0, u1, v1, l] of [[W, -D, -W, -D, w], [-W, D, W, D, w], [W, D, W, -D, d], [-W, -D, -W, D, d]]) this.face([P(u0, 0, v0), P(u1, 0, v1), P(u1, h, v1), P(u0, h, v0)], [[0, 0], [l, 0], [l, h], [0, h]], o)
    if (skip !== 'top') this.face([P(-W, h, D), P(W, h, D), P(W, h, -D), P(-W, h, -D)], [[0, 0], [w, 0], [w, d], [0, d]], {...o, kind: PLAIN, hw: 0})
    if (skip === 'under') this.face([P(-W, 0, -D), P(W, 0, -D), P(W, 0, D), P(-W, 0, D)], [[0, 0], [w, 0], [w, d], [0, d]], {...o, kind: PLAIN, hw: 0})
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(), set = (k, a, n, unit) => g.setAttribute(k, new THREE.BufferAttribute(a, n, unit)), n = this.p.length / 3
    set('position', new Float32Array(this.p), 3); set('normal', new Int8Array(this.n), 4, true); set('wall', new Uint8Array(this.w), 4, true); set('trim', new Uint8Array(this.t), 4, true); set('spot', new Int16Array(this.a), 4); set('gap', new Uint8Array(this.b), 4); set('line', new Uint8Array(this.c), 1)
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); return new THREE.Mesh(g, mat)
  }
}

const WALL_H = 2.75, PITCH = .445
/** One house: walls cut into bays with a window or a door in each, and hipped roofs that meet in valleys. */
function house(pile, h, [cx, cz], line, away, T) {
  const X = h.x - cx, Z = h.z - cz, R = random(Math.round(h.x * 13 + h.z * 7919)), c = Math.cos(h.turn), s = Math.sin(h.turn), fine = away < 340, seed = R(), y0 = foot(X, Z) + .12, P = (u, y, v) => [X + u * c - v * s, y0 + y, Z + u * s + v * c]
  const wall = T.walls[h.wall], roof = T.roofs[h.roof], letter = 'KGSWOTRBFP'[h.roof], flat = letter === 'F', frame = R() < .55 ? [.035, .035, .038] : [.50, .50, .48], pale = 'OTRB'.includes(letter) ? [.44, .40, .33] : [.50, .50, .49], metal = T.metal[h.roof], hut = letter === 'P', door = R() < .5 ? pale : roof.map(v => v * .8 + .05)
  const storeys = r => r.up ? 2 : 1, all = h.rects.map(r => ({...r, top: storeys(r) * WALL_H})), base = {wall, line, seed}; let garage = !h.small && h.face
  // Which side looks at the lake: that is where the balcony or the columns are.
  const out = [[0, 1], [1, 0], [0, -1], [-1, 0]]
  all.forEach((r, i) => {
    const [a, b, d, e] = r.b, edges = [[2, d, b, d, e, 1, 0], [3, d, e, a, e, 0, 1], [0, a, e, a, b, -1, 0], [1, a, b, d, b, 0, -1]] // face number as the baker counts it is quarter turns from +u
    for (const [k, u0, v0, u1, v1, nu, nv] of edges) for (let f = 0; f < storeys(r); f++) {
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
        if (street && f === 0 && garage !== false && l > 6.4) { garage = false; cuts.push([5.6, DOOR, 2.45, 1.1, 1.1, door]); if (l > 8.5) cuts.push([2.2, DOOR, .5, 1.05, 1.05, R() < .5 ? [.10, .05, .03] : frame]) }
        const rest = l - cuts.reduce((q, m) => q + m[0], 0), n = fine ? Math.max(rest > 1 ? 1 : 0, Math.round(rest / 3.3)) : rest > 1 ? 1 : 0
        for (let q = 0; q < n; q++) { const w = rest / n, z = R(); if (h.small || w < 1.4 && !(!fine && w > 1.4) || z < .13) cuts.push([w, PLAIN, 0, 0, 0, frame]); else if (f === 0 && !street && z > .72 && w > 2.6) cuts.push([w, WINDOW, 1.2, 1.05, 1.08, frame]); else cuts.push([w, WINDOW, Math.min(w * .36, .5 + R() * .65), f ? .55 : .62, 1.52, frame]) }
        if (!cuts.length) cuts.push([l, PLAIN, 0, 0, 0, frame]); else if (!n && rest > .01) cuts.push([rest, PLAIN, 0, 0, 0, frame])
        for (const [w, kind, hw, hh, cy, trim] of cuts) {
          const low = f ? 0 : -.9, y1 = f * WALL_H, A = [u0 + du * t, v0 + dv * t], B = [u0 + du * (t + w), v0 + dv * (t + w)], up = WALL_H + (flat && f === storeys(r) - 1 ? .45 : 0), bay = !fine && kind === WINDOW ? w / Math.max(1, Math.round(w / 3.4)) : w, eave = f === storeys(r) - 1 && !flat ? [up - low, up - low, 0, 0] : [6, 6, 6, 6]
          pile.face([P(A[0], y1 + low, A[1]), P(B[0], y1 + low, B[1]), P(B[0], y1 + up, B[1]), P(A[0], y1 + up, A[1])].reverse(), [[0, low], [w, low], [w, up], [0, up]].reverse(), {...base, trim, kind, bay, floor: 12, hw, hh, cy: cy + 0, eave: eave.reverse(), seed: (seed + q01(A[0] + f * 3)) % 1})
          t += w
        }
      }
    }
    if (flat) { const y = r.top + .1; pile.face([P(a, y, b), P(a, y, e), P(d, y, e), P(d, y, b)], [[0, 0], [1, 0], [1, 1], [0, 1]], {...base, wall: roof}); return }
    const E = hut ? 1.5 : h.small ? .25 : .5, W = d - a, D = e - b, along = W >= D, half = Math.min(W, D) / 2 + E, pitch = hut ? .24 : Math.min(PITCH, 3.9 / half), y = r.top - .02, top = y + half * pitch, m = Math.max(0, Math.abs(W - D) / 2), mu = (a + d) / 2, mv = (b + e) / 2, A = a - E, B = b - E, C = d + E, F = e + E, q0 = along ? [mu - m, mv] : [mu, mv - m], q1 = along ? [mu + m, mv] : [mu, mv + m], slope = half * Math.hypot(1, pitch), top_ = {...base, wall: roof, kind: metal ? METAL : TILE}
    const S0 = P(q0[0], top, q0[1]), S1 = P(q1[0], top, q1[1]), a0 = P(A, y, B), a1 = P(C, y, B), a2 = P(C, y, F), a3 = P(A, y, F), LU = C - A, LV = F - B
    if (along) { pile.face([a1, a0, S0, S1], [[LU, 0], [0, 0], [half, slope], [LU - half, slope]], top_); pile.face([a3, a2, S1, S0], [[0, 0], [LU, 0], [LU - half, slope], [half, slope]], top_); pile.face([a0, a3, S0], [[0, 0], [LV, 0], [half, slope]], top_); pile.face([a2, a1, S1], [[0, 0], [LV, 0], [half, slope]], top_) }
    else { pile.face([a0, a3, S1, S0], [[0, 0], [LV, 0], [LV - half, slope], [half, slope]], top_); pile.face([a2, a1, S0, S1], [[LV, 0], [0, 0], [half, slope], [LV - half, slope]], top_); pile.face([a1, a0, S0], [[0, 0], [LU, 0], [half, slope]], top_); pile.face([a3, a2, S1], [[0, 0], [LU, 0], [half, slope]], top_) }
    if (away < 620) { // the gutter, and close by the boards under the eaves
      const g = -.19, G = {...base, wall: metal || 'KG'.includes(letter) ? roof.map(v => v * .7 + .05) : [.42, .39, .33]}
      for (const [m0, m1] of [[a1, a0], [a0, a3], [a3, a2], [a2, a1]]) pile.face([[m0[0], m0[1] + g, m0[2]], [m1[0], m1[1] + g, m1[2]], m1, m0], [[0, 0], [1, 0], [1, .2], [0, .2]], G)
      if (away < 180) pile.face([P(A, y + g, B), P(C, y + g, B), P(C, y + g, F), P(A, y + g, F)], [[0, 0], [1, 0], [1, 1], [0, 1]], {...base, wall: [.40, .39, .36], eave: [.25, .25, .25, .25]})
    }
  })
  if ((h.balcony || h.posts) && away < 700) {
    const r = all[0], [a, b, d, e] = r.b, side = [[d, (b + e) / 2, 1, 0, e - b], [a, (b + e) / 2, -1, 0, e - b], [(a + d) / 2, e, 0, 1, d - a], [(a + d) / 2, b, 0, -1, d - a]].sort((p, q) => (q[2] * c - q[3] * s) - (p[2] * c - p[3] * s))[0], [u, v, nu, nv, L] = side, deep = 1.8, wide = Math.min(L - 1, 11), turn = h.turn + (nu ? Math.PI / 2 : 0), C = P(u + nu * deep / 2, 0, v + nv * deep / 2), white = {...base, wall: [.60, .59, .56]}
    if (h.balcony) { pile.box([C[0], y0 + WALL_H - .2, C[2]], wide, .24, deep, turn, white, 'under'); const Q = P(u + nu * deep, 0, v + nv * deep); pile.box([Q[0], y0 + WALL_H + .04, Q[2]], wide, 1, .03, turn, {...base, wall: [.10, .13, .14], kind: IRON, bay: .5}, 'top'); pile.box([Q[0], y0 + WALL_H + 1.02, Q[2]], wide, .06, .06, turn, {...base, wall: [.10, .13, .14]}) } else pile.box([C[0], y0 + r.top - .3, C[2]], wide, .3, deep, turn, white, 'under')
    const n = Math.max(2, Math.round(wide / 3)); for (let i = 0; i <= n; i++) { const t = (i / n - .5) * (wide - .4), p = P(u + nu * (deep - .2) + (nu ? 0 : t), 0, v + nv * (deep - .2) + (nu ? t : 0)); pile.box([p[0], y0 - .4, p[2]], .32, (h.balcony ? WALL_H : r.top) + .2, .32, turn, white, 'top') }
  }
}
const q01 = v => Math.abs(v * .37) % 1

/** An outline drawn in by some metres, for upper floors and plant rooms that stand back from the edge. */
function inset(ring, by) {
  if (!by) return ring; const n = ring.length
  return ring.map((p, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], u = norm(p[0] - a[0], p[1] - a[1]), v = norm(b[0] - p[0], b[1] - p[1]), m = [-u[1] - v[1], u[0] + v[0]], k = by * 2 / Math.max(.6, m[0] * m[0] + m[1] * m[1]); return [p[0] + m[0] * k, p[1] + m[1] * k] })
}
const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l] }
/** An office or a shed: its outline drawn up in one or more parts, each with a front of its own. */
function block(pile, [x, z, , roof, flat, parts], [cx, cz], line, T) {
  const X = x / 10 - cx, Z = z / 10 - cz, R = random(x * 31 + z), y0 = foot(X, Z), seed = R(); let ring = []; for (let i = 0; i < flat.length; i += 2) ring.push([X + flat[i] / 10, Z + flat[i + 1] / 10])
  let area = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1] }); if (area < 0) ring.reverse() // clockwise as seen from above, so that every wall faces out
  const last = parts.length - 1
  parts.forEach(([back, lo, hi, kind, w, t, floor, bay], n) => {
    const r = inset(ring, back), wall = T.walls[w], trim = T.walls[t], tall = hi - lo, S = tall / Math.max(1, Math.round(tall / floor))
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < .2) return
      const B = l / Math.max(1, Math.round(l / bay)), foot_ = lo ? 0 : -1.4, shed = kind === 5, doors = shed && l > 11 && R() < .6, bays = Math.max(1, Math.round(l / (bay * 1.6)))
      const o = kind === 0 ? {kind: PANEL, bay: B, floor: S} : shed ? doors ? {kind: ROLLER, bay: l / bays, floor: 60, hw: Math.min(2, l / bays * .3), hh: Math.min(2.1, tall * .32), cy: Math.min(2.1, tall * .32)} : {kind: RIBS, bay: 3, floor: 60} : {kind: GLASS, bay: B, floor: S, ...[null, {hw: B * .5 - .05, hh: S * .33, cy: S * .54}, {hw: B * .5 - .1, hh: S * .43, cy: S * .5}, {hw: B * .34, hh: S * .46, cy: S * .5}, {hw: B * .33, hh: S * .29, cy: S * .53}][kind]}
      pile.face([[p[0], y0 + lo + foot_, p[1]], [q[0], y0 + lo + foot_, q[1]], [q[0], y0 + hi, q[1]], [p[0], y0 + hi, p[1]]].reverse(), [[0, foot_], [l, foot_], [l, tall], [0, tall]].reverse(), {wall, trim, line, seed: (seed + i * .13) % 1, ...o})
      if (shed) { const u = (q[1] - p[1]) / l * .07, v = (p[0] - q[0]) / l * .07, y = y0 + hi; pile.face([[p[0] + u, y - .32, p[1] + v], [q[0] + u, y - .32, q[1] + v], [q[0] + u, y + .06, q[1] + v], [p[0] + u, y + .06, p[1] + v]].reverse(), [[0, 0], [l, 0], [l, .4], [0, .4]].reverse(), {wall: trim, line, seed}) } // the metal capping
    })
    const deck = y0 + hi - (n === last && parts[n][3] !== 0 && r.length < 14 ? .45 : 0), shape = r.map(p => new THREE.Vector2(p[0], p[1]))
    for (const f of THREE.ShapeUtils.triangulateShape(shape, [])) { const v = f.map(k => [r[k][0], deck, r[k][1]]), up = (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]) - (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) > 0 ? v : v.reverse(); pile.face(up, up.map(p => [p[0] - X, p[2] - Z]), {wall: n < last ? wall : T.roofs[roof], kind: kind === 5 ? METAL : PLAIN, line}) }
  })
}

const FENCE = {brick: [.24, 'red', BRICK, 3.1, .46, 'red'], render: [.2, 'cream', PLAIN, 0], low: [.24, 'white', PLAIN, 3, .5, 'white'], ochre: [.22, 'ochre', PLAIN, 3.6, .5, 'ochre'], pillars: [.05, 'paling', BOARDS, 2.6, .5, 'stone'], paling: [.05, 'paling', BOARDS, 2.4, .1, 'paling'], mesh: [.02, 'grey', IRON, 3, .06, 'grey']}
/** Walls and fences follow the ground in lengths of a few metres, with a pillar or a post between. */
function fence(pile, [kind, high, flat], [cx, cz], line, T, near) {
  const [thick, tone, made, every, post, stone] = FENCE[kind], wall = T.walls[T.names.indexOf(tone)], pier = T.walls[T.names.indexOf(stone ?? tone)]
  for (let i = 0; i + 3 < flat.length; i += 2) {
    const a = [flat[i] - cx, flat[i + 1] - cz], b = [flat[i + 2] - cx, flat[i + 3] - cz], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (every || 5))), turn = Math.atan2(b[1] - a[1], b[0] - a[0]); if (near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) > 420) continue
    for (let k = 0; k < n; k++) {
      const m = [lerp(a[0], b[0], (k + .5) / n), lerp(a[1], b[1], (k + .5) / n)], y = foot(...m), iron = kind === 'ochre' && k % 3 === 1
      if (iron) { pile.box([m[0], y - .3, m[1]], L / n, .9, thick, turn, {wall, line}); pile.box([m[0], y + .6, m[1]], L / n, high - .75, .03, turn, {wall: [.02, .02, .022], kind: IRON, bay: .12, line}, 'top') } else pile.box([m[0], y - .3, m[1]], L / n + .02, high + .3, thick, turn, {wall, kind: made, bay: .11, line})
      if (every) { const p = [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]; pile.box([p[0], foot(...p) - .3, p[1]], post, high + (kind === 'mesh' || kind === 'paling' ? .32 : .48), post, turn, {wall: pier, line}) }
    }
  }
}

const surface = () => material({
  side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: `in vec4 wall,trim,spot,gap;in float line;out vec3 vP;flat out vec3 vN,vW,vT;out vec2 vU;out float vE;flat out vec4 vG;flat out vec3 vS;
  void main(){vP=position;vN=normal;vW=wall.rgb*wall.rgb;vT=trim.rgb*trim.rgb;vE=wall.a*6.375;vU=spot.xy*.02;vG=vec4(gap.xyz*.04,gap.w);vS=vec3(spot.zw*.02,trim.a);vS.z+=floor(line)*2.;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: /* glsl */`in vec3 vP;flat in vec3 vN,vW,vT;in vec2 vU;in float vE;flat in vec4 vG;flat in vec3 vS;uniform float lit;
  // How much of a pixel is covered by stripes that come once per unit and are w wide. It stays right however small they get, so a far wall of windows is one calm tone.
  float stripes(float t,float w,float f){vec2 e=vec2(t-f*.5,t+f*.5),i=floor(e)*w+clamp(fract(e)-.5+w*.5,0.,w);return clamp((i.y-i.x)/f,0.,1.);}
  void main(){if(vP.y<clipY)discard;
    vec3 n=normalize(vN),to=cameraPosition-vP,v=normalize(to);if(dot(n,v)<0.)n=-n;float K=vG.w,seed=fract(vS.z*.5)*2.,line=floor(vS.z*.5)*.25-4.;
    vec2 P=max(vS.xy,.02),f=max(fwidth(vU),1e-4);vec3 a=vW;float gloss=.04,ao=mix(.52,1.,smoothstep(0.,1.15,vE)),alpha=1.,glass=0.,small=max(f.x/P.x,f.y/P.y);vec2 cell=vec2(0.);
    if(K<.5)a*=.94+.12*texture(tNoise,(vP.xz+vP.y*.7)*.043).a;
    else if(K<3.5||K>4.5&&K<5.5){ // an opening in each bay
      vec2 t=vec2(vU.x/P.x,(vU.y-vG.z)/P.y+.5),w=2.*vG.xy/P,q=f/P;cell=floor(t)+seed*57.;float rim=K<1.5?.065:K<2.5?.04:.03;
      float hole=stripes(t.x,w.x,q.x)*stripes(t.y,w.y,q.y),in_=stripes(t.x,max(w.x-2.*rim/P.x,0.),q.x)*stripes(t.y,max(w.y-2.*rim/P.y,0.),q.y);
      a*=.95+.10*texture(tNoise,(vP.xz+vP.y*.7)*.043).a;if(K>4.5)a*=1.-.16*stripes(vU.x/.2,.4,f.x/.2);
      if(K<2.5){
        float half_=vG.x*2.,m=ceil(half_/(K<1.5?1.05:9.)),x=(fract(t.x)-.5)*P.x+vG.x,bar=m>1.5?stripes(x/(half_/m)+.5,.05*m/half_,f.x*m/half_):0.;glass=in_*(1.-bar);
        vec3 edge=K<1.5?vT:a*.45;a=mix(a,edge,hole-glass);
        // A window sits back in the wall, so its head and one side are in shade.
        float up=((fract(t.y)-.5)*P.y+vG.y)/(2.*vG.y);ao*=1.-.45*in_*smoothstep(.80,1.,up)*(K<1.5?1.:.3);
        // Under each window there is a sill that catches the light.
        if(K<1.5){float sill=stripes(t.x,w.x+.16/P.x,q.x)*stripes(t.y+(vG.y+.05)/P.y,.09/P.y,q.y);a=mix(a,a*1.18,sill);}
      }else{vec3 d=vT*(1.-.22*stripes(vU.y/(K<3.5?.52:.11),.10,f.y/(K<3.5?.52:.11)));a=mix(a,d,in_);a*=1.-.5*(hole-in_);gloss=mix(gloss,.12,in_);}
    }else if(K<4.5)a*=(1.-.16*stripes(vU.x/.2,.4,f.x/.2))*(.95+.1*texture(tNoise,vU*.02).a);
    else if(K<6.5){float r=stripes(vU.y/.33,.16,f.y/.33),c=stripes(vU.x/.30+floor(vU.y/.33)*.5,.10,f.x/.30)*smoothstep(.25,.08,f.y);a*=(1.-.42*r)*(1.-.18*c)*(.78+.44*texture(tNoise,vU*.09+seed).a)*(.94+.12*texture(tNoise,vU*.9).b);gloss=.12;} // tiles in courses, some darker than others
    else if(K<7.5){a*=(1.-.26*stripes(vU.x/.76,.11,f.x/.76))*(.93+.14*texture(tNoise,vU*.03+seed).a);gloss=.30;}
    else if(K<8.5){float j=max(stripes(vU.y/.086,.14,f.y/.086),stripes(vU.x/.24+floor(vU.y/.086)*.5,.05,f.x/.24)*smoothstep(.06,.02,f.y));a=mix(a*(.86+.28*texture(tNoise,vU*vec2(1.1,3.)).b),vec3(.27,.245,.21),j*.55);}
    else if(K<9.5)a*=(1.-.55*stripes(vU.x/.11,.12,f.x/.11))*(.75+.5*texture(tNoise,vec2(floor(vU.x/.11)*.13,vU.y*.05+seed)).r);
    else if(K<10.5)alpha=max(stripes(vU.x/P.x,.18,f.x/P.x),stripes(vU.y/.9,.06,f.y/.9)*.9);
    else a*=1.-.35*max(stripes(vU.x/P.x,.03/P.x,f.x/P.x),stripes(vU.y/P.y,.03/P.y,f.y/P.y));
    if(alpha<.06)discard;
    // Light is looked up a step in front of the wall, because the maps see the building itself as shade.
    vec3 p=vP+n*1.4;float sv=skyShare(p,n,ao,0.),s=sunlight(p,n)*smoothstep(line-1.,line+2.5,vP.y);vec3 col=a*lightOn(n,v,sv,ao,s,0.);
    if(gloss>.05){vec3 h=normalize(v+sun);col+=sunCol*s*max(dot(n,sun),0.)*gloss*pow(max(dot(n,h),0.),24.)*.2+skyBase(reflect(-v,n))*pow(1.-max(dot(n,v),0.),5.)*gloss*sv;}
    if(glass>.002){
      float h1=mix(hash1(cell+.5),.5,smoothstep(.3,.8,small)),h2=mix(hash1(cell*1.7+9.),.5,smoothstep(.3,.8,small)),office=step(1.5,K);
      vec3 r=reflect(-v,normalize(n+vec3(h1-.5,(h2-.5)*.6,.5-h1)*.05));r.y=abs(r.y);float fr=mix(.07,.20,office)+.80*pow(1.-max(dot(n,v),0.),5.);
      // The panes give back the sky, and lower down the dark trees across the road. Blinds are drawn behind some.
      vec3 g=skyBase(r)*mix(vec3(.30),vec3(1.),smoothstep(.015,.16,r.y))*fr*mix(vec3(1.),vT*3.2+.35,office)*max(sv,.35)+mix(vec3(.012,.014,.016),vT*.35,office)*(horizon+zenith)*.5+vec3(.30,.28,.24)*step(.72,h2)*(1.-office)*sv*horizon*.35;
      g+=sunCol*smoothstep(.9965,.9998,dot(r,sun))*s*1.6;g+=vec3(1.,.60,.27)*(.16+.30*h2)*step(1.-lit*mix(1.,.5,office),h1)/max(exposure,.6);
      col=mix(col,g,glass);
    }
    ${OUT}outColor.a=alpha;}`,
  uniforms: {lit: {value: .02}}
})
/** Poles and lamp arms: ribbons that face the eye. One thinner than a pixel is drawn a pixel wide and fades instead. */
const pole = () => material({
  side: THREE.DoubleSide, alphaToCoverage: true, vertex: 'in vec3 far,tone;in float rad,side;out vec3 vP,vN,vC;out float vA;void main(){float d=distance(position,cameraPosition),w=max(rad,d*pix*.6);vec3 t=normalize(far-position),v=normalize(cameraPosition-position),b=normalize(cross(t,v));vP=position+b*side*w;vN=normalize(v+b*side*1.2);vC=tone;vA=rad/w;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
  fragment: `in vec3 vP,vN,vC;in float vA;void main(){if(vP.y<clipY||vA<.05)discard;vec3 col=shade(vC,normalize(vN),vP,1.,0.,.08);${OUT}outColor.a=clamp(vA*1.1,0.,1.);}`
})
function poles(sticks) {
  const p = [], q = [], r = [], s = [], c = [], idx = []; for (const [a, b, ra, rb, col] of sticks) { const o = p.length / 3, end = b.map((v, i) => v * 2 - a[i]); p.push(...a, ...a, ...b, ...b); q.push(...b, ...b, ...end, ...end); r.push(ra, ra, rb, rb); s.push(-1, 1, -1, 1); for (let k = 0; k < 4; k++) c.push(...col); idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3) }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', p, 3], ['normal', p, 3], ['uv', new Float32Array(s.length * 2), 2], ['far', q, 3], ['tone', c, 3], ['rad', r, 1], ['side', s, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(idx); return new THREE.Mesh(g, pole())
}
/** Roads across the first stretch, which was baked before paving went into the ground itself. */
function streets(scene) {
  const p = [], n = [], idx = []; for (const [kind, line] of data.roads) { const w = kind === 'secondary' || kind === 'tertiary' ? 3.7 : 3.2; for (let i = 0; i < line.length - 1; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, x = -(bz - az) / l * w, z = (bx - ax) / l * w, o = p.length / 3; p.push(ax + x, .95, az + z, ax - x, .95, az - z, bx - x, .95, bz - z, bx + x, .95, bz + z); for (let k = 0; k < 4; k++) n.push(0, 1, 0); idx.push(o, o + 1, o + 2, o, o + 2, o + 3) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(idx)
  scene.add(new THREE.Mesh(g, material({side: THREE.DoubleSide, vertex: 'out vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragment: `in vec3 vP,vN;void main(){vec3 col=shade(vec3(.085,.085,.09),vN,vP,1.,0.,.05);${OUT}}`})))
}

/** Puts up everything built that shows from this stretch. `ground` gives the height of dry land past the maps, if the far land has its own. */
export function town({here, mirror, ground = level}) {
  dry = ground
  const T = book(), centre = data.centre ?? [0, 0], [who, , dim] = T.seen[data.name], list = new Uint16Array(bytes(who).buffer), line = bytes(dim), piles = new Map(), mat = surface(), alt = data.sun[1]
  // A few kitchens are lit before sunrise, and fewer as the light comes up.
  mat.uniforms.lit.value = lerp(.09, .012, smooth(-1.5, 2.5, alt))
  const way = []; for (let i = 0; i <= trail.length; i += 12) way.push(trail.at(i)); const near = (x, z) => way.reduce((d, p) => Math.min(d, Math.hypot(p[0] - x, p[1] - z)), 1e9)
  const pile = (x, z) => { const k = Math.floor(x / 500) + ',' + Math.floor(z / 500); return piles.get(k) ?? piles.set(k, new Pile()).get(k) }
  list.forEach((k, i) => {
    if (k < T.houses.length) { const h = T.houses[k], x = h.x - centre[0], z = h.z - centre[1]; house(pile(x, z), h, centre, line[i], near(x, z), T) }
    else { const b = T.blocks[k - T.houses.length]; block(pile(b[0] / 10 - centre[0], b[1] / 10 - centre[1]), b, centre, line[i], T) }
  })
  // A fence stands in the same early shade as the nearest house.
  const mids = Array.from(list, k => k < T.houses.length ? [T.houses[k].x, T.houses[k].z] : [T.blocks[k - T.houses.length][0] / 10, T.blocks[k - T.houses.length][1] / 10])
  for (const f of T.fences) {
    const x = f[2][0] - centre[0], z = f[2][1] - centre[1]; if (Math.hypot(x, z) > 800) continue
    const i = mids.reduce((b, p, i) => Math.hypot(p[0] - f[2][0], p[1] - f[2][1]) < Math.hypot(mids[b][0] - f[2][0], mids[b][1] - f[2][1]) ? i : b, 0); fence(pile(x, z), f, centre, line[i], T, near)
  }
  for (const p of piles.values()) if (p.p.length) { const m = p.mesh(mat); m.layers.enable(mirror); here.add(m) }
  const sticks = [], steel = [.36, .37, .38]
  for (const [x, z, az] of T.lights) { const X = x - centre[0], Z = z - centre[1]; if (near(X, Z) > 500) continue; const y = foot(X, Z), a = az * Math.PI / 180, dx = Math.sin(a), dz = -Math.cos(a); sticks.push([[X, y - .2, Z], [X, y + 7.8, Z], .085, .05, steel], [[X, y + 7.75, Z], [X + dx * 1.9, y + 8.15, Z + dz * 1.9], .04, .035, steel], [[X + dx * 1.8, y + 8.12, Z + dz * 1.8], [X + dx * 2.4, y + 8.16, Z + dz * 2.4], .09, .07, steel]) }
  if (sticks.length) { const m = poles(sticks); m.layers.enable(mirror); here.add(m) }
  if (!data.maps.kind) streets(here)
}
