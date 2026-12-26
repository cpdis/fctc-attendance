// Takes the first picture of the lake, which the page shows while the lake is being built: node tools/title.mjs [desk] [phone] [side]
// Run it after `node build.mjs` whenever the warehouse, the light or those who wait in it have changed, and then build again.
import {writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {serve} from './serve.mjs'
const {chromium} = createRequire(import.meta.url)('playwright')
const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), s = await serve(0)
// Both are wider than most windows, because a window shows the middle of them at its full height.
await Promise.all([['desk', 2200, 1080, .62], ['phone', 780, 1280, .60], ['side', 1200, 500, .60]].filter(([name]) => process.argv.length < 3 || process.argv.includes(name)).map(async ([name, width, height, q]) => {
  const p = await (await b.newContext({viewport: {width, height}})).newPage(); await p.addInitScript(() => { window.paused = true }); await p.goto(s.url); await p.waitForFunction(() => window.lap, null, {timeout: 120000})
  const url = await p.evaluate(q => { for (let i = 0; i < 6; i++) lap.world.render(0); return document.getElementById('view').toDataURL('image/webp', q) }, q), file = new URL(`../private/still-${name}.webp`, import.meta.url), bytes = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(file, bytes); console.log(name, width + 'x' + height, Math.round(bytes.length / 1000) + ' KB')
}))
await b.close(); s.close()
