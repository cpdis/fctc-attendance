// Some laps begin or go in their own way: see `starts` in src/story.js. What can be worked out without a picture is held here, the rest by tools/play.mjs.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {still} from '../tools/still.mjs'

const S = await still(), {W, Branches, POOLS: {inside, strew}} = S.M, pools = strew()
const ways = new Branches(() => []), mine = ways.line(0, 1.78), others = [-.78, -.55, -.1, .1, .5, .55, .72].map(u => ways.line(u, 1.74)); ways.solids.push((x, z, r) => S.solids().map(q => q.solid(x, z, r)).find(Boolean))

test('there are puddles all the way round, the same every time, and each lies on the trail', () => {
  assert.deepEqual(strew(), pools); assert.ok(pools.length > 40 && pools.length < 65, `${pools.length} of them`); let was = 0
  for (const p of pools) { assert.ok(p.s - was < 450, `none between ${was} and ${p.s}`); was = p.s; assert.ok(!W.onDeck(p.x, p.z, 0), `on a deck at ${p.s}`); assert.ok(W.wet(p.x, p.z) > .3, `in the lake at ${p.s}`) }
})
test('one goes through every puddle, and the others round nearly all', () => {
  ways.puddles(pools); let dry = 0, all = 0
  for (const p of pools) {
    ways.finish(p.s); const at = (l, s) => { const [x, z] = W.trail.at(s), h = W.trail.heading(s), u = l.side(s); return inside(p, x + Math.cos(h) * u, z + Math.sin(h) * u) }
    let through = 0; for (let d = -p.l; d <= p.l; d += .1) through += at(mine, p.s + d); assert.ok(through * .1 > p.l * .7, `past the one at ${p.s}: ${(through * .1).toFixed(1)} m of ${(p.l * 2).toFixed(1)}`)
    for (const l of others) { all++; let wet = 0; for (let d = -p.l; d <= p.l; d += .1) wet += at(l, p.s + d); dry += !wet }
  }
  assert.ok(dry / all > .9, `only ${(dry / all * 100).toFixed(0)}% stay dry`)
})
test('without puddles everybody has the way they had', () => { const s = pools[7].s; ways.puddles([]); ways.finish(s); assert.ok(Math.abs(mine.side(s)) < .3) })
