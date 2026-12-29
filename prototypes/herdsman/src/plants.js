// Everything small that grows or lies on the ground: grass, reeds, low shrubs, leafy cover, litter and fallen limbs. Here is what they look like and
// how they are drawn. Where they stand is worked out tile by tile in the worker: see src/sow.js. Places built by hand set out tufts of their own with `Beds`.
import * as THREE from 'three'
import {SIZE, T as TILE, X0, Z0, clamp, floor, lerp, random, smooth} from './place.js'
import {CORNER, FINISH, HAND_OVER, NEAR, OUT, PIXEL, U, material} from './light.js'
import {geometry} from './forest.js'
import {Mesh, tube} from './grow.js'
import {POINTED, ROUND, STRIP, Swarm, cardMaterial, cardShape, eye, here, many} from './turf.js'

/** The near land ends here, and with it all that grows on it: what stands tall sinks into the beds and the scrub of the far land before that. */
const END = NEAR[1], SINK = [158, NEAR[1]]
// Each blade comes and goes with distance at its own moment, by growing.
const PLANT = /* glsl */`
in vec4 iA,iB;in float tone;out vec3 vP,vN;out float vS,vT;
void stand(vec3 p){float c=cos(iA.w),s=sin(iA.w);vP=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz;vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c);
 float w=position.y*position.y*iB.x;w/=1.+.45*w;vP.xz+=vec2(sin(time*1.7+iA.x*.8+iA.z*.3+position.x*1.7),cos(time*1.3+iA.z*.7+position.z*1.4))*w*.16;vS=tone;vT=iB.y;}`
// Blades: `mid` runs down the middle of the blade, `rank` is its turn to go. A blade is never drawn thinner than most of a pixel, so it
// cannot sparkle, and as the blades that are left get wider, others go, so that together they cover the same.
const LEAN_ON = 1.25, FATTEST = {fine: 5, broad: 3.4}
const bladeVertex = (a, b, wide, most, dense, spread) => `${PLANT}
in vec3 mid;in float rank;out vec3 vL,vG;out vec4 vH;out float vD;
void main(){float d=distance(iA.xz,cameraPosition.xz),fat=max(1.,d*pix*.8/${wide.toFixed(4)}),keep=min(1.,${LEAN_ON.toFixed(2)}/fat)*smoothstep(${b.toFixed(1)},${a.toFixed(1)},d+(iB.y-.5)*${((b - a) * spread).toFixed(1)});
 vec3 p=(mid+(position-mid)*min(fat,${most.toFixed(1)}))*iB.x;p.y*=(.75+.5*fract(iB.y*7.3))*smoothstep(rank,rank+.16,keep*1.16);stand(p);vD=iB.z;
 vec3 n=normalize(vN),v=normalize(cameraPosition-vP),hv=normalize(v+sun);float t=min(tone,1.),ao=.35+.65*t,sv=skyShare(vP,n,ao,.85*t),s=sunlight1(vP)${dense?'*standing(v,t)':''};
 vL=lightOn(n,v,sv,ao,s,.85*t)+lamps(vP,n,.6)*ao;vG=sunCol*s*max(dot(n,sun),0.)*pow(max(dot(n,hv),0.),17.)*.04;vH=hazeAt(vP);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`
/** What a list of corners is, when each belongs to something with a middle and a turn to go. */
function ranked(m, rank) { const g = geometry(m); g.setAttribute('mid', g.attributes.far); g.deleteAttribute('far'); g.setAttribute('rank', new THREE.Float32BufferAttribute(rank, 1)); return g }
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
  const g = ranked(m, rank); g.userData = {blades, wide}; return g
}
/** How far off all but the first `part` of a tuft's blades have gone, on this screen. A shorter tuft can take over from there unseen. */
const thinned = (part, a, b, wide, spread = .7) => () => { let d = a; const slack = (b - a) * spread * .5; while (d < b + slack && Math.min(1, LEAN_ON / Math.max(1, d * U.pix.value * .8 / wide)) * smooth(b, a, d - slack) * 1.17 > part) d += .5; return d }
/** `alb` turns height up the blade (t), a number for the tuft (k) and how dry it is (dry) into a colour. */
export const blades = (alb, wide, a, b, most = FATTEST.broad, dense = false, spread = .7) => {
  const m = material({lit: true, vertex: bladeVertex(a, b, wide, most, dense, spread), side: THREE.DoubleSide,
    fragment: `in vec3 vP,vL,vG;in vec4 vH;in float vS,vT,vD;vec3 blade(float t,float k,float dry){${alb}}void main(){vec3 col=mix(blade(vS,vT,vD)*vL+vG,vH.rgb,vH.a);${FINISH}}`})
  m.userData = {a, b}; return m
}
/** The simplest colouring: dark at the foot, light above, and some tufts going to the colour of their tips. */
export const shades = (...q) => { const [dark, light, tip] = q.map(c => `vec3(${c.map(v => v.toFixed(4)).join()})`); return `return mix(${dark},mix(${light},${tip},k*k),smoothstep(0.,1.,t));` }
// Fringe grass is bright and soft where it stands by water and goes to gold where it is dry.
const LONG = 'vec3 c=mix(vec3(.030,.052,.012),mix(vec3(.085,.155,.024),vec3(.190,.245,.060),k*k),smoothstep(0.,.85,t));return mix(c,mix(vec3(.105,.100,.045),vec3(.36,.325,.180),smoothstep(.1,1.,t))*(.75+.5*k),dry);'
const REED = 'if(t>1.4)return vec3(.070,.040,.024);return mix(vec3(.066,.055,.043),reedTone(dry+(k-.5)*.55)*1.3,smoothstep(-.1,.8,t));'
const LEAFY = 'return mix(vec3(.022,.044,.014),mix(vec3(.066,.118,.030),vec3(.125,.172,.056),k),smoothstep(.2,1.,t));'

