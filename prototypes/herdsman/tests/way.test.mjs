// What Colin found wrong along the lap, held against the finished ground, so that it stays right: whoever bakes or mends the ground again finds out here.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {at} from '../tools/still.mjs'
import * as P from '../src/place.js'

P.setLap(readFileSync(at('data/lap.json'), 'utf8')); for (const f of readdirSync(at('data/world'))) { const [, i, j] = f.match(/r_(\d+)_(\d+)/) ?? []; if (i) for (const t of P.region(+i, +j, readFileSync(at('data/world', f), 'utf8')).values()) P.put(t) }
const beside = (s, d) => { const [x, z] = P.trail.at(s), h = P.trail.heading(s); return [x + Math.cos(h) * d, z + Math.sin(h) * d] }, RED = 64, ROAD = 4, GRASS = -1, under = (s, d) => { const p = beside(s, d); return P.paving(...p) < 0 ? P.cloth(...p) : GRASS }
const span = (from, to, step = 1) => Array.from({length: Math.floor((to - from) / step) + 1}, (_, i) => from + i * step), right = (from, to) => span(from, to, .5), wrong = (list, bad) => list.filter(bad).join(' ')

test('the trail is there to see all the way round, and nothing but the trail lies under your feet', () => {
  // Only where the run cuts across a verge does it go over grass: out to the red path, round the sign, off the trail to the posts by the car park, and back over the road.
  const verge = [[66, 82], [163, 175], [211, 230], [7893, 7915], [7953, 7965], [8043, 8065]], hidden = s => { const p = P.trail.at(s); return !P.onDeck(...p, .6) && P.paving(...p) >= 0 && P.lawn(...p) > .25 }
  assert.equal(wrong(span(0, 8120).filter(s => !verge.some(([a, b]) => s >= a && s <= b)), hidden), '', 'grass over the trail')
  assert.equal(wrong(span(2280, 3580), s => right(-1, 0).some(d => under(s, d) !== GRASS)), '', 'something is laid over the cream path')
})
test('along John Sanders Drive the red path has no gap in it and lies right against the road', () => {
  for (const [from, to] of [[5286, 5293], [5792, 5840], [6733, 7144]]) {
    assert.equal(wrong(span(from, to), s => right(-1, 1).some(d => under(s, d) !== RED)), '', 'a gap in the path'); assert.equal(wrong(span(from, to), s => right(1, 6).some(d => ![RED, ROAD].includes(under(s, d)))), '', 'something between the path and the road'); assert.equal(wrong(span(from, to), s => under(s, 5) !== ROAD), '', 'no road beside it')
  }
})
test('no water lies on the trail, or to the right of the inner trails', () => {
  assert.equal(wrong(span(0, 8120), s => !P.onDeck(...P.trail.at(s), .6) && P.wet(...P.trail.at(s)) < 0), '', 'the trail is under water')
  assert.equal(wrong(span(5300, 6900).filter(s => s < 6395 || s > 6420), s => right(1.5, 14).some(d => { const p = beside(s, d); return P.wet(...p) < 0 })), '', 'water on the right'); for (const n of P.lap.nature) if (n.s > 5250 && n.s < 7000) assert.ok(!n.puddles, `puddles at ${n.s}`)
})
test('behind the storage yard nothing joins the red path, and it keeps its width', () => {
  assert.equal(wrong(span(4062, 4114), s => [-1.9, 1.9].some(d => under(s, d) !== GRASS) || right(-1, 1).some(d => under(s, d) !== RED)), '')
})
test('beside the pony club there is one path', () => {
  assert.equal(wrong(span(7180, 7560), s => [-3, -2.6, 2.6, 3, 4, 6, 8].some(d => under(s, d) !== GRASS)), '', 'another path leaves here')
})
test('the mound is steep toward the trail, broad and flat on top, and runs out gently behind', () => {
  for (const x of [-1400, -1378, -1340]) {
    const up = z => P.height(x, z), high = up(394), flat = span(380, 406).filter(z => Math.abs(up(z) - high) < .3).length, steep = (a, b) => Math.max(...span(a, b).map(z => Math.abs(up(z + 1) - up(z - 1)) / 2)), front = steep(396, 412), back = steep(350, 390)
    assert.ok(high > 10, `only ${high.toFixed(1)} m high`); assert.ok(flat >= 14, `flat for only ${flat} m`); assert.ok(front > 1.2 && back < .65, `goes up by ${front.toFixed(2)} in front and ${back.toFixed(2)} behind`)
  }
})
test('no sign stands on the path, in the road or in the water', () => {
  for (const {s, side} of P.lap.signs) for (const d of [1.9, 2.4, 3]) { const p = beside(s, d * side), on = under(s, d * side); assert.ok(P.wet(...p) > 0 || P.onDeck(...p, 1), `the sign at ${s} m stands in the water`); assert.ok(on !== ROAD && on !== 0, `the sign at ${s} m stands in the road`) }
})
test('no tree stands on the trail', () => {
  assert.equal(P.trees().filter(t => P.pathDistance(t.x, t.z) < .9).map(t => `${t.x.toFixed(0)},${t.z.toFixed(0)}`).join(' '), '')
})
test('nothing grows out of a road or a side path, and no post stands where you run', () => {
  const raw = inflateSync(Buffer.from(JSON.parse(readFileSync(at('data/town.json'), 'utf8')).gardens, 'base64')), g = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2), n = g.length / 4, planted = Array.from({length: n}, (_, i) => ({x: g[i] / 10, z: g[n + i] / 10}))
  const near = [...P.trees(), ...planted].filter(t => P.pathDistance(t.x, t.z) < 12.7); assert.ok(near.length > 1000, `${near.length} looked at`)
  assert.equal(near.filter(t => P.paving(t.x, t.z) < -.45).map(t => `${t.x.toFixed(0)},${t.z.toFixed(0)}`).join(' '), '')
  const posts = P.lap.things.filter(t => t.kind === 'bollard').flatMap(t => !t.path ? [t.at] : t.path.slice(1).flatMap((b, i) => span(0, 1, .05).map(k => [t.path[i][0] + (b[0] - t.path[i][0]) * k, t.path[i][1] + (b[1] - t.path[i][1]) * k]))); assert.equal(posts.filter(p => P.pathDistance(...p) < 1.6).map(p => p.map(v => v.toFixed(0)).join()).join(' '), '')
})
test('there is grass where Aaron stands on his head, straight ahead where the way back to Filament turns off the trail', () => { for (const [s, out] of [[7911, -6.4], [7909, -9.2]]) assert.equal(wrong(right(out - 1, out + 1), d => [-1, 0, 1].some(k => under(s + k, d) !== GRASS)), '', `at ${s}`) })
