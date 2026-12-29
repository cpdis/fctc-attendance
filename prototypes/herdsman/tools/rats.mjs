// A thousand laps by the worst players there are, in the real page: it does nothing, it mashes, it skips, it taps blindly, it puts the phone down in the middle of a line. The
// page keeps its own rules; this knows what must be so about the lap (tests/INVARIANTS.md) and counts what each way of playing is worth and how dull it is.
//   node tools/rats.mjs [--laps=1000] [--from=0] [--kind=blind,still] [--pages=3] [--json=FILE] [--keep=FOLDER]     needs a build, and Playwright
//   node tools/rats.mjs --one=12:blind:3 [--say] [--ground]    one lap again: seed, kind and the number of the person (-1 is a guest); --say tells what happened when, --ground has
//                                                       the trees there as well, which takes a minute: they hide some of the birds
// Nothing is drawn and no time passes by itself: the clock, the timers and the dice of the page are ours, so the same lap is the same lap again. The ground is there for the whole
// way round from the start, without its pictures. A failure is kept as a replay, with every press and when it came; tests/rats.test.mjs does them all again.
import {createRequire} from 'node:module'
import {existsSync, mkdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {serve} from './serve.mjs'

/** Runs before the page: no strokes, and a clock that we turn. */
function early() {
  window.paused = true; const P = WebGL2RenderingContext.prototype; for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'generateMipmap', 'copyTexSubImage2D', 'texSubImage2D', 'blitFramebuffer']) P[f] = () => {}
  window.still = () => { for (const f of ['drawImage', 'fillRect']) CanvasRenderingContext2D.prototype[f] = () => {} } // once everything is painted: the sleeve is lit anew all the time
  const set = setTimeout.bind(window), clear = clearTimeout.bind(window), now = performance.now.bind(performance)
  const V = window.V = {on: false, t: 0, n: 1e9, list: new Map(), now, set, run(ms) { const to = V.t + ms; for (;;) { let k = null, at = to; for (const [id, q] of V.list) if (q.at <= at && (k === null || q.at < at)) { k = id; at = q.at } if (k === null) break; const q = V.list.get(k); V.list.delete(k); V.t = Math.max(V.t, q.at); q.f() } V.t = to }}
  window.setTimeout = (f, ms = 0, ...a) => { if (!V.on) return set(f, ms, ...a); const id = ++V.n; V.list.set(id, {at: V.t + Math.max(0, ms), f: () => f(...a)}); return id }
  window.clearTimeout = id => { if (!V.list.delete(id)) clear(id) }; performance.now = () => V.on ? V.t : now()
}

