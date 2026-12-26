// Bots that do their worst on foot, and a judge who watches each of their steps. The judge reads the shapes and the ground himself and shares no code
// with what he checks: not `solid`, not `floor`, not `wet`. Used by tools/swarm.mjs and by the tests.
const {hypot, min, max, floor: down, ceil, abs, sin, cos, PI} = Math, BODY = .3, SLACK = .03, KNEE = .4, C = 4
const seg = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? min(1, max(0, ((x - ax) * dx + (z - az) * dz) / l)) : 0; return hypot(x - ax - dx * t, z - az - dz * t) }
const side = (ax, az, bx, bz, x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax)
const cross = (a, b, c, d, e, f, g, h) => side(e, f, g, h, a, b) * side(e, f, g, h, c, d) < 0 && side(a, b, c, d, e, f) * side(a, b, c, d, g, h) < 0
export const dice = seed => { let a = Math.imul(seed + 1, 0x9e3779b1) >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

/** Every shape there is, sorted by squares of 4 m, once more and in another way than the page does it. */
export class Judge {
  constructor({M, raw}) {
    this.W = M.W; this.grid = new Map(); this.shapes = []; this.decks = M.W.decks.map(d => { const X = d.points.map(p => p[0]), Z = d.points.map(p => p[1]), m = d.width / 2 + 1; return [d, min(...X) - m, min(...Z) - m, max(...X) + m, max(...Z) + m] })
    const add = (s, x0, z0, x1, z1) => { this.shapes.push(s); for (let i = down((x0 - .5) / C); i <= down((x1 + .5) / C); i++) for (let j = down((z0 - .5) / C); j <= down((z1 + .5) / C); j++) { const k = i * 65536 + j, c = this.grid.get(k); c ? c.push(s) : this.grid.set(k, [s]) } }
    const {p, from} = raw.town; for (let n = 0; n + 1 < from.length; n++) { const ring = p.subarray(from[n], from[n + 1]), X = ring.filter((_, i) => !(i & 1)), Z = ring.filter((_, i) => i & 1); add({kind: 'ring', from: 'town', ring}, min(...X), min(...Z), max(...X), max(...Z)) }
    const {A, S} = raw.forest; for (let i = 0; i < S.length; i++) { const x = A[i * 4], z = A[i * 4 + 2], r = S[i]; add({kind: 'round', from: 'forest', x, z, r}, x - r, z - r, x + r, z + r) }
    for (const from of ['bridge', 'hide', 'sets', 'signs', 'along']) {
      for (const [ax, az, bx, bz, t] of new Set([...raw[from].cells.values()].flat())) add(ax === bx && az === bz ? {kind: 'round', from, x: ax, z: az, r: t} : {kind: 'bar', from, ax, az, bx, bz, t}, min(ax, bx) - t, min(az, bz) - t, max(ax, bx) + t, max(az, bz) + t)
      for (const [key, d] of raw[from].dots) { const i = down(key / 8192) - 4096, j = key % 8192 - 4096; for (let q = 0; q < d.length; q++) if (d[q]) { const x = i * 8 + (q % 40 + .5) * .2, z = j * 8 + (down(q / 40) + .5) * .2; add({kind: 'dot', from, x, z, r: .1}, x - .1, z - .1, x + .1, z + .1) } }
    }
  }
  near(x, z) { return this.grid.get(down(x / C) * 65536 + down(z / C)) ?? [] }
  /** How far the worst thing here reaches into a body, in metres, and what that is. */
  depth(x, z) {
    let most = -1, what = null; for (const s of this.near(x, z)) {
      let d; if (s.kind === 'bar') d = BODY + s.t - seg(x, z, s.ax, s.az, s.bx, s.bz); else if (s.kind !== 'ring') d = BODY + s.r - hypot(x - s.x, z - s.z)
      else { const R = s.ring; let least = 1e9, turns = 0; for (let i = 0, n = R.length; i < n; i += 2) { const a = R[i], b = R[i + 1], c = R[(i + 2) % n], e = R[(i + 3) % n]; least = min(least, seg(x, z, a, b, c, e)); if (b <= z !== e <= z) { const q = side(a, b, c, e, x, z); if (b <= z ? q > 0 : q < 0) turns += b <= z ? 1 : -1 } } d = turns ? BODY + least : BODY - least }
      if (d > most) { most = d; what = s }
    } return [most, what]
  }
  /** The first thing whose middle lies on the straight line between two places. */
  through(x0, z0, x1, z1) {
    const near = this.near(x0, z0), more = this.near(x1, z1); for (let k = 0; k < near.length + (near === more ? 0 : more.length); k++) { const s = k < near.length ? near[k] : more[k - near.length]
      if (s.kind === 'bar') { if (cross(x0, z0, x1, z1, s.ax, s.az, s.bx, s.bz)) return s } else if (s.kind !== 'ring') { if (seg(s.x, s.z, x0, z0, x1, z1) < s.r) return s }
      else for (let i = 0, R = s.ring, n = R.length; i < n; i += 2) if (cross(x0, z0, x1, z1, R[i], R[i + 1], R[(i + 2) % n], R[(i + 3) % n])) return s
    } return null
  }
  /** One number of the baked ground, read straight from the tile: between the middles of the four nearest square metres. */
  plane(name, x, z) {
    const {W} = this, u = x - W.X0 - .5, v = z - W.Z0 - .5, get = (i, j) => { let a = down(i / 64), b = down(j / 64), p = i - a * 64, q = j - b * 64, t = W.tile(b * W.COLS + a); if (!t) { const A = down((x - W.X0) / 64), B = down((z - W.Z0) / 64); t = W.tile(B * W.COLS + A); if (!t) return NaN; p = min(64, max(0, i - A * 64)); q = min(64, max(0, j - B * 64)) } return t[name][q * 65 + p] }
    const i = down(u), j = down(v), a = u - i, b = v - j; return (get(i, j) * (1 - a) + get(i + 1, j) * a) * (1 - b) + (get(i, j + 1) * (1 - a) + get(i + 1, j + 1) * a) * b
  }
  /** What a foot can stand on here: the ground, and boards if there are any within `more` metres. */
  under(x, z, more = 0) {
    const land = this.plane('land', x, z); let board = null, off = 9; for (const [d, x0, z0, x1, z1] of this.decks) { if (x < x0 || x > x1 || z < z0 || z > z1) continue; let best = 1e9; for (let i = 1, n = d.points.length; i < n; i++) { // square at both ends
        const [ax, az] = d.points[i - 1], [bx, bz] = d.points[i], l = hypot(bx - ax, bz - az), t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l, o = abs(side(ax, az, bx, bz, x, z)) / l - d.width / 2; best = min(best, i === 1 && t < 0 ? max(o, -t) : i === n - 1 && t > l ? max(o, t - l) : seg(x, z, ax, az, bx, bz) - d.width / 2) }
      if (best <= more && best < off) { off = best; board = d } }
    return {land, board, off}
  }
}

/** Watches one walker. `step` does a step and gives back all that was wrong with it, in words. */
export class Watch {
  constructor(judge, walker) {
    this.j = judge; this.w = walker; this.path = []; this.far = 0; const stride = walker.stride
    walker.stride = (...a) => { const got = stride.apply(walker, a); this.path.push(walker.x, walker.z); return got }
  }
  state() { const {x, z, y, v, a, left, edge} = this.w; return {x, z, y, v, a, left, edge} }
  set(s) { Object.assign(this.w, s, {why: null}) }
  /** Whether somebody may stand here at all. */
  stand(bad) {
    const {w, j} = this, {x, z, y} = w; if (![x, z, y, w.v].every(Number.isFinite)) { bad.push(['nowhere', `${x} ${z} ${y} ${w.v}`]); return false }
    const [d, s] = j.depth(x, z); if (d > SLACK) bad.push(['inside', `${(d * 100).toFixed(1)} cm into ${s.kind} of ${s.from}`])
    const u = j.under(x, z, .55), {W} = j; if (!Number.isFinite(u.land)) { bad.push(['offmap', 'no ground']); return false }
    if (!u.board) { const wet = j.plane('wet', x, z) * .1 - 12.75; if (wet < -KNEE - .02) bad.push(['water', `${(-wet).toFixed(2)} m from the shore`]); if (u.land < -.5) bad.push(['deep', `${(-u.land).toFixed(2)} m deep`]) }
    const lo = u.board ? min(u.land, u.board.y) : u.land, hi = u.board ? max(u.land, u.board.y) : u.land, on = u.board && u.off < -.05; this.low = min(this.low ?? 0, y - (on ? u.board.y : lo)); this.top = max(this.top ?? 0, y - hi)
    if (y < (on ? u.board.y : lo) - .22) bad.push(['under', `${((on ? u.board.y : lo) - y).toFixed(2)} m under the ${on ? 'boards' : 'ground'}`]); if (y > hi + .32) bad.push(['above', `${(y - hi).toFixed(2)} m above the ${u.board ? 'boards' : 'ground'}`])
    return true
  }
  place(x, z) { const bad = [], {w} = this; w.place(x, z); if (this.stand(bad)) this.edge(bad); return bad }
  /** The picture reaches some 190 m, so there must be ground that far, whichever way you look. */
  edge(bad) { const {w} = this, {W} = this.j; let least = 1e9; for (let a = 0; a < 24; a++) for (let r = 10; r <= 190; r += 10) if (r < least && !W.tile(down((w.z - cos(a * PI / 12) * r - W.Z0) / 64) * W.COLS + down((w.x + sin(a * PI / 12) * r - W.X0) / 64))) least = r; if (least < 1e9) bad.push(['edge', `the ground ends ${least} m off`]) }
  step(dt, want, dir) {
    const {w, j, path} = this, {x, z, y, v} = w, bad = []; path.length = 0; w.step(dt, want, dir); if (!this.stand(bad)) return bad
    let a = x, b = z, len = 0, f = this.high(x, z); for (let i = 0; i < path.length; i += 2) { const p = path[i], q = path[i + 1], l = hypot(p - a, q - b); if (l) { len += l; const s = j.through(a, b, p, q); if (s) bad.push(['crossed', `a ${s.kind} of ${s.from}`]); if (l > .3 * 1.5 + .01) bad.push(['leap', `${l.toFixed(2)} m in one stride`]); const g = this.high(p, q); const up = max(g[0] - f[1], f[0] - g[1]); if (up > .45) bad.push(['cliff', `${up.toFixed(2)} m in ${l.toFixed(2)} m`]); f = g } a = p; b = q }
    this.far += len; if (a !== w.x || b !== w.z) bad.push(['jumped', `${hypot(w.x - a, w.z - b).toFixed(2)} m without a stride`])
    if (len > max(v, want) * dt * 1.08 + .02) bad.push(['fast', `${(len / dt).toFixed(2)} m/s where ${max(v, want).toFixed(2)} was asked`]); if (w.v > max(v, want) * 1.08 + .05) bad.push(['fast', `speed ${w.v.toFixed(2)}, asked ${want.toFixed(2)}, had ${v.toFixed(2)}`])
    if (!want && !v && (w.x !== x || w.z !== z)) bad.push(['restless', `${hypot(w.x - x, w.z - z)} m while standing`])
    const lo = min(y, f[0]), hi = max(y, f[1]), lump = .06 + len * .15; if (w.y < lo - lump || w.y > hi + lump) bad.push(['bounce', `from ${y.toFixed(2)} to ${w.y.toFixed(2)}, the floor is at ${f.map(v => v.toFixed(2))}`])
    return bad
  }
  /** The floor as this judge sees it: from the lowest to the highest it may be, for near the edge of boards a foot may be on either. */
  high(x, z) { const {land, board, off} = this.j.under(x, z, .4); return !board ? [land, land] : off < -.05 ? [board.y, board.y] : [min(land, board.y), max(land, board.y)] }
}

/** Whether somebody patient gets 10 m away from here within 20 seconds: straight on in any of 24 directions, or in two legs. */
export function wayOut(S, state, far = 10) {
  const w = new S.M.F.Walker(S.solids), go = (from, dir, t) => { Object.assign(w, from, {v: 0, a: 0}); for (let k = 0; k < t * 20; k++) { w.step(.05, 3.6, dir); if (hypot(w.x - state.x, w.z - state.z) >= far) return null } return {x: w.x, z: w.z, y: w.y, left: w.left, edge: w.edge} }, ends = []
  for (let k = 0; k < 24; k++) { const e = go(state, k * PI / 12, 9); if (!e) return true; ends.push(e) }
  for (const e of ends) for (let k = 0; k < 12; k++) if (!go(e, k * PI / 6 + .2, 9)) return true
  return feelOut(w, state, far)
}
/** A bend more than that is no trap, so before anybody is called stuck, every way is tried in real strides, as someone who looks around would find it. */
function feelOut(w, state, far) {
  const seen = new Set(), next = [state], key = p => Math.round(p.x * 5) + ' ' + Math.round(p.z * 5)
  for (let n = 0; next.length && n < 6000; n++) { const p = next.pop(); for (let k = 0; k < 12; k++) { Object.assign(w, p); w.stride(.27, k * PI / 6); if (hypot(w.x - state.x, w.z - state.z) >= far) return true; const q = {x: w.x, z: w.z, y: w.y, left: w.left, edge: w.edge}, id = key(q); if (!seen.has(id)) { seen.add(id); next.push(q) } } } return false
}

// ---------------------------------------------------------------- places worth going to
/** Where trouble is likeliest, found in the shapes themselves. */
export function haunts({M, raw}, judge) {
  const {W, L} = M, H = {corners: [], pairs: [], fences: [], cars: [], shore: [], decks: [], reeds: [], edge: [], dots: [], signs: raw.boards, lap: [], lake: []}, R = dice(5)
  const mid = r => { let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1] } return [x / r.length * 2, z / r.length * 2] }
  for (const s of judge.shapes) {
    if (s.kind === 'ring') { const [x, z] = mid(s.ring), a = hypot(s.ring[2] - s.ring[0], s.ring[3] - s.ring[1]), b = hypot(s.ring[4] - s.ring[2], s.ring[5] - s.ring[3]); if (min(a, b) < 1) H.fences.push([x, z, Math.atan2(s.ring[2] - s.ring[0], -(s.ring[3] - s.ring[1]))]); else if (s.ring.length === 8 && max(a, b) < 6 && min(a, b) < 2.1) H.cars.push([x, z]); for (let i = 0; i < s.ring.length; i += 2) if (judge.near(s.ring[i], s.ring[i + 1]).some(o => o !== s && o.kind !== 'dot' && (o.kind === 'ring' ? o.ring.some((v, k) => !(k & 1) && hypot(v - s.ring[i], o.ring[k + 1] - s.ring[i + 1]) < 1.6) : hypot((o.x ?? o.ax) - s.ring[i], (o.z ?? o.az) - s.ring[i + 1]) < 1.6))) H.corners.push([s.ring[i], s.ring[i + 1]]) }
    else if (s.kind === 'round') { const o = judge.near(s.x, s.z).find(o => o !== s && o.kind === 'round' && o.r + s.r + .5 > hypot(o.x - s.x, o.z - s.z) - .25); if (o) H.pairs.push([(o.x + s.x) / 2, (o.z + s.z) / 2]) } else if (s.kind === 'dot') { if (R() < .02) H.dots.push([s.x, s.z]) } else H.fences.push([(s.ax + s.bx) / 2, (s.az + s.bz) / 2, Math.atan2(s.bx - s.ax, s.az - s.bz)])
  }
  for (let n = 0; n < 160000; n++) { const x = W.X0 + R() * W.COLS * 64, z = W.Z0 + R() * W.ROWS * 64, t = W.tile(down((z - W.Z0) / 64) * W.COLS + down((x - W.X0) / 64)); if (!t) continue; const w = judge.plane('wet', x, z) * .1 - 12.75, b = judge.plane('bed', x, z) / 8 - 16; if (abs(w) < .6) H.shore.push([x, z]); if (w < -4) H.lake.push([x, z]); if (b > 0) H.reeds.push([x, z]); if (n % 40 === 0) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!W.exists(t.i + 4 * i, t.j + 4 * j)) { H.edge.push([x, z, Math.atan2(i, -j)]); break } }
  for (const d of W.decks) for (let i = 1; i < d.points.length; i++) { const [a, b] = d.points[i - 1], [c, e] = d.points[i], l = hypot(c - a, e - b), n = ceil(l / 2); for (let k = 0; k <= n; k++) for (const o of [-1.4, 0, 1.4]) H.decks.push([a + (c - a) * k / n - (e - b) / l * o * d.width, b + (e - b) * k / n + (c - a) / l * o * d.width]) }
  for (const s of L.stops) H.lap.push(W.trail.at(s.from), W.trail.at(s.to), W.trail.at((s.from + s.to) / 2)); for (const d of L.detours) H.lap.push(d.at(0), d.at(d.length / 2), d.at(d.length)); for (const s of [1290, 2405, 6404, 4]) H.lap.push(W.trail.at(s)); return H
}

