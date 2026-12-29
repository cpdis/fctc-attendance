// Plays the page in fast time and checks it. The lap: as a member, as the narrator (on their own lap somebody else does the talking) and as a guest,
// on a phone and on a desk. The free run: off the path, into a fence, to the water, over the boardwalk, up the mound. Build first (node build.mjs), then:
//   node tools/play.mjs                    everything, two at a time
//   node tools/play.mjs phone member       one lap; add --shots=some/folder to keep a picture of each step
//   node tools/play.mjs free               going where you like; add `desk` for a mouse and keys, --half=a or --half=b for one half of it
//                                          (a lap has three: a without a stop, b and c stopping for everything)
//   node tools/play.mjs narrow             does every line and every panel fit a phone 320 dots wide?
// --name=Somebody plays the lap of that person: a few laps begin in their own way (see `starts` in src/story.js).
// With --blind it plays without drawing a thing, for a machine that is busy with something else.
// The page is served with the ground beside it. The test turns the clock itself and hardly draws, because here pictures are slow to make: a lap of
// a quarter of an hour goes by in a minute or two. Needs Playwright with Chromium. It is not in package.json because nothing else here uses it.
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
import {serve} from './serve.mjs'
const SIZES = {phone: [390, 844], desk: [1280, 800], narrow: [320, 568], free: [390, 844]}, KINDS = ['member', 'narrator', 'guest'], words = process.argv.slice(2).filter(a => !a.startsWith('--')), half = process.argv.find(a => a.startsWith('--half='))?.slice(7), shots = process.argv.find(a => a.startsWith('--shots='))?.slice(8), me = fileURLToPath(import.meta.url), file = process.argv.find(a => a.startsWith('--page='))?.slice(7) ?? null

if (!words.length) { // everything
  const jobs = [...['phone', 'desk'].flatMap(s => KINDS.map(k => [s, k])), ['free'], ['free', 'desk'], ['narrow']]; let bad = 0
  const work = async () => { for (let j; j = jobs.shift();) bad += await new Promise(done => { let out = ''; const p = spawn(process.execPath, [me, ...j, ...process.argv.slice(2)]); p.stdout.on('data', d => { out += d }); p.stderr.on('data', d => { out += d }); p.on('close', c => { process.stdout.write(out); done(c ? 1 : 0) }) }) }
  await Promise.all([work(), work()]); process.exit(bad ? 1 : 0)
}

