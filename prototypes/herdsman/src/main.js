// The Wednesday Lap, first stretch: controls, prompts, signs, the narrator, the logbook and the camera.
import * as THREE from 'three'
import css from './style.css'
import np500 from '@fontsource/national-park/files/national-park-latin-500-normal.woff2'
import np700 from '@fontsource/national-park/files/national-park-latin-700-normal.woff2'
import hand from '@fontsource/reenie-beanie/files/reenie-beanie-latin-400-normal.woff2'
import {createScene} from './scene.js'
import {BRIDGE_S, END, START, canopy, clamp, data, floor, height, hide, lerp, onDeck, random, smooth, trail, wet} from './world.js'
import {Sound} from './sound.js'
import {CALLS, afterBook, atSign, book, callOf, club, day, inHide, inPerson, leftBook, list, month, results, script, spotted, who} from './story.js'

const face = (f, w, d) => `@font-face{font-family:"${f}";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${d}) format("woff2")}`
document.head.append(Object.assign(document.createElement('style'), {textContent: face('National Park', 500, np500) + face('National Park', 700, np700) + face('Reenie Beanie', 400, hand) + css}))
const $ = id => document.getElementById(id), el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e }
const store = {get(k) { try { return localStorage.getItem(k) } catch { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch { /* private window */ } }}
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches
const turn = (a, b) => { let d = (b - a) % 6.28319; if (d > 3.14159) d -= 6.28319; if (d < -3.14159) d += 6.28319; return d }

for (const p of club.people) p.call = callOf(p.name)
const PACES = [['Easy', '6:00'], ['Steady', '5:00'], ['Quick', '3:45']], speedOf = i => { const [m, s] = PACES[i][1].split(':').map(Number); return 1000 / (m * 60 + s) }
const sound = new Sound(), canvas = $('view')
let world, me = null, mate, lines = [], ready = false
const run = {mode: 'title', s: START, v: 0, go: false, held: false, pace: 1, route: 'trail', h: 0, dir: 1, phase: 0, foot: 0, head: 0, look: 0, tilt: 0, touched: -9, blend: null, time: 0, moving: 0, clock: 0, seen: new Set(), read: new Set(), visited: false, book: false}
const junction = (() => { let best = 1e9, s = 0; const [x, z] = hide.at(0); for (let i = START; i < END; i++) { const p = trail.at(i), d = Math.hypot(p[0] - x, p[1] - z); if (d < best) { best = d; s = i } } return s })()

// ---------------------------------------------------------------- the narrator, on the radio or running with you
const radio = {queue: [], until: 0, open: false, asked: null, said: []}
function say(texts, {now = false} = {}) { if (now) { radio.queue.length = 0; radio.until = 0 } radio.queue.push(...[].concat(texts).map(t => typeof t === 'string' ? {text: t} : t)) }
const crackle = on => { if (!inPerson) sound.radio(on) }
function speak(dt) {
  if (radio.asked) return
  radio.until -= dt; if (radio.until > 0) return
  const n = radio.queue.shift()
  if (!n) { if (radio.open) { radio.open = false; crackle(false); $('pop').hidden = true } return }
  if (!radio.open) crackle(true)
  radio.open = true; $('pop').hidden = false; $('line').textContent = n.text; $('replies').textContent = ''; radio.said.push([n.text, false]); radio.until = 1.7 + n.text.length / 15
  if (n.replies) { radio.asked = n; radio.left = 26; for (const r of n.replies) { const b = el('button', r.text); b.addEventListener('click', () => answer(r)); $('replies').append(b) } }
}
function answer(r) { radio.asked = null; $('replies').textContent = ''; radio.until = 0; if (r) { radio.said.push([r.text, true]); radio.queue.unshift(...r.say.map(t => ({text: t}))); crackle(true) } }

// ---------------------------------------------------------------- the logbook page for one runner
const tallies = n => { const d = el('div', null, 'tally'), NS = 'http://www.w3.org/2000/svg'; for (let left = n, k = 0; left > 0; left -= 5, k++) { const g = document.createElementNS(NS, 'svg'), c = Math.min(5, left), R = random(k * 7 + n); g.setAttribute('viewBox', '0 0 38 34'); g.setAttribute('aria-hidden', 'true'); let p = ''; for (let i = 0; i < Math.min(4, c); i++) p += `M${5 + i * 8 + R() * 2} ${6 + R() * 3}l${R() * 3 - 1.5} ${19 + R() * 4}`; if (c === 5) p += `M0 ${23 + R() * 4}L36 ${8 + R() * 4}`; const e = document.createElementNS(NS, 'path'); e.setAttribute('d', p); g.append(e); d.append(g) } return d }
function page(p, note) {
  const root = $('page'); root.textContent = ''; const h = el('h2', p.call); h.id = 'book-name'; root.append(h); const dl = el('dl'), row = (t, ...d) => { const dd = el('dd'); dd.append(...d); dl.append(el('dt', t), dd) }
  row('All runs this year', `${p.runs} ${p.runs === 1 ? 'run' : 'runs'}, ${p.km.toLocaleString('en-AU')} km`)
  if (p.lake) row(`Lake Wednesdays: ${p.lake} of ${club.wednesdays}`, tallies(p.lake))
  dl.append(el('dd', note.join(' '), 'note'))
  const dated = rows => rows.flatMap(([t, d], i) => [...i ? [el('br')] : [], t + ' ', el('small', day(d).replace(' ', '\u00a0'))])
  if (results(p).length) row('PBs and races', ...dated(results(p)))
  if (p.passed.length) row('Milestones since January 2025', ...dated(p.passed.map(([n, d]) => [`${n}th run`, d])))
  const yr = el('div', null, 'year'), top = Math.max(...p.months); p.months.forEach((n, m) => { const c = el('div', null, n === top ? 'top' : ''); c.append(el('b', n || '·'), 'JFMAMJJASOND'[m]); c.setAttribute('aria-label', `${month(m)}: ${n}`); yr.append(c) })
  const tie = p.best.length > 1; row(top === 1 && p.best.length > 2 ? 'Month by month' : `Best ${tie ? 'months' : 'month'}: ${p.best.length > 3 ? p.best.length + ' of them, ' : list(p.best.map(month)) + ', '}${top} ${top === 1 ? 'run' : 'runs'}${tie ? ' each' : ''}`, yr)
  const span = (a, b) => a === b ? day(a) : `${day(a)} to ${day(b)}`
  const streaks = []; if (p.wed > 1) streaks.push(`${p.wed} Wednesdays in a row`, el('br'), el('small', span(p.wedFrom, p.wedTo))); if (p.streak > 2) streaks.push(...streaks.length ? [el('br')] : [], `${p.streak} club runs in a row`, el('br'), el('small', span(p.from, p.to))); if (streaks.length) row(p.wed > 1 && p.streak > 2 ? 'Longest streaks' : 'Longest streak', ...streaks)
  if (p.typeRuns > 1) row('Favourite run', `${p.type.replace(/^\*+/, '')}, ${p.typeRuns} times`)
  if (p.runs > 1) row('Ran most with', p.with.filter(w => w[1] > 1).map(([n, c]) => `${callOf(n)} ${c}`).join(', ') || 'A bit of everyone')
  root.append(dl); root.append(el('p', `Counted up to ${day(club.to)}.`))
}
function logbook() { // the page left open in the hide
  const root = $('page'), {title, rows} = book(); root.textContent = ''; const h = el('h2', title); h.id = 'book-name'; root.append(h); const dl = el('dl')
  for (const [t, d] of rows) dl.append(el('dt', t), el('dd', d))
  root.append(dl)
}
function drawBook() { const c = world.hide.canvas, g = c.getContext('2d'), W = c.width, H = c.height; g.fillStyle = '#efe5cf'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(84,128,152,.45)'; g.lineWidth = 1.5; for (let y = 56; y < H; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke() } const s = g.createLinearGradient(W / 2 - 50, 0, W / 2 + 50, 0); s.addColorStop(0, 'rgba(60,40,20,0)'); s.addColorStop(.5, 'rgba(60,40,20,.45)'); s.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = s; g.fillRect(0, 0, W, H); g.fillStyle = '#1d2f52'; g.font = '34px "Reenie Beanie"'; const rows = [day(club.first.date) + '   ' + club.first.count, ...book().open, ...club.day.names.map(callOf)]; rows.forEach((t, i) => g.fillText(t, i < 11 ? 34 : W / 2 + 40, 50 + (i % 11) * 34)); g.fillText(day(club.big.date) + '   ' + club.big.count, W / 2 + 40, 50 + 6 * 34); g.fillText('30 December', W / 2 + 40, 50 + 9 * 34); world.hide.book.material.refresh() }

// ---------------------------------------------------------------- moving about
const cam = {p: new THREE.Vector3(), yaw: 0, pitch: 0}
const blendFrom = T => { run.blend = {p: world.camera.position.clone(), yaw: cam.yaw, pitch: cam.pitch, t: 0, T: calm ? .01 : T} }
function go(on) { run.go = on; $('run').setAttribute('aria-pressed', on); $('run').firstChild.textContent = on ? 'Stop' : 'Run'; if (on) $('hint').textContent = run.hinted ? '' : touch ? 'Drag anywhere to look around.' : 'Drag to look around. Space stops and starts.', setTimeout(() => { run.hinted = true; $('hint').textContent = '' }, 6000) }
const jump = s => { $('fade').classList.remove('off'); setTimeout(() => { leave(); run.route = 'trail'; run.mode = 'run'; run.s = s; run.v = 0; run.head = trail.heading(s + 3); run.look = run.tilt = 0; run.blend = null; world.bunch.place(s, cam.p); go(false); for (const l of lines) if (l.at + START < s - 1) l.done = true; radio.queue.length = 0; prompts(); setTimeout(() => $('fade').classList.add('off'), 160) }, calm ? 10 : 460) }
function leave() { $('book').hidden = true; $('log').hidden = true; $('end').hidden = true; run.sign = null; run.ending = 0 }
function openSign(sign) { blendFrom(1.1); run.mode = 'sign'; run.sign = sign; go(false); const mine = sign.person === me, note = atSign(sign.person, mine, me); page(sign.person, note); $('book').hidden = false; $('book').scrollTop = 0; sound.page(); if (!run.read.has(sign)) { run.read.add(sign); radio.said.push(...note.map(t => [t, false])); crackle(true) } prompts() }
function closeBook() { if (run.mode === 'sign') { blendFrom(.9); run.mode = 'run'; run.sign = null } $('book').hidden = true; sound.page(); if (run.mode === 'hide' && !run.book) { run.book = true; say(afterBook(me), {now: true}) } prompts(); canvas.focus({preventScroll: true}) }
function toHide() { run.route = 'hide'; run.h = 0; run.dir = 1; run.mode = 'run'; blendFrom(.8); run.look = 0; go(true); prompts() }
function arrive() { run.mode = 'hide'; blendFrom(1.5); go(false); run.v = 0; run.look = 0; run.tilt = 0; if (!run.visited) { run.visited = true; say(inHide(me), {now: true}) } prompts() }
function backToTrail() { if (!run.book) { run.book = true; say(leftBook(me), {now: true}) } run.mode = 'run'; run.route = 'hide'; run.dir = -1; run.h = hide.length - 1; blendFrom(1.2); run.look = 0; go(true); prompts() }
function finish() { run.mode = 'end'; go(false); run.ended = true; const t = run.moving, m = Math.floor(t / 60), s = Math.round(t % 60), n = run.seen.size; $('end-text').textContent = `You ran for ${m ? m + ' min ' : ''}${s} s and spotted ${n} of ${world.creatures.targets.length} animals${n < 3 ? '. ' + hintAnimal() : '. That’s all of them.'}`; $('end-hide').hidden = run.visited; run.ending = 16; prompts() }
const hintAnimal = () => !run.seen.has('wagtail') ? 'Try the rail on the bridge.' : !run.seen.has('turtle') ? 'Try the creek under the bridge.' : 'Try the lake, from the bird hide.'

const saver = window.claude?.use?.('downloads') // asked for early, so the button answers quickly
let shown = ''
function prompts() {
  const p = []
  if (run.mode === 'run' && run.route === 'trail') {
    for (const g of world.signs) if (run.s > g.s - 13 && run.s < g.s + 5) p.push([g.person === me ? 'Read your sign' : `Read ${g.person.call}’s sign`, () => openSign(g)])
    if (run.s > junction - 20 && run.s < junction + 5) p.push(['Turn left to the bird hide', toHide])
  }
  if (run.mode === 'hide') { if ($('book').hidden) p.push(['Read the logbook', () => { logbook(); $('book').hidden = false; $('book').scrollTop = 0; sound.page(); prompts() }]); p.push(['Back to the trail', () => { if (!$('book').hidden) closeBook(); backToTrail() }]) }
  $('low').hidden = !$('end').hidden; $('prompts').hidden = !$('book').hidden && run.mode === 'sign'; $('drive').hidden = run.mode !== 'run';
  const key = p.map(q => q[0]).join('|') + $('book').hidden; if (key === shown) return; shown = key
  $('prompts').textContent = ''; for (const [t, f] of p) { const b = el('button', t); b.addEventListener('click', f); $('prompts').append(b) }
  run.prompt = p[0]?.[1]
}
function places() {
  const r = $('places'); r.textContent = ''; const spots = [['Start of the stretch', START], ...world.signs.map(g => [g.person === me ? 'Your sign' : `${g.person.call}’s sign`, g.s - 8]), ['Timber bridge', BRIDGE_S - 22], ['Turn-off to the bird hide', junction - 14]].sort((a, b) => a[1] - b[1])
  for (const [t, s] of spots) { const b = el('button', t); b.addEventListener('click', () => jump(s)); r.append(b) }
  const q = el('button', 'Change runner'); q.addEventListener('click', () => { leave(); go(false); run.mode = 'title'; $('hud').hidden = true; $('title').classList.remove('gone') }); r.append(q)
  const s = $('said'); s.textContent = ''; if (!radio.said.length) s.append(el('p', 'Nothing yet. Start running and ' + who(me) + ' will ' + (inPerson ? 'come with you.' : 'find you.'), 'none')); for (const [t, mine] of radio.said) s.append(el('p', mine ? 'You: ' + t : t, mine ? 'me' : ''))
}

// ---------------------------------------------------------------- each frame
function update(dt) {
  run.time += dt; const {camera} = world
  world.U.time.value = run.time
  if (run.mode === 'title') { const t = run.time * .05; cam.p.set(...eye(START + 12 + Math.sin(t) * 2.5, 0)); cam.yaw = trail.heading(START + 18) + Math.sin(t * 1.3) * .10; cam.pitch = .05 }
  else {
    const want = run.mode === 'run' && (run.go || run.held) ? (run.route === 'hide' ? 2.5 : speedOf(run.pace)) : 0; run.v = lerp(run.v, want, 1 - Math.exp(-dt * (want ? 2.2 : 4.5))); if (run.v < .02) run.v = 0
    if (run.mode === 'run') {
      const d = run.v * dt; if (run.v > .3) run.moving += dt
      if (run.route === 'trail') { run.s += d; if (run.s >= END) { run.s = END; if (!run.ended) finish(); else go(false) } } else { run.h += d * run.dir; if (run.dir > 0 && run.h > hide.length - 2.2) arrive(); else if (run.dir < 0 && run.h <= 0) { run.route = 'trail'; run.s = junction + .5; blendFrom(.7); prompts() } }
      const target = run.route === 'trail' ? trail.heading(run.s + 3.5) : hide.heading(clamp(run.h + 2 * run.dir, 0, hide.length)) + (run.dir < 0 ? Math.PI : 0); run.head += turn(run.head, target) * (1 - Math.exp(-dt * 3.2))
      if (run.v > 1 && run.time - run.touched > 1.8 && !run.drag) { const k = Math.exp(-dt * 1.3); run.look *= k; run.tilt = lerp(-.035, run.tilt, k) }
    }
    const cadence = run.v < 1 ? run.v * 1.9 : 2.35 + run.v * .13, before = run.phase; run.phase += dt * cadence; const m = calm ? 0 : smooth(.2, 2.4, run.v), f = run.phase % 1
    if (run.v > .5 && Math.floor(run.phase) !== Math.floor(before)) { run.foot ^= 1; sound.step(onDeck(cam.p.x, cam.p.z) || run.route === 'hide' && run.h > hide.length - 3 ? 'deck' : 'sand', run.foot, run.v) }
    if (run.mode === 'sign') { const v = run.sign.view(camera.aspect, camera.fov, beside()), d = v.look.clone().sub(v.p); cam.p.copy(v.p); cam.yaw = Math.atan2(d.x, -d.z) + run.look * .4; cam.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)) + run.tilt * .4 }
    else if (run.mode === 'hide') { cam.p.copy(world.hide.eye); cam.yaw = world.hide.dir + run.look; cam.pitch = run.tilt - .05 }
    else {
      const [x, y, z] = run.route === 'trail' ? eye(run.s, Math.sin(run.phase * Math.PI) * .022 * m) : (() => { const [a, b] = hide.at(run.h); return [a, floor(a, b) + 1.64 + smooth(hide.length - 4, hide.length - 1, run.h) * Math.max(0, world.hide.floor - height(a, b)), b] })()
      cam.p.set(x, y + m * (Math.sin(f * Math.PI) * .062 - .035), z); cam.yaw = run.head + run.look; cam.pitch = run.tilt; camera.userData.roll = m * Math.sin(run.phase * Math.PI) * .0035
    }
  }
  let p = cam.p, yaw = cam.yaw, pitch = cam.pitch
  if (run.blend) { const b = run.blend; b.t += dt / b.T; if (b.t >= 1) run.blend = null; else { const k = b.t * b.t * (3 - 2 * b.t); p = b.p.clone().lerp(cam.p, k); yaw = b.yaw + turn(b.yaw, cam.yaw) * k; pitch = lerp(b.pitch, cam.pitch, k); cam.yaw = yaw; cam.pitch = pitch } }
  camera.position.copy(p); world.aim(yaw, pitch, run.mode === 'run' ? camera.userData.roll ?? 0 : 0)
  world.creatures.update(run.time, dt, p); if (run.mode !== 'title') world.bunch.update(dt, run.route === 'trail' ? run.s : junction, run.route === 'trail' ? run.v : 0, END + 24, p); else world.bunch.place(START + 14, p)
  if (run.mode !== 'title') {
    if (run.route === 'trail' && run.mode !== 'sign') for (const l of lines) if (!l.done && run.s - START >= l.at) { l.done = true; say(l.ask ? {text: l.ask, replies: l.replies} : l.say) }
    if (radio.asked && run.v > .5 && (radio.left -= dt) < 0) answer(null)
    $('pop').classList.toggle('wait', !$('book').hidden); if (!run.shooting && $('book').hidden) speak(dt)
    if (run.ending && ((run.ending -= dt) <= 0 || !radio.open && !radio.queue.length)) { run.ending = 0; $('end').hidden = false; radio.queue.length = 0; radio.until = 0; prompts() }
    ring(p)
    if ((run.tick = (run.tick ?? 0) - dt) < 0) { run.tick = .15; prompts(); const lap = 6500 + run.s - BRIDGE_S, t = data.clock + (run.s - BRIDGE_S) / 1000 * 5.2, h = Math.floor(t / 60), q = Math.floor(t % 60); $('km').textContent = (lap / 1000).toFixed(2) + ' km'; $('time').textContent = `${h}:${String(q).padStart(2, '0')} am` }
  }
  const w = Math.min(...[0, 8, 16].map(d => wet(p.x + Math.sin(yaw) * d, p.z - Math.cos(yaw) * d)), wet(p.x, p.z)); sound.update(dt, {water: smooth(9, 0, w), frogs: smooth(26, 6, Math.hypot(p.x - 5, p.z - 4)), wind: .5 + .5 * Math.sin(run.time * .23)})
}
const beside = () => { const W = innerWidth, H = innerHeight, b = W >= 820 ? 464 : H <= 500 && W > H ? Math.min(430, W * .56) : 0; return b ? {cx: (W - b) / 2 / W, cy: .5, w: (W - b) / W} : {cx: .5, cy: .235, w: 1} }
// You take the easy line past the branches too, and duck where the others would.
const eye = (s, sway) => { const h = trail.heading(s), [x, z] = trail.at(s), way = world.bunch.mine, u = sway + way.side(s); return [x + Math.cos(h) * u, floor(x, z) + 1.64 - way.drop(s), z + Math.sin(h) * u] }

