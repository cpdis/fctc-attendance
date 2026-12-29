// The same pictures of the lap every time, to compare one build with the next and to show to somebody who judges them. Needs node 22 and any Chrome, nothing else, so it also
// runs where this folder is all there is. No names: every sign says ROOM FOR ONE MORE.
//   node tools/views.mjs OUT [phone|desk] [--page=dist/index.html or an address] [--chrome=PATH] [--only=woods,bridge] [--part=1/2] [--dpr=1] [--soft]     --soft draws without a graphics chip
import {spawn} from 'node:child_process'
import {mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const args = process.argv.slice(2), opt = (k, d) => args.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, plain = args.filter(a => !a.startsWith('--')), out = plain[0], phone = plain[1] !== 'desk', [w, h, own] = phone ? [402, 673, 3] : [1440, 900, 2], dpr = +opt('dpr', own)
/** name: metres round the lap, degrees to the right of the way, degrees up, and what else: `off` metres to the right of the path, `high` the height of your eyes, `fov`, `go` metres a second so that everybody is running. */
const VIEWS = {
  start: [6, 4, -2], verge: [210, -40, -3], early: [350, 6, -2], bridge: [668, 4, -6], mound: [1790, 28, 2], reeds: [2420, -62, -3], houses: [3000, 38, 0], bunch: [3300, 0, -5, {go: 4}], close: [3300, 0, -4, {go: 4, fov: 22}],
  storage: [4040, 22, -2], woods: [5020, 0, -2], road: [5800, 12, -2], tunnel: [7210, 0, 1], ponies: [7400, 42, -1], ground: [4720, 8, -48], lot: [7890, 24, -3], sun: [1130, null, 1], fast: [5060, 0, -2, {go: 24}], crates: ['finale'], swim: ['swim'],
  bush: [320, -34, -10], crown: [7420, 34, 24], lake: [1080, -80, -3]
}
const [i, n] = opt('part', '1/1').split('/').map(Number), names = (opt('only')?.split(',') ?? Object.keys(VIEWS)).filter((_, k) => k % n === i - 1)

const page = opt('page', fileURLToPath(new URL('../dist/index.html', import.meta.url))), site = /^https?:/.test(page) ? null : await (await import('./serve.mjs')).serve(0, page), url = site?.url ?? page
const chrome = opt('chrome') ?? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find(existsSync), home = mkdtempSync(join(tmpdir(), 'views-'))
const soft = args.includes('--soft') ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] : ['--enable-gpu', '--use-angle=metal'], proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--mute-audio', '--ignore-gpu-blocklist', '--no-first-run', '--hide-scrollbars', ...soft, 'about:blank'], {stdio: 'ignore'})
const nap = ms => new Promise(r => setTimeout(r, ms)), end = async code => { proc.kill(); site?.close?.(); await nap(300); rmSync(home, {recursive: true, force: true}); process.exit(code) }; setTimeout(() => { console.log('✗ no answer in four minutes'); end(1) }, 240000).unref()
let port; for (let k = 0; k < 200 && !port; k++) { await nap(50); try { port = readFileSync(join(home, 'DevToolsActivePort'), 'utf8').split('\n')[0] } catch {} }
const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r })
let id = 0; const wait = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)(d); wait.delete(d.id) } else if (d.method === 'Runtime.exceptionThrown') console.log('page:', d.params.exceptionDetails.exception?.description?.slice(0, 300)) }
const send = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, d => d.error ? no(Error(`${method}: ${d.error.message}`)) : ok(d.result)); ws.send(JSON.stringify({id, method, params})) })
const run = async (f, ...a) => { const r = await send('Runtime.evaluate', {expression: `(${f})(${a.map(x => JSON.stringify(x ?? null)).join()})`, awaitPromise: true, returnByValue: true}); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value }

await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: dpr, mobile: phone}); if (phone) await send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5})
await send('Page.addScriptToEvaluateOnNewDocument', {source: 'window.paused = true; window.nap = ms => new Promise(r => setTimeout(r, ms)); window.idle = async () => { while (lap.busy) await nap(10) }'}); await send('Page.navigate', {url})
for (let k = 0; k < 900 && !await run(() => !!window.lap && !lap.busy); k++) await nap(100)
console.log(await run(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER) }))
await run(async () => { lap.sound.on = false; lap.begin(null); await idle(); for (const g of lap.boards) g.board.set(null) })
mkdirSync(out, {recursive: true}); let bad = 0
for (const name of names) {
  const [s, turn, up, how = {}] = VIEWS[name]
  try {
    const shot = await run(async (s, turn, up, how) => { how ??= {}; 
      const {world, run} = lap, {camera, W} = world, {trail} = W, D = Math.PI / 180
      if (s === 'finale') { lap.lastScene?.(); await idle(); for (let k = 0; k < 90; k++) lap.update(1 / 30) }
      else if (s === 'swim') { lap.explore(); await idle(); await lap.goTo(...trail.at(600)); await idle(); lap.throttle(4); for (let k = 0; k < 900 && !lap.swim.on; k++) { run.yaw = trail.heading(600) - 1.57; lap.update(1 / 30) } for (let k = 0; k < 120; k++) lap.update(1 / 30) }
      else {
        await lap.travel(s - (how.go ?? 0) * 1.5); await idle(); if (how.go) { if (!run.go) document.querySelector('#run').click(); for (let k = 0; k < 90; k++) { run.v = how.go; lap.update(1 / 60) } } else for (let k = 0; k < 30; k++) lap.update(1 / 30)
        if (!how.go || how.fov) { const at = how.go ? run.s : s, h0 = trail.heading(at), [x, z] = trail.at(at), off = how.off ?? 0, px = x + Math.cos(h0) * off, pz = z + Math.sin(h0) * off, h = turn === null ? Math.atan2(world.U?.sun?.value.x ?? 1, -(world.U?.sun?.value.z ?? 0)) : h0 + turn * D; if (!how.go) camera.position.set(px, W.floor(px, pz) + (how.high ?? 1.64), pz); if (how.fov) { camera.fov = how.fov; camera.updateProjectionMatrix() } world.aim(h, up * D) }
      }
      await world.settle(6); return world.renderer.domElement.toDataURL('image/jpeg', .9)
    }, s, turn, up, how); writeFileSync(join(out, `${phone ? 'phone' : 'desk'}-${name}.jpg`), Buffer.from(shot.split(',')[1], 'base64')); console.log('✓', name)
  } catch (e) { bad++; console.log('✗', name, e.message.slice(0, 300)) }
}
await end(bad ? 1 : 0)
