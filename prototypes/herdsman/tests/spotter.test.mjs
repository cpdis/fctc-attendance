// What is pointed out to you, on five hundred made-up mornings: only what shows, one thing at a time, early enough to get a finger to it, and not for good once it has gone behind something.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {LEAD, REST, Spotter} from '../src/spotter.js'
import {dice} from '../tools/bots.mjs'

const dt = 1 / 30
function morning(seed, check) {
  const R = dice(seed + 1), v = [0, 1.4, 3.6, 9, 24][seed % 5], S = new Spotter(), met = new Set(), hidden = new Map(), env = {x: 0, y: 1.6, z: 0, way: 0, v, now: 0, known: t => met.has(t.id), plain: t => !hidden.get(t.id), lost: t => env.now - (t.gone ?? 1e9) > .9}
  const all = Array.from({length: 30}, (_, i) => { const p = {x: (R() - .5) * 60, y: 0, z: -R() * 60 * Math.max(v, 2)}; return {id: 'bird-' + i, range: 13 + R() * 50, most: R() < .3 ? 40 : undefined, at: () => p, live: () => true} })
  for (const t of all) if (R() < .4) hidden.set(t.id, true)
  for (let k = 0, was = null, end = -9; k < 1800; k++) {
    env.now += dt; env.z -= v * dt; env.quiet = Math.sin(env.now * .7 + seed) > -.4
    if (R() < .05) { const t = all[Math.floor(R() * all.length)], hide = !hidden.get(t.id); hidden.set(t.id, hide); t.gone = hide ? env.now : undefined }
    const now = S.update(dt, env, all); check({now, was, env, S, hidden, end, all}); if (now && R() < .01) met.add(now.id); if (was && now !== was) end = env.now; was = now
  }
}
test('only what shows is pointed out, and never for long after it is hidden', () => {
  let shown = 0
  for (let seed = 0; seed < 500; seed++) morning(seed, ({now, was, env, hidden}) => {
    if (now && now !== was) { shown++; assert.ok(!hidden.get(now.id), `seed ${seed}: ${now.id} is behind something`) }
    if (now?.gone) assert.ok(env.now - now.gone < 1, `seed ${seed}: ${now.id} has been out of sight for ${(env.now - now.gone).toFixed(1)} s`)
  })
  assert.ok(shown > 1000, `only ${shown} animals in all`)
})
test('time to reach for it, a rest in between, nothing while somebody talks, and never a dot in the distance', () => {
  for (let seed = 0; seed < 500; seed++) morning(seed, ({now, was, env, S, end}) => {
    if (!now || now === was) return; const a = now.at(), d = Math.hypot(a.x - env.x, a.y - env.y, a.z - env.z)
    assert.ok(env.quiet, `seed ${seed}: somebody was talking`); assert.ok(S.left(now, env) >= LEAD, `seed ${seed}: gone in ${S.left(now, env)} s`)
    assert.ok(env.now - end > REST - .1, `seed ${seed}: ${env.now - end} s after the one before`); assert.ok(d <= (now.most ?? now.range * 2.2) + .01, `seed ${seed}: ${d} m off`)
  })
})
