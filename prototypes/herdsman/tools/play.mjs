// Plays the whole lap in fast time and checks it, as a member, as the narrator (on their own lap somebody else does the talking) and as
// a guest, on a phone and on a desk. Build first (node build.mjs), then:
//   node tools/play.mjs                    everything, two laps at a time
//   node tools/play.mjs phone member       one lap; add --shots=some/folder to keep a picture of each step
//   node tools/play.mjs narrow             does every line and every panel fit a phone 320 dots wide?
// Needs Playwright with Chromium. It is not in package.json because nothing else here uses it.
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
const SIZES = {phone: [390, 844], desk: [1280, 800], narrow: [320, 568]}, KINDS = ['member', 'narrator', 'guest'], words = process.argv.slice(2).filter(a => !a.startsWith('--')), shots = process.argv.find(a => a.startsWith('--shots='))?.slice(8), me = fileURLToPath(import.meta.url)
const page = process.argv.find(a => a.startsWith('--page='))?.slice(7) ?? fileURLToPath(new URL('../dist/index.html', import.meta.url))

if (!words.length) { // everything
  const jobs = [...['phone', 'desk'].flatMap(s => KINDS.map(k => [s, k])), ['narrow']]; let bad = 0
  const work = async () => { for (let j; j = jobs.shift();) bad += await new Promise(done => { let out = ''; const p = spawn(process.execPath, [me, ...j, ...process.argv.slice(2)]); p.stdout.on('data', d => { out += d }); p.stderr.on('data', d => { out += d }); p.on('close', c => { process.stdout.write(out); done(c ? 1 : 0) }) }) }
  await Promise.all([work(), work()]); process.exit(bad ? 1 : 0)
}

