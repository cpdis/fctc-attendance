// Marty's list has to hold everything there is to find: a bird that sings, or an animal that can be spotted, and that nobody wrote down would never count.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {build} from 'esbuild'

const page = {name: 'page', setup(b) { b.onLoad({filter: /src\/dom\.js$/}, () => ({contents: 'export const $ = null, el = null'})) }} // no page here
const from = async file => { const {outputFiles: [o]} = await build({entryPoints: [new URL('../src/' + file, import.meta.url).pathname], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent', plugins: [page]}); return import('data:text/javascript;base64,' + Buffer.from(o.contents).toString('base64')) }
const {ALL, Field, kindOf} = await from('field.js'), {BIRDS} = await from('birds.js'), dir = new URL('../src/', import.meta.url)
const text = ['creatures.js', ...readdirSync(new URL('sets/', dir)).map(f => 'sets/' + f)].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n')
const wet = /const MEETS = \{[^]*?\n\}/.exec(readFileSync(new URL('dive.js', dir), 'utf8'))[0]
const shop = (was = {}) => { const m = new Map(Object.entries(was)); return {get: k => m.get(k) ?? null, set: (k, v) => m.set(k, v), m} }

test('every bird that sings is on it, once, and every song on it is there', () => {
  const songs = Object.values(ALL).map(a => a[2]).filter(Boolean); assert.deepEqual([...songs].sort(), Object.keys(BIRDS).sort())
})
test('every animal that can be spotted is on it', () => {
  const ids = [...text.matchAll(/\bid: '([\w-]+)'/g), ...text.matchAll(/\bkind: '([\w-]+)'/g), ...wet.matchAll(/(\w+): \['/g)].map(m => m[1]).filter(k => !['bike', 'crates', 'city'].includes(k)); assert.ok(ids.length > 20); assert.deepEqual(ids.filter(k => !kindOf(k)), [])
})
test('each is written down once, and it is still there the next time', () => {
  const s = shop(), f = new Field(s); assert.equal(f.count, 0); assert.ok(f.found('swans-3')); assert.ok(!f.found('swans-1')); assert.ok(!f.found('bike')); assert.ok(f.hears('raven')); assert.ok(!f.hears('raven')); assert.ok(!f.hears('magpie'), 'a magpie has to be seen'); assert.equal(f.count, 2); assert.equal(new Field(s).count, 2)
})
test('it begins empty when what was kept is of no use', () => {
  for (const was of ['', '[]', 'null', '{"toString":"2026-12-30","swans":5,"fox":"2026-12-30"}', '{']) assert.equal(new Field(shop({'lap-field': was})).count, 0, was)
})
