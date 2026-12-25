// Runs the lap in moon gravity, frame by frame, and says how it goes: how long the bounds are, whether a head gets into the branches, whether the view ever jumps, and
// what happens on the dirt mound when you go where you like. Build first, then:
//   node tools/moon.mjs [--from=0 --to=8100] [--mound] [--switch] [--page=FILE]
import {createRequire} from 'node:module'
import {serve} from './serve.mjs'
const opt = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true])), {chromium} = createRequire(import.meta.url)('playwright'), t0 = Date.now(), faults = []
const site = await serve(0, opt.page), browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), p = await browser.newPage({viewport: {width: 390, height: 844}}); p.setDefaultTimeout(300000)
p.on('pageerror', e => faults.push('page: ' + e.message)); p.on('console', m => { if (m.type() === 'error') faults.push('console: ' + m.text().slice(0, 200)) })
await p.addInitScript(() => { window.paused = true; localStorage.setItem('lap-space', '1'); window.nap = ms => new Promise(r => setTimeout(r, ms)); window.idle = async () => { while (lap.busy) await nap(10) } }); await p.goto(site.url); await p.waitForFunction(() => window.lap)
await p.locator('#names button').nth(3).click(); await p.click('#start'); await p.evaluate(async () => { await nap(300); await idle(); for (let k = 0; k < 60; k++) lap.update(1 / 60) })
const r = await p.evaluate(async ([from, to, mound, flip]) => {
  let on = false
  const {run, body, world} = lap, {W} = world, dt = 1 / 60, out = {bounds: 0, seconds: 0, top: 0, deep: 0, head: 0, worst: null, jump: 0, at: 0, falls: [], others: 0, longest: 0}, c = world.camera.position; let was = null, vy = 0, n = body.hop.n, up = 0
  const look = () => {
    const h = c.y - W.floor(c.x, c.z) - 1.64, v = was === null ? 0 : (c.y - was) / dt; if (was !== null && !lap.busy && Math.abs(v - vy) > out.jump) { out.jump = Math.abs(v - vy); out.at = Math.round(run.s) } vy = v; was = c.y; out.seconds += dt; out.top = Math.max(out.top, h); out.deep = Math.min(out.deep, h)
    if (body.hop.air) up += dt; else { if (up) out.longest = Math.max(out.longest, up); up = 0 } if (body.hop.n !== n) { out.bounds++; n = body.hop.n } return h
  }
  if (mound) {
    const top = [-1380, 395]; await lap.goTo(...top); await nap(300); await idle(); for (let k = 0; k < 120; k++) lap.update(dt); const {roam} = lap; for (const yaw of [0, 1.57, 3.14, 4.71]) { roam.place(...top); run.yaw = yaw; body.hop.rest(); was = null; vy = 0; lap.throttle(4); const y0 = W.floor(...top); for (let k = 0; k < 900; k++) { lap.update(dt); look() } out.falls.push([+(y0 - W.floor(roam.x, roam.z)).toFixed(1), +out.longest.toFixed(1), +out.top.toFixed(1)]); out.longest = out.top = 0 }
    return out
  }
  if (from > 5) await lap.travel(from); await idle(); if (!run.go) document.querySelector('#watch').click(); let k = 0
  while (run.s < to && run.mode === 'run' && k++ < 60000) {
    if (lap.busy) { await nap(10); continue } lap.update(dt); world.stage.bunch.update(world.camera, dt); if (lap.radio.asked) document.querySelector('#replies button').click(); const h = look(); if (flip && k % (on ? 137 : 409) === 0) lap.spaceman(!(on = !on)); if (k % 60 === 0) await W.ground.settle(c.x, c.z)
    const room = lap.above(run.s); if (h > room + .12) { out.head++; if (!out.worst || h - room > out.worst[1]) out.worst = [Math.round(run.s), +(h - room).toFixed(2)] }
    for (const r of world.stage.bunch.list) if (r.mesh.visible) out.others = Math.max(out.others, r.hop.h)
  }
  return out
}, [+(opt.from ?? 0), +(opt.to ?? 8090), !!opt.mound, !!opt.switch])
await browser.close(); site.close(); const f = n => n.toFixed(2)
if (opt.mound) console.log('off the mound, four ways [metres down, longest flight in s, highest]:', JSON.stringify(r.falls)); else {
  console.log(`${r.bounds} bounds in ${Math.round(r.seconds)} s, ${f(r.top)} m up at most (the others ${f(r.others)}), ${f(-r.deep)} m into the knees, longest ${f(r.longest)} s; head among the branches in ${r.head} frames${r.worst ? `, worst ${r.worst[1]} m at ${r.worst[0]} m` : ''}`)
  if (r.head) faults.push('a head in the branches'); if (r.bounds < r.seconds / (opt.switch ? 12 : 4)) faults.push('hardly any bounds')
}
console.log(`the view changes its speed up or down by ${f(r.jump)} m/s from one frame to the next at most (at ${r.at} m)`); if (r.jump > 1.2) faults.push('the view jumps'); for (const f of faults) console.log('   ' + f); console.log(faults.length ? '✗' : '✓', `on the moon (${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(faults.length ? 1 : 0)
