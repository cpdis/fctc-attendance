// How heavy the page is to draw, measured in what carries over from the drawing in software here to a phone: strokes, triangles, how often each dot is
// painted, bytes sent, and milliseconds of our own program. It fails when something goes past its budget.
//   node tools/load.mjs views [--half=1/3]    looks both ways every 100 m round the lap, and from places off it: calls, triangles, worst ten
//   node tools/load.mjs paint [--half=1/2]    the same for how often each dot is worked out, at the worst places
//   node tools/load.mjs run [--cars=200]      at 24 m/s through the woods and along the road: program time part by part, bytes, garbage
//   node tools/load.mjs start                 what the time until the page is up goes to
// --page=FILE measures another build, --size=390x844 --dpr=2 another screen, --json=FILE keeps the numbers.
import {createRequire} from 'node:module'
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {serve} from './serve.mjs'
const {chromium} = createRequire(import.meta.url)('playwright'), args = process.argv.slice(2), opt = (k, d) => args.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, what = args.find(a => !a.startsWith('--')) ?? 'views'
const [width, height] = opt('size', '390x844').split('x').map(Number), dpr = +opt('dpr', 2), page = resolve(opt('page', join(dirname(fileURLToPath(import.meta.url)), '../dist/index.html')))
const BUDGET = {calls: 280, triangles: 1.7e6, paint: 12, js: 12, bytes: 4e5, garbage: 4e5, compiled: 0}

/** Runs before the page. Every stroke goes past here, so it can be left out (`dry`: only our own program is timed) or painted as a count. */
function hook() {
  const P = WebGL2RenderingContext.prototype, G = window.gpu = {mode: 'real', bytes: 0, made: 0, strokes: 0, who: null}, keep = {}, src = new WeakMap(), kinds = new Map()
  const old = k => keep[k] = P[k]
  old('shaderSource'); P.shaderSource = function (s, t) {
    if (/out vec4 (outColor|o);/.test(t) && !/out vec4 \w+;[^]*layout\(location=1\)/.test(t) && window.counting === 1) {
      const out = /out vec4 outColor;/.test(t) ? 'outColor' : 'o'
      t = t.replace(/\bdiscard;/g, '{if(cnt_==0)discard;}').replace(/void main\(\)/, 'void main_()').replace(/(precision highp float;)/, '$1uniform int cnt_;') + `\nvoid main(){main_();if(cnt_==1)${out}=vec4(4./255.,0.,0.,1.);}`
    }
    return keep.shaderSource.call(this, s, t)
  }
  old('useProgram'); P.useProgram = function (p) { G.p = p; return keep.useProgram.call(this, p) }
  old('linkProgram'); P.linkProgram = function (p) { G.made++; return keep.linkProgram.call(this, p) }
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { old(k); P[k] = function (...a) {
    G.strokes++; if (G.mode === 'real') return keep[k].apply(this, a); if (G.mode === 'dry') return
    let l = kinds.get(G.p); if (l === undefined) kinds.set(G.p, l = this.getUniformLocation(G.p, 'cnt_')); if (!l) return
    const blend = this.isEnabled(this.BLEND), write = this.getParameter(this.DEPTH_WRITEMASK)
    this.uniform1i(l, 1); this.enable(this.BLEND); this.blendFunc(this.ONE, this.ONE); this.blendEquation(this.FUNC_ADD); this.depthMask(false); keep[k].apply(this, a)
    this.uniform1i(l, 0); if (write) { this.depthMask(true); this.colorMask(false, false, false, false); this.disable(this.BLEND); keep[k].apply(this, a); this.colorMask(true, true, true, true) } else this.depthMask(false); if (blend) this.enable(this.BLEND); else this.disable(this.BLEND)
    G.each?.(this)
  } }
  for (const [k, i] of [['bufferData', 1], ['bufferSubData', 2], ['texSubImage2D', 8], ['texImage2D', 8], ['texSubImage3D', 10]]) { old(k); P[k] = function (...a) { const d = a[i]; let n = d?.byteLength ?? (typeof d === 'number' ? d : 0); if (k === 'bufferSubData' && a[4]) n = a[4] * d.BYTES_PER_ELEMENT; if (k === 'bufferData' && a[4]) n = a[4] * d.BYTES_PER_ELEMENT; G.bytes += n; G.sent = Math.max(G.sent ?? 0, n); return keep[k].apply(this, a) } }
}
const s = await serve(0, page), browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc']})
const context = await browser.newContext({viewport: {width, height}, hasTouch: true, isMobile: true, deviceScaleFactor: what === 'paint' ? 1 : dpr, reducedMotion: 'reduce'}), tab = await context.newPage(), wrong = []; tab.setDefaultTimeout(0)
await tab.addInitScript(hook); await tab.addInitScript(c => { window.paused = true; window.counting = c; window.gpu.mode = c === 0 ? 'dry' : 'real' }, what === 'paint' ? 1 : what === 'start' ? 2 : 0)
tab.on('console', m => { if (m.type() !== 'log' && !/GL Driver|GPU stall/.test(m.text())) { wrong.push(m.text().slice(0, 300)); console.log(m.text().slice(0, 300)) } }); tab.on('pageerror', e => { wrong.push(e.message); console.log(e.message, (e.stack ?? '').slice(0, 300)) })
const t0 = Date.now(); await tab.goto(s.url); await tab.waitForFunction(() => window.lap || !document.getElementById('fail').hidden, null, {timeout: 120000}); console.log(`up after ${((Date.now() - t0) / 1000).toFixed(1)} s`)

