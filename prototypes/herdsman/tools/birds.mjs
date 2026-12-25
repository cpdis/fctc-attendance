// Says where the birds of the lake are:  node tools/birds.mjs  ->  data/birds.json. Run it again whenever the ground (tools/world.py) has changed.
// It walks the real ground, a metre at a time, and puts each kind where it lives: coots, swans, grebes and pelicans on open water, swamphens along
// the reeds, egrets in the shallows, ibis and corellas on wet lawns. First it makes sure that there is something to see every 250 to 400 m of the
// lap, with nothing standing in between, then it peoples the rest. The same ground always gives the same birds.
import {readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import * as P from '../src/place.js'

const at = (...p) => join(dirname(fileURLToPath(import.meta.url)), '..', ...p), {T, X0, Z0, COLS, ROWS, wet, reeds, lawn, height, pathDistance, canopy} = P
P.setLap(readFileSync(at('data/lap.json'), 'utf8')); const trees = P.trees(), {trail, lap} = P
for (const f of readdirSync(at('data/world'))) { const [, i, j] = f.match(/r_(\d+)_(\d+)/) ?? []; if (i) for (const t of P.region(+i, +j, readFileSync(at('data/world', f), 'utf8')).values()) P.put(t) }

/** Whether a disc of ground is all right for something, looked at in the middle and all round its edge. */
const round = (x, z, r, ok) => { if (!ok(x, z)) return false; for (let a = 0; a < 8; a++) if (!ok(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r)) return false; return true }
const afloat = deep => (x, z) => wet(x, z) < -deep && reeds(x, z) < -1.2, dry = (x, z) => wet(x, z) > .4 && pathDistance(x, z) > 1.9 && !P.onDeck(x, z, .6), green = more => (x, z) => lawn(x, z) > more && dry(x, z) && P.paving(x, z) > .4
const clear = (x, z, r) => { const c = P.tileOf(x, z); for (const n of [c, c - 1, c + 1, c - COLS, c + COLS]) for (let k = trees.from[n] ?? 0; k < (trees.from[n + 1] ?? 0); k++) if (Math.hypot(trees[k].x - x, trees[k].z - z) < r) return false; return true }
// What each kind asks for: where it fits, how near and how far from the trail it is worth looking for, how many keep together, how far apart two
// such places are, from how far it is drawn (`reach` in src/creatures.js) and how many figures there are to go round (`pool`, the same).
const KINDS = {
  coot: {fits: (x, z) => round(x, z, 4.6, afloat(.8)), from: 5, to: 38, many: [3, 7], apart: 90, reach: 125, pool: 18, share: .55},
  swans: {fits: (x, z) => round(x, z, 8, afloat(1.5)), from: 12, to: 60, many: [2, 5], apart: 330, reach: 230, pool: 5, share: .10},
  pelican: {fits: (x, z) => round(x, z, 5, afloat(3)), from: 14, to: 75, many: [1, 4], apart: 420, reach: 260, pool: 7, share: .10},
  duck: {fits: (x, z) => round(x, z, 4.6, afloat(.6)), from: 5, to: 34, many: [2, 4], apart: 170, reach: 140, pool: 9, share: .28},
  grebe: {fits: (x, z) => round(x, z, 5, afloat(3)), from: 10, to: 45, many: [1, 2], apart: 330, reach: 130, pool: 4, share: .14},
  cormorant: {fits: (x, z) => wet(x, z) < -1.2 && wet(x, z) > -14 && reeds(x, z) < -1.5, from: 7, to: 34, many: [1, 1], apart: 480, reach: 130, pool: 3, share: .07},
  swamphen: {fits: (x, z) => reeds(x, z) > -5 && reeds(x, z) < -.3 && dry(x, z) || wet(x, z) < 5 && wet(x, z) > .4 && lawn(x, z) > .4 && dry(x, z), from: 2.6, to: 13, many: [1, 3], apart: 150, reach: 95, pool: 7, share: .30},
  egret: {fits: (x, z) => wet(x, z) > -.6 && wet(x, z) < .3 && reeds(x, z) < -.4 && pathDistance(x, z) > 3, from: 4, to: 32, many: [1, 1], apart: 420, reach: 190, pool: 3, share: .09},
  ibis: {fits: (x, z) => round(x, z, 2, green(.35)) && clear(x, z, 1.8), from: 4, to: 22, many: [3, 6], apart: 350, reach: 150, pool: 12, share: .16},
  magpie: {fits: (x, z) => round(x, z, 1.6, green(.2)) && clear(x, z, 1.2), from: 3.2, to: 15, many: [1, 3], apart: 190, reach: 100, pool: 6, share: .32},
  corella: {fits: (x, z) => round(x, z, 3.2, green(.5)) && clear(x, z, 2), from: 6, to: 28, many: [7, 12], apart: 900, reach: 140, pool: 14, share: .06},
  wagtail: {fits: (x, z) => dry(x, z) && reeds(x, z) < -.4 && clear(x, z, .7) && P.paving(x, z) > .3, from: 2.2, to: 7, many: [1, 1], apart: 260, reach: 50, pool: 3, share: .20}
}
/** From how many of three places on the way there nothing hides it: reeds stand taller than a runner. */
function sight(s, x, z) {
  let n = 0; for (const back of [26, 15, 6]) {
    const [ax, az] = trail.at(s - back), y0 = height(ax, az) + 1.6, y1 = Math.max(0, height(x, z)) + .35, d = Math.hypot(x - ax, z - az); let free = d > 1; for (let t = 1.5; t < d - 1 && free; t += 1.5) { const f = t / d, X = ax + (x - ax) * f, Z = az + (z - az) * f; if (reeds(X, Z) > .2 && y0 + (y1 - y0) * f < Math.max(0, height(X, Z)) + 2.1) free = false }
    if (free) n++
  } return n
}
const places = [], used = {}, near = (kind, x, z, d) => places.some(p => p[0] === kind && Math.hypot(p[1] - x, p[2] - z) < d)
/** How many of one kind there would be to draw at the same time, from anywhere on the lap. */
const crowd = (kind, x, z) => { const K = KINDS[kind]; let most = 0; for (let s = 0; s < trail.length; s += 20) { const [a, b] = trail.at(s); if (Math.hypot(a - x, b - z) > K.reach) continue; let n = 0; for (const p of places) if (p[0] === kind && Math.hypot(p[1] - a, p[2] - b) < K.reach) n += p[3]; most = Math.max(most, n) } return most }
function add(kind, x, z, many, s) { many = Math.min(many, KINDS[kind].pool - crowd(kind, x, z)); if (many < Math.min(KINDS[kind].many[0], 2)) return false; places.push([kind, +x.toFixed(1), +z.toFixed(1), many, Math.round(s)]); used[kind] = (used[kind] ?? 0) + 1; return true }
const some = (R, [a, b]) => a + Math.floor(R() * (b - a + 1)), beside = (s, u) => { const [x, z] = trail.at(s), h = trail.heading(s); return [x + Math.cos(h) * u, z + Math.sin(h) * u] }

// The ones placed by hand come first, each on the nearest spot that suits it.
for (const [kind, s, u, many] of lap.birds ?? []) { let [x, z] = beside(s, u), best = null; for (let r = 0; r < 14 && !best; r += .7) for (let a = 0; a < 6.28 && !best; a += .5) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (KINDS[kind].fits(X, Z)) best = [X, Z] } if (best) add(kind, ...best, many ?? some(P.random(s), KINDS[kind].many), s) }
// Then something to spot all the way round: the kind seen least so far that has a good place here.
const R = P.random(20261014); let last = 40, before = []
for (let step = 0; step < 60 && last < trail.length - 300; step++) {
  const taken = places.filter(p => p[4] > last + 90 && p[4] <= last + 380).sort((a, b) => a[4] - b[4])[0]; if (taken) { last = taken[4]; before.push(taken[0]); continue }
  const found = []; for (const kind in KINDS) { const K = KINDS[kind]; for (let i = 0; i < 420; i++) { const s = last + 235 + R() * 130, u = (R() < .5 ? -1 : 1) * (K.from + (K.to - K.from) * R() ** 1.6); if (s > trail.length - 60) continue; const [x, z] = beside(s, u); if (!K.fits(x, z) || near(kind, x, z, 60)) continue; const seen = sight(s, x, z); if (seen < 2) continue; found.push([kind, x, z, s, (used[kind] ?? 0) * 3 + (before.at(-1) === kind ? 9 : 0) + (before.at(-2) === kind ? 5 : 0) + (3 - seen) * 2 + Math.abs(u) / K.to * 1.5 + R()]); if (found.length % 8 === 7) break } }
  found.sort((a, b) => a[4] - b[4]); const hit = found.find(f => add(f[0], f[1], f[2], some(R, KINDS[f[0]].many), f[3])); if (hit) { last = hit[3]; before.push(hit[0]) } else { console.log('nothing suits between', Math.round(last + 235), 'and', Math.round(last + 365)); last += 180 }
}
const spots = places.length
// And the rest of the lake, tile by tile, for whoever leaves the trail.
for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (P.tile(j * COLS + i)) { let salt = 40; for (const kind in KINDS) { const K = KINDS[kind], D = P.dice(i, j, salt++); if (D() > K.share) continue; for (let k = 0; k < 9; k++) { const x = X0 + (i + D()) * T, z = Z0 + (j + D()) * T; if (!K.fits(x, z) || near(kind, x, z, K.apart)) continue; add(kind, x, z, some(D, K.many), P.lapNear(x, z)); break } } }
places.sort((a, b) => a[4] - b[4]); writeFileSync(at('data/birds.json'), '[\n' + places.map(p => JSON.stringify(p)).join(',\n') + '\n]\n')
const seen = places.filter(p => { const [x, z] = trail.at(p[4]); return Math.hypot(p[1] - x, p[2] - z) < KINDS[p[0]].to + 8 && sight(p[4], p[1], p[2]) > 1 }); let gap = 0, where = 0, was = 0; for (const p of seen) { if (p[4] - was > gap) { gap = p[4] - was; where = was } was = p[4] }
console.log(places.length, 'places,', spots, 'of them picked for the lap,', seen.length, 'in plain sight of it; longest way without one', gap, 'm after', where); console.log(Object.fromEntries(Object.keys(KINDS).map(k => [k, places.filter(p => p[0] === k).length])))
