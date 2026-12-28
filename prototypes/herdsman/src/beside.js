/** The text of a file that lies beside the page. A failed look is tried again, because a phone on a path may lose its signal for a moment. */
export async function fetched(name, tag, tries = 4) {
  for (let k = 0; ; k++) try { const r = await fetch(new URL('world/' + name + tag, document.baseURI)); if (!r.ok) throw new Error(r.status + ' for ' + name); return await r.text() } catch (e) { if (k >= tries) throw e; await new Promise(r => setTimeout(r, 400 * 2 ** k)) }
}
