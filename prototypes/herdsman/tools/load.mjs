// How heavy the page is to draw, measured in what carries over from the drawing in software here to a phone: strokes, triangles, how often each dot is
// painted, bytes sent, and milliseconds of our own program. It fails when something goes past its budget.
//   node tools/load.mjs views [--half=1/3]    looks both ways every 100 m round the lap, and from places off it: calls, triangles, worst ten
//   node tools/load.mjs paint [--half=1/2]    the same for how often each dot is worked out, at the worst places
//   node tools/load.mjs run [--cars=0,200]     at 24 m/s through the woods and along the road: program time part by part, bytes, garbage
//   node tools/load.mjs start [--write]       what the time until the page is up goes to, and which squares of ground it needs (data/opening.json)
//   node tools/load.mjs meter                 the readout, the speed test, and that no step of the pacer shows
//   node tools/load.mjs split,look --at=320   what a view is made of, and a picture of it (`--out=FOLDER`). Several of these can go in one run: most of its time is the start
// --page=FILE measures another build, --size=390x844 --dpr=2 another screen, --json=FILE keeps the numbers.
import {createRequire} from 'node:module'
import {existsSync, mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {serve} from './serve.mjs'
const {chromium} = createRequire(import.meta.url)('playwright'), args = process.argv.slice(2), opt = (k, d) => args.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, what = (args.find(a => !a.startsWith('--')) ?? 'views').split(','), does = k => what.includes(k)
const [width, height] = opt('size', '390x844').split('x').map(Number), dpr = +opt('dpr', 2), page = resolve(opt('page', join(dirname(fileURLToPath(import.meta.url)), '../dist/index.html')))
const BUDGET = {calls: 200, triangles: 1e6, paint: 12, js: 12, bytes: 5e5, compiled: 0} // `paint` and `js` are guesses still: neither has been measured on a quiet machine

/** Runs before the page. Every stroke goes past here, so it can be left out (`dry`: only our own program is timed) or painted as a count. */
function hook() {
  const P = WebGL2RenderingContext.prototype, G = window.gpu = {mode: 'real', bytes: 0, made: 0, strokes: 0, who: null}, keep = {}, src = new WeakMap(), kinds = new Map()
  const old = k => keep[k] = P[k]
  old('shaderSource'); P.shaderSource = function (s, t) {
    src.set(s, t.includes('uniform vec3 sun,')); if (/out vec4 (outColor|o);/.test(t) && !/out vec4 \w+;[^]*layout\(location=1\)/.test(t) && window.counting === 1) {
      const out = /out vec4 outColor;/.test(t) ? 'outColor' : 'o'
      t = t.replace(/\bdiscard;/g, '{if(cnt_==0)discard;}').replace(/void main\(\)/, 'void main_()').replace(/(precision highp float;)/, '$1uniform int cnt_;') + `\nvoid main(){main_();if(cnt_==1)${out}=vec4(4./255.,0.,0.,1.);}`
    }
    return keep.shaderSource.call(this, s, t)
  }
  const heavy = new WeakSet(); old('attachShader'); P.attachShader = function (p, s) { if (src.get(s)) heavy.add(p); return keep.attachShader.call(this, p, s) }
  old('useProgram'); P.useProgram = function (p) { G.p = p; return keep.useProgram.call(this, p) }
  old('linkProgram'); P.linkProgram = function (p) { G.made++; return keep.linkProgram.call(this, p) }
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { old(k); P[k] = function (...a) {
    G.strokes++; if (G.mode === 'real') return keep[k].apply(this, a); if (G.mode === 'dry' || G.mode === 'start' && heavy.has(G.p)) return; if (G.mode === 'start') return keep[k].apply(this, a)
    let l = kinds.get(G.p); if (l === undefined) kinds.set(G.p, l = this.getUniformLocation(G.p, 'cnt_')); if (!l) return
    const blend = this.isEnabled(this.BLEND), write = this.getParameter(this.DEPTH_WRITEMASK)
    this.uniform1i(l, 1); this.enable(this.BLEND); this.blendFunc(this.ONE, this.ONE); this.blendEquation(this.FUNC_ADD); this.depthMask(false); keep[k].apply(this, a)
    this.uniform1i(l, 0); if (write) { this.depthMask(true); this.colorMask(false, false, false, false); this.disable(this.BLEND); keep[k].apply(this, a); this.colorMask(true, true, true, true) } else this.depthMask(false); if (blend) this.enable(this.BLEND); else this.disable(this.BLEND)
    G.each?.(this)
  } }
  for (const [k, i] of [['bufferData', 1], ['bufferSubData', 2], ['texSubImage2D', 8], ['texImage2D', 8], ['texSubImage3D', 10]]) { old(k); P[k] = function (...a) { const d = a[i]; let n = d?.byteLength ?? (typeof d === 'number' ? d : 0); if (k === 'bufferSubData' && a[4]) n = a[4] * d.BYTES_PER_ELEMENT; if (k === 'bufferData' && a[4]) n = a[4] * d.BYTES_PER_ELEMENT; G.bytes += n; G.sent = Math.max(G.sent ?? 0, n); return keep[k].apply(this, a) } }
}
const s = await serve(0, page), browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc']})
const context = await browser.newContext({viewport: {width, height}, hasTouch: true, isMobile: true, deviceScaleFactor: dpr, reducedMotion: 'reduce'}), tab = await context.newPage(), wrong = []; tab.setDefaultTimeout(0)
if (does('start')) await tab.addInitScript(() => { window.bar = []; const look = () => { const e = document.querySelector('#load i i'); if (e) bar.push(+new DOMMatrix(getComputedStyle(e).transform).a.toFixed(3)); if (!window.lap) requestAnimationFrame(look) }; requestAnimationFrame(look) })
await tab.addInitScript(hook); await tab.addInitScript(c => { window.paused = true; window.counting = c; window.gpu.mode = 'start' }, +does('paint'))
tab.on('console', m => { if (m.type() !== 'log' && !/GL Driver|GPU stall/.test(m.text())) { wrong.push(m.text().slice(0, 300)); console.log(m.text().slice(0, 300)) } }); tab.on('pageerror', e => { wrong.push(e.message); console.log(e.message, (e.stack ?? '').slice(0, 300)) })
const cdp = await context.newCDPSession(tab); await cdp.send('Performance.enable', {timeDomain: 'threadTicks'}) // the time our program itself had, whatever else the machine is doing
const cpu = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value * 1000
const t0 = Date.now(); await tab.goto(s.url); await tab.waitForFunction(() => window.lap || !document.getElementById('fail').hidden, null, {timeout: 120000}); console.log(`up after ${((Date.now() - t0) / 1000).toFixed(1)} s`)

const early = await cpu(); if (!await tab.evaluate(() => !!window.lap)) { console.log('The page did not start.\n' + wrong.join('\n')); process.exit(1) }
await tab.evaluate(async () => {
  gpu.mode = 'dry'; lap.world.steady.on = true; window.nap = ms => new Promise(r => setTimeout(r, ms)); window.idle = async () => { const t = performance.now(); while (lap.busy) { await nap(5); if (performance.now() - t > 90000) throw new Error('stuck on the way') } }
  const w = lap.world, r = w.renderer
  /** Puts you somewhere and looks round. `at` is metres round the lap or [x, z, degrees], h how high above the ground. */
  window.stand = async at => {
    await idle(); if (at.length) { if (!lap.run.free) lap.explore(); await idle(); lap.goTo(at[0], at[1], '', at[2] / 57.2958) } else if (lap.run.free) { lap.rejoin(); await idle(); lap.travel(at) } else lap.travel(at)
    await idle(); lap.go?.(false); for (let i = 0; i < 8; i++) lap.update(.1)
  }
  window.look = turn => { const {run} = lap, yaw = run.yaw; if (run.free) run.yaw += turn / 57.2958; run.look = turn / 57.2958; run.tilt = -.03; for (let i = 0; i < 2; i++) lap.update(.05); w.settle(); run.yaw = yaw; return w.stats() }
  await idle(); lap.begin(lap.club.people.find(p => p.with.length)); await idle()
  /** What a view is made of: strokes and triangles by who asked for them, in the picture itself and in the mirror. */
  const names = new Map(), S = w.stage, call = (o, n) => o && names.set(o, n); S.forest.kinds.forEach(k => { for (const n of ['near', 'full', 'far', 'some', 'few']) call(k[n].mesh, 'tree ' + n) }); call(S.forest.flat.mesh, 'tree picture'); S.plants.swarms.forEach(s => s.levels.forEach((l, i) => call(l.mesh, `${s.kind} ${i}`)))
  const nameOf = window.nameOf = o => { if (names.has(o)) return names.get(o); if (o === S.forest.far?.mesh) return 'tree far picture'; const up = []; for (let p = o; p?.parent; p = p.parent) if (p.name) up.unshift(p.name); return (up.join('/') || o.type) + ' ' + o.geometry.attributes.position?.count + (o.geometry.isInstancedBufferGeometry ? ' x' + o.geometry.instanceCount : '') }
  window.split = turn => { const out = {}, was = r.renderBufferDirect; r.renderBufferDirect = function (c, sc, g, m, o, gr) { const b = r.info.render.triangles; was.call(this, c, sc, g, m, o, gr); const k = (sc === S.shade ? 'shade ' : w.U.reflecting.value ? 'mirror ' : '') + nameOf(o), e = out[k] ??= [0, 0]; e[0]++; e[1] += r.info.render.triangles - b }; const s = look(turn); r.renderBufferDirect = was; return {...s, split: Object.entries(out).sort((a, b) => b[1][1] - a[1][1])} }
  window.places = {lawn: [-770, -560, 200], reeds: 1290, hide: [-20, 60, 90], road: 300, town: 7300}
})
const part = (opt('half') ?? '1/1').split('/').map(Number), mine = (_, i) => i % part[1] === part[0] - 1, fails = [], limit = (name, v, most) => { if (v > most) fails.push(`${name}: ${v} is over ${most}`) }, M = n => (n / 1e6).toFixed(2), table = {}
if (does('views')) {
  const spots = [...Array.from({length: Math.floor(8100 / +opt('step', 100))}, (_, i) => i * opt('step', 100) + 20)].filter(mine), all = []
  for (const at of spots) all.push(...await tab.evaluate(async at => { await stand(at); return [0, 180].map(turn => ({at, turn, ...look(turn)})) }, at))
  const by = k => [...all].sort((a, b) => b[k] - a[k]), mid = k => by(k)[all.length >> 1][k]; for (const k of ['calls', 'triangles']) { console.log(`${k}: middle ${mid(k)}, worst ${by(k).slice(0, 10).map(v => `${v.at}${v.turn ? ' back' : ''} ${k === 'calls' ? v.calls : M(v.triangles)}`).join(', ')}`); limit(k, by(k)[0][k], BUDGET[k]) }
  table.views = all; console.log(`missing ground in ${all.filter(v => v.missing).length} of ${all.length} views`)
}
if (does('split')) for (const at of (opt('at', '5720,6320')).split(',')) { const v = await tab.evaluate(async ([at, back]) => { await stand(at); return split(back ? 180 : 0) }, [parseFloat(at), at.endsWith('b')]); console.log(`\n${at}: ${v.calls} calls, ${M(v.triangles)} million`); for (const [k, [c, n]] of v.split.slice(0, +opt('top', 40))) console.log(`  ${String(c).padStart(4)} ${String(Math.round(n)).padStart(8)}  ${k}`); console.log('  the rest', v.split.slice(+opt('top', 40)).reduce((s, e) => s + e[1][0], 0), 'calls') }
if (does('paint')) for (const at of opt('at', '320,1290,3300,5620b,6420,7220,7820').split(',').filter(mine)) {
  const v = await tab.evaluate(async ([at, back, who]) => {
    await stand(at); look(back ? 180 : 0); const {renderer: r, scene, camera} = lap.world, gl = r.getContext(), t = lap.world.target.clone(); t.setSize(innerWidth / 2 | 0, innerHeight / 2 | 0); t.texture.type = 1009; const px = new Uint8Array(t.width * t.height * 4), out = {}, sum = () => { gl.readPixels(0, 0, t.width, t.height, gl.RGBA, gl.UNSIGNED_BYTE, px); let n = 0; for (let i = 0; i < px.length; i += 4) n += px[i]; return n / 4 / (px.length / 4) }
    let was = 0; const old = r.renderBufferDirect; if (who) r.renderBufferDirect = function (c, sc, g, m, o, gr) { old.call(this, c, sc, g, m, o, gr); const n = sum(), k = nameOf(o); out[k] = (out[k] ?? 0) + n - was; was = n }
    gpu.mode = 'count'; r.setRenderTarget(t); r.setClearColor(0, 0); r.clear(); r.render(scene, camera); const n = sum(); r.setRenderTarget(null); gpu.mode = 'dry'; r.renderBufferDirect = old; let most = 0; for (let i = 0; i < px.length; i += 4) most = Math.max(most, px[i] / 4); t.dispose(); return {n, most, out: Object.entries(out).sort((a, b) => b[1] - a[1])}
  }, [parseFloat(at), at.endsWith('b'), args.includes('--who')]); (table.paint ??= {})[at] = v; console.log(`${at}: each dot worked out ${v.n.toFixed(2)} times, at most ${v.most}`); limit('paint at ' + at, +v.n.toFixed(2), BUDGET.paint); for (const [k, n] of v.out.slice(0, +opt('top', 14))) console.log(`   ${n.toFixed(2)}  ${k}`)
}
const spread = a => { const s = [...a].sort((p, q) => p - q); return [s[s.length >> 1], s[Math.floor(s.length * .95)], s.at(-1)].map(v => +v.toFixed(2)) }
if (does('start')) { const v = await tab.evaluate(() => ({ms: lap.world.ms, all: performance.now(), warm: window.warmed, made: gpu.made})); table.start = v; console.log(Object.entries(v.ms).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n.toFixed(0)}`).join(', '), '\nmilliseconds in all', Object.values(v.ms).reduce((a, b) => a + b, 0).toFixed(0), 'by the clock;', early.toFixed(0), 'of processor on the thread of the page until it is up;', v.made, 'programs'); v.cpu = early }
if (does('start')) { const seen = await tab.evaluate(() => bar), back = seen.findIndex((f, i) => i && f < seen[i - 1] - .002); console.log(`the bar in ${seen.length} pictures: ${seen.filter((_, i) => i % Math.ceil(seen.length / 14) === 0).map(f => Math.round(f * 100)).join(' ')}`); if (back > 0 || seen.length < 20) fails.push(`the bar goes back in picture ${back}: ${seen.slice(Math.max(0, back - 2), back + 2)}`) }
if (does('start')) { // the squares it needs have to be the ones it asks for beforehand
  const file = join(dirname(fileURLToPath(import.meta.url)), '../data/opening.json'), need = (await tab.evaluate(() => [...lap.used])).map(k => [...k.match(/\d+/g).map(Number), statSync(join(dirname(file), 'world', k)).size]), has = JSON.parse(readFileSync(file, 'utf8')), key = l => l.map(f => f.slice(0, 2).join()).sort().join(' ')
  if (args.includes('--write')) { writeFileSync(file, `[${need.map(f => JSON.stringify(f)).join(',\n')}]\n`); console.log(`data/opening.json: ${need.length} squares, ${M(need.reduce((s, f) => s + f[2], 0))} million bytes. Build again.`) } else if (key(need) !== key(has)) fails.push('data/opening.json is out of date: node tools/load.mjs start --write')
}
if (does('run')) for (const cars of opt('cars', '0').split(',').map(Number)) for (const [name, at] of [['the woods', 5400], ['the road', 130], ['the reeds', 1290]].filter(mine)) {
  await tab.evaluate(at => stand(at), at); const who = args.includes('--who'); if (who) { await cdp.send('HeapProfiler.enable'); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', {interval: 500}); await cdp.send('HeapProfiler.startSampling', {samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true}); await cdp.send('Profiler.start') }
  const had = await cpu(), v = await tab.evaluate(async ([at, cars, n]) => {
    const {world: w, run} = lap, S = w.stage, parts = {}, T = () => performance.now(), time = (o, k, name) => { const f = o[k]; if (!f || f.timed) return; o[k] = function (...a) { const t = T(), r = f.apply(this, a); parts[name].now += T() - t; return r }; o[k].timed = true; parts[name] ??= {now: 0, all: []} }
    for (const k in S) if (S[k] && typeof S[k] === 'object') { time(S[k], 'update', k); time(S[k], 'lists', k + ' lists') } time(S.bunch, 'tell', 'bunch tell'); time(w.W.ground, 'roll', 'ground'); time(S.shadow, 'follow', 'shadow columns'); time(w.renderer, 'render', 'three.js, all passes'); time(lap, 'update', 'the game'); time(w, 'render', 'the picture')
    if (cars) { // as many more of the parked cars, all driving: like those they go to the graphics chip by the kind, not one by one
      const {parked} = S.town, stood = window.stood = parked.list.length;
      const all = window.fleet = [], roads = Object.values(w.W.lap.props).filter(l => Array.isArray(l) && Array.isArray(l[0]) && l.length > 1 && l[0].length === 2), lines = roads.map(l => { const at = [0]; for (let i = 1; i < l.length; i++) at.push(at[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); return {l, at, long: at.at(-1)} }).filter(q => q.long > 40)
      for (let i = 0; i < cars; i++) { const g = {...parked.list[i % stood]}, q = lines[i % lines.length]; parked.list.push(g); all.push({g, q, s: (i * 37.7) % q.long, side: i % 2 ? 1 : -1, v: 9 + i % 7}) }
      window.driveAll = dt => { for (const c of all) { c.s = (c.s + c.v * dt) % c.q.long; const {l, at} = c.q; let i = 1; while (at[i] < c.s) i++; const f = (c.s - at[i - 1]) / (at[i] - at[i - 1]), dx = l[i][0] - l[i - 1][0], dz = l[i][1] - l[i - 1][1], k = Math.hypot(dx, dz), x = l[i - 1][0] + dx * f - dz / k * 1.8 * c.side, z = l[i - 1][1] + dz * f + dx / k * 1.8 * c.side; c.g.x = x; c.g.y = w.W.floor(x, z); c.g.z = z; c.g.turn = Math.atan2(dz * c.side, dx * c.side) } parked.lists(w.camera) }; window.driveAll(0)
    }
    const own = [], bytes = [], heap = [], calls = [], tri = [], made = gpu.made; let miss = 0
    for (let k = -30; k < n; k++) {
      await nap(6); for (const p of Object.values(parts)) p.now = 0; gpu.bytes = 0; run.v = 24; const h = performance.memory.usedJSHeapSize, t = T(); window.driveAll?.(1 / 60); lap.update(1 / 60); w.render(1 / 60); const ms = T() - t, g = performance.memory.usedJSHeapSize - h; if (k < 0) continue
      own.push(ms); bytes.push(gpu.bytes); if (g > 0) heap.push(g); const s = w.stats(); calls.push(s.calls); tri.push(s.triangles); miss += s.missing > 0; for (const p of Object.values(parts)) p.all.push(p.now)
    }
    if (window.driveAll) S.town.parked.list.length = window.stood; window.driveAll = null
    return {own, bytes, heap, calls, tri, miss, made: gpu.made - made, parts: Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, p.all]))}
  }, [at, cars, +opt('frames', 300)])
  if (who) { // names, if the build kept them: which functions take the time, and which leave garbage
    const {profile: {nodes, samples, timeDeltas}} = await cdp.send('Profiler.stop'), {profile: {head}} = await cdp.send('HeapProfiler.stopSampling'), took = new Map(), left = new Map(), n = +opt('frames', 300) + 30, id = new Map(nodes.map(q => [q.id, q])), key = c => `${c.functionName || '?'} :${c.lineNumber + 1}`, add = (m, k, v) => m.set(k, (m.get(k) ?? 0) + v), list = (m, k, u) => console.log(u, [...m].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([f, v]) => `${f} ${(v / k / n).toFixed(2)}`).join(', '))
    samples.forEach((s, i) => add(took, key(id.get(s).callFrame), timeDeltas[i])); const walk = q => { add(left, key(q.callFrame), q.selfSize); q.children.forEach(walk) }; walk(head); list(took, 1000, 'ms a frame:'); list(left, 1024, 'KB a frame:')
  }
  const mean = (await cpu() - had) / (+opt('frames', 300) + 30), own = spread(v.own), bytes = spread(v.bytes), heap = spread(v.heap); console.log(`\n${name}${cars ? `, ${cars} cars` : ''}: our own work ${own.join(' / ')} ms (middle / worst 5% / longest), ${mean.toFixed(2)} ms of processor a frame, sent ${bytes.map(b => (b / 1024).toFixed(0)).join(' / ')} KB, garbage ${heap.map(b => (b / 1024).toFixed(0)).join(' / ')} KB a frame, ${spread(v.calls).join(' / ')} calls, ${spread(v.tri).map(M).join(' / ')} million triangles, ${v.made} programs made, ground missing in ${v.miss} frames`)
  for (const [k, a] of Object.entries(v.parts).map(([k, a]) => [k, spread(a)]).sort((a, b) => b[1][1] - a[1][1]).slice(0, +opt('top', 16))) console.log(`   ${a.map(n => n.toFixed(2).padStart(6)).join(' ')}  ${k}`)
  table['run ' + name + (cars || '')] = {own, mean, bytes, heap}; if (!cars) { limit(name + ', processor a frame', +mean.toFixed(2), BUDGET.js); limit(name + ', bytes sent', bytes[1], BUDGET.bytes) } limit(name + ', programs made on the way', v.made, BUDGET.compiled)
}
if (does('look')) for (const at of opt('at', '320,1290,3300,5620b,6420,7220,7820').split(',').filter(mine)) { // pictures, to lay two builds side by side
  const url = await tab.evaluate(async ([at, back]) => { await stand(at); gpu.mode = 'real'; look(back ? 180 : 0); const {world: w} = lap; for (let i = 0; i < 3; i++) w.render(0); const u = w.renderer.domElement.toDataURL('image/jpeg', .92); gpu.mode = 'dry'; return u }, [parseFloat(at), at.endsWith('b')])
  mkdirSync(opt('out', '/tmp/look'), {recursive: true}); writeFileSync(join(opt('out', '/tmp/look'), at + '.jpg'), Buffer.from(url.split(',')[1], 'base64')); console.log(at, ((Date.now() - t0) / 1000).toFixed(0), 's')
}
if (does('meter')) { // the readout, the speed test, and that no step of the pacer can be seen
  const out = opt('out', '/tmp/look'), snap = n => tab.screenshot({path: join(out, n + '.png')}); mkdirSync(out, {recursive: true})
  const steps = await tab.evaluate(async () => { await stand(1290); const {world: w, pacer} = lap, gl = w.renderer.getContext(), made = [gpu.made, w.renderer.info.memory.textures], all = [], shots = [], c = document.createElement('canvas'), q = c.getContext('2d', {willReadFrequently: true}); c.width = 96; c.height = 208; const grab = () => { for (let i = 0; i < 5; i++) w.render(0); q.drawImage(w.renderer.domElement, 0, 0, 96, 208); return q.getImageData(0, 0, 96, 208).data }
    gpu.mode = 'real'; look(0); let was = grab(); for (const n of [0, 3, 6, 9, 12, 15, 18, 20]) { pacer.set(n); const now = grab(); if (n % 9 === 0 || n === 20) shots.push([n, w.renderer.domElement.toDataURL('image/jpeg', .92)]); let d = 0; for (let i = 0; i < now.length; i++) d += Math.abs(now[i] - was[i]); all.push([n, w.steady.size.x, +(d / now.length).toFixed(2), gl.getError()]); was = now } pacer.set(0); gpu.mode = 'dry'; return {shots, all, programs: gpu.made - made[0], textures: w.renderer.info.memory.textures - made[1]} })
  for (const [n, u] of steps.shots) writeFileSync(join(out, `step-${n}.jpg`), Buffer.from(u.split(',')[1], 'base64'))
  console.log('step, dots across, mean change of a dot (of 255), error:', JSON.stringify(steps.all), `${steps.programs} programs and ${steps.textures} textures made`); if (steps.programs || steps.textures) fails.push('a step of the pacer makes something anew'); for (const [n, , d, e] of steps.all) { limit(`step ${n}, change`, d, 4); if (e) fails.push(`step ${n}: GL error ${e}`) }
  await tab.evaluate(() => { window.paused = false; document.getElementById('set').hidden = false; lap.meter.button.click(); document.getElementById('speed').scrollIntoView() }); await tab.waitForFunction(() => document.getElementById('readout').textContent.length > 9); console.log(await tab.evaluate(() => document.getElementById('readout').textContent)); await snap('panel')
  await tab.evaluate(() => { window.paused = true; lap.meter.show(false); document.getElementById('speed').click() }); await tab.waitForFunction(() => document.querySelector('.report'), null, {timeout: 150000}); console.log(await tab.evaluate(() => document.querySelector('.report textarea').value)); await snap('report'); await tab.evaluate(() => { [...document.querySelectorAll('.report button')][1].click() })
}
if (opt('json')) writeFileSync(opt('json'), JSON.stringify({...existsSync(opt('json')) ? JSON.parse(readFileSync(opt('json'), 'utf8')) : {}, ...table}))
for (const w of new Set(wrong)) fails.push(w); await browser.close(); s.close(); console.log(fails.length ? 'FAILED\n  ' + fails.join('\n  ') : 'within budget', `${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(fails.length ? 1 : 0)