const [what, kind = 'member'] = words, [width, height] = what === 'free' && kind === 'desk' ? SIZES.desk : SIZES[what], hands = what !== 'desk' && kind !== 'desk', {chromium} = createRequire(import.meta.url)('playwright'), t0 = Date.now(), faults = [], notes = []
const site = await serve(0, file), browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']})
// A member's lap runs with every movement on. The others ask for less motion, which is quicker and has to work as well.
const context = await browser.newContext({viewport: {width, height}, hasTouch: hands, isMobile: hands, reducedMotion: kind === 'member' ? 'no-preference' : 'reduce'})
// With --blind nothing is drawn at all: the game is played just the same, and on a busy machine it is up many times sooner.
if (process.argv.includes('--blind')) await context.addInitScript(() => { for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'generateMipmap']) WebGL2RenderingContext.prototype[f] = () => {} })
await context.addInitScript(() => {
  window.paused = true; const nap = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q), seen = e => !!e && !e.closest('[hidden]') && e.getClientRects().length > 0, slow = {n: 0, worst: 0, at: '', steps: 0, all: 0}
  const T = window.T = {nap, $, seen, slow, clock: 0,
    /** One step of the world without a picture: the game, and what every part of it does each frame. Whatever takes longer than 8 ms would be felt on a phone. */
    step(dt = .05) {
      const {world, run} = lap, note = (what, t) => { slow.all += t; if (t > 8 && slow.steps > 60) { slow.n++; if (t > slow.worst) slow.worst = t, slow.at = `${what} at ${Math.round(run.s)} m` } }; slow.steps++; T.clock += dt
      let t = performance.now(); lap.update(dt); note('the game', performance.now() - t)
      for (const name in world.stage) { const p = world.stage[name]; if (typeof p?.update !== 'function' || p.isObject3D) continue; t = performance.now(); p.update(world.camera, dt); note(name, performance.now() - t) }
    },
    /** Runs until something is true. */
    async till(f, what, limit = 1500) { for (let t = 0; !f(); ) { if (lap.busy) { await nap(15); continue } for (let i = 0; i < 40 && !f() && !lap.busy; i++, t += .05) { T.step(); if (lap.radio.asked) { T.asked = (T.asked ?? 0) + 1; $('#replies button').click() } } await nap(0); if (t > limit) throw new Error('waited too long for ' + what) } },
    /** Brings your wrist up, with a tap on the ground as anybody would, and waits until what lies round the watch can be pressed. */
    tap(x, y) { const c = $('#view'), o = {pointerId: 9, clientX: x, clientY: y, bubbles: true}; c.dispatchEvent(new PointerEvent('pointerdown', o)); c.dispatchEvent(new PointerEvent('pointerup', o)); T.step() },
    past() { for (let k = 0; k < 90 && lap.run.go && lap.boards.some(g => Math.hypot(g.x - lap.world.camera.position.x, g.z - lap.world.camera.position.z) < 16); k++) T.step() }, // right beside a sign a tap opens it, and rightly so
    wake() { T.past(); lap.run.turned = 0; /* no waiting here for the third of a second in which a tap belongs to the one that set you off */ for (let k = 0; k < 3 && !$('#hud').classList.contains('up'); k++) T.tap(innerWidth / 2, innerHeight - 6); for (let k = 0; k < 14; k++) T.step(.03); return $('#hud').classList.contains('up') },
    async free() { while (!window.lap || lap.busy) await nap(15) }, prompt: text => [...document.querySelectorAll('#prompts button')].find(b => b.textContent.includes(text) && seen(b)),
    /** Anything that sticks out of its box or off the side of the screen, once a page that slides in has arrived. */
    fits(where) {
      for (const a of document.getAnimations()) if (a instanceof CSSTransition && a.effect.target.matches('aside,#end')) a.finish()
      const out = [], W = innerWidth; if (document.documentElement.scrollWidth > W) out.push(`${where}: the page is wider than the screen`)
      for (const e of document.querySelectorAll('button,h1,h2,h3,p,dt,dd,b,small,span')) { if (!seen(e) || e.closest('#title.gone, #ring, #fade') || !e.textContent.trim()) continue; const words = document.createRange(); words.selectNodeContents(e); const r = (e.id === 'cam' ? words : e).getBoundingClientRect(), name = `${where}: “${e.textContent.trim().slice(0, 40)}”`; if (r.left < -1 || r.right > W + 1) out.push(name + ' runs off the side'); else if (e.tagName === 'BUTTON' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2)) out.push(name + ' does not fit its button') }
      const boxes = ['#deck', '#low', '.go', '#ride'].map($).filter(e => seen(e) && !e.closest('#title.gone')); for (const e of boxes) if (e.getBoundingClientRect().bottom > innerHeight + 1) out.push(`${where}: ${e.id || e.className} runs off the bottom`)
      // Nothing may lie over the lever.
      if (seen($('#lever'))) { const a = $('#lever').getBoundingClientRect(); for (const q of ['#prompts button', 'nav button', '#watch', '#hint']) for (const e of document.querySelectorAll(q)) { if (!seen(e)) continue; const b = e.getBoundingClientRect(); if (b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top) out.push(`${where}: ${q} lies over the lever`) } }
      // While your wrist is up, what lies round the watch may not lie over it or over each other, nor over what is being said, and has to be big enough for a thumb.
      if ($('#hud').classList.contains('up') && !$('#hud').hidden) {
        const seenIn = q => [...document.querySelectorAll(q)].filter(e => seen(e) && getComputedStyle(e).visibility !== 'hidden'), list = [...seenIn('#watch'), ...seenIn('#deck button'), ...seenIn('#pop'), ...seenIn('#prompts button'), ...seenIn('#hint')].filter(e => e.textContent.trim() || e.tagName === 'BUTTON'), B = list.map(e => { const r = e.getBoundingClientRect(), a = r.x + r.width / 2, b = r.y + r.height / 2, h = e.offsetWidth / 2; return e.id === 'watch' ? new DOMRect(a - h, b - h, h * 2, h * 2) : r }) // the watch is round, and it is held at a slant
        list.forEach((e, i) => { const a = B[i]; if (e.tagName === 'BUTTON' && Math.min(a.width, a.height) < 44) out.push(`${where}: ${e.id || e.textContent} is too small to press`); for (let j = 0; j < i; j++) { const b = B[j]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3) out.push(`${where}: ${e.id || e.textContent} lies over ${list[j].id || list[j].textContent}`) } })
      } else if (seen($('#deck')) && +getComputedStyle($('#deck')).opacity > .02 && !$('#deck').getAnimations().length) out.push(`${where}: there are buttons on the screen with your wrist down`)
      return out
    }}
})
const p = await context.newPage(); p.setDefaultTimeout(600000)
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning' && !/GL Driver|WebGL|GPU stall/.test(m.text())) faults.push('console: ' + m.text().slice(0, 300)) }); p.on('pageerror', e => faults.push('page: ' + e.message + (e.stack ?? '').split('\n').slice(1, 3).join(' |')))
if (shots) mkdirSync(shots, {recursive: true})
let n = 0; const look = async name => { faults.push(...await p.evaluate(w => T.fits(w), name)); if (shots) { await p.evaluate(() => lap.world.settle()); await p.screenshot({path: `${shots}/${what}-${kind}-${String(++n).padStart(2, '0')}-${name.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 80}) } }
const check = (ok, what) => { if (!ok) faults.push(what) }, run = (f, a) => p.evaluate(f, a)

const open = async () => { await p.goto(site.url); await p.waitForFunction(() => window.lap) }
await open(); const asked = process.argv.find(a => a.startsWith('--name='))?.slice(7), name = asked ?? await run(kind => { const boss = lap.who(null); return (kind === 'guest' || kind === 'desk' ? null : kind === 'narrator' ? lap.club.people.find(q => q.name === boss) : [...lap.club.people].sort((a, b) => b.runs - a.runs).find(q => q.name !== boss))?.name ?? '' }, kind)
const finish = async () => { const {slow} = await run(() => T).catch(() => ({slow: {}})); if (slow.steps) notes.push(`${slow.n} steps of ${slow.steps} took over 8 ms${slow.n ? ` (worst ${Math.round(slow.worst)} ms, ${slow.at})` : ''}, ${(slow.all / slow.steps).toFixed(2)} ms each`); await browser.close(); site.close(); console.log(`${faults.length ? '✗' : '✓'} ${what === 'narrow' ? what : `${what} ${kind}`}: ${notes.join(', ')} (${Math.round((Date.now() - t0) / 1000)} s)`); for (const f of new Set(faults)) console.log('   ' + f); process.exit(faults.length ? 1 : 0) }
try {
  if (kind === 'narrator' && !name) { notes.push('nobody on the list tells this story, so nothing to play'); await finish() }
  if (what === 'narrow') await narrow(); else if (what === 'free') await freeRun(); else await wholeLap()
} catch (e) { faults.push(e.message.split('\n')[0]) }
await finish()

async function pick() { await p.evaluate(() => loaded.sheet(true)); if (name) await p.click(`#names button[data-name="${name}"]`); else await p.click('#guest') }
async function start() { await pick(); await look('title'); await p.click('#start'); await run(async () => { await T.nap(50); await T.free(); T.step() }) }

/** Until the watch says Start. Somebody sleeps nine more minutes first, and somebody else sees who has waited for them before anything else. */
async function atDoor() {
  const says = text => p.waitForFunction(text => { for (let k = 0; k < 4; k++) if (!lap.busy) T.step(); return T.$('#note b').textContent === text }, text, {polling: 100, timeout: 20000})
  if (await run(() => lap.run.snooze)) { await says('Snooze'); check(await run(() => T.$('#run').textContent === 'Snooze'), 'the button does not say Snooze'); await p.click('#watch'); check(await run(() => !lap.run.go), 'you run in your sleep'); notes.push('snoozed') } await says('Start')
}
async function wholeLap() {
  check(await run(() => document.querySelectorAll('#names button').length === lap.club.people.length), 'a name is missing from the list'); await start(); await standIn()
  const plan = await run(() => lap.plan.length), people = await run(() => lap.club.people.length), end = await run(() => lap.goal()); let read = 0
  check(plan === people, `${people - plan} people have no sign`); faults.push(...await run(() => lap.plan.filter(g => g.s < lap.START + 8 || g.s > lap.goal() - 4).map(g => `the sign at ${g.s} is off the part you run`)))
  if (name) check(await run(() => lap.plan.some(q => q.person === lap.me)), 'you have no sign of your own')
  if (!half || half === 'a') {
  // First without a stop, to see how long it takes and that everything that has a place is said there.
  await atDoor(); check(await run(() => { T.step(); return T.$('#watch').getAttribute('aria-label').startsWith('Start') }), 'the watch does not say how to start'); await p.click('#watch'); check(await run(() => lap.run.go), 'a press on the watch does not start the lap')
  // Start again, from the settings: at the door, with nothing of the lap before.
  await run(() => T.till(() => lap.run.s > 700, 'the first water')); await run(() => T.wake()); await p.click('#b-set'); check(await run(() => T.seen(T.$('#anew'))), 'the settings have no way to start again'); await run(() => T.nap(400)); await look('settings');
  // Every switch turns, and the lap goes on by itself when you close them, on the moon if you want.
  for (const id of ['b-sound', 'hands']) { const was = await p.getAttribute('#' + id, 'aria-checked'); await p.click('#' + id); check(await p.getAttribute('#' + id, 'aria-checked') !== was, `the switch ${id} does nothing`); await p.click('#' + id) }
  await p.click('#paces button:nth-child(1)'); check(await run(() => lap.run.pace === 0 && T.$('#paces [aria-checked=true] b').textContent === lap.PACES[0].name), 'the pace in the settings does nothing'); await p.click('#paces button:nth-child(2)')
  await p.click('#set .space'); await p.click('#set .close'); check(await run(() => lap.run.go && T.$('#set').hidden), 'closing the settings does not run on'); check(await run(() => { let top = 0; for (let k = 0; k < 400; k++) { T.step(); top = Math.max(top, lap.body.hop.h) } return top > .15 && !T.$('#visor').hidden }), 'nothing gets lighter on the moon'); await look('on the moon')
  await run(() => T.wake()); await p.click('#b-set'); await p.click('#set .space'); check(await run(() => T.$('#visor').hidden), 'the helmet stays on'); const before = await run(() => ({s: Math.floor(lap.run.s), passed: lap.trip.passed.length, said: lap.trip.said.length})); await p.click('#anew')
  await run(async () => { await T.nap(20); await T.free(); T.step() }); const again = await run(() => ({s: lap.run.s, go: lap.run.go, left: lap.trip.passed.length + lap.trip.read.length, map: !T.$('#set').hidden, start: lap.START}))
  check(again.s === again.start && !again.go && !again.left && !again.map, `starting again leaves you at ${JSON.stringify(again)}`); await run(() => T.till(() => T.prompt('Back to where you were'), 'a way back to the lap')); await look('door again')
  await run(async () => { T.prompt('Back to where you were').click(); await T.nap(20); await T.free(); T.step() }); const back = await run(() => ({s: Math.floor(lap.run.s), passed: lap.trip.passed.length, said: lap.trip.said.length})); check(Math.abs(back.s - before.s) < 3 && back.passed === before.passed && back.said >= before.said, `the way back to the lap leads to ${JSON.stringify(back)}, not ${JSON.stringify(before)}`)
  await run(() => T.wake()); await p.click('#b-set'); await p.click('#anew'); await run(async () => { await T.nap(20); await T.free(); T.step() }); notes.push('started again'); await atDoor(); await p.click('#watch'); check(await run(() => lap.run.go), 'the second start does not go')
  await run(() => { T.clock = 0; T.told = []; T.ups = 0; T.bare = 0; let was = false; const tick = lap.sound.update; lap.sound.update = function (dt, ...a) { const up = T.$('#hud').classList.contains('up'); if (up && !was) T.ups++; was = up; if (!up && lap.radio.open === false) T.bare += dt; return tick.call(this, dt, ...a) }; const {said} = lap.trip; said.push = function (k) { T.told.push([k, lap.run.s]); return Array.prototype.push.call(this, k) } }); await run(() => T.till(() => lap.run.mode === 'finale' || lap.run.ended, 'the end of the lap'))
  const whole = await run(() => { const c = lap.courses[lap.run.pace], heard = new Map(T.told); return {seconds: T.clock, planned: c.seconds, unsaid: c.beats.filter(b => !b.small && !heard.has(b.key)).map(b => b.key), far: Math.max(...c.beats.filter(b => heard.has(b.key) && !b.small).map(b => Math.abs(heard.get(b.key) - b.at))), passed: lap.trip.passed.length} })
  const wrist = await run(() => ({ups: T.ups, bare: Math.round(T.bare / T.clock * 100)})); check(wrist.ups >= 6 && wrist.ups <= 9, `your wrist came up ${wrist.ups} times on a lap of eight kilometres`); notes.push(`nothing on the screen for ${wrist.bare}% of it, your wrist up ${wrist.ups} times`)
  check(whole.seconds > whole.planned - 20 && whole.seconds < whole.planned + 90 /* it slows down for animals that are not in the plan too */, `the lap takes ${Math.round(whole.seconds)} s instead of ${Math.round(whole.planned)}`); check(!whole.unsaid.length, `never said: ${whole.unsaid.join(', ')}`); check(whole.far < 60, `a line is said ${Math.round(whole.far)} m from its place`); check(whole.passed === plan, `${whole.passed} of ${plan} signs were passed`)
  notes.push(`a lap in ${Math.floor(whole.seconds / 60)}:${String(Math.round(whole.seconds % 60)).padStart(2, '0')}`); await ending(true)
  if (half === 'a') return
  }
  // Then again, stopping for everything.
  await run(() => { if (!lap.run.go) document.querySelector('#run').click() })
  const things = await run(() => [...lap.boards.map(g => ({s: g.s, call: g.person === lap.me ? 'your sign' : g.person.call})), ...lap.detours.map(d => ({s: d.junction, side: d.kind, ask: d.ask ?? 'bird hide', back: d.back ?? 'Back to the trail'}))].sort((a, b) => a.s - b.s))
  if (half === 'c') await run(async s => { await lap.travel(s); if (!lap.run.go) T.$('#run').click() }, things[17].s - 60)
  for (const [i, t] of things.entries()) {
    if (half === 'b' && i > 16 || half === 'c' && i < 17) continue
    if (t.side) {
      await run(async t => { await T.till(() => T.prompt(t.ask), 'the turn-off'); T.prompt(t.ask).click(); await T.till(() => lap.run.mode === 'there', 'the end of the side path') }, t); await look(t.side)
      if (t.side === 'hide') { await run(() => T.prompt('logbook').click()); check(await run(() => T.seen(T.$('#page')) && T.$('#page').textContent.length > 80), 'the logbook is empty'); await look('logbook'); await run(() => T.$('#book .close').click())
        await run(() => { T.step(); T.prompt('Watch the year').click(); for (let k = 0; k < 120; k++) T.step() }); await look('the year'); const sum = await run(async () => { const n = +T.$('#year-n').textContent, day = T.$('#year-day').textContent; for (let t = 0; t < 45 && T.$('#year-sum').hidden; t += .05) T.step(); return {n, day, t: T.$('#year-sum').textContent, wide: T.$('#lake').clientHeight} }); check(sum.n > 5 && sum.day && /^\d+ Wednesdays .* \d+ times/.test(sum.t) && sum.wide > 190, `the year on the map is wrong: ${JSON.stringify(sum)}`); await look('the year, over'); await p.click('#year .close'); check(await run(() => T.$('#year').hidden && lap.run.mode === 'there'), 'closing the year does not leave you in the hide') }
      await run(async t => { T.prompt(t.back).click(); await T.nap(20); await T.till(() => lap.run.mode === 'run' && lap.run.route === 'trail', 'the trail again') }, t); check(await run(() => lap.run.go), 'you stopped on the way back to the trail'); notes.push(t.side)
    } else {
      await run(async t => { await T.till(() => T.prompt(t.call), 'the sign of ' + t.call); T.prompt(t.call).click(); for (let k = 0; k < 24; k++) T.step() }, t); if (!read++ || t.call === 'your sign') await look('sign ' + (t.call === 'your sign' ? 'own' : 'first')); else faults.push(...await run(() => T.fits('a sign')))
      check(await run(t => T.seen(T.$('#page')) && T.$('#page h2').textContent.length > 0 && T.$('#page').textContent.length > 60, t), `the page of ${t.call} is empty`); await run(() => T.$('#book .close').click()); check(await run(() => lap.run.go && lap.run.mode === 'run'), `the run does not go on after reading ${t.call}`)
    }
    if (i === 4) await mapAndPhoto(); if (i === 9) await resume(); if (i === 14) await away()
    if (i > 16 && !notes.includes('skipped')) { const to = await run(() => T.past() ?? lap.stops.find(t => t.from > lap.run.s + 70)?.from); if (things[i + 1]?.s > to + 10 && to > await run(() => lap.run.s) + 90 /* the wrist takes a few metres to come up */) {
      // Skip pressed by mistake: there is a way back to where you were.
      await run(() => T.wake()); const was = await run(() => lap.run.s); await p.click('#skip'); await run(async () => { await T.nap(20); await T.free(); T.step(); T.step(); T.step(); T.step() }); const back = await run(async () => { const b = T.prompt('Back to where you were'); if (!b) return -1; b.click(); await T.nap(20); await T.free(); return lap.run.s }); check(Math.abs(back - was) < 3 && await run(() => lap.run.go), `no way back after a skip (${back}, was ${was})`)
      await run(() => T.wake()); await p.click('#skip'); await run(async () => { await T.nap(20); await T.free() }); check(await run(to => Math.abs(lap.run.s - to) < 60 && lap.run.go, to), 'skipping does not take you to the next place at a run'); notes.push('skipped') } }
  }
  if (half !== 'a' && half !== 'b') await headstand(); if (half) await ending(); else check(read === plan, `${read} of ${plan} signs were read`); notes.push(`${read} signs`)
}

async function mapAndPhoto() {
  check(await run(() => T.wake()), 'a tap on the ground does not bring up your watch'); await run(() => T.nap(450)); /* the words slide up out of its way */ await look('watch'); await p.click('#b-log'); await look('map'); const got = await run(() => ({rows: document.querySelectorAll('#places section').length, chips: document.querySelectorAll('.chips button:not(.spot)').length, been: document.querySelectorAll('.chips .been').length, plan: lap.plan.length, stops: lap.stops.length, passed: lap.trip.passed.length, said: document.querySelectorAll('#said p').length}))
  check(got.rows === got.stops && got.chips === got.plan, 'the map does not list every place and sign'); check(got.been === got.passed && got.passed > 0, `the map ticks ${got.been} signs, ${got.passed} were passed`); check(got.said > 0, 'nothing that was said is listed')
  // Marty's list lies on top of the map: what has been spotted is on it, and one of the birds sings when it is asked.
  await p.click('#b-list'); await look('list'); const list = await run(async () => { const seen = lap.trip.seen.map(id => id.split('-')[0]).filter(k => !['bike', 'crates', 'upside'].includes(k)), kept = JSON.parse(localStorage.getItem('lap-field') ?? '{}'), b = T.$('.field button'), ok = !!b, last = lap.sound.sing; let sang = 0; lap.sound.sing = (...a) => { sang++; return last.apply(lap.sound, a) }; b?.click(); for (let k = 0; k < 60 && !sang; k++) await T.nap(50); lap.sound.sing = last; return {rows: document.querySelectorAll('.field li').length, got: document.querySelectorAll('.field .got').length, kept: Object.keys(kept).length, missing: seen.filter(k => !kept[k]), ok, sang} })
  check(list.rows > 30 && list.got === list.kept && !list.missing.length, `Marty's list is wrong: ${JSON.stringify(list)}`); check(list.ok && list.sang === 1, 'no bird sings from the list'); await p.click('#book .close'); check(await run(() => T.seen(T.$('#log')) && T.$('#book').hidden), 'closing the list does not lead back to the map')
  // One tap on a name takes you to that sign.
  const goal = await run(async () => { const q = lap.plan.filter(q => q.s > lap.run.s)[0], back = lap.run.s, find = c => [...document.querySelectorAll('.chips button')].find(b => b.textContent === c); find(q.person === lap.me ? 'You' : q.person.call).click(); await T.nap(20); await T.free(); for (let k = 0; k < 8; k++) T.step(); const ok = !!T.prompt(q.person === lap.me ? 'your sign' : q.person.call); await lap.travel(back); return ok }); check(goal, 'a tap on a name on the map does not take you to the sign')
  // The camera puts the list away as well, and the page that opens after it is a page of its own: a sign once stayed open for good after that.
  const own = await run(async () => { const q = lap.plan.filter(q => q.s > lap.run.s)[0], back = lap.run.s, name = q.person === lap.me ? 'your sign' : q.person.call; T.wake(); T.$('#b-log').click(); T.$('#b-list').click(); const list = !T.$('#book').hidden; T.$('#b-photo').click(); T.$('#c-close').click(); await lap.travel(q.s - 8); for (let k = 0; k < 8; k++) T.step(); T.prompt(name)?.click(); const open = lap.run.mode; await T.nap(700); T.$('#book .close').click(); const then = lap.run.mode; await T.free(); await lap.travel(back); return {list, open, then} }); check(own.list && own.open === 'sign' && own.then === 'run', `a sign opened after the list was put away by the camera: ${JSON.stringify(own)}`)
  await run(() => T.wake()); await p.click('#b-photo'); await look('camera'); await p.click('#shutter'); check(await run(async () => { const i = T.$('#print img'); await i.decode(); return T.seen(i) && i.naturalWidth > 400 }), 'no photo'); if (shots) await p.screenshot({path: `${shots}/${what}-${kind}-photo.jpg`, type: 'jpeg', quality: 80}); await p.click('#p-close'); await p.click('#c-close'); check(await run(() => T.wake() && T.seen(T.$('#run'))), 'the buttons are gone after a photo'); await run(() => { if (!lap.run.go) T.$('#run').click() })
}

async function resume() {
  const was = await run(() => { document.querySelector('#run').click(); for (let k = 0; k < 90; k++) T.step(); dispatchEvent(new Event('pagehide')); return {s: lap.run.s, passed: lap.trip.passed.length} })
  // Another runner, chosen while a sign is open: on a wide screen both fit side by side.
  await run(async () => { T.$('#b-set').click(); lap.openSign(lap.boards.find(g => lap.trip.read.includes(g.person?.name))); T.$('#set').hidden = false; T.$('#change').click(); for (let k = 0; k < 20; k++) { T.step(); await T.nap(10) } await T.free() }); check(await run(() => lap.run.mode === 'title' && T.$('#book').hidden), 'no title when you change runners at a sign'); await run(() => dispatchEvent(new Event('pagehide')))
  // Somebody who put a lap down when it still came in six pieces finds it again.
  const old = await run(() => { const k = 'lap-progress:' + lap.me?.name, p = JSON.parse(localStorage.getItem(k)); if (!p) return 'a guest'; const t = lap.stops.findLast(t => t.lap < p.s); localStorage.removeItem(k); localStorage.setItem('lap-progress', JSON.stringify({...p, stop: t.id, s: p.s - t.lap})); return t.id }); await open()
  if (!name) { await start(); await run(async s => { await lap.travel(s); T.$('#run').click() }, was.s); return standIn() } // a guest starts afresh
  check(await run(n => T.$('#start').textContent.startsWith('Carry on') && T.$('#names [aria-checked=true]')?.dataset.name === n, name), 'the title does not offer to carry on'); await run(async () => { loaded.sheet(true); await T.nap(500) }); await look('title again'); await p.click('#start'); await run(async () => { await T.nap(50); await T.free(); T.step() }); await standIn()
  const now = await run(() => ({s: lap.run.s, passed: lap.trip.passed.length})); check(Math.abs(now.s - was.s) < 6 && now.passed === was.passed, `carried on at ${JSON.stringify(now)}, not ${JSON.stringify(was)} (${old})`); await run(() => T.$('#run').click()); notes.push('carried on')
}

/** Leaves the lap to look round, and comes back to it. */
async function away() {
  await run(() => T.wake()); const s = await run(() => lap.run.s); await p.click('#b-log'); await p.click('#other'); await look('left the lap'); check(await run(() => lap.run.free && T.seen(T.$('#lever'))), 'there is no lever once you leave the run'); check(await run(s => Math.abs(lap.roam.gone - s) < 3, s), 'the watch starts again from nothing when you leave the lap'); await run(() => { lap.throttle(3); for (let k = 0; k < 60; k++) T.step(); T.wake() }); await p.click('#watch'); await p.click('#other'); await run(async () => { await T.nap(20); await T.free(); if (!lap.run.go) T.$('#run').click() })
  const now = await run(() => ({s: lap.run.s, free: lap.run.free})); check(!now.free && Math.abs(now.s - s) < 3, `back on the lap at ${now.s}, not ${s}`); check(await run(() => !/to go/.test(T.$('#hint').textContent)), 'how to walk about still stands there back on the lap'); notes.push('left and came back')
}

/** Until what stands at the end is there, a stand-in for the last scene. */
async function standIn() {
  await run(() => {
    const f = lap.world.stage.sets?.finale; if (f) { const {set} = f; f.set = k => { window.hugged = k; set?.(k) }; return }
    const {W, camera} = lap.world, at = lap.END - 20, V = camera.position.constructor, spot = (s, y) => { const [x, z] = W.trail.at(s); return new V(x, W.floor(x, z) + y, z) }; lap.world.stage.sets = {...lap.world.stage.sets, finale: {at, stand: true, view: k => ({p: spot(at + 2 * k, 1.64), look: spot(at + 5, 1.7)}), set(k) { window.hugged = k }, dress() {}}}
  }); if (await run(() => !!lap.world.stage.sets.finale.stand) && !notes.includes('stand-in for the last scene')) notes.push('stand-in for the last scene')
}
/** Your own go on the grass: up, held for a while, down again, and on with the run from where you left it. */
async function headstand() {
  await run(async () => { await T.till(() => T.prompt('headstand'), 'the headstand'); T.at = lap.run.s; T.prompt('headstand').click(); T.step(); await T.till(() => lap.run.over?.up, 'being upside down', 6); await T.nap(450) }); await look('upside down')
  const up = await run(async () => { const h = lap.run.over.hold; let k = 0; await T.till(() => { if (k++ % 2 === 0 && lap.run.over.up) h.push(-(1.6 * h.lean + .8 * h.v) * .08); return h.time > 6 || !lap.run.over.up }, 'six seconds', 12); const held = h.time, deck = T.seen(T.$('#deck')); await T.till(() => lap.run.over.done, 'the fall', 30); await T.nap(450); return {held, deck, s: lap.run.s - T.at, words: T.$('#hint').textContent} })
  check(up.held > 6 && !up.deck && up.s < 3 && /You \d+ s/.test(up.words), `the headstand went wrong: ${JSON.stringify(up)}`); await look('after the headstand')
  check(await run(async () => { T.prompt('Back to the run').click(); for (let k = 0; k < 40; k++) T.step(); return lap.run.mode === 'run' && lap.run.go && lap.run.s > T.at && !T.$('#hud').classList.contains('flipped') }), 'the run does not go on after the headstand'); notes.push('headstand')
}
async function ending(once = false) {
  await run(async () => { await T.nap(20); await T.till(() => lap.run.mode === 'finale', 'the last scene'); for (let k = 0; k < 30; k++) T.step() }); await look('last scene')
  await run(async () => { const words = lap.finale(lap.me); await T.till(() => T.prompt(words.hug), 'the hug', 90); T.prompt(words.hug).click(); await T.till(() => window.hugged === 1, 'the end of the hug', 14) }); await look('hug')
  await run(() => T.till(() => T.seen(T.$('#end')), 'the end card', 40)); await look('end card'); if (once) check(await run(() => T.$('#end-facts').textContent.startsWith('Once round')), 'a whole lap does not count as one'); check(await run(() => T.$('#end-facts').textContent.includes(lap.trip.passed.length === lap.plan.length ? `All ${lap.plan.length}` : `${lap.trip.passed.length} of ${lap.plan.length}`)), 'the end card does not count the signs')
  await p.click('#end-look'); await run(() => T.step()); check(await run(() => !!T.prompt('Finish')), 'no way back to the end card'); await run(() => T.prompt('Finish').click()); await p.click('#again'); await run(async () => { await T.nap(20); await T.free(); T.step() }); check(await run(() => lap.run.s < 20 && !lap.trip.passed.length), 'running it again does not start afresh')
}

/** Anywhere round the lake, on foot and fast. */
async function freeRun() {
  await pick(); await look('title'); await p.click('#roam'); await run(async () => { await T.nap(20); await T.free(); T.step() }); await look('free')
  check(await run(() => lap.run.free && !T.seen(T.$('#run')) && T.$('#hud').classList.contains('up')), 'exploring does not start')
  await run(() => {
    const {roam, ride, run, world, swim} = lap, {W} = world, bad = T.bad = new Set(); T.walls = ['town', 'forest', 'sets', 'signs', 'along', 'bridge', 'hide'].filter(n => world.stage[n]?.solid)
    if (!T.walls.some(n => n !== 'forest')) { const [x, z] = W.trail.at(300), h = W.trail.heading(300), a = [x + Math.cos(h) * 14, z + Math.sin(h) * 14], b = [Math.sin(h), -Math.cos(h)]; T.fence = {a, b}; world.stage.along = {solid: (px, pz, r) => { const u = (px - a[0]) * b[0] + (pz - a[1]) * b[1], c = Math.max(-15, Math.min(15, u)), dx = px - a[0] - b[0] * c, dz = pz - a[1] - b[1] * c, d = Math.hypot(dx, dz), o = r + .1 - d; return o > 0 ? [dx / d * o, dz / d * o] : null }} }
    /** One step at a time, with the ground brought along and every rule checked. */
    T.go = async (steps, dir, v, stop = () => false) => { let still = 0, x = roam.x, z = roam.z; for (let i = 0; i < steps && !stop(); i++) {
      run.yaw = typeof dir === 'function' ? dir() : dir; if (v !== ride.v) lap.throttle(v); T.step(); const hard = Math.hypot(roam.x - x, roam.z - z); if (hard > 14 || i % 40 === 0) { await W.ground.settle(roam.x, roam.z); x = roam.x; z = roam.z }
      const f = W.floor(roam.x, roam.z); if (![roam.x, roam.y, roam.z].every(Number.isFinite)) bad.add('nowhere at all'); if (swim.on) { T.swam = (T.swam ?? 0) + 1; if (W.wet(roam.x, roam.z) > -1) bad.add(`swimming on land at ${roam.x.toFixed(0)}, ${roam.z.toFixed(0)}`); if (!(swim.y > -20.5 && swim.y < .3)) bad.add(`swimming ${swim.y.toFixed(1)} m high`) } else if (Math.abs(roam.y - f) > 1.6) bad.add(`eyes ${(roam.y - f).toFixed(1)} m off the ground at ${roam.x.toFixed(0)}, ${roam.z.toFixed(0)}`); if (!swim.on && W.wet(roam.x, roam.z) < -.7 && !W.onDeck(roam.x, roam.z, .1, .8)) bad.add(`in the water at ${roam.x.toFixed(0)}, ${roam.z.toFixed(0)}`)
      still = (swim.on ? swim.v : roam.v) < .05 ? still + 1 : 0; if (still > 60) break } return {x: roam.x, z: roam.z, y: roam.y, v: roam.v, why: roam.why, still} }
    T.to = (x, z) => () => Math.atan2(x - roam.x, roam.z - z); T.near = (x, z, d = 1.2) => () => Math.hypot(x - roam.x, z - roam.z) < d
    /** Whether there is any way out of here at all. */
    T.loose = async () => { const {x, z} = roam; let best = 0; for (let k = 0; k < 8 && best < 2; k++) { await T.go(34, k * .785, 3); best = Math.max(best, Math.hypot(roam.x - x, roam.z - z)) } return best > 2 }
  })
  if (half !== 'b') {
  // Off the path, and into a fence: along it, never through it, and away again.
  const off = await run(async () => { const {W} = lap.world, h = W.trail.heading(300), [x, z] = W.trail.at(300); await lap.goTo(x, z); const r = await T.go(200, h + 1.2, 3.6, () => W.pathDistance(lap.roam.x, lap.roam.z) > 5); return {...r, off: W.pathDistance(r.x, r.z)} }); check(off.off > 3, `could not leave the path (${JSON.stringify(off)})`)
  const wall = await run(async () => {
    const {W, stage} = lap.world, {roam} = lap; if (T.fence) { const {a, b} = T.fence, side = () => (roam.x - a[0]) * -b[1] + (roam.z - a[1]) * b[0]; await lap.goTo(a[0] + b[1] * 5, a[1] - b[0] * 5); const was = side(), h = Math.atan2(b[0], -b[1]), from = [roam.x, roam.z]; await T.go(260, h + (was < 0 ? 1.1 : -1.1), 4, () => Math.abs((roam.x - a[0]) * b[0] + (roam.z - a[1]) * b[1]) > 13.5); return {kind: 'a made-up fence', through: Math.sign(side()) !== Math.sign(was), moved: Math.hypot(roam.x - from[0], roam.z - from[1]), loose: await T.loose()} }
    let hits = 0, tight = 0, moved = 0; const hit = (x, z) => T.walls.some(n => stage[n].solid(x, z, .2)); for (const s of [60, 330, 1900, 3700, 6420, 7560, 7850]) { const [x, z] = W.trail.at(s), h = W.trail.heading(s); for (const turn of [1.2, -1.2]) { await lap.goTo(x, z); const from = [roam.x, roam.z]; await T.go(240, h + turn, 5); moved += Math.hypot(roam.x - from[0], roam.z - from[1]); if (hit(roam.x, roam.z)) hits++; if (!await T.loose()) { tight++; T.bad.add(`stuck near ${roam.x.toFixed(0)}, ${roam.z.toFixed(0)}`) } } } return {kind: T.walls.join(', '), through: hits > 0, moved, loose: !tight}
  }); check(!wall.through, `went through ${wall.kind}`); check(wall.moved > 3, `stuck fast to ${wall.kind}`); check(wall.loose, `no way back from ${wall.kind}`); notes.push(wall.kind)
  // Into the lake, head first: down to the bottom, up for air, and out again.
  const lake = await run(async () => {
    const {W, stage, camera} = lap.world, {swim, roam} = lap, shore = W.trail.at(600); await lap.goTo(...shore); await T.go(400, W.trail.heading(600) - 1.57, 4, () => swim.on); if (!swim.on) return {fault: 'nobody gets into the lake'}; if (document.getElementById('cam').textContent !== 'Cam Mode Activated') return {fault: 'going into the lake doesn’t say Cam Mode Activated'}
    lap.run.tilt = -.5; await T.go(160, () => lap.run.yaw, 4); const low = swim.y, under = stage.dive.down(camera.position), fish = stage.dive.scene.children.filter(o => o.visible && o.geometry.instanceCount > 0).length
    lap.run.tilt = .6; await T.go(400, () => lap.run.yaw, 4, () => swim.up); lap.run.tilt = 0; const {up} = swim, high = camera.position.y; await T.go(1600, T.to(...shore), 6, () => !swim.on); return {low, under, fish, up, high, out: !swim.on, dry: W.wet(roam.x, roam.z) > -.7, loose: await T.loose()}
  }); check(!lake.fault, lake.fault); check(lake.low < -1.4 && lake.under, `nobody gets down to the bottom (${JSON.stringify(lake)})`); check(lake.fish > 4, `the lake is empty (${JSON.stringify(lake)})`); check(lake.up, `no way up for air (${JSON.stringify(lake)})`); check(lake.out && lake.dry && lake.loose, `no way out of the lake (${JSON.stringify(lake)})`); notes.push('the lake'); await look('out of the lake')
  // Out to where the bottom drops away, down to the square, up again and home.
  const deep = await run(async () => {
    const {W, stage} = lap.world, {swim} = lap, {site} = stage.dive, shore = W.trail.at(600), far = () => Math.hypot(swim.x - site.x, swim.z - site.z); await lap.goTo(...shore); await T.go(400, W.trail.heading(600) - 1.57, 4, () => swim.on); if (!site.on) return {fault: 'there is no lost city at 600 m'}
    lap.run.tilt = -.05; await T.go(2400, () => { lap.run.tilt = far() < 50 ? -.55 : -.05; return T.to(site.x, site.z)() }, 4, () => far() < 12 || swim.y < -17); const low = swim.y, wrist = document.getElementById('rate').textContent, left = far(); lap.run.tilt = 1.1; await T.go(1500, () => lap.run.yaw, 4, () => swim.up); const {up} = swim; lap.run.tilt = 0; await T.go(2600, T.to(...shore), 8, () => !swim.on); return {low, wrist, left, up, out: !swim.on, met: stage.dive.seen.has('city')}
  }); check(!deep.fault, deep.fault); check(deep.low < -9 && deep.left < 40, `nobody gets down to the lost city (${JSON.stringify(deep)})`); check(/m deep/.test(deep.wrist), `the watch says ${deep.wrist} down there`); check(deep.met, 'nobody notices the lost city'); check(deep.up && deep.out, `no way home from the lost city (${JSON.stringify(deep)})`); notes.push('the lost city'); await look('home from the lost city')
  // Over the boardwalk, up the mound and into the hide, on foot like everybody else.
  for (const kind of ['boardwalk', 'mound', 'hide']) {
    const r = await run(async kind => { const d = lap.detours.find(d => d.kind === kind); if (!d) return null; const {W} = lap.world; await lap.goTo(...d.at(0)); const low = lap.roam.y; let bad = 0; for (let s = 3; s < d.length + 1.5; s += 3) { const [x, z] = d.at(Math.min(s, d.length - 1.5)); await T.go(90, T.to(x, z), 2.6, T.near(x, z, .9)); if (!T.near(x, z, 1.6)()) bad++ } const [x, z] = d.at(d.length - 1.5); return {bad, low, y: lap.roam.y, end: Math.hypot(x - lap.roam.x, z - lap.roam.z), deck: !!W.onDeck(lap.roam.x, lap.roam.z)} }, kind)
    if (!r) { faults.push('there is no ' + kind); continue } check(r.end < 2, `did not get to the end of the ${kind} (${JSON.stringify(r)})`); if (kind === 'mound') check(r.y > r.low + 2.5, `the mound is no hill (${JSON.stringify(r)})`); if (kind === 'boardwalk') check(r.deck, 'not on the boards at the end of the boardwalk'); await look(kind); notes.push(kind)
  }
  if (await run(() => !!lap.world.stage.hide?.eye)) check(await run(() => !!T.prompt('logbook')), 'no logbook to read in the hide')
  }
  if (half === 'a') { faults.push(...await run(() => [...T.bad])); return }
  // A sign, read on the way past.
  check(await run(async () => { const g = lap.boards[5]; await lap.goTo(...lap.world.W.trail.at(g.s)); for (let k = 0; k < 6; k++) T.step(); const b = T.prompt(g.person.call); if (!b) return false; b.click(); for (let k = 0; k < 24; k++) T.step(); const ok = T.seen(T.$('#page')); T.$('#book .close').click(); return ok && lap.run.mode === 'free' }), 'a sign cannot be read'); check(await run(() => T.$('#pop').hidden), 'the narrator talks to somebody who only came to look round')
  // Grant's eggs: one on land, the two under water, and then everybody wears rabbit ears.
  const eggs = await run(async () => {
    const {hunt, run, world, swim} = lap, {stage, W} = world, E = stage.eggs, out = {}; const tap = async e => { for (let k = 0; k < 14; k++) { const c = world.camera.position; run.seek = null; run.look = 0; run.yaw = Math.atan2(e.at.x - c.x, c.z - e.at.z); run.tilt = Math.atan2(e.at.y + .07 - c.y, Math.hypot(e.at.x - c.x, e.at.z - c.z)); T.step() } const v = e.at.clone(); v.y += .07; v.project(world.camera); T.tap((v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight); T.step() }
    const first = E.list[0]; await lap.goTo(first.at.x + 14, first.at.z + 14); lap.throttle(0); await tap(first); out.far = hunt.count; await lap.goTo(first.at.x + 1.6, first.at.z + 1.6); lap.throttle(0); await tap(first); out.near = hunt.count; out.said = T.$('#note').textContent; for (let k = 0; k < 40; k++) T.step(); await tap(first); out.twice = hunt.count
    for (const e of E.list) if (e.at && e !== first) hunt.take(e.id); out.land = hunt.count; await lap.goTo(...W.trail.at(600)); await T.go(400, W.trail.heading(600) - 1.57, 4, () => swim.on); lap.throttle(0); for (let k = 0; k < 30; k++) T.step(); out.wet = E.near(world.camera.position, 1e3).length
    for (const e of stage.dive.eggs) { if (!e.at) { out.none = e.id; break } const c = stage.dive.life.croc, a = e.id === 'temple' ? Math.atan2(stage.dive.site.s, stage.dive.site.c) : Math.atan2(e.at.x - c.x, e.at.z - c.z); swim.x = e.at.x + Math.sin(a) * 1.8; swim.z = e.at.z + Math.cos(a) * 1.8; swim.y = e.at.y + .8; await tap(e) }
    out.all = hunt.count; out.ears = !T.$('#b-ears').hidden && T.$('#b-ears').getAttribute('aria-checked'); out.last = T.$('#note').textContent; lap.run.tilt = 0; await T.go(1600, T.to(...W.trail.at(600)), 6, () => !swim.on); out.worn = 0; const B = stage.bunch, r = B.list.filter(r => !r.act).sort((a, b) => Math.abs(B.s[a.i] - B.lead) - Math.abs(B.s[b.i] - B.lead))[0], where = () => W.trail.at((B.s[r.i] + W.trail.length) % W.trail.length); out.met = !!r; await lap.goTo(...where()); for (let k = 0; k < 50; k++) { const [x, z] = where(); run.yaw = Math.atan2(x - lap.roam.x, lap.roam.z - z); T.step(); await T.nap(12); out.worn = Math.max(out.worn, B.list.filter(r => r.ears?.mesh.visible).length) }; return out
  }); check(!eggs.far && eggs.near === 1 && eggs.twice === 1 && /Egg 1 of 12/.test(eggs.said), `an egg cannot be taken as it should (${JSON.stringify(eggs)})`); check(eggs.land === 10 && eggs.wet === 2 && eggs.all === 12 && eggs.ears === 'true' && /All twelve/.test(eggs.last) && eggs.worn, `the eggs under water cannot be taken (${JSON.stringify(eggs)})`); notes.push(`${eggs.all} eggs, ${eggs.worn} pairs of ears`); await look('ears')
  // A finger that was right when it set out: a tap counts where the bird was a fifth of a second ago, and no longer where it was a while ago. `seek` is off, for your eyes
  // stay on the first bird by themselves, and then it has not gone anywhere.
  const late = await run(async () => {
    const out = {tried: 0, soon: 0, old: 0}, {run, roam, world} = lap, ring = T.$('#ring'), shows = () => !ring.hidden && !ring.classList.contains('got') && run.target
    /** Goes to where there are birds and turns to the nearest one until there is a circle round something. */
    const find = async t => { const a = t.at(); await lap.goTo(a.x + 7, a.z + 5); lap.throttle(0); for (let k = 0; k < 500 && !(shows() && !T.$('#hud').classList.contains('up')); k++) { const b = (run.target ?? run.off ?? world.targets.filter(u => u.live() && !lap.trip.seen.includes(u.id)).sort((u, v) => u.at().distanceTo(world.camera.position) - v.at().distanceTo(world.camera.position))[0] ?? t).at(); run.yaw = Math.atan2(b.x - roam.x, roam.z - b.z); run.tilt = 0; T.step() } return shows() }
    const homes = world.targets.filter(t => /^(swans|pelican|coot|magpie|ibis|duck)-/.test(t.id)).filter((t, i) => i % 5 === 0)
    for (const home of homes.slice(0, 9)) { if (out.tried > 3) break; for (const [kind, steps] of [['old', 15], ['soon', 4]]) { const t = await find(home); if (!t) break; if (kind === 'soon') out.tried++; const m = new DOMMatrix(getComputedStyle(ring).transform), side = m.e > innerWidth / 2 ? 1 : -1; for (let k = 0; k < steps; k++) { run.seek = null; run.yaw -= side * 1.1 / steps; T.step() } T.tap(m.e, m.f); if (lap.trip.seen.includes(t.id)) { out[kind]++; break } lap.throttle(0) } }
    for (const home of homes.slice(9)) if (await find(home)) break; out.seen = lap.trip.seen.length; const q = new DOMMatrix(getComputedStyle(ring).transform); return {...out, ring: !!shows(), x: q.e, y: q.f}
  })
  if (late.ring) { if (hands) await p.touchscreen.tap(late.x, late.y); else await p.mouse.click(late.x, late.y); await run(() => T.step()); const seen = await run(() => lap.trip.seen); check(seen.length === late.seen + 1 && seen.every(id => typeof id === 'string'), `a press on the circle spots ${seen.length - late.seen} birds`); check(await run(() => T.$('#watch').classList.contains('note')), 'the watch does not say what you spotted') } else faults.push('no bird to press on')
  check(late.tried > 1 && late.soon === late.tried && !late.old, `late taps: ${JSON.stringify(late)}`); notes.push(`${late.soon} late taps counted`)
  // By the map: a named place, the middle of the lake, and far outside.
  await run(() => T.wake()); await p.click('#watch'); await look('map'); const box = await p.locator('#chart').boundingBox()
  for (const [fx, fy, where] of [[.5, .5, 'the middle of the lake'], [.04, .04, 'the edge of the sheet'], [.3, .82, 'the far shore']]) { if (!await run(() => T.seen(T.$('#log')) || !T.wake())) await p.click('#watch'); await p.locator('#chart').click({position: {x: box.width * fx, y: box.height * fy}}); await run(async () => { await T.nap(20); await T.free(); T.step() }); const r = await run(async () => { const {W} = lap.world, {roam} = lap; return {x: roam.x, z: roam.z, wet: W.wet(roam.x, roam.z), deck: !!W.onDeck(roam.x, roam.z), loose: await T.loose()} }); check((r.wet > -.5 || r.deck) && r.loose, `a tap on ${where} puts you nowhere good (${JSON.stringify(r)})`) }
  await run(() => T.wake()); await p.click('#watch'); await run(async () => { T.$('#places h3 button').click(); await T.nap(20); await T.free(); T.step() }); check(await run(() => Math.hypot(lap.roam.x - lap.world.W.trail.at(5)[0], lap.roam.z - lap.world.W.trail.at(5)[1]) < 25), 'a named place is not where the map takes you')
  // Out to the edge of the map, fast.
  const edge = await run(async () => { const {W} = lap.world; await lap.goTo(...W.trail.at(2600)); const [x, z] = [lap.roam.x, lap.roam.z], a = Math.atan2(x + 800, -(z - 500)); let said = false; const r = await T.go(700, a, 14, () => (said ||= /map goes/.test(T.$('#hint').textContent)) && lap.roam.v < .8); return {...r, said, room: lap.roam.edge, gone: Math.hypot(r.x - x, r.z - z)} }); check(edge.room >= 210, `ran off the map (${JSON.stringify(edge)})`)
  if (edge.said) notes.push('the edge'); else notes.push(`stopped ${Math.round(edge.gone)} m out by ${edge.why ?? 'nothing'}`)
  // Two minutes of going anywhere at any pace.
  const miles = await run(async () => { let a = 7; const R = () => (a = a * 16807 % 2147483647) / 2147483647, from = lap.roam.gone; await lap.goTo(...lap.world.W.trail.at(6300)); let h = 0; for (let k = 0; k < 32; k++) { h += (R() - .5) * 2.6; await T.go(80, h, [1.8, 3.6, 6, 12, 20][k % 5]); if (lap.roam.v < .3 && !await T.loose()) T.bad.add(`stuck at ${lap.roam.x.toFixed(1)}, ${lap.roam.z.toFixed(1)}`) } return lap.roam.gone })
  notes.push(`${(miles / 1000).toFixed(1)} km on foot`); faults.push(...await run(() => [...T.bad]))
  // Both hands at once, and the hour.
  await run(async () => { lap.throttle(0); await lap.goTo(...lap.world.W.trail.at(6900)); for (let k = 0; k < 20; k++) T.step() })
  if (hands) {
    const L = await p.locator('#lever').boundingBox(), cdp = await context.newCDPSession(p), at = (x, y, id) => ({x, y, id}), yaw = await run(() => lap.run.yaw), send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints}), a = [L.x + L.width / 2, L.y + L.height - 40], b = [width - 90, height * .55]
    await send('touchStart', [at(...a, 1)]); await send('touchStart', [at(...a, 1), at(...b, 2)]); for (let k = 1; k <= 8; k++) await send('touchMove', [at(a[0], a[1] - k * 9, 1), at(b[0] - k * 11, b[1], 2)]); const r = await run(() => { for (let k = 0; k < 20; k++) T.step(); return {v: lap.ride.v, yaw: lap.run.yaw, drag: lap.run.drag} }); await send('touchEnd', []); check(r.v > 2 && Math.abs(r.yaw - yaw) > .2 && r.drag, `two thumbs do not work together (${JSON.stringify(r)})`); check(await run(() => lap.ride.v > 2), 'the lever does not stay where it is left')
    await p.touchscreen.tap(...await run(() => { const k = T.$('#knob').getBoundingClientRect(); return [k.x + k.width / 2, k.y + k.height / 2] })); check(await run(() => lap.ride.v === 0), 'a tap on the lever does not stop you'); notes.push('two thumbs')
  } else {
    const r = async (key, f, n) => { await p.keyboard.down(key); const v = await run(f, n); // at their fastest: among trunks one frame says little
      await p.keyboard.up(key); return v }, was = await run(() => lap.run.yaw), top = n => { let v = 0; for (let k = 0; k < n; k++) { T.step(); v = Math.max(v, lap.roam.v) } return v }, v = await r('w', top, 40), turned = await r('ArrowLeft', () => { for (let k = 0; k < 20; k++) T.step(); return lap.run.yaw }); check(v > 2, 'W does not go'); check(turned < was - .5, 'the arrows do not turn'); await p.keyboard.down('Shift'); const fast = await r('w', top, 60); await p.keyboard.up('Shift'); check(fast > v * 1.5, `Shift is no faster (${fast.toFixed(1)} m/s, was ${v.toFixed(1)})`); await run(() => { for (let k = 0; k < 60; k++) T.step() }); check(await run(() => lap.roam.v < .2), 'letting go of the keys does not stop you'); notes.push('keys')
  }
  // Your wrist: the ring round the glass turns the morning, and the slider does the same for the keys.
  await run(() => { lap.throttle(0); T.wake() }); const turned = await run(() => { const r = T.$('#watch').getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, R = r.width * .47, was = lap.roam.when, send = (type, a) => T.$('#watch').dispatchEvent(new PointerEvent(type, {pointerId: 5, bubbles: true, clientX: x + Math.sin(a) * R, clientY: y - Math.cos(a) * R})); send('pointerdown', 0); for (let k = 1; k <= 10; k++) send('pointermove', k * .1); send('pointerup', 1); return (lap.roam.when - was) * 6.182 / 1000 }); check(turned > 7 && turned < 13, `the ring of the watch does not turn the hour (${turned})`)
  await run(() => T.wake()); await p.click('#b-hour'); await look('the hour'); await run(() => { const w = T.$('#when'); w.value = 322; w.dispatchEvent(new Event('input')); T.step() }); check(await run(() => T.$('#time').textContent.startsWith('5:22')), 'the hour does not change'); const sky = await run(() => lap.world.U.sun.value.y); await run(() => { const w = T.$('#when'); w.value = 380; w.dispatchEvent(new Event('input')); T.step() }); check(await run(y => lap.world.U.sun.value.y > y + .1, sky), 'the sun does not follow the hour'); notes.push('any hour')
}

/** Every line that can be said, to everybody, in the smallest window there is. */
async function narrow() {
  await start(); await look('run'); let lines = 0
  const res = await run(() => { const out = [], {club, script, finale, detour, arrived, nearSign, atSign} = lap, all = new Set(), flat = v => typeof v === 'string' ? all.add(v) : Array.isArray(v) ? v.forEach(flat) : v?.text && flat(v.text)
    for (const m of [null, ...club.people]) { for (const list of Object.values(script(m, club.people[0]))) for (const l of list) { flat(l.say ?? []); flat(l.ask ?? []); for (const r of l.replies ?? []) flat(r.say) } const f = finale(m); flat([f.say, f.after]); for (const o of [detour, arrived]) for (const g of Object.values(o)) flat(g(m)); for (const q of club.people) flat(nearSign(q, m, club.people[0]) ?? []) }
    T.$('#pop').hidden = false; const free = innerHeight - 88; for (const t of all) { T.$('#line').textContent = t; const r = T.$('#pop').getBoundingClientRect(); if (r.top < 88 || r.height > free * .62) out.push(`too long: “${t.slice(0, 70)}…”`); if (T.$('#line').scrollWidth > T.$('#line').clientWidth + 1) out.push('a word is too wide: ' + t.slice(0, 60)) }
    for (const list of Object.values(script(lap.me, club.people[0]))) for (const l of list) if (l.ask) { T.$('#line').textContent = l.ask; T.$('#replies').textContent = ''; for (const r of l.replies) { const b = document.createElement('button'); b.textContent = r.text; T.$('#replies').append(b) } out.push(...T.fits('a question')); if (T.$('#pop').getBoundingClientRect().top < 60) out.push('a question with its answers is too tall') } T.$('#replies').textContent = ''; T.$('#pop').hidden = true; return {out, lines: all.size} })
  faults.push(...res.out); lines = res.lines
  for (const g of await run(() => lap.club.people.map((_, i) => i))) faults.push(...await run(i => { const q = lap.club.people[i]; lap.page(q, lap.atSign(q, q === lap.me, lap.me)); T.$('#book').hidden = false; const o = T.fits('page ' + q.call); T.$('#book').hidden = true; return o }, g))
  await run(() => { T.$('#run').click(); for (let k = 0; k < 40; k++) T.step(); T.wake() }); await look('watch'); await p.click('#b-log'); await look('map'); await p.click('#other'); await run(() => { lap.throttle(3.6); for (let k = 0; k < 10; k++) T.step() }); await p.waitForTimeout(450); await look('free'); await run(() => { lap.throttle(0); T.$('#prompts').textContent = ''; for (const q of lap.club.people) { const b = document.createElement('button'); b.textContent = `Read ${q.call}’s sign`; T.$('#prompts').append(b) } }); faults.push(...(await run(() => T.fits('the names of signs'))).filter(f => /side|button/.test(f))); await run(() => { T.$('#prompts').textContent = '' })
  await run(() => T.wake()); await run(() => T.nap(450)); await look('watch when free'); await p.click('#b-hour'); await look('the hour'); await p.click('#b-hour'); await p.click('#watch'); await look('map when free'); await p.click('#log .close'); await run(() => T.wake()); await p.click('#b-set'); await look('settings when free'); await p.click('#hands'); await p.click('#set .close'); await run(() => T.step()); await look('lever on the right'); notes.push(`${lines} lines fit`)
}
