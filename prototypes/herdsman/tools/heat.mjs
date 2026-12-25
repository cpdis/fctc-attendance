// How hard the page works a real graphics card, for a Mac with Chrome. Everything else here draws in software, so only this can say why a fan comes on. It opens a Chrome
// window of its own with a throwaway profile, stands still in a few places, leaves out one thing at a time, and closes it again after about four minutes, or after seven whatever
// happens. Needs nothing installed, but the screen has to be on and unlocked: behind a lock screen nothing is painted, and it says so and stops.
//   node build.mjs && node tools/heat.mjs [--size=1400x900] [--only=as it is,no trees] [--at=320,3300,lake] [--json=FILE]     `lake` is under water
// busy: how much of the time the graphics card had work (macOS says so itself). gpu ms: what one picture costs it, where Chrome tells. cpu: all of Chrome's processes together, 100 is one core.
import {execFile, spawn} from 'node:child_process'
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {serve} from './serve.mjs'
const opt = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true])), wait = ms => new Promise(r => setTimeout(r, ms)), run = (f, a) => new Promise(r => execFile(f, a, {maxBuffer: 5e7}, (e, out) => r(e ? '' : out)))
const chrome = process.env.CHROME ?? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/opt/pw-browsers/chromium'].find(existsSync), [w, h] = (opt.size ?? '1400x900').split('x').map(Number), dir = mkdtempSync(join(tmpdir(), 'heat-'))

