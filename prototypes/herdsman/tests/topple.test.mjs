// The headstand you can have a go at: how hard it is, that it always ends well, and what is said about it afterwards.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Go, LOST, STAY, Topple, board, said} from '../src/topple.js'

const random = seed => () => { seed = seed * 1664525 + 1013904223 >>> 0; return seed / 4294967296 }, DT = 1 / 60
/** Somebody with a thumb: sees where it leans `late` seconds afterwards, and pushes against it, never quite right. */
const thumb = (late, wild, R) => { const seen = []; let good = 1, wait = 0; return t => { seen.push([t.lean, t.v]); const [l, v] = seen[Math.max(0, seen.length - 1 - Math.round(late / DT))]; if ((wait -= DT) <= 0) { wait = .16; good = 1 + (R() * 2 - 1) * wild } if (Math.abs(l) + Math.abs(v) > .04) t.push(-(1.6 * l + .8 * v) * good * DT * 1.6) } }
const goes = (n, bot, weight) => Array.from({length: n}, (_, i) => { const R = random(i * 77 + 5), t = new Topple(R, weight), b = bot?.(R); while (t.step(DT) && t.time < 600) b?.(t); return t.time }).sort((a, b) => a - b), middle = a => a[a.length >> 1]

test('whoever does nothing falls after a couple of seconds, but never at once', () => { const a = goes(300); assert.ok(a[0] > 1, `one after ${a[0]}`); assert.ok(middle(a) > 1.4 && middle(a) < 3, `${middle(a)}`) })
test('a slow thumb gets some way, a quick one further, and nobody stays for good', () => {
  const slow = goes(120, R => thumb(.34, .7, R)), quick = goes(120, R => thumb(.17, .25, R)); assert.ok(middle(slow) > 8 && middle(slow) < 30, `slow ${middle(slow)}`); assert.ok(middle(quick) > 45 && quick.at(-1) < STAY + 20, `quick ${middle(quick)}, the best ${quick.at(-1)}`)
})
test('on the moon it is easier', () => assert.ok(middle(goes(40, R => thumb(.22, .4, R), .4)) > 1.5 * middle(goes(40, R => thumb(.22, .4, R)))))
test('the picture goes with the finger, wherever that has hold of it', () => {
  for (const [x, y, dx, dy, way] of [[0, 250, 40, 0, -1], [0, -250, 40, 0, 1], [150, 0, 0, 40, 1], [-150, 0, 0, 40, -1]]) { const g = new Go({x: 0, y: 0, z: 0, yaw: 3}, {still: true, R: () => .5}); const was = g.hold.lean; g.turn(x, y, dx, dy, 400); assert.equal(Math.sign(g.hold.lean - was), way, `at ${x}, ${y}`) }
})
for (const still of [false, true]) test(still ? 'with less motion nothing moves until you stand again' : 'over, up, down and on your feet again, without a jump', () => {
  for (let i = 0; i < 40; i++) {
    const R = random(i + 3), g = new Go({x: 5, y: 2, z: 7, yaw: 3}, {still, R}), b = thumb(.3, .5, R), news = []; let was = {...g.eye}, n = 0
    while (!g.done && n++ < 60 * 600) {
      const up = g.up, q = g.step(DT, 0), e = g.eye; if (q) news.push(q); if (g.up) b(g.hold)
      // Yaw, pitch and roll can say the same thing in two ways, so it is where you look and what is up that may not jump.
      const look = ({yaw, pitch, roll}) => { const [a, p, r] = [yaw, pitch, roll], f = [Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p)], s = [Math.cos(a), 0, Math.sin(a)], u = [-Math.sin(a) * Math.sin(p), Math.cos(p), Math.cos(a) * Math.sin(p)]; return [...f, ...u.map((v, k) => v * Math.cos(r) - s[k] * Math.sin(r))] }
      const A = look(was), B = look(e), far = Math.max(...A.map((v, k) => Math.abs(v - B[k])), Math.abs(e.y - was.y)); if (still ? up && g.up : true) assert.ok(far < (still ? 1e-9 : .16), `${g.phase} jumps by ${far.toFixed(3)}`); was = {...e}
    }
    assert.ok(g.done); assert.deepEqual(news, still ? ['stand'] : ['up', 'lost', 'down', 'stand']); assert.equal(g.eye.roll, 0); assert.ok(Math.abs(g.eye.y - 3.64) < 1e-9); assert.ok(still || Math.abs(g.hold.lean) >= LOST)
  }
})
test('whoever has had enough comes down', () => { for (const n of [10, 70, 100, 200]) { const g = new Go({x: 0, y: 0, z: 0, yaw: 0}, {R: random(4)}); for (let i = 0; i < n; i++) g.step(DT, 0); g.quit(); for (let i = 0; i < 200; i++) g.step(DT, 0); assert.ok(g.done, `after ${n}`) } })
test('the times are said as people say them, the shortest first', () => {
  assert.equal(said(2.9), '2 s'); assert.equal(said(120), '2 min'); assert.equal(said(105.2), '1 min 45 s'); assert.equal(said(191), '3 min 11 s')
  assert.equal(board(14.4, [['Kim', 2], ['Lou', 120]]), 'Kim 2 s. You 14 s. Lou 2 min.'); assert.equal(board(14.4, [['', 2], ['Lou', 120]]), 'You 14 s, usually 2 s. Lou 2 min.'); assert.equal(board(1.2, [['Kim', 2]]), 'You 1 s. Kim 2 s.')
})