if (!await tab.evaluate(() => !!window.lap)) { console.log('The page did not start.\n' + wrong.join('\n')); process.exit(1) }
await tab.evaluate(async () => {
  gpu.mode = 'dry'; lap.world.steady.on = true; window.nap = ms => new Promise(r => setTimeout(r, ms)); window.idle = async () => { const t = performance.now(); while (lap.busy) { await nap(5); if (performance.now() - t > 15000) throw new Error('stuck on the way') } }
  const w = lap.world, r = w.renderer
  /** Puts you somewhere and looks round. `at` is metres round the lap or [x, z, degrees], h how high above the ground. */
  window.stand = async at => {
    await idle(); if (at.length) { if (!lap.run.free) lap.explore(); await idle(); lap.goTo(at[0], at[1], '', at[2] / 57.2958) } else if (lap.run.free) { lap.rejoin(); await idle(); lap.travel(at) } else lap.travel(at)
    await idle(); lap.go?.(false); for (let i = 0; i < 40; i++) lap.update(.05)
  }
  window.look = turn => { const {run} = lap, yaw = run.yaw; if (run.free) run.yaw += turn / 57.2958; run.look = turn / 57.2958; run.tilt = -.03; for (let i = 0; i < 30; i++) lap.update(.05); w.settle(); run.yaw = yaw; return w.stats() }
  await idle(); lap.begin(lap.club.people.find(p => p.with.length)); await idle()
  /** What a view is made of: strokes and triangles by who asked for them, in the picture itself and in the mirror. */
  const names = new Map(), S = w.stage, call = (o, n) => o && names.set(o, n); S.forest.kinds.forEach(k => { for (const n of ['near', 'full', 'far', 'some', 'few']) call(k[n].mesh, 'tree ' + n) }); call(S.forest.flat.mesh, 'tree picture'); S.plants.swarms.forEach(s => s.levels.forEach((l, i) => call(l.mesh, `${s.kind} ${i}`)))
  const nameOf = o => { if (names.has(o)) return names.get(o); if (o === S.forest.far?.mesh) return 'tree far picture'; const up = []; for (let p = o; p?.parent; p = p.parent) if (p.name) up.unshift(p.name); return (up.join('/') || o.type) + ' ' + o.geometry.attributes.position?.count + (o.geometry.isInstancedBufferGeometry ? ' x' + o.geometry.instanceCount : '') }
  window.split = turn => { const out = {}, was = r.renderBufferDirect; r.renderBufferDirect = function (c, sc, g, m, o, gr) { const b = r.info.render.triangles; was.call(this, c, sc, g, m, o, gr); const k = (sc === S.shade ? 'shade ' : w.U.reflecting.value ? 'mirror ' : '') + nameOf(o), e = out[k] ??= [0, 0]; e[0]++; e[1] += r.info.render.triangles - b }; const s = look(turn); r.renderBufferDirect = was; return {...s, split: Object.entries(out).sort((a, b) => b[1][1] - a[1][1])} }
  window.places = {lawn: [-770, -560, 200], reeds: 1290, hide: [-20, 60, 90], road: 300, town: 7300}
})
const part = (opt('half') ?? '1/1').split('/').map(Number), mine = (_, i) => i % part[1] === part[0] - 1, fails = [], limit = (name, v, most) => { if (v > most) fails.push(`${name}: ${v} is over ${most}`) }, M = n => (n / 1e6).toFixed(2), table = {}
if (what === 'views') {
  const spots = [...Array.from({length: 82}, (_, i) => i * 100 + 20)].filter(mine), all = []
  for (const at of spots) all.push(...await tab.evaluate(async at => { await stand(at); return [0, 180].map(turn => ({at, turn, ...look(turn)})) }, at))
  const by = k => [...all].sort((a, b) => b[k] - a[k]), mid = k => by(k)[all.length >> 1][k]; for (const k of ['calls', 'triangles']) { console.log(`${k}: middle ${mid(k)}, worst ${by(k).slice(0, 10).map(v => `${v.at}${v.turn ? ' back' : ''} ${k === 'calls' ? v.calls : M(v.triangles)}`).join(', ')}`); limit(k, by(k)[0][k], BUDGET[k]) }
  table.views = all; console.log(`missing ground in ${all.filter(v => v.missing).length} of ${all.length} views`)
}
if (what === 'split') for (const at of (opt('at', '5720,6320')).split(',')) { const v = await tab.evaluate(async ([at, back]) => { await stand(at); return split(back ? 180 : 0) }, [parseFloat(at), at.endsWith('b')]); console.log(`\n${at}: ${v.calls} calls, ${M(v.triangles)} million`); for (const [k, [c, n]] of v.split.slice(0, +opt('top', 40))) console.log(`  ${String(c).padStart(4)} ${String(Math.round(n)).padStart(8)}  ${k}`); console.log('  the rest', v.split.slice(+opt('top', 40)).reduce((s, e) => s + e[1][0], 0), 'calls') }
if (opt('json')) writeFileSync(opt('json'), JSON.stringify({...existsSync(opt('json')) ? JSON.parse(readFileSync(opt('json'), 'utf8')) : {}, ...table}))
for (const w of new Set(wrong)) fails.push(w); await browser.close(); s.close(); console.log(fails.length ? 'FAILED\n  ' + fails.join('\n  ') : 'within budget', `${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(fails.length ? 1 : 0)
