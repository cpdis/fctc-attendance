// The Wednesday Lap: moving about, signs, side routes, the one who talks to you, the last scene, and going from stretch to stretch.
import * as THREE from 'three'
import {createScene} from './scene.js'
import {END, START, clamp, concrete, data, floor, lerp, mulch, onDeck, paving, side, smooth, trail, wet} from './world.js'
import {$, calm, el, figures, pause, press, touch} from './dom.js'
import {clock, keep, km, lapAt, saved, seats, stop, stops, store} from './lap.js'
import {Card, Chart} from './map.js'
import {drawBook, logbook, page} from './page.js'
import {voice} from './people.js'
import {Sound} from './sound.js'
import {afterBook, along, arrived, atSign, callOf, club, detour, finale as lastWords, inPerson, leftBook, list, looks, nearSign, script, spotLine, spotted, who} from './story.js'

const turn = (a, b) => { let d = (b - a) % 6.28319; if (d > 3.14159) d -= 6.28319; if (d < -3.14159) d += 6.28319; return d }

for (const p of club.people) p.call = callOf(p.name)
const PACES = [['Easy', '5:30'], ['Steady', '4:15'], ['Quick', '3:30']], speedOf = i => { const [m, s] = PACES[i][1].split(':').map(Number); return 1000 / (m * 60 + s) }
const sound = new Sound(), canvas = $('view'), card = new Card($('card'), calm)
let world, at = null, me = null, mate, plan = [], lines = {}, ready = false, busy = false, loading = false, junction = 0
const run = {mode: 'title', s: 0, v: 0, go: false, held: false, pace: 1, route: 'trail', h: 0, dir: 1, phase: 0, foot: 0, head: 0, look: 0, tilt: 0, touched: -9, blend: null, time: 0, finale: null}
/** What this lap has seen so far. It is what gets saved, so you can put the phone away and carry on later. */
const fresh = () => ({moving: 0, seen: [], passed: [], read: [], ran: [], skipped: [], said: [], been: [], book: false, animals: {}})
let trip = fresh()
const mark = (list, v) => { if (!list.includes(v)) { list.push(v); return true } return false }, here = () => lapAt(at, run.s), next = () => stops[at.i + 1]
const save = () => { if (run.mode === 'title' || run.ended || !at) return; keep({who: me?.name ?? '', stop: at.id, s: Math.round(run.s), pace: run.pace, ...trip}) }

// ---------------------------------------------------------------- the one who talks, on the radio or running with you
const radio = {queue: [], until: 0, open: false, asked: null, said: []}
function say(texts, {now = false} = {}) { if (now) hush(); radio.queue.push(...[].concat(texts).map(t => typeof t === 'string' ? {text: t} : t)) }
function hush() { radio.queue.length = 0; radio.until = 0; if (radio.asked) { radio.asked = null; $('replies').textContent = '' } }
const quiet = () => !radio.open && !radio.queue.length, crackle = on => { if (!inPerson) sound.radio(on) }
function speak(dt) {
  voice.on = radio.open && !radio.asked && radio.until > .9
  if (radio.asked) return
  radio.until -= dt; if (radio.until > 0) return
  const n = radio.queue.shift()
  if (!n) { if (radio.open) { radio.open = false; crackle(false); $('pop').hidden = true } return }
  if (!radio.open) crackle(true)
  radio.open = true; $('pop').hidden = false; $('line').textContent = n.text; $('tag').textContent = n.tag ?? ''; $('replies').textContent = ''; radio.said.push([n.text, false]); radio.until = 1.7 + n.text.length / 15; if (n.look != null) glance(n.look, radio.until)
  if (n.replies) { radio.asked = n; radio.left = 13; for (const r of n.replies) $('replies').append(press(r.text, () => answer(r))) }
}
/** Turns your head for you, gently, towards what is being talked about, unless you are looking somewhere yourself. `to` is degrees to the
 *  right of the way you run, or 'sun'. A list looks from one to the next. */
const SEEK = 6, HOP = 45 // metres before the end of a stretch, where the hint says that the map takes over
function glance(to, seconds) { if (!calm) run.glance = {list: [].concat(to), from: run.time, each: seconds / [].concat(to).length} }
function gaze() {
  if (run.seek) { const {t, until} = run.seek, a = t.at(), c = cam.p; if (run.time < until && !trip.seen.includes(t.id) && t.live() && run.touched < until - SEEK) { run.up = clamp(Math.atan2(a.y - c.y, Math.hypot(a.x - c.x, a.z - c.z)), -.6, .8); return clamp(turn(run.head, Math.atan2(a.x - c.x, c.z - a.z)), -2.5, 2.5) } run.seek = null }
  const g = run.glance; if (!g) return null; const i = Math.floor((run.time - g.from) / g.each); if (run.touched > g.from || i >= g.list.length) { run.glance = null; return null }
  const to = g.list[i]; return to === 'sun' ? clamp(turn(run.head, Math.atan2(world.U.sun.value.x, -world.U.sun.value.z)), -1.4, 1.4) : to * Math.PI / 180
}
function answer(r) { radio.asked = null; $('replies').textContent = ''; radio.until = 0; if (r) { radio.said.push([r.text, true]); radio.queue.unshift(...r.say.map(t => ({text: t}))); crackle(true) } }
/** Says what belongs to this spot, once a lap: lines for the place, a sign coming up, the turn-off to somewhere. */
function remark(was) {
  const come = m => was < m && run.s >= m, once = (key, what, idle, look, rest = 0) => { if (idle && (!quiet() || run.time < (radio.rest ?? 0)) || !what?.length || !mark(trip.said, key)) return; say(what.map((t, i) => ({...typeof t === 'string' ? {text: t} : t, ...!i && look != null ? {look} : {}}))); if (rest) radio.rest = run.time + 4 + rest }
  for (const l of lines[at.id] ?? []) if (come(START + l.at)) once(at.id + l.at, l.ask ? [{text: l.ask, replies: l.replies}] : l.say, false, l.look, l.rest)
  if (side && come(junction - 34)) once('to ' + side.kind, detour[side.kind]?.(me))
  // Your own sign and your friend's are always announced. The rest only if nobody is talking, at any time until you are past.
  for (const g of world.signs) if (g.person && run.s >= g.s - 15 && was < g.s) { const mine = g.person === me; once('sign ' + g.person.name, nearSign(g.person, me, mate), !mine && g.person !== mate) }
  for (const g of world.signs) if (g.person && come(g.s)) mark(trip.passed, g.person.name)
}

