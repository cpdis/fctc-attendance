// Grass, painted once at the start (src/paint.js): a square of it seen from above for the ground, and strips of it seen from the side that stand on the ground as cards.
// The pictures hold no colour. R is light and dark (its square root), G how far each blade has gone to straw, and B how high it lies.
// The colour is worked out from the place, in the same way for the ground and for what stands on it, so one runs into the other.
import * as THREE from 'three'
import {SIZE} from './place.js'
import {rank} from './sow.js'
import {LOW_SUN, material} from './light.js'

export const TONE = /* glsl */`
// How dry the grass is at a spot, from 0 to 1. Patches a few metres wide, and a dry line along the worn edge of the path.
float dryAt(vec2 p,float d,float lawn){return clamp(dry+(texture(tNoise,p*.0171+.2).a-.42)*1.1+(texture(tNoise,p*.061).g-.5)*.34+.22*smoothstep(2.3,1.1,d)-.10*(1.-lawn),0.,1.);}
float dryAt(vec2 p,float d,float lawn,vec2 gx,vec2 gy){return clamp(dry+(textureGrad(tNoise,p*.0171+.2,gx*.0171,gy*.0171).a-.42)*1.1+(textureGrad(tNoise,p*.061,gx*.061,gy*.061).g-.5)*.34+.22*smoothstep(2.3,1.1,d)-.10*(1.-lawn),0.,1.);} // where not every dot asks
vec3 turfTone(float dryness,float blade,float k){return mix(mix(vec3(.078,.104,.026),vec3(.142,.168,.044),k),mix(vec3(.225,.185,.092),vec3(.330,.285,.170),k),clamp((blade-1.+dryness)/.7+.5,0.,1.));}
`
export const TILE = 1.28
/** Height of the picture in metres, for each kind. */
export const STRIP = {lawn: [1, .11], rough: [1.5, .375], long: [2, 1]}

