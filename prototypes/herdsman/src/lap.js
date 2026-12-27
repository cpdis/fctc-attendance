// The lap as a whole: the named places on it, how far round and what time it is, who has which sign, what is said where, and where you left off.
import {lap as text} from './files.js'
import {BRIDGE, clamp, setLap, sides, trail} from './place.js'
import {PACES, opening, talk} from './director.js'
import sights from '../data/sights.json'
import roof from '../data/roof.json'

const ABOUT = {
  door: {name: 'The warehouse', short: 'the warehouse'}, drain: {name: 'The drain', short: 'the drain'}, hill: {name: 'The dirt mound', short: 'the mound'},
  centre: {name: 'The Wildlife Centre', short: 'the centre'}, woods: {name: 'The timber bridge', short: 'the bridge'}, home: {name: 'The way home', short: 'home'}
}
const L = setLap(text)
/** The named places, in the order you come to them. `from` and `to` are metres round the lap. */
export const stops = L.stops.map((s, i) => ({...s, i, ...ABOUT[s.id], from: s.lap + s.start, to: s.lap + s.end}))
export const stop = id => stops.find(s => s.id === id)
/** The place you are at, or the last one you came past. */
export const stopAt = s => stops.findLast(t => s >= t.from - 1) ?? stops[0]
/** Where you set off and where the lap ends, in metres from the door. */
export const START = stops[0].from, END = Math.min(stops.at(-1).to, trail.length - 1)
/** The time of morning, told by how far the club was on 14 October: away at half past five and a bit, 6:11 a kilometre, at the timber bridge by 6:12. The sun goes by this. */
const AWAY = 332.5, EACH = 6.182; export const hour = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} am`
export const minutes = metres => AWAY + metres / 1000 * EACH, clock = metres => hour(minutes(metres)), metresAt = minutes => (minutes - AWAY) / EACH * 1000
/** Your own time at some place on the lap. `legs` says from which metre on you ran at which pace: [[0, 1], [2300, 2]]. */
export const mine = (legs, metres) => legs.reduce((t, [from, pace], i) => t + Math.max(0, Math.min(metres, legs[i + 1]?.[0] ?? 1e9) - from) / 1000 * PACES[pace].each, AWAY)
/** Another pace from here on. The time so far stays what it was. */
export const shift = (legs, s, pace) => { const l = legs.filter(q => q[0] < Math.ceil(s)); return l.length ? l.at(-1)[1] === pace ? l : [...l, [Math.ceil(s), pace]] : [[0, pace]] }
/** Where the sun stands when you are there: the narrator says it is up at one spot, so up it is there, whatever your pace, and from then on it goes by your own time. */
const SUNUP = 1373; export const sunny = (legs, s) => metresAt(mine(legs, s)) + (SUNUP - metresAt(mine(legs, SUNUP))) * clamp(s / SUNUP)
/** Metres of the lap in a list of stretches, those that lie over each other counted once. */
export const covered = list => { let sum = 0, end = 0; for (const [a, b] of [...list].sort((p, q) => p[0] - q[0])) { sum += Math.max(0, b - Math.max(a, end)); end = Math.max(end, b) } return sum }
export const km = metres => (metres / 1000).toFixed(2) + ' km'

/** Everything the ground has to say about how to run it: where the detours leave, where to take it slowly, and how sharply the trail bends. */
/** Where the way home turns off the trail, past the big tree. Somebody goes up on his head on the grass straight ahead there, by the posts at the corner of the car park. */
export const GRASS = 7911
const nearest = (x, z, from = 0, to = trail.length) => { let best = from, d = 1e12; for (let i = from; i <= to; i++) { const p = trail.at(i), e = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (e < d) d = e, best = i } return best }
export const detours = sides.map(s => ({...s, junction: nearest(...s.at(0))})).sort((a, b) => a.junction - b.junction)
const bridgeAt = nearest((BRIDGE.x0 + BRIDGE.x1) / 2, BRIDGE.z), TUNNEL = [stops.at(-1).lap + 1, stops.at(-1).lap + 241], NEARLY = END - 70
const bends = Float32Array.from({length: Math.ceil(trail.length) + 3}, (_, s) => { const t = clamp(s, 14, trail.length - 14); let d = trail.heading(t + 11) - trail.heading(t - 11); d -= Math.round(d / 6.28319) * 6.28319; return Math.abs(d) / 22 })
const SLOW = [[START, START + 40], [bridgeAt - 34, bridgeAt + 20], [...TUNNEL, true], [NEARLY, END]]

/**
 * Who has which sign. Everybody has a place of their own, dealt out like cards, busiest first, one part of the lap after another. Then a few change
 * places: the narrator gets the last one before the door, you get the one near the end once you are through the paperbark tunnel, and the friend you ran
 * most with the first. So whoever is running, everyone else stands where they always do.
 * If there is a sign more than there are people, it is the last of all, and it waits for whoever turns up next.
 */
export function seats(people, me, mate, teller) {
  const all = [...L.signs].sort((a, b) => a.s - b.s).slice(0, Math.max(people.length, L.signs.length - 1)).map(g => ({s: g.s, side: g.side, stop: stopAt(g.s), person: null}))
  if (!all.length) return all
  const rest = [...people].sort((a, b) => b.runs - a.runs || a.name.localeCompare(b.name)), piles = stops.map(t => all.filter(q => q.stop === t)), fixed = new Set()
  for (let k = 0; rest.length && piles.some(p => p.length); k++) { const pile = piles[k % piles.length]; if (pile.length) pile.shift().person = rest.shift() }
  if (rest.length) console.info(`${rest.length} more people than signs`)
  const swap = (seat, p) => { if (!seat || !p || fixed.has(p) || !people.includes(p)) return; const from = all.find(q => q.person === p); if (from) from.person = seat.person; seat.person = p; fixed.add(p) }, free = () => all.filter(q => !fixed.has(q.person))
  swap(all.at(-1), teller === me ? mate : teller); swap(free().find(q => q.s > TUNNEL[1]) ?? free().at(-1), me); swap(free()[0], mate)
  return all.filter(q => q.person)
}

/** The animals that can be seen from the path, and from which metre to which: tools/sights.mjs. */
/** Tenths of a metre up to the lowest branch over each metre of the trail, 60 where there is none that matters. */
const ROOF = new Uint8Array(Math.ceil(trail.length)).fill(60); { const r = JSON.parse(roof); for (let i = 0; i < r.length; i += 2) ROOF[r[i]] = r[i + 1] }
/** How far there is room over your head on the lap, `s` metres round it, for somebody whose eyes are at 1.64 m. Leaves hang a little lower than what they grow on. */
export const above = s => { const n = ROOF.length, i = Math.floor(s); let h = 60; for (let k = -1; k <= 1; k++) h = Math.min(h, ROOF[((i + k) % n + n) % n]); return h >= 60 ? 9 : Math.max(0, h / 10 - 2.1) }
const SHOWS = JSON.parse(sights).map(([id, from, to]) => ({id, from, to}))
/**
 * What the director needs to know about this lap: every beat of talk with the place it wants, and everything there is to tap. A line that turns
 * your head belongs to its spot more than one that could be said anywhere near, so it holds on harder. `told` is what has been said already.
 */
export function outline({plan, me, mate, lines, nearSign, detour, grass = false, end = END, told = [], met = []}) {
  const beats = [], maybe = [], v = 6
  for (const t of stops) for (const l of lines[t.id] ?? []) if (l.ask || l.say?.length) beats.push({key: t.id + l.at, at: t.from + l.at, secs: talk(l), first: l.look != null ? talk(l) : opening(l), look: l.look != null, hold: l.look != null ? 14 : l.ask ? .6 : 1, line: l, rest: l.rest})
  for (const d of detours) { const say = detour[d.kind]?.(me); if (say?.length) { const secs = talk({say}); beats.push({key: 'to ' + d.kind, at: d.junction - 4 - secs * v, secs, first: secs, hold: 8, line: {say}}) } }
  for (const q of plan) { const say = nearSign(q.person, me, mate); if (!say?.length) continue; const secs = talk({say}), own = q.person === me || q.person === mate; (own ? beats : maybe).push({key: 'sign ' + q.person.name, at: q.s - (own ? Math.min(30, secs * v) : 23), secs, first: secs, hold: 5, line: {say}}) }
  const things = [...plan.map(q => { const own = q.person === me || q.person === mate; return {id: 'sign ' + q.person.name, sign: true, from: q.s - (own ? 28 : 21), to: q.s - (own ? 1 : 3)} }), ...detours.map(d => ({id: 'to ' + d.kind, from: d.junction - 26, to: d.junction + 3})), ...grass ? [{id: 'on the grass', v: 2.2, from: GRASS - 23, to: GRASS - 5}] : []]
  return {start: START, end, beats: beats.filter(b => !told.includes(b.key)), maybe: maybe.filter(b => !told.includes(b.key)), things, shows: SHOWS.filter(w => w.from > START + 60 && w.to < end - 30 && !met.includes(w.id)), slow: SLOW, bend: s => bends[Math.min(bends.length - 1, s | 0)]}
}

const KEY = 'lap-progress', store = {get(k) { try { return localStorage.getItem(k) } catch { return null } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { /* private window */ } }}
export {store}
const words = l => Array.isArray(l) ? [...new Set(l.filter(v => typeof v === 'string'))].slice(0, 500) : [], spans = l => Array.isArray(l) ? l.filter(r => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite)).map(r => r.map(v => clamp(v, 0, END)).sort((a, b) => a - b)).slice(-2000) : []
/** A lap that was put down, or null. It may be old, half written or not ours at all, so only what makes sense is taken over. When the lap still came in six pieces,
 *  the place was kept as a piece and the metres into it. What there is to spot is not taken from here: the lake itself knows that. */
export function convert(p) {
  if (!p || typeof p !== 'object') return null; const t = p.stop !== undefined ? stop(p.stop) : null; if (p.stop !== undefined && !t) return null
  const s = (t ? t.lap : 0) + p.s; if (!Number.isFinite(s)) return null
  const ok = k => [0, 1, 2].includes(k), pace = ok(p.pace) ? p.pace : 1, legs = (Array.isArray(p.legs) ? p.legs : []).filter(l => Array.isArray(l) && Number.isFinite(l[0]) && l[0] >= 0 && l[0] <= END && ok(l[1])).map(([a, b]) => [a, b]).sort((a, b) => a[0] - b[0]).slice(-500); if (legs[0]?.[0] !== 0) legs.unshift([0, legs[0]?.[1] ?? pace])
  return {who: p.who, s: clamp(s, START, END - 1), pace, legs, moving: p.moving > 0 && Number.isFinite(p.moving) ? p.moving : 0, book: p.book === true, animals: {}, ...Object.fromEntries(['seen', 'passed', 'read', 'said', 'been'].map(k => [k, words(p[k])])), ran: spans(p.ran), skipped: spans(p.skipped)}
}
// Everybody has a place of their own. Laps from before that are under the bare word, whoever ran last, and still open.
const box = name => `${KEY}:${name}`, read = k => { try { return JSON.parse(store.get(k)) } catch { return null } }, there = name => { const own = read(box(name)); if (own?.who === name) return own; const old = read(KEY); return old?.who === name ? old : null }
const turn = p => Number.isInteger(p?.turn) && p.turn > 0 ? p.turn : 0 // how many times they have started again or come to the end, so a tab that was left open knows its lap is an old one
export const saved = name => name ? convert(there(name)) : null
let tab = {} // whose lap this tab runs, which of theirs it is, and what stood there when it last looked
/** A lap begins here, or goes on. `anew`: whatever was put down is left behind. */
export const take = (name, anew = false) => { const p = name ? there(name) : null; tab = {who: name, turn: turn(p) + (anew && !!convert(p) ? 1 : 0), text: name ? store.get(box(name)) : null} }
/** Keeps a lap. Where another tab has kept one since, the one that is further on stays, unless somebody chose to start again. Guests have no name to keep it under. */
export function keep(p) {
  if (!p.who) return; if (tab.who !== p.who) take(p.who); const text = JSON.stringify(tab.turn ? {...p, turn: tab.turn} : p); if (text === tab.mine) return
  if (store.get(box(p.who)) !== tab.text) { const q = there(p.who); if (q && (turn(q) > tab.turn || turn(q) === tab.turn && q.s > p.s)) return }
  store.set(box(p.who), tab.text = tab.mine = text); if (read(KEY)?.who === p.who) store.set(KEY, null)
}
/** The lap is run. Only the count stays, so that no other tab brings it back. */
export function done(name) { if (!name) return; if (tab.who !== name) take(name); if (turn(there(name)) > tab.turn) return; tab.turn++; store.set(box(name), tab.text = tab.mine = JSON.stringify({who: name, turn: tab.turn})); if (read(KEY)?.who === name) store.set(KEY, null) }