// ---------------------------------------------------------------- moving about
const cam = {p: new THREE.Vector3(), yaw: 0, pitch: 0}
const blendFrom = T => { run.blend = {p: world.camera.position.clone(), yaw: cam.yaw, pitch: cam.pitch, t: 0, T: calm ? .01 : T} }
const face2 = (from, to) => { const d = to.clone().sub(from); return [Math.atan2(d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))] }
const underfoot = (x, z) => onDeck(x, z) ? 'deck' : paving(x, z) >= 0 || mulch(x, z) ? 'sand' : concrete(x, z) ? 'concrete' : 'road'
let lock = null
/** Keeps the phone awake while you run, where the browser lets a page ask for that. */
async function awake(on) { try { if (on && !lock) lock = await navigator.wakeLock?.request('screen') ?? null; else if (!on) { await lock?.release(); lock = null } } catch { lock = null } }
function hint(text, ms = 5000) { $('hint').textContent = text; clearTimeout(hint.t); if (ms) hint.t = setTimeout(() => { $('hint').textContent = '' }, ms) }
function go(on) { run.go = on; $('run').setAttribute('aria-pressed', on); $('run').firstChild.textContent = on ? 'Stop' : 'Run'; awake(on); if (on) hint(''); if (on && !run.hinted) { run.hinted = true; hint(touch ? 'Drag anywhere to look around.' : 'Drag to look around. Space stops and starts.', 6000) } }
const tell = () => { const lap = here(); figures($('km'), km(lap)); figures($('time'), clock(lap)); return lap }
/** Puts you somewhere on the stretch that is loaded. */
function put(s, moving = false) { leave(); run.route = 'trail'; run.mode = 'run'; run.s = clamp(s, START, END - .5); run.v = 0; run.head = trail.heading(run.s + 3); run.look = 0; run.tilt = -.03; run.blend = null; world.bunch.show(true); world.bunch.place(run.s, null, moving ? speedOf(run.pace) : 0, at === stops[0] && s < START + 2); run.glance = null; hush(); shown = ''; prompts(); tell() }
function leave() { for (const id of ['book', 'log', 'end']) $(id).hidden = true; run.sign = null; run.ending = 0; run.resume = false }
const black = async act => { $('fade').classList.remove('off'); await pause(calm ? 10 : 460); act(); await pause(160); $('fade').classList.add('off') }
const jump = s => black(() => { go(false); put(s) })

/** What there was to spot. The crates don't need pointing out. */
const animals = () => { for (const t of world.targets) if (t.id !== 'crates') trip.animals[t.id] = t.name }
/** Gives whoever runs with you, and whoever waits at the end, their own clothes. */
const dressed = () => {
  const host = lastWords(me).who, mate = looks[who(me)] ?? {}, others = Object.entries(looks).filter(([n, l]) => l.pack && n !== me?.name && n !== who(me) && club.day.names.includes(n)).map(([, l]) => l)
  run.finale?.dress?.(looks[host] ?? host, others); world.bunch.cast({...mate, ...mate.run}, others)
}

/** Says how far along the building is, on the title screen the first time and on the map card after that. It counts what is really done. */
const told = (f, text) => { if (!ready) loaded.show(.5 + f / 2, text); card.told(f, text) }
/** Puts up one stretch. Nothing of this shows: the map card is in front. */
async function load(to, first = 0) {
  loading = true; await world.show(to.id, (f, text) => told(first + (1 - first) * (f - .35) / .65, text)); at = to; $('skip').lastChild.textContent = next() ? 'to ' + next().short : 'to the end'
  junction = 0; if (side) { let best = 1e9; const [x, z] = side.at(0); for (let i = START; i < END; i++) { const p = trail.at(i), d = Math.hypot(p[0] - x, p[1] - z); if (d < best) { best = d; junction = i } } }
  animals()
  run.finale = world.dress?.finale ?? null; world.bunch.home = run.finale?.at ?? 1e9; dressed(); run.finale?.set?.(0); if (world.hide) drawBook(world.hide); sound.place(at.id); seat()
}
/** Paints everyone's name on the signs of this stretch. A sign with nobody on it is waiting for someone. */
function seat() { world.signs.forEach((g, i) => { const p = plan.find(q => q.stop === at && q.i === i)?.person ?? null; if (g.person !== p) g.set(p) }) }
/** Goes to any place on the lap by way of the map card. You come out of it running if you went in running. */
async function travel(to, s, {from = at ? here() : 0, skipping = false} = {}) {
  if (busy) return; busy = true; const going = run.go || run.mode === 'there' || run.route === 'side', goal = lapAt(to, s)
  if (skipping && goal > from + 5) trip.skipped.push([Math.round(from), Math.round(goal)])
  await card.open({name: to.name, line: to.line, ahead: ahead(to), from, to: goal, run: trip.ran, skipped: skipping ? trip.skipped.slice(0, -1) : trip.skipped})
  $('hud').hidden = true; $('title').classList.add('gone'); leave(); hush(); $('pop').hidden = true; radio.open = false; run.mode = 'map'
  const drawn = Promise.all([card.draw(clamp(900 + Math.abs(goal - from) * .45, 1200, 1900)), pause(1600)])
  try { if (!ready) await opening; if (at !== to) await load(to); else seat(); put(s, going); loading = true; update(.016); world.warm(); world.settle() } catch (e) { return broken(e) }
  await drawn; loading = false; $('hud').hidden = false; if (going) { go(true); run.v = speedOf(run.pace) } $('fade').classList.add('off'); await card.close(); busy = false; save()
}
/** Who has the signs on the next stretch, for the map card. */
const ahead = t => { const who = plan.filter(q => q.stop === t).map(q => q.person === me ? 'you' : q.person.call.replaceAll(' ', '\u00a0')); return who.length ? `Signs ahead: ${list(who)}` : '' }
/** On to whatever comes next: another stretch, or the last scene. */
function skip() { if (busy || run.mode === 'title') return; if (run.mode === 'finale') { hush(); return } if (next()) travel(next(), next().start, {skipping: true}); else if (run.finale && !run.ended) { trip.skipped.push([Math.round(here()), Math.round(lapAt(at, run.finale.at))]); lastScene() } else { run.s = END; finish() } }