const CARD = /* glsl */`in vec4 iA,iB;out vec3 vP,vL;out vec4 vH;out vec3 vUv;flat out float vDry,vK;
${TONE}${LOW_SUN}`
/** Grass standing on edge. Each card has its turn (its rank) to sink into the ground as it gets farther off, so nothing is there one moment and gone the next. */
const cardMaterial = (map, [long, high], {from, reach, wind, wide, lawn, foot = .5, thru = null, round = 'sqrt(1.-e)', rise = 0, lean = '.25'}) => here(material({
  lit: true, side: THREE.DoubleSide, alphaToCoverage: true, uniforms: {map: {value: map}},
  vertex: `${CARD}void main(){float c=cos(iA.w),s=sin(iA.w),d=distance(iA.xz,cameraPosition.xz),rank=fract(iB.y*7.77),keep=from_/max(from_,d*sparse)*1.12*smoothstep(reach_,reach_*.55,d);
    float k=smoothstep(rank,rank+.12,keep),w=iB.x*${wide.toFixed(2)},x=position.x*w;if(k<=.002){gl_Position=vec4(2.,2.,2.,1.);return;}
    float h=${high.toFixed(3)}*iB.x*(.75+.5*fract(iB.y*3.1))*k;vP=iA.xyz+vec3(x*c,x*iB.w+position.y*h+${rise.toFixed(3)}*k*smoothstep(13.,6.,d),-x*s);
    vP.xz+=vec2(sin(time*1.7+iA.x*.8+iA.z*.3),cos(time*1.3+iA.z*.7))*position.y*h*${wind.toFixed(3)};
    vUv=vec3(iB.y*13.7+position.x*${(wide / long).toFixed(3)}*(fract(iB.y*5.3)<.5?-1.:1.),position.y,position.x*2.);vK=.25+.5*fract(iB.y*17.1);
    float path=texture(tPlace,mapUV(vP)).r*12.75;vDry=${lawn === null ? 'iB.z' : `dryAt(iA.xz,path,${lawn.toFixed(1)})`};
    vec3 n=normalize(vec3(s*${lean},1.,c*${lean})),v=normalize(cameraPosition-vP);float ao=mix(${foot.toFixed(2)},1.,position.y),su=sunlight1(vP+vec3(0.,.04,0.))*mix(${foot.toFixed(2)},1.,position.y);
    ${thru === null ? 'vec2 low=lowSun();' : ''}vL=lightOn(n,v,skyShare(vP,n,ao,${((thru ?? 0) * .6).toFixed(2)})${thru === null ? '*low.x' : ''},ao${thru === null ? '*low.x' : ''},su${thru === null ? '*low.y' : ''},${(thru ?? 0).toFixed(2)})+${thru === null ? 'throughGrass(v,su)+' : ''}lamps(vP,n,.6)*ao;vH=hazeAt(vP);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`.replaceAll('from_', from.toFixed(1)).replaceAll('reach_', reach.toFixed(1)),
  fragment: `in vec3 vP,vL;in vec4 vH;in vec3 vUv;flat in float vDry,vK;uniform sampler2D map;${TONE}void main(){
    // A card is a tuft: its blades are shorter toward both ends, so no straight side shows.
    float e=vUv.z*vUv.z,up=vUv.y/max(.02,${round});vec4 t=texture(map,vec2(vUv.x,1.-up));float a=clamp((t.a-.42)/max(fwidth(t.a),.16)+.5,0.,1.);a=max(a,t.a*.9*smoothstep(.02,.2,fwidth(vUv.x)*8.)*step(up,1.))*smoothstep(.0,.05,up-.13*t.g*t.g)*mix(1.,smoothstep(.28,.52,t.a),smoothstep(.0007,.0022,fwidth(vUv.x)));if(a<.10)discard; // a lone stalk thinner than a dot would stand over the water as grey steps: farther off only what is thick shows
    vec3 alb=turfTone(vDry,t.g,vK)*t.r*t.r*2.;outColor=vec4(film(mix(alb*vL,vH.rgb,vH.a)),a);}`
}))
/** Where you are. Plants know their place only within the square that the maps repeat over, so each looks for the spot that is nearest to you. */
export const eye = {value: new THREE.Vector3()}
const HERE = /* glsl */`in vec4 iP;in vec2 iQ;uniform vec3 eye;vec4 iA,iB;
void here(){vec2 p=iP.xy/128.;p+=${SIZE}.*floor((eye.xz-p)/${SIZE}.+.5);iA=vec4(p.x,iP.z*.002-4.,p.y,floor(iQ.x/256.)*.0245437);iB=vec4(mod(iQ.x,256.)*.01,iP.w/65535.,floor(iQ.y/256.)/255.,(mod(iQ.y,256.)-128.)/96.);}`
/** Makes a material that expects iA (place and turn) and iB (size, own number, tone, slope) read them from the six small numbers that src/sow.js writes. */
export const here = m => { m.vertexShader = m.vertexShader.replace('in vec4 iA,iB;', HERE).replace('void main(){', 'void main(){here();'); m.uniforms.eye = eye; return m }
/** A shape with room for `max` plants. `words` is where they are written, three to a plant. */
export function many(geo, mat, max) {
  const g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.instanceCount = 0
  const a = new Uint16Array(max * 6), b = new THREE.InstancedInterleavedBuffer(a, 6); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iQ', new THREE.InterleavedBufferAttribute(b, 2, 4))
  const mesh = new THREE.Mesh(g, mat), range = {start: 0, count: 0}; mesh.matrixAutoUpdate = false
  return {g, mesh, max, words: new Uint32Array(a.buffer), n: 0, sent() { g.instanceCount = this.n; mesh.visible = this.n > 0; if (!this.n) return; range.count = this.n * 6; b.updateRanges.length = 0; b.updateRanges.push(range); b.needsUpdate = true }}
}
const MOST = 8192, STEPS = 128, far = new Float32Array(MOST), square = new Int32Array(MOST), whose = new Uint8Array(MOST), order = new Uint16Array(MOST), first = new Uint16Array(STEPS + 1)
/**
 * A great many small things of one sort, in one draw for each level of detail. The worker has sorted them by squares of ground, and whenever the list is
 * made afresh the squares in view are copied across whole, nearest first. Each kind sees to it that a thing is already gone, or looks the same, where its list ends.
 */
