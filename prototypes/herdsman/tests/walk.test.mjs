// What must always be so for somebody on foot. Every failure the swarm ever found is done again from tests/replays, and fresh bots try to find new ones: another
// seed each time (SEED=5 npm test does one again). The whole takes well under 40 seconds.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, readFileSync, readdirSync} from 'node:fs'
import {at, still} from '../tools/still.mjs'
import {Judge, NAMES, Watch, again, dice, haunts, play, wayOut} from '../tools/bots.mjs'

const S = await still(), judge = new Judge(S), H = haunts(S, judge), {W, F, L} = S.M, SEED = +(process.env.SEED ?? Date.now() % 1e8), R = dice(SEED), walker = () => new F.Walker(S.solids), say = bad => bad.map(b => b.what ? `${b.what}: ${b.kind} ${b.seed}, step ${b.k}, at ${b.x}, ${b.z}: ${b.how}` : b.join(': ')).join('\n')
const around = () => [W.X0 + R() * W.COLS * 64, W.Z0 + R() * W.ROWS * 64], pick = l => l[Math.floor(R() * l.length)]

test('every failure ever found stays mended', () => {
  const dir = at('tests/replays'); if (!existsSync(dir)) return; for (const f of readdirSync(dir)) { const bad = again(S, judge, JSON.parse(readFileSync(at('tests/replays', f), 'utf8'))); assert.equal(say(bad), '', f) }
})
test(`fresh bots of every kind (seed ${SEED})`, () => {
  const bad = [], each = Math.max(1, Math.round(320 / NAMES.length)); for (const kind of NAMES) for (let i = 0; i < each; i++) bad.push(...play(S, H, judge, SEED + i * NAMES.length + NAMES.indexOf(kind), {kind, seconds: 14}).fails); assert.equal(say(bad), '')
})
test('the same seed gives the same run', () => { for (let i = 0; i < 12; i++) { const a = play(S, H, judge, SEED + i, {seconds: 6}), b = play(S, H, judge, SEED + i, {seconds: 6}); assert.equal(a.sum, b.sum); assert.equal(a.gone, b.gone) } })
test('wherever you are put, you can stand and get away: also off the map, in the lake, in a house, nowhere', () => {
  const w = walker(), watch = new Watch(judge, w); w.place(...W.trail.at(300)); for (const p of [[NaN, 0], [0, NaN], [Infinity, -Infinity], [1e9, -1e9], [-1e300, 1e300], ...Array.from({length: 150}, around), ...Array.from({length: 60}, () => pick([H.cars, H.corners, H.lake, H.decks, H.pairs, H.reeds][Math.floor(R() * 6)]))]) { assert.equal(say(watch.place(...p)), '', p.join()); assert.ok(F.room(w.x, w.z) >= 220, `${p}: too near the edge of the map`); assert.ok(wayOut(S, watch.state()), `${p}: no way out from ${w.x}, ${w.z}`) }
})
test('the grass where two of them go upside down is clear, and so is their way there', () => {
  const {EDGE, PLACES, back, over} = S.M.UP, hits = (p, r) => S.solids().some(q => q.solid(...p, r)), at = (s, o) => { const h = W.trail.heading(s), [x, z] = W.trail.at(s); return [x + Math.cos(h) * o, z + Math.sin(h) * o] }
  for (const spot of PLACES) { const {how, at: end, out} = spot; for (let s = 7800; s < end; s += .25) assert.ok(!hits(at(s, over(s, EDGE, out, end)), .25), `${how}, on the way at ${s}`); for (let s = end; s < end + 14; s += .1) assert.ok(!hits(at(s, back(s, EDGE, spot)), .25), `${how}, on the way home at ${s}`); for (let a = 0; a < 6.3; a += .4) for (const r of [.4, .8, 1.1]) { const [x, z] = at(end, out), p = [x + Math.cos(a) * r, z + Math.sin(a) * r]; assert.ok(!hits(p, .1), `${how}, beside the place`); } }
  const [a, b] = PLACES.map(p => at(p.at, p.out)); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 2.4, 'in each other’s way')
})
test('the wood posts by the car park stand in one row, and there is room between them right where the trail goes through', () => {
  const h = W.trail.heading(7912.1), [x, z] = W.trail.at(7912.1), hits = o => [-.4, -.2, 0, .2, .4].some(d => S.solids().some(q => q.solid(x + Math.cos(h) * o + Math.sin(h) * d, z + Math.sin(h) * o - Math.cos(h) * d, .1)))
  for (let o = -.7; o <= .3; o += .1) assert.ok(!hits(o), `a post in the way ${o} m right of the middle`); assert.ok([.4, .5, .6, .7].some(hits) && [-.9, -1, -1.1, -1.2].some(hits), 'the row has a hole in it')
})
test('a post between the way out and the way home is seen from both', () => {
  const {Branches, THREE} = S.M, ways = new Branches(() => []), y = W.height(-850, -615.5) + .4; ways.learn(new THREE.Mesh(new THREE.BoxGeometry(.18, .8, .18).translate(-850, y, -615.5)))
  const seen = [...ways.posts.keys()].map(i => i / 2); assert.ok(seen.some(s => s < 400), 'not on the way out'); assert.ok(seen.some(s => s > 7800), 'not on the way home')
})
test('the lap and its detours are clear from end to end', () => {
  const w = walker(); for (let s = L.START; s <= L.END; s += 1) { const [x, z] = W.trail.at(s); assert.ok(!F.deep(x, z), `in the water at ${s}`); const [a, b] = w.spot(x, z); assert.ok(Math.hypot(a - x, b - z) <= 1, `the nearest place to ${s} m is ${Math.hypot(a - x, b - z).toFixed(2)} m off`) }
  for (const d of L.detours) for (let s = 0; s <= d.length; s++) { const [x, z] = d.at(s), [a, b] = w.spot(x, z); assert.ok(Math.hypot(a - x, b - z) <= 1.2, `the nearest place to ${s} m of the ${d.kind} is ${Math.hypot(a - x, b - z).toFixed(2)} m off`) }
})
test('a stride can be taken back', () => {
  const w = walker(); let n = 0; for (let i = 0; i < 60; i++) { w.place(...pick(pick([H.fences, H.pairs, H.decks, H.corners, H.shore]))); let h = R() * 6.28; for (let k = 0; k < 60; k++) { const {x, z} = w, d = .02 + R() * .27; w.edge = F.room(x, z); w.stride(d, h += (R() - .5)); const l = Math.hypot(w.x - x, w.z - z); if (l < 1e-6) continue; const to = [w.x, w.z], back = Math.atan2(x - w.x, w.z - z); w.stride(l, back); assert.ok(Math.hypot(w.x - x, w.z - z) < 1e-6 + (l > .08 ? .004 : 0), `from ${x}, ${z} to ${to} and not back`); [w.x, w.z] = to; n++ } } assert.ok(n > 900)
})
test('as fast at 20 frames a second as at 144, and a phone that hangs carries nobody off', () => {
  for (const v of [1.8, 3.6, 7, 16]) { const far = [20, 30, 60, 90, 120, 144].map(f => { const w = walker(); w.place(...W.trail.at(6900)); w.gone = 0; for (let k = 0; k < 4 * f; k++) w.step(1 / f, v, W.trail.heading(6900)); return w.gone }); assert.ok(Math.max(...far) - Math.min(...far) < .06 * Math.max(...far) + .1, `${v} m/s: ${far.map(f => f.toFixed(1))}`) }
  const w = walker(); w.place(...W.trail.at(6900)); for (let k = 0; k < 90; k++) w.step(1 / 60, 7, W.trail.heading(6900)); const {gone} = w; w.step(3, 7, W.trail.heading(6900)); assert.ok(w.gone - gone < 7 * .26)
})
test('standing still stays still', () => { const w = walker(); for (let i = 0; i < 80; i++) { w.place(...pick(pick([H.pairs, H.decks, H.corners, H.shore, H.cars]))); const {x, z, y} = w; for (let k = 0; k < 40; k++) w.step(R() * .1, 0, R() * 6.28); assert.deepEqual([w.x, w.z], [x, z]); assert.ok(Math.abs(w.y - y) < 1e-6) } })