function openSign(g) {
  if (!g.person || busy) return; const running = run.go || run.v > 1; blendFrom(1.1); run.mode = 'sign'; run.sign = g; go(false); run.resume = running; const mine = g.person === me, note = atSign(g.person, mine, me); page(g.person, note); showBook(running ? 'Keep running' : 'Close')
  mark(trip.passed, g.person.name); if (mark(trip.read, g.person.name)) { radio.said.push(...note.map(t => [t, false])); crackle(true) } prompts()
}
function showBook(close) { $('book').querySelector('.close').textContent = close; $('book').hidden = false; $('book').scrollTop = 0; $('book').querySelector('.close').focus({preventScroll: true}); sound.page() }
function closeBook() {
  const on = run.resume; if (run.mode === 'sign') { blendFrom(.9); run.mode = 'run'; run.sign = null } $('book').hidden = true; run.resume = false; sound.page()
  if (run.mode === 'there' && side.kind === 'hide' && !trip.book) { trip.book = true; say(afterBook(me), {now: true}) } prompts(); canvas.focus({preventScroll: true}); if (on) go(true)
}
/** Which way you look once you are there: from the mound that is the sun on the left and the city on the right. */
const VIEW = {mound: 118}, facing = () => { const to = side.look ?? VIEW[side.kind]; return to === undefined ? side.heading(side.length) : to * Math.PI / 180 }
const longWay = () => side.length > 40, sideSpeed = () => side.kind === 'hide' ? 2.5 : Math.max(3.4, speedOf(run.pace))
function turnOff() { run.route = 'side'; run.h = 0; run.dir = 1; run.mode = 'run'; blendFrom(.8); run.look = 0; go(true); prompts() }
function arrive() { run.mode = 'there'; blendFrom(1.5); go(false); run.v = 0; run.look = 0; run.tilt = 0; if (mark(trip.been, side.kind)) say(arrived[side.kind]?.(me) ?? [], {now: true}); prompts() }
function backToTrail() {
  const missed = side.kind === 'hide' && !trip.book ? leftBook(me) : []; if (missed.length) trip.book = true
  if (longWay()) { const v = speedOf(run.pace); black(() => { hush(); put(junction + 1, true); go(true); run.v = v; say(missed) }); return } // nobody wants to run the same boards twice
  say(missed, {now: missed.length > 0}); run.mode = 'run'; run.route = 'side'; run.dir = -1; run.h = side.length - 1; blendFrom(1.2); run.look = 0; go(true); prompts() }

// ---------------------------------------------------------------- the last scene, and the end
function lastScene() {
  if (!run.finale || run.mode === 'finale' || busy) return; busy = true; go(false); $('drive').hidden = true
  black(() => { leave(); hint(''); run.mode = 'finale'; run.route = 'trail'; run.s = run.finale.at; run.v = 0; run.look = run.tilt = 0; run.blend = null; run.hug = {k: 0, on: false, done: false}; world.bunch.show(false); run.finale.set?.(0); $('teller').textContent = lastWords(me).who; say(lastWords(me).say, {now: true}); shown = ''; prompts(); busy = false })
}
function hug() { run.hug.on = true; hush(); sound.hug?.(); prompts() }
/** Walks through the hug. With less motion asked for, it is three pictures instead: before, during and after. */
function embrace(dt) {
  const h = run.hug; if (!h.on || h.done) return; h.t = (h.t ?? 0) + dt; const long = run.finale.seconds ?? 3.4, was = h.k
  if (calm) { $('fade').classList.toggle('off', h.t > .3 && h.t < 2.9 || h.t > 3.3); h.k = h.t < .3 ? 0 : h.t < 3.1 ? .56 : 1 } else h.k = Math.min(1, h.t / long)
  if (h.k !== was) run.finale.set?.(h.k); if (h.k === 1 && (!calm || h.t > 3.3)) { h.done = true; run.look = run.tilt = 0; say(lastWords(me).after, {now: true}); run.ending = 16 }
}
function finish() {
  if (run.ended) { go(false); return } run.ended = true; keep(null); go(false); if (run.mode !== 'finale') { run.mode = 'end'; run.ending = 6 }
  prompts()
}
function endCard() {
  const all = Object.keys(trip.animals).length, missed = Object.entries(trip.animals).filter(([id]) => !trip.seen.includes(id)).map(e => e[1].toLowerCase()), n = all - missed.length
  const whole = lapAt(at, run.finale?.at ?? END), rows = [['Once round', `${km(whole)}, back at ${clock(whole)}`], ['Signs passed', trip.passed.length === plan.length ? `All ${plan.length}` : `${trip.passed.length} of ${plan.length}`], ['Spotted', all ? !n ? 'Nothing yet' : n === all ? `All ${all}` : `${n} of ${all}` + (missed.length < 4 ? `. Missed: ${missed.join(', ')}` : '') : 'Nothing yet']], d = $('end-facts'); d.textContent = ''; for (const [a, b] of rows) d.append(el('dt', a), el('dd', b))
  $('end').hidden = false; hush(); prompts(); $('again').focus({preventScroll: true})
}

let shown = ''
function prompts() {
  const p = []
  if (run.mode === 'run' && run.route === 'trail') {
    for (const g of world.signs) if (g.person && run.s > g.s - 15 && run.s < g.s + 5) p.push([g.person === me ? 'Read your sign' : `Read ${g.person.call}’s sign`, () => openSign(g)])
    if (side && run.s > junction - 24 && run.s < junction + 5) p.push([(side.ask ?? 'Turn left to the bird hide') + (side.length > 120 ? `, ${Math.max(1, Math.round(side.length / sideSpeed() / 60))} min` : ''), turnOff])
  }
  if (run.mode === 'run' && run.route === 'side' && run.dir > 0 && longWay() && run.h > 12) p.push([side.back ?? 'Back to the trail', backToTrail])
  if (run.mode === 'there') { if (side.kind === 'hide' && $('book').hidden) p.push(['Read the logbook', () => { logbook(); showBook('Close'); prompts() }]); p.push([side.back ?? 'Back to the trail', () => { if (!$('book').hidden) closeBook(); backToTrail() }]) }
  if (run.mode === 'finale' && run.hug && !run.hug.on) p.push(quiet() && !radio.queue.length ? [lastWords(me).hug, hug] : ['Skip the speech', () => { hush(); radio.until = 0 }])
  if (run.ended && !busy && run.mode !== 'finale' || run.hug?.done && run.mode === 'finale') p.push(['Finish', endCard])
  $('low').hidden = !$('end').hidden; $('hint').hidden = run.mode === 'sign'; $('prompts').hidden = !$('book').hidden && run.mode === 'sign'; $('drive').hidden = run.mode !== 'run'; $('skip').hidden = run.ended
  const key = p.map(q => q[0]).join('|') + $('book').hidden; if (key === shown) return; shown = key
  $('prompts').textContent = ''; for (const [t, f] of p) $('prompts').append(press(t, f)); run.prompt = p[0]?.[1]
}

