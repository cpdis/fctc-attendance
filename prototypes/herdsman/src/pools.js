// Puddles on the trail, for the one who goes straight through them. Nobody else's lap has any: the club's Wednesday in October was dry.
// They lie on the ground as it is, so each is laid out as soon as the ground there has come in. src/branches.js leads one line through
// every one of them and all the others round.
import * as THREE from 'three'
import {OUT, material} from './light.js'
import {clamp, floor, onDeck, random, tile, tileOf, trail} from './world.js'

const FROM = 125, TO = 330, COLS = 8, ROWS = 5, RIM = 1.42 // the first one, how far before the end the last one is, corners along and across, and how much wider than the water its wet edge is
/** Where they lie: `s` along the lap, `u` metres right of the middle of the trail, and half their length and width. The same ones every time. */
export function strew(end = trail.length) {
  const R = random(77), list = [], bend = s => Math.abs(Math.sin(trail.heading(s + 7) - trail.heading(s - 7))); for (let s = FROM; s < end - TO; s += 95 + R() * 125) {
    for (let k = 0; k < 9 && bend(s) > .12; k++) s += 6 // round a bend everybody cuts the corner, you too
    const u = (R() - .5) * .6, l = .62 + R() * .75, w = .36 + R() * .19, h = trail.heading(s), [x, z] = trail.at(s); if ([-7, 0, 7].some(d => onDeck(...trail.at(s + d), 1))) continue
    const c = Math.cos(h), q = Math.sin(h); list.push({s, u, l, w, x: x + c * u, z: z + q * u, c, q, seed: R() * 40})
  } return list
}
/** Whether a foot at a place is in one, a little in from its edge. */
export const inside = (p, x, z, more = 0) => { const dx = x - p.x, dz = z - p.z, on = dx * p.q - dz * p.c, off = dx * p.c + dz * p.q; return (on / p.l) ** 2 + (off / (p.w + more)) ** 2 < .86 }

export class Pools {
  on = false
  constructor(scene) { this.scene = scene; this.make() } // for everybody, so that nothing has to be prepared once a lap has begun
  /** Lays them out for whose lap it is, or takes them away. `branches` then finds everybody another way. */
  show(on, branches) {
    if (on === this.on) return; this.on = this.mesh.visible = on
    branches.puddles(on ? this.list : [])
  }
  /** The one under somebody's feet. Those are a hand's width to either side of where they are: `more`. */
  at(x, z, more = 0) { return this.on && this.list.find(p => Math.abs(x - p.x) < 2 && Math.abs(z - p.z) < 2 && inside(p, x, z, more)) || null }
  near(p, at) { return Math.hypot(p.x - at.x, p.z - at.z) < 12 }
  make() {
    this.list = strew(); const n = this.list.length, each = COLS * ROWS, g = this.g = new THREE.BufferGeometry(), at = this.pos = new THREE.BufferAttribute(new Float32Array(n * each * 3).fill(-99), 3), uv = new Float32Array(n * each * 3), I = []
    this.list.forEach((p, k) => { for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const v = k * each + j * COLS + i; uv.set([i / (COLS - 1) * 2 - 1, j / (ROWS - 1) * 2 - 1, p.seed], v * 3); if (i && j) I.push(v, v - COLS, v - 1, v - 1, v - COLS, v - COLS - 1) } })
    g.setAttribute('position', at); g.setAttribute('uvs', new THREE.BufferAttribute(uv, 3)); g.setIndex(I); this.mesh = new THREE.Mesh(g, water()); this.mesh.name = 'puddles'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; this.scene.add(this.mesh)
  }
  /** Lays the next ones on the ground, as far as it has come in. */
  step(x, z) {
    if (!this.on) return; for (let k = 0; k < this.list.length; k++) {
      const p = this.list[k]; if (p.laid || Math.hypot(p.x - x, p.z - z) > 130 || !tile(tileOf(p.x, p.z))) continue; p.laid = true
      for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const a = (i / (COLS - 1) * 2 - 1) * p.l * RIM, b = (j / (ROWS - 1) * 2 - 1) * p.w * RIM, X = p.x + p.q * a + p.c * b, Z = p.z - p.c * a + p.q * b; this.pos.setXYZ((k * ROWS + j) * COLS + i, X, floor(X, Z) + .008, Z) }
      this.pos.needsUpdate = true
    }
  }
}
const water = () => material({side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertex: 'in vec3 uvs;out vec3 vP,vU;void main(){vP=position;vU=uvs;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
  fragment: `in vec3 vP,vU;void main(){
    float vSky=pow(skyVis(vP),.72),l=distance(vP,cameraPosition),far=1.-smoothstep(62.,84.,l);if(far<=0.)discard;
    // An egg shape would look drawn: the edge follows the small ups and downs of the ground.
    float n=vnoise(vP.xz*2.1+vU.z)*.62+vnoise(vP.xz*5.7+vU.z)*.28+vnoise(vP.xz*17.)*.10,d=length(vU.xy)*${RIM.toFixed(2)}+(n-.5)*.8,e=max(.03,fwidth(d));
    float deep=smoothstep(1.+e,1.-e-.05,d),damp=smoothstep(1.40,1.02,d);if(damp<=0.)discard;
    vec3 v=normalize(cameraPosition-vP);float t=time*.9;vec2 q=vP.xz*9.;vec3 w=normalize(vec3((vnoise(q+vec2(t,0.))-.5)*.022,1.,(vnoise(q+vec2(7.,t))-.5)*.022)),r=reflect(-v,w);r.y=abs(r.y);
    float f=.05+.95*pow(clamp(1.-dot(w,v),0.,1.),3.);
    // What it shows is the sky, and low over that the trees that stand round it, thicker where less of the sky is open.
    float az=atan(r.x,r.z),k=(1.-vSky)*.9+.06,top=k*(.45+.75*vnoise(vec2(az*3.,3.))+.22*vnoise(vec2(az*13.,8.))+.10*vnoise(vec2(az*46.,r.y*40.)));
    vec3 up=mix(horizon*vec3(.10,.11,.07)*(.6+.9*vSky),skyBase(r),smoothstep(-.02,.03,r.y-top));
    up+=sunCol*pow(max(dot(r,sun),0.),900.)*2.*farSun(vP);vec4 h=hazeAt(vP);vec3 col=film(mix(up,h.rgb,h.a));
    float keep=mix(1.,.66,damp)*mix(1.,.72*(1.-f),deep);keep=mix(1.,keep,far);outColor=vec4(col*f*deep*far,1.-keep);}`})
