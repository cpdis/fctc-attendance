// What stands beyond the map of a stretch: the rest of the lake and its reeds, the real hills, trees, houses, power poles and city.
import * as THREE from 'three'
import {HALF, clamp, data, lerp, noise, random, reeds, smooth} from './world.js'
import {CORNER, FINISH, PIXEL, material, OUT} from './light.js'
import {B, atlas, drop, known, lie, middle, records, tones, whole} from './beyond.js'

const buffer = (p, n, more, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); for (const [k, a, s] of more) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(idx); return g }
const SLICES = 8, slice = (x, z) => Math.floor((Math.atan2(x, -z) / 6.28319 + 1) % 1 * SLICES)
const CLOSE = 500 // up to here a tree beyond the map has its own portrait, and past it a crown

let crowns = [] // the far trees of this stretch, sorted out once
function sortTrees() {
  const R = random(77), close = []; crowns = []
  records('trees', 4, (x, z, q, r) => {
    const h = (q & 255) / 8, w = (q >> 8 & 127) / 8, lush = (r >> 8 & 127) / 127, d = Math.hypot(x, z)
    if (d > CLOSE) { crowns.push([x, z, h, w, lush, R()]); return }
    const u = R(), kind = h > 10.5 ? u < .55 ? 1 : 0 : u < .5 ? 0 : 2; close.push({x, z, y: lie(x, z) - .1, h: Math.min(h, 17), k: kind === 1 ? 8 + Math.floor(R() * 3) : kind === 2 ? 11 + Math.floor(R() * 3) : Math.floor(R() * 8), rot: R() * 6.283, s: Math.min(h, 17) / 9.6, tint: R() * (kind === 2 ? .45 : 1), near: true})
  })
  return close
}
/** Trees just past the edge of the map, for the forest to draw with the rest. */
export const farTrees = sortTrees

