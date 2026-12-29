// The Wednesday Lap: moving about, signs, side routes, the one who talks to you and the last scene. And the other way to use the lake: go where
// you like, at any pace. How fast the lap goes by is worked out in director.js, and free.js keeps you out of the water and the walls.
import * as THREE from 'three'
import {createScene} from './scene.js'
import {mood} from './light.js'
import {fetchOpening, get, lap as text, used} from './files.js'
import {canopy, clamp, concrete, floor, grass, hollow, lap as lake, lapNear, lawn, lerp, mulch, onDeck, pathDistance, paving, reeds, smooth, trail} from './world.js'
import {$, buzz, calm, el, figures, pause, press, touch, glass, win} from './dom.js'
import {END, GRASS, START, above, clock, covered, detours, done, hour, keep, km, metresAt, mine, minutes, outline, saved, seats, shift, stopAt, stops, store, sunny, take} from './lap.js'
import {PACES, door as doorOf, follow, loosen, plan as course, reading, speed} from './director.js'
import {GAITS, TOP, Walker, gait, leverAt, paceOf, speedAt} from './free.js'
import {Swimmer, per100, strokes} from './swim.js'
import {MEETS} from './dive.js'
import {Body, LATE as LINGER, going} from './body.js'
import {Splash} from './splash.js'
import {Pools} from './pools.js'
import {Rush} from './rush.js'
import {MOON, space} from './hop.js'
import {Look, drift} from './look.js'
import {Spotter} from './spotter.js'
import {Chart} from './map.js'
import {Go, STAY, board as times, said} from './topple.js'
import {BESIDE} from './upside.js'
import {Year} from './year.js'
import {Wrist} from './watch.js'
import {Pacer} from './pacer.js'
import {Meter} from './meter.js'
import {drawBook, logbook, page} from './page.js'
import {Field} from './field.js'
import {EGGS, FOILS, Hunt} from './eggs.js'
import {ears} from './ears.js'
import {asked, canSend, file, linkTo, portrait, postcard, send, slug} from './send.js'
import {pictures} from './pictures.js'
import {voice} from './people.js'
import {Sound} from './sound.js'
import recordings from '../data/recordings.json'
import {afterBook, along, arrived, atSign, callOf, club, detour, finale as lastWords, inPerson, leftBook, looks, nearSign, script, spotLine, spotted, starts, upside, who} from './story.js'

const turn = (a, b) => { let d = (b - a) % 6.28319; if (d > 3.14159) d -= 6.28319; if (d < -3.14159) d += 6.28319; return d }

for (const p of club.people) p.call = callOf(p.name)
const sound = new Sound(), canvas = $('view')
let world, me = null, mate, plan = [], courses = [], ready = false, busy = false, loading = true
const run = {mode: 'title', free: false, s: START, v: 0, a: 0, go: false, held: false, pace: 1, route: 'trail', side: null, h: 0, dir: 1, foot: 0, head: 0, look: 0, tilt: 0, yaw: 0, touched: -9, blend: null, time: 0, spin: 0, nod: 0}
/** What this lap has seen so far. It is what gets saved, so you can put the phone away and carry on later. Until you set off nothing is: who pressed “Start again” by mistake still has the old lap. */
const fresh = () => ({legs: [[0, run.pace]], moving: 0, seen: [], passed: [], read: [], ran: [], skipped: [], said: [], been: [], book: false, animals: {}})
let trip = fresh()
/** What your watch says at some place on this lap, and how fast you go. */
const spent = s => mine(trip.legs, s), oclock = s => hour(spent(s)), rate = p => `${Math.floor(PACES[p].each)}:${String(Math.round(PACES[p].each % 1 * 60)).padStart(2, '0')} /km`
const mark = (list, v) => { if (!list.includes(v)) { list.push(v); run.save = 0; return true } return false } // and it is kept at once
const save = () => { if (run.mode === 'title' || run.free && !trip.waits || run.ended || $('hud').classList.contains('first')) return; keep({who: me?.name ?? '', s: Math.floor(run.s), pace: run.pace, ...trip}) } // rounded up, you would be put down past a sign you never passed

// ---------------------------------------------------------------- what stands in the world
const part = name => world.stage[name], finale = () => part('sets').finale, bunch = () => part('bunch')
/** Everyone's sign: whose it is, how far round, where on the map, and the board itself. */
let boards = []
/** Paints everyone's name on the signs. A sign with nobody on it is waiting for someone. */
function seat() {
  const made = part('signs'); for (const g of made) { const p = plan.find(q => Math.abs(q.s - g.s) < 1.5)?.person ?? null; if (g.person !== p || !g.painted) { g.set(p); g.painted = true } }
  boards = plan.map(q => { const board = made.find(g => Math.abs(q.s - g.s) < 1.5); return {...q, board, x: board.centre.x, z: board.centre.z} }); bunch().signs = boards
}
/** Where the lap ends: at the last scene. */
const goal = () => finale().at
/** The people of the last scene stand in the same lane you set out from, so they only come out while you are far away. */
const gather = on => { const f = finale(); if (f.shown !== on) { f.show(on); f.set(0) } }
const solids = () => ['town', 'forest', 'bridge', 'hide', 'sets', 'signs', 'along'].map(part)
/** The body you run with, once the lake is there. */
let body = null, splash = null, rush = null, pools = null

// ---------------------------------------------------------------- the one who talks, on the radio or running with you
const radio = {queue: [], until: 0, open: false, asked: null, said: []}
function say(texts, {now = false} = {}) { if (run.free) return; if (now) hush(); radio.queue.push(...[].concat(texts).map(t => typeof t === 'string' ? {text: t} : t)) }
function hush() { radio.queue.length = 0; radio.until = 0; if (radio.asked) { radio.asked = null; $('replies').textContent = '' } }
const quiet = () => !radio.open && !radio.queue.length, crackle = on => { if (!inPerson) sound.radio(on) }
const brief = () => PACES[run.pace].brief, lasting = t => reading(t) * (run.mode === 'run' ? brief() : 1)
/** Seconds of talk still to come, for the director. */
const pending = () => radio.asked ? 4 : Math.max(0, radio.until) + radio.queue.reduce((s, t) => s + lasting(t.text), 0)
function speak(dt) {
  voice.on = radio.open && !radio.asked && radio.until > .9
  if (radio.asked) return
  radio.until -= dt; if (radio.until > 0) return
  const n = radio.queue.shift()
  if (!n) { if (radio.open) { radio.open = false; crackle(false); $('pop').hidden = true } return }
  if (!radio.open) crackle(true)
  radio.now = n; if (n.key) mark(trip.said, n.key); radio.open = true; $('pop').hidden = false; $('line').textContent = n.text; $('tag').textContent = n.tag ?? ''; $('replies').textContent = ''; radio.said.push([n.text, false]); radio.until = lasting(n.text); if (n.look != null) glance(n.look, radio.until)
  if (n.replies) { radio.asked = n; radio.left = 13; for (const r of n.replies) $('replies').append(press(r.text, () => answer(r))) }
}
/** Turns your head for you, gently, towards what is being talked about, unless you are looking somewhere yourself. `to` is degrees to the
 *  right of the way you run, or 'sun'. A list looks from one to the next. */
const SEEK = 6
function glance(to, seconds) { if (run.seek?.t.person) run.seek = null; if (!calm) run.glance = {list: [].concat(to), from: run.time, each: seconds / [].concat(to).length} }
// Where a finger wants the picture to go: see look.js.
const look = new Look(), still = () => { run.spin = run.nod = 0 }
/** Your head turns by itself: `off` radians across and `up` radians up are left to go. */
function turnTo(off, up, quick, dt) { const [a, v] = drift(off, run.spin, quick, dt), [b, w] = drift(up, run.nod, quick, dt); if (run.mode === 'free') run.yaw += a; else run.look += a; run.tilt += b; run.spin = v; run.nod = w }
function gaze() {
  if (run.seek) { const {t, until, from} = run.seek, a = t.at(), c = cam.p; if (run.time < until && (t.person || spotter.now === t) && t.live() && run.touched < from) { run.up = clamp(Math.atan2(a.y - c.y, Math.hypot(a.x - c.x, a.z - c.z)), -.6, .8); return clamp(turn(run.head, Math.atan2(a.x - c.x, c.z - a.z)), -2.5, 2.5) } run.seek = null }
  // While something is pointed out your head turns with it, just enough to keep it in the picture.
  const n = calm ? null : spotter.now; if (n && n !== run.off) { const a = n.at(), to = turn(run.head, Math.atan2(a.x - cam.p.x, cam.p.z - a.z)), half = Math.atan(Math.tan(world.camera.fov * Math.PI / 360) * world.camera.aspect) * .72; if (Math.abs(to) > half) return clamp(to - Math.sign(to) * half, -1, 1) }
  const g = run.glance; if (!g) return null; const i = Math.floor((run.time - g.from) / g.each); if (run.touched > g.from || i >= g.list.length) { run.glance = null; return null }
  const to = g.list[i]; return to === 'sun' ? clamp(turn(run.head, Math.atan2(world.U.sun.value.x, -world.U.sun.value.z)), -1.4, 1.4) : to * Math.PI / 180
}
function answer(r) { radio.asked = null; $('replies').textContent = ''; radio.until = 0; if (r) { radio.said.push([r.text, true]); radio.queue.unshift(...r.say.map(t => ({text: t}))); crackle(true) } }

/** Works out the lap for each of the three paces: how fast at every metre, and where each line has its place. Done before you set off, so changing your mind on the way costs nothing. */
function direct() {
  const o = outline({plan, me, mate, lines: script(me, mate), nearSign, detour, grass: bunch().acts.length > 0, end: goal(), told: trip.said, met: trip.seen}); courses = PACES.map(p => course(o, p)); ease()
}
/** What has been read or spotted is no reason to go slowly any more. */
function ease() { const done = new Set([...trip.seen, ...trip.read.map(n => 'sign ' + n), ...trip.been.map(k => 'to ' + k)]); for (const c of courses) loosen(c, done) }
/** Says what belongs to this spot, once a lap: lines for the place, a sign coming up, the turn-off to somewhere. */
function remark(was) {
  const {beats} = courses[run.pace]
  for (const b of beats) {
    if (b.place > run.s) break; if (run.s > b.place + 90 || b.place < run.entered || trip.said.includes(b.key)) continue
    // The small talk only comes if nobody is saying anything, at any time until you are past.
    if (b.small && (!quiet() || spotter.now || run.time < (radio.rest ?? 0) || run.s > b.at + 23)) continue
    mark(trip.said, b.key); const l = b.line, texts = l.ask ? [{text: l.ask, replies: l.replies}] : l.say; say(texts.map((t, i) => ({...typeof t === 'string' ? {text: t} : t, ...!i && l.look != null ? {look: l.look} : {}}))); if (l.rest) radio.rest = run.time + 4 + l.rest
  }
  for (const g of boards) if (was < g.s && run.s >= g.s) mark(trip.passed, g.person.name)
}
/** Where the next thing is said that nobody has heard yet. */
const ahead = () => { for (const b of courses[run.pace].beats) if (b.place > run.s && !b.small && !trip.said.includes(b.key)) return b.place; return 1e9 }