const [size, kind = 'member'] = words, [width, height] = SIZES[size], {chromium} = createRequire(import.meta.url)('playwright'), t0 = Date.now(), faults = [], notes = []
const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
// A member's lap runs with every movement on. The others ask for less motion, which is quicker and has to work as well.
const context = await browser.newContext({viewport: {width, height}, hasTouch: size !== 'desk', isMobile: size !== 'desk', reducedMotion: kind === 'member' ? 'no-preference' : 'reduce'})
await context.addInitScript(() => {
  window.paused = true; const nap = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q), seen = e => !!e && !e.closest('[hidden]') && e.getClientRects().length > 0
  const T = window.T = {nap, $, seen,
    /** Runs until something is true. A second of the lap takes about a hundredth of a second. */
    async till(f, what, limit = 400) { for (let t = 0; !f(); ) { if (lap.busy) await nap(20); else { for (let i = 0; i < 40 && !f() && !lap.busy; i++, t += .05) { lap.update(.05); if (lap.radio.asked) { const b = $('#replies button'); T.asked = (T.asked ?? 0) + 1; b.click() } } await nap(0) } if (t > limit) throw new Error('waited too long for ' + what) } },
    async free() { while (!window.lap || lap.busy) await nap(20) }, prompt: text => [...document.querySelectorAll('#prompts button')].find(b => b.textContent.includes(text) && seen(b)),
    /** Anything that sticks out of its box or off the side of the screen. */
    fits(where) {
      const out = [], W = innerWidth; if (document.documentElement.scrollWidth > W) out.push(`${where}: the page is wider than the screen`)
      for (const e of document.querySelectorAll('button,h1,h2,h3,p,dt,dd,b,small,span')) { if (!seen(e) || e.closest('#title.gone, #ring') || !e.textContent.trim()) continue; const r = e.getBoundingClientRect(), name = `${where}: “${e.textContent.trim().slice(0, 40)}”`; if (r.left < -1 || r.right > W + 1) out.push(name + ' runs off the side'); else if (e.tagName === 'BUTTON' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2)) out.push(name + ' does not fit its button') }
      const rows = ['#drive', '#low', '.go'].map($).filter(e => seen(e) && !e.closest('#title.gone')); for (const e of rows) if (e.getBoundingClientRect().bottom > innerHeight + 1) out.push(`${where}: ${e.id || e.className} runs off the bottom`)
      return out
    }}
})
const p = await context.newPage(); p.setDefaultTimeout(60000)
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning' && !/GL Driver|WebGL/.test(m.text())) faults.push('console: ' + m.text().slice(0, 300)) }); p.on('pageerror', e => faults.push('page: ' + e.message + (e.stack ?? '').split('\n').slice(1, 3).join(' |')))
if (shots) mkdirSync(shots, {recursive: true})
let n = 0; const look = async name => { faults.push(...await p.evaluate(w => T.fits(w), name)); if (shots) { await p.evaluate(() => lap.world.settle()); await p.screenshot({path: `${shots}/${size}-${kind}-${String(++n).padStart(2, '0')}-${name.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 80}) } }
const check = (ok, what) => { if (!ok) faults.push(what) }, run = (f, a) => p.evaluate(f, a)

const open = async () => { await p.goto('file://' + page); await p.waitForFunction(() => window.lap) }
await open(); const name = await run(kind => { const boss = lap.who(null); return (kind === 'guest' ? null : kind === 'narrator' ? lap.club.people.find(q => q.name === boss) : [...lap.club.people].sort((a, b) => b.runs - a.runs).find(q => q.name !== boss))?.name ?? '' }, kind)
const finish = async () => { await browser.close(); const who = size === 'narrow' ? 'narrow' : `${size} ${kind}`; console.log(`${faults.length ? '✗' : '✓'} ${who}: ${notes.join(', ')} (${Math.round((Date.now() - t0) / 1000)} s)`); for (const f of new Set(faults)) console.log('   ' + f); process.exit(faults.length ? 1 : 0) }
try {
  if (kind === 'narrator' && !name) { notes.push('nobody on the list tells this story, so nothing to play'); await finish() }
  if (size === 'narrow') await narrow(); else await wholeLap()
} catch (e) { faults.push(e.message.split('\n')[0]) }
await finish()

async function start() { if (name) { await p.click(`#names button[data-name="${name}"]`); await look('title'); await p.click('#start') } else await p.click('#guest'); await run(async () => { await T.nap(50); await T.free(); lap.update(.05) }) }

async function wholeLap() {
  check(await run(() => document.querySelectorAll('#names button').length === lap.club.people.length), 'a name is missing from the list'); await start()
  faults.push(...await run(() => { const out = new Set(); for (const m of [null, ...lap.club.people]) for (const [id, list] of Object.entries(lap.script(m, lap.club.people[0]))) { const t = lap.stops.find(s => s.id === id); if (t) for (const l of list) if (l.at < 1 || l.at > (t.id === lap.stops.at(-1).id ? t.end - t.start - 60 : t.end - t.start - 20)) out.add(`a line at ${l.at} m on “${id}” comes too late to be heard`) } return [...out] }))
  const stops = await run(() => lap.stops.map(s => s.id)), plan = await run(() => lap.plan.length), people = await run(() => lap.club.people.length); let read = 0
  faults.push(...await run(() => lap.stops.flatMap(t => t.signs.filter(g => g.s < t.start + 8 || g.s > t.end - 4).map(g => `the sign at ${g.s} on “${t.id}” is off the part you run (${t.start} to ${t.end})`))))
  if (stops.length === 6) check(plan === people, `${people - plan} people have no sign`)
  if (name) check(await run(() => lap.plan.some(q => q.person === lap.me)), 'you have no sign of your own')
  for (const [i, id] of stops.entries()) {
    check(await run(() => lap.at.id) === id, `expected to be at ${id}`); await look(id); await run(() => { if (!lap.run.go) document.querySelector('#run').click() })
    // Everything on this stretch, in the order you come to it.
    const things = await run(() => { const {world, run, junction} = lap, s = world.W.side; return [...world.signs.filter(g => g.person && g.s > run.s).map(g => ({s: g.s, name: g.person.name, call: g.person === lap.me ? 'your sign' : g.person.call})), ...s ? [{s: junction, side: s.kind, ask: s.ask ?? 'bird hide', back: s.back ?? 'Back to the trail'}] : []].sort((a, b) => a.s - b.s) })
    for (const t of things) {
      if (t.side) {
        await run(async t => { await T.till(() => T.prompt(t.ask), 'the turn-off'); T.prompt(t.ask).click(); await T.till(() => lap.run.mode === 'there', 'the end of the side path') }, t); await look(`${id} ${t.side}`)
        if (t.side === 'hide') { await run(() => T.prompt('logbook').click()); check(await run(() => T.seen(T.$('#page')) && T.$('#page').textContent.length > 80), 'the logbook is empty'); await look('logbook'); await run(() => T.$('#book .close').click()) }
        await run(async t => { T.prompt(t.back).click(); await T.till(() => lap.run.route === 'trail', 'the trail again') }, t); check(await run(() => lap.run.go), 'you stopped on the way back to the trail'); notes.push(t.side)
      } else {
        await run(async t => { await T.till(() => T.prompt(t.call), 'the sign of ' + t.call); T.prompt(t.call).click(); for (let k = 0; k < 24; k++) lap.update(.05) }, t); if (!read++ || t.call === 'your sign') await look('sign ' + (t.call === 'your sign' ? 'own' : 'first')); else faults.push(...await run(() => T.fits('a sign')))
        check(await run(t => T.seen(T.$('#page')) && T.$('#page h2').textContent.length > 0 && T.$('#page').textContent.length > 60, t), `the page of ${t.call} is empty`); await run(() => T.$('#book .close').click()); check(await run(() => lap.run.go && lap.run.mode === 'run'), `the run does not go on after reading ${t.call}`)
      }
    }
    if (i === 0) await placesAndPhoto()
    if (i === 1 || stops.length === 1) await resume()
    if (i < stops.length - 1) { await run(() => { if (!lap.run.go) document.querySelector('#run').click() }); if (i % 2) await run(async to => { await T.till(() => lap.at.id === to && !lap.busy, 'the next stretch') }, stops[i + 1]); else { await p.click('#skip'); await run(async () => { await T.nap(700) }); if (!i && shots) await p.screenshot({path: `${shots}/${size}-${kind}-map.jpg`, type: 'jpeg', quality: 80}); await run(() => T.free()) } check(await run(() => lap.run.go), 'you stopped between two stretches') }
  }
  await ending(); check(read === plan, `${read} of ${plan} signs were read`); notes.unshift(`${stops.length} stretches, ${read} signs`)
}

async function placesAndPhoto() {
  await p.click('#b-log'); await look('places'); const got = await run(() => ({rows: document.querySelectorAll('#places section').length, chips: document.querySelectorAll('.chips button:not(.spot)').length, been: document.querySelectorAll('.chips .been').length, plan: lap.plan.length, stops: lap.stops.length, passed: lap.trip.passed.length, said: document.querySelectorAll('#said p').length}))
  check(got.rows === got.stops && got.chips === got.plan, 'places does not list every stretch and sign'); check(got.been === got.passed && got.passed > 0, `places ticks ${got.been} signs, ${got.passed} were passed`); check(got.said > 0, 'nothing that was said is listed')
  // One tap on a name takes you to that sign.
  const goal = await run(async () => { const q = lap.plan.find(q => q.stop === lap.at); [...document.querySelectorAll('.chips button')].find(b => b.textContent === (q.person === lap.me ? 'You' : q.person.call)).click(); await T.nap(900); lap.update(.05); await T.free(); for (let k = 0; k < 8; k++) lap.update(.05); return !!T.prompt(q.person === lap.me ? 'your sign' : q.person.call) }); check(goal, 'a tap on a name in places does not take you to the sign')
  await p.click('#b-photo'); await look('camera'); await p.click('#shutter'); check(await run(async () => { const i = T.$('#print img'); await i.decode(); return T.seen(i) && i.naturalWidth > 400 }), 'no photo'); if (shots) await p.screenshot({path: `${shots}/${size}-${kind}-photo.jpg`, type: 'jpeg', quality: 80}); await p.click('#p-close'); await p.click('#c-close'); check(await run(() => T.seen(T.$('#drive'))), 'the buttons are gone after a photo')
}

async function resume() {
  const was = await run(() => { document.querySelector('#run').click(); for (let k = 0; k < 90; k++) lap.update(.05); dispatchEvent(new Event('pagehide')); return {id: lap.at.id, s: lap.run.s, passed: lap.trip.passed.length} }); await open()
  if (!name) { await start(); return run(async id => { await lap.travel(lap.stops.find(s => s.id === id), lap.stops.find(s => s.id === id).start) }, was.id) } // a guest starts afresh
  check(await run(n => T.$('#start').textContent.startsWith('Carry on') && T.$('#names [aria-checked=true]')?.dataset.name === n, name), 'the title does not offer to carry on'); await look('title again'); await p.click('#start'); await run(async () => { await T.nap(50); await T.free(); lap.update(.05) })
  const now = await run(() => ({id: lap.at.id, s: lap.run.s, passed: lap.trip.passed.length})); check(now.id === was.id && Math.abs(now.s - was.s) < 6 && now.passed === was.passed, `carried on at ${JSON.stringify(now)}, not ${JSON.stringify(was)}`)
  notes.push('carried on')
}

async function ending() {
  if (!await run(() => !!lap.run.finale)) { // until the last stretch is there, a stand-in for its last scene
    notes.push('stand-in for the last scene'); await run(() => { const {W, camera} = lap.world, at = W.END - 20, V = camera.position.constructor, spot = (s, y) => { const [x, z] = W.trail.at(s); return new V(x, W.floor(x, z) + y, z) }; lap.run.finale = {at, view: k => ({p: spot(at + 2 * k, 1.64), look: spot(at + 5, 1.7)}), set(k) { window.hugged = k }, dress() {}} })
  } else await run(() => { const {set} = lap.run.finale; lap.run.finale.set = k => { window.hugged = k; set?.(k) } })
  await run(async () => { if (!lap.run.go) document.querySelector('#run').click(); await T.till(() => lap.run.mode === 'finale', 'the last scene'); await T.nap(900); for (let k = 0; k < 30; k++) lap.update(.05) }); await look('last scene')
  const hug = await run(async () => { const words = lap.finale(lap.me); await T.till(() => T.prompt(words.hug), 'the hug', 90); T.prompt(words.hug).click(); return [words.hug, lap.radio.said.length] }); await run(async () => { await T.till(() => window.hugged === 1, 'the end of the hug', 14) }); await look('hug')
  await run(() => T.till(() => T.seen(T.$('#end')), 'the end card', 40)); await look('end card'); check(await run(() => T.$('#end-facts').textContent.includes(lap.trip.passed.length === lap.plan.length ? `All ${lap.plan.length}` : `${lap.trip.passed.length} of ${lap.plan.length}`)), 'the end card does not count the signs'); notes.push(`“${hug[0]}”`)
  await p.click('#end-look'); await run(() => lap.update(.05)); check(await run(() => !!T.prompt('Finish')), 'no way back to the end card'); await run(() => T.prompt('Finish').click()); await p.click('#again'); await run(async () => { await T.nap(50); await T.free() }); check(await run(() => lap.at === lap.stops[0] && !lap.trip.passed.length), 'running it again does not start afresh')
}

/** Every line that can be said, to everybody, in the smallest window there is. */
async function narrow() {
  await start(); await look('run'); let lines = 0
  const res = await run(() => { const out = [], {club, script, finale, detour, arrived, atSign} = lap, all = new Set(), flat = v => typeof v === 'string' ? all.add(v) : Array.isArray(v) ? v.forEach(flat) : null
    for (const m of [null, ...club.people]) { for (const list of Object.values(script(m, club.people[0]))) for (const l of list) { flat(l.say ?? []); flat(l.ask ?? []); for (const r of l.replies ?? []) flat(r.say) } const f = finale(m); flat([f.say, f.after]); for (const o of [detour, arrived]) for (const g of Object.values(o)) flat(g(m)) }
    T.$('#pop').hidden = false; const free = innerHeight - 88; for (const t of all) { T.$('#line').textContent = t; const r = T.$('#pop').getBoundingClientRect(); if (r.top < 88 || r.height > free * .62) out.push(`too long: “${t.slice(0, 70)}…”`); if (T.$('#line').scrollWidth > T.$('#line').clientWidth + 1) out.push('a word is too wide: ' + t.slice(0, 60)) }
    for (const list of Object.values(script(lap.me, club.people[0]))) for (const l of list) if (l.ask) { T.$('#line').textContent = l.ask; T.$('#replies').textContent = ''; for (const r of l.replies) { const b = document.createElement('button'); b.textContent = r.text; T.$('#replies').append(b) } out.push(...T.fits('a question')); if (T.$('#pop').getBoundingClientRect().top < 60) out.push('a question with its answers is too tall') } T.$('#replies').textContent = ''; T.$('#pop').hidden = true; return {out, lines: all.size} })
  faults.push(...res.out); lines = res.lines
  for (const g of await run(() => lap.club.people.map((_, i) => i))) faults.push(...await run(i => { const q = lap.club.people[i]; lap.page(q, lap.atSign(q, q === lap.me, lap.me)); T.$('#book').hidden = false; const o = T.fits('page ' + q.call); T.$('#book').hidden = true; return o }, g))
  await p.click('#b-log'); await look('places'); await p.click('#log .close'); await run(() => { document.querySelector('#skip').click() }); await p.waitForFunction(() => !T.$('#card').hidden); await look('map card'); await run(() => T.free()); notes.push(`${lines} lines fit`)
}
