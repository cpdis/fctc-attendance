// Grant's egg hunt: twelve eggs, each once, and the ones you have are still yours the next time. Whether each lies on something is looked at by tools/eggs.mjs.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import * as P from '../src/place.js'

const light = {name: 'light', setup(b) { b.onLoad({filter: /src\/light\.js$/}, () => ({contents: 'export const OUT = "", material = () => null'})) }} // nothing is painted here
const {outputFiles: [o]} = await build({entryPoints: [new URL('../src/eggs.js', import.meta.url).pathname], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent', plugins: [light]}), {EGGS, FOILS, Hunt} = await import('data:text/javascript;base64,' + Buffer.from(o.contents).toString('base64'))
const shop = (was = {}) => { const m = new Map(Object.entries(was)); return {get: k => m.get(k) ?? null, set: (k, v) => m.set(k, v), m} }

test('there are twelve, two of them under water, and no two alike', () => {
  assert.equal(EGGS.length, 12); assert.equal(EGGS.filter(e => !e.at).length, 2); for (const of of [e => e.id, e => e.name, e => e.tones.join()]) assert.equal(new Set(EGGS.map(of)).size, 12); for (const e of EGGS) for (const t of e.tones) assert.ok(FOILS[t], t)
})
test('nobody has to leave the lake for one', () => {
  for (const e of EGGS) if (e.at) assert.ok(P.pathDistance(e.at.x, e.at.z) < 140, e.name)
})
test('each counts once, and is still there the next time', () => {
  const s = shop(), h = new Hunt(s); assert.equal(h.line, ''); assert.ok(h.take('van')); assert.ok(!h.take('van')); assert.ok(!h.take('fox')); assert.equal(h.count, 1); assert.match(h.line, /1 of 12.*map/); assert.deepEqual([...new Hunt(s).got], ['van'])
  for (const e of EGGS) if (e.at) h.take(e.id); assert.match(h.line, /10 of 12.*last two are under water/); h.take('temple'); assert.match(h.line, /last one is under water/); assert.ok(!h.done); h.take('crocodile'); assert.ok(h.done); assert.match(h.line, /all twelve/)
})
test('it begins empty when what was kept is of no use', () => {
  for (const was of ['', '{}', 'null', '["fox",3,null]', '[', '"van"', '7']) assert.equal(new Hunt(shop({'lap-eggs': was})).count, 0, was)
})