// ---------------------------------------------------------------- moving about
const cam = {p: new THREE.Vector3(), yaw: 0, pitch: 0}
const blendFrom = T => { run.blend = {p: world.camera.position.clone(), yaw: cam.yaw, pitch: cam.pitch, t: 0, T: calm ? .01 : T} }
const face2 = (from, to) => { const d = to.clone().sub(from); return [Math.atan2(d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))] }
/** What you are running on. The puddles are the ones you see: this is how src/ground.js draws them. */
const underfoot = (x, z) => {
  if (pools.at(x, z, x === cam.p.x ? .16 : 0)) return 'puddle'
  if (onDeck(x, z)) return 'deck'; const laid = paving(x, z)
  if (laid < 0 && !mulch(x, z)) return concrete(x, z) ? 'concrete' : 'road'
  const wetness = world.U.wetness.value; if (wetness > 0) { const {data, width: w} = world.U.tNoise.value.image, at = v => ((Math.floor(v * .10625 * w) % w) + w) % w, n = data[(at(z) * w + at(x)) * 4] / 255; if (hollow(x, z) * (.55 + .9 * wetness) + (n - .5) * .5 - (1 - wetness) * .25 > .46) return 'puddle' }
  return laid > 0 && (lawn(x, z) > .5 || pathDistance(x, z) > 1.3 && grass(x, z) > .35) ? 'grass' : 'sand'
}
let lock = null
/** Keeps the phone awake while you run, where the browser lets a page ask for that. */
async function awake(on) { try { if (on && !lock) lock = await navigator.wakeLock?.request('screen') ?? null; else if (!on) { await lock?.release(); lock = null } } catch { lock = null } }
function hint(text, ms = 5000) { if (hint.now === text && hint.t) return; hint.about = ''; hint.now = text; $('hint').textContent = text; clearTimeout(hint.t); hint.t = ms ? setTimeout(() => { $('hint').textContent = hint.now = ''; hint.t = 0 }, ms) : 0 }
/** Off you go: from here on there is more to press than Start. */
function underway() { $('hud').classList.remove('first'); $('watch').classList.remove('set') }
/** Nine more minutes, for whoever is known for that. After those the button says what it says to everybody. */
async function snooze() {
  if (busy || run.snoring) return; run.snoring = true; run.snooze = false; const F = $('fade'); F.querySelector('b').textContent = 'Nine minutes later'; F.querySelector('span').textContent = ''; F.classList.remove('slow', 'off'); $('hud').classList.add('asleep'); buzz(60); await pause(calm ? 1600 : 2300)
  run.snoring = false; $('hud').classList.remove('asleep'); if (busy || run.mode !== 'run') return; F.classList.add('off'); wrist.note(); go(false); sound.alarm(); buzz(200, 120, 200); await pause(calm ? 200 : 900); satellites()
}
function go(on) {
  if (run.free) { throttle(on ? ride.last : 0); return } if (on && (run.snooze || run.snoring)) { snooze(); return }
  if (on && !run.go && run.v < 1) run.a = 3.4 // the first push comes with the press, not after it
  if (on && $('hud').classList.contains('first')) { underway(); sound.beep(2); buzz(70, 60, 70) } run.go = on; run.turned = performance.now(); $('run').setAttribute('aria-pressed', on); $('run').firstChild.textContent = on ? 'Stop' : run.snooze ? 'Snooze' : 'Run'; $('run').classList.toggle('long', !on && !!run.snooze); awake(on); if (on) { wrist.note(); wrist.lower() } else if (run.ended) wrist.note('Done', `${km(run.s)} in ${Math.round(spent(run.s) - spent(START))} min`); else if (run.s > run.from + 2) wrist.note('Paused', touch ? 'Tap to go on' : 'Space goes on')
}
const wrist = new Wrist()
/** What the watch reads. When you go where you like, its ring is the hour, and turning it turns the morning. */
const tell = () => {
  const {free} = run, now = free ? clock(roam.when) : oclock(run.s); figures($('time'), now); figures($('km'), km(free ? roam.gone : run.s)); figures($('rate'), !free ? rate(run.pace) : swim.on ? swim.y < -5.5 ? `${Math.round(-swim.y)} m deep` : run.v > .25 ? per100(run.v) : 'Floating' : ride.v || run.v > .5 ? paceOf(Math.max(run.v, 1)) : 'Standing'); wrist.place(cam.p.x, cam.p.z, free ? (minutes(roam.when) - 320) / 65 : run.s / goal())
  const label = `${$('hud').classList.contains('first') ? 'Start running' : run.mode === 'run' && !run.go ? 'Go on running' : 'Your watch. Open the map'}. ${now}, ${km(free ? roam.gone : run.s)}`; if (label !== tell.label) $('watch').setAttribute('aria-label', tell.label = label)
}
/** What somebody has done once, they know: it is not explained again, today or next week. */
const known = new Set((store.get('lap-knows') ?? '').split(' ')), learn = what => { if (known.has(what)) return; known.add(what); store.set('lap-knows', [...known].join(' ').trim()); if (hint.about === what) hint('') }
const LESSONS = [['look', 74, touch ? 'Drag to look around.' : 'Drag, or use the arrows, to look around.'], ['steer', 300, touch ? 'Slide your thumb along the bottom to pick your line.' : 'A and D pick your line.'], ['watch', 175, touch ? 'Tap the ground to see your watch.' : 'Click, or press T, to see your watch.']]
/** One thing at a time, when it is first of use and nobody is talking. */
function teach() {
  if (!quiet() || hint.t || run.mode !== 'run' || run.v < 2 || run.target || run.time < (teach.rest ?? 0)) return
  const l = LESSONS.find(([what, from]) => !known.has(what) && !teach.told?.includes(what) && run.s > from); if (l) { (teach.told ??= []).push(l[0]); hint(l[2], 6000); hint.about = l[0]; teach.rest = run.time + 14 }
}
/** Each kilometre your wrist comes up by itself, as soon as there is a pause in the talk. */
const splits = (was, now) => { if (Math.floor(now / 1000) > Math.floor(was / 1000)) run.split = Math.floor(now / 1000) }
function split() { if (!run.split || !quiet() || run.mode !== 'run' && !run.free) return; if (run.free || run.s - run.split * 1000 < 400) { wrist.note(`${run.split} km`, run.free ? clock(roam.when) : rate(run.pace), 3.4); wrist.raise(4); sound.beep(1); buzz(180, 90, 180) } run.split = 0 }
/** Puts you somewhere on the lap. */
function put(s, moving = false) {
  leave(); run.free = false; run.route = 'trail'; run.side = null; run.mode = 'run'; run.s = clamp(s, START, goal() - .5); if (run.s > START + 2) run.snooze = false; run.entered = run.s - 12; run.from = run.s; run.split = 0; run.a = 0; run.v = moving ? speed(courses[run.pace], run.s) : 0; run.head = trail.heading(run.s + 3); run.look = 0; run.tilt = -.03; run.blend = null; run.glance = null; run.seek = null; hush(); gather(run.s > FAR)
  const b = bunch(); b.free(false); b.show(true); b.place(run.s, null, run.v, run.s < START + 2); body.rest(b.mine.side(run.s)); shown = ''; hud(); prompts(); tell(); wrist.lower(); wrist.note(); if (run.s > START + 2) underway()
}
const FAR = 3500 // metres round the lap from where the lane at the door is well out of sight
function leave() { for (const id of ['book', 'log', 'set', 'end', 'hour']) $(id).hidden = true; year.close(); run.over = null; if (run.mode === 'over') run.mode = run.free ? 'free' : 'run'; if (run.mode === 'sign') run.mode = run.free ? 'free' : 'run'; run.sign = null; run.ending = 0; run.resume = false; if (hint.about === 'go') hint(''); if (swim.on) { swim.on = false; part('dive').end() } }
/** What there was to spot. The crates don't need pointing out. */
const animals = () => { trip.animals = Object.create(null) /* a kept lap may name anything, also `constructor` */; for (const t of world.targets) if (t.id !== 'crates' && !t.person) trip.animals[t.id] = t.name }
/** Gives whoever runs with you, and whoever waits at the end, their own clothes. */
const dressed = () => {
  const host = lastWords(me).who, mate = looks[who(me)] ?? {}, others = Object.entries(looks).filter(([n, l]) => l.pack && n !== me?.name && n !== who(me) && club.day.names.includes(n)).map(([, l]) => l)
  const acts = upside.filter(a => a.who !== me?.name && (a.how !== 'head' || a.who === who(me))), b = bunch() // whoever does the headstand is the one who runs beside you
  sound.boots = !!starts[me?.name]?.boots; pools.show(!!starts[me?.name]?.puddles, b.branches); finale().dress(looks[host] ?? host, others); b.cast({...mate, ...mate.run}, others, acts.map(a => a.how)); for (const t of b.targets) Object.assign(t, acts.find(a => a.how === t.how))
}

/**
 * From one place to any other: the picture goes dark, the ground there is brought in, and the light comes up again. Nothing is ever seen arriving.
 * `name` and `under` say where you are going, because on a slow connection there is time to read them.
 */
async function hop(name, under, x, z, act) {
  if (busy) return false; busy = true; hush(); if (run.mode === 'title') $('title').classList.add('gone'); $('pop').hidden = true; radio.open = false; fold(); const F = $('fade'); F.querySelector('b').textContent = name; F.querySelector('span').textContent = under; const early = !ready; if (!early) told(0, '')
  F.classList.remove('off'); F.classList.toggle('slow', !ready); const late = setTimeout(() => F.classList.add('slow'), 900); await pause(calm ? 10 : 460); loading = true
  try { if (!ready) await opening; await world.bring(x, z, f => { if (!early || f < 1) told(f, 'Getting the ground ready') }); act(); update(.016); world.settle() } catch (e) { clearTimeout(late); broken(e); return false }
  clearTimeout(late); loading = false; F.classList.add('off'); busy = false; prompts(); save(); const f = run.later; run.later = null; f?.(); return true
}
/** Goes to any place on the lap. You come out of it running if you went in running. */
function travel(s, {skipping = false, name = stopAt(s).name, back = null} = {}) {
  const going = back ? back.go : run.go || run.mode === 'there' || run.route === 'side', from = run.s; let leap = null; if (skipping && s > from + 5) trip.skipped.push(leap = [Math.round(from), Math.round(s)]); if (!back && (leap || Math.abs(s - from) > 30)) slip(leap)
  return hop(name, `${km(s)}, ${oclock(s)}`, ...trail.at(s), () => { put(s, going); go(going); if (back) say(back.left) })
}
/** A slip of the thumb costs nothing, on the button or on the map: for a while there is a way back, and what was being said there is said after all. */
function slip(leap) { run.slip = {s: run.s, go: run.go, leap, left: [...radio.asked ? [radio.asked] : radio.open && radio.until > .8 ? [radio.now] : [], ...radio.queue], until: run.time + (leap ? 9 : 20)} }
const ownBeat = () => me && courses[run.pace]?.beats.find(b => b.key === 'sign ' + me.name)
const door = t => doorOf(t, courses[run.pace]?.beats ?? [], trip.said, 'sign ' + me?.name)
/** Straight to your own sign, for whoever has five minutes: a few strides before the line that is said there, with the last stretch, the crates and the hug still to come. */
const mySign = () => boards.find(g => g.person === me)
const before = g => g.person === me ? Math.min(g.s - 30, (ownBeat()?.place ?? g.s) - 6) : g.s - 26
function toMySign() { const g = mySign(); if (!g || busy || run.snoring) return; run.snooze = false; go(true); travel(before(g), {skipping: true, name: 'Your sign'}) }
const next = () => stops.find(t => t.from > run.s + 70) // not the one you are nearly at: Skip puts you down up to 66 m before a place, and from there it goes on to the one after
/** On to the next named place, or to the last scene. */
function skip() {
  if (busy || run.mode === 'title' || run.free) return; if (run.mode === 'finale') { hush(); return }
  const to = next(); if (to) travel(Math.max(run.s + 1, door(to)), {skipping: true, name: to.name}); else if (!run.ended) { const leap = [Math.round(run.s), Math.round(goal())]; trip.skipped.push(leap); slip(leap); lastScene() } else { run.s = goal(); go(false) }
}

function openSign(g) {
  if (!g.person || busy) return; if (!$('set').hidden) closeSet(); fold(); learn('sign'); buzz(25); wrist.lower(); const running = run.free ? ride.v > 0 : run.go || run.v > 1; blendFrom(1.1); run.kept = running ? run.v : 0; run.v = run.a = 0; run.mode = 'sign'; run.sign = g; go(false); run.resume = running; const mine = g.person === me, note = atSign(g.person, mine, me); page(g.person, note, mine ? () => sendSign(g, note) : null); showBook(running ? 'Keep running' : 'Close')
  mark(trip.passed, g.person.name); const first = mark(trip.read, g.person.name); ease(); if (first && !run.free) { radio.said.push(...note.map(t => [t, false])); crackle(true) } prompts()
}
/** Opens the page. `leaf`: it is the list, and this comes back when it closes. Anything else on the page forgets a list that was put away in another way, by the camera for instance. */
function showBook(close, leaf) { run.leaf = leaf; run.shown = performance.now(); $('book').querySelector('.close').textContent = close; $('book').hidden = false; $('book').scrollTop = 0; $('book').querySelector('.close').focus({preventScroll: true}); sound.page() }
/** Marty's list, on paper. It lies over whatever you came from, and that is there again when you close it. */
function openList(back) {
  if (busy) return; fold(); $('end').hidden = true; sound.start(); field.draw(sound.c && $('b-sound').getAttribute('aria-checked') === 'true' ? k => sound.solo(k) : null); run.resume = false; showBook(back ? 'Back' : 'Close', back); prompts()
}
function closeBook() {
  if (run.leaf !== undefined) { const {leaf} = run; run.leaf = undefined; $('book').hidden = true; sound.page(); prompts(); if (leaf) leaf(); else canvas.focus({preventScroll: true}); return }
  const on = run.resume; if (run.mode === 'sign') { blendFrom(.9); run.mode = run.free ? 'free' : 'run'; run.sign = null; run.v = on ? run.kept : 0 } $('book').hidden = true; run.resume = false; sound.page()
  if (run.mode === 'there' && run.side.kind === 'hide' && !trip.book) { trip.book = true; say(afterBook(me)) } prompts(); canvas.focus({preventScroll: true}); if (on) go(true)
}
/** Which way you look once you are there: from the mound that is the sun on the left and the city on the right. */
const VIEW = {mound: 118}, facing = side => { const to = side.look ?? VIEW[side.kind]; return to === undefined ? side.heading(side.length) : to * Math.PI / 180 }
const longWay = () => run.side.length > 40, sideSpeed = side => side.kind === 'hide' ? 2.6 : [4.4, 5, 5.8][run.pace]
function turnOff(d) { run.side = d; run.route = 'side'; run.h = 0; run.dir = 1; run.mode = 'run'; blendFrom(.8); run.look = 0; go(true); prompts() }
function arrive() { run.mode = 'there'; blendFrom(1.5); go(false); wrist.note(); wrist.lower(); run.v = run.a = 0; run.look = 0; run.tilt = 0; if (mark(trip.been, run.side.kind)) ease(), say(arrived[run.side.kind]?.(me) ?? []); prompts() }
function backToTrail() {
  const {side} = run, missed = side.kind === 'hide' && !trip.book ? leftBook(me) : []; if (missed.length) trip.book = true
  if (longWay()) { const from = run.s, s = Math.max(from, side.junction + 1); hop('Back on the trail', `${km(s)}, ${oclock(s)}`, ...trail.at(s), () => { put(s, true); run.entered = from - 12; remark(from); go(true); say(missed) }); return } // nobody wants to run the same boards twice
  say(missed, {now: missed.length > 0}); run.mode = 'run'; run.route = 'side'; run.dir = -1; run.h = side.length - 1; blendFrom(1.2); run.look = 0; go(true); prompts()
}

// ---------------------------------------------------------------- your own go at the headstand
/** On the grass by the posts, next to whoever is on their head there. Whoever that is on other Wednesdays may go first today. */
const mats = () => upside.length && !swim.on && (run.free ? Math.hypot(BESIDE.x - roam.x, BESIDE.z - roam.z) < 8 : run.route === 'trail' && run.s > GRASS - 24 && run.s < GRASS + 6 + run.v * LINGER), regular = () => upside.find(u => u.who === me?.name && u.how === 'head')
const best = () => +(store.get('lap-upside') ?? 0) || 0
function headstand() {
  if (busy || run.mode !== 'run' && run.mode !== 'free' && !run.over?.done) return; fold(); hint(''); go(false); wrist.note(); run.v = run.a = 0; run.seek = run.glance = null; run.look = run.tilt = 0; if (run.free) roam.place(BESIDE.x, BESIDE.z)
  run.over = new Go({...BESIDE, y: floor(BESIDE.x, BESIDE.z)}, {still: calm, weight: space.on ? .4 : 1}); blendFrom(.9); run.mode = 'over'; for (const a of bunch().acts) if (a.head) a.join(); canvas.focus({preventScroll: true}); if (calm) balance(); prompts()
}
const balance = () => { hint(calm ? touch ? 'Keep the mark in the middle with your thumb.' : 'Keep the mark in the middle: drag, or the left and right arrows.' : touch ? 'Keep the lake level with your thumb.' : 'Keep the lake level: drag, or the left and right arrows.', 5000); wrist.note('0 s', 'Hold it'); buzz(40) }
/** One frame of it. */
function toppling(dt) {
  const g = run.over, was = Math.floor(g.seconds), k = ride.keys, news = g.step(dt, (k.right || k.tr ? 1 : 0) - (k.left || k.tl ? 1 : 0)); if (g.phase !== 'stand') run.look = run.tilt = 0
  if (news === 'up') { balance(); sound.step('grass', 0, 2.4) }
  if (g.up) { const now = Math.floor(g.seconds); $('level').style.setProperty('--lean', (g.hold.lean / .6).toFixed(3)); if (now !== was) { const past = upside.filter(u => u.who !== me?.name && LASTS[u.how] <= now).sort((a, b) => LASTS[b.how] - LASTS[a.how])[0]; wrist.note(said(now), past ? `Longer than ${callOf(past.who)}` : 'Hold it'); if (past && LASTS[past.how] === now) { buzz(35, 40, 35); sound.beep(1) } if (now % 5 === 2) sound.air(true, .5, .8); if (now % 5 === 4) sound.air(false, .5, .8) } }
  if (news === 'lost') buzz(30); if (news === 'down') { sound.step('grass', 1, 5); sound.step('grass', 0, 5); buzz(90) }
  if (news === 'stand' || g.done && !g.told) {
    g.told = true; const s = g.seconds, old = best(); if (s > .5) { if (s > old) store.set('lap-upside', s.toFixed(1)); wrist.note(said(s), old && old >= s ? `Best ${said(old)}` : old ? 'Your best yet' : 'Not bad'); hint(times(s, upside.map(u => [u.who === me?.name ? '' : callOf(u.who), LASTS[u.how]])), run.free ? 12000 : 0); wrist.raise(12) } else wrist.note()
    if (run.free) { run.over = null; run.mode = 'free'; run.yaw = BESIDE.yaw; run.tilt = 0; roam.place(BESIDE.x, BESIDE.z) } prompts()
  }
}
function comeDown() { if (!run.over.up) blendFrom(.8); run.over.quit() }
const LASTS = {head: STAY + 5, hand: 2}
function onAgain() { blendFrom(1.1); run.over = null; run.mode = 'run'; run.look = 0; hint(''); wrist.note(); prompts(); go(true) }

