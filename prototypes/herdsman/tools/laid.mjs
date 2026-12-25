// What has been laid or mown round the lake, every 4 m: lawn, then the lake path, then paving, as shares of a square from 0 to 15, packed. tools/beyond.py puts it into data/beyond.json,
// so that the far land has the colours of the near ground where one gives way to the other.
import {readFileSync, readdirSync} from 'node:fs'
import {zlibSync} from 'fflate'
import {COLS, ROWS, T, cloth, lawn, offDeck, pathDistance, paving, put, region, setLap, take} from '../src/place.js'
const S = 4, w = COLS * T / S, h = ROWS * T / S, out = new Uint8Array(w * h * 3), data = new URL('../data/', import.meta.url)
setLap(readFileSync(new URL('lap.json', data), 'utf8'))
for (const name of readdirSync(new URL('world/', data))) {
  const m = /^r_(\d+)_(\d+)\.json$/.exec(name); if (!m) continue; const tiles = region(+m[1], +m[2], readFileSync(new URL('world/' + name, data), 'utf8')); for (const t of tiles.values()) put(t)
  for (const t of tiles.values()) for (let j = 0; j < T; j += S) for (let i = 0; i < T; i += S) {
    let a = 0, b = 0, c = 0; for (let v = .5; v < S; v++) for (let u = .5; u < S; u++) { const x = t.x + i + u, z = t.z + j + v; a += lawn(x, z); b += pathDistance(x, z) < 1.4 && offDeck(x, z) ? 1 : 0; c += paving(x, z) < 0 && cloth(x, z) < 224 ? 1 : 0 }
    const k = (t.j * T + j) / S * w + (t.i * T + i) / S; out[k] = Math.round(a / S / S * 15); out[k + w * h] = Math.round(b / S / S * 15); out[k + 2 * w * h] = Math.round(c / S / S * 15)
  }
  for (const n of tiles.keys()) take(n)
}
process.stdout.write(Buffer.from(zlibSync(out, {level: 9})).toString('base64'))
