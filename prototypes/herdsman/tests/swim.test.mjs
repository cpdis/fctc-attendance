// What must always be so for whoever goes into the lake, and for everybody who lives there, without a picture: src/swim.js on the real lake.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {still} from '../tools/still.mjs'
import {dice} from '../tools/bots.mjs'

const S = await still(), {W, F: {Walker}, SWIM: {Swimmer, Life, bed, strokes}} = S.M, walker = new Walker(S.solids), BEARINGS = [0, .4, -.4, .8, -.8]
/** Somebody on the trail at s who turns to one side and keeps going: where they go in, if they do. */
function enter(s, side, swim) {
  const [x, z] = W.trail.at(s), dir = W.trail.heading(s) + side * Math.PI / 2; walker.place(x, z); let push = 0
  for (let k = 0; k < 400; k++) { walker.step(.1, 3.6, dir); push = walker.why === 'water' ? push + .1 : 0; if (push > .35) { push = 0; const to = swim.reach(walker.x, walker.z, dir); if (to) { swim.dive(to[0], to[1]); return to[2] } } } return null
}
const inside = (swim, why) => {
  const {x, y, z} = swim, b = bed(x, z); assert.ok(Number.isFinite(x + y + z), why); assert.ok(b < -1.19, `${why}: too shallow to swim, ${b}`); assert.ok(y > b + .24, `${why}: ${y} on a bottom at ${b}`); assert.ok(y < .25, `${why}: ${y} up in the air`); assert.equal(swim.push(x, z), false, `${why}: in a wall`)
}
const places = []; { const swim = new Swimmer(S.solids); for (let s = 20; s < 8100; s += 60) for (const side of [-1, 1]) { const dir = enter(s, side, swim); if (dir !== null) places.push({s, side, x: swim.x, z: swim.z, dir}) } }

test('there are many places round the lake to go in', () => { assert.ok(places.length > 40, `${places.length} places`) })

test('a swimmer stays in the water, off the bottom and out of walls, whatever they do', () => {
  places.forEach((p, i) => {
    const R = dice(i + 5), swim = new Swimmer(S.solids); swim.dive(p.x, p.z); let dir = p.dir, tilt = -.2, want = 3.6; const dt = [1 / 120, 1 / 60, .05][i % 3]
    for (let t = 0; t < 40; t += dt) { if (R() < dt * .8) dir += (R() - .5) * 4; if (R() < dt) tilt = (R() - .5) * 2.4; if (R() < dt * .5) want = R() < .25 ? 0 : 1.4 * 14 ** R(); const {x, y, z} = swim; swim.step(dt, want, dir, tilt); inside(swim, `${p.s} after ${t.toFixed(2)} s`)
      assert.ok(Math.hypot(swim.x - x, swim.z - z) <= strokes(20) * dt * 1.001, `${p.s}: a jump over the ground`); assert.ok(Math.abs(swim.y - y) < 7 * dt + .001, `${p.s}: a jump of ${swim.y - y} up or down`) }
  })
})

test('nobody has to stay in: whoever makes for the shore gets out', () => {
  places.forEach((p, i) => {
    const swim = new Swimmer(S.solids), R = dice(i + 77); swim.dive(p.x, p.z); for (let t = 0; t < 25; t += .05) { if (R() < .02) p.dir += (R() - .5) * 2; swim.step(.05, 8, p.dir, 0) }
    // The nearest shore, as somebody sees it who looks round.
    let out = null; for (let r = 1; r < 90 && !out; r += 1) for (let a = 0; a < 6.28; a += .2) { const x = swim.x + Math.sin(a) * r, z = swim.z - Math.cos(a) * r; if (bed(x, z) > 0 && !walker.push(x, z) && !out) out = [x, z] } if (!out) return
    let t = 0, off = 0; for (; t < 120 && !(swim.shore > .5 && (() => { const [x, z] = walker.spot(swim.x, swim.z); if (Math.hypot(x - swim.x, z - swim.z) <= 9) return true; swim.shore = 0; off = BEARINGS[Math.floor(R() * 5)] * 2 })()); t += .05) { swim.step(.05, 3.6, Math.atan2(out[0] - swim.x, swim.z - out[1]) + off, 0); off *= .995 }
    assert.ok(t < 120, `${p.s}: still in the lake at ${swim.x.toFixed(1)}, ${swim.z.toFixed(1)}, on the way to ${out.map(v => v.toFixed(1))}`)
  })
})

test('you come up by looking up, and go down by looking down', () => {
  const p = places[places.length >> 1], swim = new Swimmer(S.solids); swim.dive(p.x, p.z); for (let t = 0; t < 14; t += .05) swim.step(.05, 3.6, p.dir, .7); assert.ok(swim.up && swim.y > .1, `${swim.y}`); for (let t = 0; t < 3; t += .05) swim.step(.05, 3.6, p.dir + t, 0); assert.ok(swim.up); for (let t = 0; t < 2; t += .05) swim.step(.05, 3.6, p.dir, -.6); assert.ok(!swim.up && swim.y < -.5, `${swim.y}`)
})

test('everybody who lives there keeps to the water, and the shark comes by but never through you', () => {
  let rushes = 0, minutes = 0, nearest = 9; const met = new Set()
  places.filter((_, i) => i % 3 === 0).forEach((p, i) => {
    const R = dice(i + 900), life = new Life(dice(i + 31)), swim = new Swimmer(S.solids); swim.dive(p.x, p.z); let dir = p.dir, tilt = 0; life.begin(swim, dir)
    for (let t = 0; t < 100; t += .05) {
      if (R() < .03) { dir += (R() - .5) * 2; tilt = (R() - .5) * .8 } swim.step(.05, t % 30 < 20 ? 3.6 : 0, dir, tilt); if (life.step(.05, {x: swim.x, y: swim.y, z: swim.z, h: dir, v: swim.v, up: swim.up}) === 'rush') rushes++
      for (const a of life.solo) { if (!a.on) continue; const b = bed(a.x, a.z), why = `${a.kind} at ${p.s} after ${t.toFixed(1)} s`; assert.ok(Number.isFinite(a.x + a.y + a.z + a.h + a.p + a.r + a.beat + a.gape), why); assert.ok(a.y < 0, `${why}: ${a.y} in the air`); assert.ok(a.y >= Math.min(b, -.4) - .001, `${why}: ${a.y} under a bottom at ${b}`); const d = Math.hypot(a.x - swim.x, a.y - swim.y, a.z - swim.z); if (d < 3) met.add(a.kind); if (a.kind === 'shark') nearest = Math.min(nearest, a.off(swim)[0]) }
      for (const s of life.shoals) if (!s.off) for (const f of s.list) if (!f.fresh) { assert.ok(Number.isFinite(f.x + f.y + f.z + f.h + f.p + f.beat), s.kind); assert.ok(f.y <= -.099, `${s.kind} at ${f.y}`) }
    } minutes += 100 / 60
  })
  assert.ok(rushes / minutes > .3 && rushes / minutes < 3, `${rushes} times in ${minutes.toFixed(0)} minutes`); assert.ok(nearest > .75, `${nearest} m`); for (const k of ['crocodile', 'shark', 'cobbler']) assert.ok(met.has(k), `nobody met the ${k}`)
})