// ---------------------------------------------------------------- the last scene, and the end
function lastScene() {
  if (run.mode === 'finale' || busy) return; go(false); wrist.note(); const s = goal()
  hop('The warehouse', `${km(s)}, ${oclock(s)}`, ...trail.at(s), () => { leave(); hint(''); run.mode = 'finale'; run.route = 'trail'; run.s = s; run.v = 0; run.look = run.tilt = 0; run.blend = null; run.hug = {k: 0, on: false, done: false}; bunch().show(false); gather(true); finale().set(0); $('teller').textContent = lastWords(me).who; say([].concat(lastWords(me).say).map((t, i) => ({...typeof t === 'string' ? {text: t} : t, key: 'finale' + i})).filter(l => !trip.said.includes(l.key)), {now: true}); // whoever comes back to it hears the rest
     shown = ''; prompts() })
}
function hug() { run.hug.on = true; hush(); sound.hug(); prompts() }
/** Walks through the hug. With less motion asked for, it is three pictures instead: before, during and after. */
function embrace(dt) {
  const h = run.hug; if (!h.on || h.done) return; h.t = (h.t ?? 0) + dt; const was = h.k
  if (calm) { $('fade').classList.toggle('off', h.t > .3 && h.t < 2.9 || h.t > 3.3); h.k = h.t < .3 ? 0 : h.t < 3.1 ? .56 : 1 } else h.k = Math.min(1, h.t / finale().seconds)
  if (h.k !== was) finale().set(h.k); if (h.k === 1 && (!calm || h.t > 3.3)) { h.done = true; run.look = run.tilt = 0; if (mark(trip.said, 'after')) say(lastWords(me).after, {now: true}); run.ending = 16 }
}
function endCard() {
  const kinds = [...new Set(trip.seen.map(id => trip.animals[id]).filter(Boolean))], found = kinds.map((k, i) => i ? k.toLowerCase() : k)
  const whole = goal(), ran = covered(trip.ran), rows = [ran > whole - 200 ? ['Once round', `${km(whole)}, back at ${oclock(whole)}`] : ['You ran', `${(ran / 1000).toFixed(2)} of ${km(whole)}`], ['Signs passed', trip.passed.length === plan.length ? `All ${plan.length}` : `${trip.passed.length} of ${plan.length}`], ['Animals', !found.length ? 'None yet' : found.length < 4 ? found.join(', ') : `${found.slice(0, 3).join(', ')} and ${found.length - 3} more`]], d = $('end-facts'); d.textContent = ''; for (const [a, b] of rows) d.append(el('dt', a), el('dd', b))
  $('end').hidden = false; hush(); prompts(); $('again').focus({preventScroll: true})
}

// ---------------------------------------------------------------- going where you like
const roam = new Walker(solids), swim = new Swimmer(solids), ride = {v: 0, last: 3.6, keys: {}, turn: 0}
/** What the lever calls a speed, on land and in the lake. */
const named = v => swim.on ? v ? ['Swim', per100(strokes(v))] : ['Floating', ''] : v ? [gait(v), paceOf(v)] : ['Standing', '']
/** Sets the lever: a speed that stays until you change it. */
function throttle(v) {
  ride.v = v; if (v) ride.last = v; const u = v ? .1 + .9 * leverAt(v) : 0, L = $('lever'); L.style.setProperty('--u', u.toFixed(3)); L.classList.toggle('on', v > 0); L.classList.toggle('swims', swim.on); $('knob').setAttribute('aria-label', v ? 'Stop' : 'Go'); L.setAttribute('aria-valuenow', Math.round(u * 100)); L.setAttribute('aria-valuetext', named(v).filter(Boolean).join(', '))
  ;[$('gait').firstChild.textContent, $('gait').lastChild.textContent] = named(v); awake(v > 0); if (v) wrist.lower(); else wrist.raise(); if (v && hint.about === 'go') hint(''); if (v && !run.freeHint) { run.freeHint = true; hint(touch ? 'You go where you look.' : 'You go where you look. Shift goes faster.', 6000) }
}
/** Which controls are up: those of the lap, or those of going anywhere. */
function hud() { part('eggs').look(hunt.got, run.free); $('hud').hidden = run.mode === 'title'; $('hud').classList.toggle('free', run.free); $('ride').hidden = $('b-hour').hidden = !run.free; $('b-log').setAttribute('aria-label', run.free ? 'Map' : 'Map and places'); if (!run.free) $('hour').hidden = true; else underway() }
/** Lets go of the lap, or starts without one. `when` is the hour, as metres round the lap at which it would be that time. */
function wander(x, z, yaw, when) {
  leave(); hush(); $('pop').hidden = true; radio.open = false; go(false); run.free = true; run.mode = 'free'; run.yaw = yaw; run.tilt = -.03; run.look = 0; run.blend = run.seek = run.glance = null; run.v = 0; run.met = run.sent = run.due = run.time; roam.place(x, z); roam.when = when; roam.near = lapNear(roam.x, roam.z)
  const b = bunch(); b.show(true); b.free(true); shown = ''; $('when').value = minutes(when); hud(); throttle(0); prompts(); tell(); hint(run.freeHint ? '' : touch ? 'Tap the ground to go.' : 'W or the lever to go, and drag to look.', 0); hint.about = 'go'; wrist.note(); setTimeout(() => { if (run.free && !busy) part('dive').ready() }, 2500) // nobody waits for the lake to be made
}
/** From where the lap has got to, at the same hour and with the metres run so far on the watch. The lap waits. */
function explore() {
  if (busy || run.free) return; save(); trip.waits = !run.ended && run.mode !== 'title'; const {x, z} = cam.p, yaw = cam.yaw
  if (run.mode === 'finale') { hop('Herdsman Lake', oclock(run.s), x, z, () => { gather(false); wander(x, z, yaw, metresAt(spent(run.s))); roam.gone = run.s }); return }
  wander(x, z, yaw, metresAt(spent(run.s))); roam.gone = run.s; tell(); blendFrom(.8)
}
const FIRST = 1290, DAYBREAK = 5 * 60 + 48 // where somebody starts who came for the lake and not for the lap, and when: water on both sides, with the sun just up
/** To anywhere on the map. */
function goTo(x, z, name = 'Herdsman Lake', yaw = null) { const at = roam.spot(x, z) ?? [x, z]; return hop(name, clock(roam.when), ...at, () => { gather(false); const {when, gone} = roam; wander(...(roam.spot(x, z) ?? at), yaw ?? run.yaw, when); roam.gone = gone }) }
/** Back to the lap that was left, where it was left. */
function rejoin() { if (busy) return; if (trip.waits) travel(run.s, {name: stopAt(run.s).name}); else begin(me, me && saved(me.name)) }
function wandering(dt) {
  const k = ride.keys, ahead = (k.up ? 1 : 0) - (k.down ? 1 : 0) || (ride.v ? 1 : 0), aside = (k.right ? 1 : 0) - (k.left ? 1 : 0), keyed = k.up || k.down || aside
  let want = !ahead && !aside ? 0 : keyed ? k.fast ? clamp(ride.last * 2.8, 8, TOP) : Math.max(ride.v, ride.last) : ride.v; if (ahead < 0) want = Math.min(want, 2.2)
  ride.turn = lerp(ride.turn, ((k.tr ? 1 : 0) - (k.tl ? 1 : 0)) * 1.9, 1 - Math.exp(-dt * 8)); run.yaw += ride.turn * dt; run.held = !!keyed
  if (want) run.dir2 = Math.atan2(aside, ahead); if (swim.on) { swimming(dt, want); goesOn(dt); return } const was = roam.why, {gone} = roam, way = run.yaw + (run.dir2 ?? 0), h = roam.y; if (want) { run.hill = lerp(run.hill ?? 0, (floor(roam.x + Math.sin(way) * 3, roam.z - Math.cos(way) * 3) - floor(roam.x, roam.z)) / 3, 1 - Math.exp(-dt * 3)); want *= going(body.ground, run.hill) } roam.step(dt, want, way); run.v = roam.v; splits(gone, roam.gone); run.wade = roam.why === 'water' && want && ahead > 0 ? (run.wade ?? 0) + dt : 0; if (run.wade > .35 && plunge(way)) return
  // Off a low edge you drop, and your knees take it. A turn at a run is leaned into.
  const down = dt > 0 ? (h - roam.y) / dt - run.v * .45 : 0; if ((run.down ?? 0) > .9 && down < run.down * .5) { if (!space.on) body.land(run.down); run.down = 0 } else run.down = Math.max(down, (run.down ?? 0) - dt * 4)
  const spin = clamp(turn(run.was ?? run.yaw, run.yaw) / Math.max(dt, .001), -1.2, 1.2) * smooth(2, 4, run.v); run.was = run.yaw; body.weigh(dt, run.v, roam.a, spin * Math.min(run.v, 7), 0); body.settle(dt, run.time, run.v, Math.abs(spin) * 2)
  if (roam.why === 'edge' && was !== 'edge') hint('That’s as far as the map goes.', 4000)
  goesOn(dt)
  // Never long without anything to look at, wherever you go.
  if (spotter.now) run.met = run.time; else if (run.v > .8 && run.time > run.met + 5 && run.time > run.sent + 1.5) { run.sent = run.time; const L = trail.length, s = lapNear(roam.x, roam.z), on = Math.cos(trail.heading(s) - way), along = Math.abs(on) > .6 && pathDistance(roam.x, roam.z) < 5; if (world.stage.creatures.meet(d => along ? trail.at((s + Math.sign(on) * d + L) % L) : [roam.x + Math.sin(way) * d, roam.z - Math.cos(way) * d], run.v, t => view.known(t) || run.time - (t.told ?? -99) < 40, run.time > Math.max(run.met, run.due) + 14) && run.time > run.met + 14) run.due = run.time }
  if (run.seek && !run.drag) { const {t, until, from} = run.seek, a = t.at(), c = cam.p; if (run.time > until || !t.person && spotter.now !== t || !t.live() || run.touched > from) run.seek = null; else { turnTo(turn(run.yaw, Math.atan2(a.x - c.x, c.z - a.z)), clamp(Math.atan2(a.y - c.y, Math.hypot(a.x - c.x, a.z - c.z)), -.6, .8) - run.tilt, calm ? 50 : 2.2, dt) } } else still()
}

/** The hour goes on by itself. The mist and the haze belong to the nearest part of the lap and change little by little as you cross the lake. */
function goesOn(dt) { glints(); roam.when += dt / 60 / 6.182 * 1000; const L = trail.length; let d = lapNear(roam.x, roam.z) - roam.near; d -= Math.round(d / L) * L; roam.near = (roam.near + d * (1 - Math.exp(-dt * .7)) + L) % L }

// ---------------------------------------------------------------- in the lake
/** Whoever keeps going into open water goes in head first. */
function plunge(way) {
  run.wade = 0; const to = swim.reach(roam.x, roam.z, way); if (!to) return false
  blendFrom(1.25); swim.dive(to[0], to[1]); roam.x = swim.x; roam.z = swim.z; run.yaw = to[2]; run.dir2 = 0; run.look = 0; run.tilt = Math.min(run.tilt, -.16); run.seek = null; run.breath = 3; run.stroke = 0; part('dive').begin(swim, run.yaw); throttle(ride.v); sound.plunge(.45); prompts()
  hint(''); $('cam').textContent = 'Cam Mode Activated'; clearTimeout(run.cam); run.cam = setTimeout(() => { $('cam').textContent = ''; if (swim.on && !known.has('swim')) { hint('You swim where you look. Look up to come up.', 7000); learn('swim') } }, 2800); return true
}
/** Out again, at the nearest place to stand. */
function ashore() {
  swim.shore = 0; const [x, z] = roam.spot(swim.x, swim.z); if (Math.hypot(x - swim.x, z - swim.z) > 9) return; blendFrom(1.1); swim.on = false; part('dive').end(); roam.place(x, z); run.v = 0; run.tilt = Math.min(run.tilt, .1); run.was = run.yaw; throttle(ride.v); sound.plunge(0, .5); prompts()
}
function swimming(dt, want) {
  const {gone} = roam, {up} = swim, back = run.dir2 ?? 0, D = part('dive'); roam.gone += swim.step(dt, want, run.yaw + back, run.tilt * Math.cos(back)); roam.x = swim.x; roam.z = swim.z; run.v = swim.v; splits(gone, roam.gone); if (up !== swim.up) sound.plunge(0, .3)
  const {met, rush} = D.step(dt, {x: swim.x, y: swim.y, z: swim.z, h: run.yaw, v: swim.v, up: swim.up})
  if (rush) { run.jolt = 1; sound.sea?.rush(run.ears?.side ?? 1); buzz(90, 40, 160); D.blow(50, 1.4, .012) }
  if (met && (run.time > (run.told ?? 0) || met === 'shark') && !run.blend) { D.seen.add(met); field.found(met); run.told = run.time + 4.5; wrist.note(MEETS[met][0], MEETS[met][1], 4); wrist.raise(4); sound.page(); buzz(35, 40, 35) }
  // One long stroke after another, and every few seconds a breath let go.
  const beat = Math.floor(run.stroke ?? 0); if (run.v > .2) run.stroke = (run.stroke ?? 0) + dt * (.34 + run.v * .16); if (Math.floor(run.stroke ?? 0) !== beat) sound.sea?.stroke(Math.min(1.4, run.v))
  if (!swim.up && (run.breath -= dt) < 0) { run.breath = 5 + Math.random() * 3; D.blow(16, .16, .009); sound.sea?.breathe() }
  sound.sea?.tick(dt, run.ears = D.ears(run.yaw)); if (swim.shore > .5) ashore()
}