const v3 = new THREE.Vector3()
function ring(p) { // a circle appears round an animal you have not spotted yet
  let hit = null
  if (run.mode === 'run' || run.mode === 'hide' || run.mode === 'photo') for (const t of world.creatures.targets) {
    if (run.seen.has(t.id) || !t.live()) continue; const a = t.at(); if (p.distanceTo(a) > t.range) continue
    v3.copy(a); v3.y += t.id === 'swans' ? .5 : .06; v3.project(world.camera); if (v3.z > 1 || Math.abs(v3.x) > .86 || Math.abs(v3.y) > .74) continue; hit = t; break
  }
  const r = $('ring'); if (!hit || !$('book').hidden || !$('log').hidden || run.mode === 'photo') { r.hidden = true; run.target = null; return }
  r.hidden = false; r.style.transform = `translate(${((v3.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v3.y) / 2 * innerHeight).toFixed(1)}px)`; if (run.target !== hit) { run.target = hit; r.lastChild.textContent = 'What’s that?'; r.setAttribute('aria-label', 'Something is moving. Tap to spot it.') }
}
function spot() { const t = run.target; if (!t) return; run.seen.add(t.id); run.target = null; $('ring').hidden = true; sound.page(); say(spotted[t.id], {now: !radio.asked}); $('hint').textContent = `${t.name}, spotted. ${run.seen.size} of ${world.creatures.targets.length}.`; setTimeout(() => { $('hint').textContent = '' }, 4500) }

