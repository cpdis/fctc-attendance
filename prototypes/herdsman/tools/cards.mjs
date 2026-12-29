// The picture that a chat shows beside the link to somebody's sign: node tools/cards.mjs, after a build. One for each runner goes to private/cards/, where tools/site.mjs finds them.
// Run it again after each new sheet, for the numbers on the boards. Three browsers share the work.
import {mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {serve} from './serve.mjs'
const {chromium} = createRequire(import.meta.url)('playwright'), N = 3, only = process.argv[2]?.split(','), to = new URL('../private/cards/', import.meta.url)
const s = await serve(0), b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}); if (!only) rmSync(to, {recursive: true, force: true}); mkdirSync(to, {recursive: true})
const list = (await Promise.all(Array.from({length: N}, async (_, k) => {
  const p = await (await b.newContext({viewport: {width: 600, height: 315}})).newPage(), out = []; p.setDefaultTimeout(600000); await p.addInitScript(() => { window.paused = true }); await p.goto(s.url); await p.waitForFunction(() => window.lap)
  const n = await p.evaluate(async () => { window.idle = async () => { while (lap.busy) await new Promise(r => setTimeout(r, 20)) }; await lap.begin(null); await idle(); return lap.boards.length })
  for (let i = Math.round(n * k / N); i < Math.round(n * (k + 1) / N); i++) {
    const c = await p.evaluate(async ({i, only}) => { const g = lap.boards[i], q = g.person, id = lap.slug(q.call); if (only && !only.includes(id)) return null; await lap.travel(g.s - 7); await idle(); lap.update(.03); return {id, name: q.call, runs: q.runs, km: q.km, url: lap.portrait(g, 1000, 525, {part: .56, side: .42, takes: 5}).toDataURL('image/jpeg', .86)} }, {i, only})
    if (c) { const {url, ...rest} = c; writeFileSync(new URL(c.id + '.jpg', to), Buffer.from(url.split(',')[1], 'base64')); out.push(rest); process.stdout.write(c.id + ' ') }
  } return out
}))).flat()
if (new Set(list.map(c => c.id)).size !== list.length) throw new Error('two runners have the same address')
if (!only) writeFileSync(new URL('list.json', to), JSON.stringify(list)); console.log(`\n${list.length} cards`); await b.close(); s.close()