let shown = ''
function prompts() {
  visor()
  const p = [], late = 6 + run.v * LINGER, sign = g => p.push([g.person === me ? 'Read your sign' : `Read ${g.person.call}’s sign`, () => openSign(g), known.has('sign') && g.person !== me ? 'known' : '']), read = () => p.push(['Read the logbook', () => { go(false); logbook(); showBook('Close'); prompts() }], ['Watch the year', watchYear])
  if (run.mode === 'run' && run.route === 'trail') {
    for (const g of boards) if (run.s > g.s - 32 && run.s < g.s + late) sign(g)
    for (const d of detours) if (run.s > d.junction - 40 && run.s < d.junction + late) p.push([(d.ask ?? 'Turn left to the bird hide') + (d.length > 120 ? `, ${Math.max(1, Math.round(d.length / sideSpeed(d) / 60))} min` : ''), () => turnOff(d)])
  }
  const lost = () => { if (run.slip && run.time < run.slip.until) p.push(['Back to where you were', () => { if (busy || !run.slip) return; const {s, leap, was} = run.slip, back = run.slip; run.slip = null; if (was) return begin(me, was).then(() => go(back.go)); trip.skipped = trip.skipped.filter(q => q !== leap); travel(s, {back}) }]) }
  if (run.mode === 'run' && run.visit && run.route === 'trail') p.push(['Find your own sign', () => { run.visit = false; title() }])
  if (run.mode === 'run' && !p.length) lost()
  // At the door, before you set off, and never again: from there on it is on the map. The way back from starting over comes first.
  if (run.mode === 'run' && !p.length && run.route === 'trail' && $('hud').classList.contains('first') && run.s < START + 2 && mySign() && run.time > (run.stare ?? 0)) p.push([`Straight to your sign, ${km(mySign().s)}`, toMySign])
  if ((run.mode === 'run' || run.mode === 'free') && mats()) p.push([regular() ? 'Do your headstand' : best() ? 'Have another go at a headstand' : 'Have a go at a headstand', headstand, 'known'])
  if (run.mode === 'over') { if (run.over.done) p.push(['Have another go', headstand], ['Back to the run', onAgain]); else if (run.over.up || ['come', 'tip'].includes(run.over.phase)) p.push(['Come down', comeDown, 'known']) } $('hud').classList.toggle('flipped', run.mode === 'over' && !run.over.done); $('level').hidden = !(run.mode === 'over' && run.over.still && run.over.up)
  if (run.mode === 'free' && !swim.on) {
    let near = null, far = 7; for (const g of boards) { const d = Math.hypot(g.x - roam.x, g.z - roam.z); if (d < far) far = d, near = g } if (near) sign(near)
    const e = part('hide').eye; if (Math.hypot(e.x - roam.x, e.z - roam.z) < 3.2 && $('book').hidden) read()
  }
  if (run.mode === 'run' && run.route === 'side' && run.dir > 0 && longWay() && run.h > 12) p.push([run.side.back ?? 'Back to the trail', backToTrail])
  if (run.mode === 'there') { if (run.side.kind === 'hide' && $('book').hidden) read(); p.push([run.side.back ?? 'Back to the trail', () => { if (!$('book').hidden) closeBook(); backToTrail() }]) }
  if (run.mode === 'finale' && run.hug && !run.hug.on) { p.push(quiet() && !radio.queue.length ? [lastWords(me).hug, hug] : ['Skip the speech', () => { hush(); radio.until = 0 }]); lost() }
  if (run.ended && !busy && !run.free && run.mode !== 'finale' || run.hug?.done && run.mode === 'finale' && quiet()) p.push(['Finish', endCard]) // not before the last words are said: the card comes by itself then
  $('low').hidden = !$('end').hidden; $('ride').hidden = !run.free || run.mode !== 'free' || !$('end').hidden; $('deck').hidden = $('wrist').hidden = !$('end').hidden || run.mode === 'sign' || run.mode === 'finale' && run.hug?.on && !run.hug.done; $('hint').hidden = run.mode === 'sign'; $('prompts').hidden = !$('book').hidden && run.mode === 'sign'; $('run').hidden = $('pace').hidden = run.free || run.mode !== 'run'; $('skip').hidden = run.free || run.ended
  const to = next(); $('skip').lastChild.textContent = to ? 'to ' + to.short : 'to the end'
  const key = p.map(q => q[0]).join('|') + $('book').hidden; if (key === shown) return; shown = key
  $('prompts').textContent = ''; for (const [t, f, c] of p) $('prompts').append(press(t, f, c)); run.prompt = p[0]?.[1]
}

// ---------------------------------------------------------------- the map: every place, every sign, and anywhere else
const chart = new Chart($('chart'))
function places() {
  $('log').hidden = false; $('log').classList.toggle('free', run.free); chart.fit([34, 24, 34, 40]); chart.top.textContent = ''; chart.mark(trip.ran, trip.skipped)
  const visit = (s, name) => { fold(); const [x, z] = trail.at(s); if (run.free) goTo(x, z, name, trail.heading(s)); else travel(s, {name}) }, list = $('places'), at = stopAt(run.s); list.textContent = ''
  for (const g of boards) chart.pin(g.s, el('i', null, 'tag' + (trip.passed.includes(g.person.name) ? ' been' : '') + (g.person === me ? ' me' : '')))
  for (const t of stops) { const b = press(String(t.i + 1), () => visit(door(t), t.name), 'post tap' + (t === at && !run.free ? ' on' : '')); b.setAttribute('aria-label', t.name); chart.pin((t.from + t.to) / 2, b, 21) }
  const dot = el('i', null, 'dot'); dot.append(el('i')); dot.firstChild.style.transform = `rotate(${(cam.yaw * 57.2958).toFixed(0)}deg)`; chart.put(cam.p.x, cam.p.z, dot)
  $('eggs').hidden = !run.free || !hunt.count; $('eggs').textContent = hunt.line; if (!$('eggs').hidden) for (const e of EGGS) if (e.at) { const i = el('i', null, 'egg' + (hunt.got.has(e.id) ? ' got' : '')); i.style.setProperty('--a', FOILS[e.tones[0]]); i.style.setProperty('--b', FOILS[e.tones[1]]); const at = chart.at(e.at.x, e.at.z); for (const t of stops) { const [x, y] = chart.beside((t.from + t.to) / 2, 21), dx = at[0] - x, dy = at[1] - y, d = Math.hypot(dx, dy); if (d < 23) { at[0] = x + (d ? dx / d : 1) * 23; at[1] = y + (d ? dy / d : 0) * 23 } } chart.set(at, i) }
  for (const t of stops) {
    const box = el('section'), h = el('h3'), b = press('', () => visit(door(t), t.name)); b.append(el('b', `${t.i + 1}. ${t.name}`), el('small', run.free ? km(t.from) : `${km(t.from)}, ${oclock(t.from)}`)); if (t === at && !run.free) b.classList.add('on'); h.append(b); box.append(h); const row = el('div', null, 'chips')
    for (const g of boards) if (g.stop === t) { const {name, call} = g.person, c = press(g.person === me ? 'You' : call, () => visit(before(g), g.person === me ? 'Your sign' : `${call}’s sign`), (trip.passed.includes(name) ? 'been' : '') + (g.person === me ? ' me' : '')); c.setAttribute('aria-label', (g.person === me ? 'Your sign' : `${call}’s sign`) + (trip.passed.includes(name) ? ', passed' : '')); row.append(c) }
    for (const d of detours) if (stopAt(d.junction) === t) { const name = d.name ?? {hide: 'Bird hide', mound: 'Top of the mound', boardwalk: 'Boardwalk'}[d.kind] ?? 'Side path'; row.append(press(name, () => { if (!run.free) return visit(d.junction - 30, name); fold(); const [x, z] = d.at(d.length); goTo(x, z, name, facing(d)) }, 'spot')) } if (row.children.length) box.append(row); list.append(box)
  }
  $('tally').textContent = run.free ? 'Tap anywhere on the map to go there.' : `${trip.passed.length} of ${plan.length} signs passed`
  $('b-list').textContent = `Marty’s list, ${field.count} of ${field.all}`; $('other').textContent = !run.free ? 'Leave the run and explore' : trip.waits ? `Back to the run, at ${km(run.s)}` : (at => at ? `Back to the run, at ${km(at.s)}` : 'Run the lap')(me && saved(me.name));
  const s = $('said'); s.textContent = ''; if (!radio.said.length) s.append(el('p', `Nothing yet. Start running and ${who(me)} will ${inPerson ? 'come with you' : 'find you'}.`, 'none')); for (const [t, mine] of radio.said) s.append(el('p', mine ? 'You: ' + t : t, mine ? 'me' : ''))
}
/** Which thumb has the lever. */
const left = () => store.get('lap-lever') !== 'right', hands = () => { $('hud').classList.toggle('right', !left()); $('hands').setAttribute('aria-checked', !left()) }