/** Bare ground out to 9 km from real heights, coloured by a satellite picture taken two days before this run, with the lake and its reed beds. */
export function farLand(scene, mirror) {
  const [cx, cz] = middle(), p = [], nor = [], reed = [], idx = [], ids = new Map(), G = 16, K = 45, IN = G * K - 8, RINGS = 46, TURNS = 256
  const add = (x, z, spread, low = 0) => {
    let water = 0, bed = 0; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const t = known(x + a * spread, z + b * spread); if (t === 1) water++; else if (t === 2) bed++ }
    const y = water > 4 ? -.8 : bed > 4 ? 1.45 + noise(x * .05, z * .05) * .5 : lie(x, z), e = 30, wild = water > 4 || bed > 4
    p.push(x, y - drop(x, z) - low, z); const nx = wild ? (noise(x * .1, z * .1) - .5) * .3 : (lie(x - e, z) - lie(x + e, z)) / (2 * e), nz = wild ? (noise(x * .1 + 9, z * .1) - .5) * .3 : (lie(x, z - e) - lie(x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz)
    nor.push(nx / l, 1 / l, nz / l); reed.push(water > 4 ? 0 : bed / 9); return p.length / 3 - 1
  }
  const point = (i, j) => { const k = j * 999 + i; if (!ids.has(k)) ids.set(k, add(i * G, j * G, 5)); return ids.get(k) }
  for (let j = -K; j < K; j++) for (let i = -K; i < K; i++) {
    const x = (i + .5) * G, z = (j + .5) * G; if (Math.max(Math.abs(x), Math.abs(z)) < HALF - G * .5 || Math.hypot(x, z) > IN + G) continue
    const a = point(i, j), b = point(i + 1, j), d = point(i, j + 1), e = point(i + 1, j + 1); idx.push(a, d, b, b, d, e)
  }
  // Farther out the land is laid in rings, wider and wider apart, so a hill 2 km off has as much shape as it needs.
  const first = p.length / 3; for (let k = 0; k <= RINGS; k++) { const r = (IN - 6) * (9100 / IN) ** (k / RINGS); for (let t = 0; t < TURNS; t++) { const a = t / TURNS * Math.PI * 2; add(Math.sin(a) * r, -Math.cos(a) * r, Math.min(20, r * .008), k ? 0 : .4) } }
  for (let k = 0; k < RINGS; k++) for (let t = 0; t < TURNS; t++) { const a = first + k * TURNS + t, b = first + k * TURNS + (t + 1) % TURNS; idx.push(a, b, a + TURNS, b, b + TURNS, a + TURNS) }
  // Inside the maps the same reed beds stand as one solid block behind the reeds that are drawn singly.
  const Q = 4, M = HALF * 2 / Q, own = new Map(), top = (i, j) => { const k = j * 999 + i; if (own.has(k)) return own.get(k); const x = -HALF + i * Q, z = -HALF + j * Q, d = reeds(clamp(x, 1 - HALF, HALF - 1), clamp(z, 1 - HALF, HALF - 1)); p.push(x, lerp(-.2, 1.5 + noise(x * .21, z * .21) * .55, smooth(3.4, 7.5, d)), z); nor.push((noise(x * .4, z * .4) - .5) * .5, 1, (noise(x * .4 + 9, z * .4) - .5) * .5); reed.push(1); own.set(k, p.length / 3 - 1); return p.length / 3 - 1 }
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { let most = -99; for (const a of [0, 1]) for (const b of [0, 1]) most = Math.max(most, reeds(clamp(-HALF + (i + a) * Q, 1 - HALF, HALF - 1), clamp(-HALF + (j + b) * Q, 1 - HALF, HALF - 1))); if (most < 3.4) continue; const a = top(i, j), b = top(i + 1, j), d = top(i, j + 1), e = top(i + 1, j + 1); idx.push(a, d, b, b, d, e) }
  // Cut like a cake, so that the land behind you is left out.
  const cake = Array.from({length: SLICES}, () => []); for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], d = idx[i + 2]; cake[slice(p[a * 3] + p[b * 3] + p[d * 3], p[a * 3 + 2] + p[b * 3 + 2] + p[d * 3 + 2])].push(a, b, d) }
  const whole = buffer(p, nor, [['bed', reed, 1]], []), mat = material({
    lit: true, uniforms: {tNear: {value: tones.near}, tFar: {value: tones.far}, mid: {value: new THREE.Vector2(cx, cz)}},
    vertex: `in float bed;out vec3 vP,vN;out float vR;${CORNER}void main(){vP=position;vN=normal;vR=bed;corner(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragment: `in vec3 vP,vN;in float vR;uniform sampler2D tNear,tFar;uniform vec2 mid;${PIXEL}void main(){if(vP.y<clipY)discard;vec2 p=vP.xz,g=p+mid;float l=length(vP-cameraPosition),near=smoothstep(320.,60.,l);vec4 M=texture(tNoise,p*.013),N=texture(tNoise,p*.21);
      vec2 q=(g-vec2(${B.lake[0]}.,${B.lake[1]}.))/vec2(${B.lake[2] * 5}.,${B.lake[3] * 5}.),e=min(q,1.-q);vec3 t=texture(tFar,(g+${B.r}.)/${B.r * 2}.).rgb;t=mix(t,texture(tNear,q).rgb,smoothstep(0.,.05,min(e.x,e.y)));t*=t*.5;
      // From above the beds look mauve-brown where the bulrush is dry and green where the sedge grows. From the side both are paler.
      float r=smoothstep(.35,.65,vR),dry=smoothstep(-.03,.06,(t.r-t.g)/(t.r+t.g)),tuft=mix(.5,N.b*.6+N.r*.4,near);vec3 s=mix(vec3(.105,.122,.046),vec3(.232,.182,.102),clamp(dry*.85+straw*.3+(M.a-.5)*.7,0.,1.))*(.6+7.*dot(t,vec3(.33)))*mix(.86,.42+1.05*tuft,near);
      vec3 a=mix(t*1.3*mix(1.,(.8+.4*N.g)*(.86+.3*M.r),near),s,r);vec3 col=shadeFast(a,normalize(normalize(vN)+vec3(N.r-.5,0.,N.g-.5)*.8*near),vP,1.,vBase,.02);${FINISH}}`
  })
  for (const part of cake) {
    const g = new THREE.BufferGeometry(); for (const k in whole.attributes) g.setAttribute(k, whole.attributes[k]); g.setIndex(part); const box = new THREE.Box3(), v = new THREE.Vector3(); for (const i of part) box.expandByPoint(v.fromArray(p, i * 3)); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere())
    const m = new THREE.Mesh(g, mat); m.layers.enable(mirror); scene.add(m)
  }
}

/** One crown for every real tree, always turned to face you. They are a few pixels tall and solid to the ground, so none hangs in the air. */
export function farCrowns(scene, mirror) {
  const g = new THREE.InstancedBufferGeometry(), n = crowns.length, a = new Float32Array(n * 4), b = new Float32Array(n * 3); if (!n) return
  crowns.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1])).forEach(([x, z, h, w, lush, s], i) => { a.set([x, lie(x, z) - drop(x, z) - .5, z, h + .5], i * 4); b.set([w, lush, s], i * 3) })
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(8), 2)); g.setIndex([0, 1, 2, 0, 2, 3])
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 3))
  const m = new THREE.Mesh(g, material({
    lit: true, side: THREE.DoubleSide, alphaToCoverage: true, uniforms: {map: {value: atlas()}},
    vertex: `in vec4 iA;in vec3 iB;out vec3 vP;out vec2 vUv;out vec4 vH;flat out vec3 vTo,vC;void main(){vec2 to=normalize(cameraPosition.xz-iA.xz);float k=floor(iB.z*7.999),r=iB.z*31.;
      vP=iA.xyz+vec3(to.y*position.x*iB.x*.62,position.y*iA.w*1.08,-to.x*position.x*iB.x*.62);vUv=vec2((k+.5+position.x*(fract(r)<.5?-.46:.46))/8.,position.y);vTo=vec3(to.x,0.,to.y);
      vC=mix(vec3(.030,.033,.019),vec3(.029,.043,.019),iB.y)*(.7+.6*fract(r*3.7));vH=hazeAt(vec3(vP.x,max(vP.y,4.),vP.z));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragment: `in vec3 vP;in vec2 vUv;in vec4 vH;flat in vec3 vTo,vC;uniform sampler2D map;void main(){if(vP.y<clipY)discard;vec4 t=texture(map,vUv);if(t.a<.1)discard;t.rgb/=t.a;vec2 e=t.rg*2.-1.;vec3 n=normalize(vec3(vTo.z,0.,-vTo.x)*e.x+vec3(0.,e.y,0.)+vTo*sqrt(max(0.,1.-dot(e,e))));
      vec3 col=vC*(.45+1.1*t.b)*lightOn(n,vTo,mix(.35,1.,t.b),t.b,smoothstep(.12,.7,vUv.y)*.7,.25);outColor=vec4(film(mix(col,vH.rgb,vH.a)),t.a);}`
  })); m.frustumCulled = false; m.layers.enable(mirror); scene.add(m)
}

