// What must always be so for the lap that is kept on the phone: src/lap.js, without a page. tests/rats.test.mjs does the same by the real buttons.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {at, program} from '../tools/still.mjs'
import {dice} from '../tools/bots.mjs'
import {SAVES} from './saves.mjs'
const box = new Map(); globalThis.localStorage = {getItem: k => box.get(k) ?? null, setItem: (k, v) => { box.set(k, String(v)) }, removeItem: k => { box.delete(k) }}
const {key, M: {L, D}} = await program(), KEY = 'lap-progress', tab = async n => (await import(pathToFileURL(at('dist', `still-${key}.mjs`)) + '?' + n)).L, // the same page in another tab
   LISTS = ['seen', 'passed', 'read', 'said', 'been'], SEED = +(process.env.SEED ?? Date.now() % 1e8), R = dice(SEED)
const sound = (p, why) => {
  if (p === null) return; assert.ok(p.s >= L.START && p.s <= L.END, why); assert.ok([0, 1, 2].includes(p.pace), why); assert.ok(p.moving >= 0 && Number.isFinite(p.moving), why); assert.equal(typeof p.book, 'boolean', why); assert.equal(p.legs[0][0], 0, why); assert.ok(p.legs.every(([a, b], i) => a >= (p.legs[i - 1]?.[0] ?? 0) && a <= L.END && [0, 1, 2].includes(b)), why)
  for (const k of LISTS) { assert.ok(Array.isArray(p[k]) && p[k].every(v => typeof v === 'string'), why); assert.equal(new Set(p[k]).size, p[k].length, why) } for (const k of ['ran', 'skipped']) for (const [a, b] of p[k]) assert.ok(a >= 0 && a <= b && b <= L.END, why)
}
test('no save, however broken or hostile, comes in as it is', () => { for (const [name, text] of Object.entries(SAVES)) { box.set(KEY, text.replaceAll('$WHO', 'Ann')); sound(L.saved('Ann'), name); assert.equal(L.saved('Bob'), null); box.clear(); box.set(KEY + ':Ann', text.replaceAll('$WHO', 'Ann')); sound(L.saved('Ann'), name); L.take('Ann'); L.keep({who: 'Ann', s: 2100}); assert.equal(L.saved('Ann').s, 2100, name); box.clear() } })
test(`neither does any rubbish (seed ${SEED})`, () => {
  const junk = d => [() => R() * 1e4, () => -1, () => null, () => 'x', () => '', () => true, () => [], () => ({}), () => 1e308, () => d ? [junk(d - 1), junk(d - 1)] : 0, () => d ? Array.from({length: 4}, () => junk(d - 1)) : 'y', () => ({length: 5, 0: 'a'})][Math.floor(R() * 12)](), good = {who: 'Ann', s: 2000, pace: 1, moving: 5, seen: ['a'], passed: ['b'], read: ['b'], ran: [[4, 900]], skipped: [], said: ['c'], been: [], book: false}
  for (let i = 0; i < 4000; i++) { const p = {...good}; for (const k in p) if (k !== 'who' && R() < .4) { if (R() < .2) delete p[k]; else p[k] = junk(3) } let text = JSON.stringify(p); if (R() < .3) text = text.slice(0, Math.floor(R() * text.length)); box.set(KEY, text); sound(L.saved('Ann'), text) }
})
test('what is kept comes back the same', () => {
  box.clear(); L.take('Ann'); for (let i = 0; i < 500; i++) { const some = c => [...new Set(Array.from({length: Math.floor(R() * 30)}, () => c + Math.floor(R() * 40)))], spans = () => Array.from({length: Math.floor(R() * 9)}, () => { const a = Math.round(4 + R() * 7000); return [a, a + Math.round(R() * 900)] }), p = {who: 'Ann', s: Math.round(L.START + R() * (L.END - L.START - 1)), pace: Math.floor(R() * 3), legs: [[0, 1], [900 + Math.floor(R() * 900), 2], [2500, 0]], moving: R() * 600, seen: some('t'), passed: some('p'), read: some('p'), ran: spans(), skipped: spans(), said: some('l'), been: some('k'), book: R() < .5, animals: {}}; L.keep(p); assert.deepEqual(L.saved('Ann'), p) } L.done('Ann'); assert.equal(L.saved('Ann'), null); L.take('Ann')
})
test('everybody has a lap of their own, and a guest wipes nobody’s', () => {
  box.clear(); const names = ['Ann', 'Bob', 'Cy', 'Ann B', 'lap-progress', '__proto__'], at = Object.create(null); for (let i = 0; i < 3000; i++) { const who = names[Math.floor(R() * names.length)], r = R(); if (r < .1) { L.keep({who: '', s: 9}); L.done('') } else if (r < .15) { L.take(who); L.done(who); delete at[who] } else if (r < .25) { L.take(who, true); L.keep({who, s: L.START}); at[who] = L.START } else { L.take(who); L.keep({who, s: at[who] = Math.round(100 + R() * 8000)}) } for (const n of names) assert.equal(L.saved(n)?.s, at[n], `${n}, seed ${SEED}, ${i}`) }
})
test('a lap from before everybody had a place of their own still opens, and moves there', () => {
  box.clear(); L.take('Bob'); box.set(KEY, '{"who":"Ann","s":4000}'); assert.equal(L.saved('Ann').s, 4000); L.keep({who: 'Bob', s: 100}); assert.equal(L.saved('Ann').s, 4000); L.take('Ann'); L.keep({who: 'Ann', s: 4100}); assert.equal(L.saved('Ann').s, 4100); assert.equal(box.has(KEY), false); assert.equal(L.saved('Bob').s, 100)
  box.set(KEY, '{"who":"Cy","s":3000}'); L.take('Cy', true); L.keep({who: 'Cy', s: 5}); assert.equal(L.saved('Cy').s, 5); box.set(KEY, '{"who":"Di","s":3000}'); L.take('Di'); L.done('Di'); assert.equal(L.saved('Di'), null)
})
test(`of two tabs the one that is further on wins, unless somebody started again (seed ${SEED})`, async () => {
  const tabs = [await tab(1), await tab(2)]; tabs[0].take('Ann', false); box.clear(); for (const t of tabs) t.take('Ann')
  tabs[0].keep({who: 'Ann', s: 500}); tabs[1].take('Ann'); tabs[1].keep({who: 'Ann', s: 4000}); tabs[0].keep({who: 'Ann', s: 510}); assert.equal(L.saved('Ann').s, 4000, 'the one behind has overwritten the one ahead'); tabs[0].keep({who: 'Ann', s: 4100}); assert.equal(L.saved('Ann').s, 4100)
  tabs[1].take('Ann', true); tabs[1].keep({who: 'Ann', s: 5}); tabs[0].keep({who: 'Ann', s: 4200}); assert.equal(L.saved('Ann').s, 5, 'started again, and the old lap came back'); tabs[1].done('Ann'); tabs[0].keep({who: 'Ann', s: 4300}); assert.equal(L.saved('Ann'), null, 'run to the end, and the old lap came back')
  for (let i = 0; i < 400; i++) { // any order of things
    box.clear(); const S = tabs.map(t => { t.take('Ann'); return {s: 4, last: null} }), log = []; let wrote = null; for (let k = 0; k < 30; k++) {
      const n = +(R() < .5), t = tabs[n], me = S[n], r = R(), was = L.saved('Ann')?.s; let did
      if (r < .1) { t.take('Ann', true); me.s = 4; t.keep({who: 'Ann', s: 4}); did = 'again'; assert.equal(L.saved('Ann').s, 4, log.join()) } else if (r < .15) { const p = L.saved('Ann'); t.take('Ann'); if (p) me.s = p.s; did = 'carries on' } else if (r < .25) { const back = R() < .5; if (back) me.s = Math.max(5, Math.round(me.s * R())); else me.s = Math.min(8000, me.s + 1); t.keep({who: 'Ann', s: me.s}); did = back ? 'back' : 'on' } else { me.s = Math.min(8000, Math.round(me.s + 1 + R() * 900)); t.keep({who: 'Ann', s: me.s}); did = 'on' }
      const now = L.saved('Ann')?.s; log.push(`${n} ${did} ${me.s}: ${now}`); if (did === 'on' && was !== undefined) assert.ok(now >= was || wrote === n, `seed ${SEED}: ${log.join(', ')}`); if (now === me.s && did !== 'carries on') wrote = n
    }
  }
})
test('an old tab that is closed does not undo what a newer one has kept', async () => { box.clear(); const a = await tab(1), b = await tab(2); a.take('Ann'); a.keep({who: 'Ann', s: 500}); b.take('Ann'); b.keep({who: 'Ann', s: 4000}); a.keep({who: 'Ann', s: 500}); assert.equal(L.saved('Ann').s, 4000); b.keep({who: 'Ann', s: 3000}); assert.equal(L.saved('Ann').s, 3000, 'whoever goes back by the map is kept there') })
test('a place for everybody, and nobody twice', () => {
  for (let n = 1; n <= 32; n++) { const people = Array.from({length: n}, (_, i) => ({name: 'p' + i, runs: 100 - i})), plan = L.seats(people, people[Math.floor(R() * n)], people[0], people[n - 1]); assert.equal(new Set(plan.map(q => q.person)).size, plan.length); assert.equal(plan.length, Math.min(n, plan.length)); if (n < 32) assert.equal(plan.length, n) }
})
test('whoever is running, everybody else has their sign where it always is', () => {
  const people = Array.from({length: 31}, (_, i) => ({name: 'p' + i, runs: 100 - i})), where = (me, mate) => new Map(L.seats([...people].sort(() => R() - .5), me, mate, people[2]).map(q => [q.person.name, q.s])), at = new Map(people.map(p => [p.name, {}]))
  for (const me of [null, ...people]) for (const mate of me ? people.slice(0, 5).filter(p => p !== me) : [people[2]]) { const a = where(me, mate); assert.deepEqual([...a].sort(), [...where(me, mate)].sort(), 'the same again'); for (const [n, s] of a) at.get(n)[s] = (at.get(n)[s] ?? 0) + 1 }
  const moves = [...at].filter(([name, places]) => { const n = Object.values(places); return !['p0', 'p1', 'p2', 'p3', 'p4'].includes(name) && Math.max(...n) < n.reduce((a, b) => a + b) * .7 }).map(q => q[0])
  assert.ok(moves.length <= 2, `${moves} move about`) // whoever has the place that you or your friend get for this lap goes to where you usually stand
})
test('metres that are run twice count once', () => {
  assert.equal(L.covered([]), 0); assert.equal(L.covered([[10, 60], [40, 90], [200, 210], [50, 55]]), 90)
  for (let k = 0; k < 200; k++) { const list = Array.from({length: 6}, () => { const a = Math.floor(R() * 300); return [a, a + Math.floor(R() * 90)] }), on = new Set(list.flatMap(([a, b]) => Array.from({length: b - a}, (_, i) => a + i))); assert.equal(L.covered(list), on.size, JSON.stringify(list)) }
})
test('your own time goes on with the metres, whatever pace you change to, and what has been run stays as it was', () => {
  for (let i = 0; i < 300; i++) { let legs = [[0, Math.floor(R() * 3)]], s = L.START, was = L.mine(legs, s); for (let k = 0; k < 60; k++) {
    if (R() < .3) { const next = L.shift(legs, s, Math.floor(R() * 3)); assert.ok(Math.abs(L.mine(next, s) - was) < 1e-9); assert.equal(next[0][0], 0); legs = next }
    s = Math.min(L.END, s + R() * 300); const now = L.mine(legs, s); assert.ok(now >= was); was = now
    const sun = L.sunny(legs, 1373); assert.ok(Math.abs(sun - 1373) < 1e-6) // where the narrator says that the sun is up, it is, at every pace
  } }
  assert.ok(Math.abs(L.mine([[0, 1]], 8000) - L.mine([[0, 1]], 0) - 38) < 1e-9)
})
test('on the way home nobody is put down past their own sign, or past what is said there', () => {
  const people = Array.from({length: 31}, (_, i) => ({name: 'p' + i, runs: 100 - i})), home = L.stops.at(-1); for (const me of people) for (const words of [9, 22, 40]) {
    const teller = people[me === people[2] ? 3 : 2], plan = L.seats(people, me, people.find(p => p !== me && p !== teller), teller), own = plan.find(q => q.person === me), o = L.outline({plan, me, mate: null, lines: [], nearSign: p => p === me ? [Array(words).fill('word').join(' ')] : [], detour: () => [], grass: true})
    for (const pace of D.PACES) { const {beats} = D.plan(o, pace), line = beats.find(b => b.key === 'sign ' + me.name), s = D.door(home, beats, [], 'sign ' + me.name); assert.ok(s < own.s - 20 && s < line.place, `${me.name}, ${pace.name}: put down at ${s}, the sign is at ${own.s} and the line at ${line.place}`) }
  }
})