/** The map and the settings lie over the lake one at a time, and whatever takes you somewhere puts both away. */
function fold() { if (document.activeElement?.closest('#log,#set,#hour,#year')) canvas.focus({preventScroll: true}); $('log').hidden = $('set').hidden = $('hour').hidden = true; year.close() }
const folded = () => $('log').hidden && $('set').hidden && $('year').hidden
/** The year on the map, in the hide where the book lies. */
const year = new Year(n => { sound.start(); sound.tock(n) })
function watchYear() { if (busy) return; if (!$('book').hidden) closeBook(); fold(); go(false); sound.start(); year.open(me); $('year').querySelector('.close').focus({preventScroll: true}); prompts() }
/** Everything there is to set, behind the gear. A new setting is one more switch in #set with a line for what it does. You stand still meanwhile, and run on afterwards if you were running. */
function openSet() {
  if (busy) { run.later = openSet; return } if (!$('set').hidden) return closeSet(); if (!$('book').hidden) closeBook(); run.then = {go: run.go && !run.free, moon: space.on}; fold(); go(false)
  $('anew').hidden = run.free ? !trip.waits : run.s < START + 30; $('how').hidden = run.free; paces(); $('b-fast').querySelector('small').textContent = pacer.own < 14 ? 'Smoother, but the fans may come on' : 'This screen shows 60 now'; $('set').hidden = false; $('set').scrollTop = 0; $('set').querySelector('.close').focus({preventScroll: true})
}
function closeSet() { const {go: on, moon} = run.then; fold(); if (on) go(true); if (space.on !== moon) { wrist.note('Gravity', space.on ? `${MOON} m/s²` : '9.81 m/s²', 3.5); wrist.raise(3.5) } }
/** Whose recordings the birds are. The licence asks for their names, and where it was is good to know. */
$('singers').addEventListener('toggle', () => {
  const at = $('singers').lastElementChild, link = (to, text) => { const a = el('a', text); a.href = to; a.target = '_blank'; a.rel = 'noopener'; return a }; if (at.firstChild) return; const how = el('p', 'From iNaturalist, under ')
  how.append(link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'), '. Cut short here, cleaned of wind and brought to one level. The ones without a name are free for everybody (CC0).'); at.append(how)
  for (const {name, from} of Object.values(JSON.parse(recordings))) { const list = el('ul'); for (const r of from) { const row = link('https://www.inaturalist.org/observations/' + r.seen, r.by ?? 'No name given'), li = el('li'); row.append(el('small', r.where)); li.append(row); list.append(li) } at.append(el('h3', name), list) }
})
function paces() { $('paces').textContent = ''; PACES.forEach((q, k) => { const b = press('', () => { pace(k); paces() }, 'plain'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', k === run.pace); b.append(el('b', q.name), el('span', rate(k))); $('paces').append(b) }) }

// ---------------------------------------------------------------- each frame
/** The trail with its small wiggles taken out, the more the faster you go, and the way it leads a little ahead of you. */
const middle = (s, v) => { const w = v * .16; if (w < .4) return trail.at(s); const a = trail.at(s - w), b = trail.at(s), c = trail.at(s + w); return [a[0] * .25 + b[0] * .5 + c[0] * .25, a[1] * .25 + b[1] * .5 + c[1] * .25] }
const leads = (s, v) => { const a = trail.at(s - v * .1), b = trail.at(s + 4 + v * .6); return Math.atan2(b[0] - a[0], a[1] - b[1]) }
function lapping(dt) {
  const {side} = run, moving = run.go || run.held, onTrail = run.route === 'trail'
  if (moving) follow(run, onTrail && run.s >= goal() ? 0 : onTrail ? Math.min(speed(courses[run.pace], run.s + run.v * .45, pending(), ahead()), spotter.pace(view)) : sideSpeed(side), dt)
  else { run.a += (-clamp(run.v * 2.8, .9, 12) - run.a) * (1 - Math.exp(-dt * 11)); run.v += run.a * dt; if (run.v < .05) run.v = run.a = 0 } // a few shorter steps, and you stand
  const lane = (ride.keys.right ? 1 : 0) - (ride.keys.left ? 1 : 0); if (lane) body.steer((body.line ?? body.u) + lane * 2.6 * dt, run.time)
  body.run(dt, run.time, onTrail ? run.s : run.h, run.v, run.a, onTrail ? trail : side, onTrail ? bunch().mine.side : null, onTrail ? 1 : run.dir)
  const d = run.v * dt / (1 - clamp(body.bend * body.u, -.15, .15)); if (run.v > .3 && onTrail) trip.moving += dt // the inside of a bend is shorter
  if (onTrail) {
    const was = run.s; run.s = Math.min(run.s + d, goal()); if (d && !busy) { remark(was); splits(was, run.s) } if (was < FAR && run.s >= FAR) gather(true)
    // At the door you wait for the end of the sentence, and after the end you stand there and do not run on the spot.
    if (run.s < goal() || busy) run.over = 0; else if (run.ended) { if (run.go) go(false) } else if (quiet() || (run.over += dt) > 9) lastScene()
  } else { const was = run.h; run.h += d * run.dir; if (run.dir > 0) for (const l of along[side.kind]?.(me) ?? []) if (was < l.at && run.h >= l.at && mark(trip.said, side.kind + l.at)) say(l.say); if (run.dir > 0 && run.h > side.length - (side.kind === 'hide' ? 2.2 : .4)) arrive(); else if (run.dir < 0 && run.h <= 0) { run.route = 'trail'; run.side = null; run.s = Math.max(run.s, side.junction + .5); blendFrom(.7); prompts() } }
  if (run.mode !== 'run') return
  const target = run.route === 'trail' ? leads(run.s, run.v) : side.heading(clamp(run.h + 2 * run.dir, 0, side.length)) + (run.dir < 0 ? Math.PI : 0); run.head += turn(run.head, target) * (1 - Math.exp(-dt * 3.2))
  if ((run.seek || run.v > 1 && run.time - run.touched > 1.8) && !run.drag) { const to = gaze(); turnTo((to ?? 0) - run.look, (run.seek ? run.up : lerp(-.035, .01, smooth(8, 18, run.v))) - run.tilt, run.seek ? calm ? 50 : 2.2 : to === null ? 1.3 : spotter.now ? 2.6 : 1.1, dt) } else still()
}
/** Eye height at a place on the trail, `u` metres right of its middle. */
const eye = (s, v, u = bunch().mine.side(s)) => { const h = trail.heading(s), [x, z] = middle(s, v), X = x + Math.cos(h) * u, Z = z + Math.sin(h) * u; return [X, floor(X, Z) + 1.64, Z] }
/** How much room there is over your head where you will be in `t` seconds. Off the trail nobody has measured it, so under trees you stay low. */
function headroom(t) {
  const d = run.v * t; if (run.mode === 'run' && run.route === 'trail') return above(run.s + d)
  const yaw = run.free ? run.yaw + (run.dir2 ?? 0) : run.head, x = cam.p.x + Math.sin(yaw) * d, z = cam.p.z - Math.cos(yaw) * d; return canopy(x, z) > 1 ? .4 : 3
}
function update(dt) {
  run.time += dt; year.step(dt); const {camera} = world; let roll = 0
  world.U.time.value = run.time; const [across, up] = look.step(dt); if (run.mode === 'free') run.yaw += across; else run.look += across; if (up) run.tilt = clamp(run.tilt + up, -1.15, 1.25)
  if (run.mode === 'title') { const t = run.time * .05; cam.p.set(...eye(START + .7 + Math.sin(t) * .6, 0)); cam.yaw = trail.heading(START + 6) + Math.sin(t * 1.3) * .08 - (!loaded.small.matches ? .34 : win.w < win.h ? .13 : .02); run.rise = calm ? 0 : lerp(run.rise ?? 0, loaded.up, 1 - Math.exp(-dt * 9)); cam.pitch = win.w < 820 && win.h > 500 ? lerp(-.05, -.22, run.rise) : loaded.small.matches ? lerp(-.05, -.16, run.rise) : .03 } // on a phone those who wait go up as the names come up from below, and on anything wider they stand beside them
  else {
    if (run.mode === 'run') lapping(dt); else if (run.mode === 'free') wandering(dt); else if (run.mode === 'over') toppling(dt)
    // Feet, breath and eyes go together. No steps at all once it is a ride.
    const legs = swim.on ? 0 : run.mode === 'free' && !space.on ? 1 - smooth(6.4, 8, run.v) : 1, fell = !swim.on && (space.on ? body.bound(dt, run.mode === 'run' || run.mode === 'free' ? run.v : 0, run.mode === 'free' ? roam.y : run.floor ?? cam.p.y - 1.64, headroom) : body.feet(dt, run.v) && run.v > .5 && legs > .5), step = body.eyes(run.v, calm ? 0 : legs); if (run.flip) { run.high = run.lift - step.y; run.fall = -run.climb; run.flip = false } if (run.high || run.fall) { run.fall += (run.high > 0 ? 9.8 : 23 * run.high - 9.6 * run.fall) * dt; run.high -= run.fall * dt; if (Math.abs(run.high) + Math.abs(run.fall) < .004) run.high = run.fall = 0; step.y += run.high } if (dt > 0) { run.climb = (step.y - (run.lift ?? step.y)) / dt; run.lift = step.y } // when gravity changes you go on from where you are: down you come, into the knees and up again
    if (fell || run.v < .1) body.ground = underfoot(cam.p.x, cam.p.z)
    // Where a stride would have gone right over a puddle on the trail, it doesn't.
    const pool = pools.on && run.v > 1 ? pools.at(cam.p.x, cam.p.z, .16) : null, over = pool && !fell && !space.on && run.pool !== pool && (cam.p.x - pool.x) * pool.q - (cam.p.z - pool.z) * pool.c > 0; if (over) body.ground = 'puddle'; if (pool && (fell || over)) run.pool = pool; if (!pool && pools.on && run.pool && !pools.near(run.pool, cam.p)) run.pool = null
    if (fell || over) {
      run.foot ^= 1; sound.step(body.ground, run.foot, Math.min(run.v, 5) * (1 - .25 * body.good)); if (body.ground === 'puddle') { const h = run.free ? run.yaw : run.head, f = run.foot ? .13 : -.13; splash.hit(cam.p.x + Math.cos(h) * f + Math.sin(h) * 1.6, cam.p.z + Math.sin(h) * f - Math.cos(h) * 1.6, h, run.v, true); if (run.wet !== 'puddle') buzz(8) } run.wet = body.ground; if (space.on && !['puddle', 'deck'].includes(body.ground)) { const h = run.free ? run.yaw : run.head; splash.dust(cam.p.x + Math.sin(h) * 1.5, cam.p.z - Math.cos(h) * 1.5, h, run.v, true) }
      if (run.mode === 'run') { const h = run.head, c = Math.cos(h), q = Math.sin(h); for (const side of [-1, 1]) { const near = Math.max(...[.7, 1.3].map(d => smooth(-.6, .4, reeds(cam.p.x + c * d * side, cam.p.z + q * d * side)))); if (near > .1) sound.past(side, near * smooth(1, 6, run.v), run.v, true) } }
    }
    const air = !swim.on && body.air(fell, dt, run.v); if (air && run.mode !== 'finale') sound.air(air < 0, body.puff, run.v > 1.6 ? 1.2 : .9)
    if (run.mode === 'sign') { const g = run.sign, v = g.board.view(camera.aspect, camera.fov, beside()), [a, b] = face2(v.p, v.look); cam.p.copy(v.p); cam.yaw = a + run.look * .4; cam.pitch = b + (run.free ? 0 : run.tilt * .4) }
    else if (run.mode === 'finale') {
      // On a phone the words are at the bottom, so everyone goes a little higher, except in a photo.
      const F = finale(); embrace(dt); F.meet(!run.hug.on && Math.abs(run.look) > .3); if (!run.drag && run.glance && !run.hug.on) { turnTo((gaze() ?? 0) - run.look, 0, 1.5, dt); run.home = 2.5 } else if (run.home > 0 && !run.drag && run.touched < run.time - 2) { run.home -= dt; turnTo(-run.look, 0, 1.8, dt) } else still(); const words = win.w > win.h * .8 || run.shooting ? 0 : .13 * (1 - smooth(.08, .3, run.hug.k)) + ($('end').hidden && quiet() ? .06 : .17) * smooth(.8, 1, run.hug.k); run.low = lerp(run.low ?? words, words, calm ? 1 : 1 - Math.exp(-dt * 3))
      const {k, on, done} = run.hug, v = F.view(k), [a, b] = face2(v.p, v.look), free = on && !done ? 0 : 1; cam.p.copy(v.p); cam.yaw = a + run.look * free; cam.pitch = b + run.tilt * free - run.low; roll = v.roll
    }
    else if (run.mode === 'over') { const e = run.over.eye; run.floor = run.over.at.y; cam.p.set(e.x, e.y, e.z); cam.yaw = e.yaw + run.look; cam.pitch = e.pitch + run.tilt; roll = e.roll }
    else if (run.mode === 'there') { const {side} = run, [x, z] = side.at(side.length), h = part('hide'); if (side.kind === 'hide') { cam.p.copy(h.eye); cam.yaw = h.dir + run.look; cam.pitch = run.tilt - .05 } else { cam.p.set(x, floor(x, z) + 1.64, z); cam.yaw = facing(side) + run.look; cam.pitch = run.tilt - .04 } }
    else if (run.mode === 'free' && swim.on) { // a body in the water is never quite still, and each stroke carries it a little
      const t = run.time, k = calm ? 0 : 1, s = (run.stroke ?? 0) * 6.2832, on = smooth(.1, .8, run.v), j = run.jolt = Math.max(0, (run.jolt ?? 0) - dt * .9); run.floor = swim.y - 1.64
      cam.p.set(swim.x + Math.sin(t * .37) * .03 * k, swim.y + (swim.up ? 0 : Math.sin(t * .8) * .035 * k), swim.z); cam.yaw = run.yaw + (Math.sin(t * 23) * j * j * .05 + Math.sin(s * .5) * .012 * on) * k; cam.pitch = run.tilt + (Math.sin(s) * .014 * on + Math.sin(t * 29) * j * j * .05) * k; roll = (Math.sin(t * .31) * .018 + Math.sin(s * .5) * .022 * on + j * j * .16 * Math.sin(t * 5)) * k
    }
    else if (run.mode === 'free') { run.floor = roam.y; cam.p.set(roam.x + Math.cos(run.yaw) * step.u, roam.y + 1.64 + step.y, roam.z + Math.sin(run.yaw) * step.u); cam.yaw = run.yaw; cam.pitch = run.tilt + step.pitch; roll = step.roll }
    else {
      const {side} = run, u = body.u + step.u, [x, y, z] = side ? (() => { const [a, b] = side.at(run.h), h = side.heading(run.h), q = u * run.dir, X = a + Math.cos(h) * q, Z = b + Math.sin(h) * q; return [X, floor(X, Z) + 1.64, Z] })() : eye(run.s, run.v, u)
      run.up2 = run.up2 === undefined || Math.abs(run.up2 - y) > 2.5 ? y : lerp(run.up2, y, 1 - Math.exp(-dt * (6 + run.v * 1.5 + (side ? 0 : 900 * smooth(7, 5, run.v) ** 3)))) // small steps in the ground are felt less the faster it goes by
      run.floor = run.up2 - 1.64; cam.p.set(x, run.up2 + step.y - .34 * (run.fast ?? 0), z); const rise = side ? Math.atan2(floor(...side.at(clamp(run.h + 3 * run.dir, 0, side.length))) - floor(x, z), 3) : 0; run.rise = lerp(run.rise ?? 0, rise, 1 - Math.exp(-dt * 2.5)); cam.yaw = run.head + run.look + step.yaw; cam.pitch = run.tilt + run.rise * .8 + step.pitch; roll = step.roll; rushing(run.s)
    }
  }
  let p = cam.p, yaw = cam.yaw, pitch = cam.pitch
  if (run.blend) { const b = run.blend; b.t += dt / b.T; if (b.t >= 1) run.blend = null; else { const k = b.t * b.t * (3 - 2 * b.t); p = b.p.clone().lerp(cam.p, k); yaw = b.yaw + turn(b.yaw, cam.yaw) * k; pitch = lerp(b.pitch, cam.pitch, k); cam.yaw = yaw; cam.pitch = pitch } }
  camera.position.copy(p); world.aim(yaw, pitch, roll); const under = part('dive').down(p); if (under !== !!run.under) { run.under = under; sound.under(under); if (under) { part('dive').blow(130, 1.3, .011); buzz(50) } }
  const place = run.free ? roam.near : run.s; const sun = run.free ? roam.when : run.mode === 'title' ? START : sunny(trip.legs, place); run.sun = Math.abs(sun - run.sun) < 900 ? lerp(run.sun, sun, 1 - Math.exp(-dt * 2)) : sun; mood(place, run.sun) // an hour that changes a little does so without a jolt
  widen(dt); company(dt, p, yaw)
  if (run.mode !== 'title') {
    if (radio.asked && run.v > .5 && (radio.left -= dt) < 0) answer(null)
    const flipped = run.mode === 'over' && !run.over.done; const reads = !$('book').hidden || year.on; $('pop').classList.toggle('wait', reads || flipped); if (!flipped && !reads && !run.shooting && $('book').hidden && !busy) speak(dt)
    if (run.ending && !run.shooting && ((run.ending -= dt) <= 0 || quiet())) { run.ending = 0; if (!run.ended) { run.ended = true; done(me?.name) } endCard() }
    ring(p); aside(p, yaw); const still = run.free ? run.mode === 'free' && !run.freeHint : run.mode === 'run' && !run.go && !run.held && run.time > (run.stare ?? 0) && ($('hud').classList.contains('first') || run.time - run.touched > 3), free = $('book').hidden && folded() && !busy
    wrist.step(dt, free && (still || run.mode === 'over' || run.keys || !!run.twist), body.phase, Math.min(1, run.v / 3)); if (wrist.was !== wrist.up) { wrist.was = wrist.up; $('hud').classList.toggle('up', wrist.up); if (!wrist.up) $('hour').hidden = true }
    wrist.light(world.U, smooth(7, 2, canopy(p.x, p.z)) * smooth(-.8, .3, Math.cos(yaw - Math.atan2(world.U.sun.value.x, -world.U.sun.value.z))), world.U.sun.value.y < -.007 ? 1 : 0, dt)
    if ((run.tick = (run.tick ?? 0) - dt) < 0 && !busy) { run.tick = .15; prompts(); tell(); split(); if (!run.free) teach(); const lap = run.s; if (run.v > .5 && run.mode === 'run' && run.route === 'trail') { const r = trip.ran.at(-1); if (r && lap >= r[0] && lap - r[1] < 24) r[1] = Math.max(r[1], Math.round(lap)); else trip.ran.push([Math.round(lap), Math.round(lap)]) } if ((run.save = (run.save ?? 0) - 1) < 0) { run.save = 14; save() } }
  }
  for (const g of boards) g.board.shine(dt, run.sign === g ? 1 : 0, g.person === me && !!me)
  noises(dt, p, yaw, place)
}
/** Trunks and posts close by go past your ear while the ground goes by fast. */
function rushing(s) {
  const was = run.rushed ?? s; run.rushed = s; if (run.v < 7 || run.route !== 'trail' || s < was || s - was > 6) return; const R = body.rows.get(trail); if (!R) return
  for (let i = Math.floor(was) + 1; i <= s; i++) for (const side of [0, 1]) { const near = R[i * 4 + 2 + side]; if (near < 3.4 && run.time > (run.whoosh ?? 0)) { run.whoosh = run.time + .14; sound.past(side ? 1 : -1, smooth(3.8, .6, near) * smooth(6, 16, run.v) * 1.35, run.v) } }
}
/** Where the lap goes fast the picture opens up, a good deal, and your eyes come a little lower, as racing games do it: what is at the sides and under your feet then goes by faster than you do. It begins
 *  with a small push as you pick up speed, and it is gone again before there is anything to see. The better you run the wider it is, too. The dot under your thumb shows where on the path you are. */
const rushes = () => run.mode === 'run' && run.route === 'trail' && thrill
let thrill = store.get('lap-rush') ? store.get('lap-rush') === '1' : !calm
function widen(dt) {
  const {camera} = world, on = rushes(), fast = on ? Math.pow(clamp((run.v - 7) / 17, 0, 1), 1.25) : 0, push = on ? 2.5 * smooth(.5, 2.4, run.a) * smooth(5, 9, run.v) * (1 - fast) : 0, to = (win.w < win.h ? 22 : 16) * fast + push + (run.mode === 'run' && !calm ? 3.5 * body.good * (1 - fast) : 0)
  const k = 1 - Math.exp(-dt * (to > (run.wide ?? 0) ? 2 : 1.5)); run.wide = lerp(run.wide ?? 0, to, k); run.fast = lerp(run.fast ?? 0, fast, k)
  const fov = lerp(baseFov(), 16, Math.pow(run.zoom ?? 0, .8)) + (run.zoom ? 0 : run.wide); if (Math.abs(fov - camera.fov) > .015) { camera.fov = fov; camera.updateProjectionMatrix() }
  const half = a => Math.tan(a * Math.PI / 360); bunch().near = on && !run.zoom ? half(baseFov()) / half(baseFov() + run.wide * run.fast) : 1; rush.step(dt, cam.p, run.v, on)
  sound.good = body.good; sound.talk = radio.open; bunch().beat = run.mode === 'run' && run.v > 2 && !space.on ? [body.phase, body.good] : null
  if (thumb?.from !== undefined && thumb) $('lane').style.setProperty('--x', `${(body.u * WIDTH).toFixed(1)}px`)
}
/** Tells the ones who run with you where you are and what you are doing. */
function company(dt, p, yaw) {
  const b = bunch(), going = run.mode === 'title' ? 'title' : run.free ? 'free' : run.mode === 'finale' ? 'finale' : run.route === 'side' || run.mode === 'there' ? 'side' : 'run'
  b.home = goal(); b.tell({dt, how: going, s: run.side ? run.side.junction : run.s, v: going === 'run' ? run.v : 0, eye: p, yaw, way: run.free ? run.yaw : run.head, mine: run.mode === 'run' || run.mode === 'free' && !swim.on ? {phase: body.phase, v: run.v, high: space.on ? Math.max(0, p.y - 1.64 - floor(p.x, p.z)) : 0} : null})
  // The others throw up water as well, one foot after the other, and on the moon dust.
  pools.step(p.x, p.z); if (space.on || pools.on || world.U.wetness.value > .1) for (const r of b.list) { const beat = Math.floor(r.phase * 2 + .1); if (beat === r.wet) continue; r.wet = beat; if (r.mesh.visible && r.legs > 1.5 && Math.hypot(r.x - p.x, r.z - p.z) < 16) { const on = underfoot(r.x, r.z); if (on === 'puddle') splash.hit(r.x, r.z, Math.PI - r.yaw, r.legs); else if (space.on && on !== 'deck') splash.dust(r.x, r.z, Math.PI - r.yaw, r.legs) } }
  splash.step(dt)
}
function noises(dt, p, yaw, place) {
  sound.at(p.x, p.z, place, dt)
  const cars = part('sets').cars.map(g => { const dx = g.position.x - p.x, dz = g.position.z - p.z, d = Math.hypot(dx, dz), was = g.userData.d ?? d; g.userData.d = d; g.userData.v = lerp(g.userData.v ?? 0, dt > 0 ? clamp((was - d) / dt, -20, 20) : 0, .2); return {near: g.visible ? .20 / (1 + d * d / 40) : 0, pan: Math.sin(Math.atan2(dx, -dz) - yaw), closing: g.userData.v} })
  for (const r of bunch().list) if (r.clap > .5 && r.mesh.visible) { const beat = Math.floor(r.time * 1.9 + r.phase0 + .5); if (beat !== r.beat) { r.beat = beat; const dx = r.x - p.x, dz = r.z - p.z; sound.clap(1 / (1 + (dx * dx + dz * dz) / 60), Math.sin(Math.atan2(dx, -dz) - yaw) * .8) } }
  sound.update(dt, {yaw, inside: run.mode === 'finale' ? 1 : 0, cars})
}
const beside = () => { const W = win.w, H = win.h, b = W >= 820 ? 464 : H <= 500 && W > H ? Math.min(430, W * .56) : 0; return b ? {cx: (W - b) / 2 / W, cy: .5, w: (W - b) / W} : {cx: .5, cy: .235, w: 1} }

const v3 = new THREE.Vector3()
/** The mark over what he says points at him: from under his feet while he is in the picture, and from the side he is on when he is not. */
function aside(p, yaw) {
  if ($('pop').hidden) return; const r = run.mode === 'finale' ? null : bunch().list.find(r => r.talks && r.mesh.visible && r.x !== undefined), f = $('from'); f.hidden = !r; if (!r) return
  if (!((aside.wait = (aside.wait ?? 0) - 1) > 0)) { const b = $('pop').getBoundingClientRect(); aside.wait = 200; aside.w = b.width; aside.x = b.left } const {w} = aside, a = turn(yaw, Math.atan2(r.x - p.x, p.z - r.z)), wide = Math.atan(Math.tan(world.camera.fov * Math.PI / 360) * world.camera.aspect), out = Math.abs(a) > wide, x = clamp((win.w - w) / 2 + w / 2 + Math.tan(clamp(a, -wide, wide)) / Math.tan(wide) * win.w / 2 - aside.x, 4, w - 4)
  const key = out ? a < 0 ? 'left' : 'right' : Math.round(x); if (aside.key !== key) { aside.key = key; f.style.transform = out ? `translateX(${a < 0 ? 0 : w}px) rotate(${a < 0 ? -90 : 90}deg)` : `translateX(${x}px)` }
}
/** Where a thing in the world was on the screen over the last moments, so that a finger that was right when it set out is still right when it lands. */
const onPage = v => { v.project(world.camera); v.y = 1 - (1 - v.y) * (win.h + win.under) / win.h; return v } // from -1 to 1 over the page, though the picture goes on below it
const LATE = .25, follows = (t, a) => { onPage(v3.copy(a)); const q = t.past ??= []; while (q.length && q[0][0] < run.time - .7) q.shift(); if (v3.z < 1) q.push([run.time, (v3.x + 1) / 2 * win.w, (1 - v3.y) / 2 * win.h]) }
const missed = (t, x, y, since) => Math.min(...(t.past ?? []).filter(q => q[0] >= since - LATE).map(q => Math.hypot(q[1] - x, q[2] - y)), 1e9)
const field = new Field(store), hunt = new Hunt(store), spotter = new Spotter(), view = {known: t => trip.seen.includes(t.id)}
const inView = a => { onPage(v3.copy(a)); return v3.z < 1 && Math.abs(v3.x) < .95 && Math.abs(v3.y) < .9 }
/** Once something is pointed out it may go behind a runner for a moment, but not for good. */
view.lost = t => inView(t.at()) && (world.shows.ask(t, cam.p), world.shows.lost(t) > .9)
/** Whether something low can be seen from here: nobody runs in front of it, and there are no tall reeds or thick trunks in between. */
view.open = t => { const p = cam.p, a = t.at(); if (bunch().blocks(p, a, t.how)) return false; const d = Math.hypot(a.x - p.x, a.z - p.z), stops = solids(); for (let k = 2; k < d - 1.2; k += 1.5) { const f = k / d, x = lerp(p.x, a.x, f), z = lerp(p.z, a.z, f), y = lerp(p.y, a.y, f); if (y < floor(x, z) + 2 && (reeds(x, z) > .25 || stops.some(q => q.solid(x, z, -.1)))) return false } return true }
/** And whether it really shows among the leaves, which only the picture knows. */
view.plain = t => view.open(t) && (!inView(t.at()) || world.shows.ask(t, cam.p))
function ring(p) { // a circle round an animal you have not spotted yet, or an arrow at the edge if it is out of the picture
  const free = run.mode === 'free', shut = busy || run.under || !$('book').hidden || !folded() || run.shooting || run.mode === 'finale' || run.mode === 'sign' || run.mode === 'over', r = $('ring'), o = $('aside')
  spotter.wide = free ? 1.6 : 1; view.x = p.x; view.y = p.y; view.z = p.z; view.v = run.v; view.way = free || run.mode === 'there' ? cam.yaw : run.head; view.slow = run.mode === 'run' && run.route === 'trail' ? courses[run.pace].see : 0; view.quiet = quiet() && !shut; view.now = run.time
  for (const t of world.targets) { const a = t.at(); if (Math.abs(a.x - p.x) + Math.abs(a.z - p.z) < 160 && !view.known(t) && t.live() && a.distanceTo(p) < spotter.reach(t, run.v) * 1.15) follows(t, a) }
  for (const g of boards) if (Math.abs(g.x - p.x) < 30 && Math.abs(g.z - p.z) < 30) follows(g, v3.set(g.x, floor(g.x, g.z) + 1.24, g.z))
  for (const e of part('eggs').near(p, 42)) follows(e, v3.copy(e.at).setY(e.at.y + .07))
  const was = spotter.now, now = spotter.update(run.time - (ring.t ?? run.time), view, world.targets); ring.t = run.time; if (now && now !== was && (now.person || !known.has('bird')) && !run.drag) run.seek = {t: now, until: run.time + (now.person ? 10 : SEEK), from: run.time} // your eyes go to the first one by themselves, which shows what the rest is about, and to whoever is on their head
  const put = t => { v3.copy(t.at()); v3.y += t.tall ? t.tall * .6 : .06; onPage(v3); const x = (v3.x + 1) / 2 * win.w, y = (1 - v3.y) / 2 * win.h; r.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; r.classList.toggle('edge', x > win.w - 90); r.classList.toggle('left', x < 90); return v3.z < 1 && Math.abs(v3.x) < .92 && Math.abs(v3.y) < .8 }
  const seen = now && !shut && put(now); run.off = now && !seen && !shut && !run.seek && (run.mode === 'run' || free) && !run.drag ? now : null; o.hidden = !run.off
  if (run.off) { const a = run.off.at(), left = turn(cam.yaw, Math.atan2(a.x - p.x, p.z - a.z)) < 0; o.classList.toggle('left', left); o.setAttribute('aria-label', `Something is moving on your ${left ? 'left' : 'right'}. Look that way.`) }
  if (run.got) { if (run.time > run.got.until || shut) { run.got = null; r.classList.remove('got') } else { put(run.got.t); r.hidden = v3.z > 1; run.target = null; return } }
  r.hidden = !seen; if (!seen) { run.target = null; return }
  if (run.target !== now) { run.target = now; r.lastChild.textContent = now.person ? 'Who’s that?' : known.has('bird') ? '' : 'What’s that?'; r.setAttribute('aria-label', now.person ? 'Somebody is upside down. Tap to see who.' : 'Something is moving. Tap to spot it.') }
}
/** Turns your head to what the arrow points at, and holds it there as you go past. */
function lookThere() { if (run.off) run.seek = {t: run.off, until: run.time + SEEK, from: run.time} }
function spot(t = run.target) {
  if (!t || trip.seen.includes(t.id)) return; mark(trip.seen, t.id); ease(); learn('bird'); const fresh = field.found(t.id); run.target = null; run.got = {t, until: run.time + .9}; $('ring').classList.add('got'); $('ring').lastChild.textContent = ''; buzz(35, 40, 35); sound.page(); sound.answer(t.id, t.at(), {x: cam.p.x, z: cam.p.z, yaw: cam.yaw}); const n = trip.seen.filter(id => trip.animals[id]).length, tag = t.id in trip.animals ? fresh ? 'New on Marty’s list' : `${n} spotted` : t.tag ?? ''
  // The narrator has one line for each kind. After that, or while there is more to say already, your watch says what it was: nobody is cut short for a duck.
  const line = spotLine(spotted, t.id); if (t.person || run.free || pending() > 6 || !mark(trip.said, 'spot ' + line)) { wrist.note(t.name, tag, 3.5); wrist.raise(3.5) } else say({text: line, tag})
}

/** One of Grant's eggs. From further off than an arm and a few steps you only see that something shines there. */
function collect(e) {
  if (e.at.distanceTo(cam.p) > 9) { wrist.note('Something shiny', 'Go closer', 3); wrist.raise(3); return } if (!hunt.take(e.id)) return
  const n = hunt.count; part('eggs').take(e); learn('egg'); hint(''); sound.foil(n); buzz(30, 40, 60); wrist.note(hunt.done ? 'All twelve eggs' : `Egg ${n} of ${hunt.all}`, e.name, hunt.done ? 7 : 4); wrist.raise(hunt.done ? 7 : 4)
  if (hunt.done) { rabbits(true); setTimeout(() => { if (run.free && !busy) hint('That’s all twelve. From now on the bunch wears rabbit ears. The switch is behind the gear.', 10000) }, 2600) }
  if (n === 1) setTimeout(() => { if (run.free && !busy) hint('Grant hid twelve of them round the lake. The map shows where to look.', 8000) }, 2600)
}
/** Whoever has all twelve gets a bunch with rabbit ears, until the switch says otherwise. */
function rabbits(to) { if (to !== undefined) store.set('lap-ears', to ? '1' : '0'); ears.on = hunt.done && store.get('lap-ears') !== '0'; $('b-ears').hidden = !hunt.done; $('b-ears').setAttribute('aria-checked', ears.on) }
/** Foil catches the light when you come near. The first time you are told what to do about it. */
function glints() {
  const e = part('eggs').near(cam.p, 24)[0]; if (!e) { run.glint = null; return } if (e.id === run.glint || run.blend || !inView(v3.copy(e.at))) return
  run.glint = e.id; sound.glint(); if (!known.has('egg')) hint('Something glints there. Go closer and tap it.', 7000)
}

// ---------------------------------------------------------------- photographs
const saver = window.claude?.use?.('downloads') // asked for early, so the button answers quickly
function photo(on) { if (on) { if (run.mode === 'run' || run.free) go(false); fold(); $('book').hidden = true; if (run.mode === 'sign') { run.mode = run.free ? 'free' : 'run'; run.sign = null; run.resume = false } } $('hud').hidden = on; $('camera').hidden = !on; $('end').hidden = on || !run.ended || $('end').dataset.back !== '1'; run.shooting = on; if (!on) { $('zoom').querySelector('input').value = 0; zoom(0); prompts() } }
const baseFov = () => { const a = win.w / win.h; return a > 1 ? 56 : a > .75 ? 62 : 68 }
function zoom(k) { run.zoom = k; world.camera.fov = lerp(baseFov(), 16, Math.pow(k, .8)); world.camera.updateProjectionMatrix(); world.render.fresh = true }
let shot = null
async function shutter() {
  sound.click(); const {renderer, camera} = world, W = win.w, H = win.h, old = renderer.getPixelRatio(), k = Math.min(2.5, 1800 / Math.max(W, H)); world.resize(W, H, k); camera.fov = lerp(baseFov(), 16, Math.pow(run.zoom ?? 0, .8)); world.settle(24)
  const c = document.createElement('canvas'), w = canvas.width, h = canvas.height, b = Math.round(Math.min(w, h) * .035), foot = Math.round(b * 3.1); c.width = w + b * 2; c.height = h + b + foot; const g = c.getContext('2d'); g.fillStyle = '#f6f0e2'; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, b, b); g.fillStyle = '#1d2f52'; g.font = `${Math.round(b * 1.75)}px "Reenie Beanie"`; g.textBaseline = 'middle'; g.fillText(`${me ? me.call + ', ' : ''}Herdsman Lake, 14 October 2026`, b * 1.2, h + b + foot / 2, w * .96)
  world.resize(W, H, old, win.under); zoom(run.zoom ?? 0); develop(c, 'herdsman-lake.jpg', 'Your photo of Herdsman Lake')
}
/** Shows a picture that is ready, with what can be done with it on this phone. */
function develop(c, name, alt, link = null) {
  shot = {...file(c, name), name, link}; const P = $('print'), can = canSend(shot.file); P.querySelector('img').src = shot.url; P.querySelector('img').alt = alt; P.setAttribute('aria-label', alt); $('p-note').textContent = ''; $('p-link').hidden = !link; $('p-send').hidden = !can; $('p-save').hidden = !!link && can; $('p-save').textContent = link ? 'Save the picture' : 'Save photo'; $('p-save').className = link ? 'plain' : 'main'; $('p-send').textContent = link ? 'Send the picture' : 'Send'; P.hidden = false; (link ? $('p-link') : $('p-save')).focus({preventScroll: true})
}
/** Your own sign, to send to somebody: a picture of it, and a link that puts whoever opens it in front of it. */
function sendSign(g, note) {
  const photo = portrait(world, g.board, 1240, 930), W = win.w, H = win.h; world.resize(W, H, dpr(), win.under); zoom(run.zoom ?? 0); world.render.fresh = world.steady.fresh = true
  develop(postcard(photo, g.person, note.join(' '), who(me)), `${linkTo(g.person).split('/').at(-1)}.jpg`, 'A picture of your sign', linkTo(g.person))
}
async function pass(what) { const how = await send(what); $('p-note').textContent = how === 'copied' ? 'The link is copied. Paste it wherever you like.' : how === 'no' ? what.url ? what.url : touch ? 'Press and hold the picture to send it.' : 'Right-click the picture to copy it.' : '' }
async function keepPhoto() {
  const {name, file: blob} = shot
  try { const d = window.claude?.use ? await Promise.race([saver, new Promise(r => setTimeout(() => r(null), 2500))]) : null; if (d) { await d.save({filename: name, data: blob}); $('p-note').textContent = 'Saved.'; return } if (!window.claude) { const a = el('a'); a.href = shot.url; a.download = name; a.click(); return } } catch { /* declined or not allowed here */ }
  $('p-note').textContent = touch ? 'Press and hold the photo to save it.' : 'Right-click the photo to save it.'
}

// ---------------------------------------------------------------- hands and keys
let grab = null
// The bottom of the picture is for your line: a thumb that slides there takes you across the path. Everywhere else a finger looks around, and both can be down at once.
const WIDTH = 62, LOW = .74, DOUBLE = 350; let thumb = null // dots to a metre, where the bottom begins, and the milliseconds in which a second tap belongs to the first
canvas.addEventListener('pointerdown', e => {
  if (run.mode === 'title') return // there a finger brings up the names: see src/index.html
  if (touch && !thumb && run.mode === 'run' && run.go && e.clientY > win.h * LOW) thumb = {id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, t: performance.now(), at: run.time}
  else if (!grab) { grab = {id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), at: run.time}; run.drag = true; look.hold() } else return
  try { canvas.setPointerCapture(e.pointerId) } catch { /* already released */ }
})
canvas.addEventListener('pointermove', e => {
  if (thumb?.id !== e.pointerId || run.mode !== 'run') return
  if (thumb.from === undefined) { const by = e.clientX - thumb.x; if (Math.abs(by) < 7) return; thumb.x += Math.sign(by) * 7; thumb.from = body.u; learn('steer'); const l = $('lane'); l.style.left = `${(thumb.x - body.u * WIDTH).toFixed(1)}px`; l.classList.add('on') }
  body.steer(thumb.from + (e.clientX - thumb.x) / WIDTH, run.time)
})
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, e => { if (thumb?.id !== e.pointerId) return; const h = thumb; thumb = null; $('lane').classList.remove('on'); if (t === 'pointerup' && h.from === undefined && performance.now() - h.t < DOUBLE) tap(e.clientX, e.clientY, h.at) })
canvas.addEventListener('pointermove', e => { if (!grab || e.pointerId !== grab.id) return; const k = Look.dot(world.camera.fov, win.h); if (run.mode === 'over' && !run.over.done) run.over.turn(e.clientX - win.w / 2, e.clientY - win.h / 2, e.clientX - grab.x, e.clientY - grab.y, Math.min(win.w, win.h)); else look.pull((grab.x - e.clientX) * k, (e.clientY - grab.y) * k); grab.x = e.clientX; grab.y = e.clientY; run.touched = run.time; if (!known.has('look') && Math.abs(e.clientX - grab.x0) > 40) learn('look') })
canvas.addEventListener('pointerup', e => { if (grab?.id === e.pointerId && Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0) < 9 && performance.now() - grab.t < 350) tap(e.clientX, e.clientY, grab.at) })
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, e => { if (grab && e.pointerId !== grab.id) return; if (grab) look.let(calm); grab = null; run.drag = false; run.touched = run.time })
/** What a tap is for: moving on what is being said, a bird, a sign, and if it is for none of them, your wrist: up it comes. Once it is up, a tap stops you, and the next sets you off again. */
function tap(x, y, since = run.time) {
  if (performance.now() - run.turned < DOUBLE) return
  const b = $('pop').getBoundingClientRect(); if (!$('pop').hidden && !radio.asked && y > b.top && y < b.bottom && x > b.left && x < b.right) { radio.until = 0; return }
  if (!$('hour').hidden) { $('hour').hidden = true; return } if (busy) { if (run.mode === 'run') run.later = () => go(true); return } if (run.shooting || run.mode === 'title') return
  // Beside a page, the settings or the map, a tap on the lake puts them away. Not the second of two quick ones: that belongs to the sign you opened.
  if (!$('book').hidden) { if (performance.now() - run.shown > DOUBLE) closeBook(); return } if (!$('set').hidden) { closeSet(); return } if (!$('log').hidden || !$('year').hidden) { fold(); return }
  // Near enough is good enough for something that swims, hops or flies, and so is a moment ago.
  const near = (list, reach) => { let best = null, least = 0; for (const t of list) { const d = missed(t, x, y, since) - reach(t); if (d < least) { least = d; best = t } } return best }
  // What was pointed out to you a moment ago is easy to hit. What nobody pointed out you have to see for yourself, and a finger that drums on the glass has to be on it.
  const drums = run.time - (tap.last ?? -9) < .6, told = t => run.time - (t.told ?? -99) < 20; tap.last = run.time
  if (run.mode === 'free') { const lie = part('eggs').near(cam.p, 42), e = near(lie, e => e.at.distanceTo(cam.p) < 9 ? drums ? 34 : 60 : 30); if (e) { collect(e); return } }
  if (run.mode !== 'finale' && run.mode !== 'sign') { const t = near(world.targets.filter(t => t.id !== 'crates' && !trip.seen.includes(t.id) && t.live() && t.at().distanceTo(cam.p) < (told(t) ? spotter.reach(t, run.v) : t.range) * 1.15 && (told(t) || view.open(t))), t => told(t) ? drums ? 60 : 96 : drums ? 26 : 64); if (t) { spot(t); return } }
  const far = g => Math.hypot(g.x - cam.p.x, g.z - cam.p.z), g = near(boards.filter(g => far(g) < 32), g => Math.max(56, 1.1 / Math.max(1, far(g)) / Math.tan(world.camera.fov * Math.PI / 360) * win.h / 2)); if (g && (run.mode === 'run' || run.mode === 'free')) { openSign(g); return }
  if (!wrist.up) { learn('watch'); wrist.raise() } else if (run.free ? !ride.v : run.mode === 'run' && !run.go) go(true); else if (run.mode === 'run') go(false); else wrist.lower()
}
/** The lever: put a thumb anywhere on it and slide. Where you leave it, it stays. A tap stops you, and another sets you going again. */
const lever = $('lever'); let slide = null; const hot = on => { clearTimeout(hot.t); if (on) $('ride').classList.add('hot'); else hot.t = setTimeout(() => $('ride').classList.remove('hot'), 1400) }
const pull = y => { const r = lever.getBoundingClientRect(), pad = $('knob').offsetHeight / 2 + 6, u = clamp((r.bottom - pad - y) / (r.height - pad * 2)); throttle(u < .05 ? 0 : speedAt((u - .1) / .9)) }
lever.addEventListener('pointerdown', e => { e.preventDefault(); hot(true); slide = {id: e.pointerId, y: e.clientY, moved: false}; try { lever.setPointerCapture(e.pointerId) } catch { /* already released */ } })
lever.addEventListener('pointermove', e => { if (slide?.id !== e.pointerId) return; if (Math.abs(e.clientY - slide.y) > 7) slide.moved = true; if (slide.moved) pull(e.clientY) })
lever.addEventListener('pointerup', e => { if (slide?.id !== e.pointerId) return; const k = $('knob').getBoundingClientRect(); if (!slide.moved) { if (ride.v && e.clientY > k.top - 4 && e.clientY < k.bottom + 4) throttle(0); else if (!ride.v && e.clientY > k.top - 4) throttle(ride.last); else pull(e.clientY) } slide = null })
for (const t of ['pointercancel', 'lostpointercapture']) lever.addEventListener(t, () => { slide = null; hot(false) })
lever.addEventListener('keydown', e => { const k = {ArrowUp: .1, ArrowDown: -.1}[e.key]; if (k) { const u = (ride.v ? leverAt(ride.v) : -.1) + k; throttle(u < -.01 ? 0 : speedAt(u)) } else if (e.key === 'Enter' || e.key === ' ') throttle(ride.v ? 0 : ride.last); else return; e.preventDefault(); e.stopPropagation() })

