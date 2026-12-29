// The hole in the lake and the city at the bottom of it, without a picture: where it finds room, and that whoever swims there stays out of the stone and gets home again.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {still} from '../tools/still.mjs'
import {dice} from '../tools/bots.mjs'

const S = await still(), {W, F: {Walker}, SWIM: {Swimmer, Life, bed}, DEEP: {FLOOR, RIM, Walls, bumps, hole, inside, near, outside, roofs, settle, site}, CITY: {raise, road}} = S.M, walker = new Walker(S.solids)
const shut = (x, z) => S.solids().some(p => p.solid(x, z, 1)), city = (() => { const g = raise(); let r; do r = g.next(); while (!r.done); return r.value })(); site.walls = new Walls(city.solid)
const enter = (s, side, swim) => { const [x, z] = W.trail.at(s), dir = W.trail.heading(s) + side * Math.PI / 2; walker.place(x, z); let push = 0; for (let k = 0; k < 400; k++) { walker.step(.1, 3.6, dir); push = walker.why === 'water' ? push + .1 : 0; if (push > .35) { push = 0; const to = swim.reach(walker.x, walker.z, dir); if (to) { swim.dive(to[0], to[1]); return to[2] } } } return null }
/** The lake as it is once somebody has gone in here. */
const lay = p => { site.on = false; const y = bed(p.x, p.z); settle(p.x, p.z, p.dir); site.road = null; if (site.on) { const [u, v] = inside(p.x, p.z), m = road(u, v, (a, b) => bed(...outside(a, b)) - FLOOR); site.road = new Walls(m.solid) } return y }
const places = []; { const swim = new Swimmer(S.solids); site.on = false; for (let s = 20; s < 8100; s += 60) for (const side of [-1, 1]) { const dir = enter(s, side, swim); if (dir !== null) places.push({s, side, x: swim.x, z: swim.z, dir}) } }
const rooms = places.filter(p => { lay(p); return site.on }), some = n => rooms.filter((_, i) => i % n === 0)

test('there is room for it from most places where you can go in', () => { assert.ok(rooms.length > places.length * .55, `${rooms.length} of ${places.length}`) })

test('where you go in the lake is as it was, and the hole lies wholly in open water', () => {
  for (const p of rooms) { const was = lay(p); assert.equal(bed(p.x, p.z), was, `${p.s}: the bottom has moved under somebody`); assert.ok(near(p.x, p.z) === 0, `${p.s}: in clear water at once`)
    for (let a = 0; a < 6.28; a += .1) for (const r of [10, 30, 40, 49]) { const x = site.x + Math.sin(a) * r, z = site.z + Math.cos(a) * r; assert.ok(W.wet(x, z) < (r > 45 ? -2 : -5), `${p.s}: ${W.wet(x, z)} from the shore`); assert.equal(shut(x, z), false) }
    assert.ok(bed(site.x, site.z) < -18, `${p.s}: ${bed(site.x, site.z)}`) }
})

test('it stays where it is while you are anywhere near', () => { const p = rooms[0]; lay(p); const {x, z, n} = site; for (const [a, b] of [[x, z], [x + 60, z], [p.x, p.z]]) assert.equal(settle(a, b, 1), false); assert.deepEqual([site.x, site.z, site.n], [x, z, n]) })

test('its edge has no step in it, only slopes', () => { lay(rooms[0]); for (let a = 0; a < 6.28; a += .013) for (const r of [49.9, 50.1]) assert.ok(Math.abs(hole(site.x + Math.sin(a) * r, site.z + Math.cos(a) * r, -4.5) + 4.5) < .02, `${a}`) })

test('a swimmer in the city is never in a wall or under the ground, whatever they do', () => {
  let low = 0, met = 0; some(4).forEach((p, i) => {
    lay(p); const R = dice(i + 5), swim = new Swimmer(S.solids); swim.dive(p.x, p.z); let dir = Math.atan2(site.x - p.x, p.z - site.z), tilt = -.3, want = 8; const dt = [1 / 60, 1 / 120, .05][i % 3]
    for (let t = 0; t < 150; t += dt) { if (R() < dt * .5) { const home = Math.hypot(swim.x - site.x, swim.z - site.z) > 30; dir = home ? Math.atan2(site.x - swim.x, swim.z - site.z) + (R() - .5) : dir + (R() - .5) * 4 } if (R() < dt) tilt = (R() - .62) * 2; if (R() < dt * .3) want = R() < .1 ? 0 : 1.4 * 14 ** R()
      const y = swim.y, moved = swim.step(dt, want, dir, tilt), why = `${p.s} after ${t.toFixed(2)} s`; if (!moved && want) met++; low = Math.min(low, swim.y); assert.ok(Number.isFinite(swim.x + swim.y + swim.z), why); assert.ok(swim.y > bed(swim.x, swim.z) + .24, `${why}: in the ground`); assert.ok(swim.y < .25, why); assert.equal(bumps(swim.x, swim.y, swim.z, .3), false, `${why}: in the stone at ${inside(swim.x, swim.z).map(v => v.toFixed(2))}, ${(swim.y - FLOOR).toFixed(2)}`); assert.ok(Math.abs(swim.y - y) < 7 * dt + .001, `${why}: a jump`) }
  }); assert.ok(low < -18, `${low}`)
})

