// Where the ground comes from. The lap itself travels in the page; the ground lies beside it in files of its own, because all of it is too much for one page.
import lap from '../data/lap.json'
const kept = new Map(), base = typeof document === 'undefined' ? '' : document.baseURI, tag = typeof TILES === 'undefined' ? '' : TILES // `TILES` comes from tools/site.mjs: new ground has a new address, so a browser may keep the old for good
/** The text of one file of the ground. A failed look is tried again, because a phone on a path may lose its signal for a moment. */
export async function get(i, j, tries = 4) {
  const key = `r_${i}_${j}.json`, text = globalThis.WORLD?.[key] ?? kept.get(key); if (text) return text
  for (let k = 0; ; k++) try { const r = await fetch(new URL('world/' + key + tag, base)); if (!r.ok) throw new Error(r.status + ' for ' + key); const t = await r.text(); kept.set(key, t); return t } catch (e) { if (k >= tries) throw e; await new Promise(r => setTimeout(r, 400 * 2 ** k)) }
}
export {lap}
