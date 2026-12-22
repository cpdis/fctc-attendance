// Small helpers for the page itself.
export const $ = id => document.getElementById(id)
export const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e }
/** A button that does something when pressed. */
export const press = (text, act, cls) => { const b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', act); return b }
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches
export const pause = ms => new Promise(r => setTimeout(r, ms))
