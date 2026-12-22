// Grass, painted once at load: a square of it seen from above for the ground, and strips of it seen from the side that stand on the ground as cards.
// The pictures hold no colour. R is light and dark (its square root), G how far each blade has gone to straw, and B how high it lies.
// The colour is worked out from the place, in the same way for the ground and for what stands on it, so one runs into the other.
import * as THREE from 'three'
import {HALF, clamp, lerp, random, smooth} from './world.js'
import {material} from './light.js'

export const TONE = /* glsl */`
// How dry the grass is at a spot, from 0 to 1. Patches a few metres wide, and a dry line along the worn edge of the path.
float dryAt(vec2 p,float d,float lawn){return clamp(dry+(texture(tNoise,p*.0171+.2).a-.42)*1.1+(texture(tNoise,p*.061).g-.5)*.34+.22*smoothstep(2.3,1.1,d)-.10*(1.-lawn),0.,1.);}
vec3 turfTone(float dryness,float blade,float k){return mix(mix(vec3(.078,.104,.026),vec3(.142,.168,.044),k),mix(vec3(.225,.185,.092),vec3(.330,.285,.170),k),clamp((blade-1.+dryness)/.7+.5,0.,1.));}
`
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: true}); g.lineCap = 'round'; return g }
const ink = (r, g, b, a = 1) => `rgba(${Math.round(clamp(Math.sqrt(Math.max(0, r))) * 255)},${Math.round(clamp(g) * 255)},${Math.round(clamp(b) * 255)},${a})`
function picture(px, w, h, tile) {
  const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.wrapT = tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.generateMipmaps = true
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = tile ? 8 : 4; t.needsUpdate = true; return t
}
export const TILE = 1.28
/** Grass from above, 1.28 m across. Alpha holds something else that is as fine: the stones in a sealed path, or loose on the ground. */
export function turfAbove(size = 1024) {
  const g = sheet(size, size), R = random(401), m = size / TILE, around = (x, y, r, f) => { for (const a of [0, x < r ? size : x > size - r ? -size : 0]) for (const b of [0, y < r ? size : y > size - r ? -size : 0]) { f(x + a, y + b); if (!b) break } }
  g.fillStyle = ink(.10, .8, .05); g.fillRect(0, 0, size, size)
  // Thatch at the bottom, then blades, longer and lighter toward the top. They lean in tufts, not each its own way.
  const lay = (n, len, wide, light, dryness, high) => { for (let i = 0; i < n; i++) {
    const x = R() * size, y = R() * size, a = Math.sin(x / size * 12.566 + 1) * 1.6 + Math.cos(y / size * 12.566) * 1.9 + (R() - .5) * 4.4, l = m * len * (.5 + R()), bend = (R() - .5) * l * .3, sh = light * (.55 + R() * .9), dx = Math.cos(a) * l, dy = Math.sin(a) * l, w = m * wide * (.7 + R() * .6), q = dryness(R())
    around(x, y, l + 4, (x, y) => { g.lineWidth = w; g.strokeStyle = ink(sh, q, high); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx * .5 - dy / l * bend, y + dy * .5 + dx / l * bend, x + dx, y + dy); g.stroke(); if (w > 2 && sh > .4) { g.lineWidth = w * .35; g.strokeStyle = ink(sh * 1.5, q, high + .05); g.stroke() } })
  } }
  lay(7600, .026, .0024, .22, v => .55 + v * .45, .18); lay(9000, .024, .0027, .36, v => v, .42); lay(8000, .027, .0029, .60, v => v * .95, .66); lay(3600, .031, .0031, .92, v => v * .9, .9)
  const px = new Uint8Array(g.getImageData(0, 0, size, size).data.buffer)
  // Light and dark are evened out, so the average is known and the far grass comes out the colour it should.
  let s = 0; for (let i = 0; i < px.length; i += 4) s += (px[i] / 255) ** 2; s = Math.sqrt(.5 / (s / (size * size))); for (let i = 0; i < px.length; i += 4) px[i] = Math.min(255, px[i] * s)
  // Stones of 4 to 12 mm, each its own shade, with dark binder between them.
  const near = new Float32Array(size * size).fill(9), tone = new Uint8Array(size * size)
  for (let i = 0; i < 26000; i++) { const r = m * (.0020 + R() * R() * .0042), x = R() * size, y = R() * size, v = 70 + R() * 185, e = .7 + R() * .6; for (let b = Math.floor(-r); b <= r; b++) for (let a = Math.floor(-r); a <= r; a++) { const q = Math.hypot(a * e, b / e) / r, k = ((y + b + size) % size | 0) * size + ((x + a + size) % size | 0); if (q < 1 && q < near[k]) { near[k] = q; tone[k] = v * (1.08 - .5 * q * q) } } }
  for (let i = 0; i < near.length; i++) px[i * 4 + 3] = near[i] > 1 ? 34 : Math.min(255, tone[i])
  return picture(px, size, size, true)
}
/** A strip of grass from the side, `long` metres of it to a repeat. Every card shows some other part. */
function strip(w, h, long, seed, root, paint) {
  const g = sheet(w, h), R = random(seed), m = w / long
  paint((x, tall, lean, wide, light, dryness, curl = 0, seeds = 0) => {
    x *= w; tall *= m; lean *= tall; wide *= m; const top = h - tall, tx = x + lean, ty = top + Math.abs(lean) * .25 + curl * tall, mx = x + lean * .22, my = h - tall * (.62 + curl * .4)
    for (const o of [0, -w, w]) { if (x + o + Math.abs(lean) + wide * 4 < 0 || x + o - Math.abs(lean) - wide * 4 > w) continue
      const q = g.createLinearGradient(0, h, 0, Math.min(ty, h - 4)); q.addColorStop(0, ink(light * root, dryness * .8 + .15, 0)); q.addColorStop(.45, ink(light * .62, dryness, .5)); q.addColorStop(1, ink(light * 1.12, dryness, 1)); g.fillStyle = q
      g.beginPath(); g.moveTo(x + o - wide / 2, h + 1); g.quadraticCurveTo(mx + o - wide * .55, my, tx + o, ty); g.quadraticCurveTo(mx + o + wide * .55, my, x + o + wide / 2, h + 1); g.fill()
      for (let k = 0; k < seeds; k++) { const t = k / seeds, sx = lerp(tx, mx, t * .34) + o, sy = lerp(ty, my, t * .34), s = (k % 2 ? 1 : -1) * wide * (.8 + t); g.strokeStyle = ink(light * (1.15 - .3 * t), .85, 1); g.lineWidth = Math.max(1.2, wide * .5); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + s, sy - wide * 1.6); g.stroke() }
    }
  }, R)
  const im = g.getImageData(0, 0, w, h).data, px = new Uint8Array(im.buffer)
  // Behind the blades lies the average of their row, so nothing dark shows round them when they are small.
  let last = [80, 110, 60], sum = 0, n = 0; for (let y = h - 1; y >= 0; y--) { let s = [0, 0, 0], c = 0; for (let x = 0; x < w; x++) { const k = (y * w + x) * 4; if (px[k + 3] > 150) { for (let i = 0; i < 3; i++) s[i] += px[k + i]; c++; sum += (px[k] / 255) ** 2; n++ } } if (c > 6) last = s.map(v => v / c); for (let x = 0; x < w; x++) { const k = (y * w + x) * 4, a = px[k + 3] / 255; if (a < 1) for (let i = 0; i < 3; i++) px[k + i] = a > .04 ? lerp(last[i], px[k + i], a) : last[i]; if (y < 2) px[k + 3] = 0 } }
  const s = Math.sqrt(.5 / (sum / n)); for (let i = 0; i < px.length; i += 4) px[i] = Math.min(255, px[i] * s)
  return picture(px, w, h, false)
}
/** Height of the picture in metres, for each kind. */
export const STRIP = {lawn: [1, .11], rough: [1.5, .375], long: [2, 1]}
export const strips = () => ({
  lawn: strip(1024, 112, 1, 411, .55, (blade, R) => { for (let i = 0; i < 620; i++) { const b = i / 620; blade(R(), .026 + R() * .040 * (1.1 - .4 * b) + (R() < .05 ? .022 : 0), (R() - .5) * 1.5, .0030 + R() * .0022, .35 + b * .6 + R() * .25, R(), R() * .12) } }),
  rough: strip(1024, 256, 1.5, 412, .48, (blade, R) => { for (let i = 0; i < 560; i++) { const b = i / 560, t = .10 + R() * .22 * (1.15 - .5 * b); blade(R(), t, (R() - .5) * 1.5, .0036 + R() * .003, .3 + b * .65 + R() * .25, R(), R() * .25, R() < .05 ? 7 : 0) } }),
  long: strip(1024, 512, 2, 413, .30, (blade, R) => { for (let i = 0; i < 620; i++) { const b = i / 620, tall = R() < .3, t = tall ? .60 + R() * .32 : (.28 + R() * .42) * (1.15 - .4 * b); blade(R(), t, (R() - .5) * (tall ? .8 : 1.35), .0036 + R() * .0034, .3 + b * .65 + R() * .25, R(), tall ? R() * .10 : R() * .28, tall ? 12 : 0) } for (let i = 0; i < 330; i++) blade(R(), .05 + R() * R() * .30, (R() - .5) * 2.4, .0038 + R() * .003, .55 + R() * .5, R(), R() * .4) })
})

