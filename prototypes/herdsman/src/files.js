// Where the ground comes from. The lap itself travels in the page; the ground lies beside it in files of its own, because all of it is too much for one page.
import lap from '../data/lap.json'
import opening from '../data/opening.json'
import {fetched} from './beside.js'
/** Which squares somebody has had a use for, in that order. */
export const used = new Set()
const asked = new Map(), tag = typeof TILES === 'undefined' ? '' : TILES // `TILES` comes from tools/site.mjs: new ground has a new address, so a browser may keep the old for good
/** The text of one square of the ground. It is fetched once, however many ask for it, and whether or not it has come yet. */
export function get(i, j, tell) {
  const key = `r_${i}_${j}.json`; if (!tell) used.add(key); const here = globalThis.WORLD?.[key]; if (here) return Promise.resolve(here); if (asked.has(key)) return asked.get(key)
  const text = fetched(key, tag, undefined, tell); asked.set(key, text); text.catch(() => asked.delete(key)); return text
}
/** Asks at once for every square that the start is going to need, in that order, so that nothing waits for them one after the other. data/opening.json has them, with their sizes: `node tools/load.mjs start --write` makes it. */
export function fetchOpening(tell) { const list = JSON.parse(opening), all = list.reduce((s, f) => s + f[2], 0); let got = 0; tell(0, all); return Promise.all(list.map(([i, j]) => get(i, j, n => tell(got += n, all)))).then(() => tell(all, all), () => {}) }
export {lap}