// ---------------------------------------------------------------- places: the map, every stretch and every sign
const chart = new Chart($('chart'))
function places() {
  $('log').hidden = false; chart.fit([34, 24, 34, 40]); chart.top.textContent = ''; chart.mark(trip.ran, trip.skipped)
  const visit = (t, s) => { $('log').hidden = true; if (t === at) jump(s); else travel(t, s) }, list = $('places'); list.textContent = ''
  for (const t of stops) { const b = press(String(t.i + 1), () => visit(t, t.start), 'post tap' + (t === at ? ' on' : '')); b.setAttribute('aria-label', t.name); chart.pin(lapAt(t, (t.start + t.end) / 2), b, 21) }
  if (at) chart.pin(here(), el('i', null, 'dot'))
  for (const t of stops) {
    const box = el('section'), h = el('h3'), b = press('', () => visit(t, t.start)); b.append(el('b', `${t.i + 1}. ${t.name}`), el('small', `${km(lapAt(t, t.start))}, ${clock(lapAt(t, t.start))}`)); if (t === at) b.classList.add('on'); h.append(b); box.append(h); const row = el('div', null, 'chips')
    for (const q of plan) if (q.stop === t) { const {name, call} = q.person, c = press(q.person === me ? 'You' : call, () => visit(t, t.signs[q.i].s - 9), (trip.passed.includes(name) ? 'been' : '') + (q.person === me ? ' me' : '')); c.setAttribute('aria-label', (q.person === me ? 'Your sign' : `${call}’s sign`) + (trip.passed.includes(name) ? ', passed' : '')); row.append(c) }
    if (t === at && side) row.append(press(side.name ?? {hide: 'Bird hide', mound: 'Top of the mound', boardwalk: 'Boardwalk'}[side.kind] ?? 'Side path', () => visit(t, junction - 14), 'spot')); if (row.children.length) box.append(row); list.append(box)
  }
  $('tally').textContent = `${trip.passed.length} of ${plan.length} signs passed`
  const s = $('said'); s.textContent = ''; if (!radio.said.length) s.append(el('p', `Nothing yet. Start running and ${who(me)} will ${inPerson ? 'come with you' : 'find you'}.`, 'none')); for (const [t, mine] of radio.said) s.append(el('p', mine ? 'You: ' + t : t, mine ? 'me' : ''))
}