// ---------------------------------------------------------------- photographs
function photo(on) { if (on) { run.before = run.mode; run.mode === 'run' && go(false); $('log').hidden = true; $('book').hidden = true; if (run.mode === 'sign') { run.mode = 'run'; run.sign = null; run.before = 'run' } } $('hud').hidden = on; $('camera').hidden = !on; run.shooting = on; if (!on) { $('zoom').querySelector('input').value = 0; zoom(0); prompts() } }
const baseFov = () => { const a = innerWidth / innerHeight; return a > 1 ? 56 : a > .75 ? 62 : 68 }
function zoom(k) { run.zoom = k; world.camera.fov = lerp(baseFov(), 16, Math.pow(k, .8)); world.camera.updateProjectionMatrix(); world.render.fresh = true }
let shot = null
async function shutter() {
  sound.click(); const {renderer, camera} = world, W = innerWidth, H = innerHeight, old = renderer.getPixelRatio(), k = Math.min(2.5, 1800 / Math.max(W, H)); world.resize(W, H, k); camera.fov = lerp(baseFov(), 16, Math.pow(run.zoom ?? 0, .8)); world.settle(24)
  const c = document.createElement('canvas'), w = canvas.width, h = canvas.height, b = Math.round(Math.min(w, h) * .035), foot = Math.round(b * 3.1); c.width = w + b * 2; c.height = h + b + foot; const g = c.getContext('2d'); g.fillStyle = '#f6f0e2'; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, b, b); g.fillStyle = '#1d2f52'; g.font = `${Math.round(b * 1.75)}px "Reenie Beanie"`; g.textBaseline = 'middle'; g.fillText(`${me ? me.call + ', ' : ''}Herdsman Lake, 14 October 2026`, b * 1.2, h + b + foot / 2, w * .96)
  world.resize(W, H, old); zoom(run.zoom ?? 0); const url = c.toDataURL('image/jpeg', .92); shot = url; $('print').querySelector('img').src = url; $('print').querySelector('img').alt = 'Your photo of Herdsman Lake'; $('p-note').textContent = ''; $('print').hidden = false
}
async function save() {
  const blob = new Blob([Uint8Array.from(atob(shot.split(',')[1]), c => c.charCodeAt(0))], {type: 'image/jpeg'}), name = 'herdsman-lake.jpg' // fetch() of a data URL is blocked where the page is served
  try { const d = window.claude?.use ? await Promise.race([saver, new Promise(r => setTimeout(() => r(null), 2500))]) : null; if (d) { await d.save({filename: name, data: blob}); $('p-note').textContent = 'Saved.'; return } if (!window.claude) { const a = el('a'); a.href = shot; a.download = name; a.click(); return } } catch { /* declined or not allowed here */ }
  $('p-note').textContent = touch ? 'Press and hold the photo to save it.' : 'Right-click the photo to save it.'
}

