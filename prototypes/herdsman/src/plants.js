// Everything small that grows or lies on the ground: grass, reeds, low shrubs, leafy cover, litter and fallen limbs.
import * as THREE from 'three'
import {BRIDGE, HALF, canopy, clamp, data, floor, grass, grows, height, lawn, lerp, mulch, noise, onDeck, pathDistance, paving, random, reeds, side, smooth, trail, wet} from './world.js'
import {HUT, lakeSide} from './hide.js'
import {CORNER, FINISH, OUT, PIXEL, U, material} from './light.js'
import {barkMaterial, depthMaterial, geometry} from './forest.js'
import {Mesh, tube} from './grow.js'
import {STRIP, Swarm, cardMaterial, cardShape} from './turf.js'

// Plants stand in fixed beds, sent to the graphics chip once. Each blade comes and goes with distance at its own moment, by growing.
const PLANT = /* glsl */`
in vec4 iA,iB;in float tone;out vec3 vP,vN;out float vS,vT;
void stand(vec3 p){float c=cos(iA.w),s=sin(iA.w);vP=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz;vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c);
 float w=position.y*position.y*iB.x;vP.xz+=vec2(sin(time*1.7+iA.x*.8+iA.z*.3),cos(time*1.3+iA.z*.7))*w*.16;vS=tone;vT=iB.y;}`
