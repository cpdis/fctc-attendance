// The bar while the page loads: src/progress.js. Every sort of start is played through here on a clock of its own: slow and fast connections, slow and fast phones, a page
// that lies in the browser already, a first visit and a second.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Progress, STEPS} from '../src/progress.js'

const PAGE = 11.5e6, GROUND = 5.9e6, random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647
/** One start. `net` in bytes a millisecond, `slow` against a fast laptop, `cached`: 'page' or 'all' lies there already. Gives back what the bar showed and when, and what is kept. */
function start({net, slow, cached = '', kept = null, seed = 7, drop = 1, odd = {}}) {
  const r = random(seed), p = new Progress(kept), seen = []; let t = 120, bar = null
  const look = to => { for (let at = Math.ceil(t / 25) * 25; at < to; at += 25) if (bar !== null) seen.push([at, p.at(at)]) } // between two times the page is told nothing, and the bar goes on by itself
  const on = to => { look(to); t = to }, move = () => { bar = p.go(t) }, speed = cached ? 2e4 : net, still = [...Array(4).keys()].map(() => .75 + r() * .5)
  const from = t; for (let i = 1; i <= 36; i++) { on(t + PAGE / 36 / (speed * still[i % 4] * (i > 18 ? drop : 1))); p.bytes('page', PAGE * i / 36, PAGE, t, from); move() }
  const asked = t, rate = cached === 'all' ? 2e4 : net * drop, come = at => Math.min(GROUND, Math.max(0, at - asked - 60) * rate), tell = () => { const got = come(t); p.bytes('ground', got, GROUND, t, asked) }
  const wait = need => { while (come(t) < need) { on(t + 200); tell(); move() } }
  STEPS.forEach(([name, ms, waits], i) => {
    tell(); p.step(name, t); move(); if (waits === 1) wait(GROUND * Math.min(1, (i - 3) / 8)); const long = ms * slow * (.6 + r() * .9) * (odd[name] ?? 1)
    if (waits === 2) for (let n = 1; n <= 20; n++) { on(t + long / 20); p.part(n / 20); if (n % 4 === 0) move() }
    else for (let left = long; left > 0; left -= 400) { on(t + Math.min(left, 400)); tell(); move() } // what is built stops for breath now and then
  })
  return {seen, end: t, last: p.at(t), kept: p.keep(t)}
}
const NETS = {'3 Mbit': 500, '10 Mbit': 1600, '40 Mbit': 6500, '300 Mbit': 2e4}, PHONES = {'a fast laptop': 1, 'a new phone': 1.6, 'an older phone': 4}
const look = (what, {seen, end, last}, off) => {
  let far = 0, still = 0, since = seen[0]; for (const [i, [t, f]] of seen.entries()) {
    const was = seen[i - 1]; if (was) { assert.ok(f >= was[1] - 1e-9, `${what}: goes back at ${t}`); assert.ok(f - was[1] < .05, `${what}: jumps at ${t}`) }
    if (f - since[1] > .004) since = [t, f]; still = Math.max(still, t - since[0]); far = Math.max(far, Math.abs(f - (t - seen[0][0]) / (end - seen[0][0])))
  }
  const full = 1 - ((seen.find(([, f]) => f >= .985) ?? [end])[0] / end) // the last bit of the time, in which the bar looks full
  return {what, full: +full.toFixed(3), end: Math.round(end), last: +last.toFixed(3), far: +far.toFixed(3), still: Math.round(still), share: +(still / end).toFixed(3)}
}
const all = []
for (const [n, net] of Object.entries(NETS)) for (const [w, slow] of Object.entries(PHONES)) for (const cached of ['', 'page', 'all']) for (const seed of [7, 99, 12345]) {
  const first = start({net, slow, cached, seed}), again = start({net, slow, cached, seed: seed + 1, kept: first.kept}); all.push({again: false, ...look(`${n}, ${w}, ${cached || 'nothing'} kept`, first)}, {again: true, ...look(`${n}, ${w}, ${cached || 'nothing'} kept, second visit`, again)})
}
if (process.env.SHOW) for (const a of all.filter((_, i) => i % 6 < 2)) console.log(Object.values(a).join(" | "))
const worst = (l, key, by = 1) => l.reduce((a, b) => b[key] * by > a[key] * by ? b : a)

test('the bar never goes back and never jumps, whatever the connection and the phone', () => assert.equal(all.length, 216))
test('it never says that it is done before it is, and has hardly a step left when it is', () => { for (const a of all) assert.ok(a.full < .06 && a.last > .85, JSON.stringify(a)) })
test('it never stands still for long', () => { const a = worst(all, 'share'); assert.ok(a.share < .12, JSON.stringify(a)) })
test('half way along it is about half the time', () => { const a = worst(all.filter(a => !a.again), 'far'), b = worst(all.filter(a => a.again), 'far'); assert.ok(a.far < .3, JSON.stringify(a)); assert.ok(b.far < .15, JSON.stringify(b)) })
test('a connection that turns four times slower half way does not stop it', () => { const a = look('drop', start({net: 3000, slow: 1.6, drop: .25})); assert.ok(a.full < .06 && a.last > .85 && a.share < .12, JSON.stringify(a)) })
test('a step that takes far longer than it should slows it down, and does not leave it standing at the end', () => {
  for (const [name, by] of [['warm', 10], ['far', 6], ['sets', 3], ['bunch', 6], ['compile', 10]]) for (const seed of [7, 99, 12345]) { const a = look(name, start({net: 6500, slow: 1.6, seed, odd: {[name]: by}})); assert.ok(a.full < .12 && a.last > .85 && a.share < .15, JSON.stringify(a)) }
})
