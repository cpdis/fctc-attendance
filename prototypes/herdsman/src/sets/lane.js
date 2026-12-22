// The lane and the forecourt underfoot: old grey asphalt, patched and cracked, with a rough strip of pale concrete down its length.
// Where the joints, patches and cracks run was read off the club's own video. They are drawn here once, as a map, and the shader makes stone of it.
import * as THREE from 'three'
import {data, random} from '../world.js'
import {OUT, material} from '../light.js'
import {land} from './kit.js'

const X0 = -956, X1 = -938.35, Z0 = -801, Z1 = -734, DOOR = [-758.9, -754.6], WIDE = 512, LONG = 2048
/** Red is how pale the asphalt is, green where bare concrete or gravel shows, blue the cracks. */
function plan() {
  const c = document.createElement('canvas'), g = c.getContext('2d'), R = random(41); c.width = WIDE; c.height = LONG; g.fillStyle = 'rgb(128,0,0)'; g.fillRect(0, 0, WIDE, LONG); g.setTransform(WIDE / (X1 - X0), 0, 0, LONG / (Z1 - Z0), -X0 * WIDE / (X1 - X0), -Z0 * LONG / (Z1 - Z0)); g.lineCap = g.lineJoin = 'round'
  const add = (r, q, b, a = 1) => { g.globalCompositeOperation = 'lighter'; return `rgba(${r},${q},${b},${a})` }, dull = k => { g.globalCompositeOperation = 'multiply'; return `rgb(${255 * k},255,255)` }
  const area = pts => { g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.closePath(); g.fill() }, soft = (x, z, r, q, a) => { const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); g.save(); g.translate(x, z); g.scale(r, q); if (a > 0) { g.globalCompositeOperation = 'lighter'; f.addColorStop(0, `rgba(${a},0,0,1)`); f.addColorStop(1, 'rgba(0,0,0,1)') } else { g.globalCompositeOperation = 'multiply'; f.addColorStop(0, `rgb(${255 + a},255,255)`); f.addColorStop(1, 'rgb(255,255,255)') } g.fillStyle = f; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore() }
  const crack = (pts, w, k = 200, wild = .09) => { g.strokeStyle = add(0, 0, k); g.lineWidth = w; g.beginPath(); let p = pts[0]; g.moveTo(...p); for (const q of pts.slice(1)) { const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / .18)); for (let i = 1; i <= n; i++) g.lineTo(p[0] + (q[0] - p[0]) * i / n + (R() - .5) * wild, p[1] + (q[1] - p[1]) * i / n + (R() - .5) * wild); p = q } g.stroke() }
  // Pale and dark clouds, oil where vans stand, and the damp line down the middle.
  for (let k = 0; k < 150; k++) soft(X0 + R() * (X1 - X0), Z0 + R() * (Z1 - Z0), .4 + R() * 1.5, .5 + R() * 2.4, R() < .5 ? 26 : -34); for (let k = 0; k < 34; k++) soft(-941.9 + (R() - .5) * 1.1, -800 + R() * 60, .10 + R() * .4, .15 + R() * .8, -60 - R() * 40); for (let k = 0; k < 26; k++) soft(-954 + R() * 14, -743.6 + R() * 8, .06 + R() * .2, .06 + R() * .2, -110)
  // Patches laid at different times, each with a joint of tar round it.
  for (const [a, b, d, e, t] of [[-942.6, -752.0, -941.3, -748.6, .80], [-942.4, -761.9, -940.9, -759.7, .74], [-942.9, -745.9, -940.5, -743.7, 1.14], [-942.7, -769.8, -940.7, -767.2, .82], [-942.2, -777.5, -940.3, -774.3, 1.16], [-942.8, -788, -940.4, -783.5, .84], [-951.5, -740.2, -948.2, -737, .84], [-941.2, -741.3, -939.6, -738.7, .78], [-939.6, -763.2, -938.6, -757.5, .84], [-939.6, -749.5, -938.7, -744.6, .86]]) { g.fillStyle = t < 1 ? dull(t) : add(34, 0, 0); g.fillRect(a, b, d - a, e - b); crack([[a, b], [d, b], [d, e], [a, e], [a, b]], .022, 130, .03) }
  // The strip of old concrete: a straight joint on the shed's side, a ragged edge of asphalt on the other.
  const left = z => -940.16 + (z + 755) * -.004, rag = []; let w = .5; for (let z = -771.5; z < -735.5; z += .28) { w = Math.max(.36, Math.min(.74, w + (R() - .5) * .17)); rag.push([left(z) + w, z]) } g.fillStyle = add(16, 235, 0); area([[left(-771.5), -771.5], ...rag, [left(-735.5), -735.5]]); crack(rag, .035, 235, .02); crack([[left(-771.5), -771.5], [left(-735.5), -735.5]], .020, 170, .012)
  for (let k = 0; k < 90; k++) { const z = -771 + R() * 35, x = left(z) + .05 + R() * .38; soft(x, z, .02 + R() * .07, .02 + R() * .06, 120) }
  // Round the grates the asphalt was cut away and never made good.
  for (const [x, z, s] of [[-941.1, -756.75, 1], [-941.35, -768.5, .8], [-941.2, -783.6, .8]]) { g.fillStyle = add(0, 165, 0); const q = [[-.62, -.55], [.66, -.52], [.64, .56], [-.30, .60], [-.55, .52], [-.86, .40], [-.98, .12], [-.80, -.10], [-.70, -.35]].map(([a, b]) => [x + a * s, z + b * s]); area(q); crack([...q, q[0]], .026, 160, .03); soft(x, z, .8, .7, -40) }
  // The forecourt has broken up in front of the van: a scalloped edge, and gravel below it.
  const scallop = Array.from({length: 26}, (_, i) => [-950 + i * .46, -738.4 + Math.sin(i * .9) * .24 + Math.sin(i * 2.3) * .16 + i * .012]); g.fillStyle = add(10, 105, 0); area([...scallop, [-938.6, -736.2], [-941, -734.6], [-949, -734.9]]); crack(scallop, .045, 210, .05)
  // Cracks: a few long ones along the wheel lines, and short ones that run off them.
  crack([[-942.0, -737], [-941.8, -743], [-941.95, -748], [-941.2, -751.5], [-941.5, -754]], .020, 150); crack([[-941.9, -757.5], [-942.1, -762], [-941.7, -768], [-942, -775], [-941.8, -790]], .020, 150); crack([[-939.3, -737], [-939.25, -745], [-939.4, -752], [-939.1, -760], [-939.3, -770], [-940.5, -778], [-940.2, -798]], .018, 140); crack([[-946, -743.7], [-944.4, -741.6], [-943, -741.9], [-940.6, -740.6]], .024, 180)
  for (let k = 0; k < 80; k++) { let x = X0 + 1 + R() * (X1 - X0 - 1), z = Z0 + R() * (Z1 - Z0), a = R() < .5 ? R() * .5 : 1.57 + R() * .5; const p = [[x, z]]; for (let i = 0; i < 2 + R() * 4; i++) { x += Math.cos(a) * .45; z += Math.sin(a) * .45; a += (R() - .5) * 1.1; p.push([x, z]) } crack(p, .012 + R() * .012, 90 + R() * 100) }
  for (let k = 0; k < 70; k++) { g.fillStyle = add(110, 0, 0); g.beginPath(); g.ellipse(-942.8 + R() * 4, -800 + R() * 62, .012 + R() * .05, .012 + R() * .04, R() * 3, 0, 7); g.fill() } // paint, gum and bird lime
  // Concrete under the wall and the sill of the open door, its outer edge painted white.
  g.fillStyle = add(26, 215, 0); for (const [a, b, e] of [[-801, DOOR[0], .16], [DOOR[1], -746.4, .22], [DOOR[0], DOOR[1], .62]]) g.fillRect(-943.3, a, .2 + e, b - a); g.fillStyle = add(100, 0, 0); g.fillRect(-942.56, DOOR[0], .055, DOOR[1] - DOOR[0]); g.fillStyle = dull(.72); g.fillRect(-943.0, DOOR[0] + .2, .36, DOOR[1] - DOOR[0] - .4); crack([[-942.49, DOOR[0]], [-942.49, DOOR[1]]], .03, 190, .02)
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t
}
export default function lane({here}) {
  const nx = 18, nz = 68, p = [], idx = [], [cx, cz] = data.centre; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = X0 + (X1 - X0) * i / nx, z = Z0 + (Z1 - Z0) * j / nz; p.push(x - cx, land(x, z) + .008, z - cz) } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; if (X0 + (X1 - X0) * (i + 1) / nx < -943.6 && Z0 + (Z1 - Z0) * (j + 1) / nz < -745) continue; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2) }
  const g = new THREE.BufferGeometry(), map = plan(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx)
  const m = new THREE.Mesh(g, material({uniforms: {hall: {value: new THREE.Vector2(-943.12 - cx, -744.45 - cz)}, plan: {value: map}, box: {value: new THREE.Vector4(X0 - cx, Z0 - cz, X1 - X0, Z1 - Z0)}}, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3,
    vertex: 'out vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragment: /* glsl */`in vec3 vP;uniform sampler2D plan;uniform vec4 box;uniform vec2 hall;void main(){if(vP.y<clipY)discard;
      vec2 p=vP.xz,uv=(p-box.xy)/box.zw;float l=distance(vP,cameraPosition),near=smoothstep(12.,2.,l),mid=smoothstep(30.,8.,l);
      // The drawing is a few centimetres to the dot, so its edges are roughened by a finer noise as you come near.
      vec4 F=texture(tNoise,p*1.9),G=texture(tNoise,p*6.7+.3),C=texture(tNoise,p*.23);vec2 off=(vec2(F.r,F.g)-.5)*.05*mid;vec3 m=texture(plan,uv+off/box.zw).rgb;
      float stones=G.b*.6+texture(tNoise,p*15.3).b*.4,bare_=smoothstep(.30,.62,m.g+(F.b-.5)*.34*mid),crack=smoothstep(.16,.52,m.b+(G.r-.5)*.16*near);
      vec3 a=mix(vec3(.169,.172,.152),vec3(.233,.238,.208),C.a*.6+F.b*.4)*(.42+m.r*1.16);a*=mix(1.,.62+.76*stones,.35+.65*near);
      // Bare concrete is pale, with the round stones showing in it.
      vec3 q=mix(vec3(.225,.210,.186),vec3(.300,.282,.250),F.r)*(.55+m.r*.9);float peb=vnoise(p*61.)*.6+vnoise(vec2(p.x-p.y,p.x+p.y)*37.)*.4;vec2 w2=fwidth(p);float laid=smoothstep(hall.x+2.5,hall.x+2.7,p.x)*smoothstep(.85,.30,max(w2.x,w2.y)*61.);q*=mix(1.,.84+.26*smoothstep(.34,.60,peb),near*laid);q=mix(q,vec3(.11,.100,.092),smoothstep(.60,.72,vnoise(p*83.+9.))*.42*near*laid);q=mix(q,vec3(.42,.41,.39),smoothstep(.74,.82,texture(tNoise,p*.9+.6).g)*.5);a=mix(a,q,bare_);
      a=mix(a,vec3(.035,.033,.031),crack*(.35+.5*smoothstep(.35,.6,F.g)));float dust=smoothstep(.55,.8,C.g)*.12;a=mix(a,vec3(.30,.27,.22),dust*(1.-bare_));
      vec2 e=vec2(.011,0.);float h=texture(tNoise,p*6.7+.3).b;vec3 n=normalize(vec3((h-texture(tNoise,(p+e)*6.7+.3).b)*.15*near,1.,(h-texture(tNoise,(p+e.yx)*6.7+.3).b)*.15*near));
      vec3 col=shade(a,n,vP,1.-.35*crack,0.,.16);${OUT}
      vec2 d=min(uv,1.-uv)*box.zw;float edge=min(d.x+step(.5,uv.x)*9.,d.y);outColor.a=smoothstep(.0,.9,edge+(F.r-.5)*.5)*step(0.,max(p.x-hall.x,p.y-hall.y));}`})); m.renderOrder = 1; m.material.userData.picture = map; here.add(m); return m
}
