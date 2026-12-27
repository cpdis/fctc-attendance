// Printed boards: the signs on the corner of the warehouse, the name painted across the lane, stickers, and print for the things inside.
// The artwork is one picture, private/signs.webp, drawn by private/signs/art.mjs. It carries real business names, so it stays out of git.
// Without it every board is still there, in its own colour and with nothing on it.
//
//   board('ekion')                → {u0, v0, u1, v1, wide, high, tone}: its corners in the picture (v runs down) and its real size in metres.
//                                   A material of your own can sample `tex.signs` there; the picture is sRGB, so square it up to light first.
//   const B = new Boards().map(y) → a kit for boards, placed in map metres like Kit, with heights counted from `y`
//   B.add('ekion', x, y, z, {turn, lean, wide, thick, back})
//                                   its lower left corner as you face it. turn 0 faces +z, turn π/2 faces +x; `lean` tips the top back.
//                                   `wide` rescales it, `thick` is the sheet (3 mm unless told), `back` the colour of its edges and back.
//   B.mesh(tex)                   → one mesh, lit like the wall it hangs on
import * as THREE from 'three'
import {OUT, material} from '../light.js'
import {Kit, VERTEX} from './kit.js'
import {ATLAS, SIZE} from './atlas-signs.js'

/** How wide each one is in life, in metres, and the colour it is painted under the print. */
const LIFE = {
  bright: [1.67, [.45, .70, .74]], ekion: [1.11, [.80, .82, .80]], notice: [.30, [.80, .81, .80]], pink: [.83, [.80, .60, .62]], filament: [.58, [.82, .83, .82]], mannino: [11.2, [.62, .56, .44]],
  nitro: [.60, [.55, .02, .03]], raspberry: [.36, [.55, .02, .10]], sack: [.55, [.62, .57, .42]], plate: [.15, [.55, .56, .55]], door: [.13, [.78, .78, .75]], bin: [.13, [.60, .64, .58]], carton: [.40, [.45, .27, .11]], gas: [.46, [.045, .20, .175]], park: [1, [.78, .78, .77]], picto: [.42, [.11, .085, .07]]
}
export function board(name) {
  const [x, y, w, h] = ATLAS[name], [wide, tone] = LIFE[name]
  return {u0: x / SIZE, v0: y / SIZE, u1: (x + w) / SIZE, v1: (y + h) / SIZE, wide, high: wide * h / w * (name === 'bright' ? 1 : name === 'filament' ? 1.006 : 1), tone}
}
const PLAIN = 0, PRINT = 1, RIBBED = 2, INK = 3
export class Boards {
  constructor() { this.K = new Kit() }
  map(y) { this.K.map(y); return this }
  add(name, x, y, z, {turn = 0, lean = 0, wide, thick = .003, back = [.55, .56, .55]} = {}) {
    const {K} = this, b = board(name), W = wide ?? b.wide, H = b.high * W / b.wide, c = Math.cos(turn), s = Math.sin(turn), l = Math.sin(lean), t = Math.cos(lean)
    const at = (u, v, d) => [x + c * u + s * (d * t - v * l), y + v * t + d * l, z - s * u + c * (d * t - v * l)], n = [s * t, l, c * t], o = K.p.length / 3
    for (const [u, v, q, r] of [[0, 0, b.u0, b.v1], [W, 0, b.u1, b.v1], [W, H, b.u1, b.v0], [0, H, b.u0, b.v0]]) K.put(at(u, v, thick), n, b.tone, q, r, PRINT); K.i.push(o, o + 1, o + 2, o, o + 2, o + 3)
    if (thick) { const f = [at(0, 0, 0), at(W, 0, 0), at(W, H, 0), at(0, H, 0)], g = [at(0, 0, thick), at(W, 0, thick), at(W, H, thick), at(0, H, thick)]; for (let i = 0; i < 4; i++) K.face([f[i], f[(i + 1) % 4], g[(i + 1) % 4], g[i]], back, PLAIN); K.face([f[1], f[0], f[3], f[2]], back, PLAIN) }
    return this
  }
  /** The name painted on a wall of ribbed sheets that faces +z: the whole wall from (x0, y0) to (x1, y1), with the picture's left end at `x` and its foot at `y`. */
  painted(name, x0, y0, x1, y1, z, x, y) {
    const {K} = this, b = board(name), o = K.p.length / 3, u = p => b.u0 + (p - x) / b.wide * (b.u1 - b.u0), v = q => b.v1 - (q - y) / b.high * (b.v1 - b.v0)
    for (const [p, q] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) K.put([p, q, z], [0, 0, 1], [p, q, 0], u(p), v(q), RIBBED); K.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this
  }
  /** Ink alone, stencilled round something that stands upright: a radius of `r` about (x, z), with the middle of the word facing `turn`. */
  wrap(name, x, y, z, r, turn) {
    const {K} = this, b = board(name), half = b.wide / r / 2, N = 12; for (let i = 0; i <= N; i++) {
      const t = i / N, a = turn + half * (t * 2 - 1), s = Math.sin(a), c = Math.cos(a), o = K.p.length / 3; for (const j of [0, 1]) K.put([x + s * r, y + j * b.high, z + c * r], [s, 0, c], b.tone, b.u0 + (b.u1 - b.u0) * t, j ? b.v0 : b.v1, INK); if (i) K.i.push(o - 2, o, o + 1, o - 2, o + 1, o - 1)
    } return this
  }
  mesh(tex) { return new THREE.Mesh(this.K.geometry(), boardMaterial(tex?.signs)) }
}
const box = name => { const {u0, v0, u1, v1} = board(name); return `vec4(${[u0, v0, u1, v1].map(v => v.toFixed(5)).join()})` }
/** Print on a flat sheet, a little faded, with dust along the lower edge and the runs that rain leaves. */
export const boardMaterial = picture => material({
  side: THREE.DoubleSide, alphaToCoverage: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, uniforms: {tSign: {value: picture ?? null}, signs: {value: picture ? 1 : 0}}, vertex: VERTEX,
  fragment: /* glsl */`in vec3 vP,vN,vC;in vec2 vU;in float vA;flat in float vK;uniform sampler2D tSign;uniform float signs;
  void main(){float cover=1.;vec3 v=normalize(cameraPosition-vP),n=normalize(vN),a=vC;if(dot(n,v)<0.)n=-n;
    float big=texture(tNoise,vP.xy*.31+vP.z*.17).a,small=texture(tNoise,(vP.xy+vP.zy)*1.7).r,run=texture(tNoise,vec2((vP.x+vP.z)*2.3,vP.y*.16)).g,gloss=.04;
    if(vK>2.5){cover=signs>.5?smoothstep(.10,.55,1.-texture(tSign,vU,-.6).r)*(.72+.4*small):0.;if(cover<.1)discard;gloss=.5;}
    else if(vK>1.5){ // the sheets of the box across the lane, with brown paint on them
      const vec3 CREAM=vec3(.62,.56,.44);const vec4 B=${box('mannino')};vec2 q=clamp(vU,B.xy+.002,B.zw-.002);float p=.0762,f=smoothstep(.45,.18,fwidth(vC.x)/p),s=vC.x/p*6.2832,lap=hash1(vec2(floor(vC.x/.762),3.)),r=vnoise(vec2(vC.x*7.,vC.y*.35));
      vec3 t=signs>.5?texture(tSign,q,-.5).rgb:vec3(1.);float ink=1.-smoothstep(.36,.96,t.g);a=mix(CREAM,vec3(.105,.052,.038)*(.85+.4*small),ink*(.90+.10*smoothstep(.2,.5,small)));
      n=normalize(n+vec3(cos(s)*.75*f,0.,0.));a*=mix(.88,.72+.30*sin(s),f)*(.88+.16*lap)*(.80+.34*r);a=mix(a,a*vec3(.78,.70,.62),smoothstep(.62,.9,big+.2*r)*.5);gloss=.22;}
    else if(vK>.5){
      if(signs>.5){vec3 t=texture(tSign,vU,-.6).rgb;a=t*t*(t*.31+.69)*.86;} // from sRGB
      float dirt=smoothstep(.55,.95,big*.7+run*.45);a*=.93+.10*small;a=mix(a,a*vec3(.80,.77,.72),dirt*.55);a=mix(a,vec3(dot(a,vec3(.3,.6,.1))),.05);gloss=.35;}
    else a*=.9+.2*small;
    vec3 col=shade(a,n,vP,1.,0.,gloss);${OUT}outColor.a=min(1.,cover);}`
})
