// Small helpers for the page itself.
export const $ = id => document.getElementById(id)
export const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e }
/** A button that does something when pressed. */
export const press = (text, act, cls) => { const b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', act); return b }
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches
/** How large the picture is. Asking the page itself makes it lay everything out again, which is too dear for every frame. */
export const win = {w: innerWidth, h: innerHeight, under: 0}
/** Whether the browser's bars are glass: see the head of index.html. */
export const glass = document.documentElement.classList.contains('glass')
/** `under` is how far the picture goes on below the page, behind the bar and as far as the edge of the screen. The bars tell nobody how tall they are: the
 * page with the bars put away and a little for the home bar is enough, and it is never more than the screen has left under the clock. */
function measure() {
  win.w = innerWidth; win.h = innerHeight; if (!glass) return
  const probe = document.body.appendChild(el('div')); probe.style.cssText = 'position:absolute;visibility:hidden;height:100vh;height:100lvh'; const most = probe.offsetHeight + 80; probe.remove()
  const up = win.h > win.w, tall = up ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height) // iOS gives the screen the same way up whichever way it is held
  win.under = Math.max(0, Math.round(Math.min(most, tall - (up ? tall > 780 ? 44 : 20 : 0)) - win.h)); document.documentElement.style.setProperty('--under', win.under + 'px')
}
measure(); addEventListener('resize', measure)
addEventListener('scroll', e => { if (e.target === document || e.target === document.body) { scrollTo(0, 0); document.body.scrollTop = 0 } }, true) // what lies below the page can't be scrolled to by hand, but moving the focus could try
export const pause = ms => new Promise(r => setTimeout(r, ms))
/** A readout that changes while you watch it. Each figure after the first stands in a box as wide as a nought, so nothing shifts about, and the unit is set smaller. */
export const figures = (node, text) => {
  if (node.now === text) return; node.now = text; const [, n, unit] = text.match(/^([\d.,:]*)\s*(.*)$/); node.textContent = ''
  for (const [i, c] of [...n].entries()) node.append(i && /\d/.test(c) ? el('i', c) : c); if (unit) node.append(' ', el('small', unit))
}
/** A short shake in the hand, where the phone can. */
export const buzz = (...ms) => { try { navigator.vibrate?.(ms) } catch { /* not allowed here */ } }
