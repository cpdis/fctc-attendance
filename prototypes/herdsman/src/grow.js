// Grows tree geometry. Paperbarks here are many-stemmed, sinuous and leaning, about 9 m tall.
import {random, lerp, clamp} from './world.js'

const norm = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const turn = (d, angle, spin) => { const a = norm(cross(d, Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), b = cross(d, a), s = Math.sin(angle), c = Math.cos(angle); return norm([0, 1, 2].map(i => d[i] * c + (a[i] * Math.cos(spin) + b[i] * Math.sin(spin)) * s)) }

export class Mesh {
  constructor() { this.p = []; this.n = []; this.uv = []; this.a = []; this.i = []; this.q = [] }
  /** q is where the point goes as the tree gets far away, or for a leaf, the way from the middle of the card to its corner. */
  vertex(p, n, u, v, a = 1, q = p) { this.p.push(...p); this.n.push(...n); this.uv.push(u, v); this.a.push(a); this.q.push(...q); return this.p.length / 3 - 1 }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d) }
}

/** A limb. With `coarse`, each point also knows its place on the simpler limb drawn farther off, so one turns into the other without a jump. */
export function tube(m, pts, sides, lump, seed, coarse) {
  let ref = norm(cross(pts[0].d, Math.abs(pts[0].d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), run = 0, prev
  const rings = pts.map((q, k) => {
    if (k) run += Math.hypot(...q.p.map((v, i) => v - pts[k - 1].p[i]))
    ref = norm(add(ref, q.d, -(ref[0] * q.d[0] + ref[1] * q.d[1] + ref[2] * q.d[2]))); const b = cross(q.d, ref), u = run, f = ref
    const side = t => { const c = Math.cos(t), z = Math.sin(t); return [0, 1, 2].map(i => f[i] * c + b[i] * z) }, at = (t, l) => add(q.p, side(t), q.r * (1 + l * (.55 * Math.sin(t * 2 + seed + u * 1.3) + .4 * Math.sin(t * 3 - seed * 2 + u * 2.1) + .3 * Math.sin(t * 5 + u * 3.7))))
    return {q, side, at, u}
  })
  const blend = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), chord = (g, t) => { const x = t * coarse.sides, i = Math.min(coarse.sides - 1, Math.floor(x)), A = Math.PI * 2 / coarse.sides; return blend(g.at(i * A, coarse.lump), g.at((i + 1) * A, coarse.lump), x - i) }
  const kept = coarse ? rings.map((_, i) => i).filter(i => i % coarse.skip === 0 || i === rings.length - 1) : []
  rings.forEach((g, k) => {
    if (pts.only && !pts.only(k)) return
    const row = [], q = g.q
    for (let s = 0; s <= sides; s++) {
      const t = s / sides * Math.PI * 2, p = g.at(t, lump); let far = p
      if (coarse) { if (coarse.gone) far = q.p; else { const j = kept.findIndex(i => i >= k), hi = rings[kept[j]], lo = rings[kept[Math.max(0, j - 1)]], w = hi === lo ? 1 : (g.u - lo.u) / (hi.u - lo.u); far = blend(chord(lo, s / sides), chord(hi, s / sides), w) } }
      row.push(m.vertex(p, g.side(t), s / sides * Math.max(1, Math.round(q.r0 * 6.283 / .42)), g.u / .85 + seed, clamp(.55 + q.p[1] * .35, .55, 1), far)); m.r?.push(coarse?.gone ? -q.r : q.r)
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
  if (kind > 1) return dome(kind, seed)
  const R = random(seed * 7919 + 13), wood = [], tips = [], dead = [], gum = kind === 1, lobes = gum ? [] : undefined
  const stems = shape.stems ?? (gum ? 1 + (R() < .3) : 1 + Math.floor(Math.pow(R(), .8) * 4.4)), top = 9
  for (let s = 0; s < stems; s++) {
    const spin = shape.spin ?? (stems > 1 ? s / stems * 6.283 + R() : R() * 6.283), tilt = shape.tilt ?? (gum ? .06 + R() * .2 : .1 + R() * .3), bias = shape.bias ?? (gum ? .06 : .15)
    const d = norm([Math.cos(spin) * tilt + bias, 1, Math.sin(spin) * tilt]), len = (top - 2.6) * (.72 + R() * .3), r = (shape.r ?? (gum ? .15 + R() * .08 : .06 + R() * .06)) * (stems > 3 ? .85 : 1)
    const base = [Math.cos(spin) * r * (stems > 1 ? 1.5 : 0), -.42, Math.sin(spin) * r * (stems > 1 ? 1.5 : 0)]
    const stem = limb(R, base, d, len, r, r * .5, {step: .42, wobble: gum ? .16 : .3, up: gum ? .035 : .028, snake: gum ? .03 : .2, pull: [bias * (gum ? .02 : .05), 0]})
    stem[0].r *= 1.6; stem[1].r *= 1.42; stem[2].r *= 1.12
    const trunk = {pts: stem, level: 0, seed: R() * 9}; wood.push(trunk)
    const kids = 4 + Math.floor(R() * 3)
    for (let k = 0; k < kids; k++) {
      const f = k === kids - 1 ? 1 : lerp(gum ? .42 : .36, .95, (k + R() * .7) / kids), at = stem[Math.min(stem.length - 1, Math.round(f * (stem.length - 1)))]
      const l1 = (gum ? 2.9 : 2.5) * (.7 + R() * .6) * (1.15 - f * .35), dir = turn(at.d, f === 1 ? .15 : (gum ? .5 : .55) + R() * .45, R() * 6.283)
      const b = limb(R, at.p, dir, l1, at.r * (f === 1 ? .95 : .62), at.r * .22, {step: .4, wobble: .36, up: .06, snake: .1}); const bough = {pts: b, level: 1, seed: R() * 9, lead: f === 1, up: trunk}; wood.push(bough)
      if (gum) lobes.push({p: add(b.at(-1).p, [0, .1, 0]), r: 1.0 + R() * .4, end: b.at(-1).p}, ...(R() < .6 ? [{p: add(b[Math.floor(b.length * .55)].p, [R() - .5, .45, R() - .5]), r: .75 + R() * .35}] : []))
      const sub = (gum ? 4 : 3) + Math.floor(R() * 3)
      for (let j = 0; j < sub; j++) {
        const q = b[Math.min(b.length - 1, Math.round((j === sub - 1 ? 1 : .3 + R() * .65) * (b.length - 1)))]
        const c = limb(R, q.p, turn(q.d, j === sub - 1 ? .1 : .5 + R() * .6, R() * 6.283), .8 + R() * 1.1, Math.max(.012, q.r * .7), .008, {step: .34, wobble: .5, up: .05}); wood.push({pts: c, level: 2, seed: R() * 9, up: bough})
        if (gum) lobes.push({p: add(c.at(-1).p, [R() - .5, R() * .5 - .2, R() - .5], .7), r: .62 + R() * .4, end: c.at(-1).p})
        const e = c.at(-1), w = wood.at(-1); tips.push({p: e.p, d: e.d, w}, {p: c[Math.floor(c.length * .55)].p, d: c[1].d, w})
        if (!gum && R() < .22) dead.push({p: c[1].p, d: turn(c[1].d, .7, R() * 6.283), w})
      }
    }
    if (!gum) for (let k = 0; k < 2; k++) { const q = stem[5 + Math.floor(R() * (stem.length - 7))]; const c = limb(R, q.p, turn(q.d, .9 + R() * .4, R() * 6.283), .5 + R() * 1.3, q.r * .3, .006, {step: .3, wobble: .6, up: 0}); wood.push({pts: c, level: 2, seed: 1, up: trunk}); dead.push({p: c.at(-1).p, d: c.at(-1).d, w: wood.at(-1)}) }
  }
  let c = [0, 0, 0]; for (const t of tips) c = add(c, t.p, 1 / tips.length)
  return prune({kind, seed, wood, tips, dead, lobes, centre: c})
}

/** How many other twigs with leaves on them end near a place. */
const company = (sk, p, w, r) => { const near = new Set(); for (const o of sk.tips) if (o.w !== w && Math.hypot(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]) < r) near.add(o.w); return near.size }
/** The sprays of small tufts that stand apart from the rest up in the sky, at the end of a long bare bough. */
function strays(sk, r) {
  const out = [], left = new Set(sk.tips), high = Math.max(...sk.tips.map(t => t.p[1])) * .6, least = Math.max(6, new Set(sk.tips.map(t => t.w)).size * .07)
  for (const first of sk.tips) { if (!left.delete(first)) continue; const tuft = [first]; for (const t of tuft) for (const o of left) if (Math.hypot(o.p[0] - t.p[0], o.p[1] - t.p[1], o.p[2] - t.p[2]) < r) { left.delete(o); tuft.push(o) } if (tuft.some(t => t.p[1] > high) && new Set(tuft.map(t => t.w)).size < least) out.push(...tuft) }
  return out
}
/** On a paperbark a twig all on its own over the crown is left off, spray and all, and dead ones stay down where there is shade. `reach` is how near the others have to be. */
export function prune(sk, reach = 1.6) {
  if (sk.kind !== 0 || !sk.tips.length) return sk
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), alone = new Set([...sk.tips.filter(t => company(sk, t.p, t.w, reach) < 2), ...strays(sk, reach * .7)]), bare = new Set([...alone].map(t => t.w)), top = Math.max(...sk.tips.map(t => t.p[1]))
  sk.tips = sk.tips.filter(t => !alone.has(t)); for (const t of sk.tips) bare.delete(t.w); for (const w of sk.wood) bare.delete(w.up); const leafy = new Set(sk.tips.map(t => t.w)); sk.dead = sk.dead.filter(t => { if (t.p[1] < top * .68 && !bare.has(t.w)) return true; if (!leafy.has(t.w)) bare.add(t.w); return false }); sk.wood = sk.wood.filter(w => w.stays || !w.level || !bare.has(w))
  // What is left of a bough ends where its last twig or its last spray is, and one that carries nothing goes, from the thinnest up.
  const ends = [...sk.tips, ...sk.dead].map(t => t.p)
  for (const level of [2, 1, 0]) sk.wood = sk.wood.filter((w, i, all) => {
    if (w.level !== level) return true; const starts = all.filter(o => o !== w && o.level >= level).map(o => o.pts[0].p); let last = w.pts.length - 1; while (last > 0 && !ends.some(p => far(p, w.pts[last].p) < reach * .2) && !starts.some(p => far(p, w.pts[last].p) < .05)) last--
    if (last < 1 && level) return false; if (last < w.pts.length - 2) { w.pts = w.pts.slice(0, Math.max(3, last + 2)); const e = w.pts.at(-1); w.pts[w.pts.length - 1] = {...e, r: e.r * .4} } return true
  })
  return sk
}
/** What comes along when a grown tree is cut off at 3 m and set on somewhere else: the limbs that begin above that, and the upper part of those that begin lower and carry one of them,
 *  so that everything hangs on something. Its own stem is `crown`, from the cut up. */
export function above(g, cut = 3) {
  const kept = new Set(g.wood.filter(w => w.level > 0 && w.pts[0].p[1] > cut)), low = new Set(); for (const w of kept) if (w.up?.level > 0 && !kept.has(w.up)) low.add(w.up)
  const rest = pts => pts.slice(Math.max(0, pts.findIndex(o => o.p[1] > cut))); return {kept, low: [...low].map(w => ({w, pts: rest(w.pts)})), crown: g.wood[0].pts.filter(o => o.p[1] > cut)}
}

/** Out in the open a paperbark or a wattle grows into a dome of leaves in billows, down to the grass (kind 2) or on a trunk you can see (kind 3). */
function dome(kind, seed) {
  const R = random(seed * 7919 + 13), clear = kind === 3, H = 9.3, low = clear ? 3 + R() * .7 : .75 + R() * .5, wide = clear ? 4.5 + R() * .5 : 4.3 + R() * .6, mid = lerp(low, H, .36), lobes = [], wood = []
  const lee = R() * 6.283, billow = (a, e, r) => { // the side the wind comes from stays short, and the skirt hangs unevenly
    const up = Math.sin(e) > 0 ? H - mid : mid - low, d = Math.cos(e) * (wide - r * .8) * (1 - .24 * Math.max(0, Math.cos(a - lee)) + .10 * Math.max(0, -Math.cos(a - lee))) * (.90 + R() * .2), y = mid + Math.sin(e) * (up - r * .72) + (e < 0 ? R() * .75 : (R() - .6) * .8); lobes.push({p: [Math.cos(a) * d, y, Math.sin(a) * d], r}) }
  billow(0, 1.45, 2.1); lobes.push({p: [0, mid + .4, 0], r: 2.6, core: true})
  for (const [n, e, r] of [[4, .92, 1.75], [7, .32, 1.72], [clear ? 6 : 7, -.42, clear ? 1.35 : 1.6]]) { const o = R() * 6.283; for (let i = 0; i < n; i++) billow(o + (i + (R() - .5) * .5) / n * 6.283, e + (R() - .5) * .3, r * (.68 + R() * .6)) }
  const stems = clear ? 1 + (R() < .5) : 2 + Math.floor(R() * 3), feet = Array.from({length: stems}, (_, i) => { const a = i / stems * 6.283 + R(), t = clear ? .12 : .3; return {a, r: (clear ? .20 : .14) * (.8 + R() * .4), at: [Math.cos(a) * t * (stems > 1), -.42, Math.sin(a) * t * (stems > 1)]} })
  const curve = (a, b, c, r0, r1, n) => Array.from({length: n + 1}, (_, i) => { const t = i / n, q = [0, 1, 2].map(k => a[k] * (1 - t) ** 2 + 2 * b[k] * t * (1 - t) + c[k] * t * t), d = norm([0, 1, 2].map(k => (b[k] - a[k]) * (1 - t) + (c[k] - b[k]) * t)); return {p: [q[0] + Math.sin(t * 9 + seed) * .06 * t, q[1], q[2] + Math.cos(t * 8 + seed * 2) * .06 * t], d, r: lerp(r0, r1, Math.pow(t, .8)), r0} })
  for (const f of feet) { const top = [Math.cos(f.a) * (clear ? .35 : 1.1), low + 1.5, Math.sin(f.a) * (clear ? .35 : 1.1)], pts = curve(f.at, [f.at[0] * 1.2, low * .6, f.at[2] * 1.2], top, f.r, f.r * .6, 6); pts[0].r *= 1.5; pts[1].r *= 1.2; f.top = top; f.fork = pts[4].p; wood.push({pts, level: 0, seed: R() * 9}) }
  // On a trunk two of the lowest limbs leave below the crown, on opposite sides, so that it forks and is no ball on a pole.
  for (const l of lobes) { if (l.core) continue; const f = feet.reduce((a, b) => Math.hypot(a.top[0] - l.p[0], a.top[2] - l.p[2]) < Math.hypot(b.top[0] - l.p[0], b.top[2] - l.p[2]) ? a : b); const early = clear && (l === lobes.at(-1) || l === lobes.at(-4)), at = early ? f.fork : f.top; wood.push({pts: curve(at, [lerp(at[0], l.p[0], .35), lerp(at[1], l.p[1], early ? .6 : .8), lerp(at[2], l.p[2], .35)], l.p, f.r * .5, f.r * .12, 5), level: 1, seed: R() * 9}) }
  return {kind, seed, wood, tips: [], dead: [], lobes, centre: [0, mid, 0]}
}

// Limbs drawn at a distance: fewer sides, fewer bends, half the twigs.
// The near limb has every corner of the far one, so that its outline does not shift when one takes over from the other.
const FAR = {near: [10, 8, 3], sides: [5, 4, 3], skip: 2}
/** Two sets of limbs, near and far, and one set of leaf cards sorted so that any first part of the list is a fair thinning of the whole. */
export function meshes(sk, cut, solid) {
  const R = random(sk.seed * 31), near = new Mesh(), far = new Mesh(), leaf = new Mesh(), thin = new Mesh(), gum = sk.kind === 1, cards = []; near.r = []; far.r = []
  // Half of the twigs are not drawn far off. Those go that have the most others round them, and never one that stands out of the crown with its leaves.
  const small = sk.wood.filter(w => w.level > 1 && !w.stays), ends = new Map(sk.tips.map(t => [t.w, t.p])); for (const w of small) w.lost = ends.has(w) ? company(sk, w.pts.at(-1).p, w, 1.6) + R() : R() * 12; const least = small.map(w => w.lost).sort((a, b) => a - b)[Math.floor(small.length * .42)] ?? 0
  for (const w of sk.wood) {
    const lump = w.level ? .06 : gum ? .07 : .17, simple = {sides: FAR.sides[w.level], skip: FAR.skip, lump: w.level ? .06 : .08, gone: w.level > 1 && !w.stays && w.lost >= least}
    tube(near, w.pts, FAR.near[w.level], lump, w.seed, simple); w.gone = simple.gone
    if (!simple.gone) { const pts = w.pts.slice(); pts.only = k => k % FAR.skip === 0 || k === w.pts.length - 1; tube(far, pts, simple.sides, simple.lump, w.seed) }
    // Loose papery strips break up the outline of a paperbark at close range.
    if (!gum && !sk.lobes && w.level < 2) for (let k = 0; k < (w.level ? 5 : 22); k++) {
      const q = w.pts[Math.floor(R() * (w.pts.length - 1))], side = turn(q.d, Math.PI / 2, R() * 6.283), t = cross(q.d, side), wd = Math.min(.015 + R() * .035, q.r * .8), l = Math.min(.1 + R() * .26, q.r * 6), lift = .015 + R() * .05, o = add(q.p, side, q.r * 1.04), rows = [], flat = add(q.p, side, q.r * .4)
      for (let j = 0; j < 3; j++) { const c = add(add(o, q.d, -l * j / 2), side, lift * j * j / 2); rows.push([near.vertex(add(c, t, wd), side, 0, j * .2 + k, 1.25, flat), near.vertex(add(c, t, -wd), side, .12, j * .2 + k, 1.25, flat)]); near.r.push(-q.r, -q.r) }
      for (let j = 0; j < 2; j++) near.quad(rows[j][0], rows[j][1], rows[j + 1][1], rows[j + 1][0])
    }
  }
  const card = (p, d, size, cell, shade, face, late = false) => {
    const spin = R() * 6.283, x = turn(d, Math.PI / 2, spin), out = face ?? norm(add(p, sk.centre, -1)), n = norm(add(add(out, [0, .45, 0]), cross(d, x), .35)), u = cell % 2 * .5, v = (cell >> 1) * .5
    const c = add(p, d, size * .2), h = size * .5, o = (a, b) => add([0, 0, 0].map((_, i) => d[i] * a * h), x, b * h)
    const fit = rows => rows.flatMap(q => [q.a, q.b].map(x => [c, n, u + x * .5, v + q.v * .5, shade * lerp(1, .72, q.v), o(1 - 2 * q.v, 2 * x - 1)])), rows = cut[cell], lo = Math.min(...rows.map(q => q.a)), hi = Math.max(...rows.map(q => q.b))
    cards.push([fit(rows), fit([{v: rows[0].v, a: lo, b: hi}, {v: rows.at(-1).v, a: cell ? lo : Math.max(lo, .15), b: hi}]), late, cross(d, x)])
  }
  const size = .76
  const led = new Set()
  for (const t of sk.tips) {
    // Here and there a twig has lost its lower sprays, but none is bare to its end.
    if (led.has(t.w) ? R() < .25 : !t.w && R() < .16) continue
    // A twig that sticks out on its own carries smaller sprays, or it would stand over the crown like a flag.
    const far = Math.hypot(...add(t.p, sk.centre, -1)), crowd = gum || !t.w ? 5 : company(sk, t.p, t.w, 1.25), shade = clamp(.55 + far * .17, .55, 1.05) * lerp(1.12, .94, clamp((crowd - 2) / 6, 0, 1)), lone = sk.tips.filter(o => Math.hypot(...add(o.p, t.p, -1)) < 1.25).length < 5
    // A spray grows out of its twig: the foot of the stem painted on it stands on the twig, all along it from a quarter of the way to its end, so that a twig is no bare pole with a ball on it.
    const first = !led.has(t.w) || !t.w; led.add(t.w)
    for (let k = 0; k < (!gum ? 3 : sk.lobes ? 0 : 3); k++) { const j = [R() - .5, R() - .5 - (gum ? .2 : 0), R() - .5], on = !gum && t.w && t.w.pts.length > 2 ? t.w.pts[Math.round((first ? 1 - k * .15 : .52 - k * .15) * (t.w.pts.length - 1))] : t, d = norm(add(on.d, [(R() - .5) * 1.7, R() * .9 - (gum ? .55 : .1), (R() - .5) * 1.7])), sz = size * (.75 + R() * .5) * (lone ? .62 : 1), foot = add(add(on.p, on.d, -(j[0] + .5) * (gum ? .6 : on === t ? .45 : .18)), j, .12); card(add(foot, d, sz * .24), d, sz, gum ? 1 : 0, shade, undefined, !!t.w?.gone) }
  }
  for (const t of sk.dead) card(t.p, t.d, 1.05 + R() * .5, 2, .8, undefined, !!t.w?.gone)
  // Billows: leaves over the outside of each, where no other billow covers it, and a dark lumpy inside so that no sky shows through.
  // A gum holds its leaves in loose bunches at the ends of its limbs, hanging, with sky between.
  const top = Math.max(...sk.wood.map(w => w.pts.at(-1).p[1]))
  for (const l of sk.lobes ?? []) {
    const N = l.core ? 0 : Math.round((gum ? 15 : 32) * l.r); for (let i = 0; i < N; i++) {
      const y = 1 - 2 * (i + .5) / N, a = i * 2.39996 + R() * .7, q = Math.sqrt(1 - y * y), d = [Math.cos(a) * q, y, Math.sin(a) * q]; let p = add(l.p, d, l.r * (.62 + R() * .32)); if (y < -.92 || sk.lobes.some(o => o !== l && Math.hypot(...add(p, o.p, -1)) < o.r * .72)) continue
      // One that would stand clear over the highest twig of all, with nothing but sky under it, sits down on the end of its own.
      if (gum) { const h = norm(add(d, [(R() - .5) * 1.6, .1 - R() * 1.1, (R() - .5) * 1.6], .8)), sz = .70 + R() * .4, low = p[1] + h[1] * sz * .2 - sz * .5 * (Math.abs(h[1]) + Math.sqrt(1 - h[1] * h[1])); if (l.end && low > top - .05) p = add(l.end, add(p, l.end, -1), .42)
        card(p, h, sz, 1, lerp(.55, 1.08, clamp(y * .4 + .5 + (p[1] - sk.centre[1]) * .08)), norm(add(d, norm(add(p, sk.centre, -1)), .6))); continue }
      card(p, norm(add(add(d, [(R() - .5) * 1.5, .25 + R() * .5, (R() - .5) * 1.5]), d, .2)), 1.25 + R() * .45, 0, lerp(.55, 1.08, clamp(y * .5 + .5 + (p[1] - sk.centre[1]) * .06)), norm(add(d, norm(add(p, sk.centre, -1)), .6)))
    }
  }
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]] }
  cards.sort((a, b) => (a[2] ? 1 : 0) - (b[2] ? 1 : 0)) // the sprays of a twig that is left out far off are the first to go, so none is left hanging in the air
  for (const [out, way] of [[leaf, 0], [thin, 1]]) {
    out.r = []; out.f = [] // when its turn comes to go, and which way the flat of the spray faces
    if (!gum) for (const l of sk.lobes ?? []) { // first in the list, so they are drawn however thin the leaves get
      const m = 7, n = 5, at = [], [u0, v0, w] = solid; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const e = Math.PI * (j / n - .5), a = i / m * 6.283, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], k = l.r * (.60 + (.13 * Math.sin(a * 3 + l.r * 40) + .09 * Math.sin(a * 5 + e * 3 + l.r * 17)) * Math.cos(e * 1.3) + (l.core ? .22 : 0)) * (d[1] < 0 ? 1 + .35 * d[1] : 1), p = add(l.p, d, k); at.push(out.vertex(p, norm(add(d, [0, .3, 0])), u0 + i / m * w, v0 + j / n * w, lerp(.34, .95, j / n), [0, 0, 0])); out.r.push(0); out.f.push(0, 0, 0, 0) }
      for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const [a, b, c, d] = [at[j * (m + 1) + i], at[j * (m + 1) + i + 1], at[(j + 1) * (m + 1) + i + 1], at[(j + 1) * (m + 1) + i]]; if (j === 0) out.i.push(a, c, d); else if (j === n - 1) out.i.push(a, b, c); else out.quad(a, b, c, d) }
    }
    out.first = out.i.length
    cards.forEach((c, i) => { const v = c[way].map(q => out.vertex(...q)); for (let k = 0; k + 3 < v.length; k += 2) out.quad(v[k], v[k + 1], v[k + 3], v[k + 2]); for (const _ of v) { out.r.push(i / cards.length); out.f.push(...c[3], 0) } })
  }
  return {near, far, leaf, thin}
}
