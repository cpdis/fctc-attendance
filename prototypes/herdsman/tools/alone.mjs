// The 40 second rule for whoever leaves the lap to explore: how long do you go without anything to notice? Something pointed out to you, a sign within 25 m,
// somewhere with a name within 30 m, or a flock close by. Two minutes from each of so many places round the lake. Fails if half of them have a longer gap than 40 s.
//   node build.mjs && node tools/alone.mjs [3.6 m/s] [8 places] [away: straight off the path] [--page=FILE]
import {createRequire} from 'node:module'
import {serve} from './serve.mjs'
const {chromium} = createRequire(import.meta.url)('playwright'), [v = 3.6, many = 8, way = 'path'] = process.argv.slice(2).filter(a => !a.startsWith('--')), site = await serve(0, process.argv.find(a => a.startsWith('--page='))?.slice(7))
const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), context = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true})
await context.addInitScript(() => { window.paused = true }); const p = await context.newPage(); p.on('pageerror', e => { console.log(e.message); process.exitCode = 1 }); await p.goto(site.url); await p.waitForFunction(() => window.lap, null, {timeout: 90000})
const rows = await p.evaluate(async ([v, many, off]) => {
  const nap = ms => new Promise(r => setTimeout(r, ms)), out = [], {world, boards, detours, roam, run} = lap, {W} = world, t = W.trail, dt = .05, near = (q, d) => Math.hypot(q.x - roam.x, q.z - roam.z) < d
  document.querySelector('#roam').click(); await nap(50); while (lap.busy) await nap(20)
  for (let k = 0; k < many; k++) {
    const from = (k + .5) / many * t.length, dir = k % 2 ? 1 : -1; let s = from, way = t.heading(from) + (k % 4 < 2 ? 1.57 : -1.57), gap = 0, worst = 0, at = '', met = 0, last = null; await lap.goTo(...t.at(from)); lap.throttle(v)
    for (let i = 0; i < 2400; i++) {
      if (i % 20 === 0) await W.ground.settle(roam.x, roam.z)
      if (off) { if (roam.v < .8 && i > 40) way += 1.3; run.yaw = way + .5 * Math.sin(i / 90) } else { let [x, z] = t.at(s); for (let q = 0; q < 12 && Math.hypot(x - roam.x, z - roam.z) < 6; q++) { s = (s + dir + t.length) % t.length; [x, z] = t.at(s) } run.yaw = Math.atan2(x - roam.x, roam.z - z) }
      lap.update(dt); for (const part of Object.values(world.stage)) if (typeof part?.update === 'function' && !part.isObject3D) part.update(world.camera, dt)
      const now = run.target ?? run.off, flock = world.stage.creatures.over?.lead.pos; if (now && now !== last) met++; last = now
      if (now || flock && near(flock, 90) || boards.some(g => near(g, 25)) || detours.some(d => { const [x, z] = d.at(d.length); return near({x, z}, 30) })) gap = 0; else if ((gap += dt) > worst) { worst = gap; at = `${Math.round(roam.x)}, ${Math.round(roam.z)}` }
    }
    out.push({from: Math.round(from), worst: Math.round(worst), at, met})
  }
  return out
}, [+v, +many, way === 'away'])
for (const r of rows) console.log(`from ${String(r.from).padStart(4)} m: ${String(r.worst).padStart(3)} s with nothing at most (${r.at}), ${r.met} animals`)
const gaps = rows.map(r => r.worst).sort((a, b) => a - b), half = gaps[gaps.length >> 1]; console.log(`${half <= 40 ? '✓' : '✗'} ${v} m/s, ${way}: usually ${half} s, at worst ${gaps.at(-1)} s`); if (half > 40) process.exitCode = 1
await browser.close(); site.close()
