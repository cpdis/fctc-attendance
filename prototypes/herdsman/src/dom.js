// Small helpers for the page itself.
export const $ = id => document.getElementById(id)
export const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e }
/** A button that does something when pressed. */
export const press = (text, act, cls) => { const b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', act); return b }
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches
/** How large the picture is. Asking the page itself makes it lay everything out again, which is too dear for every frame. */
export const win = {w: innerWidth, h: innerHeight}; addEventListener('resize', () => { win.w = innerWidth; win.h = innerHeight })
export const pause = ms => new Promise(r => setTimeout(r, ms))
/** A readout that changes while you watch it. Each figure after the first stands in a box as wide as a nought, so nothing shifts about, and the unit is set smaller. */
export const figures = (node, text) => {
  if (node.now === text) return; node.now = text; const [, n, unit] = text.match(/^([\d.,:]*)\s*(.*)$/); node.textContent = ''
  for (const [i, c] of [...n].entries()) node.append(i && /\d/.test(c) ? el('i', c) : c); if (unit) node.append(' ', el('small', unit))
}
/** A short shake in the hand, where the phone can. */
export const buzz = (...ms) => { try { navigator.vibrate?.(ms) } catch { /* not allowed here */ } }