// ---------------------------------------------------------------- the bots
const of = (list, R) => list[down(R() * list.length)] ?? [0, 0], about = ([x, z], r, R) => { const a = R() * PI * 2; return [x + sin(a) * r, z - cos(a) * r] }, to = (w, [x, z]) => Math.atan2(x - w.x, w.z - z)
const ANY = R => 1.4 * (20 / 1.4) ** R()
/** Each kind says where it begins, and gives back a function that decides each step: a speed and a direction, or a place to jump to. */
export const KINDS = {
  /** Straight at a wall, then along it, leaning into it all the time. */
  hugger: (H, R) => { const g = of(R() < .5 ? H.fences : R() < .5 ? H.corners : H.dots, R), s = R() < .5 ? 1 : -1; let d = null, v = ANY(R); return [about(g, 3 + R() * 4, R), w => { d ??= to(w, g); if (w.why === 'wall') d -= s * .05; else d += s * .03; return [v, d] }] },
  /** Into every corner there is, one after another. */
  corner: (H, R) => { let g = of(H.corners, R), n = 0; const next = w => { let best = g, d = 1e9; for (let k = 0; k < 200; k++) { const c = of(H.corners, R), e = hypot(c[0] - w.x, c[1] - w.z); if (e > 1 && e < d) d = e, best = c } return best }, v = ANY(R); return [about(g, 2 + R() * 5, R), (w, t) => { if (t > (n + 1) * 4) { n++; g = next(w) } return [v, to(w, g) + sin(t * 9) * .3] }] },
  /** Up and down beside a fence with a shoulder on it. */
  fence: (H, R) => { const g = of(H.fences, R), v = ANY(R); return [about(g, .6 + R(), R), (w, t) => [v, g[2] + (down(t / 7) % 2 ? PI : 0) + sin(t * 1.7) * .7]] },
  /** Between two trunks that stand close together, or a trunk and a fence. */
  squeeze: (H, R) => { let g = of(H.pairs, R); const v = ANY(R); return [about(g, 2 + R() * 3, R), (w, t) => { if (t % 6 < .02) g = of(H.pairs, R); const near = hypot(g[0] - w.x, g[1] - w.z) > 40; if (near) { let d = 1e9; for (let k = 0; k < 150; k++) { const c = of(H.pairs, R), e = hypot(c[0] - w.x, c[1] - w.z); if (e < d) d = e, g = c } } return [v, to(w, g) + (R() - .5) * .8] }] },
  /** Along the water's edge, always wanting in. */
  shore: (H, R, J) => { const g = of(H.shore, R), v = ANY(R), s = R() < .5 ? 1 : -1; let d = R() * 6.28; return [g, w => { if (w.why === 'water') d -= s * .06; else d += s * .035; return [v, d] }] },
  /** On and off the boards: from the ends, from below, over the side. */
  decks: (H, R) => { let g = of(H.decks, R), n = 0; const v = ANY(R), next = w => { let q = null; for (let k = 0; k < 60 && !q; k++) { const c = of(H.decks, R); if (hypot(c[0] - w.x, c[1] - w.z) < 16) q = c } return q ?? g }; return [g, (w, t) => { if (hypot(g[0] - w.x, g[1] - w.z) < 1 || t > n + 5) { g = next(w); n = t } return [v, to(w, g)] }] },
  /** Up the mound and down the other side. */
  mound: (H, R, J, M) => { const d = M.L.detours.find(d => d.kind === 'mound'), c = d.at(d.length), v = ANY(R); let g = c; return [about(c, 10 + R() * 60, R), w => { if (hypot(g[0] - w.x, g[1] - w.z) < 2) g = about(c, R() * 70, R); return [v, to(w, g)] }] },
  /** Off the edge of the map, or trying to be. */
  edge: (H, R) => { const g = of(H.edge, R), v = R() < .5 ? 20 : ANY(R); return [g, (w, t) => [v, g[2] + sin(t * .3) * .9 + (w.why === 'edge' ? 1.1 * sin(t) : 0)]] },
  zigzag: (H, R) => { const v = ANY(R), h = R() * 6.28, p = .3 + R() * 2; return [of(R() < .5 ? H.lap : H.corners, R), (w, t) => [v, h + (down(t / p) % 2 ? 1.2 : -1.2) + t * .02]] },
  spinner: (H, R) => { const v = ANY(R), s = 1 + R() * 14; return [of(R() < .5 ? H.dots : H.pairs, R), (w, t) => [v, t * s]] },
  /** Flat out through the wood. */
  sprinter: (H, R) => { let h = R() * 6.28; const v = 6 + R() * 14; return [of(R() < .6 ? H.pairs : H.reeds, R), (w, t) => { if (w.v < 1) h += .7; h += (R() - .5) * .05; return [v, h] }] },
  /** Somewhere else every few seconds: by the map, into houses, into the lake, off the map, onto boards, to nowhere at all. */
  jumper: (H, R, J, M) => { const {W} = M, v = ANY(R); let n = 0, h = 0; const where = () => { const k = down(R() * 12); return [() => [W.X0 + R() * W.COLS * 64, W.Z0 + R() * W.ROWS * 64], () => of(H.lake, R), () => of(H.cars, R), () => of(H.corners, R), () => of(H.decks, R), () => of(H.reeds, R), () => of(H.dots, R), () => [W.X0 - R() * 900, W.Z0 + R() * 3000], () => [NaN, 10], () => [Infinity, -Infinity], () => of(H.edge, R), () => [1e9 * (R() - .5), 4]][k]() }; return [where(), (w, t) => { if (t > n + 3) { n = t; h = R() * 6.28; return {jump: where()} } return [v, h] }] },
  /** Stops and starts. */
  stopper: (H, R) => { const v = ANY(R), p = .1 + R() * 2; let h = R() * 6.28; return [of(R() < .5 ? H.fences : H.lap, R), (w, t) => { if (R() < .02) h += R() * 3; return [down(t / p) % 2 ? 0 : v, h] }] },
  /** From one of the lap's own places, along the lap or away from it. */
  placed: (H, R, J, M, seed) => { const g = H.lap[seed % H.lap.length], v = ANY(R); let h = R() * 6.28; return [g, () => { if (R() < .01) h += (R() - .5) * 3; return [v, h] }] },
  /** Into the reeds and about in them. */
  reeds: (H, R) => { const v = ANY(R); let h = R() * 6.28; return [of(H.reeds, R), w => { if (w.v < .4) h += 1; return [v, h] }] },
  /** Round and round between parked cars and up to signs. */
  parker: (H, R) => { let g = of(R() < .7 ? H.cars : H.signs, R); const v = ANY(R); return [about(g, 3, R), (w, t) => { if (hypot(g[0] - w.x, g[1] - w.z) < 1.4 || t % 5 < .02) { let d = 1e9, b = g; for (let k = 0; k < 90; k++) { const c = of(H.cars, R), e = hypot(c[0] - w.x, c[1] - w.z); if (e > 2 && e < d) d = e, b = c } g = b } return [v, to(w, g) + sin(t * 5) * .5] }] }
}
export const NAMES = Object.keys(KINDS)
/** How this phone counts its time: even, jittery, slow, or with a hang now and then. */
const clocks = R => { const k = down(R() * 14), j = 1 / 144 + R() * .05; return [() => 1 / 144, () => 1 / 120, () => 1 / 60, () => 1 / 60, () => 1 / 30, () => 1 / 30, () => 1 / 25, () => .06, () => .06, () => .1, () => .25, () => 1 / 144 + R() * R() * .24, () => R() < .01 ? 2 : 1 / 60, () => j * (.5 + R())][k] }

