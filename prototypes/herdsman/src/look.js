// How the picture follows a finger. What a finger does comes in jumps, a few dots at a time, and your head has weight: so every turn is owed first and paid off
// a little in every picture. While the finger is down that is quick enough to feel tied to it. When it lifts, the turn that was under way runs out softly.
const LAG = .055, GLIDE = .24, MOST = .8 // seconds behind the finger, seconds to run out in, and the most a flick goes on for, in radians
export const PACE = 2 // the picture goes by this many times as fast as the finger: at 1 it takes five sweeps to look behind you, at 4 you fly past what you wanted to see
export class Look {
  constructor() { this.x = this.y = 0; this.over = LAG }
  /** How far you turn for one dot, in radians, in a picture `high` dots high that shows `fov` degrees from top to bottom. */
  static dot(fov, high) { return PACE * 2 * Math.tan(fov * Math.PI / 360) / high }
  /** A finger comes down: whatever was still turning stops under it. */
  hold() { this.x = this.y = 0; this.over = LAG }
  pull(x, y) { this.x += x; this.y += y }
  /** It lifts. The turn goes on as fast as it was going and dies away; a finger that had come to rest leaves nothing behind. */
  let(calm) { if (calm || this.over !== LAG) return; const k = GLIDE / LAG, q = Math.hypot(this.x, this.y) * k, s = q > MOST ? k * MOST / q : k; this.x *= s; this.y *= s; this.over = GLIDE }
  /** What to turn in this picture: [across, up], in radians. */
  step(dt) { const e = 1 - Math.exp(-dt / this.over), a = [this.x * e, this.y * e]; this.x -= a[0]; this.y -= a[1]; return a }
}
/** Turning by itself: it starts gently and arrives gently, wherever it is called to on the way. `off` is how far there is to go, `v` how fast it turns, `quick` how eager it is. Gives [how far to turn now, how fast it turns then]. */
export function drift(off, v, quick, dt) { const w = quick * 2.15, k = v - w * off, e = Math.exp(-w * dt); return [off + (k * dt - off) * e, (v - w * k * dt) * e] }
