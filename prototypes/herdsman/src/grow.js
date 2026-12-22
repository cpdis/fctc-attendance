// Grows tree geometry. Paperbarks here are many-stemmed, sinuous and leaning, about 9 m tall.
import {random, lerp, clamp} from './world.js'

const norm = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const turn = (d, angle, spin) => { const a = norm(cross(d, Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), b = cross(d, a), s = Math.sin(angle), c = Math.cos(angle); return norm([0, 1, 2].map(i => d[i] * c + (a[i] * Math.cos(spin) + b[i] * Math.sin(spin)) * s)) }

export class Mesh {
  constructor() { this.p = []; this.n = []; this.uv = []; this.a = []; this.i = [] }
  vertex(p, n, u, v, a = 1) { this.p.push(...p); this.n.push(...n); this.uv.push(u, v); this.a.push(a); return this.p.length / 3 - 1 }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d) }
}

export function tube(m, pts, sides, lump, seed) {
  let ref = norm(cross(pts[0].d, Math.abs(pts[0].d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), run = 0, prev
  pts.forEach((q, k) => {
    if (k) run += Math.hypot(...q.p.map((v, i) => v - pts[k - 1].p[i]))
    ref = norm(add(ref, q.d, -(ref[0] * q.d[0] + ref[1] * q.d[1] + ref[2] * q.d[2]))); const b = cross(q.d, ref), row = []
    for (let s = 0; s <= sides; s++) {
      const t = s / sides * Math.PI * 2, r = q.r * (1 + lump * (.55 * Math.sin(t * 2 + seed + run * 1.3) + .4 * Math.sin(t * 3 - seed * 2 + run * 2.1) + .3 * Math.sin(t * 5 + run * 3.7))), c = Math.cos(t), z = Math.sin(t), dir = [0, 1, 2].map(i => ref[i] * c + b[i] * z)
      row.push(m.vertex(add(q.p, dir, r), dir, s / sides * Math.max(1, Math.round(q.r0 * 6.283 / .42)), run / .85 + seed, clamp(.55 + q.p[1] * .35, .55, 1)))
    }
    if (prev) for (let s = 0; s < sides; s++) m.quad(prev[s], prev[s + 1], row[s + 1], row[s])
    prev = row
  })
}
function limb(R, p, d, len, r0, r1, o) {
  const bend = R() * 6.283, twist = .5 + R() * .7, n = Math.max(3, Math.round(len / o.step)), pts = [{p, d, r: r0, r0}]
  for (let i = 1; i <= n; i++) {
    d = norm([d[0] + (R() - .5) * o.wobble + (o.pull?.[0] ?? 0) + Math.cos(bend + i * twist) * (o.snake ?? 0), d[1] + (R() - .5) * o.wobble * .6 + o.up * (1 - i / n * .4), d[2] + (R() - .5) * o.wobble + (o.pull?.[1] ?? 0) + Math.sin(bend + i * twist) * (o.snake ?? 0)])
    p = add(p, d, len / n); pts.push({p, d, r: lerp(r0, r1, Math.pow(i / n, .8)), r0})
  }
  return pts
}

/** The skeleton is grown once, then meshed at three levels of detail. */
export function skeleton(kind, seed, shape = {}) {
  const R = random(seed * 7919 + 13), wood = [], tips = [], dead = [], gum = kind === 1
  const stems = shape.stems ?? (gum ? 1 + (R() < .3) : 1 + Math.floor(Math.pow(R(), .8) * 4.4)), top = gum ? 9 : 9
  for (let s = 0; s < stems; s++) {
    const spin = shape.spin ?? (stems > 1 ? s / stems * 6.283 + R() : R() * 6.283), tilt = shape.tilt ?? (gum ? .06 + R() * .2 : .1 + R() * .3), bias = shape.bias ?? (gum ? .06 : .15)
    const d = norm([Math.cos(spin) * tilt + bias, 1, Math.sin(spin) * tilt]), len = (top - 2.6) * (.72 + R() * .3), r = (shape.r ?? (gum ? .17 + R() * .08 : .07 + R() * .07)) * (stems > 3 ? .85 : 1)
    const base = [Math.cos(spin) * r * (stems > 1 ? 1.5 : 0), -.42, Math.sin(spin) * r * (stems > 1 ? 1.5 : 0)]
    const stem = limb(R, base, d, len, r, r * .5, {step: .42, wobble: gum ? .16 : .3, up: gum ? .035 : .028, snake: gum ? .03 : .2, pull: [bias * (gum ? .02 : .05), 0]})
    stem[0].r *= 1.6; stem[1].r *= 1.42; stem[2].r *= 1.12
    wood.push({pts: stem, level: 0, seed: R() * 9})
    const kids = gum ? 4 + Math.floor(R() * 3) : 4 + Math.floor(R() * 3)
    for (let k = 0; k < kids; k++) {
      const f = k === kids - 1 ? 1 : lerp(gum ? .42 : .36, .95, (k + R() * .7) / kids), at = stem[Math.min(stem.length - 1, Math.round(f * (stem.length - 1)))]
      const l1 = (gum ? 2.9 : 2.5) * (.7 + R() * .6) * (1.15 - f * .35), dir = turn(at.d, f === 1 ? .15 : (gum ? .5 : .55) + R() * .45, R() * 6.283)
      const b = limb(R, at.p, dir, l1, at.r * (f === 1 ? .95 : .62), at.r * .22, {step: .4, wobble: .36, up: .06, snake: .1}); wood.push({pts: b, level: 1, seed: R() * 9, lead: f === 1})
      const sub = 3 + Math.floor(R() * 3)
      for (let j = 0; j < sub; j++) {
        const q = b[Math.min(b.length - 1, Math.round((j === sub - 1 ? 1 : .3 + R() * .65) * (b.length - 1)))]
        const c = limb(R, q.p, turn(q.d, j === sub - 1 ? .1 : .5 + R() * .6, R() * 6.283), .8 + R() * 1.1, Math.max(.012, q.r * .7), .008, {step: .34, wobble: .5, up: .05}); wood.push({pts: c, level: 2, seed: R() * 9})
        const e = c.at(-1); tips.push({p: e.p, d: e.d}, {p: c[Math.floor(c.length * .55)].p, d: c[1].d})
        if (!gum && R() < .22) dead.push({p: c[1].p, d: turn(c[1].d, .7, R() * 6.283)})
      }
    }
    if (!gum) for (let k = 0; k < 2; k++) { const q = stem[5 + Math.floor(R() * (stem.length - 7))]; const c = limb(R, q.p, turn(q.d, .9 + R() * .4, R() * 6.283), .5 + R() * 1.3, q.r * .3, .006, {step: .3, wobble: .6, up: 0}); wood.push({pts: c, level: 2, seed: 1}); dead.push({p: c.at(-1).p, d: c.at(-1).d}) }
  }
  let c = [0, 0, 0]; for (const t of tips) c = add(c, t.p, 1 / tips.length)
  return {kind, seed, wood, tips, dead, centre: c}
}

export function meshes(sk, lod) {
  const R = random(sk.seed * 31 + lod), wood = new Mesh(), leaf = new Mesh(), gum = sk.kind === 1
  for (const w of sk.wood) {
    if (lod === 2 && (w.level > 1 || w.level && !w.lead && R() < .55) || lod === 1 && w.level > 1 && R() < .5) continue
    const sides = [[8, 5, 3], [5, 4, 3], [3, 3, 3]][lod][w.level], skip = [1, 2, 5][lod], pts = w.pts.filter((_, i) => i % skip === 0 || i === w.pts.length - 1)
    tube(wood, pts, sides, w.level ? .06 : lod ? .08 : gum ? .07 : .17, w.seed)
    // Loose papery strips break up the outline of a paperbark at close range.
    if (!lod && !gum && w.level < 2) for (let k = 0; k < (w.level ? 5 : 22); k++) {
      const q = w.pts[Math.floor(R() * (w.pts.length - 1))], side = turn(q.d, Math.PI / 2, R() * 6.283), t = cross(q.d, side), wd = .015 + R() * .035, l = .1 + R() * .26, lift = .015 + R() * .05, o = add(q.p, side, q.r * 1.04), rows = []
      for (let j = 0; j < 3; j++) { const c = add(add(o, q.d, -l * j / 2), side, lift * j * j / 2); rows.push([wood.vertex(add(c, t, wd), side, 0, j * .2 + k, 1.25), wood.vertex(add(c, t, -wd), side, .12, j * .2 + k, 1.25)]) }
      for (let j = 0; j < 2; j++) wood.quad(rows[j][0], rows[j][1], rows[j + 1][1], rows[j + 1][0])
    }
  }
  const card = (p, d, size, cell, shade) => {
    const spin = R() * 6.283, x = turn(d, Math.PI / 2, spin), out = norm(add(p, sk.centre, -1)), n = norm(add(add(out, [0, .45, 0]), cross(d, x), .35)), u = cell % 2 * .5, v = (cell >> 1) * .5, e = .004
    const a = add(p, d, -size * .3), b = add(a, d, size), h = size * .5
    const id = [leaf.vertex(add(a, x, -h), n, u + e, v + .5 - e, shade * .72), leaf.vertex(add(a, x, h), n, u + .5 - e, v + .5 - e, shade * .72), leaf.vertex(add(b, x, h), n, u + .5 - e, v + e, shade), leaf.vertex(add(b, x, -h), n, u + e, v + e, shade)]
    leaf.quad(...id)
  }
  const per = [2, 1, 1][lod], size = [.86, 1.28, 2.1][lod] * (gum ? 1.08 : 1)
  sk.tips.forEach((t, i) => {
    if (lod === 2 && i % 3 || R() < .24) return
    const far = Math.hypot(...add(t.p, sk.centre, -1)), shade = clamp(.55 + far * .17, .55, 1.05)
    for (let k = 0; k < per; k++) card(add(t.p, [R() - .5, R() - .5, R() - .5], .5), norm(add(t.d, [(R() - .5) * 1.7, R() * .9 - (gum ? .55 : .1), (R() - .5) * 1.7])), size * (.75 + R() * .5), gum ? 1 : 0, shade)
  })
  if (lod < 2) for (const t of sk.dead) if (!lod || R() < .5) card(t.p, t.d, 1.05 + R() * .5, 2, .8)
  return {wood, leaf}
}
