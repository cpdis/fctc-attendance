// The year on the map, before anything is drawn: how long it takes and what stands under each date.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {captions, times} from '../src/weeks.js'

const year = (n, more = {}) => Array.from({length: n}, (_, i) => more[i] ?? [new Date(Date.UTC(2026, 0, 7 + i * 7)).toISOString().slice(0, 10), 10 + i % 7])
test('a whole year takes about half a minute, and one week follows the other', () => {
  const w = year(52), at = times(w, captions(w, '1'.repeat(30) + '000' + '1'.repeat(19), null, 'Kim', false)); assert.ok(at.at(-1) > 26 && at.at(-1) < 37, `${at.at(-1)} s`); assert.equal(at.length, 53); for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1])
})
test('the special weeks are named after what the sheet says', () => {
  const w = year(12, {4: ['2026-02-04', 21], 8: ['2026-03-04', 9, 'Elsewhere']}), lead = '111111100011', got = (...a) => Object.fromEntries(captions(w, ...a))
  assert.deepEqual(got(lead, '001111111111', 'Kim', false), {0: 'The first of the year', 2: 'Your first', 4: 'The biggest morning', 7: 'Without Kim', 8: 'Without Kim, away from the lake', 9: 'Without Kim'})
  assert.equal(got(lead, lead, 'Kim', true)[7], 'Without you'); assert.equal(got('110111111111', null, 'Kim', false)[2], undefined, 'one week off is nothing to mention')
})
test('the last week is the last only once the year is over', () => { const last = d => captions([['2026-01-07', 5], [d, 4]], null, null, '', false).get(1); assert.equal(last('2026-12-23'), undefined); assert.equal(last('2026-12-30'), 'The last of the year') })