/** Lets one bot loose. `keep` holds on to all it did, so that a failure can be cut down to a replay. */
export function play(S, H, judge, seed, {seconds = 60, kind = NAMES[seed % NAMES.length], keep = false} = {}) {
  const R = dice(seed), tick = clocks(R), w = new S.M.F.Walker(S.solids), watch = new Watch(judge, w), [from, drive] = KINDS[kind](H, R, judge, S.M, seed), fails = new Map(), log = [], note = (bad, k) => { for (const [what, how] of bad) if (!fails.has(what)) fails.set(what, {what, how, kind, seed, k, x: +w.x.toFixed(2), z: +w.z.toFixed(2)}) }; let done = 0
  const put = p => { if (keep) log.push({put: p}); note(watch.place(...p), ++done) }; put(from); let t = 0, steps = 0, sum = 0
  while (t < seconds) {
    const dt = tick(), d = drive(w, t); t += dt; steps++; if (d.jump) { put(d.jump); continue }
    if (keep) log.push({was: watch.state(), step: [dt, ...d]}); note(watch.step(dt, ...d), ++done); sum = (sum * 31 + w.x * 1e4 + w.z * 1e3 + w.y * 1e2) % 1e9; if (!Number.isFinite(w.x)) break
  }
  if (Number.isFinite(w.x)) { const bad = []; watch.edge(bad); note(bad, done) }
  if (Number.isFinite(w.x) && !wayOut(S, watch.state())) note([['stuck', 'no way out in 20 s']], done)
  return {seed, kind, steps, gone: watch.far, sum, low: watch.low, top: watch.top, fails: [...fails.values()], log}
}
/** Does again what a replay holds, and gives back what was wrong. */
export function again(S, judge, {start, put, steps = [], what, far = 10}) {
  const w = new S.M.F.Walker(S.solids), watch = new Watch(judge, w), bad = []; if (put) bad.push(...watch.place(...put.map(Number))); else watch.set(start); for (const s of steps) bad.push(...watch.step(...s))
  if (what === 'edge') watch.edge(bad); if (what === 'stuck' && !wayOut(S, watch.state(), far)) bad.push(['stuck', 'no way out in 20 s']); return bad
}
/** The shortest end of what a bot did that still goes wrong in the same way. */
export function shorten(S, H, judge, {seed, kind, what, k}, seconds) {
  const {log} = play(S, H, judge, seed, {kind, seconds, keep: true}), upto = log.slice(0, k); const last = upto.findLastIndex(e => e.put), sure = r => again(S, judge, r).some(b => b[0] === what)
  if (what === 'stuck') for (const far of [10, 14, 18]) { const r = {what, kind, seed, far, put: upto[last].put.map(v => Number.isFinite(v) ? v : String(v)), steps: []}; if (sure(r)) return r } // who is shut in was shut in from the start: every stride can be taken back
  for (const n of [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 9999]) { const i = max(last + 1, upto.length - n), e = upto.slice(i), r = {what, kind, seed, ...i === last + 1 ? {put: upto[last].put.map(v => Number.isFinite(v) ? v : String(v))} : what === 'stuck' && !n ? {start: null} : {start: e[0]?.was}, steps: e.map(q => q.step)}; if (r.start === null || !r.put && !r.start) continue; if (sure(r)) return r; if (i === last + 1) break } return null
}
