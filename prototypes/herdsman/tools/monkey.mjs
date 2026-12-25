// Somebody who presses anything, in the real page: laps without a picture, by the real buttons, as many as you like. After every press all that is kept about the lap is
// checked, and every so often the lap is put down and picked up again. At the end of each there must be a way to the end card.
//   node tools/monkey.mjs [--laps=40] [--from=0] [--seconds=50]      needs a build, and Playwright; it stops by itself after so many seconds
//   node tools/monkey.mjs --saves           only the broken, old, half-written and hostile saves
import {createRequire} from 'node:module'
import {serve} from './serve.mjs'
import {SAVES} from '../tests/saves.mjs'
const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')).map(([k, v]) => [k, v ?? true])), {chromium} = createRequire(import.meta.url)('playwright'), t0 = Date.now(), faults = []
const site = await serve(), b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), p = await (await b.newContext({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true, reducedMotion: 'reduce'})).newPage()
p.setDefaultTimeout(170000); p.on('pageerror', e => faults.push('page: ' + e.message + (e.stack ?? '').split('\n').slice(1, 3).join(' |'))); p.on('console', m => { if (m.type() === 'error') faults.push('console: ' + m.text().slice(0, 200)) })
// The page opens on a hostile save, too.
await p.addInitScript(() => { window.paused = true; if (!localStorage.length) { localStorage.setItem('lap-progress', '{"who":"x","s":1e999,"ran":[["a"]],"passed":'); localStorage.setItem('lap-runner', '<img>'); localStorage.setItem('lap-lever', '{}') } })
await p.goto(site.url); await p.waitForFunction(() => window.lap)
await p.evaluate(() => {
  const {world, run, club} = lap, $ = q => document.querySelector(q), nap = () => new Promise(r => setTimeout(r, 0)); world.settle = () => {}; world.bring = async () => {}; world.resize = () => {}
  const seen = e => !!e && !e.closest('[hidden]') && !e.disabled && e.getClientRects().length > 0 && !e.closest('#title.gone')
  const dice = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const M = window.M = {bad: [], seen, nap, $, metres: 0, presses: 0, doing: '', wrong(what) { const w = `${M.doing}: ${what}`; if (M.bad.length < 40) M.bad.push(w) },
    async idle() { for (let k = 0; lap.busy; k++) { await new Promise(r => setTimeout(r, 4)); if (k > 3000) throw new Error('busy for ever') } },
    /** Some steps of the game, and what must be true after each. */
    go(n, dt = .2) { for (let i = 0; i < n && !lap.busy; i++) { const was = run.s; lap.update(dt); if (run.mode === 'run') M.metres += Math.max(0, run.s - was); if (!(Number.isFinite(run.s) && run.s >= lap.START && run.s <= lap.goal() + .01)) M.wrong('somewhere at ' + run.s); if (![world.camera.position.x, world.camera.position.y, world.camera.position.z].every(Number.isFinite)) M.wrong('the eye is nowhere') } },
    before: null,
    check() {
      const t = lap.trip, names = new Set(lap.plan.map(q => q.person.name)), kinds = new Set(world.targets.map(q => q.id)); for (const k of ['seen', 'passed', 'read', 'said', 'been']) if (new Set(t[k]).size !== t[k].length) M.wrong(`${k} counts something twice`); for (const k of ['passed', 'read']) for (const n of t[k]) if (!names.has(n)) M.wrong(`${k} knows somebody without a sign`); for (const k of t.seen) if (!kinds.has(k)) M.wrong('saw what is not there: ' + k); for (const n of t.read) if (!t.passed.includes(n)) M.wrong('read a sign but never passed it')
      if (M.before?.trip === t) for (const k of ['seen', 'passed', 'read', 'said', 'been']) if (t[k].length < M.before[k]) M.wrong(`${k} went from ${M.before[k]} to ${t[k].length}`); M.before = {trip: t, ...Object.fromEntries(['seen', 'passed', 'read', 'said', 'been'].map(k => [k, t[k].length]))}
      if (!['run', 'there', 'sign', 'finale', 'end', 'free', 'title'].includes(run.mode)) M.wrong('mode ' + run.mode); if (run.free !== (run.mode === 'free') && run.mode !== 'sign') M.wrong(`free is ${run.free} in ${run.mode}`)
      if (!lap.busy && run.mode !== 'title' && ![...document.querySelectorAll('button')].some(seen)) M.wrong('nothing left to press')
      if (!$('#end').hidden && !run.ended) M.wrong('the end card before the end')
    },
    /** Puts the lap down and picks it up again, and nothing may be gone or doubled. */
    async again(who) {
      dispatchEvent(new Event('pagehide')); const text = localStorage.getItem('lap-progress:' + who), t = lap.trip, s = run.s, had = JSON.stringify([t.seen, t.passed, t.read, t.said, t.been, t.book, t.ran, t.skipped]), pace = run.pace; if (!who || run.ended || run.free && !t.waits) return; if (!text) { M.wrong('nothing was saved'); return }
      if (JSON.parse(text).who !== who) { M.wrong('saved for somebody else'); return } await M.title(); const q = lap.trip; await M.pick(who); if (!/^Carry on/.test($('#start').textContent)) { M.wrong('no way to carry on'); return } $('#start').click(); await nap(); await M.idle(); const n = lap.trip
      if (JSON.stringify([n.seen, n.passed, n.read, n.said, n.been, n.book, n.ran, n.skipped]) !== had) M.wrong('not the same lap after it was put down: ' + [had.length, JSON.stringify([n.seen, n.passed, n.read, n.said, n.been, n.book, n.ran, n.skipped]).length]); if (Math.abs(run.s - s) > 1.6 || run.pace !== pace) M.wrong(`put down at ${s}, picked up at ${run.s}`); M.before = null
    },
    async title() { for (const id of ['print', 'camera']) if (!$('#' + id).hidden) $(id === 'print' ? '#p-close' : '#c-close').click(); if (!$('#end').hidden) $('#end-look').click(); if (!$('#book').hidden) $('#book .close').click(); await M.idle(); if (run.mode === 'title') return; if ($('#log').hidden) $('#b-log').click(); $('#change').click(); await nap(); await M.idle(); if (run.mode !== 'title') M.wrong('no title after changing runners') },
    async pick(who) { const c = who ? [...document.querySelectorAll('#names button')].find(q => q.dataset.name === who) : $('#guest'); c.click() },
    /** One lap by somebody who presses anything. */
    async lap(seed) {
      const R = dice(seed * 7919 + 1), who = R() < .15 ? null : club.people[Math.floor(R() * club.people.length)].name, hist = []; M.doing = `lap ${seed}`; await M.title(); await M.pick(who); M.before = null; const first = R() < .15 ? '#roam' : seen($('#over')) ? '#over' : '#start'; $(first).click(); await nap(); await M.idle()
      for (let k = 0, n = 10 + R() * 40; k < n; k++) {
        const can = [...document.querySelectorAll('button,#knob')].filter(e => seen(e) && !['shutter', 'p-save', 'change', 'over', 'b-sound'].includes(e.id)), r = R(); let did = 'waits'
        if (r < .5 && can.length) { const w = can.map(e => e.closest('#prompts,#replies') ? 6 : e.closest('#places') ? .12 : e.closest('#chart') ? .3 : 1.5); let a = R() * w.reduce((x, y) => x + y, 0), i = 0; while ((a -= w[i]) > 0 && i < can.length - 1) i++; did = can[i].id || can[i].textContent.slice(0, 24); can[i].click(); M.presses++; if (R() < .15) can[i].click() }
        else if (r < .62) { const t = world.targets[Math.floor(R() * world.targets.length)]; if (t && run.mode !== 'title') { run.target = t; did = 'spots ' + t.id; lap.spot(); run.target = t; lap.spot() } }
        else if (r < .72) { const key = ['Space', 'KeyW', 'Escape', 'KeyM', 'KeyE', 'KeyN', 'KeyQ', 'KeyF', 'Digit1', 'Digit3', 'ArrowLeft'][Math.floor(R() * 11)]; did = key; for (const e of ['keydown', 'keyup']) dispatchEvent(Object.assign(new KeyboardEvent(e, {code: key, bubbles: true}))) }
        else if (r < .75) { did = 'put down'; await M.idle(); M.go(1, .01); await M.again(lap.me?.name) } else if (run.mode === 'run' && !run.go && R() < .8 && seen($('#run'))) { $('#run').click(); did = 'runs' }
        hist.push(did); M.doing = `lap ${seed}, ${hist.slice(-4).join(' > ')}`; await nap(); await M.idle(); M.go(Math.floor(R() * R() * 160), [.05, .2, .2, .06][Math.floor(R() * 4)]); await M.idle(); M.check()
      }
      M.doing = `lap ${seed}, to the end after ${hist.slice(-4).join(' > ')}`; await M.end(R)
    },
    /** From wherever that left us, by the buttons alone, to the end card. */
    async end(R) {
      for (let k = 0; k < 400; k++) {
        await M.idle(); if (seen($('#end'))) return; const q = t => [...document.querySelectorAll('#prompts button')].find(e => seen(e) && t.test(e.textContent)), log = seen($('#log'))
        const next = seen($('#print')) ? $('#p-close') : seen($('#camera')) ? $('#c-close') : log && run.free ? $('#other') : log ? $('#log .close') : seen($('#book')) ? $('#book .close') : run.free ? $('#corner') : q(/^Finish$/) ?? q(/^(Back|Off)/) ?? (run.mode === 'finale' ? q(/speech/i) ? null : document.querySelector('#prompts button') : null) ?? (seen($('#replies button')) ? $('#replies button') : run.mode === 'run' && !run.go ? $('#run') : seen($('#skip')) && R() < .5 ? $('#skip') : null)
        if (next) next.click(); await nap(); await M.idle(); M.go(30); M.check()
      } M.wrong(`no way to the end from ${run.mode} at ${run.s}, busy ${lap.busy}, ended ${run.ended}`)
    },
    /** A save that somebody else wrote. */
    async save(name, make) { const who = club.people[3].name; M.doing = 'save ' + name; await M.title(); localStorage.removeItem('lap-progress:' + who); localStorage.setItem('lap-progress', make.replaceAll('$WHO', who)); await M.pick(club.people[5].name); await M.pick(who); ($('#start')).click(); await nap(); await M.idle(); M.before = null; M.go(60); $('#run').click(); M.go(60); M.check(); $('#b-log').click(); await nap(); $('#log .close').click(); $('#skip').click(); await nap(); await M.idle(); M.go(20); M.check(); await M.end(() => .1); for (const d of document.querySelectorAll('#end-facts dd')) if (/undefined|NaN|null/.test(d.textContent)) M.wrong('the end card says ' + d.textContent) }
  }
})
let laps = 0; const run = async (f, a, what) => { let r; const late = new Promise(done => { r = setTimeout(() => done('late'), 40000) }); try { if (await Promise.race([p.evaluate(f, a), late]) === 'late') { faults.push(`${what}: the page hangs`); return false } } catch (e) { faults.push(`${what}: ${e.message.split('\n').slice(0, 3).join(' ')}`) } finally { clearTimeout(r) } return true }
let on = true; if (opt.saves || !opt.from) for (const [name, text] of Object.entries(SAVES)) if (on) on = await run(([n, t]) => M.save(n, t), [name, text], 'save ' + name)
const up = Date.now(); if (!opt.saves) for (let s = +(opt.from ?? 0); on && laps < +(opt.laps ?? 40) && Date.now() - up < +(opt.seconds ?? 50) * 1000; s++) { on = await run(s => M.lap(s), s, 'lap ' + s); laps++ }
const got = on ? await p.evaluate(() => ({bad: M.bad, km: M.metres / 1000, presses: M.presses})) : {bad: [], km: 0, presses: 0}; await b.close(); site.close(); faults.push(...got.bad)
console.log(`${faults.length ? '✗' : '✓'} ${laps} laps, ${got.presses} presses, ${got.km.toFixed(0)} km run, ${Object.keys(SAVES).length} saves (${Math.round((up - t0) / 1000)} s to get up, ${Math.round((Date.now() - up) / 1000)} s)`); for (const f of [...new Set(faults)].slice(0, 40)) console.log('   ' + f); process.exit(faults.length ? 1 : 0)