const CARD = /* glsl */`in vec4 iA,iB;out vec3 vP,vL;out vec4 vH;out vec3 vUv;flat out float vDry,vK;
${TONE}`
/** Grass standing on edge. Each card has its turn (its rank) to sink into the ground as it gets farther off, so nothing is there one moment and gone the next. */
const cardMaterial = (map, [long, high], {from, reach, wind, wide, lawn, foot = .5, thru = null, round = 'sqrt(1.-e)'}) => material({
  lit: true, side: THREE.DoubleSide, alphaToCoverage: true, uniforms: {map: {value: map}},
  vertex: `${CARD}void main(){float c=cos(iA.w),s=sin(iA.w),d=distance(iA.xz,cameraPosition.xz),rank=fract(iB.y*7.77),keep=from_/max(from_,d)*1.12*smoothstep(reach_,reach_*.55,d);
    float k=smoothstep(rank,rank+.12,keep),w=iB.x*${wide.toFixed(2)},x=position.x*w;if(k<=.002){gl_Position=vec4(2.,2.,2.,1.);return;}
    float h=${high.toFixed(3)}*iB.x*(.75+.5*fract(iB.y*3.1))*k;vP=iA.xyz+vec3(x*c,x*iB.w+position.y*h,-x*s);
    vP.xz+=vec2(sin(time*1.7+iA.x*.8+iA.z*.3),cos(time*1.3+iA.z*.7))*position.y*h*${wind.toFixed(3)};
    vUv=vec3(iB.y*13.7+position.x*${(wide / long).toFixed(3)}*(fract(iB.y*5.3)<.5?-1.:1.),position.y,position.x*2.);vK=.25+.5*fract(iB.y*17.1);
    float path=texture(tPlace,mapUV(vP)).r*12.75;vDry=${lawn === null ? 'iB.z' : `dryAt(iA.xz,path,${lawn.toFixed(1)})`};
    vec3 n=normalize(vec3(s*.25,1.,c*.25)),v=normalize(cameraPosition-vP);float ao=mix(${foot.toFixed(2)},1.,position.y),su=sunlight1(vP+vec3(0.,.04,0.))*mix(${foot.toFixed(2)},1.,position.y);
    vL=lightOn(n,v,skyShare(vP,n,ao,${((thru ?? 0) * .6).toFixed(2)}),ao,su,${(thru ?? 0).toFixed(2)})+${thru === null ? 'throughGrass(v,su)+' : ''}lamps(vP,n,.6)*ao;vH=hazeAt(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`.replaceAll('from_', from.toFixed(1)).replaceAll('reach_', reach.toFixed(1)),
  fragment: `in vec3 vP,vL;in vec4 vH;in vec3 vUv;flat in float vDry,vK;uniform sampler2D map;${TONE}void main(){if(vP.y<clipY)discard;
    // A card is a tuft: its blades are shorter toward both ends, so no straight side shows.
    float e=vUv.z*vUv.z,up=vUv.y/max(.02,${round});vec4 t=texture(map,vec2(vUv.x,1.-up));float a=clamp((t.a-.42)/max(fwidth(t.a),.16)+.5,0.,1.);a=max(a,t.a*.9*smoothstep(.02,.2,fwidth(vUv.x)*8.)*step(up,1.))*smoothstep(.0,.05,up-.13*t.g*t.g);if(a<.10)discard;
    vec3 alb=turfTone(vDry,t.g,vK)*t.r*t.r*2.;outColor=vec4(film(mix(alb*vL,vH.rgb,vH.a)),a);}`
})
/**
 * A great many small things of one sort, in one draw for each level of detail. They are kept sorted by squares of ground, and whenever the list is made
 * afresh the squares in view are copied across whole, nearest first. Each kind sees to it that a thing is already gone, or looks the same, where its list ends.
 */
