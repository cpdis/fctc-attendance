// Works out, once, which distant trees can be seen from where. Run it again whenever the trees, the trail or the signs move:
//   node build.mjs --dev && node tools/seen.mjs dist/dev.html data/seen.bin
// From a post every 4 m along the trail and the path to the hide it draws every distant tree in its own colour, behind everything
// solid, and notes the colours that show. The page then never sends a tree that is hidden behind the others. It does the same for the
// reflection, and notes in which directions water can be seen at all. Takes some minutes. To share it out, run parts 0/3, 1/3 and 2/3
// side by side, then: node tools/seen.mjs join data/seen.bin 3
import {createRequire} from 'node:module'
import {readFileSync, unlinkSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const {chromium} = createRequire(import.meta.url)('playwright'), [page = 'dist/dev.html', out = 'data/seen.bin', share = '0/1'] = process.argv.slice(2), [part, parts] = share.split('/').map(Number)
if (page === 'join') { const all = Array.from({length: +share[0]}, (_, i) => JSON.parse(readFileSync(out + '.' + i))), whole = all[0]; whole.found = whole.found.map((_, i) => all.find(a => a.found[i]).found[i]); writeFileSync(out, pack(whole)); all.forEach((_, i) => unlinkSync(out + '.' + i)); process.exit() }
const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), tab = await browser.newPage()
tab.on('console', m => m.text().startsWith('#') ? console.log(m.text().slice(2)) : m.type() === 'error' && console.log(m.text().slice(0, 900))); tab.on('pageerror', e => console.log('error', e.message)); tab.setDefaultTimeout(0)
await tab.addInitScript(() => { window.paused = true }); await tab.goto('file://' + resolve(page)); await tab.waitForFunction(() => window.world || window.lap)
const result = await tab.evaluate(async ([part, parts]) => {
  const world = window.world ?? window.lap.world, {W, U, forest, renderer, scene, scatter} = world, {flat, still} = forest, WIDE = 1280, TALL = 400, posts = []
  for (let s = 58; s <= 566; s += 4) posts.push(W.trail.at(s)); for (let s = 0; s <= W.side.length; s += 4) posts.push(W.side.at(s)); posts.push([world.hide.eye.x, world.hide.eye.z])
  // Leaves count as solid only where they really are, and the trees being looked for count wherever a speck of them shows.
  const ids = flat.mesh.material.clone(); for (const k in flat.mesh.material.uniforms) ids.uniforms[k] = flat.mesh.material.uniforms[k]; ids.alphaToCoverage = false
  ids.vertexShader = ids.vertexShader.replace('flat out float vT,vSee;', 'flat out float vT,vSee;flat out int vId;').replace('vSee=see;', 'vSee=see;vId=gl_InstanceID+1;'); ids.fragmentShader = ids.fragmentShader.replace('flat in float vT,vSee;', 'flat in float vT,vSee;flat in int vId;').replace(/outColor=vec4\(film\(mix\(col,vH\.rgb,vH\.a\)\),al\);/, 'outColor=vec4(float(vId&255)/255.,float(vId>>8)/255.,0.,1.);')
  flat.mesh.material = still.mesh.material = ids; flat.mesh.renderOrder = still.mesh.renderOrder = 5
  const lake = world.lake.mesh, WATER = 65535; lake.material = ids.clone(); lake.material.vertexShader = 'precision highp float;uniform mat4 viewMatrix,projectionMatrix;in vec3 position;void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}'; lake.material.fragmentShader = 'precision highp float;out vec4 o;void main(){o=vec4(1.);}'; lake.renderOrder = 6
  scene.traverse(o => { if (!o.isMesh || o === flat.mesh || o === still.mesh || o === lake) return; const m = o.material; if (m.transparent && o !== world.lake.mesh) o.visible = false; m.colorWrite = false; if (m.alphaToCoverage) { m.alphaToCoverage = false; m.fragmentShader = m.fragmentShader.replace('if(a<.12)discard', 'if(a<.6)discard').replace('if(vA<.06)discard', 'if(vA<.7)discard'); m.needsUpdate = true } })
  const here = world.scatter.beds[0].list[0].mesh.parent; for (const g of [...scene.children]) if (!g.isMesh && g !== here) g.visible = false // everybody and everything that moves
  const Target = world.target.constructor, rt = new Target(WIDE, TALL, {generateMipmaps: false, minFilter: 1003, magFilter: 1003}), px = new Uint8Array(WIDE * TALL * 4), n = forest.trees.length, found = [], count = new Uint32Array(65536), cam = world.camera.clone()
  const water = (x, z) => { for (let a = 0; a < 6.28; a += .4) for (let d = 0; d < 86; d += 6) if (W.wet(x + Math.sin(a) * d, z - Math.cos(a) * d) < 0) return true; return false }
  renderer.setClearColor(0, 1); const t0 = performance.now()
  for (let i = 0; i < posts.length; i++) {
    if (i % parts !== part) { found.push(null); continue }
    const [x, z] = posts[i], sets = [[], []], way = new Uint32Array(16), hfov = Math.tan(Math.PI / 4), y = W.floor(x, z) + 1.64
    for (const under of water(x, z) ? [0, 1] : [0]) {
      count.fill(0); lake.visible = !under
      for (let f = 0; f < 4; f++) {
      cam.fov = 2 * Math.atan(TALL / WIDE) * 180 / Math.PI + 1; cam.aspect = WIDE / TALL; cam.near = .1; cam.far = 1400; cam.position.set(x, under ? -y : y, z); cam.rotation.set(.05, f * Math.PI / 2, 0, 'YXZ'); cam.layers.set(under); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
      forest.update(cam); for (const b of [flat, still]) { b.reset(); for (const t of forest.trees) b.push(t.x, t.y, t.z, t.rot, t.s, t.tint, t.k); b.flush() } scatter.update(cam)
      U.pix.value = 2 / WIDE; U.reflecting.value = under; U.clipY.value = under ? .02 : -99
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, WIDE, TALL, px)
      for (let k = 0; k < px.length; k += 4) { const id = px[k] + px[k + 1] * 256; if (!id) continue; if (id < WATER) count[id]++; else { const yaw = Math.atan(((k / 4 % WIDE) / WIDE * 2 - 1) * hfov) - f * Math.PI / 2; way[Math.floor(((yaw / Math.PI / 2) % 1 + 1) % 1 * 16)]++ } }
      }
      // A speck of a few hundredths of a degree is no loss. The reflection is smaller and rippled, so it needs still less.
      for (let t = 0; t < n; t++) if (count[t + 1] >= (under ? 25 : 5)) sets[under].push(t)
    }
    found.push({sets, water: way.reduce((s, c, k) => s | (c > 12 ? 1 << k : 0), 0)}); if (i % 10 < parts) console.log('# post ' + i + ' of ' + posts.length + ', trees ' + sets.map(s => s.length) + ', water ' + found[i].water.toString(2) + ', ' + Math.round((performance.now() - t0) / 1000) + ' s')
  }
  return {n, sum: forest.sum, posts, found}
}, [part, parts]); await browser.close()
writeFileSync(out + (parts > 1 ? '.' + part : ''), parts > 1 ? JSON.stringify(result) : pack(result))
function pack({n, sum, posts, found}) {
  const row = Math.ceil(n / 8), P = posts.length, b = Buffer.alloc(12 + P * (10 + row * 2)); [n, sum, P].forEach((v, i) => b.writeUInt32LE(v, i * 4))
  posts.forEach(([x, z], i) => { b.writeFloatLE(x, 12 + i * 8); b.writeFloatLE(z, 16 + i * 8); b.writeUInt16LE(found[i].water, 12 + P * 8 + i * 2); found[i].sets.forEach((set, k) => { for (const t of set) b[12 + P * 10 + (i * 2 + k) * row + (t >> 3)] |= 1 << (t & 7) }) }); return b
}
