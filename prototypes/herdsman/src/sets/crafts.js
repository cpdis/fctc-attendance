// Fences, posts and rails: long thin things that must stay calm at any distance.
import * as THREE from 'three'
import {material, OUT} from '../light.js'

/** Straight pieces, each with a middle line. Seen from far off a piece is drawn a little thicker and fainter, so it fades out instead of glittering. */
export class Rails {
  constructor() { this.p = []; this.o = []; this.n = []; this.c = []; this.l = []; this.i = []; this.k = 0 }
  /** From a to b, `w` across and `t` deep. Four sides make sawn timber, more make a round pole. */
  piece(a, b, w, t, colour, {up = [0, 1, 0], sides = 4, cap = true} = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), z = B.clone().sub(A), L = z.length(); z.normalize()
    const u = new THREE.Vector3(...up); if (Math.abs(u.dot(z)) > .98) u.set(1, 0, 0); const y = u.addScaledVector(z, -z.dot(u)).normalize(), x = y.clone().cross(z), k = this.k++ * 7.31 % 50, square = sides === 4
    const put = (at, off, n, l) => { this.p.push(at.x, at.y, at.z); this.o.push(off.x, off.y, off.z); this.n.push(n.x, n.y, n.z); this.c.push(...colour); this.l.push(k + l) }
    const rim = Array.from({length: sides}, (_, i) => { const q = (i + (square ? .5 : 0)) / sides * Math.PI * 2, f = square ? Math.SQRT1_2 : .5; return x.clone().multiplyScalar(Math.cos(q) * w * f).addScaledVector(y, Math.sin(q) * t * f) })
    for (let i = 0; i < sides; i++) {
      const a0 = rim[i], a1 = rim[(i + 1) % sides], flat = a0.clone().add(a1).normalize(), o = this.p.length / 3, n0 = square ? flat : a0.clone().normalize(), n1 = square ? flat : a1.clone().normalize()
      put(A, a0, n0, 0); put(A, a1, n1, 0); put(B, a1, n1, L); put(B, a0, n0, L); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3)
    }
    if (cap) for (const [e, s, l] of [[A, -1, 0], [B, 1, L]]) { const o = this.p.length / 3, n = z.clone().multiplyScalar(s); for (const r of rim) put(e, r, n, l); for (let i = 2; i < sides; i++) this.i.push(o, o + i - 1, o + i) }
    return this
  }
  /** A pole that bends, given as points. */
  bend(points, w, colour, sides = 6) { for (let i = 1; i < points.length; i++) this.piece(points[i - 1], points[i], w, w, colour, {sides, cap: i === 1 || i === points.length - 1}); return this }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['off', this.o, 3], ['normal', this.n, 3], ['tone', this.c, 3], ['along', this.l, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i); return g }
  get empty() { return !this.i.length }
}
export const railMaterial = (gloss = .08, grain = 1) => material({
  side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: `in vec3 off,tone;in float along;out vec3 vP,vN,vC,vO;out float vA,vL;
    void main(){vec3 c=(modelMatrix*vec4(position,1.)).xyz,o=mat3(modelMatrix)*off;float k=max(1.,distance(c,cameraPosition)*pix*.62/max(length(o),1e-4));vP=c+o*k;vA=1./k;vN=mat3(modelMatrix)*normal;vC=tone;vO=off;vL=along;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: `in vec3 vP,vN,vC,vO;in float vA,vL;void main(){if(vP.y<clipY||vA<.07)discard;float d=distance(vP,cameraPosition),near=smoothstep(16.,4.,d);vec3 n=normalize(vN);
    float g=mix(.5,vnoise(vec2(dot(vO,vec3(121.,103.,117.)),vL*3.)),near*${grain.toFixed(2)}),b=vnoise(vec2(vL*1.3,floor(vL)*.7));vec3 a=vC*(.72+.34*b+.26*g);
    vec3 col=shade(a,normalize(n+(g-.5)*.25*n.zxy*near),vP,1.,0.,${gloss.toFixed(2)});${OUT}outColor.a=min(1.,vA*1.05);}`
})