export class Swarm {
  constructor(points, levels, scene, {square = 6, tall = 1, layer = 0, keep = null, slack = 0} = {}) {
    this.keep = keep; this.slack = slack; const rank = p => p[5] * 7.77 % 1, N = this.n = points.length, sort = new Map(); for (const p of points) { const k = Math.floor((p[0] + HALF) / square) * 1000 + Math.floor((p[2] + HALF) / square); sort.get(k)?.push(p) ?? sort.set(k, [p]) }
    this.a = new Float32Array(N * 4); this.b = new Float32Array(N * 4); this.rank = new Float32Array(N); this.squares = []; let n = 0
    for (const ps of sort.values()) { let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const from = n; if (keep) ps.sort((a, b) => rank(a) - rank(b)); for (const p of ps) { this.rank[n] = rank(p); this.a.set(p.slice(0, 4), n * 4); this.b.set([p[4], p[5], p[6] ?? 0, p[7] ?? 0], n * 4); n++; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]) } } const x = (lo[0] + hi[0]) / 2, z = (lo[2] + hi[2]) / 2; this.squares.push({from, n: n - from, x, y: (lo[1] + hi[1]) / 2, z, r: Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2, R: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + tall, d: 0}) }
    this.reach = levels.at(-1).to; this.levels = levels.map(({geo, mat, to, max = N}) => {
      max = Math.min(max, N); const g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4)
      for (const t of [a, b]) t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', a); g.setAttribute('iB', b); g.instanceCount = 0; const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; if (layer) mesh.layers.enable(layer); if (N) scene.add(mesh); return {to, max, a, b, g, mesh, n: 0}
    })
  }
  update(cam, planes) {
    // What stands far off is asked for less often, and from a wider view, so that most steps send nothing.
    const {x, z} = cam.position, k = this.slack, yaw = Math.atan2(cam.matrixWorldInverse.elements[2], cam.matrixWorldInverse.elements[10]), w = cam.projectionMatrix.elements[0], was = this.was
    if (k && was && Math.hypot(was[0] - x, was[1] - z) < k && Math.abs(Math.atan2(Math.sin(was[2] - yaw), Math.cos(was[2] - yaw))) < k * .05 && Math.abs(was[3] - w) < .01) return; this.was = [x, z, yaw, w]
    const list = this.list ??= []; list.length = 0; for (const l of this.levels) { l.n = 0; l.end = typeof l.to === 'function' ? l.to() : l.to }
    for (const s of this.squares) { s.d = Math.max(0, Math.hypot(s.x - x, s.z - z) - s.r - 1.2 - k); if (s.d < this.reach && planes.every(p => p.normal.x * s.x + p.normal.y * s.y + p.normal.z * s.z + p.constant > -s.R - k * (1 + s.d * .055))) list.push(s) }
    list.sort((a, b) => a.d - b.d)
    for (const s of list) {
      const l = this.levels.find(l => s.d < l.end); let n = s.n; if (this.keep) { const k = this.keep(s.d) + .02; let lo = 0; while (lo < n) { const m = lo + n >> 1; if (this.rank[s.from + m] < k) lo = m + 1; else n = m } } n = Math.min(n, l.max - l.n); if (n <= 0) continue
      l.a.array.set(this.a.subarray(s.from * 4, (s.from + n) * 4), l.n * 4); l.b.array.set(this.b.subarray(s.from * 4, (s.from + n) * 4), l.n * 4); l.n += n }
    for (const l of this.levels) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; if (l.n) for (const t of [l.a, l.b]) { t.clearUpdateRanges(); t.addUpdateRange(0, l.n * 4); t.needsUpdate = true } }
  }
}
export function cardShape() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g }
export {cardMaterial}