// ---------------------------------------------------------------- hands and keys
let grab = null
canvas.addEventListener('pointerdown', e => { grab = {id: e.pointerId, x: e.clientX, y: e.clientY}; run.drag = true; try { canvas.setPointerCapture(e.pointerId) } catch { /* already released */ } })
canvas.addEventListener('pointermove', e => { if (!grab || e.pointerId !== grab.id) return; const k = world.camera.fov / 62 * (touch ? .0062 : .0042); run.look -= (e.clientX - grab.x) * k; run.tilt = clamp(run.tilt + (e.clientY - grab.y) * k, -1.15, 1.25); grab.x = e.clientX; grab.y = e.clientY; run.touched = run.time })
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, () => { grab = null; run.drag = false; run.touched = run.time })
$('run').addEventListener('click', () => { if (run.mode === 'run') go(!run.go) })
$('pace').addEventListener('click', () => { run.pace = (run.pace + 1) % 3; pace() })
const pace = () => { $('pace').firstChild.textContent = PACES[run.pace][0]; $('pace').lastChild.textContent = PACES[run.pace][1] + ' /km' }
$('b-sound').addEventListener('click', () => { const on = $('b-sound').getAttribute('aria-pressed') !== 'true'; $('b-sound').setAttribute('aria-pressed', on); sound.mute(!on) })
$('b-log').addEventListener('click', () => { go(false); places(); $('log').hidden = !$('log').hidden }); $('b-photo').addEventListener('click', () => photo(true)); $('ring').addEventListener('click', spot)
$('book').querySelector('.close').addEventListener('click', closeBook); $('log').querySelector('.close').addEventListener('click', () => { $('log').hidden = true })
$('c-close').addEventListener('click', () => photo(false)); $('shutter').addEventListener('click', shutter); $('zoom').querySelector('input').addEventListener('input', e => zoom(+e.target.value)); $('p-close').addEventListener('click', () => { $('print').hidden = true }); $('p-save').addEventListener('click', save)
$('again').addEventListener('click', () => { begin(me) }); $('end-hide').addEventListener('click', () => { $('end').hidden = true; jump(junction - 10) }); $('end-look').addEventListener('click', () => { $('end').hidden = true; run.mode = 'run'; prompts() })
const RUN = new Set(['KeyW', 'ArrowUp'])
addEventListener('keydown', e => {
  if (!ready || e.metaKey || e.ctrlKey || e.altKey || run.mode === 'title') return
  if (e.code === 'Escape') { if (!$('print').hidden) $('print').hidden = true; else if (run.shooting) photo(false); else if (!$('book').hidden) closeBook(); else $('log').hidden = true; return }
  if (run.shooting) return
  const typing = e.target instanceof HTMLButtonElement
  if (RUN.has(e.code)) { run.held = true; e.preventDefault() } else if (e.code === 'Space' && !typing) { if (!e.repeat && run.mode === 'run') go(!run.go); e.preventDefault() } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { run.look -= .09; run.touched = run.time } else if (e.code === 'ArrowRight' || e.code === 'KeyD') { run.look += .09; run.touched = run.time } else if (/^Digit[123]$/.test(e.code)) { run.pace = +e.code[5] - 1; pace() } else if ((e.code === 'KeyE' || e.code === 'Enter' && !typing) && run.prompt) run.prompt()
})
addEventListener('keyup', e => { if (RUN.has(e.code)) run.held = false }); addEventListener('blur', () => { run.held = false })