const litterMaterial = () => here(material({
  vertex: `${PLANT}void main(){float d=distance(iA.xz,cameraPosition.xz),k=clamp((13.-iB.y*6.-d)/3.,0.,1.);stand(position*iB.x*k);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`, side: THREE.DoubleSide,
  fragment: `in vec3 vP,vN;in float vS,vT;void main(){vec3 alb=vT<.35?mix(vec3(.20,.115,.07),vec3(.33,.21,.14),vT*2.8):vT<.8?mix(vec3(.30,.25,.19),vec3(.52,.45,.36),vT):vec3(.17,.18,.09);vec3 col=shade(alb,normalize(vN+vec3(sin(vT*40.),0.,cos(vT*31.))*.35),vP,.9,.1,.25);${OUT}}`
}))
// Reed beds far off are pictures on crossed cards. They are in place before the real blades in front of them shrink away.
const FOOT = /* glsl */`float landOf(ivec2 c){vec4 t=texelFetch(tLand,c&(CELLS-1),0);return (t.r*65280.+t.g*255.)*.002-4.;}
  float landAt(vec2 p){vec2 q=p-.5,f=fract(q);ivec2 c=ivec2(floor(q));return mix(mix(landOf(c),landOf(c+ivec2(1,0)),f.x),mix(landOf(c+ivec2(0,1)),landOf(c+1),f.x),f.y);}`
