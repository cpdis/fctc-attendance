// Where the ground comes from. The lap itself travels in the page; the ground lies beside it in files of its own, because all of it is too much for one page.
import lap from '../data/lap.json'
import {fetched} from './beside.js'
const kept = new Map(), tag = typeof TILES === 'undefined' ? '' : TILES // `TILES` comes from tools/site.mjs: new ground has a new address, so a browser may keep the old for good
/** The text of one square of the ground, fetched once. */
export async function get(i, j, tries) {
  const key = `r_${i}_${j}.json`, text = globalThis.WORLD?.[key] ?? kept.get(key); if (text) return text
  const t = await fetched(key, tag, tries); kept.set(key, t); return t
}
export {lap}
