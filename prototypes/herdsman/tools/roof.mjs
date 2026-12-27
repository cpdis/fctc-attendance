// How much room there is above the trail, for whoever bounds along it on the moon (src/hop.js): data/roof.json, a metre and then how many tenths of a metre it is up to
// the lowest branch or beam over the way there, wherever that is less than six metres. It asks the page, for only that knows every branch. Build first, then:
//   node tools/roof.mjs
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
import {serve} from './serve.mjs'
const {chromium} = createRequire(import.meta.url)('playwright'), site = await serve(0), browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), p = await browser.newPage(); p.setDefaultTimeout(0)
await p.addInitScript(() => { window.paused = true }); await p.goto(site.url); await p.waitForFunction(() => window.lap)
const roof = await p.evaluate(async () => {
  const {W, stage} = lap.world, B = stage.bunch.branches, n = Math.ceil(W.trail.length), top = new Array(n).fill(60), seen = (x, y, z, r) => { const i = B.spot(x, z); if (i < 0 || Math.abs(B.u) > 1.05 + r) return; const h = y - r - W.floor(x, z), m = Math.min(n - 1, Math.floor(i / 2)); if (h > 1.3 && h * 10 < top[m]) top[m] = Math.floor(h * 10) }
  for (let s = 0; s < n; s += 40) {
    const [x, z] = W.trail.at(s + 20); await lap.world.bring?.(x, z)
    for (const l of stage.forest.limbs(s - 1, s + 41)) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .1)); for (let j = 0; j <= k; j++) { const f = j / k; seen(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3]) } }
  }
  for (const [i, r] of B.posts) for (let q = 0; q < r.length; q += 4) if (Math.abs(r[q]) < 1.05) { const [x, z] = W.trail.at(i / 2), h = r[q + 1] - r[q + 2] - W.floor(x, z), m = Math.min(n - 1, i >> 1); if (h > 1.9 /* a rail or a sill is beside you, not over you */ && h * 10 < top[m]) top[m] = Math.floor(h * 10) }
  return top
})
await browser.close(); site.close(); writeFileSync(new URL('../data/roof.json', import.meta.url), JSON.stringify(roof.flatMap((h, m) => h < 60 ? [m, h] : [])))
const low = m => roof.filter(h => h < m * 10).length; console.log(`${roof.length} m of trail: under ${low(6)} m of it something hangs lower than 6 m, ${low(4)} lower than 4 m, ${low(3)} lower than 3 m, ${low(2.3)} lower than 2.3 m`)
