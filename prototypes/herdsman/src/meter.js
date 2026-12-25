// How fast the picture is, for whoever wants to know: a small readout, and a flight over the heaviest places of the lap that ends in a few lines to
// copy and send. Both are switched on in the map panel. While they are off nothing is timed and nothing is drawn.
import {$, el, press} from './dom.js'

/** The places that are heaviest to draw, from `node tools/load.mjs views`: metres round the lap, and which way to look. */
const WORST = [[320, 0], [820, 0], [2020, 0], [3620, 0], [5220, 180], [5620, 180], [5720, 0], [6420, 0], [7220, 0], [7820, 0]], EACH = 2.4
const middle = (a, k = .5) => [...a].sort((p, q) => p - q)[Math.min(a.length - 1, Math.floor(a.length * k))] ?? 0, n1 = v => v.toFixed(1)
export class Meter {
  /** `game` is what it needs of the page: {pacer, world, busy(), hop(...), back(), hold(on)}. */
  constructor(game) {
    this.game = game; this.live = false; this.ms = []; this.own = []; this.at = 0
    const a = this.button = press('', () => this.show(!this.live), 'plain switch'), b = press('Speed test', () => this.test(), 'plain'), name = el('span', 'Frame rate'); name.append(el('small', 'In the corner of the screen')); a.setAttribute('role', 'switch'); a.setAttribute('aria-checked', false); a.append(name, el('i')); b.id = 'speed'; $('set').querySelector('.switches').append(a, b)
    this.box = el('p', null, 'readout'); this.box.id = 'readout'; this.box.hidden = true; document.body.append(this.box)
  }
  show(on) { this.live = on; this.box.hidden = !on; this.button.setAttribute('aria-checked', on); this.ms.length = this.own.length = 0; this.seconds = []; this.at = 0; this.box.textContent = '…' }
  /** Called after each frame while the readout is on: milliseconds since the last one, and how many of them were our own work. */
  frame(ms, own) {
    this.ms.push(ms); this.own.push(own); if ((this.at += ms) < 1000) return; const {pacer, world} = this.game, s = world.stats(), {x, y} = world.steady.size, now = this.ms.length / this.at * 1000
    this.seconds.push(now); if (this.seconds.length > 10) this.seconds.shift()
    this.box.textContent = `${now.toFixed(0)} a second, worst ${Math.min(...this.seconds).toFixed(0)}, screen ${(1000 / pacer.tick).toFixed(0)}\n${n1(middle(this.own))} ms our own, longest ${n1(Math.max(...this.own))}\n${x} × ${y}, step ${pacer.level}\n${s.calls} calls, ${(s.triangles / 1e6).toFixed(2)} million triangles`; this.ms.length = this.own.length = 0; this.at = 0
  }
  /** Flies past the ten places at a fixed quality, then says how it went. */
  async test() {
    const {game} = this, {pacer} = game; if (this.testing || game.busy()) return; this.testing = true; const {world} = game, was = pacer.level, seen = [], {W, stage} = world, frame = () => new Promise(requestAnimationFrame)
    $('log').hidden = $('set').hidden = true; pacer.fixed = true; pacer.set(0)
    const bar = el('p', 'Speed test: 30 seconds.', 'readout'); document.body.append(bar); const shown = this.live; this.show(false)
    try {
      for (const [i, [s, turn]] of WORST.entries()) {
        const [x, z] = W.trail.at(s); if (!await game.hop(`Speed test, ${i + 1} of ${WORST.length}`, `${(s / 1000).toFixed(1)} km`, x, z, () => {})) break; game.hold(true)
        // The page has put the eye back with the runner, so the ground is laid once more for here.
        world.camera.position.set(x, W.floor(x, z) + 1.64, z); world.aim(W.trail.heading(s + 3) + turn / 57.2958, -.03); await world.bring(x, z); world.settle()
        const ms = [], own = []; let t = performance.now(), gone = 0, calls = 0, tri = 0; const b = stage.bunch, first = t; b?.show?.(true); b?.place?.(s, null, 4)
        for (let k = 0; performance.now() - first < EACH * 1000 || k < 12; k++) {
          const now = await frame(), dt = Math.min(.05, Math.max(0, (now - t) / 1000)); if (k > 3) ms.push(now - t); t = now; if (document.hidden) continue; const w0 = performance.now(); gone += dt * 5; world.U.time.value += dt
          const [px, pz] = W.trail.at(s + gone); world.camera.position.set(px, W.floor(px, pz) + 1.64, pz); const yaw = W.trail.heading(s + gone + 3) + turn / 57.2958; world.aim(yaw, -.03); b?.tell?.({dt, how: 'run', s: s + gone, v: 5, eye: world.camera.position, yaw}); world.render(dt); own.push(performance.now() - w0); const q = world.stats(); calls = Math.max(calls, q.calls); tri = Math.max(tri, q.triangles)
        }
        seen.push({s, turn, ms, own, calls, tri})
      }
    } finally { pacer.fixed = false; pacer.set(was); pacer.rest(); game.hold(false); bar.remove(); this.testing = false; if (shown) this.show(true) }
    const {x, y} = world.steady.full, all = seen.flatMap(p => p.ms), text = [`Herdsman Lake speed test`, `Screen ${innerWidth} x ${innerHeight}, ratio ${devicePixelRatio}, ${(1000 / pacer.own).toFixed(0)} a second. Drawn at ${x} x ${y}, step in use ${was}.`, `All: middle ${n1(middle(all))} ms, worst 5% over ${n1(middle(all, .95))} ms.`,
      ...seen.map(p => `${(p.s / 1000).toFixed(1)} km${p.turn ? ' back' : ''}: ${n1(middle(p.ms))} / ${n1(middle(p.ms, .95))} ms, own ${n1(middle(p.own))}, ${p.calls} calls, ${(p.tri / 1e6).toFixed(2)} M`), navigator.userAgent].join('\n')
    this.report(text); this.last = text; game.back(); return text
  }
  report(text) {
    const box = el('div', null, 'report'), t = el('textarea'), note = press('Copy', async () => { t.select(); try { await navigator.clipboard.writeText(text) } catch { document.execCommand('copy') } note.textContent = 'Copied' }, 'main'); t.value = text; t.readOnly = true; t.rows = 10; t.setAttribute('aria-label', 'What the speed test found')
    const row = el('div', null, 'row'); row.append(note, press('Close', () => box.remove(), 'plain')); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Speed test'); box.append(t, row); document.body.append(box); note.focus({preventScroll: true})
  }
}
