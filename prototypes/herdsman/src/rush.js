// What hangs in the morning air and flies past you where the ground goes by fast: midges off the lake, dust, fluff from the reeds. Each has its place in the
// world and you run through them. The faster you go the longer the streak it leaves in the picture, as it would on film.
import * as THREE from 'three'
import {OUT, material} from './light.js'
import {random, smooth} from './world.js'

const MOST = 130, BOX = [11, 3, 24]
export class Rush {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2), R = random(77); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, q.attributes[k]); g.setIndex(q.index)
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(Float32Array.from({length: MOST * 4}, R), 4)); g.instanceCount = 0; this.way = new THREE.Vector4(); this.last = new THREE.Vector3(1e6, 0, 0)
    this.mesh = new THREE.Mesh(g, material({transparent: true, depthWrite: false, uniforms: {way: {value: this.way}},
      vertex: `in vec4 iA;uniform vec4 way;out vec3 vP;out vec2 vUv;flat out float vA;void main(){const vec3 B=vec3(${BOX.map(v => v.toFixed(1)).join()});float t=time*(.5+iA.w);
        vec3 p=iA.xyz*B+vec3(sin(t+iA.y*40.),sin(t*1.7+iA.x*50.)*.4,cos(t*1.3+iA.w*30.))*.25,d=mod(p-cameraPosition+B*.5,B)-B*.5;d.y=iA.y*B.y-1.15;vP=cameraPosition+d;
        vec3 a=(viewMatrix*vec4(vP,1.)).xyz,b=(viewMatrix*vec4(vP+way.xyz*.026,1.)).xyz;float l=length(d),size=.0035+.005*iA.w*iA.w;vUv=position.xy;
        vA=way.w*smoothstep(1.,2.6,l)*smoothstep(11.5,7.,l)*(.35+.65*iA.w);if(vA<.01||a.z>-.4||b.z>-.4){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec2 s=a.xy/-a.z,e=b.xy/-b.z,o=e-s;float n=length(o);o=n>1e-5?o/n:vec2(1.,0.);vec3 m=position.x<0.?a:b;float w=max(size,-m.z*pix*.9);vA*=mix(.5,1.,size/w);m.xy+=(o*position.x+vec2(-o.y,o.x)*position.y)*w;gl_Position=projectionMatrix*vec4(m,1.);}`,
      fragment: `in vec3 vP;in vec2 vUv;flat in float vA;void main(){vec3 v=normalize(vP-cameraPosition);vec3 col=horizon*.62+zenith*.3+sunCol*(.02+.16*pow(max(dot(v,sun),0.),6.));${OUT}outColor.a=vA*.42*(1.-vUv.y*vUv.y)*smoothstep(1.,.5,abs(vUv.x));}`}))
    this.mesh.name = 'rush'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; scene.add(this.mesh)
  }
  /** `p` is where your eyes are, `v` how many metres of ground go by in a second, `on` whether it may show at all. */
  step(dt, p, v, on) {
    const k = on ? smooth(10, 20, v) : 0, {last, way} = this; if (dt > 0) { const x = (p.x - last.x) / dt, z = (p.z - last.z) / dt; if (Math.hypot(x, z) < 40) way.set(x, 0, z, k); else way.w = 0; last.copy(p) } this.mesh.geometry.instanceCount = way.w > .01 ? MOST : 0
  }
}
