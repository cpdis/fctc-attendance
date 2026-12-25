// Whether an animal can really be seen from where you are. Leaves, posts, reeds, fences and other runners can all be in the way, and only the picture itself
// knows. So three dots, as large as a hand and never painted, are held up where the animal is, and the graphics chip says afterwards how many of them would have
// shown. The answer comes a picture or two later and nothing waits for it.
import * as THREE from 'three'

const DOTS = [[-.3, .45], [.3, .45], [0, .75]], ENOUGH = 2 // across and up, in heights of the animal; how many have to show
export class Shows {
  constructor(renderer, scene) {
    this.gl = renderer.getContext(); this.asked = new Map(); this.drawn = 0; this.time = 0; this.free = []; const {gl} = this, shape = new THREE.PlaneGeometry(1, 1)
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.RawShaderMaterial({glslVersion: THREE.GLSL3, colorWrite: false, depthWrite: false, transparent: true, uniforms: {size: {value: .1}}, vertexShader: 'precision highp float;in vec3 position;uniform mat4 modelViewMatrix,projectionMatrix;uniform float size;void main(){vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*max(size,-p.z*.0028);gl_Position=projectionMatrix*p;}', fragmentShader: 'precision highp float;out vec4 o;void main(){o=vec4(1.);}'})
      const dot = new THREE.Mesh(shape, mat); dot.frustumCulled = false; dot.visible = false; dot.renderOrder = 1e6; dot.query = gl.createQuery(); dot.state = 'idle'
      dot.onBeforeRender = () => { if (dot.state === 'up') gl.beginQuery(gl.ANY_SAMPLES_PASSED, dot.query) }; dot.onAfterRender = () => { if (dot.state === 'up') { gl.endQuery(gl.ANY_SAMPLES_PASSED); dot.state = 'sent' } }
      scene.add(dot); this.free.push(dot)
    }
  }
  /** After each picture: collects the answers. */
  update(dt) {
    const time = this.time += dt, {gl, asked} = this; this.drawn++
    for (const [t, q] of asked) {
      if (q.dots && q.dots.every(d => d.state === 'sent' && gl.getQueryParameter(d.query, gl.QUERY_RESULT_AVAILABLE))) { const n = q.dots.filter(d => gl.getQueryParameter(d.query, gl.QUERY_RESULT)).length; this.back(q); q.told = time; q.ran = n >= ENOUGH ? Math.max(0, q.ran) + 1 : Math.min(0, q.ran) - 1; if (n >= ENOUGH) q.last = time }
      if (time - q.wanted > 1) { this.back(q); asked.delete(t) }
    }
  }
  back(q) { for (const d of q.dots ?? []) { d.visible = false; d.state = 'idle'; this.free.push(d) } q.dots = null }
  /** Asks about an animal that is in the picture. Until the first answer it says no; and yes where no pictures are drawn at all, as in the tests. */
  ask(t, eye) {
    const {time, asked} = this; let q = asked.get(t); if (!q) asked.set(t, q = {ran: 0, told: -9, last: time, wanted: time, dots: null, drawn: this.drawn, times: 0}); q.wanted = time; q.times++
    if (!q.dots && time - q.told > (Math.abs(q.ran) > 1 ? .25 : .03) && this.free.length >= DOTS.length) {
      const a = t.at(), h = t.tall ?? .3, d = Math.hypot(a.x - eye.x, a.z - eye.z) || 1, x = (eye.x - a.x) / d, z = (eye.z - a.z) / d, near = Math.min(h * .7 + .1, d * .3), low = t.tall ? 0 : -.15; q.dots = this.free.splice(0, DOTS.length)
      q.dots.forEach((m, i) => { const [side, up] = DOTS[i]; m.position.set(a.x + x * near - z * side * h, a.y + low + up * h, a.z + z * near + x * side * h); m.material.uniforms.size.value = h * .22; m.visible = true; m.state = 'up' })
    }
    return q.ran >= 2 || !q.ran && this.drawn === q.drawn && q.times > 2
  }
  /** Seconds for which it has been out of sight. */
  lost(t) { const q = this.asked.get(t); return q && q.ran < 0 ? this.time - q.last : 0 }
}
