// Takes pictures of the world:  node tools/look.mjs OUTDIR 960x540 "name=along(6356)" "name=look(10,4,270)" ...
// Build first with `node build.mjs --dev`. --page=FILE looks at another build, --at=METRES starts somewhere else on the lap.
import {createRequire} from 'node:module'
import {mkdirSync, writeFileSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {serve} from './serve.mjs'
const {chromium} = createRequire(import.meta.url)('playwright'), args = process.argv.slice(2), opt = k => args.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3), [out, size, ...shots] = args.filter(a => !a.startsWith('--')), [w, h] = size.split('x').map(Number)
mkdirSync(out, {recursive: true}); const s = await serve(0, resolve(opt('page') ?? 'dist/dev.html')), browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), tab = await browser.newPage({viewport: {width: w, height: h}})
const told = new Set(); tab.setDefaultTimeout(0); tab.on('console', m => { const t = m.text().slice(0, 1500).replace(/^\[\.WebGL-\w+\] ?/, ''); if (told.has(t) || !(m.type() === 'error' || m.type() === 'warning' && !/GPU stall|swiftshader/i.test(t) || process.argv.includes('--talk'))) return; told.add(t); console.log(t) }); tab.on('pageerror', e => console.log('error', e.message, e.stack?.slice(0, 600)))
const t0 = Date.now(); await tab.goto(s.url + '?at=' + (opt('at') ?? '')).catch(e => console.log(e.message)); await tab.waitForFunction(() => window.world, null, {timeout: 170000}); await tab.evaluate(([w, h]) => world.resize(w, h, 1), [w, h]); console.log('up after', ((Date.now() - t0) / 1000).toFixed(1), 's')
for (const shot of shots) { const i = shot.indexOf('='), name = shot.slice(0, i), t = Date.now(), r = await tab.evaluate(js => (0, eval)(js), shot.slice(i + 1)), url = await tab.evaluate(() => { world.settle(); return world.renderer.domElement.toDataURL('image/jpeg', .9) }); writeFileSync(join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64')); console.log(name, JSON.stringify(r), Date.now() - t, 'ms') }
await browser.close(); s.close()
