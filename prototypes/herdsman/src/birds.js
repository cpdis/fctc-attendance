// The birds you hear round Herdsman. The songs are recordings of real ones, nine of them made beside this lake: data/recordings.json says whose they are and
// which seconds of them are used, and tools/birdsong.py cuts them out, takes the rumble off and brings them all to one loudness.
import {fetched} from './beside.js'

// How each one sings. `loud` is how far it carries, `songs` how many in a row, `rest` the seconds between them, `wet` that it sings from the reeds
// or the water, `up` that it flies over, `once` that one a stretch will do, and `seen` its name in creatures.js if that differs.
export const BIRDS = {
  magpie: {loud: 1, songs: [1, 2], rest: [3, 7]},
  wagtail: {loud: .62, songs: [1, 3], rest: [1.6, 4]},
  warbler: {loud: .85, wet: true, songs: [1, 3], rest: [.6, 2.4]},
  grassbird: {loud: .5, wet: true, songs: [2, 3], rest: [3.5, 7]},
  coot: {loud: .55, wet: true, songs: [1, 2], rest: [2, 6]},
  swamphen: {loud: .8, wet: true, songs: [1, 2], rest: [4, 9]},
  wattlebird: {loud: .85, songs: [1, 3], rest: [1.6, 4.5]},
  ringneck: {loud: .8, songs: [1, 2], rest: [2.5, 6]},
  lorikeet: {loud: .75, up: true, songs: [1, 1], rest: [1, 1]},
  corella: {loud: .7, songs: [1, 2], rest: [1.2, 4]},
  peewee: {loud: .7, songs: [1, 2], rest: [3, 7]},
  raven: {loud: .9, songs: [1, 2], rest: [3, 8]},
  dove: {loud: .45, songs: [2, 3], rest: [3, 7]},
  swan: {seen: 'swans', loud: .6, wet: true, songs: [1, 2], rest: [2.5, 6]},
  duck: {loud: .6, wet: true, songs: [1, 2], rest: [3, 7]},
  kookaburra: {once: true, loud: 1, songs: [1, 1], rest: [1, 1]}
}
/** The songs of one kind, ready to play in `c`: one stretch of sound, and where in it each song begins and how long it is, in seconds. */
export async function songs(kind, c) {
  const {cuts, mp3} = JSON.parse(await fetched(`b_${kind}.json`, typeof SONGS === 'undefined' ? '' : SONGS)) // `SONGS` comes from tools/site.mjs, like `TILES`
  return {cuts, all: await c.decodeAudioData(Uint8Array.from(atob(mp3), q => q.charCodeAt(0)).buffer), last: -1}
}
