// Sending a sign on: the picture of it, and the link that opens the lap in front of it. Nothing leaves the page before somebody presses Send.
import {clamp} from './place.js'
import {tallyPath} from './page.js'

/** A name as it stands in a link: `alex-kr`. */
export const slug = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const home = () => (document.querySelector('link[rel=canonical]')?.href ?? 'https://fctc.fun/2026wrapped').replace(/\/$/, '')
export const linkTo = p => `${home()}/${slug(p.call)}`
/** Whose sign the address asks for, if anybody's. */
export const asked = people => { let h = ''; try { h = slug(decodeURIComponent(location.hash.slice(1))) } catch { /* not a name */ } return h && people.find(p => slug(p.call) === h) || null }

/** The board where it stands, with the lake round it, `w` by `h` dots. `side` is how far you step to one side of it, in metres, and `part` how much of the width the board takes. */
export function portrait(world, board, w, h, {side = .5, part = .66, takes = 16} = {}) {
  const {renderer, camera, stage} = world, was = {ratio: renderer.getPixelRatio(), fov: camera.fov, p: camera.position.clone(), yaw: world.yaw, w: innerWidth, h: innerHeight}, away = stage.bunch.list.map(r => [r.mesh, r.mesh.visible])
  world.resize(w, h, 1); camera.fov = 34; camera.updateProjectionMatrix(); const {p} = board.view(w / h, 34, {cx: .5, cy: .5, w: part / .9}), n = board.normal, c = board.centre, aim = c.clone(); p.x += n.z * side; p.z -= n.x * side; p.y += .10; aim.y += .02
  const d = aim.sub(p); camera.position.copy(p); world.aim(Math.atan2(d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))); for (const [m] of away) m.visible = false; const lamp = board.face.material.uniforms.lamp, lit = lamp.value; lamp.value = .34; world.settle(takes)
  const out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d').drawImage(renderer.domElement, 0, 0, w, h); lamp.value = lit; for (const [m, v] of away) m.visible = v; camera.fov = was.fov; camera.position.copy(was.p); return out
}
const lines = (g, text, wide) => { const out = ['']; for (const w of text.split(' ')) { const next = out.at(-1) ? out.at(-1) + ' ' + w : w; if (g.measureText(next).width <= wide) out[out.length - 1] = next; else out.push(w) } return out }
/** The card for the phone: the picture, what was said at the sign, the year in strokes, and where all this is to be found. */
export function postcard(photo, person, note, teller) {
  const W = 1080, B = 44, c = document.createElement('canvas'), g = c.getContext('2d'), ink = '#1d2f52', hand = s => `${s}px "Reenie Beanie"`, print = s => `700 ${s}px "National Park", sans-serif`, wide = W - B * 2, tall = Math.round(wide * photo.height / photo.width)
  let size = 74, text; const said = `“${note}”`; do { size -= 2; g.font = hand(size); text = lines(g, said, wide - 40) } while (size > 46 && text.length > 3)
  const step = size * .92, below = 40 + text.length * step + 50, year = 118; c.width = W; c.height = Math.round(B + tall + below + year + 96)
  g.fillStyle = '#f6f0e2'; g.fillRect(0, 0, W, c.height); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,70,40,${.015 + .02 * (i * .618 % 1)})`; g.fillRect(i * 7919 % W, i * 104729 % c.height, 2 + i % 3, 1 + i % 2) }
  g.drawImage(photo, B, B, wide, tall); let y = B + tall + 40 + size * .62; g.fillStyle = ink; g.font = hand(size); g.textBaseline = 'alphabetic'; for (const t of text) { g.fillText(t, B + 12, y); y += step } g.font = hand(48); g.textAlign = 'right'; g.fillText(teller, W - B - 12, y - step + 46); g.textAlign = 'left'
  // Every Wednesday at the lake, counted as in the logbook.
  y = B + tall + below; const n = person.lake, groups = Math.ceil(n / 5), k = clamp((wide - 24) / Math.max(1, groups) / 46, .7, 1.5); g.lineWidth = 3.4 / k; g.lineCap = 'round'; g.strokeStyle = ink; for (let i = 0; i < groups; i++) { g.save(); g.translate(B + 12 + i * 46 * k, y); g.scale(k, k); g.stroke(new Path2D(tallyPath(n, i))); g.restore() }
  g.fillStyle = '#6a5a44'; g.font = print(27); g.fillText(n ? `${n} Wednesday${n === 1 ? '' : 's'} at the lake in 2026` : `${person.runs} runs in 2026`, B + 12, y + (n ? 34 * k + 40 : 40)); g.fillStyle = '#d03a68'; g.textAlign = 'right'; g.fillText(home().replace(/^https?:\/\//, ''), W - B - 12, c.height - 44); g.textAlign = 'left'; g.fillStyle = ink; g.fillText('The Wednesday Lap', B + 12, c.height - 44); return c
}
/** A picture as a file, made beforehand: a phone opens its share sheet only if that is asked for in the very moment of the tap. */
export const file = (c, name) => { const url = c.toDataURL('image/jpeg', .9); return {url, file: new File([Uint8Array.from(atob(url.split(',')[1]), q => q.charCodeAt(0))], name, {type: 'image/jpeg'})} }
export const canSend = f => { try { return !!navigator.canShare?.({files: [f]}) } catch { return false } }
/** Hands something to the phone's own share sheet. Gives back 'sent', 'stopped', 'copied' or 'no'. */
export async function send(what) {
  try { if (navigator.share && (!what.files || navigator.canShare?.({files: what.files}))) { await navigator.share(what); return 'sent' } } catch (e) { if (e.name === 'AbortError') return 'stopped' }
  if (what.url) try { await navigator.clipboard.writeText(what.url); return 'copied' } catch { /* not allowed here */ } return 'no'
}
