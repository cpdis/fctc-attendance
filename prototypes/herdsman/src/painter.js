// The worker that paints the pictures of src/paint.js, one after the other, and hands each over as soon as it is done.
import {PICTURES, photo} from './paint.js'
self.onmessage = async ({data: {size, litter, sand}}) => {
  try { const q = {size, litter: await photo(litter), sand: await photo(sand)}; for (const name in PICTURES) { const p = PICTURES[name](q); self.postMessage({name, p}, [p.px.buffer]) } } catch (e) { self.postMessage({lost: String(e)}) }
}
