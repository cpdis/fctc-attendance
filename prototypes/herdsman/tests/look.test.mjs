import test from 'node:test'
import assert from 'node:assert/strict'
import {Look, PACE, drift} from '../src/look.js'

/** Drags `dots` across in `secs`, lifts, and gives how far it had turned then, in the end, and the fastest it went. */
function drag(hz, secs, dots, {calm = false, rest = 0} = {}) {
  const l = new Look(), k = Look.dot(68, 874), dt = 1 / hz; let yaw = 0, top = 0, at = 0; l.hold()
  const n = Math.round(secs * hz); for (let i = 0; i < n + rest * hz; i++) { if (i < n) l.pull(dots * k / n, 0); const a = l.step(dt)[0]; yaw += a; top = Math.max(top, a / dt) }
  at = yaw; const last = l.step(0)[0]; assert.equal(last, 0); l.let(calm); let was = Infinity
  for (let t = 0; t < 3; t += dt) { const a = l.step(dt)[0] / dt; assert.ok(a <= was + 1e-9, 'it speeds up after the finger has gone'); was = a; yaw += a * dt }
  return {at, yaw, top}
}
test('the picture goes by twice as fast as the finger, on any screen', () => {
  for (const [fov, high] of [[68, 874], [62, 700], [56, 402], [56, 1100]]) assert.ok(Math.abs(Look.dot(fov, high) * high / 2 / Math.tan(fov * Math.PI / 360) - PACE) < 1e-9)
  assert.ok(402 * Look.dot(68, 874) * 57.3 < 80, 'one sweep across a phone turns you further than what you could see from the corner of your eye')
})
test('a slow drag ends where the finger ends, at any number of pictures a second', () => {
  const want = 200 * Look.dot(68, 874), [a, b, c] = [30, 60, 120].map(hz => drag(hz, 1, 200, {rest: .5}).yaw); for (const v of [a, b, c]) assert.ok(Math.abs(v - want) < .002, `${v} for ${want}`)
})
test('a flick runs out softly and never spins you round', () => {
  const f = drag(60, .12, 240), k = Look.dot(68, 874); assert.ok(f.yaw > 240 * k * 1.15, 'a flick does not carry on'); assert.ok(f.yaw < 240 * k + .85, `a flick goes on for ${f.yaw}`); const w = drag(60, .05, 390); assert.ok(w.yaw - w.at <= .81)
  for (const hz of [30, 120]) assert.ok(Math.abs(drag(hz, .12, 240).yaw - f.yaw) < .09)
})
test('with less motion asked for nothing carries on', () => { const f = drag(60, .12, 240, {calm: true}); assert.ok(Math.abs(f.yaw - 240 * Look.dot(68, 874)) < .001) })
test('a finger that comes down stops it at once', () => { const l = new Look(); l.hold(); for (let i = 0; i < 6; i++) { l.pull(.05, 0); l.step(1 / 60) } l.let(false); l.step(1 / 60); l.hold(); assert.deepEqual(l.step(1 / 60), [0, 0]) })
test('turning by itself starts and ends gently, at any number of pictures a second, and does not overshoot', () => {
  const ends = []; for (const hz of [30, 60, 120]) { let x = 0, v = 0, was = 0, jolt = 0; for (let t = 0; t < 1; t += 1 / hz) { let a; [a, v] = drift(1 - x, v, 1.3, 1 / hz); x += a; jolt = Math.max(jolt, Math.abs(v - was) * hz); was = v; assert.ok(x <= 1.0001) } ends.push(x); assert.ok(jolt < 9, `a jolt of ${jolt}`) }
  assert.ok(Math.max(...ends) - Math.min(...ends) < .02); assert.ok(ends[1] > .6)
})
