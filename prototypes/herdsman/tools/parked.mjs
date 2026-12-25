// Looks whether every parked car stands clear: of fences, walls, posts and whatever else is solid, of tree trunks, of the lines of its
// bay, of the trail and of the other cars. Fails with a list of those that do not.
//   node build.mjs --dev && node tools/parked.mjs [stretch ...]
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const {chromium} = createRequire(import.meta.url)('playwright'), names = process.argv.length > 2 ? process.argv.slice(2) : ['door', 'drain', 'hill', 'centre', 'woods', 'home']
const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}); let bad = 0
for (const name of names) {
  const tab = await browser.newPage({viewport: {width: 320, height: 200}}); tab.setDefaultTimeout(0); tab.on('pageerror', e => { bad++; console.log('error', e.message) })
  await tab.addInitScript(n => { window.stretch = n; window.paused = true }, name); await tab.goto('file://' + resolve('dist/dev.html')); await tab.waitForFunction(() => window.world || window.lap)
  const {count, found} = await tab.evaluate(() => {
    const world = window.world ?? window.lap.world, {W, scene, forest} = world, [cx, cz] = W.data.centre, cars = [], found = []; scene.updateMatrixWorld(true)
    scene.traverse(m => { for (const f of m.userData.cars ?? []) if (!f.loose) cars.push({...f, town: !m.material.uniforms.tSkin, from: m}) })
    const say = (c, what) => { const s = `${c.town ? 'town ' : ''}car at ${c.x.toFixed(1)}, ${c.z.toFixed(1)}: ${what}`; if (!found.includes(s)) found.push(s) }
    // Into the car's own measure: metres ahead, to the side and up.
    for (const c of cars) { const C = Math.cos(c.t), S = Math.sin(c.t); c.y = W.height(c.x - cx, c.z - cz); c.in = (x, y, z) => { const u = x + cx - c.x, v = z + cz - c.z; return [u * C - v * S, u * S + v * C, y - c.y] }; c.box = [[c.a, c.b], [-c.w, c.w]] }
    const cut = (poly, k, lim, way) => { const out = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], a = (p[k] - lim) * way, b = (q[k] - lim) * way; if (a >= 0) out.push(p); if (a >= 0 !== b >= 0) { const t = a / (a - b); out.push(p.map((v, j) => v + (q[j] - v) * t)) } } return out }
    const inside = (tri, c, lo, hi, more = 0) => { let p = tri; for (const [k, a, b] of [[0, c.a - more, c.b + more], [1, -c.w - more, c.w + more], [2, lo, hi]]) { p = cut(p, k, a, 1); if (p.length) p = cut(p, k, b, -1); if (!p.length) return false } return true }
    scene.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh || m.geometry.isInstancedBufferGeometry || !m.geometry.attributes.position || m.material.uniforms?.tSkin) return
      const line = m.material.transparent && m.geometry.attributes.tone; if (m.material.transparent && !line || m.material.depthWrite === false && !line) return
      const P = m.geometry.attributes.position, T = m.geometry.attributes.tone, I = m.geometry.index, n = I ? I.count : P.count, e = m.matrixWorld.elements, at = i => { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]] }
      for (let i = 0; i < n; i += 3) {
        const ids = [0, 1, 2].map(k => I ? I.getX(i + k) : i + k); if (line && T.getX(ids[0]) < .4) continue; const q = ids.map(at), x0 = Math.min(q[0][0], q[1][0], q[2][0]) + cx, x1 = Math.max(q[0][0], q[1][0], q[2][0]) + cx, z0 = Math.min(q[0][2], q[1][2], q[2][2]) + cz, z1 = Math.max(q[0][2], q[1][2], q[2][2]) + cz
        const e1 = q[1].map((v, k) => v - q[0][k]), e2 = q[2].map((v, k) => v - q[0][k]), up = e1[2] * e2[0] - e1[0] * e2[2], flat = Math.abs(up) > .8 * Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], up, e1[0] * e2[1] - e1[1] * e2[0])
        if (flat && !line) continue // ground, a drive or a verge, which may rise under a car
        for (const c of cars) {
          if (x0 > c.x + 3 || x1 < c.x - 3 || z0 > c.z + 3 || z1 < c.z - 3) continue; const l = q.map(p => c.in(...p))
          if (line) { if (inside(l, c, -.3, .3)) say(c, 'on a painted line'); continue }
          if (c.town && c.from === m && l.every(p => p[0] > c.a - .1 && p[0] < c.b + .1 && Math.abs(p[1]) < c.w + .1 && p[2] < 2.6)) continue // its own
          if (inside(l, c, .25, 1.4)) say(c, 'something solid in it, near ' + q[0].map((v, k) => (v + [cx, 0, cz][k]).toFixed(1)).join(', '))
        }
      }
    })
    for (const t of forest.trees) for (const c of cars) { const [u, v] = c.in(t.x, 0, t.z); if (u > c.a - .3 && u < c.b + .3 && Math.abs(v) < c.w + .3) say(c, `a tree in it, at ${(t.x + cx).toFixed(1)}, ${(t.z + cz).toFixed(1)}`) }
    for (let s = 0; s <= W.trail.length; s += .5) { const [x, z] = W.trail.at(s); for (const c of cars) { const [u, v] = c.in(x, 0, z); if (u > c.a - .7 && u < c.b + .7 && Math.abs(v) < c.w + .7) say(c, `on the trail at ${s} m`) } }
    const rim = c => [[c.a, -c.w], [c.b, -c.w], [c.b, c.w], [c.a, c.w]].map(([u, v]) => { const C = Math.cos(c.t), S = Math.sin(c.t); return [c.x + u * C + v * S, c.z - u * S + v * C] })
    cars.forEach((c, i) => cars.slice(0, i).forEach(o => { if (Math.hypot(c.x - o.x, c.z - o.z) > 7) return; const A = rim(c), B = rim(o), apart = [c.t, c.t + Math.PI / 2, o.t, o.t + Math.PI / 2].some(t => { const d = r => r.map(([x, z]) => x * Math.cos(t) - z * Math.sin(t)), a = d(A), b = d(B); return Math.min(...a) > Math.max(...b) + .3 || Math.min(...b) > Math.max(...a) + .3 }); if (!apart) say(c, `less than 30 cm from the car at ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`) }))
    return {count: cars.length, found}
  })
  console.log(`${name}: ${count} parked cars, ${found.length ? found.length + ' to put right' : 'all of them clear'}`); for (const f of found) console.log('  ' + f); bad += found.length; await tab.close()
}
await browser.close(); process.exit(bad ? 1 : 0)