function hours() { $('hour').hidden = !$('hour').hidden; if ($('hour').hidden) return; wrist.raise(30); $('when').value = minutes(roam.when); $('when').focus({preventScroll: true}) }
/** The ring round the glass turns, when you go where you like, and the morning with it: once round is the hour from first light to full day. */
const bearing = e => { const r = $('watch').getBoundingClientRect(), x = e.clientX - r.x - r.width / 2, y = e.clientY - r.y - r.height / 2; return {a: Math.atan2(x, -y), far: Math.hypot(x, y) / (18.7 * parseFloat(getComputedStyle($('hud')).getPropertyValue('--mm')))} }
$('watch').addEventListener('pointerdown', e => { const {a, far} = bearing(e); if (run.free && far > .72) { run.twist = {a, sum: 0, from: minutes(roam.when)}; try { $('watch').setPointerCapture(e.pointerId) } catch { /* already released */ } } })
$('watch').addEventListener('pointermove', e => { const q = run.twist; if (!q) return; const {a} = bearing(e); q.sum += turn(q.a, a); q.a = a; if (Math.abs(q.sum) < .08 && !q.on) return; q.on = true; const m = clamp(q.from + q.sum / 6.2832 * 65, 320, 385); if (Math.floor(m) !== Math.floor(minutes(roam.when))) buzz(6); roam.when = metresAt(m); $('when').value = m; tell() })
for (const t of ['pointerup', 'pointercancel']) $('watch').addEventListener(t, () => { if (run.twist) { run.twist = run.twist.on ? null : undefined; wrist.raise(3) } })