// Blades: `mid` runs down the middle of the blade, `rank` is its turn to go. A blade is never drawn thinner than most of a pixel, so it
// cannot sparkle, and as the blades that are left get wider, others go, so that together they cover the same.
const LEAN_ON = 1.25, FATTEST = {fine: 5, broad: 3.4}
const bladeVertex = (a, b, wide, most, dense, spread = .7) => `${PLANT}
in vec3 mid;in float rank;out vec3 vL,vG;out vec4 vH;out float vD;
void main(){float d=distance(iA.xz,cameraPosition.xz),fat=max(1.,d*pix*.8/${wide.toFixed(4)}),keep=min(1.,${LEAN_ON.toFixed(2)}/fat)*smoothstep(${b.toFixed(1)},${a.toFixed(1)},d+(iB.y-.5)*${((b - a) * spread).toFixed(1)});
 vec3 p=(mid+(position-mid)*min(fat,${most.toFixed(1)}))*iB.x;p.y*=(.75+.5*fract(iB.y*7.3))*smoothstep(rank,rank+.16,keep*1.16);stand(p);vD=iB.z;
 vec3 n=normalize(vN),v=normalize(cameraPosition-vP),hv=normalize(v+sun);float t=min(tone,1.),ao=.35+.65*t,sv=skyShare(vP,n,ao,.85*t),s=sunlight1(vP)${dense?'*standing(v,t)':''};
 vL=lightOn(n,v,sv,ao,s,.85*t)+lamps(vP,n,.6)*ao;vG=sunCol*s*max(dot(n,sun),0.)*pow(max(dot(n,hv),0.),17.)*.04;vH=hazeAt(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
/** A tuft. Blades come in the order they stay, so a tuft far away can be cut short. `heads` adds that many bulrush heads on stalks. */
export function clump(blades, tall, spread, wide, seed, lean, {steps = 3, droop = .12, heads = 0} = {}) {
  const R = random(seed), m = new Mesh(), rank = []
  for (let i = 0; i < blades; i++) {
    const head = i % Math.max(1, Math.round(blades / Math.max(1, heads))) === 1 && heads, a = R() * 6.283, r = Math.sqrt(R()) * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, h = head ? tall * (.86 + R() * .22) : tall * (.45 + R() * .6), f = R() * 6.283, cx = Math.cos(f), cz = Math.sin(f), w = wide * (.6 + R() * .7), b = head ? .05 : lean * (.3 + R()) * h, d = a + (R() - .5) * 1.5, rows = []
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, bend = Math.pow(head && k === steps - 1 ? .87 : t, 1.8), o = [x + Math.cos(d) * b * bend, h * t * (1 - droop * (b / h + .4) * 2 * t * t), z + Math.sin(d) * b * bend], cat = head && k >= steps - 1, q = head ? (cat ? .0105 : .0035) : w * (1 - Math.pow(t, 2.4)) + .0005, n = [cz * .55 + Math.cos(d) * .2, .75, -cx * .55 + Math.sin(d) * .2], v = cat ? 2 : t
      if (head && k === steps - 1) o[1] = h * .86
      rows.push([m.vertex([o[0] + cx * q, o[1], o[2] + cz * q], n, 0, t, v, o), m.vertex([o[0] - cx * q, o[1], o[2] - cz * q], n, 1, t, v, o)]); rank.push(i / blades, i / blades)
    }
    for (let k = 0; k < steps; k++) m.quad(rows[k][0], rows[k][1], rows[k + 1][1], rows[k + 1][0])
  }
  const g = geometry(m); g.setAttribute('mid', g.attributes.far); g.deleteAttribute('far'); g.setAttribute('rank', new THREE.Float32BufferAttribute(rank, 1)); g.userData = {blades, wide}; return g
}
const three = q => ({value: new THREE.Vector3(...q)})
/** How far off all but the first `part` of a tuft's blades have gone, on this screen. A shorter tuft can take over from there unseen. */
const thinned = (part, a, b, wide, spread = .7) => () => { let d = a; const slack = (b - a) * spread * .5; while (d < b + slack && Math.min(1, LEAN_ON / Math.max(1, d * U.pix.value * .8 / wide)) * smooth(b, a, d - slack) * 1.17 > part) d += .5; return d }
/** `alb` turns height up the blade (t), a number for the tuft (k) and how dry it is (dry) into a colour. */
export const blades = (alb, wide, a, b, most = FATTEST.broad, dense = false, spread = .7) => {
  const m = material({lit: true, vertex: bladeVertex(a, b, wide, most, dense, spread), side: THREE.DoubleSide,
    fragment: `in vec3 vP,vL,vG;in vec4 vH;in float vS,vT,vD;vec3 blade(float t,float k,float dry){${alb}}void main(){if(vP.y<clipY)discard;vec3 col=mix(blade(vS,vT,vD)*vL+vG,vH.rgb,vH.a);${FINISH}}`})
  m.userData = {a, b}; return m
}
/** The simplest colouring: dark at the foot, light above, and some tufts going to the colour of their tips. */
export const shades = (...q) => { const [dark, light, tip] = q.map(c => `vec3(${c.map(v => v.toFixed(4)).join()})`); return `return mix(${dark},mix(${light},${tip},k*k),smoothstep(0.,1.,t));` }
// Fringe grass is bright and soft where it stands by water and goes to gold where it is dry.
const LONG = 'vec3 c=mix(vec3(.030,.052,.012),mix(vec3(.085,.155,.024),vec3(.190,.245,.060),k*k),smoothstep(0.,.85,t));return mix(c,mix(vec3(.105,.100,.045),vec3(.36,.325,.180),smoothstep(.1,1.,t))*(.75+.5*k),dry);'
const REED = 'if(t>1.4)return vec3(.070,.040,.024);return mix(vec3(.05,.042,.034),reedTone(dry+(k-.5)*.55)*1.3,smoothstep(-.1,.8,t));'
const LEAFY = 'return mix(vec3(.022,.050,.012),mix(vec3(.070,.145,.026),vec3(.135,.210,.050),k),smoothstep(.2,1.,t));'

const litterMaterial = () => material({
  vertex: `${PLANT}void main(){float d=distance(iA.xz,cameraPosition.xz),k=clamp((13.-iB.y*6.-d)/3.,0.,1.);stand(position*iB.x*k);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, side: THREE.DoubleSide,
  fragment: `in vec3 vP,vN;in float vS,vT;void main(){if(vP.y<clipY)discard;vec3 alb=vT<.35?mix(vec3(.20,.115,.07),vec3(.33,.21,.14),vT*2.8):vT<.8?mix(vec3(.30,.25,.19),vec3(.52,.45,.36),vT):vec3(.17,.18,.09);vec3 col=shade(alb,normalize(vN+vec3(sin(vT*40.),0.,cos(vT*31.))*.35),vP,.9,.1,.25);${OUT}}`
})
// Reed beds far off are pictures on crossed cards. They are in place before the real blades in front of them shrink away.
const bedMaterial = map => material({
  lit: true, uniforms: {map: {value: map}}, side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: `${PLANT}out vec2 vUv;out vec3 vL;out vec4 vH;out float vD;void main(){float d=distance(iA.xz,cameraPosition.xz),k=reflecting>.5?1.:smoothstep(12.,18.,d),keep=45./max(45.,d),rank=fract(iB.y*7.77);
    // Farther off fewer stand, each of them wider.
    k*=reflecting>.5?1.:smoothstep(rank,rank+.12,keep*1.12);float w=reflecting>.5?1.5:min(1.9,inversesqrt(keep));if(k<=.002){gl_Position=vec4(2.,2.,2.,1.);return;}
    stand(position*iB.x*vec3(w,k*(.82+.36*fract(iB.y*3.3)),w));vUv=uv;vD=iB.z;vec3 n=normalize(vN);vec3 v=normalize(cameraPosition-vP);vL=lightOn(n,v,skyShare(vP,n,vS,.75),vS,sunlight1(vP)*standing(v,vS*.9),.75)+lamps(vP,n,.4)*vS;vH=hazeAt(vP);gl_Position=k<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: `in vec3 vP,vN,vL;in vec4 vH;in vec2 vUv;in float vS,vT,vD;uniform sampler2D map;void main(){if(vP.y<clipY)discard;vec4 t=texture(map,vUv);float a=clamp((t.a-.40)/max(fwidth(t.a),.12)+.5,0.,1.);if(a<.12)discard;
    vec3 alb=mix(vec3(dot(t.rgb,vec3(.3,.5,.2))),t.rgb,.3)*4.2*reedTone(vD+(vT-.5)*.35);outColor=vec4(film(mix(alb*vL,vH.rgb,vH.a)),a);}`
})
/** Low shrubs of the shore: saltbush, silver or green (iB.z). */
const shrubMaterial = map => material({
  lit: true, uniforms: {map: {value: map}}, side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: `${PLANT}out vec2 vUv;out vec3 vL;out vec4 vH;out float vD;in vec3 mid;in float rank;void main(){float d=distance(iA.xz,cameraPosition.xz),keep=1./(1.+max(0.,d-12.)*.086),k=smoothstep(rank,rank+.1,keep*1.1);stand(mid*iB.x*vec3(1.,.8+.4*fract(iB.y*5.1),1.));vec3 lit=vP;
    stand((mid+(position-mid)*k*min(1.8,inversesqrt(keep)))*iB.x*vec3(1.,.8+.4*fract(iB.y*5.1),1.));vUv=uv;vD=iB.z;lit=mix(vP,lit,smoothstep(7.,12.,d));vec3 n=normalize(vN);vL=lightOn(n,normalize(cameraPosition-vP),skyShare(vP,n,vS,.3),vS,sunlight1(lit)*smoothstep(.1,.8,vS),.3)+lamps(vP,n,.3)*vS;vH=hazeAt(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: `in vec3 vP,vN,vL;in vec4 vH;in vec2 vUv;in float vS,vT,vD;uniform sampler2D map;void main(){if(vP.y<clipY)discard;vec4 t=texture(map,vUv);float a=clamp((t.a-.45)/max(fwidth(t.a),.14)+.5,0.,1.);if(a<.12)discard;
    float l=dot(t.rgb,vec3(.3,.6,.1));vec3 alb=l*mix(mix(vec3(.62,.86,.34),vec3(1.05,1.16,.52),vT),mix(vec3(1.35,1.48,1.22),vec3(1.95,2.0,1.72),vT),vD);outColor=vec4(film(mix(alb*vL,vH.rgb,vH.a)),a);}`
})
/** `fine` cuts each spray close to its outline, which is worth its corners only near by. `part` keeps the first of the sprays, in the order they stay. */
function shrubShape({cut, solid}, fine = true, part = 1) {
  const m = new Mesh(), R = random(8), rank = [], sprays = [], lumps = [[0, .34, 0, .40], [.34, .26, .12, .30], [-.30, .28, .20, .31], [.05, .24, -.36, .30], [-.26, .22, -.24, .27]], [u0, v0, w] = solid, unit = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l) }
  const rows = fine ? cut[0] : [{v: cut[0][0].v, a: Math.min(...cut[0].map(q => q.a)), b: Math.max(...cut[0].map(q => q.b))}, {v: cut[0].at(-1).v, a: .15, b: Math.max(...cut[0].map(q => q.b))}]
  for (const [x, y, z, r] of lumps) {
    const at = [], n = 4, k = 6; for (let j = 0; j <= n; j++) for (let i = 0; i <= k; i++) { const e = Math.PI * (j / n - .5), a = i / k * 6.283, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; at.push(m.vertex([x + d[0] * r * .62, Math.max(-.05, y + d[1] * r * .62), z + d[2] * r * .62], unit([d[0], d[1] + .3, d[2]]), u0 + i / k * w, v0 + j / n * w, lerp(.12, .45, j / n))); rank.push(-1) }
    for (let j = 0; j < n; j++) for (let i = 0; i < k; i++) m.quad(at[j * (k + 1) + i], at[j * (k + 1) + i + 1], at[(j + 1) * (k + 1) + i + 1], at[(j + 1) * (k + 1) + i])
    for (let i = 0; i < 27; i++) {
      const e = Math.asin(R() * 1.25 - .25), a = R() * 6.283, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], g = unit([d[0] + R() - .5, d[1] + .5, d[2] + R() - .5]), s = unit([g[2], 0, -g[0]].map((v, i) => v + (R() - .5) * .5)), c = [x + d[0] * r * .74, Math.max(.05, y + d[1] * r * .74), z + d[2] * r * .74], h = .25 + R() * .11
      sprays.push([R(), () => { const v = rows.flatMap(q => [q.a, q.b].map(o => m.vertex(c.map((p, i) => p + g[i] * (1 - 2 * q.v) * h + s[i] * (2 * o - 1) * h), unit([d[0], d[1] + .4, d[2]]), o * .5, q.v * .5, lerp(.6, 1.08, clamp(d[1] * .5 + .5)), c))); for (let k = 0; k + 3 < v.length; k += 2) m.quad(v[k], v[k + 1], v[k + 3], v[k + 2]); return v.length }])
    }
  }
  sprays.sort((a, b) => a[0] - b[0]).slice(0, Math.ceil(sprays.length * part)).forEach(([, put], i) => { for (let k = put(); k > 0; k--) rank.push(i / sprays.length) })
  const g = geometry(m); g.setAttribute('mid', g.attributes.far); g.deleteAttribute('far'); g.setAttribute('rank', new THREE.Float32BufferAttribute(rank, 1)); return g
}
/** Round leaves on short stalks, as pennywort and young nasturtium grow over damp litter. */
function leafy(fine) {
  const R = random(71), m = new Mesh(), rank = [], N = 22
  for (let i = 0; i < N; i++) {
    const a = R() * 6.283, r = Math.sqrt(R()) * .30, h = .04 + R() * .10, w = .020 + R() * .022, x = Math.cos(a) * r, z = Math.sin(a) * r, tx = (R() - .5) * .7, tz = (R() - .5) * .7, n = [tx, 1, tz], o = [x, h, z], c = m.vertex(o, n, 0, 0, .7, o), ring = []
    for (let k = 0; k < 6; k++) { const b = k / 6 * 6.283 + a, e = w * (k ? 1 : .55), dx = Math.cos(b) * e, dz = Math.sin(b) * e; ring.push(m.vertex([x + dx, h - tx * dx - tz * dz, z + dz], n, 0, 0, 1.0, o)) }
    if (fine) for (let k = 0; k < 6; k++) m.i.push(c, ring[k], ring[(k + 1) % 6]); else for (let k = 1; k < 5; k++) m.i.push(ring[0], ring[k], ring[k + 1])
    for (let k = 0; k < 7; k++) rank.push(i / N)
  }
  const g = geometry(m); g.setAttribute('mid', g.attributes.far); g.deleteAttribute('far'); g.setAttribute('rank', new THREE.Float32BufferAttribute(rank, 1)); g.userData = {blades: N, wide: .026}; return g
}
/** A dropped stick about as long as a forearm, a little crooked, with one short fork. */
function stick() {
  const m = new Mesh(); m.r = []; const pts = [[-.20, .006, 0], [-.07, .011, .014], [.06, .009, -.006], [.21, .016, .012]].map((p, i, a) => { const q = a[Math.min(3, i + 1)], o = a[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[2] - o[2]); return {p, d: [(q[0] - o[0]) / l, 0, (q[2] - o[2]) / l], r: [.0075, .0070, .0058, .0030][i], r0: .0075} })
  tube(m, pts, 4, .1, 0); tube(m, [{p: pts[2].p, d: [.7, .1, .7], r: .0045, r0: .0045}, {p: [.13, .022, .075], d: [.7, .1, .7], r: .002, r0: .0045}], 3, .1, 1); return geometry(m)
}
const stickMaterial = () => material({
  vertex: `${PLANT}void main(){float d=distance(iA.xz,cameraPosition.xz),k=clamp((30.-iB.y*20.-d)/4.,0.,1.);stand(position*vec3(1.,1.5,1.5)*iB.x*k);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: `in vec3 vP,vN;in float vS,vT;void main(){if(vP.y<clipY)discard;vec3 alb=mix(vec3(.13,.095,.065),vec3(.36,.32,.27),vT*vT)*(.8+.4*sin(vP.x*90.+vP.z*70.)*.5);vec3 col=shade(alb,normalize(vN),vP,.8,.05,.1);${OUT}}`
})
/** A limb that came down some winters ago: bare, grey, a fork or two. */
function deadLimb(seed) {
  const R = random(seed * 311 + 7), m = new Mesh(); m.r = []; const grow = (p, a, len, r0, level) => {
    const n = Math.max(3, Math.round(len / .42)), pts = [{p, d: [Math.cos(a), .02, Math.sin(a)], r: r0, r0}], bend = R() * 6
    for (let i = 1; i <= n; i++) { a += Math.sin(bend + i * 1.1) * .16 + (R() - .5) * .22; const l = len / n, r = lerp(r0, r0 * .28, i / n), d = [Math.cos(a), (R() - .45) * .12, Math.sin(a)]; p = [p[0] + d[0] * l, Math.max(r * .75, p[1] + d[1] * l), p[2] + d[2] * l]; pts.push({p, d, r, r0}) }
    tube(m, pts, level ? 3 : 5, .1, R() * 9); if (level < 2) for (let k = 0; k < 2 - level + (R() < .4); k++) { const q = pts[1 + Math.floor(R() * (pts.length - 2))]; grow(q.p, a + (R() < .5 ? -1 : 1) * (.5 + R() * .6), len * (.3 + R() * .3), q.r * .6, level + 1) }
  }
  grow([-1.1, .06, 0], 0, 1.9 + R() * 1.1, .042 + R() * .03, 0); return geometry(m)
}

/** Everything of one sort in one square of ground. */
export class Beds {
  constructor(geo, mat, points, scene, reach, tall, layer, BED = 16) {
    this.reach = reach; this.list = []; this.cut = geo.userData.blades && mat.userData.b ? {...geo.userData, ...mat.userData, index: geo.index.count} : null; const sort = new Map()
    for (const p of points) { const k = Math.floor(p[0] / BED) + ',' + Math.floor(p[2] / BED); sort.get(k)?.push(p) ?? sort.set(k, [p]) }
    for (const [k, ps] of sort) {
      const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(ps.length * 4), b = new Float32Array(ps.length * 4), box = new THREE.Box3(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setIndex(geo.index)
      ps.forEach((p, i) => { a.set(p.slice(0, 4), i * 4); b.set([p[4], p[5], p[6] ?? 0, 0], i * 4); box.expandByPoint(new THREE.Vector3(p[0], p[1], p[2])) }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = ps.length
      box.expandByScalar(tall); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const mesh = new THREE.Mesh(g, mat); if (layer) mesh.layers.enable(layer); scene.add(mesh); this.list.push({mesh, box})
    }
  }
  update(x, z) {
    for (const o of this.list) {
      const {min, max} = o.box, dx = Math.max(min.x - x, 0, x - max.x), dz = Math.max(min.z - z, 0, z - max.z), d = Math.max(0, Math.hypot(dx, dz) - 1.2); o.mesh.visible = d < this.reach; const c = this.cut; if (!c || !o.mesh.visible) continue
      // Blades whose turn has gone for every tuft in the bed are left off the end of the list. The picture is the same without them.
      const keep = Math.min(1, LEAN_ON / Math.max(1, d * U.pix.value * .76 / c.wide)) * smooth(c.b, c.a, d - .35 * (c.b - c.a)); o.mesh.geometry.setDrawRange(0, Math.ceil(clamp(keep * 1.17) * c.blades) * c.index / c.blades); if (keep <= 0) o.mesh.visible = false
    }
  }
}
export class Scatter {
  constructor(tex, scene, mirror, shade) {
    const R = random(21), pts = this.pts = {lawn: [], rough: [], long: [], tuft: [], leaf: [], reed: [], shrub: [], cover: [], limb: [], stick: []}, open = data.turf ?? 1, limbs = data.limbs ?? (open ? .2 : 0)
    // How far each square of ground is from anywhere a runner can be.
    const Q = 4, K = HALF * 2 / Q, off = new Float32Array(K * K).fill(999), along = new Float32Array(K * K); const ways = side ? [trail, side] : [trail]; for (const way of ways) for (let s = 0; s <= way.length; s += 3) { const [x, z] = way.at(s), h = way.heading(s), i0 = Math.floor((x + HALF) / Q), j0 = Math.floor((z + HALF) / Q); for (let j = Math.max(0, j0 - 24); j <= Math.min(K - 1, j0 + 24); j++) for (let i = Math.max(0, i0 - 24); i <= Math.min(K - 1, i0 + 24); i++) { const d = Math.hypot((i + .5) * Q - HALF - x, (j + .5) * Q - HALF - z), k = j * K + i; if (d < off[k]) { off[k] = d; along[k] = h } } }
    const away = (x, z) => off[clamp(Math.floor((z + HALF) / Q), 0, K - 1) * K + clamp(Math.floor((x + HALF) / Q), 0, K - 1)], near = (reach, each) => { for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) if (off[j * K + i] < reach) each(i * Q - HALF, j * Q - HALF, off[j * K + i]) }
    const some = (x0, z0, n, f) => { for (let k = Math.floor(n + R()); k > 0; k--) { const x = x0 + R() * Q, z = z0 + R() * Q; if (Math.abs(x) < HALF - 1 && Math.abs(z) < HALF - 1) f(x, z) } }
    // Grass stands on edge as cards that mostly face along the path, the way a runner looks. Each is sheared to lie along the slope it stands on.
    const facing = (x, z) => -along[clamp(Math.floor((z + HALF) / Q), 0, K - 1) * K + clamp(Math.floor((x + HALF) / Q), 0, K - 1)] + (R() < .2 ? R() * 6.283 : (R() - .5) * 1.7 + (R() < .5 ? 0 : Math.PI))
    const card = (list, x, z, size, dry = 0) => { const a = facing(x, z), c = Math.cos(a) * .3, s = Math.sin(a) * .3; list.push([x, height(x, z) - .012 - size * .03, z, a, size, R(), dry, (height(x + c, z - s) - height(x - c, z + s)) / .6]) }
    near(24, (x0, z0, d) => some(x0, z0, Q * Q * (d < 9 ? 7 : 3), (x, z) => { if (lawn(x, z) < .5 || paving(x, z) < .05 || pathDistance(x, z) < 1.12 + R() * .35 || wet(x, z) < .05 || onDeck(x, z)) return; card(pts.lawn, x, z, .62 + R() * .5) }))
    near(26, (x0, z0, d) => some(x0, z0, Q * Q * (d < 9 ? 10 : 4.5), (x, z) => {
      const p = pathDistance(x, z), g = grass(x, z); if (g < .30 + R() * .45 || lawn(x, z) > .5 || grows.long(x, z) > .62 || p < 1.05 + R() * .5 || paving(x, z) < .02 || wet(x, z) < .05 || this.covered(x, z) || onDeck(x, z) || paving(x, z) < 0) return
      if (data.bare && height(x, z) > 1.5) return // the mound has dry grass of its own
      // Where many feet pass it stays short. In the woods it stands in clumps with litter between.
      const tuft = noise(x * .8, z * .8); if (!open && R() > smooth(.25, .6, tuft)) return; card(pts.rough, x, z, (.32 + .75 * tuft) * lerp(.55, 1, smooth(1.2, 3, p)) * (open ? .85 : 1.05))
    }))
    near(46, (x0, z0, d) => some(x0, z0, Q * Q * (d < 10 ? 5 : d < 20 ? 3.6 : 2.4), (x, z) => {
      const t = grows.long(x, z); if (t < .24 + R() * .4 || onDeck(x, z, .2) || pathDistance(x, z) < 1.40) return
      const dry = clamp((data.gold ?? 0) * (.35 + noise(x * .06 + 3, z * .06)) * smooth(0, 2.5, wet(x, z)) + (R() - .5) * .3 + .08), size = (.30 + .70 * t) * (.70 + .55 * noise(x * .3, z * .3)) * (d < 10 ? 1 : 1.15); card(pts.long, x, z, size, dry); if (d < 17 && R() < .5) pts.tuft.push([x, height(x, z) - .03, z, R() * 6.283, size, R(), dry])
    }))
    for (let i = 0; i < 26000; i++) { const s = R() * trail.length, o = (R() + R() + R() - 1.5) * 9, h = trail.heading(s), [x0, z0] = trail.at(s), x = x0 + o * Math.cos(h), z = z0 + o * Math.sin(h); if (R() < noise(x * .7, z * .7) * (Math.abs(o) < 1 ? .5 : 1.2) * (open ? smooth(1, 4, canopy(x, z)) + .04 : 1) && wet(x, z) > .1) pts.leaf.push([x, floor(x, z) + (onDeck(x, z) ? .012 : .006), z, R() * 6.283, .7 + R() * .8, R()]) }
    // A mulched bed is all bark, dead leaves and dropped sticks, thickest in drifts.
    near(26, (x0, z0, d) => { if (!mulch(x0 + 2, z0 + 2) && !mulch(x0, z0) && !mulch(x0 + 4, z0 + 4) && !mulch(x0 + 4, z0) && !mulch(x0, z0 + 4)) return
      some(x0, z0, Q * Q * (d < 9 ? 26 : 8), (x, z) => { if (mulch(x, z) && R() < .35 + noise(x * .7, z * .7)) pts.leaf.push([x, height(x, z) + .004 + R() * .012, z, R() * 6.283, .5 + R() * 1.1, R() * .8]) })
      some(x0, z0, Q * Q * (d < 9 ? 5.5 : 3), (x, z) => { if (mulch(x, z) && R() < .25 + noise(x * .5 + 7, z * .5)) pts.stick.push([x, height(x, z) + .006, z, R() * 6.283, .35 + R() * R() * 1.5, R()]) })
      some(x0, z0, Q * Q * .03, (x, z) => { if (mulch(x, z)) pts.limb.push([x, height(x, z) - .01, z, R() * 6.283, .28 + R() * .3, R(), Math.floor(R() * 3)]) }) })
    // Gum leaves gather along the edges of the deck.
    if (BRIDGE) for (let i = 0; i < 900; i++) { const x = lerp(BRIDGE.x1, BRIDGE.x0, R()), e = Math.pow(R(), 2.2), z = BRIDGE.z + (R() < .55 ? 1 : -1) * (BRIDGE.width / 2 - .06 - e * 1.2); pts.leaf.push([x, .752, z, R() * 6.283, .7 + R() * .7, R()]) }
    const tone = (x, z) => noise(x * .045 + 11, z * .045) * .7 + noise(x * .19, z * .19) * .3 // patches of green among the dead stems
    const hut = side?.kind === 'hide' ? lakeSide() : null, indoors = (x, z) => { if (!hut) return false; const dx = x - hut.x, dz = z - hut.z, a = dx * Math.cos(hut.dir) + dz * Math.sin(hut.dir), b = dx * Math.sin(hut.dir) - dz * Math.cos(hut.dir); return a > HUT.left - .5 && a < HUT.right + .5 && b > HUT.back - .5 && b < HUT.front + .7 }
    const reed = (x, z, size) => indoors(x, z) || pts.reed.push([x, Math.max(-.3, height(x, z)) - .05, z, R() * 6.283, size, R(), tone(x, z)])
    // Reeds stand singly along any wet edge, and thick where the map has beds: first a wall of them, then only enough to break the top of the solid bed behind.
    if (data.edge) for (let i = 0; i < 60000 * data.edge; i++) { const x = (R() - .5) * 2 * HALF * .99, z = (R() - .5) * 2 * HALF * .99, w = wet(x, z); if (w > 1.3 || w < -1.7 - 2.5 * noise(x * .08, z * .08)) continue; const p = pathDistance(x, z), c = canopy(x, z); if (p < 2.4 || c > 5 && R() < .86 || noise(x * .09 + 4, z * .09) < .33) continue; reed(x, z, .75 + R() * .6) }
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const x0 = i * Q - HALF, z0 = j * Q - HALF, b = reeds(x0 + 2, z0 + 2), d = off[j * K + i]; if (b < -3) continue; some(x0, z0, Q * Q * (b < 6 ? d < 28 ? 2.6 : lerp(1.0, .22, smooth(28, 110, d)) : b < 26 ? lerp(.24, .05, smooth(20, 110, d)) : .022), (x, z) => { const e = reeds(x, z); if (e > .1 && pathDistance(x, z) > 2) reed(x, z, (.80 + R() * .36) * smooth(-1, 2.2, e) * lerp(1, 1.18, smooth(28, 110, d)) + .05) }) }
    near(60, (x0, z0) => some(x0, z0, Q * Q * .55, (x, z) => { const s = grows.shrub(x, z); if (R() > s || pathDistance(x, z) < 1.9 || wet(x, z) < 0 || onDeck(x, z, 1)) return; pts.shrub.push([x, height(x, z) - .04, z, R() * 6.283, .7 + R() * .75, R(), noise(x * .12 + 40, z * .12) > .52 ? .75 + R() * .25 : R() * .2]) }))
    near(34, (x0, z0) => { if (grows.shrub(x0 + 2, z0 + 2) > .7) some(x0, z0, Q * Q * .55, (x, z) => { if (grows.shrub(x, z) < .6 || pathDistance(x, z) < 1.75 || wet(x, z) < 0 || onDeck(x, z, 1)) return; pts.shrub.push([x, height(x, z) - .04, z, R() * 6.283, .55 + R() * .6, R(), noise(x * .12 + 40, z * .12) > .52 ? .75 + R() * .25 : R() * .2]) }) }) // thick bush closes over the ground
    near(20, (x0, z0) => some(x0, z0, Q * Q * 9, (x, z) => { if (grows.cover(x, z) < .25 + R() * .6 || pathDistance(x, z) < 1.35 || wet(x, z) < .1 || this.covered(x, z) || onDeck(x, z)) return; pts.cover.push([x, height(x, z) - .01, z, R() * 6.283, .8 + R() * .8, noise(x * .2, z * .2) * .6 + R() * .4]) }))
    if (limbs) near(26, (x0, z0) => some(x0, z0, Q * Q * .035 * limbs, (x, z) => { if (canopy(x, z) < 3 || pathDistance(x, z) < 2.6 || wet(x, z) < -.2 || lawn(x, z) > .4 || onDeck(x, z, 2)) return; pts.limb.push([x, Math.max(0, height(x, z)) - .01, z, R() * 6.283, .6 + R() * .9, R(), Math.floor(R() * 3)]) }))
    const m = new Mesh(); { const L = .058, W = .0075, n = [0, 1, 0], a = m.vertex([-L, 0, 0], n, 0, 0), b = m.vertex([-L * .2, .006, W], n, 0, 0), c = m.vertex([-L * .1, .003, -W], n, 0, 0), d = m.vertex([L * .5, .012, W * 1.6], n, 0, 0), e = m.vertex([L * .5, .008, -W * .1], n, 0, 0), f = m.vertex([L, .004, W * 2.6], n, 0, 0); m.i.push(a, b, c, c, b, d, c, d, e, e, d, f) }
    const cards = new Mesh(), Rr = random(4)
    for (let k = 0; k < 3; k++) { const a = k * 1.05 + Rr(), c = Math.cos(a), s = Math.sin(a), w = 1.35, h = 2.2, n = [s * .3, .85, c * .3], e = .004; cards.quad(cards.vertex([-c * w, 0, s * w], n, .5 + e, 1 - e, .40), cards.vertex([c * w, 0, -s * w], n, 1 - e, 1 - e, .40), cards.vertex([c * w, h, -s * w], n, 1 - e, .5 + e, 1), cards.vertex([-c * w, h, s * w], n, .5 + e, .5 + e, 1)) }
    const T = tex.strips, one = cardShape(), stand = (list, map, strip, o, layers = 0) => new Swarm(list, [{geo: one, mat: cardMaterial(map, strip, o), to: o.reach}], scene, {keep: d => 1.12 * Math.min(1, o.from / Math.max(o.from, d)) * smooth(o.reach, o.reach * .55, d), tall: 1})
    const cut = (blades, from) => { const g = new THREE.BufferGeometry(); for (const k in from.attributes) g.setAttribute(k, from.attributes[k]); g.setIndex(from.index); g.setIndex(Array.from(from.index.array.slice(0, Math.ceil(from.index.count * blades)))); return g }
    const tuft = clump(16, .80, .27, .0030, 50, .62, {steps: 3, droop: .26}), reeds_ = clump(26, 2.05, .42, .0070, 9, .12, {heads: 2}), reedLook = blades(REED, .0070, 18, 29, FATTEST.broad, true), leaves = leafy(), leafLook = blades(LEAFY, .026, 9, 19, FATTEST.broad, false, .2)
    this.swarms = [
      stand(pts.lawn, T.lawn, STRIP.lawn, {from: 5, reach: 25, wind: .10, wide: .42, lawn: 1, foot: .9}),
      stand(pts.rough, T.rough, STRIP.rough, {from: 7, reach: 30, wind: .16, wide: .52, lawn: 0, foot: .8}),
      stand(pts.long, T.long, STRIP.long, {from: 13, reach: 62, wind: .13, wide: 1.25, lawn: null, foot: .42, thru: .6, round: '(1.-e)*(1.05-.35*e)'}),
      new Swarm(pts.tuft, [{geo: tuft, mat: blades(LONG, .0030, 7, 15, FATTEST.fine), to: 18}], scene, {tall: 1}),
      new Swarm(pts.leaf, [{geo: geometry(m), mat: litterMaterial(), to: 13}], scene, {tall: .2}),
      new Swarm(pts.stick, [{geo: stick(), mat: stickMaterial(), to: 30}], scene, {tall: .2}),
      new Swarm(pts.cover, [{geo: leafy(true), mat: leafLook, to: 6}, {geo: leaves, mat: leafLook, to: thinned(.55, 9, 19, .026, .2)}, {geo: cut(.55, leaves), mat: leafLook, to: 21}], scene, {tall: .3}),
      new Swarm(pts.reed, [{geo: reeds_, mat: reedLook, to: thinned(.7, 18, 29, .0070)}, {geo: cut(.7, reeds_), mat: reedLook, to: 32}], scene, {tall: 2.8})]
    const bed = bedMaterial(tex.atlas), wall = geometry(cards), bush = shrubMaterial(tex.atlas), S = tex.atlas.userData
    this.swarms.push(
      new Swarm(pts.reed, [{geo: wall, mat: bed, to: 480}], scene, {square: 10, tall: 3, slack: 3, keep: d => 1.12 * 45 / Math.max(45, d)}),
      new Swarm(pts.shrub, [{geo: shrubShape(S), mat: bush, to: 13}, {geo: shrubShape(S, false), mat: bush, to: 21}, {geo: shrubShape(S, false, .62), mat: bush, to: 36}, {geo: shrubShape(S, false, .36), mat: bush, to: 220}], scene, {square: 8, tall: 1.2, slack: 2}))
    // The lake mirrors only what stands along its edge, and its ripples hide that fewer of them do.
    const shore = (list, reach, part) => list.filter(p => p[5] * 7.77 % 1 < part && [[reach, 0], [-reach, 0], [0, reach], [0, -reach]].some(([a, b]) => wet(p[0] + a, p[2] + b) < -.3 && reeds(p[0] + a, p[2] + b) < .5))
    this.beds = [new Beds(wall, bed, shore(pts.reed, 5, .5), scene, 480, 3.4, 0, 130), new Beds(shrubShape(S, false, .3), bush, shore(pts.shrub, 4, .8), scene, 160, 1.2, 0, 130)]
    for (const b of this.beds) for (const {mesh} of b.list) mesh.layers.set(mirror)
    if (pts.limb.length) { // fallen limbs use the bark of the trees, and throw shadows like them
      const bark = barkMaterial(tex.paperbark, tex.bark_n, [1.15, 1.12, 1.05], .12), dark = depthMaterial()
      for (let k = 0; k < 3; k++) { const own = pts.limb.filter(p => p[6] === k).map(p => [...p.slice(0, 6), 0]), g = deadLimb(k + 1); if (own.length) { this.beds.push(new Beds(g, bark, own, scene, 60, 1, mirror, 64)); if (shade) new Beds(g, dark, own, shade, 999, 1, 0, 999) } }
    }
  }
  covered(x, z) { return BRIDGE && Math.abs(z - BRIDGE.z) < BRIDGE.width / 2 + .1 && x < BRIDGE.x0 + .3 && x > BRIDGE.x1 - .3 }
  update(cam) {
    const f = this.frustum ??= new THREE.Frustum(), m = this.m ??= new THREE.Matrix4(); f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const planes = [f.planes[0], f.planes[1], f.planes[5]]
    for (const s of this.swarms) s.update(cam, planes); for (const b of this.beds) b.update(cam.position.x, cam.position.z)
  }
}