/** Runs in the page once it is up: the hands, the eyes that watch, and everybody who plays. */
async function inside() {
  const {world, run, radio, club} = lap, {W, stage} = world, $ = id => document.getElementById(id), canvas = $('view'), {creatures, bunch} = stage, LISTS = ['seen', 'passed', 'read', 'said', 'been']
  for (let s = 0; s < W.trail.length; s += 90) { const [x, z] = W.trail.at(s); await W.ground.need(x - 200, z - 200, x + 200, z + 200) }
  still(); document.head.append(Object.assign(document.createElement('style'), {textContent: '#title.gone{display:none!important}*{transition:none!important;animation:none!important}'})); world.settle = () => {}; world.resize = () => {}; world.bring = async (x, z) => { creatures.bring(x, z); bunch.bring(x, z) }; for (let o = lap.sound; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) for (const k of Object.getOwnPropertyNames(o)) if (k !== 'constructor' && typeof Object.getOwnPropertyDescriptor(o, k).value === 'function') lap.sound[k] = () => {}
  for (const r of bunch.list) { r.rig.pose = r.rig.write = r.rig.clap = () => {} } for (const k of ['innerWidth', 'innerHeight']) Object.defineProperty(window, k, {value: window[k]}) // asked for in every step, and each time the page would be laid out for it
  { const pop = $('pop'), rect = pop.getBoundingClientRect.bind(pop); let key, r; const box = () => { const k = $('line').textContent + pop.hidden + $('replies').childElementCount + $('prompts').textContent + $('hud').classList.contains('up') + $('hint').textContent; if (k !== key) { key = k; r = rect() } return r }; pop.getBoundingClientRect = box; Object.defineProperty(pop, 'offsetWidth', {get: () => box().width}) } // where the words are only changes with the words
  const touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, X = innerWidth, Y = innerHeight, ch = new MessageChannel(), nap = () => new Promise(r => { ch.port1.onmessage = r; ch.port2.postMessage(0) })
  const dice = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const can = e => !!e && !e.disabled && !e.closest('[hidden]') && e.checkVisibility({visibilityProperty: true}) && !e.closest('#title.gone'), prompt = t => [...$('prompts').children].find(b => t.test(b.textContent) && can(b)), name = e => { if (e.id) return e.id; const box = e.closest('[id]'); return `#${box?.id} ${[...box?.querySelectorAll(e.localName) ?? []].indexOf(e)}` } // by its place, never by its words: a replay goes into git, and who runs here and what they say does not
  // Where the way turns so much within the next two seconds that you notice, and what stands along it.
  const bends = Float32Array.from({length: Math.ceil(W.trail.length) + 40}, (_, s) => { const d = W.trail.heading(s + 24) - W.trail.heading(s); return Math.abs(d - Math.round(d / 6.28319) * 6.28319) }), sights = [...(W.lap.birds ?? []).map(b => b[1]), ...lap.stops.map(t => t.from)], deck = Array.from({length: Math.ceil(W.trail.length) + 1}, (_, s) => !!W.onDeck(...W.trail.at(s)))
  let N // the notes of this lap
  const wrong = (what, how = '') => { if (!N.bad.some(b => b[0] === what)) N.bad.push([what, `${how} (at ${Math.round(run.s)} m, ${run.mode}${run.free ? ', free' : ''}, ${N.time.toFixed(1)} s, after ${N.log.slice(-4).map(a => a.slice(1).join(' ')).join(' > ') || 'nothing'})`, N.k]) }
  const tell = (...a) => { if (N.say) N.story.push(`${N.time.toFixed(1).padStart(7)} ${String(Math.round(run.s)).padStart(5)} m  ${a.join(' ')}`) }

  // ---- what is being said, and whether somebody cut it short
  const heard = () => ({open: radio.open, asked: !!radio.asked, until: radio.until, text: $('line').textContent, queue: [...radio.queue], said: radio.said.length})
  let was = null, mine = false
  /** Looks at the talk before and after something, and puts down what was lost and by whom. */
  function talk(dt = 0) {
    if (lap.busy || N.jumped) mine = true // gone somewhere because somebody asked for it
    const h = heard(), w = was; was = h; if (!w || N.over) return
    const fresh = h.open && !h.asked && h.said > w.said && radio.said.at(-1)?.[0] === h.text || h.open && h.said > w.said && !w.open, lost = w.queue.filter(q => !h.queue.includes(q) && !(h.open && h.text === q.text))
    if (w.open && !w.asked && w.until > dt + .25 && (!h.open || h.text !== w.text) && !N.moved) { N.cut[mine ? 'mine' : 'game'].push(w.text); if (!mine) wrong('a line was cut by the game', `“${w.text.slice(0, 50)}” with ${w.until.toFixed(1)} s to go, by “${h.text.slice(0, 40)}”`); tell('CUT', mine ? 'by you' : 'by the game', w.until.toFixed(1), w.text.slice(0, 60)) }
    if (w.asked && !h.asked && mine && lap.busy) N.cut.mine.push(w.text)
    for (const q of lost) { N.cut[mine ? 'mine' : 'game'].push(q.text); if (!mine) wrong('a line was lost by the game', `“${q.text.slice(0, 50)}”`); tell('LOST', mine ? 'by you' : 'by the game', q.text.slice(0, 60)) }
    if (lap.trip !== N.trip) { if (!lap.trip.said.length) { N.lines.clear(); N.cut.mine.length = 0 } N.trip = lap.trip } // started again: everything may be said once more
    if (fresh && h.text) { const n = (N.lines.get(h.text) ?? 0) + 1; N.lines.set(h.text, n); N.last = [h.text, N.time]; tell('SAYS', h.text.slice(0, 80)); const lost = N.cut.mine.indexOf(h.text); if (n > 1 && lost >= 0) N.cut.mine.splice(lost, 1); else if (n > 1 && !N.again) wrong('a line was said twice', `“${h.text.slice(0, 60)}”`) } N.moved = false
  }

  // ---- hands
  const sig = () => [trip().seen.length, trip().read.length, run.mode, run.go, run.pace, run.free, lap.ride.v.toFixed(1), $('hud').classList.contains('up'), radio.until <= 0 && radio.open, !!radio.asked, $('log').hidden, $('set').hidden, $('set').querySelectorAll('[aria-checked=true]').length, $('book').hidden, $('hour').hidden, $('end').hidden, run.shooting, lap.busy, !!run.later, run.seek?.t.id, run.hug?.on, $('watch').classList.contains('go')].join(), trip = () => lap.trip
  let finger = 0
  const act = (what, f) => { N.log.push([N.k, ...what]); N.acts++; talk(); const old = sig(), lapped = trip(), seen = lapped.seen.length, cut = N.cut.mine.length; mine = true; f(); talk(); mine = false; if (trip() === lapped && lapped.seen.length > seen && N.cut.mine.length > cut) wrong('an animal cut a line', `“${N.cut.mine.at(-1).slice(0, 60)}”`); const now = sig(); if (N.log.length < 4000 && what[0] !== 'slide') { if (old === now) N.dead++; if (trip() === lapped && lapped.seen.length > seen) { const t = world.targets.find(q => q.id === trip().seen.at(-1)); N.found.push([t.id, !!t.told && run.time - t.told < 20]); tell('SPOTS', t.id, N.found.at(-1)[1] ? '' : 'that nobody pointed out') } } tell('  does', what.join(' '), old === now ? '(nothing)' : ''); return old !== now }
  const send = (e, type, x, y, id) => e.dispatchEvent(new PointerEvent(type, {pointerId: id, pointerType: touch ? 'touch' : 'mouse', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: true}))
  const H = {
    tap(x, y) { return act(['tap', Math.round(x), Math.round(y)], () => { const e = document.elementFromPoint(x, y) ?? canvas, id = ++finger, pop = e.closest?.('#pop'); if (e === canvas) { const b = $('pop').getBoundingClientRect(); if (!$('pop').hidden && y > b.top && y < b.bottom && x > b.left && x < b.right) N.moved = true } if (pop) N.moved = true; send(e, 'pointerdown', x, y, id); V.t += 45; send(e, 'pointerup', x, y, id); const b = e.closest?.('button,input,label'); if (b && !b.disabled) b.click(); else if (e !== canvas) e.click?.() }) },
    press(e) { if (typeof e === 'string') e = $(e); if (!can(e)) return false; act(['press', name(e)], () => { if (e.id === 'ring' || e.id === 'aside') send(e, 'pointerdown', X / 2, Y / 2, ++finger); e.click() }); return true },
    key(code) { act(['key', code], () => { if (code === 'KeyN') N.moved = true; for (const e of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(e, {code, bubbles: true, cancelable: true})) }) },
    /** A finger or a mouse that goes down, moves about over the next steps and comes up again. */
    slide(x, y, to, up = false) { act(['slide', Math.round(x), Math.round(y), Math.round(to), +up], () => { if (!H.held) { H.held = {id: ++finger, x, y}; send(canvas, 'pointerdown', x, y, H.held.id) } send(canvas, 'pointermove', to, y, H.held.id); H.held.x = to; if (up) { send(canvas, 'pointerup', to, y, H.held.id); H.held = null } }) },
    /** What lies round the watch is only there while your wrist is up: first a tap on the ground, as anybody would. */
    deck(id) { if (can($(id))) return H.press(id); if (N.time - (N.woke ?? -9) > .8) { N.woke = N.time; H.tap(X / 2, Y - 6) } return false }
  }
  /** What anybody does who wants to get on: starts, answers, closes what is open, goes on. `no` names what this one leaves alone. */
  function onward(no = {}) {
    const slow = (k, s) => { N.wait[k] ??= N.time; if (N.time - N.wait[k] < s) return false; return true }, off = k => { delete N.wait[k] }
    if (lap.busy) return; if (run.mode === 'title') { if (slow('title', 4)) { off('title'); N.jumped = true; H.press('start') } return } // changed runners by mistake: the lap is still there
    if ($('hud').classList.contains('first')) { if (slow('start', 2.2)) { off('start'); H.press('watch') } return }
    if (!$('print').hidden) { H.press('p-close'); return } if (!$('camera').hidden) { if (slow('camera', 2)) { off('camera'); H.press('c-close') } return }
    if (!$('book').hidden) { if (slow('book', 3)) { off('book'); H.press($('book').querySelector('.close')) } return } if (!$('log').hidden) { if (slow('log', 2)) { off('log'); if (run.free) H.press('other'); else H.press($('log').querySelector('.close')) } return }
    if (!$('set').hidden) { if (slow('set', 2)) { off('set'); H.press($('set').querySelector('.close')) } return }
    if (run.free) { if (slow('free', no.free ?? 6)) { off('free'); H.deck('b-log') } return }
    if (radio.asked && !no.answer) { if (slow('asked', 1.5)) { off('asked'); H.press($('replies').children[Math.floor(N.R() * $('replies').children.length)]) } return }
    const q = prompt(/^Finish$/); if (q) { if (slow('finish', 3)) { off('finish'); H.press(q) } return }
    if (run.mode === 'finale' && run.hug && !run.hug.on && !no.hug) { const b = $('prompts').children[0]; if (b && !/speech/.test(b.textContent) && slow('hug', 1.5)) { off('hug'); H.press(b) } return }
    if (run.mode === 'over') { if (run.over.done && slow('over', 3)) { off('over'); H.press([...$('prompts').children].at(-1)) } return } off('over') // their own headstand: up again, and on with the run
    if (run.mode === 'there') { if (slow('there', 3)) { off('there'); H.press([...$('prompts').children].at(-1)) } return } off('there')
    if (run.mode === 'run' && !run.go && !no.go) { if (slow('go', 1.6)) { off('go'); H.press(can($('watch')) ? 'watch' : 'run') } } else off('go')
  }
  const circle = () => { if ($('ring').hidden || !run.target) return null; const m = $('ring').style.transform.match(/([-\d.]+)px,\s*([-\d.]+)px/); return m && [+m[1], +m[2]] }
  /** Somebody who plays it as it is meant: finds what is pointed out, looks where the arrow points and reads now and then. */
  const kindly = (o = {}) => () => { const t = run.target; if (t && t !== N.eye) { N.eye = t; N.see = N.time } if (t && N.time - N.see > .7) { const [x, y] = circle() ?? []; if (x !== undefined) { const id = t.id; H.tap(x + (N.R() - .5) * 60, y + (N.R() - .5) * 60); if (!trip().seen.includes(id)) N.missed++; N.see = N.time } } else if (!$('aside').hidden && run.off !== N.arrow) { N.arrow = run.off; H.press('aside') } onward(o) }

  // ---- everybody who plays
  const every = (s, f, o) => { let t = 0; return () => { if (N.time >= t) { t = N.time + s * (.7 + .6 * N.R()); f() } onward(o) } }, pick = l => l[Math.floor(N.R() * l.length)]
  const shown = () => [...document.querySelectorAll('button,#lever,input[type=range]')].filter(e => can(e) && !['shutter', 'p-save', 'change', 'speed'].includes(e.id) && !e.closest('#title'))
  const sign = again => { const b = prompt(/sign$/); if (b && (again || b.textContent !== N.sign)) { N.sign = b.textContent; H.press(b); return true } }
  const PLAY = {
    'does as it is meant': () => kindly(),
    'does nothing after Start': () => () => { if ($('hud').classList.contains('first')) onward(); else if (run.mode === 'finale' && N.time > 1400 || N.time > 1800) onward() },
    'presses nothing but Go': () => () => onward(),
    'mashes every button': () => every(.35, () => { const l = shown(); if (N.R() < .8 && l.length) { const e = pick(l); if (e.type === 'range') { act(['range', name(e)], () => { e.value = +e.min + N.R() * (e.max - e.min); e.dispatchEvent(new Event('input')) }) } else H.press(e) } else H.tap(N.R() * X, N.R() * Y) }),
    'skips whenever it can': () => every(1.2, () => { if (run.mode === 'finale' && prompt(/speech/)) H.press(prompt(/speech/)); else if (!$('hud').classList.contains('first')) H.deck('skip') }),
    'jumps about by the map': () => { let n = 5 + N.R() * 8; return every(9, () => { if (n-- < 0 || run.mode === 'title') return; if ($('log').hidden) H.deck('b-log'); if (!$('log').hidden) H.press(pick([...$('places').querySelectorAll('button'), ...$('chart').querySelectorAll('button')])) }) },
    'reads every sign': () => { const k = kindly(); return () => { if (!sign()) k() } },
    'turns every switch': () => { let n = 4 + N.R() * 8; return every(7, () => { if (n < 0 || run.mode === 'title') return; if ($('set').hidden) { H.deck('b-set'); return } n--; const all = [...$('set').querySelectorAll('button')].filter(e => can(e) && !['change', 'speed'].includes(e.id) && (e.id !== 'anew' || N.R() < .15)), was = run.go, b = pick(all), on = b.getAttribute('aria-checked'); H.press(b); if (b.className.includes('switch') && !lap.busy && b.getAttribute('aria-checked') === on) wrong('a switch that does nothing', b.textContent) }) },
    'looks backwards all lap': () => () => { if (run.mode === 'run' && run.go && Math.abs(run.look) < 2.6 && !lap.busy && $('log').hidden) { H.slide(X - 20, Y * .4, X - 20 - 330, true); H.slide(X - 20, Y * .4, X - 20 - 200, true) } onward() },
    'thumb hard left': () => () => { if (run.mode === 'run' && run.go && !lap.busy) { if (!H.held) H.slide(X / 2, Y - 30, 8); else if (N.k % 40 === 0) H.slide(X / 2, Y - 30, 8 + N.k % 80 / 40) } onward() },
    'thumb never still': () => () => { if (run.mode === 'run' && run.go && !lap.busy) H.slide(X / 2, Y - 30, X / 2 + Math.sin(N.time * 5) * 150, N.R() < .01); onward() },
    'taps blindly, 5 a second': () => { let t = 0; return () => { if (N.time >= t && !$('hud').classList.contains('first') && run.mode !== 'title') { t = N.time + .2; H.tap(N.R() * X, Y * (.06 + N.R() * .9)) } onward() } },
    'taps in the middle, 5 a second': () => { let t = 0; return () => { if (N.time >= t && !$('hud').classList.contains('first') && run.mode !== 'title') { t = N.time + .2; H.tap(X * (.3 + N.R() * .4), Y * (.3 + N.R() * .25)) } onward() } },
    'stops every ten metres': () => { const from = 200 + N.R() * 6600; let last = 0; return () => { if (run.mode === 'run' && run.go && run.s > from && run.s < from + 500 && run.s > last + 10) { last = run.s; H.key('Space') } onward() } },
    'changes pace all the time': () => every(3, () => H.key(pick(['Digit1', 'Digit2', 'Digit3']))),
    'turns back on every detour': () => () => { const b = prompt(/hide|mound|board|min$|turn/i); if (run.mode === 'run' && run.route === 'trail' && b && lap.detours.some(d => run.s > d.junction + 2 && run.s < d.junction + 12) && !/sign/.test(b.textContent) && N.side !== b.textContent) { N.side = b.textContent; H.press(b); return } if (run.route === 'side' && run.dir > 0 && run.mode === 'run' && prompt(/back|trail/i)) { H.press(prompt(/back|trail/i)); return } onward() },
    'goes to the end of every detour': () => { const k = kindly(); return () => { const b = prompt(/hide|mound|board|min$|turn/i); if (run.mode === 'run' && run.route === 'trail' && b && N.R() < .04 && !/sign/.test(b.textContent) && N.side !== b.textContent) { N.side = b.textContent; H.press(b); return } k() } },
    'leaves for the lake and comes back': () => { let n = 5; return every(25, () => { if (n < 0) return; if (!run.free) { if ($('log').hidden) H.deck('b-log'); if (!$('log').hidden) { n--; H.press('other') } } else { lap.throttle(2 + N.R() * 9); act(['turns'], () => { run.yaw += N.R() * 6 }) } }, {free: 8}) },
    'puts it down and picks it up': () => { let t = 20 + N.R() * 60, n = 7; const k = kindly(); return () => { if (N.time > t && n-- > 0 && !lap.busy && run.mode !== 'title') { t = N.time + 15 + N.R() * 90; return R.down(N.R() < .5) } k() } },
    'a phone that hangs': () => { const k = kindly(); return () => { N.dt = N.R() < .02 ? .06 : pick([.033, .06, .06, .0166]); if (N.R() < .01) V.run(3000); k() } },
    '12 frames a second': () => { const k = kindly(); N.dt = .06; return k },
    'reads signs in the middle of a line': () => () => { if (radio.open && !radio.asked && radio.until > 1 && sign()) return; onward() },
    'photographs everything': () => { let t = 30; return () => { if (N.time > t && !lap.busy && (run.mode !== 'finale' || run.hug?.on && !run.hug.done && run.hug.k > .4)) { if (H.deck('b-photo') || can($('b-photo'))) t = N.time + (run.mode === 'finale' ? 9 : 30 + N.R() * 60) } onward() } },
    'skips in the last ten metres': () => () => { if (run.mode === 'run' && run.s > lap.goal() - 24 && !run.ended) { H.deck('skip'); return } onward() },
    'skips and goes back': () => { let t = 12; return () => { const b = prompt(/where you were/); if (b) { if (N.R() < .2) { H.press(b); t = N.time + 25 } } else if (N.time > t && !$('hud').classList.contains('first')) { if (H.deck('skip')) t = N.time + 30 } onward() } },
    'goes round again after the end': () => { let n = 2, stood = 0; return () => { if (N.again && run.ended && run.mode === 'run' && stood < 60) { if (run.s >= lap.goal() - .01) stood++; else if (!run.go && N.k % 9 === 0) H.press('watch'); return } if (run.ended && n > 0) { if (!$('end').hidden) { H.press('end-look'); return } if ($('log').hidden) { H.deck('b-log'); return } n--; N.again = true; H.press(pick([...$('places').querySelectorAll('h3 button')].slice(-2))); return } onward() } },
    'somebody else runs in between': () => { let done = 0; const k = kindly(); return () => { if (!done && run.s > 1200 && run.mode === 'run' && !lap.busy) { done = 1; return R.other() } k() } },
    'plays with any key': () => every(.5, () => H.key(pick(['Space', 'KeyW', 'KeyA', 'KeyD', 'KeyE', 'KeyQ', 'KeyF', 'KeyT', 'KeyM', 'KeyN', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'Digit1', 'Digit3'])))
  }

  // ---- the watchful eye
  const something = () => {
    if (run.mode !== 'run' || run.route !== 'trail') return 3; const s = Math.max(0, Math.round(run.s)), asks = (!$('ring').hidden || !$('aside').hidden ? 1 : 0) + (N.sees ? 1 : 0) + (radio.asked ? 1 : 0), v = Math.max(run.v, 1)
    N.many = asks > 1 || radio.open && !radio.asked && !$('ring').hidden && !!run.target; if (radio.open || asks || $('watch').classList.contains('note') && $('hud').classList.contains('up')) return 2
    if (bends[s] > .3 || sights.some(q => q > s - 6 && q < s + v * 2.5) || deck[Math.min(deck.length - 1, s + Math.round(v))] || lap.body.ducks || lap.body.ground === 'puddle' || creatures.over && creatures.over.lead.pos.distanceTo(world.camera.position) < 90) return 1; return 0
  }
  function look(dt) {
    const s = run.s, t = trip(); N.time += dt; if (![s, run.v, world.camera.position.x, world.camera.position.y, world.camera.position.z].every(Number.isFinite)) wrong('not a number'); if (s < lap.START - .01 || s > lap.goal() + .01) wrong('off the lap', s)
    if (N.k % 2 === 0) { N.sees = false; for (const b of $('prompts').children) { const m = b.textContent; if (/^Read .*sign$/.test(m)) { N.sees = true; N.offered.add(m); if (run.mode === 'run' && run.go) N.up[m] = (N.up[m] ?? 0) + dt * 2 } else if (/min$|hide|Turn|Up |Out /.test(m)) N.sees = true } }
    { const t = run.target; if (t !== N.round?.t) { if (N.round && !trip().seen.includes(N.round.t.id) && run.mode === 'run' && run.go && !lap.busy) N.rings.push(+(N.time - N.round.from).toFixed(1)); N.round = t ? {t, from: N.time} : null } }
    const here = N.place; N.place = {s, t, mode: run.mode, free: run.free}; if (here && here.t === t && s < here.s - .01 && !N.jumped && !run.free) wrong('the lap goes backwards', `from ${here.s.toFixed(1)} to ${s.toFixed(1)}`)
    if (run.route === 'side') N.off ??= s; else if (N.off !== undefined && !lap.busy && run.mode === 'run') { if (s < N.off - .01 && /detour/.test(N.kind)) wrong('a side path takes you back', `from ${N.off.toFixed(1)} to ${s.toFixed(1)}`); N.off = undefined }
    if (N.jumped || lap.busy) { N.leapt = N.time; N.kept = undefined; N.jumped = lap.busy }
    if (run.mode === 'run' && run.route === 'trail' && !run.free && !lap.busy) {
      if (run.v > 1 && here && Math.abs(s - here.s) < 1e-6) { if ((N.spot = (N.spot ?? 0) + dt) > 3) wrong('runs on the spot') } else N.spot = 0
      if (run.v > 1 && !$('hud').classList.contains('first')) { const what = something(); N.run += dt; N.mode[what] += dt; if (N.many) N.twice += dt; const calm2 = what > 0; if (calm2) { if (N.dull > N.longest[0]) N.longest = [N.dull, N.since, s]; N.dull = 0 } else { if (!N.dull) N.since = s; N.dull += dt } if (what > 1) { if (N.idle > N.lone[0]) N.lone = [N.idle, N.from, s]; N.idle = 0 } else { if (!N.idle) N.from = s; N.idle += dt } if (what > 1) N.at = s }
    }
    if (N.k % 10 === 0) check(t)
    const card = !$('end').hidden; if (card && !N.card) { N.cards++; if (!run.ended) wrong('the end card before the end'); if (N.cards > 1 && !N.again && !N.log.slice(-6).some(a => /Finish|c-close|p-close/.test(a[2]))) wrong('the end came twice') } N.card = card
  }
  const minutesOf = t => { const m = t.match(/(\d+):(\d+)/); return m ? +m[1] * 60 + +m[2] : NaN }
  function check(t) {
    for (const k of LISTS) { if (new Set(t[k]).size !== t[k].length) wrong(`${k} counts something twice`); if (N.had?.t === t && t[k].length < N.had[k]) wrong(`${k} got shorter`, `${N.had[k]} to ${t[k].length}`) } N.had = {t, ...Object.fromEntries(LISTS.map(k => [k, t[k].length]))}
    for (const n of t.read) if (!t.passed.includes(n)) wrong('read a sign but never passed it', n); if (!N.odd && t.seen.some(k => !world.targets.some(q => q.id === k))) wrong('saw what is not there')
    if (!run.free && run.mode !== 'title' && !lap.busy) { const c = minutesOf($('time').textContent), d = parseFloat($('km').textContent.replace(/[^\d.]/g, '')) * 1000, want = minutesOf(lap.clock(d)); if (Math.abs(c - want) > 1) wrong('the clock and the distance do not agree', `${$('time').textContent} at ${$('km').textContent}`) }
    if (!['run', 'there', 'sign', 'over', 'finale', 'end', 'free', 'title'].includes(run.mode)) wrong('mode ' + run.mode); if (run.mode === 'over' && !run.over?.phase) wrong('upside down without a headstand'); if (run.mode === 'sign' && !run.sign) wrong('at a sign that is not there'); if (run.free !== (run.mode === 'free') && !['sign', 'over'].includes(run.mode)) wrong('free or not', `${run.free} in ${run.mode}`)
    if (N.k % 50) return; if (!lap.busy && ![...document.querySelectorAll('button')].some(can) && !N.log.slice(-3).some(a => /./.test(a[1]))) wrong('nothing left to press')
    const kept = N.time > (N.leapt ?? 0) + 4 ? R.kept() : null; if (kept && lap.me && !run.free && kept.s < (N.kept ?? 0) - 2) wrong('a save is worse than the one before', `${kept.s} after ${N.kept}`); if (kept) N.kept = kept.s
  }

  // ---- a lap
  const settle = async () => { for (let k = 0; lap.busy; k++) { V.run(60); await nap(); if (k > 400) { wrong('busy for ever'); return } } await nap() }
  const R = window.R = {
    kinds: Object.keys(PLAY), people: club.people.length, calm, touch,
    key: p => 'lap-progress:' + p, kept(p = lap.me?.name) { try { const own = JSON.parse(localStorage.getItem('lap-progress:' + p)), old = JSON.parse(localStorage.getItem('lap-progress')); return own?.s !== undefined ? own : old?.who === p ? old : null } catch { return null } },
    async step(dt = N.dt) {
      N.k++; const from = N.busy; V.run(dt * 1000); was = heard(); if (lap.busy) { N.busy ??= V.t; N.jumped = true; if (V.t - N.busy < 420 && !calm) lap.update(dt); await nap(); if (lap.busy && V.t - N.busy > 6e4) wrong('busy for ever') } else { N.busy = null; lap.update(dt); creatures.update(world.camera, dt); if (N.k % 3 === 0) bunch.update(world.camera, dt * 3) } if (from && !lap.busy) await nap()
      talk(dt); mine = false; look(dt)
      if (N.ground) { const p = world.camera.position; if (!(Math.hypot(p.x - N.gx, p.z - N.gz) < 25)) { N.gx = p.x; N.gz = p.z; V.on = false; await W.ground.settle(p.x, p.z); V.on = true } }
    },
    async title() { for (const [box, b] of [['print', 'p-close'], ['camera', 'c-close']]) if (!$(box).hidden) $(b).click(); if (H.held) H.slide(H.held.x, Y / 2, H.held.x, true); if (!$('end').hidden) $('end-look').click(); if (!$('book').hidden) $('book').querySelector('.close').click(); await settle(); if (run.mode === 'title') return; if ($('set').hidden) $('b-set').click(); $('change').click(); await settle(); if (run.mode !== 'title') wrong('no title after changing runners') },
    async start(who, again = false) { (who ? [...document.querySelectorAll('#names button')].find(b => b.dataset.name === who) : $('guest')).click(); const b = again && !$('over').hidden ? 'over' : 'start', text = $('start').textContent; $(b).click(); await settle(); return text },
    /** The phone goes away and comes back: with a word to the page beforehand, or without one, as when it is out of memory. */
    async down(word) {
      const t = trip(), s = run.s, {pace} = run, who = lap.me?.name, had = JSON.stringify([...LISTS.map(k => t[k]), t.book]); N.log.push([N.k, 'down', +word]); if (!word && N.last && N.time - N.last[1] < .4) N.lines.delete(N.last[0]) /* begun in the very moment the phone went: nobody heard it */; if (word) dispatchEvent(new Event('pagehide')); const text = JSON.stringify(R.kept()); if (!who || run.ended || run.free && !t.waits || $('hud').classList.contains('first')) return; if (!R.kept()) { if (word) wrong('nothing was saved'); return }
      const box = Object.keys(localStorage).filter(k => /^lap-progress/.test(k)).map(k => [k, localStorage.getItem(k)]); await R.title(); for (const [k, v] of box) localStorage.setItem(k, v); const said = await R.start(who); if (!/^Carry on/.test(said)) wrong('no way to carry on', said); const n = trip(), got = JSON.stringify([...LISTS.map(k => n[k]), n.book])
      if (word && got !== had) wrong('not the same lap after it was put down', `${had.length} letters, ${got.length} after`); if (Math.abs(run.s - s) > (word ? 1.6 : 90)) wrong('picked up somewhere else', `${s.toFixed(1)}, then ${run.s.toFixed(1)}: ${text?.slice(0, 80)}`); if (run.pace !== pace && word) wrong('another pace'); N.jumped = true; N.place = null; was = null; N.wait = {}
    },
    /** Somebody else picks up the same phone, runs a little and hands it back. */
    async other() {
      const t = trip(), s = run.s, who = lap.me?.name, had = JSON.stringify(LISTS.map(k => t[k])); if (!who) return; const b = club.people[(club.people.findIndex(p => p.name === who) + 7) % club.people.length].name; N.log.push([N.k, 'other']); const lines = N.lines; N.lines = new Map(); await R.title(); await R.start(b); N.jumped = true; N.place = null; was = null; $('watch').click(); for (let k = 0; k < 200; k++) { if (k < 100 && $('hud').classList.contains('first') && k % 20 === 19) $('watch').click(); await R.step() } // once is not enough for whoever snoozes first
      const at = run.s; await R.title(); N.lines = lines; const said = await R.start(who); N.jumped = true; N.place = null; was = null; N.wait = {}; const n = trip(); if (!/^Carry on/.test(said) || Math.abs(run.s - s) > 1.6 || JSON.stringify(LISTS.map(k => n[k])) !== had) wrong('somebody else took your lap', `${s.toFixed(0)} m, then “${said}” at ${run.s.toFixed(0)} m, while the other got to ${at.toFixed(0)}`); if (R.kept(b)?.s === undefined) wrong('the other one lost theirs')
    },
    /** `list`: do these presses, instead of playing. */
    async lap({seed, kind, person, limit = 2400, list = null, until = 0, say = false, ground = false, pace = seed % 3}) {
      N = {k: 0, kind, ground, time: 0, dt: .1, R: dice(seed * 7919 + 13), log: [], story: [], say, bad: [], acts: 0, dead: 0, missed: 0, found: [], lines: new Map(), cut: {mine: [], game: []}, wait: {}, offered: new Set(), up: {}, rings: [], run: 0, twice: 0, mode: [0, 0, 0, 0], dull: 0, idle: 0, longest: [0, 0, 0], lone: [0, 0, 0], cards: 0}; const chance = dice(seed + 5); Math.random = chance; V.on = true; was = null; mine = false; window.bad = N
      await R.title(); for (const k of Object.keys(localStorage)) if (/^lap-progress/.test(k)) localStorage.removeItem(k); creatures.t = seed % 97; creatures.next = 14; for (const t of world.targets) t.told = t.past = undefined; N.log.length = 0; while (run.pace !== pace) $('pace').click()
      const who = person < 0 ? null : club.people[person % club.people.length].name; await R.start(who, true); N.bad.length = 0; let away = 0; const play = PLAY[kind](), t0 = V.now()
      if (list) list = list.map(a => [...a])
      while (N.time < (/5 a second/.test(kind) ? 1200 : limit) && !(run.ended && N.cards && !/again after/.test(kind)) && !(N.again && N.cards > 3)) { await R.step(); if (list) { while (list.length && list[0][0] <= N.k) await R.redo(list.shift()); if (!list.length && N.k > until + 30) break } else await play(); if (N.k % 400 === 0) await nap() }
      N.over = true; const end = N.cards > 0, t = trip(), {beats} = lap.courses[run.pace], out = {seed, kind, person, pace: run.pace, end, time: N.time, run: N.run, still: N.mode[0], quiet: N.mode[0] + N.mode[1], longest: N.longest.map(Math.round), lone: N.lone.map(Math.round), twice: N.twice, birds: t.seen.length, unseen: N.found.filter(f => !f[1]).length, missed: N.missed, read: t.read.length, passed: t.passed.length, plan: lap.plan.length, offered: N.offered.size, up: Object.values(N.up).sort((a, b) => a - b).map(v => +v.toFixed(1)), rings: N.rings, heard: N.lines.size, cut: N.cut.mine.length, lost: N.cut.game.length, never: beats.filter(b => !b.small && !t.said.includes(b.key)).length, all: beats.filter(b => !b.small).length, acts: N.acts, dead: N.dead, ms: V.now() - t0}
      if (!/map|skips|mashes|lake|again|any key|blindly|middle/.test(kind) && !t.skipped.length && end) { if (t.passed.length !== lap.plan.length) wrong('ran all the way and passed fewer signs than there are', `${t.passed.length} of ${lap.plan.length}: ${lap.plan.filter(q => !t.passed.includes(q.person.name)).map(q => Math.round(q.s))}`); if (N.offered.size !== lap.plan.length) wrong('a sign that could not be read', `${N.offered.size} of ${lap.plan.length}`); if (out.never) wrong('a line that was never said', beats.filter(b => !b.small && !t.said.includes(b.key)).map(b => `${b.key.replace(/^sign .*/, 'a sign')} at ${Math.round(b.place)}`).join(', ')) }
      if (end && /Go$|Start$|left|still$|backwards/.test(kind) && kind !== 'does nothing after Start' && (N.run < lap.courses[run.pace].seconds - 20 || N.run > lap.courses[run.pace].seconds + 90)) wrong('not as long as it should be', `${Math.round(N.run)} s instead of ${Math.round(lap.courses[run.pace].seconds)}`)
      if (end && /Go$|meant$|still$/.test(kind)) { const least = Math.min(...Object.values(N.up)); if (least < 5.5) wrong('no time to tap a sign', `${least.toFixed(1)} s`) }
      const log = N.log.slice(0, 3000); if (!end) await R.end(); out.bad = N.bad; if (N.bad.length) out.log = log; if (say) out.story = N.story; V.on = true; return out
    },
    /** Takes up a lap that nobody in their right mind would have kept, runs on, looks at the map and goes to the end. */
    async save(text) {
      await R.lap({seed: 1, kind: 'presses nothing but Go', person: 5, limit: 1}); await R.title(); for (const k of Object.keys(localStorage)) if (/^lap-progress/.test(k)) localStorage.removeItem(k); const who = club.people[3].name; localStorage.setItem('lap-progress', text.replaceAll('$WHO', who)); N.odd = true /* it may name animals that are not here: the page keeps the word but does not count it */; N.over = false; N.cards = 0; N.jumped = true; N.place = N.had = null; was = null
      await R.start(who); for (let k = 0; k < 80; k++) { await R.step(); if (!run.go && k % 20 === 5) $('watch').click() } for (const [b, box] of [['b-log', 'log'], ['b-set', 'set']]) { $(b).click(); $(box).querySelector('.close').click() } await R.end(); for (const d of document.querySelectorAll('#end-facts dd')) if (/undefined|NaN|null|Infinity/.test(d.textContent)) wrong('the end card says ' + d.textContent); return {bad: N.bad}
    },
    /** Puts the phone down a hand's breadth before a sign, picks it up again and runs on: was the sign passed? */
    async brink(i) {
      await R.lap({seed: 1, kind: 'presses nothing but Go', person: 5, limit: 1}); N.over = false; const g = lap.plan[i], back = []; lap.travel(g.s - 20); await settle(); if (!run.go) $('watch').click(); for (let k = 0; k < 3000 && run.s < g.s - .45; k++) await R.step(.01)
      back.push(run.s); await R.down(true); back.push(run.s); $('watch').click(); for (let k = 0; k < 60; k++) await R.step(); return {bad: lap.trip.passed.includes(g.person.name) ? [] : [['a sign was never passed', `put down at ${back[0].toFixed(2)}, picked up at ${back[1]}, the sign is at ${g.s}`]]}
    },
    /** Skip and nothing but Skip, pressed the moment it can be: each press takes you on, to the last scene. */
    async skips() {
      await R.lap({seed: 1, kind: 'presses nothing but Go', person: 5, limit: 1}); await R.title(); N.over = false; N.cards = 0; N.jumped = true; N.place = N.had = null; was = null; await R.start(club.people[3].name); if (!run.go) $('watch').click(); for (let k = 0; k < 20; k++) await R.step()
      const went = [Math.round(run.s)]; for (let n = 0; n < 60 && run.mode === 'run'; n++) { H.press('skip'); await settle(); for (let k = 0; k < 8; k++) await R.step(); went.push(Math.round(run.s)) }
      const short = went.findIndex((s, i) => i && s - went[i - 1] < 40); return {went, bad: [...N.bad, ...run.mode !== 'finale' ? [['Skip never came to the last scene', went.join(' ')]] : short > 0 && short < went.length - 1 ? [['Skip took you nowhere', `${went[short - 1]} to ${went[short]} m`]] : []]}
    },
    /** Does again what a list says. */
    redo([, what, ...a]) { if (what === 'tap') H.tap(...a); else if (what === 'key') H.key(...a); else if (what === 'slide') H.slide(a[0], a[1], a[2], !!a[3]); else if (what === 'down') return R.down(!!a[0]); else if (what === 'other') return R.other(); else if (what === 'range') { const e = $('zoom').querySelector('input'); act(['range', a[0]], () => { e.value = .5; e.dispatchEvent(new Event('input')) }) } else if (what === 'press') { const e = [...document.querySelectorAll('button')].find(b => can(b) && name(b) === a[0]); if (e) H.press(e) } },
    /** From wherever that left us, by the buttons alone, to the end card. */
    async end() { for (let k = 0; k < 9000; k++) { await R.step(); if (!$('end').hidden) return; if (run.mode === 'run' && !run.free && N.k % 60 === 0 && !run.ended && $('log').hidden && $('book').hidden && $('camera').hidden) H.deck('skip'); else onward({free: 1}) } wrong('no way to the end', `busy ${lap.busy}, ended ${run.ended}`) }
  }
  addEventListener('error', e => { if (N) wrong('the page: ' + e.message) }); addEventListener('unhandledrejection', e => { if (N) wrong('the page: ' + (e.reason?.message ?? e.reason)) }); return {kinds: R.kinds, people: R.people}
}