// ---------------------------------------------------------------- walls and roofs
class Walls {
  constructor() { this.parts = Array.from({length: SLICES}, () => ({p: [], n: [], c: [], w: [], i: []})) }
  /** Faces are kept by direction, so that what is behind you costs nothing. */
  at(x, z) { this.x = x; this.z = z; const l = Math.hypot(x, z); this.out = [-x / l, -z / l]; return this.part = this.parts[slice(x, z)] }
  face(q, col, kind, foot) { // u runs along a wall, and y is counted from its foot
    const {p, n, c, w, i} = this.part, o = p.length / 3, u = q[1].map((v, k) => v - q[0][k]), v = q[q.length - 1].map((v, k) => v - q[0][k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1, ul = Math.hypot(u[0], u[2]) || 1
    // From this far off you only ever see the sides that face the stretch, and no flat roof that is higher than you.
    const s = Math.sign(m[0] * ((q[0][0] + q[1][0]) / 2 - this.x) + m[2] * ((q[0][2] + q[1][2]) / 2 - this.z)) || 1; if (Math.abs(m[1]) < l * .97 ? (m[0] * this.out[0] + m[2] * this.out[1]) * s < -.2 * l : q[0][1] > 16) return
    for (const a of q) { p.push(...a); n.push(m[0] / l, m[1] / l, m[2] / l); c.push(...col); w.push(((a[0] - q[0][0]) * u[0] + (a[2] - q[0][2]) * u[2]) / ul, a[1] - foot, kind) } for (let k = 2; k < q.length; k++) i.push(o, o + k - 1, o + k)
  }
  build(scene, mirror) {
    const m = material({
      side: THREE.DoubleSide, vertex: 'in vec3 tone,wall;out vec3 vP,vN,vC,vW;void main(){vP=position;vN=normal;vC=tone;vW=wall;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
      fragment: `in vec3 vP,vN,vC,vW;void main(){if(vP.y<clipY)discard;vec3 v=normalize(cameraPosition-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;float px=pix*distance(vP,cameraPosition),k=floor(vW.z+.5);vec3 a=vC,col;float g=.04;
        // Windows are drawn where they can be seen, and thin out to the right shade of grey where they cannot.
        if(k>.5){float fine=smoothstep(1.6,.5,px),row,cut;
          if(k<1.5){row=step(.9,mod(vW.y,2.7))*step(mod(vW.y,2.7),2.1);cut=mix(.28,row*step(.52,fract(vW.x*.23+.1)),fine);a=mix(a,vec3(.06,.07,.085),cut*.8);}
          else if(k<2.5){row=smoothstep(.0,.25,sin(vW.y*1.963));cut=mix(.45,row*(.6+.4*step(.3,fract(vW.x*.31))),smoothstep(2.6,.9,px));a=mix(a,vec3(.07,.085,.105),cut*.85);g=.3;}
          else{row=step(.35,fract(vW.y*.27));cut=mix(.72,row*step(.12,fract(vW.x*.33)),smoothstep(2.4,.8,px));a=mix(a*.7,vec3(.035,.05,.07),cut);g=.9;}}
        vec3 r=reflect(-v,n);r.y=abs(r.y)+.03;col=a*lightOn(n,v,1.,1.,1.,0.);if(k>1.5&&abs(n.y)<.5){float f=(.10+.75*pow(1.-max(dot(n,v),0.),4.))*g;vec3 s=skyBase(normalize(r));col=mix(col,s*vec3(.80,.92,1.),f+(k>2.5?.22:.04));col+=sunCol*pow(max(dot(normalize(r),sun),0.),60.)*g*.5;}${OUT}}`
    })
    for (const {p, n, c, w, i} of this.parts) if (i.length) { const g = buffer(p, n, [['tone', c, 3], ['wall', w, 3]], i), mesh = new THREE.Mesh(g, m); mesh.layers.enable(mirror); scene.add(mesh) }
  }
}
/** Every house, shed and block past the streets nearby that shows from here: real outline, real place, roof colour from the satellite. */
export function farHomes(scene, mirror) {
  const W = new Walls()
  records('homes', 8, (x, z, w, d, a, h, rgb, bits) => {
    w /= 50; d /= 50; a /= 1000; h /= 10; rgb += 32768; const kind = bits >> 6 & 3, white = bits >> 8 & 1, roof = [rgb >> 11, (rgb >> 5 & 63) / 2, rgb & 31].map(v => (v / 31) ** 2 * .62), R = random(Math.round(x * 7 + z * 13) + 90000)
    const warm = roof[0] / Math.max(.01, roof[2]), dark = roof[0] + roof[1] + roof[2] < .42, t = .86 + R() * .28, wall = (white ? [.66, .65, .62] : kind ? [.47, .46, .43] : warm > 1.65 ? [.40, .31, .215] : dark ? [.52, .49, .43] : [.46, .42, .36]).map(v => v * t)
    const C = Math.cos(a), S = Math.sin(a), y = lie(x, z) - drop(x, z), foot = y - 1.5, top = y + h, at = (u, v, h) => [x + u * C - v * S, h, z + u * S + v * C], U = w / 2, V = d / 2, q = [[-U, -V], [U, -V], [U, V], [-U, V]]; W.at(x, z)
    q.forEach(([u, v], i) => { const [s, t] = q[(i + 1) % 4]; W.face([at(u, v, foot), at(s, t, foot), at(s, t, top), at(u, v, top)], wall, kind === 2 ? 2 : 1, foot + 1.5) })
    if (kind) W.face(q.map(([u, v]) => at(u, v, top)), roof, 0, 0)
    else { const up = top + V * .46, r = Math.max(.2, U - V), e = .5, P = at(-r, 0, up), Q = at(r, 0, up), [A, B, E, F] = q.map(([u, v]) => at(u + Math.sign(u) * e, v + Math.sign(v) * e, top - .1)); W.face([A, P, Q, B], roof, 0, 0); W.face([E, Q, P, F], roof, 0, 0); W.face([B, Q, E], roof, 0, 0); W.face([F, P, A], roof, 0, 0) }
  })
  W.build(scene, mirror)
}
/** The city: each tall building from its own outline, with its own height and top. */
export function city(scene, mirror) {
  const W = new Walls(), [cx, cz] = middle(), COL = [[.30, .34, .38], [.42, .40, .37], [.50, .48, .45]]
  for (const [kind, y0, y1, ring] of B.city) {
    const n = ring.length / 2, x0 = ring[0] - cx, z0 = ring[1] - cz; if (Math.hypot(x0, z0) < 1400) continue // the town has it
    const y = lie(x0, z0) - drop(x0, z0), top = k => y + (y1[k] ?? y1), P = Array.from({length: n}, (_, k) => [ring[k * 2] - cx, ring[k * 2 + 1] - cz]), R = random(ring[0] * 31 + ring[1]), t = .8 + R() * .4, col = COL[kind].map(v => v * t); W.at(x0, z0)
    P.forEach(([x, z], k) => { const j = (k + 1) % n, [u, w] = P[j]; W.face([[x, y + y0, z], [u, y + y0, w], [u, top(j), w], [x, top(k), z]], col, kind ? 2 : 3, y) })
    const tris = THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(...q)), []); for (const t of tris) W.face(t.map(k => [P[k][0], top(k), P[k][1]]), [.30, .30, .30], 0, 0)
  }
  W.build(scene, mirror)
}

