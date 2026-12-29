/** The text of a file that lies beside the page. `tell` hears of every bit that comes in, in bytes. A failed look is tried again, because a phone on a path may lose its signal for a moment. */
export async function fetched(name, tag, tries = 4, tell = null) {
  for (let k = 0; ; k++) { let got = 0; try {
    const r = await fetch(new URL('world/' + name + tag, document.baseURI)); if (!r.ok) throw new Error(r.status + ' for ' + name); if (!tell || !r.body?.getReader) return await r.text()
    const read = r.body.getReader(), words = new TextDecoder(); let text = ''; for (;;) { const {done, value} = await read.read(); if (done) return text + words.decode(); got += value.length; tell(value.length); text += words.decode(value, {stream: true}) }
  } catch (e) { if (got) tell(-got); if (k >= tries) throw e; await new Promise(r => setTimeout(r, 400 * 2 ** k)) } }
}