// ---------------------------------------------------------------- choosing a name
function choose(p) { me = p; for (const b of $('names').children) { const on = b.dataset.name === p?.name; b.setAttribute('aria-checked', on); b.tabIndex = on || !p && b === $('names').firstChild ? 0 : -1 } $('start').disabled = !ready || !p; $('start').textContent = !ready ? 'Getting the trail ready' : p ? `Run as ${p.call}` : 'Pick a name' }
function names() { for (const p of club.people) { const b = el('button', p.call); b.dataset.name = p.name; b.setAttribute('role', 'radio'); b.addEventListener('click', () => choose(p)); $('names').append(b) } $('names').addEventListener('keydown', e => { const k = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key]; if (!k) return; e.preventDefault(); const a = [...$('names').children], i = (a.indexOf(document.activeElement) + k + a.length) % a.length; a[i].focus(); a[i].click() }); choose(club.people.find(p => p.name === store.get('lap-runner')) ?? null) }
async function begin(p) {
  sound.start(); me = p; $('teller').textContent = who(p); if (p) store.set('lap-runner', p.name)
  const friend = p?.with.map(w => club.people.find(q => q.name === w[0])).find(q => q && q !== p) ?? club.people.find(q => q.name === 'Aaron'); mate = friend
  world.signs[0].set(mate); world.signs[1].set(p ?? club.people.find(q => q !== mate && q.runs > 90) ?? club.people[0]); lines = script(p, mate).map(l => ({...l})); radio.queue.length = 0; radio.said.length = 0; radio.asked = null; radio.until = 1.2
  run.ended = false; run.moving = 0; run.seen.clear(); run.read.clear(); run.visited = run.book = false
  leave(); run.route = 'trail'; run.mode = 'run'; run.s = START; run.v = 0; run.head = trail.heading(START + 3.5); run.look = 0; run.tilt = -.03; blendFrom(1.4); world.bunch.place(START, cam.p); $('title').classList.add('gone'); $('hud').hidden = false; pace(); go(false); shown = ''; prompts(); $('hint').textContent = 'Press Run when you’re ready.'; canvas.focus({preventScroll: true})
}
$('start').addEventListener('click', () => begin(me)); $('guest').addEventListener('click', () => { choose(null); begin(null) })