/** Power poles with their arms, and masts. Never drawn thinner than most of a pixel: past that they fade instead. */
export function poles(scene, mirror) {
  const p = [], e = [], idx = [], all = [], [cx, cz] = middle(); records('poles', 4, (x, z, h) => all.push([x, z, h / 10]))
  const line = (x0, y0, z0, x1, y1, z1, w0, w1) => { const o = p.length / 3, up = Math.abs(y1 - y0) > Math.hypot(x1 - x0, z1 - z0) ? 1 : 0; for (const [x, y, z, w] of [[x0, y0, z0, w0], [x1, y1, z1, w1]]) for (const s of [-1, 1]) { p.push(x, y, z); e.push(s, w / 2, up) } idx.push(o, o + 1, o + 3, o, o + 3, o + 2) }
  for (const [x, z, h] of all) {
    const y = lie(x, z) - drop(x, z); if (h > 30) { line(x, y, z, x, y + h, z, 2.2, .7); line(x, y + h * .84, z, x, y + h * .95, z, 2.6, 2.6); continue }
    if (h > 25) { for (const [a, b, u, v] of [[0, .7, 5, 5], [.7, .86, 5, 17], [.86, 1, 17, 17]]) line(x, y + h * a, z, x, y + h * b, z, u, v); continue } // a water tower: a bowl on a shaft
    let best = 1e9, dx = 1, dz = 0; for (const [u, v] of all) { const d = Math.hypot(u - x, v - z); if (d > 1 && d < best) { best = d; dx = (u - x) / d; dz = (v - z) / d } }
    line(x, y, z, x, y + h, z, .62, .34); for (const [k, w] of [[.80, 2.3], [.88, 1.9], [.96, 1.5]]) line(x - dz * w, y + h * k, z + dx * w, x + dz * w, y + h * k, z - dx * w, .2, .2)
  }
  for (const [x, z, foot, long] of B.masts) { const y = lie(x - cx, z - cz) - drop(x - cx, z - cz) + foot; line(x - cx, y, z - cz, x - cx, y + long, z - cz, 3, 1) }
  const g = buffer(p, new Float32Array(p.length), [['wide', e, 3]], idx), m = new THREE.Mesh(g, material({
    lit: true, side: THREE.DoubleSide, alphaToCoverage: true, vertex: `in vec3 wide;out vec3 vP;out vec4 vH;out float vA;void main(){vP=position;vec3 to=cameraPosition-vP;float d=length(to),w=max(wide.y,d*pix*.55);vec3 r=normalize(vec3(to.z,0.,-to.x));vP+=(wide.z>.5?r:vec3(0.,1.,0.))*wide.x*w;vA=clamp(wide.y/w,0.,1.);vH=hazeAt(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragment: `in vec3 vP;in vec4 vH;in float vA;void main(){if(vP.y<clipY||vA<.08)discard;vec3 col=vec3(.17,.165,.155)*(horizon*.6+zenith*.4+sunCol*.10);outColor=vec4(film(mix(col,vH.rgb,vH.a)),vA);}`
  })); m.frustumCulled = false; m.layers.enable(mirror); scene.add(m)
}

/** Houses and sheds out there: walls, and a hipped roof on the small ones. */
export function farTown(scene) {
  const raw = whole(data.far?.blocks), R = random(5), p = [], n = [], c = [], idx = []; if (!raw.length) return
  const face = (q, col) => { const o = p.length / 3, u = q[1].map((v, i) => v - q[0][i]), w = q[2].map((v, i) => v - q[0][i]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...m) || 1; for (const v of q) { p.push(...v); n.push(...m.map(a => a / l)); c.push(...col) } for (let i = 2; i < q.length; i++) idx.push(o, o + i - 1, o + i) }
  for (let i = 0; i < raw.length; i += 6) {
    let [x, z, w, d, a, h] = [raw[i] / 10, raw[i + 1] / 10, raw[i + 2] / 10, raw[i + 3] / 10, raw[i + 4] / 1000, raw[i + 5] / 10]; if (d > w) [w, d, a] = [d, w, a + Math.PI / 2]
    const small = w * d < 520, C = Math.cos(a), S = Math.sin(a), at = (u, y, v) => [x + u * C - v * S, y, z + u * S + v * C], t = R(), wall = t < .4 ? [.46, .42, .35] : t < .7 ? [.36, .24, .17] : [.50, .49, .47], q = R(), roof = small ? q < .45 ? [.26, .12, .075] : q < .75 ? [.17, .165, .16] : [.33, .33, .33] : [.42, .43, .44], y = .5, H = small ? 2.7 + (h > 6.5 ? 2.6 : 0) : Math.max(4.5, h), e = small ? .6 : 0, W = w / 2, D = d / 2
    for (const [u0, v0, u1, v1] of [[-W, -D, W, -D], [W, -D, W, D], [W, D, -W, D], [-W, D, -W, -D]]) face([at(u0, y, v0), at(u1, y, v1), at(u1, y + H, v1), at(u0, y + H, v0)], wall)
    const A = at(-W - e, y + H, -D - e), B = at(W + e, y + H, -D - e), E = at(W + e, y + H, D + e), F = at(-W - e, y + H, D + e)
    if (small) { const up = y + H + D * .44, r = Math.max(0, W - D), P = at(-r, up, 0), Q = at(r, up, 0); face([A, P, Q, B], roof); face([E, Q, P, F], roof); face([B, Q, E], roof); face([F, P, A], roof) } else face([A, F, E, B], roof)
  }
  const m = new THREE.Mesh(buffer(p, n, [['tone', c, 3]], idx), material({
    side: THREE.DoubleSide, vertex: 'in vec3 tone;out vec3 vP,vN,vC;void main(){vP=position;vN=normal;vC=tone;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragment: `in vec3 vP,vN,vC;void main(){vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);vec3 a=vC;if(abs(n.y)<.3){float u=dot(vP.xz,vec2(-n.z,n.x));a=mix(a,vec3(.05,.06,.07),step(.62,fract(u*.24))*step(1.4,vP.y)*step(fract(vP.y*.36),.42)*.85);}vec3 col=shade(a,n,vP,1.,0.,.04);${OUT}}`
  })); scene.add(m)
}
