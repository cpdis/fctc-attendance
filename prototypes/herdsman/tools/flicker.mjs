// Finds surfaces that lie so close together that the graphics chip cannot tell which is in front, and so shows now one, now the other.
// It takes the same still picture three times with the front plane of the view a hair further off each time. That moves nothing and paints
// nothing differently, it only rounds every depth another way: a dot that changes is a dot where two surfaces fight.
// With --sizzle it looks for the other kind: time stands still, nothing moves, and any dot that still changes from one finished picture to the next is one.
//   node tools/flicker.mjs [--sizzle] [--from=0] [--to=8124] [--step=40] [--turns=-60,0,60] [--signs=18,40] [--again=LOG] [--at=x,z,heading;x,z,heading] [--look=folder] [--page=dist/index.html]
// --again looks only at the places that an earlier run of this wrote to LOG.
// With --signs it stops that many metres before each person's sign instead, and looks at it: a board is small, so say --least=4 as well.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {serve} from './serve.mjs'
const {chromium} = createRequire(import.meta.url)('playwright'), arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d
const from = +arg('from', 0), to = +arg('to', 8124), step = +arg('step', 40), turns = arg('turns', '-60,0,60').split(',').map(Number), look = arg('look'), least = +arg('least', 12), sizzle = process.argv.includes('--sizzle')
const s = await serve(0, arg('page')), b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), p = await (await b.newContext({viewport: {width: 640, height: 480}})).newPage()
await p.addInitScript(() => { window.paused = true }); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(s.url); await p.waitForFunction(() => window.lap, null, {timeout: 120000})
await p.evaluate(async () => {
  const nap = ms => new Promise(r => setTimeout(r, ms)), {world} = lap, {steady, camera, renderer, scene} = world, T = steady.shot.constructor, M = steady.gather.constructor
  window.idle = async () => { while (lap.busy) await nap(10) }; await lap.setOut(); await idle()
  const far = new M({glslVersion: steady.gather.glslVersion, vertexShader: steady.gather.vertexShader, depthTest: false, depthWrite: false, uniforms: {deep: {value: null}, n: {value: .06}, f: {value: 9600}}, fragmentShader: 'precision highp float;uniform sampler2D deep;uniform float n,f;out vec4 o;void main(){float d=texelFetch(deep,ivec2(gl_FragCoord.xy),0).r,z=n*f/(f-d*(f-n));o=vec4(floor(z/256.)/255.,floor(mod(z,256.))/255.,fract(z),1.);}'}), flat = new T(640, 480, {depthBuffer: false})
  window.picture = (A, w, H, hit) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(w, H); for (let y = 0; y < H; y++) for (let X = 0; X < w; X++) { const a = (y * w + X) * 4, o = ((H - 1 - y) * w + X) * 4; for (let j = 0; j < 3; j++) im.data[o + j] = A[a + j] * .8; im.data[o + 3] = 255 } for (const i of hit) { const o = ((H - 1 - Math.floor(i / w)) * w + i % w) * 4; im.data[o] = 255; im.data[o + 1] = 0; im.data[o + 2] = 255 } g.putImageData(im, 0, 0); window.shot = cv.toDataURL('image/jpeg', .9) }
  /** Stands somewhere with the clock stopped, lets the picture settle, and gives back how far each dot still wanders over eight pictures. */
  window.sizzles = async (x, z, h, tilt = 0) => {
    await lap.goTo(x, z, '', h); await idle(); lap.run.tilt = tilt; for (let i = 0; i < 3; i++) lap.update(.016); world.render.fresh = true; world.settle(); const gl = renderer.getContext(), {x: w, y: H} = steady.full, t = world.U.time.value, a = new Uint8Array(w * H * 4), lo = new Uint8Array(w * H * 4).fill(255), hi = new Uint8Array(w * H * 4)
    for (let k = 0; k < 32; k++) { world.U.time.value = t; world.render(0); if (k < 24) continue; gl.readPixels(0, 0, w, H, gl.RGBA, gl.UNSIGNED_BYTE, a); for (let i = 0; i < a.length; i++) { if (a[i] < lo[i]) lo[i] = a[i]; if (a[i] > hi[i]) hi[i] = a[i] } }
    const cells = new Map(); let n = 0; const hit = []; for (let i = 0; i < w * H; i++) { const o = i * 4, m = Math.max(hi[o] - lo[o], hi[o + 1] - lo[o + 1], hi[o + 2] - lo[o + 2]); if (m < 26) continue; n++; hit.push(i); const key = `${Math.floor(i % w / 40) * 40 + 20},${H - Math.floor(i / w / 40) * 40 - 20}`; cells.set(key, (cells.get(key) ?? 0) + 1) }
    if (window.wants) window.picture(a, w, H, hit); return {n, noise: 0, spots: [...cells].sort((a, b) => b[1] - a[1]).slice(0, 5)}
  }
  window.fights = async (x, z, h, tilt = 0) => {
    await lap.goTo(x, z, '', h); await idle(); lap.run.tilt = tilt; for (let i = 0; i < 3; i++) lap.update(.016); world.render.fresh = true; world.settle(); const {width: w, height: H} = steady.size.x ? {width: steady.size.x, height: steady.size.y} : 0, shot = steady.shot, take = n => { camera.near = n; camera.updateProjectionMatrix(); renderer.setRenderTarget(shot); renderer.clear(); renderer.render(scene, camera); const a = new Uint8Array(w * H * 4); renderer.readRenderTargetPixels(shot, 0, 0, w, H, a); return a }
    const near = camera.near, A = take(near); far.uniforms.deep.value = shot.depthTexture; far.uniforms.n.value = near; steady.pass(far, flat); const D = new Uint8Array(w * H * 4); renderer.readRenderTargetPixels(flat, 0, 0, w, H, D)
    const others = [take(near * 1.0007), take(near * 1.0021)], same = take(near); let noise = 0, n = 0; const hit = [], cells = new Map(), e = camera.matrixWorld.elements, k = Math.tan(camera.fov * Math.PI / 360)
    for (let i = 0; i < w * H; i++) { const o = i * 4; if (Math.abs(A[o] - same[o]) > 20) noise++; let m = 0; for (const B of others) m = Math.max(m, Math.abs(A[o] - B[o]), Math.abs(A[o + 1] - B[o + 1]), Math.abs(A[o + 2] - B[o + 2])); if (m < 20) continue; n++; hit.push(i)
      const d = D[o] * 256 + D[o + 1] + D[o + 2] / 255, u = ((i % w + .5) / w * 2 - 1) * k * camera.aspect * d, v = ((Math.floor(i / w) + .5) / H * 2 - 1) * k * d, P = [0, 1, 2].map(j => e[12 + j] + e[j] * u + e[4 + j] * v - e[8 + j] * d), q = Math.max(1, d * .12), key = P.map(a => Math.round(a / q)).join() + ' ' + Math.round(Math.log2(d + 1)), c = cells.get(key) ?? {n: 0, d: 0, p: [0, 0, 0], m: 0}; c.n++; c.d += d; P.forEach((a, j) => { c.p[j] += a }); c.m += m; cells.set(key, c) }
    camera.near = near; camera.updateProjectionMatrix(); const spots = [...cells.values()].filter(c => c.n > 5).sort((a, b) => b.n - a.n).slice(0, 5).map(c => ({n: c.n, away: +(c.d / c.n).toFixed(1), at: c.p.map(a => +(a / c.n).toFixed(1)), by: Math.round(c.m / c.n)}))
    if (window.wants) window.picture(A, w, H, hit)
    return {n, noise, spots}
  }
})
if (look) { mkdirSync(look, {recursive: true}); await p.evaluate(() => { window.wants = true }) }
const at = arg('at'), signs = arg('signs'), views = at ? at.split(';').map(v => v.split(',').map(Number)).map(([x, z, h, t]) => ({x, z, h: h * Math.PI / 180, t: (t ?? 0) * Math.PI / 180, name: `${x},${z},${h}`})) : []
if (signs) { const boards = await p.evaluate(() => lap.world.stage.signs.map(g => ({s: g.s, x: g.centre.x, z: g.centre.z}))); for (const g of boards) for (const back of signs.split(',')) if (g.s >= from && g.s < to) views.push({m: g.s - back, to: g, t: 0, turn: 0, name: `sign at ${g.s} m, ${back} m off`}) }
const again = arg('again'); if (again) for (const [, m, t] of readFileSync(again, 'utf8').matchAll(/"view":"(\d+) m, (-?\d+)"/g)) views.push({m: +m, t: 0, turn: t * Math.PI / 180, name: `${m} m, ${t}`})
if (!at && !signs && !again) for (let m = from; m < to; m += step) for (const t of turns) views.push({m, t: 0, turn: t * Math.PI / 180, name: `${m} m, ${t}`})
let bad = 0; for (const v of views) {
  if (v.m !== undefined) Object.assign(v, await p.evaluate(([m, t, to]) => { const {trail} = lap.world.W ?? lap.world.stage.W, [x, z] = trail.at(m); return {x, z, h: to ? Math.atan2(to.x - x, z - to.z) : trail.heading(m) + t} }, [v.m, v.turn, v.to]))
  const r = await p.evaluate(([v, f]) => window[f](v.x, v.z, v.h, v.t), [v, sizzle ? 'sizzles' : 'fights']); if (r.n < least) continue; bad++; console.log(JSON.stringify({view: v.name, dots: r.n, noise: r.noise, spots: r.spots})); if (look) writeFileSync(`${look}/${v.name.replace(/[ ,]+/g, '_')}.jpg`, Buffer.from((await p.evaluate(() => window.shot)).split(',')[1], 'base64'))
}
console.log(views.length, 'views,', bad, 'with a fight'); await b.close(); s.close()