// ---------------------------------------------------------------- start up
const dpr = () => Math.min(devicePixelRatio || 1, touch ? 2 : 1.75); let last = 0
function fit() { if (!world) return; world.resize(innerWidth, innerHeight, dpr() * pacer.scale); zoom(run.zoom ?? 0) }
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
  requestAnimationFrame(frame); if (document.hidden || window.paused) { last = t; return } const ms = t - last || 16.7; last = t; watch(ms)
  const dt = even(ms); update(dt); world.render(dt)
}
names()
try {
  await Promise.all(['500 20px "National Park"', '700 20px "National Park"', '400 20px "Reenie Beanie"'].map(f => document.fonts.load(f)).concat(probe()))
  world = await createScene(canvas, {quality: (navigator.deviceMemory ?? 8) < 4 ? .6 : 1})
  drawBook(); choose(me); ready = true; $('guest').disabled = false; choose(me); fit(); run.head = trail.heading(START); update(.016); world.warm(); world.settle(); if (!world.steady.check()) world.settle(); window.lap = {run, world, update, begin, club, jump, radio, pacer, junction, openSign, toHide, arrive, photo, shutter, spot, page}
  $('fade').classList.add('off'); requestAnimationFrame(frame)
} catch (e) { console.error(e); $('fade').classList.add('off'); $('title').hidden = true; $('fail').hidden = false; $('fail').textContent = 'This phone or browser couldn’t start the 3D view. Try the latest Chrome or Safari.' }
