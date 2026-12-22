// Sky, distant tree line, the road and the workshops behind the trees.
import * as THREE from 'three'
import {clamp, data, random} from './world.js'
import {material, OUT} from './light.js'

export function sky(scene, mirror) {
  const g = new THREE.SphereGeometry(900, 40, 24), m = new THREE.Mesh(g, material({
    side: THREE.DoubleSide, depthWrite: false, vertex: 'out vec3 vP;void main(){vP=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragment: /* glsl */`in vec3 vP;void main(){vec3 d=normalize(vP);if(d.y<-.02&&clipY>-50.)discard;vec3 col=skyBase(d);
      // High, thin cloud catches the light first.
      float h=max(d.y,.02);vec2 p=d.xz/(h+.16);float c=fbm(p*vec2(.9,2.6)+vec2(time*.002,3.)),e=fbm(p*vec2(2.7,7.)+9.);float k=smoothstep(.47,.80,c*.72+e*.34)*smoothstep(.02,.16,d.y);
      float mu=max(dot(d,sun),0.);col=mix(col,cloud+glow*(.35*pow(mu,3.))+vec3(.22,.08,.05)*cloud.b*1.111*exp(-h*4.),k*.62);
      col+=sunCol*(smoothstep(.99990,.99996,dot(d,sun))*7.+pow(mu,900.)*.9);
      outColor=vec4(film(col)+(hash1(gl_FragCoord.xy)-.5)*.01,1.);}`
  })); m.renderOrder = 10; m.frustumCulled = false; m.layers.enable(mirror); scene.add(m)
}
export function treeline(scene, mirror) {
  // Heights and distances come from the canopy survey, out to 3 km, seen from the lake shore.
  const p = [], uv = [], n = [], idx = [], [cx, cz] = data.eye ?? [-30, -30], K = 4, R = random(3)
  data.horizon.forEach(([mr, d], i) => {
    const D = data.far ? clamp(d, 965, 1060) : clamp(d, 640, 820)
    for (let k = 0; k < K; k++) { const a = (i + k / K) * Math.PI / 360, e = (mr / 1000) * (.62 + .5 * R()) * D + 1.2, x = cx + Math.sin(a) * D, z = cz - Math.cos(a) * D; p.push(x, -1.5, z, x, Math.max(1.4, e), z); uv.push(i, d, i, d); n.push(-Math.sin(a), .5, Math.cos(a), -Math.sin(a), .5, Math.cos(a)) }
  })
  const N = p.length / 6; for (let i = 0; i < N; i++) { const a = i * 2, b = (i + 1) % N * 2; idx.push(a, b, a + 1, a + 1, b, b + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(idx)
  const m = new THREE.Mesh(g, material({side: THREE.DoubleSide, vertex: 'out vec3 vP,vN;out float vD;void main(){vP=position;vN=normal;vD=uv.y;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragment: `in vec3 vP,vN;in float vD;void main(){if(vP.y<clipY)discard;float a=atan(vP.x,vP.z)*260.;float t=vnoise(vec2(a,vP.y*.6));vec3 alb=mix(vec3(.030,.040,.022),vec3(.085,.095,.045),t);
      vec3 n=normalize(vN);float s=max(dot(n,sun),0.);vec3 col=alb*(horizon*.9+sunCol*s*.30);vec3 d=normalize(vP-cameraPosition);col=mix(col,skyBase(vec3(d.x,.015,d.z))*.92,1.-exp(-vD*.00052));outColor=vec4(film(col),1.);}`}))
  m.layers.enable(mirror); m.frustumCulled = false; scene.add(m)
}
export function town(scene) {
  const p = [], n = [], uv = [], c = [], idx = [], R = random(11)
  const quad = (a, b, d, e, nn, col) => { const i = p.length / 3; for (const q of [a, b, d, e]) { p.push(...q); n.push(...nn); c.push(...col) } uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(i, i + 1, i + 2, i, i + 2, i + 3) }
  for (const [h, ring] of data.blocks) {
    const tone = R(), col = tone < .4 ? [.52, .50, .46] : tone < .7 ? [.36, .37, .38] : [.42, .33, .27], y = .6
    for (let i = 0; i < ring.length - 1; i++) { const [ax, az] = ring[i], [bx, bz] = ring[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < .3) continue; quad([ax, y, az], [bx, y, bz], [bx, y + h, bz], [ax, y + h, az], [(bz - az) / l, 0, -(bx - ax) / l], col) }
    const s = new THREE.Shape(ring.slice(0, -1).map(q => new THREE.Vector2(q[0], q[1]))), t = new THREE.ShapeGeometry(s), q = t.attributes.position, o = p.length / 3
    for (let i = 0; i < q.count; i++) { p.push(q.getX(i), y + h, q.getY(i)); n.push(0, 1, 0); uv.push(0, 0); c.push(.55, .55, .55) } for (const i of t.index.array) idx.push(o + i)
  }
  for (const [kind, line] of data.roads) { const w = kind === 'secondary' || kind === 'tertiary' ? 3.7 : 3.2; for (let i = 0; i < line.length - 1; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, x = -(bz - az) / l * w, z = (bx - ax) / l * w, y = .95; quad([ax + x, y, az + z], [ax - x, y, az - z], [bx - x, y, bz - z], [bx + x, y, bz + z], [0, 1, 0], [.085, .085, .09]) } }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2], ['tone', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(idx)
  scene.add(new THREE.Mesh(g, material({side: THREE.DoubleSide, vertex: 'in vec3 tone;out vec3 vP,vN,vC;void main(){vP=position;vN=normal;vC=tone;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragment: `in vec3 vP,vN,vC;void main(){vec3 n=normalize(vN);vec3 a=vC;if(abs(n.y)<.5){float u=dot(vP.xz,vec2(-n.z,n.x));float y=vP.y-.6;a*=.93+.07*step(.12,fract(u*.33));if(y>1.&&y<2.4)a=mix(a,vec3(.05,.07,.08),step(.25,fract(u*.21)));if(y<.35)a*=.6;}vec3 col=shade(a,n,vP,1.,0.,.05);${OUT}}`})))
}
