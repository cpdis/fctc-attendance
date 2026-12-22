// Draws every tree on the stretch with level of detail chosen by distance.
import * as THREE from 'three'
import {canopy, height, pathDistance, random, trail, hide} from './world.js'
import {material, OUT, U} from './light.js'
import {meshes, skeleton} from './grow.js'

const PLACE = /* glsl */`
in vec4 iA;in vec3 iB;in float shade;out vec3 vP,vN;out vec2 vUv;out float vS,vT;
void place(float sway){
  float c=cos(iA.w),s=sin(iA.w);vec3 p=position*vec3(iB.x,iB.x,iB.x);vec3 q=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c),n=normal;
  vN=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);vP=q+iA.xyz;
  float b=sway*smoothstep(1.5,9.,position.y);vP.xz+=vec2(sin(time*.9+iA.x*.4+position.y*.3),cos(time*.7+iA.z*.4))*b*.035;
  vP+=sway*vec3(sin(time*2.3+position.x*3.+iA.z),sin(time*2.9+position.z*4.),cos(time*2.1+position.y*3.))*.012;
  vUv=uv;vS=shade;vT=iB.y;
}`
export const barkMaterial = (map, normal, tint, sat = 1, gloss = .05) => material({
  uniforms: {map: {value: map}, nmap: {value: normal}, tint: {value: new THREE.Vector3(...tint)}, sat: {value: sat}},
  vertex: `${PLACE}\nvoid main(){place(.4);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: `in vec3 vP,vN;in vec2 vUv;in float vS,vT;uniform sampler2D map,nmap;uniform vec3 tint;uniform float sat;
  void main(){if(vP.y<clipY)discard;
    vec3 n=normalize(vN),t=normalize(cross(vec3(0,1,0)+n.yzx*.01,n)),b=cross(n,t);
    vec3 m=texture(nmap,vUv*vec2(1.,1.35)).xyz*2.-1.;n=normalize(n+(t*m.x+b*m.y)*.9);
    vec3 alb=texture(map,vUv*vec2(1.,1.35)).rgb;alb*=alb;alb*=.62+1.1*dot(alb,vec3(.6,.9,.5));alb=mix(vec3(dot(alb,vec3(.3,.5,.2))),alb,sat)*tint*(.74+.52*vT);
    alb=mix(alb*vec3(.42,.38,.33),alb,smoothstep(-.05,.9,vP.y));
    vec3 col=shade(alb,n,vP,min(vS,1.),0.,${gloss.toFixed(2)});${OUT}}`,
  side: THREE.DoubleSide
})
export const leafMaterial = map => material({
  uniforms: {map: {value: map}},
  vertex: `${PLACE}\nvoid main(){place(1.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: `in vec3 vP,vN;in vec2 vUv;in float vS,vT;uniform sampler2D map;
  void main(){if(vP.y<clipY)discard;
    vec4 t=texture(map,vUv);vec2 q=vUv*2048.;float lod=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));
    // Close leaves have crisp edges. Farther ones thin out into a veil, as needles do.
    float a=clamp((t.a-.45)/max(fwidth(t.a),.08)+.5,0.,1.);a=mix(a,t.a*1.05,smoothstep(.6,2.4,lod));a+=(hash1(gl_FragCoord.xy)-.5)*.22*step(.02,t.a)*step(a,.98);
    // Nothing hangs in the runner's face: the trail is kept trimmed to head height.
    a*=smoothstep(.7,1.9,length(vP-cameraPosition))*mix(1.,smoothstep(1.2,2.2,texture(tPlace,mapUV(vP)).r*12.75),smoothstep(3.6,2.7,vP.y));if(a<.1)discard;
    vec3 n=normalize(vN);vec3 alb=mix(vec3(dot(t.rgb,vec3(.3,.6,.1))),t.rgb,.74)*mix(vec3(.52,.62,.42),vec3(.86,.90,.56),vT);
    bool dead=vUv.x<.5&&vUv.y>.5;
    vec3 col=shade(alb,n,vP,vS,dead?.15:.75,.05);${OUT}outColor.a=a;}`,
  side: THREE.DoubleSide, alphaToCoverage: true
})
const depthVertex = `${PLACE}\nvoid main(){place(0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
export const depthMaterial = map => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: {...U, map: {value: map}}, side: THREE.DoubleSide,
  vertexShader: 'precision highp float;uniform mat4 viewMatrix,projectionMatrix;uniform float time;in vec3 position,normal;in vec2 uv;\n' + depthVertex,
  fragmentShader: `precision highp float;in vec3 vP,vN;in vec2 vUv;in float vS,vT;out vec4 o;uniform sampler2D map;void main(){${map ? 'if(texture(map,vUv).a<.5)discard;' : ''}o=vec4(1.);}`
})
export function geometry(m) {
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.n, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2)); g.setAttribute('shade', new THREE.Float32BufferAttribute(m.a, 1)); g.setIndex(m.i)
  return g
}
/** An instanced batch whose list of instances is rewritten as the view moves. */
export class Batch {
  constructor(geo, mat, max) {
    this.max = max; this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3)
    this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage)
    this.geo = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) this.geo.setAttribute(k, geo.attributes[k]); this.geo.setIndex(geo.index)
    this.geo.setAttribute('iA', this.a); this.geo.setAttribute('iB', this.b); this.geo.instanceCount = 0
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.n = 0
  }
  reset() { this.n = 0 }
  push(x, y, z, rot, scale, tint, extra = 0) { if (this.n >= this.max) return; const i = this.n++, a = this.a.array, b = this.b.array; a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = rot; b[i * 3] = scale; b[i * 3 + 1] = tint; b[i * 3 + 2] = extra }
  flush() {
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (!this.n) return
    for (const t of [this.a, this.b]) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * t.itemSize); t.needsUpdate = true }
  }
}

const PAPER = 8, GUM = 3
export class Forest {
  constructor(list, tex, scene, shadowScene, mirror) {
    const R = random(5)
    this.trees = list.map(t => {
      const k = t.kind ? PAPER + Math.floor(R() * GUM) : Math.floor(R() * PAPER)
      // Trees a few metres back lean over the trail and close above it. The nearest ones lean away, clear of runners.
      let rot = R() * 6.283
      const d = pathDistance(t.x, t.z)
      if (d < 7) { const e = .8, gx = pathDistance(t.x + e, t.z) - pathDistance(t.x - e, t.z), gz = pathDistance(t.x, t.z + e) - pathDistance(t.x, t.z - e); if (Math.hypot(gx, gz) > .1) rot = (d < 3.6 ? Math.atan2(-gz, gx) : Math.atan2(gz, -gx)) + (R() - .5) * 1.1 }
      return {...t, y: height(t.x, t.z) - .04, k, rot, s: t.h / 9.6, tint: R(), r: t.h * .6}
    })
    this.extra = [] // trees placed by hand
    const bark = [barkMaterial(tex.paperbark, tex.bark_n, [1.28, 1.26, 1.20], .28), barkMaterial(tex.gumbark, tex.bark_n, [4.3, 3.9, 3.5], .20)], leaves = leafMaterial(tex.atlas), dw = depthMaterial(), dl = depthMaterial(tex.atlas)
    this.lods = [0, 1, 2].map(l => Array.from({length: PAPER + GUM}, (_, k) => {
      const m = meshes((this.grown ??= [])[k] ??= skeleton(k < PAPER ? 0 : 1, k + 1), l), max = [60, 200, 900][l]
      const wood = geometry(m.wood), leaf = geometry(m.leaf), o = {wood: new Batch(wood, bark[k < PAPER ? 0 : 1], max), leaf: new Batch(leaf, leaves, max)}
      scene.add(o.wood.mesh, o.leaf.mesh)
      if (l) { o.sw = new Batch(wood, dw, 420); o.sl = new Batch(leaf, dl, 420); shadowScene.add(o.sw.mesh, o.sl.mesh); for (const b of [o.wood, o.leaf]) b.mesh.layers.enable(mirror) }
      return o
    }))
    this.materials = {bark, leaves, dw, dl}; this.pale = barkMaterial(tex.sand, tex.sand_n, [.74, .72, .70], .8, .1)
  }
  /** Fill the batches with what this view can see. */
  update(cam, near = 17, mid = 46) {
    const f = this.frustum ??= new THREE.Frustum(), m = this.m ??= new THREE.Matrix4(), s = this.sphere ??= new THREE.Sphere(); f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    for (const l of this.lods) for (const o of l) { o.wood.reset(); o.leaf.reset() }
    const {x, z} = cam.position
    let i = 0
    for (const t of this.trees) {
      const d = Math.hypot(t.x - x, t.z - z); s.center.set(t.x, t.h * .5, t.z); s.radius = t.r
      if (d > 115 && i++ & 1 || !f.intersectsSphere(s)) continue // deep in the wood, every second trunk is plenty
      const o = this.lods[d < near ? 0 : d < mid ? 1 : 2][t.k]; o.wood.push(t.x, t.y, t.z, t.rot, t.s, t.tint); o.leaf.push(t.x, t.y, t.z, t.rot, t.s, t.tint)
    }
    for (const l of this.lods) for (const o of l) { o.wood.flush(); o.leaf.flush() }
  }
  shade(shadow, eye) {
    for (const l of [1, 2]) for (const o of this.lods[l]) { o.sw.reset(); o.sl.reset() }
    for (const t of this.trees) { const u = shadow.reaches(t.x, t.z, 4); if (!u) continue; const o = this.lods[Math.hypot(t.x - eye.x, t.z - eye.z) < 20 ? 1 : 2][t.k]; o.sw.push(t.x, t.y, t.z, t.rot, t.s, t.tint); o.sl.push(t.x, t.y, t.z, t.rot, t.s, t.tint) }
    for (const l of [1, 2]) for (const o of this.lods[l]) { o.sw.flush(); o.sl.flush() }
  }
}
