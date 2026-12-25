// Smooth shapes with a colour at each vertex: signs, creatures, runners and Pop's things.
import * as THREE from 'three'
import {material, OUT} from './light.js'

export class Solid {
  constructor() { this.p = []; this.c = []; this.b = []; this.i = []; this.bone = 0 }
  /** Rings along a line. Each ring is [x, y, z, half width, half height, colour?]. */
  loft(rings, sides, colour, {caps = true, side = [1, 0, 0]} = {}) {
    const P = rings.map(r => new THREE.Vector3(r[0], r[1], r[2])), S = new THREE.Vector3(...side), o = this.p.length / 3
    rings.forEach((r, k) => {
      const t = P[Math.min(k + 1, P.length - 1)].clone().sub(P[Math.max(k - 1, 0)]).normalize(), u = S.clone().addScaledVector(t, -S.dot(t)).normalize(), v = t.clone().cross(u), col = r[5] ?? colour
      for (let j = 0; j < sides; j++) { const a = j / sides * Math.PI * 2, c = Math.cos(a) * r[3], s = Math.sin(a) * r[4]; this.p.push(P[k].x + u.x * c + v.x * s, P[k].y + u.y * c + v.y * s, P[k].z + u.z * c + v.z * s); this.c.push(...col); this.b.push(this.bone) }
    })
    for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < sides; j++) { const a = o + k * sides + j, b = o + k * sides + (j + 1) % sides; this.i.push(a, b, b + sides, a, b + sides, a + sides) }
    if (caps) for (const k of [0, rings.length - 1]) { const c = this.p.length / 3; this.p.push(P[k].x, P[k].y, P[k].z); this.c.push(...(rings[k][5] ?? colour)); this.b.push(this.bone); for (let j = 0; j < sides; j++) { const a = o + k * sides + j, b = o + k * sides + (j + 1) % sides; k ? this.i.push(a, b, c) : this.i.push(b, a, c) } }
    return this
  }
  ball(x, y, z, rx, ry, rz, colour, n = 7, sides = 12) { const R = []; for (let k = 0; k <= n; k++) { const a = Math.PI * (.04 + .92 * k / n); R.push([x, y - Math.cos(a) * ry, z, Math.sin(a) * rx, Math.sin(a) * rz]) } return this.loft(R, sides, colour) }
  box(x, y, z, w, h, d, colour) {
    for (const [n, u, v] of [[[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) for (const s of [-1, 1]) {
      const o = this.p.length / 3, H = [w / 2, h / 2, d / 2], C = [x, y, z]
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (let i = 0; i < 3; i++) this.p.push(C[i] + H[i] * (n[i] * s + u[i] * a + v[i] * b)); this.c.push(...colour); this.b.push(this.bone) }
      this.i.push(o, o + 1, o + 2, o, o + 2, o + 3)
    }
    return this
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('bone', new THREE.Float32BufferAttribute(this.b, 1)); g.setIndex(this.i); g.computeVertexNormals(); return g }
}
export const solidMaterial = (gloss = .1, more = {}) => material({
  side: THREE.DoubleSide, vertex: 'in vec3 tone;out vec3 vP,vN,vC;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;vC=tone;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
  fragment: `in vec3 vP,vN,vC;void main(){vec3 n=normalize(vN);vec3 col=shade(vC*(.9+.2*vnoise(vP.xz*60.+vP.y*41.)),n,vP,1.,0.,${gloss.toFixed(2)});${OUT}}`, ...more
})
/** A flat picture on a surface, such as a routed board or a page. */
export const pictureMaterial = (canvas, gloss = .12) => {
  const t = new THREE.CanvasTexture(canvas); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter
  const m = material({
    // It lies a millimetre or two in front of its board, which from fifteen metres off is nearer than depths can be told apart. So it is moved up in depth too: a finger at twenty metres.
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -64,
    uniforms: {map: {value: t}}, side: THREE.DoubleSide, vertex: 'out vec3 vP,vN;out vec2 vUv;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;vUv=uv;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
    fragment: `in vec3 vP,vN;in vec2 vUv;uniform sampler2D map;void main(){vec3 a=texture(map,vUv).rgb;a=pow(a,vec3(2.2));vec3 col=shade(a,normalize(vN),vP,1.2,0.,${gloss.toFixed(2)})+a*.05;${OUT}}`
  })
  m.userData.picture = t; m.refresh = () => { t.needsUpdate = true }
  return m
}