// ---------------------------------------------------------------- each frame
function update(dt) {
  run.time += dt; const {camera} = world
  world.U.time.value = run.time
  if (run.mode === 'title') { const t = run.time * .05; cam.p.set(...eye(START + .7 + Math.sin(t) * .6, 0)); cam.yaw = trail.heading(START + 6) + Math.sin(t * 1.3) * .10 - (innerWidth < 820 ? 0 : .34); cam.pitch = innerWidth < 820 && innerHeight > 500 ? -.22 : .03 } // the names cover the lower part of a phone and the left half of anything wider, so those who wait go above them or beside them
  else {
    const want = run.mode === 'run' && (run.go || run.held) ? (run.route === 'side' ? sideSpeed() : speedOf(run.pace)) : 0; run.v = lerp(run.v, want, 1 - Math.exp(-dt * (want ? 2.2 : 4.5))); if (run.v < .02) run.v = 0
    if (run.mode === 'run') {
      const d = run.v * dt; if (run.v > .3 && run.route === 'trail') trip.moving += dt
      if (run.route === 'trail') {
        const was = run.s; run.s += d; if (d && !busy) remark(was)
        const to = next(); if (to && !busy && was < END - HOP && run.s >= END - HOP) hint(`Coming up: the map hops you ${km(lapAt(to, to.start) - lapAt(at, END))} on, to ${to.short}.`, 0)
        if (run.finale && !run.ended && run.s >= run.finale.at) lastScene()
        else if (run.s >= END) { if (next()) { if (!busy) travel(next(), next().start, {skipping: true}) } else { run.s = END; finish() } }
      } else { const was = run.h; run.h += d * run.dir; if (run.dir > 0) for (const l of along[side.kind]?.(me) ?? []) if (was < l.at && run.h >= l.at && mark(trip.said, side.kind + l.at)) say(l.say); if (run.dir > 0 && run.h > side.length - (side.kind === 'hide' ? 2.2 : .4)) arrive(); else if (run.dir < 0 && run.h <= 0) { run.route = 'trail'; run.s = junction + .5; blendFrom(.7); prompts() } }
      const target = run.route === 'trail' ? trail.heading(run.s + 3.5) : side.heading(clamp(run.h + 2 * run.dir, 0, side.length)) + (run.dir < 0 ? Math.PI : 0); run.head += turn(run.head, target) * (1 - Math.exp(-dt * 3.2))
      if ((run.seek || run.v > 1 && run.time - run.touched > 1.8) && !run.drag) { const to = gaze(), k = Math.exp(-dt * (run.seek ? calm ? 50 : 3 : to === null ? 1.3 : 1.1)); run.look = lerp(to ?? 0, run.look, k); run.tilt = lerp(run.seek ? run.up : -.035, run.tilt, k) }
    }
    const cadence = run.v < 1 ? run.v * 1.9 : 2.35 + run.v * .13, before = run.phase; run.phase += dt * cadence; const m = calm ? 0 : smooth(.2, 2.4, run.v), f = run.phase % 1
    if (run.v > .5 && Math.floor(run.phase) !== Math.floor(before)) { run.foot ^= 1; sound.step(underfoot(cam.p.x, cam.p.z), run.foot, run.v) }
    if (run.mode === 'sign') { const v = run.sign.view(camera.aspect, camera.fov, beside()), [a, b] = face2(v.p, v.look); cam.p.copy(v.p); cam.yaw = a + run.look * .4; cam.pitch = b + run.tilt * .4 }
    else if (run.mode === 'finale') {
      // On a phone the words are at the bottom, so everyone goes a little higher, except in a photo.
      embrace(dt); run.finale.meet?.(!run.hug.on && Math.abs(run.look) > .3); if (!run.drag && run.glance && !run.hug.on) { run.look = lerp(gaze() ?? 0, run.look, Math.exp(-dt * 1.5)); run.home = 2.5 } else if (run.home > 0 && !run.drag && run.touched < run.time - 2) { run.home -= dt; run.look *= Math.exp(-dt * 1.8) } const words = innerWidth > innerHeight * .8 || run.shooting ? 0 : .13 * (1 - smooth(.08, .3, run.hug.k)) + ($('end').hidden && quiet() ? .06 : .17) * smooth(.8, 1, run.hug.k); run.low = lerp(run.low ?? words, words, calm ? 1 : 1 - Math.exp(-dt * 3))
      const {k, on, done} = run.hug, v = run.finale.view(k), [a, b] = face2(v.p, v.look), free = on && !done ? 0 : 1; cam.p.copy(v.p); cam.yaw = a + run.look * free; cam.pitch = b + run.tilt * free - run.low; camera.userData.roll = v.roll ?? 0
    }
    else if (run.mode === 'there') { const [x, z] = side.at(side.length); if (side.kind === 'hide') { cam.p.copy(world.hide.eye); cam.yaw = world.hide.dir + run.look; cam.pitch = run.tilt - .05 } else { cam.p.set(x, floor(x, z) + 1.64, z); cam.yaw = facing() + run.look; cam.pitch = run.tilt - .04 } }
    else {
      const [x, y, z] = run.route === 'trail' ? eye(run.s, Math.sin(run.phase * Math.PI) * .022 * m) : (() => { const [a, b] = side.at(run.h); return [a, floor(a, b) + 1.64, b] })()
      cam.p.set(x, y + m * (Math.sin(f * Math.PI) * .062 - .035), z); const rise = run.route === 'side' ? Math.atan2(floor(...side.at(clamp(run.h + 3 * run.dir, 0, side.length))) - floor(x, z), 3) : 0; run.rise = lerp(run.rise ?? 0, rise, 1 - Math.exp(-dt * 2.5)); cam.yaw = run.head + run.look; cam.pitch = run.tilt + run.rise * .8; camera.userData.roll = m * Math.sin(run.phase * Math.PI) * .0035
    }
  }
  let p = cam.p, yaw = cam.yaw, pitch = cam.pitch
  if (run.blend) { const b = run.blend; b.t += dt / b.T; if (b.t >= 1) run.blend = null; else { const k = b.t * b.t * (3 - 2 * b.t); p = b.p.clone().lerp(cam.p, k); yaw = b.yaw + turn(b.yaw, cam.yaw) * k; pitch = lerp(b.pitch, cam.pitch, k); cam.yaw = yaw; cam.pitch = pitch } }
  camera.position.copy(p); world.aim(yaw, pitch, run.mode === 'run' || run.mode === 'finale' ? camera.userData.roll ?? 0 : 0)
  world.creatures.update(run.time, dt, p); world.dress?.update?.(run.time, dt, p); if (run.mode !== 'title') world.bunch.update(dt, run.route === 'trail' ? run.s : junction, run.route === 'trail' ? run.v : 0, END + 24, p, yaw); else world.bunch.wait(dt, START, p)
  if (run.mode !== 'title') {
    if (radio.asked && run.v > .5 && (radio.left -= dt) < 0) answer(null)
    $('pop').classList.toggle('wait', !$('book').hidden); if (!run.shooting && $('book').hidden && !busy) speak(dt)
    if (run.ending && !run.shooting && ((run.ending -= dt) <= 0 || quiet())) { run.ending = 0; if (!run.ended) { run.ended = true; keep(null) } endCard() }
    ring(p)
    if ((run.tick = (run.tick ?? 0) - dt) < 0 && !busy) { run.tick = .15; prompts(); const lap = tell(); if (run.v > .5 && run.route === 'trail') { const r = trip.ran.at(-1); if (r && lap >= r[0] && lap - r[1] < 12) r[1] = Math.max(r[1], Math.round(lap)); else trip.ran.push([Math.round(lap), Math.round(lap)]) } if ((run.save = (run.save ?? 0) - 1) < 0) { run.save = 14; save() } }
  }
  world.bunch.light(p, run.mode === 'run' ? run.head : yaw)
  for (const g of world.signs) g.shine(dt, run.sign === g ? 1 : 0, g.person === me && !!me)
  const cars = world.dress?.cars?.map(g => { const dx = g.position.x - p.x, dz = g.position.z - p.z, d = Math.hypot(dx, dz), was = g.userData.d ?? d; g.userData.d = d; g.userData.v = lerp(g.userData.v ?? 0, dt > 0 ? clamp((was - d) / dt, -20, 20) : 0, .2); return {near: g.visible ? .20 / (1 + d * d / 40) : 0, pan: Math.sin(Math.atan2(dx, -dz) - yaw), closing: g.userData.v} })
  for (const r of world.bunch.list) if (r.clap > .5 && r.mesh.visible) { const beat = Math.floor(r.time * 1.9 + r.phase0 + .5); if (beat !== r.beat) { r.beat = beat; const dx = r.x - p.x, dz = r.z - p.z; sound.clap(1 / (1 + (dx * dx + dz * dz) / 60), Math.sin(Math.atan2(dx, -dz) - yaw) * .8) } }
  const w = Math.min(...[0, 8, 16].map(d => wet(p.x + Math.sin(yaw) * d, p.z - Math.cos(yaw) * d)), wet(p.x, p.z)); sound.update(dt, {water: smooth(9, 0, w), frogs: at.id === 'woods' ? smooth(26, 6, Math.hypot(p.x - 5, p.z - 4)) : smooth(12, 2, w) * .7, wind: .5 + .5 * Math.sin(run.time * .23), road: paving(p.x, p.z) < 4 ? 1 : .6, end: run.mode === 'finale' ? 1 : 0, cars, me: {x: p.x, z: p.z, yaw}, wet, seen: id => world.targets.find(t => t.id === id && t.live())?.at()})
}
const beside = () => { const W = innerWidth, H = innerHeight, b = W >= 820 ? 464 : H <= 500 && W > H ? Math.min(430, W * .56) : 0; return b ? {cx: (W - b) / 2 / W, cy: .5, w: (W - b) / W} : {cx: .5, cy: .235, w: 1} }
// You take the easy line past the branches too, and duck where the others would.
const eye = (s, sway) => { const h = trail.heading(s), [x, z] = trail.at(s), way = world.bunch.mine, u = sway + way.side(s); return [x + Math.cos(h) * u, floor(x, z) + 1.64 - way.drop(s), z + Math.sin(h) * u] }