const pace = to => { if (to !== undefined) { run.pace = to; if (run.mode !== 'title') trip.legs = shift(trip.legs, run.s, to) } $('pace').firstChild.textContent = PACES[run.pace].name; $('pace').lastChild.textContent = rate(run.pace); $('pace').setAttribute('aria-label', `Pace: ${PACES[run.pace].name}, ${rate(run.pace)}. Change it`) }, on = (id, f) => $(id).addEventListener('click', f), openMap = () => { if (busy) { run.later = openMap; return } if (!$('log').hidden) { $('log').hidden = true; return } if (!$('book').hidden) closeBook(); fold(); go(false); places(); $('log').scrollTop = 0; $('log').querySelector('.close').focus({preventScroll: true}) }
on('run', () => { if (run.mode !== 'run') return; if (busy) run.later = () => go(true); else go(!run.go) }); on('pace', () => pace((run.pace + 1) % 3)); on('skip', skip)
on('b-sound', () => { const v = $('b-sound').getAttribute('aria-checked') !== 'true'; $('b-sound').setAttribute('aria-checked', v); sound.mute(!v) })
on('b-list', () => openList(openMap)); on('b-log', openMap); on('b-set', openSet); on('b-hour', hours); on('watch', () => { if (run.twist === null) { run.twist = undefined; return } if (run.mode === 'run' && !run.go) go(true); else openMap() }); $('deck').addEventListener('click', e => { if ((run.free ? ride.v : run.go) && !e.target.closest('#run')) wrist.raise() })
// Whoever goes by the keys has the watch up for as long as they are on it.
for (const id of ['deck', 'wrist']) { $(id).addEventListener('focusin', e => { run.keys = e.target.matches(':focus-visible') }); $(id).addEventListener('focusout', () => { run.keys = false }) }
on('b-photo', () => { if (!busy) photo(true) }); for (const [id, act] of [['ring', spot], ['aside', lookThere]]) { on(id, () => act()); $(id).addEventListener('pointerdown', e => { e.preventDefault(); act() }) } // it moves as you run, so it has gone from under the finger by the time that lifts
// On a phone the page is a sheet: from its top you push it down with a finger, and it goes if you push far enough or flick it. The browser scrolls it otherwise.
{
  const book = $('book'), sheet = () => touch && book.offsetTop > 0 && win.w < 820; let hold = null
  const drop = away => { if (!hold) return; hold = null; book.style.transition = book.style.translate = ''; if (away) closeBook() }
  book.addEventListener('touchstart', e => { hold = sheet() && !hold && e.touches.length === 1 && book.scrollTop <= 0 ? {x: e.touches[0].clientX, y: e.touches[0].clientY, t: performance.now(), by: 0} : null }, {passive: true})
  book.addEventListener('touchmove', e => {
    if (!hold) return; const y = e.touches[0].clientY - hold.y; if (!hold.on) { if (y < 2 || Math.abs(e.touches[0].clientX - hold.x) > y || !e.cancelable) { if (y < -2 || !e.cancelable) hold = null; return } hold.on = true; book.style.transition = 'none' }
    e.preventDefault(); hold.by = Math.max(0, e.touches[0].clientY - hold.y); book.style.translate = `0 ${hold.by}px`
  }, {passive: false})
  book.addEventListener('touchend', () => drop(hold?.on && (hold.by > book.offsetHeight * .3 || hold.by > 24 && hold.by / (performance.now() - hold.t) > .4))); book.addEventListener('touchcancel', () => drop(false))
}
addEventListener('touchstart', () => {}, {passive: true}) // without this an iPhone does not show that a button is being pressed
$('book').querySelector('.close').addEventListener('click', closeBook); for (const id of ['log', 'year']) $(id).querySelector('.close').addEventListener('click', fold); on('year-again', () => calm ? fold() : year.play()); $('set').querySelector('.close').addEventListener('click', closeSet)
on('chart', e => { if (!run.free || busy || e.target.closest('button')) return; const r = $('chart').getBoundingClientRect(); goTo(...chart.find(e.clientX - r.left, e.clientY - r.top)) })
/** Moon gravity, for you and for everybody who runs with you. Whoever is up in the air when it ends comes down as things do here. */
function spaceman(to) {
  if (space.on !== to && run.lift !== undefined) run.flip = true; space.on = to; store.set('lap-space', to ? '1' : null); body?.hop.rest(); for (const b of document.querySelectorAll('.space')) b.setAttribute('aria-checked', to)
  visor()
}
const visor = () => { $('visor').hidden = !space.on || run.mode === 'title' || run.mode === 'finale' }
for (const b of document.querySelectorAll('.space')) b.onclick = () => { sound.start(); spaceman(!space.on) }
/** How often a new picture is painted: 60 a second, or all the screen can show for whoever wants that. */
function fast(to) { store.set('lap-fast', to ? '1' : null); pacer.hurry(to); $('b-fast').setAttribute('aria-checked', to) }
on('b-fast', () => fast(!pacer.fast)); on('b-rush', () => { thrill = !thrill; store.set('lap-rush', thrill ? '1' : '0'); $('b-rush').setAttribute('aria-checked', thrill) }); on('b-ears', () => rabbits(!ears.on)); rabbits(); $('b-rush').setAttribute('aria-checked', thrill); spaceman(store.get('lap-space') === '1'); on('anew', afresh); on('other', () => { fold(); if (run.free) rejoin(); else explore() }); on('hands', () => { store.set('lap-lever', left() ? 'right' : 'left'); hands() })
$('when').addEventListener('input', e => { roam.when = metresAt(+e.target.value); tell() })
const title = () => { if (busy) return; leave(); go(false); hush(); fold(); $('pop').hidden = true; radio.open = false; save(); hop('The warehouse', '', ...trail.at(START), () => { run.free = false; run.side = null; run.route = 'trail'; run.mode = 'title'; run.s = START; run.v = 0; gather(false); const b = bunch(); b.free(false); b.show(true); hud(); loaded.sheet(true); $('title').classList.remove('gone') }); choose(me) }
on('change', title)
on('c-close', () => photo(false)); on('shutter', shutter); $('zoom').querySelector('input').addEventListener('input', e => zoom(+e.target.value)); on('p-close', () => { $('print').hidden = true }); on('p-save', keepPhoto); on('p-link', () => pass({title: 'The Wednesday Lap', url: shot.link})); on('p-send', () => pass({files: [shot.file]}))
on('again', () => begin(me)); on('end-lake', explore); on('end-list', () => openList(() => { $('end').hidden = false; $('end-list').focus({preventScroll: true}) })); on('end-photo', () => { $('end').dataset.back = '1'; photo(true) }); on('end-look', () => { $('end').hidden = true; $('end').dataset.back = ''; go(false); shown = ''; prompts() })
const RUN = new Set(['KeyW', 'ArrowUp']), KEYS = {KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'fast', ShiftRight: 'fast'}
addEventListener('keydown', e => {
  if (busy && e.code === 'Space' && !e.repeat && run.mode !== 'title') run.later = () => go(true)
  if (!ready || busy || e.metaKey || e.ctrlKey || e.altKey || run.mode === 'title') return
  if (e.code === 'Escape') { if (!$('print').hidden) $('print').hidden = true; else if (run.shooting) photo(false); else if (!$('book').hidden) closeBook(); else if (run.mode === 'over' && !run.over.done) comeDown(); else { if (!$('set').hidden) closeSet(); fold(); wrist.lower(); canvas.focus({preventScroll: true}) } return }
  if (run.shooting || e.target === $('when')) return
  const typing = e.target instanceof HTMLButtonElement
  if (run.mode === 'over') { if (KEYS[e.code]) { ride.keys[KEYS[e.code]] = true; e.preventDefault() } return }
  if (run.mode === 'free' && KEYS[e.code]) { ride.keys[KEYS[e.code]] = true; if (KEYS[e.code] !== 'fast') e.preventDefault(); return }
  if (run.free && e.code === 'Space' && !typing) { if (!e.repeat && run.mode === 'free') throttle(ride.v ? 0 : ride.last); e.preventDefault(); return }
  if (run.free && e.code === 'KeyT') { wrist.raise(6); return } if (run.free && e.code === 'KeyM') { openMap(); return }
  if (run.free && /^Digit[1-5]$/.test(e.code)) { if (run.mode === 'free') { const v = GAITS[+e.code[5] - 1][1]; if (ride.v) throttle(v); else { ride.last = v; hint(`${gait(v)}, ${paceOf(v)}`, 2500) } } return }
  if (run.snooze && (RUN.has(e.code) || e.code === 'Space')) { if (!e.repeat && !typing) go(true); if (!typing) e.preventDefault(); return } if (run.snoring && RUN.has(e.code)) return
  if (RUN.has(e.code)) { if (!run.held && !run.go && run.v < 1) run.a = 3.4; run.held = true; e.preventDefault() } else if (e.code === 'Space' && !typing) { if (!e.repeat && run.mode === 'run') go(!run.go); e.preventDefault() } else if (e.code === 'KeyA' || e.code === 'KeyD') { ride.keys[KEYS[e.code]] = true; learn('steer') } else if (e.code === 'ArrowLeft') { run.look -= .09; run.touched = run.time; learn('look') } else if (e.code === 'ArrowRight') { run.look += .09; run.touched = run.time; learn('look') } else if (/^Digit[123]$/.test(e.code)) pace(+e.code[5] - 1); else if ((e.code === 'KeyE' || e.code === 'Enter' && !typing) && run.prompt) run.prompt(); else if (e.code === 'KeyM') openMap(); else if (e.code === 'KeyT') { if (wrist.up) wrist.lower(); else { learn('watch'); wrist.raise(6) } } else if (e.code === 'KeyQ') lookThere(); else if (e.code === 'KeyF') run.target ? spot() : meter.show(!meter.live); else if (e.code === 'KeyN' && !radio.asked) radio.until = 0
})
addEventListener('keyup', e => { if (RUN.has(e.code)) run.held = false; if (KEYS[e.code]) ride.keys[KEYS[e.code]] = false }); addEventListener('blur', () => { run.held = false; ride.keys = {} })
addEventListener('visibilitychange', () => { if (document.hidden) save(); else if (run.go || ride.v) { lock = null; awake(true) } }); addEventListener('pagehide', save)

