// The lap as a whole: which stretches there are and in what order, how far round and what time it is, who has which sign, and
// where you left off.
import {ORDER, glance} from './world.js'

const ABOUT = {
  door: {name: 'The warehouse', short: 'the warehouse', line: 'Out of the lane, over the road and down to the water.'},
  drain: {name: 'The drain', short: 'the drain', line: 'Water on both sides, and the sun about to come up on your left.'},
  hill: {name: 'The dirt mound', short: 'the mound', line: 'The only hill on the lap, and the best view of the city. It’s optional.'},
  centre: {name: 'The Wildlife Centre', short: 'the centre', line: 'Over the blue footbridge. There’s a long boardwalk if you have a minute.'},
  woods: {name: 'The timber bridge', short: 'the bridge', line: 'Under the paperbarks to the old bridge. Look in at the bird hide.'},
  home: {name: 'The way home', short: 'home', line: 'The paperbark tunnel, the ponies, your sign, then coffee.'}
}
/** One sign on the way home has nobody on it. It waits for whoever turns up next. */
export const SPARE = {home: [{s: 574, side: -1}]}
/** Every stretch there is, in the order you run them. `lap` is metres from the door at the first point of its path. */
export const stops = ORDER.map((id, i) => ({id, i, ...ABOUT[id], ...glance(id)}))
export const stop = id => stops.find(s => s.id === id)
/** Metres from the door, for a place on one stretch. */
export const lapAt = (stop, s) => stop.lap + s
/** The time of morning. Away at half past five and a bit, 6:11 a kilometre, at the timber bridge by 6:12. */
export const clock = metres => { const t = 332.5 + metres / 1000 * 6.182; return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} am` }
export const km = metres => (metres / 1000).toFixed(2) + ' km'

/**
 * Who has which sign. The friend you ran most with comes early, yours comes near the end once you are through the paperbark tunnel, and
 * the narrator has the last one before the door. Everyone else keeps the same place whoever is running, regulars spread evenly round.
 */
const TUNNEL = 7330 - 66 + 186 // where the tunnel ends, in metres from the door
export function seats(people, me, mate, teller) {
  const all = stops.flatMap(t => t.signs.map((g, i) => ({stop: t, i, lap: t.lap + g.s, person: null}))).sort((a, b) => a.lap - b.lap)
  if (!all.length) return all
  const give = (seat, p) => { if (seat && p && !seat.person && !all.some(q => q.person === p)) seat.person = p }
  give(all.at(-1), teller === me ? mate : teller); const free = all.filter(q => !q.person), late = free.find(q => q.lap > TUNNEL) ?? free.at(-1)
  give(late, me); give(all.find(q => !q.person), mate)
  // Deal the rest out like cards, busiest first, one stretch after another.
  const rest = people.filter(p => !all.some(q => q.person === p)).sort((a, b) => b.runs - a.runs || a.name.localeCompare(b.name)), piles = stops.map(t => all.filter(q => q.stop === t && !q.person))
  for (let k = 0; rest.length && piles.some(p => p.length); k++) { const pile = piles[k % piles.length]; if (pile.length) pile.shift().person = rest.shift() }
  if (rest.length) console.info(`${rest.length} more people than signs`)
  return all.filter(q => q.person)
}

const KEY = 'lap-progress', store = {get(k) { try { return localStorage.getItem(k) } catch { return null } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { /* private window */ } }}
export {store}
export const saved = name => { try { const p = JSON.parse(store.get(KEY)); return p && p.who === name && stop(p.stop) ? p : null } catch { return null } }
export const keep = p => store.set(KEY, p && JSON.stringify(p))