const v3 = new THREE.Vector3()
function ring(p) { // a circle appears round an animal you have not spotted yet, or an arrow at the edge if it is out of the picture
  let hit = null, off = null, far = 1e9; const {camera} = world
  if (run.mode === 'run' || run.mode === 'there') for (const t of world.targets) {
    if (t.id === 'crates' || trip.seen.includes(t.id) || !t.live()) continue; const a = t.at(), d = p.distanceTo(a); if (d > t.range) continue
    if (!world.bunch.blocks(p, a)) t.clear = run.time; if (!(run.time - t.clear < .35)) continue // somebody is running in front of it
    v3.copy(a); v3.y += t.id === 'swans' ? .5 : .06; v3.project(camera); if (v3.z < 1 && Math.abs(v3.x) < .86 && Math.abs(v3.y) < .74) { hit = t; break }
    // One arrow each, for a few seconds, and only for what is close by.
    if (d > 32 || Math.abs(turn(run.head, Math.atan2(a.x - p.x, p.z - a.z))) > 1.7) { if (d > 32) t.told = 0; continue } t.told ||= run.time; if (d < far && run.time - t.told < 7) { far = d; off = t }
  }
  const r = $('ring'), o = $('aside'), shut = busy || !$('book').hidden || !$('log').hidden || run.shooting; if (shut) hit = off = null
  run.off = hit || run.seek || run.mode !== 'run' || run.drag ? null : off; o.hidden = !run.off
  if (run.off) { const a = run.off.at(), left = turn(cam.yaw, Math.atan2(a.x - p.x, p.z - a.z)) < 0; o.classList.toggle('left', left); o.setAttribute('aria-label', `Something is moving on your ${left ? 'left' : 'right'}. Look that way.`) }
  if (!hit) { r.hidden = true; run.target = null; return }
  r.hidden = false; r.style.transform = `translate(${((v3.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v3.y) / 2 * innerHeight).toFixed(1)}px)`; if (run.target !== hit) { run.target = hit; r.lastChild.textContent = 'What’s that?'; r.setAttribute('aria-label', 'Something is moving. Tap to spot it.') }
}
/** Turns your head to what the arrow points at, and holds it there as you go past. */
function lookThere() { if (run.off) run.seek = {t: run.off, until: run.time + SEEK} }
function spot() { const t = run.target; if (!t) return; mark(trip.seen, t.id); run.target = null; $('ring').hidden = true; sound.page(); sound.answer(t.id, t.at(), {x: cam.p.x, z: cam.p.z, yaw: cam.yaw}); const n = trip.seen.filter(id => trip.animals[id]).length; say({text: spotLine(spotted, t.id), tag: t.id in trip.animals ? `${n} spotted` : ''}, {now: !radio.asked}) }

// ---------------------------------------------------------------- photographs
const saver = window.claude?.use?.('downloads') // asked for early, so the button answers quickly
function photo(on) { if (on) { if (run.mode === 'run') go(false); $('log').hidden = true; $('book').hidden = true; if (run.mode === 'sign') { run.mode = 'run'; run.sign = null; run.resume = false } } $('hud').hidden = on; $('camera').hidden = !on; $('end').hidden = on || !run.ended || $('end').dataset.back !== '1'; run.shooting = on; if (!on) { $('zoom').querySelector('input').value = 0; zoom(0); prompts() } }
const baseFov = () => { const a = innerWidth / innerHeight; return a > 1 ? 56 : a > .75 ? 62 : 68 }
function zoom(k) { run.zoom = k; world.camera.fov = lerp(baseFov(), 16, Math.pow(k, .8)); world.camera.updateProjectionMatrix(); world.render.fresh = true }
let shot = null
async function shutter() {
  sound.click(); const {renderer, camera} = world, W = innerWidth, H = innerHeight, old = renderer.getPixelRatio(), k = Math.min(2.5, 1800 / Math.max(W, H)); world.resize(W, H, k); camera.fov = lerp(baseFov(), 16, Math.pow(run.zoom ?? 0, .8)); world.settle(24)
  const c = document.createElement('canvas'), w = canvas.width, h = canvas.height, b = Math.round(Math.min(w, h) * .035), foot = Math.round(b * 3.1); c.width = w + b * 2; c.height = h + b + foot; const g = c.getContext('2d'); g.fillStyle = '#f6f0e2'; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, b, b); g.fillStyle = '#1d2f52'; g.font = `${Math.round(b * 1.75)}px "Reenie Beanie"`; g.textBaseline = 'middle'; g.fillText(`${me ? me.call + ', ' : ''}Herdsman Lake, 14 October 2026`, b * 1.2, h + b + foot / 2, w * .96)
  world.resize(W, H, old); zoom(run.zoom ?? 0); const url = c.toDataURL('image/jpeg', .92); shot = url; $('print').querySelector('img').src = url; $('print').querySelector('img').alt = 'Your photo of Herdsman Lake'; $('p-note').textContent = ''; $('print').hidden = false
}
async function keepPhoto() {
  const blob = new Blob([Uint8Array.from(atob(shot.split(',')[1]), c => c.charCodeAt(0))], {type: 'image/jpeg'}), name = 'herdsman-lake.jpg' // fetch() of a data URL is blocked where the page is served
  try { const d = window.claude?.use ? await Promise.race([saver, new Promise(r => setTimeout(() => r(null), 2500))]) : null; if (d) { await d.save({filename: name, data: blob}); $('p-note').textContent = 'Saved.'; return } if (!window.claude) { const a = el('a'); a.href = shot; a.download = name; a.click(); return } } catch { /* declined or not allowed here */ }
  $('p-note').textContent = touch ? 'Press and hold the photo to save it.' : 'Right-click the photo to save it.'
}

