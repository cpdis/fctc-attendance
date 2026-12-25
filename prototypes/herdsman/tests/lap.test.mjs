// What must always be so for the lap that is kept on the phone: src/lap.js, without a page. tools/monkey.mjs does the same by the real buttons.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {program} from '../tools/still.mjs'
import {dice} from '../tools/bots.mjs'
import {SAVES} from './saves.mjs'
const box = new Map(); globalThis.localStorage = {getItem: k => box.get(k) ?? null, setItem: (k, v) => { box.set(k, String(v)) }, removeItem: k => { box.delete(k) }}
const {M: {L}} = await program(), KEY = 'lap-progress', LISTS = ['seen', 'passed', 'read', 'said', 'been'], SEED = +(process.env.SEED ?? Date.now() % 1e8), R = dice(SEED)
const sound = (p, why) => {
  if (p === null) return; assert.ok(p.s >= L.START && p.s <= L.END, why); assert.ok([0, 1, 2].includes(p.pace), why); assert.ok(p.moving >= 0 && Number.isFinite(p.moving), why); assert.equal(typeof p.book, 'boolean', why)
  for (const k of LISTS) { assert.ok(Array.isArray(p[k]) && p[k].every(v => typeof v === 'string'), why); assert.equal(new Set(p[k]).size, p[k].length, why) } for (const k of ['ran', 'skipped']) for (const [a, b] of p[k]) assert.ok(a >= 0 && a <= b && b <= L.END, why)
}
test('no save, however broken or hostile, comes in as it is', () => { for (const [name, text] of Object.entries(SAVES)) { box.set(KEY, text.replaceAll('$WHO', 'Ann')); sound(L.saved('Ann'), name); assert.equal(L.saved('Bob'), null) } })
test(`neither does any rubbish (seed ${SEED})`, () => {
  const junk = d => [() => R() * 1e4, () => -1, () => null, () => 'x', () => '', () => true, () => [], () => ({}), () => 1e308, () => d ? [junk(d - 1), junk(d - 1)] : 0, () => d ? Array.from({length: 4}, () => junk(d - 1)) : 'y', () => ({length: 5, 0: 'a'})][Math.floor(R() * 12)](), good = {who: 'Ann', s: 2000, pace: 1, moving: 5, seen: ['a'], passed: ['b'], read: ['b'], ran: [[4, 900]], skipped: [], said: ['c'], been: [], book: false}
  for (let i = 0; i < 4000; i++) { const p = {...good}; for (const k in p) if (k !== 'who' && R() < .4) { if (R() < .2) delete p[k]; else p[k] = junk(3) } let text = JSON.stringify(p); if (R() < .3) text = text.slice(0, Math.floor(R() * text.length)); box.set(KEY, text); sound(L.saved('Ann'), text) }
})
test('what is kept comes back the same', () => {
  for (let i = 0; i < 500; i++) { const some = c => [...new Set(Array.from({length: Math.floor(R() * 30)}, () => c + Math.floor(R() * 40)))], spans = () => Array.from({length: Math.floor(R() * 9)}, () => { const a = Math.round(4 + R() * 7000); return [a, a + Math.round(R() * 900)] }), p = {who: 'Ann', s: Math.round(L.START + R() * (L.END - L.START - 1)), pace: Math.floor(R() * 3), moving: R() * 600, seen: some('t'), passed: some('p'), read: some('p'), ran: spans(), skipped: spans(), said: some('l'), been: some('k'), book: R() < .5, animals: {}}; L.keep(p); assert.deepEqual(L.saved('Ann'), p) } L.keep(null); assert.equal(L.saved('Ann'), null)
})
test('an old tab that is closed does not undo what a newer one has kept', () => { L.keep({who: 'Ann', s: 500}); box.set(KEY, '{"who":"Ann","s":4000}'); L.keep({who: 'Ann', s: 500}); assert.equal(L.saved('Ann').s, 4000); L.keep({who: 'Ann', s: 501}); assert.equal(L.saved('Ann').s, 501) })
test('a place for everybody, and nobody twice', () => {
  for (let n = 1; n <= 32; n++) { const people = Array.from({length: n}, (_, i) => ({name: 'p' + i, runs: 100 - i})), plan = L.seats(people, people[Math.floor(R() * n)], people[0], people[n - 1]); assert.equal(new Set(plan.map(q => q.person)).size, plan.length); assert.equal(plan.length, Math.min(n, plan.length)); if (n < 32) assert.equal(plan.length, n) }
})