test('from anywhere down there you come up by looking up, and get back to the shore', () => {
  lay(rooms[3]); const R = dice(8), p = rooms[3]; let n = 0
  for (let k = 0; k < 400; k++) { const u = (R() - .5) * 56, v = (R() - .5) * 56, y = R() * 12 + .5, [x, z] = outside(u, v); if (FLOOR + y < bed(x, z) + .5 || bumps(x, FLOOR + y, z)) continue; n++
    const swim = new Swimmer(S.solids); swim.on = true; swim.x = x; swim.z = z; swim.y = FLOOR + y; swim.time = 5; let dir = R() * 6.28, t = 0, last = swim.y, stuck = 0, round = 0
    // Under a roof, whoever gets no higher goes down a little and on for some metres, now this way and now that.
    for (; t < 90 && !swim.up; t += .05) { swim.step(.05, 3.6, dir, round > 0 ? -.25 : 1.0); if ((round -= .05) > 0) { last = swim.y; continue } stuck = swim.y < last + .01 ? stuck + .05 : 0; last = swim.y; if (stuck > .6) { stuck = 0; dir += 1 + R() * 3; round = 2 + R() * 6 } } assert.ok(swim.up, `still down at ${inside(swim.x, swim.z).map(a => a.toFixed(1))}, ${(swim.y - FLOOR).toFixed(1)} from ${u.toFixed(1)}, ${v.toFixed(1)}, ${y.toFixed(1)}`)
    if (n % 9) continue; for (t = 0; t < 200 && Math.hypot(swim.x - p.x, swim.z - p.z) > 4; t += .05) swim.step(.05, 8, Math.atan2(p.x - swim.x, swim.z - p.z), 0); assert.ok(t < 200, `no way back from ${u.toFixed(1)}, ${v.toFixed(1)}`) } assert.ok(n > 150, `${n}`)
})

test('swimming ahead and down from where you go in brings you to the city', () => {
  for (const p of some(3)) { lay(p); const swim = new Swimmer(S.solids); swim.dive(p.x, p.z); let t = 0; for (; t < 120 && swim.y > -12; t += .05) swim.step(.05, 3.6, Math.atan2(site.x - swim.x, swim.z - site.z), Math.hypot(site.x - swim.x, site.z - swim.z) < RIM + 6 ? -.6 : -.1); assert.ok(t < 119, `${p.s}: only ${swim.y.toFixed(1)} deep after two minutes`) }
})

test('whoever lives there goes round the stone, not through it', () => {
  let bad = 0, all = 0; const who = {}; some(9).forEach((p, i) => {
    lay(p); const R = dice(i + 60), life = new Life(dice(i + 3)), swim = new Swimmer(S.solids); swim.dive(p.x, p.z); [swim.x, swim.z] = outside(3, 20); swim.y = FLOOR + 4; let dir = R() * 6.28; life.begin(swim, dir)
    for (let t = 0; t < 150; t += .05) { if (R() < .02) dir = Math.hypot(swim.x - site.x, swim.z - site.z) > 26 ? Math.atan2(site.x - swim.x, swim.z - site.z) : dir + (R() - .5) * 3; swim.step(.05, t % 20 < 14 ? 3.6 : 0, dir, swim.y > -8 ? -.4 : .1); life.step(.05, {x: swim.x, y: swim.y, z: swim.z, h: dir, v: swim.v, up: swim.up})
      for (const a of life.solo) { if (!a.on) continue; assert.ok(a.y >= bed(a.x, a.z) - .001 && a.y < 0, `${a.kind} at ${p.s}: ${a.y} over ${bed(a.x, a.z)}`); all++; if (bumps(a.x, a.y, a.z, .02)) { bad++; who[a.kind] = (who[a.kind] ?? 0) + 1 } } }
  }); assert.ok(bad < all * .004, `${bad} of ${all}: ${JSON.stringify(who)}`)
})
