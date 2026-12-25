// What must always be so for a lap, in the real page and by its own buttons: every failure that tools/rats.mjs ever found is done again from tests/laps, press by press, and
// a few new laps by the worst players try to find another (SEED=5 npm test does the same ones again). Needs a build and Playwright; without them there is nothing to test and it says so.
import {after, before, describe, test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, readFileSync, readdirSync} from 'node:fs'
import {at} from '../tools/still.mjs'
import {SAVES} from './saves.mjs'
import {rats} from '../tools/rats.mjs'
const SEED = +(process.env.SEED ?? Date.now() % 1e6), dir = at('tests/laps'), page = process.env.PAGE ?? null, say = r => r.bad.map(b => b.slice(0, 2).join(': ')).join('\n')
let skip = !page && !existsSync(at('dist/index.html')) && 'no build: node build.mjs'; try { const {createRequire} = await import('node:module'); createRequire(import.meta.url)('playwright') } catch { skip ||= 'no Playwright' }
const open = () => { const o = {}; before(async () => { if (!skip) o.g = await rats({page}) }, {timeout: 50000}); after(() => o.g?.close()); return o } // two pages side by side, or it takes a minute
describe('laps', {concurrency: true}, () => {
describe('again', {concurrency: 1}, () => { const o = open()
test('every lap that ever went wrong stays mended', {skip}, async () => { for (const f of readdirSync(dir).sort()) { const {seed, kind, person, until, list} = JSON.parse(readFileSync(at('tests/laps', f), 'utf8')), r = await o.g.lap({seed, kind, person, until, list}); assert.equal(say(r), '', f) } })
})
describe('new', {concurrency: 1}, () => { const o = open()
test('a broken, old or hostile save is taken up as far as it makes sense, and the lap can be run to its end', {skip}, async () => { for (const [name, text] of Object.entries(SAVES)) assert.equal(say(await o.g.p.evaluate(t => R.save(t), text)), '', name) })
test('put down a hand’s breadth before a sign and picked up again, you still pass it', {skip}, async () => { for (const i of [2, 11, 20, 28]) assert.equal(say(await o.g.p.evaluate(i => R.brink(i), i)), '') })
test('Skip always takes you on, to the last scene', {skip}, async () => assert.equal(say(await o.g.p.evaluate(() => R.skips())), ''))
test(`fresh laps by the worst players (seed ${SEED})`, {skip}, async () => { for (const [i, k] of ['mashes', 'skips and', 'jumps', 'puts it down', 'any key', 'somebody else'].entries()) { const r = await o.g.lap({seed: SEED + i, kind: o.g.kinds.find(q => q.includes(k)), person: (SEED + i * 5) % (o.g.people + 1) - 1}); assert.equal(say(r), '', `node tools/rats.mjs --one=${SEED + i}:${k}:${r.person}`) } assert.deepEqual(o.g.errors, []) })
})
})