// ---------------------------------------------------------------- hands and keys
let grab = null
canvas.addEventListener('pointerdown', e => { grab = {id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now()}; run.drag = true; try { canvas.setPointerCapture(e.pointerId) } catch { /* already released */ } })
canvas.addEventListener('pointermove', e => { if (!grab || e.pointerId !== grab.id) return; const k = world.camera.fov / 62 * (touch ? .0062 : .0042); run.look -= (e.clientX - grab.x) * k; run.tilt = clamp(run.tilt + (e.clientY - grab.y) * k, -1.15, 1.25); grab.x = e.clientX; grab.y = e.clientY; run.touched = run.time })
canvas.addEventListener('pointerup', e => { if (grab && Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0) < 9 && performance.now() - grab.t < 350) tap(e.clientX, e.clientY) })
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, () => { grab = null; run.drag = false; run.touched = run.time })
/** A tap on a sign opens it, and a tap on what is being said moves it on. */
function tap(x, y) {
  const b = $('pop').getBoundingClientRect(); if (!$('pop').hidden && !radio.asked && y > b.top && y < b.bottom && x > b.left && x < b.right) { radio.until = 0; return }
  if (run.shooting || busy) return
  // Near enough is good enough for something that swims, hops or flies.
  if (run.mode === 'run' || run.mode === 'there') { let best = null, r = 96; for (const t of world.targets) { if (t.id === 'crates' || trip.seen.includes(t.id) || !t.live()) continue; const a = t.at(); if (a.distanceTo(world.camera.position) > t.range * 1.15) continue; v3.copy(a).project(world.camera); if (v3.z > 1) continue; const d = Math.hypot((v3.x + 1) / 2 * innerWidth - x, (1 - v3.y) / 2 * innerHeight - y); if (d < r) { r = d; best = t } } if (best) { run.target = best; spot(); return } }
  if (run.mode !== 'run') return
  for (const g of world.signs) { v3.copy(g.centre); const d = v3.distanceTo(world.camera.position); if (!g.person || d > 26) continue; v3.project(world.camera); if (v3.z > 1) continue; const r = Math.max(52, .95 / d / Math.tan(world.camera.fov * Math.PI / 360) * innerHeight / 2); if (Math.hypot((v3.x + 1) / 2 * innerWidth - x, (1 - v3.y) / 2 * innerHeight - y) < r) { openSign(g); return } }
}
const pace = () => { $('pace').firstChild.textContent = PACES[run.pace][0]; $('pace').lastChild.textContent = PACES[run.pace][1] + ' /km' }, on = (id, f) => $(id).addEventListener('click', f)
on('run', () => { if (run.mode === 'run') go(!run.go) }); on('pace', () => { run.pace = (run.pace + 1) % 3; pace() }); on('skip', skip)
on('b-sound', () => { const v = $('b-sound').getAttribute('aria-pressed') !== 'true'; $('b-sound').setAttribute('aria-pressed', v); sound.mute(!v) })
on('b-log', () => { if (busy) return; if (!$('log').hidden) { $('log').hidden = true; return } if (!$('book').hidden) closeBook(); go(false); places(); $('log').scrollTop = 0; $('log').querySelector('.close').focus({preventScroll: true}) }); on('b-photo', () => { if (!busy) photo(true) }); for (const [id, act] of [['ring', spot], ['aside', lookThere]]) { on(id, act); $(id).addEventListener('pointerdown', e => { e.preventDefault(); act() }) } // it moves as you run, so it has gone from under the finger by the time that lifts
$('book').querySelector('.close').addEventListener('click', closeBook); $('log').querySelector('.close').addEventListener('click', () => { $('log').hidden = true })
on('change', () => { if (busy) return; leave(); go(false); hush(); $('pop').hidden = true; radio.open = false; save(); run.mode = 'title'; run.finale?.set?.(0); world.bunch.show(true); $('hud').hidden = true; $('title').classList.remove('gone'); choose(me) })
on('c-close', () => photo(false)); on('shutter', shutter); $('zoom').querySelector('input').addEventListener('input', e => zoom(+e.target.value)); on('p-close', () => { $('print').hidden = true }); on('p-save', keepPhoto)
on('again', () => begin(me)); on('end-photo', () => { $('end').dataset.back = '1'; photo(true) }); on('end-look', () => { $('end').hidden = true; $('end').dataset.back = ''; if (run.mode === 'end') run.mode = 'run'; shown = ''; prompts() })
const RUN = new Set(['KeyW', 'ArrowUp'])
addEventListener('keydown', e => {
  if (!ready || busy || e.metaKey || e.ctrlKey || e.altKey || run.mode === 'title') return
  if (e.code === 'Escape') { if (!$('print').hidden) $('print').hidden = true; else if (run.shooting) photo(false); else if (!$('book').hidden) closeBook(); else $('log').hidden = true; return }
  if (run.shooting) return
  const typing = e.target instanceof HTMLButtonElement
  if (RUN.has(e.code)) { run.held = true; e.preventDefault() } else if (e.code === 'Space' && !typing) { if (!e.repeat && run.mode === 'run') go(!run.go); e.preventDefault() } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { run.look -= .09; run.touched = run.time } else if (e.code === 'ArrowRight' || e.code === 'KeyD') { run.look += .09; run.touched = run.time } else if (/^Digit[123]$/.test(e.code)) { run.pace = +e.code[5] - 1; pace() } else if ((e.code === 'KeyE' || e.code === 'Enter' && !typing) && run.prompt) run.prompt(); else if (e.code === 'KeyQ') lookThere(); else if (e.code === 'KeyF') spot(); else if (e.code === 'KeyN' && !radio.asked) radio.until = 0
})
addEventListener('keyup', e => { if (RUN.has(e.code)) run.held = false }); addEventListener('blur', () => { run.held = false })
addEventListener('visibilitychange', () => { if (document.hidden) save(); else if (run.go) { lock = null; awake(true) } }); addEventListener('pagehide', save)