/** The page, up and ready for them. `how`: phone, calm (a phone that asks for less motion) or desk. */
export async function rats({how = 'phone', page = null, moon = false} = {}) {
  const {chromium} = createRequire(import.meta.url)('playwright'), site = await serve(0, page), browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), desk = how === 'desk', errors = []
  const p = await (await browser.newContext({viewport: desk ? {width: 1280, height: 800} : {width: 390, height: 844}, hasTouch: !desk, isMobile: !desk, reducedMotion: how === 'calm' ? 'reduce' : 'no-preference'})).newPage(); p.setDefaultTimeout(120000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  await p.addInitScript(early); if (moon) await p.addInitScript(() => localStorage.setItem('lap-space', '1')); await p.goto(site.url); await p.waitForFunction(() => window.lap); const {kinds, people} = await p.evaluate(inside); return {p, kinds, people, errors, lap: o => p.evaluate(o => R.lap(o), o), close: async () => { await browser.close(); site.close() }}
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')).map(([k, v]) => [k, v ?? true])), t0 = Date.now()
  if (opt.one) { const [seed, kind, person, how] = opt.one.split(':'), g = await rats({how: how ?? 'phone', page: opt.page ?? null, moon: !!opt.moon}), r = await g.lap({seed: +seed, kind: g.kinds.find(k => k.includes(kind)), person: +(person ?? 0), say: !!opt.say, ground: !!opt.ground}); if (r.story) console.log(r.story.join('\n')); delete r.story; if (opt.keep) writeFileSync(opt.keep, JSON.stringify({seed: +seed, kind: r.kind, person: r.person, how: how ?? 'phone', what: r.bad[0]?.[0], until: r.bad[0]?.[2], list: r.log})); delete r.log; console.log(r, g.errors); await g.close(); process.exit(r.bad.length ? 1 : 0) }
  const want = +(opt.laps ?? 1000), all = [], hows = ['phone', 'calm', 'desk']; let next = +(opt.from ?? 0), to = next + want, up = 0
  const work = async how => { const g = await rats({how, page: opt.page ?? null, moon: !!opt.moon}); up ||= Date.now(); const kinds = opt.kind ? g.kinds.filter(k => opt.kind.split(',').some(q => k.includes(q))) : g.kinds
    while (next < to) { const i = next++, kind = kinds[i % kinds.length], person = (i * 7 + Math.floor(i / kinds.length)) % (g.people + 1) - 1; let r; try { r = await Promise.race([g.lap({seed: i, kind, person}), new Promise((_, no) => setTimeout(() => no(new Error('the page hangs')), 90000))]) } catch (e) { r = {seed: i, kind, person, bad: [[e.message.slice(0, 200), '', 0]]} } r.how = how; all.push(r); if (opt.times) console.log(kind, r.pace, Math.round(r.time), 's, signs', r.up?.slice(0, 5).join(' '), '..', r.up?.at(-1), 'animals', r.birds, 'untouched circles', r.rings?.join(' ')); if (r.bad.length) console.log(`✗ ${i} ${kind}, ${how}, person ${person}: ${r.bad.map(b => b.slice(0, 2).join(': ')).join(' | ').slice(0, 700)}`); if (all.length % 50 === 0) console.log(`${all.length} laps, ${Math.round((Date.now() - up) / 1000)} s`); if (opt.json) writeFileSync(opt.json, JSON.stringify(all)); if (/hangs/.test(r.bad[0]?.[0] ?? '')) { await g.close(); return work(how) } }
    for (const e of new Set(g.errors)) all.push({kind: 'the page', bad: [[e, '', 0]]}); await g.close() }
  await Promise.all(hows.slice(0, +(opt.pages ?? 3)).map(work)); const laps = all.filter(r => r.run !== undefined), bad = all.filter(r => r.bad.length)
  if (opt.keep) { mkdirSync(opt.keep, {recursive: true}); const had = new Set(); for (const r of bad) if (r.log && !had.has(r.bad[0][0])) { had.add(r.bad[0][0]); const f = join(opt.keep, `${r.bad[0][0].replace(/[^a-z]+/gi, '-').slice(0, 40)}-${r.seed}.json`); if (!existsSync(f)) writeFileSync(f, JSON.stringify({seed: r.seed, kind: r.kind, person: r.person, how: r.how, what: r.bad[0][0], until: r.bad[0][2], list: r.log.filter(a => a[0] <= r.bad[0][2])})) } }
  const by = new Map(); for (const r of laps) by.set(r.kind, [...by.get(r.kind) ?? [], r]); const mean = (l, f) => l.reduce((s, r) => s + f(r), 0) / l.length, one = (v, n = 0) => v.toFixed(n)
  console.log(`\n${'who plays'.padEnd(38)}laps  min  nothing% longest  alone  two%  birds unseen read lines cut/lost  taps dead  end`)
  for (const [k, l] of [...by].sort((a, b) => mean(b[1], r => (r.birds + r.read) / (r.acts + 20)) - mean(a[1], r => (r.birds + r.read) / (r.acts + 20)))) console.log(k.padEnd(38) + [l.length, one(mean(l, r => r.run) / 60, 1), one(mean(l, r => r.still / Math.max(1, r.run)) * 100), one(Math.max(...l.map(r => r.longest[0]))), one(Math.max(...l.map(r => r.lone[0]))), one(mean(l, r => r.twice / Math.max(1, r.run)) * 100, 1), one(mean(l, r => r.birds), 1), one(mean(l, r => r.unseen), 1), one(mean(l, r => r.read), 1), `${one(mean(l, r => r.heard))}/${one(mean(l, r => r.all))}`, `${one(mean(l, r => r.cut), 1)}/${one(mean(l, r => r.lost), 1)}`, one(mean(l, r => r.acts)), one(mean(l, r => r.dead)), one(mean(l, r => r.end) * 100) + '%'].map((v, i) => String(v).padStart([4, 5, 7, 8, 7, 6, 6, 6, 6, 7, 9, 6, 5, 6][i])).join(' '))
  const kinds = {}; for (const r of bad) for (const [w, how] of r.bad) (kinds[w] ??= []).push(`${r.seed}: ${how}`); for (const [w, l] of Object.entries(kinds).sort((a, b) => b[1].length - a[1].length)) console.log(`✗ ${l.length} × ${w}\n     ${l.slice(0, 3).join('\n     ').slice(0, 900)}`)
  console.log(`${bad.length ? '✗' : '✓'} ${laps.length} laps, ${bad.length} with faults, ${one(laps.reduce((s, r) => s + r.time, 0) / 3600, 1)} hours of play in ${one((Date.now() - t0) / 60000, 1)} min (${Math.round((up - t0) / 1000)} s to get up)`); process.exit(bad.length ? 1 : 0)
}
