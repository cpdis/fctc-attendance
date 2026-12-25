// Which animals show from the path, and from where:  node tools/sights.mjs [--pages=3]  ->  data/sights.json. Needs a build, and Playwright. Run it again after tools/birds.mjs.
// The run eases off for what there is to see, so it has to know beforehand what does show. This goes up to every animal near the path a few metres at a time, looks at it
// as somebody with a phone would, and asks the picture itself (src/shows.js) whether leaves, reeds or posts are in the way. Each line of the result is an animal, the metre
// of the lap from which it shows for good, and the metre at which it is out of the corner of your eye. Five minutes. --raw=FILE keeps every look; --known=FILE takes those over and looks only at the rest (--pages=0: at nothing).
import {createRequire} from 'node:module'
import {readFileSync, writeFileSync} from 'node:fs'
import {serve} from './serve.mjs'

const opt = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('='))), {chromium} = createRequire(import.meta.url)('playwright'), site = await serve(0, opt.page ?? null), pages = +(opt.pages ?? 3)
const start = () => chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), t0 = Date.now(), found = [], known = opt.known ? Object.fromEntries(JSON.parse(readFileSync(opt.known, 'utf8')).map(l => [l[0], l])) : {}
async function look(n) {
  const browser = await start(), tab = await (await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true, deviceScaleFactor: 1})).newPage(); tab.setDefaultTimeout(0); tab.on('pageerror', e => console.log('error', e.message)); await tab.addInitScript(() => { window.paused = true })
  await tab.goto(site.url); await tab.waitForFunction(() => window.lap); if (!n) console.log('up after', Math.round((Date.now() - t0) / 1000), 's')
  const list = await tab.evaluate(() => {
    const {world: w} = lap, {W, stage} = w; stage.bunch.show(false); w.resize(234, 506, 1); w.camera.fov = 68; w.camera.updateProjectionMatrix(); const nearest = (x, z) => { let s = W.lapNear(x, z), best = 1e9, at = s; for (let q = Math.max(0, s - 24); q <= s + 24; q++) { const [a, b] = W.trail.at(q), d = Math.hypot(a - x, b - z); if (d < best) best = d, at = q } return at }, wait = () => new Promise(r => setTimeout(r, 0)), END = lap.goal()
    window.near = w.targets.filter(t => t.id !== 'crates').map(t => { const p = stage.creatures.places.find(p => p.target === t), [x, z] = p ? [p.x0, p.z0] : [t.at().x, t.at().z], s = nearest(x, z), [a, b] = W.trail.at(s), h = W.trail.heading(s); return {t, s, x, z, aside: (x - a) * Math.cos(h) + (z - b) * Math.sin(h)} }).filter(q => Math.abs(q.aside) < Math.min(q.t.range * 1.3, 60) && q.s > lap.START + 30 && q.s < END - 30).sort((a, b) => a.s - b.s)
    /** Whether it shows from so many metres before it: most of three looks, a moment apart. */
    const shows = async (q, back) => {
      const s = q.s - back, [x, z] = W.trail.at(s), {t} = q, cam = w.camera; await W.ground.settle(x, z); cam.position.set(x, W.floor(x, z) + 1.64, z); let yes = 0; const old = w.shows.asked.get(t); if (old) { w.shows.back(old); w.shows.asked.delete(t) }
      for (let k = 0; k < 11; k++) { const a = t.at(), d = Math.hypot(a.x - x, a.z - z); w.aim(Math.atan2(a.x - x, z - a.z), Math.atan2(a.y - cam.position.y, d)); if (!t.live()) { if (k < 5) { stage.creatures.update(cam, .2); continue } return 'gone' } if (d > (t.most ?? 1e3) || d > t.range * 2.2) return 'far'; w.shows.ask(t, cam.position); w.render(.12); await wait(); await wait(); const r = w.shows.asked.get(t)?.ran ?? 0; if (r >= 2) return true; if (r <= -2) return 'hidden' } return 'unsure'
    }
    window.see = async i => { const q = near[i], out = []; const [x, z] = W.trail.at(q.s - 30); await w.bring(x, z); w.camera.position.set(x, W.floor(x, z) + 1.64, z); w.settle(); for (let k = 0; k < 14; k++) stage.creatures.update(w.camera, .1); for (const back of [4, 9, 15, 22, 30, 40, 52, 66]) { if (back < Math.abs(q.aside) * .45) continue; if (back > q.t.range * 2.2) break; out.push([back, await shows(q, back)]) } return [q.t.id, Math.round(q.s), +q.aside.toFixed(1), out, q.t.range] }
    return near.map(q => [q.t.id, Math.round(q.s), +q.aside.toFixed(1)])
  }); if (!n) console.log(list.length, 'near the path')
  for (let i = n; i < list.length; i += pages) { if (known[list[i][0]]) { found.push(known[list[i][0]]); continue } const r = await tab.evaluate(i => see(i), i); found.push(r); if (opt.say) console.log(Math.round((Date.now() - t0) / 1000), r[0], r[1], r[2], r[3].map(([b, y]) => (y === true ? '' : y[0] + '-') + b).join(' ')) }
  await browser.close()
}
if (pages) await Promise.all(Array.from({length: pages}, (_, n) => look(n))); else found.push(...Object.values(known)); site.close()
if (opt.raw) writeFileSync(opt.raw, JSON.stringify(found))
// From the first place where it shows, seen from the animal, back to the last one with nothing in the way until then. One look between two that showed it is somebody's leaf in the wind.
const list = found.sort((a, b) => a[1] - b[1]).flatMap(([id, s, aside, looks, range]) => {
  const near = looks.findIndex(l => l[1] === true); if (near < 0) return []; let far = 0; for (let k = near; k < looks.length; k++) if (looks[k][1] === true) far = looks[k][0]; else if (looks[k + 1]?.[1] !== true) break
  far = Math.min(far, Math.sqrt(Math.max(0, (range * 1.5) ** 2 - aside ** 2))); const from = Math.round(s - far), to = Math.round(s - Math.max(Math.abs(aside) * .45, near ? looks[near][0] - 4 : 0)); return to - from > 9 ? [[id, from, to]] : []
})
writeFileSync(new URL('../data/sights.json', import.meta.url), '[\n' + list.map(l => JSON.stringify(l)).join(',\n') + '\n]\n'); console.log(list.length, 'of', found.length, 'show, in', Math.round((Date.now() - t0) / 1000), 's')