export class Swarm {
  /** `mirror` is 0, or the layer the lake reflects; `only` leaves it out of the plain view. `keep` says how many of a square still stand at some distance. */
  constructor(kind, levels, scene, {tall = 1, mirror = 0, only = false, keep = null, slack = 0, near = false} = {}) {
    this.near = near
    this.kind = kind; this.keep = keep; this.slack = slack; this.tall = tall; this.only = only; this.reach = levels.at(-1).to; this.was = new Float64Array(4).fill(1e9)
    this.levels = levels.map(({geo, mat, to, max}) => { const l = many(geo, mat, max); l.to = to; l.mesh.frustumCulled = false; if (mirror) only ? l.mesh.layers.set(mirror) : l.mesh.layers.enable(mirror); scene.add(l.mesh); return l })
  }
  /** `view` is {x, z, yaw, wide, planes, tiles, away, n}: see `lists` in src/plants.js. */
  update(view, fresh) {
    // What stands far off is asked for less often, and from a wider view, so that most steps send nothing.
    const {x, z, yaw, wide, planes: p, tiles, away} = view, k = this.slack, was = this.was, turn = Math.abs(was[2] - yaw) % 6.28319
    if (k && !fresh && Math.hypot(was[0] - x, was[1] - z) < k && Math.min(turn, 6.28319 - turn) < k * .05 && Math.abs(was[3] - wide) < .01) return; was[0] = x; was[1] = z; was[2] = yaw; was[3] = wide
    const reach = this.reach, up = this.only ? -1 : 1, tall = this.tall, keep = this.keep, levels = this.levels, scale = (STEPS - 1) / reach; let n = 0
    for (const l of levels) { l.n = 0; l.end = typeof l.to === 'function' ? l.to() : l.to } first.fill(0)
    for (let i = 0; i < view.n; i++) {
      if (away[i] > reach + k + 1.2) continue; const own = tiles[i].sown?.[this.kind]; if (!own) continue; const q = own.squares
      for (let o = 0; o < q.length && n < MOST; o += 7) {
        const sx = q[o + 2], sy = q[o + 3] * up, sz = q[o + 4], d = Math.max(0, Math.hypot(sx - x, sz - z) - q[o + 5] - 1.2 - k); if (d >= reach) continue; const r = -q[o + 6] - tall - k * (1 + d * .055)
        if (p[0] * sx + p[1] * sy + p[2] * sz + p[3] <= r || p[4] * sx + p[5] * sy + p[6] * sz + p[7] <= r || p[8] * sx + p[9] * sy + p[10] * sz + p[11] <= r) continue
        far[n] = d; square[n] = o; whose[n] = i; first[(d * scale | 0) + 1]++; n++
      }
    }
    for (let i = 0; i < STEPS; i++) first[i + 1] += first[i]; for (let i = 0; i < n; i++) order[first[far[i] * scale | 0]++] = i // nearest first, near enough
    for (let j = 0; j < n; j++) {
      const i = order[j], d = far[i], own = tiles[whose[i]].sown[this.kind], from = own.squares[square[i]]; let m = own.squares[square[i] + 1], l = null
      if (keep) { const most = keep(d) + .02, a = own.a; let lo = 0; while (lo < m) { const c = lo + m >> 1; if (rank(a[(from + c) * 6 + 3]) < most) lo = c + 1; else m = c } }
      for (const v of levels) if (d < v.end) { l = v; if (v.n + m <= v.max) break } if (!l || !m) continue // where one level is full the next one helps out
      if (m > l.max - l.n) m = l.max - l.n; const to = l.words, src = own.words; for (let c = from * 3, o = l.n * 3, e = c + m * 3; c < e;) to[o++] = src[c++]; l.n += m
    }
    if (this.near) nearest(levels[0], x, z)
    for (const l of levels) l.sent()
  }
}
const key = new Float64Array(1024), spare = new Uint32Array(3072)
/** Puts the plants of a list in order, nearest first, so that a thick one in front hides those behind it before they are painted. */
function nearest(l, x, z) {
  const n = Math.min(l.n, 1024), w = l.words, H = SIZE / 2, off = v => v - SIZE * Math.floor((v + H) / SIZE)
  for (let i = 0; i < n; i++) { const p = w[i * 3], a = off((p & 65535) / 128 - x), b = off((p >>> 16) / 128 - z); key[i] = Math.min(4e6, (a * a + b * b) * 64 | 0) * 1024 + i }
  key.subarray(0, n).sort(); spare.set(w.subarray(0, n * 3)); for (let i = 0; i < n; i++) { const o = key[i] % 1024 * 3; w[i * 3] = spare[o]; w[i * 3 + 1] = spare[o + 1]; w[i * 3 + 2] = spare[o + 2] }
}
/** A card cut close round its tuft, for what lies over the tuft would be worked out for nothing: half of the outline from the foot to the top, across from 0 to 1 and up from 0 to 1. See `round` in cardMaterial. */
export function cardShape(half) {
  const g = new THREE.BufferGeometry(), at = [...half.map(([x, y]) => [x / 2, y]), ...half.map(([x, y]) => [-x / 2, y]).reverse()], n = at.length, idx = []; for (let i = 0; i < n / 2 - 1; i++) idx.push(n - 1 - i, i, i + 1, n - 1 - i, i + 1, n - 2 - i)
  g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap(p => [...p, 0]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(at.flatMap(() => [0, 1, 0]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(at.flatMap(([x, y]) => [x + .5, y]), 2)); g.setIndex(idx); return g
}
/** The half outlines that hold sqrt(1-x*x), and that of the long grass, which goes to a point. */
export const ROUND = [[1, 0], [1, .43], [.43, 1]], POINTED = [[1, 0], [.60, .63], [.29, 1]]
export {cardMaterial}