const bedMaterial = map => here(material({
  lit: true, uniforms: {map: {value: map}}, side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: `${PLANT}${FOOT}out vec2 vUv;out vec3 vL;out vec4 vH;out float vD,vFoot;void main(){float d=distance(iA.xz,cameraPosition.xz),k=reflecting>.5?1.:smoothstep(3.,6.,d),keep=45./max(45.,d*sparse),rank=fract(iB.y*7.77);
    // Farther off fewer stand, each of them wider.
    k*=reflecting>.5?1.:smoothstep(rank,rank+.12,keep*1.12);k*=smoothstep(${SINK[1]}.,${SINK[0]}.,d);float w=reflecting>.5?1.5:min(1.9,inversesqrt(keep))*smoothstep(-6.,13.,d);if(k<=.002){gl_Position=vec4(2.,2.,2.,1.);return;}
    stand(position*iB.x*vec3(w,k*(.82+.36*fract(iB.y*3.3)),w));
    // Near you each end of a picture stands on the ground that is there, and not all of it at one height. So its foot is hardly cut there: cut high it ends in teeth over the mud.
    if(position.y<.01&&d<24.&&reflecting<.5)vP.y+=clamp(max(landAt(vP.xz),-.30)-.05-vP.y,-.35,.35)*smoothstep(24.,14.,d);
    vUv=uv;vD=iB.z;vFoot=reflecting>.5?0.:smoothstep(24.,14.,d);vec3 n=normalize(vN);vec3 v=normalize(cameraPosition-vP);vL=lightOn(n,v,skyShare(vP,n,vS,.75),vS,sunlight1(vP)*standing(v,vS*.9),.75)+lamps(vP,n,.4)*vS;vH=hazeAt(vP);gl_Position=k<=0.?vec4(2.,2.,2.,1.):projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragment: `in vec3 vP,vN,vL;in vec4 vH;in vec2 vUv;in float vS,vT,vD,vFoot;uniform sampler2D map;void main(){float e=abs(vUv.x*4.-3.),e4=e*e*e*e,f=vUv.x*2.+vT*9.,low=2.-vUv.y*2.,up=low/(1.-.55*e*e*e*e-.13*(.5+.5*sin(f*7.3))-.09*(.5+.5*sin(f*17.+vT*5.)));float foot=mix(.04+.17*e4,.012+.018*e4,vFoot);if(up>1.||low<=foot+1e-5&&low<foot*(.62+.38*sin(f*61.)*sin(f*17.+1.)))discard; // lower toward both ends, so that a clump on its own is no box, and its stalks don't all start on one line
    vec4 t=texture(map,vec2(vUv.x,1.-up*.5));float a=clamp((t.a-.40)/max(fwidth(t.a),.12)+.5,0.,1.);if(a<.12)discard;
    vec3 alb=mix(vec3(dot(t.rgb,vec3(.3,.5,.2))),t.rgb,.3)*4.9*reedTone(vD+(vT-.5)*.35);outColor=vec4(film(mix(alb*vL,vH.rgb,vH.a)),a);}`
}))
/** Low shrubs of the shore: saltbush, silver or green (iB.z). */
const shrubMaterial = map => here(material({
  lit: true, uniforms: {map: {value: map}}, side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: `${PLANT}out vec2 vUv;out vec3 vL;out vec4 vH;out float vD;flat out float vCore;in vec3 mid;in float rank;void main(){vCore=rank<0.?1.:0.;float d=distance(iA.xz,cameraPosition.xz),keep=1./(1.+max(0.,d*sparse-12.)*.086),k=smoothstep(rank,rank+.1,keep*1.1)*smoothstep(${SINK[1]}.,${SINK[0]}.,d);if(k<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}stand(mid*iB.x*vec3(1.,.8+.4*fract(iB.y*5.1),1.));vec3 lit=vP;
    stand((mid+(position-mid)*k*min(1.8,inversesqrt(keep)))*iB.x*vec3(1.,.8+.4*fract(iB.y*5.1),1.));vUv=uv;vD=iB.z;lit=mix(vP,lit,smoothstep(7.,12.,d));vec3 n=normalize(vN);vL=lightOn(n,normalize(cameraPosition-vP),skyShare(vP,n,vS,.3),vS,sunlight1(lit)*smoothstep(.1,.8,vS),.3)+lamps(vP,n,.3)*vS;vH=hazeAt(vP);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragment: `in vec3 vP,vN,vL;in vec4 vH;in vec2 vUv;in float vS,vT,vD;flat in float vCore;uniform sampler2D map;void main(){vec4 t=texture(map,vUv);float a=clamp((t.a-.45)/max(fwidth(t.a),.14)+.5,0.,1.);
    float l=dot(t.rgb,vec3(.3,.6,.1));l=mix(l,.078,.38);
    // The inside of a bush is a dark lump. From a few steps away it is leaves too: two layers of the same sprays, the back one in the dark, and its edge is as ragged as they are.
    if(vCore>.5){vec3 w=abs(vN);vec2 c=w.y>.7?vP.xz:w.x>w.z?vP.zy:vP.xy;float by=smoothstep(.020,.007,length(fwidth(c)));if(by>0.){vec2 g=c*1.5,h=c.yx*vec2(1.9,-1.9)+.37;vec4 s=textureGrad(map,fract(g)*.36+.07,dFdx(g)*.36,dFdy(g)*.36),r=textureGrad(map,fract(h)*.36+.07,dFdx(h)*.36,dFdy(h)*.36);
      l=mix(l,max(mix(mix(l*.85,dot(r.rgb,vec3(.3,.6,.1))*1.05,r.a),dot(s.rgb,vec3(.3,.6,.1))*1.3,s.a),l*.8),by);a*=1.-.65*(1.-s.a)*by*smoothstep(.6,.2,abs(dot(normalize(vN),normalize(cameraPosition-vP))));}}
    if(a<.12)discard;vec3 alb=l*mix(mix(vec3(.62,.86,.34),vec3(1.05,1.16,.52),vT),mix(vec3(1.35,1.48,1.22),vec3(1.95,2.0,1.72),vT),vD);outColor=vec4(film(mix(olive(alb*vL,.40),vH.rgb,vH.a)),a);}`
}))
/** `part` keeps the first of the sprays, in the order they stay. `plain` has simpler lumps behind the sprays. `close` cuts the sprays along their outline: near ones cover most of the screen, and most of what a loose cut paints is nothing. */
function shrubShape({cut, solid}, part = 1, plain = false, close = false) {
  const m = new Mesh(), R = random(8), rank = [], sprays = [], lumps = [[0, .34, 0, .40], [.34, .26, .12, .30], [-.30, .28, .20, .31], [.05, .24, -.36, .30], [-.26, .22, -.24, .27]], [u0, v0, w] = solid, unit = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l) }
  const rows = close ? cut[0] : [{v: cut[0][0].v, a: Math.min(...cut[0].map(q => q.a)), b: Math.max(...cut[0].map(q => q.b))}, {v: cut[0].at(-1).v, a: .15, b: Math.max(...cut[0].map(q => q.b))}]
  for (const [x, y, z, r] of lumps) {
    const at = [], n = plain ? 2 : 4, k = plain ? 4 : 6; for (let j = 0; j <= n; j++) for (let i = 0; i <= k; i++) { const e = Math.PI * (j / n - .5), a = i / k * 6.283, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], full = close ? .56 : .62, q = r * (d[1] < 0 ? full - .12 : full); at.push(m.vertex([x + d[0] * q, Math.max(-.05, y + d[1] * r * full), z + d[2] * q], unit([d[0], Math.max(.1, d[1]) + .3, d[2]]), u0 + i / k * w, v0 + j / n * w, lerp(.55, .80, j / n))); rank.push(-1) }
    for (let j = 0; j < n; j++) for (let i = 0; i < k; i++) { const [a, b, c, d] = [at[j * (k + 1) + i], at[j * (k + 1) + i + 1], at[(j + 1) * (k + 1) + i + 1], at[(j + 1) * (k + 1) + i]]; if (j === 0) m.i.push(a, c, d); else if (j === n - 1) m.i.push(a, b, c); else m.quad(a, b, c, d) }
    for (let i = 0; i < 27; i++) {
      const e = Math.asin(R() * 1.25 - .25), a = R() * 6.283, d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], g = unit([d[0] + R() - .5, d[1] + .5, d[2] + R() - .5]), s = unit([g[2], 0, -g[0]].map(v => v + (R() - .5) * .5)), c = [x + d[0] * r * .74, Math.max(.05, y + d[1] * r * .74), z + d[2] * r * .74], h = .25 + R() * .11
      sprays.push([R(), () => { const v = rows.flatMap(q => [q.a, q.b].map(o => m.vertex(c.map((p, i) => p + g[i] * (1 - 2 * q.v) * h + s[i] * (2 * o - 1) * h), unit([d[0], d[1] + .4, d[2]]), o * .5, q.v * .5, lerp(.6, 1.08, clamp(d[1] * .5 + .5)), c))); for (let k = 0; k + 3 < v.length; k += 2) m.quad(v[k], v[k + 1], v[k + 3], v[k + 2]); return v.length }])
    }
  }
  sprays.sort((a, b) => a[0] - b[0]).slice(0, Math.ceil(sprays.length * part)).forEach(([, put], i) => { for (let k = put(); k > 0; k--) rank.push(i / sprays.length) })
  return ranked(m, rank)
}
/** Round leaves on short stalks, as pennywort and young nasturtium grow over damp litter. From `corners` 6 with a dent in the middle down to 4, as large, for a leaf of a few dots. */
function leafy(corners = 6, fine = false) {
  const R = random(71), m = new Mesh(), rank = [], N = 22
  for (let i = 0; i < N; i++) {
    const a = R() * 6.283, r = Math.sqrt(R()) * .30, h = .04 + R() * .10, w = .014 + R() * .018, x = Math.cos(a) * r, z = Math.sin(a) * r, tx = (R() - .5) * .7, tz = (R() - .5) * .7, n = [tx, 1, tz], o = [x, h, z], c = m.vertex(o, n, 0, 0, .7, o), ring = []
    for (let k = 0; k < corners; k++) { const b = k / corners * 6.283 + a, e = w * (k ? 1 : .55) * (corners < 6 ? 1.16 : 1), dx = Math.cos(b) * e, dz = Math.sin(b) * e; ring.push(m.vertex([x + dx, h - tx * dx - tz * dz, z + dz], n, 0, 0, 1.0, o)) }
    if (fine) for (let k = 0; k < 6; k++) m.i.push(c, ring[k], ring[(k + 1) % 6]); else for (let k = 1; k < corners - 1; k++) m.i.push(ring[0], ring[k], ring[k + 1])
    for (let k = 0; k <= corners; k++) rank.push(i / N)
  }
  const g = ranked(m, rank); g.userData = {blades: N, wide: .019}; return g
}
/** A dropped stick about as long as a forearm, a little crooked, with one short fork. */
function stick() {
  const m = new Mesh(); m.r = []; const pts = [[-.20, .006, 0], [-.07, .011, .014], [.06, .009, -.006], [.21, .016, .012]].map((p, i, a) => { const q = a[Math.min(3, i + 1)], o = a[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[2] - o[2]); return {p, d: [(q[0] - o[0]) / l, 0, (q[2] - o[2]) / l], r: [.0075, .0070, .0058, .0030][i], r0: .0075} })
  tube(m, pts, 4, .1, 0); tube(m, [{p: pts[2].p, d: [.7, .1, .7], r: .0045, r0: .0045}, {p: [.13, .022, .075], d: [.7, .1, .7], r: .002, r0: .0045}], 3, .1, 1); return geometry(m)
}
const stickMaterial = () => here(material({
  vertex: `${PLANT}void main(){float d=distance(iA.xz,cameraPosition.xz),k=clamp((30.-iB.y*20.-d)/4.,0.,1.);stand(position*vec3(1.,1.5,1.5)*iB.x*k);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragment: `in vec3 vP,vN;in float vS,vT;void main(){vec3 alb=mix(vec3(.13,.095,.065),vec3(.36,.32,.27),vT*vT)*(.8+.4*sin(vP.x*90.+vP.z*70.)*.5);vec3 col=shade(alb,normalize(vN),vP,.8,.05,.1);${OUT}}`
}))
/** A limb that came down some winters ago: bare, grey, a fork or two. */
function deadLimb(seed) {
  const R = random(seed * 311 + 7), m = new Mesh(); m.r = []; const grow = (p, a, len, r0, level) => {
    const n = Math.max(3, Math.round(len / .42)), pts = [{p, d: [Math.cos(a), .02, Math.sin(a)], r: r0, r0}], bend = R() * 6
    for (let i = 1; i <= n; i++) { a += Math.sin(bend + i * 1.1) * .16 + (R() - .5) * .22; const l = len / n, r = lerp(r0, r0 * .28, i / n), d = [Math.cos(a), (R() - .45) * .12, Math.sin(a)]; p = [p[0] + d[0] * l, Math.max(r * .75, p[1] + d[1] * l), p[2] + d[2] * l]; pts.push({p, d, r, r0}) }
    tube(m, pts, level ? 3 : 5, .1, R() * 9); if (level < 2) for (let k = 0; k < 2 - level + (R() < .4); k++) { const q = pts[1 + Math.floor(R() * (pts.length - 2))]; grow(q.p, a + (R() < .5 ? -1 : 1) * (.5 + R() * .6), len * (.3 + R() * .3), q.r * .6, level + 1) }
  }
  grow([-1.1, .06, 0], 0, 1.9 + R() * 1.1, .042 + R() * .03, 0); return geometry(m)
}

/** Tufts of one sort at `points`, [x, y, z, turn, size, a number from 0 to 1], in squares of ground that come and go by themselves. Call `update` when the eye has moved. */
export class Beds {
  constructor(geo, mat, points, scene, reach, tall, BED = 16) {
    this.reach = reach; this.list = []; this.cut = {...geo.userData, ...mat.userData, index: geo.index.count}; const sort = new Map()
    for (const p of points) { const k = Math.floor(p[0] / BED) * 65536 + Math.floor(p[2] / BED); const l = sort.get(k); l ? l.push(p) : sort.set(k, [p]) }
    for (const ps of sort.values()) {
      const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(ps.length * 4), b = new Float32Array(ps.length * 2), box = new THREE.Box3(), v = new THREE.Vector3(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setIndex(geo.index)
      ps.forEach((p, i) => { a[i * 4] = p[0]; a[i * 4 + 1] = p[1]; a[i * 4 + 2] = p[2]; a[i * 4 + 3] = p[3]; b[i * 2] = p[4]; b[i * 2 + 1] = p[5]; box.expandByPoint(v.set(p[0], p[1], p[2])) }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = ps.length
      box.expandByScalar(tall); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const mesh = new THREE.Mesh(g, mat); scene.add(mesh); this.list.push({mesh, box})
    }
  }
  update(x, z) {
    const c = this.cut; for (const o of this.list) {
      const {min, max} = o.box, dx = Math.max(min.x - x, 0, x - max.x), dz = Math.max(min.z - z, 0, z - max.z), d = Math.max(0, Math.hypot(dx, dz) - 1.2); o.mesh.visible = d < this.reach; if (!o.mesh.visible) continue
      // Blades whose turn has gone for every tuft in the bed are left off the end of the list. The picture is the same without them.
      const keep = Math.min(1, LEAN_ON / Math.max(1, d * U.pix.value * .76 / c.wide)) * smooth(c.b, c.a, d - .35 * (c.b - c.a)); o.mesh.geometry.setDrawRange(0, Math.ceil(clamp(keep * 1.17) * c.blades) * c.index / c.blades); if (keep <= 0) o.mesh.visible = false
    }
  }
}
/** Their wood is the bark of the trees, gone grey. */
const limbMaterial = tex => here(material({
  lit: true, uniforms: {map: {value: tex.paperbark}, nmap: {value: tex.bark_n}}, side: THREE.DoubleSide,
  vertex: `${PLANT}in float rad;out vec2 vUv;${CORNER}void main(){float d=distance(iA.xz,cameraPosition.xz),k=smoothstep(58.,46.,d+iB.y*8.);stand((position+normal*max(0.,d*pix*.55/iB.x-rad))*iB.x*k);vUv=uv;corner(vP);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragment: `in vec3 vP,vN;in vec2 vUv;in float vS,vT;${PIXEL}uniform sampler2D map,nmap;void main(){vec2 q=vUv*vec2(1.,1.35);vec3 n=normalize(vN),t=normalize(cross(vec3(0.,1.,0.)+n.yzx*.01,n)),b=cross(n,t),m=texture(nmap,q).xyz*2.-1.,c=texture(map,q).rgb;n=normalize(n+(t*m.x+b*m.y)*.9);
    c*=c;c*=.62+1.1*dot(c,vec3(.6,.9,.5));c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.12)*vec3(1.15,1.12,1.05)*(.74+.52*vT);c=mix(c*vec3(.42,.38,.33),c,smoothstep(-.05,.9,vP.y));
    vec3 col=shadeFast(c,n,vP,min(vS,1.),sunlight4(vP,normalize(vN),vBase,1.),.05);col=mix(col,dot(col,vec3(.25,.6,.15))*vec3(1.05,1.,.92),.38);${FINISH}}`
}))
/** The inside of the reed beds: a solid block a little lower than the reeds that stand singly in front of it and stick out of its top. One square of 4 m is one instance, with a height for each corner. */
const blockMaterial = (inner = false) => material({
  lit: true, uniforms: {eye},
  vertex: `in vec4 iP;uniform vec3 eye;out vec3 vP,vN;${CORNER}void main(){vec2 o=iP.xy/128.,g=position.xz;o+=${SIZE}.*floor((eye.xz-o)/${SIZE}.+.5);vec2 a=vec2(floor(iP.z/256.),mod(iP.z,256.)),b=vec2(floor(iP.w/256.),mod(iP.w,256.)),h=(g.y<.5?a:b)/110.-.4;
    vP=vec3(o.x+g.x*4.,g.x<.5?h.x:h.y,o.y+g.y*4.);vN=vec3((vnoise(vP.xz*.4)-.5)*.6,1.,(vnoise(vP.xz*.4+vec2(9.,0.))-.5)*.6);corner(vP);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragment: `in vec3 vP,vN;${PIXEL}${HAND_OVER}
  void main(){vec3 fn=normalize(cross(dFdx(vP),dFdy(vP)));fn*=fn.y<0.?-1.:1.;${inner ? '' : 'if(handOver(vP)>.5)discard;'}vec2 p=vP.xz;float l=length(vP-cameraPosition),near=smoothstep(260.,40.,l),steep=smoothstep(.985,.86,fn.y),by=smoothstep(30.,12.,l);vec4 M=texture(tNoise,p*.013),N=texture(tNoise,p*.21);
    float tuft=mix(.5,N.b*.6+N.r*.4,near);vec3 a=reedTone(M.a)*mix(.62,.30+.95*tuft,near)*mix(.62,1.06,smoothstep(.06,1.47,vP.y+.52*(N.r-.5)+.24*(N.b-.5)));if(by>0.&&steep>0.){float f=texture(tNoise,p*vec2(.83,.71)+vP.y*.2).r*.55+texture(tNoise,p*2.3+vP.y*.5).g*.45;a=mix(a,vec3(.150,.126,.088)*(.70+.30*smoothstep(0.,1.3,vP.y))*(.55+.9*f),.8*by*steep);}vec3 col=shadeFast(a,normalize(normalize(mix(normalize(vN),fn,.45*steep))+vec3(N.r-.5,0.,N.g-.5)*.8*near),vP,1.,vBase*standing(cameraPosition-vP,.85),.02);
    // Between the stalks in front of you it is the brown shade inside the bed that shows, never the blue of the sky.
    by=smoothstep(22.,9.,l);col=mix(col,dot(col,vec3(.3,.5,.2))*vec3(.92,.74,.50),.85*by);${FINISH}}`
})
const blockShape = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 1], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(8), 2)); g.setIndex([0, 2, 1, 1, 2, 3]); return g }
/** A leaf or strip of bark on the ground. */
function litter() {
  const m = new Mesh(), L = .058, W = .0075, n = [0, 1, 0], a = m.vertex([-L, 0, 0], n, 0, 0), b = m.vertex([-L * .2, .006, W], n, 0, 0), c = m.vertex([-L * .1, .003, -W], n, 0, 0), d = m.vertex([L * .5, .012, W * 1.6], n, 0, 0), e = m.vertex([L * .5, .008, -W * .1], n, 0, 0), f = m.vertex([L, .004, W * 2.6], n, 0, 0); m.i.push(a, b, c, c, b, d, c, d, e, e, d, f); return geometry(m)
}
/** A stand of reeds on three crossed cards. */
function wall() {
  const m = new Mesh(), R = random(4); for (let k = 0; k < 3; k++) { const a = k * 1.05 + R(), c = Math.cos(a), s = Math.sin(a), w = 1.35, h = 2.2, n = [s * .3, .85, c * .3], e = .004; m.quad(m.vertex([-c * w, 0, s * w], n, .5 + e, 1 - e, .40), m.vertex([c * w, 0, -s * w], n, 1 - e, 1 - e, .40), m.vertex([c * w, h, -s * w], n, 1 - e, .5 + e, 1), m.vertex([-c * w, h, s * w], n, .5 + e, .5 + e, 1)) } return geometry(m)
}
/** What throws a shadow is drawn from the sun in plain white. It neither moves nor thins out. */
const darkMaterial = map => here(new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: {map: {value: map ?? null}}, side: THREE.DoubleSide,
  vertexShader: `precision highp float;uniform mat4 viewMatrix,projectionMatrix;in vec3 position;in vec2 uv;out vec2 vUv;in vec4 iA,iB;
  void main(){float c=cos(iA.w),s=sin(iA.w);vec3 p=position*iB.x;vUv=uv;gl_Position=projectionMatrix*(viewMatrix*vec4(vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz,1.));}`,
  fragmentShader: `precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D map;void main(){${map ? 'if(texture(map,vUv).a<.5)discard;' : ''}o=vec4(1.);}`
}))
/** Kinds that throw shadows, one mesh for each tile, in the scene that the shadows are drawn from. They go on standing there until their tile leaves. */
class Casters {
  constructor(kind, geo, mat, max, tall, scene) { Object.assign(this, {kind, geo, mat, max, tall, scene, free: [], out: new Map()}); for (let i = 0; i < 28; i++) this.free.push(this.make()) }
  make() { const c = many(this.geo, this.mat, this.max); c.g.boundingSphere = new THREE.Sphere(); c.mesh.visible = false; this.scene.add(c.mesh); return c }
  come(t) {
    const own = t.sown?.[this.kind]; if (!own) return; const c = this.free.pop() ?? this.make(), n = Math.min(this.max, own.words.length / 3), q = own.squares; c.words.set(n * 3 < own.words.length ? own.words.subarray(0, n * 3) : own.words); c.n = n; c.sent(); this.out.set(t.n, c)
    let [x0, y0, z0, x1, y1, z1] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let o = 0; o < q.length; o += 7) { const r = q[o + 6]; x0 = Math.min(x0, q[o + 2] - r); x1 = Math.max(x1, q[o + 2] + r); y0 = Math.min(y0, q[o + 3] - r); y1 = Math.max(y1, q[o + 3] + r); z0 = Math.min(z0, q[o + 4] - r); z1 = Math.max(z1, q[o + 4] + r) }
    c.g.boundingSphere.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); c.g.boundingSphere.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + this.tall
  }
  go(t) { const c = this.out.get(t.n); if (!c) return; c.mesh.visible = false; this.out.delete(t.n); this.free.push(c) }
}

/** The part that draws all of it: see src/parts.js. Tiles bring what grows on them ready made, so only what is in view has to be copied to the graphics chip. */
export async function plants({tex, scene, shade, mirror, step, W}) {
  const began = performance.now(); eye.value.set(X0 + W.ground.ci * TILE, 2, Z0 + W.ground.cj * TILE)
  const T = tex.strips, S = tex.atlas.userData, one = cardShape(ROUND), pointed = cardShape(POINTED), all = [], swarm = (kind, levels, o) => { const s = new Swarm(kind, levels, scene, o); all.push(s); return s }
  const stand = (kind, map, strip, max, o) => swarm(kind, [{geo: o.round ? pointed : one, mat: cardMaterial(map, strip, o), to: o.reach, max}], {keep: d => 1.12 * Math.min(1, o.from / Math.max(o.from, d * U.sparse.value)) * smooth(o.reach, o.reach * .55, d), tall: 1})
  const cut = (blades, from) => { const g = new THREE.BufferGeometry(); for (const k in from.attributes) g.setAttribute(k, from.attributes[k]); g.setIndex(Array.from(from.index.array.slice(0, Math.ceil(from.index.count * blades)))); return g }
  stand('lawn', T.lawn, STRIP.lawn, 6000, {from: 5, reach: 25, wind: .10, wide: .42, lawn: 1, foot: .9, rise: .014, lean: '.04'})
  stand('rough', T.rough, STRIP.rough, 9000, {from: 7, reach: 30, wind: .16, wide: .52, lawn: 0, foot: .8})
  stand('long', T.long, STRIP.long, 9000, {from: 13, reach: 62, wind: .13, wide: 1.25, lawn: null, foot: .42, thru: .6, round: '(1.-e)*(1.05-.35*e)'})
  await step()
  const tuft = clump(16, .80, .27, .0030, 50, .62, {steps: 3, droop: .26}), reeds = clump(26, 2.05, .42, .0070, 9, .12, {heads: 2}), reedLook = here(blades(REED, .0070, 18, 29, FATTEST.broad, true)), leaves = leafy(4), leafLook = here(blades(LEAFY, .019, 9, 19, FATTEST.broad, false, .2))
  swarm('tuft', [{geo: tuft, mat: here(blades(LONG, .0030, 7, 15, FATTEST.fine)), to: 18, max: 2400}])
  swarm('leaf', [{geo: litter(), mat: litterMaterial(), to: 13, max: 8000}], {tall: .2})
  swarm('stick', [{geo: stick(), mat: stickMaterial(), to: 30, max: 3000}], {tall: .2})
  swarm('cover', [{geo: leafy(6, true), mat: leafLook, to: 2.8, max: 900}, {geo: leafy(), mat: leafLook, to: 7.5, max: 2400}, {geo: leaves, mat: leafLook, to: thinned(.55, 9, 19, .019, .2), max: 3000}, {geo: cut(.55, leaves), mat: leafLook, to: 21, max: 3000}], {tall: .3})
  swarm('reed', [{geo: reeds, mat: reedLook, to: thinned(.7, 18, 29, .0070), max: 1600}, {geo: cut(.7, reeds), mat: reedLook, to: 32, max: 2400}], {tall: 2.8})
  await step()
  const bed = bedMaterial(tex.atlas), cards = wall(), bush = shrubMaterial(tex.atlas)
  swarm('reed', [{geo: cards, mat: bed, to: END, max: 12000}], {tall: 3, slack: 3, near: true, keep: d => 1.12 * 45 / Math.max(45, d * U.sparse.value)})
  swarm('shrub', [{geo: shrubShape(S, 1, false, true), mat: bush, to: 6, max: 500}, {geo: shrubShape(S, 1, true), mat: bush, to: 21, max: 900}, {geo: shrubShape(S, .62, true), mat: bush, to: 36, max: 900}, {geo: shrubShape(S, .36, true), mat: bush, to: 66, max: 1400}, {geo: shrubShape(S, .20, true), mat: bush, to: 105, max: 2500}, {geo: shrubShape(S, .123, true), mat: bush, to: END, max: 4000}], {tall: 1.2, slack: 2, near: true})
  swarm('block', [{geo: blockShape(), mat: blockMaterial(true), to: NEAR[0] - 36, max: 7000}, {geo: blockShape(), mat: blockMaterial(), to: END + 2, max: 7000}], {tall: 4, slack: 3, mirror})
  // The lake mirrors only what stands along its edge, and its ripples hide that fewer of them do.
  swarm('reedMirror', [{geo: cards, mat: bed, to: END, max: 5000}], {tall: 3, slack: 3, mirror, only: true})
  swarm('shrubMirror', [{geo: shrubShape(S, .3, true), mat: bush, to: 160, max: 1200}], {tall: 1.2, slack: 3, mirror, only: true})
  const wood = limbMaterial(tex), dark = darkMaterial(), casters = [new Casters('reedShade', clump(5, 2.0, .42, .040, 9, .12, {steps: 2}), dark, 300, 2.8, shade), new Casters('shrubShade', shrubShape(S, .08, true), darkMaterial(tex.atlas), 120, 1.2, shade)]
  for (let k = 0; k < 3; k++) { const g = deadLimb(k + 1); swarm('limb' + k, [{geo: g, mat: wood, to: 60, max: 320}], {tall: 1, slack: 2, mirror}); casters.push(new Casters(`limb${k}Shade`, g, dark, 16, 1, shade)) }

  const near = [], view = {x: 0, z: 0, yaw: 0, wide: 1, planes: new Float64Array(12), tiles: [], away: new Float32Array(256), n: 0}, frustum = new THREE.Frustum(), m = new THREE.Matrix4(); let fresh = true
  return {
    swarms: all, casters, made: performance.now() - began,
    come(t) { if (!t.sown) return; for (const k in t.sown) { const o = t.sown[k]; o.words = new Uint32Array(o.a.buffer, o.a.byteOffset, o.a.length / 2) } near.push(t); for (const c of casters) c.come(t); fresh = true },
    go(t) { const i = near.indexOf(t); if (i < 0) return; near[i] = near.at(-1); near.pop(); for (const c of casters) c.go(t) },
    bring(x, z) { eye.value.set(x, floor(x, z) + 1.6, z); fresh = true }, // the shadows are drawn before the next update
    update(camera) { eye.value.copy(camera.position) },
    lists(camera) {
      const {x, z} = camera.position, e = camera.matrixWorldInverse.elements; frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      for (let i = 0; i < 3; i++) { const p = frustum.planes[i === 2 ? 5 : i]; view.planes[i * 4] = p.normal.x; view.planes[i * 4 + 1] = p.normal.y; view.planes[i * 4 + 2] = p.normal.z; view.planes[i * 4 + 3] = p.constant }
      view.x = x; view.z = z; view.yaw = Math.atan2(e[2], e[10]); view.wide = camera.projectionMatrix.elements[0]; view.n = 0
      for (let i = 0; i < near.length; i++) { const t = near[i], dx = Math.max(t.x - x, 0, x - t.x - TILE), dz = Math.max(t.z - z, 0, z - t.z - TILE), d = Math.hypot(dx, dz); if (d < END + 6 && view.n < 256) { view.tiles[view.n] = t; view.away[view.n++] = d } }
      for (const s of all) s.update(view, fresh); fresh = false
    }
  }
}