// ---------------------------------------------------------------- choosing a name
let chosen = false // somebody who is not on the list counts too
function choose(p, guest = false) {
  me = p; chosen = !!p || guest; for (const b of $('names').children) { const v = b.dataset.name === p?.name; b.setAttribute('aria-checked', v); b.tabIndex = v || !p && b === $('names').firstChild ? 0 : -1 } $('guest').setAttribute('aria-pressed', chosen && !p)
  const was = p && saved(p.name); $('start').disabled = !chosen; $('start').textContent = !chosen ? 'Pick a name' : was ? `Carry on from ${stopAt(was.s).short}` : 'Run the lap'; $('over').hidden = !was; const row = $('names').querySelector('[aria-checked=true]'), n = $('names'); if (row) { const y = row.offsetTop - n.offsetTop, h = row.offsetHeight; if (!$('title').classList.contains('open') && loaded.small.matches) n.scrollTop = y - 3; else if (y < n.scrollTop) n.scrollTop = y - 3; else if (y + h > n.scrollTop + n.clientHeight) n.scrollTop = y + h + 3 - n.clientHeight }
}
function names() { $('names').textContent = ''; for (const p of club.people) { const b = press(p.call, () => choose(p)); b.dataset.name = p.name; b.setAttribute('role', 'radio'); $('names').append(b) } $('guest').disabled = $('roam').disabled = false; $('names').addEventListener('keydown', e => { const k = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key]; if (!k) return; e.preventDefault(); const a = [...$('names').children], i = (a.indexOf(document.activeElement) + k + a.length) % a.length; a[i].focus(); a[i].click() }); choose(club.people.find(p => p.call === loaded.pick) ?? club.people.find(p => p.name === store.get('lap-runner')) ?? null) }
const byName = n => club.people.find(q => q.name === n)
/** Whose sign stands where, and who you ran most with. It is worked out here and nowhere else, or somebody quick with the button would find everybody in another place than the next time. */
function deal(p) { const teller = byName(who(p)); mate = p?.with.map(w => byName(w[0])).find(q => q && q !== p && q !== teller) ?? club.people.find(q => q !== p && q !== teller && q.runs > 90); plan = seats(club.people, p, mate, teller) }
/** Who is out this morning, and so who has which sign and who does the talking. */
function meet(p) {
  sound.start(); me = p; deal(p); $('teller').textContent = who(p); if (p) store.set('lap-runner', p.name)
  radio.said.length = 0; hush(); radio.until = 1.2; run.ended = false; run.go = false; run.slip = null
}
/** Starts a lap, or carries on with the one that was put down. */
async function begin(p, was = null) {
  if (busy) return; run.visit = false; meet(p); take(p?.name, !was); trip = fresh(); if (was) { for (const k in trip) trip[k] = was[k] ?? trip[k]; for (const k of ['passed', 'read']) trip[k] = trip[k].filter(n => plan.some(q => q.person.name === n)) } run.pace = was?.pace ?? run.pace; pace(); const s = was?.s ?? START, own = s === START && !was && starts[p?.name] || {}; run.snooze = !!own.snooze; run.snoring = false; run.stare = 0
  const set = moving => { $('hud').classList.toggle('first', s === START); seat(); animals(); dressed(); direct(); gather(s > FAR); bunch().leave(!!own.late); if (own.late) run.stare = run.time + STARE; put(s, moving); if (was) run.entered = Math.min(run.entered, (trip.ran.at(-1)?.[0] ?? s) - 12) /* the lines find new places when a lap is taken up again, and one may now lie behind you */; $('title').classList.add('gone') }
  if (ready && run.mode === 'title' && s === START && !own.late) { set(); blendFrom(1.4) } else if (!await hop(was ? stopAt(s).name : 'The warehouse', `${km(s)}, ${oclock(s)}`, ...trail.at(s), () => set())) return
  if (!run.go) go(false); hint(''); if (s === START) satellites(); canvas.focus({preventScroll: true})
}
/** Starts over, from the map. The button sits beside the one that closes it, so for a while there is a way back to the lap you were on. */
async function afresh() { const old = trip, was = {...trip, waits: null, s: Math.floor(run.s), pace: run.pace}, moving = run.then.go; await begin(me); if (trip !== old) run.slip = {was, go: moving, until: run.time + 30} }
const STARE = 5.2 // seconds in which nothing stands between you and the one who has waited for you
/** Everybody stands at the door until the watches have found their satellites. */
async function satellites() { if (run.snooze) { wrist.note('Snooze', 'Nine more minutes'); await pause(calm ? 200 : 900); if (run.snooze && !busy) sound.alarm(); return } if (run.stare) { await pause(STARE * 1000); if (!$('hud').classList.contains('first') || busy) return } wrist.note('GPS', 'Finding satellites'); await pause(calm ? 300 : 1700); if (!$('hud').classList.contains('first') || busy) return; wrist.note('Start', touch ? 'Tap to run' : 'Space, or click'); $('watch').classList.add('set'); sound.beep(1); buzz(120); await pause(9000); if ($('hud').classList.contains('first') && !busy) { sound.beep(1); buzz(120) } }
/** Goes to the lake without a lap to run. */
async function setOut() {
  if (busy) return; run.visit = false; const p = me; meet(p); trip = fresh(); pace(); const [x, z] = trail.at(FIRST)
  await hop('Herdsman Lake', clock(metresAt(DAYBREAK)), x, z, () => { seat(); animals(); dressed(); direct(); gather(false); wander(x, z, trail.heading(FIRST) - .12, metresAt(DAYBREAK)); roam.gone = 0; $('title').classList.add('gone') }); canvas.focus({preventScroll: true})
}
/** Somebody has come by a link that was sent to them: they see that sign first, as a guest, and pick their own name after that. */
async function visit(p) {
  if (busy) return; meet(null); trip = fresh(); pace(); const s = plan.find(q => q.person === p).s - 9
  if (!await hop(`${p.call}’s sign`, `${km(s)}, ${oclock(s)}`, ...trail.at(s), () => { seat(); animals(); dressed(); direct(); gather(s > FAR); put(s); run.visit = true; $('title').classList.add('gone') })) return
  openSign(boards.find(g => g.person === p)); run.resume = false; $('book').querySelector('.close').textContent = 'Close'; canvas.focus({preventScroll: true})
}
function callers() { const p = asked(club.people), b = $('theirs'); b.hidden = !p; if (p) { b.textContent = `See ${p.call}’s sign`; b.onclick = () => visit(p) } }
addEventListener('hashchange', callers); addEventListener('storage', () => { if (run.mode === 'title' && me) choose(me) }) // another tab has gone on with it
on('start', () => begin(me, me && saved(me.name))); on('over', () => begin(me)); on('guest', () => choose(null, true)); on('roam', setOut); hands()

// ---------------------------------------------------------------- start up
/** Says on the dark how far along the ground is on the way to another place. Until the lake is ready the bar there is the same as under the title: src/progress.js. */
const told = (f, text) => { const F = $('fade'); F.querySelector('i i').style.transform = `scaleX(${clamp(f)})`; F.querySelector('small').textContent = text }
const dpr = () => Math.min(devicePixelRatio || 1, touch ? 2 : 1.75); let last = 0
function fit() { if (!$('log').hidden) places(); if (year.on) { year.fit(); year.dots() } if (!world) return; world.resize(win.w, win.h, dpr(), win.under); zoom(run.zoom ?? 0) }
addEventListener('resize', fit)
const pacer = new Pacer(e => world.ease(e)), meter = new Meter({pacer, get world() { return world }, busy: () => busy || !ready, hop, back: () => { fold(); if (run.free) goTo(cam.p.x, cam.p.z); else travel(run.s) }, hold: on => { loading = on } })
/** On a phone the map and the settings hide the lake altogether, and then nobody has to paint it. */
const unseen = () => win.w <= Math.max($('log').offsetWidth, $('set').offsetWidth, $('year').offsetWidth)
/** Behind the clock an iPhone paints the page's background and nothing else. So that is given the colour along the top of the picture, a little at a time, and the picture's own top edge runs out into it. Under anything dark that reaches the top it is dark too. */
const NIGHT = [17, 20, 15], edge = {at: 0, ask: 0, now: NIGHT, to: NIGHT}, shades = () => run.mode === 'title' || !$('fade').classList.contains('off') || ['print', 'camera', 'set', 'log', 'year'].some(id => !$(id).hidden)
function brow(t) {
  const dark = shades(), c = dark ? NIGHT : unseen() || !world.steady.asked && t < edge.ask ? null : world.steady.brow(); if (c) { edge.to = c; edge.ask = t + 250 } // four times a second is plenty
  const past = t - edge.at; if (past < 150) return; edge.at = t; const k = 1 - Math.exp(-past / (dark ? 200 : 700)), was = edge.now.map(Math.round).join(); edge.now = edge.now.map((v, i) => lerp(v, edge.to[i], k)); const now = edge.now.map(Math.round).join(); if (now !== was) document.documentElement.style.backgroundColor = document.body.style.backgroundColor = $('brow').style.color = `rgb(${now})`
}
function frame(t) {
  requestAnimationFrame(frame); if (loading || document.hidden || window.paused) { last = t; pacer.rest(); return } if (!pacer.due(t - last)) return; const ms = t - last || 16.7, t0 = meter.live && performance.now(); last = t; pacer.watch(ms)
  const dt = pacer.even(ms); update(dt); if (unseen()) world.steady.fresh = true; else world.render(dt); if (glass) brow(t); if (meter.live) meter.frame(ms, performance.now() - t0)
}
function broken(e) { console.error(e); $('fade').classList.add('off'); $('title').hidden = $('hud').hidden = true; $('fail').hidden = false; $('fail').textContent = 'This phone or browser couldn’t start the 3D view. Try the latest Chrome or Safari.' }
names(); callers()
/** The whole lake goes up while you pick a name. */
const opening = (async () => {
  const quality = (navigator.deviceMemory ?? 8) < 4 ? .6 : 1; loaded.step('ready'); fetchOpening(loaded.ground); pictures(quality > .6 ? 1024 : 512)
  await Promise.all(['500 20px "National Park"', '700 20px "National Park"', '400 20px "Reenie Beanie"', ...['Parkly C', 'Parkly', 'Parkly W', 'Parkly XW', 'Flyrail C', 'Flyrail', 'Flyrail W'].map(f => `20px "${f}"`)].map(f => document.fonts.load(f)).concat(pacer.probe())); if (store.get('lap-fast') === '1') fast(true)
  world = await createScene(canvas, {lap: text, get, at: START, quality, progress: (name, share) => name ? loaded.step(name) : loaded.share(share)}); deal(me); seat(); body = new Body(solids, bunch().branches); splash = new Splash(world.scene); pools = new Pools(world.scene); rush = new Rush(world.scene)
  drawBook(part('hide')); sound.told = k => field.hears(k); dressed(); gather(false); run.head = trail.heading(START); fit()
  update(.016); await world.warm(); loaded.step('last'); await pause(0); world.settle(); if (!world.steady.check()) world.settle(); ready = true; loaded.done(); $('load').classList.add('off'); if (!busy) loading = false
  window.lap = {used, solids, hunt, wrist, get pools() { return pools }, portrait: (g, w, h, o) => portrait(world, g.board, w, h, o), slug, spaceman, above, run, body, who, script, nearSign, finale: lastWords, detour, arrived, atSign, world, sound, update, begin, club, travel, radio, pacer, meter, openSign, turnOff, arrive, photo, shutter, spot, page, skip, stops, seats, lastScene, places, hop, goTo, explore, rejoin, roam, swim, ride, throttle, setOut, detours, START, END, PACES, goal, clock: oclock, tick: dt => { update(dt); world.render(dt) }, get courses() { return courses }, get boards() { return boards }, get plan() { return plan }, get trip() { return trip }, get at() { return stopAt(run.s) }, get busy() { return busy }, get me() { return me }, get mate() { return mate }}
  $('fade').classList.add('off'); requestAnimationFrame(frame); setTimeout(() => $('still').classList.add('off'), 120); setTimeout(() => $('still').remove(), 1600)
})()
opening.catch(broken)
