import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {BIRDS, songs} from '../src/birds.js'
const root = new URL('..', import.meta.url), read = name => JSON.parse(readFileSync(new URL(name, root), 'utf8')), taken = read('data/recordings.json'), kinds = Object.keys(BIRDS)

test('every bird has songs, each of them whole, and none runs into the next', () => {
  for (const k of kinds) {
    const {cuts, mp3} = read(`data/world/b_${k}.json`), long = Buffer.from(mp3, 'base64').length * 8 / 64000; assert.equal(cuts.length, taken[k].from.reduce((n, r) => n + r.cuts.length, 0), k); let end = 0
    for (const [at, n] of cuts) { assert.ok(at - end > .1 && n > .3 && n < 10, `${k} at ${at}`); end = at + n } assert.ok(end < long, `${k} ends at ${end} of ${long}`)
  }
})
test('whoever made a recording is named, unless they gave it away, and so is the place', () => {
  assert.deepEqual(Object.keys(taken).sort(), [...kinds].sort()); for (const k of kinds) { assert.ok(taken[k].name); for (const r of taken[k].from) { assert.ok(r.where && r.seen > 0, r.file); assert.ok(r.by === null || r.by.length > 1, r.file) } }
})
test('a song is asked for again when the signal is gone for a moment', async () => {
  const was = globalThis.fetch; let asked = 0; globalThis.fetch = async url => { if (++asked < 3) throw new Error('no signal'); return {ok: true, text: async () => readFileSync(new URL('data/world/' + String(url).split('/').pop(), root), 'utf8')} }; globalThis.document = {baseURI: 'http://x/'}
  try { const s = await songs('magpie', {decodeAudioData: async b => b.byteLength}); assert.equal(asked, 3); assert.ok(s.all > 1e4 && s.cuts.length) } finally { globalThis.fetch = was; delete globalThis.document }
})
