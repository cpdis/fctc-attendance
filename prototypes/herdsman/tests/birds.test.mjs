import test from 'node:test'
import assert from 'node:assert/strict'
import {BIRDS, HERTZ, even, song} from '../src/birds.js'

/** The loudest .4 seconds as BS.1770 weighs it, worked out the long way round: high-shelf by its frequency response, one step at a time over whole windows. */
function loudest(x) {
  const n = Math.round(HERTZ * .4), N = 1024; let top = -99
  for (let from = 0; from + n <= Math.max(n, x.length); from += n >> 1) {
    let sum = 0, of = 0
    for (let a = from; a + N <= Math.min(from + n, x.length); a += N) { // energy by pitch, in 64 broad bands, with +4 dB from about 1500 Hz up
      for (let b = 0; b < 64; b++) { const w = 6.28318530718 * (b + .5) * 4 / N, hz = (b + .5) * 4 * HERTZ / N; let re = 0, im = 0; for (let i = 0; i < N; i++) { const v = x[a + i] * (.5 - .5 * Math.cos(6.28318530718 * i / N)); re += v * Math.cos(w * i); im += v * Math.sin(w * i) } sum += (re * re + im * im) * 10 ** (.4 / (1 + (1500 / hz) ** 4)) } of++
    }
    if (of) top = Math.max(top, 10 * Math.log10(sum / of))
  }
  return top
}
test('every bird sings as loud as the next, and how far it carries comes on top', () => {
  const all = Object.keys(BIRDS).map(k => { const x = song(k, 3); let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); assert.ok(top <= .9001, `${k} clips`); assert.ok(x.every(Number.isFinite), k); return [k, loudest(x)] }), mid = all.map(a => a[1]).sort((a, b) => a - b)[all.length >> 1]
  for (const [k, v] of all) assert.ok(Math.abs(v - mid) < 5, `${k} is ${(v - mid).toFixed(1)} dB off the others`)
})
test('the same song comes out the same however loud it goes in', () => { const a = song('magpie', 3), b = even(a.map(v => v * .1), .09); for (let i = 0; i < a.length; i += 97) assert.ok(Math.abs(a[i] - b[i]) < 1e-3) })
