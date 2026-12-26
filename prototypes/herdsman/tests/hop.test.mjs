// Moon gravity, for five hundred made-up runs: over level ground, up and down, at any speed, with branches overhead or without.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Hop, MOON} from '../src/hop.js'
import {dice} from '../tools/bots.mjs'

/** Runs for a minute at steps of `dt`. `see` gets the hop, the ground, and where it was a step before. */
function run(seed, see) {
  const R = dice(seed + 1), H = new Hop(.86 + R() * .3), dt = [1 / 120, 1 / 60, 1 / 30][seed % 3], v = .8 + R() * 24, steep = seed % 4 ? 0 : .12 + R() * .3, low = seed % 5 === 1 ? .1 + R() * .6 : 9, ground = s => steep * 20 * Math.sin(s / 40), room = () => low
  let s = 0, was = null; for (let k = 0; k < 60 / dt; k++) { s += v * dt; const y = ground(s), fell = H.step(dt, v, y, room); see({H, y, was, fell, dt, v, low, steep}); was = {y: H.y, vy: H.vy, air: H.air, h: H.h} } return H
}
test('in the air you fall as things do on the moon, and nothing else moves you', () => { for (let i = 0; i < 500; i++) run(i, ({H, was, dt}) => { if (was?.air && H.air && was.h < 9) { const g = (was.vy - H.vy) / dt; assert.ok(Math.abs(g - MOON) < 1e-6 || Math.abs(g - MOON * 3) < 1e-6, `${i}: ${g} m/s²`); assert.ok(Math.abs(H.y - was.y - (was.vy + H.vy) / 2 * dt) < 1e-9, `${i}: the way does not fit the speed`) } }) })
test('you come down again, one foot after the other, and are never under the ground but for your knees', () => { for (let i = 0; i < 500; i++) { let last = 0, t = 0; const H = run(i, ({H, fell, dt}) => { t += dt; if (fell) last = t; assert.ok(t - last < 9, `${i}: ${(t - last).toFixed(1)} s without a foot on the ground`); assert.ok(H.h > -.62, `${i}: ${H.h.toFixed(2)} m deep`) }); assert.ok(H.n >= 6, `${i}: ${H.n} bounds in a minute`) } })
test('on level ground no bound goes higher than there is room', () => { for (let i = 0; i < 500; i++) run(i, ({H, low, steep}) => { if (!steep) assert.ok(H.h <= Math.min(low, 3) + .02, `${i}: ${H.h.toFixed(2)} m up under ${low.toFixed(2)} m`) }) })
test('neither a push nor a landing is a jolt', () => { for (let i = 0; i < 500; i++) run(i, ({H, was, dt, steep}) => { if (was && !steep) assert.ok(Math.abs(H.y - was.y) / dt < 3.2, `${i}: ${((H.y - was.y) / dt).toFixed(1)} m/s up or down`) }) })
test('standing still you stay where you are, and setting off is a push', () => { const H = new Hop(); for (let k = 0; k < 300; k++) { H.step(1 / 60, 0, 2, () => 9); assert.equal(H.h, 0) } let deep = 0; for (let k = 0; k < 60; k++) { H.step(1 / 60, 3, 2, () => 9); deep = Math.min(deep, H.h) } assert.ok(deep < -.02 && H.air) })
test('an edge or a bank is no jolt either', () => {
  for (const v of [2, 4, 6]) for (const steep of [-1.6, -1.2, -.8, .4, .8]) for (let at = 6; at < 14; at += .7) {
    const H = new Hop(), dt = 1 / 60; let s = 0, was = null, vy = 0; for (let k = 0; k < 900; k++) { s += v * dt; H.step(dt, v, steep * Math.min(Math.max(s - at, 0), 6), () => 9); const w = was === null ? 0 : (H.y - was) / dt; if (k > 1) assert.ok(Math.abs(w - vy) < 1.4, `${v} m/s, ${steep}, edge at ${at.toFixed(1)}: ${(w - vy).toFixed(2)} m/s in one frame at ${s.toFixed(1)} m`); vy = w; was = H.y }
  }
})