/** In the page, before anything else: a count of pictures, and a stopwatch on the graphics card. */
function early() {
  const H = window.heat = {shown: 0, ms: []}
  H.watch = gl => { const X = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!X) return false; const open = []; let q = null; H.begin = () => { if (open.length > 6) return; q = gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, q) }; H.end = () => { if (q) { gl.endQuery(X.TIME_ELAPSED_EXT); open.push(q); q = null } while (open.length && gl.getQueryParameter(open[0], gl.QUERY_RESULT_AVAILABLE)) { const o = open.shift(); if (!gl.getParameter(X.GPU_DISJOINT_EXT)) H.ms.push(gl.getQueryParameter(o, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(o) } }; return true }
}
/** In the page, once it is up: what can be left out. Each gives back how to undo it. */
function knobs() {
  const {world, pacer} = lap, parts = world.stage, all = (o, d = 0, seen = new Set()) => { if (!o || typeof o !== 'object' || d > 5 || seen.has(o) || ArrayBuffer.isView(o)) return []; seen.add(o); return o.isMesh ? [o] : (o instanceof Map ? [...o.values()] : Object.entries(o).filter(([k]) => !/^(scene|shadow|shade|stage|renderer|parent)$/.test(k)).map(([, v]) => v)).flatMap(v => all(v, d + 1, seen)) }
  const without = k => () => { const was = [...new Set(all(parts[k]).flatMap(m => m.material))].filter(x => x?.visible); for (const x of was) x.visible = false; return () => { for (const x of was) x.visible = true } }
  pacer.fixed = true; pacer.set(0); const paint = world.render; world.render = (...a) => { heat.shown++; heat.begin?.(); paint(...a); heat.end?.() }; Object.defineProperty(world.render, 'fresh', {get: () => paint.fresh, set: v => { paint.fresh = v }})
  return {
    'as it is': () => () => {}, 'as many as the screen shows': () => { pacer.hurry(true); return () => pacer.hurry(false) },
    'one dot for each of the page': () => { world.resize(innerWidth, innerHeight, 1); return () => world.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 1.75)) },
    'one sample a dot, not four': () => { const s = world.steady, set = n => { s.shot.samples = n; s.shot.dispose(); s.fresh = true }; set(0); return () => set(4) },
    'no reflection': () => { pacer.apply({sharp: 1, sparse: 1, mirror: 1e9}); return () => pacer.apply({sharp: 1, sparse: 1, mirror: 1}) },
    'no trees': without('forest'), 'no small plants': without('plants'), 'no far things': without('far'), 'no runners': without('bunch'), 'nothing drawn': () => { window.paused = true; return () => { window.paused = false } }
  }
}
const site = await serve(), linux = process.platform !== 'darwin', p = spawn(chrome, [`--user-data-dir=${dir}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', `--window-size=${w},${h}`, ...linux ? ['--headless', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [], 'about:blank'], {stdio: 'ignore'})
const done = async code => { p.kill(); site.close(); await wait(800); rmSync(dir, {recursive: true, force: true}); process.exit(code) }; process.on('SIGINT', () => done(1)); setTimeout(() => { console.error('Seven minutes are up.'); done(1) }, 4.2e5).unref()
const portFile = join(dir, 'DevToolsActivePort'); for (let i = 0; !existsSync(portFile) && i < 100; i++) await wait(100); await wait(300)
const port = readFileSync(portFile, 'utf8').split('\n')[0], tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r })
let id = 0; const open = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); open.get(m.id)?.(m); open.delete(m.id) }; const send = (method, params = {}) => new Promise(r => { open.set(++id, r); ws.send(JSON.stringify({id, method, params})) })
const js = async text => { const r = (await send('Runtime.evaluate', {expression: text, awaitPromise: true, returnByValue: true})).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value }
/** What the system says for `s` seconds. */
async function feel(s) {
  const gpu = [], cpu = [], t0 = Date.now(); while (Date.now() - t0 < s * 1000) {
    if (!linux) { const m = /"Device Utilization %"=(\d+)/.exec(await run('ioreg', ['-r', '-d', '1', '-w', '0', '-c', 'IOAccelerator'])); if (m) gpu.push(+m[1]) }
    cpu.push((await run('ps', ['-axo', '%cpu=,args='])).split('\n').filter(l => l.includes(dir) || l.includes(`${p.pid}`)).reduce((a, l) => a + parseFloat(l), 0)); await wait(400)
  } const mean = l => l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : null; return {busy: mean(gpu), cpu: mean(cpu)}
}
const rows = [], note = (place, what, r) => { rows.push({place, what, ...r}); console.log(`${String(place).padEnd(8)} ${what.padEnd(30)} busy ${String(r.busy ?? '-').padStart(3)}%  gpu ms ${r.ms ?? '  - '}  pictures a second ${r.fps ?? '-'}  cpu ${r.cpu}%`) }
try {
  await wait(3000); note('-', 'an empty window', await feel(6)); await send('Page.enable'); await send('Page.bringToFront'); await send('Page.addScriptToEvaluateOnNewDocument', {source: `(${early})()`}); await send('Page.navigate', {url: site.url}); for (let i = 0; i < 300 && !await js('!!window.lap'); i++) await wait(300)
  await js('window.seen=0,(function f(){window.seen++;requestAnimationFrame(f)})()'); await wait(3000); if (!(await js('window.seen') > 5)) throw new Error('Nothing is being painted: is the screen off or locked?')
  console.log(await js(`(()=>{const gl=lap.world.renderer.getContext(),x=gl.getExtension('WEBGL_debug_renderer_info');return JSON.stringify({card:x&&gl.getParameter(x.UNMASKED_RENDERER_WEBGL),window:[innerWidth,innerHeight],ratio:devicePixelRatio,drawn:[lap.world.steady.full.x,lap.world.steady.full.y],stopwatch:heat.watch(gl)})})()`))
  const measure = async s => { await js('heat.shown=0,heat.ms.length=0,heat.t=performance.now(),0'); const f = await feel(s), q = JSON.parse(await js('JSON.stringify({fps:heat.shown/(performance.now()-heat.t)*1000,ms:heat.ms.sort((a,b)=>a-b)[heat.ms.length>>1]})')); return {...f, fps: Math.round(q.fps), ms: q.ms?.toFixed(2)} }
  await js(`window.K=(${knobs})(),0`); await wait(4000); note('title', 'as it is', await measure(8)); await js(`document.querySelector('#names button').click(),document.querySelector('#start').click(),0`); await wait(3000)
  const only = typeof opt.only === 'string' ? opt.only.split(',') : null
  for (const [i, at] of String(opt.at ?? '320,3300').split(',').entries()) { await js(at === 'lake' ? `(async()=>{const nap=n=>new Promise(r=>setTimeout(r,n)),T=lap.world.stage.W.trail;await lap.goTo(...T.at(600),'',T.heading(600)-1.57);while(lap.busy)await nap(50);lap.throttle(3.6);for(let i=0;i<300&&!lap.swim.on;i++)await nap(50);await nap(4000);lap.throttle(0)})()` : `(async()=>{await lap.travel(${+at});while(lap.busy)await new Promise(r=>setTimeout(r,50))})()`); await wait(3000); for (const k of JSON.parse(await js('JSON.stringify(Object.keys(K))'))) { if (only ? !only.includes(k) : i && /^(no far|no runners|nothing)/.test(k) || at === 'lake' && !/^as/.test(k)) continue; await js(`window.undo=K[${JSON.stringify(k)}](),0`); await wait(2500); note(at === 'lake' ? at : at + ' m', k, await measure(6)); await js('undo(),0') } }
  if (opt.json) writeFileSync(opt.json, JSON.stringify(rows)); await done(0)
} catch (e) { console.error(e.message); await done(1) }