// ---------------------------------------------------------------- choosing a name
function choose(p) {
  me = p; for (const b of $('names').children) { const v = b.dataset.name === p?.name; b.setAttribute('aria-checked', v); b.tabIndex = v || !p && b === $('names').firstChild ? 0 : -1 }
  const was = p && saved(p.name); $('start').disabled = !p; $('start').textContent = !p ? 'Pick a name' : was ? `Carry on from ${stop(was.stop).short}` : `Run as ${p.call}`; $('over').hidden = !was; $('names').querySelector('[aria-checked=true]')?.scrollIntoView({block: 'nearest'})
}
function names() { $('names').textContent = ''; for (const p of club.people) { const b = press(p.call, () => choose(p)); b.dataset.name = p.name; b.setAttribute('role', 'radio'); $('names').append(b) } $('guest').disabled = false; $('names').addEventListener('keydown', e => { const k = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key]; if (!k) return; e.preventDefault(); const a = [...$('names').children], i = (a.indexOf(document.activeElement) + k + a.length) % a.length; a[i].focus(); a[i].click() }); choose(club.people.find(p => p.call === loaded.pick) ?? club.people.find(p => p.name === store.get('lap-runner')) ?? null) }
const byName = n => club.people.find(q => q.name === n)
/** Starts a lap, or carries on with the one that was put down. */
async function begin(p, was = null) {
  if (busy) return; sound.start(); me = p; const teller = byName(who(p)); $('teller').textContent = who(p); if (p) store.set('lap-runner', p.name)
  mate = p?.with.map(w => byName(w[0])).find(q => q && q !== p && q !== teller) ?? club.people.find(q => q !== p && q !== teller && q.runs > 90); plan = seats(club.people, p, mate, teller); lines = script(p, mate)
  trip = fresh(); if (was) for (const k in trip) trip[k] = was[k] ?? trip[k]; radio.said.length = 0; hush(); radio.until = 1.2; run.ended = false; run.go = false; run.pace = was?.pace ?? run.pace; pace()
  const to = was ? stop(was.stop) : stops[0], s = was?.s ?? to.start
  if (!ready || at !== to) { if (!was) await travel(to, s, {from: lapAt(to, s)}); else await travel(to, s, {from: lapAt(to, s)}) }
  else { seat(); animals(); dressed(); run.finale?.set?.(0); put(s); blendFrom(1.4); $('title').classList.add('gone'); $('hud').hidden = false }
  go(false); hint('Press Run when you’re ready.', 0); canvas.focus({preventScroll: true})
}
on('start', () => begin(me, saved(me.name))); on('over', () => begin(me)); on('guest', () => { choose(null); begin(null) })

// ---------------------------------------------------------------- start up
const dpr = () => Math.min(devicePixelRatio || 1, touch ? 2 : 1.75); let last = 0
function fit() { if (!card.root.hidden) card.lay(); if (!$('log').hidden) places(); if (!world) return; world.resize(innerWidth, innerHeight, dpr() * pacer.scale); zoom(run.zoom ?? 0) }
addEventListener('resize', fit)
// Keeps up with the screen, whether it refreshes 60 or 120 times a second. If the phone falls behind, a softer picture is tried, and
// then a softer one still. If neither helps, the sharp one comes back for good, so the sharpness never wanders up and down.
const RATES = [144, 120, 90, 60].map(r => 1000 / r), nearest = ms => RATES.reduce((a, b) => Math.abs(b - ms) < Math.abs(a - ms) ? b : a)
const pacer = {scale: 1, tick: 1000 / 60, goal: 1000 / 60, times: [], hold: 1, tries: 0, from: 1, start: 0, done: false}
function watch(ms) {
  const q = pacer; if (ms > 200) { q.times.length = 0; return } q.times.push(ms); if (q.times.length < 50) return
  const t = q.times.sort((a, b) => a - b), mean = t.slice(3, -3).reduce((s, v) => s + v, 0) / (t.length - 6); q.times = []; q.mean = mean; if (t[25] < q.tick * .9) q.tick = q.goal = nearest(t[25])
  if (q.done || q.hold-- > 0) return
  const slow = mean > q.goal * 1.16, softer = () => { q.tries++; q.scale = Math.max(.5, q.scale * .84); q.hold = 1; fit() }
  if (!slow) q.tries = 0
  else if (!q.tries) { q.from = q.scale; q.start = mean; if (q.scale > .5) softer(); else q.done = true }
  else if (q.tries < 2) softer()
  else if (mean < q.start * .9) { q.tries = 0; q.hold = 0 } // better, though not there yet: go on from here
  else { q.scale = q.from; q.tries = 0; q.hold = 1; if (q.goal < 12) q.goal = 1000 / 60; else q.done = true; fit() }
}
/** How often this screen refreshes, timed before there is anything to draw. */
const probe = () => new Promise(done => { const t = []; const f = now => { t.push(now); if (t.length < 16) return requestAnimationFrame(f); const d = t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b); pacer.tick = pacer.goal = nearest(d[7]); done() }; requestAnimationFrame(f); setTimeout(done, 600) })
let owed = 0
/** Frames are shown at even beats even when the clock that reports them jitters, so everything moves by whole beats. */
function even(ms) { const {tick} = pacer; owed += Math.min(ms, 60); const n = Math.max(1, Math.round(owed / tick)), step = Math.abs(owed - n * tick) < tick * .35 ? n * tick : owed; owed = clamp(owed - step, -5, 5); return Math.min(.06, step / 1000) }
function frame(t) {
  requestAnimationFrame(frame); if (loading || document.hidden || window.paused) { last = t; return } const ms = t - last || 16.7; last = t; watch(ms)
  const dt = even(ms); update(dt); world.render(dt)
}
function broken(e) { console.error(e); $('fade').classList.add('off'); $('card').hidden = true; $('title').hidden = true; $('fail').hidden = false; $('fail').textContent = 'This phone or browser couldn’t start the 3D view. Try the latest Chrome or Safari.' }
names()
/** The first stretch goes up while you pick a name. If you are quicker than it is, the map card takes over. */
const opening = (async () => {
  await Promise.all(['500 20px "National Park"', '700 20px "National Park"', '400 20px "Reenie Beanie"', ...['Parkly C', 'Parkly', 'Parkly W', 'Parkly XW', 'Flyrail C', 'Flyrail', 'Flyrail W'].map(f => `20px "${f}"`)].map(f => document.fonts.load(f)).concat(probe()))
  world = await createScene(canvas, {quality: (navigator.deviceMemory ?? 8) < 4 ? .6 : 1, progress: (f, text) => told(f * .5, text)}); plan = seats(club.people, me, null, byName(who(me))); await load(stops[0], .3); fit(); if (run.mode === 'title') { run.s = START; run.head = trail.heading(START) } else put(START)
  update(.016); world.warm(); world.settle(); if (!world.steady.check()) world.settle(); ready = true; loaded.show(1, 'Ready'); $('load').classList.add('off'); if (!busy) loading = false
  window.lap = {run, who, script, finale: lastWords, detour, arrived, atSign, world, sound, update, begin, club, jump, radio, pacer, openSign, turnOff, arrive, photo, shutter, spot, page, travel, skip, stops, seats, lastScene, card, places, get plan() { return plan }, get trip() { return trip }, get at() { return at }, get busy() { return busy }, get junction() { return junction }, get me() { return me }, get mate() { return mate }}
  $('fade').classList.add('off'); requestAnimationFrame(frame)
})()
opening.catch(broken)
